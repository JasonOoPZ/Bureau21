import { authOptions } from "@/auth";
import { UserRoleManager } from "@/components/admin/user-role-manager";
import { TopBar } from "@/components/layout/top-bar";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

const PAGE_SIZE = 50;
const MAX_QUERY_LENGTH = 100;

interface AdminPageProps {
  searchParams: Promise<{ q?: string | string[]; cursor?: string | string[] }>;
}

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function adminHref(q: string, cursor?: string): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (cursor) params.set("cursor", cursor);
  const qs = params.toString();
  return qs ? `/admin?${qs}` : "/admin";
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/");
  }

  if (session.user.role !== "admin") {
    redirect("/lobby");
  }

  const params = await searchParams;
  const q = firstParam(params.q).slice(0, MAX_QUERY_LENGTH);
  const cursor = firstParam(params.cursor) || undefined;

  const where: Prisma.UserWhereInput = q
    ? {
        OR: [
          { email: { contains: q, mode: "insensitive" } },
          { name: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};

  // Keyset pagination, newest first. One extra row tells us whether a next
  // page exists; id breaks createdAt ties so the order is total.
  const [page, totalUsers, totalAdmins] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        suspended: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: PAGE_SIZE + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    }),
    prisma.user.count(),
    prisma.user.count({ where: { role: "admin" } }),
  ]);

  const users = page.slice(0, PAGE_SIZE);
  const nextCursor = page.length > PAGE_SIZE ? users[users.length - 1]?.id : undefined;
  const totalPlayers = totalUsers - totalAdmins;

  return (
    <>
      <TopBar session={session} />
      <main className="relative min-h-screen px-4 py-10 sm:px-8">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_60%_20%,rgba(245,158,11,0.12),transparent_40%)]" />
        <div className="mx-auto max-w-5xl space-y-8">
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <Link href="/lobby" className="hover:text-cyan-300 transition-colors">← Lobby</Link>
          </div>
          <section>
            <p className="text-xs uppercase tracking-[0.35em] text-amber-300/80">Admin Clearance</p>
            <h1 className="font-display mt-2 text-4xl uppercase text-slate-100">System Control</h1>
          </section>

          <form action="/admin" method="get" className="flex flex-wrap items-center gap-2">
            <label htmlFor="admin-user-search" className="sr-only">Search by email or callsign</label>
            <input
              id="admin-user-search"
              type="search"
              name="q"
              defaultValue={q}
              maxLength={MAX_QUERY_LENGTH}
              placeholder="Search email or callsign"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 placeholder-slate-600 focus:border-amber-500/60 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs uppercase tracking-[0.15em] text-slate-300 transition hover:border-amber-500/60 hover:text-amber-300"
            >
              Search
            </button>
            {q ? (
              <Link href="/admin" className="text-xs text-slate-500 hover:text-cyan-300">Clear</Link>
            ) : null}
          </form>

          <UserRoleManager
            key={`${q}|${cursor ?? ""}`}
            users={users.map((user) => ({
              ...user,
              createdAt: user.createdAt.toISOString(),
            }))}
          />

          <nav aria-label="User list pages" className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing {users.length} user{users.length === 1 ? "" : "s"}
              {q ? ` matching "${q}"` : ""} · counts above are for this page
            </span>
            <span className="flex gap-4">
              {cursor ? (
                <Link href={adminHref(q)} className="hover:text-cyan-300">← First page</Link>
              ) : null}
              {nextCursor ? (
                <Link href={adminHref(q, nextCursor)} className="hover:text-cyan-300">Next {PAGE_SIZE} →</Link>
              ) : null}
            </span>
          </nav>

          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-5">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500 mb-2">Admin Accounts</p>
              <p className="text-3xl font-bold text-amber-300">{totalAdmins}</p>
            </div>
            <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-5">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500 mb-2">Player Accounts</p>
              <p className="text-3xl font-bold text-cyan-300">{totalPlayers}</p>
            </div>
            <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-5 sm:col-span-2">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500 mb-2">Registered Pilots</p>
              <p className="text-3xl font-bold text-slate-100">{totalUsers}</p>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
