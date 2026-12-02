/**
 * Typed Pending Action model and confirmation detection (ADR-0072 / ADR-0080).
 *
 * Consequential actions (Request to Book, Accept Offer, Start Checkout)
 * require explicit confirmation before platform execution.
 */

import type { ConditionalBookingOffer } from "../../../../domains/shortlet/src/index.js";

export type PendingActionType = "request_to_book" | "accept_offer" | "start_checkout" | "give_notice" | "request_extension";

export interface PendingActionAuthoritativeReferences {
  readonly stayRef?: string;
  readonly unitId?: string;
  readonly checkIn?: string;
  readonly checkOut?: string;
  readonly partySize?: number;
  readonly stayTotalKobo?: number;
  readonly refundableDepositKobo?: number;
  readonly totalDueNowKobo?: number;
  readonly requestId?: string;
  readonly offerId?: string;
  readonly offerStatus?: ConditionalBookingOffer["status"];
  readonly offerVersion?: number;
  readonly projectionVersion?: number;
  /** Issue 18: the Notice to End the card previews, bound to the notice date and contract version it was shown with (ADR 0060). */
  readonly contractId?: string;
  readonly noticeDate?: string;
  readonly contractVersion?: number;
  readonly newLastNight?: string;
  readonly newCheckOut?: string;
  readonly refundKobo?: number;
  readonly owedKobo?: number;
  /** Monthly-stays issue 09: the extension the card previews, bound to the contract version and new checkout it was shown with (ADR 0060). */
  readonly addedNights?: number;
  readonly addedAmountKobo?: number;
  readonly periodDueDate?: string;
}

export interface PendingAssistantAction {
  readonly id: string; // opaque, e.g. "pa-..."
  readonly threadId: string;
  readonly guestActorId: string;
  readonly tenantId: string;
  readonly type: PendingActionType;
  readonly authoritativeReferences: PendingActionAuthoritativeReferences;
  readonly summary: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly executed: boolean;
}

const CONFIRMATION_AFFIRMATIVES = new Set([
  "yes",
  "yep",
  "yeah",
  "confirm",
  "confirmed",
  "go ahead",
  "proceed",
  "do it",
  "send it",
  "send request",
  "send the request",
  "yes send it",
  "yes send the request",
  "yes please",
  "accept",
  "accept offer",
  "accept it",
  "pay",
  "start payment",
  "continue",
  "ok",
  "okay",
  "sure",
  "yes proceed",
  "yes do it",
  "yes please do",
  "please proceed",
]);

const CANCELLATION_NEGATIVES = new Set([
  "no",
  "nope",
  "cancel",
  "abort",
  "stop",
  "don't",
  "dont",
  "not now",
  "nevermind",
  "never mind",
  "cancel that",
  "no cancel that",
  "no cancel",
]);

/**
 * Issue 18 AC3 (fail closed): the only pending-action types a typed "yes", "ok", "confirm" or "go ahead" may confirm. This is an
 * allow-list, so a new type is excluded until it is added here on purpose. A give_notice card is confirmed only by its button.
 */
const TEXT_CONFIRMABLE_ACTION_TYPES: ReadonlySet<PendingActionType> = new Set<PendingActionType>(["request_to_book", "accept_offer", "start_checkout"]);

const MAX_CONFIRMATION_CHARS = 64;

const QUESTION_STARTERS = new Set([
  "can", "could", "would", "what", "how", "why", "when", "is", "are", "do", "does",
]);

const INLINE_QUESTION_WORDS = new Set([
  "can", "could", "would", "what", "how", "why", "when",
]);

const DISQUALIFYING_TOKENS = new Set([
  "no", "not", "dont", "never", "wait", "hold", "stop", "cancel", "change", "instead",
  "if", "but", "unless", "maybe", "actually", "except", "before", "only", "later", "yet",
  "however", "though", "although", "rather", "abort", "nope", "nah", "wont", "cant",
  "shouldnt", "wouldnt", "couldnt", "nevermind",
]);

const NATURAL_CONFIRMATION_PATTERN = /^(?:(?:yes|yep|yeah|ok|okay|sure|perfect|great|awesome|sounds good|looks good|alright|all right|yes please|please|fine)\s+)?(?:book it|book this|book the stay|go ahead|go ahead and book|go ahead and book it|go ahead and pay|go ahead and send|go ahead and send it|go ahead and send the request|go ahead and confirm|go ahead and confirm it|go ahead and proceed|send it|send request|send the request|submit it|submit request|submit the request|confirm|confirm it|confirm the booking|accept|accept it|accept offer|accept the offer|pay|pay now|start payment|proceed|do it|continue)(?:\s+please)?$/;

export function isTextConfirmable(type: PendingActionType): boolean {
  return TEXT_CONFIRMABLE_ACTION_TYPES.has(type);
}

export function isExplicitConfirmation(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_CONFIRMATION_CHARS) return false;
  if (trimmed.includes("?")) return false;
  if (isExplicitCancellation(trimmed)) return false;

  const normalized = trimmed
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[.,!?;:"()\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (normalized.length === 0) return false;
  if (CONFIRMATION_AFFIRMATIVES.has(normalized)) return true;

  const tokens = normalized.split(" ").filter(Boolean);
  if (tokens.length === 0) return false;
  if (QUESTION_STARTERS.has(tokens[0]!)) return false;
  if (tokens.some((token) => INLINE_QUESTION_WORDS.has(token) || DISQUALIFYING_TOKENS.has(token))) {
    return false;
  }

  return NATURAL_CONFIRMATION_PATTERN.test(normalized);
}

export function isExplicitCancellation(text: string): boolean {
  const normalized = text.trim().toLowerCase().replace(/[.,!?;:'"]/g, "").replace(/\s+/g, " ");
  return CANCELLATION_NEGATIVES.has(normalized);
}
