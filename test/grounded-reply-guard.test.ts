import assert from "node:assert/strict";
import test from "node:test";
import type { AssistantToolResult } from "../apps/local-guest/src/assistant/assistant-model.js";
import { MAX_GROUNDED_REPLY_CHARS, verifyGroundedReply } from "../apps/local-guest/src/assistant/grounded-reply-guard.js";

const searchResults: readonly AssistantToolResult[] = [
  {
    callId: "s1",
    name: "search_stays",
    result: {
      location: "Lagos",
      neighbourhood: "Old Ikoyi",
      checkIn: "2026-11-20",
      checkOut: "2026-11-23",
      resultCount: 2,
      results: [
        { stayRef: "stay-1", title: "Ikoyi Residence", allInStayTotalKobo: 20_200_000 },
        { stayRef: "stay-2", title: "Bourdillon Loft", allInStayTotalKobo: 30_000_000 },
      ],
    },
  },
];

test("verifyGroundedReply accepts valid grounded conversational prose and trims whitespace", () => {
  const res = verifyGroundedReply(
    "  I found two verified stays in Old Ikoyi (stay-1 and stay-2) with 24/7 backup power—tap any card to inspect details.  ",
    searchResults,
  );
  assert.deepEqual(res, {
    ok: true,
    reply: "I found two verified stays in Old Ikoyi (stay-1 and stay-2) with 24/7 backup power—tap any card to inspect details.",
  });
});

test("verifyGroundedReply rejects empty or whitespace-only replies", () => {
  assert.deepEqual(verifyGroundedReply("", searchResults), { ok: false, reason: "empty" });
  assert.deepEqual(verifyGroundedReply("   \t  ", searchResults), { ok: false, reason: "empty" });
});

test("verifyGroundedReply rejects replies exceeding MAX_GROUNDED_REPLY_CHARS", () => {
  const longText = "a".repeat(MAX_GROUNDED_REPLY_CHARS + 1);
  assert.deepEqual(verifyGroundedReply(longText, searchResults), { ok: false, reason: "too_long" });
});

test("verifyGroundedReply rejects multiline replies", () => {
  assert.deepEqual(verifyGroundedReply("Line one.\nLine two.", searchResults), { ok: false, reason: "multiline" });
  assert.deepEqual(verifyGroundedReply("Line one.\rLine two.", searchResults), { ok: false, reason: "multiline" });
});

test("verifyGroundedReply rejects HTML tags, markdown links, and URLs", () => {
  assert.deepEqual(verifyGroundedReply("Check <b>this stay</b> now.", searchResults), { ok: false, reason: "markup_or_link" });
  assert.deepEqual(verifyGroundedReply("See [details](https://example.com) here.", searchResults), { ok: false, reason: "markup_or_link" });
  assert.deepEqual(verifyGroundedReply("Visit https://example.com for more.", searchResults), { ok: false, reason: "markup_or_link" });
  assert.deepEqual(verifyGroundedReply("Visit www.example.com for more.", searchResults), { ok: false, reason: "markup_or_link" });
});

test("verifyGroundedReply rejects email addresses and phone numbers", () => {
  assert.deepEqual(verifyGroundedReply("Email guest@example.com for help.", searchResults), { ok: false, reason: "pii_or_sensitive" });
  assert.deepEqual(verifyGroundedReply("Call +234 801 234 5678 now.", searchResults), { ok: false, reason: "pii_or_sensitive" });
  assert.deepEqual(verifyGroundedReply("Call 08012345678 now.", searchResults), { ok: false, reason: "pii_or_sensitive" });
  assert.deepEqual(verifyGroundedReply("Call 0801 234 5678 now.", searchResults), { ok: false, reason: "pii_or_sensitive" });
});

test("verifyGroundedReply rejects raw snake_case tokens", () => {
  assert.deepEqual(verifyGroundedReply("This unit has 24_7_power_generator included.", searchResults), { ok: false, reason: "raw_token" });
});

test("verifyGroundedReply rejects internal ID prefixes while allowing stay-N", () => {
  for (const badId of ["unit-123", "offer-abc", "req-xyz", "draft-1", "contract-9"]) {
    assert.deepEqual(verifyGroundedReply(`Reference ${badId} is ready.`, searchResults), { ok: false, reason: "internal_id" });
  }
  assert.equal(verifyGroundedReply("Take a look at stay-1 in Old Ikoyi.", searchResults).ok, true);
});

test("verifyGroundedReply rejects invented currency or formatted amounts and accepts grounded kobo amounts", () => {
  assert.deepEqual(verifyGroundedReply("Book now for ₦150,000!", searchResults), { ok: false, reason: "ungrounded_amount" });
  assert.deepEqual(verifyGroundedReply("Total is NGN 99,999.", searchResults), { ok: false, reason: "ungrounded_amount" });
  assert.deepEqual(verifyGroundedReply("Total is $200.", searchResults), { ok: false, reason: "ungrounded_amount" });
  assert.deepEqual(verifyGroundedReply("Total is 120,000 today.", searchResults), { ok: false, reason: "ungrounded_amount" });
  assert.deepEqual(verifyGroundedReply("Around 50k per night.", searchResults), { ok: false, reason: "ungrounded_amount" });

  assert.equal(verifyGroundedReply("The total for stay-1 is ₦202,000.", searchResults).ok, true);
  assert.equal(verifyGroundedReply("The total for stay-1 is 202,000 Naira.", searchResults).ok, true);
});

test("verifyGroundedReply rejects invented dates and accepts grounded dates", () => {
  assert.deepEqual(verifyGroundedReply("Available from 2026-12-25.", searchResults), { ok: false, reason: "ungrounded_date" });
  assert.deepEqual(verifyGroundedReply("Check-in on 25 December.", searchResults), { ok: false, reason: "ungrounded_date" });
  assert.deepEqual(verifyGroundedReply("Check-in on Dec 25.", searchResults), { ok: false, reason: "ungrounded_date" });

  assert.equal(verifyGroundedReply("Available from 2026-11-20 to 2026-11-23.", searchResults).ok, true);
  assert.equal(verifyGroundedReply("Check-in on 20 November.", searchResults).ok, true);
  assert.equal(verifyGroundedReply("Check-in on Nov 20, 2026.", searchResults).ok, true);
});
