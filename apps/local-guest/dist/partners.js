"use strict";
(() => {
  // apps/local-guest/src/landing-motion.ts
  var MOTION_LIMIT_MS = 5e3;
  var ACTIVE_BAND_ROOT_MARGIN = "-45% 0px -45% 0px";
  var PIN_MIN_VIEWPORT_WIDTH_PX = 1024;
  var PIN_MIN_SCROLL_RATIO = 1.5;
  function cumulativeTimes(gaps) {
    const times = [];
    let total = 0;
    for (const gap of gaps) {
      total += gap;
      times.push(total);
    }
    return times;
  }
  function stageRevealed(stage, current) {
    return Number.isInteger(stage) && stage >= 1 && current >= stage;
  }
  function onlyVisible(stage, current) {
    return Number.isInteger(stage) && stage >= 1 && current === stage;
  }
  function shouldPinPhone(conditions) {
    return conditions.hasIntersectionObserver && conditions.viewportWidth >= PIN_MIN_VIEWPORT_WIDTH_PX && conditions.documentHeight > PIN_MIN_SCROLL_RATIO * conditions.viewportHeight;
  }

  // packages/platform-core/src/accounts/contact.ts
  var EMAIL_MAX_LENGTH = 254;
  function normalizeContactEmail(input) {
    const trimmed = input.trim();
    if (!trimmed) throw new Error("Email address is required");
    if (trimmed.length > EMAIL_MAX_LENGTH)
      throw new Error("Email address is too long");
    const at = trimmed.lastIndexOf("@");
    if (at <= 0 || at !== trimmed.indexOf("@"))
      throw new Error("Enter a valid email address");
    const local = trimmed.slice(0, at);
    const domain = trimmed.slice(at + 1).toLowerCase();
    if (local.length > 64 || !/^[^\s@]+$/.test(local) || !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/i.test(domain) || domain.includes(".."))
      throw new Error("Enter a valid email address");
    return `${local}@${domain}`.toLowerCase();
  }

  // apps/local-guest/src/partner-application.ts
  var PARTNER_AREAS = [
    "Wuse",
    "Maitama",
    "Asokoro",
    "Garki",
    "Gwarinpa",
    "Jabi",
    "Other"
  ];
  var PARTNER_UNIT_RANGES = ["1", "2 to 5", "6 to 20", "20+"];
  var PARTNER_STAY_LENGTHS = ["short", "monthly"];
  var PARTNER_TEXT_MAX = Object.freeze({
    fullName: 200,
    business: 200,
    phone: 32,
    email: 254,
    how: 2e3
  });
  var PARTNER_FIELDS = [
    "fullName",
    "business",
    "phone",
    "email",
    "area",
    "units",
    "stays",
    "consent"
  ];
  var EMPTY_PARTNER_INPUT = Object.freeze({
    fullName: "",
    business: "",
    phone: "",
    email: "",
    area: "",
    units: "",
    stays: Object.freeze([]),
    how: "",
    consent: false
  });
  var PARTNER_ERROR_TEXT = Object.freeze({
    fullName: "Your full name is missing, so we don\u2019t know who to ask for. Enter the name we should use.",
    business: "Your business name is missing, so we can\u2019t review the application. Enter the name of your business.",
    phone: "This phone number looks incomplete, so we can\u2019t call you. Enter it with the country code, like +234 801 234 5678.",
    email: "This email address isn\u2019t complete, so we can\u2019t write to you. Enter it in the form name@example.com.",
    area: "No area is chosen, so we can\u2019t plan the inspection. Choose the area where your apartments are.",
    units: "The number of apartments is missing, so we can\u2019t plan the visit. Choose the range that fits.",
    stays: "No stay length is ticked, so we don\u2019t know which guests to bring you. Tick at least one.",
    consent: "We need your permission to contact you, or we can\u2019t reply to this application. Tick the box to agree."
  });
  function partnerErrorLine(count) {
    return count === 1 ? "1 answer needs fixing, so your application wasn\u2019t sent. Check the field marked below, then send again." : `${count} answers need fixing, so your application wasn\u2019t sent. Check the fields marked below, then send again.`;
  }
  function partnerInputFromForm(form) {
    const one = (name) => {
      const values = form.getAll(name);
      return values.length === 1 ? values[0].trim() : "";
    };
    return {
      fullName: one("fullName"),
      business: one("business"),
      phone: one("phone"),
      email: one("email"),
      area: one("area"),
      units: one("units"),
      stays: form.getAll("stays"),
      how: one("how"),
      consent: one("consent") === "yes"
    };
  }
  function member(list, value) {
    return list.find((entry) => entry === value);
  }
  function filled(value, max) {
    return value !== "" && value.length <= max;
  }
  function phoneIsComplete(value) {
    if (!filled(value, PARTNER_TEXT_MAX.phone) || !/^[+\d\s().-]+$/.test(value))
      return false;
    const digits = value.replace(/\D/g, "").length;
    return digits >= 10 && digits <= 15;
  }
  function emailOf(value) {
    try {
      return normalizeContactEmail(value);
    } catch {
      return void 0;
    }
  }
  function validatePartnerApplication(input) {
    const area = member(PARTNER_AREAS, input.area);
    const units = member(PARTNER_UNIT_RANGES, input.units);
    const stays = PARTNER_STAY_LENGTHS.filter(
      (length) => input.stays.includes(length)
    );
    const email = emailOf(input.email);
    const wrong = {
      fullName: !filled(input.fullName, PARTNER_TEXT_MAX.fullName),
      business: !filled(input.business, PARTNER_TEXT_MAX.business),
      phone: !phoneIsComplete(input.phone),
      email: email === void 0,
      area: area === void 0,
      units: units === void 0,
      stays: stays.length === 0 || input.stays.some(
        (value) => member(PARTNER_STAY_LENGTHS, value) === void 0
      ),
      consent: !input.consent
    };
    const fields = PARTNER_FIELDS.filter((field) => wrong[field]);
    if (fields.length > 0 || email === void 0 || area === void 0 || units === void 0) {
      return {
        ok: false,
        errors: Object.fromEntries(
          fields.map((field) => [field, PARTNER_ERROR_TEXT[field]])
        )
      };
    }
    return {
      ok: true,
      application: {
        fullName: input.fullName,
        business: input.business,
        phone: input.phone,
        email,
        area,
        units,
        stays,
        how: input.how
      }
    };
  }
  function firstWrongField(errors) {
    return PARTNER_FIELDS.find((field) => errors[field] !== void 0);
  }

  // apps/local-guest/src/partners-page.ts
  var ENTER_CLASS = "xp-enter";
  var PENDING_CLASS = "xp-pending";
  var PINNED_CLASS = "is-pinned";
  var ACTIVE_CLASS = "is-active";
  var DIM_CLASS = "is-dim";
  var PARTNER_STAGE_GAPS_MS = {
    "partner-1": [300, 550, 450],
    "partner-2": [300, 750, 400, 400],
    "partner-3": [300, 500, 500],
    "partner-4": [300, 450, 650, 800],
    "partner-5": [300, 450, 600, 450],
    "partner-6": [300, 450, 500, 450]
  };
  var IDLE = { cancel: () => void 0 };
  function setShown(element, shown) {
    if (!shown) {
      element.hidden = true;
      return;
    }
    if (element.hidden) {
      element.hidden = false;
      element.classList.add(ENTER_CLASS);
    }
  }
  function setRevealed(element, revealed) {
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
  function applyStage(container, stage) {
    for (const element of container.querySelectorAll(
      "[data-partner-stage]"
    )) {
      setRevealed(
        element,
        stageRevealed(Number(element.dataset.partnerStage), stage)
      );
    }
    for (const element of container.querySelectorAll(
      "[data-partner-only]"
    )) {
      setShown(element, onlyVisible(Number(element.dataset.partnerOnly), stage));
    }
  }
  function restoreFinal(container) {
    for (const element of container.querySelectorAll(
      "[data-partner-stage]"
    )) {
      element.classList.remove(PENDING_CLASS, ENTER_CLASS);
    }
    for (const element of container.querySelectorAll(
      "[data-partner-only]"
    )) {
      element.hidden = true;
    }
  }
  function playPartnerSequence(container) {
    const playId = container.dataset.partnerPlay ?? "";
    const gaps = PARTNER_STAGE_GAPS_MS[playId];
    const declared = Number(container.dataset.partnerStages);
    if (!gaps || gaps.length !== declared) return IDLE;
    const times = cumulativeTimes(gaps);
    const total = times[times.length - 1] ?? 0;
    if (total === 0 || total >= MOTION_LIMIT_MS) return IDLE;
    const timers = [];
    const later = (at, run) => {
      timers.push(window.setTimeout(run, at));
    };
    const reset = () => {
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
  function mountPinned(beatsRoot) {
    const captions = /* @__PURE__ */ new Map();
    const phones = /* @__PURE__ */ new Map();
    const names = /* @__PURE__ */ new Map();
    const screenWrappers = [];
    for (const caption of beatsRoot.querySelectorAll(
      "[data-partner-caption]"
    )) {
      captions.set(Number(caption.dataset.partnerCaption), caption);
    }
    for (const phone of beatsRoot.querySelectorAll(
      ".xp-beat [data-partner-screen]"
    )) {
      const index = Number(phone.dataset.partnerScreen);
      phones.set(index, phone);
      const beat = phone.closest(".xp-beat");
      if (beat?.dataset.demoName) names.set(index, beat.dataset.demoName);
      const wrapper2 = phone.closest(".xp-beat__screen");
      if (wrapper2) screenWrappers.push(wrapper2);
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
    let activeIndex;
    let player;
    let copy;
    const crossing = /* @__PURE__ */ new Set();
    const played = /* @__PURE__ */ new Set();
    const setActive = (index, announce) => {
      activeIndex = index;
      for (const [number, caption] of captions) {
        caption.classList.toggle(ACTIVE_CLASS, number === index);
        caption.classList.toggle(DIM_CLASS, number !== index);
        const step = caption.closest(".xp-beat");
        if (step) {
          step.dataset.state = number < index ? "done" : number === index ? "current" : "upcoming";
        }
      }
      player?.cancel();
      copy?.remove();
      const source = phones.get(index);
      if (source) {
        copy = source.cloneNode(true);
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
            entry.target.dataset.partnerCaption
          );
          if (entry.isIntersecting) crossing.add(index);
          else crossing.delete(index);
        }
        if (crossing.size === 0) return;
        const next = Math.min(...crossing);
        if (next !== activeIndex) setActive(next, true);
      },
      { rootMargin: ACTIVE_BAND_ROOT_MARGIN, threshold: 0 }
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
        caption.closest(".xp-beat")?.removeAttribute("data-state");
      }
    };
  }
  function startDemo(beatsRoot) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    let pinned;
    let unmount;
    let stopped = false;
    window.addEventListener("beforeprint", () => {
      stopped = true;
      unmount?.();
      unmount = void 0;
      pinned = void 0;
    });
    const sync = () => {
      if (stopped) return;
      const next = shouldPinPhone({
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        documentHeight: document.documentElement.scrollHeight,
        hasIntersectionObserver: true
      });
      if (next === pinned) return;
      unmount?.();
      pinned = next;
      unmount = next ? mountPinned(beatsRoot) : void 0;
    };
    sync();
    window.addEventListener("resize", sync, { passive: true });
  }
  function showErrors(form, errors) {
    for (const element of form.querySelectorAll(
      "[data-apply-error]"
    )) {
      const field = element.dataset.applyError;
      const text = errors[field];
      element.hidden = text === void 0;
      const slot = element.querySelector("span");
      if (slot) slot.textContent = text ?? "";
      const control = form.querySelector(`[name="${field}"][aria-describedby]`);
      control?.setAttribute("aria-invalid", text === void 0 ? "false" : "true");
    }
    const count = Object.keys(errors).length;
    const alert = form.querySelector("[data-apply-alert]");
    const line = form.querySelector("[data-apply-alert-text]");
    if (alert) alert.hidden = count === 0;
    if (line) line.textContent = count === 0 ? "" : partnerErrorLine(count);
    const first = firstWrongField(errors);
    if (first !== void 0)
      form.querySelector(`[name="${first}"]`)?.focus();
  }
  function startForm(form) {
    const send = form.querySelector("[data-apply-send]");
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
    window.addEventListener("pageshow", () => {
      send?.removeAttribute("aria-busy");
      if (send) send.textContent = sendText;
    });
  }
  function start() {
    const beats = document.querySelector("[data-partner-beats]");
    if (beats) startDemo(beats);
    const form = document.querySelector("[data-apply-form]");
    if (form) startForm(form);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
