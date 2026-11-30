import Link from "next/link";
import { firstSessionSteps } from "@/lib/first-session";
import { prisma } from "@/lib/prisma";

interface FirstSessionCardProps {
  pilot: {
    id: string;
    level: number;
    unspentPoints: number;
    lastOutpostClaim: Date | null;
    lastGymAt: Date | null;
    lastSimTrainAt: Date | null;
  };
}

/**
 * New-pilot checklist for the lobby. Everything is derived from existing
 * rows; the card disappears once every step is done.
 */
export async function FirstSessionCard({ pilot }: FirstSessionCardProps) {
  const [gymLogCount, completedMissionCount, battleLogCount] = await Promise.all([
    prisma.gymLog.count({ where: { pilotId: pilot.id } }),
    prisma.mission.count({ where: { pilotId: pilot.id, completed: true } }),
    prisma.battleLog.count({ where: { pilotId: pilot.id } }),
  ]);

  const steps = firstSessionSteps({ ...pilot, gymLogCount, completedMissionCount, battleLogCount });
  const doneCount = steps.filter((step) => step.done).length;
  if (doneCount === steps.length) return null;

  return (
    <section
      aria-labelledby="first-session-heading"
      className="rounded-control border border-warning/40 bg-gradient-to-br from-warning/10 to-surface-sunken p-3"
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 id="first-session-heading" className="text-xs font-semibold uppercase tracking-[0.18em] text-warning">
          Enrollment Checklist
        </h2>
        <span className="font-mono text-[11px] text-ink-muted">
          {doneCount}/{steps.length}
        </span>
      </div>
      <ol className="space-y-1">
        {steps.map((step) => (
          <li key={step.id}>
            <Link
              href={step.href}
              className="flex items-start gap-2 rounded-chip px-2 py-1.5 transition hover:bg-warning/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-chip border text-[10px] ${
                  step.done ? "border-success/60 bg-success/20 text-success" : "border-edge-strong text-transparent"
                }`}
              >
                ✓
              </span>
              <span className="flex-1">
                <span className={`block text-sm ${step.done ? "text-ink-faint line-through" : "text-ink"}`}>
                  {step.label}
                  <span className="sr-only">{step.done ? " (done)" : " (to do)"}</span>
                </span>
                {!step.done && <span className="block text-[11px] text-ink-muted">{step.hint}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
