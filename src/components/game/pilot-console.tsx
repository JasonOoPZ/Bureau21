"use client";

import { toast } from "@/components/ui/toaster";
import type { DailyContractView } from "@/lib/daily-contracts";
import { diffPilotStats, formatStatDelta, type TrackedStat } from "@/lib/ui-stat-deltas";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

type InventoryItem = {
  id: string;
  name: string;
  type: string;
  tier: number;
  bonusType: string;
  bonusAmt: number;
  equipped: boolean;
};

type PilotState = {
  id: string;
  callsign: string;
  level: number;
  xp: number;
  credits: number;
  fuel: number;
  hull: number;
  kills: number;
  currentSector: string;
  lastActionAt: string;
  inventory: InventoryItem[];
};

type Mission = {
  id: string;
  title: string;
  description: string;
  currentCount: number;
  targetCount: number;
  completed: boolean;
  rewardXp: number;
  rewardCredits: number;
};

const actions = [
  { id: "scan",   label: "Deep Scan",    hint: "+credits +xp, some fuel" },
  { id: "mine",   label: "Mine Belt",    hint: "-fuel +credits" },
  { id: "patrol", label: "Patrol Route", hint: "-fuel +xp -hull (hull 20%+)" },
  { id: "repair", label: "Repair Hull",  hint: "-credits +hull" },
  { id: "jump",   label: "Warp Jump",    hint: "-fuel +xp +credits" },
] as const;

const COOLDOWN_SECONDS = 2;
const COOLDOWN_TICK_MS = 100;

const TIER_COLORS: Record<number, string> = {
  1: "text-slate-300",
  2: "text-sky-300",
  3: "text-amber-300",
};
const TIER_LABELS: Record<number, string> = { 1: "Common", 2: "Rare", 3: "Legendary" };
const BONUS_DESC: Record<string, string> = {
  credits: "% credit boost",
  xp: "% XP boost",
  hull: " hull armour",
  fuel: "% fuel save chance",
};

type Tab = "ops" | "inventory" | "contracts";
const TABS: Tab[] = ["ops", "inventory", "contracts"];

type LoadStatus = "loading" | "ready" | "error";

interface PilotSnapshot {
  state: PilotState;
  missions: Mission[];
  dailyContracts?: DailyContractView[];
}

/** Loads the pilot state; resolves to null when the server refuses or is unreachable. */
async function fetchPilotSnapshot(): Promise<PilotSnapshot | null> {
  try {
    const response = await fetch("/api/game/state", { cache: "no-store" });
    if (!response.ok) return null;
    return (await response.json()) as PilotSnapshot;
  } catch {
    return null;
  }
}

/** Toasts what an action changed and returns the stats whose tiles should bump. */
function announceStatChanges(before: PilotState, after: PilotState): Set<TrackedStat> {
  const { deltas, levelUpTo } = diffPilotStats(before, after);
  if (deltas.length > 0) {
    const gained = deltas.some((d) => d.amount > 0 && d.stat !== "fuel");
    toast(deltas.map(formatStatDelta).join(" · "), gained ? "gain" : "loss");
  }
  if (levelUpTo !== null) toast(`Level up! You reached level ${levelUpTo}`, "levelup");
  return new Set(deltas.map((d) => d.stat));
}

