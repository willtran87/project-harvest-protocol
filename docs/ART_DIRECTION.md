# Art direction: frames and parts

Rules the models are built to, and the checks that hold them there. Two layers share every part: the **market**
(a catering illusion: food, fur, wood, cream) and the **war** layer underneath (plate, hazard paint, glow strips).

## Shape

- **Food first in the market.** The body is the dish and is the largest thing on the frame (bodies are scaled 1.22,
  legs 0.98, arms 0.84, weapons 1.28). The animal shows as a face set into the food, chunky paws, haunches and a tail.
- **Hardware first in the war layer.** Same silhouette family, read as hull, turret ring, kit and antennas (legs scaled
  1.14, weapons 1.24).
- **One idea per part.** A part should be nameable from its black silhouette at game size (about 60 px tall).
  If two parts share a silhouette, one of them gets a different outline, not a different colour.
- **Bodies sit on their legs.** The wide part of a body rests on the hips, and both walking stances (hip spread + limb
  thickness) and non-walker chassis auto-scale to match the seated hull's width. A thin waist between body and legs is
  a fault (it is what made the mammoth's legs look detached).
- **Nothing floats.** Every part touches what it hangs from, with a visible joint piece at the seam.

## Sockets (src/mech/sockets.js)

Parts do not attach at fixed offsets. Each body is measured once (width and depth every 0.1 of height) and its
sockets are read from that surface:

| Socket | Rule |
|---|---|
| Seat | The body sinks until its belt (the lowest height where it reaches 80% of its width) is about 0.3 above the hips, capped at 32% of `L.hipY` so short legs keep clear daylight and weapons clear the floor. A collar covers the join. |
| Hips & Chassis | Walker leg spread scales 0.96 to 1.36 (with up to 1.24x limb thickness) and non-walker chassis scale up to 1.32x so running gear spans the body's real edges. Each walker hip has a housing (war) or haunch (market) tied back to the pelvis. |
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
| Attachment audit | `node tests/attachment-audit.mjs` (`-v` lists every fault, `--only=legs,arms,legarm,cable,stow,...`, `--quick` one-layer subset) | Every legs, arms, leg/arm stride clearance (`legarm`), head, back (single and pair), shoulder mount, weapon + seasoning mount, hat (`wear` + `wear-exotic`), flair (`flair-build` + `flair-exotic`), tier piece, crest, war kit, cable, and stowed-pose (`stow`) combination: floating (gap over 0.08), buried, feet off the ground. Exits 1 on any fault (`--only=cable,legarm --quick` runs in `npm test`; ~80 min full across all 568 parts). |
| Gallery | `npx vite`, then open `/gallery.html` | Contact sheets from the live builders: `?set=head|core|arms|legs|weapon|back|shoulder|hat|flair|tail|mantle|frames|hostiles|stilllife&layer=0|1`, or `?set=legs&on=core_mammoth` to see every leg set under one body. |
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

## The hierarchy rule (everything, both layers)

Several rounds of "add detail" made war frames read as noise. The rule that fixed it applies to every model:

1. **Primary:** big forms in one or two base values with clean, large planes. The silhouette must read at fight zoom.
2. **Secondary:** five to eight bold features per frame (a cable trunk, a hazard band, a plate break, a lamp cluster).
3. **Tertiary:** fine detail only where the eye rests — head, weapon muzzle, chest — and faded elsewhere.

Judge at the small size first (310 px sheet, then a 1280×720 fight screenshot), and delete a feature before shrinking it.
Two or three accent colours per model, one of them dominant.

## War layer

- **Palette:** the player is olive and gunmetal with a species accent, amber lamps and a cyan rim. Hostiles keep a lifted
  palette with a fill term so their shadow side never goes black.
- **One Chorus colour:** pink `0xff78dc`, and only for what the Chorus controls — control wires and their beads, hostile
  status lamps, the hostile rim light, cabling in the level, Choir Taps. If it is pink, the Chorus is holding it.
- **Plating** (`src/mech/warsurf.js`, "WAR SURFACE" in `src/gfx/build.js`): a shader layer, no geometry. Bolted plates
  with dark seams and a lit top edge; scattered features (seepage, hazard bands, unit numbers, lamps, grilles) on about a
  tenth of plates; grime that gathers near the ground and around vents.
- **Wiring** (`src/mech/wires.js`): three cable types with fixed looks — ribbed red conduit (the only accent, used for
  key runs: spine, deck trunk, shoulder drapes), neutral tubes, wire bundles — every end in a socket, clipped along
  runs, slack loops across joints. On hover legs cables ride the skirt's own node. The audit's `cable` check measures
  every end against its part (limit 0.08).
- **Remains** (`src/game/remains.js`): a defeated frame splits in stages and the spill grows out of the split over
  seconds. The spill is a mixture — the species' food blended with tissue forms (sacs, loops, membrane), raw reds,
  yellowed fat, bile green — and is the brightest thing in the group; the husk behind it is dark with lit torn edges.
  Three settings: Full, Reduced (no eyes, teeth or red; muted colour), Off (a plain wreck and scorch).

## Vehicles (`src/game/vehkit.js`)

One builder for bodies, wheels, lights, drivers and cargo, so vehicles read as one family. Big clear shapes; a cab you
can see into; working head and tail lights; wheels that turn and steer; damage in four stages (dented, smoking,
burning, wreck). Hostile vehicles add one or two bold pieces that say what they do (the harvester's crane and cage,
the relay's mast, the ram's plough) and one pink conduit. Market versions are the same machine made friendly: an
ice-cream van, a tidy cart, a kite blimp.

## The border

- **Water** sits well below the play level with a visible bank: quay, sea wall, beach, rocks or reeds, drawn from a
  smooth contour. Pale shallows, darker depths; clear in the market, oily and lit from below in war.
- **Bridges** are real spans on piers with clearance for boats; six types.
- **Skyline:** three rows — a street wall, a tall row, far slabs in haze — themed per mission (`src/data/borders.js`).
- **Nothing on the camera side may hide the floor.** Anything near-side is capped under the sightline (a low parapet,
  a hedge, a roof seen from above). `tests/layout.test.mjs` checks this point by point.

## The two interface skins

- **Market ("The Kitchen"):** cream panels with dashed inner borders, rounded corners, a warm red accent, a rounded
  display face for headings and a plain face for sentences. Friendly words: Portion, Appetite, Hustle, Pep.
- **War ("Frame Bay"):** dark green-black panels with thin bright edges, square corners, a pixel face in capitals for
  labels only — full sentences use the plainer face. Plain words: Load, Power, Speed, Energy.
- **Both:** text is at least 13 px at 720p; colour is never the only signal (arrows on stat changes, icons on states);
  every stat name has a tooltip giving the plain meaning and the other skin's word.
