import assert from "node:assert/strict";
import test from "node:test";
import { DirectPaystackClient, PAYSTACK_PROVIDER_STATUS_CLASSES, PaystackProviderFailure, type PaystackHttpFetcher, type PaystackProviderStatusClass } from "../packages/platform-core/src/payments/index.js";
import { CARD_PAYMENT_EDIT_EMAIL_EVENT, CARD_PAYMENT_INITIALIZE_CHECKOUT_EVENT } from "../apps/web/src/card-payment-actions.js";
import { cardCheckoutFailureReason, type CardCheckoutFailedEvent, type CardCheckoutFailureReason } from "../apps/local-guest/src/shortlet-app.js";
import { logCardCheckoutFailed } from "../apps/cloudflare/src/card-checkout-log.js";
import { createPaystackHttpFake } from "./helpers/paystack-http.js";
import { guestAction, restartFixture } from "./helpers/guest-restart.js";
import { THREAD, checkoutActionOn, checkoutWorld, coldCheckoutApp, reachCheckout } from "./helpers/assistant-thread-lock-fixtures.js";

// The chat card start (#handlePaystackCardCheckout) keeps one generic guest message. The host sees a closed reason only
// (ADR 0075): no offer id, URL, reference, contact, key or provider text. Each reason below is reached offline with a fake
// Paystack client, or with the domain's fixed message, and the guest-visible result stays the same.

const GUEST_MESSAGE = "The secure card checkout could not be started.";
const PAYSTACK_CONFIG = { secretKey: "sk_test_synthetic_fixture", environment: "test" as const, callbackBaseUrl: "https://demo.example.test" };
const FORBIDDEN = /synthetic|https?:|psp_ref|psp-ref|sk_test|evil|@|\+234|chk_|offer-/;

interface Outcome {
  readonly result: { readonly ok: boolean; readonly code?: string; readonly message?: string };
  readonly events: readonly CardCheckoutFailedEvent[];
}

/** Drives a fresh guest to the payment-ready card and sends its checkout action through the chat path. */
async function startChatCheckout(paystackClient: DirectPaystackClient | undefined, options: { readonly afterReady?: (fixture: Awaited<ReturnType<typeof restartFixture>>) => void } = {}): Promise<Outcome> {
  const events: CardCheckoutFailedEvent[] = [];
  const fixture = await restartFixture(paystackClient === undefined ? {} : { paystackClient }, { onCardCheckoutFailed: (event: CardCheckoutFailedEvent) => events.push(event) });
  try {
    const ready = await fixture.advance("payment-ready");
    options.afterReady?.(fixture);
    const action = guestAction(ready.surfaces[0]!, CARD_PAYMENT_INITIALIZE_CHECKOUT_EVENT);
    const result = await fixture.send("/api/event", action);
    return { result: result as Outcome["result"], events };
  } finally {
    await fixture.close();
  }
}

function clientWith(fetcher: PaystackHttpFetcher): DirectPaystackClient {
  return new DirectPaystackClient(PAYSTACK_CONFIG, fetcher);
}

function assertOneClosedReason(outcome: Outcome, reason: CardCheckoutFailureReason): void {
  assert.equal(outcome.result.ok, false, "the guest sees a failure");
  assert.equal(outcome.result.code, "ACTION_NOT_AUTHORIZED", "the guest-visible code is unchanged");
  assert.equal(outcome.result.message, GUEST_MESSAGE, "the guest-visible message is unchanged");
  assert.deepEqual(outcome.events, [{ code: "CARD_CHECKOUT_FAILED", reason }], "one closed reason for the failure");
  assert.doesNotMatch(JSON.stringify(outcome.events), FORBIDDEN, "the reason carries no ids, URLs, references, contacts, keys or provider text");
}

