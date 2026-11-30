import { afterAll, beforeEach, inject, vi } from "vitest";
import { currentSession, signOut } from "../harness/session";
import { createFileDatabase, dropDatabase } from "./database";

/**
 * Runs before each integration test file, in that file's module context:
 * gives the file its own freshly migrated database (copied from the template)
 * and points DATABASE_URL at it before any app module, and so `@/lib/prisma`,
 * is imported.
 */

// Auth is mocked at the module boundary only: requireUser's own logic runs.
vi.mock("next-auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-auth")>();
  return { ...actual, getServerSession: vi.fn(async () => currentSession()) };
});

const { serverUrl } = inject("b21Db");
const globalForPrisma = globalThis as unknown as { prisma?: { $disconnect(): Promise<void> } };

let fileDb: string | null = null;

if (serverUrl) {
  // `@/lib/prisma` caches its client on globalThis, which outlives a test file
  // in the same worker. Drop the previous file's client so this file connects
  // to its own database.
  delete globalForPrisma.prisma;
  const created = await createFileDatabase(serverUrl);
  fileDb = created.name;
  process.env.DATABASE_URL = created.url;
}

beforeEach(() => {
  signOut();
});

afterAll(async () => {
  await globalForPrisma.prisma?.$disconnect();
  delete globalForPrisma.prisma;
  if (serverUrl && fileDb) await dropDatabase(serverUrl, fileDb);
});
