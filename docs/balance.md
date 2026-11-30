# Bureau 21 balance pass

Every number below lives in one file: **`src/lib/balance.ts`**. Change it
there and run `npx vitest run`: the edge, parity, gym and simulation tests
say if a number left its target band.

## 1. Before / after

### Station actions (`src/app/api/game/action/route.ts`)

| Knob | Before | After |
|---|---|---|
| Scan fuel cost | 0 (free every 2s) | 1 fuel with 40% chance (`SCAN_BALANCE.FUEL_BURN_CHANCE`), needs 1 fuel in the tank |
| Scans per full tank (10 fuel) | unlimited | 25 on average |
| Sustained scan rate | 30/min | ~5/min (fuel regen is 1 per 30s) |
| Scan daily XP taper | none | none: no column counts scans per HKT day, so the fuel cost is the whole limit (adding one would need a schema change) |
| Patrol minimum hull | none (hull floored at 1) | 20 (`PATROL_HULL_BALANCE.MIN_HULL`) |
| Patrol reward at low hull | 100% | 100% at hull >= 60, linear down to 40% at hull 20 |

### Combat simulator (`src/app/api/game/battle/simulator/route.ts`)

| Knob | Before | After |
|---|---|---|
| Credits per session | 405 x level | 30 x level (`SIMULATOR_BALANCE.CREDIT_MULTIPLIER`) |
| Credits per day (15 sessions), level 10 | 60,750 | 4,500 |
| Level gamble requirement | none (free 1% level at 0 XP) | XP >= 50% of the level's requirement (500 XP at level 10), checked in the guarded write too |

### Casino (payout tables only; RNG unchanged)

| Game | Win chance | Before | Edge | After | Edge |
|---|---|---|---|---|---|
| Dice over 7 / under 7 | 15/36 | 1.9x | 20.8% | 2.3x | 4.17% |
| Dice exactly 7 | 6/36 | 4x | 33.3% | 5.75x | 4.17% |
| Coin flip | 1/2 | 1.95x | 2.5% | 1.92x | 4.0% |
| Slots pair | 51.7% | 1.2x | | 1.4x | |
| Slots triples 🎰💎⚡🔥💀🪙 | 6.8% total | 50/20/10/5/3/2 | 18.9% overall | 75/30/15/6/4/2 | 5.24% overall |
| Underbelly dice | 45% | 1.9x | 14.5% | 2.12x | 4.6% |
| Void Runner (crash) | 0.97/m | | 3% | unchanged | 3% |
| Blackjack | | 3:2, insurance 2:1 | ~0.6% with perfect basic strategy | unchanged | rules left alone per brief |

Blackjack is the one game outside 3-6%: its edge depends on how the player
plays, and the brief was to leave its rules alone. Typical (imperfect) play
loses 2-4%. If the owner wants it inside the band, 6:5 blackjack adds ~1.4%.

Payouts are now computed in integer hundredths (`payoutFor`), because
`Math.floor(100 * 2.3)` is 229 in floating point.

### PvP combat (`src/lib/battle-engine.ts`)

| Knob | Before | After |
|---|---|---|
| Damage per hit | `max(1, ATK - DEF + {-2..+2})` | `max(1, round(0.3 x ATK x ATK / (ATK + DEF) x U[0.4, 1.6] x level edge))` |
| Level edge | none | +8% damage per level above the target, -8% per level below, capped at ±30% (`LEVEL_EDGE_PER_LEVEL`) |
| Even level-10 fight | 1-2 damage per hit, 20-round timeout | ~5.6 per hit before crits, 7.1 rounds |
| Crit | 7% + up to 8% (confidence), x2 | 25% + up to 8% (confidence) + target's panic (below), x3 |
| Timeout winner | more raw LF; tie to defender | larger share of starting LF; exact tie to defender |
| First strike at equal speed | always attacker | coin flip |
| Speed | first strike only | first strike + dodge: `min(40%, 25% x target speed / striker speed)` |
| Panic | read nowhere | +1.5% chance of taking a crit per point, max +15% at 10 panic |
| Panic gain | stat points only (+1 per point) | +0.25 per lost PvP or Fight Pit fight, max 10; stat points can no longer raise it |

