# Harvest Protocol

A mission-based isometric mech combat game. Everything on screen is a 3D model
rendered through a pixel-art pipeline, so it reads as high-resolution pixel art.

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

## Run

```powershell
npm install
npm run dev        # http://127.0.0.1:5199
npm run build      # static build in dist/
npm run lint       # syntax pass and project rules
npm test           # the fast suite (about five minutes; build first, it tests dist/)
npm run test:long  # the nightly set: full attachment audit, seeded layouts, every mission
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
| Space | Dash (boost, jump, or ram depending on legs) |
| F | Pilot special |
| Q / Shift / MMB | Left back unit |
| E | Right back unit |
| R | Vent heat |
| G | Use / call: machines, the tram, rides (ferry, cable car, gun truck, scooter), the convoy turret, and the supply drop |
| M, or hold Tab | Larger map |
| Esc | Pause (settings, key bindings, field guide) |
| F9 | Switch between the market layer and the war layer (in the kitchen / frame bay only) |
| ` (backquote) | Tuning panel: motion and feedback sliders, frame-rate readout |

Every action, including the two fire buttons, interact and pause, can be rebound in Settings (title screen or pause
menu). A gamepad also works: left stick move, right stick aim, LT / RT weapons, A (or a left-stick click) dash, B vent, X use / call,
Y special, LB / RB back units, Start pause; pad buttons can be remapped in Settings, with dead zone, sensitivity, invert and stick swap.

Settings also hold: difficulty (Gentle / Standard / Spicy — scales hostile numbers as well as damage), how graphic the
war layer's remains are (Full / Reduced / Off), short or full arrival sequences, text size, screen shake, flashes, a
colour-blind palette, captions for sound cues, and three save slots with export and import.

In the kitchen (frame bay): hover a part to try it on, click to wear what you own, and use the card's button to buy.
Anything bought on this visit can be handed back for what you paid until you leave. "Test kitchen" opens a practice
range with dummies. Outfits (O) keep four named builds; "Pick for me" (P) suggests one.

## Game shape

- 10 missions, each with a market and a war-layer skin. Levels are shaped (trails, islands, lakes, piers, crescents…),
  split into named districts, and edged by water with banks and bridges, a town on a terrace, or a drop, with a skyline
  behind. Everything in them breaks.
- Your frame: head, body, arms, legs, two weapons, two back units, a tail and a mantle, plus mods, a dash, tunes and
  perks. 50 leg types including a hoop wheel, flyers, coils and carts. Weight is a slope, not a wall: up to 115% of what
  the legs carry, with handling cut hard past 100%. Before a mission you pick up to three toppings, drinks or sides.
- Hostiles: about 20 frame types plus elite versions, 13 archetypes with a signature move each (burrower, tether, hook,
  cloaked stalker, splitter…), three swarm kinds that arrive in dozens, eight vehicles (troop carrier, siege crawler,
  relay truck, harvester, outriders, gunship, ram truck, dispenser van), a named mini-boss per mission, and the bosses.
  Hostiles shoot little; their big moves are marked on the ground first, and stepping out of the mark is the game.
- A director paces each mission (quiet, skirmish, peak), keeps squads asleep at their posts until you find them, and
  brings reinforcements in through gates, docks, tunnels, the tram, pods from above or a troop carrier.
- Frames arrive packed in a drop pod and unfold. In the war layer a defeated frame splits open and what was inside comes
  out; about one pilot in five survives, and can be recovered. In the market layer the sleeper yawns, sits and goes home.
- Vehicles: a tram you can ride and call, a convoy to escort (and one to ambush), ferries, a cable car, a gun truck, a
  courier scooter, a supply drone, parked vans with alarms, and traffic that gets out of the way.
  Objective types: clear-out, delivery, hold-out, convoy defence, chase, ace hunt, bosses, plus a side objective each.
- 219 parts in 7 slots: head, core, arms, legs, left weapon, right weapon, back unit, plus paint.
  Builds are limited by leg load and core power output.
- 8 pilots (one seated; a passive plus an active special on F) and 16 extensions (three sockets).
  These change how the frame plays, not how it looks. Defined in `src/mech/mods.js`.
- Missions pay out a base reward, par-time and hull bonuses, and salvage collected in the field.
  Cleared missions can be replayed at half pay.
- Progress saves to `localStorage` (`harvest-protocol-save-v1`, plus `-s1` and `-s2` for the other two slots). A save
  that cannot be read is kept under `…-corrupt`, not deleted; one from a newer build is copied to `…-newer` first.

## Code map

- `src/core/pixel.js`: the model-to-pixel-art renderer (low-res isometric render, depth/normal
  outlines, dithered quantise, texel-snapped camera, integer upscale, bloom, glitch).
