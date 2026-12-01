// @ts-check
// New hostile kinds. Each one changes how the player has to move, announces its big action on the ground before it lands
// (telegraph.js, through the big-move budget in moves.js), fires little or nothing, and has a counter worth learning.
//   ten movers  : burrower, tether, mine-layer, jumper, shield-wall pair, hook, stalker, spotter, splitter, hazard-maker
//   three Chorus: conductor (keeps time for nearby sleepers), relink (un-stuns and brings small machines back), lullaby (slow field)
// Enemy (enemies.js) calls archInit / archTick / archDamage / archDeath; moves are registered with moves.js.
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { tele } from './telegraph.js';
import { registerMoves, mvKit as K } from './moves.js';
import { dressArch } from './archetype-models.js';
import { impact } from './drops.js';
import { control } from './control.js';
import { paintTick, jamTick, decoyTick } from './roles.js';
import { ink } from './marks.js';
import { epLobOpts, epSpawnSimmerOrb, epIgniteSnares, epFindPrismWall, epPrismWallValid, epConductorBeat, epConductorInterrupt } from './enemyproj.js';

const war = () => Theme.idx === 1;
const hyp = Math.hypot;
const O = { x: 0, z: 0 };
const P = (mA, mB, mG, wA, wB, wG) => [
  { A: mA, B: mB, M: 0x9a8f98, L: 0xe6e0ea, K: 0x5a4a55, G: mG },
  { A: wA, B: wB, M: 0x474c56, L: 0x9aa2b0, K: 0x24272d, G: wG },
];

// name: [market, war]. `arch` picks the behaviour and the bold piece; frames are mixes of existing parts.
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
  // two small machines that fight what you can read, not you (roles.js): a patch of the minimap, and marks that mean nothing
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

// For the balance pass: what each kind is for, where it could first appear, and its threat per second (the sim's unit: what a
// standing player takes from one of them). `spawn` is the id to hand to battle.spawnGroup.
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

// District kind (world.districts[i].floor) -> the local threat there, with a small twist. Pass a district or its kind.
const LOCAL = {
  garden: { id: 'a_burrow', count: 1, opts: { hpMul: 1.1 }, twist: 'tougher: it has been rooting in the beds', note: ['Something is digging in the beds', 'MOVEMENT UNDER THE BEDS'] },
  court: { id: 'a_split', count: 1, opts: { hpMul: 0.9 }, twist: 'lighter, so it divides sooner', note: ['The dumpling stall is open', 'FISSION UNITS IN THE COURT'] },
  plaza: { id: 'a_wall', count: 1, opts: {}, twist: 'open ground suits the pair', note: ['Two trays crossing the plaza', 'PHALANX IN THE PLAZA'] },
  kitchen: { id: 'a_hazard', count: 1, opts: { dmgMul: 1.15 }, twist: 'hotter spills', note: ['Somebody is making a mess', 'SABOTEUR IN THE GALLEY'] },
  dock: { id: 'a_hook', count: 1, opts: { hpMul: 1.1 }, twist: 'tougher', note: ['A lasso on the quay', 'GRAPNEL ON THE QUAY'] },
  yard: { id: 'a_miner', count: 1, opts: {}, twist: 'plenty of crates to hide charges among', note: ['Crumbs all over the yard', 'CHARGES IN THE YARD'] },
  bazaar: { id: 'a_stalk', count: 1, opts: { dmgMul: 0.9 }, twist: 'crowded: it strikes a little softer', note: ['Someone shy in the stalls', 'WRAITH IN THE STALLS'] },
  ice: { id: 'a_lull', count: 1, opts: { hpMul: 1.2 }, twist: 'tougher, and the cold carries the tune', note: ['A music box in the cold room', 'LULL FIELD IN COLD STORE'] },
};
export function localThreat(kind) {
  const k = kind && typeof kind === 'object' ? kind.floor : kind;
  return LOCAL[k] || LOCAL.plaza;
}

// ---------------------------------------------------------------------------------------------
const col = () => (war() ? 0xff4030 : 0xff8ab8);
const txt = (g, e, pair, cls = 'warn') => g.floatText(e.x, 4, e.z, pair[war() ? 1 : 0], cls);
// keep a distance band from the target, circling inside it
function keep(e, tgt, dist, lo, hi, k = 0.7) {
  const dx = tgt.x - e.x, dz = tgt.z - e.z, px = (-dz / dist) * e.strafe, pz = (dx / dist) * e.strafe;
  if ((!e.los && !e.def.fly) || dist > hi) { e._approach(tgt.x, tgt.z, O); e.amx = O.x; e.amz = O.z; }
  else if (dist < lo) { e.amx = (-dx / dist) * 0.8 + px * 0.5; e.amz = (-dz / dist) * 0.8 + pz * 0.5; }
  else { e.amx = px * k; e.amz = pz * k; }
}
const allies = (g, e, r, fn) => { for (const o of g.enemies) if (o !== e && o.alive && !o.isBoss && o.def.ai !== 'a_mine' && hyp(o.x - e.x, o.z - e.z) < r) fn(o); };
const push = (g, type, x, z, opts) => g.pending.push({ t: 0.05, type, x, z, entry: 'made', opts: { noDrop: true, plain: true, ...opts } });
const hide = (e, on) => { if (e.root) e.root.visible = !on; };
// Picks a spot on the ring of radius `r` around (tx, tz) near angle `a0` without snapping inward across R.BIG plazas.
function around(W, tx, tz, a0, r, clearRay = false) {
  for (const k of [0, 0.48, -0.48, 0.96, -0.96, 1.5, -1.5, 2.2]) {
    const sx = Math.sin(a0 + k), sz = Math.cos(a0 + k), x = tx + sx * r, z = tz + sz * r;
    if (!W.inside(x, z)) continue;
    if (clearRay && W.rayHit(tx, tz, sx, sz, r + 0.6) < r + 0.4) continue;
    return { x, z };
  }
  return { x: tx + Math.sin(a0) * r, z: tz + Math.cos(a0) * r };
}

// ---- leash and pull: things done to the player over several frames ----
function endLeash(g, cut) {
  const L = g._leash; if (!L) return; g._leash = null;
  if (L.e.alive) { L.e.leashCd = 5; L.e.exposeT = Math.max(L.e.exposeT || 0, 1.2); }
  if (cut && g.player.alive) g.floatText(g.player.x, 3.6, g.player.z, ['Free!', 'TETHER CUT'][war() ? 1 : 0], war() ? 'grim' : 'cozy');
}
function tick(g, dt) {
  const pl = g.player; if (!pl) return;
  const L = g._leash;
  if (L) {
    const e = L.e; L.t += dt;
    const dx = e.x - pl.x, dz = e.z - pl.z, d = hyp(dx, dz) || 1;
    L.dark = g.world.los(e.x, e.z, pl.x, pl.z) ? 0 : L.dark + dt;
    if (pl.dashT > 0 && !L.inDash && L.t > 0.2) { L.inDash = true; L.dashes = (L.dashes || 0) + 1; if (L.dashes === 1) g.floatText(pl.x, 3.6, pl.z, ['Almost free!', 'TETHER STRAINED'][war() ? 1 : 0], 'warn'); }
    else if (!(pl.dashT > 0)) L.inDash = false;
    if (!e.alive || !pl.alive || e.stunT > 0 || L.t > 5.5 || L.dark > 0.45 || (L.dashes || 0) >= 2 || e.hp < L.hp0 - e.maxHp * 0.2 || g.state !== 'play') endLeash(g, true);
    else {
      const len = 6.0; // the line goes taut here: past it you are hauled back, harder the further you strain
      if (d > len) { const k = Math.min(1, (d - len) / 2.2), out = -(pl.vx * dx + pl.vz * dz) / d; if (out > 0) { pl.vx += (dx / d) * out * k; pl.vz += (dz / d) * out * k; } pl.vx += (dx / d) * 55 * k * dt; pl.vz += (dz / d) * 55 * k * dt; }
      if ((L.bt = (L.bt || 0) - dt) <= 0) { L.bt = 0.05; g.fx.beam(e.x, 2, e.z, pl.x, 1.5, pl.z, war() ? 0xff4ad8 : 0xff8ad0, 0.12, 0.07, 2.2); }
    }
  }
  const H = g._hookPull;
  if (H) {
    H.t -= dt; const e = H.e, dx = e.x - pl.x, dz = e.z - pl.z, d = hyp(dx, dz) || 1;
    const stop = e.radius + 3.2;
    if (H.t <= 0 || !e.alive || !pl.alive || pl.dashT > 0 || d < stop) { g._hookPull = null; if (d < stop + 1 && !(pl.dashT > 0)) { pl.vx = 0; pl.vz = 0; } } // set down in front of it, not carried through it
    else { const v = Math.min(H.v, (d - stop) * 12 + 5); pl.vx = (dx / d) * v; pl.vz = (dz / d) * v; g.fx.beam(e.x, 2.4, e.z, pl.x, 1.5, pl.z, war() ? 0xff6a2a : 0xffb04a, 0.09, 0.05, 2); }
  }
  const F = g._fallen; if (F) for (let i = F.length - 1; i >= 0; i--) if ((F[i].t -= dt) <= 0) F.splice(i, 1);
}

