/**
 * The founding partners page's script (landing issue 17). It enhances the server HTML of partners-page-html.ts and
 * partners-demo-html.ts, which is complete without it: on desktop (>= 1024px) with motion allowed, it pins one phone
 * beside the six-step timeline and plays each beat's staged reveal once as it becomes active; and the application form is
 * checked before it is sent. The server checks again and is the authority.
 */
import {
  ACTIVE_BAND_ROOT_MARGIN,
  MOTION_LIMIT_MS,
  cumulativeTimes,
  onlyVisible,
  shouldPinPhone,
  stageRevealed,
} from "./landing-motion.js";
import {
  firstWrongField,
  partnerErrorLine,
  partnerInputFromForm,
  validatePartnerApplication,
  type PartnerApplicationErrors,
} from "./partner-application.js";

const ENTER_CLASS = "xp-enter";
const PENDING_CLASS = "xp-pending";
const PINNED_CLASS = "is-pinned";
const ACTIVE_CLASS = "is-active";
const DIM_CLASS = "is-dim";

const PARTNER_STAGE_GAPS_MS: Readonly<Record<string, readonly number[]>> = {
  "partner-1": [300, 550, 450],
  "partner-2": [300, 750, 400, 400],
  "partner-3": [300, 500, 500],
  "partner-4": [300, 450, 650, 800],
  "partner-5": [300, 450, 600, 450],
  "partner-6": [300, 450, 500, 450],
};

interface Player {
  cancel(): void;
}

const IDLE: Player = { cancel: () => undefined };

function setShown(element: HTMLElement, shown: boolean): void {
  if (!shown) {
    element.hidden = true;
    return;
  }
  if (element.hidden) {
    element.hidden = false;
    element.classList.add(ENTER_CLASS);
  }
}

function setRevealed(element: HTMLElement, revealed: boolean): void {
  if (revealed) {
    if (element.classList.contains(PENDING_CLASS)) {
      element.classList.remove(PENDING_CLASS);
      element.classList.add(ENTER_CLASS);
    }
    return;
  }
  element.classList.add(PENDING_CLASS);
  element.classList.remove(ENTER_CLASS);
}

function applyStage(container: HTMLElement, stage: number): void {
  for (const element of container.querySelectorAll<HTMLElement>(
    "[data-partner-stage]",
  )) {
    setRevealed(
      element,
      stageRevealed(Number(element.dataset.partnerStage), stage),
    );
  }
  for (const element of container.querySelectorAll<HTMLElement>(
    "[data-partner-only]",
  )) {
    setShown(element, onlyVisible(Number(element.dataset.partnerOnly), stage));
  }
}

function restoreFinal(container: HTMLElement): void {
  for (const element of container.querySelectorAll<HTMLElement>(
    "[data-partner-stage]",
  )) {
    element.classList.remove(PENDING_CLASS, ENTER_CLASS);
  }
  for (const element of container.querySelectorAll<HTMLElement>(
    "[data-partner-only]",
  )) {
    element.hidden = true;
  }
}

function playPartnerSequence(container: HTMLElement): Player {
  const playId = container.dataset.partnerPlay ?? "";
  const gaps = PARTNER_STAGE_GAPS_MS[playId];
  const declared = Number(container.dataset.partnerStages);
  if (!gaps || gaps.length !== declared) return IDLE;
  const times = cumulativeTimes(gaps);
  const total = times[times.length - 1] ?? 0;
  if (total === 0 || total >= MOTION_LIMIT_MS) return IDLE;

  const timers: number[] = [];
  const later = (at: number, run: () => void): void => {
    timers.push(window.setTimeout(run, at));
  };
  const reset = (): void => {
    for (const id of timers) window.clearTimeout(id);
    timers.length = 0;
    restoreFinal(container);
  };

  applyStage(container, 0);
  times.forEach((at, index) => {
    later(at, () => applyStage(container, index + 1));
  });
  return { cancel: reset };
}

