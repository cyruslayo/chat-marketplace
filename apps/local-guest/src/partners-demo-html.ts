/**
 * The Demo stage of the founding partners page (landing issue 17; spec: .scratch/brand/guest-showcase-spec.md). Six beats of
 * one synthetic booking, styled to match /welcome's How it works timeline and .landing-phone: without JavaScript all six
 * beats render in order with their captions and inline phones in final state (ADR 0080 parity); partners-page.ts pins one
 * sticky phone on desktop and plays each beat's staged reveal.
 *
 * Every screen is a picture: inert, with no link, form or action in it (spec §5). Screen readers get the step's summary instead.
 * Strings the product shows come from guest-content.ts (ADR 0077); all listings are labelled (ADR 0105).
 */
import {
  GUEST_FACT_LABELS,
  GUEST_GLOSSARY,
  GUEST_JOURNEY,
  GUEST_MODE_CHOOSER,
  GUEST_PAYMENT_COPY,
  GUEST_RECEIPTS,
  guestReservationStatus,
} from "../../web-agent/src/guest-content.js";
import { formatNgnKobo } from "../../web-agent/src/discovery-a2ui.js";
import { escapeHtml } from "../../web/src/ui-kit.js";
import {
  PARTNERS_COPY,
  PARTNERS_DEMO_STEPS,
  type PartnersDemoStep,
} from "./partners-copy.js";

const CONCIERGE = GUEST_MODE_CHOOSER.conciergeLabel("Stays");
const [CONCIERGE_NAME, CONCIERGE_MODE] = CONCIERGE.split(" · ");
const NIGHTS = 30;
const NIGHTS_LABEL = `${NIGHTS} nights`;
const TITLE = "2-bedroom apartment, Wuse";
const TOTAL = formatNgnKobo(138_000_000);
const MATCHES = [
  { title: "2-bedroom, Wuse", total: TOTAL },
  { title: "1-bedroom, Garki", total: formatNgnKobo(103_500_000) },
  { title: "Studio, Wuse 2", total: formatNgnKobo(75_900_000) },
];
const STAY_FOOT = `${NIGHTS_LABEL} · 1 guest · Entire place`;

function glyph(paths: string, extraClass = ""): string {
  return `<svg class="ui-icon${extraClass}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths}</svg>`;
}
const PATH = {
  pin: '<path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
  calendar:
    '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  guests:
    '<circle cx="9" cy="9" r="3"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M16 6.5a3 3 0 0 1 0 5.5M17.5 14.7c1.6.6 2.6 2 3 4.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  photo:
    '<rect x="3" y="6" width="18" height="13" rx="2"/><circle cx="12" cy="12.5" r="3.5"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
};

function phoneBar(): string {
  return `<div class="xp-phone__bar"><span class="xp-phone__brand">${escapeHtml(PARTNERS_COPY.brand)}</span><span class="ui-mode-label"><span class="ui-mode-label__mark" aria-hidden="true"></span>${escapeHtml(CONCIERGE_NAME!)} <span class="ui-mode-label__mode">· ${escapeHtml(CONCIERGE_MODE!)}</span></span></div>`;
}

const RAIL = [
  GUEST_JOURNEY.search,
  GUEST_JOURNEY.stay,
  GUEST_JOURNEY.request,
  GUEST_JOURNEY.offer,
  GUEST_JOURNEY.pay,
  GUEST_JOURNEY.confirmed,
];

function rail(current: number): string {
  const items = RAIL.map((name, index) => {
    const state =
      index < current ? "done" : index === current ? "current" : "upcoming";
    return `<li data-state="${state}">${escapeHtml(name)}</li>`;
  }).join("");
  return `<ol class="ui-rail" aria-hidden="true">${items}</ol>`;
}

function speakerLabel(): string {
  return `<p class="xp-who">${escapeHtml(CONCIERGE_NAME!)} <span class="xp-who__mode">· ${escapeHtml(CONCIERGE_MODE!)}</span></p>`;
}

function concierge(text: string): string {
  return `${speakerLabel()}<p class="xp-bot">${escapeHtml(text)}</p>`;
}

