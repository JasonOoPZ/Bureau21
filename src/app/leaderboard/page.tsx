import { authOptions } from "@/auth";
import { Leaderboard } from "@/components/game/leaderboard";
import { TopBar } from "@/components/layout/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const metadata = { title: "Leaderboards | Bureau 21" };

export default async function LeaderboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen bg-black px-3 py-4 text-ink">
        <div className="mx-auto max-w-3xl space-y-3">
          <Breadcrumb items={[{ label: "Lobby", href: "/lobby" }, { label: "Leaderboards" }]} />
          <Leaderboard />
        </div>
      </main>
    </>
  );
}
