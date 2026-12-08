# Performance rules

The game must never freeze during play. These rules exist because a profile on 2026-11-28 found freezes of 0.3 to 2.3 seconds
from four causes: shaders built mid-game, remains built at the moment of a defeat, frames built at the moment of a spawn, and
level setup still running during the opening fly-over. Each rule below is enforced by a test where one is named.

## The budget

- After a mission's loading screen closes, no frame may take longer than **50 ms**, and the median must stay under **17 ms**
  on the reference machine. `tests/perf/freeze-budget.browser.mjs` runs a scripted fight and fails on any breach.
- No single game action (a spawn, a defeat, a collapse, an arrival, a pick-up) may cost more than **4 ms** in one frame.
  Anything bigger is prepared ahead or spread over frames.

## Rules

1. **Nothing is built for the first time during play.** Every shader, texture, geometry and model a mission can show is
   created and uploaded behind the loading screen. `tests/perf/no-late-compile.browser.mjs` fails if the renderer's program
   count rises after the mission starts. A new material, a new effect, a new enemy type, a new vehicle or a new damage look
   must be added to the warm-up list (`src/core/warm.js`) in the same change.
2. **The set of lights never changes during play.** Adding or removing a light, or switching `castShadow`, rebuilds every
   material. Use the fixed light pool and change intensity.
3. **Material variants are fixed up front.** Do not flip `transparent`, `vertexColors`, `fog`, `flatShading`, `defines`, a
   `map` from null to set, or `needsUpdate = true` on a live material. Make both variants at load and swap between them.
4. **Heavy objects are pooled or pre-built.** Frames, remains, pods, vehicles, spill pieces, cables and survivors come from a
   pool or a per-type template built ahead in slices. `new Mech(...)`, a remains build or a merged-geometry build may not run
   inside a frame of play unless it is on the slice scheduler (`src/core/slices.js`), which gives each job a per-frame time
   allowance.
5. **Many at once means a queue.** When several of the same heavy thing happen together (a wave arriving, a blast defeating
   four hostiles), they are queued and done one per frame, with the cheap visible part (flash, burst, sound) immediate.
6. **No whole-scene walks during play.** `scene.traverse` over the level, or a loop over every obstacle, belongs at load or
   on a timer of a second or more with a hard time cap. Per-frame work is proportional to what is on screen.
7. **No per-frame garbage in hot loops.** No `new Vector3()`, array literals, closures or `.map/.filter` chains inside update
   loops that run per unit per frame; reuse module-level scratch objects. The same holds for the page: write an element's
   style, class or text only when the value changes (`src/ui/domwrite.js`), because every write leaves browser-side
   garbage even when it sets what is already there. What remains is kept small and regular by `src/core/heappace.js`,
   which has Chrome do an ordinary collection every 10 s of a mission and once at its end, so the long (70-100 ms)
   "memory reducer" collection never comes due mid-fight or on the results card. Read its header before changing it.
8. **Repeated queries are cached per frame.** Ground height, line of sight, screen position and nearest-target lookups are
   computed once per unit per frame, not once per caller.
9. **Navigation rebuilds are budgeted.** A flow-field or nav rebuild is requested, coalesced, and run in slices; never run
   synchronously from a damage or collapse call.
10. **Loading shows progress and yields.** Level build is split into steps that yield to the browser, so the page never
    looks frozen, and the opening fly-over does not start until every step and the warm-up have finished.
11. **Quality is not the lever.** A change made for speed must look the same: compare before and after captures. Lower
    detail is only allowed at distance, off screen, or through the adaptive-quality setting when the frame rate has
    already dropped.

## What is there to use

- **Loading** (`src/main.js` `_loadBattle`, `Battle._build` in `src/game/battle.js`): mission set-up is a generator that
  yields a step name before each stage (`world`, `effects`, `player`, `level`, `objective`, `dressing`, `vehicles`, `crowd`,
  `frames`, `reveal`, `flats`, `warm`). The loader runs one step a frame behind the loading bar, runs the warm-up at `warm`, and only
  then makes the opening (`Cine`). `app.battle` is set, and `app.state` becomes `'battle'`, when all of it is done;
  `app.loadTimes` holds the time each step took. New set-up work goes before the `yield 'warm'` line. Tests and scripts
  never wait a fixed time after starting a mission: `await __hp.start(id)` resolves (true) once the mission is running, or
  poll `__hp.ready`.
- **Warm-up** (`src/core/warm.js`): every object in the battle's scene when set-up ends, visible or not, has its programs
  compiled (colour and shadow pass), its textures and geometry uploaded, and is drawn once. Things that are only built on
  demand register a builder: `warm.add(name, (ctx) => objects)` in the owner's file or in `src/game/warmlist.js`. Programs
  are then held for the whole session, so disposing the last material that used one does not make it compile again.
  Between set-up steps the loader also calls `warm.early()`: what the last step built is handed to `compileAsync` and,
  once linked, drawn, so the GPU process compiles while the next step runs (it cut the end-of-load warm-up from 7-11 s to
  4-5 s on a cold browser). Build things at the set-up step where they belong rather than all at the end.
  The mission 5 reveal's second world is built and warmed at load too, with dark lights of its own so both scenes use the
  same programs (`LightRig.twin`).
