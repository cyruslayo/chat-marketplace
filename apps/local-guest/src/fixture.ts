import { existsSync, mkdirSync, unlinkSync } from "node:fs";
import { dirname } from "node:path";
import { openNodeSqliteDatabase } from "../../../packages/platform-core/src/node-sqlite-database.js";
import type { SqlDatabase } from "../../../packages/platform-core/src/sql-database.js";
import type { GuestDataPort } from "./guest-data-port.js";
import { SqliteGuestAccountPreferences } from "../../../packages/platform-core/src/accounts/preferences.js";
import { RemoteGuestContactCache } from "./remote-guest-contact-cache.js";
import { SqliteAuditLog } from "../../../packages/platform-core/src/sqlite-audit-log.js";
import { SqliteTelemetry } from "../../../packages/platform-core/src/sqlite-telemetry.js";
import type { TelemetryEvent } from "../../../packages/platform-core/src/telemetry.js";
import {
  createPlatformCommandEnvelope,
  type AuditLog,
  type Telemetry,
  type CommandPrincipal,
} from "../../../packages/platform-core/src/index.js";
import {
  AvailabilityCalendar,
  SqliteOperatorRepresentativeGrantStore,
  SqliteGuestInteractionStore,
  SqliteBookingPaymentJourneyRepository,
  SqliteBookingStateRepository,
  SqliteBankTransferSessionStore,
  ManualTransferManager,
  SqliteManualTransferStore,
  type ManualTransferAccount,
  SqliteLivePaymentAttemptRegistry,
  SqliteAvailabilityStore,
  SqliteGuestContactRepository,
  GuestAccountContacts,
  UnitDiscoveryQuery,
  EXTENDED_STAY_POLICY,
  UnitRepository,
  JsonUnitRepository,
  type UnitRepositoryContract,
  unitPriceFromOwnerTerms,
  InMemorySecurityDepositAccountingRepository,
  type BookingContract,
  type ContractRepository,
  type ReservationLike,
  NoticeToEndManager,
  ExtendedStayExtensionManager,
  type ExtendedStayExtensionOptions,
  checkInNoticePorts,
  recordedNoticeRefundPort,
  SqliteCheckInSupportStore,
  SqliteOwnerPayableLedger,
  SqliteCancellationCaseRepository,
} from "../../../domains/shortlet/src/index.js";
import {
  PaystackPayments,
  type BankTransferProviderClient,
  type Payments,
  type PaystackClient,
  type ReceiptBlobStore,
} from "../../../packages/platform-core/src/payments/index.js";
import {
  createBookingRequestApplication,
  createConditionalOfferApplication,
  getConditionalOfferManager,
  createCardPaymentApplication,
  createBankTransferPaymentApplication,
  type BankTransferPaymentApplication,
  createBookingContractApplication,
  type BookingRequestApplication,
  type ConditionalOfferApplication,
  type CardPaymentApplication,
  type BookingContractApplication,
  GuestContactApplication,
} from "../../../apps/web/src/index.js";
import { SELF_BOOKING_ATTESTATION_VERSION } from "../../../domains/shortlet/src/index.js";
import { DEMO_TRUST_EXPIRES_ON } from "../../../domains/shortlet/src/index.js";
import { LocalBankTransferProvider } from "./local-bank-transfer-provider.js";

export const LOCAL_GUEST_PORT = 3001;

/** Default receipt size limit (5 MiB); a configuration default, overridable per deployment (ADR 0090). */
export const DEFAULT_RECEIPT_MAX_BYTES = 5 * 1024 * 1024;

/**
 * ADR 0105: accepts a disclosed Booking Request through the operator command path (grant, confirmation, offer issue and
 * audit). The staging composition supplies one; the fixture simulator never implements this.
 */
const MILLISECONDS_PER_SECOND = 1000;

export interface DemoRequestAcceptor {
  /** ADR 0105: seconds after disclosure before the demo accepts; zero accepts at once. */
  readonly delaySeconds: number;
  accept(requestId: string): void;
}

export interface LocalGuestFixtureConfig {
  readonly databasePath: string;
  /** Optional durable pilot inventory. When set, deterministic fixture seeding is disabled. */
  readonly inventoryPath?: string | null;
  readonly tenantId: string;
  readonly operatorId: string;
  readonly operatorName: string;
  readonly representativePersonId: string;
  readonly representativePersonName: string;
  readonly adminId: string;
  readonly guestId: string;
  readonly guestName: string;
  /** Test/demo seed; set null to exercise first-time contact collection. */
  readonly initialGuestPhoneNumber?: string | null;
  /** Test/demo seed; set null to exercise payment-time email collection. */
  readonly initialGuestContactEmail?: string | null;
  /** Keep false only for deterministic delivery-failure fixtures. */
  readonly autoDeliverRequests?: boolean;
  /** ADR 0105: the staging demo. Labels synthetic stays, shows the demo banner and accepts requests through the acceptor. */
  readonly demo?: boolean;
  readonly deployment?: "production" | "staging";
  /** ADR 0105: the demo flag is authoritative; opted-in Unit data alone does not enable this policy. */
  readonly extendedStayPolicy?: import("../../../domains/shortlet/src/index.js").ExtendedStayPolicy;
  /** ADR 0105: set only with `demo`; a request is accepted through this acceptor and nowhere else. */
  readonly demoRequestAcceptor?: DemoRequestAcceptor;
  /** Deterministic demo check-in; checkout is derived from requested nights. */
  readonly demoCheckIn: string;
  /** @deprecated Checkout is derived from the requested nights. */
  readonly demoCheckOut?: string;
  readonly clock?: () => Date;
  /** Local PSP fixture port, also used to prove pending/failed restart paths. */
  readonly verifyPayment?: (
    reference: string,
    amountKobo: number,
  ) => import("../../../domains/shortlet/src/index.js").PSPVerifyResult;
  readonly paystackClient?: PaystackClient;
  /** The platform Payments module (ADR 0099 rule 2). Built from the values below when not supplied. */
  readonly payments?: Payments;
  /**
   * The production transfer provider (Paystack Pay with Transfer, P2). Pass it only once the ADR 0047 certification
   * has passed in Paystack test mode (ADR 0088 activation); without it production offers no bank transfer.
   */
  readonly bankTransferProvider?: BankTransferProviderClient;
  /**
   * The one business account for manual bank transfer (ADR 0090). Configuration, never code; without it manual
   * transfer is never offered.
   */
  readonly manualTransferAccount?: ManualTransferAccount | null;
  /** ADR 0090 "a configured size limit" for receipts. Defaults to DEFAULT_RECEIPT_MAX_BYTES. */
  readonly receiptMaxBytes?: number;
  /** Production composition disables the deterministic PSP and requires Paystack. */
  readonly production?: boolean;
  readonly deterministicPsp?: boolean;
  /** Composition control: local pilot authority is bootstrapped separately. */
  readonly seedRepresentativeGrant?: boolean;
}

