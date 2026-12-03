/**
 * Server-side markup for the guest UI kit (guest-ui-consistency issue 02). One source per component: the standalone
 * pages call these helpers, and in the chat the typed catalogue renderers in shortlet-renderers.ts call the same helpers
 * from schema-validated props (ADR 0102), so chat and page share one markup source.
 * Styling lives in apps/web/src/shortlet-foundations.css (`ui-*`). Every value is escaped here; helpers never build URLs.
 */
import {
  COMMERCE_GUEST_COPY,
  GUEST_ACCOUNT_COPY,
  GUEST_DEMO_COPY,
  GUEST_FACT_LABELS,
  GUEST_MODE_CHOOSER,
  GUEST_REQUEST_EDIT_COPY,
  GUEST_PAYMENT_COPY,
  GUEST_GLOSSARY,
  GUEST_JOURNEY,
  GUEST_TASK_RAIL,
  GUEST_VERTICALS,
  UNIT_DETAIL_ABOUT_HEADING,
  GUEST_EXTENSION_COPY,
  GUEST_NOTICE_COPY,
  GUEST_PLANS_COPY,
  GUEST_SHELL_COPY,
  GUEST_MODES,
  commerceSoldBy,
  extensionFactRows,
  formatGuestDate,
  guestModeSwitchAnnouncement,
  noticeFactRows,
  type NoticeFactsInput,
  stayTotalLabel,
  type ModePresentation,
} from "../../web-agent/src/guest-content.js";
import { formatNgnKobo } from "../../web-agent/src/discovery-a2ui.js";
import {
  formatBookingDeadline,
  formatStayFoot,
  ticketDatePart,
  type BreakdownParts,
  type TicketDatePart,
  type TicketParts,
} from "../../web-agent/src/booking-presentation.js";
export type { TicketDatePart, TicketParts, BreakdownParts } from "../../web-agent/src/booking-presentation.js";
import {
  appBarHtml,
  escapeHtml,
  icon,
  statusBadge,
  type IconName,
} from "../../web/src/ui-kit.js";
export { appBarHtml, type AppBarInput } from "../../web/src/ui-kit.js";
import { MAX_TURN_TEXT_LENGTH } from "./turn-limits.js";
import {
  projectJourney,
  type GuestJourney,
  type JourneyStep,
  type JourneyStepState,
} from "./journey-rail.js";
import { guestStatusTone } from "./conversational-shell.js";
import type { RequestScreenContent } from "../../web-agent/src/request-presentation.js";
import type { ConfirmationContent } from "../../web-agent/src/confirmation-presentation.js";
import type { OfferScreenContent } from "../../web-agent/src/offer-presentation.js";
import type { PaymentScreenContent, PaymentMethodChoice } from "../../web-agent/src/payment-presentation.js";
import type { CommerceOfferPresentation } from "../../web-agent/src/commerce-presentation.js";
import type { AgentMarkPlacement, AgentMarkState } from "./agent-mark-state.js";
import type { ComposedPlanRows, PlanRow, PlanRowGroup } from "./assistant/plan-rows.js";

/** The absolute deadline in Africa/Lagos time (ADR 0078), without the "Pay by" prefix. */
export function formatWAT(iso: string): string {
  return formatBookingDeadline(iso).replace(/^Pay by /, "");
}

/** Whole minutes left until `deadlineIso` at `now`, never negative. */
export function minutesUntil(deadlineIso: string, now: Date): number {
  return Math.max(
    0,
    Math.ceil((Date.parse(deadlineIso) - now.getTime()) / 60_000),
  );
}

export interface StayTicketFacts {
  readonly unitTitle: string;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly nights: number;
  readonly guestCount?: number;
  /** Shown only when the policy projection supplies them (ADR 0031/0032); never a default. */
  readonly arrivalTime?: string;
  readonly checkoutTime?: string;
  readonly bookingReference?: string;
}

const CHECK_IN_LABEL = GUEST_FACT_LABELS.checkIn;
const CHECK_OUT_LABEL = GUEST_FACT_LABELS.checkOut;

function ticketDate(label: string, part: TicketDatePart, end: boolean): string {
  const time =
    part.datetime === undefined
      ? `<time>${escapeHtml(part.date)}</time>`
      : `<time datetime="${escapeHtml(part.datetime)}">${escapeHtml(part.date)}</time>`;
  return `<div class="ui-ticket__date${end ? " ui-ticket__date--end" : ""}"><span class="ui-ticket__label">${label}</span><span class="ui-ticket__day">${escapeHtml(part.day)}</span>${time}${part.time === undefined ? "" : `<span class="ui-ticket__time">${escapeHtml(part.time)}</span>`}</div>`;
}

export function ticketHtml(parts: TicketParts & { readonly eyebrow?: string }): string {
  return `<section class="ui-ticket" aria-label="Your stay"><div><p class="ui-ticket__eyebrow">${escapeHtml(parts.eyebrow ?? "Your stay")}</p><h2 class="ui-ticket__name">${escapeHtml(parts.title)}</h2></div><div class="ui-ticket__dates">${ticketDate(CHECK_IN_LABEL, parts.checkIn, false)}<span class="ui-ticket__arrow" aria-hidden="true">→</span>${ticketDate(CHECK_OUT_LABEL, parts.checkOut, true)}</div><p class="ui-ticket__foot">${escapeHtml(parts.foot)}</p></section>`;
}

export function stayTicketHtml(facts: StayTicketFacts): string {
  const part = (iso: string, time: string | undefined): TicketDatePart => ({ ...ticketDatePart(iso), ...(time === undefined ? {} : { time }) });
  return ticketHtml({
    title: facts.unitTitle,
    checkIn: part(facts.checkIn, facts.arrivalTime),
    checkOut: part(facts.checkOut, facts.checkoutTime),
    foot:
      formatStayFoot(facts.nights, facts.guestCount) +
      (facts.bookingReference === undefined
        ? ""
        : ` · Booking reference ${facts.bookingReference}`),
  });
}

export interface PriceBreakdownInput {
  readonly allInStayTotalKobo?: number;
  readonly refundableSecurityDepositKobo?: number;
  readonly amountDueNowKobo?: number;
  /** The payment the screen asks for now, when it differs from the total to complete the booking (issue 12). */
  readonly thisPaymentKobo?: number;
  readonly amountPaidKobo?: number;
  /** A condition tag above the total, for example "If your request is accepted". */
  readonly heading?: string;
  /** The total's own label; defaults to the All-In Stay Total. The unit detail names the stay here (issue 06). */
  readonly totalLabel?: string;
  readonly depositCollected?: boolean;
  /** The component the guest pays next, for example "stay payment · ₦370,000" (issue 09). */
  readonly next?: string;
  readonly band?: boolean;
}

export function breakdownHtml(parts: BreakdownParts & { readonly band?: boolean }): string {
  const money = (value: string): string =>
    `<span class="ui-price-breakdown__value">${escapeHtml(value)}</span>`;
  const total =
    parts.total === undefined
      ? ""
      : `<div><p class="ui-price-breakdown__label">${escapeHtml(parts.totalLabel ?? GUEST_FACT_LABELS.allInStayTotal)}</p><p class="ui-money-total">${escapeHtml(parts.total)}</p></div>`;
  const deposit =
    parts.deposit === undefined
      ? ""
      : `<p class="ui-price-breakdown__row">${parts.depositCollected ? `${GUEST_GLOSSARY.refundableSecurityDeposit} collected` : GUEST_FACT_LABELS.refundableSecurityDeposit}: ${money(parts.deposit)}</p>`;
  const due =
    parts.due === undefined
      ? ""
      : `<p class="ui-price-breakdown__due">${GUEST_FACT_LABELS.amountDueNow}: ${money(parts.due)}</p>`;
  const thisPayment = parts.thisPayment === undefined ? "" : `<p class="ui-price-breakdown__due">${GUEST_FACT_LABELS.thisPayment}: ${money(parts.thisPayment)}</p>`;
  const paid =
    parts.paid === undefined
      ? ""
      : `<p class="ui-price-breakdown__paid">${GUEST_FACT_LABELS.amountPaid}: ${money(parts.paid)}</p>`;
  const next =
    parts.next === undefined
      ? ""
      : `<p class="ui-price-breakdown__row payment-current-component">${GUEST_FACT_LABELS.nextPayment}: ${money(parts.next)}</p>`;
  const classes = parts.band ? "ui-price-breakdown ui-price-breakdown--band" : "ui-panel ui-price-breakdown";
  return `<section class="${classes}" aria-label="Price breakdown">${parts.condition ? `<p class="ui-price-breakdown__condition">${escapeHtml(parts.condition)}</p>` : ""}${total}${deposit}${due}${thisPayment}${paid}${next}</section>`;
}

/** ADR 0015: the All-In Stay Total leads, the deposit is separate, then one amount line. */
export function priceBreakdownHtml(input: PriceBreakdownInput): string {
  return breakdownHtml({
    ...(input.band ? { band: true } : {}),
    ...(input.depositCollected ? { depositCollected: true } : {}),
    ...(input.heading ? { condition: input.heading } : {}),
    ...(input.allInStayTotalKobo === undefined
      ? {}
      : { total: formatNgnKobo(input.allInStayTotalKobo) }),
    ...(input.totalLabel === undefined ? {} : { totalLabel: input.totalLabel }),
    ...(input.refundableSecurityDepositKobo === undefined ||
    input.refundableSecurityDepositKobo <= 0
      ? {}
      : { deposit: formatNgnKobo(input.refundableSecurityDepositKobo) }),
    ...(input.amountDueNowKobo === undefined
      ? {}
      : { due: formatNgnKobo(input.amountDueNowKobo) }),
    ...(input.thisPaymentKobo === undefined ? {} : { thisPayment: formatNgnKobo(input.thisPaymentKobo) }),
    ...(input.amountPaidKobo === undefined
      ? {}
      : { paid: formatNgnKobo(input.amountPaidKobo) }),
    ...(input.next === undefined ? {} : { next: input.next }),
  });
}

/** Issue 06: the unit-detail sheet's facility tiles (.ui-tiles), one markup source for the page and the chat. */
export function unitTilesHtml(
  tiles: readonly {
    readonly icon: "bed" | "bath" | "users";
    readonly text: string;
  }[],
): string {
  return `<ul class="ui-tiles" aria-label="Stay facts">${tiles.map((tile) => `<li class="ui-tiles__tile">${icon(tile.icon)}${escapeHtml(tile.text)}</li>`).join("")}</ul>`;
}

