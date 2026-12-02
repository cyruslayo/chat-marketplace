import type { SqlDatabase } from "../../../packages/platform-core/src/sql-database.js";
import type { BookingRequestStatus } from "./booking-request.js";
import { createHash } from "node:crypto";
import { normalizeContactEmail } from "../../../packages/platform-core/src/accounts/contact.js";
import { redactLaneText } from "../../../packages/platform-core/src/redaction.js";
import {
  appendProactiveLaneEventRecord,
  readLaneTimeline,
  type LaneRestoreResult,
  type ProactiveLaneEventInput,
  type ProactiveLaneEventResult,
} from "../../../packages/platform-core/src/lane-restore.js";
import { THREAD_SESSION_SCHEMA } from "../../../packages/platform-core/src/thread-schema.js";
import type { CardCheckoutSessionStatus } from "./card-payment.js";

/**
 * Durable Guest booking interaction store (ADR-0070/0071/0074/0075/0079).
 *
 * The Guest composition previously kept its threads, browser session bindings,
 * drafts, booking requests, offers, checkout sessions and payment idempotency
 * records in process memory, so a process restart lost the active journey.
 *
 * This store keeps only the durable interaction projection and workflow
 * correlation needed to restore a journey server-side after restart:
 *
 *  - browser session bindings (opaque id, salted hash of the session secret,
 *    principal and tenant) so a restart can re-authenticate the same Guest
 *    without ever persisting the bearer session cookie,
 *  - thread state (identity, timeline projection, discovery correlation, the
 *    authoritative domain aggregate ids it references, and the current surface
 *    stage) so a restart can re-derive the current projection,
 *  - the authoritative domain records that must survive restart (Request
 *    Drafts, Booking Requests, Conditional Booking Offers, checkout sessions,
 *    Live Payment Attempts and processed PSP references).
 *
 * The store never persists bearer session cookies (only a salted hash), PSP
 * checkout URLs, payment credentials, card details, OTP values, raw identity
 * evidence, protected access data or raw risk material. The thread row only
 * references domain aggregates by opaque id; each aggregate has its own table
 * because no other durable repository owns it in this composition.
 */
export interface DurableGuestSessionBinding {
  readonly sessionId: string;
  readonly sessionSecretHash: string;
  readonly principalId: string;
  readonly tenantId: string;
}

/** Issue 03e (ADR 0107 decision 11): the roles a lane row may hold. Model text and tool results are not timeline roles and are refused. */
export const LANE_EVENT_ROLES = ["user", "assistant", "receipt"] as const;
export type DurableLaneEventRole = (typeof LANE_EVENT_ROLES)[number];

/** Issue 03e: one guest-visible timeline entry of one task's lane, as the thread writes it (ADR 0107 decision 11). */
export interface DurableLaneEvent {
  readonly taskId: string;
  readonly domain: string;
  /** The entry's position in its lane, per task, from 1. It is durable: it continues across a cold restore. */
  readonly seq: number;
  readonly role: DurableLaneEventRole;
  readonly text: string;
  readonly createdAt: string;
}

export interface DurableGuestThreadRecord {
  readonly threadId: string;
  readonly principalId: string;
  readonly tenantId: string;
  /**
   * The full server-owned interaction projection that restoration needs:
   * timeline, workflow aggregate ids, active stage, discovery correlation and
   * the draft quote facts. A2UI messages and model history are never stored.
   */
  readonly threadJson: string;
  /**
   * Issue 03e (ADR 0107 decision 11, owner decision O4): the lane event rows to write in the same transaction as the thread.
   * Absent means no rows. Each row's `text` is redacted by the writer before it is stored.
   */
  readonly laneEvents?: readonly DurableLaneEvent[];
}

export interface DurableBookingRequestDraft {
  readonly draftId: string;
  readonly unitId: string;
  readonly primaryGuestId: string;
  readonly primaryGuestName: string;
  readonly occupants: readonly string[];
  readonly selfBookingAttestationAccepted: boolean;
  readonly selfBookingAttestationVersion: string;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly createdAt: string;
}

export interface DurableBookingRequest {
  readonly requestId: string;
  readonly draftId: string;
  readonly unitId: string;
  readonly tenantId: string;
  readonly operatorId: string | null;
  readonly primaryGuestId: string;
  readonly primaryGuestName: string;
  readonly occupants: readonly string[];
  readonly checkIn: string;
  readonly checkOut: string;
  readonly nights: number;
  readonly quoteJson: string;
  readonly inventoryCommitmentId: string;
  readonly disclosedAt: string;
  readonly deliveryDeadlineAt: string;
  readonly operatorResponseDeadlineAt: string;
  readonly delivered: boolean;
  readonly deliveredAt: string | null;
  readonly status: BookingRequestStatus;
  readonly confirmedAt: string | null;
  readonly declinedAt: string | null;
  readonly declineReason: string | null;
  readonly phoneNumber: string | null;
  /**
   * The contact email the request was made with, recorded once when the request is first saved and never rewritten
   * (ADR 0093). Absent or null on legacy requests, which are therefore not claimable by email.
   */
  readonly contactEmailSnapshot?: string | null;
}

export interface DurableConditionalOffer {
  readonly offerId: string;
  readonly requestId: string;
  readonly inventoryCommitmentId: string;
  readonly unitId: string;
  readonly tenantId: string;
  readonly offerJson: string;
  readonly status: string;
  readonly issuedAt: string;
  readonly acceptedAt: string | null;
  readonly tokenUsed: boolean;
  readonly offerVersion: number;
}

export interface DurableCardCheckoutSession {
  readonly checkoutId: string;
  readonly offerId: string;
  readonly pspReference: string;
  readonly totalAmountDueNowKobo: number;
  readonly amountKobo: number;
  readonly purpose: "stay" | "security_deposit";
  readonly currency: "NGN";
  readonly contactEmail: string;
  readonly providerEnvironment?: "test" | "live";
  /** The approved Paystack checkout address the server received for this attempt (issue 66). Absent when none is stored. */
  readonly checkoutUrl?: string;
  readonly expiresAt: string;
  readonly status: CardCheckoutSessionStatus;
}

export interface DurableLivePaymentAttempt {
  readonly attemptId: string;
  readonly offerId: string;
  readonly method: string;
  readonly purpose: "stay" | "security_deposit";
  readonly status: "active" | "terminal";
  readonly startedAt: string;
  readonly expiresAt: string;
}

export interface DurableProcessedPspReference {
  readonly pspReference: string;
  readonly reservationId: string;
  readonly contractId: string;
  readonly offerId: string;
  readonly tenantId: string | null;
}

/**
 * Compact authoritative booking state snapshot for one confirmed booking.
 * The authoritative domain repository (BookingStateRepository) is rehydrated
 * from this at composition construction after a restart; no command is re-run.
 */
export interface DurableBookingSnapshot {
  readonly reservationId: string;
  readonly contractId: string;
  readonly offerId: string;
  readonly reservationJson: string;
  readonly contractJson: string;
  readonly confirmedAt: string;
}

/**
 * Compact payment-journey state for an offer that reached the stay-settled /
 * deposit-required / processing / confirmed boundary.
 */
export interface DurablePaymentJourneySnapshot {
  readonly offerId: string;
  readonly journeyJson: string;
  readonly journeyVersion: number;
  readonly stage: string;
  readonly updatedAt: string;
}

/** Deterministic projection of the recorded session secret into an opaque stored hash. */
export function hashSessionSecret(secret: string): string {
  return createHash("sha256")
    .update(`guest-session-v1:${secret}`)
    .digest("hex");
}

interface ThreadRow {
  thread_id: string;
  principal_id: string;
  tenant_id: string;
  thread_json: string;
}

