import assert from "node:assert/strict";
import test from "node:test";
import { launchRealBrowser } from "./helpers/chrome-devtools.js";
import { restartFixture } from "./helpers/guest-restart.js";

const LAGOS_SEARCH = "I need an apartment in Lagos from 10 Sept for 3 nights for 2 people";

test("AC1: Mobile inline discovery uses a single .chat-stream vertical scroll owner, peek carousel, and zero horizontal page overflow at 320px and 390px", async () => {
  const fixture = await restartFixture();
  const browser = await launchRealBrowser();
  try {
    for (const width of [320, 390]) {
      const tab = await browser.createTab();
      await tab.setViewport(width, 844);
      await tab.navigate(`${fixture.base}/`);
      await tab.focus("#composer-input");
      await tab.insertText(LAGOS_SEARCH);
      await tab.pressKey("Enter");
      await tab.waitForSelector("#active-workspace[data-surface-kind=\"discovery\"][data-mode=\"inline-surface\"] .stay-grid .stay-card", 15_000);

      const metrics = await tab.evaluate<{
        readonly streamOverflowY: string;
        readonly transcriptOverflowY: string;
        readonly workspaceOverflowY: string;
        readonly transcriptGutter: string;
        readonly workspaceGutter: string;
        readonly gridDisplay: string;
        readonly gridSnap: string;
        readonly cardCount: number;
        readonly dotCount: number;
        readonly dotTargetsOk: boolean;
        readonly docOverflow: boolean;
      }>(`(() => {
        const stream = document.getElementById("chat-stream");
        const transcript = document.getElementById("transcript");
        const workspace = document.getElementById("workspace-region");
        const grid = document.querySelector("#active-workspace .stay-grid");
        const dots = [...document.querySelectorAll("#active-workspace .stay-carousel__dot")];
        return {
          streamOverflowY: stream ? getComputedStyle(stream).overflowY : "",
          transcriptOverflowY: transcript ? getComputedStyle(transcript).overflowY : "",
          workspaceOverflowY: workspace ? getComputedStyle(workspace).overflowY : "",
          transcriptGutter: transcript ? getComputedStyle(transcript).scrollbarGutter : "",
          workspaceGutter: workspace ? getComputedStyle(workspace).scrollbarGutter : "",
          gridDisplay: grid ? getComputedStyle(grid).display : "",
          gridSnap: grid ? getComputedStyle(grid).scrollSnapType : "",
          cardCount: grid ? grid.querySelectorAll(":scope > .stay-card").length : 0,
          dotCount: dots.length,
          dotTargetsOk: dots.every((dot) => {
            const r = dot.getBoundingClientRect();
            return r.width >= 44 && r.height >= 44;
          }),
          docOverflow: document.documentElement.scrollWidth > window.innerWidth,
        };
      })()`);

      assert.equal(metrics.streamOverflowY, "auto", `width ${width}: .chat-stream owns vertical scroll`);
      assert.equal(metrics.transcriptOverflowY, "visible", `width ${width}: #transcript flows in .chat-stream`);
      assert.equal(metrics.workspaceOverflowY, "visible", `width ${width}: inline #workspace-region flows in .chat-stream`);
      assert.equal(metrics.transcriptGutter, "auto", `width ${width}: no desktop scrollbar-gutter on mobile`);
      assert.equal(metrics.workspaceGutter, "auto", `width ${width}: no desktop scrollbar-gutter on mobile`);
      assert.equal(metrics.gridDisplay, "flex", `width ${width}: .stay-grid renders as horizontal carousel`);
      assert.match(metrics.gridSnap, /x\s+mandatory/, `width ${width}: carousel uses scroll-snap-type: x mandatory`);
      assert.ok(metrics.cardCount >= 2, `width ${width}: expected multiple stay cards`);
      assert.equal(metrics.dotCount, metrics.cardCount, `width ${width}: one carousel dot per card`);
      assert.equal(metrics.dotTargetsOk, true, `width ${width}: carousel dots meet 44x44px target`);
      assert.equal(metrics.docOverflow, false, `width ${width}: zero horizontal page overflow`);
      await tab.close();
    }
  } finally {
    await browser.close();
    await fixture.close();
  }
});

