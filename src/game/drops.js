// @ts-check
// Arrivals from above.
// A frame comes down packed inside a drop shell (war: a scorched pod; market: a ribboned crate), lands with a thump and
// unfolds in stages (mech/stow.js): clamps blow, the shell's panels fall away, legs take the weight, arms swing down,
// weapons lock, the head comes up, back units open. Used for the player's own drop at the start of a mission, hostile
// drop-ins, the wingmate, supply drops, and the lift-off after a win. Nothing here moves the camera.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp } from '../core/util.js';
import { control } from './control.js';
import { stowState, stowClear, Unfold, STOW } from '../mech/stow.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ensureIndexed, mergeIndexed } from '../gfx/geo-index.js';
import { ENTRY } from '../data/entries.js';

// One impact language for everything heavy that meets the ground: a shockwave ring, dust, a scorch that stays, the thump
// and the shake, all scaled by mass (about the radius of what landed). Landings, jumps, stomps and drops all come here.
export function impact(g, x, z, mass = 1, o = {}) {
  const fx = g.fx, heavy = o.heavy ?? mass > 1.25;
  fx.land(x, z, mass);
  if (!o.noShake) fx.shake(Math.min(0.7, 0.14 + mass * 0.13 + (heavy ? 0.22 : 0)));
  if (!o.noDust) fx.dust(x, z, Math.round(4 + mass * 3), 0.5, 1.6 + mass * 1.6);
  if (!o.noScorch) { fx.decal(x, z, mass * (heavy ? 1.6 : 1.1)); if (heavy) for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; fx.decal(x + Math.cos(a) * mass * 1.3, z + Math.sin(a) * mass * 1.3, mass * 0.42); } } // cracked paving under a heavy frame
  if (!o.quiet) { g.audio.playAt('land', x, z, { vol: Math.min(1, 0.45 + mass * 0.3), pitch: Math.max(0.6, 1.5 - mass * 0.4) }); if (heavy) g.audio.play('rumble', { vol: 0.6 }); }
  if (o.wreck) { try { g.wreckArea(x, z, mass + 0.8, o.wreck, 'drop'); } catch (e) { report('drops:wreckArea', e); /* nothing to knock over */ } }
}

// A packed frame as one static piece, kept per hostile kind: the next pod of that kind shows what is inside while it falls.
const PACKED = new Map();
function packedSnapshot(type, mech) {
  if (PACKED.has(type) || PACKED.size > 40) return;
  try {
    const root = mech.root; root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), rel = new THREE.Matrix4(), geos = [];
    root.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.material !== mech.mat || !o.geometry || !o.geometry.attributes.position) return;
      for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return;
      const src = o.geometry, g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'color']) { if (!src.attributes[k]) { if (k === 'color') continue; return; } g.setAttribute(k, src.attributes[k].clone()); }
      if (src.index) g.setIndex(src.index.clone());
      else ensureIndexed(g);
      if (!g.attributes.color) { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
      if (g.attributes.color.itemSize !== 3) { g.dispose(); return; }
      rel.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(rel); geos.push(g);
    });
    if (geos.length < 2) { for (const g of geos) g.dispose(); return; }
    const merged = mergeIndexed(geos); for (const g of geos) g.dispose();
    if (merged) PACKED.set(type, { geo: merged, mat: new THREE.MeshLambertMaterial({ vertexColors: true }), sc: root.scale.x || 1 });
  } catch (e) { report('drops:snapshot', e); /* no snapshot: the pod falls empty, as before */ }
}

// A packed frame in outline: hull block, folded legs at the corners, arms raised either side of a sunk head.
let PROXY = null;
function proxy(war) {
  if (!PROXY) {
    const bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), gs = [bx(1.5, 0.9, 1.3, 0, 0.75, 0), bx(0.7, 0.5, 0.7, 0, 1.45, 0.1)];
    for (const s of [1, -1]) { gs.push(bx(0.42, 1.5, 0.5, s * 1.0, 1.35, 0.1), bx(0.34, 0.5, 0.9, s * 1.0, 2.05, 0.35), bx(0.5, 0.36, 0.6, s * 0.62, 0.2, 0.5), bx(0.5, 0.36, 0.6, s * 0.62, 0.2, -0.5)); }
    const geo = mergeGeometries(gs, false); for (const q of gs) q.dispose();
    PROXY = { geo, war: new THREE.MeshLambertMaterial({ color: 0x6a5a52 }), market: new THREE.MeshLambertMaterial({ color: 0xc9a27a }) };
  }
  return { geo: PROXY.geo, mat: war ? PROXY.war : PROXY.market };
}

// Lamps and jacks that work on the frame itself while it unfolds: a locking collar at each shoulder that spins shut,
// and a pair of jacks that push the hull up off the ground. They live in the scene, so the rig and its bake never see them.
const REVEAL = [0.34, 0.56, 0.8, 1, 1]; // a folded boss's height at each step of its reveal
const COLLAR_GEO =new THREE.TorusGeometry(1, 0.2, 5, 10);
// the hoist: four jack rods on a unit square (one piece, so they run out together), and the sleeves they run out of
const JACK_GEO = mergeGeometries([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => new THREE.CylinderGeometry(0.1, 0.1, 1, 6).translate(x * 0.707, 0.5, z * 0.707)), false);
const SLEEVE_GEO = mergeGeometries([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => new THREE.CylinderGeometry(0.16, 0.2, 1, 6).translate(x * 0.707, 0.5, z * 0.707)), false);
const JACK_MAT = new THREE.MeshLambertMaterial({ color: 0xd6dde6, emissive: 0x50565e }), JACK_MAT_COZY = new THREE.MeshLambertMaterial({ color: 0xfff3d6, emissive: 0x4a3c26 });
const SLEEVE_MAT = new THREE.MeshLambertMaterial({ color: 0x2c3036, emissive: 0x0c0d0f }), SLEEVE_MAT_COZY = new THREE.MeshLambertMaterial({ color: 0xc48a52, emissive: 0x2a1a08 });
const WARM_BASIC = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }), WARM_PACKED = new THREE.MeshLambertMaterial({ vertexColors: true }); // stand-ins with the same shader as the lamp and the packed-frame snapshot

export const DROPS = {
  fall: 0.8,          // seconds a hostile pod is in the air (the tail of its marked landing time)
  height: 46,         // where a pod starts
  landDmg: 14,        // to the player, only inside a hostile pod's marked circle
  playerLandDmg: 70,  // to hostiles inside the player's landing circle
  stagger: 0.7,       // hostiles near a landing lose their footing this long
  debris: 9,          // seconds the fallen panels lie about before they sink
  swarmPods: 3,       // one small pod for every this many swarm arrivals
  T: { player: 2.2, frame: 1.2, elite: 1.9, boss: 2.8, ally: 1.0 }, // unfold, landing to ready
  hoist: { player: 0.85, frame: 0.6, elite: 0.6, boss: 0.5, ally: 0.6 }, // how far the pod's jacks lift a frame clear of the floor while its legs come out (frame units)
  worklight: true,    // war layer: a work-light and a lift in the frame's own brightness while it unfolds, so the dark can be followed
  short: 0.45,        // the same, with arrival sequences set to short (or reduced motion)
  prebuild: true,     // build a pod's hostile while the pod is still falling (battle.js), so the landing does not hitch
  gear: true,         // shoulder collars and hull jacks on an unfolding frame
};

const ACCENT = { player: 0x4ad8ff, chorus: 0xff78dc, supply: 0xffd84a };
const RIBBON = { player: 0x4ab8ff, chorus: 0xff6f91, supply: 0x7fd68a };
const CABLE_MAT = new THREE.MeshBasicMaterial({ color: 0xff78dc, toneMapped: false, transparent: true, opacity: 0.9 });
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
const SHADOW_GEO = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const STREAK_GEO = new THREE.CylinderGeometry(0.5, 0.12, 1, 6, 1, true).translate(0, 0.5, 0);
const STREAK_MAT = [new THREE.MeshBasicMaterial({ color: 0xffd6a8, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }),
  new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })];
const LAMP_GEO = new THREE.TorusGeometry(1, 0.045, 5, 20).rotateX(Math.PI / 2);
const PAD_GEO = mergeGeometries([new THREE.CylinderGeometry(1, 1.08, 0.12, 16).translate(0, 0.06, 0), new THREE.TorusGeometry(1.02, 0.07, 5, 16).rotateX(Math.PI / 2).translate(0, 0.1, 0)], false); // the cradle a parked frame sits on
const bounce = (u) => { const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) { u -= 1.5 / d; return n * u * u + 0.75; } if (u < 2.5 / d) { u -= 2.25 / d; return n * u * u + 0.9375; } u -= 2.625 / d; return n * u * u + 0.984375; };

