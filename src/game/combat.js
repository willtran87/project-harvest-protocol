// @ts-check
// Projectiles, lobbed shells, and scrap pickups.
import * as THREE from 'three';
import { toonMat } from '../gfx/build.js';
import { DIRECT_ARCHS, LOB_ARCHS, buildMunitionGeos, PROJ_ARCH, explosionProfile } from '../gfx/proj-shapes.js';
import { rand, angDiff, clamp } from '../core/util.js';
import { wfx } from './weaponfx.js';
import { speciesFx } from './speciesfx.js';
import { MUN } from './munitions.js';
import { tele, teleColor } from './telegraph.js';
import { control, shoveK } from './control.js';
import { inflict } from './status.js';
import { rmProjStep, startBolasWrap, ruptureCanister, embedBunker, applySmartBounce } from './rangedmech.js';
import { seasonHitFactor, seasonMarkTick, seasonOnKill, fireEncoreBurst, seasonImpactFx } from './seasonfx.js';
import { ewOnProjHit, ewLobLand, ewBattleTick } from './exoticweapons.js';
import { epStep, epObstacleHit, epClusterPop, epOnReflectedHit, epStickPip, epLobStep } from './enemyproj.js';
import { TargetGrid } from './target-grid.js';

// riders a blast hands to everything inside it (combat._aoeStatus)
const aoeRider = (p) => p.weak || p.slow || p.shred || p.spread || p.status || p.stun || p.lock || p.crunch || p.glaze || p.modMarkN || p.modId;

// Lobbed shells and cover. What a lob clears is a height class, not a point on its drawn arc, so the rule can be learned:
//   low  2.6  crates, counters, kegs, low walls, lantern posts (a flat arc clears these and nothing more)
//   over 3.7  the above, and building walls, stalls and parked vehicles (an ordinary lob)
//   high 8    all of that and the taller structures; only towers stop it
// Nothing comes down through a roof (`ridge`: an arc that clears this passes over a building standing in between).
// `dud`: the share of blast and damage left when a shell bursts on the face of what stopped it. `bomblet`: a cluster
// bomblet's share of its shell's damage.
export const LOB = { low: 2.6, over: 3.7, high: 8, ridge: 5.2, dud: 0.6, bomblet: 0.4 };
// How high the drawn arc of a lobbed weapon peaks for a throw of this length: weapon data sets the base (lob.h) and the rise per unit (lob.hk).
// (Looks only: what a shell clears is its `over` class. The peaks are kept low enough that a shell never leaves the top of the screen.)
export const lobHeight = (LB, reach) => ((LB && LB.h) || 4) + reach * ((LB && LB.hk) ?? 0.12);

const _c = new THREE.Color();
const _c2 = new THREE.Color();

// What each utensil throws in the market: [colour or colours, size, stretch along travel (1 = round, tumbling)].
const FOOD = {
  w_auto: [0x3a2a22, 0.85, 1.15], w_needle: [0xe8c890, 0.78, 3.0], w_burst: [[0xb8c6e0, 0x7a8aaa, 0xdde4f2], 1.05, 1.35],
  w_flak: [[0xfffbe8, 0xfff0c0], 1.25], w_chain: [[0xffc21a, 0xffb000, 0xffd84a], 0.92, 1.1],
  w_cannon: [0xf2dcb0, 1.05, 0.65, 2.5],
  w_grenade: [0xfbf4e6, 1.2], w_egg: [0xfffdf4, 1.3, 1.3], w_plasma: [[0xf5a618, 0xffbf30, 0xe89012], 1.22, 1.68], w_grater: [[0xf5b82e, 0xffe08a], 1.5, 1.0],
  w_micro: [[0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a], 0.92, 1.85], w_hive: [[0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff], 0.85, 1.7], w_rocket: [0xd89a4a, 1.32, 2.4],
  w_pea: [0x8fd05a, 1.05, 1.12], w_gravy: [0x8a5a2a, 1.12, 1.45], w_boomer: [0xe6ac62, 1.7, 1.55], w_skewer: [0xe8c890, 0.92, 3.6], w_fizz: [[0xdff6ff, 0xbfefff, 0xffffff], 0.82], w_fondue: [0xffc21a, 1.38, 1.4],
  w_gumball: [[0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff], 1.22], w_vortex: [0xc48aff, 1.18], w_popcandy: [[0xff9ad0, 0x6fd0ff, 0xffd84a], 1.2], w_wok: [[0x8fd05a, 0xd8442f, 0xffb060], 0.95],
  w_fortune: [0xe6c070, 0.95, 1.55], w_curry: [0xe8a020, 1.12, 1.4], w_cracker: [0xd89a4a, 1.15, 1.1], w_kernel: [0xffe08a, 0.92], w_syrup: [0x9a5420, 1.22, 1.55], w_kimchi: [0xd8442f, 1.28, 1.35],
  w_sour: [0xfff4a8, 1.12, 1.42], w_iceberg: [0xbfe8f4, 0.95, 2.1], w_omakase: [0xff8a6a, 1.02, 1.9],
  w_chili: [0xd8442f, 1.45, 1.8], w_meatball: [0xd8442f, 1.28, 1.15],
  w_salsa: [[0xd8442f, 0x8fd05a, 0xffb04a], 1.18], w_dimsum: [0xf6ead6, 1.25, 0.9], w_melon: [0x46ad32, 1.55, 1.18],
  w_canister: [[0x3a2a22, 0x6a4a34], 1.28, 1.2], w_bunker: [[0xff5a7a, 0x6fd0ff, 0xffd84a, 0xffffff], 1.32, 1.35], w_siegegun: [0xc89a68, 1.48, 1.45],
  w_taro: [0xc494f4, 1.55], w_custard: [0xffe066, 1.42], w_taffy: [[0xff8ab8, 0x7ae8ff, 0xfff4c8], 1.22],
  w_pocky: [[0x5a3424, 0xff8ab8, 0xf2dcb0], 0.9, 2.6], w_torpedo: [0xd89a52, 1.42, 2.3],
  w_pinball: [0xd8dce4, 1.18], w_gauss: [0x9a4a24, 0.92, 3.2], w_magnum: [0x5a3824, 1.22, 1.3], w_cutter: [0xd8dce4, 1.65, 1.0],
  w_clacker: [[0xd8442f, 0xf6dc96, 0x8a4a2c], 1.25, 1.15], w_onionring: [[0xf2b238, 0xffe08a], 1.65, 0.55],
  w_yoyo: [[0xff6fa8, 0xfff0f6, 0xd83a6c], 1.55, 0.65], w_snowball: [[0xffffff, 0xbfefff, 0xffc8e0], 1.45, 1.0],
  w_puck: [[0xf5c868, 0xe0a242, 0xfff2c8], 1.6, 0.58], w_tripwire: [0xffbe30, 1.32, 1.15],
  w_kettle: [[0xc87838, 0xdff6ff, 0xf2b868], 1.08, 1.75], w_ribbon: [0xf5d08a, 1.05, 2.2], w_mole: [[0x5a3c24, 0xc89658], 1.38, 1.5],
  b_missile: [[0xff7aa8, 0xffd84a, 0x7ae8ff], 1.08, 2.1], b_swarm: [[0xff9ad0, 0xffe37a, 0x8dff6a], 0.88, 1.8],
  b_mortar: [0xffc21a, 1.3], b_arty: [0xf2dcb8, 1.5, 1.2], b_cryobomb: [0xa8ecff, 1.2],
  b_drone: [0xffe07a, 0.9, 1.3], b_gatturret: [0xffb84a, 0.85, 1.25], b_income: [0xffd84a, 1.15, 1.0],
};
const THROWN = [[0xd8442f, 0x8a4ab0, 0xf2902a], 1.1];
// What each flame weapon pours in the market: cs = colours, s = [size leaving, size at the end of its reach], st = stretch along
// travel, spin = tumbling flecks; bit = [kind, colours] of what drops off it (_trail). In the war layer every flame is a run of
// growing glow sprites in its weapon's colour (_trail), and the block is hidden.
const FLAME = {
  w_flame: { cs: [0xe8442a, 0xc8301e, 0xff5a3a], s: [0.2, 0.5], st: 2.2, bit: ['drip', [0xc8301e, 0xe8442a]] },        // hot sauce: stretched red drops
  w_chili: { cs: [0x3f9a2a, 0xd8301f, 0x2f7a1f, 0xe8442a], s: [0.3, 0.55], st: 1.3, spin: true, bit: ['fleck', [0x7fc24a, 0xd8442f]], haze: true }, // chili flecks in a shimmer
  w_wok: { cs: [0xffb060, 0xff7a2a, 0xffd060], s: [0.22, 0.5], st: 1.6, bit: ['stir', [0x8fd05a, 0xd8442f, 0xffb060, 0xfff0c0]] }, // flame licks and bits of stir-fry
  w_curry: { cs: [0xe8a020, 0xffd060, 0xd88a1a], s: [0.3, 0.7], st: 1.4, bit: ['drip', [0xe8a020, 0xc87a1a]] },          // thick curry gouts
  w_gelato: { cs: [0xdff6ff, 0x9ae8ff, 0xffffff], s: [0.24, 0.62], st: 1.35, spin: true, bit: ['ice', [0xffffff, 0xbfefff]] },
  w_torch: { cs: [0x6fd0ff, 0xfff0a0, 0xff9a3c], s: [0.16, 0.34], st: 2.8, bit: ['fleck', [0xfff0a0, 0xd8881a]], haze: true },
};
// Rings the player's own weapons draw on the ground are white, never the weapon's colour: a coral, violet or orange ring on
// the floor is a hostile telegraph's language (telegraph.js), and a player's patch must not be read as one.
export const OWN_RING = 0xffffff; // what rival caterers throw back: tomatoes, berries, oranges
// War-layer shot shapes, so each weapon's fire can be told apart in flight: [width, length, height ratio, tumble speed].
const WAR = {
  w_auto: [1, 1.2], w_needle: [0.55, 2.2], w_burst: [0.8, 1.35], w_flak: [1.4, 0.9, 1, 14], w_chain: [0.75, 1.5], w_cannon: [1.5, 1.3], w_grenade: [1.4, 0.9, 1, 10], w_egg: [1.35, 0.95, 1, 8],
  w_plasma: [1.1, 1.65], w_meatball: [1.35, 1.05],
  w_grater: [1.35, 1.35, 0.35, 18], w_pea: [1.0, 1.15], w_gravy: [1.2, 1.3], w_boomer: [2.1, 2.1, 0.3, 20], w_skewer: [0.5, 2.8], w_fizz: [1.0, 0.95, 1, 12], w_fondue: [1.35, 1.2], w_gumball: [1.25, 1.25, 1, 10],
  w_vortex: [1.35, 1.35, 1, 20], w_popcandy: [1.2, 1.1, 1, 12], w_wok: [1.1, 0.95, 1, 9], w_fortune: [0.9, 1.5, 0.7, 12], w_curry: [1.15, 1.25], w_cracker: [1.35, 1.35, 0.35, 16], w_kernel: [0.95, 0.95, 1, 15],
  w_syrup: [1.15, 1.5], w_kimchi: [1.3, 1.2], w_chili: [1.8, 1.8], w_sour: [1.15, 1.25], w_iceberg: [0.8, 2.1], w_omakase: [0.85, 1.75], w_micro: [0.85, 1.55], w_hive: [0.75, 1.35], w_rocket: [1.25, 2.0],
  w_salsa: [1.2, 1.1, 0.95, 14], w_dimsum: [1.3, 1.0, 0.95, 10], w_melon: [1.55, 1.35, 1.05, 8],
  w_canister: [1.35, 1.15], w_bunker: [1.0, 1.85], w_siegegun: [1.65, 1.45],
  w_taro: [1.55, 1.55, 1, 8], w_custard: [1.45, 1.45], w_taffy: [1.25, 1.25, 0.85, 16],
  w_pocky: [0.7, 1.8], w_torpedo: [1.3, 2.2],
  w_pinball: [1.15, 1.15], w_gauss: [0.55, 2.7], w_magnum: [1.15, 1.5], w_cutter: [1.95, 1.95, 0.28, 24],
  w_clacker: [1.3, 1.35, 1, 12], w_onionring: [2.1, 2.1, 0.35, 14], w_yoyo: [1.85, 1.85, 0.32, 28],
  w_snowball: [1.45, 1.45, 1, 10], w_puck: [1.9, 1.9, 0.34, 18], w_tripwire: [1.35, 1.15],
  w_kettle: [0.95, 1.65], w_ribbon: [0.65, 2.4], w_mole: [1.25, 1.85],
  b_missile: [1.05, 1.85], b_swarm: [0.8, 1.45], b_mortar: [1.35, 1.1], b_arty: [1.6, 1.4], b_cryobomb: [1.25, 1.05],
  b_drone: [0.85, 1.3], b_gatturret: [0.8, 1.25], b_income: [1.15, 1.15, 0.35, 16],
};
// War colours that differ from a weapon's own data colour (which is its market sauce): the cryo canister is icy, the glaive cyan.
const WAR_TINT = { w_gravy: 0x9ae8ff, w_boomer: 0x7ae8ff, w_gelato: 0x7ae8ff, w_onionring: 0x7ae8ff, w_spool: 0x8dffea, w_mole: 0xffb060 };
// What each weapon's shots leave behind them: [kind, seconds between bits].
const TRAILS = {
  w_auto: ['tracer', 0.06], w_needle: ['line', 0.03], w_burst: ['tracer', 0.05], w_flak: ['smoke', 0.08, 'crumb'], w_chain: ['spark', 0.07, 'froth'], w_pea: ['line', 0.05, 'drip'], w_gravy: ['ice', 0.05, 'drip'], w_skewer: ['line', 0.03],
  w_plasma: ['plasma_arc', 0.038, 'honey'], w_fondue: ['ember', 0.045, 'honey'], w_meatball: ['smoke', 0.05, 'drip'],
  w_fizz: ['fizz', 0.05], w_kernel: ['spark', 0.06, 'crumb'], w_syrup: ['drip', 0.04, 'honey'], w_iceberg: ['ice', 0.038], w_curry: ['ember', 0.05, 'drip'], w_wok: ['ember', 0.07], w_kimchi: ['ember', 0.055, 'fizz'], w_sour: ['fizz', 0.055],
  w_gumball: ['sprinkle', 0.07], w_popcandy: ['sprinkle', 0.05], w_fortune: ['crumb', 0.07], w_cracker: ['crumb', 0.06], w_boomer: ['line', 0.03, 'crumb'], w_grater: ['crumb', 0.07], w_omakase: ['line', 0.04],
  w_vortex: ['fizz', 0.04], w_grenade: ['smoke', 0.065], w_egg: ['crumb', 0.08], w_chili: ['ember', 0.03], w_cannon: ['smoke', 0.05],
  w_salsa: ['ember', 0.05, 'drip'], w_dimsum: ['smoke', 0.06], w_melon: ['smoke', 0.05, 'drip'],
  w_canister: ['smoke', 0.06, 'crumb'], w_bunker: ['spark', 0.04, 'sprinkle'], w_siegegun: ['smoke', 0.04, 'crumb'],
  w_taro: ['fizz', 0.045], w_custard: ['ember', 0.042, 'honey'], w_taffy: ['line', 0.035, 'sprinkle'],
  w_pocky: ['crumb', 0.05], w_torpedo: ['smoke', 0.04, 'crumb'],
  w_pinball: ['spark', 0.035], w_gauss: ['spark', 0.035, 'crumb'], w_magnum: ['tracer', 0.04, 'smoke'], w_cutter: ['spark', 0.038, 'crumb'],
  w_clacker: ['line', 0.04, 'drip'], w_onionring: ['spark', 0.045, 'crumb'], w_yoyo: ['spark', 0.038, 'sprinkle'],
  w_snowball: ['ice', 0.035], w_puck: ['spark', 0.045, 'crumb'], w_tripwire: ['ember', 0.045, 'honey'],
  w_kettle: ['fizz', 0.04, 'froth'], w_ribbon: ['spark', 0.04, 'crumb'], w_mole: ['smoke', 0.04, 'crumb'],
  b_missile: ['smoke', 0.04, 'sprinkle'], b_swarm: ['spark', 0.045, 'sprinkle'], b_mortar: ['smoke', 0.05, 'honey'],
  b_arty: ['smoke', 0.04, 'crumb'], b_cryobomb: ['ice', 0.045], b_drone: ['tracer', 0.06], b_gatturret: ['tracer', 0.06], b_income: ['spark', 0.05, 'sprinkle'],
};
const SPRINK = [0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff];
const tk = (T, hz) => (hz ? T[0] : T[2] || T[0]); // a trail may name a market kind of its own as its third entry
function trailBit(fx, kind, p, dx, dz, hz, col) {
  const x = p.x - dx * 0.3, z = p.z - dz * 0.3, y = p.y, sp = !!(fx.sp && fx.sp.ok);
  switch (kind) {
    case 'honey':
      if (sp) {
        fx.spr('honey_drip', x + rand(-0.1, 0.1), y - 0.05, z + rand(-0.1, 0.1), -dx * 0.6 + rand(-0.3, 0.3), rand(-0.3, 0.2), -dz * 0.6 + rand(-0.3, 0.3), 0.55, 0.18, 0.06, 0xfff0a6, col || 0xf2a81e, 11, 0.4, { bounce: 1, along: 1, k: 1.4 });
        if (Math.random() < 0.32) fx.spr('hex', x + rand(-0.14, 0.14), y + rand(-0.08, 0.12), z + rand(-0.14, 0.14), 0, rand(0.2, 0.8), 0, 0.38, 0.15, 0.04, 0xfff4b8, 0xf2a81e, -0.3, 1.2, { keep: 1, k: 1.55 });
      } else fx.lit.spawn(x, y - 0.1, z, 0, -0.4, 0, 0.55, 0.12, 0.05, col, col, 12, 0, 1);
      break;
    case 'plasma_arc':
      if (sp) fx.spr(Math.random() < 0.35 ? 'zap' : 'sliver', x + rand(-0.15, 0.15), y + rand(-0.12, 0.12), z + rand(-0.15, 0.15), rand(-1.5, 1.5), rand(-0.8, 1.2), rand(-1.5, 1.5), 0.2, 0.2, 0.04, 0xffffff, p.color, 0, 1, { along: 1, k: 2.5 });
      else fx.glow.spawn(x, y, z, rand(-1.5, 1.5), rand(-0.8, 1.2), rand(-1.5, 1.5), 0.2, 0.18, 0.03, 0xffffff, p.color, 0, 0, 0, 2.3);
      break;
    case 'tracer': if (hz) fx.glow.spawn(x, y, z, 0, 0, 0, 0.09, 0.12, 0.02, 0xffffff, p.color, 0, 0, 0, 2.2); else if (sp) fx.spr('seed', x, y, z, rand(-0.3, 0.3), rand(0.1, 0.5), rand(-0.3, 0.3), 0.32, 0.11, 0.05, col, col, 6, 1, { bounce: 1 }); else fx.lit.spawn(x, y, z, rand(-0.3, 0.3), rand(0.1, 0.5), rand(-0.3, 0.3), 0.3, 0.07, 0.05, col, col, 6, 1, 1); break;
    case 'line': fx.glow.spawn(x, y, z, 0, 0, 0, 0.16, hz ? 0.1 : 0.12, 0.01, 0xffffff, hz ? p.color : col, 0, 0, 0, hz ? 2.6 : 1.6); break;
    case 'smoke': if (sp) fx.spr('puff', x, y, z, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.38, 0.12, 0.26, hz ? 0x2a282e : 0xffffff, hz ? 0x121114 : 0xfff0dc, 0, 1.6, { k: hz ? 1 : 1.15 }); else if (hz) fx.lit.spawn(x, y, z, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.4, 0.1, 0.26, 0x2a282e, 0x121114, 0, 1); else fx.lit.spawn(x, y, z, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.35, 0.1, 0.22, 0xffffff, 0xfff0dc, 0, 2); break;
    case 'spark': if (sp) fx.spr(hz ? 'sliver' : 'spark', x, y, z, rand(-1.5, 1.5), rand(0, 1.5), rand(-1.5, 1.5), 0.2, 0.15, 0.04, 0xffffff, hz ? 0xff7a1a : col, 8, 1, { along: hz ? 1 : 0, k: hz ? 2.4 : 1.7 }); else fx.glow.spawn(x, y, z, rand(-1.5, 1.5), rand(0, 1.5), rand(-1.5, 1.5), 0.18, 0.08, 0.02, 0xffffff, hz ? 0xff7a1a : col, 8, 1, 0, hz ? 2.4 : 1.7); break;
    case 'drip': if (sp) fx.spr('honey_drip', x, y - 0.08, z, 0, -0.4, 0, 0.52, 0.15, 0.05, hz ? 0x4affc8 : 0xffffff, hz ? 0x1a8a6a : col, 14, 0.3, { bounce: 1, along: 1, k: hz ? 2.0 : 1.3 }); else fx.lit.spawn(x, y - 0.1, z, 0, -0.4, 0, 0.5, 0.1, 0.04, hz ? 0x1a8a6a : col, hz ? 0x0a3a2a : col, 14, 0, 1); break;
    case 'fizz': if (sp) fx.spr('bubble', x + rand(-0.15, 0.15), y, z + rand(-0.15, 0.15), 0, rand(0.6, 1.4), 0, 0.34, 0.11, 0.18, 0xffffff, hz ? p.color : col, -0.5, 1, { spin: 0, k: hz ? 2.2 : 1.6 }); else fx.glow.spawn(x + rand(-0.15, 0.15), y, z + rand(-0.15, 0.15), 0, rand(0.6, 1.4), 0, 0.3, 0.07, 0.12, 0xffffff, hz ? p.color : col, -0.4, 1, 0, hz ? 2.2 : 1.6); break;
    case 'froth': fx.lit.spawn(x + rand(-0.12, 0.12), y + rand(-0.05, 0.1), z + rand(-0.12, 0.12), rand(-0.3, 0.3), rand(0.2, 0.7), rand(-0.3, 0.3), 0.45, 0.09, 0.14, 0xffffff, 0xfff8ee, 2, 0.6, 1); break; // white froth
    case 'ice': if (sp) fx.spr('flake', x, y, z, rand(-0.4, 0.4), rand(-0.2, 0.4), rand(-0.4, 0.4), 0.38, 0.15, 0.04, 0xffffff, 0xbfefff, 2, 0.5, { keep: 1, k: 1.8 }); else fx.glow.spawn(x, y, z, rand(-0.4, 0.4), rand(-0.2, 0.4), rand(-0.4, 0.4), 0.35, 0.1, 0.02, 0xffffff, 0xbfefff, 2, 0.5, 0, 1.8); break;
    case 'ember': if (sp) fx.spr('flame_lick', x, y, z, rand(-0.6, 0.6), rand(0.3, 1.1), rand(-0.6, 0.6), 0.45, 0.14, 0.04, hz ? 0xffe0a0 : 0xffffff, hz ? 0xff3a10 : col, 5, 0.6, { k: hz ? 2.2 : 1.4 }); else if (hz) fx.glow.spawn(x, y, z, rand(-0.6, 0.6), rand(0.2, 1), rand(-0.6, 0.6), 0.4, 0.08, 0.02, 0xffe0a0, 0xff3a10, 4, 0.5, 0, 2.2); else fx.lit.spawn(x, y, z, rand(-0.6, 0.6), rand(0.4, 1.2), rand(-0.6, 0.6), 0.6, 0.06, 0.05, col, col, 9, 0.5, 1); break;
    case 'sprinkle': { const c = SPRINK[(Math.random() * 5) | 0]; if (sp) fx.spr(hz ? 'sliver' : 'star', x, y, z, rand(-0.9, 0.9), rand(0.3, 1.3), rand(-0.9, 0.9), hz ? 0.28 : 0.75, 0.13, 0.05, hz ? 0xffffff : c, c, 9, 1, { bounce: 1, keep: 1, along: hz ? 1 : 0, k: hz ? 2.2 : 1.4 }); else if (hz) fx.glow.spawn(x, y, z, rand(-1, 1), rand(0, 1), rand(-1, 1), 0.25, 0.08, 0.02, 0xffffff, c, 6, 1, 0, 2.2); else fx.lit.spawn(x, y, z, rand(-0.8, 0.8), rand(0.5, 1.5), rand(-0.8, 0.8), 0.9, 0.06, 0.06, c, c, 10, 1, 1); break; }
    default: if (sp) fx.spr(hz ? 'shard' : 'crumb', x, y, z, rand(-0.5, 0.5), rand(0.3, 1), rand(-0.5, 0.5), 0.55, 0.13, 0.06, hz ? 0x6a707a : col, hz ? 0x2a2d33 : col, 14, 0.3, { bounce: 1 }); else fx.lit.spawn(x, y, z, rand(-0.5, 0.5), rand(0.3, 1), rand(-0.5, 0.5), 0.6, 0.07, 0.05, hz ? 0x6a707a : col, hz ? 0x2a2d33 : col, 14, 0.3, 1);
  }
}