test("AC2: Mobile Edit search opens in native <dialog> bottom sheet without crushing workspace or overlapping bottom nav", async () => {
  const fixture = await restartFixture();
  const browser = await launchRealBrowser();
  try {
    const tab = await browser.createTab();
    await tab.setViewport(390, 844);
    await tab.navigate(`${fixture.base}/`);
    await tab.focus("#composer-input");
    await tab.insertText(LAGOS_SEARCH);
    await tab.pressKey("Enter");
    await tab.waitForSelector("#active-workspace .stay-grid .stay-card", 15_000);

    const workspaceHeightBefore = await tab.evaluate<number>("document.getElementById('workspace-region').getBoundingClientRect().height");
    assert.equal(await tab.clickButton("Edit search"), true);
    await tab.waitForFunction("document.getElementById('mobile-sheet-dialog')?.open === true", 5_000);

    const sheetState = await tab.evaluate<{
      readonly dialogOpen: boolean;
      readonly panelInDialog: boolean;
      readonly workspaceHeightAfter: number;
      readonly footBottom: number;
    }>(`(() => {
      const dialog = document.getElementById("mobile-sheet-dialog");
      const panel = document.getElementById("criteria-panel");
      const workspace = document.getElementById("workspace-region");
      const foot = document.querySelector(".ui-app__foot");
      return {
        dialogOpen: Boolean(dialog && dialog.open),
        panelInDialog: Boolean(dialog && panel && dialog.contains(panel)),
        workspaceHeightAfter: workspace ? workspace.getBoundingClientRect().height : 0,
        footBottom: foot ? Math.round(foot.getBoundingClientRect().bottom) : -1,
      };
    })()`);

    assert.equal(sheetState.dialogOpen, true);
    assert.equal(sheetState.panelInDialog, true);
    assert.ok(Math.abs(sheetState.workspaceHeightAfter - workspaceHeightBefore) <= 2, "workspace is not crushed when sheet opens");
    assert.equal(sheetState.footBottom, 844, "bottom tab bar stays pinned");

    assert.equal(await tab.clickButton("Close"), true);
    await tab.waitForFunction("document.getElementById('mobile-sheet-dialog')?.open === false", 5_000);
    assert.equal(await tab.evaluate<string>("document.activeElement?.id ?? ''"), "criteria-toggle");
  } finally {
    await browser.close();
    await fixture.close();
  }
});

test("AC3: Demo banner is compact on mobile, Unit Detail sticky bar is compact with clickable Back to results, and closed workspace leaves no dead padding", async () => {
  const fixture = await restartFixture({ demo: true });
  const browser = await launchRealBrowser();
  try {
    const tab = await browser.createTab();
    await tab.setViewport(390, 844);
    await tab.navigate(`${fixture.base}/`);
    await tab.waitForSelector("[data-demo-banner]", 5_000);

    const bannerHeight = await tab.evaluate<number>("document.querySelector('[data-demo-banner]').getBoundingClientRect().height");
    assert.ok(bannerHeight <= 80, `collapsed demo banner height ${bannerHeight}px <= 80px`);

    await tab.focus("#composer-input");
    await tab.insertText(LAGOS_SEARCH);
    await tab.pressKey("Enter");
    await tab.waitForSelector("#active-workspace .stay-grid .stay-card", 15_000);
    assert.equal(await tab.clickButton("View apartment"), true);
    await tab.waitForSelector("#active-workspace[data-mode=\"focused-surface\"] .unit-detail-root", 10_000);

    const unitMetrics = await tab.evaluate<{
      readonly barHeight: number;
      readonly hasSecondaryBack: boolean;
      readonly docOverflow: boolean;
    }>(`(() => {
      const bar = document.querySelector(".unit-action-bar");
      const secondary = document.querySelector(".unit-secondary-actions");
      return {
        barHeight: bar ? bar.getBoundingClientRect().height : 0,
        hasSecondaryBack: Boolean(secondary && /Back to results/i.test(secondary.textContent ?? "")),
        docOverflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    })()`);

    assert.ok(unitMetrics.barHeight > 0 && unitMetrics.barHeight <= 140, `compact sticky bar height ${unitMetrics.barHeight}px <= 140px`);
    assert.equal(unitMetrics.hasSecondaryBack, true, "Back to results remains accessible above sticky bar");
    assert.equal(unitMetrics.docOverflow, false, "no horizontal overflow on unit detail");

    assert.equal(await tab.clickButton("Back to conversation"), true);
    await tab.waitForFunction("document.getElementById('active-workspace').hidden === true", 5_000);
    const closedPaddingBottom = await tab.evaluate<string>("getComputedStyle(document.getElementById('workspace-region')).paddingBottom");
    assert.equal(closedPaddingBottom, "0px", "closed workspace leaves zero bottom padding gap");
  } finally {
    await browser.close();
    await fixture.close();
  }
});

