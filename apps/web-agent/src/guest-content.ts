import type { IconName } from "../../web/src/ui-kit.js";
import { ICON_NAMES } from "../../web/src/ui-kit.js";

/**
 * Guest vocabulary (ADR-0077): every guest surface reads its labels from this
 * one module so wording never changes surface by surface. Domain code, types
 * and CONTEXT.md terms stay canonical; this is presentation only.
 */
export const GUEST_GLOSSARY = Object.freeze({
  // ADR-0015 and ADR-0016: canonical money labels, never shortened.
  allInStayTotal: "All-In Stay Total",
  refundableSecurityDeposit: "Refundable Security Deposit",
  // ADR-0005: a Booking Request is never presented as a Reservation.
  bookingRequest: "Booking Request",
  reservation: "Reservation",
  conditionalBookingOffer: "Conditional Booking Offer",
  offerReadyHeading: "Your offer is ready",
  // CONTEXT.md defines a Unit as a self-contained apartment or house. Launch
  // inventory is apartments; derive the noun from the Unit type if houses appear.
  unit: "apartment",
  units: "apartments",
  viewUnit: "View apartment",
  requestDraftStatus: "Not sent yet",
  // ADR-0015 revalidation before request submission, stated plainly.
  revalidation: "We re-check price and availability when you send",
  operatorFallback: "the Operator",
});

/** ADR 0077 / 0107: server-authored, single-source tier-C suggestion copy. */
export const GUEST_MODE_SUGGESTION = Object.freeze({
  message: (label: string) => `I can help with that as Concierge · ${label}. Your stay details are saved.`,
  chip: (label: string) => `Switch to Concierge · ${label}`,
});

/**
 * Issue 60 (ADR 0075, ADR 0077): the closed refusal map. Every `ok:false` code the app can return maps to one class, and the class
 * decides the guest copy and the client's behaviour. A code that is not listed fails closed to the generic `unavailable` copy.
 */
export type RefusalClass = "stale" | "forbidden" | "invalid" | "unavailable" | "busy";

export type RefusalCode =
  | "ACTION_NOT_AUTHORIZED" | "ACTIVE_TASK" | "ARTIFACT_MISMATCH" | "CARD_CHECKOUT_FAILED" | "CONCIERGE_UNAVAILABLE"
  | "CONTINUOUS_OCCUPANCY_REFUSED" | "CRITERIA_LOCKED" | "CRITERIA_REJECTED" | "EXPIRED_SURFACE" | "INVALID_ARTIFACT"
  | "INVALID_CONTEXT" | "INVALID_CRITERIA" | "INVALID_EVENT" | "INVALID_INPUT" | "INVALID_THREAD" | "INVALID_ROUTE"
  | "NOTHING_TO_UNDO" | "OFFER_MISMATCH" | "PAYMENT_NOT_CONFIRMED" | "PAYSTACK_UNAVAILABLE" | "QUOTE_CHANGED"
  | "REQUEST_MISMATCH" | "REQUEST_NOT_SUBMITTED" | "STALE_ACTION" | "STALE_SURFACE" | "TASK_UNAVAILABLE" | "THREAD_BUSY"
  | "TURN_CANCELLED" | "UNKNOWN_DOMAIN" | "UNKNOWN_TASK" | "UNKNOWN_THREAD" | "UNSUPPORTED_ACTION" | "UNSUPPORTED_EVENT";

/** The copy for each class when a code gives none of its own. */
export const GUEST_REFUSAL_DEFAULT: Readonly<Record<RefusalClass, string>> = Object.freeze({
  stale: "These options have changed. Here are the current ones.",
  forbidden: "That action isn't available here. Please use the options shown.",
  invalid: "That action could not be completed here. Please try again from the current screen.",
  unavailable: "Something went wrong. Please try again.",
  busy: "That's still being processed. Please wait a moment and try again.",
});

interface GuestRefusalEntry { readonly class: RefusalClass; readonly copy?: string; readonly keepServerMessage?: true; }

export const GUEST_REFUSAL: Readonly<Record<RefusalCode, GuestRefusalEntry>> = Object.freeze({
  // stale: the guest's view or action no longer matches the server, so the client refreshes.
  STALE_SURFACE: { class: "stale" },
  STALE_ACTION: { class: "stale" },
  EXPIRED_SURFACE: { class: "stale" },
  ARTIFACT_MISMATCH: { class: "stale" },
  INVALID_ARTIFACT: { class: "stale" },
  OFFER_MISMATCH: { class: "stale" },
  QUOTE_CHANGED: { class: "stale" },
  REQUEST_MISMATCH: { class: "stale" },
  // forbidden: the action is not permitted here. ACTION_NOT_AUTHORIZED carries mixed server messages (some internal), so it keeps a
  // message only when it is one of the closed guest-copy constants in `KEPT_ACTION_NOT_AUTHORIZED_COPY` (see guestRefusalFor).
  ACTION_NOT_AUTHORIZED: { class: "forbidden" },
  UNSUPPORTED_ACTION: { class: "forbidden" },
  UNSUPPORTED_EVENT: { class: "forbidden" },
  ACTIVE_TASK: { class: "forbidden" },
  // invalid: the request itself is malformed.
  INVALID_CONTEXT: { class: "invalid" },
  INVALID_EVENT: { class: "invalid" },
  INVALID_INPUT: { class: "invalid" },
  INVALID_CRITERIA: { class: "invalid" },
  INVALID_ROUTE: { class: "invalid" },
  INVALID_THREAD: { class: "invalid" },
  UNKNOWN_TASK: { class: "invalid" },
  // busy: a run is already in flight on this thread.
  THREAD_BUSY: { class: "busy" },
  // unavailable: the platform could not complete the action. These server messages are already closed guest copy, so keep them.
  CONCIERGE_UNAVAILABLE: { class: "unavailable", keepServerMessage: true },
  REQUEST_NOT_SUBMITTED: { class: "unavailable", keepServerMessage: true },
  PAYMENT_NOT_CONFIRMED: { class: "unavailable", keepServerMessage: true },
  CARD_CHECKOUT_FAILED: { class: "unavailable", keepServerMessage: true },
  PAYSTACK_UNAVAILABLE: { class: "unavailable", keepServerMessage: true },
  TURN_CANCELLED: { class: "unavailable", copy: "This request was cancelled." },
  UNKNOWN_DOMAIN: { class: "unavailable", keepServerMessage: true },
  UNKNOWN_THREAD: { class: "unavailable" },
  // A task start or switch the platform could not complete (the task tool returned TASK_UNAVAILABLE, e.g. an unknown domain or task).
  // It is a platform action that could not be performed in the current state, not a malformed request, so it is unavailable.
  TASK_UNAVAILABLE: { class: "unavailable" },
  // Already guest copy built from closed guest content; the server's message is kept.
  CRITERIA_REJECTED: { class: "invalid", keepServerMessage: true },
  CRITERIA_LOCKED: { class: "busy", keepServerMessage: true },
  CONTINUOUS_OCCUPANCY_REFUSED: { class: "invalid", keepServerMessage: true },
  NOTHING_TO_UNDO: { class: "invalid", keepServerMessage: true },
});

/**
 * The mapped message and class for an `ok:false` result; an unknown code fails closed to the generic `unavailable` copy. `serverMessage`
 * is the result's own message, needed only for ACTION_NOT_AUTHORIZED, which keeps it just when it is a closed guest-copy constant.
 */
export function guestRefusalFor(code: string, serverMessage?: string): { readonly class: RefusalClass; readonly message: string | null } {
  const entry = (GUEST_REFUSAL as Readonly<Record<string, GuestRefusalEntry>>)[code];
  if (entry === undefined) return { class: "unavailable", message: GUEST_REFUSAL_DEFAULT.unavailable };
  if (entry.keepServerMessage) return { class: entry.class, message: null };
  if (code === "ACTION_NOT_AUTHORIZED" && serverMessage !== undefined && KEPT_ACTION_NOT_AUTHORIZED_COPY.has(serverMessage)) {
    return { class: entry.class, message: null };
  }
  return { class: entry.class, message: entry.copy ?? GUEST_REFUSAL_DEFAULT[entry.class] };
}

/** Server-authored concierge copy for replies whose facts come from current pack projections. */
/** Issue 19 (ADR 0092: a month is 30 nights): the show-back words for a stay the guest stated in months. The only source of this wording. */
export function guestStayMonthsWords(count: number): string {
  return count === 1 ? "(1 month)" : `(${count} months)`;
}