/** Issue 06: the un-quoted unit price, the labelled indicative nightly rate (ADR 0015). */
export function unitIndicativePriceHtml(nightlyKobo: number): string {
  return `<div class="unit-detail-price"><p class="ui-field__hint">Price per night (indicative)</p><p class="ui-money-total">${formatNgnKobo(nightlyKobo)} <span class="ui-money-metadata">per night · dates not yet quoted</span></p></div>`;
}

/** The unit sheet's neighbourhood-level where line (ADR 0066), one markup source for the page and the chat sheet. */
export function unitLocationHtml(where: string): string {
  return `<p class="unit-detail-location">${icon("pin")}${escapeHtml(where)}</p>`;
}

/** Weaver catalogues issue 05: the chat sheet's apartment title (the standalone page's title is its `h1`). */
export function unitTitleHtml(title: string): string {
  return `<h2 class="unit-detail-title">${escapeHtml(title)}</h2>`;
}

/** Issue 06: the unit sheet's "About" section (heading plus description), one markup source for both surfaces. */
export function unitAboutHtml(description: string): string {
  return `<h2 class="unit-detail-about-heading">${escapeHtml(UNIT_DETAIL_ABOUT_HEADING)}</h2><p class="unit-detail-description">${escapeHtml(description)}</p>`;
}

/** One deadline style for every screen: an absolute WAT time plus the time left (ADR 0078). */
export function deadlineBannerHtml(input: {
  readonly label: string;
  readonly deadlineIso: string;
  readonly now: Date;
  readonly countdown?: boolean;
  readonly consequence?: string;
}): string {
  const minutes = minutesUntil(input.deadlineIso, input.now);
  const remaining = `${minutes} ${minutes === 1 ? "minute" : "minutes"} left`;
  const deadline = `${escapeHtml(input.label)} <time datetime="${escapeHtml(input.deadlineIso)}">${escapeHtml(formatWAT(input.deadlineIso))}</time>`;
  return `<p class="ui-banner ui-banner--warning payment-deadline${input.countdown ? " offer-deadline" : ""}">${icon("clock")}<span>${input.countdown ? `<span class="waiting-deadline-time">${deadline}</span> · <span class="waiting-countdown">${remaining}</span>` : `${deadline} · ${remaining}`}${input.consequence ? `<br>${escapeHtml(input.consequence)}` : ""}</span></p>`;
}

/** Shared live/closed offer kit. No policy URL is synthesized from policy text (ADR-0075/0077). */
export function offerScreenHtml(
  content: OfferScreenContent,
  ticket: string,
  breakdown: string,
  options: { readonly headingTag?: "h1" | "h2" } = {},
): string {
  const headingTag = options.headingTag ?? "h1";
  const form = (
    path: string,
    label: string,
    primary: boolean,
    surfaceId?: string,
  ): string =>
    `<form method="post" action="${escapeHtml(path)}">${surfaceId === undefined ? "" : `<input type="hidden" name="surfaceId" value="${escapeHtml(surfaceId)}">`}<button class="ui-button ui-button--${primary ? "primary" : "secondary"}" type="submit">${escapeHtml(label)}</button></form>`;
  const live = content.state === "live";
  const banner = live
    ? deadlineBannerHtml({
        label: "Pay by",
        deadlineIso: content.deadlineIso,
        now: new Date(content.serverNow),
        countdown: true,
        consequence: content.consequence,
      })
    : content.state === "expired"
      ? `<p class="ui-banner ui-banner--neutral offer-deadline">${icon("clock")}<span>The deadline was <time datetime="${escapeHtml(content.deadlineIso)}">${escapeHtml(formatWAT(content.deadlineIso))}</time><br>${escapeHtml(content.consequence)}</span></p>`
      : "";
  const policies = live
    ? `<section class="ui-panel offer-policies" aria-label="Before you pay"><h2>Before you pay</h2><p>${escapeHtml(content.provider)}</p>${content.policies.map((section) => `<section><h3>${escapeHtml(section.heading)}</h3><ul>${section.items.map(text => `<li>${escapeHtml(text)}</li>`).join("")}</ul></section>`).join("")}${content.notes.map((text) => `<p>${escapeHtml(text)}</p>`).join("")}</section>`
    : "";
  const actions = content.accept
    ? `<div class="ui-action-bar ui-action-bar--sticky offer-actions"><div><strong>${escapeHtml(content.amount)}</strong><span class="ui-price-breakdown__label">${GUEST_FACT_LABELS.amountDueNow}</span></div>${form(content.accept.path, GUEST_PAYMENT_COPY.accept, true, content.accept.surfaceId)}</div>`
    : `<div class="offer-actions request-actions">${form(content.conversationPath, "Back to your conversation", true)}${content.searchPath ? form(content.searchPath, "Find other stays", false) : ""}</div>`;
  return `<section class="offer-screen" data-offer-state="${content.state}" data-server-now="${escapeHtml(content.serverNow)}"><header class="request-head offer-head" data-page="booking-record"><p class="ui-eyebrow">Conditional Booking Offer</p><${headingTag}>${escapeHtml(content.title)}</${headingTag}><span class="ui-status ui-status--${live ? "success" : content.state === "expired" || content.state === "closed" ? "danger" : "warning"}">${escapeHtml(content.status)}</span></header>${banner}${ticket}${live ? breakdown : ""}${policies}${content.steps.length ? `<section class="ui-panel"><h2>What happens next</h2>${stepsHtml(content.steps)}</section>` : ""}${actions}</section>`;
}

/**
 * Issue 09: the one payment layout. Head with a status pill, then the banner, ticket, breakdown, the screen's own
 * sections and the actions. Every slot is markup from this kit, never artifact-supplied HTML.
 */
export function paymentLayoutHtml(input: {
  readonly state: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly tone: KitStatusTone;
  readonly status?: string;
  readonly banner?: string;
  readonly ticket?: string;
  readonly breakdown?: string;
  readonly sections?: readonly string[];
  readonly actions?: string;
  readonly serverNow?: string;
  readonly headingTag?: "h1" | "h2";
}): string {
  const headingTag = input.headingTag ?? "h1";
  const actions =
    input.actions === undefined || input.actions === ""
      ? ""
      : `<div class="payment-actions ui-action-bar ui-action-bar--sticky">${input.actions}</div>`;
  return `<section class="payment-screen" data-payment-state="${escapeHtml(input.state)}"${input.serverNow === undefined ? "" : ` data-server-now="${escapeHtml(input.serverNow)}"`}><header class="request-head payment-head" data-page="booking-record"><p class="ui-eyebrow">${escapeHtml(input.eyebrow)}</p><${headingTag}>${escapeHtml(input.title)}</${headingTag}>${input.status === undefined ? "" : statusHtml(input.tone, input.status)}</header>${input.banner ?? ""}${input.ticket ?? ""}${input.breakdown ?? ""}${(input.sections ?? []).join("")}${actions}</section>`;
}

/** The chat's and the payment page's shared screen: the deadline banner, steps and the explanation (ADR 0078). */
export function paymentScreenHtml(
  content: PaymentScreenContent,
  ticket: string,
  breakdown: string,
  slots: {
    readonly sections?: string;
    readonly actions?: string;
    readonly countdown?: boolean;
    readonly headingTag?: "h1" | "h2";
  },
): string {
  const banner =
    content.deadlineIso === undefined
      ? ""
      : deadlineBannerHtml({
          label: "Pay by",
          deadlineIso: content.deadlineIso,
          now: new Date(content.serverNow),
          ...(slots.countdown ? { countdown: true } : {}),
        });
  return paymentLayoutHtml({
    state: content.state,
    eyebrow: "Booking payment",
    title: content.title,
    tone: content.tone,
    status: content.status,
    banner,
    ticket,
    breakdown,
    sections: [
      ...(content.schedule ? [`${content.schedule.currentPeriod === undefined ? "" : `<p>${escapeHtml(content.schedule.currentPeriod)}</p>`}${paymentScheduleHtml(content.schedule)}`] : []),
      `<p class="payment-explanation">${escapeHtml(content.explanation)}</p>`,
      ...(content.choice ? [paymentChoiceHtml(content.choice)] : slots.sections === undefined ? [] : [slots.sections]),
      ...(content.steps.length
        ? [
            `<section class="ui-panel payment-steps"><h2>What happens next</h2>${stepsHtml(content.steps)}</section>`,
          ]
        : []),
    ],
    actions: content.choice ? "" : slots.actions ?? "",
    serverNow: content.serverNow,
    ...(slots.headingTag === undefined ? {} : { headingTag: slots.headingTag }),
  });
}

/** All available payment methods use one native radio group and command dispatch (ADR 0080). */
export function paymentChoiceHtml(input: PaymentMethodChoice): string {
  const method = (value: string, label: string, help: string, checked = false) => `<label><input type="radio" name="method" value="${value}"${checked ? " checked" : ""} aria-labelledby="method-${value}-label" aria-describedby="method-${value}-help"><span class="ui-field"><strong id="method-${value}-label">${escapeHtml(label)}</strong><span id="method-${value}-help" class="ui-field__hint">${escapeHtml(help)}</span></span></label>`;
  const methods = `<fieldset class="ui-segmented payment-choice-methods"><legend class="ui-sr-only">Payment method</legend>${method("card", GUEST_PAYMENT_COPY.card, GUEST_PAYMENT_COPY.cardHelp, true)}${input.providerTransfer ? method("bank_transfer", GUEST_PAYMENT_COPY.transfer, GUEST_PAYMENT_COPY.transferHelp) : ""}${input.manualAction ? method("manual_transfer", GUEST_PAYMENT_COPY.manual, GUEST_PAYMENT_COPY.manualHelp) : ""}</fieldset>`;
  return `<form method="post" action="${escapeHtml(input.action)}" class="payment-choice-form"><section class="ui-panel payment-choice" aria-label="Choose how to pay"><h2>How would you like to pay?</h2>${methods}</section><div class="payment-actions ui-action-bar ui-action-bar--sticky"><button class="ui-button ui-button--primary ui-button--block" type="submit">Continue to stay payment · ${escapeHtml(input.amount)}</button></div></form>`;
}

/** The bank-transfer details in one card (account number with its copy button, exact amount, booking-only note). */
export function bankDetailsCardHtml(
  input: BankDetailsInput,
  notes: readonly string[],
): string {
  return `<section class="ui-panel bank-details" aria-label="Transfer details">${bankDetailsHtml(input)}${notes.map((note) => `<p class="ui-field__hint">${escapeHtml(note)}</p>`).join("")}</section>`;
}

