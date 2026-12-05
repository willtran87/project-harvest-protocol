# Systems and mission flow

How a mission runs from launch to the results card, which file owns each system, and the seams between them. Read this
with `docs/WORKING.md` (editing and test rules), `docs/PERFORMANCE.md` (frame budget and warm-up rules), and
`docs/TYPES.md` (`// @ts-check` and `src/types/*.d.ts`).

---

## 1. Mission lifecycle (launch → results)

`App` in `src/main.js` owns the top-level state (`'title'`, `'vignette'`, `'hub'`, `'loading'`, `'battle'`, `'result'`,
`'reveal'`, `'epilogue'`), delegates Hub camera/Photo Mode (`src/game/hangar-cam.js`), shop/equip/preset actions
(`src/game/shop-actions.js`), post-mission/story/reality-break routing (`src/game/campaign-flow.js`), and live Tabs
commentary (`src/game/tabs-comms.js`), lazy-loads `Battle`/`warmlist`/`music` (`loadBattleDeps`) and `VignetteStage` +
individual `still-life-*.js` chapters on demand, and drives the single `PixelRenderer` (`src/core/pixel.js`), `AudioSys`
(`src/core/audio.js`), `Input` (`src/core/input.js`), and `UI` (`src/ui/ui.js`).

### 1.1 Launch and pre-mission setup (`hub` → `loading`)
1. **Order sheet (`src/ui/orders.js`):** picks the mission (`src/data/missions.js`), difficulty (`save.settings.diff`),
   and up to three owned toppings, drinks, or sides (`src/data/toppings.js`), reading pure arena footprints from
   `src/game/world-shapes.js` and roster metadata from `src/data/enemy-defs.js` without loading battle runtime code.
2. **Pre-mission briefing (`src/ui/ui.js`, `src/data/story.js`):** plays `<id>_pre` dialogue on first launch unless
   `app.skipCine` is set (`?m=m1` without `?cine=1`, or `__hp.start(id)` without `{ cine: true }`).
3. **Loading screen (`src/ui/loading.js`, `src/ui/loading-data.js`, `src/ui/loading-sound.js`):** `openLoading(app, m)`
   builds a plain-DOM mission card inside `#fade` (roster portraits, map preview, build summary, mission-specific
   counterplay tips, and an ambient audio bed). CSS animations stay on `transform` and `opacity` so they keep moving
   while set-up steps run on the main thread.

### 1.2 Stepped build and warm-up (`App._loadBattle` + `Battle._build`)
`new Battle(app, mission, { stepped: true })` (`src/game/battle.js`) returns a generator (`battle.steps`) that yields one
named step per browser paint so the loading bar advances and early GPU work overlaps CPU setup:

| Step | What is built | Key owner(s) |
|---|---|---|
| `world` | Shaped ground, districts, obstacles, SDF/flow nav grid, water, bridges, border, skyline, static geometry merge | `world.js`, `arenas.js`, `layout.js`, `water.js`, `bridges.js`, `edge.js`, `skyline.js`, `scenery.js` |
| `effects` | Particle pools, decals, wrecks, war-layer remains pool, hull bars, ground zones, projectiles, instanced pickups, `Outro`, `FramePool` | `gfx/fx.js`, `wrecks.js`, `remains.js`, `hpbars.js`, `zones.js`, `combat.js`, `outro.js`, `framepool.js` |
| `player` | Player `Mech`, limb/weapon/pilot/topping stats, flow field | `player.js`, `mech/mech.js`, `mech/parts.js`, `mech/mods.js` |
| `level` | Destructible structures, walk-on decks, roofs, support graph (`destruct.hung`), beacons, parcels | `level.js`, `structures.js`, `destruct.js`, `supports.js`, `marks.js` |
| `objective` | Objective state machine (`O.update`), finale controller (`Finale`), side task and arena events (`Content`) | `battle.js`, `finale.js`, `content.js`, `events.js`, `machines.js` |
| `dressing` | Parked vehicles, bystanders / sleeper pods, market props, final route clearance and cable pruning | `parked.js`, `cozy.js`, `bystanders.js`, `layout.js` |
| `vehicles` | Drop pods/berths, friendly rides and drones, hostile vehicles, mission vehicle set-pieces (e.g. pre-built m9 crawler) | `drops.js`, `vehicles-friendly.js`, `hvehicles.js`, `vehmissions.js`, `vehkit.js` |
| `crowd` | Swarms/nests, armour/guard tracker, squads and tactics, Chorus trunks, `Director` garrisons, `Entries` chooser | `swarm.js`, `armour.js`, `tactics.js`, `trunks.js`, `director.js`, `entries.js` |
| `frames` | Pre-builds pooled `Mech` instances for initial waves, mini-boss, and boss, plus war-layer defeat shells, one slice per paint | `framepool.js`, `tactics.js`, `remains.js` |
| `reveal` | Mission 5 market first-play only: pre-builds the war-layer scene (`_flipPre`) so the mid-mission reality break never hitches | `battle.js` (`_flipBuild`) |
| `flats` | Assigns `polygonOffset` across coplanar transparent floor layers so decals, water, and roads never z-fight | `overlaybias.js` |
| `warm` | Flushes `slices`, brings up the HUD underneath `#fade`, warms HUD CSS (`warmCss`), compiles/uploads/renders every registered visual (`warm.run`) | `core/warm.js`, `warmlist.js`, `core/warmcss.js`, `core/slices.js` |

