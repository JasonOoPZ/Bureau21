import { expect, it } from "vitest";
import { POST as equip } from "@/app/api/game/inventory/equip/route";
import { POST as pawn } from "@/app/api/game/pawn-shop/route";
import { prisma } from "@/lib/prisma";
import { pawnValue } from "@/lib/pawn";
import { call, createItem, createPlayer, describeDb, parallel, reloadPilot, signIn, statusCounts } from "./harness";

describeDb("pawn shop", () => {
  it.each([
    ["free starter gear", { name: "Standard Baton", type: "weapon", bonusAmt: 3 }],
    ["a special card", { name: "God Card", type: "special", bonusType: "special", bonusAmt: 0 }],
    ["vendor-unsold gear", { name: "SpecOps Railpistol", type: "weapon", bonusAmt: 105 }],
    ["an unknown item", { name: "Mystery Box", type: "weapon" }],
  ])("refuses %s and changes nothing", async (_label, item) => {
    const { pilot, session } = await createPlayer();
    signIn(session);
    const row = await createItem(pilot.id, item);

    const result = await call(pawn, { body: { itemId: row.id } });

    expect(result.status).toBe(400);
    expect(await prisma.inventoryItem.findUnique({ where: { id: row.id } })).not.toBeNull();
    expect((await reloadPilot(pilot.id)).credits).toBe(pilot.credits);
  });

  it("20 parallel pawns of one item pay once and delete it once", async () => {
    const { pilot, session } = await createPlayer({ credits: 1_000 });
    signIn(session);
    const row = await createItem(pilot.id, { name: "Stun Rod MK-I", bonusAmt: 10 });
    const value = pawnValue(row);
    expect(value).toBeGreaterThan(0);

    const results = await parallel(20, () => call(pawn, { body: { itemId: row.id } }));

    expect(statusCounts(results)[200]).toBe(1);
    expect(results.every((r) => r.status === 200 || r.status === 400)).toBe(true);
    expect((await reloadPilot(pilot.id)).credits).toBe(1_000 + value!);
    expect(await prisma.inventoryItem.count({ where: { pilotId: pilot.id } })).toBe(0);
  });

  it("refuses an equipped item", async () => {
    const { pilot, session } = await createPlayer();
    signIn(session);
    const row = await createItem(pilot.id, { name: "Stun Rod MK-I", equipped: true });

    expect((await call(pawn, { body: { itemId: row.id } })).status).toBe(400);
    expect((await reloadPilot(pilot.id)).credits).toBe(pilot.credits);
  });
});

describeDb("equip", () => {
  it("20 parallel equips of two same-type items leave exactly one equipped", async () => {
    const { pilot, session } = await createPlayer();
    signIn(session);
    const a = await createItem(pilot.id, { name: "B21 Sidearm" });
    const b = await createItem(pilot.id, { name: "Stun Rod MK-I" });

    const results = await parallel(20, (i) => call(equip, { body: { itemId: i % 2 ? a.id : b.id, equip: true } }));

    expect(statusCounts(results)).toEqual({ 200: 20 });
    const equipped = await prisma.inventoryItem.findMany({ where: { pilotId: pilot.id, type: "weapon", equipped: true } });
    expect(equipped).toHaveLength(1);
  });

  it("refuses another pilot's item", async () => {
    const owner = await createPlayer();
    const other = await createPlayer();
    const item = await createItem(owner.pilot.id);
    signIn(other.session);

    expect((await call(equip, { body: { itemId: item.id, equip: true } })).status).toBe(404);
    expect((await prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } })).equipped).toBe(false);
  });

  it("answers 401 without a session", async () => {
    expect((await call(equip, { body: { itemId: "x", equip: true } })).status).toBe(401);
  });
});