/** A receipt or transfer summary card: label and value rows. */
export function transferSummaryHtml(
  rows: readonly {
    readonly label: string;
    readonly value: string;
    readonly mono?: boolean;
  }[],
): string {
  return `<section class="ui-panel transfer-summary" aria-label="Your transfer"><dl class="ui-facts ui-facts--stacked">${rows.map((row) => `<dt>${escapeHtml(row.label)}</dt><dd${row.mono ? ' class="transfer-reference"' : ""}>${escapeHtml(row.value)}</dd>`).join("")}</dl></section>`;
}

/** The receipt upload: a real file input inside a `.ui-upload` label; the form and limits are the existing ones. */
export function uploadCardHtml(input: {
  readonly action: string;
  readonly limitMb: number;
}): string {
  return `<form method="post" action="${escapeHtml(input.action)}" enctype="multipart/form-data" class="ui-stack"><label class="ui-upload" for="receipt">${icon("upload")}<span>Transfer receipt (photo or PDF, up to ${input.limitMb} MB)<input id="receipt" name="receipt" type="file" accept="image/jpeg,image/png,application/pdf" required></span></label><button class="ui-button ui-button--primary ui-button--block" type="submit">Upload receipt</button></form>`;
}

/** A banner for a payment outcome: danger for no reservation, neutral for waiting states, success when received. */
export function paymentOutcomeBannerHtml(
  tone: "danger" | "neutral" | "success",
  text: string,
  at?: { readonly label: string; readonly iso: string },
): string {
  const time =
    at === undefined
      ? ""
      : `${escapeHtml(at.label)} <time datetime="${escapeHtml(at.iso)}">${escapeHtml(formatWAT(at.iso))}</time>`;
  return `<p class="ui-banner ui-banner--${tone}"${tone === "danger" ? ' role="alert"' : ""}>${icon(tone === "danger" ? "alert" : tone === "success" ? "check" : "clock")}<span>${time}${time && text ? "<br>" : ""}${escapeHtml(text)}</span></p>`;
}

/** The recovery actions after a payment closes with no Reservation. */
export function paymentRecoveryActionsHtml(conversationHref: string): string {
  return `<a class="ui-button ui-button--primary ui-button--block" href="${escapeHtml(conversationHref)}">Back to your conversation</a><a class="ui-button ui-button--secondary ui-button--block" href="/stays/search">Find other stays</a>`;
}

/** "What happens next": a plain numbered list. */
export function stepsHtml(items: readonly string[], options?: { readonly compact?: boolean }): string {
  const cls = options?.compact ? "ui-steps ui-steps--compact" : "ui-steps";
  return `<ol class="${cls}">${items.map((item, index) => `<li><span class="ui-steps__number">${index + 1}</span><span>${escapeHtml(item)}</span></li>`).join("")}</ol>`;
}

/** Issue 10: the confirmation uses the same kit sections on the page and in the workspace. */
/**
 * Issue 18 (ADR 0060, 0077, 0080): the Notice to End block on a confirmed booking in the chat. A recorded notice shows the page's
 * facts; otherwise the button opens the notice card through the assistant (the client wires `data-notice-open`).
 */
/**
 * Monthly-stays issue 09 (ADR 0092 Extensions, ADR 0077, 0080): the extension block on a confirmed booking in the chat. The button
 * opens the card through the assistant; a request awaiting the Operator shows the same facts the card showed, and its reply time.
 */
export function confirmationExtensionHtml(extension: NonNullable<ConfirmationContent["extension"]>): string {
  const outcome = extension.outcome === undefined ? "" : `<p data-extension-outcome="${escapeHtml(extension.outcome)}">${escapeHtml(GUEST_EXTENSION_COPY[extension.outcome])}</p>`;
  if (extension.requested) {
    const rows = extensionFactRows(extension.requested.facts, formatNgnKobo, formatWAT(extension.requested.respondBy));
    return `<section class="ui-panel" aria-labelledby="extension-requested-heading" data-extension-requested><h2 id="extension-requested-heading">${escapeHtml(GUEST_EXTENSION_COPY.heading)}</h2><p>${escapeHtml(GUEST_EXTENSION_COPY.requested)}</p>${extensionFactsDlHtml(rows)}</section>`;
  }
  const button = extension.offered ? `<div class="request-actions"><button class="ui-button ui-button--secondary ui-button--block" type="button" data-extension-open>${escapeHtml(GUEST_EXTENSION_COPY.action)}</button></div>` : "";
  return `<section class="ui-panel" aria-labelledby="extension-heading" data-extension-step><h2 id="extension-heading">${escapeHtml(GUEST_EXTENSION_COPY.heading)}</h2>${outcome}${button}</section>`;
}

function extensionFactsDlHtml(rows: readonly { readonly key: string; readonly label: string; readonly value: string }[]): string {
  return `<dl class="ui-facts ui-facts--stacked">${rows.map((row) => `<dt>${escapeHtml(row.label)}</dt><dd data-extension-fact="${escapeHtml(row.key)}">${escapeHtml(row.value)}</dd>`).join("")}</dl>`;
}

export function confirmationNoticeHtml(notice: NonNullable<ConfirmationContent["notice"]>): string {
  if (notice.kind === "action") return `<div class="request-actions"><button class="ui-button ui-button--secondary ui-button--block" type="button" data-notice-open>${escapeHtml(GUEST_NOTICE_COPY.action)}</button></div>`;
  return `<section class="ui-panel" aria-labelledby="notice-recorded-heading" data-notice-recorded><h2 id="notice-recorded-heading">${escapeHtml(GUEST_NOTICE_COPY.recordedHeading)}</h2><p>${escapeHtml(GUEST_NOTICE_COPY.recordedLead)}</p>${noticeFactsDlHtml(notice.facts)}</section>`;
}

export function confirmationScreenHtml(
  content: ConfirmationContent,
  ticket: string,
  breakdown: string,
): string {
  return `<section class="confirmed-screen"><header class="ui-page__header request-head" data-page="booking-record"><p class="ui-eyebrow">Your booking</p><h2>Reservation confirmed</h2>${statusHtml("success", "Stay payment verified")}</header>${ticket}${breakdown}${content.notice ? confirmationNoticeHtml(content.notice) : ""}${content.extension ? confirmationExtensionHtml(content.extension) : ""}<div class="confirmation-reference"><dl class="ui-facts ui-facts--stacked"><dt>Booking reference</dt><dd>${escapeHtml(content.bookingReference)}</dd></dl></div><section class="ui-panel request-next" aria-label="Before you arrive"><h2>Before you arrive</h2>${stepsHtml(content.steps)}<a class="ui-button ui-button--primary ui-button--block" href="${escapeHtml(content.conversationHref)}">Ask about arrival</a></section><div class="request-actions">${content.scheduleHref ? `<a class="ui-button ui-button--secondary ui-button--block" href="${escapeHtml(content.scheduleHref)}">View payment schedule</a>` : ""}</div><details class="ui-panel booking-details" id="booking-details"><summary class="ui-button ui-button--secondary ui-button--block">Full contract terms</summary><p>${escapeHtml(content.details)}</p></details></section>`;
}

/** Issue 08: the sign-in offer. The email is the contact already given, and `returnPath` is the screen to come back to. */
export interface SignInOfferContent {
  readonly email: string;
  readonly returnPath: string;
}

/**
 * Issue 08 (ADR 0085, an offer and never a gate): a plain form to the account sign-in page (ADR 0080), shown beside the request
 * sent and booking confirmed screens. The page and the chat workspace both render it from here, so the two read the same.
 */
export function signInOfferHtml(content: SignInOfferContent): string {
  return `<section class="ui-panel" data-sign-in-offer aria-labelledby="sign-in-offer-title"><h2 id="sign-in-offer-title">${escapeHtml(GUEST_ACCOUNT_COPY.offerTitle)}</h2><p>${escapeHtml(GUEST_ACCOUNT_COPY.offerIntro)}</p><form method="post" action="/account/sign-in"><div class="ui-field"><label class="ui-field__label" for="sign-in-offer-email">${escapeHtml(GUEST_ACCOUNT_COPY.emailLabel)}</label><input id="sign-in-offer-email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" maxlength="254" required value="${escapeHtml(content.email)}"></div><input type="hidden" name="return" value="${escapeHtml(content.returnPath)}"><button class="ui-button ui-button--secondary ui-button--block" type="submit">${escapeHtml(GUEST_ACCOUNT_COPY.offerButton)}</button></form></section>`;
}

/** Issue 07: one request screen layout. Slots receive only markup from this kit, never artifact-supplied HTML. */
/** Demo-launch issue 12 (ADR 0092): the Extended Stay schedule, shown under the amount it explains, in existing kit panel markup. */
function paymentScheduleHtml(schedule: { readonly heading: string; readonly periods: readonly string[]; readonly firstPeriodOnly: string }): string {
  const periods = schedule.periods.map((text) => `<li>${escapeHtml(text)}</li>`).join("");
  return `<section class="ui-panel" aria-label="${escapeHtml(schedule.heading)}"><h2>${escapeHtml(schedule.heading)}</h2><p>${escapeHtml(schedule.firstPeriodOnly)}</p><ol>${periods}</ol></section>`;
}