- `src/gfx/`: geometry builder and the shared model shader — surface patterns, spring sway, damage states,
  character mask (`build.js`), particles and effects (`fx.js`), ground textures.
- `src/mech/`: part catalogue and stats (`parts.js`), food-animal chassis models (`animal.js`),
  weapon and back-unit models (`builders.js`),
  assembly and procedural animation with planted-foot IK (`mech.js`).
- `src/game/`: arenas and props, wreckage (`wrecks.js`), per-weapon effects (`weaponfx.js`), world/collision/navigation, player, enemies, bosses,
  projectiles, and the mission runtime (`battle.js`).
- `src/data/`: mission definitions (`missions.js`, documented at the top), story script, surges, border themes.
- `src/ui/`: DOM interface — title and settings, the build screen (`hangar-ui.js`), the mission list (`orders.js`),
  dialogue and portraits, the in-battle display (`hudx.js`), results, and the fault notices (`faultui.js`).
- `src/core/audio.js`: synthesised SFX and generative music; there are no audio files.
- `src/core/report.js`: where faults go (`report`, `guard`), the debug switch, and the browser capability check.
- `src/core/three-patches.js`: every change made to three.js itself, pinned to its version, with a boot self-test.
- `src/core/save.js`: the save shape, its migrations, slots, export and import.

Newer game modules, by what they own: `director.js` (pacing, garrisons, entries), `tactics.js` / `modifiers.js` /
`miniboss.js` (squads, cover, modifiers, mini-bosses), `archetypes.js` and `swarm.js` (new hostiles), `moves.js` and
`telegraph.js` (marked moves), `remains.js` (war-layer defeats), `drops.js` and `mech/stow.js` (pods and the unfold),
`vehkit.js`, `tram.js`, `convoy.js`, `parked.js`, `hvehicles.js`, `vehicles-friendly.js`, `vehmissions.js` (vehicles),
`water.js`, `bridges.js`, `edge.js`, `skyline.js` (the border), `trunks.js` (the Chorus's cabling), `layout.js` (what
may stand where), `mech/wires.js`, `mech/warsurf.js`, `mech/detail.js`, `mech/gold.js` (frame dressing).

The rest, by folder:

- `src/core/`: `input.js` (keyboard, mouse and gamepad mapped onto fixed codes; rebinding), `music.js` (what the
  score follows in a battle), `theme.js` (the two layers and their text helpers), `tune.js` (live-tunable feel
  values), `util.js` (shared math helpers and the seeded random source).