// ---------------------------------------------------------------------------------------------
// Moves. Same contract as moves.js: can / start / run -> true when finished; `cd` the pause, `expose` the punish window.
const MOVES = {
  // Borer: goes under, a crack runs to where you are, it stops, widens, and the borer comes up through it.
  a_burrow: {
    cd: [8, 11], expose: 1.5, can: (e, t, d) => d > 5 && d < 28 && !e.goal,
    start(e, g, t, M) { M.x = e.x; M.z = e.z; M.ph = 0; M.dt = 0; e.untargetable = true; e._under = true; g.fx.dust(e.x, e.z, 12, 0.6, 3); K.say(g, e, 'Digging!', 'BURROWING'); M.h = tele(g).circle(e.x, e.z, 1.2, 9, 'rush', e); M.h.full = true; g.audio.play('dash', { vol: 0.5, pitch: 0.6 }); },
    run(e, g, dt, t, M) {
      e.vx = e.vz = 0; e.y = -9; hide(e, true);
      if (M.ph === 0) {
        const dx = t.x - M.x, dz = t.z - M.z, d = hyp(dx, dz) || 1, sp = Math.min(d, 12.5 * dt);
        M.x += (dx / d) * sp; M.z += (dz / d) * sp; e.x = M.x; e.z = M.z; M.h.x = M.x; M.h.z = M.z;
        if ((M.dt -= dt) <= 0) { M.dt = 0.07; g.fx.dust(M.x, M.z, 2, 0.5, 0.8); g.fx.decal(M.x, M.z, 0.5, war() ? 0x0c0a0a : 0x8a6a4a); }
        if (d < 1.0 || M.t > 2.6) { M.ph = 1; M.t1 = M.t; M.h.cancel(); M.h = tele(g).circle(M.x, M.z, 3.7, 0.85, 'blast', e); g.audio.play('charge', { dur: 0.8, vol: 0.35 }); }
        return false;
      }
      e.x = M.x; e.z = M.z; if ((M.dt -= dt) <= 0) { M.dt = 0.1; g.fx.dust(M.x + rand(-2, 2), M.z + rand(-2, 2), 2, 0.5, 1); }
      if (M.t - M.t1 < 0.85) return false;
      K.land(g, { shape: 'c', x: M.x, z: M.z, r: 3.7, dmg: 30, push: 9, src: e, wreck: 160, shake: 0.3, sound: 'land' });
      hide(e, false); e.untargetable = false; e._under = false; e.y = 0; g.fx.dust(M.x, M.z, 14, 0.7, 4);
      return true;
    },
  },
  // Leash: elites track onto you; non-elites throw a cutoff line across your escape flank.
  a_tether: {
    cd: [7, 9.5], expose: 0.6, can: (e, t, d, g) => e.los && d > 4.5 && d < 17 && t.isPlayer && !g._leash && !(e.leashCd > 0),
    start(e, g, t, M) {
      if (e.def.elite) M.a = Math.atan2(t.x + (t.vx || 0) * 0.32 - e.x, t.z + (t.vz || 0) * 0.32 - e.z);
      else {
        e._ccSide = -(e._ccSide || e.strafe || 1);
        const sp = hyp(t.vx || 0, t.vz || 0), ba = K.aimAt(e, t);
        const tx = sp > 1.2 ? t.x + ((t.vx || 0) / sp) * 3.6 : t.x + Math.cos(ba) * e._ccSide * 3.0;
        const tz = sp > 1.2 ? t.z + ((t.vz || 0) / sp) * 3.6 : t.z - Math.sin(ba) * e._ccSide * 3.0;
        M.a = Math.atan2(tx - e.x, tz - e.z);
      }
      M.h = tele(g).lane(e.x, e.z, M.a, 17.5, 2.3, 0.8, 'wall', e); g.audio.play('charge', { dur: 0.7, vol: 0.3 });
    },
    run(e, g, dt, t, M) {
      K.hold(e, dt);
      if (e.def.elite && M.t < 0.55) { const la = Math.atan2(t.x + (t.vx || 0) * 0.32 - e.x, t.z + (t.vz || 0) * 0.32 - e.z); M.a += clamp(angDiff(M.a, la), -2.8 * dt, 2.8 * dt); M.h.a = M.a; }
      K.face(e, M.a); M.h.x = e.x; M.h.z = e.z;
      if (M.t < 0.8) { K.wind(e); return false; }
      const sx = Math.sin(M.a), sz = Math.cos(M.a);
      g.fx.beam(e.x, 2, e.z, e.x + sx * 17.5, 1.5, e.z + sz * 17.5, war() ? 0xff4ad8 : 0xff8ad0, 0.2, 0.2, 2.4); g.audio.play('dash', { vol: 0.4, pitch: 1.5 });
      const pl = g.player;
      if (pl.alive && !(pl.dashT > 0) && K.inLane(e.x, e.z, M.a, 17.5, 2.3)(pl) && g.world.los(e.x, e.z, pl.x, pl.z)) {
        g._leash = { e, t: 0, dark: 0, hp0: e.hp, dashes: 0 }; pl.slowT = Math.max(pl.slowT || 0, 1.2); g.floatText(pl.x, 3.6, pl.z, ['Leashed!', 'TETHERED'][war() ? 1 : 0], 'warn'); g.fx.shake(0.15);
      }
      return true;
    },
  },
  // Sapper: elites plant a close charge plus flanks; non-elites cordon three escape angles around you.
  a_miner: {
    cd: [7, 9.5], expose: 1.0, can: (e, t, d) => d < 22 && d > 4 && t.isPlayer,
    start(e, g, t, M) { M.h = tele(g).circle(e.x, e.z, 1.6, 0.7, 'rush', e); g.audio.play('charge', { dur: 0.6, vol: 0.25 }); },
    run(e, g, dt, t, M) {
      K.hold(e, dt); K.face(e, K.aimAt(e, t));
      if (M.t < 0.7) { K.wind(e); return false; }
      const sp = hyp(t.vx || 0, t.vz || 0);
      if (e.def.elite) {
        const a0 = sp > 1 ? Math.atan2(t.vx, t.vz) : rand(6.28), lx = t.x + (t.vx || 0) * 0.5, lz = t.z + (t.vz || 0) * 0.5;
        for (let i = 0; i < 3; i++) { const a = a0 + (i === 1 ? 0.68 : i === 2 ? -0.68 : 0), d = i ? 5.2 : 1.5, p = g.world.freePoint(lx + Math.sin(a) * d, lz + Math.cos(a) * d, 0, 1.2); push(g, 'a_mine', p.x, p.z, { dmgMul: e.dmgMul / (1 + g.tier * 0.06) }); g.fx.beam(e.x, 2.2, e.z, p.x, 0.4, p.z, war() ? 0xffd020 : 0xffd84a, 0.07, 0.25, 2); }
      } else {
        e._ccSide = -(e._ccSide || e.strafe || 1);
        const a0 = (sp > 1 ? Math.atan2(t.vx, t.vz) : Math.atan2(t.x - e.x, t.z - e.z)) + e._ccSide * 0.35;
        for (let i = 0; i < 3; i++) {
          const a = a0 + (i - 1) * 1.25, d = 4.7 + (i === 1 ? 0.4 : 0), p = around(g.world, t.x, t.z, a, d, true);
          push(g, 'a_mine', p.x, p.z, { dmgMul: e.dmgMul / (1 + g.tier * 0.06) });
          g.fx.beam(e.x, 2.2, e.z, p.x, 0.4, p.z, war() ? 0xffd020 : 0xffd84a, 0.07, 0.25, 2);
        }
      }
      g.audio.play('mortar', { vol: 0.5 }); K.say(g, e, 'Mind the crumbs!', 'CHARGES SET');
      return true;
    },
  },
  // Vault: crouches, leads your path with a marked landing circle, and comes down on it from over whatever is in the way.
  a_jump: {
    cd: [5, 7.5], expose: 1.15, can: (e, t, d) => d > 5 && d < 26,
    start(e, g, t, M) { const p = g.world.freePoint(t.x + (t.vx || 0) * 0.55, t.z + (t.vz || 0) * 0.55, 0, 1.6); M.lx = p.x; M.lz = p.z; M.x0 = e.x; M.z0 = e.z; M.h = tele(g).circle(M.lx, M.lz, 4.0, 1.3, 'blast', e); g.audio.play('charge', { dur: 0.75, vol: 0.35 }); },
    run(e, g, dt, t, M) {
      K.face(e, Math.atan2(M.lx - e.x, M.lz - e.z));
      if (M.t < 0.78) { K.hold(e, dt); K.wind(e, 1.3); M.x0 = e.x; M.z0 = e.z; return false; }
      const k = Math.min(1, (M.t - 0.78) / 0.52); e.vx = e.vz = 0;
      if (!M.up) { M.up = true; g.fx.dust(e.x, e.z, 8, 0.5, 2.5); g.audio.play('dash', { vol: 0.5 }); }
      e.x = M.x0 + (M.lx - M.x0) * k; e.z = M.z0 + (M.lz - M.z0) * k; e.y = Math.sin(k * Math.PI) * 7;
      if (k < 1) return false;
      e.y = 0; if (e.mech && e.mech.walker) e.mech.walker.reset(e.mech.root);
      K.land(g, { shape: 'c', x: M.lx, z: M.lz, r: 4.0, dmg: 32, push: 12, src: e, wreck: 140, shake: 0.3, sound: 'land' });
      impact(g, M.lx, M.lz, (e.radius || 1) * 1.3, { noShake: true, quiet: true }); // the shared landing: ring, dust and scorch (drops.js)
      return true;
    },
  },
  // Phalanx: the pair mark the ground in front of the wall they make, then drive down it together.
  a_wall: {
    cd: [8, 11], expose: 1.4, can: (e, t, d) => e.lead && e.los && d < 13 && d > 3,
    start(e, g, t, M) {
      const p = e.pair && e.pair.alive ? e.pair : null; M.p = p; M.a = K.aimAt(e, t);
      M.mx = p ? (e.x + p.x) / 2 : e.x; M.mz = p ? (e.z + p.z) / 2 : e.z; M.w = p ? Math.min(9, hyp(e.x - p.x, e.z - p.z)) + 2.8 : 3.2;
      M.h = tele(g).lane(M.mx, M.mz, M.a, 11.5, M.w, 0.85, 'wall', e); g.audio.play('charge', { dur: 0.8, vol: 0.35 });
      if (p && !p.mv && !(p.stunT > 0)) K.begin(p, g, t, 'a_wallp', { a: M.a });
    },
    run(e, g, dt, t, M) {
      K.face(e, M.a);
      if (M.t < 0.85) { K.hold(e, dt); K.wind(e); return false; }
      if (!M.hit) { M.hit = true; K.land(g, { shape: 'l', x: M.mx, z: M.mz, a: M.a, len: 11.5, wid: M.w, dmg: 28, push: 14, src: e, wreck: 120, shake: 0.25, sound: 'flak' }); }
      return drive(e, g, dt, M);
    },
  },
  a_wallp: { cd: [8, 11], expose: 1.4, can: () => false, start() {}, run(e, g, dt, t, M) { K.face(e, M.a); if (M.t < 0.85) { K.hold(e, dt); K.wind(e); return false; } return drive(e, g, dt, M); } },
  // Grapnel: elites track onto you; non-elites cast a cutoff hook lane across your flank or ahead of your path.
  a_hook: {
    cd: [8, 11], expose: 1.3, can: (e, t, d) => e.los && d > 6 && d < 18 && t.isPlayer,
    start(e, g, t, M) {
      if (e.def.elite) M.a = K.aimAt(e, t);
      else {
        e._ccSide = -(e._ccSide || e.strafe || 1);
        const sp = hyp(t.vx || 0, t.vz || 0), ba = K.aimAt(e, t);
        const tx = sp > 1.2 ? t.x + ((t.vx || 0) / sp) * 3.5 : t.x + Math.cos(ba) * e._ccSide * 2.9;
        const tz = sp > 1.2 ? t.z + ((t.vz || 0) / sp) * 3.5 : t.z - Math.sin(ba) * e._ccSide * 2.9;
        M.a = Math.atan2(tx - e.x, tz - e.z);
      }
      M.ph = 0; M.h = tele(g).lane(e.x, e.z, M.a, 19, 2.2, 0.85, 'rush', e); g.audio.play('charge', { dur: 0.8, vol: 0.3 });
    },
    run(e, g, dt, t, M) {
      K.hold(e, dt);
      if (M.ph === 0) {
        if (e.def.elite && M.t < 0.55) { M.a += clamp(angDiff(M.a, K.aimAt(e, t)), -2.2 * dt, 2.2 * dt); M.h.a = M.a; }
        K.face(e, M.a); M.h.x = e.x; M.h.z = e.z;
        if (M.t < 0.85) { K.wind(e); return false; }
        const sx = Math.sin(M.a), sz = Math.cos(M.a), pl = g.player;
        g.fx.beam(e.x, 2.4, e.z, e.x + sx * 19, 1.5, e.z + sz * 19, war() ? 0xff6a2a : 0xffb04a, 0.18, 0.2, 2.4); g.audio.play('dash', { vol: 0.5, pitch: 0.8 });
        if (pl.alive && !(pl.dashT > 0) && K.inLane(e.x, e.z, M.a, 19, 2.2)(pl) && g.world.los(e.x, e.z, pl.x, pl.z)) {
          const d = hyp(pl.x - e.x, pl.z - e.z); g._hookPull = { e, t: 0.4, v: clamp((d - 3.5) / 0.3, 8, 38) };
          g.damage(pl, 10 * e.dmgMul, { x: pl.x, z: pl.z, y: 1.5, dx: -sx, dz: -sz, kind: 'ram' }); g.floatText(pl.x, 3.6, pl.z, ['Got you!', 'HOOKED'][war() ? 1 : 0], 'warn');
          M.ph = 1; M.t1 = M.t; M.h = tele(g).cone(e.x, e.z, M.a, 6, 0.75, 0.8, 'sweep', e); return false;
        }
        return true;
      }
      K.face(e, M.a); if (M.t - M.t1 < 0.8) { K.wind(e); return false; }
      K.land(g, { shape: 'k', x: e.x, z: e.z, a: M.a, r: 6, half: 0.75, dmg: 26, push: 10, src: e, wreck: 100, shake: 0.2, sound: 'flak' });
      return true;
    },
  },
  // Wraith: shows itself as it winds up a sweep at your back.
  a_stalk: {
    cd: [5, 7], expose: 1.6, can: (e, t, d) => d < 5.5,
    start(e, g, t, M) { e.revealT = 4.2; hide(e, false); M.a = K.aimAt(e, t); M.h = tele(g).cone(e.x, e.z, M.a, 6, 0.85, 0.75, 'sweep', e); g.fx.ring(e.x, e.z, 0.4, 2.2, 0.3, war() ? 0x4affe0 : 0xc9a8ff, 2); g.audio.play('charge', { dur: 0.7, vol: 0.35, pitch: 1.4 }); K.say(g, e, 'Boo!', 'CONTACT REAR'); },
    run(e, g, dt, t, M) {
      K.hold(e, dt); K.face(e, M.a); e.revealT = Math.max(e.revealT, 3);
      if (M.t < 0.75) { K.wind(e); return false; }
      K.land(g, { shape: 'k', x: e.x, z: e.z, a: M.a, r: 6, half: 0.85, dmg: 32, push: 8, src: e, shake: 0.2, sound: 'flak' });
      return true;
    },
  },
  // Spotter: paints you. The mark follows, then stops, then the strike comes down. Stop the spotter and nothing comes.
  a_spot: {
    cd: [8, 11], expose: 0.8, can: (e, t, d) => e.los && d < 28 && t.isPlayer,
    start(e, g, t, M) { M.x = t.x; M.z = t.z; M.h = tele(g).circle(M.x, M.z, 4.4, 2.0, 'blast', e); g.audio.play('beep', { pitch: 2, vol: 0.3 }); K.say(g, e, 'Ding ding!', 'TARGET MARKED'); M.bt = 0; },
    run(e, g, dt, t, M) {
      e._move(dt, 0, 0); K.face(e, Math.atan2(M.x - e.x, M.z - e.z));
      if (M.t < 1.1) { const dx = t.x - M.x, dz = t.z - M.z, d = hyp(dx, dz) || 1, sp = Math.min(d, 9 * dt); M.x += (dx / d) * sp; M.z += (dz / d) * sp; M.h.x = M.x; M.h.z = M.z; }
      if ((M.bt -= dt) <= 0) { M.bt = 0.06; g.fx.beam(e.x, 2.3, e.z, M.x, 0.3, M.z, war() ? 0xffe040 : 0xffd84a, 0.05, 0.08, 2); if (M.t > 1.1) e.tellT = Math.max(e.tellT, 0.1); }
      if (M.t < 2.0) return false;
      g.fx.beam(M.x, 30, M.z, M.x, 0, M.z, war() ? 0xff4030 : 0xffd84a, 0.6, 0.25, 2.6);
      K.land(g, { shape: 'c', x: M.x, z: M.z, r: 4.4, dmg: 42, boom: true, src: e, wreck: 300, shake: 0.35 });
      return true;
    },
  },
  // Fission: a slam around itself.
  a_split: {
    cd: [5, 7], expose: 1.0, can: (e, t, d) => d < (e.def.small ? 3.6 : 4.6),
    start(e, g, t, M) { M.r = e.def.small ? 2.6 : 3.6; M.h = tele(g).circle(e.x, e.z, M.r, 0.75, 'blast', e); g.audio.play('charge', { dur: 0.7, vol: 0.3 }); },
    run(e, g, dt, t, M) {
      K.hold(e, dt); M.h.x = e.x; M.h.z = e.z;
      if (M.t < 0.75) { K.wind(e, 1.2); return false; }
      K.land(g, { shape: 'c', x: e.x, z: e.z, r: M.r, dmg: e.def.small ? 14 : 24, push: 9, src: e, wreck: 100, shake: 0.2, sound: 'land' });
      return true;
    },
  },
  // Saboteur: rigs nearby breakable cover, or lays a snare patch around your flanks (elites drop it on your track).
  a_hazard: {
    cd: [6.5, 9], expose: 1.0, can: (e, t, d) => d < 24 && t.isPlayer,
    start(e, g, t, M) {
      const el = !!e.def.elite;
      let best = null, bd = el ? 7.5 : 8.5; const obs = g.world.obstacles || [];
      for (const o of obs) { if (!o.alive || o.hp === undefined || o.gate || o.sturdy) continue; const d = hyp(o.x - t.x, o.z - t.z); if ((el || d > 2.6) && d < bd && hyp(o.x - e.x, o.z - e.z) < 26) { bd = d; best = o; } }
      if (best) { M.x = best.x; M.z = best.z; }
      else if (el) { M.x = t.x + (t.vx || 0) * 0.55; M.z = t.z + (t.vz || 0) * 0.55; }
      else {
        e._ccSide = -(e._ccSide || e.strafe || 1);
        const sp = hyp(t.vx || 0, t.vz || 0), a = (sp > 1.2 ? Math.atan2(t.vx, t.vz) : Math.atan2(t.x - e.x, t.z - e.z)) + e._ccSide * 1.15;
        const p0 = around(g.world, t.x, t.z, a, 4.9, true);
        M.x = p0.x; M.z = p0.z;
      }
      M.prop = !!best; M.r = best ? 4.4 : el ? 3.8 : 3.6;
      M.h = tele(g).circle(M.x, M.z, M.r, 1.0, 'blast', e); g.audio.play('charge', { dur: 0.9, vol: 0.3 }); K.say(g, e, best ? 'Oops!' : 'Slippery!', best ? 'RIGGING COVER' : 'DENYING GROUND');
    },
    run(e, g, dt, t, M) {
      K.hold(e, dt); K.face(e, Math.atan2(M.x - e.x, M.z - e.z));
      if (M.t < 1.0) { K.wind(e); return false; }
      g.fx.beam(e.x, 2.4, e.z, M.x, 0.6, M.z, war() ? 0xff7a2a : 0xffb04a, 0.14, 0.2, 2.2);
      K.land(g, { shape: 'c', x: M.x, z: M.z, r: M.r, dmg: 22, src: e, wreck: 900, shake: 0.2, sound: 'flak', zone: { t: 5.5, type: M.prop ? 'burn' : 'snare', dmg: 6 * e.dmgMul, scaled: true }, zr: M.r * 0.8 });
      return true;
    },
  },
  // Berserker: sprints in down a short lunge lane for a wide cleave, then brings its mallet down on a tracked slam circle.
  a_brawl: {
    cd: [4.8, 7], expose: 1.25, can: (e, t, d) => e.los && d < 14,
    start(e, g, t, M) {
      M.ph = 0; M.a = Math.atan2(t.x + (t.vx || 0) * 0.32 - e.x, t.z + (t.vz || 0) * 0.32 - e.z);
      M.len = Math.min(10.5, Math.max(4.5, hyp(t.x - e.x, t.z - e.z) + 1.2));
      M.h = tele(g).lane(e.x, e.z, M.a, M.len, 3.2, 0.8, 'rush', e);
      g.audio.play('charge', { dur: 0.75, vol: 0.4, pitch: 0.85 }); K.say(g, e, 'Chop chop!', 'CLEAVING');
    },
    run(e, g, dt, t, M) {
      if (M.ph === 0) {
        K.face(e, M.a);
        if (M.t < 0.8) {
          K.hold(e, dt); K.wind(e, 1.3);
          if (M.t < 0.45) { const la = Math.atan2(t.x + (t.vx || 0) * 0.3 - e.x, t.z + (t.vz || 0) * 0.3 - e.z); M.a += clamp(angDiff(M.a, la), -2.6 * dt, 2.6 * dt); M.h.a = M.a; }
          M.h.x = e.x; M.h.z = e.z; return false;
        }
        if (!M.lunge) { M.lunge = true; g.audio.play('dash', { vol: 0.6, pitch: 0.9 }); if (e.mech) e.mech.swing(1); }
        const sx = Math.sin(M.a), sz = Math.cos(M.a);
        e.vx = sx * 28; e.vz = sz * 28; e.x += sx * 28 * dt; e.z += sz * 28 * dt; g.world.collide(e);
        M.go = (M.go || 0) + 28 * dt;
        if (M.go < M.len) return false;
        e.vx = e.vz = 0;
        K.land(g, { shape: 'k', x: e.x, z: e.z, a: M.a, r: 5.0, half: 1.05, dmg: 32, push: 10, src: e, wreck: 140, shake: 0.22, sound: 'flak' });
        M.ph = 1; M.t1 = M.t; M.a = Math.atan2(t.x + (t.vx || 0) * 0.25 - e.x, t.z + (t.vz || 0) * 0.25 - e.z);
        M.sx = e.x + Math.sin(M.a) * 3.0; M.sz = e.z + Math.cos(M.a) * 3.0;
        M.h = tele(g).circle(M.sx, M.sz, 4.0, 0.72, 'blast', e);
        g.audio.play('charge', { dur: 0.65, vol: 0.38, pitch: 0.7 });
        return false;
      }
      K.hold(e, dt); K.face(e, M.a);
      if (M.t - M.t1 < 0.72) { K.wind(e, 1.45); return false; }
      if (e.mech) { e.mech.swing(-1); e.mech.kick(1, 1.3); }
      K.land(g, { shape: 'c', x: M.sx, z: M.sz, r: 4.0, dmg: 42, push: 16, src: e, wreck: 260, shake: 0.34, sound: 'land' });
      return true;
    },
  },
  // Snare frame: non-elites cordon three escape lanes around you; elites include a tight path-blocker ahead of you.
  a_trapper: {
    cd: [6.5, 9], expose: 0.95, can: (e, t, d) => d < 23 && d > 3.5 && t.isPlayer,
    start(e, g, t, M) { M.h = tele(g).circle(e.x, e.z, 1.7, 0.7, 'wall', e); g.audio.play('charge', { dur: 0.6, vol: 0.3, pitch: 1.3 }); },
    run(e, g, dt, t, M) {
      K.hold(e, dt); K.face(e, K.aimAt(e, t)); M.h.x = e.x; M.h.z = e.z;
      if (M.t < 0.7) { K.wind(e); return false; }
      let live = 0; for (const o of g.enemies) if (o.alive && o.def.arch === 'snare') live++;
      const el = !!e.def.elite, room = Math.max(1, Math.min(el ? 4 : 3, 7 - live));
      const sp = hyp(t.vx || 0, t.vz || 0);
      if (el) {
        const a0 = sp > 0.8 ? Math.atan2(t.vx, t.vz) : Math.atan2(e.x - t.x, e.z - t.z);
        const cx = t.x + (t.vx || 0) * 1.1, cz = t.z + (t.vz || 0) * 1.1;
        for (let i = 0; i < room; i++) {
          const a = a0 + (i === 0 ? 0 : i === 1 ? 0.62 : i === 2 ? -0.62 : 1.15), r = i === 0 ? 2.6 : 4.8;
          const p = g.world.freePoint(cx + Math.sin(a) * r, cz + Math.cos(a) * r, 0, 1.4);
          push(g, 'a_snare', p.x, p.z, { dmgMul: e.dmgMul / (1 + g.tier * 0.06) });
          g.fx.beam(e.x, 2.2, e.z, p.x, 0.4, p.z, war() ? 0xe050ff : 0xf09020, 0.08, 0.25, 2.1);
          g.fx.ring(p.x, p.z, 0.3, 2.2, 0.35, war() ? 0xe050ff : 0xf09020, 1.8, 0.1);
        }
      } else {
        e._ccSide = -(e._ccSide || e.strafe || 1);
        const a0 = (sp > 0.8 ? Math.atan2(t.vx, t.vz) : Math.atan2(t.x - e.x, t.z - e.z)) + e._ccSide * 0.35;
        for (let i = 0; i < room; i++) {
          const a = a0 + (i - 1) * 1.22, r = 4.75 + (i === 1 ? 0.35 : 0);
          const p = around(g.world, t.x, t.z, a, r, true);
          push(g, 'a_snare', p.x, p.z, { dmgMul: e.dmgMul / (1 + g.tier * 0.06) });
          g.fx.beam(e.x, 2.2, e.z, p.x, 0.4, p.z, war() ? 0xe050ff : 0xf09020, 0.08, 0.25, 2.1);
          g.fx.ring(p.x, p.z, 0.3, 2.2, 0.35, war() ? 0xe050ff : 0xf09020, 1.8, 0.1);
        }
      }
      g.audio.play('mortar', { vol: 0.5, pitch: 1.35 }); K.say(g, e, 'Sticky treats!', 'SNARES DEPLOYED');
      return true;
    },
  },
  // Prism frame: projects two angled telegraph beams on both sides of you, then scissors them inward across the middle.
  a_laser: {
    cd: [6.5, 9], expose: 1.15, can: (e, t, d) => e.los && d > 5.5 && d < 27,
    start(e, g, t, M) {
      if (e._lz && e._lz.h) { e._lz.h.cancel(); e._lz = null; }
      M.c = Math.atan2(t.x + (t.vx || 0) * 0.25 - e.x, t.z + (t.vz || 0) * 0.25 - e.z);
      M.span = e.def.elite ? 0.78 : 0.62;
      M.h = tele(g).lane(e.x, e.z, M.c - M.span, 28, 1.55, 0.9, 'sweep', e);
      M.h2 = tele(g).lane(e.x, e.z, M.c + M.span, 28, 1.55, 0.9, 'sweep', e);
      g.audio.playAt('charge', e.x, e.z, { dur: 0.85, vol: 0.42, pitch: 1.25 }); K.say(g, e, 'Mind the glaze!', 'PRISM SWEEP');
    },
    run(e, g, dt, t, M) {
      K.hold(e, dt);
      if (M.t < 0.9) {
        K.wind(e, 1.15);
        if (M.t < 0.5) M.c += clamp(angDiff(M.c, K.aimAt(e, t)), -1.8 * dt, 1.8 * dt);
        K.face(e, M.c);
        for (const [h, s] of [[M.h, -1], [M.h2, 1]]) if (h) { const a = M.c + s * M.span; h.x = e.x; h.z = e.z; h.a = a; h.len = beamStop(g, e, Math.sin(a), Math.cos(a), 28); }
        return false;
      }
      if (!M.live) {
        M.live = true; if (M.h2) M.h2.cancel(); M.h2 = null;
        M.l1 = tele(g).lane(e.x, e.z, M.c - M.span, 28, 1.35, 1.15, 'sweep', e); M.l1.full = true;
        M.l2 = tele(g).lane(e.x, e.z, M.c + M.span, 28, 1.35, 1.15, 'sweep', e); M.l2.full = true;
        g.audio.playAt('rail', e.x, e.z, { vol: 0.55, pitch: 1.35 });
      }
      const dur = 1.15, u = Math.min(1, (M.t - 0.9) / dur), end = e.def.elite ? -0.38 : -0.16;
      const cur = M.span + (end - M.span) * u, bc = war() ? 0x4af4ff : 0xff8ad8;
      K.face(e, M.c); M.tk = (M.tk || 0) - dt;
      const fireTick = M.tk <= 0; if (fireTick) M.tk = 0.1;
      for (const [h, s] of [[M.l1, -1], [M.l2, 1]]) {
        const a = M.c + s * cur, sx = Math.sin(a), sz = Math.cos(a), len = beamStop(g, e, sx, sz, 28);
        if (h) { h.x = e.x; h.z = e.z; h.a = a; h.len = len; }
        g.fx.beam(e.x + sz * s * 0.45, 1.75, e.z - sx * s * 0.45, e.x + sx * len, 1.2, e.z + sz * len, 0xffffff, 0.14, 0.06, 3);
        g.fx.beam(e.x + sz * s * 0.45, 1.75, e.z - sx * s * 0.45, e.x + sx * len, 1.2, e.z + sz * len, bc, 0.3, 0.07, 2.4);
        if (fireTick) {
          K.strike(g, e, 10.5, K.inLane(e.x, e.z, a, len, 1.3), 0, sx, sz);
          epIgniteSnares(g, e.x, e.z, e.x + sx * len, e.z + sz * len, 0.9);
          g.fx.sparks(e.x + sx * len, 1.0, e.z + sz * len, 2, bc, 5);
        }
      }
      if (u >= 1) {
        if (M.l1) M.l1.cancel(); if (M.l2) M.l2.cancel();
        if (e.def.elite && g.zones) { const d = Math.min(18, hyp(t.x - e.x, t.z - e.z)); g.zones.add({ x: e.x + Math.sin(M.c) * d, z: e.z + Math.cos(M.c) * d, r: 2.8, t: 3.5, type: 'burn', dmg: 6 * e.dmgMul, team: 1 }); }
        return true;
      }
      return false;
    },
  },
  // Saturation lobber: rings your position with telegraphed mortar circles (one gap out); elites also drop a delayed centre shell.
  a_lobber: {
    cd: [7, 9.5], expose: 1.15, can: (e, t, d) => d > 6.5 && d < 28 && !!gLob(e),
    start(e, g, t, M) { M.h = tele(g).circle(e.x, e.z, 1.8, 0.72, 'blast', e); g.audio.playAt('charge', e.x, e.z, { dur: 0.68, vol: 0.35, pitch: 0.9 }); K.say(g, e, 'Fresh custard!', 'RING BARRAGE'); },
    run(e, g, dt, t, M) {
      K.hold(e, dt); K.face(e, K.aimAt(e, t)); M.h.x = e.x; M.h.z = e.z;
      if (M.t < 0.72) { K.wind(e, 1.2); return false; }
      const el = !!e.def.elite, cx = el ? t.x + (t.vx || 0) * 0.55 : t.x, cz = el ? t.z + (t.vz || 0) * 0.55 : t.z, n = el ? 7 : 6, gap = (Math.random() * n) | 0, r0 = el ? 4.6 : 4.8;
      for (let i = 0; i < n; i++) {
        if (i === gap) continue;
        const a = (i / n) * Math.PI * 2, p = around(g.world, cx, cz, a, r0, false);
        lobTele(g, e, p.x, p.z, 0.95 + i * 0.05, 2.6, 25, i % 2 === 0 ? 'slow' : null);
      }
      if (el) {
        lobTele(g, e, cx, cz, 1.28, 3.1, 30, 'burn');
      }
      g.audio.playAt('mortar', e.x, e.z, { vol: 0.6, pitch: 1.05 }); if (e.mech) e.mech.backFire(1.1);
      return true;
    },
  },
  // Conductor: a wide sweep on the downbeat.
  a_conduct: {
    cd: [8, 11], expose: 1.1, can: (e, t, d) => e.los && d < 10.5,
    start(e, g, t, M) { M.a = K.aimAt(e, t); M.h = tele(g).cone(e.x, e.z, M.a, 11, 0.6, 0.9, 'sweep', e); g.audio.play('charge', { dur: 0.8, vol: 0.3, pitch: 1.2 }); },
    run(e, g, dt, t, M) {
      K.hold(e, dt); K.face(e, M.a); M.h.x = e.x; M.h.z = e.z;
      if (M.t < 0.9) { K.wind(e); return false; }
      K.land(g, { shape: 'k', x: e.x, z: e.z, a: M.a, r: 11, half: 0.6, dmg: 24, push: 8, src: e, shake: 0.2, sound: 'flak' });
      return true;
    },
  },
  // Relink: shoves you off when you close in on it.
  a_relink: {
    cd: [7, 9], expose: 1.0, can: (e, t, d) => d < 5 && !e.chan,
    start(e, g, t, M) { M.h = tele(g).circle(e.x, e.z, 4.4, 0.8, 'wall', e); g.audio.play('charge', { dur: 0.7, vol: 0.3 }); },
    run(e, g, dt, t, M) {
      K.hold(e, dt); M.h.x = e.x; M.h.z = e.z;
      if (M.t < 0.8) { K.wind(e); return false; }
      K.land(g, { shape: 'c', x: e.x, z: e.z, r: 4.4, dmg: 14, push: 16, src: e, shake: 0.15, sound: 'land' });
      return true;
    },
  },
  // Lull: if you linger in the field, the whole field goes off.
  a_lull: {
    cd: [6, 8], expose: 1.0, can: (e) => e.inT > 2.5 && !(e.hushT > 0),
    start(e, g, t, M) { M.h = tele(g).circle(e.x, e.z, FIELD, 1.2, 'blast', e); g.audio.play('charge', { dur: 1.1, vol: 0.3, pitch: 0.7 }); K.say(g, e, 'Lights out!', 'LULL SURGE'); },
    run(e, g, dt, t, M) {
      e.vx = e.vz = 0; M.h.x = e.x; M.h.z = e.z;
      if (M.t < 1.2) { K.wind(e); return false; }
      K.land(g, { shape: 'c', x: e.x, z: e.z, r: FIELD, dmg: 22, src: e, shake: 0.2, sound: 'land' }); e.inT = 0;
      return true;
    },
  },
};
const FIELD = 7.5;
function beamStop(g, e, sx, sz, max) {
  let len = Math.min(max, g.world.rayHit(e.x, e.z, sx, sz, max));
  if (g.tactics && g.tactics.wallLen) len = g.tactics.wallLen(e.x, e.z, sx, sz, len);
  return len;
}
function gLob(e) { return e.game && e.game.proj; }
function lobTele(g, e, x, z, T, r, dmg, zoneType) {
  if (!g.proj) return;
  if (g.proj.lobClear && !g.proj.lobClear(e.x, e.z, x, z, 4.5)) return;
  const h = tele(g).circle(x, z, r, T, 'blast', null);
  const L = g.proj.lob(epLobOpts(e, { team: 1, style: zoneType === 'burn' ? 'w_salsa' : 'w_egg', x0: e.x, y0: 2.2 + (e.gy || 0), z0: e.z, x1: x, z1: z, T, dmg: dmg * (e.dmgMul || 1) * (e.weakT > 0 ? 0.6 : 1), aoe: r, hitR: Math.max(0.9, r - 0.9), height: 6.5, over: 4.5, mark: h }));
  if (!L) { h.cancel(); return; }
  if (zoneType && g.fx && g.fx.later) g.fx.later(T, () => { if (g.state === 'play' && g.zones) g.zones.add({ x, z, r: r * 0.85, t: zoneType === 'burn' ? 3.2 : 2.6, type: zoneType, dmg: zoneType === 'burn' ? 5 * (e.dmgMul || 1) : 0, team: 1 }); });
}
// the pair's drive down their lane: 11 units in a third of a second, stopped by anything solid
function drive(e, g, dt, M) {
  const k = M.t - 0.85; if (k > 0.36) return true;
  e.vx = e.vz = 0; e.x += Math.sin(M.a) * 30 * dt; e.z += Math.cos(M.a) * 30 * dt; g.world.collide(e);
  if (Math.random() < dt * 30) g.fx.dust(e.x, e.z, 2, 0.5, 1.2);
  return false;
}
registerMoves(MOVES, tick);