interface BookingRequestDraftRow {
  draft_id: string;
  unit_id: string;
  primary_guest_id: string;
  primary_guest_name: string;
  occupants_json: string;
  self_booking_attestation_accepted: number;
  self_booking_attestation_version: string;
  check_in: string;
  check_out: string;
  created_at: string;
}

interface BookingRequestRow {
  request_id: string;
  draft_id: string;
  unit_id: string;
  tenant_id: string;
  operator_id: string | null;
  primary_guest_id: string;
  primary_guest_name: string;
  occupants_json: string;
  check_in: string;
  check_out: string;
  nights: number;
  quote_json: string;
  inventory_commitment_id: string;
  disclosed_at: string;
  delivery_deadline_at: string;
  operator_response_deadline_at: string;
  delivered: number;
  delivered_at: string | null;
  status: string;
  confirmed_at: string | null;
  declined_at: string | null;
  decline_reason: string | null;
  phone_number: string | null;
}

interface ConditionalOfferRow {
  offer_id: string;
  request_id: string;
  inventory_commitment_id: string;
  unit_id: string;
  tenant_id: string;
  offer_json: string;
  status: string;
  issued_at: string;
  accepted_at: string | null;
  token_used: number;
  offer_version: number;
}

interface CardCheckoutSessionRow {
  checkout_id: string;
  offer_id: string;
  psp_reference: string;
  total_amount_due_now_kobo: number;
  amount_kobo: number;
  purpose: string;
  currency: string;
  contact_email: string | null;
  provider_environment: string | null;
  checkout_url: string | null;
  expires_at: string;
  status: string;
}

interface LivePaymentAttemptRow {
  attempt_id: string;
  offer_id: string;
  method: string;
  purpose: string;
  status: string;
  started_at: string;
  expires_at: string;
}

interface ProcessedPspReferenceRow {
  psp_reference: string;
  reservation_id: string;
  contract_id: string;
  offer_id: string;
  tenant_id: string | null;
}

interface BookingSnapshotRow {
  reservation_id: string;
  contract_id: string;
  offer_id: string;
  reservation_json: string;
  contract_json: string;
  confirmed_at: string;
}

interface PaymentJourneySnapshotRow {
  offer_id: string;
  journey_json: string;
  journey_version: number;
  stage: string;
  updated_at: string;
}

function parseNames(json: string): readonly string[] {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed)
      ? Object.freeze(
          parsed.filter((name): name is string => typeof name === "string"),
        )
      : [];
  } catch {
    return [];
  }
}

function bookingRequestFromRow(row: BookingRequestRow): DurableBookingRequest {
  return Object.freeze({
    requestId: row.request_id,
    draftId: row.draft_id,
    unitId: row.unit_id,
    tenantId: row.tenant_id,
    operatorId: row.operator_id,
    primaryGuestId: row.primary_guest_id,
    primaryGuestName: row.primary_guest_name,
    occupants: parseNames(row.occupants_json),
    checkIn: row.check_in,
    checkOut: row.check_out,
    nights: row.nights,
    quoteJson: row.quote_json,
    inventoryCommitmentId: row.inventory_commitment_id,
    disclosedAt: row.disclosed_at,
    deliveryDeadlineAt: row.delivery_deadline_at,
    operatorResponseDeadlineAt: row.operator_response_deadline_at,
    delivered: parseBoolean(row.delivered),
    deliveredAt: row.delivered_at,
    // Pass-through, as before: a stored value outside BOOKING_REQUEST_STATUSES is returned unchanged. The manager's
    // guards refuse it by name ("Cannot ... in status '...'"), so no unknown status is ever acted on.
    status: row.status as BookingRequestStatus,
    confirmedAt: row.confirmed_at,
    declinedAt: row.declined_at,
    declineReason: row.decline_reason,
    phoneNumber: row.phone_number,
  });
}

/** Non-empty, de-duplicated principal ids. Blank entries are dropped so an empty scope reads nothing. */
function distinctPrincipals(principalIds: readonly string[]): string[] {
  return [...new Set(principalIds.filter((id) => typeof id === "string" && id.trim() !== ""))];
}

function storedText(value: unknown): string {
  if (typeof value !== "string") throw new TypeError("Stored interaction field must be text");
  return value;
}

function boolToInt(value: boolean): number {
  return value ? 1 : 0;
}

function parseBoolean(value: number): boolean {
  return value === 1;
}

function requiredPurpose(value: unknown): "stay" | "security_deposit" {
  return value === "security_deposit" ? "security_deposit" : "stay";
}

/**
 * Issue 15: maps only the four known card checkout statuses (union in card-payment.ts). An unknown stored value fails
 * closed. The message carries no ids or row data (ADR 0075).
 */
function checkoutSessionStatus(value: unknown): CardCheckoutSessionStatus {
  if (value === "initiated" || value === "completed" || value === "expired" || value === "failed") return value;
  throw new Error("Unknown card checkout session status");
}

/**
 * The immutable contact-email snapshot of each Booking Request (ADR 0093). One row per request, inserted only when the
 * request is first saved, so the claim evidence never changes after creation and is never read from guest_contacts.
 * Kept as its own table rather than a column so that migrations and the Node constructor cannot both add it.
 */
export const GUEST_REQUEST_CONTACT_SCHEMA = `
      CREATE TABLE IF NOT EXISTS guest_booking_request_contacts (
        request_id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        contact_email TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_guest_request_contacts_email
        ON guest_booking_request_contacts (tenant_id, contact_email);
    `;

export const GUEST_INTERACTION_SCHEMA = `
      CREATE TABLE IF NOT EXISTS guest_request_drafts (
        draft_id TEXT PRIMARY KEY,
        unit_id TEXT NOT NULL,
        primary_guest_id TEXT NOT NULL,
        primary_guest_name TEXT NOT NULL,
        occupants_json TEXT NOT NULL,
        self_booking_attestation_accepted INTEGER NOT NULL,
        self_booking_attestation_version TEXT NOT NULL,
        check_in TEXT NOT NULL,
        check_out TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS guest_booking_requests (
        request_id TEXT PRIMARY KEY,
        draft_id TEXT NOT NULL,
        unit_id TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        operator_id TEXT,
        primary_guest_id TEXT NOT NULL,
        primary_guest_name TEXT NOT NULL,
        occupants_json TEXT NOT NULL,
        check_in TEXT NOT NULL,
        check_out TEXT NOT NULL,
        nights INTEGER NOT NULL,
        quote_json TEXT NOT NULL,
        inventory_commitment_id TEXT NOT NULL,
        disclosed_at TEXT NOT NULL,
        delivery_deadline_at TEXT NOT NULL,
        operator_response_deadline_at TEXT NOT NULL,
        delivered INTEGER NOT NULL,
        delivered_at TEXT,
        status TEXT NOT NULL,
        confirmed_at TEXT,
        declined_at TEXT,
        decline_reason TEXT,
        phone_number TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_guest_requests_principal
        ON guest_booking_requests (primary_guest_id, tenant_id);

      CREATE TABLE IF NOT EXISTS guest_conditional_offers (
        offer_id TEXT PRIMARY KEY,
        request_id TEXT NOT NULL,
        inventory_commitment_id TEXT NOT NULL,
        unit_id TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        offer_json TEXT NOT NULL,
        status TEXT NOT NULL,
        issued_at TEXT NOT NULL,
        accepted_at TEXT,
        token_used INTEGER NOT NULL,
        offer_version INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_guest_offers_request
        ON guest_conditional_offers (request_id);

      CREATE TABLE IF NOT EXISTS guest_checkout_sessions (
        checkout_id TEXT PRIMARY KEY,
        offer_id TEXT NOT NULL,
        psp_reference TEXT NOT NULL,
        total_amount_due_now_kobo INTEGER NOT NULL,
        amount_kobo INTEGER NOT NULL,
        purpose TEXT NOT NULL,
        currency TEXT NOT NULL,
        contact_email TEXT NOT NULL,
        provider_environment TEXT,
        expires_at TEXT NOT NULL,
        status TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_guest_sessions_offer
        ON guest_checkout_sessions (offer_id);
      CREATE INDEX IF NOT EXISTS idx_guest_sessions_reference
        ON guest_checkout_sessions (psp_reference);

      CREATE TABLE IF NOT EXISTS guest_live_payment_attempts (
        attempt_id TEXT PRIMARY KEY,
        offer_id TEXT NOT NULL,
        method TEXT NOT NULL,
        purpose TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at TEXT NOT NULL,
        expires_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_guest_attempts_offer
        ON guest_live_payment_attempts (offer_id);

      CREATE TABLE IF NOT EXISTS guest_processed_psp_references (
        psp_reference TEXT PRIMARY KEY,
        reservation_id TEXT NOT NULL,
        contract_id TEXT NOT NULL,
        offer_id TEXT NOT NULL,
        tenant_id TEXT
      );

      CREATE TABLE IF NOT EXISTS guest_booking_snapshots (
        reservation_id TEXT PRIMARY KEY,
        contract_id TEXT NOT NULL,
        offer_id TEXT NOT NULL,
        reservation_json TEXT NOT NULL,
        contract_json TEXT NOT NULL,
        confirmed_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_guest_booking_snapshots_offer
        ON guest_booking_snapshots (offer_id);

      CREATE TABLE IF NOT EXISTS guest_payment_journey_snapshots (
        offer_id TEXT PRIMARY KEY,
        journey_json TEXT NOT NULL,
        journey_version INTEGER NOT NULL,
        stage TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `;