Between earlier steps, `warm.early(...)` renders what already exists so shader compilation overlaps subsequent JS work.
Once `ready` is reached and `loadGate(app)` clears, `closeLoading(app)` hands off into `Cine`.

### 1.3 Opening (`flyin` → `intro` → `play`)
1. **Fly-over (`battle.state === 'flyin'`, `src/game/cine.js`):** camera sweeps the arena with the mission card while the
   player's frame and pod stay hidden. Skipped when `app.skipCine` is true.
2. **Pod drop & unfold (`battle.state === 'intro'`, `src/game/drops.js` + `src/mech/stow.js`):** the pod drops from
   `y = 36`, lands, splits open, and `Unfold` unpacks the player's frame (`cine.vhMul = 0.56` during the unfold only;
   never during play). Pressing `E` or any action after `1.15 s` skips straight to standing.
3. **Control hand-off (`battle.state === 'play'`):** once the camera returns to resting `viewHeight = 20`, `player.control`
   is enabled and the goal banner fires.

### 1.4 Active battle tick (`Battle.update(rawDt, input)`)
Each fixed step (`1/60 s`, clamped in `App.frame`):
1. **Time scaling:** applies hitstop (`hitstopT`), boss-death slow-mo, `cine.scale`, `outro.scale`, and time-brake
   (`slowT` → `wdt` for world/hostiles while the player runs on `dt`).
2. **World & player:** `world.update` (animated props, water, weather), periodic player flow-field refresh (`0.35 s`),
   `refreshTargets()` (rebuilding the 8m `TargetGrid` spatial hash in `target-grid.js`), `tabsWatch` (`tabs-comms.js`),
   and `player.update(dt, input, px)` (movement, sprint/hustle, torso aim, weapons in `weaponmech.js`, dashes, back units,
   heat, parry).
3. **Frame pool & arrivals (`battle.pending`):** `frames.tick()` advances background frame recycling; falling pods
   pre-build their `Enemy` while still airborne; due entries spawn at most one full `Enemy` per tick (`_builtF`), stamp
   their arrival via `entries.arrived(e, s)`, and hand pod/way animations to `drops` or `ways`. During an active boss
   fight (`bossFight(battle)`), ordinary unstarted arrivals wait in `pending`.
4. **Guarded subsystems (`guard(name, fn)` in `src/core/report.js`):**
   - `tactics.update(wdt)` — squad formations (`formations.js`), role behaviours (`roles.js`), boss flank cover
     (`bosscover.js`), modifiers (`modifiers.js`), mini-boss wake/fight (`miniboss.js`).
   - `tickStrays` (`strays.js`) — nudges or frees stuck hostiles.
   - `enemies`, `structures`, `runners`, `level.update`.
   - `content`, `cozy`, `trunks`, `parked`, `vehFriendly`, `swarm`, `hveh`, `vehMissions`, `drops`, `director`, `entries`.
   - Status upkeep (`statusTick` in `status.js`), `proj.update`, chain-reaction obstacles (`_chain`), `pickups.update`,
     `wrecks.update`, `remains.update`, `hpbars.update`, `zones.update`, `structs.update`.
   - `sigTick(battle, dt)` (`moves.js` + `telegraph.js`) — advances ground telegraphs and resolves strikes on `play`.
   - `fx.update(dt)` and batched floating damage numbers (`numT` every `0.13 s`).
