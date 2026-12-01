import test from "node:test";
import assert from "node:assert/strict";
import { approvedTestScope } from "./helpers/assistant-scope.js";
import { LocalGuestEnvironment } from "../apps/local-guest/src/fixture.js";
import { createShortletAssistantPack } from "../apps/local-guest/src/assistant/shortlet-assistant-pack.js";
import { AssistantRuntime } from "../apps/local-guest/src/assistant/assistant-runtime.js";
import { ShortletAssistantRuntime } from "./helpers/assistant-runtime-host.js";
import type { AssistantModelRequest, AssistantToolResult } from "../apps/local-guest/src/assistant/assistant-model.js";
import { temporaryDatabasePath } from "./helpers/temporary-database.js";

test("Current offer replies show authoritative amounts and stop treating expired offers as payable", (t) => {
  const env = LocalGuestEnvironment.openNode({ databasePath: temporaryDatabasePath("reply-offer.sqlite") });
  t.after(() => env.close());
  const pack = createShortletAssistantPack(env);
  const result: AssistantToolResult = { callId: "offer", name: "get_offer_status", result: {
    hasOffer: true, status: "issued", totalAmountDueNowKobo: 20_200_000, allInStayTotalKobo: 20_200_000,
    refundableSecurityDepositKobo: 0, expiresAtIso: new Date(env.clock().getTime() + 60_000).toISOString(),
  } };
  assert.match(pack.renderReply!(undefined, [result], "What is due?"), /202,000/);
  const expired = { ...result, result: { ...result.result, status: "expired" } };
  assert.match(pack.renderReply!(undefined, [expired], "What is due?"), /no longer active|expired/i);
  assert.doesNotMatch(pack.renderReply!(undefined, [expired], "What is due?"), /202,000/);
});

test("Only a successfully created Request Draft gets a review-ready reply", (t) => {
  const env = LocalGuestEnvironment.openNode({ databasePath: temporaryDatabasePath("reply-draft.sqlite") });
  t.after(() => env.close());
  const pack = createShortletAssistantPack(env);
  const result: AssistantToolResult = { callId: "draft", name: "prepare_request_draft", result: { operation: "request_draft.create", created: true } };
  assert.match(pack.renderReply!(undefined, [result], "Book this"), /draft.*ready.*review/i);
  assert.match(pack.renderReply!(undefined, [result], "Book this"), /not.*submitted/i);
  assert.doesNotMatch(pack.renderReply!(undefined, [{ ...result, result: { created: false } }], "Book this"), /ready/i);
});

test("Zero-deposit price replies never claim that a deposit is collected", (t) => {
  const env = LocalGuestEnvironment.openNode({ databasePath: temporaryDatabasePath("reply-deposit.sqlite") });
  t.after(() => env.close());
  const copy = createShortletAssistantPack(env).renderReply!(undefined, [{ callId: "price", name: "explain_stay_price",
    result: { title: "Stay", allInStayTotalKobo: 20_200_000, mandatoryFeesKobo: 1_200_000, refundableSecurityDepositKobo: 0 } }], "Explain price");
  assert.match(copy, /202,000/);
  assert.doesNotMatch(copy, /collected/i);
});

test("Planning output has a separate configurable bound from the final reply", async (t) => {
  const env = LocalGuestEnvironment.openNode({ databasePath: temporaryDatabasePath("reply-bounds.sqlite") });
  t.after(() => env.close());
  const requests: AssistantModelRequest[] = [];
  const model = { generate: async (request: AssistantModelRequest) => { requests.push(request); return { text: "{}" }; } };
  const runtime = new ShortletAssistantRuntime(env, model, { scopeClassifier: approvedTestScope, maxPlanningOutputTokens: 777, maxReplyOutputTokens: 77 });
  await runtime.handleTurn("bounds", "Hello");
  assert.equal(requests[0]?.maxOutputTokens, 777);
  assert.throws(() => new ShortletAssistantRuntime(env, model, { maxPlanningOutputTokens: 0 }), /maxPlanningOutputTokens/);
});

test("Support intent returns server-owned Active-Stay guidance for access emergencies without tools", async (t) => {
  const env = LocalGuestEnvironment.openNode({ databasePath: temporaryDatabasePath("reply-support.sqlite") });
  t.after(() => env.close());
  const requests: AssistantModelRequest[] = [];
  const runtime = new ShortletAssistantRuntime(env, {
    generate: async (request) => {
      requests.push(request);
      return { text: JSON.stringify({ kind: "support_guidance", references: [] }) };
    },
  }, {
    scopeClassifier: {
      assess: async () => ({ scope: "in_scope", risk: "ordinary", intents: ["support"], reasonCode: "supported",
        slots: { city: null, neighbourhood: null, bedrooms: null, nights: null, guests: null, checkIn: null, checkOut: null } }),
    },
  });
  const result = await runtime.handleTurn("support-test", "I am locked out of my stay and need support.");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.messages?.length, 1);
    assert.match(result.messages?.[0] ?? "", /Active-Stay Emergency Support/);
    assert.match(result.messages?.[0] ?? "", /Human Incident Support/);
  }
  assert.deepEqual(requests[0]?.tools, []);
  assert.equal(requests[0]?.structuredOutput?.name, "assistant_reply_plan");
  const events = env.telemetry.events().filter((event) => event.type === "assistant.control.outcome.v1");
  assert.deepEqual(events.map((event) => event.outcome), ["support_guidance"]);
  assert.doesNotMatch(JSON.stringify(events), /locked out of my stay|I am locked out/);
});

