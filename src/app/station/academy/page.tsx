import { authOptions } from "@/auth";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getCombatBonuses } from "@/lib/constants";
import { AcademyClient } from "@/components/game/academy-client";
import { TopBar } from "@/components/layout/top-bar";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function AcademyPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name, { inventory: true });

  const { weaponBonus, armorBonus } = getCombatBonuses(pilot.inventory);

  return (
    <div className="min-h-screen t-main-bg text-ink">
      <TopBar session={session} pilot={pilot} />
      <main className="mx-auto max-w-4xl px-4 py-8">
        {/* Breadcrumb */}
        <div className="mb-6 flex items-center gap-2 text-sm text-ink-faint">
          <Link href="/lobby" className="hover:text-accent transition-colors">← Lobby</Link>
          <span>/</span>
          <Link href="/station" className="hover:text-accent transition-colors">← Station</Link>
          <span>/</span>
          <span className="text-ink-muted">The Academy</span>
        </div>

        {/* Header */}
        <PixelBanner scene="academy" title="The Academy" subtitle="Master the mechanics of Bureau 21. Learn how your stats interact, plan your build, and sharpen your combat strategy.">
          <div className="flex items-center gap-3 text-[11px]">
            <span className="text-ink-muted">Pilot: <span className="text-ink font-semibold">{pilot.callsign}</span></span>
            <span className="text-ink-muted">|</span>
            <span className="text-ink-muted">Level <span className="text-warning font-semibold">{pilot.level}</span></span>
            <span className="text-ink-muted">|</span>
            <span className="text-ink-muted">STR <span className="text-success font-semibold">{pilot.strength.toFixed(1)}</span></span>
          </div>
        </PixelBanner>

        <AcademyClient
          pilotStrength={pilot.strength}
          pilotSplit={pilot.atkSplit}
          pilotWeaponBonus={weaponBonus}
          pilotArmorBonus={armorBonus}
          pilotLevel={pilot.level}
        />
      </main>
    </div>
  );
}
