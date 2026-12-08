// @ts-check
// Shared enemy, archetype, hostile-vehicle, mini-boss, and set-piece definitions & palettes.
// Extracted from runtime AI/mesh modules so Hub/Title/Loading screens can read roster metadata
// without pulling combat AI, boss state machines, or vehicle physics into the initial bundle.
import { SWARM_KINDS } from './hordes.js';
import { MINI_CALLS } from './minicalls.js';

const P = (mA, mB, mG, wA, wB, wG) => [
  { A: mA, B: mB, M: 0x9a8f98, L: 0xe6e0ea, K: 0x5a4a55, G: mG },
  { A: wA, B: wB, M: 0x474c56, L: 0x9aa2b0, K: 0x24272d, G: wG },
];

const PAL_VEH = (mA, mB, wA, wB) => [{ A: mA, B: mB, M: 0x9a8f98 }, { A: wA, B: wB, M: 0x474c56 }];

export const ARCH_DEFS = {
  a_burrow: { name: ['Truffle Pig', 'Borer Frame'], arch: 'burrow', ai: 'a_burrow', hp: 170, speed: 5.2, radius: 1.05, scrap: 24, scale: 0.84, cost: 4, range: 20, pal: P(0xd8b890, 0x8a5a3a, 0xffb04a, 0x7a6a56, 0xd0782a, 0xff9a2a),
    lo: { legs: 'legs_crab', core: 'core_churros', head: 'head_boar', arms: 'arms_light', wl: 'w_mole', wr: 'w_bunker' } },
  a_tether: { name: ['Taffy Puller', 'Leash Frame'], arch: 'tether', ai: 'a_tether', hp: 150, speed: 5.0, radius: 1.0, scrap: 22, scale: 0.82, cost: 3.5, range: 16, pal: P(0xf4b8d8, 0xe2579a, 0xff8ad0, 0x6a5a72, 0xd43ab0, 0xff4ad8),
    lo: { legs: 'legs_tripod', core: 'core_bento', head: 'head_frog', arms: 'arms_noodle', wl: 'w_taffy', wr: 'w_spool' } },
  a_miner: { name: ['Crumb Dropper', 'Sapper Frame'], arch: 'miner', ai: 'a_miner', hp: 160, speed: 5.6, radius: 1.0, scrap: 22, scale: 0.82, cost: 3.5, range: 18, pal: P(0xf2dca0, 0xe2a23d, 0xffd84a, 0x76704e, 0xd8b020, 0xffd020),
    lo: { legs: 'legs_rj', core: 'core_waffle', head: 'head_badger', arms: 'arms_noodle', wl: 'w_cracker', wr: 'w_grenade' } },
  a_mine: { name: ['Hot Crumb', 'Timed Charge'], arch: 'mine', ai: 'a_mine', hp: 20, speed: 0, radius: 0.5, scrap: 0, model: 'roller', scale: 0.6, cost: 0.3, base: 'swarm', pal: P(0xf2dca0, 0xe2a23d, 0xffd84a, 0x5e5a48, 0xd8b020, 0xffd020) },
  a_jump: { name: ['Popcorn Hopper', 'Vault Frame'], arch: 'jump', ai: 'a_jump', hp: 140, speed: 6.4, radius: 0.95, scrap: 22, scale: 0.8, cost: 3.5, range: 24, pal: P(0xfff0b8, 0x3fa0c8, 0x7ad8e8, 0x5e7080, 0x2ab0d8, 0x4ad8ff),
    lo: { legs: 'legs_hopper', core: 'core_caprese', head: 'head_rooster', arms: 'arms_light', wl: 'w_kernel', wr: 'w_pop' } },
  a_wall: { name: ['Tray Twin', 'Phalanx Frame'], arch: 'wall', ai: 'a_wall', hp: 260, speed: 4.2, radius: 1.15, scrap: 20, scale: 0.88, cost: 3.5, range: 13, pal: P(0xcfd8f0, 0x6a7ac8, 0xc9a8ff, 0x62687a, 0x8a4ad8, 0xc04aff),
    lo: { legs: 'legs_slab', core: 'core_heavy', head: 'head_rhino', arms: 'arms_shield', wl: 'w_grater', wr: 'w_lance' } },
  a_hook: { name: ['Noodle Lasso', 'Grapnel Frame'], arch: 'hook', ai: 'a_hook', hp: 220, speed: 4.0, radius: 1.25, scrap: 28, scale: 0.9, cost: 4.5, range: 18, pal: P(0xf6d0a8, 0xe2573d, 0xffb04a, 0x80665a, 0xe0482a, 0xff6a2a),
    lo: { legs: 'legs_tread', core: 'core_benedict', head: 'head_lobster', arms: 'arms_tongs', wl: 'w_lash', wr: 'w_cleaver' } },
  a_stalk: { name: ['Shy Soufflé', 'Wraith Frame'], arch: 'stalk', ai: 'a_stalk', hp: 110, speed: 7.4, radius: 0.9, scrap: 26, scale: 0.78, cost: 4, range: 8, pal: P(0xd8d0e8, 0x7a5ab0, 0xc9a8ff, 0x4c5262, 0x3ad8c8, 0x4affe0),
    lo: { legs: 'legs_slither', core: 'core_pie', head: 'head_owl', arms: 'arms_light', wl: 'w_slicer', wr: 'w_skewer' } },
  a_spot: { name: ['Bell Ringer', 'Spotter Drone'], arch: 'spot', ai: 'a_spot', hp: 42, speed: 8, radius: 0.65, scrap: 12, model: 'drone', fly: true, cost: 2.5, range: 26, pal: P(0xfff0b8, 0xe2a23d, 0xffd84a, 0x6a7280, 0xe0c020, 0xffe040) },
  a_split: { name: ['Big Dumpling', 'Fission Frame'], arch: 'split', ai: 'a_split', hp: 230, speed: 5.0, radius: 1.2, scrap: 20, scale: 0.92, cost: 4.5, range: 6, pal: P(0xfff4e0, 0x6ab04a, 0x9ae86a, 0x767a6a, 0x6ad02a, 0x8aff3a),
    lo: { legs: 'legs_ball', core: 'core_dumpling', head: 'head_axolotl', arms: 'arms_mitt', wl: 'w_dimsum', wr: 'w_dimsum' } },
  a_split_s: { name: ['Little Dumpling', 'Fission Shard'], arch: 'splitS', ai: 'a_split', hp: 80, speed: 6.6, radius: 0.75, scrap: 8, scale: 0.58, cost: 1.5, range: 5, small: true, pal: P(0xfff4e0, 0x6ab04a, 0x9ae86a, 0x767a6a, 0x6ad02a, 0x8aff3a),
    lo: { legs: 'legs_ball', core: 'core_dumpling', head: 'head_axolotl', arms: 'arms_mitt', wl: 'w_pea', wr: 'w_pea' } },
  a_hazard: { name: ['Spill Sprite', 'Saboteur Frame'], arch: 'hazard', ai: 'a_hazard', hp: 170, speed: 5.4, radius: 1.0, scrap: 24, scale: 0.82, cost: 4, range: 22, pal: P(0xf8c8a0, 0xe27a2a, 0xffb04a, 0x7a6252, 0xe86a1a, 0xff7a2a),
    lo: { legs: 'legs_wheel', core: 'core_parfait', head: 'head_salamander', arms: 'arms_cannoli', wl: 'w_fondue', wr: 'w_salsa' } },
  a_conduct: { name: ['Bandleader', 'Conductor Frame'], arch: 'conduct', ai: 'a_conduct', hp: 210, speed: 5.6, radius: 1.05, scrap: 34, scale: 0.86, cost: 5, range: 16, chorus: true, pal: P(0xfff6e8, 0xd8a020, 0xffd84a, 0x70687a, 0xf0c8f0, 0xffb8ff),
    lo: { legs: 'legs_hover', core: 'core_boba', head: 'head_giraffe', arms: 'arms_gyro', wl: 'w_whisk', wr: 'w_ribbon' } },
  a_relink: { name: ['Table Setter', 'Relink Frame'], arch: 'relink', ai: 'a_relink', hp: 190, speed: 5.8, radius: 1.05, scrap: 34, scale: 0.84, cost: 5, range: 16, chorus: true, pal: P(0xd8f0f4, 0x3f9ab5, 0x9ae8ff, 0x5e7078, 0x9ae8ff, 0x9ae8ff),
    lo: { legs: 'legs_hover', core: 'core_bagel', head: 'head_radar', arms: 'arms_bao', wl: 'w_straw', wr: 'w_honey' } },
  a_jam: { name: ['Steam Kettle', 'Jammer Drone'], arch: 'jam', ai: 'a_jam', hp: 46, speed: 6.5, radius: 0.65, scrap: 12, model: 'drone', fly: true, cost: 2, range: 26, pal: P(0xd8ecf4, 0x4a9ab8, 0xffffff, 0x5a6a78, 0x3ab8d8, 0x9ae8ff) },
  a_decoy: { name: ['Trickster', 'Spoof Drone'], arch: 'decoy', ai: 'a_decoy', hp: 34, speed: 7.5, radius: 0.6, scrap: 10, model: 'drone', fly: true, cost: 1.5, range: 24, pal: P(0xf4d8f0, 0xb86ad8, 0xffc8f4, 0x6a5a7a, 0xb04ad8, 0xe08aff) },
  a_lull: { name: ['Music Box', 'Lull Emitter'], arch: 'lull', ai: 'a_lull', hp: 150, speed: 2.4, radius: 0.95, scrap: 22, model: 'turret', cost: 3, range: 8, chorus: true, pal: P(0xe8d8f8, 0x9a7ad8, 0xc9a8ff, 0x625a7a, 0xa080ff, 0xb090ff) },
  a_brawl: { name: ['Meat Mallet', 'Berserker Frame'], arch: 'brawl', ai: 'a_brawl', hp: 175, speed: 6.7, radius: 1.05, scrap: 26, scale: 0.88, cost: 4, range: 8, pal: P(0xf6c0b0, 0xd8442f, 0xff8a6a, 0x6e4a46, 0xd83a28, 0xff5a32),
    lo: { legs: 'legs_trot', core: 'core_heavy', head: 'head_boar', arms: 'arms_claw', wl: 'w_tender', wr: 'w_cleaver' } },
  a_trapper: { name: ['Syrup Slinger', 'Snare Frame'], arch: 'trapper', ai: 'a_trapper', hp: 165, speed: 5.8, radius: 1.0, scrap: 24, scale: 0.84, cost: 3.5, range: 20, pal: P(0xf6d898, 0xc8781e, 0xffb84a, 0x685648, 0xb84ad8, 0xe050ff),
    lo: { legs: 'legs_crab', core: 'core_waffle', head: 'head_newt', arms: 'arms_tongs', wl: 'w_syrup', wr: 'w_tripwire' } },
  a_snare: { name: ['Sticky Tart', 'Jaw Snare'], arch: 'snare', ai: 'a_snare', hp: 26, speed: 0, radius: 0.55, scrap: 0, model: 'roller', scale: 0.55, cost: 0.25, base: 'swarm', pal: P(0xf6d898, 0xc8781e, 0xf09020, 0x58485e, 0xb84ad8, 0xe050ff) },
  a_laser: { name: ['Crème Torch', 'Prism Frame'], arch: 'laser', ai: 'a_laser', hp: 155, speed: 5.5, radius: 1.0, scrap: 24, scale: 0.84, cost: 3.5, range: 28, pal: P(0xfff2d6, 0x28a8d8, 0x6ef0ff, 0x4e6072, 0x1ec8ff, 0x5af4ff),
    lo: { legs: 'legs_rj', core: 'core_parfait', head: 'head_owl', arms: 'arms_light', wl: 'w_brule', wr: 'w_prism' } },
  a_lobber: { name: ['Custard Pitcher', 'Saturation Frame'], arch: 'lobber', ai: 'a_lobber', hp: 165, speed: 4.9, radius: 1.05, scrap: 24, scale: 0.86, cost: 4, range: 28, pal: P(0xfff0b8, 0xe87828, 0xffbe3a, 0x62584c, 0xe86418, 0xff8a24),
    lo: { legs: 'legs_crab', core: 'core_bao', head: 'head_badger', arms: 'arms_mortar', wl: 'w_custard', wr: 'w_egg' } },
};

