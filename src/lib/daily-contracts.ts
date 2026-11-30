/**
 * Daily contracts: pure selection and progress rules.
 *
 * Each HKT day every pilot gets DAILY_CONTRACTS_PER_DAY contracts drawn
 * deterministically (seeded by pilotId + date) from DAILY_CONTRACT_POOL.
 * They are stored in the existing Mission table under a dated title,
 * `Daily:YYYY-MM-DD:<key>`, so no schema change is needed and yesterday's
 * rows simply stop matching today's prefix.
 *
 * Row semantics: `currentCount` counts progress, `completed` means CLAIMED
 * (paid). A row with currentCount >= targetCount and completed = false is
 * ready to claim.
 */

/** Server-side events that advance a contract. Each is emitted from one route. */
export type ContractAction =
  | "scan" // POST /api/game/action {scan}
  | "patrol" // POST /api/game/action {patrol}
  | "jump" // POST /api/game/action {jump}
  | "mine_belt" // POST /api/game/action {mine}
  | "dig" // POST /api/game/mining
  | "fish" // POST /api/game/fishing (any cast)
  | "smuggle" // POST /api/game/smuggler (successful delivery)
  | "explore" // POST /api/game/exploration
  | "salvage" // POST /api/game/salvage
  | "pit_win" // POST /api/game/fight-pit (won)
  | "study" // POST /api/game/university (one request = one session)
  | "refine" // POST /api/game/refinery
  | "gym" // POST /api/game/gym (one paid training session)
  | "pvp_win"; // POST /api/game/battle (the attacker won)

export interface ContractTemplate {
  key: string;
  action: ContractAction;
  name: string;
  description: string;
  target: number;
  rewardXp: number;
  rewardCredits: number;
}

export const DAILY_CONTRACTS_PER_DAY = 3;

/**
 * OWNER REVIEW: daily contract rewards.
 * Benchmark: one smuggling run (25 motivation) pays roughly 320 credits on
 * average. Each contract pays 150-275 credits and 50-100 XP, so a full day of
 * three is worth about two smuggling runs.
 */
export const DAILY_CONTRACT_POOL: readonly ContractTemplate[] = [
  { key: "scan", action: "scan", name: "Sensor Sweep", description: "Run 10 deep scans.", target: 10, rewardXp: 50, rewardCredits: 150 },
  { key: "patrol", action: "patrol", name: "Perimeter Watch", description: "Complete 5 patrol routes.", target: 5, rewardXp: 80, rewardCredits: 200 },
  { key: "jump", action: "jump", name: "Courier Hops", description: "Make 3 warp jumps.", target: 3, rewardXp: 80, rewardCredits: 200 },
  { key: "belt", action: "mine_belt", name: "Belt Harvest", description: "Mine the belt 5 times from the console.", target: 5, rewardXp: 60, rewardCredits: 175 },
  { key: "dig", action: "dig", name: "Ore Quota", description: "Run 3 asteroid mining shifts.", target: 3, rewardXp: 60, rewardCredits: 200 },
  { key: "fish", action: "fish", name: "Void Angler", description: "Cast 4 lines at the Fishing Hut.", target: 4, rewardXp: 60, rewardCredits: 200 },
  { key: "smuggle", action: "smuggle", name: "Quiet Delivery", description: "Deliver 1 smuggling run without getting caught.", target: 1, rewardXp: 80, rewardCredits: 250 },
  { key: "explore", action: "explore", name: "Charting Run", description: "Launch 1 deep-space expedition.", target: 1, rewardXp: 80, rewardCredits: 200 },
  { key: "salvage", action: "salvage", name: "Scrap Sifter", description: "Salvage 1 wreck.", target: 1, rewardXp: 60, rewardCredits: 250 },
  { key: "pit", action: "pit_win", name: "Pit Champion", description: "Win 1 bout in the Fight Pit.", target: 1, rewardXp: 100, rewardCredits: 275 },
  { key: "study", action: "study", name: "Night Classes", description: "Attend 3 study sessions at the University.", target: 3, rewardXp: 50, rewardCredits: 150 },
  { key: "refine", action: "refine", name: "Refinery Run", description: "Sell ore at the refinery once.", target: 1, rewardXp: 50, rewardCredits: 150 },
  // 3 sessions fit the base 25 gym energy (strength/speed cost 8).
  { key: "gym", action: "gym", name: "Iron Discipline", description: "Complete 3 training sessions at the gym.", target: 3, rewardXp: 50, rewardCredits: 150 },
  { key: "pvp", action: "pvp_win", name: "First Blood", description: "Win 1 battle you start in the Battle Arena.", target: 1, rewardXp: 100, rewardCredits: 275 },
];