export function requestScreenHtml(
  content: RequestScreenContent,
  ticket: string,
  breakdown: string,
  actionTotal?: string,
): string {
  const form = (
    action: RequestScreenContent["primary"],
    primary: boolean,
  ): string =>
    `<form method="post" action="${escapeHtml(action.path)}">${action.surfaceId === undefined ? "" : `<input type="hidden" name="surfaceId" value="${escapeHtml(action.surfaceId)}">`}<button class="ui-button ui-button--${primary ? "primary" : "secondary"} ui-button--block" type="submit"${action.surfaceId === "" ? " disabled" : ""}>${escapeHtml(action.label)}</button></form>`;
  const who =
    content.guests === undefined
      ? ""
      : `<section class="ui-panel request-guests" aria-label="Who's staying"><h2>Who's staying</h2><dl class="ui-facts ui-facts--stacked"><dt>Guests</dt><dd>${escapeHtml(content.guests)}</dd>${content.selfBooking === undefined ? "" : `<dt>You're booking for yourself</dt><dd>${content.selfBooking ? "Yes" : "No"}</dd>`}</dl>${content.changeHref === undefined ? "" : `<a class="ui-link" href="${escapeHtml(content.changeHref)}">Change dates or guests${icon("arrow-right")}</a>`}</section>`;
  const edit = content.edit;
  const editor = edit === undefined ? "" : `<section class="ui-panel request-edit"><h2>${GUEST_REQUEST_EDIT_COPY.heading}</h2>${edit.error ? `<p id="request-edit-error" class="ui-field__error" role="alert">${escapeHtml(edit.error)}</p>` : ""}<form class="ui-field" method="post" action="${escapeHtml(edit.route)}"><input type="hidden" name="surfaceId" value="${escapeHtml(content.primary.surfaceId ?? "")}"><details${edit.error ? " open" : ""}><summary class="ui-button ui-button--secondary">${GUEST_REQUEST_EDIT_COPY.dates}</summary><div class="ui-field"><label for="request-check-in">${GUEST_FACT_LABELS.checkIn}</label><input id="request-check-in" type="date" name="checkIn" value="${escapeHtml(edit.entered?.checkIn ?? edit.checkIn)}"${edit.error ? ' aria-invalid="true" aria-describedby="request-edit-error"' : ""} required></div><div class="ui-field"><label for="request-check-out">${GUEST_FACT_LABELS.checkOut}</label><input id="request-check-out" type="date" name="checkOut" value="${escapeHtml(edit.entered?.checkOut ?? edit.checkOut)}"${edit.error ? ' aria-invalid="true" aria-describedby="request-edit-error"' : ""} required></div></details><details${edit.error ? " open" : ""}><summary class="ui-button ui-button--secondary">${GUEST_REQUEST_EDIT_COPY.guests}</summary><div class="ui-field"><label for="request-party-size">${GUEST_REQUEST_EDIT_COPY.guestCount}</label><input id="request-party-size" type="number" name="partySize" value="${escapeHtml(edit.entered?.partySize ?? String(edit.partySize))}"${edit.error ? ' aria-invalid="true" aria-describedby="request-edit-error"' : ""} min="1" required></div></details><button class="ui-button ui-button--secondary ui-button--block" type="submit">${GUEST_REQUEST_EDIT_COPY.save}</button></form><a class="ui-button ui-button--secondary ui-button--block" href="${escapeHtml(edit.contactHref)}">${GUEST_REQUEST_EDIT_COPY.phone}</a></section>`;
  const banner =
    content.banner === undefined
      ? ""
      : `<p class="ui-banner ui-banner--neutral">${icon("info")}<span>${escapeHtml(content.banner)}</span></p>`;
  const deadline =
    content.deadline === undefined
      ? ""
      : `<p class="request-deadline"><time class="waiting-deadline-time" datetime="${escapeHtml(content.deadline.iso)}">${escapeHtml(content.deadline.text)}</time><span class="waiting-countdown"></span></p>`;
  const editable = content.state === "draft" || content.state === "review";
  const sum =
    editable && actionTotal !== undefined
      ? `<p class="ui-action-bar__sum"><strong>${escapeHtml(actionTotal)}</strong><span class="ui-money-metadata">${GUEST_GLOSSARY.allInStayTotal}</span></p>`
      : "";
  return `<section class="request-screen" data-request-state="${content.state}"><header class="ui-page__header request-head" data-page="booking-record"><p class="ui-eyebrow">${GUEST_GLOSSARY.bookingRequest}</p><h2>${escapeHtml(content.title)}</h2>${statusHtml(content.tone, content.status)}</header>${banner}<div class="request-ticket">${ticket}</div>${who}${editor}<div class="request-breakdown">${breakdown}</div>${content.schedule === undefined ? "" : paymentScheduleHtml(content.schedule)}${content.provider === undefined ? "" : `<p class="request-provider">${escapeHtml(content.provider)}</p>`}${content.sentAt === undefined ? "" : `<p class="ui-field__hint">${escapeHtml(content.sentAt)}</p>`}${deadline}<section class="ui-panel request-next"><h2>What happens next</h2>${stepsHtml(content.steps)}</section>${content.notes.length ? `<div class="request-notes">${content.notes.map((note) => `<p>${escapeHtml(note)}</p>`).join("")}</div>` : ""}<div class="request-actions${editable ? " ui-action-bar ui-action-bar--sticky" : ""}">${sum}${form(content.primary, true)}${content.secondary === undefined ? "" : form(content.secondary, false)}</div></section>`;
}

export type KitStatusTone = "success" | "warning" | "danger" | "neutral";

export function statusHtml(tone: KitStatusTone, text: string): string {
  return statusBadge(text, tone);
}

/**
 * Store and offer pages consume the same bounded offer presentation used by the Commerce chat tool (ADR 0077).
 * `href` links the card to its offer page on a store page. On the offer page itself (`null`) the card has no
 * link back and no "View offer" action: the page's next step is the chat link beneath it.
 */
export function commerceOfferHtml(offer: CommerceOfferPresentation, href: string | null, options: { readonly omitHeading?: boolean } = {}): string {
  const title = href === null ? escapeHtml(offer.productName) : `<a class="ui-link" href="${escapeHtml(href)}">${escapeHtml(offer.productName)}</a>`;
  // A page that already shows the product name in its own heading omits the card heading.
  const heading = options.omitHeading ? "" : `<h2>${title}</h2>`;
  const action = href === null ? "" : `<a class="ui-button ui-button--primary ui-button--block" href="${escapeHtml(href)}">${COMMERCE_GUEST_COPY.viewOffer}</a>`;
  return `<article class="ui-panel" data-commerce-offer="${escapeHtml(offer.offerId)}">${heading}<p class="ui-field__hint">${escapeHtml(offer.category)}</p><p class="ui-field__hint">${escapeHtml(commerceSoldBy(offer.merchantName, offer.storeName))}</p><p>${escapeHtml(offer.description)}</p><p class="ui-money-total">${formatNgnKobo(offer.priceKobo)}</p><p class="ui-field__hint">${escapeHtml(String(offer.stock))} ${COMMERCE_GUEST_COPY.available}</p>${action}</article>`;
}

// Hidden until /payment.js reveals it: without JavaScript the account number stays plain, selectable text (ADR 0080).
export function copyAccountNumberHtml(accountNumber: string): string {
  return ` <button class="ui-button ui-button--secondary transfer-copy" type="button" data-copy-text="${escapeHtml(accountNumber)}" hidden>Copy account number</button><span class="ui-field__hint transfer-copy-status" role="status" data-copy-status></span>`;
}

export interface BankDetailsInput {
  readonly bankName: string;
  readonly accountName?: string;
  readonly accountNumber: string;
  readonly amountKobo: number;
  readonly bookingReference?: string;
}

export function bankDetailsHtml(input: BankDetailsInput): string {
  return `<dl class="ui-facts ui-facts--stacked"><dt>Bank</dt><dd>${escapeHtml(input.bankName)}</dd>${input.accountName === undefined ? "" : `<dt>Account name</dt><dd>${escapeHtml(input.accountName)}</dd>`}<dt>Account number</dt><dd class="transfer-account">${escapeHtml(input.accountNumber)}${copyAccountNumberHtml(input.accountNumber)}</dd><dt>Exact amount</dt><dd class="ui-money-total">${formatNgnKobo(input.amountKobo)}</dd>${input.bookingReference === undefined ? "" : `<dt>Booking reference</dt><dd class="transfer-reference">${escapeHtml(input.bookingReference)}</dd>`}</dl>`;
}

/** Display text for a stay card or result row. The chat organizer builds it from label-prefixed Texts, the pages from the projection. */
export interface StayCardParts {
  /** A route the caller has already validated; escaped here, never built here. */
  readonly href: string;
  readonly title: string;
  /** Neighbourhood-level only (ADR 0066). */
  readonly where: string;
  readonly facts: readonly {
    readonly icon: "bed" | "bath" | "users";
    readonly text: string;
  }[];
  /** The money figure, then its label (ADR 0015: the All-In Stay Total leads). */
  readonly total: string;
  readonly totalLabel: string;
  /** The deposit amount alone; rendered as "+ <amount> Refundable Security Deposit (separate)". */
  readonly deposit?: string;
  /** A photo URL the caller already routed through the no-referrer photo proxy (ADR 0075). */
  readonly photoSrc?: string;
  /** How many photos the stay has; two or more show the "1 / N" badge over the photo. */
  readonly photoCount?: number;
  /** ADR 0105: the staging demo labels every synthetic stay with the "Demo listing" chip. */
  readonly demoListing?: boolean;
}

/** The "Demo listing" chip (ADR 0105): one helper for the chat card, the results page and the unit detail. */
export function demoListingChipHtml(): string {
  return `<span class="ui-chip ui-chip--demo" data-demo-listing>${escapeHtml(GUEST_FACT_LABELS.demoListing)}</span>`;
}

/** The staging demo banner, inserted once after the body tag of every guest page (ADR 0105). */
export function demoBannerHtml(): string {
  return `<div role="note" data-demo-banner class="ui-banner ui-banner--neutral"><span class="demo-banner__full">${escapeHtml(GUEST_DEMO_COPY.banner)}</span><details class="demo-banner-disclosure"><summary class="demo-banner-disclosure__summary"><span>${escapeHtml(GUEST_DEMO_COPY.notice)}</span><span class="demo-banner-disclosure__hint" aria-hidden="true">Details</span></summary><p class="demo-banner-disclosure__body">${escapeHtml(GUEST_DEMO_COPY.testPayments)}</p></details></div>`;
}

export function withDemoBanner(html: string): string {
  // The landing page already carries the demo notice in its hero (data-landing-demo); a second banner would repeat it.
  if (html.includes("data-landing-demo")) return html;
  return html.replace(/<body\b[^>]*>/i, (body) => `${body}${demoBannerHtml()}`);
}

function photoCountHtml(count: number | undefined): string {
  if (count === undefined || !Number.isInteger(count) || count < 2) return "";
  return `<span class="ui-stay-card__count">${icon("grid")}<span aria-hidden="true">1 / ${count}</span><span class="ui-sr-only">${count} photos</span></span>`;
}

function stayPhotoHtml(parts: StayCardParts): string {
  const demoLabel = parts.demoListing === true ? `<span class="ui-stay-card__label">${demoListingChipHtml()}</span>` : "";
  return parts.photoSrc === undefined
    ? `<div class="ui-stay-card__photo ui-stay-card__photo--empty" role="img" aria-label="Photos are not available for ${escapeHtml(parts.title)}">${icon("photo")}Photos not available</div>`
    : `<div class="ui-stay-card__media"><img class="ui-stay-card__photo" src="${escapeHtml(parts.photoSrc)}" alt="Photo of ${escapeHtml(parts.title)}" width="800" height="600" loading="lazy" decoding="async" referrerpolicy="no-referrer">${demoLabel}${photoCountHtml(parts.photoCount)}</div>`;
}