export const ARCH_TABLE = [
  { id: 'a_brawl', first: 'm1', threat: 8.5, role: 'fast plated melee brawler; lunges into a wide cleave and overhead slam' },
  { id: 'a_laser', first: 'm1', threat: 8, role: 'mobile prism backliner; projects telegraphed tracking lances and twin scissor-sweep beams' },
  { id: 'a_lobber', first: 'm1', threat: 8, role: 'saturation area lobber; arcs telegraphed shell fans and ring-cage barrages over cover' },
  { id: 'a_trapper', first: 'm2', threat: 7, role: 'flings predictive jaw snares ahead of the player that pin and lock out dash' },
  { id: 'a_split', first: 'm2', threat: 6, role: 'melee slam; divides into two when stopped' },
  { id: 'a_jump', first: 'm2', threat: 7, role: 'leaps over cover onto a marked circle' },
  { id: 'a_miner', first: 'm3', threat: 7, role: 'rings the player with timed charges that can be popped' },
  { id: 'a_burrow', first: 'm3', threat: 7, role: 'travels under the ground and comes up beneath the player' },
  { id: 'a_tether', first: 'm3', threat: 5, role: 'leashes the player in place for the others' },
  { id: 'a_hook', first: 'm4', threat: 8, role: 'drags the player along a marked lane into a close sweep' },
  { id: 'a_wall', first: 'm4', threat: 9, role: 'a linked pair that blocks from the front and shoves down a lane (one id spawns both)' },
  { id: 'a_spot', first: 'm5', threat: 6, role: 'marks the player for a strike from above; stopping it cancels the strike. While it has the player in sight they are painted: siege fire comes faster and closer' },
  { id: 'a_jam', first: 'm5', threat: 0, role: 'hides a patch of the minimap, roughly where it is, until it is stopped' },
  { id: 'a_decoy', first: 'm4', threat: 0, role: 'draws false marks near the player (hollow, flickering, nothing lands) until it is stopped' },
  { id: 'a_hazard', first: 'm5', threat: 7, role: 'breaks scenery near the player and leaves a burning or snare patch' },
  { id: 'a_stalk', first: 'm7', threat: 8, role: 'unseen but for a shimmer until it strikes from behind' },
  { id: 'a_lull', first: 'm7', threat: 4, role: 'Chorus: a slow field around it' },
  { id: 'a_conduct', first: 'm8', threat: 6, role: 'Chorus: nearby sleepers act sooner on its beat; they stagger when it stops' },
  { id: 'a_relink', first: 'm9', threat: 2, role: 'Chorus: clears stuns and brings small machines back' },
];

