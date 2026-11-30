-- Backfill: give pilots created before starter gear shipped (PR #14) the
-- Standard Baton and Trainee Vest. Run by hand against production AFTER #14 deploys.
-- Idempotent: a pilot who already owns the item by name is skipped, so re-running is safe.
-- It never unequips anything: the item is equipped only if the pilot has nothing
-- equipped in that slot. Values must match src/lib/starter-gear.ts (a test checks this).

-- 1) Read-only preview: how many rows each part would insert.
SELECT g.name,
       COUNT(*) FILTER (WHERE NOT EXISTS (
         SELECT 1 FROM "InventoryItem" i WHERE i."pilotId" = p."id" AND i."name" = g.name)) AS would_insert,
       COUNT(*) FILTER (WHERE NOT EXISTS (
         SELECT 1 FROM "InventoryItem" i WHERE i."pilotId" = p."id" AND i."name" = g.name)
         AND NOT EXISTS (
         SELECT 1 FROM "InventoryItem" e WHERE e."pilotId" = p."id" AND e."type" = g.type AND e."equipped")) AS would_equip
FROM "PilotState" p
CROSS JOIN (VALUES ('Standard Baton', 'weapon'), ('Trainee Vest', 'armor')) AS g(name, type)
GROUP BY g.name;

-- 2) The backfill. Review the preview first, then run this block on its own.
BEGIN;
INSERT INTO "InventoryItem" ("id", "pilotId", "name", "type", "tier", "bonusType", "bonusAmt", "equipped", "createdAt")
SELECT gen_random_uuid()::text, p."id", g.name, g.type, 1, g.bonus_type, g.bonus_amt,
       NOT EXISTS (SELECT 1 FROM "InventoryItem" e
                   WHERE e."pilotId" = p."id" AND e."type" = g.type AND e."equipped"),
       NOW()
FROM "PilotState" p
CROSS JOIN (VALUES ('Standard Baton', 'weapon', 'atk', 3),
                   ('Trainee Vest',   'armor',  'def', 3)) AS g(name, type, bonus_type, bonus_amt)
WHERE NOT EXISTS (SELECT 1 FROM "InventoryItem" i WHERE i."pilotId" = p."id" AND i."name" = g.name);
-- The row count printed above should equal the preview's would_insert total. If not: ROLLBACK;
COMMIT;
