# Working in this repository

How to work here without breaking the game or other people's work. Written from what went wrong and what worked across a
day of many agents editing the same tree at once. Read it with `CLAUDE.md`, `docs/SYSTEMS.md`, `docs/PERFORMANCE.md` and
`docs/TYPES.md`. The guide at the top of each data file (`src/data/missions.js`, `src/data/enemy-defs.js`,
`src/data/bosses.js`, `src/data/squads.js`, `src/data/entryways.js`) documents its table shape. `docs/HOLOS.md` maps the
whole path a Giraffe holo takes (sources, queue, frame budget, frame pool, set-piece timing) and the rules
`tests/holo-timeline.browser.mjs` checks: read it before changing any of those files' holo handling.

## Editing

- Make small, exact edits and re-read a file immediately before editing it: other people may have changed it minutes ago.
  Never rewrite a large block to change a few lines. Prefer a new focused module with a small hook over growing a large
  file (see the file-size rule in `CLAUDE.md`).
- Never put a `//` comment in the middle of a one-line statement. Much of this code is dense one-line statements; a
  comment inserted mid-line swallows the rest of the line and breaks the build. Use `/* */` or put the comment on its own
  line.
- Keep the tree buildable and lint-clean after every edit. Create a file before importing it. Run `node tests/lint.mjs`
  after a set of edits; it checks syntax, mid-line swallowed comments, gated debug globals, still-life hot-loop
  allocations/`computeVertexNormals`, and WebGLRenderer / `PointLight` caps.
- Edit files with an editor or edit tool, not with `sed` or scripts that rewrite files.
- Part ids are stable: saves refer to them. Removing or merging an id needs a migration in `src/core/save.js` and a case
  in `tests/save-migration.test.mjs`.

## Both layers

Every visible thing exists in the market layer (theme `'cozy'`) and the war layer (theme `'horror'`). Text is a pair
`[market, war]`; `w(market, war)` in `src/core/theme.js` picks one. Market text never uses combat words:
`node tests/naming-audit.mjs` must pass. Check every visual change in both layers.

## Testing

- Browser checks run headless (`tests/lib/headless.mjs`: `open(url)` returns `{ page, errors, close }`; `serve(dir)`
  serves a build). Never use a visible browser.
- Test against a fresh build. `npm test` serves `./dist` unless `HP_DIST=<folder>` points elsewhere; a stale `./dist`
  gives false passes and false failures. Typical loop:
  `npx vite build --outDir <your temp folder> --emptyOutDir` then `HP_DIST=<that folder> npm test`.
- Build into your own temp folder; never delete files you did not create, and never stop processes you did not start
  (check a server's log and PID before using or stopping it).
- `npm test` is the fast suite (run on every push by CI without a graphics card; starts with `lint.mjs` and
  `typecheck.mjs`, quick Node checks including `report-slices.test.mjs`, and fast browser checks); `npm run test:long`
  is the nightly set (run alongside full attachment/layout audits, 20-cycle soak, and the 10-mission playthrough bot in
  `nightly.yml`); `npm run test:perf` is the frame budget and the no-late-compile rule (needs a real GPU and a quiet
  machine; numbers from a busy machine find causes but do not sign anything off). A browser test that needs real drawing
  or takes more than about a minute without a GPU belongs in the long suite.
- Both Node and `open()` in `tests/lib/headless.mjs` seed `Math.random` from `HP_SEED` / `--seed=N` (printed on
  failure), though un-held rAF timing can still introduce run-to-run variation. A check that fails once and passes on
  re-run is a flake to fix, not to retry away.
- If a failure is clearly in a file someone else is editing, re-run once after a few minutes and say so; otherwise fix
  the cause, not the test.

## Driving the game from a test

On localhost (or with `?debug`) the page exposes `window.__hp`:
- `theme('cozy' | 'horror')`; `await start(id, { cine, warm })` resolves when the mission is ready (wait on it, never on
  a fixed delay; pass `{ warm: false }` in stepped mechanics tests that do not test rendering so CPU software-GL CI stays
  fast); `unlockAll()`, `grant(n)`, `win()`, `layout()`; `hold(on)` and `step(dt, n, draw)` for a deterministic clock
  (`step(dt, 1, false)` updates camera matrices without WebGL passes; guard `step(0, 1, true)` behind `--shots` unless a
  test reads pixels); `app` (`.battle`, `.input`, `.save`).
- In a battle, `b = __hp.app.battle`: `b.player`, `b.enemies`, `b.director`, `b.tactics`, `b.tele.live` (live
  telegraphs), `b.goalPoint()`. Spawn test hostiles with `b.spawnGroup([[type, n]], {})` and always pass an options
  object (a `near` without a radius once produced invalid positions and false results).
- `?save=<name>` uses a throwaway save. Feature switches used for before/after measurements include `?roles=off`,
  `?armour=off`, `?control=off`, `?tough=off`.
- Test players: `tests/bot/run.mjs` (dodging bot; read `harness.js` for options) and `tests/bot/boss.mjs` with
  `tests/bot/bossbot.js` (careful and `PROFILE=typical` readers, `still`, `blind`, `FULL=1` for a whole mission,
  `PRE=1` for a whole mission with `harness.js` playing up to the boss, `KIT=`, `DIFF=`). `HELD=1` (run.mjs) holds the
  clock and draws nothing, so a run is as fast without a GPU; `MEND=1` uses a fitted mending pack. They read telegraphs
  perfectly, so real players take more damage than they do. The starter frame no longer wins a mission (the toughness lift
  and boss hits are intended): measure with a bought kit. `tests/bot/nightly.mjs` is the nightly gate (kit, bot and win
  count per mission).
- Look at captures of anything visual yourself (stepped frames at the game camera, both layers), then delete them.
- Debug mode (localhost, `?debug`) loads every story stage before the game starts, and automation (`navigator.webdriver`)
  skips the prologue unless `?intro=1`. Boot and first-load timing therefore differs from the published site. To see
  what a player sees, serve a build under another host name (Chromium `--host-resolver-rules=MAP game.test 127.0.0.1`),
  open it with `?intro=1`, and record frames from the start (CDP `Page.startScreencast`). A screenshot waits for a free
  main thread, so it misses what is shown while the page is busy. `tests/boot-order.browser.mjs` (long suite) does this
  and fails if the hub is drawn between the boot card and the prologue.

## Performance

`docs/PERFORMANCE.md` is binding. In short: nothing is built for the first time during play (register new visuals with
`warm.add(name, buildFn)` in `src/game/warmlist.js`; pool anything spawned repeatedly), the set of lights never changes,
no whole-scene walks during play, decisions on timers rather than every frame, heavy work through `src/core/slices.js`,
and the 16 frame-equivalent budget for awake hostiles stays.

## Working alongside others

- Each piece of work owns named files; touch others' files only with small hooks, and agree the seam with the owner
  first.
- When several people work at once, a long run of tests from someone else can make your measurements noisy; say so
  rather than presenting noisy numbers as final.
- Report plainly: what is done, partly done and not done, what you measured, test results, and what you did not verify.
- Do not commit or push unless the project owner asks.
