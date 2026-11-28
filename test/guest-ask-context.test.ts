import assert from "node:assert/strict";
import test from "node:test";
import { requestReadyFixture, type ReadyFixture } from "./helpers/guest-ask-context.js";
import { datedFixture, LIVE_LIKE_CLOCK, restartedDatedApp, scriptedPlanner } from "./helpers/guest-date-fixtures.js";
import { JOURNEY_SCRIPT, JOURNEY_TEXT, successOf } from "./helpers/assistant-stage-journey.js";

// Defect 2 (issue 15 AC5, ADR 0106): an Ask bar link carries a server-known context reference. On arrival the
// conversation shows its subject from the projection (a stay title, or the approved Ask label), never guest-authored
// text, granting no authority; it persists and is re-keyed (never re-minted) on a cold restore. A forged, stale,
// foreign or unknown context opens a plain conversation, byte-for-byte the same as no context (fail closed).

const SUBJECT = /<section[^>]*\bdata-ask-subject="([a-z]+)"[^>]*>([\s\S]*?)<\/section>/;

function subjectOf(html: string): { readonly kind: string; readonly label: string; readonly title: string } | null {
  const match = SUBJECT.exec(html);
  if (!match) return null;
  const inner = match[2]!;
  const label = /class="ui-ask-subject__label"[^>]*>([\s\S]*?)<\//.exec(inner)?.[1]?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() ?? "";
  const title = /class="ui-ask-subject__title"[^>]*>([\s\S]*?)<\//.exec(inner)?.[1]?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() ?? "";
  return { kind: match[1]!, label, title };
}

async function shell(fixture: ReadyFixture, context: string): Promise<{ status: number; body: string }> {
  const response = await fetch(`${fixture.base}/?context=${encodeURIComponent(context)}`, { headers: { cookie: fixture.cookie, accept: "text/html" } });
  return { status: response.status, body: await response.text() };
}

const KINDS: readonly [string, (f: ReadyFixture) => string][] = [
  ["stay", (f) => `stay:${f.unitId}`],
  ["stays", () => "stays"],
  ["plans", () => "plans"],
  ["request", (f) => `request:${f.requestId}`],
  ["offer", (f) => `offer:${f.offerId}`],
  ["payment", (f) => `payment:${f.offerId}`],
  ["account", () => "account"],
];

for (const [kind, build] of KINDS) {
  test(`Defect 2: the ${kind} Ask context arrives as a server-known subject on the conversation`, async () => {
    const fixture = await requestReadyFixture();
    try {
      const page = await shell(fixture, build(fixture));
      assert.equal(page.status, 200);
      const subject = subjectOf(page.body);
      assert.ok(subject, `${kind}: the conversation shows its subject`);
      assert.equal(subject.kind, kind, `${kind}: the subject names the same kind`);
      if (kind === "stay") assert.equal(subject.title, fixture.unitTitle, "the subject is the stay title from the projection");
      // The context creates no guest-authored turn: the transcript still holds no user turn.
      assert.equal((page.body.match(/class="turn ui-message user"/g) ?? []).length, 0, `${kind}: the context adds no guest turn`);
    } finally {
      await fixture.close();
    }
  });
}

test("Defect 2: a foreign context (a real other principal's record) opens the plain conversation too", async () => {
  const fixture = await requestReadyFixture();
  const foreign = await fixture.foreign();
  try {
    const plainForeign = await (await fetch(`${foreign.base}/`, { headers: { cookie: foreign.cookie, accept: "text/html" } })).text();
    assert.equal(subjectOf(plainForeign), null, "the foreign plain conversation shows no subject");
    for (const context of [`offer:${fixture.offerId}`, `request:${fixture.requestId}`]) {
      const response = await fetch(`${foreign.base}/?context=${encodeURIComponent(context)}`, { headers: { cookie: foreign.cookie, accept: "text/html" } });
      const body = await response.text();
      assert.equal(response.status, 200, `${context.split(":")[0]} opens a plain conversation for a foreign principal`);
      assert.equal(subjectOf(body), null, `${context.split(":")[0]}: a foreign record carries no subject`);
      assert.equal(body, plainForeign, `${context.split(":")[0]}: byte-for-byte the same as no context`);
    }
  } finally {
    await foreign.close();
    await fixture.close();
  }
});

