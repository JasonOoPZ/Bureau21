import { authOptions } from "@/auth";
import { GymConsole } from "@/components/game/gym-console";
import { TopBar } from "@/components/layout/top-bar";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getConfidenceCap, computeGymEnergy } from "@/lib/constants";
import { guardedPilotUpdate } from "@/lib/economy";
import { hoursUntilGymReset, resolveGymEnergy } from "@/lib/gym";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function GymPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  // Gym energy refills at midnight HKT.
  const now = new Date();
  const energyBreakdown = computeGymEnergy(pilot.endurance, pilot.gymStreak);
  const { energy: currentEnergy, didReset } = resolveGymEnergy(pilot, now);

  if (didReset) {
    // Compare-and-swap on the snapshot, so a refill never overwrites energy a
    // concurrent training session already spent.
    await guardedPilotUpdate(
      prisma,
      session.user.id,
      { gymEnergy: pilot.gymEnergy, lastGymEnergyAt: pilot.lastGymEnergyAt },
      { gymEnergy: currentEnergy, lastGymEnergyAt: now }
    );
  }

  const hoursUntilReset = hoursUntilGymReset(now);

  // Fetch last 30 days of gym logs
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const gymLogs = await prisma.gymLog.findMany({
    where: { pilotId: pilot.id, createdAt: { gte: thirtyDaysAgo } },
    orderBy: { createdAt: "desc" },
    select: { training: true, gain: true, energyCost: true, createdAt: true },
  });

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen bg-black px-3 py-4">
        <div className="mx-auto max-w-5xl space-y-3">
          <PixelBanner scene="gym" title="Galaxy Gym" subtitle="Burn energy to train your stats." />

          <GymConsole
            serverNow={now.getTime()}
            initial={{
              gymEnergy: currentEnergy,
              energyBreakdown,
              hoursUntilReset,
              gymStreak: pilot.gymStreak,
              lastGymAt: pilot.lastGymAt?.toISOString() ?? null,
              strength: pilot.strength,
              speed: pilot.speed,
              endurance: pilot.endurance,
              panic: pilot.panic,
              confidence: pilot.confidence,
              confidenceCap: getConfidenceCap(pilot.characterSlug),
              trainingOptions: [
                { key: "strength", label: "Strength", cost: 8 },
                { key: "speed", label: "Speed", cost: 8 },
                { key: "endurance", label: "Endurance", cost: 5 },
                { key: "panic_control", label: "Panic Control", cost: 10 },
              ],
              gymLogs: gymLogs.map((l) => ({
                ...l,
                createdAt: l.createdAt.toISOString(),
              })),
            }}
          />
        </div>
      </main>
    </>
  );
}