test("AC4: 320px appbar has no overlap, focused header stays single-row, inline cards & composer are compact, stepper buttons work, and phone contact screen has zero overflow", async () => {
  const fixture = await restartFixture({ initialGuestPhoneNumber: null });
  const browser = await launchRealBrowser();
  try {
    const tab = await browser.createTab();
    await tab.setViewport(320, 568);
    await tab.navigate(`${fixture.base}/`);
    await tab.waitForSelector(".ui-appbar", 5_000);
    const appbar320 = await tab.evaluate<{ readonly overlap: boolean; readonly composerHeight: number }>(`(() => {
      const mode = document.querySelector(".ui-mode-label")?.getBoundingClientRect();
      const btn = document.getElementById("new-conversation")?.getBoundingClientRect();
      const composer = document.getElementById("composer")?.getBoundingClientRect();
      return {
        overlap: Boolean(mode && btn && mode.right > btn.left),
        composerHeight: composer ? Math.round(composer.height) : 0,
      };
    })()`);
    assert.equal(appbar320.overlap, false, "320px mode label does not collide with New button");
    assert.ok(appbar320.composerHeight <= 80, `compact composer height ${appbar320.composerHeight}px <= 80px`);

    await tab.setViewport(390, 844);
    await tab.focus("#composer-input");
    await tab.insertText(LAGOS_SEARCH);
    await tab.pressKey("Enter");
    await tab.waitForSelector("#active-workspace .stay-grid .stay-card", 15_000);

    const cardHeight = await tab.evaluate<number>("Math.round(document.querySelector('#active-workspace .stay-grid .stay-card').getBoundingClientRect().height)");
    assert.ok(cardHeight <= 520, `compact inline stay card height ${cardHeight}px <= 520px`);

    assert.equal(await tab.clickButton("Edit search"), true);
    await tab.waitForFunction("document.getElementById('mobile-sheet-dialog')?.open === true", 5_000);
    assert.equal(await tab.clickButton("2 guests"), true);
    await tab.waitForSelector("#criteria-guests", 5_000);
    await tab.evaluate("document.querySelector('[aria-label=\"Increase guests\"]').click()");
    assert.equal(await tab.evaluate<string>("document.getElementById('criteria-guests').value"), "3");
    await tab.evaluate("document.querySelector('[aria-label=\"Decrease guests\"]').click()");
    assert.equal(await tab.evaluate<string>("document.getElementById('criteria-guests').value"), "2");
    assert.equal(await tab.clickButton("Close"), true);
    await tab.waitForFunction("document.getElementById('mobile-sheet-dialog')?.open === false", 5_000);

    assert.equal(await tab.clickButton("View apartment"), true);
    await tab.waitForSelector("#active-workspace[data-mode=\"focused-surface\"] .unit-detail-root", 10_000);
    await tab.setViewport(320, 568);
    const header320Height = await tab.evaluate<number>("Math.round(document.querySelector('.workspace-heading--focused-surface').getBoundingClientRect().height)");
    assert.ok(header320Height <= 68, `320px focused header height ${header320Height}px <= 68px`);

    await tab.setViewport(390, 844);
    assert.equal(await tab.clickButton("Request to Book"), true);
    await tab.waitForSelector("#active-workspace .request-screen", 10_000);
    assert.equal(await tab.clickButton("Review request"), true);
    await tab.waitForSelector('#active-workspace input[type="tel"]', 10_000);
    const contactBounds = await tab.evaluate<{ readonly maxRight: number; readonly docOverflow: boolean }>(`(() => {
      const els = [...document.querySelectorAll("#active-workspace input, #active-workspace button, .workspace-heading--focused-surface button")];
      const maxRight = Math.max(0, ...els.map((el) => Math.round(el.getBoundingClientRect().right)));
      return { maxRight, docOverflow: document.documentElement.scrollWidth > window.innerWidth };
    })()`);
    assert.ok(contactBounds.maxRight <= 390, `phone contact controls stay inside 390px (maxRight=${contactBounds.maxRight})`);
    assert.equal(contactBounds.docOverflow, false, "zero horizontal overflow on phone contact screen");
  } finally {
    await browser.close();
    await fixture.close();
  }
});

