# Changelog

Newest first. Version numbers follow `package.json`; the build id on the title screen adds the commit and date.

## 0.2.0 — November–December 2026

Everything since the first public build (`f10d02f`). Grouped by the rounds the work was done in.

### Visual polish passes and freeze fixes (after `bf656e8`)
- **Polish pass 1 (`7da872d`, `cf89708`), from a per-area visual review of both layers:** smoke puffs capped near the
  player, thinner overlapping telegraphs, lighter war lane fills; rewritten world labels with screen boxes so they lift
  clear of each other and the HUD (`ui/tagboxes.js`) and one talking panel at a time (`ui/talkturn.js`); lower market
  bloom, brighter hostile fill with a rim, new palettes for docks, kitchen, peak, patio and vault; a set dressing module
  built at load (`game/setdress.js`); compact hangar stats, mission tiles and level plan (`ui/orders-map.js`), results
  ticket, journal and title card (`ui/menu-polish.css`); the goal pointer's distance label kept off the HUD panels.
- **Polish pass 2 (`5e8e5cf`):** drop-pod panels no longer stretch to about 10 m (the floor-separation pass skipped
  nothing, including tiny-scale warm-up copies: `game/overlaybias.js`); overlapping ground marks merge into one outline,
  bright bursts near the player are capped, war ring and wedge fills darker, flashes and colour fringing clamped (story
  white-outs exempt), Mirage drawn as a rim figure; two world labels at most in a fight, usable things named only up
  close, boss panel parts fold to one row; mission 2 market palette and dock dressing, mission 4 boss floor, fog bands
  and floor marks in empty war ground; a postcard picture of the selected level on the missions screen
  (`ui/orders-postcard.js`), grouped hangar parts list, journal film-strip thumbnails, loading map placeholder, folded
  reward chips, quicker prologue opening.
- **Bystanders:** a bystander whose cover search runs out of its per-frame time now keeps running and searches again on
  the next pass, instead of cowering in the open (sometimes a few metres from a hostile); the search also tries two
  wider escape turns and checks more lines per pass (`game/bystanders.js`). The failure depended on machine load, which
  is why `bystanders.browser.mjs` failed only some of the time.
- **No long memory collections in a mission:** Chrome's "memory reducer" collection (70–100 ms) fell on the results card
  or, in missions over about 100 s, mid-fight. HUD code now writes a style or class only when it changes
  (`ui/domwrite.js`, used by `ui.js`, `hudx.js`, `marklabels.js`, `squadmark.js`), and `core/heappace.js` has Chrome run
  an ordinary collection every 10 s of a mission and once at its end. In 240 s runs of missions 1 and 10 in both layers:
  24 collections each, the longest 11 ms, no frame over 50 ms (`docs/PERFORMANCE.md` rule 7).
- **Hub shown before the prologue on first load:** on a real host the boot card left at once and the kitchen hub was
  drawn for a second or more before the prologue, because the card's wait (`_bootReady`) was only created once the
  prologue's separately loaded code had arrived. `playVignette` now holds the card until the stage stands and the title
  warm-up behind it is done (still capped at 3.5 s), and nothing is drawn while a stage is loading (`main.js`). A
  prologue still downloading at 3.5 s keeps the card up until its stage stands (15 s at most) rather than leaving a dark
  screen. Local hosts never showed it: there `DEBUG` loads every stage before the game starts, which is also why no test
  caught it.
- **Bystanders out of time on a re-check:** a bystander whose route had turned unsafe while the pass was out of time kept
  running at the old target for up to half a second; it now heads straight away at once and looks properly next pass.
  Heap pacing also stops at the end of a mission, so it never runs during the victory scene, and the goal pointer no
  longer rewrites its `display` every frame.
