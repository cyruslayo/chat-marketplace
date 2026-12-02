import type { AssistantToolDefinition, AssistantToolResult } from "./assistant-model.js";
import type { GuestAccountPreferences } from "../../../../packages/platform-core/src/accounts/preferences.js";
import type { AssistantStageHandler } from "./assistant-stage-handler.js";
import type { ConciergeIntent, ScopeAssessment, ScopeContext } from "./scope-classifier.js";
import type { AssistantTaskState, AssistantTurnSurface, OpenQuestion } from "./assistant-state.js";
import type { GuestQuickReply } from "../concierge.js";
import type { PendingAssistantAction } from "./pending-actions.js";
import type { LocalGuestEnvironment } from "../fixture.js";
import type { CommandPrincipal } from "../../../../packages/platform-core/src/envelope.js";
import { MAX_PLANNER_TOOL_ROUNDS } from "../turn-budget.js";
import { validateModePresentation, type ModePresentation } from "../../../web-agent/src/guest-content.js";
export type { ModePresentation } from "../../../web-agent/src/guest-content.js";
export type { ComposedPlanRows, PlanRow, PlanRowGroup, PlanRowNextStep, PlanRowScope, PlanRowStatus, PlanRowTone, PlanRowsDiagnostic } from "./plan-rows.js";
import type { GroundedReplyRejectionReason } from "./grounded-reply-guard.js";

/**
 * The platform half of the concierge agent (ADR 0099: the platform owns the Agent; a pack
 * supplies its prompt section, tools and surfaces). Everything here is domain-agnostic; the
 * shortlet pack lives in `shortlet-assistant-pack.ts`.
 */

/** Bounded tool rounds: the loop never runs longer than this. The value is shared with the browser's turn budget. */
export const MAX_ASSISTANT_TOOL_ROUNDS = MAX_PLANNER_TOOL_ROUNDS;

/** The domain-agnostic preamble the runtime prefixes to every pack's prompt section. It names no domain: the pack's section carries the identity (ADR 0107 decision 8). */
export const ASSISTANT_PLATFORM_PREAMBLE = `You are the platform's concierge.
Use tools for current facts and actions. When you have no tool call, return only the requested typed reply plan. Do not write guest-facing prose.`;

export interface AssistantToolPreconditionFailure {
  readonly code: "invalid_tool_for_state" | "invalid_reference" | "invalid_arguments";
  readonly message: string;
}

export interface AssistantToolContext {
  readonly environment: LocalGuestEnvironment;
  readonly taskState: AssistantTaskState;
  readonly threadId: string;
  readonly taskId: string;
  readonly userTextHistory: readonly string[];
  /** Issue 09 (ADR 0099): the arguments as the model sent them, before the pack's normalization. The pack reads its own closed words from them. */
  readonly requestedArguments?: Readonly<Record<string, unknown>>;
  readonly currentTurnDates?: { readonly checkIn?: string; readonly checkOut?: string };
  readonly now: Date;
  readonly demoCheckIn: string;
  readonly onSearchExecuted?: (filters: {
    location: string;
    neighbourhood?: string;
    checkIn: string;
    checkOut: string;
    partySize: number;
  }) => { readonly surfaceId: string; readonly artifactId: string; readonly unitProjections: readonly unknown[] };
}

export const ASSISTANT_CONTROL_OUTCOMES = [
  "scope_redirect", "scope_unavailable", "quota_refusal", "guard_failure", "rejected_plan_fallback",
  "support_guidance", "no_current_booking", "successful_model_handling", "model_handling_failure", "tool_denial",
] as const;
export type AssistantControlOutcome = typeof ASSISTANT_CONTROL_OUTCOMES[number];

/** ADR 0106/0079: a closed code for one application effect this turn produced. Diagnostics only. */
export type AssistantToolEffectCode = "request_draft_created_availability_checked_not_reserved";

/** Issue 13a (ADR 0106, 2 Nov 2026; ADR 0080): a nights or party change the planner's search call asks for while a Request Draft is open. */
export interface DraftRevisionRequest {
  readonly draftId: string;
  readonly checkIn: string;
  readonly nights: number;
  readonly partySize: number;
  readonly city: string;
  readonly neighbourhood?: string;
}