- `src/data/`: `economy.js` and `economy-apply.js` (prices, payouts, rewards, applied on import), `hordes.js` (swarm
  kinds, surges, nests), `toppings.js` (the pre-mission pick), `tough.js` (how sturdy held frames are), `borders.js`
  (what stands beyond each level's edge).
- `src/game/`: `arenas.js`, `places.js`, `props.js`, `landmarks.js`, `scenery.js`, `structures.js`, `cozy.js` (what a
  level is made of and dressed with), `level.js`, `content.js`, `events.js`, `machines.js`, `zones.js` (set pieces,
  side tasks, events and hazards, usable machines, ground zones and drops), `destruct.js` (hull and collapse for
  everything in a level), `combat.js` (projectiles, shells, pickups), `munitions.js`, `speciesfx.js`, `cues.js`,
  `tailfx.js` (what shots, abilities, tails and mantles look like), `bossphase.js` (boss thresholds), `cine.js`
  (fly-ins, boss introductions, the finishing beat), `allies.js` (wingmates), `strays.js` (hostiles that got stuck),
  `hpbars.js` (hull pips), `archetype-models.js` and `hvehicle-models.js` (models for the new hostiles and the hostile
  vehicles), `hangar.js` (the hub scene).
- `src/gfx/`: `lights.js` (dynamic lights and the sun rig), `sprites.js` (shaped particles), `textures.js`
  (procedural ground textures and decals).
- `src/mech/`: `species-data.js`, `species-build.js`, `species-ref.js` (the species roster and its generic builders),
  `legs-new.js` (running gear that is not walking legs), `limb-sigs.js` (arm and leg signature mechanics),
  `extras-data.js` and `mods.js` (extra slots, pilots, extensions), `tailmantle.js` and `tailmantle-data.js` (tails
  and mantles), `sockets.js` (where parts sit on a measured body), `anim.js` (sway, anticipation, squash), `soft.js`
  (market softness), `wear.js` (hats and scarves), `bake.js` (draw-call reduction and detail levels).
- `src/ui/`: `ui.js` (screens and the base display), `portraits.js` (dialogue portraits), `thumbs.js` (part
  thumbnails), `guide-data.js` (field guide and tips), `voc-data.js` (one vocabulary per layer), `tunepanel.js` (the
  tuning panel), `fonts.css` (the two pixel faces, woff2 only) and one stylesheet per screen family.
- `src/dev/`: the model gallery behind `gallery.html` (development only).

Conventions: one module per system with `constructor(game)`, `update(dt)`, `dispose()`, registered in `battle.js`
behind `guard()`; data tables at the top of the file that owns them; market text never uses combat words (the naming
audit checks); static scenery sets `matrixAutoUpdate = false`.

## Tests

| Script | What it checks | Time |
|---|---|---|
| `save-migration.test.mjs` | old and damaged saves load; slots, backups, export/import | < 1 s |
| `input-binds.test.mjs` | rebinding rules | < 1 s |
| `naming-audit.mjs` | market and war names; no combat words in market text | < 1 s |
| `weapon-identity.mjs`, `ability-cues.mjs`, `audio-cues.mjs` | weapons and abilities are distinct; every sound cue exists | < 1 s |
| `balance-sim.mjs --check` | the difficulty curve has no spikes or dips | < 1 s |
| `fx-smoke.mjs` | effects run headless | 1 s |
| `gait-audit.mjs` | planted feet do not slide; muzzle offsets | ~30 s |
| `layout.test.mjs` | every level: routes, bridges, boat lanes, sightlines (`--seeds N` for more) | ~70 s |
| `attachment-audit.mjs` | every part combination sits on its body (`--only=cable --quick` for the fast subset) | ~80 min full |
| `smoke.browser.mjs` | the built game loads; missions start in both layers; no faults | ~1 min |
| `debug-gate.browser.mjs` | the published game does not expose the debug hooks | ~10 s |
| `ui/tabs-smoke.browser.mjs` | clicking any tab on the build screen or the order sheet leaves the game working | ~40 s |
| `ui/layout-stability.browser.mjs` | nothing on the build screen or the order sheet resizes or scrolls on its own | minutes |
| `soak.browser.mjs` | memory and step time over many start-and-leave cycles | ~5 min |
| `lint.mjs` (`npm run lint`) | syntax of every source and test file; debug globals are gated | ~30 s |
| `layout-seeds.browser.js`, `threat-measure.browser.js` | run inside the dev server: layouts over many seeds; damage per second of each hostile type | minutes |
| `gallery-sink.mjs` | collects the regression picture set from `gallery.html` | manual |
| `bot/run.mjs` | a dodging bot that can lose plays missions; `ui/*.mjs` walk the menus by keyboard and pad | minutes |

`npm test` runs the fast set with a seeded `Math.random` (`HP_SEED`, printed on failure). `.github/workflows/ci.yml`
runs it on every push and the Pages deploy waits for it; `nightly.yml` runs the long set.

## Debug hooks

Debug hooks exist on a development build, on localhost, or with `?debug` in the address. The published game does not
expose them otherwise.

- `?m=m3` starts a mission directly; `?theme=horror` forces the war layer; `?god=1` gives a huge hull;
  `?save=name` uses a throwaway save namespace.
- `window.__hp`: `grant(n)`, `unlockAll()`, `start(id, { cine })`, `theme('cozy' | 'horror')`, `win()`, `layout()`,
  `topDown(size)`, and the deterministic clock: `hold(on)` stops the frame loop, `step(dt, n)` advances exactly n steps.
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

Movement: hold Space to keep dashing (it drains pep) and steer with the movement keys. Dashing spoils your aim, but the first shot after a dash hits 35% harder, and near misses while dashing give pep back. In the market layer defeated frames pop into a dish you can collect; in the war layer they break apart. Arenas have far more to smash, some of which leaves fire, a spill or a flour cloud behind, plus a per-arena hazard and an optional hot table to hold for a reward.

Market layer: a crowd watches from the edges and jumps when you do well, bounce pads on the avenues throw you forward, five ingredients are hidden in each arena (find them all for a bonus), and a finished order ends in fireworks. From the third mission the war layer flickers through for an instant; late in the war the market flickers back.

Market-layer effects are rounded and drift gently; nothing burns or sparks there. Hits read as servings, guests swell as they fill up, a tram crosses on the rails now and then, and Tabs comments throughout, a little more insistently each mission.

Back units: there are two back hardpoints, left and right. Q (or Shift, or middle mouse) triggers the left pack and E the right; each has its own cooldown and charges. A single unit sits centred at full size, a pair sits side by side.

More ways to build: a mount on each shoulder, a mod for each weapon, a dash drive you can pick separately from the legs, tuning presets, a knack, a coat pattern and flair carried behind the shoulders. Bigger bodies have more extension sockets (two to four). Four outfits can be kept and swapped in the hangar.

Layers: once the market has broken, a button in the hangar switches between the market layer and the war layer. F9 does the same. Before the break (mission 5) neither does anything. A mission keeps the layer it started in.