/**
 * Demo-launch issue 10 (ADR 0092 Later Period Payments, ADR 0046 one live attempt, ADR 0045 refund of late or superseded
 * money). Applied idempotently by the store constructor so the Node store and the Cloudflare shortlet object both get it
 * without a new schema migration version.
 */
export const PERIOD_PAYMENT_SCHEMA = `
      CREATE TABLE IF NOT EXISTS guest_period_payment_sessions (
        psp_reference TEXT PRIMARY KEY,
        checkout_id TEXT NOT NULL,
        offer_id TEXT NOT NULL,
        period_index INTEGER NOT NULL,
        amount_kobo INTEGER NOT NULL,
        currency TEXT NOT NULL,
        contact_email TEXT NOT NULL,
        provider_environment TEXT,
        started_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        status TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_guest_period_sessions_period
        ON guest_period_payment_sessions (offer_id, period_index);

      CREATE TABLE IF NOT EXISTS guest_period_payments (
        offer_id TEXT NOT NULL,
        period_index INTEGER NOT NULL,
        psp_reference TEXT NOT NULL UNIQUE,
        amount_kobo INTEGER NOT NULL,
        currency TEXT NOT NULL,
        paid_at TEXT NOT NULL,
        PRIMARY KEY (offer_id, period_index)
      );

      CREATE TABLE IF NOT EXISTS guest_period_payment_refunds (
        psp_reference TEXT PRIMARY KEY,
        offer_id TEXT NOT NULL,
        period_index INTEGER NOT NULL,
        amount_kobo INTEGER NOT NULL,
        currency TEXT NOT NULL,
        reason TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_guest_period_refunds_offer
        ON guest_period_payment_refunds (offer_id);
    `;

export interface DurablePeriodPaymentSession {
  readonly pspReference: string;
  readonly checkoutId: string;
  readonly offerId: string;
  readonly periodIndex: number;
  readonly amountKobo: number;
  readonly currency: "NGN";
  readonly contactEmail: string;
  readonly providerEnvironment?: "test" | "live";
  readonly startedAt: string;
  readonly expiresAt: string;
  readonly status: "initiated" | "completed" | "superseded" | "expired";
}

export interface DurablePeriodPayment {
  readonly offerId: string;
  readonly periodIndex: number;
  readonly pspReference: string;
  readonly amountKobo: number;
  readonly currency: "NGN";
  readonly paidAt: string;
}

export interface DurablePeriodPaymentRefund {
  readonly pspReference: string;
  readonly offerId: string;
  readonly periodIndex: number;
  readonly amountKobo: number;
  readonly currency: "NGN";
  readonly reason: "superseded" | "expired" | "late" | "period_already_paid";
  readonly recordedAt: string;
}

interface PeriodSessionRow {
  psp_reference: string;
  checkout_id: string;
  offer_id: string;
  period_index: number;
  amount_kobo: number;
  currency: string;
  contact_email: string;
  provider_environment: string | null;
  started_at: string;
  expires_at: string;
  status: string;
}

interface PeriodPaymentRow {
  offer_id: string;
  period_index: number;
  psp_reference: string;
  amount_kobo: number;
  currency: string;
  paid_at: string;
}

interface PeriodRefundRow {
  psp_reference: string;
  offer_id: string;
  period_index: number;
  amount_kobo: number;
  currency: string;
  reason: string;
  recorded_at: string;
}

function periodSessionFromRow(row: PeriodSessionRow): DurablePeriodPaymentSession {
  return Object.freeze({
    pspReference: row.psp_reference,
    checkoutId: row.checkout_id,
    offerId: row.offer_id,
    periodIndex: row.period_index,
    amountKobo: row.amount_kobo,
    currency: "NGN" as const,
    contactEmail: row.contact_email,
    ...(row.provider_environment === "test" || row.provider_environment === "live" ? { providerEnvironment: row.provider_environment } : {}),
    startedAt: row.started_at,
    expiresAt: row.expires_at,
    status: row.status as DurablePeriodPaymentSession["status"],
  });
}

function isLaneEventRole(value: unknown): value is DurableLaneEventRole {
  return typeof value === "string" && (LANE_EVENT_ROLES as readonly string[]).includes(value);
}

/**
 * Issue 03e: the lane events a save carries, checked by shape before anything is written (fail closed). A role outside the timeline
 * roles, a sequence below 1 or a non-text field returns null. The platform object refuses the save with a 400 when this returns null.
 */
export function parseDurableLaneEvents(value: unknown): readonly DurableLaneEvent[] | null {
  if (!Array.isArray(value)) return null;
  const parsed: DurableLaneEvent[] = [];
  for (const entry of value as readonly unknown[]) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return null;
    const { taskId, domain, seq, role, text, createdAt } = entry as Record<string, unknown>;
    if (typeof taskId !== "string" || taskId === "" || taskId.length > 120) return null;
    if (typeof domain !== "string" || domain === "" || domain.length > 120) return null;
    if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 1) return null;
    if (!isLaneEventRole(role)) return null;
    if (typeof text !== "string" || typeof createdAt !== "string" || createdAt === "") return null;
    parsed.push(Object.freeze({ taskId, domain, seq, role, text, createdAt }));
  }
  return Object.freeze(parsed);
}

const UPSERT_THREAD_SQL = `
      INSERT INTO guest_threads (thread_id, principal_id, tenant_id, thread_json)
      VALUES ($threadId, $principalId, $tenantId, $threadJson)
      ON CONFLICT(thread_id) DO UPDATE SET
        principal_id = excluded.principal_id,
        tenant_id = excluded.tenant_id,
        thread_json = excluded.thread_json
    `;

/**
 * Issue 03e (ADR 0107 decision 11, owner decision O4): an upsert keyed on event_id. A replay with the same content changes nothing.
 * The same event_id with other content sets the NOT NULL key to NULL, so the statement fails and the save's transaction rolls back
 * with it. The writer never reads the table to decide this (AC7).
 */
const INSERT_LANE_EVENT_SQL = `
      INSERT INTO guest_thread_lane_events (event_id, thread_id, tenant_id, task_id, domain, seq, role, text_redacted, created_at)
      VALUES ($eventId, $threadId, $tenantId, $taskId, $domain, $seq, $role, $textRedacted, $createdAt)
      ON CONFLICT(event_id) DO UPDATE SET event_id = CASE WHEN
        thread_id = excluded.thread_id AND tenant_id = excluded.tenant_id AND task_id = excluded.task_id
        AND domain = excluded.domain AND seq = excluded.seq AND role = excluded.role
        AND text_redacted = excluded.text_redacted
        THEN event_id ELSE NULL END
    `;