// ---------------------------------------------------------------------------------------------
// Called from Enemy's constructor.
export function archInit(e, opts) {
  const g = e.game, a = e.def.arch;
  dressArch(e, war());
  e.amx = 0; e.amz = 0;
  if (a === 'wall') { const t = opts && opts.twin; if (t && t.alive && !t.pair) { e.pair = t; t.pair = e; e.lead = false; } else { e.lead = true; e._twinT = 0.3; } }
  else if (a === 'mine') { e.fuse = 2.8; e.h = tele(g).circle(e.x, e.z, 3.0, 2.8, 'blast', e); e.static = false; }
  else if (a === 'snare') { e.armT = 0.55; e.life = 14; e.pulse = 0.2; e.static = false; e.maxHp = e.hp = 24; e.unfoldMul = 0; }
  else if (a === 'lull') { e.inT = 0; e.pulse = 0; }
  else if (a === 'conduct') e.beat = rand(1, 2.4);
  else if (a === 'relink') { e.scan = 1; e.made = 0; }
  else if (a === 'stalk') e.revealT = 1.5;
  else if (a === 'laser') e.lzCd = rand(1.1, 2.4);
  else if (a === 'lobber') e.lobCd = rand(1.0, 2.2);
}

// Called every frame from Enemy.update before its signature move runs. Sets the direction to walk in (e.amx, e.amz).
// Returns true when the hostile is busy with something of its own and should simply stand.
export function archTick(e, dt, tgt, dist, active) {
  const g = e.game, fx = g.fx, pl = g.player, a = e.def.arch;
  e.amx = 0; e.amz = 0;
  if (e.leashCd > 0) e.leashCd -= dt;
  switch (a) {
    case 'burrow': if (e._under && !e.mv) { e._under = false; e.untargetable = false; e.y = 0; hide(e, false); } keep(e, tgt, dist, 8, 15, 0.5); break;
    case 'tether':
      if (g._leash && g._leash.e === e) { e.aim += clamp(angDiff(e.aim, Math.atan2(pl.x - e.x, pl.z - e.z)), -6 * dt, 6 * dt); e.heading = e.aim; e.vx *= 0.8; e.vz *= 0.8; e.tellT = Math.max(e.tellT, 0.1); return true; }
      keep(e, tgt, dist, 7, 12); break;
    case 'miner': keep(e, tgt, dist, 9, 15); break;
    case 'trapper': keep(e, tgt, dist, 9.5, 16, 0.85); break;
    case 'laser': {
      if (!e.mv && e._mvH) { for (const q of e._mvH) if (q) q.cancel(); e._mvH = null; }
      if (e.mv && e.mv.key === 'a_laser') e._mvH = [e.mv.h2, e.mv.l1, e.mv.l2];
      const Z = e._lz;
      if (Z) {
        const endZ = () => {
          if (Z.h) Z.h.cancel();
          if (Z.rhs) for (const rh of Z.rhs) if (rh) rh.cancel();
          e._lz = null;
        };
        if (!active || e.mv || e.exposeT > 0 || (g.tactics && g.tactics.mayAct && !g.tactics.mayAct(e) && !Z.live)) { endZ(); e.lzCd = 1.4; break; }
        if (Z.wall && !epPrismWallValid(g, Z.wall)) {
          if (Z.rhs) for (const rh of Z.rhs) if (rh) rh.cancel();
          Z.rhs = null;
          txt(g, Z.wall, ['Tray moved!', 'PRISM BROKEN'], 'crit');
          Z.wall = null;
        }
        Z.t += dt; e.vx *= 0.82; e.vz *= 0.82;
        if (Z.t < 0.6) Z.a += clamp(angDiff(Z.a, K.aimAt(e, tgt)), -1.9 * dt, 1.9 * dt);
        K.face(e, Z.a);
        const sx = Math.sin(Z.a), sz = Math.cos(Z.a);
        const wallDist = Z.wall ? Math.max(1.2, hyp(Z.wall.x - e.x, Z.wall.z - e.z)) : 0;
        const len = Z.wall ? wallDist : beamStop(g, e, sx, sz, 28);
        if (Z.h) { Z.h.x = e.x; Z.h.z = e.z; Z.h.a = Z.a; Z.h.len = len; }
        if (Z.wall && Z.rhs) {
          for (let ri = 0; ri < 3; ri++) {
            const ra = Z.a + (ri - 1) * 0.34, rlen = Math.min(18, g.world.rayHit(Z.wall.x, Z.wall.z, Math.sin(ra), Math.cos(ra), 18));
            const rh = Z.rhs[ri];
            if (rh) { rh.x = Z.wall.x; rh.z = Z.wall.z; rh.a = ra; rh.len = rlen; }
          }
        }
        if (Z.t < 0.85) { K.wind(e, 0.85); return true; }
        if (!Z.live) {
          Z.live = true;
          if (Z.h) Z.h.cancel();
          Z.h = tele(g).lane(e.x, e.z, Z.a, len, 1.35, 0.55, 'sweep', e); Z.h.full = true;
          if (Z.wall && Z.rhs) {
            for (let ri = 0; ri < 3; ri++) {
              if (Z.rhs[ri]) Z.rhs[ri].cancel();
              const ra = Z.a + (ri - 1) * 0.34, rlen = Math.min(18, g.world.rayHit(Z.wall.x, Z.wall.z, Math.sin(ra), Math.cos(ra), 18));
              const rh = tele(g).lane(Z.wall.x, Z.wall.z, ra, rlen, 1.15, 0.55, 'sweep', e); rh.full = true;
              Z.rhs[ri] = rh;
            }
          }
          g.audio.playAt('rail', e.x, e.z, { vol: 0.45, pitch: 1.5 });
        } else if (!Z.wall) {
          Z.a += clamp(angDiff(Z.a, K.aimAt(e, tgt)), -0.55 * dt, 0.55 * dt);
        }
        const bc = war() ? 0x4af4ff : 0xff8ad8;
        fx.beam(e.x, 1.75, e.z, e.x + sx * len, 1.35, e.z + sz * len, 0xffffff, 0.12, 0.06, 3);
        fx.beam(e.x, 1.75, e.z, e.x + sx * len, 1.35, e.z + sz * len, bc, 0.26, 0.07, 2.3);
        const doStrike = (Z.tk -= dt) <= 0;
        if (doStrike) Z.tk = 0.11;
        if (Z.wall) {
          const pCols = war() ? [0xff5a9a, 0xffd84a, 0x4af4ff] : [0xff8ad8, 0xffe07a, 0x7ae8ff];
          if (doStrike) fx.ring(Z.wall.x, Z.wall.z, 0.25, 1.25, 0.12, 0xffffff, 2.0, 1.45);
          for (let ri = 0; ri < 3; ri++) {
            const ra = Z.a + (ri - 1) * 0.34, rsx = Math.sin(ra), rsz = Math.cos(ra);
            const rlen = Math.min(18, g.world.rayHit(Z.wall.x, Z.wall.z, rsx, rsz, 18));
            fx.beam(Z.wall.x, 1.5, Z.wall.z, Z.wall.x + rsx * rlen, 1.15, Z.wall.z + rsz * rlen, pCols[ri], 0.22, 0.07, 2.4);
            fx.beam(Z.wall.x, 1.5, Z.wall.z, Z.wall.x + rsx * rlen, 1.15, Z.wall.z + rsz * rlen, 0xffffff, 0.09, 0.06, 2.8);
            if (doStrike) {
              K.strike(g, e, 6.8, K.inLane(Z.wall.x, Z.wall.z, ra, rlen, 1.1), 0, rsx, rsz);
              epIgniteSnares(g, Z.wall.x, Z.wall.z, Z.wall.x + rsx * rlen, Z.wall.z + rsz * rlen, 0.8);
              fx.sparks(Z.wall.x + rsx * rlen, 1.0, Z.wall.z + rsz * rlen, 2, pCols[ri], 4);
            }
          }
        } else if (doStrike) {
          K.strike(g, e, 8.5, K.inLane(e.x, e.z, Z.a, len, 1.25), 0, sx, sz);
          epIgniteSnares(g, e.x, e.z, e.x + sx * len, e.z + sz * len, 0.85);
          fx.sparks(e.x + sx * len, 1.0, e.z + sz * len, 2, bc, 4);
        }
        if (Z.t >= 1.4) { endZ(); e.lzCd = rand(2.6, 3.6) / (e._leadRate || 1); }
        return true;
      }
      keep(e, tgt, dist, 12, 21, 0.75);
      e.lzCd = (e.lzCd ?? 1.6) - dt;
      if (active && !e.mv && !(e.exposeT > 0) && e.lzCd <= 0 && e.los && dist > 4.5 && dist < 27 && !(g.tactics && g.tactics.mayAct && !g.tactics.mayAct(e))) {
        const a0 = Math.atan2(tgt.x + (tgt.vx || 0) * 0.28 - e.x, tgt.z + (tgt.vz || 0) * 0.28 - e.z);
        const wall = epFindPrismWall(g, e, a0);
        const len0 = wall ? Math.max(1.2, hyp(wall.x - e.x, wall.z - e.z)) : 28;
        const rhs = wall ? [-0.34, 0, 0.34].map((da) => tele(g).lane(wall.x, wall.z, a0 + da, 18, 1.15, 0.85, 'sweep', e)) : null;
        if (wall) txt(g, wall, ['Through the tray!', 'PRISM REFRACTION']);
        e._lz = { t: 0, a: a0, tk: 0, live: false, wall, rhs, h: tele(g).lane(e.x, e.z, a0, len0, 1.35, 0.85, 'sweep', e) };
        g.audio.playAt('charge', e.x, e.z, { dur: 0.8, vol: 0.3, pitch: 1.4 });
        return true;
      }
      break;
    }
    case 'lobber': {
      keep(e, tgt, dist, 13, 23, 0.65);
      e.lobCd = (e.lobCd ?? 1.5) - dt;
      if (active && !e.mv && !(e.exposeT > 0) && e.lobCd <= 0 && dist > 6 && dist < 28 && !(g.tactics && g.tactics.mayAct && !g.tactics.mayAct(e))) {
        e.lobCd = rand(2.6, 3.6) / (e._leadRate || 1);
        if (e.def.elite) {
          const lx = tgt.x + (tgt.vx || 0) * 0.55, lz = tgt.z + (tgt.vz || 0) * 0.55, ba = Math.atan2(lx - e.x, lz - e.z), rx = Math.cos(ba), rz = -Math.sin(ba);
          for (let i = -1; i <= 1; i++) {
            const p = g.world.freePoint(lx + rx * i * 3.1, lz + rz * i * 3.1 + (i ? 0 : 0.4), 0, 0.9);
            lobTele(g, e, p.x, p.z, 0.95 + Math.abs(i) * 0.08, 2.4, 21, i === 0 ? 'slow' : null);
          }
        } else {
          e._lobTurn = -(e._lobTurn || e.strafe || 1);
          const ba = Math.atan2(tgt.x - e.x, tgt.z - e.z) + e._lobTurn * 0.45;
          for (let i = 0; i < 3; i++) {
            const a = ba + (i - 1) * 1.55, rOff = 4.35 + (i === 1 ? 0.35 : 0);
            const p = around(g.world, tgt.x, tgt.z, a, rOff, false);
            lobTele(g, e, p.x, p.z, 0.95 + i * 0.07, 2.4, 21, i === 1 ? 'slow' : null);
          }
        }
        e.tellT = Math.max(e.tellT || 0, 0.35);
        g.audio.playAt('mortar', e.x, e.z, { vol: 0.5, pitch: 1.15 }); if (e.mech) e.mech.backFire(0.9);
      }
      break;
    }
    case 'brawl': e.spdK = dist > 5 ? 1.15 : 1; keep(e, tgt, dist, 0, 3.0, 0.35); break;
    case 'jump': keep(e, tgt, dist, 11, 19); break;
    case 'hook': keep(e, tgt, dist, 9, 15, 0.5); break;
    case 'hazard': {
      keep(e, tgt, dist, 11, 18);
      e.orbCd = (e.orbCd ?? rand(2.4, 4.2)) - dt;
      if (active && !e.mv && !(e.exposeT > 0) && e.orbCd <= 0 && e.los && dist > 6.5 && dist < 19 && !(g.tactics && g.tactics.mayAct && !g.tactics.mayAct(e))) {
        e.orbCd = rand(5.2, 6.8);
        epSpawnSimmerOrb(e, e.x + Math.sin(e.aim) * 1.1, 1.65 + (e.gy || 0), e.z + Math.cos(e.aim) * 1.1, e.aim, 22 * (e.dmgMul || 1));
      }
      break;
    }
    case 'spot': keep(e, tgt, dist, 14, 20, 0.9); paintTick(e, dt, tgt, dist); break;
    case 'jam': keep(e, tgt, dist, 15, 22, 0.6); jamTick(e, dt); break;
    case 'decoy': keep(e, tgt, dist, 11, 17, 0.9); decoyTick(e, dt, tgt, dist, active); break;
    case 'split': case 'splitS': keep(e, tgt, dist, 0, 3.4); break;
    case 'wall': {
      let p = e.pair;
      if (p && !p.alive) { p = e.pair = null; }
      if (!p && e._twinT != null) { e._twinT -= dt; if (e._twinT <= 0) { e._twinT = null; const q = g.world.freePoint(e.x, e.z, 3, 5.5); push(g, 'a_wall', q.x, q.z, { twin: e }); } }
      if (p && !e.lead) { // hold station beside the lead, across its line to the target
        const ax = -Math.cos(p.aim), az = Math.sin(p.aim), fx_ = p.x + ax * 4.4, fz_ = p.z + az * 4.4, dx = fx_ - e.x, dz = fz_ - e.z, d = hyp(dx, dz);
        if (d > 0.5) { const k = Math.min(1.4, d * 0.5); e.amx = (dx / d) * k; e.amz = (dz / d) * k; }
      } else keep(e, tgt, dist, 5, 7.5, 0.25);
      if (p && linkUp(e) && (e.lt = (e.lt || 0) - dt) <= 0 && e.lead) { e.lt = 0.06; fx.beam(e.x, 1.7, e.z, p.x, 1.7, p.z, war() ? 0xc04aff : 0xc9a8ff, 0.16, 0.09, 1.8); }
      break;
    }
    case 'stalk': {
      if (e.revealT > 0) e.revealT -= dt;
      const hidden = !(e.revealT > 0) && !e.mv && !(e.exposeT > 0) && !(e.stunT > 0);
      hide(e, hidden); e.cloaked = hidden;
      if (hidden) { // the tell: a shimmer and its footfalls
        if ((e.sh = (e.sh || 0) - dt) <= 0) { e.sh = 0.12; fx.glow.spawn(e.x + rand(-0.4, 0.4), rand(0.6, 2.2), e.z + rand(-0.4, 0.4), 0, 0.5, 0, 0.35, 0.1, 0.02, 0xffffff, war() ? 0x4affe0 : 0xc9a8ff, 0, 0, 0, 1.4); }
        if ((e.sf = (e.sf || 0) - dt) <= 0) { e.sf = 0.45; fx.ring(e.x, e.z, 0.3, 1.3, 0.4, war() ? 0x4affe0 : 0xc9a8ff, 1.1, 0.08); fx.dust(e.x, e.z, 1, 0.35, 0.6); }
      }
      // comes round to the back of whatever it is hunting
      const ta = tgt.aim !== undefined ? tgt.aim : Math.atan2(e.x - tgt.x, e.z - tgt.z) + Math.PI, bx = tgt.x - Math.sin(ta) * 3.6, bz = tgt.z - Math.cos(ta) * 3.6;
      if (dist > 9 || !e.los) { e._approach(bx, bz, O); e.amx = O.x; e.amz = O.z; }
      else { const dx = bx - e.x, dz = bz - e.z, d = hyp(dx, dz) || 1; e.amx = dx / d; e.amz = dz / d; if (d < 0.8) { e.amx = e.amz = 0; } }
      break;
    }
    case 'conduct': {
      keep(e, tgt, dist, 7.5, 10);
      if ((e.beat -= dt) <= 0) { // the beat: everyone in earshot is nearer their next move
        e.beat = 2.4; const c = ink('threat'); /* a hostile's pulse: the threat colour (marks.js) */ fx.ring(e.x, e.z, 0.6, 9, 0.5, c, 1.6, 0.12); g.audio.play('beep', { pitch: 0.8, vol: 0.2 });
        allies(g, e, 9, (o) => { if (o.def.arch === 'conduct') return; if (o.mcd !== undefined) o.mcd -= 1.1; fx.ring(o.x, o.z, o.radius, o.radius + 0.8, 0.35, c, 1.6, 0.1); });
        if (active) epConductorBeat(g, e, tgt);
        if (Math.random() < 0.25) txt(g, e, ['And a one, and a two…', 'CADENCE'], war() ? 'grim' : 'cozy');
      }
      break;
    }
    case 'relink': {
      const C = e.chan;
      if (C) {
        C.t += dt; e.vx *= 0.8; e.vz *= 0.8; e.tellT = Math.max(e.tellT, 0.1);
        e.aim += clamp(angDiff(e.aim, Math.atan2(C.x - e.x, C.z - e.z)), -6 * dt, 6 * dt); e.heading = e.aim;
        if ((C.bt -= dt) <= 0) { C.bt = 0.06; fx.beam(e.x, 2.4, e.z, C.x, 0.6, C.z, 0x9ae8ff, 0.08, 0.09, 2); }
        if (e.hp < C.hp0 - e.maxHp * 0.1) { C.h.cancel(); e.chan = null; e.scan = 4; e.exposeT = 0.8; txt(g, e, ['Oh! Dropped it', 'CHANNEL BROKEN'], war() ? 'grim' : 'cozy'); break; }
        if (C.t >= C.T) { C.h.cancel(); e.chan = null; e.scan = 5; e.made++; push(g, C.type, C.x, C.z, {}); txt(g, e, ['Back to your seat', 'UNIT RESTORED']); }
        return true;
      }
      keep(e, tgt, dist, 11, 16);
      if ((e.scan -= dt) <= 0 && active) {
        e.scan = 0.5; let n = 0;
        allies(g, e, 14, (o) => { if (o.stunT > 0.35) { o.stunT = 0; n++; fx.beam(e.x, 2.4, e.z, o.x, 2, o.z, 0x9ae8ff, 0.1, 0.25, 2.2); fx.ring(o.x, o.z, 0.4, 2, 0.3, 0x9ae8ff, 1.8); } });
        if (n) { e.scan = 6; e.tellT = 0.3; g.audio.play('beep', { pitch: 1.6, vol: 0.25 }); txt(g, e, ['Places, everyone', 'RELINKED']); break; }
        const F = g._fallen;
        if (F && F.length && e.made < 3) for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; if (hyp(f.x - e.x, f.z - e.z) < 16) { F.splice(i, 1); e.chan = { type: f.type, x: f.x, z: f.z, t: 0, T: 3.5, bt: 0, hp0: e.hp, h: tele(g).circle(f.x, f.z, 1.6, 3.5, 'heal', e) }; break; } }
      }
      break;
    }
    case 'lull': {
      if (e.hushT > 0) { e.hushT -= dt; e.inT = 0; }
      else {
        const c = war() ? 0xb090ff : 0xc9a8ff;
        if ((e.pulse -= dt) <= 0) { e.pulse = 0.7; fx.ring(e.x, e.z, FIELD - 0.5, FIELD, 0.7, c, 1.3, 0.1, false); fx.ring(e.x, e.z, 0.5, FIELD, 0.7, c, 0.9, 0.08); }
        const d = hyp(pl.x - e.x, pl.z - e.z);
        if (pl.alive && d < FIELD && Math.abs((pl.gy || 0) - (e.gy || 0)) < 2.2) {
          pl.slowT = Math.max(pl.slowT || 0, 0.25); if (e.inT === 0) g.floatText(pl.x, 3.6, pl.z, ['So sleepy…', 'LULL FIELD'][war() ? 1 : 0], 'warn'); e.inT += dt;
        } else e.inT = Math.max(0, e.inT - dt * 2);
      }
      keep(e, tgt, dist, 3, 5.5, 0.2);
      break;
    }
    case 'mine': {
      e.fuse -= dt; e.aim += dt * 3;
      if ((e.bp = (e.bp || 0) - dt) <= 0) { e.bp = 0.08 + e.fuse * 0.12; e.pop = 0.14; g.audio.play('beep', { pitch: 2.4 - e.fuse * 0.3, vol: 0.1 }); }
      if (e.fuse <= 0) { K.land(g, { shape: 'c', x: e.x, z: e.z, r: 3.0, dmg: 26, boom: true, src: { x: e.x, z: e.z, dmgMul: e.dmgMul }, shake: 0.2, zone: { type: 'snare', t: 2.8 }, zr: 2.2 }); e.die(true); }
      return true;
    }
    case 'snare': {
      e.life -= dt; e.aim += dt * 1.6;
      if (e.armT > 0) { e.armT -= dt; return true; }
      const c = war() ? 0xe050ff : 0xf09020;
      if ((e.pulse -= dt) <= 0) { e.pulse = 0.85; fx.ring(e.x, e.z, 2.15, 2.35, 0.85, c, 1.35, 0.08, false); }
      if (pl.alive && !pl.untargetable && pl.y < 0.6 && Math.abs((pl.gy || 0) - (e.gy || 0)) < 2.2 && hyp(pl.x - e.x, pl.z - e.z) < 2.35) {
        g.damage(pl, 16 * e.dmgMul, { x: pl.x, z: pl.z, y: 1.2, kind: 'ram', from: e });
        if (!(pl.immuneT > 0)) {
          pl.rootT = Math.max(pl.rootT || 0, 0.55); pl.snareT = Math.max(pl.snareT || 0, 2.4); pl.slowT = Math.max(pl.slowT || 0, 2.4);
          pl.vx *= 0.2; pl.vz *= 0.2;
          g.zones.add({ x: e.x, z: e.z, r: 2.6, t: 3.2, type: 'snare', team: 1 });
          g.floatText(pl.x, 3.8, pl.z, ['Stuck fast!', 'SNARED // NO DASH'][war() ? 1 : 0], 'warn');
        }
        allies(g, e, 16, (o) => { if (o.mcd !== undefined && o.mcd > 0.25) o.mcd = 0.25; o._rushT = Math.max(o._rushT || 0, 2.5); });
        fx.ring(e.x, e.z, 2.5, 0.3, 0.28, c, 2.2, 0.2); g.audio.play('clank', { vol: 0.6, pitch: 1.4 }); fx.shake(0.18);
        e.die(true); return true;
      }
      if (e.life <= 0) e.die(true);
      return true;
    }
  }
  return false;
}
const linkUp = (e) => { const p = e.pair; return !!(p && p.alive && !(e.stunT > 0) && !(p.stunT > 0) && !(e.exposeT > 0) && hyp(e.x - p.x, e.z - p.z) < 8.5); };

