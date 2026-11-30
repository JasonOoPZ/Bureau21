"use client";

import { useState } from "react";

interface Props { credits: number; }

interface Intel {
  callsign: string; level: number; characterSlug: string;
  strength: number; speed: number; endurance: number;
  confidence: number; panic: number; atkSplit: number;
  kills: number; bounty: number; lifeForce: number;
  sector: string; totalBattles: number;
  equipment: { name: string; type: string; tier: number }[];
  syndicate: { name: string; tag: string } | null;
}

export function InfoBrokerClient({ credits: initCredits }: Props) {
  const [credits, setCredits] = useState(initCredits);
  const [callsign, setCallsign] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intel, setIntel] = useState<Intel | null>(null);

  const lookup = async () => {
    if (!callsign.trim()) return;
    setLoading(true);
    setError(null);
    setIntel(null);
    try {
      const res = await fetch("/api/game/info-broker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetCallsign: callsign.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setIntel(data.intel);
      setCredits(data.credits);
    } catch { setError("Network error."); }
    finally { setLoading(false); }
  };

  const tierLabel: Record<number, string> = { 1: "Common", 2: "Rare", 3: "Legendary" };

  return (
    <div className="space-y-3">
      <div className="ui-panel p-4">
        <p className="text-[12px] text-ink-muted">
          The Info Broker knows everything about everyone. For 150 credits, you get a complete dossier
          on any pilot — stats, equipment, syndicate affiliation, and more.
        </p>
        <p className="mt-2 text-[11px] text-ink-muted">
          Credits: <span className="font-bold text-warning">{credits.toLocaleString("en-US")}</span>
        </p>
      </div>

      <div className="flex gap-2">
        <input aria-label="Pilot callsign"
          type="text"
          placeholder="Enter pilot callsign..."
          value={callsign}
          onChange={(e) => setCallsign(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && lookup()}
          className="flex-1 rounded-chip border border-edge-strong bg-surface-sunken px-3 py-2 text-base sm:text-[12px] text-ink placeholder:text-ink-faint focus:border-accent/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
        />
        <button
          onClick={lookup}
          disabled={loading || credits < 150 || !callsign.trim()}
          className="rounded-chip border border-accent/40 bg-accent/10 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-accent transition hover:bg-accent/15 disabled:opacity-50"
        >
          {loading ? "..." : "Buy Intel (150 CR)"}
        </button>
      </div>

      {error && (
        <div className="rounded-control border border-danger/40 bg-danger/10 px-4 py-2 text-[11px] text-danger">
          {error}
        </div>
      )}

      {intel && (
        <div className="ui-panel p-4">
          <p className="text-[13px] font-bold text-accent">{intel.callsign} — Level {intel.level}</p>
          <p className="text-[10px] text-ink-faint">Sector: {intel.sector} {intel.syndicate ? `· [${intel.syndicate.tag}] ${intel.syndicate.name}` : ""}</p>

          <div className="mt-3 grid grid-cols-2 gap-x-8 gap-y-1 text-[11px] sm:grid-cols-3">
            <div><span className="text-ink-faint">Strength: </span><span className="text-ink">{intel.strength}</span></div>
            <div><span className="text-ink-faint">Speed: </span><span className="text-ink">{intel.speed}</span></div>
            <div><span className="text-ink-faint">Endurance: </span><span className="text-ink">{intel.endurance}</span></div>
            <div><span className="text-ink-faint">Confidence: </span><span className="text-ink">{intel.confidence}</span></div>
            <div><span className="text-ink-faint">Panic: </span><span className="text-ink">{intel.panic}</span></div>
            <div><span className="text-ink-faint">ATK/DEF: </span><span className="text-ink">{intel.atkSplit}/{100 - intel.atkSplit}</span></div>
            <div><span className="text-ink-faint">Life Force: </span><span className="text-ink">{intel.lifeForce}</span></div>
            <div><span className="text-ink-faint">Kills: </span><span className="text-ink">{intel.kills}</span></div>
            <div><span className="text-ink-faint">Bounty: </span><span className="text-ink">{intel.bounty}</span></div>
            <div><span className="text-ink-faint">Total Battles: </span><span className="text-ink">{intel.totalBattles}</span></div>
          </div>

          {intel.equipment.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] uppercase tracking-wider text-ink-faint">Equipped Gear</p>
              <div className="mt-1 space-y-0.5">
                {intel.equipment.map((eq, i) => (
                  <p key={i} className="text-[11px] text-ink-muted">
                    {eq.name} <span className="text-[10px] text-ink-faint">({tierLabel[eq.tier]} {eq.type})</span>
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
