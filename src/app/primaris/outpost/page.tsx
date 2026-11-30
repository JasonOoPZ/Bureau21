import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { OutpostClient } from "@/components/game/outpost-client";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function OutpostPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  let canClaim = true;
  let hoursLeft = 0;
  if (pilot.lastOutpostClaim) {
    const hoursSince = (Date.now() - new Date(pilot.lastOutpostClaim).getTime()) / (1000 * 60 * 60);
    if (hoursSince < 24) {
      canClaim = false;
      hoursLeft = Math.ceil(24 - hoursSince);
    }
  }

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <Breadcrumb items={[{ label: "Primaris", href: "/primaris" }, { label: "Outpost" }]} />
          <PixelBanner scene="outpost" title="Outpost" subtitle="Establish forward bases in remote sectors." />
          <OutpostClient credits={pilot.credits} level={pilot.level} canClaim={canClaim} hoursLeft={hoursLeft} />
        </div>
      </main>
    </>
  );
}