test("Defect 2: a valid context never binds or marks another principal's conversation (ADR 0070: a thread id is not an ownership claim)", async () => {
  const fixture = await requestReadyFixture();
  const foreign = await fixture.foreign();
  try {
    // The owner's conversation, saved under the owner.
    const threadId = `g-${crypto.randomUUID()}`;
    const turn = await fetch(`${fixture.base}/api/turn`, { method: "POST", headers: { cookie: fixture.cookie, "content-type": "application/json" }, body: JSON.stringify({ threadId, text: "Show me stays in Ikoyi for 2 guests, 3 nights from 14 December 2026" }) });
    assert.equal(turn.status, 200);
    // Another principal presents the owner's id with a valid public context.
    const probe = await fetch(`${foreign.base}/api/state?threadId=${threadId}&context=${encodeURIComponent(`stay:${fixture.unitId}`)}`, { headers: { cookie: foreign.cookie } }).then((r) => r.json()) as { askSubject?: unknown; timeline?: readonly unknown[] };
    assert.equal(probe.askSubject, undefined, "no subject is shown for a conversation the caller does not own");
    assert.deepEqual(probe.timeline ?? [], [], "the owner's conversation is not readable");
    const again = await fetch(`${foreign.base}/api/state?threadId=${threadId}`, { headers: { cookie: foreign.cookie } }).then((r) => r.json()) as { timeline?: readonly unknown[] };
    assert.deepEqual(again.timeline ?? [], [], "the probe bound nothing: a later read is still refused");
    await fixture.restart();
    const owner = await fetch(`${fixture.base}/api/state?threadId=${threadId}`, { headers: { cookie: fixture.cookie } }).then((r) => r.json()) as { askSubject?: unknown; timeline?: readonly unknown[] };
    assert.equal(owner.askSubject, undefined, "the owner's conversation was not marked with the caller's subject");
    assert.ok((owner.timeline ?? []).length > 0, "the owner still reads their conversation");
  } finally {
    await foreign.close();
    await fixture.close();
  }
});

test("Defect 2: forged, stale, foreign and unknown contexts open the same plain conversation as no context", async () => {
  const fixture = await requestReadyFixture();
  try {
    const plain = await fetch(`${fixture.base}/`, { headers: { cookie: fixture.cookie, accept: "text/html" } });
    const plainBody = await plain.text();
    assert.equal(subjectOf(plainBody), null, "no context shows no subject");
    for (const context of ["offer:forged-offer-id", "request:../etc/passwd", "stay:nonexistent-unit", "payment:missing-offer", "unknown:123", "a".repeat(300), "stay:..%2Fsecret", "request:someone-elses-request"]) {
      const page = await shell(fixture, context);
      assert.equal(page.status, 200, `${context.slice(0, 24)} opens a plain conversation`);
      assert.equal(subjectOf(page.body), null, `${context.slice(0, 24)} shows no subject (no hint of existence)`);
      assert.equal(page.body, plainBody, `${context.slice(0, 24)} is byte-for-byte the same response as no context`);
    }
  } finally {
    await fixture.close();
  }
});

