// @ts-check
// Things left on the battlefield: ground zones (sticky, burning, mending), deployed sentries, and power-up drops.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { rand } from '../core/util.js';
import { toonMat } from '../gfx/build.js';
import { buildTurret, BUILDERS } from '../mech/builders.js';
import { PARTS } from '../mech/parts.js';
import { Builder } from '../gfx/build.js';
import { TramService } from './tram.js';
import { control } from './control.js';
import { PickPool, PICK_INFO, PICK_SCALE, RECIPE } from './pickart.js';

const LOOK = {
  // [market colour, war colour]
  slow: [0x9a6a34, 0x7ae8ff],
  cool: [0xbfefff, 0x4ad8ff], // a patch that cools the player's frame
  burn: [0xffc21a, 0xff5a1a],
  heal: [0x8dff6a, 0x4affc8],
  pull: [0xc48aff, 0xb9a2ff],
};
// A patch left by one of the player's weapons wears that weapon's colours, not just its type's (prt-weapons; o.style = the
// weapon id): c = [market, war] tint of its sparks, decal = [market, war] floor colour, bit = [market, war] rising bits.
// Its outline rings are white (combat.js OWN_RING), so it is never read as a hostile telegraph.
const STYLE = {
  w_flame:     { c: [0xd8442f, 0xff5a1a], decal: [0xb83020, 0x1a0e0a], bit: [0xe8553a, 0xff7a2a], kind: 'sauce' },
  w_fondue:    { c: [0xffc21a, 0xff8a1a], decal: [0xffd84a, 0x2a1408], bit: [0xfff0a0, 0xff9a2a], gloss: [0xfff6c8, 0x4a200c], kind: 'honey' },
  w_kimchi:    { c: [0xd8442f, 0x8ef22e], decal: [0xc83a2a, 0x182a10], bit: [0xf2902a, 0xb4ff5a], kind: 'acid' },
  w_sour:      { c: [0xffe866, 0x8ef22e], decal: [0xe8d448, 0x182a10], bit: [0xfff8b8, 0xb4ff5a], kind: 'acid' },
  w_gravy:     { c: [0x8a5a2a, 0x9ae8ff], decal: [0x7a4c22, 0x16303a], bit: [0xb07a3a, 0x9ae8ff], kind: 'cryo_war' },
  w_vortex:    { c: [0xc48aff, 0xb9a2ff], decal: [0x6a3a9a, 0x2a1a44], bit: [0xe0c8ff, 0xb9a2ff], kind: 'void' },
  w_taro:      { c: [0xc48aff, 0xb9a2ff], decal: [0x6a3a9a, 0x24123c], bit: [0xf2dcff, 0xc48aff], kind: 'void' },
  w_plasma:    { c: [0xf2a81e, 0x8dff6a], decal: [0xd9860b, 0x0c2a10], bit: [0xffd84a, 0x8dff6a], gloss: [0xffea96, 0x1a4420], kind: 'honey' },
  w_honey:     { c: [0xffc84a, 0xffc84a], decal: [0xd9860b, 0x2a1c08], bit: [0xffe48e, 0xffc84a], gloss: [0xfff2a8, 0x442c0c], kind: 'honey' },
  w_syrup:     { c: [0x9a5220, 0xc8782a], decal: [0x6e3814, 0x241408], bit: [0xd88838, 0xe8a04a], gloss: [0xc8782a, 0x382010], kind: 'honey' },
  w_custard:   { c: [0xffe066, 0xffb84a], decal: [0xe6b432, 0x2a1808], bit: [0xfff4a8, 0xffd27a], gloss: [0xfff8c8, 0x442810], kind: 'honey' },
  w_gelato:    { c: [0xbfefff, 0x7ae8ff], decal: [0xdff6ff, 0x122c38], bit: [0xffffff, 0x9ae8ff], kind: 'cryo' },
  w_snow:      { c: [0xcff4ff, 0x7ae8ff], decal: [0xe6f9ff, 0x122c38], bit: [0xffffff, 0xbfefff], kind: 'cryo' },
  w_iceberg:   { c: [0xbfefff, 0x7ae8ff], decal: [0xdff6ff, 0x122c38], bit: [0xffffff, 0x9ae8ff], kind: 'cryo' },
  w_chili:     { c: [0xd8442f, 0xff6a1a], decal: [0xa82818, 0x1a0c08], bit: [0x7fc24a, 0xff9a3a], kind: 'sauce' },
  w_curry:     { c: [0xe8a020, 0xff8a20], decal: [0xc47e14, 0x221408], bit: [0xffd866, 0xffb04a], gloss: [0xffe896, 0x38200c], kind: 'sauce' },
  w_brule:     { c: [0xffb84a, 0xff7a2a], decal: [0xb8681c, 0x201008], bit: [0xfff0b0, 0xff9a3c], kind: 'sauce' },
  w_salsa:     { c: [0xd8442f, 0xff6a2a], decal: [0xb82e1e, 0x1c0c08], bit: [0x8fd05a, 0xff9a4a], kind: 'sauce' },
  w_melon:     { c: [0xff5a78, 0xff5a6a], decal: [0xd83a58, 0x220c12], bit: [0x3f9a2a, 0xff8a6a], kind: 'sauce' },
  b_carpet:    { c: [0xe89a28, 0xff6a1a], decal: [0xb86a18, 0x201008], bit: [0xffe498, 0xff9a3a], gloss: [0xfff0b8, 0x3a1c0c], kind: 'honey' },
  b_ring:      { c: [0xffd84a, 0xff5a1a], decal: [0xd89228, 0x1e0e08], bit: [0xfff0a8, 0xff8a2a], kind: 'sauce' },
  b_cryobomb:  { c: [0xbfefff, 0x7ae8ff], decal: [0xdff8ff, 0x122c38], bit: [0xffffff, 0x9ae8ff], kind: 'cryo' },
  b_field:     { c: [0xffe6c0, 0x7ae8ff], decal: [0xf2dcc0, 0x142a38], bit: [0xffffff, 0x9ae8ff], kind: 'cryo_war' },
  b_beacon:    { c: [0x8dff6a, 0x4affc8], decal: [0x4a8a3e, 0x123228], bit: [0xffffff, 0x8dffd8], kind: 'heal' },
};
const OWN_RING = 0xffffff;
const ORBS = {
  rapid: { color: 0xfff0c8, name: ['Snack time!', 'OVERCHARGE'] }, // warm cream (pickart.js): gold is the main objective's colour (marks.js)
  cool: { color: 0x9ae8ff, name: ['Tea break!', 'COOLANT FLUSH'] },
  mend: { color: 0x8dff6a, name: ['A hug from the stall!', 'FIELD REPAIR'] },
};
const PICK_LABEL_Y = 2.9; // its name (marklabels.js) sits this high over the ground, clear of the model's top
const PICK_Y = 0.55; // a pick-up's stand floats this high (pickart.js models stand on y = 0), bobbing 0.16 either way

// A served plate is the same for every guest of a kind: the plate and the food it was built round, in that kind's colours.
// It used to be built again, with a material of its own, at every defeat (4 to 10 ms each); now it is built once per kind and
// every dish on the floor is a copy that shares the geometry and the material.
const DISH = new Map();
function dishOf(coreId, pal) {
  const key = coreId + '|' + (pal ? Object.keys(pal).sort().map((k) => pal[k]).join(',') : '');
  let T = DISH.get(key); if (T) return T;
  const mat = toonMat(), grp = new THREE.Group();
  try {
    const pb = new Builder(pal);
    pb.cyl(0xfffbe8, 1.25, 1.0, 0.1, 16, 0, 0.05, 0); pb.torus(0xe8dcc8, 1.22, 0.05, 0, 0.1, 0); pb.cyl(0xf4ece0, 0.9, 0.9, 0.03, 14, 0, 0.11, 0);
    grp.add(pb.build(mat));
    const food = BUILDERS[coreId](pal, mat).group;
    food.scale.setScalar(0.62); food.position.y = -0.3;
    grp.add(food);
  } catch (err) { report('zones:plateFood', err); /* a plate on its own is still a plate */ }
  grp.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
  T = { grp, mat }; DISH.set(key, T); return T;
}
// a copy of a built piece that shares its geometry and materials (Object3D.clone would write every node's userData out as JSON, geometry included)
function lite(o) {
  const c = o.isMesh ? new THREE.Mesh(o.geometry, o.material) : new THREE.Group();
  c.name = o.name; c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale);
  c.visible = o.visible; c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow; c.layers.mask = o.layers.mask; c.renderOrder = o.renderOrder; c.frustumCulled = o.frustumCulled;
  for (let i = 0; i < o.children.length; i++) c.add(lite(o.children[i]));
  return c;
}
function dishClear() { for (const T of DISH.values()) { T.grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); T.mat.dispose(); } DISH.clear(); }

