import assert from "node:assert/strict";
import test from "node:test";
import { NodeSqliteDatabase } from "../packages/platform-core/src/node-sqlite-database.js";
import { createPlatformAccounts } from "../packages/platform-core/src/accounts/accounts.js";
import { SqliteGuestAccountPreferences } from "../packages/platform-core/src/accounts/preferences.js";
import { GUEST_ASSISTANT_COPY, guestToolProgressLabel } from "../apps/web-agent/src/guest-content.js";
import { createShortletAssistantPack, executeAssistantTool } from "../apps/local-guest/src/assistant/shortlet-assistant-pack.js";
import { createInitialTaskState } from "../apps/local-guest/src/assistant/assistant-state.js";
import { datedFixture, isScopeRequest, lastRoleIsTool, OPENROUTER, restartedDatedApp, scopeVerdict } from "./helpers/guest-date-fixtures.js";
import { clientWith, completion, type CapturedRequest } from "./helpers/openai-compatible-client.js";
import {
  accountFixture,
  getPage,
  postForm,
  signInDevice,
} from "./helpers/guest-account-sign-in.js";
import {
  accountGuestIdOf,
  accountPage,
  deviceCookies,
} from "./helpers/guest-account-page.js";

const EMAIL = "ada@example.test";
const TENANT_A = "tenant-alpha";
const TENANT_B = "tenant-beta";

test("Task 3.4 AC1: SqliteGuestAccountPreferences saves, reads, updates, clears, isolates tenants, and validates closed bounds", () => {
  const db = new NodeSqliteDatabase(":memory:");
  try {
    let now = new Date("2026-10-27T10:00:00.000Z");
    const accounts = createPlatformAccounts({
      database: db,
      codeHashingKey: "test-hashing-key-32-bytes-minimum!",
      clock: () => now,
      requests: { findBookingRequestIdsByContactEmail: () => [] },
    });

    assert.equal(accounts.preferences.find("gacct-missing", TENANT_A), null);

    const saved = accounts.preferences.save({
      accountGuestId: "gacct-1",
      tenantId: TENANT_A,
      preferredCity: "Lagos",
      preferredNeighbourhood: "Old Ikoyi",
      mustHaveAmenities: ["24_7_power_generator", "workspace"],
      typicalPartySize: 2,
    });
    assert.equal(saved.accountGuestId, "gacct-1");
    assert.equal(saved.tenantId, TENANT_A);
    assert.equal(saved.preferredCity, "Lagos");
    assert.equal(saved.preferredNeighbourhood, "Old Ikoyi");
    assert.deepEqual(saved.mustHaveAmenities, ["24_7_power_generator", "workspace"]);
    assert.equal(saved.typicalPartySize, 2);
    assert.equal(saved.updatedAt, "2026-10-27T10:00:00.000Z");

    // Tenant isolation: tenant B sees null and cannot clear tenant A's row.
    assert.equal(accounts.preferences.find("gacct-1", TENANT_B), null);
    assert.equal(accounts.preferences.clear("gacct-1", TENANT_B), false);
    assert.notEqual(accounts.preferences.find("gacct-1", TENANT_A), null);

    // Partial update preserves unspecified fields and advances updatedAt.
    now = new Date("2026-10-27T11:00:00.000Z");
    const updated = accounts.preferences.save({
      accountGuestId: "gacct-1",
      tenantId: TENANT_A,
      preferredCity: "Abuja",
      preferredNeighbourhood: "Maitama",
    });
    assert.equal(updated.preferredCity, "Abuja");
    assert.equal(updated.preferredNeighbourhood, "Maitama");
    assert.deepEqual(updated.mustHaveAmenities, ["24_7_power_generator", "workspace"]);
    assert.equal(updated.typicalPartySize, 2);
    assert.equal(updated.updatedAt, "2026-10-27T11:00:00.000Z");

    // Validation fails closed.
    assert.throws(() =>
      accounts.preferences.save({ accountGuestId: "gacct-1", tenantId: TENANT_A, preferredCity: "Kano" }),
    );
    assert.throws(() =>
      accounts.preferences.save({ accountGuestId: "gacct-1", tenantId: TENANT_A, preferredNeighbourhood: "x".repeat(81) }),
    );
    assert.throws(() =>
      accounts.preferences.save({
        accountGuestId: "gacct-1",
        tenantId: TENANT_A,
        mustHaveAmenities: ["a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9"],
      }),
    );
    assert.throws(() =>
      accounts.preferences.save({ accountGuestId: "gacct-1", tenantId: TENANT_A, typicalPartySize: 0 }),
    );
    assert.throws(() =>
      accounts.preferences.save({ accountGuestId: "gacct-1", tenantId: TENANT_A, typicalPartySize: 13 }),
    );

    assert.equal(accounts.preferences.clear("gacct-1", TENANT_A), true);
    assert.equal(accounts.preferences.find("gacct-1", TENANT_A), null);
    assert.equal(accounts.preferences.clear("gacct-1", TENANT_A), false);

    // Direct constructor also works standalone.
    const standalone = new SqliteGuestAccountPreferences(db);
    assert.equal(standalone.find("gacct-1", TENANT_A), null);
  } finally {
    db.close();
  }
});

