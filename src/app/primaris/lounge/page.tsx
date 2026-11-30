import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function LoungePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  // Find pilots active in the last 30 minutes
  const now = Date.now();
  const thirtyMinAgo = new Date(now - 30 * 60 * 1000);
  const recentPilots = await prisma.pilotState.findMany({
    where: { updatedAt: { gte: thirtyMinAgo } },
    select: { callsign: true, level: true, characterSlug: true, currentSector: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  // Also get total pilot count
  const totalPilots = await prisma.pilotState.count();

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <Breadcrumb items={[{ label: "Primaris", href: "/primaris" }, { label: "Lounge" }]} />
          <PixelBanner scene="lounge" title="Lounge" subtitle="The social hub. See who's active on the station." />

          <div className="ui-panel p-4">
            <p className="text-[12px] text-ink-muted">
              The Lounge is where pilots unwind between shifts. Check who&apos;s recently been active
              on the station — scope out potential allies or mark future targets.
            </p>
            <div className="mt-2 flex gap-6 text-[11px]">
              <div><span className="text-ink-faint">Total Pilots: </span><span className="font-bold text-accent">{totalPilots}</span></div>
              <div><span className="text-ink-faint">Active (30m): </span><span className="font-bold text-success">{recentPilots.length}</span></div>
            </div>
          </div>

          {recentPilots.length === 0 ? (
            <div className="ui-panel p-4 text-[12px] text-ink-faint">
              The lounge is empty. You&apos;re the only one here.
            </div>
          ) : (
            <div className="ui-tile">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-edge text-left text-[10px] uppercase tracking-wider text-ink-faint">
                    <th className="px-3 py-2">Pilot</th>
                    <th className="px-3 py-2">Level</th>
                    <th className="px-3 py-2">Sector</th>
                    <th className="px-3 py-2 text-right">Last Seen</th>
                  </tr>
                </thead>
                <tbody>
                  {recentPilots.map((p) => {
                    const mins = Math.floor((now - new Date(p.updatedAt).getTime()) / 60000);
                    return (
                      <tr key={p.callsign} className="border-b border-edge/50 hover:bg-surface-sunken/30">
                        <td className="px-3 py-1.5 font-semibold text-accent">{p.callsign}</td>
                        <td className="px-3 py-1.5 text-ink-muted">{p.level}</td>
                        <td className="px-3 py-1.5 text-ink-muted">{p.currentSector}</td>
                        <td className="px-3 py-1.5 text-right text-ink-faint">
                          {mins < 1 ? "Just now" : `${mins}m ago`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
