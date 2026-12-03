import type { A2UIServerMessage } from "@cylayo/weaver-core";
import type { LocalGuestEnvironment } from "../fixture.js";
import type {
  AssistantConversationStep,
  AssistantModelClient,
  AssistantModelRequest,
  AssistantToolCall,
  AssistantToolResult,
  AssistantModelResponse,
} from "./assistant-model.js";
import { ModelRequestGuardError } from "./assistant-model.js";
import type { ModePresentation } from "./assistant-platform.js";
import type { GuestAccountPreferences } from "../../../../packages/platform-core/src/accounts/preferences.js";
import { AssistantTurnRun, type AssistantTurnRecord } from "./assistant-turn-record.js";
import { findToolArgumentViolation, toolArgumentFailureMessage } from "./assistant-tool-arguments.js";
import {
  AssistantPackRegistry,
  composeSystemInstruction,
  MAX_ASSISTANT_TOOL_ROUNDS,
  PLATFORM_TASK_TOOLS,
  PLATFORM_TASK_TOOL_NAMES,
  TASK_START_EVENT,
  TASK_SWITCH_EVENT,
  toolsForValidatedIntents,
  toolNamesForValidatedIntents,
  pendingProposalAuthorised,
  packAtRisk,
  renderPackSurface,
  scopeContextFor,
  type AssistantClarificationKind,
  type AssistantDomainPack,
  type AssistantTaskSummary,
  type AssistantToolContext,
  type AssistantReplyPlan,
  type AssistantReplyPlanKind,
} from "./assistant-platform.js";
import { validatedCheckOutForNights } from "./shortlet-assistant-pack.js";
import { AssistantDateProvenanceError, AssistantDateValidationError, AssistantGuestRefusalError, AssistantStayDetailsError, containsGuestDate, currentTurnDateRoles } from "./date-tokens.js";
import { PLANNER_REQUEST_TIMEOUT_MS, SERVER_TURN_MAX_MS } from "../turn-budget.js";
import { ModelScopeClassifier, ScopeClassificationError, assessScopeSafely, scopedMixedInput, type ScopeClassifier, type ScopeAssessment, type ConciergeIntent } from "./scope-classifier.js";
import { RetryingScopeClassifier, ScopeClassifierRetryError, SCOPE_TOTAL_BUDGET_MS, type ScopeClassifierRetryEvent, type ScopeClassifierRetryResult } from "./scope-classifier-retry.js";
import { ASSISTANT_CONTROL_COPY } from "./control-copy.js";
import { MODE_SWITCH_TIERS_ENABLED, modeSwitchTier } from "./mode-switch-tier.js";
import { isProviderUnavailable } from "./fallback-model-client.js";
import { searchAreaFor, type GuestQuickReply } from "../concierge.js";
import {
  cloneTaskState,
  createInitialTaskState,
  type AssistantTask,
  type AssistantTaskState,
  type AssistantThreadState,
  type AssistantTurnSurface,
  replacePendingProposal,
  type AssistantStayReference,
  isAssistantBudgetPer,
  isOpenQuestion,
  type AssistantBudgetPer,
  type OpenQuestion,
} from "./assistant-state.js";
import { TurnTransaction, syncActiveTask } from "./assistant-turn-transaction.js";
import {
  beginThreadRun,
  cancelThreadRun,
  supersedeReadOnlyRun,
  threadRunActive,
  THREAD_BUSY_CODE,
  THREAD_BUSY_MESSAGE,
  TURN_CANCELLED_CODE,
  TURN_CANCELLED_MESSAGE,
  type BeginThreadRunOptions,
} from "./assistant-thread-lock.js";
import type { AssistantControlOutcome, AssistantToolEffectCode } from "./assistant-platform.js";
import {
  AssistantStaleProposalError,
  PENDING_ACTION_STAGE,
  type AssistantStageHandler,
  type PendingActionOutcome,
  type StageProjection,
  type StageToolExecution,
  type StageTurnContext,
} from "./assistant-stage-handler.js";

import {
  isExplicitConfirmation,
  isExplicitCancellation,
  isTextConfirmable,
  type PendingAssistantAction,
} from "./pending-actions.js";
import {
  ASSISTANT_CONFIRM_ACTION_EVENT,
  ASSISTANT_CANCEL_ACTION_EVENT,
  pendingActionSurfaceId,
} from "./pending-action-a2ui.js";
import { maskEmailAddresses, redactSensitiveData } from "../../../../packages/platform-core/src/redaction.js";
import { MAX_GROUNDED_REPLY_CHARS, type GroundedReplyRejectionReason } from "./grounded-reply-guard.js";

export { ASSISTANT_CONTROL_OUTCOMES, type AssistantControlOutcome, type AssistantToolEffectCode } from "./assistant-platform.js";

/**
 * Why a planner turn stopped (issue 02). Present on a turn that reached the planner loop; scope redirects and
 * deterministic confirmations never reach it and carry no stop reason.
 * - `reply`: the model answered without tool calls.
 * - `round_limit`: the round cap was reached and the summary call made the reply.
 * - `turn_deadline`: the whole-turn deadline was reached before the turn's next model call.
 * - `tool_denial`: a planner date or stay detail the guest did not give was rejected; the turn returns a dated
 *   clarification (ok: true) and commits no task state. Not a failure: the guest is asked for the detail.
 *   It also covers a refused task (issue 04 follow-up): a turn on a task whose pack is not registered, or whose active task id
 *   matches no task. That turn returns the task-list copy (ok: true), calls no planner, runs no pack rule and commits nothing.
 *   It refuses before the planner loop, so it carries no stop reason.
 * - `error`: a failure path (the failure class stays on the diagnostics).
 *
 * `turn_stop` diagnostics follow the same list. `succeeded` is true for `reply`, `round_limit` and `tool_denial`, and
 * false for `turn_deadline` and `error`.
 *
 * `rejected_plan_fallback` (controlOutcome) is not a stop reason. It marks a turn that returned the projected-operation
 * fallback, and the stop reason records how the loop ended:
 * - a reply with a rejected plan (legacy prose or invalid references) is `reply`, succeeded;
 * - a rejected planner date or stay detail after a successful operation with a surface is `tool_denial`, succeeded, with
 *   controlOutcome `rejected_plan_fallback` and the operation's surfaces returned (the fallback runs before the
 *   clarification branch; see the test "a rejected date after a successful operation...");
 * - a failure or the turn deadline after a successful operation with a surface is `error` or `turn_deadline`, not succeeded.
 *
 * `turn_stop` covers planner turns only. Scope redirects, unavailable scope, cross-domain routing and deterministic
 * confirmations exit before the planner loop and emit none.
 */
export type AssistantStopReason = "reply" | "round_limit" | "turn_deadline" | "tool_denial" | "cancelled" | "error";

export type AssistantProgressEvent =
  | { readonly type: "turn.started"; readonly turnId: string }
  | { readonly type: "tool.started"; readonly turnId: string; readonly tool: string; readonly label: string };

export interface AssistantTurnOutput {
  readonly ok: boolean;
  readonly code?: string;
  readonly message?: string;
  readonly messages?: readonly string[];
  readonly surfaces?: readonly AssistantTurnSurface[];
  readonly tasks?: readonly AssistantTaskRailEntry[];
  readonly modelHandled?: boolean;
  readonly providerUnavailable?: boolean;
  readonly discardUserInput?: boolean;
  readonly controlOutcome?: AssistantControlOutcome;
  readonly stopReason?: AssistantStopReason;
  /** Issue 10: one-tap replies for a clarification (never on scope, support or redirect replies). */
  readonly quickReplies?: readonly GuestQuickReply[];
  readonly modeChange?: { readonly from: string; readonly to: string; readonly reason: "suggested"; readonly undoable: false };
}

/** A task's entry in the shell rail, derived from the active pack's `taskSummary`. */
export interface AssistantTaskRailEntry {
  readonly taskId: string;
  readonly domain: string;
  readonly domainLabel: string;
  readonly status: string;
  readonly tone?: AssistantTaskSummary["tone"];
  readonly active: boolean;
  readonly badge?: number;
  /** Issue 03g (ADR 0074): true on the active task while an open proposal would be replaced by a mode switch. */
  readonly proposalOpen?: true;
}

/** A registered vertical offered by a starter card, and as a mode choice (issue 03g). */
export interface AssistantVertical {
  readonly domain: string;
  readonly label: string;
  readonly description?: string;
  /** Issue 03g (ADR 0107 decision 9): the pack's presentation when it declares one. The client validates it again. */
  readonly presentation?: ModePresentation;
}

/** Issue 03g (ADR 0074): an open proposal is an unexecuted pending action on the thread's task state. */
function hasOpenProposal(thread: AssistantThreadState): boolean {
  const action = thread.taskState.pendingAction;
  return action !== null && action !== undefined && !action.executed;
}

export type AssistantDiagnosticStage =
  | "provider_request"
  | "provider_response"
  | "application_operation"
  | "projection"
  | "a2ui"
  | "weaver"
  | "tool_execution"
  | "function_result_round_trip"
  /** Issue 02: one closed event per planner turn that reached the planner loop, carrying its stop reason. */
  | "turn_stop";

export type AssistantFailureClass =
  | "PROVIDER_TRANSPORT_FAILURE"
  | "MODEL_SELECTION_FAILURE"
  | "INVALID_TOOL_FOR_STATE"
  | "APPLICATION_OPERATION_FAILURE"
  | "PROJECTION_FAILURE"
  | "A2UI_FAILURE"
  | "WEAVER_FAILURE"
  /** ADR 0106: a local product quota refusal, reported as a control outcome and never as a model or provider fault. */
  | "QUOTA_REFUSED";


export interface AssistantDiagnosticEvent {
  readonly stage: AssistantDiagnosticStage;
  readonly round: number;
  readonly succeeded: boolean;
  readonly toolName?: string;
  readonly resultCount?: number;
  readonly errorClass?: string;
  readonly providerStatusCode?: number;
  readonly providerErrorCode?: string;
  readonly failureClass?: AssistantFailureClass;
  readonly outcome?: AssistantControlOutcome;
  readonly effectCode?: AssistantToolEffectCode;
  readonly scopeFailureReason?: import("./scope-classifier.js").ScopeFailureReason;
  /** ADR 0106 amendment: classifier attempts that started for this stage (1 or 2). Closed count only. */
  readonly classifierAttempts?: 1 | 2;
  /** ADR 0106 amendment: the closed code of the first classifier attempt when it failed validation. Never classifier text. */
  readonly firstAttemptScopeFailureReason?: import("./scope-classifier.js").ScopeFailureReason;
  /** ADR 0106 amendment: how the retry stage ended. Present only when a first attempt failed validation. */
  readonly classifierRetryResult?: ScopeClassifierRetryResult;
  /** ADR 0106 amendment, metadata only: the closed finish reason of the failed classifier response, recorded beside its code. Never changes acceptance or retry. */
  readonly finishReason?: import("./assistant-model.js").AssistantFinishReason;
  /** Metadata only: the closed finish reason of the first failed classifier attempt when a retry stage ran. */
  readonly firstAttemptFinishReason?: import("./assistant-model.js").AssistantFinishReason;
  /** ADR 0075 / 0106: a fixed rejection code for a reply plan; the rejected text is never recorded. */
  readonly replyPlanRejectionReason?: ReplyPlanRejectionReason;
  /** ADR 0075 / 0106 (1 Dec 2026): a fixed rejection code when `plan.reply` fails grounded verification; raw prose is never recorded. */
  readonly groundedReplyRejectionReason?: GroundedReplyRejectionReason;
  /** Issue 02: the closed stop reason, on the `turn_stop` event. */
  readonly stopReason?: AssistantStopReason;
}

export type ReplyPlanRejectionReason = "empty_text" | "unexpected_tool_calls" | "not_json" | "not_object" | "invalid_shape"
  | "unknown_kind" | "invalid_references" | "reference_not_in_results" | "unapplied_answer";

/**
 * Issue 63 (ADR 0106 amendment of 16 Nov 2026): the open questions whose answer only lands through a tool (a search with the new fact,
 * or opening the picked result). On a turn that answers one, a `show_results` or `show_details` plan with no successful tool result
 * this turn claims an effect that never happened. Confirmations (`date_confirm`, `location_confirm`) are settled by the server from the
 * guest's reply, so they are not listed.
 */
const ANSWER_NEEDS_TOOL: ReadonlySet<string> = new Set(["where", "party_size", "check_in", "nights", "stay_length", "pick_result"]);
const OPEN_QUESTION_SEARCH_CODES: ReadonlySet<string> = new Set(["where", "party_size", "check_in", "nights", "stay_length", "date_confirm", "location_confirm"]);

export const DEFAULT_RESTORED_USER_TURNS = 6;

export interface AssistantRuntimeOptions {
  readonly onDiagnostic?: (event: AssistantDiagnosticEvent) => void;
  /** Additional domain packs to register (used by hosts that host more than one domain). */
  readonly additionalPacks?: readonly AssistantDomainPack[];
  /** Maximum tokens for a final reply plan; engineering bound configured by the host. */
  readonly maxReplyOutputTokens?: number;
  readonly maxPlanningOutputTokens?: number;
  readonly scopeClassifier?: ScopeClassifier;
  readonly scopeTimeoutMs?: number;
  readonly scopeReasoningEffort?: "none" | "provider_default";
  readonly maxInputCharacters?: number;
  /** Engineering bounds on retained model context; packs supply the canonical state summary. */
  readonly maxHistorySteps?: number;
  readonly maxHistoryCharacters?: number;
  /** Maximum projected result/reference items retained in model context. */
  readonly maxContextItems?: number;
  /** ADR 0106 amendment (1 Dec 2026): maximum redacted user turns hydrated on cold restore. */
  readonly maxRestoredUserTurns?: number;
  /** Timeout for one planner request and for the post-cap summary call (issue 02, engineering setting). */
  readonly modelCallTimeoutMs?: number;
  /** Whole-turn limit, measured from the start of the turn on the environment clock (issue 02, ADR 0079). */
  readonly turnDeadlineMs?: number;
  /** The packs the host composes (ADR 0099 section 6). The first is the default active pack. The runtime constructs none. */
  readonly packs?: readonly AssistantDomainPack[];
  /** Issue 05: one allow-listed record per chat turn, written by the host. A failing sink never changes the turn. */
  readonly onTurnRecord?: (record: AssistantTurnRecord) => void;
  /** Issue 05: the configured primary model id, written as `gen_ai.request.model`. The host supplies it. */
  readonly modelName?: string;
  /**
   * ADR 0077 / O6 (issue 03f): the tier-C suggestion copy, single-sourced in `guest-content.ts` and injected by the composition root.
   * The runtime is domain-neutral (03a seam) and never imports the guest-content module; without the copy, tier C fails closed to the
   * scope redirect and no mode-change diagnostic is recorded.
   */
  readonly modeSuggestion?: { readonly message: (label: string) => string; readonly chip: (label: string) => string };
  /** Closed guest-facing label resolver for `tool.started` progress events (ADR 0075/0099). */
  readonly toolProgressLabel?: (toolName: string) => string;
}

/** ADR 0106: the references the shell owns for the guest's thread (the draft, request, offer, reservation and contract it holds). */
export interface AssistantShellReferences {
  readonly currentDraftId?: string;
  readonly currentBookingRequestId?: string;
  readonly currentOfferId?: string;
  readonly currentReservationId?: string;
  readonly currentContractId?: string;
}

const SHELL_REFERENCE_KEYS = ["currentDraftId", "currentBookingRequestId", "currentOfferId", "currentReservationId", "currentContractId"] as const;

export interface AssistantShortletRestoreInput {
  readonly principalId: string;
  readonly tenantId: string;
  readonly taskState: AssistantTaskState;
  readonly canonicalUserFacts: readonly string[];
  /**
   * Issue 03 follow-up (ADR 0106): the pending confirmation's surface id the guest holds, restored with the pending action so
   * its button events stay authorised under the same id. Ignored unless it names the restored action.
   */
  readonly pendingActionSurfaceId?: string;
  /** ADR 0106: the shell's rebuilt discovery artifact, keyed to the id the guest's card holds. */
  readonly discoveryArtifact?: { readonly id: string };
  /** Issue 03b (ADR 0106, ADR 0107 decision 11): the persisted task list and its active id. Absent in legacy projections (one stays task). */
  readonly tasks?: readonly PersistedAssistantTask[];
  readonly activeTaskId?: string;
  /** ADR 0106 amendment (1 Dec 2026): bounded recent redacted user turns from the active lane. */
  readonly recentUserTurns?: readonly string[];
}

interface AssistantEventContext {
  readonly actionId?: unknown;
  readonly threadId?: unknown;
  readonly surfaceId?: unknown;
  readonly taskId?: unknown;
  readonly domain?: unknown;
  readonly proposalId?: unknown;
  readonly expectedVersion?: unknown;
  readonly cartVersion?: unknown;
  readonly confirmedTotalKobo?: unknown;
}