- **Nightly checks:** they had failed every night since 2026-11-28.
  - *Layout:* war m4 seed 166340 left a 5.3-wide route (needs 6). District dressing props were checked against the route
    grid at cell centres only, so one either side of a lane could each reach most of a cell into it; `addProp` now also
    keeps them off each lane exactly (`Plan.offLanes`, `game/layout.js`, `game/world.js`). 600 builds clean.
  - *Attachments:* five war tails "buried in the hull" and one crest that "did not return" after stowing. War-only hull
    dressing laid down after the seats ran through them: the belt and its plates now stop either side of the tail's base,
    and the spine conduit runs from above the tail to below the crest (`mech/detail.js`, `mech/wires.js`). The tail
    faults stayed, though: the audit measured each tail against a hull cached by its legs check, built without a tail
    and so with the belt and conduit where the tail sits. It now measures each tail and mantle against its own frame's
    hull (`tests/attachment-audit.mjs`), and the war tails are well clear (0.36–0.52 against the 0.6 limit).
  - *Soak:* timed steps drew every frame, about a second each on CI's software renderer, so a screenshot timed out; steps
    are now timed without drawing (one untimed frame in 60 is drawn), and growth is measured after every mission has
    been visited once (each first visit adds its cached textures, 31 → 102, then flat).
  - *Playthrough bot:* the harness skipped the frame a hit killed the player, so deaths read 0; fixed
    (`tests/bot/harness.js`). The harder balance is intended (owner decision), so the nightly step is now
    `tests/bot/nightly.mjs`: each war mission played with a fitting bought kit, boss fights handed to `bossbot.js`, a few
    runs each; a mission fails when it wins none. The harness can now hold the clock (`HELD=1`, nothing drawn) and use a
    fitted mending pack (`MEND=1`).
  - New long-suite check `tests/boot-order.browser.mjs`: first load without debug, prologue on; fails if the hub is drawn
    between the boot card and the prologue (it fails on `5e8e5cf`, passes now, also with the prologue's code held back).
- **Heap pacing's largest request** is now a sixteenth of the reported device memory, 512 MB at most (was 768 MB);
  measured collections came at 64 to 320 MB.
- **New games start with 5000 coins** (was 300; `freshSave` in `core/save.js`, which also covers an empty slot and a
  save repaired after corruption).
- **Level tour stall:** the market boss name card's cream border on a zero-height bar stalled the first paint about
  60 ms; the inset card's bar is now drawn without it (`ui/story.css`).
- **Mid-fight hitch when a back unit comes ready:** the first slot flare of a session stalled a frame 55-80 ms with the
  page idle (mission 8 with a bought kit showed it about 20 s in, in both layers; any mission with a back unit had it).
  The HUD warm-up played the flare squeezed into 36 ms, alongside the scene warm-up, on an empty-metered slot, and none of
  that built what the real one needs. `warmFlare` (`core/warmcss.js`) now plays a back slot and the pilot special alone,
  dressed as play shows them and drawn through the whole 0.5 s, after the scene warm-up (about 0.6 s on the first load of
  each layer).

### Exotic weapons, seasonings, mantles, wardrobe, enemy ordnance, bestiary and shader/perf pass (after `dc88cfa`)
- **Ten exotic spatial & physics weapons:** two-body tether clacker (`w_clacker`), constricting onion-ring corral hoop
  (`w_onionring`), tethered spring-pendulum orbit yo-yo & recall (`w_yoyo`), growing Katamari cryo-snowball
  (`w_snowball`), self-batted slapshot puck (`w_puck`), multi-post taut clothesline tripwire (`w_tripwire`), living
  enemy-to-enemy steam/shock relay kettle (`w_kettle`), cursor-painted vector slash ribbon (`w_ribbon`), strafe-angle
  cocoon spool (`w_spool`), and subterranean cover-bypassing uppercut mole (`w_mole`) with bespoke Cozy/War 3D models
  (`mech/weapons-exotic.js`, `game/exoticweapons.js`, `tests/exotic-weapons.browser.mjs`), bringing weapons to `79`.
- **Seasonings (`wmod`), dorsal mantles, and zero-weight wardrobe (`hat` + `flair`):** twenty paid Seasonings / Weapon
  Mods with bespoke 3D shakers/rail modules mounted at `wmodMount`, universal adaptation across all 9 weapon kinds,
  culinary trait participation, and six cross-hand **Chef's Pairings** (`mech/wmods-build.js`, `game/seasonfx.js`,
  `tests/seasoning.browser.mjs`); twenty-nine dorsal Toppers / Mantles with procedural movers and zero-allocation combat
  behaviours (`mech/mantles.js`, `game/mantlefx.js`); headgear split out into a 16th `hat` part kind (`38` hats + empty = `39`,
  including `24` kinetic/articulated headpieces in `mech/wear-exotic.js`, migrated automatically in `core/save.js`) alongside
  `41` articulated kinetic shoulder-pole banners + empty (`42`, including `24` theatrical Sashimono, Hussar wing, folding
  Peacock fan, Torii gong, Ferris wheel, Wacky Tube Chef, and silk-ribbon rigs in `mech/flair-exotic.js`) at zero weight and
  zero power, with world reactivity, bystander cheers, `16` Trophy Hat/Banner milestone unlocks (`TROPHY_STYLE`), `12`
  thematic **Signature Outfit Duos** (`OUTFIT_DUOS`), Hangar **Photo / Capture** mode (`game/hangar-cam.js`), and a
  **Wardrobe / REGALIA** goal tracker (`mech/flair-data.js`, `mech/flair-build.js`, `mech/wear.js`, `game/flairfx.js`,
  `data/economy.js`), bringing the catalogue to `568` parts across `16` part kinds.