test("Defect 2: the subject persists on the thread and is read back, never re-minted, after a cold restore", async () => {
  const fixture = await requestReadyFixture();
  try {
    const threadId = `g-${crypto.randomUUID()}`;
    const context = `stay:${fixture.unitId}`;
    const state1 = await fetch(`${fixture.base}/api/state?threadId=${threadId}&context=${encodeURIComponent(context)}`, { headers: { cookie: fixture.cookie } }).then((r) => r.json()) as { askSubject?: { kind: string; label: string; title?: string } };
    assert.ok(state1.askSubject, "the state response carries the subject");
    assert.equal(state1.askSubject.title, fixture.unitTitle);
    await fixture.restart();
    const state2 = await fetch(`${fixture.base}/api/state?threadId=${threadId}`, { headers: { cookie: fixture.cookie } }).then((r) => r.json()) as { askSubject?: { kind: string; label: string; title?: string } };
    assert.ok(state2.askSubject, "the cold restore reads the subject back with no context in the URL");
    assert.deepEqual(state2.askSubject, state1.askSubject, "the subject is re-keyed to the same value, never re-minted");
  } finally {
    await fixture.close();
  }
});

// A cold restore before every event, with the assistant enabled, on the staging-like clock and an unseeded guest.
test("Defect 2: with the assistant enabled, the subject survives a cold restore before every event and adds no guest text", async () => {
  const f = datedFixture(scriptedPlanner(JOURNEY_SCRIPT).client, undefined, { clock: LIVE_LIKE_CLOCK, stagingGuest: true });
  try {
    const threadId = `g-${crypto.randomUUID()}`;
    const first = restartedDatedApp(f, scriptedPlanner(JOURNEY_SCRIPT).client);
    const search = successOf(await first.app.handleTurn(threadId, JOURNEY_TEXT), "search");
    assert.ok(search.surfaces.length > 0);
    // Arrive with a plans subject after the conversation has state, then cold-restore before every later read.
    first.app.applyAskSubject(threadId, { kind: "plans" });
    const restored = restartedDatedApp(f, scriptedPlanner(JOURNEY_SCRIPT).client);
    const state = restored.app.getState(threadId);
    assert.ok(state, "the thread restores");
    assert.equal(state.askSubject?.kind, "plans", "the subject is read back from the projection after a cold restore");
    // The subject is ids only in the projection: it is never stored as guest- or assistant-authored conversation text.
    const stored = f.environment.interactionStore.findThread(threadId);
    assert.ok(stored, "the thread is persisted");
    assert.doesNotMatch(stored.threadJson, /Ask about your stays/, "the subject label is never written as conversation text");
    assert.deepEqual(JSON.parse(stored.threadJson).askSubject, { kind: "plans" }, "the persisted subject is the closed kind only");
  } finally {
    f.close();
  }
});

test("Defect 2: a plain conversation carries no subject, and a subject survives a turn without becoming guest text", async () => {
  const fixture = await requestReadyFixture();
  try {
    const threadId = `g-${crypto.randomUUID()}`;
    const plain = await fetch(`${fixture.base}/api/state?threadId=${threadId}`, { headers: { cookie: fixture.cookie } }).then((r) => r.json()) as { askSubject?: unknown };
    assert.equal(plain.askSubject, undefined, "no context, no subject");
    const state = await fetch(`${fixture.base}/api/state?threadId=${threadId}&context=plans`, { headers: { cookie: fixture.cookie } }).then((r) => r.json()) as { askSubject?: { kind: string } };
    assert.equal(state.askSubject?.kind, "plans");
    const turn = await fetch(`${fixture.base}/api/turn`, { method: "POST", headers: { cookie: fixture.cookie, "content-type": "application/json" }, body: JSON.stringify({ threadId, text: "Show me stays in Ikoyi for 2 guests, 3 nights from 14 December 2026" }) });
    assert.equal(turn.status, 200);
    const after = await fetch(`${fixture.base}/api/state?threadId=${threadId}`, { headers: { cookie: fixture.cookie } }).then((r) => r.json()) as { askSubject?: { kind: string }; timeline?: readonly { role: string; text: string }[] };
    assert.equal(after.askSubject?.kind, "plans", "the subject survives a turn");
    assert.equal(after.timeline?.filter((entry) => entry.role === "user").length, 1, "one guest turn: the search only, never the context as text");
  } finally {
    await fixture.close();
  }
});
