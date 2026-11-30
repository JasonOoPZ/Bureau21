-- READ-ONLY. SELECT statements only; safe to run against production.
-- Run:  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/audit/11_multiple_equipped_per_slot.sql
-- (or paste into the Neon SQL editor). See scripts/audit/README.md.
--
-- Pilots with more than one item equipped in the same slot (InventoryItem
-- "type"). The old equip race could leave two weapons equipped; combat only
-- ever counted one of them (oneEquippedPerType). The seasons migration adds a
-- unique index that allows one equipped item per slot and REFUSES TO RUN while
-- any row below exists. Clear them first with
-- scripts/audit/fixes/unequip_extra_per_slot.sql: it keeps the item marked
-- `stays equipped` (the newest) and unequips the others. Nothing is deleted.

WITH ranked AS (
  SELECT i."id", i."pilotId", i."type", i."name", i."tier", i."bonusType", i."bonusAmt", i."createdAt",
         row_number() OVER (PARTITION BY i."pilotId", i."type"
                            ORDER BY i."createdAt" DESC, i."id" DESC) AS rn,
         count(*) OVER (PARTITION BY i."pilotId", i."type") AS equipped_in_slot
  FROM "InventoryItem" i
  WHERE i."equipped"
)
SELECT p."callsign", r."type" AS slot, r.equipped_in_slot,
       CASE WHEN r.rn = 1 THEN 'stays equipped' ELSE 'unequipped by the fix' END AS fate,
       r."name", r."tier", r."bonusType", r."bonusAmt", r."createdAt", r."id" AS item_id
FROM ranked r
JOIN "PilotState" p ON p."id" = r."pilotId"
WHERE r.equipped_in_slot > 1
ORDER BY p."callsign", r."type", r.rn;

-- Summary: how many slots and items are affected.
SELECT count(*) AS slots_with_extra_items,
       coalesce(sum(n - 1), 0) AS items_the_fix_will_unequip
FROM (
  SELECT count(*) AS n
  FROM "InventoryItem"
  WHERE "equipped"
  GROUP BY "pilotId", "type"
  HAVING count(*) > 1
) s;