export const HVEH_DEFS = {
  v_carrier: { name: ['Lunch Wagon', 'Troop Carrier'], ai: 'vehicle', vehicle: 'carrier', hp: 620, speed: 6.2, turn: 1.9, radius: 1.9, scrap: 40, weight: 1, cost: 5, pal: PAL_VEH(0xfff2d8, 0xe2579a, 0x565c4a, 0xd8a020) },
  v_crawler: { name: ['Banquet Roller', 'Siege Crawler'], ai: 'vehicle', vehicle: 'crawler', hp: 2600, speed: 2.3, turn: 0.55, radius: 2.5, scrap: 160, weight: 2, cost: 16, mini: true, pal: PAL_VEH(0xf2c8a0, 0xc8553d, 0x4a4f46, 0xd84a20) },
  v_relay: { name: ['Music Van', 'Relay Truck'], ai: 'vehicle', vehicle: 'relay', hp: 520, speed: 5.4, turn: 1.8, radius: 1.7, scrap: 45, weight: 1, cost: 6, pal: PAL_VEH(0xd8f0ff, 0x7a5ad8, 0x4c4a58, 0xff78dc) },
  v_harvest: { name: ['Tidy Cart', 'Harvester'], ai: 'vehicle', vehicle: 'harvest', hp: 1400, speed: 3.6, turn: 1.1, radius: 2.2, scrap: 110, weight: 1.5, cost: 10, mini: true, pal: PAL_VEH(0xfff6dc, 0x58b8a8, 0x54503e, 0xd0c020) },
  v_bike: { name: ['Delivery Scooter', 'Outrider'], ai: 'vehicle', vehicle: 'bike', hp: 95, speed: 11.5, turn: 3.4, radius: 0.75, scrap: 14, weight: 0.5, cost: 2.5, small: true, pal: PAL_VEH(0xff8ab0, 0xfff2d8, 0x50545c, 0xffd020) },
  v_gunship: { name: ['Kite Blimp', 'Gunship'], ai: 'vehicle', vehicle: 'gunship', fly: true, hp: 460, speed: 10.5, turn: 1.2, radius: 1.8, scrap: 60, weight: 1, cost: 8, pal: PAL_VEH(0xffd84a, 0xff8ab0, 0x484c58, 0xff4030) },
  v_ram: { name: ['Hurry Truck', 'Ram Truck'], ai: 'vehicle', vehicle: 'ram', hp: 540, speed: 5.2, turn: 2.2, radius: 1.6, scrap: 42, weight: 1, cost: 6, pal: PAL_VEH(0xff9a4a, 0xfff2d8, 0x5a4a40, 0xff6a20) },
  v_van: { name: ['Sweet Van', 'Dispenser Van'], ai: 'vehicle', vehicle: 'van', hp: 480, speed: 4.6, turn: 1.7, radius: 1.7, scrap: 44, weight: 1, cost: 6, pal: PAL_VEH(0xffc8e0, 0x9ad8ff, 0x4a5048, 0x8ad840) },
};

