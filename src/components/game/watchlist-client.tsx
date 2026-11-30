"use client";

import { useState } from "react";
import Link from "next/link";

interface WatchlistEntry {
  id: string;
  blockComms: boolean;
  notes: string;
  targetPilot: {
    id: string;
    userId: string;
    callsign: string;
    level: number;
    characterSlug: string;
    gender: string;
    currentSector: string;
  };
}

interface Props {
  initialEntries: WatchlistEntry[];
}

export function WatchlistClient({ initialEntries }: Props) {
  const [entries, setEntries] = useState<WatchlistEntry[]>(initialEntries);
  const [addCallsign, setAddCallsign] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [notesValue, setNotesValue] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!addCallsign.trim() || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/game/battle/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetCallsign: addCallsign.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Failed to add."); return; }
      setEntries((prev) => [data.entry, ...prev]);
      setAddCallsign("");
    } catch { setError("Connection error."); } finally { setLoading(false); }
  }

  async function handleRemove(id: string) {
    try {
      const res = await fetch("/api/game/battle/watchlist", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch { /* ignore */ }
  }

  async function handleToggleComms(id: string, current: boolean) {
    try {
      const res = await fetch("/api/game/battle/watchlist", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, blockComms: !current }),
      });
      if (res.ok) setEntries((prev) => prev.map((e) => e.id === id ? { ...e, blockComms: !current } : e));
    } catch { /* ignore */ }
  }

  async function handleSaveNotes(id: string) {
    try {
      const res = await fetch("/api/game/battle/watchlist", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, notes: notesValue }),
      });
      if (res.ok) {
        setEntries((prev) => prev.map((e) => e.id === id ? { ...e, notes: notesValue } : e));
        setEditingNotes(null);
      }
    } catch { /* ignore */ }
  }

  return (
    <div className="space-y-3">
      {/* Add pilot form */}
      <form onSubmit={handleAdd} className="flex items-center gap-2">
        <input aria-label="Pilot callsign to watch"
          type="text"
          value={addCallsign}
          onChange={(e) => setAddCallsign(e.target.value)}
          placeholder="Add pilot by callsign..."
          maxLength={40}
          className="flex-1 rounded-chip border border-edge-strong bg-surface-sunken/60 px-3 py-1.5 text-base sm:text-[12px] text-ink placeholder:text-ink-faint focus:border-accent/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
        />
        <button
          type="submit"
          disabled={!addCallsign.trim() || loading}
          className="rounded-chip border border-accent/40 bg-accent/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-accent transition hover:bg-accent/15 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Add
        </button>
      </form>

      {error && (
        <p className="rounded-chip border border-danger/40 bg-danger/10 px-3 py-2 text-[11px] text-danger">{error}</p>
      )}

      {/* Watchlist table */}
      <div className="ui-tile overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="border-b border-edge">
              <th className="px-3 py-2 text-left text-[10px] uppercase tracking-wider text-ink-faint">ID</th>
              <th className="px-3 py-2 text-left text-[10px] uppercase tracking-wider text-ink-faint">Pilot</th>
              <th className="px-3 py-2 text-center text-[10px] uppercase tracking-wider text-ink-faint">Block Comms</th>
              <th className="px-3 py-2 text-center text-[10px] uppercase tracking-wider text-ink-faint">Scan</th>
              <th className="px-3 py-2 text-left text-[10px] uppercase tracking-wider text-ink-faint">Notes</th>
              <th className="px-3 py-2 text-center text-[10px] uppercase tracking-wider text-ink-faint">Remove</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-4 text-center text-[11px] text-emerald-600/70">
                  This watchlist is entirely devoid of names.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.id} className="border-b border-edge/40 hover:bg-surface-sunken/30">
                  <td className="px-3 py-2 text-ink-faint font-mono">{entry.targetPilot.id.slice(-6).toUpperCase()}</td>
                  <td className="px-3 py-2">
                    <Link href={`/pilot/${entry.targetPilot.userId}`} className="text-accent hover:text-accent font-semibold">
                      {entry.targetPilot.callsign}
                    </Link>
                    <span className="ml-2 text-ink-muted">Lv {entry.targetPilot.level}</span>
                    <span className="ml-1 text-ink-muted">{entry.targetPilot.gender === "male" ? "♂" : entry.targetPilot.gender === "female" ? "♀" : ""}</span>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      onClick={() => handleToggleComms(entry.id, entry.blockComms)}
                      className={`text-[10px] px-2 py-0.5 rounded-chip border transition ${
                        entry.blockComms
                          ? "border-danger/40 bg-danger/10 text-danger"
                          : "border-edge-strong bg-surface-sunken/30 text-ink-faint hover:text-ink-muted"
                      }`}
                    >
                      {entry.blockComms ? "Blocked" : "Open"}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <Link
                      href={`/battle/scanner?level=${entry.targetPilot.level}`}
                      className="text-accent hover:text-accent text-[10px]"
                    >
                      Scan
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    {editingNotes === entry.id ? (
                      <div className="flex items-center gap-1">
                        <input aria-label="Notes"
                          type="text"
                          value={notesValue}
                          onChange={(e) => setNotesValue(e.target.value)}
                          maxLength={200}
                          className="flex-1 rounded-chip border border-edge-strong bg-surface-sunken/60 px-2 py-0.5 text-base sm:text-[10px] text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 focus:border-accent/40"
                          onKeyDown={(e) => { if (e.key === "Enter") handleSaveNotes(entry.id); if (e.key === "Escape") setEditingNotes(null); }}
                        />
                        <button onClick={() => handleSaveNotes(entry.id)} className="text-success text-[10px]">✓</button>
                        <button onClick={() => setEditingNotes(null)} className="text-danger text-[10px]">✗</button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setEditingNotes(entry.id); setNotesValue(entry.notes); }}
                        className="text-ink-faint hover:text-ink-muted text-[10px] text-left"
                      >
                        {entry.notes || "Add note..."}
                      </button>
                    )}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      onClick={() => handleRemove(entry.id)}
                      className="text-danger hover:text-danger text-[10px] font-semibold"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="text-center">
        <Link href="/battle" className="text-[11px] text-accent hover:text-accent">[← Back]</Link>
      </div>
    </div>
  );
}
