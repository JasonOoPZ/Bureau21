import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { QuickPostClient } from "@/components/game/quickpost-client";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function QuickPostsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const received = await prisma.quickPost.findMany({
    where: { toId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { from: { select: { id: true, name: true } } },
  });

  const sent = await prisma.quickPost.findMany({
    where: { fromId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { to: { select: { id: true, name: true } } },
  });

  const unread = received.filter((p) => !p.read).length;

  const toJson = (p: typeof received[number] | typeof sent[number]) => ({
    id: p.id,
    body: p.body,
    read: p.read,
    createdAt: p.createdAt.toISOString(),
    from: "from" in p ? { id: (p as typeof received[number]).from.id, name: (p as typeof received[number]).from.name } : undefined,
    to: "to" in p ? { id: (p as typeof sent[number]).to.id, name: (p as typeof sent[number]).to.name } : undefined,
  });

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          {/* Breadcrumb */}
          <Breadcrumb items={[{ label: "Lobby", href: "/lobby" }, { label: "QuickPosts" }]} />

          {/* Header */}
          <PixelBanner scene="chat" title="Quick Posts" subtitle="Private operator messages. 500 characters max.">
            {unread > 0 && (
              <span className="rounded-chip border border-warning/40 bg-warning/15 px-2 py-1 text-[10px] text-warning">
                {unread} unread
              </span>
            )}
          </PixelBanner>

          <QuickPostClient
            initialReceived={received.map(toJson)}
            initialSent={sent.map(toJson)}
            initialUnread={unread}
          />
        </div>
      </main>
    </>
  );
}