export interface AssistantToolExecutionResult {
  readonly result: Record<string, unknown>;
  readonly updatedTaskState: AssistantTaskState;
  readonly pendingActionCreated?: PendingAssistantAction;
  readonly discoveryArtifact?: { readonly id: string };
  readonly searchSurfacePayload?: { readonly surfaceId: string; readonly a2uiMessages: readonly unknown[] };
  readonly requestDraftSurface?: { readonly draftId: string; readonly surfaceId: string; readonly a2uiMessages: readonly unknown[] };
  readonly projectedSurface?: { readonly kind: "discovery" | "cart" | "checkout" | "order"; readonly surfaceId: string; readonly a2uiMessages: readonly unknown[] };
  /** Diagnostics only: the closed effect code of this execution, set by the pack that ran it (issue 04). */
  readonly effectCode?: AssistantToolEffectCode;
  /** Issue 13a: set when the call is a draft revision, so no search ran and the draft stage quotes the change. */
  readonly draftRevision?: DraftRevisionRequest;
}

export interface AssistantSurfaceMessages {
  readonly surfaceId: string;
  readonly a2uiMessages: readonly unknown[];
}

/** Closed model choice. Facts and guest wording stay in the active pack. */
export type AssistantReplyPlanKind = "show_results" | "show_details" | "compare" | "explain_price" | "show_status" | "propose_action" | "clarify_stay" | "redirect" | "support_guidance";

export interface AssistantReplyPlan {
  readonly kind: AssistantReplyPlanKind;
  readonly references: readonly string[];
  readonly reply?: string;
}

/**
 * Issue 10 (ADR 0099): which clarification the runtime is about to return. `stay_details` and `dates` are rejected tool calls,
 * `area` is an unknown area refused by the pack, and `plan` is a typed `clarify_stay` reply.
 */
export type AssistantClarificationKind = "stay_details" | "dates" | "area" | "plan" | "location" | "date";

/** One task's place in the shell task rail: a domain label plus its current step. */
export interface AssistantTaskSummary {
  readonly label: string;
  readonly status: string;
  readonly tone?: "info" | "success" | "warning" | "danger";
}

/**
 * A domain pack for the concierge agent: its prompt section, its tools and its projections.
 * The runtime composes the instruction from the platform preamble plus the active pack's
 * section and exposes only the active pack's tools (ADR 0073/0099).
 */
