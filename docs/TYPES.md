# Types: TypeScript's checker over plain JavaScript

The game stays plain JavaScript. TypeScript's checker reads it (JSDoc comments + `checkJs`); nothing is compiled, nothing
in `src/types/` or in a JSDoc comment reaches the bundle.

    npm run typecheck        all .js/.mjs files in src/ and tests/ (tsc --noEmit -p .); also runs right after lint in `npm test`
    node tests/typecheck.mjs the same, with a count and a hint; fails on any error (about 6-22 s)
    npm run typecheck:all    breakdown report across every file (never fails; --out=<file> keeps the full output)

## The rule

**Every `.js` and `.mjs` file in `src/` and `tests/` is checked (`checkJs: true`), and new files start with `// @ts-check` on line 1.**
`npm test` fails on any type error in any file.

## Settings (tsconfig.json) and why

- `checkJs: true`: every `.js` and `.mjs` file in `src/` and `tests/` (100%, 308 of 308) has opted in with `// @ts-check`
  and passes cleanly, so global `checkJs` is enabled and no new file can bypass the checker.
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

## Stage 2 status and Stage 3 next steps

Stage 2 is **complete** (`100%`, `308 of 308` `.js`/`.mjs` files in `src/` and `tests/` opted in with `// @ts-check`, `"checkJs": true` enabled in `tsconfig.json`, and `tests/types/contracts.mjs` active on `PART_LIST`, `PARTS`, `computeStats`, `MISSIONS`, `freshSave`/`migrate`, `ENTRY_TEXT`, `ENEMY_DEFS`, `ARCH_DEFS`, `HVEH_DEFS`, `BOSSES`, `MINI_BOSSES`, and `SQUADS`).

Next (`docs/CODEBASE-PLAN.md`):
1. Split large files by responsibility (one file per change, no behaviour change).
2. Reformat with a shared formatter configuration.
3. Convert `.js` → `.ts` folder by folder (`data`, `core`, `gfx`, `mech`, `game`, `ui`, `tests`).
4. Enable `noImplicitAny` once every file is converted.
