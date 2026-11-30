import { expect, it } from "vitest";
import { POST as bank } from "@/app/api/game/bank/route";
import { GET as listContracts, POST as claimContract } from "@/app/api/game/contracts/route";
import { INT32_MAX } from "@/lib/casino-crash";
import { DAILY_CONTRACT_POOL, dailyContractTitle } from "@/lib/daily-contracts";
import { EMAIL_VERIFICATION_CUTOFF } from "@/lib/email-verification";
import { hktDateKey } from "@/lib/hkt";
import { prisma } from "@/lib/prisma";
import { call, createPlayer, describeDb, parallel, reloadPilot, signIn, statusCounts } from "./harness";

describeDb("bank transfer", () => {
  it("refuses an unverified sender with 403 and moves nothing", async () => {
    // Accounts created before the cutoff are grandfathered as verified, so this one is created after it.
    const createdAt = new Date(Math.max(Date.now(), EMAIL_VERIFICATION_CUTOFF.getTime() + 60_000));
    const sender = await createPlayer({ credits: 1_000 }, { verified: false, createdAt });
    const recipient = await createPlayer({ credits: 0 });
    signIn(sender.session);

    const result = await call(bank, {
      body: { action: "transfer", amount: 100, recipientCallsign: recipient.pilot.callsign },
    });

    expect(result.status).toBe(403);
    expect(result.body.code).toBe("email_unverified");
    expect((await reloadPilot(sender.pilot.id)).credits).toBe(1_000);
    expect((await reloadPilot(recipient.pilot.id)).credits).toBe(0);
  });

  it("20 parallel transfers cannot overdraw the sender", async () => {
    const sender = await createPlayer({ credits: 1_000 });
    const recipient = await createPlayer({ credits: 0 });
    signIn(sender.session);

    const results = await parallel(20, () =>
      call(bank, { body: { action: "transfer", amount: 300, recipientCallsign: recipient.pilot.callsign } })
    );

    expect(statusCounts(results)).toEqual({ 200: 3, 400: 17 });
    expect((await reloadPilot(sender.pilot.id)).credits).toBe(100);
    expect((await reloadPilot(recipient.pilot.id)).credits).toBe(900);
  });
});

describeDb("daily contracts", () => {
  async function readyContract(pilotId: string) {
    const contract = await prisma.mission.findFirstOrThrow({
      where: { pilotId, title: { startsWith: "Daily:" } },
    });
    return prisma.mission.update({ where: { id: contract.id }, data: { currentCount: contract.targetCount } });
  }

  it("20 parallel claims of one contract pay once", async () => {
    const { pilot, session } = await createPlayer({ credits: 1_000, xp: 0 });
    signIn(session);
    expect((await call(listContracts, { method: "GET" })).status).toBe(200);
    const contract = await readyContract(pilot.id);

    const results = await parallel(20, () => call(claimContract, { body: { missionId: contract.id } }));

    expect(statusCounts(results)[200]).toBe(1);
    expect(results.every((r) => r.status === 200 || r.status === 409)).toBe(true);
    const after = await reloadPilot(pilot.id);
    expect(after.credits).toBe(1_000 + contract.rewardCredits);
    expect((await prisma.mission.findUniqueOrThrow({ where: { id: contract.id } })).completed).toBe(true);
  });

  it("caps a claim at the Int32 credits column instead of failing", async () => {
    const { pilot, session } = await createPlayer({ credits: INT32_MAX - 10 });
    signIn(session);
    expect((await call(listContracts, { method: "GET" })).status).toBe(200);
    const contract = await readyContract(pilot.id);

    expect((await call(claimContract, { body: { missionId: contract.id } })).status).toBe(200);
    expect((await reloadPilot(pilot.id)).credits).toBe(INT32_MAX);
    expect((await prisma.mission.findUniqueOrThrow({ where: { id: contract.id } })).completed).toBe(true);
  });

  it("refuses yesterday's completed contract", async () => {
    const { pilot, session } = await createPlayer({ credits: 1_000 });
    signIn(session);
    const yesterday = hktDateKey(new Date(Date.now() - 86_400_000));
    const template = DAILY_CONTRACT_POOL[0];
    const stale = await prisma.mission.create({
      data: {
        pilotId: pilot.id,
        title: dailyContractTitle(yesterday, template.key),
        description: template.description,
        targetCount: template.target,
        currentCount: template.target,
        rewardXp: template.rewardXp,
        rewardCredits: template.rewardCredits,
      },
    });

    const result = await call(claimContract, { body: { missionId: stale.id } });

    expect(result.status).toBe(404);
    expect((await reloadPilot(pilot.id)).credits).toBe(1_000);
    expect((await prisma.mission.findUniqueOrThrow({ where: { id: stale.id } })).completed).toBe(false);
  });
});
