import assert from "node:assert/strict";
import test from "node:test";
import { LocalGuestEnvironment } from "../apps/local-guest/src/fixture.js";
import { createGuestRequestHandler, GUEST_COMMERCE_COMPOSITION } from "../apps/local-guest/src/guest-server.js";
import type { AssistantModelClient, AssistantModelRequest, AssistantModelResponse } from "../apps/local-guest/src/assistant/assistant-model.js";
import { THREAD_BUSY_CODE, beginThreadRun } from "../apps/local-guest/src/assistant/assistant-thread-lock.js";
import { createFakeHttpRequest, createFakeHttpResponse } from "./helpers/http-like.js";
import { LIVE_LIKE_CLOCK } from "./helpers/guest-date-fixtures.js";

function createGatedAbortableModel() {
  let reach!: () => void;
  let reached = new Promise<void>((resolve) => { reach = resolve; });
  let release!: () => void;
  let released = new Promise<void>((resolve) => { release = resolve; });
  let gateNextPlanner = false;
  let observedSignal: AbortSignal | undefined;

  const model: AssistantModelClient = {
    supportsProviderAttemptReservation: true as const,
    async generate(request: AssistantModelRequest): Promise<AssistantModelResponse> {
      if (request.structuredOutput?.name === "concierge_scope") {
        return {
          text: JSON.stringify({
            scope: "in_scope",
            targetPack: null,
            risk: "ordinary",
            intents: ["search"],
            reasonCode: "supported",
            slots: { city: null, neighbourhood: null, bedrooms: null, nights: null, guests: null, checkIn: null, checkOut: null },
          }),
        };
      }
      if (gateNextPlanner) {
        gateNextPlanner = false;
        observedSignal = request.signal;
        reach();
        await new Promise<void>((resolve, reject) => {
          if (request.signal?.aborted) {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
            return;
          }
          const onAbort = () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          };
          request.signal?.addEventListener("abort", onAbort, { once: true });
          released.then(() => {
            request.signal?.removeEventListener("abort", onAbort);
            resolve();
          });
        });
      }
      return { text: JSON.stringify({ kind: "clarify_stay", references: [] }) };
    },
  };

  return {
    model,
    armGate() {
      gateNextPlanner = true;
      reached = new Promise<void>((resolve) => { reach = resolve; });
      released = new Promise<void>((resolve) => { release = resolve; });
    },
    get reached() { return reached; },
    get observedSignal() { return observedSignal; },
    release() { release(); },
  };
}

async function sendRequest(
  handler: ReturnType<typeof createGuestRequestHandler>,
  method: string,
  url: string,
  headers: Record<string, string> = {},
  body?: unknown,
) {
  const payload = body === undefined ? undefined : Buffer.from(JSON.stringify(body), "utf8");
  const req = createFakeHttpRequest({
    method,
    url,
    headers: payload === undefined
      ? headers
      : { "content-type": "application/json", "content-length": String(payload.length), ...headers },
    ...(payload === undefined ? {} : { body: payload }),
  });
  const { response, finished } = createFakeHttpResponse();
  await handler.handle(req, response);
  return await finished;
}

function cookieFrom(res: Awaited<ReturnType<typeof sendRequest>>): string {
  const header = res.headers.find((h) => h.name === "set-cookie");
  assert.ok(header, "expected set-cookie header");
  return header.value.split(";")[0]!;
}

