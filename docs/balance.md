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
| Damage per hit | `max(1, ATK - DEF + {-2..+2})` | `max(1, round(0.4 x ATK x ATK / (ATK + DEF) x U[0.75, 1.25]))` |
| Even level-10 fight | 1-2 damage per hit, 20-round timeout | ~7.4 per hit, 6.6 rounds |
| Crit | 7% + up to 8% (confidence), x2 | same, plus target's panic (below) |
| Timeout winner | more raw LF; tie to defender | larger share of starting LF; exact tie to defender |
| First strike at equal speed | always attacker | coin flip |
| Speed | first strike only | first strike + dodge: `min(25%, 8% x target speed / striker speed)` |
| Panic | read nowhere | +1.5% chance of taking a crit per point, max +15% at 10 panic |
| Panic gain | stat points only (+1 per point) | +0.25 per lost PvP or Fight Pit fight, max 10; stat points can no longer raise it |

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
| Motivation (96/day) | ~1,250 cr (all smuggler) | ~620 cr (any activity), or ~490 cr in the Fight Pit (5.1 cr/motivation) | all activities now pay about the same |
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
to print these numbers.

| Attacker level | Defender level | Attacker win rate | Avg rounds | Timeouts |
|---|---|---|---|---|
| 10 | 10 | 49.2% | 6.60 | 0% |
| 5 | 5 | 49.7% | 7.10 | 0% |
| 20 | 20 | 50.0% | 6.08 | 0% |
| 30 | 30 | 50.0% | 5.84 | 0% |
| 9 | 8 | 87.7% | 6.63 | 0% |
| 11 | 10 | 96.6% | 6.03 | 0% |
| 12 | 10 | 99.6% | 5.67 | 0% |
| 13 | 10 | 100.0% | 4.92 | 0% |
| 10 | 13 | 0.0% | 4.92 | 0% |
| 10 | 7 | 100.0% | 4.31 | 0% |
| 7 | 10 | 0.0% | 4.31 | 0% |

Before, the same level-10 mirror match dealt 1-2 damage per hit and ran to the
20-round cap every time.

**Reading it.** Peer fights are now short coin flips. Level gaps decide fights
hard: a reference pilot gains about 10% ATK, DEF and LF per level, which
compounds over ~7 hits, and level 11 is also a vendor gear step (22 -> 26).
Real pilots vary more than the reference build (gear, splits, heroes,
allocated HP), so live upsets will be more common than this table. More
variance per hit barely moves it (x0.5-1.5 variance still gave 94% at +1
level), so if the owner wants more upsets the lever is crit/dodge chance,
not variance.

**Fight Pit** (same seed, 10,000 fights per opponent level):

| Pilot level | Opponents (equally likely) | Win rate per opponent | Fee | Net credits per fight |
|---|---|---|---|---|
| 1 | 1, 1, 1, 2, 3 | 49.6%, 49.6%, 49.6%, 0%, 0% | 25 | -8.6 (plus 3-15 XP) |
| 10 | 8, 9, 10, 11, 12 | 99.9%, 99.1%, 49.2%, 3.4%, 0.4% | 115 | +76.4 (5.1 cr/motivation) |

A new pilot now wins about 30% of pit fights (half of all fights against an
equal) instead of almost none, and risks 25 credits instead of 100. At level 1
the +1/+2 opponents are out of reach because level 2 doubles the starter
weapon (baton 3 -> sidearm 6).
