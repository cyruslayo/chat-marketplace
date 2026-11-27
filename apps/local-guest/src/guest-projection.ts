import type { DiscoveryArtifactProjection } from "../../../apps/web-agent/src/index.js";
import { parseDiscoverySearchContext, type DiscoverySearchContext } from "./concierge.js";
import { parsePendingDraftReplacement, type PendingDraftReplacement } from "./draft-replacement.js";
import { isAssistantBudgetPer, isOpenQuestion, type AssistantBudgetPer, type OpenQuestion } from "./assistant/assistant-state.js";
import { SEARCH_AREAS } from "./stay-vocabulary.js";
import type { PendingAssistantAction } from "./assistant/pending-actions.js";
import type { ReplacedPendingAction } from "./assistant/assistant-state.js";
import type { PersistedAssistantTask } from "./assistant/assistant-runtime.js";

/**
 * Server-owned durable interaction projection for one Guest thread (ADR-0070,
 * ADR-0071, ADR-0074, ADR-0075, ADR-0079).
 *
 * Only what is required to restore an active journey after an application
 * restart is stored: the transcript, the accumulated discovery search context,
 * the workflow aggregate ids, the current server-owned stage, discovery
 * correlation and the draft quote facts. A2UI messages, Weaver/agent model
 * history, browser-local UI state and Guest draft free-text input are never
 * stored here.
 */
export interface GuestPersistentProjection {
  readonly version: 1;
  readonly timeline: readonly { readonly role: "assistant" | "user" | "receipt"; readonly text: string }[];
  /** Accumulated conversational discovery context (ADR-0004, ADR-0074). */
  readonly discoveryContext: DiscoverySearchContext | null;
  readonly discoveryArtifact: DiscoveryArtifactProjection | null;
  /**
   * ADR 0106: the server-issued id of the discovery artifact the guest holds. A cold restore re-queries current facts
   * but keeps this id, so the card's View action still names the shell's authoritative artifact. Absent in projections
   * written before this field existed, which read as null.
   */
  readonly discoveryArtifactId: string | null;
  readonly discoverySurfaceId: string;
  readonly discoveryRevision: number;
  readonly unitDetail: { readonly unitId: string; readonly artifactId: string } | null;
  readonly draftId: string | null;
  readonly draftQuote: { readonly allInStayTotalKobo: number; readonly refundableSecurityDepositKobo: number; readonly amountDueNowKobo: number } | null;
  readonly requestId: string | null;
  readonly offerId: string | null;
  readonly activeStage: string | null;
  readonly activeSurfaceId: string | null;
  /**
   * Issue 15 (ADR 0106): the server-known subject the conversation was opened from (an Ask bar link). Ids only, never
   * text or authority; a cold restore reads it back rather than re-minting it. Absent in projections written before it.
   */
  readonly askSubject?: PersistedAskSubject | null;
  /**
   * Issue 03a: the criteria of each executed search, oldest first; the last
   * is the current results' criteria. "Undo last change" steps back one.
   */
  readonly searchHistory: readonly DiscoverySearchContext[];
  /** Minimal Shortlet assistant state needed to re-authorize a cold-start follow-up. */
  readonly assistantContext: PersistedAssistantContext | null;
  /**
   * The open contact-details surface (phone or email) and the non-secret ids its Save action resumes with. A cold restore
   * re-renders this same surface, so the guest's Save stays authorized. Missing in older projections, which read as null.
   */
  readonly activeContact: PersistedActiveContact | null;
  /**
   * Issue 03 follow-up: the assistant's open Booking Request (or other) confirmation, and the surface id the guest holds
   * for it. A cold restore keeps both, so the typed and button confirm or cancel paths still find the action (ADR 0106:
   * deterministic confirmations keep their path). Missing in older projections, which read as null.
   */
  readonly pendingAction: PersistedPendingAction | null;
  readonly pendingActionSurfaceId: string | null;
  /** ADR 0074: the proposal a search change or task switch removed. Missing or invalid reads as null. */
  readonly replacedPendingAction: PersistedReplacedProposal | null;
  /** Issue 13a: the open Request Draft replacement and the surface id the guest holds for it. A cold restore re-keys that id. Missing reads as null. */
  readonly pendingDraftReplacement?: PendingDraftReplacement | null;
  /**
   * Issue 03b (ADR 0107 decision 11, ADR 0106): the id and domain of each task the guest's conversation holds, and the active one.
   * Ids and domains only, never task state. Both are present together or neither (a legacy blob restores one stays task).
   */
  readonly activeTaskId?: string;
  readonly tasks?: readonly PersistedAssistantTask[];
  /**
   * Issue 03d (ADR 0107 decision 11, owner decision O2): each task's guest-visible timeline, present only for a thread with more than one
   * task. `timeline` above is the active lane. Model history is never stored here. Absent in legacy blobs.
   */
  readonly lanes?: readonly PersistedLane[];
  /**
   * Issue 03e (ADR 0107 decision 11): the next lane row sequence per task id. It is kept here because the capped timeline cannot
   * give it back. Issue 03h: a lane's rows are the stored lane, and a positive count means the lane has rows; the restore reads the table only through its one reader. Absent in projections written before issue 03e (every task starts at 0).
   */
  readonly laneEventSeq?: Readonly<Record<string, number>>;
}

