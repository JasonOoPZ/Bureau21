import { authOptions } from "@/auth";
import { DockingBayClient } from "@/components/game/docking-bay-client";
import { TopBar } from "@/components/layout/top-bar";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function DockingBayPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <div className="min-h-screen t-main-bg text-ink">
      <TopBar session={session} />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-6 flex items-center gap-2 text-sm text-ink-faint">
          <Link href="/lobby" className="hover:text-accent transition-colors">← Lobby</Link>
          <span>/</span>
          <Link href="/station" className="hover:text-accent transition-colors">← Station</Link>
          <span>/</span>
          <span className="text-ink-muted">Docking Bay</span>
        </div>

        <PixelBanner scene="docking-bay" title="Docking Bay" subtitle="Accept cargo contracts, courier jobs, and classified retrieval assignments. Deploy your vessel and collect payment on return." />

        <DockingBayClient />
      </main>
    </div>
  );
}
