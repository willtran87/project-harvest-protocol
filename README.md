# Harvest Protocol

A mission-based isometric mech combat game. Everything on screen is a 3D model
rendered through a pixel-art pipeline, so it reads as high-resolution pixel art.

Set in the world of `project-food-animals`: a cozy catering shell ("Harvest
Friends Mech Catering Co.") over a post-human future-war layer. The first five
missions run inside the illusion; the layer breaks when the Banana Split Giraffe
falls.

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
| Q / Shift / MMB | Back unit |
| R | Vent heat |
| Esc | Pause |

## Game shape

- 10 missions across 6 large arenas (88x88), each with a cozy and a war-layer skin. Arenas are laid out as
  market streets around an animated centerpiece, with four set pieces, entrance arches, and dozens of
  breakable objects (`src/game/landmarks.js`). 17 hostile types plus four bosses.
  Objective types: clear-out, demolition, hold-out, convoy defence, ace hunt, two bosses.
- 90 parts in 7 slots: head, core, arms, legs, left weapon, right weapon, back unit, plus paint.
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