export const DEFAULT_LOCAL_GUEST_CONFIG: LocalGuestFixtureConfig = {
  databasePath: ".scratch/local-guest/guest_fixture.sqlite",
  inventoryPath: process.env.SHORTLET_INVENTORY_PATH ?? null,
  tenantId: "tenant-lagos-internal",
  operatorId: "op-lagos-owner-001",
  operatorName: "Eko Prime Living Ltd",
  representativePersonId: "person-owner-001",
  representativePersonName: "Babatunde Adeleke",
  adminId: "platform-admin-001",
  guestId: "guest-demo-101",
  guestName: "Demo Guest",
  initialGuestPhoneNumber: "+2348012345678",
  initialGuestContactEmail: "guest@example.com",
  autoDeliverRequests: true,
  demoCheckIn: "2026-09-10",
  demoCheckOut: "2026-09-13",
  production: false,
  deterministicPsp: true,
  seedRepresentativeGrant: true,
};

const INSPECTION_SCOPE = [
  "entire-place-possession",
  "structure-and-sanitation",
  "fire-and-emergency-readiness",
  "electrical-and-utilities",
  "locks-and-privacy",
  "access-controls",
  "cameras",
  "listing-accuracy",
  "current-media",
] as const;

const AUTHORITY_PERMISSIONS = [
  "advertise",
  "accept-bookings",
  "contract-guests",
  "provide-access",
  "collect-revenue",
  "manage-cancellations",
  "issue-refunds",
  "manage-incidents",
] as const;

/**
 * Local composition-side store for Booking Contracts produced by the real
 * CardPaymentManager confirmation path. It only records results that the
 * authoritative payment application returned; it never creates contracts.
 * Durable so a restarted application instance can re-serve the confirmed
 * Reservation summary from the same SQLite file.
 */
type LocalBookingSqlRow = Record<string, unknown>;

/** Table DDL, applied by the schema migrations (apps/cloudflare/src/schema.ts) and by this store's constructor. */
export const LOCAL_BOOKING_SCHEMA = `
      CREATE TABLE IF NOT EXISTS local_booking_contracts (
        contract_id TEXT PRIMARY KEY,
        contract_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS local_booking_reservations (
        reservation_id TEXT PRIMARY KEY,
        reservation_json TEXT NOT NULL
      );
    `;

class LocalBookingContractRepository implements ContractRepository {
  readonly #database: SqlDatabase;
  #closed = false;

  constructor(database: SqlDatabase) {
    this.#database = database;
    this.#database.exec(LOCAL_BOOKING_SCHEMA);
  }

  #rowContract(contractId: string): BookingContract | null {
    // A booking the back office confirmed (a verified manual transfer, B6) is written to the shared booking tables
    // by that process; read it from there when this process never recorded it.
    const row = (this.#database
      .prepare(
        "SELECT contract_json FROM local_booking_contracts WHERE contract_id = $id",
      )
      .get({ $id: contractId }) ??
      this.#sharedRow(
        "SELECT contract_json FROM booking_contracts WHERE contract_id = $id",
        contractId,
      )) as { contract_json?: string } | undefined;
    if (!row || typeof row.contract_json !== "string") return null;
    try {
      const parsed: unknown = JSON.parse(row.contract_json);
      return parsed !== null &&
        typeof parsed === "object" &&
        !Array.isArray(parsed)
        ? (parsed as BookingContract)
        : null;
    } catch {
      return null;
    }
  }

  recordConfirmedOutcome(
    reservation: ReservationLike,
    contract: BookingContract,
  ): void {
    this.#database.transaction(() => {
      this.#database
        .prepare(
          "INSERT INTO local_booking_contracts (contract_id, contract_json) VALUES ($id, $json) ON CONFLICT(contract_id) DO UPDATE SET contract_json = excluded.contract_json",
        )
        .run({ $id: contract.contractId, $json: JSON.stringify(contract) });
      this.#database
        .prepare(
          "INSERT INTO local_booking_reservations (reservation_id, reservation_json) VALUES ($id, $json) ON CONFLICT(reservation_id) DO UPDATE SET reservation_json = excluded.reservation_json",
        )
        .run({
          $id: reservation.reservationId,
          $json: JSON.stringify(reservation),
        });
    });
  }

  findContractById(contractId: string): BookingContract | null {
    return this.#rowContract(contractId);
  }

  #sharedRow(sql: string, id: string): LocalBookingSqlRow | undefined {
    try {
      return this.#database.prepare(sql).get({ $id: id });
    } catch {
      return undefined;
    }
  }

  findArrivalDataByContractId(_contractId: string): null {
    // Arrival data stays locked in the local demo; the protected view
    // (full address / access instructions) is not part of this milestone.
    return null;
  }

  findReservationById(reservationId: string): ReservationLike | null {
    const row = (this.#database
      .prepare(
        "SELECT reservation_json FROM local_booking_reservations WHERE reservation_id = $id",
      )
      .get({ $id: reservationId }) ??
      this.#sharedRow(
        "SELECT reservation_json FROM booking_reservations WHERE reservation_id = $id",
        reservationId,
      )) as { reservation_json?: string } | undefined;
    if (!row || typeof row.reservation_json !== "string") return null;
    try {
      const parsed: unknown = JSON.parse(row.reservation_json);
      return parsed !== null &&
        typeof parsed === "object" &&
        !Array.isArray(parsed)
        ? (parsed as ReservationLike)
        : null;
    } catch {
      return null;
    }
  }

  close(): void {
    if (!this.#closed) this.#closed = true;
  }
}

