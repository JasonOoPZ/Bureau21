import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

interface PatchNote {
  version: string;
  date: string;
  tag: "live" | "hotfix" | "balance" | "content";
  entries: string[];
}

const PATCH_NOTES: PatchNote[] = [
  {
    version: "0.6.0",
    date: "2026-03-21",
    tag: "live",
    entries: [
      "Station overview — district hub with progressive unlock rules.",
      "Full Inventory page with equip/unequip/discard UI.",
      "Syndicate Row — create and join guilds, treasury display.",
      "QuickPosts — private pilot-to-pilot messaging with inbox and sent views.",
      "Account page — identity, stats snapshot, and quick navigation.",
      "This updates & changelog page.",
    ],
  },
  {
    version: "0.5.0",
    date: "2026-03-20",
    tag: "content",
    entries: [
      "Community Boards — post threads by category (general, trading, help, events).",
      "Live Chat — real-time channel with 10-second polling, per-user color coding.",
      "Bazaar — personal inventory preview and live network item drop feed.",
      "Navigation updated: all built routes promoted from 'planned' to 'live'.",
      "Lobby: 'View Character Sheet' shortcut added to left rail.",
    ],
  },
  {
    version: "0.4.0",
    date: "2026-03-19",
    tag: "content",
    entries: [
      "Battle Arena — turn-based combat with 5 NPC bots (Scrap Drone → Syndicate Hunter).",
      "Gym — 5 training types with motivation cost, daily regen, and streak bonuses.",
      "Bank — credit/Sovereign exchange at defined buy/sell rates.",
      "Armory — item shop with T1/T2/T3 catalog and credit deduction.",
      "House (Character Sheet) — full pilot portrait, stat bars, loadout, and battle history.",
    ],
  },
  {
    version: "0.3.0",
    date: "2026-03-18",
    tag: "balance",
    entries: [
      "PilotState: added combat stats (strength, speed, endurance, panic, confidence, LF, atkSplit).",
      "PilotState: added gym fields (gymStreak, lastGymAt, motivation, lastMotivationAt).",
      "PilotState: added economy fields (Sovereigns).",
      "BattleLog model added. Combat results now persisted to database.",
      "Battle engine: ATK/DEF formula, crit system (7%), equipment bonuses.",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-03-15",
    tag: "live",
    entries: [
      "PilotConsole game loop with 6 actions: patrol, repair, mine, scan, refuel, jump.",
      "InventoryItem system: 14 base item templates across weapon/shield/engine types.",
      "Item drops on patrol/scan/mine. Equip slots enforced: one per type.",
      "Mission system: 3 active missions, auto-refresh on complete.",
      "Leaderboard: pilot rankings by level, XP, and credits.",
      "Lobby with live pilot state in left rail.",
    ],
  },
  {
    version: "0.1.0",
    date: "2026-03-10",
    tag: "live",
    entries: [
      "Project scaffolded: Next.js 16, TypeScript, Tailwind CSS, Prisma + Postgres (Neon).",
      "NextAuth v4: Credentials + Google OAuth providers.",
      "User and PilotState models. Initial route map from Bureau21 planning docs.",
      "TopBar, SectionShell, and base layout components.",
    ],
  },
];

const TAG_STYLES: Record<string, string> = {
  live: "border-success/40 bg-success/15 text-success",
  hotfix: "border-danger/40 bg-danger/15 text-danger",
  balance: "border-warning/40 bg-warning/15 text-warning",
  content: "border-accent/40 bg-accent/15 text-accent",
};

export default async function UpdatesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          {/* Breadcrumb */}
          <Breadcrumb items={[{ label: "Lobby", href: "/lobby" }, { label: "Updates" }]} />

          {/* Header */}
          <PixelBanner scene="station" title="Patch Notes" subtitle="Bureau 21 development changelog. All builds, balance changes, and content drops." />

          {/* Notes */}
          <div className="space-y-2">
            {PATCH_NOTES.map((note) => (
              <div key={note.version} className="ui-panel p-4">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-[15px] font-bold text-ink">v{note.version}</span>
                  <span
                    className={`rounded-chip border px-1.5 py-0.5 text-[11px] uppercase tracking-widest ${
                      TAG_STYLES[note.tag] ?? TAG_STYLES.live
                    }`}
                  >
                    {note.tag}
                  </span>
                  <span className="ml-auto text-[10px] text-ink-muted">{note.date}</span>
                </div>
                <ul className="space-y-1">
                  {note.entries.map((entry, i) => (
                    <li key={i} className="flex gap-2 text-[11px] text-ink-muted">
                      <span className="mt-0.5 shrink-0 text-ink-muted">·</span>
                      {entry}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
