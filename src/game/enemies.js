// @ts-check
// Enemy roster and AI. Hostile frames are built from the same parts as the player.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Mech } from '../mech/mech.js';
import { buildDrone, buildRoller, buildTurret } from '../mech/builders.js';
import { foodPal } from '../mech/animal.js';
import { Builder, toonMat } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand, damp, randSign } from '../core/util.js';
import { speciesFx, speciesOf } from './speciesfx.js';
import { bossPhase } from './bossphase.js';
import { sigMove, moveDamage, forceMove } from './moves.js';
import { impact } from './drops.js';
import { wearOn } from '../mech/wear.js';
import { SWARM_KINDS } from '../data/hordes.js';
import { ARCH_DEFS, archInit, archTick, archDamage, archDeath } from './archetypes.js';
import { HVEH_DEFS } from './hvehicles.js';
import { TOUGH, toughOf, liftOf, payOf, dmgLiftOf } from '../data/tough.js';
import { offScreen } from './view.js';
import { control, shoveK, slowMul } from './control.js';
import { roleTick, roleSteer } from './roles.js';
import { armourIntake, armourTick, armourBounty } from './armour.js';
import { ARMOUR } from '../data/tough.js';
import { arriveTick, guarded, glance, readyNow } from './arrival.js';
import { tele } from './telegraph.js';
import { epShotOpts, epLobOpts, epSpawnSimmerOrb, epSpawnCutterWheel, epSpawnCanister, epConductorInterrupt } from './enemyproj.js';

