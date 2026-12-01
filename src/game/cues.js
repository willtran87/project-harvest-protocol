// @ts-check
// What you see when an ability fires: every species ability and every limb signature has its own
// shape + motion, so it can be told apart at a glance. tests/ability-cues.mjs checks none are shared or missing.
// Entry: [shape (see gfx/sprites.js), motion, colour]. Motions: rise, burst, fall, orbit, in.
import { rand } from '../core/util.js';

export const SIG_CUE = {
  taunt_guard: ['chevron', 'in', 0xffd84a], execute: ['sliver', 'fall', 0xff5a3a], cleave: ['sliver', 'burst', 0xffe37a], back_row: ['chevron', 'rise', 0x9ae8ff],
  heal: ['plus', 'rise', 0x8dff6a], pepper_dash: ['ember', 'burst', 0xff5a3a], kernel_combo: ['star', 'burst', 0xffe08a], syrup_start: ['drip', 'fall', 0xc8782a],
  armor_break: ['shard', 'burst', 0xd8dce4], slow: ['flake', 'fall', 0x7ad8ff], sour_aura: ['plus', 'orbit', 0xdff4a0], bagel_build: ['ring', 'rise', 0xe6ac62],
  treat_income: ['drop', 'rise', 0xffd84a], status_spread: ['ember', 'orbit', 0xff7a2a], sticky_lane: ['drip', 'burst', 0xc8802a], row_shield: ['ring', 'in', 0xffd84a],
  cleanse: ['bubble', 'rise', 0xdff6ff], shakshuka_burn: ['ember', 'rise', 0xff5a1a], pull_start: ['drop', 'in', 0xc48aff], copy_luck: ['star', 'orbit', 0xfff0a0],
  survive_scale: ['plus', 'burst', 0xffb060], ginger_decoy: ['crumb', 'burst', 0xb06a2a], pearl_stun: ['bubble', 'burst', 0xffffff], iceberg_lock: ['flake', 'in', 0xbfefff],
  thorns: ['shard', 'orbit', 0x8fd05a], formation_captain: ['star', 'rise', 0x9ae8ff], shield_breaker: ['shard', 'fall', 0xffd84a],
};
export const LIMB_CUE = {
  // arms
  steady: ['drop', 'fall', 0xffffff], quickdraw: ['spark', 'burst', 0xffffff], brace: ['chevron', 'fall', 0xd8dce4], movingaim: ['spark', 'orbit', 0x9ae8ff],
  frontguard: ['chevron', 'burst', 0xffe08a], rend: ['sliver', 'orbit', 0xff8a6a], reach: ['leaf', 'rise', 0xffe08a], pluck: ['drop', 'burst', 0xffd84a],
  whip: ['zap', 'burst', 0xe6ac62], pinch: ['zap', 'in', 0xff8a6a], gust: ['puff', 'burst', 0xffffff], cushion: ['puff', 'in', 0xfff4e4],
  doubletap: ['spark', 'rise', 0xffe08a], haymaker: ['star', 'in', 0xffb060], slap: ['ring', 'burst', 0x9ae8ff], catch: ['heart', 'in', 0xff8ab0],
  twist: ['zap', 'orbit', 0xe6ac62], flourish: ['note', 'rise', 0xff9ad0], reap: ['leaf', 'in', 0x8dff6a], bulwark: ['plus', 'in', 0xffd84a], grab: ['bone', 'in', 0xc48aff],
  // legs
  sidestep: ['puff', 'orbit', 0xffffff], springkick: ['star', 'fall', 0xffe08a], crush: ['crumb', 'fall', 0xb8a890], planted: ['bone', 'fall', 0xd8dce4],
  surefoot: ['flake', 'orbit', 0xdff6ff], glide: ['bubble', 'orbit', 0x9ae8ff], momentum: ['sliver', 'rise', 0xffb060], deploy: ['ring', 'fall', 0xffd84a],
  trample: ['crumb', 'orbit', 0xb8a890], slip: ['drip', 'orbit', 0x8fd05a], bounce: ['bubble', 'in', 0xff8ab0], scuttle: ['puff', 'rise', 0xffe0c8],
  belly: ['drip', 'in', 0x9ae8ff], pounce: ['zap', 'fall', 0xffb060], sprint: ['sliver', 'in', 0xffffff], wake: ['drip', 'rise', 0x7ad8ff],
  quake: ['shard', 'in', 0xb8a890], anchor: ['bone', 'burst', 0xd8dce4], cling: ['heart', 'orbit', 0xc48aff], toboggan: ['flake', 'burst', 0xffffff],
  flywheel: ['ember', 'in', 0xffb41e], aloft: ['leaf', 'orbit', 0xdff6ff], flit: ['spark', 'in', 0xc48aff], steadywing: ['note', 'orbit', 0x9fd05a], afterburn: ['ember', 'fall', 0xff8a3a],
  breach: ['drop', 'orbit', 0x7ad8ff], constrict: ['ring', 'orbit', 0xb5651d], rearup: ['chevron', 'orbit', 0x8fd05a], sidewind: ['puff', 'fall', 0xe8e0a0], manyfeet: ['crumb', 'rise', 0xf2b632],
  ambush: ['shard', 'rise', 0xfff0a0], fullstride: ['zap', 'rise', 0xffb060], shellbump: ['crumb', 'in', 0xe8dcc0],
  quills: ['bone', 'orbit', 0xfff1d0], plough: ['flake', 'rise', 0xd8dce4],
  // third-wave legs: most run a mechanic an earlier leg has, under their own name and cue
  mudskip: ['bubble', 'fall', 0x9fd05a], scurry: ['spark', 'fall', 0xff8a3a], stickytoes: ['leaf', 'fall', 0xd8442f], holdstill: ['leaf', 'burst', 0x8fd05a],
  heave: ['plus', 'fall', 0xc8782a], bigsteps: ['bone', 'rise', 0xdff6ff], lunge: ['note', 'burst', 0x8dff6a], lope: ['heart', 'rise', 0x9ae8ff],
  fleece: ['heart', 'burst', 0xfff8f0], feint: ['note', 'in', 0xffb060], surehoof: ['note', 'fall', 0xe8dcc0], sidle: ['drip', 'spin', 0xf0a070], trayplough: ['heart', 'fall', 0xe89a5a],
  darter: ['sliver', 'spin', 0xf08a6a], station: ['ring', 'spin', 0x9ab8a0], pearl: ['bubble', 'spin', 0xdff6ff],
  auger: ['crumb', 'fan', 0xf2be42], whirltop: ['ring', 'pop', 0xff5a4a], steamroll: ['star', 'pop', 0xffe08a],
  sizzledrift: ['bubble', 'fan', 0xffb41e], orbitpots: ['ring', 'fan', 0xff7a4a], jawclamp: ['bone', 'fan', 0xffd84a],
  cryorink: ['drop', 'fan', 0xbfefff], teslawhisk: ['spark', 'pop', 0x9ae8ff], pestlethump: ['shard', 'pop', 0xffe08a],
  broadwake: ['leaf', 'fan', 0x7ad8ff], belltimer: ['note', 'pop', 0xffd84a], hotdrop: ['plus', 'fan', 0xff7a5a],
  // arms that change how weapons handle (framefx.js)
  dualfire: ['spark', 'spin', 0xffd84a], alternate: ['zap', 'spin', 0x9ae8ff], charge: ['star', 'spin', 0xffffff], swap: ['note', 'spin', 0xffb060],
  combo: ['shard', 'spin', 0xfff0a0], parry: ['chevron', 'spin', 0xffffff], yank: ['bone', 'spin', 0xc8f08a], fan: ['puff', 'spin', 0xfff4e4],
  windup: ['ember', 'spin', 0xffb41e], burst3: ['crumb', 'spin', 0xfff1d0], autotrack: ['plus', 'spin', 0x9ae8ff], twohand: ['drop', 'spin', 0xe6ac62],
  lobber: ['ember', 'fan', 0xff7a3a], conduit: ['bubble', 'pop', 0xff8ab0], crossfeed: ['spark', 'fan', 0xffc84a],
  aegisaim: ['flake', 'pop', 0xbfefff], biovent: ['heart', 'pop', 0xff9ec4], infuse: ['drop', 'pop', 0x8fd05a],
};
// Slot jobs (mech/frame-data.js, run by framefx.js and tailfx.js): head optics, core reactors, movement verbs, weight perks,
// the tails that used to be plain numbers, and the active-defence packs. Same rule: one shape + motion each, shared with nothing.
export const FRAME_CUE = {
  lead: ['halo', 'in', 0xfff0a0], multi: ['halo', 'orbit', 0x9ae8ff], weak: ['crack', 'in', 0xffd84a], threat: ['chevron', 'pop', 0xff8a6a],
  squad: ['halo', 'fall', 0xffd84a], ping: ['halo', 'burst', 0x9ae8ff], focus: ['halo', 'spin', 0xffffff], tag: ['plaster', 'burst', 0xff9ad0],
  reserve: ['cup', 'rise', 0x8dff6a], burst: ['crack', 'burst', 0xff7a2a], furnace: ['ember', 'pop', 0xff5a1a], shield: ['halo', 'rise', 0x6ff2ff],
  deep: ['cup', 'fall', 0x9ae8ff], ventscald: ['puff', 'pop', 0xffffff], overflow: ['cup', 'burst', 0xffd84a], coldsnap: ['flake', 'spin', 0xbfefff],
  kinetic: ['cup', 'spin', 0xffb060], heatplate: ['plaster', 'in', 0xff8a3a],
  skate: ['leaf', 'spin', 0xdff6ff], hop: ['puff', 'fan', 0xffffff], kick: ['crack', 'fall', 0xffe08a], strafe: ['sliver', 'fan', 0x9ae8ff], anchor: ['crack', 'orbit', 0xd8dce4],
  fleet: ['heart', 'spin', 0xdff6ff], jugger: ['plaster', 'fall', 0xd8dce4],
  carve: ['sliver', 'pop', 0x7ad8ff], cutback: ['zap', 'fan', 0xffb060], tether: ['plaster', 'orbit', 0xd8442f], trim: ['drip', 'fan', 0xff8ab0],
  ballast: ['plaster', 'rise', 0xb8a890], spotter: ['crack', 'rise', 0xff5a4a], salvage: ['cup', 'in', 0xffd84a],
  mend: ['plus', 'pop', 0x8dff6a], autotomy: ['leaf', 'pop', 0xd8442f], coolwake: ['flake', 'fan', 0xbfefff], primer: ['drip', 'pop', 0xdff06a],
  snap: ['chevron', 'fan', 0xff7a5a], static: ['zap', 'pop', 0x9ae8ff], flail: ['bone', 'pop', 0xe8dcc0], bristle: ['shard', 'fan', 0xffe08a], caltrop: ['crumb', 'pop', 0xf48ab0],
  emberwake: ['ember', 'arc', 0xff6a2a], redline: ['sliver', 'arc', 0xff5a2a], coolpool: ['flake', 'arc', 0x9ae8ff], catalyst: ['drop', 'arc', 0x8fd05a],
  catapult: ['star', 'arc', 0xffb060], bunker: ['chevron', 'arc', 0xffd84a], vortex: ['ring', 'arc', 0xc48aff], cadence: ['zap', 'arc', 0xffe08a],
  skid: ['drip', 'arc', 0xffd84a], furrow: ['crumb', 'arc', 0xf2b632], tripwire: ['plaster', 'arc', 0xe6ac62], doublehop: ['puff', 'arc', 0xffffff],
  pearlward: ['bubble', 'arc', 0xdff6ff], outrigger: ['bone', 'arc', 0xffc0dc], backplate: ['shard', 'arc', 0xe8a020], fleece: ['heart', 'arc', 0xfff8f0],
  provision: ['cup', 'arc', 0x9ae8ff], symbiont: ['halo', 'arc', 0x8dff6a], forager: ['leaf', 'arc', 0xe6c070], tempo: ['note', 'arc', 0xff9ad0],
  cover: ['plaster', 'spin', 0xe6ac62], mirror: ['star', 'fan', 0xdff6ff],
  // per-head signature cues (mech/head-sigs.js)
  farlead: ['crescent', 'rise', 0x9ae8ff], firstbite: ['crescent', 'burst', 0xffd84a], statusfocus: ['hex', 'in', 0xff7a3a],
  browbash: ['crescent', 'pop', 0xffe08a], glare: ['hex', 'burst', 0xd8dce4], periscope: ['hex', 'rise', 0x7ad8ff],
  coolhead: ['honey_drip', 'rise', 0xbfefff], steamhowl: ['crescent', 'fan', 0xff6a3a], packmaster: ['hex', 'orbit', 0xffd84a],
  nightwatch: ['crescent', 'orbit', 0xc48aff], frostgaze: ['hex', 'pop', 0xbfefff], splittrack: ['spark', 'arc', 0x9ae8ff],
  paintbeam: ['hex', 'spin', 0xff5a7a], domeward: ['hex', 'fan', 0x6ff2ff],
  // dorsal topper / mantle cues (game/mantlefx.js)
  mt_glide: ['petal', 'orbit', 0xd48aff], mt_updraft: ['petal', 'fan', 0x9ff0b0], mt_rally: ['crown', 'rise', 0xffd84a],
  mt_slipstream: ['swirl', 'in', 0x7ad8ff], mt_startle: ['petal', 'burst', 0x8fd05a], mt_carapace: ['diamond', 'in', 0xe6ac62],
  mt_surge: ['flame_lick', 'pop', 0xffe066], mt_steamsnap: ['swirl', 'pop', 0xdff6ff], mt_sense: ['diamond', 'orbit', 0x7ad8ff],
  mt_screen: ['crown', 'in', 0xff9ec4], mt_standard: ['crown', 'fan', 0xffb84a], mt_cloche: ['halo', 'pop', 0xffe69a],
  mt_boiler: ['flame_lick', 'burst', 0xff6a2a], mt_candle: ['flame_lick', 'rise', 0xffb84a], mt_sundae: ['honey_drip', 'arc', 0xff8ab0],
  mt_turbine: ['spiral', 'spin', 0xff9a5a], mt_bell: ['halo', 'fan', 0xffd84a], mt_quills: ['pin', 'burst', 0xffe08a],
  mt_lantern: ['cup', 'orbit', 0xffb060], mt_gills: ['noodle', 'orbit', 0x8fd870], mt_flywheel: ['spiral', 'orbit', 0xf2b632],
  mt_siegebrow: ['crown', 'pop', 0xe6c070], mt_hive: ['honey_drip', 'orbit', 0xffc84a], mt_tractor: ['swirl', 'spin', 0xff8ad8],
  mt_censer: ['seed', 'rise', 0x9fd870], mt_prism: ['diamond', 'burst', 0x9af8ff], mt_drum: ['note', 'fan', 0xffc0dc],
  mt_potlid: ['diamond', 'pop', 0xd89a5a], mt_siren: ['spiral', 'pop', 0xff6a4a],
};
const ALONG = { sliver: 1, chevron: 1, drip: 1, zap: 1 };