/**
 * What a composition hands the environment (ADR 0004: one handle, one inventory). The environment performs no
 * filesystem access of its own; `LocalGuestEnvironment.openNode` is the Node composition that builds these from paths.
 */
export interface LocalGuestEnvironmentDependencies {
  /** The one authoritative handle. Borrowed: the environment never closes it. */
  readonly database: SqlDatabase;
  readonly unitRepository: UnitRepositoryContract;
  /** Seed the deterministic demo units into `unitRepository`. Demo and test compositions only. */
  readonly seedDemoUnits?: boolean;
  /** Where manual-transfer receipt bytes live (ADR 0090). Defaults to the shared SQLite file; Cloudflare passes R2. */
  readonly receiptBlobs?: ReceiptBlobStore;
  /**
   * ADR 0075/0079: an observational sink for already-redacted telemetry. The Cloudflare composition forwards these
   * to Workers Logs; Node passes none. The durable table stays authoritative.
   */
  readonly telemetrySink?: (event: TelemetryEvent) => void;
  /** Cloudflare supplies PLATFORM's async thread/session/contact authority; local compositions use SQLite below. */
  readonly guestData?: GuestDataPort;
  readonly guestDataIsRemote?: boolean;
}

export class LocalGuestEnvironment {
  readonly config: LocalGuestFixtureConfig;
  /** The effective request policy, derived only from the authoritative demo composition. */
  readonly extendedStayPolicy?: import("../../../domains/shortlet/src/index.js").ExtendedStayPolicy;
  readonly clock: () => Date;
  readonly unitRepository: UnitRepositoryContract;
  readonly calendar: AvailabilityCalendar;
  readonly grantStore: SqliteOperatorRepresentativeGrantStore;
  readonly audit: AuditLog;
  readonly telemetry: Telemetry;
  readonly discoveryQuery: UnitDiscoveryQuery;
  readonly bookingRequestApp: BookingRequestApplication;
  readonly conditionalOfferApp: ConditionalOfferApplication;
  readonly cardPaymentApp: CardPaymentApplication;
  /** ADR 0092 Notice to End (monthly-stays issue 17): constructed in every deployment; the policy is the Extended Stay policy. */
  readonly noticeToEnd: NoticeToEndManager;
  readonly extensions: ExtendedStayExtensionManager;
  /** The platform Payments module this environment composed (ADR 0099 rule 2); undefined when hosted checkout is off. */
  readonly payments?: Payments;
  /**
   * Bank transfer through the provider port (P1, ADR 0047). Composed with the deterministic local provider only;
   * production has none until the Paystack adapter (P2), so a transfer can never start with an invented account.
   */
  readonly bankTransferApp: BankTransferPaymentApplication | null;
  /** Manual bank transfer with receipt (P5, ADR 0090); null unless a business account is configured. */
  readonly manualTransfers: ManualTransferManager | null;
  readonly contractApp: BookingContractApplication;
  readonly contractRepository: LocalBookingContractRepository;
  readonly interactionStore: SqliteGuestInteractionStore;
  readonly guestData: GuestDataPort;
  readonly guestDataIsRemote: boolean;
  readonly livePaymentAttempts: SqliteLivePaymentAttemptRegistry;
  readonly cancellationCases: SqliteCancellationCaseRepository;
  readonly guestContactApp: GuestContactApplication;
  readonly remoteGuestContacts: RemoteGuestContactCache | null;
  #searchCounter = 0;
  readonly #database: SqlDatabase;
  #ownsDatabase = false;
  #closed = false;

  /**
   * Today's path-based composition: creates the directory, opens the SQLite file and picks the JSON or in-memory
   * inventory. The returned environment owns its handle and closes it in `close()`.
   */
  static openNode(
    config: Partial<LocalGuestFixtureConfig> = {},
  ): LocalGuestEnvironment {
    const merged = { ...DEFAULT_LOCAL_GUEST_CONFIG, ...config };
    mkdirSync(dirname(merged.databasePath), { recursive: true });
    // One durable SQLite file backs every authoritative repository in this
    // composition. A restarted application instance opens a fresh connection
    // over the same file; no application state is retained in memory across
    // the restart boundary. ADR-0039/0041/0070/0079.
    const database = openNodeSqliteDatabase(merged.databasePath);
    try {
      const environment = new LocalGuestEnvironment(config, {
        database,
        unitRepository: merged.inventoryPath
          ? new JsonUnitRepository(merged.inventoryPath)
          : new UnitRepository(),
        seedDemoUnits: !merged.inventoryPath,
      });
      environment.#ownsDatabase = true;
      return environment;
    } catch (error) {
      database.close();
      throw error;
    }
  }

