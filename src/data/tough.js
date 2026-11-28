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
  pace: 1.6,       // the director's gap between reinforcement groups
  // staged damage: crossing each mark is a visible break and a short reel
  marks: [0.75, 0.5, 0.25],
  reel: 0.32,      // seconds a frame staggers on a break (heavier frames a little less)
  open: 0.7,       // seconds after a break during which it takes `openMul`
  openMul: 1.15,
  flinch: 0.1,     // a single hit worth this share of hull makes it flinch
};
// ?tough=off in the address runs the old numbers, for before-and-after measurement
if (typeof window !== 'undefined' && window.location && /[?&]tough=off/.test(window.location.search)) { TOUGH.off = true; TOUGH.dmg = 1; TOUGH.pace = 1; }
export function toughOf(type, def) {
  if (TOUGH.off || !def || def.boss || def.mini || def.swarm || def.holo) return 1;
  const base = String(type).replace(/^x_/, ''), prime = base !== type;
  let k = TOUGH.hull[base];
  if (k === undefined) k = def.vehicle ? TOUGH.vehicle : (def.radius || 1) < 0.75 && !def.arch ? TOUGH.small : TOUGH.frame;
  return prime ? 1 + (k - 1) * TOUGH.prime : k;
}