/** Issue 03d: one task's lane as a projection written before issue 03h stored it. Issue 03h reads it only to migrate a lane with no rows. */
export interface PersistedLane {
  readonly taskId: string;
  readonly domain: string;
  readonly timeline: readonly { readonly role: "assistant" | "user" | "receipt"; readonly text: string }[];
}

/**
 * Issue 15 (ADR 0106): the closed kinds an Ask bar link can name, and the id it carries for the record kinds. The subject grants
 * no authority (the projection decides what is shown); it only says which page the conversation was opened from.
 */
export type AskSubjectKind = "stay" | "stays" | "plans" | "request" | "offer" | "payment" | "account";

const ASK_SUBJECT_WITH_ID: readonly AskSubjectKind[] = ["stay", "request", "offer", "payment"];
const ASK_SUBJECT_KINDS: readonly AskSubjectKind[] = ["stay", "stays", "plans", "request", "offer", "payment", "account"];

export interface PersistedAskSubject {
  readonly kind: AskSubjectKind;
  /** The unit id, offer id, payment offer id or request id; absent for the list and account kinds. */
  readonly id?: string;
}

/** Fail closed: an unknown kind, a missing or oversized id, or an id on a kind that takes none reads as null. */
export function parsePersistedAskSubject(value: unknown): PersistedAskSubject | null {
  if (!isRecord(value)) return null;
  const kind = ASK_SUBJECT_KINDS.find((candidate) => candidate === value.kind);
  if (kind === undefined) return null;
  if (value.id === undefined) return ASK_SUBJECT_WITH_ID.includes(kind) ? null : { kind };
  if (typeof value.id !== "string" || value.id.length > 200 || !/^[\w-]{1,200}$/.test(value.id)) return null;
  return ASK_SUBJECT_WITH_ID.includes(kind) ? { kind, id: value.id } : { kind };
}

/** The pending action as the runtime holds it, validated field by field on restore. Executed actions are never stored. */
export type PersistedPendingAction = PendingAssistantAction;

/** The notice a removed proposal leaves: its id and why it was removed. Carries no authority. */
export type PersistedReplacedProposal = ReplacedPendingAction;

/** Fail closed for the notice only: an invalid notice reads as null and the rest of the thread still restores. */
export function parsePersistedReplacedProposal(value: unknown): PersistedReplacedProposal | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || !/^pa-[A-Za-z0-9-]+$/.test(value.id) || value.id.length > 120) return null;
  if (value.reason !== "search_changed" && value.reason !== "task_switched") return null;
  return { id: value.id, reason: value.reason };
}

