import assert from "node:assert/strict";
import test from "node:test";
import {
  isExplicitCancellation,
  isExplicitConfirmation,
  isTextConfirmable,
} from "../apps/local-guest/src/assistant/pending-actions.js";

test("isTextConfirmable remains strictly allow-listed (give_notice and request_extension are button-only)", () => {
  assert.equal(isTextConfirmable("request_to_book"), true);
  assert.equal(isTextConfirmable("accept_offer"), true);
  assert.equal(isTextConfirmable("start_checkout"), true);
  assert.equal(isTextConfirmable("give_notice"), false);
  assert.equal(isTextConfirmable("request_extension"), false);
});

test("isExplicitConfirmation accepts exact legacy affirmatives and natural unambiguous confirmations", () => {
  const positives = [
    "yes",
    "yep",
    "yeah",
    "confirm",
    "confirmed",
    "go ahead",
    "proceed",
    "do it",
    "send it",
    "send the request",
    "yes please",
    "accept offer",
    "start payment",
    "ok",
    "okay",
    "sure",
    "sounds good, book it",
    "yes please, go ahead and book",
    "looks good, send the request",
    "go ahead and pay",
    "perfect, confirm it",
    "great, submit the request",
    "ok, accept it",
    "sure, go ahead and proceed",
    "Alright, book the stay please!",
  ];
  for (const phrase of positives) {
    assert.equal(isExplicitConfirmation(phrase), true, `expected positive confirmation for: ${JSON.stringify(phrase)}`);
    assert.equal(isExplicitCancellation(phrase), false, `expected non-cancellation for: ${JSON.stringify(phrase)}`);
  }
});

test("isExplicitConfirmation fails closed on empty, oversized, questions, negations, hesitations, conditions, and cancellations", () => {
  const traps = [
    "",
    "   ",
    "yes please go ahead and book this wonderful apartment right now for me thanks",
    "yes?",
    "sounds good, can I pay later?",
    "can we book it",
    "could you send the request",
    "would it include breakfast",
    "what is the total",
    "how do I pay",
    "why is there a deposit",
    "when is check-in",
    "is it available",
    "are pets allowed",
    "do you accept transfers",
    "does it have wifi",
    "yes, but change the date",
    "don't book it yet",
    "dont proceed",
    "wait, let me check",
    "hold on",
    "stop",
    "cancel",
    "no, cancel that",
    "book it if it has a pool",
    "yes, unless there is a deposit",
    "maybe later",
    "actually change to 3 nights",
    "yes, except change the dates",
    "confirm before I pay",
    "only if it has power",
    "not now",
    "never mind",
    "Lekki Phase 1",
    "2 guests",
    "tell me about parking",
  ];
  for (const phrase of traps) {
    assert.equal(isExplicitConfirmation(phrase), false, `expected fail-closed false for: ${JSON.stringify(phrase)}`);
  }
});

test("isExplicitCancellation always takes precedence over isExplicitConfirmation", () => {
  for (const phrase of ["no", "nope", "cancel", "abort", "stop", "don't", "dont", "not now", "never mind", "cancel that", "no cancel that", "no cancel"]) {
    assert.equal(isExplicitCancellation(phrase), true);
    assert.equal(isExplicitConfirmation(phrase), false);
  }
});