test("a Paystack rejection of the initialize call is reported as provider_rejected with its closed status class", async () => {
  const rejecting: PaystackHttpFetcher = async () => ({ status: 400, json: async () => ({ status: false, message: "synthetic provider rejection" }) });
  assertProviderRejection(await startChatCheckout(clientWith(rejecting)), "invalid_request");
});

test("a Paystack request that cannot be sent is reported as provider_unreachable", async () => {
  const unreachable: PaystackHttpFetcher = async () => {
    throw new TypeError("fetch failed");
  };
  assertOneClosedReason(await startChatCheckout(clientWith(unreachable)), "provider_unreachable");
});

test("a Paystack response that is not JSON is reported as provider_response_invalid", async () => {
  const notJson: PaystackHttpFetcher = async () => ({ status: 200, json: async () => { throw new SyntaxError("Unexpected token < in JSON"); } });
  assertOneClosedReason(await startChatCheckout(clientWith(notJson)), "provider_response_invalid");
});

test("a Paystack checkout URL outside the approved host is reported as checkout_url_rejected", async () => {
  const foreignHost: PaystackHttpFetcher = async (_url, init) => ({
    status: 200,
    json: async () => ({ status: true, data: { authorization_url: "https://evil.example.test/pay", reference: (JSON.parse(init.body ?? "{}") as { reference: string }).reference } }),
  });
  assertOneClosedReason(await startChatCheckout(clientWith(foreignHost)), "checkout_url_rejected");
});

test("a Paystack reference that differs from the one sent is reported as reference_conflict", async () => {
  const otherReference: PaystackHttpFetcher = async () => ({
    status: 200,
    json: async () => ({ status: true, data: { authorization_url: "https://checkout.paystack.com/synthetic-code", reference: "other-reference" } }),
  });
  assertOneClosedReason(await startChatCheckout(clientWith(otherReference)), "reference_conflict");
});

test("a chat checkout with no Paystack module keeps the local development path and reports nothing", async () => {
  // Without a configured Paystack client the environment uses its deterministic local PSP (development only). That path
  // succeeds, so it is not a failure and must not produce a diagnostic line.
  const outcome = await startChatCheckout(undefined);
  assert.equal(outcome.result.ok, true, "the local development checkout still starts");
  assert.deepEqual(outcome.events, [], "no failure is reported for the local path");
});

test("a checkout whose payment window has closed is reported as action_rejected before any Paystack call", async () => {
  let calls = 0;
  const counting: PaystackHttpFetcher = async () => {
    calls += 1;
    return { status: 200, json: async () => ({ status: true, data: {} }) };
  };
  const outcome = await startChatCheckout(clientWith(counting), { afterReady: (fixture) => fixture.setTime("2026-10-27T10:00:00Z") });
  assert.equal(outcome.result.ok, false, "the guest sees a failure");
  assert.deepEqual(outcome.events, [{ code: "CARD_CHECKOUT_FAILED", reason: "action_rejected" }], "the gate rejection is reported");
  assert.equal(calls, 0, "no Paystack call is made");
});

test("a successful chat checkout reports nothing", async () => {
  const outcome = await startChatCheckout(clientWith(createPaystackHttpFake().fetcher));
  assert.equal(outcome.result.ok, true, "the guest sees the hosted checkout");
  assert.deepEqual(outcome.events, [], "no failure is reported");
});

test("cardCheckoutFailureReason maps each fixed domain message and a provider failure to its closed reason", () => {
  const cases: readonly [unknown, CardCheckoutFailureReason][] = [
    [new Error("Checkout initialization requires an accepted offer (current status: 'revoked')"), "offer_not_payable"],
    [new Error("Payment window has expired; cannot initialize checkout"), "offer_not_payable"],
    [new Error("Unit is no longer eligible through checkout"), "offer_not_payable"],
    [new Error("Only the authoritative payer can initialize checkout"), "payer_not_authorized"],
    [new Error("Cross-tenant offer access denied"), "payer_not_authorized"],
    [new Error("Paystack checkout is not configured"), "provider_not_configured"],
    [new Error("Paystack initialization returned a non-card checkout"), "provider_response_invalid"],
    [new PaystackProviderFailure("provider_unreachable", "Paystack initialization request could not be sent"), "provider_unreachable"],
    [new PaystackProviderFailure("reference_conflict", "Paystack initialization returned a different reference"), "reference_conflict"],
    [new Error("an unrecognised message with synthetic detail"), "unclassified"],
    ["not an error object", "unclassified"],
  ];
  for (const [error, reason] of cases) assert.equal(cardCheckoutFailureReason(error), reason);
});