// Issue 18: give_notice is restored like the other typed actions. An unlisted type still fails closed on load.
const PENDING_ACTION_TYPES: readonly string[] = ["request_to_book", "accept_offer", "start_checkout", "give_notice", "request_extension"];
const PENDING_REFERENCE_STRINGS = ["stayRef", "unitId", "checkIn", "checkOut", "requestId", "offerId", "offerStatus", "contractId", "noticeDate", "newLastNight", "newCheckOut", "periodDueDate"] as const;
const PENDING_REFERENCE_NUMBERS = ["partySize", "stayTotalKobo", "refundableDepositKobo", "totalDueNowKobo", "offerVersion", "projectionVersion", "contractVersion", "refundKobo", "owedKobo", "addedNights", "addedAmountKobo"] as const;

/** Fail closed: any malformed field, an executed action or an unknown type returns null (the action is not restored). */
export function parsePersistedPendingAction(value: unknown): PersistedPendingAction | null {
  if (!isRecord(value)) return null;
  const text = (candidate: unknown, max: number): candidate is string => typeof candidate === "string" && candidate.length > 0 && candidate.length <= max;
  if (!text(value.id, 120) || !/^pa-[A-Za-z0-9-]+$/.test(value.id)) return null;
  if (!text(value.threadId, 200) || !text(value.guestActorId, 200) || !text(value.tenantId, 200)) return null;
  if (typeof value.type !== "string" || !PENDING_ACTION_TYPES.includes(value.type)) return null;
  if (!text(value.summary, 1000)) return null;
  if (!text(value.createdAt, 40) || Number.isNaN(Date.parse(value.createdAt))) return null;
  if (!text(value.expiresAt, 40) || Number.isNaN(Date.parse(value.expiresAt))) return null;
  if (value.executed !== false) return null;
  if (!isRecord(value.authoritativeReferences)) return null;
  const source = value.authoritativeReferences;
  const references: Record<string, string | number> = {};
  for (const key of PENDING_REFERENCE_STRINGS) {
    const entry = source[key];
    if (entry === undefined) continue;
    if (!text(entry, 200)) return null;
    references[key] = entry;
  }
  for (const key of PENDING_REFERENCE_NUMBERS) {
    const entry = source[key];
    if (entry === undefined) continue;
    if (typeof entry !== "number" || !Number.isFinite(entry)) return null;
    references[key] = entry;
  }
  return {
    id: value.id,
    threadId: value.threadId,
    guestActorId: value.guestActorId,
    tenantId: value.tenantId,
    type: value.type as PendingAssistantAction["type"],
    authoritativeReferences: references as PendingAssistantAction["authoritativeReferences"],
    summary: value.summary,
    createdAt: value.createdAt,
    expiresAt: value.expiresAt,
    executed: false,
  };
}

export interface PersistedActiveContact {
  readonly surfaceId: string;
  readonly kind: "phone" | "email";
  readonly resumeContext: Readonly<Record<string, string | number | boolean>>;
}

function parseActiveContact(value: unknown): PersistedActiveContact | null {
  if (!isRecord(value)) return null;
  if (typeof value.surfaceId !== "string" || value.surfaceId === "" || value.surfaceId.length > 300) return null;
  if (value.kind !== "phone" && value.kind !== "email") return null;
  if (!isRecord(value.resumeContext)) return null;
  const resumeContext: Record<string, string | number | boolean> = {};
  for (const [key, entry] of Object.entries(value.resumeContext)) {
    // Contact values and revisions are never part of the resume context (ADR 0093, 0075).
    if (key === "contactValue" || key === "expectedRevision" || key.length > 64) return null;
    if (typeof entry === "string") {
      if (entry.length > 200) return null;
      resumeContext[key] = entry;
    } else if (typeof entry === "number" || typeof entry === "boolean") {
      resumeContext[key] = entry;
    } else return null;
  }
  return { surfaceId: value.surfaceId, kind: value.kind, resumeContext };
}

/**
 * Issue 19 (ADR 0106 Projection, amended 8 Nov 2026): the stay length the guest typed, with the nights it sets. It binds the next
 * searches and drafts after a cold restore. A field of this context, not a record.
 */
export interface PersistedStatedStay {
  readonly nights: number;
  readonly unit: "night" | "week" | "month";
  readonly count: number;
}

