import type { SqlDatabase } from "../../../../packages/platform-core/src/sql-database.js";
import {
  SqliteCheckInSupportStore,
  SqliteGuestInteractionStore,
  type CheckInSupportState,
  type DurableGuestThreadRecord,
} from "../../../../domains/shortlet/src/index.js";
import type { GuestDataPort } from "../../../local-guest/src/guest-data-port.js";
import { GUEST_PROACTIVE_COPY } from "../../../web-agent/src/guest-content.js";
import { PILOT_NOTIFICATIONS_SCHEMA } from "./pilot-notifier.js";

/** ADR 0044: 20-minute payment window with a reminder at 15 minutes (5 minutes remaining). */
export const DEFAULT_PAYMENT_WARNING_WINDOW_MS = 5 * 60 * 1000;

const STAYS_DOMAIN = "shortlet";
const DEFAULT_STAYS_TASK_ID = "task-1";
const LAGOS_OFFSET_MS = 60 * 60 * 1000;
const CHECKIN_LATEST_ARRIVAL_MINUTES = 22 * 60;

export interface ConciergeRoutinesOptions {
  /** The shared pilot handle (ADR 0004); ConciergeRoutines borrows it and never closes it. */
  readonly database: SqlDatabase;
  /** ADR 0101: Cloudflare guest threads and lane appends are routed through PLATFORM. */
  readonly guestData?: GuestDataPort;
  readonly clock?: () => Date;
  readonly paymentWarningWindowMs?: number;
  readonly log?: (line: string) => void;
}

export interface ConciergeRoutinesReport {
  readonly emitted: number;
  readonly skipped: number;
  readonly duplicates: number;
}

interface ParsedOfferPaymentWindow {
  readonly expiresAt: string | null;
}

interface ParsedBookingSnapshot {
  readonly reservationStatus: string | null;
  readonly primaryGuestId: string | null;
  readonly tenantId: string | null;
  readonly checkInDate: string | null;
}

interface ThreadTarget {
  readonly threadId: string;
  readonly taskId: string;
}

/**
 * ADR 0076: automation is suspended whenever human takeover or an open incident/handoff is active on the check-in record.
 */
export function isHumanTakeoverActive(state: CheckInSupportState | null): boolean {
  if (state === null) return false;
  if (state.schedule?.status === "handoff_requested" || state.schedule?.status === "human_owned") {
    return true;
  }
  if (state.result?.status === "under_human_review" || state.result?.status === "failed_access") {
    return true;
  }
  return state.complaints.some(
    (complaint) => complaint.status === "open" || complaint.status === "under_human_review",
  );
}

function asPlainObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function parseOfferWindow(offerJson: string): ParsedOfferPaymentWindow {
  try {
    const parsed = asPlainObject(JSON.parse(offerJson));
    const paymentWindow = asPlainObject(parsed?.paymentWindow);
    return { expiresAt: nonEmptyString(paymentWindow?.expiresAt) };
  } catch {
    return { expiresAt: null };
  }
}

function parseBookingSnapshot(reservationJson: string, contractJson: string): ParsedBookingSnapshot {
  try {
    const reservation = asPlainObject(JSON.parse(reservationJson));
    const contract = asPlainObject(JSON.parse(contractJson));
    const contractDates = asPlainObject(contract?.dates);
    const parties = asPlainObject(contract?.parties);
    const primaryGuest = asPlainObject(parties?.primaryGuest);
    return {
      reservationStatus: nonEmptyString(reservation?.status),
      primaryGuestId: nonEmptyString(reservation?.primaryGuestId) ?? nonEmptyString(primaryGuest?.id),
      tenantId: nonEmptyString(reservation?.tenantId) ?? nonEmptyString(contract?.tenantId),
      checkInDate: nonEmptyString(contractDates?.checkIn) ?? nonEmptyString(reservation?.checkInDate),
    };
  } catch {
    return { reservationStatus: null, primaryGuestId: null, tenantId: null, checkInDate: null };
  }
}