export interface AssistantDomainPack {
  readonly id: string;
  /** The vertical's display name, e.g. "Stays" or "Shop" (ADR 0077: one copy source). */
  readonly label: string;
  /** One line for the vertical starter card; omitted when there is no starter. */
  readonly starterDescription?: string;
  readonly promptSection: string;
  readonly scopeDescription?: string;
  /** Fixed guest copy that asks for dates in a supported form when a planner date is not guest-authored (ADR 0106). */
  readonly dateClarification?: string;
  /** Fixed guest copy that asks for missing stay details (nights, party size) when a planner search omits them (ADR 0106). */
  readonly stayDetailsClarification?: string;
  /** Optional state-aware clarification copy that asks only for the missing stay detail(s). */
  readonly stayDetailsClarificationFor?: (state: AssistantTaskState) => string;
  /** Canonical structured location values; external narrative is excluded. */
  readonly scopeLocations?: readonly string[];
  /** Words that signal the user is asking for this domain, used by the router. */
  readonly intentKeywords: readonly string[];
  readonly toolNames: readonly string[];
  /** Pack-owned mapping from validated turn intents to tools. Missing maps grant no pack tools. */
  readonly toolIntentMap?: Readonly<Partial<Record<ConciergeIntent, readonly string[]>>>;
  /** Full declared schema for a pack tool, including tools unavailable in the current state. */
  toolDefinition?(name: string): AssistantToolDefinition | undefined;
  /** Domain-owned consequential action names routed to this pack's platform command adapter. */
  readonly platformActionNames?: readonly string[];
  toolsForState(taskState: AssistantTaskState): readonly AssistantToolDefinition[];
  validateToolCall(name: string, args: Record<string, unknown>, taskState: AssistantTaskState): AssistantToolPreconditionFailure | undefined;
  /**
   * ADR 0099 / ADR 0106 (issue 08): maps a guest's own words in an offered tool's arguments to the pack's closed values, before the
   * exact-schema check. Undefined means no mapping. It never grants access and never widens the schema.
   */
  normalizeToolArguments?(name: string, args: Record<string, unknown>): Record<string, unknown>;
  /**
   * Issue 10 (ADR 0099, 0106): the one-tap replies for a clarification, from the committed task state. The runtime only passes them
   * on: it never adds chips to a scope, support or redirect reply. Undefined adds no chips.
   */
  clarificationQuickReplies?(taskState: AssistantTaskState, kind: AssistantClarificationKind): readonly GuestQuickReply[] | undefined;
  /**
   * Issue 57 (ADR 0106 amendment): the closed open-question code a clarification asks, from the committed task state and the
   * clarification kind. The runtime stores it so a terse answer can be read against it. Undefined adds no code.
   */
  clarificationOpenQuestion?(taskState: AssistantTaskState, kind: AssistantClarificationKind): OpenQuestion | undefined;
  /** Issue 57/59: the fixed copy that re-asks a closed open question. Provided by the pack so the runtime imports no web-agent copy. */
  openQuestionCopy?(code: OpenQuestion): string;
  /** Issue 59 (ADR 0106 amendment): the chips that answer a closed open question, from the committed task state. Undefined adds none. */
  openQuestionQuickReplies?(taskState: AssistantTaskState, code: OpenQuestion): readonly GuestQuickReply[] | undefined;
  /** Issue 59 (ADR 0106 amendment): stage-appropriate recovery chips when a turn is not understood and no question is held. */
  recoveryQuickReplies?(taskState: AssistantTaskState): readonly GuestQuickReply[] | undefined;
  /**
   * Issue 09 (ADR 0099): the clarification a turn's successful results ask for, when the pack's own result says so (for example a
   * location question held as pending). The runtime then offers that clarification's chips. Undefined keeps the plan's own chips.
   */
  replyClarificationKind?(results: readonly AssistantToolResult[]): AssistantClarificationKind | undefined;
  executeTool(name: string, args: Record<string, unknown>, context: AssistantToolContext): AssistantToolExecutionResult | Promise<AssistantToolExecutionResult>;
  /**
   * Issue 04 (ADR 0106, 2 Nov 2026, ADR 0099): settles the pack's pending guest-date show-back on the candidate task state, before the
   * turn is classified. Pure over that state; the runtime calls it once per guest turn.
   */
  settlePendingGuestFacts?(text: string, taskState: AssistantTaskState, now: Date): void;
  /** Issue 20 (ADR 0106, amended 8 Nov 2026): saves the stay facts the guest's own words give on an in-scope turn. Never a planner proposal. */
  recordGuestFacts?(text: string, taskState: AssistantTaskState, now: Date): void;
  /** Pack-owned minimal facts for model history. Raw execution results remain local to the platform. */
  projectToolResult?(name: string, result: Record<string, unknown>, limits: { readonly maxItems: number }): Record<string, unknown>;
  /** Canonical bounded facts used when older operation pairs leave retained history. */
  projectStateSummary?(taskState: AssistantTaskState, limits: { readonly maxItems: number }): Record<string, unknown>;
  /**
   * Issue 03 (ADR 0099): one line of per-turn context for the classifier and planner, built from the turn clock (for example
   * today's date). It goes only into per-turn request context, never the system instruction (prompt cache), and it grants no
   * authority (ADR 0106). Undefined adds nothing.
   */
  turnContext?(now: Date, options?: { readonly savedPreferences?: GuestAccountPreferences | null }): string | undefined;
  /** Where a task in this domain is right now, for the shell task rail. */
  taskSummary(taskState: AssistantTaskState): AssistantTaskSummary;
  /** Rules 02 / ADR 0099 decision 5: redacted, link-only rows for the guest's list ("Your stays" / "Your plans"). */
  planRows?(scope: import("./plan-rows.js").PlanRowScope, now: Date): Promise<readonly import("./plan-rows.js").PlanRow[]> | readonly import("./plan-rows.js").PlanRow[];
  /** Projections the runtime renders for this pack's authoritative results. */
  discoverySurface(artifact: unknown, surfaceId: string): readonly unknown[];
  unitDetailSurface(input: { readonly unitId: string; readonly checkIn: string; readonly checkOut: string; readonly surfaceId: string }): readonly unknown[];
  /**
   * The five booking-stage renderers are optional (issue 03a). Read them through `renderPackSurface`: a pack that declares `surfaces`
   * gets only those, and a pack without them and without the legacy method renders nothing.
   */
  pendingActionSurface?(action: PendingAssistantAction, surfaceId: string): readonly unknown[];
  bookingRequestSurface?(artifact: unknown, surfaceId: string): readonly unknown[];
  conditionalOfferSurface?(artifact: unknown, surfaceId: string): readonly unknown[];
  cardPaymentSurface?(artifact: unknown, surfaceId: string): readonly unknown[];
  bookingContractSurface?(artifact: unknown, surfaceId: string): readonly unknown[];
  /**
   * ADR 0107 decisions 1 and 3 (issue 03a): the mode this pack presents as. Validated at registration with `validateModePresentation`;
   * the model never writes it. Undefined registers the pack without a presentation.
   */
  readonly presentation?: ModePresentation;
  /**
   * ADR 0074 / ADR 0099 (issue 03a): renderers keyed by a stage kind the pack declares (see `PACK_SURFACE_KINDS`). A pack that declares
   * this map gets only these renderers; an undeclared kind renders nothing and never falls through to a legacy method.
   */
  readonly surfaces?: Readonly<Record<string, (artifact: unknown, surfaceId: string) => readonly unknown[]>>;
  /** Issue 03a (ADR 0099): the pack's own initial task state. Pack-owned; the platform never reads its fields. */
  initialState?(): unknown;
  /** Issue 03a: parses a restored state. Returns undefined for any unknown shape; it never coerces (ADR 0075 minimal projection). */
  parseState?(value: unknown): unknown;
  /** Issue 03a: the task rail summary of a pack-owned state. Undefined when the state does not parse. */
  stateSummary?(state: unknown): AssistantTaskSummary | undefined;
  /** Issue 03a (ADR 0106 scope): facts about the stays-shaped task state the classifier may see. They add classifier input, not authority. */
  scopeFacts?(state: AssistantTaskState): Readonly<Record<string, boolean>>;
  /** Issue 03a (ADR 0074): whether the task state is at risk. Absent means at risk (fail closed). Issue 03f consumes it. */
  atRisk?(state: AssistantTaskState): boolean;
  /** Validates references and renders a reply from current server-owned operation data. */
  renderReply?(
    plan: AssistantReplyPlan | undefined,
    results: readonly AssistantToolResult[],
    latestUserText: string,
    taskState?: AssistantTaskState,
    onGroundedReplyRejected?: (reason: GroundedReplyRejectionReason) => void,
  ): string;
  /** A control outcome the pack's current results imply for a reply (for example no current booking). Undefined keeps the runtime's outcome. */
  replyControlOutcome?(results: readonly AssistantToolResult[]): AssistantControlOutcome | undefined;
  /**
   * ADR 0099 / ADR 0106 (issue 12): a pack may answer a validated turn from its own task state. The runtime calls it after the scope
   * verdict and before any planner round, so a returned reply runs no planner call and no tool. The verdict is the only input the
   * model supplies; the stage and the copy come from the pack. Undefined leaves the turn to the planner as before. It must not
   * change the task state.
   */
  answerValidatedTurn?(turn: { readonly intents: readonly ConciergeIntent[]; readonly slots: ScopeAssessment["slots"]; readonly taskState: AssistantTaskState }): string | undefined;
  /**
   * Issue 16 AC2 (ADR 0099, ADR 0106): one server-chosen tool call for a validated turn, with no planner round. The runtime runs it
   * through the same checks as a planner call (preconditions, the offered schema, the stage handlers). Undefined means no call.
   */
  serverToolTurn?(turn: { readonly intents: readonly ConciergeIntent[]; readonly text: string; readonly taskState: AssistantTaskState }): { readonly name: string; readonly args: Record<string, unknown> } | undefined;
  /** Issue 04: the pack's stage handlers, called in order for each authoritative execution and for confirmed pending actions. */
  readonly stageHandlers?: readonly AssistantStageHandler[];
  /**
   * ADR 0074 (issue 04 decision b): whether an open proposal still names the stay this pack's search holds. A pack that does not
   * supply it is treated as not authorising the proposal (fail closed, see pendingProposalAuthorised).
   */
  proposalStillAuthorised?(action: PendingAssistantAction, taskState: AssistantTaskState): boolean;
  /** Re-reads authoritative truth before a proposed booking request is confirmed. */
  revalidateProposal(action: PendingAssistantAction): { readonly ok: true } | { readonly ok: false; readonly code: string; readonly message: string };
  /** Optional pack-owned command adapter; the pack must route through the platform ActionSpec gate. */
  /** Issue 18: button events a pack opens its own confirmation card from, routed by name (no planner call). */
  readonly openActionNames?: readonly string[];
  handleOpenAction?(input: {
    readonly actionName: string;
    readonly context: Record<string, unknown>;
    readonly taskState: AssistantTaskState;
    readonly threadId: string;
    readonly now: Date;
  }): { readonly ok: true; readonly pendingAction: PendingAssistantAction; readonly message: string } | { readonly ok: false; readonly code: string; readonly message: string };
  handlePlatformAction?(input: { readonly actionName: string; readonly context: Record<string, unknown>; readonly principal: CommandPrincipal; readonly taskId: string; readonly activeSurfaceId?: string }): { readonly ok: true; readonly message: string; readonly surface?: AssistantTurnSurface } | { readonly ok: false; readonly code: string; readonly message: string };
}

