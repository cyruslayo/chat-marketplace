import { draftReplacementTerms, draftReplacementUnavailable, DRAFT_REPLACEMENT_PROPOSED_COPY, type DraftReplacementStay, type PendingDraftReplacement } from "./draft-replacement.js";
import { GUEST_PHONE_COPY, GUEST_REQUEST_EDIT_COPY, GUEST_PAYMENT_COPY, GUEST_MODES, type ModePresentation } from "../../web-agent/src/guest-content.js";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type {
  HttpRequestLike,
  HttpResponseLike,
} from "../../../packages/platform-core/src/http-like.js";
import { createHash, timingSafeEqual } from "node:crypto";
import {
  A2UI_V091_BASIC_CATALOG_ID,
  type A2UIComponent,
  type A2UIServerMessage,
  type JsonObject,
} from "@cylayo/weaver-core";
import type { WebServerEventHandoff } from "@cylayo/weaver-web";
import type {
  CommandPrincipal,
  TransitionTelemetryEvent,
} from "../../../packages/platform-core/src/index.js";
import type { AssetLoader } from "../../../packages/platform-core/src/asset-loader.js";
import { nodeAssetLoader } from "../../../packages/platform-core/src/node-asset-loader.js";
import { GUEST_HTML_SECURITY_HEADERS } from "../../../packages/platform-core/src/security-headers.js";
import { PaystackProviderFailure, type PaystackProviderStatusClass } from "../../../packages/platform-core/src/payments/index.js";
import { createGuestShell, type StaticAsset } from "./guest-shell.js";
import { extendedStayDraftFacts } from "../../web-agent/src/extended-stay-presentation.js";
import {
  discoveryArtifactToA2UI,
  createWeaverWebAgentAdapter,
  bookingRequestArtifactToA2UI,
  conditionalOfferArtifactToA2UI,
  cardPaymentArtifactToA2UI,
  bookingContractArtifactToA2UI,
  unitDetailArtifactToA2UI,
  requestDraftArtifactToA2UI,
  REQUEST_DRAFT_REVIEW_EVENT,
  REQUEST_DRAFT_SUBMIT_EVENT,
  REQUEST_TO_BOOK_EVENT,
  BACK_TO_RESULTS_EVENT,
  SEE_ALL_DISCOVERY_EVENT,
  COMMERCE_CHECKOUT_CONFIRM_ACTION,
  COMPARE_UNIT_EVENT,
  DRAFT_REPLACEMENT_ACCEPT_EVENT,
  DRAFT_REPLACEMENT_KEEP_EVENT,
  draftReplacementToA2UI,
  draftReplacementFallback,
  type DraftStayTerms,
  COMPARE_BACK_EVENT,
  compareArtifactToA2UI,
  compareFallbackText,
  formatNgnKobo,
  formatBookingDeadline,
  formatStayDates,
  guestRequestStatus,
  guestPaymentStatus,
  GUEST_FACT_LABELS,
  GUEST_CHANGE_EXPLANATION,
  GUEST_GLOSSARY,
  GUEST_JOURNEY,
  GUEST_RECEIPTS,
  unitTiles,
  guestWaitingCopy,
  type GuestWaitingKind,
  type GuestCommittedWorkKind,
  guestNewConversationCopy,
  GUEST_NEW_CONVERSATION,
  accommodationProviderLine,
  guestOperatorName,
  guestReservationStatus,
  guestAmenityLabel,
  GUEST_FACILITY_COPY,
  guestCapabilityReply,
  GUEST_SHELL_COPY,
  type GuestCapabilityStage,
  discoveryFallbackMessage,
  type DiscoveryArtifactProjection,
} from "../../../apps/web-agent/src/index.js";
import { unitDetailArtifactFromProjection, unitDetailArtifactId } from "../../../apps/web/src/unit-detail-artifact.js";
import {
  errorPage,
  escapeHtml,
  icon,
  pageShell,
  prefersHtml,
} from "../../../apps/web/src/ui-kit.js";
import {
  appFrameHtml,
  bankDetailsCardHtml,
  deadlineBannerHtml,
  formatWAT,
  paymentChoiceHtml,
  paymentLayoutHtml,
  paymentOutcomeBannerHtml,
  paymentRecoveryActionsHtml,
  paymentScreenHtml,
  priceBreakdownHtml,
  stayCardHtml,
  stayTicketHtml,
  transferSummaryHtml,
  uploadCardHtml,
  type KitStatusTone,
  unitAboutHtml,
  unitIndicativePriceHtml,
  unitTilesHtml,
  type StayTicketFacts,
} from "./guest-kit.js";
import { resolveDiscoveryServerEvent } from "../../../apps/web/src/discovery-actions.js";
import {
  conventionalBookingContractRoute,
  conventionalBookingRequestRoute,
  conventionalRequestDraftRoute,
  conventionalCardPaymentRoute,
  conventionalConditionalOfferRoute,
  conventionalSearchRoute,
  getConventionalBookingContractView,
  getConventionalBookingRequestView,
  getConventionalConditionalOfferView,
} from "../../../apps/web/src/presentation.js";
import { resolveConditionalOfferServerEvent } from "../../../apps/web/src/conditional-offer-actions.js";
import {
  CARD_PAYMENT_EDIT_EMAIL_EVENT,
  CARD_PAYMENT_INITIALIZE_CHECKOUT_EVENT,
  resolveCardPaymentServerEvent,
} from "../../../apps/web/src/card-payment-actions.js";
import {
  createStayQuote,
  isEligibleUnit,
  normalizePhotoUrls,
  type Unit,
} from "../../../domains/shortlet/src/index.js";
import {
  LISTING_GALLERY_STYLE,
  listingGalleryHtml,
} from "./listing-gallery.js";
import {
  requestDraftArtifactFromProjection,
  requestDraftArtifactId,
} from "../../../apps/web/src/request-draft-artifact.js";
import type { RequestDraftArtifact } from "../../../apps/web/src/request-draft-artifact.js";
import {
  draftScreenContent,
  requestScreenContent,
  type RequestScreenContent,
} from "../../web-agent/src/request-presentation.js";
import {
  appBarHtml,
  confirmationScreenHtml,
  offerScreenHtml,
  railHtml,
  requestScreenHtml,
  signInOfferHtml,
  type SignInOfferContent,
} from "./guest-kit.js";
import {
  isCardPaymentProcessing,
  paymentScreenContent,
  type PaymentScreenContent,
} from "../../web-agent/src/payment-presentation.js";
import {
  offerScreenContent,
  type OfferScreenContent,
} from "../../web-agent/src/offer-presentation.js";
import {
  confirmationContent,
  type ConfirmationContent,
} from "../../web-agent/src/confirmation-presentation.js";
import type { ConditionalOfferArtifact } from "../../../apps/web/src/conditional-offer-artifact.js";
import type { BookingContractArtifact } from "../../../apps/web/src/booking-contract-artifact.js";
import { projectContractArtifact } from "./assistant/contract-artifact-projection.js";
import type { CardPaymentApplication } from "../../../apps/web/src/card-payment-application.js";
import type { CardPaymentArtifact } from "../../../apps/web/src/card-payment-artifact.js";
import {
  LocalGuestEnvironment,
  LOCAL_GUEST_PORT,
  resetLocalGuestFixture,
} from "./fixture.js";
import { projectJourney, type GuestJourney } from "./journey-rail.js";
import {
  BOOKING_STAGE,
  COMPARE_STAGE,
  DISCOVERY_STAGE,
  DRAFT_REPLACEMENT_STAGE,
  OFFER_STAGE,
  PAYMENT_STAGE,
  REQUEST_STAGE,
  UNIT_STAGE,
  journeyRailStep,
  journeyTailStep,
  persistedActiveStage,
  restoreStage,
  stageForGuestThread,
  stageForSurfaceId,
  timelineCopyKey,
  type GuestStage,
  type GuestStageInputs,
} from "./guest-stage.js";
import {
  parseGuestProjection,
  parsePersistedAskSubject,
  type AskSubjectKind,
  type PersistedActiveContact,
  type PersistedAskSubject,
  type PersistedAssistantContext,
  type PersistedLane,
  type PersistedPendingAction,
  type PersistedReplacedProposal,
  type GuestPersistentProjection,
} from "./guest-projection.js";
import {
  anonymousGuestIdentity,
  authorizesPrincipalOwner,
  authorizesBookingRequest,
  hashSessionSecret,
  type GuestIdentity,
} from "../../../domains/shortlet/src/index.js";
import { multipartBoundary, multipartFile } from "./multipart.js";
import { DEFAULT_RECEIPT_MAX_BYTES } from "./fixture.js";
import { createPlatformCommandEnvelope as createManualTransferCommand } from "../../../packages/platform-core/src/index.js";
import {
  ManualTransferError,
  type ManualTransfer,
} from "../../../domains/shortlet/src/index.js";
import {
  BankTransferProviderError,
  type BankTransferCheckoutSession,
} from "../../../domains/shortlet/src/index.js";
import {
  applyCriteriaEdit,
  budgetLabel,
  quickRepliesFor,
  type StayCriterion,
  searchAreaFor,
  SEARCH_AREAS,
  stayBudgetKobo,
  type CriteriaEdit,
  type GuestQuickReply,
  type StayBudget,
} from "./concierge.js";
import { AMENITY_CATALOGUE_IDS } from "./stay-vocabulary.js";
import { openQuestionForCriterion, createShortletAssistantPack } from "./assistant/shortlet-assistant-pack.js";
import type { AssistantDomainPack } from "./assistant/assistant-platform.js";
import { composePlanRows, type ComposedPlanRows, type PlanRowsDiagnostic } from "./assistant/plan-rows.js";
import { collectStaysPlanEntries, committedWorkScope } from "./assistant/shortlet-plan-rows.js";
export { committedWorkScope } from "./assistant/shortlet-plan-rows.js";
import type { OpenQuestion } from "./assistant/assistant-state.js";
import { ContinuousOccupancyError } from "../../../domains/shortlet/src/index.js";
import {
  amenityQuestions,
  extractStayRequestFacts,
  type StatedStayLength,
  stayNightsLabel,
  formatGuestDay,
  mergeStayRequestContext,
  resolveStayRequestContext,
  stayChangeRequested,
  unsupportedPreferenceNote,
  viewResultIntent,
  type DiscoverySearchContext,
  type StayRequestFilters,
} from "./concierge.js";
import {
  AssistantRuntime,
  INITIAL_TASK_ID,
  type AssistantControlOutcome,
  type AssistantProgressEvent,
  type AssistantShellReferences,
  type AssistantShortletRestoreInput,
  type AssistantTaskRailEntry,
  type AssistantVertical,
  type PersistedAssistantTask,
  type TaskRestoreRefusal,
  STAYS_DOMAIN,
} from "./assistant/assistant-runtime.js";
import type { DurableLaneEvent, SelfBookingAttestation } from "../../../domains/shortlet/src/index.js";
import { DEFAULT_LANE_TIMELINE_CAP, LANE_SUMMARY_TEXT, capLaneTimeline, validateLaneTimelineCap } from "./assistant/task-lanes.js";
import { ASSISTANT_CONTROL_COPY } from "./assistant/control-copy.js";
import { createInitialTaskState, isAssistantBudgetPer, type AssistantStayReference, type AssistantTaskState } from "./assistant/assistant-state.js";
import { redactLaneText } from "../../../packages/platform-core/src/redaction.js";
import type { LaneRestoreRefusal, LaneRestoreResult } from "../../../packages/platform-core/src/lane-restore.js";
import {
  TASK_START_EVENT,
  TASK_SWITCH_EVENT,
} from "./assistant/assistant-platform.js";
import { ScriptedAssistantModel } from "./assistant/scripted-assistant-model.js";
import {
  createConciergeModelClient,
  loadConciergeConfiguration,
} from "./assistant/concierge-configuration.js";
import {
  BudgetedModelClient,
  type ModelCallBudget,
} from "./assistant/model-call-budget.js";
import type { AssistantModelClient } from "./assistant/assistant-model.js";
import {
  cancelThreadRun,
  isValidTurnId,
  THREAD_BUSY_CODE,
  THREAD_BUSY_MESSAGE,
  TURN_CANCELLED_CODE,
  TURN_CANCELLED_MESSAGE,
} from "./assistant/assistant-thread-lock.js";
import {
  ASSISTANT_CONFIRM_ACTION_EVENT,
  ASSISTANT_CANCEL_ACTION_EVENT,
} from "./assistant/pending-action-a2ui.js";
import { GUEST_ACCOUNT_COPY, GUEST_ASSISTANT_COPY } from "../../web-agent/src/guest-content.js";
import { SqliteGuestContactRepository, type GuestContactSource } from "../../../domains/shortlet/src/index.js";
import {
  GuestContactOwnedByAccountError,
  normalizeNigerianPhoneNumber,
  type GuestAccount,
} from "../../../domains/shortlet/src/index.js";
import { SlidingWindowRateLimiter } from "../../pilot/src/rate-limiter.js";
import type { ConditionalBookingOffer } from "../../../domains/shortlet/src/index.js";
import {
  GUEST_ACCOUNT_POLICY_DEFAULTS,
  GuestAccountAuthorityError,
  normalizeContactEmail,
  revokeGuestAccountWithoutKey,
  type GuestAccountSession,
} from "../../../domains/shortlet/src/index.js";
import {
  renderOfferNotFoundHtml,
  renderAccountHtml,
  renderEmailChangeCodeHtml,
  ACCOUNT_PAGE_HEADERS,
  accountNoticeFrom,
  type AccountPageInput,
  renderRateLimitedHtml,
  renderSignInCodeHtml,
  renderSignInHtml,
  renderSignInUnavailableHtml,
  type AccountFormError,
} from "./guest-account-pages.js";
import { A2UI_PRODUCER } from "../../web-agent/src/a2ui-surface.js";

export type GuestSurfaceKind = "discovery" | "unit-detail" | "compare" | "request-draft" | "booking" | "payment" | "contact" | "general";

/** Issue 19: the focused kinds, used for the server-owned placement decision. */
export const FOCUSED_SURFACE_KINDS: ReadonlySet<GuestSurfaceKind> = new Set(["unit-detail", "request-draft", "booking", "payment", "contact"]);

/** Issue 19: the server-owned surface kind. Explicit content markers win; the id is only a last-resort server hint. */
export function guestSurfaceKindFor(surface: {
  readonly surfaceId: string;
  readonly kind?: GuestSurfaceKind;
  readonly contactPurpose?: "phone" | "email";
  readonly paymentScreen?: unknown;
  readonly offerScreen?: unknown;
  readonly confirmation?: unknown;
  readonly requestScreen?: unknown;
}): GuestSurfaceKind {
  if (surface.kind !== undefined) return surface.kind;
  if (surface.contactPurpose !== undefined) return "contact";
  if (surface.paymentScreen !== undefined || surface.offerScreen !== undefined) return "payment";
  if (surface.confirmation !== undefined || surface.requestScreen !== undefined) return "booking";
  if (surface.surfaceId.includes(":discovery:")) return "discovery";
  if (surface.surfaceId.includes(":unit:")) return "unit-detail";
  if (surface.surfaceId.includes(":compare:")) return "compare";
  if (surface.surfaceId.includes(":request:draft:") || surface.surfaceId.includes(":request:review:")) return "request-draft";
  if (surface.surfaceId.includes(":request:")) return "booking";
  if (surface.surfaceId.includes(":offer:") || surface.surfaceId.includes(":payment:")) return "payment";
  if (surface.surfaceId.includes(":booking:")) return "booking";
  return "general";
}

export interface GuestSurfacePayload {
  readonly surfaceId: string;
  readonly a2uiMessages: readonly A2UIServerMessage[];
  /** Issue 19: the server-owned surface type the client reads instead of guessing from the id. */
  readonly kind?: GuestSurfaceKind;
  /** Issue 19: the declared contact field purpose, so the client never infers it from the label. */
  readonly contactPurpose?: "phone" | "email";
  readonly mode?: "text" | "inline-surface" | "focused-surface";
  readonly status?:
    | "active"
    | "superseded"
    | "stale"
    | "expired"
    | "deleted"
    | "fallback";
  readonly summary?: string;
  readonly textFallback?: string;
  readonly conventionalRoute?: string;
  readonly conventionalRouteLabel?: string;
  /** Issue 10: present only while the Guest waits on a server-owned deadline. */
  readonly waiting?: GuestWaitingState;
  readonly requestScreen?: RequestScreenContent;
  readonly confirmation?: ConfirmationContent;
  readonly offerScreen?: OfferScreenContent;
  /** Issue 09: the shared payment screen content for a pending card payment. */
  readonly paymentScreen?: PaymentScreenContent;
  /** Issue 08: the sign-in offer after a request is sent or a booking is confirmed; computed per response, never stored. */
  readonly signInOffer?: SignInOfferContent;
}

/**
 * Issue 10 / ADR-0079: the browser counts down from `serverNow` to
 * `deadlineAt`, both from the server, and never owns the deadline itself.
 */
export interface GuestWaitingState {
  readonly kind: GuestWaitingKind;
  readonly heading: string;
  readonly deadlineAt: string;
  /** The absolute WAT deadline (ADR-0078), shown alongside the countdown. */
  readonly deadlineText: string;
  readonly serverNow: string;
  readonly outcomes: readonly string[];
  readonly meanwhile: readonly string[];
}

export interface GuestTimelineEntry {
  /** "receipt" entries are completed-action markers, never assistant turns (issue 07). */
  readonly role: "assistant" | "user" | "receipt";
  readonly text: string;
}

/** Slice 26: a task in the shell task rail, projected from the assistant runtime. */
export type GuestTask = AssistantTaskRailEntry;
/** Slice 26: a registered vertical offered by a starter card. */
export type GuestVertical = AssistantVertical;

export interface GuestStateSnapshot {
  readonly ok: true;
  readonly threadId: string;
  readonly timeline: readonly GuestTimelineEntry[];
  readonly surfaces: readonly GuestSurfacePayload[];
  /** Issue 08: the journey rail, derived from authoritative state on every read. */
  readonly journey?: GuestJourney;
  readonly criteria?: GuestCriteria;
  /** Slice 26: the shell task rail, present only when the assistant runtime has tasks. */
  readonly tasks?: readonly GuestTask[];
  readonly verticals?: readonly GuestVertical[];
  /** ADR 0107: the active Agent Mode's presentation; every guest response carries it. Not the same as GuestSurfacePayload.mode (a surface placement). */
  readonly mode?: ModePresentation;
  /** Restored from the active lane's final server-authored suggestion, only while its target remains registered. */
  readonly quickReplies?: readonly GuestQuickReply[];
  readonly modeChange?: GuestTurnSuccess["modeChange"];
  /** Issue 15 (ADR 0106): the server-known subject the conversation was opened from, if any. Read from the projection. */
  readonly askSubject?: GuestAskSubject;
}

/**
 * Issue 15 (ADR 0106): the subject an Ask bar link gave the conversation, as the shell shows it. `label` is always the same
 * approved Ask copy the link carried, so no new string is introduced; `title` is server data (a stay title) when the subject
 * names a record this principal may see, and is absent otherwise. It grants no authority.
 */
export interface GuestAskSubject {
  readonly kind: AskSubjectKind;
  /** The approved Ask bar label for this kind (the same copy the link carried). */
  readonly label: string;
  /** The stay title from the projection, for the stay kind only. */
  readonly title?: string;
}

export interface GuestTurnSuccess {
  readonly discardUserInput?: boolean;
  /** Indicates that the AssistantRuntime owns this turn's in-memory conversation state. */
  readonly assistantManaged?: boolean;
  readonly assistantControlOutcome?: AssistantControlOutcome;
  readonly ok: true;
  readonly messages: readonly string[];
  /** Completed-action receipts, rendered as quiet timeline markers. */
  readonly receipts?: readonly string[];
  readonly surfaces: readonly GuestSurfacePayload[];
  readonly journey?: GuestJourney;
  readonly criteria?: GuestCriteria;
  /** Issue 11 AC3 / issue 58: one-tap answers. A chip with an `edit` is a structured criteria event, not typed text. */
  readonly quickReplies?: readonly GuestQuickReply[];
  readonly modeChange?: { readonly from: string; readonly to: string; readonly reason: "suggested"; readonly undoable: false };
  /** Slice 26: the shell task rail, present only when the assistant runtime has tasks. */
  readonly tasks?: readonly GuestTask[];
  readonly verticals?: readonly GuestVertical[];
  /** ADR 0107: the active Agent Mode's presentation; every guest response carries it. Not the same as GuestSurfacePayload.mode (a surface placement). */
  readonly mode?: ModePresentation;
  /** Issue 15 (ADR 0106): the server-known subject the conversation was opened from, if any. Read from the projection. */
  readonly askSubject?: GuestAskSubject;
}

/**
 * Issue 03a: the server's current search criteria for the strip (ADR-0004).
 * `key` fingerprints them; an edit based on other criteria fails closed.
 */
export interface GuestCriteria {
  readonly key: string;
  readonly editable: boolean;
  readonly canUndo: boolean;
  readonly where?: { readonly area?: string; readonly label: string };
  readonly when?: {
    readonly checkIn?: string;
    readonly nights?: number;
    readonly label: string;
  };
  readonly guests?: { readonly count: number; readonly label: string };
  /** Issue 03b: always an All-In Stay Total comparison; "About" until it can be quoted. */
  readonly budget?: {
    readonly naira: number;
    readonly per: "stay" | "night";
    readonly label: string;
  };
  readonly areas: readonly { readonly id: string; readonly label: string }[];
}

export interface GuestRejection {
  readonly ok: false;
  readonly code: string;
  readonly message: string;
}

export type GuestTurnResult = GuestTurnSuccess | GuestRejection;

/** Issue 06 (ADR 0070): the refusal of a second mutating event while a run is in progress. The client retries. */
function threadBusyRejection(): GuestRejection {
  return { ok: false, code: THREAD_BUSY_CODE, message: THREAD_BUSY_MESSAGE };
}

/** Issue 06b: the booking records that have an owner-checked conventional page (ADR-0080). */
export type ConventionalBookingPageKind =
  | "draft"
  | "request"
  | "offer"
  | "contract";

/** Issue 13a: a live request, offer or Reservation in one of the Guest's threads. */
export interface GuestCommittedWork {
  readonly kind: GuestCommittedWorkKind;
  readonly threadId: string;
  readonly route: string;
  readonly unitTitle?: string;
}

export interface ConventionalBookingPage {
  readonly threadId: string;
  /** The thread's journey rail, from the same projection the chat uses. */
  readonly journey?: GuestJourney;
  readonly summary: string;
  readonly textFallback: string;
  readonly stay?: ConventionalStayDetails;
  readonly requestScreen?: RequestScreenContent;
  readonly confirmation?: ConfirmationContent;
  readonly offerScreen?: OfferScreenContent;
  /** Issue 08: shown beneath the request-sent or confirmation screen, for an anonymous browser only. */
  readonly signInOffer?: SignInOfferContent;
}

export interface ConventionalStayDetails {
  readonly unitTitle: string;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly nights: number;
  readonly guestCount: number;
  readonly allInStayTotalKobo?: number;
  readonly refundableSecurityDepositKobo?: number;
  readonly amountDueNowKobo?: number;
  /** True while the amount is due only once the owner accepts: a request, or its review before sending. */
  readonly amountDueNowIsConditional?: boolean;
  readonly amountPaidKobo?: number;
}

export type GuestStayTicketFacts = StayTicketFacts;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Issue 15 (ADR 0106): the approved Ask bar label for a subject kind, the same copy the link carried (copy-decisions.md). */
function askLabelFor(kind: AskSubjectKind): string {
  switch (kind) {
    case "stay": return GUEST_SHELL_COPY.askThisStay;
    case "stays": return GUEST_SHELL_COPY.askTheseStays;
    case "plans": return GUEST_SHELL_COPY.askYourStays;
    case "request": return GUEST_SHELL_COPY.askThisRequest;
    case "offer": return GUEST_SHELL_COPY.askThisPayment;
    case "payment": return GUEST_SHELL_COPY.askThisPayment;
    case "account": return GUEST_SHELL_COPY.askConcierge;
  }
}

/**
 * Issue 15 (ADR 0106): the subject as the shell shows it, from a closed kind and id. The label is the approved Ask copy the
 * link carried; the title is server data (a stay title) resolved through `unitTitleOf`, and only for the stay kind. Shared by
 * the persisted read and the first-paint render so both show the same thing.
 */
export function askSubjectView(subject: PersistedAskSubject, unitTitleOf: (id: string) => string | null): GuestAskSubject {
  const label = askLabelFor(subject.kind);
  if (subject.kind !== "stay" || subject.id === undefined) return { kind: subject.kind, label };
  const title = unitTitleOf(subject.id);
  return title === null ? { kind: subject.kind, label } : { kind: subject.kind, label, title };
}

/** Fails closed unless the record's Primary Guest and tenant are the principal's (ADR-0070). */
function primaryGuestIs(record: unknown, principal: CommandPrincipal): boolean {
  if (!isPlainRecord(record) || !isPlainRecord(record.primaryGuest))
    return false;
  const guestId = record.primaryGuest.id;
  return (
    typeof guestId === "string" &&
    !!principal.id &&
    guestId === principal.id &&
    typeof record.tenantId === "string" &&
    !!principal.tenantId &&
    record.tenantId === principal.tenantId
  );
}

/** Issue 65: the one checkout-ready message, on the email-just-saved and the direct card path. */
const CARD_CHECKOUT_READY_MESSAGE =
  "Hosted card checkout is ready. Payment has not succeeded; your booking details remain available when you return.";

function unitDetailSurfaceId(
  threadId: string,
  discoveryRevision: number,
): string {
  // ADR-0074: a newly selected detail is a new surface lifecycle; Weaver rejects duplicate createSurface IDs.
  return `thread-${threadId}:unit:detail:${discoveryRevision}`;
}
const GUEST_PHONE_SUBMIT_EVENT = "shortlet.guest-contact.submit-phone";
const GUEST_EMAIL_SUBMIT_EVENT = "shortlet.guest-contact.submit-email";

const PENDING_ACTION_STAGE = "pending_action";
/**
 * Issue 19 (owner decision, 8 Nov 2026): the persisted stated length as the criteria strip reads it, only while it holds the strip's
 * nights. A length whose nights differ from the held stay is not shown (a changed night count drops its months show-back).
 */
function statedStayLengthPart(context: PersistedAssistantContext): { readonly stayLength?: StatedStayLength } {
  const stated = context.statedStay;
  if (stated === undefined || context.nights !== stated.nights) return {};
  return { stayLength: { unit: stated.unit, count: stated.count, nights: stated.nights } };
}

/** Issue 03a: the criteria strip is shell chrome with one server-known id per thread. */
const CRITERIA_STAGE = "criteria";
export const CRITERIA_EDIT_EVENT = "shortlet.criteria.edit";
export const CRITERIA_UNDO_EVENT = "shortlet.criteria.undo";
export const CRITERIA_RESULTS_EVENT = "shortlet.criteria.results";
const MAX_SEARCH_HISTORY = 11;

export function criteriaSurfaceId(threadId: string): string {
  return `thread-${threadId}:criteria`;
}

function criteriaKey(context: DiscoverySearchContext | null): string {
  return JSON.stringify([
    context?.city ?? null,
    context?.neighbourhood ?? null,
    context?.checkIn ?? null,
    context?.nights ?? null,
    context?.datesConfirmed ?? null,
    context?.partySize ?? null,
    context?.bedrooms ?? null,
    context?.pendingLocationChange?.label ?? null,
    context?.budget?.kobo ?? null,
    context?.budget?.per ?? null,
    context?.requiredAmenities?.join(",") ?? null,
  ]);
}

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** An input sanity bound (safe kobo arithmetic), not a pricing policy. */
const MAX_BUDGET_NAIRA = 1_000_000_000;

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}

/**
 * Issue 06 (ADR 0015): the All-In Stay Total a persisted budget compares with, converted with the stay's nights exactly as the
 * deterministic concierge converts it (`stayBudgetKobo`). Undefined without a budget, or for a nightly budget without nights.
 */
function persistedBudgetTotal(context: PersistedAssistantContext): number | undefined {
  if (context.maxBudgetKobo === undefined || context.maxBudgetPer === undefined) return undefined;
  return stayBudgetKobo({ budget: { kobo: context.maxBudgetKobo, per: context.maxBudgetPer }, ...(context.nights === undefined ? {} : { nights: context.nights }) });
}

/** Reads one strip edit; anything but the exact expected shape fails closed (ADR-0072). */
function readCriteriaEdit(
  context: Readonly<Record<string, unknown>>,
): CriteriaEdit | null {
  const keys = Object.keys(context).sort().join(",");
  if (
    context.field === "where" &&
    keys === "area,basedOn,field" &&
    typeof context.area === "string"
  )
    return { field: "where", area: context.area };
  if (
    context.field === "when" &&
    keys === "basedOn,checkIn,field,nights" &&
    typeof context.checkIn === "string" &&
    CALENDAR_DATE.test(context.checkIn) &&
    !Number.isNaN(Date.parse(`${context.checkIn}T00:00:00Z`)) &&
    new Date(`${context.checkIn}T00:00:00Z`)
      .toISOString()
      .startsWith(context.checkIn) &&
    isPositiveInteger(context.nights)
  ) {
    return { field: "when", checkIn: context.checkIn, nights: context.nights };
  }
  if (
    context.field === "guests" &&
    keys === "basedOn,field,partySize" &&
    isPositiveInteger(context.partySize)
  )
    return { field: "guests", partySize: context.partySize };
  // Issue 03b: a whole-naira budget, for the stay or per night; `clear` removes it.
  if (
    context.field === "budget" &&
    keys === "basedOn,field,naira,per" &&
    isPositiveInteger(context.naira) &&
    context.naira <= MAX_BUDGET_NAIRA &&
    (context.per === "stay" || context.per === "night")
  ) {
    return {
      field: "budget",
      budget: { kobo: context.naira * 100, per: context.per },
    };
  }
  if (
    context.field === "budget" &&
    keys === "basedOn,clear,field" &&
    context.clear === true
  )
    return { field: "budget", budget: null };
  return null;
}
const SHELL_TELEMETRY_EVENTS = [
  "text-response-rendered",
  "inline-surface-rendered",
  "focused-surface-opened",
  "focused-surface-closed",
  "surface-replaced",
  "stale-surface-encountered",
  "expired-surface-encountered",
  "fallback-rendered",
  "conventional-route-fallback",
  "weaver-rendering-failure",
] as const;
type ShellTelemetryEvent = (typeof SHELL_TELEMETRY_EVENTS)[number];

/**
 * Explicit local allow-list of Weaver-generated action events (ADR-0072).
 * Everything else fails closed.
 */
const EVENT_STAGE_ALLOW_LIST: Readonly<Record<string, string>> = Object.freeze({
  "shortlet.discovery.view-unit": DISCOVERY_STAGE,
  [SEE_ALL_DISCOVERY_EVENT]: DISCOVERY_STAGE,
  [COMPARE_UNIT_EVENT]: DISCOVERY_STAGE,
  [COMPARE_BACK_EVENT]: COMPARE_STAGE,
  [DRAFT_REPLACEMENT_ACCEPT_EVENT]: DRAFT_REPLACEMENT_STAGE,
  [DRAFT_REPLACEMENT_KEEP_EVENT]: DRAFT_REPLACEMENT_STAGE,
  [REQUEST_TO_BOOK_EVENT]: UNIT_STAGE,
  [BACK_TO_RESULTS_EVENT]: UNIT_STAGE,
  "shortlet.conditional-offer.accept": OFFER_STAGE,
  "shortlet.card-payment.initialize-checkout": PAYMENT_STAGE,
  [CARD_PAYMENT_EDIT_EMAIL_EVENT]: PAYMENT_STAGE,
  "shortlet.card-payment.verify-return": PAYMENT_STAGE,
  "shortlet.request-draft.edit": REQUEST_STAGE,
  [REQUEST_DRAFT_REVIEW_EVENT]: REQUEST_STAGE,
  [REQUEST_DRAFT_SUBMIT_EVENT]: REQUEST_STAGE,
  [GUEST_PHONE_SUBMIT_EVENT]: REQUEST_STAGE,
  [GUEST_EMAIL_SUBMIT_EVENT]: PAYMENT_STAGE,
  [CRITERIA_EDIT_EVENT]: CRITERIA_STAGE,
  [CRITERIA_UNDO_EVENT]: CRITERIA_STAGE,
  [CRITERIA_RESULTS_EVENT]: CRITERIA_STAGE,
  [ASSISTANT_CONFIRM_ACTION_EVENT]: PENDING_ACTION_STAGE,
  [ASSISTANT_CANCEL_ACTION_EVENT]: PENDING_ACTION_STAGE,
});

export const THREAD_ID_PATTERN = /^g-[a-f0-9-]{6,64}$/;

/** The stays pack's domain id (ADR 0107): the one task whose timeline copy may read stays facts (issue 03d). */
const STAYS_TASK_DOMAIN = "shortlet";

/** Issue 03h: a legacy lane (no rows yet) whose stored entries are migrated to lane rows once on restore. */
interface LaneMigration {
  readonly taskId: string;
  readonly domain: string;
  readonly entries: readonly GuestTimelineEntry[];
}

interface GuestThreadState {
  readonly threadId: string;
  discoveryContext: DiscoverySearchContext | null;
  discoveryArtifact: DiscoveryArtifactProjection | null;
  /** ADR 0106: the id the guest's current discovery card names; a cold restore keeps it (see `#assistantContextSearch`). */
  discoveryArtifactId: string | null;
  /** The open contact-details surface and its resume ids; a cold restore re-renders it under the same id. */
  activeContact: PersistedActiveContact | null;
  discoverySurfaceId: string;
  discoveryRevision: number;
  unitDetail: { readonly unitId: string; readonly artifactId: string } | null;
  requestId: string | null;
  draftId: string | null;
  draftQuote: {
    readonly allInStayTotalKobo: number;
    readonly refundableSecurityDepositKobo: number;
    readonly amountDueNowKobo: number;
  } | null;
  offerId: string | null;
  activeSurfaces: Map<string, string>;
  supersededSurfaces: Set<string>;
  /** The active lane's transcript (ADR 0107 decision 11, issue 03d). Every write goes here after `#alignTimelineLane`. */
  timeline: GuestTimelineEntry[];
  /** Issue 03d: the task id whose lane `timeline` holds. A thread's first lane is the initial task's id. */
  timelineTaskId: string;
  /** Issue 03d: the transcripts of the other lanes, keyed by task id. Model history is never kept here. */
  laneTimelines: Map<string, GuestTimelineEntry[]>;
  /** Issue 03e (ADR 0107 decision 11): the next lane row sequence per task id. Persisted in the projection (`laneEventSeq`). */
  laneEventSeq: Map<string, number>;
  /** Issue 03h: the stored entry count of a legacy lane that already has rows, kept in memory only, to check it when the lane loads. */
  legacyResidue: Map<string, number>;
  /** Issue 03e: lane rows queued by this thread's timeline writes, cleared only after a save commits, so a failed save is retried. */
  pendingLaneEvents: DurableLaneEvent[];
  lastSurfaces: GuestSurfacePayload[];
  /** Issue 03a: the criteria of each executed search, oldest first (for "Undo last change"). */
  searchHistory: DiscoverySearchContext[];
  assistantContext: PersistedAssistantContext | null;
  /**
   * Issue 15 (ADR 0106): the server-known subject the conversation was opened from (an Ask bar link). Ids and a closed kind
   * only, never text or authority, persisted and re-keyed (never re-minted) on a cold restore.
   */
  askSubject: PersistedAskSubject | null;
  /** Issue 03b (ADR 0106, ADR 0107 decision 11): the persisted task list and its active id. Absent in legacy projections. */
  assistantTasks?: { readonly activeTaskId: string; readonly tasks: readonly PersistedAssistantTask[] } | null;
  /** Issue 03 follow-up (ADR 0106): the open assistant confirmation and the surface id the guest holds for it. Persisted. */
  pendingAction: PersistedPendingAction | null;
  pendingActionSurfaceId: string | null;
  /** ADR 0074: the proposal a search change or task switch removed (its id and reason), so the next confirm gets the fixed reply. */
  replacedPendingAction: PersistedReplacedProposal | null;
  /** Issue 13b: the result picked for comparison. Presentation only, never persisted. */
  compareSelection: string | null;
  /** Issue 14: a change to the draft's stay that awaits a date confirmation. In memory only. */
  draftChangeContext: DiscoverySearchContext | null;
  /** Issue 14: the proposed replacement Request Draft. In memory only; a restart shows the current draft. */
  pendingDraftReplacement: PendingDraftReplacement | null;
}

