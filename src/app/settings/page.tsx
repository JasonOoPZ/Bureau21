import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { SettingsClient } from "@/components/game/settings-client";
import { TopBar } from "@/components/layout/top-bar";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { walletAddress: true },
  });

  const pilotAny = pilot as Record<string, unknown>;
  let customQuicklinks: { href: string; label: string }[] = [];
  try {
    customQuicklinks = JSON.parse((pilotAny.customQuicklinks as string) ?? "[]");
  } catch {
    customQuicklinks = [];
  }

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          {/* Breadcrumb */}
          <Breadcrumb items={[{ label: "Lobby", href: "/lobby" }, { label: "Settings" }]} />

          {/* Page heading */}
          <PixelBanner scene="station" title="Settings" subtitle="Customize your Bureau 21 interface theme and navigation quicklinks." />

          <SettingsClient
            currentTheme={(pilotAny.theme as string) ?? "original"}
            currentQuicklinks={customQuicklinks}
            currentCallsign={pilot.callsign}
            walletAddress={user?.walletAddress ?? null}
          />
        </div>
      </main>
    </>
  );
}
