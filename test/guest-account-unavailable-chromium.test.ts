import assert from "node:assert/strict";
import test from "node:test";
import { launchRealBrowser } from "./helpers/chrome-devtools.js";
import { CapturingEmailSender } from "./helpers/guest-account-sign-in.js";
import { restartFixture } from "./helpers/guest-restart.js";

// Defect 3: on staging, sign-in email is off, so /account returns 503 "Sign-in is not available right now". The page
// must still be inside the shell: the tab bar (or side navigation) with Account current and the Ask bar "Ask the
// concierge", never a dead end. The shipped message and status code stay (ADR 0093, 0078).

const VISIBLE_COUNT = (selector: string) =>
  `[...document.querySelectorAll(${JSON.stringify(selector)})].filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none').length`;

test("Defect 3: with sign-in unavailable, /account is inside the shell with Account current and the Ask bar", async () => {
  const fixture = await restartFixture({}, { sessionScopedGuestPrincipals: true, guestAccounts: { codeHashingKey: "", sender: new CapturingEmailSender() } });
  const browser = await launchRealBrowser();
  try {
    const tab = await browser.createTab();
    for (const [width, height] of [[390, 844], [1280, 800]] as const) {
      await tab.setViewport(width, height);
      const response = await fetch(`${fixture.base}/account`, { headers: { cookie: fixture.cookie, accept: "text/html" }, redirect: "manual" });
      assert.equal(response.status, 503, `at ${width} the shipped status code is kept`);
      await tab.navigate(`${fixture.base}/account`);
      await tab.waitForFunction("document.readyState === 'complete' && document.styleSheets.length > 0", 5_000);
      const page = await tab.evaluate<{
        nav: number;
        currentAccount: number;
        tabbar: number;
        sidenav: number;
        ask: string | null;
        errorCode: string | null;
        status: string | null;
        overflow: boolean;
      }>(`(() => {
        const ask = document.querySelector(".ui-ask a");
        return {
          nav: ${VISIBLE_COUNT('nav[aria-label="Main"]')},
          currentAccount: [...document.querySelectorAll('[aria-current="page"]')].filter((el) => /Account/.test(el.textContent ?? "") && el.getClientRects().length > 0 && getComputedStyle(el).display !== "none").length,
          tabbar: ${VISIBLE_COUNT(".ui-tabbar")},
          sidenav: ${VISIBLE_COUNT(".ui-sidenav")},
          ask: ask ? ask.textContent.trim() : null,
          errorCode: document.querySelector("[data-error-code]")?.getAttribute("data-error-code") ?? null,
          status: document.querySelector("[data-status]")?.getAttribute("data-status") ?? null,
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      })()`);
      const label = `at ${width}`;
      assert.ok(page.nav >= 1, `${label}: a Main navigation is shown, so the page is not a dead end`);
      assert.equal(page.currentAccount, 1, `${label}: Account is the current place`);
      assert.equal(width >= 768 ? page.sidenav : page.tabbar, 1, `${label}: ${width >= 768 ? "the side navigation" : "the tab bar"} shows the places`);
      assert.equal(page.ask, "Ask the concierge", `${label}: the Ask bar opens the concierge`);
      assert.equal(page.errorCode, "ACCOUNT_SIGN_IN_UNAVAILABLE", `${label}: the shipped code is kept`);
      assert.equal(page.status, "503", `${label}: the shipped status is kept on the page`);
      assert.equal(page.overflow, false, `${label}: no horizontal overflow`);
    }
  } finally {
    await browser.close();
    await fixture.close();
  }
});
