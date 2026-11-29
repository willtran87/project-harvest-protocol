# Types: TypeScript's checker over plain JavaScript

The game stays plain JavaScript. TypeScript's checker reads it (JSDoc comments + `checkJs`); nothing is compiled, nothing
in `src/types/` or in a JSDoc comment reaches the bundle.

    npm run typecheck        the opted-in files (tsc --noEmit -p .); also the first entry of `npm test`
    node tests/typecheck.mjs the same, with a count and a hint; fails on any error (about 6-10 s)
    npm run typecheck:all    a report on EVERY file as if it had opted in (never fails; --out=<file> keeps the full output)

## The rule

**New files start with `// @ts-check` on line 1.** An existing file opts in the same way, once `typecheck:all` shows it
clean or its errors are fixed. A file that opts in must stay clean: `npm test` fails otherwise.

## Settings (tsconfig.json) and why

- `checkJs: false`, per-file opt-in: the tree is ~200 files with ~3,800 findings when all are checked; opting in one file
  at a time keeps the suite green while stages proceed.
- `strictNullChecks: true`: the bugs that started this were "a value never saved", "a list that does not exist", "a
  spawn option without `radius`". That is exactly what this setting reports.
- `noImplicitAny: false` for now: an unannotated parameter is `any`, so a file can opt in before every function is
  typed. Turn it on per folder in a later stage.
- `moduleResolution: "bundler"`, `target: ES2022`: resolves imports the way Vite does. `types: ["vite/client", "node"]`.
  three.js 0.170 ships no types; `@types/three@0.170` is a devDependency.

## House conventions

- Shared shapes live in `src/types/*.d.ts` inside `namespace HP`, visible from any checked file as `HP.Name` with no
  import: `HP.Pair`, `HP.Part`, `HP.Stats`, `HP.EnemyDef`, `HP.Enemy`, `HP.DamageInfo`, `HP.SpawnOpts`, `HP.Obstacle`,
  `HP.TeleHandle`, `HP.TacticsApi`, `HP.EntryMethod`, `HP.Mission`, `HP.DirectorBlock`, `HP.SquadTemplate`, `HP.Save`, `HP.EntryText`, `HP.TestHooks`,
  `HP.BossDef`, `HP.MiniBossDef` (`boss.d.ts`). They describe the code as it is; when the code changes shape, change the `.d.ts` with it.
- Player text is a `[market, war]` pair (`HP.Pair`). Read it with `tx(pair)`; never use it as a string.
- Type at the edges: exported functions (`/** @param {number} x @returns {HP.Save} */`), exported tables
  (`/** @type {Record<string, HP.EnemyDef>} */`) and objects that grow fields later (declare the late fields as optional
  in a `@typedef`, as `TopState` in src/data/toppings.js does). Leave locals to inference.
- Data files are held to the shared shapes without touching them by `tests/types/contracts.mjs` (an assignment per
  export, checked, never run). An error there means a data file no longer has the shape `src/types` says: fix the data,
  or change the shape if the change is meant.
- Debug globals (`window.__hpX`) are listed on `Window` in `src/types/globals.d.ts`; add yours there.

## Inconsistencies in shared shapes (recorded, not papered over)

- `takeDamage(d, info)`: bosses.js (two classes), content.js and level.js take no `info`; armour facing, knock-back and
  parry data never reach them.
- `DamageInfo.from` is a live object in most places and a string in others (`'burn'` zones.js, `'suppress'` roles.js,
  `'swarm'` swarm.js).
- `SpawnOpts.near.radius` is optional in callers; readers must write `(near.radius || 0)`.
- `ENTRY_TEXT.dormant` has no `big` banner; every other entry has one.
- A flair's `fl` is a string id; a weapon's `fl` is an object. Same key, two meanings.
- Many obstacles have no `hp` (walls, posts); "breakable" means `hp` present and not `nobreak`.
- Damage `kind` is free text (57 distinct values in the code).

## Stage 2 progress and remaining order

Done (191 of 222 files opted in with `// @ts-check`; `tests/types/contracts.mjs` active on `PART_LIST`, `PARTS`,
`computeStats`, `MISSIONS`, `freshSave`/`migrate`, `ENTRY_TEXT`, `ENEMY_DEFS`, `ARCH_DEFS`, `HVEH_DEFS`, `BOSSES`,
`MINI_BOSSES`, and `SQUADS`; `src/core/`, `src/mech/`, `src/gfx/`, and `src/dev/` 100% opted in). Remaining once active
feature workstreams close:

1. The remaining `src/data/` files (`bosses.js`, `minibosses.js`, `missions.js`, `squads.js` — already 0 findings) and
   `src/game/tactics.js` / `formations.js` / `director.js` / `bosskit.js` / `bosses.js` / `player.js` / `remains.js`.
2. `src/game/battle.js` (`this.player` and `this.fx` declared on `Battle` clears most of its ~470 findings).
3. `src/main.js` and `src/ui/ui.js` (DOM null guards).
4. Stage 3 (`docs/CODEBASE-PLAN.md`): split large files, format, convert `.js` → `.ts` folder by folder, enable `noImplicitAny`.
