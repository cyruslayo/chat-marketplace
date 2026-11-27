import assert from "node:assert/strict";
import test from "node:test";
import { launchRealBrowser } from "./helpers/chrome-devtools.js";
import { requestReadyFixture } from "./helpers/guest-ask-context.js";

// Defect 2 (issue 15 AC5, AskBar README, ADR 0106): opening an Ask bar link lands on the conversation with the subject
// shown and the composer in focus. A forged context lands on the same page with no subject, as a plain conversation.

const FOCUSED = `(() => {
  const active = document.activeElement;
  return { id: active ? active.id : null, tag: active ? active.tagName : null };
})()`;

test("Defect 2: an Ask bar link focuses the composer and shows the subject from the server", async () => {
  const fixture = await requestReadyFixture();
  const browser = await launchRealBrowser();
  try {
    const tab = await browser.createTab(`${fixture.base}/`);
    await tab.waitForSelector("#composer-input", 10_000);
    await tab.setViewport(390, 844);
    // Arrive from the stay's Ask bar link, exactly as the link builds it.
    await tab.navigate(`${fixture.base}/?context=${encodeURIComponent(`stay:${fixture.unitId}`)}`);
    await tab.waitForSelector('[data-ask-subject="stay"]', 10_000);
    await tab.waitForFunction("document.activeElement !== null && document.activeElement.id === 'composer-input'", 5_000);
    const focused = await tab.evaluate<{ id: string | null }>(FOCUSED);
    assert.equal(focused.id, "composer-input", "the composer is focused on arrival");
    const subject = await tab.evaluate<{ kind: string | null; title: string | null }>(`(() => {
      const section = document.querySelector("[data-ask-subject]");
      return { kind: section?.getAttribute("data-ask-subject") ?? null, title: section?.querySelector(".ui-ask-subject__title")?.textContent?.trim() ?? null };
    })()`);
    assert.equal(subject.kind, "stay", "the stay subject is shown");
    assert.equal(subject.title, fixture.unitTitle, "the subject names the stay");

    // A forged context on a fresh conversation: the plain conversation, no subject, composer still focused.
    await tab.navigate(`${fixture.base}/?threadId=${encodeURIComponent(`g-${crypto.randomUUID()}`)}&context=${encodeURIComponent("offer:forged-offer-id")}`);
    await tab.waitForSelector("#composer-input", 10_000);
    await tab.waitForFunction("document.activeElement !== null && document.activeElement.id === 'composer-input'", 5_000);
    const forged = await tab.evaluate<{ subject: number; focused: string | null }>(`(() => ({
      subject: document.querySelectorAll("[data-ask-subject]").length,
      focused: document.activeElement ? document.activeElement.id : null,
    }))()`);
    assert.equal(forged.subject, 0, "a forged context shows no subject");
    assert.equal(forged.focused, "composer-input", "the plain conversation still focuses the composer");
  } finally {
    await browser.close();
    await fixture.close();
  }
});
