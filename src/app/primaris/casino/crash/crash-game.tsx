"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { crashMultiplierAt } from "@/lib/casino-crash";
import { BetControls, CreditsBar } from "@/components/game/casino/bet-controls";
import { createFixedTimestep } from "@/components/game/casino/fixed-timestep";
import { useCreditsBump } from "@/components/game/casino/use-credits-bump";

/* ── constants ─────────────────────────────────────────── */
const W = 400;
const H = 600;
// Physics constants are per fixed step (1/60 s), not per display frame.
const PHYSICS_STEP_MS = 1000 / 60;
// Catch-up cap: after a stall the run resumes instead of fast-forwarding.
const MAX_STEPS_PER_FRAME = 5;
const DEATH_EFFECT_STEPS = 30;
const PLAYER_X = 80;
const GRAVITY = 0.45;
const FLAP = -7;
const PLAYER_SIZE = 14;
const GAP_SIZE_START = 170;
const GAP_SIZE_MIN = 100;
const PIPE_WIDTH = 50;
const PIPE_SPEED_START = 2.5;
const PIPE_SPEED_MAX = 6;
const PIPE_SPACING = 220;
const CRASH_API = "/api/game/casino/crash";
/** Void-collapse check while flying. The server clock settles the run either way. */
const POLL_INTERVAL_MS = 2000;
const CASH_OUT_ATTEMPTS = 3;
const CASH_OUT_RETRY_DELAY_MS = 400;

type RunPhase = "idle" | "running" | "dead" | "cashed";

/** Monotonic clock for the run timer (only read from event handlers and animation frames). */
function monotonicNow(): number {
  return performance.now();
}

/* ── geometry helpers ──────────────────────────────────── */
type Pipe = { x: number; gapY: number; gapH: number; scored: boolean };

function createPipe(x: number, gapH: number): Pipe {
  const margin = 60;
  const gapY = margin + Math.random() * (H - gapH - margin * 2);
  return { x, gapY, gapH, scored: false };
}

/* ── draw helpers ──────────────────────────────────────── */
function drawGrid(ctx: CanvasRenderingContext2D, offset: number) {
  ctx.strokeStyle = "rgba(6,182,212,0.06)";
  ctx.lineWidth = 1;
  const spacing = 40;
  for (let x = -(offset % spacing); x < W; x += spacing) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += spacing) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