/** What is inside a stay card; the chat puts this inside Weaver's Card element, the pages inside an article. */
export function stayCardInnerHtml(parts: StayCardParts): string {
  const href = escapeHtml(parts.href);
  const facts = parts.facts
    .map(
      (fact) =>
        `<span class="ui-fact">${icon(fact.icon)}${escapeHtml(fact.text)}</span>`,
    )
    .join("");
  const deposit =
    parts.deposit === undefined
      ? ""
      : `<p class="ui-money-metadata">+ ${escapeHtml(parts.deposit)} ${GUEST_FACT_LABELS.refundableSecurityDeposit}</p>`;
  const bodyDemo = parts.photoSrc === undefined && parts.demoListing === true ? `<span class="ui-stay-card__label">${demoListingChipHtml()}</span>` : "";
  return `${stayPhotoHtml(parts)}<div class="ui-stay-card__body">${bodyDemo}<p class="ui-stay-card__where">${icon("pin")}${escapeHtml(parts.where)}</p><h2 class="ui-stay-card__title"><a href="${href}">${escapeHtml(parts.title)}</a></h2><div class="ui-stay-card__facts" aria-label="Stay facts">${facts}</div><div class="ui-stay-card__total"><p class="ui-money-total">${escapeHtml(parts.total)}</p><p class="ui-money-metadata">${escapeHtml(parts.totalLabel)}</p>${deposit}</div><a class="ui-button ui-button--primary ui-button--block ui-stay-card__view" href="${href}">${GUEST_GLOSSARY.viewUnit}<span class="ui-sr-only">: ${escapeHtml(parts.title)}</span></a></div>`;
}

export function stayCardPartsHtml(
  parts: StayCardParts,
  unitId?: string,
): string {
  return `<article class="ui-stay-card"${unitId === undefined ? "" : ` data-unit-id="${escapeHtml(unitId)}"`}>${stayCardInnerHtml(parts)}</article>`;
}

/** The compact result row: thumbnail, title, the All-In Stay Total with its label, and a chevron. */
export function resultRowPartsHtml(parts: StayCardParts): string {
  const thumb =
    parts.photoSrc === undefined
      ? icon("photo")
      : `<img src="${escapeHtml(parts.photoSrc)}" alt="" width="64" height="64" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
  return `<a class="ui-result-row" href="${escapeHtml(parts.href)}"><span class="ui-result-row__thumb">${thumb}</span><span class="ui-result-row__body"><span class="ui-result-row__title">${escapeHtml(parts.title)}</span><span class="ui-result-row__price">${escapeHtml(parts.total)} <span>${escapeHtml(parts.totalLabel)}</span></span></span>${icon("chevron-right")}</a>`;
}

/** A search result as the pages know it (the projection), before it is turned into display text. */
export interface StayPreview {
  readonly href: string;
  readonly title: string;
  readonly neighbourhood: string;
  readonly city: string;
  readonly bedrooms: number | null;
  readonly bathrooms: number;
  readonly capacity: number;
  /** All-In Stay Total, or null when not yet quoted. */
  readonly allInStayTotalKobo: number | null;
  readonly nightlyKobo: number;
  readonly refundableSecurityDepositKobo: number;
  readonly nights?: number;
  readonly photoSrc?: string;
  readonly photoCount?: number;
  readonly unitId?: string;
  /** ADR 0105: true only while the staging demo is on. */
  readonly demoListing?: boolean;
}

export function stayCardParts(preview: StayPreview): StayCardParts {
  return {
    href: preview.href,
    title: preview.title,
    where: `${preview.neighbourhood}, ${preview.city}`,
    facts: [
      ...(preview.bedrooms === null
        ? []
        : [
            {
              icon: "bed" as const,
              text: `${preview.bedrooms} ${preview.bedrooms === 1 ? "bedroom" : "bedrooms"}`,
            },
          ]),
      {
        icon: "bath",
        text: `${preview.bathrooms} ${preview.bathrooms === 1 ? "bathroom" : "bathrooms"}`,
      },
      { icon: "users", text: `Sleeps ${preview.capacity}` },
    ],
    total: formatNgnKobo(preview.allInStayTotalKobo ?? preview.nightlyKobo),
    totalLabel: stayTotalLabel(
      preview.allInStayTotalKobo !== null,
      preview.nights,
    ),
    ...(preview.refundableSecurityDepositKobo > 0
      ? { deposit: formatNgnKobo(preview.refundableSecurityDepositKobo) }
      : {}),
    ...(preview.photoSrc === undefined ? {} : { photoSrc: preview.photoSrc }),
    ...(preview.photoCount === undefined
      ? {}
      : { photoCount: preview.photoCount }),
    ...(preview.demoListing === true ? { demoListing: true } : {}),
  };
}

export function stayCardHtml(preview: StayPreview): string {
  return stayCardPartsHtml(stayCardParts(preview), preview.unitId);
}

export function resultRowHtml(preview: StayPreview): string {
  return resultRowPartsHtml(stayCardParts(preview));
}

const JOURNEY_STATE_TEXT: Readonly<Record<JourneyStepState, string>> = {
  done: "completed",
  current: "current step",
  failed: "not completed",
  upcoming: "not started",
};

/** The journey rail from the server's projection; `data-state` is the contract shared with the chat's rail. */
export function railHtml(journey: GuestJourney | undefined): string {
  if (!journey) return "";
  const currentIndex = Math.max(
    0,
    journey.steps.findIndex((step) => step.state === "current" || step.state === "failed"),
  );
  const activeStep = journey.steps[currentIndex] ?? journey.steps[0]!;
  const compactBar = journey.steps
    .map((step) => {
      const cls = step.state === "done" ? "is-done" : step.state === "failed" ? "is-failed" : step.state === "current" ? "is-now" : "";
      return `<span${cls ? ` class="${cls}"` : ""}></span>`;
    })
    .join("");
  const compact = `<div class="ui-rail-nav__compact"><b>Step ${currentIndex + 1} of ${journey.steps.length}</b> · <span>${escapeHtml(activeStep.label)}</span><span class="ui-rail-nav__bar" aria-hidden="true">${compactBar}</span></div>`;
  const steps = journey.steps
    .map((step) => {
      const tone =
        step.state === "failed" ? guestStatusTone(step.label) : undefined;
      return `<li data-step="${step.id}" data-state="${step.state}"${tone === undefined ? "" : ` data-tone="${tone}"`}${step.state === "current" ? ' aria-current="step"' : ""}>${escapeHtml(step.label)}<span class="ui-sr-only"> (${JOURNEY_STATE_TEXT[step.state]})</span></li>`;
    })
    .join("");
  return `<nav class="ui-rail-nav" aria-label="${GUEST_JOURNEY.railLabel}">${compact}<ol class="ui-rail">${steps}</ol></nav>`;
}

const BACK_LABEL = "Back to your conversation";

/**
 * The frame every standalone guest page shares: the top bar (back to this page's own conversation, or to "/" when it has
 * none) and the journey rail. The rail is the server's projection for the thread, or the one step a public page is on.
 */
export function appFrameHtml(input: {
  readonly threadId: string | null;
  readonly journey?: GuestJourney;
  readonly publicStep?: JourneyStep;
  /** The top-bar name; omitted for the platform brand. */
  readonly brand?: string;
}): string {
  const backHref =
    input.threadId === null
      ? "/"
      : `/?threadId=${encodeURIComponent(input.threadId)}`;
  const journey =
    input.journey ??
    (input.publicStep === undefined
      ? undefined
      : projectJourney(input.publicStep));
  return `${appBarHtml({ backHref, backLabel: BACK_LABEL, ...(input.brand === undefined ? {} : { brand: input.brand }) })}${railHtml(journey)}`;
}

/** One task in the shell rail; `domainLabel` and `status` come from the pack. */
export interface TaskRailEntry {
  readonly taskId: string;
  readonly domain: string;
  readonly domainLabel: string;
  readonly status: string;
  readonly tone?: "info" | "success" | "warning" | "danger";
  readonly active: boolean;
  readonly badge?: number;
}

/** One vertical offered by a starter card. */
export interface VerticalStarter {
  readonly domain: string;
  readonly label: string;
  readonly description?: string;
}

/** The task rail's accessible chrome; the chat client builds the same DOM and classes from data. */
export function taskRailHtml(tasks: readonly TaskRailEntry[]): string {
  if (tasks.length <= 1) return "";
  const items = tasks
    .map((task) => {
      const badge =
        task.badge === undefined || task.badge <= 0
          ? ""
          : `<span class="ui-task-badge">${escapeHtml(String(task.badge))}<span class="ui-sr-only"> ${GUEST_TASK_RAIL.updates}</span></span>`;
      const current = task.active
        ? `<span class="ui-sr-only"> (${GUEST_TASK_RAIL.currentTask})</span>`
        : "";
      return `<li class="ui-task-rail__item${task.active ? " ui-task-rail__item--current" : ""}" data-task-id="${escapeHtml(task.taskId)}" data-domain="${escapeHtml(task.domain)}"${task.active ? ' aria-current="true"' : ""}><span class="ui-domain-chip">${escapeHtml(task.domainLabel)}</span><span class="ui-task-rail__status">${escapeHtml(task.status)}</span>${badge}${current}</li>`;
    })
    .join("");
  return `<nav class="ui-task-rail-nav" aria-label="${GUEST_TASK_RAIL.railLabel}"><ol class="ui-task-rail">${items}</ol></nav>`;
}

/** The vertical starter cards, shown only when more than one vertical is registered. */
export function verticalStartersHtml(verticals: readonly VerticalStarter[]): string {
  if (verticals.length <= 1) return "";
  const cards = verticals
    .map((vertical) => {
      const description =
        vertical.description === undefined
          ? ""
          : `<p class="ui-vertical-starter__description">${escapeHtml(vertical.description)}</p>`;
      return `<li class="ui-vertical-starter" data-domain="${escapeHtml(vertical.domain)}"><span class="ui-vertical-starter__title">${escapeHtml(vertical.label)}</span>${description}</li>`;
    })
    .join("");
  return `<section class="ui-vertical-starters" aria-label="${escapeHtml(GUEST_VERTICALS.heading)}"><h2>${escapeHtml(GUEST_VERTICALS.heading)}</h2><ul>${cards}</ul></section>`;
}

/** The domain chip and step header for the active task, shown above the conversation. */
export function taskStepHeaderHtml(domainLabel: string, status: string): string {
  return `<header class="ui-step-header"><span class="ui-domain-chip">${escapeHtml(domainLabel)}</span><span class="ui-step-header__status">${escapeHtml(status)}</span></header>`;
}

/**
 * The Agent Mark (ADR 0107 decision 9): a decorative glyph of the mode persona icon, in one of three placements. It is aria-hidden and
 * is never a button or a link; the text labels carry the meaning. The "human" state (ADR 0076) shows the person badge instead of the
 * persona glyph, and has no animation. Motion is not in this markup: it lives in the kit CSS and follows the state (issue 01b).
 */
export function agentMarkHtml(mode: ModePresentation, placement: AgentMarkPlacement, state: AgentMarkState = "idle"): string {
  const glyph = state === "human" ? `<span class="agent-mark__badge" data-agent-badge="person">${icon("person")}</span>` : icon(mode.persona.icon);
  return `<span class="agent-mark" data-agent-mark="${placement}" data-agent-state="${state}" aria-hidden="true">${glyph}</span>`;
}

/**
 * Round-12 2b-05 (ChatMessage README): the speaker label row of a conversation turn, from the mode's own presentation.
 * The wording is the shipped `conciergeLabel` copy ("Concierge · Stays"); the mode part takes the `--mode-accent` colour.
 * With `human` (ADR 0076), the mark shows the person's initials in the 24px/12px human form (kit defect #2). No human name
 * copy exists yet (D14); the initials are caller-supplied and escaped here.
 */
export interface PersonaRowInput {
  readonly mode: ModePresentation;
  readonly human?: { readonly initials: string };
}

export function personaRowHtml(input: PersonaRowInput): string {
  const persona = GUEST_MODE_CHOOSER.conciergeLabel(input.mode.label);
  const at = persona.lastIndexOf("·");
  const name = at === -1 ? persona : persona.slice(0, at).trim();
  const modeName = at === -1 ? "" : persona.slice(at).trim();
  const markText = input.human === undefined ? "" : escapeHtml(input.human.initials);
  return `<p class="ui-persona${input.human === undefined ? "" : " ui-persona--human"}"><span class="ui-persona__mark" aria-hidden="true">${markText}</span><span>${escapeHtml(name)}</span>${modeName === "" ? "" : `<span class="ui-persona__mode">${escapeHtml(modeName)}</span>`}</p>`;
}

/**
 * Round-12 2b-05 (SwitchDivider README, ADR 0107 decision 11): the row a committed concierge switch leaves in the
 * conversation. The text is the shipped switch announcement; the mark is the new mode's agent mark. The client renders
 * this row from the same helper (chat and page agree, ADR 0080); it decides nothing and links nowhere.
 */
export function switchDividerHtml(mode: ModePresentation): string {
  return `<p class="ui-switch-divider"><span class="ui-switch-divider__text"><span class="ui-agent-mark" aria-hidden="true">${icon(mode.persona.icon)}</span>${escapeHtml(guestModeSwitchAnnouncement(GUEST_MODE_CHOOSER.conciergeLabel(mode.label)))}</span></p>`;
}

/**
 * Round-12 2b-05 (DomainTag README): the domain badge of a row that mixes two or more domains — the agent mark and the
 * mode's name as plain text, never a filled pill. Not a control. With one registered domain it is not used.
 */
export function domainTagHtml(input: { readonly label: string; readonly icon: IconName }): string {
  return `<span class="ui-domain-tag"><span class="ui-agent-mark" aria-hidden="true">${icon(input.icon)}</span>${escapeHtml(input.label)}</span>`;
}

/**
 * Round-12 2b-06 (ChatCard README, ADR 0108 decision 1): a read-only summary the concierge places in the conversation —
 * at most one action, and it opens the page that owns the consequential command (ADR 0072). Strict JSON-serialisable
 * props, every value escaped (ADR 0075), no copy of its own (ADR 0077); `chatCardText` is the complete plain-text
 * fallback (ADR 0074). Chat and page render from this same helper (ADR 0080 parity).
 */
export interface ChatCardRowProps {
  /** The row's name, including any status and deadline the guest should hear. */
  readonly text: string;
  /** The page the row opens; a row without one is plain text. */
  readonly href?: string;
  /** A second line under the row's name, for example a deadline. */
  readonly aside?: string;
}

export interface ChatCardProps {
  readonly title: string;
  readonly aside?: string;
  /** The List variant: up to three rows, needs-action first (ChatCard README). */
  readonly rows?: readonly ChatCardRowProps[];
  /** Plain paragraphs for the Summary and Empty variants; the caller supplies its own copy. */
  readonly body?: readonly string[];
  /** One action at most: the existing page it opens. */
  readonly action?: { readonly label: string; readonly href: string };
}

export function chatCardHtml(props: ChatCardProps): string {
  const rows = (props.rows ?? []).map((row) => {
    const inner = `<b>${escapeHtml(row.text)}</b>${row.aside === undefined ? "" : `<span class="ui-chat-card__aside">${escapeHtml(row.aside)}</span>`}${row.href === undefined ? "" : icon("arrow-right")}`;
    return row.href === undefined
      ? `<div class="ui-chat-card__row">${inner}</div>`
      : `<a class="ui-chat-card__row" href="${escapeHtml(row.href)}">${inner}</a>`;
  });
  const body = (props.body ?? []).map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`);
  const action = props.action === undefined
    ? ""
    : `<div class="ui-chat-card__action"><a class="ui-button ui-button--secondary" href="${escapeHtml(props.action.href)}">${escapeHtml(props.action.label)}</a></div>`;
  return `<section class="ui-chat-card" aria-label="${escapeHtml(props.title)}"><div class="ui-chat-card__head"><h3 class="ui-chat-card__title">${escapeHtml(props.title)}</h3>${props.aside === undefined ? "" : `<p class="ui-chat-card__aside">${escapeHtml(props.aside)}</p>`}</div>${body.join("")}${rows.length === 0 ? "" : `<div class="ui-chat-card__rows">${rows.join("")}</div>`}${action}</section>`;
}

