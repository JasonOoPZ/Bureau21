import {
  BLACKJACK_MAX_BET,
  BLACKJACK_MIN_BET,
  applyDouble,
  applyHit,
  applyInsurance,
  applySplit,
  applyStand,
  liveResponse,
  startHand,
  totalWagered,
  type GameState,
  type Settlement,
  type StepResult,
} from "@/lib/blackjack";
import { INT32_MAX } from "@/lib/casino-crash";
import { prisma } from "@/lib/prisma";
import { Prisma, type BlackjackHand } from "@prisma/client";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

/**
 * Blackjack -- hands live in `BlackjackHand`, so any serverless instance can
 * act on a hand another instance dealt.
 *
 * Guarantees:
 *   - a partial unique index allows one `status = 'active'` hand per pilot, so
 *     parallel deals cannot open (and debit the pilot for) two hands;
 *   - every action is one transaction that first claims the hand with
 *     `UPDATE ... WHERE id = ? AND version = ? AND status = 'active'`, then
 *     takes any extra wager and pays any payout. A duplicate or racing request
 *     loses the claim and changes nothing, so a hand is settled exactly once;
 *   - the shoe and the dealer's hole card never leave the server while the
 *     hand is active.
 *
 * Game rules live in `@/lib/blackjack`.
 */

const STATUS_ACTIVE = "active";
const STATUS_SETTLED = "settled";
const STATUS_FORFEITED = "forfeited";
/** A live hand untouched for this long may be replaced (and forfeited) by a new deal. */
const ABANDONED_HAND_MS = 60_000;
/** A live hand untouched for this long is forfeited on the pilot's next request of any kind. */
const EXPIRED_HAND_MS = 30 * 60_000;

const BUSY_MESSAGE = "Previous action is still resolving.";

const handSchema = z.object({
  cards: z.array(z.string()),
  bet: z.number().int().nonnegative(),
  doubled: z.boolean(),
  fromSplitAces: z.boolean(),
  stood: z.boolean(),
  busted: z.boolean(),
});
const cardsSchema = z.array(z.string());

const bodySchema = z.object({
  action: z.string(),
  bet: z.unknown().optional(),
  choice: z.unknown().optional(),
});

/** Aborts the action's transaction and answers with this status and message. */
class ActionRejected extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ActionRejected";
  }
}

function toState(row: BlackjackHand): GameState {
  return {
    shoe: cardsSchema.parse(row.shoe ?? []),
    hands: z.array(handSchema).parse(row.hands),
    activeHandIndex: row.activeHandIndex,
    dealer: cardsSchema.parse(row.dealer),
    baseBet: row.baseBet,
    insuranceBet: row.insuranceBet,
    phase: "player_turn",
    insuranceDecided: row.insuranceDecided,
  };
}