export class Zones {
  constructor(game, horror) {
    this.game = game; this.horror = horror; this.ti = horror ? 1 : 0;
    this.list = []; this.sentries = []; this.orbs = [];
    this.dishes = []; this.pending = []; this.hot = null; this.hotT = 16; this.hazT = 9; this.rain = 0;
    this.pads = []; this.padTpl = null; this.bits = /** @type {any[]} */ ([]); this.got = 0; this.props = [];
    this.tram = null; this.tramT = rand(18, 28);
    const half = game.world.half;
    // bounce pads on the avenues: step on one to be thrown the way you are heading
    for (let i = 0; i < 6; i++) {
      let along = [-0.7, -0.3, 0.5, -0.5, 0.3, 0.72][i] * half + rand(-2.5, 2.5), off = rand(-2.6, 2.6), x = i < 3 ? along : off, z = i < 3 ? off : along; // spread out from the middle, then moved to open ground
      { const PL = game.world.plan; if (PL) { const q = PL.nearestFree(x, z, 1.8, { maxD: 70 }); if (!q || PL.hit({ x: q.x, z: q.z, r: 15 }, 0, 4)) continue; x = q.x; z = q.z; PL.claim('OBJ', { x, z, r: 1.8 }, 0, 'bounce pad'); } }
      this.addPad(x, z);
    }
    // the pick-up models (pickart.js): a lunch tin, an espresso, an ice-cream cone (war: med-kit, ammo can, coolant), made and
    // put in the scene now so the warm-up uploads them; a power-up only turns one on
    this.pick = new PickPool(game.scene, horror, { mend: 4, rapid: 3, cool: 3 });
    // five ingredients tucked around the market (a tomato, a lemon, garlic, a mushroom, a carrot; war: data drives): find them all to finish the recipe
    if (!game.bare) for (let i = 0; i < 5; i++) {
      let a = (i / 5) * 6.283 + rand(0.8), d = rand(half * 0.45, half * 0.8), x = Math.cos(a) * d, z = Math.sin(a) * d;
      { const PL = game.world.plan; if (PL) { const q = PL.place('OBJ', x, z, 1.4, { maxD: 90, tag: 'ingredient' }); x = q.x; z = q.z; } }
      const kind = RECIPE[i], m = this.pick.get(kind, x, 0.7, z);
      this.bits.push({ x, z, m, kind, ph: rand(6), tag: this._tag(x, z, kind) });
    }
    // pre-built 3D Hot Table (market) / Field Uplink (war) + hold progress disc, warmed behind the loading screen
    if (!game.bare) {
      const hc = horror ? 0x4affc8 : 0x3ad89a, hb = new Builder(), ht = new Builder(), grp = new THREE.Group();
      if (horror) {
        hb.cyl(0x282c34, 1.05, 1.18, 0.14, 6, 0, 0.07, 0);
        hb.gcyl(hc, 1.9, 1.12, 1.12, 0.04, 6, 0, 0.12, 0);
        for (let i = 0; i < 3; i++) {
          const a = i * 2.094;
          hb.box(0x3c4148, 0.16, 0.14, 0.95, Math.sin(a) * 0.92, 0.14, Math.cos(a) * 0.92, -0.18, a, 0);
          hb.cbox(0x23272e, 0.48, 0.56, 0.08, Math.sin(a) * 0.58, 1.05, Math.cos(a) * 0.58, 0.02, -0.45, a, 0);
          hb.gbox(hc, 1.8, 0.36, 0.42, 0.04, Math.sin(a) * 0.59, 1.05, Math.cos(a) * 0.59, -0.45, a, 0);
        }
        hb.cyl(0x4a505a, 0.16, 0.22, 1.55, 8, 0, 0.85, 0);
        ht.cyl(0x8a929e, 0.62, 0.16, 0.24, 10, 0, 0.12, 0, 0.35);
        ht.torus(0x3c4148, 0.6, 0.035, 0, 0.2, 0.04, 1.57 + 0.35, 0, 0, 10);
        ht.gball(hc, 2.6, 0.18, 1, 0, 0.38, 0.08);
      } else {
        hb.cyl(0xfffbe8, 1.15, 1.22, 0.06, 14, 0, 0.03, 0);
        hb.torus(hc, 1.16, 0.045, 0, 0.06, 0, 1.57, 0, 0, 14);
        hb.cyl(0x7a5234, 0.11, 0.16, 0.94, 8, 0, 0.5, 0);
        hb.cyl(0xfff6e0, 0.92, 0.86, 0.1, 14, 0, 0.96, 0);
        hb.box(0xe86a58, 1.72, 0.11, 0.34, 0, 0.97, 0);
        for (const s of [-1, 1]) {
          hb.cyl(0x7a5234, 0.08, 0.1, 0.48, 6, s * 1.18, 0.26, 0);
          hb.cyl(hc, 0.32, 0.3, 0.1, 10, s * 1.18, 0.52, 0);
        }
        hb.cyl(0x8a5e3c, 0.05, 0.05, 1.65, 6, 0, 1.82, 0);
        hb.cone(0xfffbe8, 1.32, 0.52, 10, 0, 2.62, 0);
        for (let k = 0; k < 5; k++) { const a = k * 1.2566; hb.box(0xe86a58, 0.28, 0.06, 1.15, Math.sin(a) * 0.56, 2.52, Math.cos(a) * 0.56, 0.38, a, 0); }
        hb.gball(0xffe9a0, 2.2, 0.14, 0, 0, 2.32, 0);
        ht.cyl(0xfffbe8, 0.44, 0.38, 0.06, 12, 0, 0.03, 0);
        ht.ball(0xffd84a, 0.34, 1, 0, 0.12, 0, 1, 0.78, 1);
        ht.torus(0xfffbe8, 0.09, 0.025, 0, 0.42, 0, 0, 0, 0, 8);
      }
      const baseM = hb.build(), topM = ht.build();
      baseM.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
      topM.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
      topM.position.y = horror ? 1.68 : 1.02;
      const fillGeo = new THREE.CircleGeometry(3.35, 32).rotateX(-Math.PI / 2);
      const fillMat = new THREE.MeshBasicMaterial({ color: hc, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true });
      const fillM = new THREE.Mesh(fillGeo, fillMat);
      fillM.position.y = 0.055; fillM.layers.set(1); fillM.scale.setScalar(0.02);
      grp.add(baseM, topM, fillM);
      grp.visible = false;
      game.scene.add(grp);
      this.props.push(baseM, topM);
      /** @type {any} */
      this.hotProp = { grp, top: topM, fill: fillM, fillGeo, fillMat, baseY: topM.position.y, col: hc };
    }
  }