  constructor(
    config: Partial<LocalGuestFixtureConfig>,
    dependencies: LocalGuestEnvironmentDependencies,
  ) {
    this.config = { ...DEFAULT_LOCAL_GUEST_CONFIG, ...config };
    if (this.config.demo === true && this.config.deployment === "production") {
      throw new Error("Demo booking behavior is refused in production (ADR 0105)");
    }
    // ADR 0092 as amended 1 Nov 2026: Extended Stays are on in every deployment, production included (owner decision).
    this.extendedStayPolicy = this.config.extendedStayPolicy ?? EXTENDED_STAY_POLICY;
    const extendedStayPolicy = this.extendedStayPolicy;
    // ADR 0105: only the staging demo labels Extended terms as demo terms.
    const demoTerms = this.config.demo === true;
    if (this.config.production && !this.config.paystackClient && !this.config.payments) {
      throw new Error(
        "Production Guest composition requires Paystack configuration",
      );
    }
    this.clock = this.config.clock ?? (() => new Date("2026-09-03T10:00:00Z"));

    this.#database = dependencies.database;
    const sqlDatabase = this.#database;
    const guestDataIsRemote = dependencies.guestDataIsRemote === true;
    if (guestDataIsRemote && dependencies.guestData === undefined) throw new Error("Remote Guest data authority is required for this composition");
    this.interactionStore = new SqliteGuestInteractionStore(sqlDatabase, { includeThreadSessionSchema: !guestDataIsRemote });
    // Issue 07: one contact view for reads and writes. A linked principal's email is the account email (ADR 0093, 0094).
    const contacts = guestDataIsRemote ? null : new SqliteGuestContactRepository(sqlDatabase);
    this.remoteGuestContacts = guestDataIsRemote ? new RemoteGuestContactCache() : null;
    this.guestContactApp = new GuestContactApplication(
      this.remoteGuestContacts ?? new GuestAccountContacts({ database: sqlDatabase, contacts: contacts! }),
    );
    const interactions = this.interactionStore;
    const preferences = guestDataIsRemote ? null : new SqliteGuestAccountPreferences(sqlDatabase, { clock: this.clock });
    const resolveActiveAccountId = (guestOrAccountId: string, tenantId: string): string | null => {
      const trimmed = guestOrAccountId.trim();
      if (!trimmed || !tenantId.trim()) return null;
      const hasAccountsTable = sqlDatabase
        .prepare("SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = 'guest_accounts'")
        .get() !== undefined;
      if (!hasAccountsTable) return null;
      const direct = sqlDatabase
        .prepare("SELECT account_guest_id FROM guest_accounts WHERE account_guest_id = ? AND tenant_id = ? AND status = 'active'")
        .get([trimmed, tenantId]);
      if (typeof direct?.account_guest_id === "string") return direct.account_guest_id;
      const hasLinksTable = sqlDatabase
        .prepare("SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = 'guest_account_principals'")
        .get() !== undefined;
      if (!hasLinksTable) return null;
      const linked = sqlDatabase
        .prepare(
          `SELECT p.account_guest_id
           FROM guest_account_principals p
           JOIN guest_accounts a ON a.account_guest_id = p.account_guest_id AND a.tenant_id = p.tenant_id
           WHERE p.principal_id = ? AND p.tenant_id = ? AND a.status = 'active'`,
        )
        .get([trimmed, tenantId]);
      return typeof linked?.account_guest_id === "string" ? linked.account_guest_id : null;
    };
    this.guestData = dependencies.guestData ?? {
      async saveSessionBinding(binding) { interactions.saveSessionBinding(binding); },
      async findSessionBinding(sessionId) { return interactions.findSessionBinding(sessionId); },
      async deleteSessionBinding(sessionId) { interactions.deleteSessionBinding(sessionId); },
      async deleteSessionBindingsForPrincipals(principalIds, tenantId) { interactions.deleteSessionBindingsForPrincipals(principalIds, tenantId); },
      async saveThread(thread) { interactions.saveThread(thread); },
      async findThread(threadId) { return interactions.findThread(threadId); },
      async findLaneTimeline(threadId, tenantId, taskId, cap) { return interactions.findLaneTimeline(threadId, tenantId, taskId, cap); },
      async appendProactiveLaneEvent(input) { return interactions.appendProactiveLaneEvent(input); },
      async findThreadsForPrincipal(principalId, tenantId) { return interactions.findThreadsForPrincipal(principalId, tenantId); },
      async findThreadsForPrincipals(principalIds, tenantId) { return interactions.findThreadsForPrincipals(principalIds, tenantId); },
      async findContact(guestId, tenantId) { return contacts!.find(guestId, tenantId); },
      async savePhone(input) { return contacts!.savePhone(input); },
      async saveEmail(input) { return contacts!.saveEmail(input); },
      async findPreferences(guestOrAccountId, tenantId) {
        const accountGuestId = resolveActiveAccountId(guestOrAccountId, tenantId);
        return accountGuestId ? preferences!.find(accountGuestId, tenantId) : null;
      },
      async savePreferences(input) {
        const accountGuestId = resolveActiveAccountId(input.guestId, input.tenantId);
        if (!accountGuestId) throw new Error("ACCOUNT_REQUIRED");
        return preferences!.save({
          accountGuestId,
          tenantId: input.tenantId,
          ...(input.preferredCity !== undefined ? { preferredCity: input.preferredCity } : {}),
          ...(input.preferredNeighbourhood !== undefined ? { preferredNeighbourhood: input.preferredNeighbourhood } : {}),
          ...(input.mustHaveAmenities !== undefined ? { mustHaveAmenities: input.mustHaveAmenities } : {}),
          ...(input.typicalPartySize !== undefined ? { typicalPartySize: input.typicalPartySize } : {}),
        });
      },
      async clearPreferences(guestOrAccountId, tenantId) {
        const accountGuestId = resolveActiveAccountId(guestOrAccountId, tenantId);
        if (!accountGuestId) throw new Error("ACCOUNT_REQUIRED");
        return preferences!.clear(accountGuestId, tenantId);
      },
    };
    this.guestDataIsRemote = guestDataIsRemote;
    if (!guestDataIsRemote &&
      this.config.initialGuestPhoneNumber &&
      !this.guestContactApp.get(this.guestPrincipal())
    )
      this.guestContactApp.submitPhone(
        { phoneNumber: this.config.initialGuestPhoneNumber },
        this.guestPrincipal(),
      );
    if (!guestDataIsRemote &&
      this.config.initialGuestContactEmail &&
      !this.guestContactApp.get(this.guestPrincipal())?.contactEmail
    )
      this.guestContactApp.submitEmail(
        { contactEmail: this.config.initialGuestContactEmail },
        this.guestPrincipal(),
      );
    this.livePaymentAttempts = new SqliteLivePaymentAttemptRegistry(
      this.interactionStore,
    );
    this.cancellationCases = new SqliteCancellationCaseRepository(
      sqlDatabase,
      this.clock,
    );

    this.grantStore = new SqliteOperatorRepresentativeGrantStore(
      sqlDatabase,
      { clock: this.clock },
    );
    this.unitRepository = dependencies.unitRepository;
    this.calendar = new AvailabilityCalendar({
      repository: this.unitRepository,
      store: new SqliteAvailabilityStore(sqlDatabase),
    });
    this.audit = new SqliteAuditLog(sqlDatabase);
    this.telemetry = new SqliteTelemetry(sqlDatabase, dependencies.telemetrySink === undefined ? {} : { sink: dependencies.telemetrySink });

    this.discoveryQuery = new UnitDiscoveryQuery({
      repository: this.unitRepository,
      audit: this.audit,
      telemetry: this.telemetry,
      clock: this.clock,
      ...(extendedStayPolicy ? { extendedStayPolicy } : {}),
      idFactory: () =>
        `guest-demo-${String(++this.#searchCounter).padStart(3, "0")}`,
    });

    // ADR 0023 as amended 1 Nov 2026: the confirmed Reservations are read for Continuous Occupancy (the same tables as below).
    const requestBookingState = new SqliteBookingStateRepository(sqlDatabase);
    this.bookingRequestApp = createBookingRequestApplication({
      repository: this.unitRepository,
      calendar: this.calendar,
      audit: this.audit,
      store: this.interactionStore,
      bookingState: requestBookingState,
      // ADR-0082: operator representative authority is evaluated through the
      // real server-side grant store on every consequential operator command.
      operatorAuthority: this.grantStore,
      clock: this.clock,
      guestContacts: this.guestContactApp.repository,
      ...(extendedStayPolicy ? { extendedStayPolicy } : {}),
      demoTerms,
    });

    this.conditionalOfferApp = createConditionalOfferApplication({
      bookingRequestApplication: this.bookingRequestApp,
      repository: this.unitRepository,
      audit: this.audit,
      calendar: this.calendar,
      store: this.interactionStore,
      clock: this.clock,
      operatorAuthority: this.grantStore,
      ...(extendedStayPolicy ? { extendedStayPolicy } : {}),
      demoTerms,
    });

    this.contractRepository = new LocalBookingContractRepository(
      this.#database,
    );
    const journeyRepository = new SqliteBookingPaymentJourneyRepository(sqlDatabase);
    const bookingState = new SqliteBookingStateRepository(sqlDatabase);

    // ADR 0099 rule 2: the host builds the platform Payments module once and passes it to the packs.
    const payments = this.config.payments ?? (this.config.paystackClient === undefined
      ? undefined
      : new PaystackPayments({
          card: this.config.paystackClient,
          ...(this.config.bankTransferProvider === undefined ? {} : { transfers: this.config.bankTransferProvider }),
        }));
    this.payments = payments;

    this.cardPaymentApp = createCardPaymentApplication({
      conditionalOfferApplication: this.conditionalOfferApp,
      repository: this.unitRepository,
      calendar: this.calendar,
      audit: this.audit,
      guestContacts: this.guestContactApp.repository,
      ...(extendedStayPolicy ? { extendedStayPolicy } : {}),
      ...(this.config.deterministicPsp === false
        ? {}
        : {
            // Local deterministic PSP stub: no live PSP, no credentials. The amount
            // is resolved from the authoritative checkout session, never the client.
            pspClient: {
              verifyTransaction: (pspReference: string) => {
                const session =
                  this.cardPaymentApp.getCheckoutSessionByReference(
                    pspReference,
                  );
                if (this.config.verifyPayment)
                  return this.config.verifyPayment(
                    pspReference,
                    session?.amountKobo ?? 0,
                  );
                return {
                  verified: true,
                  status: "success" as const,
                  amountKobo: session?.amountKobo ?? 0,
                  currency: "NGN",
                  pspReference,
                  payerId: this.config.guestId,
                };
              },
            },
          }),
      journeyRepository,
      liveAttempts: this.livePaymentAttempts,
      store: this.interactionStore,
      securityDepositAccounting:
        new InMemorySecurityDepositAccountingRepository(),
      ...(this.config.deterministicPsp === false
        ? {}
        : {
            securityDepositCapability: {
              getCapability: ({ paymentMethod }) => ({
                capabilityVersion: "local-demo-security-deposit-v1",
                enabled: true,
                pspProviderId: "local-demo-psp",
                pspApproved: true,
                counselApproved: true,
                collectionModel: "separate_actual_charge",
                paymentMethod,
              }),
            },
          }),
      bookingState,
      clock: this.clock,
      onConfirmedOutcome: (outcome) =>
        this.contractRepository.recordConfirmedOutcome(
          outcome.reservation,
          outcome.bookingContract,
        ),
      ...(payments === undefined
        ? {}
        : { payments }),
    });

    // Monthly-stays issue 17 (ADR 0092 amended, ADR 0060, ADR 0061, ADR 0089): the Notice to End manager in every deployment.
    // Verified Access and open failures are read from the shared check-in store; refunds are recorded, not paid out.
    const noticeCheckIn = checkInNoticePorts(new SqliteCheckInSupportStore(sqlDatabase));
    // Every amended contract is written to the contract repository and the card-payment cache (issue 18 AC2), so the booking
    // artifact and the payment flow read the same terms (monthly-stays issues 17 and 09).
    const mutateBookingContract: ExtendedStayExtensionOptions["contracts"]["mutateContract"] = (contractId, expectedVersion, mutation) => {
      const next = bookingState.mutateContract(contractId, expectedVersion, mutation);
      const reservation = this.contractRepository.findReservationById(next.reservationId);
      if (reservation) this.contractRepository.recordConfirmedOutcome(reservation, next);
      this.cardPaymentApp.replaceBookingContract(next);
      return next;
    };
    const contractById = (contractId: string) => {
      const contract = bookingState.findContractById(contractId);
      if (!contract) throw new Error("Booking Contract is not found");
      return contract;
    };
    this.noticeToEnd = new NoticeToEndManager({
      contracts: {
        getContract: contractById,
        mutateContract: mutateBookingContract,
      },
      reservations: bookingState,
      // Period 1 is paid once the contract exists; a later period is paid when its Period Payment row is recorded (the same
      // rows the owner composition reads). Independent of the card-payment contract cache, so every composition agrees.
      periods: {
        projectBillingPeriods: (offerId) => [
          { periodIndex: 1, status: "paid" },
          ...interactions.listPeriodPayments(offerId).map((record) => ({ periodIndex: record.periodIndex, status: "paid" })),
        ],
        paymentsFor: (offerId) => interactions.listPeriodPayments(offerId).map((record) => ({ periodIndex: record.periodIndex, pspReference: record.pspReference })),
      },
      owners: new SqliteOwnerPayableLedger(sqlDatabase, this.clock),
      arrival: noticeCheckIn.arrival,
      failures: noticeCheckIn.failures,
      refunds: recordedNoticeRefundPort(),
      extendedStayPolicy,
      demoTerms,
      clock: this.clock,
    });

    // Monthly-stays issue 09 (ADR 0092 Extensions, ADR 0060): the extension manager reads the unit's trust records and the
    // same counted-stay ledger as the booking path, and records every step as a versioned contract amendment.
    this.extensions = new ExtendedStayExtensionManager({
      contracts: { getContract: contractById, mutateContract: mutateBookingContract },
      reservations: bookingState,
      units: this.unitRepository,
      calendar: this.calendar,
      continuousOccupancy: this.bookingRequestApp.continuousOccupancy,
      extendedStayPolicy,
      clock: this.clock,
    });

    const transferProvider =
      payments?.transfers ??
      (this.config.deterministicPsp === false
        ? (this.config.bankTransferProvider ?? null)
        : new LocalBankTransferProvider({
            lookup: (reference) => {
              const session =
                this.bankTransferApp?.getSessionByReference(reference);
              if (!session) return undefined;
              const offer = this.conditionalOfferApp.getOffer(
                session.offerId,
              );
              return {
                amountKobo: session.amountKobo,
                payerId:
                  offer.parties.distinctPayer?.id ??
                  offer.parties.primaryGuest.id,
              };
            },
          }));
    this.bankTransferApp =
      transferProvider === null
        ? null
        : createBankTransferPaymentApplication({
            conditionalOfferApplication: this.conditionalOfferApp,
            calendar: this.calendar,
            audit: this.audit,
            providerClient: transferProvider,
            sessionStore: new SqliteBankTransferSessionStore(sqlDatabase),
            store: this.interactionStore,
            onConfirmedOutcome: (outcome) =>
              this.contractRepository.recordConfirmedOutcome(
                outcome.reservation,
                outcome.bookingContract,
              ),
            guestContacts: this.guestContactApp.repository,
            liveAttempts: this.livePaymentAttempts,
            journeyRepository,
            bookingState,
            securityDepositAccounting:
              new InMemorySecurityDepositAccountingRepository(),
            securityDepositCapability: {
              getCapability: ({ paymentMethod }) => ({
                capabilityVersion: "local-demo-security-deposit-v1",
                enabled: true,
                pspProviderId: "local-demo-psp",
                pspApproved: true,
                counselApproved: true,
                collectionModel: "separate_actual_charge",
                paymentMethod,
              }),
            },
            clock: this.clock,
          });

    this.manualTransfers = this.config.manualTransferAccount
      ? new ManualTransferManager({
          offerManager: getConditionalOfferManager(this.conditionalOfferApp),
          store: new SqliteManualTransferStore(sqlDatabase, dependencies.receiptBlobs),
          account: this.config.manualTransferAccount,
          liveAttempts: this.livePaymentAttempts,
          calendar: this.calendar,
          audit: this.audit,
          receiptMaxBytes:
            this.config.receiptMaxBytes ?? DEFAULT_RECEIPT_MAX_BYTES,
        })
      : null;

    this.contractApp = createBookingContractApplication({
      repository: this.contractRepository,
      clock: this.clock,
      demoTerms,
    });

    if (dependencies.seedDemoUnits === true) this.#seedUnits();
    if (
      !this.config.production &&
      this.config.seedRepresentativeGrant !== false
    )
      this.#seedRepresentativeGrant();
  }

