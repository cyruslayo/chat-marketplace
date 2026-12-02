import type { AssistantToolResult } from "./assistant-model.js";
import type { AssistantReplyPlanKind } from "./assistant-platform.js";
import { maskEmailAddresses, redactSensitiveData } from "../../../../packages/platform-core/src/redaction.js";

/** Maximum length for bounded conversational prose in `AssistantReplyPlan.reply` (ADR 0106, 1 Dec 2026). */
export const MAX_GROUNDED_REPLY_CHARS = 360;

/** Reply plan kinds that may use a verified conversational `reply`. */
export const GROUNDED_REPLY_ELIGIBLE_KINDS: ReadonlySet<AssistantReplyPlanKind> = new Set([
  "show_results",
  "show_details",
  "compare",
  "explain_price",
  "show_status",
  "propose_action",
  "clarify_stay",
]);

export type GroundedReplyRejectionReason =
  | "empty"
  | "too_long"
  | "multiline"
  | "markup_or_link"
  | "pii_or_sensitive"
  | "raw_token"
  | "internal_id"
  | "ungrounded_amount"
  | "ungrounded_date";

export type GroundedReplyVerificationResult =
  | { readonly ok: true; readonly reply: string }
  | { readonly ok: false; readonly reason: GroundedReplyRejectionReason };

const HTML_TAG_PATTERN = /<\/?[a-z][a-z0-9-]*(?:\s[^>]*)?\/?>/i;
const MARKDOWN_LINK_PATTERN = /!?\[[^\]]*\]\([^)]*\)/;
const URL_PATTERN = /(?:https?:\/\/|www\.|mailto:|tel:|\b[a-z0-9-]+\.(?:com|ng|org|net|io|dev|co)\/)/i;
const SPACED_NG_PHONE_PATTERN = /(?:\+?234|0)[\s-]?[789][01]\d[\s-]?\d{3}[\s-]?\d{4}\b/;
const RAW_SNAKE_CASE_PATTERN = /\b[a-z0-9]+_[a-z0-9_]+\b/;
const INTERNAL_ID_PATTERN = /\b(?:unit|offer|req|draft|contract|stay)-[a-z0-9_-]+/i;

const CURRENCY_AMOUNT_PATTERN = /(₦|NGN|USD|\$|£|€)\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)([kKmM])?\b/gi;
const COMMA_NUMBER_PATTERN = /\b(\d{1,3}(?:,\d{3})+)\b/g;
const SHORTHAND_AMOUNT_PATTERN = /\b(\d+(?:\.\d+)?)([kKmM])\b/g;