export const HVEH_TABLE = [
  { id: 'v_bike', names: HVEH_DEFS.v_bike.name, weight: 0.5, threat: 3, first: 'm3', missions: ['m3', 'm4', 'm6', 'm8'], note: 'spawn in threes' },
  { id: 'v_ram', names: HVEH_DEFS.v_ram.name, weight: 1, threat: 6, first: 'm4', missions: ['m4', 'm6', 'm8', 'm9'], note: 'needs walls or other hostiles nearby to be fun' },
  { id: 'v_carrier', names: HVEH_DEFS.v_carrier.name, weight: 1, threat: 3, first: 'm2', missions: ['m2', 'm3', 'm4', 'm6', 'm7', 'm8', 'm9'], note: 'director entry type; threat is its cargo' },
  { id: 'v_van', names: HVEH_DEFS.v_van.name, weight: 1, threat: 5, first: 'm4', missions: ['m4', 'm6', 'm7', 'm9'], note: 'respects swarmCap' },
  { id: 'v_relay', names: HVEH_DEFS.v_relay.name, weight: 1, threat: 4, first: 'm6', missions: ['m6', 'm7', 'm8', 'm9'], note: 'threat scales with company' },
  { id: 'v_gunship', names: HVEH_DEFS.v_gunship.name, weight: 1, threat: 7, first: 'm6', missions: ['m6', 'm8', 'm9'], note: 'open ground' },
  { id: 'v_harvest', names: HVEH_DEFS.v_harvest.name, weight: 1.5, threat: 5, first: 'm7', missions: ['m7', 'm9'], note: 'mission centrepiece: stop it to save who is lying out' },
  { id: 'v_crawler', names: HVEH_DEFS.v_crawler.name, weight: 2, threat: 16, first: 'm8', missions: ['m8', 'm9'], note: 'mini-boss / mission centrepiece' },
];

