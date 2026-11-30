import { authOptions } from "@/auth";
import { FirstSessionCard } from "@/components/game/first-session-card";
import { Leaderboard } from "@/components/game/leaderboard";
import { PilotConsole } from "@/components/game/pilot-console";
import { StarterCharacterPortrait } from "@/components/game/starter-character-portrait";
import { TopBar } from "@/components/layout/top-bar";
import { actionButtonClass } from "@/components/ui/action-button";
import { ArtHeader } from "@/components/ui/art-header";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { getOrCreatePilotState } from "@/lib/game-state";
import { sideRailLinks } from "@/lib/navigation";
import { formatUnlocksIn, getAccountAgeDays, getRouteLock } from "@/lib/station-locks";
import { prisma } from "@/lib/prisma";
import { getStarterCharacter } from "@/lib/starter-characters";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

const sectors = [
  { name: "Fringe Expanse", status: "Online", color: "cyan" },
  { name: "Void Corridor", status: "Restricted", color: "amber" },
  { name: "The Meridian Rift", status: "Unstable", color: "red" },
  { name: "Bastion Hub", status: "Online", color: "cyan" },
  { name: "Null Station", status: "Online", color: "cyan" },
  { name: "Deep Archive", status: "Coming Soon", color: "slate" },
];

const SECTOR_TONE: Record<string, { box: string; text: string; dot: string }> = {
  Online: { box: "border-success/40 bg-success/5", text: "text-success", dot: "bg-success" },
  Restricted: { box: "border-warning/40 bg-warning/5", text: "text-warning", dot: "bg-warning" },
  "Coming Soon": { box: "border-edge bg-surface-sunken/50", text: "text-ink-faint", dot: "bg-ink-faint" },
  Unstable: { box: "border-danger/40 bg-danger/5", text: "text-danger", dot: "bg-danger" },
};

export default async function LobbyPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/");
  }

  const isAdmin = session.user.role === "admin";
  const [pilotState, recentChats] = await Promise.all([
    getOrCreatePilotState(session.user.id, session.user.name),
    prisma.chatMessage.findMany({
      orderBy: { createdAt: "desc" },
      take: 4,
      include: { author: { select: { id: true, name: true } } },
    }),
  ]);
  if (pilotState.appearanceNeedsSetup) {
    redirect("/onboarding/appearance");
  }
  const starterCharacter = getStarterCharacter(pilotState.characterSlug);
  const accountAgeDays = getAccountAgeDays(pilotState.createdAt, new Date());

  const now = new Date();
  const gameTime = now.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-2 py-3 sm:px-4">
        <div className="mx-auto grid w-full max-w-7xl gap-3 lg:grid-cols-[220px_minmax(0,1fr)_250px]">
          <aside className="space-y-3" aria-label="Pilot and destinations">
            <Panel padding="sm">
              <div className="flex flex-col items-center text-center">
                <div className="mb-2 overflow-hidden rounded-control border border-edge bg-surface-sunken p-1">
                  <StarterCharacterPortrait slug={pilotState.characterSlug} size="sm" />
                </div>
                <p className="text-[12px] font-semibold text-accent">{pilotState.callsign}</p>
                <p className="mt-0.5 text-[11px] uppercase tracking-[0.15em] text-ink-faint">{starterCharacter.title}</p>
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-ink-muted">{starterCharacter.summary}</p>
              <Link
                href="/house"
                className={actionButtonClass({ variant: "secondary", size: "sm", block: true, className: "mt-3" })}
              >
                View Character Sheet →
              </Link>
            </Panel>

            <Panel as="nav" aria-label="Destinations" padding="none" className="p-2">
              {sideRailLinks.map((item) => {
                const lock = getRouteLock(item.href, accountAgeDays);
                const rowClass =
                  "flex min-h-[44px] items-center justify-between gap-2 rounded-control px-2 py-1.5 text-[12px] lg:min-h-[34px]";

                if (lock.locked) {
                  return (
                    <div key={item.href} aria-disabled="true" className={`${rowClass} text-ink-faint`}>
                      <span>{item.label}</span>
                      <span className="text-[10px] uppercase tracking-wide text-warning">
                        {formatUnlocksIn(lock.daysRemaining)}
                      </span>
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`${rowClass} transition-colors duration-150 hover:bg-accent/10 hover:text-accent ${
                      item.href === "/primaris" ? "font-black text-accent" : "text-ink-muted"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              {isAdmin ? (
                <Link
                  href="/admin"
                  className="mt-2 flex min-h-[44px] items-center rounded-control bg-warning/10 px-2 text-[12px] text-warning lg:min-h-[34px]"
                >
                  Admin Console
                </Link>
              ) : null}
            </Panel>
          </aside>

          {/* On phones the actionable console leads; the rails follow. */}
          <section className="order-first flex flex-col gap-3 lg:order-none">
            <ArtHeader
              eyebrow="Fringe Network · Relay online"
              title="Welcome To Bureau 21"
              description="Sector relay is online. Your pilot, inventory, contracts, and command progression are now synced to the Fringe Network."
            />

            <Panel padding="sm" glow variant="accent">
              <SectionHeader level={3} tone="accent" title="Latest Network Dispatch" />
              <p className="mt-2 text-sm text-ink-muted">
                Pilot operations are stable. New mining contracts and patrol routes are active in the Meridian corridor. Boards and direct comms are now active across Bureau 21.
              </p>
            </Panel>

            <Panel padding="sm">
              <SectionHeader level={3} tone="accent" title="Sector Status" />
              <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {sectors.map((sector) => {
                  const tone = SECTOR_TONE[sector.status] ?? SECTOR_TONE.Unstable;
                  return (
                    <div key={sector.name} className={`rounded-control border px-3 py-2 text-sm ${tone.box}`}>
                      <p className="text-ink">{sector.name}</p>
                      <p className={`mt-0.5 flex items-center gap-1.5 text-[11px] uppercase tracking-wide ${tone.text}`}>
                        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                        {sector.status}
                      </p>
                    </div>
                  );
                })}
              </div>
            </Panel>

            {/* Mobile: the checklist and console come first (#12); desktop order unchanged. */}
            <div className="order-first space-y-3 lg:order-none">
              <FirstSessionCard pilot={pilotState} />
              <PilotConsole />
            </div>
          </section>

          <aside className="space-y-3">
            <Panel padding="sm">
              <p className="text-[11px] uppercase tracking-[0.15em] text-ink-faint">Game Time</p>
              <p className="mt-1 font-mono text-sm tabular-nums text-accent">{gameTime}</p>
            </Panel>

            <Panel padding="sm">
              <SectionHeader
                level={3}
                title="Town Hall"
                className="mb-2"
                action={
                  <Link href="/chat" className="inline-flex min-h-[44px] items-center text-[12px] text-accent hover:underline lg:min-h-0">
                    Open chat →
                  </Link>
                }
              />
              <div className="space-y-1 text-[12px] text-ink-muted">
                {recentChats.length === 0 ? (
                  <p className="text-[12px] text-ink-faint">No messages yet. Be the first to speak.</p>
                ) : (
                  recentChats.reverse().map((m) => (
                    <p key={m.id} className="truncate">
                      <Link
                        href={`/pilot/${m.author.id}`}
                        className="text-accent underline decoration-accent/40 hover:decoration-accent"
                      >
                        {m.author.name ?? "Unknown"}
                      </Link>
                      : {m.body}
                    </p>
                  ))
                )}
              </div>
            </Panel>

            <Leaderboard compact />
          </aside>
        </div>
      </main>
    </>
  );
}
