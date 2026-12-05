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
software-GL CI + nightly `long` suite, and 100% `checkJs` across all 306 `.js`/`.mjs` files).

## Known gaps accepted for now

- Crawler (`m9`) in the war layer costs a careful player only about 21–22% hull (target 30–70%); the market layer is in
  range.
- Formations still read poorly up close: a line seen side-on stacks into a column. Next steps would be a brace pose for
  shield bearers or a floor outline of the formation.
- Frame budget not yet signed off on a quiet machine after the 2026-12-04 freeze fixes. One `npm run test:perf` run
  had a single 1355 ms frame in the war layer (mission 1, `HP_SEED=1`, 'ways' phase at 47.4 s) with about 11 ms of
  drawing and no compile; four reruns with the same seed never went over 50 ms (worst 37–50 ms), and two of them failed
  only on a median of 17.1–17.3 ms. The machine was busy with other work, so the cause is unproven: rerun when it is
  quiet. `core/heappace.js` relies on how Chrome's V8 schedules collections and turns itself off if that stops working;
  recheck it after a Chrome or Playwright upgrade (a 240 s mission should show no collection over about 15 ms).
- Boss missions (`m5`, `m10`) are easier than the regular missions around them because bosses were left untouched by the
  ordinary-hostile toughness pass (documented in `tests/balance-sim.mjs`).

## Future roadmap (post-0.2.0)

- Builds and progression (parts review items 18–19, 21, 23–33).
- Type checking stage 3: convert `.js` → `.ts` folder by folder and enable `noImplicitAny` (`docs/TYPES.md`; stage 2 JSDoc `checkJs` is 100% complete).
- The codebase plan: split large files, reformat, convert to TypeScript (`docs/CODEBASE-PLAN.md`).
