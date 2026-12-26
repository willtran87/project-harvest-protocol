# Harvest Protocol

A mission-based isometric mech combat game. Everything on screen is a 3D model
rendered through a pixel-art pipeline, so it reads as high-resolution pixel art.

Play in the browser: https://willtran87.github.io/project-harvest-protocol/

A sequel to `project-food-animals`. The Neural Overmind is gone and the Ark is
open, but Tabs (honest now) has found a second hivemind in the sealed half of
the Ark: the Chorus, which keeps hundreds of food-animal pilots asleep in a
pleasant market dream called the Long Table while they fly its frames. You are a
food animal who volunteered to go in. Break a frame and its pilot wakes.

The market layer is the Chorus's dream; the war layer is what is really there.
Tabs talks in catering words while you are inside the broadcast because the
Chorus is listening, and tells you the truth throughout. The first five missions
run inside the dream; it fails when the Banana Split Giraffe, its broadcaster,
falls. The Chorus began as frightened nursery hatchlings holding on to each
other, appears as the Maitre d', and is severed in the final mission: everyone
wakes, including some who had chosen to stay.

## Screenshots

![Harvest Protocol isometric title plaza showing the Sandwich Tortoise mech and menu](docs/screenshots/title.jpg)

| The Kitchen (Frame Bay) | Isometric Mech Combat |
| :---: | :---: |
| ![The Kitchen build screen showing the Toast Tortoise mech, utensils shelf, and live frame stat tradeoffs](docs/screenshots/hangar.jpg) | ![Course 1 Breakfast Rush combat around the teapot bandstand against hostile food-animal mechs](docs/screenshots/combat.jpg) |
| *Customizing frame parts, utensils, and seasonings in the Kitchen* | *Isometric mech combat in Course 1: Breakfast Rush* |

## Run

```powershell
npm install
npm run dev        # http://127.0.0.1:5199
npm run build      # static build in dist/
npm run lint       # syntax, swallowed-comment, debug-global, hot-loop, and WebGL/PointLight budget checks
npm run typecheck  # TypeScript checkJs pass over all 308 JS/MJS files and data contracts
npm run test:quick # fast Node checks without Playwright (~2 min)
npm test           # the fast suite (build first; set HP_DIST=<dir> to test another build folder)
npm run test:long  # the nightly set: full attachment audit, seeded layouts, full browser suite
npm run test:perf  # mission, Hub & vignette frame-budget, fast-swap, and no-late-shader-compile checks (needs a real GPU)
```

Node 20 or newer. The browser tests use Playwright; run `npx playwright install chromium` once.

**Privacy:** the game makes no network requests beyond loading its own files. Saved games live in this browser's
`localStorage` and nowhere else; there are no analytics.

**Licence:** MIT (see `LICENSE`).
Third-party pieces keep their own licences: three.js (MIT), Pixelify Sans and Silkscreen (SIL Open Font Licence).

## Controls