function stateColumns(state: GameState, settled: boolean) {
  return {
    hands: state.hands as unknown as Prisma.InputJsonValue,
    dealer: state.dealer,
    activeHandIndex: state.activeHandIndex,
    insuranceBet: state.insuranceBet,
    insuranceDecided: state.insuranceDecided,
    // The shoe is only needed while the hand is live.
    shoe: settled ? Prisma.DbNull : state.shoe,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function isIdle(row: BlackjackHand, limitMs: number, now: Date): boolean {
  return now.getTime() - row.updatedAt.getTime() >= limitMs;
}

/* ── Money ─────────────────────────────────────────────────────────────── */

async function debit(tx: Prisma.TransactionClient, pilotId: string, amount: number, message: string): Promise<void> {
  const debited = await tx.pilotState.updateMany({
    where: { id: pilotId, credits: { gte: amount } },
    data: { credits: { decrement: amount } },
  });
  if (debited.count === 0) throw new ActionRejected(message, 400);
}

async function credit(tx: Prisma.TransactionClient, pilotId: string, amount: number): Promise<void> {
  if (amount <= 0) return;
  const credited = await tx.pilotState.updateMany({
    where: { id: pilotId, credits: { lte: INT32_MAX - amount } },
    data: { credits: { increment: amount } },
  });
  if (credited.count === 0) {
    // Balance too close to the Int column limit: saturate instead of failing the settlement.
    await tx.pilotState.updateMany({ where: { id: pilotId }, data: { credits: INT32_MAX } });
  }
}

async function logBet(tx: Prisma.TransactionClient, pilotId: string, state: GameState, payout: number): Promise<void> {
  const wagered = totalWagered(state);
  await tx.casinoBet.create({
    data: { pilotId, game: "blackjack", bet: wagered, payout, net: payout - wagered },
  });
}

async function readCredits(tx: Prisma.TransactionClient, pilotId: string): Promise<number> {
  const pilot = await tx.pilotState.findUnique({ where: { id: pilotId }, select: { credits: true } });
  return pilot?.credits ?? 0;
}

/**
 * Closes an abandoned hand as a loss (its wagers were already taken). Throws
 * ActionRejected when another request touched the hand first.
 */
async function forfeitHand(tx: Prisma.TransactionClient, row: BlackjackHand, now: Date): Promise<void> {
  const claimed = await tx.blackjackHand.updateMany({
    where: { id: row.id, version: row.version, status: STATUS_ACTIVE },
    data: { status: STATUS_FORFEITED, version: { increment: 1 }, settledAt: now, payout: 0, shoe: Prisma.DbNull },
  });
  if (claimed.count !== 1) throw new ActionRejected(BUSY_MESSAGE, 409);
  await logBet(tx, row.pilotId, toState(row), 0);
  console.warn(
    `[blackjack] forfeited abandoned hand ${row.id} of pilot ${row.pilotId}: idle since ${row.updatedAt.toISOString()}, wager ${row.baseBet}`
  );
}

function findActiveHand(db: Prisma.TransactionClient, pilotId: string): Promise<BlackjackHand | null> {
  return db.blackjackHand.findFirst({ where: { pilotId, status: STATUS_ACTIVE } });
}

/* ── Request plumbing ──────────────────────────────────────────────────── */

/**
 * requireUser (401, or 403 for a suspended flag) plus the pilot id. Pass a
 * throttle scope on state-changing methods (in-memory per-user cap; every
 * balance write here is already guarded, this only caps request floods).
 */
async function requirePilotId(
  throttleScope?: string,
  maxPerMinute?: number
): Promise<{ pilotId: string } | { response: NextResponse | Response }> {
  const auth = await requireUser();
  if (!auth.ok) return { response: auth.response };
  const userId = auth.userId;
  if (throttleScope) {
    const limited = throttleUser(throttleScope, userId, maxPerMinute);
    if (limited) return { response: limited };
  }

  const pilot = await prisma.pilotState.findUnique({ where: { userId }, select: { id: true } });
  if (!pilot) return { response: NextResponse.json({ error: "Pilot not found." }, { status: 404 }) };
  return { pilotId: pilot.id };
}

/** Runs one action transaction and maps its rejections to responses. */
async function runAction(fn: (tx: Prisma.TransactionClient) => Promise<Record<string, unknown>>): Promise<NextResponse> {
  try {
    return NextResponse.json(await prisma.$transaction(fn));
  } catch (err) {
    if (err instanceof ActionRejected) return NextResponse.json({ error: err.message }, { status: err.status });
    // Second active hand for the pilot (parallel deals): refused by the partial unique index.
    if (isUniqueViolation(err)) {
      return NextResponse.json({ error: "Finish your current hand first." }, { status: 409 });
    }
    throw err;
  }
}

/* ── DEAL ──────────────────────────────────────────────────────────────── */

async function handleDeal(pilotId: string, bet: unknown): Promise<NextResponse> {
  if (typeof bet !== "number" || !Number.isInteger(bet) || bet < BLACKJACK_MIN_BET || bet > BLACKJACK_MAX_BET) {
    return NextResponse.json({ error: "Invalid bet." }, { status: 400 });
  }

  return runAction(async (tx) => {
    const now = new Date();
    // A live hand is never silently overwritten (that forfeited its wager on a
    // double-click). It must be played out, unless it has been abandoned.
    const previous = await findActiveHand(tx, pilotId);
    let reusableShoe: string[] | null = null;
    if (previous) {
      if (!isIdle(previous, ABANDONED_HAND_MS, now)) throw new ActionRejected("Finish your current hand first.", 409);
      reusableShoe = toState(previous).shoe;
      await forfeitHand(tx, previous, now);
    }

    await debit(tx, pilotId, bet, "Not enough credits.");
    const step = startHand(bet, reusableShoe);
    const settled = step.settlement !== null;
    await tx.blackjackHand.create({
      data: {
        pilotId,
        baseBet: bet,
        status: settled ? STATUS_SETTLED : STATUS_ACTIVE,
        settledAt: settled ? now : null,
        payout: step.settlement?.payout ?? 0,
        ...stateColumns(step.state, settled),
      },
    });
    if (step.settlement) return settle(tx, pilotId, step.state, step.settlement);
    return liveResponse(step.state, await readCredits(tx, pilotId), step.view);
  });
}

async function settle(tx: Prisma.TransactionClient, pilotId: string, state: GameState, settlement: Settlement) {
  await credit(tx, pilotId, settlement.payout);
  await logBet(tx, pilotId, state, settlement.payout);
  return settlement.body;
}

/* ── INSURANCE / HIT / STAND / DOUBLE / SPLIT ──────────────────────────── */

type Step = (state: GameState) => StepResult;

/**
 * Loads the pilot's active hand, applies `step`, and commits the result with a
 * compare-and-swap on the hand's version together with any extra wager and payout.
 */
async function handlePlay(pilotId: string, step: Step): Promise<NextResponse> {
  const row = await findActiveHand(prisma, pilotId);
  if (!row) return NextResponse.json({ error: "No active game." }, { status: 400 });

  const now = new Date();
  if (isIdle(row, EXPIRED_HAND_MS, now)) {
    const forfeited = await runAction(async (tx) => {
      await forfeitHand(tx, row, now);
      return {};
    });
    if (!forfeited.ok) return forfeited;
    return NextResponse.json({ error: "Your hand expired and was forfeited." }, { status: 400 });
  }

  const result = step(toState(row));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  const { state, settlement } = result;
  const settled = settlement !== null;

  return runAction(async (tx) => {
    const claimed = await tx.blackjackHand.updateMany({
      where: { id: row.id, version: row.version, status: STATUS_ACTIVE },
      data: {
        ...stateColumns(state, settled),
        version: { increment: 1 },
        ...(settled ? { status: STATUS_SETTLED, settledAt: now, payout: settlement.payout } : {}),
      },
    });
    if (claimed.count !== 1) throw new ActionRejected(BUSY_MESSAGE, 409);

    if (result.charge > 0) await debit(tx, pilotId, result.charge, result.chargeError);
    if (settlement) return settle(tx, pilotId, state, settlement);
    return liveResponse(state, await readCredits(tx, pilotId), result.view);
  });
}

const PLAY_ACTIONS: Record<string, (choice: unknown) => Step> = {
  insurance: (choice) => (state) => applyInsurance(state, choice === "yes"),
  hit: () => (state) => applyHit(state),
  stand: () => (state) => applyStand(state),
  double: () => (state) => applyDouble(state),
  split: () => (state) => applySplit(state),
};

/** A hand is several requests (deal, hits, stand), so allow more than the default 30/min. */
const BLACKJACK_MAX_PER_MINUTE = 90;

export async function POST(request: Request) {
  const auth = await requirePilotId("blackjack", BLACKJACK_MAX_PER_MINUTE);
  if ("response" in auth) return auth.response;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  const { action, bet, choice } = parsed.data;

  if (action === "deal") return handleDeal(auth.pilotId, bet);
  const play = Object.hasOwn(PLAY_ACTIONS, action) ? PLAY_ACTIONS[action] : undefined;
  if (!play) return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  return handlePlay(auth.pilotId, play(choice));
}