5. **Objective, finale, or boss death:**
   - `obj.update(wdt)` advances the mission objective (`exterminate`, `hunt`, `demolish`, `survive`, `defend`,
     `deliver`, `hold`, `escort`, `chase`, `giraffe`, `overmind`).
   - On the five non-boss missions (`m1, m2, m3, m6, m7`), `finale.tick(wdt)` (`src/game/finale.js`, `src/data/finales.js`)
     holds `_win()` when `obj.done` flips, calls in the mission's mini-boss in its carrier plus an elite squad, and
     releases the win once the mini-boss (or fallback squad) falls.
   - Boss fights (`bosskit.js`, `bosses.js`) enter `'bossdying'` before calling `_win()`; `hunt` ace/warden missions
     (`m4, m8`) trigger `cine.onBossDeath` in `Enemy.die()` and mark the objective done as soon as the hunted boss falls.

### 1.5 Closing, reality break, and results (`won` / `lost` → `result` → `hub`)
- **Win (`Battle._win` → `Outro` in `src/game/outro.js`):** clears hostile hazards, streams remaining field coins and
  dishes into the player in arcs so the HUD counter matches the results sheet, strikes a victory pose (`cine.js`), calls
  down the extraction crate (`drops.js`), and dips to the results screen (`App.endMission`). Any input after `1.0 s`
  pays all coins immediately and skips to results.
- **Mission 5 reality break (`mission.breaksReality`):** on the first market-layer clear of `m5`, skips `Outro`, runs
  `_flipStart`/`_flipUpdate` and `ui.reveal()`, flips the save to `'horror'` (`save.broke = true`), and plays `m5_post`.
- **Loss (`Battle._lose`):** ejects or downs the frame, retains `ECON.loseKeep` of collected salvage, and offers
  **Retry** (plus **Retry at boss** via `app.atBoss` / `startAtBoss` if the loss happened during the boss fight).
- **Results & progression (`endMissionFlow` in `src/game/campaign-flow.js`):** scores par time, hull/flawless bonus,
  collateral (`mess`), side task, site-sweep floor (`fieldFloor`), five per-mission part/mod reward slots
  (`grantRewards`), challenge cards (`scoreCards`), Trophy Hat/Banner unlocks (`grantTrophyStyle`), and first-clear
  topping (`nextTopping`), then writes `save` (`src/core/save.js`).
- **Cut-scenes (`VignetteStage` in `src/game/vignette.js`):** five 3-act chiaroscuro 3D still-life chapters (`intro`,
  `break` on `m5`, `nursery` on `m7`, `guardian` on `m8`, and `epilogue` on `m10`; `src/gfx/still-life.js`,
  `src/gfx/still-life-*.js`, `src/data/vignettes.js`) pre-warm all acts across paired `LightRig.twin` scenes before `t = 0`,
  play at cold boot and campaign milestones, and can be replayed from the Hub's **Recipe Book / Chronicle** journal
  (`src/ui/journal.js`, `src/ui/journal-bestiary.js`, `src/data/journal-data.js`, `src/data/bestiary-*.js`) alongside
  course logs, the 76-entry **Guest Book / Threat Index**, and cast dossiers without touching battle state.

---

## 2. System directory

Systems inside `Battle` follow a uniform contract unless noted: `new System(battle)`, `update(dt)` wrapped in
`guard('name', ...)` (repeated throws disable that system for the session with a toast rather than crashing the battle),
and `dispose()` when `App._endBattle()` tears the mission down.

### Core (`src/core/`)

