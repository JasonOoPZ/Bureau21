import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { ArtHeader } from "@/components/ui/art-header";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { StatTile } from "@/components/ui/stat-tile";
import { GAME_CONSTANTS } from "@/lib/constants";
import { getOrCreatePilotState } from "@/lib/game-state";
import { lobbyLink } from "@/lib/navigation";
import { formatUnlocksIn, getAccountAgeDays, getRouteLock } from "@/lib/station-locks";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

type DistrictTone = "accent" | "warning" | "danger" | "success" | "neutral";

/** Hover edge per district, from theme tokens so every theme (and Daylight) reads. */
const TONE_HOVER: Record<DistrictTone, string> = {
  accent: "hover:border-accent/60 focus-within:border-accent/60",
  warning: "hover:border-warning/60 focus-within:border-warning/60",
  danger: "hover:border-danger/60 focus-within:border-danger/60",
  success: "hover:border-success/60 focus-within:border-success/60",
  neutral: "hover:border-edge-strong focus-within:border-edge-strong",
};

const TONE_ICON: Record<DistrictTone, string> = {
  accent: "bg-accent/10 text-accent",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
  success: "bg-success/10 text-success",
  neutral: "bg-surface-sunken text-ink-muted",
};

interface District {
  name: string;
  href: string;
  description: string;
  icon: string;
  status: "live" | "planned";
  tone: DistrictTone;
}

const DISTRICTS: District[] = [
  {
    name: "Armory",
    href: "/station/armory",
    description: "Purchase weapons, shields, and engines. Every tier boosts your field performance.",
    icon: "⚔",
    status: "live",
    tone: "accent",
  },
  {
    name: "Bazaar",
    href: "/station/bazaar",
    description: "The network marketplace. Browse loot in circulation and manage your own haul.",
    icon: "🏪",
    status: "live",
    tone: "warning",
  },
  {
    name: "Syndicate Row",
    href: "/station/syndicate-row",
    description: "Form or join a syndicate. Share treasury, earn guild bonuses, and recruit allies.",
    icon: "⬡",
    status: "live",
    tone: "accent",
  },
  {
    name: "Underbelly",
    href: "/station/underbelly",
    description: "Black-market deals, contraband labs, and high-risk high-reward economics.",
    icon: "☠",
    status: "live",
    tone: "danger",
  },
  {
    name: "The Academy",
    href: "/station/academy",
    description: "Advanced training modules and theory sessions to boost combat readiness.",
    icon: "📡",
    status: "live",
    tone: "success",
  },
  {
    name: "Fabrication",
    href: "/station/fabrication",
    description: "Craft and upgrade equipment using salvage materials from field operations.",
    icon: "🔧",
    status: "live",
    tone: "neutral",
  },
  {
    name: "Hydroponics Bay",
    href: "/station/hydroponics",
    description: "Grow supplies, Blue Herbs, and consumables for revival and buff effects.",
    icon: "🌿",
    status: "live",
    tone: "success",
  },
  {
    name: "Docking Bay",
    href: "/station/docking-bay",
    description: "Ship upgrades, hull augments, and long-range warp charting.",
    icon: "🚀",
    status: "live",
    tone: "accent",
  },
  {
    name: "Outer Ring",
    href: "/station/outer-ring",
    description: "Frontier contracts, deep-space scouting, and access to restricted sectors.",
    icon: "🌌",
    status: "live",
    tone: "neutral",
  },
];

