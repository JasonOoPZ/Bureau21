import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { ExplorationClient } from "@/components/game/exploration-client";
import { GAME_CONSTANTS } from "@/lib/constants";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function ExplorationBayPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await loadPilotForPlay(session.user.id, session.user.name);

  const now = new Date();
  const minutesElapsed = Math.floor((now.getTime() - pilot.lastMotivationAt.getTime()) / (1000 * 60));
  const regenAmount = Math.floor(minutesElapsed / GAME_CONSTANTS.MOTIVATION_REGEN_MINUTES);
  const currentMotivation = Math.min(pilot.motivation + regenAmount, GAME_CONSTANTS.MOTIVATION_CAP_FREE);

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen bg-black px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <div className="flex items-center gap-2 rounded-md border border-slate-800 bg-[#0a0d11] px-4 py-2.5">
            <Link href="/primaris" className="text-[11px] text-slate-500 hover:text-cyan-300">← Primaris</Link>
            <span className="text-slate-700">/</span>
            <span className="text-[11px] text-emerald-300">Exploration Bay</span>
          </div>
          <PixelBanner scene="exploration-bay" title="Exploration Bay" subtitle="Chart unknown sectors and discover anomalies." />
          <ExplorationClient motivation={currentMotivation} fuel={pilot.fuel} />
        </div>
      </main>
    </>
  );
}
