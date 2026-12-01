import type { SqlDatabase } from "../sql-database.js";

/**
 * Closed-vocabulary reusable stay preferences anchored to a signed-in Guest Account (ADR 0075, 0093, 0101).
 * Never stores free-form PII, notes, or dates.
 */
export interface GuestAccountPreferences {
  readonly accountGuestId: string;
  readonly tenantId: string;
  readonly preferredCity: string | null;
  readonly preferredNeighbourhood: string | null;
  readonly mustHaveAmenities: readonly string[];
  readonly typicalPartySize: number | null;
  readonly updatedAt: string;
}

export interface SaveGuestAccountPreferencesInput {
  readonly accountGuestId: string;
  readonly tenantId: string;
  readonly preferredCity?: string | null;
  readonly preferredNeighbourhood?: string | null;
  readonly mustHaveAmenities?: readonly string[];
  readonly typicalPartySize?: number | null;
}

const ALLOWED_CITIES: ReadonlySet<string> = new Set(["Lagos", "Abuja"]);
const MAX_NEIGHBOURHOOD_LENGTH = 80;
const MAX_AMENITIES = 8;
const MAX_AMENITY_ID_LENGTH = 64;
const MIN_PARTY_SIZE = 1;
const MAX_PARTY_SIZE = 12;

export const GUEST_ACCOUNT_PREFERENCES_SCHEMA = `CREATE TABLE IF NOT EXISTS guest_account_preferences (
      account_guest_id TEXT NOT NULL,
      tenant_id TEXT NOT NULL,
      preferred_city TEXT,
      preferred_neighbourhood TEXT,
      must_have_amenities_json TEXT NOT NULL DEFAULT '[]',
      typical_party_size INTEGER,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (account_guest_id, tenant_id)
    )`;

function requireScopeId(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 200) throw new Error(`Invalid ${label}`);
  return trimmed;
}

function normalizePreferredCity(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new Error("Preferred city must be a string or null");
  const trimmed = value.trim();
  if (!ALLOWED_CITIES.has(trimmed)) throw new Error("Preferred city is not supported");
  return trimmed;
}

function normalizePreferredNeighbourhood(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new Error("Preferred neighbourhood must be a string or null");
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_NEIGHBOURHOOD_LENGTH || /[\r\n\t\0]/.test(trimmed)) {
    throw new Error("Preferred neighbourhood is invalid");
  }
  return trimmed;
}

function normalizeMustHaveAmenities(value: readonly string[] | undefined): readonly string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("Must-have amenities must be an array");
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") throw new Error("Amenity identifier must be a string");
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > MAX_AMENITY_ID_LENGTH || /[\r\n\t\0]/.test(trimmed)) {
      throw new Error("Amenity identifier is invalid");
    }
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    unique.push(trimmed);
    if (unique.length > MAX_AMENITIES) throw new Error(`At most ${MAX_AMENITIES} must-have amenities are allowed`);
  }
  return Object.freeze(unique);
}

function normalizeTypicalPartySize(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < MIN_PARTY_SIZE || value > MAX_PARTY_SIZE) {
    throw new Error(`Typical party size must be an integer between ${MIN_PARTY_SIZE} and ${MAX_PARTY_SIZE}`);
  }
  return value;
}

function parseStoredAmenities(raw: unknown): readonly string[] {
  if (typeof raw !== "string") return Object.freeze([]);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return Object.freeze([]);
    const clean = parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0 && item.length <= MAX_AMENITY_ID_LENGTH)
      .slice(0, MAX_AMENITIES);
    return Object.freeze(clean);
  } catch {
    return Object.freeze([]);
  }
}

export class SqliteGuestAccountPreferences {
  readonly #database: SqlDatabase;
  readonly #clock: () => Date;

  constructor(database: SqlDatabase, options: { readonly clock?: () => Date; readonly createSchema?: boolean } = {}) {
    this.#database = database;
    this.#clock = options.clock ?? (() => new Date());
    if (options.createSchema !== false) database.exec(GUEST_ACCOUNT_PREFERENCES_SCHEMA);
  }