/**
 * ADR 0074: no open proposal is authorised by default. With no proposal the answer is true; with a proposal, only the pack's own
 * hook can keep it, and a pack without the hook does not.
 */
export function pendingProposalAuthorised(pack: AssistantDomainPack, state: AssistantTaskState): boolean {
  if (!state.pendingAction) return true;
  return pack.proposalStillAuthorised?.(state.pendingAction, state) === true;
}

/** Issue 03a: the stage kinds a pack's booking renderers are keyed by. The stays pack declares each of them in `surfaces`. */
export const PACK_SURFACE_KINDS = ["booking_request", "conditional_offer", "card_payment", "booking_contract", "pending_action"] as const;
export type PackSurfaceKind = typeof PACK_SURFACE_KINDS[number];

/**
 * Issue 03a (ADR 0074, ADR 0099): the A2UI for one booking stage kind. A pack that declares `surfaces` is read only through that map,
 * and an undeclared kind renders nothing (fail closed). A pack without `surfaces` keeps using its legacy method, and a missing legacy
 * method also renders nothing.
 */
export function renderPackSurface(pack: AssistantDomainPack, kind: PackSurfaceKind, artifact: unknown, surfaceId: string): readonly unknown[] {
  if (pack.surfaces !== undefined) {
    if (!Object.prototype.hasOwnProperty.call(pack.surfaces, kind)) return [];
    return pack.surfaces[kind]?.(artifact, surfaceId) ?? [];
  }
  switch (kind) {
    case "booking_request": return pack.bookingRequestSurface?.(artifact, surfaceId) ?? [];
    case "conditional_offer": return pack.conditionalOfferSurface?.(artifact, surfaceId) ?? [];
    case "card_payment": return pack.cardPaymentSurface?.(artifact, surfaceId) ?? [];
    case "booking_contract": return pack.bookingContractSurface?.(artifact, surfaceId) ?? [];
    case "pending_action": return pack.pendingActionSurface?.(artifact as PendingAssistantAction, surfaceId) ?? [];
  }
}