| File | Owns | Key interface |
|---|---|---|
| `pixel.js` | Isometric low-res WebGL 2 renderer, depth/normal outlines, dithered palette quantise, bloom, layer-bleed composite (`alt`) | `PixelRenderer`: `render(scene, dt, alt)`, `setQuality(rows)`, `applyLook(look)`, `worldToScreen(v, out)` |
| `audio.js`, `audio-score.js`, `audio-voices.js`, `music.js` | Procedural WebAudio SFX, per-weapon Market/War loop & fire voices, voice stealing, stereo/distance attenuation, generative stereo score & room/Chorus beds, sound captions | `AudioSys`: `play(name, opts)`, `setMusic(id)`, `suspend(on)`; `followBattle(app, dt)` |
| `input.js` | Keyboard, mouse, and gamepad polling mapped onto logical codes; key and pad rebinding | `Input`: `axis()`, `down(code)`, `hit(...codes)`, `logical(code)`, `endFrame()` |
| `save.js` | Save schema (`SAVE_VERSION = 5`), migrations, 3 slots, corrupt/newer backups, JSON import/export | `loadSave()`, `writeSave(s)`, `migrate(raw)`, `setSlot(i)`, `exportSave()`, `importSave(str)` |
| `theme.js` | Active layer (`Theme.name`: `'cozy' \| 'horror'`, `Theme.idx`: `0 \| 1`), colour looks, `[market, war]` text picker | `setTheme(name)`, `tx(pair)`, `w(market, war)`, `LOOKS` |
| `report.js` | Fault counter (`FAULTS`), guarded subsystem runner, WebGL capability check, `DEBUG` gate | `report(tag, err)`, `guard(tag, fn)`, `capability()`, `DEBUG` |
| `warm.js`, `warmcss.js` | Load-time shader/texture/geometry compilation and off-thread HUD CSS rasterisation | `warm.add(name, fn)`, `warm.early(ctx)`, `warm.run(ctx, onProg)`, `warm.release()`, `warmCss(ui)` |
| `slices.js` | Spreads multi-millisecond background tasks across frames (`1.5 ms` budget per frame during play) | `slices.push(owner, name, genOrFn)`, `slices.tick(budgetMs)`, `slices.flush()`, `slices.clear(owner)` |
| `heappace.js` | Heap pacing: during a mission, has Chrome run an ordinary memory collection every 10 s and once at the mission's end, so the long (70–100 ms) "memory reducer" collection never falls mid-fight or on the results card; Chrome-only, switches itself off if it stops working (read its header before changing it) | `startHeapPace(app)` (called once from `main.js`) |
| `three-patches.js` | Pinned `three@0.170.0` patches (held-subtree matrix skip, program cache fast paths) + boot self-test | `selfTest()` |
| `tune.js`, `util.js` | Live feel sliders (`TUNE`) and deterministic math / seeded PRNG helpers (`mulberry32`, ` clamp`, `damp`) | `TUNE`, `rng`, `clamp`, `lerp`, `damp`, `angDiff` |

### Graphics & Mech (`src/gfx/`, `src/mech/`)