test("2.2a: POST /api/turn/cancel with valid session ownership aborts provider signal, commits no partial state, and releases thread lock", async () => {
  const environment = LocalGuestEnvironment.openNode({ databasePath: ":memory:", clock: LIVE_LIKE_CLOCK });
  const gated = createGatedAbortableModel();
  const handler = createGuestRequestHandler({
    environment,
    publicOrigin: "http://localhost:3000",
    sessionScopedGuestPrincipals: true,
    commerce: GUEST_COMMERCE_COMPOSITION.disabled,
    conciergeMode: "assistant-offline",
    modelClient: gated.model,
  });

  try {
    const home = await sendRequest(handler, "GET", "/");
    const cookieA = cookieFrom(home);
    const originHeaders = { origin: "http://localhost:3000", cookie: cookieA };
    const threadId = "g-c0000001";
    const turnId = "turn-cancel-001";

    const initial = await sendRequest(handler, "POST", "/api/turn", originHeaders, {
      threadId,
      text: "Hello",
      turnId: "turn-init-001",
    });
    assert.equal(initial.statusCode, 200);

    gated.armGate();
    const inFlightPromise = sendRequest(handler, "POST", "/api/turn", originHeaders, {
      threadId,
      text: "Find stays in Lekki",
      turnId,
    });
    await Promise.race([
      gated.reached,
      inFlightPromise.then((res) => {
        throw new Error(`Turn finished before gate reached: ${res.statusCode} ${res.body.toString("utf8")}`);
      }),
    ]);

    assert.ok(gated.observedSignal, "model client received an AbortSignal");
    assert.equal(gated.observedSignal.aborted, false);

    const cancelRes = await sendRequest(handler, "POST", "/api/turn/cancel", originHeaders, {
      threadId,
      turnId,
    });
    assert.equal(cancelRes.statusCode, 200);
    assert.equal(
      cancelRes.headers.find((h) => h.name === "cache-control")?.value,
      "no-store",
    );
    assert.deepEqual(JSON.parse(cancelRes.body.toString("utf8")), { ok: true, cancelled: true });
    assert.equal(gated.observedSignal.aborted, true, "AbortSignal was aborted immediately");

    const turnRes = await inFlightPromise;
    const turnJson = JSON.parse(turnRes.body.toString("utf8")) as { ok: boolean; code?: string };
    assert.equal(turnJson.ok, false);
    assert.equal(turnJson.code, "TURN_CANCELLED");

    const followUp = await sendRequest(handler, "POST", "/api/turn", originHeaders, {
      threadId,
      text: "Hello again",
      turnId: "turn-followup-001",
    });
    const followUpJson = JSON.parse(followUp.body.toString("utf8")) as { ok: boolean; code?: string };
    assert.equal(followUpJson.ok, true);
    assert.notEqual(followUpJson.code, THREAD_BUSY_CODE);
  } finally {
    await handler.close();
    environment.close();
  }
});

test("2.2b: cross-session, unauthenticated, and bad-origin POST /api/turn/cancel fail closed without aborting", async () => {
  const environment = LocalGuestEnvironment.openNode({ databasePath: ":memory:", clock: LIVE_LIKE_CLOCK });
  const gated = createGatedAbortableModel();
  const handler = createGuestRequestHandler({
    environment,
    publicOrigin: "http://localhost:3000",
    sessionScopedGuestPrincipals: true,
    commerce: GUEST_COMMERCE_COMPOSITION.disabled,
    conciergeMode: "assistant-offline",
    modelClient: gated.model,
  });

  try {
    const cookieA = cookieFrom(await sendRequest(handler, "GET", "/"));
    const cookieB = cookieFrom(await sendRequest(handler, "GET", "/"));
    const threadId = "g-c0000002";
    const turnId = "turn-cancel-002";

    const initRes = await sendRequest(handler, "POST", "/api/turn", { origin: "http://localhost:3000", cookie: cookieA }, {
      threadId,
      text: "Hello",
    });
    assert.equal(initRes.statusCode, 200);

    gated.armGate();
    const inFlightPromise = sendRequest(handler, "POST", "/api/turn", { origin: "http://localhost:3000", cookie: cookieA }, {
      threadId,
      text: "Find stays",
      turnId,
    });
    await Promise.race([
      gated.reached,
      inFlightPromise.then((res) => {
        throw new Error(`Turn finished before gate reached: ${res.statusCode} ${res.body.toString("utf8")}`);
      }),
    ]);

    const crossSession = await sendRequest(handler, "POST", "/api/turn/cancel", { origin: "http://localhost:3000", cookie: cookieB }, {
      threadId,
      turnId,
    });
    assert.equal(crossSession.statusCode, 401);
    assert.equal(gated.observedSignal?.aborted, false);

    const unauth = await sendRequest(handler, "POST", "/api/turn/cancel", { origin: "http://localhost:3000" }, {
      threadId,
      turnId,
    });
    assert.equal(unauth.statusCode, 401);
    assert.equal(gated.observedSignal?.aborted, false);

    const badOrigin = await sendRequest(handler, "POST", "/api/turn/cancel", { origin: "https://evil.example", cookie: cookieA }, {
      threadId,
      turnId,
    });
    assert.equal(badOrigin.statusCode, 403);
    assert.equal(gated.observedSignal?.aborted, false);

    gated.release();
    const completed = await inFlightPromise;
    assert.equal(JSON.parse(completed.body.toString("utf8")).ok, true);
  } finally {
    await handler.close();
    environment.close();
  }
});