export class Projectiles {
  constructor(game) {
    this.food = !game.horror;
    this.game = game;
    this.list = [];
    this.max = 800;
    this.geos = buildMunitionGeos(this.food);
    const mat = this.food ? toonMat({ vertexColors: false }) : new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false });
    const mesh = (this.mesh = new THREE.InstancedMesh(this.food ? new THREE.IcosahedronGeometry(0.5, 1) : new THREE.BoxGeometry(1, 1, 1), mat, this.max));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, _c.set(0xffffff));
    if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; if (!this.food) mesh.layers.set(1); mesh.count = 0;
    game.scene.add(mesh);
    this.meshPool = { m: mesh, n: 0, max: this.max };
    // Pre-warmed 3D munition archetype pools (1 draw call per active shape)
    const archMat = this.food ? toonMat({ vertexColors: true }) : new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false });
    /** @type {Record<string, { m: THREE.InstancedMesh, n: number, max: number }>} */
    this.archPools = {};
    for (const k of DIRECT_ARCHS) {
      const cap = 240, am = new THREE.InstancedMesh(this.geos[k], archMat, cap);
      am.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      am.setColorAt(0, _c.set(0xffffff));
      if (am.instanceColor) am.instanceColor.setUsage(THREE.DynamicDrawUsage);
      am.frustumCulled = false; if (!this.food) am.layers.set(1); am.count = 0;
      game.scene.add(am);
      this.archPools[k] = { m: am, n: 0, max: cap };
    }
    this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._m4 = new THREE.Matrix4();
    // a small shadow under every shot: it is what makes them read as things flying over the ground
    const sh = (this.shadow = new THREE.InstancedMesh(new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }), this.max));
    sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sh.frustumCulled = false; sh.layers.set(1); sh.count = 0;
    game.scene.add(sh);
    // lobbed shells
    this.lobs = [];
    this.lobPool = [];
    const lobKeys = [...LOB_ARCHS, 'orb_core'];
    // every shell has a dark disc on the ground straight under it: at this camera that disc is what shows how high the shell is and where it is going
    // (the night ground of the war layer swallows a plain shadow, so there the disc carries a thin lit rim: yours in your mark's colour, theirs in red)
    const shGeo = new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2), shMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: game.horror ? 0.5 : 0.36, depthWrite: false });
    const rimGeo = new THREE.RingGeometry(0.5, 0.62, 18).rotateX(-Math.PI / 2);
    for (let i = 0; i < 56; i++) {
      const m = new THREE.Mesh(this.geos[lobKeys[i % lobKeys.length]], toonMat({ vertexColors: true, color: game.horror ? 0x585c68 : 0xffffff }));
      m.visible = false; m.castShadow = true;
      const sh = new THREE.Mesh(shGeo, shMat); sh.visible = false; sh.layers.set(1); sh.frustumCulled = false; sh.renderOrder = 5;
      if (game.horror) { const rim = new THREE.Mesh(rimGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })); rim.layers.set(1); rim.frustumCulled = false; rim.renderOrder = 5; sh.add(rim); sh.userData.rim = rim; }
      m.userData.sh = sh;
      game.scene.add(m); game.scene.add(sh);
      this.lobPool.push(m);
    }
    this.aim = null; // landing rings for the player's lobbed weapons (made on first use)
    /** @type {Set<any>[]} */
    this._setPool = [];
    this.enemyGrid = new TargetGrid();
    this.playerShotGrid = new TargetGrid();
  }

  _takeSet() {
    const s = this._setPool.pop();
    if (s) { s.clear(); return s; }
    return new Set();
  }
  _dropAt(list, i) {
    const p = list[i];
    if (p) {
      if (p.hitSet && this._setPool.length < 96) { p.hitSet.clear(); this._setPool.push(p.hitSet); p.hitSet = null; }
      if (p.crushSet && this._setPool.length < 96) { p.crushSet.clear(); this._setPool.push(p.crushSet); p.crushSet = null; }
    }
    list[i] = list[list.length - 1];
    list.pop();
  }

  spawn(o) {
    if (this.list.length >= this.max) return null;
    const p = {
      kind: 'bullet', team: 0, x: 0, y: 1.6, z: 0, ang: 0, speed: 40, life: 1, dmg: 10, r: 0.2, aoe: 0,
      color: 0xffd36b, k: 2.4, wid: 0.14, len: 0.9, pierce: false, target: null, turn: 0, crit: false, hitSet: null, trailT: 0, age: 0,
      ...o,
    };
    let wid = o.wid, len = o.len, r = o.r;
    // every shot is a bigger object than its raw numbers say
    if (p.kind !== 'flame') {
      wid = (wid || 0.2) * (p.team === 0 ? 1.4 : 1.2);
      len = (len || 0.6) * 1.15;
      r = (r || 0.2) * 1.12;
    }
    // hostile fire is slower and heavier so it can be read and dodged
    if (p.team === 1 && p.kind === 'bullet' && !p.turn) {
      p.speed *= 0.8;
      p.life *= 1.25;
      wid = (wid || 0.3) * 1.25;
      r = (r || 0.26) * 1.15;
      p.dmg *= 1.2;
      if (!this.game.horror) len = Math.min(len || 0.5, wid * 1.7);
    } else if (p.team === 0 && p.kind === 'bullet' && !this.game.horror) {
      // market shots are round blobs of food, not tracers
      const bw = wid || 0.14;
      wid = bw * 1.5;
      len = Math.min(len || 1, bw * 2.4);
    }
    if (wid !== undefined) p.wid = wid;
    if (len !== undefined) p.len = len;
    if (r !== undefined) p.r = r;
    p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
    p.x0 = p.x; p.z0 = p.z;
    p.life0 = p.life;
    if (p.team === 0 && this.game.horror && WAR_TINT[p.style]) p.color = WAR_TINT[p.style];
    if (p.team === 0 && p.style && p.sp === undefined) { const mu = this.game.player && this.game.player.mun; const s = mu ? mu.all || (p.style === mu.wlId ? mu.wl : p.style === mu.wrId ? mu.wr : null) || null : null; if (s && (PROJ_ARCH[p.style] || FOOD[p.style] || WAR[p.style] || TRAILS[p.style])) { p.sp = null; p.garnish = s; } else p.sp = s; }
    { const st = this.game.structs; p.gy = o.gy ?? (st ? st.heightAt(p.x, p.z, p.y - 0.6) : 0); }
    if (p.kind === 'flame' || p.pierce) p.hitSet = this._takeSet();
    this.list.push(p);
    return p;
  }

  // Where a lobbed shell stops. Every lob has a height it clears (`over`): it flies over anything on its line that is no
  // taller than that (low cover for a flat arc, walls and stalls for an ordinary one, all but towers for a high one),
  // strikes the face of anything taller, and never comes down through a roof: a building shelters whoever is inside from a
  // shell thrown from outside, and a shell thrown from indoors hits the ceiling. Returns { k, ob, roof }: k = 1 when it lands
  // on its mark, less when it is stopped that share of the way along. (A bridge deck is handled where it lands: `top`.)
  lobPath(x0, z0, x1, z1, over = LOB.over) {
    const g = this.game, W = g.world, S = g.structs, out = this._lp || (this._lp = { k: 1, ob: null, roof: false });
    out.k = 1; out.ob = null; out.roof = false;
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz);
    if (d < 0.6 || !W || !W.obstacles) return out;
    // the first point along the throw that is inside this footprint (0..1), or 2 when it never is
    const enter = (cx, cz, hx, hz) => {
      let t0 = 0, t1 = 1;
      if (Math.abs(dx) < 1e-8) { if (Math.abs(x0 - cx) > hx) return 2; } else { let a = (cx - hx - x0) / dx, c = (cx + hx - x0) / dx; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return 2; }
      if (Math.abs(dz) < 1e-8) { if (Math.abs(z0 - cz) > hz) return 2; } else { let a = (cz - hz - z0) / dz, c = (cz + hz - z0) / dz; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return 2; }
      return t0;
    };
    let best = 2;
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1), az = Math.min(z0, z1), bz = Math.max(z0, z1);
    const checkOb = (o) => {
      if (!o.alive || !(o.h > over) || o.x + o.hx < ax || o.x - o.hx > bx || o.z + o.hz < az || o.z - o.hz > bz) return;
      if (Math.abs(x0 - o.x) < o.hx + 0.3 && Math.abs(z0 - o.z) < o.hz + 0.3) return; // what the thrower is leaning on
      const t = enter(o.x, o.z, o.hx, o.hz); if (t < best) { best = t; out.ob = o; out.roof = false; }
    };
    if (W.forEachObInBox) W.forEachObInBox(ax, az, bx, bz, checkOb);
    else for (const o of W.obstacles) checkOb(o);
    if (S && S.buildings) { // roofs: out of the room the thrower is in, or into one they are not in
      let B0 = S.buildingAt(x0, z0), B1 = S.buildingAt(x1, z1); if (B0 && B0.roofDown) B0 = null; if (B1 && B1.roofDown) B1 = null; // (a roof that has come down stops nothing)
      if (B0 && B0 !== B1 && best > 0.02) { best = 0.02; out.ob = null; out.roof = true; }
      for (const B of S.buildings) { if (B.roofDown || B === B0 || (B !== B1 && over >= LOB.ridge)) continue; const t = enter(B.x, B.z, B.hx, B.hz); if (t < best) { best = t; out.ob = null; out.roof = true; } } // (a high arc passes over a building that merely stands in between)
    }
    if (best <= 1) out.k = Math.max(0.02, best - 0.3 / d); else out.ob = null;
    return out;
  }
  // True when a shell lobbed from (x0, z0) that clears `over` comes down on (x1, z1): hostiles ask before they throw.
  lobClear(x0, z0, x1, z1, over) { return this.lobPath(x0, z0, x1, z1, over).k >= 1; }

  // o: team, x0 y0 z0 (where it leaves), x1 z1 (the mark), T (flight time), height (of the arc), dmg, aoe, color and
  //   zone      a patch left where it lands                skip     hops on along its line that many times
  //   cluster   bomblets thrown out where it lands        sticky   seconds it sits on what it landed on before going off
  //   air       bursts overhead (drawn high)               tg/seek  it steers its mark onto this target, that many units a second
  //   rider     status riders for everything in the blast  own      one of the player's own weapons: marked in the player's colour
  //   mark      a telegraph handle that is already counting down to this landing (hostile wind-ups make their own)
  //   hitR      the blast's own radius when it is smaller than the marked circle (a blast reaches a body's edge, a mark is read from its centre)
  lob(o) {
    const mesh = this.lobPool.find((m) => !m.visible);
    if (!mesh) return null;
    const g = this.game;
    const L = { team: 1, x0: 0, y0: 2, z0: 0, x1: 0, z1: 0, T: 1.4, t: 0, dmg: 40, aoe: 3, color: 0xff4030, height: 9, mesh, kEnd: 1, ...o };
    if (L.free === undefined) L.free = L.team === 0 && !L.own && o.over === undefined; // back units and level machines keep their own rule ("ignores cover"); arm weapons and everything hostile obey cover
    if (L.over === undefined) L.over = Math.min(LOB.high, Math.max(LOB.over, L.height));
    if (!L.free) { const p = this.lobPath(L.x0, L.z0, L.x1, L.z1, L.over); if (p.k < 1) { L.kEnd = p.k; L.blocked = true; L.roof = p.roof; L.ob = p.ob; } }
    mesh.visible = true; mesh.userData.sh.visible = true;
    const A = L.style ? PROJ_ARCH[L.style] : null;
    mesh.geometry = this.geos[(A && A.lob) || (L.team === 0 ? 'lob_dumpling' : 'orb_core')] || this.geos.lob_dumpling;
    mesh.rotation.set(0, Math.atan2(L.x1 - L.x0, L.z1 - L.z0), 0);
    const size = L.size || clamp(0.46 + L.aoe * 0.14, 0.44, 1.15); mesh.scale.setScalar(size); L.size = size;
    { const F = this.food && L.team === 0 ? FOOD[L.style] : null, Wl = !this.food && L.team === 0 ? WAR[L.style] : null; // the weapon's own shape: an egg is egg-shaped
      if (F && F[2]) mesh.scale.set(size, size * F[2], size); else if (Wl) mesh.scale.set(size * Wl[0], size * (Wl[2] || 1), size * Wl[1]);
      mesh.material.color.set(F ? (Array.isArray(F[0]) ? F[0][(Math.random() * F[0].length) | 0] : F[0]) : this.food ? (L.team === 0 ? (L.color || 0xf2dcb8) : 0xd8442f) : 0x585c68);
      if (!this.food) mesh.material.color.lerp(_c.set(L.team === 0 ? WAR_TINT[L.style] ?? L.color : 0xff4030), L.team === 0 ? 0.72 : 0.55); // a lit shell: a dark one is lost against the night (WAR_TINT: the war colour a weapon's look calls for)
      const rim = mesh.userData.sh.userData.rim; if (rim) rim.material.color.set(L.team === 0 ? teleColor('own') : 0xff4030); }
    this.lobs.push(L);
    // the mark: where it will really come down (short of the aim when something tall is in the way), filling as it falls
    const k = L.kEnd, mx = L.x0 + (L.x1 - L.x0) * k, mz = L.z0 + (L.z1 - L.z0) * k, mr = L.blocked ? Math.max(0.7, L.aoe * LOB.dud) : L.aoe;
    if (L.mark) { if (L.blocked) { L.mark.x = mx; L.mark.z = mz; L.mark.r = mr; } } // the thrower marked it when the wind-up began; if something has since got in the way, the mark goes where it will burst
    else if (L.team === 1) L.mark = tele(g).circle(mx, mz, mr, L.T * k, 'blast');
    else if (L.own && !L.sub) L.mark = tele(g).circle(mx, mz, mr, L.T * k, 'own');
    else if (L.own) g.fx.ring(mx, mz, mr, mr, L.T * k, teleColor('own'), 1.4, 0.08, false);
    else g.fx.telegraph(L.x1, L.z1, L.aoe, L.T, 0x6ff2ff);
    return L;
  }

  // One pull of the trigger on a lobbed weapon (player.js calls this with the shot it has already rolled).
  /** @param {any} P @param {any} d @param {any} m @param {number} dmg @param {number} spread @param {number} ang0 @param {boolean} crit @param {number} [R] @param {{ focus?: boolean, aoeK?: number, tk?: number, lcK?: number, encore?: boolean } | null} [O] */
  fireLob(P, d, m, dmg, spread, ang0, crit, R = 1, O = null) {
    const g = this.game, LB = d.lob || {}, range = d.range * R, rd = d.rider || {}, X = P.ext || {};
    const dx = P.aimPoint.x - P.x, dz = P.aimPoint.z - P.z, dist = Math.hypot(dx, dz) || 1, k = Math.min(1, range / dist), reach = Math.min(dist, range);
    const tx = P.x + dx * k + rand(-spread, spread), tz = P.z + dz * k + rand(-spread, spread);
    const lcK = (O && O.lcK) || 0, tkBase = LB.tkFull !== undefined ? (LB.tk || 1) + (LB.tkFull - (LB.tk || 1)) * lcK : (LB.tk || 1);
    const T = (0.28 + reach * 0.022) * tkBase * ((O && O.tk) || 1), height = lobHeight(LB, reach) * (1 + 0.35 * lcK);
    const over = lcK > 0.75 && d.lobCharge && d.lobCharge.overHi ? d.lobCharge.overHi : (LB.over ?? LOB.over);
    const aoe = d.aoe * ((O && O.aoeK) || 1) * (X.pierce ? 1.12 : 1), ap = !!(d.ap || rd.ap || X.pierce);
    const shove = LB.shove ? LB.shove * (1 + 0.35 * lcK) : (d.modKnock && d.modKnock > 1 ? 5 * (d.modKnock - 1) : 0), breach = LB.breach ? LB.breach * (1 + 0.25 * lcK) : 0;
    const heavy = !!(LB.heavy || lcK > 0.65), rFull = (d.modId || d.modMarkN) ? { ...rd, modId: d.modId, modMarkN: d.modMarkN } : rd, rider = aoeRider(rFull) ? rFull : null, airMul = rd.air || 0;
    const homeTg = !LB.seek && X.homing ? g.nearestEnemy(tx, tz, 5.5) : null;
    const encore = !!(O && O.encore);
    if (LB.carpet) {
      const C = LB.carpet, ux = dx / dist, uz = dz / dist;
      for (let i = 0; i < C.n; i++) {
        const u = clamp(reach + (i - (C.n - 1) * 0.35) * C.step, 2.4, range + C.step * 0.75);
        const cx = P.x + ux * u + rand(-spread * 0.35, spread * 0.35), cz = P.z + uz * u + rand(-spread * 0.35, spread * 0.35);
        this.lob({ team: 0, own: true, sub: i > 0, style: d.id, modId: d.modId, encore: encore && i === 0, crit, x0: m.x, y0: m.y, z0: m.z, x1: cx, z1: cz, T: T + i * (C.dt || 0.08), dmg, aoe, height: height * (1 + i * 0.06), over, color: d.color,
          zone: rd.zone, rider, shove, breach, heavy, ap, airMul, tg: homeTg, seek: homeTg ? 5.5 : 0, size: LB.size });
      }
    } else {
      const n = LB.n || 1;
      let near = null;
      if (LB.seek) { near = []; for (const e of g.enemyTargets) if (e.alive && !e.untargetable && Math.hypot(e.x - tx, e.z - tz) < LB.seek) near.push(e); near.sort((a, b) => Math.hypot(a.x - tx, a.z - tz) - Math.hypot(b.x - tx, b.z - tz)); }
      const skipN = (LB.skip || 0) + (!LB.skip && n === 1 && (X.bounce || d.modRicochet) ? 1 : 0), skipK = LB.skip ? 0.72 : 0.45;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ang0, rr = n > 1 ? (O && O.focus ? 0.35 : LB.ring || 2) : 0, tg = near && near.length ? near[i % near.length] : homeTg;
        this.lob({ team: 0, own: true, sub: !!LB.seek, style: d.id, modId: d.modId, encore: encore && i === 0, crit, x0: m.x, y0: m.y, z0: m.z, x1: (near && tg) ? tg.x : tx + Math.sin(a) * rr, z1: (near && tg) ? tg.z : tz + Math.cos(a) * rr, T: T * (1 + i * (LB.seek ? 0.035 : 0.045)), dmg, aoe, height: height * (LB.seek ? 1 + (i % 3) * 0.12 : 1), over, color: d.color,
          zone: rd.zone, rider, skip: skipN, skipK, cluster: LB.cluster || 0, sticky: LB.sticky || 0, air: LB.air || 0, airMul, shove, breach, pullImp: LB.pullImp || 0, heavy, ap, tg, seek: (near && tg) ? (LB.seekSpd || 16) : tg ? 6.5 : 0, size: LB.size || (lcK > 0.2 ? clamp(0.46 + aoe * 0.14, 0.46, 1.3) : undefined) });
      }
    }
    if (X.split) {
      const rx = (dz / dist) * 1.65, rz = -(dx / dist) * 1.65, sgn = (P._lobS = -(P._lobS || -1));
      this.lob({ team: 0, own: true, sub: true, style: d.id, crit, x0: m.x, y0: m.y, z0: m.z, x1: tx + rx * sgn, z1: tz + rz * sgn, T: T * 1.07, dmg: dmg * 0.45, aoe: aoe * 0.82, height: height * 0.92, over, color: d.color,
        zone: null, rider, cluster: LB.cluster ? Math.max(2, LB.cluster >> 1) : 0, air: LB.air || 0, shove: shove * 0.6, ap, size: 0.38 });
    }
    g.fx.smoke(m.x, m.y, m.z, heavy ? 5 : 3, heavy ? 0.65 : 0.45); g.fx.shake(heavy ? 0.18 : 0.09);
  }

  // Manual mid-air airburst for cluster lobs (`lob.detonate`): pops the earliest in-flight shell right over whatever is beneath it.
  detonateLob(styleId) {
    const g = this.game;
    for (let i = 0; i < this.lobs.length; i++) {
      const L = this.lobs[i];
      if (L.team !== 0 || L.style !== styleId || L.sub || L.stuck || L.t < 0.14) continue;
      const k = Math.min(L.kEnd, L.t / L.T);
      const x = L.x0 + (L.x1 - L.x0) * k, y = L.y0 * (1 - k) + 4 * L.height * k * (1 - k), z = L.z0 + (L.z1 - L.z0) * k;
      if (L.mark) L.mark.cancel();
      L.mesh.visible = false; L.mesh.userData.sh.visible = false;
      this.lobs.splice(i, 1);
      if (g.floatText && !(this._abSay > g.time)) { this._abSay = (g.time || 0) + 2.2; g.floatText(x, y + 1.2, z, this.food ? 'Pop!' : 'AIRBURST', 'crit'); }
      this._lobLand({ ...L, air: 1, airY: Math.max(1.8, y), detBonus: 1.15 }, x, z);
      return true;
    }
    return false;
  }

  // the two landing rings (hidden until used); also made by the warm-up (warmlist.js 'lob-aim') so their material compiles behind the loading screen
  _makeAim() {
    if (this.aim) return this.aim;
    const g = this.game, geo = new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), dot = new THREE.CircleGeometry(0.1, 10).rotateX(-Math.PI / 2);
    this.aim = [0, 1].map(() => { const grp = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }); const ring = new THREE.Mesh(geo, mat), c = new THREE.Mesh(dot, mat); for (const q of [ring, c]) { q.layers.set(1); q.frustumCulled = false; q.renderOrder = 6; grp.add(q); } grp.visible = false; g.scene.add(grp); return { grp, ring, mat }; });
    return this.aim;
  }

  // Thin rings on the ground where each lobbed weapon in the player's hands would land right now: on the cursor inside its
  // reach, at the end of its reach beyond that, and small and blinking on the face of whatever would stop the shell.
  _aimRings() {
    const g = this.game, P = g.player, guns = P && P.guns;
    if (!this.aim) {
      if (!guns || !guns.some((q) => q.def && q.def.wk === 'lob')) return;
      this._makeAim();
    }
    if (!this.aim) return;
    const on = P && P.alive && g.state === 'play' && P.control !== false && P.aimPoint;
    for (let i = 0; i < 2; i++) {
      const A = this.aim[i], gun = guns && guns[i], d = gun && gun.def;
      if (!on || !d || d.wk !== 'lob') { A.grp.visible = false; continue; }
      const LB = d.lob || {}, lcK = d.lobCharge && gun._lcOn ? clamp((gun.lobChg || 0) / d.lobCharge.t, 0, 1) : 0;
      const stillK = d.still ? clamp((P.stillT || 0) / d.still.t, 0, 1) : 0;
      const aoeMul = (d.still ? 1 + d.still.aoe * stillK : 1) * (d.lobCharge ? 1 + d.lobCharge.aoe * lcK : 1) * (gun.fxAoe || 1) * (P.ext && P.ext.pierce ? 1.12 : 1);
      const over = lcK > 0.75 && d.lobCharge && d.lobCharge.overHi ? d.lobCharge.overHi : (LB.over ?? LOB.over);
      const range = d.range * ((P.stats && P.stats.rangeMul) || 1), dx = P.aimPoint.x - P.x, dz = P.aimPoint.z - P.z, dist = Math.hypot(dx, dz) || 1, k = Math.min(1, range / dist);
      const x1 = P.x + dx * k, z1 = P.z + dz * k, sx = P.x + (dx / dist) * 0.9, sz = P.z + (dz / dist) * 0.9, p = this.lobPath(sx, sz, x1, z1, over);
      const ringExtra = LB.n > 1 ? (d.focus && gun.heldN > 0 ? 0.35 : LB.ring || 2) : 0;
      const baseR = d.exotic === 'onionring' && d.exo ? (d.exo.hoopR || 6.2) : (d.aoe || 2);
      const x = sx + (x1 - sx) * p.k, z = sz + (z1 - sz) * p.k, stop = p.k < 1, r = stop ? 0.7 : Math.max(0.8, baseR * aoeMul + ringExtra);
      A.grp.visible = true; A.grp.position.set(x, (g.world.heightAt ? g.world.heightAt(x, z, P.gy || 0) || 0 : 0) + 0.13, z); A.ring.scale.setScalar(r);
      A.mat.color.set(teleColor('own')); A.mat.opacity = stop ? (Math.sin((g.time || 0) * 18) > 0 ? 0.95 : 0.25) : 0.72 + 0.2 * Math.sin((g.time || 0) * 5 + i * 2);
    }
  }

  // Remove enemy shots inside a melee arc (blade deflect).
  clearArc(x, z, ang, range, halfAngle) {
    let n = 0;
    for (const p of this.list) {
      if (p.team !== 1) continue;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d > range) continue;
      if (Math.abs(angDiff(ang, Math.atan2(dx, dz))) > halfAngle) continue;
      p.life = -1; p.dead = true; n++;
      this.game.fx.sparks(p.x, p.y, p.z, 3, p.color, 6);
    }
    return n;
  }

  clearTeam(team) { for (const p of this.list) if (p.team === team) { p.dead = true; p.life = -1; this.game.fx.sparks(p.x, p.y, p.z, 2, p.color, 4); } }

  update(dt) {
    const g = this.game, fx = g.fx, world = g.world;
    const list = this.list;
    if (this.reels && this.reels.length) this._reelTick(dt); // harpooned frames being dragged in
    let gridBuilt = false;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (p.dead) { list[i] = list[list.length - 1]; list.pop(); continue; }
      p.life -= dt; p.age += dt;
      // thrown blades turn round at half range and come back through whatever they passed
      if (p.trail && (p.trailT = (p.trailT || 0) - dt) <= 0) { p.trailT = 0.22; g.zones.add({ x: p.x, z: p.z, r: 1.4, t: 3.5, type: p.trail }); }
      if (p.ret && !p.back && p.life < p.life0 * 0.5) { p.back = true; p.vx = -p.vx; p.vz = -p.vz; p.ang += Math.PI; if (p.hitSet) p.hitSet.clear(); }
      if (p.life <= 0) {
        if (p.ghost) { list[i] = list[list.length - 1]; list.pop(); continue; }
        if (!p.dead && p.canister) { ruptureCanister(g, p, null); list[i] = list[list.length - 1]; list.pop(); continue; }
        if (!p.dead && p.bunker) { embedBunker(g, p, null); list[i] = list[list.length - 1]; list.pop(); continue; }
        if (!p.dead && p.team === 1 && p.epCluster) epClusterPop(g, p, null);
        if (p.kind === 'flame' && p.team === 0 && this.food && FLAME[p.style] && Math.random() < 0.12) fx.splat(p.x, p.z, 0.3, FLAME[p.style].cs[0]); // a sauce lands where its reach ends
        if (!p.dead && !p.aoe && p.kind === 'bullet' && p.team === 0 && Math.random() < 0.3) { fx.splat(p.x, p.z, 0.22 + (p.wid || 0.2) * 0.6, this.food ? this._foodCol(p) : undefined); fx.dust(p.x, p.z, 1, 0.25, 1); }
        if (!p.dead && p.aoe && p.kind !== 'flame') { if (p.style) wfx(p.style, 'impact', g, p); if (p.zone) g.zones.add({ ...p.zone, x: p.x, z: p.z, style: p.team === 0 ? p.style : undefined }); if (p.frag) this._frag(p); if (p.aoe && aoeRider(p)) this._aoeStatus(p); if (p.ram) this._ram(p, p.vx / (p.speed || 1), p.vz / (p.speed || 1)); g.explode(p.x, p.z, p.aoe, p.dmg, p.team, { y: p.y, color: p.color, profile: explosionProfile(p.style, g.horror), crit: p.crit, heavy: !!p.heavy, wc: p.heavy ? 'heavy' : p.wc }); }
        this._dropAt(list, i);
        continue;
      }
      if (!p.ghost && p.team === 0 && rmProjStep(g, p, dt)) {
        this._dropAt(list, i);
        continue;
      }
      if (!p.ghost && p.team === 1 && epStep(g, p, dt)) {
        this._dropAt(list, i);
        continue;
      }
      if (p.noHit) {
        const sn = Math.hypot(p.vx, p.vz) || 1;
        this._trail(p, p.vx / sn, p.vz / sn, dt);
        continue;
      }
      if (p.turn) {
        if (!p.target || !p.target.alive) p.target = p.team === 0 ? g.nearestEnemy(p.x + p.vx * 0.3, p.z + p.vz * 0.3, 16) : g.player;
        const t = p.target;
        if (t && t.alive && p.age > 0.12) {
          const want = Math.atan2(t.x - p.x, t.z - p.z);
          p.ang += clamp(angDiff(p.ang, want), -p.turn * dt, p.turn * dt);
          if (p.accel) p.speed = Math.min(p.maxSpeed || 40, p.speed + p.accel * dt);
          p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
        }
      }
      const step = Math.hypot(p.vx, p.vz) * dt;
      const spdNow = Math.hypot(p.vx, p.vz) || p.speed || 1;
      const dx = p.vx / spdNow, dz = p.vz / spdNow;
      if (p.ghost) { p.x += dx * step; p.z += dz * step; this._trail(p, dx, dz, dt); continue; } // the look of an instant shot (ghost): it flies the line, hits nothing
      let hitT = step, hitOb = null, hitTarget = null;
      const od = world.rayHit(p.x, p.z, dx, dz, step, p.gy > 2.2 ? p.gy + 1.15 : 0); // shots from up on a bridge clear ground cover while stopping on tall towers
      if (od < step) { hitT = od; hitOb = world.ray.ob; }
      // seam (cmb-squads, formations.js): a linked shield wall stops a straight shot that meets it from the front. The shot lands on the nearest linked bearer as a frontal hit (lobs are not asked: they go over)
      let wallE = null; if (p.team === 0 && !(p.gy > 2.2) && g.tactics && g.tactics.wallHit) { const wb = g.tactics.wallHit(p.x, p.z, dx, dz, hitT); if (wb) { hitT = wb.t; wallE = wb.e; hitOb = null; } }
      if (p.bunker && !p.drilled && (hitOb || wallE)) {
        const dtDrill = hitT;
        p.drilled = true;
        p.life = Math.min(p.life, 4.5 / (p.speed || 28));
        fx.sparks(p.x + dx * dtDrill, p.y, p.z + dz * dtDrill, 8, p.color, 10, dx, dz);
        if (hitOb && hitOb.hp !== undefined) g.damageObstacle(hitOb, p.dmg * 0.5);
        hitT = step; hitOb = null; wallE = null;
      }
      const targets = p.team === 0 ? g.enemyTargets : g.allyTargets;
      const pr = p.kind === 'flame' ? 0.3 + (1 - p.life / p.life0) * 0.9 : p.r;
      let cand = targets;
      if (p.team === 0 && targets.length > 10) {
        if (!gridBuilt) { this.enemyGrid.build(targets); gridBuilt = true; }
        const ex = p.x + dx * hitT, ez = p.z + dz * hitT;
        cand = this.enemyGrid.queryBox(Math.min(p.x, ex) - pr, Math.min(p.z, ez) - pr, Math.max(p.x, ex) + pr, Math.max(p.z, ez) + pr);
      }
      for (let j = 0; j < cand.length; j++) {
        const t = cand[j];
        if (!t.alive || t.untargetable || t === p.skip || (p.hitSet && p.hitSet.has(t)) || (p.crushSet && p.crushSet.has(t))) continue;
        if (t.covered && p.gy > 2.2) continue;
        const tx = t.x - p.x, tz = t.z - p.z;
        const u = clamp(tx * dx + tz * dz, 0, hitT);
        const cx = tx - dx * u, cz = tz - dz * u;
        const rr = t.radius + pr;
        if (cx * cx + cz * cz < rr * rr) { hitT = Math.max(0, u - 0.1); hitTarget = t; hitOb = null; }
      }
      if (wallE && !hitTarget) { hitTarget = wallE; p.pierceLeft = 0; p.hitSet = null; p.chain = 0; } // (nothing pierces or chains through the wall)
      p.x += dx * hitT; p.z += dz * hitT;
      if (hitTarget) {
        if (p.team === 1 && p.stickPip && epStickPip(g, hitTarget, p)) {
          if (p.epCluster) epClusterPop(g, p, hitTarget);
          this._dropAt(list, i);
          continue;
        }
        if (p.team === 0 && p.epReflected) epOnReflectedHit(g, hitTarget, p.dmg);
        if (p.team === 1 && p.epCluster) epClusterPop(g, p, hitTarget);
        if (p.team === 0 && (p.exoClack || p.exoKettle) && ewOnProjHit(g, p, hitTarget, dx, dz)) {
          this._dropAt(list, i);
          continue;
        }
        if (p.tetherSide && p.tetherMate && !p.tetherMate.dead && !p.wrapState && startBolasWrap(g, p, hitTarget)) {
          this._trail(p, dx, dz, dt);
          continue;
        }
        if (p.crushSwarm && (hitTarget.type === 'swarm' || hitTarget.type === 'roller' || hitTarget.arm === 'swarm' || (hitTarget.def && hitTarget.def.swarm))) {
          (p.crushSet || (p.crushSet = this._takeSet())).add(hitTarget);
          g.damage(hitTarget, p.dmg * 0.85, { x: p.x, z: p.z, y: p.y, crit: p.crit, dx, dz, kind: 'ram' });
          if (hitTarget.knock) hitTarget.knock(dx * 8, dz * 8);
          p.x += dx * (step - hitT); p.z += dz * (step - hitT);
          this._trail(p, dx, dz, dt);
          continue;
        }
        if (p.bunker) {
          embedBunker(g, p, hitTarget);
          this._dropAt(list, i);
          continue;
        }
        if (p.canister) ruptureCanister(g, p, hitTarget);
        if (p.chain > 0) {
          p.chain = 0;
          let best = null, bd = 81;
          for (const t of targets) { if (t === hitTarget || !t.alive || t.untargetable) continue; const q = (t.x - p.x) ** 2 + (t.z - p.z) ** 2; if (q < bd) { bd = q; best = t; } }
          if (best) { this.spawn({ team: p.team, kind: 'bullet', x: p.x, y: p.y, z: p.z, ang: Math.atan2(best.x - p.x, best.z - p.z), speed: p.speed, life: 0.5, dmg: p.dmg * 0.6, color: p.style ? p.color : 0xffffff, wid: 0.1, len: 0.8, crit: p.crit, style: p.style, sp: p.sp }); fx.sparks(p.x, p.y, p.z, 3, 0xffffff, 6); }
        }
        if (!p.hitSet && p.pierceLeft > 0) { p.hitSet = this._takeSet(); p.limited = true; }
        if (p.hitSet) {
          p.hitSet.add(hitTarget);
          if (p.grind) {
            const G = p.grind, tickD = p.dmg * G.k;
            p._fullSpd = p._fullSpd || p.speed;
            p.grindWait = G.dt * (G.n - 1);
            this._status(p, hitTarget);
            g.damage(hitTarget, tickD, { x: p.x, z: p.z, y: p.y, crit: p.crit, dx, dz, kind: p.kind });
            if (fx.later) {
              for (let gn = 1; gn < G.n; gn++) {
                fx.later(gn * G.dt, () => {
                  if (!hitTarget.alive) return;
                  g.damage(hitTarget, tickD, { x: hitTarget.x, z: hitTarget.z, y: p.y, crit: p.crit, dx, dz, kind: p.kind });
                  fx.sparks(hitTarget.x, p.y, hitTarget.z, 4, p.color, 8, dx, dz);
                  if (!hitTarget.alive) this._onKill(p, hitTarget);
                });
              }
            }
          } else {
            this._status(p, hitTarget);
            g.damage(hitTarget, p.dmg, { x: p.x, z: p.z, y: p.y, crit: p.crit, dx, dz, kind: p.kind, wc: p.wc });
            if (!hitTarget.alive) this._onKill(p, hitTarget);
          }
          if (p.team === 0 && p.encore && !p._encDone) { p._encDone = true; fireEncoreBurst(g, hitTarget.x, p.y || 1.2, hitTarget.z, p.dmg * 0.42, p.crit); }
          if (p.limited && --p.pierceLeft < 0) { list[i] = list[list.length - 1]; list.pop(); continue; }
          p.x += dx * (step - hitT); p.z += dz * (step - hitT);
        } else {
          fx.pri(p.team === 0 ? 1 : 0, () => this._impact(p, hitTarget, dx, dz)); // your hits keep their feedback when the particle budget is tight
          this._dropAt(list, i);
          continue;
        }
      } else if (hitOb && p.team === 1) {
        const epOb = epObstacleHit(g, p, hitOb);
        if (epOb === 'shattered') { list[i] = list[list.length - 1]; list.pop(); continue; }
        if (epOb !== 'bounced') {
          if (p.epCluster) epClusterPop(g, p, null);
          if (p.kind !== 'flame') fx.pri(0, () => this._impact(p, null, dx, dz, hitOb));
          if (hitOb.hp !== undefined) g.damageObstacle(hitOb, p.dmg);
          this._dropAt(list, i);
          continue;
        }
      } else if (hitOb && p.bounce > 0 && (p.kind === 'bullet' || p.kind === 'shell' || p.kind === 'plasma')) {
        p.bounce--;
        applySmartBounce(g, p, hitOb);
        if (hitOb.hp !== undefined) g.damageObstacle(hitOb, p.dmg);
      } else if (hitOb) {
        if (p.canister) ruptureCanister(g, p, null);
        if (p.bunker) { embedBunker(g, p, null); list[i] = list[list.length - 1]; list.pop(); continue; }
        if (p.kind !== 'flame') fx.pri(p.team === 0 ? 1 : 0, () => this._impact(p, null, dx, dz, hitOb));
        if (hitOb.hp !== undefined) g.damageObstacle(hitOb, p.dmg);
        this._dropAt(list, i);
        continue;
      }
      if (Math.abs(p.x) > world.half + 2 || Math.abs(p.z) > world.half + 2) { list[i] = list[list.length - 1]; list.pop(); continue; }
      this._trail(p, dx, dz, dt);
    }
    // lobs
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const L = this.lobs[i];
      const M = L.mesh, sh = M.userData.sh, mine = L.team === 0;
      if (L.stuck) { // a sticky charge: it rides whatever it landed on, ticking, then goes off where that has got to
        const S = L.stuck, t = S.tg && S.tg.alive ? S.tg : null; S.t -= dt;
        if (t) { L.x1 = t.x; L.z1 = t.z; L.stuckTg = t; control(t, 'slow', 0.22); }
        const gy = t ? t.gy || 0 : S.gy;
        M.position.set(L.x1, gy + (t ? 1.7 : 0.3), L.z1);
        if (L.style === 'w_bunker') { M.rotation.z += dt * 32; M.scale.set(L.size * 0.95, L.size * 0.95, L.size * 1.45); if (Math.random() < dt * 28) fx.sparks(L.x1, gy + (t ? 1.7 : 0.3), L.z1, 1, L.color, 5); }
        else M.scale.setScalar(L.size * (1 + 0.25 * Math.sin(S.t * 26)));
        sh.visible = false;
        if (L.mark) { L.mark.x = L.x1; L.mark.z = L.z1; }
        if ((S.bt -= dt) <= 0) { S.bt = Math.max(0.07, S.t * 0.22); fx.ring(L.x1, L.z1, 0.3, 1.1, 0.16, L.team === 0 ? OWN_RING : L.color, 1.8, gy + 0.2, false); if (g.audio.ctx && g.audio.vol > 0) g.audio.tone('square', 1500, 1500, 0.03, 0.05); }
        if (S.t <= 0) { this.lobs.splice(i, 1); M.visible = false; this._lobLand(L, L.x1, L.z1); }
        continue;
      }
      if (!mine) epLobStep(g, L);
      L.t += dt;
      if (L.seek && L.tg && L.tg.alive && !L.blocked) { // a seeking shell drags its own mark after the target it was given
        const sx = L.tg.x - L.x1, sz = L.tg.z - L.z1, sd = Math.hypot(sx, sz); if (sd > 0.01) { const q = Math.min(1, (L.seek * dt) / sd); L.x1 += sx * q; L.z1 += sz * q; if (L.mark) { L.mark.x = L.x1; L.mark.z = L.z1; } }
      }
      const k = Math.min(L.kEnd, L.t / L.T);
      const x = L.x0 + (L.x1 - L.x0) * k, y = L.y0 * (1 - k) + 4 * L.height * k * (1 - k), z = L.z0 + (L.z1 - L.z0) * k;
      M.position.set(x, y, z);
      const tdx = (L.x1 - L.x0) / (L.T || 1), tdy = (-L.y0 + 4 * L.height * (1 - 2 * k)) / (L.T || 1), tdz = (L.z1 - L.z0) / (L.T || 1);
      M.rotation.x += dt * (L.style === 'w_melon' || L.style === 'w_siegegun' ? 5.5 : 9);
      M.rotation.z += dt * 2.8;
      if (fx.streak3D && L.t > 0.04) {
        const A = L.style ? PROJ_ARCH[L.style] : null;
        const sc = this.food ? (mine ? ((A && A.streak) || L.color) : 0xff9ab8) : (mine ? L.color : 0xff4030);
        const sl = clamp(Math.hypot(tdx, tdy, tdz) * (L.sub ? 0.055 : 0.085), 0.7, 2.9);
        fx.streak3D(x, y, z, tdx, tdy, tdz, sl, (L.sub ? 0.16 : 0.28) * L.size, sc, g.horror ? 1.85 : 1.25);
        if (g.horror && !L.sub) fx.streak3D(x, y, z, tdx, tdy, tdz, sl * 0.55, 0.11 * L.size, 0xffffff, 2.4);
      }
      { const fy = (g.world.heightAt ? g.world.heightAt(x, z, 99) || 0 : 0), up = Math.max(0, y - fy), s = (0.45 + L.size * 0.9) * clamp(1.4 - up * 0.07, 0.6, 1.4); sh.position.set(x, fy + 0.07, z); sh.scale.setScalar(s); }
      // the trail: a steady line of puffs so the whole arc can be read, in the weapon's own shapes when it is one of yours
      if ((L.trT = (L.trT || 0) - dt) <= 0) {
        L.trT = L.sub ? 0.05 : 0.025;
        if (g.horror) { if (!L.sub) fx.lit.spawn(x, y, z, 0, 0.2, 0, 0.6, 0.16 * L.size + 0.05, 0.4 * L.size, 0x2a282e, 0x121114, 0, 1); fx.glow.spawn(x, y, z, 0, 0, 0, 0.5, 0.3 * L.size + 0.08, 0.03, 0xffffff, mine ? L.color : 0xff4030, 0, 0, 0, 2.4); }
        else { fx.glow.spawn(x, y, z, 0, 0.1, 0, 0.5, 0.22 * L.size + 0.08, 0.03, 0xffffff, mine ? 0xffffff : 0xffc0e0, 0, 0, 0, 1.6); if (!L.sub) fx.lit.spawn(x, y, z, 0, 0.2, 0, 0.45, 0.14 * L.size + 0.05, 0.3 * L.size, 0xffffff, mine ? 0xfff0dc : 0xffd0e0, 0, 2); }
      }
      if (mine && L.style) { const pp = L.pp || (L.pp = { age: 0, color: L.color, fs: (Math.random() * 8) | 0, style: L.style }), dd = Math.hypot(L.x1 - L.x0, L.z1 - L.z0) || 1; pp.x = x; pp.y = y; pp.z = z; pp.age = L.t; wfx(L.style, 'flight', g, pp, (L.x1 - L.x0) / dd, (L.z1 - L.z0) / dd);
        const T = !L.sub && TRAILS[L.style]; if (T && (L.tb = (L.tb || 0) - dt) <= 0) { L.tb = T[1] * 1.5; trailBit(fx, tk(T, g.horror), pp, (L.x1 - L.x0) / dd, (L.z1 - L.z0) / dd, g.horror, g.horror ? L.color : this._foodCol(pp)); } } // the weapon's own trail bits ride along the arc
      if (k >= L.kEnd) {
        if (L.blocked) { // stopped by something taller than its arc: it bursts on the face of that, short and weak, and leaves nothing
          this.lobs.splice(i, 1); M.visible = false; sh.visible = false;
          g.explode(x, z, Math.max(0.7, L.aoe * LOB.dud), L.dmg * LOB.dud, L.team, { color: L.color, profile: explosionProfile(L.style, g.horror), y, gy: L.roof || y > 2.6 ? Math.max(2.4, y) : undefined, crit: L.crit });
          if (L.ob && L.ob.colors) fx.debris(x, y, z, 4, L.ob.colors, 5);
          if (mine && fx.feedback && L.ob) fx.feedback('cover', L.ob, { x, y, z, team: 0, dmg: L.dmg }, g);
          continue;
        }
        sh.visible = false;
        if (L.sticky > 0) { // it lands and waits: on the nearest hostile within arm's reach of the mark, else on the ground
          let best = null, bd = 2.6; if (mine) for (const t of g.enemyTargets) { if (!t.alive || t.untargetable) continue; const q = Math.hypot(t.x - L.x1, t.z - L.z1) - (t.radius || 1); if (q < bd) { bd = q; best = t; } }
          L.stuck = { t: L.sticky, tg: best, bt: 0, gy: g.levelAt ? g.levelAt(L.x1, L.z1, true) : 0 }; L.sticky = 0;
          if (L.mark) L.mark.cancel(); L.mark = tele(g).circle(L.x1, L.z1, L.aoe, L.stuck.t, mine ? 'own' : 'blast');
          fx.ring(L.x1, L.z1, 0.2, 1.2, 0.2, L.team === 0 ? OWN_RING : L.color, 1.8, 0.2, false);
          continue;
        }
        this.lobs.splice(i, 1); M.visible = false;
        this._lobLand(L, L.x1, L.z1);
      }
    }
    ewBattleTick(g, dt);
    if (g.remains) this.playerShotGrid.buildShots(list, 0);
    this._aimRings();
    this._draw();
  }

  // A lobbed shell comes down on its mark.
  _lobLand(L, x, z) {
    const g = this.game, fx = g.fx, mine = L.team === 0, now = g.time || 0;
    const hitR = L.hitR || L.aoe, dmg = L.dmg * (L.detBonus || 1);
    L.mesh.userData.sh.visible = false;
    if (mine && (L.exoHoop || L.exoPost) && ewLobLand(g, L, x, z)) return;
    if (mine && L.style) wfx(L.style, 'impact', g, { x, y: L.air ? (L.airY || 2.4) : 0.6, z, aoe: L.aoe, team: 0, dmg });
    if (mine && L.pullImp > 0) {
      const pr = hitR * 1.65;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable || !e.def || e.static) continue;
        const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz) || 1;
        if (d > pr + (e.radius || 1)) continue;
        const sk = shoveK(e), step = Math.min(1.6, Math.max(0, d - 0.8) * 0.42) * sk;
        e.x += (dx / d) * step; e.z += (dz / d) * step;
        if (e.knock) e.knock((dx / d) * L.pullImp, (dz / d) * L.pullImp);
        if (g.world.collide && !(e.def && e.def.fly)) g.world.collide(e);
      }
      fx.ring(x, z, pr, 0.5, 0.28, L.color, 2.2, 0.35, false);
    }
    if (mine && (L.ap || L.breach || L.shove || L.airMul > 1 || L.stuckTg)) {
      const fdx = L.x1 - L.x0, fdz = L.z1 - L.z0, fl = Math.hypot(fdx, fdz) || 1;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) - (e.radius || 0.8);
        if (d > hitR) continue;
        if (L.ap) e.apT = now + 0.18;
        if (L.breach > 0) this._breach(e, L.breach);
        if (L.shove > 0 && e.knock) {
          const sk = L.shove * (1 - 0.35 * clamp(Math.max(0, d) / Math.max(0.5, hitR), 0, 1));
          const l = Math.hypot(dx, dz);
          const nx = L.skipDir || l < 0.25 ? fdx / fl : dx / l, nz = L.skipDir || l < 0.25 ? fdz / fl : dz / l;
          e.knock(nx * sk, nz * sk);
        }
        if (L.airMul > 1 && ((e.def && e.def.fly) || e.kind === 'gunship')) g.damage(e, dmg * (L.airMul - 1), { x: e.x, z: e.z, y: 2.2, crit: L.crit, kind: 'blast' });
        if (L.stuckTg === e) g.damage(e, dmg * 0.25, { x: e.x, z: e.z, y: 1.7, crit: L.crit, kind: 'blast' });
      }
    }
    if (L.rider && mine) this._aoeStatus({ team: 0, x, z, aoe: hitR, dmg, crit: L.crit, weak: L.rider.weak, slow: L.rider.slow, shred: L.rider.shred, spread: L.rider.spread, status: L.rider.status, stun: L.rider.stun, lock: L.rider.lock, crunch: L.rider.crunch, glaze: L.rider.glaze, modMarkN: L.rider.modMarkN, modId: L.modId || L.rider.modId });
    const ay = L.air ? (L.airY || 2.6 + (g.levelAt ? g.levelAt(x, z, true) : 0)) : undefined;
    const preLob = mine && L.modId === 'm_glaze' ? g.enemyTargets.filter((e) => e.alive && Math.hypot(e.x - x, e.z - z) <= hitR + (e.radius || 1)) : null;
    g.explode(x, z, hitR, dmg, L.team, { color: L.color, profile: explosionProfile(L.style, g.horror), big: true, top: true, crit: L.crit, heavy: !!L.heavy, wc: L.heavy ? 'heavy' : undefined, from: L.team === 1 ? 'siege' : undefined, y: ay });
    if (preLob) for (const e of preLob) if (!e.alive) seasonOnKill(g, L.modId, e);
    if (mine && L.encore) fireEncoreBurst(g, x, ay || 0.8, z, dmg * 0.4, L.crit);
    if (L.heavy && !L.sub) { fx.ring(x, z, 0.5, hitR * 1.25, 0.34, mine ? OWN_RING : L.color, 2.2, 0.22, false); fx.shake(clamp(hitR * 0.065, 0.2, 0.42)); }
    if (L.air) {
      const my = ay || 2.4;
      fx.ring(x, z, 0.4, hitR, 0.28, L.color, 2, my, false); fx.ring(x, z, hitR * 0.6, hitR, 0.4, mine ? OWN_RING : L.color, 1.4, 0.1, false);
      if (fx.shockDome) fx.shockDome(x, Math.max(0.4, my - 0.5), z, hitR * 0.96, 0.24, L.color, g.horror ? 2.4 : 1.65, false);
      if (fx.hitFrame) fx.hitFrame(x, my, z, 0.95 + hitR * 0.45, 0xffffff, 'starburst', 0.09);
      if (fx.slashArc) fx.slashArc(x, my, z, rand(6.28), hitR * 0.85, { spin: 2.2, tilt: 0.2, c0: 0xffffff, color: L.color, T: 0.18 });
    }
    if (L.zone) g.zones.add({ ...L.zone, x, z, style: mine ? L.style : undefined });
    if (L.skip > 0) { // a skipping lob bowls on along its line, shoving and cracking formations
      const dx = L.x1 - L.x0, dz = L.z1 - L.z0, d = Math.hypot(dx, dz) || 1, hop = Math.min(6.5, Math.max(3.4, d * 0.42));
      if (fx.crown) fx.crown(x, 0.08, z, Math.max(0.8, L.aoe * 0.48), 0.7, 0.22, 0xffffff, L.color);
      this.lob({ team: L.team, own: L.own, style: L.style, crit: L.crit, x0: x, y0: 0.4, z0: z, x1: x + (dx / d) * hop, z1: z + (dz / d) * hop, T: Math.max(0.26, L.T * 0.48), dmg: dmg * (L.skipK || 0.72), aoe: L.aoe * 0.88, color: L.color, height: Math.max(1.8, L.height * 0.46), zone: L.zone, rider: L.rider, shove: L.shove ? L.shove * 0.85 : 0, breach: L.breach ? L.breach * 0.75 : 0, heavy: L.heavy, ap: L.ap, skipDir: true, skip: L.skip - 1, skipK: L.skipK || 0.72 });
    }
    if (L.cluster > 0) { // a cluster shell scatters bomblets out in a ring (or rains them down from an airburst), biasing toward nearby hostiles
      const n = L.cluster, a0 = Math.random() * 6.283, near = mine ? g.enemiesNear(x, z, L.aoe * 2.4, n) : null, cy = ay || 0.55;
      for (let j = 0; j < n; j++) {
        const a = a0 + (j / n) * 6.283 + rand(-0.18, 0.18), r = L.aoe * rand(0.9, 1.45), tg = near && near.length ? near[j % near.length] : null;
        const bx = tg ? x + (tg.x - x) * 0.75 + rand(-0.5, 0.5) : x + Math.sin(a) * r;
        const bz = tg ? z + (tg.z - z) * 0.75 + rand(-0.5, 0.5) : z + Math.cos(a) * r;
        fx.beam(x, cy, z, x + (bx - x) * 0.45, cy + (ay ? -0.3 : 1.15), z + (bz - z) * 0.45, L.color, 0.08, 0.14, g.horror ? 2.5 : 1.7);
        this.lob({ team: L.team, own: L.own, sub: true, style: L.style, crit: L.crit, x0: x, y0: cy, z0: z, x1: bx, z1: bz, T: rand(0.26, 0.42), dmg: dmg * LOB.bomblet, aoe: L.aoe * 0.76, color: L.color, height: ay ? 1.2 : 2.0, over: LOB.low, ap: L.ap, tg, seek: tg ? 8 : 0, size: 0.34 });
      }
      fx.ring(x, z, 0.4, L.aoe * 1.5, 0.3, mine ? OWN_RING : L.color, 1.6, ay || 0.3, false);
    }
  }

  // Projectile trails: each layer has its own vocabulary.
  _trail(p, dx, dz, dt) {
    if (p.turn && p.kind !== 'flame' && (p.curlT = (p.curlT || 0) - dt) <= 0) { // a smoke trail that curls from side to side
      p.curlT = 0.045; const f = this.game.fx, h = this.game.horror, sw = Math.sin(p.age * 16 + (p.fs || 0)) * 2.4;
      f.lit.spawn(p.x - dx * 0.4, p.y, p.z - dz * 0.4, -dz * sw - dx, rand(0.2, 0.9), dx * sw - dz, h ? rand(0.6, 1.1) : rand(0.35, 0.6), 0.14, h ? 0.55 : 0.4, h ? 0x8a8690 : 0xffffff, h ? 0x1a181c : 0xffeef4, -0.3, 1.6);
    }
    if (p.style && p.team === 0 && p.kind !== 'flame') wfx(p.style, 'flight', this.game, p, dx, dz);
    p.trailT -= dt;
    if (p.trailT > 0) return;
    const fx = this.game.fx, hz = this.game.horror;
    if (p.garnish && MUN[p.garnish] && Math.random() < 0.3) { const G = MUN[p.garnish], c = hz ? G.c : (Array.isArray(G.f[0]) ? G.f[0][(p.fs || 0) % G.f[0].length] : G.f[0]); fx.lit.spawn(p.x - dx * 0.5, p.y, p.z - dz * 0.5, rand(-0.6, 0.6), rand(0.3, 1), rand(-0.6, 0.6), 0.5, 0.05, 0.04, c, c, 10, 0.4, 1); } // the species' garnish: an accent, never the shot itself
    { // a weapon with a look of its own keeps it whatever kind of shot it fires (a ram shell of cheese, an ice dart): the look table, not the mechanic
      const own = p.team === 0 && p.kind !== 'bullet' && p.kind !== 'flame' && !(p.sp && MUN[p.sp]) && TRAILS[p.style];
      if (own) { p.trailT = own[1]; trailBit(fx, tk(own, hz), p, dx, dz, hz, hz ? p.color : this._foodCol(p)); return; }
    }
    switch (p.kind) {
      case 'missile':
        p.trailT = 0.035;
        if (hz) {
          fx.lit.spawn(p.x - dx * 0.4, p.y, p.z - dz * 0.4, rand(-0.5, 0.5), rand(0.2, 0.8), rand(-0.5, 0.5), 0.7, 0.16, 0.42, 0x3a383e, 0x121114, 0, 1);
          fx.glow.spawn(p.x - dx * 0.3, p.y, p.z - dz * 0.3, 0, 0, 0, 0.09, 0.26, 0.05, 0xffe0a0, 0xff5a1a, 0, 0, 0, 2.4);
        } else {
          const c = [0xff9ad0, 0xffe37a, 0x9ae8ff, 0xb8ff9a, 0xffffff][(Math.random() * 5) | 0];
          fx.glow.spawn(p.x - dx * 0.3, p.y, p.z - dz * 0.3, rand(-0.6, 0.6), rand(0, 0.8), rand(-0.6, 0.6), 0.4, 0.16, 0.03, 0xffffff, c, 0, 0, 0, 1.7);
          if (Math.random() < 0.4) fx.lit.spawn(p.x, p.y, p.z, rand(-1, 1), rand(1, 2), rand(-1, 1), 1.6, 0.08, 0.08, c, c, 10, 1, 1);
        }
        break;
      case 'shell':
        p.trailT = 0.05;
        if (hz) fx.lit.spawn(p.x - dx * 0.3, p.y, p.z - dz * 0.3, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.5, 0.12, 0.3, 0x2a282e, 0x121114, 0, 1);
        else fx.lit.spawn(p.x - dx * 0.3, p.y, p.z - dz * 0.3, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.35, 0.12, 0.26, 0xffffff, 0xfff0dc, 0, 2);
        break;
      case 'plasma':
        p.trailT = 0.04;
        if (hz) { fx.glow.spawn(p.x + rand(-0.2, 0.2), p.y + rand(-0.2, 0.2), p.z + rand(-0.2, 0.2), rand(-2, 2), rand(-1, 2), rand(-2, 2), 0.2, 0.2, 0.02, 0xffffff, p.color, 0, 0, 0, 2.2); }
        else { const fc = this._foodCol(p); fx.glow.spawn(p.x + rand(-0.2, 0.2), p.y + rand(-0.2, 0.2), p.z + rand(-0.2, 0.2), 0, 0.4, 0, 0.22, 0.2, 0.03, fc, fc, 0, 0, 0, 1.4); if (Math.random() < 0.6) fx.lit.spawn(p.x, p.y - 0.2, p.z, 0, -0.5, 0, 0.8, 0.12, 0.06, 0xffc84a, 0xe89a1a, 9, 0, 1); } // (the food's own colour, with gold drips: not the war layer's green)
        break;
      case 'flame': {
        const FL = FLAME[p.style] || null, t = 1 - p.life / p.life0;
        if (hz && p.team === 0) { // a growing glow in the weapon's own colour stands in for the flame; smoke now and then
          p.trailT = 0.045; const s = 0.35 + t * 1.0;
          fx.glow.spawn(p.x, p.y + t * 0.3, p.z, p.vx * 0.15, rand(0.2, 0.8), p.vz * 0.15, 0.11, s, s * 1.25, t < 0.35 ? 0xfff0c0 : p.color, t < 0.6 ? p.color : 0x7a1a10, 0, 0, 0, 2.4 - t);
          if (Math.random() < 0.12) fx.lit.spawn(p.x, p.y + 0.3, p.z, rand(-0.5, 0.5), rand(1, 2.4), rand(-0.5, 0.5), 0.8, 0.2, 0.5, 0x1a181c, 0x0c0b0e, -0.4, 1);
          break;
        }
        p.trailT = 0.1;
        if (hz) { if (Math.random() < 0.5) fx.lit.spawn(p.x, p.y + 0.3, p.z, rand(-0.5, 0.5), rand(1, 2.4), rand(-0.5, 0.5), 0.8, 0.2, 0.5, 0x1a181c, 0x0c0b0e, -0.4, 1); }
        else if (FL) { // what drips, flecks or flies off it
          const c = FL.bit[1][(Math.random() * FL.bit[1].length) | 0], hasSpr = !!(fx.sp && fx.sp.ok);
          if (Math.random() < 0.55) {
            if (hasSpr) {
              const kind = FL.bit[0] === 'drip' ? 'honey_drip' : FL.bit[0] === 'ice' ? 'flake' : FL.bit[0] === 'fleck' ? 'flame_lick' : Math.random() < 0.5 ? 'leaf' : 'seed';
              fx.spr(kind, p.x, p.y - 0.05, p.z, p.vx * 0.05 + rand(-0.8, 0.8), FL.bit[0] === 'drip' ? -0.4 : rand(0.6, 2.2), p.vz * 0.05 + rand(-0.8, 0.8), 0.65, 0.15, 0.06, 0xffffff, c, FL.bit[0] === 'ice' ? 3 : 12, 0.5, { bounce: 1, along: kind === 'honey_drip' ? 1 : 0, keep: 1, k: 1.3 });
            } else if (FL.bit[0] === 'drip') fx.lit.spawn(p.x, p.y - 0.1, p.z, p.vx * 0.05, -0.4, p.vz * 0.05, 0.6, 0.12, 0.05, c, c, 14, 0, 1);
            else if (FL.bit[0] === 'fleck') fx.lit.spawn(p.x, p.y, p.z, rand(-1, 1), rand(0.5, 2), rand(-1, 1), 1.0, 0.07, 0.06, c, c, 10, 0.5, 1);
            else fx.lit.spawn(p.x, p.y, p.z, rand(-1.5, 1.5), rand(1.5, 3), rand(-1.5, 1.5), 0.9, 0.09, 0.08, c, c, 12, 0.4, 1); // stir-fry bits tossed up
          }
          if (FL.haze && Math.random() < 0.25 && fx._haze) fx._haze(p.x, p.y + 0.3, p.z, 0.25, 1.2, 0.3); // heat shimmer
        }
        else if (Math.random() < 0.4) fx.lit.spawn(p.x, p.y, p.z, rand(-1, 1), rand(0.5, 2), rand(-1, 1), 1.2, 0.07, 0.07, Math.random() < 0.5 ? 0xd8442f : 0x7fc24a, undefined, 10, 0.5, 1);
        break; }
      default:
        if (p.team === 1 && !hz) { p.trailT = 0.09; fx.glow.spawn(p.x, p.y, p.z, rand(-0.4, 0.4), rand(0.2, 0.8), rand(-0.4, 0.4), 0.3, 0.12, 0.02, 0xffffff, p.color, 0, 0, 0, 1.6); }
        else if (hz && p.team === 1) { p.trailT = 0.07; fx.glow.spawn(p.x - dx * 0.3, p.y, p.z - dz * 0.3, 0, 0, 0, 0.12, 0.2, 0.04, p.color, 0x5a0a04, 0, 0, 0, 1.6); }
        else { const T = p.team === 0 && ((p.sp && MUN[p.sp] && [MUN[p.sp].t, 0.06]) || TRAILS[p.style]); if (T) { p.trailT = T[1]; trailBit(fx, tk(T, hz), p, dx, dz, hz, hz ? p.color : this._foodCol(p)); } else p.trailT = 5; }
    }
  }
  _foodCol(p) { const F = (p.sp && MUN[p.sp] && MUN[p.sp].f) || FOOD[p.style]; if (!F) return p.color; return Array.isArray(F[0]) ? F[0][(p.fs || 0) % F[0].length] : F[0]; }

  // cluster shells throw a ring of fragments where they burst
  _frag(p, on) {
    const n = p.frag, a0 = Math.random() * 6.283;
    // the fragments used to spawn inside whatever the shell hit and all eight struck it: 4.2x the listed damage on one target
    for (let i = 0; i < n; i++) this.spawn({ team: p.team, kind: 'bullet', skip: on || null, x: p.x, y: Math.max(1.1, p.y), z: p.z, ang: a0 + (i / n) * 6.283, speed: 24, life: 0.3, dmg: p.dmg * 0.4, color: p.color, wid: 0.14, len: 0.5, crit: p.crit, style: p.style });
    this.game.fx.ring(p.x, p.z, 0.4, 5.5, 0.3, p.team === 0 ? OWN_RING : p.color, 1.8, 0.4);
  }

  // splash weapons apply their riders to everything in the blast
  _aoeStatus(p) {
    const g = this.game;
    p._inAoeSt = true;
    for (const e of g.enemyTargets) {
      if (e.alive && e.def && Math.hypot(e.x - p.x, e.z - p.z) < p.aoe + (e.radius || 1)) {
        const d = p.dmg;
        if (p.team === 0 && p.modId) {
          const sf = seasonHitFactor(g, p.modId, e);
          if (sf.dmg > 1) g.damage(e, d * (sf.dmg - 1), { x: e.x, z: e.z, y: 1.4, crit: p.crit, kind: 'blast' });
        }
        this._status(p, e);
        p.dmg = d;
      }
    }
    p._inAoeSt = false;
  }
  // ---- weapon mechanics that act on what a shot struck (data: the weapon's entry in mech/parts.js)
  // a plated frame knocked out of its line: its front plate is off for a while and a linked wall has a gap (seam, cmb-squads:
  // tactics.breach when it is there; e.plateOffT is the documented seam under it)
  _breach(e, sec) {
    const g = this.game, T = g.tactics, t = g.time || 0;
    if (!e || !e.alive || e.isBoss || !e.def || !(e.arm === 'plate' || e.arm === 'shield')) return false;
    if (T && T.breach) { try { T.breach(e, sec); } catch (err) { e.plateOffT = Math.max(e.plateOffT || 0, t + sec); } } else e.plateOffT = Math.max(e.plateOffT || 0, t + sec);
    if (!(e._brSay > t)) { e._brSay = t + 4; if (g.floatText) g.floatText(e.x, (e.gy || 0) + 3.4 + (e.radius || 1) * 0.6, e.z, this.food ? 'Knocked out of line!' : 'OUT OF LINE', this.food ? 'cozy' : 'grim'); }
    return true;
  }
  // a ram shell: everything in the blast is shoved along the shell's line of travel, and plated frames are knocked out of line
  _ram(p, dx, dz) {
    const g = this.game, R = p.ram;
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable || !e.def || Math.hypot(e.x - p.x, e.z - p.z) > p.aoe + (e.radius || 1)) continue;
      if (e.knock) e.knock(dx * R.shove, dz * R.shove);
      if (this._breach(e, R.open)) g.fx.sparks(e.x, 1.8, e.z, 6, 0xffffff, 9, dx, dz);
    }
    g.fx.ring(p.x, p.z, 0.5, p.aoe * 1.4, 0.25, 0xffffff, 2, 0.8);
  }
  // needles stay in what they hit; when the trigger is let go they all go at once (popPins)
  _pin(p, t) {
    const now = this.game.time || 0, L = this.pinned || (this.pinned = []);
    if (!(t.pinN > 0) || now - (t.pinAt || 0) > p.pins.keep) { t.pinN = 0; if (!L.includes(t)) L.push(t); }
    t.pinN = Math.min(p.pins.max, t.pinN + 1); t.pinAt = now; t.pinD = (p.dmg0 || p.dmg) * p.pins.k; t.pinKeep = p.pins.keep;
    if (t.pinN === p.pins.max && !(t._pinFull > now)) { t._pinFull = now + 1.5; this.game.fx.ring(t.x, t.z, (t.radius || 1) + 0.9, (t.radius || 1) + 0.3, 0.25, this.food ? 0xffffff : 0xfff2b0, 2, 2); }
  }
  popPins() {
    const g = this.game, L = this.pinned; if (!L || !L.length) return 0;
    const now = g.time || 0; let n = 0;
    for (const t of L) {
      if (t.alive && t.pinN > 0 && now - t.pinAt <= t.pinKeep) {
        const d = t.pinN * t.pinD; n += t.pinN;
        const pc = this.food ? 0xe8c890 : 0xfff2b0;
        g.fx.ring(t.x, t.z, 0.2, 1.3 + t.pinN * 0.08, 0.22, this.food ? 0xffffff : 0xfff2b0, 2.2, 1.6);
        g.fx.sparks(t.x, 1.6, t.z, 4 + (t.pinN >> 1), pc, 9);
        if (g.fx.burst) g.fx.burst('pin', t.x, 1.6 + (t.gy || 0), t.z, Math.min(10, 3 + t.pinN), [0xffffff, pc], { speed: 7, up: 4.5, life: 0.55, size: 0.24, grav: 12, bounce: 1, along: 1, keep: 1, k: this.food ? 1.45 : 2.3 });
        g.damage(t, d, { x: t.x, z: t.z, y: 1.6, kind: 'bullet' });
      }
      t.pinN = 0;
    }
    L.length = 0;
    if (n && g.audio) g.audio.play('lock', { pitch: Math.min(2.2, 1.1 + n * 0.08), vol: 0.45 });
    return n;
  }
  // An instant (rail) weapon that has a thrown look of its own (FOOD / WAR / TRAILS: a skewer, a cracker, a coil round) shows
  // that object streaking along the line it has already struck, so it looks like itself and not like a generic beam. True = it has one.
  ghost(d, m, ang, dist) {
    if (!(FOOD[d.id] || WAR[d.id] || TRAILS[d.id])) return false;
    const sp = 110; this.spawn({ team: 0, kind: 'bullet', ghost: true, x: m.x, y: m.y, z: m.z, ang, speed: sp, life: Math.max(0.05, dist / sp), dmg: 0, color: d.color, style: d.id, wid: 0.18, len: 1.3 });
    return true;
  }
  // One target on a rail's line (player.js): the rail's riders apply as a shot's would. i = how many it had already gone through.
  railHit(d, t, dmg, crit, sx, sz, i, y) {
    const g = this.game, p = this._rp || (this._rp = {});
    for (const k in p) delete p[k];
    Object.assign(p, d.rider || null); p.team = 0; p.kind = 'rail'; p.x = t.x; p.z = t.z; p.y = y; p.crit = crit; p.dmg = dmg * (d.line ? 1 + d.line * i : 1);
    p.modId = d.modId; p.modMarkN = d.modMarkN;
    if (d.line && i > 0) g.fx.ring(t.x, t.z, 0.2, 1 + i * 0.5, 0.2, d.color, 2, y);
    this._status(p, t);
    g.damage(t, p.dmg, { x: t.x, z: t.z, y, crit: p.crit, dx: sx, dz: sz, kind: d.railKind || 'rail' });
    if (!t.alive) this._onKill(p, t);
    return p.dmg;
  }
  // a harpoon reels in the first frame it struck: dragged `dist` toward the player over `t` seconds (less for an elite, by
  // control.js's shove share; never closer than arm's reach; nothing for a boss or a fixture), and knocked out of its line
  reel(t, sx, sz, P, color) {
    const g = this.game, pl = g.player;
    if (!t || !t.alive || t.isBoss || !t.def || t.static || !(t.def.speed > 0)) return;
    const d = Math.hypot(t.x - pl.x, t.z - pl.z), go = Math.min(P.dist * shoveK(t), d - (t.radius || 1) - 3);
    this._breach(t, P.open);
    g.fx.beam(pl.x, 1.6, pl.z, t.x, 1.6, t.z, color, 0.09, P.t + 0.1, 2); g.fx.ring(t.x, t.z, (t.radius || 1) + 1, 0.4, 0.3, color, 2, 1.4);
    if (go > 0.3) (this.reels || (this.reels = [])).push({ t, v: go / P.t, left: P.t, color });
  }
  _reelTick(dt) {
    const g = this.game, pl = g.player, L = this.reels; if (!L) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const R = L[i], t = R.t; R.left -= dt;
      if (!t.alive || R.left <= 0) { L.splice(i, 1); continue; }
      const dx = pl.x - t.x, dz = pl.z - t.z, l = Math.hypot(dx, dz) || 1, s = Math.min(R.v * dt, Math.max(0, l - (t.radius || 1) - 3));
      t.x += (dx / l) * s; t.z += (dz / l) * s; t.kx = t.kz = 0; if (g.world.collide && !(t.def && t.def.fly)) g.world.collide(t);
      if (Math.random() < dt * 30) g.fx.dust(t.x, t.z, 1, 0.3, 1.2);
    }
  }
  _onKill(p, t) {
    const g = this.game;
    if (p.modId) seasonOnKill(g, p.modId, t);
    if (p.steal && g.player.alive) { const pl = g.player; pl.barrier = Math.max(pl.barrier || 0, 0) + p.steal; pl.jellyT = Math.max(pl.jellyT || 0, 6); g.fx.beam(t.x, 1.5, t.z, pl.x, 1.8, pl.z, 0xffd27a, 0.14, 0.25, 2); }
    if (p.scaldPop && (t.burnT > 0 || (t._st && t._st.burnT > (g.time || 0)))) {
      const SP = p.scaldPop, pl = g.player, r = SP.r * ((pl && pl.stats && pl.stats.aoeMul) || 1);
      g.explode(t.x, t.z, r, SP.dmg * (pl ? pl.dmgMul() : 1), 0, { y: 1.2, color: p.color, crit: p.crit });
      for (const e of g.enemyTargets) if (e.alive && e !== t && Math.hypot(e.x - t.x, e.z - t.z) <= r + (e.radius || 1)) inflict(g, e, 'burn', SP.burn);
    }
  }

  // status riders carried by a shot
  _status(p, t) {
    { // the player's species signatures, per hit
      const pl = this.game.player, sg = p.team === 0 && pl && pl.sg ? pl.sg : null;
      if (sg) {
        if (p.dmg0 === undefined) p.dmg0 = p.dmg;
        const mh = t.maxHp || (t.def && t.def.hp) || 0; let k = 1;
        const now = this.game.time || 0;
        if (sg.execute && mh && t.hp / mh < 0.3) { k *= 1 + 0.25 * sg.execute; pl.sigFire('execute', t.x, t.z, 0xff8a6a); }
        if (sg.back_row) { const far = Math.min(1, (Math.hypot(t.x - pl.x, t.z - pl.z) - 12) / 16); if (far > 0) { k *= 1 + 0.25 * far * sg.back_row; if (far > 0.25) pl.sigFire('back_row', t.x, t.z, 0x9ae8ff); } } // far sight: nothing inside 12 m, rising to +25% at 28 m
        if (sg.shield_breaker && (t.isBoss || (t.def && (t.def.elite || t.def.boss)) || t.maxHp >= 350)) { k *= 1 + 0.15 * sg.shield_breaker; pl.sigFire('shield_breaker', t.x, t.z, 0xffd84a); }
        if (sg.armor_break && p.crit) { t.shredT = Math.max(t.shredT || 0, 2 + sg.armor_break); pl.sigFire('armor_break', t.x, t.z, 0xd8dce4); }
        if (sg.slow && Math.random() < 0.1 * sg.slow) { control(t, 'slow', 1.5); pl.sigFire('slow', t.x, t.z, 0x7ad8ff); }
        if (sg.shakshuka_burn && now - (pl._shakAt ?? -9) > 1.2 && Math.random() < 0.1 * sg.shakshuka_burn) { pl._shakAt = now; this.game.zones.add({ x: t.x, z: t.z, r: 1.8, t: 3, type: 'burn', dmg: 18 }); pl.sigFire('shakshuka_burn', t.x, t.z, 0xff7a2a); }
        if (sg.pearl_stun) { pl.pearlN = (pl.pearlN || 0) + 1; if (pl.pearlN >= 12 - sg.pearl_stun * 2 && t.def && !t.static && now - (t._pearlAt ?? -9) > 3) { pl.pearlN = 0; t._pearlAt = now; control(t, 'stun', 0.8); pl.sigFire('pearl_stun', t.x, t.z, 0xffffff); } }
        if (k !== 1) p.dmg = p.dmg0 * k;
      }
    }
    if (p.team === 0 && this.game.player && this.game.player.onHit) this.game.player.onHit(t, p.crit, false);
    if (p.team === 0 && p.modId) {
      if (!p._inAoeSt) {
        if (p.dmg0 === undefined) p.dmg0 = p.dmg;
        const sf = seasonHitFactor(this.game, p.modId, t);
        if (sf.dmg !== 1) p.dmg *= sf.dmg;
        if (sf.crit > 0 && !p.crit && Math.random() < sf.crit) p.crit = true;
      }
      seasonImpactFx(this.game, p.modId, t.x, p.y || 1.5, t.z);
    }
    if (p.modMarkN) seasonMarkTick(this.game, p.gun || this, p.modMarkN, t);
    if (p.slow) control(t, 'slow', p.slow);
    if (p.status) for (const k in p.status) inflict(this.game, t, k, p.status[k]); // burn, chill, shock, sticky, marked (status.js)
    if (p.fullMark && p.bid !== undefined) { if (t._bId !== p.bid) { t._bId = p.bid; t._bN = 0; } if (++t._bN >= p.fullMark) inflict(this.game, t, 'marked', 0); } // a whole burst on one target marks it
    if (p.pins && t.alive) this._pin(p, t);
    if (p.shred) t.shredT = p.shred;
    if (p.weak) t.weakT = p.weak;
    if (p.lock && !t.isBoss) { t.lockT = p.lock; this.game.fx.ring(t.x, t.z, 1.4, 0.3, 0.25, 0xbfefff, 1.8, 2); }
    if (p.spread) t.sporeAt = this.game.time;
    if (p.dmg0 === undefined) p.dmg0 = p.dmg;
    if (p.combo) {
      if (this._comboT !== t) { if (this._comboT) this._comboT.comboN = 0; this._comboT = t; }
      t.comboN = Math.min(8, (t.comboN || 0) + 1);
      p.dmg = p.dmg0 * (1 + (t.comboN - 1) * 0.12);
      if (t.comboN >= 4) this.game.fx.sparks(t.x, 2, t.z, 2, 0xffe08a, 5 + t.comboN);
      if (p.comboPop && t.comboN >= p.comboPop.at && ((t._kPop = (t._kPop || 0) + 1) % p.comboPop.every === 0)) {
        this.game.explode(t.x, t.z, p.comboPop.r, p.dmg0 * p.comboPop.k, 0, { y: 1.6, color: 0xffe08a, crit: p.crit });
        this.game.fx.ring(t.x, t.z, 0.2, p.comboPop.r * 1.1, 0.2, 0xffe08a, 2, 1.5);
      }
    }
    if (p.fortuneTag && this.game.player) {
      const pl = this.game.player, FT = p.fortuneTag;
      pl._fortN = (pl._fortN || 0) + 1;
      if (pl._fortN % FT.n === 0) {
        inflict(this.game, t, 'marked', 0);
        p.dmg *= FT.mul;
        pl.heat = Math.max(0, pl.heat - FT.heat);
        this.game.fx.ring(t.x, t.z, 0.25, 1.8, 0.22, 0xffe08a, 2.2, 1.8);
        if (this.game.floatText && !(pl._ftSay > this.game.time)) { pl._ftSay = (this.game.time || 0) + 3.2; this.game.floatText(t.x, 3.2, t.z, this.food ? 'Lucky slip!' : 'TELEMETRY TAG', this.food ? 'cozy' : 'crit'); }
      }
    }
    if (p.closeShove && this.game.player && t.knock && !t.isBoss) {
      const pl = this.game.player, cdx = t.x - pl.x, cdz = t.z - pl.z, cd = Math.hypot(cdx, cdz) || 1;
      if (cd <= p.closeShove) t.knock((cdx / cd) * 6.5, (cdz / cd) * 6.5);
    }
    if (p.execute && t.maxHp && t.hp / t.maxHp < p.execute) { p.dmg = p.dmg0 * 2.5; this.game.fx.ring(t.x, t.z, 1.6, 0.2, 0.2, 0xff8a6a, 2, 1.6); }
    // role riders (damage only, no change to what a shot hits): ap = goes through plates, walls and screens; air = extra against flyers;
    // flank = extra from behind or the side; far = extra the further the target is from you
    if (p.ap) t.apT = (this.game.time || 0) + 0.15;
    if (p.air || p.flank || p.far) {
      const pl = this.game.player; let rk = 1;
      if (p.air && ((t.def && t.def.fly) || t.kind === 'gunship')) rk *= p.air;
      if (pl && (p.flank || p.far)) {
        const ddx = pl.x - t.x, ddz = pl.z - t.z, l = Math.hypot(ddx, ddz) || 1;
        if (p.far) rk *= 1 + Math.min(1, Math.max(0, (l - 9) / 14)) * (p.far - 1);
        if (p.flank) { const fa = t.heading !== undefined ? t.heading : t.aim; if (fa !== undefined && (Math.sin(fa) * ddx + Math.cos(fa) * ddz) / l < 0.3) { rk *= p.flank; if (!(t._flkT > this.game.time)) { t._flkT = (this.game.time || 0) + 0.5; this.game.fx.ring(t.x, t.z, 0.3, 1.3, 0.16, 0xffe08a, 1.6, 1.8); } } }
      }
      if (p._rkD !== undefined && p.dmg === p._rkD) p.dmg /= p._rk; // a piercing shot keeps its own damage between targets
      p.dmg *= rk; p._rk = rk; p._rkD = p.dmg;
    }
    if (p.team === 0 && p.kind !== 'rail' && !p.far && !p.aoe) {
      const trv = Math.hypot(t.x - (p.x0 ?? p.x), t.z - (p.z0 ?? p.z));
      if (trv > 17) {
        const rf = 1 - 0.4 * Math.min(1, (trv - 17) / 12);
        if (p._rfD !== undefined && p.dmg === p._rfD) p.dmg /= p._rf;
        p.dmg *= rf; p._rf = rf; p._rfD = p.dmg;
        if (trv > 18) t._farHitT = (this.game.time || 0) + 0.08;
      }
    }
    if (p.stun && t.def && !t.static && control(t, 'stun', p.stun) > 0) { this.game.fx.ring(t.x, t.z, 0.3, 1.6, 0.2, 0xffffff, 1.6, 1.4); }
  }

  _impact(p, target, dx, dz, ob) {
    const g = this.game;
    if (p.kind !== 'flame') { // what the shot hit decides the mess it makes
      const fx = g.fx, w0 = Math.min(1, (p.dmg || 10) / 90), mine = p.team === 0;
      if (target && fx.scar && (p.crit || (p.dmg || 0) >= (mine ? 18 : 12))) fx.scar(target, p.x, p.y, p.z); // the hit leaves a mark that stays
      if (target && fx.hitFrame && (w0 > 0.2 || (this._hfT || 0) < g.time)) { if (w0 <= 0.2) this._hfT = g.time + 0.07;
        fx.hitFrame(p.x, p.y + 0.1, p.z, 0.48 + w0 * 1.55, p.crit ? 0xfff0a0 : mine ? (this.food ? 0xffffff : p.color) : 0xff7a5a, p.crit ? 'starburst' : this.food ? (w0 > 0.45 ? 'starburst' : 'splat') : w0 > 0.3 ? 'burst' : 'slash', p.crit ? 0.11 : 0.08);
        if (p.crit && mine) { fx.hitFrame(p.x, p.y + 0.1, p.z, 0.72 + w0 * 1.1, 0xffffff, 'nova', 0.07); if (fx.burst) fx.burst(this.food ? 'star' : 'diamond', p.x, p.y + 0.1, p.z, 4, [0xffffff, 0xffe08a], { speed: 6.5, up: 3.5, life: 0.36, size: 0.2, grav: 5, k: g.horror ? 2.6 : 1.75 }); }
        if (mine && w0 > 0.55) fx.whiteFlash(0.05 + w0 * 0.07); if (w0 > 0.3) fx._L(p.x, p.y, p.z, this.food ? 0xfff0e0 : p.color, 0.5 + w0, 3 + w0 * 4, 0.12); }
      if (!target && !ob && g.world.splash && g.world.inside && !g.world.inside(p.x, p.z)) g.world.splash(p.x, p.z, 0.4 + w0);
      if (target) { if (mine || (this._spT || 0) < g.time) { if (!mine) this._spT = g.time + 0.15; speciesFx(fx, mine ? g.player.species : p.species, p.x, p.y, p.z, dx, dz, w0 > 0.3 ? 3 : 1, true); } }
      else if (ob) { if (mine && fx.feedback) fx.feedback('cover', ob, p, g); if (mine || Math.random() < 0.4) { fx.debris(p.x, p.y, p.z, 1 + Math.round(w0 * 3), ob.colors, 4); fx.dust(p.x, p.z, 1, 0.3, 1.4); } if (w0 > 0.25 || Math.random() < 0.25) fx.splat(p.x - dx * 0.4, p.z - dz * 0.4, 0.25 + w0 * 0.6, this.food ? this._foodCol(p) : undefined); }
      else if (mine || Math.random() < 0.4) { fx.splat(p.x, p.z, 0.25 + w0 * 0.7, this.food ? this._foodCol(p) : undefined); fx.dust(p.x, p.z, 1 + Math.round(w0 * 3), 0.3, 1.6); }
    }
    if (p.team === 0 && p.kind !== 'flame') { // shots land with weight: a ring for the heavy ones (light, fast fire only now and then), a shove, a jolt
      const wgt = Math.min(1, (p.dmg || 10) / 90);
      if (wgt > 0.24 || (this._ringT || 0) < g.time) { if (wgt <= 0.24) this._ringT = g.time + 0.22; g.fx.ring(p.x, p.z, 0.15, 0.7 + (p.wid || 0.2) * 2.2 + wgt, 0.2, this.food ? 0xffffff : p.color, wgt > 0.24 ? 1.6 : 1.1, Math.max(0.1, p.y - 0.4)); }
      if (target && target.knock) target.knock(dx * (0.8 + wgt * 4) * (p.modKnock || 1), dz * (0.8 + wgt * 4) * (p.modKnock || 1));
      if (wgt > 0.3) { g.fx.shake(0.04 + wgt * 0.1); g.fx.dust(p.x, p.z, 2 + Math.round(wgt * 4), 0.4, 2.5); }
      if (wgt > 0.4 && !p.aoe && g.fx.slashArc) g.fx.slashArc(p.x, p.y, p.z, Math.atan2(dx, dz), 0.75 + wgt * 0.9, { spin: 1.5, tilt: 0.35, c0: 0xffffff, color: p.color, T: 0.13 });
      if (wgt > 0.45) g.hitstop(0.018 + wgt * 0.02);
    }
    if (this.food && g.audio.ctx && g.audio.vol > 0 && g.audio.fxVol > 0 && (this._sfxT || 0) < g.time) { this._sfxT = g.time + 0.08; g.audio.at(p.x, p.z, () => { g.audio.tone('sine', 300 + rand(220), 110, 0.07, 0.04); g.audio.noise(0.06, 0.03, { type: 'lowpass', f0: 900, f1: 300 }); }); } // a soft splat
    if (p.style) wfx(p.style, 'impact', g, p); if (p.zone) g.zones.add({ ...p.zone, x: p.x, z: p.z, style: p.team === 0 ? p.style : undefined }); if (p.frag) this._frag(p, target); if (p.aoe && aoeRider(p)) this._aoeStatus(p);
    if (p.aoe && p.ram) this._ram(p, dx, dz);
    if (p.aoe && p.shove > 0 && p.team === 0) {
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable || !e.knock) continue;
        const ex = e.x - p.x, ez = e.z - p.z, ed = Math.hypot(ex, ez) || 1;
        if (ed <= p.aoe + (e.radius || 1)) e.knock((ex / ed) * p.shove, (ez / ed) * p.shove);
      }
    }
    if (p.aoe && target && p.team === 0) { // a shaped charge lands extra on what it struck; a mark-seeker hits a marked target harder
      if (p.markMul && target.markT > 0) { p.dmg *= p.markMul; g.fx.ring(target.x, target.z, 0.3, 1.8, 0.2, 0xc89aff, 2, 2); }
      if (p.fortuneTag) this._status(p, target);
      if (p.direct) g.damage(target, p.dmg * (p.direct - 1), { x: p.x, z: p.z, y: p.y, crit: p.crit, dx, dz, kind: p.kind, wc: p.heavy ? 'heavy' : p.wc });
    }
    if (p.aoe) {
      const preAoe = p.team === 0 && p.modId === 'm_glaze' ? g.enemyTargets.filter((e) => e.alive && Math.hypot(e.x - p.x, e.z - p.z) <= p.aoe + (e.radius || 1)) : null;
      g.explode(p.x, p.z, p.aoe, p.dmg, p.team, { y: p.y, color: p.color, profile: explosionProfile(p.style, g.horror), crit: p.crit, heavy: !!p.heavy, wc: p.heavy ? 'heavy' : p.wc, gy: target && target.gy !== undefined ? target.gy : g.levelAt ? g.levelAt(p.x, p.z, false, { gy: p.gy || 0 }) : 0 });
      if (preAoe) for (const e of preAoe) if (!e.alive) seasonOnKill(g, p.modId, e);
      if (p.team === 0 && p.encore && !p._encDone) { p._encDone = true; fireEncoreBurst(g, p.x, p.y || 1.2, p.z, p.dmg * 0.42, p.crit); }
    } else {
      if (target) this._status(p, target);
      if (target) g.damage(target, p.dmg, { x: p.x, z: p.z, y: p.y, crit: p.crit, dx, dz, kind: p.kind, wc: p.wc, from: p.owner, parryable: p.parryable });
      if (target && !target.alive) this._onKill(p, target);
      if (p.team === 0 && p.encore && !p._encDone) { p._encDone = true; fireEncoreBurst(g, p.x, p.y || 1.2, p.z, p.dmg * 0.42, p.crit); }
      g.fx.sparks(p.x, p.y, p.z, target ? 4 : 3, p.color, 7, -dx, -dz);
    }
  }

  _draw() {
    const fx = this.game.fx, list = this.list, n = Math.min(list.length, this.max);
    this.meshPool.n = 0;
    for (const k in this.archPools) this.archPools[k].n = 0;
    for (let i = 0; i < n; i++) {
      const p = list[i];
      let w = p.wid, l = p.len, h = p.wid;
      _c.set(p.color);
      let k = p.k;
      const MU = p.sp ? MUN[p.sp] : null;
      const A = !MU && p.style ? PROJ_ARCH[p.style] : null;
      let yaw = p.ang, pitch = 0, roll = 0;
      if (p.kind === 'flame') {
        const t = 1 - p.life / p.life0, FL = this.food && p.team === 0 ? FLAME[p.style] : null;
        if (!this.food && p.team === 0) { w = l = h = 0.001; k = 0; }
        else if (FL) {
          if (p.fs === undefined) p.fs = (Math.random() * 8) | 0;
          const s = FL.s[0] + t * (FL.s[1] - FL.s[0]); w = h = s; l = s * FL.st; _c.set(FL.cs[p.fs % FL.cs.length]);
          if (t > 0.7) _c.lerp(_c2.set(0x5a2a1a), ((t - 0.7) / 0.3) * 0.45); k = 1.12;
          if (FL.spin) { yaw = p.ang + p.age * 11 + p.fs; roll = p.age * 8; }
        } else {
          w = l = h = 0.3 + t * 1.1;
          _c.set(0xffe9a0).lerp(_c2.set(p.color), Math.min(1, t * 1.6));
          if (t > 0.6) _c.lerp(_c2.set(0x7a1a10), (t - 0.6) / 0.4);
          k = 2.2 - t * 1.2;
        }
      } else if (p.kind === 'plasma') {
        const s = 1 + Math.sin(p.age * 24) * 0.12; w *= s; h *= 2 - s; l *= s;
      }
      if (!this.food && MU && p.kind !== 'flame' && p.kind !== 'laser') {
        const W = MU.w; h = w * W[0] * (W[2] || 1); w *= W[0]; l *= W[1]; if (W[3]) yaw = p.ang + p.age * W[3]; _c.lerp(_c2.set(MU.c), 0.55);
      } else if (!this.food && p.kind !== 'flame') {
        const W = WAR[p.style];
        if (W) { h = w * W[0] * (W[2] || 1); w *= W[0]; l *= W[1]; if (W[3] && !(A && A.spin)) yaw = p.ang + p.age * W[3]; }
      }
      if (this.food) {
        k = 1.05;
        if (p.kind !== 'flame') {
          const F = (MU && MU.f) || FOOD[p.style] || (p.team === 1 ? THROWN : null);
          if (p.fs === undefined) p.fs = (Math.random() * 8) | 0;
          const base = Math.max(0.25, p.wid * 1.32);
          if (F) {
            _c.set(Array.isArray(F[0]) ? F[0][p.fs % F[0].length] : F[0]);
            if (p.team === 1) _c.lerp(_c2.set(p.parryable ? 0xff9a38 : p.chorus ? 0xff78d4 : 0xff5a48), 0.52);
            w = h = base * (F[1] || 1); l = w * (F[2] || 1);
            if (F[3] && !(A && A.spin === 'cross')) w *= F[3];
            if (!F[2] && !A) yaw = p.ang + p.age * 9 + p.fs;
          } else { w = h = base; l = base * 1.2; }
          if ((!F || !F[2]) && !A) h *= 0.9 + 0.1 * Math.sin(p.age * 14 + p.fs);
          if (p.kind === 'plasma') { const s2 = 1 + Math.sin(p.age * 14) * 0.11; w *= 1.08 * s2; h *= 1.08 / s2; l *= 1.12 * s2; }
        } else if (!(p.team === 0 && FLAME[p.style])) _c.lerp(_c2.set(0xff7a3a), 0.3);
      }
      if (A && p.kind !== 'flame') {
        const spMode = A.spin || 'none', ph = p.fs || 0;
        if (spMode === 'flat') { yaw = p.ang + p.age * (p.grindWait > 0 ? 38 : 22) + ph; l = w; h = Math.max(0.2, w * 0.85); }
        else if (spMode === 'roll') { roll = p.age * (p.drilled || p.bunker ? 30 : 12) + ph; }
        else if (spMode === 'cross') {
          if (this.food) { yaw = p.ang + Math.PI * 0.5; roll = p.age * 18 + ph; l = w * 2.15; }
          else roll = p.age * 10 + ph;
        } else if (spMode === 'tumble') { yaw = p.ang + p.age * 7 + ph; pitch = p.age * 8.5 + ph; roll = p.age * 5.5; }
      }
      if (p.sunK > 0) { const sk = 1 + p.sunK * 0.55; w *= sk; h *= sk; l *= sk; }
      const arc = p.kind === 'flame' ? 0 : Math.sin(Math.PI * Math.min(1, p.age / (p.life0 || 1))) * (p.kind === 'bullet' ? 0.2 : 0.65) * (this.food ? 1.5 : 1);
      const hy = p.y + arc;
      if (p.kind !== 'flame' && (!p.turn || p.wireGuide) && (p.speed > 24 || p.kind === 'plasma' || (p.team === 1 && (A || p.parryable) && p.speed > 9)) && fx.streak) {
        const grow = Math.min(1, p.age * 7), sl = Math.min(3.6, Math.max(15, p.speed) * (p.team === 1 && p.speed <= 24 ? 0.044 : 0.054)) * grow;
        if (this.food) {
          const stCol = p.team === 0 ? ((A && A.streak) || this._foodCol(p)) : (p.parryable ? 0xffaa44 : p.chorus ? 0xff8ad8 : 0xff8a72);
          fx.streak(p.x, hy - 0.02, p.z, p.ang, sl * (p.kind === 'plasma' ? 1.05 : 0.8), Math.max(0.17, p.wid * (p.kind === 'plasma' ? 1.95 : 1.55)), stCol, p.kind === 'plasma' || p.parryable ? 1.38 : 1.15);
          if (p.team === 0 && (p.kind === 'plasma' || (A && (A.arch === 'globule' || A.arch === 'orb_core')))) {
            fx.streak(p.x, hy, p.z, p.ang, sl * 0.52, Math.max(0.08, p.wid * 0.72), 0xfff8dc, 1.45);
          }
        } else {
          fx.streak(p.x, hy - 0.02, p.z, p.ang, sl * (p.kind === 'plasma' ? 0.95 : 1.22), Math.max(0.13, p.wid * (p.kind === 'plasma' ? 2.5 : 1.8)), p.color, 1.6);
          fx.streak(p.x, hy, p.z, p.ang, sl * 0.64, Math.max(0.06, p.wid * 0.76), 0xffffff, 2.35);
          if (p.speed > 58 && ((p.hzN = (p.hzN || 0) + 1) & 7) === 1) fx._haze(p.x, p.y, p.z, 0.2, 1.1, 0.22);
        }
      }
      if (A && (p.team === 0 || p.cutterPhase !== undefined || p.orbHp > 0) && p.kind !== 'flame') {
        if (A.arch === 'disc_saw' && fx.slashArc && ((p._sawN = (p._sawN || 0) + 1) % (p.grindWait > 0 ? 3 : 6) === 0)) {
          const sawCol = p.team === 0 ? (this.food ? (A.streak || 0xffe08a) : p.color) : p.color;
          fx.slashArc(p.x, hy, p.z, yaw, Math.max(0.45, w * 1.45), { spin: 2.1, tilt: 0, c0: 0xffffff, color: sawCol, T: 0.08, k: this.food ? 1.35 : 2.1 });
        } else if (A.arch === 'orb_core' && fx.sp && fx.sp.pix) {
          const oa = p.age * 11 + (p.fs || 0), or = Math.max(0.38, w * 1.35);
          const mk = p.style === 'w_taro' || p.style === 'w_vortex' ? 'spiral' : this.food ? 'star' : 'diamond';
          const mc = p.team === 0 ? (this.food ? (A.streak || 0xffe478) : p.color) : p.color;
          for (let s = 0; s < 2; s++) {
            const sa = oa + s * Math.PI;
            fx.sp.still(mk, p.x + Math.cos(sa) * or, hy + Math.sin(sa * 1.5) * 0.16, p.z + Math.sin(sa) * or, 0.18, s ? mc : 0xffffff, 1, 0.12);
          }
        }
      }
      if (p.team === 1 && p.parryable && fx.sp && fx.sp.pix && ((p._glN = (p._glN || 0) + 1) & 1) === 0) {
        fx.sp.still(this.food ? 'star' : 'diamond', p.x, hy, p.z, Math.max(0.24, w * 0.85), 0xffffff, 1, 0.14);
      }
      if (p.style === 'w_pea' && p.age > 0.14 && ((p._peaR = (p._peaR || 0) + 1) % 7 === 0)) {
        fx.ring(p.x, p.z, 0.12, 0.46, 0.12, this.food ? 0x9ce864 : 0xb8ff7a, 1.5, hy);
      }
      let pool = (A && A.arch && !(p.kind === 'flame' && !this.food) && this.archPools[A.arch]) || this.meshPool;
      if (pool.n >= pool.max) pool = this.meshPool;
      const pi = pool.n++, pm = pool.m.instanceMatrix.array, pcol = /** @type {THREE.InstancedBufferAttribute} */ (pool.m.instanceColor).array;
      this._e.set(pitch, yaw, roll); this._q.setFromEuler(this._e);
      this._m4.compose(this._p.set(p.x, hy, p.z), this._q, this._s.set(w, h, l));
      this._m4.toArray(pm, pi * 16);
      pcol[pi * 3] = _c.r * k; pcol[pi * 3 + 1] = _c.g * k; pcol[pi * 3 + 2] = _c.b * k;

      const o = i * 16, sm = this.shadow.instanceMatrix.array, sw = p.kind === 'flame' ? 0.001 : Math.max(0.24, w * 1.25);
      if (p._shY === undefined || Math.abs(p.x - p._shX) + Math.abs(p.z - p._shZ) > 0.45) {
        p._shX = p.x; p._shZ = p.z; p._shY = this.game.world.heightAt ? this.game.world.heightAt(p.x, p.z, p.gy || 0) : 0;
      }
      sm.fill(0, o, o + 16); sm[o] = sw; sm[o + 5] = 1; sm[o + 10] = sw; sm[o + 12] = p.x; sm[o + 13] = 0.06 + p._shY; sm[o + 14] = p.z; sm[o + 15] = 1;
    }
    const upRange = (attr, cnt) => { attr.clearUpdateRanges(); attr.addUpdateRange(0, cnt); attr.needsUpdate = true; };
    this.mesh.count = this.meshPool.n;
    if (this.meshPool.n) { upRange(this.mesh.instanceMatrix, this.meshPool.n * 16); if (this.mesh.instanceColor) upRange(this.mesh.instanceColor, this.meshPool.n * 3); }
    for (const k in this.archPools) {
      const P = this.archPools[k]; P.m.count = P.n;
      if (P.n) { upRange(P.m.instanceMatrix, P.n * 16); if (P.m.instanceColor) upRange(P.m.instanceColor, P.n * 3); }
    }
    this.shadow.count = n; if (n) upRange(this.shadow.instanceMatrix, n * 16);
    // Bristling stuck toothpicks / needles on pinned targets (w_needle)
    if (this.pinned && this.pinned.length && fx.sp && fx.sp.pix) {
      const now = this.game.time || 0, pc = this.food ? 0xf2d89c : 0xfff2b0;
      for (let q = this.pinned.length - 1; q >= 0; q--) {
        const t = this.pinned[q];
        if (!t.alive || !(t.pinN > 0) || now - (t.pinAt || 0) > (t.pinKeep || 4)) continue;
        const rad = (t.radius || 1) * 0.72, gy = 1.45 + (t.gy || 0), cnt = Math.min(8, t.pinN);
        for (let j = 0; j < cnt; j++) {
          const a = j * 1.9 + (t.id || 0), hy2 = gy + ((j % 3) - 1) * 0.28;
          fx.sp.still('pin', t.x + Math.cos(a) * rad, hy2, t.z + Math.sin(a) * rad, 0.23, j === cnt - 1 && now - t.pinAt < 0.08 ? 0xffffff : pc, 1, (t.radius || 1) * 0.85);
        }
      }
    }
  }

  clear() {
    this.list.length = 0; if (this.reels) this.reels.length = 0;
    if (this.pinned) { for (const t of this.pinned) t.pinN = 0; this.pinned.length = 0; }
    for (const L of this.lobs) { L.mesh.visible = false; L.mesh.userData.sh.visible = false; if (L.mark && L.mark.cancel) L.mark.cancel(); }
    this.lobs.length = 0; this.mesh.count = 0; this.meshPool.n = 0;
    for (const k in this.archPools) { this.archPools[k].n = 0; this.archPools[k].m.count = 0; }
    this.shadow.count = 0; if (this.aim) for (const A of this.aim) A.grp.visible = false;
    this._ew = null;
  }
}