function typingDots(): string {
  return `<span class="xp-typing" role="img" aria-label="Concierge is typing"><i></i><i></i><i></i></span>`;
}

function composer(placeholder: string, stage?: number): string {
  const stageAttr = stage === undefined ? "" : ` data-partner-stage="${stage}"`;
  return `<div class="xp-phone__composer" aria-hidden="true"${stageAttr}><span class="xp-phone__field">${escapeHtml(placeholder)}</span><span class="xp-phone__send">${glyph(PATH.send)}</span></div>`;
}

function demoChip(): string {
  return `<span class="ui-chip ui-chip--demo">${escapeHtml(GUEST_FACT_LABELS.demoListing)}</span>`;
}

function band(content: string): string {
  return `<div class="ui-price-breakdown ui-price-breakdown--band">${content}</div>`;
}

function bandRow(kind: "due" | "paid", label: string): string {
  return `<p class="ui-price-breakdown__${kind}"><span>${escapeHtml(label)}</span><span>${escapeHtml(TOTAL)}</span></p>`;
}

function ticket(input: {
  readonly eyebrow: string;
  readonly name?: string;
  readonly foot: string;
  readonly band: string;
}): string {
  const date = (
    label: string,
    day: string,
    long: string,
    end: boolean,
  ): string =>
    `<div class="ui-ticket__date${end ? " ui-ticket__date--end" : ""}"><span class="ui-ticket__label">${escapeHtml(label)}</span><span class="ui-ticket__day">${day}</span><span class="ui-ticket__time">${long}</span></div>`;
  return `<div class="ui-ticket"><span class="ui-ticket__eyebrow">${escapeHtml(input.eyebrow)}</span>${input.name === undefined ? "" : `<p class="ui-ticket__name">${escapeHtml(input.name)}</p>`}<div class="ui-ticket__dates">${date(GUEST_FACT_LABELS.checkIn, "3", "Thu 3 Dec 2026", false)}${glyph(PATH.arrow, " ui-ticket__arrow")}${date(GUEST_FACT_LABELS.checkOut, "2", "Sat 2 Jan 2027", true)}</div><p class="ui-ticket__foot">${escapeHtml(input.foot)}</p>${input.band}</div>`;
}

function neutral(text: string): string {
  return `<div class="ui-banner ui-banner--neutral"><p class="ui-banner__body">${escapeHtml(text)}</p></div>`;
}

function resultRowHtml(stay: { readonly title: string; readonly total: string }): string {
  return `<span class="ui-result-row"><span class="ui-result-row__thumb">${glyph(PATH.photo)}</span><span class="ui-result-row__body"><span class="ui-result-row__title">${escapeHtml(stay.title)}</span><span class="ui-result-row__price">${escapeHtml(stay.total)} <span>all-in · ${NIGHTS_LABEL}</span></span>${demoChip()}</span>${glyph(PATH.chevron)}</span>`;
}

interface ScreenSpec {
  readonly railCurrent: number;
  readonly stages: number;
  readonly body: string;
}

function askScreen(): ScreenSpec {
  const chip = (path: string, text: string, kind = ""): string =>
    `<span class="xp-chip${kind}">${glyph(path)}${escapeHtml(text)}</span>`;
  return {
    railCurrent: 0,
    stages: 3,
    body: [
      `<p class="xp-me" data-partner-stage="1">I need a furnished place in Wuse or Maitama for a month from 3 December. Reliable power, Wi-Fi and a desk to work at.</p>`,
      `<div class="xp-chips" data-partner-stage="2"><span class="xp-chip xp-chip--active">${glyph(PATH.pin)}Wuse or Maitama</span>${chip(PATH.calendar, `3 Dec – 2 Jan · ${NIGHTS_LABEL}`)}${chip(PATH.guests, "1 guest")}${chip(PATH.plus, "Budget", " xp-chip--add")}</div>`,
      composer("City or area, dates, guests", 3),
    ].join(""),
  };
}