- **Interactive hostile ordnance and Giraffe boss overhaul:** 3D weapon-matched hostile shots and lobs, interactive
  projectile counterplay hooks, role ordnance synergies, and modifier ordnance (`game/enemyproj.js`,
  `tests/enemy-ordnance.browser.mjs`), plus an overhauled multi-stage Banana Split Giraffe broadcaster boss (`m5`),
  polished scene transitions, and whole-frame stat tradeoff & tier-upgrade (`grow`) previews in the Kitchen / Frame Bay
  (`ui/hangar-tradeoffs.js`).
- **Guest Book / Threat Index bestiary:** fourth sub-tab in the Hub's **Recipe Book / Chronicle** journal indexing `76`
  discovery-gated entries across visitors (`38`), vehicles (`7`), side-order guards (`10`), bosses (`5`), and squad/field
  tactics (`16`), with `???` undiscovered slots, progressive dressed 3D thumbnails, and Course Log cross-links
  (`ui/journal-bestiary.js`, `data/bestiary-*.js`), with `100%` JSDoc `checkJs` coverage across all `299` `.js`/`.mjs`
  files.
- **Bundle chunking, lazy loading, modular splits, and zero-GC spatial hash:** `vendor-three` Rollup chunking
  (`vite.config.js`), lazy dynamic imports for `Battle`, `warmlist`, `music`, `VignetteStage`, per-chapter
  `still-life-*.js`, and `tunepanel`, pure data extraction into `data/enemy-defs.js` and `game/world-shapes.js` so
  Title/Hub boot without pulling mission runtime modules, `main.js` split into `game/hangar-cam.js`,
  `game/shop-actions.js`, `game/campaign-flow.js`, and `game/tabs-comms.js`, zero-allocation `8m` combat spatial hash
  (`game/target-grid.js`), and expanded fast/nightly suites (`tests/report-slices.test.mjs`, unified `tests/ui/menus-nav.mjs`,
  `ui/guidance`, `backs`, and `seasoning` in `fast`, and `long-suite` in `nightly.yml`).