export interface PersistedAssistantContext {
  /** Issue 20 (ADR 0106 amended 8 Nov 2026): optional. A context with no area keeps only the guest's own facts that need no area. */
  readonly city?: "Lagos" | "Abuja";
  readonly neighbourhood?: string;
  readonly checkIn?: string;
  /** Provenance for the server-selected fallback date; absent means unknown. */
  readonly isDemoDate?: boolean;
  readonly checkOut?: string;
  readonly nights?: number;
  readonly partySize?: number;
  readonly bedrooms?: number;
  readonly maxBudgetKobo?: number;
  /** Issue 06 (ADR 0015): whether `maxBudgetKobo` is for the stay or per night. Only present with a budget. */
  readonly maxBudgetPer?: AssistantBudgetPer;
  readonly requiredAmenities?: readonly string[];
  readonly selectedUnitId?: string;
  /** Issue 09 (ADR 0106, 0093): a different area the guest was asked about and has not answered. A field of this context, not a record. */
  readonly pendingLocation?: { readonly city: "Lagos" | "Abuja"; readonly neighbourhood?: string };
  /** Issue 04 (ADR 0106 2 Nov 2026, ADR 0093): the candidate dates of an unconfirmed relative phrase. A field of this context, not a record. */
  readonly pendingDate?: { readonly candidates: readonly string[]; readonly checkIn?: string };
  /**
   * Issue 57 (ADR 0106 amendment): the closed open-question code the assistant last asked. A field of this context, not a record; an
   * unknown value is dropped (fail closed) so it can never name a question the runtime does not recognise.
   */
  readonly openQuestion?: OpenQuestion;
  /** Issue 19 (ADR 0106, amended 8 Nov 2026): the stay length the guest typed. A field of this context, not a record. */
  readonly statedStay?: PersistedStatedStay;
}

/** Issue 19: the stated length, closed (a night count, a week or a month with its count). Anything else is refused (fail closed). */
function parseStatedStay(value: unknown): PersistedStatedStay | null {
  if (!isRecord(value)) return null;
  const { nights, unit, count } = value;
  if (typeof nights !== "number" || !Number.isSafeInteger(nights) || nights < 1) return null;
  if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 1) return null;
  if (unit !== "night" && unit !== "week" && unit !== "month") return null;
  if (unit === "night" && count !== nights) return null;
  return { nights, unit, count };
}

/**
 * Issue 09 (ADR 0106, 0093): the pending location change, closed. A city and, when given, one neighbourhood from the closed area list of
 * that city. Anything else is not a pending change: it is dropped (fail closed), so no search can run on a guessed area.
 */
function parsePendingLocation(value: unknown): PersistedAssistantContext["pendingLocation"] | undefined {
  if (!isRecord(value) || (value.city !== "Lagos" && value.city !== "Abuja")) return undefined;
  if (Object.keys(value).some((key) => key !== "city" && key !== "neighbourhood")) return undefined;
  if (value.neighbourhood === undefined) return { city: value.city };
  const known = typeof value.neighbourhood === "string" && SEARCH_AREAS.some((area) => area.city === value.city && area.neighbourhood === value.neighbourhood);
  return known ? { city: value.city, neighbourhood: value.neighbourhood as string } : undefined;
}

/**
 * Issue 04 (ADR 0106, 0093): the pending date show-back, closed. One or two ISO calendar dates; anything else is dropped (fail closed), so
 * no unconfirmed date can become a search.
 */
function parsePendingDate(value: unknown): PersistedAssistantContext["pendingDate"] | undefined {
  if (!isRecord(value) || Object.keys(value).some((key) => key !== "candidates" && key !== "checkIn")) return undefined;
  const candidates = value.candidates;
  if (!Array.isArray(candidates) || candidates.length < 1 || candidates.length > 2) return undefined;
  const isIsoDate = (entry: unknown): entry is string => typeof entry === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry) && !Number.isNaN(Date.parse(`${entry}T00:00:00Z`));
  if (!candidates.every(isIsoDate)) return undefined;
  // Issue 05b: a checkout show-back carries the check-in it was shown with; an invalid one drops the whole pending date (fail closed).
  if (value.checkIn === undefined) return { candidates: [...(candidates as string[])] };
  return isIsoDate(value.checkIn) ? { candidates: [...(candidates as string[])], checkIn: value.checkIn } : undefined;
}

