import Link from "next/link";
import type { BattleLog, Mission } from "@prisma/client";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { SMALL_LINK } from "./house-ui";

export function ContractsPanel({ missions }: { missions: Mission[] }) {
  return (
    <Panel>
      <SectionHeader level={3} title="Active Contracts" className="mb-2" />
      {missions.length === 0 ? (
        <p className="text-[12px] text-ink-muted">No active contracts.</p>
      ) : (
        missions.map((m) => (
          <div key={m.id} className="mb-3 last:mb-0">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className={m.completed ? "text-success" : "text-ink"}>
                {m.completed ? "✓ " : ""}
                {m.title}
              </span>
              <span className="font-mono tabular-nums text-ink-faint">
                {m.currentCount}/{m.targetCount}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken ring-1 ring-inset ring-edge">
              <div
                className={`h-1.5 rounded-full ${
                  m.completed ? "bg-success" : "bg-accent"
                } motion-safe:transition-all`}
                style={{
                  width: `${Math.min(100, (m.currentCount / m.targetCount) * 100)}%`,
                }}
              />
            </div>
            {!m.completed && (
              <p className="mt-1 text-[11px] text-ink-muted">
                {m.description} · +{m.rewardXp} XP, +{m.rewardCredits} Cr
              </p>
            )}
          </div>
        ))
      )}
    </Panel>
  );
}

export function RecentBattlesPanel({ battleLogs }: { battleLogs: BattleLog[] }) {
  if (battleLogs.length === 0) return null;
  return (
    <Panel>
      <SectionHeader
        level={3}
        title="Recent Battles"
        className="mb-2 items-center"
        action={
          <Link href="/battle" className={SMALL_LINK}>
            → Fight
          </Link>
        }
      />
      <ul className="space-y-1.5">
        {battleLogs.map((log) => (
          <li
            key={log.id}
            className="flex items-center justify-between gap-2 rounded-control border border-edge bg-surface-sunken/60 px-2.5 py-2"
          >
            <div className="min-w-0">
              <span
                className={`mr-2 rounded-chip px-1.5 py-0.5 text-[11px] font-bold uppercase ${
                  log.result === "win" ? "bg-success/10 text-success" : "bg-danger/10 text-danger"
                }`}
              >
                {log.result}
              </span>
              <span className="text-[12px] text-ink">vs {log.opponentName}</span>
            </div>
            <div className="shrink-0 text-right font-mono text-[11px] text-ink-faint">
              +{log.xpGained} XP · {log.roundsCount}r
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