function DistrictIcon({ icon, tone }: { icon: string; tone: DistrictTone }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-10 w-10 items-center justify-center rounded-control text-lg ${TONE_ICON[tone]}`}
    >
      {icon}
    </span>
  );
}

export default async function StationPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const accountAgeDays = getAccountAgeDays(pilot.createdAt, new Date());
  const unlockSchedule = [
    { label: "Armory · Academy · Hydroponics · Docking Bay", unlockDay: null, display: "Day 1 (always open)" },
    {
      label: "Bazaar · Syndicate Row",
      unlockDay: GAME_CONSTANTS.UNLOCK_BAZAAR_DAY,
      display: `Day ${GAME_CONSTANTS.UNLOCK_BAZAAR_DAY}`,
    },
    {
      label: "Underbelly",
      unlockDay: GAME_CONSTANTS.UNLOCK_UNDERBELLY_DAY,
      display: `Day ${GAME_CONSTANTS.UNLOCK_UNDERBELLY_DAY}`,
    },
    {
      label: "Full Station Access",
      unlockDay: GAME_CONSTANTS.UNLOCK_FULL_STATION_DAY,
      display: `Day ${GAME_CONSTANTS.UNLOCK_FULL_STATION_DAY}`,
    },
  ] as const;

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-5xl space-y-3">
          <Breadcrumb items={[{ label: lobbyLink.label, href: lobbyLink.href }, { label: "Station" }]} />

          <ArtHeader
            eyebrow="Station · Operations hub"
            title="Null Station"
            description="The main trading and operations hub. Districts unlock as your account ages."
          >
            <div className="grid max-w-xs grid-cols-2 gap-2">
              <StatTile label="Account age" value={`${accountAgeDays}d`} tone="accent" />
              <StatTile label="Pilot level" value={pilot.level} tone="accent" />
            </div>
          </ArtHeader>

          <section aria-labelledby="districts-title">
            <h2 id="districts-title" className="sr-only">
              Districts
            </h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {DISTRICTS.map((d) => {
                const lock = getRouteLock(d.href, accountAgeDays);
                const locked = lock.locked;
                const isPlanned = d.status === "planned";
                const inactive = locked || isPlanned;

                return (
                  <div
                    key={d.name}
                    className={`ui-panel relative transition-colors ${inactive ? "opacity-70" : TONE_HOVER[d.tone]}`}
                  >
                    {locked && (
                      <div className="absolute right-3 top-3 rounded-chip border border-warning/40 bg-warning/10 px-1.5 py-0.5 text-[10px] uppercase tracking-widest text-warning">
                        {formatUnlocksIn(lock.daysRemaining)}
                      </div>
                    )}
                    {isPlanned && !locked && (
                      <div className="absolute right-3 top-3 rounded-chip border border-edge bg-surface-sunken px-1.5 py-0.5 text-[10px] uppercase tracking-widest text-ink-muted">
                        Soon
                      </div>
                    )}
                    {inactive ? (
                      <div className="p-4">
                        <DistrictIcon icon={d.icon} tone="neutral" />
                        <p className="mt-2 text-[13px] font-semibold text-ink-muted">{d.name}</p>
                        <p className="mt-1 text-[12px] text-ink-faint">{d.description}</p>
                      </div>
                    ) : (
                      <Link
                        href={d.href}
                        className="group block rounded-panel p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <DistrictIcon icon={d.icon} tone={d.tone} />
                        <p className="mt-2 text-[13px] font-semibold text-ink">{d.name}</p>
                        <p className="mt-1 text-[12px] text-ink-muted">{d.description}</p>
                        <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
                          Enter{" "}
                          <span
                            aria-hidden="true"
                            className="inline-block transition-transform motion-safe:group-hover:translate-x-0.5"
                          >
                            →
                          </span>
                        </p>
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <Panel>
            <SectionHeader level={3} title="District Unlock Schedule" className="mb-3" />
            <div className="grid gap-1.5 text-[12px] sm:grid-cols-2">
              {unlockSchedule.map(({ label, unlockDay, display }) => {
                const isUnlocked = unlockDay === null || accountAgeDays >= unlockDay;

                return (
                  <div key={label} className="ui-tile flex justify-between gap-3 px-3 py-1.5">
                    <span className="text-ink-muted">{label}</span>
                    <span className={`shrink-0 ${isUnlocked ? "text-success" : "text-warning"}`}>{display}</span>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      </main>
    </>
  );
}
