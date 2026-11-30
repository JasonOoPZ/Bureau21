import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";
import { Panel } from "@/components/ui/panel";

const BOARD_SECTIONS = [
  {
    header: "Announcements",
    boards: [
      { slug: "announcements", name: "Announcements", desc: "Read the latest game news and updates.", icon: "📢" },
    ],
  },
  {
    header: "Game Related Discussion",
    boards: [
      { slug: "bugfix", name: "Bugfix Board", desc: "Report bugs and minor fixes.", icon: "🐛" },
      { slug: "game-discussion", name: "Game Discussion", desc: "Game related discussion.", icon: "💬" },
      { slug: "game-help", name: "Game Help", desc: "New to the game? Have questions?", icon: "❓" },
      { slug: "suggestions", name: "Suggestion Board", desc: "Suggest game improvements and ideas.", icon: "💡" },
      { slug: "trading", name: "Trading Board", desc: "For all your buying/selling/trading needs.", icon: "🤝" },
    ],
  },
  {
    header: "Non-Game Related Discussion",
    boards: [
      { slug: "non-game", name: "Non-Game Discussion", desc: "Discuss anything unrelated to Bureau 21.", icon: "🗣️" },
      { slug: "for-fun", name: "For Fun", desc: "Jokes, riddles, rants, anything amusing.", icon: "😂" },
      { slug: "video-games", name: "Video Games", desc: "Discuss computer, console, arcade, and handheld video games.", icon: "🎮" },
      { slug: "entertainment", name: "Entertainment Board", desc: "Movies, music, TV shows, comics, anime.", icon: "🎬" },
      { slug: "tech", name: "Tech Board", desc: "Hardware and software discussion.", icon: "💻" },
      { slug: "foodies", name: "Foodies", desc: "Cooks, food lovers, Food TV, etc.", icon: "🍕" },
      { slug: "sports", name: "Sports Den", desc: "Sports-related discussion.", icon: "⚽" },
      { slug: "book-club", name: "Book Club", desc: "Literary discussion and sharing of work.", icon: "📚" },
    ],
  },
];

export default async function BoardsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  // Count topics per category
  const counts = await prisma.boardPost.groupBy({
    by: ["category"],
    _count: { id: true },
  });
  const countMap: Record<string, number> = {};
  for (const c of counts) countMap[c.category] = c._count.id;

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-4">
          <Panel as="nav" padding="none" aria-label="Breadcrumb" className="flex items-center gap-2 px-4">
            <Link
              href="/lobby"
              className="inline-flex min-h-[44px] items-center rounded-chip text-[12px] text-ink-muted transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              ← Lobby
            </Link>
            <span aria-hidden="true" className="text-ink-faint">/</span>
            <span className="text-[12px] font-semibold text-accent">Message Boards</span>
          </Panel>

          <PixelBanner scene="boards" title="Message Boards" subtitle="Bureau 21 network communications hub" />

          {BOARD_SECTIONS.map((section) => (
            <Panel key={section.header} padding="none" className="overflow-hidden">
              {/* Section Header */}
              <div className="flex items-center justify-between border-b border-edge bg-surface-raised/60 px-4 py-2.5">
                <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                  {section.header}
                </span>
                <div className="flex gap-4 text-[11px] uppercase tracking-wider text-ink-faint sm:gap-8">
                  <span className="w-12 text-right sm:w-16">Topics</span>
                  <span className="w-12 text-right sm:w-16">Posts</span>
                </div>
              </div>

              {/* Board Rows */}
              {section.boards.map((board, idx) => {
                const topicCount = countMap[board.slug] ?? 0;
                return (
                  <Link
                    key={board.slug}
                    href={`/boards/${board.slug}`}
                    className={`group flex min-h-[44px] items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60 ${
                      idx < section.boards.length - 1 ? "border-b border-edge/60" : ""
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-edge bg-surface-sunken text-xl transition-colors group-hover:border-accent/40"
                    >
                      {board.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-ink transition-colors group-hover:text-accent">
                        {board.name}
                      </div>
                      <div className="text-[12px] leading-tight text-ink-muted">{board.desc}</div>
                    </div>
                    <div className="flex shrink-0 gap-4 sm:gap-8">
                      <span className="w-12 text-right font-mono text-[12px] tabular-nums text-ink sm:w-16">{topicCount.toLocaleString("en-US")}</span>
                      <span className="w-12 text-right font-mono text-[12px] tabular-nums text-ink-muted sm:w-16">{topicCount.toLocaleString("en-US")}</span>
                    </div>
                  </Link>
                );
              })}
            </Panel>
          ))}
        </div>
      </main>
    </>
  );
}
