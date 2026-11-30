import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { starterGearItems } from "@/lib/starter-gear";

// The backfill SQL hard-codes the starter gear; fail if it drifts from the code that grants it.
describe("docs/sql/backfill-starter-gear.sql", () => {
  const sql = readFileSync(join(process.cwd(), "docs/sql/backfill-starter-gear.sql"), "utf8");

  it.each(starterGearItems().map((item) => [item.name, item] as const))("inserts %s with the granted stats", (_name, item) => {
    expect(sql).toContain(`('${item.name}',`);
    const row = `'${item.name}',\\s*'${item.type}',\\s*'${item.bonusType}',\\s*${item.bonusAmt}\\)`;
    expect(sql).toMatch(new RegExp(row));
  });
});
