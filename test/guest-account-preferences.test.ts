import assert from "node:assert/strict";
import test from "node:test";
import { NodeSqliteDatabase } from "../packages/platform-core/src/node-sqlite-database.js";
import { createPlatformAccounts } from "../packages/platform-core/src/accounts/accounts.js";
import { SqliteGuestAccountPreferences } from "../packages/platform-core/src/accounts/preferences.js";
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