| Input | Action |
|---|---|
| WASD | Move (legs turn independently of the torso) |
| Mouse | Aim the torso |
| LMB / RMB | Left / right arm weapon |
| Shift | Sprint / Hustle (1.38× speed while pep holds, full aim) |
| Space | Dash (boost, jump, or ram depending on legs) |
| F | Pilot special |
| Q / MMB | Left back unit |
| E | Right back unit |
| R | Vent heat |
| G | Use / call: machines, the tram, rides (ferry, cable car, gun truck, scooter), the convoy turret, and the supply drop |
| M, or hold Tab | Larger map |
| Esc | Pause (settings, key bindings, field guide) |
| F9 | Switch between the market layer and the war layer (in the kitchen / frame bay only) |
| ` (backquote) | Tuning panel: motion and feedback sliders, frame-rate readout |

Every action, including the two fire buttons, sprint, interact and pause, can be rebound in Settings (title screen or pause
menu). A gamepad also works: left stick move, right stick aim, LT / RT weapons, L3 sprint, A (or R3 right-stick click) dash, B vent, X use / call,
Y special, LB / RB back units, Start pause; pad buttons can be remapped in Settings, with dead zone, sensitivity, invert and stick swap.

Settings also hold: difficulty (Gentle / Standard / Spicy — scales hostile numbers as well as damage), how graphic the
war layer's remains are (Full / Reduced / Off), short or full arrival sequences, text size, screen shake, flashes, a
colour-blind palette, captions for sound cues, and three save slots with export and import.

In the kitchen (frame bay): hover a part to try it on, click to wear what you own, and use the card's button to buy,
with live whole-frame stat tradeoffs and upgrade previews. Anything bought on this visit can be handed back for what
you paid until you leave. "Test kitchen" opens a practice range with dummies; **Photo / Capture** hides the panels to
orbit, tilt, zoom, pose, and save a frame snapshot. Outfits (O) keep four named builds; "Pick for me" (P) suggests one.
Alongside the build screen and the order sheet, the **Recipe Book / Chronicle** journal holds four tabs: all five 3D
chiaroscuro campaign chapters, mission briefings and debriefs, a discovery-gated **Guest Book / Threat Index** bestiary
(`76` entries with 3D models and counterplay notes), and evolving cast dossiers.

## Game shape

- 10 missions, each with a market and a war-layer skin, framed by five 3D chiaroscuro still-life chapters (`intro`,
  `break`, `nursery`, `guardian`, `epilogue`). Levels are shaped (trails, islands, lakes, piers, crescents…), split into
  named districts, and edged by water with banks and bridges, a town on a terrace, or a drop, with a skyline behind.
  Everything in them breaks.
- Your frame: head, body, arms, legs, two weapons, two weapon seasonings/mods, two back units, two shoulder mounts, a
  tail and a dorsal topper/mantle, plus a dash drive, tunes, perks, coat patterns, zero-weight hats and kinetic banners.
  63 leg types including 12 exotic non-walking chassis (Archimedes screws, whirling Lazy Susan, steamroller drum,
  airboat skillet, orbital pontoon, waffle-iron jaw-trap, cryo-resurfacer, Tesla skates, mortar pile-driver,
  sidewheeler, wind-up escapement, minelayer trolley), a snug wide monowheel, flyers, coils and species legs. Weight is
  a slope, not a wall: up to 115% of what the legs carry, with handling cut hard past 100%. Before a mission you pick up
  to three of 24 toppings, drinks or sides.
- Hostiles: about 20 frame types plus elite versions, 19 specialist archetypes with a signature move each (brawler, prism
  laser, custard lobber, snare trapper, splitter, burrower, tether, hook, cloaked stalker, conductor…), three swarm kinds
  that arrive in dozens, eight vehicles (troop carrier, siege crawler, relay truck, harvester, outriders, gunship, ram
  truck, dispenser van), eight named squad formations, a named mini-boss per mission, and the bosses.
  Hostiles shoot little, with weapon-matched interactive ordnance; their big moves are marked on the ground first, and
  stepping out of the mark is the game.
- A director paces each mission (quiet, skirmish, peak), keeps squads asleep at their posts until you find them, and
  brings reinforcements in through gates, docks, tunnels, the tram, pods from above or a troop carrier.
- Frames arrive packed in a drop pod and unfold. In the war layer a defeated frame splits open and what was inside comes
  out; about one pilot in five survives, and can be recovered. In the market layer the sleeper yawns, sits and goes home.
- Vehicles: a tram you can ride and call, a convoy to escort (and one to ambush), ferries, a cable car, a gun truck, a
  courier scooter, a supply drone, parked vans with alarms, and traffic that gets out of the way.
  Objective types: clear-out, delivery, hold-out, convoy defence, chase, ace hunt, bosses, plus a side objective each.
- 568 parts across 16 part kinds (`61` heads with per-head signature mechanics, `51` cores, `39` arm sets, `63` leg sets,
  `79` weapons including `10` exotic spatial/physics weapons, `47` back entries including `46` active/tactical packs,
  `43` tails, `30` dorsal mantles/toppers, `16` shoulder mounts, `21` seasonings/weapon mods with 3D rail mounts and 6
  cross-hand Chef's Pairings, `12` dash drives, `6` tunes, `12` perks, `7` patterns, `39` hats including `24` kinetic
  headpieces, `42` kinetic banners with `12` Signature Outfit Duos and `16` Trophy unlocks) plus paint. Builds are limited
  by leg load and core power output (hats and banners are weight- and power-free).
- 44 pilots (starter plus one per species; a passive plus an active special on F) and 29 extensions (two to four sockets
  depending on body size). Defined in `src/mech/mods.js`.
- Missions pay out a base reward, par-time and hull bonuses, and salvage collected in the field.
  Cleared missions can be replayed at half pay.
- Progress saves to `localStorage` (`harvest-protocol-save-v1`, plus `-s1` and `-s2` for the other two slots). A save
  that cannot be read is kept under `…-corrupt`, not deleted; one from a newer build is copied to `…-newer` first.

## Code map

See `docs/SYSTEMS.md` for the full mission lifecycle and per-system interface table, `docs/PERFORMANCE.md` for the
frame-budget and warm-up rules, `docs/TYPES.md` for the JSDoc typechecking setup, and `docs/WORKING.md` for repository
conventions.

- `src/core/pixel.js`: the model-to-pixel-art renderer (low-res isometric render, depth/normal
  outlines, dithered quantise, texel-snapped camera, integer upscale, bloom, glitch).
- `src/gfx/`: geometry builder and the shared model shader — surface patterns, spring sway, damage states,
  character mask (`build.js`), particles and effects (`fx.js`), 3D munition geometries (`proj-shapes.js`), ground
  textures, 3D vignette chapters (`still-life.js`, `still-life-*.js`).
- `src/mech/`: part catalogue and stats (`parts.js`), food-animal and exotic chassis/head/tail/mantle/wardrobe models
  (`animal.js`, `heads-exotic.js`, `legs-exotic*.js`, `tails-exotic.js`, `mantles.js`, `flair-build.js`,
  `flair-exotic.js`, `wear.js`, `wear-exotic.js`), weapon, seasoning, and back-unit models (`builders.js`,
  `weapons-new.js`, `weapons-exotic.js`, `wmods-build.js`, `backs-new.js`), fast Hangar swaps (`quick-swap.js`), and
  assembly/IK animation (`mech.js`).
- `src/game/`: arenas and props, wreckage (`wrecks.js`), per-weapon, exotic-weapon, seasoning, back-unit, mantle,
  wardrobe, exotic-chassis, and hostile-ordnance mechanics (`weaponmech.js`, `rangedmech.js`, `exoticweapons.js`,
  `seasonfx.js`, `backmech.js`, `mantlefx.js`, `flairfx.js`, `exoticlegs*.js`, `enemyproj.js`, `weaponfx.js`),
  world/collision/navigation (`world.js`, `world-shapes.js`, `target-grid.js`), player, enemies, bosses (`bosskit.js`,
  `bosses.js`), Hub camera/shop & campaign flow (`hangar-cam.js`, `shop-actions.js`, `campaign-flow.js`, `tabs-comms.js`),
  projectiles, and the mission runtime (`battle.js`).
- `src/data/`: mission definitions (`missions.js`), shared hostile/vehicle/mini-boss definitions (`enemy-defs.js`), bosses
  (`bosses.js`, `minibosses.js`, `finales.js`), squads (`squads.js`), entrances (`entries.js`, `entryways.js`), toughness
  and armour (`tough.js`), story script, journal reels/notes/dossiers and bestiary (`journal-data.js`, `bestiary-*.js`),
  surges, border themes, vignettes (`vignettes.js`).
- `src/ui/`: DOM interface — title and settings, mission loading card (`loading.js`), the build screen (`hangar-ui.js`,
  `hangar-tradeoffs.js`), the mission list (`orders.js`, with its level plan `orders-map.js` and postcard picture
  `orders-postcard.js`), the campaign journal & bestiary (`journal.js`, `journal-bestiary.js`), dialogue and portraits,
  the in-battle display (`hudx.js`, `bossbar.js`, `squadmark.js`, `marklabels.js`, with label layout in `tagboxes.js`,
  one talking panel at a time in `talkturn.js`, and write-on-change helpers in `domwrite.js`), results, the fault notices
  (`faultui.js`), and the menu presentation rules from the visual polish passes (`menu-polish.css`).
- `src/types/`: ambient `HP.*` type declarations (`*.d.ts`) verified by `npm run typecheck` and `tests/types/contracts.mjs`.
- `src/core/audio.js`, `audio-score.js`, `audio-voices.js`: synthesised SFX, per-weapon Market/War voices, and generative
  stereo music/ambience; there are no audio files.
- `src/core/report.js`: where faults go (`report`, `guard`), the debug switch, and the browser capability check.
- `src/core/three-patches.js`: every change made to three.js itself, pinned to its version, with a boot self-test.
- `src/core/save.js`: the save shape, its migrations, slots, export and import.
- `src/core/warm.js`, `warmcss.js`, `slices.js`: load-time shader/asset/CSS warm-up and sliced background frame work.
- `src/core/heappace.js`: keeps the browser's memory collections short and regular during a mission (every 10 s and at
  its end), so the long one never lands mid-fight or on the results card.

 Combat, AI, and staging modules, by what they own: `director.js` and `arrival.js` (pacing, garrisons, unfold protection),
`entries.js` / `entries-kit.js` / `entries-sky.js` / `entries-veh.js` / `entries-level.js` / `entries-story.js` /
`entries-ways.js` (every way hostiles enter the field), `tactics.js` / `formations.js` / `roles.js` / `modifiers.js` /
`armour.js` / `defencefx.js` / `control.js` (squad formations, directional plates, guard meters, role coordination,
stagger/slow control rules), `bosskit.js` / `bossstage.js` / `bosscover.js` / `miniboss.js` / `finale.js` (bosses,
mini-bosses, non-boss finales), `archetypes.js` and `swarm.js` (specialist hostiles and swarms), `moves.js` /
`telegraph.js` / `status.js` (marked moves and statuses), `remains.js` and `framefx.js` (war-layer defeats and hull
damage states), `drops.js` and `mech/stow.js` (pods, crates, and the unfold), `outro.js`, `vignette.js`, and
`vignette-score.js` (the victory close and story cut-scenes), `supports.js` (structural collapse graph), `bystanders.js`
(fleeing folk and sleeper pods), `framepool.js` / `warmlist.js` / `overlaybias.js` / `view.js` (pooled hostile frames,
warm-up registry, coplanar floor bias, screen-bounds helpers), `vehkit.js`, `tram.js`, `convoy.js`, `parked.js`,
`hvehicles.js`, `vehicles-friendly.js`, `vehmissions.js` (vehicles), `water.js`, `bridges.js`, `edge.js`, `skyline.js`
(the border), `trunks.js` (the Chorus's cabling), `layout.js` and `marks.js` (route checks and ground beacons),
`mech/wires.js`, `mech/warsurf.js`, `mech/detail.js`, `mech/gold.js` (frame dressing).

The rest, by folder:

- `src/core/`: `input.js` (keyboard, mouse and gamepad mapped onto fixed codes; rebinding), `music.js` (what the
  score follows in a battle), `theme.js` (the two layers and their text helpers), `tune.js` (live-tunable feel
  values), `util.js` (shared math helpers and the seeded random source).
- `src/data/`: `economy.js` and `economy-apply.js` (prices, payouts, rewards, wardrobe/arsenal goals, applied on import),
  `enemy-defs.js` (shared enemy, archetype, vehicle, and mini-boss definitions), `hordes.js` (swarm
  kinds, surges, nests), `toppings.js` (the pre-mission pick), `tough.js` and `control.js` (hull/damage lift,
  directional armour, and stun/stagger tables), `borders.js` (what stands beyond each level's edge), `minicalls.js`
  (mini-boss callouts), `bestiary-data.js` / `bestiary-visitors.js` / `bestiary-late.js` / `bestiary-guards.js` /
  `bestiary-bosses.js` / `bestiary-tactics.js` (discovery-gated 76-entry Guest Book / Threat Index).
- `src/game/`: `world-shapes.js`, `arenas.js`, `places.js`, `props.js`, `landmarks.js`, `scenery.js`, `structures.js`, `setdress.js`, `cozy.js`
  (what a level is made of and dressed with), `level.js`, `content.js`, `events.js`, `machines.js`, `zones.js` (set pieces,
  side tasks, events and hazards, usable machines, ground zones and drops), `destruct.js` (hull and collapse for
  everything in a level), `combat.js`, `target-grid.js`, `enemyproj.js`, and `melee.js` (projectiles, shells, 8m spatial
  target hash, interactive hostile ordnance, pickups, close-quarters strikes), `munitions.js`, `speciesfx.js`, `cues.js`,
  `tailfx.js`, `tailfx-exotic.js`, `mantlefx.js`, `flairfx.js`, `seasonfx.js`, `shoulderfx.js`, `pickart.js` (what shots,
  seasonings, abilities, tails, mantles, hats/banners, shoulders, and pickups do and look like),
  `bossphase.js` (boss thresholds), `cine.js`, `campaign-flow.js`, and `tabs-comms.js` (fly-ins, boss introductions, the
  finishing beat, results postcards/payout routing, and live Tabs commentary),
  `allies.js` (wingmates), `strays.js` (hostiles that got stuck), `hpbars.js` (hull pips), `archetype-models.js` and
  `hvehicle-models.js` (models for the new hostiles and the hostile vehicles), `hangar.js`, `hangar-war.js`, `hangar-cam.js`,
  `shop-actions.js`, and `title-diorama.js` (the Market/War hub, turntable/Photo Mode, shop actions, and title scenes).
- `src/gfx/`: `lights.js` (dynamic lights and the sun rig), `sprites.js` (shaped particles), `textures.js`
  (procedural ground textures and decals), `still-life-kit.js` / `still-life-acts.js` / `still-life-head.js` /
  `still-life-newt.js` / `still-life-sculpt.js` / `still-life-break.js` / `still-life-nursery.js` /
  `still-life-guardian.js` / `still-life-epilogue.js` (procedural 3D still-life actors, sculpts, and campaign chapters).
- `src/mech/`: `species-data.js`, `species-build.js`, `species-pal.js`, `species-ref.js`, `cores-cozy.js`, `arms.js`, `frame-data.js`,
  `defence-data.js` (the species roster, chassis/arm builders, palettes, and frame/defence metadata), `heads-exotic.js` and
  `head-sigs.js` (standalone appliance/creature heads and per-head signature mechanics), `legs-new.js`, `legs-polish.js`,
  and `legs-exotic*.js` (running gear, exotic chassis, and leg details), `limb-sigs.js` (arm and leg signature mechanics),
  `extras-data.js`, `wmods-build.js`, and `mods.js` (extra slots, 3D seasonings/pairings, pilots, extensions),
  `tailmantle.js`, `tailmantle-data.js`, `tails.js`, `tails-exotic.js`, `mantles.js`, `shoulders.js` (tails, dorsal
  mantles/toppers, and shoulder mounts), `flair-data.js`, `flair-build.js`, `flair-exotic.js`, `wear.js`, `wear-exotic.js`
  (hats, kinetic banners, Outfit Duos, and trophy wardrobe), `sockets.js` (where parts sit on a measured body), `anim.js`
  (sway, anticipation, squash), `soft.js` (market softness), `bake.js` (draw-call reduction and detail levels).
- `src/ui/`: `ui.js` (screens and the base display), `hangar-chips.js` and `hangar-tradeoffs.js` (build-screen chips and
  whole-frame tradeoff/upgrade previews), `portraits.js` / `portraits-cast.js` / `portraits-kit.js` (dialogue portraits),
  `thumbs.js` (part, bestiary, and still-life thumbnails), `guide-data.js` (field guide and tips), `voc-data.js` (one
  vocabulary per layer), `loading-data.js` and `loading-sound.js` (loading copy and audio bed), `tunepanel.js` (the
  tuning panel), `fonts.css` (the two pixel faces, woff2 only), `transitions.css`, and one stylesheet per screen family.
- `src/dev/`: the model gallery behind `gallery.html` (development only).

Conventions: one module per system with `constructor(game)`, `update(dt)`, `dispose()`, registered in `battle.js`
behind `guard()`; new files start with `// @ts-check`; data tables sit at the top of the file that owns them (or in
`src/data/`); market text never uses combat words (`naming-audit.mjs`); static scenery sets `matrixAutoUpdate = false`.