- **HUD warm-up** (`src/core/warmcss.js`): page content is rasterised on the GPU too, and the first animated box-shadow,
  filter or rotated arrow of a session made the browser build a pipeline mid-frame (the first weapon-slot flare stalled a
  frame 400-600 ms with no script running). At the end of loading a nearly transparent copy of the HUD plays its effects
  once (once per layer per session, alongside the scene warm-up). A new HUD animation, effect class or name card belongs
  in its `EFFECTS` list or its name-card states. The body's `flyover` class hides `#hud`; the warm-up lifts it while it
  runs, or nothing would be drawn. That pass squeezes every animation into 36 ms, and for the slot flare that is not
  enough: `warmFlare` (same file) then plays one back slot and the pilot special alone, dressed as a ready slot is in play
  (full meter, label set) and drawn frame by frame through the whole 0.5 s, after the scene warm-up so its batches cannot
  starve it of frames. Without it the first back unit to come ready mid-fight stalled a frame 55-80 ms with the page idle
  (a Chrome trace shows the GPU process in `RasterDecoderImpl::DoEndRasterCHROMIUM` waiting on a Dawn worker). A stall
  like that, with no script in the long frame, is a page-raster pipeline: find what the page changed just before it and
  warm that the way play shows it.
- **Slices** (`src/core/slices.js`): `slices.add(fn | generator, { priority, label, owner, ms })`; the main loop gives the
  queue about 3 ms a frame; `slices.flush()` behind a loading screen; `slices.clear(owner)` when the owner goes.
- **Boot, Chunking & Spatial Queries** (`src/main.js`, `vite.config.js`, `src/core/pixel.js`, `src/game/target-grid.js`):
  `three` splits into a cached `vendor-three` chunk, while `Battle`/`warmlist`/`music` (`loadBattleDeps`), `VignetteStage`,
  and individual `still-life-*.js` chapters (`ensureStillLifeChapter`) load lazily on demand alongside pure data extracts
  (`src/data/enemy-defs.js`, `src/game/world-shapes.js`). At boot, `PixelRenderer.compileSceneAsync` pre-warms the Title
  diorama off-thread behind `#boot` / `intro` and warms the Hangar asynchronously in the background so `gotoTitle()` never
  stalls. Combat projectiles, AOEs, and beams query an 8m `TargetGrid` spatial hash (`target-grid.js`) with active-cell
  reset lists and query stamps so per-frame target queries allocate zero Sets or arrays.
- **Hub & Kitchen** (`src/game/hangar.js`, `src/ui/thumbs.js`, `src/ui/hangar-ui.js`, `src/mech/quick-swap.js`): the Hangar
  must keep exact scene-owned `PointLight` parity (`2`) with `src/game/title-diorama.js` and route accent lights through
  `px.lights` (`LightRig`) so entering the Hub never triggers a multi-second D3D11 `NUM_POINT_LIGHTS` shader recompile;
  `thumbs.js` shares one pre-warmed `WebGLRenderer` (enforced by `tests/lint.mjs`); `_pumpThumbs` renders only viewport-visible
  rows while the pointer is active (deferring offscreen rows until `>= 650 ms` idle) and never mutates DOM while a button press
  is held (`_pressing`); and non-visual / handheld weapon previews use `applyLoadoutFast`. Enforced by
  `tests/perf/hub-budget.browser.mjs` and `tests/ui/hangar-clicks.browser.mjs`.
- **Vignettes & Chronicle Reels** (`src/game/vignette.js`, `src/gfx/lights.js`, `src/gfx/still-life-*.js`): both `scene` and
  `altScene` register `LightRig.twin()` (`LightRig.bind()` swaps `fxTwin` placeholders out when `fxPool` binds so both scenes
  keep identical `PointLight` counts across temporary and permanent layer swaps), `VignetteStage` pre-warms all acts across both
  scenes via `warmDraw()` before `t = 0`, off-screen models are culled from `update()`, and deformable still-life meshes use
  zero-allocation analytical splines and normals (enforced statically by `tests/lint.mjs` and at runtime across all 5 reels by
  `tests/perf/vignette-budget.browser.mjs`).
- **Tests** (`npm run test:perf`, `tests/perf/`): `no-late-compile.browser.mjs` plays a scripted mission in both layers and
  fails on any program made, any material `needsUpdate` from game code, or any change to the set of lights after loading
  closes, naming the material, the object and the parameter that was new. `freeze-budget.browser.mjs` plays the same script
  and reports, per phase, the median, 95th, 99th and worst frame and the frames over 34, 50 and 100 ms, with load and
  fly-over times; it fails on the budget above. `hub-budget.browser.mjs` checks Hub shader parity, fast-path weapon/mod swap
  latency, offscreen thumbnail deferral, and Kitchen steady frame times in both layers; `vignette-budget.browser.mjs` checks
  zero mid-reel shader compiles and act-transition / eclipse-sweep frame times across all 5 campaign reels. `HP_PERF_FRAME_MS`, `HP_PERF_MEDIAN_MS`
  and `HP_PERF_ALLOW` loosen it for a busy machine (the report then says the documented budget was not the one applied).
  `HP_DIST=<folder>` tests a build made outside `./dist`. The script itself is `tests/perf/lib/scenario.mjs`: a new kind of
  thing that can appear in a mission should be made to appear there.

## When adding a feature

- Ask: what does this build, and when? If the answer is "when it first appears", move it to the warm-up list or a pool.
- Run `npm run test:perf` before calling the work done, and report the worst frame and the frame count over 34 ms.
- Measure on a quiet machine. Numbers taken while other heavy jobs run are only good for finding causes, not for sign-off.
- If a budget cannot be met, say so in the report with the measurement; do not raise the budget in the test.
