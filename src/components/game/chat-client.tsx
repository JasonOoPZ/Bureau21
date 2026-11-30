"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatGameTime } from "@/components/format";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";

interface ChatMsg {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  createdAt: string;
}

const CHAT_POLL_MS = 5_000;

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

  const fetchMessages = useCallback(async (signal: AbortSignal) => {
    try {
      const res = await fetch("/api/game/chat", { signal });
      if (res.ok) {
        const data = await res.json();
        if (signal.aborted) return;
        const fetched: ChatMsg[] = data.messages.map(
          (m: { id: string; body: string; author: { id: string; name: string }; createdAt: string }) => ({
            id: m.id,
            body: m.body,
            authorId: m.author?.id ?? "",
            authorName: m.author?.name ?? "Unknown",
            createdAt: m.createdAt,
          })
        );
        setMessages((prev) => {
          // Count by id: the window is a fixed 60, so its length stops growing.
          const known = new Set(prev.map((m) => m.id));
          const newMsgCount = fetched.filter((m) => !known.has(m.id)).length;
          if (newMsgCount > 0 && !atBottomRef.current) {
            setUnread((u) => u + newMsgCount);
          }
          return fetched;
        });
        if (data.onlineCount != null) setOnlineCount(data.onlineCount);
      }
    } catch {
      // Aborted on unmount, or a transient network failure: the next poll retries.
    }
  }, []);

  // Poll every 5 seconds while the tab is visible; catch up when it returns.
  useEffect(() => {
    const controller = new AbortController();
    let interval: ReturnType<typeof setInterval> | null = null;

    const stop = () => {
      if (interval !== null) clearInterval(interval);
      interval = null;
    };
    const start = () => {
      if (interval !== null) return;
      interval = setInterval(() => fetchMessages(controller.signal), CHAT_POLL_MS);
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        stop();
        return;
      }
      fetchMessages(controller.signal);
      start();
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stop();
      controller.abort();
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
    <Panel as="div" padding="none" className="flex h-[70vh] flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-edge bg-surface-raised/60 px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted">Station Chat</p>
        {onlineCount != null && (
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-success shadow-sm shadow-success/50" />
            <span className="text-[11px] font-semibold text-success">{onlineCount} online</span>
          </div>
        )}
      </div>

      {/* Message feed */}
      <div ref={feedRef} onScroll={handleScroll} className="relative flex-1 overflow-y-auto px-3 py-3 space-y-1.5">
        {messages.length === 0 && (
          <p className="py-8 text-center text-[12px] text-ink-muted">
            No messages yet. Start the conversation.
          </p>
        )}
        {messages.map((msg) => {
          const isMe = msg.authorName === currentUser;
          return (
            <div key={msg.id} className={`flex gap-2 ${isMe ? "flex-row-reverse" : ""}`}>
              <div
                className={`max-w-[75%] rounded-control border px-3 py-1.5 text-[13px] text-ink ${
                  isMe
                    ? "border-accent/30 bg-accent/10"
                    : "border-edge bg-surface-sunken"
                }`}
              >
                {!isMe && (
                  <Link
                    href={`/pilot/${msg.authorId}`}
                    className="mb-0.5 block text-[11px] font-semibold text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent"
                  >
                    {msg.authorName}
                  </Link>
                )}
                <span>{msg.body}</span>
              </div>
              <span className="self-end text-[11px] tabular-nums text-ink-faint">{fmt(msg.createdAt)}</span>
            </div>
          );
        })}
        <div ref={bottomRef} />

        {/* Unread badge */}
        {unread > 0 && !atBottom && (
          <button
            onClick={scrollToBottom}
            className="sticky bottom-2 left-1/2 z-10 min-h-[44px] -translate-x-1/2 rounded-chip border border-accent/40 bg-surface-raised px-4 py-1 text-[12px] font-semibold text-accent shadow-lg transition-colors hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            {unread} new message{unread > 1 ? "s" : ""} ↓
          </button>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-edge bg-surface-raised/40 p-3">
        {error && (
          <p className="mb-1.5 text-[12px] text-danger">{error}</p>
        )}
        <div className="flex gap-2">
          <input aria-label="Chat message"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message... (Enter to send)"
            maxLength={500}
            className="min-h-[44px] min-w-0 flex-1 rounded-control border border-edge bg-surface-sunken px-3 py-2 text-base text-ink placeholder:text-ink-faint focus:border-accent/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:text-[13px]"
          />
          <ActionButton
            variant="primary"
            onClick={send}
            disabled={!input.trim() || sending}
          >
            {sending ? "..." : "Send"}
          </ActionButton>
        </div>
        <p className="mt-1.5 text-[11px] text-ink-faint">Auto-refreshes every 5s · 3s cooldown between messages</p>
      </div>
    </Panel>
  );
}