**Panic reset at deploy.** Pilots who put stat points into Panic before this
change would now take extra crits for it. After #18 ships, run
[`docs/sql/reset-panic.sql`](sql/reset-panic.sql) once by hand: it previews
how many pilots have Panic and how much, then sets Panic to 0 in one
transaction (compare the `UPDATE` row count with the preview before
`COMMIT`). It clears the penalty; it does not refund the points.

Combat tuning history: the first cut of this pass (0.4 scale, x0.75-1.25
variance, 7% x2 crits, 8%/25% dodge, no level edge) made a 1-level lead win
~97% at level 10. The owner asked for more upsets (+1 level ~75-85%, +3
levels 95%+, equal ~50% in 5-10 rounds); the numbers above are the retune.

### Gym (`src/app/api/game/gym/route.ts`)

| Training | Cost | Before | After |
|---|---|---|---|
| Strength | 8 energy | +0.3 | +0.9 |
| Speed | 8 energy | +0.3 | +0.9 |
| Endurance | 5 energy | +0.02 | +0.06 |
| Panic Control | 10 energy | -0.05 | -0.75 |

**Two weeks of gym is about one gear tier.** Energy is 25 + 10 x endurance
+ streak (27 + day on a fresh streak), so training strength every day for 14
days is 3, 3, 3, 3, 3, 4 x 8, 5 sessions = **52 sessions**. Each pays
0.9 x (1 + 0.02 x streak): **+53.4 strength**. At a 50/50 split that is
**+26.7 ATK and +26.7 DEF**. One clearance tier of vendor gear (GRAY average
12.2 to GREEN average 37.7) is **+25.5 per slot**, so two weeks of gym is
about one tier on both weapon and armor. Before, the same two weeks gave
+17.8 strength (+8.9 ATK/DEF), a third of a tier. Pinned by `gym.test.ts`.
A maxed panic of 10 trains down to 0 in about a week of Panic Control.

### Fight Pit (`src/app/api/game/fight-pit/route.ts`)

