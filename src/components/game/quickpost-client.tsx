"use client";

import { useCallback, useState } from "react";
import { formatGameDateTime } from "@/components/format";

interface QuickPost {
  id: string;
  body: string;
  read: boolean;
  createdAt: string;
  from?: { id: string; name: string | null };
  to?: { id: string; name: string | null };
}

type Tab = "inbox" | "sent" | "compose";

export function QuickPostClient({
  initialReceived,
  initialSent,
  initialUnread,
}: {
  initialReceived: QuickPost[];
  initialSent: QuickPost[];
  initialUnread: number;
}) {
  const [received, setReceived] = useState<QuickPost[]>(initialReceived);
  const [sent, setSent] = useState<QuickPost[]>(initialSent);
  const [unread, setUnread] = useState(initialUnread);
  const [tab, setTab] = useState<Tab>("inbox");
  const [toCallsign, setToCallsign] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const flash = (m: string, isErr = false) => {
    if (isErr) setErr(m);
    else setMsg(m);
    setTimeout(() => { setMsg(null); setErr(null); }, 4000);
  };

  // Mark all as read when inbox tab opens
  const markAllRead = useCallback(async () => {
    if (unread === 0) return;
    await fetch("/api/game/quickpost", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
    setReceived((prev) => prev.map((p) => ({ ...p, read: true })));
    setUnread(0);
  }, [unread]);

  const handleSend = async () => {
    if (!toCallsign.trim() || !body.trim()) return;
    setBusy(true);
    const res = await fetch("/api/game/quickpost", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toCallsign: toCallsign.trim(), body: body.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      flash(data.error ?? "Send failed.", true);
    } else {
      setSent((prev) => [data.post, ...prev]);
      flash(`Message sent to ${toCallsign}.`);
      setToCallsign("");
      setBody("");
      setTab("sent");
    }
    setBusy(false);
  };

  const fmt = formatGameDateTime;

  return (
    <div className="space-y-3">
      {/* Alert */}
      {(msg || err) && (
        <div className={`rounded-chip border px-3 py-2 text-[11px] ${err ? "border-danger/40 bg-danger/10 text-danger" : "border-success/40 bg-success/10 text-success"}`}>
          {msg ?? err}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1">
        {([
          { id: "inbox", label: `Inbox${unread > 0 ? ` (${unread})` : ""}` },
          { id: "sent", label: "Sent" },
          { id: "compose", label: "+ Compose" },
        ] as { id: Tab; label: string }[]).map(({ id, label }) => (
          <button
            key={id}
            onClick={() => {
              setTab(id);
              if (id === "inbox") {
                void markAllRead();
              }
            }}
            className={`rounded-chip border px-3 py-1.5 text-[10px] uppercase tracking-wider transition ${
              tab === id
                ? "border-accent/40 bg-accent/15 text-accent"
                : "border-edge-strong text-ink-faint hover:text-ink-muted"
            }`}
          >
            {unread > 0 && id === "inbox" ? (
              <span className="flex items-center gap-1">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400" />
                {label}
              </span>
            ) : (
              label
            )}
          </button>
        ))}
      </div>

      {/* Inbox */}
      {tab === "inbox" && (
        <div className="space-y-1.5">
          {received.length === 0 ? (
            <div className="ui-panel px-4 py-8 text-center">
              <p className="text-[11px] text-ink-muted">No messages received yet.</p>
            </div>
          ) : (
            received.map((p) => (
              <div
                key={p.id}
                className={`rounded-control border px-4 py-3 ${
                  p.read ? "border-edge bg-surface-sunken" : "border-accent/40 bg-accent/10"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-semibold text-ink">
                    {p.from?.name ?? "Unknown"}
                    {!p.read && (
                      <span className="ml-2 text-[11px] uppercase tracking-widest text-accent">New</span>
                    )}
                  </span>
                  <span className="text-[11px] text-ink-muted">{fmt(p.createdAt)}</span>
                </div>
                <p className="text-[11px] text-ink-muted whitespace-pre-wrap">{p.body}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sent */}
      {tab === "sent" && (
        <div className="space-y-1.5">
          {sent.length === 0 ? (
            <div className="ui-panel px-4 py-8 text-center">
              <p className="text-[11px] text-ink-muted">No messages sent.</p>
            </div>
          ) : (
            sent.map((p) => (
              <div key={p.id} className="ui-panel px-4 py-3">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] text-ink-muted">
                    To: <span className="text-ink">{p.to?.name ?? "Unknown"}</span>
                  </span>
                  <span className="text-[11px] text-ink-muted">{fmt(p.createdAt)}</span>
                </div>
                <p className="text-[11px] text-ink-muted whitespace-pre-wrap">{p.body}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Compose */}
      {tab === "compose" && (
        <div className="ui-panel p-4 space-y-3">
          <p className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">New Quick Post</p>
          <div>
            <label className="block text-[10px] text-ink-muted mb-1">To (pilot callsign)</label>
            <input aria-label="Recipient callsign"
              value={toCallsign}
              onChange={(e) => setToCallsign(e.target.value)}
              maxLength={40}
              placeholder="Enter exact callsign"
              className="w-full rounded-chip border border-edge-strong bg-surface-sunken px-3 py-1.5 text-base sm:text-[12px] text-ink placeholder:text-ink-faint focus:border-accent/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
            />
          </div>
          <div>
            <label className="block text-[10px] text-ink-muted mb-1">Message (max 500)</label>
            <textarea aria-label="Message"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={500}
              rows={4}
              placeholder="What do you want to say?"
              className="w-full rounded-chip border border-edge-strong bg-surface-sunken px-3 py-1.5 text-base sm:text-[11px] text-ink-muted placeholder:text-ink-faint focus:border-accent/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 resize-none"
            />
            <p className="mt-0.5 text-right text-[11px] text-ink-muted">{body.length}/500</p>
          </div>
          <button
            onClick={handleSend}
            disabled={busy || !toCallsign.trim() || !body.trim()}
            className="rounded-chip border border-accent/40 bg-accent/15 px-4 py-1.5 text-[11px] text-accent hover:bg-accent/15 disabled:opacity-50 transition"
          >
            {busy ? "Sending…" : "Send Post"}
          </button>
        </div>
      )}
    </div>
  );
}