  guestPrincipal(): CommandPrincipal {
    return {
      id: this.config.guestId,
      role: "guest",
      tenantId: this.config.tenantId,
    };
  }

  /**
   * ADR-0082: the local operator simulator acts through the separate
   * representative person actor, never by impersonating the Operator ID.
   */
  representativePrincipal(): CommandPrincipal {
    return {
      id: this.config.representativePersonId,
      role: "operator",
      tenantId: this.config.tenantId,
    };
  }

  systemPrincipal(): CommandPrincipal {
    return {
      id: "platform-system-001",
      role: "system",
      tenantId: this.config.tenantId,
    };
  }

  demoOccupants(partySize: number): { name: string }[] {
    const count = Math.max(1, Math.floor(partySize));
    return Array.from({ length: count }, (_, index) => ({
      name: index === 0 ? this.config.guestName : `Companion ${index}`,
    }));
  }

  selfBookingAttestation(): {
    readonly accepted: true;
    readonly version: string;
  } {
    return { accepted: true, version: SELF_BOOKING_ATTESTATION_VERSION };
  }

  /**
   * Local-only operator simulation: confirms a disclosed booking request and
   * issues the Conditional Booking Offer through the real application paths,
   * using the ADR-0082 representative grant. No authorization is bypassed.
   */
  simulateOperatorAcceptance(requestId: string): { readonly offerId: string } {
    const representative = this.representativePrincipal();
    const artifact = this.bookingRequestApp.getArtifact(
      requestId,
      representative,
    );
    const confirmAction = artifact.actions.find(
      (action) => action.type === "confirm",
    );
    if (!confirmAction) {
      throw new Error(
        `Cannot simulate operator acceptance for ${requestId}: no confirm action available`,
      );
    }
    this.bookingRequestApp.confirm({
      artifactId: confirmAction.artifactId,
      requestId: confirmAction.requestId,
      expectedStatus: confirmAction.expectedStatus,
      projectionVersion: confirmAction.projectionVersion,
      principal: representative,
      action: "confirm",
    });
    const offer = this.conditionalOfferApp.issue(requestId, representative);
    return { offerId: offer.offerId };
  }