| File | Owns | Key interface |
|---|---|---|
| `gfx/build.js`, `lights.js`, `textures.js`, `sprites.js`, `proj-shapes.js`, `fx.js` | Procedural mesh `Builder`, toon/outline/spring/damage shader, fixed sun+dynamic light pool, procedural ground textures, 10 pooled 3D munition geometries, pooled particles & decals | `Builder`, `toonMat(opts)`, `buildMunitionGeos(food)`, `Fx`: `sparks`, `fire`, `ring`, `dust`, `decal`, `telegraph`, `shake` |
| `gfx/still-life.js`, `still-life-*.js` | Procedural 3D food still-life props, actors, sculpts, and the 5 chiaroscuro campaign chapters | `STILL_LIFE`, used by `game/vignette.js`, `vignette-score.js`, and `ui/journal.js` |
| `mech/parts.js`, `mods.js`, `extras-data.js`, `tailmantle-data.js`, `flair-data.js`, `frame-data.js`, `defence-data.js`, `head-sigs.js`, `limb-sigs.js` | 568 parts across 16 part kinds (`head`, `core`, `arms`, `legs`, `weapon`, `back`, `tail`, `mantle`, `shoulder`, `wmod`, `dash`, `tune`, `perk`, `pattern`, `hat`, `flair`), Chef's Pairings, Signature Outfit Duos (`OUTFIT_DUOS`), Trophy unlocks (`TROPHY_STYLE`), per-head/limb signatures, 44 pilots, 29 extensions, `computeStats` | `PARTS`, `PART_LIST`, `PILOTS`, `EXTS`, `HEAD_MECH`, `seasonPairing`, `outfitDuo`, `computeStats(loadout, extra)` |
| `mech/mech.js`, `animal.js`, `heads-exotic.js`, `cores-cozy.js`, `species-build.js`, `builders.js`, `weapons-new.js`, `weapons-exotic.js`, `wmods-build.js`, `backs-new.js`, `legs-new.js`, `legs-exotic*.js`, `legs-polish.js`, `tails.js`, `tails-exotic.js`, `mantles.js`, `flair-build.js`, `flair-exotic.js`, `shoulders.js`, `quick-swap.js` | Assembles a playable or hostile `Mech` with planted-foot IK, recoil/flinch (`anim.js`), species & exotic heads/bodies/chassis/weapons/seasonings/backs/tails/mantles/banners, fast Hangar swaps (`applyLoadoutFast`), and LOD/draw-call baking (`bake.js`) | `new Mech(loadout, paint, opts)`, `applyLoadoutFast(mech, loadout)`, `update(dt, pose)`, `place(x, z, yaw)`, `dispose()` |
| `mech/stow.js` | Packs any `Mech` into a compact crate/pod pose and animates staged unfolding or hangar part bolt-ons | `new Unfold(mech, opts)`, `stowPose(mech)`, `stowClear(mech)`, `boltOn(mech, slot)` |
| `mech/wires.js`, `warsurf.js`, `detail.js`, `gold.js`, `soft.js`, `wear.js`, `wear-exotic.js` | Layer-specific frame dressing (war cables/plates/lamps vs. market softness, classic & kinetic hats, and gilded trim) | Called from `Mech` assembly and damage thresholds (`game/framefx.js`) |

### World, Level & Vehicles (`src/game/`)

| File | Owns | Key interface |
|---|---|---|
| `world.js`, `world-shapes.js`, `arenas.js`, `places.js`, `props.js`, `landmarks.js`, `scenery.js`, `setdress.js` | Pure arena footprints/districts (`world-shapes.js`), terrain, obstacles, SDF/flow navigation, tufts, weather, and border scenery; set dressing built once at load (`setdress.js`: terrace surfaces, war-layer wall and roof detail, ground patches, the boss arena floor; floor paint and shin-high pieces only, never an obstacle) | `makeShape`, `buildWorld(scene, arenaId, seed, opts)` → `world` (`collide`, `los`, `makeFlow`, `computeFlow`, `flowDir`, `freePoint`); `setDress(game, S)`, `stageTick(game)` |
| `layout.js`, `water.js`, `bridges.js`, `edge.js`, `skyline.js`, `overlaybias.js` | Route reservation/validation (`__hp.layout()`), lower water & boat lanes, destructible bridges, border cliffs/terraces, coplanar depth bias | `world.plan.check(battle)`, `overlayBias(scene)` |
| `level.js`, `structures.js`, `destruct.js`, `supports.js` | Buildings, walk-on bridge decks, zip lines, breakable obstacles, structural support graph so unsupported roofs/spans collapse | `Level`, `Structures` (`heightAt`, `goal`), `Destruct` (`hung`, `damageObstacle`) |
| `content.js`, `events.js`, `machines.js`, `zones.js`, `cozy.js`, `bystanders.js`, `trunks.js` | Side objectives, timed arena hazards, interactive machines (`G`), ground pools/dishes/mend orbs, bystanders/sleeper pods, Chorus trunk cables | `Content`, `Zones` (`orb`, `addZone`), `Cozy`, `Trunks` |
| `vehkit.js`, `tram.js`, `convoy.js`, `parked.js`, `vehicles-friendly.js`, `hvehicles.js`, `vehmissions.js` | Shared vehicle chassis/physics (`vehkit.js`), rideable tram/ferry/cable car/gun truck/scooter, escort convoy, alarmed parked vans, 8 hostile vehicle types, mission vehicle set-pieces | `FriendlyVehicles`, `HostileVehicles` (`HVEH_DEFS`), `VehMissions` (`prepare`, `update`) |
| `hangar.js`, `hangar-war.js`, `hangar-cam.js`, `shop-actions.js`, `title-diorama.js` | Market Kitchen and War Frame Bay 3D turntable scenes (`PointLight` parity = `2`), turntable/Photo Mode (`hangar-cam.js`), shop/equip/preset actions (`shop-actions.js`), and title plaza diorama | `buildHangar(prog, rec)`, `photoMode(app, on)`, `buildDiorama()` |