export function PilotConsole() {
  const [state, setState] = useState<PilotState | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [dailyContracts, setDailyContracts] = useState<DailyContractView[]>([]);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [message, setMessage] = useState("Booting command console...");
  const [busy, setBusy] = useState(false);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [tab, setTab] = useState<Tab>("ops");
  const [bumped, setBumped] = useState<{ stats: Set<TrackedStat>; tick: number }>({ stats: new Set(), tick: 0 });
  const [confirmDiscardId, setConfirmDiscardId] = useState<string | null>(null);

  function applySnapshot(snapshot: PilotSnapshot | null) {
    if (!snapshot) {
      setLoadStatus((current) => (current === "ready" ? current : "error"));
      setMessage("Unable to load pilot state.");
      return;
    }
    setState(snapshot.state);
    setMissions(snapshot.missions);
    if (snapshot.dailyContracts) setDailyContracts(snapshot.dailyContracts);
    setLoadStatus("ready");
    setMessage("Command console synchronized.");
  }

  async function refreshState() {
    if (loadStatus === "error") setLoadStatus("loading");
    applySnapshot(await fetchPilotSnapshot());
  }

  async function executeAction(action: (typeof actions)[number]["id"]) {
    setBusy(true);
    try {
      const response = await fetch("/api/game/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = (await response.json().catch(() => null)) as
        | {
            state?: PilotState;
            missions?: Mission[];
            dailyContracts?: DailyContractView[];
            message?: string;
            error?: string;
          }
        | null;

      if (!response.ok) {
        setMessage(payload?.error ?? "Action failed.");
        return;
      }
      if (payload?.state) {
        if (state) {
          const stats = announceStatChanges(state, payload.state);
          setBumped((prev) => ({ stats, tick: prev.tick + 1 }));
        }
        setState(payload.state);
      }
      if (payload?.missions) setMissions(payload.missions);
      if (payload?.dailyContracts) setDailyContracts(payload.dailyContracts);
      setMessage(payload?.message ?? "Action complete.");
    } catch {
      setMessage("Connection lost. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function claimContract(contract: DailyContractView) {
    setBusy(true);
    try {
      const response = await fetch("/api/game/contracts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ missionId: contract.id }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { dailyContracts?: DailyContractView[]; message?: string; error?: string }
        | null;
      if (response.ok) {
        // Credits/XP changed: reload, then toast what the claim paid (#12 feedback).
        const before = state;
        const snapshot = await fetchPilotSnapshot();
        if (snapshot && before) {
          const stats = announceStatChanges(before, snapshot.state);
          setBumped((prev) => ({ stats, tick: prev.tick + 1 }));
        }
        applySnapshot(snapshot);
      }
      if (payload?.dailyContracts) setDailyContracts(payload.dailyContracts);
      setMessage(response.ok ? payload?.message ?? "Contract claimed." : payload?.error ?? "Claim failed.");
    } catch {
      setMessage("Connection lost. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleEquip(item: InventoryItem) {
    setBusy(true);
    try {
      const response = await fetch("/api/game/inventory/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id, equip: !item.equipped }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { inventory?: InventoryItem[]; error?: string }
        | null;

      if (!response.ok) {
        setMessage(payload?.error ?? "Equip failed.");
        return;
      }
      if (payload?.inventory) {
        const inventory = payload.inventory;
        setState((prev) => (prev ? { ...prev, inventory } : prev));
      }
      setMessage(item.equipped ? `${item.name} unequipped.` : `${item.name} equipped.`);
    } catch {
      setMessage("Connection lost. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function discardItem(item: InventoryItem) {
    setConfirmDiscardId(null);
    if (item.equipped) { setMessage("Unequip before discarding."); return; }
    setBusy(true);
    try {
      const response = await fetch(`/api/game/inventory/${item.id}`, { method: "DELETE" });
      if (!response.ok) { setMessage("Discard failed."); return; }
      setState((prev) => (prev ? { ...prev, inventory: prev.inventory.filter((i) => i.id !== item.id) } : prev));
      setMessage(`${item.name} discarded.`);
      toast(`${item.name} discarded`, "info");
    } catch {
      setMessage("Connection lost. Try again.");
    } finally {
      setBusy(false);
    }
  }

  // Initial load. `active` drops the response if the console unmounts first.
  useEffect(() => {
    let active = true;
    fetchPilotSnapshot().then((snapshot) => {
      if (!active) return;
      if (!snapshot) {
        setLoadStatus("error");
        setMessage("Unable to load pilot state.");
        return;
      }
      setState(snapshot.state);
      setMissions(snapshot.missions);
      setLoadStatus("ready");
      setMessage("Command console synchronized.");
    });
    return () => { active = false; };
  }, []);

  // Re-arm only when the last action changes, and stop ticking once the
  // cooldown has run out instead of polling every 100ms forever.
  const lastActionAt = state?.lastActionAt ?? null;
  useEffect(() => {
    if (lastActionAt === null) return;
    const lastActionMs = new Date(lastActionAt).getTime();
    let timer: ReturnType<typeof setInterval> | null = null;
    const tick = () => {
      const elapsed = (Date.now() - lastActionMs) / 1000;
      const remaining = Math.max(0, COOLDOWN_SECONDS - elapsed);
      setCooldownRemaining(remaining);
      if (remaining === 0 && timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    // Tick once right away so the buttons lock the moment a new action lands,
    // instead of staying enabled for the first interval.
    tick();
    if (Date.now() - lastActionMs < COOLDOWN_SECONDS * 1000) {
      timer = setInterval(tick, COOLDOWN_TICK_MS);
    }
    return () => {
      if (timer !== null) clearInterval(timer);
    };
  }, [lastActionAt]);

  const canAct = cooldownRemaining === 0 && !busy;
  const bumpKey = (stat: TrackedStat) => (bumped.stats.has(stat) ? `${stat}-${bumped.tick}` : stat);
  const equippedItems = state?.inventory.filter((i) => i.equipped) ?? [];

  return (
    <section
      aria-labelledby="pilot-console-title"
      className="rounded-2xl border border-cyan-400/25 bg-slate-950/75 p-4 shadow-[0_0_35px_rgba(8,145,178,0.16)] sm:p-6"
    >
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-cyan-300/80">Live Operations</p>
          <h2 id="pilot-console-title" className="font-display mt-1 text-2xl uppercase text-slate-100">Pilot Console</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <ConsoleTabs
            tab={tab}
            onChange={setTab}
            labels={{
              ops: "Ops",
              inventory: `Gear (${state?.inventory.length ?? 0})`,
              contracts: "Contracts",
            }}
          />
          <button
            type="button"
            onClick={refreshState}
            disabled={busy}
            className="min-h-[44px] rounded-lg border border-slate-700 px-3 py-1.5 text-xs uppercase tracking-[0.2em] text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-50 sm:min-h-0"
          >
            Sync
          </button>
        </div>
      </div>

      {loadStatus === "loading" && !state && <ConsoleSkeleton />}

      {loadStatus === "error" && !state && (
        <div role="alert" className="rounded-xl border border-red-900/50 bg-red-950/20 p-4 text-center">
          <p className="text-sm text-red-200">Couldn&apos;t reach your pilot records.</p>
          <button
            type="button"
            onClick={refreshState}
            className="mt-3 min-h-[44px] rounded-lg border border-red-700/60 px-4 text-xs font-semibold uppercase tracking-[0.2em] text-red-200 transition hover:border-red-500 hover:text-white"
          >
            Retry
          </button>
        </div>
      )}

      {state && (
        <>
          {/* ── OPS TAB ─────────────────────────────────────────────────────── */}
          <div role="tabpanel" id="console-panel-ops" aria-labelledby="console-tab-ops" hidden={tab !== "ops"}>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Callsign"  value={state.callsign}        accent="text-cyan-300" />
              <Stat label="Sector"    value={state.currentSector}   accent="text-slate-100" />
              <Stat label="Level"     value={String(state.level)}   accent="text-amber-300" />
              <Stat key={bumpKey("xp")} bump={bumped.stats.has("xp")} label="XP" value={`${state.xp}/${state.level * 100}`} accent="text-emerald-300" />
              <Stat key={bumpKey("credits")} bump={bumped.stats.has("credits")} label="Credits" value={String(state.credits)} accent="text-cyan-200" />
              <Stat key={bumpKey("fuel")} bump={bumped.stats.has("fuel")} label="Fuel" value={String(state.fuel)} accent="text-sky-300" />
              <Stat key={bumpKey("hull")} bump={bumped.stats.has("hull")} label="Hull" value={`${state.hull}%`} accent={state.hull < 30 ? "text-red-300" : "text-emerald-300"} />
              <Stat
                label="Recharge"
                value={cooldownRemaining > 0 ? `${cooldownRemaining.toFixed(1)}s` : "Ready"}
                accent={cooldownRemaining > 0 ? "text-orange-300" : "text-lime-300"}
              />
            </div>

            {/* Equipped gear strip */}
            {equippedItems.length > 0 && (
              <ul aria-label="Equipped gear" className="mt-3 flex flex-wrap gap-2">
                {equippedItems.map((item) => (
                  <li key={item.id} className={`rounded-full border border-slate-700 px-2 py-0.5 text-[11px] uppercase tracking-[0.15em] ${TIER_COLORS[item.tier]}`}>
                    <span aria-hidden="true">⚙ </span>{item.name}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {actions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  disabled={!canAct}
                  onClick={() => executeAction(action.id)}
                  className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-left transition hover:border-cyan-500/50 hover:bg-slate-900 disabled:opacity-55"
                >
                  <p className="text-sm font-medium text-slate-100">{action.label}</p>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-slate-400">{action.hint}</p>
                </button>
              ))}
            </div>
          </div>

          {/* ── INVENTORY TAB ───────────────────────────────────────────────── */}
          <div role="tabpanel" id="console-panel-inventory" aria-labelledby="console-tab-inventory" hidden={tab !== "inventory"} className="space-y-2">
            {state.inventory.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-400">No gear acquired yet. Complete actions to find drops.</p>
            ) : (
              <>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {state.inventory.map((item) => (
                    <li
                      key={item.id}
                      className={`rounded-xl border p-3 transition ${
                        item.equipped
                          ? "border-cyan-500/50 bg-slate-900"
                          : "border-slate-800 bg-slate-900/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-sm font-medium ${TIER_COLORS[item.tier]}`}>{item.name}</p>
                          <p className="mt-0.5 text-[11px] uppercase tracking-[0.15em] text-slate-400">
                            {TIER_LABELS[item.tier]} {item.type} &nbsp;·&nbsp; +{item.bonusAmt}{BONUS_DESC[item.bonusType]}
                          </p>
                        </div>
                        <GearActions
                          item={item}
                          busy={busy}
                          confirming={confirmDiscardId === item.id}
                          onToggleEquip={() => toggleEquip(item)}
                          onAskDiscard={() => setConfirmDiscardId(item.id)}
                          onCancelDiscard={() => setConfirmDiscardId(null)}
                          onConfirmDiscard={() => discardItem(item)}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="pt-1 text-center text-[11px] text-slate-400">
                  {state.inventory.length}/20 slots &nbsp;·&nbsp; One weapon, armor & engine can be equipped at once
                </p>
              </>
            )}
          </div>

          {/* ── CONTRACTS TAB ───────────────────────────────────────────────── */}
          <div role="tabpanel" id="console-panel-contracts" aria-labelledby="console-tab-contracts" hidden={tab !== "contracts"} className="space-y-3">
            <DailyContracts contracts={dailyContracts} busy={busy} onClaim={claimContract} />
            {missions.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-400">No contracts available.</p>
            ) : (
              missions.map((mission) => (
                <div key={mission.id} className="rounded-xl border border-slate-800/50 bg-slate-900/60 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-100">{mission.title}</p>
                      <p className="mt-1 text-xs text-slate-400">{mission.description}</p>
                    </div>
                    {mission.completed && (
                      <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-emerald-300">
                        Done
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <div
                      role="progressbar"
                      aria-label={`${mission.title} progress`}
                      aria-valuemin={0}
                      aria-valuemax={mission.targetCount}
                      aria-valuenow={mission.currentCount}
                      className="flex-1 rounded-full bg-slate-900/50 p-[3px]"
                    >
                      <div
                        className="h-1.5 rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all"
                        style={{ width: `${Math.min(100, (mission.currentCount / mission.targetCount) * 100)}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-300">
                      {mission.currentCount}/{mission.targetCount}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Rewards: +{mission.rewardXp} XP · +{mission.rewardCredits} credits
                  </p>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* Message log */}
      <p aria-live="polite" className="mt-5 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm text-cyan-200/90">
        {message}
      </p>
    </section>
  );
}

interface ConsoleTabsProps {
  tab: Tab;
  onChange: (tab: Tab) => void;
  labels: Record<Tab, string>;
}

/** WAI-ARIA tabs: arrow keys, Home and End move between tabs (automatic activation). */
function ConsoleTabs({ tab, onChange, labels }: ConsoleTabsProps) {
  const refs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = TABS.indexOf(tab);
    const nextIndex =
      event.key === "ArrowRight" ? (index + 1) % TABS.length
      : event.key === "ArrowLeft" ? (index - 1 + TABS.length) % TABS.length
      : event.key === "Home" ? 0
      : event.key === "End" ? TABS.length - 1
      : null;
    if (nextIndex === null) return;
    event.preventDefault();
    const next = TABS[nextIndex];
    onChange(next);
    refs.current[next]?.focus();
  }

  return (
    <div role="tablist" aria-label="Pilot console sections" onKeyDown={handleKeyDown} className="flex flex-wrap gap-2">
      {TABS.map((t) => {
        const selected = tab === t;
        return (
          <button
            key={t}
            ref={(el) => { refs.current[t] = el; }}
            type="button"
            role="tab"
            id={`console-tab-${t}`}
            aria-selected={selected}
            aria-controls={`console-panel-${t}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t)}
            className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs uppercase tracking-[0.2em] transition sm:min-h-0 ${
              selected
                ? "border border-cyan-500/60 bg-slate-900 text-cyan-200"
                : "border border-slate-700 text-slate-400 hover:text-slate-200"
            }`}
          >
            {labels[t]}
          </button>
        );
      })}
    </div>
  );
}

interface GearActionsProps {
  item: InventoryItem;
  busy: boolean;
  confirming: boolean;
  onToggleEquip: () => void;
  onAskDiscard: () => void;
  onCancelDiscard: () => void;
  onConfirmDiscard: () => void;
}

const GEAR_BUTTON =
  "flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border px-2 text-[11px] uppercase tracking-[0.15em] transition disabled:opacity-50";

function GearActions({ item, busy, confirming, onToggleEquip, onAskDiscard, onCancelDiscard, onConfirmDiscard }: GearActionsProps) {
  if (confirming) {
    return (
      <div role="group" aria-label={`Confirm discarding ${item.name}`} className="flex shrink-0 items-center gap-1.5">
        <span className="text-[11px] text-red-300">Discard?</span>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirmDiscard}
          aria-label={`Yes, discard ${item.name}`}
          className={`${GEAR_BUTTON} border-red-700/60 text-red-300 hover:border-red-500 hover:text-red-200`}
        >
          Yes
        </button>
        <button
          type="button"
          onClick={onCancelDiscard}
          aria-label={`Keep ${item.name}`}
          className={`${GEAR_BUTTON} border-slate-700 text-slate-300 hover:text-white`}
        >
          Keep
        </button>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 gap-1.5">
      <button
        type="button"
        disabled={busy}
        onClick={onToggleEquip}
        className={`${GEAR_BUTTON} ${
          item.equipped
            ? "border-cyan-600/50 text-cyan-300 hover:border-red-500/50 hover:text-red-300"
            : "border-slate-700 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200"
        }`}
      >
        {item.equipped ? "Unequip" : "Equip"}
      </button>
      {!item.equipped && (
        <button
          type="button"
          disabled={busy}
          onClick={onAskDiscard}
          aria-label={`Discard ${item.name}`}
          className={`${GEAR_BUTTON} border-slate-700 text-slate-400 hover:border-red-800/50 hover:text-red-400`}
        >
          <span aria-hidden="true">✕</span>
        </button>
      )}
    </div>
  );
}

function ConsoleSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading pilot records" className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-[66px] rounded-xl border border-slate-800 bg-slate-900/60 motion-safe:animate-pulse" />
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-[62px] rounded-xl border border-slate-800 bg-slate-900/60 motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  );
}

interface StatProps {
  label: string;
  value: string;
  accent: string;
  bump?: boolean;
}

function Stat({ label, value, accent, bump = false }: StatProps) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
      <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label}</p>
      <p className={`mt-1 truncate text-base font-semibold ${accent}`}>
        <span className={`inline-block origin-left ${bump ? "animate-credits-bump" : ""}`}>{value}</span>
      </p>
    </div>
  );
}

interface DailyContractsProps {
  contracts: DailyContractView[];
  busy: boolean;
  onClaim: (contract: DailyContractView) => void;
}

function DailyContracts({ contracts, busy, onClaim }: DailyContractsProps) {
  if (contracts.length === 0) return null;
  return (
    <section aria-labelledby="daily-contracts-heading" className="rounded-xl border border-amber-500/30 bg-amber-950/10 p-3">
      <div className="mb-2 flex items-baseline justify-between">
        <h3 id="daily-contracts-heading" className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">Daily Contracts</h3>
        <p className="text-[11px] text-slate-400">Reset at midnight HKT</p>
      </div>
      <ul className="space-y-2">
        {contracts.map((contract) => (
          <li key={contract.id} className="rounded-lg border border-slate-800/60 bg-slate-900/60 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-100">{contract.name}</p>
                <p className="mt-0.5 text-xs text-slate-400">{contract.description}</p>
              </div>
              {contract.status === "ready" && (
                <button
                  type="button"
                  onClick={() => onClaim(contract)}
                  disabled={busy}
                  aria-label={`Claim ${contract.name}`}
                  className="min-h-[44px] shrink-0 rounded-full border border-amber-400/60 bg-amber-500/20 px-4 text-[11px] font-semibold uppercase tracking-[0.15em] text-amber-200 transition hover:bg-amber-500/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-50"
                >
                  Claim
                </button>
              )}
              {contract.status === "claimed" && (
                <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-emerald-300">
                  Paid
                </span>
              )}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div
                className="flex-1 rounded-full bg-slate-900/50 p-[3px]"
                role="progressbar"
                aria-label={`${contract.name} progress`}
                aria-valuemin={0}
                aria-valuemax={contract.targetCount}
                aria-valuenow={contract.currentCount}
              >
                <div
                  className="h-1.5 rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all"
                  style={{ width: `${Math.min(100, (contract.currentCount / contract.targetCount) * 100)}%` }}
                />
              </div>
              <span className="text-xs text-slate-300">
                {contract.currentCount}/{contract.targetCount}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Rewards: +{contract.rewardXp} XP · +{contract.rewardCredits} credits
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