const ISO_DATE_PATTERN = /\b(\d{4}-\d{2}-\d{2})\b/g;
const MONTH_NAME_TO_NUMBER: Readonly<Record<string, string>> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};
const MONTH_PATTERN = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DAY_MONTH_PATTERN = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_PATTERN})(?:,?\\s+(\\d{4}))?\\b`, "gi");
const MONTH_DAY_PATTERN = new RegExp(`\\b(${MONTH_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, "gi");

function collectAuthoritativeFacts(
  results: readonly AssistantToolResult[],
): { readonly ngnAmounts: ReadonlySet<number>; readonly isoDates: ReadonlySet<string>; readonly monthDays: ReadonlySet<string> } {
  const ngnAmounts = new Set<number>();
  const isoDates = new Set<string>();
  const monthDays = new Set<string>();

  const visit = (value: unknown, keyHint?: string): void => {
    if (typeof value === "number" && Number.isFinite(value) && value >= 0 && keyHint && /kobo$/i.test(keyHint)) {
      const ngn = value / 100;
      ngnAmounts.add(ngn);
      ngnAmounts.add(Math.round(ngn));
      return;
    }
    if (typeof value === "string") {
      for (const match of value.matchAll(ISO_DATE_PATTERN)) {
        const iso = match[1];
        if (iso) {
          isoDates.add(iso);
          monthDays.add(iso.slice(5));
        }
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (value !== null && typeof value === "object") {
      for (const [key, entry] of Object.entries(value)) {
        visit(entry, key);
      }
    }
  };

  for (const result of results) {
    if (!result.isError) visit(result.result);
  }
  return { ngnAmounts, isoDates, monthDays };
}

function parseScaledNumber(digits: string, suffix?: string): number {
  const base = Number(digits.replace(/,/g, ""));
  if (!Number.isFinite(base)) return NaN;
  const lower = suffix?.toLowerCase();
  if (lower === "k") return base * 1000;
  if (lower === "m") return base * 1_000_000;
  return base;
}

function hasUngroundedDayMonthDate(
  text: string,
  isoDates: ReadonlySet<string>,
  monthDays: ReadonlySet<string>,
): boolean {
  const check = (dayText: string, monthText: string, yearText?: string): boolean => {
    const dayNum = Number(dayText);
    const month = MONTH_NAME_TO_NUMBER[monthText.toLowerCase()];
    if (!month || !Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) return true;
    const monthDay = `${month}-${String(dayNum).padStart(2, "0")}`;
    if (yearText) return !isoDates.has(`${yearText}-${monthDay}`);
    return !monthDays.has(monthDay);
  };

  for (const match of text.matchAll(DAY_MONTH_PATTERN)) {
    if (match[1] && match[2] && check(match[1], match[2], match[3])) return true;
  }
  for (const match of text.matchAll(MONTH_DAY_PATTERN)) {
    if (match[1] && match[2] && check(match[2], match[1], match[3])) return true;
  }
  return false;
}

/**
 * Deterministic fail-closed verifier for model-generated conversational prose (`AssistantReplyPlan.reply`).
 * Rejects ungrounded prices, ungrounded dates, PII/secrets, markup/URLs, raw tokens, and internal IDs.
 */
export function verifyGroundedReply(
  rawReply: string,
  results: readonly AssistantToolResult[],
): GroundedReplyVerificationResult {
  const trimmed = rawReply.trim();
  if (trimmed.length === 0) return { ok: false, reason: "empty" };
  if (trimmed.length > MAX_GROUNDED_REPLY_CHARS) return { ok: false, reason: "too_long" };
  if (/[\r\n]/.test(trimmed)) return { ok: false, reason: "multiline" };
  if (HTML_TAG_PATTERN.test(trimmed) || MARKDOWN_LINK_PATTERN.test(trimmed) || URL_PATTERN.test(trimmed)) {
    return { ok: false, reason: "markup_or_link" };
  }
  if (
    redactSensitiveData(trimmed) !== trimmed ||
    maskEmailAddresses(trimmed) !== trimmed ||
    SPACED_NG_PHONE_PATTERN.test(trimmed)
  ) {
    return { ok: false, reason: "pii_or_sensitive" };
  }
  if (RAW_SNAKE_CASE_PATTERN.test(trimmed)) return { ok: false, reason: "raw_token" };
  if (INTERNAL_ID_PATTERN.test(trimmed)) return { ok: false, reason: "internal_id" };

  const { ngnAmounts, isoDates, monthDays } = collectAuthoritativeFacts(results);

  for (const match of trimmed.matchAll(CURRENCY_AMOUNT_PATTERN)) {
    const currency = match[1]?.toUpperCase();
    if (currency !== "₦" && currency !== "NGN") return { ok: false, reason: "ungrounded_amount" };
    const amount = parseScaledNumber(match[2] ?? "", match[3]);
    if (!ngnAmounts.has(amount)) return { ok: false, reason: "ungrounded_amount" };
  }
  for (const match of trimmed.matchAll(COMMA_NUMBER_PATTERN)) {
    const amount = parseScaledNumber(match[1] ?? "");
    if (!ngnAmounts.has(amount)) return { ok: false, reason: "ungrounded_amount" };
  }
  for (const match of trimmed.matchAll(SHORTHAND_AMOUNT_PATTERN)) {
    const amount = parseScaledNumber(match[1] ?? "", match[2]);
    if (!ngnAmounts.has(amount)) return { ok: false, reason: "ungrounded_amount" };
  }

  for (const match of trimmed.matchAll(ISO_DATE_PATTERN)) {
    const iso = match[1];
    if (!iso || !isoDates.has(iso)) return { ok: false, reason: "ungrounded_date" };
  }
  if (hasUngroundedDayMonthDate(trimmed, isoDates, monthDays)) {
    return { ok: false, reason: "ungrounded_date" };
  }

  return { ok: true, reply: trimmed };
}
