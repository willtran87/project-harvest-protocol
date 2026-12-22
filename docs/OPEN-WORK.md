# Open work

The `0.2.0` workstreams and expansions have been completed (toughness/pacing & mission pars, squad guard-break & wall
checks, finale durations, entrances & `startAtBoss` on `m9`, war-layer sleeper-pod bystanders, HUD guidance &
`1024x640` layout, frame-freeze & zero-late-compile warm-up, gamepad outro skip, browser `HP_SEED` seeding,
swallowed-comment, hot-loop, & WebGL/`PointLight` lint guards, exotic chassis/heads/tails, sprint/hustle movement tier,
expanded ranged & 10 exotic spatial/physics weapons, 20 3D seasonings & Chef's Pairings, 46 back units, 29 dorsal
mantles, 38 zero-weight hats & 41 kinetic banners + 12 Signature Outfit Duos (`568` parts across `16` kinds), Hangar
Photo Mode, interactive hostile ordnance, Giraffe boss overhaul, chiaroscuro campaign chapters, Hub Journal + 76-entry
Guest Book / Threat Index bestiary, Hub tradeoff previews, stereo score/voices, War Frame Bay, Title/Hub/vignette perf
budgets & lazy bundle chunking, `main.js` / `enemy-defs` / `world-shapes` / `target-grid` modular splits, fast
software-GL CI + nightly `long` suite, and 100% `checkJs` across all 308 `.js`/`.mjs` files).

## Known gaps accepted for now

- Crawler (`m9`) in the war layer costs a careful player only about 21–22% hull (target 30–70%); the market layer is in
  range.
- Formations still read poorly up close: a line seen side-on stacks into a column. Next steps would be a brace pose for
  shield bearers or a floor outline of the formation.
- Frame budget not yet signed off on a quiet machine after the 2026-12-04 freeze fixes. One `npm run test:perf` run
  had a single 1355 ms frame in the war layer (mission 1, `HP_SEED=1`, 'ways' phase at 47.4 s) with about 11 ms of
  drawing and no compile; four reruns with the same seed never went over 50 ms (worst 37–50 ms), and two of them failed
  only on a median of 17.1–17.3 ms. The machine was busy with other work, so the cause is unproven. A full rerun on
  2026-12-05 (`c053308` plus the nightly fixes, still with other work on the machine, CPU about 60%) passed 4 of 4:
  worst 35 ms in war m1 'ways', 0 over 50 ms, medians 16.7–16.9 ms, 0 late compiles. It has not recurred; a run on a
  quiet machine would sign it off. `core/heappace.js` relies on how Chrome's V8 schedules collections and turns itself off if that stops working;
  recheck it after a Chrome or Playwright upgrade (a 240 s mission should show no collection over about 15 ms).
- Boss hits are intended to be heavy (owner decision 2026-12-05): `cf1ccfb` (2026-12-01) set `BOSSKIT.mul` to 2.05 (cap
  0.88) in `data/bosses.js`, so a major boss hit costs about 34% of hull after softening and three read hits end a run.
  The 2026-11-28 toughness lift (`data/tough.js`) stays too. `tests/balance-sim.mjs` already scales its boss figures by
  `BOSSKIT.mul`.
- The nightly playthrough gate (`tests/bot/nightly.mjs`) plays each war mission with a bought kit (the starter frame no
  longer wins one) and fails a mission only when none of its runs is won. The test players win most missions only some
  of the time (per-mission rates are in the file), so the gate catches a mission that has become unwinnable, not one
  that has become somewhat harder. m8 and m9: `harness.js`'s mission player dies before the boss with every kit and bot
  (0 of 16 each), so only their boss fights are gated; the whole-mission runs are printed as `watch`. A better mission
  player (shielding the m7 convoy, reading mini-boss marks as `bossbot.js` does) would let the counts rise.
- m5 and m9 are watched, not gated, since 2026-12-10 (owner decision: the extra difficulty is the right direction; their
  boss overhauls `94eca84`, `3f89821`). The test players now use their whole kit (`tests/bot/kituse.js`, `KITUSE=1`, on in
  the nightly: the mending pack in a boss fight too, the back launcher there, the tortoise's shell before a hit they cannot
  leave). That took the reading player from dying with the boss at 66-88% to 0-65%, but it still wins m9's fight 1/6 and
  m5 0/6; one that misses a third as many marks (`LAPSE=0.05`) wins m9 3/6 and m5 still 0/6. It dodges 85-95% of marked
  attacks already: a fight is 4-6 min and 300+ attacks, and each landed one takes 20-65% of hull. Steering to a boss's weak
  arc was tried and did not help (the Crawler turns to face you). Gating them on a stronger profile is the owner's call.
- m3 is gated again (8/10 with `KITUSE`). Its 0/18 after `7386fbf` was the mission player: under steady fire it left every
  mark the shortest way, away from the point the shooters stand round, and it never shot the hostiles posted asleep on the
  point, which hold it. `harness.js` now clears the ring first, only dodges what lands within 0.45 s and sidesteps toward
  the point, and takes only nearby mend orbs (hold missions only).

## Future roadmap (post-0.2.0)

- Builds and progression (parts review items 18–19, 21, 23–33).
- Type checking stage 3: convert `.js` → `.ts` folder by folder and enable `noImplicitAny` (`docs/TYPES.md`; stage 2 JSDoc `checkJs` is 100% complete).
- The codebase plan: split large files, reformat, convert to TypeScript (`docs/CODEBASE-PLAN.md`).