function lagosDayAndMinutes(now: Date): { readonly date: string; readonly minutes: number } {
  const wat = new Date(now.getTime() + LAGOS_OFFSET_MS);
  return {
    date: wat.toISOString().slice(0, 10),
    minutes: wat.getUTCHours() * 60 + wat.getUTCMinutes(),
  };
}

function sanitizeEventId(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9._:-]/g, "-");
  return `proactive:${cleaned.slice(0, 120)}`;
}

function resolveStaysTaskId(threadJson: string): string {
  try {
    const parsed = asPlainObject(JSON.parse(threadJson));
    if (Array.isArray(parsed?.tasks)) {
      for (const entry of parsed.tasks) {
        const task = asPlainObject(entry);
        const taskId = nonEmptyString(task?.taskId);
        if (taskId && task?.domain === STAYS_DOMAIN) return taskId;
      }
    }
    const activeTaskId = nonEmptyString(parsed?.activeTaskId);
    if (activeTaskId) return activeTaskId;
  } catch {
    // Fall back to default stays task id when thread_json is unreadable.
  }
  return DEFAULT_STAYS_TASK_ID;
}

function selectThreadTarget(
  threads: readonly DurableGuestThreadRecord[],
  correlationIds: readonly string[],
): ThreadTarget | null {
  if (threads.length === 0) return null;
  let chosen = threads[threads.length - 1]!;
  for (const thread of threads) {
    try {
      const parsed = asPlainObject(JSON.parse(thread.threadJson));
      const threadOfferId = nonEmptyString(parsed?.offerId);
      const threadRequestId = nonEmptyString(parsed?.requestId);
      if (
        (threadOfferId && correlationIds.includes(threadOfferId)) ||
        (threadRequestId && correlationIds.includes(threadRequestId))
      ) {
        chosen = thread;
        break;
      }
    } catch {
      // Ignore malformed thread_json during matching.
    }
  }
  return {
    threadId: chosen.threadId,
    taskId: resolveStaysTaskId(chosen.threadJson),
  };
}

/**
 * Proactive concierge sweeper (Phase 4): lazily scans active Conditional Offers and check-in-day Reservations
 * and appends idempotent, PII-free proactive assistant updates to the guest's active stays lane.
 */
export class ConciergeRoutines {
  readonly #database: SqlDatabase;
  readonly #store: SqliteGuestInteractionStore;
  readonly #checkInStore: SqliteCheckInSupportStore;
  readonly #guestData?: GuestDataPort;
  readonly #clock: () => Date;
  readonly #paymentWarningWindowMs: number;
  readonly #writeLog: (line: string) => void;
  #sweeping = false;

