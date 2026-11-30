import { authOptions } from "@/auth";
import { ChatClient } from "@/components/game/chat-client";
import { TopBar } from "@/components/layout/top-bar";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";
import { Panel } from "@/components/ui/panel";

export default async function ChatPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  // Newest 60, shown oldest-first.
  const newest = await prisma.chatMessage.findMany({
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { author: { select: { id: true, name: true } } },
  });
  const messages = newest.reverse();

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <Panel as="nav" padding="none" aria-label="Breadcrumb" className="flex items-center gap-2 px-4">
            <Link
              href="/lobby"
              className="inline-flex min-h-[44px] items-center rounded-chip text-[12px] text-ink-muted transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              ← Lobby
            </Link>
            <span aria-hidden="true" className="text-ink-faint">/</span>
            <span className="text-[12px] font-semibold text-accent">Town Hall</span>
          </Panel>

          <PixelBanner scene="chat" title="Town Hall" subtitle="Open comms channel. Refreshes every 10 seconds." />

          <ChatClient
            initialMessages={messages.map((m) => ({
              id: m.id,
              body: m.body,
              authorId: m.author.id,
              authorName: m.author.name ?? "Unknown",
              createdAt: m.createdAt.toISOString(),
            }))}
            currentUser={session.user.name ?? "Pilot"}
          />
        </div>
      </main>
    </>
  );
}