// A builder that lays parts out in one panel's own frame: hinge at (hx, hy, hz), turned so local z points outward.
function panelFrame(b, hx, hy, hz, phi) {
  const s = Math.sin(phi), c = Math.cos(phi), T = (x, y, z) => [hx + x * c + z * s, hy + y, hz - x * s + z * c];
  return {
    box: (col, w, h, d, x, y, z) => { const p = T(x, y, z); b.box(col, w, h, d, p[0], p[1], p[2], 0, phi, 0); },
    cbox: (col, w, h, d, x, y, z, bv = 0.04) => { const p = T(x, y, z); b.cbox(col, w, h, d, p[0], p[1], p[2], bv, 0, phi, 0); },
    gbox: (col, k, w, h, d, x, y, z) => { const p = T(x, y, z); b.gbox(col, k, w, h, d, p[0], p[1], p[2], 0, phi, 0); },
  };
}
// Big shapes and one accent: a few bold features, nothing fine.
function panelParts(P, w, h, war, tone) {
  if (war) {
    P.box(0x2c3036, 0.16, h, 0.16, -w / 2, h / 2, 0); P.box(0x2c3036, 0.16, h, 0.16, w / 2, h / 2, 0);     // struts: the frame shows between them
    P.cbox(0x474d55, w * 0.94, h * 0.5, 0.1, 0, h * 0.27, 0);                                               // scorched lower plate
    P.box(0x1b1d21, w * 0.94, 0.12, 0.13, 0, h * 0.04, 0);                                                  // burnt skirt
    P.gbox(ACCENT[tone], 1.7, w * 0.56, 0.09, 0.13, 0, h * 0.55, 0);                                        // whose pod this is
    P.box(0x1b1d21, 0.34, 0.16, 0.26, 0, h - 0.06, -0.1);                                                   // clamp
    P.box(0x8d949c, 0.09, h * 0.62, 0.09, -w * 0.3, h * 0.36, 0.1); P.box(0xc9ced4, 0.055, h * 0.34, 0.055, -w * 0.3, h * 0.78, 0.1); // hydraulic ram: barrel and bright rod
    P.box(0x8d949c, 0.09, h * 0.62, 0.09, w * 0.3, h * 0.36, 0.1); P.box(0xc9ced4, 0.055, h * 0.34, 0.055, w * 0.3, h * 0.78, 0.1);
    P.box(0xf2bc30, 0.2, 0.1, 0.2, -w / 2, h * 0.92, 0); P.box(0xf2bc30, 0.2, 0.1, 0.2, w / 2, h * 0.92, 0); // locking pins, hazard yellow
  } else {
    P.box(0xb8792f, 0.2, 0.12, 0.2, -w / 2, h * 0.94, 0); P.box(0xb8792f, 0.2, 0.12, 0.2, w / 2, h * 0.94, 0); // brass latches
    P.box(0xc48a52, 0.13, h, 0.13, -w / 2, h / 2, 0); P.box(0xc48a52, 0.13, h, 0.13, w / 2, h / 2, 0);     // crate posts
    for (let i = 0; i < 3; i++) P.cbox(0xecc793, w * 0.98, h * 0.2, 0.08, 0, h * (0.13 + 0.31 * i), 0, 0.03); // slats, with the frame showing between
    P.box(RIBBON[tone], 0.24, h, 0.1, 0, h / 2, 0.03);                                                      // ribbon
  }
}
function baseParts(b, R, war, carrier) {
  if (war) { b.cyl(0x24262b, R * 1.1, R * 0.7, 0.3, 12, 0, 0.15, 0); b.torus(0xf2bc30, R * 1.02, 0.07, 0, 0.3, 0); }
  else { b.cyl(0xd9a066, R * 1.12, R * 1.12, 0.16, 8, 0, 0.08, 0); b.cyl(0xfff6e8, R * 0.9, R * 0.9, 0.05, 8, 0, 0.18, 0); }
  if (carrier) for (let i = 0; i < 3; i++) { // a carrier: three outrigger legs with landing pads and a retro bell on each
    const a = i * 2.094 + 0.52, cx = Math.cos(a), cz = Math.sin(a);
    b.box(war ? 0x2c3036 : 0xc48a52, 0.3, 0.22, R * 0.9, cx * R * 1.45, 0.34, cz * R * 1.45, 0, Math.atan2(cx, cz), 0);
    b.cyl(war ? 0x1b1d21 : 0xfff6e8, R * 0.34, R * 0.4, 0.2, 8, cx * R * 1.95, 0.1, cz * R * 1.95);
    b.cyl(war ? 0x474d55 : 0xd9a066, R * 0.16, R * 0.26, 0.5, 8, cx * R * 1.5, 0.6, cz * R * 1.5);
  }
}
function capParts(b, R, y, war, tone) {
  if (war) {
    b.torus(0x2c3036, R * 0.9, 0.1, 0, y, 0); b.cbox(0x3a3f45, R * 0.8, 0.26, R * 0.8, 0, y + 0.1, 0, 0.05);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.cyl(0x1b1d21, 0.15, 0.26, 0.4, 8, sx * R * 0.55, y - 0.08, sz * R * 0.55);
    b.gball(ACCENT[tone], 2, 0.16, 1, 0, y + 0.34, 0);
  } else {
    b.cyl(0xfff6e8, R * 1.16, R * 1.16, 0.16, 8, 0, y, 0);
    b.box(RIBBON[tone], R * 2.36, 0.18, 0.26, 0, y + 0.01, 0); b.box(RIBBON[tone], 0.26, 0.18, R * 2.36, 0, y + 0.01, 0);
    b.ball(RIBBON[tone], 0.3, 1, 0.27, y + 0.3, 0, 1.2, 0.7, 0.8); b.ball(RIBBON[tone], 0.3, 1, -0.27, y + 0.3, 0, 1.2, 0.7, 0.8); b.ball(RIBBON[tone], 0.16, 1, 0, y + 0.26, 0);
  }
}

// Once the panels are down they never move again: the same parts laid flat, so the debris is one piece.
function flatFrame(b, hx, hy, hz, phi) {
  const s = Math.sin(phi), c = Math.cos(phi), T = (x, y, z) => [hx + x * c + y * s, hy - z, hz - x * s + y * c];
  return {
    box: (col, w, h, d, x, y, z) => { const p = T(x, y, z); b.box(col, w, d, h, p[0], p[1], p[2], 0, phi, 0); },
    cbox: (col, w, h, d, x, y, z, bv = 0.04) => { const p = T(x, y, z); b.cbox(col, w, d, h, p[0], p[1], p[2], bv, 0, phi, 0); },
    gbox: (col, k, w, h, d, x, y, z) => { const p = T(x, y, z); b.gbox(col, k, w, d, h, p[0], p[1], p[2], 0, phi, 0); },
  };
}
// Shell pieces are built once per size and shared: a wave of pods costs one build.
const CACHE = new Map();
// (the kept piece carries no userData: a part build tags its group with its own meshes, and Object3D.clone copies userData by
// writing it out as JSON, which wrote out the whole geometry on every clone: 3 ms a piece, eight pieces a pod)
function piece(key, make) { let o = CACHE.get(key); if (!o) { const b = new Builder(); make(b); o = b.build(); noShadow(o); o.traverse((n) => { n.userData = {}; }); CACHE.set(key, o); } return o.clone(); }
function clearCache() { for (const o of CACHE.values()) o.traverse((m) => { if (m.isMesh && m.geometry) m.geometry.dispose(); }); CACHE.clear(); for (const P of PACKED.values()) { P.geo.dispose(); P.mat.dispose(); } PACKED.clear(); }