export function isPersistentTimelineEntry(value: unknown): value is { readonly role: "assistant" | "user" | "receipt"; readonly text: string } {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (record.role === "assistant" || record.role === "user" || record.role === "receipt") && typeof record.text === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isDraftQuote(value: unknown): value is { readonly allInStayTotalKobo: number; readonly refundableSecurityDepositKobo: number; readonly amountDueNowKobo: number } {
  return isRecord(value)
    && typeof value.allInStayTotalKobo === "number"
    && typeof value.refundableSecurityDepositKobo === "number"
    && typeof value.amountDueNowKobo === "number";
}

function isUnitDetail(value: unknown): value is { readonly unitId: string; readonly artifactId: string } {
  return isRecord(value) && typeof value.unitId === "string" && typeof value.artifactId === "string";
}

/**
 * Issue 20 (ADR 0106 amended 8 Nov 2026; ADR 0093): a context with no area holds only the guest's own facts that need no area: a typed
 * check-in (isDemoDate false) with its checkout and nights, the stated length, party size and bedrooms. Any other field, or a check-in that
 * is not marked guest-typed, refuses the context (fail closed).
 */
function isPartialAssistantContext(value: Record<string, unknown>): boolean {
  const keys = Object.keys(value);
  // Issue 57: the closed open-question code rides on a partial context too, so a clarification that saves facts with no area keeps both.
  const ownKeys = ["checkIn", "isDemoDate", "checkOut", "nights", "partySize", "bedrooms", "statedStay", "openQuestion"];
  if (keys.length === 0 || keys.some((key) => !ownKeys.includes(key))) return false;
  const hasCheckIn = value.checkIn !== undefined;
  if (hasCheckIn !== (value.isDemoDate === false)) return false;
  return hasCheckIn || (value.checkOut === undefined && value.nights === undefined);
}

function parseAssistantContext(value: unknown): PersistedAssistantContext | null {
  if (!isRecord(value)) return null;
  // Issue 20: an absent area is a partial context (checked below); a present one must be a closed area.
  const area = value.city === "Lagos" || value.city === "Abuja" ? value.city : undefined;
  if (value.city !== undefined && area === undefined) return null;
  const allowed = new Set(["city", "neighbourhood", "checkIn", "isDemoDate", "checkOut", "nights", "partySize", "bedrooms", "maxBudgetKobo", "maxBudgetPer", "requiredAmenities", "selectedUnitId", "pendingLocation", "pendingDate", "statedStay", "openQuestion"]);
  if (Object.keys(value).some((key) => !allowed.has(key))) return null;
  if (area === undefined && !isPartialAssistantContext(value)) return null;
  if (value.neighbourhood !== undefined && (typeof value.neighbourhood !== "string" || value.neighbourhood.length > 100)) return null;
  if (value.isDemoDate !== undefined && typeof value.isDemoDate !== "boolean") return null;
  for (const key of ["checkIn", "checkOut"] as const) {
    const candidate = value[key];
    if (candidate !== undefined && (typeof candidate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(candidate) || Number.isNaN(Date.parse(`${candidate}T00:00:00Z`)))) return null;
  }
  for (const key of ["nights", "partySize", "bedrooms", "maxBudgetKobo"] as const) {
    const candidate = value[key];
    if (candidate !== undefined && (typeof candidate !== "number" || !Number.isSafeInteger(candidate) || candidate < (key === "bedrooms" ? 0 : key === "maxBudgetKobo" ? 0 : 1))) return null;
  }
  if (value.requiredAmenities !== undefined && (!Array.isArray(value.requiredAmenities) || value.requiredAmenities.length > 16 || !value.requiredAmenities.every((entry) => typeof entry === "string" && /^[A-Za-z0-9_-]{1,48}$/.test(entry)))) return null;
  if (value.selectedUnitId !== undefined && (typeof value.selectedUnitId !== "string" || value.selectedUnitId.length < 1 || value.selectedUnitId.length > 128)) return null;
  // Issue 06: a legacy budget with no meaning restores as a stay total (the planner was its only writer, and it wrote stay totals).
  // A meaning that is present but not in the closed list drops the budget (fail closed); it is never guessed.
  const budgetPer: AssistantBudgetPer | undefined = value.maxBudgetPer === undefined
    ? "stay"
    : isAssistantBudgetPer(value.maxBudgetPer) ? value.maxBudgetPer : undefined;
  // Issue 19: a stated length that does not parse is not guessed (the context is refused, so no search runs on it).
  const statedStay = value.statedStay === undefined ? null : parseStatedStay(value.statedStay);
  if (value.statedStay !== undefined && statedStay === null) return null;
  const budget = typeof value.maxBudgetKobo === "number" && budgetPer !== undefined
    ? { maxBudgetKobo: value.maxBudgetKobo, maxBudgetPer: budgetPer }
    : {};
  return {
    ...(area === undefined ? {} : { city: area }),
    ...(typeof value.neighbourhood === "string" ? { neighbourhood: value.neighbourhood } : {}),
    ...(typeof value.checkIn === "string" ? { checkIn: value.checkIn } : {}),
    ...(typeof value.isDemoDate === "boolean" ? { isDemoDate: value.isDemoDate } : {}),
    ...(typeof value.checkOut === "string" ? { checkOut: value.checkOut } : {}),
    ...(typeof value.nights === "number" ? { nights: value.nights } : {}),
    ...(typeof value.partySize === "number" ? { partySize: value.partySize } : {}),
    ...(typeof value.bedrooms === "number" ? { bedrooms: value.bedrooms } : {}),
    ...budget,
    ...(Array.isArray(value.requiredAmenities) ? { requiredAmenities: [...value.requiredAmenities] as string[] } : {}),
    ...(typeof value.selectedUnitId === "string" ? { selectedUnitId: value.selectedUnitId } : {}),
    ...(statedStay === null ? {} : { statedStay }),
    ...(value.pendingLocation === undefined ? {} : (() => {
      const pendingLocation = parsePendingLocation(value.pendingLocation);
      return pendingLocation === undefined ? {} : { pendingLocation };
    })()),
    ...(value.pendingDate === undefined ? {} : (() => {
      const pendingDate = parsePendingDate(value.pendingDate);
      return pendingDate === undefined ? {} : { pendingDate };
    })()),
    // Issue 57: an unknown open-question code is dropped, never restored (fail closed).
    ...(isOpenQuestion(value.openQuestion) ? { openQuestion: value.openQuestion } : {}),
  };
}

function optionalField<T>(value: unknown, parse: (candidate: unknown) => T | null): { readonly valid: boolean; readonly value: T | null } {
  if (value === null) return { valid: true, value: null };
  // A missing key is not the same as an explicit null: an incomplete durable
  // projection fails closed rather than being reinterpreted.
  if (value === undefined) return { valid: false, value: null };
  const parsed = parse(value);
  return parsed === null ? { valid: false, value: null } : { valid: true, value: parsed };
}

function isDiscoveryArtifact(value: unknown): DiscoveryArtifactProjection | null {
  // SAFETY: this projection is only ever written from an authoritative
  // DiscoveryArtifact, and restoration re-derives domain state rather than
  // replaying a command, so a shallow object check is the intended boundary.
  return isRecord(value) ? value as unknown as DiscoveryArtifactProjection : null;
}

function asUnitDetail(value: unknown): { readonly unitId: string; readonly artifactId: string } | null {
  return isUnitDetail(value) ? value : null;
}

function asDraftQuote(value: unknown): { readonly allInStayTotalKobo: number; readonly refundableSecurityDepositKobo: number; readonly amountDueNowKobo: number } | null {
  return isDraftQuote(value) ? value : null;
}

/**
 * Validates an unknown decoded projection. Invalid or unsupported projections
 * fail closed (null) so a corrupt store can never start a workflow or replay a
 * command.
 */
/**
 * Issue 03b (ADR 0107 decision 11, ADR 0075): the persisted task list, closed. Ids and domains only. Both fields are present together
 * or neither; anything else returns null, which rejects the whole projection (fail closed). Undefined means a legacy blob.
 */
function parsePersistedTaskList(value: Record<string, unknown>): { readonly activeTaskId: string; readonly tasks: readonly PersistedAssistantTask[] } | null | undefined {
  if (value.tasks === undefined && value.activeTaskId === undefined) return undefined;
  if (value.tasks === undefined || value.activeTaskId === undefined) return null;
  const { activeTaskId, tasks } = value;
  if (typeof activeTaskId !== "string" || activeTaskId === "" || activeTaskId.length > 120) return null;
  if (!Array.isArray(tasks) || tasks.length < 1 || tasks.length > 32) return null;
  const parsed: PersistedAssistantTask[] = [];
  for (const entry of tasks) {
    if (!isRecord(entry)) return null;
    const keys = Object.keys(entry);
    if (keys.length !== 2 || !keys.includes("taskId") || !keys.includes("domain")) return null;
    if (typeof entry.taskId !== "string" || entry.taskId === "" || entry.taskId.length > 120) return null;
    if (typeof entry.domain !== "string" || entry.domain === "" || entry.domain.length > 120) return null;
    parsed.push({ taskId: entry.taskId, domain: entry.domain });
  }
  return { activeTaskId, tasks: Object.freeze(parsed) };
}

/**
 * Issue 03d (ADR 0075, ADR 0107 decision 11): the persisted lanes, closed by shape. Each entry holds an id, a domain and guest-visible
 * entries only. Undefined means a legacy blob. A malformed shape rejects the projection (fail closed, as for the task list). Whether
 * the ids name the persisted tasks is decided on restore, where only the lanes list is refused.
 */
function parsePersistedLanes(value: Record<string, unknown>): readonly PersistedLane[] | null | undefined {
  if (value.lanes === undefined) return undefined;
  if (!Array.isArray(value.lanes) || value.lanes.length > 32) return null;
  const parsed: PersistedLane[] = [];
  for (const entry of value.lanes) {
    if (!isRecord(entry)) return null;
    const keys = Object.keys(entry);
    if (keys.length !== 3 || !keys.includes("taskId") || !keys.includes("domain") || !keys.includes("timeline")) return null;
    if (typeof entry.taskId !== "string" || entry.taskId === "" || entry.taskId.length > 120) return null;
    if (typeof entry.domain !== "string" || entry.domain === "" || entry.domain.length > 120) return null;
    if (!Array.isArray(entry.timeline) || !entry.timeline.every(isPersistentTimelineEntry)) return null;
    parsed.push({
      taskId: entry.taskId,
      domain: entry.domain,
      timeline: Object.freeze(entry.timeline.map((item) => Object.freeze({ role: item.role, text: item.text }))),
    });
  }
  return Object.freeze(parsed);
}

/**
 * Issue 03e: the per-task lane row sequence, closed by shape. Keys are task ids (the bounds of the persisted task list: 32 tasks,
 * ids up to 120 characters) and values are non-negative safe integers. Undefined reads as no counters; a malformed value rejects the
 * projection (fail closed).
 */
function parseLaneEventSeq(value: unknown): Readonly<Record<string, number>> | null | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > 32) return null;
  const counters: Record<string, number> = {};
  for (const [taskId, seq] of entries) {
    if (taskId === "" || taskId.length > 120) return null;
    if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 0) return null;
    counters[taskId] = seq;
  }
  return Object.freeze(counters);
}

