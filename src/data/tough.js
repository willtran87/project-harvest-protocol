// @ts-check
// How sturdy held frames are, and what was eased to pay for it. Pure data: the game and tests/balance-sim.mjs both read it.
// Hull in the definitions (enemies.js, archetypes.js, hvehicles.js) is multiplied by toughOf(); bosses, guards and the
// swarm keep their own numbers. A sturdier frame is on the field longer, so its hits are eased and reinforcements come slower.
export const TOUGH = {
  hull: { // by kind; anything unlisted takes `frame`
    grunt: 2.4, flak: 2.1, sniper: 2.1, bomber: 2.1, medic: 1.6, blinker: 2.1,
    mortar: 1.8, shield: 1.3, charger: 1.8, flamer: 1.75, carrier: 1.6, heavy: 1.6,
    turret: 1.3, drone: 1.4, roller: 1.4, holo: 1,
    // plated fronts and menders already take long to bring down: a shield took 6.5 s before any of this, and a mender undoes the work.
    // They and the small machines get the least (retuned after the hunt and boss missions ran 45-100% longer for the bot).
    a_wall: 1.25, a_wall_b: 1.25, a_relink: 1.4,
  },
  frame: 1.8,      // archetypes and any other ordinary frame
  small: 1.3,      // other small machines (radius under 0.75)
  vehicle: 1.3,    // hostile vehicles
  soft: 0.2,     // helpers a boss summons or a courier calls take this share of their kind's increase (spawn option `soft`)
  prime: 0.8,      // "x_" variants already carry 2.3x their base: this much of the base kind's factor on top
  dmg: 0.55,       // damage dealt by a kind whose hull was raised (bosses and swarm excluded)
  pace: 2.8,       // the director's gap between reinforcement groups (1.6 before the armour pass, 2.2 before the second pass)
  awake: 0.58,     // share of a mission's cap on frames awake at once that the director keeps (director.js; the armour pass and the second pass pay with this: 0.78 before the second)
  lead: 1.42,      // hull of a formation's first leader (formations.js applies it once, as the squad forms up)
  // staged damage: crossing each mark is a visible break and a short reel
  marks: [0.75, 0.5, 0.25],
  reel: 0.32,      // seconds a frame staggers on a break (heavier frames a little less)
  open: 0.7,       // seconds after a break during which it takes `openMul`
  openMul: 1.15,
  flinch: 0.1,     // a single hit worth this share of hull makes it flinch
  // The second pass (2026-11-28, the player: "the general mobs fall over too fast, maybe 4 times the hp"): every ordinary
  // hostile's hull is lifted by `lift` on top of all the above (PRIME variants and elites rise with their kind). Plated
  // front-liners and the heaviest frames get a little less, so none takes more than about 20 s of steady starter fire head-on
  // (tests/bot ttk). Bosses, guards, a boss's summoned helpers (`soft`) and hostile vehicles keep theirs; the swarm takes `liftSwarm`.
  lift: 4,
  liftBy: { charger: 3.1, flamer: 2.6, heavy: 1.8, a_hook: 3.4, a_brawl: 3.2 }, // (the ceiling: about 20 s of steady starter fire head-on; plated front-liners are meant to be beaten by flanking, lobs and guard breaks)
  liftSwarm: 2,
  liftCalled: 0,   // a mini-boss's called escorts and recruits take this share of the lift (none: the guard fights and their company were just tuned by measurement; at 0.34 mission 1 ran 2x long)
  // ...and they hit harder too (the player: "life and damage should go up, the enemies are simply too weak"): damage per hit of
  // a lifted kind, on top of `dmg`, against what it dealt before this pass. Fire rate is unchanged. What keeps a mission
  // winnable is the frame budget (`awake`), the reinforcement pace, thinner groups (`few`, `fewDir`) and fewer big marked moves
  // (`moveGap`), not softer hits.
  ceilK: 0.8,    // the director's hard ceiling on frames engaged at once (director.js BUDGET.frames0, 16) is this share of it: woken posts stand down above it
  floorK: 0.65,   // the director's smallest cap on frames awake (director.js BUDGET.floor, 8) is this share of it: without it `awake` could not take a mission below 8
  moveGap: 1.0,  // a lifted kind's wait between its big marked moves (moves.js) is this much longer
  liftDmg: 1.5,
  liftDmgBy: { shield: 1.7, charger: 1.7, heavy: 1.7, flamer: 1.7, a_wall: 1.7, a_wall_b: 1.7, a_hook: 1.7, a_brawl: 1.75 }, // front-liners the most
  liftDmgElite: 1.75, // PRIME variants and elites
  liftDmgSwarm: 1.2,  // the swarm's marked group attacks, the least
  few: 0.35,      // a scripted round (exterminate / hunt waves) brings this share of its ordinary frames (at least one of each); swarm and PRIME as written
  fewDir: 0.6,     // the director's reinforcement groups (and peak pulses) ask for this share of the frames they did (director.js reinforce)
  pay: 0.55,       // coin per kill rises by this share of the kind's lift (kills come slower; coin per minute stays about level)
};
// ?tough=off in the address runs the old numbers, for before-and-after measurement
if (typeof window !== 'undefined' && window.location && /[?&]tough=off/.test(window.location.search)) { TOUGH.off = true; TOUGH.dmg = 1; TOUGH.pace = 1; }
// ?lift=off runs without the second pass (hull lift, its damage ease, thinner rounds, coin), for before-and-after measurement
if (typeof window !== 'undefined' && window.location && /[?&]lift=off/.test(window.location.search)) { TOUGH.noLift = true; TOUGH.pace = 2.2; TOUGH.awake = 0.78; TOUGH.moveGap = 1; }
// noLift: the factor before the second pass (a boss's summoned helpers take a share of that one only)
export function toughOf(type, def, noLift = false) {
  if (TOUGH.off || !def || def.boss || def.mini || def.swarm || def.holo) return 1;
  const base = String(type).replace(/^x_/, ''), prime = base !== type;
  let k = TOUGH.hull[base];
  if (k === undefined) k = def.vehicle ? TOUGH.vehicle : (def.radius || 1) < 0.75 && !def.arch ? TOUGH.small : TOUGH.frame;
  if (!ARMOUR.off) k *= ARMOUR.hull[base] || 1; // hull where it is earned (below)
  return (prime ? 1 + (k - 1) * TOUGH.prime : k) * (noLift ? 1 : liftOf(type, def));
}
// the second pass's own factor for a kind (1 for what it leaves alone)
export function liftOf(type, def) {
  if (TOUGH.off || TOUGH.noLift || !def || def.boss || def.mini || def.holo || def.vehicle) return 1;
  if (def.swarm) return TOUGH.liftSwarm;
  return TOUGH.liftBy[String(type).replace(/^x_/, '')] ?? TOUGH.lift;
}
// the second pass's damage-per-hit factor for a kind (1 for what it leaves alone)
export function dmgLiftOf(type, def) {
  if (liftOf(type, def) <= 1) return 1;
  if (def.swarm) return TOUGH.liftDmgSwarm;
  if (def.elite || String(type).startsWith('x_')) return TOUGH.liftDmgElite;
  return TOUGH.liftDmgBy[String(type).replace(/^x_/, '')] ?? TOUGH.liftDmg;
}
// coin for a kill: rises with the work it took
export const payOf = (type, def) => 1 + (liftOf(type, def) - 1) * TOUGH.pay;
// a scripted round, thinned to `few` of its ordinary frames: [[type, n], ...] -> a new list (defs: the roster, to tell swarm and PRIME)
export function fewer(list, defs) {
  if (TOUGH.off || TOUGH.noLift || !Array.isArray(list)) return list;
  return list.map((q) => { const d = defs && defs[q[0]]; if (!Array.isArray(q) || !(q[1] > 1) || !d || d.swarm || d.elite || d.boss || d.mini || d.vehicle || liftOf(q[0], d) <= 1) return q; const n = Math.max(1, Math.round(q[1] * TOUGH.few)); return [q[0], n, ...q.slice(2)]; });
}

