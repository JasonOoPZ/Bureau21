import { authOptions } from "@/auth";
import { AppearanceSelector } from "@/components/game/appearance-selector";
import { TopBar } from "@/components/layout/top-bar";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function AccountPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, createdAt: true, suspended: true, walletAddress: true },
  });

  if (!user) redirect("/");

  const currentTime = new Date();
  const accountAgeDays = Math.floor(
    (currentTime.getTime() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24)
  );

  const inventoryCount = await prisma.inventoryItem.count({ where: { pilotId: pilot.id } });

  const ROLE_COLORS: Record<string, string> = {
    admin: "text-danger border-danger/40",
    moderator: "text-warning border-warning/40",
    subscriber: "text-purple-300 border-purple-500/40",
    player: "text-ink-muted border-edge-strong",
  };

  const roleClass = ROLE_COLORS[user.role ?? "player"] ?? ROLE_COLORS.player;

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          {/* Breadcrumb */}
          <PixelBanner scene="station" title="Account" subtitle="Manage your Bureau 21 account." />

          {/* Identity */}
          <div className="ui-panel p-4">
            <p className="mb-3 text-[10px] uppercase tracking-[0.15em] text-ink-faint">Operator Identity</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { label: "Callsign", value: pilot.callsign },
                { label: "Email", value: user.email ?? "—" },
                {
                  label: "Role",
                  value: (
                    <span className={`rounded-chip border px-1.5 py-0.5 text-[10px] uppercase ${roleClass}`}>
                      {user.role ?? "user"}
                    </span>
                  ),
                },
                { label: "Character", value: pilot.characterSlug },
                { label: "Member for", value: `${accountAgeDays} day${accountAgeDays !== 1 ? "s" : ""}` },
                {
                  label: "Wallet",
                  value: user.walletAddress
                    ? `${user.walletAddress.slice(0, 6)}...${user.walletAddress.slice(-4)}`
                    : "—",
                },
                {
                  label: "Account Status",
                  value: user.suspended ? (
                    <span className="text-danger">Suspended</span>
                  ) : (
                    <span className="text-success">Active</span>
                  ),
                },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-chip border border-edge bg-surface-sunken/30 px-3 py-2">
                  <p className="text-[11px] uppercase tracking-widest text-ink-faint">{label}</p>
                  <div className="mt-0.5 text-[12px] text-ink">
                    {typeof value === "string" ? value : value}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pilot stats snapshot */}
          <div className="ui-panel p-4">
            <p className="mb-3 text-[10px] uppercase tracking-[0.15em] text-ink-faint">Pilot Statistics</p>
            <div className="grid gap-2 grid-cols-3 sm:grid-cols-6">
              {[
                { label: "Level", value: pilot.level },
                { label: "XP", value: pilot.xp.toLocaleString("en-US") },
                { label: "Credits", value: `${pilot.credits} cr` },
                { label: "Sovereigns", value: pilot.tokens },
                { label: "Inventory", value: `${inventoryCount}/20` },
                { label: "Kill Count", value: pilot.kills ?? 0 },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-chip border border-edge bg-surface-sunken/30 px-2 py-2 text-center">
                  <p className="text-[11px] uppercase tracking-widest text-ink-faint">{label}</p>
                  <p className="mt-0.5 text-[13px] font-bold text-accent">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Appearance management */}
          <div className="ui-panel p-4">
            <p className="mb-3 text-[10px] uppercase tracking-[0.15em] text-ink-faint">Alien Model</p>
            <AppearanceSelector
              currentSlug={pilot.characterSlug}
              initialCredits={pilot.credits}
              initialSelections={pilot.appearanceSelections}
            />
          </div>

          {/* Navigation shortcuts */}
          <div className="ui-panel p-4">
            <p className="mb-3 text-[10px] uppercase tracking-[0.15em] text-ink-faint">Quick Links</p>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Character Sheet", href: "/house" },
                { label: "Inventory", href: "/inventory" },
                { label: "Battle Arena", href: "/battle" },
                { label: "Gym", href: "/gym" },
                { label: "Bank", href: "/bank" },
                { label: "QuickPosts", href: "/quickposts" },
              ].map(({ label, href }) => (
                <Link
                  key={href}
                  href={href}
                  className="rounded-chip border border-edge-strong bg-surface-sunken/40 px-3 py-1.5 text-[10px] text-ink-muted hover:border-accent/40 hover:text-accent transition"
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
