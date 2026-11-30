"use client";

import { useState } from "react";
import Link from "next/link";
import { formatGameDate } from "@/components/format";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";

interface BoardPost {
  id: string;
  title: string;
  body: string;
  category: string;
  karma: number;
  authorId: string;
  authorName: string;
  createdAt: string;
}

const CATEGORIES = [
  "announcements", "bugfix", "game-discussion", "game-help", "suggestions", "trading",
  "non-game", "for-fun", "video-games", "entertainment", "tech", "foodies", "sports", "book-club",
] as const;
const CAT_LABELS: Record<string, string> = {
  announcements: "Announcements", bugfix: "Bugfix", "game-discussion": "Game Discussion",
  "game-help": "Game Help", suggestions: "Suggestions", trading: "Trading",
  "non-game": "Non-Game", "for-fun": "For Fun", "video-games": "Video Games",
  entertainment: "Entertainment", tech: "Tech", foodies: "Foodies", sports: "Sports", "book-club": "Book Club",
};
// Category chips use the theme's status tones so they stay legible in every theme.
const CHIP_DANGER = "text-danger border-danger/40 bg-danger/10";
const CHIP_WARNING = "text-warning border-warning/40 bg-warning/10";
const CHIP_SUCCESS = "text-success border-success/40 bg-success/10";
const CHIP_ACCENT = "text-accent border-accent/40 bg-accent/10";
const CHIP_NEUTRAL = "text-ink-muted border-edge-strong bg-surface-sunken";
const CAT_COLORS: Record<string, string> = {
  announcements: CHIP_DANGER,
  bugfix: CHIP_WARNING,
  "game-discussion": CHIP_ACCENT,
  "game-help": CHIP_SUCCESS,
  suggestions: CHIP_WARNING,
  trading: CHIP_WARNING,
  "non-game": CHIP_NEUTRAL,
  "for-fun": CHIP_NEUTRAL,
  "video-games": CHIP_NEUTRAL,
  entertainment: CHIP_NEUTRAL,
  tech: CHIP_NEUTRAL,
  foodies: CHIP_NEUTRAL,
  sports: CHIP_NEUTRAL,
  "book-club": CHIP_NEUTRAL,
};

const FIELD_CLASS =
  "w-full rounded-control border border-edge bg-surface-sunken px-3 py-2 text-ink placeholder:text-ink-faint focus:border-accent/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60";
const VOTE_CLASS =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control text-[12px] text-ink-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60";

interface Props {
  initialPosts: BoardPost[];
  currentUser: string;
  boardCategory?: string;
}

export function BoardsClient({ initialPosts, currentUser, boardCategory }: Props) {
  const [posts, setPosts] = useState<BoardPost[]>(initialPosts);
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<string>(boardCategory ?? "game-discussion");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  async function vote(postId: string, direction: 1 | -1) {
    try {
      const res = await fetch("/api/game/boards", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, direction }),
      });
      if (res.ok) {
        const data = await res.json();
        setPosts((prev) => prev.map((p) => p.id === postId ? { ...p, karma: data.karma } : p));
      }
    } catch { /* ignore */ }
  }

  async function submit() {
    if (!title.trim() || !body.trim() || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/game/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), body: body.trim(), category }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Post failed.");
        return;
      }
      setPosts((prev) => [
        {
          id: data.post.id,
          title: data.post.title,
          body: data.post.body,
          category: data.post.category,
          karma: 0,
          authorId: data.post.author?.id ?? "",
          authorName: currentUser,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setTitle("");
      setBody("");
      setComposing(false);
    } catch {
      setError("Connection error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      {/* New post button */}
      <div className="flex justify-end">
        <ActionButton
          variant={composing ? "secondary" : "primary"}
          onClick={() => setComposing(!composing)}
        >
          {composing ? "Cancel" : "+ New Post"}
        </ActionButton>
      </div>

      {/* Compose form */}
      {composing && (
        <Panel variant="success" glow>
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-success">New Post</p>
          {error && (
            <p className="mb-2 text-[12px] text-danger">{error}</p>
          )}
          <div className="space-y-2">
            {!boardCategory && (
              <select aria-label="Board category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`${FIELD_CLASS} min-h-[44px] text-base sm:text-[12px]`}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{CAT_LABELS[c] ?? c}</option>
                ))}
              </select>
            )}
            <input aria-label="Post title"
              placeholder="Post title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              className={`${FIELD_CLASS} min-h-[44px] text-base sm:text-sm`}
            />
            <textarea aria-label="Post body"
              placeholder="Post body..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              maxLength={2000}
              className={`${FIELD_CLASS} text-base sm:text-sm`}
            />
            <ActionButton
              variant="primary"
              onClick={submit}
              disabled={!title.trim() || !body.trim() || loading}
            >
              {loading ? "Posting..." : "Post to Boards"}
            </ActionButton>
          </div>
        </Panel>
      )}

      {/* Post list */}
      {posts.length === 0 ? (
        <Panel variant="inset" padding="none" className="p-8 text-center">
          <p className="text-[12px] text-ink-muted">No posts yet in this channel. Be the first to post.</p>
        </Panel>
      ) : (
        posts.map((post) => (
          <Panel as="article" key={post.id} padding="none" className="overflow-hidden">
            <button
              onClick={() => setExpanded(expanded === post.id ? null : post.id)}
              className="min-h-[44px] w-full px-4 py-3 text-left transition-colors hover:bg-accent/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`shrink-0 rounded-chip border px-1.5 py-0.5 text-[11px] uppercase tracking-wide ${CAT_COLORS[post.category] ?? CHIP_NEUTRAL}`}>
                      {post.category}
                    </span>
                    <span className="truncate text-[13px] font-semibold text-ink">{post.title}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    by{" "}
                    <Link
                      href={`/pilot/${post.authorId}`}
                      className="text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {post.authorName}
                    </Link>
                    {" "}· {formatGameDate(post.createdAt)}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-ink-faint">{expanded === post.id ? "▲" : "▼"}</span>
              </div>
            </button>
            {expanded === post.id && (
              <div className="border-t border-edge px-4 py-3">
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink">{post.body}</p>
                <div className="mt-3 flex items-center gap-1 border-t border-edge/60 pt-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); vote(post.id, 1); }}
                    className={`${VOTE_CLASS} hover:bg-success/10 hover:text-success`}
                  >▲</button>
                  <span className={`min-w-[2ch] text-center text-[12px] font-bold tabular-nums ${post.karma > 0 ? "text-success" : post.karma < 0 ? "text-danger" : "text-ink-muted"}`}>
                    {post.karma}
                  </span>
                  <button
                    onClick={(e) => { e.stopPropagation(); vote(post.id, -1); }}
                    className={`${VOTE_CLASS} hover:bg-danger/10 hover:text-danger`}
                  >▼</button>
                </div>
              </div>
            )}
          </Panel>
        ))
      )}
    </div>
  );
}