test("AC5: HIG fixes prevent modal hijack across tabs/?context=, protect active drafts on New, keep phone errors in-form, show en-NG date preview, and dim empty Send", async () => {
  const fixture = await restartFixture({ initialGuestPhoneNumber: null });
  const browser = await launchRealBrowser();
  try {
    const tab = await browser.createTab();
    await tab.setViewport(390, 844);
    await tab.navigate(`${fixture.base}/`);
    await tab.waitForSelector("#composer-submit", 5_000);

    // Empty composer: Send is visually marked empty (data-empty="true") while remaining enabled for focus/a11y.
    assert.equal(await tab.evaluate<string>("document.getElementById('composer-submit')?.dataset.empty ?? ''"), "true");
    assert.equal(await tab.evaluate<boolean>("document.getElementById('composer-submit')?.disabled"), false);
    await tab.focus("#composer-input");
    await tab.insertText(LAGOS_SEARCH);
    assert.equal(await tab.evaluate<string>("document.getElementById('composer-submit')?.dataset.empty ?? ''"), "false");
    await tab.pressKey("Enter");
    await tab.waitForSelector("#active-workspace .stay-grid .stay-card", 15_000);

    // Open Edit search -> When chip -> verify en-NG date preview updates live.
    assert.equal(await tab.clickButton("Edit search"), true);
    await tab.waitForFunction("document.getElementById('mobile-sheet-dialog')?.open === true", 5_000);
    await tab.evaluate("document.querySelector('.criteria-chip[data-field=\"when\"]').click()");
    await tab.waitForSelector(".criteria-date-preview", 5_000);
    const previewInitial = await tab.evaluate<string>("document.querySelector('.criteria-date-preview')?.textContent ?? ''");
    assert.match(previewInitial, /2026/);
    await tab.evaluate(`(() => {
      const input = document.getElementById("criteria-check-in");
      input.value = "2026-09-12";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    const previewUpdated = await tab.evaluate<string>("document.querySelector('.criteria-date-preview')?.textContent ?? ''");
    assert.match(previewUpdated, /12/);
    assert.equal(await tab.clickButton("Close"), true);
    await tab.waitForFunction("document.getElementById('mobile-sheet-dialog')?.open === false", 5_000);

    // Advance to Phone contact screen.
    assert.equal(await tab.clickButton("View apartment"), true);
    await tab.waitForSelector("#active-workspace[data-mode=\"focused-surface\"] .unit-detail-root", 10_000);
    assert.equal(await tab.clickButton("Request to Book"), true);
    await tab.waitForSelector("#active-workspace .request-screen", 10_000);
    assert.equal(await tab.clickButton("Review request"), true);
    await tab.waitForSelector('#active-workspace input[type="tel"]', 10_000);

    // Phone contact screen hides redundant "Edit phone number" fallback link.
    assert.equal(await tab.evaluate<number>("document.querySelectorAll('#active-workspace .fallback-link').length"), 0);

    // Submitting empty phone keeps error in role="alert" inside the form without leaking "Please correct the field below." into chat.
    assert.equal(await tab.clickButton("Save phone number"), true);
    await tab.waitForSelector("#active-workspace [role='alert']", 5_000);
    const alertText = await tab.evaluate<string>("document.querySelector('#active-workspace [role=\"alert\"]')?.textContent ?? ''");
    assert.match(alertText, /Nigerian phone number/i);
    assert.equal(await tab.evaluate<boolean>("document.getElementById('transcript').textContent.includes('Please correct the field below.')"), false);

    // Clicking New while active contact/draft is open shows confirmation warning instead of wiping silently.
    assert.equal(await tab.clickButton("Back to conversation"), true);
    await tab.waitForFunction("document.getElementById('active-workspace').hidden === true", 5_000);
    assert.equal(await tab.clickButton("New conversation"), true);
    await tab.waitForFunction("!document.getElementById('new-conversation-confirm').hidden", 5_000);
    const confirmText = await tab.evaluate<string>("document.getElementById('new-conversation-confirm').textContent ?? ''");
    assert.match(confirmText, /unsent Booking Request draft/i);
    assert.equal(await tab.clickButton("Stay here"), true);
    await tab.waitForFunction("document.getElementById('new-conversation-confirm').hidden === true", 5_000);

    // Tab switch to /plans and back to Find (/), plus /?context=plans: dismissed phone sheet must NOT hijack screen.
    await tab.navigate(`${fixture.base}/plans`);
    await tab.waitForSelector(".ui-tabbar", 5_000);
    await tab.navigate(`${fixture.base}/`);
    await tab.waitForSelector("#workspace-reopen:not([hidden])", 10_000);
    assert.equal(await tab.evaluate<boolean>("document.getElementById('active-workspace').hidden"), true);

    await tab.navigate(`${fixture.base}/?context=plans`);
    await tab.waitForSelector("#workspace-reopen:not([hidden])", 10_000);
    assert.equal(await tab.evaluate<boolean>("document.getElementById('active-workspace').hidden"), true);

    // Results button on criteria strip restores search results cleanly from dismissed draft.
    assert.equal(await tab.evaluate<boolean>("!document.getElementById('criteria-results').hidden"), true);
    assert.equal(await tab.clickButton("Results"), true);
    await tab.waitForSelector("#active-workspace[data-surface-kind='discovery'] .stay-card", 10_000);
  } finally {
    await browser.close();
    await fixture.close();
  }
});