- **Shader, skinning, GPU upload, and frame-budget optimization pass + dual-layer cat favicons:** bit-exact 2-tap/4-tap
  ordered-dither PCF shadow early-out, `hpCls > 0.5` & War procedural surface early-outs, `const int[16]` Bayer tables,
  and skipped idle bloom passes (`core/pixel.js`, `gfx/build.js`, `game/water.js`, `game/scenery.js`); division-free
  cofactor normal skinning, per-render-pass `Skeleton._hpRenderId` upload deduping, distance wire-LOD & off-screen hostiles
  culling (`mech/bake.js`, `mech/wires.js`, `mech/mech.js`, `game/enemies.js`); shared sprite/FX geometries and
  `addUpdateRange` sub-buffer uploads (`gfx/sprites.js`, `gfx/fx.js`, `game/combat.js`, `game/cozy.js`, `game/hpbars.js`,
  `game/events.js`); spatial-grid `forEachObInBox` lob queries, sliced `bigPieces` & `snapStateSteps`, cached welded unit
  organs, pre-warmed `#cine .shutter.cut` + zero-reflow Web Animations restarts, Hangar CSS containment, off-thread
  `compileSceneAsync` Title diorama/Hangar pre-warming + snappier post-prologue arrival (`main.js`, `core/pixel.js`,
  `ui/vignette.css`, `ui/title.css`), and custom Cozy chef-cat / War headset-cat favicons (`ui/ui.js`, `index.html`).

### Exotic parts, ranged & back overhauls, chapters, journal, audio score and Hub/reel perf (after `9400db8`)
- **Exotic chassis, heads, tails, and snug monowheel:** twelve bespoke non-walking chassis across four waves — Archimedes
  screws, whirling Lazy Susan / gyro-top, steamroller drum, fajita airboat sled, conveyor hotpot / orbital pontoon,
  waffle-iron jaw-trap, gelato resurfacer / cryo-sled, eggbeater / Tesla-coil skates, mortar & pestle pile-driver, gravy
  sidewheeler, wind-up escapement, and dim-sum minelayer trolley (`mech/legs-exotic*.js`, `game/exoticlegs*.js`) — plus a
  resized snug wide monowheel (`legs_hotwheel`), twelve standalone appliance/creature heads (`mech/heads-exotic.js`) with
  per-head signature mechanics across all 61 heads (`mech/head-sigs.js`), twenty expansion tail rigs across eight
  non-spine kinematic archetypes (`mech/tails-exotic.js`, `game/tailfx-exotic.js`), and a bound **Sprint / Hustle** tier
  (`Shift` / `L3`, `1.38×` speed with full aim).
- **Expanded ranged arsenal, 3D munitions, and back-unit overhaul:** sixteen new ranged weapons with Cozy/War models and
  trigger/beam/projectile mechanics (`mech/weapons-new.js`, `game/rangedmech.js`); ten pooled 3D direct & lobbed munition
  archetypes, curved melee slash arcs, continuous beams, and material blast/zone profiles (`gfx/proj-shapes.js`,
  `tests/projectile-fx.browser.mjs`); twelve new shoulder heavy weapons & tactical packs plus nine species packs, active
  payoffs on former pure passives, and dual-mount (`bl` + `br`) stacking across all 46 active back units
  (`mech/backs-new.js`, `game/backmech.js`, `tests/backs.browser.mjs`), bringing the catalogue to 464 parts across 15
  part kinds, 44 pilots, and 29 extensions.
- **Chiaroscuro campaign chapters and Hub Journal:** four new 3-act procedural 3D still-life chapters (`break` on `m5`,
  `nursery` on `m7`, `guardian` on `m8`, and `epilogue` on `m10` in `gfx/still-life-*.js`, `data/vignettes.js`) alongside
  the cold-open `intro`; new **Recipe Book / Chronicle** Hub tab (`ui/journal.js`, `data/journal-data.js`) with 3-act
  triptych reel previews & replay, sortie/course logs with briefing and debrief replay, and evolving cast dossiers.