  /**
   * ADR 0105: the staging demo accepts a submitted Booking Request through the operator command path, then reads the
   * Conditional Booking Offer the command issued. Fails closed when the demo acceptor is not configured.
   */
  acceptDisclosedRequest(requestId: string): { readonly offerId: string } {
    const acceptor = this.config.demoRequestAcceptor;
    if (acceptor === undefined)
      throw new Error(`Demo acceptance is not configured; ${requestId} stays awaiting an Operator (ADR 0105)`);
    acceptor.accept(requestId);
    const offer = this.interactionStore.findConditionalOfferByRequestId(requestId);
    if (!offer)
      throw new Error(`No Conditional Booking Offer was issued for ${requestId}`);
    return { offerId: offer.offerId };
  }

  /**
   * ADR 0105: the lazy due-check for a demo delay. Reads the request's disclosure time and the injected clock at call time,
   * and accepts only once the configured delay has elapsed. Returns whether this call accepted the request.
   */
  acceptDueDemoRequest(requestId: string): boolean {
    const acceptor = this.config.demoRequestAcceptor;
    if (acceptor === undefined) return false;
    const artifact = this.bookingRequestApp.getArtifact(requestId, this.guestPrincipal());
    if (artifact.facts.status !== "disclosed") return false;
    const dueAt = Date.parse(artifact.facts.disclosedAt) + acceptor.delaySeconds * MILLISECONDS_PER_SECOND;
    if (this.clock().getTime() < dueAt) return false;
    acceptor.accept(requestId);
    return true;
  }

