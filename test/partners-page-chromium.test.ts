import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LocalGuestEnvironment } from "../apps/local-guest/src/fixture.js";
import { startLocalGuestServer } from "../apps/local-guest/src/guest-server.js";
import { PARTNERS_DEMO_STEPS } from "../apps/local-guest/src/partners-copy.js";
import {
  launchRealBrowser,
  type RealBrowserTab,
} from "./helpers/chrome-devtools.js";

// Landing issue 17: the founding partners page in a real Chrome. Synthetic applicant only.
async function withPage(
  width: number,
  run: (
    tab: RealBrowserTab,
    base: string,
    environment: LocalGuestEnvironment,
  ) => Promise<void>,
  reducedMotion = true,
): Promise<void> {
  const directory = mkdtempSync(join(tmpdir(), "partners-browser-"));
  const environment = LocalGuestEnvironment.openNode({
    databasePath: join(directory, "guest.sqlite"),
  });
  const server = startLocalGuestServer({
    port: 0,
    environment,
    partnerPrivacyNoticeUrl: "https://example.com/privacy",
  });
  const base = `http://127.0.0.1:${await server.listen()}`;
  const browser = await launchRealBrowser({ headless: true });
  try {
    const tab = await browser.createTab();
    await tab.setReducedMotion(reducedMotion);
    await tab.setCssViewport(width, 900);
    await tab.navigate(`${base}/partners`);
    await tab.waitForSelector("[data-partner-beats]", 10_000);
    await run(tab, base, environment);
  } finally {
    await browser.close();
    await server.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

test("Landing 17 AC3: at 1280px with motion allowed, one phone pins beside the timeline and updates as each beat enters; at 390px and under reduced motion all six phones stay inline", async () => {
  await withPage(
    1280,
    async (tab) => {
      await tab.waitForSelector(".xp-beats.is-pinned", 10_000);
      const inlineHidden = await tab.evaluate<boolean>(
        "[...document.querySelectorAll('.xp-beat__screen')].every((s) => s.hidden)",
      );
      assert.equal(inlineHidden, true);
      const initialPhone = await tab.evaluate<string | null>(
        "document.querySelector('.xp-pinned .xp-phone')?.getAttribute('data-partner-screen') ?? null",
      );
      assert.equal(
        initialPhone,
        null,
        "Step 1 must not play off-screen before the user scrolls into it",
      );

      await tab.evaluate(`(() => {
        window.__partnerShows = [];
        const root = document.querySelector('.xp-pinned');
        new MutationObserver((records) => {
          for (const record of records) {
            const el = record.target;
            const play = el.closest('[data-partner-play]')?.dataset.partnerPlay ?? '?';
            if (record.attributeName === 'class') {
              const wasPending = (record.oldValue ?? '').split(/\\s+/).includes('xp-pending');
              const revealed = wasPending && !el.classList.contains('xp-pending') && el.classList.contains('xp-enter');
              if (revealed && el.dataset.partnerStage) {
                window.__partnerShows.push(play + '|stage' + el.dataset.partnerStage);
              }
            } else if (record.attributeName === 'hidden') {
              const revealed = record.oldValue !== null && !el.hasAttribute('hidden');
              if (revealed && el.dataset.partnerOnly) {
                window.__partnerShows.push(play + '|only' + el.dataset.partnerOnly);
              }
            }
          }
        }).observe(root, { subtree: true, attributes: true, attributeFilter: ['hidden', 'class'], attributeOldValue: true });
      })()`);

      const expectedReveals: Record<number, string[]> = {
        1: ["stage1", "stage2", "stage3"],
        2: ["only1", "stage2", "stage3", "stage4"],
        3: ["stage1", "stage2", "stage3"],
        4: ["stage1", "stage2", "stage3", "only3", "stage4"],
        5: ["stage1", "stage2", "stage3", "stage4"],
        6: ["stage1", "stage2", "stage3", "stage4"],
      };

      for (let step = 1; step <= 6; step += 1) {
        await tab.evaluate(
          `document.querySelector('[data-partner-caption="${step}"]').scrollIntoView({ block: 'center', behavior: 'instant' })`,
        );
        await tab.waitForFunction(
          `document.querySelector('.xp-beat[data-beat="${step}"]').dataset.state === 'current'`,
        );
        await tab.waitForFunction(
          "document.querySelectorAll('.xp-pinned .xp-pending').length === 0",
          6_000,
        );
        const state = await tab.evaluate<{
          screen: string | null;
          live: string | null;
          dimOpacity: string;
          pinnedTop: number | null;
          shows: string[];
        }>(
          `(() => {
            const pinned = document.querySelector('.xp-pinned');
            return {
              screen: pinned?.querySelector('.xp-phone')?.getAttribute('data-partner-screen') ?? null,
              live: pinned?.querySelector('[aria-live]')?.textContent ?? null,
              dimOpacity: getComputedStyle(document.querySelector('[data-partner-caption="${step === 1 ? 2 : 1}"]')).opacity,
              pinnedTop: pinned ? Math.round(pinned.getBoundingClientRect().top) : null,
              shows: (window.__partnerShows ?? []).filter((s) => s.startsWith('partner-${step}|')).map((s) => s.slice('partner-${step}|'.length)),
            };
          })()`,
        );
        assert.equal(state.screen, String(step));
        assert.equal(state.dimOpacity, "1", "dimmed via colour, never opacity");
        assert.equal(
          state.live,
          `Step ${step} of 6: ${PARTNERS_DEMO_STEPS[step - 1]!.name}`,
        );
        assert.ok(
          state.pinnedTop !== null &&
            state.pinnedTop >= 0 &&
            (step >= 2 && step <= 5 ? state.pinnedTop <= 48 : state.pinnedTop < 900),
          `expected .xp-pinned to stay sticky in viewport on step ${step}, got ${state.pinnedTop}`,
        );
        assert.deepEqual(
          state.shows,
          expectedReveals[step],
          `expected scroll-triggered reveals on step ${step}`,
        );
      }

      // Scrolling back to Step 1 shows it immediately in final state without replaying.
      await tab.evaluate(
        "document.querySelector('[data-partner-caption=\"1\"]').scrollIntoView({ block: 'center', behavior: 'instant' })",
      );
      await tab.waitForFunction(
        "document.querySelector('.xp-beat[data-beat=\"1\"]').dataset.state === 'current'",
      );
      const revisited = await tab.evaluate<{
        screen: string | null;
        pending: number;
        totalShowsFor1: number;
      }>(
        `({
          screen: document.querySelector('.xp-pinned .xp-phone')?.getAttribute('data-partner-screen') ?? null,
          pending: document.querySelectorAll('.xp-pinned .xp-pending').length,
          totalShowsFor1: (window.__partnerShows ?? []).filter((s) => s.startsWith('partner-1|')).length,
        })`,
      );
      assert.equal(revisited.screen, "1");
      assert.equal(revisited.pending, 0);
      assert.equal(revisited.totalShowsFor1, 3, "Step 1 must not replay when revisited");
    },
    false,
  );

  for (const [width, reduced] of [
    [390, false],
    [1280, true],
  ] as const) {
    await withPage(
      width,
      async (tab) => {
        const state = await tab.evaluate<{ pinned: boolean; visiblePhones: number }>(
          `({
            pinned: document.querySelector('[data-partner-beats]').classList.contains('is-pinned'),
            visiblePhones: [...document.querySelectorAll('.xp-beat__screen .xp-phone')].filter((p) => p.getClientRects().length > 0).length,
          })`,
        );
        assert.equal(state.pinned, false);
        assert.equal(state.visiblePhones, 6);
      },
      reduced,
    );
  }
});

test("Landing 17 AC6: the browser check shows the same messages, focuses the first wrong field and sends nothing; a good form is stored", async () => {
  await withPage(390, async (tab, base, environment) => {
    const set = (id: string, value: string): string =>
      `document.getElementById('f-${id}').value = ${JSON.stringify(value)};`;
    await tab.evaluate(
      `${set("fullName", "Test Applicant")}${set("phone", "0801")}document.querySelector('[data-apply-send]').click()`,
    );
    const wrong = await tab.evaluate<{
      path: string;
      errors: string[];
      focus: string;
      alert: string;
    }>(
      "({ path: location.pathname, errors: [...document.querySelectorAll('[data-apply-error]:not([hidden])')].map((e) => e.dataset.applyError), focus: document.activeElement.id, alert: document.querySelector('[data-apply-alert]').textContent })",
    );
    assert.equal(wrong.path, "/partners");
    assert.deepEqual(wrong.errors, [
      "business",
      "phone",
      "email",
      "area",
      "units",
      "stays",
      "consent",
    ]);
    assert.equal(wrong.focus, "f-business");
    assert.match(wrong.alert, /Not sent\. 7 answers need fixing/);
    await tab.evaluate(
      `${set("business", "Example Apartments Ltd")}${set("phone", "+234 801 234 5678")}${set("email", "applicant@example.com")}${set("area", "Wuse")}${set("units", "2 to 5")}document.querySelector('[name=stays]').checked = true; document.querySelector('[name=consent]').checked = true; document.querySelector('[data-apply-send]').click()`,
    );
    await tab.waitForText("Application sent.", 10_000);
    const sent = await tab.evaluate<{ href: string; inView: boolean }>(
      "(() => { const r = document.getElementById('application').getBoundingClientRect(); return { href: location.href, inView: r.top < innerHeight && r.bottom > 0 }; })()",
    );
    assert.equal(sent.href, `${base}/partners/applied#application`);
    assert.equal(sent.inView, true);
    assert.equal(
      environment.database
        .prepare("SELECT COUNT(*) AS n FROM partner_applications")
        .get()?.n,
      1,
    );
  });
});