test("2.2c: POST /api/turn/cancel with mismatched turnId returns cancelled: false and does not abort active turn", async () => {
  const environment = LocalGuestEnvironment.openNode({ databasePath: ":memory:", clock: LIVE_LIKE_CLOCK });
  const gated = createGatedAbortableModel();
  const handler = createGuestRequestHandler({
    environment,
    publicOrigin: "http://localhost:3000",
    sessionScopedGuestPrincipals: true,
    commerce: GUEST_COMMERCE_COMPOSITION.disabled,
    conciergeMode: "assistant-offline",
    modelClient: gated.model,
  });

  try {
    const cookieA = cookieFrom(await sendRequest(handler, "GET", "/"));
    const originHeaders = { origin: "http://localhost:3000", cookie: cookieA };
    const threadId = "g-c0000003";

    gated.armGate();
    const inFlightPromise = sendRequest(handler, "POST", "/api/turn", originHeaders, {
      threadId,
      text: "Find stays",
      turnId: "turn-new",
    });
    await Promise.race([
      gated.reached,
      inFlightPromise.then((res) => {
        throw new Error(`Turn finished before gate reached: ${res.statusCode} ${res.body.toString("utf8")}`);
      }),
    ]);

    const mismatch = await sendRequest(handler, "POST", "/api/turn/cancel", originHeaders, {
      threadId,
      turnId: "turn-old",
    });
    assert.equal(mismatch.statusCode, 200);
    assert.deepEqual(JSON.parse(mismatch.body.toString("utf8")), { ok: true, cancelled: false });
    assert.equal(gated.observedSignal?.aborted, false);

    gated.release();
    const completed = await inFlightPromise;
    assert.equal(JSON.parse(completed.body.toString("utf8")).ok, true);
  } finally {
    await handler.close();
    environment.close();
  }
});

test("2.3a: a new POST /api/turn supersedes an in-flight read-only turn of the same session without THREAD_BUSY", async () => {
  const environment = LocalGuestEnvironment.openNode({ databasePath: ":memory:", clock: LIVE_LIKE_CLOCK });
  const gated = createGatedAbortableModel();
  const handler = createGuestRequestHandler({
    environment,
    publicOrigin: "http://localhost:3000",
    sessionScopedGuestPrincipals: true,
    commerce: GUEST_COMMERCE_COMPOSITION.disabled,
    conciergeMode: "assistant-offline",
    modelClient: gated.model,
  });

  try {
    const cookieA = cookieFrom(await sendRequest(handler, "GET", "/"));
    const originHeaders = { origin: "http://localhost:3000", cookie: cookieA };
    const threadId = "g-c0000004";

    gated.armGate();
    const firstPromise = sendRequest(handler, "POST", "/api/turn", originHeaders, {
      threadId,
      text: "Find stays in Lekki",
      turnId: "turn-first",
    });
    await Promise.race([
      gated.reached,
      firstPromise.then((res) => {
        throw new Error(`First turn finished before gate reached: ${res.statusCode} ${res.body.toString("utf8")}`);
      }),
    ]);

    const secondRes = await sendRequest(handler, "POST", "/api/turn", originHeaders, {
      threadId,
      text: "Find stays in Ikoyi",
      turnId: "turn-second",
    });
    assert.equal(secondRes.statusCode, 200);
    const secondJson = JSON.parse(secondRes.body.toString("utf8")) as { ok: boolean; code?: string };
    assert.equal(secondJson.ok, true, "superseding turn succeeds");
    assert.notEqual(secondJson.code, THREAD_BUSY_CODE);
    assert.equal(gated.observedSignal?.aborted, true, "first turn signal was aborted");

    const firstRes = await firstPromise;
    const firstJson = JSON.parse(firstRes.body.toString("utf8")) as { ok: boolean; code?: string };
    assert.equal(firstJson.ok, false);
    assert.equal(firstJson.code, "TURN_CANCELLED");
  } finally {
    await handler.close();
    environment.close();
  }
});

test("2.3b: POST /api/turn arriving while a mutating run is in flight fails closed with THREAD_BUSY", async () => {
  const environment = LocalGuestEnvironment.openNode({ databasePath: ":memory:", clock: LIVE_LIKE_CLOCK });
  const gated = createGatedAbortableModel();
  const handler = createGuestRequestHandler({
    environment,
    publicOrigin: "http://localhost:3000",
    sessionScopedGuestPrincipals: true,
    commerce: GUEST_COMMERCE_COMPOSITION.disabled,
    conciergeMode: "assistant-offline",
    modelClient: gated.model,
  });

  try {
    const cookieA = cookieFrom(await sendRequest(handler, "GET", "/"));
    const originHeaders = { origin: "http://localhost:3000", cookie: cookieA };
    const threadId = "g-c0000005";

    const releaseMutating = beginThreadRun(environment.database, threadId, { mutating: true });
    assert.ok(releaseMutating);
    try {
      const refusedRes = await sendRequest(handler, "POST", "/api/turn", originHeaders, {
        threadId,
        text: "Find stays in Lekki",
        turnId: "turn-blocked",
      });
      assert.equal(refusedRes.statusCode, 200);
      const refusedJson = JSON.parse(refusedRes.body.toString("utf8")) as { ok: boolean; code?: string };
      assert.equal(refusedJson.ok, false);
      assert.equal(refusedJson.code, THREAD_BUSY_CODE);
    } finally {
      releaseMutating();
    }
  } finally {
    await handler.close();
    environment.close();
  }
});
