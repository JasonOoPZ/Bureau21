"use client";

import { StarterCharacterPortrait } from "@/components/game/starter-character-portrait";
import { starterCharacters, type StarterCharacter } from "@/lib/starter-characters";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

const CHANGE_COST = 100;

type Gender = "male" | "female" | "non-binary" | "unspecified";

type AppearanceSelectorProps = {
  currentSlug: string;
  initialCredits: number;
  initialSelections: number;
  initialCallsign?: string;
  setupMode?: boolean;
};

export function AppearanceSelector({
  currentSlug,
  initialCredits,
  initialSelections,
  initialCallsign = "",
  setupMode = false,
}: AppearanceSelectorProps) {
  const router = useRouter();
  const [selectedSlug, setSelectedSlug] = useState(currentSlug);
  const [credits, setCredits] = useState(initialCredits);
  const [selections, setSelections] = useState(initialSelections);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inspecting, setInspecting] = useState<StarterCharacter | null>(null);
  const [callsign, setCallsign] = useState(initialCallsign);
  const [gender, setGender] = useState<Gender>("unspecified");

  const currentCost = useMemo(() => (selections === 0 ? 0 : CHANGE_COST), [selections]);
  const canAfford = credits >= currentCost;
  const hasChanged = selectedSlug !== currentSlug;

  async function saveAppearance() {
    setError(null);
    setNotice(null);

    if (setupMode && callsign.trim().length < 2) {
      setError("Pilot name must be at least 2 characters.");
      return;
    }

    setLoading(true);
    try {
      const payload: Record<string, string> = { characterSlug: selectedSlug };
      if (setupMode) {
        payload.callsign = callsign.trim();
        payload.gender = gender;
      }

      const res = await fetch("/api/game/appearance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as
        | {
            error?: string;
            credits: number;
            characterSlug: string;
            appearanceSelections: number;
            spentCredits: number;
          }
        | null;

      if (!res.ok || !data) {
        setError(data?.error ?? "Failed to update appearance.");
        return;
      }

      setCredits(data.credits);
      setSelections(data.appearanceSelections);
      setNotice(
        data.spentCredits > 0
          ? `Appearance updated. ${data.spentCredits} credits spent.`
          : "Appearance locked in for free."
      );

      if (setupMode) {
        router.push("/lobby");
        router.refresh();
        return;
      }

      router.refresh();
    } catch {
      setError("Network error while updating appearance.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* ── Pilot Identity (setup mode only) ── */}
      {setupMode && (
        <div className="grid gap-4 sm:grid-cols-2 rounded-control border border-edge bg-surface-sunken/40 p-4">
          <label className="block">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-muted">Pilot Name</span>
            <input
              type="text"
              value={callsign}
              onChange={(e) => setCallsign(e.target.value)}
              placeholder="Enter your callsign"
              maxLength={24}
              className="mt-1.5 w-full rounded-control border border-edge-strong/80 bg-surface-sunken/60 px-4 py-3 text-base sm:text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/70 transition placeholder:text-ink-faint focus:border-accent/60 focus:shadow-[0_0_12px_rgba(34,211,238,0.1)]"
            />
            <p className="mt-1 text-[10px] text-ink-muted">{callsign.length}/24 characters</p>
          </label>

          <fieldset>
            <legend className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-muted">Gender</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(["male", "female", "non-binary", "unspecified"] as Gender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`rounded-control border px-3 py-2.5 text-xs capitalize transition ${
                    gender === g
                      ? "border-accent/60 bg-accent/15 text-accent shadow-[0_0_10px_rgba(34,211,238,0.1)]"
                      : "border-edge-strong bg-surface-sunken/60 text-ink-muted hover:border-edge-strong hover:text-ink-muted"
                  }`}
                >
                  {g === "non-binary" ? "Non-Binary" : g === "unspecified" ? "Prefer not to say" : g}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      <div className="rounded-control border border-edge bg-surface-sunken/40 p-3 text-[11px] text-ink-muted">
        <p className="uppercase tracking-[0.15em] text-ink-faint">Appearance Change Policy</p>
        <p className="mt-1">
          First model lock-in is <span className="text-success">free</span>. Every change after that costs
          <span className="text-warning"> {CHANGE_COST} credits</span>.
        </p>
        <p className="mt-1 text-ink-muted">Current credits: <span className="text-accent">{credits}</span></p>
      </div>

      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 justify-items-center">
        {starterCharacters.map((character) => {
          const selected = selectedSlug === character.slug;
          return (
            <div key={character.slug} className="relative w-full">
              <button
                type="button"
                onClick={() => setSelectedSlug(character.slug)}
                className={`flex h-full w-full flex-col items-center rounded-panel border-2 p-4 text-center transition ${
                  selected
                    ? "border-accent bg-accent/10 shadow-lg shadow-cyan-500/20"
                    : "border-edge bg-surface-sunken hover:border-edge-strong"
                }`}
              >
                <div className="mb-3 flex justify-center">
                  <StarterCharacterPortrait slug={character.slug} size="sm" />
                </div>
                <p className="text-base font-bold text-ink">{character.name}</p>
                <p className="text-[11px] uppercase tracking-[0.15em] text-ink-faint">{character.title}</p>
                <p
                  className="mt-auto pt-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]"
                  style={{ color: character.perk.color }}
                >
                  {character.perk.name}
                </p>
              </button>
              {/* Info button */}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setInspecting(character); }}
                className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border border-edge-strong bg-surface-sunken/80 text-[11px] font-bold text-ink-muted transition hover:border-accent/60 hover:text-accent"
                title="View stats"
              >
                ?
              </button>
            </div>
          );
        })}
      </div>

      {/* ── Stats overlay ── */}
      {inspecting && <CharacterStatsOverlay character={inspecting} onClose={() => setInspecting(null)} />}

      <div className="flex flex-wrap items-center gap-3 ui-tile p-3">
        <button
          type="button"
          onClick={saveAppearance}
          disabled={loading || (!setupMode && !hasChanged) || !canAfford}
          className="rounded-control border border-accent/40 bg-accent/15 px-4 py-2 text-xs uppercase tracking-[0.15em] text-accent transition hover:bg-accent/15 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading
            ? "Saving..."
            : setupMode
            ? "Confirm Alien Model"
            : currentCost === 0
            ? "Save Appearance (Free)"
            : `Save Appearance (${currentCost} cr)`}
        </button>

        {!canAfford && currentCost > 0 ? (
          <p className="text-xs text-danger">Not enough credits for this change.</p>
        ) : null}

        {notice ? <p className="text-xs text-success">{notice}</p> : null}
        {error ? <p className="text-xs text-danger">{error}</p> : null}
      </div>
    </div>
  );
}

/* ─── Stats Overlay ─── */

function CharacterStatsOverlay({
  character,
  onClose,
}: {
  character: StarterCharacter;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const { perk } = character;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-backdrop/80 backdrop-blur-sm"
      onClick={(e) => {
        if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${character.name} details`}
        className="relative mx-4 w-full max-w-md overflow-hidden rounded-panel border border-edge-strong bg-surface-sunken shadow-2xl"
        style={{ boxShadow: `0 0 80px ${perk.color}22, 0 0 30px ${perk.color}11` }}
      >
        {/* Top glow strip */}
        <div className="h-1" style={{ background: `linear-gradient(90deg, transparent, ${perk.color}, transparent)` }} />

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full border border-edge-strong bg-surface-sunken/80 text-sm text-ink-muted transition hover:border-danger/60 hover:text-danger"
        >
          ✕
        </button>

        <div className="p-6">
          {/* Character portrait */}
          <div className="mb-4 flex justify-center">
            <div
              className="rounded-panel border border-edge bg-surface-sunken/50 p-3"
              style={{ boxShadow: `0 0 40px ${perk.color}18` }}
            >
              <StarterCharacterPortrait slug={character.slug} size="md" />
            </div>
          </div>

          {/* Name & Title */}
          <div className="mb-4 text-center">
            <h3 className="font-display text-2xl font-bold uppercase text-ink">
              {character.name}
            </h3>
            <p className="mt-0.5 text-xs uppercase tracking-[0.2em] text-ink-faint">
              {character.title}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {character.summary}
            </p>
          </div>

          {/* Perk card */}
          <div
            className="rounded-panel border p-4"
            style={{
              borderColor: `${perk.color}40`,
              background: `${perk.color}08`,
            }}
          >
            <div className="mb-1 flex items-center gap-2">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: perk.color, boxShadow: `0 0 8px ${perk.color}` }}
              />
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-faint">
                Passive Perk
              </p>
            </div>

            <h4 className="font-display text-lg font-bold" style={{ color: perk.color }}>
              {perk.name}
            </h4>

            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              {perk.description}
            </p>

            {/* Stat bar */}
            <div className="mt-3 flex items-center justify-between rounded-control border border-edge bg-surface-sunken/60 px-3 py-2">
              <span className="text-xs uppercase tracking-[0.15em] text-ink-faint">
                {perk.stat}
              </span>
              <span
                className="font-display text-lg font-bold"
                style={{ color: perk.color }}
              >
                {perk.value}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