// ADR 0075: a provider rejection carries one closed HTTP-status class and nothing else from the provider. The status class
// is the only provider-derived value the host sees; the provider's text, ids, URLs, contacts and keys never reach the event,
// the thrown error or the log line.

const PROVIDER_STATUS_CASES: readonly (readonly [number, PaystackProviderStatusClass])[] = [
  [401, "auth_failed"],
  [403, "auth_failed"],
  [400, "invalid_request"],
  [422, "invalid_request"],
  [404, "not_found"],
  [429, "rate_limited"],
  [500, "server_error"],
  [503, "server_error"],
  [402, "other"],
  [200, "unsuccessful_body"],
];
const PROVIDER_TEXT_BODY = { status: false, message: "synthetic provider text https://api.paystack.co/transaction ref psp-ref-synthetic guest@example.test +2348012345678 sk_test_synthetic" };
const PROVIDER_TEXT_LEAK = /synthetic|https?:|psp-ref|guest@|\+234|sk_test|api\.paystack/i;

function providerStatusFetcher(status: number): PaystackHttpFetcher {
  return async () => ({ status, json: async () => PROVIDER_TEXT_BODY });
}

function assertProviderRejection(outcome: Outcome, statusClass: PaystackProviderStatusClass): void {
  assert.equal(outcome.result.ok, false, "the guest sees a failure");
  assert.equal(outcome.result.code, "ACTION_NOT_AUTHORIZED", "the guest-visible code is unchanged");
  assert.equal(outcome.result.message, GUEST_MESSAGE, "the guest-visible message is unchanged");
  assert.deepEqual(outcome.events, [{ code: "CARD_CHECKOUT_FAILED", reason: "provider_rejected", statusClass }], "one closed reason and one closed status class");
  assert.doesNotMatch(JSON.stringify(outcome.events), PROVIDER_TEXT_LEAK, "the event carries no provider text");

  const [event] = outcome.events as [CardCheckoutFailedEvent];
  const written: string[] = [];
  logCardCheckoutFailed(event, (line) => written.push(line));
  assert.equal(written.length, 1, "exactly one log line");
  const [line] = written as [string];
  assert.deepEqual(Object.keys(JSON.parse(line) as object).sort(), ["event", "reason", "statusClass"], "the line holds only the allowed keys");
  assert.deepEqual(JSON.parse(line), { event: "card_checkout_failed", reason: "provider_rejected", statusClass }, "the line holds only the allowed values");
  assert.doesNotMatch(line, PROVIDER_TEXT_LEAK, "the log line carries no provider text");
}

test("each Paystack HTTP status and a 2xx body with status false report one closed status class in the chat card start", async () => {
  for (const [status, statusClass] of PROVIDER_STATUS_CASES) {
    assert.ok(PAYSTACK_PROVIDER_STATUS_CLASSES.includes(statusClass), `HTTP ${status} maps to a closed class`);
    assertProviderRejection(await startChatCheckout(clientWith(providerStatusFetcher(status))), statusClass);
  }
});

