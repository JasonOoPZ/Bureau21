import { fileURLToPath } from "node:url";
import { describe, inject } from "vitest";
import { prismaCli } from "../setup/database";

export * from "./factories";
export * from "./request";
export * from "./session";

const { skipReason } = inject("b21Db");

/** `describe` that skips (with the reason printed once by the global setup) when no database is available. */
export const describeDb = describe.skipIf(Boolean(skipReason));

/** Absolute path of a file in the repo, from its repo-relative path. */
export function repoPath(relative: string): string {
  return fileURLToPath(new URL(`../../../${relative}`, import.meta.url));
}

/**
 * Runs a hand-written SQL script (BEGIN/COMMIT and all) against this file's
 * database with `prisma db execute`, the way an operator would run it with psql.
 */
export function runSqlFile(relativePath: string): void {
  const url = fileDatabaseUrl();
  prismaCli(["db", "execute", "--file", repoPath(relativePath), "--url", url], url);
}

/** This file's database URL without Prisma's pool parameters (the CLI rejects them). */
export function fileDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set for this test file.");
  const plain = new URL(url);
  plain.search = "";
  return plain.toString();
}