export const GUEST_ASSISTANT_COPY = Object.freeze({
  stayClarification: "How many nights will you be staying, and for how many guests?",
  nightsClarification: "How many nights will you be staying?",
  guestsClarification: "How many guests will you be staying?",
  // Issue 19 (ADR 0106): a model's nights that differ from the length the guest typed are refused, and that length is shown back.
  // Owner decision (8 Nov 2026): the wording of the denial sentence. A months length shows its months in brackets.
  statedStay: (nights: number, stated?: { readonly unit: "night" | "week" | "fortnight" | "month"; readonly count: number }) =>
    `Just to check: you’d like ${nights} nights${stated?.unit === "month" ? ` ${guestStayMonthsWords(stated.count)}` : ""}. Shall I search for that?`,
  // Issue 08 (ADR 0106): an area the server does not know is refused with the closed list of areas it can search.
  areaClarification: (examples: string) => `I couldn't find that area. Which area should I search? For example: ${examples}.`,
  // Issue 07 (ADR 0106, ADR 0015): a budget the server cannot read from the guest's own words is refused, never searched as a guessed amount.
  budgetClarification: "I could not read that budget. Please give an amount, for example 150k a night or 500k for the stay.",
  // ADR 0106: a planner date that the guest's text does not state is rejected and the guest is asked for dates in a form the server reads.
  datesClarification: "I need your check-in and checkout dates before I can search. Please write them with the day, month and year, for example 20 November 2026 to 23 November 2026.",
  // ADR 0015: a Unit's all-in price is quoted for the stay's dates, so opening one without dates asks for them.
  unitDatesClarification: "Add your check-in and checkout dates to see this apartment's price for your stay. Please write them with the day, month and year, for example 20 November 2026 to 23 November 2026.",
  // Issue 04 (ADR 0106 2 Nov 2026, ADR 0080, ADR 0077): the show-back of a relative date the guest must confirm. The deterministic
  // path says the same sentence (concierge.ts), so both paths show the same dates before a search.
  // Issue 19: a stay the guest stated in months shows its nights first and the months in brackets ("60 nights (2 months)").
  dateShowBack: (arriving: string, leaving: string, nights: number, guests: number, place: string, stated?: { readonly unit: "night" | "week" | "fortnight" | "month"; readonly count: number }) =>
    `Just to check: arriving ${arriving} and leaving ${leaving}${stated?.unit === "month" ? `, ${nights} nights ${guestStayMonthsWords(stated.count)}` : ` (${nights} ${nights === 1 ? "night" : "nights"})`}, ${guests} ${guests === 1 ? "guest" : "guests"} in ${place}. Shall I search these dates? Reply "yes", or tell me different dates.`,
  // Issue 04: an ambiguous phrase names its candidate days; one chip per day, and a tap chooses it.
  // Issue 13b (ADR 0106, 2 Nov 2026; ADR 0080): the same date check while a Request Draft is open. "yes" updates the draft; nothing is searched.
  draftDateShowBack: (arriving: string, leaving: string, nights: number, guests: number) =>
    `Just to check: arriving ${arriving} and leaving ${leaving} (${nights} ${nights === 1 ? "night" : "nights"}), ${guests} ${guests === 1 ? "guest" : "guests"}. Shall I show your Request Draft with these dates? Reply "yes", or tell me different dates.`,
  dateChoice: (days: readonly string[]) => `Which day do you mean: ${days.join(" or ")}?`,
  dateConfirmChip: "Yes",
  dateChangeChip: "Change dates",
  safeClarification: "I can help you find and compare stays, explain pricing, or check a booking status. What would you like to do?",
  // Issue 59 (ADR 0106 amendment, ADR 0075): the fixed copy that re-asks the closed question the assistant last asked, when a terse
  // answer was not understood. One sentence per code; no guest text is echoed and no model output is used.
  openQuestion: Object.freeze({
    where: "Which area would you like to stay in?",
    party_size: "How many guests are staying?",
    check_in: "Which day would you like to check in?",
    nights: "How many nights would you like to stay?",
    stay_length: "How long would you like to stay?",
    pick_result: "Which one would you like to see?",
    date_confirm: "Shall I use that date? Reply \"yes\", or tell me different dates.",
    location_confirm: "Shall I search that area instead? Reply \"yes\", or tell me another area.",
  }),
  // Shown when a turn is slower than a normal one; the guest is not told the request failed.
  stillWorking: "Still working on your request. A stay search can take a little longer, so please keep this page open.",
  // Issue 21: the browser stopped waiting; the server may still answer. Never claim a server-side cancellation.
  stoppedWaiting: "Stopped waiting. Your message may still be answered.",
  // ADR 0067 governs the support window and active-stay on-call coverage.
  generalSupport: "General human support is available daily from 8:00 AM to 8:00 PM WAT. Use the existing support channel provided with your stay.",
  activeStayEmergencySupport: "Active stays have 24/7 Human Incident Support. Use Active-Stay Emergency Support through your existing booking support route.",
  detailsReady: "The current stay details are ready below.",
  statusReady: "The current booking information is ready below.",
  results: (count: number, location: string) => `I found ${count} matching ${count === 1 ? "stay" : "stays"} in ${location}.`,
  noResults: (location: string) => `I couldn't find any eligible stays matching those requirements in ${location}.`,
  noResultsWithAlternatives: (location: string, alternatives: string) =>
    `I couldn't find any eligible stays matching those requirements in ${location}, but I have matching options in ${alternatives}.`,
  priceUnavailable: "Current price facts are not available. Review the current stay details before you continue.",
  details: (title: string, amenities: string, inspectionPassed: boolean) => `${title} offers ${amenities || "the listed amenities"}, entire place possession${inspectionPassed ? " and passed physical inspection" : ""}.`,
  comparedAllIn: (first: string, firstTotal: string, firstNight: string, second: string, secondTotal: string, secondNight: string) => `Comparing both options: ${first} has an All-In Stay Total of ${firstTotal}, with a nightly rate of ${firstNight}/night; ${second} has an All-In Stay Total of ${secondTotal}, with a nightly rate of ${secondNight}/night.`,
  comparedAllInOnly: (first: string, firstTotal: string, second: string, secondTotal: string) => `Comparing both options: ${first} has an All-In Stay Total of ${firstTotal}; ${second} has an All-In Stay Total of ${secondTotal}.`,
  comparedIndicative: (first: string, firstNight: string, second: string, secondNight: string) => `Comparing both options: ${first} has an indicative nightly rate of ${firstNight}, while ${second} has an indicative nightly rate of ${secondNight}. Current All-In Stay Totals are not available for this comparison.`,
  comparisonNoPrice: "I can compare the stays, but current price facts are not available.",
  priceBreakdown: (title: string, total: string, fees: string, deposit: string) => `For ${title}, the All-In Stay Total is ${total}, including mandatory fees of ${fees}. The refundable security deposit is shown separately as ${deposit}.`,
  draftReady: "Your Request Draft is ready to review. It has not been submitted.",
  offerInactive: "This Conditional Booking Offer is no longer active. Review the current booking details before continuing.",
  offerAmount: (total: string, due: string, deposit: string) => `The offer's All-In Stay Total is ${total}. The amount due now is ${due}. The refundable security deposit is shown separately as ${deposit}. Review the offer before accepting it.`,
  confirmedBooking: "Your booking is confirmed. Your reservation is in your stay details.",
  issuedOffer: "The Accommodation Provider has issued a Conditional Booking Offer. Review it in your stay details.",
  disclosedRequest: "Request sent. Waiting for the Operator to respond.",
  noCurrentBooking: "You currently have no active booking or pending request.",
  preferencesSaved: "I've saved your stay preferences to your account. You can view or clear them anytime on your Account page.",
  preferencesSignInRequired: "Sign in to your account to save stay preferences across conversations.",
});

/** Closed guest-facing proactive routine copy (ADR 0030, 0031, 0044, 0075, 0077). Never includes PII, raw IDs, or access codes. */
export const GUEST_PROACTIVE_COPY = Object.freeze({
  offerReady: "Your Conditional Booking Offer is ready to review and accept before the payment window closes.",
  paymentWindowWarning: "Your payment window is closing soon. Complete payment now to confirm your Reservation, or start a new search if you need different dates.",
  checkinDayReady: "Today is your check-in day (2:00 PM–10:00 PM WAT). Human support is ready to help with your arrival whenever you need it.",
});