test("a thrown provider rejection carries its status class and the fixed message only", async () => {
  const client = clientWith(providerStatusFetcher(400));
  const error = await client
    .initializeTransaction({ email: "guest@example.test", amountKobo: 1000, currency: "NGN", reference: "ref-status-1", callbackUrl: "https://demo.example.test/payments/paystack/callback" })
    .then(() => assert.fail("the rejection must throw"), (caught: unknown) => caught);
  assert.ok(error instanceof PaystackProviderFailure);
  assert.equal(error.reason, "provider_rejected");
  assert.equal(error.statusClass, "invalid_request");
  assert.doesNotMatch(error.message, PROVIDER_TEXT_LEAK, "the message is the fixed text only");
});

test("a provider failure that is not a rejection reports no status class", async () => {
  const unreachable: PaystackHttpFetcher = async () => {
    throw new TypeError("fetch failed");
  };
  assertOneClosedReason(await startChatCheckout(clientWith(unreachable)), "provider_unreachable");
});

// Issue 06 (M13): the provider await is bounded (PAYSTACK_CHECKOUT_PROVIDER_TIMEOUT_MS). A Paystack call that never resolves is
// reported to the observer as the closed provider_unreachable reason with no status class. The bound is injected, so the
// timeout is observed in milliseconds; the node timeout only bounds a regression.
const SHORT_CHECKOUT_BOUND_MS = 20;
const REGRESSION_GUARD_MS = 15_000;

test("a Paystack checkout whose provider call never resolves reports provider_unreachable through the observer after the bound", { timeout: REGRESSION_GUARD_MS }, async () => {
  const world = checkoutWorld();
  const payment = await reachCheckout(world, THREAD);
  const checkout = checkoutActionOn(payment.surfaces[0]!);
  assert.ok(checkout, "the payment surface starts Paystack checkout");

  world.gate.armed = true;
  world.gate.neverResolve = true;
  const events: CardCheckoutFailedEvent[] = [];
  const outcome = await coldCheckoutApp(world, THREAD, {
    paystackCheckoutTimeoutMs: SHORT_CHECKOUT_BOUND_MS,
    onCardCheckoutFailed: (event) => events.push(event),
  }).app.handleEventAsync(THREAD, checkout);
  assert.equal(outcome.ok, false, "the guest sees a failure at the bound");
  assert.equal(outcome.ok ? undefined : outcome.code, "ACTION_NOT_AUTHORIZED", "the guest-visible code is unchanged");
  assert.equal(outcome.ok ? undefined : outcome.message, GUEST_MESSAGE, "the guest-visible message is unchanged");
  assert.deepEqual(events, [{ code: "CARD_CHECKOUT_FAILED", reason: "provider_unreachable" }], "one closed reason, with no status class, for the timed-out call");
  assert.doesNotMatch(JSON.stringify(events), FORBIDDEN, "the reason carries no ids, URLs, references, contacts, keys or provider text");
});

test("Payment required offers Update payment email and opens the email surface with fail-closed guards", async () => {
  const fixture = await restartFixture();
  try {
    const ready = await fixture.advance("payment-ready");
    const paymentSurface = ready.surfaces[0]!;
    const editAction = guestAction(paymentSurface, CARD_PAYMENT_EDIT_EMAIL_EVENT);

    const stale = await fixture.send("/api/event", { ...editAction, surfaceId: "thread-stale:payment:1" }) as { readonly ok: boolean; readonly code?: string };
    assert.equal(stale.ok, false);
    assert.equal(stale.code, "STALE_SURFACE");

    const forged = await fixture.send("/api/event", {
      ...editAction,
      context: { ...editAction.context, artifactId: "forged-artifact" },
    }) as { readonly ok: boolean; readonly code?: string };
    assert.equal(forged.ok, false);
    assert.equal(forged.code, "ARTIFACT_MISMATCH");

    const opened = await fixture.send("/api/event", editAction) as { readonly ok: boolean; readonly surfaces: readonly { readonly surfaceId: string }[] };
    assert.equal(opened.ok, true);
    assert.match(opened.surfaces[0]!.surfaceId, /:contact:email:/);
  } finally {
    await fixture.close();
  }
});
