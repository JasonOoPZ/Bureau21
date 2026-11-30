import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { assertDisposableServer, buildTemplate, dropDatabase, TEMPLATE_DB } from "./database";

/**
 * Finds a Postgres server for the integration suite, then builds the migrated
 * template database every test file copies.
 *
 *   1. TEST_DATABASE_URL (CI: the Postgres service container; locally: any
 *      disposable server, e.g. `docker run -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:17`).
 *   2. Otherwise the optional `embedded-postgres` package, if installed
 *      (`npm i --no-save embedded-postgres@17.12.0-beta.19`): a real Postgres
 *      started from a temp dir, no Docker needed.
 *   3. Otherwise the suite is skipped with a message (and fails in CI).
 */

export interface IntegrationDb {
  serverUrl: string | null;
  skipReason: string | null;
}

declare module "vitest" {
  export interface ProvidedContext {
    b21Db: IntegrationDb;
  }
}

interface EmbeddedPostgresLike {
  initialise(): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<void>;
}

type EmbeddedPostgresCtor = new (options: Record<string, unknown>) => EmbeddedPostgresLike;

const EMBEDDED_USER = "postgres";
const EMBEDDED_PASSWORD = "postgres";
/** Enough for two parallel test files with 25-connection pools plus admin connections. */
const EMBEDDED_MAX_CONNECTIONS = "200";

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

async function loadEmbeddedPostgres(): Promise<EmbeddedPostgresCtor | null> {
  // A variable specifier keeps bundlers and tsc from requiring the optional package.
  const specifier = "embedded-postgres";
  try {
    const mod = (await import(/* @vite-ignore */ specifier)) as { default: EmbeddedPostgresCtor };
    return mod.default;
  } catch {
    return null;
  }
}

async function startEmbedded(): Promise<{ url: string; stop: () => Promise<void> } | null> {
  const EmbeddedPostgres = await loadEmbeddedPostgres();
  if (!EmbeddedPostgres) return null;

  const port = await freePort();
  const pg = new EmbeddedPostgres({
    databaseDir: join(mkdtempSync(join(tmpdir(), "b21-it-pg-")), "data"),
    user: EMBEDDED_USER,
    password: EMBEDDED_PASSWORD,
    port,
    persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    postgresFlags: ["-c", `max_connections=${EMBEDDED_MAX_CONNECTIONS}`, "-c", "fsync=off"],
    onLog: () => {},
  });
  await pg.initialise();
  await pg.start();
  return {
    url: `postgresql://${EMBEDDED_USER}:${EMBEDDED_PASSWORD}@127.0.0.1:${port}/postgres`,
    stop: () => pg.stop(),
  };
}

const NO_DB_MESSAGE =
  "[integration] No database: set TEST_DATABASE_URL to a disposable local Postgres, or run " +
  "`npm i --no-save embedded-postgres@17.12.0-beta.19` to let the suite start one. Skipping every integration test.";

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  let serverUrl = process.env.TEST_DATABASE_URL ?? null;
  let stopServer: (() => Promise<void>) | null = null;

  if (!serverUrl) {
    const embedded = await startEmbedded();
    if (embedded) {
      serverUrl = embedded.url;
      stopServer = embedded.stop;
    }
  }

  if (!serverUrl) {
    if (process.env.CI) throw new Error(NO_DB_MESSAGE.replace("Skipping", "CI must not skip:"));
    console.warn(NO_DB_MESSAGE);
    project.provide("b21Db", { serverUrl: null, skipReason: NO_DB_MESSAGE });
    return async () => {};
  }

  assertDisposableServer(serverUrl);
  await buildTemplate(serverUrl);
  project.provide("b21Db", { serverUrl, skipReason: null });

  const url = serverUrl;
  return async () => {
    await dropDatabase(url, TEMPLATE_DB).catch(() => {});
    if (stopServer) await stopServer();
  };
}
