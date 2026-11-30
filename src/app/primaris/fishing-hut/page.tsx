import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { FishingHutClient } from "@/components/game/fishing-hut-client";
import { GAME_CONSTANTS } from "@/lib/constants";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function FishingHutPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  const now = new Date();
  const minutesElapsed = Math.floor((now.getTime() - pilot.lastMotivationAt.getTime()) / (1000 * 60));
  const regenAmount = Math.floor(minutesElapsed / GAME_CONSTANTS.MOTIVATION_REGEN_MINUTES);
  const currentMotivation = Math.min(pilot.motivation + regenAmount, GAME_CONSTANTS.MOTIVATION_CAP_FREE);

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <Breadcrumb items={[{ label: "Primaris", href: "/primaris" }, { label: "Fishing Hut" }]} />
          <PixelBanner scene="fishing-hut" title="Fishing Hut" subtitle="Cast lines into the void. Catch strange things." />
          <FishingHutClient motivation={currentMotivation} credits={pilot.credits} fish={pilot.fish} />
        </div>
      </main>
    </>
  );
}