export const HVEH = {
  carrier: { chance: 0.14, minTier: 1, min: 3, unloadAt: 21, ramp: 1.0, rampDmg: 16, giveUp: 16 },
  crawler: { front: 0.35, rear: 1.6, track: 0.16, trackT: 6, lane: 26, ram: 34, mortar: 24 },
  relay: { r: 14, buff: 1.25, mast: 0.35, stun: 1.6 },
  harvest: { scoop: 22, bonus: 3, leave: 46 },
  bike: { orbit: 11, mine: [6, 9], lasso: [9, 13], pull: 13, dmg: 8 },
  gunship: { lane: 34, wid: 3.4, dmg: 22, every: [7, 10], crash: 40 },
  ram: { len: 24, wid: 3.0, dmg: 30, crush: 70, stun: 2.4, exposed: 1.8 },
  van: { every: [7, 9], batch: 4, charge: 1.5, interrupt: 0.12 },
  hull: {
    carrier: { front: [0.05, 0.2], rear: 0.2, side: [1.18, 1.2] }, crawler: { front: [1.8, 1.2], rear: 0.85, side: 1.07 }, relay: { front: 0.1, rear: 0.1, side: [1.12, 1.25] },
    harvest: { front: 1.5, rear: 0.1, side: 1.07 }, bike: { front: 0.15, rear: 0.3, side: [1.5, 1.9] }, ram: { front: [1.1, 1.5], rear: 0.1, side: 1.24 }, van: { front: 0.1, rear: 0.15, side: [1.3, 1.1] },
  },
};