test("get_unit_details without a facility query formats amenities through guestAmenityLabel", (t) => {
  const env = LocalGuestEnvironment.openNode({ databasePath: temporaryDatabasePath("reply-unit-amenities.sqlite") });
  t.after(() => env.close());
  const copy = createShortletAssistantPack(env).renderReply!(undefined, [{
    callId: "details",
    name: "get_unit_details",
    result: {
      title: "Ikoyi Residence",
      amenities: ["24_7_power_generator", "wifi", "parking"],
      inspectionStatus: "passed",
    },
  }], "Tell me more");
  assert.match(copy, /24\/7 backup power/);
  assert.match(copy, /Wi-Fi/);
  assert.match(copy, /Secure parking/);
  assert.doesNotMatch(copy, /24_7_power_generator/);
});

test("projectToolResult enriches closed-vocabulary neighbourhood and bounded amenityLabels while stripping untrusted/private fields", (t) => {
  const env = LocalGuestEnvironment.openNode({ databasePath: temporaryDatabasePath("reply-project-tool-result.sqlite") });
  t.after(() => env.close());
  const pack = createShortletAssistantPack(env);
  const projected = pack.projectToolResult!("get_unit_details", {
    stayRef: "stay-1",
    title: "POISON-UNTRUSTED-TITLE",
    unitId: "unit-secret-1",
    operator: { name: "Secret Operator" },
    photoUrls: ["https://example.com/photo.jpg"],
    email: "secret@example.com",
    priceText: "₦999,999",
    city: "Lagos",
    neighbourhood: "Old Ikoyi",
    amenities: ["24_7_power_generator", "wifi", "POISON_AMENITY", "parking"],
  }, { maxItems: 2 });

  assert.equal(projected.neighbourhood, "Old Ikoyi");
  assert.deepEqual(projected.amenityLabels, ["24/7 backup power", "Wi-Fi"]);
  assert.equal("title" in projected, false, "untrusted unit title stays stripped");
  assert.equal("unitId" in projected, false);
  assert.equal("operator" in projected, false);
  assert.equal("photoUrls" in projected, false);
  assert.equal("email" in projected, false);
  assert.equal("priceText" in projected, false);
  assert.equal("amenities" in projected, false, "raw snake_case amenities array is not emitted");
  assert.doesNotMatch(JSON.stringify(projected), /24_7_power_generator|POISON/);
});

test("search_stays returns bounded nearbyAlternatives on zero neighbourhood matches and renderReply mentions them", async (t) => {
  const env = LocalGuestEnvironment.openNode({ databasePath: temporaryDatabasePath("reply-nearby-alternatives.sqlite") });
  t.after(() => env.close());
  const pack = createShortletAssistantPack(env);
  // Victoria Island has 0 seeded units in the Lagos fixture, while Old Ikoyi and Lekki Phase 1 have eligible stays.
  const executed = pack.executeTool("search_stays", {
    city: "Lagos",
    neighbourhood: "Victoria Island",
    nights: 2,
    guests: 2,
  }, {
    threadId: "g-nearby-alt",
    taskId: "task-1",
    now: env.clock(),
    demoCheckIn: env.config.demoCheckIn,
    taskState: { goal: null, stayIntent: {}, shortlist: [] },
    environment: env,
    userTextHistory: ["Find stays in Victoria Island for 2 nights and 2 guests"],
  });

  const rawResult = executed.result as Record<string, unknown>;
  assert.equal(rawResult.resultCount, 0);
  const alternatives = rawResult.nearbyAlternatives as Array<{ neighbourhood: string; count: number }>;
  assert.ok(Array.isArray(alternatives) && alternatives.length > 0 && alternatives.length <= 3, "nearbyAlternatives lists up to 3 neighbourhoods");

  const projected = pack.projectToolResult!("search_stays", rawResult, { maxItems: 5 });
  assert.deepEqual(projected.nearbyAlternatives, alternatives);

  const reply = pack.renderReply!(
    { kind: "show_results", references: ["search_stays"] },
    [{ callId: "s1", name: "search_stays", result: rawResult }],
    "Find stays in Victoria Island for 2 nights and 2 guests",
  );
  assert.match(reply, /Victoria Island/);
  for (const alt of alternatives) {
    assert.ok(reply.includes(alt.neighbourhood), `reply mentions alternative neighbourhood ${alt.neighbourhood}`);
  }
});