  /** Local-only deterministic fixture for decline and timeout browser tests. */
  simulateOperatorDecline(
    requestId: string,
    reason = "Operator declined availability",
  ): void {
    const representative = this.representativePrincipal();
    const artifact = this.bookingRequestApp.getArtifact(
      requestId,
      representative,
    );
    const declineAction = artifact.actions.find(
      (action) => action.type === "decline",
    );
    if (!declineAction)
      throw new Error(
        `Cannot simulate operator decline for ${requestId}: no decline action available`,
      );
    this.bookingRequestApp.decline({
      ...declineAction,
      principal: representative,
      action: "decline",
      reason,
    });
  }

  #seedUnits(): void {
    const operator = {
      id: this.config.operatorId,
      name: this.config.operatorName,
      status: "approved",
      approvedAt: "2026-01-01T00:00:00Z",
      legalForm: "private-company-limited-by-shares",
      cacVerified: true,
      responsiblePersonsVerified: true,
      beneficialOwnersVerified: true,
      paymentProviderApproved: true,
      settlementAccountVerified: true,
      approvalExpiresAt: "2027-12-31T23:59:59Z",
    } as const;

    // Same Ikoyi unit facts as the local-owner fixture; the two runtimes stay
    // independent because each composes its own repositories and stores.
    this.unitRepository.save({
      id: "unit-lagos-ikoyi-001",
      propertyId: "property-lagos-ikoyi-001",
      title: "Luxury 2-Bedroom Apartment in Old Ikoyi",
      location: { city: "Lagos", neighbourhood: "Old Ikoyi" },
      occupancyModel: "entire-place",
      capacity: 4,
      bedrooms: 2,
      bathrooms: 2,
      description:
        "A bright, quiet apartment with a spacious living room and reliable power.",
      amenities: [
        "wifi",
        "24_7_power_generator",
        "parking",
        "air_conditioning",
        "security_guard",
        "swimming_pool",
      ],
      published: true,
      // ADR 0089: owner agreed ₦100,000/night + ₦8,333.34 charges at a 20% margin; the Guest sees ₦120,000 + ₦10,000.
      price: unitPriceFromOwnerTerms({
        ownerNightlyKobo: 10000000,
        ownerMandatoryChargesKobo: 833334,
        marginBasisPoints: 2000,
        refundableSecurityDepositKobo: 2000000,
        version: "price-ikoyi-v1",
      }),
      operator,
      inspection: {
        id: "inspection-ikoyi-001",
        inspectorId: "inspector-verified-01",
        status: "passed",
        inspectedAt: "2026-01-15T00:00:00Z",
        expiresAt: `${DEMO_TRUST_EXPIRES_ON}T00:00:00Z`,
        materialChangePending: false,
        scope: [...INSPECTION_SCOPE],
      },
      managementAuthority: {
        id: "authority-ikoyi-001",
        propertyId: "property-lagos-ikoyi-001",
        status: "verified",
        verifiedAt: "2026-01-15T00:00:00Z",
        expiresAt: `${DEMO_TRUST_EXPIRES_ON}T00:00:00Z`,
        permissions: [...AUTHORITY_PERMISSIONS],
      },
      regulatory: {
        licensing: {
          status: "verified",
          verifiedAt: "2026-01-15T00:00:00Z",
          expiresAt: `${DEMO_TRUST_EXPIRES_ON}T00:00:00Z`,
        },
        insurance: {
          status: "verified",
          verifiedAt: "2026-01-15T00:00:00Z",
          expiresAt: `${DEMO_TRUST_EXPIRES_ON}T00:00:00Z`,
          publicLiabilityPerOccurrenceKobo: 1000000000,
          annualAggregateKobo: 2000000000,
          propertyCoverVerified: true,
        },
      },
      blockedDates: [],
      checkInWindow: {
        earliestAccessTime: "14:00",
        latestPermittedArrival: "22:00",
        timezone: "Africa/Lagos",
      }, // ADR 0031 launch boundary
    });