export const GUEST_COMMERCE_ASSISTANT_COPY = Object.freeze({
  searchResults: (count: number) => `I found ${count} current product ${count === 1 ? "offer" : "offers"}. Review the Commerce results below.`,
  offer: "I found the current Merchant Offer. Review its details below.",
  delivery: (count: number) => `I found ${count} current delivery ${count === 1 ? "option" : "options"}. Review the quotes below.`,
  cart: "I updated the Store Cart. Review its current quantities and prices below.",
  orderStatus: (status: string) => `The current Merchant Order status is ${status}.`,
  safeClarification: "I can help you search products, review an offer, check delivery options, or review an order status. What would you like to do?",
});

/** Closed guest-facing progress labels for AG-UI `tool.started` events (ADR 0068, 0075). Never includes args or IDs. */
export function guestToolProgressLabel(toolName: string): string {
  switch (toolName) {
    case "search_stays":
      return "Checking verified stays…";
    case "get_unit_details":
      return "Checking apartment details…";
    case "compare_stays":
      return "Comparing stays…";
    case "explain_stay_price":
      return "Checking pricing…";
    case "get_booking_status":
    case "get_offer_status":
      return "Checking your booking…";
    case "prepare_request_draft":
      return "Preparing your next step…";
    case "save_stay_preferences":
      return "Saving your stay preferences…";
    default:
      if (toolName.startsWith("propose_")) return "Preparing your next step…";
      return "Working on your request…";
  }
}

/** Internal or avoided terms that never appear in guest copy (CONTEXT.md, ADR-0016). */
export const GUEST_FORBIDDEN_TERMS: readonly RegExp[] = Object.freeze([
  /\brevalidated\b/i,
  /\bcontrolled catalogue\b/i,
  /\bguest liability\b/i,
  /\bescrow\b/i,
  /\bhosts?\b/i,
  // Issue 06 (guideline §9): internal state names and UI jargon never reach the guest. Two phrases stay legal or
  // descriptive guest copy: "Dedicated workspace" is a real amenity, and "disclosed"/"undisclosed" appear in counsel's
  // contract terms ("Undisclosed commercial use", "disclosed Pet Friendly terms"), so the forbidden form is the internal
  // request state sentence.
  /\bhas been disclosed\b/i,
  /\bsurface\b/i,
  /\bthe workspace\b/i,
  /\bartifact\b/i,
]);

/** Timeline markers for completed guest actions; rendered quietly, never as assistant turns. */
export const GUEST_RECEIPTS = Object.freeze({
  draftCreated: "Draft created",
  // Issue 14: the Guest accepted a replacement Request Draft.
  draftUpdated: "Draft updated",
  requestSent: "Booking Request sent",
  offerAccepted: "Offer accepted",
  paymentVerified: "Payment verified",
});

/**
 * Journey rail step names (issue 08). ADR-0005: "Confirmed" names the verified
 * Reservation only; every earlier step is a request-to-book stage.
 */
export const GUEST_JOURNEY = Object.freeze({
  railLabel: "Booking progress",
  search: "Search",
  stay: "Stay",
  request: "Request",
  offer: "Offer",
  pay: "Pay",
  confirmed: "Confirmed",
  backToResults: "Back to results",
});

/**
 * Shell task rail (slice 26). Domain labels and task statuses come from the pack;
 * this is the one copy source for the rail's accessible chrome.
 */
export const GUEST_TASK_RAIL = Object.freeze({
  railLabel: "Conversation tasks",
  currentTask: "Current task",
  openTask: "Open task",
  updates: "updates",
});

/** Vertical starter cards (slice 26): the PRD names the two launch verticals Stays and Shop. */
export const GUEST_VERTICALS = Object.freeze({
  heading: "What would you like to do?",
  staysDescription: "Find an inspected apartment in Lagos or Abuja and book it.",
  shopDescription: "Browse products from verified merchants.",
});

/**
 * Issue 03g (ADR 0107 decisions 9 and 1; owner, 10 Nov 2026): the persona wording for more than one mode. It is shown only when two
 * or more modes are registered. `conciergeLabel` builds "Concierge · <mode label>" (for example "Concierge · Stays").
 */
export const GUEST_MODE_CHOOSER = Object.freeze({
  conciergeLabel: (modeLabel: string): string => `Concierge · ${modeLabel}`,
  changeConcierge: "Change concierge",
  close: "Close",
  heading: "Choose your concierge",
  // Owner-approved on 16 Nov 2026 (issue 03g step 5). Shown when the current task has an open proposal, before a switch.
  openProposalWarning: "Changing concierge now cancels the step waiting for your answer.",
});

/**
 * Issue 03l (ADR 0107 decision 7; owner, 17 Nov 2026): the polite announcement of a committed mode switch. One template, fed the
 * persona name (for stays, "Concierge · Stays"). The client never writes this copy itself.
 */
export function guestModeSwitchAnnouncement(personaName: string): string {
  return `You’re now talking to ${personaName}.`;
}

/** Issue 13a: committed work a new conversation leaves untouched (ADR-0079). */
export type GuestCommittedWorkKind = "request" | "offer" | "reservation";

const COMMITTED_WORK_NAMES: Readonly<Record<GuestCommittedWorkKind, string>> = {
  request: GUEST_GLOSSARY.bookingRequest,
  offer: GUEST_GLOSSARY.conditionalBookingOffer,
  reservation: GUEST_GLOSSARY.reservation,
};

/**
 * Issue 13a AC1: starting a new conversation never withdraws or cancels a
 * Booking Request, offer or Reservation (ADR-0079), and the page says so.
 */
export function guestNewConversationCopy(kind: GuestCommittedWorkKind, unitTitle?: string): { readonly confirm: string; readonly stillActive: string; readonly link: string } {
  const name = COMMITTED_WORK_NAMES[kind];
  const item = `${name}${unitTitle === undefined ? "" : ` for ${unitTitle}`}`;
  return {
    confirm: `Starting a new conversation doesn't withdraw or cancel your ${item}. It stays as it is, and you can still open it.`,
    stillActive: `Your ${item} is still active. Starting this conversation didn't change it.`,
    link: `View your ${name}`,
  };
}

export const GUEST_NEW_CONVERSATION = Object.freeze({
  control: "New conversation",
  confirmHeading: "Start a new conversation?",
  confirm: "Start new conversation",
  cancel: "Stay here",
  // Shown when the live-work check can't be read; still true under ADR-0079.
  unknown: "Starting a new conversation doesn't withdraw or cancel anything you've already sent.",
});

/** Issue 14 / ADR-0079: shown when a landing message arrives and the Guest already has a conversation open. */
export const GUEST_CONTINUE_CONVERSATION = Object.freeze({
  heading: "You already have a conversation open",
  lede: "Pick up where you left off, or start a new conversation with the message you just typed.",
  continue: "Continue your conversation",
  startNewHeading: GUEST_NEW_CONVERSATION.confirmHeading,
  startNew: GUEST_NEW_CONVERSATION.confirm,
  reassurance: GUEST_NEW_CONVERSATION.unknown,
  failed: "The concierge could not answer just now. Your message is kept below; send it again.",
});

export type GuestWaitingKind ="operator-response" | "offer-payment-window" | "payment-window";

export interface GuestWaitingCopy {
  readonly heading: string;
  readonly outcomes: readonly string[];
  readonly meanwhile: readonly string[];
}

/**
 * Issue 10: what happens next in each waiting state. Every outcome traces to
 * an ADR: 0005 (an offer after confirmation; nothing charged or reserved until
 * verified payment), 0041 (decline or timeout releases the dates), 0044 (the
 * Payment Window deadline) and 0045 (late payments are refunded). There is no
 * withdrawal at launch; the free exit is leaving the offer unaccepted
 * (decision approved 25 Sept 2026).
 */
export function guestWaitingCopy(kind: GuestWaitingKind, operatorName: string | undefined): GuestWaitingCopy {
  const operator = guestOperatorName(operatorName);
  const keepChatting = "You can keep chatting here while you wait.";
  if (kind === "operator-response") {
    return {
      heading: `Waiting for ${operator} to respond`,
      outcomes: [
        `If ${operator} confirms, you'll get a ${GUEST_GLOSSARY.conditionalBookingOffer} to review and accept.`,
        `If ${operator} declines, no payment is due and you can search again.`,
        "If there's no response by the deadline, the request expires and the dates are released.",
      ],
      meanwhile: [
        "Nothing is charged until you accept an offer and pay.",
        "If you change your mind, you can leave the offer unaccepted. When it expires, the dates are released.",
        keepChatting,
      ],
    };
  }
  const outcomes = [
    "If payment is verified before the deadline, you'll get your booking confirmation.",
    "If the deadline passes, the Payment Window expires and the dates are released.",
    GUEST_PAYMENT_COPY.lateReview,
  ];
  if (kind === "offer-payment-window") {
    return {
      heading: "Time left to accept and pay",
      outcomes,
      meanwhile: ["Nothing is charged until you accept this offer and pay. If you leave it unaccepted, it expires at the deadline.", keepChatting],
    };
  }
  return { heading: "Time left to pay", outcomes, meanwhile: [keepChatting] };
}