// The shell: one merged piece while closed; a base, hinged panels and a cap while it opens; one flat piece once it is down.
class Shell {
  constructor(scene, R, h, war, tone, n = 4) {
    R = Math.round(R * 5) / 5; h = Math.round(h * 4) / 4; // a few sizes, so pieces are shared
    this.scene = scene; this.R = R; this.h = h; this.war = war; this.tone = tone; this.n = n; this.state = 'closed'; this.t = 0;
    this.key = [R, h, war ? 1 : 0, tone, n].join('|');
    this.g = new THREE.Group(); scene.add(this.g);
    this.w = 2 * R * Math.tan(Math.PI / n);
    this.by = 0; this.bt = -1; this.T = 0.34; // the landing bounce
    // status lamps: one lit ring round the base, red while packed, amber as it opens, the owner's colour when ready
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false });
    this.lamps = new THREE.Mesh(LAMP_GEO, this.lampMat); this.lamps.scale.set(R * 1.14, 1, R * 1.14); this.lamps.position.y = 0.42; this.lamps.castShadow = false; this.g.add(this.lamps);
    this.closed = piece('c' + this.key, (b) => { baseParts(b, R, war, n >= 6); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; panelParts(panelFrame(b, Math.cos(a) * R, 0.3, Math.sin(a) * R, Math.PI / 2 - a), this.w, h, war, tone); } capParts(b, R, h + 0.36, war, tone); });
    this.g.add(this.closed);
    this.parts = null; this.cap = null; this.flat = null;
  }
  setPos(x, y, z) { this.g.position.set(x, y + this.by, z); }
  lamp(hex) { this.lampMat.color.setHex(hex); }
  thump() { this.bt = 0; } // hit the ground: settle on the suspension with one bounce
  // what is packed inside, shown while the pod is closed
  carry(type) {
    if (this.inside) return;
    const P = PACKED.get(type);
    if (P) { this.inside = new THREE.Mesh(P.geo, P.mat); this.inside.scale.setScalar(P.sc); }
    else { const X = proxy(this.war); this.inside = new THREE.Mesh(X.geo, X.mat); this.inside.scale.set(this.R * 0.62, this.h * 0.36, this.R * 0.62); } // the first of its kind: a packed frame in outline until the real one has been seen
    this.inside.position.y = 0.3; this.inside.castShadow = false; this.g.add(this.inside);
  }
  uncarry() { if (this.inside) { this.g.remove(this.inside); this.inside = null; } }
  // swap the single closed piece for the parts that move
  _split() {
    if (this.parts) return;
    if (this.closed) { this.g.remove(this.closed); this.closed = null; }
    const { R, h, war, tone, n } = this;
    this.base = piece('b' + this.key, (b) => baseParts(b, R, war, n >= 6)); this.g.add(this.base);
    this.parts = [];
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2, pg = new THREE.Group();
      pg.add(piece('p' + this.key, (b) => panelParts(panelFrame(b, 0, 0, 0, 0), this.w, h, war, tone)));
      pg.position.set(Math.cos(a) * R, 0.3, Math.sin(a) * R); pg.rotation.order = 'YXZ'; pg.rotation.y = Math.PI / 2 - a;
      this.g.add(pg); this.parts.push({ g: pg, d: i * 0.045, hit: false, a });
    }
    this.cap = piece('k' + this.key, (b) => capParts(b, R, 0, war, tone)); this.cap.position.y = h + 0.36; this.g.add(this.cap);
    this.capV = null;
  }
  _flatten() { // panels down for good: one piece
    if (this.flat || !this.parts) return;
    const { R, h, war, tone, n } = this;
    for (const p of this.parts) this.g.remove(p.g); this.g.remove(this.base); this.parts = []; this.base = null;
    this.flat = piece('f' + this.key, (b) => { baseParts(b, R, war, n >= 6); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; panelParts(flatFrame(b, Math.cos(a) * R, 0.3, Math.sin(a) * R, Math.PI / 2 - a), this.w, h, war, tone); } });
    this.g.add(this.flat);
  }
  // (dx, dz: which way the cap is thrown; the unfold throws it away from the camera, so it does not fall back across the frame)
  popCap(dx, dz) { this._split(); if (this.cap && !this.capV) { const a = Math.random() * 6.28, aim = dx !== undefined; this.capV = [aim ? dx * 7.5 : Math.cos(a) * 3.2, 11 + this.R * 1.5, aim ? dz * 7.5 : Math.sin(a) * 3.2, (Math.random() - 0.5) * 9]; } }
  openUp(T = 0.34) { this._split(); if (this.state !== 'open' && this.state !== 'opening') { this.state = 'opening'; this.t = 0; this.T = T; } }
  closeUp(T = 0.5) { this._split(); this.state = 'closing'; this.t = 0; this.T = T; }
  // onSlap gets a panel's ground point the moment it lands, for dust
  update(dt, onSlap) {
    this.t += dt;
    if (this.bt >= 0) { this.bt += dt; const u = this.bt / 0.42; if (u >= 1) { this.bt = -1; this.by = 0; this.g.scale.y = 1; } else { const d = 1 - u; this.by = Math.abs(Math.sin(u * Math.PI * 2)) * d * d * 0.3 * Math.min(2, this.R); this.g.scale.y = 1 - Math.cos(u * Math.PI * 2) * 0.09 * d; } }
    if (this.cap && this.capV) { const v = this.capV, c = this.cap; v[1] -= 30 * dt; c.position.x += v[0] * dt; c.position.y += v[1] * dt; c.position.z += v[2] * dt; c.rotation.x += v[3] * dt; c.rotation.z += v[3] * 0.6 * dt; if (c.position.y < -1.5) { this.g.remove(c); this.cap = null; } }
    if (this.state === 'opening') {
      let all = true;
      if (this.parts) for (const p of this.parts) { const u = Math.min(1, Math.max(0, (this.t - p.d) / this.T)); p.g.rotation.x = (Math.PI / 2 + 0.06) * bounce(u); if (u > 0.36 && !p.hit) { p.hit = true; if (onSlap) onSlap(Math.cos(p.a) * (this.R + this.h * 0.6), Math.sin(p.a) * (this.R + this.h * 0.6)); } if (u < 1) all = false; }
      if (all) { this.state = 'open'; this.t = 0; this._flatten(); }
    } else if (this.state === 'closing') {
      const u = Math.min(1, this.t / this.T), e = u * u * (3 - 2 * u);
      if (this.parts) for (const p of this.parts) p.g.rotation.x = (Math.PI / 2 + 0.06) * (1 - e);
      if (u >= 1) { this.state = 'shut'; this.t = 0; }
    } else if (this.state === 'sink') {
      this.g.position.y -= dt * 0.5; if (this.t > 1.6) this.dispose();
    }
  }
  sink() { if (this.state !== 'gone' && this.state !== 'sink') { this.state = 'sink'; this.t = 0; } }
  dispose() { if (this.state === 'gone') return; this.state = 'gone'; this.scene.remove(this.g); this.lampMat.dispose(); } // (pieces are shared: the cache owns the geometry)
}
function noShadow(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); }

export class Drops {
  constructor(game) {
    this.g = game; /** @type {any[]} */ this.items = []; /** @type {Shell[]} */ this.shells = []; this.swarmN = 0; this.cfg = DROPS;
    const st = game.app && game.app.save && game.app.save.settings;
    this.short = !!(st && st.arrive === 0) || !!(game.px && game.px.reduce && game.px.reduce.motion);
    this.war = !!Theme.idx;
    this.warmN = 0; /** @type {THREE.Group | null} */ this.warm = null;
    // Draw one speck in each material a pod uses while the level is still coming up, so its shader is compiled then
    // and not on the frame the first pod appears (that compile was a hitch of several hundred milliseconds).
    try {
      const X = proxy(this.war); this.warm = new THREE.Group();
      for (const [geo, mat] of /** @type {const} */ ([[X.geo, X.mat], [JACK_GEO, JACK_MAT], [COLLAR_GEO, WARM_BASIC], [X.geo, WARM_PACKED], [SHADOW_GEO, SHADOW_MAT], [STREAK_GEO, STREAK_MAT[0]], [STREAK_GEO, STREAK_MAT[1] || STREAK_MAT[0]], [CABLE_GEO, CABLE_MAT], [SEAT_GEO, WARM_BASIC]])) { const m = new THREE.Mesh(geo, mat); m.scale.setScalar(0.002); m.frustumCulled = false; m.castShadow = false; this.warm.add(m); }
      const pl = game.player; if (pl) this.warm.position.set(pl.x || 0, 0.05, pl.z || 0);
      game.scene.add(this.warm);
    } catch (e) { this.warm = null; }
  }
  T(rank) { return this.short ? DROPS.short : DROPS.T[rank] || DROPS.T.frame; }
  busy(who) { return this.items.some((it) => it.who === who && !it.done); }
  gy(x, z) { const w = this.g.world; return (w && w.heightAt ? w.heightAt(x, z) || 0 : 0); }

  // ---- made ahead, behind the loading screen (framepool.js asks for each kind of hostile the mission can bring on) ----
  // A pod's pieces are built once per size and shared, but the first pod of a size used to build them as it fell, split and
  // lay flat (14 to 28 ms each time), and the first of a kind built its packed stand-in as its clamps blew. prime() builds a
  // size's pieces in all three states now; primePacked() takes the packed stand-in from a frame of that kind. One speck of
  // each goes under the warm-up node, so its geometry is uploaded with everything else.
  _inSize(radius = 1, rank = 'frame', small = false) { return { R: small ? Math.max(0.7, radius * 1.3) : Math.max(1.25, radius * 1.45), h: small ? Math.max(1.1, radius * 2) : Math.max(2.3, radius * 2.5 + 1.1) * (rank === 'boss' ? 1.25 : rank === 'elite' ? 1.12 : 1) }; }
  prime(R, h, tone = 'chorus', n = 4) {
    try {
      const s = new Shell(this.g.scene, R, h, this.war, tone, n), key = 'c' + s.key; if (this._primed && this._primed.has(key)) { s.dispose(); return; }
      (this._primed || (this._primed = new Set())).add(key);
      s._split(); s._flatten(); s.dispose();
      if (this.warm) for (const pre of ['c', 'b', 'p', 'k', 'f']) { const o = CACHE.get(pre + s.key); if (o) { const c = o.clone(); c.scale.setScalar(0.002); this.warm.add(c); } }
    } catch (e) { report('drops:prime', e); }
  }
  primeIn(radius, rank, small) { const { R, h } = this._inSize(radius, rank, small); this.prime(R, h, 'chorus', rank === 'boss' ? 6 : 4); }
  primeBerth(mech, radius) { const { R, h } = this._sizeOf(mech, radius); this.prime(R, h, 'chorus', 6); }
  primeAlly(mech, radius) { const { R, h } = this._sizeOf(mech, radius); this.prime(R, h, 'player', 4); }
  // (mech: a frame of this kind standing unpacked; it is packed, read, and unpacked again. The caller puts its pose back.)
  primePacked(type, mech, rest) {
    if (PACKED.has(type) || !mech || !mech.root) return;
    try {
      stowState(mech, 1); mech.update(1 / 60, rest); mech.update(1 / 60, rest);
      packedSnapshot(type, mech);
      stowClear(mech);
      const P = PACKED.get(type); if (P && this.warm) { const m = new THREE.Mesh(P.geo, P.mat); m.scale.setScalar(0.002); m.frustumCulled = false; m.castShadow = false; this.warm.add(m); }
    } catch (e) { report('drops:primePacked', e); }
  }