function matchesScreen(): ScreenSpec {
  const [first, ...rest] = MATCHES;
  const restRows = rest.map((stay) => `<li>${resultRowHtml(stay)}</li>`).join("");
  return {
    railCurrent: 0,
    stages: 4,
    body: [
      `<div class="xp-slot"><div data-partner-only="1" hidden>${speakerLabel()}<p class="xp-bot">${typingDots()}</p></div><div data-partner-stage="2">${concierge(`Three apartments are free for those dates. Each price is the ${GUEST_GLOSSARY.allInStayTotal} for ${NIGHTS_LABEL}.`)}</div></div>`,
      `<ul class="ui-result-rows"><li data-partner-stage="3">${resultRowHtml(first!)}</li><li data-partner-stage="4"><ul class="ui-result-rows">${restRows}</ul></li></ul>`,
      composer("Ask about these stays…"),
    ].join(""),
  };
}

function apartmentScreen(): ScreenSpec {
  const facts = [
    ["Rooms", "2 bedrooms · 2 bathrooms · sleeps 4"],
    ["Included", "Power and generator fuel, water, internet"],
    ["Cleaning", "Weekly"],
  ]
    .map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`)
    .join("");
  const price = ticket({
    eyebrow: "Price for your dates",
    foot: STAY_FOOT,
    band: band(
      `<p class="ui-price-breakdown__label">${escapeHtml(GUEST_GLOSSARY.allInStayTotal)} · ${NIGHTS_LABEL}</p><p class="ui-money-total">${escapeHtml(TOTAL)}</p>`,
    ),
  });
  return {
    railCurrent: 1,
    stages: 3,
    body: [
      `<div class="xp-stack xp-stack--16" data-partner-stage="1"><div class="xp-screen__listing"><span class="ui-result-row__thumb">${glyph(PATH.photo)}</span><div><p class="xp-screen__title">${TITLE}</p><span class="ui-result-row__where">Photo coming soon</span>${demoChip()}</div></div><dl class="ui-facts">${facts}</dl></div>`,
      `<div data-partner-stage="2">${price}</div>`,
      `<span class="ui-button ui-button--primary ui-button--pill xp-phone__cta" data-partner-stage="3">Request to book</span>`,
    ].join(""),
  };
}

function requestScreen(): ScreenSpec {
  const stay = ticket({
    eyebrow: "Your stay",
    name: TITLE,
    foot: STAY_FOOT,
    band: band(
      `<span class="ui-price-breakdown__condition">${escapeHtml(GUEST_FACT_LABELS.ifRequestAccepted)}</span>${bandRow("due", GUEST_FACT_LABELS.amountDueNow)}`,
    ),
  });
  return {
    railCurrent: 2,
    stages: 4,
    body: [
      `<p class="xp-marker" data-partner-stage="1">${escapeHtml(GUEST_RECEIPTS.requestSent)}</p>`,
      `<div data-partner-stage="2">${stay}</div>`,
      `<div data-partner-stage="3">${neutral(guestReservationStatus("request-sent"))}</div>`,
      `<div class="xp-slot"><p class="xp-marker" data-partner-only="3" hidden>${typingDots()} The Operator is reviewing</p><div class="ui-banner ui-banner--warning" data-partner-stage="4">${glyph(PATH.clock)}<p class="ui-banner__body"><b class="xp-banner__title">Reply due by 11:42 AM WAT</b> The Operator has 30 minutes to reply while your dates stay held.</p></div></div>`,
    ].join(""),
  };
}

function offerScreen(): ScreenSpec {
  const stay = ticket({
    eyebrow: "Your stay",
    name: TITLE,
    foot: STAY_FOOT,
    band: band(bandRow("due", GUEST_FACT_LABELS.amountDueNow)),
  });
  return {
    railCurrent: 3,
    stages: 4,
    body: [
      `<div data-partner-stage="1">${concierge(`Your ${GUEST_GLOSSARY.conditionalBookingOffer} is ready.`)}</div>`,
      `<div data-partner-stage="2">${stay}</div>`,
      `<div class="xp-stack xp-stack--8" data-partner-stage="3">${neutral(guestReservationStatus("offer-issued"))}<div class="ui-banner ui-banner--warning">${glyph(PATH.clock)}<p class="ui-banner__body"><b class="xp-banner__title">Pay by 11:44 AM WAT</b> Complete payment before the window closes.</p></div></div>`,
      `<span class="ui-button ui-button--primary ui-button--pill xp-phone__cta" data-partner-stage="4">${escapeHtml(GUEST_PAYMENT_COPY.accept)}</span>`,
    ].join(""),
  };
}

function confirmedScreen(): ScreenSpec {
  const stay = ticket({
    eyebrow: "Your stay",
    name: TITLE,
    foot: "Booking 0412",
    band: band(bandRow("paid", GUEST_FACT_LABELS.amountPaid)),
  });
  const receipt = (text: string): string =>
    `<li class="ui-status ui-status--success">${glyph(PATH.check)}${escapeHtml(text)}</li>`;
  return {
    railCurrent: 5,
    stages: 4,
    body: [
      `<div data-partner-stage="1">${stay}</div>`,
      `<ul class="xp-stack xp-stack--8" data-partner-stage="2">${receipt(GUEST_RECEIPTS.offerAccepted)}${receipt(GUEST_RECEIPTS.paymentVerified)}</ul>`,
      `<div class="ui-banner ui-banner--success" data-partner-stage="3">${glyph(PATH.check)}<p class="ui-banner__body"><b class="xp-banner__title">${escapeHtml(guestReservationStatus("confirmed"))}</b></p></div>`,
      `<span class="ui-button ui-button--secondary xp-phone__cta" data-partner-stage="4">${glyph(PATH.download)}Download receipt</span>`,
    ].join(""),
  };
}

const SCREENS: readonly (() => ScreenSpec)[] = [
  askScreen,
  matchesScreen,
  apartmentScreen,
  requestScreen,
  offerScreen,
  confirmedScreen,
];

function youTag(): string {
  return `<span class="xp-you">${escapeHtml(PARTNERS_COPY.guest.you)}</span>`;
}

function captions(step: PartnersDemoStep, index: number): string {
  const copy = PARTNERS_COPY.guest;
  const link = step.link
    ? `<a href="#request" class="xp-link">${escapeHtml(copy.requestLink)}</a>`
    : "";
  return `<div class="xp-caption" data-partner-caption="${index + 1}"><p class="xp-eyebrow xp-caption__eyebrow"><span class="xp-caption__num">${index + 1}</span> · ${escapeHtml(step.name)}${step.marked ? youTag() : ""}</p><div class="xp-caps"><div class="xp-cap xp-cap--guest"><p class="xp-cap__head">${escapeHtml(copy.captionGuest)}</p><p>${escapeHtml(step.guest)}</p></div><div class="xp-cap${step.marked ? " xp-cap--you" : ""}"><p class="xp-cap__head">${escapeHtml(copy.captionYou)}${step.marked ? youTag() : ""}</p><p>${escapeHtml(step.you)}</p>${link}</div></div></div>`;
}

function beat(step: PartnersDemoStep, index: number): string {
  const screen = SCREENS[index]!();
  return `<li class="xp-beat" data-beat="${index + 1}" data-demo-frame="${index + 1}" data-demo-name="${escapeHtml(step.name)}"><div class="xp-beat__caption">${captions(step, index)}</div><div class="xp-beat__screen"><p class="xp-sr">${escapeHtml(step.summary)}</p><div class="xp-phone" data-mode="stays" data-partner-screen="${index + 1}" data-partner-play="partner-${index + 1}" data-partner-stages="${screen.stages}" inert>${phoneBar()}${rail(screen.railCurrent)}<div class="xp-transcript">${screen.body}</div></div></div></li>`;
}

/** The whole timeline. Without JS all six beats render in order with inline phones in their final state. */
export function demoStageHtml(): string {
  const copy = PARTNERS_COPY.guest;
  return `<p class="xp-meta xp-example">${escapeHtml(copy.stageLabel)}</p><div class="xp-beats" role="group" aria-label="${escapeHtml(copy.stageGroup)}" data-partner-beats><ol class="xp-steps">${PARTNERS_DEMO_STEPS.map(beat).join("")}</ol></div>`;
}