## Tests

| Script | What it checks | Time |
|---|---|---|
| `lint.mjs` (`npm run lint`) | syntax of every file, mid-line swallowed comments, gated debug globals, still-life hot loops, WebGLRenderer & `PointLight` caps | ~5 s |
| `typecheck.mjs` (`npm run typecheck`) | TypeScript `checkJs` over all 308 `.js`/`.mjs` files and `tests/types/contracts.mjs` | ~20 s |
| `save-migration.test.mjs`, `input-binds.test.mjs`, `report-slices.test.mjs` | old/damaged saves, slots, backups, export/import; rebinding rules; fault circuit-breaker & frame-slice scheduler | < 1 s |
| `naming-audit.mjs` | market and war names; no combat words in market text | < 1 s |
| `weapon-identity.mjs`, `ability-cues.mjs`, `audio-cues.mjs` | weapons and abilities are distinct; every sound cue exists | < 1 s |
| `boss-data.test.mjs`, `squads-data.test.mjs` | boss, mini-boss, finale, and squad template invariants | < 1 s |
| `balance-sim.mjs --check` | the difficulty curve has no spikes or dips | < 1 s |
| `fx-smoke.mjs` | effects run headless | 1 s |
| `gait-audit.mjs` | planted feet do not slide; muzzle offsets | ~30 s |
| `layout.test.mjs` | every level: routes, bridges, boat lanes, sightlines (`--seeds 30` in `test:long`) | ~70 s |
| `attachment-audit.mjs` | every part sits on its body (`--only=cable,legarm --quick` in fast; full + `--only=stow` in long) | ~80 min full |
| `smoke.browser.mjs`, `debug-gate.browser.mjs` | built game loads, missions start in both layers without faults; prod hides debug hooks | ~1 min |
| `ui/tabs-smoke.browser.mjs`, `ui/hangar-clicks.browser.mjs`, `ui/loading.browser.mjs` | build/order tabs, real-mouse Kitchen/Frame Bay hover & buy/equip clicks, loading card + deploy gate | ~1–2 min |
| `ui/layout-stability.browser.mjs`, `ui/guidance.browser.mjs`, `ui/menus-nav.mjs` | nothing on build/orders resizes or scrolls (`--all` in long); banner queue, beacons, captions, and `1024x640` HUD (in fast); keyboard/pad title, settings, and orders navigation | minutes |
| `supports.browser.mjs`, `flat-stack.browser.mjs` | destroyed supports leave nothing hanging in the air; coplanar flat surfaces do not z-fight | minutes |
| `armour.browser.mjs`, `weapons.browser.mjs`, `exotic-weapons.browser.mjs`, `seasoning.browser.mjs`, `backs.browser.mjs`, `projectile-fx.browser.mjs`, `enemy-ordnance.browser.mjs`, `squads.browser.mjs`, `control-chain.browser.mjs` | directional armour, guard meters, weapon mechanics, 10 exotic spatial weapons, 20 seasonings & Chef's Pairings, 46 back units, 3D munitions, interactive hostile ordnance, shield walls, formations, stun caps | ~1–6 min |
| `entries.browser.mjs`, `entry-ways.browser.mjs`, `arrivals.browser.mjs` | every sky, vehicle, level, and layer entrance; pod unfolds leave finite, visible frames | minutes |
| `bystanders.browser.mjs`, `outro.browser.mjs` | bystanders flee and return; victory coin stream matches results total and skips cleanly (key, mouse, or pad) | minutes |
| `perf/no-late-compile.browser.mjs`, `perf/freeze-budget.browser.mjs`, `perf/hub-budget.browser.mjs`, `perf/vignette-budget.browser.mjs` | `npm run test:perf`: zero late shader compiles, mission frame budgets, Hub `PointLight` parity, fast swaps, Kitchen & 5-reel vignette frame budgets | minutes |
| `soak.browser.mjs` | memory and step time over many start-and-leave cycles (steps timed without drawing) | ~5 min (GPU), ~15 min (software GL) |
| `boot-order.browser.mjs` | first load as a player gets it (no debug, prologue on): boot card, then prologue, never the hub between; also with the prologue's code held back 6 s | ~35 s |
| `bot/run.mjs`, `bot/boss.mjs`, `bot/mini.mjs` | scripted players (`BOT=smart LOS=1`, `PROFILE=typical`, `FULL=1`, `PRE=1`, `HELD=1`, `MEND=1`, `KIT=k4\|k7\|k10`, `DIFF=`); `ui/*.mjs` walk menus by key/pad | minutes |
| `bot/nightly.mjs` | the nightly playthrough gate: every war mission with a fitting bought kit, a few runs each, judged by a win count (table in the file) | ~35 min (software GL, nothing drawn) |
| `layout-seeds.browser.js`, `threat-measure.browser.js`, `gallery-sink.mjs` | dev-server seed/DPS probes and `gallery.html` regression capture | manual |