  // ---- shared pieces --------------------------------------------------------------------------------
  _shell(R, h, tone, n) { const s = new Shell(this.g.scene, R, h, this.war, tone, n); this.shells.push(s); return s; }
  _sizeOf(mech, radius) { const sc = mech.scale || 1; return { R: Math.max(1.25, (radius || 1) * 1.45 * Math.max(1, sc * 0.9)), h: Math.max(2.2, (mech.height || 2.6) * sc * 0.92 + 0.5) }; }
  // the player's pod stays out of sight until the opening fly-over has finished: it used to hang in the air through the whole pan
  playerVisible(v) { for (const it of this.items) if (it.kind === 'player') { it.hidden = !v; if (it.shell && it.shell.g) it.shell.g.visible = v; if (!v) this._untrail(it); } }
  _trail(it, x, y, z, speed) { // entry streak, heat shimmer and the growing shadow
    if (it.hidden) return;
    const fx = this.g.fx;
    if (!it.streak) { it.streak = new THREE.Mesh(STREAK_GEO, STREAK_MAT[this.war ? 1 : 0]); it.streak.frustumCulled = false; this.g.scene.add(it.streak); it.shadow = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT); it.shadow.layers.set(1); this.g.scene.add(it.shadow); }
    const R = it.shell.R, k = Math.min(1, speed / 60);
    it.streak.position.set(x, y + it.shell.h, z); it.streak.scale.set(R * 1.5, 3 + k * 22, R * 1.5); it.streak.visible = y > 0.6;
    const near = 1 - Math.min(1, y / DROPS.height); it.shadow.position.set(x, it.gy + 0.06, z); it.shadow.scale.setScalar(R * (0.5 + near * 0.9)); it.shadow.visible = y > 0.2;
    it.puff = (it.puff || 0) - 1;
    if (it.puff <= 0 && y > 1) { it.puff = 3; if (this.war) { fx.sparks(x, y + it.shell.h * 0.5, z, 1, 0xffb060, 3); fx.smoke(x, y + it.shell.h, z, 1, 0.5); fx._haze(x, y + 1, z, 0.35, R * 1.6, 0.25); } else fx._confetti(x, y + it.shell.h, z, 1, 2); }
    // retro burn over the last stretch: it blows the ground clear
    if (y < 11 && y > 0.4) { if (!it.burn) { it.burn = true; this.g.audio.play('vent', { vol: 0.5, pitch: 0.7 }); fx.decal(x, z, R * 0.9); } if (it.puff === 3) { fx.dust(x, z, 3, 0.5, R * 2.4); if (this.war) { fx.sparks(x, y, z, 2, 0xff9a3a, 7); fx._L(x, y, z, 0xff8a3a, 1.1, 6, 0.12); } } }
  }
  _untrail(it) { if (it.streak) { this.g.scene.remove(it.streak); it.streak = null; } if (it.shadow) { this.g.scene.remove(it.shadow); it.shadow = null; } }
  _impact(x, z, R, heavy) { // shockwave, dust, a scorch that stays, small props knocked, and the thump
    impact(this.g, x, z, R, { heavy, wreck: heavy ? 60 : 24, noDust: true });
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3; this.g.fx.dust(x + Math.cos(a) * R * 1.7, z + Math.sin(a) * R * 1.7, 1, 0.5, 0.9); } // the dust goes up round the pod, not inside it where the frame is about to unfold
  }
  // ---- walking in: out of a tunnel mouth, off the tram, through a door. A short staged entrance instead of appearing. ----
  emerge(e, rec) {
    const g = this.g, fx = g.fx, m = e.mech, via = rec.via, ex = rec.ex ?? e.x, ez = rec.ez ?? e.z;
    let dx = e.x - ex, dz = e.z - ez; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    if (via === 'tunnel') { fx.dust(ex, ez, 8, 0.6, 2.6); fx.dust(e.x, e.z, 5, 0.5, 2); g.audio.play('rumble', { vol: 0.4, pitch: 1.2 }); }
    else if (via === 'tram') { fx.smoke(ex, 1.2, ez, 3, 0.6, this.war ? undefined : 0xffffff); g.audio.play('vent', { vol: 0.5, pitch: 1.3 }); g.audio.play(this.war ? 'click' : 'chime', { vol: 0.5, pitch: 0.8 }); }
    else { fx.dust(ex, ez, 6, 0.5, 2.2); if (this.war) fx.sparks(ex, 1.6, ez, 8, 0xffd27a, 7); else fx._confetti(ex, 1.8, ez, 6, 4); g.audio.play('break', { vol: 0.55, pitch: 0.8 }); fx.shake(0.1); }
    if (!m || (e.def && e.def.fly)) return;
    // tunnel: hauls itself up out of the mouth, low and folded. tram: steps down, head ducked. door: shoulders through, arms tucked.
    const S = stowState(m, 0); S.dorm = false;
    if (via === 'tunnel') { S.legs = 1; S.arms[0] = S.arms[1] = 0.55; S.head = 0.8; S.weap[0] = S.weap[1] = 1; }
    else if (via === 'tram') { S.legs = 0.45; S.head = 0.6; S.arms[0] = S.arms[1] = 0.25; S.weap[0] = S.weap[1] = 1; }
    else { S.legs = 0.3; S.head = 0.5; S.arms[0] = S.arms[1] = 0.6; S.weap[0] = S.weap[1] = 1; S.back = 1; }
    m.stwRelax = 1;
    const push = via === 'door' ? 11 : via === 'tram' ? 6 : 3; e.kx = (e.kx || 0) + dx * push; e.kz = (e.kz || 0) + dz * push; // it comes out moving
    control(e, 'hold', via === 'tunnel' ? 0.5 : 0.3);
  }
  // ---- the player's frame is lost: the pilot's seat fires clear before the result (the retry comes down in a fresh pod) ----
  eject() {
    const g = this.g, pl = g.player, fx = g.fx, x = pl.x, z = pl.z, y = this.gy(x, z);
    const seat = new THREE.Mesh(SEAT_GEO, new THREE.MeshBasicMaterial({ color: this.war ? 0xffe2a8 : 0xfff6e8, toneMapped: false })); seat.position.set(x, y + 2.2, z); seat.castShadow = false; this.g.scene.add(seat);
    const it = { kind: 'eject', tone: 'player', seat, x, z, gy: y, t: 0, v: 30, shell: { R: 0.5, h: 0.6 } };
    this.items.push(it);
    g.audio.play('break', { vol: 0.7, pitch: 1.4 }); g.audio.play('vent', { vol: 0.6, pitch: 1.6 }); fx.shake(0.2);
    if (this.war) { fx.sparks(x, y + 2.4, z, 12, 0xffd27a, 9); fx._L(x, y + 2.4, z, 0xffb060, 1.4, 7, 0.3); } else fx._confetti(x, y + 2.6, z, 14, 7);
    for (let i = 0; i < 4; i++) fx.smoke(x, y + 2, z, 1, 0.6, this.war ? undefined : 0xffffff);
  }
  // ---- things placed at setup that should still make an entrance ----
  // A mini-boss waits packed in a carrier at its post; when it wakes the carrier opens and it unfolds (name card on the lock).
  berth(e, rank = 'boss') {
    if (!e || !e.mech) return null;
    const { R, h } = this._sizeOf(e.mech, e.radius), shell = this._shell(R, h, 'chorus', 6);
    shell.setPos(e.x, this.gy(e.x, e.z), e.z); stowState(e.mech, 1);
    if (e.mech.chorusWires) { try { e.mech.chorusWires.dim(1); } catch (err) { report('drops:wiresDimBerth', err); /* no wires */ } }
    const it = { kind: 'berth', who: e, mech: e.mech, shell, tone: 'chorus', rank, x: e.x, z: e.z, gy: this.gy(e.x, e.z), landed: true, R, h };
    e.berthed = true; // (entries.js: waiting packed in a carrier is its entry method)
    this.items.push(it); return it;
  }
  // A sleeping garrison's frame is parked: packed down on a cradle with a lamp ring (red asleep, amber while it is held back
  // powering up), where it can be seen before the fight. unpark() is its power-up: the same staged unfold a pod's frame does,
  // held and exposed while it runs (entries.js calls both; the cradle and lamp are made here, at set-up, so they are warmed).
  park(e) {
    if (!e || !e.mech || this.items.some((q) => q.parked && q.who === e)) return null;
    const S = stowState(e.mech, 1); S.dorm = true; e.mech.stwRelax = 0; // (dorm: the director's own low-power pose leaves a packed frame alone)
    const R = Math.max(1, (e.radius || 1) * ENTRY.dormant.pad), gy = this.gy(e.x, e.z);
    const pad = new THREE.Mesh(PAD_GEO, this.war ? SLEEVE_MAT : SLEEVE_MAT_COZY); pad.scale.set(R, 1, R); pad.position.set(e.x, gy + 0.02, e.z); pad.castShadow = false; pad.receiveShadow = true;
    const lamp = new THREE.Mesh(LAMP_GEO, new THREE.MeshBasicMaterial({ color: ENTRY.dormant.lamp[0], toneMapped: false })); lamp.scale.set(R * 1.02, 1, R * 1.02); lamp.position.set(e.x, gy + 0.16, e.z); lamp.castShadow = false;
    this.g.scene.add(pad); this.g.scene.add(lamp);
    const it = { kind: 'berth', parked: true, who: e, mech: e.mech, shell: null, tone: 'chorus', rank: 'frame', x: e.x, z: e.z, gy, landed: true, R, h: 2.4, pad, lampM: lamp };
    this.items.push(it); return it;
  }
  parkLamp(e, hex) { const it = this.items.find((q) => q.parked && q.who === e); if (it && it.lampM) it.lampM.material.color.setHex(hex); }
  unpark(e, T = 1.1) {
    const it = this.items.find((q) => q.parked && q.who === e && !q.unfold); if (!it) return false;
    if (this.short) T = Math.min(T, DROPS.short + 0.2);
    it.x = e.x; it.z = e.z; it.gy = this.gy(e.x, e.z);
    if (e.mech.stw) e.mech.stw.dorm = false; e.mech.stwRelax = 0;
    control(e, 'hold', T + 0.1); e.unfoldMul = STOW.vulnerable; // powering up: it cannot act yet, and hits glance off (arrival.js)
    if (it.lampM) it.lampM.material.color.setHex(ENTRY.dormant.lamp[1]);
    it.unfold = this._unfold(it, T, 'frame', (n) => { this._stage(it, n); if (n === 'ready' && it.lampM) it.lampM.material.color.setHex(ACCENT.chorus); });
    return true;
  }
  _unpad(it, keep) { if (it.pad && !keep) { this.g.scene.remove(it.pad); it.pad = null; } if (it.lampM) { this.g.scene.remove(it.lampM); it.lampM.material.dispose(); it.lampM = null; } } // (keep: the empty cradle stays where it stood)
  unberth(e) {
    const it = this.items.find((q) => q.kind === 'berth' && q.who === e && !q.unfold); if (!it) return false;
    const T = this.T(it.rank === 'boss' ? 'boss' : 'elite');
    it.x = e.x; it.z = e.z; it.shell.setPos(it.x, it.gy, it.z);
    control(e, 'hold', T + 0.1); e.unfoldMul = STOW.vulnerable; e.dropping = true;
    if (this.war) this._cables(it);
    it.unfold = this._unfold(it, T, it.rank === 'boss' ? 'boss' : 'elite', (n) => { this._stage(it, n); if (n === 'lock') e.dropping = false; });
    return true;
  }
  // A boss that is a structure or a creature of its own (the Giraffe, the Chorus) powers up in stages when its card comes up.
  reveal(boss, T = 2.4) {
    if (!boss || this.items.some((q) => q.kind === 'reveal' && q.who === boss)) return;
    // (a boss with an entrance of its own starts a moment late: the view is still on its way across to it when the card comes up)
    this.items.push({ kind: 'reveal', who: boss, t: boss.unpack ? (this.short ? -0.25 : -0.45) : 0, T: this.short ? 0.8 : T, n: 0, x: boss.x, z: boss.z, R: Math.max(2.5, boss.radius || 3) });
  }
  _lamp(it, hex) { if (it.shell && it.shell.lamp) it.shell.lamp(hex); it.gearHex = hex; }
  _gearOn(it) {
    if (it.gear || DROPS.gear === false || !it.mech || !it.mech.arms || !it.mech.torso) return;
    if (!this.gears) this.gears = [];
    // (the collars, pistons, rams, slide beds and shutters ride on the frame itself: mech/stow.js. What stands on the ground is here.)
    const sc = this.g.scene, G = { it, t: 0, off: 0, len: 0, lt: 0 };
    G.jacks = new THREE.Mesh(JACK_GEO, this.war ? JACK_MAT : JACK_MAT_COZY); G.sleeves = new THREE.Mesh(SLEEVE_GEO, this.war ? SLEEVE_MAT : SLEEVE_MAT_COZY);
    for (const j of [G.jacks, G.sleeves]) { j.castShadow = false; j.visible = false; sc.add(j); }
    it.gear = G; this.gears.push(G);
  }
  _gearOff(G, i) { const sc = this.g.scene; sc.remove(G.jacks); sc.remove(G.sleeves); G.it.gear = null; if (this.gears) this.gears.splice(i, 1); }
  _gearTick(dt) {
    if (!this.gears) return;
    for (let i = this.gears.length - 1; i >= 0; i--) {
      const G = this.gears[i], it = G.it, m = it.mech, S = m && m.stw, live = !!(it.unfold && !it.unfold.done && S && (!it.who || it.who.alive !== false));
      G.t += dt; if (!live) G.off += dt;
      if (G.off > 0.5 || !m || !m.root || !m.root.parent) { this._gearOff(G, i); continue; }
      const sc = m.scale || 1, yaw = m.root.rotation.y, gy = it.gy || 0, R = (it.shell ? it.shell.R : 1.2) * 0.72;
      // jacks: four rods run up out of their sleeves, lifting the hull to its full height and on clear of the floor, and hold it
      // there while the legs come out under it; they let go at the drop and are gone before the feet hit
      m.torso.getWorldPosition(_v); const top = Math.max(0.1, _v.y - gy - 0.12 * sc), want = !!(live && S.up > 0);
      G.len = want ? top : Math.max(0, G.len - dt * 14 * sc);
      const on = G.len > 0.08;
      G.jacks.visible = on; G.sleeves.visible = on;
      if (on) { G.jacks.position.set(m.root.position.x, gy + 0.2, m.root.position.z); G.jacks.rotation.y = yaw; G.jacks.scale.set(R, G.len - 0.2, R); G.sleeves.position.copy(G.jacks.position); G.sleeves.rotation.y = yaw; G.sleeves.scale.set(R, Math.min(0.5 * sc, G.len * 0.6), R); }
      // war layer: a work-light over the frame and a lift in its own brightness, so each move can be followed in the dark
      if (live && this.war && DROPS.worklight) {
        m.flash = Math.max(m.flash || 0, it.kind === 'player' ? 0.26 : 0.12); // (hostile paint is paler: it needs less)
        G.lt -= dt; if (G.lt <= 0) { G.lt = 0.2; this.g.fx._L(m.root.position.x, gy + 2.6 * sc, m.root.position.z, 0xffe9c8, 1.1, 5 + R * 2, 0.34); }
      }
    }
  }
  // start a frame unfolding: how far the jacks lift it, and whose colour its lamps end on
  _unfold(it, T, rank, on) {
    const u = new Unfold(it.mech, T, on || ((n) => this._stage(it, n))), S = it.mech.stw;
    if (S) { S.hoist = (it.mech.legs && it.mech.legs.kind === 'hover' ? 0.5 : 1) * (DROPS.hoist[rank] || DROPS.hoist.frame); S.accent = ACCENT[it.tone] || 0x4ad8ff; }
    return u;
  }
  _stage(it, name) { // one sound and one effect for each stage of the unfold
    const g = this.g, fx = g.fx, a = g.audio, m = it.mech, x = it.x, z = it.z, y = it.gy, R = it.shell ? it.shell.R : 1.4, war = this.war;
    const steam = (n, hgt) => { if (war) { fx.sparks(x, y + hgt, z, n + 2, 0xffd27a, 5); return; } /* war smoke draws as black blots that hide the frame: sparks there instead */ for (let i = 0; i < n; i++) { const q = i / n * 6.283 + 0.4; fx.smoke(x + Math.cos(q) * R * 0.9, y + hgt, z + Math.sin(q) * R * 0.9, 1, 0.45, war ? 0xc8ccd2 : 0xffffff); } };
    if (name === 'clamps' && it.rec && it.who) packedSnapshot(it.rec.type, m); // still fully packed here: keep its shape for the next pod of this kind
    if (name === 'clamps') { this._gearOn(it); this._lamp(it, 0xff3020); } else if (name === 'hoist') this._lamp(it, 0xffb02e); else if (name === 'ready') { this._lamp(it, ACCENT[it.tone] || 0x4ad8ff); a.playAt('podReady', x, z, { vol: 0.7 }); }
    // the beats between the moves: up on the jacks, let go, feet bite, the hull settles on the suspension, the weapons lock
    if (name === 'hoist') { a.play('vent', { vol: 0.7, pitch: 0.55 }); a.play('equip', { vol: 0.4, pitch: 0.5 }); fx.shake(0.05); if (war) fx.sparks(x, y + 0.4, z, 5, 0xffd27a, 5); return; } // (no steam here: it hid the legs coming out)
    if (name === 'drop') { a.play('click', { vol: 0.8, pitch: 0.6 }); return; }
    if (name === 'tail') { if (m.tail || m.mantle) { a.play('equip', { vol: 0.5, pitch: 1.3 }); if (!war) fx._stars(x, y + 2, z, 2, 1); } return; }
    if (name === 'plant') { impact(g, x, z, R * 0.5, { noScorch: true, quiet: true, heavy: false, noDust: true }); for (let i = 0; i < 6; i++) { const q = i * 1.047; fx.dust(x + Math.cos(q) * R * 1.25, z + Math.sin(q) * R * 1.25, 1, 0.4, 0.6); } fx.shake(0.1); a.playAt('land', x, z, { vol: 0.6, pitch: 1.1 }); a.play('step', { vol: 0.8, pitch: 0.7 }); a.play('click', { vol: 0.6, pitch: 0.8 }); m.sq = Math.min(0.2, (m.sq || 0) + 0.07); m.headV = (m.headV || 0) + 2.5; if (war) fx.sparks(x, y + 0.3, z, 6, 0xffd27a, 6); return; }
    if (name === 'rise') { a.play('vent', { vol: 0.6, pitch: 0.7 }); steam(3, 0.3); return; }
    if (name === 'stand') { m.dipV = (m.dipV || 0) + 2.4; m.headV = (m.headV || 0) + 2; fx.shake(0.09); a.play('land', { vol: 0.35, pitch: 1.4 }); if (war) fx.sparks(x, y + 0.6, z, 5, 0xffd27a, 5); else fx._stars(x, y + 1, z, 2, 0.8); return; }
    if (name === 'locked') { fx.shake(0.08); a.playAt('podLock', x, z, { vol: 1 }); m.sq = Math.min(0.2, (m.sq || 0) + 0.04); for (const s of [1, -1]) { try { const p = m.muzzle(s, _v); if (war) fx.sparks(p.x, p.y, p.z, 5, 0xffd27a, 5); else fx._stars(p.x, p.y, p.z, 2, 0.6); } catch (e) { report('drops:lockedMuzzle', e); /* no muzzle */ } } return; }
    if (name === 'arms') steam(2, 1.6); else if (name === 'lock') { fx.shake(0.07); a.playAt('podLock', x, z, { vol: 0.7, pitch: 0.9 }); }
    if (name === 'clamps') { if (it.shell) { const vd = g.px && g.px.viewDir, vl = vd ? Math.hypot(vd.x, vd.z) || 1 : 1, sd = Math.random() < 0.5 ? 0.8 : -0.8; if (vd) it.shell.popCap((-vd.x + vd.z * sd) / vl * 0.8, (-vd.z - vd.x * sd) / vl * 0.8); else it.shell.popCap(); } a.playAt('podClamp', x, z, { vol: 0.9 }); if (war) { fx.sparks(x, y + (it.shell ? it.shell.h : 2.5), z, 8, 0xffd27a, 8); fx._L(x, y + 2, z, 0xff4030, 1.2, 6, 0.25); } else { fx._confetti(x, y + 2.6, z, 10, 6); a.play('chime', { vol: 0.4, pitch: 1.2 }); } }
    else if (name === 'panels') { if (it.shell) it.shell.openUp(this.short ? 0.2 : 0.34); a.playAt('podPanel', x, z, { vol: 0.8 }); }
    else if (name === 'legs') { a.play('vent', { vol: 0.45, pitch: 1.1 }); m.sq = Math.min(0.2, (m.sq || 0) + 0.06); }
    else if (name === 'arms') { a.play('equip', { vol: 0.6, pitch: 0.75 }); if (war) fx._L(x, y + 2, z, 0xffb02e, 1, 6, 0.3); }
    else if (name === 'lock') { a.play('click', { vol: 0.9, pitch: 1.5 }); for (const s of [1, -1]) { try { const p = m.muzzle(s, _v); if (war) fx.sparks(p.x, p.y, p.z, 3, 0xffd27a, 4); else fx._stars(p.x, p.y, p.z, 1, 0.5); } catch (e) { report('drops:lockMuzzle', e); /* no muzzle */ } } m.sq = Math.min(0.2, (m.sq || 0) + 0.03); }
    else if (name === 'head') { a.play('beep', { vol: 0.5, pitch: it.tone === 'chorus' ? 0.7 : 1.2 }); if (it.cables) it.pulse = 1; if (m.chorusWires) { try { m.chorusWires.dim(0); } catch (e) { report('drops:wiresLight', e); /* no wires */ } } }
    else if (name === 'back') { try { m.backAct(0); m.backAct(1); } catch (e) { report('drops:backAct', e); /* no pack */ } }
    else if (name === 'ready') {
      if (war) { fx._L(x, y + 2, z, it.tone === 'chorus' ? 0xff78dc : 0x4ad8ff, 1.3, 7, 0.35); fx.dust(x, z, 6, 0.5, R * 2); } else { a.play('chime', { vol: 0.6, pitch: 1.5 }); fx._stars(x, y + 2.4, z, 5, 1.4); }
      try { m.emote('roar', 0.5); if (m.idleFlourish) m.idleFlourish(0.9); } catch (e) { report('drops:flourish', e); /* no flourish */ }
      m.sq = Math.min(0.2, (m.sq || 0) + 0.08); fx.shake(0.12);
    }
  }
  _shellUpdate(it, dt) { if (it.shell) it.shell.update(dt, (dx, dz) => { this.g.fx.dust(it.x + dx, it.z + dz, 3, 0.4, 1.2); this.g.audio.play('step', { vol: 0.5, pitch: 0.6 }); }); }
  _retire(shell) { if (!shell) return; const it = { kind: 'debris', shell, t: 0 }; this.items.push(it); }

  // ---- the player's own drop (battle's intro state moves pl.y; this packs the frame and unfolds it on landing) ----
  playerStart() {
    const g = this.g, pl = g.player, m = pl.mech;
    stowState(m, 1);
    const { R, h } = this._sizeOf(m, pl.radius), shell = this._shell(R, h, 'player', 4);
    const it = { kind: 'player', who: pl, mech: m, shell, tone: 'player', x: pl.x, z: pl.z, gy: this.gy(pl.x, pl.z), landed: false, py: pl.y || DROPS.height };
    this.items.push(it); return it;
  }
  // battle calls this the frame the player touches down
  playerLand() {
    const it = this.items.find((q) => q.kind === 'player' && !q.landed); if (!it) return;
    const g = this.g, pl = g.player;
    it.landed = true; it.x = pl.x; it.z = pl.z; this._untrail(it); it.shell.thump();
    this._impact(it.x, it.z, it.shell.R, pl.radius > 1.1);
    try { g.explode(it.x, it.z, it.shell.R + 2.2, DROPS.playerLandDmg, 0, { noFx: true }); } catch (e) { report('drops:playerLandBlast', e); /* nobody under us */ }
    this._staggerNear(it.x, it.z, it.shell.R + 5);
    it.unfold = this._unfold(it, this.T('player'), 'player');
  }
  skip() { for (const it of this.items) if (it.kind === 'player' && it.unfold && !it.done) { it.unfold.finish(); if (it.shell) it.shell.openUp(0.05); } }
  _staggerNear(x, z, r) { for (const e of this.g.enemies) if (e.alive && !e.isBoss && !(e.def && e.def.boss) && Math.hypot(e.x - x, e.z - z) < r) control(e, 'stun', DROPS.stagger); }

  // ---- hostile drop-ins: the pod is in the air for the tail of the marked landing time; the frame is inside when it lands ----
  // rec is the battle's pending-spawn record ({ t, type, x, z }); radius and rank come from the hostile's definition.
  // o (entries.js, pods by weight and by carrier): fall (seconds in the air), heavy (slow, craters, hurts twice as much), mark
  // (the radius of its circle), from ({ x, z, y } where it is let go: under a dropship; with `arc` it is lobbed in from there),
  // canopy (it comes down slowly under a balloon or a grav-chute: no entry streak), sway (how far it drifts on the way)
  incoming(rec, radius = 1, rank = 'frame', small = false, /** @type {any} */ o = null) {
    if (small && rank === 'swarm' && !o) { if (this.swarmN++ % DROPS.swarmPods) return null; }
    const { R, h } = this._inSize(radius, rank, small);
    const it = { kind: 'in', rec, rank, small, tone: 'chorus', x: rec.x, z: rec.z, gy: this.gy(rec.x, rec.z), shell: null, R, h, y: DROPS.height, landed: false, mark: (o && o.mark) || radius + 0.5 /* the circle battle.js draws for this spawn: the landing hurts only inside it */,
      fall: (o && o.fall) || DROPS.fall, heavy: !!(o && o.heavy), from: (o && o.from) || null, canopy: !!(o && o.canopy), sway: (o && o.sway) || 0, cx: rec.x, cy: DROPS.height, cz: rec.z, swayA: Math.random() * 6.283 };
    rec.drop = it;
    this.items.push(it); return it;
  }
  // battle calls this when the pending record spawns (e is the new hostile, or null for the swarm tier)
  landed(rec, e) {
    const it = this.items.find((q) => q.kind === 'in' && q.rec === rec && !q.landed); if (!it) return;
    const g = this.g, pl = g.player;
    it.landed = true; this._untrail(it);
    if (!it.shell) it.shell = this._shell(it.R, it.h, 'chorus', it.rank === 'boss' ? 6 : 4);
    it.shell.setPos(it.x, it.gy, it.z); it.shell.g.rotation.z = 0; it.shell.uncarry(); it.shell.thump();
    this._impact(it.x, it.z, it.R * (it.heavy ? ENTRY.pod.heavy.crater : 1), it.rank === 'boss' || it.rank === 'elite' || it.heavy);
    if (it.heavy) { try { g.wreckArea(it.x, it.z, it.R + 1.6, ENTRY.pod.heavy.wreck, 'drop'); } catch (err) { report('drops:heavyWreck', err); /* nothing to knock over */ } } // a heavy pod craters: what stood round the mark is knocked flat
    if (pl.alive && Math.hypot(pl.x - it.x, pl.z - it.z) < (it.mark || it.R)) { try { pl.takeDamage(DROPS.landDmg * (it.rank === 'boss' ? 2 : it.heavy ? ENTRY.pod.heavy.dmg : 1), { x: it.x, z: it.z }); } catch (err) { report('drops:landDamage', err); /* shielded */ } } // only inside the marked circle
    if (e && e.mech && !it.small) {
      const T = this.T(it.rank === 'boss' ? 'boss' : it.rank === 'elite' ? 'elite' : 'frame');
      it.who = e; it.mech = e.mech; stowState(e.mech, 1);
      if (e.dropT > 0) { e.dropT = 1e-4; e.y = 0; } // it came down inside the pod: no second fall of its own (it used to hang above the open pod for half a second)
      control(e, 'hold', T + 0.15); e.unfoldMul = STOW.vulnerable; // unfolding: it cannot act, and hits glance off (arrival.js)
      if (e.mech.chorusWires) { try { e.mech.chorusWires.dim(1); } catch (err) { report('drops:wiresDimLanded', err); /* no wires */ } }
      if (this.war) this._cables(it);
      it.unfold = this._unfold(it, T, it.rank, (n) => { this._stage(it, n); if (n === 'lock') e.dropping = false; });
      if (it.rank === 'boss') e.dropping = true; // the name card waits for the final lock (cine.js)
    } else {
      if (e && e.dropT > 0) { e.dropT = 1e-4; e.y = 0; } // a small machine is inside its pod too: it used to fall from the sky on its own after the pod had opened empty
      it.shell.popCap(); it.shell.openUp(0.2); it.done = true; this._retire(it.shell); it.shell = null; g.audio.play('break', { vol: 0.4, pitch: 1.6 }); }
  }
  // the Chorus's hold: control cables trail up from a hostile pod, slack as it falls, taut and pulsing as the frame wakes
  _cables(it) {
    const grp = new THREE.Group();
    for (const s of [-1, 1]) { const m = new THREE.Mesh(CABLE_GEO, CABLE_MAT); m.position.set(s * it.R * 0.45, it.h + 0.3, 0); m.scale.y = 34; m.frustumCulled = false; grp.add(m); }
    grp.position.set(it.x, it.gy, it.z); this.g.scene.add(grp); it.cables = grp; it.slack = 1; it.pulse = 0;
  }

  // ---- the wingmate (allies.js already brings it down from height) and supply drops ----
  ally(a) {
    if (!a.mech) return;
    stowState(a.mech, 1);
    const { R, h } = this._sizeOf(a.mech, a.radius), shell = this._shell(R, h, 'player', 4);
    this.items.push({ kind: 'ally', who: a, mech: a.mech, shell, tone: 'player', x: a.x, z: a.z, gy: 0, landed: false, py: a.y });
  }
  supply(x, z, onOpen) {
    const it = { kind: 'supply', tone: 'supply', x, z, gy: this.gy(x, z), shell: this._shell(0.8, 1.1, 'supply', 4), t: 0, T: this.short ? 0.5 : 0.9, onOpen, landed: false };
    this.g.fx.telegraph(x, z, 1.3, it.T, this.war ? 0x4affc8 : 0x5ec8e8); if (this.g.pings) this.g.pings.push({ x, z, t: 0, T: 3, big: false });
    this.g.audio.play('podFall', { vol: 0.5, pitch: 1.3 });
    this.items.push(it); return it;
  }

  // ---- lift-off after a win: the frame packs itself, the shell closes round it and it goes up ----
  extract(delay = 1.2, pause = 0) { // pause: a beat with the lid shut before the burn (outro.js)
    const g = this.g, pl = g.player; if (!pl.alive || this.items.some((q) => q.kind === 'out')) return;
    this.items.push({ kind: 'out', who: pl, mech: pl.mech, tone: 'player', x: pl.x, z: pl.z, gy: this.gy(pl.x, pl.z), t: -delay, shell: null, v: 0, pause, held: 0 });
  }

  update(dt, rawDt) {
    const g = this.g, fx = g.fx;
    this._gearTick(rawDt || dt);
    if (this.warm && ++this.warmN > 20) { g.scene.remove(this.warm); this.warm = null; }
    { // a boss that is a creature or a structure of its own waits folded down, and comes up in four hard steps when its card is called
      const B = g.boss;
      if (B && B.root && !B.mech && !B._rv && B.isBoss !== false && !(g.runners || []).includes(B) && !(g.mission && g.mission.obj && g.mission.obj.type === 'escort')) {
        const rv = this.items.find((q) => q.kind === 'reveal' && q.who === B);
        if (g.app && g.app.skipCine && !rv) { B._rv = true; if (B.unpack && B.packK > 0) B.unpack(1); }
        else if (B.unpack) { // it has an entrance of its own (bosses.js): the Giraffe unpacks, the Chorus comes up in stages
          if (!rv && B.maxHp && B.hp < B.maxHp && !B.dropping) this.reveal(B); // struck before its card: it comes up now
          const u = rv ? Math.max(0, Math.min(1, (rv.t + (rawDt || dt)) / rv.T)) : 0;
          if (u >= 1 || !(B.packK > 0)) { B._rv = true; B.unpack(1); } else B.unpack(u);
        } else {
          if (!B._rs) B._rs = B.root.scale.clone();
          if (!rv && B.maxHp && B.hp < B.maxHp) this.reveal(B); // struck before its card: it comes up now
          let h = REVEAL[0];
          if (rv) { const u = Math.min(1, (rv.t + (rawDt || dt)) / rv.T), seg = Math.min(3, Math.floor(u * 4)), e = 1 - Math.pow(1 - Math.min(1, (u * 4 - seg) * 2.4), 3); h = REVEAL[seg] + (REVEAL[seg + 1] - REVEAL[seg]) * e; if (u >= 1) B._rv = true; }
          if (B._rv) B.root.scale.copy(B._rs); else B.root.scale.set(B._rs.x * (1 + (1 - h) * 0.22), B._rs.y * h, B._rs.z * (1 + (1 - h) * 0.22));
        }
      }
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.kind === 'debris') { it.t += dt; it.shell.update(dt); if (it.t > DROPS.debris && it.shell.state !== 'sink' && it.shell.state !== 'gone') it.shell.sink(); if (it.shell.state === 'gone') { this._forget(it.shell); this.items.splice(i, 1); } continue; }
      if (it.kind === 'player' || it.kind === 'ally') {
        const w = it.who, y = w.y || 0;
        if (!it.landed) {
          it.x = w.x; it.z = w.z; it.shell.setPos(w.x, y + (w.gy || 0), w.z);
          this._trail(it, w.x, y, w.z, Math.abs(y - it.py) / Math.max(dt, 1e-3)); it.py = y;
          if (it.kind === 'ally' && y <= 0.05) { it.landed = true; it.gy = w.gy || 0; this._untrail(it); this._impact(w.x, w.z, it.shell.R, false); this._staggerNear(w.x, w.z, it.shell.R + 3); it.unfold = this._unfold(it, this.T('ally'), 'ally'); }
          if (!w.alive && it.kind === 'ally') { this._drop(it, i); continue; }
        } else {
          it.shell && it.shell.setPos(it.x, it.gy, it.z);
          if (it.unfold && it.unfold.update(it.kind === 'player' ? rawDt : dt)) { it.done = true; this._retire(it.shell); it.shell = null; this.items.splice(i, 1); continue; }
        }
        this._shellUpdate(it, dt); continue;
      }
      if (it.kind === 'in') {
        if (!it.landed) {
          if (!g.pending.includes(it.rec)) { if (it.rec.pre) { try { it.rec.pre.dispose(); } catch (e) { report('drops:prebuiltDispose', e); /* already gone */ } it.rec.pre = null; } this._drop(it, i); continue; } // the fight ended first
          const u = Math.min(1, Math.max(0, it.rec.t / it.fall));
          if (u < 1) {
            if (!it.shell) { it.shell = this._shell(it.R, it.h, 'chorus', it.rank === 'boss' ? 6 : 4); g.audio.playAt('podFall', it.x, it.z, { vol: 0.5, pitch: it.small ? 1.5 : it.heavy ? 0.55 : 0.8 }); if (g.pings && !it.small) g.pings.push({ x: it.x, z: it.z, t: 0, T: 2.5, big: it.rank === 'boss' }); if (!it.small) it.shell.carry(it.rec.type); }
            // straight down from high up; or let go under a craft (from); or lobbed in on an arc (from.arc); or slowly, under a canopy
            const F = it.from, H = F ? F.y || 0 : it.canopy ? ENTRY.chute.height : DROPS.height;
            let x = it.x, z = it.z, y = it.canopy ? H * u : H * Math.pow(u, 1.7);
            if (F) { x += (F.x - it.x) * u; z += (F.z - it.z) * u; if (F.arc) y = H * u + F.arc * 4 * u * (1 - u); }
            if (it.sway) { it.swayA += dt * 1.7; x += Math.sin(it.swayA) * it.sway * u; z += Math.cos(it.swayA * 0.8) * it.sway * u; }
            it.shell.setPos(x, it.gy + y, z); it.cx = x; it.cy = it.gy + y; it.cz = z;
            if (it.canopy) { it.shell.g.rotation.z = Math.sin(it.swayA) * 0.12 * u; if (u < 0.02) it.shell.g.rotation.z = 0; }
            else this._trail(it, x, y, z, Math.abs(y - it.y) / Math.max(dt, 1e-3));
            it.y = y;
          }
          continue;
        }
        if (it.cables) { it.slack = Math.max(0, it.slack - dt * 2.2); it.pulse = Math.max(0, it.pulse - dt * 1.6); const t = performance.now() * 0.004; it.cables.children.forEach((c, k) => { c.rotation.z = Math.sin(t * 3 + k * 2) * 0.16 * it.slack; c.rotation.x = Math.cos(t * 2.3 + k) * 0.12 * it.slack; c.scale.x = c.scale.z = 1 + it.pulse * 1.6 * (0.5 + 0.5 * Math.sin(t * 22)); }); }
        const w = it.who;
        if (w && !w.alive) { stowClear(it.mech); this._uncable(it); this._retire(it.shell); it.shell = null; this.items.splice(i, 1); continue; }
        if (it.unfold && it.unfold.update(dt)) { if (w) { w.unfoldMul = 0; w.dropping = false; } it.done = true; it.cut = true; this._retire(it.shell); it.shell = null; }
        if (it.cut && it.cables) { it.cables.position.y += dt * 46; if (it.cables.position.y > 60) this._uncable(it); } // released: the cables whip back up
        if (it.done && !it.cables) { this.items.splice(i, 1); continue; }
        if (it.shell) it.shell.setPos(it.x, it.gy, it.z);
        this._shellUpdate(it, dt); continue;
      }
      if (it.kind === 'berth') { // waiting packed at its post, then opening (unberth)
        const w = it.who;
        if (!w.alive) { stowClear(it.mech); this._uncable(it); this._unpad(it); this._retire(it.shell); it.shell = null; this.items.splice(i, 1); continue; }
        const hideB = !it.unfold && !!(w.mech && w.mech.off);
        if (it.pad) it.pad.visible = !hideB;
        if (it.lampM) it.lampM.visible = !hideB;
        if (it.shell && it.shell.g) it.shell.g.visible = !hideB;
        if (!it.unfold) {
          if (it.parked) { if (!it.mech.stw || !it.mech.stw.dorm) { const S = stowState(it.mech, 1); S.dorm = true; it.mech.stwRelax = 0; } continue; }
          if (!it._berthedStow) { it._berthedStow = true; stowState(it.mech, 1); }
          continue;
        }
        if (it.cables) { it.slack = Math.max(0, it.slack - dt * 2.2); it.pulse = Math.max(0, it.pulse - dt * 1.6); if (it.cut) { it.cables.position.y += dt * 46; if (it.cables.position.y > 60) this._uncable(it); } }
        if (!it.done && it.unfold.update(dt)) { w.unfoldMul = 0; w.dropping = false; it.done = true; it.cut = true; this._unpad(it, true); this._retire(it.shell); it.shell = null; }
        if (it.done && !it.cables) { this.items.splice(i, 1); continue; }
        this._shellUpdate(it, dt); continue;
      }
      if (it.kind === 'eject') {
        it.t += rawDt; it.v -= rawDt * 6; it.seat.position.y += it.v * rawDt; it.seat.rotation.x += rawDt * 5;
        if (Math.random() < 0.6) fx.smoke(it.x, it.seat.position.y - 0.6, it.z, 1, 0.4, this.war ? undefined : 0xffffff);
        if (it.t > 2.2) { g.scene.remove(it.seat); it.seat.material.dispose(); this.items.splice(i, 1); }
        continue;
      }
      if (it.kind === 'reveal') { // power-up in stages round a boss that was here all along: lamps, steam, a ring, then the lock
        // (it used to wait here until the player was within 38: but the name card takes the view to it wherever it is, so the card showed a boss that had not moved)
        it.x = it.who ? it.who.x : it.x; it.z = it.who ? it.who.z : it.z;
        it.t += rawDt; const want = it.t < 0 ? 0 : it.who && it.who.unpack ? 0 : Math.min(5, Math.floor(it.t / it.T * 5) + 1); // (a boss with its own entrance makes its own sounds and sparks)
        while (it.n < want) {
          const k = it.n++, a = k * 1.257, x = it.x + Math.cos(a) * it.R, z = it.z + Math.sin(a) * it.R, y = this.gy(it.x, it.z);
          if (k < 4) { fx._L(x, y + 1.4, z, k < 2 ? 0xff3020 : 0xffb02e, 1.1, 7, 0.5); fx.smoke(x, y + 0.4, z, 2, 0.6, this.war ? 0xc8ccd2 : 0xffffff); g.audio.play(k < 2 ? 'click' : 'vent', { vol: 0.6, pitch: 0.7 + k * 0.15 }); if (this.war) fx.sparks(x, y + 1, z, 4, 0xffd27a, 5); else fx._confetti(x, y + 1.6, z, 4, 4); }
          else { impact(g, it.x, it.z, it.R * 0.6, { noScorch: true, quiet: true }); fx._L(it.x, y + 3, it.z, this.war ? 0xff78dc : 0xffe9a0, 1.8, 14, 0.6); g.audio.play('equip', { vol: 0.8, pitch: 0.6 }); g.audio.play(this.war ? 'beep' : 'chime', { vol: 0.7, pitch: 0.8 }); }
        }
        if (it.t >= it.T) this.items.splice(i, 1);
        continue;
      }
      if (it.kind === 'supply') {
        it.t += dt;
        if (!it.landed) {
          const u = 1 - Math.min(1, it.t / it.T), y = 30 * Math.pow(u, 1.7); it.shell.setPos(it.x, it.gy + y, it.z); this._trail(it, it.x, y, it.z, 30);
          if (u <= 0) { it.landed = true; it.t = 0; this._untrail(it); fx.land(it.x, it.z, 0.6); fx.shake(0.1); g.audio.playAt('podLand', it.x, it.z, { vol: 0.5 }); }
        } else if (it.t > 0.18 && !it.done) { it.done = true; it.shell.popCap(); it.shell.openUp(0.22); g.audio.play(this.war ? 'beep' : 'chime', { vol: 0.5, pitch: 1.4 }); if (it.onOpen) { try { it.onOpen(); } catch (e) { report('drops:supplyOpen', e); } } this._retire(it.shell); it.shell = null; this.items.splice(i, 1); continue; }
        this._shellUpdate(it, dt); continue;
      }
      if (it.kind === 'out') {
        const pl = it.who, T = this.short ? 0.4 : 0.8; it.t += rawDt;
        if (it.t < 0) continue;
        // The crate is laid where the frame stands, so the frame has to be standing: take control away, cancel anything that is
        // carrying it (a dash, a zip line, a slide, a knock-back), bring it to rest on the ground, and only then lay the crate.
        // Once it is down the frame is held on that spot, so nothing can slide it off before the lid closes.
        pl.control = false;
        if (!it.shell) {
          it.wait = (it.wait || 0) + rawDt;
          if (pl.zip) pl.zip = null; if (pl.dashT > 0) pl.dashT = 0;
          const brake = Math.max(0, 1 - rawDt * 14); pl.vx = (pl.vx || 0) * brake; pl.vz = (pl.vz || 0) * brake; if (pl.kx !== undefined) { pl.kx *= brake; pl.kz *= brake; }
          const still = Math.hypot(pl.vx, pl.vz) < 0.08 && (pl.y || 0) < 0.03 && !pl.riding && Math.hypot(pl.x - (it.lx ?? pl.x), pl.z - (it.lz ?? pl.z)) < 0.004;
          it.lx = pl.x; it.lz = pl.z;
          if (!still && it.wait < 0.9) continue; // not at rest yet (after 0.9 s it is pinned where it is, so the lift-off still fits before the mission closes)
          pl.vx = 0; pl.vz = 0;
        } else { pl.x = it.x; pl.z = it.z; pl.vx = 0; pl.vz = 0; }
        if (!it.shell) { const { R, h } = this._sizeOf(it.mech, pl.radius); it.x = pl.x; it.z = pl.z; it.gy = this.gy(pl.x, pl.z); it.shell = this._shell(R, h, 'player', 4); it.shell.setPos(it.x, it.gy, it.z); it.shell._split(); for (const p of it.shell.parts) p.g.rotation.x = Math.PI / 2 + 0.06; if (it.shell.cap) { it.shell.g.remove(it.shell.cap); it.shell.cap = null; } it.shell.state = 'laid'; it.unfold = new Unfold(it.mech, T, (n) => { if (n === 'arms') g.audio.play('equip', { vol: 0.5, pitch: 0.7 }); else if (n === 'legs') g.audio.play('vent', { vol: 0.4 }); }, -1); fx.dust(it.x, it.z, 6, 0.5, R * 2); }
        if (it.unfold && !it.unfold.done) { it.unfold.update(rawDt); if (it.unfold.done) { it.shell.closeUp(this.short ? 0.25 : 0.45); g.audio.play('click', { vol: 0.8, pitch: 0.7 }); } }
        else if (it.shell.state === 'shut' && (it.go || (it.held = (it.held || 0) + rawDt) >= (it.pause || 0))) { // a beat with the lid shut (it.pause), the retro burn, then up
          if (!it.go) { it.go = true; g.audio.play('vent', { vol: 0.7, pitch: 0.6 }); g.audio.play('rumble', { vol: 0.5 }); fx.shake(0.2); fx.dust(it.x, it.z, 14, 0.6, it.shell.R * 3); fx.decal(it.x, it.z, it.shell.R); }
          it.v += rawDt * 34; pl.y = (pl.y || 0) + it.v * rawDt; if (pl.vy !== undefined) pl.vy = 0;
          it.shell.setPos(it.x, it.gy + pl.y, it.z); this._trail(it, it.x, pl.y, it.z, it.v);
          if (it.streak) { it.streak.rotation.x = Math.PI; it.streak.position.y = it.gy + pl.y + 0.2; } // going up: the burn trails below the pod
          if (this.war) { fx.sparks(it.x, it.gy + pl.y, it.z, 1, 0xff9a3a, 6); } else if (Math.random() < 0.4) fx._confetti(it.x, it.gy + pl.y, it.z, 1, 3);
        }
        it.shell.update(rawDt); continue;
      }
    }
  }
  _uncable(it) { if (it.cables) { this.g.scene.remove(it.cables); it.cables = null; } }
  _forget(shell) { const k = this.shells.indexOf(shell); if (k >= 0) this.shells.splice(k, 1); }
  _drop(it, i) { this._untrail(it); this._uncable(it); if (it.mech && it.mech.stw) stowClear(it.mech); if (it.shell) { it.shell.dispose(); this._forget(it.shell); } this.items.splice(i, 1); }
  dispose() {
    for (const it of this.items) { this._untrail(it); this._uncable(it); this._unpad(it); if (it.seat) { this.g.scene.remove(it.seat); it.seat.material.dispose(); } if (it.mech && it.mech.stw) { try { stowClear(it.mech); } catch (e) { report('drops:stowClear', e); /* frame already gone */ } } }
    for (const s of this.shells) s.dispose();
    if (this.gears) for (let i = this.gears.length - 1; i >= 0; i--) this._gearOff(this.gears[i], i);
    this.items.length = 0; this.shells.length = 0;
    clearCache();
  }
}
const _v = new THREE.Vector3();
const SEAT_GEO = new THREE.BoxGeometry(0.5, 0.7, 0.5);
const CABLE_GEO = new THREE.CylinderGeometry(0.035, 0.035, 1, 5, 6).translate(0, 0.5, 0);
