"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PilotHoverCard } from "@/components/game/pilot-hover-card";
import { Panel } from "@/components/ui/panel";

type Scope = "season" | "alltime";
type SeasonCategory = "pvp" | "xp" | "wealth";
type AllTimeCategory = "overall" | "pvp" | "wealth" | "xp";
type Category = SeasonCategory | AllTimeCategory;

interface BaseEntry {
  rank: number;
  callsign: string;
  userId: string;
  level: number;
  characterSlug: string;
  isYou: boolean;
}

interface AllTimeEntry extends BaseEntry {
  xp: number;
  credits: number;
  kills: number;
  sector: string;
}

interface SeasonEntry extends BaseEntry {
  pvpWins: number;
  pvpLosses: number;
  xpEarned: number;
  creditsEarned: number;
}

interface SeasonRef {
  id: string;
  label: string;
}

type BoardResponse =
  | { scope: "alltime"; category: AllTimeCategory; leaderboard: AllTimeEntry[] }
  | {
      scope: "season";
      category: SeasonCategory;
      season: SeasonRef;
      leaderboard: SeasonEntry[];
      hallOfFame: { season: SeasonRef; podium: SeasonEntry[] };
    };

interface CategoryTab {
  key: Category;
  label: string;
  activeColor: string;
}

const ACCENT_TAB = "bg-accent/15 text-accent ring-1 ring-inset ring-accent/40";
const DANGER_TAB = "bg-danger/15 text-danger ring-1 ring-inset ring-danger/40";
const WARNING_TAB = "bg-warning/15 text-warning ring-1 ring-inset ring-warning/40";
const SUCCESS_TAB = "bg-success/15 text-success ring-1 ring-inset ring-success/40";

const SEASON_TABS: CategoryTab[] = [
  { key: "pvp", label: "PvP Wins", activeColor: DANGER_TAB },
  { key: "xp", label: "XP Earned", activeColor: SUCCESS_TAB },
  { key: "wealth", label: "Credits Earned", activeColor: WARNING_TAB },
];

const ALL_TIME_TABS: CategoryTab[] = [
  { key: "overall", label: "Overall", activeColor: ACCENT_TAB },
  { key: "pvp", label: "Kills", activeColor: DANGER_TAB },
  { key: "wealth", label: "Wealth", activeColor: WARNING_TAB },
  { key: "xp", label: "Experience", activeColor: SUCCESS_TAB },
];

const DEFAULT_CATEGORY: Record<Scope, Category> = { season: "pvp", alltime: "overall" };

// Value colour per column: the column the current board ranks by is toned, the rest stay muted.
const COLUMN_TONE: Record<string, string> = {
  level: "text-accent",
  xp: "text-success",
  credits: "text-warning",
  kills: "text-danger",
  pvpWins: "text-danger",
  xpEarned: "text-success",
  creditsEarned: "text-warning",
};

const HIGHLIGHT: Record<Scope, Partial<Record<Category, string>>> = {
  alltime: { overall: "level", pvp: "kills", wealth: "credits", xp: "xp" },
  season: { pvp: "pvpWins", xp: "xpEarned", wealth: "creditsEarned" },
};

function columnClass(column: string, highlighted: string | undefined): string {
  return column === highlighted ? `${COLUMN_TONE[column]} font-semibold` : "text-ink-muted";
}

const fmt = (n: number) => n.toLocaleString("en-US");

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return <span className="text-warning font-bold">⚑ 1</span>;
  if (rank === 2) return <span className="text-ink font-bold">2</span>;
  if (rank === 3) return <span className="text-warning/75 font-bold">3</span>;
  return <span className="text-ink-faint">{rank}</span>;
}

function PilotName({ entry }: { entry: BaseEntry }) {
  return (
    <>
      <PilotHoverCard
        userId={entry.userId}
        className={entry.isYou ? "inline-flex min-h-[44px] items-center text-accent font-semibold underline decoration-accent/40 underline-offset-2 hover:decoration-accent cursor-pointer" : "inline-flex min-h-[44px] items-center text-ink underline decoration-edge-strong underline-offset-2 hover:text-accent hover:decoration-accent/60 cursor-pointer"}
      >
        {entry.callsign}
      </PilotHoverCard>
      {entry.isYou && (
        <span className="ml-1.5 rounded-chip border border-accent/40 bg-accent/10 px-1 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-accent">
          You
        </span>
      )}
    </>
  );
}

