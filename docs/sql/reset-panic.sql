-- Reset Panic to 0 for every pilot. Hand-run ONCE at deploy, after PR #18
-- (balance pass) has shipped.
--
-- Why: before #18, stat points could be put into Panic, and Panic did
-- nothing. After #18, Panic raises the chance of TAKING a critical hit
-- (+1.5% per point, up to +15% at 10), and points can no longer go into it.
-- Pilots who allocated Panic would otherwise be punished for it. This clears
-- the penalty; it does not refund the stat points.
--
-- Run it after the deploy, not before: until the new code is live, the old
-- allocate route can still add Panic. Losses after the deploy add +0.25
-- Panic each; if a few fights land between the deploy and this script, the
-- reset also clears those (harmless: at most a fraction of a point).
--
-- Idempotent: a second run matches no rows and changes nothing.

-- ── 1. Preview (read-only) ─────────────────────────────────────────────────
-- Note the total from the first query: step 2 must report the same row count.

SELECT COUNT(*) AS pilots_with_panic
FROM "PilotState"
WHERE panic > 0;

-- Distribution of non-zero Panic (bucketed; >= 10 is the effective cap).
SELECT
  CASE
    WHEN panic < 1  THEN '0 < panic < 1'
    WHEN panic < 5  THEN '1 <= panic < 5'
    WHEN panic < 10 THEN '5 <= panic < 10'
    ELSE                 'panic >= 10'
  END AS bucket,
  COUNT(*)               AS pilots,
  ROUND(MIN(panic)::numeric, 2) AS min_panic,
  ROUND(MAX(panic)::numeric, 2) AS max_panic
FROM "PilotState"
WHERE panic > 0
GROUP BY bucket
ORDER BY MIN(panic);

-- ── 2. Reset ──────────────────────────────────────────────────────────────
-- psql prints "UPDATE <n>". Compare <n> with pilots_with_panic from step 1.
-- If they differ by more than a handful (fights since the preview), stop and
-- ROLLBACK instead of COMMIT, then investigate.

BEGIN;

UPDATE "PilotState"
SET panic = 0
WHERE panic > 0;

-- Check: must return 0 before you commit.
SELECT COUNT(*) AS still_panicked FROM "PilotState" WHERE panic > 0;

COMMIT;
