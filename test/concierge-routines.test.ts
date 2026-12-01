import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { NodeSqliteDatabase } from "../packages/platform-core/src/node-sqlite-database.js";
import { readLaneTimeline } from "../packages/platform-core/src/lane-restore.js";
import {
  SqliteCheckInSupportStore,
  SqliteGuestInteractionStore,
  type CheckInSupportState,
  type DurableBookingRequest,
  type DurableBookingSnapshot,
  type DurableConditionalOffer,
} from "../domains/shortlet/src/index.js";
import { GUEST_FORBIDDEN_TERMS, GUEST_PROACTIVE_COPY } from "../apps/web-agent/src/guest-content.js";
import { ConciergeRoutines } from "../apps/pilot/src/notifications/concierge-routines.js";
import { LocalGuestEnvironment } from "../apps/local-guest/src/fixture.js";
import { LocalGuestApp } from "../apps/local-guest/src/shortlet-app.js";

const TENANT_ID = "tenant-pilot";
const GUEST_ID = "guest-1";
const THREAD_ID = "thread-proactive-1";
const TASK_ID = "task-1";
const BASE_TIME = new Date("2026-10-27T10:00:00.000Z");

interface TestHarness {
  readonly database: NodeSqliteDatabase;
  readonly store: SqliteGuestInteractionStore;
  readonly checkInStore: SqliteCheckInSupportStore;
  setNow(at: Date): void;
  createRoutines(paymentWarningWindowMs?: number): ConciergeRoutines;
  close(): Promise<void>;
}

async function createHarness(): Promise<TestHarness> {
  const directory = await mkdtemp(join(tmpdir(), "concierge-routines-"));
  const sqlite = new DatabaseSync(join(directory, "pilot.sqlite"));
  const database = new NodeSqliteDatabase(sqlite);
  const store = new SqliteGuestInteractionStore(database);
  const checkInStore = new SqliteCheckInSupportStore(database);
  let now = BASE_TIME;

  store.saveThread({
    threadId: THREAD_ID,
    principalId: GUEST_ID,
    tenantId: TENANT_ID,
    threadJson: JSON.stringify({
      version: 1,
      timeline: [],
      activeTaskId: TASK_ID,
      tasks: [{ taskId: TASK_ID, domain: "shortlet" }],
      laneEventSeq: {},
    }),
  });

  return {
    database,
    store,
    checkInStore,
    setNow: (at) => {
      now = at;
    },
    createRoutines: (paymentWarningWindowMs) =>
      new ConciergeRoutines({
        database,
        clock: () => now,
        ...(paymentWarningWindowMs === undefined ? {} : { paymentWarningWindowMs }),
      }),
    close: async () => {
      sqlite.close();
      await rm(directory, { recursive: true, force: true });
    },
  };
}

function seedRequest(store: SqliteGuestInteractionStore, overrides: Partial<DurableBookingRequest> = {}): DurableBookingRequest {
  const request: DurableBookingRequest = {
    requestId: "req-1",
    draftId: "draft-1",
    unitId: "unit-1",
    tenantId: TENANT_ID,
    operatorId: "op-1",
    primaryGuestId: GUEST_ID,
    primaryGuestName: "Ada Obi",
    occupants: ["Ada Obi"],
    checkIn: "2026-10-27",
    checkOut: "2026-10-29",
    nights: 2,
    quoteJson: JSON.stringify({ allInStayTotalKobo: 12_500_000 }),
    inventoryCommitmentId: "commit-1",
    disclosedAt: "2026-10-27T08:00:00.000Z",
    deliveryDeadlineAt: "2026-10-27T08:05:00.000Z",
    operatorResponseDeadlineAt: "2026-10-27T08:30:00.000Z",
    delivered: true,
    deliveredAt: "2026-10-27T08:00:00.000Z",
    status: "confirmed",
    confirmedAt: "2026-10-27T09:50:00.000Z",
    declinedAt: null,
    declineReason: null,
    phoneNumber: "+2348012345678",
    ...overrides,
  };
  store.saveBookingRequest(request);
  return request;
}