function rowClass(isYou: boolean): string {
  return `border-b border-edge/60 transition-colors ${isYou ? "bg-accent/10" : "hover:bg-surface-raised/60"}`;
}

function headClass(compact: boolean): string {
  return `border-b border-edge uppercase text-ink-faint ${compact ? "text-[11px] tracking-[0.08em]" : "text-[11px] tracking-[0.2em]"}`;
}

function AllTimeTable({ entries, compact, hl }: { entries: AllTimeEntry[]; compact: boolean; hl?: string }) {
  return (
    <table className={compact ? "w-full text-xs" : "w-full text-sm"}>
      <thead>
        <tr className={headClass(compact)}>
          <th className="pb-2 pr-3 text-left">#</th>
          <th className="pb-2 pr-3 text-left">Callsign</th>
          <th className="pb-2 pr-3 text-right">Lvl</th>
          <th className="pb-2 pr-3 text-right">XP</th>
          <th className="pb-2 pr-3 text-right">Credits</th>
          {!compact && <th className="pb-2 pr-3 text-right">Kills</th>}
          {!compact && <th className="pb-2 text-left hidden md:table-cell">Sector</th>}
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.rank} className={rowClass(entry.isYou)}>
            <td className="py-0.5 pr-3 tabular-nums"><RankBadge rank={entry.rank} /></td>
            <td className="py-0.5 pr-3"><PilotName entry={entry} /></td>
            <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("level", hl)}`}>{entry.level}</td>
            <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("xp", hl)}`}>{fmt(entry.xp)}</td>
            <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("credits", hl)}`}>{fmt(entry.credits)}</td>
            {!compact && <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("kills", hl)}`}>{entry.kills}</td>}
            {!compact && <td className="py-0.5 text-ink-muted hidden md:table-cell">{entry.sector}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SeasonTable({ entries, compact, hl }: { entries: SeasonEntry[]; compact: boolean; hl?: string }) {
  return (
    <table className={compact ? "w-full text-xs" : "w-full text-sm"}>
      <thead>
        <tr className={headClass(compact)}>
          <th className="pb-2 pr-3 text-left">#</th>
          <th className="pb-2 pr-3 text-left">Callsign</th>
          {!compact && <th className="pb-2 pr-3 text-right">Lvl</th>}
          <th className="pb-2 pr-3 text-right">W-L</th>
          <th className="pb-2 pr-3 text-right">XP</th>
          <th className="pb-2 pr-3 text-right">Credits</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.rank} className={rowClass(entry.isYou)}>
            <td className="py-0.5 pr-3 tabular-nums"><RankBadge rank={entry.rank} /></td>
            <td className="py-0.5 pr-3"><PilotName entry={entry} /></td>
            {!compact && <td className="py-0.5 pr-3 text-right tabular-nums text-ink-muted">{entry.level}</td>}
            <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("pvpWins", hl)}`}>
              {entry.pvpWins}-{entry.pvpLosses}
            </td>
            <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("xpEarned", hl)}`}>{fmt(entry.xpEarned)}</td>
            <td className={`py-0.5 pr-3 text-right tabular-nums ${columnClass("creditsEarned", hl)}`}>{fmt(entry.creditsEarned)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const PODIUM_TONE = ["text-warning", "text-ink", "text-warning/75"] as const;

function HallOfFame({ season, podium, category }: { season: SeasonRef; podium: SeasonEntry[]; category: SeasonCategory }) {
  const statFor = (entry: SeasonEntry) =>
    category === "pvp"
      ? `${entry.pvpWins} wins`
      : category === "xp"
        ? `${fmt(entry.xpEarned)} XP`
        : `${fmt(entry.creditsEarned)} cr`;

  return (
    <section aria-labelledby="hall-of-fame-heading" className="mb-4 rounded-control border border-warning/30 bg-warning/5 p-3">
      <h3 id="hall-of-fame-heading" className="text-[11px] font-semibold uppercase tracking-[0.2em] text-warning">
        Hall of Fame · {season.label}
      </h3>
      {podium.length === 0 ? (
        <p className="mt-1 text-xs text-ink-muted">No one placed on this board last season.</p>
      ) : (
        <ol className="mt-2 grid gap-2 sm:grid-cols-3">
          {podium.map((entry, i) => (
            <li key={entry.rank} className="flex items-baseline gap-2 text-sm">
              <span className={`font-display text-lg ${PODIUM_TONE[i] ?? "text-ink"}`}>{entry.rank}</span>
              <span className="min-w-0 truncate"><PilotName entry={entry} /></span>
              <span className="ml-auto shrink-0 tabular-nums text-xs text-ink-muted">{statFor(entry)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

interface LeaderboardProps {
  compact?: boolean;
}

export function Leaderboard({ compact = false }: LeaderboardProps) {
  const [scope, setScope] = useState<Scope>("season");
  const [category, setCategory] = useState<Category>(DEFAULT_CATEGORY.season);
  const [board, setBoard] = useState<BoardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/game/leaderboard?scope=${scope}&category=${category}`)
      .then((res) => (res.ok ? (res.json() as Promise<BoardResponse>) : Promise.reject(new Error(String(res.status)))))
      .then((d) => { if (!cancelled) { setBoard(d); setFailed(false); } })
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [scope, category]);

  function switchScope(next: Scope) {
    if (next === scope) return;
    setLoading(true);
    setScope(next);
    setCategory(DEFAULT_CATEGORY[next]);
  }

  function switchCategory(next: Category) {
    if (next === category) return;
    setLoading(true);
    setCategory(next);
  }

  const tabs = scope === "season" ? SEASON_TABS : ALL_TIME_TABS;
  const hl = HIGHLIGHT[scope][category];
  const title = board?.scope === "season" ? `Season · ${board.season.label}` : "All-time";
  const entries = board?.leaderboard ?? [];

  return (
    <Panel as="section" padding={compact ? "sm" : "lg"}>
      <div className={`flex items-end justify-between gap-2 ${compact ? "mb-2" : "mb-4"}`}>
        <div>
          <p className={`font-semibold uppercase text-accent ${compact ? "text-[11px] tracking-[0.14em]" : "text-xs tracking-[0.3em]"}`}>
            {title}
          </p>
          <h2 className={`font-display uppercase text-ink ${compact ? "mt-0.5 text-lg" : "mt-1 text-2xl"}`}>
            Commander Board
          </h2>
        </div>
        {compact && (
          <Link
            href="/leaderboard"
            className="inline-flex min-h-[44px] items-center text-[11px] font-semibold uppercase tracking-[0.12em] text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent"
          >
            All boards
          </Link>
        )}
      </div>

      {!compact && (
        <div className="mb-3 flex gap-1" role="group" aria-label="Leaderboard period">
          {(["season", "alltime"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={scope === s}
              onClick={() => switchScope(s)}
              className={`min-h-[44px] rounded-control border px-4 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                scope === s ? "border-accent/60 bg-accent/15 text-accent" : "border-edge text-ink-muted hover:bg-surface-raised hover:text-ink"
              }`}
            >
              {s === "season" ? "This season" : "All-time"}
            </button>
          ))}
        </div>
      )}

      {!compact && (
        <div className="mb-4 flex flex-wrap gap-1 rounded-control border border-edge bg-surface-sunken p-1" role="group" aria-label="Leaderboard category">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={category === tab.key}
              onClick={() => switchCategory(tab.key)}
              className={`min-h-[44px] rounded-control px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                category === tab.key ? tab.activeColor : "text-ink-muted hover:bg-surface-raised hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {!compact && board?.scope === "season" && (
        <HallOfFame season={board.hallOfFame.season} podium={board.hallOfFame.podium} category={board.category} />
      )}

      {loading ? (
        <p className="py-4 text-center text-sm text-ink-muted">Loading rankings...</p>
      ) : failed ? (
        <p className="py-4 text-center text-sm text-ink-muted">Rankings are unavailable right now. Try again shortly.</p>
      ) : entries.length === 0 ? (
        <p className="py-4 text-center text-sm text-ink-muted">
          {board?.scope === "season" ? "No one has scored on this board yet this season." : "No pilots registered yet."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          {board?.scope === "season" ? (
            <SeasonTable entries={board.leaderboard} compact={compact} hl={hl} />
          ) : (
            <AllTimeTable entries={board?.leaderboard ?? []} compact={compact} hl={hl} />
          )}
        </div>
      )}

      {!compact && scope === "season" && (
        <p className="mt-3 text-[11px] text-ink-faint">
          Seasons run for a calendar month and reset at midnight Hong Kong time on the 1st. PvP Wins count real
          pilot-vs-pilot fights only. Credits Earned counts rewards from play, not transfers, banking or the casino.
        </p>
      )}
    </Panel>
  );
}