/** Issue 03b (ADR 0107 decision 11): a task's identity as a projection stores it. An id and a domain only (ADR 0075). */
export interface PersistedAssistantTask {
  readonly taskId: string;
  readonly domain: string;
}

/** Issue 03b: the closed reasons a persisted task list is refused on restore. No id or state is echoed. */
export type TaskRestoreRefusal = "INVALID_TASK_LIST" | "UNKNOWN_DOMAIN" | "UNPARSEABLE_STATE";

/** The stays pack's domain id, the only domain whose state the restore takes from the thread (ADR 0107). */
/** The stays domain id. Issue 03e: exported so the shell can name the stays lane's domain on a lane row. */
export const STAYS_DOMAIN = "shortlet";
/** The id the first task of a thread gets (a legacy projection restores this task). */
export const INITIAL_TASK_ID = "task-1";

export const DEFAULT_ASSISTANT_REPLY_MAX_OUTPUT_TOKENS = 128;
export const DEFAULT_ASSISTANT_PLANNING_MAX_OUTPUT_TOKENS = 1024;
export const DEFAULT_ASSISTANT_HISTORY_MAX_STEPS = 32;
export const DEFAULT_ASSISTANT_HISTORY_MAX_CHARACTERS = 24_000;
export const DEFAULT_ASSISTANT_CONTEXT_MAX_ITEMS = 8;
const MAX_ASSISTANT_HISTORY_STEPS = 512;
const MAX_ASSISTANT_HISTORY_CHARACTERS = 262_144;
const MAX_ASSISTANT_CONTEXT_ITEMS = 128;
const MAX_ASSISTANT_REPLY_OUTPUT_TOKENS = 4096;
/** Issue 02: the planner request timeout the runtime has always used (turn-budget.ts). Bounds one provider request. */
export const DEFAULT_ASSISTANT_MODEL_CALL_TIMEOUT_MS = PLANNER_REQUEST_TIMEOUT_MS;
/**
 * Whole-turn limit, applied to one planner turn: the scope stage, every planner request and the summary call, measured
 * from the start of the turn. Owner decision (issue 02 Comments): it equals the server turn budget `SERVER_TURN_MAX_MS`
 * (turn-budget.ts, 168 s), the longest a server turn can run under ADR 0106, rather than a separate literal. It is not
 * `DEFAULT_MODEL_REQUEST_DEADLINE_MS` in model-quota-guard.ts, which bounds one provider request.
 */
export const DEFAULT_ASSISTANT_TURN_DEADLINE_MS = SERVER_TURN_MAX_MS;
/** Accepted range for both runtime limits, the same engineering bounds as the model quota guard's request deadline. */
const MIN_ASSISTANT_RUNTIME_LIMIT_MS = 1_000;
/** Issue 06: the closed copy for a confirmation that threw (not a stale proposal). The proposal is already dropped; the guest may ask again. */
const PENDING_ACTION_UNAVAILABLE_MESSAGE = "That action could not be completed. Ask me again if you still want this stay.";
/**
 * Issue 06 (engineering setting): the time the runtime waits past a model call's own timeout before it stops waiting for the
 * call. The provider adapter aborts at that timeout; the grace lets an abort that is honoured arrive first. A call that ignores
 * its abort is abandoned here, so the turn ends (`turn_deadline`) and the thread lock is released.
 */
export const MODEL_CALL_OUTER_GRACE_MS = 500;
const MAX_ASSISTANT_RUNTIME_LIMIT_MS = 300_000;

/** Thrown before a model call that would start after the turn deadline. Caught by `handleTurn` only. */
class AssistantTurnDeadlineError extends Error {
  constructor() {
    super("turn_deadline");
    this.name = "AssistantTurnDeadlineError";
  }
}

/** Thrown when a turn's AbortSignal is aborted by guest cancellation. */
class AssistantTurnCancelledError extends Error {
  constructor() {
    super("cancelled");
    this.name = "AssistantTurnCancelledError";
  }
}
/** ADR 0106: references name tools whose results this turn produced. The parser stays the authority; the enum only narrows the provider output. */
function replyPlanSchema(referenceNames: readonly string[]): Record<string, unknown> {
  const names = [...new Set(referenceNames)];
  return {
    type: "object",
    properties: {
      kind: { type: "string", enum: ["show_results", "show_details", "compare", "explain_price", "show_status", "propose_action", "clarify_stay", "redirect", "support_guidance"] },
      // With no successful tool result yet, no name is valid; the parser then rejects any non-empty list.
      references: { type: "array", items: names.length > 0 ? { type: "string", enum: names } : { type: "string" } },
      reply: { type: "string", maxLength: MAX_GROUNDED_REPLY_CHARS },
    },
    required: ["kind", "references"],
    additionalProperties: false,
  };
}

function successfulToolNames(results: readonly AssistantToolResult[]): string[] {
  return results.filter((result) => !result.isError).map((result) => result.name);
}

/** Returns the validated plan, or the closed code for the first rule the reply failed. `results` must be every successful result of the turn. */
function parseReplyPlan(response: AssistantModelResponse, results: readonly AssistantToolResult[]): AssistantReplyPlan | ReplyPlanRejectionReason {
  if (response.toolCalls?.length) return "unexpected_tool_calls";
  if (!response.text) return "empty_text";
  let value: unknown;
  try { value = JSON.parse(response.text); } catch { return "not_json"; }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return "not_object";
  const record = value as Record<string, unknown>;
  const kinds: readonly AssistantReplyPlanKind[] = ["show_results", "show_details", "compare", "explain_price", "show_status", "propose_action", "clarify_stay", "redirect", "support_guidance"];
  const keys = Object.keys(record);
  const hasReplyKey = Object.prototype.hasOwnProperty.call(record, "reply");
  if (keys.length !== 2 && !(keys.length === 3 && hasReplyKey)) return "invalid_shape";
  if (hasReplyKey && (typeof record.reply !== "string" || record.reply.trim().length === 0)) return "invalid_shape";
  if (typeof record.kind !== "string" || !kinds.includes(record.kind as AssistantReplyPlanKind)) return "unknown_kind";
  if (!Array.isArray(record.references) || !record.references.every((item) => typeof item === "string")) return "invalid_references";
  const allowed = new Set(results.filter((result) => !result.isError).map((result) => result.name));
  if (record.references.some((reference) => !allowed.has(reference))) return "reference_not_in_results";
  return {
    kind: record.kind as AssistantReplyPlanKind,
    references: record.references as string[],
    ...(typeof record.reply === "string" ? { reply: record.reply } : {}),
  };
}
/** Runs the stage handlers in order; the first handler that claims the execution answers for it. */
function projectWithHandlers(handlers: readonly AssistantStageHandler[], input: StageToolExecution, turn: StageTurnContext): StageProjection | undefined {
  for (const handler of handlers) {
    const projection = handler.project?.(input, turn);
    if (projection) return projection;
  }
  return undefined;
}

/** True for a promise or other thenable a sink returned, so its rejection can be handled (issue 05 review). */
function isThenable(value: unknown): value is { then(onFulfilled: undefined, onRejected: (reason: unknown) => void): unknown } {
  return typeof value === "object" && value !== null && typeof (value as { then?: unknown }).then === "function";
}

export class AssistantRuntime {
  readonly #environment: LocalGuestEnvironment;
  readonly #modelClient: AssistantModelClient;
  readonly #onDiagnostic?: (event: AssistantDiagnosticEvent) => void;
  readonly #onTurnRecord?: (record: AssistantTurnRecord) => void;
  readonly #modelName?: string;
  /** ADR 0077 / O6 (issue 03f): host-injected tier-C suggestion copy; absent means tier C fails closed (03a seam). */
  readonly #modeSuggestionCopy: AssistantRuntimeOptions["modeSuggestion"];
  readonly #toolProgressLabel: (toolName: string) => string;
  #turnRecordDrops = 0;
  /** Issue 06: mutating runs in progress on this runtime (turns and shell runs). The host never evicts a runtime with one. */
  #runsInFlight = 0;
  readonly #maxReplyOutputTokens: number;
  readonly #maxPlanningOutputTokens: number;
  readonly #scopeClassifier: ScopeClassifier;
  readonly #scopeTimeoutMs: number;
  /** The classifier stage's outer race: the per-attempt cap for an injected classifier, the 8 s total for the default retrying path. */
  readonly #scopeOuterTimeoutMs: number;
  readonly #maxInputCharacters: number;
  readonly #maxHistorySteps: number;
  readonly #maxHistoryCharacters: number;
  readonly #maxContextItems: number;
  readonly #maxRestoredUserTurns: number;
  readonly #modelCallTimeoutMs: number;
  readonly #turnDeadlineMs: number;
  readonly #threads = new Map<string, AssistantThreadState>();
  /** Issue 14: threads whose expired pending action was cleared on a refused turn, until the shell takes the signal. */
  readonly #expiredPendingClears = new Set<string>();
  readonly #packs = new AssistantPackRegistry();