const _v = new THREE.Vector3();
const _d = { x: 0, z: 0 };
// Gunfire is the lesser threat. `rate` slows every gun cooldown, `slots` is how many ordinary hostiles may be
// firing at one moment (each turn lasts `hold` seconds). Fewer shots, each larger and harder-hitting.
export const FIRE = { rate: 0.7, slots: 3, hold: 1.3 };
const MINI_CAP = 0.1; // share of a mini-boss's hull that can be taken per second at full value (the rest lands at 15%)
const GUNNER = { grunt: 1, flak: 1, heavy: 1, drone: 1, turret: 1, shield: 1, flamer: 1, carrier: 1, elite: 1, warden: 1 };
const TURNS = { grunt: 1, flak: 1, heavy: 1, drone: 1, turret: 1, shield: 1, flamer: 1, carrier: 1 };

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
  // swarm tier (swarm, scuttler, hopper): numbers in src/data/hordes.js, drawn and steered together by src/game/swarm.js
  ...Object.fromEntries(Object.entries(SWARM_KINDS).map(([k, v]) => [k, /** @type {HP.EnemyDef} */ (/** @type {unknown} */ ({ ai: 'swarm', swarm: true, model: 'drone', scale: 0.6, ...v }))])),
  shield: { name: ['Pie Guard', 'Bulwark Frame'], hp: 250, speed: 4.3, radius: 1.15, ai: 'shield', scrap: 26, scale: 0.86, cost: 4, range: 13,
    lo: { legs: 'legs_trot', core: 'core_burrito', head: 'head_boar', arms: 'arms_shield', wl: 'w_grater', wr: 'w_grater' } },
  bomber: { name: ['Egg Tosser', 'Grenadier Frame'], hp: 150, speed: 4.7, radius: 1.0, ai: 'bomber', scrap: 22, scale: 0.82, cost: 3.5, range: 25,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_biped', core: 'core_bao', head: 'head_badger', arms: 'arms_std', wl: 'w_grenade', wr: 'w_egg', back: 'b_mortar' }) },
  flamer: { name: ['Chili Breath', 'Purifier Frame'], hp: 290, speed: 5.1, radius: 1.2, ai: 'flamer', scrap: 28, scale: 0.86, cost: 4.5, range: 11,
    lo: { legs: 'legs_salamander', core: 'core_avocado', head: 'head_salamander', arms: 'arms_heavy', wl: 'w_chili', wr: 'w_chili' }, fxSpecies: 'caesar_salamander' }, // its own body: it used to share the mortar's (shot effects stay as they were)
  medic: { name: ['Tea Lady', 'Fabricator Frame'], hp: 120, speed: 6.6, radius: 1.0, ai: 'medic', scrap: 30, scale: 0.8, cost: 4, range: 20,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_hover', core: 'core_parfait', head: 'head_capybara', arms: 'arms_tongs', wl: 'w_needle', wr: 'w_needle', back: 'b_medic' }) },
  charger: { name: ['Stampede', 'Ram Frame'], hp: 240, speed: 5.2, radius: 1.2, ai: 'charger', scrap: 26, scale: 0.9, cost: 4, range: 19,
    lo: { legs: 'legs_wheel', core: 'core_heavy', head: 'head_boar', arms: 'arms_claw', wl: 'w_lance', wr: 'w_lance' }, fxSpecies: 'taco_tiger' }, // its own body: it used to share the breacher's (shot effects stay as they were)
  blinker: { name: ['Sugar Rush', 'Phantom Frame'], hp: 110, speed: 7, radius: 0.95, ai: 'blinker', scrap: 24, scale: 0.8, cost: 3.5, range: 18,
    lo: { legs: 'legs_slither', core: 'core_churros', head: 'head_cheetah', arms: 'arms_churro', wl: 'w_pop', wr: 'w_burst' } },
  carrier: { name: ['Mother Hen', 'Carrier Frame'], hp: 380, speed: 4.0, radius: 1.4, ai: 'carrier', scrap: 44, scale: 0.98, cost: 6, range: 22,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_hover', core: 'core_bagel', head: 'head_radar', arms: 'arms_light', wl: 'w_needle', wr: 'w_needle', back: 'b_drone' }) },
  holo: { name: ['Mirage', 'Holo Decoy'], hp: 40, speed: 6.5, radius: 0.95, ai: 'grunt', scrap: 0, scale: 0.86, cost: 1, range: 16, holo: true,
    lo: { legs: 'legs_biped', core: 'core_bagel', head: 'head_beaver', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto' } },
  elite: { name: ['The Sous Chef', 'ACE // Lancer Prime'], hp: 2500, speed: 8.2, radius: 1.3, ai: 'elite', scrap: 260, scale: 1.08, cost: 20, range: 26, boss: true,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_hover', core: 'core_boba', head: 'head_cheetah', arms: 'arms_churro', wl: 'w_plasma', wr: 'w_plasma', back: 'b_missile', sl: 'sh_egg', sr: 'sh_spark' }) },
  warden: { name: ['The Stockpot', 'WARDEN // Furnace Hull'], hp: 3600, speed: 3.6, radius: 2.0, ai: 'warden', scrap: 340, scale: 1.38, cost: 30, range: 30, boss: true,
    lo: /** @type {HP.PartialLoadout} */ ({ legs: 'legs_quad', core: 'core_bao', head: 'head_lobster', arms: 'arms_claw', wl: 'w_cannon', wr: 'w_flame', back: 'b_mortar', sl: 'sh_plate', sr: 'sh_skillet' }) },
};

// Elite variants: every frame type has a bigger, tougher version that chains a second, larger move (see moves.js).
const ELITE_SH = /** @type {Record<string, string>} */ ({ shield: 'sh_plate', bomber: 'sh_pod', flamer: 'sh_skillet', charger: 'sh_spike', sniper: 'sh_egg', heavy: 'sh_stack', mortar: 'sh_syrup', carrier: 'sh_fluff' });
const ELITE_ARM = /** @type {Record<string, string>} */ ({ bomber: 'arms_mortar', flamer: 'arms_siphon', mortar: 'arms_mortar', shield: 'arms_shell', heavy: 'arms_duelist' });
for (const k of Object.keys(ENEMY_DEFS)) {
  const d = ENEMY_DEFS[k]; if (!d.lo || d.boss || d.holo) continue;
  const sh = ELITE_SH[k], arm = ELITE_ARM[k];
  ENEMY_DEFS['x_' + k] = { ...d, lo: sh || arm ? { ...d.lo, ...(arm ? { arms: arm } : {}), ...(sh ? { sl: sh, sr: sh } : {}) } : d.lo, name: ['Head ' + d.name[0], d.name[1].replace(' Frame', '') + ' PRIME'], hp: d.hp * 2.3, scrap: d.scrap * 2.6, cost: d.cost * 2.2, scale: (d.scale || 1) * 1.16, radius: d.radius * 1.12, elite: true, base: k };
}

Object.assign(ENEMY_DEFS, ARCH_DEFS); // the new kinds (archetypes.js)
Object.assign(ENEMY_DEFS, HVEH_DEFS); // hostile vehicles: spawnable by id, built and driven by hvehicles.js, not by Enemy
// Elite variants for the five that make sense as a bigger, tougher one; the rest (pairs, emplacements, drones, the unseen and the
// Chorus support kinds) have none, so the elite roll in Enemy passes them by.
for (const k of ['a_hook', 'a_jump', 'a_split', 'a_miner', 'a_conduct', 'a_brawl', 'a_trapper', 'a_laser', 'a_lobber']) {
  const d = ENEMY_DEFS[k]; if (!d) continue;
  ENEMY_DEFS['x_' + k] = { ...d, name: ['Head ' + d.name[0], d.name[1].replace(' Frame', '') + ' PRIME'], hp: d.hp * 2.3, scrap: d.scrap * 2.6, cost: d.cost * 2.2, scale: (d.scale || 1) * 1.16, radius: d.radius * 1.12, elite: true, base: k };
}

export function enemyPal(type, horror) {
  if (ENEMY_DEFS[type].pal) return { ...ENEMY_DEFS[type].pal[horror ? 1 : 0] };
  const elite = !!ENEMY_DEFS[type].elite; type = ENEMY_DEFS[type].base || type;
  if (elite) { const p = enemyPal(type, horror); p.B = horror ? 0xe9b22a : 0xffd84a; return p; }
  if (ENEMY_DEFS[type].holo) return { A: 0x2ee6ff, B: 0x9af4ff, M: 0x2aa8c8, L: 0x9af4ff, K: 0x1a8aa8, G: 0xffffff };
  if (horror) {
    // values sit well above the night ground so a frame reads as a lit shape, not a hole in the picture
    const A = { drone: 0x727a88, grunt: 0x96705a, flak: 0x7e6a54, roller: 0x5e6874, sniper: 0x66727e, heavy: 0x80705e, mortar: 0x6e7a66, turret: 0x6c727e, elite: 0x525866, warden: 0x685244 }[type] || 0x727a88;
    return { A, B: type === 'elite' || type === 'warden' ? 0xf2bc30 : 0xb83c2c, M: 0x474c56, L: 0x949cab, K: 0x25282e, G: 0xff4a32 };
  }
  const A = { drone: 0xbfe3c0, grunt: 0xf6c9d4, flak: 0xf7e1a0, roller: 0xf2a08a, sniper: 0xc8d8f4, heavy: 0xe8b890, mortar: 0xc8e8c0, turret: 0xf4f0e6, elite: 0xfaf3e4, warden: 0xd8a070 }[type] || 0xf6c9d4;
  return { A, B: type === 'elite' ? 0x3f7fb5 : type === 'warden' ? 0x8a3a2a : 0xffffff, M: 0x9a8f98, L: 0xd8d2dc, K: 0x5a4a55, G: 0xff5a9a };
}

// Rank you can read from across the street. Elites and the two frame bosses are dressed for their job: one piece on the head
// and one on the body, each left unnamed so the frame merges it into the mesh it sits on (no extra draw calls).
function* dressRankSteps(m, type, def, horror) {
  const hg = m.head.group, pal = m.pal, mat = m.mat; m.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(hg).applyMatrix4(hg.matrixWorld.clone().invert());
  yield;
  const w = box.max.x - box.min.x, cz = (box.min.z + box.max.z) / 2 - 0.04, r = clamp(w * 0.3, 0.26, 0.46), ty = box.max.y - 0.1, ny = box.min.y + 0.07, nr = clamp(w * 0.36, 0.26, 0.5);
  const hb = new Builder(pal), tb = new Builder(pal);
  const tg = m.torso, cg = m.core.group; const cb = new THREE.Box3().setFromObject(cg).applyMatrix4(tg.matrixWorld.clone().invert());
  yield;
  const cw = (cb.max.x - cb.min.x) / 2, cy = (cb.min.y + cb.max.y) / 2, fz = cb.max.z, bz = cb.min.z, top = cb.max.y;
  // one tall piece that breaks the outline, so rank reads at fight zoom: a standard on a pole behind the left shoulder
  const standard = (h, fw) => {
    const sx = -cw * 0.6, sz = bz + 0.04, fy = top + h - 0.34;
    tb.cyl(horror ? 'L' : 0x8a5a3a, 0.03, 0.04, h, 5, sx, top + h / 2 - 0.12, sz);
    if (horror) { tb.gbox(0xf2bc30, 1.7, fw, 0.34, 0.03, sx + fw / 2 + 0.02, fy, sz); tb.gball(0xf2bc30, 2.4, 0.06, 0, sx, top + h - 0.1, sz); tb.box('K', fw * 0.5, 0.05, 0.035, sx + fw / 2 + 0.02, fy, sz + 0.005); }
    else { tb.box(0xffd84a, fw, 0.34, 0.03, sx + fw / 2 + 0.02, fy, sz); tb.box(0xfff6e8, fw, 0.07, 0.035, sx + fw / 2 + 0.02, fy, sz); tb.ball(0xffd84a, 0.07, 0, sx, top + h - 0.1, sz); }
  };
  const hr = Math.max(r * 1.25, Math.min(0.62, cw * 0.5)); // a hat sized to the frame, not to a small inset face
  if (def.boss && type === 'elite') {
    standard(1.5, 0.5);
    if (!horror) { // the Sous Chef: a tall toque, a neckerchief, a row of buttons, a tasting spoon in the breast pocket
      wearOn(hb, 'chef', { ty, cz, r: hr, ny, nr, col: 0x3f7fb5 }); hb.cyl(0xfff6e8, hr * 0.88, hr * 0.9, 0.3 + hr * 0.5, 12, 0, ty + 0.5 + hr * 0.25, cz); hb.ball(0xfff6e8, hr, 1, 0, ty + 0.78 + hr * 0.5, cz, 1, 0.6, 1);
      for (let i = 0; i < 4; i++) for (const s of [1, -1]) tb.ball(0x3f7fb5, 0.06, 0, s * cw * 0.28, cy + 0.36 - i * 0.2, fz + 0.02, 1, 1, 0.5);
      tb.rbox(0xfff6e8, cw * 0.5, 0.2, 0.05, -cw * 0.5, cy + 0.2, fz + 0.01, 0.03); tb.cyl(0xc0c4cc, 0.02, 0.02, 0.3, 4, -cw * 0.5, cy + 0.36, fz + 0.04); tb.ball(0xc0c4cc, 0.06, 0, -cw * 0.5, cy + 0.52, fz + 0.04, 1, 1.3, 0.5);
      tb.ball(0xffd84a, 0.09, 0, cw * 0.5, cy + 0.3, fz + 0.03, 1, 1, 0.4); tb.box(0xe2573d, 0.07, 0.2, 0.02, cw * 0.5, cy + 0.16, fz + 0.02);
    } else { // ACE: a command crest, twin sensor masts, kill tallies and a rank bar
      for (let i = 0; i < 4; i++) hb.cbox('B', 0.08, 0.62 - i * 0.1, 0.24, 0, ty + 0.28 - i * 0.04, cz + 0.2 - i * 0.2, 0.01, -0.25);
      hb.gbox(0xf2bc30, 2.0, 0.03, 0.5, 0.7, 0, ty + 0.34, cz - 0.1);
      for (const s of [1, -1]) { hb.flex(0.4, true); hb.cyl('L', 0.014, 0.02, 0.7, 4, s * r * 0.9, ty + 0.3, cz - r * 0.6, -0.15, 0, s * -0.12); hb.gball('G', 2.6, 0.04, 0, s * r * 0.98, ty + 0.66, cz - r * 0.66); hb.flex(0); hb.cbox('K', 0.1, 0.12, 0.2, s * r * 0.9, ty - 0.02, cz - r * 0.5, 0.02); }
      hb.gbox('G', 2.4, r * 1.2, 0.03, 0.03, 0, ty + 0.02, cz + r * 0.9);
      for (let i = 0; i < 6; i++) tb.box('L', 0.03, 0.14, 0.02, -cw * 0.6 + i * 0.07, cy + 0.34, fz + 0.02, 0, 0, i === 5 ? 0.9 : 0);
      tb.cbox('B', cw * 0.7, 0.07, 0.04, cw * 0.36, cy + 0.36, fz + 0.02, 0.01); tb.gbox('G', 2.2, cw * 0.5, 0.025, 0.045, cw * 0.36, cy + 0.36, fz + 0.025);
      for (const s of [1, -1]) tb.cbox('K', 0.1, 0.5, 0.36, s * (cw + 0.02), cy + 0.1, (fz + bz) / 2, 0.03);
    }
  } else if (def.boss && type === 'warden') {
    if (!horror) { // the Stockpot: a pan lid for a hat, a ladle through the belt, a rim of rivets and a bubbling brim
      hb.cyl(0xc0c4cc, r * 1.5, r * 1.6, 0.06, 14, 0, ty + 0.06, cz); hb.ball(0xc0c4cc, r * 1.3, 1, 0, ty + 0.08, cz, 1, 0.3, 1); hb.cyl(0x5a3a22, 0.07, 0.07, 0.12, 8, 0, ty + 0.5 * r + 0.12, cz); hb.ball(0x5a3a22, 0.11, 0, 0, ty + 0.5 * r + 0.22, cz, 1, 0.7, 1); hb.torus(0x9aa0aa, r * 1.56, 0.03, 0, ty + 0.06, cz, Math.PI / 2, 0, 0, 14);
      tb.rbox(0xfff6e8, cw * 0.9, 0.5, 0.05, 0, cy + 0.05, fz + 0.01, 0.04); tb.box(0xe2573d, cw * 0.6, 0.06, 0.06, 0, cy + 0.14, fz + 0.02); tb.box(0xe2573d, cw * 0.4, 0.06, 0.06, 0, cy - 0.02, fz + 0.02); // a label: today's soup
      tb.cyl(0xc0c4cc, 0.03, 0.03, 0.9, 5, cw * 0.6, cy - 0.1, fz + 0.06, 0, 0, 0.35); tb.ball(0xc0c4cc, 0.14, 0, cw * 0.6 + 0.17, cy - 0.52, fz + 0.08, 1, 0.6, 1);
      for (let i = 0; i < 5; i++) tb.ball(0xffe0b0, 0.07 + (i % 2) * 0.04, 0, (i - 2) * cw * 0.3, top + 0.02, (fz + bz) / 2 + ((i * 7) % 3 - 1) * 0.2);
    } else { // WARDEN: twin stacks with a furnace glow, a horned brow, skirt plates and tow chains
      standard(1.7, 0.56);
      for (const s of [1, -1]) { tb.cyl('K', 0.14, 0.18, 0.9, 8, s * cw * 0.6, top + 0.3, bz + 0.1); tb.torus('L', 0.16, 0.03, s * cw * 0.6, top + 0.7, bz + 0.1, Math.PI / 2, 0, 0, 8); tb.gcyl(0xff7a2a, 2.4, 0.1, 0.1, 0.04, 8, s * cw * 0.6, top + 0.76, bz + 0.1); tb.torus('M', 0.19, 0.025, s * cw * 0.6, top + 0.1, bz + 0.1, Math.PI / 2, 0, 0, 8); }
      for (let i = -2; i <= 2; i++) { tb.cbox('M', cw * 0.36, 0.5, 0.07, i * cw * 0.4, cb.min.y + 0.2, fz + 0.03, 0.02, 0.2); tb.ball('L', 0.035, 0, i * cw * 0.4, cb.min.y + 0.38, fz + 0.08); }
      for (let i = 0; i < 3; i++) tb.gbox(0xff7a2a, 2.2, cw * 1.0, 0.03, 0.04, 0, cy - 0.1 + i * 0.1, fz + 0.03);
      for (const s of [1, -1]) { hb.cone('L', 0.09, 0.44, 5, s * r * 1.0, ty + 0.1, cz + 0.05, 0.3, 0, s * -0.7); for (let i = 0; i < 5; i++) tb.torus('K', 0.06, 0.02, s * (cw + 0.06), cy + 0.3 - i * 0.1, fz - 0.1, i % 2 ? 0 : Math.PI / 2, 0, 0, 6); }
      hb.cbox('B', r * 2.0, 0.1, 0.16, 0, ty - 0.02, cz + r * 0.8, 0.03, 0.2);
    }
  } else if (!horror) { // a head chef: the tall hat and a gold star
    standard(1.2, 0.42); wearOn(hb, 'chef', { ty, cz, r: hr, ny, nr, col: 0xffd84a }); tb.ball(0xffd84a, 0.1, 0, cw * 0.4, cy + 0.3, fz + 0.03, 1, 1, 0.4); tb.cone(0xffd84a, 0.07, 0.14, 4, cw * 0.4, cy + 0.42, fz + 0.03);
  } else { // PRIME: a gold command cap, chevrons on the chest and a marker light
    standard(1.2, 0.42); wearOn(hb, 'crown', { ty, cz, r: hr, ny, nr, war: true }); hb.gbox(0xf2bc30, 2.0, hr * 1.6, 0.05, 0.05, 0, ty + 0.03, cz + hr * 0.7); for (let i = 0; i < 3; i++) for (const s of [1, -1]) tb.box('B', 0.2, 0.045, 0.03, cw * 0.4 + s * 0.08, cy + 0.34 - i * 0.09, fz + 0.02, 0, 0, s * -0.5);
    tb.gball('G', 2.4, 0.05, 0, -cw * 0.4, cy + 0.3, fz + 0.03);
  }
  if (hb.solid.length || hb.glow.length) hg.add(hb.build(mat));
  yield;
  if (tb.solid.length || tb.glow.length) tg.add(tb.build(mat));
}

export function holoMat(mul = 1.4) {
  const m = new THREE.MeshBasicMaterial({ color: 0x2ee6ff, wireframe: true, toneMapped: false });
  m.color.multiplyScalar(mul);
  return m;
}

// A hostile's frame, dressed for its rank (type: the base type). frameSteps is the build a stage at a time, for the held-frame
// pool (framepool.js), which makes frames ahead of need a slice per rendered frame; buildFrame runs it through in one go.
export function* frameSteps(def, pal, type, horror, extraOpts) {
  const m = new Mech(def.lo, pal, { scale: def.scale, sleeper: true, capless: !!(def.boss || def.elite), defer: true, ...(def.holo ? { mat: holoMat(1.4), noWires: true, noShadow: true } : {}), ...(extraOpts || {}) });
  yield* m.buildSteps();
  if ((def.boss || def.elite) && !def.holo) { yield; }
  if ((def.boss || def.elite) && !def.holo) { try { yield* dressRankSteps(m, type, def, horror); } catch (e) { report('enemies:dressRank', e); /* decoration only */ } }
  return m;
}
// The roll that turns an ordinary arrival into its elite variant (opts.plain: no roll, or it has been made already).
export const eliteRoll = (game, type, opts) => !opts.plain && !opts.goal && !!ENEMY_DEFS['x_' + type] && game.tier >= 2 && Math.random() < 0.04 + game.tier * 0.012;
export function buildFrame(def, pal, type, horror, extraOpts) { const it = frameSteps(def, pal, type, horror, extraOpts); for (;;) { const r = it.next(); if (r.done) return r.value; } }

export class Enemy {
  /** @type {string | undefined} */ rtype;
  /** @type {boolean | undefined} */ boarder;
  /** @type {boolean | undefined} */ noSquad;
  /** @type {number | undefined} */ gyHold;
  /** @type {any} */ called;
  /** @type {number | undefined} */ px0;
  /** @type {number | undefined} */ pz0;
  /** @type {number | undefined} */ idleT;
  /** @type {boolean | undefined} */ round;
  /** @type {number | undefined} */ markT;
  /** @type {number | undefined} */ burnT;
  /** @type {number | undefined} */ burnDps;
  /** @type {any} */ _st;
  /** @type {any} */ _role;
  /** @type {any} */ _fm;
  /** @type {any} */ _ctrl;
  /** @type {any} */ _arm;
  /** @type {any} */ _entry;
  /** @type {number | undefined} */ _faults;
  /** @type {number | undefined} */ sporeAt;
  /** @type {string | undefined} */ role;
  /** @type {number} */ _rushT = 0;
  /** @type {number | undefined} */ _rushSay;
  /** @type {boolean | undefined} */ _mvBreak;
  /** @type {boolean | undefined} */ isLead;
  /** @type {boolean | undefined} */ braced;
  /** @type {number | undefined} */ cmdUntil;
  /** @type {number | undefined} */ _leadRate;
  /** @type {boolean | undefined} */ _enraged;
  /** @type {number | undefined} */ _aegisUntil;
  /** @type {number | undefined} */ _aegisK;
  /** @type {number | undefined} */ _chordBeatAt;
  /** @type {number | undefined} */ _flakN;
  /** @type {number | undefined} */ _hvN;
  /** @type {number | undefined} */ _shN;
  /** @type {number | undefined} */ _wdN;

  /** @param {any} game @param {string} type @param {number} x @param {number} z @param {HP.EnemyOpts} [opts] */
  constructor(game, type, x, z, opts = {}) {
    // now and then a frame arrives as its elite variant; later missions see more of them
    if (eliteRoll(game, type, opts)) type = 'x_' + type; // (an arrival that was announced has had this roll made already, so its frame could be made ready: framepool.js hold)
    const def = (this.def = ENEMY_DEFS[type]);
    this.game = game; this.type = def.base || type; /** @type {1} */ this.team = 1;
    this.x = x; this.z = z; this.y = 0; this.gy = 0; this.vx = 0; this.vz = 0;
    this.radius = def.radius;
    const tier = game.tier;
    // sturdier frames (data/tough.js): more hull, and a little less sting to pay for the longer stay. Helpers called in by a boss
    // or a courier (opts.soft) get only part of it: they are there to be cleared, not to shield what the fight is about.
    this.soft = !!opts.soft;
    const lf = liftOf(type, def), tk0 = toughOf(type, def, true) * (opts.called ? 1 + (lf - 1) * TOUGH.liftCalled : lf), tk = opts.soft ? 1 + (toughOf(type, def, true) - 1) * TOUGH.soft : tk0; // (a boss's summoned helper: a share of the first pass only; a mini-boss's called escort: a share of the second, data/tough.js)
    this.maxHp = this.hp = def.hp * tk * (def.boss ? 1 + tier * 0.05 : 1 + tier * 0.08) * (opts.hpMul || 1);
    this.dmgMul = (1 + tier * 0.045) * (opts.dmgMul || 1) * ((game.diff && game.diff.dmg) || 1) * (tk > 1 ? TOUGH.dmg : TOUGH.off ? 1 : 2.2) * (ARMOUR.off || !(tk > 1) ? 1 : ARMOUR.hull[this.type] ? ARMOUR.dmg : ARMOUR.dmgAll) * (opts.soft || opts.called ? 1.25 : dmgLiftOf(type, def));
    this._mark = 0; // how many damage marks (75 / 50 / 25%) it has been driven past
    if (game.diff && game.diff.hp !== 1) this.maxHp = this.hp = this.maxHp * game.diff.hp;
    this.alive = true; this.untargetable = true;
    this.heading = Math.atan2(-x, -z); this.aim = this.heading;
    this.t = rand(10); this.cd = rand(0.6, 1.8); this.cd2 = rand(2, 4); this.cd3 = rand(4, 7);
    this.burst = 0; this.burstT = 0; this.side = 1;
    this.strafe = randSign(); this.strafeT = rand(1.5, 3.5);
    this.los = false; this.losT = rand(0.3);
    this.state = 'drop'; this.dropT = opts.noDrop ? 0 : 0.5; this.aimT = 0; this.lockAng = 0;
    this.kx = 0; this.kz = 0; this.orbit = rand(6.28); this.orbitR = rand(7.5, 11.5);
    this.tellT = 0; this.qcd = rand(2, 5); this.qT = 0; /** @type {string | null} */ this.qKind = null;
    this.bashT = 0; this.diveT = 0; this.fireT = 0; this.shownT = 0; this.reelT = 0; this.openUntil = 0;
    this.shredT = 0; this.weakT = 0; this.lockT = 0; this.slowT = 0; this.stunT = 0; this.blindT = 0;
    this.unfoldMul = 0; this._arrT = -1; this.spdK = 1; this.amx = 0; this.amz = 0; this.pop = 0;
    this._capD = 0; /** @type {number | undefined} */ this._capAt = undefined;
    /** @type {boolean | undefined} */ this.rival = undefined;
    /** @type {boolean} */ this.dummy = !!opts.dummy;
    /** @type {boolean} */ this._dummyFree = false;
    /** @type {any} */ this._rangeSpot = opts.range || null;
    /** @type {any} */ this.mini = null;
    /** @type {number | undefined} */ this.mcd = undefined;
    /** @type {number | undefined} */ this.hp0 = undefined;
    /** @type {any} */ this.bk = undefined;
    /** @type {any} */ this.mod = null;
    /** @type {HP.Squad | null} */ this.squad = null;
    /** @type {any} */ this.slot = null;
    /** @type {any} */ this.post = null;
    /** @type {any} */ this._rm = null;
    /** @type {any} */ this.beam = null;
    /** @type {any} */ this.mech = null;
    /** @type {any} */ this.mat = null;
    /** @type {any} */ this.model = null;
    /** @type {string | null} */ this.species = null;
    this.isBoss = !!def.boss; this.name = def.name;
    this.goal = opts.goal || null; // structure to attack instead of the player
    const horror = Theme.idx === 1;
    const pal = (this.pal = enemyPal(type, horror)); type = this.type;
    this.shotColor = horror ? 0xff5a2a : [0xff6aa8, 0xffb04a, 0x7ad8e8, 0xb48af0][type.length % 4];
    if (def.lo) {
      const m = (this.mech = (game.frames && game.frames.take(this, def)) || buildFrame(def, pal, type, horror)); // from the held-frame pool when one is ready (framepool.js): building one here costs a frame of play
      this.root = m.root;
      m.place(x, z, this.heading);
      m.onStep = (pos) => { if (def.radius > 1.2 || this.isLead) { game.fx.dust(pos.x, pos.z, 1, 0.32, 1); game.fx.footprint(pos.x, pos.z, this.heading, this.isLead ? 0.42 : 0.36); } };
      this.species = (this.def.fxSpecies !== undefined ? this.def.fxSpecies : null) || speciesOf(m.stats && m.stats.parts); // fxSpecies: keep a kind's shot effects when its body is swapped
    } else {
      this.mat = toonMat();
      const fp = { ...foodPal(pal), ...pal };
      const built = def.model === 'drone' ? buildDrone(fp, this.mat) : def.model === 'roller' ? buildRoller(fp, this.mat) : buildTurret(fp, this.mat);
      if (horror) { this.mat.userData.rim.value = 1.5; this.mat.userData.rimColor.value.set(0xff78dc); } // the Chorus's pink, as on held frames
      this.mat.userData.char.value = 0.5; this.mat.userData.dmgColor.value.set(horror ? 0x100e12 : 0x6a3a22);
      this.model = built; this.root = built.group; this.root.rotation.order = 'YXZ';
      if (def.scale) this.root.scale.setScalar(def.scale);
    }
    if (def.arch) { try { archInit(this, opts); } catch (err) { report('enemies:arch:' + type, err); } }
    game.scene.add(this.root);
    if (this.dropT > 0) { this.y = 16; this._pose(0); }
    else { this.state = 'fight'; this.untargetable = false; this._pose(0); }
    if (game.tactics) game.tactics.onSpawn(this, opts); // squad, role and (now and then) a modifier
    if (game.remains && game.remains.want) game.remains.want(this, enemyPal(this.type, false)); // war layer: its kind's remains are built ahead, in slices, so a defeat builds nothing (remains.js)
  }

  // Market: the frame has stopped, so the sleeper inside wakes. It steps back from its plate, yawns, stretches, and sits down;
  // then it is off home. Runs on the effects clock after this hostile has left the roster, so it stops when the game is paused.
  _wakeUp() {
    const g = this.game, fx = g.fx, m = this.mech, r = this.radius;
    if (!fx || !fx.later || !m.wakeSit || !m.root.parent) { m.dispose(); return; }
    const st = { x: this.x, z: this.z, y: this.gy || 0, gy: this.gy || 0, heading: this.heading, aim: this.aim, vx: 0, vz: 0, alert: false, aimDist: 12 };
    const x0 = this.x, z0 = this.z, bx = -Math.sin(this.aim) * r * 1.1, bz = -Math.cos(this.aim) * r * 1.1;
    if (m.mat.emissive) m.mat.emissive.setScalar(0); m.flash = 0; if (m.setDamage) m.setDamage(1);
    m.wakeSit(this.isBoss ? 3.4 : 2.8);
    let last = performance.now(), t = 0;
    const vw = { x: this.x, z: this.z, y: 0, gy: 0, radius: r, mech: m };
    const tick = () => {
      if (!m.root.parent) return;
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const k = Math.min(1, t / 0.45), e = k * k * (3 - 2 * k), v = k < 1 ? (6 * k * (1 - k)) / 0.45 : 0;
      st.x = x0 + bx * e; st.z = z0 + bz * e; st.vx = bx * v; st.vz = bz * v;
      vw.x = st.x; vw.z = st.z; vw.gy = st.y; m.off = offScreen(g, vw); // out of the picture, the sitting-down rig rests five frames in six like any other (view.js)
      let done = true; try { done = m.wakeTick(dt, st); } catch (err) { done = true; }
      if (done || fx.sched.length >= 150) { if (g.tactics) { try { g.tactics.onWake(this, st); } catch (err) { report('enemies:onWake', err); /* a wave goodbye is optional */ } } if (fx.dust) fx.dust(st.x, st.z, 5, 0.5, 2); if (fx._hearts) fx._hearts(st.x, 1.6, st.z, 2); m.dispose(); return; }
      fx.later(0, tick);
    };
    fx.later(0, tick);
  }

  knock(vx, vz) {
    if (!(this.def.speed > 0) || this.isBoss || guarded(this)) return; // (still arriving: it cannot be shoved, arrival.js)
    const k = this.game.fx.knockBudget(Math.hypot(vx, vz), this) * shoveK(this);
    this.kx += vx * k; this.kz += vz * k;
    const l = Math.hypot(this.kx, this.kz); if (l > 20) { this.kx *= 20 / l; this.kz *= 20 / l; }
  }

  // A readable wind-up before an attack. Each kind of hostile has its own cue; returns the delay to wait.
  _tell(T) {
    const g = this.game, fx = g.fx, war = Theme.idx, c = war ? 0xff4030 : 0xff8ab8;
    this.tellT = T;
    if (this.mech) this.mech.flash = 0.35;
    switch (this.def.ai) {
      case 'heavy': fx.ring(this.x, this.z, 3.2, 0.5, T, c, 1.8, 0.2, false); g.audio.play('charge', { dur: T, vol: 0.3 }); break;
      case 'turret': { const a = this.aim; fx.beam(this.x, 1.6, this.z, this.x + Math.sin(a) * 22, 1.6, this.z + Math.cos(a) * 22, c, 0.05, T, 1.6); g.audio.play('beep', { pitch: 2, vol: 0.25 }); break; }
      case 'flamer': for (let i = 0; i < 6; i++) fx.lit.spawn(this.x + Math.sin(this.aim) * 1.6 + rand(-0.3, 0.3), 1.6, this.z + Math.cos(this.aim) * 1.6 + rand(-0.3, 0.3), Math.sin(this.aim) * 2, rand(0.5, 1.5), Math.cos(this.aim) * 2, 0.5, 0.2, 0.5, war ? 0x2a282e : 0xffffff, war ? 0x121114 : 0xffe0e0, -0.3, 1.5); g.audio.play('vent', { vol: 0.3, pitch: 1.4 }); break;
      default: fx.ring(this.x, this.z, 1.6, 0.3, T, c, 1.6, 2.2); if (!(g.tactics && g.tactics.cue(this, 'attack'))) g.audio.play('beep', { pitch: 1.4 + this.def.radius * 0.3, vol: 0.18 });
    }
    return T;
  }

  // What makes each kind of hostile behave like itself, beyond how it shoots. Each one is announced before it lands.
  _quirk(dt, tgt, dist, active) {
    const g = this.game, fx = g.fx, pl = g.player, war = Theme.idx, c = war ? 0xff4030 : 0xff8ab8;
    const ux = (tgt.x - this.x) / dist, uz = (tgt.z - this.z) / dist;
    this.qcd -= dt;
    if (this.qT > 0) { // a wound-up move lands
      this.qT -= dt; this.tellT = Math.max(this.tellT, this.qT);
      if (this.qT > 0) return;
      switch (this.qKind) {
        case 'stomp': g.explode(this.x, this.z, 5, 30 * this.dmgMul, 1, { noFx: true }); impact(g, this.x, this.z, this.radius * 1.3, { noShake: true, quiet: true }); fx.ring(this.x, this.z, 0.6, 5, 0.3, c, 2); fx.dust(this.x, this.z, 12, 0.6, 5); fx.shake(0.3); fx.splat(this.x, this.z, 1.4); g.audio.play('land'); break;
        case 'bash': this.kx += ux * 17; this.kz += uz * 17; this.bashT = 0.35; g.audio.play('dash', { vol: 0.5 }); break;
        case 'dive': this.kx += ux * 19; this.kz += uz * 19; this.diveT = 0.5; g.audio.play('dash', { vol: 0.4, pitch: 1.6 }); break;
        case 'launch': if (!(g.swarm && g.swarm.release && g.swarm.release(this, 4) >= 0)) g.spawnGroup([['swarm', 4]], { near: this }); break;
      }
      return;
    }
    if (this.bashT > 0) { this.bashT -= dt; if (dist < this.radius + tgt.radius + 0.8) { this.bashT = 0; g.damage(tgt, 22 * this.dmgMul, { x: tgt.x, z: tgt.z, y: 1.5, dx: ux, dz: uz, kind: 'ram' }); if (tgt.isPlayer) { tgt.vx += ux * 12; tgt.vz += uz * 12; } fx.shake(0.2); } }
    if (this.diveT > 0) { this.diveT -= dt; if (dist < this.radius + tgt.radius + 0.5) { this.diveT = 0; g.damage(tgt, 9 * this.dmgMul, { x: tgt.x, z: tgt.z, y: 1.8, dx: ux, dz: uz, kind: 'ram' }); } }
    if (!active) return;
    const go = (kind, T) => { this.qKind = kind; this.qT = T; this._tell(T); };
    switch (this.def.ai) {
      case 'grunt': { // jukes diagonally inward when you draw a bead on it at range
        if (this.qcd > 0 || !tgt.isPlayer || dist > 24) break;
        if (Math.abs(angDiff(pl.aim, Math.atan2(-ux, -uz))) < 0.12) { this.qcd = rand(2.2, 3.6); const fwd = dist > 7 ? 7 : 0; this.kx += -uz * this.strafe * 9 + ux * fwd; this.kz += ux * this.strafe * 9 + uz * fwd; fx.dust(this.x, this.z, 4, 0.4, 2.5); if (this.mech) this.mech.sq = 0.14; }
        break;
      }
      case 'flak': if (this.qcd <= 0 && dist > 8.5 && dist < 17 && this.los) { this.qcd = 3.2; this.kx += ux * 15; this.kz += uz * 15; fx.dust(this.x, this.z, 5, 0.4, 3); g.audio.play('dash', { vol: 0.35, pitch: 1.3 }); } break; // hops in to close the gap
      case 'heavy': if (this.qcd <= 0 && dist < 6) { this.qcd = 5; go('stomp', 0.8); fx.telegraph(this.x, this.z, 5, 0.8, c); } break; // stamps when crowded
      case 'shield': if (this.qcd <= 0 && dist < 9.5 && dist > 2.4 && this.los) { this.qcd = 4.0; go('bash', 0.55); } break; // lowers the tray and charges
      case 'medic': if (dist < 9) { this.kx -= ux * 26 * dt; this.kz -= uz * 26 * dt; } break; // keeps its distance
      case 'drone': if (this.qcd <= 0 && dist < 13 && dist > 5) { this.qcd = rand(4, 6); go('dive', 0.4); } break; // swoops through you
      case 'bomber': if (this.qcd <= 0 && dist < 8) { this.qcd = 3.5; this.kx -= ux * 11; this.kz -= uz * 11; fx.dust(this.x, this.z, 4, 0.4, 2.5); } break; // backs off to throwing range
      case 'sniper': if (this.qcd <= 0 && dist < 9) { this.qcd = 4; this.kx += (-uz * this.strafe - ux) * 9; this.kz += (ux * this.strafe - uz) * 9; fx.dust(this.x, this.z, 4, 0.4, 2.5); } break; // relocates when pressed
      case 'rusher': if (dist < 9 && (this.beepT = (this.beepT || 0) - dt) <= 0) { this.beepT = 0.08 + dist * 0.05; this.tellT = Math.max(this.tellT, 0.06); g.audio.playAt('lock', this.x, this.z, { pitch: 1.8 - dist * 0.08, vol: 0.16 }); } break; // ticks faster the closer it gets
      case 'carrier': if (!this._launched && this.hp < this.maxHp * 0.5) { this._launched = true; go('launch', 0.7); g.floatText(this.x, 4, this.z, war ? 'EMERGENCY LAUNCH' : 'Chicks, go!', 'warn'); } break;
    }
  }

  /** @param {number} d @param {HP.DamageInfo} [info] */
  takeDamage(d, info = {}) {
    const raw = d; // the hit as it was fired: its class (light, heavy, area, beam) is read from this
    if (this.shredT > 0) d *= 1.3;
    if (this.reelT > (this.game.time || 0)) d *= TOUGH.openMul; // just driven past a damage mark: it is reeling, and open
    if (this.openUntil > (this.game.time || 0)) d *= 1.6; // a boss with a cut trunk line is wide open for a few seconds (bossphase.js trunkSevered)
    if (this.unfoldMul) { if (guarded(this)) return this.alive ? glance(this, info) : 0; if (this.isBoss) d *= this.unfoldMul; } // still arriving: the hit glances off (arrival.js); a boss keeps its unfold factor
    if (this.def.mini && this.alive) { // a guard cannot be deleted before it acts: at most a tenth of its hull a second gets through at full value
      const now = this.game.time || 0; if (now - (this._capAt ?? -9) >= 1) { this._capAt = now; this._capD = 0; }
      const room = this.maxHp * MINI_CAP - this._capD; if (d > room) d = Math.max(room, 0) + (d - Math.max(room, 0)) * 0.15; this._capD += d;
    }
    // A bodyguard's screen, a linked wall's plate, armour and a squad-mate's ward multiply from here: together they never take
    // more than ARMOUR.floor allows. A modifier's own rule (a bubble that soaks one hit, a bolted-on plate) is left as it was.
    const pre0 = d;
    d = moveDamage(this, d, info);
    const m0 = d;
    if (this.mod && this.alive && !this.untargetable && this.game.tactics) d = this.game.tactics.mods.damage(this, d, info);
    const pre = pre0 * (m0 > 0 ? d / m0 : 1);
    if (this.def.arch) d = archDamage(this, d, info);
    if (!this.alive || this.untargetable) return 0;
    // Where it was hit, what with, and the guard that goes first: plated fronts, soft backs, the bulwark's front, armour type
    // against the hit's class (armour.js; numbers in data/tough.js ARMOUR). Never less than about half of a hit gets through.
    d = armourIntake(this, d, info, raw);
    if (this.squad && this.game.tactics && this.game.tactics.intake) d = this.game.tactics.intake(this, d, info); // a squad-mate's ward (formations.js)
    if (!ARMOUR.off && d > 0 && d < pre * ARMOUR.floor) d = pre * ARMOUR.floor; // no hostile is immune to any weapon: about half at the worst
    this.hp -= d;
    this.lastHitK = info.kind || (info.dx === undefined || d > this.maxHp * 0.45 ? 'blast' : 'shot'); // how it was hit last decides how its remains lie
    const hf = this.hp / this.maxHp;
    if (this.mech) { this.mech.flash = 0.55; this.mech.setDamage(hf); if (info.dx !== undefined) this.mech.hit(info.dx, info.dz || 0, d); else this.mech.sq = Math.min(0.16, (this.mech.sq || 0) + 0.03); this.lastDx = info.dx || 0; this.lastDz = info.dz || 0; } else { this.pop = 0.3; this.mat.emissive.setScalar(0.8); this.mat.userData.damage.value = hf < 0.3 ? 1 : hf < 0.6 ? 0.5 : 0; }
    if (info.dx !== undefined && !this.isBoss) this.knock(info.dx * Math.min(6, d * 0.05), (info.dz || 0) * Math.min(6, d * 0.05));
    if (this.isBoss) bossPhase(this, this.game);
    this.shownT = 2.4; // its hull pips show while it is being worked on (hpbars.js)
    if (this.hp > 0 && !this.isBoss && !this.def.swarm && !this.def.holo) {
      this._worn(d, info);
      // poked from afar: front-line and melee frames surge forward to close the gap instead of letting themselves be kited
      const pl = this.game.player;
      if (pl && pl.alive && this.def.speed > 0 && this.role !== 'ranged' && this.role !== 'support' && !(this.slot && this.squad && !this.squad.broken) && !/^(sniper|artillery|bomber|medic|carrier|turret)$/.test(this.def.ai) && Math.hypot(pl.x - this.x, pl.z - this.z) > 16.5) {
        const was = this._rushT > 0; this._rushT = 2.8;
        if (this.mcd !== undefined && this.mcd > 0.7) this.mcd *= 0.72;
        if (!was && (this.game.time || 0) - (this._rushSay ?? -9) > 7) { this._rushSay = this.game.time || 0; this.game.floatText(this.x, 3.8, this.z, Theme.idx ? 'CLOSING IN' : 'Coming right over!', 'warn'); this.game.fx.dust(this.x, this.z, 4, 0.4, 2); }
      }
    }
    if (this.hp <= 0) this.die();
    return d;
  }

  // A sturdier frame has to show the work being done on it. Each mark it is driven past (75 / 50 / 25%) is a break: bits fly,
  // it reels and is open for a moment; a single heavy hit makes it flinch. Marks that have gone leave it smoking and sparking.
  _worn(d, info) {
    const g = this.game, fx = g.fx, war = Theme.idx === 1, hf = this.hp / this.maxHp, r = this.radius, M = TOUGH.marks;
    const hx = info.x ?? this.x, hz = info.z ?? this.z, dx = info.dx || 0, dz = info.dz || 0;
    let broke = 0;
    while (this._mark < M.length && hf <= M[this._mark]) { this._mark++; broke++; }
    if (broke) {
      const n = this._mark, big = r > 1.25;
      this.reelT = (g.time || 0) + TOUGH.open;
      if (this.def.speed > 0) control(this, 'stagger', TOUGH.reel * (big ? 0.6 : 1));
      if (this.mech) { this.mech.flash = 1; this.mech.sq = Math.min(0.24, (this.mech.sq || 0) + 0.1); }
      const cols = war ? [0x3a4048, 0x7c8694, this.pal ? this.pal.A || 0x9aa3b2 : 0x9aa3b2] : [0xfff2d8, 0xf2c48a, 0xe8a8b8];
      fx.debris(hx, 1.3 + r * 0.5, hz, 5 + n * 3, cols, 7 + n * 1.5);
      if (this.mech && this.mech.shed) this.mech.shed(n, fx); // the plates and add-ons that come off at this mark leave the model (mech/bake.js)
      fx.sparks(hx, 1.4 + r * 0.4, hz, 8 + n * 4, war ? 0xffb050 : 0xfff6c8, 10, dx, dz);
      fx.smoke(this.x, 1.6 + r * 0.5, this.z, 2 + n, 0.5 + r * 0.25, war ? 0x2a2c30 : 0xfff4e6);
      fx.ring(this.x, this.z, r * 0.5, r * (1.5 + n * 0.25), 0.2, war ? 0xff9a40 : 0xffffff, 1.6, 2);
      g.audio.play('break', { vol: 0.45 + n * 0.14, pitch: 1.2 - n * 0.12, x: this.x, z: this.z });
      if (g.hitstop) g.hitstop(0.016 + n * 0.004);
      this.knock(dx * (3 + n), dz * (3 + n));
    } else if (d > this.maxHp * TOUGH.flinch) { // one heavy hit: a flinch, no break
      if (this.def.speed > 0) control(this, 'flinch', 0.1);
      if (this.mech) this.mech.sq = Math.min(0.2, (this.mech.sq || 0) + 0.06);
      fx.sparks(hx, 1.4 + r * 0.4, hz, 6, war ? 0xffb050 : 0xfff6c8, 9, dx, dz);
      g.audio.play('crit', { vol: 0.35, x: this.x, z: this.z });
    }
  }
  // lingering damage: past the second mark it smokes, past the third it spits sparks too
  _wornTick(dt) {
    if (this._mark < 2 || !this.alive) return;
    if ((this._smkT = (this._smkT || 0) - dt) > 0) return;
    const last = this._mark > 2, fx = this.game.fx, war = Theme.idx === 1, r = this.radius;
    this._smkT = last ? 0.3 : 0.7;
    fx.smoke(this.x + (Math.random() - 0.5) * r, 1.5 + r * 0.6, this.z + (Math.random() - 0.5) * r, 1, 0.4 + r * 0.2, war ? 0x26282c : 0xfff4e6);
    if (last && Math.random() < 0.5) fx.sparks(this.x, 1.3 + r * 0.4, this.z, 3, war ? 0xffb050 : 0xfff0b0, 6);
  }

  die(silent) {
    if (!this.alive) return;
    const g = this.game, fx = g.fx;
    this.alive = false;
    archDeath(this, silent);
    if (this.beam) { this.beam.release(); this.beam = null; }
    const r = this.radius;
    if (this.def.holo) { fx.sparks(this.x, 1.5, this.z, 18, 0x2ee6ff, 9); fx.ring(this.x, this.z, 0.4, 2.5, 0.25, 0x2ee6ff, 2); }
    else {
      // a sleeper about to wake gets a smaller puff, out in front over its plate, so the yawn and the sit are not hidden behind it
      const wk = !!(this.mech && !g.horror && g.zones), fxo = wk ? r * 0.8 : 0;
      // war layer: the blast is small, high and on the far side of the frame, so the split and the spill are seen happening
      const rp0 = g.remains && this.type !== 'swarm' ? g.remains.plan(this) : null;
      if (rp0) { fx.sparks(this.x, this.y + 1.2 + r * 0.5, this.z, 8, 0xffd27a, 9); fx.debris(this.x - rp0.sx * r * 0.6, this.y + 1.4 + r * 0.6, this.z - rp0.sz * r * 0.6, 5, [this.pal.A, this.pal.M, this.pal.B], 7); } // no fireball: the hull stands a moment, bulges and splits, and that is the show (see remains.js)
      else fx.explosion(this.x + Math.sin(this.aim) * fxo, this.y + 1.2, this.z + Math.cos(this.aim) * fxo, wk ? 0.7 + r * 0.55 : 1.3 + r * 1.3, { debris: [this.pal.A, this.pal.M, this.pal.B] });
      g.audio.playAt('explode', this.x, this.z, { size: rp0 ? r * 0.5 : r, vol: silent ? 0.4 : rp0 ? 0.45 : 1 });
      if (!silent) g.audio.playAt('death', this.x, this.z, { vol: 0.6, pitch: 1.3 - r * 0.25 });
      if (g.remains && this.type !== 'swarm') fx.decal(this.x + rand(-0.5, 0.5), this.z + rand(-0.5, 0.5), r * rand(0.9, 1.2), 0x160606); else fx.wreck(this.x, this.z, r); // what is left behind must not be hidden under a fire
      if (this.isBoss) { if (rp0) for (let i = 0; i < 4; i++) fx.explosion(this.x - rp0.sx * rand(1.5, 4) + rand(-3, 3), rand(3, 5), this.z - rp0.sz * rand(1.5, 4) + rand(-3, 3), rand(1.2, 2.2)); else for (let i = 0; i < 6; i++) fx.explosion(this.x + rand(-3, 3), rand(1, 3), this.z + rand(-3, 3), rand(2, 4)); g.hitstop(0.25); g.px.fx.flash = 0.5; if (!silent && this === g.boss) { g.flipAt = { x: this.x, z: this.z }; if (g.cine) g.cine.onBossDeath(this); } }
      else if (r > 1.2) g.hitstop(0.05);
    }
    if (!silent && g.player && g.player.onKill) g.player.onKill(this);
    if (!silent) { g.stats.kills++; const v = this.def.scrap * (1 + g.tier * 0.06) * armourBounty(this) * (this.soft ? 1 : payOf(this.type, this.def)); if (this.mech && !g.horror && !this.def.holo && g.zones) this._dishV = v; else { const rp = g.remains && !this.def.holo && (this.mech || this.def.model !== 'drone' || this.type === 'drone') ? (this._rm || g.remains.plan(this)) : null; g.dropScrap(rp ? rp.dx : this.x, rp ? rp.dz : this.z, v); } }
    if (g.tactics) g.tactics.onDeath(this);
    g.onEnemyDeath(this);
    if (this.mech && !this.def.holo && !g.horror && g.zones) { g.zones.dish(this, this._dishV || 0); this._wakeUp(); }
    else if (this.mech && !this.def.holo && g.remains && (this.palFood = enemyPal(this.type, false))) g.remains.addMech(this, this.lastDx || 0, this.lastDz || 0); // war layer: the husk stays, split open
    else if (this.mech && !this.def.holo && g.wrecks) this.mech.shatter(g, this.lastDx || 0, this.lastDz || 0);
    else if (this.mech) this.mech.dispose();
    else if (g.remains && !this.def.holo && this.type !== 'swarm' && this.mat && this.mat.userData && this.mat.userData.damage) g.remains.addSimple(this.root, this.mat, { x: this.x, y: this.gy || 0, z: this.z, r: this.radius, aim: this.aim || 0, small: true, recipe: this.def.model, pal: enemyPal(this.type, false), plan: this._rm, tall: false });
    else { this.root.traverse((/** @type {any} */ o) => o.geometry && o.geometry.dispose()); this.mat.dispose(); g.scene.remove(this.root); }
  }

  // For tests: start this hostile's signature move now.
  forceMove(key) { return forceMove(this, key); }

  // ---- helpers ----
  // Take one of the shared fire turns for `dur` seconds (FIRE.slots). False when none is free. A suppression lane (roles.js)
  // holds one for as long as it runs, so sustained fire is paid for out of the ordinary gunfire, never added to it.
  _fireTurn(dur) {
    const g = this.game, S = g._fireSlots || (g._fireSlots = []);
    for (let i = S.length - 1; i >= 0; i--) if (S[i] <= g.time) S.splice(i, 1);
    if (S.length >= FIRE.slots + (g.tier > 5 ? 1 : 0)) return false;
    S.push(g.time + dur); this.fireT = g.time + dur; return true;
  }
  /** @param {number} ang @param {Record<string, any>} [o] */
  shoot(ang, o = {}) {
    if (this.lockT > 0) return;
    const g = this.game;
    if (!this.isBoss && g.tactics && g.tactics.quiet && g.tactics.quiet(this, ang, o)) return; // seam (cmb-squads, bosscover.js): during a boss fight an ordinary hostile fires no unmarked bullet; a marked lane is laid in its place now and then
    let x = this.x, y = 1.6, z = this.z, sd = o.side ?? 1;
    if (this.mech) { this.side = -this.side; sd = o.side ?? this.side; const m = this.mech.muzzle(sd, _v); x = m.x; y = Math.max(1.3, m.y); z = m.z; this.mech.kick(sd, 0.6); }
    else { x += Math.sin(ang) * this.radius; z += Math.cos(ang) * this.radius; y = this.def.fly ? 1.7 : 1.5; }
    if (!this.def.fly) { const qx = x - this.x, qz = z - this.z, q = Math.hypot(qx, qz); if (q > 0.5) { const h = g.world.rayHit(this.x, this.z, qx / q, qz / q, q + 0.25); if (h < q + 0.25) { const k = Math.max(0.3, h - 0.3) / q; x = this.x + qx * k; z = this.z + qz * k; } } } // never fire from the far side of a wall
    if (this.species && (this.spN = (this.spN || 0) + 1) % 2 === 0) speciesFx(g.fx, this.species, x, y, z, Math.sin(ang), Math.cos(ang), 1);
    const eo = epShotOpts(this, sd, o, x, y, z);
    g.proj.spawn({ team: 1, kind: 'bullet', x, y, z, ang, species: this.species, speed: 16, life: 2.2, color: this.shotColor, wid: 0.34, len: 0.5, r: 0.26, k: 2.2, ...eo, dmg: (eo.dmg ?? 8) * this.dmgMul * ((this.cmdUntil || 0) > g.time ? 1.16 : 1) * (this.weakT > 0 ? 0.6 : 1) });
    g.fx.muzzle(x, y, z, ang, eo.color || this.shotColor, 0.7);
    g.audio.playAt('eshot', x, z, { pitch: o.pitch ?? 1, vol: 0.6 });
  }

  _move(dt, mx, mz, speedK = 1) {
    const def = this.def, g = this.game;
    const sp = def.speed * speedK * (this.spdK || 1) * ((this.cmdUntil || 0) > g.time && !this.braced ? 1.14 : 1) * (this._rushT > 0 ? 1.35 : 1) * (this.slowT > 0 ? slowMul(this, 0.45) : 1);
    const tvx = mx * sp, tvz = mz * sp;
    const k = 1 - Math.exp(-(def.fly ? 3 : 6) * dt);
    this.vx += (tvx - this.vx) * k; this.vz += (tvz - this.vz) * k;
    this.kx = damp(this.kx, 0, 5, dt); this.kz = damp(this.kz, 0, 5, dt);
    this.x += (this.vx + this.kx) * dt; this.z += (this.vz + this.kz) * dt;
    if (def.fly) { const lim = g.world.half - 1; this.x = clamp(this.x, -lim, lim); this.z = clamp(this.z, -lim, lim); }
    else g.world.collide(this);
    if (Math.hypot(mx, mz) > 0.1) this.heading += clamp(angDiff(this.heading, Math.atan2(mx, mz)), -6 * dt, 6 * dt);
  }

  // Direction toward the target, routed around obstacles when there is no line of sight.
  _approach(tx, tz, out) {
    const g = this.game;
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz) || 1;
    if (!this.def.fly && !this.goal && g.structs && g.structs.climb && g.structs.climb(this, tx, tz, out)) return d; // the player is up on a bridge: use the ramp
    if (!this.def.fly && (!this.los || d > 14)) {
      const flow = this.goal ? this.goal.flow || g.goalFlow : g.flow;
      if (flow && g.world.flowDir(flow, this.x, this.z, out)) return d;
    }
    out.x = dx / d; out.z = dz / d;
    return d;
  }

  _pose(dt) {
    { const fx = this.game.fx, top = this.def.fly ? 3.5 : this.mech ? (this.mech.height || 2.6) * (this.def.scale || 1) + 0.9 : 2.3; if (this.state !== 'drop') { const n = fx.statusIcons(this, top + this.y); if (this.tellT > 0) { this.tellT -= dt; fx.icon('warn', this.x, top + this.y + (n ? 0.5 : 0), this.z, 1.2); } } }
    if (this.mech && !this._arc && !this.def.holo) { this._arc = true; this.mech.addRearArc(); }
    if (this.mech && !Theme.idx) { this.hp0 = this.hp0 || this.hp; this.mech.coreK = (this.mech.coreBase || 1) * (1 + clamp(1 - this.hp / this.hp0, 0, 1) * 0.32); if (!this._full && !this.def.holo) { this._full = true; this.mech.addFullness(); } this.mech.setFullness(clamp(1 - this.hp / this.hp0, 0, 1)); } // market guests visibly fill up
    if (this.mech && !this.isBoss) { const m = this.mech, off = this.game.state === 'play' && offScreen(this.game, this); if (off && !m.off) m._lodN = (Math.random() * 6) | 0; m.off = off; } // well out of the picture (view.js): its rig rests five frames in six; what it does in the fight is untouched
    if (this.mech) this.mech.update(dt, { x: this.x, z: this.z, y: this.y + (this.gy || 0), gy: this.gy || 0, heading: this.heading, aim: this.aim, vx: this.vx, vz: this.vz, alert: this.state !== 'drop', aimDist: 12 });
    else {
      const m = this.model;
      this.root.position.set(this.x, this.y + (this.gy || 0), this.z);
      if (this.def.model === 'drone') {
        this.root.position.y = this.y + 2.3 + Math.sin(this.t * 4) * 0.2;
        this.root.rotation.y = this.aim;
        this.root.rotation.z = clamp(-this.vx * 0.03, -0.4, 0.4);
        { const sp = Math.hypot(this.vx, this.vz), fwd = this.vx * Math.sin(this.aim) + this.vz * Math.cos(this.aim); this._px = damp(this._px || 0, clamp(fwd * 0.035, -0.3, 0.4), 8, dt); this.root.rotation.x = this._px + (this.tellT > 0 ? -0.25 : 0); for (const r of m.rotors) r.rotation.y += dt * (30 + sp * 3); } // noses down into a run, rears back before it fires
      } else if (this.def.model === 'roller') {
        this.root.rotation.y = this.heading;
        const sp = Math.hypot(this.vx, this.vz);
        m.ball.rotation.x += sp * dt / 0.7;
        if (m.ring) { m.ring.rotation.y -= dt * (1.2 + sp * 0.5) * (Theme.idx ? 1 : 0.15); m.ring.rotation.z = Math.sin(this.t * 7) * Math.min(0.12, sp * 0.012); m.ball.position.y = 0.72 + Math.abs(Math.sin(this.t * 9)) * Math.min(0.12, sp * 0.012); } // the ring stays level and turns; the ball bounces in it
      } else {
        m.head.rotation.y = this.aim;
        if (m.dish) m.dish.rotation.y += dt * (this.tellT > 0 ? 9 : 2.2);
        this._rk = damp(this._rk || 0, this.tellT > 0 ? 1 : 0, 10, dt); m.head.rotation.x = -this._rk * 0.1; m.head.position.y = 1.2 + Math.sin(this.t * 2.4) * 0.015 - this._rk * 0.05; // settles and tips back as it winds up
      }
      const e = this.mat.emissive;
      if (e.r > 0) e.setScalar(Math.max(0, e.r - dt * 6));
      if (this.pop > 0) { this.pop = Math.max(0, this.pop - dt * 3); const k = this.def.scale || 1; this.root.scale.set(k * (1 + this.pop), k * (1 - this.pop * 0.7), k * (1 + this.pop)); }
    }
  }

  update(dt) {
    if (!this.alive) return;
    const g = this.game, fx = g.fx;
    this.t += dt;
    if (this.unfoldMul > 0 || this._arrT >= 0) arriveTick(this, dt); // arrival protection: its clock, its sheen (arrival.js)
    if (this.state === 'drop') {
      this.dropT -= dt;
      this.y = Math.max(0, (this.dropT / 0.5) * 16);
      if (this.dropT <= 0) {
        this.y = 0; this.state = 'fight'; this.untargetable = false;
        impact(g, this.x, this.z, this.radius, { noScorch: true });
        if (this.radius > 1.2) { fx.shake(0.2); g.audio.playAt('land', this.x, this.z, { vol: 0.6 }); }
        if (this.mech && this.mech.walker) this.mech.walker.reset(this.mech.root);
      }
      this._pose(dt);
      return;
    }
    if (this.slowT > 0) this.slowT -= dt;
    if (this._rushT > 0) this._rushT -= dt;
    if (!Theme.idx && !this.dummy && this.mech && !this.def.holo && Math.random() < dt * 0.06) this.game.floatText(this.x, 3.5, this.z, ['Me first!', 'Is it ready?', 'So hungry!', 'Seconds!', 'Smells good!', 'One more!'][(Math.random() * 6) | 0], 'cozy');
    if (this.shredT > 0) this.shredT -= dt; if (this.weakT > 0) this.weakT -= dt; if (this.lockT > 0) this.lockT -= dt;
    if (this.shownT > 0) this.shownT -= dt; if (this._mark > 1) this._wornTick(dt);
    armourTick(this, dt); // guard refill and low-hull reactions (armour.js)
    if (this.stunT > 0) {
      if ((this._chordBeatAt || 0) > 0) epConductorInterrupt(g, this);
      this.stunT -= dt; this.vx *= 0.8; this.vz *= 0.8; this.burst = 0;
      if (this.kx || this.kz) { this.kx = damp(this.kx, 0, 5, dt); this.kz = damp(this.kz, 0, 5, dt); this.x += this.kx * dt; this.z += this.kz * dt; if (this.def.fly) { const lim = g.world.half - 1; this.x = clamp(this.x, -lim, lim); this.z = clamp(this.z, -lim, lim); } else g.world.collide(this); } // a knock still carries a stunned frame (a ram shell, a harpoon, a dash into a wall); it used to wait, frozen, until the stun ended
      if (this.state !== 'fight') this.state = 'fight';
      if (this.beam) { this.beam.release(); this.beam = null; }
      if (Math.random() < dt * 8) fx.glow.spawn(this.x + rand(-0.6, 0.6), 3 + rand(0.4), this.z + rand(-0.6, 0.6), rand(-1, 1), 0.4, rand(-1, 1), 0.4, 0.14, 0.03, 0xffffff, 0xffe37a, 0, 0, 0, 2);
      this._pose(dt);
      return;
    }
    if (this.dummy && !this._dummyFree) {
      if (this.kx || this.kz) { this.kx = damp(this.kx, 0, 5, dt); this.kz = damp(this.kz, 0, 5, dt); this.x += this.kx * dt; this.z += this.kz * dt; g.world.collide(this); }
      this.vx *= 0.8; this.vz *= 0.8; this.burst = 0;
      if (this.beam) { this.beam.release(); this.beam = null; }
      const pl0 = g.player; if (pl0) this.aim = this.heading = Math.atan2(pl0.x - this.x, pl0.z - this.z);
      this._pose(dt);
      return;
    }
    if (this.post && g.director && g.director.idle(this, dt)) return; // asleep at a post, walking a patrol beat, or heading home (director.js)
    let tgt = this.goal && this.goal.alive ? this.goal : (g.decoy && g.decoy.alive && !this.isBoss ? g.decoy : g.player);
    if (tgt === g.player && g.allies && !this.isBoss) { const al = g.allies.nearest(this.x, this.z, Math.hypot(g.player.x - this.x, g.player.z - this.z) * 0.7); if (al && al.y < 1) tgt = al; }
    if (this.squad && g.tactics) tgt = g.tactics.target(this, tgt); // a squad fights what its leader fights
    const pl = g.player;
    const dxp = tgt.x - this.x, dzp = tgt.z - this.z;
    const dist = Math.hypot(dxp, dzp) || 0.01;
    this.losT -= dt;
    if (this.losT <= 0) { this.losT = 0.25; this.los = (this.def.fly || tgt.riding || g.world.los(this.x, this.z, tgt.x, tgt.z)) && !(this.blindT > 0); } // a rider sits on top of the vehicle: its own hull must not hide them (the gun truck cut incoming damage to a seventh)
    const toAng = Math.atan2(dxp, dzp);
    if (this.unfoldMul > 0 && this.los && dist < (this.def.range || 18)) readyNow(this); // a walking arrival in reach of its target can fight back now: no longer protected
    const active = pl.alive && g.state === 'play' && !guarded(this); // still arriving: it cannot attack (arrival.js)
    this.strafeT -= dt;
    if (this.strafeT <= 0) { this.strafeT = rand(1.4, 3.6); this.strafe = -this.strafe; }
    // Guns are the lesser threat: gun cooldowns run slow, and only a few hostiles hold a fire turn at once.
    // The rest keep moving and wind up their marked moves (moves.js).
    { const fr = (GUNNER[this.def.ai] ? FIRE.rate : 1) * (this.isLead && this._leadRate ? this._leadRate : 1); this.cd -= dt * fr; this.cd2 -= dt * (this.isBoss ? fr : 1); this.cd3 -= dt; }
    if (TURNS[this.def.ai] && !this.isBoss && this.cd <= 0 && !(this.fireT > g.time)) {
      const S = g._fireSlots || (g._fireSlots = []);
      for (let i = S.length - 1; i >= 0; i--) if (S[i] <= g.time) S.splice(i, 1);
      if (S.length < FIRE.slots + (g.tier > 5 ? 1 : 0)) { S.push(g.time + FIRE.hold); this.fireT = g.time + FIRE.hold; }
      else this.cd = rand(0.25, 0.6);
    }
    // visibly failing below a third of its hull
    if (this.hp < this.maxHp * 0.33 && !this.def.holo && Math.random() < dt * 5) { fx.smoke(this.x + rand(-0.4, 0.4), 1.6 + (this.def.fly ? 1 : 0), this.z + rand(-0.4, 0.4), 1, 0.4); if (Math.random() < 0.4) fx.sparks(this.x, 1.8, this.z, 2, 0xffd27a, 4); }
    let mx = 0, mz = 0, aimRate = 5;
    const px_ = -dzp / dist * this.strafe, pz_ = dxp / dist * this.strafe; // perpendicular
    const range = this.def.range || 18;
    if (this.def.arch) { if (archTick(this, dt, tgt, dist, active)) { this._pose(dt); return; } mx = this.amx; mz = this.amz; } // the new kinds walk themselves (archetypes.js)
    // signature moves (moves.js): while one is winding up, landing or recovering, it has control
    if (roleTick(this, dt, tgt, dist, active)) { this._pose(dt); return; } // seam (roles workstream): the back line's jobs — siege, a suppression lane, the lancer's aim (roles.js)
    if (sigMove(this, dt, tgt, dist, active)) { this._pose(dt); return; }

    switch (this.def.ai) {
      case 'grunt': {
        if (!this.los || dist > 6.2) { this._approach(tgt.x, tgt.z, _d); const k = dist > 12 ? 1.18 : 1; mx = _d.x * k; mz = _d.z * k; }
        else if (dist < 2.8) { mx = -dxp / dist * 0.5 + px_ * 0.6; mz = -dzp / dist * 0.5 + pz_ * 0.6; }
        else { mx = dxp / dist * 0.35 + px_ * 0.7; mz = dzp / dist * 0.35 + pz_ * 0.7; }
        if (active && this.los && dist < range && this.cd <= 0 && this.burst <= 0) { this.burst = this.def.holo ? 1 : 2; this.burstT = this._tell(0.4); this.cd = this.def.holo ? rand(2.3, 3.2) : rand(1.8, 2.6); }
        if (this.burst > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.22; this.burst--; const pip = !this.def.holo && this.burst === 0; this.shoot(this.aim + rand(-0.05, 0.05), { dmg: this.def.holo ? 4.2 : 11.8, wid: 0.42, len: 0.6, r: 0.3, side: pip ? -1 : 1, stickPip: pip }); } } // (gun figures here and for the breach, siege, bulwark, purifier and sentry kinds sit 1-2% under their old round numbers: that pays for the charge each now tosses over cover when it has no line, moves.js TOSS)
        break;
      }
      case 'flak': {
        if (!this.los || dist > 5.0) { this._approach(tgt.x, tgt.z, _d); mx = _d.x * 1.16; mz = _d.z * 1.16; }
        else { mx = dxp / dist * 0.3 + px_ * 0.85; mz = dzp / dist * 0.3 + pz_ * 0.85; }
        if (active && this.los && dist < range && this.cd <= 0) {
          this.cd = rand(1.7, 2.4);
          const canSalvo = dist > 6.2 && ((this._flakN = (this._flakN || 0) + 1) % (this.def.elite ? 2 : 3) === 0);
          if (canSalvo && !(g.tactics && g.tactics.quiet && g.tactics.quiet(this, this.aim, { dmg: 16 }))) {
            this.side = -this.side;
            const m = this.mech ? this.mech.muzzle(this.side, _v) : _v.set(this.x, 1.5, this.z);
            if (this.mech) this.mech.kick(this.side, 0.8);
            epSpawnCanister(this, m.x, m.y, m.z, this.aim, 16 * this.dmgMul * (this.weakT > 0 ? 0.6 : 1));
          } else {
            for (let i = 0; i < 3; i++) this.shoot(this.aim + (i - 1) * 0.24 + rand(-0.03, 0.03), { dmg: 10.9, speed: 14, life: 1.0, side: this.side, wid: 0.44, len: 0.5, r: 0.32 });
          }
          g.audio.playAt('flak', this.x, this.z, { vol: 0.5 });
        }
        break;
      }
      case 'rusher': {
        this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z;
        if (Math.random() < dt * 14) fx.glow.spawn(this.x, 0.4, this.z, 0, 1, 0, 0.2, 0.2, 0.04, this.pal.G, this.pal.G, 0, 0, 0, 2);
        if (active && dist < this.radius + tgt.radius + 0.5) {
          g.explode(this.x, this.z, 3.2, 34 * this.dmgMul, 1, {});
          this.die(true); g.stats.kills++;
          return;
        }
        break;
      }
      case 'sniper': {
        aimRate = this.state === 'lock' ? 0 : 3.2;
        if (this.state === 'aim' || this.state === 'lock') {
          this.aimT -= dt;
          const m = this.mech.muzzle(1, _v);
          if (!this.beam) this.beam = fx.holdBeam(0xff3020, 1.6);
          const d2 = g.world.rayHit(m.x, m.z, Math.sin(this.aim), Math.cos(this.aim), 46);
          this.beam.set(m.x, m.y, m.z, m.x + Math.sin(this.aim) * d2, m.y, m.z + Math.cos(this.aim) * d2, this.state === 'lock' ? 0.12 : 0.05);
          if (this.state === 'aim' && this.aimT <= 0.3) this.state = 'lock';
          if (this.aimT <= 0) {
            this.beam.release(); this.beam = null;
            const res = g.hitscan(m.x, m.z, this.aim, 46, 1, { width: 0.35 });
            const ex = m.x + Math.sin(this.aim) * res.dist, ez = m.z + Math.cos(this.aim) * res.dist;
            for (const t of res.hits) g.damage(t, 40 * this.dmgMul, { x: t.x, z: t.z, y: m.y, dx: Math.sin(this.aim), dz: Math.cos(this.aim) });
            fx.beam(m.x, m.y, m.z, ex, m.y, ez, 0xffffff, 0.3, 0.18, 3); fx.beam(m.x, m.y, m.z, ex, m.y, ez, 0xff3020, 0.6, 0.3, 2);
            fx.sparks(ex, m.y, ez, 8, 0xff8060, 10);
            g.audio.playAt('rail', m.x, m.z, { vol: 0.6 });
            this.mech.kick(1, 1.5); this.mech.kick(-1, 1.5);
            this.state = 'fight'; this.cd = rand(2.4, 3.4);
          }
        } else {
          if (!this.los) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
          else if (dist < 15) { mx = -dxp / dist; mz = -dzp / dist; }
          else if (dist > 30) { mx = dxp / dist; mz = dzp / dist; }
          else { mx = px_ * 0.5; mz = pz_ * 0.5; }
          if (active && this.los && dist < 40 && this.cd <= 0 && Math.abs(angDiff(this.aim, toAng)) < 0.3) { this.state = 'aim'; this.aimT = 1.0; g.audio.playAt('charge', this.x, this.z, { dur: 0.9, vol: 0.5 }); }
        }
        break;
      }
      case 'heavy': {
        aimRate = 2.4;
        if (!this.los || dist > 9.5) { this._approach(tgt.x, tgt.z, _d); mx = _d.x * 1.12; mz = _d.z * 1.12; }
        if (active && this.los && dist < range) {
          if (this.cd <= 0 && Math.abs(angDiff(this.aim, toAng)) < 0.25) {
            this.cd = rand(2.6, 3.2);
            const useOrb = dist > 6.5 && ((this._hvN = (this._hvN || 0) + 1) % 2 === 0);
            if (useOrb && !(g.tactics && g.tactics.quiet && g.tactics.quiet(this, this.aim, { dmg: 29 }))) {
              const m = this.mech ? this.mech.muzzle(1, _v) : _v.set(this.x, 1.6, this.z);
              if (this.mech) this.mech.kick(1, 0.9);
              epSpawnSimmerOrb(this, m.x, m.y, m.z, this.aim, 28 * this.dmgMul * (this.weakT > 0 ? 0.6 : 1));
            } else {
              this.shoot(this.aim, { kind: 'shell', dmg: 29.5, aoe: 2.8, speed: 15, life: 2.2, wid: 0.5, len: 0.8, r: 0.4, side: 1, parryable: true });
            }
            g.audio.playAt('cannon', this.x, this.z, { vol: 0.6 }); fx.shake(0.1);
          }
          if (this.cd2 <= 0 && this.burst <= 0) { this.cd2 = rand(5.5, 7); this.burst = 4; this.burstT = this._tell(0.6); }
        }
        if (this.burst > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.18; this.burst--; this.shoot(this.aim + rand(-0.1, 0.1), { dmg: 12, speed: 19, side: -1, wid: 0.42, len: 0.6, r: 0.3 }); this.mech.spin(-1, 40); } }
        break;
      }
      case 'artillery': {
        aimRate = 3;
        if (dist < 16) { mx = -dxp / dist; mz = -dzp / dist; }
        else if (dist > 30 || (!this.los && dist > 22)) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        else { mx = px_ * 0.4; mz = pz_ * 0.4; }
        if (active && dist < range && this.cd <= 0) {
          this.cd = rand(2.9, 3.7);
          const p = this.mech.backPort(0, _v);
          let tx, tz;
          if (this.def.elite) {
            const lead = tgt === pl ? 0.9 : 0;
            tx = tgt.x + (pl.vx || 0) * lead + rand(-1, 1); tz = tgt.z + (pl.vz || 0) * lead + rand(-1, 1);
          } else {
            this._lobSide = -(this._lobSide || this.strafe || 1);
            const a0 = toAng + this._lobSide * rand(1.15, 1.95), rOff = rand(4.7, 5.6);
            tx = tgt.x + Math.sin(a0) * rOff; tz = tgt.z + Math.cos(a0) * rOff;
            for (const k of [0, 0.6, -0.6, 1.2, -1.2, 2.2]) { const cx = tgt.x + Math.sin(a0 + k) * rOff, cz = tgt.z + Math.cos(a0 + k) * rOff; if (g.world.inside(cx, cz)) { tx = cx; tz = cz; break; } }
          }
          const h = tele(g).circle(tx, tz, 3.2, 1.35, 'blast', null);
          const L = g.proj.lob(epLobOpts(this, { team: 1, x0: p.x, y0: p.y, z0: p.z, x1: tx, z1: tz, T: 1.35, dmg: 36 * this.dmgMul, aoe: 3.2, mark: h }));
          if (!L) h.cancel();
          g.audio.playAt('mortar', p.x, p.z, { vol: 0.6 }); fx.smoke(p.x, p.y, p.z, 3, 0.5);
        }
        break;
      }
      case 'drone': {
        this.orbit += dt * 0.9 * this.strafe;
        const ox = tgt.x + Math.cos(this.orbit) * this.orbitR - this.x, oz = tgt.z + Math.sin(this.orbit) * this.orbitR - this.z;
        const ol = Math.hypot(ox, oz) || 1;
        mx = ox / ol * Math.min(1, ol / 3); mz = oz / ol * Math.min(1, ol / 3);
        aimRate = 8;
        if (active && dist < 15 && this.cd <= 0) { this.cd = rand(1.5, 2.2); this.shoot(this.aim + rand(-0.05, 0.05), { dmg: 8, speed: 14, wid: 0.32, len: 0.45, pitch: 1.4 }); }
        break;
      }
      case 'turret': {
        aimRate = 2.6;
        if (active && this.los && dist < range && this.cd <= 0 && this.burst <= 0 && Math.abs(angDiff(this.aim, toAng)) < 0.3) { this.burst = 2; this.burstT = this._tell(0.5); this.cd = rand(2.4, 3.0); }
        if (this.burst > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.24; this.burst--; this.side = -this.side; this.shoot(this.aim + rand(-0.03, 0.03), { dmg: 14.7, speed: 19, wid: 0.44, len: 0.7, r: 0.32, x: this.x + Math.sin(this.aim) * 1.3 + Math.cos(this.aim) * 0.3 * this.side, z: this.z + Math.cos(this.aim) * 1.3 - Math.sin(this.aim) * 0.3 * this.side }); } }
        break;
      }
      case 'swarm': {
        this.orbit += dt * 3;
        mx = dxp / dist + Math.cos(this.orbit) * 0.5; mz = dzp / dist + Math.sin(this.orbit) * 0.5; aimRate = 10;
        if (active && dist < this.radius + tgt.radius + 0.6 && this.cd <= 0) { this.cd = 0.5; g.damage(tgt, 4 * this.dmgMul, { x: tgt.x, z: tgt.z }); fx.sparks(this.x, 1.7, this.z, 2, this.shotColor, 4); }
        break;
      }
      case 'shield': {
        aimRate = 2.6;
        if (!this.los || dist > 4.6) { this._approach(tgt.x, tgt.z, _d); mx = _d.x * 1.15; mz = _d.z * 1.15; }
        else { mx = dxp / dist * 0.35 + px_ * 0.45; mz = dzp / dist * 0.35 + pz_ * 0.45; }
        if (active && this.los && dist < range && this.cd <= 0) {
          this.cd = rand(1.7, 2.3);
          const throwWheel = dist > 5.2 && ((this._shN = (this._shN || 0) + 1) % 3 === 0);
          if (throwWheel && !(g.tactics && g.tactics.quiet && g.tactics.quiet(this, this.aim, { dmg: 18 }))) {
            this.side = -this.side;
            const m = this.mech ? this.mech.muzzle(this.side, _v) : _v.set(this.x, 1.5, this.z);
            if (this.mech) this.mech.kick(this.side, 0.7);
            epSpawnCutterWheel(this, m.x, m.y, m.z, this.aim, 18.5 * this.dmgMul * (this.weakT > 0 ? 0.6 : 1));
          } else {
            for (let i = 0; i < 2; i++) this.shoot(this.aim + (i - 0.5) * 0.3, { dmg: 12.9, speed: 15, life: 1.0, side: this.side, wid: 0.44, len: 0.5, r: 0.32 });
            g.audio.playAt('flak', this.x, this.z, { vol: 0.4 });
          }
        }
        break;
      }
      case 'bomber': {
        aimRate = 4;
        if (dist < 12) { mx = -dxp / dist; mz = -dzp / dist; }
        else if (dist > 21 || (!this.los && dist > 16)) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        else { mx = px_ * 0.5; mz = pz_ * 0.5; }
        if (active && dist < range && this.cd <= 0) {
          this.cd = rand(2.3, 3.1);
          const m = this.mech.muzzle(1, _v);
          this._lobSide = -(this._lobSide || this.strafe || 1);
          const sp = tgt === pl ? Math.hypot(pl.vx || 0, pl.vz || 0) : 0;
          const baseA = sp > 1.2 ? Math.atan2(pl.vx || 0, pl.vz || 0) : toAng;
          for (let i = 0; i < 2; i++) {
            let tx, tz;
            if (this.def.elite) {
              tx = tgt.x + (pl.vx || 0) * 0.6 + rand(-2.2, 2.2); tz = tgt.z + (pl.vz || 0) * 0.6 + rand(-2.2, 2.2);
            } else {
              const a0 = baseA + this._lobSide * (i === 0 ? 0.95 : -1.35) + rand(-0.18, 0.18), rOff = rand(4.2, 5.0);
              tx = tgt.x + Math.sin(a0) * rOff; tz = tgt.z + Math.cos(a0) * rOff;
              for (const k of [0, 0.6, -0.6, 1.2, -1.2, 2.2]) { const cx = tgt.x + Math.sin(a0 + k) * rOff, cz = tgt.z + Math.cos(a0 + k) * rOff; if (g.world.inside(cx, cz)) { tx = cx; tz = cz; break; } }
            }
            const T = 1.05 + i * 0.28, h = tele(g).circle(tx, tz, 2.6, T, 'blast', null);
            const L = g.proj.lob(epLobOpts(this, { team: 1, x0: m.x, y0: m.y, z0: m.z, x1: tx, z1: tz, T, dmg: 24 * this.dmgMul, aoe: 2.6, height: 6, mark: h }, i === 0 ? 1 : -1));
            if (!L) h.cancel();
          }
          this.mech.kick(1, 1); g.audio.playAt('mortar', m.x, m.z, { vol: 0.5 });
        }
        break;
      }
      case 'flamer': {
        aimRate = 3.5;
        if (!this.los || dist > 5.4) { this._approach(tgt.x, tgt.z, _d); mx = _d.x * 1.15; mz = _d.z * 1.15; }
        else { mx = dxp / dist * 0.3 + px_ * 0.6; mz = dzp / dist * 0.3 + pz_ * 0.6; }
        if (this.burst > 0) {
          this.burst -= dt; this.burstT -= dt;
          if (this.burstT <= 0) { this.burstT = 0.16; this.side = -this.side; const m = this.mech.muzzle(this.side, _v); g.proj.spawn({ team: 1, kind: 'flame', style: 'w_chili', owner: this, x: m.x, y: Math.max(1.3, m.y), z: m.z, ang: this.aim + rand(-0.16, 0.16), speed: 15, life: 0.7, dmg: 6.95 * this.dmgMul, color: Theme.idx ? 0xff7a2a : 0xffb04a, r: 0.55 }); }
          g.audio.playAt('flame', this.x, this.z, { vol: 0.5 });
        } else if (active && this.los && dist < 10.5 && this.cd <= 0) { if (!this.isBoss && g.tactics && g.tactics.quiet && g.tactics.quiet(this, this.aim, { dmg: 14 })) this.cd = 1.2; else { this.burst = 1.6; this.burstT = 0; this.cd = 3.2; this._tell(0.3); } } // (seam, cmb-squads bosscover.js: no unmarked jet during a boss fight)
        break;
      }
      case 'medic': {
        aimRate = 6;
        if (!this.patient || !this.patient.alive || this.patient.hp >= this.patient.maxHp || this.cd2 <= 0) {
          this.cd2 = 1;
          let best = null, bf = 0.97;
          for (const o of g.enemies) { if (o === this || !o.alive || o.type === 'medic' || o.type === 'swarm' || o.state === 'drop' || o.hp === undefined) continue; const f = o.hp / o.maxHp; if (f < bf && Math.hypot(o.x - this.x, o.z - this.z) < 24) { bf = f; best = o; } }
          this.patient = best;
        }
        const pt = this.patient;
        if (pt) {
          const ddx = pt.x - this.x, ddz = pt.z - this.z, dd = Math.hypot(ddx, ddz) || 1;
          if (dd > 7) { mx = ddx / dd; mz = ddz / dd; } else { mx = -dxp / dist * 0.6; mz = -dzp / dist * 0.6; }
          if (dd < 10.5) {
            pt.hp = Math.min(pt.maxHp, pt.hp + 30 * dt);
            if (!this.beam) this.beam = fx.holdBeam(0x7dff8a, 2.2);
            this.beam.set(this.x, 2.3, this.z, pt.x, 2.0, pt.z, 0.1 + Math.random() * 0.06);
            if (Math.random() < dt * 8) fx.glow.spawn(pt.x + rand(-0.6, 0.6), 1 + rand(2), pt.z + rand(-0.6, 0.6), 0, 1.5, 0, 0.5, 0.14, 0.03, 0x7dff8a, 0x7dff8a, 0, 0, 0, 2);
          } else if (this.beam) { this.beam.release(); this.beam = null; }
        } else {
          if (this.beam) { this.beam.release(); this.beam = null; }
          if (dist < 17) { mx = -dxp / dist; mz = -dzp / dist; }
        }
        break;
      }
      case 'charger': {
        const sx = Math.sin(this.lockAng), sz = Math.cos(this.lockAng);
        if (this.state === 'wind') {
          aimRate = 0; this.aimT -= dt;
          if (!this.beam) this.beam = fx.holdBeam(0xff3020, 1.5);
          const d2 = g.world.rayHit(this.x, this.z, sx, sz, 22);
          this.beam.set(this.x, 0.4, this.z, this.x + sx * d2, 0.4, this.z + sz * d2, 0.5);
          this.heading = this.aim = this.lockAng;
          if (this.aimT <= 0) { this.beam.release(); this.beam = null; this.state = 'charge'; this.aimT = 1.1; this.hitP = false; g.audio.playAt('dash', this.x, this.z, { vol: 0.7 }); }
        } else if (this.state === 'charge') {
          this.aimT -= dt;
          const ox = this.x, oz = this.z;
          this.x += sx * 24 * dt; this.z += sz * 24 * dt; this.vx = sx * 24; this.vz = sz * 24; this.heading = this.aim = this.lockAng;
          for (const o of g.world.obstacles) if (o.alive && o.hp !== undefined && Math.abs(o.x - this.x) < o.hx + this.radius + 0.3 && Math.abs(o.z - this.z) < o.hz + this.radius + 0.3) g.damageObstacle(o, 999);
          const hit = g.world.collide(this);
          const moved = Math.hypot(this.x - ox, this.z - oz);
          if (Math.random() < dt * 30) fx.dust(this.x, this.z, 1, 0.5, 2);
          if (!this.hitP && pl.alive && !pl.untargetable && Math.hypot(pl.x - this.x, pl.z - this.z) < this.radius + pl.radius + 0.3) { this.hitP = true; g.damage(pl, 36 * this.dmgMul, { x: pl.x, z: pl.z }); pl.vx += sx * 16; pl.vz += sz * 16; fx.shake(0.3); }
          const stuck = hit && moved < 24 * dt * 0.5;
          if (stuck || this.aimT <= 0) {
            if (stuck) { control(this, 'hold', 1.5); fx.dust(this.x, this.z, 10, 0.6, 4); fx.shake(0.2); g.audio.playAt('land', this.x, this.z, { vol: 0.5 }); }
            this.state = 'fight'; this.cd = 2.4; this.vx = 0; this.vz = 0;
          }
          this._pose(dt);
          return;
        } else {
          if (!this.los || dist > 8.5) { this._approach(tgt.x, tgt.z, _d); mx = _d.x * 1.18; mz = _d.z * 1.18; } else { mx = dxp / dist * 0.35 + px_ * 0.6; mz = dzp / dist * 0.35 + pz_ * 0.6; }
          if (active && this.los && dist < range && this.cd <= 0) { this.state = 'wind'; this.aimT = 0.8; this.lockAng = toAng; g.audio.playAt('charge', this.x, this.z, { dur: 0.7, vol: 0.5 }); }
        }
        break;
      }
      case 'blinker': {
        aimRate = 8; mx = px_ * 0.8; mz = pz_ * 0.8;
        if (!this.los) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        if (active && this.cd2 <= 0) {
          this.cd2 = rand(2.4, 3.4);
          const p = g.world.freePoint(tgt.x, tgt.z, 8, 14);
          fx.sparks(this.x, 1.6, this.z, 10, this.pal.G, 8); fx.ring(this.x, this.z, 0.4, 2.2, 0.2, this.pal.G, 2);
          this.x = p.x; this.z = p.z; this.vx = 0; this.vz = 0;
          this.aim = Math.atan2(tgt.x - p.x, tgt.z - p.z); this.heading = this.aim;
          this.mech.place(p.x, p.z, this.heading); this.mech.aim = this.aim;
          fx.ring(p.x, p.z, 2.2, 0.4, 0.22, this.pal.G, 2); fx.sparks(p.x, 1.6, p.z, 10, this.pal.G, 8);
          g.audio.playAt('glitch', p.x, p.z, { vol: 0.22 });
          this.burst = 2; this.burstT = this._tell(0.45); this.losT = 0;
        }
        if (this.burst > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.2; this.burst--; this.shoot(this.aim + rand(-0.04, 0.04), { dmg: 13, speed: 19, wid: 0.42, len: 0.6, r: 0.3, parryable: this.burst === 0 }); } }
        break;
      }
      case 'carrier': {
        aimRate = 4;
        if (dist < 16) { mx = -dxp / dist; mz = -dzp / dist; } else if (dist > 26) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; } else { mx = px_ * 0.4; mz = pz_ * 0.4; }
        if (active && this.cd2 <= 0) {
          this.cd2 = 5.5;
          const out = g.swarm && g.swarm.release ? g.swarm.release(this) : -1; // it is their handler: they work for its squad, and scatter when it goes (swarm.js)
          if (out > 0) fx.ring(this.x, this.z, 0.5, 3, 0.3, this.pal.G, 2);
          else if (out < 0 && g.enemies.filter((q) => q.alive && q.type === 'swarm').length + g.pending.filter((q) => q.type === 'swarm').length < 12) { g.spawnGroup([['swarm', 3]], { near: this, delay: 0.5 }); fx.ring(this.x, this.z, 0.5, 3, 0.3, this.pal.G, 2); }
        }
        if (active && this.los && dist < 21 && this.cd <= 0) { this.cd = 1.8; this.shoot(this.aim, { dmg: 10, speed: 15, wid: 0.42, len: 0.6, r: 0.3, stickPip: true }); }
        break;
      }
      case 'elite': {
        aimRate = 6;
        const want = 14;
        const push = dist > want + 4 ? 1 : dist < want - 4 ? -1 : 0;
        mx = px_ + dxp / dist * push * 0.8; mz = pz_ + dzp / dist * push * 0.8;
        if (!this.los) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        const rage = this.hp < this.maxHp * 0.5;
        if (active && this.cd <= 0 && this.los) {
          this.cd = rage ? 1.1 : 1.6;
          for (let i = -1; i <= 1; i += 2) this.shoot(this.aim + i * 0.16, { kind: 'plasma', dmg: 28, aoe: 2.3, speed: 13, life: 2.6, wid: 0.6, len: 0.6, r: 0.45, color: Theme.idx ? 0xff5a2a : 0xff8ad0, parryable: true });
          g.audio.playAt('plasma', this.x, this.z, { vol: 0.6 });
        }
        if (active && this.cd2 <= 0 && !this.isBoss && g.tactics && g.tactics.quiet && g.tactics.quiet(this, this.aim, { dmg: 16 })) this.cd2 = 2; // seam (cmb-squads, bosscover.js): no unmarked missiles during a boss fight
        if (active && this.cd2 <= 0) {
          this.cd2 = rage ? 4.5 : 6.5;
          for (let i = 0; i < 4; i++) {
            const p = this.mech.backPort(i, _v);
            const mo = epShotOpts(this, 1, { kind: 'missile', style: 'b_missile', x: p.x, y: 2.2, z: p.z, ang: this.aim + (i % 2 ? 1 : -1) * rand(0.6, 1.4), speed: 7, accel: 14, maxSpeed: 17, life: 4, dmg: 20 * this.dmgMul, aoe: 2.1, wid: 0.24, len: 0.7, r: 0.3, turn: 2.2, target: pl, color: Theme.idx ? 0xff5a2a : 0xff7a6a, k: 1.4 }, p.x, 2.2, p.z);
            g.proj.spawn({ team: 1, ...mo });
          }
          g.audio.playAt('missile', this.x, this.z);
        }
        if (this.cd3 <= 0) { this.cd3 = rage ? 2.2 : 3.4; this.strafe = -this.strafe; this.kx = px_ * -18; this.kz = pz_ * -18; g.audio.playAt('dash', this.x, this.z, { vol: 0.5 }); fx.ring(this.x, this.z, 0.4, 2.4, 0.2, this.pal.G, 1.6); }
        break;
      }
      case 'warden': {
        aimRate = 1.9;
        if (!this.los || dist > 12) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        const rage = this.hp < this.maxHp * 0.5;
        if (active) {
          if (this.cd <= 0 && this.los && Math.abs(angDiff(this.aim, toAng)) < 0.35) {
            this.cd = rage ? 2.0 : 2.8;
            for (let i = -1; i <= 1; i += 2) this.shoot(this.aim + i * 0.13, { kind: 'shell', dmg: 42, aoe: 3.3, speed: 14, life: 2.6, wid: 0.55, len: 0.9, r: 0.45, side: 1, parryable: i === 1 });
            if (rage && ((this._wdN = (this._wdN || 0) + 1) % 2 === 0)) {
              const m = this.mech ? this.mech.muzzle(1, _v) : _v.set(this.x, 1.8, this.z);
              epSpawnSimmerOrb(this, m.x, m.y, m.z, this.aim, 38 * this.dmgMul);
            }
            g.audio.playAt('cannon', this.x, this.z); fx.shake(0.18);
          }
          if (dist < 13 && this.los) { // flame cone
            this.burstT -= dt;
            if (this.burstT <= 0) { this.burstT = 0.15; this.shoot(this.aim + rand(-0.22, 0.22), { kind: 'flame', dmg: 11, speed: 15, life: 0.8, side: -1, color: 0xff7a2a, r: 0.55 }); }
          }
          if (this.cd2 <= 0) {
            this.cd2 = rage ? 3.6 : 5.5;
            const n = rage ? 7 : 5;
            for (let i = 0; i < n; i++) { const p = this.mech.backPort(0, _v); g.proj.lob(epLobOpts(this, { team: 1, x0: p.x, y0: p.y, z0: p.z, x1: pl.x + rand(-7, 7), z1: pl.z + rand(-7, 7), T: 1.3 + i * 0.12, dmg: 36 * this.dmgMul, aoe: 3.2 })); }
            g.audio.playAt('mortar', this.x, this.z);
          }
          if (this.cd3 <= 0) { this.cd3 = rage ? 8 : 12; g.spawnGroup([['roller', rage ? 4 : 3]], { near: this }); }
        }
        break;
      }
    }

    this._quirk(dt, tgt, dist, active);
    if (g.tactics) { const s = g.tactics.steer(this, dt, mx, mz); mx = s.x; mz = s.z; } // formation, cover, flank, fall back (tactics.js)
    if (this.def.speed > 0) { _d.x = mx; _d.z = mz; roleSteer(this, dt, _d); mx = _d.x; mz = _d.z; } // seam (roles workstream): a lancer or mortar relocating, the back line stepping behind its front (roles.js)

    // separation
    if (this.def.speed > 0) {
      for (const o of g.enemies) {
        if (o === this || !o.alive || o.def.fly !== this.def.fly || o.state === 'drop') continue;
        const dx = this.x - o.x, dz = this.z - o.z, rr = this.radius + o.radius + 0.3;
        if (Math.abs(dx) >= rr || Math.abs(dz) >= rr) continue;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const k = ((rr - d) / d) * 0.5 * (o.def.speed > 0 ? 1 : 2); this.x += dx * k; this.z += dz * k;
      }
      if (!this.def.fly && this.def.ai !== 'rusher') {
        for (const o of g.blockers) {
          if (!o.alive || o === this) continue;
          const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), rr = this.radius + o.radius;
          if (d < rr && d > 0.001) { this.x = o.x + (dx / d) * rr; this.z = o.z + (dz / d) * rr; }
        }
        const dx = this.x - pl.x, dz = this.z - pl.z, d = Math.hypot(dx, dz), rr = this.radius + pl.radius;
        if (pl.alive && pl.y < 1 && d < rr && d > 0.001) { this.x = pl.x + (dx / d) * rr; this.z = pl.z + (dz / d) * rr; }
      }
      const ml = Math.hypot(mx, mz);
      if (ml > 1) { mx /= ml; mz /= ml; }
      this._move(dt, mx, mz);
    }
    if (aimRate > 0) this.aim += clamp(angDiff(this.aim, toAng), -aimRate * dt, aimRate * dt);
    this._pose(dt);
  }

  dispose() {
    if (this.beam) { this.beam.release(); this.beam = null; }
    if (this.mech) this.mech.dispose();
    else if (this.root.parent) { this.root.traverse((/** @type {any} */ o) => o.geometry && o.geometry.dispose()); this.mat.dispose(); this.game.scene.remove(this.root); }
  }
}