/**
 * The resume ids a contact surface keeps for its restore: primitive, bounded entries only. Contact values and revisions are
 * never kept (ADR 0093, 0075), and the same keys are rejected by the projection parser.
 */
function plainResumeIds(context: JsonObject): Record<string, string | number | boolean> {
  const kept: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(context)) {
    if (key === "contactValue" || key === "expectedRevision" || key.length > 64) continue;
    if (typeof value === "string") {
      if (value.length <= 200) kept[key] = value;
    } else if (typeof value === "number" || typeof value === "boolean") {
      kept[key] = value;
    }
  }
  return kept;
}

function isDiscoveryArtifactProjection(value: unknown): value is DiscoveryArtifactProjection {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || typeof record.kind !== "string" || typeof record.schemaVersion !== "string" || typeof record.projectionVersion !== "number" || !Array.isArray(record.actions)) return false;
  if (typeof record.facts !== "object" || record.facts === null || Array.isArray(record.facts)) return false;
  return Array.isArray((record.facts as Record<string, unknown>).results);
}


/**
 * Issue 06 (M13, engineering setting): the longest the Paystack checkout waits for the provider's initialize call while it holds the
 * thread's run. The Paystack client sets no timeout of its own, so a call that never resolves would hold the run for ever. On expiry
 * the event returns the existing ACTION_NOT_AUTHORIZED refusal and the run is released (ADR 0106: no new outcome code).
 */
export const PAYSTACK_CHECKOUT_PROVIDER_TIMEOUT_MS = 20_000;

/**
 * Closed reasons for a failed chat card start (ADR 0075). The host observer receives only one of these codes: no offer id,
 * URL, reference, contact, key or provider text. The guest-visible copy does not depend on the reason.
 */
export type CardCheckoutFailureReason =
  | "provider_not_configured"
  | "action_rejected"
  | "payer_not_authorized"
  | "offer_not_payable"
  | "provider_rejected"
  | "provider_unreachable"
  | "provider_response_invalid"
  | "checkout_url_rejected"
  | "reference_conflict"
  | "unclassified";

export interface CardCheckoutFailedEvent {
  readonly code: "CARD_CHECKOUT_FAILED";
  readonly reason: CardCheckoutFailureReason;
  /** The closed HTTP-status class of a Paystack rejection. Present only with reason "provider_rejected" (ADR 0075). */
  readonly statusClass?: PaystackProviderStatusClass;
}

/** The closed status class of a rejected Paystack call, or undefined for every other failure (ADR 0075). */
export function cardCheckoutProviderStatusClass(error: unknown): PaystackProviderStatusClass | undefined {
  return error instanceof PaystackProviderFailure && error.reason === "provider_rejected" ? error.statusClass : undefined;
}

/**
 * Maps a thrown card-start error to its closed reason. A Paystack failure carries its own reason; the domain's fixed
 * messages are matched otherwise. Anything else is "unclassified". Contact prompts never reach this mapping.
 */
export function cardCheckoutFailureReason(error: unknown): CardCheckoutFailureReason {
  if (error instanceof PaystackProviderFailure) return error.reason;
  const message = error instanceof Error ? error.message : "";
  if (/Paystack checkout is not configured|Bank transfer is not configured/i.test(message)) return "provider_not_configured";
  if (/non-card checkout/i.test(message)) return "provider_response_invalid";
  if (/authoritative payer|Cross-tenant/i.test(message)) return "payer_not_authorized";
  if (/accepted offer|Payment window has expired|no longer eligible|Extended Stay|Refundable Security Deposit|No deposit payment|offerId is required|accepts only offerId/i.test(message)) return "offer_not_payable";
  return "unclassified";
}

export class LocalGuestApp {
  #environment: LocalGuestEnvironment;
  readonly #threads = new Map<string, GuestThreadState>();
  readonly #assistantRuntime: AssistantRuntime | null;
  readonly #packs: readonly AssistantDomainPack[];
  readonly #modelCallBudget: ModelCallBudget | null;
  readonly #paystackCheckoutTimeoutMs: number;
  readonly #onCardCheckoutFailed: ((event: CardCheckoutFailedEvent) => void) | null;
  /** ADR 0107: the composition root's default Agent Mode, used when the active task presents no mode (issue 03c). */
  readonly #defaultMode: ModePresentation = GUEST_MODES.stays;
  /** Issue 03d (owner decision O3): the per-lane timeline cap, injected by the host; the default is DEFAULT_LANE_TIMELINE_CAP. */
  readonly #laneTimelineCap: number;