/**
 * Saves a thread and its lane rows in one transaction (ADR 0107 decision 11). Shared by the shortlet store and the platform object,
 * so both write the same rows. Each row text is redacted before insert (ADR 0075).
 */
export function saveThreadRecord(database: SqlDatabase, thread: DurableGuestThreadRecord): void {
  database.transaction(() => {
    database.prepare(UPSERT_THREAD_SQL).run({
      $threadId: thread.threadId,
      $principalId: thread.principalId,
      $tenantId: thread.tenantId,
      $threadJson: thread.threadJson,
    });
    for (const event of thread.laneEvents ?? []) {
      if (!isLaneEventRole(event.role) || !Number.isSafeInteger(event.seq) || event.seq < 1)
        throw new Error("Lane event refused: the role or sequence is outside the stored shape");
      try {
        database.prepare(INSERT_LANE_EVENT_SQL).run({
          $eventId: `${thread.threadId}:${event.taskId}:${event.seq}`,
          $threadId: thread.threadId,
          $tenantId: thread.tenantId,
          $taskId: event.taskId,
          $domain: event.domain,
          $seq: event.seq,
          $role: event.role,
          // ADR 0075 and ADR 0093, owner decision 2 (issue 03h): the same rule as the timeline, so the row text equals the timeline text.
          $textRedacted: redactLaneText(event.text),
          $createdAt: event.createdAt,
        });
      } catch {
        throw new Error("Lane event write refused: it conflicts with a stored row");
      }
    }
  });
}

export class SqliteGuestInteractionStore {
  readonly #database: SqlDatabase;