| Knob | Before | After |
|---|---|---|
| Combat | own formula (ATK x speed bonus - 0.3 x DEF) | `resolvePvpBattle`, same engine as PvP |
| Opponents | fixed NPCs, anything up to pilot level + 5 | `referencePilot(level)` for a level drawn from pilot level -2..+2 (min 1) |
| Entry fee | 100 flat (33% of a new pilot's 300) | 15 + 10 x level (25 at level 1 = 8%; 115 at level 10) |
| Win pays | 25 x opponent level, minus the fee | fee back + 30 x opponent level |
| Loser's LF | could hit 0 | floored at 1 (engine) |
| Odds shown | none | `winChance` (simulateWinChance, 200 fights) in the response and the result card |

`referencePilot(level)` is a typical build: 3 of each level's 8 points in
strength, 1 in speed, 1 in confidence, full natural LF, best vendor weapon
and armor for the level, 50/50 split.

### Motivation activities

| Activity (motivation) | Before (cr/motivation) | After (cr/motivation) | Change |
|---|---|---|---|
| Smuggler (25) | 12.4-13.6 | 6.2-6.8 | payouts halved (50/125/200/300/600), fine cap 300 -> 150 |
| Fishing (10) | 2.6 | 6.7 | catches 1200/400/200/100/40/15 (were 500/150/80/40/15/5) |
| Mining (15) | 0.96 (ore only) | 6.6 | same ore, plus a 60-90 credit assay contract (+250 rare vein, +60 rich deposit) |
| Exploration (20, 5 fuel) | 2.3 | 6.4 | credit events x3 (1500/600/225) |

Ore is valued at the refinery's 3 credits. Mining pays its raise in credits
rather than ore so Fabrication (10/25/50 ore per tier) is not flooded. The
spread is now 6.2-6.8 (1.1x); `activity-parity.test.ts` holds it within
1.5x and inside [5, 8].

## 2. Target economy: level-10 pilot, active 1 hour a day

Fuel regen is 1 per 30s, so an hour of play is about 130 fuel (tank + regen).
Motivation regenerates about 96 per day.

| Source | Before | After | Notes |
|---|---|---|---|
| Station actions (1h) | ~17,500 cr + 21,600 XP (free scans every 2s, plus fuel spent mining) | ~3,100 cr by mining (24 cr/fuel), or ~2,600 cr + 3,900 XP by scanning (20 cr/fuel) | fuel-bound either way |
| Motivation (96/day) | ~1,250 cr (all smuggler) | ~620 cr (any activity), or ~510 cr in the Fight Pit (5.3 cr/motivation) | all activities now pay about the same |
| Combat simulator (15/day) | 60,750 cr | 4,500 cr | or 900 XP |
| Casino | -2.5% to -33% of stake | -3% to -6% of stake | |
| PvP | transfers only (65 cr at level 10, 10%/day defender loss cap) | unchanged | zero-sum |
| **Total** | **~79,500 cr/day** | **~8,200 cr/day** | |

For scale: level-10 vendor gear costs 400 per slot. The simulator is still
the largest single source (~55% of the new total); `SIMULATOR_BALANCE.CREDIT_MULTIPLIER`
is the knob if the owner wants it smaller.

## 3. Simulation

`src/lib/__tests__/balance-simulation.test.ts` runs `resolvePvpBattle` with a
seeded PRNG (mulberry32, seed 21) between `referencePilot`s, 10,000 fights per
matchup. Rounds are exchanges (both pilots strike once per round). Run
`BALANCE_REPORT=1 npx vitest run src/lib/__tests__/balance-simulation.test.ts`
to print these numbers. The test asserts the targets: equal levels 45-55% in
5-10 rounds, a 1-level lead 75-85% on average, a 3-level lead 95%+.

| Matchup | Attacker win rate | Avg rounds | Timeouts |
|---|---|---|---|
| **Equal levels** | | | |
| 10 v 10 | 48.8% | 7.11 | 0% |
| 5 v 5 | 48.7% | 7.72 | 0% |
| 20 v 20 | 49.7% | 6.48 | 0% |
| 30 v 30 | 50.0% | 6.22 | 0% |
| **+1 level** (average 82.8%) | | | |
| 6 v 5 (gear step) | 98.4% | 5.76 | 0% |
| 9 v 8 | 82.4% | 7.04 | 0% |
| 11 v 10 (gear step) | 88.7% | 6.48 | 0% |
| 21 v 20 | 73.9% | 6.49 | 0% |
| 31 v 30 | 71.0% | 6.22 | 0% |
| **+2 levels** | | | |
| 12 v 10 | 97.7% | 5.83 | 0% |
| **+3 levels** | | | |
| 8 v 5 | 100.0% | 3.68 | 0% |
| 13 v 10 | 99.9% | 4.82 | 0% |
| 23 v 20 | 97.2% | 5.53 | 0% |
| 33 v 30 | 95.3% | 5.49 | 0% |
| 10 v 13 | 0.1% | 4.82 | 0% |
| 10 v 7 | 100.0% | 4.25 | 0% |

Before this pass, the same level-10 mirror match dealt 1-2 damage per hit and
ran to the 20-round cap every time. The first cut of this pass had 11 v 10 at
96.6% and 9 v 8 at 87.7%.

**Reading it.** Peer fights are short coin flips at every level. A 1-level
lead is a strong favourite but beatable; how strong depends on whether that
level also unlocks a vendor gear step: at low levels gear doubles quickly
(5 -> 6 is weapon 10 -> 14), so 6 v 5 stays ~98%. A 3-level lead is decisive at
every level. Real builds vary more than `referencePilot`, so live results
will be a little less lopsided.

**Fight Pit** (same seed, 10,000 fights per opponent level):

| Pilot level | Opponents (equally likely) | Win rate per opponent | Fee | Net credits per fight |
|---|---|---|---|---|
| 1 | 1, 1, 1, 2, 3 | 50.2%, 50.2%, 50.2%, 2.6%, 0.4% | 25 | -7.9 (plus 3-15 XP) |
| 10 | 8, 9, 10, 11, 12 | 98.8%, 92.8%, 48.8%, 11.4%, 2.3% | 115 | +79.4 (5.3 cr/motivation) |

A new pilot now wins about 31% of pit fights (half of all fights against an
equal) instead of almost none, and risks 25 credits instead of 100. At level 1
the +1/+2 opponents are nearly out of reach because level 2 doubles the starter
weapon (baton 3 -> sidearm 6).
