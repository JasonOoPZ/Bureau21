"use client";

import { useRef, useState } from "react";

interface BotTemplate {
  name: string;
  slug: string;
  description: string;
  diffMult: number;
  levelReq: number;
  xpReward: number;
  creditReward: number;
}

interface BattleOutcome {
  winner: "player" | "bot";
  xpGained: number;
  creditsGained: number;
  totalRounds: number;
  logText: string;
  playerLfAfter: number;
}

interface BattleResult {
  outcome: BattleOutcome;
  state: { lifeForce: number; credits: number; xp: number; level: number };
}

const BOTS: BotTemplate[] = [
  {
    name: "Voidborn Sentinel",
    slug: "voidborn-sentinel",
    description: "An ancient automated guardian from a derelict deep-space platform.",
    diffMult: 3.2,
    levelReq: 15,
    xpReward: 420,
    creditReward: 350,
  },
  {
    name: "Apex Marauder",
    slug: "apex-marauder",
    description: "An elite outer-ring raider with hardened exo-armor and plasma cannons.",
    diffMult: 4.0,
    levelReq: 18,
    xpReward: 580,
    creditReward: 480,
  },
  {
    name: "Void Titan",
    slug: "void-titan",
    description: "A legendary war machine rumored to have survived three sector wars.",
    diffMult: 5.0,
    levelReq: 22,
    xpReward: 800,
    creditReward: 650,
  },
];

const DIFF_LABEL = (m: number) =>
  m >= 5 ? { label: "LEGENDARY", cls: "bg-warning/25 text-warning border-warning/40" }
  : m >= 4 ? { label: "EXTREME", cls: "bg-danger/25 text-danger border-danger/40" }
  : { label: "HARD", cls: "bg-orange-500/25 text-orange-300 border-orange-500/40" };

interface Props {
  pilotLevel: number;
  pilotLf: number;
  pilotCredits: number;
  hasGodCard?: boolean;
}