// Draw one cue at (x, z). y is roughly chest height. Strength scales the count a little (stacked abilities).
export function playCue(fx, spec, x, z, y = 1.6, strength = 1) {
  if (!spec || !fx || !fx.spr) return;
  const [shape, motion, color] = spec, n = Math.round(5 + strength), o = { k: fx.horror ? 2.3 : 1.5, along: ALONG[shape] ? 1 : 0 }, s = shape === 'puff' || shape === 'ring' || shape === 'bubble' ? 0.3 : 0.22;
  fx.pri(1, () => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rand(0.4), c = Math.cos(a), sn = Math.sin(a);
      switch (motion) {
        case 'rise': fx.spr(shape, x + c * 0.6, y - 0.6 + i * 0.12, z + sn * 0.6, 0, rand(1.6, 2.6), 0, 0.6, s, s * 0.3, 0xffffff, color, -0.4, 0.6, o); break;
        case 'fall': fx.spr(shape, x + c * 0.9, y + 2.2 + i * 0.1, z + sn * 0.9, -c * 0.6, -rand(4.5, 6.5), -sn * 0.6, 0.42, s, s * 0.5, 0xffffff, color, 2, 0, o); break;
        case 'orbit': fx.spr(shape, x + c * 1.3, y + rand(-0.3, 0.3), z + sn * 1.3, -sn * 4.2 - c * 1.2, 0.4, c * 4.2 - sn * 1.2, 0.55, s, s * 0.4, 0xffffff, color, 0, 0.5, o); break;
        case 'spin': fx.spr(shape, x + c * 0.9, y - 0.4 + i * 0.16, z + sn * 0.9, -sn * 3.2, 1.6, c * 3.2, 0.6, s, s * 0.4, 0xffffff, color, 0, 0.6, o); break; // a rising helix
        case 'pop': fx.spr(shape, x + c * 0.5, y - 0.2, z + sn * 0.5, c * 1.4, rand(5, 7), sn * 1.4, 0.6, s, s * 0.5, 0xffffff, color, 16, 0.4, o); break; // tossed up, falls back
        case 'fan': { const d = i % 2 ? 1 : -1, k = 2.2 + (i >> 1) * 1.1; fx.spr(shape, x + d * 0.5, y - 0.5 + (i >> 1) * 0.22, z, d * k, 0.3, (i % 3 - 1) * 0.5, 0.45, s, s * 0.4, 0xffffff, color, 0, 0.8, o); break; } // two flat streams, left and right
        case 'arc': fx.spr(shape, x + c * 0.35, y + 0.1, z + sn * 0.35, c * rand(2.6, 4.2), rand(4.2, 6.2), sn * rand(2.6, 4.2), 0.52, s, s * 0.42, 0xffffff, color, 14, 0.5, o); break; // fountain arc outward and down
        case 'in': fx.spr(shape, x + c * 2.3, y + rand(-0.4, 0.4), z + sn * 2.3, -c * 5.2, 0.2, -sn * 5.2, 0.4, s * 1.1, s * 0.3, color, 0xffffff, 0, 0.3, o); break;
        default: fx.spr(shape, x, y, z, c * rand(3, 5), rand(1, 3.4), sn * rand(3, 5), 0.5, s, s * 0.3, 0xffffff, color, 7, 1.2, o);
      }
    }
  });
}