`npm test` runs the fast set with a seeded `Math.random` in both Node and the browser (`HP_SEED` / `--seed=N`, printed
on failure); set `HP_DIST=<dir>` to run browser checks against an isolated build directory instead of `./dist`.
`.github/workflows/ci.yml` runs the fast set on every push and gates the Pages deploy; `nightly.yml` runs the full
attachment/layout audits, 20-cycle soak & 10-mission playthrough bot, and `npm run test:long`.

## Debug hooks

Debug hooks exist on a development build, on localhost, or with `?debug` in the address. The published game does not
expose them otherwise.

- `?m=m3` starts a mission directly (`?cine=1` keeps the fly-in); `?theme=horror` forces the war layer; `?god=1` gives a
  huge hull; `?save=name` uses a throwaway save namespace; `?intro=1` / `?intro=0` forces or skips the cold-boot vignette;
  `?roles=off`, `?armour=off`, `?control=off`, `?tough=off`, `?bosskit=off` toggle combat subsystems for A/B measurement.
- `window.__hp`: `grant(n)`, `unlockAll()`, `await start(id, { cine, warm })` (or `whenReady()` / `ready`),
  `theme('cozy' | 'horror')`, `win()`, `layout()`, `topDown(size)`, `squads(show)`, `warm`, `slices`, `app.atBoss`, and
  the deterministic clock: `hold(on)` stops the frame loop, `step(dt, n, draw)` advances `n` fixed steps (`draw = false`
  updates camera matrices only without rendering unless `n > 1`, which draws only the final step), `advance(ms)` steps by milliseconds.
