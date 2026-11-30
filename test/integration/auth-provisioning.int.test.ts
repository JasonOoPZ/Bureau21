import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { expect, it } from "vitest";
import { POST as resetPassword } from "@/app/api/auth/reset-password/route";
import { GET as gameState } from "@/app/api/game/state/route";
import { prisma } from "@/lib/prisma";
import { starterGearItems } from "@/lib/starter-gear";
import { asUser, call, createPilot, createUser, describeDb, parallel, statusCounts } from "./harness";

const RESETS = 8;

describeDb("reset-password", () => {
  it("a reset token works once under parallel use", async () => {
    const user = await createUser({ data: { hashedPassword: "old-hash" } });
    const rawToken = randomBytes(32).toString("hex");
    await prisma.passwordResetToken.create({
      data: {
        email: user.email!,
        tokenHash: createHash("sha256").update(rawToken).digest("hex"),
        expires: new Date(Date.now() + 15 * 60_000),
      },
    });

    // Distinct client IPs keep the per-IP+email limiter (5 / 15 min) out of the way.
    const results = await parallel(RESETS, (i) =>
      call(resetPassword, {
        body: { email: user.email, token: rawToken, password: `new-password-${i}` },
        headers: { "x-real-ip": `10.0.0.${i + 1}` },
      })
    );

    expect(statusCounts(results)).toEqual({ 200: 1, 400: RESETS - 1 });
    const winner = results.findIndex((r) => r.status === 200);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(await bcrypt.compare(`new-password-${winner}`, after.hashedPassword!)).toBe(true);
    expect(await prisma.passwordResetToken.count({ where: { email: user.email! } })).toBe(0);
  });

  it("refuses an expired token and keeps the password", async () => {
    const user = await createUser({ data: { hashedPassword: "old-hash" } });
    const rawToken = randomBytes(32).toString("hex");
    await prisma.passwordResetToken.create({
      data: {
        email: user.email!,
        tokenHash: createHash("sha256").update(rawToken).digest("hex"),
        expires: new Date(Date.now() - 1_000),
      },
    });

    const result = await call(resetPassword, {
      body: { email: user.email, token: rawToken, password: "new-password" },
    });

    expect(result.status).toBe(400);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).hashedPassword).toBe("old-hash");
  });
});

describeDb("starter gear on pilot creation", () => {
  const starterNames = starterGearItems().map((item) => item.name).sort();

  it("20 concurrent first loads create one pilot with the starter gear once", async () => {
    const user = await createUser({ name: "Rookie" });
    const session = { id: user.id, name: user.name };

    const results = await parallel(20, () => asUser(session, () => call(gameState, { method: "GET" })));

    expect(statusCounts(results)).toEqual({ 200: 20 });
    const pilots = await prisma.pilotState.findMany({ where: { userId: user.id }, include: { inventory: true } });
    expect(pilots).toHaveLength(1);
    const gear = pilots[0].inventory;
    expect(gear.map((item) => item.name).sort()).toEqual(starterNames);
    expect(gear.every((item) => item.equipped)).toBe(true);
  });

  it("never regrants gear to an existing pilot", async () => {
    const user = await createUser();
    const pilot = await createPilot(user);

    const result = await asUser({ id: user.id, name: user.name }, () => call(gameState, { method: "GET" }));

    expect(result.status).toBe(200);
    expect(await prisma.inventoryItem.count({ where: { pilotId: pilot.id } })).toBe(0);
  });
});