- **Generative audio score and weapon voices:** continuous stereo room/Chorus beds, tempo-synced damped stereo delay,
  16-bar B-sections, and boss harmonic tension (`core/audio-score.js`), plus distinct Market & War continuous weapon
  loops and fire voices (`core/audio-voices.js`) isolated from SFX voice stealing.
- **War-layer Frame Bay, fast swaps, Hub & vignette budgets, software-GL CI, and 100% `checkJs`:** bespoke War-layer
  Frame Bay rig with armoured turntable, gantry arms, racks, telemetry desk, and T.A.B.S. on watch (`game/hangar-war.js`);
  fast-path Hangar preview swaps (`mech/quick-swap.js`), shared thumbnail renderer with idle offscreen deferral, and
  `PointLight` scene parity across Hub and dual-scene vignettes (`LightRig.twin`, `VignetteStage` act pre-warm, analytical
  deformable splines/normals) enforced by `tests/lint.mjs`, `perf/hub-budget.browser.mjs`, `perf/vignette-budget.browser.mjs`,
  and `ui/hangar-clicks.browser.mjs`; camera-only `step(dt, 1, false)` fast path cutting software-GL CI + Pages deploys to
  ~10 minutes; 100% JSDoc `// @ts-check` + `checkJs: true` across all 269 `.js`/`.mjs` files (`tsconfig.json`, `docs/TYPES.md`).

### Performance, formations, bosses, entrances and closing (after `e82238b`)
- **Stepped loading and zero-late-compile warm-up:** missions build one step per frame behind a plain-DOM mission card
  with roster portraits, map preview, counterplay tips, deploy gate, and an ambient bed (`ui/loading.js`,
  `ui/loading-sound.js`). Every material, geometry, pooled frame (`game/framepool.js`), war-layer defeat shell, hostile
  vehicle, swarm instanced mesh, mission 5 reveal scene, coplanar floor bias (`game/overlaybias.js`), and HUD/boss-bar/
  result stylesheet (`core/warmcss.js`) is compiled and drawn once before play opens (`core/warm.js`, `game/warmlist.js`),
  with async `createImageBitmap` postcard capture (`main.js`), runtime work sliced across frames (`core/slices.js`), and
  budgets enforced by `npm run test:perf` (`perf/no-late-compile.browser.mjs`, `perf/freeze-budget.browser.mjs`).
- **Tougher hostiles, mission pacing, and par times:** ordinary hostiles carry `4×` hull (capped around ~15 s head-on)
  and `1.2×–1.75×` per-hit damage lifts (`data/tough.js`), balanced through awake headcount (`11` frame-equivalents),
  garrison/wave overlap, and rest pacing across `m1`, `m3`, `m4`, `m7`, `m8`, and `m9`; all ten mission `par` times in
  `data/missions.js` reset from measured bot medians.
- **Entrances ("nothing just appears"):** every hostile enters by a visible sky, vehicle, level, or layer method — drop
  pods, gliders, carriers, gates, lifts, hatches, wall breaches, tram/ferry landings, burrows, market cakes, or war taps
  (`game/entries.js`, `entries-sky.js`, `entries-veh.js`, `entries-level.js`, `entries-story.js`, `entries-ways.js`,
  `entries-kit.js`), with navigation rebuilt after level-way obstacles behind the loading screen, unfold protection while
  stepping out (`game/arrival.js`), and `standDown` holding ordinary arrivals back during boss fights.