export function parseGuestProjection(value: unknown): GuestPersistentProjection | null {
  if (!isRecord(value) || value.version !== 1) return null;
  if (!Array.isArray(value.timeline) || !value.timeline.every(isPersistentTimelineEntry)) return null;
  if (typeof value.discoverySurfaceId !== "string") return null;
  if (typeof value.discoveryRevision !== "number" || !Number.isInteger(value.discoveryRevision) || value.discoveryRevision < 0) return null;
  const nullableString = (candidate: unknown): candidate is string | null => candidate === null || typeof candidate === "string";
  if (!nullableString(value.draftId) || !nullableString(value.requestId) || !nullableString(value.offerId)) return null;
  if (!nullableString(value.activeStage) || !nullableString(value.activeSurfaceId)) return null;
  const discoveryArtifactId = value.discoveryArtifactId === undefined ? null : value.discoveryArtifactId;
  if (!nullableString(discoveryArtifactId) || discoveryArtifactId?.trim() === "" || (discoveryArtifactId?.length ?? 0) > 200) return null;
  const discoveryContext = parseDiscoverySearchContext(value.discoveryContext);
  if (value.discoveryContext !== undefined && value.discoveryContext !== null && discoveryContext === null) return null;
  const artifact = optionalField(value.discoveryArtifact, isDiscoveryArtifact);
  if (!artifact.valid) return null;
  const unitDetail = optionalField(value.unitDetail, asUnitDetail);
  if (!unitDetail.valid) return null;
  const draftQuote = optionalField(value.draftQuote, asDraftQuote);
  if (!draftQuote.valid) return null;
  // Projections stored before issue 03a have no history; that is an empty one.
  if (value.searchHistory !== undefined && !Array.isArray(value.searchHistory)) return null;
  const parsedHistory = ((value.searchHistory ?? []) as readonly unknown[]).map(parseDiscoverySearchContext);
  if (parsedHistory.some((entry) => entry === null)) return null;
  const assistantContextResult = optionalField(value.assistantContext ?? null, parseAssistantContext);
  if (!assistantContextResult.valid) return null;
  // Missing in projections written before this field existed; a present but malformed value fails closed.
  if (value.activeContact !== undefined && value.activeContact !== null && parseActiveContact(value.activeContact) === null) return null;
  const activeContact = value.activeContact === undefined || value.activeContact === null ? null : parseActiveContact(value.activeContact);
  // An invalid pending action is read as null: it is not restored, and the rest of the thread still is (issue 03 follow-up).
  // A missing field reads as null too, as in projections written before these fields existed.
  const pendingAction = parsePersistedPendingAction(value.pendingAction ?? null);
  const pendingActionSurfaceId = typeof value.pendingActionSurfaceId === "string" && value.pendingActionSurfaceId.length <= 300 ? value.pendingActionSurfaceId : null;
  const replacedPendingAction = parsePersistedReplacedProposal(value.replacedPendingAction ?? null);
  const persistedTasks = parsePersistedTaskList(value);
  if (persistedTasks === null) return null;
  const persistedLanes = parsePersistedLanes(value);
  if (persistedLanes === null) return null;
  const laneEventSeq = parseLaneEventSeq(value.laneEventSeq);
  if (laneEventSeq === null) return null;
  return Object.freeze({
    ...(persistedTasks === undefined ? {} : persistedTasks),
    ...(persistedLanes === undefined ? {} : { lanes: persistedLanes }),
    ...(laneEventSeq === undefined ? {} : { laneEventSeq }),
    activeContact,
    pendingAction,
    pendingActionSurfaceId,
    replacedPendingAction,
    pendingDraftReplacement: parsePendingDraftReplacement(value.pendingDraftReplacement ?? null),
    version: 1,
    timeline: Object.freeze(value.timeline.map((entry) => Object.freeze({ role: entry.role, text: entry.text }))),
    discoveryContext,
    discoveryArtifact: artifact.value === null ? null : structuredClone(artifact.value),
    discoveryArtifactId,
    discoverySurfaceId: value.discoverySurfaceId,
    discoveryRevision: value.discoveryRevision,
    unitDetail: unitDetail.value === null ? null : Object.freeze({ ...unitDetail.value }),
    draftId: value.draftId,
    draftQuote: draftQuote.value === null ? null : Object.freeze({ ...draftQuote.value }),
    requestId: value.requestId,
    offerId: value.offerId,
    activeStage: value.activeStage,
    activeSurfaceId: value.activeSurfaceId,
    ...(value.askSubject === undefined ? {} : { askSubject: parsePersistedAskSubject(value.askSubject) }),
    searchHistory: Object.freeze(parsedHistory.filter((entry): entry is DiscoverySearchContext => entry !== null)),
    assistantContext: assistantContextResult.value,
  });
}