  constructor(
    environment: LocalGuestEnvironment,
    options: {
      readonly assistantRuntime?: AssistantRuntime;
      /** Explicit domain packs for platform composition (e.g. planRows); defaults to the runtime's packs or Stays. */
      readonly packs?: readonly AssistantDomainPack[];
      /** Issue 19: once the daily cap is spent, new turns use the deterministic concierge (ADR 0080). */
      readonly modelCallBudget?: ModelCallBudget;
      /** Issue 06 (M13): bound on the Paystack initialize call that holds the thread's run. Injected by tests. */
      readonly paystackCheckoutTimeoutMs?: number;
      /** Metadata-only observation of a failed chat card start (closed reason; ADR 0075). */
      readonly onCardCheckoutFailed?: (event: CardCheckoutFailedEvent) => void;
      /** Issue 03d (owner decision O3): the most entries one task's lane keeps; older ones become one receipt summary. */
      readonly laneTimelineCap?: number;
    } = {},
  ) {
    this.#environment = environment;
    this.#assistantRuntime = options.assistantRuntime ?? null;
    this.#packs = options.packs ?? (this.#assistantRuntime ? this.#assistantRuntime.registeredPacks() : [createShortletAssistantPack(environment)]);
    this.#modelCallBudget = options.modelCallBudget ?? null;
    this.#laneTimelineCap = validateLaneTimelineCap(options.laneTimelineCap ?? DEFAULT_LANE_TIMELINE_CAP);
    const timeoutMs = options.paystackCheckoutTimeoutMs ?? PAYSTACK_CHECKOUT_PROVIDER_TIMEOUT_MS;
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) throw new Error("paystackCheckoutTimeoutMs must be a positive integer");
    this.#paystackCheckoutTimeoutMs = timeoutMs;
    this.#onCardCheckoutFailed = options.onCardCheckoutFailed ?? null;
  }

  get environment(): LocalGuestEnvironment {
    return this.#environment;
  }

  /** Issue 06: true while this application's assistant has a run in progress. The session cache never evicts such an application. */
  hasRunInFlight(): boolean {
    return this.#assistantRuntime?.hasRunInFlight() === true;
  }

  get assistantRuntime(): AssistantRuntime | null {
    return this.#assistantRuntime;
  }

  #taskRailFor(threadId: string): readonly GuestTask[] {
    return this.#assistantRuntime?.getTaskRail(threadId) ?? [];
  }

  #resolveStayRequestContext(context: DiscoverySearchContext, now: Date) {
    return resolveStayRequestContext(context, {
      now,
      ...(this.#environment.extendedStayPolicy ? { extendedStayPolicy: this.#environment.extendedStayPolicy } : {}),
    });
  }

  #verticals(): readonly GuestVertical[] {
    return this.#assistantRuntime?.registeredVerticals() ?? [];
  }

  /**
   * Issue 06 / ADR 0074: a read after a cold restore presents the open proposal's card, so the guest sees the confirmation the
   * runtime still authorises. The card is appended after the current surfaces and is not repeated when they already show it.
   */
  #withOpenProposalCard(threadId: string, surfaces: readonly GuestSurfacePayload[]): readonly GuestSurfacePayload[] {
    const card = this.#assistantRuntime?.pendingActionSurfaceFor(threadId);
    if (card === undefined || surfaces.some((surface) => surface.surfaceId === card.surfaceId)) return surfaces;
    return [...surfaces, ...this.#assistantSurfaces([card])];
  }

  /** Assistant surfaces are authoritative projections; the shell renders them, never as fallback. */
  #assistantSurfaces(surfaces: readonly { readonly surfaceId: string; readonly a2uiMessages: readonly unknown[] }[]): GuestSurfacePayload[] {
    return surfaces.map((surface) => ({
      surfaceId: surface.surfaceId,
      a2uiMessages: surface.a2uiMessages as GuestSurfacePayload["a2uiMessages"],
      status: "active" as const,
    }));
  }

  #assistantResult(output: {
    readonly modelHandled?: boolean;
    readonly discardUserInput?: boolean;
    readonly messages?: readonly string[];
    readonly message?: string;
    readonly surfaces?: readonly { readonly surfaceId: string; readonly a2uiMessages: readonly unknown[] }[];
    readonly tasks?: readonly AssistantTaskRailEntry[];
    readonly controlOutcome?: AssistantControlOutcome;
    readonly quickReplies?: readonly GuestQuickReply[];
    readonly modeChange?: GuestTurnSuccess["modeChange"];
  }): GuestTurnResult {
    return {
      ok: true,
      // ADR 0106 amendment (1 Dec 2026): accepted redacted in-scope user turns persist to the lane;
      // rejected/out-of-scope/mixed/error turns remain discarded.
      discardUserInput: output.discardUserInput ?? false,
      assistantManaged: true,
      ...(output.controlOutcome === undefined ? {} : { assistantControlOutcome: output.controlOutcome }),
      messages: output.messages ?? (output.message ? [output.message] : []),
      surfaces: this.#assistantSurfaces(output.surfaces ?? []),
      // Issue 10: one-tap replies for the clarification (the runtime gives them only for clarify_stay and stay/area clarifications).
      ...(output.quickReplies === undefined ? {} : { quickReplies: output.quickReplies }),
      ...(output.modeChange === undefined ? {} : { modeChange: output.modeChange }),
      ...(output.tasks === undefined || output.tasks.length === 0
        ? {}
        : { tasks: output.tasks, verticals: this.#verticals() }),
    };
  }

  async handleTurn(
    threadId: string,
    text: string,
    options?: {
      readonly turnId?: string;
      readonly signal?: AbortSignal;
      readonly onProgress?: (event: AssistantProgressEvent) => void;
    },
  ): Promise<GuestTurnResult> {
    await this.#hydrateRemoteContact();
    if (options?.signal?.aborted) {
      return { ok: false, code: TURN_CANCELLED_CODE, message: TURN_CANCELLED_MESSAGE };
    }
    if (this.#environment.guestDataIsRemote && !this.#threads.has(threadId)) await this.#loadRemoteThread(threadId);
    if (options?.signal?.aborted) {
      return { ok: false, code: TURN_CANCELLED_CODE, message: TURN_CANCELLED_MESSAGE };
    }
    const storedThread = this.#threads.get(threadId) ?? (this.#environment.guestDataIsRemote ? null : this.#loadThread(threadId));
    if (storedThread) this.#restoreAssistantFromGuestThread(threadId, storedThread);
    const result = await this.#handleTurn(threadId, text, options);
    if (this.#assistantRuntime?.takeExpiredPendingClear(threadId)) await this.#persistExpiredPendingClear(threadId);
    const decorated = this.#decorateResult(result);
    if (decorated.ok) {
      await this.#prefetchActiveLane(threadId);
      this.#rememberResult(threadId, decorated.discardUserInput ? undefined : text, decorated);
      if (this.#environment.guestDataIsRemote) await this.#persistRemoteThread(threadId);
    }
    await this.#flushRemoteContact();
    return this.#withJourney(threadId, decorated);
  }

  cancelTurn(threadId: string, turnId?: string): { readonly cancelled: boolean } {
    if (!THREAD_ID_PATTERN.test(threadId)) return { cancelled: false };
    if (turnId !== undefined && !isValidTurnId(turnId)) return { cancelled: false };
    if (this.#assistantRuntime) return this.#assistantRuntime.cancelTurn(threadId, turnId);
    return cancelThreadRun(this.#environment.database, threadId, turnId, this.#environment.guestPrincipal().id);
  }

  async #handleTurn(
    threadId: string,
    text: string,
    options?: {
      readonly turnId?: string;
      readonly signal?: AbortSignal;
      readonly onProgress?: (event: AssistantProgressEvent) => void;
    },
  ): Promise<GuestTurnResult> {
    if (!THREAD_ID_PATTERN.test(threadId)) {
      return {
        ok: false,
        code: "INVALID_THREAD",
        message: "Unknown conversation.",
      };
    }

    // ADR 0072/0080: pending confirmations and cancellations are resolved before any model request.
    if (this.#assistantRuntime) {
      const output = await this.#assistantRuntime.handleTurn(threadId, text, options);
      if (output.ok) {
        if (output.modelHandled) this.#modelCallBudget?.recordTurn("model");
        return this.#assistantResult(output);
      }
      if (!output.providerUnavailable) {
        return {
          ok: false,
          code: output.code ?? "CONCIERGE_UNAVAILABLE",
          message: output.message ?? "The assistant is unavailable.",
        };
      }
    }

    if (this.#assistantRuntime) this.#modelCallBudget?.recordTurn("fallback");

    const thread =
      this.#threads.get(threadId) ??
      (this.#environment.guestDataIsRemote ? null : this.#loadThread(threadId)) ??
      this.#createThread(threadId);
    const refreshed = this.#refreshWorkflow(thread);
    // Issue 04a AC1: every message gets a reply for the stage the Guest is in,
    // including when a refresh re-presents the current surface.
    const stageReply = this.#stageReply(thread, text);
    if (refreshed) {
      if (!refreshed.ok) return refreshed;
      const messages = [...refreshed.messages, ...(stageReply ?? [])];
      return {
        ...refreshed,
        messages:
          messages.length > 0
            ? messages
            : [
                this.#capabilityReply(
                  this.#guestStage(thread),
                  this.#currentUnit(thread),
                ),
              ],
      };
    }
    if (stageReply) return { ok: true, messages: stageReply, surfaces: [] };
    const replacement = this.#proposeDraftReplacement(thread, text);
    if (replacement) return replacement;
    const previousContext = thread.discoveryContext;
    // Issue 01: dates resolve against the injected clock and are never assumed.
    const facts = extractStayRequestFacts(text, {
      now: this.#environment.clock(),
    });
    const merged = mergeStayRequestContext(previousContext, facts, text);
    thread.discoveryContext = merged.context;
    // Issue 02 AC3: an unfilterable preference is acknowledged on every reply.
    const note = unsupportedPreferenceNote(facts.unsupportedPreferences);
    const acknowledged = (result: GuestTurnResult): GuestTurnResult =>
      note !== undefined && result.ok
        ? { ...result, messages: [...result.messages, note] }
        : result;
    if (merged.conflict) {
      // A location conflict is intentionally surfaced. No search runs until the
      // Guest resolves it, and every other accumulated constraint is retained.
      return acknowledged({
        ok: true,
        messages: [merged.conflict.question],
        surfaces: [],
      });
    }
    const resolution = this.#resolveStayRequestContext(merged.context, this.#environment.clock());
    if (resolution.kind !== "search") {
      // Clarifications, date confirmations and limit refusals never run a search.
      // Issue 57 (ADR 0106 amendment): a criterion clarification records the closed question it asks.
      if (resolution.kind === "clarify") this.#recordOpenQuestionForCriterion(thread, resolution.next);
      return acknowledged({
        ok: true,
        messages: [resolution.reply],
        surfaces: [],
        ...(resolution.kind === "clarify"
          ? this.#clarificationChips(thread, resolution.next)
          : {}),
      });
    }

    const providedFacts =
      Object.keys(facts).some((key) => key !== "unsupportedPreferences") ||
      merged.confirmedDates === true;
    const resolvedConflict =
      previousContext?.pendingLocationChange !== undefined &&
      merged.context.pendingLocationChange === undefined;
    if (!providedFacts && !resolvedConflict && thread.discoveryArtifact) {
      // Issue 10 (C4): "show me the apartment" opens a result, or asks which one, instead of being ignored.
      const viewIntent = viewResultIntent(text);
      if (viewIntent)
        return acknowledged(
          this.#viewResultFromChat(
            thread,
            thread.discoveryArtifact,
            viewIntent.position,
          ),
        );
      // An unrelated turn must not replace the current authoritative results.
      return acknowledged({
        ok: true,
        messages: [
          thread.draftId && !thread.requestId && !thread.offerId
            ? "Your Booking Request draft is still open. Use Return to complete it, or tell me if you want to change your dates, guests, or area."
            : "Your current search results are still active. Tell me how you would like to refine them, for example: “Only show two-bedroom apartments”.",
        ],
        surfaces: [],
      });
    }

    // Issue 57: a search answered the open question, so no code carries into the next turn.
    this.#recordOpenQuestion(thread, null);
    return acknowledged(this.#executeDiscovery(thread, resolution.filters, { stayLength: resolution.stayLength }));
  }

  #guestStage(thread: GuestThreadState): GuestStage {
    return stageForGuestThread(this.#stageInputs(thread));
  }

  /** The plain facts the Guest stage is read from (guest-stage.ts, issue 10). */
  #stageInputs(thread: GuestThreadState): GuestStageInputs {
    return {
      activeSurfaces: new Set(thread.activeSurfaces.keys()),
      offerId: Boolean(thread.offerId),
      requestId: Boolean(thread.requestId),
      draftId: Boolean(thread.draftId),
      unitDetail: Boolean(thread.unitDetail),
    };
  }

  #currentUnit(thread: GuestThreadState): Unit | null {
    const unitId =
      thread.unitDetail?.unitId ??
      (thread.requestId
        ? this.#environment.bookingRequestApp.getArtifact(
            thread.requestId,
            this.#environment.guestPrincipal(),
          ).facts.unitId
        : undefined);
    return unitId === undefined
      ? null
      : (this.#environment.unitRepository.findById(unitId) as Unit | null);
  }

  /**
   * The deterministic reply for a free-text turn once an apartment is chosen.
   * Facility questions are answered only from `unit.amenities`; guest text is
   * untrusted and never echoed (ADR-0075). Returns null before booking starts
   * when the turn should continue as discovery.
   */
  #stageReply(thread: GuestThreadState, text: string): string[] | null {
    const stage = this.#guestStage(thread);
    const unit = this.#currentUnit(thread);
    const answers =
      unit === null
        ? []
        : amenityQuestions(text).map((question) => {
            const listed = question.ids.find((id) =>
              unit.amenities.includes(id),
            );
            // Issue 11 (ADR 0077): the same sentences the assistant's facility answer reads (guest-content.ts).
            return listed === undefined
              ? GUEST_FACILITY_COPY.notListed(unit.title, question.label)
              : GUEST_FACILITY_COPY.listed(unit.title, guestAmenityLabel(listed));
          });
    const facts = extractStayRequestFacts(text, {
      now: this.#environment.clock(),
    });
    if (stage === "discovery" || stage === "unit" || stage === "draft") {
      // Draft changes belong to issue 14; a turn with new stay facts stays in discovery.
      const hasStayFacts = Object.keys(facts).some(
        (key) => key !== "unsupportedPreferences",
      );
      return answers.length > 0 && !hasStayFacts ? answers : null;
    }
    const change = stayChangeRequested(facts, text)
      ? [this.#changeExplanation(stage, unit)]
      : [];
    const replies = [...change, ...answers];
    return replies.length > 0 ? replies : [this.#capabilityReply(stage, unit)];
  }

  /** ADR-0005/0060: after submission nothing changes silently; say why or how. */
  #changeExplanation(
    stage: "request" | "offer" | "payment" | "booking",
    unit: Unit | null,
  ): string {
    if (stage === "request") return GUEST_CHANGE_EXPLANATION.request(unit?.operator?.name);
    if (stage === "offer") return GUEST_CHANGE_EXPLANATION.offer();
    if (stage === "payment") return GUEST_CHANGE_EXPLANATION.payment();
    return GUEST_CHANGE_EXPLANATION.booking();
  }

  /** Issue 11 (ADR 0077): the stage copy lives in guest-content.ts, shared with the assistant's stage reply. */
  #capabilityReply(stage: GuestStage, unit: Unit | null): string {
    const capabilityStage: GuestCapabilityStage =
      stage === "request" || stage === "offer" || stage === "payment" || stage === "booking" ? stage : "current";
    return guestCapabilityReply(
      capabilityStage,
      unit === null ? undefined : { title: unit.title, operatorName: unit.operator?.name },
    );
  }

  /**
   * Runs the authoritative discovery query for the accumulated context and
   * publishes its DiscoveryArtifact through the existing A2UI/Weaver surface.
   * The conversational layer never manufactures Units, prices or availability.
   */
  #executeDiscovery(
    thread: GuestThreadState,
    filters: StayRequestFilters,
    options: { readonly recordHistory?: boolean; /** Issue 19: the length the guest stated in months or weeks, for the reply. */ readonly stayLength?: StatedStayLength } = {},
  ): GuestTurnResult {
    if (options.recordHistory !== false && thread.discoveryContext) {
      thread.searchHistory.push({ ...thread.discoveryContext });
      // A storage bound for the durable projection, not a Guest-facing policy.
      if (thread.searchHistory.length > MAX_SEARCH_HISTORY)
        thread.searchHistory.splice(
          0,
          thread.searchHistory.length - MAX_SEARCH_HISTORY,
        );
    }
    const hadDraft = Boolean(thread.draftId && !thread.requestId && !thread.offerId);
    this.#prepareDiscovery(thread);
    const adapter = createWeaverWebAgentAdapter({
      query: {
        search: (query) => this.#environment.discoveryQuery.search(query),
      },
      createSurfaceId: () => thread.discoverySurfaceId,
    });
    const result = adapter.search({ ...filters });
    // Issue 19 (ADR 0092): a stay stated in months shows its nights and the months in brackets; nights and weeks show the dates only.
    const statedMonths = options.stayLength?.unit === "month" ? `, ${stayNightsLabel(options.stayLength.nights, options.stayLength)}` : "";
    thread.discoveryArtifact = result.artifact;
    // ADR 0106: the results on screen name this artifact, so a cold restore keeps this id.
    thread.discoveryArtifactId = result.artifact.id;
    thread.activeSurfaces.set(DISCOVERY_STAGE, thread.discoverySurfaceId);
    this.#emitTransition(thread, "unit.discovery.results_produced", {
      aggregateType: "discovery",
      aggregateId: result.artifact.id,
      surfaceId: thread.discoverySurfaceId,
    });

    return {
      ok: true,
      messages: [
        `I found ${result.artifact.facts.results.length} eligible place${result.artifact.facts.results.length === 1 ? "" : "s"} in ${filters.location}${filters.maxPriceKobo === undefined ? "" : ` within your ${formatNgnKobo(filters.maxPriceKobo)} budget (${GUEST_GLOSSARY.allInStayTotal})`} for your stay from ${formatGuestDay(filters.checkIn)} to ${formatGuestDay(filters.checkOut)}${statedMonths}. You can view the details below.`,
      ],
      ...(hadDraft
        ? {
            receipts: [
              "Started a new search. Your previous unsent Booking Request draft is no longer active.",
            ],
          }
        : {}),
      surfaces: [
        {
          surfaceId: result.surfaceId,
          a2uiMessages: result.a2uiMessages,
          mode: "inline-surface",
          summary: discoverySummary({
            location: filters.location,
            neighbourhood: filters.neighbourhood,
            partySize: filters.partySize,
          }),
          textFallback: result.fallback.message,
          conventionalRoute: result.fallback.conventionalRoute,
        },
      ],
    };
  }

  handleEvent(threadId: string, payload: unknown): GuestTurnResult {
    // Issue 06 (ADR 0070): an event on a thread with a mutating run in progress is refused, never applied on top of that run.
    if (this.#threadRunning(threadId)) return threadBusyRejection();
    const stored = this.#threads.get(threadId) ?? (this.#environment.guestDataIsRemote ? null : this.#loadThread(threadId));
    if (stored) this.#restoreAssistantFromGuestThread(threadId, stored);
    const result = this.#handleEvent(threadId, payload);
    const decorated = this.#decorateResult(result);
    if (decorated.ok) this.#rememberResult(threadId, undefined, decorated);
    return this.#withJourney(threadId, decorated);
  }

  async handleEventAsync(
    threadId: string,
    payload: unknown,
  ): Promise<GuestTurnResult> {
    // Issue 06 (ADR 0070): an event on a thread with a mutating run in progress is refused at once, with no wait behind the model.
    if (this.#threadRunning(threadId)) return threadBusyRejection();
    await this.#hydrateRemoteContact();
    if (this.#environment.guestDataIsRemote && !this.#threads.has(threadId)) await this.#loadRemoteThread(threadId);
    if (this.#threadRunning(threadId)) {
      await this.#flushRemoteContact();
      return threadBusyRejection();
    }
    const stored = this.#threads.get(threadId) ?? (this.#environment.guestDataIsRemote ? null : this.#loadThread(threadId));
    if (stored) this.#restoreAssistantFromGuestThread(threadId, stored);
    const event = readEventPayload(payload);
    if (
      this.#environment.payments &&
      event?.name === "shortlet.card-payment.initialize-checkout"
    ) {
      // Issue 06: the checkout awaits the payment provider and writes the shell thread, so it holds the thread's run. A typed turn
      // or another event that starts during the await is refused with THREAD_BUSY, and the run is released in finally.
      const runtime = this.#assistantRuntime;
      const release = runtime ? runtime.beginShellRun(threadId) : (() => undefined);
      if (release === undefined) {
        await this.#flushRemoteContact();
        return threadBusyRejection();
      }
      let result: GuestTurnResult;
      try {
        result = await this.#handlePaystackCardCheckout(threadId, event);
      } finally {
        release();
      }
      const decorated = this.#decorateResult(result);
      if (decorated.ok) {
        await this.#prefetchActiveLane(threadId);
        this.#rememberResult(threadId, undefined, decorated);
        if (this.#environment.guestDataIsRemote) await this.#persistRemoteThread(threadId);
      }
      await this.#flushRemoteContact();
      return this.#withJourney(threadId, decorated);
    }
    await this.#prefetchEventTarget(threadId, payload);
    const handled = this.#handleEvent(threadId, payload);
    if (this.#assistantRuntime?.takeExpiredPendingClear(threadId)) await this.#persistExpiredPendingClear(threadId);
    const result = this.#decorateResult(handled);
    // ADR 0093: keep each durable work projection current for reads through any linked principal; remote compositions persist it below.
    if (result.ok) await this.#prefetchActiveLane(threadId);
    if (result.ok) this.#rememberResult(threadId, undefined, result);
    if (result.ok && this.#environment.guestDataIsRemote) await this.#persistRemoteThread(threadId);
    await this.#flushRemoteContact();
    return this.#withJourney(threadId, result);
  }

  #reportCardCheckoutFailure(reason: CardCheckoutFailureReason, statusClass?: PaystackProviderStatusClass): void {
    this.#onCardCheckoutFailed?.({ code: "CARD_CHECKOUT_FAILED", reason, ...(statusClass === undefined ? {} : { statusClass }) });
  }

  /** Reports a closed reason (and, for a provider rejection, its closed status class) and returns the unchanged guest-visible result. */
  #rejectCardCheckout(reason: CardCheckoutFailureReason, result: GuestTurnResult, statusClass?: PaystackProviderStatusClass): GuestTurnResult {
    this.#reportCardCheckoutFailure(reason, statusClass);
    return result;
  }

  async #handlePaystackCardCheckout(
    threadId: string,
    event: GuestEventPayload,
  ): Promise<GuestTurnResult> {
    if (!this.#environment.payments)
      return {
        ok: false,
        code: "PAYSTACK_UNAVAILABLE",
        message: "Secure card checkout is unavailable.",
      };
    if (!threadId || !THREAD_ID_PATTERN.test(threadId))
      return this.#rejectCardCheckout("action_rejected", {
        ok: false,
        code: "INVALID_THREAD",
        message: "Unknown conversation.",
      });
    const thread = this.#threads.get(threadId) ?? (this.#environment.guestDataIsRemote ? null : this.#loadThread(threadId));
    if (!thread)
      return this.#rejectCardCheckout("action_rejected", {
        ok: false,
        code: "UNKNOWN_THREAD",
        message: "Unknown conversation.",
      });
    const activeSurfaceId = thread.activeSurfaces.get(PAYMENT_STAGE);
    if (!activeSurfaceId || activeSurfaceId !== event.surfaceId)
      return this.#rejectCardCheckout("action_rejected", {
        ok: false,
        code: "STALE_SURFACE",
        message:
          "That action is no longer available; please use the current options.",
      });
    // The contact pre-check chooses the input surface only; the gate below stays the authority (ADR 0106).
    const contactPrompt = this.#paymentContactPrompt(thread, event);
    if (contactPrompt) return contactPrompt;
    const resolved = resolveCardPaymentServerEvent({
      event: this.#handoff(event),
      application: this.#environment.cardPaymentApp,
      principal: this.#environment.guestPrincipal(),
    });
    if (!resolved.ok) return this.#rejectCardCheckout("action_rejected", resolved);
    try {
      // Issue 06 (M13): the provider await is bounded, so a call that never resolves releases the thread's run (see the constant).
      const session = await this.#boundProviderCall(
        this.#environment.cardPaymentApp.initializePaystackCheckout(
          thread.offerId!,
          this.#environment.guestPrincipal(),
          this.#environment.payments,
        ),
      );
      const artifact = this.#environment.cardPaymentApp.getArtifact(
        thread.offerId!,
        this.#environment.guestPrincipal(),
      );
      return this.#cardCheckoutHandoff(thread, artifact, session.checkoutId);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (/email address is required/i.test(message))
        return this.#contactSurface(thread, "email", event.context ?? {});
      if (/phone number is required/i.test(message))
        return this.#contactSurface(thread, "phone", { ...(event.context ?? {}), resumeAction: "payment" });
      const reason = cardCheckoutFailureReason(error);
      return this.#rejectCardCheckout(
        reason,
        {
          ok: false,
          code: "ACTION_NOT_AUTHORIZED",
          message: GUEST_PAYMENT_COPY.checkoutStartFailed,
        },
        reason === "provider_rejected" ? cardCheckoutProviderStatusClass(error) : undefined,
      );
    }
  }

  /** Issue 06 (M13): races a provider call against the checkout bound. A late result of a call that outlives the bound is ignored. */
  async #boundProviderCall<T>(call: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const bound = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new PaystackProviderFailure("provider_unreachable", "Paystack checkout provider call exceeded its bound")), this.#paystackCheckoutTimeoutMs);
    });
    try {
      return await Promise.race([call, bound]);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * The contact prompt a payment start needs before its command runs: phone first, then email, as the domain checks them
   * (card-payment.ts). A prompt is offered only for an offer the payer can still pay: accepted, inside its payment window,
   * with the payer's initialize action on the artifact. Any other offer gets no prompt and falls through to the gate, which
   * rejects it closed (ADR 0106). The result carries no contact value (ADR 0093).
   */
  #paymentContactPrompt(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult | undefined {
    const environment = this.#environment;
    const principal = environment.guestPrincipal();
    let payable: boolean;
    try {
      const offer = environment.conditionalOfferApp.getOffer(thread.offerId!);
      const artifact = environment.cardPaymentApp.getArtifact(thread.offerId!, principal);
      payable =
        offer.status === "accepted" &&
        environment.clock().getTime() < new Date(offer.paymentWindow.expiresAt).getTime() &&
        artifact.actions.some((action) => action.type === "initialize_checkout");
    } catch {
      return undefined;
    }
    if (!payable) return undefined;
    const contact = environment.guestContactApp.get(principal);
    if (!contact?.phoneNumber)
      return this.#contactSurface(thread, "phone", { ...(event.context ?? {}), resumeAction: "payment" });
    if (!contact.contactEmail)
      return this.#contactSurface(thread, "email", event.context ?? {});
    return undefined;
  }

  #handleEvent(threadId: string, payload: unknown): GuestTurnResult {
    const event = readEventPayload(payload);
    if (!event) {
      return {
        ok: false,
        code: "INVALID_EVENT",
        message: "The action could not be processed.",
      };
    }
    if (!THREAD_ID_PATTERN.test(threadId)) {
      return {
        ok: false,
        code: "INVALID_THREAD",
        message: "Unknown conversation.",
      };
    }

    if (this.#assistantRuntime) {
      if (
        event.name === ASSISTANT_CONFIRM_ACTION_EVENT ||
        event.name === ASSISTANT_CANCEL_ACTION_EVENT ||
        event.name === TASK_START_EVENT ||
        event.name === TASK_SWITCH_EVENT ||
        event.name === COMMERCE_CHECKOUT_CONFIRM_ACTION ||
        this.#assistantRuntime.acceptsPackEvent(event.name)
      ) {
        // Issue 03 follow-up (ADR 0074, ADR 0070): the runtime authorises a confirm or cancel by the surface id in the event
        // context. The surface the guest acted on is the event's own surface id, so the two must agree, or the event is
        // refused as stale before any action is looked up.
        if (
          (event.name === ASSISTANT_CONFIRM_ACTION_EVENT || event.name === ASSISTANT_CANCEL_ACTION_EVENT) &&
          (typeof event.surfaceId !== "string" || (event.context as { readonly surfaceId?: unknown } | undefined)?.surfaceId !== event.surfaceId)
        ) {
          return { ok: false, code: "STALE_SURFACE", message: "That action is no longer active." };
        }
        const output = this.#assistantRuntime.handleAssistantEvent(
          threadId,
          event.name,
          event.context,
        );
        if (!output.ok) {
          return {
            ok: false,
            code: output.code ?? "UNSUPPORTED_EVENT",
            message: output.message ?? "The action failed.",
          };
        }
        // Issue 18 AC7: an assistant event is remembered the way a turn is, so its pending card (and the task state that holds it) is
        // written to the guest thread and survives a cold restore. No timeline text is added (userText is undefined).
        const eventResult = this.#assistantResult(output);
        if (eventResult.ok) this.#rememberResult(threadId, undefined, eventResult);
        return eventResult;
      }
    }

    const thread = this.#threads.get(threadId) ?? (this.#environment.guestDataIsRemote ? null : this.#loadThread(threadId));
    if (!thread) {
      return {
        ok: false,
        code: "UNKNOWN_THREAD",
        message: "Unknown conversation.",
      };
    }

    const stage = EVENT_STAGE_ALLOW_LIST[event.name];
    if (!stage) {
      return {
        ok: false,
        code: "UNSUPPORTED_EVENT",
        message: "That action is not available.",
      };
    }
    // The strip exists once the thread has criteria; its freshness is checked by `basedOn`.
    if (stage === CRITERIA_STAGE && thread.discoveryContext)
      thread.activeSurfaces.set(
        CRITERIA_STAGE,
        criteriaSurfaceId(thread.threadId),
      );
    const activeSurfaceId = thread.activeSurfaces.get(stage);
    // Guest UI consistency issue 05: the comparison offers a View per stay; it is the same authoritative view-unit event, sent from the current comparison.
    const viewFromComparison =
      event.name === "shortlet.discovery.view-unit" &&
      thread.activeSurfaces.get(COMPARE_STAGE) === event.surfaceId;
    if (
      !viewFromComparison &&
      (!activeSurfaceId || activeSurfaceId !== event.surfaceId)
    ) {
      const duplicate =
        event.name === "shortlet.card-payment.verify-return" &&
        thread.activeSurfaces.has(BOOKING_STAGE);
      this.#emitTransition(
        thread,
        duplicate
          ? "interaction.duplicate_command_rejected"
          : "interaction.stale_surface_rejected",
        {
          aggregateType: duplicate ? "payment" : "interaction_surface",
          aggregateId: duplicate
            ? (thread.offerId ?? thread.threadId)
            : event.surfaceId,
          surfaceId: event.surfaceId,
          reasonCode: duplicate ? "DUPLICATE_COMMAND" : "STALE_SURFACE",
        },
      );
      return {
        ok: false,
        code: "STALE_SURFACE",
        message:
          "That action is no longer available; please use the current options.",
      };
    }

    switch (event.name) {
      case SEE_ALL_DISCOVERY_EVENT:
        return this.#handleSeeAllDiscovery(thread, event);
      case COMPARE_UNIT_EVENT:
        return this.#handleCompare(thread, event);
      case COMPARE_BACK_EVENT:
        return this.#handleCompareBack(thread, event);
      case DRAFT_REPLACEMENT_ACCEPT_EVENT:
        return this.#handleDraftReplacementAccept(thread, event);
      case DRAFT_REPLACEMENT_KEEP_EVENT:
        return this.#handleDraftReplacementKeep(thread, event);
      case "shortlet.discovery.view-unit":
        return this.#handleViewUnit(thread, event);
      case REQUEST_TO_BOOK_EVENT:
        return this.#handleRequestToBook(thread, event);
      case BACK_TO_RESULTS_EVENT:
        return this.#handleBackToResults(thread, event);
      case CRITERIA_EDIT_EVENT:
        return this.#handleCriteriaEdit(thread, event);
      case CRITERIA_UNDO_EVENT:
        return this.#handleCriteriaUndo(thread, event);
      case CRITERIA_RESULTS_EVENT:
        return this.#handleCriteriaResults(thread, event);
      case "shortlet.conditional-offer.accept":
        return this.#handleOfferAccept(thread, event);
      case "shortlet.card-payment.initialize-checkout":
        return this.#handleCardCheckout(thread, event);
      case CARD_PAYMENT_EDIT_EMAIL_EVENT:
        return this.#handlePaymentEditEmail(thread, event);
      case "shortlet.card-payment.verify-return":
        return this.#handlePaymentReturn(thread, event);
      case "shortlet.request-draft.edit":
        return this.#handleDraftEdit(thread, event);
      case REQUEST_DRAFT_REVIEW_EVENT:
        return this.#handleDraftReview(thread, event);
      case REQUEST_DRAFT_SUBMIT_EVENT:
        return this.#handleDraftSubmit(thread, event);
      case GUEST_PHONE_SUBMIT_EVENT:
        return this.#handlePhoneSubmit(thread, event);
      case GUEST_EMAIL_SUBMIT_EVENT:
        return this.#handleEmailSubmit(thread, event);
      default:
        return {
          ok: false,
          code: "UNSUPPORTED_EVENT",
          message: "That action is not available.",
        };
    }
  }

  reset(): void {
    this.#threads.clear();
    this.#assistantRuntime?.reset();
    const config = this.#environment.config;
    this.#environment.close();
    resetLocalGuestFixture(config.databasePath);
    this.#environment = LocalGuestEnvironment.openNode(config);
  }

  /**
   * Issue 06b: an owner-checked conventional booking page (ADR-0080 parity).
   * Every check fails closed to null: the principal must be this runtime's
   * Guest, the record must be correlated by one of the Guest's own threads,
   * and the domain record must name the Guest (ADR-0070). Reads go through the
   * conventional view functions, never an agent-only path (ADR-0072).
   */
  async conventionalBookingPage(
    kind: ConventionalBookingPageKind,
    id: string,
    principal: CommandPrincipal,
  ): Promise<ConventionalBookingPage | null> {
    const environment = this.#environment;
    const guest = environment.guestPrincipal();
    if (
      principal.role !== "guest" ||
      !principal.id ||
      principal.id !== guest.id ||
      !principal.tenantId ||
      principal.tenantId !== environment.config.tenantId ||
      id === ""
    )
      return null;
    try {
      for (const record of await environment.guestData.findThreadsForPrincipal(
        principal.id,
        principal.tenantId,
      )) {
        let projection: GuestPersistentProjection | null = null;
        try {
          projection = parseGuestProjection(
            JSON.parse(record.threadJson) as unknown,
          );
        } catch {
          projection = null;
        }
        if (!projection) continue;
        const correlated =
          kind === "draft"
            ? projection.draftId === id
            : kind === "request"
              ? projection.requestId === id
              : kind === "offer"
                ? projection.offerId === id
                : !!projection.offerId &&
                  this.#snapshotContractId(projection.offerId) === id;
        if (!correlated) continue;
        const thread =
          this.#threads.get(record.threadId) ??
          (environment.guestDataIsRemote ? await this.#loadRemoteThread(record.threadId) : this.#loadThread(record.threadId));
        if (!thread) return null;
        const page = this.#bookingPage(thread, kind, id, principal);
        const journey = this.#journeyFor(thread);
        return page === null || journey === undefined
          ? page
          : { ...page, journey };
      }
    } catch {
      return null;
    }
    return null;
  }

  /**
   * Guest UI consistency issue 03: the journey rail for a standalone page. Only the Guest's own thread resolves
   * (ADR-0070); anything else is undefined, and the page then shows no rail rather than someone else's progress.
   */
  async journeyForThread(
    threadId: string,
    principal: CommandPrincipal,
  ): Promise<GuestJourney | undefined> {
    const environment = this.#environment;
    const guest = environment.guestPrincipal();
    if (
      principal.role !== "guest" ||
      !principal.id ||
      principal.id !== guest.id ||
      !principal.tenantId ||
      principal.tenantId !== environment.config.tenantId
    )
      return undefined;
    if (
      !(await environment.guestData.findThreadsForPrincipal(principal.id, principal.tenantId))
        .some((record) => record.threadId === threadId)
    )
      return undefined;
    const thread = this.#threads.get(threadId) ?? (environment.guestDataIsRemote ? await this.#loadRemoteThread(threadId) : this.#loadThread(threadId));
    return thread === null ? undefined : this.#journeyFor(thread);
  }

  /** ADR-0072/0080: conventional forms resolve the same current action and handler as Weaver. */
  async conventionalRequestAction(
    id: string,
    action: "review" | "submit",
    surfaceId: string,
    principal: CommandPrincipal,
  ): Promise<GuestTurnResult> {
    const page = await this.conventionalBookingPage("draft", id, principal);
    const thread = page === null ? undefined : this.#threads.get(page.threadId);
    if (
      !page ||
      !thread ||
      thread.requestId ||
      thread.offerId ||
      thread.draftId !== id ||
      !surfaceId ||
      thread.activeSurfaces.get(REQUEST_STAGE) !== surfaceId ||
      page.requestScreen?.primary.surfaceId !== surfaceId ||
      page.requestScreen.state !== (action === "review" ? "draft" : "review")
    ) {
      return {
        ok: false,
        code: "STALE_SURFACE",
        message:
          "That action is no longer available; please use the current options.",
      };
    }
    const candidate = this.#draftArtifact(
      thread,
      action === "review" ? "draft" : "review",
    ).actions[0];
    if (!candidate || candidate.type !== action)
      return {
        ok: false,
        code: "ACTION_NOT_AUTHORIZED",
        message: "That action is not available.",
      };
    return this.handleEventAsync(page.threadId, {
      name:
        action === "review"
          ? REQUEST_DRAFT_REVIEW_EVENT
          : REQUEST_DRAFT_SUBMIT_EVENT,
      surfaceId,
      sourceComponentId: "request-form",
      timestamp: this.#environment.clock().toISOString(),
      context: {
        artifactId: candidate.artifactId,
        draftId: candidate.draftId,
        expectedStatus: candidate.expectedStatus,
        projectionVersion: candidate.projectionVersion,
      },
    });
  }

  /** ADR 0080: a conventional contact save resumes the same review task. */
  async conventionalResumeReview(id: string, principal: CommandPrincipal): Promise<void> {
    const page = await this.conventionalBookingPage("draft", id, principal);
    const thread = page ? this.#threads.get(page.threadId) : undefined;
    if (!thread || thread.draftId !== id || thread.requestId || thread.offerId || this.#threadRunning(thread.threadId)) return;
    if (thread.activeContact?.kind !== "phone" || thread.activeContact.resumeContext.resumeAction !== "review") return;
    await this.#hydrateRemoteContact();
    const result = this.#decorateResult(this.#handleDraftReview(thread, { name: REQUEST_DRAFT_REVIEW_EVENT, surfaceId: thread.activeContact.surfaceId, sourceComponentId: "contact-form", timestamp: this.#environment.clock().toISOString(), context: { artifactId: requestDraftArtifactId(id), draftId: id } }));
    if (result.ok) await this.#prefetchActiveLane(thread.threadId);
    if (result.ok) this.#rememberResult(thread.threadId, undefined, result);
    if (result.ok && this.#environment.guestDataIsRemote) await this.#persistRemoteThread(thread.threadId);
  }

  /** ADR 0072/0074: native edits bind to the same current draft surface. */
  async conventionalDraftEdit(id: string, surfaceId: string, input: { checkIn: string; checkOut: string; partySize: number }, principal: CommandPrincipal): Promise<GuestTurnResult> {
    const page = await this.conventionalBookingPage("draft", id, principal);
    if (!page || !surfaceId || page.requestScreen?.primary.surfaceId !== surfaceId)
      return { ok: false, code: "STALE_SURFACE", message: GUEST_REQUEST_EDIT_COPY.stale };
    return this.handleEventAsync(page.threadId, { name: "shortlet.request-draft.edit", surfaceId, sourceComponentId: "request-edit-form", timestamp: this.#environment.clock().toISOString(), context: { draftId: id, ...input } });
  }

  /** ADR-0072/0080: the native form resolves current server authority, then reuses the Weaver command handler. */
  async conventionalOfferAccept(
    id: string,
    surfaceId: string,
    principal: CommandPrincipal,
  ): Promise<GuestTurnResult> {
    const page = await this.conventionalBookingPage("offer", id, principal);
    const thread = page ? this.#threads.get(page.threadId) : undefined;
    if (
      !page ||
      !thread ||
      !surfaceId ||
      thread.activeSurfaces.get(OFFER_STAGE) !== surfaceId ||
      page.offerScreen?.accept?.surfaceId !== surfaceId
    ) {
      return {
        ok: false,
        code: "STALE_SURFACE",
        message:
          "That action is no longer available; please use the current options.",
      };
    }
    const action = this.#environment.conditionalOfferApp.getArtifact(
      id,
      principal,
    ).actions[0];
    if (!action)
      return {
        ok: false,
        code: "ACTION_NOT_AUTHORIZED",
        message: "That action is not available.",
      };
    return this.handleEventAsync(page.threadId, {
      name: "shortlet.conditional-offer.accept",
      surfaceId,
      sourceComponentId: "offer-form",
      timestamp: this.#environment.clock().toISOString(),
      context: {
        artifactId: action.artifactId,
        offerId: action.offerId,
        expectedStatus: action.expectedStatus,
        offerVersion: action.offerVersion,
        projectionVersion: action.projectionVersion,
        confirmationToken: action.confirmationToken,
      },
    });
  }

  async conventionalOfferSearch(
    id: string,
    principal: CommandPrincipal,
  ): Promise<string | null> {
    const page = await this.conventionalBookingPage("offer", id, principal);
    const thread = page ? this.#threads.get(page.threadId) : undefined;
    if (!page?.offerScreen?.searchPath || !thread?.discoveryArtifact)
      return null;
    return conventionalSearchRoute(thread.discoveryArtifact.facts.filters);
  }

  async conventionalRequestSearch(
    id: string,
    principal: CommandPrincipal,
  ): Promise<string | null> {
    const page = await this.conventionalBookingPage("request", id, principal);
    const thread = page === null ? undefined : this.#threads.get(page.threadId);
    if (
      !page ||
      !thread?.discoveryArtifact ||
      page.requestScreen?.state !== "not-accepted"
    )
      return null;
    return conventionalSearchRoute(thread.discoveryArtifact.facts.filters);
  }

  /**
   * Rules 02 / ADR 0099 decision 5: composes the guest's grouped, ordered list across all registered packs
   * without reading any pack's transaction state directly.
   */
  get packs(): readonly AssistantDomainPack[] {
    return this.#packs;
  }

  async planRows(
    principal: CommandPrincipal,
    identity?: GuestIdentity,
    now: Date = this.#environment.clock(),
    onDiagnostic?: (event: PlanRowsDiagnostic) => void,
  ): Promise<ComposedPlanRows> {
    return composePlanRows(this.#packs, { principal, identity }, now, {
      ...(onDiagnostic === undefined ? {} : { onDiagnostic }),
    });
  }

  /**
   * Issue 13a: the Guest's live committed work across all of their threads,
   * so a new conversation can say it is unaffected (ADR-0079). Read-only and
   * derived from the authoritative stays plan collector; an unreadable, failed
   * or expired record is never listed. Fails closed to an empty list for any
   * principal that is not this runtime's Guest (ADR-0070).
   */
  async committedWork(
    principal: CommandPrincipal,
    identity?: GuestIdentity,
  ): Promise<GuestCommittedWork[]> {
    try {
      const entries = await collectStaysPlanEntries(
        this.#environment,
        { principal, identity },
        this.#environment.clock(),
      );
      return entries.flatMap((entry) => (entry.committedWork ? [entry.committedWork] : []));
    } catch {
      return [];
    }
  }

  #snapshotContractId(offerId: string): string | null {
    const snapshot =
      this.#environment.interactionStore.findBookingSnapshotByOfferId(offerId);
    if (!snapshot) return null;
    const contract: unknown = JSON.parse(snapshot.contractJson);
    return isPlainRecord(contract) && typeof contract.contractId === "string"
      ? contract.contractId
      : null;
  }

  #bookingPage(
    thread: GuestThreadState,
    kind: ConventionalBookingPageKind,
    id: string,
    principal: CommandPrincipal,
  ): ConventionalBookingPage | null {
    const environment = this.#environment;
    if (kind === "draft") {
      const draft: unknown = environment.bookingRequestApp.getDraft(id);
      if (
        !isPlainRecord(draft) ||
        !isPlainRecord(draft.primaryGuest) ||
        draft.primaryGuest.id !== principal.id
      )
        return null;
      // The page mirrors the view the thread is on: the draft, or its review.
      const review =
        thread.activeSurfaces
          .get(REQUEST_STAGE)
          ?.includes(":request:review:") === true;
      const artifact = this.#draftArtifact(thread, review ? "review" : "draft");
      // ADR-0074/0078: historical links remain readable, but a sent request removes the draft's material authority.
      const surfaceId =
        thread.requestId || thread.offerId
          ? ""
          : (thread.activeSurfaces.get(REQUEST_STAGE) ?? "");
      return {
        threadId: thread.threadId,
        requestScreen: draftScreenContent(
          artifact,
          conventionalRequestDraftRoute(id),
          surfaceId,
          thread.threadId,
        ),
        summary: review ? "Request review" : "Request Draft",
        textFallback: this.#draftFallback(artifact),
        stay: {
          unitTitle: artifact.facts.unitTitle,
          checkIn: artifact.facts.checkIn,
          checkOut: artifact.facts.checkOut,
          nights: artifact.facts.nights,
          guestCount: artifact.facts.occupants.length,
          allInStayTotalKobo: artifact.facts.allInStayTotalKobo,
          refundableSecurityDepositKobo:
            artifact.facts.refundableSecurityDepositKobo,
          amountDueNowIsConditional: true,
          ...(review
            ? { amountDueNowKobo: artifact.facts.amountDueNowKobo }
            : {}),
        },
      };
    }
    if (kind === "request") {
      getConventionalBookingRequestView(
        environment.bookingRequestApp,
        id,
        principal,
      );
      if (
        !primaryGuestIs(
          environment.bookingRequestApp.getRequest(id),
          principal,
        )
      )
        return null;
      const surface = this.#requestSurface(thread, id);
      const artifact = environment.bookingRequestApp.getArtifact(id, principal);
      const unit = environment.unitRepository.findById(artifact.facts.unitId);
      return {
        threadId: thread.threadId,
        requestScreen: requestScreenContent(
          artifact,
          conventionalBookingRequestRoute(id),
          unit?.operator.name,
        ),
        summary: surface.summary ?? GUEST_GLOSSARY.bookingRequest,
        textFallback: surface.textFallback ?? "",
        stay: {
          unitTitle: unit?.title ?? `Your selected ${GUEST_GLOSSARY.unit}`,
          checkIn: artifact.facts.checkIn,
          checkOut: artifact.facts.checkOut,
          nights: artifact.facts.nights,
          guestCount: artifact.facts.occupants.length,
          ...(artifact.facts.quote
            ? {
                allInStayTotalKobo: artifact.facts.quote.allInStayTotalKobo,
                refundableSecurityDepositKobo:
                  artifact.facts.quote.refundableSecurityDepositKobo,
                amountDueNowKobo: artifact.facts.quote.totalAmountDueNowKobo,
                amountDueNowIsConditional: true,
              }
            : {}),
        },
      };
    }
    if (kind === "offer") {
      const offer = environment.conditionalOfferApp.getOffer(id);
      const payerId = offer.parties.distinctPayer?.id;
      const isParty =
        !!principal.id &&
        (offer.parties.primaryGuest.id === principal.id ||
          (!!payerId && payerId === principal.id));
      if (!isParty || !offer.tenantId || offer.tenantId !== principal.tenantId)
        return null;
      const { artifact } = getConventionalConditionalOfferView(
        environment.conditionalOfferApp,
        id,
        principal,
      );
      return {
        threadId: thread.threadId,
        offerScreen: offerScreenContent(
          artifact,
          conventionalConditionalOfferRoute(id),
          thread.activeSurfaces.get(OFFER_STAGE) ?? "",
          environment.clock(),
          formatNgnKobo(artifact.facts.totalAmountDueNowKobo),
        ),
        summary:
          artifact.facts.status === "expired"
            ? `${GUEST_GLOSSARY.conditionalBookingOffer} expired`
            : GUEST_GLOSSARY.conditionalBookingOffer,
        textFallback: this.#offerFallback(artifact),
        stay: {
          unitTitle: artifact.facts.unitTitle,
          checkIn: artifact.facts.checkIn,
          checkOut: artifact.facts.checkOut,
          nights: artifact.facts.nights,
          guestCount: artifact.facts.occupants.length,
          allInStayTotalKobo: artifact.facts.allInStayTotalKobo,
          refundableSecurityDepositKobo:
            artifact.facts.refundableSecurityDepositKobo,
          amountDueNowKobo: artifact.facts.totalAmountDueNowKobo,
        },
      };
    }
    // The contract view is authorized by the domain for the contract's parties.
    getConventionalBookingContractView(environment.contractApp, id, principal);
    const artifact = this.#contractArtifact(id);
    return {
      threadId: thread.threadId,
      confirmation: confirmationContent(
        artifact,
        thread.threadId,
        conventionalBookingContractRoute(id),
        this.#confirmedBookingFallback(artifact),
      ),
      summary: "Reservation confirmed",
      textFallback: this.#confirmedBookingFallback(artifact),
      stay: {
        unitTitle: artifact.facts.unitTitle ?? `Your ${GUEST_GLOSSARY.unit}`,
        checkIn: artifact.facts.checkIn,
        checkOut: artifact.facts.checkOut,
        nights: artifact.facts.nights,
        guestCount: artifact.facts.occupants.length,
        ...(artifact.facts.allInStayTotalKobo === undefined
          ? {}
          : { allInStayTotalKobo: artifact.facts.allInStayTotalKobo }),
        ...(artifact.facts.refundableSecurityDepositKobo === undefined
          ? {}
          : {
              refundableSecurityDepositKobo:
                artifact.facts.refundableSecurityDepositKobo,
            }),
        amountPaidKobo: artifact.facts.amountPaidKobo,
      },
    };
  }

  /**
   * Issue 03g (ADR 0107 decision 6): the presentation a thread presents before it has stored state, so a fresh conversation still
   * carries its mode and the registered modes. The mode is derived as for a read (decision 2); the client never sets it.
   */
  presentationFor(threadId: string): { readonly mode: ModePresentation; readonly verticals?: readonly GuestVertical[] } {
    return { mode: this.#modeFor(threadId), ...(this.#assistantRuntime ? { verticals: this.#verticals() } : {}) };
  }

  /**
   * Issue 15 (ADR 0106): record the server-known subject an Ask bar link opened the conversation with. Ids and a closed kind
   * only; it grants no authority and adds no guest text. Persisted on the thread so a cold restore reads it back.
   */
  applyAskSubject(threadId: string, subject: PersistedAskSubject | null): void {
    if (!THREAD_ID_PATTERN.test(threadId) || subject === null) return;
    const parsed = parsePersistedAskSubject(subject);
    if (parsed === null) return;
    const thread = this.#threads.get(threadId) ?? (this.#environment.guestDataIsRemote ? null : this.#loadThread(threadId)) ?? this.#createThread(threadId);
    thread.askSubject = parsed;
    // A session-scoped runtime's thread is persisted as it is created so the subject survives a cold restore before any turn.
    if (!this.#environment.guestDataIsRemote) this.#persistThread(thread);
  }

  /** Issue 15 (ADR 0106): the persisted subject, read back from the projection; null when the conversation has none. */
  askSubjectFor(threadId: string): PersistedAskSubject | null {
    return this.#threads.get(threadId)?.askSubject ?? null;
  }

  /**
   * Issue 15 (ADR 0106): the subject as the shell shows it. The label is the same approved Ask copy the link carried; the title
   * is server data (a stay title) when the subject names a record this principal may see. It reads the projection, never the URL,
   * and its absence adds nothing to the page.
   */
  askSubjectPresentation(threadId: string): GuestAskSubject | undefined {
    const thread = this.#threads.get(threadId);
    const subject = thread?.askSubject ?? null;
    if (thread === undefined || subject === null) return undefined;
    // The id was validated against this principal's eligible units when it arrived; here it only supplies the title.
    return askSubjectView(subject, (id) => {
      const unit = this.#environment.unitRepository.findById(id) as Unit | null;
      return unit === null ? null : unit.title;
    });
  }

  getState(threadId: string, principalIds?: readonly string[]): GuestStateSnapshot | undefined {
    const thread = this.#threads.get(threadId) ?? (this.#environment.guestDataIsRemote ? null : this.#loadThread(threadId, principalIds));
    if (!thread) return undefined;
    this.#rebuildAssistantDiscovery(thread);
    this.#refreshAssistantSurface(thread);
    this.#restoreAssistantFromGuestThread(threadId, thread);
    const priorSurfaceId = thread.lastSurfaces.at(-1)?.surfaceId;
    const refreshed = this.#refreshWorkflow(thread);
    const decorated = refreshed ? this.#decorateResult(refreshed) : null;
    if (decorated?.ok && decorated.surfaces.length > 0) {
      thread.lastSurfaces = [...decorated.surfaces];
      this.#rememberResult(threadId, undefined, decorated);
    }
    const normalized = this.#decorateResult({
      ok: true,
      messages: [],
      surfaces: thread.lastSurfaces,
    });
    if (!normalized.ok) return undefined;
    thread.lastSurfaces = [...normalized.surfaces];
    if (
      priorSurfaceId !== undefined &&
      thread.lastSurfaces.at(-1)?.surfaceId !== priorSurfaceId
    ) {
      this.#emitTransition(thread, "interaction.cross_tab_recovery_occurred", {
        aggregateType: "interaction_thread",
        aggregateId: threadId,
      });
    }
    const journey = this.#journeyFor(thread);
    const criteria = this.#criteriaFor(thread);
    // Issue 03d: the response carries the active lane only.
    this.#alignTimelineLane(threadId, thread);
    const last = thread.timeline.at(-1);
    const suggestion = last?.role === "assistant"
      ? this.#assistantRuntime?.restoredModeSuggestion(threadId, last.text) : undefined;
    const askSubject = this.askSubjectPresentation(threadId);
    return {
      ok: true,
      threadId,
      timeline: [...thread.timeline],
      surfaces: this.#withWaiting(thread, this.#withOpenProposalCard(threadId, normalized.surfaces)),
      ...(askSubject === undefined ? {} : { askSubject }),
      ...(journey === undefined ? {} : { journey }),
      ...(criteria === undefined ? {} : { criteria }),
      mode: this.#modeFor(threadId),
      ...(suggestion ?? {}),
      ...(this.#assistantRuntime?.hasThread(threadId) ? { tasks: this.#assistantRuntime.getTaskRail(threadId) } : {}),
      // Issue 03g: the registered modes are offered on a fresh thread too, so the strip exists before the first message.
      ...(this.#assistantRuntime ? { verticals: this.#verticals() } : {}),
    };
  }

  /**
   * ADR 0107 decision 2 (issue 03c): the mode the thread's active task presents as, derived on the server from that task's pack.
   * The default mode when the thread has no active task, its domain is not registered, or its pack declares no presentation. A
   * mode sent by the client is never read here.
   */
  #modeFor(threadId: string): ModePresentation {
    return this.#assistantRuntime?.activePresentation(threadId) ?? this.#defaultMode;
  }

  /**
   * Issue 03d (ADR 0107 decision 11): `thread.timeline` is the active lane. When the runtime's active task has changed, the outgoing lane
   * is kept under its task id and the target's lane becomes the timeline. Every read and write of the timeline calls this first. A
   * thread with no runtime thread has one lane, so nothing moves.
   */
  #alignTimelineLane(threadId: string, thread: GuestThreadState): void {
    const activeTaskId = this.#assistantRuntime?.activeTaskIdFor(threadId);
    if (activeTaskId === undefined || activeTaskId === thread.timelineTaskId) return;
    // Issue 03h (AC10): a lane that becomes active is loaded from its rows first, so a switch never shows an empty or stale lane. A remote
    // composition loads it before the turn writes (`#prefetchActiveLane`).
    if (!this.#environment.guestDataIsRemote && !thread.laneTimelines.has(activeTaskId) && (thread.laneEventSeq.get(activeTaskId) ?? 0) > 0) {
      thread.laneTimelines.set(activeTaskId, this.#laneFromRows(this.#readLaneRowsSync(threadId, activeTaskId), thread.legacyResidue.get(activeTaskId)));
    }
    thread.laneTimelines.set(thread.timelineTaskId, thread.timeline);
    thread.timeline = thread.laneTimelines.get(activeTaskId) ?? [];
    thread.laneTimelines.delete(activeTaskId);
    thread.timelineTaskId = activeTaskId;
  }

  /** Issue 03d: keeps the active lane within the cap; a lane at or under it is unchanged. */
  #capActiveLane(thread: GuestThreadState): void {
    if (thread.timeline.length > this.#laneTimelineCap) thread.timeline = capLaneTimeline(thread.timeline, this.#laneTimelineCap);
  }

  /**
   * Issue 03h (ADR 0107 decision 11, owner decisions 2 and 3): the lanes a stored projection restores. A lane with rows (its
   * `laneEventSeq` is above zero) is read from its rows only: the active lane from `activeRead`, which the caller reads before the
   * thread exists, and any other lane when it becomes active (`#alignTimelineLane`, `#prefetchActiveLane`). A lane with no rows is a
   * legacy lane (issue 03d or earlier): its stored entries are migrated once. They are masked, queued as rows and kept in memory, so the
   * next save writes them, with a projection that carries no timeline. A legacy entry of a lane that already has rows cannot be placed in
   * order, so it is not migrated; one closed diagnostic records that. A usable task list names the active lane, as the runtime restores
   * it. Legacy lanes are used only when they name persisted tasks with their domains and no id repeats.
   */
  #restoredLanes(
    projection: GuestPersistentProjection,
    activeRead: LaneRestoreResult | undefined,
  ): { timeline: GuestTimelineEntry[]; timelineTaskId: string; laneTimelines: Map<string, GuestTimelineEntry[]>; migrations: readonly LaneMigration[]; residues: ReadonlyMap<string, number> } {
    const laneTimelines = new Map<string, GuestTimelineEntry[]>();
    const timelineTaskId = this.#restoredLaneId(projection);
    const seqs: Readonly<Record<string, number>> = projection.laneEventSeq ?? {};
    const migrations: LaneMigration[] = [];
    const residues = new Map<string, number>();
    const runtime = this.#assistantRuntime;
    const persisted = projection.tasks !== undefined && projection.activeTaskId !== undefined ? { activeTaskId: projection.activeTaskId, tasks: projection.tasks } : undefined;
    const domainOf = (taskId: string): string => persisted?.tasks.find((task) => task.taskId === taskId)?.domain ?? STAYS_DOMAIN;
    let timeline: GuestTimelineEntry[] = [];
    if ((seqs[timelineTaskId] ?? 0) > 0) {
      timeline = this.#laneFromRows(activeRead, projection.timeline.length);
    } else if (projection.timeline.length > 0) {
      migrations.push({ taskId: timelineTaskId, domain: domainOf(timelineTaskId), entries: projection.timeline });
    }
    const lanes: readonly PersistedLane[] = projection.lanes ?? [];
    if (lanes.length > 0 && persisted !== undefined && runtime !== null && runtime.taskListRefusal(persisted.tasks, persisted.activeTaskId) === undefined) {
      const ids = new Set(lanes.map((lane) => lane.taskId));
      const named = ids.size === lanes.length && lanes.every((lane) => persisted.tasks.some((task) => task.taskId === lane.taskId && task.domain === lane.domain));
      if (!named) {
        this.#recordLaneRefusal("INVALID_TASK_LIST");
      } else {
        for (const lane of lanes) {
          if (lane.taskId === timelineTaskId) continue;
          if ((seqs[lane.taskId] ?? 0) > 0) {
            // A lane with rows keeps them; its stored copy is checked against its rows only when the lane is loaded.
            if (lane.timeline.length > 0) residues.set(lane.taskId, lane.timeline.length);
            continue;
          }
          if (lane.timeline.length > 0) migrations.push({ taskId: lane.taskId, domain: lane.domain, entries: lane.timeline });
        }
      }
    }
    return { timeline, timelineTaskId, laneTimelines, migrations, residues };
  }

  /** Issue 03h: the lane a cold restore loads: the active task's, or the initial lane when the persisted task list is not usable. */
  #restoredLaneId(projection: GuestPersistentProjection): string {
    const runtime = this.#assistantRuntime;
    const persisted = projection.tasks !== undefined && projection.activeTaskId !== undefined ? { activeTaskId: projection.activeTaskId, tasks: projection.tasks } : undefined;
    const usable = persisted !== undefined && runtime !== null && runtime.taskListRefusal(persisted.tasks, persisted.activeTaskId) === undefined;
    return usable && persisted !== undefined ? persisted.activeTaskId : INITIAL_TASK_ID;
  }

  /**
   * Issue 03h: a lane's rows as the timeline shows them. A refused lane restores empty; the cap's summary replaces the oldest entry.
   * `residue` is the stored entry count of a legacy lane that already had rows (owner decision, see the Comments): when it is larger than
   * the rows, the legacy entries that are not rows are not shown, and one closed diagnostic records that (no ids, no text).
   */
  #laneFromRows(read: LaneRestoreResult | undefined, residue?: number): GuestTimelineEntry[] {
    if (read === undefined) return [];
    if (read.refusal !== undefined) {
      // ADR 0075 and ADR 0079: the refusal is recorded as a closed code; the lane never falls back to other stored text.
      this.#recordLaneRefusal(read.refusal);
      return [];
    }
    if (residue !== undefined && residue > read.total) this.#recordLaneRefusal("LEGACY_LANE_NOT_MIGRATED");
    const entries = read.entries.map(({ role, text }): GuestTimelineEntry => ({ role, text }));
    return read.truncated ? [{ role: "receipt", text: LANE_SUMMARY_TEXT }, ...entries.slice(1)] : entries;
  }

  #readLaneRowsSync(threadId: string, taskId: string): LaneRestoreResult {
    return this.#environment.interactionStore.findLaneTimeline(threadId, this.#environment.config.tenantId, taskId, this.#laneTimelineCap);
  }

  #readLaneRowsRemote(threadId: string, taskId: string): Promise<LaneRestoreResult> {
    return this.#environment.guestData.findLaneTimeline(threadId, this.#environment.config.tenantId, taskId, this.#laneTimelineCap);
  }

  /**
   * Issue 03h (AC10, remote composition): loads a lane from its rows through the guest-data port before it can become active, so the
   * timeline a request writes never starts from an empty lane. The local composition loads it synchronously in `#alignTimelineLane`.
   */
  async #prefetchLane(threadId: string, taskId: string): Promise<void> {
    const thread = this.#threads.get(threadId);
    if (!this.#environment.guestDataIsRemote || !thread || taskId === thread.timelineTaskId || thread.laneTimelines.has(taskId)) return;
    if ((thread.laneEventSeq.get(taskId) ?? 0) === 0) return;
    thread.laneTimelines.set(taskId, this.#laneFromRows(await this.#readLaneRowsRemote(threadId, taskId), thread.legacyResidue.get(taskId)));
  }

  /** Issue 03h: a remote turn loads the lane the runtime made active while it ran, before the turn's own timeline writes. */
  async #prefetchActiveLane(threadId: string): Promise<void> {
    const activeTaskId = this.#assistantRuntime?.activeTaskIdFor(threadId);
    if (activeTaskId !== undefined) await this.#prefetchLane(threadId, activeTaskId);
  }

  /**
   * Issue 03h (AC10, remote composition): a task switch or a task start can make another lane active inside the event itself, and its
   * timeline is aligned before the event returns. The target lane is loaded first. A start names its domain; its lane is the task
   * already held for that domain (a new task has no rows).
   */
  async #prefetchEventTarget(threadId: string, payload: unknown): Promise<void> {
    if (!this.#environment.guestDataIsRemote) return;
    const event = readEventPayload(payload);
    const context = event?.context as { readonly taskId?: unknown; readonly domain?: unknown } | undefined;
    if (event?.name === TASK_SWITCH_EVENT && typeof context?.taskId === "string") {
      await this.#prefetchLane(threadId, context.taskId);
    } else if (event?.name === TASK_START_EVENT && typeof context?.domain === "string" && this.#assistantRuntime?.hasThread(threadId)) {
      const domain = context.domain;
      const held = this.#assistantRuntime.getTaskRail(threadId).find((entry) => entry.domain === domain);
      if (held) await this.#prefetchLane(threadId, held.taskId);
    }
  }

  /** Issue 03d: the closed diagnostic for a refused lanes list (ADR 0075). Telemetry never changes the restore. */
  #recordLaneRefusal(reason: TaskRestoreRefusal | LaneRestoreRefusal | "LEGACY_LANE_NOT_MIGRATED"): void {
    try {
      this.#environment.telemetry.track({ type: "assistant.task.restore.refused.v1", reason });
    } catch {
      // Telemetry must never change the restore.
    }
  }

  /**
   * Adds the response-time projections (journey rail, waiting state) to a
   * result. They are derived per response and never stored with the thread.
   */
  #withJourney(threadId: string, result: GuestTurnResult): GuestTurnResult {
    if (!result.ok) return result;
    // ADR 0107: every successful response carries the mode, on the assistant and non-assistant paths alike. Set before any
    // early return below, so a thread missing from the map still returns it.
    const mode = this.#modeFor(threadId);
    const thread = this.#threads.get(threadId);
    if (!thread) return { ...result, mode };
    // Issue 15 (ADR 0106): the Ask subject rides on turn responses too, so a client that only reads turns still shows it.
    const askSubject = this.askSubjectPresentation(threadId);
    const withSubject = askSubject === undefined ? result : { ...result, askSubject };
    // Issue 03a AC1 applies to assistant responses too: a chip edit must return the strip it just changed.
    const criteria = this.#criteriaFor(thread);
    if (this.#assistantRuntime) return { ...withSubject, mode, ...(criteria === undefined ? {} : { criteria }) };
    const journey = this.#journeyFor(thread);
    const surfaces = this.#withWaiting(thread, result.surfaces);
    return {
      ...withSubject,
      mode,
      surfaces,
      ...(journey === undefined ? {} : { journey }),
      ...(criteria === undefined ? {} : { criteria }),
    };
  }

  #withWaiting(
    thread: GuestThreadState,
    surfaces: readonly GuestSurfacePayload[],
  ): GuestSurfacePayload[] {
    return surfaces.map((surface, index) => {
      if (index !== surfaces.length - 1) return surface;
      const waiting = this.#waitingFor(thread, surface);
      const draftView = surface.surfaceId.includes(":request:draft:")
        ? "draft"
        : surface.surfaceId.includes(":request:review:")
          ? "review"
          : undefined;
      const content =
        draftView && thread.draftId
          ? draftScreenContent(
              this.#draftArtifact(thread, draftView),
              conventionalRequestDraftRoute(thread.draftId),
              surface.surfaceId,
              thread.threadId,
            )
          : thread.requestId &&
              surface.surfaceId ===
                `thread-${thread.threadId}:request:${thread.requestId}`
            ? requestScreenContent(
                this.#environment.bookingRequestApp.getArtifact(
                  thread.requestId,
                  this.#environment.guestPrincipal(),
                ),
                conventionalBookingRequestRoute(thread.requestId),
                this.#currentUnit(thread)?.operator.name,
              )
            : undefined;
      const contractId = thread.offerId
        ? this.#snapshotContractId(thread.offerId)
        : null;
      const contract =
        contractId &&
        surface.surfaceId === `thread-${thread.threadId}:booking:${contractId}`
          ? this.#contractArtifact(contractId)
          : undefined;
      const confirmation = contract
        ? confirmationContent(
            contract,
            thread.threadId,
            conventionalBookingContractRoute(contract.facts.contractId),
            this.#confirmedBookingFallback(contract),
          )
        : undefined;
      const offer =
        thread.offerId &&
        surface.surfaceId ===
          `thread-${thread.threadId}:offer:${thread.offerId}`
          ? this.#environment.conditionalOfferApp.getArtifact(
              thread.offerId,
              this.#environment.guestPrincipal(),
            )
          : undefined;
      const paymentScreen = this.#paymentScreenFor(thread, surface);
      const offerScreen = offer
        ? offerScreenContent(
            offer,
            conventionalConditionalOfferRoute(offer.facts.offerId),
            surface.surfaceId,
            this.#environment.clock(),
            formatNgnKobo(offer.facts.totalAmountDueNowKobo),
          )
        : undefined;
      return {
        ...surface,
        ...(waiting === undefined ? {} : { waiting }),
        ...(content === undefined ? {} : { requestScreen: content }),
        ...(confirmation === undefined ? {} : { confirmation }),
        ...(offerScreen === undefined ? {} : { offerScreen }),
        ...(paymentScreen === undefined ? {} : { paymentScreen }),
      };
    });
  }

  /**
   * Issue 09: the shared payment screen for a pending card payment, read from the authoritative artifact on every
   * response (ADR-0079). Closed, processing and confirmed payments keep their existing surfaces.
   */
  #paymentScreenFor(
    thread: GuestThreadState,
    surface: GuestSurfacePayload,
  ): PaymentScreenContent | undefined {
    if (
      !thread.offerId ||
      !surface.surfaceId.includes(":payment:") ||
      surface.surfaceId.includes(":payment:result:") ||
      (surface.status !== undefined && surface.status !== "active")
    )
      return undefined;
    try {
      const environment = this.#environment;
      const artifact = environment.cardPaymentApp.getArtifact(thread.offerId, environment.guestPrincipal());
      const content = paymentScreenContent(
        artifact,
        environment.clock(),
        `/payments/offers/${encodeURIComponent(thread.offerId)}`,
        this.#currentUnit(thread)?.operator?.name,
      );
      if (content.state === "closed") return undefined;
      // ADR 0046/0077/0090: expose only methods that the current authoritative payment state permits.
      if (artifact.facts.status === "ready" && artifact.actions.some(action => action.type === "initialize_checkout") &&
          !environment.livePaymentAttempts.current(thread.offerId, environment.clock()) &&
          environment.guestContactApp.get(environment.guestPrincipal())?.contactEmail) {
        const manual = environment.manualTransfers?.isOffered(thread.offerId, environment.clock()) === true;
        return { ...content, choice: {
          action: `/payments/offers/${encodeURIComponent(thread.offerId)}`,
          providerTransfer: environment.bankTransferApp !== null,
          ...(manual ? { manualAction: `/payments/offers/${encodeURIComponent(thread.offerId)}/manual-transfer` } : {}),
          amount: formatNgnKobo(artifact.facts.currentComponentAmountKobo ?? artifact.facts.allInStayTotalKobo ?? artifact.facts.amountDueNowKobo),
        } };
      }
      return content;
    } catch {
      return undefined;
    }
  }

  /**
   * Issue 10: the waiting state for the current surface, read from the
   * authoritative artifact so the deadline is the server's (ADR-0079). Only a
   * delivered request awaiting the Operator (ADR-0041) and an open Payment
   * Window (ADR-0044) wait on a deadline; everything else has none.
   */
  #waitingFor(
    thread: GuestThreadState,
    surface: GuestSurfacePayload,
  ): GuestWaitingState | undefined {
    if (surface.status !== undefined && surface.status !== "active")
      return undefined;
    const environment = this.#environment;
    const guest = environment.guestPrincipal();
    const now = environment.clock();
    const open = (deadlineAt: string): boolean =>
      new Date(deadlineAt).getTime() > now.getTime();
    const state = (
      kind: GuestWaitingKind,
      deadlineAt: string,
      deadlineText: string,
    ): GuestWaitingState => {
      const copy = guestWaitingCopy(
        kind,
        this.#currentUnit(thread)?.operator?.name,
      );
      return {
        kind,
        heading: copy.heading,
        deadlineAt,
        deadlineText,
        serverNow: now.toISOString(),
        outcomes: copy.outcomes,
        meanwhile: copy.meanwhile,
      };
    };
    try {
      if (
        thread.requestId &&
        !thread.offerId &&
        surface.surfaceId ===
          `thread-${thread.threadId}:request:${thread.requestId}`
      ) {
        const facts = environment.bookingRequestApp.getArtifact(
          thread.requestId,
          guest,
        ).facts;
        if (
          facts.status !== "disclosed" ||
          !facts.delivered ||
          !open(facts.operatorResponseDeadlineAt)
        )
          return undefined;
        return state(
          "operator-response",
          facts.operatorResponseDeadlineAt,
          `Response due by ${formatWAT(facts.operatorResponseDeadlineAt)}`,
        );
      }
      if (
        thread.offerId &&
        surface.surfaceId ===
          `thread-${thread.threadId}:offer:${thread.offerId}`
      ) {
        const facts = environment.conditionalOfferApp.getArtifact(
          thread.offerId,
          guest,
        ).facts;
        if (facts.status !== "issued" || !open(facts.paymentWindowExpiresAt))
          return undefined;
        return state(
          "offer-payment-window",
          facts.paymentWindowExpiresAt,
          formatBookingDeadline(facts.paymentWindowExpiresAt),
        );
      }
      if (thread.offerId && surface.surfaceId.includes(":payment:")) {
        const facts = environment.cardPaymentApp.getArtifact(
          thread.offerId,
          guest,
        ).facts;
        // A payment already processing may be in its grace period (ADR-0044); it has no guest countdown.
        if (
          !["ready", "checkout_initiated", "deposit_required"].includes(
            facts.status,
          ) ||
          surface.surfaceId.includes(":payment:result:") ||
          !open(facts.paymentWindowExpiresAt)
        )
          return undefined;
        return state(
          "payment-window",
          facts.paymentWindowExpiresAt,
          formatBookingDeadline(facts.paymentWindowExpiresAt),
        );
      }
    } catch {
      return undefined;
    }
    return undefined;
  }

  /**
   * Issue 08: where the Guest is on the request-to-book journey (ADR-0005).
   * Read from the authoritative artifacts on every call, so a passed deadline
   * shows as expired without waiting for a background job. Reading never
   * issues a command (ADR-0079).
   */
  #journeyFor(
    thread: GuestThreadState,
    viewer?: CommandPrincipal,
  ): GuestJourney | undefined {
    const environment = this.#environment;
    // The viewer is the thread's owner: a Linked Principal's own offers and requests are read as that principal (ADR 0093).
    const guest = viewer ?? environment.guestPrincipal();
    const offerId = thread.offerId;
    const requestId = thread.requestId;
    try {
      // guest-stage.ts `journeyRailStep`: the offer and request branches, with the same lazy reads in the same order.
      const decision = journeyRailStep({
        offerId: Boolean(offerId),
        requestId: Boolean(requestId),
        paymentSurfaceActive: thread.activeSurfaces.has(PAYMENT_STAGE),
        bookingSnapshotHeld: () =>
          offerId !== null &&
          Boolean(environment.interactionStore.findBookingSnapshotByOfferId(offerId)),
        offerStatus: () =>
          offerId === null
            ? ""
            : environment.conditionalOfferApp.getArtifact(offerId, guest).facts.status,
        paymentStatus: () =>
          offerId === null
            ? ""
            : environment.cardPaymentApp.getArtifact(offerId, guest).facts.status,
        requestFacts: () => {
          const facts =
            requestId === null
              ? { status: "", delivered: false }
              : environment.bookingRequestApp.getArtifact(requestId, guest).facts;
          return { status: facts.status, delivered: facts.delivered };
        },
      });
      if (decision !== null) {
        switch (decision.step) {
          // ADR-0005: "Confirmed" only once the durable Booking Contract exists.
          case "confirmed":
            return projectJourney("confirmed");
          case "pay":
            return decision.failure === undefined
              ? projectJourney("pay")
              : projectJourney("pay", {
                  kind: decision.failure,
                  label: guestPaymentStatus(decision.failure).label.split(" · ")[0]!,
                });
          case "offer":
            if (decision.outcome === "expired")
              return projectJourney("offer", { kind: "expired", label: "Offer expired" });
            if (decision.outcome === "stale")
              return projectJourney("offer", { kind: "closed", label: "Offer no longer current" });
            if (decision.outcome === "revoked")
              return projectJourney("offer", { kind: "closed", label: "Offer withdrawn" });
            return projectJourney("offer");
          case "request": {
            const label = guestRequestStatus(decision.status, decision.delivered).label;
            if (decision.outcome === "declined")
              return projectJourney("request", { kind: "declined", label });
            if (decision.outcome === "expired")
              return projectJourney("request", { kind: "expired", label });
            if (decision.outcome === "delivery_failed")
              return projectJourney("request", { kind: "not-delivered", label });
            return projectJourney("request");
          }
        }
      }
    } catch {
      // An unreadable record never shows progress it cannot prove.
      return undefined;
    }
    // The rail's tail (guest-stage.ts `journeyTailStep`): stay, then a kept draft on screen, then search.
    const tail = journeyTailStep({
      unitSurfaceActive: thread.activeSurfaces.has(UNIT_STAGE),
      draftId: Boolean(thread.draftId),
      lastSurfaceStage: stageForSurfaceId(thread.lastSurfaces.at(-1)?.surfaceId ?? ""),
      discoveryArtifact: Boolean(thread.discoveryArtifact),
    });
    return tail === null ? undefined : projectJourney(tail);
  }

  recordShellTelemetry(event: unknown): boolean {
    if (
      typeof event !== "string" ||
      !(SHELL_TELEMETRY_EVENTS as readonly string[]).includes(event)
    )
      return false;
    try {
      this.#environment.telemetry.track({
        type: `interaction.${event as ShellTelemetryEvent}`,
      });
    } catch {
      /* telemetry is non-blocking */
    }
    return true;
  }

  #emitTransition(
    thread: GuestThreadState,
    type: string,
    fields: Omit<
      TransitionTelemetryEvent,
      | "type"
      | "eventVersion"
      | "timestamp"
      | "transitionKey"
      | "tenantId"
      | "principalId"
      | "threadId"
    > = {},
  ): void {
    const aggregateId = fields.aggregateId ?? fields.correlationId;
    const event: TransitionTelemetryEvent = {
      type,
      eventVersion: "1",
      timestamp: this.#environment.clock().toISOString(),
      tenantId: this.#environment.config.tenantId,
      principalId: this.#environment.guestPrincipal().id,
      threadId: thread.threadId,
      transitionKey: `${type}:${thread.threadId}:${fields.aggregateType ?? "interaction"}:${aggregateId ?? "none"}`,
      ...(aggregateId === undefined ? {} : { aggregateId }),
      ...fields,
    };
    try {
      this.#environment.telemetry.trackTransition(event);
    } catch {
      /* telemetry cannot block a Guest action */
    }
  }

  #persistThread(thread: GuestThreadState): void {
    const environment = this.#environment;
    if (environment.guestDataIsRemote) return;
    // ADR 0004 / 0070 / 0093: a read or a refresh never changes a conversation's owner. A saved conversation this runtime
    // does not own (a linked principal's) is not written at all; only a new conversation is saved under this runtime.
    const saved = environment.interactionStore.findThread(thread.threadId);
    if (
      saved &&
      (saved.principalId !== environment.guestPrincipal().id ||
        saved.tenantId !== environment.config.tenantId)
    ) {
      // Issue 03e: a conversation this runtime does not own writes no lane rows either.
      thread.pendingLaneEvents = [];
      return;
    }
    const current = thread.lastSurfaces.at(-1);
    const activeStage = persistedActiveStage(current?.surfaceId ?? "", new Set(thread.activeSurfaces.keys()));
    if (saved) this.#reconcileStoredLaneEventSeq(thread, saved.threadJson);
    environment.interactionStore.saveThread({
      threadId: thread.threadId,
      principalId: environment.guestPrincipal().id,
      tenantId: environment.config.tenantId,
      threadJson: JSON.stringify(this.#projectionFor(thread, activeStage)),
      laneEvents: [...thread.pendingLaneEvents],
    });
    // Issue 03e: cleared only after the save commits, so a failed save writes the same rows again.
    thread.pendingLaneEvents = [];
  }

  /**
   * Issue 03e and 03h (ADR 0107 decision 11, owner decision 2): appends one entry to the active lane and queues its lane row. The
   * timeline, the row and a migrated lane all take `redactLaneText`, so they carry the same text. Contact records and the checkout
   * handoff never use the timeline (ADR 0093).
   */
  #pushLaneEntry(thread: GuestThreadState, entry: GuestTimelineEntry): void {
    const masked: GuestTimelineEntry = { role: entry.role, text: redactLaneText(entry.text) };
    thread.timeline.push(masked);
    const taskId = thread.timelineTaskId;
    const domain = this.#assistantRuntime?.persistedTasksFor(thread.threadId)?.tasks.find((task) => task.taskId === taskId)?.domain ?? STAYS_DOMAIN;
    this.#queueLaneRow(thread, taskId, masked, domain);
  }

  /**
   * Issue 03e (ADR 0107 decision 11): assigns the next sequence in a task's lane and queues its row. The sequence is assigned now, so a
   * retried save writes the same rows (the store ignores a replay). Only the sequence counter and the queue change; the timeline does not.
   */
  #queueLaneRow(thread: GuestThreadState, taskId: string, entry: GuestTimelineEntry, domain: string): void {
    const seq = (thread.laneEventSeq.get(taskId) ?? 0) + 1;
    thread.laneEventSeq.set(taskId, seq);
    thread.pendingLaneEvents.push({ taskId, domain, seq, role: entry.role, text: entry.text, createdAt: this.#environment.clock().toISOString() });
  }

  /**
   * Reconciles a warm in-memory thread's `laneEventSeq` and `pendingLaneEvents` with any out-of-band proactive lane
   * rows appended to durable storage since this thread was last loaded or saved (e.g. `ConciergeRoutines` alarm sweeps).
   */
  #reconcileStoredLaneEventSeq(thread: GuestThreadState, storedThreadJson: string): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(storedThreadJson);
    } catch {
      return;
    }
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return;
    const rawMap = (parsed as { readonly laneEventSeq?: unknown }).laneEventSeq;
    if (rawMap === null || typeof rawMap !== "object" || Array.isArray(rawMap)) return;

    for (const [taskId, rawSeq] of Object.entries(rawMap as Record<string, unknown>)) {
      if (typeof rawSeq !== "number" || !Number.isSafeInteger(rawSeq) || rawSeq <= 0) continue;
      const pendingForTask = thread.pendingLaneEvents.filter((entry) => entry.taskId === taskId);
      if (pendingForTask.length > 0) {
        const minPendingSeq = Math.min(...pendingForTask.map((entry) => entry.seq));
        const baseSeq = minPendingSeq - 1;
        if (rawSeq > baseSeq) {
          const delta = rawSeq - baseSeq;
          thread.pendingLaneEvents = thread.pendingLaneEvents.map((entry) =>
            entry.taskId === taskId ? { ...entry, seq: entry.seq + delta } : entry,
          );
          thread.laneEventSeq.set(taskId, Math.max(rawSeq, (thread.laneEventSeq.get(taskId) ?? 0) + delta));
        } else {
          thread.laneEventSeq.set(taskId, Math.max(rawSeq, thread.laneEventSeq.get(taskId) ?? 0));
        }
      } else if (rawSeq > (thread.laneEventSeq.get(taskId) ?? 0)) {
        thread.laneEventSeq.set(taskId, rawSeq);
      }
    }
  }

  #projectionFor(
    thread: GuestThreadState,
    activeStage: string | null,
    forCurrentRestore = false,
  ): GuestPersistentProjection {
    const current = thread.lastSurfaces.at(-1);
    this.#alignTimelineLane(thread.threadId, thread);
    return {
      version: 1,
      // Issue 03h (owner decision 3, ADR 0107 decision 11): lane timelines live in the lane rows only; the projection keeps no copy.
      timeline: [],
      discoveryContext:
        thread.discoveryContext === null
          ? null
          : { ...thread.discoveryContext },
      // ADR 0075/0077: Assistant searches persist safe criteria, not listing prose; current artifacts are re-queried on restore.
      discoveryArtifact: thread.assistantContext && !forCurrentRestore ? null : thread.discoveryArtifact,
      discoveryArtifactId: thread.discoveryArtifactId,
      activeContact: thread.activeContact,
      discoverySurfaceId: thread.discoverySurfaceId,
      discoveryRevision: thread.discoveryRevision,
      unitDetail: thread.unitDetail
        ? {
            unitId: thread.unitDetail.unitId,
            artifactId: thread.unitDetail.artifactId,
          }
        : null,
      draftId: thread.draftId,
      draftQuote: thread.draftQuote ? { ...thread.draftQuote } : null,
      requestId: thread.requestId,
      offerId: thread.offerId,
      activeStage,
      activeSurfaceId: current?.surfaceId ?? null,
      searchHistory: thread.searchHistory.map((context) => ({ ...context })),
      assistantContext: thread.assistantContext,
      // Issue 15 (ADR 0106): the Ask subject the guest arrived with, persisted so a cold restore reads it, never re-mints it.
      ...(thread.askSubject === null ? {} : { askSubject: thread.askSubject }),
      // Issue 03b (ADR 0107 decision 11, ADR 0106): the task ids and domains only; a cold restore re-keys them, never re-mints them.
      ...(this.#assistantRuntime?.persistedTasksFor(thread.threadId) ?? {}),
      // Issue 03e (ADR 0107 decision 11): the next lane row sequence per task, so a cold restore continues it.
      laneEventSeq: Object.fromEntries(thread.laneEventSeq),
      pendingAction: thread.pendingAction,
      pendingActionSurfaceId: thread.pendingActionSurfaceId,
      replacedPendingAction: thread.replacedPendingAction,
      pendingDraftReplacement: thread.pendingDraftReplacement,
    };
  }

  #assistantRestoreProjection(thread: GuestThreadState, activeStage: string | null, activeSurfaceId?: string | null): GuestPersistentProjection {
    const projection = this.#projectionFor(thread, activeStage, true);
    return { ...projection, ...(activeSurfaceId === undefined ? {} : { activeSurfaceId }) };
  }

  /**
   * Loads a thread from the durable store when it is not already resident in
   * memory (restart). The stored projection is validated; an invalid or
   * cross-principal projection fails closed. No command is issued while
   * loading: the current surface is re-derived from authoritative domain
   * state, and an already-existing offer/request is only read, never created.
   */
  #loadThread(
    threadId: string,
    principalIds?: readonly string[],
  ): GuestThreadState | null {
    if (this.#environment.guestDataIsRemote) return null;
    const existing = this.#threads.get(threadId);
    if (existing) return existing;
    const environment = this.#environment;
    const record = environment.interactionStore.findThread(threadId);
    if (!record) return null;
    const projection = this.#ownedProjection(record, principalIds);
    if (!projection) return null;
    const laneId = this.#restoredLaneId(projection);
    const activeRead = (projection.laneEventSeq?.[laneId] ?? 0) > 0 ? this.#readLaneRowsSync(threadId, laneId) : undefined;
    return this.#hydrateProjection(record, projection, activeRead);
  }

  async getStateAsync(threadId: string, principalIds?: readonly string[]): Promise<GuestStateSnapshot | undefined> {
    await this.#hydrateRemoteContact();
    if (this.#environment.guestDataIsRemote && !this.#threads.has(threadId)) await this.#loadRemoteThread(threadId, principalIds);
    const state = this.getState(threadId, principalIds);
    if (this.#environment.guestDataIsRemote) await this.#persistRemoteThread(threadId);
    return state;
  }

  async #hydrateRemoteContact(): Promise<void> {
    const environment = this.#environment;
    if (!environment.guestDataIsRemote || !environment.remoteGuestContacts) return;
    const principal = environment.guestPrincipal();
    if (!principal.tenantId) return;
    environment.remoteGuestContacts.hydrate(await environment.guestData.findContact(principal.id, principal.tenantId));
  }

  async #flushRemoteContact(): Promise<void> {
    const environment = this.#environment;
    const cache = environment.remoteGuestContacts;
    if (!environment.guestDataIsRemote || !cache) return;
    const pending = cache.takePending();
    if (!pending) return;
    const saved = pending.kind === "phone"
      ? await environment.guestData.savePhone(pending.input)
      : await environment.guestData.saveEmail(pending.input);
    cache.accept(saved);
  }

  async #loadRemoteThread(threadId: string, principalIds?: readonly string[]): Promise<GuestThreadState | null> {
    const existing = this.#threads.get(threadId);
    if (existing) return existing;
    const record = await this.#environment.guestData.findThread(threadId);
    if (!record) return null;
    const projection = this.#ownedProjection(record, principalIds);
    if (!projection) return null;
    const laneId = this.#restoredLaneId(projection);
    const activeRead = (projection.laneEventSeq?.[laneId] ?? 0) > 0 ? await this.#readLaneRowsRemote(threadId, laneId) : undefined;
    return this.#hydrateProjection(record, projection, activeRead);
  }

  async #persistRemoteThread(threadId: string): Promise<void> {
    const thread = this.#threads.get(threadId);
    if (!thread) return;
    const environment = this.#environment;
    const principalId = environment.guestPrincipal().id;
    const existing = await environment.guestData.findThread(threadId);
    if (existing && (existing.principalId !== principalId || existing.tenantId !== environment.config.tenantId)) {
      // Issue 03e: a conversation this runtime does not own writes no lane rows either.
      thread.pendingLaneEvents = [];
      return;
    }
    const current = thread.lastSurfaces.at(-1);
    const activeStage = persistedActiveStage(current?.surfaceId ?? "", new Set(thread.activeSurfaces.keys()));
    if (existing) this.#reconcileStoredLaneEventSeq(thread, existing.threadJson);
    await environment.guestData.saveThread({
      threadId, principalId, tenantId: environment.config.tenantId,
      threadJson: JSON.stringify(this.#projectionFor(thread, activeStage)),
      laneEvents: [...thread.pendingLaneEvents],
    });
    // Issue 03e: cleared only after the save commits, so a failed save writes the same rows again.
    thread.pendingLaneEvents = [];
  }

  /**
   * Issue 03h: the owned, parsed projection of a stored thread, or null. Fail closed: another principal's or tenant's thread, and a
   * projection that does not parse, read as null.
   */
  #ownedProjection(
    record: { readonly threadId: string; readonly principalId: string; readonly tenantId: string; readonly threadJson: string },
    principalIds?: readonly string[],
  ): GuestPersistentProjection | null {
    const environment = this.#environment;
    // Callers that list an account's work pass the account's principal set, which the store already scoped (ADR 0093).
    const owners = principalIds ?? [environment.guestPrincipal().id];
    if (!owners.includes(record.principalId) || record.tenantId !== environment.config.tenantId) return null;
    try {
      return parseGuestProjection(JSON.parse(record.threadJson) as unknown);
    } catch {
      return null;
    }
  }

  /**
   * Issue 03h: the thread a stored projection restores to. `activeRead` holds the active lane's rows (ADR 0106 cold restore), or is
   * undefined when that lane has none. The lanes are restored by `#restoredLanes`.
   */
  #hydrateProjection(
    record: { readonly threadId: string },
    projection: GuestPersistentProjection,
    activeRead: LaneRestoreResult | undefined,
  ): GuestThreadState {
    const threadId = record.threadId;
    const lanes = this.#restoredLanes(projection, activeRead);

    const thread: GuestThreadState = {
      threadId,
      discoveryContext:
        projection.discoveryContext === null
          ? null
          : { ...projection.discoveryContext },
      discoveryArtifact: projection.discoveryArtifact
        ? structuredClone(projection.discoveryArtifact)
        : null,
      discoveryArtifactId: projection.discoveryArtifactId,
      activeContact: projection.activeContact,
      discoverySurfaceId: projection.discoverySurfaceId,
      discoveryRevision: projection.discoveryRevision,
      unitDetail: projection.unitDetail ? { ...projection.unitDetail } : null,
      requestId: projection.requestId,
      draftId: projection.draftId,
      draftQuote: projection.draftQuote ? { ...projection.draftQuote } : null,
      offerId: projection.offerId,
      activeSurfaces: new Map(),
      supersededSurfaces: new Set(),
      timeline: lanes.timeline,
      timelineTaskId: lanes.timelineTaskId,
      laneTimelines: lanes.laneTimelines,
      // Issue 03e: the sequence counters continue from the projection; no lane row is re-minted after a cold restore.
      laneEventSeq: new Map(Object.entries(projection.laneEventSeq ?? {})),
      legacyResidue: new Map(lanes.residues),
      pendingLaneEvents: [],
      lastSurfaces: [],
      searchHistory: projection.searchHistory.map((context) => ({
        ...context,
      })),
      assistantContext: projection.assistantContext,
      askSubject: projection.askSubject ?? null,
      ...(projection.activeTaskId === undefined || projection.tasks === undefined
        ? {}
        : { assistantTasks: { activeTaskId: projection.activeTaskId, tasks: projection.tasks } }),
      pendingAction: projection.pendingAction,
      pendingActionSurfaceId: projection.pendingActionSurfaceId,
      replacedPendingAction: projection.replacedPendingAction,
      compareSelection: null,
      draftChangeContext: null,
      pendingDraftReplacement: projection.pendingDraftReplacement ?? null,
    };
    if (thread.pendingDraftReplacement) thread.activeSurfaces.set(DRAFT_REPLACEMENT_STAGE, thread.pendingDraftReplacement.surfaceId);
    // Issue 03h: legacy lanes are migrated once. Each entry is masked, queued as a lane row and kept in memory; the next save writes the
    // rows and a projection with no timeline. A thread read without a save migrates the same way from the same stored projection.
    for (const migration of lanes.migrations) {
      const entries = migration.entries.map((entry): GuestTimelineEntry => ({ role: entry.role, text: redactLaneText(entry.text) }));
      for (const entry of entries) this.#queueLaneRow(thread, migration.taskId, entry, migration.domain);
      if (migration.taskId === thread.timelineTaskId) thread.timeline = entries;
      else thread.laneTimelines.set(migration.taskId, entries);
    }
    this.#threads.set(threadId, thread);
    this.#rebuildAssistantDiscovery(thread);
    const restoredProjection = thread.assistantContext
      ? { ...this.#assistantRestoreProjection(thread, projection.activeStage, projection.activeSurfaceId), discoverySurfaceId: projection.discoverySurfaceId, discoveryRevision: projection.discoveryRevision }
      : projection;
    const restored = this.#restoreCurrentSurface(thread, restoredProjection);
    if (restored) {
      thread.lastSurfaces = [restored];
      this.#emitTransition(
        thread,
        "interaction.restart_restoration_succeeded",
        { aggregateType: "interaction_thread", aggregateId: threadId },
      );
    }
    return thread;
  }

  /**
   * Re-derives the current presentation from the authoritative domain state
   * that the stored projection correlates. Stale or expired lifecycle state is
   * preserved fail-closed by the underlying artifact builders (lazy expiry
   * against the current clock).
   */
  #restoreCurrentSurface(
    thread: GuestThreadState,
    projection: GuestPersistentProjection,
  ): GuestSurfacePayload | null {
    const environment = this.#environment;
    const surfaceId = projection.activeSurfaceId;
    if (!surfaceId) return null;
    // ADR 0106 and 0093: the open contact-details surface is re-rendered under the id the guest holds, so its Save stays authorized.
    const contact = projection.activeContact;
    if (contact && contact.surfaceId === surfaceId) {
      const restoredContact = this.#contactSurface(thread, contact.kind, { ...contact.resumeContext }, {}, surfaceId);
      return restoredContact.ok ? (restoredContact.surfaces[0] ?? null) : null;
    }
    // guest-stage.ts `restoreStage`: the branch is chosen from the projection alone, with the guards' own conditions and order.
    const branch = restoreStage({
      activeStage: projection.activeStage,
      unitDetail: Boolean(projection.unitDetail),
      discoveryArtifact: Boolean(projection.discoveryArtifact),
      draftId: Boolean(projection.draftId),
      requestId: Boolean(projection.requestId),
      offerId: Boolean(projection.offerId),
      pendingDraftReplacement: Boolean(projection.pendingDraftReplacement),
    });
    try {
      // Each guard repeats the fact it narrows: restoreStage already established it, so the test is always true for its branch.
      if (branch === "unit" && projection.unitDetail && projection.discoveryArtifact) {
        const unit = projection.discoveryArtifact.facts.results.find(
          (candidate) => candidate.id === projection.unitDetail?.unitId,
        );
        if (unit) {
          // ADR 0106: a unit the planner opened keeps the surface id the guest holds; a shell-opened unit keeps its own id.
          const unitSurfaceId = surfaceId.includes(":unit:")
            ? surfaceId
            : unitDetailSurfaceId(thread.threadId, projection.discoveryRevision);
          thread.activeSurfaces.set(UNIT_STAGE, unitSurfaceId);
          return {
            surfaceId: unitSurfaceId,
            mode: "focused-surface",
            summary: `${unit.title} details`,
            // ADR-0080: the restored unit keeps its conventional unit route.
            conventionalRoute: projection.discoveryArtifact.actions.find(
              (action) =>
                action.type === "view-unit" && action.unitId === unit.id,
            )?.conventionalRoute,
            textFallback: `${unit.title}. ${unit.location.neighbourhood}, ${unit.location.city}. Entire Place; capacity ${unit.capacity} guests.`,
            a2uiMessages: unitDetailArtifactToA2UI({
              demo: environment.config.demo === true,
              artifact: unitDetailArtifactFromProjection({
                unit,
                ...this.#stayDatesFor(thread),
                projectionVersion:
                  projection.discoveryArtifact.projectionVersion,
                viewer: environment.guestPrincipal(),
              }),
              surfaceId: unitSurfaceId,
              backToResults: { artifactId: projection.discoveryArtifact.id },
            }),
          };
        }
      }
      if (branch === "draft" && projection.draftId) {
        // Draft or review: rebuild the current draft artifact surface. The
        // stored surface id distinguishes draft from review.
        const review = surfaceId.includes(":request:review:");
        const artifact = this.#draftArtifact(
          thread,
          review ? "review" : "draft",
        );
        const draftSurfaceId = review
          ? `thread-${thread.threadId}:request:review:${projection.draftId}`
          : `thread-${thread.threadId}:request:draft:${projection.draftId}`;
        thread.activeSurfaces.set(REQUEST_STAGE, draftSurfaceId);
        return {
          surfaceId: draftSurfaceId,
          mode: "focused-surface",
          summary: review ? "Request review" : "Request Draft",
          conventionalRoute: conventionalRequestDraftRoute(projection.draftId),
          textFallback: this.#draftFallback(artifact),
          a2uiMessages: requestDraftArtifactToA2UI({
            artifact,
            surfaceId: draftSurfaceId,
          }),
        };
      }
      // Issue 19 (ADR 0074, ADR 0106): the replacement card comes back under the surface id it was proposed with (never re-minted),
      // and only for the Request Draft it was quoted against. Accept and keep re-check that binding when the guest acts.
      if (
        branch === "draft_replacement" &&
        projection.pendingDraftReplacement &&
        projection.pendingDraftReplacement.basedOnDraftId === projection.draftId &&
        !projection.requestId &&
        !projection.offerId
      ) {
        return this.#draftReplacementCard(thread, projection.pendingDraftReplacement);
      }
      if (branch === "request" && projection.requestId) {
        const artifact = environment.bookingRequestApp.getArtifact(
          projection.requestId,
          environment.guestPrincipal(),
        );
        if (
          ["declined", "expired", "delivery_failed"].includes(
            artifact.facts.status,
          )
        ) {
          const outcomeSurface = {
            ...this.#requestSurface(thread, projection.requestId),
            mode: "inline-surface",
            summary: "Request outcome",
            status: "active",
          } as GuestSurfacePayload;
          thread.activeSurfaces.delete(REQUEST_STAGE);
          return outcomeSurface;
        }
        const requestSurface = this.#requestSurface(
          thread,
          projection.requestId,
        );
        thread.activeSurfaces.set(REQUEST_STAGE, requestSurface.surfaceId);
        return requestSurface;
      }
      if (branch === "offer" && projection.offerId) {
        // Never issue a new offer during restoration; only present the one the
        // durable store already correlates.
        const offerArtifact = environment.conditionalOfferApp.getArtifact(
          projection.offerId,
          environment.guestPrincipal(),
        );
        const offerSurfaceId = `thread-${thread.threadId}:offer:${projection.offerId}`;
        thread.activeSurfaces.set(OFFER_STAGE, offerSurfaceId);
        return {
          surfaceId: offerSurfaceId,
          mode: "focused-surface",
          summary:
            offerArtifact.facts.status === "expired"
              ? "Conditional Booking Offer expired"
              : "Conditional Booking Offer",
          // Issue 13 (ADR 0074): a stale or revoked offer restores closed, as the journey rail and offer-presentation treat it.
          status:
            offerArtifact.facts.status === "expired"
              ? "expired"
              : offerArtifact.facts.status === "stale" ||
                  offerArtifact.facts.status === "revoked"
                ? "stale"
                : "active",
          conventionalRoute: conventionalConditionalOfferRoute(
            projection.offerId,
          ),
          textFallback: this.#offerFallback(offerArtifact),
          a2uiMessages: conditionalOfferArtifactToA2UI({
            artifact: offerArtifact,
            surfaceId: offerSurfaceId,
          }),
        };
      }
      if (branch === "payment" && projection.offerId) {
        const snapshot =
          environment.interactionStore.findBookingSnapshotByOfferId(
            projection.offerId,
          );
        if (snapshot) {
          try {
            const contract = JSON.parse(snapshot.contractJson) as {
              readonly contractId: string;
            };
            const bookingSurfaceId = `thread-${thread.threadId}:booking:${contract.contractId}`;
            const contractArtifact = this.#contractArtifact(
              contract.contractId,
            );
            thread.activeSurfaces.delete(PAYMENT_STAGE);
            thread.activeSurfaces.set(BOOKING_STAGE, bookingSurfaceId);
            return {
              surfaceId: bookingSurfaceId,
              mode: "focused-surface",
              summary: "Reservation confirmed",
              conventionalRoute: conventionalBookingContractRoute(
                contract.contractId,
              ),
              textFallback: this.#confirmedBookingFallback(contractArtifact),
              a2uiMessages: bookingContractArtifactToA2UI({
                artifact: contractArtifact,
                surfaceId: bookingSurfaceId,
              }),
            };
          } catch {
            // Keep the payment surface until the durable Contract can be read.
          }
        }
        const artifact = environment.cardPaymentApp.getArtifact(
          projection.offerId,
          environment.guestPrincipal(),
        );
        if (artifact.facts.status === "confirmed") {
          const snapshot =
            environment.interactionStore.findBookingSnapshotByOfferId(
              projection.offerId,
            );
          if (snapshot) {
            const contract = JSON.parse(snapshot.contractJson) as {
              contractId: string;
            };
            const bookingSurfaceId = `thread-${thread.threadId}:booking:${contract.contractId}`;
            const contractArtifact = this.#contractArtifact(
              contract.contractId,
            );
            thread.activeSurfaces.delete(PAYMENT_STAGE);
            thread.activeSurfaces.set(BOOKING_STAGE, bookingSurfaceId);
            return {
              surfaceId: bookingSurfaceId,
              mode: "focused-surface",
              summary: "Reservation confirmed",
              conventionalRoute: conventionalBookingContractRoute(
                contract.contractId,
              ),
              textFallback: this.#confirmedBookingFallback(contractArtifact),
              a2uiMessages: bookingContractArtifactToA2UI({
                artifact: contractArtifact,
                surfaceId: bookingSurfaceId,
              }),
            };
          }
        }
        if (artifact.facts.status === "expired") {
          const expiredId = `thread-${thread.threadId}:payment:expired:${projection.offerId}`;
          thread.activeSurfaces.set(PAYMENT_STAGE, expiredId);
          return {
            ...this.#paymentSurface(
              thread,
              artifact,
              "Payment Window expired",
              expiredId,
            ),
            status: "expired",
            textFallback: `Payment window expired. ${GUEST_FACT_LABELS.amountDueNow}: ${formatNgnKobo(artifact.facts.amountDueNowKobo)}. No Reservation exists.`,
          };
        }
        const storedSurfaceId = projection.activeSurfaceId ?? "";
        // The stored surface id is the authoritative pointer to the exact
        // server-owned presentation (ADR-0074): processing, deposit, checkout
        // and ready surfaces must restore to the same lifecycle state.
        if (
          storedSurfaceId.includes(":payment:result:") ||
          isCardPaymentProcessing(artifact.facts)
        ) {
          const processingId = storedSurfaceId.includes(":payment:result:")
            ? storedSurfaceId
            : `thread-${thread.threadId}:payment:result:${projection.offerId}`;
          thread.activeSurfaces.set(PAYMENT_STAGE, processingId);
          return this.#paymentSurface(
            thread,
            artifact,
            "Checking payment",
            processingId,
          );
        }
        if (
          artifact.facts.status === "deposit_required" ||
          storedSurfaceId.includes(":deposit-")
        ) {
          const depositId = `thread-${thread.threadId}:payment:deposit-ready:${projection.offerId}`;
          thread.activeSurfaces.set(PAYMENT_STAGE, depositId);
          return this.#paymentSurface(
            thread,
            artifact,
            `${GUEST_GLOSSARY.refundableSecurityDeposit} payment required`,
            depositId,
          );
        }
        const session = environment.cardPaymentApp.getCheckoutSession(
          projection.offerId,
        );
        if (
          artifact.facts.status === "checkout_initiated" ||
          (session && session.status === "initiated")
        ) {
          const checkoutId =
            session?.checkoutId ??
            (storedSurfaceId.includes(":checkout:")
              ? (storedSurfaceId.split(":checkout:").at(-1) ?? "restored")
              : "restored");
          const checkoutSurfaceId = `thread-${thread.threadId}:payment:checkout:${checkoutId}`;
          thread.activeSurfaces.set(PAYMENT_STAGE, checkoutSurfaceId);
          return this.#paymentSurface(
            thread,
            artifact,
            "Payment handoff",
            checkoutSurfaceId,
          );
        }
        const readyId = storedSurfaceId.includes(":payment:ready:")
          ? storedSurfaceId
          : `thread-${thread.threadId}:payment:ready:${projection.offerId}`;
        thread.activeSurfaces.set(PAYMENT_STAGE, readyId);
        return {
          ...this.#paymentSurface(thread, artifact, "Secure payment", readyId),
        };
      }
      if (branch === "booking") {
        const snapshot =
          environment.interactionStore.findBookingSnapshotByOfferId(
            projection.offerId ?? "",
          );
        if (snapshot) {
          const contract = JSON.parse(snapshot.contractJson) as {
            contractId: string;
            offerId: string;
          };
          const bookingSurfaceId = surfaceId.includes(":booking:")
            ? surfaceId
            : `thread-${thread.threadId}:booking:${contract.contractId}`;
          const contractArtifact = this.#contractArtifact(contract.contractId);
          thread.activeSurfaces.set(BOOKING_STAGE, bookingSurfaceId);
          return {
            surfaceId: bookingSurfaceId,
            mode: "focused-surface",
            summary: "Reservation confirmed",
            conventionalRoute: conventionalBookingContractRoute(
              contract.contractId,
            ),
            textFallback: this.#confirmedBookingFallback(contractArtifact),
            a2uiMessages: bookingContractArtifactToA2UI({
              artifact: contractArtifact,
              surfaceId: bookingSurfaceId,
            }),
          };
        }
      }
      if (branch === "discovery" && projection.discoveryArtifact) {
        thread.activeSurfaces.set(
          DISCOVERY_STAGE,
          projection.discoverySurfaceId,
        );
        return discoverySurface(
          projection.discoveryArtifact,
          projection.discoverySurfaceId,
          this.#environment.config.demo === true,
        );
      }
      return null;
    } catch {
      // A current-domain validation failure during restoration keeps the
      // thread non-actionable rather than starting a new workflow.
      this.#emitTransition(thread, "interaction.restart_restoration_failed", {
        aggregateType: "interaction_thread",
        aggregateId: thread.threadId,
        reasonCode: "RESTORATION_FAILED",
      });
      return null;
    }
  }

  #createThread(threadId: string): GuestThreadState {
    const thread: GuestThreadState = {
      threadId,
      discoveryContext: null,
      discoveryArtifact: null,
      discoveryArtifactId: null,
      activeContact: null,
      discoverySurfaceId: `thread-${threadId}:discovery:results`,
      discoveryRevision: 0,
      unitDetail: null,
      requestId: null,
      draftId: null,
      draftQuote: null,
      offerId: null,
      activeSurfaces: new Map(),
      supersededSurfaces: new Set(),
      timeline: [],
      timelineTaskId: INITIAL_TASK_ID,
      laneTimelines: new Map(),
      laneEventSeq: new Map(),
      legacyResidue: new Map(),
      pendingLaneEvents: [],
      lastSurfaces: [],
      searchHistory: [],
      assistantContext: null,
      askSubject: null,
      pendingAction: null,
      pendingActionSurfaceId: null,
      replacedPendingAction: null,
      compareSelection: null,
      draftChangeContext: null,
      pendingDraftReplacement: null,
    };
    this.#threads.set(threadId, thread);
    return thread;
  }

  /**
   * Issue 20 (ADR 0106 amended 8 Nov 2026; ADR 0093): a context with no area keeps only the guest's own facts that need no area. A
   * check-in counts only when the guest typed it (isDemoDate false), and its checkout and nights come with it. The stated length, party size
   * and bedrooms need no area. Nothing else is kept, and an empty context is not saved.
   */
  #partialAssistantContext(state: AssistantTaskState): PersistedAssistantContext | null {
    const stay = state.stayIntent;
    const checkIn = stay.isDemoDate === false && typeof stay.checkIn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(stay.checkIn) ? stay.checkIn : undefined;
    const checkOut = checkIn !== undefined && typeof stay.checkOut === "string" && /^\d{4}-\d{2}-\d{2}$/.test(stay.checkOut) ? stay.checkOut : undefined;
    const context: PersistedAssistantContext = {
      ...(checkIn === undefined ? {} : { checkIn, isDemoDate: false }),
      ...(checkOut === undefined ? {} : { checkOut }),
      ...(checkIn !== undefined && Number.isSafeInteger(stay.nights) && (stay.nights ?? 0) > 0 ? { nights: stay.nights } : {}),
      ...(stay.statedStay ? { statedStay: { nights: stay.statedStay.nights, unit: stay.statedStay.unit, count: stay.statedStay.count } } : {}),
      ...(Number.isSafeInteger(stay.partySize) && (stay.partySize ?? 0) > 0 ? { partySize: stay.partySize } : {}),
      ...(Number.isSafeInteger(stay.bedrooms) && (stay.bedrooms ?? -1) >= 0 ? { bedrooms: stay.bedrooms } : {}),
      // Issue 63 (ADR 0106, 9 Nov 2026 amendment): the closed code rides on a partial context too, so a `where` question asked
      // before any area is known survives a cold restore. The projection parser already accepts it on this shape.
      ...(state.openQuestion === undefined ? {} : { openQuestion: state.openQuestion }),
    };
    return Object.keys(context).length === 0 ? null : context;
  }

  #assistantContextFromState(state: AssistantTaskState): PersistedAssistantContext | null {
    const city = state.stayIntent.location;
    if (city !== "Lagos" && city !== "Abuja") return this.#partialAssistantContext(state);
    const knownNeighbourhoods = new Set(this.#environment.unitRepository.findAll().map((unit) => unit.location.neighbourhood));
    const neighbourhood = state.stayIntent.neighbourhood;
    // Issue 08: the closed amenity catalogue (ADR 0106) is the only source of persisted amenity ids.
    const requiredAmenities = state.stayIntent.requiredAmenities?.filter((amenity) => AMENITY_CATALOGUE_IDS.includes(amenity)).slice(0, 16);
    const selectedStay = state.selectedStayRef ? state.shortlist.find((stay) => stay.stayRef === state.selectedStayRef) : undefined;
    // Issue 09 (ADR 0093): the pending location change is a field of the existing context, persisted only with the held search.
    const pending = state.stayIntent.pendingLocation;
    // Issue 04 (ADR 0106 2 Nov 2026, ADR 0093): the pending date show-back is a field of the same context, kept across a cold restore.
    const pendingDate = state.stayIntent.pendingDate;
    return {
      city,
      ...(pendingDate ? { pendingDate: { candidates: [...pendingDate.candidates], ...(pendingDate.checkIn === undefined ? {} : { checkIn: pendingDate.checkIn }) } } : {}),
      ...(pending && (pending.city === "Lagos" || pending.city === "Abuja")
        ? { pendingLocation: pending.neighbourhood === undefined ? { city: pending.city } : { city: pending.city, neighbourhood: pending.neighbourhood } }
        : {}),
      ...(neighbourhood && knownNeighbourhoods.has(neighbourhood) ? { neighbourhood } : {}),
      ...(state.stayIntent.checkIn && /^\d{4}-\d{2}-\d{2}$/.test(state.stayIntent.checkIn) ? { checkIn: state.stayIntent.checkIn } : {}),
      ...(typeof state.stayIntent.isDemoDate === "boolean" ? { isDemoDate: state.stayIntent.isDemoDate } : {}),
      ...(state.stayIntent.checkOut && /^\d{4}-\d{2}-\d{2}$/.test(state.stayIntent.checkOut) ? { checkOut: state.stayIntent.checkOut } : {}),
      ...(Number.isSafeInteger(state.stayIntent.nights) && (state.stayIntent.nights ?? 0) > 0 ? { nights: state.stayIntent.nights } : {}),
      // Issue 19 (ADR 0106, amended 8 Nov 2026): the stated length is persisted with the context, and nothing else is added.
      ...(state.stayIntent.statedStay ? { statedStay: { nights: state.stayIntent.statedStay.nights, unit: state.stayIntent.statedStay.unit, count: state.stayIntent.statedStay.count } } : {}),
      ...(Number.isSafeInteger(state.stayIntent.partySize) && (state.stayIntent.partySize ?? 0) > 0 ? { partySize: state.stayIntent.partySize } : {}),
      ...(Number.isSafeInteger(state.stayIntent.bedrooms) && (state.stayIntent.bedrooms ?? -1) >= 0 ? { bedrooms: state.stayIntent.bedrooms } : {}),
      // Issue 06 (ADR 0015): a budget is persisted with its meaning, stay or night; without one it is not persisted.
      ...(Number.isSafeInteger(state.stayIntent.maxBudgetKobo) && (state.stayIntent.maxBudgetKobo ?? -1) >= 0 && isAssistantBudgetPer(state.stayIntent.maxBudgetPer)
        ? { maxBudgetKobo: state.stayIntent.maxBudgetKobo, maxBudgetPer: state.stayIntent.maxBudgetPer }
        : {}),
      ...(requiredAmenities?.length ? { requiredAmenities } : {}),
      ...(selectedStay ? { selectedUnitId: selectedStay.unitId } : {}),
      // Issue 57 (ADR 0106 amendment): the closed open-question code persists with the context, so a terse reply survives a cold restore.
      ...(state.openQuestion === undefined ? {} : { openQuestion: state.openQuestion }),
    };
  }

  /** Issue 57 (ADR 0106 amendment): records or clears the closed open-question code, keeping the persisted context in step. */
  #recordOpenQuestion(thread: GuestThreadState, code: OpenQuestion | null): void {
    const runtime = this.#assistantRuntime;
    if (!runtime || !runtime.hasThread(thread.threadId)) return;
    if (!runtime.recordOpenQuestion(thread.threadId, code)) return;
    this.#persistAssistantStayContext(thread);
  }

  /** Issue 57: records the closed code a criterion clarification asks. */
  #recordOpenQuestionForCriterion(thread: GuestThreadState, next: StayCriterion): void {
    this.#recordOpenQuestion(thread, openQuestionForCriterion(next));
  }

  /**
   * Makes the discovery artifact for an assistant context the thread's authoritative one. A planner search leaves its artifact in
   * the runtime and the sync adopts that artifact; a cold restore re-queries the context (ADR 0077/0080) and passes the persisted
   * `keepArtifactId`, so the re-queried facts take over the id the guest's card already names (ADR 0106).
   */
  /** Issue 20: the strip's criteria from a persisted context alone (no search, no results). */
  #assistantContextCriteria(thread: GuestThreadState, context: PersistedAssistantContext): void {
    thread.discoveryArtifact = null;
    thread.discoveryArtifactId = null;
    thread.unitDetail = null;
    thread.searchHistory = [];
    thread.discoveryContext = {
      ...(context.city === undefined ? {} : { city: context.city }),
      ...(context.neighbourhood ? { neighbourhood: context.neighbourhood } : {}),
      ...(context.checkIn ? { checkIn: context.checkIn, datesConfirmed: true } : {}),
      ...(context.nights === undefined ? {} : { nights: context.nights }),
      ...statedStayLengthPart(context),
      ...(context.partySize === undefined ? {} : { partySize: context.partySize }),
      ...(context.bedrooms === undefined ? {} : { bedrooms: context.bedrooms }),
    };
  }

  #assistantContextSearch(
    thread: GuestThreadState,
    context: PersistedAssistantContext,
    currentArtifact?: DiscoveryArtifactProjection,
    keepArtifactId: string | null = null,
    // Issue 20 (owner rule: a clarification turn runs no search): without `mayQuery` the context only sets the criteria, so no discovery query runs.
    mayQuery = true,
  ): void {
    // Issue 04 (ADR 0106, 2 Nov 2026): a pending date show-back is not a search. A restore must not rebuild results for its dates.
    if (context.pendingDate !== undefined) {
      // Issue 16 (parity): while a date show-back is open the criteria strip shows the held stay "to confirm", as the deterministic
      // path does (its discovery context is unconfirmed). No search runs and no results change. With a Request Draft open the
      // deterministic path keeps the draft's own criteria ("Your Request Draft is unchanged"), so nothing changes here either.
      if (thread.draftId && !thread.requestId && !thread.offerId) return;
      const [candidate] = context.pendingDate.candidates;
      const pendingCheckIn = context.pendingDate.checkIn ?? (context.pendingDate.candidates.length === 1 ? candidate : undefined);
      thread.discoveryContext = {
        city: context.city,
        ...(context.neighbourhood ? { neighbourhood: context.neighbourhood } : {}),
        ...(context.nights === undefined ? {} : { nights: context.nights }),
        ...statedStayLengthPart(context),
        ...(context.partySize === undefined ? {} : { partySize: context.partySize }),
        ...(pendingCheckIn === undefined ? {} : { checkIn: pendingCheckIn }),
        datesConfirmed: false,
      };
      return;
    }
    // Issue 20 (ADR 0106 amended 8 Nov 2026): a context with no area, or one with no search to rebuild, keeps the guest's own criteria
    // for the strip and runs no discovery query. It clears the held results, which a search would have to match.
    if (context.city === undefined || !mayQuery) {
      this.#assistantContextCriteria(thread, context);
      return;
    }
    const budgetTotal = persistedBudgetTotal(context);
    const filters = {
      location: context.city,
      ...(context.neighbourhood ? { neighbourhood: context.neighbourhood } : {}),
      ...(context.checkIn && context.checkOut ? { checkIn: context.checkIn, checkOut: context.checkOut } : {}),
      ...(context.partySize === undefined ? {} : { partySize: context.partySize }),
      ...(context.bedrooms === undefined ? {} : { bedrooms: context.bedrooms }),
      ...(budgetTotal === undefined ? {} : { maxPriceKobo: budgetTotal }),
      ...(context.requiredAmenities?.length ? { requiredAmenities: context.requiredAmenities } : {}),
    };
    try {
      // ADR 0015: a nightly budget is compared only with the stay's nights. Without them it is not rebuilt as an unfiltered search.
      if (context.maxBudgetKobo !== undefined && budgetTotal === undefined) throw new RangeError("a budget needs its stay's total");
      // ADR 0077/0080: cold start rebuilds current facts from the authorized domain query.
      const currentFilters = currentArtifact?.facts.filters;
      const matchesContext = currentArtifact !== undefined
        && currentFilters?.location === context.city
        && (context.neighbourhood === undefined || currentFilters.neighbourhood === context.neighbourhood)
        && (context.checkIn === undefined || currentFilters.checkIn === context.checkIn)
        && (context.checkOut === undefined || currentFilters.checkOut === context.checkOut);
      let artifact: DiscoveryArtifactProjection;
      if (currentArtifact !== undefined && matchesContext) artifact = currentArtifact;
      else {
        const searched = this.#environment.discoveryQuery.search(filters);
        // ADR 0106: a rebuild for the persisted context keeps the id the guest's card names. Only the facts are re-queried.
        artifact = keepArtifactId === null ? searched : { ...searched, id: keepArtifactId };
      }
      thread.discoveryArtifact = artifact;
      thread.discoveryArtifactId = artifact.id;
      thread.discoveryContext = {
        city: context.city,
        ...(context.neighbourhood ? { neighbourhood: context.neighbourhood } : {}),
        ...(context.checkIn ? { checkIn: context.checkIn, datesConfirmed: true } : {}),
        ...(context.nights === undefined ? {} : { nights: context.nights }),
        ...statedStayLengthPart(context),
        ...(context.partySize === undefined ? {} : { partySize: context.partySize }),
        ...(context.bedrooms === undefined ? {} : { bedrooms: context.bedrooms }),
        ...(context.maxBudgetKobo === undefined || context.maxBudgetPer === undefined ? {} : { budget: { kobo: context.maxBudgetKobo, per: context.maxBudgetPer } }),
        // Issue 08 AC5: the deterministic fallback searches with the amenities the assistant searched with.
        ...(context.requiredAmenities?.length ? { requiredAmenities: context.requiredAmenities } : {}),
      };
      thread.searchHistory = [thread.discoveryContext];
      // ADR 0106: the detail's artifact is the unit-detail artifact the detail card's Request to Book names, never the discovery artifact.
      thread.unitDetail = context.selectedUnitId && thread.discoveryArtifact.facts.results.some((unit) => unit.id === context.selectedUnitId)
        ? { unitId: context.selectedUnitId, artifactId: unitDetailArtifactId(context.selectedUnitId, thread.discoveryArtifact.projectionVersion) }
        : null;
    } catch {
      thread.discoveryArtifact = null;
      thread.discoveryArtifactId = null;
      thread.unitDetail = null;
    }
  }

  #rebuildAssistantDiscovery(thread: GuestThreadState): void {
    if (!thread.assistantContext) return;
    const runtime = this.#assistantRuntime;
    const currentArtifact = runtime?.hasThread(thread.threadId) ? runtime.getThread(thread.threadId).discoveryArtifact : undefined;
    const held = isDiscoveryArtifactProjection(currentArtifact) ? currentArtifact : undefined;
    // Issue 20: a restore rebuilds the results only for a thread that has searched (a held result or a search history); a clarification-only context does not.
    this.#assistantContextSearch(
      thread,
      thread.assistantContext,
      held,
      thread.discoveryArtifactId,
      held !== undefined || thread.searchHistory.length > 0,
    );
  }

  #refreshAssistantSurface(thread: GuestThreadState): void {
    if (!thread.assistantContext) return;
    const surfaceId = thread.lastSurfaces.at(-1)?.surfaceId ?? "";
    const stage = stageForSurfaceId(surfaceId);
    if (!stage) return;
    const restored = this.#restoreCurrentSurface(thread, this.#assistantRestoreProjection(thread, stage));
    if (restored) thread.lastSurfaces = [restored];
  }

  #safeAssistantTimelineMessage(thread: GuestThreadState): string {
    // Issue 03d: the copy below reads stays facts (shortlist, request, offer, discovery). A task on another domain never shows them.
    const activeDomain = this.#assistantRuntime?.activeDomainFor(thread.threadId);
    if (activeDomain !== undefined && activeDomain !== STAYS_TASK_DOMAIN) return ASSISTANT_CONTROL_COPY.taskClarification;
    // guest-stage.ts `timelineCopyKey`: the same order of checks the copy always had.
    const copy = timelineCopyKey({
      lastSurfaceStage: stageForSurfaceId(thread.lastSurfaces.at(-1)?.surfaceId ?? ""),
      draftId: Boolean(thread.draftId),
      requestId: Boolean(thread.requestId),
      offerId: Boolean(thread.offerId),
      discoveryArtifact: Boolean(thread.discoveryArtifact),
    });
    if (copy === "draftReady") return GUEST_ASSISTANT_COPY.draftReady;
    if (copy === "detailsReady") return GUEST_ASSISTANT_COPY.detailsReady;
    if (copy === "statusReady") return GUEST_ASSISTANT_COPY.statusReady;
    if (copy === "results" && thread.discoveryArtifact) {
      const count = thread.discoveryArtifact.facts.results.length;
      return GUEST_ASSISTANT_COPY.results(count, thread.assistantContext?.neighbourhood ?? thread.assistantContext?.city ?? "your selected area");
    }
    return GUEST_ASSISTANT_COPY.safeClarification;
  }

  /** The runtime's shortlist for the thread's current discovery results: one stay per result, in result order. */
  #assistantShortlist(thread: GuestThreadState): AssistantStayReference[] {
    const results = thread.discoveryArtifact?.facts.results ?? [];
    return results.map((unit, index): AssistantStayReference => ({
      stayRef: `stay-${index + 1}`,
      unitId: unit.id,
      title: unit.title,
      city: unit.location.city,
      neighbourhood: unit.location.neighbourhood,
      capacity: unit.capacity,
      bedrooms: unit.bedrooms,
      amenities: [...unit.amenities],
      nightlyKobo: unit.price.nightlyKobo,
      allInStayTotalKobo: unit.price.allInStayTotalKobo,
      mandatoryFeesKobo: unit.price.mandatoryFeesKobo,
      refundableSecurityDepositKobo: unit.price.refundableSecurityDepositKobo,
      amountDueNowKobo: unit.price.amountDueNowKobo,
      inspectionStatus: unit.trust.inspection.status,
      managementAuthorityStatus: unit.trust.managementAuthority.status,
    }));
  }

  /** Issue 06 (ADR 0070): true while a mutating assistant run on this thread is in progress (the runtime owns the lock). */
  #threadRunning(threadId: string): boolean {
    return this.#assistantRuntime?.threadBusy(threadId) === true;
  }

  /**
   * ADR 0106: the references the shell holds for the thread (draft, request, offer, and the reservation and contract the offer's
   * snapshot names). The cold restore and the warm runtime both derive their shell-owned state from this one place.
   */
  #assistantShellReferences(thread: GuestThreadState): AssistantShellReferences {
    let currentContractId: string | undefined;
    let currentReservationId: string | undefined;
    if (thread.offerId) {
      const snapshot = this.#environment.interactionStore.findBookingSnapshotByOfferId(thread.offerId);
      if (snapshot) {
        try {
          const booking = JSON.parse(snapshot.contractJson) as { contractId?: unknown; reservationId?: unknown };
          if (typeof booking.contractId === "string") currentContractId = booking.contractId;
          if (typeof booking.reservationId === "string") currentReservationId = booking.reservationId;
        } catch { /* Invalid persisted metadata cannot restore domain status. */ }
      }
    }
    return {
      ...(thread.draftId ? { currentDraftId: thread.draftId } : {}),
      ...(thread.requestId ? { currentBookingRequestId: thread.requestId } : {}),
      ...(thread.offerId ? { currentOfferId: thread.offerId } : {}),
      ...(currentReservationId ? { currentReservationId } : {}),
      ...(currentContractId ? { currentContractId } : {}),
    };
  }

  #restoreAssistantFromGuestThread(threadId: string, thread: GuestThreadState): void {
    const runtime = this.#assistantRuntime;
    const context = thread.assistantContext;
    // Issue 06 (ADR 0070): a restore never rewrites a thread a mutating run is changing; that run commits its own delta.
    if (!runtime || runtime.threadBusy(threadId)) return;
    // ADR 0106 (warm session runtime): a runtime that already holds the thread is not rebuilt, but the shell advances the thread
    // outside the assistant (a Request to Book makes a draft, a request is confirmed into an offer, a payment confirms the stay).
    // Those references are adopted here, so the next turn sees what a cold restore sees. The history and the open surfaces are kept.
    if (runtime.hasThread(threadId)) {
      const warm = runtime.getThread(threadId);
      const activeTask = warm.tasks.find((task) => task.taskId === warm.activeTaskId);
      if (activeTask?.domain === "shortlet") runtime.adoptShellReferences(threadId, this.#assistantShellReferences(thread));
      return;
    }
    const recentUserTurns = thread.timeline
      .filter((entry) => entry.role === "user")
      .map((entry) => entry.text);
    // Issue 03b (ADR 0106, ADR 0107 decision 11): a thread with no stays context restores its persisted task list (for example a shop
    // task started before any stays search). A legacy thread with neither stays context nor a task list is not restored, as before.
    if (!context) {
      // An invalid list is ignored (owner decision, 12 Nov 2026): with no stays progress it restores nothing, as a legacy blob does.
      if (thread.assistantTasks && runtime.checkPersistedTaskList(thread.assistantTasks.tasks, thread.assistantTasks.activeTaskId) === undefined) {
        runtime.restoreShortletState(threadId, {
          principalId: this.#environment.guestPrincipal().id,
          tenantId: this.#environment.config.tenantId,
          taskState: createInitialTaskState(),
          canonicalUserFacts: [],
          tasks: thread.assistantTasks.tasks,
          activeTaskId: thread.assistantTasks.activeTaskId,
          ...(recentUserTurns.length > 0 ? { recentUserTurns } : {}),
        });
      }
      return;
    }
    // ADR 0070/0075/0093: load only the owner-checked, minimal projection; never restore model or provider history.
    if (!thread.discoveryArtifact) this.#rebuildAssistantDiscovery(thread);
    const shortlist = this.#assistantShortlist(thread);
    const selected = context.selectedUnitId ? shortlist.find((stay) => stay.unitId === context.selectedUnitId) : undefined;
    const shellReferences = this.#assistantShellReferences(thread);
    const state: AssistantTaskState = {
      goal: shortlist.length ? "find_stay" : null,
      stayIntent: {
        ...(context.city === undefined ? {} : { location: context.city }),
        ...(context.neighbourhood ? { neighbourhood: context.neighbourhood } : {}),
        ...(context.checkIn ? { checkIn: context.checkIn } : {}),
        ...(typeof context.isDemoDate === "boolean" ? { isDemoDate: context.isDemoDate } : {}),
        ...(context.checkOut ? { checkOut: context.checkOut } : {}),
        ...(context.nights === undefined ? {} : { nights: context.nights }),
        ...(context.statedStay ? { statedStay: { nights: context.statedStay.nights, unit: context.statedStay.unit, count: context.statedStay.count } } : {}),
        ...(context.partySize === undefined ? {} : { partySize: context.partySize }),
        ...(context.bedrooms === undefined ? {} : { bedrooms: context.bedrooms }),
        ...(context.maxBudgetKobo === undefined || context.maxBudgetPer === undefined ? {} : { maxBudgetKobo: context.maxBudgetKobo, maxBudgetPer: context.maxBudgetPer }),
        ...(context.requiredAmenities ? { requiredAmenities: context.requiredAmenities } : {}),
        ...(context.pendingLocation ? { pendingLocation: context.pendingLocation } : {}),
        ...(context.pendingDate ? { pendingDate: { candidates: [...context.pendingDate.candidates], ...(context.pendingDate.checkIn === undefined ? {} : { checkIn: context.pendingDate.checkIn }) } } : {}),
      },
      ...(context.openQuestion === undefined ? {} : { openQuestion: context.openQuestion }),
      shortlist,
      ...(selected ? { selectedStayRef: selected.stayRef } : {}),
      ...shellReferences,
      pendingAction: thread.pendingAction,
      replacedPendingAction: thread.replacedPendingAction,
      pendingDraftReplacement: thread.pendingDraftReplacement,
    };
    const canonicalUserFacts = context.isDemoDate === false
      ? [context.checkIn, context.checkOut].filter((fact): fact is string => typeof fact === "string")
      : [];
    // ADR 0106: the runtime and the shell share one authoritative discovery artifact after a restore.
    runtime.restoreShortletState(threadId, {
      principalId: this.#environment.guestPrincipal().id,
      tenantId: this.#environment.config.tenantId,
      taskState: state,
      canonicalUserFacts,
      ...(thread.assistantTasks ? { tasks: thread.assistantTasks.tasks, activeTaskId: thread.assistantTasks.activeTaskId } : {}),
      ...(thread.pendingActionSurfaceId ? { pendingActionSurfaceId: thread.pendingActionSurfaceId } : {}),
      ...(thread.discoveryArtifact ? { discoveryArtifact: thread.discoveryArtifact } : {}),
      ...(recentUserTurns.length > 0 ? { recentUserTurns } : {}),
    });
  }

  /**
   * Issue 14 (ADR 0106): a refused turn that cleared an expired pending action persists the cleared action only. A cold restore
   * then reads no pending action, so the expired proposal cannot come back. Other refusals persist nothing.
   */
  async #persistExpiredPendingClear(threadId: string): Promise<void> {
    const thread = this.#threads.get(threadId) ?? (this.#environment.guestDataIsRemote ? null : this.#loadThread(threadId));
    if (!thread) return;
    this.#syncPendingAction(threadId, thread);
    if (this.#environment.guestDataIsRemote) await this.#persistRemoteThread(threadId);
    else this.#persistThread(thread);
  }

  /**
   * Issue 03 follow-up (ADR 0106): mirrors the runtime's open confirmation and its surface id into the durable thread, so a
   * cold restore re-keys the same action. Clears both when the runtime holds no open action.
   */
  #syncPendingAction(threadId: string, thread: GuestThreadState): void {
    const runtime = this.#assistantRuntime;
    const assistant = runtime?.hasThread(threadId) ? runtime.getThread(threadId) : undefined;
    const replaced = assistant?.taskState.replacedPendingAction ?? null;
    thread.replacedPendingAction = replaced ? { ...replaced } : null;
    const action = assistant?.taskState.pendingAction ?? null;
    if (!assistant || !action || action.executed) {
      thread.pendingAction = null;
      thread.pendingActionSurfaceId = null;
      return;
    }
    thread.pendingAction = { ...action, authoritativeReferences: { ...action.authoritativeReferences } };
    thread.pendingActionSurfaceId = assistant.activeSurfaces.get(PENDING_ACTION_STAGE) ?? null;
  }

  #syncAssistantPersistence(threadId: string, thread: GuestThreadState): void {
    // ADR 0099/0101: persist only the active Shortlet pack's canonical filters and domain references through this host boundary.
    const runtime = this.#assistantRuntime;
    if (!runtime?.hasThread(threadId)) return;
    const assistant = runtime.getThread(threadId);
    const activeTask = assistant.tasks.find((task) => task.taskId === assistant.activeTaskId);
    if (activeTask?.domain !== "shortlet") return;
    const context = this.#assistantContextFromState(assistant.taskState);
    if (context) {
      thread.assistantContext = context;
      const runtimeArtifact = isDiscoveryArtifactProjection(assistant.discoveryArtifact) ? assistant.discoveryArtifact : undefined;
      // ADR 0106: a sync never re-mints the id the guest's card names. When the context has moved past the current artifact (a When or
      // Guests chip that only asked a question, then any turn), the facts are re-queried under the current id, as a cold restore does;
      // a fresh id here reaches no card, so the card's View would fail with ARTIFACT_MISMATCH (staging, 9 Nov 2026).
      // Issue 20: the sync re-queries only a thread that already holds results; a clarification that saves facts runs no search.
      const held = runtimeArtifact ?? thread.discoveryArtifact ?? undefined;
      this.#assistantContextSearch(thread, context, held, held?.id ?? thread.discoveryArtifactId, held !== undefined);
    }
    if (assistant.taskState.currentDraftId) thread.draftId = assistant.taskState.currentDraftId;
    if (assistant.taskState.currentBookingRequestId) thread.requestId = assistant.taskState.currentBookingRequestId;
    if (assistant.taskState.currentOfferId) thread.offerId = assistant.taskState.currentOfferId;
    if (thread.draftId) {
      try {
        const quote = this.#draftArtifact(thread, "draft").facts;
        thread.draftQuote = { allInStayTotalKobo: quote.allInStayTotalKobo, refundableSecurityDepositKobo: quote.refundableSecurityDepositKobo, amountDueNowKobo: quote.amountDueNowKobo };
      } catch { thread.draftQuote = null; }
    } else thread.draftQuote = null;
    const selected = assistant.taskState.selectedStayRef;
    if (selected && thread.discoveryArtifact) {
      const ref = assistant.taskState.shortlist.find((stay) => stay.stayRef === selected);
      const unit = ref ? thread.discoveryArtifact.facts.results.find((candidate) => candidate.id === ref.unitId) : undefined;
      // ADR 0106: the same unit-detail artifact id `#openUnitDetail` issues, so the detail's Request to Book stays authorized.
      thread.unitDetail = unit ? { unitId: unit.id, artifactId: unitDetailArtifactId(unit.id, thread.discoveryArtifact.projectionVersion) } : null;
    } else if (!selected) thread.unitDetail = null;
    // Issue 13a (ADR 0074, ADR 0080): the open replacement of the Request Draft and the surface id the guest holds for it. A search
    // that changes the stay has already retired it in the runtime, so the thread drops it too.
    const replacement = assistant.taskState.pendingDraftReplacement ?? null;
    thread.pendingDraftReplacement = replacement;
    if (replacement) thread.activeSurfaces.set(DRAFT_REPLACEMENT_STAGE, replacement.surfaceId);
    else this.#supersede(thread, DRAFT_REPLACEMENT_STAGE);
    const activeSurface = assistant.lastSurfaces.at(-1);
    const stage = activeSurface ? stageForSurfaceId(activeSurface.surfaceId) : null;
    // ADR 0106: the planner's discovery card is the shell's current discovery surface. Adopting its id keeps the id the
    // guest holds, the id a restore presents, and the id the View guard accepts the same; a superseded search's id is stale.
    if (activeSurface && stage === DISCOVERY_STAGE) thread.discoverySurfaceId = activeSurface.surfaceId;
    // ADR 0106: a unit the planner opens is the shell's active unit surface, so the guest's next action on that card is authorized
    // and the discovery card it came from goes stale, as the planner's own bookkeeping says.
    if (activeSurface && stage === UNIT_STAGE) {
      this.#supersede(thread, DISCOVERY_STAGE);
      this.#supersede(thread, COMPARE_STAGE);
      thread.activeSurfaces.set(UNIT_STAGE, activeSurface.surfaceId);
    }
    if (stage && thread.assistantContext) {
      this.#refreshAssistantSurface(thread);
    }
  }

  #supersede(thread: GuestThreadState, stage: string): void {
    const surfaceId = thread.activeSurfaces.get(stage);
    if (surfaceId) {
      thread.supersededSurfaces.add(surfaceId);
      thread.activeSurfaces.delete(stage);
    }
  }

  #prepareDiscovery(thread: GuestThreadState): void {
    this.#supersede(thread, UNIT_STAGE);
    this.#supersede(thread, DISCOVERY_STAGE);
    this.#supersede(thread, COMPARE_STAGE);
    thread.compareSelection = null;
    // Issue 14 / M3: a new search forgets the draft on screen, so its Review
    // and Submit go stale. Resuming the same stay re-presents it.
    if (!thread.requestId && !thread.offerId)
      this.#supersede(thread, REQUEST_STAGE);
    this.#supersede(thread, DRAFT_REPLACEMENT_STAGE);
    thread.draftChangeContext = null;
    thread.pendingDraftReplacement = null;
    // New results end the earlier stay's inspection; replies must not keep
    // answering about an apartment that is no longer on screen.
    thread.unitDetail = null;
    thread.discoveryRevision += 1;
    thread.discoverySurfaceId =
      thread.discoveryRevision === 1
        ? `thread-${thread.threadId}:discovery:results`
        : `thread-${thread.threadId}:discovery:results:${thread.discoveryRevision}`;
  }

  #rememberResult(
    threadId: string,
    userText: string | undefined,
    result: GuestTurnResult & { readonly ok: true },
  ): void {
    const thread =
      this.#threads.get(threadId) ??
      (this.#environment.guestDataIsRemote ? null : this.#loadThread(threadId)) ??
      this.#createThread(threadId);
    // Issue 03d: the turn's own text and replies go to the lane the turn leaves the guest in (a switch turn's text crosses with it).
    this.#alignTimelineLane(threadId, thread);
    if (userText !== undefined)
      this.#pushLaneEntry(thread, { role: "user", text: userText });
    if (result.surfaces.length > 0) thread.lastSurfaces = [...result.surfaces];
    if (result.assistantManaged) this.#syncAssistantPersistence(threadId, thread);
    this.#syncPendingAction(threadId, thread);
    if (!result.assistantManaged && this.#assistantRuntime?.hasThread(threadId)) {
      const unitId = thread.unitDetail?.unitId;
      if (unitId) {
        this.#assistantRuntime.selectShortletUnit(threadId, unitId);
        if (thread.assistantContext) thread.assistantContext = { ...thread.assistantContext, selectedUnitId: unitId };
      } else {
        this.#assistantRuntime.clearShortletSelection(threadId);
        if (thread.assistantContext?.selectedUnitId) {
          const { selectedUnitId: _selectedUnitId, ...context } = thread.assistantContext;
          thread.assistantContext = context;
        }
      }
    }
    const messages = this.#assistantRuntime?.hasThread(threadId)
      ? result.messages.length > 0
        ? [this.#assistantTimelineMessage(result, thread)]
        : []
      : result.messages;
    for (const message of messages) {
      // Refresh paths can re-present the same outcome message (ADR-0074);
      // avoid duplicating an identical assistant message at the tail.
      const tail = thread.timeline.at(-1);
      if (tail?.role === "assistant" && tail.text === redactLaneText(message)) continue;
      this.#pushLaneEntry(thread, { role: "assistant", text: message });
    }
    for (const receipt of result.receipts ?? [])
      this.#pushLaneEntry(thread, { role: "receipt", text: receipt });
    // A text-only turn changes the transcript but does not supersede the
    // current server-backed workspace (ADR-0074).
    try {
      if (result.messages.length > 0)
        this.#environment.telemetry.track({
          type: "interaction.text-response-rendered",
        });
      for (const surface of result.surfaces) {
        this.#environment.telemetry.track({
          type: `interaction.${surface.mode ?? "surface"}-rendered`,
        });
        if (surface.surfaceId.includes(":booking:")) {
          this.#emitTransition(thread, "reservation.summary.rendered", {
            aggregateType: "reservation",
            aggregateId: surface.surfaceId.split(":booking:").at(-1),
            surfaceId: surface.surfaceId,
          });
        }
      }
    } catch {
      /* presentation telemetry is best-effort */
    }
    this.#capActiveLane(thread);
    if (!this.#environment.guestDataIsRemote) this.#persistThread(thread);
  }

  #assistantTimelineMessage(result: GuestTurnSuccess, thread: GuestThreadState): string {
    switch (result.assistantControlOutcome) {
      case "scope_redirect": return result.modeChange ? result.messages[0] ?? ASSISTANT_CONTROL_COPY.redirect : ASSISTANT_CONTROL_COPY.redirect;
      case "scope_unavailable":
      case "quota_refusal":
      case "model_handling_failure":
      case "guard_failure": return ASSISTANT_CONTROL_COPY.unavailable;
      case "support_guidance":
        // This plan renders only fixed support copy from the Shortlet pack; no model prose enters the timeline.
        return result.messages[0] === GUEST_ASSISTANT_COPY.activeStayEmergencySupport
          ? GUEST_ASSISTANT_COPY.activeStayEmergencySupport
          : GUEST_ASSISTANT_COPY.generalSupport;
      case "no_current_booking": return GUEST_ASSISTANT_COPY.noCurrentBooking;
      case "rejected_plan_fallback":
      case "tool_denial":
      case "successful_model_handling":
      case undefined: return this.#safeAssistantTimelineMessage(thread);
    }
  }

  #decorateResult(result: GuestTurnResult): GuestTurnResult {
    if (!result.ok) return result;
    return {
      ...result,
      surfaces: result.surfaces.map((surface) => {
        const kind = guestSurfaceKindFor(surface);
        return {
          ...surface,
          kind,
          mode:
            surface.mode ??
            (FOCUSED_SURFACE_KINDS.has(kind) ? "focused-surface" : "inline-surface"),
          status: surface.status ?? "active",
          summary: surface.summary ?? "Current conversation workspace",
        };
      }),
    };
  }

  #handoff(event: GuestEventPayload): WebServerEventHandoff {
    return {
      message: {
        version: "v0.9.1",
        action: {
          name: event.name,
          surfaceId: event.surfaceId,
          sourceComponentId: event.sourceComponentId,
          timestamp: event.timestamp,
          context: event.context ?? ({} as JsonObject),
        },
      },
    };
  }

  #handleViewUnit(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const artifact = thread.discoveryArtifact;
    if (!artifact) {
      return {
        ok: false,
        code: "INVALID_ARTIFACT",
        message: "No search is active for this conversation.",
      };
    }
    // Server-side validation against the authoritative discovery artifact;
    // arbitrary client-supplied Unit IDs fail closed here.
    const authoritative = {
      id: artifact.id,
      kind: artifact.kind,
      schemaVersion: artifact.schemaVersion,
      projectionVersion: artifact.projectionVersion,
      actions: artifact.actions
        .filter((action) => action.type === "view-unit")
        .map((action) => ({
          type: "view-unit" as const,
          unitId: action.unitId,
          conventionalRoute: action.conventionalRoute,
        })),
    };
    const resolved = resolveDiscoveryServerEvent({
      event: this.#handoff(event),
      artifact: authoritative,
    });
    if (!resolved.ok) {
      return { ok: false, code: resolved.code, message: resolved.message };
    }
    const unit = artifact.facts.results.find(
      (candidate) => candidate.id === resolved.effect.unitId,
    );
    if (!unit) {
      return {
        ok: false,
        code: "ACTION_NOT_AUTHORIZED",
        message: `That ${GUEST_GLOSSARY.unit} is not available.`,
      };
    }
    return this.#openUnitDetail(thread, artifact, unit, resolved.effect.route);
  }

  /**
   * A typed request to open a result. The Unit is chosen from the authoritative results in the order they are shown;
   * with several results and none named, the concierge asks which one rather than guessing.
   */
  #viewResultFromChat(
    thread: GuestThreadState,
    artifact: DiscoveryArtifactProjection,
    position: number | "last" | null,
  ): GuestTurnResult {
    const results = artifact.facts.results;
    // Issue 58: an ordinal is an answer the classifier reads against the `pick_result` open question, so it stays text-only.
    const ordinalLabels: readonly GuestQuickReply[] = [{ label: "The first one" }, { label: "The second one" }, { label: "The third one" }];
    const askWhich = (message: string): GuestTurnResult => {
      // Issue 57 (ADR 0106 amendment): "Which one?" is an open question the guest's next terse reply can answer.
      this.#recordOpenQuestion(thread, "pick_result");
      return {
        ok: true,
        messages: [message],
        surfaces: [],
        quickReplies: ordinalLabels.slice(
          0,
          Math.min(results.length, ordinalLabels.length),
        ),
      };
    };
    if (results.length === 0) {
      this.#recordOpenQuestion(thread, null);
      return {
        ok: true,
        messages: [
          `There is no ${GUEST_GLOSSARY.unit} to show for this search yet. Tell me how you would like to change it.`,
        ],
        surfaces: [],
      };
    }
    const index =
      position === "last"
        ? results.length - 1
        : position === null
          ? results.length === 1
            ? 0
            : -1
          : position - 1;
    if (position === null && index === -1) {
      return askWhich(
        `I found ${results.length} places. Which one would you like to see? Say “the first one” or “the second one”, or choose ${GUEST_GLOSSARY.viewUnit} on a result.`,
      );
    }
    const unit = results[index];
    if (!unit) {
      return askWhich(
        `This search has ${results.length} ${results.length === 1 ? "place" : "places"}. Which one would you like to see?`,
      );
    }
    const route =
      artifact.actions.find(
        (action) => action.type === "view-unit" && action.unitId === unit.id,
      )?.conventionalRoute ?? `/stays/${encodeURIComponent(unit.id)}`;
    // Issue 57: the choice answered the "which one" question.
    this.#recordOpenQuestion(thread, null);
    return this.#openUnitDetail(thread, artifact, unit, route);
  }

  /**
   * Opens a Unit from the authoritative discovery artifact, for the generated View action and for the same request
   * typed in chat (issue 10, finding C4). Callers pick the Unit from `artifact.facts.results`, never from client input.
   */
  #openUnitDetail(
    thread: GuestThreadState,
    artifact: DiscoveryArtifactProjection,
    unit: DiscoveryArtifactProjection["facts"]["results"][number],
    route: string,
  ): GuestTurnResult {
    // ADR 0015: the all-in price needs the stay dates. Without them the guest is asked for dates; no detail opens and no
    // selection is recorded, so the thread stays usable.
    const filters = artifact.facts.filters;
    const threadRoute = `${route}${route.includes("?") ? "&" : "?"}threadId=${encodeURIComponent(thread.threadId)}`;
    if (typeof filters?.checkIn !== "string" || typeof filters.checkOut !== "string") {
      return { ok: true, messages: [GUEST_ASSISTANT_COPY.unitDatesClarification], surfaces: [] };
    }
    const unitDetailArtifact = unitDetailArtifactFromProjection({
      unit,
      ...this.#stayDatesFor(thread),
      projectionVersion: artifact.projectionVersion,
      viewer: this.#environment.guestPrincipal(),
    });
    thread.unitDetail = { unitId: unit.id, artifactId: unitDetailArtifact.id };
    const surfaceId = unitDetailSurfaceId(
      thread.threadId,
      thread.discoveryRevision,
    );
    // ADR-0074: selecting a Unit supersedes the discovery projection and its
    // generated actions. "Back to results" re-presents the same artifact as a
    // new surface lifecycle (issue 08).
    this.#supersede(thread, DISCOVERY_STAGE);
    this.#supersede(thread, COMPARE_STAGE);
    thread.activeSurfaces.set(UNIT_STAGE, surfaceId);
    this.#emitTransition(thread, "unit.selected", {
      aggregateType: "unit",
      aggregateId: unit.id,
      surfaceId,
    });
    this.#emitTransition(thread, "unit.inspection.opened", {
      aggregateType: "unit",
      aggregateId: unit.id,
      surfaceId,
    });
    return {
      ok: true,
      messages: [`Here are the details for ${unit.title}.`],
      surfaces: [
        {
          surfaceId,
          mode: "focused-surface",
          summary: `${unit.title} details`,
          conventionalRoute: threadRoute,
          textFallback: `${unit.title}. ${unit.location.neighbourhood}, ${unit.location.city}. Entire Place; capacity ${unit.capacity} guests. ${GUEST_GLOSSARY.allInStayTotal}: ${unit.price.allInStayTotalKobo === null ? "not yet quoted" : formatNgnKobo(unit.price.allInStayTotalKobo)}. ${GUEST_GLOSSARY.refundableSecurityDeposit}: ${formatNgnKobo(unit.price.refundableSecurityDepositKobo)}. Inspection: ${unit.trust.inspection.status}; Management Authority: ${unit.trust.managementAuthority.status}.`,
          a2uiMessages: unitDetailArtifactToA2UI({
            artifact: unitDetailArtifact,
            surfaceId,
            backToResults: { artifactId: artifact.id },
            demo: this.#environment.config.demo === true,
          }),
        },
      ],
    };
  }

  #handleSeeAllDiscovery(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const artifact = thread.discoveryArtifact;
    const context = event.context;
    if (
      !artifact ||
      !context ||
      typeof context !== "object" ||
      Array.isArray(context) ||
      Object.keys(context).length !== 1 ||
      context.artifactId !== artifact.id
    ) {
      return {
        ok: false,
        code: "INVALID_CONTEXT",
        message: "That discovery workspace is no longer valid.",
      };
    }
    const surfaceId = `thread-${thread.threadId}:discovery:focused`;
    this.#supersede(thread, DISCOVERY_STAGE);
    thread.activeSurfaces.set(DISCOVERY_STAGE, surfaceId);
    const filters = artifact.facts.filters;
    return {
      ok: true,
      messages: [`Here are all the matching ${GUEST_GLOSSARY.units}.`],
      surfaces: [
        {
          surfaceId,
          mode: "focused-surface",
          summary: "All discovery results",
          conventionalRoute: conventionalSearchRoute(filters),
          textFallback: discoveryFallbackMessage(artifact),
          a2uiMessages: discoveryArtifactToA2UI({
            artifact,
            surfaceId,
            compareSelection: thread.compareSelection ?? undefined,
            demo: this.#environment.config.demo === true,
          }),
        },
      ],
    };
  }

  /**
   * Issue 13b: Compare on a result. The first pick re-presents the same
   * results with that stay marked; the same stay again un-picks it; a second
   * stay opens the two-up comparison. Presentation only: no domain command
   * runs (ADR-0072). Context is checked exactly against the stored artifact.
   */
  #handleCompare(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const artifact = thread.discoveryArtifact;
    const context = event.context;
    if (
      !artifact ||
      !context ||
      typeof context !== "object" ||
      Array.isArray(context) ||
      Object.keys(context).sort().join(",") !== "artifactId,unitId" ||
      context.artifactId !== artifact.id ||
      typeof context.unitId !== "string"
    ) {
      return {
        ok: false,
        code: "INVALID_CONTEXT",
        message: "Those search results are no longer available.",
      };
    }
    const unitId = context.unitId;
    const unit = artifact.facts.results.find(
      (candidate) => candidate.id === unitId,
    );
    if (!unit || artifact.facts.results.length < 2) {
      return {
        ok: false,
        code: "INVALID_CONTEXT",
        message: `That ${GUEST_GLOSSARY.unit} is not in these results.`,
      };
    }
    const selected =
      thread.compareSelection === null
        ? undefined
        : artifact.facts.results.find(
            (candidate) => candidate.id === thread.compareSelection,
          );
    const surfaceId = event.surfaceId;
    const results = (message: string): GuestTurnResult => ({
      ok: true,
      messages: [message],
      surfaces: [
        {
          ...discoverySurface(
            artifact,
            surfaceId,
            this.#environment.config.demo === true,
            thread.compareSelection ?? undefined,
          ),
          ...(surfaceId.endsWith(":discovery:focused")
            ? {
                mode: "focused-surface" as const,
                summary: "All discovery results",
              }
            : {}),
        },
      ],
    });
    if (selected === undefined) {
      thread.compareSelection = unit.id;
      return results(`Choose one more stay to compare with ${unit.title}.`);
    }
    if (selected.id === unit.id) {
      thread.compareSelection = null;
      return results(`${unit.title} is no longer selected to compare.`);
    }
    thread.compareSelection = null;
    const compareSurfaceId = `thread-${thread.threadId}:compare:${thread.discoveryRevision}`;
    // ADR-0074: the comparison replaces the results; "Back to results" re-presents them.
    this.#supersede(thread, DISCOVERY_STAGE);
    this.#supersede(thread, COMPARE_STAGE);
    thread.activeSurfaces.set(COMPARE_STAGE, compareSurfaceId);
    this.#emitTransition(thread, "unit.discovery.compared", {
      aggregateType: "discovery",
      aggregateId: artifact.id,
      surfaceId: compareSurfaceId,
    });
    const units = [selected, unit] as const;
    return {
      ok: true,
      messages: [`Here are ${selected.title} and ${unit.title} side by side.`],
      surfaces: [
        {
          surfaceId: compareSurfaceId,
          mode: "focused-surface",
          summary: "Compare stays",
          conventionalRoute: conventionalSearchRoute(artifact.facts.filters),
          textFallback: compareFallbackText(units),
          a2uiMessages: compareArtifactToA2UI({
            artifact,
            unitIds: [selected.id, unit.id],
            surfaceId: compareSurfaceId,
          }),
        },
      ],
    };
  }

  /** Issue 13b: leave the comparison for the same results (no new search, ADR-0079). */
  #handleCompareBack(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const artifact = thread.discoveryArtifact;
    const context = event.context;
    if (
      !artifact ||
      !context ||
      typeof context !== "object" ||
      Array.isArray(context) ||
      Object.keys(context).length !== 1 ||
      context.artifactId !== artifact.id
    ) {
      return {
        ok: false,
        code: "INVALID_CONTEXT",
        message: "Those search results are no longer available.",
      };
    }
    this.#prepareDiscovery(thread);
    thread.activeSurfaces.set(DISCOVERY_STAGE, thread.discoverySurfaceId);
    this.#emitTransition(thread, "unit.discovery.results_restored", {
      aggregateType: "discovery",
      aggregateId: artifact.id,
      surfaceId: thread.discoverySurfaceId,
    });
    return {
      ok: true,
      messages: ["Here are your search results again."],
      surfaces: [discoverySurface(artifact, thread.discoverySurfaceId, this.#environment.config.demo === true)],
    };
  }

  /**
   * Issue 08: from stay detail, return to the results of the same search. The
   * stored artifact is re-presented, so the criteria and results are the ones
   * the Guest saw; no new search runs (ADR-0079). Every check fails closed.
   */
  #handleBackToResults(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    // AC4 / ADR-0005: going back never touches a sent Booking Request or offer.
    if (thread.requestId || thread.offerId)
      return {
        ok: false,
        code: "STALE_SURFACE",
        message:
          "That action is no longer available; please use the current options.",
      };
    const artifact = thread.discoveryArtifact;
    if (!artifact)
      return {
        ok: false,
        code: "INVALID_ARTIFACT",
        message: "No search is active for this conversation.",
      };
    const context = event.context;
    if (
      !context ||
      typeof context !== "object" ||
      Array.isArray(context) ||
      Object.keys(context).length !== 1 ||
      context.artifactId !== artifact.id
    ) {
      return {
        ok: false,
        code: "INVALID_CONTEXT",
        message: "Those search results are no longer available.",
      };
    }
    // ADR-0074: a new discovery revision, so the old unit surface's actions go stale.
    this.#prepareDiscovery(thread);
    thread.unitDetail = null;
    thread.activeSurfaces.set(DISCOVERY_STAGE, thread.discoverySurfaceId);
    this.#emitTransition(thread, "unit.discovery.results_restored", {
      aggregateType: "discovery",
      aggregateId: artifact.id,
      surfaceId: thread.discoverySurfaceId,
    });
    return {
      ok: true,
      messages: ["Here are your search results again."],
      surfaces: [discoverySurface(artifact, thread.discoverySurfaceId, this.#environment.config.demo === true)],
    };
  }

  #handleCriteriaResults(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    if (thread.requestId || thread.offerId)
      return {
        ok: false,
        code: "STALE_SURFACE",
        message:
          "That action is no longer available; please use the current options.",
      };
    const artifact = thread.discoveryArtifact;
    if (!artifact)
      return {
        ok: false,
        code: "INVALID_ARTIFACT",
        message: "No search is active for this conversation.",
      };
    if (
      thread.discoveryContext &&
      event.context?.basedOn !== criteriaKey(thread.discoveryContext)
    ) {
      return {
        ok: false,
        code: "STALE_SURFACE",
        message: "Your search criteria changed. Please open the latest results.",
      };
    }
    this.#prepareDiscovery(thread);
    thread.unitDetail = null;
    thread.activeSurfaces.set(DISCOVERY_STAGE, thread.discoverySurfaceId);
    this.#emitTransition(thread, "unit.discovery.results_restored", {
      aggregateType: "discovery",
      aggregateId: artifact.id,
      surfaceId: thread.discoverySurfaceId,
    });
    return {
      ok: true,
      messages: ["Here are your search results again."],
      surfaces: [discoverySurface(artifact, thread.discoverySurfaceId, this.#environment.config.demo === true)],
    };
  }

  /**
   * A kept Request Draft is resumed only for the same apartment, dates and
   * party. After the Guest changes the search, Request to Book starts a new
   * draft: a Request Draft blocks nothing and promises nothing (CONTEXT.md),
   * so replacing it never releases or changes anything.
   */
  #draftMatchesStay(thread: GuestThreadState, unitId: string): boolean {
    if (!thread.draftId) return false;
    try {
      const draft = this.#environment.bookingRequestApp.getDraft(
        thread.draftId,
      );
      const stay = this.#stayDatesFor(thread);
      return (
        draft.unitId === unitId &&
        draft.checkIn === stay.checkIn &&
        draft.checkOut === stay.checkOut &&
        draft.occupants.length === this.#partySizeFor(thread)
      );
    } catch {
      return false;
    }
  }

  /** Fails closed unless the edit is based on the criteria the server holds now. */
  #criteriaGuard(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestRejection | null {
    if (thread.requestId || thread.offerId) {
      // ADR-0005: a sent Booking Request is never changed by a search edit.
      const stage = this.#guestStage(thread);
      const explained =
        stage === "request" ||
        stage === "offer" ||
        stage === "payment" ||
        stage === "booking"
          ? stage
          : "request";
      return {
        ok: false,
        code: "CRITERIA_LOCKED",
        message: this.#changeExplanation(explained, this.#currentUnit(thread)),
      };
    }
    if (
      !event.context ||
      event.context.basedOn !== criteriaKey(thread.discoveryContext)
    ) {
      return {
        ok: false,
        code: "STALE_SURFACE",
        message:
          "Your search has changed since this was opened. Check the current search and try again.",
      };
    }
    return null;
  }

  /**
   * Issue 03a AC2/AC3: one strip edit. The server applies it to its own
   * criteria and re-runs the authoritative search (ADR-0004); an edit that
   * breaks a stay limit is refused with the limit and changes nothing.
   */
  #handleCriteriaEdit(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const guard = this.#criteriaGuard(thread, event);
    if (guard) return guard;
    const edit = readCriteriaEdit(event.context ?? {});
    const next =
      edit === null ? null : applyCriteriaEdit(thread.discoveryContext, edit);
    if (next === null)
      return {
        ok: false,
        code: "INVALID_CRITERIA",
        message:
          "That change could not be applied. Check the value and try again.",
      };
    const resolution = this.#resolveStayRequestContext(next, this.#environment.clock());
    if (resolution.kind === "refuse")
      return {
        ok: false,
        code: "CRITERIA_REJECTED",
        message: resolution.reply,
      };
    thread.discoveryContext = next;
    this.#recordAssistantStayChip(thread, edit, next);
    if (resolution.kind !== "search") {
      this.#reconcileAssistantStay(thread);
      // Issue 57 (ADR 0106 amendment): the "So far I have…" reply asks for one criterion; record its closed code.
      if (resolution.kind === "clarify") this.#recordOpenQuestionForCriterion(thread, resolution.next);
      return {
        ok: true,
        messages: [resolution.reply],
        surfaces: [],
        ...(resolution.kind === "clarify"
          ? this.#clarificationChips(thread, resolution.next)
          : {}),
      };
    }
    const result = this.#executeDiscovery(thread, resolution.filters, { stayLength: resolution.stayLength });
    // Issue 57: a search answered the open question, so no code carries into the next turn.
    this.#recordOpenQuestion(thread, null);
    this.#reconcileAssistantStay(thread);
    return result;
  }

  /**
   * Issue 10: the one-tap replies for a clarification on this thread. A thread the assistant holds takes its chips from the active
   * pack, so the assistant never offers relative dates it cannot resolve (ADR 0106). Other threads keep the deterministic chips.
   */
  #clarificationChips(
    thread: GuestThreadState,
    next: StayCriterion,
  ): { readonly quickReplies?: readonly GuestQuickReply[] } {
    const runtime = this.#assistantRuntime;
    if (runtime && runtime.hasThread(thread.threadId)) {
      const replies = runtime.clarificationQuickReplies(thread.threadId, "plan");
      return replies === undefined ? {} : { quickReplies: replies };
    }
    return { quickReplies: quickRepliesFor(next) };
  }

  /**
   * ADR 0106: the date and guest chips are structured guest input. A confirmed check-in, its nights and a party size are
   * recorded in the assistant's task state, so the next planner turn sees them and the assistant's persisted context
   * keeps them. A relative or unconfirmed date is not recorded.
   */
  #recordAssistantStayChip(
    thread: GuestThreadState,
    edit: CriteriaEdit | null,
    next: DiscoverySearchContext,
  ): void {
    const runtime = this.#assistantRuntime;
    if (!runtime || !runtime.hasThread(thread.threadId) || edit === null) return;
    // ADR 0106 (review follow-up): the area reaches the assistant's stay intent and its persisted context, as the other chips do.
    if (edit.field === "where") {
      this.#recordAssistantArea(thread, next);
      return;
    }
    // Issue 06 (ADR 0015): the budget chip, or its clear (null), is recorded with its stay or per-night meaning.
    if (edit.field === "budget") {
      this.#recordAssistantStayFacts(thread, { budget: edit.budget });
      return;
    }
    const facts =
      edit.field === "when"
        ? {
            ...(next.checkIn !== undefined && next.datesConfirmed !== false
              ? { checkIn: next.checkIn }
              : {}),
            nights: edit.nights,
            // Issue 19 (owner decision, 8 Nov 2026): a nights chip edit replaces the stated length (a chip edit is unit night).
            ...(edit.nights === undefined ? {} : { statedStay: { nights: edit.nights, unit: "night" as const, count: edit.nights } }),
          }
        : { partySize: edit.partySize };
    this.#recordAssistantStayFacts(thread, facts);
  }

  /** ADR 0106: records the chip's stay facts in the assistant task state and keeps the persisted context in step. */
  #recordAssistantStayFacts(
    thread: GuestThreadState,
    facts: { readonly checkIn?: string; readonly nights?: number; readonly statedStay?: { readonly nights: number; readonly unit: "night" | "week" | "month"; readonly count: number }; readonly partySize?: number; readonly budget?: StayBudget | null },
  ): void {
    const runtime = this.#assistantRuntime;
    if (!runtime || !runtime.hasThread(thread.threadId)) return;
    if (!runtime.recordGuestStay(thread.threadId, facts)) return;
    this.#persistAssistantStayContext(thread);
  }

  /**
   * ADR 0106 (review follow-up): the criteria strip's area is the assistant's stay location and neighbourhood. It is recorded through
   * the same path as the other stay facts, so the persisted context (and so a cold rebuild) names the same area the strip shows.
   */
  #recordAssistantArea(thread: GuestThreadState, area: DiscoverySearchContext): void {
    const runtime = this.#assistantRuntime;
    if (!runtime || !runtime.hasThread(thread.threadId) || area.city === undefined) return;
    if (!runtime.recordGuestArea(thread.threadId, {
      city: area.city,
      ...(area.neighbourhood !== undefined ? { neighbourhood: area.neighbourhood } : {}),
    })) return;
    this.#persistAssistantStayContext(thread);
  }

  /** Keeps the thread's persisted assistant context in step with the runtime's stay facts. */
  #persistAssistantStayContext(thread: GuestThreadState): void {
    const runtime = this.#assistantRuntime;
    if (!runtime || !runtime.hasThread(thread.threadId)) return;
    const context = this.#assistantContextFromState(
      runtime.getThread(thread.threadId).taskState,
    );
    if (context) thread.assistantContext = context;
  }

  /**
   * ADR 0074: after a criteria change, the runtime follows the discovery results, and an open proposal whose stay, unit, dates
   * or party no longer match is removed. A change that leaves the stay as it was keeps the proposal.
   */
  #reconcileAssistantStay(thread: GuestThreadState): void {
    this.#assistantRuntime?.applyDiscoveryShortlist(thread.threadId, this.#assistantShortlist(thread), thread.discoveryArtifact ?? undefined);
  }

  /** Issue 03a AC4: restores the previous search's criteria and re-runs it. */
  #handleCriteriaUndo(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const guard = this.#criteriaGuard(thread, event);
    if (guard) return guard;
    if (Object.keys(event.context ?? {}).length !== 1)
      return {
        ok: false,
        code: "INVALID_CRITERIA",
        message:
          "That change could not be applied. Check the value and try again.",
      };
    const previous = thread.searchHistory.at(-2);
    if (!previous)
      return {
        ok: false,
        code: "NOTHING_TO_UNDO",
        message: "There is no earlier search to go back to.",
      };
    const resolution = this.#resolveStayRequestContext(previous, this.#environment.clock());
    // Dates that have since passed are refused like any other edit.
    if (resolution.kind !== "search")
      return {
        ok: false,
        code: "CRITERIA_REJECTED",
        message: resolution.reply,
      };
    thread.searchHistory.pop();
    thread.discoveryContext = { ...previous };
    // ADR 0106/0074: the undone stay's facts reach the assistant's task state, as a chip edit's do.
    this.#recordAssistantStayFacts(thread, {
      ...(previous.checkIn !== undefined && previous.datesConfirmed !== false ? { checkIn: previous.checkIn } : {}),
      ...(previous.nights !== undefined ? { nights: previous.nights } : {}),
      ...(previous.partySize !== undefined ? { partySize: previous.partySize } : {}),
      // Issue 06: the previous budget, or none (a clear), so the assistant's state matches the strip the undo restores.
      budget: previous.budget ?? null,
    });
    this.#recordAssistantArea(thread, previous);
    const result = this.#executeDiscovery(thread, resolution.filters, {
      recordHistory: false,
      stayLength: resolution.stayLength,
    });
    this.#reconcileAssistantStay(thread);
    return result.ok
      ? {
          ...result,
          messages: ["I've undone your last change.", ...result.messages],
        }
      : result;
  }

  /** Issue 03a AC1: the strip mirrors the server's criteria after every response. */
  #criteriaFor(thread: GuestThreadState): GuestCriteria | undefined {
    const context = thread.discoveryContext;
    if (!context) return undefined;
    const area = searchAreaFor(context);
    const where =
      context.city === undefined
        ? undefined
        : {
            ...(area === undefined ? {} : { area: area.id }),
            label:
              area?.label ??
              [context.neighbourhood, context.city].filter(Boolean).join(", "),
          };
    const nights = context.nights;
    // Issue 19 (decision 2): a stay stated in months shows its months in brackets; the chip value stays the number of nights.
    const nightsLabel = nights === undefined ? "" : stayNightsLabel(nights, context.stayLength);
    const checkOut =
      context.checkIn !== undefined && nights !== undefined
        ? new Date(
            Date.parse(`${context.checkIn}T00:00:00Z`) + nights * 86_400_000,
          )
            .toISOString()
            .slice(0, 10)
        : undefined;
    const whenLabel =
      context.checkIn !== undefined && checkOut !== undefined
        ? `${formatStayDates(context.checkIn, checkOut)} · ${nightsLabel}`
        : context.checkIn === undefined
          ? nightsLabel
          : `From ${formatGuestDay(context.checkIn)}`;
    const when =
      whenLabel === ""
        ? undefined
        : {
            ...(context.checkIn === undefined
              ? {}
              : { checkIn: context.checkIn }),
            ...(nights === undefined ? {} : { nights }),
            label:
              context.checkIn !== undefined && context.datesConfirmed !== true
                ? `${whenLabel} (to confirm)`
                : whenLabel,
          };
    const guests =
      context.partySize === undefined
        ? undefined
        : {
            count: context.partySize,
            label: `${context.partySize} ${context.partySize === 1 ? "guest" : "guests"}`,
          };
    const budgetText = budgetLabel(context);
    const budget =
      context.budget === undefined || budgetText === undefined
        ? undefined
        : {
            naira: Math.round(context.budget.kobo / 100),
            per: context.budget.per,
            label: budgetText,
          };
    if (!where && !when && !guests && !budget) return undefined;
    return {
      key: criteriaKey(context),
      editable: !thread.requestId && !thread.offerId,
      canUndo:
        thread.searchHistory.length >= 2 &&
        !thread.requestId &&
        !thread.offerId,
      ...(where ? { where } : {}),
      ...(when ? { when } : {}),
      ...(guests ? { guests } : {}),
      ...(budget ? { budget } : {}),
      areas: SEARCH_AREAS.map(({ id, label }) => ({ id, label })),
    };
  }

  #handleRequestToBook(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const detail = thread.unitDetail;
    const context = event.context;
    if (
      !detail ||
      !context ||
      typeof context !== "object" ||
      (context as Record<string, unknown>).artifactId !== detail.artifactId ||
      (context as Record<string, unknown>).unitId !== detail.unitId
    ) {
      return {
        ok: false,
        code: "INVALID_CONTEXT",
        message: "That request is no longer valid.",
      };
    }
    if (thread.requestId || thread.offerId)
      return {
        ok: false,
        code: "STALE_SURFACE",
        message: "A Booking Request already exists for this conversation.",
      };

    if (thread.draftId && this.#draftMatchesStay(thread, detail.unitId)) {
      const surfaceId = `thread-${thread.threadId}:request:draft:${thread.draftId}`;
      const artifact = this.#draftArtifact(thread, "draft");
      this.#supersede(thread, UNIT_STAGE);
      thread.activeSurfaces.set(REQUEST_STAGE, surfaceId);
      this.#emitTransition(thread, "request_draft.resumed", {
        aggregateType: "request_draft",
        aggregateId: thread.draftId,
        surfaceId,
      });
      return {
        ok: true,
        messages: ["Your request is ready to continue."],
        surfaces: [
          {
            surfaceId,
            mode: "focused-surface",
            summary: "Request Draft",
            conventionalRoute: conventionalRequestDraftRoute(thread.draftId),
            textFallback: this.#draftFallback(artifact),
            a2uiMessages: requestDraftArtifactToA2UI({ artifact, surfaceId }),
          },
        ],
      };
    }

    const environment = this.#environment;
    const guest: CommandPrincipal = environment.guestPrincipal();
    let draft: ReturnType<typeof environment.bookingRequestApp.createDraft>;
    try {
      draft = environment.bookingRequestApp.createDraft(
      {
        unitId: detail.unitId,
        primaryGuest: {
          id: environment.guestPrincipal().id,
          name: environment.config.guestName,
        },
        occupants: environment.demoOccupants(this.#partySizeFor(thread)),
        selfBookingAttestation: environment.selfBookingAttestation(),
        ...this.#stayDatesFor(thread),
      },
      guest,
      );
    } catch (error) {
      // ADR 0023 as amended 1 Nov 2026: a Continuous Occupancy refusal is an ordinary guest-facing refusal with the server's sentence.
      if (error instanceof ContinuousOccupancyError) return { ok: false, code: "CONTINUOUS_OCCUPANCY_REFUSED", message: error.message };
      throw error;
    }
    thread.draftId = draft.draftId;
    const requestSurfaceId = `thread-${thread.threadId}:request:draft:${draft.draftId}`;
    this.#supersede(thread, UNIT_STAGE);
    thread.activeSurfaces.set(REQUEST_STAGE, requestSurfaceId);
    const artifact = this.#draftArtifact(thread, "draft");
    thread.draftQuote = {
      allInStayTotalKobo: artifact.facts.allInStayTotalKobo,
      refundableSecurityDepositKobo:
        artifact.facts.refundableSecurityDepositKobo,
      amountDueNowKobo: artifact.facts.amountDueNowKobo,
    };
    this.#emitTransition(thread, "request_draft.created", {
      aggregateType: "request_draft",
      aggregateId: draft.draftId,
      surfaceId: requestSurfaceId,
    });

    return {
      ok: true,
      messages: [],
      receipts: [GUEST_RECEIPTS.draftCreated],
      surfaces: [
        {
          surfaceId: requestSurfaceId,
          mode: "focused-surface",
          summary: "Request Draft",
          conventionalRoute: conventionalRequestDraftRoute(draft.draftId),
          textFallback: this.#draftFallback(artifact),
          a2uiMessages: requestDraftArtifactToA2UI({
            artifact,
            surfaceId: requestSurfaceId,
          }),
        },
      ],
    };
  }

  #draftArtifact(
    thread: GuestThreadState,
    view: "draft" | "review",
  ): RequestDraftArtifact {
    if (!thread.draftId) throw new Error("No Request Draft is active");
    const draft = this.#environment.bookingRequestApp.getDraft(
      thread.draftId,
    ) as {
      readonly draftId: string;
      readonly unitId: string;
      readonly primaryGuest: { readonly name: string };
      readonly occupants: readonly { readonly name: string }[];
      readonly checkIn: string;
      readonly checkOut: string;
      readonly selfBookingAttestation: {
        readonly accepted: boolean;
        readonly version: string;
      };
    };
    const unit = this.#environment.unitRepository.findById(
      draft.unitId,
    ) as Unit | null;
    if (!unit)
      throw new Error(
        `The selected ${GUEST_GLOSSARY.unit} is no longer available.`,
      );
    const quote = createStayQuote({
      unit,
      checkIn: draft.checkIn,
      checkOut: draft.checkOut,
      partySize: draft.occupants.length || 1,
      ...(this.#environment.extendedStayPolicy ? { extendedStayPolicy: this.#environment.extendedStayPolicy } : {}),
      demoTerms: this.#environment.config.demo === true,
      clock: this.#environment.clock,
    });
    return requestDraftArtifactFromProjection(
      {
        draftId: draft.draftId,
        unitId: unit.id,
        unitTitle: unit.title,
        operatorName: unit.operator.name,
        checkIn: quote.checkIn,
        checkOut: quote.checkOut,
        nights: quote.nights,
        primaryGuestName: draft.primaryGuest.name,
        occupants: draft.occupants.map((occupant) => occupant.name),
        selfBookingAttestation: draft.selfBookingAttestation,
        allInStayTotalKobo: quote.allInStayTotalKobo,
        refundableSecurityDepositKobo: quote.refundableSecurityDepositKobo,
        amountDueNowKobo: quote.totalAmountDueNowKobo,
        ...extendedStayDraftFacts(quote),
        cancellationPolicy: {
          type: quote.cancellationPolicy.type,
          version: quote.cancellationPolicy.version,
          summary: quote.cancellationPolicy.policySummary,
        },
        view,
        policyVersions: quote.policyVersions,
        disclosures: quote.disclosures,
      },
      this.#environment.guestPrincipal(),
    );
  }

  /**
   * Issue 14 AC3: "make it 3 nights" on a Request Draft proposes a re-quoted
   * replacement that needs the Guest's confirmation. A draft blocks nothing
   * and promises nothing (CONTEXT.md), so this is not an ADR-0060 amendment;
   * the replacement quote may be accepted or declined without penalty
   * (ADR-0015). Returns null when the turn is not a change to the draft's
   * stay, so a new place still runs a new search.
   */
  #proposeDraftReplacement(
    thread: GuestThreadState,
    text: string,
  ): GuestTurnResult | null {
    const onScreen = thread.activeSurfaces.get(REQUEST_STAGE) ?? "";
    if (
      !thread.draftId ||
      thread.requestId ||
      thread.offerId ||
      !(
        onScreen.includes(":request:draft:") ||
        onScreen.includes(":request:review:")
      )
    )
      return null;
    const now = this.#environment.clock();
    const facts = extractStayRequestFacts(text, { now });
    if (facts.location !== undefined) return null;
    // A date check lasts one turn, as its reply says: "yes", or different
    // dates. Any other turn drops it, so a later change never builds on
    // dates the Guest didn't confirm.
    const pendingDates = thread.draftChangeContext;
    thread.draftChangeContext = null;
    const onPending =
      pendingDates === null
        ? null
        : mergeStayRequestContext(pendingDates, facts, text);
    const merged =
      onPending !== null &&
      (onPending.confirmedDates === true || facts.dates !== undefined)
        ? onPending
        : mergeStayRequestContext(thread.discoveryContext, facts, text);
    const changed =
      facts.nights !== undefined ||
      facts.partySize !== undefined ||
      facts.dates !== undefined ||
      merged.confirmedDates === true;
    if (!changed || merged.conflict) return null;
    const unchanged = "Your Request Draft is unchanged.";
    const resolution = this.#resolveStayRequestContext(merged.context, now);
    if (resolution.kind === "confirm") {
      // Issue 01: relative dates are confirmed before anything is quoted. The
      // wording is the discovery check's, but "yes" updates the draft here.
      thread.draftChangeContext = merged.context;
      const { checkIn, checkOut, partySize } = resolution.filters;
      const nights = Math.round(
        (Date.parse(`${checkOut}T00:00:00Z`) -
          Date.parse(`${checkIn}T00:00:00Z`)) /
          86_400_000,
      );
      return {
        ok: true,
        messages: [
          `Just to check: arriving ${formatGuestDay(checkIn)} and leaving ${formatGuestDay(checkOut)} (${nights} ${nights === 1 ? "night" : "nights"}), ${partySize} ${partySize === 1 ? "guest" : "guests"}. Shall I show your Request Draft with these dates? Reply "yes", or tell me different dates.`,
          unchanged,
        ],
        surfaces: [],
      };
    }
    // The 29-night Short Stay and 90-day refusals are the discovery ones, unchanged (ADR 0023 as amended 1 Nov 2026).
    if (resolution.kind !== "search")
      return {
        ok: true,
        messages: [resolution.reply, unchanged],
        surfaces: [],
      };
    const draft = this.#environment.bookingRequestApp.getDraft(
      thread.draftId,
    );
    const { filters } = resolution;
    const stay: DraftReplacementStay = {
      location: filters.location,
      ...(filters.neighbourhood === undefined
        ? {}
        : { neighbourhood: filters.neighbourhood }),
      checkIn: filters.checkIn,
      checkOut: filters.checkOut,
      partySize: filters.partySize,
    };
    if (
      stay.checkIn === draft.checkIn &&
      stay.checkOut === draft.checkOut &&
      stay.partySize === draft.occupants.length
    ) {
      return {
        ok: true,
        messages: [
          `Your Request Draft already covers ${formatStayDates(stay.checkIn, stay.checkOut)} for ${stay.partySize} ${stay.partySize === 1 ? "guest" : "guests"}.`,
        ],
        surfaces: [],
      };
    }
    const proposal = this.#replacementTerms(draft.unitId, stay);
    if (proposal === null)
      return {
        ok: true,
        messages: [this.#replacementUnavailable(draft.unitId, stay), unchanged],
        surfaces: [],
      };
    return this.#presentDraftReplacement(
      thread,
      {
        unitId: draft.unitId,
        stay,
        filters,
        context: merged.context,
        proposed: proposal,
      },
      DRAFT_REPLACEMENT_PROPOSED_COPY,
    );
  }

  /** ADR-0015: the same deterministic quote as the draft; null when the unit can't take the stay. */
  #replacementTerms(
    unitId: string,
    stay: DraftReplacementStay,
  ): DraftStayTerms | null {
    return draftReplacementTerms(this.#environment, unitId, stay);
  }

  #replacementUnavailable(unitId: string, stay: DraftReplacementStay): string {
    return draftReplacementUnavailable(this.#environment, unitId, stay);
  }

  #presentDraftReplacement(
    thread: GuestThreadState,
    change: Omit<
      PendingDraftReplacement,
      "basedOnDraftId" | "basedOn" | "surfaceId"
    >,
    message: string,
  ): GuestTurnResult {
    const draftId = thread.draftId;
    if (!draftId) throw new Error("No Request Draft is active");
    const surfaceId = `thread-${thread.threadId}:request:replacement:${draftId}`;
    const basedOn = JSON.stringify([draftId, change.unitId, change.proposed]);
    this.#supersede(thread, DRAFT_REPLACEMENT_STAGE);
    thread.activeSurfaces.set(DRAFT_REPLACEMENT_STAGE, surfaceId);
    const pending: PendingDraftReplacement = {
      ...change,
      basedOnDraftId: draftId,
      basedOn,
      surfaceId,
    };
    thread.pendingDraftReplacement = pending;
    this.#emitTransition(thread, "request_draft.replacement_proposed", {
      aggregateType: "request_draft",
      aggregateId: draftId,
      surfaceId,
    });
    return {
      ok: true,
      messages: [message],
      surfaces: [this.#draftReplacementCard(thread, pending)],
    };
  }

  /**
   * Issue 19 (ADR 0074, ADR 0106): the replacement card as the live proposal renders it. A cold restore rebuilds it through this
   * same function, under the stored `pending.surfaceId`, so the two never differ.
   */
  #draftReplacementCard(
    thread: GuestThreadState,
    pending: PendingDraftReplacement,
  ): GuestSurfacePayload {
    const draftId = pending.basedOnDraftId;
    const current = this.#draftArtifact(thread, "draft").facts;
    const proposal = {
      draftId,
      basedOn: pending.basedOn,
      unitTitle: current.unitTitle,
      current: {
        checkIn: current.checkIn,
        checkOut: current.checkOut,
        nights: current.nights,
        partySize: current.occupants.length,
        allInStayTotalKobo: current.allInStayTotalKobo,
        refundableSecurityDepositKobo: current.refundableSecurityDepositKobo,
        amountDueNowKobo: current.amountDueNowKobo,
      },
      proposed: pending.proposed,
    };
    const { surfaceId } = pending;
    return {
      surfaceId,
      mode: "focused-surface",
      summary: "Change Request Draft",
      conventionalRoute: conventionalRequestDraftRoute(draftId),
      textFallback: draftReplacementFallback(proposal),
      a2uiMessages: draftReplacementToA2UI({ proposal, surfaceId }),
    };
  }

  /** The current draft surface, re-presented as it was (draft or review). */
  #currentDraftSurface(thread: GuestThreadState): GuestSurfacePayload {
    const draftId = thread.draftId;
    if (!draftId) throw new Error("No Request Draft is active");
    const surfaceId =
      thread.activeSurfaces.get(REQUEST_STAGE) ??
      `thread-${thread.threadId}:request:draft:${draftId}`;
    const review = surfaceId.includes(":request:review:");
    thread.activeSurfaces.set(REQUEST_STAGE, surfaceId);
    const artifact = this.#draftArtifact(thread, review ? "review" : "draft");
    return {
      surfaceId,
      kind: "request-draft",
      mode: "focused-surface",
      summary: review ? "Request review" : "Request Draft",
      conventionalRoute: conventionalRequestDraftRoute(draftId),
      textFallback: this.#draftFallback(artifact),
      a2uiMessages: requestDraftArtifactToA2UI({ artifact, surfaceId }),
    };
  }

  /**
   * Issue 14: accepting the replacement re-checks the stay and the quote
   * (ADR-0015), then creates a new Request Draft through the platform
   * command (ADR-0072). The old draft's surfaces go stale; the old draft
   * blocked nothing, so nothing is released. Every check fails closed.
   */
  #handleDraftReplacementAccept(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const pending = thread.pendingDraftReplacement;
    const context = event.context;
    if (
      !pending ||
      !thread.draftId ||
      thread.requestId ||
      thread.offerId ||
      !isPlainRecord(context) ||
      Object.keys(context).sort().join(",") !== "basedOn,draftId" ||
      context.draftId !== thread.draftId ||
      pending.basedOnDraftId !== thread.draftId ||
      context.basedOn !== pending.basedOn
    ) {
      return {
        ok: false,
        code: "INVALID_CONTEXT",
        message: "That change to your Request Draft is no longer valid.",
      };
    }
    const fresh = this.#replacementTerms(pending.unitId, pending.stay);
    if (fresh === null) {
      thread.pendingDraftReplacement = null;
      this.#supersede(thread, DRAFT_REPLACEMENT_STAGE);
      return {
        ok: true,
        messages: [
          this.#replacementUnavailable(pending.unitId, pending.stay),
          "Your Request Draft is unchanged.",
        ],
        surfaces: [this.#currentDraftSurface(thread)],
      };
    }
    if (JSON.stringify(fresh) !== JSON.stringify(pending.proposed)) {
      return this.#presentDraftReplacement(
        thread,
        { ...pending, proposed: fresh },
        "The price changed before you chose. Here are the updated details; your Request Draft is unchanged until you choose.",
      );
    }
    const environment = this.#environment;
    const guest = environment.guestPrincipal();
    const replaced = thread.draftId;
    const original = environment.bookingRequestApp.getDraft(replaced);
    const addedOccupants = environment.demoOccupants(pending.stay.partySize);
    const draft = environment.bookingRequestApp.createDraft(
      {
        unitId: pending.unitId,
        primaryGuest: original.primaryGuest,
        occupants: Array.from({ length: pending.stay.partySize }, (_, index) => original.occupants[index] ?? addedOccupants[index]!),
        // A stored draft without an accepted attestation carries undefined here, as before; createDraft's type requires one.
        selfBookingAttestation: original.selfBookingAttestation as SelfBookingAttestation,
        checkIn: pending.stay.checkIn,
        checkOut: pending.stay.checkOut,
      },
      guest,
    );
    this.#supersede(thread, REQUEST_STAGE);
    this.#supersede(thread, DRAFT_REPLACEMENT_STAGE);
    thread.pendingDraftReplacement = null;
    // The conversation's criteria and stored results follow the accepted stay,
    // so the criteria strip, undo and resuming the draft all agree.
    if (thread.discoveryContext) {
      thread.searchHistory.push({ ...thread.discoveryContext });
      if (thread.searchHistory.length > MAX_SEARCH_HISTORY)
        thread.searchHistory.splice(
          0,
          thread.searchHistory.length - MAX_SEARCH_HISTORY,
        );
    }
    thread.discoveryContext = pending.context;
    thread.discoveryArtifact = environment.discoveryQuery.search({
      ...pending.filters,
    });
    thread.draftId = draft.draftId;
    const surfaceId = `thread-${thread.threadId}:request:draft:${draft.draftId}`;
    thread.activeSurfaces.set(REQUEST_STAGE, surfaceId);
    const artifact = this.#draftArtifact(thread, "draft");
    thread.draftQuote = {
      allInStayTotalKobo: artifact.facts.allInStayTotalKobo,
      refundableSecurityDepositKobo:
        artifact.facts.refundableSecurityDepositKobo,
      amountDueNowKobo: artifact.facts.amountDueNowKobo,
    };
    this.#emitTransition(thread, "request_draft.replaced", {
      aggregateType: "request_draft",
      aggregateId: draft.draftId,
      correlationId: replaced,
      surfaceId,
    });
    const { stay } = pending;
    return {
      ok: true,
      messages: [
        `Your Request Draft now covers ${formatStayDates(stay.checkIn, stay.checkOut)} for ${stay.partySize} ${stay.partySize === 1 ? "guest" : "guests"}. Review it before you send it.`,
      ],
      receipts: [GUEST_RECEIPTS.draftUpdated],
      surfaces: [
        {
          surfaceId,
          mode: "focused-surface",
          summary: "Request Draft",
          conventionalRoute: conventionalRequestDraftRoute(draft.draftId),
          textFallback: this.#draftFallback(artifact),
          a2uiMessages: requestDraftArtifactToA2UI({ artifact, surfaceId }),
        },
      ],
    };
  }

  /** Issue 14: keeping the current draft is free and changes nothing (ADR-0015). */
  #handleDraftReplacementKeep(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const pending = thread.pendingDraftReplacement;
    const context = event.context;
    if (
      !pending ||
      !thread.draftId ||
      !isPlainRecord(context) ||
      Object.keys(context).join(",") !== "draftId" ||
      context.draftId !== thread.draftId ||
      pending.basedOnDraftId !== thread.draftId
    ) {
      return {
        ok: false,
        code: "INVALID_CONTEXT",
        message: "That change to your Request Draft is no longer valid.",
      };
    }
    thread.pendingDraftReplacement = null;
    this.#supersede(thread, DRAFT_REPLACEMENT_STAGE);
    this.#emitTransition(thread, "request_draft.replacement_declined", {
      aggregateType: "request_draft",
      aggregateId: thread.draftId,
      surfaceId: event.surfaceId,
    });
    return {
      ok: true,
      messages: ["Your Request Draft is unchanged."],
      surfaces: [this.#currentDraftSurface(thread)],
    };
  }

  #draftFallback(artifact: RequestDraftArtifact): string {
    const review = artifact.actions[0]?.type === "submit";
    const { facts } = artifact;
    // Issue 07 AC1: one reservation-status statement; ADR-0006 provider only on review.
    return `${guestReservationStatus("draft")}. ${facts.unitTitle}. ${review ? `${accommodationProviderLine(facts.operatorName)}. ` : ""}${formatStayDates(facts.checkIn, facts.checkOut)} · ${facts.nights} ${facts.nights === 1 ? "night" : "nights"} · ${facts.occupants.length} ${facts.occupants.length === 1 ? "guest" : "guests"}. ${GUEST_GLOSSARY.allInStayTotal}: ${formatNgnKobo(facts.allInStayTotalKobo)}. ${facts.refundableSecurityDepositKobo > 0 ? `${GUEST_GLOSSARY.refundableSecurityDeposit} (separate): ${formatNgnKobo(facts.refundableSecurityDepositKobo)}. ` : ""}${review ? `${GUEST_FACT_LABELS.ifRequestAccepted}. ${GUEST_FACT_LABELS.amountDueNow}: ${formatNgnKobo(facts.amountDueNowKobo)}. ${GUEST_GLOSSARY.revalidation}. ` : "Review these details before you send the request. "}Cancellation terms: ${facts.cancellationPolicy.summary}.`;
  }

  /** ADR 0015/0072: explicit structured input reuses replacement validation and commands. */
  #handleDraftEdit(thread: GuestThreadState, event: GuestEventPayload): GuestTurnResult {
    const input = event.context;
    if (!thread.draftId || thread.requestId || thread.offerId || input?.draftId !== thread.draftId)
      return { ok: false, code: "STALE_SURFACE", message: GUEST_REQUEST_EDIT_COPY.stale };
    if (Object.keys(input).sort().join(",") !== "checkIn,checkOut,draftId,partySize" || typeof input.checkIn !== "string" || typeof input.checkOut !== "string" || typeof input.partySize !== "number" || !Number.isInteger(input.partySize) || input.partySize < 1)
      return { ok: false, code: "INVALID_INPUT", message: GUEST_REQUEST_EDIT_COPY.invalid };
    const draft = this.#environment.bookingRequestApp.getDraft(thread.draftId);
    const unit = this.#currentUnit(thread);
    if (!unit) return { ok: false, code: "INVALID_CONTEXT", message: GUEST_REQUEST_EDIT_COPY.stale };
    const stay = { location: unit.location.city, neighbourhood: unit.location.neighbourhood, checkIn: input.checkIn, checkOut: input.checkOut, partySize: input.partySize };
    let proposed: DraftStayTerms | null;
    try { proposed = this.#replacementTerms(draft.unitId, stay); } catch { proposed = null; }
    if (!proposed) return { ok: false, code: "INVALID_INPUT", message: GUEST_REQUEST_EDIT_COPY.invalid };
    const context = { ...thread.discoveryContext, city: unit.location.city, neighbourhood: unit.location.neighbourhood, checkIn: stay.checkIn, nights: proposed.nights, partySize: stay.partySize, datesConfirmed: true };
    const presentation = this.#presentDraftReplacement(thread, { unitId: draft.unitId, stay, filters: stay, context, proposed }, "");
    if (!presentation.ok || !thread.pendingDraftReplacement) return presentation;
    const pending = thread.pendingDraftReplacement;
    const result = this.#handleDraftReplacementAccept(thread, { ...event, surfaceId: pending.surfaceId, context: { draftId: thread.draftId, basedOn: pending.basedOn } });
    if (!result.ok || !thread.draftId) return result;
    // ADR 0106: explicit trip edits must survive the assistant's next cold restore.
    this.#recordAssistantStayFacts(thread, { checkIn: stay.checkIn, nights: proposed.nights, partySize: stay.partySize });
    return this.#handleDraftReview(thread, { ...event, context: { artifactId: requestDraftArtifactId(thread.draftId), draftId: thread.draftId } });
  }

  #handleDraftReview(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    if (
      !thread.draftId ||
      event.context?.artifactId !== requestDraftArtifactId(thread.draftId) ||
      event.context?.draftId !== thread.draftId
    ) {
      return {
        ok: false,
        code: "INVALID_CONTEXT",
        message: "That Request Draft is no longer valid.",
      };
    }
    if (
      !this.#environment.guestContactApp.get(this.#environment.guestPrincipal())
        ?.phoneNumber
    ) {
      // ADR-0085: collect a coordination contact only; Guest identity checks remain a check-in eligibility step.
      return this.#contactSurface(thread, "phone", {
        ...event.context,
        resumeAction: "review",
      });
    }
    const artifact = this.#draftArtifact(thread, "review");
    const surfaceId = `thread-${thread.threadId}:request:review:${thread.draftId}`;
    this.#supersede(thread, REQUEST_STAGE);
    thread.activeSurfaces.set(REQUEST_STAGE, surfaceId);
    this.#emitTransition(thread, "request_draft.review.opened", {
      aggregateType: "request_draft",
      aggregateId: thread.draftId,
      surfaceId,
    });
    return {
      ok: true,
      messages: ["Review the complete request terms."],
      surfaces: [
        {
          surfaceId,
          mode: "focused-surface",
          summary: "Request review",
          conventionalRoute: conventionalRequestDraftRoute(thread.draftId),
          textFallback: this.#draftFallback(artifact),
          a2uiMessages: requestDraftArtifactToA2UI({ artifact, surfaceId }),
        },
      ],
    };
  }

  #handleDraftSubmit(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    if (
      !thread.draftId ||
      event.context?.artifactId !== requestDraftArtifactId(thread.draftId) ||
      event.context?.draftId !== thread.draftId
    ) {
      return {
        ok: false,
        code: "STALE_SURFACE",
        message: "That Request review is no longer current.",
      };
    }
    const currentTerms = this.#draftArtifact(thread, "review");
    if (
      !thread.draftQuote ||
      thread.draftQuote.allInStayTotalKobo !==
        currentTerms.facts.allInStayTotalKobo ||
      thread.draftQuote.refundableSecurityDepositKobo !==
        currentTerms.facts.refundableSecurityDepositKobo ||
      thread.draftQuote.amountDueNowKobo !== currentTerms.facts.amountDueNowKobo
    ) {
      return {
        ok: false,
        code: "QUOTE_CHANGED",
        message:
          "The price or deposit changed before submission. Review the updated material terms and submit again.",
      };
    }
    try {
      this.#emitTransition(thread, "booking_request.submission.attempted", {
        aggregateType: "request_draft",
        aggregateId: thread.draftId,
        surfaceId: event.surfaceId,
      });
      let disclosed;
      try {
        disclosed = this.#environment.bookingRequestApp.disclose(
          thread.draftId,
          this.#environment.guestPrincipal(),
          this.#environment.config.autoDeliverRequests !== false,
        );
      } catch (error) {
        // ADR 0023 as amended 1 Nov 2026: refused at submission before any hold, with the server's sentence.
        if (error instanceof ContinuousOccupancyError) return { ok: false, code: "CONTINUOUS_OCCUPANCY_REFUSED", message: error.message };
        throw error;
      }
      thread.requestId = disclosed.requestId;
      this.#supersede(thread, REQUEST_STAGE);
      const surface = this.#requestSurface(thread, disclosed.requestId);
      thread.activeSurfaces.set(REQUEST_STAGE, surface.surfaceId);
      this.#emitTransition(thread, "booking_request.submitted", {
        aggregateType: "booking_request",
        aggregateId: disclosed.requestId,
        correlationId: thread.draftId,
        surfaceId: surface.surfaceId,
      });
      // ADR 0105: the staging demo accepts the submitted request through the operator command path, then the Guest sees the
      // Conditional Booking Offer the same way a confirmed request presents it (the refresh path issues or adopts it).
      if (this.#environment.config.demoRequestAcceptor?.delaySeconds === 0) {
        this.#environment.acceptDisclosedRequest(disclosed.requestId);
        const offered = this.#refreshWorkflow(thread);
        if (offered !== null) return offered;
      }
      // Issue 07: the Operator is named where known; the surface carries the reservation status.
      return {
        ok: true,
        messages: [
          `Next, ${guestOperatorName(currentTerms.facts.operatorName)} will confirm availability before payment is due.`,
        ],
        receipts: [GUEST_RECEIPTS.requestSent],
        surfaces: [surface],
      };
    } catch (error) {
      // Issue 60 (ADR 0075): the domain error text is read only for the local phone routing decision and never reaches the guest.
      const detail = error instanceof Error ? error.message : "";
      if (/phone number is required/i.test(detail))
        return this.#contactSurface(thread, "phone", event.context ?? {});
      this.#emitTransition(thread, "booking_request.delivery_failed", {
        aggregateType: "request_draft",
        aggregateId: thread.draftId,
        reasonCode: "REQUEST_DELIVERY_FAILED",
      });
      return { ok: false, code: "REQUEST_NOT_SUBMITTED", message: "The Booking Request could not be submitted. Please try again." };
    }
  }

  /**
   * A contact-details surface. `surfaceIdOverride` is used only by a cold restore, which re-renders the open surface under the id
   * the guest holds (ADR 0106); the surface stays active and nothing is superseded. Resume ids are recorded for that restore.
   */
  #contactSurface(
    thread: GuestThreadState,
    kind: "phone" | "email",
    resumeContext: JsonObject,
    input: { readonly value?: string; readonly error?: string } = {},
    surfaceIdOverride?: string,
  ): GuestTurnResult {
    const stage = kind === "phone" ? REQUEST_STAGE : PAYMENT_STAGE;
    const surfaceId = surfaceIdOverride ?? `thread-${thread.threadId}:contact:${kind}:${crypto.randomUUID()}`;
    if (thread.activeSurfaces.get(stage) !== surfaceId) {
      this.#supersede(thread, stage);
      thread.activeSurfaces.set(stage, surfaceId);
    }
    thread.activeContact = { surfaceId, kind, resumeContext: plainResumeIds(resumeContext) };
    const contact = this.#environment.guestContactApp.get(
      this.#environment.guestPrincipal(),
    );
    const baseLabel = kind === "phone" ? "Phone number" : "Email address";
    const saveLabel =
      kind === "phone" ? "Save phone number" : "Save email address";
    const eventName =
      kind === "phone" ? GUEST_PHONE_SUBMIT_EVENT : GUEST_EMAIL_SUBMIT_EVENT;
    const components: A2UIComponent[] = [
      {
        id: "root",
        component: "Column",
        children: [
          "contact-title",
          "contact-help",
          "contact-value",
          ...(input.error ? ["contact-error"] : []),
          "contact-save",
        ],
      },
      {
        id: "contact-title",
        component: "Text",
        text: baseLabel,
        variant: "h2",
      },
      {
        id: "contact-help",
        component: "Text",
        text:
          kind === "phone"
            ? GUEST_PHONE_COPY.help
            : "Required to start hosted card checkout and send a payment receipt. This email is not your account identity.",
      },
      {
        id: "contact-value",
        component: "TextField",
        label: baseLabel,
        value: { path: "/contactValue" },
        accessibility: { label: baseLabel },
      },
      ...(input.error
        ? [
            {
              id: "contact-error",
              component: "Text" as const,
              text: input.error,
            },
          ]
        : []),
      {
        id: "contact-save",
        component: "Button",
        child: "contact-save-label",
        variant: "primary",
        action: {
          event: {
            name: eventName,
            context: {
              ...resumeContext,
              contactValue: { path: "/contactValue" },
              expectedRevision: contact?.revision ?? 0,
            },
          },
        },
        accessibility: { label: saveLabel },
      },
      { id: "contact-save-label", component: "Text", text: saveLabel },
    ];
    const currentValue =
      input.value ??
      (kind === "phone" ? contact?.phoneNumber : contact?.contactEmail) ??
      "";
    const prompt = input.error
      ? undefined
      : kind === "phone"
        ? "Add a phone number to send your Booking Request."
        : "Add an email address to continue to payment.";
    return {
      ok: true,
      messages: prompt ? [prompt] : [],
      surfaces: [
        {
          surfaceId,
          kind: "contact",
          contactPurpose: kind,
          mode: "focused-surface",
          summary: baseLabel,
          conventionalRoute: `/guest/contact?kind=${kind}${kind === "phone" && thread.draftId ? `&returnTo=${encodeURIComponent(conventionalRequestDraftRoute(thread.draftId))}` : ""}`,
          conventionalRouteLabel:
            kind === "phone" ? "Edit phone number" : "Edit email address",
          textFallback: `${baseLabel} is required. ${kind === "phone" ? "Use a Nigerian mobile number, for example +234 801 234 5678." : "It is used for checkout and your receipt."} Open Contact details to save it.`,
          // Weaver catalogues issue 02: producer-built envelopes; the data model is set before the components that bind it.
          a2uiMessages: [
            A2UI_PRODUCER.createSurface({ surfaceId, catalogId: A2UI_V091_BASIC_CATALOG_ID }),
            A2UI_PRODUCER.updateDataModel({ surfaceId, path: "/contactValue", value: currentValue }),
            A2UI_PRODUCER.updateComponents({ surfaceId, components }),
          ],
        },
      ],
    };
  }

  #handlePhoneSubmit(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const value = event.context?.contactValue;
    if (typeof value !== "string")
      return {
        ok: false,
        code: "INVALID_INPUT",
        message: "Phone number is required.",
      };
    try {
      this.#environment.guestContactApp.submitPhone(
        {
          phoneNumber: value,
          expectedRevision: Number(event.context?.expectedRevision ?? 0),
        },
        this.#environment.guestPrincipal(),
      );
    } catch (error) {
      const {
        contactValue: _contactValue,
        expectedRevision: _expectedRevision,
        ...resumeContext
      } = event.context ?? {};
      return this.#contactSurface(thread, "phone", resumeContext, {
        value,
        error:
          value.trim() === ""
            ? "Enter a Nigerian phone number, for example +234 801 234 5678."
            : error instanceof Error && /phone|Nigerian/i.test(error.message)
              ? GUEST_PHONE_COPY.invalid
              : error instanceof Error ? error.message : "Phone number could not be saved.",
      });
    }
    const {
      contactValue: _contactValue,
      expectedRevision: _expectedRevision,
      resumeAction,
      ...resumeContext
    } = event.context ?? {};
    // A phone prompt raised by the payment start resumes the payment, not the booking draft.
    if (resumeAction === "payment")
      return this.#handleCardCheckout(thread, {
        ...event,
        name: CARD_PAYMENT_INITIALIZE_CHECKOUT_EVENT,
        context: resumeContext,
      });
    return resumeAction === "review"
      ? this.#handleDraftReview(thread, {
          ...event,
          name: REQUEST_DRAFT_REVIEW_EVENT,
          context: resumeContext,
        })
      : this.#handleDraftSubmit(thread, { ...event, context: resumeContext });
  }

  #handleEmailSubmit(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const value = event.context?.contactValue;
    if (typeof value !== "string")
      return {
        ok: false,
        code: "INVALID_INPUT",
        message: "Email address is required.",
      };
    try {
      this.#environment.guestContactApp.submitEmail(
        {
          contactEmail: value,
          expectedRevision: Number(event.context?.expectedRevision ?? 0),
        },
        this.#environment.guestPrincipal(),
      );
    } catch (error) {
      const {
        contactValue: _contactValue,
        expectedRevision: _expectedRevision,
        ...resumeContext
      } = event.context ?? {};
      return this.#contactSurface(thread, "email", resumeContext, {
        value,
        error:
          error instanceof GuestContactOwnedByAccountError
            ? GUEST_ACCOUNT_COPY.errors.emailOwnedByAccount
            : error instanceof Error
              ? error.message
              : "Email address could not be saved.",
      });
    }
    // Resume the server-issued payment action after the contact application
    // commits the email. The browser-provided contact value is not a payment
    // command and cannot alter the authoritative amount or currency.
    const {
      contactValue: _contactValue,
      expectedRevision: _expectedRevision,
      ...paymentContext
    } = event.context ?? {};
    return this.#handleCardCheckout(thread, {
      ...event,
      name: CARD_PAYMENT_INITIALIZE_CHECKOUT_EVENT,
      context: paymentContext,
    });
  }

  #handlePaymentEditEmail(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    const context = event.context ?? {};
    if (!thread.offerId || context.offerId !== thread.offerId) {
      return {
        ok: false,
        code: "OFFER_MISMATCH",
        message: "The action does not match the offer.",
      };
    }
    let artifact;
    try {
      artifact = this.#environment.cardPaymentApp.getArtifact(
        thread.offerId,
        this.#environment.guestPrincipal(),
      );
    } catch {
      return {
        ok: false,
        code: "ACTION_NOT_AUTHORIZED",
        message: "The payment action is no longer available.",
      };
    }
    if (context.artifactId !== artifact.id) {
      return {
        ok: false,
        code: "ARTIFACT_MISMATCH",
        message: "The action does not match the payment artifact.",
      };
    }
    if (!artifact.actions.some((action) => action.type === "initialize_checkout")) {
      return {
        ok: false,
        code: "ACTION_NOT_AUTHORIZED",
        message: "The payment action is no longer available.",
      };
    }
    return this.#contactSurface(thread, "email", context);
  }

  #requestSurface(
    thread: GuestThreadState,
    requestId: string,
  ): GuestSurfacePayload {
    const baseArtifact = this.#environment.bookingRequestApp.getArtifact(
      requestId,
      this.#environment.guestPrincipal(),
    );
    const unit = this.#environment.unitRepository.findById(
      baseArtifact.facts.unitId,
    );
    const artifact = unit
      ? {
          ...baseArtifact,
          facts: { ...baseArtifact.facts, unitTitle: unit.title },
        }
      : baseArtifact;
    const status = guestRequestStatus(
      artifact.facts.status,
      artifact.facts.delivered,
    );
    const surfaceId = `thread-${thread.threadId}:request:${requestId}`;
    return {
      surfaceId,
      kind: "booking",
      mode: "focused-surface",
      summary: status.label,
      conventionalRoute: conventionalBookingRequestRoute(requestId),
      textFallback: `${status.label}. ${artifact.facts.unitTitle ?? `Your selected ${GUEST_GLOSSARY.unit}`}. Stay: ${formatStayDates(artifact.facts.checkIn, artifact.facts.checkOut)} (${artifact.facts.nights} nights). ${artifact.facts.quote ? `${GUEST_GLOSSARY.allInStayTotal}: ${formatNgnKobo(artifact.facts.quote.allInStayTotalKobo)}. ${artifact.facts.quote.refundableSecurityDepositKobo > 0 ? `${GUEST_GLOSSARY.refundableSecurityDeposit} (separate): ${formatNgnKobo(artifact.facts.quote.refundableSecurityDepositKobo)}. ` : ""}${GUEST_FACT_LABELS.ifRequestAccepted}. ${GUEST_FACT_LABELS.amountDueNow}: ${formatNgnKobo(artifact.facts.quote.totalAmountDueNowKobo)}. ` : ""}${artifact.facts.status === "disclosed" && artifact.facts.delivered ? `Operator response deadline: ${formatWAT(artifact.facts.operatorResponseDeadlineAt)}.` : ""} ${status.detail}`,
      a2uiMessages: bookingRequestArtifactToA2UI({ artifact, surfaceId }),
    };
  }

  #contractArtifact(contractId: string): BookingContractArtifact {
    return projectContractArtifact(this.#environment, contractId);
  }

  #confirmedBookingFallback(artifact: BookingContractArtifact): string {
    const access =
      artifact.facts.accessAvailability === "available"
        ? "Access details are in secure booking details."
        : "Check-in details will be shared when they are ready. A confirmed booking does not itself grant physical access.";
    const depositCollected =
      artifact.facts.securityDeposit?.status === "held" &&
      (artifact.facts.refundableSecurityDepositKobo ?? 0) > 0;
    return `Booking confirmed for ${artifact.facts.unitTitle ?? "your stay"}. ${formatStayDates(artifact.facts.checkIn, artifact.facts.checkOut)} · ${artifact.facts.nights} ${artifact.facts.nights === 1 ? "night" : "nights"}; ${artifact.facts.occupants.length} ${artifact.facts.occupants.length === 1 ? "guest" : "guests"}. ${artifact.facts.amountPaidKobo ? `${GUEST_FACT_LABELS.amountPaid}: ${formatNgnKobo(artifact.facts.amountPaidKobo)}. ` : ""}${depositCollected ? `${GUEST_GLOSSARY.refundableSecurityDeposit} collected: ${formatNgnKobo(artifact.facts.refundableSecurityDepositKobo!)}. ` : ""}${access} Your booking reference and full contract are in booking details.`;
  }

  #offerFallback(artifact: ConditionalOfferArtifact): string {
    const status =
      artifact.facts.status === "issued"
        ? "Offer available · Operator confirmed availability"
        : artifact.facts.status === "accepted"
          ? "Offer accepted · Payment required"
          : artifact.facts.status === "expired"
            ? "Offer expired"
            : artifact.facts.status === "stale"
              ? "Offer no longer current"
              : "Offer withdrawn";
    return `${status}. ${artifact.facts.unitTitle}. ${formatStayDates(artifact.facts.checkIn, artifact.facts.checkOut)} · ${artifact.facts.nights} ${artifact.facts.nights === 1 ? "night" : "nights"}. ${GUEST_GLOSSARY.allInStayTotal}: ${formatNgnKobo(artifact.facts.allInStayTotalKobo)}. ${artifact.facts.refundableSecurityDepositKobo > 0 ? `${GUEST_GLOSSARY.refundableSecurityDeposit} (separate): ${formatNgnKobo(artifact.facts.refundableSecurityDepositKobo)}. ` : ""}${GUEST_FACT_LABELS.amountDueNow}: ${formatNgnKobo(artifact.facts.totalAmountDueNowKobo)}. ${formatBookingDeadline(artifact.facts.paymentWindowExpiresAt)}. ${guestReservationStatus(artifact.facts.status === "issued" ? "offer-issued" : artifact.facts.status === "accepted" ? "offer-accepted" : "offer-closed")}`;
  }

  #confirmedBookingSurface(
    thread: GuestThreadState,
  ): GuestSurfacePayload | null {
    if (!thread.offerId) return null;
    const snapshot =
      this.#environment.interactionStore.findBookingSnapshotByOfferId(
        thread.offerId,
      );
    if (!snapshot) return null;
    try {
      const contract = JSON.parse(snapshot.contractJson) as {
        readonly contractId: string;
      };
      const bookingSurfaceId = `thread-${thread.threadId}:booking:${contract.contractId}`;
      const contractArtifact = this.#contractArtifact(contract.contractId);
      this.#supersede(thread, PAYMENT_STAGE);
      thread.activeSurfaces.set(BOOKING_STAGE, bookingSurfaceId);
      return {
        surfaceId: bookingSurfaceId,
        kind: "booking",
        mode: "focused-surface",
        summary: "Reservation confirmed",
        conventionalRoute: conventionalBookingContractRoute(
          contract.contractId,
        ),
        textFallback: this.#confirmedBookingFallback(contractArtifact),
        a2uiMessages: bookingContractArtifactToA2UI({
          artifact: contractArtifact,
          surfaceId: bookingSurfaceId,
        }),
      };
    } catch {
      return null;
    }
  }

  #refreshWorkflow(thread: GuestThreadState): GuestTurnResult | null {
    // ADR 0105: a demo delay is honoured lazily, here, once the delay has elapsed on the injected clock.
    if (thread.requestId && !thread.offerId) this.#environment.acceptDueDemoRequest(thread.requestId);
    const confirmedSurface = this.#confirmedBookingSurface(thread);
    if (confirmedSurface)
      return { ok: true, messages: [], surfaces: [confirmedSurface] };
    if (thread.offerId && thread.activeSurfaces.has(OFFER_STAGE)) {
      const offer = this.#environment.conditionalOfferApp.getArtifact(
        thread.offerId,
        this.#environment.guestPrincipal(),
      );
      if (offer.facts.status === "expired") {
        const surfaceId = `thread-${thread.threadId}:offer:${thread.offerId}`;
        thread.activeSurfaces.set(OFFER_STAGE, surfaceId);
        this.#emitTransition(thread, "conditional_booking_offer.expired", {
          aggregateType: "conditional_booking_offer",
          aggregateId: thread.offerId,
          reasonCode: "OFFER_EXPIRED",
          surfaceId,
        });
        return {
          ok: true,
          messages: [
            "The Conditional Booking Offer expired. Payment authority has been removed.",
          ],
          surfaces: [
            {
              surfaceId,
              mode: "focused-surface",
              summary: "Conditional Booking Offer expired",
              status: "expired",
              conventionalRoute: conventionalConditionalOfferRoute(
                thread.offerId,
              ),
              textFallback: this.#offerFallback(offer),
              a2uiMessages: conditionalOfferArtifactToA2UI({
                artifact: offer,
                surfaceId,
              }),
            },
          ],
        };
      }
    }
    if (thread.offerId && thread.activeSurfaces.has(PAYMENT_STAGE)) {
      const snapshot =
        this.#environment.interactionStore.findBookingSnapshotByOfferId(
          thread.offerId,
        );
      if (snapshot) {
        try {
          const contract = JSON.parse(snapshot.contractJson) as {
            readonly contractId: string;
          };
          const bookingSurfaceId = `thread-${thread.threadId}:booking:${contract.contractId}`;
          const contractArtifact = this.#contractArtifact(contract.contractId);
          this.#supersede(thread, PAYMENT_STAGE);
          thread.activeSurfaces.set(BOOKING_STAGE, bookingSurfaceId);
          return {
            ok: true,
            messages: [],
            surfaces: [
              {
                surfaceId: bookingSurfaceId,
                mode: "focused-surface",
                summary: "Reservation confirmed",
                conventionalRoute: conventionalBookingContractRoute(
                  contract.contractId,
                ),
                textFallback: this.#confirmedBookingFallback(contractArtifact),
                a2uiMessages: bookingContractArtifactToA2UI({
                  artifact: contractArtifact,
                  surfaceId: bookingSurfaceId,
                }),
              },
            ],
          };
        } catch {
          // Keep the payment surface until the durable Contract can be read.
        }
      }
      const payment = this.#environment.cardPaymentApp.getArtifact(
        thread.offerId,
        this.#environment.guestPrincipal(),
      );
      if (payment.facts.status === "expired") {
        const surfaceId = `thread-${thread.threadId}:payment:expired:${thread.offerId}`;
        this.#supersede(thread, PAYMENT_STAGE);
        thread.activeSurfaces.set(PAYMENT_STAGE, surfaceId);
        this.#emitTransition(thread, "payment.expired", {
          aggregateType: "payment_window",
          aggregateId: thread.offerId,
          reasonCode: "PAYMENT_EXPIRED",
          surfaceId,
        });
        return {
          ok: true,
          messages: [
            "The Payment Window expired. Payment authority has been removed; no Reservation exists.",
          ],
          surfaces: [
            {
              ...this.#paymentSurface(
                thread,
                payment,
                "Payment Window expired",
                surfaceId,
              ),
              status: "expired",
              textFallback: `Payment window expired. Total to complete booking: ${formatNgnKobo(payment.facts.amountDueNowKobo)}. No Reservation exists.`,
            },
          ],
        };
      }
    }
    if (!thread.requestId || thread.offerId) return null;
    const artifact = this.#environment.bookingRequestApp.getArtifact(
      thread.requestId,
      this.#environment.guestPrincipal(),
    );
    if (artifact.facts.status === "confirmed") {
      // ADR-0079: never issue a second Conditional Booking Offer for a request
      // that already has one. The refresh path adopts an existing durable
      // offer instead of repeating the issuance command.
      const durableOffer =
        this.#environment.interactionStore.findConditionalOfferByRequestId(
          thread.requestId,
        );
      let offerId = durableOffer?.offerId ?? null;
      if (offerId === null) {
        try {
          const offer = this.#environment.conditionalOfferApp.issue(
            thread.requestId,
            this.#environment.representativePrincipal(),
          );
          offerId = offer.offerId;
        } catch {
          offerId = null;
        }
      }
      if (offerId === null)
        return {
          ok: true,
          messages: [
            "The Operator confirmed availability, but the Conditional Booking Offer could not be prepared.",
          ],
          surfaces: [this.#requestSurface(thread, thread.requestId)],
        };
      thread.offerId = offerId;
      this.#supersede(thread, REQUEST_STAGE);
      const surfaceId = `thread-${thread.threadId}:offer:${offerId}`;
      thread.activeSurfaces.set(OFFER_STAGE, surfaceId);
      const offerArtifact = this.#environment.conditionalOfferApp.getArtifact(
        offerId,
        this.#environment.guestPrincipal(),
      );
      this.#emitTransition(thread, "booking_request.confirmed", {
        aggregateType: "booking_request",
        aggregateId: thread.requestId,
        nextState: "confirmed",
        correlationId: offerId,
      });
      this.#emitTransition(thread, "conditional_booking_offer.shown", {
        aggregateType: "conditional_booking_offer",
        aggregateId: offerId,
        correlationId: thread.requestId,
        surfaceId,
      });
      return {
        ok: true,
        messages: [
          "Operator confirmed availability. Review the Conditional Booking Offer; payment is still required.",
        ],
        surfaces: [
          {
            surfaceId,
            mode: "focused-surface",
            summary: "Conditional Booking Offer",
            conventionalRoute: conventionalConditionalOfferRoute(offerId),
            textFallback: this.#offerFallback(offerArtifact),
            a2uiMessages: conditionalOfferArtifactToA2UI({
              artifact: offerArtifact,
              surfaceId,
            }),
          },
        ],
      };
    }
    if (
      ["declined", "expired", "delivery_failed"].includes(artifact.facts.status)
    ) {
      this.#supersede(thread, REQUEST_STAGE);
      const type =
        artifact.facts.status === "declined"
          ? "booking_request.declined"
          : artifact.facts.status === "expired"
            ? "booking_request.timed_out"
            : "booking_request.delivery_failed";
      this.#emitTransition(thread, type, {
        aggregateType: "booking_request",
        aggregateId: thread.requestId,
        reasonCode:
          artifact.facts.status === "declined"
            ? "OPERATOR_DECLINED"
            : artifact.facts.status === "expired"
              ? "OPERATOR_TIMEOUT"
              : "REQUEST_DELIVERY_FAILED",
      });
      return {
        ok: true,
        messages: [
          artifact.facts.status === "declined"
            ? "The Operator declined the request. No payment was taken."
            : artifact.facts.status === "expired"
              ? "The Booking Request expired before the Operator responded."
              : "The Booking Request could not be delivered.",
        ],
        surfaces: [
          {
            ...this.#requestSurface(thread, thread.requestId),
            mode: "inline-surface",
            summary: "Request outcome",
            status: "active",
          },
        ],
      };
    }
    return {
      ok: true,
      messages: [],
      surfaces: [this.#requestSurface(thread, thread.requestId)],
    };
  }

  #handleOfferAccept(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    if (!thread.offerId) {
      return {
        ok: false,
        code: "INVALID_ARTIFACT",
        message: "No offer is active for this conversation.",
      };
    }
    this.#emitTransition(
      thread,
      "conditional_booking_offer.acceptance_attempted",
      {
        aggregateType: "conditional_booking_offer",
        aggregateId: thread.offerId,
        surfaceId: event.surfaceId,
      },
    );
    const resolved = resolveConditionalOfferServerEvent({
      event: this.#handoff(event),
      application: this.#environment.conditionalOfferApp,
      principal: this.#environment.guestPrincipal(),
    });
    if (!resolved.ok) {
      this.#emitTransition(
        thread,
        "conditional_booking_offer.stale_action_rejected",
        {
          aggregateType: "conditional_booking_offer",
          aggregateId: thread.offerId,
          reasonCode: "STALE_ACTION",
          surfaceId: event.surfaceId,
        },
      );
      return { ok: false, code: resolved.code, message: resolved.message };
    }

    const offerId = thread.offerId;
    const paymentSurfaceId = `thread-${thread.threadId}:payment:ready:${offerId}`;
    this.#supersede(thread, OFFER_STAGE);
    thread.activeSurfaces.set(PAYMENT_STAGE, paymentSurfaceId);
    this.#emitTransition(thread, "conditional_booking_offer.accepted", {
      aggregateType: "conditional_booking_offer",
      aggregateId: offerId,
      nextState: "accepted",
      surfaceId: paymentSurfaceId,
    });

    const paymentArtifact = this.#environment.cardPaymentApp.getArtifact(
      offerId,
      this.#environment.guestPrincipal(),
    );
    return {
      ok: true,
      messages: [GUEST_PAYMENT_COPY.accepted],
      receipts: [GUEST_RECEIPTS.offerAccepted],
      surfaces: [
        this.#paymentSurface(
          thread,
          paymentArtifact,
          "Payment required",
          paymentSurfaceId,
        ),
      ],
    };
  }

  #handleCardCheckout(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    if (!thread.offerId) {
      return {
        ok: false,
        code: "INVALID_ARTIFACT",
        message: "No payment is active for this conversation.",
      };
    }
    const environment = this.#environment;
    // The contact application owns email validation and persistence. Present
    // its generated input surface before resolving the payment command so the
    // payment resolver never has to infer a missing contact from a swallowed
    // application error. The phone is checked first, as #paymentContactPrompt
    // does on the hosted path (the domain requires a phone before payment).
    const contact = environment.guestContactApp.get(environment.guestPrincipal());
    if (!contact?.phoneNumber) {
      return this.#contactSurface(thread, "phone", {
        ...(event.context ?? {}),
        resumeAction: "payment",
      });
    }
    if (!contact.contactEmail) {
      return this.#contactSurface(thread, "email", event.context ?? {});
    }
    const resolved = resolveCardPaymentServerEvent({
      event: this.#handoff(event),
      application: environment.cardPaymentApp,
      principal: environment.guestPrincipal(),
    });
    if (!resolved.ok) {
      if (/email address is required/i.test(resolved.message))
        return this.#contactSurface(thread, "email", event.context ?? {});
      return { ok: false, code: resolved.code, message: resolved.message };
    }

    const session = environment.cardPaymentApp.getCheckoutSession(
      thread.offerId,
    );
    if (!session) {
      return {
        ok: false,
        code: "INVALID_ARTIFACT",
        message: "No checkout session is active.",
      };
    }
    const artifact = environment.cardPaymentApp.getArtifact(
      thread.offerId,
      environment.guestPrincipal(),
    );
    return this.#cardCheckoutHandoff(thread, artifact, session.checkoutId);
  }

  /**
   * Issue 65 (ADR 0087, 0046, 0077): the one card-checkout handoff. Both the email-just-saved path (#handleCardCheckout) and the
   * direct initialize-checkout path (#handlePaystackCardCheckout) build it here, so the route, label, message and text cannot
   * drift apart. The continue control is the server route /continue, which initializes or reuses the Live Payment Attempt; no
   * Paystack URL is placed in the result. The standalone page (conventionalCardPaymentRoute) is not used here (ADR 0080).
   */
  #cardCheckoutHandoff(
    thread: GuestThreadState,
    artifact: CardPaymentArtifact,
    checkoutId: string,
  ): GuestTurnSuccess {
    const offerId = thread.offerId!;
    const surfaceId = `thread-${thread.threadId}:payment:checkout:${checkoutId}`;
    this.#supersede(thread, PAYMENT_STAGE);
    thread.activeSurfaces.set(PAYMENT_STAGE, surfaceId);
    this.#emitTransition(thread, "payment.handoff.opened", {
      aggregateType: "payment",
      aggregateId: offerId,
      surfaceId,
    });
    this.#emitTransition(thread, "payment.attempt.initialized", {
      aggregateType: "payment_attempt",
      aggregateId: checkoutId,
      correlationId: offerId,
    });
    const checkoutAmount =
      artifact.facts.currentComponentAmountKobo ??
      (artifact.facts.currentComponent === "security_deposit"
        ? artifact.facts.refundableSecurityDepositKobo
        : artifact.facts.allInStayTotalKobo) ??
      artifact.facts.amountDueNowKobo;
    const checkoutPurpose =
      artifact.facts.currentComponent === "security_deposit"
        ? GUEST_GLOSSARY.refundableSecurityDeposit
        : "stay payment";
    return {
      ok: true,
      messages: [CARD_CHECKOUT_READY_MESSAGE],
      surfaces: [
        {
          surfaceId,
          mode: "focused-surface",
          summary: "Payment handoff",
          conventionalRoute: `/payments/offers/${encodeURIComponent(offerId)}/continue`,
          conventionalRouteLabel: `Continue to ${checkoutPurpose} · ${formatNgnKobo(checkoutAmount)}`,
          textFallback: `You will leave Xenia temporarily for hosted card checkout. ${artifact.facts.allInStayTotalKobo === undefined ? "" : `${GUEST_GLOSSARY.allInStayTotal}: ${formatNgnKobo(artifact.facts.allInStayTotalKobo)}. `}${artifact.facts.refundableSecurityDepositKobo ? `${GUEST_GLOSSARY.refundableSecurityDeposit} (separate): ${formatNgnKobo(artifact.facts.refundableSecurityDepositKobo)}. ` : ""}Next payment: ${formatNgnKobo(checkoutAmount)}. ${formatWAT(artifact.facts.paymentWindowExpiresAt)}. Payment has not succeeded and the booking is not confirmed. Your booking details will be retained when you return.`,
          a2uiMessages: cardPaymentArtifactToA2UI({ artifact, surfaceId }),
        },
      ],
    };
  }

  #handlePaymentReturn(
    thread: GuestThreadState,
    event: GuestEventPayload,
  ): GuestTurnResult {
    if (
      !thread.offerId ||
      event.context?.artifactId !== `card-payment:${thread.offerId}` ||
      event.context?.offerId !== thread.offerId
    )
      return {
        ok: false,
        code: "STALE_SURFACE",
        message: "That payment handoff is no longer current.",
      };
    const environment = this.#environment;
    const current = environment.cardPaymentApp.getArtifact(
      thread.offerId,
      environment.guestPrincipal(),
    );
    if (
      current.facts.status !== "checkout_initiated" ||
      event.context?.projectionVersion !== current.projectionVersion
    )
      return {
        ok: false,
        code: "STALE_SURFACE",
        message: "That payment handoff is no longer current.",
      };
    const session = environment.cardPaymentApp.getCheckoutSession(
      thread.offerId,
    );
    if (!session)
      return {
        ok: false,
        code: "INVALID_ARTIFACT",
        message: "No active payment attempt was found.",
      };
    this.#emitTransition(thread, "payment.return.received", {
      aggregateType: "payment",
      aggregateId: thread.offerId,
      surfaceId: event.surfaceId,
    });
    try {
      const outcome = environment.cardPaymentApp.verifyAndConfirm(
        session.pspReference,
        environment.systemPrincipal(),
      );
      if (outcome.outcome === "deposit_required") {
        const artifact = environment.cardPaymentApp.getArtifact(
          thread.offerId,
          environment.guestPrincipal(),
        );
        const surfaceId = `thread-${thread.threadId}:payment:deposit-ready:${thread.offerId}`;
        this.#supersede(thread, PAYMENT_STAGE);
        thread.activeSurfaces.set(PAYMENT_STAGE, surfaceId);
        this.#emitTransition(thread, "payment.verified", {
          aggregateType: "payment",
          aggregateId: thread.offerId,
          nextState: "deposit_required",
          surfaceId,
        });
        return {
          ok: true,
          messages: [
            `Payment verified for the stay. A separate ${GUEST_GLOSSARY.refundableSecurityDeposit} payment is required before a Reservation can exist.`,
          ],
          surfaces: [
            this.#paymentSurface(
              thread,
              artifact,
              `${GUEST_GLOSSARY.refundableSecurityDeposit} payment required`,
              surfaceId,
            ),
          ],
        };
      }
      const contractArtifact = this.#contractArtifact(
        outcome.bookingContract.contractId,
      );
      const bookingSurfaceId = `thread-${thread.threadId}:booking:${outcome.bookingContract.contractId}`;
      this.#supersede(thread, PAYMENT_STAGE);
      thread.activeSurfaces.set(BOOKING_STAGE, bookingSurfaceId);
      this.#emitTransition(thread, "payment.verified", {
        aggregateType: "payment",
        aggregateId: thread.offerId,
        nextState: "verified",
        surfaceId: bookingSurfaceId,
      });
      this.#emitTransition(thread, "reservation.confirmed", {
        aggregateType: "reservation",
        aggregateId: outcome.reservation.reservationId,
        correlationId: thread.offerId,
        nextState: "confirmed",
      });
      return {
        ok: true,
        messages: [],
        receipts: [GUEST_RECEIPTS.paymentVerified],
        surfaces: [
          {
            surfaceId: bookingSurfaceId,
            mode: "focused-surface",
            summary: "Reservation confirmed",
            conventionalRoute: conventionalBookingContractRoute(
              outcome.bookingContract.contractId,
            ),
            textFallback: this.#confirmedBookingFallback(contractArtifact),
            a2uiMessages: bookingContractArtifactToA2UI({
              artifact: contractArtifact,
              surfaceId: bookingSurfaceId,
            }),
          },
        ],
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Payment verification did not complete.";
      const artifact = environment.cardPaymentApp.getArtifact(
        thread.offerId,
        environment.guestPrincipal(),
      );
      const surfaceId = `thread-${thread.threadId}:payment:result:${Date.now()}`;
      this.#supersede(thread, PAYMENT_STAGE);
      thread.activeSurfaces.set(PAYMENT_STAGE, surfaceId);
      if (/processing|grace/i.test(message)) {
        this.#emitTransition(thread, "payment.processing", {
          aggregateType: "payment",
          aggregateId: thread.offerId,
          reasonCode: "PAYMENT_PROCESSING",
          surfaceId,
        });
        return {
          ok: true,
          messages: [
            "Payment is still processing. It has not succeeded and no Reservation exists yet.",
          ],
          surfaces: [
            this.#paymentSurface(
              thread,
              artifact,
              "Payment processing",
              surfaceId,
            ),
          ],
        };
      }
      if (/late|expired|deadline/i.test(message))
        this.#emitTransition(thread, "payment.late_payment.detected", {
          aggregateType: "payment",
          aggregateId: thread.offerId,
          reasonCode: /expired|deadline/i.test(message)
            ? "PAYMENT_EXPIRED"
            : "LATE_PAYMENT",
          surfaceId,
        });
      else
        this.#emitTransition(thread, "payment.failed", {
          aggregateType: "payment",
          aggregateId: thread.offerId,
          reasonCode: "PAYMENT_FAILED",
          surfaceId,
        });
      return {
        ok: true,
        messages: [
          `Payment was not verified. No Reservation was created. ${message}`,
        ],
        surfaces: [
          this.#paymentSurface(
            thread,
            artifact,
            "Payment verification result",
            surfaceId,
          ),
        ],
      };
    }
  }

  #paymentSurface(
    thread: GuestThreadState,
    artifact: ReturnType<CardPaymentApplication["getArtifact"]>,
    summary: string,
    surfaceId: string,
  ): GuestSurfacePayload {
    const processing =
      artifact.facts.journeyStage === "stay_payment_processing" ||
      artifact.facts.journeyStage === "deposit_payment_processing";
    const status = guestPaymentStatus(artifact.facts.status, processing);
    const currentAmount =
      artifact.facts.currentComponentAmountKobo ??
      (artifact.facts.status === "ready"
        ? artifact.facts.allInStayTotalKobo
        : undefined);
    const routeLabel = processing
      ? "Return to payment status"
      : artifact.facts.status === "ready"
        ? "Open payment details"
        : artifact.facts.status === "checkout_initiated"
          ? `Continue to ${artifact.facts.currentComponent === "security_deposit" ? GUEST_GLOSSARY.refundableSecurityDeposit : "stay payment"} · ${formatNgnKobo(currentAmount ?? artifact.facts.amountDueNowKobo)}`
          : artifact.facts.status === "deposit_required"
            ? `Continue to ${GUEST_GLOSSARY.refundableSecurityDeposit} · ${formatNgnKobo(currentAmount ?? artifact.facts.refundableSecurityDepositKobo ?? artifact.facts.amountDueNowKobo)}`
            : "View payment status";
    return {
      surfaceId,
      kind: "payment",
      mode: "focused-surface",
      summary,
      conventionalRoute: conventionalCardPaymentRoute(thread.offerId!),
      conventionalRouteLabel: routeLabel,
      textFallback: `${status.label}. ${artifact.facts.unit}, ${formatStayDates(artifact.facts.checkIn, artifact.facts.checkOut)}. ${artifact.facts.allInStayTotalKobo === undefined ? "" : `${GUEST_GLOSSARY.allInStayTotal}: ${formatNgnKobo(artifact.facts.allInStayTotalKobo)}. `}${artifact.facts.refundableSecurityDepositKobo ? `${GUEST_GLOSSARY.refundableSecurityDeposit} (separate): ${formatNgnKobo(artifact.facts.refundableSecurityDepositKobo)}. ` : ""}${artifact.facts.status === "ready" || artifact.facts.status === "deposit_required" ? `${GUEST_FACT_LABELS.amountDueNow}: ${formatNgnKobo(artifact.facts.amountDueNowKobo)}. ` : ""}${currentAmount === undefined ? "" : `Current payment: ${formatNgnKobo(currentAmount)}. `}${formatWAT(artifact.facts.paymentWindowExpiresAt)}. ${status.detail}`,
      a2uiMessages: cardPaymentArtifactToA2UI({ artifact, surfaceId }),
    };
  }

  #partySizeFor(thread: GuestThreadState): number {
    const filters = thread.discoveryArtifact?.facts.filters;
    return typeof filters?.partySize === "number" &&
      Number.isInteger(filters.partySize) &&
      filters.partySize >= 1
      ? filters.partySize
      : 1;
  }

  #stayDatesFor(thread: GuestThreadState): {
    readonly checkIn: string;
    readonly checkOut: string;
  } {
    const filters = thread.discoveryArtifact?.facts.filters;
    if (
      typeof filters?.checkIn !== "string" ||
      typeof filters.checkOut !== "string"
    ) {
      throw new Error("Discovery dates are required for the booking journey");
    }
    return { checkIn: filters.checkIn, checkOut: filters.checkOut };
  }
}