- **Directional armour, weapon mechanics, and squad formations:** front/flank/back plating, weapon-class matchups
  (`rapid`, `heavy`, `beam`, `area`), breakable guard meters, diminishing stun/stagger caps (`game/control.js`), and
  parry/stagger reward caps (`game/armour.js`, `game/defencefx.js`, `data/tough.js`); distinct weapon triggers (charge,
  spin-up, burst, volley, reload, tether, blades) and elemental status combos (`chill`, `shock`, `sticky` in
  `game/weaponmech.js`, `game/status.js`); eight squad templates (`line`, `hunters`, `pack`, `wall`, `nest`, `battery`,
  `cell`, `crossfire` in `game/formations.js`, `game/roles.js`, `data/squads.js`, `ui/squadmark.js`) taught across the
  eight non-boss missions, plus expanded specialist archetypes (`19` in `game/archetypes.js`).
- **Boss kit, mini-bosses, and finales:** shared boss state machine with multi-phase movesets, breakable parts, weak
  arcs, interruptible channels, feints, punish windows, arena cover (`game/bosskit.js`, `game/bossstage.js`,
  `game/bosscover.js`, `data/bosses.js`), a segmented boss/part HUD bar (`ui/bossbar.js`), **Retry at boss**, and staged
  defeat beats on `hunt` bosses (`m4, m8`); ten bespoke mini-boss kits (`data/minibosses.js`); five non-boss mission
  finales (`game/finale.js`, `data/finales.js`) that resolve cleanly when the mini-boss falls.
- **Structural supports, bystanders, guidance, vignettes, and victory outro:** a support graph brings down roofs,
  lintels, arches, bunting, and walk-on bridge decks cleanly when their posts or walls fall (`game/supports.js`);
  market bystanders flee fights and return while war-layer sleeper pods shudder in place (`game/bystanders.js`);
  unified gold/lilac ground marks and prioritised HUD banners (`game/marks.js`, `ui/marklabels.js`, `ui/hudx.js`);
  procedural 3D still-life vignettes (`game/vignette.js`, `gfx/still-life.js`); a staged victory close that streams all
  remaining coins into the HUD total, poses, calls the extraction crate, and skips cleanly on keyboard, mouse, or gamepad
  input (`game/outro.js`, `core/input.js`).
- **Typechecking, lint guards, and test suites:** TypeScript + JSDoc (`// @ts-check`) with shared `HP.*` declarations
  (`src/types/*.d.ts`) and data contracts (`tests/types/contracts.mjs`); mid-line swallowed-comment detector in
  `tests/lint.mjs` (plus five swallowed statements fixed); browser-page `Math.random` seeded from `HP_SEED` in
  `tests/lib/headless.mjs`; new browser, data, and boss-bot suites wired into `tests/run.mjs`,
  `.github/workflows/ci.yml`, and `.github/workflows/nightly.yml`; system architecture documented in `docs/SYSTEMS.md`.

### Parts, weight and toughness (after `eada98f`)
- New ways of moving: the hot chip wheel (a hoop the frame rides inside, building speed in a straight line), four flying
  leg types, and own legs for all 43 species (serpents, a shark hull, carts, drones, sprinters, real kraken tentacles).
  Three new dashes: roll, burrow, glide. The look-alike bipeds and spiders now differ in stance and gait.
- A distinct hand for every arm set; weapon outlines by kind; lobbed, flame and missile weapons brought to four each.
- Two new slots: tail (14 parts) and mantle (11 parts). A signature projectile look for each species. Toppings, drinks
  and sides: pick up to three before a mission.
- Weight: every leg carries about 30% more, the hard limit became a slope (up to 115% with handling cut hard past 100%),
  and weight now matters below the limit. The starter frame sits at 65% full, down from 85%.
- Hostiles are about twice as sturdy and show it: breaks at 75 / 50 / 25% with debris, smoke and a brief reel, and hull
  pips over anything recently hit. Their damage and arrival rate were lowered to compensate.
- A close look at your own frame unfolding at mission start. Still no zoom once play begins.
- Fixes: a closed bridge could pen the player or a hostile for good; path guidance beside obstacles; the frame cap is a
  hard limit; every slot tab on the build screen reloaded the page (never published); the parts list jittered when the
  pointer rested on its last row.