export function chatCardText(props: ChatCardProps): string {
  const lines: string[] = [props.title + (props.aside === undefined ? "" : ` — ${props.aside}`)];
  for (const paragraph of props.body ?? []) lines.push(paragraph);
  for (const row of props.rows ?? []) lines.push(`${row.text}${row.aside === undefined ? "" : ` (${row.aside})`}${row.href === undefined ? "" : `: ${row.href}`}`);
  if (props.action !== undefined) lines.push(`${props.action.label}: ${props.action.href}`);
  return lines.join("\n");
}

/**
 * The empty state of the chat shell, rendered from the mode (ADR 0107, ADR 0077). Indentation: the first line carries none;
 * the caller indents it to the shell's depth (8 spaces), and every inner line keeps its absolute indentation.
 */
export function emptyStateHtml(mode: ModePresentation): string {
  const starters = mode.emptyState.starters
    .map((starter) => `<button class="prompt-suggestion ui-chip" type="button" data-prompt="${escapeHtml(starter.prompt)}">${escapeHtml(starter.label)}</button>`)
    .join("\n            ");
  return `<section id="empty-state" aria-labelledby="empty-state-heading">
          ${agentMarkHtml(mode, "hero")}
          <h2 id="empty-state-heading">${escapeHtml(mode.emptyState.heading)}</h2>
          <p>${escapeHtml(mode.emptyState.body)}</p>
          <div class="prompt-suggestions ui-chips">
            ${starters}
          </div>
        </section>`;
}

function inputModeAttribute(mode: ModePresentation): string {
  return mode.composer.inputMode === undefined ? "" : ` inputmode="${mode.composer.inputMode}"`;
}

/** The chat shell composer (variant "chat") as one block. Indentation as for emptyStateHtml: the caller indents the first line to 6 spaces. */
function chatComposerHtml(mode: ModePresentation): string {
  return `<form id="composer" class="ui-composer" method="post" action="/conversation" aria-label="${escapeHtml(mode.composer.ariaLabel)}">
        <input type="hidden" name="threadId" value="" />
        <label id="composer-label" for="composer-input">${escapeHtml(mode.composer.label)}</label>
        <input id="composer-input" class="ui-composer__input" name="message" type="text" autocomplete="off" enterkeyhint="send"${inputModeAttribute(mode)}
               placeholder="${escapeHtml(mode.composer.placeholder)}" aria-describedby="composer-hint" />
        <span id="composer-hint" class="sr-only">${escapeHtml(mode.composer.hint)}</span>
        <button id="composer-submit" class="ui-button ui-button--primary ui-composer__send" type="submit" aria-label="Send">${icon("arrow-up")}</button>
        <p id="working-status" hidden></p>
        <button id="turn-cancel" class="ui-button ui-button--quiet ui-button--small" type="button" hidden>Cancel</button>
      </form>`;
}

/** Options for the no-JS conversation page composer (the `/conversation` form). The server always passes the thread. */
export interface ConversationComposerOptions {
  /** The thread the form posts to. Omitted only by markup checks that render the composer alone. */
  readonly threadId?: string;
  /** The turn-length bound (defaults to MAX_TURN_TEXT_LENGTH, the bound the server enforces). */
  readonly maxLength?: number;
  readonly draft?: string;
  /** Already-built `#composer-error` markup, or undefined when there is no error. */
  readonly error?: string;
}

function pageComposerHtml(mode: ModePresentation, options: ConversationComposerOptions): string {
  const error = options.error ?? "";
  const maxLength = options.maxLength ?? MAX_TURN_TEXT_LENGTH;
  return `<form id="composer" class="composer ui-composer" method="post" action="/conversation" aria-label="${escapeHtml(mode.composer.ariaLabel)}"><div class="ui-field"><label class="ui-field__label" for="composer-input">${escapeHtml(mode.composer.label)}</label><p class="ui-field__hint" id="composer-hint">${escapeHtml(mode.composer.hint)}</p><input id="composer-input" class="ui-composer__input" name="message" type="text" autocomplete="off" enterkeyhint="send"${inputModeAttribute(mode)} maxlength="${maxLength}" required aria-describedby="composer-hint${error ? " composer-error" : ""}"${error ? ' aria-invalid="true"' : ""} value="${escapeHtml(options.draft ?? "")}">${error}</div><input type="hidden" name="threadId" value="${escapeHtml(options.threadId ?? "")}"><button id="composer-submit" class="ui-button ui-button--primary ui-composer__send" type="submit">Send</button></form>`;
}

/**
 * The composer form, rendered from the mode (ADR 0107, ADR 0080: the no-JS page and the chat shell share one copy source).
 * "chat" returns the shell's block; "page" returns the `/conversation` form.
 */
export function composerHtml(mode: ModePresentation, variant: "chat"): string;
export function composerHtml(mode: ModePresentation, variant: "page", options?: ConversationComposerOptions): string;
export function composerHtml(mode: ModePresentation, variant: "chat" | "page", options?: ConversationComposerOptions): string {
  if (variant === "chat") return chatComposerHtml(mode);
  return pageComposerHtml(mode, options ?? {});
}