  find(accountGuestId: string, tenantId: string): GuestAccountPreferences | null {
    const accountId = accountGuestId.trim();
    const tenant = tenantId.trim();
    if (!accountId || !tenant) return null;
    const row = this.#database
      .prepare(
        `SELECT account_guest_id, tenant_id, preferred_city, preferred_neighbourhood, must_have_amenities_json, typical_party_size, updated_at
         FROM guest_account_preferences
         WHERE account_guest_id = $accountGuestId AND tenant_id = $tenantId`,
      )
      .get({ $accountGuestId: accountId, $tenantId: tenant }) as
      | {
          account_guest_id: string;
          tenant_id: string;
          preferred_city: string | null;
          preferred_neighbourhood: string | null;
          must_have_amenities_json: string;
          typical_party_size: number | null;
          updated_at: string;
        }
      | undefined;
    if (!row) return null;
    return Object.freeze({
      accountGuestId: row.account_guest_id,
      tenantId: row.tenant_id,
      preferredCity: typeof row.preferred_city === "string" ? row.preferred_city : null,
      preferredNeighbourhood: typeof row.preferred_neighbourhood === "string" ? row.preferred_neighbourhood : null,
      mustHaveAmenities: parseStoredAmenities(row.must_have_amenities_json),
      typicalPartySize: typeof row.typical_party_size === "number" && Number.isSafeInteger(row.typical_party_size) ? row.typical_party_size : null,
      updatedAt: String(row.updated_at),
    });
  }

  save(input: SaveGuestAccountPreferencesInput): GuestAccountPreferences {
    const accountGuestId = requireScopeId(input.accountGuestId, "accountGuestId");
    const tenantId = requireScopeId(input.tenantId, "tenantId");
    const existing = this.find(accountGuestId, tenantId);
    const preferredCity = input.preferredCity !== undefined ? normalizePreferredCity(input.preferredCity) : (existing?.preferredCity ?? null);
    const preferredNeighbourhood = input.preferredNeighbourhood !== undefined ? normalizePreferredNeighbourhood(input.preferredNeighbourhood) : (existing?.preferredNeighbourhood ?? null);
    const mustHaveAmenities = input.mustHaveAmenities !== undefined ? normalizeMustHaveAmenities(input.mustHaveAmenities) : (existing?.mustHaveAmenities ?? Object.freeze([]));
    const typicalPartySize = input.typicalPartySize !== undefined ? normalizeTypicalPartySize(input.typicalPartySize) : (existing?.typicalPartySize ?? null);
    const updatedAt = this.#clock().toISOString();

    this.#database
      .prepare(
        `INSERT INTO guest_account_preferences (account_guest_id, tenant_id, preferred_city, preferred_neighbourhood, must_have_amenities_json, typical_party_size, updated_at)
         VALUES ($accountGuestId, $tenantId, $preferredCity, $preferredNeighbourhood, $mustHaveAmenitiesJson, $typicalPartySize, $updatedAt)
         ON CONFLICT(account_guest_id, tenant_id) DO UPDATE SET
           preferred_city = excluded.preferred_city,
           preferred_neighbourhood = excluded.preferred_neighbourhood,
           must_have_amenities_json = excluded.must_have_amenities_json,
           typical_party_size = excluded.typical_party_size,
           updated_at = excluded.updated_at`,
      )
      .run({
        $accountGuestId: accountGuestId,
        $tenantId: tenantId,
        $preferredCity: preferredCity,
        $preferredNeighbourhood: preferredNeighbourhood,
        $mustHaveAmenitiesJson: JSON.stringify(mustHaveAmenities),
        $typicalPartySize: typicalPartySize,
        $updatedAt: updatedAt,
      });

    return Object.freeze({
      accountGuestId,
      tenantId,
      preferredCity,
      preferredNeighbourhood,
      mustHaveAmenities,
      typicalPartySize,
      updatedAt,
    });
  }

  clear(accountGuestId: string, tenantId: string): boolean {
    const accountId = accountGuestId.trim();
    const tenant = tenantId.trim();
    if (!accountId || !tenant) return false;
    const result = this.#database
      .prepare("DELETE FROM guest_account_preferences WHERE account_guest_id = $accountGuestId AND tenant_id = $tenantId")
      .run({ $accountGuestId: accountId, $tenantId: tenant });
    return result.changes > 0;
  }
}