interface GuestEventPayload {
  readonly name: string;
  readonly surfaceId: string;
  readonly sourceComponentId: string;
  readonly timestamp: string;
  readonly context: JsonObject | null;
}

function readEventPayload(payload: unknown): GuestEventPayload | undefined {
  if (payload === null || typeof payload !== "object" || Array.isArray(payload))
    return undefined;
  const record = payload as Record<string, unknown>;
  if (typeof record.name !== "string" || record.name.trim() === "")
    return undefined;
  if (typeof record.surfaceId !== "string" || record.surfaceId.trim() === "")
    return undefined;
  const context: JsonObject | null =
    record.context !== null &&
    typeof record.context === "object" &&
    !Array.isArray(record.context)
      ? (record.context as JsonObject)
      : null;
  return {
    name: record.name,
    surfaceId: record.surfaceId,
    sourceComponentId:
      typeof record.sourceComponentId === "string"
        ? record.sourceComponentId
        : "unknown",
    timestamp:
      typeof record.timestamp === "string"
        ? record.timestamp
        : new Date().toISOString(),
    context,
  };
}

/** The discovery surface for a stored artifact; restoring and going back present it identically. */
function discoverySurface(
  artifact: DiscoveryArtifactProjection,
  surfaceId: string,
  demo: boolean,
  compareSelection?: string,
): GuestSurfacePayload {
  return {
    surfaceId,
    kind: "discovery",
    mode: "inline-surface",
    summary: discoverySummary(artifact.facts.filters),
    conventionalRoute: conventionalSearchRoute(artifact.facts.filters),
    textFallback: discoveryFallbackMessage(artifact),
    a2uiMessages: discoveryArtifactToA2UI({
      artifact,
      surfaceId,
      compareSelection,
      demo,
    }),
  };
}

export function discoverySummary(filters: unknown): string {
  if (filters === null || typeof filters !== "object" || Array.isArray(filters))
    return "Search results";
  const record = filters as Record<string, unknown>;
  const location =
    typeof record.location === "string" ? record.location.trim() : "";
  const neighbourhood =
    typeof record.neighbourhood === "string" ? record.neighbourhood.trim() : "";
  const partySize =
    typeof record.partySize === "number" &&
    Number.isSafeInteger(record.partySize) &&
    record.partySize > 0
      ? `${record.partySize} guests`
      : "";
  const place = [neighbourhood, location].filter(Boolean).join(", ");
  return ["Search updated", place, partySize].filter(Boolean).join(" · ");
}