test("Task 3.4 AC2: LocalGuestEnvironment.guestData fails closed for anonymous principals and persists for signed-in accounts", async () => {
  const { fixture } = await accountFixture();
  try {
    const anonPrincipal = fixture.environment.guestPrincipal().id;
    const tenantId = fixture.environment.config.tenantId;

    assert.equal(await fixture.environment.guestData.findPreferences(anonPrincipal, tenantId), null);
    await assert.rejects(
      () => fixture.environment.guestData.savePreferences({ guestId: anonPrincipal, tenantId, preferredCity: "Lagos" }),
      /ACCOUNT_REQUIRED/,
    );
    await assert.rejects(
      () => fixture.environment.guestData.clearPreferences(anonPrincipal, tenantId),
      /ACCOUNT_REQUIRED/,
    );
  } finally {
    await fixture.close();
  }
});

test("Task 3.4 AC3: /account renders saved preferences with formatted amenity labels and POST /account/preferences/clear clears them", async () => {
  const { fixture, sender } = await accountFixture();
  try {
    const device = await signInDevice(fixture, sender, EMAIL, fixture.cookie);
    const accountGuestId = accountGuestIdOf(fixture, EMAIL);
    const tenantId = fixture.environment.config.tenantId;

    const emptyPage = await accountPage(fixture.base, deviceCookies(device));
    assert.equal(emptyPage.status, 200);
    assert.match(emptyPage.body, /data-account-section="preferences"/);
    assert.match(emptyPage.body, /No stay preferences saved yet\./);
    assert.doesNotMatch(emptyPage.body, /\/account\/preferences\/clear/);

    await fixture.environment.guestData.savePreferences({
      guestId: accountGuestId,
      tenantId,
      preferredCity: "Lagos",
      preferredNeighbourhood: "Old Ikoyi",
      mustHaveAmenities: ["24_7_power_generator", "workspace"],
      typicalPartySize: 2,
    });

    const populatedPage = await accountPage(fixture.base, deviceCookies(device));
    assert.equal(populatedPage.status, 200);
    assert.ok(populatedPage.body.includes("Lagos"));
    assert.ok(populatedPage.body.includes("Old Ikoyi"));
    assert.ok(populatedPage.body.includes("24/7 backup power, Dedicated workspace"));
    assert.match(populatedPage.body, /data-fact="preferred-party-size"[^>]*>2</);
    assert.match(populatedPage.body, /action="\/account\/preferences\/clear"/);

    // Unsigned-in POST fails closed with 401.
    const unauthClear = await postForm(fixture.base, "/account/preferences/clear", {}, fixture.cookie);
    assert.equal(unauthClear.status, 401);

    // Cross-origin POST fails closed with 403.
    const crossOrigin = await fetch(`${fixture.base}/account/preferences/clear`, {
      method: "POST",
      headers: {
        cookie: deviceCookies(device),
        origin: "https://evil.example",
        "content-type": "application/x-www-form-urlencoded",
      },
      body: "",
      redirect: "manual",
    });
    assert.equal(crossOrigin.status, 403);

    // Authenticated same-origin clear succeeds and redirects with allowlisted notice.
    const cleared = await postForm(fixture.base, "/account/preferences/clear", {}, deviceCookies(device));
    assert.equal(cleared.status, 303);
    assert.equal(cleared.location, "/account?notice=preferences-cleared");

    const afterClear = await getPage(fixture.base, "/account?notice=preferences-cleared", deviceCookies(device));
    assert.equal(afterClear.status, 200);
    assert.match(afterClear.body, /data-notice="preferences-cleared"/);
    assert.match(afterClear.body, /No stay preferences saved yet\./);
    assert.doesNotMatch(afterClear.body, /\/account\/preferences\/clear/);
    assert.equal(await fixture.environment.guestData.findPreferences(accountGuestId, tenantId), null);
  } finally {
    await fixture.close();
  }
});