  constructor(database: SqlDatabase, options: { readonly includeThreadSessionSchema?: boolean } = {}) {
    this.#database = database;
    this.#database.exec(GUEST_INTERACTION_SCHEMA);
    this.#database.exec(PERIOD_PAYMENT_SCHEMA);
    // Local SQLite adapters retain their historical co-located composition; the Cloudflare split opts out and mounts this
    // schema only in PlatformDO (ADR 0101).
    if (options.includeThreadSessionSchema !== false) this.#database.exec(THREAD_SESSION_SCHEMA);
    this.#database.exec(GUEST_REQUEST_CONTACT_SCHEMA);
    const requestColumns = this.#database
      .prepare("PRAGMA table_info(guest_booking_requests)")
      .all();
    if (!requestColumns.some((column) => column.name === "phone_number"))
      this.#database.exec(
        "ALTER TABLE guest_booking_requests ADD COLUMN phone_number TEXT",
      );
    const checkoutColumns = this.#database
      .prepare("PRAGMA table_info(guest_checkout_sessions)")
      .all();
    if (!checkoutColumns.some((column) => column.name === "contact_email"))
      this.#database.exec(
        "ALTER TABLE guest_checkout_sessions ADD COLUMN contact_email TEXT",
      );
    if (
      !checkoutColumns.some((column) => column.name === "provider_environment")
    )
      this.#database.exec(
        "ALTER TABLE guest_checkout_sessions ADD COLUMN provider_environment TEXT",
      );
    // Issue 66: the approved checkout address, nullable. Added here, not in a migration, because this constructor already
    // runs for every database and store (Node and Cloudflare), and a migration's ADD COLUMN could not be re-run safely.
    if (!checkoutColumns.some((column) => column.name === "checkout_url"))
      this.#database.exec(
        "ALTER TABLE guest_checkout_sessions ADD COLUMN checkout_url TEXT",
      );
  }

  #transaction<T>(operation: () => T): T {
    return this.#database.transaction(operation);
  }

  // --- Browser session bindings ---

  saveSessionBinding(binding: DurableGuestSessionBinding): void {
    this.#database
      .prepare(`
      INSERT INTO guest_session_bindings (session_id, session_secret_hash, principal_id, tenant_id)
      VALUES ($sessionId, $hash, $principalId, $tenantId)
      ON CONFLICT(session_id) DO UPDATE SET
        session_secret_hash = excluded.session_secret_hash,
        principal_id = excluded.principal_id,
        tenant_id = excluded.tenant_id
    `)
      .run({
        $sessionId: binding.sessionId,
        $hash: binding.sessionSecretHash,
        $principalId: binding.principalId,
        $tenantId: binding.tenantId,
      });
  }

  /**
   * Retires one browser session binding (ADR 0093): the sign-in and sign-out rotations replace the cookie, so the old
   * value stops authorizing anything. Rows of other sessions are untouched.
   */
  deleteSessionBinding(sessionId: string): void {
    this.#database
      .prepare("DELETE FROM guest_session_bindings WHERE session_id = $sessionId")
      .run({ $sessionId: sessionId });
  }

  /**
   * Retires every browser session bound to any of the given principals in one tenant (ADR 0070, ADR 0093): sign-out
   * everywhere ends the interaction authority attached to the account's Linked Principals. An empty set deletes nothing.
   */
  deleteSessionBindingsForPrincipals(principalIds: readonly string[], tenantId: string): void {
    for (const principalId of principalIds) {
      this.#database
        .prepare("DELETE FROM guest_session_bindings WHERE principal_id = $principalId AND tenant_id = $tenantId")
        .run({ $principalId: principalId, $tenantId: tenantId });
    }
  }

  findSessionBinding(sessionId: string): DurableGuestSessionBinding | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_session_bindings WHERE session_id = $sessionId",
      )
      .get({ $sessionId: sessionId }) as
      | {
          session_id: string;
          session_secret_hash: string;
          principal_id: string;
          tenant_id: string;
        }
      | undefined;
    if (!row) return null;
    return Object.freeze({
      sessionId: row.session_id,
      sessionSecretHash: row.session_secret_hash,
      principalId: row.principal_id,
      tenantId: row.tenant_id,
    });
  }

  listSessionBindingIds(): readonly string[] {
    const rows = this.#database
      .prepare("SELECT session_id FROM guest_session_bindings")
      .all();
    return Object.freeze(rows.map((row) => storedText(row.session_id)));
  }

  // --- Threads ---

  saveThread(thread: DurableGuestThreadRecord): void {
    saveThreadRecord(this.#database, thread);
  }

  /**
   * Issue 03h (ADR 0107 decision 11): one lane's rows for a cold restore, through the single lane reader. A lane the reader refuses
   * restores empty; the reader never falls back to other text.
   */
  findLaneTimeline(threadId: string, tenantId: string, taskId: string, cap: number): LaneRestoreResult {
    return readLaneTimeline(this.#database, { threadId, tenantId, taskId, cap });
  }

  appendProactiveLaneEvent(input: ProactiveLaneEventInput): ProactiveLaneEventResult {
    return appendProactiveLaneEventRecord(this.#database, input);
  }

  findThread(threadId: string): DurableGuestThreadRecord | null {
    const row = this.#database
      .prepare("SELECT * FROM guest_threads WHERE thread_id = $threadId")
      .get({ $threadId: threadId }) as ThreadRow | undefined;
    if (!row) return null;
    return Object.freeze({
      threadId: row.thread_id,
      principalId: row.principal_id,
      tenantId: row.tenant_id,
      threadJson: row.thread_json,
    });
  }

  findThreadsForPrincipal(
    principalId: string,
    tenantId: string,
  ): DurableGuestThreadRecord[] {
    const rows = this.#database
      .prepare(
        "SELECT * FROM guest_threads WHERE principal_id = $principalId AND tenant_id = $tenantId",
      )
      .all({
        $principalId: principalId,
        $tenantId: tenantId,
      });
    return rows.map((row) =>
      Object.freeze({
        threadId: storedText(row.thread_id),
        principalId: storedText(row.principal_id),
        tenantId: storedText(row.tenant_id),
        threadJson: storedText(row.thread_json),
      }),
    );
  }

  /**
   * The threads of any of the given principals in one tenant (ADR 0093). An empty principal set or a missing tenant reads
   * nothing; a session never reads another principal's threads by default.
   */
  findThreadsForPrincipals(
    principalIds: readonly string[],
    tenantId: string,
  ): DurableGuestThreadRecord[] {
    const ids = distinctPrincipals(principalIds);
    if (ids.length === 0 || !tenantId) return [];
    const rows = this.#database
      .prepare(`SELECT * FROM guest_threads
        WHERE tenant_id = ? AND principal_id IN (${ids.map(() => "?").join(", ")})
        ORDER BY thread_id`)
      .all([tenantId, ...ids]);
    return rows.map((row) =>
      Object.freeze({
        threadId: storedText(row.thread_id),
        principalId: storedText(row.principal_id),
        tenantId: storedText(row.tenant_id),
        threadJson: storedText(row.thread_json),
      }),
    );
  }

  // --- Request Drafts ---

  listDraftIds(): readonly string[] {
    const rows = this.#database
      .prepare("SELECT draft_id FROM guest_request_drafts")
      .all();
    return Object.freeze(rows.map((row) => storedText(row.draft_id)));
  }

  saveDraft(draft: DurableBookingRequestDraft): void {
    this.#database
      .prepare(`
      INSERT INTO guest_request_drafts (
        draft_id, unit_id, primary_guest_id, primary_guest_name, occupants_json,
        self_booking_attestation_accepted, self_booking_attestation_version,
        check_in, check_out, created_at)
      VALUES ($draftId, $unitId, $primaryGuestId, $primaryGuestName, $occupantsJson,
        $selfBookingAttestationAccepted, $selfBookingAttestationVersion,
        $checkIn, $checkOut, $createdAt)
      ON CONFLICT(draft_id) DO UPDATE SET
        unit_id = excluded.unit_id,
        primary_guest_id = excluded.primary_guest_id,
        primary_guest_name = excluded.primary_guest_name,
        occupants_json = excluded.occupants_json,
        self_booking_attestation_accepted = excluded.self_booking_attestation_accepted,
        self_booking_attestation_version = excluded.self_booking_attestation_version,
        check_in = excluded.check_in,
        check_out = excluded.check_out,
        created_at = excluded.created_at
    `)
      .run({
        $draftId: draft.draftId,
        $unitId: draft.unitId,
        $primaryGuestId: draft.primaryGuestId,
        $primaryGuestName: draft.primaryGuestName,
        $occupantsJson: JSON.stringify(draft.occupants),
        $selfBookingAttestationAccepted: boolToInt(
          draft.selfBookingAttestationAccepted,
        ),
        $selfBookingAttestationVersion: draft.selfBookingAttestationVersion,
        $checkIn: draft.checkIn,
        $checkOut: draft.checkOut,
        $createdAt: draft.createdAt,
      });
  }

  findDraft(draftId: string): DurableBookingRequestDraft | null {
    const row = this.#database
      .prepare("SELECT * FROM guest_request_drafts WHERE draft_id = $draftId")
      .get({ $draftId: draftId }) as BookingRequestDraftRow | undefined;
    if (!row) return null;
    return Object.freeze({
      draftId: row.draft_id,
      unitId: row.unit_id,
      primaryGuestId: row.primary_guest_id,
      primaryGuestName: row.primary_guest_name,
      occupants: parseNames(row.occupants_json),
      selfBookingAttestationAccepted: parseBoolean(
        row.self_booking_attestation_accepted,
      ),
      selfBookingAttestationVersion: row.self_booking_attestation_version,
      checkIn: row.check_in,
      checkOut: row.check_out,
      createdAt: row.created_at,
    });
  }

  // --- Booking Requests ---

  listBookingRequestIds(): readonly string[] {
    const rows = this.#database
      .prepare("SELECT request_id FROM guest_booking_requests")
      .all();
    return Object.freeze(rows.map((row) => storedText(row.request_id)));
  }

  saveBookingRequest(request: DurableBookingRequest): void {
    this.#transaction(() => {
    // ADR 0093: the contact snapshot is recorded only when the request is first saved, never on a later state change.
    const existed = this.#database
      .prepare("SELECT 1 AS present FROM guest_booking_requests WHERE request_id = $requestId")
      .get({ $requestId: request.requestId }) !== undefined;
    this.#database
      .prepare(`
      INSERT INTO guest_booking_requests (
        request_id, draft_id, unit_id, tenant_id, operator_id, primary_guest_id,
        primary_guest_name, occupants_json, check_in, check_out, nights, quote_json,
        inventory_commitment_id, disclosed_at, delivery_deadline_at,
        operator_response_deadline_at, delivered, delivered_at, status, confirmed_at,
        declined_at, decline_reason, phone_number)
      VALUES ($requestId, $draftId, $unitId, $tenantId, $operatorId, $primaryGuestId,
        $primaryGuestName, $occupantsJson, $checkIn, $checkOut, $nights, $quoteJson,
        $inventoryCommitmentId, $disclosedAt, $deliveryDeadlineAt,
        $operatorResponseDeadlineAt, $delivered, $deliveredAt, $status, $confirmedAt,
        $declinedAt, $declineReason, $phoneNumber)
      ON CONFLICT(request_id) DO UPDATE SET
        draft_id = excluded.draft_id,
        unit_id = excluded.unit_id,
        tenant_id = excluded.tenant_id,
        operator_id = excluded.operator_id,
        primary_guest_id = excluded.primary_guest_id,
        primary_guest_name = excluded.primary_guest_name,
        occupants_json = excluded.occupants_json,
        check_in = excluded.check_in,
        check_out = excluded.check_out,
        nights = excluded.nights,
        quote_json = excluded.quote_json,
        inventory_commitment_id = excluded.inventory_commitment_id,
        disclosed_at = excluded.disclosed_at,
        delivery_deadline_at = excluded.delivery_deadline_at,
        operator_response_deadline_at = excluded.operator_response_deadline_at,
        delivered = excluded.delivered,
        delivered_at = excluded.delivered_at,
        status = excluded.status,
        confirmed_at = excluded.confirmed_at,
        declined_at = excluded.declined_at,
        decline_reason = excluded.decline_reason,
        phone_number = excluded.phone_number
    `)
      .run({
        $requestId: request.requestId,
        $draftId: request.draftId,
        $unitId: request.unitId,
        $tenantId: request.tenantId,
        $operatorId: request.operatorId ?? null,
        $primaryGuestId: request.primaryGuestId,
        $primaryGuestName: request.primaryGuestName,
        $occupantsJson: JSON.stringify(request.occupants),
        $checkIn: request.checkIn,
        $checkOut: request.checkOut,
        $nights: request.nights,
        $quoteJson: request.quoteJson,
        $inventoryCommitmentId: request.inventoryCommitmentId,
        $disclosedAt: request.disclosedAt,
        $deliveryDeadlineAt: request.deliveryDeadlineAt,
        $operatorResponseDeadlineAt: request.operatorResponseDeadlineAt,
        $delivered: boolToInt(request.delivered),
        $deliveredAt: request.deliveredAt ?? null,
        $status: request.status,
        $confirmedAt: request.confirmedAt ?? null,
        $declinedAt: request.declinedAt ?? null,
        $declineReason: request.declineReason ?? null,
        $phoneNumber: request.phoneNumber,
      });
    const snapshot = typeof request.contactEmailSnapshot === "string" && request.contactEmailSnapshot !== ""
      ? normalizeContactEmail(request.contactEmailSnapshot)
      : null;
    if (!existed && snapshot !== null) {
      this.#database
        .prepare(`INSERT INTO guest_booking_request_contacts (request_id, tenant_id, contact_email, recorded_at)
          VALUES ($requestId, $tenantId, $contactEmail, $recordedAt)`)
        .run({
          $requestId: request.requestId,
          $tenantId: request.tenantId,
          $contactEmail: snapshot,
          $recordedAt: request.disclosedAt,
        });
    }
    });
  }

  findBookingRequest(requestId: string): DurableBookingRequest | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_booking_requests WHERE request_id = $requestId",
      )
      .get({ $requestId: requestId }) as BookingRequestRow | undefined;
    if (!row) return null;
    return bookingRequestFromRow(row);
  }

  /**
   * The Booking Requests whose primary guest is one of the given principals, in one tenant (ADR 0093). An empty
   * principal set or a missing tenant reads nothing.
   */
  findBookingRequestsForPrincipals(principalIds: readonly string[], tenantId: string): DurableBookingRequest[] {
    const ids = distinctPrincipals(principalIds);
    if (ids.length === 0 || !tenantId) return [];
    const rows = this.#database
      .prepare(`SELECT * FROM guest_booking_requests
        WHERE tenant_id = ? AND primary_guest_id IN (${ids.map(() => "?").join(", ")})
        ORDER BY disclosed_at, request_id`)
      .all([tenantId, ...ids]) as unknown as BookingRequestRow[];
    return rows.map(bookingRequestFromRow);
  }

  /**
   * The Booking Requests of one Primary Guest in one tenant (ADR 0023 Continuous Occupancy). The tenant is required:
   * a missing tenant reads nothing, so no caller can read another tenant's stays by omitting it.
   */
  findBookingRequestsForPrimaryGuest(primaryGuestId: string, tenantId: string): DurableBookingRequest[] {
    if (!primaryGuestId || !tenantId) return [];
    const rows = this.#database
      .prepare(`SELECT * FROM guest_booking_requests
        WHERE primary_guest_id = $primaryGuestId AND tenant_id = $tenantId
        ORDER BY disclosed_at, request_id`)
      .all({ $primaryGuestId: primaryGuestId, $tenantId: tenantId }) as unknown as BookingRequestRow[];
    return rows.map(bookingRequestFromRow);
  }

  /**
   * The Booking Requests recorded with exactly this contact email in one tenant (ADR 0093). It reads the immutable snapshot
   * only, never the mutable guest contact, so a request without a snapshot can never match.
   */
  findBookingRequestIdsByContactEmail(contactEmail: string, tenantId: string): readonly { requestId: string; primaryGuestId: string; tenantId: string }[] {
    if (!contactEmail || !tenantId) return [];
    const rows = this.#database
      .prepare(`SELECT r.request_id, r.primary_guest_id, r.tenant_id
        FROM guest_booking_request_contacts c
        JOIN guest_booking_requests r ON r.request_id = c.request_id AND r.tenant_id = c.tenant_id
        WHERE c.tenant_id = $tenantId AND c.contact_email = $contactEmail
        ORDER BY r.request_id`)
      .all({ $tenantId: tenantId, $contactEmail: contactEmail });
    return Object.freeze(rows.map((row) => Object.freeze({
      requestId: storedText(row.request_id),
      primaryGuestId: storedText(row.primary_guest_id),
      tenantId: storedText(row.tenant_id),
    })));
  }

  // --- Conditional Booking Offers ---

  listConditionalOfferIds(): readonly string[] {
    const rows = this.#database
      .prepare("SELECT offer_id FROM guest_conditional_offers")
      .all();
    return Object.freeze(rows.map((row) => storedText(row.offer_id)));
  }

  findConditionalOfferByRequestId(
    requestId: string,
  ): DurableConditionalOffer | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_conditional_offers WHERE request_id = $requestId LIMIT 1",
      )
      .get({ $requestId: requestId }) as ConditionalOfferRow | undefined;
    if (!row) return null;
    return this.findConditionalOffer(row.offer_id);
  }

  /**
   * Every Conditional Offer issued for one Booking Request, in offer-id order (ADR 0023 Continuous Occupancy: a
   * re-issued offer must not hide an open one). Read-only; an unknown request reads nothing.
   */
  listConditionalOffersByRequestId(requestId: string): readonly DurableConditionalOffer[] {
    if (!requestId) return Object.freeze([]);
    const rows = this.#database
      .prepare("SELECT offer_id FROM guest_conditional_offers WHERE request_id = $requestId ORDER BY offer_id")
      .all({ $requestId: requestId });
    return Object.freeze(rows.map((row) => this.findConditionalOffer(storedText(row.offer_id))).filter((offer): offer is DurableConditionalOffer => offer !== null));
  }

  saveConditionalOffer(offer: DurableConditionalOffer): void {
    this.#database
      .prepare(`
      INSERT INTO guest_conditional_offers (
        offer_id, request_id, inventory_commitment_id, unit_id, tenant_id, offer_json,
        status, issued_at, accepted_at, token_used, offer_version)
      VALUES ($offerId, $requestId, $inventoryCommitmentId, $unitId, $tenantId, $offerJson,
        $status, $issuedAt, $acceptedAt, $tokenUsed, $offerVersion)
      ON CONFLICT(offer_id) DO UPDATE SET
        request_id = excluded.request_id,
        inventory_commitment_id = excluded.inventory_commitment_id,
        unit_id = excluded.unit_id,
        tenant_id = excluded.tenant_id,
        offer_json = excluded.offer_json,
        status = excluded.status,
        issued_at = excluded.issued_at,
        accepted_at = excluded.accepted_at,
        token_used = excluded.token_used,
        offer_version = excluded.offer_version
    `)
      .run({
        $offerId: offer.offerId,
        $requestId: offer.requestId,
        $inventoryCommitmentId: offer.inventoryCommitmentId,
        $unitId: offer.unitId,
        $tenantId: offer.tenantId,
        $offerJson: offer.offerJson,
        $status: offer.status,
        $issuedAt: offer.issuedAt,
        $acceptedAt: offer.acceptedAt ?? null,
        $tokenUsed: boolToInt(offer.tokenUsed),
        $offerVersion: offer.offerVersion,
      });
  }

  findConditionalOffer(offerId: string): DurableConditionalOffer | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_conditional_offers WHERE offer_id = $offerId",
      )
      .get({ $offerId: offerId }) as ConditionalOfferRow | undefined;
    if (!row) return null;
    return Object.freeze({
      offerId: row.offer_id,
      requestId: row.request_id,
      inventoryCommitmentId: row.inventory_commitment_id,
      unitId: row.unit_id,
      tenantId: row.tenant_id,
      offerJson: row.offer_json,
      status: row.status,
      issuedAt: row.issued_at,
      acceptedAt: row.accepted_at,
      tokenUsed: parseBoolean(row.token_used),
      offerVersion: row.offer_version,
    });
  }

  // --- Checkout sessions ---

  listCheckoutSessionIds(): readonly string[] {
    const rows = this.#database
      .prepare("SELECT checkout_id FROM guest_checkout_sessions")
      .all();
    return Object.freeze(rows.map((row) => storedText(row.checkout_id)));
  }

  saveCheckoutSession(session: DurableCardCheckoutSession): void {
    this.#database
      .prepare(`
      INSERT INTO guest_checkout_sessions (
        checkout_id, offer_id, psp_reference, total_amount_due_now_kobo,
        amount_kobo, purpose, currency, contact_email, provider_environment, expires_at, status, checkout_url)
      VALUES ($checkoutId, $offerId, $pspReference, $totalAmountDueNowKobo,
        $amountKobo, $purpose, $currency, $contactEmail, $providerEnvironment, $expiresAt, $status, $checkoutUrl)
      ON CONFLICT(checkout_id) DO UPDATE SET
        offer_id = excluded.offer_id,
        psp_reference = excluded.psp_reference,
        total_amount_due_now_kobo = excluded.total_amount_due_now_kobo,
        amount_kobo = excluded.amount_kobo,
        purpose = excluded.purpose,
        currency = excluded.currency,
        contact_email = excluded.contact_email,
        provider_environment = excluded.provider_environment,
        expires_at = excluded.expires_at,
        status = excluded.status,
        checkout_url = excluded.checkout_url
    `)
      .run({
        $checkoutId: session.checkoutId,
        $offerId: session.offerId,
        $pspReference: session.pspReference,
        $totalAmountDueNowKobo: session.totalAmountDueNowKobo,
        $amountKobo: session.amountKobo,
        $purpose: session.purpose,
        $currency: session.currency,
        $contactEmail: session.contactEmail,
        $providerEnvironment: session.providerEnvironment ?? null,
        $expiresAt: session.expiresAt,
        $status: session.status,
        // Issue 66: the approved address, or NULL. The domain decides what it writes; the store keeps what it is given.
        $checkoutUrl: session.checkoutUrl ?? null,
      });
  }

  findCheckoutSession(checkoutId: string): DurableCardCheckoutSession | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_checkout_sessions WHERE checkout_id = $checkoutId",
      )
      .get({ $checkoutId: checkoutId }) as CardCheckoutSessionRow | undefined;
    if (!row) return null;
    return Object.freeze({
      checkoutId: row.checkout_id,
      offerId: row.offer_id,
      pspReference: row.psp_reference,
      totalAmountDueNowKobo: row.total_amount_due_now_kobo,
      amountKobo: row.amount_kobo,
      purpose: requiredPurpose(row.purpose),
      currency: "NGN",
      contactEmail: row.contact_email ?? "",
      ...(row.provider_environment === "test" ||
      row.provider_environment === "live"
        ? { providerEnvironment: row.provider_environment }
        : {}),
      ...(row.checkout_url === null ? {} : { checkoutUrl: row.checkout_url }),
      expiresAt: row.expires_at,
      status: checkoutSessionStatus(row.status),
    });
  }

  findCheckoutSessionByOfferId(
    offerId: string,
  ): DurableCardCheckoutSession | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_checkout_sessions WHERE offer_id = $offerId",
      )
      .get({ $offerId: offerId }) as CardCheckoutSessionRow | undefined;
    return row ? this.findCheckoutSession(row.checkout_id) : null;
  }

  findCheckoutSessionByReference(
    pspReference: string,
  ): DurableCardCheckoutSession | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_checkout_sessions WHERE psp_reference = $pspReference",
      )
      .get({ $pspReference: pspReference }) as
      | CardCheckoutSessionRow
      | undefined;
    return row ? this.findCheckoutSession(row.checkout_id) : null;
  }

  // --- Live Payment Attempts ---

  saveLivePaymentAttempt(attempt: DurableLivePaymentAttempt): void {
    this.#database
      .prepare(`
      INSERT INTO guest_live_payment_attempts (
        attempt_id, offer_id, method, purpose, status, started_at, expires_at)
      VALUES ($attemptId, $offerId, $method, $purpose, $status, $startedAt, $expiresAt)
      ON CONFLICT(attempt_id) DO UPDATE SET
        offer_id = excluded.offer_id,
        method = excluded.method,
        purpose = excluded.purpose,
        status = excluded.status,
        started_at = excluded.started_at,
        expires_at = excluded.expires_at
    `)
      .run({
        $attemptId: attempt.attemptId,
        $offerId: attempt.offerId,
        $method: attempt.method,
        $purpose: attempt.purpose,
        $status: attempt.status,
        $startedAt: attempt.startedAt,
        $expiresAt: attempt.expiresAt,
      });
  }

  findLivePaymentAttempt(attemptId: string): DurableLivePaymentAttempt | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_live_payment_attempts WHERE attempt_id = $attemptId",
      )
      .get({ $attemptId: attemptId }) as LivePaymentAttemptRow | undefined;
    if (!row) return null;
    return Object.freeze({
      attemptId: row.attempt_id,
      offerId: row.offer_id,
      method: row.method,
      purpose: requiredPurpose(row.purpose),
      status: row.status === "terminal" ? "terminal" : "active",
      startedAt: row.started_at,
      expiresAt: row.expires_at,
    });
  }

  findLivePaymentAttemptByOfferId(
    offerId: string,
  ): DurableLivePaymentAttempt | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_live_payment_attempts WHERE offer_id = $offerId ORDER BY rowid DESC LIMIT 1",
      )
      .get({ $offerId: offerId }) as LivePaymentAttemptRow | undefined;
    return row ? this.findLivePaymentAttempt(row.attempt_id) : null;
  }

  listLivePaymentAttemptOfferIds(): readonly string[] {
    const rows = this.#database
      .prepare("SELECT DISTINCT offer_id FROM guest_live_payment_attempts")
      .all();
    return Object.freeze(rows.map((row) => storedText(row.offer_id)));
  }

  // --- Later Period Payments (demo-launch issue 10) ---

  savePeriodPaymentSession(session: DurablePeriodPaymentSession): void {
    this.#database
      .prepare(`
      INSERT INTO guest_period_payment_sessions (
        psp_reference, checkout_id, offer_id, period_index, amount_kobo, currency,
        contact_email, provider_environment, started_at, expires_at, status)
      VALUES ($pspReference, $checkoutId, $offerId, $periodIndex, $amountKobo, $currency,
        $contactEmail, $providerEnvironment, $startedAt, $expiresAt, $status)
      ON CONFLICT(psp_reference) DO UPDATE SET
        provider_environment = excluded.provider_environment,
        expires_at = excluded.expires_at,
        status = excluded.status
    `)
      .run({
        $pspReference: session.pspReference,
        $checkoutId: session.checkoutId,
        $offerId: session.offerId,
        $periodIndex: session.periodIndex,
        $amountKobo: session.amountKobo,
        $currency: session.currency,
        $contactEmail: session.contactEmail,
        $providerEnvironment: session.providerEnvironment ?? null,
        $startedAt: session.startedAt,
        $expiresAt: session.expiresAt,
        $status: session.status,
      });
  }

  findPeriodPaymentSessionByReference(pspReference: string): DurablePeriodPaymentSession | null {
    const row = this.#database
      .prepare("SELECT * FROM guest_period_payment_sessions WHERE psp_reference = $pspReference")
      .get({ $pspReference: pspReference }) as PeriodSessionRow | undefined;
    return row ? periodSessionFromRow(row) : null;
  }

  listPeriodPaymentSessions(offerId: string, periodIndex: number): readonly DurablePeriodPaymentSession[] {
    const rows = this.#database
      .prepare("SELECT * FROM guest_period_payment_sessions WHERE offer_id = $offerId AND period_index = $periodIndex ORDER BY started_at, psp_reference")
      .all({ $offerId: offerId, $periodIndex: periodIndex }) as unknown as PeriodSessionRow[];
    return Object.freeze(rows.map(periodSessionFromRow));
  }

  findPeriodPayment(offerId: string, periodIndex: number): DurablePeriodPayment | null {
    const row = this.#database
      .prepare("SELECT * FROM guest_period_payments WHERE offer_id = $offerId AND period_index = $periodIndex")
      .get({ $offerId: offerId, $periodIndex: periodIndex }) as PeriodPaymentRow | undefined;
    return row ? { offerId: row.offer_id, periodIndex: row.period_index, pspReference: row.psp_reference, amountKobo: row.amount_kobo, currency: "NGN", paidAt: row.paid_at } : null;
  }

  listPeriodPayments(offerId: string): readonly DurablePeriodPayment[] {
    const rows = this.#database
      .prepare("SELECT * FROM guest_period_payments WHERE offer_id = $offerId ORDER BY period_index")
      .all({ $offerId: offerId }) as unknown as PeriodPaymentRow[];
    return Object.freeze(rows.map((row) => ({ offerId: row.offer_id, periodIndex: row.period_index, pspReference: row.psp_reference, amountKobo: row.amount_kobo, currency: "NGN" as const, paidAt: row.paid_at })));
  }

  /** Inserts the one paid record of a Billing Period. The primary key refuses a second payment for the same period. */
  savePeriodPayment(payment: DurablePeriodPayment): void {
    this.#database
      .prepare(`
      INSERT INTO guest_period_payments (offer_id, period_index, psp_reference, amount_kobo, currency, paid_at)
      VALUES ($offerId, $periodIndex, $pspReference, $amountKobo, $currency, $paidAt)
    `)
      .run({
        $offerId: payment.offerId,
        $periodIndex: payment.periodIndex,
        $pspReference: payment.pspReference,
        $amountKobo: payment.amountKobo,
        $currency: payment.currency,
        $paidAt: payment.paidAt,
      });
  }

  /** Records money to refund. A reference is recorded once; a replay changes nothing. */
  saveRefundablePeriodPayment(refund: DurablePeriodPaymentRefund): void {
    this.#database
      .prepare(`
      INSERT INTO guest_period_payment_refunds (psp_reference, offer_id, period_index, amount_kobo, currency, reason, recorded_at)
      VALUES ($pspReference, $offerId, $periodIndex, $amountKobo, $currency, $reason, $recordedAt)
      ON CONFLICT(psp_reference) DO NOTHING
    `)
      .run({
        $pspReference: refund.pspReference,
        $offerId: refund.offerId,
        $periodIndex: refund.periodIndex,
        $amountKobo: refund.amountKobo,
        $currency: refund.currency,
        $reason: refund.reason,
        $recordedAt: refund.recordedAt,
      });
  }

  listRefundablePeriodPayments(offerId: string): readonly DurablePeriodPaymentRefund[] {
    const rows = this.#database
      .prepare("SELECT * FROM guest_period_payment_refunds WHERE offer_id = $offerId ORDER BY recorded_at, psp_reference")
      .all({ $offerId: offerId }) as unknown as PeriodRefundRow[];
    return Object.freeze(rows.map((row) => ({
      pspReference: row.psp_reference,
      offerId: row.offer_id,
      periodIndex: row.period_index,
      amountKobo: row.amount_kobo,
      currency: "NGN" as const,
      reason: row.reason as DurablePeriodPaymentRefund["reason"],
      recordedAt: row.recorded_at,
    })));
  }

  // --- Processed PSP references ---

  saveProcessedPspReference(reference: DurableProcessedPspReference): void {
    this.#database
      .prepare(`
      INSERT INTO guest_processed_psp_references (
        psp_reference, reservation_id, contract_id, offer_id, tenant_id)
      VALUES ($pspReference, $reservationId, $contractId, $offerId, $tenantId)
      ON CONFLICT(psp_reference) DO UPDATE SET
        reservation_id = excluded.reservation_id,
        contract_id = excluded.contract_id,
        offer_id = excluded.offer_id,
        tenant_id = excluded.tenant_id
    `)
      .run({
        $pspReference: reference.pspReference,
        $reservationId: reference.reservationId,
        $contractId: reference.contractId,
        $offerId: reference.offerId,
        $tenantId: reference.tenantId ?? null,
      });
  }

  findProcessedPspReference(
    pspReference: string,
  ): DurableProcessedPspReference | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_processed_psp_references WHERE psp_reference = $pspReference",
      )
      .get({ $pspReference: pspReference }) as
      | ProcessedPspReferenceRow
      | undefined;
    if (!row) return null;
    return Object.freeze({
      pspReference: row.psp_reference,
      reservationId: row.reservation_id,
      contractId: row.contract_id,
      offerId: row.offer_id,
      tenantId: row.tenant_id,
    });
  }

  listProcessedPspReferenceIds(): readonly string[] {
    const rows = this.#database
      .prepare("SELECT psp_reference FROM guest_processed_psp_references")
      .all();
    return Object.freeze(rows.map((row) => storedText(row.psp_reference)));
  }

  listBookingSnapshotOfferIds(): readonly string[] {
    const rows = this.#database
      .prepare("SELECT offer_id FROM guest_booking_snapshots")
      .all();
    return Object.freeze(rows.map((row) => storedText(row.offer_id)));
  }

  close(): void {
    /* The composition owns the shared handle (ADR 0095). */
  }

  // --- Booking snapshots ---

  saveBookingSnapshot(snapshot: DurableBookingSnapshot): void {
    this.#database
      .prepare(`
      INSERT INTO guest_booking_snapshots (
        reservation_id, contract_id, offer_id, reservation_json, contract_json, confirmed_at)
      VALUES ($reservationId, $contractId, $offerId, $reservationJson, $contractJson, $confirmedAt)
      ON CONFLICT(reservation_id) DO UPDATE SET
        contract_id = excluded.contract_id,
        offer_id = excluded.offer_id,
        reservation_json = excluded.reservation_json,
        contract_json = excluded.contract_json,
        confirmed_at = excluded.confirmed_at
    `)
      .run({
        $reservationId: snapshot.reservationId,
        $contractId: snapshot.contractId,
        $offerId: snapshot.offerId,
        $reservationJson: snapshot.reservationJson,
        $contractJson: snapshot.contractJson,
        $confirmedAt: snapshot.confirmedAt,
      });
  }

  findBookingSnapshotByOfferId(offerId: string): DurableBookingSnapshot | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_booking_snapshots WHERE offer_id = $offerId",
      )
      .get({ $offerId: offerId }) as BookingSnapshotRow | undefined;
    if (!row) return null;
    return Object.freeze({
      reservationId: row.reservation_id,
      contractId: row.contract_id,
      offerId: row.offer_id,
      reservationJson: row.reservation_json,
      contractJson: row.contract_json,
      confirmedAt: row.confirmed_at,
    });
  }

  findBookingSnapshotByReservationId(
    reservationId: string,
  ): DurableBookingSnapshot | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_booking_snapshots WHERE reservation_id = $reservationId",
      )
      .get({ $reservationId: reservationId }) as BookingSnapshotRow | undefined;
    if (!row) return null;
    return Object.freeze({
      reservationId: row.reservation_id,
      contractId: row.contract_id,
      offerId: row.offer_id,
      reservationJson: row.reservation_json,
      contractJson: row.contract_json,
      confirmedAt: row.confirmed_at,
    });
  }

  // --- Payment journey snapshots ---

  savePaymentJourneySnapshot(snapshot: DurablePaymentJourneySnapshot): void {
    this.#database
      .prepare(`
      INSERT INTO guest_payment_journey_snapshots (
        offer_id, journey_json, journey_version, stage, updated_at)
      VALUES ($offerId, $journeyJson, $journeyVersion, $stage, $updatedAt)
      ON CONFLICT(offer_id) DO UPDATE SET
        journey_json = excluded.journey_json,
        journey_version = excluded.journey_version,
        stage = excluded.stage,
        updated_at = excluded.updated_at
    `)
      .run({
        $offerId: snapshot.offerId,
        $journeyJson: snapshot.journeyJson,
        $journeyVersion: snapshot.journeyVersion,
        $stage: snapshot.stage,
        $updatedAt: snapshot.updatedAt,
      });
  }

  findPaymentJourneySnapshot(
    offerId: string,
  ): DurablePaymentJourneySnapshot | null {
    const row = this.#database
      .prepare(
        "SELECT * FROM guest_payment_journey_snapshots WHERE offer_id = $offerId",
      )
      .get({ $offerId: offerId }) as PaymentJourneySnapshotRow | undefined;
    if (!row) return null;
    return Object.freeze({
      offerId: row.offer_id,
      journeyJson: row.journey_json,
      journeyVersion: row.journey_version,
      stage: row.stage,
      updatedAt: row.updated_at,
    });
  }
}