### Combat, AI, Entrances & Bosses (`src/game/`, `src/data/`)

| File | Owns | Key interface |
|---|---|---|
| `player.js`, `weaponmech.js`, `rangedmech.js`, `exoticweapons.js`, `seasonfx.js`, `backmech.js`, `exoticlegs*.js`, `tailfx.js`, `tailfx-exotic.js`, `mantlefx.js`, `flairfx.js`, `melee.js`, `combat.js`, `target-grid.js`, `enemyproj.js`, `weaponfx.js`, `munitions.js`, `status.js` | Player movement, sprint/hustle (`Shift` / `L3`), exotic-chassis dashes/passives, heat, parry, weapon triggers/beams/projectiles, 10 exotic spatial weapons, 20 seasonings & Chef's Pairings, 46 back units, 29 dorsal mantles, 38 hats & 41 banners + Outfit Duos, 8m `TargetGrid` spatial hash, interactive hostile ordnance (`enemyproj.js`), melee strikes, elemental statuses (`chill`, `shock`, `sticky`) | `Player`, `Projectiles`, `TargetGrid`, `Pickups`, `statusHit`, `statusTick` |
| `enemies.js`, `archetypes.js`, `data/enemy-defs.js`, `swarm.js`, `framepool.js`, `framefx.js`, `remains.js` | Hostile `Enemy` state/brains (`ENEMY_DEFS`), 19 specialist archetypes (`ARCH_TABLE` / `ARCH_DEFS`), instanced/grouped swarms (`HORDES`), pooled hostile `Mech` frames, 75/50/25% damage states, war-layer frame splits & pilot recovery | `Enemy`, `Swarm`, `FramePool` (`take`, `give`, `want`, `prebuildSteps`), `Remains` |
| `armour.js`, `defencefx.js`, `control.js`, `data/tough.js`, `data/control.js` | Directional front/flank/back armour multipliers, weapon-class matchups (`rapid`, `heavy`, `beam`, `area`), breakable guard meters, stagger/parry reward caps, diminishing stun/slow control rules | `Armour` (`hit`, `weaponClass`, `priorityTarget`), `control`, `TOUGH`, `ARMOUR` |
| `tactics.js`, `formations.js`, `roles.js`, `modifiers.js`, `data/squads.js` | Squad templates (`line`, `hunters`, `pack`, `wall`, `nest`, `battery`, `cell`, `crossfire`), slot keeping, linked shield walls, role coordination, elite modifiers | `Tactics` (`plan`, `waveOpts`, `keepForm`, `wallHit`, `priority`, `readout`) |
| `director.js`, `arrival.js` | Mission pacing (`quiet`, `skirmish`, `peak`), sleeping garrisons, patrols, awake frame-equivalent cap, unfold protection (`ARRIVE`) | `Director` (`setup`, `reinforce`, `busy`, `load`, `groupsLeft`) |
| `entries.js`, `entries-kit.js`, `entries-sky.js`, `entries-veh.js`, `entries-level.js`, `entries-story.js`, `entries-ways.js`, `drops.js`, `data/entries.js`, `data/entryways.js` | Entrance registry ("nothing just appears"): pods, gliders, carriers, doors, lifts, hatches, breaches, tram/ferry landings, burrows, market cakes/war taps | `Entries` (`launch`, `arrived`, `standDown`, `flush`), `Drops` (`incoming`, `playerStart`, `extract`) |
| `moves.js`, `telegraph.js` | Ground-marked hostile and boss attacks (lanes, cones, circles, rings, chases, lobbed charges) and strike resolution | `sigTick(battle, dt)`, `battle.tele` |
| `bosskit.js`, `bosses.js`, `bossstage.js`, `bosscover.js`, `bossphase.js`, `miniboss.js`, `finale.js`, `data/bosses.js`, `data/minibosses.js`, `data/finales.js` | Shared boss state machine (phases, breakable parts, weak arcs, channels, feints, punish windows, retry-at-boss), Giraffe & Overmind bespoke stages, boss-fight bystander cover rules, per-mission mini-bosses, non-boss finales | `BossKit`, `bossFight(battle)`, `startAtBoss(battle)`, `Finale` |
| `cine.js`, `outro.js`, `campaign-flow.js`, `tabs-comms.js`, `vignette.js`, `vignette-score.js`, `marks.js`, `warmlist.js` | Fly-ins & boss cards (`cine.js`), victory coin-stream & crate pickup (`outro.js`), postcard capture & post-mission/story/reality-break routing (`campaign-flow.js`), live Tabs commentary (`tabs-comms.js`), story vignettes & chapter score (`vignette.js`, `vignette-score.js`), unified objective/side beacon colours (`marks.js`), warm-up registrations (`warmlist.js`) | `Cine`, `Outro`, `endMissionFlow`, `tabsWatch`, `VignetteStage`, `ink(kind)`, `MARK_LABEL` |

