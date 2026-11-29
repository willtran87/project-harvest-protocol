// @ts-check
// What a pick-up looks like: a small recognisable object for each thing the player can walk over and take, in both layers.
// Market: a lunch tin with a heart, an espresso cup, an ice-cream cone, real ingredients. War: a med-kit, an ammo can, a
// coolant canister, data drives. Every one stands on the same small stand (a cream saucer in the market, a hex pad in war)
// so all pick-ups read as one family, and bobs and turns over it.
//
// Built once per layer for the whole session from the Builder (vertex colours, the shared toon and glow materials: no new
// material, no new light). Copies share the geometry. Zones makes its pool behind the loading screen (pickPool), so a
// pick-up appearing mid-fight only turns a copy visible. Names and lines for the field guide live in PICK_INFO.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { MARK_INK } from './marks.js';

// ingredients are optional extras, so they wear the side-task lilac (marks.js: gold is only for the main objective)
const SIDE = /** @type {[number, number]} */ (MARK_INK.side);

/** @typedef {'mend' | 'rapid' | 'cool' | 'tomato' | 'lemon' | 'garlic' | 'mushroom' | 'carrot' | 'spice' | 'cheese'} PickKind */

// The name shown over a pick-up when you are near and when you take it: [market, war]. ring: [market, war] colour of its
// stand rim and pulse (kept off hostile red and pink, and off the player's own white rings).
/** @type {Record<string, { name: HP.Pair, got: HP.Pair, line: HP.Pair, ring: [number, number] }>} */
export const PICK_INFO = {
  mend: { name: ['Repair lunchbox', 'REPAIR KIT'], got: ['Repair lunchbox +20%', 'REPAIR KIT +20%'], line: ['A lunch tin with a heart on the lid: walk over it to mend a fifth of your shell.', 'MED-KIT WITH A CROSS: RESTORES 20% HULL ON CONTACT.'], ring: [0x6fd08a, 0x4affc8] },
  rapid: { name: ['Espresso to go', 'AMMO CAN'], got: ['Espresso! Full pep, quick hands', 'AMMO CAN // ENERGY FULL, FIRE RATE UP'], line: ['A takeaway coffee: fills your pep and quickens your utensils for a few seconds.', 'AMMO CAN: REFILLS ENERGY AND RAISES FIRE RATE FOR 6 S.'], ring: [0xfff0c8, 0xfff0c8] }, // warm cream: kept off the objective gold
  cool: { name: ['Ice-cream cone', 'COOLANT CANISTER'], got: ['Ice cream! Cooled right down', 'COOLANT // HEAT PURGED'], line: ['An ice-cream cone: cools you right down and keeps you cool for a few seconds.', 'COOLANT CANISTER: CLEARS ALL HEAT AND HOLDS IT DOWN FOR 6 S.'], ring: [0x8fdcff, 0x4ad8ff] },
  tomato: { name: ['Tomato', 'DATA DRIVE'], got: ['Tomato', 'DATA'], line: ['Recipe ingredients sit about the market. Find all five for a bonus.', 'DATA DRIVES ARE SCATTERED ACROSS THE SECTOR. RECOVER ALL FIVE.'], ring: SIDE },
  lemon: { name: ['Lemon', 'DATA DRIVE'], got: ['Lemon', 'DATA'], line: ['', ''], ring: SIDE },
  garlic: { name: ['Garlic bulb', 'DATA DRIVE'], got: ['Garlic bulb', 'DATA'], line: ['', ''], ring: SIDE },
  mushroom: { name: ['Mushroom', 'DATA DRIVE'], got: ['Mushroom', 'DATA'], line: ['', ''], ring: SIDE },
  carrot: { name: ['Carrot', 'DATA DRIVE'], got: ['Carrot', 'DATA'], line: ['', ''], ring: SIDE },
  spice: { name: ['Secret spice jar', 'DATA SHARD'], got: ['Secret spice', 'SHARD'], line: ['Secret ingredients (a spice jar, a garlic bulb, a cheese wedge) for a side order.', 'DATA SHARDS FOR A SIDE TASK.'], ring: SIDE },
  cheese: { name: ['Cheese wedge', 'DATA SHARD'], got: ['Cheese wedge', 'SHARD'], line: ['', ''], ring: SIDE },
};
/** the five recipe ingredients about the market, in order */
export const RECIPE = /** @type {PickKind[]} */ (['tomato', 'lemon', 'garlic', 'mushroom', 'carrot']);
/** the three secret ingredients of the side order */
export const SECRET = /** @type {PickKind[]} */ (['spice', 'garlic', 'cheese']);

const H = Math.PI / 2;