function linkPrincipalToActiveAccount(
  f: ReturnType<typeof datedFixture>,
  accountGuestId: string,
): void {
  const accounts = createPlatformAccounts({
    database: f.environment.database,
    codeHashingKey: "test-hashing-key-32-bytes-minimum!",
    clock: f.environment.clock,
    requests: { findBookingRequestIdsByContactEmail: () => [] },
  });
  const principalId = f.environment.guestPrincipal().id;
  const tenantId = f.environment.config.tenantId;
  const now = f.environment.clock().toISOString();
  f.environment.database
    .prepare(
      `INSERT OR IGNORE INTO guest_accounts (account_guest_id, tenant_id, email_normalized, status, email_revision, created_at, updated_at)
       VALUES (?, ?, ?, 'active', 1, ?, ?)`,
    )
    .run([accountGuestId, tenantId, `${accountGuestId}@example.test`, now, now]);
  f.environment.database
    .prepare(
      `INSERT OR IGNORE INTO guest_account_principals (principal_id, account_guest_id, tenant_id, linked_at)
       VALUES (?, ?, ?, ?)`,
    )
    .run([principalId, accountGuestId, tenantId, now]);
  void accounts;
}

test("Task 3.5 AC1: signed-in guest gets read-only preference hint in turnContext across cold restore; anonymous guest gets none", async () => {
  const capturedContexts: string[] = [];
  const captureModel = (requests: CapturedRequest[]) =>
    clientWith((request) => {
      requests.push(request);
      const messages = request.body.messages as readonly { readonly role: string; readonly content?: unknown }[];
      for (const m of messages) {
        if (m.role === "user" && typeof m.content === "string" && m.content.includes("Today is ")) {
          capturedContexts.push(m.content);
        }
      }
      if (isScopeRequest(request)) return completion({ content: JSON.stringify(scopeVerdict({}, ["greet"])) });
      return completion({ content: JSON.stringify({ kind: "clarify_stay", references: [] }) });
    }, OPENROUTER).client;

  // Anonymous guest: no hint.
  const anonReqs: CapturedRequest[] = [];
  const anonFixture = datedFixture(captureModel(anonReqs));
  try {
    await anonFixture.app.handleTurn("g-a1b2c3d401", "Hello");
    assert.ok(capturedContexts.length > 0);
    assert.equal(capturedContexts.some((c) => c.includes("Saved stay preferences")), false);
  } finally {
    anonFixture.close();
  }

  // Signed-in guest with saved preferences across cold restore: hint present.
  capturedContexts.length = 0;
  const signedReqs: CapturedRequest[] = [];
  const signedFixture = datedFixture(captureModel(signedReqs));
  try {
    linkPrincipalToActiveAccount(signedFixture, "gacct-pref-1");
    await signedFixture.environment.guestData.savePreferences({
      guestId: signedFixture.environment.guestPrincipal().id,
      tenantId: signedFixture.environment.config.tenantId,
      preferredCity: "Lagos",
      preferredNeighbourhood: "Old Ikoyi",
      mustHaveAmenities: ["24_7_power_generator", "workspace"],
      typicalPartySize: 2,
    });
    const restored = restartedDatedApp(signedFixture, captureModel(signedReqs));
    await restored.app.handleTurn("g-a1b2c3d402", "Hello");
    const expectedLine =
      "Saved stay preferences (hint only, never override explicit guest criteria or invent dates): city=Lagos; area=Old Ikoyi; amenities=24/7 backup power, Dedicated workspace; guests=2.";
    assert.ok(
      capturedContexts.some((c) => c.includes(expectedLine)),
      `Expected turnContext to include preference hint, got: ${JSON.stringify(capturedContexts)}`,
    );
  } finally {
    signedFixture.close();
  }
});