export function guestOperatorName(name: string | undefined): string {
  return name?.trim() || GUEST_GLOSSARY.operatorFallback;
}

/**
 * Issue 09 (ADR 0080, 0077): the question asked before a search moves to a different area. The deterministic concierge
 * (`mergeStayRequestContext`) and the assistant's shortlet pack read this one sentence, so both paths ask the same question.
 */
export const GUEST_LOCATION_CONFLICT = Object.freeze({
  question: (wanted: string, incumbent: string): string => `Do you want ${wanted}, or should I keep searching in ${incumbent}?`,
});

/**
 * ADR-0005, 0060, 0080 (issue 12): why a sent stay cannot change, and what the guest can do instead. The deterministic concierge
 * (`#changeExplanation`) and the assistant's shortlet pack read these same strings, so both paths give one reply.
 */
export const GUEST_CHANGE_EXPLANATION = Object.freeze({
  request: (operatorName: string | undefined): string => {
    const operator = guestOperatorName(operatorName);
    return `A sent ${GUEST_GLOSSARY.bookingRequest} can't be changed while ${operator} reviews it. If ${operator} confirms, you can choose not to accept the offer at no cost and search again with new details. Nothing has been changed.`;
  },
  offer: (): string => `A ${GUEST_GLOSSARY.conditionalBookingOffer} can't be changed. You can choose not to accept it at no cost and search again with new details. Nothing has been changed.`,
  payment: (): string => "An accepted offer can't be changed from this conversation. Nothing has been changed.",
  booking: (): string => `Changes to a confirmed ${GUEST_GLOSSARY.reservation} are made as a booking amendment, which re-checks availability and price. I can't start one from this conversation yet. Nothing has been changed.`,
});

/**
 * Issue 11 (ADR 0080, 0075, 0077): the answer to a facility question on the selected stay. Both the deterministic concierge
 * (`#stageReply`) and the assistant's shortlet pack read these sentences. The amenity name and the stay title come from the
 * server's own records, never from guest text (ADR 0075).
 */
export const GUEST_FACILITY_COPY = Object.freeze({
  listed: (title: string, amenityLabel: string): string => `Yes: ${title} lists ${amenityLabel}.`,
  notListed: (title: string, facilityLabel: string): string => `${facilityLabel} isn't listed for ${title}, so I can't confirm it.`,
});

/** Issue 11: the stages a sent stay can be in, for the stage reply. `current` covers every stage before a request is sent. */
export type GuestCapabilityStage = "request" | "offer" | "payment" | "booking" | "current";

/**
 * Issue 11 (ADR 0005, 0060, 0080, 0077): what the guest can do at each stage, with the stay named when there is one. The deterministic
 * concierge (`#capabilityReply`) and the assistant's shortlet pack read this one function, so a vague turn gets the same reply on both paths.
 */
export function guestCapabilityReply(stage: GuestCapabilityStage, unit?: { readonly title: string; readonly operatorName?: string | undefined }): string {
  const about = unit === undefined ? "" : ` I can also answer questions about ${unit.title}, such as parking or Wi-Fi.`;
  if (stage === "request")
    return `Your ${GUEST_GLOSSARY.bookingRequest} is with ${guestOperatorName(unit?.operatorName)} for review; you can see it in your stay details.${about}`;
  if (stage === "offer")
    return `Your ${GUEST_GLOSSARY.conditionalBookingOffer} is in your stay details. Review it and accept it there if it suits you.${about}`;
  if (stage === "payment")
    return `Your payment step is in your stay details.${about}`;
  if (stage === "booking")
    return `Your booking is in your stay details.${about}`;
  return `Everything so far is in your stay details.${about}`;
}

/** ADR-0006: names the contracting party only where the contract can form. */
export function accommodationProviderLine(operatorName: string | undefined): string {
  return `Provided by ${guestOperatorName(operatorName)} (your accommodation provider)`;
}

export type GuestReservationStage =
  | "draft"
  | "request-delivering"
  | "request-sent"
  | "operator-confirmed"
  | "request-declined"
  | "request-expired"
  | "request-not-delivered"
  | "offer-issued"
  | "offer-accepted"
  | "offer-closed"
  | "confirmed";

/**
 * The single reservation-status statement for each guest surface (issue 07
 * AC1). ADR-0005/0006: a Reservation exists only after verified payment and
 * atomic commit, so every earlier stage says which record applies.
 */
export function guestReservationStatus(stage: GuestReservationStage): string {
  switch (stage) {
    case "draft": return `${GUEST_GLOSSARY.requestDraftStatus} · Your dates are not reserved`;
    case "request-delivering": return "Your request is being delivered. It is not yet a Reservation.";
    case "request-sent": return "This is a Booking Request, not yet a Reservation. It blocks the requested dates during the response window.";
    case "operator-confirmed": return "This is not yet a Reservation. Payment is required after you accept the Conditional Booking Offer.";
    case "request-declined": return "No Reservation was made and no payment is due. You can continue searching for another stay.";
    case "request-expired": return "The response window ended. No Reservation was made.";
    case "request-not-delivered": return "This was not an Operator decline. No Reservation was made.";
    case "offer-issued": return "Accept this Conditional Booking Offer to continue to payment. It becomes a Reservation only after payment is verified.";
    case "offer-accepted": return "It becomes a Reservation only after payment is verified.";
    case "offer-closed": return "No Reservation was made from this offer.";
    case "confirmed": return "Reservation confirmed";
  }
}

const RESERVATION_STATUS_PATTERN = /\breserv(?:e|ed|ation)s?\b|\b(?:booking|stay)(?: is)? (?:not (?:yet )?)?confirmed\b|\bdates are not held\b/gi;

/** Counts reservation-status statements across the lines of one guest surface. */
export function guestReservationStatusCount(lines: readonly string[]): number {
  return lines.reduce((count, line) => count + (line.match(RESERVATION_STATUS_PATTERN)?.length ?? 0), 0);
}

// Domain quote disclosures carry internal ledger and catalogue terms. The domain
// text is unchanged; guests see the same obligation in plain words (approved
// 25 Sept 2026; ADR-0015 optional extras, ADR-0016 separate deposit collection).
const GUEST_DISCLOSURE_WORDING: ReadonlyArray<{ readonly domain: RegExp; readonly guest: string }> = [
  { domain: /^Refundable Security Deposit is quoted separately and held as guest liability\.?$/, guest: `${GUEST_GLOSSARY.refundableSecurityDeposit} is quoted and collected separately from the stay payment.` },
  { domain: /^Optional services come strictly from the controlled catalogue with no off-platform payment\.?$/, guest: "Optional services are added only when you select them, with no off-platform payment." },
];

export function guestDisclosure(text: string): string {
  // ADR 0044/0077: the deadline banner already carries the one authoritative WAT timestamp.
  const window = /^Payment must be completed within the (\d+)-minute Payment Window expiring at \S+\.$/.exec(text.trim());
  if (window) return `Complete payment within the ${window[1]}-minute Payment Window shown above.`;
  // ADR 0085: pilot identity verification controls access, not offer acceptance or payment.
  if (text.trim() === "Primary guest identity verification and stay occupancy rules apply strictly to this booking offer.")
    return "Guest identity verification is required before access. The Primary Guest must follow the occupancy rules set out for this booking.";
  return GUEST_DISCLOSURE_WORDING.find((entry) => entry.domain.test(text.trim()))?.guest ?? text;
}

const AMENITY_LABELS: Readonly<Record<string, string>> = {
  "24_7_power_generator": "24/7 backup power",
  air_conditioning: "Air conditioning",
  generator: "Backup power",
  parking: "Secure parking",
  security_guard: "On-site security",
  swimming_pool: "Swimming pool",
  wifi: "Wi-Fi",
  workspace: "Dedicated workspace",
};

/**
 * The closed amenity catalogue (issue 08): the identifiers the guest product labels. The assistant's amenity schema and the
 * concierge's alias table both read this list, so no second catalogue exists.
 */
