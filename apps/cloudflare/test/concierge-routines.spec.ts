import { env } from "cloudflare:workers";
import { runInDurableObject } from "cloudflare:test";
import { expect, test } from "vitest";
import { seedIssue01Units } from "../../../domains/shortlet/src/browse.js";
import { createProvisionedOperator } from "../../../domains/shortlet/src/operator.js";
import { SqliteGuestInteractionStore, saveThreadRecord } from "../../../domains/shortlet/src/guest-interaction-store.js";
import { SqliteOperatorRepository } from "../../../domains/shortlet/src/sqlite-operator-repository.js";
import { SqliteUnitRepository } from "../../../domains/shortlet/src/sqlite-unit-repository.js";
import { readLaneTimeline } from "../../../packages/platform-core/src/lane-restore.js";
import { GUEST_PROACTIVE_COPY } from "../../web-agent/src/guest-content.js";
import { DurableObjectSqlDatabase } from "../src/do-sql-database.js";

const TENANT = "tenant-synthetic";
const THREAD_ID = "thread-worker-proactive-1";
const GUEST_ID = "guest-worker-proactive-1";
const TASK_ID = "task-1";

async function provision(tenant: string) {
  const stub = env.SHORTLET.get(env.SHORTLET.idFromName(tenant));
  const ids = await runInDurableObject(stub, (_instance, ctx) => {
    const database = new DurableObjectSqlDatabase(ctx.storage);
    const units = new SqliteUnitRepository(database);
    if (units.findAll().length === 0) seedIssue01Units(units);
    const operators = new SqliteOperatorRepository(database, { clock: () => new Date() });
    const unitList = units.findAll();
    const now = new Date();
    for (const [id, name] of new Map(unitList.map((unit) => [unit.operator.id, unit.operator.name]))) {
      if (!operators.findById(id)) {
        operators.create(createProvisionedOperator({ id, tenantId: tenant, name: name?.trim() || "Fixture Operator", now }));
      }
    }
    const unit = unitList[0]!;
    return { operatorId: unit.operator.id, unitId: unit.id };
  });
  return { stub, ...ids };
}

test("4.2: ShortletPilot.alarm() runs concierge-routines without Resend and appends an idempotent proactive event to PlatformDO", async () => {
  const { stub, operatorId, unitId } = await provision(TENANT);
  const platformStub = env.PLATFORM.get(env.PLATFORM.idFromName(TENANT));
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60_000).toISOString();

  await runInDurableObject(platformStub, (_instance, ctx) => {
    const database = new DurableObjectSqlDatabase(ctx.storage);
    saveThreadRecord(database, {
      threadId: THREAD_ID,
      principalId: GUEST_ID,
      tenantId: TENANT,
      threadJson: JSON.stringify({
        version: 1,
        timeline: [],
        activeTaskId: TASK_ID,
        tasks: [{ taskId: TASK_ID, domain: "shortlet" }],
        laneEventSeq: {},
      }),
    });
  });

  await runInDurableObject(stub, (_instance, ctx) => {
    const database = new DurableObjectSqlDatabase(ctx.storage);
    const store = new SqliteGuestInteractionStore(database, { includeThreadSessionSchema: false });
    store.saveBookingRequest({
      requestId: "req-worker-proactive-1",
      draftId: "draft-worker-proactive-1",
      unitId,
      tenantId: TENANT,
      operatorId,
      primaryGuestId: GUEST_ID,
      primaryGuestName: "Ada Obi",
      occupants: ["Ada Obi"],
      checkIn: "2026-12-10",
      checkOut: "2026-12-12",
      nights: 2,
      quoteJson: JSON.stringify({ allInStayTotalKobo: 12_500_000 }),
      inventoryCommitmentId: "commit-worker-proactive-1",
      disclosedAt: now.toISOString(),
      deliveryDeadlineAt: new Date(now.getTime() + 5 * 60_000).toISOString(),
      operatorResponseDeadlineAt: new Date(now.getTime() + 30 * 60_000).toISOString(),
      delivered: true,
      deliveredAt: now.toISOString(),
      status: "confirmed",
      confirmedAt: now.toISOString(),
      declinedAt: null,
      declineReason: null,
      phoneNumber: "+2348012345678",
    });
    store.saveConditionalOffer({
      offerId: "offer-worker-proactive-1",
      requestId: "req-worker-proactive-1",
      inventoryCommitmentId: "commit-worker-proactive-1",
      unitId,
      tenantId: TENANT,
      offerJson: JSON.stringify({
        offerId: "offer-worker-proactive-1",
        requestId: "req-worker-proactive-1",
        paymentWindow: { durationMinutes: 20, expiresAt },
      }),
      status: "issued",
      issuedAt: now.toISOString(),
      acceptedAt: null,
      tokenUsed: false,
      offerVersion: 1,
    });
  });

  await runInDurableObject(stub, async (instance, ctx) => {
    await instance.alarm();
    expect(await ctx.storage.getAlarm()).not.toBeNull();
  });

  await runInDurableObject(platformStub, (_instance, ctx) => {
    const database = new DurableObjectSqlDatabase(ctx.storage);
    const timeline = readLaneTimeline(database, {
      threadId: THREAD_ID,
      tenantId: TENANT,
      taskId: TASK_ID,
      cap: 50,
    });
    expect(timeline.refusal).toBeUndefined();
    expect(timeline.total).toBe(1);
    expect(timeline.entries).toEqual([
      { role: "assistant", text: GUEST_PROACTIVE_COPY.offerReady },
    ]);

    const threadRow = database
      .prepare("SELECT thread_json FROM guest_threads WHERE thread_id = ? AND tenant_id = ?")
      .get([THREAD_ID, TENANT]);
    const parsed = JSON.parse(String(threadRow?.thread_json)) as { laneEventSeq?: Record<string, number> };
    expect(parsed.laneEventSeq?.[TASK_ID]).toBe(1);
  });

  // Second alarm run must be strictly idempotent.
  await runInDurableObject(stub, async (instance) => {
    await instance.alarm();
  });

  await runInDurableObject(platformStub, (_instance, ctx) => {
    const database = new DurableObjectSqlDatabase(ctx.storage);
    const timeline = readLaneTimeline(database, {
      threadId: THREAD_ID,
      tenantId: TENANT,
      taskId: TASK_ID,
      cap: 50,
    });
    expect(timeline.refusal).toBeUndefined();
    expect(timeline.total).toBe(1);
  });
});