/**
 * Issue 03a (ADR 0106 scope, ADR 0099): the classifier's view of the task state. The three stays booleans are always supplied; a pack
 * that declares `scopeFacts` adds its own facts. Facts add classifier input only and grant no authority.
 */
export function scopeContextFor(pack: AssistantDomainPack, taskState: AssistantTaskState): Omit<ScopeContext, "turnContext"> {
  const base = {
    domain: pack.id,
    description: pack.scopeDescription ?? pack.label,
    hasShortlist: taskState.shortlist.length > 0,
    hasSelectedStay: Boolean(taskState.selectedStayRef),
    hasOffer: Boolean(taskState.currentOfferId),
  };
  const facts = pack.scopeFacts?.(taskState);
  return facts === undefined ? base : { ...base, facts };
}

/**
 * Issue 03a (ADR 0074): whether a pack's task state is at risk. A pack without the `atRisk` hook is at risk (fail closed).
 */
export function packAtRisk(pack: AssistantDomainPack, state: AssistantTaskState): boolean {
  return pack.atRisk ? pack.atRisk(state) !== false : true;
}

/** Returns only tools declared for both validated intents and the pack's current state. */
export function toolsForValidatedIntents(
  pack: AssistantDomainPack,
  taskState: AssistantTaskState,
  intents: readonly ConciergeIntent[],
): readonly AssistantToolDefinition[] {
  const authorizedNames = toolNamesForValidatedIntents(pack, intents);
  return pack.toolsForState(taskState).filter((tool) => pack.toolNames.includes(tool.name) && authorizedNames.has(tool.name));
}