export const GUEST_AMENITY_IDS: readonly string[] = Object.freeze(Object.keys(AMENITY_LABELS));

export function guestAmenityLabel(identifier: string): string {
  const acceptedLabel = AMENITY_LABELS[identifier];
  if (acceptedLabel) return acceptedLabel;
  return identifier
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function guestOccupancyLabel(identifier: string): string | undefined {
  if (identifier === "entire-place" || identifier === "entire_place") return "Entire Place";
  return undefined;
}

export function guestInspectionDisclosure(inspection: {
  readonly status: string;
  readonly inspectedAt: string;
  readonly expiresAt: string;
  readonly scope: readonly string[];
}): string | undefined {
  if (inspection.status !== "current" && inspection.status !== "passed") return undefined;
  const inspectedAt = formatGuestDate(inspection.inspectedAt);
  const expiresAt = formatGuestDate(inspection.expiresAt);
  const scope = inspection.scope.map((item) => item
    .replaceAll("-", " ")
    .replaceAll("_", " "));
  return `Physical inspection completed${inspectedAt ? ` on ${inspectedAt}` : ""}${scope.length > 0 ? `. Scope: ${scope.join(", ")}` : ""}${expiresAt ? `. Inspection expiry: ${expiresAt}` : ""}.`;
}

export function formatGuestDate(value: string): string | undefined {
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}/.test(value) || Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Guest UI consistency issue 04: the one table of labels a presented booking fact starts with. The A2UI builders emit each
 * fact as its own Text "<label>: <value>", and the chat organizers in client.ts find facts only through these labels, so a
 * wording change cannot silently drop a surface back to Weaver's default look. Every label is existing copy or a glossary term.
 */
export const GUEST_FACT_LABELS = Object.freeze({
  checkIn: "Check-in",
  checkOut: "Check-out",
  /** "Stay: 3 nights · 2 guests": the length of the stay and the party, as the ticket's foot line. */
  stay: "Stay",
  stayDates: "Stay dates",
  where: "Where",
  bedrooms: "Bedrooms",
  bathrooms: "Bathrooms",
  sleeps: "Sleeps",
  /** Named occupants, shown under the ticket only when the Guest gave real names. */
  guests: "Guests",
  allInStayTotal: GUEST_GLOSSARY.allInStayTotal,
  refundableSecurityDeposit: `${GUEST_GLOSSARY.refundableSecurityDeposit} (separate)`,
  /** Stands alone above the money facts while the amount is due only once the Operator accepts. */
  ifRequestAccepted: "If your request is accepted",
  /** Issue 12: everything the Guest pays to complete the booking: the stay payment plus any Refundable Security Deposit. */
  amountDueNow: "Total to complete booking",
  /** Issue 12: the one payment a payment screen asks for now (the stay payment, or the deposit when it is next). */
  thisPayment: "This payment",
  /** Issue 12: the stay payment collected; the Refundable Security Deposit has its own "collected" row. */
  amountPaid: "Stay payment paid",
  nextPayment: "Next payment",
  fitReason: "Why it fits",
  /** "Photos: 7" on a discovery card; the stay card shows it as the "1 / 7" badge over the photo. */
  photos: "Photos",
  /** ADR 0105: the chip on every synthetic stay in the staging demo (stay cards and the unit detail). */
  demoListing: "Demo listing",
  /** Demo-launch issue 12: the Extended Stay's monthly price, one Billing Period's guest amount (ADR 0092). */
  monthlyPrice: "Monthly price",
  /** Demo-launch issue 12: the utilities and servicing statement the unit publishes (ADR 0092). */
  utilitiesIncluded: "Utilities and servicing",
  /** Demo-launch issue 12: the payment schedule heading and each period's label (CONTEXT.md term). */
  paymentSchedule: "Payment schedule",
  billingPeriod: "Billing Period",
  /** Demo-launch issue 12: says the amount due now is the first Billing Period, not the whole stay (ADR 0092). */
  firstPeriodOnly: "This is the first Billing Period only. Later Billing Periods are paid separately on their due dates; they are not charged automatically.",
});

/**
 * ADR 0105: the staging demo's visitor copy. Only the demo banner and the test-payment copy live here; the landing page
 * keeps its own demo notice in landing-copy.ts. Nothing in this table is a live policy term.
 */
const GUEST_DEMO_NOTICE = "Demo: illustrative listings, not live bookings.";
const GUEST_DEMO_TEST_PAYMENTS = "Payments use Paystack test mode with the published test card. Do not enter real personal data.";
export const GUEST_DEMO_COPY = Object.freeze({
  notice: GUEST_DEMO_NOTICE,
  testPayments: GUEST_DEMO_TEST_PAYMENTS,
  /** The banner every guest page carries in demo mode. */
  banner: `${GUEST_DEMO_NOTICE} ${GUEST_DEMO_TEST_PAYMENTS}`,
});

/** The Compare control on a discovery result, before and after the Guest picks that stay (issue 13b). */
export const GUEST_COMPARE_LABELS = Object.freeze({
  pick: "Compare",
  unpick: "Remove from compare",
});

/** Guest UI consistency issue 06: the unit-detail sheet's section heading, shared by the page and the chat organizer. */
export const UNIT_DETAIL_ABOUT_HEADING = "About this apartment";

export function guestFact(label: string, value: string): string {
  return `${label}: ${value}`;
}

/** The value of a fact Text that starts with `label`, or undefined when the text is not that fact. */
/** The label under a stay's money figure: the All-In Stay Total for the searched nights, or the indicative nightly rate when unquoted. */
export function stayTotalLabel(quoted: boolean, nights?: number): string {
  if (!quoted) return "Indicative nightly rate";
  return nights === undefined || nights <= 0 ? GUEST_GLOSSARY.allInStayTotal : `${GUEST_GLOSSARY.allInStayTotal} for ${nights} ${nights === 1 ? "night" : "nights"}`;
}

/**
 * Guest Account sign-in copy (issue 06). Plain, functional wording only: the final marketing copy is awaiting human
 * approval (see the issue's Comments). Each error carries the reason code its page exposes as `data-error-code`.
 */
export const GUEST_ACCOUNT_COPY = Object.freeze({
  signInTitle: "Sign in",
  signInIntro: "We'll email you a six-digit code. Enter it here to sign in on this device.",
  emailLabel: "Email address",
  sendCode: "Send code",
  codeTitle: "Enter your code",
  codeIntro: "We sent a six-digit code to the email address you gave. It expires soon.",
  codeLabel: "Six-digit code",
  checkCode: "Check code",
  requestNewCode: "Request a new code",
  signedIn: "Signed in",
  signedInIntro: "You are signed in on this device.",
  signOut: "Sign out",
  signOutEverywhere: "Sign out everywhere",
  signOutEverywhereIntro: "This signs out every device on your account. Open conversations on those devices stop working.",
  appBarSignIn: "Sign in",
  appBarAccount: "Account",
  offerNotFoundTitle: "We could not find that payment link",
  offerNotFoundMessage: "This link does not open here. Sign in with the account that made this booking, or return to your conversation.",
  rateLimitedTitle: "Please slow down",
  rateLimitedMessage: "Too many requests came from here in a short time. Wait a few minutes, then try again.",
  emailSubject: "Your Xenia sign-in code",
  emailBody: (code: string, minutes: number): string =>
    `Your Xenia sign-in code is ${code}. It expires in ${minutes} minutes. If you did not ask for this code, you can ignore this email.`,
  unavailable: "Sign-in is not available right now. You can keep searching and booking without signing in.",
  signInRequired: "Sign in to see your account.",
  // Issue 08 sign-in offer after a request is sent and after a booking is confirmed. Functional wording, not final: awaiting human approval (Needs human: copy approval).
  offerTitle: "Sign in to see this booking on your other devices",
  offerIntro: "We will email you a six-digit code. Signing in is optional, and your booking stays as it is.",
  offerButton: "Send me a code",
  // Issue 07 account page. Functional wording, not final: awaiting human approval with the rest of this block.
  accountTitle: "Your account",
  brandName: "Xenia",
  brandEyebrow: "Xenia",
  backToConversation: "Back to your conversation",
  tryAgain: "Try again",
  backToAccount: "Back to your account",
  codeExpiresIn: (minutes: number): string => `It expires in ${minutes} minutes.`,
  accountIntro: "Check your details, change your email or phone, and manage where you are signed in.",
  detailsHeading: "Your details",
  phoneLabel: "Phone number",
  phoneHint: "We save this number for your bookings. We do not check it yet.",
  phoneNotAdded: "No phone added yet",
  savePhone: "Save phone number",
  identityLabel: "Identity status",
  identityEmailConfirmed: "Email confirmed",
  identityIdChecked: "ID checked",
  identityIdNotChecked: "ID not checked yet – we'll do this before check-in",
  changeEmailHeading: "Change email",
  changeEmailIntro: "We will send a code to the new address. Your email changes only after you enter that code.",
  changeEmailButton: "Send code to new email",
  changeEmailCodeTitle: "Confirm your new email",
  changeEmailCodeIntro: "We sent a six-digit code to the new address. Enter it to change your account email.",
  changeEmailCheckButton: "Confirm new email",
  emailChangeSubject: "Confirm your new Xenia email",
  emailChangeBody: (code: string, minutes: number): string =>
    `Your Xenia code to confirm this email address is ${code}. It expires in ${minutes} minutes. If you did not ask for this change, you can ignore this email.`,
  emailChangedNotice: "Your account email has been changed.",
  phoneSavedNotice: "Your phone number has been saved.",
  preferencesHeading: "Saved stay preferences",
  preferencesIntro: "Used only as a hint when you search. They never override what you ask for or pick dates for you.",
  preferencesEmpty: "No stay preferences saved yet.",
  preferredCityLabel: "Preferred city",
  preferredNeighbourhoodLabel: "Preferred area",
  mustHaveAmenitiesLabel: "Must-have amenities",
  typicalPartySizeLabel: "Typical party size",
  clearPreferences: "Clear saved preferences",
  preferencesClearedNotice: "Your saved stay preferences have been cleared.",
  sessionsHeading: "Where you are signed in",
  errors: Object.freeze({
    sameEmail: "That is already your account email.",
    emailInUse: "That email address belongs to another account. Use a different address.",
    emailOwnedByAccount: "Your contact email is your account email. Change it on your account page.",
    phoneSaveFailed: "Your phone number could not be saved. Try again.",
    invalidEmail: "Enter a valid email address.",
    codeInvalid: "That code is not right. Check the email and try again.",
    codeExpired: "That code has expired. Request a new code.",
    attemptsExhausted: "Too many wrong attempts. Request a new code.",
    codeConsumed: "That code has already been used. Request a new code.",
    sendFailed: "We could not send the code. Try again in a few minutes.",
    linkConflict: "This browser is already linked to a different account. Sign out there first.",
  }),
});

/** Commerce guest copy for the store, offer and order-tracking pages (ADR 0077: chat and pages share these strings). */
export const COMMERCE_GUEST_COPY = Object.freeze({
  soldBy: "Sold by",
  verifiedStore: "Verified store",
  viewOffer: "View offer",
  available: "available",
  storeUnavailableTitle: "Store unavailable",
  storeUnavailableBody: "This store could not be found.",
  offerUnavailableTitle: "Offer unavailable",
  offerUnavailableBody: "This offer is not available.",
  noOffersTitle: "No offers available",
  noOffersBody: "This store has no offers to show right now.",
  trackOrderLink: "Track an order",
  trackOrderTitle: "Track your order",
  trackOrderIntro: "Enter the public code and the phone number used for the order. We use both to protect your order details.",
  publicCodeLabel: "Public order code",
  phoneLabel: "Phone number used for the order",
  phoneHint: "Only used to verify this order.",
  trackOrderSubmit: "Track order",
  orderNotFound: "We could not find an order with those details. Check the code and phone number and try again.",
  orderLookupFailed: "We could not check the order right now. Please try again.",
  orderStatusTitle: "Order status",
  publicCodeHeading: "Public code",
  statusHeading: "Status",
  lastUpdatedHeading: "Last updated",
  trackAnotherOrder: "Track another order",
  continueInChatLink: "Continue in chat for cart and checkout",
  continueInChatButton: "Continue in chat",
  cartTitle: "Your store cart",
  cartBody: "Continue in the Shop chat to manage your cart and proceed to checkout.",
  cartPageTitle: "Shopping cart",
  pageTitleSuffix: "Shop",
});

/** The one "Sold by" line: the Merchant (seller of record, ADR 0001), with the Store when a card or chat row names it. */
export function commerceSoldBy(merchantName: string, storeName?: string): string {
  return storeName === undefined ? `${COMMERCE_GUEST_COPY.soldBy} ${merchantName}` : `${COMMERCE_GUEST_COPY.soldBy} ${merchantName} · ${storeName}`;
}

/** Shared request-contact guidance (guest-focused journey issue 03). */
export const GUEST_PHONE_COPY = {
  help: "Required before you send a Booking Request. Enter a Nigerian mobile number, such as 0801 234 5678 or +234 801 234 5678. This is for booking coordination, not identity verification.",
  invalid: "Enter a Nigerian mobile number, such as 0801 234 5678.",
} as const;

export const GUEST_REQUEST_EDIT_COPY = {
  heading: "Edit your request",
  dates: "Edit dates",
  guests: "Edit guests",
  guestCount: "Number of guests",
  save: "Save and review",
  phone: "Edit phone number",
  invalid: "Check your dates and number of guests.",
  stale: "Use the current Request Draft.",
} as const;

/** Guest-focused issue 04: wording is separate from payment/refund authority. */
export const GUEST_PAYMENT_COPY = {
  accept: "Accept and choose payment",
  accepted: "Choose how to pay. Your booking confirms only after payment is verified.",
  cancellation: "Cancellation",
  conduct: "Guest conduct",
  otherTerms: "Other booking terms",
  card: "Card",
  cardHelp: "Hosted card checkout. Do not start another payment while this attempt is pending.",
  transfer: "Bank transfer",
  transferHelp: "If you choose bank transfer, you can't switch to card until the transfer account expires.",
  manual: "Manual bank transfer",
  manualHelp: "Pay our business account and upload your receipt. Your booking confirms only after we check the money has arrived. You can't switch until this attempt expires or is declined.",
  lateReview: "A late payment needs review and does not confirm your booking. Contact Xenia if you sent money after the deadline.",
  // The card-checkout failure message (ADR 0077). ACTION_NOT_AUTHORIZED keeps it because it is closed guest copy.
  checkoutStartFailed: "The secure card checkout could not be started.",
} as const;

/** Issue 07 (guideline §9/§10, ADR 0047/0046): a payment-provider return that cannot be verified. Problem, effect, next action. */
export const GUEST_PAYMENT_CALLBACK_COPY = Object.freeze({
  title: "We could not confirm this payment yet",
  message: "Your reservation is not confirmed. Check your booking status before trying again.",
  action: "Check your booking status",
  // Issue 07 AC3: shown on the thread when verification failed but the guest can still read the authoritative status.
  notConfirmedNotice: "We could not confirm your payment. Your reservation is not confirmed. Check the latest booking status.",
});

/** Issue 11 (guideline §6 stale action, §9 HTTP conflict): a surface changed after the guest last saw it. */
export const GUEST_CHANGED_ELSEWHERE = Object.freeze({
  message: "This request changed while you were viewing it. Check the latest status.",
});

/** Issue 08 (guideline §9, §10): the security-deposit claim surface speaks guest words, never raw domain states or amounts. */
export const GUEST_DEPOSIT_CLAIM_COPY = Object.freeze({
  title: "Security Deposit Claim",
  status: (status: string): string => {
    switch (status) {
      case "allocation_pending": return "Your deposit claim is being prepared";
      case "validated_notification_pending": return "The notice is being sent";
      case "response_open": return "Waiting for your response";
      case "guest_accepted": return "You accepted this claim";
      case "human_review": return "Under human review";
      case "adjudicated": return "Decision issued";
      case "no_claim_refund_pending": return "Your deposit refund is pending";
      case "no_claim_refunded": return "Your deposit has been refunded";
      case "reconciliation_required": return "This needs support review";
      default: return "Status unavailable";
    }
  },
  refundStatus: (status: string): string => {
    switch (status) {
      case "pending": return "Refund pending";
      case "settled": return "Refunded";
      case "reconciliation_required": return "Needs support review";
      case "not_created": return "Not started";
      case "not_applicable": return "Not applicable";
      default: return "Status unavailable";
    }
  },
  response: (response: string): string => response === "accept" ? "you accepted this claim" : response === "dispute" ? "you disputed this claim" : "your response is recorded",
});

/**
 * ADR 0077: the only ACTION_NOT_AUTHORIZED server messages that are closed guest copy and may be kept. Every other message with that
 * code (internal text such as "Offer cannot be accepted in current state." or "The requested action is not authorized.") is replaced
 * by the fixed forbidden copy.
 */
const KEPT_ACTION_NOT_AUTHORIZED_COPY: ReadonlySet<string> = new Set([GUEST_PAYMENT_COPY.checkoutStartFailed]);

/**
 * Agent Mode presentation (ADR 0107): the copy a mode gives the guest. The chat shell, the no-JS conversation page and the
 * client announcements render from one presentation, so a second mode supplies its own copy without touching the shell.
 */
export interface ModePresentation {
  readonly id: string;
  readonly label: string;
  readonly persona: { readonly name: string; readonly icon: IconName };
  readonly tagline: string;
  readonly emptyState: {
    readonly heading: string;
    readonly body: string;
    readonly starters: readonly { readonly label: string; readonly prompt: string }[];
  };
  readonly composer: {
    readonly label: string;
    readonly ariaLabel: string;
    readonly placeholder: string;
    readonly hint: string;
    readonly inputMode?: "text" | "search";
  };
  readonly workspace: {
    readonly regionLabel: string;
    readonly reopenLabel: string;
    readonly returnedAnnouncement: string;
    readonly readyAnnouncement: string;
    readonly workingStatus: string;
  };
  readonly criteria?: { readonly regionLabel: string; readonly editLabel: string };
}

/** Validation bounds for presentation copy (ADR 0107). Every string is non-empty after trim and within its bound. */
export const MODE_TEXT_MAX_LENGTH = 400;
/** The empty-state body is a paragraph, so it may run longer than a label. */
export const MODE_BODY_MAX_LENGTH = 600;
/** The empty state offers between one and this many starters. */
export const MODE_STARTERS_MAX = 4;
const MODE_ID_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;

const MODE_KEYS: readonly string[] = ["id", "label", "persona", "tagline", "emptyState", "composer", "workspace", "criteria"];
const PERSONA_KEYS: readonly string[] = ["name", "icon"];
const EMPTY_STATE_KEYS: readonly string[] = ["heading", "body", "starters"];
const STARTER_KEYS: readonly string[] = ["label", "prompt"];
const COMPOSER_KEYS: readonly string[] = ["label", "ariaLabel", "placeholder", "hint", "inputMode"];
const WORKSPACE_KEYS: readonly string[] = ["regionLabel", "reopenLabel", "returnedAnnouncement", "readyAnnouncement", "workingStatus"];
const CRITERIA_KEYS: readonly string[] = ["regionLabel", "editLabel"];

function deepFreeze(value: unknown): void {
  if (typeof value !== "object" || value === null) return;
  for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  Object.freeze(value);
}

const STAYS_PRESENTATION: ModePresentation = {
  id: "stays",
  label: "Stays",
  // Naming is settled in slice 2 of the agent-modes effort; "Stays" is the placeholder persona name.
  persona: { name: "Stays", icon: "stays-mark" },
  tagline: GUEST_VERTICALS.staysDescription,
  emptyState: {
    heading: "Find a place to stay",
    body: "Start with a city, your dates (or length of stay), and number of guests. We’ll find available entire-place stays and guide you through requesting one.",
    starters: [
      { label: "Explore Abuja", prompt: "I’m looking for a stay in Abuja" },
      { label: "Explore Lagos", prompt: "I’m looking for a stay in Lagos" },
    ],
  },
  composer: {
    label: "Your message",
    ariaLabel: "Message the concierge",
    placeholder: "Area, dates, guests",
    hint: "Share a city or neighbourhood, dates or nights, and number of guests.",
  },
  workspace: {
    regionLabel: "Current stay details",
    reopenLabel: "Return to your current stay details",
    returnedAnnouncement: "Returned to the conversation. Your stay details are still here.",
    readyAnnouncement: "Conversation ready. Your stay details are still here.",
    workingStatus: "Working on your request… Your stay details will stay here.",
  },
  criteria: { regionLabel: "Your search", editLabel: "Edit search" },
};
deepFreeze(STAYS_PRESENTATION);

export const GUEST_MODES = Object.freeze({ stays: STAYS_PRESENTATION });

type PlainRecord = Record<string, unknown>;

function isPlainRecord(value: unknown): value is PlainRecord {
  if (typeof value !== "object" || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOnlyKeys(record: PlainRecord, allowed: readonly string[]): boolean {
  return Object.keys(record).every((key) => allowed.includes(key));
}

function boundedText(value: unknown, maxLength: number = MODE_TEXT_MAX_LENGTH): string | undefined {
  if (typeof value !== "string" || value.trim() === "" || value.length > maxLength) return undefined;
  return value;
}

function isIconName(value: unknown): value is IconName {
  return typeof value === "string" && ICON_NAMES.some((name) => name === value);
}

function isInputMode(value: unknown): value is "text" | "search" {
  return value === "text" || value === "search";
}

function validStarters(value: unknown): { label: string; prompt: string }[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: readonly unknown[] = value;
  if (items.length < 1 || items.length > MODE_STARTERS_MAX) return undefined;
  const starters: { label: string; prompt: string }[] = [];
  for (const item of items) {
    if (!isPlainRecord(item) || !hasOnlyKeys(item, STARTER_KEYS)) return undefined;
    const label = boundedText(item.label);
    const prompt = boundedText(item.prompt);
    if (label === undefined || prompt === undefined) return undefined;
    starters.push({ label, prompt });
  }
  return starters;
}

/**
 * Fail-closed check of a presentation that arrives from outside the code (ADR 0107). Returns a fresh, deep-frozen copy
 * built from the narrowed fields, or undefined for any unknown key, missing or malformed field, out-of-bound string,
 * unknown icon, or non-object. The input object is never returned.
 */
export function validateModePresentation(value: unknown): ModePresentation | undefined {
  if (!isPlainRecord(value) || !hasOnlyKeys(value, MODE_KEYS)) return undefined;

  const id = value.id;
  const label = boundedText(value.label);
  const tagline = boundedText(value.tagline);
  if (typeof id !== "string" || !MODE_ID_PATTERN.test(id) || label === undefined || tagline === undefined) return undefined;

  const persona = value.persona;
  if (!isPlainRecord(persona) || !hasOnlyKeys(persona, PERSONA_KEYS)) return undefined;
  const personaName = boundedText(persona.name);
  const personaIcon = persona.icon;
  if (personaName === undefined || !isIconName(personaIcon)) return undefined;

  const emptyState = value.emptyState;
  if (!isPlainRecord(emptyState) || !hasOnlyKeys(emptyState, EMPTY_STATE_KEYS)) return undefined;
  const heading = boundedText(emptyState.heading);
  const body = boundedText(emptyState.body, MODE_BODY_MAX_LENGTH);
  const starters = validStarters(emptyState.starters);
  if (heading === undefined || body === undefined || starters === undefined) return undefined;

  const composer = value.composer;
  if (!isPlainRecord(composer) || !hasOnlyKeys(composer, COMPOSER_KEYS)) return undefined;
  const composerLabel = boundedText(composer.label);
  const ariaLabel = boundedText(composer.ariaLabel);
  const placeholder = boundedText(composer.placeholder);
  const hint = boundedText(composer.hint);
  const rawInputMode = composer.inputMode;
  let inputMode: "text" | "search" | undefined;
  if (rawInputMode !== undefined) {
    if (!isInputMode(rawInputMode)) return undefined;
    inputMode = rawInputMode;
  }
  if (composerLabel === undefined || ariaLabel === undefined || placeholder === undefined || hint === undefined) return undefined;

  const workspace = value.workspace;
  if (!isPlainRecord(workspace) || !hasOnlyKeys(workspace, WORKSPACE_KEYS)) return undefined;
  const regionLabel = boundedText(workspace.regionLabel);
  const reopenLabel = boundedText(workspace.reopenLabel);
  const returnedAnnouncement = boundedText(workspace.returnedAnnouncement);
  const readyAnnouncement = boundedText(workspace.readyAnnouncement);
  const workingStatus = boundedText(workspace.workingStatus);
  if (
    regionLabel === undefined ||
    reopenLabel === undefined ||
    returnedAnnouncement === undefined ||
    readyAnnouncement === undefined ||
    workingStatus === undefined
  )
    return undefined;

  let criteria: { regionLabel: string; editLabel: string } | undefined;
  const rawCriteria = value.criteria;
  if (rawCriteria !== undefined) {
    if (!isPlainRecord(rawCriteria) || !hasOnlyKeys(rawCriteria, CRITERIA_KEYS)) return undefined;
    const criteriaRegion = boundedText(rawCriteria.regionLabel);
    const editLabel = boundedText(rawCriteria.editLabel);
    if (criteriaRegion === undefined || editLabel === undefined) return undefined;
    criteria = { regionLabel: criteriaRegion, editLabel };
  }

  const presentation: ModePresentation = {
    id,
    label,
    persona: { name: personaName, icon: personaIcon },
    tagline,
    emptyState: { heading, body, starters },
    composer: {
      label: composerLabel,
      ariaLabel,
      placeholder,
      hint,
      ...(inputMode === undefined ? {} : { inputMode }),
    },
    workspace: { regionLabel, reopenLabel, returnedAnnouncement, readyAnnouncement, workingStatus },
    ...(criteria === undefined ? {} : { criteria }),
  };
  deepFreeze(presentation);
  return presentation;
}

/**
 * Monthly-stays issue 17 (ADR 0092, ADR 0077): the Notice to End copy, one source for the chat workspace and the standalone
 * page. The action, heading, confirm and back labels were proposed in the issue and are awaiting owner confirmation (Comments).
 */
export const GUEST_NOTICE_COPY = Object.freeze({
  action: "Give notice to end your stay",
  heading: "End your stay early",
  confirm: "Give notice",
  back: "Keep my stay",
  recordedBack: "Back to my stay",
  /** Issue 18 (proposed for owner confirmation, 8 Nov 2026): refusals and the typed-confirmation reply. */
  notExtended: "Giving notice applies to an Extended Stay. This is a Short Stay, so it cannot be ended early from here.",
  notVerified: "You can give notice once you have checked in at the property.",
  unavailable: "Notice to End is not available for this stay right now.",
  cardOpened: "Here are the terms for giving notice. Press Give notice on the card to confirm.",
  given: "Notice given. Your stay now ends on the new last night.",
  stale: "The notice terms have changed. Ask again to see the current terms.",
  newLastNight: "New last night",
  newCheckOut: "New checkout",
  refund: "Refund for paid nights after it",
  owed: "Still to pay before then",
  recordedHeading: "Notice given",
  recordedLead: "Your stay now ends on the new last night below. Refunds are paid by hand, as the terms say.",
});

/**
 * Monthly-stays issue 09 (ADR 0092 Extensions). Labels "Extend your stay" and "Request extension" are proposed for owner
 * confirmation (8 Nov 2026); every other string here is new and listed in the issue's Comments for the owner.
 */
export const GUEST_EXTENSION_COPY = Object.freeze({
  action: "Extend your stay",
  heading: "Extend your stay",
  confirm: "Request extension",
  back: "Not now",
  /** Refusals (a guest refusal, never an error): the reason names the one thing that stops the extension. */
  notExtended: "Extending applies to an Extended Stay. A Short Stay cannot be extended to 30 nights or more from here.",
  noticeInForce: "A Notice to End is in force, so this stay cannot be extended.",
  pending: "An extension request is already waiting for the Operator.",
  unavailable: "The unit is not available for every added night, so the stay cannot be extended.",
  inspection: "The inspection or Management Authority does not cover the new checkout, so the stay cannot be extended.",
  tooLong: "An Extended Stay is at most 180 nights in total, so the stay cannot be extended further.",
  notAvailable: "This stay cannot be extended right now.",
  cardOpened: "Here is the extension and what it adds. Press Request extension on the card to send it to the Operator. Nothing is agreed until the Operator approves.",
  requested: "Extension requested. The Operator will reply by the time shown below. Nothing is added until they approve.",
  approved: "Extension agreed. Your stay now ends on the new checkout.",
  declined: "The Operator could not extend your stay. Nothing has changed.",
  expired: "The Operator did not reply in time, so the extension was not made. Nothing has changed.",
  stale: "The extension terms have changed. Ask again to see the current terms.",
  addedNights: "Added nights",
  newCheckOut: "New checkout",
  addedAmount: "Added amount (paid as each period falls due)",
  dueDate: "Due date for the added period",
  respondBy: "Operator replies by",
});

export interface ExtensionFactsInput {
  readonly addedNights: number;
  readonly newCheckOut: string;
  readonly addedAmountKobo: number;
  /** The added period's due date: its Period Payment falls due 7 days before its first night (ADR 0092). */
  readonly periodDueDate: string;
}

export interface ExtensionFactRow {
  readonly key: "addedNights" | "newCheckOut" | "addedAmount" | "dueDate" | "respondBy";
  readonly label: string;
  readonly value: string;
  readonly raw: string;
}

/** The extension facts in one order for the page and the chat card (ADR 0077, 0080). `money` formats kobo for the surface. */
export function extensionFactRows(facts: ExtensionFactsInput, money: (kobo: number) => string, respondBy?: string): readonly ExtensionFactRow[] {
  return [
    { key: "addedNights", label: GUEST_EXTENSION_COPY.addedNights, value: `${facts.addedNights} ${facts.addedNights === 1 ? "night" : "nights"}`, raw: String(facts.addedNights) },
    { key: "newCheckOut", label: GUEST_EXTENSION_COPY.newCheckOut, value: formatGuestDate(facts.newCheckOut) ?? facts.newCheckOut, raw: facts.newCheckOut },
    { key: "addedAmount", label: GUEST_EXTENSION_COPY.addedAmount, value: money(facts.addedAmountKobo), raw: String(facts.addedAmountKobo) },
    { key: "dueDate", label: GUEST_EXTENSION_COPY.dueDate, value: formatGuestDate(facts.periodDueDate) ?? facts.periodDueDate, raw: facts.periodDueDate },
    ...(respondBy === undefined ? [] : [{ key: "respondBy" as const, label: GUEST_EXTENSION_COPY.respondBy, value: respondBy, raw: respondBy }]),
  ];
}

/** The Notice to End facts as the domain calculated them (issue 18 AC1): one helper for the page and the chat card. */
export interface NoticeFactsInput {
  readonly newLastNight: string;
  readonly newCheckOut: string;
  readonly refundKobo: number;
  readonly owedKobo: number;
}

/** One fact row: its copy label, the value shown, and the raw value a test or a hook reads. */
export interface NoticeFactRow {
  readonly key: "newLastNight" | "newCheckOut" | "refund" | "owed";
  readonly label: string;
  readonly value: string;
  readonly raw: string;
}

/** The four facts in the issue 17 order. `money` formats kobo for the surface that shows them. */
export const GUEST_SHELL_COPY = Object.freeze({
  navLabel: "Main",
  find: "Find",
  yourStays: "Your stays",
  yourPlans: "Your plans",
  account: "Account",
  help: "Help",
  badgeNeedsAction: (count: number): string => (count === 1 ? " needs your action" : " need your action"),
  askConcierge: "Ask the concierge",
  askTheseStays: "Ask about these stays",
  askThisStay: "Ask about this stay",
  askThisRequest: "Ask about this request",
  askThisPayment: "Ask about this payment",
  askYourStays: "Ask about your stays",
  askYourPlans: "Ask about your plans",
  askChangingStay: "Ask about changing this stay",
  closeTask: (title: string): string => `Close ${title}`,
});

export const GUEST_PLANS_COPY = Object.freeze({
  titleSingleDomain: "Your stays",
  titleMultiDomain: "Your plans",
  needsAction: "Needs your action",
  inProgress: "In progress",
  past: "Past",
  emptyTitle: "No stays yet",
  emptyBody: "Your Booking Requests, Conditional Booking Offers and confirmed Reservations will appear here.",
  emptyAction: "Find a stay",
  partialError: "Some items could not be loaded right now. Everything else is shown below.",
  signInButton: "Sign in",
});

export function noticeFactRows(facts: NoticeFactsInput, money: (kobo: number) => string): readonly NoticeFactRow[] {
  return [
    { key: "newLastNight", label: GUEST_NOTICE_COPY.newLastNight, value: formatGuestDate(facts.newLastNight) ?? facts.newLastNight, raw: facts.newLastNight },
    { key: "newCheckOut", label: GUEST_NOTICE_COPY.newCheckOut, value: formatGuestDate(facts.newCheckOut) ?? facts.newCheckOut, raw: facts.newCheckOut },
    { key: "refund", label: GUEST_NOTICE_COPY.refund, value: money(facts.refundKobo), raw: String(facts.refundKobo) },
    { key: "owed", label: GUEST_NOTICE_COPY.owed, value: money(facts.owedKobo), raw: String(facts.owedKobo) },
  ];
}