// the stand every pick-up shares: a saucer (market) or a hex pad with a lit rim (war), in the item's ring colour
/** @param {Builder} b @param {number} col @param {boolean} war */
function stand(b, col, war) {
  if (war) { b.cyl(0x2c3036, 0.56, 0.5, 0.08, 6, 0, 0, 0); b.gcyl(col, 1.8, 0.6, 0.6, 0.03, 6, 0, -0.03, 0); }
  else { b.cyl(0xfffbe8, 0.58, 0.44, 0.08, 12, 0, 0, 0); b.torus(col, 0.54, 0.045, 0, 0.05, 0, H, 0, 0, 12); }
}
// a flat heart lying on a surface at height y (two lobes and a square turned 45 degrees)
/** @param {Builder} b @param {number} c @param {number} y @param {number} s */
function heart(b, c, y, s) {
  b.box(c, 0.2 * s, 0.05, 0.2 * s, 0, y, 0.05 * s, 0, Math.PI / 4, 0);
  b.cyl(c, 0.1 * s, 0.1 * s, 0.05, 8, -0.07 * s, y, -0.04 * s); b.cyl(c, 0.1 * s, 0.1 * s, 0.05, 8, 0.07 * s, y, -0.04 * s);
}

/** @type {Record<string, (b: Builder, war: boolean) => void>} */
const MAKE = {
  mend(b, war) {
    if (war) { // a pale grey med-kit with a lit green cross on the lid and the front, dark latches and a carry handle
      b.cbox(0xc4c8c4, 0.92, 0.5, 0.62, 0, 0.35, 0, 0.06);
      b.box(0x3a4048, 0.94, 0.06, 0.64, 0, 0.5, 0);
      b.gbox(0x4affc8, 2, 0.62, 0.04, 0.18, 0, 0.615, 0); b.gbox(0x4affc8, 2, 0.18, 0.04, 0.5, 0, 0.615, 0);
      b.gbox(0x4affc8, 2, 0.34, 0.1, 0.02, 0, 0.3, 0.315); b.gbox(0x4affc8, 2, 0.1, 0.26, 0.02, 0, 0.3, 0.315);
      b.box(0x2a2e30, 0.4, 0.06, 0.08, 0, 0.74, -0.18); b.box(0x2a2e30, 0.06, 0.14, 0.08, -0.2, 0.67, -0.18); b.box(0x2a2e30, 0.06, 0.14, 0.08, 0.2, 0.67, -0.18);
    } else { // a mint lunch tin, cream lid with a red heart, a white carry handle
      b.cbox(0x7fd3a0, 0.9, 0.42, 0.6, 0, 0.3, 0, 0.1);
      b.cbox(0xfffbe8, 0.96, 0.14, 0.66, 0, 0.56, 0, 0.06);
      heart(b, 0xe23a4e, 0.645, 1.5);
      b.torus(0xffffff, 0.2, 0.035, 0, 0.64, 0, 0, 0, 0, 10);
      b.box(0xffd84a, 0.12, 0.1, 0.04, 0, 0.42, 0.31);
    }
  },
  rapid(b, war) {
    if (war) { // an olive ammo can with a yellow stencil band and brass rounds standing out of the open lid
      b.cbox(0x4a5236, 0.74, 0.5, 0.44, 0, 0.32, 0, 0.05);
      b.box(0xe8c040, 0.76, 0.1, 0.46, 0, 0.4, 0);
      b.box(0x2a2e30, 0.3, 0.05, 0.08, 0, 0.6, -0.12);
      for (let i = 0; i < 4; i++) { const x = -0.21 + i * 0.14; b.cyl(0xd8b040, 0.05, 0.05, 0.26, 6, x, 0.66, 0.06); b.cone(0xc88a40, 0.05, 0.1, 6, x, 0.84, 0.06); }
    } else { // a takeaway espresso: white cup, brown sleeve, dark lid, a curl of steam
      b.cyl(0xfffbe8, 0.32, 0.24, 0.72, 10, 0, 0.42, 0);
      b.cyl(0xa0683a, 0.315, 0.28, 0.26, 10, 0, 0.44, 0);
      b.cyl(0x4a3226, 0.35, 0.35, 0.1, 10, 0, 0.82, 0); b.cyl(0x4a3226, 0.12, 0.16, 0.06, 8, 0.08, 0.89, 0.12);
      b.ball(0xffffff, 0.09, 0, 0.05, 1.04, 0); b.ball(0xffffff, 0.07, 0, -0.05, 1.18, 0.02); b.ball(0xffffff, 0.05, 0, 0.03, 1.3, 0);
    }
  },
  cool(b, war) {
    if (war) { // a coolant canister: steel bottle, cyan band, valve wheel on top, frost at the foot
      b.cyl(0x8a929c, 0.26, 0.28, 0.74, 10, 0, 0.42, 0);
      b.gcyl(0x4ad8ff, 2, 0.285, 0.285, 0.14, 10, 0, 0.46, 0);
      b.cyl(0x3a4048, 0.14, 0.22, 0.14, 8, 0, 0.86, 0); b.cyl(0x3a4048, 0.05, 0.05, 0.12, 6, 0, 0.98, 0);
      b.torus(0xd0d8e0, 0.12, 0.025, 0, 1.04, 0, H, 0, 0, 10);
      for (let i = 0; i < 5; i++) { const a = i * 1.26; b.box(0xe8f8ff, 0.1, 0.06, 0.1, Math.cos(a) * 0.3, 0.1, Math.sin(a) * 0.3, 0, a, 0); }
    } else { // an ice-cream cone: a waffle cone, a blue scoop and a white one, a wafer stick
      b.cone(0xe0a860, 0.26, 0.62, 8, 0, 0.36, 0, Math.PI);
      b.torus(0xc88a48, 0.25, 0.04, 0, 0.66, 0, H, 0, 0, 10);
      b.ball(0x9fdcff, 0.3, 1, 0, 0.82, 0, 1, 0.85, 1);
      b.ball(0xfffbe8, 0.22, 1, 0.02, 1.08, 0.02, 1, 0.85, 1);
      b.box(0xd8a050, 0.06, 0.3, 0.1, 0.14, 1.14, -0.06, 0, 0, -0.4);
      b.ball(0x9fdcff, 0.06, 0, 0.18, 0.62, 0.18, 1, 1.6, 1);
    }
  },
  tomato(b, war) { if (war) return drive(b, 0x4ad8ff); b.ball(0xd8442f, 0.3, 1, 0, 0.42, 0, 1.1, 0.85, 1.1); for (let i = 0; i < 5; i++) { const a = i * 1.257; b.box(0x4f9a3a, 0.06, 0.03, 0.18, Math.sin(a) * 0.08, 0.68, Math.cos(a) * 0.08, 0, a, 0); } b.cyl(0x4f9a3a, 0.03, 0.03, 0.1, 5, 0, 0.74, 0); },
  lemon(b, war) { if (war) return drive(b, 0x4ad8ff); b.ball(0xf6d23a, 0.26, 1, 0, 0.42, 0, 1.35, 0.95, 0.95); b.ball(0xd8b020, 0.06, 0, 0.36, 0.42, 0); b.ball(0xd8b020, 0.06, 0, -0.36, 0.42, 0); b.box(0x4f9a3a, 0.22, 0.03, 0.1, 0.1, 0.66, 0, 0, 0.4, 0.3); },
  garlic(b, war) { // an onion-domed bulb with a twisted neck, purple streaks and a root tuft
    if (war) return drive(b, 0x4ad8ff);
    b.lathe(0xfaf3e4, [[0.04, 0.12], [0.24, 0.16], [0.34, 0.3], [0.32, 0.44], [0.2, 0.58], [0.07, 0.72], [0.04, 0.92], [0.0, 0.96]], 8);
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; b.box(0xb07ab0, 0.04, 0.26, 0.02, Math.cos(a) * 0.3, 0.38, Math.sin(a) * 0.3, 0, -a + H, 0); }
    b.cyl(0xc8b89a, 0.1, 0.06, 0.08, 6, 0, 0.1, 0);
  },
  mushroom(b, war) { if (war) return drive(b, 0x4ad8ff); b.cyl(0xfaf3e4, 0.1, 0.13, 0.36, 8, 0, 0.26, 0); b.ball(0xb5653a, 0.32, 1, 0, 0.5, 0, 1, 0.6, 1); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; b.ball(0xfffbe8, 0.05, 0, Math.cos(a) * 0.18, 0.66, Math.sin(a) * 0.18); } },
  carrot(b, war) { if (war) return drive(b, 0x4ad8ff); b.cone(0xf08a2a, 0.14, 0.7, 8, 0, 0.38, 0, Math.PI, 0, 0.5); b.cone(0x4f9a3a, 0.06, 0.3, 5, -0.18, 0.78, 0, 0, 0, 0.9); b.cone(0x4f9a3a, 0.06, 0.34, 5, -0.12, 0.84, 0.06, 0.3, 0, 0.5); },
  spice(b, war) { if (war) return drive(b, 0x4ad8ff); b.cyl(0xdff4ff, 0.24, 0.24, 0.5, 10, 0, 0.35, 0); b.cyl(0xc0502a, 0.21, 0.21, 0.32, 10, 0, 0.28, 0); b.cyl(0xfffbe8, 0.245, 0.245, 0.16, 10, 0, 0.36, 0); b.cyl(0x8a5a34, 0.26, 0.26, 0.12, 10, 0, 0.66, 0); },
  cheese(b, war) { // a wedge with holes: a three-sided prism lying flat, the point toward the front
    if (war) return drive(b, 0x4ad8ff);
    b.cyl(0xf7c94a, 0.5, 0.5, 0.36, 3, 0, 0.3, 0); b.cyl(0xe8a830, 0.505, 0.505, 0.06, 3, 0, 0.13, 0);
    for (const [x, z, r] of [[0.05, -0.05, 0.08], [-0.14, 0.1, 0.06], [0.16, 0.12, 0.05]]) b.cyl(0xd89a28, r, r, 0.02, 7, x, 0.485, z);
    b.cyl(0xd89a28, 0.07, 0.07, 0.02, 7, 0.22, 0.32, -0.13, H, 0, 0.5);
  },
};
// war layer: a data drive standing up, with a gold connector and a lit strip
/** @param {Builder} b @param {number} c */
function drive(b, c) {
  b.cbox(0x3a4048, 0.5, 0.66, 0.14, 0, 0.42, 0, 0.04);
  b.box(0xd8b040, 0.34, 0.08, 0.1, 0, 0.06, 0);
  b.gbox(c, 2.2, 0.08, 0.44, 0.02, 0.14, 0.44, 0.075);
  b.box(0x8a929c, 0.26, 0.14, 0.02, -0.06, 0.6, 0.075);
}

