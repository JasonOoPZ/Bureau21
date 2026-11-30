import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { FightPitClient } from "@/components/game/fight-pit-client";
import { GAME_CONSTANTS } from "@/lib/constants";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function FightPitPage() {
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
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <Breadcrumb items={[{ label: "Primaris", href: "/primaris" }, { label: "Fight Pit" }]} />
          <PixelBanner scene="fight-pit" title="Fight Pit" subtitle="Underground bare-knuckle brawls. No rules." />
          <FightPitClient
            motivation={currentMotivation}
            lifeForce={pilot.lifeForce}
            credits={pilot.credits}
            level={pilot.level}
          />
        </div>
      </main>
    </>
  );
}