export function OuterRingClient({ pilotLevel, pilotLf, pilotCredits, hasGodCard }: Props) {
  const [selectedBot, setSelectedBot] = useState<string | null>(null);
  const [fighting, setFighting] = useState(false);
  const [result, setResult] = useState<BattleResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lf, setLf] = useState(pilotLf);
  const [credits, setCredits] = useState(pilotCredits);
  const [level, setLevel] = useState(pilotLevel);
  const [log, setLog] = useState<{ id: number; text: string }[]>([]);
  const nextLogId = useRef(0);

  const UNLOCK_LEVEL = 15;

  const fight = async () => {
    if (!selectedBot || fighting) return;
    setError(null);
    setResult(null);
    setFighting(true);
    try {
      const res = await fetch("/api/game/battle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ botSlug: selectedBot }),
      });
      const data: BattleResult = await res.json();
      if (!res.ok) throw new Error((data as unknown as { error: string }).error);
      setResult(data);
      setLf(data.state.lifeForce);
      setCredits(data.state.credits);
      setLevel(data.state.level);
      const logId = nextLogId.current++;
      setLog((prev) => [
        { id: logId, text: `${data.outcome.winner === "player" ? "✓" : "✗"} vs ${BOTS.find((b) => b.slug === selectedBot)?.name} — ${data.outcome.winner === "player" ? `+${data.outcome.creditsGained} cr / +${data.outcome.xpGained} XP` : "defeat"}` },
        ...prev,
      ].slice(0, 8));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Battle failed.");
    } finally {
      setFighting(false);
    }
  };

  if (!hasGodCard && level < UNLOCK_LEVEL) {
    return (
      <div className="space-y-4">
        <div className="ui-tile p-8 text-center">
          <div className="mb-3 text-5xl">🔒</div>
          <h3 className="mb-2 font-[family-name:var(--font-orbitron)] text-xl font-bold text-ink-muted">
            District Sealed
          </h3>
          <p className="text-sm text-ink-muted">
            The Outer Ring is accessible at Level {UNLOCK_LEVEL}. You are Level {level}.
          </p>
          <div className="mt-4 h-2 w-64 mx-auto overflow-hidden rounded-full bg-edge">
            <div
              className="h-full rounded-full bg-red-600"
              style={{ width: `${Math.min(100, (level / UNLOCK_LEVEL) * 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-ink-faint">{level} / {UNLOCK_LEVEL} levels</p>
        </div>
        <div className="rounded-panel border border-danger/40 bg-danger/15 p-4">
          <h3 className="mb-2 text-sm font-semibold text-danger">What Awaits</h3>
          <ul className="space-y-1 text-xs text-ink-muted">
            {BOTS.map((b) => (
              <li key={b.slug} className="flex justify-between">
                <span>{b.name} <span className="text-ink-muted">(Lv {b.levelReq}+)</span></span>
                <span className="text-warning">+{b.creditReward} cr / +{b.xpReward} XP</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pilot status */}
      <div className="grid grid-cols-3 gap-3">
        <div className="ui-panel p-4 text-center">
          <div className="text-xl font-bold text-warning">{credits.toLocaleString("en-US")}</div>
          <div className="text-xs text-ink-faint mt-1">Credits</div>
        </div>
        <div className="rounded-panel border border-danger/40 bg-danger/15 p-4 text-center">
          <div className="text-xl font-bold text-danger">{lf}</div>
          <div className="text-xs text-ink-faint mt-1">Life Force</div>
        </div>
        <div className="ui-panel p-4 text-center">
          <div className="text-xl font-bold text-accent">{level}</div>
          <div className="text-xs text-ink-faint mt-1">Level</div>
        </div>
      </div>

      {/* Warning */}
      <div className="rounded-panel border border-danger/40 bg-danger/15 p-4">
        <div className="flex gap-3 items-start">
          <span className="text-2xl shrink-0">⚠️</span>
          <div>
            <p className="text-sm font-semibold text-danger">Extreme Danger Zone</p>
            <p className="text-xs text-ink-muted mt-1">
              Outer Ring enemies are significantly stronger than anything inside the station. One loss can drain your Life Force to critical levels. Ensure your equipment is equipped and your Life Force is above 50%.
            </p>
          </div>
        </div>
      </div>

      {/* Target selection */}
      <div className="rounded-panel border border-danger/40 bg-surface-sunken p-6">
        <h2 className="mb-1 font-[family-name:var(--font-orbitron)] text-base font-bold text-danger">
          Outer Ring Targets
        </h2>
        <p className="mb-5 text-xs text-ink-faint">Select a target and engage. No withdrawal once committed.</p>

        <div className="space-y-3">
          {BOTS.map((bot) => {
            const diff = DIFF_LABEL(bot.diffMult);
            const unlocked = hasGodCard || level >= bot.levelReq;
            return (
              <button
                key={bot.slug}
                onClick={() => unlocked && setSelectedBot(bot.slug)}
                disabled={!unlocked}
                className={`w-full rounded-panel border p-4 text-left transition-all ${
                  !unlocked
                    ? "border-edge bg-edge/20 opacity-40 cursor-not-allowed"
                    : selectedBot === bot.slug
                    ? "border-danger/60 bg-danger/15"
                    : "border-edge-strong bg-surface hover:border-danger/40"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-sm font-semibold text-ink">{bot.name}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-xs font-bold ${diff.cls}`}>
                        {diff.label}
                      </span>
                      {!unlocked && (
                        <span className="rounded-full bg-edge px-2 py-0.5 text-xs text-ink-muted">
                          Lv {bot.levelReq}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted">{bot.description}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-warning">+{bot.creditReward} cr</div>
                    <div className="text-xs text-violet-400">+{bot.xpReward} XP</div>
                    <div className="text-xs text-ink-faint mt-0.5">×{bot.diffMult} diff</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Engage */}
      <div className="ui-panel p-5">
        <button
          onClick={fight}
          disabled={fighting || !selectedBot || lf <= 0}
          className="w-full rounded-control bg-red-700 py-3 text-sm font-bold text-white hover:bg-red-600 disabled:opacity-60 transition-colors"
        >
          {fighting ? "Engaging…" : lf <= 0 ? "No Life Force — recover first" : "Engage Target"}
        </button>
        {lf < 20 && lf > 0 && (
          <p className="mt-2 text-center text-xs text-danger">
            Warning: Low Life Force. Visit Hydroponics Bay to recover before fighting.
          </p>
        )}
      </div>

      {/* Battle result */}
      {result && (
        <div className={`rounded-panel border p-5 ${result.outcome.winner === "player" ? "border-success/40 bg-success/15" : "border-danger/40 bg-danger/15"}`}>
          <div className={`mb-2 font-[family-name:var(--font-orbitron)] text-lg font-black ${result.outcome.winner === "player" ? "text-success" : "text-danger"}`}>
            {result.outcome.winner === "player" ? "VICTORY" : "DEFEAT"}
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm mb-3">
            <div className="space-y-1">
              <div className="text-xs text-ink-faint">XP Gained</div>
              <div className="font-bold text-violet-300">+{result.outcome.xpGained}</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-ink-faint">Credits Gained</div>
              <div className="font-bold text-warning">+{result.outcome.creditsGained}</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-ink-faint">Rounds</div>
              <div className="font-bold text-ink">{result.outcome.totalRounds}</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-ink-faint">Life Force After</div>
              <div className={`font-bold ${result.outcome.playerLfAfter < 10 ? "text-danger" : "text-danger"}`}>
                {result.outcome.playerLfAfter}
              </div>
            </div>
          </div>
          <details className="text-xs text-ink-faint">
            <summary className="cursor-pointer hover:text-ink-muted transition-colors">Show battle log</summary>
            <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-ink-muted leading-relaxed border border-edge rounded-control p-3 bg-surface-sunken/60">
              {result.outcome.logText}
            </pre>
          </details>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-panel border border-danger/40 bg-danger/15 p-3 text-sm text-danger">{error}</div>
      )}

      {/* History */}
      {log.length > 0 && (
        <div className="ui-panel p-4">
          <h3 className="mb-3 text-sm font-semibold text-ink-muted">Recent Engagements</h3>
          <div className="space-y-1">
            {log.map((entry) => (
              <div key={entry.id} className="text-xs text-ink-faint font-mono">{entry.text}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