    this.unitRepository.save({
      id: "unit-lagos-lekki-002",
      propertyId: "property-lagos-lekki-002",
      title: "Serene 1-Bedroom Suite in Lekki Phase 1",
      location: { city: "Lagos", neighbourhood: "Lekki Phase 1" },
      occupancyModel: "entire-place",
      capacity: 2,
      bedrooms: 1,
      bathrooms: 1,
      description:
        "A serene entire-place suite with natural light, reliable power, and a calm residential setting.",
      amenities: [
        "wifi",
        "24_7_power_generator",
        "air_conditioning",
        "security_guard",
      ],
      published: true,
      // ADR 0089: owner agreed amounts at a 20% margin; the Guest sees ₦65,000 + ₦5,000.
      price: unitPriceFromOwnerTerms({
        ownerNightlyKobo: 5416667,
        ownerMandatoryChargesKobo: 416667,
        marginBasisPoints: 2000,
        refundableSecurityDepositKobo: 1000000,
        version: "price-lekki-v1",
      }),
      operator,
      inspection: {
        id: "inspection-lekki-002",
        inspectorId: "inspector-verified-01",
        status: "passed",
        inspectedAt: "2026-02-01T00:00:00Z",
        expiresAt: `${DEMO_TRUST_EXPIRES_ON}T00:00:00Z`,
        materialChangePending: false,
        scope: [...INSPECTION_SCOPE],
      },
      managementAuthority: {
        id: "authority-lekki-002",
        propertyId: "property-lagos-lekki-002",
        status: "verified",
        verifiedAt: "2026-02-01T00:00:00Z",
        expiresAt: `${DEMO_TRUST_EXPIRES_ON}T00:00:00Z`,
        permissions: [...AUTHORITY_PERMISSIONS],
      },
      regulatory: {
        licensing: {
          status: "verified",
          verifiedAt: "2026-02-01T00:00:00Z",
          expiresAt: `${DEMO_TRUST_EXPIRES_ON}T00:00:00Z`,
        },
        insurance: {
          status: "verified",
          verifiedAt: "2026-02-01T00:00:00Z",
          expiresAt: `${DEMO_TRUST_EXPIRES_ON}T00:00:00Z`,
          publicLiabilityPerOccurrenceKobo: 1000000000,
          annualAggregateKobo: 2000000000,
          propertyCoverVerified: true,
        },
      },
      blockedDates: [],
      checkInWindow: {
        earliestAccessTime: "14:00",
        latestPermittedArrival: "22:00",
        timezone: "Africa/Lagos",
      }, // ADR 0031 launch boundary
    });
  }

  #seedRepresentativeGrant(): void {
    const authorized = this.grantStore.canActForOperator({
      actorId: this.config.representativePersonId,
      operatorId: this.config.operatorId,
      tenantId: this.config.tenantId,
    });
    if (authorized) return;

    const grantCommand = createPlatformCommandEnvelope({
      commandName: "operator_representative.grant",
      principal: {
        id: this.config.adminId,
        role: "admin",
        tenantId: this.config.tenantId,
      },
      payload: {
        actorId: this.config.representativePersonId,
        operatorId: this.config.operatorId,
        expiresAtIso: "2027-01-01T00:00:00Z",
        responsiblePersonVerifiedAtIso: "2026-08-01T00:00:00Z",
        verificationReference: "verif-ref-adeleke-001",
      },
      idempotencyKey: `seed-guest-grant-${this.config.tenantId}-${this.config.representativePersonId}`,
    });
    this.grantStore.createGrant(grantCommand);
  }

  /** The one handle every repository in this composition shares (ADR 0004). */
  get database(): SqlDatabase {
    return this.#database;
  }

  close(): void {
    this.grantStore.close();
    if (this.#closed) return;
    this.#closed = true;
    if (!this.#ownsDatabase) return;
    try {
      this.#database.close();
    } catch {
      // The connection may already be closed by a prior reset; closing is best-effort.
    }
  }
}

export function resetLocalGuestFixture(
  databasePath = DEFAULT_LOCAL_GUEST_CONFIG.databasePath,
): void {
  if (!existsSync(databasePath)) return;
  try {
    unlinkSync(databasePath);
  } catch (error) {
    // A concurrent remover is the only benign race; locked or permission
    // failures must be visible rather than falsely reported as a reset.
    if (existsSync(databasePath)) throw error;
  }
}
