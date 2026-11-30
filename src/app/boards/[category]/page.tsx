import { authOptions } from "@/auth";
import { BoardsClient } from "@/components/game/boards-client";
import { TopBar } from "@/components/layout/top-bar";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";
import { Panel } from "@/components/ui/panel";

const CRUMB_LINK =
  "inline-flex min-h-[44px] items-center rounded-chip text-[12px] text-ink-muted transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60";

const BOARD_NAMES: Record<string, string> = {
  announcements: "Announcements",
  bugfix: "Bugfix Board",
  "game-discussion": "Game Discussion",
  "game-help": "Game Help",
  suggestions: "Suggestion Board",
  trading: "Trading Board",
  "non-game": "Non-Game Discussion",
  "for-fun": "For Fun",
  "video-games": "Video Games",
  entertainment: "Entertainment Board",
  tech: "Tech Board",
  foodies: "Foodies",
  sports: "Sports Den",
  "book-club": "Book Club",
};

export default async function BoardCategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const boardName = BOARD_NAMES[category];
  if (!boardName) notFound();

  const posts = await prisma.boardPost.findMany({
    where: { category },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { author: { select: { id: true, name: true } } },
  });

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <Panel as="nav" padding="none" aria-label="Breadcrumb" className="flex items-center gap-2 px-4">
            <Link href="/lobby" className={CRUMB_LINK}>← Lobby</Link>
            <span aria-hidden="true" className="text-ink-faint">/</span>
            <Link href="/boards" className={CRUMB_LINK}>Boards</Link>
            <span aria-hidden="true" className="text-ink-faint">/</span>
            <span className="truncate text-[12px] font-semibold text-accent">{boardName}</span>
          </Panel>

          <PixelBanner scene="boards" title={boardName} subtitle={`${posts.length} topic${posts.length !== 1 ? "s" : ""}`} />

          <BoardsClient
            initialPosts={posts.map((p) => ({
              id: p.id,
              title: p.title,
              body: p.body,
              category: p.category,
              karma: p.karma,
              authorId: p.author.id,
              authorName: p.author.name ?? "Unknown Pilot",
              createdAt: p.createdAt.toISOString(),
            }))}
            currentUser={session.user.name ?? "Pilot"}
            boardCategory={category}
          />
        </div>
      </main>
    </>
  );
}