/** @type {Record<string, HP.EnemyDef>} */
export const ENEMY_DEFS = {
  drone: { name: ['Fruit Fly', 'Scout Drone'], hp: 34, speed: 8.5, radius: 0.65, ai: 'drone', scrap: 5, model: 'drone', fly: true, cost: 1 },
  grunt: { name: ['Crumb', 'Raider Frame'], hp: 105, speed: 5.4, radius: 0.95, ai: 'grunt', scrap: 14, scale: 0.8, cost: 2, range: 18,
    lo: { legs: 'legs_biped', core: 'core_berry', head: 'head_radar', arms: 'arms_light', wl: 'w_auto', wr: 'w_needle' } },
  flak: { name: ['Popper', 'Breach Frame'], hp: 150, speed: 6.4, radius: 1.0, ai: 'flak', scrap: 18, scale: 0.84, cost: 3, range: 11,
    lo: { legs: 'legs_rj', core: 'core_taco', head: 'head_heavy', arms: 'arms_heavy', wl: 'w_flak', wr: 'w_flak' } },
  roller: { name: ['Meatball', 'Breacher Mine'], hp: 46, speed: 11.5, radius: 0.7, ai: 'rusher', scrap: 6, model: 'roller', cost: 1.5 },
  sniper: { name: ['Toothpick', 'Lancer Frame'], hp: 125, speed: 6.2, radius: 0.95, ai: 'sniper', scrap: 22, scale: 0.82, cost: 3.5, range: 34,
    lo: { legs: 'legs_rj', core: 'core_light', head: 'head_giraffe', arms: 'arms_gyro', wl: 'w_rail', wr: 'w_rail' } },
  heavy: { name: ['Casserole', 'Siege Frame'], hp: 540, speed: 3.3, radius: 1.5, ai: 'heavy', scrap: 60, scale: 0.98, cost: 7, range: 22,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_tread', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: 'w_cannon', wr: 'w_chain', back: 'b_armor' }) },
  mortar: { name: ['Ladle', 'Mortar Frame'], hp: 230, speed: 3.9, radius: 1.3, ai: 'artillery', scrap: 30, scale: 0.84, cost: 4.5, range: 36,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_hex', core: 'core_reactor', head: 'head_newt', arms: 'arms_noodle', wl: 'w_micro', wr: 'w_micro', back: 'b_mortar' }) },
  turret: { name: ['Salt Shaker', 'Sentry Turret'], hp: 190, speed: 0, radius: 0.95, ai: 'turret', scrap: 20, model: 'turret', cost: 2.5, range: 24 },
  ...Object.fromEntries(Object.entries(SWARM_KINDS).map(([k, v]) => [k, /** @type {HP.EnemyDef} */ (/** @type {unknown} */ ({ ai: 'swarm', swarm: true, model: 'drone', scale: 0.6, ...v }))])),
  shield: { name: ['Pie Guard', 'Bulwark Frame'], hp: 250, speed: 4.3, radius: 1.15, ai: 'shield', scrap: 26, scale: 0.86, cost: 4, range: 13,
    lo: { legs: 'legs_trot', core: 'core_burrito', head: 'head_boar', arms: 'arms_shield', wl: 'w_grater', wr: 'w_grater' } },
  bomber: { name: ['Egg Tosser', 'Grenadier Frame'], hp: 150, speed: 4.7, radius: 1.0, ai: 'bomber', scrap: 22, scale: 0.82, cost: 3.5, range: 25,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_biped', core: 'core_bao', head: 'head_badger', arms: 'arms_std', wl: 'w_grenade', wr: 'w_egg', back: 'b_mortar' }) },
  flamer: { name: ['Chili Breath', 'Purifier Frame'], hp: 290, speed: 5.1, radius: 1.2, ai: 'flamer', scrap: 28, scale: 0.86, cost: 4.5, range: 11,
    lo: { legs: 'legs_salamander', core: 'core_avocado', head: 'head_salamander', arms: 'arms_heavy', wl: 'w_chili', wr: 'w_chili' }, fxSpecies: 'caesar_salamander' },
  medic: { name: ['Tea Lady', 'Fabricator Frame'], hp: 120, speed: 6.6, radius: 1.0, ai: 'medic', scrap: 30, scale: 0.8, cost: 4, range: 20,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_hover', core: 'core_parfait', head: 'head_capybara', arms: 'arms_tongs', wl: 'w_needle', wr: 'w_needle', back: 'b_medic' }) },
  charger: { name: ['Stampede', 'Ram Frame'], hp: 240, speed: 5.2, radius: 1.2, ai: 'charger', scrap: 26, scale: 0.9, cost: 4, range: 19,
    lo: { legs: 'legs_wheel', core: 'core_heavy', head: 'head_boar', arms: 'arms_claw', wl: 'w_lance', wr: 'w_lance' }, fxSpecies: 'taco_tiger' },
  blinker: { name: ['Sugar Rush', 'Phantom Frame'], hp: 110, speed: 7, radius: 0.95, ai: 'blinker', scrap: 24, scale: 0.8, cost: 3.5, range: 18,
    lo: { legs: 'legs_slither', core: 'core_churros', head: 'head_cheetah', arms: 'arms_churro', wl: 'w_pop', wr: 'w_burst' } },
  carrier: { name: ['Mother Hen', 'Carrier Frame'], hp: 380, speed: 4.0, radius: 1.4, ai: 'carrier', scrap: 44, scale: 0.98, cost: 6, range: 22,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_hover', core: 'core_bagel', head: 'head_radar', arms: 'arms_light', wl: 'w_needle', wr: 'w_needle', back: 'b_drone' }) },
  holo: { name: ['Mirage', 'Holo Decoy'], hp: 210, speed: 7.4, radius: 0.95, ai: 'grunt', scrap: 0, scale: 0.88, cost: 1, range: 19, holo: true,
    lo: { legs: 'legs_biped', core: 'core_bagel', head: 'head_beaver', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto' } },
  elite: { name: ['The Sous Chef', 'ACE // Lancer Prime'], hp: 2500, speed: 8.2, radius: 1.3, ai: 'elite', scrap: 260, scale: 1.08, cost: 20, range: 26, boss: true,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_hover', core: 'core_boba', head: 'head_cheetah', arms: 'arms_churro', wl: 'w_plasma', wr: 'w_plasma', back: 'b_missile', sl: 'sh_egg', sr: 'sh_spark' }) },
  warden: { name: ['The Stockpot', 'WARDEN // Furnace Hull'], hp: 3600, speed: 3.6, radius: 2.0, ai: 'warden', scrap: 340, scale: 1.38, cost: 30, range: 30, boss: true,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_quad', core: 'core_bao', head: 'head_lobster', arms: 'arms_claw', wl: 'w_cannon', wr: 'w_flame', back: 'b_mortar', sl: 'sh_plate', sr: 'sh_skillet' }) },
};

const ELITE_SH = /** @type {Record<string, string>} */ ({ shield: 'sh_plate', bomber: 'sh_pod', flamer: 'sh_skillet', charger: 'sh_spike', sniper: 'sh_egg', heavy: 'sh_stack', mortar: 'sh_syrup', carrier: 'sh_fluff' });
const ELITE_ARM = /** @type {Record<string, string>} */ ({ bomber: 'arms_mortar', flamer: 'arms_siphon', mortar: 'arms_mortar', shield: 'arms_shell', heavy: 'arms_duelist' });
for (const k of Object.keys(ENEMY_DEFS)) {
  const d = ENEMY_DEFS[k];
  if (!d.lo || d.boss || d.holo) continue;
  const sh = ELITE_SH[k], arm = ELITE_ARM[k];
  ENEMY_DEFS['x_' + k] = { ...d, lo: sh || arm ? { ...d.lo, ...(arm ? { arms: arm } : {}), ...(sh ? { sl: sh, sr: sh } : {}) } : d.lo, name: ['Head ' + d.name[0], d.name[1].replace(' Frame', '') + ' PRIME'], hp: d.hp * 2.3, scrap: d.scrap * 2.6, cost: d.cost * 2.2, scale: (d.scale || 1) * 1.16, radius: d.radius * 1.12, elite: true, base: k };
}

Object.assign(ENEMY_DEFS, ARCH_DEFS);
Object.assign(ENEMY_DEFS, HVEH_DEFS);

for (const k of ['a_hook', 'a_jump', 'a_split', 'a_miner', 'a_conduct', 'a_brawl', 'a_trapper', 'a_laser', 'a_lobber']) {
  const d = ENEMY_DEFS[k];
  if (!d) continue;
  ENEMY_DEFS['x_' + k] = { ...d, name: ['Head ' + d.name[0], d.name[1].replace(' Frame', '') + ' PRIME'], hp: d.hp * 2.3, scrap: d.scrap * 2.6, cost: d.cost * 2.2, scale: (d.scale || 1) * 1.16, radius: d.radius * 1.12, elite: true, base: k };
}

export const MINI = { hp: 36, minHp: 7800, maxHp: 16000, scale: 1.42, radius: 1.32, wake: 21, bossWake: 0.35, leash: 46, leashT: 5, moveEvery: [5, 7], reward: 110, rewardTier: 26, threat: 3.2 };

/** @type {Record<string, { base: string, name: HP.Pair, piece: string, moves: string[], tint: [number, number], escort?: any, every?: number, group?: any[], cap?: number }>} */
export const MINIBOSSES = {
  m1: { base: 'grunt', name: ['The Greeter', 'DOORMAN // Raider Ward'], piece: 'tall', moves: ['grunt', 'flak'], tint: [0xffd84a, 0xf2bc30] },
  m2: { base: 'flak', name: ['Mister Poppins', 'BREACH // Gatecrasher'], piece: 'horns', moves: ['flak', 'grunt'], tint: [0xff7ab8, 0xff3a7a] },
  m3: { base: 'sniper', name: ['The Sommelier', 'OVERWATCH // Long Lance'], piece: 'sail', moves: ['sniper', 'grunt'], tint: [0xb03a5a, 0x9a6aff] },
  m4: { base: 'charger', name: ['Trolley Boss', 'RAM // Road Captain'], piece: 'plow', moves: ['charger', 'flak'], tint: [0x3ad0c0, 0x30e0ff] },
  m5: { base: 'shield', name: ['The Cloche', 'BULWARK // Gatekeeper'], piece: 'dome', moves: ['shield', 'heavy'], tint: [0xe8eef8, 0x9ad0ff] },
  m6: { base: 'bomber', name: ['Egg Baron', 'GRENADIER // Rainmaker'], piece: 'rack', moves: ['bomber', 'flak'], tint: [0xffc020, 0xffa020] },
  m7: { base: 'flamer', name: ['Auntie Chili', 'PURIFIER // Cinder Saint'], piece: 'stacks', moves: ['flamer', 'flak', 'grunt'], tint: [0xff4a2a, 0xff5a1a] },
  m8: { base: 'heavy', name: ['Casserole King', 'SIEGE // Wallbreaker'], piece: 'crown', moves: ['heavy', 'grunt'], tint: [0xd08a40, 0xffb040] },
  m9: { base: 'mortar', name: ['Grand Ladle', 'MORTAR // Thunder Choir'], piece: 'pipes', moves: ['artillery', 'bomber', 'grunt'], tint: [0x8ad060, 0x9aff50] },
  m10: { base: 'carrier', name: ['Matron Hen', 'CARRIER // Choir Usher'], piece: 'halo', moves: ['carrier', 'grunt', 'flak'], tint: [0xffe0a0, 0x2ee6ff] },
};

export const MINI_HK = { m1: 0.6, m3: 0.65, m4: 1.35, m6: 1.35, m7: 0.65, m8: 0.55, m9: 0.8, m10: 0.75 };

for (const [id, d] of Object.entries(MINIBOSSES)) {
  Object.assign(d, MINI_CALLS[id] || null);
  const b = ENEMY_DEFS[d.base];
  if (!b) continue;
  ENEMY_DEFS['mb_' + id] = { ...b, name: d.name, hp: Math.round(Math.min(MINI.maxHp, Math.max(MINI.minHp, b.hp * MINI.hp)) * (MINI_HK[id] || 1)), scrap: 0, cost: b.cost * 4, scale: (b.scale || 1) * MINI.scale, radius: b.radius * MINI.radius, elite: true, mini: id, base: d.base };
}

export function enemyPal(type, horror) {
  if (ENEMY_DEFS[type].pal) return { ...ENEMY_DEFS[type].pal[horror ? 1 : 0] };
  const elite = !!ENEMY_DEFS[type].elite;
  type = ENEMY_DEFS[type].base || type;
  if (elite) {
    const p = enemyPal(type, horror);
    p.B = horror ? 0xe9b22a : 0xffd84a;
    return p;
  }
  if (ENEMY_DEFS[type].holo) return { A: 0x2ee6ff, B: 0x9af4ff, M: 0x2aa8c8, L: 0x9af4ff, K: 0x1a8aa8, G: 0xffffff };
  if (horror) {
    const A = { drone: 0x727a88, grunt: 0x96705a, flak: 0x7e6a54, roller: 0x5e6874, sniper: 0x66727e, heavy: 0x80705e, mortar: 0x6e7a66, turret: 0x6c727e, elite: 0x525866, warden: 0x685244 }[type] || 0x727a88;
    return { A, B: type === 'elite' || type === 'warden' ? 0xf2bc30 : 0xb83c2c, M: 0x474c56, L: 0x949cab, K: 0x25282e, G: 0xff4a32 };
  }
  const A = { drone: 0xbfe3c0, grunt: 0xf6c9d4, flak: 0xf7e1a0, roller: 0xf2a08a, sniper: 0xc8d8f4, heavy: 0xe8b890, mortar: 0xc8e8c0, turret: 0xf4f0e6, elite: 0xfaf3e4, warden: 0xd8a070 }[type] || 0xf6c9d4;
  return { A, B: type === 'elite' ? 0x3f7fb5 : type === 'warden' ? 0x8a3a2a : 0xffffff, M: 0x9a8f98, L: 0xd8d2dc, K: 0x5a4a55, G: 0xff5a9a };
}

/** @type {any} */
export const VEHM = {
  crawler: {
    mission: 'm9', at: 105, minFrom: 34,
    name: ['The Banquet Roller', 'SIEGE CRAWLER // Road Warden'],
    hpMul: 1.47, dmgMul: 0.82, hamper: 'mend',
    phases: [0.75, 0.5, 0.25], cdCap: [4.2, 3.0, 2.4],
    escorts: [[['v_bike', 2]], [['v_bike', 2]], [['v_bike', 2]]],
    bounty: 360, orbs: ['mend', 'rapid'],
  },
  ambush: {
    mission: 'm4', missions: ['m4', 'm6'], at: 70, minLen: 46,
    speed: 3.0, gap: 2.6,
    cars: [['lead', 620], ['wagon', 460], ['guard', 560]],
    escorts: [['v_bike', 2]],
    each: 60, all: 150, orb: 'mend',
    guard: { every: [5, 7], range: 20, T: 0.95, r: 2.6, dmg: 14 },
    lead: { every: [7, 9], range: 15, T: 0.9, len: 14, wid: 2.8, dmg: 16 },
  },
  chase: {
    missions: ['m8', 'm3', 'm1', 'm6'], slow: 0.32,
    bikes: 3, gunshipAfter: 3.5, minRide: 6,
    endAt: 12,
    bounty: 170, orb: 'rapid',
    board: { first: 5, every: [7, 10], max: 2, type: 'grunt', roofY: 2.7, halfWid: 1.3 },
  },
  barge: {
    missions: ['m2', 'm7'], at: 64, minLen: 36,
    speed: 3.1, gap: 3.0,
    boats: [[['spice', 'ammo'], 380], [['crates', 'crates'], 340], [['catering', 'barrels'], 360]],
    each: 55, all: 135, orb: 'rapid',
  },
};
