import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, type Server } from "node:http";
import { LocalGuestEnvironment } from "../../apps/local-guest/src/fixture.js";
import { createGuestRequestHandler, type GuestRequestHandler } from "../../apps/local-guest/src/guest-server.js";
import { LOCAL_COMMERCE_MODULE } from "../../apps/local-guest/src/commerce-module-local.js";
import { restartFixture } from "./guest-restart.js";

/** Serves a handler on an ephemeral port and returns its base and the session cookie its home page issues. */
async function startOn(handler: GuestRequestHandler): Promise<{ base: string; cookie: string; close(): Promise<void> }> {
  const server: Server = createServer((req, res) => { void handler.handle(req, res); });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("no port");
  const base = `http://127.0.0.1:${address.port}`;
  const home = await fetch(base);
  const cookie = home.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error("no session cookie");
  await home.text();
  return {
    base,
    cookie,
    close: () => new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}

/**
 * Defect 2 fixture: one guest advanced to a live offer, so every Ask context kind names a real record this principal
 * owns (a unit, a request, and its offer). `restart()` opens a new handler over the same database file (a cold restore,
 * as each Worker request is) and keeps the same session cookie. `foreign()` is a second principal over the same database,
 * so a real other guest's offer and request can be tried against it. Synthetic data only.
 */

export interface ReadyFixture {
  /** The running server's base; `restart()` replaces it. */
  readonly base: string;
  readonly cookie: string;
  readonly databasePath: string;
  readonly unitId: string;
  readonly unitTitle: string;
  readonly requestId: string;
  readonly offerId: string;
  restart(): Promise<void>;
  /** A second handler over the same database, composed for a different principal; returns its base and cookie. */
  foreign(): Promise<{ readonly base: string; readonly cookie: string; close(): Promise<void> }>;
  close(): Promise<void>;
}

export async function requestReadyFixture(): Promise<ReadyFixture> {
  const directory = mkdtempSync(join(tmpdir(), "ask-context-"));
  const databasePath = join(directory, "guest.sqlite");
  const fixture = await restartFixture({ databasePath, clock: () => new Date("2026-10-27T10:00:00.000Z") });
  try {
    await fixture.advance("offer");
    const environment = fixture.environment;
    const requestId = environment.interactionStore.listBookingRequestIds()[0];
    if (!requestId) throw new Error("no Booking Request was created");
    const found = environment.interactionStore.findConditionalOfferByRequestId(requestId);
    if (!found) throw new Error("no Conditional Booking Offer was created");
    const unit = environment.unitRepository.findAll().find((candidate) => candidate.published === true);
    if (!unit) throw new Error("no published unit");
    return {
      get base() { return fixture.base; },
      cookie: fixture.cookie,
      databasePath,
      unitId: unit.id,
      unitTitle: unit.title,
      requestId,
      offerId: found.offerId,
      async restart() { await fixture.restart(); },
      async foreign() {
        // A distinct guest principal over the same database: the fixture's request and offer are not this principal's.
        const env = LocalGuestEnvironment.openNode({ databasePath, clock: () => new Date("2026-10-27T10:00:00.000Z"), guestId: "guest-foreign-900" });
        const handler = createGuestRequestHandler({ environment: env, commerceModule: LOCAL_COMMERCE_MODULE });
        const server = await startOn(handler);
        return {
          get base() { return server.base; },
          cookie: server.cookie,
          async close() { await server.close(); await handler.close(); env.close(); },
        };
      },
      async close() { await fixture.close(); rmSync(directory, { recursive: true, force: true }); },
    };
  } catch (error) {
    await fixture.close();
    rmSync(directory, { recursive: true, force: true });
    throw error;
  }
}
