import { expect, it } from "vitest";
import { POST as battle } from "@/app/api/game/battle/route";
import { POST as fabrication } from "@/app/api/game/fabrication/route";
import { POST as fightPit } from "@/app/api/game/fight-pit/route";
import { POST as underbelly } from "@/app/api/game/underbelly/route";
import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { INT32_MAX } from "@/lib/casino-crash";
import { pitEntryFee } from "@/lib/fight-pit";
import { prisma } from "@/lib/prisma";
import {
  call,
  createPlayer,
  daysAgo,
  describeDb,
  parallel,
  reloadPilot,
  signIn,
  statusCounts,
} from "./harness";

describeDb("fight pit", () => {
  it("20 parallel fights from one snapshot resolve one and take the fee once", async () => {
    const start = 1_000;
    // Motivation for exactly one bout, so no straggler can legitimately fight again.
    const { pilot, session } = await createPlayer({
      credits: start,
      motivation: FIGHT_PIT_BALANCE.MOTIVATION_COST,
      lifeForce: 15,
      xp: 0,
    });
    signIn(session);

    const results = await parallel(20, () => call<{ netCredits: number; won: boolean }>(fightPit));

    const counts = statusCounts(results);
    expect(counts[200]).toBe(1);
    expect(results.every((r) => [200, 400, 409].includes(r.status))).toBe(true);
    const winner = results.find((r) => r.status === 200)!;
    const after = await reloadPilot(pilot.id);
    expect(after.motivation).toBe(0);
    expect(after.credits).toBe(start + winner.body.netCredits);
    if (!winner.body.won) expect(after.credits).toBe(start - pitEntryFee(pilot.level));
  });

  it("refuses a pilot who cannot pay the entry fee", async () => {
    const { pilot, session } = await createPlayer({ credits: 5 });
    signIn(session);

    expect((await call(fightPit)).status).toBe(400);
    const after = await reloadPilot(pilot.id);
    expect(after.credits).toBe(5);
    expect(after.motivation).toBe(pilot.motivation);
  });
});

describeDb("PvP newbie protection", () => {
  it("blocks an attack on a protected pilot and writes nothing", async () => {
    const attacker = await createPlayer({ level: 3, credits: 1_000 });
    const defender = await createPlayer({ level: 2, credits: 1_000 });
    signIn(attacker.session);

    const result = await call(battle, { body: { targetUserId: defender.user.id } });

    expect(result.status).toBe(403);
    expect(String(result.body.error)).toMatch(/newbie protection/i);
    expect(await prisma.battleLog.count()).toBe(0);
    expect((await reloadPilot(attacker.pilot.id)).credits).toBe(1_000);
    expect((await reloadPilot(defender.pilot.id)).credits).toBe(1_000);
  });
});

describeDb("district day-locks", () => {
  it("underbelly answers 403 district_locked to a new account and keeps the stake", async () => {
    const { pilot, session } = await createPlayer({ level: 10, credits: 1_000 });
    signIn(session);

    const result = await call(underbelly, { body: { bet: 100 } });

    expect(result.status).toBe(403);
    expect(result.body.code).toBe("district_locked");
    expect((await reloadPilot(pilot.id)).credits).toBe(1_000);
  });

  it("fabrication answers 403 district_locked to a new account and mines nothing", async () => {
    const { pilot, session } = await createPlayer({ lastFabAt: daysAgo(1) });
    signIn(session);

    const result = await call(fabrication, { body: { action: "mine" } });

    expect(result.status).toBe(403);
    expect(result.body.code).toBe("district_locked");
    expect((await reloadPilot(pilot.id)).ore).toBe(0);
  });

  it("opens both districts once the account is old enough", async () => {
    const { pilot, session } = await createPlayer({
      level: 10,
      credits: 1_000,
      createdAt: daysAgo(20),
      lastFabAt: daysAgo(1),
    });
    signIn(session);

    expect((await call(underbelly, { body: { bet: 100 } })).status).toBe(200);
    expect((await call(fabrication, { body: { action: "mine" } })).status).toBe(200);
    expect((await reloadPilot(pilot.id)).ore).toBeGreaterThan(0);
  });

  it("underbelly caps a win at the Int32 credits column instead of failing", async () => {
    const start = INT32_MAX - 10;
    const { pilot, session } = await createPlayer({ level: 10, credits: start, createdAt: daysAgo(20) });
    signIn(session);

    let won = false;
    for (let i = 0; i < 40 && !won; i++) {
      const result = await call<{ won: boolean; newCredits: number }>(underbelly, { body: { bet: 500 } });
      expect(result.status).toBe(200);
      expect(result.body.newCredits).toBeLessThanOrEqual(INT32_MAX);
      won = result.body.won;
    }

    expect(won).toBe(true);
    expect((await reloadPilot(pilot.id)).credits).toBeLessThanOrEqual(INT32_MAX);
  });
});
