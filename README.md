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
npm run dev      # http://127.0.0.1:5199
npm run build    # static build in dist/
```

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
| Esc | Pause (settings, key bindings) |

Keys can be rebound in Settings (title screen or pause menu). A gamepad also works: left stick move, right stick aim, LT / RT weapons, A dash, X vent, Y special, LB / RB back units, Start pause.

Checks that run without a browser: `node tests/save-migration.test.mjs` (old save shapes load correctly) and `node tests/naming-audit.mjs` (every catalogue entry has a market and a war name, with no borrowed vocabulary).

## Game shape

- 10 missions across 6 large arenas (116x116), each with a cozy and a war-layer skin. Arenas are laid out as
  market streets around an animated centerpiece, with four set pieces, entrance arches, and dozens of
  breakable objects (`src/game/landmarks.js`). 17 hostile types plus four bosses.
  Objective types: clear-out, demolition, hold-out, convoy defence, ace hunt, two bosses.
- 219 parts in 7 slots: head, core, arms, legs, left weapon, right weapon, back unit, plus paint.
  Builds are limited by leg load and core power output.
- 8 pilots (one seated; a passive plus an active special on F) and 16 extensions (three sockets).
  These change how the frame plays, not how it looks. Defined in `src/mech/mods.js`.
- Missions pay out a base reward, par-time and hull bonuses, and salvage collected in the field.
  Cleared missions can be replayed at half pay.
- Progress saves to `localStorage` (`harvest-protocol-save-v1`).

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
- `src/data/`: mission definitions and story script.
- `src/ui/`: DOM interface (title, hangar/shop, missions, dialogue, HUD, results).
- `src/core/audio.js`: synthesised SFX and generative music; there are no audio files.

## Debug hooks

- `?m=m3` starts a mission directly; `?theme=horror` forces the war layer; `?god=1` gives a huge hull.
- `window.__hp`: `grant(n)`, `unlockAll()`, `start(id)`, `theme(name)`, `win()`.
- `window.render_game_to_text()` returns a JSON snapshot of the current state.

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

Layers: once the market has broken, a button in the hangar switches between the market layer and the war layer. F9 does the same at any time, including before the break. A mission keeps the layer it started in.