function seedOffer(
  store: SqliteGuestInteractionStore,
  expiresAt: string,
  overrides: Partial<DurableConditionalOffer> = {},
): DurableConditionalOffer {
  const offer: DurableConditionalOffer = {
    offerId: "offer-1",
    requestId: "req-1",
    inventoryCommitmentId: "commit-1",
    unitId: "unit-1",
    tenantId: TENANT_ID,
    offerJson: JSON.stringify({
      offerId: "offer-1",
      requestId: "req-1",
      paymentWindow: { durationMinutes: 20, expiresAt },
    }),
    status: "issued",
    issuedAt: "2026-10-27T09:50:00.000Z",
    acceptedAt: null,
    tokenUsed: false,
    offerVersion: 1,
    ...overrides,
  };
  store.saveConditionalOffer(offer);
  return offer;
}

function seedSnapshot(
  store: SqliteGuestInteractionStore,
  overrides: Partial<DurableBookingSnapshot> = {},
): DurableBookingSnapshot {
  const snapshot: DurableBookingSnapshot = {
    reservationId: "res-1",
    contractId: "contract-1",
    offerId: "offer-1",
    reservationJson: JSON.stringify({
      reservationId: "res-1",
      status: "confirmed",
      primaryGuestId: GUEST_ID,
      tenantId: TENANT_ID,
      accessCode: "SECRET-DOOR-9988",
    }),
    contractJson: JSON.stringify({
      contractId: "contract-1",
      dates: { checkIn: "2026-10-27", checkOut: "2026-10-29", nights: 2 },
      accessCode: "SECRET-DOOR-9988",
    }),
    confirmedAt: "2026-10-27T09:55:00.000Z",
    ...overrides,
  };
  store.saveBookingSnapshot(snapshot);
  return snapshot;
}

function assertNoForbiddenCopyOrPii(text: string): void {
  for (const pattern of GUEST_FORBIDDEN_TERMS) {
    assert.equal(pattern.test(text), false, `proactive copy matched forbidden term: ${pattern}`);
  }
  assert.equal(text.includes("Ada Obi"), false, "must not include guest name");
  assert.equal(text.includes("8012345678"), false, "must not include phone");
  assert.equal(text.includes("SECRET-DOOR-9988"), false, "must not include access code");
  assert.equal(text.includes("offer-1"), false, "must not include raw offerId");
  assert.equal(text.includes("res-1"), false, "must not include raw reservationId");
  assert.equal(text.includes("req-1"), false, "must not include raw requestId");
}

test("4.1a: offer issued appends one proactive message to the guest's active stays lane; re-running sweep() is strictly idempotent", async () => {
  const h = await createHarness();
  try {
    seedRequest(h.store);
    // 10 minutes left -> offerReady only (outside 5-minute warning window)
    seedOffer(h.store, "2026-10-27T10:10:00.000Z");

    const routines = h.createRoutines();
    const first = await routines.sweep();
    assert.equal(first.emitted, 1);
    assert.equal(first.skipped, 0);

    const second = await routines.sweep();
    assert.equal(second.emitted, 0);
    assert.equal(second.duplicates, 0);

    const timeline = readLaneTimeline(h.database, {
      threadId: THREAD_ID,
      tenantId: TENANT_ID,
      taskId: TASK_ID,
      cap: 50,
    });
    assert.equal(timeline.refusal, undefined);
    assert.equal(timeline.total, 1);
    assert.deepEqual(timeline.entries, [
      { role: "assistant", text: GUEST_PROACTIVE_COPY.offerReady },
    ]);
    assertNoForbiddenCopyOrPii(timeline.entries[0]!.text);
  } finally {
    await h.close();
  }
});

