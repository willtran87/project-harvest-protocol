# Codebase plan: split, reformat, then convert to TypeScript

Agreed with the project owner on 2026-11-28. This happens in a quiet window: after the current feature workstreams have
landed and been merged, and while no feature work edits the same files. Doing it during feature work would collide with
every open change.

## Why

- The code is about 6.9 MB across 237 `src/` files (299 `.js`/`.mjs` files including `tests/`), with older modules
  written in dense one-line statements so line counts understate size: the largest files are 80–160 KB each
  (src/game/remains.js, world.js, player.js, battle.js; src/mech/animal.js, species-build.js, builders.js, mech.js;
  src/ui/hangar-ui.js, ui.js).
- Most edit collisions between parallel workstreams happened in these files, because unrelated features share them.
- They are the hardest files to type-check (battle.js alone: about 460 type findings) and where bugs have hidden.

## Order

1. **Finish JSDoc type checking** (stage 2 in docs/TYPES.md): **Done** — 100% of `.js`/`.mjs` files opted in with `// @ts-check` and `checkJs: true` enabled in `tsconfig.json`.
2. **Split large files by responsibility, one file per change, no behaviour change.** Each split is checked with the
   fast suite, the long suite where relevant, the perf tests and a look at captures. Candidates:
   - src/game/player.js: movement, dash, firing, specials and limb signatures, damage intake.
   - src/game/world.js: ground and terrain, districts and paving, routes and navigation, collision, water and edge
     *(arena footprints/districts extracted to `src/game/world-shapes.js`)*.
   - src/game/remains.js: husk build, spill, cables, survivors, pool and templates.
   - src/game/battle.js: set-up steps, the update loop, win/lose and the mission 5 reveal.
   - src/ui/hangar-ui.js: parts list, detail card, stats sheet, frame view, menus *(tradeoffs extracted to `src/ui/hangar-tradeoffs.js`)*.
   - src/ui/ui.js, src/main.js: HUD pieces, minimap, menus; app state, loading, test hooks *(`main.js` camera/Photo Mode,
     shop actions, campaign flow, and Tabs comms extracted to `hangar-cam.js`, `shop-actions.js`, `campaign-flow.js`, and
     `tabs-comms.js`)*.
   - src/mech/animal.js, species-build.js, builders.js: by species or by part type.
   - src/mech/mech.js: frame assembly, animation hooks, damage and dressing.
   - Then the 40–70 KB files (bosses.js, enemies.js, audio.js, fx.js, pixel.js, combat.js, drops.js) where they mix
     responsibilities *(hostile definitions extracted to `src/data/enemy-defs.js`; combat spatial queries extracted to
     `src/game/target-grid.js`)*.
3. **Reformat** with a formatter (one agreed configuration, long one-line statements broken up), folder by folder, as
   separate commits that change formatting only, so history stays readable (`git blame --ignore-rev` list kept in
   `.git-blame-ignore-revs`).
4. **Convert to TypeScript** folder by folder (data, core, gfx, mech, game, ui, tests): rename `.js` to `.ts`, turn the
   JSDoc types into annotations, full test suite after each folder. Vite runs `.ts` without extra set-up, and `.js` and
   `.ts` files import each other, so the game keeps working at every step.
5. **Switch the checker to strict** (`noImplicitAny` and the rest) once every file is converted.

## Rules from now on (also in CLAUDE.md)

- New files: one responsibility each, and a soft limit of about 30 KB; split before a file grows past it.
- No new code goes into the large files above if it can live in a new, focused module with a small hook.

## Estimate

Roughly a week of focused work once the quiet window starts; folders can be done in parallel by separate agents because
each folder's work touches only that folder plus import paths.
