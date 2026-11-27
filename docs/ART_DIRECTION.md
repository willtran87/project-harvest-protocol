# Art direction: frames and parts

Rules the models are built to, and the checks that hold them there. Two layers share every part: the **market**
(a catering illusion: food, fur, wood, cream) and the **war** layer underneath (plate, hazard paint, glow strips).

## Shape

- **Food first in the market.** The body is the dish and is the largest thing on the frame (bodies are scaled 1.28,
  legs 0.78, arms 0.84). The animal shows as a face set into the food, paws, haunches and a tail.
- **Hardware first in the war layer.** Same silhouette family, read as hull, turret ring, kit and antennas.
- **One idea per part.** A part should be nameable from its black silhouette at game size (about 60 px tall).
  If two parts share a silhouette, one of them gets a different outline, not a different colour.
- **Bodies sit on their legs.** The wide part of a body rests on the hips. A thin waist between body and legs is a fault
  (it is what made the mammoth's legs look detached).
- **Nothing floats.** Every part touches what it hangs from, with a visible joint piece at the seam.

## Sockets (src/mech/sockets.js)

Parts do not attach at fixed offsets. Each body is measured once (width and depth every 0.1 of height) and its
sockets are read from that surface:

| Socket | Rule |
|---|---|
| Seat | The body sinks until its belt (the lowest height where it reaches 80% of its width) is about 0.3 above the hips. Up to 0.4 on two legs, 0.62 on four, 0.34 on a chassis. A collar covers the join. |
| Hips | Leg spread scales 0.9 to 1.28 so the hips sit under the body's own edges; the pelvis scales with it. Each hip has a housing (war) or haunch (market) tied back to the pelvis. |
| Shoulders | A fixed joint runs from the body's side at shoulder height out to the arm pivot. |
| Back mounts | A pack's front face is let 0.07 into the back surface at its own offset from the centre line, on a mounting plate. |
| Shoulder mounts | Stand on the real top surface of whichever pauldron is fitted (not its bounding box). |
| Face | Never ahead of the body's front surface at its height, never above the body's top. |
| Crest, wear, flair | Placed from the measured surface under them. |

Fields other code may read on a `Mech`: `seat`, `stance {sx, sz}`, `sockets`, `bodyProfile`.

## Colour

- A frame carries at most: body colours of its dish (up to three), one skin colour family (`S`, `SL`, `SD`),
  one accent, and the layer neutrals (`K`, `L`, `P`, `PD` in war; cream and wood in the market).
- Coats and patterns apply to skin-keyed surfaces only, so they run cleanly across parts from different species.
- Glow (`G`, `R`) is for function: optics, vents, status. Never decoration in the market.
- War unit markings use the species' most saturated food colour, dimmed to 62%.

## Detail

- Detail density is even across a frame: a hand-built part next to a generated one should not look richer.
  Every part has a base form, one secondary form, and a tertiary pass (bolts, stitches, seeds, vents).
- Surface language per layer. Market: rounded boxes, stitches, icing drips, crumbs, wooden handles, paper tags.
  War: chamfered plate, panel lines, bolts, hazard stripes, cable runs, glow strips.
- Weapons are held: grip in the hand, stock against the forearm. Packs sit on a plate. Poles stand in a socket.
- Damage shows in two stages (below 66% and 33% hull): crumbs, drips and a bite in the market; scorch, chips,
  weld seams and a bent plate in the war layer.

## Motion

- Market frames exaggerate (squash, stretch, anticipation at full strength); war frames move at 45% of it.
- Loose parts lag and settle; nothing loose is rigid.
- Stretch applies to body and head, never to arms, so muzzles stay on the aim line.
- Feet plant flat; each foot has its own contact shadow that shrinks as it lifts.

## Per-asset checklist

A part is done when all of these hold:

1. **Fits.** `node tests/attachment-audit.mjs` reports no fault for it on any body, in both layers.
2. **Reads.** Recognisable in silhouette in the gallery sheet at 100 px.
3. **Belongs.** Uses the layer's surface language and the palette keys above; has a market and a war version.
4. **Has three levels of form** (base, secondary, tertiary).
5. **Moves.** Flexible pieces are tagged (`flex` vertices or a `dangly` entry); joints have a pivot piece.
6. **Has effects and sound** where it acts (muzzle, impact, back-unit action).
7. **Has names** for both layers (checked by `tests/naming-audit.mjs`).

## Checks

| Check | Run | What it covers |
|---|---|---|
| Attachment audit | `node tests/attachment-audit.mjs` (`-v` lists every fault, `--only=legs,arms,...`, `--quick` market only) | Every legs, arms, head, back (single and pair), shoulder mount, weapon, flair, tier piece, crest, wear and war kit combination: floating (gap over 0.08), buried, feet off the ground. Exits 1 on any fault. About 10 minutes for the full 19,855 combinations. |
| Gallery | `npx vite`, then open `/gallery.html` | Contact sheets from the live builders: `?set=head|core|arms|legs|weapon|back|shoulder|flair|frames|hostiles&layer=0|1`, or `?set=legs&on=core_mammoth` to see every leg set under one body. |
| Regression picture set | `node tests/gallery-sink.mjs`, then open `/gallery.html?batch=1` in a front tab | Writes every sheet for both layers to `shots-models/` (not committed). Compare against the previous set after any model change. |

The audit measures geometry, so it cannot judge whether something *looks* attached: the mammoth's legs measured as
joined (gap 0) while reading as detached, because the join was a thin waist. Look at the gallery as well.

## Surface detail and materials (model-detail pass)

- **Every colour has a material class and a detail tile.** Palette keys are mapped per layer in `src/gfx/build.js`
  (`MAT_CLASS`, `CLASS_COZY`, `PAT_COZY`, `PAT_WAR`). Plain hex colours are classed automatically by `autoOf()`:
  in the market by hue (cream and rice read as icing with glaze speckle, browns as crust and crumb, saturated reds and
  purples as fruit, greens as leaf, yellows as butter); in the war layer as riveted plate, brushed steel, enamel or rubber.
- **Detail is stronger on frames than on the world** (x1.9 pattern contrast) so it survives at 720 rows.
- **Surface dressing** (`surfaceDress` in `src/mech/sockets.js`) sets small pieces on a body's real triangles:
  seeds, crumbs, drips and glints on food; bolts, vents and unit marks on war hulls. Deterministic per body.
- **Packs** rest on the rear-most measured point under their footprint (`rearOf`), with a plate and a carrying arm.
- **Market weapons are kitchen things**: handles with hanging loops, hoppers, shakers, timers, spoons, piping tips.
  Stocks, magazines, sights, bipods and bayonets exist only in the war layer (`fitWeapon` in `builders.js`).
- **Sleepers** (market hostiles) wear a nightcap, an apron and slippers and have heavy-lidded eyes
  (`Mech` option `sleeper`, `_dressSleeper`). The war layer shows the same frames undressed.
- **Eyes** in the market are larger with two highlights and a lash line.

Re-run: `node tests/attachment-audit.mjs` (fit), `node tests/gait-audit.mjs` (gait and muzzle), `/gallery.html?set=...` (sheets).