test("4.1b: offer approaching expiry (<= 5 min remaining) appends payment-window warning; expired or already-paid offers do not", async () => {
  const h = await createHarness();
  try {
    seedRequest(h.store);
    // 4 minutes left -> both offerReady and paymentWindowWarning
    seedOffer(h.store, "2026-10-27T10:04:00.000Z");

    const routines = h.createRoutines();
    const report = await routines.sweep();
    assert.equal(report.emitted, 2);

    const timeline = readLaneTimeline(h.database, {
      threadId: THREAD_ID,
      tenantId: TENANT_ID,
      taskId: TASK_ID,
      cap: 50,
    });
    assert.equal(timeline.refusal, undefined);
    assert.equal(timeline.total, 2);
    assert.equal(timeline.entries[0]?.text, GUEST_PROACTIVE_COPY.offerReady);
    assert.equal(timeline.entries[1]?.text, GUEST_PROACTIVE_COPY.paymentWindowWarning);

    // Expired offer emits nothing
    seedOffer(h.store, "2026-10-27T09:59:00.000Z", { offerId: "offer-expired" });
    // Already-paid offer emits neither offerReady nor paymentWindowWarning
    seedOffer(h.store, "2026-10-27T10:03:00.000Z", { offerId: "offer-paid", status: "accepted" });
    seedSnapshot(h.store, {
      reservationId: "res-paid",
      contractId: "contract-paid",
      offerId: "offer-paid",
      contractJson: JSON.stringify({
        contractId: "contract-paid",
        dates: { checkIn: "2026-11-05", checkOut: "2026-11-07", nights: 2 },
      }),
    });

    const second = await routines.sweep();
    assert.equal(second.emitted, 0);
  } finally {
    await h.close();
  }
});

test("4.1c: confirmed booking on check-in day (WAT) appends check-in readiness message without leaking access codes or PII", async () => {
  const h = await createHarness();
  try {
    seedRequest(h.store, { checkIn: "2026-10-27", checkOut: "2026-10-29" });
    seedOffer(h.store, "2026-10-27T10:10:00.000Z", { status: "accepted" });
    seedSnapshot(h.store);

    // 13:30 UTC = 14:30 WAT (within check-in day before 10:00 PM WAT)
    h.setNow(new Date("2026-10-27T13:30:00.000Z"));
    const routines = h.createRoutines();
    const report = await routines.sweep();
    assert.equal(report.emitted, 1);

    const timeline = readLaneTimeline(h.database, {
      threadId: THREAD_ID,
      tenantId: TENANT_ID,
      taskId: TASK_ID,
      cap: 50,
    });
    assert.equal(timeline.refusal, undefined);
    assert.equal(timeline.total, 1);
    assert.equal(timeline.entries[0]?.text, GUEST_PROACTIVE_COPY.checkinDayReady);
    assertNoForbiddenCopyOrPii(timeline.entries[0]!.text);

    // Re-run is idempotent
    const second = await routines.sweep();
    assert.equal(second.emitted, 0);
  } finally {
    await h.close();
  }
});

test("4.1d: active human takeover (ADR 0076) suspends proactive messages and records skipped", async () => {
  const h = await createHarness();
  try {
    seedRequest(h.store);
    seedOffer(h.store, "2026-10-27T10:04:00.000Z", { status: "accepted" });
    seedSnapshot(h.store);

    const takeoverState: CheckInSupportState = {
      schedule: {
        reservationId: "res-1",
        assignedResponderId: "staff-1",
        backupResponderId: "staff-2",
        activeFrom: "2026-10-27T14:00:00.000+01:00",
        activeUntil: "2026-10-27T22:00:00.000+01:00",
        status: "human_owned",
      },
      window: {
        checkInDate: "2026-10-27",
        earliestAccessTime: "14:00",
        latestPermittedArrival: "22:00",
        timezone: "Africa/Lagos",
      },
      evidence: [],
      result: null,
      complaints: [],
    };
    h.checkInStore.save("res-1", takeoverState);

    const routines = h.createRoutines();
    const report = await routines.sweep();
    assert.equal(report.emitted, 0);
    assert.equal(report.skipped, 1);

    const timeline = readLaneTimeline(h.database, {
      threadId: THREAD_ID,
      tenantId: TENANT_ID,
      taskId: TASK_ID,
      cap: 50,
    });
    assert.equal(timeline.total, 0);

    const row = h.database
      .prepare("SELECT status FROM pilot_notifications WHERE notification_key = $key")
      .get({ $key: "proactive.checkin_window:res-1:2026-10-27" });
    assert.equal(row?.status, "skipped");
  } finally {
    await h.close();
  }
});

