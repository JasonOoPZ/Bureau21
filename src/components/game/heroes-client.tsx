"use client";

import {
  BONUS_LABELS,
  HERO_MAX_ACTIVE,
  HERO_MAX_LEVEL,
  HERO_TEMPLATES,
  PACK_CREDIT_COST,
  PACK_FREE_COOLDOWN_HOURS,
  RARITY_DISPLAY,
  heroEffectiveBonus,
  heroXpForLevel,
  type HeroTemplate,
} from "@/lib/hero-data";
import { springs } from "@/lib/motion-tokens";
import { motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { useMotionPreference } from "@/components/auth/use-motion-preference";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { MechaPortrait } from "./mecha-portrait";

// ─── Types ───────────────────────────────────────────────────────────────────

interface HeroRecord {
  id: string;
  heroSlug: string;
  level: number;
  xp: number;
  active: boolean;
  createdAt: string;
  template: HeroTemplate | null;
}

interface PackResult {
  hero: HeroRecord;
  template: HeroTemplate;
  isNew: boolean;
  xpGain: number;
}

interface Props {
  initialHeroes: HeroRecord[];
  pilotCredits: number;
  freePackAvailable: boolean;
  freePackCooldownMs: number;
}

// ─── Countdown helper ────────────────────────────────────────────────────────

function useCooldownTimer(initialMs: number) {
  const [remaining, setRemaining] = useState(initialMs);

  useEffect(() => {
    if (initialMs <= 0) return; // remaining is already 0 (initialised from initialMs)
    const id = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1000) { clearInterval(id); return 0; }
        return r - 1000;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [initialMs]);

  return remaining;
}

function formatMs(ms: number) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatBonus(template: HeroTemplate, level: number): string {
  const bonusVal = heroEffectiveBonus(template, level);
  const bonusLabel = BONUS_LABELS[template.bonusType];
  if (template.bonusType === "speed_flat") return `+${bonusVal.toFixed(1)} ${bonusLabel}`;
  if (template.bonusType === "confidence_flat") return `+${bonusVal.toFixed(0)} ${bonusLabel}`;
  return `+${bonusVal.toFixed(1)}% ${bonusLabel}`;
}

const RARITY_ODDS = { common: "60%", rare: "28%", epic: "10%", legendary: "2%" } as const;

// ─── Single hero card ─────────────────────────────────────────────────────────

function HeroCard({
  record,
  onToggle,
  activeCount,
  toggling,
}: {
  record: HeroRecord;
  onToggle: (id: string, active: boolean) => void;
  activeCount: number;
  toggling: string | null;
}) {
  const template = record.template ?? HERO_TEMPLATES.find((t) => t.slug === record.heroSlug);
  if (!template) return null;

  const rd = RARITY_DISPLAY[template.rarity];
  const xpNeeded = heroXpForLevel(record.level);
  const xpPct = record.level >= HERO_MAX_LEVEL ? 100 : Math.min(100, Math.round((record.xp / xpNeeded) * 100));
  const bonusStr = formatBonus(template, record.level);

  const canActivate = !record.active && activeCount < HERO_MAX_ACTIVE;
  const isToggling = toggling === record.id;

  return (
    <article
      className={`ui-panel rarity-${template.rarity} flex flex-col gap-3 p-3 ${record.active ? "rarity-border ui-panel--glow" : ""}`}
      style={record.active ? ({ "--panel-tone": "var(--rarity)" } as React.CSSProperties) : undefined}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <MechaPortrait slug={template.slug} rarity={template.rarity} alt="" size="md" />
        <div className="min-w-0 flex-1">
          <span className="rarity-chip inline-block px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            {rd.label}
          </span>
          <h3 className="mt-1 text-sm font-semibold leading-tight rarity-text">{template.name}</h3>
          <p className="mt-0.5 text-[11px] text-ink-faint">{template.soul} · {template.hull}</p>
          <p className="mt-1.5 font-mono text-[12px] text-success">{bonusStr}</p>
        </div>
      </div>

      {/* Level + XP */}
      <div>
        <div className="mb-1 flex justify-between text-[11px] text-ink-muted">
          <span>Lvl {record.level}{record.level >= HERO_MAX_LEVEL ? " (MAX)" : ""}</span>
          <span className="tabular-nums">
            {record.level >= HERO_MAX_LEVEL ? "MAX" : `${record.xp} / ${xpNeeded} XP`}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-sunken">
          <div className="rarity-bar h-full rounded-full transition-all" style={{ width: `${xpPct}%` }} />
        </div>
      </div>

      {/* Toggle button */}
      <ActionButton
        onClick={() => onToggle(record.id, !record.active)}
        disabled={isToggling || (!record.active && !canActivate)}
        variant={record.active ? "danger" : "secondary"}
        size="sm"
        block
        className="mt-auto"
      >
        {isToggling ? "…" : record.active ? "Deactivate" : activeCount >= HERO_MAX_ACTIVE ? "Squad Full" : "Activate"}
      </ActionButton>
    </article>
  );
}

// ─── Pack reveal card ─────────────────────────────────────────────────────────

function PackReveal({ result, onDismiss }: { result: PackResult; onDismiss: () => void }) {
  const reduceMotion = useMotionPreference();
  const rd = RARITY_DISPLAY[result.template.rarity];
  const bonusStr = formatBonus(result.template, 1);

  // Escape closes; Confirm is the only control, so Tab stays on it.
  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onDismiss();
    } else if (event.key === "Tab") {
      event.preventDefault();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-backdrop/80 p-4 backdrop-blur-sm">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pack-reveal-title"
        onKeyDown={handleKeyDown}
        initial={reduceMotion ? false : { opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={reduceMotion ? { duration: 0 } : springs.gentle}
        className={`ui-panel ui-panel--raised ui-panel--glow rarity-${result.template.rarity} rarity-border w-full max-w-xs p-6 text-center`}
        style={{ "--panel-tone": "var(--rarity)" } as React.CSSProperties}
      >
        <p className="mb-4 text-[11px] uppercase tracking-widest text-ink-faint">
          {result.isNew ? "New Mecha Acquired!" : "Duplicate — Bonus XP Awarded"}
        </p>
        <MechaPortrait
          slug={result.template.slug}
          rarity={result.template.rarity}
          alt=""
          size="lg"
          className="mx-auto mb-4"
        />
        <h2 id="pack-reveal-title" className="mb-1 text-xl font-bold rarity-text">{result.template.name}</h2>
        <p className="mb-2 text-sm text-ink-muted">{result.template.soul} · {result.template.hull}</p>
        <span className="rarity-chip mb-3 inline-block px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider">{rd.label}</span>
        <p className="mb-3 text-sm italic text-ink-muted">&ldquo;{result.template.description}&rdquo;</p>
        <p className="mb-4 font-mono text-sm text-success">
          {bonusStr} per level
        </p>
        {!result.isNew && (
          <p className="mb-4 text-[12px] text-warning">+{result.xpGain} XP added to existing mecha</p>
        )}
        <ActionButton variant="primary" block onClick={onDismiss} autoFocus>
          Confirm
        </ActionButton>
      </motion.div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function HeroesClient({
  initialHeroes,
  pilotCredits,
  freePackAvailable,
  freePackCooldownMs,
}: Props) {
  const [heroes, setHeroes] = useState<HeroRecord[]>(initialHeroes);
  const [credits, setCredits] = useState(pilotCredits);
  const [ripLoading, setRipLoading] = useState<"free" | "credit" | null>(null);
  const [ripResult, setRipResult] = useState<PackResult | null>(null);
  const [ripError, setRipError] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [packUsed, setPackUsed] = useState(!freePackAvailable);
  const cooldownMs = useCooldownTimer(packUsed ? freePackCooldownMs : 0);

  const activeHeroes = heroes.filter((h) => h.active);
  const inactiveHeroes = heroes.filter((h) => !h.active);

  const ripPack = useCallback(async (type: "free" | "credit") => {
    setRipLoading(type);
    setRipError(null);
    try {
      const res = await fetch("/api/game/heroes/pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRipError(data.error ?? "Pack rip failed");
        return;
      }
      if (type === "free") setPackUsed(true);
      if (type === "credit") setCredits((c) => c - PACK_CREDIT_COST);

      const heroWithTpl: HeroRecord = { ...data.hero, template: data.template };
      setHeroes((prev) => {
        const idx = prev.findIndex((h) => h.id === data.hero.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = heroWithTpl;
          return next;
        }
        return [...prev, heroWithTpl];
      });
      setRipResult(data as PackResult);
    } catch {
      setRipError("Connection error. Try again.");
    } finally {
      setRipLoading(null);
    }
  }, []);

  const toggleActive = useCallback(async (heroId: string, active: boolean) => {
    setToggling(heroId);
    setToggleError(null);
    try {
      const res = await fetch("/api/game/heroes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroId, active }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToggleError(data.error ?? "Could not update hero");
        return;
      }
      const updated: HeroRecord = { ...data.hero, template: data.template };
      setHeroes((prev) => prev.map((h) => (h.id === heroId ? updated : h)));
    } catch {
      setToggleError("Connection error.");
    } finally {
      setToggling(null);
    }
  }, []);

  const freeOnCooldown = packUsed && cooldownMs > 0;

  return (
    <div className="space-y-6">
      {/* ── Pack Depot ─────────────────────────────────────────────── */}
      <section aria-labelledby="pack-depot-title" className="space-y-3">
        <SectionHeader id="pack-depot-title" level={2} eyebrow="Recruitment" title="Pack Depot" />
        <div className="grid gap-3 sm:grid-cols-2">
          {/* Free Pack */}
          <Panel variant="accent" glow className="flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">Daily Free Pack</h3>
              <p className="mt-0.5 text-[12px] text-ink-faint">1 free pack every {PACK_FREE_COOLDOWN_HOURS}h</p>
            </div>
            {freeOnCooldown ? (
              <p className="font-mono text-[12px] text-warning">Ready in {formatMs(cooldownMs)}</p>
            ) : (
              <p className="text-[12px] text-success">Ready!</p>
            )}
            <ActionButton
              variant="primary"
              onClick={() => ripPack("free")}
              disabled={freeOnCooldown || ripLoading !== null || heroes.length >= 15}
              loading={ripLoading === "free"}
              loadingLabel="Opening…"
            >
              Rip Free Pack
            </ActionButton>
          </Panel>

          {/* Credit Pack */}
          <Panel variant="warning" className="flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">Credit Pack</h3>
              <p className="mt-0.5 text-[12px] text-ink-faint">{PACK_CREDIT_COST} cr per pull</p>
            </div>
            <p className="text-[12px] text-ink-muted">
              Balance: <span className="font-semibold tabular-nums text-warning">{credits} cr</span>
            </p>
            <ActionButton
              variant="secondary"
              onClick={() => ripPack("credit")}
              disabled={credits < PACK_CREDIT_COST || ripLoading !== null || heroes.length >= 15}
              loading={ripLoading === "credit"}
              loadingLabel="Opening…"
            >
              {`Rip Pack (${PACK_CREDIT_COST} cr)`}
            </ActionButton>
          </Panel>
        </div>

        {/* Odds table */}
        <Panel variant="inset" padding="sm">
          <dl className="grid grid-cols-4 gap-2 text-center text-[12px]">
            {(["common", "rare", "epic", "legendary"] as const).map((r) => (
              <div key={r} className={`rarity-${r}`}>
                <dt className="font-semibold rarity-text">{RARITY_DISPLAY[r].label}</dt>
                <dd className="tabular-nums text-ink-muted">{RARITY_ODDS[r]}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        {ripError && (
          <p role="alert" className="text-[12px] text-danger">{ripError}</p>
        )}
      </section>

      {/* ── Active Battle Corps ─────────────────────────────────────── */}
      <section aria-labelledby="active-corps-title" className="space-y-3">
        <SectionHeader
          id="active-corps-title"
          level={2}
          eyebrow="Deployed"
          title={`Active Battle Corps (${activeHeroes.length}/${HERO_MAX_ACTIVE})`}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: HERO_MAX_ACTIVE }).map((_, i) => {
            const hero = activeHeroes[i];
            if (hero) {
              return (
                <HeroCard
                  key={hero.id}
                  record={hero}
                  onToggle={toggleActive}
                  activeCount={activeHeroes.length}
                  toggling={toggling}
                />
              );
            }
            return (
              <div
                key={i}
                className="flex min-h-[120px] flex-col items-center justify-center gap-1 rounded-panel border border-dashed border-edge-strong bg-surface-sunken/40 p-4 text-center"
              >
                <span aria-hidden="true" className="text-2xl text-ink-faint">+</span>
                <span className="text-[11px] uppercase tracking-wider text-ink-faint">Empty bay</span>
              </div>
            );
          })}
        </div>
        {toggleError && (
          <p role="alert" className="text-[12px] text-danger">{toggleError}</p>
        )}
      </section>

      {/* ── Full Roster ─────────────────────────────────────────────── */}
      {inactiveHeroes.length > 0 && (
        <section aria-labelledby="reserve-title" className="space-y-3">
          <SectionHeader id="reserve-title" level={2} eyebrow="Hangar" title={`Roster — Reserve (${inactiveHeroes.length})`} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {inactiveHeroes.map((hero) => (
              <HeroCard
                key={hero.id}
                record={hero}
                onToggle={toggleActive}
                activeCount={activeHeroes.length}
                toggling={toggling}
              />
            ))}
          </div>
        </section>
      )}

      {heroes.length === 0 && (
        <p className="py-8 text-center text-sm text-ink-muted">
          No mechas yet — rip your first pack to recruit support!
        </p>
      )}

      {/* Pack reveal modal */}
      {ripResult && (
        <PackReveal result={ripResult} onDismiss={() => setRipResult(null)} />
      )}
    </div>
  );
}
