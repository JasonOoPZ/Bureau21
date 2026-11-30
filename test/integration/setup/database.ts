import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";

/**
 * Database plumbing shared by the global setup (one template database with
 * every migration applied) and the per-file setup (a fresh copy per test file).
 */

/** Template database that `prisma migrate deploy` fills once per run. */
export const TEMPLATE_DB = "b21_it_template";
/** Every database this harness creates starts with this, and only these are ever dropped. */
export const TEST_DB_PREFIX = "b21_it_";

/**
 * Connections per test-file database. Parallel tests open up to ~20 concurrent
 * interactive transactions, so the pool must not be the bottleneck that
 * serialises them (that would hide races instead of exercising them).
 */
const POOL_SIZE = 25;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/**
 * Refuses anything that does not look like a disposable local server, so a
 * stray production URL in the environment can never be migrated or dropped.
 */
export function assertDisposableServer(url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("TEST_DATABASE_URL is not a valid postgres:// URL.");
  }
  if (!/^postgres(ql)?:$/.test(parsed.protocol)) {
    throw new Error("TEST_DATABASE_URL must be a postgres:// or postgresql:// URL.");
  }
  const allowRemote = process.env.B21_TEST_DB_ALLOW_REMOTE === "1";
  if (!LOCAL_HOSTS.has(parsed.hostname) && !allowRemote) {
    throw new Error(
      `Refusing to run integration tests against ${parsed.hostname}: TEST_DATABASE_URL must point at a ` +
        "local, disposable Postgres (localhost). Set B21_TEST_DB_ALLOW_REMOTE=1 only for a throwaway server."
    );
  }
  if (/neon\.tech/i.test(parsed.hostname)) {
    throw new Error("Refusing to run integration tests against a Neon host.");
  }
}

/** The same server, another database. Pool settings only go on app-facing URLs. */
export function databaseUrl(serverUrl: string, database: string, pooled = false): string {
  const url = new URL(serverUrl);
  url.pathname = `/${database}`;
  if (pooled) {
    url.searchParams.set("connection_limit", String(POOL_SIZE));
    url.searchParams.set("pool_timeout", "30");
  }
  return url.toString();
}

function quoteIdent(name: string): string {
  if (!/^[a-z0-9_]+$/.test(name)) throw new Error(`Unsafe database name: ${name}`);
  return `"${name}"`;
}

async function withAdmin<T>(serverUrl: string, fn: (admin: PrismaClient) => Promise<T>): Promise<T> {
  const admin = new PrismaClient({ datasourceUrl: serverUrl });
  try {
    return await fn(admin);
  } finally {
    await admin.$disconnect();
  }
}

export async function dropDatabase(serverUrl: string, name: string): Promise<void> {
  if (!name.startsWith(TEST_DB_PREFIX)) throw new Error(`Refusing to drop ${name}: not a test database.`);
  await withAdmin(serverUrl, (admin) =>
    admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${quoteIdent(name)} WITH (FORCE)`)
  );
}

const PRISMA_CLI = createRequire(import.meta.url).resolve("prisma/build/index.js");

/** Runs the Prisma CLI against one database. Never inherits the developer's DATABASE_URL. */
export function prismaCli(args: string[], url: string): string {
  return execFileSync(process.execPath, [PRISMA_CLI, ...args], {
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/**
 * (Re)creates the template database and applies every migration that is in
 * prisma/migrations at run time, exactly as production does.
 */
export async function buildTemplate(serverUrl: string): Promise<void> {
  await dropDatabase(serverUrl, TEMPLATE_DB);
  await withAdmin(serverUrl, (admin) => admin.$executeRawUnsafe(`CREATE DATABASE ${quoteIdent(TEMPLATE_DB)}`));
  prismaCli(["migrate", "deploy"], databaseUrl(serverUrl, TEMPLATE_DB));
}

const CREATE_ATTEMPTS = 10;
const CREATE_RETRY_MS = 200;

/**
 * A fresh, migrated database for one test file, copied from the template
 * (milliseconds, versus seconds for re-running the migrations).
 */
export async function createFileDatabase(serverUrl: string): Promise<{ name: string; url: string }> {
  const name = `${TEST_DB_PREFIX}${randomBytes(6).toString("hex")}`;
  await withAdmin(serverUrl, async (admin) => {
    for (let attempt = 1; ; attempt++) {
      try {
        await admin.$executeRawUnsafe(
          `CREATE DATABASE ${quoteIdent(name)} TEMPLATE ${quoteIdent(TEMPLATE_DB)}`
        );
        return;
      } catch (error) {
        // Two files copying the template at the same instant: Postgres refuses
        // with "source database is being accessed by other users". Retry.
        const busy = /being accessed by other users/i.test(String(error));
        if (!busy || attempt >= CREATE_ATTEMPTS) throw error;
        await new Promise((resolve) => setTimeout(resolve, CREATE_RETRY_MS * attempt));
      }
    }
  });
  return { name, url: databaseUrl(serverUrl, name, true) };
}