// Coins (cozy) / scrap (horror) that fly out of wrecks and magnetise to the player.
export class Pickups {
  constructor(game, horror) {
    this.game = game; this.list = []; this.max = 260;
    const geo = horror ? new THREE.CylinderGeometry(0.24, 0.24, 0.12, 6) : new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10);
    geo.rotateX(Math.PI / 2);
    const mat = toonMat({ vertexColors: false, color: horror ? 0x9fb0a8 : 0xffd040, emissive: horror ? 0x103020 : 0x402800 });
    const mesh = (this.mesh = new THREE.InstancedMesh(geo, mat, this.max));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = true;
    game.scene.add(mesh);
    this.t = 0;
  }
  drop(x, z, value) {
    let left = Math.round(value);
    while (left > 0 && this.list.length < this.max) {
      const v = Math.min(left, left > 30 ? 10 : left > 12 ? 5 : 2);
      left -= v;
      const a = rand(6.283), sp = rand(2, 7);
      this.list.push({ x, y: 1.2 + (this.game.fx.groundY ? this.game.fx.groundY(x, z) : 0), z, vx: Math.cos(a) * sp, vy: rand(5, 10), vz: Math.sin(a) * sp, v, age: 0, ph: rand(6) });
    }
  }
  update(dt) {
    this.t += dt;
    const g = this.game, pl = g.player;
    const m = this.mesh.instanceMatrix.array;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      c.age += dt;
      if (c.vac && c.vac.on) continue; // in flight to the frame after a win: outro.js moves and pays it
      const dx = pl.x - c.x, dz = pl.z - c.z, d = Math.hypot(dx, dz);
      if (c.age > 0.5 && pl.alive && !c.vac && (d < pl.stats.pickup || g.state === 'won')) {
        const sp = Math.min(34, 10 + c.age * 22);
        c.x += (dx / (d || 1)) * sp * dt; c.z += (dz / (d || 1)) * sp * dt; c.y += (1.3 + (pl.gy || 0) - c.y) * Math.min(1, dt * 8);
        if (d < 1.3) {
          g.collectScrap(c.v, c.x, c.z);
          this.list[i] = this.list[this.list.length - 1]; this.list.pop();
          continue;
        }
      } else {
        c.vy -= 24 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        { const fl = 0.3 + (g.world.heightAt ? g.world.heightAt(c.x, c.z, c.y) : 0); if (c.y < fl) { c.y = fl; c.vy = Math.abs(c.vy) * 0.4; c.vx *= 0.6; c.vz *= 0.6; } }
        const lim = g.world.half - 1;
        c.x = clamp(c.x, -lim, lim); c.z = clamp(c.z, -lim, lim);
      }
    }
    const n = this.list.length;
    for (let i = 0; i < n; i++) {
      const c = this.list[i];
      const a = this.t * 5 + c.ph, s = Math.sin(a), co = Math.cos(a);
      const o = i * 16;
      m[o] = co; m[o + 1] = 0; m[o + 2] = -s; m[o + 3] = 0;
      m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0;
      m[o + 8] = s; m[o + 9] = 0; m[o + 10] = co; m[o + 11] = 0;
      m[o + 12] = c.x; m[o + 13] = c.y + Math.sin(a * 0.7) * 0.06; m[o + 14] = c.z; m[o + 15] = 1;
    }
    this.mesh.count = n;
    if (n) { this.mesh.instanceMatrix.clearUpdateRanges(); this.mesh.instanceMatrix.addUpdateRange(0, n * 16); this.mesh.instanceMatrix.needsUpdate = true; }
  }
}
