import assert from "node:assert/strict";
import test from "node:test";
import { LocalGuestEnvironment } from "../apps/local-guest/src/fixture.js";
import { createGuestRequestHandler, GUEST_COMMERCE_COMPOSITION } from "../apps/local-guest/src/guest-server.js";
import type { AssistantModelClient, AssistantModelRequest, AssistantModelResponse } from "../apps/local-guest/src/assistant/assistant-model.js";
import { createHttpResponseLike, toHttpRequestLike } from "../packages/platform-core/src/http-fetch-shim.js";
import { createFakeHttpRequest, createFakeHttpResponse } from "./helpers/http-like.js";
import { LIVE_LIKE_CLOCK } from "./helpers/guest-date-fixtures.js";
import type { HttpResponseLike } from "../packages/platform-core/src/http-like.js";

function createToolTurnModel() {
  let reachToolGate!: () => void;
  let toolGateReached = new Promise<void>((resolve) => { reachToolGate = resolve; });
  let releaseToolGate!: () => void;
  let toolGateReleased = new Promise<void>((resolve) => { releaseToolGate = resolve; });
  let gateSecondPlannerCall = false;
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
            slots: { city: "Lagos", neighbourhood: "Lekki Phase 1", bedrooms: null, nights: 3, guests: 2, checkIn: "2026-12-14", checkOut: "2026-12-17" },
          }),
        };
      }
      const last = request.history.at(-1);
      if (last?.role === "tool_results") {
        if (gateSecondPlannerCall) {
          gateSecondPlannerCall = false;
          observedSignal = request.signal;
          reachToolGate();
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
            toolGateReleased.then(() => {
              request.signal?.removeEventListener("abort", onAbort);
              resolve();
            });
          });
        }
        return { text: JSON.stringify({ kind: "show_results", references: ["search_stays"] }) };
      }
      return {
        toolCalls: [{
          id: "call-1",
          name: "search_stays",
          args: { city: "Lagos", neighbourhood: "Lekki Phase 1", checkIn: "2026-12-14", nights: 3, guests: 2 },
        }],
      };
    },
  };

  return {
    model,
    armSecondRoundGate() {
      gateSecondPlannerCall = true;
      toolGateReached = new Promise<void>((resolve) => { reachToolGate = resolve; });
      toolGateReleased = new Promise<void>((resolve) => { releaseToolGate = resolve; });
    },
    get reached() { return toolGateReached; },
    get observedSignal() { return observedSignal; },
    release() { releaseToolGate(); },
  };
}

function parseSseFrames(raw: string): Array<{ readonly event: string; readonly data: Record<string, unknown> }> {
  const frames: Array<{ readonly event: string; readonly data: Record<string, unknown> }> = [];
  for (const block of raw.split("\n\n")) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    let event = "message";
    const dataLines: string[] = [];
    for (const line of trimmed.split("\n")) {
      if (line.startsWith("event:")) event = line.slice("event:".length).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice("data:".length).trim());
    }
    if (dataLines.length > 0) {
      frames.push({ event, data: JSON.parse(dataLines.join("\n")) as Record<string, unknown> });
    }
  }
  return frames;
}

async function fetchThroughShim(
  handler: ReturnType<typeof createGuestRequestHandler>,
  url: string,
  init: RequestInit,
): Promise<Response> {
  const stream = createHttpResponseLike();
  const req = toHttpRequestLike(new Request(url, init));
  const handled = handler.handle(req, stream.response).catch((err: unknown) => {
    stream.response.destroy(err instanceof Error ? err : new Error(String(err)));
  });
  const response = await stream.done;
  void handled;
  return response;
}