export function toolNamesForValidatedIntents(pack: AssistantDomainPack, intents: readonly ConciergeIntent[]): ReadonlySet<string> {
  if (!pack.toolIntentMap) return new Set();
  return new Set(pack.toolNames.filter((name) => intents.some((intent) => pack.toolIntentMap?.[intent]?.includes(name) === true)));
}

export function composeSystemInstruction(pack: AssistantDomainPack): string {
  return `${ASSISTANT_PLATFORM_PREAMBLE}\n${pack.promptSection}`;
}

/** Platform-owned tools that manage conversation tasks; offered only when more than one domain is registered. */
export const START_TASK_TOOL: AssistantToolDefinition = {
  name: "start_task",
  description: "Start a new task in another domain. Requires guest confirmation before switching.",
  category: "read",
  parametersSchema: {
    type: "object",
    properties: { domain: { type: "string", description: "Registered domain id, e.g. 'shop'" } },
    required: ["domain"],
    additionalProperties: false,
  },
};

export const SWITCH_TASK_TOOL: AssistantToolDefinition = {
  name: "switch_task",
  description: "Switch to an existing task in this conversation.",
  category: "read",
  parametersSchema: {
    type: "object",
    properties: { taskId: { type: "string", description: "The task id to activate" } },
    required: ["taskId"],
    additionalProperties: false,
  },
};

/** Shell-owned events for the task rail and vertical starters; they reuse the same task logic as the tools. */
export const TASK_START_EVENT = "platform.task.start";
export const TASK_SWITCH_EVENT = "platform.task.switch";

export const PLATFORM_TASK_TOOLS: readonly AssistantToolDefinition[] = [START_TASK_TOOL, SWITCH_TASK_TOOL];
export const PLATFORM_TASK_TOOL_NAMES: readonly string[] = PLATFORM_TASK_TOOLS.map((tool) => tool.name);

export class AssistantPackRegistry {
  readonly #packs = new Map<string, AssistantDomainPack>();
  #activeId: string | undefined;

  register(pack: AssistantDomainPack): void {
    // ADR 0107 decision 3: a presentation is validated once, here. The error names the pack and never echoes the value.
    if (pack.presentation !== undefined && validateModePresentation(pack.presentation) === undefined) {
      throw new Error(`Assistant domain pack ${pack.id} declares an invalid presentation`);
    }
    this.#packs.set(pack.id, pack);
    this.#activeId ??= pack.id;
  }

  get size(): number {
    return this.#packs.size;
  }

  ids(): readonly string[] {
    return [...this.#packs.keys()];
  }

  packFor(id: string): AssistantDomainPack | undefined {
    return this.#packs.get(id);
  }

  get active(): AssistantDomainPack {
    const pack = this.#activeId === undefined ? undefined : this.#packs.get(this.#activeId);
    if (!pack) throw new Error("No assistant domain pack is registered");
    return pack;
  }

  activate(id: string): void {
    if (!this.#packs.has(id)) throw new Error(`Unknown assistant domain pack: ${id}`);
    this.#activeId = id;
  }

  hasTool(name: string): boolean {
    return this.#packs.get(this.#activeId ?? "")?.toolNames.includes(name) ?? false;
  }

  /** Tool names the active pack offers given the current task state. */
  toolNamesForState(taskState: AssistantTaskState): readonly string[] {
    return this.active.toolsForState(taskState).map((tool) => tool.name);
  }
}