/**
 * Monthly-stays issue 17 (ADR 0092, ADR 0077/0080): the Notice to End confirmation step. Every figure is the domain's
 * calculation at `noticeDate`; the form binds the notice date and contract version the guest was shown (ADR 0060).
 * The back link changes nothing. Chat and the standalone page render this same markup.
 */
export interface NoticeConfirmationInput {
  readonly offerId: string;
  readonly noticeDate: string;
  readonly contractVersion: number;
  readonly newLastNight: string;
  readonly newCheckOut: string;
  readonly refundKobo: number;
  readonly owedKobo: number;
  readonly terms: string;
  /** The screen the back action returns to. */
  readonly backHref: string;
}

function noticeDate(value: string): string {
  return formatGuestDate(value) ?? value;
}

function noticeFactsDlHtml(facts: NoticeFactsInput): string {
  const rows = noticeFactRows(facts, formatNgnKobo);
  const cells = rows.map((row) => {
    const attribute = row.key === "newLastNight" ? ` data-new-last-night="${escapeHtml(row.raw)}"` : row.key === "refund" ? ` data-refund-kobo="${escapeHtml(row.raw)}"` : row.key === "owed" ? ` data-owed-kobo="${escapeHtml(row.raw)}"` : "";
    return `<dt>${escapeHtml(row.label)}</dt><dd${attribute}>${escapeHtml(row.value)}</dd>`;
  }).join("");
  return `<dl class="ui-facts ui-facts--stacked">${cells}</dl>`;
}

export function noticeConfirmationHtml(input: NoticeConfirmationInput, options: { readonly headingTag?: "h1" | "h2" } = {}): string {
  const headingTag = options.headingTag ?? "h1";
  const action = `/bookings/notice/${encodeURIComponent(input.offerId)}`;
  return `<section class="ui-panel" aria-labelledby="notice-heading" data-notice-step data-notice-date="${escapeHtml(input.noticeDate)}"><${headingTag} id="notice-heading">${escapeHtml(GUEST_NOTICE_COPY.heading)}</${headingTag}><p>${escapeHtml(input.terms)}</p>${noticeFactsDlHtml(input)}<form method="post" action="${escapeHtml(action)}"><input type="hidden" name="noticeDate" value="${escapeHtml(input.noticeDate)}"><input type="hidden" name="contractVersion" value="${input.contractVersion}"><button class="ui-button ui-button--primary ui-button--block" type="submit">${escapeHtml(GUEST_NOTICE_COPY.confirm)}</button></form><a class="ui-button ui-button--block" href="${escapeHtml(input.backHref)}">${escapeHtml(GUEST_NOTICE_COPY.back)}</a></section>`;
}

/** The recorded Notice to End, read-only: the new last night and checkout and the amounts it fixed. */
export function noticeRecordedHtml(input: NoticeFactsInput & { readonly backHref: string }, options: { readonly headingTag?: "h1" | "h2" } = {}): string {
  const headingTag = options.headingTag ?? "h1";
  return `<section class="ui-panel" aria-labelledby="notice-recorded-heading" data-notice-recorded><${headingTag} id="notice-recorded-heading">${escapeHtml(GUEST_NOTICE_COPY.recordedHeading)}</${headingTag}><p>${escapeHtml(GUEST_NOTICE_COPY.recordedLead)}</p>${noticeFactsDlHtml(input)}<a class="ui-button ui-button--secondary ui-button--block" href="${escapeHtml(input.backHref)}">${escapeHtml(GUEST_NOTICE_COPY.recordedBack)}</a></section>`;
}

/** The entry point on a confirmed Extended Stay's schedule: a link to the confirmation step. */
export function noticeActionLinkHtml(offerId: string): string {
  return `<a class="ui-button ui-button--block" href="/bookings/notice/${encodeURIComponent(offerId)}" data-notice-action>${escapeHtml(GUEST_NOTICE_COPY.action)}</a>`;
}

const PLAN_GROUP_LABELS: Readonly<Record<PlanRowGroup, string>> = {
  needs_action: GUEST_PLANS_COPY.needsAction,
  in_progress: GUEST_PLANS_COPY.inProgress,
  past: GUEST_PLANS_COPY.past,
};

function planRowWhereAndDates(row: PlanRow): string {
  const start = formatGuestDate(row.startsOn) ?? row.startsOn;
  const end = formatGuestDate(row.endsOn) ?? row.endsOn;
  const dates = `${start} to ${end}`;
  return row.where ? `${row.where} · ${dates}` : dates;
}

function planRowNextText(row: PlanRow): string {
  return row.nextStep.deadlineAt === undefined
    ? row.nextStep.label
    : `${row.nextStep.label} · ${formatWAT(row.nextStep.deadlineAt)}`;
}

/**
 * Issue 11 (rules/02, ADR 0077, ADR 0080): one redacted, link-only row in Your stays / Your plans.
 * Domain tags appear only when more than one domain is registered (rules/03 N7, ADR 0107).
 */
export function planRowHtml(
  row: PlanRow,
  options: { readonly showDomainTag?: boolean; readonly mode?: ModePresentation } = {},
): string {
  const mode = options.mode ?? GUEST_MODES.stays;
  const domainTag = options.showDomainTag
    ? domainTagHtml({ label: mode.label, icon: mode.persona.icon })
    : "";
  const muted = row.group === "past" ? " ui-result-row--muted" : "";
  return `<li data-plan-row="${escapeHtml(row.rowId)}"><a class="ui-result-row ui-result-row--no-thumb${muted}" href="${escapeHtml(row.href)}"><span class="ui-result-row__body">${domainTag}<span class="ui-result-row__title">${escapeHtml(row.title)}</span><span class="ui-result-row__where">${escapeHtml(planRowWhereAndDates(row))}</span><span class="ui-result-row__next">${statusBadge(row.status.label, row.status.tone)}<span>${escapeHtml(planRowNextText(row))}</span></span></span>${icon("chevron-right")}</a></li>`;
}

/** Issue 11 (rules/02, D10): the grouped guest list at /plans, shared between SSR and client helpers. */
export function plansListHtml(
  composed: ComposedPlanRows,
  options: {
    readonly multiDomain: boolean;
    readonly signedIn?: boolean;
    readonly showSignIn?: boolean;
    readonly mode?: ModePresentation;
  },
): string {
  const title = options.multiDomain ? GUEST_PLANS_COPY.titleMultiDomain : GUEST_PLANS_COPY.titleSingleDomain;
  const warning =
    composed.droppedDomains.length > 0
      ? `<p class="ui-banner ui-banner--warning" role="status">${icon("alert")}<span>${escapeHtml(GUEST_PLANS_COPY.partialError)}</span></p>`
      : "";
  const groups = (["needs_action", "in_progress", "past"] as const)
    .filter((group) => composed.groups[group].length > 0)
    .map((group) => {
      const rows = composed.groups[group]
        .map((row) => planRowHtml(row, { showDomainTag: options.multiDomain, ...(options.mode ? { mode: options.mode } : {}) }))
        .join("");
      return `<section aria-labelledby="plans-group-${group}"><h2 id="plans-group-${group}">${escapeHtml(PLAN_GROUP_LABELS[group])}</h2><ul class="ui-result-rows">${rows}</ul></section>`;
    })
    .join("");
  const empty =
    groups !== ""
      ? ""
      : `<section class="ui-panel ui-empty"><h2 class="ui-empty__title">${escapeHtml(GUEST_PLANS_COPY.emptyTitle)}</h2><p class="ui-empty__body">${escapeHtml(GUEST_PLANS_COPY.emptyBody)}</p><div class="ui-row"><a class="ui-button ui-button--primary" href="/">${escapeHtml(GUEST_PLANS_COPY.emptyAction)}</a>${options.showSignIn && !options.signedIn ? `<a class="ui-button ui-button--quiet" href="/account/sign-in?return=%2Fplans">${escapeHtml(GUEST_PLANS_COPY.signInButton)}</a>` : ""}</div></section>`;
  return `<header class="ui-page__header"><h1>${escapeHtml(title)}</h1></header>${warning}${groups}${empty}`;
}

/** Issue 11 AC4 (ADR 0077/0080): chat summary card built from the exact same ComposedPlanRows as /plans. */
export function plansChatCardProps(
  composed: ComposedPlanRows,
  options: { readonly multiDomain: boolean },
): ChatCardProps {
  const title = options.multiDomain ? GUEST_PLANS_COPY.titleMultiDomain : GUEST_PLANS_COPY.titleSingleDomain;
  const allRows = [...composed.groups.needs_action, ...composed.groups.in_progress, ...composed.groups.past];
  if (allRows.length === 0) {
    return {
      title,
      body: [GUEST_PLANS_COPY.emptyBody],
      action: { label: GUEST_PLANS_COPY.emptyAction, href: "/" },
    };
  }
  const rows: ChatCardRowProps[] = allRows.slice(0, 3).map((row) => ({
    text: `${row.title} · ${row.status.label}`,
    aside: `${planRowWhereAndDates(row)} · ${planRowNextText(row)}`,
    href: row.href,
  }));
  return {
    title,
    ...(composed.badgeCount > 0 ? { aside: `${composed.badgeCount} ${composed.badgeCount === 1 ? "needs your action" : "need your action"}` } : {}),
    rows,
    action: { label: title, href: "/plans" },
  };
}

export type GuestShellSection = "find" | "plans" | "account" | "help";

/**
 * Issue 15 (AskBar README, ADR 0106): the subject an Ask bar link gave the conversation, as the conversation shows it. The label
 * is the same approved Ask copy the link carried, so no new string is introduced; the title is server data (a stay title) when
 * the subject names a record. It carries no action and grants no authority. Absent means the block is not rendered at all.
 */
export function guestAskSubjectHtml(subject: { readonly kind: string; readonly label: string; readonly title?: string }): string {
  return `<section class="ui-ask-subject" data-ask-subject="${escapeHtml(subject.kind)}" aria-label="${escapeHtml(subject.label)}"><p class="ui-ask-subject__label">${escapeHtml(subject.label)}</p>${subject.title === undefined ? "" : `<p class="ui-ask-subject__title">${escapeHtml(subject.title)}</p>`}</section>`;
}

/**
 * Issue 15 (TabBar / SideNavigationGuest README, rules/03 N11, ADR 0078):
 * count badge on Your stays / Your plans. Never colour alone: includes screen-reader words.
 */