// Called from Enemy.takeDamage for the new kinds. Returns the damage that gets through.
export function archDamage(e, d, info) {
  const g = e.game;
  switch (e.def.arch) {
    case 'stalk': if (d > 0) e.revealT = Math.max(e.revealT || 0, 3); break;
    case 'wall':
      if (linkUp(e) && info.dx !== undefined && Math.sin(e.aim) * -info.dx + Math.cos(e.aim) * -info.dz > 0.2) {
        d *= 0.12; g.fx.sparks(info.x ?? e.x, 1.6, info.z ?? e.z, 2, 0xffffff, 6);
        if ((e.blockT = (e.blockT || 0) - 1) < 0) { e.blockT = 8; txt(g, e, ['Go round!', 'LINKED: FLANK IT']); }
      }
      break;
    case 'lull':
      e.hurtN = (e.hurtT > g.time ? e.hurtN : 0) + d; e.hurtT = g.time + 1;
      if (!(e.hushT > 0) && (d >= 15 || e.hurtN >= 40)) { e.hushT = 4; e.hurtN = 0; txt(g, e, ['Shh!', 'SILENCED'], war() ? 'grim' : 'cozy'); g.fx.ring(e.x, e.z, FIELD, 0.5, 0.3, 0xffffff, 1.6); }
      break;
    case 'mine':
      if (d >= e.hp && e.alive && !e.untargetable) { txt(g, e, ['Swept up!', 'DEFUSED'], war() ? 'grim' : 'cozy'); e.die(true); return 0; }
      break;
    case 'snare':
      if (d >= e.hp && e.alive && !e.untargetable) { txt(g, e, ['Swept up!', 'TRAP CLEARED'], war() ? 'grim' : 'cozy'); e.die(true); return 0; }
      break;
  }
  return d;
}