function drawStars(ctx: CanvasRenderingContext2D, stars: { x: number; y: number; r: number; a: number }[], offset: number) {
  for (const s of stars) {
    const sx = ((s.x - offset * 0.3) % (W + 20) + W + 20) % (W + 20);
    ctx.fillStyle = `rgba(255,255,255,${s.a})`;
    ctx.beginPath();
    ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, y: number, vy: number, trail: { x: number; y: number }[]) {
  const px = 80;
  const rotation = Math.min(Math.max(vy * 3, -30), 60);

  // Trail
  for (let i = 0; i < trail.length; i++) {
    const alpha = (i / trail.length) * 0.5;
    const size = (i / trail.length) * PLAYER_SIZE * 0.6;
    ctx.fillStyle = `rgba(6,182,212,${alpha})`;
    ctx.beginPath();
    ctx.arc(trail[i].x, trail[i].y, size / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glow
  const glow = ctx.createRadialGradient(px, y, 0, px, y, PLAYER_SIZE * 2.5);
  glow.addColorStop(0, "rgba(6,182,212,0.3)");
  glow.addColorStop(1, "rgba(6,182,212,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(px - PLAYER_SIZE * 3, y - PLAYER_SIZE * 3, PLAYER_SIZE * 6, PLAYER_SIZE * 6);

  // Player — diamond
  ctx.save();
  ctx.translate(px, y);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.fillStyle = "#06b6d4";
  ctx.strokeStyle = "#22d3ee";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -PLAYER_SIZE);
  ctx.lineTo(PLAYER_SIZE, 0);
  ctx.lineTo(0, PLAYER_SIZE);
  ctx.lineTo(-PLAYER_SIZE, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner highlight
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.beginPath();
  ctx.moveTo(0, -PLAYER_SIZE * 0.5);
  ctx.lineTo(PLAYER_SIZE * 0.5, 0);
  ctx.lineTo(0, PLAYER_SIZE * 0.5);
  ctx.lineTo(-PLAYER_SIZE * 0.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPipes(ctx: CanvasRenderingContext2D, pipes: Pipe[], mult: number, xOffset: number) {
  for (const pipe of pipes) {
    const p = xOffset === 0 ? pipe : { ...pipe, x: pipe.x + xOffset };
    // Color shifts as multiplier rises: cyan → green → amber → red
    const r = mult < 2 ? 6 : mult < 4 ? 34 : mult < 7 ? 245 : 239;
    const g = mult < 2 ? 182 : mult < 4 ? 197 : mult < 7 ? 158 : 68;
    const b = mult < 2 ? 212 : mult < 4 ? 94 : mult < 7 ? 11 : 68;
    const color = `rgb(${r},${g},${b})`;
    const colorDark = `rgba(${r},${g},${b},0.3)`;
    const colorGlow = `rgba(${r},${g},${b},0.15)`;

    // Top pipe
    const topGrad = ctx.createLinearGradient(p.x, 0, p.x + PIPE_WIDTH, 0);
    topGrad.addColorStop(0, colorDark);
    topGrad.addColorStop(0.5, color);
    topGrad.addColorStop(1, colorDark);
    ctx.fillStyle = topGrad;
    ctx.fillRect(p.x, 0, PIPE_WIDTH, p.gapY);

    // Bottom pipe
    ctx.fillStyle = topGrad;
    ctx.fillRect(p.x, p.gapY + p.gapH, PIPE_WIDTH, H - p.gapY - p.gapH);

    // Pipe edges
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, 0, PIPE_WIDTH, p.gapY);
    ctx.strokeRect(p.x, p.gapY + p.gapH, PIPE_WIDTH, H - p.gapY - p.gapH);

    // Gap edge glow
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.gapY);
    ctx.lineTo(p.x + PIPE_WIDTH, p.gapY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x, p.gapY + p.gapH);
    ctx.lineTo(p.x + PIPE_WIDTH, p.gapY + p.gapH);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Ambient glow around gap
    ctx.fillStyle = colorGlow;
    ctx.fillRect(p.x - 8, p.gapY - 4, PIPE_WIDTH + 16, p.gapH + 8);
  }
}

function drawHUD(ctx: CanvasRenderingContext2D, mult: number, payout: number, score: number) {
  ctx.textAlign = "center";
  ctx.font = "bold 28px monospace";
  const multColor = mult < 2 ? "#22d3ee" : mult < 4 ? "#4ade80" : mult < 7 ? "#fbbf24" : "#ef4444";
  ctx.fillStyle = multColor;
  ctx.shadowColor = multColor;
  ctx.shadowBlur = 16;
  ctx.fillText(`${mult.toFixed(2)}x`, W / 2, 44);
  ctx.shadowBlur = 0;

  ctx.font = "bold 14px monospace";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(`${payout.toLocaleString("en-US")} ₡`, W / 2, 66);

  ctx.font = "10px monospace";
  ctx.fillStyle = "#475569";
  ctx.fillText(`gates: ${score}`, W / 2, 82);
}

function drawDeathEffect(ctx: CanvasRenderingContext2D, y: number, frame: number) {
  const px = 80;
  const progress = Math.min(frame / 30, 1);
  const radius = progress * 80;
  const alpha = 1 - progress;

  ctx.strokeStyle = `rgba(239,68,68,${alpha})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(px, y, radius, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const dist = progress * 60;
    const particleX = px + Math.cos(angle) * dist;
    const particleY = y + Math.sin(angle) * dist;
    ctx.fillStyle = `rgba(239,68,68,${alpha * 0.8})`;
    ctx.beginPath();
    ctx.arc(particleX, particleY, 3 * (1 - progress), 0, Math.PI * 2);
    ctx.fill();
  }

  if (frame < 5) {
    ctx.fillStyle = `rgba(239,68,68,${0.3 - frame * 0.06})`;
    ctx.fillRect(0, 0, W, H);
  }
}

/* ── Component ─────────────────────────────────────────── */
export function CrashGame({ initialCredits }: { initialCredits: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [credits, setCredits] = useState(initialCredits);
  const [bet, setBet] = useState(100);
  const [phase, setPhase] = useState<RunPhase>("idle");
  const [result, setResult] = useState<string | null>(null);
  const [displayMult, setDisplayMult] = useState(1.0);
  const [creditsBump, bumpCredits] = useCreditsBump();

  const gameRef = useRef({
    playerY: H / 2,
    vy: 0,
    pipes: [] as Pipe[],
    score: 0,
    distance: 0,
    multiplier: 1.0,
    speed: PIPE_SPEED_START,
    gapSize: GAP_SIZE_START,
    trail: [] as { x: number; y: number }[],
    stars: [] as { x: number; y: number; r: number; a: number }[],
    running: false,
    deathFrame: 0,
    deathY: H / 2,
    betAmount: 100,
    startedAt: 0,
  });
  const animRef = useRef<number>(0);
  const clockRef = useRef(createFixedTimestep(PHYSICS_STEP_MS, MAX_STEPS_PER_FRAME));
  // Latest cashOut for the keyboard shortcut (assigned in an effect below).
  const cashOutRef = useRef<() => void>(() => {});

  // Generate stars once
  useEffect(() => {
    const stars: { x: number; y: number; r: number; a: number }[] = [];
    for (let i = 0; i < 60; i++) {
      stars.push({
        x: Math.random() * (W + 200),
        y: Math.random() * H,
        r: 0.5 + Math.random() * 1.5,
        a: 0.2 + Math.random() * 0.6,
      });
    }
    gameRef.current.stars = stars;
  }, []);

  const flap = useCallback(() => {
    if (gameRef.current.running) {
      gameRef.current.vy = FLAP;
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Only steal keys mid-run, and never from a focused form control
      // (Space/Enter on the Cash Out button, arrows in the bet input).
      if (!gameRef.current.running) return;
      const target = e.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, button, a")) return;
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        flap();
      } else if (e.code === "Enter" || e.code === "KeyC") {
        e.preventDefault();
        cashOutRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flap]);

  // settleRef: a settle request (cash-out / death) is in flight or done.
  // finishedRef: the final result of this run is already on screen.
  const settleRef = useRef(false);
  const finishedRef = useRef(false);
  // Multiplier the server settled at; the animation loop freezes the HUD on it.
  const finalMultRef = useRef<number | null>(null);

  /** Shows the final result of a run exactly once. */
  const finishRun = useCallback((nextPhase: "dead" | "cashed", label: string, multiplier?: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    settleRef.current = true;
    if (typeof multiplier === "number" && multiplier > 0) {
      finalMultRef.current = multiplier;
      setDisplayMult(multiplier);
    }
    setResult(label);
    setPhase(nextPhase);
  }, []);

  // The crash point is hidden on the server, so the client cannot schedule a
  // single check at the crash time without being told it (which would let a
  // player cash out just before). Poll instead so the run ends on screen
  // when the server says the void collapsed: one request at a time, none
  // while the tab is hidden or a settle (cash-out / death) is in flight.
  useEffect(() => {
    if (phase !== "running") return;
    let inFlight = false;
    const id = setInterval(async () => {
      if (finishedRef.current || settleRef.current || inFlight || document.hidden) return;
      inFlight = true;
      try {
        const res = await fetch(CRASH_API, { cache: "no-store" });
        const data = await res.json();
        if (data.status !== "crashed") return;
        // The animation loop sees finishedRef and plays the death effect.
        finishRun("dead", data.label ?? "The void collapsed!", data.multiplier);
      } catch {
        // Transient poll failure: the next poll or the cash-out settles the run.
      } finally {
        inFlight = false;
      }
    }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [phase, finishRun]);

  const startGame = async () => {
    if (bet > credits || bet < 10) return;
    setResult(null);

    let data: { error?: string };
    let ok = false;
    try {
      const res = await fetch(CRASH_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bet }),
      });
      data = await res.json();
      ok = res.ok;
    } catch {
      setResult("Could not reach the casino. Please try again.");
      return;
    }
    if (!ok) { setResult(data.error ?? "Could not start the run."); return; }

    settleRef.current = false;
    finishedRef.current = false;
    finalMultRef.current = null;

    setCredits((c) => c - bet);
    setPhase("running");
    setDisplayMult(1.0);

    const g = gameRef.current;
    g.playerY = H / 2;
    g.vy = FLAP;
    g.pipes = [];
    g.score = 0;
    g.distance = 0;
    g.multiplier = 1.0;
    g.speed = PIPE_SPEED_START;
    g.gapSize = GAP_SIZE_START;
    g.trail = [];
    g.running = true;
    g.deathFrame = 0;
    g.betAmount = bet;
    g.startedAt = monotonicNow();

    for (let i = 0; i < 3; i++) {
      g.pipes.push(createPipe(W + i * PIPE_SPACING, g.gapSize));
    }

    cancelAnimationFrame(animRef.current);
    const clock = clockRef.current;
    clock.reset(g.startedAt);
    // Fixed-timestep loop: the display refresh rate only decides how often we
    // draw. Physics always advance in 1/60 s steps measured on performance.now().
    const loop = () => {
      const now = monotonicNow();
      const { steps, alpha } = clock.advance(now);
      for (let i = 0; i < steps; i++) update();
      if (g.running && !finishedRef.current) {
        // Same time-based curve the server pays on (the server clock is authoritative).
        g.multiplier = crashMultiplierAt(now - g.startedAt);
        setDisplayMult(g.multiplier);
      }
      draw(alpha);
      if (g.running || g.deathFrame < DEATH_EFFECT_STEPS) {
        animRef.current = requestAnimationFrame(loop);
      }
    };
    animRef.current = requestAnimationFrame(loop);
  };

  const update = () => {
    const g = gameRef.current;
    if (g.running && finishedRef.current) {
      // The server ended the run (the void collapsed): stop flying.
      g.running = false;
      g.deathY = g.playerY;
      g.deathFrame = 0;
      if (finalMultRef.current !== null) g.multiplier = finalMultRef.current;
    }
    if (!g.running) {
      g.deathFrame++;
      return;
    }

    g.vy += GRAVITY;
    g.playerY += g.vy;
    g.distance += g.speed;

    g.trail.push({ x: PLAYER_X, y: g.playerY });
    if (g.trail.length > 12) g.trail.shift();

    const progress = g.distance / 1000;
    g.speed = Math.min(PIPE_SPEED_MAX, PIPE_SPEED_START + progress * 0.25);
    g.gapSize = Math.max(GAP_SIZE_MIN, GAP_SIZE_START - progress * 5);

    const movedPipes = g.pipes.map((p) => ({ ...p, x: p.x - g.speed }));
    const isNewlyPassed = (p: Pipe) => !p.scored && p.x + PIPE_WIDTH < PLAYER_X;
    g.score += movedPipes.filter(isNewlyPassed).length;
    g.pipes = movedPipes.map((p) => (isNewlyPassed(p) ? { ...p, scored: true } : p));

    if (g.pipes[0] && g.pipes[0].x + PIPE_WIDTH < -10) {
      g.pipes.shift();
      const lastPipe = g.pipes[g.pipes.length - 1];
      const nextX = lastPipe ? lastPipe.x + PIPE_SPACING : W + PIPE_SPACING;
      g.pipes.push(createPipe(nextX, g.gapSize));
    }

    if (g.playerY - PLAYER_SIZE < 0 || g.playerY + PLAYER_SIZE > H) {
      die();
      return;
    }

    const px = PLAYER_X;
    for (const p of g.pipes) {
      if (px + PLAYER_SIZE > p.x && px - PLAYER_SIZE < p.x + PIPE_WIDTH) {
        if (g.playerY - PLAYER_SIZE < p.gapY || g.playerY + PLAYER_SIZE > p.gapY + p.gapH) {
          die();
          return;
        }
      }
    }
  };

  const die = async () => {
    const g = gameRef.current;
    g.running = false;
    g.deathY = g.playerY;
    g.deathFrame = 0;

    if (settleRef.current) return;
    settleRef.current = true;

    const fallback = `Crashed at ${g.multiplier.toFixed(2)}x! Lost ${g.betAmount.toLocaleString("en-US")} ₡`;
    try {
      const res = await fetch(CRASH_API, { method: "DELETE" });
      const data = await res.json();
      finishRun("dead", data.label ?? fallback);
    } catch {
      finishRun("dead", fallback);
    }
  };

  const cashOut = async () => {
    const g = gameRef.current;
    g.running = false;
    cancelAnimationFrame(animRef.current);

    if (settleRef.current) return;
    settleRef.current = true;

    // The server locks the cash-out time on the first request, so a retry
    // after a failed response settles at the same multiplier.
    for (let attempt = 0; attempt < CASH_OUT_ATTEMPTS; attempt++) {
      if (finishedRef.current) return;
      try {
        const res = await fetch(CRASH_API, { method: "PUT" });
        const data = await res.json();

        if (data.status === "cashed_out") {
          if (finishedRef.current) return;
          setCredits((c) => c + data.payout);
          bumpCredits();
          finishRun("cashed", data.label, data.multiplier);
          return;
        }
        if (data.status === "crashed") {
          // Too late: the hidden crash point was passed before the cash-out landed.
          finishRun("dead", data.label ?? "The void collapsed before you cashed out!", data.multiplier);
          return;
        }
        if (res.status === 400) {
          finishRun("dead", "This run was already settled. Reload to check your balance.");
          return;
        }
      } catch {
        // Network failure: fall through and retry.
      }
      await new Promise((resolve) => setTimeout(resolve, CASH_OUT_RETRY_DELAY_MS));
    }
    finishRun("dead", "Cash-out could not be confirmed. Reload to check your balance before playing again.");
  };

  /** `alpha` is the 0..1 progress into the next physics step, used to smooth motion. */
  const draw = (alpha: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const g = gameRef.current;

    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#020617");
    bgGrad.addColorStop(0.5, "#0f172a");
    bgGrad.addColorStop(1, "#020617");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    drawGrid(ctx, g.distance);
    drawStars(ctx, g.stars, g.distance);
    // Between physics steps, project motion forward by the leftover fraction of a step.
    drawPipes(ctx, g.pipes, g.multiplier, g.running ? -g.speed * alpha : 0);

    if (g.running) {
      const renderY = g.playerY + g.vy * alpha;
      drawPlayer(ctx, renderY, g.vy, g.trail);
    } else if (g.deathFrame < DEATH_EFFECT_STEPS) {
      drawDeathEffect(ctx, g.deathY, g.deathFrame);
    }

    const payout = Math.floor(g.betAmount * g.multiplier);
    drawHUD(ctx, g.multiplier, payout, g.score);
  };

  // Draw idle / result screen
  useEffect(() => {
    if (phase === "idle" || phase === "dead" || phase === "cashed") {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const g = gameRef.current;

      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, "#020617");
      bgGrad.addColorStop(0.5, "#0f172a");
      bgGrad.addColorStop(1, "#020617");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      drawGrid(ctx, 0);
      drawStars(ctx, g.stars, 0);

      ctx.textAlign = "center";
      ctx.font = "bold 32px monospace";
      ctx.fillStyle = "#22d3ee";
      ctx.shadowColor = "#22d3ee";
      ctx.shadowBlur = 20;
      ctx.fillText("VOID RUNNER", W / 2, H / 2 - 40);
      ctx.shadowBlur = 0;

      ctx.font = "12px monospace";
      ctx.fillStyle = "#64748b";
      ctx.fillText("Tap / Click / Space to flap", W / 2, H / 2);
      ctx.fillText("Navigate through the gates", W / 2, H / 2 + 20);
      ctx.fillText("Cash out before the void collapses", W / 2, H / 2 + 40);

      // Diamond icon
      ctx.fillStyle = "#06b6d4";
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2, H / 2 - 90);
      ctx.lineTo(W / 2 + 18, H / 2 - 72);
      ctx.lineTo(W / 2, H / 2 - 54);
      ctx.lineTo(W / 2 - 18, H / 2 - 72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }, [phase]);

  useEffect(() => {
    cashOutRef.current = cashOut;
  });

  // Leaving mid-run (route change, tab close) forfeits the wager straight away
  // instead of leaving the run open on the server until it expires. The route
  // settles a death on DELETE; keepalive lets the request outlive the page.
  useEffect(() => {
    const game = gameRef.current;
    const forfeit = () => {
      if (!game.running || settleRef.current) return;
      game.running = false;
      settleRef.current = true;
      fetch(CRASH_API, { method: "DELETE", keepalive: true }).catch(() => {
        // Nothing to recover: the server closes the run out as a loss on expiry.
      });
      finishRun("dead", `Run abandoned. Lost ${game.betAmount.toLocaleString("en-US")} ₡`);
    };
    window.addEventListener("pagehide", forfeit);
    return () => {
      window.removeEventListener("pagehide", forfeit);
      cancelAnimationFrame(animRef.current);
      forfeit();
    };
  }, [finishRun]);

  const statusText =
    phase === "running"
      ? `Run in progress. Multiplier ${Math.floor(displayMult)}x. Press Space or Up Arrow to flap, Enter to cash out.`
      : phase === "idle"
      ? "Void Runner is ready. Set a bet and launch."
      : "";

  return (
    <div className="min-h-screen bg-black text-slate-100 px-3 py-4">
      <div className="mx-auto max-w-xl space-y-4">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link href="/primaris/casino" className="hover:text-red-300">← Casino</Link>
          <span>/</span>
          <span className="text-cyan-400">Void Runner</span>
        </div>

        {/* Game canvas */}
        <div className="relative rounded-xl border border-cyan-900/40 overflow-hidden bg-[#020617]">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            role="img"
            aria-label="Void Runner playfield: a ship flying through gates while the payout multiplier climbs"
            className="w-full cursor-pointer"
            style={{ imageRendering: "auto", touchAction: phase === "running" ? "none" : "auto" }}
            onPointerDown={phase === "running" ? (e) => { e.preventDefault(); flap(); } : undefined}
          />
          <p className="sr-only" role="status" aria-live="polite">{statusText}</p>

          {phase === "running" && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); cashOut(); }}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-green-600/90 hover:bg-green-500 px-6 py-3 font-bold text-white text-sm backdrop-blur-sm shadow-[0_0_20px_rgba(34,197,94,0.3)] transition animate-pulse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              💰 Cash Out ({Math.floor(bet * displayMult).toLocaleString("en-US")} ₡)
            </button>
          )}
        </div>

        {/* Result */}
        {result && (
          <div role="status" className={`rounded-lg p-3 text-sm text-center ${
            phase === "cashed"
              ? "bg-green-900/20 border border-green-800 text-green-300"
              : "bg-red-900/20 border border-red-800 text-red-300"
          }`}>
            {result}
          </div>
        )}

        {/* Bet controls */}
        <div className="bg-[#0a0d11] border border-slate-800 rounded-xl p-4 space-y-3">
          <CreditsBar credits={credits} bump={creditsBump} />
          <BetControls bet={bet} onBetChange={setBet} accent="cyan" disabled={phase === "running"} />

          {phase !== "running" ? (
            <button
              onClick={startGame}
              disabled={bet > credits || bet < 10}
              className="w-full py-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 font-bold text-white disabled:opacity-40 transition"
            >
              🚀 Launch Void Runner ({bet} ₡)
            </button>
          ) : (
            <div className="text-center text-[10px] text-slate-500 uppercase tracking-wider">
              Tap the screen or press Space to flap · Enter to cash out
            </div>
          )}
        </div>

        {/* How to play */}
        <div className="bg-[#0a0d11] border border-slate-800 rounded-xl p-4 space-y-2">
          <p className="text-[10px] uppercase tracking-[0.15em] text-slate-500">How to Play</p>
          <ul className="text-[11px] text-slate-400 space-y-1">
            <li>• <span className="text-cyan-300">Tap / Click / Space</span> to flap and navigate through gates</li>
            <li>• Your <span className="text-green-300">multiplier</span> climbs the longer you survive (max 100x)</li>
            <li>• The void <span className="text-red-300">collapses at a hidden multiplier</span> every run. Cash out before it does</li>
            <li>• Gates get <span className="text-amber-300">narrower</span> and <span className="text-red-300">faster</span> over time</li>
            <li>• Hit <span className="text-green-300">Cash Out</span> anytime to lock in your winnings</li>
            <li>• Hit a wall, or still be flying when the void collapses, and you lose your wager</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