  constructor(options: ConciergeRoutinesOptions) {
    this.#database = options.database;
    this.#database.exec(PILOT_NOTIFICATIONS_SCHEMA);
    this.#store = new SqliteGuestInteractionStore(
      options.database,
      options.guestData ? { includeThreadSessionSchema: false } : {},
    );
    this.#checkInStore = new SqliteCheckInSupportStore(options.database);
    this.#guestData = options.guestData;
    this.#clock = options.clock ?? (() => new Date());
    this.#paymentWarningWindowMs = options.paymentWarningWindowMs ?? DEFAULT_PAYMENT_WARNING_WINDOW_MS;
    this.#writeLog = options.log ?? ((line) => console.error(line));
  }

  /** One lazy sweep pass. Never throws; overlapping calls return a zeroed report. */
  async sweep(): Promise<ConciergeRoutinesReport> {
    if (this.#sweeping) return { emitted: 0, skipped: 0, duplicates: 0 };
    this.#sweeping = true;
    const report = { emitted: 0, skipped: 0, duplicates: 0 };
    try {
      const now = this.#clock();
      await this.#sweepOffers(now, report);
      await this.#sweepCheckIns(now, report);
    } catch (error) {
      this.#writeLog(
        JSON.stringify({
          event: "concierge_routines_sweep_failed",
          errorClass: error instanceof Error ? error.constructor.name : typeof error,
        }),
      );
    } finally {
      this.#sweeping = false;
    }
    return report;
  }

  async #sweepOffers(
    now: Date,
    report: { emitted: number; skipped: number; duplicates: number },
  ): Promise<void> {
    const nowMs = now.getTime();
    for (const offerId of this.#store.listConditionalOfferIds()) {
      const offer = this.#store.findConditionalOffer(offerId);
      if (!offer) continue;
      if (this.#store.findBookingSnapshotByOfferId(offer.offerId) !== null) continue;
      if (offer.status !== "issued" && offer.status !== "accepted") continue;

      const { expiresAt } = parseOfferWindow(offer.offerJson);
      if (!expiresAt) continue;
      const expiresAtMs = Date.parse(expiresAt);
      if (!Number.isFinite(expiresAtMs) || nowMs >= expiresAtMs) continue;

      const request = this.#store.findBookingRequest(offer.requestId);
      if (!request) continue;

      if (offer.status === "issued") {
        await this.#emitProactive({
          notificationKey: `proactive.offer_issued:${offer.offerId}`,
          kind: "proactive.offer_issued",
          primaryGuestId: request.primaryGuestId,
          tenantId: offer.tenantId,
          correlationIds: [offer.offerId, offer.requestId],
          text: GUEST_PROACTIVE_COPY.offerReady,
          now,
          report,
        });
      }

      if (expiresAtMs - nowMs <= this.#paymentWarningWindowMs) {
        await this.#emitProactive({
          notificationKey: `proactive.payment_window_warning:${offer.offerId}`,
          kind: "proactive.payment_window_warning",
          primaryGuestId: request.primaryGuestId,
          tenantId: offer.tenantId,
          correlationIds: [offer.offerId, offer.requestId],
          text: GUEST_PROACTIVE_COPY.paymentWindowWarning,
          now,
          report,
        });
      }
    }
  }

  async #sweepCheckIns(
    now: Date,
    report: { emitted: number; skipped: number; duplicates: number },
  ): Promise<void> {
    const lagos = lagosDayAndMinutes(now);
    if (lagos.minutes > CHECKIN_LATEST_ARRIVAL_MINUTES) return;

    for (const offerId of this.#store.listBookingSnapshotOfferIds()) {
      const snapshot = this.#store.findBookingSnapshotByOfferId(offerId);
      if (!snapshot) continue;

      const offer = this.#store.findConditionalOffer(snapshot.offerId);
      const request = offer ? this.#store.findBookingRequest(offer.requestId) : null;
      const parsed = parseBookingSnapshot(snapshot.reservationJson, snapshot.contractJson);

      if (parsed.reservationStatus !== null && parsed.reservationStatus !== "confirmed") continue;

      const checkInDate = parsed.checkInDate ?? request?.checkIn ?? null;
      const primaryGuestId = request?.primaryGuestId ?? parsed.primaryGuestId;
      const tenantId = offer?.tenantId ?? request?.tenantId ?? parsed.tenantId;
      if (!checkInDate || !primaryGuestId || !tenantId) continue;
      if (checkInDate !== lagos.date) continue;

      await this.#emitProactive({
        notificationKey: `proactive.checkin_window:${snapshot.reservationId}:${checkInDate}`,
        kind: "proactive.checkin_window",
        primaryGuestId,
        tenantId,
        reservationId: snapshot.reservationId,
        correlationIds: [snapshot.offerId, ...(offer ? [offer.requestId] : [])],
        text: GUEST_PROACTIVE_COPY.checkinDayReady,
        now,
        report,
      });
    }
  }

  #hasHumanTakeover(primaryGuestId: string, tenantId: string, reservationId?: string): boolean {
    if (reservationId && isHumanTakeoverActive(this.#checkInStore.load(reservationId))) {
      return true;
    }
    for (const offerId of this.#store.listBookingSnapshotOfferIds()) {
      const snapshot = this.#store.findBookingSnapshotByOfferId(offerId);
      if (!snapshot) continue;
      const offer = this.#store.findConditionalOffer(snapshot.offerId);
      const request = offer ? this.#store.findBookingRequest(offer.requestId) : null;
      const parsed = parseBookingSnapshot(snapshot.reservationJson, snapshot.contractJson);
      const guest = request?.primaryGuestId ?? parsed.primaryGuestId;
      const tenant = offer?.tenantId ?? request?.tenantId ?? parsed.tenantId;
      if (guest === primaryGuestId && tenant === tenantId) {
        if (isHumanTakeoverActive(this.#checkInStore.load(snapshot.reservationId))) {
          return true;
        }
      }
    }
    return false;
  }

  #isNotificationRecorded(key: string): boolean {
    const row = this.#database
      .prepare("SELECT status FROM pilot_notifications WHERE notification_key = $key")
      .get({ $key: key });
    return row?.status === "sent" || row?.status === "skipped";
  }

  #recordNotification(
    key: string,
    kind: string,
    status: "sent" | "skipped",
    attempts: number,
    at: Date,
  ): void {
    this.#database
      .prepare(
        `INSERT INTO pilot_notifications (notification_key, kind, status, attempts, updated_at)
         VALUES ($key, $kind, $status, $attempts, $at)
         ON CONFLICT(notification_key) DO UPDATE SET status = $status, attempts = $attempts, updated_at = $at`,
      )
      .run({
        $key: key,
        $kind: kind,
        $status: status,
        $attempts: attempts,
        $at: at.toISOString(),
      });
  }

  async #emitProactive(input: {
    readonly notificationKey: string;
    readonly kind: string;
    readonly primaryGuestId: string;
    readonly tenantId: string;
    readonly reservationId?: string;
    readonly correlationIds: readonly string[];
    readonly text: string;
    readonly now: Date;
    readonly report: { emitted: number; skipped: number; duplicates: number };
  }): Promise<void> {
    if (this.#isNotificationRecorded(input.notificationKey)) return;

    if (this.#hasHumanTakeover(input.primaryGuestId, input.tenantId, input.reservationId)) {
      this.#recordNotification(input.notificationKey, input.kind, "skipped", 0, input.now);
      input.report.skipped++;
      return;
    }

    const threads = this.#guestData
      ? await this.#guestData.findThreadsForPrincipal(input.primaryGuestId, input.tenantId)
      : this.#store.findThreadsForPrincipal(input.primaryGuestId, input.tenantId);

    const target = selectThreadTarget(threads, input.correlationIds);
    if (!target) {
      this.#recordNotification(input.notificationKey, input.kind, "skipped", 0, input.now);
      input.report.skipped++;
      return;
    }

    const eventInput = {
      threadId: target.threadId,
      tenantId: input.tenantId,
      taskId: target.taskId,
      domain: STAYS_DOMAIN,
      eventId: sanitizeEventId(input.notificationKey),
      text: input.text,
      createdAt: input.now.toISOString(),
    };

    const result = this.#guestData
      ? await this.#guestData.appendProactiveLaneEvent(eventInput)
      : this.#store.appendProactiveLaneEvent(eventInput);

    if (result.appended) {
      this.#recordNotification(input.notificationKey, input.kind, "sent", 1, input.now);
      input.report.emitted++;
    } else if (result.duplicate) {
      this.#recordNotification(input.notificationKey, input.kind, "sent", 1, input.now);
      input.report.duplicates++;
    } else {
      this.#recordNotification(input.notificationKey, input.kind, "skipped", 0, input.now);
      input.report.skipped++;
    }
  }
}