test("4.1e: appendProactiveLaneEvent duplicate eventId leaves seq gapless and returns { appended: false, duplicate: true }; missing thread fails closed", async () => {
  const h = await createHarness();
  try {
    const first = h.store.appendProactiveLaneEvent({
      threadId: THREAD_ID,
      tenantId: TENANT_ID,
      taskId: TASK_ID,
      domain: "shortlet",
      eventId: "proactive:test-event-1",
      text: GUEST_PROACTIVE_COPY.offerReady,
      createdAt: BASE_TIME.toISOString(),
    });
    assert.deepEqual(first, { appended: true, duplicate: false });

    const dup = h.store.appendProactiveLaneEvent({
      threadId: THREAD_ID,
      tenantId: TENANT_ID,
      taskId: TASK_ID,
      domain: "shortlet",
      eventId: "proactive:test-event-1",
      text: GUEST_PROACTIVE_COPY.offerReady,
      createdAt: BASE_TIME.toISOString(),
    });
    assert.deepEqual(dup, { appended: false, duplicate: true });

    const second = h.store.appendProactiveLaneEvent({
      threadId: THREAD_ID,
      tenantId: TENANT_ID,
      taskId: TASK_ID,
      domain: "shortlet",
      eventId: "proactive:test-event-2",
      text: GUEST_PROACTIVE_COPY.paymentWindowWarning,
      createdAt: BASE_TIME.toISOString(),
    });
    assert.deepEqual(second, { appended: true, duplicate: false });

    const timeline = readLaneTimeline(h.database, {
      threadId: THREAD_ID,
      tenantId: TENANT_ID,
      taskId: TASK_ID,
      cap: 50,
    });
    assert.equal(timeline.refusal, undefined);
    assert.equal(timeline.total, 2);
    assert.deepEqual(timeline.entries, [
      { role: "assistant", text: GUEST_PROACTIVE_COPY.offerReady },
      { role: "assistant", text: GUEST_PROACTIVE_COPY.paymentWindowWarning },
    ]);

    const thread = h.store.findThread(THREAD_ID);
    assert.ok(thread);
    const parsed = JSON.parse(thread.threadJson) as { laneEventSeq?: Record<string, number> };
    assert.equal(parsed.laneEventSeq?.[TASK_ID], 2);

    const missingThread = h.store.appendProactiveLaneEvent({
      threadId: "thread-missing",
      tenantId: TENANT_ID,
      taskId: TASK_ID,
      domain: "shortlet",
      eventId: "proactive:test-event-missing",
      text: GUEST_PROACTIVE_COPY.offerReady,
      createdAt: BASE_TIME.toISOString(),
    });
    assert.deepEqual(missingThread, { appended: false, duplicate: false });
  } finally {
    await h.close();
  }
});

test("4.1f: warm LocalGuestApp reconciles out-of-band proactive lane events without seq conflict", async () => {
  const directory = await mkdtemp(join(tmpdir(), "concierge-routines-warm-"));
  const databasePath = join(directory, "pilot.sqlite");
  const environment = LocalGuestEnvironment.openNode({
    databasePath,
    demoCheckIn: "2026-12-14",
    clock: () => BASE_TIME,
  });
  try {
    const app = new LocalGuestApp(environment);
    const threadId = "g-41f00001";
    const firstTurn = await app.handleTurn(threadId, "Apartment in Lekki for 2 guests, 3 nights from 14 December 2026");
    assert.equal(firstTurn.ok, true, JSON.stringify(firstTurn));

    // Out-of-band proactive append while `app` still holds `threadId` warm in memory.
    const appended = environment.interactionStore.appendProactiveLaneEvent({
      threadId,
      tenantId: environment.config.tenantId,
      taskId: TASK_ID,
      domain: "shortlet",
      eventId: "proactive:warm-test-1",
      text: GUEST_PROACTIVE_COPY.offerReady,
      createdAt: BASE_TIME.toISOString(),
    });
    assert.deepEqual(appended, { appended: true, duplicate: false });

    // Subsequent turn on the same warm LocalGuestApp must reconcile seq and succeed without conflict.
    const secondTurn = await app.handleTurn(threadId, "Apartment in Ikoyi for 2 guests, 3 nights from 14 December 2026");
    assert.equal(secondTurn.ok, true);

    const timeline = readLaneTimeline(environment.database, {
      threadId,
      tenantId: environment.config.tenantId,
      taskId: TASK_ID,
      cap: 50,
    });
    assert.equal(timeline.refusal, undefined);
    assert.ok(timeline.entries.some((entry) => entry.text === GUEST_PROACTIVE_COPY.offerReady));
  } finally {
    environment.close();
    await rm(directory, { recursive: true, force: true });
  }
});