- Tests: a tab-click smoke and a layout-stability check for the build screen; the browser smoke no longer draws every
  stepped frame, so it finishes on machines without a graphics card.
- Licence: MIT.

### Robustness
- Faults are reported, not swallowed: `report()` and `guard()` (`src/core/report.js`). A subsystem that keeps throwing
  is switched off with a notice; three thrown frames in a row stop the game with a "Something broke" panel and the save
  untouched. A lost graphics context pauses, explains, and reloads when it returns. A browser without WebGL 2 gets a
  readable message.
- Fixed: before the first battle every scene node was skipping its unforced world-matrix update (an
  `undefined === undefined` comparison in the held-subtree patch). Found by the new patch self-test.
- Saves: version 5; mission records validated; a corrupt save or one from a newer build is kept aside, not replaced;
  a refused write is reported once; three slots; export and import; reset per slot.
- Debug hooks are gated to development builds, localhost and `?debug`.
- Tests: `npm test`, `npm run test:long`, `npm run lint`; a browser smoke test and a soak test; seeded randomness;
  CI on every push with the deploy waiting for it; a nightly long suite. Harnesses moved into `tests/`.
- Build id and an About panel on the title and pause screens; loading splash; web manifest and page metadata;
  Latin-only fonts.

### Review fixes
- Weapons can hit flying targets; card figures computed from real behaviour; boss and mini-boss health.
- In-battle display: banner queue, floating-text cap, ability bar, low-health warning, interact on a controller.
- Audio: music level, priority voice stealing, music states, stereo and distance.
- Story: Tabs was fooled too; forty-one hatchlings; a correct epilogue; debriefs for missions 7 and 9; new portraits.
- Levels: distinct places for missions 7–10, dressed districts, visible side objectives and hazards.

### Interface
- The kitchen / frame bay rebuilt: grouped stats with capacity on top, live before-and-after figures, compact part rows,
  compare, try-on previews, sell-back within a visit, named outfits, quick picks, a test range, keyboard and pad.
- The mission list rebuilt: level preview, who you will meet, build card, difficulty, replay goals.

### Vehicles
- A shared vehicle kit; the tram, convoy, runaway truck, trolleys, couriers, floats and parked vehicles rebuilt on it.
- Eight hostile vehicles; ferries, boats, a cable car, a gun truck, a scooter, a supply drone, a recovery skiff, traffic.
- Set-pieces: the express run on the tram, a convoy ambush, the Siege Crawler boss.

### Arrivals
- Frames come down packed in drop pods and unfold in stages; ejection on defeat; lift-off on a win.

### The border
- Lower water with banks, real bridges with boat lanes, a skyline of large buildings, ten border themes, and a layout
  check that nothing on the camera side hides the floor.

### Hostiles and missions
- A director: caps scaled to level size, garrisons, patrols, pacing, announced reinforcements.
- Three swarm kinds, surges and nests; thirteen archetypes; squads that use cover and flank; modifiers; a mini-boss per
  mission. Fewer bullets, more marked moves. Rebalanced so a dodging bot that can lose wins all ten missions.
- Difficulty settings that scale numbers as well as damage.

### War-layer defeats
- A defeated frame splits open in stages and what was inside spills out; about one pilot in five survives, crawls out
  and can be recovered. A setting controls how graphic this is.

### Frames
- Wiring, plated armour, markings and lamps in the war layer, then a readability pass (big shapes, few bold features,
  one Chorus pink). Attachment audit extended to cables and the stowed pose.

### Camera
- No zoom of any kind during play.

### Earlier in the session
- Sequel story (the Chorus, the Long Table, a trustworthy Tabs); the cozy pass; pixel-art rendering at 720 rows;
  shaped levels with districts, full destructibility, side objectives, events and machines; performance work
  (one-pass colour and normals, skinned hostile frames).

## 0.1.0 — first public build