### UI (`src/ui/`)

| File | Owns | Key interface |
|---|---|---|
| `ui.js`, `hangar-ui.js`, `hangar-chips.js`, `hangar-tradeoffs.js`, `orders.js`, `journal.js`, `journal-bestiary.js`, `thumbs.js`, `portraits.js` | Title, pause, settings/rebinding, results, epilogue, kitchen/frame bay (`hangar-ui.js`, `hangar-chips.js`, `hangar-tradeoffs.js`), order sheet (`orders.js`), Recipe Book / Chronicle journal & 76-entry Guest Book / Threat Index (`journal.js`, `journal-bestiary.js`, `data/journal-data.js`, `data/bestiary-*.js`), shared-renderer part/bestiary/still-life thumbnails, 2D canvas portraits | `UI`: `showTitle`, `showHub(tab)`, `renderHub`, `showHud(battle)`, `showResult`, `dialogue(id, cb)` |
| `orders-map.js`, `orders-postcard.js`, `menu-polish.css` | The missions screen's level plan (`orders-map.js`: terrain texture and glyphs over the footprint `orders.js` draws), the selected mission's postcard picture (its landmark and two set pieces, shot once in slices and cached), and the presentation rules for menu and story screens from the visual polish passes (one section per screen, loaded after the other stylesheets) | `planTexture(o)`, `planGlyphs(o)`; `ensureCardMods()`, `cardSteps(m)`, `madeCard(m)`, `showCard(id, url)` |
| `hudx.js`, `bossbar.js`, `squadmark.js`, `marklabels.js`, `loading.js`, `faultui.js`, `tunepanel.js` | In-battle HUD (prioritised banner queue with `'win'`, `'obj:*'`, `'fluff'`, `'safe'` tags, ability bar, minimap, sound captions), segmented boss/part bar, squad formation pips, world-space objective labels, loading card, fault toasts/panels, live backquote tuning panel | `hudx.banner`, `BossBar`, `openLoading`/`closeLoading`, `toast`/`panel` |
| `tagboxes.js`, `talkturn.js`, `domwrite.js` | Screen boxes for text worn in the world (status tags, nameplates, squad chips, floats) so labels lift clear of each other and of the HUD panels; one talking panel at a time (banner strip, tutorial tip, wingmate card take turns); write-on-change helpers so per-frame HUD code writes a style or class only when the value changes (each write leaves browser-side garbage, see `PERFORMANCE.md` rule 7) | `TAGS`, `liftClear`, `slotFloat`; `TURN`, `mayBanner(hx)`, `wingAsk`, `wingTick`, `tipHeld`; `setTransform(el, tf)`, `unhide(el)` |