/** @type {Map<string, THREE.Group>} */
const TPL = new Map();
/** the template for one kind in one layer, built the first time it is asked for (behind the loading screen: pickPool) */
/** @param {string} kind @param {boolean} war @returns {THREE.Group} */
export function pickTemplate(kind, war) {
  const key = kind + (war ? '|w' : '|m');
  let T = TPL.get(key); if (T) return T;
  const b = new Builder(), info = PICK_INFO[kind] || PICK_INFO.mend;
  stand(b, info.ring[war ? 1 : 0], war);
  (MAKE[kind] || MAKE.mend)(b, war);
  T = b.build(); T.name = 'pick:' + key;
  T.traverse((o) => { if (/** @type {THREE.Mesh} */ (o).isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  TPL.set(key, T);
  return T;
}
// a copy that shares the template's geometry and materials
/** @param {THREE.Object3D} o @returns {THREE.Object3D} */
function lite(o) {
  const m = /** @type {THREE.Mesh} */ (o);
  const c = m.isMesh ? new THREE.Mesh(m.geometry, m.material) : new THREE.Group();
  c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow;
  for (const ch of o.children) c.add(lite(ch));
  return c;
}

/** How big a pick-up stands on the field (the old orb was 1.24 across; these are about 1.2 wide and 1.3 tall). */
export const PICK_SCALE = 1.5;

// A pool of pick-up models for one battle scene: everything is made and put in the scene (hidden) behind the loading screen,
// so the warm-up uploads it; get() turns a copy on, put() hands it back.
export class PickPool {
  /** @param {THREE.Scene} scene @param {boolean} war @param {Record<string, number>} counts copies to make up front, by kind */
  constructor(scene, war, counts) {
    this.scene = scene; this.war = war;
    /** @type {Map<string, THREE.Object3D[]>} */ this.free = new Map();
    /** @type {THREE.Object3D[]} */ this.all = [];
    for (const k in PICK_INFO) { const n = Math.max(1, counts[k] || 0); for (let i = 0; i < n; i++) this._put(k, this._make(k)); } // one of every kind at least, so every geometry is in the scene for the warm-up
  }
  /** @param {string} kind */
  _make(kind) {
    const m = lite(pickTemplate(kind, this.war)); m.userData.pick = kind; m.scale.setScalar(PICK_SCALE); m.visible = false;
    this.scene.add(m); this.all.push(m); return m;
  }
  /** @param {string} kind @param {THREE.Object3D} m */
  _put(kind, m) { let L = this.free.get(kind); if (!L) this.free.set(kind, (L = [])); L.push(m); }
  /** a copy of kind, visible, at x, y, z (made on the spot only if the pool ran dry: copies share geometry, so that is cheap) */
  /** @param {string} kind @param {number} x @param {number} y @param {number} z */
  get(kind, x, y, z) {
    const L = this.free.get(kind), m = (L && L.pop()) || this._make(kind);
    m.position.set(x, y, z); m.rotation.set(0, Math.random() * 6.283, 0); m.scale.setScalar(PICK_SCALE); m.visible = true;
    return m;
  }
  /** @param {THREE.Object3D} m */
  put(m) { m.visible = false; this._put(m.userData.pick, m); }
  dispose() { for (const m of this.all) this.scene.remove(m); this.all.length = 0; this.free.clear(); } // geometry is the session's (TPL), not disposed
}