// ---------------------------------------------------------------------------------------------------------------------
// Armour: where a hit lands, what it was fired from, and the guard that has to be broken first. Pure data; the rule is
// src/game/armour.js, the cards (ui) and tests/balance-sim.mjs read the same tables. Nothing here makes a hostile immune:
// every factor below multiplies together and the product is never less than `floor`.
//   seam (cmb-squads): a linked wall sets e.linkN; a squad leader gets a guard through giveGuard(); see armour.js.
export const ARMOUR = {
  floor: 0.45,
  // armour type by kind ("x_" variants take their base kind's); anything unlisted is 'frame'; the swarm tier is 'swarm'
  kinds: {
    shield: 'shield', a_wall: 'shield', a_wall_b: 'shield',
    charger: 'plate', heavy: 'plate', flamer: 'plate', a_hook: 'plate', a_split: 'plate', a_brawl: 'plate', turret: 'plate',
    swarm: 'swarm', scuttler: 'swarm', hopper: 'swarm', a_mine: 'swarm', a_snare: 'swarm',
  },
  // what the hit was (hitClass below): rapid = light fast shots, heavy = one big hit or a blade, area = blasts, lobs and
  // flame, beam = lasers and arcs. A hit that is none of these (a mid-weight shot) is 1 everywhere.
  table: {
    plate: { rapid: 0.8, heavy: 1.3, area: 1, beam: 0.9 },
    shield: { rapid: 0.8, heavy: 1.3, area: 1, beam: 0.9 },
    frame: { rapid: 1, heavy: 1, area: 1, beam: 1.15 },
    swarm: { rapid: 1, heavy: 1, area: 1.5, beam: 1 },
  },
  rapidHit: 34,   // a direct hit under this is a light shot
  heavyHit: 60,   // a direct hit or blast of at least this cracks plating
  // facing, for plated kinds (plate and shield): cosine of the angle between where it faces and where the hit came from
  facing: { frontCos: 0.35, backCos: -0.45, front: 0.8, side: 1, back: 1.5, shed: 0.07 }, // shed: each damage mark passed strips front plating by this much (0.8 -> 1 by the last)
  backAny: 1.3,   // every other held frame: a hit square in the back (the rule that was already there)
  // guard meter: a second bar, a share of hull by kind. While it stands the hull takes `through` of a hit and the guard takes the hit.
  guard: {
    kinds: { shield: 0.45, a_wall: 0.45, a_wall_b: 0.45, charger: 0.3, heavy: 0.3, flamer: 0.25, a_hook: 0.25, a_brawl: 0.25 }, // (a little more on the front-liners in the second pass: was 0.4 / 0.25 / 0.2)
    leader: 0.32,      // a squad leader of any other kind
    leadMul: 1.25,     // guard boost when an already-guarded kind leads a formation
    elite: 0.6,        // a PRIME variant's guard is this share of what its hull would give it (its hull is 2.3x already)
    through: 0.7,      // share of a hit that reaches hull while an all-round guard stands
    backThrough: 0.9,  // ...when the hit lands in its back: a guard is held to the front and sides
    block: 0.5,        // a shield kind's guard is its front: a straight hit on the front lands this much on hull (area hits go round it)
    drain: { rapid: 0.8, heavy: 1.7, area: 1, beam: 1 }, // how hard each class of hit wears a guard
    link: 0.5,         // a linked wall: this much more guard per linked neighbour (e.linkN)
    rest: 3.5,         // seconds without being hit before it starts to come back
    down: 6,           // seconds a broken guard stays down at the least
    refill: 2.5,       // seconds from empty to full once it starts
    stagger: 0.9,      // the reel when it breaks (control.js 'stagger': capped on elites)
    open: 2.5, openMul: 1.3, // then it is open: this long, at this much extra
  },
  // hull raised again where the formation depends on it; ranged and support slightly; the swarm not at all
  hull: {
    shield: 1.5, charger: 1.5, heavy: 1.3, flamer: 1.5, a_wall: 1.5, a_wall_b: 1.5, a_hook: 1.5, // (the siege frame was the sturdiest already: less again, or its PRIME takes half a minute with the starter pair)
    sniper: 1.1, mortar: 1.1, bomber: 1.1, medic: 1.1, carrier: 1.1, a_conduct: 1.1, a_relink: 1.1, a_spot: 1.1,
  },
  // (a squad's first leader: TOUGH.lead above, applied by formations.js as it forms up; a successor gets a guard only)
  // ...and what pays for it (the director reads `awake`; enemies.js reads `dmg`; TOUGH.pace is the reinforcement gap)
  dmg: 0.75,           // damage per hit of a kind raised above, on top of TOUGH.dmg
  dmgAll: 0.9,         // ...and of every other sturdier frame: fights with formed squads last longer, so each hit is a little lighter
  // defensive reactions at low hull (armour.js react): each is announced, none mends anything
  react: {
    turtle: { at: 0.35, t: 2.6, front: 0.7, back: 1.5, speed: 0.45, again: 12 }, // plated kinds brace: front takes less, back takes more
    step: { at: 0.45, push: 11, gap: 3.2, max: 3 },   // light frames duck sideways when hit
    retreat: { at: 0.3, t: 4.5, speed: 9 },           // ranged and support fall back behind their line or to their mender, once
  },
  // rewards for solving a formation, each capped per mission so none can be farmed (a guard that refills pays once per frame)
  reward: {
    guard: { scrap: 4, cap: 8 },       // breaking a guard
    flank: { scrapMul: 0.5, cap: 8 },  // the finishing hit on a plated kind lands in its back: half its drop again
    leader: { scrap: 14, cap: 5 },     // a squad leader falls
    wall: { scrap: 12, cap: 4 },       // a linked wall is broken
  },
};
if (typeof window !== 'undefined' && window.location && /[?&]armour=off/.test(window.location.search)) { ARMOUR.off = true; TOUGH.pace = 1.6; TOUGH.awake = 1; TOUGH.lead = 1; } // ?armour=off: the rules and the numbers before this table (no facing or class table, no guards, no second hull raise, the old reinforcement pace), for before-and-after measurement on one build
export const armourOf = (type, def) => (def && def.swarm ? 'swarm' : ARMOUR.kinds[String(type).replace(/^x_/, '')] || 'frame');
// The class of one hit, from how it arrived and how big it was. Returns 'rapid' | 'heavy' | 'area' | 'beam' | '' and, for a big
// blast, 'area' with heavy set too (hitMul takes the better of the two).
export function hitClass(kind, d) {
  if (kind === 'laser' || kind === 'sonar' || kind === 'bit') return 'beam';
  if (kind === 'blast' || kind === 'flame' || kind === 'burn' || kind === 'mortar' || kind === 'lob') return 'area';
  if (kind === 'blade' || kind === 'ram' || kind === 'squeeze') return 'heavy';
  if (kind === 'bullet' || kind === 'rail' || kind === 'shell' || kind === 'missile' || kind === 'plasma') return d >= ARMOUR.heavyHit ? 'heavy' : d < ARMOUR.rapidHit ? 'rapid' : '';
  return '';
}
export function hitMul(arm, cls, d) {
  const T = ARMOUR.table[arm] || ARMOUR.table.frame;
  let k = cls ? T[cls] ?? 1 : 1;
  if (cls === 'area' && d >= ARMOUR.heavyHit) k = Math.max(k, T.heavy);
  return k;
}
// The class a weapon or back unit deals, for its card and for the sim: [class, alsoHeavy]
export function weaponClass(p) {
  if (!p) return ['', false];
  if (p.wc) return [p.wc, false]; // a weapon that names its own class (the sweeping saw lands as area: prt-weapons, player.melee passes it as info.wc)
  const d = p.dmg || 0;
  if (p.kind === 'back') {
    const bk = p.bk || '';
    if (bk === 'ion' || bk === 'bitrack') return ['beam', d >= ARMOUR.heavyHit];
    if (bk === 'railpack' || bk === 'grapple' || bk === 'jetslam') return ['heavy', true];
    if (/^(gatturret|drone|sentry)$/.test(bk)) return [d >= ARMOUR.heavyHit ? 'heavy' : d < ARMOUR.rapidHit ? 'rapid' : '', d >= ARMOUR.heavyHit];
    if (/^(missile|swarm|mortar|arty|mines|pulse|barrage|ring|blink|ventburst|carpet|cryobomb|tether|flak|amp|decoy|jelly|taunt|cleanse|income|boost)$/.test(bk) && d) return ['area', d >= ARMOUR.heavyHit];
    return ['', false];
  }
  if (p.wk === 'laser') return ['beam', false];
  if (p.wk === 'flame') return ['area', false];
  if (p.wk === 'blade') return ['heavy', true];
  if (p.wk === 'lob' || p.aoe) return ['area', d >= ARMOUR.heavyHit];
  return [d >= ARMOUR.heavyHit ? 'heavy' : d < ARMOUR.rapidHit ? 'rapid' : '', d >= ARMOUR.heavyHit];
}