test("2.4a: POST /api/turn with Accept: text/event-stream streams turn.started -> tool.started -> turn.finished incrementally", async () => {
  const environment = LocalGuestEnvironment.openNode({ databasePath: ":memory:", clock: LIVE_LIKE_CLOCK });
  const gated = createToolTurnModel();
  const handler = createGuestRequestHandler({
    environment,
    publicOrigin: "http://localhost:3000",
    sessionScopedGuestPrincipals: true,
    commerce: GUEST_COMMERCE_COMPOSITION.disabled,
    conciergeMode: "assistant-offline",
    modelClient: gated.model,
  });

  try {
    const home = await fetchThroughShim(handler, "http://localhost:3000/", { method: "GET" });
    const cookie = home.headers.getSetCookie()[0]!.split(";")[0]!;

    gated.armSecondRoundGate();
    const response = await fetchThroughShim(handler, "http://localhost:3000/api/turn", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        cookie,
        "content-type": "application/json",
        accept: "text/event-stream",
      },
      body: JSON.stringify({
        threadId: "g-d0000001",
        text: "Find stays in Lekki Phase 1 for 2 guests, 3 nights from 14 December 2026",
        turnId: "turn-sse-1",
      }),
    });

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^text\/event-stream\b/i);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.ok(response.body);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let collected = "";
    while (!collected.includes("event: tool.started")) {
      const next = await reader.read();
      assert.equal(next.done, false, "stream must not close before tool.started");
      collected += decoder.decode(next.value, { stream: true });
    }
    const earlyFrames = parseSseFrames(collected);
    assert.equal(earlyFrames[0]?.event, "turn.started");
    assert.equal(earlyFrames[0]?.data.turnId, "turn-sse-1");
    const toolFrame = earlyFrames.find((f) => f.event === "tool.started");
    assert.ok(toolFrame, "tool.started arrived before turn completed");
    assert.equal(toolFrame.data.tool, "search_stays");
    assert.equal(toolFrame.data.label, "Checking verified stays…");
    assert.equal(JSON.stringify(toolFrame.data).includes("Lekki"), false, "no user text or args in progress event");

    await gated.reached;
    gated.release();

    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      collected += decoder.decode(next.value, { stream: true });
    }
    const allFrames = parseSseFrames(collected);
    const finished = allFrames.at(-1);
    assert.equal(finished?.event, "turn.finished");
    assert.equal(finished?.data.turnId, "turn-sse-1");
    const result = finished?.data.result as { ok?: boolean; surfaces?: unknown[] };
    assert.equal(result?.ok, true);
    assert.ok(Array.isArray(result?.surfaces) && result.surfaces.length > 0);
  } finally {
    await handler.close();
    environment.close();
  }
});

test("2.4b: POST /api/turn without Accept: text/event-stream returns synchronous JSON", async () => {
  const environment = LocalGuestEnvironment.openNode({ databasePath: ":memory:", clock: LIVE_LIKE_CLOCK });
  const gated = createToolTurnModel();
  const handler = createGuestRequestHandler({
    environment,
    publicOrigin: "http://localhost:3000",
    sessionScopedGuestPrincipals: true,
    commerce: GUEST_COMMERCE_COMPOSITION.disabled,
    conciergeMode: "assistant-offline",
    modelClient: gated.model,
  });

  try {
    const home = await fetchThroughShim(handler, "http://localhost:3000/", { method: "GET" });
    const cookie = home.headers.getSetCookie()[0]!.split(";")[0]!;
    const response = await fetchThroughShim(handler, "http://localhost:3000/api/turn", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        cookie,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        threadId: "g-d0000002",
        text: "Find stays in Lekki Phase 1 for 2 guests, 3 nights from 14 December 2026",
      }),
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^application\/json\b/i);
    const body = (await response.json()) as { ok?: boolean };
    assert.equal(body.ok, true);
  } finally {
    await handler.close();
    environment.close();
  }
});