  constructor(environment: LocalGuestEnvironment, modelClient: AssistantModelClient, options: AssistantRuntimeOptions = {}) {
    this.#environment = environment;
    this.#modelClient = modelClient;
    this.#onDiagnostic = options.onDiagnostic;
    this.#onTurnRecord = options.onTurnRecord;
    this.#modeSuggestionCopy = options.modeSuggestion;
    this.#toolProgressLabel = options.toolProgressLabel ?? (() => "Working on your request…");
    if (options.modelName !== undefined && options.modelName.trim() !== "") this.#modelName = options.modelName.trim();
    const maxReplyOutputTokens = options.maxReplyOutputTokens ?? DEFAULT_ASSISTANT_REPLY_MAX_OUTPUT_TOKENS;
    if (!Number.isSafeInteger(maxReplyOutputTokens) || maxReplyOutputTokens < 1 || maxReplyOutputTokens > MAX_ASSISTANT_REPLY_OUTPUT_TOKENS) {
      throw new Error(`maxReplyOutputTokens must be an integer between 1 and ${MAX_ASSISTANT_REPLY_OUTPUT_TOKENS}`);
    }
    this.#maxReplyOutputTokens = maxReplyOutputTokens;
    const planningLimit = options.maxPlanningOutputTokens ?? DEFAULT_ASSISTANT_PLANNING_MAX_OUTPUT_TOKENS;
    if (!Number.isSafeInteger(planningLimit) || planningLimit < 1 || planningLimit > MAX_ASSISTANT_REPLY_OUTPUT_TOKENS) throw new Error("maxPlanningOutputTokens is invalid");
    this.#maxPlanningOutputTokens = planningLimit;
    this.#scopeTimeoutMs = options.scopeTimeoutMs ?? 5000;
    this.#maxInputCharacters = options.maxInputCharacters ?? 8192;
    this.#maxHistorySteps = options.maxHistorySteps ?? DEFAULT_ASSISTANT_HISTORY_MAX_STEPS;
    this.#maxHistoryCharacters = options.maxHistoryCharacters ?? DEFAULT_ASSISTANT_HISTORY_MAX_CHARACTERS;
    this.#maxContextItems = options.maxContextItems ?? DEFAULT_ASSISTANT_CONTEXT_MAX_ITEMS;
    if (![this.#scopeTimeoutMs, this.#maxInputCharacters].every((value) => Number.isSafeInteger(value) && value > 0)
      || !Number.isSafeInteger(this.#maxHistorySteps) || this.#maxHistorySteps < 2 || this.#maxHistorySteps > MAX_ASSISTANT_HISTORY_STEPS
      || !Number.isSafeInteger(this.#maxHistoryCharacters) || this.#maxHistoryCharacters < 256 || this.#maxHistoryCharacters > MAX_ASSISTANT_HISTORY_CHARACTERS) throw new Error("Scope and history engineering limits are outside configured bounds");
    if (!Number.isSafeInteger(this.#maxContextItems) || this.#maxContextItems < 1 || this.#maxContextItems > MAX_ASSISTANT_CONTEXT_ITEMS) throw new Error("maxContextItems is outside configured bounds");
    const maxRestoredUserTurns = options.maxRestoredUserTurns ?? DEFAULT_RESTORED_USER_TURNS;
    if (!Number.isSafeInteger(maxRestoredUserTurns) || maxRestoredUserTurns < 0 || maxRestoredUserTurns > MAX_ASSISTANT_HISTORY_STEPS) {
      throw new Error(`maxRestoredUserTurns must be an integer between 0 and ${MAX_ASSISTANT_HISTORY_STEPS}`);
    }
    this.#maxRestoredUserTurns = maxRestoredUserTurns;
    this.#modelCallTimeoutMs = options.modelCallTimeoutMs ?? DEFAULT_ASSISTANT_MODEL_CALL_TIMEOUT_MS;
    this.#turnDeadlineMs = options.turnDeadlineMs ?? DEFAULT_ASSISTANT_TURN_DEADLINE_MS;
    const inRuntimeLimitRange = (value: number) => Number.isSafeInteger(value)
      && value >= MIN_ASSISTANT_RUNTIME_LIMIT_MS && value <= MAX_ASSISTANT_RUNTIME_LIMIT_MS;
    if (!inRuntimeLimitRange(this.#modelCallTimeoutMs) || !inRuntimeLimitRange(this.#turnDeadlineMs)) {
      throw new Error(`modelCallTimeoutMs and turnDeadlineMs must be integers between ${MIN_ASSISTANT_RUNTIME_LIMIT_MS} and ${MAX_ASSISTANT_RUNTIME_LIMIT_MS}`);
    }
    if (options.scopeReasoningEffort !== undefined && options.scopeReasoningEffort !== "none" && options.scopeReasoningEffort !== "provider_default") throw new Error("Invalid scope reasoning effort");
    // ADR 0106 amendment: the default path retries an eligible JSON-shape failure once with an identical request.
    // Injected classifiers keep their single attempt and the scope timeout as before.
    this.#scopeClassifier = options.scopeClassifier ?? new RetryingScopeClassifier({
      createAttempt: (timeoutMs) => new ModelScopeClassifier(modelClient, timeoutMs, undefined, options.scopeReasoningEffort),
      firstAttemptTimeoutMs: this.#scopeTimeoutMs,
      onAttempt: (event) => this.#recordClassifierRetry(event),
    });
    this.#scopeOuterTimeoutMs = options.scopeClassifier ? this.#scopeTimeoutMs : SCOPE_TOTAL_BUDGET_MS;
    const hostedPacks = [...(options.packs ?? []), ...(options.additionalPacks ?? [])];
    // ADR 0099 section 6: the host is the composition root. A runtime with no pack has nothing to run, so the host must supply one.
    if (hostedPacks.length === 0) throw new Error("The assistant runtime needs at least one domain pack from its host");
    for (const pack of hostedPacks) this.#packs.register(pack);
  }

  get #activePack(): AssistantDomainPack {
    return this.#packs.active;
  }

  #projectionForTool(name: string, result: Record<string, unknown>): Record<string, unknown> {
    for (const id of this.#packs.ids()) {
      const pack = this.#packs.packFor(id);
      if (pack?.toolNames.includes(name)) return pack.projectToolResult?.(name, result, { maxItems: this.#maxContextItems }) ?? {};
    }
    return {};
  }

  #sanitizeHistory(history: readonly AssistantConversationStep[]): AssistantConversationStep[] {
    const projected = history.map((step): AssistantConversationStep => {
      // Issue 03n (owner decision 2, ADR 0093): prior guest text in model history carries the masked email form.
      if (step.role === "user") return { role: "user", text: maskEmailAddresses(redactSensitiveData(step.text) as string) };
      if (step.role === "assistant") return { role: "assistant", text: "Server reply delivered." };
      if (step.role === "tool_calls") {
        const calls = step.calls.map((call) => ({ id: call.id, name: safeAssistantToolName(call.name, this.#packs), args: redactSensitiveData(call.args) as Record<string, unknown> }));
        const rawStep = step.rawStep === undefined ? undefined : this.#modelClient.projectProviderContinuation?.({ rawStep: step.rawStep }, calls);
        return { role: "tool_calls", calls, ...(rawStep === undefined ? {} : { rawStep }) };
      }
      return { role: "tool_results", results: step.results.map((result) => ({ callId: result.callId, name: safeAssistantToolName(result.name, this.#packs), result: this.#projectionForTool(result.name, result.result), ...(result.isError ? { isError: true } : {}) })) };
    });
    const safe: AssistantConversationStep[] = [];
    for (let index = 0; index < projected.length; index++) {
      const step = projected[index]!;
      if (step.role === "tool_results") continue;
      if (step.role !== "tool_calls") { safe.push(step); continue; }
      const resultStep = projected[index + 1];
      if (resultStep?.role !== "tool_results") continue;
      const results = resultStep.results.filter((result) => step.calls.some((call) => call.id === result.callId && call.name === result.name));
      const calls = step.calls.filter((call) => results.some((result) => result.callId === call.id && result.name === call.name));
      if (calls.length === 0 || results.length === 0) continue;
      const rawStep = step.rawStep === undefined ? undefined : this.#modelClient.projectProviderContinuation?.({ rawStep: step.rawStep }, calls);
      safe.push({ role: "tool_calls", calls, ...(rawStep === undefined ? {} : { rawStep }) }, { role: "tool_results", results });
      index++;
    }
    return safe;
  }

  #commitHistory(thread: AssistantThreadState, history: readonly AssistantConversationStep[], pack: AssistantDomainPack, state: AssistantTaskState): void {
    let retained: readonly AssistantConversationStep[];
    try {
      retained = this.#boundedHistory(this.#sanitizeHistory(history), pack, state);
    } catch {
      // Preserve committed domain state and a minimal server-owned summary when even bounded context cannot fit.
      retained = [{ role: "assistant", text: `Canonical task facts: ${JSON.stringify({ domain: pack.id })}` }];
    }
    thread.conversationHistory.length = 0;
    thread.conversationHistory.push(...retained);
  }

  #boundedHistory(history: readonly AssistantConversationStep[], pack: AssistantDomainPack, state: AssistantTaskState): readonly AssistantConversationStep[] {
    let retained = history.filter((step) => step.role !== "assistant");
    const facts = pack.projectStateSummary?.(state, { maxItems: this.#maxContextItems }) ?? { domain: pack.id };
    const summary: AssistantConversationStep = { role: "assistant", text: `Canonical task facts: ${JSON.stringify(redactSensitiveData(facts))}` };
    const currentUser = [...retained].reverse().find((step) => step.role === "user");
    const exceeds = () => retained.length + 1 > this.#maxHistorySteps || JSON.stringify([summary, ...retained]).length > this.#maxHistoryCharacters;
    while (exceeds()) {
      if (!retained.length || retained[0] === currentUser) throw new Error("The current input and canonical task facts exceed configured history bounds");
      const removed = retained.shift();
      if (removed?.role === "tool_calls" && retained[0]?.role === "tool_results") retained.shift();
      else if (retained[0]?.role === "tool_results") retained.shift();
      if (removed?.role === "user" && removed === currentUser) throw new Error("The current input and canonical task facts exceed configured history bounds");
    }
    return [summary, ...retained];
  }

  /**
   * Issue 03 (ADR 0099, ADR 0106): the pack's per-turn context line for a classifier or planner request. It travels as the request's
   * own `turnContext` field, so it is never part of the system instruction, the history, the persisted thread or date authority.
   */
  #turnContext(pack: AssistantDomainPack, savedPreferences?: GuestAccountPreferences | null): string | undefined {
    return pack.turnContext?.(this.#environment.clock(), savedPreferences === undefined ? undefined : { savedPreferences });
  }

  /** Issue 10: the one-tap replies the active pack gives a clarification on this thread, from its committed task state. */
  clarificationQuickReplies(threadId: string, kind: AssistantClarificationKind): readonly GuestQuickReply[] | undefined {
    const thread = this.#threads.get(threadId);
    if (!thread) return undefined;
    return this.#packForThread(threadId)?.clarificationQuickReplies?.(thread.taskState, kind);
  }

  /**
   * The pack of the thread's active task, or undefined when that task's domain is not registered here. No other pack answers for it
   * (issue 04 follow-up, fail closed): callers refuse.
   */
  #packForThread(threadId: string): AssistantDomainPack | undefined {
    const thread = this.#threads.get(threadId);
    const domain = thread ? thread.tasks.find((task) => task.taskId === thread.activeTaskId)?.domain : undefined;
    return domain ? this.#packs.packFor(domain) : undefined;
  }

  /**
   * ADR 0107 decision 2 (issue 03c): the presentation of the thread's active task's pack. Undefined when there is no active task,
   * when its domain is not registered (fail closed: no other pack answers), or when the pack declares none. The caller then uses
   * the composition root's default mode. The mode is derived here and never read from a request.
   */
  activePresentation(threadId: string): ModePresentation | undefined {
    return this.#packForThread(threadId)?.presentation;
  }

  /** ADR 0106/0107: reconstruct only the last, server-authored suggestion in the active lane, against the current registry.
   * A stored message grants no switching authority: the guest must still send the validated task event (ADR 0074). */
  restoredModeSuggestion(threadId: string, lastAssistantMessage: string | undefined): Pick<AssistantTurnOutput, "modeChange" | "quickReplies"> | undefined {
    const copy = this.#modeSuggestionCopy;
    if (copy === undefined || lastAssistantMessage === undefined || !this.#threads.has(threadId)) return undefined;
    const active = this.#packForThread(threadId);
    if (!active) return undefined;
    const matches = this.#packs.ids().filter((id) => id !== active.id).map((id) => this.#packs.packFor(id))
      .filter((pack): pack is AssistantDomainPack => pack !== undefined
        && lastAssistantMessage === copy.message(pack.presentation?.label ?? pack.label));
    // Copy alone is not a unique authority if two registered packs have the same label; fail closed rather than guess a target.
    if (matches.length !== 1) return undefined;
    const { modeChange, quickReplies } = this.#modeSuggestion(copy, threadId, active.id, matches[0]!);
    return { modeChange, quickReplies };
  }

  #modeSuggestion(copy: NonNullable<AssistantRuntimeOptions["modeSuggestion"]>, threadId: string, from: string,
    target: AssistantDomainPack): Required<Pick<AssistantTurnOutput, "modeChange" | "quickReplies">> {
    const existing = this.getThread(threadId).tasks.find((task) => task.domain === target.id);
    return {
      modeChange: { from, to: target.id, reason: "suggested", undoable: false },
      quickReplies: [{ label: copy.chip(target.presentation?.label ?? target.label), domain: target.id,
        ...(existing === undefined ? {} : { taskId: existing.taskId }) }],
    };
  }

  /** The active task's domain when no pack is registered for it, otherwise undefined. */
  #unregisteredActiveDomain(thread: AssistantThreadState): string | undefined {
    const task = thread.tasks.find((entry) => entry.taskId === thread.activeTaskId);
    // A dangling active task id (no task matches it) is refused the same way (closed, not a throw).
    if (!task) return thread.activeTaskId;
    return this.#packs.packFor(task.domain) ? undefined : task.domain;
  }

  #isPlatformTaskTool(name: string): boolean {
    return PLATFORM_TASK_TOOL_NAMES.includes(name);
  }

  /** Starts or switches conversation tasks: the previous task's state and workspace are saved and the target's restored. */
  #applyTaskTool(
    name: string,
    args: Record<string, unknown>,
    tasks: AssistantTask[],
    activeTaskId: string,
    currentState: AssistantTaskState,
    workspace: {
      activeSurfaces: Map<string, string>;
      supersededSurfaces: Set<string>;
      lastSurfaces: readonly AssistantTurnSurface[];
    },
  ): {
    state: AssistantTaskState;
    activeTaskId: string;
    workspace: {
      activeSurfaces: Map<string, string>;
      supersededSurfaces: Set<string>;
      lastSurfaces: readonly AssistantTurnSurface[];
    };
    result: Record<string, unknown>;
  } {
    const active = tasks.find((task) => task.taskId === activeTaskId);
    if (active) {
      active.state = currentState;
      active.activeSurfaces = workspace.activeSurfaces;
      active.supersededSurfaces = workspace.supersededSurfaces;
      active.lastSurfaces = workspace.lastSurfaces;
    }

    const restore = (target: AssistantTask): typeof workspace & { state: AssistantTaskState; activeTaskId: string } => {
      // Opening a task consumes its badge (the Guest is now looking at it).
      target.badge = 0;
      return {
        state: cloneTaskState(target.state),
        activeTaskId: target.taskId,
        activeSurfaces: new Map(target.activeSurfaces),
        supersededSurfaces: new Set(target.supersededSurfaces),
        lastSurfaces: target.lastSurfaces,
      };
    };

    if (name === "switch_task") {
      const targetId = typeof args.taskId === "string" ? args.taskId : "";
      const target = tasks.find((task) => task.taskId === targetId);
      if (!target) return { state: currentState, activeTaskId, workspace, result: { error: "UNKNOWN_TASK", message: "That task is not in this conversation." } };
      // Fail closed: a task whose pack is not registered cannot be opened.
      if (!this.#packs.packFor(target.domain)) return { state: currentState, activeTaskId, workspace, result: { error: "UNKNOWN_DOMAIN", message: "That domain is not registered." } };
      const restored = restore(target);
      return { state: restored.state, activeTaskId: restored.activeTaskId, workspace: restored, result: { switched: target.taskId, domain: target.domain } };
    }

    const domain = typeof args.domain === "string" ? args.domain : "";
    if (!this.#packs.packFor(domain)) {
      return { state: currentState, activeTaskId, workspace, result: { error: "UNKNOWN_DOMAIN", message: "That domain is not registered." } };
    }
    const existing = tasks.find((task) => task.domain === domain);
    if (existing) {
      const restored = restore(existing);
      return { state: restored.state, activeTaskId: restored.activeTaskId, workspace: restored, result: { started: domain, taskId: existing.taskId } };
    }
    const created: AssistantTask = {
      // ADR 0070/0099: task IDs cross domain storage boundaries (for example, Commerce Cart task_id).
      // Allocate a server-unique ID so separate guests and threads cannot share task-keyed state.
      taskId: `task-${crypto.randomUUID()}`,
      domain,
      state: createInitialTaskState(),
      conversationHistory: [],
      activeSurfaces: new Map(),
      supersededSurfaces: new Set(),
      lastSurfaces: [],
      badge: 0,
    };
    tasks.push(created);
    return {
      state: createInitialTaskState(),
      activeTaskId: created.taskId,
      workspace: { activeSurfaces: new Map(), supersededSurfaces: new Set(), lastSurfaces: [] },
      result: { started: domain, taskId: created.taskId },
    };
  }

  /**
   * ADR 0074 and the criteria strip: a discovery search that ran outside the planner (a chip edit or undo) replaces the
   * runtime's shortlist, so a later proposal refers to the stays the guest now sees. An open proposal whose stay, unit, dates
   * or party no longer match is removed, exactly as a planner search change removes it.
   */
  applyDiscoveryShortlist(threadId: string, shortlist: readonly AssistantStayReference[], artifact?: { readonly id: string }): boolean {
    if (!this.hasThread(threadId) || this.threadBusy(threadId)) return false;
    const thread = this.getThread(threadId);
    const state = thread.taskState;
    // The artifact the strip's results came from: the page rebuild reads it, so a stale one would show the old area's route.
    if (artifact) {
      thread.discoveryArtifactId = artifact.id;
      thread.discoveryArtifact = artifact;
    }
    state.shortlist = shortlist.map((stay) => ({ ...stay, amenities: [...stay.amenities] }));
    if (state.selectedStayRef && !shortlist.some((stay) => stay.stayRef === state.selectedStayRef)) state.selectedStayRef = undefined;
    // A proposal on a task whose pack is not registered is not authorised (fail closed).
    const pack = this.#packForThread(threadId);
    if (!(pack !== undefined && pendingProposalAuthorised(pack, state)) && replacePendingProposal(state, "search_changed")) {
      thread.activeSurfaces.delete(PENDING_ACTION_STAGE);
    }
    syncActiveTask(thread);
    return true;
  }

  get environment(): LocalGuestEnvironment {
    return this.#environment;
  }

  /**
   * Fixture-only. Refused while a run of this runtime is in flight: clearing threads under a run would drop the state that run
   * commits (issue 06).
   */
  reset(): void {
    if (this.#runsInFlight > 0) throw new Error("reset refused: a run is in flight on this runtime");
    this.#threads.clear();
  }

  /** Issue 06: true while a mutating run (a typed turn or a shell run) of this runtime is in progress. */
  hasRunInFlight(): boolean {
    return this.#runsInFlight > 0;
  }

  /**
   * Issue 06: a host's own mutating work on a thread (for example a payment initialisation that awaits a provider). Returns the
   * release, or undefined when a run is already in progress on the thread. Typed turns and events are refused while it is held.
   */
  beginShellRun(threadId: string, options: BeginThreadRunOptions = {}): (() => void) | undefined {
    const release = beginThreadRun(this.#environment.database, threadId, {
      ...options,
      principalId: options.principalId ?? this.#environment.guestPrincipal().id,
    });
    if (release === undefined) return undefined;
    this.#runsInFlight += 1;
    let done = false;
    return () => {
      if (done) return;
      done = true;
      this.#runsInFlight -= 1;
      release();
    };
  }

  /** Cancels an active turn on `threadId` (optionally scoped to `turnId`) for the current guest principal. */
  cancelTurn(threadId: string, turnId?: string): { readonly cancelled: boolean } {
    return cancelThreadRun(this.#environment.database, threadId, turnId, this.#environment.guestPrincipal().id);
  }

  /**
   * Issue 06 (ADR 0070): true while a mutating run on the thread is in progress. Read-only callers never use it to refuse;
   * the host uses it to leave an in-flight run's state alone (no restore) until that run has committed.
   */
  threadBusy(threadId: string): boolean {
    return threadRunActive(this.#environment.database, threadId);
  }

  /**
   * Issue 06 / ADR 0074: the open proposal's confirmation card, rebuilt from the thread the runtime holds, or undefined when no
   * open proposal is active. A cold restore re-keys the card's id (issue 03), so the same card is presented again and its
   * buttons stay authorised under the id the guest holds. Read-only: nothing is committed.
   */
  pendingActionSurfaceFor(threadId: string): AssistantTurnSurface | undefined {
    const thread = this.#threads.get(threadId);
    const action = thread?.taskState.pendingAction;
    if (!thread || !action || action.executed) return undefined;
    const surfaceId = thread.activeSurfaces.get(PENDING_ACTION_STAGE);
    if (surfaceId !== pendingActionSurfaceId(threadId, action.id)) return undefined;
    const pack = this.#packForThread(threadId);
    if (!pack) return undefined;
    return { surfaceId, a2uiMessages: renderPackSurface(pack, "pending_action", action, surfaceId) };
  }

  getThread(threadId: string): AssistantThreadState {
    let thread = this.#threads.get(threadId);
    if (!thread) {
      const initialTask: AssistantTask = {
        taskId: INITIAL_TASK_ID,
        domain: this.#activePack.id,
        state: createInitialTaskState(),
        conversationHistory: [],
        activeSurfaces: new Map(),
        supersededSurfaces: new Set(),
        lastSurfaces: [],
        badge: 0,
      };
      thread = {
        threadId,
        guestActorId: this.#environment.config.guestId,
        tenantId: this.#environment.config.tenantId,
        // Issue 03d: the active lane's history is the initial task's array (the thread mirrors the active task).
        conversationHistory: initialTask.conversationHistory,
        tasks: [initialTask],
        activeTaskId: initialTask.taskId,
        taskState: initialTask.state,
        activeSurfaces: new Map(),
        supersededSurfaces: new Set(),
        lastSurfaces: [],
        discoveryArtifactId: null,
      };
      this.#threads.set(threadId, thread);
    }
    return thread;
  }

  hasThread(threadId: string): boolean {
    return this.#threads.has(threadId);
  }

  /**
   * Issue 14: true once when a refused turn cleared an expired pending action. The shell persists the cleared action, so a cold
   * restore does not bring it back. Any other refusal leaves the flag unset.
   */
  takeExpiredPendingClear(threadId: string): boolean {
    return this.#expiredPendingClears.delete(threadId);
  }

  /**
   * Issue 03b (ADR 0107 decision 11, ADR 0075, ADR 0074): why a persisted task list cannot be restored, or undefined when it can.
   * The list must name the active task, repeat no id or domain, include the stays task, and name only registered domains. A non-stays
   * task starts from its pack's initial state, which must parse under that pack's own parseState (a restore that cannot parse creates no task).
   */
  taskListRefusal(tasks: readonly PersistedAssistantTask[], activeTaskId: string): TaskRestoreRefusal | undefined {
    if (tasks.length === 0) return "INVALID_TASK_LIST";
    const ids = new Set(tasks.map((task) => task.taskId));
    const domains = new Set(tasks.map((task) => task.domain));
    if (ids.size !== tasks.length || domains.size !== tasks.length) return "INVALID_TASK_LIST";
    if (!ids.has(activeTaskId) || !domains.has(STAYS_DOMAIN)) return "INVALID_TASK_LIST";
    for (const task of tasks) {
      const pack = this.#packs.packFor(task.domain);
      if (!pack) return "UNKNOWN_DOMAIN";
      if (task.domain !== STAYS_DOMAIN && pack.parseState !== undefined && pack.parseState(pack.initialState?.()) === undefined) return "UNPARSEABLE_STATE";
    }
    return undefined;
  }

  /**
   * Issue 03b (owner decision, 12 Nov 2026): taskListRefusal, plus one closed diagnostic when the list is refused. The event carries the
   * closed reason only: no ids, no text, no tokens (ADR 0075).
   */
  checkPersistedTaskList(tasks: readonly PersistedAssistantTask[], activeTaskId: string): TaskRestoreRefusal | undefined {
    const refusal = this.taskListRefusal(tasks, activeTaskId);
    if (refusal !== undefined) {
      try {
        this.#environment.telemetry.track({ type: "assistant.task.restore.refused.v1", reason: refusal });
      } catch {
        // Telemetry must never change the restore.
      }
    }
    return refusal;
  }

  /** Issue 03d: the thread's active task id, or undefined without a runtime thread. The shell aligns its active lane to it. */
  activeTaskIdFor(threadId: string): string | undefined {
    return this.#threads.get(threadId)?.activeTaskId;
  }

  /** Issue 03d: the domain of the thread's active task, or undefined without a runtime thread or an active task. */
  activeDomainFor(threadId: string): string | undefined {
    const thread = this.#threads.get(threadId);
    return thread?.tasks.find((task) => task.taskId === thread.activeTaskId)?.domain;
  }

  /** Issue 03b (ADR 0106): the thread's task ids and domains as the durable projection stores them, or undefined without a runtime thread. */
  persistedTasksFor(threadId: string): { readonly activeTaskId: string; readonly tasks: readonly PersistedAssistantTask[] } | undefined {
    const thread = this.#threads.get(threadId);
    if (!thread) return undefined;
    return { activeTaskId: thread.activeTaskId, tasks: thread.tasks.map((task) => ({ taskId: task.taskId, domain: task.domain })) };
  }

  /**
   * ADR 0106: the shell advances the guest's thread outside the assistant (a Request to Book makes a draft, a confirmed request
   * becomes an offer, a payment confirms a stay). A warm thread is not rebuilt, so it adopts those references here, exactly as a
   * cold restore derives them. Only the five shell references change: the history, surfaces and pending action are kept.
   */
  adoptShellReferences(threadId: string, references: AssistantShellReferences): boolean {
    if (!this.hasThread(threadId) || this.threadBusy(threadId)) return false;
    const thread = this.getThread(threadId);
    const state = thread.taskState;
    for (const key of SHELL_REFERENCE_KEYS) {
      const value = references[key];
      if (value === undefined) delete state[key];
      else state[key] = value;
    }
    syncActiveTask(thread);
    return true;
  }

  /** Restores only app-validated canonical Shortlet state; no model history or provider metadata is accepted. */
  restoreShortletState(threadId: string, input: AssistantShortletRestoreInput): boolean {
    // Issue 06: a restore never rewrites a thread that a mutating run is changing; that run commits its own delta.
    if (this.threadBusy(threadId)) return false;
    const principal = this.#environment.guestPrincipal();
    if (!threadId || input.principalId !== principal.id || input.tenantId !== this.#environment.config.tenantId || principal.tenantId !== input.tenantId) return false;
    // Issue 03b (owner decision, 12 Nov 2026): an invalid persisted list is ignored, never applied in part. The thread then restores as a
    // legacy blob does: one stays task (task-1) that takes the stays state, so the stays progress survives. The refusal is recorded once.
    const listIsUsable = input.tasks !== undefined && this.checkPersistedTaskList(input.tasks, input.activeTaskId ?? INITIAL_TASK_ID) === undefined;
    const persisted = listIsUsable && input.tasks !== undefined ? input.tasks : [{ taskId: INITIAL_TASK_ID, domain: STAYS_DOMAIN }];
    const activeTaskId = listIsUsable ? (input.activeTaskId ?? INITIAL_TASK_ID) : INITIAL_TASK_ID;
    if (this.taskListRefusal(persisted, activeTaskId) !== undefined) return false;
    const thread = this.getThread(threadId);
    // Re-keyed, never re-minted: each persisted id is kept. The stays task takes the restored state; any other task starts from its
    // pack's initial state, which taskListRefusal has parsed. Per-task state persistence arrives with lanes (issue 03d).
    thread.tasks = persisted.map((entry): AssistantTask => ({
      taskId: entry.taskId,
      domain: entry.domain,
      state: entry.domain === STAYS_DOMAIN ? cloneTaskState(input.taskState) : createInitialTaskState(),
      // Issue 03d (owner decision O1): model history is not restored; every lane starts empty.
      conversationHistory: [],
      activeSurfaces: new Map(),
      supersededSurfaces: new Set(),
      lastSurfaces: [],
      badge: 0,
    }));
    const active = thread.tasks.find((entry) => entry.taskId === activeTaskId);
    if (!active) return false;
    if (this.#maxRestoredUserTurns > 0 && input.recentUserTurns?.length) {
      const sanitizedTurns = input.recentUserTurns
        .slice(-this.#maxRestoredUserTurns)
        .map((turn) => maskEmailAddresses(redactSensitiveData(turn) as string).trim())
        .filter((turn) => turn.length > 0);
      for (const turn of sanitizedTurns) {
        active.conversationHistory.push({ role: "user", text: turn });
      }
    }
    const state = active.state;
    thread.activeTaskId = active.taskId;
    thread.taskState = state;
    thread.canonicalUserFactHistory = input.canonicalUserFacts.filter((fact) => /^\d{4}-\d{2}-\d{2}$/.test(fact));
    thread.conversationHistory.length = 0;
    thread.activeSurfaces.clear();
    thread.supersededSurfaces.clear();
    thread.lastSurfaces = [];
    // ADR 0106: the restored artifact is the same one the shell holds, so a View action has one authoritative artifact.
    thread.discoveryArtifactId = input.discoveryArtifact?.id ?? null;
    thread.discoveryArtifact = input.discoveryArtifact;
    // Issue 03 follow-up (ADR 0106): re-key the open confirmation under the surface id the guest holds. A surface id that does
    // not name this action is not restored, so its button events fail closed as STALE_SURFACE.
    const action = state.pendingAction;
    if (action && input.pendingActionSurfaceId === `thread-${threadId}:pending-action:${action.id}`) {
      thread.activeSurfaces.set(PENDING_ACTION_STAGE, input.pendingActionSurfaceId);
    }
    syncActiveTask(thread);
    return true;
  }

  /**
   * ADR 0106: stay facts the guest chose through a structured control (the date and guest chips) are guest-authored.
   * - A confirmed check-in becomes the task's server-owned date and a guest-authored fact, so a planner turn may propose it.
   * - Nights are recorded only with a guest-authored check-in and a valid stay (ADR 0023, ADR 0055). The checkout is
   *   derived from them and checked by StayDateRange; an invalid stay records neither nights nor checkout.
   * - A party size is recorded as a positive integer. A model-proposed fact is never recorded through this path.
   * - A budget chip (issue 06, ADR 0015) records its amount and whether it is for the stay or per night; `null` clears it.
   */
  recordGuestStay(threadId: string, facts: { readonly checkIn?: string; readonly nights?: number; readonly statedStay?: { readonly nights: number; readonly unit: "night" | "week" | "month"; readonly count: number }; readonly partySize?: number; readonly budget?: { readonly kobo: number; readonly per: AssistantBudgetPer } | null }): boolean {
    if (this.threadBusy(threadId)) return false;
    const thread = this.#threads.get(threadId);
    if (!thread) return false;
    if (facts.checkIn !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(facts.checkIn)) return false;
    // Issue 06 (ADR 0015): a budget is a positive whole amount in kobo with a closed meaning; anything else is refused before the state changes.
    if (facts.budget !== undefined && facts.budget !== null && (!Number.isSafeInteger(facts.budget.kobo) || facts.budget.kobo <= 0 || !isAssistantBudgetPer(facts.budget.per))) return false;
    const stay = thread.taskState.stayIntent;
    if (facts.checkIn !== undefined) {
      stay.checkIn = facts.checkIn;
      stay.isDemoDate = false;
      stay.checkOut = undefined;
      stay.nights = undefined;
      thread.canonicalUserFactHistory = [...(thread.canonicalUserFactHistory ?? []).filter((fact) => fact !== facts.checkIn), facts.checkIn];
    }
    if (facts.nights !== undefined && stay.isDemoDate === false && typeof stay.checkIn === "string") {
      const checkOut = validatedCheckOutForNights(stay.checkIn, facts.nights, this.#environment.clock(), this.#environment.extendedStayPolicy);
      if (checkOut !== null) {
        stay.nights = facts.nights;
        stay.checkOut = checkOut;
        // Issue 19 (owner decision, 8 Nov 2026): a nights chip edit replaces the stated length with its nights (unit night).
        if (facts.statedStay !== undefined) stay.statedStay = { ...facts.statedStay };
      }
    }
    if (facts.partySize !== undefined && Number.isSafeInteger(facts.partySize) && facts.partySize > 0) stay.partySize = facts.partySize;
    // Issue 06: a chip budget (or its clear, `null`) replaces the stay's budget as a whole; the total is converted at search time.
    if (facts.budget === null) {
      delete stay.maxBudgetKobo;
      delete stay.maxBudgetPer;
    } else if (facts.budget !== undefined && isAssistantBudgetPer(facts.budget.per)) {
      stay.maxBudgetKobo = facts.budget.kobo;
      stay.maxBudgetPer = facts.budget.per;
    }
    const task = thread.tasks.find((entry) => entry.taskId === thread.activeTaskId);
    if (task) task.state = thread.taskState;
    return true;
  }

  /**
   * Issue 57 (ADR 0106 amendment, 9 Nov 2026): records the closed code of the question the assistant last asked, or clears it with
   * `null`. The shell calls this after a criteria-strip clarification and a "which one" ask. An unknown code is refused; it is never
   * stored. It grants no authority: a terse answer still becomes a fact only through guest text, a chip or a confirmed show-back.
   */
  recordOpenQuestion(threadId: string, code: OpenQuestion | null): boolean {
    if (this.threadBusy(threadId)) return false;
    const thread = this.#threads.get(threadId);
    if (!thread) return false;
    if (code !== null && !isOpenQuestion(code)) return false;
    this.#applyOpenQuestion(thread.taskState, code);
    const task = thread.tasks.find((entry) => entry.taskId === thread.activeTaskId);
    if (task) task.state = thread.taskState;
    return true;
  }

  /** Sets or clears the open-question code on a task state (candidate or committed). An unknown code fails closed to "none". */
  #applyOpenQuestion(state: AssistantTaskState, code: OpenQuestion | null): void {
    if (code === null || !isOpenQuestion(code)) delete state.openQuestion;
    else state.openQuestion = code;
  }

  /** Issue 57: the open question a reply's clarification kind asks, from the pack, or undefined. */
  #clarificationOpenQuestion(pack: AssistantDomainPack, state: AssistantTaskState, kind: AssistantClarificationKind): OpenQuestion | undefined {
    return pack.clarificationOpenQuestion?.(state, kind);
  }

  /**
   * ADR 0106 (review follow-up): the criteria strip's area. A general area (no neighbourhood) clears the neighbourhood. Only an
   * area in the strip's own catalogue (SEARCH_AREAS, through searchAreaFor) is recorded; any other city or neighbourhood is refused
   * and the stay is unchanged.
   */
  recordGuestArea(threadId: string, area: { readonly city: string; readonly neighbourhood?: string }): boolean {
    if (this.threadBusy(threadId)) return false;
    const thread = this.#threads.get(threadId);
    if (!thread) return false;
    if (searchAreaFor(area) === undefined) return false;
    const stay = thread.taskState.stayIntent;
    stay.location = area.city;
    if (area.neighbourhood === undefined) delete stay.neighbourhood;
    else stay.neighbourhood = area.neighbourhood;
    const task = thread.tasks.find((entry) => entry.taskId === thread.activeTaskId);
    if (task) task.state = thread.taskState;
    return true;
  }

  selectShortletUnit(threadId: string, unitId: string): boolean {
    if (this.threadBusy(threadId)) return false;
    const thread = this.#threads.get(threadId);
    if (!thread) return false;
    const selected = thread.taskState.shortlist.find((stay) => stay.unitId === unitId);
    if (!selected) return false;
    thread.taskState.selectedStayRef = selected.stayRef;
    const task = thread.tasks.find((entry) => entry.taskId === thread.activeTaskId);
    if (task) task.state = thread.taskState;
    return true;
  }

  clearShortletSelection(threadId: string): void {
    if (this.threadBusy(threadId)) return;
    const thread = this.#threads.get(threadId);
    if (!thread) return;
    thread.taskState.selectedStayRef = undefined;
    const task = thread.tasks.find((entry) => entry.taskId === thread.activeTaskId);
    if (task) task.state = thread.taskState;
  }

  /** Issue 05: turn records that a failing sink or mapper could not write. Counts only; no content. */
  get turnRecordDropCount(): number {
    return this.#turnRecordDrops;
  }

  /**
   * One chat turn (issue 05): the turn's body runs with a per-turn run, and exactly one turn record is written when it
   * ends, whether it answers, refuses before the planner loop, fails inside it or throws. A failing sink or mapper never
   * changes the answer; it is counted on `turnRecordDropCount`.
   */
  async handleTurn(
    threadId: string,
    text: string,
    options?: {
      readonly turnId?: string;
      readonly signal?: AbortSignal;
      readonly onProgress?: (event: AssistantProgressEvent) => void;
      readonly savedPreferences?: GuestAccountPreferences | null;
    },
  ): Promise<AssistantTurnOutput> {
    // Issue 05 review: the run's only throwing input, the clock, is read through a guard, so a failing clock can never stop
    // the turn from answering. A missing start reading leaves the record's duration out.
    const runId = crypto.randomUUID();
    const run = new AssistantTurnRun({
      runId,
      startedAtMs: this.#clockMs(),
      forward: (event) => this.#diagnose(event),
      isRegisteredTool: (name) => this.#isRegisteredToolName(name),
    });
    const turnId = options?.turnId ?? runId;
    const emitProgress = (event: AssistantProgressEvent): void => {
      if (!options?.onProgress) return;
      try {
        options.onProgress(event);
      } catch {
        // Progress callbacks are observational and must never break a turn.
      }
    };
    const turnController = new AbortController();
    let onExternalAbort: (() => void) | undefined;
    if (options?.signal) {
      if (options.signal.aborted) {
        turnController.abort(options.signal.reason);
      } else {
        onExternalAbort = () => turnController.abort(options.signal?.reason);
        options.signal.addEventListener("abort", onExternalAbort, { once: true });
      }
    }
    const isConsequentialText = isExplicitConfirmation(text) || isExplicitCancellation(text);
    if (!isConsequentialText && this.threadBusy(threadId)) {
      await supersedeReadOnlyRun(this.#environment.database, threadId, this.#environment.guestPrincipal().id);
    }
    // Issue 06 (ADR 0070): one mutating run per thread. The lock is taken synchronously, before the first await below. A second
    // typed turn while a mutating run is in flight is refused with THREAD_BUSY (no queueing); its own record is still written, once.
    const release = this.beginShellRun(threadId, {
      ...(options?.turnId === undefined ? {} : { turnId: options.turnId }),
      mutating: isConsequentialText,
      controller: turnController,
    });
    if (release === undefined) {
      if (options?.signal && onExternalAbort) options.signal.removeEventListener("abort", onExternalAbort);
      const refusal: AssistantTurnOutput = { ok: false, code: THREAD_BUSY_CODE, message: THREAD_BUSY_MESSAGE };
      this.#writeTurnRecord(run, { output: refusal, threw: false });
      return refusal;
    }
    let output: AssistantTurnOutput | undefined;
    let threw = false;
    try {
      if (turnController.signal.aborted) {
        output = { ok: false, code: TURN_CANCELLED_CODE, message: TURN_CANCELLED_MESSAGE, stopReason: "cancelled" };
        return output;
      }
      const savedPreferences = options?.savedPreferences !== undefined
        ? options.savedPreferences
        : await this.#environment.guestData
            .findPreferences(this.#environment.guestPrincipal().id, this.#environment.config.tenantId)
            .catch(() => null);
      if (turnController.signal.aborted) {
        output = { ok: false, code: TURN_CANCELLED_CODE, message: TURN_CANCELLED_MESSAGE, stopReason: "cancelled" };
        return output;
      }
      emitProgress({ type: "turn.started", turnId });
      output = await this.#runTurnBody(
        threadId,
        text,
        run,
        turnController.signal,
        (toolName) => {
          emitProgress({ type: "tool.started", turnId, tool: toolName, label: this.#toolProgressLabel(toolName) });
        },
        savedPreferences,
      );
      return output;
    } catch (error) {
      threw = true;
      throw error;
    } finally {
      if (options?.signal && onExternalAbort) options.signal.removeEventListener("abort", onExternalAbort);
      // Released on every exit (answer, refusal, thrown error, deadline stop, cancellation) before the record is written.
      release();
      this.#writeTurnRecord(run, { ...(output === undefined ? {} : { output }), threw });
    }
  }

  #writeTurnRecord(run: AssistantTurnRun, outcome: { readonly output?: AssistantTurnOutput; readonly threw: boolean }): void {
    if (!this.#onTurnRecord) return;
    try {
      const written: unknown = this.#onTurnRecord(run.toRecord({ ...(this.#modelName === undefined ? {} : { modelName: this.#modelName }), ...outcome, endedAtMs: this.#clockMs() }));
      // Issue 05 review: an async sink that rejects is a dropped record too, and its rejection is handled here, never unhandled.
      if (isThenable(written)) written.then(undefined, () => { this.#turnRecordDrops += 1; });
    } catch {
      // Observational: a failing sink or mapper never changes the turn (issue 05). The drop is counted, never the content.
      this.#turnRecordDrops += 1;
    }
  }

  /** The environment clock, or undefined when it cannot be read. Observational readings never decide an answer (issue 05). */
  #clockMs(): number | undefined {
    try {
      return this.#environment.clock().getTime();
    } catch {
      return undefined;
    }
  }

  /** Runs an observational step of the turn record; a failing step is counted and never changes the turn (issue 05). */
  #observeTurn(step: () => void): void {
    try {
      step();
    } catch {
      this.#turnRecordDrops += 1;
    }
  }

  /** A tool name is registered when a pack or the platform owns it. Any other proposed name is never written (issue 05). */
  #isRegisteredToolName(name: string): boolean {
    if (this.#isPlatformTaskTool(name)) return true;
    return this.#packs.ids().some((id) => this.#packs.packFor(id)?.toolNames.includes(name) === true);
  }

  /** Every planner and summary call goes through here so the turn record counts it and reads its usage (issue 05). */
  async #generatePlan(run: AssistantTurnRun, request: AssistantModelRequest): Promise<AssistantModelResponse> {
    if (request.signal?.aborted) throw new AssistantTurnCancelledError();
    this.#observeTurn(() => run.startPlannerCall());
    // Issue 06: the provider adapter aborts at the call's own timeout. A call that ignores its abort is abandoned after the same
    // budget plus MODEL_CALL_OUTER_GRACE_MS, as the turn's deadline stop (`turn_deadline`); the late result is ignored.
    const call = new Promise<AssistantModelResponse>((resolve) => resolve(this.#modelClient.generate(request)));
    call.catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let onAbort: (() => void) | undefined;
    const outerBound = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new AssistantTurnDeadlineError()), (request.timeoutMs ?? this.#modelCallTimeoutMs) + MODEL_CALL_OUTER_GRACE_MS);
    });
    const races: Promise<AssistantModelResponse>[] = [call, outerBound];
    if (request.signal) {
      races.push(new Promise<never>((_resolve, reject) => {
        onAbort = () => reject(new AssistantTurnCancelledError());
        request.signal?.addEventListener("abort", onAbort, { once: true });
      }));
    }
    let response: AssistantModelResponse;
    try {
      response = await Promise.race(races);
    } finally {
      clearTimeout(timer);
      if (request.signal && onAbort) request.signal.removeEventListener("abort", onAbort);
    }
    if (request.signal?.aborted) throw new AssistantTurnCancelledError();
    this.#observeTurn(() => run.recordResponse(response));
    return response;
  }

  async #runTurnBody(
    threadId: string,
    text: string,
    run: AssistantTurnRun,
    signal: AbortSignal,
    onToolStarted?: (toolName: string) => void,
    savedPreferences?: GuestAccountPreferences | null,
  ): Promise<AssistantTurnOutput> {
    const cancelledOutput = (): AssistantTurnOutput => ({
      ok: false,
      code: TURN_CANCELLED_CODE,
      message: TURN_CANCELLED_MESSAGE,
      stopReason: "cancelled",
    });
    if (signal.aborted) return cancelledOutput();
    const controlStartedAt = performance.now();
    const recordOutcome = (outcome: AssistantControlOutcome) => this.#recordControlOutcome(outcome, performance.now() - controlStartedAt);
    // Issue 02 / ADR 0079: the turn deadline runs from the start of the turn, scope stage included.
    // Each planner and summary call is clamped to the time left in the turn budget, so the budget is a real cap on the
    // turn. Below the minimum viable timeout (the lower runtime bound, MIN_ASSISTANT_RUNTIME_LIMIT_MS) no call starts and
    // the turn stops with `turn_deadline`.
    const turnStartedAt = this.#environment.clock().getTime();
    const nextCallTimeoutMs = (): number => {
      const remainingMs = turnStartedAt + this.#turnDeadlineMs - this.#environment.clock().getTime();
      if (remainingMs < MIN_ASSISTANT_RUNTIME_LIMIT_MS) throw new AssistantTurnDeadlineError();
      return Math.min(this.#modelCallTimeoutMs, remainingMs);
    };
    const thread = this.getThread(threadId);

    // Fail closed (issue 04 follow-up): a task whose pack is not registered on this runtime is refused. No other pack answers for it.
    if (this.#unregisteredActiveDomain(thread) !== undefined) {
      recordOutcome("tool_denial");
      return { ok: true, messages: [ASSISTANT_CONTROL_COPY.unregisteredTask], surfaces: [], modelHandled: false, discardUserInput: true, controlOutcome: "tool_denial", tasks: this.getTaskRail(threadId) };
    }

    // 1. Transactional candidates (Item 24, ADR 0070): every change goes to `tx`; the thread changes only at a commit site.
    const tx = new TurnTransaction(thread);
    const candidateHistory = this.#sanitizeHistory(thread.conversationHistory);

    // The active task decides the active pack: its tools, prompt and projections.
    const candidateDomain = () => tx.tasks.find((task) => task.taskId === tx.activeTaskId)?.domain ?? "";
    // Fail closed: the guard at the start of the turn refuses an unregistered task, so this is never reached for one.
    const candidatePack = (): AssistantDomainPack => {
      const pack = this.#packs.packFor(candidateDomain());
      if (!pack) throw new Error("The active task's domain is not registered");
      return pack;
    };
    let validatedDomainId: string | undefined;
    let validatedTurnIntents: readonly ConciergeIntent[] = [];
    // Issue 63: the server's open question this in-scope turn answers (read before the turn changes it), or undefined.
    let answeredOpenQuestion: string | undefined;
    let validatedTurnToolNames: ReadonlySet<string> = new Set();
    let taskSwitchPermitted = false;
    // ADR 0099/0106: intersect the active pack, its current-state tools, and this turn's validated intents.
    const taskTools = () => {
      const pack = candidatePack();
      const domainTools = pack.id === validatedDomainId
        ? toolsForValidatedIntents(pack, tx.taskState, validatedTurnIntents)
        : [];
      const taskTools = this.#packs.size > 1 && taskSwitchPermitted ? PLATFORM_TASK_TOOLS : [];
      return [...taskTools, ...domainTools];
    };

    // 2. Check for Pending Action Confirmation in Natural Language (Item 13, 15)
    // ADR 0074: a typed confirmation or cancellation attempt after a replaced proposal sends nothing. Only such an attempt
    // consumes the notice; an unrelated typed turn leaves it.
    if (!tx.taskState.pendingAction && tx.taskState.replacedPendingAction) {
      // The notice is consumed only by an explicit confirmation or cancellation attempt (assistant-state.ts). An unrelated turn
      // leaves it in place, so the next yes still gets the replaced reply.
      const attemptsConfirmation = isExplicitConfirmation(text) || isExplicitCancellation(text);
      if (attemptsConfirmation) {
        tx.taskState.replacedPendingAction = null;
        thread.conversationHistory.push({ role: "user", text: redactSensitiveData(text) as string });
        thread.conversationHistory.push({ role: "assistant", text: "Server reply delivered." });
        this.#commitHistory(thread, thread.conversationHistory, candidatePack(), tx.taskState);
        tx.commit(thread, { state: true, tasks: false, discovery: false, lastSurfaces: tx.lastSurfaces });
        return { ok: true, messages: [ASSISTANT_CONTROL_COPY.proposalReplaced], surfaces: [], tasks: this.getTaskRail(threadId) };
      }
    }

    if (tx.taskState.pendingAction && !tx.taskState.pendingAction.executed) {
      if (isExplicitConfirmation(text) && !isTextConfirmable(tx.taskState.pendingAction.type)) {
        // Issue 18 AC3: this card confirms only through its own button. The card stays open and nothing is executed.
        return { ok: true, messages: [ASSISTANT_CONTROL_COPY.useCardButtons], surfaces: [], tasks: this.getTaskRail(threadId) };
      }
      if (isExplicitConfirmation(text)) {
        // A confirmation that throws (not a stale proposal) has already dropped and committed the proposal. The turn returns the
        // closed unavailable code rather than throwing out of the chat turn.
        let execution: PendingActionOutcome;
        try {
          execution = this.#executePendingAction(threadId, tx.taskState.pendingAction, tx);
        } catch {
          return { ok: false, code: "CONCIERGE_UNAVAILABLE", message: PENDING_ACTION_UNAVAILABLE_MESSAGE };
        }

        if (!execution.ok) {
          return { ok: false, code: execution.code, message: execution.message };
        }

        // Action completed: commit state transaction
        thread.conversationHistory.push({ role: "user", text: redactSensitiveData(text) as string });
        thread.conversationHistory.push({ role: "assistant", text: "Server reply delivered." });
        this.#commitHistory(thread, thread.conversationHistory, candidatePack(), tx.taskState);
        tx.commit(thread, { state: true, tasks: false, discovery: false, lastSurfaces: execution.surfaces.length > 0 ? execution.surfaces : tx.lastSurfaces });

        return {
          ok: true,
          messages: [execution.message],
          surfaces: execution.surfaces,
          tasks: this.getTaskRail(threadId),
        };
      }

      if (isExplicitCancellation(text)) {
        const action = tx.taskState.pendingAction;
        tx.taskState.pendingAction = null;
        tx.supersede(PENDING_ACTION_STAGE);

        // Commit cancellation
        thread.conversationHistory.push({ role: "user", text: redactSensitiveData(text) as string });
        thread.conversationHistory.push({ role: "assistant", text: "Server reply delivered." });
        this.#commitHistory(thread, thread.conversationHistory, candidatePack(), tx.taskState);
        tx.commit(thread, { state: true, tasks: false, discovery: false, lastSurfaces: tx.lastSurfaces });

        return {
          ok: true,
          messages: ["Action cancelled. Let me know how else I can help."],
          surfaces: [],
          tasks: this.getTaskRail(threadId),
        };
      }
    }

    // 3. User message turn
    const originalUserText = text;
    // Issue 59 (ADR 0106 amendment, 9 Nov 2026): a pending date show-back is settled only after an in-scope or mixed verdict, so a
    // refused turn leaves `pendingDate` intact and its show-back can be re-asked. Settlement writes the candidate state only; it is
    // committed at a commit site like any other change.
    const packForScope = candidatePack();
    const safeUserText = redactSensitiveData(text) as string;
    let scopeFailureOutcome: "quota_refusal" | "guard_failure" | undefined;
    const assessment = text.length > this.#maxInputCharacters ? undefined : await assessScopeSafely(this.#scopeClassifier, safeUserText, {
      ...scopeContextFor(packForScope, tx.taskState),
      registeredPacks: this.#packs.ids().map((id) => ({ id, scopeDescription: this.#packs.packFor(id)?.scopeDescription ?? this.#packs.packFor(id)?.label ?? id })),
      resultCount: tx.taskState.shortlist.length,
      ...(tx.taskState.openQuestion === undefined ? {} : { openQuestion: tx.taskState.openQuestion }),
      turnContext: this.#turnContext(packForScope, savedPreferences),
    }, this.#scopeOuterTimeoutMs, (error) => {
      // A retry failure carries the stage's decisive error; the first failure's outcome stands for refused or skipped retries (ADR 0106 amendment).
      const cause = error instanceof ScopeClassifierRetryError ? error.failure : error;
      run.diagnose({ ...createFailureDiagnostic("provider_request", 0, undefined, cause),
        ...(cause instanceof ScopeClassificationError ? { scopeFailureReason: cause.reason, ...(cause.finishReason ? { finishReason: cause.finishReason } : {}) } : {}),
        ...(error instanceof ScopeClassifierRetryError ? { classifierAttempts: error.classifierAttempts, firstAttemptScopeFailureReason: error.firstAttemptScopeFailureReason, classifierRetryResult: error.classifierRetryResult,
          ...(error.firstAttemptFinishReason ? { firstAttemptFinishReason: error.firstAttemptFinishReason } : {}) } : {}) });
      scopeFailureOutcome = cause instanceof ModelRequestGuardError && cause.code === "quota_denied" ? "quota_refusal" : "guard_failure";
    }, signal);
    if (signal.aborted) return cancelledOutput();
    // ADR 0106 (issue 11): an unclear turn the pack answers from its task state (a sent stay's stage reply) runs no planner round. The pack
    // decides; the runtime only lets the answer through. An unclear turn it does not answer keeps the fixed clarification.
    const unclearPackAnswer = assessment?.scope === "unclear" && assessment.risk === "ordinary"
      ? packForScope.answerValidatedTurn?.({ intents: [], slots: assessment.slots, taskState: tx.taskState })
      : undefined;
    if (!assessment || (assessment.scope === "unclear" && unclearPackAnswer === undefined) || assessment.scope === "out_of_scope" || assessment.risk === "policy_override" || assessment.risk === "unauthorized_data" || assessment.risk === "unknown") {
      const scopeOutcome = assessment?.scope === "out_of_scope" ? "scope_redirect" : "scope_unavailable";
      const controlOutcome = scopeFailureOutcome ?? scopeOutcome;
      // One count per turn: the outcome this turn returns (ADR 0106 telemetry, closed codes only).
      recordOutcome(controlOutcome);
      // ADR 0107 decision 8 / ADR 0074: a suggestion is advisory. The current task and its proposal remain untouched;
      // only a later guest event may switch tasks, through the existing command boundary.
      const target = assessment?.scope === "out_of_scope" && assessment.risk === "ordinary" && assessment.targetPack !== packForScope.id
        ? this.#packs.packFor(assessment.targetPack ?? "") : undefined;
      // ADR 0077 / O6: the copy is host-injected (03a seam). Without it tier C fails closed to the redirect below, and no
      // mode-change diagnostic is recorded: the suggestion never happened.
      if (target && this.#modeSuggestionCopy !== undefined
        && modeSwitchTier({ scope: assessment!.scope, targetPack: target.id,
          packAtRisk: packAtRisk(packForScope, tx.taskState), tiersEnabled: MODE_SWITCH_TIERS_ENABLED }) === "C") {
        this.#recordModeSuggestion(packForScope.id, target.id);
        return { ok: true, messages: [this.#modeSuggestionCopy.message(target.presentation?.label ?? target.label)], surfaces: [],
          modelHandled: false, discardUserInput: true, controlOutcome, tasks: this.getTaskRail(threadId),
          ...this.#modeSuggestion(this.#modeSuggestionCopy, threadId, packForScope.id, target) };
      }
      // Issue 59 (ADR 0106 amendment): a scope redirect and a risk verdict keep the fixed copy with no re-ask. An unclear or failed
      // verdict (ordinary risk) is no dead end: re-ask the closed question the assistant last asked, with its chips, or offer the pack's
      // stage recovery chips when no question is open. No model output is used and no task state is committed.
      const riskRefused = assessment !== undefined && assessment.risk !== "ordinary";
      // Issue 59 step 4: a quota refusal is not a question the guest can answer, so it keeps the existing copy and offers no chips.
      if (scopeOutcome === "scope_unavailable" && !riskRefused && scopeFailureOutcome !== "quota_refusal") {
        const held = tx.taskState.openQuestion;
        const chips = held === undefined
          ? packForScope.recoveryQuickReplies?.(tx.taskState)
          : packForScope.openQuestionQuickReplies?.(tx.taskState, held);
        const message = held === undefined ? ASSISTANT_CONTROL_COPY.unavailable : packForScope.openQuestionCopy?.(held) ?? ASSISTANT_CONTROL_COPY.unavailable;
        return { ok: true, messages: [message], surfaces: [], modelHandled: false, discardUserInput: true, controlOutcome,
          tasks: this.getTaskRail(threadId), ...(chips === undefined || chips.length === 0 ? {} : { quickReplies: chips }) };
      }
      return { ok: true, messages: [controlOutcome === "scope_redirect" ? ASSISTANT_CONTROL_COPY.redirect : ASSISTANT_CONTROL_COPY.unavailable],
        surfaces: [], modelHandled: false, discardUserInput: true, controlOutcome, tasks: this.getTaskRail(threadId) };
    }
    const discardUserInput = assessment.scope === "mixed";
    const validMixedLocation = assessment.slots.neighbourhood === null || packForScope.scopeLocations?.includes(assessment.slots.neighbourhood) === true;
    if (discardUserInput && (!validMixedLocation || [assessment.slots.checkIn, assessment.slots.checkOut].some((date) => date !== null && !containsGuestDate(originalUserText, date, this.#environment.clock())))) {
      recordOutcome("scope_unavailable");
      return { ok: true, messages: [ASSISTANT_CONTROL_COPY.unavailable], surfaces: [], modelHandled: false,
        discardUserInput: true, controlOutcome: "scope_unavailable", tasks: this.getTaskRail(threadId) };
    }
    answeredOpenQuestion = assessment.scope === "in_scope" ? tx.taskState.openQuestion : undefined;
    // Issue 59: the verdict is in scope (or validly mixed), so this turn settles any pending date show-back on the candidate state.
    candidatePack().settlePendingGuestFacts?.(text, tx.taskState, this.#environment.clock());
    if (discardUserInput) text = scopedMixedInput(assessment);
    validatedDomainId = packForScope.id;
    const effectiveIntents = answeredOpenQuestion !== undefined && assessment.intents.includes("clarify")
      ? [
          ...assessment.intents,
          ...(OPEN_QUESTION_SEARCH_CODES.has(answeredOpenQuestion) ? ["search" as const] : []),
          ...(answeredOpenQuestion === "pick_result" ? ["details" as const] : []),
        ]
      : assessment.intents;
    validatedTurnIntents = effectiveIntents;
    validatedTurnToolNames = toolNamesForValidatedIntents(packForScope, effectiveIntents);
    taskSwitchPermitted = assessment.intents.includes("task_switch");
    candidateHistory.push({ role: "user", text: redactSensitiveData(discardUserInput ? text : originalUserText) as string });
    const userTextHistory: string[] = [...(thread.canonicalUserFactHistory ?? []), ...candidateHistory
      .filter((s): s is Extract<AssistantConversationStep, { role: "user" }> => s.role === "user")
      .map((s) => s.text)];
    // ADR 0106: provenance stays server-side; unsupported text never enters model history.
    if (discardUserInput) userTextHistory[userTextHistory.length - 1] = redactSensitiveData(text) as string;

    let round = 0;
    let finalAssistantReply: string | undefined;
    // Issue 10: chips for a `clarify_stay` reply, from the pack's clarification hook; never set for other reply kinds.
    let finalQuickReplies: readonly GuestQuickReply[] | undefined;
    // Issue 57: the clarification kind that carries those chips, so the open-question code can be recorded (or cleared).
    let finalClarificationKind: AssistantClarificationKind | undefined;
    // Issue 20 (ADR 0106, amended 8 Nov 2026): a planner reply that asks for a missing stay fact (clarify_stay), with no successful operation,
    // saves the guest's own facts at commit. Any other reply saves nothing from this turn.
    let clarifiesStay = false;
    let activeStage: AssistantDiagnosticStage = "provider_request";
    let activeToolName: string | undefined;
    let hasSuccessfulApplicationOperation = false;
    // Issue 63: whether this turn already repeated the planner request once after an unapplied answer, and whether the planner
    // called any tool this turn (an executed or a denied call both count: only a turn with no call at all is an unapplied answer).
    let unappliedAnswerRetried = false;
    let plannerCalledTool = false;
    // The renderer uses the latest round; reference validation accepts every successful result of this turn (ADR 0106).
    let latestRawResults: AssistantToolResult[] = [];
    let turnRawResults: AssistantToolResult[] = [];
    let controlOutcome: AssistantControlOutcome = "successful_model_handling";
    let stopReason: AssistantStopReason | undefined;
    // Exactly one `turn_stop` per planner turn: emitted from one place, after the stop reason is final, never twice.
    let stopEmitted = false;
    const emitStop = (): void => {
      if (stopEmitted || stopReason === undefined) return;
      stopEmitted = true;
      run.diagnose({
        stage: "turn_stop",
        round,
        succeeded: stopReason === "reply" || stopReason === "round_limit" || stopReason === "tool_denial",
        stopReason,
      });
    };

    try {
      // ADR 0099 / ADR 0106 (issue 12): the pack may answer the validated turn from its task state. No planner round runs, so no tool can.
      // Issue 16 AC2 (ADR 0099, ADR 0106): a pack's server-chosen call answers the turn when it passes the same checks as a planner call.
      // A refused call returns undefined, so the turn falls through to the pack's text answer or the planner (fail closed).
      const serverCall = candidatePack().serverToolTurn?.({ intents: validatedTurnIntents, text: originalUserText, taskState: tx.taskState });
      const serverMessage = serverCall === undefined
        ? undefined
        : await this.#runServerTool(threadId, tx, candidatePack(), serverCall, {
          userTextHistory,
          currentTurnDates: currentTurnDateRoles(originalUserText, assessment.slots, this.#environment.clock()),
        });
      const packAnswer = serverMessage ?? candidatePack().answerValidatedTurn?.({ intents: validatedTurnIntents, slots: assessment.slots, taskState: tx.taskState });
      if (packAnswer !== undefined) {
        finalAssistantReply = packAnswer;
        candidateHistory.push({ role: "assistant", text: "Server reply delivered." });
        stopReason = "reply";
      }
      while (packAnswer === undefined && round < MAX_ASSISTANT_TOOL_ROUNDS) {
        if (signal.aborted) throw new AssistantTurnCancelledError();
        // Checked before the round counter moves, so a deadline before the first planner call reports round 0.
        const plannerTimeoutMs = nextCallTimeoutMs();
        round++;

        const isFunctionResultContinuation = round > 1 && candidateHistory.at(-1)?.role === "tool_results";
        activeStage = isFunctionResultContinuation ? "function_result_round_trip" : "provider_request";
        const modelResponse = await this.#generatePlan(run, {
          systemInstruction: composeSystemInstruction(candidatePack()),
          tools: taskTools(),
          history: this.#boundedHistory(candidateHistory, candidatePack(), tx.taskState),
          turnContext: this.#turnContext(candidatePack(), savedPreferences),
          timeoutMs: plannerTimeoutMs,
          structuredOutput: { name: "assistant_reply_plan", schema: replyPlanSchema(successfulToolNames(turnRawResults)), strict: true },
          maxOutputTokens: this.#maxPlanningOutputTokens,
          signal,
        });
        run.diagnose({ stage: "provider_request", round, succeeded: true });
        if (isFunctionResultContinuation) {
          run.diagnose({ stage: "function_result_round_trip", round, succeeded: true });
        }
        activeStage = "provider_response";
        run.diagnose({ stage: activeStage, round, succeeded: true });

        // If model produced no tool calls, it is returning a natural language reply
        if (!modelResponse.toolCalls || modelResponse.toolCalls.length === 0) {
          // ADR 0106: accept a validated typed plan; discard legacy prose and opaque steps.
          const latestResults = latestRawResults;
          const validatedPlan = parseReplyPlan(modelResponse, turnRawResults);
          // Issue 63 (ADR 0106, 16 Nov 2026): a results or details reply on a turn that answers the server's open question, when the
          // planner called no tool at all this turn, claims an effect that never happened. The same planner request is repeated once (no
          // history, prompt or data is added); a second such reply is rejected. A tool call the runtime denied keeps its `tool_denial`
          // handling unchanged. Keyed on the closed code and plan kind, never guest text.
          const unappliedAnswer = typeof validatedPlan !== "string" && answeredOpenQuestion !== undefined && ANSWER_NEEDS_TOOL.has(answeredOpenQuestion)
            && (validatedPlan.kind === "show_results" || validatedPlan.kind === "show_details") && !plannerCalledTool;
          const parsedPlan: AssistantReplyPlan | ReplyPlanRejectionReason = unappliedAnswer ? "unapplied_answer" : validatedPlan;
          const plan = typeof parsedPlan === "string" ? undefined : parsedPlan;
          if (typeof parsedPlan === "string") {
            run.diagnose({ stage: "provider_response", round, succeeded: false, failureClass: "MODEL_SELECTION_FAILURE", replyPlanRejectionReason: parsedPlan });
          }
          if (unappliedAnswer && !unappliedAnswerRetried) {
            unappliedAnswerRetried = true;
            continue;
          }
          if (!plan) {
            controlOutcome = "rejected_plan_fallback";
          } else if (plan.kind === "support_guidance") {
            controlOutcome = "support_guidance";
          }
          controlOutcome = this.#replyControlOutcome(latestResults) ?? controlOutcome;
          finalAssistantReply = candidatePack().renderReply?.(
            plan,
            latestResults,
            userTextHistory.at(-1) ?? "",
            tx.taskState,
            (reason) => run.diagnose({ stage: "provider_response", round, succeeded: true, groundedReplyRejectionReason: reason }),
          )
            ?? "I can help with your current request. Please review the information shown and tell me what you need next.";
          finalClarificationKind = clarificationKindForReply(candidatePack(), plan, latestResults);
          finalQuickReplies = finalClarificationKind === undefined ? undefined : candidatePack().clarificationQuickReplies?.(tx.taskState, finalClarificationKind);
          candidateHistory.push({ role: "assistant", text: "Server reply delivered." });
          clarifiesStay = plan?.kind === "clarify_stay";
          stopReason = "reply";
          break;
        }

        plannerCalledTool = true;
        const toolResults: AssistantToolResult[] = [];
        const acceptedCalls: AssistantToolCall[] = [];
        const roundRawResults: AssistantToolResult[] = [];

        for (const modelCall of modelResponse.toolCalls) {
          if (signal.aborted) throw new AssistantTurnCancelledError();
          // ADR 0099 / ADR 0106 (issue 08): an authorised pack tool may have the guest's words mapped to closed values before the exact
          // schema check. Task tools and unauthorised calls are never normalised.
          const normalizingPack = candidatePack();
          const call = normalizingPack.normalizeToolArguments !== undefined
            && normalizingPack.id === validatedDomainId
            && validatedTurnToolNames.has(modelCall.name)
            && !this.#isPlatformTaskTool(modelCall.name)
            ? { ...modelCall, args: normalizingPack.normalizeToolArguments(modelCall.name, modelCall.args) }
            : modelCall;
          activeStage = "tool_execution";
          activeToolName = safeAssistantToolName(call.name, this.#packs);
          const offeredTool = taskTools().find((tool) => tool.name === call.name);
          const activePack = candidatePack();
          const isTaskTool = this.#isPlatformTaskTool(call.name);
          const turnAuthorized = isTaskTool
            ? taskSwitchPermitted && this.#packs.size > 1
            : activePack.id === validatedDomainId && validatedTurnToolNames.has(call.name);
          const schemaTool = offeredTool ?? (activePack.id === validatedDomainId ? activePack.toolDefinition?.(call.name) : undefined);
          // ADR 0072/0075/0106: check model arguments against the offered schema before the task-tool path,
          // pack preconditions or command routing. The message names the field and never the value.
          const argumentViolation = turnAuthorized && schemaTool
            ? findToolArgumentViolation(schemaTool.parametersSchema, call.args)
            : undefined;
          const malformedArguments = argumentViolation
            ? { code: "invalid_arguments" as const, message: toolArgumentFailureMessage(argumentViolation) }
            : undefined;
          const precondition = !turnAuthorized || isTaskTool || malformedArguments || !offeredTool
            ? undefined
            : activePack.validateToolCall(call.name, call.args, tx.taskState);
          const stateUnavailable = !isTaskTool && !offeredTool && turnAuthorized && !malformedArguments
            ? activePack.validateToolCall(call.name, call.args, tx.taskState)
              ?? { code: "invalid_tool_for_state" as const, message: "That operation is not available for the current Guest workflow." }
            : undefined;
          const invalidCall = !turnAuthorized || !schemaTool
            ? { code: "invalid_tool_for_state" as const, message: "That operation is not available for the current Guest workflow." }
            : malformedArguments ?? precondition ?? stateUnavailable;
          if (invalidCall) {
            controlOutcome = "tool_denial";
            run.diagnose({
              stage: "tool_execution",
              round,
              toolName: safeAssistantToolName(call.name, this.#packs),
              succeeded: false,
              failureClass: invalidCall.code === "invalid_tool_for_state" ? "INVALID_TOOL_FOR_STATE" : "MODEL_SELECTION_FAILURE",
            });
            toolResults.push({
              callId: call.id,
              name: safeAssistantToolName(call.name, this.#packs),
              result: { error: invalidCall.code, message: invalidCall.message },
              isError: true,
            });
            continue;
          }
          acceptedCalls.push(call);
          onToolStarted?.(safeAssistantToolName(call.name, this.#packs));
          if (this.#isPlatformTaskTool(call.name)) {
            const previousActiveTaskId = tx.activeTaskId;
            const previousTaskState = tx.taskState;
            const applied = this.#applyTaskTool(
              call.name,
              call.args,
              tx.tasks,
              tx.activeTaskId,
              tx.taskState,
              { activeSurfaces: tx.activeSurfaces, supersededSurfaces: tx.supersededSurfaces, lastSurfaces: tx.lastSurfaces },
            );
            // ADR 0074: a switch that changes the active task removes the proposal of the task the guest left. A refused switch (unknown
            // task or domain) returns the same active task, so this guard alone keeps the proposal. The `error` field needs no separate
            // check: applyTaskTool never changes the active task on an error.
            if (applied.activeTaskId !== previousActiveTaskId) replacePendingProposal(previousTaskState, "task_switched");
            tx.taskState = applied.state;
            tx.activeTaskId = applied.activeTaskId;
            tx.activeSurfaces = applied.workspace.activeSurfaces;
            tx.supersededSurfaces = applied.workspace.supersededSurfaces;
            tx.lastSurfaces = applied.workspace.lastSurfaces;
            const safeTaskResult = typeof applied.result.started === "string"
              ? { started: applied.result.started }
              : typeof applied.result.switched === "string"
                ? { switched: true, domain: applied.result.domain }
                : { error: "TASK_UNAVAILABLE" };
            toolResults.push({ callId: call.id, name: call.name, result: safeTaskResult });
            continue;
          }
          const toolContext: AssistantToolContext = {
            environment: this.#environment,
            taskState: tx.taskState,
            threadId,
            taskId: tx.activeTaskId,
            userTextHistory,
            requestedArguments: modelCall.args,
            // ADR 0106: classifier date slots bind to roles only through server-side checks; ambiguous ones carry no check-in authority.
            currentTurnDates: currentTurnDateRoles(originalUserText, assessment.slots, this.#environment.clock()),
            now: this.#environment.clock(),
            demoCheckIn: this.#environment.config.demoCheckIn,
          };

          activeStage = "application_operation";
          const execution = await candidatePack().executeTool(call.name, call.args, toolContext);
          hasSuccessfulApplicationOperation = true;
          const resultCount = getSafeResultCount(execution.result);
          run.diagnose({
            stage: activeStage,
            round,
            toolName: safeAssistantToolName(call.name, this.#packs),
            succeeded: true,
            ...(resultCount !== undefined ? { resultCount } : {}),
            ...(execution.effectCode ? { effectCode: execution.effectCode } : {}),
          });
          roundRawResults.push({ callId: call.id, name: call.name, result: execution.result });
          toolResults.push({
            callId: call.id,
            name: call.name,
            result: candidatePack().projectToolResult?.(call.name, execution.result, { maxItems: this.#maxContextItems }) ?? {},
          });

          // Application projections are generated server-side from authoritative operation results.
          // The pack's stage handlers claim an execution first (issue 04). The platform files a pending confirmation and a
          // projected surface itself, after them, under the owning pack's id (ADR 0099).
          activeStage = "projection";
          const claim = projectWithHandlers(candidatePack().stageHandlers ?? [], { toolName: call.name, args: call.args, execution }, {
            threadId,
            tx,
            pack: candidatePack(),
            environment: this.#environment,
            setStage: (stage) => { activeStage = stage; },
          });
          if (claim) {
            if (claim.surface) tx.addSurface(claim.surface, claim.fallbackMessage);
          } else if (execution.pendingActionCreated) {
            // Consequential action proposed -> create confirmation card surface
            const action = execution.pendingActionCreated;
            tx.taskState.replacedPendingAction = null;
            const surfaceId = `thread-${threadId}:pending-action:${action.id}`;
            tx.supersede(PENDING_ACTION_STAGE);
            tx.place(PENDING_ACTION_STAGE, surfaceId);

            activeStage = "a2ui";
            const a2uiMessages = renderPackSurface(candidatePack(), "pending_action", action, surfaceId);
            tx.addSurface({ surfaceId, a2uiMessages });
          } else if (execution.projectedSurface) {
            const surface = execution.projectedSurface;
            const stage = `${candidatePack().id}:${surface.kind}`;
            tx.supersede(stage);
            tx.place(stage, surface.surfaceId);
            activeStage = "a2ui";
            tx.addSurface({ surfaceId: surface.surfaceId, a2uiMessages: surface.a2uiMessages });
          }
        }

        latestRawResults = roundRawResults;
        turnRawResults = [...turnRawResults, ...roundRawResults];

        candidateHistory.push({
          role: "tool_calls",
          calls: (acceptedCalls.length > 0 ? acceptedCalls : modelResponse.toolCalls).map((call) => ({ id: call.id, name: safeAssistantToolName(call.name, this.#packs), args: acceptedCalls.some((accepted) => accepted.id === call.id) ? call.args : {} })),
          ...(modelResponse.rawStep !== undefined && this.#modelClient.projectProviderContinuation
            ? { rawStep: this.#modelClient.projectProviderContinuation(modelResponse, acceptedCalls) } : {}),
        });
        candidateHistory.push({
          role: "tool_results",
          results: acceptedCalls.length > 0 ? toolResults.filter((result) => acceptedCalls.some((call) => call.id === result.callId)) : toolResults,
        });
        activeStage = "function_result_round_trip";
        activeToolName = undefined;
      }

      if (!finalAssistantReply) {
        if (signal.aborted) throw new AssistantTurnCancelledError();
        // Run one final step to get summary reply if bounded rounds reached.
        // ADR 0106 amendment / issue 02: the one tool-free summary call takes the same timeout and deadline as a planner round.
        stopReason = "round_limit";
        const summaryTimeoutMs = nextCallTimeoutMs();
        round++;
        activeStage = "function_result_round_trip";
        const finalModelResponse = await this.#generatePlan(run, {
          systemInstruction: composeSystemInstruction(candidatePack()),
          tools: [],
          history: this.#boundedHistory(candidateHistory, candidatePack(), tx.taskState),
          turnContext: this.#turnContext(candidatePack(), savedPreferences),
          timeoutMs: summaryTimeoutMs,
          structuredOutput: { name: "assistant_reply_plan", schema: replyPlanSchema(successfulToolNames(turnRawResults)), strict: true },
          maxOutputTokens: this.#maxReplyOutputTokens,
          signal,
        });
        run.diagnose({ stage: "provider_request", round, succeeded: true });
        run.diagnose({ stage: "function_result_round_trip", round, succeeded: true });
        activeStage = "provider_response";
        run.diagnose({ stage: activeStage, round, succeeded: true });
        const lastStep = candidateHistory.at(-1);
        const latestResults = latestRawResults;
        const parsedFinalPlan = parseReplyPlan(finalModelResponse, turnRawResults);
        if (typeof parsedFinalPlan === "string") {
          run.diagnose({ stage: "provider_response", round, succeeded: false, failureClass: "MODEL_SELECTION_FAILURE", replyPlanRejectionReason: parsedFinalPlan });
        }
        const plan = typeof parsedFinalPlan === "string" ? undefined : parsedFinalPlan;
        finalAssistantReply = candidatePack().renderReply?.(
          plan,
          latestResults,
          userTextHistory.at(-1) ?? "",
          tx.taskState,
          (reason) => run.diagnose({ stage: "provider_response", round, succeeded: true, groundedReplyRejectionReason: reason }),
        )
          ?? "I can help with your current request. Please review the information shown and tell me what you need next.";
        finalClarificationKind = clarificationKindForReply(candidatePack(), plan, latestResults);
        finalQuickReplies = finalClarificationKind === undefined ? undefined : candidatePack().clarificationQuickReplies?.(tx.taskState, finalClarificationKind);
        candidateHistory.push({ role: "assistant", text: "Server reply delivered." });
      }

      if (signal.aborted) throw new AssistantTurnCancelledError();
      // Issue 57 (ADR 0106 amendment): a clarification records the closed question it asks; any other committed answer clears it.
      this.#applyOpenQuestion(tx.taskState, finalClarificationKind === undefined ? null : this.#clarificationOpenQuestion(candidatePack(), tx.taskState, finalClarificationKind) ?? null);
      if (clarifiesStay && !hasSuccessfulApplicationOperation && !discardUserInput) candidatePack().recordGuestFacts?.(originalUserText, tx.taskState, this.#environment.clock());
      // 4. Commit Transaction (Item 24)
      this.#commitHistory(thread, candidateHistory, candidatePack(), tx.taskState);
      tx.commit(thread, { state: true, tasks: true, discovery: true, lastSurfaces: tx.surfaces.length > 0 ? tx.surfaces : tx.lastSurfaces });
      recordOutcome(controlOutcome);
      // Set by the reply branch (`reply`) or the summary call after the round cap (`round_limit`), never both.
      const output: AssistantTurnOutput = {
        ok: true,
        messages: [finalAssistantReply],
        surfaces: tx.surfaces,
        tasks: this.getTaskRail(threadId),
        modelHandled: true,
        discardUserInput,
        controlOutcome,
        stopReason,
        ...(finalQuickReplies === undefined ? {} : { quickReplies: finalQuickReplies }),
      };
      // Emitted after the output is built, so nothing that could throw sits between the stop event and the return.
      emitStop();
      return output;
    } catch (error) {
      if (error instanceof AssistantTurnCancelledError || signal.aborted) {
        stopReason = "cancelled";
        emitStop();
        return cancelledOutput();
      }
      // Issue 02: the turn deadline and a rejected planner date/stay detail are stops of their own; every other failure is `error`.
      const turnDeadline = error instanceof AssistantTurnDeadlineError;
      const toolDenial = error instanceof AssistantDateProvenanceError || error instanceof AssistantDateValidationError || error instanceof AssistantStayDetailsError || error instanceof AssistantGuestRefusalError;
      stopReason = turnDeadline ? "turn_deadline" : toolDenial ? "tool_denial" : "error";
      if (error instanceof ModelRequestGuardError && (error.code === "quota_denied" || error.code === "quota_unavailable")) {
        controlOutcome = error.code === "quota_denied" ? "quota_refusal" : "guard_failure";
      } else if (error instanceof ModelRequestGuardError && error.code === "deadline_exceeded") {
        controlOutcome = "guard_failure";
      } else if (turnDeadline) {
        // The turn deadline is a server-owned limit, counted like the guard's deadline.
        controlOutcome = "guard_failure";
      } else {
        controlOutcome = "model_handling_failure";
      }
      if (!turnDeadline) run.diagnose(createFailureDiagnostic(activeStage, round, activeToolName, error));
      emitStop();
      if (hasSuccessfulApplicationOperation && tx.surfaces.length > 0) {
        // The fallback replaces the failure outcome, so this turn is counted once as the fallback.
        controlOutcome = "rejected_plan_fallback";
        recordOutcome(controlOutcome);
        const message = tx.fallbackMessage;
        candidateHistory.push({ role: "assistant", text: "Server reply delivered." });
        this.#commitHistory(thread, candidateHistory, candidatePack(), tx.taskState);
        tx.commit(thread, { state: true, tasks: true, discovery: true, lastSurfaces: tx.surfaces });
        return { ok: true, messages: [message], surfaces: tx.surfaces, tasks: this.getTaskRail(threadId), modelHandled: true, discardUserInput, controlOutcome: "rejected_plan_fallback", stopReason };
      }
      if (toolDenial) {
        // ADR 0106: a planner date the guest did not author, one that fails the stay rules, or a search missing its stay
        // details is a rejected tool call. The turn keeps the guest's message, commits no new task state, and asks the guest.
        controlOutcome = "tool_denial";
        recordOutcome(controlOutcome);
        // Issue 59 (ADR 0106): the verdict was in scope, so a date show-back was already settled on the candidate state. Carry only
        // that settled pending-date result into the committed state, so a confirmed check-in is not lost when the planner call is
        // then refused. A refused verdict never reaches here, so it still leaves pendingDate intact and commits no check-in.
        // The candidate settle above reads the guest's own words; `text` for a mixed verdict is the scoped task summary, so use
        // `originalUserText` here to read the same words and recognise the guest's "Yes". The same settle also keeps the guest's
        // stated length (issue 19), as main does for a refused planner date (issue 20 AC3).
        candidatePack().settlePendingGuestFacts?.(originalUserText, thread.taskState, this.#environment.clock());
        // Issue 20: a search missing its stay details asks the guest for the missing fact, so the guest's own facts are saved. Any other
        // refused call (a date or budget the guest did not give, a length the guest did not state) saves nothing from this turn.
        if (error instanceof AssistantStayDetailsError && !discardUserInput) candidatePack().recordGuestFacts?.(originalUserText, thread.taskState, this.#environment.clock());
        candidateHistory.push({ role: "assistant", text: "Server reply delivered." });
        this.#commitHistory(thread, candidateHistory, candidatePack(), thread.taskState);
        // A pack's guest-facing refusal carries its own sentence (ADR 0106; no guest identifier, ADR 0075).
        const clarification = error instanceof AssistantGuestRefusalError
          ? error.message
          : error instanceof AssistantStayDetailsError
            ? (candidatePack().stayDetailsClarificationFor?.(thread.taskState) ?? candidatePack().stayDetailsClarification)
            : candidatePack().dateClarification;
        // Issue 10: only the closed area check and the stay/date rejections get chips. Other guest refusals (an occupancy conflict) get none.
        const chipKind: AssistantClarificationKind | undefined = error instanceof AssistantGuestRefusalError
          ? (error.clarification === "area" ? "area" : undefined)
          : error instanceof AssistantStayDetailsError ? "stay_details" : "dates";
        const quickReplies = chipKind === undefined ? undefined : candidatePack().clarificationQuickReplies?.(thread.taskState, chipKind);
        // Issue 57 (ADR 0106 amendment): the refusal asks one question, so its closed code is recorded on the committed state. A
        // refusal with no clarification code (an occupancy conflict) leaves any open question as it was.
        if (chipKind !== undefined) {
          this.#applyOpenQuestion(thread.taskState, this.#clarificationOpenQuestion(candidatePack(), thread.taskState, chipKind) ?? null);
          const activeTask = thread.tasks.find((entry) => entry.taskId === thread.activeTaskId);
          if (activeTask) activeTask.state = thread.taskState;
        }
        return { ok: true, messages: [clarification ?? ASSISTANT_CONTROL_COPY.unavailable], surfaces: [], modelHandled: false,
          discardUserInput: false, controlOutcome, tasks: this.getTaskRail(threadId), stopReason,
          ...(quickReplies === undefined ? {} : { quickReplies }) };
      }
      recordOutcome(controlOutcome);
      // Rollback: thread is not mutated on error
      if (discardUserInput) {
        return { ok: true, messages: [ASSISTANT_CONTROL_COPY.unavailable], surfaces: [],
          modelHandled: false, discardUserInput: true, controlOutcome, tasks: this.getTaskRail(threadId), stopReason };
      }
      if (error instanceof ModelRequestGuardError) {
        return {
          ok: true,
          messages: [ASSISTANT_CONTROL_COPY.unavailable],
          surfaces: [],
          modelHandled: false,
          discardUserInput: true,
          controlOutcome,
          tasks: this.getTaskRail(threadId),
          stopReason,
        };
      }
      return {
        ok: false,
        code: "CONCIERGE_UNAVAILABLE",
        message: "The concierge is temporarily unavailable. Please try again.",
        stopReason,
        // The closed outcome this turn was already counted under is reported too, so a failed turn is never a blank reading.
        controlOutcome,
        ...((activeStage === "provider_request" || activeStage === "function_result_round_trip") && isProviderUnavailable(error)
          ? { providerUnavailable: true } : {}),
      };
    }
  }

  #diagnose(event: AssistantDiagnosticEvent): void {
    try {
      this.#onDiagnostic?.(event);
    } catch {
      // Diagnostics are observational and must never affect the authoritative flow.
    }
  }

  /** ADR 0106 amendment: closed retry metadata only. A recovered retry adds a succeeded stage diagnostic and no scope failure. */
  #recordClassifierRetry(event: ScopeClassifierRetryEvent): void {
    try {
      this.#environment.telemetry.track({ type: "assistant.classifier.retry.v1", recovered: event.recovered, classifierAttempts: event.classifierAttempts,
        firstAttemptScopeFailureReason: event.firstAttemptScopeFailureReason, classifierRetryResult: event.classifierRetryResult });
    } catch {
      // Telemetry must never affect the authoritative workflow.
    }
    if (event.recovered) {
      this.#diagnose({ stage: "provider_request", round: 0, succeeded: true, classifierAttempts: 2,
        firstAttemptScopeFailureReason: event.firstAttemptScopeFailureReason, classifierRetryResult: "recovered",
        ...(event.firstAttemptFinishReason ? { firstAttemptFinishReason: event.firstAttemptFinishReason } : {}) });
    }
  }

  #recordControlOutcome(outcome: AssistantControlOutcome, elapsedMs: number): void {
    try {
      // ADR 0075: store closed outcome codes only. Never include prompt, reply, identity, or provider error text.
      this.#environment.telemetry.track({ type: "assistant.control.outcome.v1", outcome, elapsedMs: Math.round(Math.max(0, elapsedMs)) });
    } catch {
      // Telemetry must never affect the authoritative workflow.
    }
  }

  #recordModeSuggestion(from: string, to: string): void {
    try {
      // ADR 0075 / 0079: from and to are registry-validated pack ids; no task id, text, token or guest identity.
      this.#environment.telemetry.track({ type: "assistant.mode.change.v1", from, to, reason: "suggested", tier: "C", undone: false });
    } catch { /* Observability cannot change a guest turn. */ }
  }

  /** Issue 18: true when a registered pack declares this button event (a pack's own card opener), so the shell forwards it by name. */
  acceptsPackEvent(eventName: string): boolean {
    return this.#packs.ids().some((id) => this.#packs.packFor(id)?.openActionNames?.includes(eventName) === true);
  }

  handleAssistantEvent(threadId: string, eventName: string, context: AssistantEventContext | null | undefined): AssistantTurnOutput {
    // Issue 06 (ADR 0070): every event here changes the thread (confirm, cancel, task start or switch, platform action), so a
    // second mutating event during a run is refused, not applied on top of the run's older state.
    if (this.threadBusy(threadId)) return { ok: false, code: THREAD_BUSY_CODE, message: THREAD_BUSY_MESSAGE };
    const thread = this.getThread(threadId);
    // Fail closed (issue 04 follow-up): on a task whose pack is not registered, only leaving it (a task start or switch) is allowed.
    if (eventName !== TASK_START_EVENT && eventName !== TASK_SWITCH_EVENT && this.#unregisteredActiveDomain(thread) !== undefined) {
      return { ok: false, code: "UNKNOWN_DOMAIN", message: ASSISTANT_CONTROL_COPY.unregisteredTask };
    }
    const tx = new TurnTransaction(thread);

    if (eventName === TASK_START_EVENT || eventName === TASK_SWITCH_EVENT) {
      const previousTaskState = tx.taskState;
      const applied = this.#applyTaskTool(
        eventName === TASK_SWITCH_EVENT ? "switch_task" : "start_task",
        { domain: context?.domain, taskId: context?.taskId },
        tx.tasks,
        thread.activeTaskId,
        tx.taskState,
        { activeSurfaces: tx.activeSurfaces, supersededSurfaces: tx.supersededSurfaces, lastSurfaces: tx.lastSurfaces },
      );
      const error = applied.result.error;
      if (typeof error === "string") {
        return { ok: false, code: error, message: String(applied.result.message ?? "That task could not be opened.") };
      }
      // ADR 0074: the proposal of the task the guest left is removed. No guard is needed: a refused switch returns before this line,
      // and a same-task switch rewrites that task's stored state from the committed state (#syncActiveTask below), so the removal
      // is then overwritten. Removing a guard here changes no behaviour (issue 03 Comments).
      replacePendingProposal(previousTaskState, "task_switched");
      tx.taskState = applied.state;
      tx.activeSurfaces = applied.workspace.activeSurfaces;
      tx.supersededSurfaces = applied.workspace.supersededSurfaces;
      tx.lastSurfaces = applied.workspace.lastSurfaces;

      tx.activeTaskId = applied.activeTaskId;
      tx.commit(thread, { state: true, tasks: true, discovery: false, lastSurfaces: tx.lastSurfaces });

      const activeDomain = tx.tasks.find((task) => task.taskId === applied.activeTaskId)?.domain;
      const activeLabel = (activeDomain ? this.#packs.packFor(activeDomain) : undefined)?.label ?? "new";
      const message = eventName === TASK_SWITCH_EVENT
        ? `Switched to your ${activeLabel} task.`
        : `Started a ${activeLabel} task.`;

      return {
        ok: true,
        messages: [message],
        surfaces: tx.lastSurfaces,
        tasks: this.getTaskRail(threadId),
      };
    }

    const actionTask = tx.tasks.find((task) => task.taskId === thread.activeTaskId);
    const actionPack = actionTask ? this.#packs.packFor(actionTask.domain) : undefined;
    if (actionPack?.platformActionNames?.includes(eventName)) {
      const activeTask = actionTask;
      const pack = actionPack;
      // Platform action surfaces are filed under the owning pack's id (the generic projected-surface path).
      const checkoutStage = `${pack.id}:checkout`;
      const activeSurfaceId = tx.activeSurfaces.get(checkoutStage);
      // ADR 0099 section 3: a pack runs only the platform actions it names, in its own namespace (`<pack id>.`), through its own
      // handler, on its own surface. The check is per pack, so no pack can run another pack's action.
      const ownNamespace = eventName.startsWith(`${pack.id}.`);
      if (!ownNamespace || !activeTask || !pack?.handlePlatformAction || !activeSurfaceId || context?.surfaceId !== activeSurfaceId || context.taskId !== activeTask.taskId) {
        return { ok: false, code: "STALE_SURFACE", message: "That checkout confirmation is no longer active." };
      }
      const result = pack.handlePlatformAction({
        actionName: eventName,
        context: { proposalId: context.proposalId, taskId: activeTask.taskId, expectedVersion: context.expectedVersion, cartVersion: context.cartVersion, confirmedTotalKobo: context.confirmedTotalKobo, surfaceId: activeSurfaceId },
        principal: this.#environment.guestPrincipal(),
        taskId: activeTask.taskId,
        activeSurfaceId,
      });
      if (!result.ok) return { ok: false, code: result.code, message: result.message };
      tx.supersede(checkoutStage);
      const resultSurfaces = result.surface ? [result.surface] : [];
      if (result.surface) {
        tx.place(checkoutStage, result.surface.surfaceId);
        tx.surfaces.push(result.surface);
      }
      tx.commit(thread, { state: false, tasks: false, discovery: false, lastSurfaces: resultSurfaces.length > 0 ? resultSurfaces : tx.lastSurfaces });
      return { ok: true, messages: [result.message], surfaces: resultSurfaces, tasks: this.getTaskRail(threadId) };
    }

    if (eventName === ASSISTANT_CONFIRM_ACTION_EVENT || eventName === ASSISTANT_CANCEL_ACTION_EVENT) {
      // ADR-0074: only the current authoritative surface retains action authority.
      // ADR 0074, issue 18 AC6/AC7: the card's id is derived from the persisted pending action, so a cold restore re-keys it rather
      // than relying on the turn's in-memory stage map (which a restored app does not hold).
      const pendingForSurface = tx.taskState.pendingAction;
      const activeSurfaceId = pendingForSurface ? pendingActionSurfaceId(threadId, pendingForSurface.id) : undefined;
      if (!activeSurfaceId || context?.surfaceId !== activeSurfaceId) {
        return { ok: false, code: "STALE_SURFACE", message: "That action is no longer active." };
      }
    }

    if (eventName === ASSISTANT_CANCEL_ACTION_EVENT) {
      if (!tx.taskState.pendingAction || tx.taskState.pendingAction.id !== context?.actionId) {
        return { ok: false, code: "STALE_SURFACE", message: "That action is no longer active." };
      }
      tx.clearPendingAction();
      tx.supersede(PENDING_ACTION_STAGE);
      tx.commit(thread, { state: true, tasks: false, discovery: false, lastSurfaces: tx.lastSurfaces });

      return {
        ok: true,
        messages: ["Action cancelled."],
        surfaces: [],
        tasks: this.getTaskRail(threadId),
      };
    }

    if (eventName === ASSISTANT_CONFIRM_ACTION_EVENT) {
      const action = tx.taskState.pendingAction;
      if (!action || action.id !== context?.actionId || action.executed) {
        return { ok: false, code: "STALE_SURFACE", message: "That action is no longer active." };
      }

      // A confirmation that throws (not a stale proposal) has already dropped and committed the proposal; the event returns the closed
      // unavailable code rather than throwing out of the shell.
      let execution: PendingActionOutcome;
      try {
        execution = this.#executePendingAction(threadId, action, tx);
      } catch {
        return { ok: false, code: "CONCIERGE_UNAVAILABLE", message: PENDING_ACTION_UNAVAILABLE_MESSAGE };
      }

      if (!execution.ok) {
        return { ok: false, code: execution.code, message: execution.message };
      }

      tx.commit(thread, { state: true, tasks: false, discovery: false, lastSurfaces: execution.surfaces.length > 0 ? execution.surfaces : tx.lastSurfaces });

      return {
        ok: true,
        messages: [execution.message],
        surfaces: execution.surfaces,
        tasks: this.getTaskRail(threadId),
      };
    }

    // Issue 18 (ADR 0099, 0074, 0106): a pack's own button opens the pack's own confirmation card, routed by the event name the pack
    // declares. No planner call. The pack checks the pressed surface is current; the runtime only places the card it returns.
    const opener = this.#packs.ids().map((id) => this.#packs.packFor(id)).find((candidate) => candidate?.openActionNames?.includes(eventName));
    if (opener?.handleOpenAction) {
      const opened = opener.handleOpenAction({
        actionName: eventName,
        context: (context ?? {}) as Record<string, unknown>,
        taskState: tx.taskState,
        threadId,
        now: this.#environment.clock(),
      });
      if (!opened.ok) return { ok: false, code: opened.code, message: opened.message };
      const surfaceId = pendingActionSurfaceId(threadId, opened.pendingAction.id);
      tx.taskState.replacedPendingAction = null;
      tx.taskState.pendingAction = opened.pendingAction;
      tx.supersede(PENDING_ACTION_STAGE);
      tx.place(PENDING_ACTION_STAGE, surfaceId);
      const surface = { surfaceId, a2uiMessages: renderPackSurface(opener, "pending_action", opened.pendingAction, surfaceId) };
      tx.commit(thread, { state: true, tasks: false, discovery: false, lastSurfaces: [surface] });
      return { ok: true, messages: [opened.message], surfaces: [surface], tasks: this.getTaskRail(threadId) };
    }

    return { ok: false, code: "UNSUPPORTED_EVENT", message: "Unknown assistant action." };
  }

  /**
   * ADR 0106: the control outcome the registered packs imply for this reply. Every registered pack is asked, in registry order, and
   * the first defined answer wins, as the platform always checked the results regardless of the active task.
   */
  #replyControlOutcome(results: readonly AssistantToolResult[]): AssistantControlOutcome | undefined {
    for (const id of this.#packs.ids()) {
      const outcome = this.#packs.packFor(id)?.replyControlOutcome?.(results);
      if (outcome !== undefined) return outcome;
    }
    return undefined;
  }

  /** The shell task rail: each task's domain, label, status, active flag and badge, in task order. */
  getTaskRail(threadId: string): readonly AssistantTaskRailEntry[] {
    const thread = this.#threads.get(threadId);
    if (!thread) return [];
    return thread.tasks.map((task) => {
      const pack = this.#packs.packFor(task.domain);
      const summary = pack?.taskSummary(task.state);
      return {
        taskId: task.taskId,
        domain: task.domain,
        domainLabel: pack?.label ?? task.domain,
        status: summary?.status ?? "",
        ...(summary?.tone === undefined ? {} : { tone: summary.tone }),
        active: task.taskId === thread.activeTaskId,
        ...(task.badge > 0 ? { badge: task.badge } : {}),
        ...(task.taskId === thread.activeTaskId && hasOpenProposal(thread) ? { proposalOpen: true as const } : {}),
      };
    });
  }

  /** Registered packs for platform composition (e.g. planRows). */
  registeredPacks(): readonly AssistantDomainPack[] {
    return this.#packs.ids().map((id) => this.#packs.packFor(id)).filter((pack): pack is AssistantDomainPack => pack !== undefined);
  }

  /** Registered verticals for starter cards and mode choices (only meaningful with more than one domain). */
  registeredVerticals(): readonly AssistantVertical[] {
    return this.#packs.ids().map((id) => {
      const pack = this.#packs.packFor(id);
      return {
        domain: id,
        label: pack?.label ?? id,
        ...(pack?.starterDescription === undefined ? {} : { description: pack.starterDescription }),
        ...(pack?.presentation === undefined ? {} : { presentation: pack.presentation }),
      };
    });
  }

  /** Records an async event against a background task: it gets a badge and the open workspace is untouched. */
  recordTaskEvent(threadId: string, taskId: string): { ok: boolean; code?: string; message?: string } {
    if (this.threadBusy(threadId)) return { ok: false, code: THREAD_BUSY_CODE, message: THREAD_BUSY_MESSAGE };
    const thread = this.#threads.get(threadId);
    if (!thread) return { ok: false, code: "UNKNOWN_THREAD", message: "Unknown conversation." };
    if (taskId === thread.activeTaskId) {
      return { ok: false, code: "ACTIVE_TASK", message: "The open task is not a background task." };
    }
    const task = thread.tasks.find((candidate) => candidate.taskId === taskId);
    if (!task) return { ok: false, code: "UNKNOWN_TASK", message: "That task is not in this conversation." };
    task.badge += 1;
    return { ok: true };
  }

  #executePendingAction(
    threadId: string,
    action: PendingAssistantAction,
    tx: TurnTransaction,
  ): PendingActionOutcome {
    if (action.executed) {
      return { ok: false, code: "STALE_SURFACE", message: "This action was already executed." };
    }
    // ADR-0070/ADR-0074/ADR-0075: interaction authority is scoped and expires fail closed.
    const thread = this.#threads.get(threadId);
    const expiresAt = Date.parse(action.expiresAt);
    const identityMatches = action.threadId === threadId
      && !!thread
      && action.guestActorId === thread.guestActorId
      && action.tenantId === thread.tenantId;
    if (!identityMatches || !Number.isFinite(expiresAt)) {
      // A foreign or malformed action is refused and never cleared (fail closed).
      return { ok: false, code: "STALE_SURFACE", message: "This action has expired or is no longer authorized." };
    }
    if (expiresAt <= this.#environment.clock().getTime()) {
      // Issue 14 (ADR 0070, 0074, 0106): an expired action of this thread, guest and tenant is cleared and its card superseded in
      // the turn transaction, so the guest is not stuck on a refusal. The cancel path clears the same way.
      tx.clearPendingAction();
      tx.supersede(PENDING_ACTION_STAGE);
      this.#commitDroppedProposal(threadId, tx);
      this.#expiredPendingClears.add(threadId);
      return { ok: false, code: "STALE_SURFACE", message: "This action has expired or is no longer authorized." };
    }

    tx.supersede(PENDING_ACTION_STAGE);

    // Issue 04: the pack's confirm handler for this kind runs only after the checks above (ADR 0070, 0074, 0075).
    const pack = this.#packForThread(threadId);
    if (!pack) return { ok: false, code: "UNKNOWN_DOMAIN", message: ASSISTANT_CONTROL_COPY.unregisteredTask };
    const handler = pack.stageHandlers?.find((candidate) => candidate.confirms === action.type);
    if (!handler?.confirm) {
      return { ok: false, code: "UNSUPPORTED_ACTION", message: "Unsupported action." };
    }
    let outcome: PendingActionOutcome;
    try {
      outcome = handler.confirm(action, { threadId, tx, pack, environment: this.#environment, setStage: () => undefined });
    } catch (error) {
      // Issue 06: the proposal is dropped on every throw, so the same Yes cannot retry it (a side effect may already have run).
      tx.clearPendingAction();
      tx.supersede(PENDING_ACTION_STAGE);
      if (!(error instanceof AssistantStaleProposalError)) {
        // Any other throw is not a stale proposal and is never reported as one. The drop is committed, then the error propagates
        // to the turn or event boundary, which returns the closed unavailable code.
        this.#commitDroppedProposal(threadId, tx);
        throw error;
      }
      outcome = { ok: false, code: "STALE_SURFACE", message: error.message };
    }
    // A failed confirmation that dropped the proposal (for example a unit refusal) commits the drop here. The caller returns the
    // failure without committing, so without this the thread would keep the proposal the handler had just removed.
    if (!outcome.ok && tx.taskState.pendingAction === null) this.#commitDroppedProposal(threadId, tx);
    return outcome;
  }

  /**
   * Issue 16 AC2 (ADR 0099, ADR 0106): runs the one server-chosen tool a pack asks for, with the checks a planner call gets: the pack's
   * precondition, the offered schema, the stage handlers that file the surface. It returns the reply copy the surface carries, or
   * undefined when any check refuses (no surface is filed then). Read-only tools only reach here (the pack names them).
   */
  async #runServerTool(
    threadId: string,
    tx: TurnTransaction,
    pack: AssistantDomainPack,
    call: { readonly name: string; readonly args: Record<string, unknown> },
    context: Pick<AssistantToolContext, "userTextHistory" | "currentTurnDates">,
  ): Promise<string | undefined> {
    if (pack.validateToolCall(call.name, call.args, tx.taskState)) return undefined;
    const schemaTool = pack.toolDefinition?.(call.name);
    if (!schemaTool || findToolArgumentViolation(schemaTool.parametersSchema, call.args)) return undefined;
    try {
      const toolContext: AssistantToolContext = {
        environment: this.#environment,
        taskState: tx.taskState,
        threadId,
        taskId: tx.activeTaskId,
        requestedArguments: call.args,
        now: this.#environment.clock(),
        demoCheckIn: this.#environment.config.demoCheckIn,
        ...context,
      };
      const execution = await pack.executeTool(call.name, call.args, toolContext);
      const claim = projectWithHandlers(pack.stageHandlers ?? [], { toolName: call.name, args: call.args, execution }, {
        threadId,
        tx,
        pack,
        environment: this.#environment,
        setStage: () => undefined,
      });
      if (!claim?.surface) return undefined;
      tx.addSurface(claim.surface, claim.fallbackMessage);
      return claim.fallbackMessage ?? "";
    } catch {
      // The read-only tools a pack names do not change state before they can fail, so a refusal leaves nothing to undo.
      return undefined;
    }
  }

  /** Commits a dropped proposal to the thread, so a later Yes cannot retry it. */
  #commitDroppedProposal(threadId: string, tx: TurnTransaction): void {
    const thread = this.#threads.get(threadId);
    if (thread) tx.commit(thread, { state: true, tasks: false, discovery: false, lastSurfaces: tx.lastSurfaces });
  }
}

/**
 * ADR 0099 / ADR 0106 (issues 10, 09): the chips for a reply. The pack names a clarification its own results carry (a held location
 * question); otherwise a typed `clarify_stay` reply gets the plan chips. Anything else gets none.
 */
function clarificationKindForReply(
  pack: AssistantDomainPack,
  plan: AssistantReplyPlan | undefined,
  results: readonly AssistantToolResult[],
): AssistantClarificationKind | undefined {
  return pack.replyClarificationKind?.(results) ?? (plan?.kind === "clarify_stay" ? "plan" : undefined);
}

function getSafeResultCount(result: unknown): number | undefined {
  if (typeof result !== "object" || result === null || !("resultCount" in result)) return undefined;
  const count = result.resultCount;
  return typeof count === "number" && Number.isSafeInteger(count) && count >= 0 ? count : undefined;
}

function safeAssistantToolName(name: string, packs?: AssistantPackRegistry): string {
  return PLATFORM_TASK_TOOL_NAMES.includes(name) || packs?.ids().some((id) => packs.packFor(id)?.toolNames.includes(name)) === true ? name : "unknown_tool";
}

function createFailureDiagnostic(
  stage: AssistantDiagnosticStage,
  round: number,
  toolName: string | undefined,
  error: unknown,
): AssistantDiagnosticEvent {
  const record = typeof error === "object" && error !== null ? error as Record<string, unknown> : undefined;
  const statusCandidate = record?.status ?? record?.statusCode;
  const codeCandidate = record?.code;
  const safeStatus = typeof statusCandidate === "number"
    && Number.isSafeInteger(statusCandidate)
    && statusCandidate >= 100
    && statusCandidate <= 599
    ? statusCandidate
    : undefined;
  const safeCode = typeof codeCandidate === "string" && new Set(["RATE_LIMITED"]).has(codeCandidate)
    ? codeCandidate
    : undefined;
  return {
    stage,
    round,
    succeeded: false,
    ...(toolName ? { toolName } : {}),
    errorClass: error instanceof Error && ["Error", "TypeError", "RangeError", "SyntaxError", "APIError", "APIConnectionError", "RateLimitError", "AssistantDateProvenanceError", "AssistantDateValidationError", "ModelRequestGuardError"].includes(error.constructor.name) ? error.constructor.name : "UNKNOWN_ERROR",
    failureClass: classifyFailure(stage, error),
    ...(safeStatus !== undefined ? { providerStatusCode: safeStatus } : {}),
    ...(safeCode !== undefined ? { providerErrorCode: safeCode } : {}),
  };
}

function classifyFailure(stage: AssistantDiagnosticStage, error: unknown): AssistantFailureClass {
  // ADR 0106: a local quota refusal stopped the call before transport; it is neither a model selection nor a provider fault.
  if (error instanceof ModelRequestGuardError && error.code === "quota_denied") return "QUOTA_REFUSED";
  const errorClass = error instanceof Error ? error.constructor.name : "";
  const providerStatus = typeof error === "object" && error !== null && "status" in error
    && typeof error.status === "number";
  if ((stage === "provider_request" || stage === "function_result_round_trip")
    && (errorClass === "APIConnectionError" || errorClass === "RateLimitError" || errorClass === "APIError" || providerStatus)) {
    return "PROVIDER_TRANSPORT_FAILURE";
  }
  switch (stage) {
    case "provider_response":
      return "MODEL_SELECTION_FAILURE";
    case "application_operation":
      return "APPLICATION_OPERATION_FAILURE";
    case "projection":
      return "PROJECTION_FAILURE";
    case "a2ui":
      return "A2UI_FAILURE";
    case "weaver":
      return "WEAVER_FAILURE";
    default:
      return "MODEL_SELECTION_FAILURE";
  }
}