export function guestBadgeHtml(count: number): string {
  if (!Number.isInteger(count) || count <= 0) return "";
  const display = count > 9 ? "9+" : String(count);
  return `<span class="ui-badge">${display}<span class="ui-visually-hidden">${escapeHtml(GUEST_SHELL_COPY.badgeNeedsAction(count))}</span></span>`;
}

export function guestModeLabelHtml(mode: ModePresentation = GUEST_MODES.stays): string {
  const persona = GUEST_MODE_CHOOSER.conciergeLabel(mode.label);
  const at = persona.lastIndexOf("·");
  const prefix = at === -1 ? persona : persona.slice(0, at).trim();
  const modeWord = at === -1 ? "" : persona.slice(at).trim();
  return `<span class="ui-mode-label"><span class="ui-mode-label__mark" aria-hidden="true"></span><span class="ui-mode-label__prefix">${escapeHtml(prefix)}</span>${modeWord === "" ? "" : ` <span class="ui-mode-label__mode">${escapeHtml(modeWord)}</span>`}</span>`;
}

/** Issue 15 (TabBar README, rules/03 N4): 3-tab mobile bottom bar (Find, Your stays, Account). */
export function guestTabBarHtml(input: {
  readonly current: GuestShellSection | null;
  readonly badgeCount?: number;
  readonly multiDomain?: boolean;
}): string {
  const plansLabel = input.multiDomain ? GUEST_SHELL_COPY.yourPlans : GUEST_SHELL_COPY.yourStays;
  const badge = guestBadgeHtml(input.badgeCount ?? 0);
  const tab = (section: "find" | "plans" | "account", href: string, iconName: IconName, label: string, extra = "") =>
    `<a href="${href}"${input.current === section ? ' aria-current="page"' : ""}>${icon(iconName)}<span>${escapeHtml(label)}</span>${extra}</a>`;
  return `<nav class="ui-tabbar" aria-label="${escapeHtml(GUEST_SHELL_COPY.navLabel)}">${tab("find", "/", "search", GUEST_SHELL_COPY.find)}${tab("plans", "/plans", "calendar", plansLabel, badge)}${tab("account", "/account", "person", GUEST_SHELL_COPY.account)}</nav>`;
}

/**
 * Issue 15 (SideNavigationGuest README, rules/03 N7): desktop side navigation (>=48rem).
 * Help link renders only when `helpHref` is supplied (omitted until issue 16 adds /help).
 */
export function guestSideNavHtml(input: {
  readonly current: GuestShellSection | null;
  readonly badgeCount?: number;
  readonly mode?: ModePresentation;
  readonly multiDomain?: boolean;
  readonly helpHref?: string;
}): string {
  const mode = input.mode ?? GUEST_MODES.stays;
  const plansLabel = input.multiDomain ? GUEST_SHELL_COPY.yourPlans : GUEST_SHELL_COPY.yourStays;
  const badge = guestBadgeHtml(input.badgeCount ?? 0);
  const item = (section: GuestShellSection, href: string, iconName: IconName, label: string, extra = "") =>
    `<li><a href="${href}"${input.current === section ? ' aria-current="page"' : ""}>${icon(iconName)}<span>${escapeHtml(label)}</span>${extra}</a></li>`;
  const helpList = input.helpHref
    ? `<ul class="ui-sidenav__list ui-sidenav__list--end">${item("help", input.helpHref, "help", GUEST_SHELL_COPY.help)}</ul>`
    : "";
  return `<nav class="ui-sidenav ui-sidenav--guest" aria-label="${escapeHtml(GUEST_SHELL_COPY.navLabel)}"><p class="ui-sidenav__brand"><a class="ui-brand" href="/">${escapeHtml(GUEST_ACCOUNT_COPY.brandName)}</a></p>${guestModeLabelHtml(mode)}<ul class="ui-sidenav__list">${item("find", "/", "search", GUEST_SHELL_COPY.find)}${item("plans", "/plans", "calendar", plansLabel, badge)}${item("account", "/account", "person", GUEST_SHELL_COPY.account)}</ul>${helpList}</nav>`;
}

/** Issue 15 (AskBar README, ADR 0106): Composer as a plain link carrying a server-known context ref, never text or authority. */
export function guestAskBarHtml(input: { readonly label: string; readonly href: string }): string {
  return `<div class="ui-ask"><a class="ui-composer ui-composer--link" href="${escapeHtml(input.href)}"><span class="ui-composer__input">${escapeHtml(input.label)}</span><span class="ui-composer__send" aria-hidden="true">${icon("chat")}</span></a></div>`;
}

/** Issue 15 (AppBar README): Root app bar for section pages (hidden at >=48rem where sidenav shows). */
export function guestRootAppBarHtml(input: {
  readonly mode?: ModePresentation;
  readonly helpHref?: string;
} = {}): string {
  const mode = input.mode ?? GUEST_MODES.stays;
  const help = input.helpHref
    ? `<a class="ui-appbar__action ui-appbar__help" href="${escapeHtml(input.helpHref)}" aria-label="${escapeHtml(GUEST_SHELL_COPY.help)}">${icon("help")}<span class="ui-appbar__label">${escapeHtml(GUEST_SHELL_COPY.help)}</span></a>`
    : "";
  return `<header class="ui-appbar ui-appbar--root"><a class="ui-appbar__brand" href="/">${escapeHtml(GUEST_ACCOUNT_COPY.brandName)}</a>${guestModeLabelHtml(mode)}<span class="ui-appbar__grow"></span>${help}</header>`;
}

/** Issue 15 (AppBar README): Sub-page app bar with Back, wordmark, mode label, and optional Help. */
export function guestBackAppBarHtml(input: {
  readonly backHref: string;
  readonly backLabel: string;
  readonly mode?: ModePresentation;
  readonly helpHref?: string;
}): string {
  const mode = input.mode ?? GUEST_MODES.stays;
  const help = input.helpHref
    ? `<a class="ui-appbar__action ui-appbar__help" href="${escapeHtml(input.helpHref)}" aria-label="${escapeHtml(GUEST_SHELL_COPY.help)}">${icon("help")}<span class="ui-appbar__label">${escapeHtml(GUEST_SHELL_COPY.help)}</span></a>`
    : "";
  return `<header class="ui-appbar"><a class="ui-appbar__action" href="${escapeHtml(input.backHref)}" aria-label="${escapeHtml(input.backLabel)}">${icon("arrow-left")}</a><a class="ui-appbar__brand" href="/">${escapeHtml(GUEST_ACCOUNT_COPY.brandName)}</a>${guestModeLabelHtml(mode)}<span class="ui-appbar__grow"></span>${help}</header>`;
}

/** Issue 15 (TaskBar README, rules/03 N4/N5/N6): full-screen task header with Close link (no command) and sole <h1>. */
export function guestTaskBarHtml(input: {
  readonly title: string;
  readonly closeHref: string;
  readonly helpHref?: string;
}): string {
  const help = input.helpHref
    ? `<a class="ui-appbar__action" href="${escapeHtml(input.helpHref)}" aria-label="${escapeHtml(GUEST_SHELL_COPY.help)}">${icon("help")}</a>`
    : `<span aria-hidden="true"></span>`;
  return `<header class="ui-appbar ui-appbar--task"><a class="ui-appbar__action" href="${escapeHtml(input.closeHref)}" aria-label="${escapeHtml(GUEST_SHELL_COPY.closeTask(input.title))}">${icon("x")}</a><h1 class="ui-appbar__title">${escapeHtml(input.title)}</h1>${help}</header>`;
}

/**
 * Issue 15: wraps any non-chat guest page in the responsive `.ui-app` shell.
 * - `kind === "section"`: root appbar (<768px), sidenav (>=768px), Ask bar + Tab bar (<768px).
 * - `kind === "state"`: back appbar, sidenav (>=768px), Ask bar + Tab bar (<768px).
 * - `kind === "task"`: Task bar (Close + <h1>), optional journey rail, narrow `.ui-app__main--task`, no tab bar / no sidenav / no Ask bar.
 */
export function guestShellHtml(input: {
  readonly kind: "section" | "state" | "task";
  readonly current: GuestShellSection | null;
  readonly badgeCount?: number;
  readonly mode?: ModePresentation;
  readonly multiDomain?: boolean;
  readonly backHref?: string;
  readonly backLabel?: string;
  readonly taskTitle?: string;
  readonly closeHref?: string;
  readonly helpHref?: string;
  readonly journey?: GuestJourney;
  readonly publicStep?: JourneyStep;
  readonly ask?: { readonly label: string; readonly href: string };
  readonly body: string;
}): string {
  const mode = input.mode ?? GUEST_MODES.stays;
  const journey =
    input.journey ??
    (input.publicStep === undefined ? undefined : projectJourney(input.publicStep));
  const rail = railHtml(journey);
  if (input.kind === "task") {
    const title = input.taskTitle ?? GUEST_ACCOUNT_COPY.brandName;
    const closeHref = input.closeHref ?? "/";
    const bar = guestTaskBarHtml({
      title,
      closeHref,
      ...(input.helpHref === undefined ? {} : { helpHref: input.helpHref }),
    });
    return `<div class="ui-app"><div class="ui-app__col">${bar}${rail}<main id="main-content" tabindex="-1" class="ui-app__main ui-app__main--task">${input.body}</main></div></div>`;
  }
  const sideNav = guestSideNavHtml({
    current: input.current,
    badgeCount: input.badgeCount ?? 0,
    mode,
    ...(input.multiDomain === undefined ? {} : { multiDomain: input.multiDomain }),
    ...(input.helpHref === undefined ? {} : { helpHref: input.helpHref }),
  });
  const topBar =
    input.kind === "section"
      ? guestRootAppBarHtml({
          mode,
          ...(input.helpHref === undefined ? {} : { helpHref: input.helpHref }),
        })
      : guestBackAppBarHtml({
          backHref: input.backHref ?? "/",
          backLabel: input.backLabel ?? BACK_LABEL,
          mode,
          ...(input.helpHref === undefined ? {} : { helpHref: input.helpHref }),
        });
  const askBar = input.ask ? guestAskBarHtml(input.ask) : "";
  const tabBar = guestTabBarHtml({
    current: input.current,
    badgeCount: input.badgeCount ?? 0,
    ...(input.multiDomain === undefined ? {} : { multiDomain: input.multiDomain }),
  });
  return `<div class="ui-app">${sideNav}<div class="ui-app__col">${topBar}${rail}<main id="main-content" tabindex="-1" class="ui-app__main">${input.body}</main><div class="ui-app__foot">${askBar}${tabBar}</div></div></div>`;
}
