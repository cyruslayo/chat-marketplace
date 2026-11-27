import assert from "node:assert/strict";
import test from "node:test";
import { launchRealBrowser } from "./helpers/chrome-devtools.js";
import { restartFixture } from "./helpers/guest-restart.js";

// Staging runs with SHORTLET_DEMO=enabled, which inserts the demo banner right after <body>. The banner must not push the
// shell past the viewport: banner plus app fit exactly, so the composer and the tab bar (or the side navigation) stay
// pinned and the page never scrolls. ADR 0078, ADR 0105.

const VIEWPORTS = [
  [375, 812],
  [390, 844],
  [320, 568],
  [1280, 800],
] as const;

interface Layout {
  readonly viewportHeight: number;
  readonly documentHeight: number;
  readonly bannerVisible: boolean;
  readonly footBottom: number;
  readonly sidenavBottom: number;
  readonly footVisible: boolean;
  readonly sidenavVisible: boolean;
}

test("Defect 1: with the demo banner on, banner plus app fit the viewport on Find and Your stays at every size", async () => {
  const fixture = await restartFixture({ demo: true });
  const browser = await launchRealBrowser();
  try {
    const tab = await browser.createTab();
    for (const [width, height] of VIEWPORTS) {
      await tab.setViewport(width, height);
      for (const path of ["/", "/plans"]) {
        await tab.navigate(`${fixture.base}${path}`);
        await tab.waitForFunction("document.readyState === 'complete' && document.styleSheets.length > 0", 5_000);
        const layout = await tab.evaluate<Layout>(`(() => {
          const banner = document.querySelector('[data-demo-banner]');
          const foot = document.querySelector('.ui-tabbar');
          const sidenav = document.querySelector('.ui-sidenav');
          const visible = (el) => el !== null && el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none';
          return {
            viewportHeight: window.innerHeight,
            documentHeight: document.documentElement.scrollHeight,
            bannerVisible: visible(banner),
            footBottom: foot ? foot.getBoundingClientRect().bottom : -1,
            sidenavBottom: sidenav ? sidenav.getBoundingClientRect().bottom : -1,
            footVisible: visible(foot),
            sidenavVisible: visible(sidenav),
          };
        })()`);
        const label = `${path} at ${width}x${height}`;
        assert.equal(layout.bannerVisible, true, `${label}: the demo banner is shown`);
        // The document is exactly the viewport: the banner has not added height on top of a 100vh app.
        assert.ok(
          Math.abs(layout.documentHeight - layout.viewportHeight) <= 1,
          `${label}: document height ${layout.documentHeight} equals viewport ${layout.viewportHeight}`,
        );
        if (width >= 768) {
          assert.equal(layout.sidenavVisible, true, `${label}: the side navigation shows`);
          assert.equal(layout.footVisible, false, `${label}: the tab bar is hidden`);
          assert.ok(
            layout.sidenavBottom <= layout.viewportHeight + 0.5,
            `${label}: the whole side navigation is inside the viewport (bottom ${layout.sidenavBottom})`,
          );
        } else {
          assert.equal(layout.footVisible, true, `${label}: the tab bar shows`);
          assert.ok(
            layout.footBottom <= layout.viewportHeight + 0.5 && layout.footBottom > 0,
            `${label}: the whole tab bar is inside the viewport (bottom ${layout.footBottom})`,
          );
        }
      }
    }
  } finally {
    await browser.close();
    await fixture.close();
  }
});
