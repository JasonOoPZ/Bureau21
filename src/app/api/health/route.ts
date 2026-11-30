import { buildHealthReport, checkDatabase } from "@/lib/health";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

/**
 * Liveness + database check for uptime monitors. Public on purpose: it
 * reveals only ok/db status and the deployed commit. src/proxy.ts does not
 * match /api/*, so no auth redirect applies.
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const limit = rateLimit(`health:${clientIp(request.headers)}`, 60, 60_000);
  if (limit.limited) return tooManyRequests("Too many health checks.", limit.retryAfterMs);

  const db = await checkDatabase(() => prisma.$queryRaw`SELECT 1`);
  if (db !== "ok") console.error(JSON.stringify({ level: "error", event: "health_db_failed", db }));

  const report = buildHealthReport(db);
  return Response.json(report, { status: report.ok ? 200 : 503, headers: NO_STORE });
}