  _ensurePadTpl() {
    if (this.padTpl) return this.padTpl;
    const H = Math.PI / 2, baseB = new Builder(), bedB = new Builder(), arrB = new Builder();
    if (this.horror) {
      const cyan = 0x4affc8, ice = 0x9affea, dark = 0x252a32, mid = 0x3c4452, steel = 0x768294, haz = 0xf2bc30;
      baseB.cyl(dark, 1.56, 1.7, 0.18, 8, 0, 0.09, 0);
      baseB.torus(0x464f5e, 1.48, 0.11, 0, 0.28, 0, H, 0, 0, 8);
      baseB.gtorus(cyan, 2.0, 1.62, 0.032, 0, 0.05, 0, H, 0, 0, 8);
      for (let k = 0; k < 4; k++) {
        const a = k * H, ca = Math.cos(a), sa = Math.sin(a);
        baseB.cbox(mid, 0.68, 0.12, 0.34, sa * 1.54, 0.09, ca * 1.54, 0.03, 0.26, a, 0);
        for (const s of [-0.18, 0, 0.18]) baseB.box(s === 0 ? 0x181b20 : haz, 0.14, 0.13, 0.3, sa * 1.54 + ca * s, 0.1, ca * 1.54 - sa * s, 0.26, a, 0);
        const da = a + 0.7854, sx = Math.sin(da) * 1.48, sz = Math.cos(da) * 1.48;
        baseB.cyl(0x303742, 0.17, 0.2, 0.44, 8, sx, 0.22, sz);
        baseB.cyl(steel, 0.09, 0.09, 0.26, 8, sx, 0.48, sz);
        baseB.gcyl(cyan, 2.3, 0.185, 0.185, 0.07, 8, sx, 0.34, sz);
        baseB.gball(cyan, 2.5, 0.085, 0, sx, 0.64, sz);
      }
      bedB.cyl(mid, 1.18, 1.1, 0.13, 8, 0, 0, 0);
      bedB.gcyl(cyan, 2.2, 0.94, 0.94, 0.04, 12, 0, 0.055, 0);
      for (let k = 0; k < 4; k++) bedB.box(dark, 0.1, 0.05, 1.88, 0, 0.065, 0, 0, (k * H) / 2, 0);
      bedB.gcyl(ice, 2.6, 0.3, 0.3, 0.055, 8, 0, 0.07, 0);
      bedB.gtorus(cyan, 2.2, 1.12, 0.038, 0, 0.06, 0, H, 0, 0, 8);
      arrB.gtorus(cyan, 2.2, 0.68, 0.036, 0, -0.14, 0, H, 0, 0, 8);
      for (const ry of [0, H]) {
        for (const [yy, col, w] of [[0.12, cyan, 0.52], [0.46, ice, 0.38]]) {
          for (const s of [-1, 1]) {
            const ox = Math.cos(ry) * s * (w * 0.37), oz = -Math.sin(ry) * s * (w * 0.37);
            arrB.gbox(col, 2.5, w, 0.082, 0.082, ox, yy, oz, 0, ry, s * -0.66);
          }
        }
      }
    } else {
      const wood = 0x7a4c2e, red = 0xe04848, cream = 0xfff8e8, gold = 0xffcf48, pink = 0xff5a7a, sky = 0x5cc8ff;
      baseB.torus(0xd8b484, 1.54, 0.045, 0, 0.035, 0, H, 0, 0, 18);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        baseB.cyl(0x3a3230, 0.11, 0.12, 0.06, 8, sa * 1.46, 0.03, ca * 1.46);
        baseB.cyl(wood, 0.055, 0.062, 0.4, 6, sa * 1.46, 0.22, ca * 1.46);
        baseB.box(wood, 0.1, 0.06, 0.26, sa * 1.36, 0.06, ca * 1.36, 0, a, 0);
      }
      baseB.torus(red, 1.46, 0.145, 0, 0.4, 0, H, 0, 0, 18);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        baseB.cbox(k % 2 ? cream : gold, 0.28, 0.075, 0.22, sa * 1.46, 0.46, ca * 1.46, 0.025, 0, a, 0);
        baseB.cyl(gold, 0.036, 0.036, 0.24, 6, sa * 1.25, 0.38, ca * 1.25, H, a, 0);
      }
      for (let k = 0; k < 3; k++) {
        const a = k * 2.0944 + 0.52, sx = Math.sin(a) * 1.58, sz = Math.cos(a) * 1.58;
        baseB.cyl(gold, 0.028, 0.034, 0.32, 6, sx, 0.54, sz);
        baseB.gball([pink, gold, sky][k], 1.8, 0.105, 1, sx, 0.72, sz);
      }
      bedB.cyl(cream, 1.15, 1.1, 0.11, 16, 0, 0, 0);
      bedB.torus(gold, 1.13, 0.045, 0, 0.05, 0, H, 0, 0, 16);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        bedB.cbox(k % 2 ? pink : sky, 0.38, 0.035, 0.68, Math.sin(a) * 0.64, 0.052, Math.cos(a) * 0.64, 0.015, 0, a, 0);
      }
      bedB.cyl(gold, 0.36, 0.38, 0.04, 12, 0, 0.058, 0);
      bedB.gball(0xfff6c8, 1.9, 0.2, 1, 0, 0.078, 0, 1, 0.26, 1);
      arrB.gtorus(0xffe27a, 2.0, 0.64, 0.036, 0, -0.14, 0, H, 0, 0, 14);
      for (const ry of [0, H]) {
        for (const [yy, col, w] of [[0.12, gold, 0.5], [0.46, 0xfff6c8, 0.36]]) {
          for (const s of [-1, 1]) {
            const ox = Math.cos(ry) * s * (w * 0.37), oz = -Math.sin(ry) * s * (w * 0.37);
            arrB.gbox(col, 2.1, w, 0.085, 0.085, ox, yy, oz, 0, ry, s * -0.66);
          }
        }
      }
    }
    const base = baseB.build(), bed = bedB.build(), arrow = arrB.build(undefined, { shadow: false });
    for (const part of [base, bed]) part.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
    this.props.push(base, bed, arrow);
    return (this.padTpl = { base, bed, arrow });
  }

  addPad(x, z) {
    const g = this.game, T = this._ensurePadTpl(), grp = new THREE.Group();
    const base = lite(T.base), bed = lite(T.bed), arrow = lite(T.arrow);
    bed.position.y = 0.38;
    arrow.position.y = 0.96;
    grp.add(base, bed, arrow);
    const gy = g.levelAt ? g.levelAt(x, z) : 0;
    grp.position.set(x, gy, z);
    g.scene.add(grp);
    const L = g.markLabels || (g.markLabels = []);
    const tag = {
      x, z, r: 1.7, y: 2.15,
      label: ['Trampoline · step on to leap ahead', 'JUMP PAD · STEP ON TO LAUNCH'],
      css: this.horror ? '#4affc8' : '#ff6e88',
      live: true,
    };
    L.push(tag);
    const pad = { x, z, gy, m: grp, bed, arrow, tag, cd: 0, sq: 0, ph: rand(6.283) };
    this.pads.push(pad);
    return pad;
  }

  // o: { x, z, r, t, type: 'slow' | 'burn' | 'heal', dmg?, team? (0 = hurts hostiles, 2 = hurts everyone) }
  add(o) {
    const fx = this.game.fx;
    const z = { r: 3, t: 5, dmg: 0, team: 0, tick: 0, ...o };
    if (z.gy === undefined) z.gy = this.game.levelAt ? this.game.levelAt(z.x, z.z) : 0; // the surface it lies on
    const S = z.team !== 1 && z.style ? STYLE[z.style] : null; z.S = S;
    z.color = z.team === 1 ? (z.type === 'snare' ? (this.horror ? 0xe050ff : 0xf09020) : this.horror ? 0xff2a2a : 0xff5a7a) : S ? S.c[this.ti] : (LOOK[z.type] || LOOK.slow)[this.ti]; // hostile zones are red, or amber/violet for snare fields
    const rc = z.team === 0 ? OWN_RING : z.team === 1 && !this.horror && z.type !== 'snare' ? 0xff6a4a : z.color; // the player's own patches are outlined in white; a hostile market patch in the one danger coral of telegraph.js
    z.ring = fx.ring(z.x, z.z, z.r, z.r, z.t, rc, 1.6, 0.07, false);
    z.ring2 = fx.ring(z.x, z.z, z.r * 0.55, z.r * 0.55, z.t, rc, 0.9, 0.06, false);
    fx.decal(z.x, z.z, z.r * 0.95, S ? S.decal[this.ti] : z.type === 'burn' ? (this.horror ? 0x1a0e0a : 0xf2b632) : z.type === 'snare' ? (this.horror ? 0x221030 : 0x8a5218) : z.type === 'slow' ? (this.horror ? 0x16303a : 0x7a4c22) : z.type === 'pull' ? 0x2a1a44 : 0x2c5a30);
    if (S && S.gloss) { fx.decal(z.x + z.r * 0.2, z.z - z.r * 0.15, z.r * 0.45, S.gloss[this.ti]); fx.decal(z.x - z.r * 0.25, z.z + z.r * 0.2, z.r * 0.2, S.gloss[this.ti]); } // a shine on the pool
    fx.ring(z.x, z.z, 0.3, z.r, 0.3, rc, 2.2, 0.1);
    if (this.list.length > 40) this._end(this.list.shift());
    this.list.push(z);
    return z;
  }
  _end(z) { for (const r of [z.ring, z.ring2]) if (r) { r.live = false; if (r.mesh) r.mesh.visible = false; } }

  primeSentry(pal) {
    if (this.game.bare || this.sentryMat) return;
    const mat = toonMat();
    if (mat.userData.char) mat.userData.char.value = 0.5;
    this.sentryMat = mat;
    this._sentryPool = [];
    if (!pal) return;
    const built = buildTurret(pal, mat);
    built.group.scale.setScalar(0.62);
    built.group.visible = false;
    built.group.userData.dyn = true;
    built.group.traverse((/** @type {any} */ m) => { if (m.isMesh) m.castShadow = true; });
    this.game.scene.add(built.group);
    this._sentryPool.push({ built, pal });
  }

  // A stationary gun that covers a spot for a while.
  sentry(x, z, T, dmg, rate, pal) {
    const g = this.game;
    pal = pal || (g.player && g.player.mech && g.player.mech.pal) || { A: 0x5a6068, B: 0x3c4148, M: 0x2a2c32, G: 0xffd84a }; // no palette given: the player's own colours
    if (!this.sentryMat) {
      this.sentryMat = toonMat();
      if (this.sentryMat.userData.char) this.sentryMat.userData.char.value = 0.5;
    }
    if (!this._sentryPool) this._sentryPool = [];
    let built = null;
    for (let i = this._sentryPool.length - 1; i >= 0; i--) {
      if (this._sentryPool[i].pal === pal) {
        built = this._sentryPool.splice(i, 1)[0].built;
        break;
      }
    }
    if (!built) {
      built = buildTurret(pal, this.sentryMat);
      built.group.scale.setScalar(0.62);
      built.group.userData.dyn = true;
      built.group.traverse((/** @type {any} */ m) => { if (m.isMesh) m.castShadow = true; });
      g.scene.add(built.group);
    }
    built.group.visible = true;
    built.group.position.set(x, 6, z);
    built.head.rotation.y = 0;
    built.head.position.set(0, 1.2, 0);
    this.sentries.push({ x, z, t: T, dmg, rate, cd: 0.6, built, pal, y: 6, vy: 0, ang: 0, kick: 0, color: pal.G });
    g.fx.ring(x, z, 0.3, 2.2, 0.3, pal.G, 2, 0.1);
  }

  orb(x, z, type) {
    const g = this.game;
    type = type || ['rapid', 'cool', 'mend'][(Math.random() * 3) | 0];
    if (!ORBS[type]) type = { heal: 'mend', shield: 'mend', ammo: 'rapid', charge: 'rapid', cold: 'cool' }[type] || 'mend'; // a kind that does not exist becomes the nearest one that does, never a throw
    if (type === 'mend' && g.leanMend && g.leanMend()) type = Math.random() < 0.5 ? 'rapid' : 'cool'; // the final stretch of a boss's lead-in (mission obj.leanMend, battle.js leanMend): no repair orb from anything until the boss is on the field
    if (!ORBS[type]) return; // only these three exist (a stray kind used to throw here)
    const gy = g.levelAt ? g.levelAt(x, z) : 0, m = this.pick.get(type, x, gy + PICK_Y, z); // a pooled model (pickart.js), already in the scene
    this.orbs.push({ x, z, gy, type, t: 14, m, ph: 0, tag: this._tag(x, z, type) });
    g.fx.ring(x, z, 0.2, 1.6, 0.3, ORBS[type].color, 2, 0.1);
  }

  // A defeated market frame pops into its dish. Walk over it to collect the coins and a small treat.
  dish(e, value, fastOnly = false) {
    const g = this.game, fx = g.fx, m = e.mech;
    let coreId = m && m.loadout ? m.loadout.core : 'core_std';
    let pal = m ? m.pal : undefined;
    if (fastOnly) {
      const key = coreId + '|' + (pal ? Object.keys(pal).sort().map((k) => pal[k]).join(',') : '');
      if (!DISH.has(key)) { coreId = 'core_std'; pal = undefined; }
    }
    const T = dishOf(coreId, pal), mat = T.mat, grp = lite(T.grp); // the plate of this kind, made once (below): this is a copy that shares its geometry
    const k = (e.def && e.def.scale ? e.def.scale : 1) * (e.isPlayer ? 1.5 : e.def && e.def.elite ? 1.7 : 1.25);
    grp.position.set(e.x, 0, e.z); grp.scale.setScalar(0.01);
    g.scene.add(grp);
    const part = PARTS[coreId] || {};
    this.dishes.push({ x: e.x, z: e.z, grp, mat, k, t: 0, value, trait: (part.traits || [])[0], keep: !!e.isPlayer });
    if (this.dishes.length > 34) this._dropDish(this.dishes.shift());
    if (g.tier >= 2) fx.decal(e.x, e.z, 1.5, 0x3a3230); // something under the plate that a dish should not leave
    // poof
    fx.ring(e.x, e.z, 0.4, 3, 0.3, 0xffffff, 1.8, 0.6);
    for (let i = 0; i < 18; i++) fx.lit.spawn(e.x + rand(-0.8, 0.8), rand(0.4, 2.6), e.z + rand(-0.8, 0.8), rand(-2.5, 2.5), rand(1, 4), rand(-2.5, 2.5), rand(0.6, 1.2), 0.4, 1.1, 0xffffff, 0xfff0e6, -0.3, 1.6);
    if (fx._confetti) fx._confetti(e.x, 2, e.z, 10, 6);
    if (fx._hearts) fx._hearts(e.x, 2.2, e.z, 4);
    g.audio.playAt('chime', e.x, e.z, { vol: 0.5 });
    if (g.audio.ctx && g.audio.vol > 0 && g.audio.fxVol > 0) g.audio.at(e.x, e.z, () => { g.audio.tone('sine', 2200, 2600, 0.05, 0.05); g.audio.tone('sine', 2900, 3100, 0.05, 0.04, { t: 0.07 }); }); // a plate set down
  }
  _dropDish(d) { this.game.scene.remove(d.grp); } // (its geometry and material belong to the kind's plate, shared: freed with the mission, dishClear)
  // Behind the loading screen (framepool.js, for each kind of guest the mission can bring on): its plate is made now and held,
  // hidden, in the scene, so the warm-up uploads it and the first defeat of a kind builds nothing.
  primeDish(coreId, pal) {
    const T = dishOf(coreId, pal); if (T.grp.parent) return;
    if (!this.dishStore) { this.dishStore = new THREE.Group(); this.dishStore.visible = false; this.dishStore.userData.dyn = true; this.game.scene.add(this.dishStore); }
    this.dishStore.add(T.grp);
  }
  _eat(d) {
    const g = this.game, pl = g.player, fx = g.fx;
    if (d.value > 0) g.collectScrap(d.value, d.x, d.z);
    let word = 'Yum!';
    switch (d.trait) {
      case 'sweet': pl.energy = Math.min(pl.maxEnergy, pl.energy + 30); word = 'Sweet!'; break;
      case 'spicy': pl.overT = Math.max(pl.overT || 0, 2.5); word = 'Spicy!'; break;
      case 'ocean': case 'fresh': pl.heat = Math.max(0, pl.heat - 35); word = 'Refreshing!'; break;
      case 'street_food': case 'snack': pl.afterDashT = 1.5; pl.energy = Math.min(pl.maxEnergy, pl.energy + 15); word = 'Tasty!'; break;
      default: if (g.leanMend && g.leanMend()) { pl.energy = Math.min(pl.maxEnergy, pl.energy + 15); word = 'Tasty!'; break; } pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.04); word = 'Hearty!'; // (no mending in a boss's lead-in: battle.js leanMend)
    }
    g.floatText(d.x, 2.6, d.z, word, 'cozy'); if (fx._hearts) fx._hearts(pl.x, 2.6, pl.z, 3);
    fx.ring(d.x, d.z, 0.3, 2.2, 0.25, 0xffd84a, 2, 0.4);
    for (let i = 0; i < 8; i++) fx.glow.spawn(d.x + rand(-0.6, 0.6), rand(0.4, 1.6), d.z + rand(-0.6, 0.6), 0, rand(1.5, 4), 0, 0.5, 0.14, 0.03, 0xffffff, 0xffd84a, 0, 0, 0, 2);
    g.audio.play('buy', { vol: 0.5 });
    if (g.audio.ctx && g.audio.vol > 0 && g.audio.fxVol > 0) { g.audio.tone('triangle', 420, 300, 0.08, 0.07); g.audio.tone('triangle', 380, 260, 0.08, 0.06, { t: 0.1 }); } // nom nom
  }

  // the name over a pick-up while the player is near it (pickart.js PICK_INFO), drawn by the ground-mark labels (ui/marklabels.js
  // reads game.markLabels: nearest few within MARK_NEAR), in the colour of its stand's rim
  _tag(x, z, kind) {
    const P = PICK_INFO[kind]; if (!P) return null;
    const L = this.game.markLabels || (this.game.markLabels = []), t = { x, z, r: 0.6, y: PICK_LABEL_Y, label: P.name, css: '#' + P.ring[this.ti].toString(16).padStart(6, '0'), live: true };
    L.push(t); return t;
  }
  _untag(t) { if (!t) return; t.live = false; const L = this.game.markLabels, i = L ? L.indexOf(t) : -1; if (i >= 0) L.splice(i, 1); }
  _take(o) {
    const g = this.game, pl = g.player, fx = g.fx, c = ORBS[o.type].color;
    if (!pl || !pl.alive) return;
    if (o.type === 'rapid') { pl.overT = Math.max(pl.overT || 0, 6); pl.energy = pl.maxEnergy; g.audio.play('buy'); }
    else if (o.type === 'cool') { pl.heat = 0; pl.overheated = false; pl.ventT = 0; pl.coldT = Math.max(pl.coldT || 0, 6); g.audio.play('vent'); }
    else { pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.2); g.audio.play('repair'); }
    { const P = PICK_INFO[o.type]; if (P) g.floatText(pl.x, 3.6 + (pl.gy || 0), pl.z, P.got[this.ti], this.ti ? 'warn' : 'cozy'); } // what it was, by name (pickart.js); war in cyan, not the hostile red of 'grim'
    if (!g.horror && fx.spr) { // what you were handed: an ice-cream cone, an espresso, or a hug
      if (o.type === 'cool') { fx.burst('crumb', pl.x, 2.8, pl.z, 10, [0xffffff, 0x9fdcff, 0xe8f8ff], { speed: 3, up: 4, life: 0.8, size: 0.18, grav: 6 }); fx.smoke(pl.x, 3.6, pl.z, 3, 0.4); }
      else if (o.type === 'mend') fx._hearts(pl.x, 2.4, pl.z, 7);
      else fx.burst('crumb', pl.x, 2.6, pl.z, 8, [0xe8b46a, 0x8a5a34, 0xfff0c0], { speed: 4, up: 5, life: 0.8, size: 0.2, grav: 9 });
    }
    fx.ring(pl.x, pl.z, 0.5, 4, 0.35, c, 2.4, 0.3); fx.light(pl.x, 2.4, pl.z, c, 14, 0.3);
    for (let i = 0; i < 16; i++) fx.glow.spawn(pl.x + rand(-1, 1), rand(0.5, 3), pl.z + rand(-1, 1), rand(-2, 2), rand(2, 5), rand(-2, 2), rand(0.4, 0.8), 0.16, 0.03, 0xffffff, c, 0, 0, 0, 2.2);
    pl.mech.emote('roar', 0.5);
  }

  update(dt) {
    const g = this.game, fx = g.fx, pl = g.player, hz = this.horror;
    if (this.dishStore && this.dishStore.parent) g.scene.remove(this.dishStore); // play has begun: the held plates were only in the scene to be warmed
    // ---- the tram: every so often something comes down the rails, and it does not stop ----
    const TL = g.world.tramLine;
    if (TL) { if (!this.tramSvc) this.tramSvc = new TramService(g); this.tramSvc.update(dt, g.state === 'play' && !g.convoy && !g.boss); this.tram = this.tramSvc.tram; }
    // ---- market ambience: a murmuring crowd, and now and then a passing shower ----
    const snd = g.audio.ctx && g.audio.vol > 0 && g.audio.fxVol > 0;
    if (!hz && g.state === 'play') {
      this.murT = (this.murT ?? 1) - dt;
      if (this.murT <= 0) {
        this.murT = rand(1.6, 3.2);
        if (snd) { g.audio.noise(0.9, 0.045, { dest: g.audio.amb, type: 'bandpass', f0: 500 + rand(500), f1: 300, q: 0.7 }); for (let i = 0; i < 2; i++) g.audio.tone('sine', 300 + rand(500), 250 + rand(400), 0.12, 0.018, { t: rand(0.6), dest: g.audio.amb }); }
      }
      this.rainT = (this.rainT ?? rand(40, 70)) - dt;
      const wet = g.world.theme && (g.world.theme.weather === 'rain' || g.world.theme.weather === 'snow');
      if (this.rainT <= 0 && !(this.rain > 0) && !wet) { this.rain = 9; this.rainT = rand(70, 110); g.banner('A passing shower!', 'good', 1.4, 'fluff'); }
      if (this.rain > 0) {
        this.rain -= dt;
        for (let i = 0; i < 14; i++) fx.lit.spawn(pl.x + rand(-17, 17), rand(8, 13), pl.z + rand(-17, 17), -2, -24, 0.6, 0.5, 0.13, 0.1, 0xeaf8ff, 0xbfe6f8, 0, 0);
        if (Math.random() < dt * 30) fx.ring(pl.x + rand(-14, 14), pl.z + rand(-14, 14), 0.1, 0.9, 0.35, 0xeaf8ff, 1.5, 0.06);
        for (const z of this.list) if (z.type === 'burn') z.t = Math.min(z.t, 0.3); // rain puts out anything hot
        if (snd && Math.random() < dt * 3) g.audio.noise(0.5, 0.03, { dest: g.audio.amb, type: 'highpass', f0: 3000, f1: 5000, q: 0.5 });
      }
    }
    // ---- bounce pads ----
    for (const p of this.pads) {
      p.cd -= dt; p.sq = Math.max(0, p.sq - dt * 2.8); p.ph += dt;
      if (p.bed) {
        const boing = p.sq > 0 ? Math.sin(p.sq * 9.42) * p.sq : 0;
        const idle = Math.sin(p.ph * 3.2) * 0.035;
        p.bed.position.y = 0.38 - boing * 0.22 + idle;
        p.bed.scale.set(1 + boing * 0.18, Math.max(0.45, 1 - boing * 0.28), 1 + boing * 0.18);
      }
      if (p.arrow) {
        const u = (p.ph * 0.85) % 1;
        p.arrow.position.y = 0.86 + u * 0.42 + (p.sq > 0 ? p.sq * 0.35 : 0);
        p.arrow.rotation.y = p.ph * 1.35;
        const ak = p.cd > 0.2 ? 0.55 : 0.88 + Math.sin(u * 3.1416) * 0.18;
        p.arrow.scale.setScalar(ak);
      }
      if (Math.random() < dt * 2.6) {
        const mc = hz ? 0x4affc8 : 0xffe27a;
        fx.glow.spawn(p.x + rand(-0.85, 0.85), (p.gy || 0) + 0.48, p.z + rand(-0.85, 0.85), 0, rand(1.1, 2.3), 0, 0.55, 0.11, 0.02, 0xffffff, mc, 0, 0, 0, 2);
      }
      if (p.cd <= 0 && pl.alive && !pl.leap && pl.y < 0.3 && pl.control && Math.hypot(pl.x - p.x, pl.z - p.z) < 1.75) {
        p.cd = 1.5; p.sq = 1;
        let dx = pl.vx, dz = pl.vz; const sp = Math.hypot(dx, dz);
        if (sp < 1) { dx = Math.sin(pl.heading); dz = Math.cos(pl.heading); } else { dx /= sp; dz /= sp; }
        const lim = g.world.half - 3, cl = (v) => Math.max(-lim, Math.min(lim, v));
        pl.leap = { x0: pl.x, z0: pl.z, x1: cl(pl.x + dx * 12), z1: cl(pl.z + dz * 12), t: 0, T: 0.6 };
        pl.dashT = 0;
        const lc = hz ? 0x4affc8 : 0xffd85a;
        fx.ring(p.x, p.z, 0.4, 3.2, 0.32, lc, 2.2, 0.3); fx.dust(p.x, p.z, 8, 0.5, 4); g.audio.play('jump');
        for (let k = 0; k < 10; k++) fx.glow.spawn(p.x + rand(-0.9, 0.9), (p.gy || 0) + 0.5, p.z + rand(-0.9, 0.9), dx * 2 + rand(-1.8, 1.8), rand(3.5, 6.5), dz * 2 + rand(-1.8, 1.8), 0.5, 0.16, 0.03, 0xffffff, lc, -5, 1, 0, 2.2);
        g.floatText(p.x, 2.5 + (p.gy || 0), p.z, hz ? 'LAUNCH!' : 'Boing!', hz ? 'warn' : 'cozy');
      }
    }
    // ---- recipe ingredients ----
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]; b.ph += dt;
      if (b.gy === undefined) b.gy = g.levelAt ? g.levelAt(b.x, b.z) : 0;
      b.m.position.y = b.gy + PICK_Y + Math.sin(b.ph * 2.4) * 0.16; b.m.rotation.y += dt * 1.6;
      if (Math.random() < dt * 4) fx.glow.spawn(b.x + rand(-0.4, 0.4), b.gy + 0.6 + rand(0, 1), b.z + rand(-0.4, 0.4), 0, rand(0.5, 1.5), 0, 0.5, 0.1, 0.02, 0xffffff, PICK_INFO[b.kind].ring[this.ti], 0, 0, 0, 1.8);
      const bd = Math.hypot(pl.x - b.x, pl.z - b.z);
      if (!pl.alive || bd > 1.9) continue;
      this.pick.put(b.m); this._untag(b.tag); this.bits.splice(i, 1); this.got++;
      fx.ring(b.x, b.z, 0.3, 2.4, 0.3, PICK_INFO[b.kind].ring[this.ti], 2.2, 0.5); g.audio.play('buy', { vol: 0.6 });
      if (this.got >= 5) { g.banner(['Recipe complete!', 'CACHE RECOVERED'], 'good', 1.6); g.pickups.drop(pl.x, pl.z, 70 + g.tier * 10); this._take({ type: 'mend' }); }
      else g.floatText(b.x, 2.6, b.z, (PICK_INFO[b.kind] ? PICK_INFO[b.kind].got[this.ti] : '') + (hz ? ' ' : ' · ') + this.got + '/5', hz ? 'grim' : 'cozy');
    }
    // ---- market: a worn-out driver nods off instead of sounding alarms ----
    if (!hz && pl && pl.alive && pl.hp < pl.maxHp * 0.3 && fx.spr && (this._zzT = (this._zzT || 0) - dt) <= 0) { this._zzT = 2.4; fx.pri(2, () => fx.spr('zzz', pl.x + 0.7, 3.4 + (pl.gy || 0), pl.z, 0.2, 0.7, 0, 1.3, 0.3, 0.36, 0xffffff, 0xc9e8ff, -0.1, 0.5, { spin: 0, rot: 0 })); }
    // ---- a fireworks finale when the order is done (market only) ----
    if (g.state === 'won' && !hz && !g.flip && Math.random() < dt * 5) {
      const x = pl.x + rand(-13, 13), z = pl.z + rand(-13, 13), y = rand(6, 11), c = [0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff][(Math.random() * 5) | 0];
      for (let k = 0; k < 22; k++) { const a = rand(6.283), b2 = rand(-1, 1), sp = rand(5, 10); fx.glow.spawn(x, y, z, Math.cos(a) * sp * Math.sqrt(1 - b2 * b2), b2 * sp, Math.sin(a) * sp * Math.sqrt(1 - b2 * b2), rand(0.6, 1.1), 0.2, 0.03, 0xffffff, c, -6, 1.5, 0, 2.2); }
      fx.light(x, y, z, c, 16, 0.4); if (Math.random() < 0.5) g.audio.play('chime', { vol: 0.3, pitch: rand(0.8, 1.6) });
    }
    // ---- dishes ----
    for (let i = this.dishes.length - 1; i >= 0; i--) {
      const d = this.dishes[i];
      d.t += dt;
      const pop = d.t < 0.4 ? (d.t / 0.4) * (1.25 - 0.25 * (d.t / 0.4)) / 1.0 : 1;
      d.grp.scale.setScalar(d.k * Math.max(0.01, pop) * (d.eaten ? Math.max(0.01, 1 - (d.t - d.eaten) * 4) : 1));
      if (!d.eaten) d.grp.rotation.y += dt * 0.5;
      if (!d.eaten && !d.keep && d.t > 0.5 && pl.alive && Math.hypot(pl.x - d.x, pl.z - d.z) < 2.3) { d.eaten = d.t; this._eat(d); }
      if (d.eaten && d.t - d.eaten > 0.25) { this._dropDish(d); this.dishes.splice(i, 1); }
    }
    // ---- the hot table: an optional spot worth holding for a few seconds ----
    if (g.state === 'play' && pl.alive && this.hotProp) {
      const HP = this.hotProp, c = HP.col;
      if (!this.hot) {
        this.hotT -= dt;
        if (this.hotT <= 0) {
          const fp = g.world.freePoint ? g.world.freePoint(pl.x, pl.z, 13, 22) : null;
          const lim = g.world.half - 8, a = rand(6.283), d = rand(13, 22);
          const x = fp ? fp.x : Math.max(-lim, Math.min(lim, pl.x + Math.cos(a) * d));
          const z = fp ? fp.z : Math.max(-lim, Math.min(lim, pl.z + Math.sin(a) * d));
          const gy = g.levelAt ? g.levelAt(x, z) : 0;
          const L = g.markLabels || (g.markLabels = []);
          const tag = { x, z, r: 3.4, y: hz ? 2.7 : 3.2, label: ['Hot table · stand here for treats', 'SUPPLY UPLINK · HOLD FOR DROP'], css: '#' + c.toString(16).padStart(6, '0'), live: true };
          L.push(tag);
          HP.grp.position.set(x, gy, z); HP.grp.scale.setScalar(0.2); HP.grp.visible = true;
          HP.fill.scale.setScalar(0.02); HP.top.position.y = HP.baseY;
          this.hot = { x, z, gy, r: 3.4, p: 0, t: 26, age: 0, pulse: 0, tag, ring: fx.ring(x, z, 3.4, 3.4, 26, c, 1.8, gy + 0.09, false) };
          fx.beam(x, gy, z, x, gy + 22, z, c, 0.45, 1.1, 2);
          g.banner(['A hot table is open! Stand by it for treats', 'SUPPLY UPLINK OPEN // HOLD THE RING'], 'good', 1.8, 'fluff'); g.audio.play('chime');
        }
      } else {
        const h = this.hot; h.t -= dt; h.age += dt; h.pulse -= dt;
        const pop = h.age < 0.35 ? 0.2 + 0.8 * (h.age / 0.35) : h.t < 0.4 ? Math.max(0.02, h.t / 0.4) : 1;
        HP.grp.scale.setScalar(pop);
        const inside = Math.hypot(pl.x - h.x, pl.z - h.z) < h.r;
        if (inside) h.p += dt; else h.p = Math.max(0, h.p - dt * 0.5);
        const prog = Math.min(1, h.p / 3.5), pct = Math.round(prog * 100);
        HP.fill.scale.setScalar(Math.max(0.02, prog));
        HP.top.rotation.y += dt * (1.4 + prog * 7.5);
        HP.top.position.y = HP.baseY + prog * 0.38 + Math.sin(h.age * 4) * 0.04;
        if (h.tag) {
          const showPct = prog > 0.02;
          if (h._lastPct !== pct || h._lastShow !== showPct) {
            h._lastPct = pct; h._lastShow = showPct;
            h.tag.label[0] = showPct ? `Hot table · ${pct}%` : 'Hot table · stand here for treats';
            h.tag.label[1] = showPct ? `SYNCING UPLINK · ${pct}%` : 'SUPPLY UPLINK · HOLD FOR DROP';
          }
        }
        if (h.pulse <= 0) { h.pulse = inside ? 0.3 : 0.9; fx.ring(h.x, h.z, inside ? h.r * (1 - prog) + 0.3 : 0.4, inside ? 0.3 : h.r, 0.45, c, 2, h.gy + 0.12); if (!inside) fx.beam(h.x, h.gy, h.z, h.x, h.gy + 12, h.z, c, 0.18, 0.45, 1.4); }
        if (h.p >= 3.5 || h.t <= 0) {
          if (h.ring) { h.ring.live = false; if (h.ring.mesh) h.ring.mesh.visible = false; }
          if (h.tag) this._untag(h.tag);
          HP.grp.visible = false;
          if (h.p >= 3.5) { g.pickups.drop(h.x, h.z, 45 + g.tier * 6); this._take({ type: ['rapid', 'cool', 'mend'][(Math.random() * 3) | 0] }); fx.ring(h.x, h.z, 0.5, 7, 0.5, c, 2.4, h.gy + 0.5); }
          this.hot = null; this.hotT = h.p >= 3.5 ? 22 : 14;
        }
      }
    }
    // ---- arena hazards: each market has its own way of getting underfoot ----
    if (g.state === 'play' && pl.alive) {
      this.hazT -= dt;
      const kind = { kitchen: 'steam', peak: 'ice', docks: 'spark', festival: 'firework', bazaar: 'steam' }[g.mission.arena];
      if (this.hazT <= 0 && kind) {
        this.hazT = rand(7, 11);
        const lim = g.world.half - 5, a = rand(6.283), d = rand(4, 13);
        const x = Math.max(-lim, Math.min(lim, pl.x + Math.cos(a) * d)), z = Math.max(-lim, Math.min(lim, pl.z + Math.sin(a) * d));
        fx.telegraph(x, z, 3, 1.3, kind === 'ice' ? 0x9ae8ff : 0xff9a3c);
        this.pending.push({ t: 1.3, x, z, kind });
      }
      for (let i = this.pending.length - 1; i >= 0; i--) {
        const p = this.pending[i]; p.t -= dt;
        if (p.t > 0) continue;
        this.pending.splice(i, 1);
        if (p.kind === 'firework') { g.explode(p.x, p.z, 3.2, 40, -1, { color: 0xff8ab0 }); if (fx._confetti) fx._confetti(p.x, 2, p.z, 16, 9); }
        else if (p.kind === 'ice') this.add({ x: p.x, z: p.z, r: 3, t: 6, type: 'slow', both: true });
        else { this.add({ x: p.x, z: p.z, r: 3, t: 3.5, type: 'burn', dmg: 30, team: 2 }); for (let k = 0; k < 14; k++) fx.lit.spawn(p.x + rand(-1.5, 1.5), 0.2, p.z + rand(-1.5, 1.5), rand(-0.5, 0.5), rand(4, 9), rand(-0.5, 0.5), rand(0.6, 1.2), 0.4, 1.2, 0xffffff, 0xf0f0f4, -0.4, 1.4); }
      }
    }
    // ---- ground zones ----
    for (let i = this.list.length - 1; i >= 0; i--) {
      const z = this.list[i];
      z.t -= dt; z.tick -= dt;
      if (z.t <= 0) { this._end(z); this.list.splice(i, 1); continue; }
      const n = dt * z.r * 7.2;
      if (z.type === 'pull' && z.team !== 1 && (z.pulseT = (z.pulseT || 0) - dt) <= 0) { z.pulseT = 0.55; this.game.fx.ring(z.x, z.z, z.r, 0.4, 0.55, OWN_RING, 1.4, 0.08, false); } // a well: rings keep closing in for as long as it lasts
      if (Math.random() < n) {
        const a = rand(6.283), d = Math.sqrt(Math.random()) * z.r, x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d, gy = z.gy || 0;
        const zk = z.S && z.S.kind, hasSpr = !!(fx.sp && fx.sp.ok);
        if (hasSpr && zk === 'honey') {
          const bc = z.S.bit[this.ti], cc = z.S.c[this.ti];
          if (hz && z.style === 'w_plasma') fx.spr('zap', x, gy + 0.25, zz, rand(-0.6, 0.6), rand(0.8, 2), rand(-0.6, 0.6), 0.35, 0.18, 0.05, 0xffffff, bc, 0, 1, { keep: 1, k: 2.2 });
          else {
            fx.spr(Math.random() < 0.4 ? 'bubble' : 'honey_drip', x, gy + 0.16, zz, 0, rand(0.5, 1.4), 0, 0.68, 0.15, 0.24, bc, cc, -0.3, 1.2, { spin: 0, keep: 1, k: hz ? 2 : 1.4 });
            if (!hz && Math.random() < 0.32) fx.spr('hex', x, gy + 0.24, zz, 0, rand(0.4, 1.1), 0, 0.55, 0.17, 0.06, 0xfff6be, cc, -0.2, 1, { keep: 1, k: 1.5 });
            if (Math.random() < 0.08 && fx.crown) fx.crown(x, gy + 0.05, zz, 0.38, 0.32, 0.22, bc, cc, hz ? 1.9 : 1.35);
          }
        } else if (hasSpr && (zk === 'cryo' || (zk === 'cryo_war' && hz))) {
          fx.spr(Math.random() < 0.5 ? 'flake' : Math.random() < 0.5 ? 'diamond' : 'puff', x, gy + 0.22, zz, rand(-0.4, 0.4), rand(0.3, 1.2), rand(-0.4, 0.4), 0.72, 0.18, 0.08, 0xffffff, z.S ? z.S.bit[this.ti] : 0x9ae8ff, -0.2, 1.4, { keep: 1, k: hz ? 2.1 : 1.5 });
        } else if (hasSpr && zk === 'acid') {
          fx.spr(Math.random() < 0.32 ? 'plus' : Math.random() < 0.2 ? 'crown' : 'bubble', x, gy + 0.18, zz, rand(-0.3, 0.3), rand(0.8, 2.0), rand(-0.3, 0.3), 0.58, 0.16, 0.24, 0xffffff, z.S.bit[this.ti], -0.5, 1.2, { spin: 0, keep: 1, k: hz ? 2.2 : 1.5 });
        } else if (z.type === 'burn') {
          if (hz) { fx.fire(x, gy + 0.2, zz, 1, 0.52); if (z.S && Math.random() < 0.45) fx.glow.spawn(x, gy + 0.3, zz, 0, rand(1, 2.2), 0, 0.42, 0.12, 0.02, 0xffffff, z.S.bit[1], 0, 0, 0, 2.1); }
          else if (hasSpr) fx.spr(Math.random() < 0.55 ? 'flame_lick' : 'bubble', x, gy + 0.2, zz, rand(-0.2, 0.2), rand(0.8, 1.9), rand(-0.2, 0.2), 0.62, 0.18, 0.08, z.S ? z.S.bit[0] : 0xffef9e, z.S ? z.S.c[0] : 0xffb41e, -0.3, 1, { spin: 0, k: 1.4 });
          else fx.lit.spawn(x, gy + 0.2, zz, 0, rand(0.6, 1.4), 0, rand(0.5, 0.9), 0.2, 0.05, z.S ? z.S.bit[0] : 0xffd84a, z.S ? z.S.c[0] : 0xffb41e, -0.2, 0.5, 1);
        } else if (z.type === 'slow' || z.type === 'snare') {
          if (hz) fx.glow.spawn(x, gy + 0.2, zz, rand(-0.3, 0.3), rand(0.4, 1.2), rand(-0.3, 0.3), rand(0.5, 1), 0.13, 0.02, 0xffffff, z.type === 'snare' ? 0xe050ff : z.S ? z.S.bit[1] : 0x7ae8ff, 0, 0, 0, 1.7);
          else if (hasSpr) fx.spr('honey_drip', x, gy + 0.14, zz, 0, rand(0.5, 1.2), 0, 0.58, 0.16, 0.07, z.type === 'snare' ? 0xffb84a : z.S ? z.S.bit[0] : 0xb07a3a, z.type === 'snare' ? 0xb86818 : z.S ? z.S.c[0] : 0x7a4c22, 5, 0.4, { bounce: 1, k: 1.3 });
          else fx.lit.spawn(x, gy + 0.1, zz, 0, rand(0.5, 1.1), 0, rand(0.4, 0.8), 0.16, 0.1, z.type === 'snare' ? 0xffb84a : z.S ? z.S.bit[0] : 0xb07a3a, z.type === 'snare' ? 0xb86818 : z.S ? z.S.c[0] : 0x7a4c22, 4, 0.2, 1);
        } else if (z.type === 'pull') {
          const px = z.x + Math.cos(a) * z.r, pz = z.z + Math.sin(a) * z.r;
          if (hasSpr) fx.spr(Math.random() < 0.5 ? 'spiral' : 'swirl', px, gy + rand(0.3, 1.5), pz, (z.x - px) * 2.3 - Math.sin(a) * 4.2, 0, (z.z - pz) * 2.3 + Math.cos(a) * 4.2, 0.46, 0.22, 0.06, 0xffffff, z.color, 0, 0.5, { spin: 9, keep: 1, k: hz ? 2.4 : 1.6 });
          else fx.glow.spawn(px, gy + rand(0.3, 1.6), pz, (z.x - px) * 2.2 - Math.sin(a) * 4, 0, (z.z - pz) * 2.2 + Math.cos(a) * 4, 0.42, 0.16, 0.03, 0xffffff, z.color, 0, 0, 0, 2.2);
        } else if (hasSpr && z.type === 'heal') {
          fx.spr(hz ? 'plus' : (Math.random() < 0.45 ? 'heart' : 'plus'), x, gy + 0.24, zz, 0, rand(1, 2.3), 0, 0.68, 0.19, 0.06, 0xffffff, z.color, -0.2, 0.8, { spin: 0, keep: 1, k: hz ? 2.2 : 1.55 });
        } else fx.glow.spawn(x, gy + 0.2, zz, 0, rand(1, 2.4), 0, rand(0.4, 0.8), 0.13, 0.02, 0xffffff, z.color, 0, 0, 0, 2);
      }
      if (z.tick > 0) continue;
      z.tick = 0.25;
      if (z.team !== 1) for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable || (e.def && e.def.fly && z.type !== 'pull')) continue;
        if (Math.hypot(e.x - z.x, e.z - z.z) > z.r + (e.radius || 1)) continue;
        if (!(e.def && e.def.fly) && Math.abs((e.gy || 0) - z.gy) > 2.2) continue; // on the other level
        if (z.type === 'slow') control(e, 'slow', 0.5);
        else if (z.type === 'burn') g.damage(e, z.dmg * 0.25, { x: e.x, z: e.z, y: 1, kind: 'flame' });
        else if (z.type === 'pull') { const dx = z.x - e.x, dz = z.z - e.z, d = Math.hypot(dx, dz) || 1; if (e.knock && d > 0.8) e.knock((dx / d) * 5.5, (dz / d) * 5.5); control(e, 'slow', 0.4); g.damage(e, z.dmg * 0.25, { x: e.x, z: e.z, y: 1, kind: 'plasma' }); }
      }
      if (pl.alive && pl.y < 0.5 && Math.abs((pl.gy || 0) - z.gy) <= 2.2 && Math.hypot(pl.x - z.x, pl.z - z.z) < z.r) {
        if (z.type === 'cool') pl.heat = Math.max(0, pl.heat - (z.dmg || 14) * 0.25);
        if (z.type === 'heal') pl.hp = Math.min(pl.maxHp, pl.hp + (z.dmg || 12) * 0.25);
        else if (pl.flying && (z.type === 'burn' || z.type === 'slow' || z.type === 'snare' || z.type === 'pull')) { /* a flying frame is above anything lying on the floor */ }
        else if (z.type === 'burn' && z.team === 2) pl.takeDamage(z.dmg * 0.08, { from: 'burn' });
        else if (z.team === 1 && pl.immuneT > 0) { /* cleansed: hazards do nothing */ }
        else if (z.team === 1 && z.type === 'burn') pl.takeDamage(z.dmg * 0.25, { from: 'burn' });
        else if ((z.team === 1 || z.both) && z.type === 'snare') { pl.snareT = Math.max(pl.snareT || 0, 0.45); pl.slowT = Math.max(pl.slowT || 0, 0.5); }
        else if ((z.team === 1 || z.both) && z.type === 'slow') pl.slowT = 0.5;
        else if (z.both && z.type === 'pull') { const dx = z.x - pl.x, dz = z.z - pl.z, d = Math.hypot(dx, dz) || 1; if (d > 0.8 && !(pl.dashT > 0)) { pl.x += (dx / d) * 1.1; pl.z += (dz / d) * 1.1; } pl.slowT = Math.max(pl.slowT || 0, 0.3); }
      }
    }
    // slowed hostiles drip
    for (const e of g.enemyTargets) if (e.alive && e.slowT > 0 && Math.random() < dt * 9) {
      if (hz) fx.glow.spawn(e.x + rand(-0.6, 0.6), rand(0.5, 2.2), e.z + rand(-0.6, 0.6), 0, -0.4, 0, 0.5, 0.1, 0.02, 0xffffff, 0x7ae8ff, 0, 0, 0, 1.6);
      else fx.lit.spawn(e.x + rand(-0.6, 0.6), rand(0.8, 2), e.z + rand(-0.6, 0.6), 0, -0.3, 0, 0.6, 0.12, 0.06, 0xb07a3a, 0x7a4c22, 9, 0, 1);
    }
    // ---- sentries ----
    for (let i = this.sentries.length - 1; i >= 0; i--) {
      const s = this.sentries[i], grp = s.built.group;
      if (s.y > 0) { s.vy -= 40 * dt; s.y = Math.max(0, s.y + s.vy * dt); if (s.y === 0) { fx.dust(s.x, s.z, 8, 0.6, 3); fx.shake(0.12); g.audio.play('land', { vol: 0.4 }); } grp.position.y = s.y; continue; }
      s.t -= dt; s.cd -= dt; s.kick = Math.max(0, s.kick - dt * 8);
      const t = g.nearestEnemy(s.x, s.z, 20);
      if (t) {
        const want = Math.atan2(t.x - s.x, t.z - s.z);
        let d = want - s.ang; d = Math.atan2(Math.sin(d), Math.cos(d));
        s.ang += d * Math.min(1, dt * 10);
        if (s.cd <= 0 && Math.abs(d) < 0.3) {
          s.cd = 1 / s.rate; s.kick = 1;
          const mx = s.x + Math.sin(s.ang) * 1.0, mz = s.z + Math.cos(s.ang) * 1.0;
          g.proj.spawn({ team: 0, kind: 'bullet', x: mx, y: 1.1, z: mz, ang: s.ang + rand(-0.04, 0.04), speed: 44, life: 0.5, dmg: s.dmg, color: s.color, wid: 0.13, len: 0.9 });
          fx.muzzle(mx, 1.1, mz, s.ang, s.color, 0.6);
          g.audio.play('auto', { vol: 0.35, pitch: 1.3 });
        }
      } else s.ang += dt * 0.8;
      s.built.head.rotation.y = s.ang;
      s.built.head.position.z = -s.kick * 0.12 * Math.cos(s.ang); s.built.head.position.x = -s.kick * 0.12 * Math.sin(s.ang);
      if (s.t < 2 && Math.random() < dt * 10) fx.sparks(s.x, 1, s.z, 2, s.color, 5);
      if (s.t <= 0) {
        fx.explosion(s.x, 0.8, s.z, 1.4, { shake: 0.2 });
        grp.visible = false;
        (this._sentryPool || (this._sentryPool = [])).push({ built: s.built, pal: s.pal });
        this.sentries.splice(i, 1);
      }
    }
    // ---- power-up drops ----
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (g.state === 'won' && o.fade === undefined) o.fade = 0.5; // the mission is won: a power-up would mend nothing now, so it bows out instead of being taken (outro.js)
      if (o.fade !== undefined) { o.fade -= dt; o.m.visible = true; o.m.scale.setScalar(Math.max(0.01, o.fade * 2) * PICK_SCALE); o.m.position.y += dt * 1.5; if (o.tag) { this._untag(o.tag); o.tag = null; } if (o.fade <= 0) { this.pick.put(o.m); this.orbs.splice(i, 1); } continue; }
      o.t -= dt; o.ph += dt; o.rt = (o.rt || 0) - dt;
      const c = ORBS[o.type].color, gy = o.gy || 0, pop = o.ph < 0.3 ? 0.3 + (o.ph / 0.3) * 0.85 : o.ph < 0.45 ? 1.15 - ((o.ph - 0.3) / 0.15) * 0.15 : 1; // a little pop as it lands
      if (o.rt <= 0) { o.rt = 0.9; fx.ring(o.x, o.z, 0.3, 1.5, 0.7, c, 1.8, 0.08); }
      o.m.position.y = gy + PICK_Y + Math.sin(o.ph * 3) * 0.16; o.m.rotation.y += dt * 1.8; o.m.scale.setScalar(PICK_SCALE * pop * (1 + Math.max(0, Math.sin(o.ph * 5)) * 0.05)); // bob, turn, and a soft pulse
      o.m.visible = o.t > 3 || Math.sin(o.ph * 20) > 0;
      if (Math.random() < dt * 5) fx.glow.spawn(o.x + rand(-0.6, 0.6), gy + 0.8 + rand(0, 1.2), o.z + rand(-0.6, 0.6), 0, rand(0.5, 1.5), 0, 0.5, 0.1, 0.02, 0xffffff, c, 0, 0, 0, 2); // a sparkle
      const d = Math.hypot(pl.x - o.x, pl.z - o.z), got = pl.alive && d < 1.9;
      if (got) this._take(o);
      if (got || o.t <= 0) { this.pick.put(o.m); this._untag(o.tag); this.orbs.splice(i, 1); }
    }
  }

  dispose() {
    const g = this.game;
    for (const z of this.list) this._end(z);
    for (const s of this.sentries) { g.scene.remove(s.built.group); s.built.group.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); }
    if (this._sentryPool) {
      for (const s of this._sentryPool) { g.scene.remove(s.built.group); s.built.group.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); }
      this._sentryPool.length = 0;
    }
    if (this.sentryMat) { this.sentryMat.dispose(); this.sentryMat = null; }
    for (const o of this.orbs) this._untag(o.tag);
    for (const b of this.bits) this._untag(b.tag);
    for (const p of this.pads) { if (p.m) g.scene.remove(p.m); this._untag(p.tag); }
    if (this.pick) this.pick.dispose();
    for (const m of this.props) { g.scene.remove(m); m.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); }); }
    this.props.length = 0; this.pads.length = 0; this.padTpl = null; this.bits.length = 0;
    if (this.tramSvc) { this.tramSvc.dispose(); this.tramSvc = null; } this.tram = null;
    for (const d of this.dishes) this._dropDish(d);
    if (this.dishStore) { g.scene.remove(this.dishStore); this.dishStore = null; } dishClear();
    if (this.hot) {
      if (this.hot.ring) { this.hot.ring.live = false; if (this.hot.ring.mesh) this.hot.ring.mesh.visible = false; }
      if (this.hot.tag) this._untag(this.hot.tag);
    }
    if (this.hotProp) { g.scene.remove(this.hotProp.grp); this.hotProp.fillGeo.dispose(); this.hotProp.fillMat.dispose(); this.hotProp = null; }
    this.dishes.length = 0; this.pending.length = 0; this.hot = null;
    this.list.length = 0; this.sentries.length = 0; this.orbs.length = 0;
  }
}
