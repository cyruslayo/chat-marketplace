import assert from "node:assert/strict";
import test from "node:test";
import { launchRealBrowser } from "./helpers/chrome-devtools.js";
import { BOOKING_STAGE_PAGES, withStagePage } from "./helpers/guest-stage-pages.js";

// Defect 4 (ActionBar README): the action bar is sticky on phones and an inline panel at the end of the content from
// 768px, and the page keeps bottom padding equal to the bar so it never covers focused content. On Review request at
// 1280 the sticky bar floated over the "Edit ..." controls.

const REVIEW = BOOKING_STAGE_PAGES.find((spec) => spec.label === "Request review")!;

interface Measured {
  readonly position: string;
  readonly barTop: number;
  readonly barBottom: number;
  readonly controlsAbove: readonly { readonly text: string; readonly bottom: number }[];
  readonly controlsCovered: readonly string[];
  readonly mainPaddingBottom: number;
  readonly barHeight: number;
}

const MEASURE = `(() => {
  const bar = document.querySelector(".request-actions.ui-action-bar");
  const style = getComputedStyle(bar);
  const rect = bar.getBoundingClientRect();
  const barTop = rect.top;
  const barBottom = rect.bottom;
  const controls = [...bar.closest("main").querySelectorAll("a[href], button, input, summary, select, textarea")]
    .filter((el) => !bar.contains(el) && el.getClientRects().length > 0);
  const covered = controls
    .filter((el) => {
      const b = el.getBoundingClientRect();
      return b.bottom > barTop + 0.5 && b.top < barBottom - 0.5;
    })
    .map((el) => (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 40));
  const controlsAbove = controls
    .filter((el) => el.getBoundingClientRect().bottom <= barTop + 0.5)
    .map((el) => ({ text: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 40), bottom: el.getBoundingClientRect().bottom }));
  const main = bar.closest("main");
  return {
    position: style.position,
    barTop,
    barBottom,
    controlsAbove,
    controlsCovered: covered,
    mainPaddingBottom: parseFloat(getComputedStyle(main).paddingBottom),
    barHeight: rect.height,
  };
})()`;

test("Defect 4: at 1280 the action bar is inline and covers no focusable content; at 390 it stays sticky and content clears it", async () => {
  await withStagePage(REVIEW, async ({ fixture, path }) => {
    const browser = await launchRealBrowser();
    try {
      // Opening the base first gives the tab the session cookie the draft page needs.
      const tab = await browser.createTab(`${fixture.base}/`);
      await tab.waitForSelector("#composer-input", 10_000);
      // Desktop: an inline panel at the end of the content, no sticky/fixed bar over the controls.
      await tab.setViewport(1280, 800);
      await tab.navigate(`${fixture.base}${path}`);
      await tab.waitForSelector(".request-actions.ui-action-bar", 10_000);
      const desktop = await tab.evaluate<Measured>(MEASURE);
      assert.notEqual(desktop.position, "sticky", "at 1280 the bar is not sticky");
      assert.notEqual(desktop.position, "fixed", "at 1280 the bar is not fixed");
      assert.deepEqual(desktop.controlsCovered, [], "at 1280 no focusable element is covered by the bar");

      // Phone: sticky, and the last control above it can be scrolled fully into view.
      await tab.setViewport(390, 844);
      await tab.navigate(`${fixture.base}${path}`);
      await tab.waitForSelector(".request-actions.ui-action-bar", 10_000);
      const mobile = await tab.evaluate<Measured>(MEASURE);
      assert.equal(mobile.position, "sticky", "at 390 the bar stays sticky");
      // The last control above the bar can be scrolled fully into view without the sticky bar covering it.
      const reached = await tab.evaluate<boolean>(`(() => {
        const bar = document.querySelector(".request-actions.ui-action-bar");
        const main = bar.closest("main");
        const controls = [...main.querySelectorAll("a[href], button, input, summary, select, textarea")]
          .filter((el) => !bar.contains(el) && el.getClientRects().length > 0);
        const last = controls.at(-1);
        if (!last) return false;
        last.scrollIntoView({ block: "center" });
        const b = last.getBoundingClientRect();
        const barTop = bar.getBoundingClientRect().top;
        return b.top >= 0 && b.bottom <= barTop + 0.5;
      })()`);
      assert.equal(reached, true, "at 390 the last control above the bar scrolls fully into view without being covered");
      // The bar's own height is held clear at the end of the content, so nothing sits behind it.
      assert.ok(
        mobile.mainPaddingBottom + 1 >= mobile.barHeight,
        `at 390 the page keeps bottom padding (${mobile.mainPaddingBottom}) equal to the bar (${mobile.barHeight})`,
      );
    } finally {
      await browser.close();
    }
  });
});
