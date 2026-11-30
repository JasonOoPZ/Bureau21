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
      className="rounded-md border border-amber-700/50 bg-gradient-to-br from-amber-950/30 to-[#0b0f14] p-3"
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 id="first-session-heading" className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
          Enrollment Checklist
        </h2>
        <span className="font-mono text-[11px] text-slate-400">
          {doneCount}/{steps.length}
        </span>
      </div>
      <ol className="space-y-1">
        {steps.map((step) => (
          <li key={step.id}>
            <Link
              href={step.href}
              className="flex items-start gap-2 rounded px-2 py-1.5 transition hover:bg-amber-950/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border text-[10px] ${
                  step.done ? "border-emerald-500 bg-emerald-500/20 text-emerald-300" : "border-slate-600 text-transparent"
                }`}
              >
                ✓
              </span>
              <span className="flex-1">
                <span className={`block text-sm ${step.done ? "text-slate-500 line-through" : "text-slate-100"}`}>
                  {step.label}
                  <span className="sr-only">{step.done ? " (done)" : " (to do)"}</span>
                </span>
                {!step.done && <span className="block text-[11px] text-slate-400">{step.hint}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
