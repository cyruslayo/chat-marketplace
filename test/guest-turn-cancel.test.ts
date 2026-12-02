import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { combinedAbortSignal, syncComposerSubmitLoading } from "../apps/local-guest/src/turn-cancel.js";

// Issue 21 (ADR 0106; guideline §6, §12): cancel ends the browser wait, with a fallback when AbortSignal.any is absent.

test("AC4: The fallback path works when AbortSignal.any is unavailable", async () => {
  const user = new AbortController();
  const signal = combinedAbortSignal(user.signal, 60_000, undefined);
  assert.equal(signal.aborted, false);
  user.abort();
  assert.equal(signal.aborted, true);
  // Failure path: a timeout also ends the wait through the manual controller.
  const slow = combinedAbortSignal(new AbortController().signal, 1, undefined);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(slow.aborted, true);
});

test("AC4: The AbortSignal.any path ends on the user cancel", () => {
  const user = new AbortController();
  const signal = combinedAbortSignal(user.signal, 60_000, (signals) => AbortSignal.any(signals));
  user.abort();
  assert.equal(signal.aborted, true);
});

test("AC3: A turn that landed before the cancel is shown, not lost, and cancel notifies /api/turn/cancel", () => {
  const source = readFileSync("apps/local-guest/src/client.ts", "utf8");
  assert.match(source, /if \(stoppedByGuest\) \{[\s\S]*?await showLandedTurn\(text\)[\s\S]*?stoppedWaiting/);
  assert.match(source, /guestRequestInit\(/);
  assert.match(source, /\/api\/turn\/cancel/);
});

test("Composer submit preserves its SVG icon across loading transitions and stop button is shown immediately", () => {
  const attrs = new Map<string, string>();
  const iconButton = {
    disabled: false,
    textContent: "<svg />",
    querySelector: (selector: string) => (selector === "svg" ? {} : null),
    setAttribute: (name: string, value: string) => { attrs.set(name, value); },
  };
  syncComposerSubmitLoading(iconButton, true);
  assert.equal(iconButton.disabled, true);
  assert.equal(iconButton.textContent, "<svg />", "SVG icon markup is preserved while loading");
  assert.equal(attrs.get("aria-busy"), "true");
  assert.equal(attrs.get("aria-label"), "Working…");

  syncComposerSubmitLoading(iconButton, false);
  assert.equal(iconButton.disabled, false);
  assert.equal(iconButton.textContent, "<svg />", "SVG icon markup is preserved after loading");
  assert.equal(attrs.get("aria-busy"), "false");
  assert.equal(attrs.get("aria-label"), "Send");

  const textButton = {
    disabled: false,
    textContent: "Send",
    querySelector: () => null,
    setAttribute: () => {},
  };
  syncComposerSubmitLoading(textButton, true);
  assert.equal(textButton.textContent, "Working…");
  syncComposerSubmitLoading(textButton, false);
  assert.equal(textButton.textContent, "Send");

  const source = readFileSync("apps/local-guest/src/client.ts", "utf8");
  assert.match(source, /syncComposerSubmitLoading\(composerSubmit, next\)/);
  assert.doesNotMatch(source, /composerSubmit\.textContent\s*=/);
  assert.doesNotMatch(source, /setTimeout\(\(\)\s*=>\s*\{\s*turnCancel\.hidden\s*=\s*false;/);
  assert.match(source, /async function sendTurn[\s\S]*?turnCancel\.hidden\s*=\s*false;/);
});
