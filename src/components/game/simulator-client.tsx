"use client";

import { useState } from "react";
import Link from "next/link";
import { SIMULATOR_BALANCE } from "@/lib/balance";
import { levelGambleMinXp } from "@/lib/constants";

interface Props {
  initial: {
    trainsRemaining: number;
    maxTrains: number;
    creditReward: number;
    xpReward: number;
    levelChance: number;
    level: number;
    xp: number;
    credits: number;
  };
}

export function SimulatorClient({ initial }: Props) {
  const [trainsRemaining, setTrainsRemaining] = useState(initial.trainsRemaining);
  const [level, setLevel] = useState(initial.level);
  const [xp, setXp] = useState(initial.xp);
  const [credits, setCredits] = useState(initial.credits);
  const [creditReward, setCreditReward] = useState(initial.creditReward);
  const [xpReward, setXpReward] = useState(initial.xpReward);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageType, setMessageType] = useState<"success" | "fail" | "info">("info");

  async function train(type: "credits" | "xp" | "level") {
    if (loading || trainsRemaining <= 0) return;
    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/game/battle/simulator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessage(data.error ?? "Training failed.");
        setMessageType("fail");
        return;
      }

      setMessage(data.message);
      setTrainsRemaining(data.trainsRemaining);
      setLevel(data.level);
      setXp(data.xp);
      setCredits(data.credits);
      setCreditReward(Math.floor(data.level * SIMULATOR_BALANCE.CREDIT_MULTIPLIER));
      setXpReward(Math.floor(data.level * SIMULATOR_BALANCE.XP_MULTIPLIER));

      if (type === "level" && data.leveledUp) {
        setMessageType("success");
      } else if (type === "level") {
        setMessageType("fail");
      } else {
        setMessageType("success");
      }
    } catch {
      setMessage("Connection error.");
      setMessageType("fail");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      {/* Lore */}
      <div className="ui-panel p-4">
        <p className="text-[12px] text-ink-muted leading-relaxed">
          Throughout Bureau 21&apos;s history there have been squads of legend — squads that breached
          orbital fortifications, seized derelict stations, and turned the tide of entire sector
          conflicts. Not every pilot begins as a hero. In the Combat Simulator, recruits drill against
          holographic adversaries, testing tactics and hardening reflexes. It is the one place on Sol
          Prime where failure costs nothing but pride, and where repetition forges the instincts needed
          to survive real engagements. Practice here, and you&apos;ll be ready when the stakes are real.
        </p>
      </div>

      {/* Status */}
      <div className="ui-tile p-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-ink-faint">Training Sessions Remaining</span>
          <span className="text-accent font-bold">{trainsRemaining} / {initial.maxTrains}</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px]">
          <span className="text-ink-faint">Current Level</span>
          <span className="text-accent">{level}</span>
        </div>
      </div>

      {/* Training result message */}
      {message && (
        <div className={`rounded-control border p-3 text-[11px] ${
          messageType === "success"
            ? "border-success/40 bg-success/10 text-success"
            : messageType === "fail"
            ? "border-danger/40 bg-danger/10 text-danger"
            : "border-edge bg-surface-sunken/30 text-ink-muted"
        }`}>
          {message}
        </div>
      )}

      {/* ── Training Options ── */}
      <div className="ui-panel p-4">
        <h2 className="text-[14px] font-bold text-warning mb-1">Pick a training protocol</h2>
      </div>

      {/* Train for Credits */}
      <div className="ui-panel p-4">
        <h3 className="text-[13px] font-bold text-ink">
          Drill for {creditReward.toLocaleString("en-US")} Credits
        </h3>
        <p className="mt-1 text-[11px] text-ink-muted leading-relaxed">
          Run a simulated contract mission. Many a strong pilot has fallen by the wayside of a lesser
          opponent with greater resources. Anyone can be strong; it takes a true pilot to be wealthy.
        </p>
        <button
          onClick={() => train("credits")}
          disabled={loading || trainsRemaining <= 0}
          className="mt-2 rounded-chip border border-warning/40 bg-warning/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-warning transition hover:bg-warning/15 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? "Training..." : "Train for Credits"}
        </button>
      </div>

      {/* Train for XP */}
      <div className="ui-panel p-4">
        <h3 className="text-[13px] font-bold text-ink">
          Drill for {xpReward} XP
        </h3>
        <p className="mt-1 text-[11px] text-ink-muted leading-relaxed">
          Focus on technique refinement. You know that might makes right, and the more might the more
          right you are. Improving your experience rating is the obvious choice.
        </p>
        <button
          onClick={() => train("xp")}
          disabled={loading || trainsRemaining <= 0}
          className="mt-2 rounded-chip border border-accent/40 bg-accent/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-accent transition hover:bg-accent/15 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? "Training..." : "Train for XP"}
        </button>
      </div>

      {/* Train for 1 Level */}
      <div className="rounded-control border border-danger/40 bg-surface-sunken p-4">
        <h3 className="text-[13px] font-bold text-ink">
          Gambit — Train for 1 Level
        </h3>
        <p className="mt-1 text-[11px] text-ink-muted leading-relaxed">
          Throwing caution to the void, there are those who know what they want and are willing to get it no matter
          what the cost. 1:{initial.levelChance} chance of gaining a level and losing any XP you currently have.
          Needs at least {levelGambleMinXp(level)} XP banked.
        </p>
        <button
          onClick={() => train("level")}
          disabled={loading || trainsRemaining <= 0 || xp < levelGambleMinXp(level)}
          className="mt-2 rounded-chip border border-danger/40 bg-danger/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-danger transition hover:bg-danger/15 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? "Training..." : "Train for Level"}
        </button>
      </div>

      <div className="text-center">
        <Link href="/battle" className="text-[11px] text-accent hover:text-accent">[← Back]</Link>
      </div>
    </div>
  );
}