test("Task 3.5 AC2: save_stay_preferences persists closed values, rejects unknown values fail-closed, and refuses anonymous guests", async () => {
  assert.equal(guestToolProgressLabel("save_stay_preferences"), "Saving your stay preferences…");

  // 1. Anonymous guest calling executeAssistantTool gets sign_in_required and persists nothing.
  const anonFixture = datedFixture(clientWith(() => completion({ content: "{}" }), OPENROUTER).client);
  try {
    const res = await executeAssistantTool(
      "save_stay_preferences",
      { preferredCity: "Lagos", preferredNeighbourhood: "Old Ikoyi", mustHaveAmenities: ["wifi"], typicalPartySize: 2 },
      {
        environment: anonFixture.environment,
        taskState: createInitialTaskState(),
        threadId: "g-pref-exec-anon",
        taskId: "stays-1",
        userTextHistory: ["Save my preferences"],
        requestedArguments: {},
        now: anonFixture.environment.clock(),
        demoCheckIn: anonFixture.environment.config.demoCheckIn,
      },
    );
    assert.deepEqual(res.result, { saved: false, reason: "sign_in_required" });
  } finally {
    anonFixture.close();
  }

  // 2. Signed-in guest calling save_stay_preferences via planner round persists across cold restore.
  const plannerCalls: CapturedRequest[] = [];
  const f = datedFixture(
    clientWith((request) => {
      plannerCalls.push(request);
      if (isScopeRequest(request)) return completion({ content: JSON.stringify(scopeVerdict({}, ["search"])) });
      if (!lastRoleIsTool(request)) {
        return completion({
          tool_calls: [
            {
              id: "call_pref_1",
              type: "function",
              function: {
                name: "save_stay_preferences",
                arguments: JSON.stringify({
                  preferredCity: "Abuja",
                  preferredNeighbourhood: "Wuse 2",
                  mustHaveAmenities: ["wifi", "24_7_power_generator"],
                  typicalPartySize: 3,
                }),
              },
            },
          ],
        });
      }
      return completion({ content: JSON.stringify({ kind: "show_status", references: ["save_stay_preferences"] }) });
    }, OPENROUTER).client,
  );
  try {
    linkPrincipalToActiveAccount(f, "gacct-pref-2");
    const result = await f.app.handleTurn("g-a1b2c3d403", "Remember I prefer Maitama in Abuja for 3 guests with wifi and 24/7 power");
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.messages[0], GUEST_ASSISTANT_COPY.preferencesSaved);
    }
    const restored = restartedDatedApp(f, clientWith(() => completion({ content: "{}" }), OPENROUTER).client);
    const persisted = await restored.environment.guestData.findPreferences(
      restored.environment.guestPrincipal().id,
      restored.environment.config.tenantId,
    );
    assert.ok(persisted);
    assert.equal(persisted.preferredCity, "Abuja");
    assert.equal(persisted.preferredNeighbourhood, "Wuse 2");
    assert.deepEqual(persisted.mustHaveAmenities, ["wifi", "24_7_power_generator"]);
    assert.equal(persisted.typicalPartySize, 3);

    // 3. Invalid amenity / neighbourhood / party size fails closed.
    const pack = createShortletAssistantPack(f.environment);
    const initialState = createInitialTaskState();
    assert.ok(pack.validateToolCall("save_stay_preferences", { mustHaveAmenities: ["helipad"] }, initialState));
    assert.ok(pack.validateToolCall("save_stay_preferences", { preferredNeighbourhood: "Atlantis" }, initialState));
    assert.ok(pack.validateToolCall("save_stay_preferences", { preferredCity: "Kano" }, initialState));
    assert.ok(pack.validateToolCall("save_stay_preferences", { typicalPartySize: 0 }, initialState));
    assert.ok(pack.validateToolCall("save_stay_preferences", { typicalPartySize: 13 }, initialState));
  } finally {
    f.close();
  }
});

test("Task 3.5 AC3: saved preferences never invent dates or override explicit guest criteria in the current turn", async () => {
  const f = datedFixture(
    clientWith((request) => {
      if (isScopeRequest(request)) {
        return completion({
          content: JSON.stringify(scopeVerdict({ city: "Abuja", guests: 4 }, ["search"])),
        });
      }
      // Planner tries to search Abuja for 4 guests without dates — must NOT invent dates from preferences.
      if (!lastRoleIsTool(request)) {
        return completion({
          tool_calls: [
            {
              id: "call_search_no_date",
              type: "function",
              function: {
                name: "search_stays",
                arguments: JSON.stringify({ location: "Abuja", partySize: 4 }),
              },
            },
          ],
        });
      }
      return completion({ content: JSON.stringify({ kind: "clarify_stay", references: [] }) });
    }, OPENROUTER).client,
  );
  try {
    linkPrincipalToActiveAccount(f, "gacct-pref-3");
    await f.environment.guestData.savePreferences({
      guestId: f.environment.guestPrincipal().id,
      tenantId: f.environment.config.tenantId,
      preferredCity: "Lagos",
      preferredNeighbourhood: "Old Ikoyi",
      typicalPartySize: 2,
    });
    const restored = restartedDatedApp(
      f,
      clientWith((request) => {
        if (isScopeRequest(request)) {
          return completion({
            content: JSON.stringify(scopeVerdict({ city: "Abuja", guests: 4 }, ["search"])),
          });
        }
        return completion({ content: JSON.stringify({ kind: "clarify_stay", references: [] }) });
      }, OPENROUTER).client,
    );
    const res = await restored.app.handleTurn("g-a1b2c3d404", "Find stays in Abuja for 4 guests");
    assert.equal(res.ok, true);
    if (res.ok) {
      // Explicit guest criteria ("Abuja", 4 guests) must not be overridden by Lagos/Old Ikoyi/2, and checkIn must stay undefined.
      const state = restored.app.getState("g-a1b2c3d404");
      assert.equal(state?.criteria?.when?.checkIn, undefined);
      assert.notEqual(state?.criteria?.where?.area, "Old Ikoyi");
      assert.notEqual(state?.criteria?.guests?.count, 2);
    }
  } finally {
    f.close();
  }
});