- `window.__hpFaults`: what `report()` has counted this session, with the first stack for each tag.
- `window.render_game_to_text()` returns a JSON snapshot of the current state.
- F8 shows the level plan (routes, reserved ground, faults). `gallery.html` (development server only) shows every
  part and hostile on a sheet.

In the hangar, drag the frame to turn it; picking a slot moves the camera to that part.

Press ` (backquote) at any time for the tuning panel: sliders for recoil, flinch, arm swing, head lead, crouch, shake and hit freeze, with a frame-rate readout. Values are saved locally.

Battlefield extras: some weapons and back units leave ground zones (slowing pools, burning patches), the Lunch Box deploys a sentry gun, and defeated hostiles sometimes drop a power-up (rapid fire, coolant flush, repair).

More battlefield mechanics: gravity wells that drag hostiles together, cluster shells, rebounding slugs, a siphon beam that repairs the hull, a short-range teleport, a repair beacon and a called-in strike. Some hostiles leave a red hazard patch where they fall: fire from flamers and bombers, a slowing spill from rollers.

Positioning matters: shots into a hostile frame's back deal 30% more. Overheating scalds the ground around you. Other additions: lobbed shells that clear cover, homing darts, a freezing beam, a weapon that hits harder as heat rises, a decoy, an instant barrier and a time brake.

Species roster: every species from the reference roster has its own head and body, with signature limbs, weapons and back units for many. Parts carry flavour tags (Breakfast, Bakery, Ocean, Sweet, Spicy, Street, Snack, Fresh): three or five parts of one flavour give a set bonus, and a matching head and body give a kit bonus. Click a head or body you are already wearing to grow it into its next form (three upgrades each). There is one pilot per species.

Movement: hold Shift to sprint ("Hustle" in the market) at 1.38× speed with full aim, or hold Space to keep dashing (both drain pep) and steer with the movement keys. Dashing spoils your aim, but the first shot after a dash hits 35% harder, and near misses while dashing give pep back. In the market layer defeated frames pop into a dish you can collect; in the war layer they break apart. Arenas have far more to smash, some of which leaves fire, a spill or a flour cloud behind, plus a per-arena hazard and an optional hot table to hold for a reward.

Market layer: a crowd watches from the edges and jumps when you do well, bounce pads on the avenues throw you forward, five ingredients are hidden in each arena (find them all for a bonus), and a finished order ends in fireworks. From the third mission the war layer flickers through for an instant; late in the war the market flickers back.

Market-layer effects are rounded and drift gently; nothing burns or sparks there. Hits read as servings, guests swell as they fill up, a tram crosses on the rails now and then, and Tabs comments throughout, a little more insistently each mission.

Back units: there are two back hardpoints, left and right. Q (or middle mouse) triggers the left pack and E the right; each has its own cooldown and charges. A single unit sits centred at full size, a pair sits side by side.

More ways to build: a mount on each shoulder, a 3D seasoning/mod on each weapon (with cross-hand Chef's Pairings), a dorsal topper/mantle, a dash drive you can pick separately from the legs, tuning presets, a knack, a coat pattern, and zero-weight hats and kinetic banners carried behind the shoulders. Bigger bodies have more extension sockets (two to four). Four outfits can be kept and swapped in the hangar.

Layers: once the market has broken, a button in the hangar switches between the market layer and the war layer. F9 does the same. Before the break (mission 5) neither does anything. A mission keeps the layer it started in.
