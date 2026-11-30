import { expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createItem, createPlayer, describeDb, fileDatabaseUrl, runSqlFile } from "./harness";
import { prismaCli } from "./setup/database";

const BACKFILL = "docs/sql/backfill-starter-gear.sql";
const RESET_PANIC = "docs/sql/reset-panic.sql";

async function inventorySnapshot() {
  const rows = await prisma.inventoryItem.findMany({
    select: { id: true, pilotId: true, name: true, type: true, equipped: true },
    orderBy: [{ pilotId: "asc" }, { name: "asc" }],
  });
  return rows;
}

describeDb("hand-run SQL scripts against a seeded database", () => {
  it("backfill-starter-gear.sql grants missing gear once, never unequips, and is idempotent", async () => {
    const bare = await createPlayer();
    const geared = await createPlayer();
    await createItem(geared.pilot.id, { name: "Standard Baton", bonusAmt: 3, equipped: true });
    await createItem(geared.pilot.id, { name: "Trainee Vest", type: "armor", bonusType: "def", bonusAmt: 3, equipped: true });
    const armed = await createPlayer();
    const sidearm = await createItem(armed.pilot.id, { name: "B21 Sidearm", equipped: true });

    runSqlFile(BACKFILL);
    const first = await inventorySnapshot();

    const byPilot = (pilotId: string) => first.filter((row) => row.pilotId === pilotId);
    expect(byPilot(bare.pilot.id).map((r) => [r.name, r.equipped])).toEqual([
      ["Standard Baton", true],
      ["Trainee Vest", true],
    ]);
    expect(byPilot(geared.pilot.id)).toHaveLength(2);
    // The armed pilot keeps the sidearm equipped; the baton arrives unequipped.
    expect(byPilot(armed.pilot.id).map((r) => [r.name, r.equipped])).toEqual([
      ["B21 Sidearm", true],
      ["Standard Baton", false],
      ["Trainee Vest", true],
    ]);
    expect(first.find((r) => r.id === sidearm.id)?.equipped).toBe(true);

    runSqlFile(BACKFILL);
    expect(await inventorySnapshot()).toEqual(first);
  });

  it("reset-panic.sql zeroes Panic only and is idempotent", async () => {
    const panicked = await createPlayer({ panic: 7.25, strength: 9 });
    const calm = await createPlayer({ panic: 0, strength: 4 });

    runSqlFile(RESET_PANIC);
    const first = await prisma.pilotState.findMany({ select: { id: true, panic: true, strength: true }, orderBy: { id: "asc" } });
    expect(first.find((p) => p.id === panicked.pilot.id)).toMatchObject({ panic: 0, strength: 9 });
    expect(first.find((p) => p.id === calm.pilot.id)).toMatchObject({ panic: 0, strength: 4 });

    runSqlFile(RESET_PANIC);
    expect(
      await prisma.pilotState.findMany({ select: { id: true, panic: true, strength: true }, orderBy: { id: "asc" } })
    ).toEqual(first);
  });
});

describeDb("migrations", () => {
  it("the migrated database matches schema.prisma (no drift)", () => {
    const url = fileDatabaseUrl();
    // --exit-code: 0 = no difference, 2 = drift (execFileSync throws on non-zero).
    const output = prismaCli(
      ["migrate", "diff", "--from-url", url, "--to-schema-datamodel", "prisma/schema.prisma", "--exit-code"],
      url
    );
    expect(output).toMatch(/no difference detected/i);
  });
});