test("2.4c: cancelling an active SSE turn via POST /api/turn/cancel emits turn.cancelled and closes cleanly", async () => {
  const environment = LocalGuestEnvironment.openNode({ databasePath: ":memory:", clock: LIVE_LIKE_CLOCK });
  const gated = createToolTurnModel();
  const handler = createGuestRequestHandler({
    environment,
    publicOrigin: "http://localhost:3000",
    sessionScopedGuestPrincipals: true,
    commerce: GUEST_COMMERCE_COMPOSITION.disabled,
    conciergeMode: "assistant-offline",
    modelClient: gated.model,
  });

  try {
    const home = await fetchThroughShim(handler, "http://localhost:3000/", { method: "GET" });
    const cookie = home.headers.getSetCookie()[0]!.split(";")[0]!;

    gated.armSecondRoundGate();
    const response = await fetchThroughShim(handler, "http://localhost:3000/api/turn", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        cookie,
        "content-type": "application/json",
        accept: "text/event-stream",
      },
      body: JSON.stringify({
        threadId: "g-d0000003",
        text: "Find stays in Lekki Phase 1 for 2 guests, 3 nights from 14 December 2026",
        turnId: "turn-sse-cancel",
      }),
    });

    await gated.reached;
    const cancelRes = await fetchThroughShim(handler, "http://localhost:3000/api/turn/cancel", {
      method: "POST",
      headers: { origin: "http://localhost:3000", cookie, "content-type": "application/json" },
      body: JSON.stringify({ threadId: "g-d0000003", turnId: "turn-sse-cancel" }),
    });
    assert.deepEqual(await cancelRes.json(), { ok: true, cancelled: true });

    const text = await response.text();
    const frames = parseSseFrames(text);
    assert.equal(frames.at(-1)?.event, "turn.cancelled");
    assert.equal(frames.at(-1)?.data.turnId, "turn-sse-cancel");
  } finally {
    await handler.close();
    environment.close();
  }
});

test("2.4d: client disconnect (res.write returning false) aborts the in-flight server turn", async () => {
  const environment = LocalGuestEnvironment.openNode({ databasePath: ":memory:", clock: LIVE_LIKE_CLOCK });
  const gated = createToolTurnModel();
  const handler = createGuestRequestHandler({
    environment,
    publicOrigin: "http://localhost:3000",
    sessionScopedGuestPrincipals: true,
    commerce: GUEST_COMMERCE_COMPOSITION.disabled,
    conciergeMode: "assistant-offline",
    modelClient: gated.model,
  });

  try {
    const home = await fetchThroughShim(handler, "http://localhost:3000/", { method: "GET" });
    const cookie = home.headers.getSetCookie()[0]!.split(";")[0]!;

    let writeCount = 0;
    let ended = false;
    let resolveEnded!: () => void;
    const endedPromise = new Promise<void>((resolve) => { resolveEnded = resolve; });
    const disconnectingRes: HttpResponseLike = {
      headersSent: false,
      writeHead() { return this; },
      setHeader() { return this; },
      write() {
        writeCount += 1;
        // Return false on the second write (tool.started) to simulate mid-stream client disconnect.
        return writeCount < 2;
      },
      end() {
        ended = true;
        resolveEnded();
        return this;
      },
      destroy() {
        ended = true;
        resolveEnded();
        return this;
      },
    };

    const req = createFakeHttpRequest({
      method: "POST",
      url: "/api/turn",
      headers: {
        origin: "http://localhost:3000",
        cookie,
        "content-type": "application/json",
        accept: "text/event-stream",
      },
      body: Buffer.from(JSON.stringify({
        threadId: "g-d0000004",
        text: "Find stays in Lekki Phase 1 for 2 guests, 3 nights from 14 December 2026",
        turnId: "turn-sse-disconnect",
      })),
    });

    gated.armSecondRoundGate();
    const handled = handler.handle(req, disconnectingRes);
    await endedPromise;
    await handled;
    assert.equal(ended, true);
    // Wait a microtask to ensure the aborted signal settled cleanly; gated.release() if still held.
    gated.release();
    assert.equal(writeCount, 2, "stopped writing after res.write returned false");
  } finally {
    await handler.close();
    environment.close();
  }
});
