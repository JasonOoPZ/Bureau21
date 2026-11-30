-- !! THIS FILE WRITES. !!
-- Run it only after reading the output of
-- scripts/audit/11_multiple_equipped_per_slot.sql.
--
-- What it does: for every pilot with more than one item equipped in the same
-- slot (InventoryItem "type"), the NEWEST equipped item (latest createdAt,
-- then highest id) stays equipped and every other one is set to
-- equipped = false. No item is deleted, no stat or balance changes. Combat
-- already counted only one item per slot, so the player loses nothing they
-- were using except, possibly, which of the duplicates was counted.
--
-- It ends in ROLLBACK, so as shipped it is a dry run: it prints what it would
-- do and changes nothing. Change the last line to COMMIT to apply it.
-- Run:  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/audit/fixes/unequip_extra_per_slot.sql
-- Safe to run again: a second run finds nothing to do.
-- Must run BEFORE the 20261201000000_seasons_and_equip_slot migration, which
-- refuses to run while any slot has two equipped items.

BEGIN;

CREATE TEMP TABLE extra_equipped ON COMMIT DROP AS
SELECT r."id" AS item_id, r."pilotId" AS pilot_id, r."type" AS slot, r."name", r."createdAt"
FROM (
  SELECT i."id", i."pilotId", i."type", i."name", i."createdAt",
         row_number() OVER (PARTITION BY i."pilotId", i."type"
                            ORDER BY i."createdAt" DESC, i."id" DESC) AS rn
  FROM "InventoryItem" i
  WHERE i."equipped"
) r
WHERE r.rn > 1;

UPDATE "InventoryItem" i
SET "equipped" = false
FROM extra_equipped e
WHERE i."id" = e.item_id
  AND i."equipped";

-- What was unequipped.
SELECT p."callsign", e.slot, e."name", e."createdAt", e.item_id
FROM extra_equipped e
JOIN "PilotState" p ON p."id" = e.pilot_id
ORDER BY p."callsign", e.slot, e."createdAt" DESC;

-- Must return no rows. If it does, an equip landed during the run: run again.
SELECT "pilotId", "type", count(*) AS still_equipped
FROM "InventoryItem"
WHERE "equipped"
GROUP BY "pilotId", "type"
HAVING count(*) > 1;

ROLLBACK;