// Something small went down and left nothing behind: a Relink frame within reach may bring one back (three each, at most).
// Enemy.die calls this for small machines; any other system that owns such units (a swarm drawn on its own path) can call it too.
export function noteFallen(g, type, x, z) { const F = g._fallen || (g._fallen = []); if (F.length < 12) F.push({ type, x, z, t: 20 }); }

// Called from Enemy.die for every hostile.
export function archDeath(e, silent) {
  const g = e.game, d = e.def;
  if (e.root) e.root.visible = true;
  if (g._leash && g._leash.e === e) endLeash(g, true);
  if (e.chan) { e.chan.h.cancel(); e.chan = null; }
  if (e._lz) {
    if (e._lz.h) e._lz.h.cancel();
    if (e._lz.rhs) for (const rh of e._lz.rhs) if (rh) rh.cancel();
    e._lz = null;
  }
  if (e._mvH) { for (const q of e._mvH) if (q) q.cancel(); e._mvH = null; }
  const live = !silent && g.state === 'play';
  if (!d.arch) { // a small machine that leaves nothing behind can be brought back by a Relink frame
    if (live && !e.mech && !d.holo && !e.isBoss && (!war() || e.type === 'swarm')) noteFallen(g, e.type, e.x, e.z);
    return;
  }
  switch (d.arch) {
    case 'split': if (live) { const ax = Math.cos(e.aim), az = -Math.sin(e.aim); for (const s of [1, -1]) { const p = g.world.freePoint(e.x + ax * s * 1.4, e.z + az * s * 1.4, 0, 1.2); push(g, 'a_split_s', p.x, p.z, {}); } txt(g, e, ['Two for one!', 'FISSION']); } break;
    case 'conduct': if (live) { epConductorInterrupt(g, e); let n = 0; allies(g, e, 11, (o) => { control(o, 'stun', 1.6); n++; }); if (n) txt(g, e, ['Lost the beat!', 'CADENCE LOST'], war() ? 'grim' : 'cozy'); } break;
    case 'wall': { const p = e.pair; if (p && p.alive) { p.pair = null; p.lead = true; p._twinT = null; if (live) { control(p, 'stun', 1.6); txt(g, p, ['Oh no, my twin!', 'LINK BROKEN'], war() ? 'grim' : 'cozy'); } } break; }
    case 'burrow': e.untargetable = false; break;
  }
}
