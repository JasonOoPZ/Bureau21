/** Pure pieces of GET /api/health, kept free of Next and Prisma imports. */

export const DB_CHECK_TIMEOUT_MS = 2_000;

export type DbStatus = "ok" | "timeout" | "error";

export interface HealthReport {
  ok: boolean;
  db: DbStatus;
  version: string;
}

/** Run `query` and classify the outcome; never throws, never hangs past `timeoutMs`. */
export async function checkDatabase(
  query: () => Promise<unknown>,
  timeoutMs: number = DB_CHECK_TIMEOUT_MS
): Promise<DbStatus> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<DbStatus>((resolve) => {
    timer = setTimeout(() => resolve("timeout"), timeoutMs);
  });
  const run = query().then(
    (): DbStatus => "ok",
    (): DbStatus => "error"
  );
  try {
    return await Promise.race([run, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function buildHealthReport(
  db: DbStatus,
  version: string = process.env.VERCEL_GIT_COMMIT_SHA ?? "dev"
): HealthReport {
  return { ok: db === "ok", db, version };
}
