"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatGameTime } from "@/components/format";

const CHAT_WINDOW = 60;
const ACTIVE_POLL_MS = 5_000;
const IDLE_POLL_MS = 15_000;
const IDLE_AFTER_MS = 2 * 60_000;
/** Every Nth poll is a full refetch (about once a minute when active). */
const FULL_RESYNC_EVERY_POLLS = 12;

interface ChatMsg {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  createdAt: string;
}

interface Props {
  initialMessages: ChatMsg[];
  currentUser: string;
}

export function ChatClient({ initialMessages, currentUser }: Props) {
  const [messages, setMessages] = useState<ChatMsg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [onlineCount, setOnlineCount] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  // Mirror of atBottom for the poller, so scrolling does not restart the interval.
  const atBottomRef = useRef(true);
  const [unread, setUnread] = useState(0);

  // Track if the user is scrolled to bottom
  function handleScroll() {
    const el = feedRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    setAtBottom(near);
    if (near) setUnread(0);
  }

  useEffect(() => {
    atBottomRef.current = atBottom;
  }, [atBottom]);

  // Auto-scroll if at bottom
  useEffect(() => {
    if (atBottom) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      setUnread(0);
    }
  }, [messages, atBottom]);

  // Newest message id the SERVER has sent us. Locally appended sends do not
  // move it, so a message posted by someone else just before ours is not skipped.
  const cursorRef = useRef<string | null>(initialMessages.at(-1)?.id ?? null);
  const lastInputRef = useRef(Date.now());
  const pollsSinceFullRef = useRef(0);

  const fetchMessages = useCallback(async (signal: AbortSignal) => {
    // Incremental by default; a periodic full fetch re-syncs if the cursor
    // message was ever deleted (an unknown cursor returns nothing).
    const full = !cursorRef.current || pollsSinceFullRef.current >= FULL_RESYNC_EVERY_POLLS;
    const url = full ? "/api/game/chat" : `/api/game/chat?after=${encodeURIComponent(cursorRef.current!)}`;
    try {
      const res = await fetch(url, { cache: "no-store", signal });
      if (!res.ok) return;
      const data = await res.json();
      if (signal.aborted) return;
      const fetched: ChatMsg[] = data.messages.map(
        (m: { id: string; body: string; author: { id: string; name: string | null }; createdAt: string }) => ({
          id: m.id,
          body: m.body,
          authorId: m.author?.id ?? "",
          authorName: m.author?.name ?? "Unknown",
          createdAt: m.createdAt,
        })
      );
      pollsSinceFullRef.current = full ? 0 : pollsSinceFullRef.current + 1;
      if (fetched.length > 0) cursorRef.current = fetched[fetched.length - 1].id;
      else if (full) cursorRef.current = null;

      setMessages((prev) => {
        const known = new Set(prev.map((m) => m.id));
        const fresh = fetched.filter((m) => !known.has(m.id));
        if (fresh.length > 0 && !atBottomRef.current) {
          setUnread((u) => u + fresh.length);
        }
        if (full) return fetched;
        if (fresh.length === 0) return prev;
        return [...prev, ...fresh].slice(-CHAT_WINDOW);
      });
      if (data.onlineCount != null) setOnlineCount(data.onlineCount);
    } catch {
      // Aborted on unmount, or a transient network failure: the next poll retries.
    }
  }, []);

  // Poll every 5s while the user is active, every 15s after 2 minutes with no
  // input, and not at all while the tab is hidden (catch up on return).
  // In-flight requests are aborted on unmount.
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const schedule = () => {
      if (stopped || document.hidden) return;
      const idle = Date.now() - lastInputRef.current > IDLE_AFTER_MS;
      timer = setTimeout(tick, idle ? IDLE_POLL_MS : ACTIVE_POLL_MS);
    };
    const tick = async () => {
      await fetchMessages(controller.signal);
      schedule();
    };
    const onVisibility = () => {
      clearTimeout(timer);
      if (!document.hidden) void tick();
    };
    const onInput = () => {
      const wasIdle = Date.now() - lastInputRef.current > IDLE_AFTER_MS;
      lastInputRef.current = Date.now();
      // Leaving idle: don't make the user wait out a 15s timer.
      if (wasIdle && !document.hidden) {
        clearTimeout(timer);
        void tick();
      }
    };

    const inputEvents = ["keydown", "pointerdown", "wheel", "touchstart"] as const;
    inputEvents.forEach((e) => window.addEventListener(e, onInput, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
      inputEvents.forEach((e) => window.removeEventListener(e, onInput));
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchMessages]);

  async function send() {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);

    try {
      const res = await fetch("/api/game/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Send failed.");
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: data.message.id,
          body: data.message.body,
          authorId: data.message.author?.id ?? "",
          authorName: currentUser,
          createdAt: new Date().toISOString(),
        },
      ]);
      setInput("");
      setAtBottom(true);
    } catch {
      setError("Connection error.");
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  function scrollToBottom() {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    setAtBottom(true);
    setUnread(0);
  }

  const fmt = formatGameTime;

  return (
    <div className="flex h-[70vh] flex-col rounded-md border border-slate-800 bg-[#0a0d11]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
        <p className="text-[10px] uppercase tracking-[0.15em] text-slate-500">Station Chat</p>
        {onlineCount != null && (
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_4px_rgba(52,211,153,0.5)]" />
            <span className="text-[10px] text-emerald-400">{onlineCount} online</span>
          </div>
        )}
      </div>

      {/* Message feed */}
      <div ref={feedRef} onScroll={handleScroll} className="relative flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {messages.length === 0 && (
          <p className="py-8 text-center text-[11px] text-slate-600">
            No messages yet. Start the conversation.
          </p>
        )}
        {messages.map((msg) => {
          const isMe = msg.authorName === currentUser;
          return (
            <div key={msg.id} className={`flex gap-2 ${isMe ? "flex-row-reverse" : ""}`}>
              <div
                className={`max-w-[75%] rounded-md px-3 py-1.5 text-[12px] ${
                  isMe
                    ? "bg-cyan-950/50 text-cyan-100"
                    : "bg-slate-900/60 text-slate-200"
                }`}
              >
                {!isMe && (
                  <Link
                    href={`/pilot/${msg.authorId}`}
                    className="block text-[10px] text-cyan-500 font-medium mb-0.5 underline decoration-cyan-800 hover:text-cyan-300 hover:decoration-cyan-400"
                  >
                    {msg.authorName}
                  </Link>
                )}
                <span>{msg.body}</span>
              </div>
              <span className="self-end text-[9px] text-slate-600">{fmt(msg.createdAt)}</span>
            </div>
          );
        })}
        <div ref={bottomRef} />

        {/* Unread badge */}
        {unread > 0 && !atBottom && (
          <button
            onClick={scrollToBottom}
            className="sticky bottom-2 left-1/2 -translate-x-1/2 z-10 rounded-full border border-cyan-600 bg-cyan-950/90 px-3 py-1 text-[10px] font-semibold text-cyan-200 shadow-lg transition hover:bg-cyan-900"
          >
            {unread} new message{unread > 1 ? "s" : ""} ↓
          </button>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-slate-800 p-3">
        {error && (
          <p className="mb-1.5 text-[10px] text-red-400">{error}</p>
        )}
        <div className="flex gap-2">
          <input aria-label="Chat message"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message... (Enter to send)"
            maxLength={500}
            className="flex-1 rounded border border-slate-700 bg-slate-900 px-3 py-2 text-base sm:text-[13px] text-slate-200 placeholder-slate-600 focus:border-cyan-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70"
          />
          <button
            onClick={send}
            disabled={!input.trim() || sending}
            className="rounded border border-cyan-800 bg-cyan-950/40 px-4 py-2 text-[12px] font-medium text-cyan-300 transition hover:bg-cyan-950/70 disabled:cursor-not-allowed disabled:opacity-30"
          >
            {sending ? "..." : "Send"}
          </button>
        </div>
        <p className="mt-1 text-[9px] text-slate-700">Auto-refreshes every 5s (15s when idle) · 3s cooldown between messages</p>
      </div>
    </div>
  );
}