/**
 * The contract action a PvP battle earns the attacker, if any. Only fights the
 * pilot starts and wins count; defending is passive, so it never progresses a
 * contract.
 */
export function battleContractAction(winner: string): ContractAction | null {
  return winner === "attacker" ? "pvp_win" : null;
}

export const DAILY_CONTRACT_TITLE_PREFIX = "Daily:";
const TITLE_PREFIX = DAILY_CONTRACT_TITLE_PREFIX;
const TITLE_PATTERN = /^Daily:(\d{4}-\d{2}-\d{2}):([^:]+)$/;

export function dailyContractTitle(dateKey: string, key: string): string {
  return `${TITLE_PREFIX}${dateKey}:${key}`;
}

/** Prefix shared by every daily contract row of one HKT day. */
export function dailyContractDayPrefix(dateKey: string): string {
  return `${TITLE_PREFIX}${dateKey}:`;
}

export function isDailyContractTitle(title: string): boolean {
  return title.startsWith(TITLE_PREFIX);
}

export function parseDailyContractTitle(title: string): { dateKey: string; key: string } | null {
  const match = TITLE_PATTERN.exec(title);
  if (!match) return null;
  return { dateKey: match[1]!, key: match[2]! };
}

/** FNV-1a 32-bit string hash. */
function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: small deterministic PRNG returning floats in [0, 1). */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Today's contracts for a pilot: same pilot + same day always gives the same picks. */
export function pickDailyContracts(
  pilotId: string,
  dateKey: string,
  pool: readonly ContractTemplate[] = DAILY_CONTRACT_POOL,
  count: number = DAILY_CONTRACTS_PER_DAY
): ContractTemplate[] {
  const random = seededRandom(hashSeed(`${pilotId}:${dateKey}`));
  const order = pool.map((_, index) => index);
  const picks = Math.min(count, order.length);
  // Partial Fisher-Yates on a private copy of the indices.
  for (let i = 0; i < picks; i++) {
    const j = i + Math.floor(random() * (order.length - i));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order.slice(0, picks).map((index) => pool[index]!);
}

export function picksForAction(picks: readonly ContractTemplate[], action: string): ContractTemplate[] {
  return picks.filter((template) => template.action === action);
}

interface TitledRow {
  title: string;
}

/** Picks that have no row yet for the given day. */
export function missingDailyTemplates(
  rows: readonly TitledRow[],
  picks: readonly ContractTemplate[],
  dateKey: string
): ContractTemplate[] {
  const titles = new Set(rows.map((r) => r.title));
  return picks.filter((t) => !titles.has(dailyContractTitle(dateKey, t.key)));
}

export type ContractStatus = "in_progress" | "ready" | "claimed";

export function contractStatus(row: { currentCount: number; targetCount: number; completed: boolean }): ContractStatus {
  if (row.completed) return "claimed";
  return row.currentCount >= row.targetCount ? "ready" : "in_progress";
}

export interface DailyContractRow extends TitledRow {
  id: string;
  description: string;
  currentCount: number;
  targetCount: number;
  completed: boolean;
  rewardXp: number;
  rewardCredits: number;
}

/** What the client sees for one of today's contracts. */
export interface DailyContractView {
  id: string;
  key: string;
  name: string;
  description: string;
  currentCount: number;
  targetCount: number;
  rewardXp: number;
  rewardCredits: number;
  status: ContractStatus;
}

/**
 * Today's contracts in pick order. Rows from past days, permanent missions
 * and rows for keys that are not today's picks are hidden.
 */
export function dailyContractViews(
  rows: readonly DailyContractRow[],
  picks: readonly ContractTemplate[],
  dateKey: string
): DailyContractView[] {
  const byTitle = new Map<string, DailyContractRow>();
  for (const r of rows) {
    const existing = byTitle.get(r.title);
    // A claimed copy wins, so a paid contract never shows as claimable.
    if (!existing || (r.completed && !existing.completed)) byTitle.set(r.title, r);
  }

  return picks.flatMap((template) => {
    const r = byTitle.get(dailyContractTitle(dateKey, template.key));
    if (!r) return [];
    return [
      {
        id: r.id,
        key: template.key,
        name: template.name,
        description: r.description,
        currentCount: Math.min(r.currentCount, r.targetCount),
        targetCount: r.targetCount,
        rewardXp: r.rewardXp,
        rewardCredits: r.rewardCredits,
        status: contractStatus(r),
      },
    ];
  });
}