function mountPinned(beatsRoot: HTMLElement): () => void {
  const captions = new Map<number, HTMLElement>();
  const phones = new Map<number, HTMLElement>();
  const names = new Map<number, string>();
  const screenWrappers: HTMLElement[] = [];

  for (const caption of beatsRoot.querySelectorAll<HTMLElement>(
    "[data-partner-caption]",
  )) {
    captions.set(Number(caption.dataset.partnerCaption), caption);
  }
  for (const phone of beatsRoot.querySelectorAll<HTMLElement>(
    ".xp-beat [data-partner-screen]",
  )) {
    const index = Number(phone.dataset.partnerScreen);
    phones.set(index, phone);
    const beat = phone.closest<HTMLElement>(".xp-beat");
    if (beat?.dataset.demoName) names.set(index, beat.dataset.demoName);
    const wrapper = phone.closest<HTMLElement>(".xp-beat__screen");
    if (wrapper) screenWrappers.push(wrapper);
  }

  const wrapper = document.createElement("div");
  wrapper.className = "xp-pinned";
  const live = document.createElement("p");
  live.className = "xp-sr";
  live.setAttribute("aria-live", "polite");
  wrapper.append(live);
  beatsRoot.append(wrapper);
  beatsRoot.classList.add(PINNED_CLASS);
  for (const screen of screenWrappers) screen.hidden = true;

  let activeIndex: number | undefined;
  let player: Player | undefined;
  let copy: HTMLElement | undefined;
  const crossing = new Set<number>();
  const played = new Set<number>();

  const setActive = (index: number, announce: boolean): void => {
    activeIndex = index;
    for (const [number, caption] of captions) {
      caption.classList.toggle(ACTIVE_CLASS, number === index);
      caption.classList.toggle(DIM_CLASS, number !== index);
      const step = caption.closest<HTMLElement>(".xp-beat");
      if (step) {
        step.dataset.state =
          number < index ? "done" : number === index ? "current" : "upcoming";
      }
    }
    player?.cancel();
    copy?.remove();
    const source = phones.get(index);
    if (source) {
      copy = source.cloneNode(true) as HTMLElement;
      copy.setAttribute("aria-hidden", "true");
      wrapper.append(copy);
      if (!played.has(index)) {
        played.add(index);
        player = playPartnerSequence(copy);
      }
    }
    if (announce) {
      const name = names.get(index) ?? "";
      live.textContent = `Step ${index} of ${captions.size}: ${name}`;
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const index = Number(
          (entry.target as HTMLElement).dataset.partnerCaption,
        );
        if (entry.isIntersecting) crossing.add(index);
        else crossing.delete(index);
      }
      if (crossing.size === 0) return;
      const next = Math.min(...crossing);
      if (next !== activeIndex) setActive(next, true);
    },
    { rootMargin: ACTIVE_BAND_ROOT_MARGIN, threshold: 0 },
  );

  for (const caption of captions.values()) observer.observe(caption);

  return () => {
    observer.disconnect();
    player?.cancel();
    copy?.remove();
    wrapper.remove();
    beatsRoot.classList.remove(PINNED_CLASS);
    for (const screen of screenWrappers) screen.hidden = false;
    for (const caption of captions.values()) {
      caption.classList.remove(ACTIVE_CLASS, DIM_CLASS);
      caption.closest<HTMLElement>(".xp-beat")?.removeAttribute("data-state");
    }
  };
}

function startDemo(beatsRoot: HTMLElement): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) return;

  let pinned: boolean | undefined;
  let unmount: (() => void) | undefined;
  let stopped = false;

  window.addEventListener("beforeprint", () => {
    stopped = true;
    unmount?.();
    unmount = undefined;
    pinned = undefined;
  });

  const sync = (): void => {
    if (stopped) return;
    const next = shouldPinPhone({
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      documentHeight: document.documentElement.scrollHeight,
      hasIntersectionObserver: true,
    });
    if (next === pinned) return;
    unmount?.();
    pinned = next;
    unmount = next ? mountPinned(beatsRoot) : undefined;
  };
  sync();
  window.addEventListener("resize", sync, { passive: true });
}

function showErrors(
  form: HTMLFormElement,
  errors: PartnerApplicationErrors,
): void {
  for (const element of form.querySelectorAll<HTMLElement>(
    "[data-apply-error]",
  )) {
    const field = element.dataset.applyError as keyof PartnerApplicationErrors;
    const text = errors[field];
    element.hidden = text === undefined;
    const slot = element.querySelector("span");
    if (slot) slot.textContent = text ?? "";
    const control = form.querySelector(`[name="${field}"][aria-describedby]`);
    control?.setAttribute("aria-invalid", text === undefined ? "false" : "true");
  }
  const count = Object.keys(errors).length;
  const alert = form.querySelector<HTMLElement>("[data-apply-alert]");
  const line = form.querySelector<HTMLElement>("[data-apply-alert-text]");
  if (alert) alert.hidden = count === 0;
  if (line) line.textContent = count === 0 ? "" : partnerErrorLine(count);
  const first = firstWrongField(errors);
  if (first !== undefined)
    form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
}

function startForm(form: HTMLFormElement): void {
  const send = form.querySelector<HTMLButtonElement>("[data-apply-send]");
  const sendText = send?.textContent ?? "";
  form.addEventListener("submit", (event) => {
    if (send?.getAttribute("aria-busy") === "true") {
      event.preventDefault();
      return;
    }
    const values = new URLSearchParams();
    for (const [name, value] of new FormData(form))
      if (typeof value === "string") values.append(name, value);
    const result = validatePartnerApplication(partnerInputFromForm(values));
    if (!result.ok) {
      event.preventDefault();
      showErrors(form, result.errors);
      return;
    }
    showErrors(form, {});
    if (send) {
      send.setAttribute("aria-busy", "true");
      send.textContent = form.dataset.applySending ?? sendText;
    }
  });
  // Coming back with the browser's Back button must not leave the button busy.
  window.addEventListener("pageshow", () => {
    send?.removeAttribute("aria-busy");
    if (send) send.textContent = sendText;
  });
}

function start(): void {
  const beats = document.querySelector<HTMLElement>("[data-partner-beats]");
  if (beats) startDemo(beats);
  const form = document.querySelector<HTMLFormElement>("[data-apply-form]");
  if (form) startForm(form);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}
