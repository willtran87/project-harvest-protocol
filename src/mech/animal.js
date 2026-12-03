// @ts-check
// Food-animal chassis parts. Each part is an animal wearing its food (cozy layer);
// in the war layer the same silhouette resolves to armour plate, seams and sensor glow.
// Forward is +Z, the mech's left is +X.
// Colour keys: S skin, SD skin markings, SL belly, plus food keys that map to plate in horror.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { roundFrill, roundDrips } from './cores-cozy.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const hz = () => Theme.idx === 1;
const nb = (pal) => new Builder(pal);
const node = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
const put = (parent, built, x = 0, y = 0, z = 0) => { built.position.set(x, y, z); parent.add(built); return built; };
const _c = new THREE.Color(), _d = new THREE.Color();
const mixHex = (a, b, t) => _c.set(a).lerp(_d.set(b), t).getHex();
const mul = (a, k) => { _c.set(a); return _c.setRGB(Math.min(1, _c.r * k), Math.min(1, _c.g * k), Math.min(1, _c.b * k)).getHex(); };
const pr = (i) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };

// Derive the themed palette from the three paint colours.
export function foodPal(paint, horror = hz()) {
  const A = paint.A ?? 0x8fb86a, B = paint.B ?? 0xd8553a;
  if (horror) {
    const P = mixHex(A, 0x3a3d40, 0.4), PD = mul(P, 0.66), PL = mul(P, 1.25);
    return {
      S: P, SD: PD, SL: 0x5a616c, P, PD, PL,
      toast: PL, crust: P, butter: 0xe9b22a, lettuce: 0x1c1e24, tomato: B, cheese: 0xe9b22a, meat: PD, seed: 0x9aa3b2,
      rice: PL, nori: PD, salmon: B, taco: P, berry: P, berryD: PD, leaf: 0x9aa3b2,
      noodle: 0x6a707a, broth: 0xff7a2a, pot: PD, cake: P, syrup: 0x1c1e24, icing: B, bun: PL, wood: PD, woodD: mul(PD, 0.8),
      avo: PL, avoD: PD, eye: 0x101114, eyeW: 0xffffff, nail: 0x9aa3b2, cheek: B, pick: 0x6a707a, olive: 0xd8442f, cherry: 0xd8442f, cream: PL,
    };
  }
  return {
    K: 0x7a5a44, L: 0xf6ead4, M: 0xc9a274, // joints and fittings read as wood and cream, not metal
    S: A, SD: mul(A, 0.68), SL: mixHex(A, 0xfff2d0, 0.72), P: A, PD: mul(A, 0.7), PL: mul(A, 1.2),
    toast: 0xf8e2b0, crust: 0xc98a3c, butter: 0xffe37a, lettuce: 0x7fc24a, tomato: 0xd8442f, cheese: 0xf5b82e, meat: 0x8a4a2c, seed: 0xfff6e0,
    rice: 0xf8f2e4, nori: 0x24322c, salmon: 0xf68a68, taco: 0xeab040, berry: 0x8a48b0, berryD: 0x5e2c80, leaf: 0x6fb05a,
    noodle: 0xf6dc96, broth: 0xf2902a, pot: 0x4a4f5c, cake: 0xe6ac62, syrup: 0x8a4a1c, icing: 0xf48ab0, bun: 0xfbf4e6, wood: 0xc89a5a, woodD: 0x9a6c38,
    avo: 0xcfe07e, avoD: 0x40602c, eye: 0x2a2024, eyeW: 0xffffff, nail: 0xfff4dc, cheek: 0xf79a8a, pick: 0xc89a5a, olive: 0x8aa83a, cherry: 0xd8442f, cream: 0xfffaf0,
  };
}

// ---------------------------------------------------------------------
// detail helpers
// ---------------------------------------------------------------------
const lit = (b, key, k, ...a) => (hz() ? b.gbox('G', k, ...a) : b.box(key, ...a));
// Eyes are not baked into the head: each call registers a socket, and the frame builds
// animated eyes there (blink, glance, wince, squint). See takeEyes / buildEye.
let EYES = [], MOUTHS = [], NECK = null;
export function takeMouths() { const m = MOUTHS; MOUTHS = []; return m; }
function mouth(b, x, y, z, w = 0.2) { if (hz()) { b.box('SD', w, 0.03, 0.04, x, y, z); return; } MOUTHS.push({ x, y, z, w }); }
export function takeEyes() { const e = EYES; EYES = []; return e; }
function eye(b, x, y, z, s = 1) { EYES.push({ x, y, z, s }); }
export function setNeck(ny, nz, nr) { NECK = { ny, nz, nr }; }
export function takeNeck() { const n = NECK; NECK = null; return n; }
function crownHat(grp, pal, mat, fn) {
  const hb = nb(pal); hb.deco(true); fn(hb);
  const hm = hb.build(mat); hm.name = 'speciesHat'; grp.add(hm);
  return grp;
}
let SLEEPY = false;
export const setSleepy = (v) => { SLEEPY = !!v; };
export const saveAnimalCtx = () => ({ eyes: EYES, mouths: MOUTHS, neck: NECK, limb: LIMB_OUT, sleepy: SLEEPY });
export const restoreAnimalCtx = (c) => { EYES = c.eyes; MOUTHS = c.mouths; NECK = c.neck; LIMB_OUT = c.limb; SLEEPY = c.sleepy; };
export function buildEye(pal, mat, s) {
  const p = nb(pal); p.ao = 0;
  if (hz()) p.gbox('G', 2.8, 0.17 * s, 0.085 * s, 0.06, 0, 0, 0);
  else { p.rbox('eye', 0.165 * s, 0.21 * s, 0.06, 0, 0, 0, 0.04); p.box('eyeW', 0.06 * s, 0.07 * s, 0.04, -0.034 * s, 0.056 * s, 0.022); p.box('eyeW', 0.03 * s, 0.03 * s, 0.04, 0.04 * s, -0.05 * s, 0.022); p.box('SD', 0.175 * s, 0.03 * s, 0.05, 0, 0.105 * s, 0.012); if (SLEEPY) { p.rbox('S', 0.19 * s, 0.13 * s, 0.07, 0, 0.06 * s, 0.02, 0.03); p.box('SD', 0.19 * s, 0.022 * s, 0.075, 0, -0.008 * s, 0.022); } }
  const w = nb(pal); w.ao = 0;
  if (hz()) w.box('K', 0.24 * s, 0.05 * s, 0.07, 0, 0.09 * s, 0); else if (!SLEEPY) w.box('SD', 0.19 * s, 0.04 * s, 0.05, 0, 0.155 * s, 0);
  const r = nb(pal); r.ao = 0;
  if (hz()) { r.box('K', 0.24 * s, 0.03 * s, 0.05, 0, -0.07 * s, -0.01); r.sym((k) => r.box('K', 0.03 * s, 0.16 * s, 0.05, k * 0.12 * s, 0, -0.01)); }
  else { r.ball('cheek', 0.06 * s, 0, 0, -0.17 * s, -0.012, 1.3, 0.8, 0.4); r.torus('SD', 0.115 * s, 0.014 * s, 0, 0, -0.012, 0, 0, 0, 10); r.sym((k) => r.box('SD', 0.05 * s, 0.014 * s, 0.03, k * 0.14 * s, 0.05 * s, 0, 0, 0, k * 0.5)); }
  return { pupil: p.build(mat), brow: w.build(mat), rim: r.build(mat) };
}
// Limb profile for lathed thighs, shins and arms: [radius, distance along the limb].
const LIMB = (r0, r1, L) => [[r0 * 0.7, 0], [r0, L * 0.2], [r0 * 0.95, L * 0.55], [r1, L * 0.9], [r1 * 0.72, L], [0, L * 1.01]];
// Lettuce ruffle (cozy) / dark gasket (horror) around a rectangular layer.
function frill(b, key, w, d, y, n = 18, sz = 0.26) {
  const pd = b.isDeco; if (!hz()) b.deco(true);
  const per = 2 * (w + d);
  for (let i = 0; i < n; i++) {
    let t = (i / n) * per, x, z;
    if (t < w) { x = -w / 2 + t; z = d / 2; } else if (t < w + d) { x = w / 2; z = d / 2 - (t - w); }
    else if (t < 2 * w + d) { x = w / 2 - (t - w - d); z = -d / 2; } else { x = -w / 2; z = -d / 2 + (t - 2 * w - d); }
    b.box(key, sz, 0.1 + pr(i) * 0.08, sz, x, y + (pr(i + 9) - 0.5) * 0.06, z, 0, pr(i) * 1.5, (pr(i + 5) - 0.5) * 0.5);
  }
  b.deco(pd);
}
// Drips hanging over an edge (cheese, syrup, icing).
function drips(b, key, w, d, y, n = 6, seed = 0) {
  const pd = b.isDeco; if (!hz()) b.deco(true);
  for (let i = 0; i < n; i++) {
    const side = i % 4, t = pr(i + seed) - 0.5, h = 0.1 + pr(i + seed + 7) * 0.22;
    const x = side === 0 ? t * w : side === 1 ? w / 2 : side === 2 ? t * w : -w / 2;
    const z = side === 0 ? d / 2 : side === 1 ? t * d : side === 2 ? -d / 2 : t * d;
    b.box(key, side % 2 ? 0.05 : 0.14, h, side % 2 ? 0.14 : 0.05, x, y - h / 2, z);
  }
  b.deco(pd);
}
function seeds(b, w, d, y, n = 12, seed = 0) {
  for (let i = 0; i < n; i++) b.box('seed', 0.07, 0.03, 0.04, (pr(i + seed) - 0.5) * w, y, (pr(i + seed + 31) - 0.5) * d, 0, pr(i) * 3, 0);
}
function bolts(b, pts, key = 'L', s = 0.07) { if (!hz()) { for (const [x, y, z] of pts) b.ball('SL', s * 0.5, 0, x, y, z, 1, 1, 0.6); return; } for (const [x, y, z] of pts) b.box(key, s, s, s, x, y, z); }
function piston(b, x, y, z, len, rx = 0, rz = 0) {
  if (!hz()) return; // no hydraulics in the market
  b.cyl('L', 0.035, 0.035, len, 6, x, y, z, rx, 0, rz);
  b.cyl('K', 0.06, 0.06, len * 0.45, 6, x, y - Math.cos(rx) * len * 0.22, z - Math.sin(rx) * len * 0.22, rx, 0, rz);
}
// Scale / stripe pattern on a limb face.
function scales(b, x, y, z, rows, cols, dx = 0.14, dy = 0.13, key = 'SD') {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) b.box(key, 0.09, 0.07, 0.04, x + (c - (cols - 1) / 2) * dx + (r % 2 ? dx / 2 : 0) * (cols > 1 ? 1 : 0), y - r * dy, z);
}
// Top surface: toast sear marks + seeds (cozy) or segmented armour scutes (horror).
function shellTop(b, w, d, y, nx = 3, nz = 3) {
  if (hz()) {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const cw = w / nx, cd = d / nz;
      b.tbox((i + j) % 2 ? 'P' : 'PL', cw - 0.07, 0.09, cd - 0.07, 0.8, 0.8, -w / 2 + (i + 0.5) * cw, y + 0.045, -d / 2 + (j + 0.5) * cd);
    }
    bolts(b, [[w / 2 - 0.1, y + 0.03, d / 2 - 0.1], [-w / 2 + 0.1, y + 0.03, d / 2 - 0.1], [w / 2 - 0.1, y + 0.03, -d / 2 + 0.1], [-w / 2 + 0.1, y + 0.03, -d / 2 + 0.1]]);
  } else {
    b.box('toast', w, 0.05, d, 0, y + 0.025, 0);
    for (let i = 0; i < 4; i++) b.box('crust', 0.06, 0.02, d * 0.8, -w * 0.36 + i * w * 0.24, y + 0.055, 0, 0, 0.5, 0);
    seeds(b, w * 0.9, d * 0.9, y + 0.065, 10, w * 10);
  }
}
function vents(b, x, y, z, n = 3, side = 1, len = 0.3) { if (hz()) for (let i = 0; i < n; i++) b.gbox('G', 1.5, 0.04, 0.1, len, x, y - i * 0.16, z); else for (let i = 0; i < n; i++) b.box('SD', 0.04, 0.06, len, x, y - i * 0.16, z); }

// =====================================================================
// LEGS
// =====================================================================
function walkerLeg(group, pal, mat, def, parts) {
  const upper = node(group), lower = node(group), foot = node(group);
  { const u = parts.upper(nb(pal)); const R = def.r ?? def.L1 * 0.2 + 0.04; if (hz()) { u.torus('L', R, 0.03, 0, -def.L1, 0, 0, H, 0, 10); u.sym((s) => u.box('L', 0.06, 0.06, 0.06, s * (R + 0.03), -def.L1 * 0.3, 0)); } else u.ball('S', R * 0.95, 0, 0, -def.L1, 0); upper.add(u.build(mat)); }
  { const u = parts.lower(nb(pal)); const R = def.r ? def.r * 0.95 : def.L2 * 0.16 + 0.05; u.torus('SD', R, 0.035, 0, -def.L2 * 0.9, 0); if (hz()) u.sym((s) => { u.box('L', 0.05, 0.05, 0.05, s * (R + 0.01), -def.L2 * 0.45, 0); u.box('L', 0.05, 0.05, 0.05, s * (R + 0.01), -def.L2 * 0.62, 0); }); lower.add(u.build(mat)); }
  foot.add(parts.foot(nb(pal)).build(mat));
  return { ...def, upper, lower, foot };
}
const nails = (u, z = 0.5, y = -0.1, w = 0.34) => { if (!hz()) { for (const x of [-1, 0, 1]) u.ball('SL', 0.11, 0, (x * w) / 2.4, y, z, 1, 0.8, 1.2); u.ball('cheek', 0.13, 0, 0, y - 0.03, z - 0.24, 1.4, 0.4, 1); return u; } for (const x of [-1, 0, 1]) { u.box('nail', 0.1, 0.13, 0.16, (x * w) / 2.4, y, z); u.box('SD', 0.12, 0.05, 0.1, (x * w) / 2.4, y + 0.1, z - 0.06); } u.box('SD', w * 1.1, 0.05, z * 0.9, 0, y - 0.08, z * 0.3); u.cone('nail', 0.05, 0.16, 4, 0, y, -z * 0.6, -H); return u; };

// Tortoise: stubby scaled legs, toenails, a little tail.
function legs_biped(pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.72;
  const b = nb(pal);
  b.rbox('SL', 1.14, 0.42, 0.9, 0, hipY - 0.12, 0, 0.1);
  b.box('S', 1.18, 0.12, 0.5, 0, hipY - 0.02, -0.1);
  for (let i = -2; i <= 2; i++) b.box('SD', 0.14, 0.05, 0.04, i * 0.2, hipY - 0.2, 0.46);
  b.cyl('K', 0.36, 0.42, 0.2, 10, 0, hipY + 0.1, 0);
  b.torus('L', 0.4, 0.04, 0, hipY + 0.16, 0);
  b.axle('K', 0.16, 1.46, 8, 0, hipY - 0.14, 0);
  b.sym((s) => { b.axle('L', 0.22, 0.1, 8, s * 0.76, hipY - 0.14, 0); bolts(b, [[s * 0.4, hipY + 0.06, 0.4], [s * 0.4, hipY + 0.06, -0.4]]); });
  const tb = nb(pal); tail(tb, 'S', 'SD', 0, hipY - 0.14, -0.42, 0.9, 0.2, 0.16, 4);
  if (hz()) b.gbox('G', 2, 0.4, 0.07, 0.04, 0, hipY - 0.06, 0.46);
  const body = put(group, b.build(mat)), pelvisTail = put(body, tb.build(mat));
  const L1 = 0.86, L2 = 0.86;
  const legs = [1, -1].map((s) => walkerLeg(group, pal, mat,
    { hip: [s * 0.6, hipY - 0.14, 0], home: [s * 0.72, 0.2, 0.04], L1, L2, bend: [0, 0, 1] }, {
      upper: (u) => { u.box('K', 0.2, L1, 0.24, 0, -L1 / 2, 0).lathe('S', LIMB(0.34, 0.27, 0.8), 10, 0, 0.02, 0.02, Math.PI, 0, 0, 0.9, 1.06); scales(u, 0, -0.2, 0.33, 3, 2); piston(u, 0, -0.42, -0.32, 0.5); u.box('SD', 0.56, 0.06, 0.64, 0, -0.68, 0.02).axle('K', 0.17, 0.58, 8, 0, -L1, 0).axle('L', 0.1, 0.62, 6, 0, -L1, 0); return u; },
      lower: (u) => { u.box('K', 0.18, L2, 0.2, 0, -L2 / 2, 0).lathe('S', LIMB(0.3, 0.3, 0.8), 10, 0, -0.04, 0, Math.PI, 0, 0, 0.94, 1.04); scales(u, 0, -0.3, 0.3, 3, 2); u.rbox('SD', 0.5, 0.2, 0.2, 0, -0.18, 0.3, 0.05).box('SD', 0.56, 0.1, 0.62, 0, -0.76, 0); piston(u, 0, -0.34, -0.3, 0.44); return u; },
      foot: (u) => nails(u.rbox('S', 0.62, 0.28, 0.88, 0, -0.05, 0.1, 0.08).box('SL', 0.5, 0.06, 0.7, 0, -0.17, 0.1)
        .cyl('K', 0.12, 0.12, 0.46, 8, 0, 0.06, 0, 0, 0, H).box('SD', 0.3, 0.1, 0.2, 0, 0.1, -0.24), 0.56, -0.1, 0.5),
    }));
  return { group, hipY, seatCap: 0.22, kind: 'walker', body, pelvisTail, walker: { legs, stepLen: 0.62, stepHeight: 0.3, stepTime: 0.2, gait: [[0], [1]] } };
}

// Tiger: striped digitigrade hind legs, paws, a long tail.
function legs_rj(pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.66;
  const b = nb(pal);
  b.rbox('S', 0.94, 0.4, 1.0, 0, hipY - 0.1, -0.04, 0.1);
  b.box('SL', 0.6, 0.12, 0.7, 0, hipY - 0.32, 0);
  for (const z of [-0.3, 0, 0.3]) b.box('SD', 0.96, 0.06, 0.1, 0, hipY + 0.08, z - 0.04);
  b.cyl('K', 0.34, 0.4, 0.2, 10, 0, hipY + 0.1, 0);
  b.torus('L', 0.38, 0.04, 0, hipY + 0.16, 0);
  b.axle('K', 0.15, 1.4, 8, 0, hipY - 0.12, 0);
  const tb = nb(pal), tseg = [[0.13, 0.7, hipY - 0.1, -0.88, -1.38], [0.11, 0.6, hipY + 0.14, -1.4, -0.76], [0.09, 0.5, hipY + 0.48, -1.62, -0.15]];
  tseg.forEach(([r, len, y, z, rx], i) => { tb.flex(0.14 + i * 0.26); tb.cyl('S', r * 0.8, r, len, 6, 0, y, z, rx); tb.cyl('SD', r * 1.06, r * 1.06, 0.1, 6, 0, y + Math.cos(rx) * 0.12, z + Math.sin(rx) * 0.12, rx); tb.cyl('SD', r, r, 0.1, 6, 0, y - Math.cos(rx) * 0.14, z - Math.sin(rx) * 0.14, rx); if (i === 2) tb.ball('SD', 0.12, 0, 0, y + 0.28, z + 0.06); });
  tb.flex(0);
  const body = put(group, b.build(mat)), pelvisTail = put(body, tb.build(mat));
  const L1 = 0.88, L2 = 1.08;
  const legs = [1, -1].map((s) => walkerLeg(group, pal, mat,
    { hip: [s * 0.58, hipY - 0.12, 0], home: [s * 0.72, 0.2, 0.16], L1, L2, bend: [0, 0, -1] }, {
      upper: (u) => { u.box('K', 0.2, L1, 0.22, 0, -L1 / 2, 0).lathe('S', LIMB(0.36, 0.22, 0.84), 10, 0, 0.04, 0, Math.PI, 0, 0, 0.76, 1.05); for (const y of [-0.14, -0.34, -0.54]) u.box('SD', 0.48, 0.07, 0.5 - Math.abs(y + 0.34) * 0.6, 0, y, 0.06); u.box('SL', 0.3, 0.4, 0.06, 0, -0.36, -0.36).axle('K', 0.16, 0.5, 8, 0, -L1, 0).axle('L', 0.09, 0.54, 6, 0, -L1, 0); return u; },
      lower: (u) => { u.lathe('S', LIMB(0.19, 0.14, L2), 8, 0, 0, 0, Math.PI); for (const y of [-0.24, -0.46, -0.68, -0.9]) u.box('SD', 0.28, 0.07, 0.32, 0, y, 0); piston(u, 0, -0.5, -0.22, 0.6); return u; },
      foot: (u) => nails(u.rbox('S', 0.52, 0.24, 0.92, 0, -0.07, 0.14, 0.08).box('SL', 0.44, 0.1, 0.5, 0, -0.14, 0.26)
        .box('SD', 0.54, 0.06, 0.12, 0, 0.04, 0.0).cyl('K', 0.11, 0.11, 0.4, 8, 0, 0.04, 0, 0, 0, H), 0.62, -0.1, 0.42),
    }));
  return { group, hipY, seatCap: 0.22, kind: 'walker', body, pelvisTail, walker: { legs, stepLen: 0.8, stepHeight: 0.36, stepTime: 0.16, gait: [[0], [1]] } };
}

// Lobster / Picnic Table: four pointed shell legs splayed directly from a single unified carapace / tabletop apron under the core.
function legs_quad(pal, mat) {
  const group = new THREE.Group();
  const hipY = 2.28, hy = 1.54, seatCap = 0.1;
  const b = nb(pal);
  b.cyl(hz() ? 'P' : 'S', 0.6, 0.74, 0.76, 8, 0, hipY - 0.36, 0);
  b.cyl('SD', 0.78, 0.78, 0.08, 8, 0, hy - 0.08, 0);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; bolts(b, [[Math.cos(a) * 0.66, hy + 0.06, Math.sin(a) * 0.66]]); }
  if (hz()) {
    b.cyl('K', 0.42, 0.5, 0.2, 10, 0, hipY + 0.06, 0);
    b.torus('L', 0.46, 0.04, 0, hipY + 0.14, 0);
    b.gbox('G', 1.8, 0.3, 0.06, 0.04, 0, hipY - 0.32, 0.76);
  } else {
    b.cyl('wood', 0.64, 0.68, 0.12, 8, 0, hipY - 0.04, 0);
    b.cyl('SD', 0.4, 0.46, 0.12, 10, 0, hipY + 0.05, 0);
  }
  const tb = nb(pal);
  for (let i = 0; i < 4; i++) tb.cbox(i % 2 ? 'SD' : 'S', 0.84 - i * 0.12, 0.15, 0.34, 0, hy - 0.06 - i * 0.08, -0.84 - i * 0.25, 0.04, -0.26);
  tb.flex(0.3);
  for (const a of [-0.7, -0.35, 0, 0.35, 0.7]) tb.box(a ? 'SD' : 'S', 0.28, 0.055, 0.56, Math.sin(a) * 0.48, hy - 0.38, -1.84 - Math.cos(a) * 0.22, -0.28, -a, 0);
  tb.flex(0);
  const body = put(group, b.build(mat)), pelvisTail = put(body, tb.build(mat));
  const L1 = 0.82, L2 = 1.02;
  const legs = [];
  for (const sz of [1, -1]) for (const sx of [1, -1]) {
    legs.push(walkerLeg(group, pal, mat,
      { hip: [sx * 0.52, hy - 0.06, sz * 0.48], home: [sx * 1.38, 0.16, sz * 1.14], L1, L2, bend: [sx * 0.94, -0.44, sz * 0.46] }, {
        upper: (u) => { u.box('K', 0.18, L1, 0.18, 0, -L1 / 2, 0).rbox('S', 0.34, L1 * 0.76, 0.38, 0, -L1 * 0.5, 0.04, 0.07); for (const k of [0.26, 0.5, 0.74]) u.box('SD', 0.36, 0.06, 0.4, 0, -L1 * k, 0.04); for (const k of [0.38, 0.62]) u.cone('SD', 0.05, 0.13, 4, 0, -L1 * k, 0.28, H); piston(u, 0, -L1 * 0.5, -0.18, 0.48); u.axle('K', 0.15, 0.42, 8, 0, 0, 0).axle('K', 0.14, 0.4, 8, 0, -L1, 0).axle('L', 0.08, 0.44, 6, 0, -L1, 0); return u; },
        lower: (u) => u.tbox('S', 0.11, L2, 0.16, 2.2, 1.85, 0, -L2 / 2, 0).tbox('SD', 0.14, L2 * 0.3, 0.19, 1.5, 1.35, 0, -L2 * 0.82, 0)
          .box('SD', 0.26, 0.055, 0.32, 0, -L2 * 0.16, 0).box('SD', 0.21, 0.055, 0.26, 0, -L2 * 0.42, 0),
        foot: (u) => u.cone('nail', 0.14, 0.34, 6, 0, -0.02, 0, Math.PI).cyl('K', 0.12, 0.12, 0.1, 6, 0, 0.14, 0),
      }));
  }
  return { group, hipY, seatCap, kind: 'walker', body, pelvisTail, walker: { legs, stepLen: 0.6, stepHeight: 0.2, stepTime: 0.18, gait: [[0, 3], [1, 2]], bobK: 1.4, swayK: 0.7, rock: 0.05 } };
}

// Newt: six splayed legs with webbed feet and a long tail attached directly to a single unified amphibian belly under the core.
function legs_hex(pal, mat) {
  const group = new THREE.Group();
  const hipY = 2.08, hy = 1.54, seatCap = 0.12;
  const b = nb(pal);
  b.lathe(hz() ? 'P' : 'S', [[0, 0], [0.44, 0.05], [0.54, 0.28], [0.5, 0.56], [0.44, 0.74], [0, 0.78]], 14, 0, hy - 0.2, -0.08, 0, 0, 0, 1.04, 1.96);
  b.rbox('SL', 0.8, 0.14, 1.84, 0, hy - 0.22, -0.08, 0.06);
  for (let i = 0; i < 6; i++) b.ball(hz() ? 'PD' : 'broth', 0.08, 0, (pr(i) - 0.5) * 0.56, hipY - 0.24, -0.9 + i * 0.32, 1, 0.4, 1);
  if (hz()) {
    b.cyl('K', 0.4, 0.46, 0.2, 10, 0, hipY + 0.06, 0);
    b.torus('L', 0.44, 0.04, 0, hipY + 0.14, 0);
    b.sym((s) => b.gbox('G', 1.6, 0.04, 0.08, 1.24, s * 0.52, hy + 0.04, -0.08));
  } else {
    b.cyl('SD', 0.38, 0.44, 0.12, 10, 0, hipY + 0.05, 0);
  }
  const tb = nb(pal);
  for (let i = 0; i < 5; i++) { const r = 0.25 - i * 0.042; tb.flex(0.1 + i * 0.14); tb.cyl(i % 2 ? 'SD' : 'S', r * 0.8, r, 0.5, 6, Math.sin(i * 0.9) * 0.16, hy - 0.04 - i * 0.04, -1.32 - i * 0.4, H + 0.04); }
  tb.flex(0);
  const body = put(group, b.build(mat)), pelvisTail = put(body, tb.build(mat));
  const L1 = 0.84, L2 = 0.98;
  const legs = [];
  for (const sz of [1, 0, -1]) for (const sx of [1, -1]) {
    legs.push(walkerLeg(group, pal, mat,
      { hip: [sx * 0.52, hy - 0.06, sz * 0.78 - 0.06], home: [sx * 1.36, 0.16, sz * 1.22 - 0.06], L1, L2, bend: [sx * 0.94, -0.42, sz * 0.4] }, {
        upper: (u) => { u.rbox('S', 0.28, L1, 0.32, 0, -L1 / 2, 0, 0.06).box('SD', 0.3, 0.06, 0.34, 0, -L1 * 0.3, 0).box('SD', 0.3, 0.06, 0.34, 0, -L1 * 0.62, 0).axle('K', 0.14, 0.38, 8, 0, 0, 0).axle('K', 0.13, 0.36, 8, 0, -L1, 0); return u; },
        lower: (u) => u.tbox('S', 0.14, L2, 0.18, 1.65, 1.45, 0, -L2 / 2, 0).box('SD', 0.23, 0.055, 0.27, 0, -L2 * 0.2, 0).box('SL', 0.09, L2 * 0.48, 0.055, 0, -L2 * 0.5, -0.12),
        foot: (u) => { u.cyl('S', 0.14, 0.2, 0.16, 6, 0, -0.04, 0); for (const a of [-0.7, 0, 0.7]) u.box('SL', 0.12, 0.06, 0.36, Math.sin(a) * 0.2 * sx, -0.1, Math.cos(a) * 0.2 * (sz || 1), 0, a * sx * (sz || 1), 0); return u; },
      }));
  }
  return { group, hipY, seatCap, kind: 'walker', body, pelvisTail, walker: { legs, stepLen: 0.4, stepHeight: 0.16, stepTime: 0.11, gait: [[0, 3, 4], [1, 2, 5]], lag: 0.5, yawK: 2.0, bobK: 0.5 } };
}

// Baguette loaves on cheese wheels (cozy) / tracked hull (war layer).
function legs_tread(pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.9, seatCap = 0.16;
  const b = nb(pal);
  b.rbox('SL', 1.44, 0.48, 2.2, 0, 0.68, 0, 0.1);
  b.rbox('S', 1.32, 0.42, 1.78, 0, 1.08, -0.04, 0.09);
  b.rbox(hz() ? 'P' : 'woodD', 1.14, 0.48, 1.36, 0, 1.5, -0.02, 0.1);
  for (const z of [-0.5, 0.1, 0.6]) b.box('SD', 1.34, 0.05, 0.08, 0, 1.28, z);
  if (hz()) {
    b.cyl('K', 0.44, 0.52, 0.2, 10, 0, hipY - 0.02, 0);
    b.torus('L', 0.48, 0.04, 0, hipY + 0.04, 0);
  } else {
    b.rbox('wood', 1.2, 0.08, 1.42, 0, 1.72, -0.02, 0.03);
    b.cyl('woodD', 0.42, 0.48, 0.14, 10, 0, hipY - 0.02, 0);
    b.torus('cream', 0.45, 0.035, 0, hipY + 0.03, 0);
  }
  b.cone('S', 0.2, 0.6, 6, 0, 0.74, -1.36, -1.8);
  b.tbox('S', 1.08, 0.32, 0.32, 0.9, 0.4, 0, 0.64, 1.18);
  b.gbox('G', 1.6, 0.16, 0.08, 0.04, 0.36, 0.7, 1.34);
  b.gbox('G', 1.6, 0.16, 0.08, 0.04, -0.36, 0.7, 1.34);
  b.box('L', 0.84, 0.2, 0.2, 0, 0.74, -1.14); b.cyl('K', 0.07, 0.07, 0.5, 6, 0.32, 0.94, -1.2, 0.4); b.cyl('K', 0.07, 0.07, 0.5, 6, -0.32, 0.94, -1.2, 0.4);
  b.sym((s) => {
    if (hz()) {
      b.box('K', 0.6, 0.54, 2.58, s * 1.08, 0.38, 0);
      b.tbox('K', 0.6, 0.22, 2.58, 1, 0.86, s * 1.08, 0.74, 0);
      b.rbox('P', 0.66, 0.15, 2.08, s * 1.08, 0.92, 0, 0.04);
      b.box('B', 0.68, 0.16, 0.42, s * 1.08, 0.92, 0.88);
      for (let i = -3; i <= 3; i++) bolts(b, [[s * 1.42, 0.9, i * 0.3]]);
      b.box('W', 0.04, 0.12, 0.5, s * 1.42, 0.66, -0.7);
    } else {
      b.rbox('crust', 0.66, 0.48, 2.58, s * 1.08, 0.52, 0, 0.12);
      b.rbox('toast', 0.54, 0.28, 2.38, s * 1.08, 0.84, 0, 0.1);
      for (let i = -2; i <= 2; i++) b.box('crust', 0.5, 0.05, 0.1, s * 1.08, 1.0, i * 0.44, 0, 0.5, 0);
      b.at(s * 1.08, 0, 0); seeds(b, 0.42, 2.04, 1.01, 8, s * 5 + 3); b.at();
    }
    for (let i = -2; i <= 2; i++) { b.axle('cheese', 0.25, 0.7, 10, s * 1.08, 0.27, i * 0.54); b.axle(hz() ? 'K' : 'crust', 0.085, 0.74, 6, s * 1.08, 0.27, i * 0.54); if (!hz()) b.box('crust', 0.72, 0.07, 0.07, s * 1.08, 0.35, i * 0.54 + 0.08); }
    b.axle(hz() ? 'M' : 'cheese', 0.32, 0.72, 10, s * 1.08, 0.36, 1.24);
    b.axle(hz() ? 'M' : 'cheese', 0.32, 0.72, 10, s * 1.08, 0.36, -1.24);
    b.axle('K', 0.11, 0.76, 6, s * 1.08, 0.36, 1.24); b.axle('K', 0.11, 0.76, 6, s * 1.08, 0.36, -1.24);
  });
  const body = put(group, b.build(mat));
  const cleats = [];
  const spacing = 0.26, n = 9;
  for (const s of [1, -1]) {
    const cb = nb(pal);
    cb.ao = 0;
    for (let i = 0; i < n; i++) {
      if (hz()) cb.box('M', 0.74, 0.06, 0.1, 0, 0, (i - (n - 1) / 2) * spacing);
      cb.box(hz() ? 'M' : 'crust', 0.74, 0.06, 0.1, 0, -0.94, (i - (n - 1) / 2) * spacing);
    }
    const c = put(group, cb.build(mat), s * 1.08, 0.98, 0);
    cleats.push({ node: c, side: s, phase: 0 });
  }
  return { group, hipY, seatCap, kind: 'tread', body, tread: { cleats, spacing } };
}

// Four frosted donuts (cozy) / armoured wheels (war layer).
function legs_wheel(pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.92, seatCap = 0.16;
  const b = nb(pal);
  b.rbox('SL', 1.2, 0.38, 2.2, 0, 0.74, 0, 0.1);
  b.rbox('S', 1.3, 0.36, 1.56, 0, 1.06, -0.06, 0.09);
  b.rbox(hz() ? 'P' : 'cake', 1.12, 0.48, 1.28, 0, 1.48, -0.04, 0.1);
  b.tbox('S', 1.1, 0.3, 0.5, 0.8, 0.3, 0, 0.78, 1.2);
  if (hz()) {
    b.cyl('K', 0.42, 0.5, 0.2, 10, 0, hipY - 0.02, 0);
    b.torus('L', 0.46, 0.04, 0, hipY + 0.04, 0);
  } else {
    b.rbox('icing', 1.18, 0.09, 1.34, 0, 1.72, -0.04, 0.04);
    b.cyl('woodD', 0.4, 0.46, 0.14, 10, 0, hipY - 0.02, 0);
    b.torus('cream', 0.43, 0.035, 0, hipY + 0.03, 0);
  }
  b.gbox('G', 1.7, 0.2, 0.08, 0.04, 0.36, 0.8, 1.44); b.gbox('G', 1.7, 0.2, 0.08, 0.04, -0.36, 0.8, 1.44);
  b.gbox('R', 1.6, 0.16, 0.08, 0.04, 0.4, 0.82, -1.12); b.gbox('R', 1.6, 0.16, 0.08, 0.04, -0.4, 0.82, -1.12);
  b.cone('S', 0.16, 0.6, 6, 0, 0.9, -1.3, -1.7);
  for (const z of [0.82, -0.82]) { b.axle('K', 0.1, 2.3, 8, 0, 0.6, z); b.sym((s) => { piston(b, s * 0.7, 0.78, z, 0.44, 0, s * 0.5); b.rbox('S', 0.3, 0.09, 0.84, s * 1.12, 1.18, z, 0.04); }); }
  for (const z of [-0.4, 0.2]) b.box('SD', 1.32, 0.05, 0.08, 0, 1.24, z);
  const body = put(group, b.build(mat));
  const wheels = [];
  for (const z of [0.82, -0.82]) for (const s of [1, -1]) {
    const wb = nb(pal);
    wb.ao = 0.12;
    if (hz()) {
      wb.torus('K', 0.42, 0.2, 0, 0, 0, 0, H, 0, 14); wb.axle('L', 0.3, 0.3, 10); wb.axle('PD', 0.14, 0.4, 8);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; wb.box('K', 0.42, 0.1, 0.16, 0, Math.cos(a) * 0.6, Math.sin(a) * 0.6, a, 0, 0); bolts(wb, [[s * 0.16, Math.cos(a) * 0.2, Math.sin(a) * 0.2]]); }
    } else {
      wb.torus('cake', 0.42, 0.2, 0, 0, 0, 0, H, 0, 14);
      wb.torus('icing', 0.42, 0.16, s * 0.07, 0, 0, 0, H, 0, 14);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + pr(i); wb.box(['seed', 'butter', 'leaf', 'tomato'][i % 4], 0.05, 0.12, 0.05, s * 0.22, Math.cos(a) * 0.42, Math.sin(a) * 0.42, a + pr(i) * 2, 0, 0); }
      wb.axle('woodD', 0.1, 0.3, 6);
    }
    wheels.push(put(group, wb.build(mat), s * 1.12, 0.62, z));
  }
  return { group, hipY, seatCap, kind: 'wheel', body, wheel: { nodes: wheels, r: 0.62 } };
}

// A floating stack of pancakes (cozy) / ground-effect skirt (war layer).
function legs_hover(pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.62, seatCap = 0.18;
  const float = node(group);
  const b = nb(pal);
  for (let i = 0; i < 5; i++) {
    const r0 = 1.24 - i * 0.095, r1 = 1.3 - i * 0.095, py = 0.4 + i * 0.24;
    b.cyl('cake', r0, r1, 0.21, 16, (i % 2 ? 0.04 : -0.03), py, (i % 2 ? -0.03 : 0.03));
    b.cyl('syrup', r0 - 0.04, r0 - 0.04, 0.04, 16, 0, py + 0.12, 0);
    if (hz()) for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + i; bolts(b, [[Math.cos(a) * (r1 - 0.02), py, Math.sin(a) * (r1 - 0.02)]]); }
  }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3, h = 0.28 + pr(i) * 0.42, r = 1.02 + pr(i + 4) * 0.08; b.box('syrup', 0.15, h, 0.09, Math.cos(a) * r, 1.18 - h / 2, Math.sin(a) * r, 0, -a + H, 0); }
  b.cyl('syrup', 0.72, 0.86, 0.05, 14, 0, 1.48, 0);
  lit(b, 'butter', 2.2, 0.36, 0.11, 0.36, 0.48, 1.08, 0.52, 0, 0.5, 0);
  if (!hz()) { b.ball('berry', 0.13, 0, -0.52, 1.12, 0.48); b.ball('berry', 0.11, 0, -0.66, 1.1, 0.28); b.ball('cherry', 0.13, 0, 0.32, 1.12, -0.68); }
  if (hz()) {
    b.cyl('K', 0.42, 0.52, 0.22, 12, 0, hipY - 0.06, 0);
    b.torus('L', 0.46, 0.04, 0, hipY + 0.02, 0);
  } else {
    b.cyl('woodD', 0.44, 0.54, 0.16, 12, 0, hipY - 0.06, 0);
    b.torus('cream', 0.48, 0.038, 0, hipY, 0, H, 0, 0, 14);
  }
  b.tbox('S', 0.1, 0.5, 0.7, 1, 0.4, 0, 1.16, -0.96); b.box('SD', 0.12, 0.08, 0.5, 0, 1.06, -0.96);
  b.sym((s) => { b.cyl('K', 0.38, 0.38, 0.28, 10, s * 1.28, 0.54, -0.52); b.torus('L', 0.38, 0.04, s * 1.28, 0.68, -0.52); b.rbox('S', 0.48, 0.12, 0.4, s * 0.96, 0.68, -0.48, 0.04); });
  b.gcyl('G', 1.5, 1.1, 1.14, 0.06, 14, 0, 0.27, 0);
  put(float, b.build(mat));
  const fans = [1, -1].map((s) => {
    const fb = nb(pal);
    fb.ao = 0;
    fb.box('L', 0.54, 0.04, 0.12).box('L', 0.12, 0.04, 0.54).cyl('K', 0.08, 0.08, 0.08, 6);
    return put(float, fb.build(mat), s * 1.28, 0.7, -0.52);
  });
  return { group, hipY, seatCap, kind: 'hover', mount: 'deck', body: float, hover: { float, fans } };
}

// =====================================================================
// CORES: the food shell. The head mounts at the front, like an animal's.
// =====================================================================
const waist = (b, r = 0.4) => {
  if (!hz()) {
    b.lathe('woodD', [[0, 0], [r * 0.72, 0.01], [r * 0.74, 0.05], [r * 0.46, 0.12], [r * 0.6, 0.22]], 14, 0, 0.32, 0);
    b.torus('wood', r * 0.7, 0.024, 0, 0.35, 0);
    return b;
  }
  b.cyl('K', r, r + 0.06, 0.22, 10, 0, 0.1, 0).torus('L', r + 0.04, 0.035, 0, 0.2, 0);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.box(i % 5 === 0 ? 'L' : 'K', 0.07, 0.08, 0.07, Math.cos(a) * (r + 0.07), 0.07, Math.sin(a) * (r + 0.07), 0, -a, 0); }
  return b;
};
function belly(b, w, d, y = 0.42) {
  if (!hz()) {
    const pw = w * 1.08, pd = d * 1.08;
    b.lathe('woodD', [[0.24, 0], [0.42, 0.05], [0.5, 0.13], [0.48, 0.18], [0, 0.18]], 16, 0, 0.52, 0, 0, 0, 0, pw, pd);
    b.lathe('wood', [[0.42, 0], [0.505, 0.03], [0.49, 0.07], [0, 0.07]], 16, 0, 0.63, 0, 0, 0, 0, pw, pd);
    b.lathe('cream', [[0.4, 0], [0.485, 0.025], [0.46, 0.05], [0, 0.05]], 16, 0, 0.675, 0, 0, 0, 0, pw, pd);
    return;
  }
  b.lathe('SL', [[0.3, -0.25], [0.46, -0.16], [0.5, 0], [0.48, 0.14], [0.36, 0.25], [0, 0.26]], 12, 0, y, 0, 0, 0, 0, w, d);
  for (const yy of [-0.11, 0.07]) b.lathe('SD', [[0.47, 0], [0.5, 0.015], [0.47, 0.03]], 12, 0, y + yy, 0, 0, 0, 0, w * 1.02, d * 1.02);
  b.box('L', 0.08, 0.08, 0.05, 0, y - 0.02, d * 0.5); b.sym((s) => b.box('SD', 0.05, 0.3, 0.05, s * w * 0.3, y, d * 0.43));
  for (let i = 0; i < 3; i++) b.box('S', w * 0.7, 0.03, 0.05, 0, y - 0.12 + i * 0.12, d / 2 + 0.01);
  b.sym((s) => {
    const x = s * (w / 2 + 0.01);
    b.box('S', 0.06, 0.4, d * 0.7, x, y, 0);
    for (let i = 0; i < 3; i++) b.box('W', 0.03, 0.05, 0.1 + i * 0.05, x + s * 0.03, y + 0.1 - i * 0.07, d * 0.18);
    b.box('K', 0.04, 0.14, 0.14, x + s * 0.03, y - 0.02, -d * 0.2); b.gbox('R', 1.8, 0.03, 0.05, 0.05, x + s * 0.05, y - 0.02, -d * 0.2);
    b.cyl('K', 0.03, 0.03, 0.4, 5, x + s * 0.05, y - 0.26, -d * 0.1, 0.5);
    bolts(b, [[x + s * 0.03, y + 0.16, d * 0.32], [x + s * 0.03, y - 0.16, d * 0.32], [x + s * 0.03, y + 0.16, -d * 0.32]]);
  });
  // hip lamps and a belt
  b.box('K', w + 0.04, 0.06, d + 0.04, 0, y - 0.2, 0);
  b.box('W', 0.16, 0.1, 0.05, 0, y - 0.2, d / 2 + 0.03);
}

// Toast Tortoise: a sandwich for a shell.
function core_std(pal, mat) {
  const b = nb(pal);
  waist(b); belly(b, 1.3, 1.1);
  b.rbox('crust', 1.86, 0.3, 1.6, 0, 0.82, 0, 0.09);
  b.box('toast', 1.7, 0.04, 1.44, 0, 0.66, 0);
  b.box('lettuce', 1.9, 0.08, 1.64, 0, 1.01, 0); frill(b, 'lettuce', 1.96, 1.7, 1.0, 22);
  b.box('tomato', 1.74, 0.1, 1.48, 0, 1.1, 0);
  for (const [x, z] of [[0.96, 0.3], [-0.96, -0.4], [0.2, 0.82], [-0.5, -0.82]]) b.cyl('tomato', 0.3, 0.3, 0.08, 10, x, 1.1, z);
  b.box('cheese', 1.7, 0.05, 1.7, 0, 1.18, 0, 0, 0.3, 0); drips(b, 'cheese', 1.86, 1.6, 1.18, 7, 2);
  if (!hz()) for (let i = 0; i < 3; i++) b.box('meat', 1.9, 0.05, 0.3, 0, 1.22, -0.5 + i * 0.5, 0, 0, (i - 1) * 0.04);
  b.rbox('crust', 1.86, 0.38, 1.6, 0, 1.43, 0, 0.12);
  shellTop(b, 1.56, 1.3, 1.62);
  lit(b, 'butter', 2.2, 0.5, 0.12, 0.5, 0.1, 1.74, -0.1, 0, 0.4, 0);
  if (!hz()) { b.box('butter', 0.3, 0.03, 0.7, 0.3, 1.69, 0.1, 0, 0.4, 0); b.box('butter', 0.1, 0.2, 0.05, 0.6, 1.56, 0.81); }
  if (hz()) { b.box('K', 0.6, 0.16, 0.04, 0, 0.84, 0.81); b.gbox('G', 2.0, 0.5, 0.1, 0.05, 0, 0.84, 0.82); }
  b.sym((s) => { bolts(b, [[s * 0.8, 0.84, 0.81], [s * 0.8, 1.44, 0.81], [s * 0.8, 0.84, -0.81], [s * 0.8, 1.44, -0.81]], hz() ? 'L' : 'crust'); if (hz()) { vents(b, s * 0.94, 0.9, 0, 2, s, 0.5); b.axle('L', 0.26, 0.08, 8, s * 1.0, 1.0, 0); } });
  if (hz()) { b.box('K', 0.9, 0.3, 0.1, 0, 1.0, -0.82); for (let i = -1; i <= 1; i++) b.box('L', 0.2, 0.2, 0.06, i * 0.28, 1.0, -0.88); b.axle('K', 0.2, 2.16, 8, 0, 1.0, 0); }
  return { group: b.build(mat), shoulderX: 1.18, shoulderY: 1.0, head: [0, 0.98, 0.84], back: [0, 0.82, -0.84] };
}

// Sushi Seal: a maki roll under a slab of salmon.
function core_light(pal, mat) {
  const b = nb(pal);
  waist(b, 0.34); belly(b, 0.9, 0.84, 0.4);
  b.tube('rice', 0.6, 1.62, 14, 0, 0.98, 0);
  b.tube('nori', 0.66, 1.2, 14, 0, 0.98, 0);
  for (const z of [-0.5, 0.5]) b.tube(hz() ? 'L' : 'nori', 0.675, 0.05, 14, 0, 0.98, z);
  b.tube('salmon', 0.22, 1.66, 8, 0.12, 1.06, 0); b.tube('lettuce', 0.14, 1.66, 8, -0.2, 0.9, 0); b.tube('cheese', 0.1, 1.66, 6, 0.1, 0.76, 0);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.box('seed', 0.06, 0.06, 0.04, Math.cos(a) * 0.46, 0.98 + Math.sin(a) * 0.46, 0.82); }
  b.rbox('salmon', 0.9, 0.22, 1.5, 0, 1.7, 0, 0.09);
  for (let i = -3; i <= 3; i++) b.box(hz() ? 'PD' : 'rice', 0.92, 0.03, 0.05, 0, 1.79, i * 0.2, 0, 0.5, 0);
  if (!hz()) { b.ball('lettuce', 0.16, 0, 0.34, 1.86, 0.4, 1, 0.5, 1.2); for (let i = 0; i < 5; i++) b.ball('tomato', 0.06, 0, -0.2 + pr(i) * 0.3, 1.84, -0.4 + pr(i + 3) * 0.3); }
  b.sym((s) => { if (hz()) { b.gbox('G', 1.6, 0.05, 0.14, 0.9, s * 0.66, 1.0, 0); b.axle('L', 0.22, 0.08, 8, s * 0.86, 0.98, 0); } b.tbox('S', 0.06, 0.5, 0.5, 1, 0.3, s * 0.3, 1.6, -0.86, -0.5); });
  if (hz()) b.axle('K', 0.16, 1.8, 8, 0, 0.98, 0);
  return { group: b.build(mat), shoulderX: 0.98, shoulderY: 0.98, head: [0, 0.96, 0.84], back: [0, 0.7, -0.86] };
}

// Banquet Shell: a triple-decker held together with an olive pick.
function core_heavy(pal, mat) {
  const b = nb(pal);
  waist(b, 0.5); belly(b, 1.6, 1.3, 0.44);
  let y = 0.72;
  for (let i = 0; i < 3; i++) {
    const w = 2.14 - i * 0.14, d = 1.7 - i * 0.12;
    b.rbox('crust', w, 0.26, d, 0, y + 0.13, 0, 0.08); b.box('toast', w - 0.2, 0.03, d - 0.2, 0, y + 0.27, 0);
    b.sym((s) => bolts(b, [[s * (w / 2 - 0.12), y + 0.13, d / 2 + 0.01], [s * (w / 2 - 0.12), y + 0.13, -d / 2 - 0.01]], hz() ? 'L' : 'toast'));
    y += 0.26;
    if (i < 2) {
      b.box('lettuce', w + 0.04, 0.07, d + 0.04, 0, y + 0.04, 0); frill(b, 'lettuce', w + 0.1, d + 0.1, y + 0.03, 22);
      b.box(i ? 'cheese' : 'tomato', w - 0.1, 0.1, d - 0.1, 0, y + 0.13, 0, 0, i ? 0.25 : 0, 0);
      if (i) drips(b, 'cheese', w, d, y + 0.12, 8, 5); else for (let k = 0; k < 3; k++) b.box('meat', w + 0.06, 0.05, 0.3, 0, y + 0.19, -0.5 + k * 0.5);
      y += 0.2;
    }
  }
  shellTop(b, 1.66, 1.3, y, 3, 2);
  if (!hz()) b.deco(true);
  b.cyl('pick', 0.04, 0.04, 0.9, 5, 0, y + 0.4, 0);
  if (hz()) { b.gball('G', 2.6, 0.12, 0, 0, y + 0.9, 0); b.cyl('L', 0.14, 0.2, 0.2, 8, 0, y + 0.14, 0); }
  else { b.ball('olive', 0.2, 0, 0, y + 0.22, 0); b.box('tomato', 0.06, 0.06, 0.06, 0, y + 0.22, 0.18); b.box('tomato', 0.34, 0.22, 0.03, 0.18, y + 0.72, 0); b.box('cream', 0.34, 0.04, 0.035, 0.18, y + 0.72, 0); b.deco(false); }
  if (hz()) {
    b.box('K', 1.2, 0.2, 0.04, 0, 0.86, 1.07); b.gbox('G', 2.0, 0.3, 0.1, 0.05, 0.36, 0.86, 1.08); b.gbox('G', 2.0, 0.3, 0.1, 0.05, -0.36, 0.86, 1.08);
    for (let i = -2; i <= 2; i++) b.box('W', 0.14, 0.1, 0.04, i * 0.22, 1.3, 0.99, 0, 0, 0.5);
    b.sym((s) => { vents(b, s * 1.08, 1.0, -0.2, 2, s, 0.6); b.axle('L', 0.3, 0.08, 8, s * 1.3, 1.2, 0); b.cyl('K', 0.1, 0.1, 0.5, 6, s * 0.7, y + 0.2, -0.6); b.cyl('L', 0.12, 0.12, 0.06, 6, s * 0.7, y + 0.46, -0.6); });
    b.axle('K', 0.24, 2.9, 8, 0, 1.2, 0);
  }
  return { group: b.build(mat), shoulderX: 1.5, shoulderY: 1.2, head: [0, 1.04, 0.96], back: [0, 0.98, -0.92] };
}

// Cauldron Newt: a hotpot of noodles and broth.
function core_reactor(pal, mat) {
  const b = nb(pal);
  waist(b); belly(b, 1.2, 1.0, 0.38);
  b.cyl('pot', 1.0, 0.8, 0.95, 14, 0, 1.06, 0);
  b.cyl(hz() ? 'L' : 'pot', 1.02, 1.0, 0.08, 14, 0, 1.3, 0); b.cyl(hz() ? 'L' : 'pot', 0.86, 0.84, 0.08, 14, 0, 0.74, 0);
  b.torus(hz() ? 'L' : 'pot', 1.0, 0.09, 0, 1.54, 0);
  b.gcyl(hz() ? 'G' : 'broth', hz() ? 2.6 : 1.5, 0.92, 0.92, 0.06, 14, 0, 1.54, 0);
  if (!hz()) b.deco(true);
  b.sym((s) => { b.box(hz() ? 'L' : 'pot', 0.3, 0.14, 0.5, s * 1.1, 1.36, -0.3); b.box(hz() ? 'L' : 'pot', 0.1, 0.3, 0.14, s * 1.2, 1.24, -0.5); b.box(hz() ? 'L' : 'pot', 0.1, 0.3, 0.14, s * 1.2, 1.24, -0.1); });
  b.deco(false);
  if (hz()) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; bolts(b, [[Math.cos(a) * 1.0, 1.3, Math.sin(a) * 1.0]]); }
  if (hz()) {
    for (let i = 0; i < 4; i++) { const a = i * H + 0.78; b.cyl('L', 0.1, 0.1, 0.7, 6, Math.cos(a) * 0.5, 1.8, Math.sin(a) * 0.5); b.gcyl('G', 2.4, 0.11, 0.11, 0.1, 6, Math.cos(a) * 0.5, 2.1, Math.sin(a) * 0.5); b.torus('K', 0.12, 0.03, Math.cos(a) * 0.5, 1.7, Math.sin(a) * 0.5); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.gbox('G', 1.6, 0.12, 0.3, 0.05, Math.cos(a) * 0.94, 1.0, Math.sin(a) * 0.94, 0, -a + H, 0); }
    b.gball('G', 2.8, 0.26, 1, 0, 1.7, 0);
    b.gbox('G', 1.8, 0.4, 0.08, 0.05, 0, 0.96, 0.92);
    b.axle('K', 0.2, 2.1, 8, 0, 1.1, 0);
  } else {
    b.ball('broth', 0.5, 1, 0, 1.52, 0, 1.76, 0.14, 1.76);
    b.deco(true);
    /* Central mound of tangled udon/ramen noodles in the middle of the cauldron, plus one playful rim-draped loop */
    for (const [x, z, r, ry, lift] of [[0.08, 0.06, 0.24, 0.4, 0], [-0.1, -0.06, 0.26, 1.3, 0.02], [0.02, -0.14, 0.21, 2.2, 0.04], [-0.08, 0.12, 0.2, 0.9, 0.05], [0.1, -0.02, 0.17, 2.8, 0.07]]) b.torus('noodle', r, 0.064, x, 1.57 + lift, z, 0.16, ry, 0, 10);
    b.torus('noodle', 0.26, 0.056, 0.94, 1.44, 0.26, 0, 0.3, 0, 10);
    /* Hotpot toppings arranged around the inner cauldron rim, clear of the central noodles */
    b.ball('cream', 0.21, 1, 0.64, 1.61, 0.44, 1.15, 0.48, 0.92); b.ball('butter', 0.11, 0, 0.6, 1.66, 0.41, 1, 0.65, 1);
    b.cyl('cream', 0.19, 0.19, 0.06, 10, -0.66, 1.62, 0.4, 0.24, 0.4, 0.34); b.torus('tomato', 0.18, 0.024, -0.66, 1.625, 0.4, H + 0.24, 0.4, 0.34, 10);
    b.ball('leaf', 0.21, 0, -0.7, 1.63, -0.32, 1.45, 0.38, 0.95); b.ball('leaf', 0.16, 0, -0.58, 1.65, -0.48, 1.2, 0.38, 1.2);
    b.ball('meat', 0.2, 1, 0.64, 1.61, -0.44, 1.1, 0.5, 1.1); b.box('cream', 0.22, 0.025, 0.04, 0.64, 1.69, -0.44, 0, 0.6, 0); b.box('cream', 0.04, 0.025, 0.22, 0.64, 1.69, -0.44, 0, 0.6, 0);
    for (const a of [1.2, 1.55, 1.9]) b.torus('leaf', 0.055, 0.018, Math.cos(a) * 0.72, 1.58, Math.sin(a) * 0.72, H, 0, 0, 8);
    b.cyl('pick', 0.038, 0.038, 1.28, 5, -0.58, 1.84, -0.62, 0.34, 0, 0.52); b.cyl('pick', 0.038, 0.038, 1.28, 5, -0.44, 1.84, -0.68, 0.34, 0, 0.42);
    b.deco(false);
  }
  return { group: b.build(mat), shoulderX: 1.16, shoulderY: 1.1, head: [0, 0.92, 0.9], back: [0, 0.8, -0.96] };
}

// Taco Tiger: a striped body in an overstuffed shell (cozy) / spiked wedge hull (war layer).
function core_taco(pal, mat) {
  const b = nb(pal);
  waist(b, 0.44); belly(b, 1.2, 1.3, 0.4);
  b.rbox('S', 1.16, 0.7, 2.1, 0, 0.92, 0, 0.14);
  for (const z of [-0.94, -0.74, 0.76]) b.box('SD', 1.18, 0.5, 0.08, 0, 1.0, z);
  b.rbox('taco', 1.5, 0.14, 2.0, 0, 0.6, 0, 0.05);
  b.sym((s) => {
    b.rbox('taco', 0.12, 1.2, 2.0, s * 0.86, 1.12, 0, 0.05, 0, 0, s * -0.26);
    b.rbox('taco', 0.12, 0.3, 1.6, s * 1.04, 1.76, 0, 0.05, 0, 0, s * -0.26);
    if (hz()) { for (let i = -2; i <= 2; i++) bolts(b, [[s * 0.98, 1.2, i * 0.4]]); b.gbox('G', 1.6, 0.04, 0.14, 1.2, s * 0.92, 0.9, 0); }
    else for (let i = 0; i < 6; i++) b.box('crust', 0.03, 0.06, 0.06, s * (0.96 + pr(i) * 0.06), 0.9 + pr(i + 2) * 0.7, -0.8 + i * 0.32);
  });
  b.box('meat', 1.3, 0.2, 1.8, 0, 1.36, 0);
  b.box('lettuce', 1.4, 0.14, 1.84, 0, 1.52, 0); frill(b, 'lettuce', 1.5, 1.9, 1.56, 20, 0.24);
  for (let i = 0; i < 7; i++) { const x = (pr(i) - 0.5) * 1.1, z = -0.8 + i * 0.27; if (hz()) b.gbox('R', 2.0, 0.16, 0.12, 0.16, x, 1.68, z); else { b.box(i % 2 ? 'tomato' : 'cheese', 0.18, 0.14, 0.18, x, 1.68, z, 0, pr(i) * 2, 0); b.box('cheese', 0.06, 0.05, 0.5, -x * 0.8, 1.64, z, 0, pr(i + 4) * 3, 0); } }
  if (!hz()) { b.cyl('leaf', 0.24, 0.24, 0.06, 8, 0.3, 1.72, 0.6, 0.3); b.cyl('seed', 0.16, 0.16, 0.07, 8, 0.3, 1.73, 0.6, 0.3); b.ball('cream', 0.26, 1, -0.3, 1.72, -0.2, 1, 0.6, 1); }
  else {
    for (const x of [-0.4, 0, 0.4]) b.cone('nail', 0.12, 0.7, 5, x, 0.7, 1.3, H);
    b.gbox('G', 1.8, 0.4, 0.08, 0.05, 0, 0.74, 1.07);
    b.axle('K', 0.22, 2.4, 8, 0, 1.05, 0);
  }
  return { group: b.build(mat), shoulderX: 1.26, shoulderY: 1.05, head: [0, 0.96, 1.04], back: [0, 0.8, -1.06] };
}

// Berry Bat: a cluster of berries (cozy) / sensor pods (war layer). Very light.
function core_berry(pal, mat) {
  const b = nb(pal);
  waist(b, 0.34); belly(b, 0.86, 0.8, 0.4);
  const pts = [[0, 1.06, 0, 0.62], [0.5, 0.96, 0.2, 0.42], [-0.5, 0.96, 0.2, 0.42], [0.4, 0.96, -0.4, 0.44], [-0.4, 0.96, -0.4, 0.44], [0.26, 1.5, 0.1, 0.4], [-0.26, 1.5, 0.1, 0.4], [0, 1.46, -0.36, 0.42], [0, 1.2, 0.5, 0.36], [0, 1.84, -0.06, 0.3]];
  pts.forEach(([x, y, z, r], i) => {
    b.ball(i % 3 === 1 ? 'berryD' : 'berry', r, 1, x, y, z);
    if (hz()) b.gball('G', 2.4, r * 0.22, 0, x * 1.5, y + r * 0.3, z + r * 0.86);
    else b.box('cream', r * 0.22, r * 0.16, 0.04, x - r * 0.3, y + r * 0.4, z + r * 0.8);
  });
  if (hz()) {
    b.cyl('L', 0.03, 0.03, 0.7, 5, 0, 2.3, -0.06); b.gball('R', 2.4, 0.07, 0, 0, 2.66, -0.06); b.torus('L', 0.66, 0.04, 0, 1.06, 0);
    b.gbox('G', 1.8, 0.3, 0.07, 0.05, 0, 0.74, 0.68);
    b.sym((s) => b.axle('L', 0.2, 0.08, 8, s * 0.84, 1.0, 0));
    b.axle('K', 0.15, 1.8, 8, 0, 1.0, 0);
  }
  else { b.deco(true); b.cyl('woodD', 0.05, 0.05, 0.3, 5, 0, 2.2, -0.06, 0.2); for (const a of [0.4, 2.5, 4.6]) b.ball('leaf', 0.3, 0, Math.cos(a) * 0.3, 2.1, -0.06 + Math.sin(a) * 0.3, 1.3, 0.25, 0.8); b.deco(false); }
  return { group: b.build(mat), shoulderX: 0.98, shoulderY: 1.0, head: [0, 0.96, 0.78], back: [0, 0.7, -0.76] };
}

// Bao Badger: a steamed bun in a bamboo basket (cozy) / pressure boiler (war layer). Runs cool.
function core_bao(pal, mat) {
  const b = nb(pal);
  waist(b, 0.44); belly(b, 1.3, 1.1, 0.4);
  b.cyl('wood', 1.06, 1.06, 0.62, 14, 0, 0.96, 0);
  for (const y of [0.7, 0.96, 1.24]) b.cyl('woodD', 1.09, 1.09, 0.07, 14, 0, y, 0);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; b.box('woodD', 0.04, 0.5, 0.04, Math.cos(a) * 1.07, 0.96, Math.sin(a) * 1.07); }
  b.ball('bun', 0.92, 2, 0, 1.52, 0, 1, 0.72, 1);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.box(hz() ? 'PD' : 'toast', 0.05, 0.05, 0.5, Math.sin(a) * 0.34, 2.06, Math.cos(a) * 0.34, 0.5, a, 0); }
  b.ball(hz() ? 'L' : 'bun', 0.16, 0, 0, 2.18, 0);
  if (hz()) {
    for (const [x, z] of [[0.5, -0.4], [-0.5, -0.4], [0, -0.7]]) { b.cyl('L', 0.1, 0.12, 0.8, 6, x, 2.1, z); b.gcyl('G', 2.2, 0.1, 0.1, 0.06, 6, x, 2.5, z); b.torus('K', 0.13, 0.03, x, 2.2, z); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.gbox('G', 1.5, 0.14, 0.2, 0.05, Math.cos(a) * 1.07, 1.1, Math.sin(a) * 1.07, 0, -a + H, 0); }
    b.cyl('L', 0.2, 0.2, 0.06, 10, 0.6, 1.5, 0.74, H); b.box('R', 0.04, 0.14, 0.03, 0.6, 1.54, 0.78);
    b.gbox('G', 1.8, 0.4, 0.08, 0.05, 0, 0.84, 1.07);
    b.sym((s) => b.axle('L', 0.28, 0.08, 8, s * 1.1, 1.1, 0));
    b.axle('K', 0.22, 2.3, 8, 0, 1.1, 0);
  } else {
    b.sym((s) => { b.box('cheek', 0.16, 0.1, 0.04, s * 0.4, 1.46, 0.8); });
    b.ball('leaf', 0.2, 0, 0.5, 1.3, 0.86, 1.4, 0.4, 0.8); b.ball('cheese', 0.12, 0, -0.56, 1.3, 0.84);
  }
  return { group: b.build(mat), shoulderX: 1.24, shoulderY: 1.1, head: [0, 0.9, 1.0], back: [0, 0.82, -1.04] };
}

// =====================================================================
// HEADS: an animal's head on a short neck, pushed forward out of the shell.
// =====================================================================
function neck(b, r = 0.22, len = 0.5) {
  setNeck(0.12, 0.19, Math.max(0.24, r * 1.25));
  const pd = b.isDeco; b.deco(true);
  b.cyl('S', r * 0.9, r * 1.1, len, 8, 0, 0.1, 0.12, 1.0);
  for (const k of [0.06, 0.2]) b.cyl('SD', r * 1.08, r * 1.08, 0.06, 8, 0, 0.06 + k * 0.5, 0.04 + k * 0.8, 1.0);
  for (let i = 0; i < 3; i++) b.rbox(hz() ? 'PD' : 'SD', r * 0.7, 0.06, 0.1, 0, 0.2 + i * 0.06 + r, -0.02 + i * 0.11, 0.02, 1.0, 0, 0);
  if (hz()) {
    piston(b, r + 0.04, 0.14, 0.14, len * 0.8, 1.0); piston(b, -r - 0.04, 0.14, 0.14, len * 0.8, 1.0);
    // collar clamp with a status light, and a feed hose under the jaw
    b.cyl('PD', r * 1.3, r * 1.3, 0.09, 8, 0, 0.02, 0.0, 1.0); b.gbox('R', 2.2, 0.06, 0.06, 0.05, 0, -0.12, 0.2);
    b.cyl('K', 0.035, 0.035, len, 5, r * 0.5, -0.06, 0.1, 1.0);
  } else {
    // a little collar and bell
    b.cyl('tomato', r * 1.22, r * 1.22, 0.08, 10, 0, 0.02, 0.0, 1.0);
    b.ball('butter', 0.09, 0, 0, -0.16, 0.22); b.box('eye', 0.03, 0.05, 0.03, 0, -0.2, 0.3);
    b.flex(0.4, true); b.box('tomato', 0.12, 0.36, 0.04, r * 0.9, -0.2, 0.06, 0, 0, 0.2); b.box('tomato', 0.1, 0.28, 0.04, r * 0.5, -0.26, 0.1, 0, 0, -0.1); b.flex(0);
  }
  b.deco(pd);
}
// Tortoise
function head_std(pal, mat) {
  const b = nb(pal);
  neck(b);
  b.ball('S', 0.44, 2, 0, 0.3, 0.5, 1, 0.84, 1.14);
  b.box('SL', 0.5, 0.14, 0.5, 0, 0.1, 0.56);
  for (const [x, y, z] of [[0, 0.62, 0.36], [0.18, 0.6, 0.2], [-0.18, 0.6, 0.2], [0, 0.6, 0.06]]) b.box('SD', 0.14, 0.05, 0.12, x, y, z);
  eye(b, 0.27, 0.42, 0.78); eye(b, -0.27, 0.42, 0.78);
  b.box('SD', 0.34, 0.035, 0.05, 0, 0.2, 0.95); b.box('SD', 0.04, 0.06, 0.05, 0.19, 0.22, 0.93); b.box('SD', 0.04, 0.06, 0.05, -0.19, 0.22, 0.93);
  b.box('SD', 0.05, 0.05, 0.04, 0.07, 0.34, 0.98); b.box('SD', 0.05, 0.05, 0.04, -0.07, 0.34, 0.98);
  if (hz()) { b.cyl('L', 0.02, 0.02, 0.5, 5, -0.24, 0.84, 0.3); b.cbox('PD', 0.56, 0.08, 0.5, 0, 0.64, 0.46, 0.03); b.sym((s) => { b.box('PD', 0.06, 0.2, 0.3, s * 0.42, 0.3, 0.44); bolts(b, [[s * 0.44, 0.36, 0.5]]); }); }
  else b.sym((s) => b.box('cheek', 0.1, 0.07, 0.04, s * 0.32, 0.26, 0.86));
  return { group: b.build(mat) };
}
// Bat: big ears that listen for everything.
function head_radar(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  neck(b, 0.18, 0.36);
  b.ball('berry', 0.42, 2, 0, 0.34, 0.42, 1, 0.94, 1);
  b.ball('S', 0.26, 1, 0, 0.26, 0.66, 1.1, 0.8, 0.8);
  eye(b, 0.2, 0.44, 0.8, 0.9); eye(b, -0.2, 0.44, 0.8, 0.9);
  b.box('eye', 0.08, 0.06, 0.05, 0, 0.3, 0.9); b.box('SD', 0.2, 0.03, 0.04, 0, 0.2, 0.86);
  b.sym((s) => {
    b.cone('berry', 0.24, 0.8, 4, s * 0.34, 0.92, 0.3, 0, 0, s * -0.3);
    b.cone(hz() ? 'PD' : 'cheek', 0.14, 0.6, 4, s * 0.34, 0.88, 0.37, 0, 0, s * -0.3);
    b.box('nail', 0.06, 0.1, 0.04, s * 0.08, 0.15, 0.84);
    b.box('berryD', 0.1, 0.08, 0.1, s * 0.3, 0.6, 0.2);
    if (hz()) b.gbox('G', 1.6, 0.04, 0.3, 0.04, s * 0.46, 1.0, 0.36, 0, 0, s * -0.3);
  });
  for (let i = 0; i < 5; i++) b.box('seed', 0.04, 0.04, 0.04, (pr(i) - 0.5) * 0.5, 0.6 + pr(i + 2) * 0.1, 0.3 + pr(i + 5) * 0.2);
  group.add(b.build(mat));
  const d = nb(pal);
  if (hz()) { d.cyl('B', 0.34, 0.1, 0.1, 10, 0, 0, 0.08, 1.15); d.cyl('L', 0.03, 0.03, 0.24, 5, 0, 0.08, 0.18, 1.15); d.box('K', 0.1, 0.1, 0.16, 0, -0.04, -0.04); }
  else { d.cyl('woodD', 0.03, 0.03, 0.24, 5, 0, 0.0, 0); d.ball('leaf', 0.2, 0, 0.2, 0.12, 0, 1.4, 0.3, 0.8); d.ball('leaf', 0.2, 0, -0.2, 0.12, 0, 1.4, 0.3, 0.8); }
  const spin = put(group, d.build(mat), 0, 0.82, 0.36);
  return { group, spin };
}
// Tiger: broad striped skull, fangs.
function head_heavy(pal, mat) {
  const b = nb(pal);
  neck(b, 0.26, 0.4);
  b.rbox('S', 0.86, 0.6, 0.74, 0, 0.34, 0.42, 0.14);
  b.rbox('SL', 0.5, 0.3, 0.36, 0, 0.2, 0.86, 0.07);
  b.box('eye', 0.14, 0.08, 0.06, 0, 0.34, 1.04); b.box('SD', 0.03, 0.12, 0.04, 0, 0.24, 1.05); b.box('SD', 0.3, 0.03, 0.04, 0, 0.16, 1.04);
  eye(b, 0.24, 0.46, 0.8, 1.1); eye(b, -0.24, 0.46, 0.8, 1.1);
  for (const x of [-0.2, 0, 0.2]) b.box('SD', 0.08, 0.07, 0.4, x, 0.65, 0.4);
  b.box('SD', 0.2, 0.07, 0.07, 0, 0.6, 0.76);
  b.sym((s) => {
    b.flex(0.22); b.ball('S', 0.17, 0, s * 0.34, 0.7, 0.24, 1, 1, 0.6); b.ball(hz() ? 'PD' : 'cheek', 0.09, 0, s * 0.34, 0.7, 0.3, 1, 1, 0.6); b.flex(0);
    b.box('SD', 0.06, 0.08, 0.3, s * 0.44, 0.4, 0.4); b.box('SD', 0.06, 0.08, 0.26, s * 0.44, 0.22, 0.44); b.box('SD', 0.06, 0.07, 0.2, s * 0.44, 0.55, 0.36);
    b.cone('nail', 0.06, hz() ? 0.36 : 0.2, 4, s * 0.16, hz() ? -0.06 : 0.02, 0.96, Math.PI);
    b.flex(0.14); for (const y of [0.24, 0.18]) b.box('L', 0.3, 0.015, 0.015, s * 0.38, y, 0.94, 0, s * -0.3, 0); b.flex(0);
    for (let i = 0; i < 3; i++) b.box('SD', 0.03, 0.03, 0.03, s * (0.1 + i * 0.05), 0.24, 1.05);
    if (hz()) { b.cbox('PD', 0.3, 0.1, 0.5, s * 0.3, 0.68, 0.5, 0.03); bolts(b, [[s * 0.44, 0.14, 0.6]]); }
  });
  return { group: b.build(mat) };
}
// Seal: sleek, whiskered, with a tasting monocle.
function head_sniper(pal, mat) {
  const b = nb(pal);
  neck(b);
  b.ball('S', 0.4, 2, 0, 0.32, 0.4, 1, 0.9, 1.1);
  b.ball('SL', 0.24, 1, 0, 0.22, 0.74, 1.2, 0.8, 0.9);
  b.box('eye', 0.12, 0.08, 0.06, 0, 0.3, 0.96); b.box('SD', 0.03, 0.08, 0.04, 0, 0.22, 0.97);
  b.cbox('nori', 0.84, 0.16, 0.5, 0, 0.6, 0.32, 0.05); b.rbox('salmon', 0.5, 0.14, 0.6, 0, 0.74, 0.32, 0.05);
  for (let i = -2; i <= 2; i++) b.box(hz() ? 'PD' : 'rice', 0.52, 0.02, 0.04, 0, 0.815, 0.32 + i * 0.1, 0, 0.5, 0);
  eye(b, -0.22, 0.42, 0.72);
  b.tube('M', 0.15, 0.2, 10, 0.22, 0.42, 0.74); b.tube('L', 0.17, 0.04, 10, 0.22, 0.42, 0.84); b.gtube('G', 2.8, 0.1, 0.05, 10, 0.22, 0.42, 0.85);
  b.box('L', 0.02, 0.3, 0.02, 0.36, 0.26, 0.74); b.tube('L', 0.05, 0.4, 6, 0.36, 0.56, 0.5); b.gtube('R', 2.0, 0.03, 0.03, 6, 0.36, 0.56, 0.71);
  b.sym((s) => { for (const [y, r] of [[0.26, 0.1], [0.2, 0], [0.14, -0.1]]) b.box('L', 0.34, 0.02, 0.02, s * 0.34, y, 0.86, 0, s * -0.4, r * s); for (let i = 0; i < 3; i++) b.box('SD', 0.03, 0.03, 0.03, s * (0.1 + i * 0.05), 0.2 + (i % 2) * 0.04, 0.93); });
  return { group: b.build(mat) };
}
// Newt: wide flat skull with frilled gills.
function head_newt(pal, mat) {
  const b = nb(pal);
  neck(b, 0.2, 0.36);
  b.rbox('S', 0.9, 0.34, 0.9, 0, 0.26, 0.5, 0.12);
  b.rbox('SL', 0.8, 0.12, 0.8, 0, 0.1, 0.52, 0.04);
  b.box('SD', 0.7, 0.03, 0.05, 0, 0.2, 0.96);
  b.sym((s) => {
    b.ball('S', 0.2, 1, s * 0.34, 0.48, 0.66); eye(b, s * 0.34, 0.5, 0.84, 1.1);
    for (let i = 0; i < 3; i++) { b.cyl('noodle', 0.04, 0.06, 0.5, 5, s * (0.5 + i * 0.04), 0.34 + i * 0.12, 0.14 - i * 0.08, 0.4, 0, s * (-0.9 - i * 0.2)); b.ball(hz() ? 'G' : 'broth', 0.07, 0, s * (0.74 + i * 0.03), 0.5 + i * 0.16, 0.06 - i * 0.1); }
    b.box('SD', 0.04, 0.04, 0.04, s * 0.1, 0.34, 0.96);
    for (let i = 0; i < 3; i++) b.ball(hz() ? 'PD' : 'broth', 0.06, 0, s * (0.14 + i * 0.1), 0.44, 0.3 + pr(i) * 0.3, 1, 0.4, 1);
  });
  if (hz()) { b.gbox('G', 1.8, 0.5, 0.04, 0.04, 0, 0.3, 0.96); b.cyl('L', 0.02, 0.02, 0.4, 5, 0, 0.6, 0.2); }
  return { group: b.build(mat) };
}
// Giraffe: a long neck for a long view.
function head_giraffe(pal, mat) {
  const b = nb(pal);
  for (let i = 0; i < 4; i++) { b.cbox(i % 2 ? 'SD' : 'S', 0.34 - i * 0.02, 0.36, 0.34 - i * 0.02, 0, 0.14 + i * 0.36, 0.1 + i * 0.1, 0.06, 0.26); b.box('SD', 0.14, 0.14, 0.04, (i % 2 ? 0.08 : -0.08), 0.14 + i * 0.36, 0.3 + i * 0.1); }
  if (hz()) { piston(b, 0.2, 0.7, 0.2, 1.2, 0.26); piston(b, -0.2, 0.7, 0.2, 1.2, 0.26); }
  b.rbox('S', 0.5, 0.44, 0.8, 0, 1.6, 0.72, 0.12);
  b.rbox('SL', 0.4, 0.26, 0.36, 0, 1.5, 1.14, 0.08);
  b.box('SD', 0.05, 0.05, 0.04, 0.09, 1.54, 1.33); b.box('SD', 0.05, 0.05, 0.04, -0.09, 1.54, 1.33); b.box('SD', 0.3, 0.03, 0.04, 0, 1.42, 1.32);
  b.sym((s) => {
    b.ball('S', 0.1, 0, s * 0.27, 1.66, 0.94, 0.6, 1, 1); if (hz()) b.gbox('G', 2.8, 0.05, 0.1, 0.14, s * 0.29, 1.66, 0.94); else { b.box('eye', 0.05, 0.14, 0.12, s * 0.3, 1.66, 0.94); b.box('eyeW', 0.055, 0.05, 0.04, s * 0.3, 1.7, 0.98); }
    b.flex(0.3); b.cyl('SD', 0.05, 0.06, 0.34, 6, s * 0.14, 1.98, 0.5); b.ball(hz() ? 'G' : 'SD', 0.09, 0, s * 0.14, 2.18, 0.5); b.flex(0);
    b.box('S', 0.24, 0.06, 0.16, s * 0.34, 1.8, 0.44, 0, 0, s * 0.4);
    b.box('SD', 0.04, 0.16, 0.2, s * 0.26, 1.56, 0.6);
  });
  if (!hz()) { b.ball('cream', 0.2, 1, 0, 1.92, 0.76, 1, 0.7, 1); b.ball('cherry', 0.09, 0, 0, 2.08, 0.76); }
  else { b.tube('M', 0.14, 0.3, 8, 0, 1.86, 0.9); b.gtube('G', 2.6, 0.09, 0.05, 8, 0, 1.86, 1.06); }
  return { group: b.build(mat) };
}
// Lobster: armoured carapace, eye stalks, long antennae.
function head_lobster(pal, mat) {
  const b = nb(pal);
  neck(b, 0.28, 0.36);
  b.rbox('S', 0.9, 0.5, 0.7, 0, 0.3, 0.4, 0.12);
  b.tbox('S', 0.7, 0.4, 0.5, 0.5, 0.6, 0, 0.3, 0.96, H);
  for (const z of [0.2, 0.44, 0.66]) b.box('SD', 0.92, 0.05, 0.05, 0, 0.56, z);
  b.cone('SD', 0.08, 0.4, 4, 0, 0.42, 1.3, H);
  b.sym((s) => {
    b.cyl('SD', 0.035, 0.04, 0.3, 5, s * 0.26, 0.68, 0.74, 0.3); if (hz()) b.gball('G', 2.8, 0.09, 0, s * 0.26, 0.86, 0.8); else { b.ball('eye', 0.1, 0, s * 0.26, 0.86, 0.8); b.box('eyeW', 0.04, 0.04, 0.03, s * 0.24, 0.9, 0.88); }
    b.cyl('SD', 0.02, 0.03, 1.2, 4, s * 0.5, 0.86, 0.9, 0.7, 0, s * -0.5);
    b.cyl('SD', 0.02, 0.025, 0.5, 4, s * 0.16, 0.5, 1.2, 1.1, 0, s * -0.2);
    for (let i = 0; i < 3; i++) b.box('SL', 0.1, 0.06, 0.2, s * (0.14 + i * 0.12), 0.08, 0.8 + i * 0.04);
    b.rbox('SD', 0.14, 0.4, 0.5, s * 0.5, 0.3, 0.4, 0.04);
  });
  if (!hz()) { b.ball('butter', 0.3, 1, 0, 0.6, 0.3, 1.2, 0.4, 1); drips(b, 'butter', 0.7, 0.5, 0.58, 5, 9); }
  else b.gbox('G', 1.8, 0.5, 0.05, 0.04, 0, 0.2, 1.0);
  return { group: b.build(mat) };
}

// =====================================================================
// ARMS (per side): an animal forelimb under a food pauldron.
// =====================================================================
// The limb is not baked into the pauldron: it is built as two pieces (upper arm, forearm) that the
// frame hangs on a shoulder and an elbow joint. Returns the forearm builder so arm sets can add to it;
// forearm coordinates are written in shoulder space and shifted to the elbow automatically.
let LIMB_OUT = null;
export function takeLimb() { const l = LIMB_OUT; LIMB_OUT = null; return l; }
// The end of the forearm: one distinct hand per arm set, so a claw reads as a claw and a paw as a paw at fight zoom.
// The weapon hangs on the hand point (x, yE, zH), so big pieces sit above it or out to the side and leave the grip clear.
function handPiece(f, st, s, x, yE, zH, w) {
  const X = s * x, war = hz(), M = war ? 'K' : 'S', D = 'SD', top = yE + w * 0.5, out = s * (x + w * 0.5), o = s;
  const palm = (k = 0.6, sy = 0.92) => { if (war) f.cbox('K', w * 1.4 * k, w * 1.25 * k, 0.16, X, yE, zH - 0.06, 0.03); else f.ball('S', w * k, 1, X, yE, zH - 0.08, 1, sy, 1.05); };
  switch (st) {
    case 'stump': // tortoise: a blunt scaled stump with three thick toenails
      palm(0.66, 0.84);
      for (const i of [-1, 0, 1]) f.cone('nail', w * 0.15, w * 0.34, 5, X + i * w * 0.3, yE - w * 0.26, zH + 0.1, H + 0.35);
      f.rbox(D, w * 0.9, 0.07, 0.2, X, top, zH - 0.14, 0.03); f.rbox(D, w * 0.7, 0.07, 0.16, X, top + 0.02, zH - 0.34, 0.03); break;
    case 'batwing': // bat: a small wrist, a thumb hook and long finger bones raking back with skin between
      f.ball(M, w * 0.42, 0, X, yE, zH - 0.06);
      f.cone('nail', w * 0.12, w * 0.6, 4, X, top + w * 0.2, zH, 0.5);
      f.flex(0.3, true);
      for (let i = 0; i < 3; i++) f.cyl(D, 0.02, 0.03, 0.8 - i * 0.12, 4, out + o * 0.05, yE + 0.22 - i * 0.2, zH - 0.42 + i * 0.04, -1.25 - i * 0.2, 0, o * -0.2);
      f.box(D, 0.03, 0.62, 0.62, out + o * 0.06, yE + 0.02, zH - 0.44, -0.5, 0, o * -0.2); f.flex(0); break;
    case 'paw': // big cat: a broad paw, four toes and curved claws
      palm(0.72, 0.86);
      for (const i of [-1.5, -0.5, 0.5, 1.5]) { f.ball(war ? D : 'SL', w * 0.2, 0, X + i * w * 0.3, yE - w * 0.22, zH + 0.14); f.cone('nail', w * 0.08, w * 0.42, 4, X + i * w * 0.3, yE - w * 0.34, zH + 0.26, H + 0.9); }
      f.ball(war ? D : 'cheek', w * 0.3, 0, X, yE - w * 0.5, zH - 0.08, 1.3, 0.4, 1.2); break;
    case 'fin': // seal or penguin: a flat paddle sweeping out past the wrist
      f.ball(M, w * 0.4, 0, X, yE, zH - 0.08);
      f.rbox(M, 0.08, w * 1.5, 0.74, out + o * 0.04, yE - w * 0.1, zH + 0.12, 0.03, 0.25, 0, o * -0.18);
      for (let i = 0; i < 3; i++) f.box(D, 0.03, w * 1.2, 0.04, out + o * 0.09, yE - w * 0.1, zH - 0.12 + i * 0.2, 0.25, 0, o * -0.18); break;
    case 'claw': // lobster: a crusher carried over the grip, big jaw above and a thumb jaw below it
      // (a quarter bigger than it was, and in the war layer the big jaw wears the frame's accent: black on olive it could not be picked out in a fight)
      f.ball(M, w * 0.56, 1, X, top + w * 0.14, zH - 0.16, 1, 0.9, 1.2);
      f.ball(war ? 'B' : M, w * 0.7, 1, X, top + w * 0.8, zH + 0.34, 0.8, 0.72, 1.9); f.cone(war ? 'B' : M, w * 0.37, 0.56, 5, X, top + w * 0.6, zH + 1.1, H + 0.45);
      f.ball(D, w * 0.4, 1, X, top - w * 0.04, zH + 0.3, 0.8, 0.6, 1.8); f.cone(D, w * 0.24, 0.4, 5, X, top + w * 0.06, zH + 0.86, H - 0.4);
      for (let i = 0; i < 4; i++) f.cone(war ? 'L' : 'nail', 0.055, 0.15, 4, X, top + w * 0.36, zH + 0.2 + i * 0.18, Math.PI);
      if (war) f.gbox('G', 2.0, 0.05, 0.05, 0.4, out, top + w * 0.3, zH + 0.2); break;
    case 'sprint': // cheetah: a narrow running foot with a dewclaw
      f.ball(M, w * 0.46, 1, X, yE, zH - 0.02, 0.9, 0.8, 1.6);
      for (const i of [-1, 0, 1]) f.cone('nail', w * 0.08, w * 0.5, 4, X + i * w * 0.2, yE - w * 0.18, zH + 0.26, H + 0.5);
      f.cone('nail', w * 0.09, w * 0.5, 4, X, top + w * 0.1, zH - 0.3, -0.9); break;
    case 'digger': // badger: four long straight digging claws
      palm(0.6, 0.9);
      for (const i of [-1.5, -0.5, 0.5, 1.5]) f.cone('nail', w * 0.1, 0.46, 4, X + i * w * 0.24, yE + w * 0.1, zH + 0.3, H + 0.12);
      f.rbox(D, w * 1.1, w * 0.3, 0.14, X, top - w * 0.1, zH - 0.02, 0.04); break;
    case 'tongs': // serving tongs: two long flat jaws on a pivot
      f.ball('K', w * 0.3, 0, X, top, zH - 0.14);
      f.rbox('L', w * 0.5, 0.05, 0.84, X, top + 0.16, zH + 0.3, 0.02, -0.16); f.rbox('L', w * 0.5, 0.05, 0.84, X, top - 0.04, zH + 0.3, 0.02, 0.1);
      f.rbox('K', w * 0.6, 0.08, 0.14, X, top + 0.22, zH + 0.68, 0.03); f.rbox('K', w * 0.6, 0.08, 0.14, X, top + 0.04, zH + 0.68, 0.03); break;
    case 'knot': // pretzel: the wrist ties itself into two crossing loops
      f.torus(M, w * 0.52, w * 0.2, X + o * w * 0.3, yE + w * 0.1, zH, H, 0, 0.6, 10); f.torus(M, w * 0.52, w * 0.2, X - o * w * 0.3, yE + w * 0.1, zH, H, 0, -0.6, 10);
      for (let i = 0; i < 5; i++) f.box(war ? 'L' : 'SL', 0.05, 0.05, 0.05, X + (pr(i) - 0.5) * w * 1.4, yE + w * 0.4, zH + (pr(i + 4) - 0.5) * 0.3); break;
    case 'mitt': // oven mitt: one fat pocket, a thumb and a cuff
      f.ball(M, w * 0.72, 1, X, yE + w * 0.04, zH + 0.02, 1.0, 0.8, 1.35);
      f.ball(M, w * 0.34, 0, X - o * w * 0.6, yE, zH - 0.1, 1, 0.8, 1.3);
      f.torus(war ? 'L' : 'SL', w * 0.56, 0.06, X, yE, zH - 0.34, 0, 0, 0, 10); break;
    case 'tube': // cannoli: a rolled shell for a hand, filling showing at the open end
      f.cyl(M, w * 0.52, w * 0.46, 0.5, 9, X, yE, zH - 0.02, H);
      f.ball(war ? 'L' : 'cream', w * 0.4, 0, X, yE, zH + 0.24, 1, 1, 0.6);
      f.torus(D, w * 0.5, 0.04, X, yE, zH - 0.2, 0, 0, 0, 9); break;
    case 'pincer': // prawn or crab: two slim pincers held open in a V beside the grip
      f.ball(M, w * 0.5, 0, X, top, zH - 0.1);
      f.cone(war ? 'B' : M, w * 0.36, 0.94, 5, X + o * w * 0.56, top + w * 0.1, zH + 0.36, H, 0, o * -0.26); // the big pincer: longer, and in the frame's accent in the war layer
      f.cone(D, w * 0.26, 0.76, 5, X - o * w * 0.34, top + w * 0.1, zH + 0.3, H, 0, o * 0.3);
      f.cone(war ? 'L' : 'nail', 0.05, 0.16, 4, X + o * w * 0.46, top + w * 0.1, zH + 0.86, H); break;
    case 'feather': // goose: primary feathers fanned off the wrist
      f.ball(M, w * 0.4, 0, X, yE, zH - 0.08);
      f.flex(0.3, true);
      for (let i = 0; i < 4; i++) f.cone(i % 2 ? (war ? 'L' : 'SL') : M, 0.11, 0.78 - i * 0.08, 4, out + o * 0.06, yE + 0.16 - i * 0.14, zH - 0.3 + i * 0.05, -1.7 - i * 0.12, 0, o * -0.4);
      f.flex(0); break;
    case 'fist': palm(0.5); break; // the set adds its own boxing fist
    case 'hook': // mantis: a small hooked gripper under the folded blade
      f.ball(M, w * 0.4, 0, X, yE, zH - 0.06);
      f.cone('nail', w * 0.16, w * 0.9, 4, X, yE - w * 0.2, zH + 0.16, H + 1.1); break;
    case 'wrap': f.ball(M, w * 0.46, 0, X, yE, zH - 0.06); f.torus(D, w * 0.5, 0.05, X, yE, zH - 0.02, 0, 0, 0, 8); break;
    case 'tentacle': { // kraken: the arm ends in a curl of segments with suckers along the inside
      f.ball(M, w * 0.5, 1, X, yE, zH - 0.1);
      f.flex(0.4, true);
      // the curl stands a little taller than it did and, in the war layer, is banded in the frame's accent (it was black on olive)
      for (let i = 0; i < 9; i++) { const a = i * 0.5, r = w * (0.54 - i * 0.04), cy = top + 0.08 + Math.sin(a) * 0.56, cz = zH + 0.22 + (1 - Math.cos(a)) * 0.5; f.ball(i % 2 ? (war ? 'B' : D) : M, r, 0, X, cy, cz); if (i < 7) f.ball(war ? 'L' : 'SL', r * 0.36, 0, X - o * r * 0.85, cy, cz); }
      f.flex(0); break; }
    case 'block': f.rbox(M, w * 1.1, w * 0.9, 0.3, X, yE, zH - 0.04, 0.05); break;
    case 'tray': palm(0.5); f.rbox(war ? 'L' : 'SL', w * 0.9, 0.05, 0.3, X, top + 0.02, zH - 0.02, 0.02); break;
    default: palm();
  }
}
function forelimb(b, s, x, yE, zH, w, st) {
  const u = nb(b.pal), f = nb(b.pal);
  u.lathe('S', LIMB(w * 0.5, w * 0.42, Math.abs(yE)), 10, s * x, 0.04, 0, Math.PI);
  u.ball('K', w * 0.36, 0, s * x, 0.0, 0);
  u.cyl(hz() ? 'PD' : 'SD', w * 0.56, w * 0.5, 0.1, 8, s * x, -0.08, 0);
  u.cyl('K', 0.022, 0.022, Math.abs(yE) * 0.8, 4, s * (x + w * 0.4), yE * 0.5, -w * 0.2, 0.12); u.box('L', 0.05, 0.05, 0.05, s * (x + w * 0.42), yE * 0.14, -w * 0.14);
  u.box('SD', w * 0.7, 0.07, w * 0.9, s * x, yE * 0.45, 0);
  if (hz()) u.cyl('K', 0.025, 0.025, Math.abs(yE) * 0.7, 5, s * (x - w * 0.36), yE / 2, 0.14, 0.2);
  f.at(-s * x, -yE, 0);
  f.axle('K', w * 0.52, w + 0.06, 8, s * x, yE, 0).axle('L', w * 0.3, w + 0.12, 6, s * x, yE, 0)
    .lathe('S', LIMB(w * 0.48, w * 0.56, zH - 0.08), 10, s * x, yE, -0.04, H)
    .box('SD', w + 0.02, 0.07, 0.16, s * x, yE + w * 0.34, zH * 0.3).box('SD', w + 0.02, 0.07, 0.12, s * x, yE + w * 0.34, zH * 0.55)
    .box('SL', w * 0.6, 0.05, zH * 0.6, s * x, yE - w * 0.48, zH * 0.45);
  if (st) handPiece(f, st, s, x, yE, zH, w);
  else if (hz()) f.cbox('K', w * 0.84, w * 0.76, 0.16, s * x, yE, zH - 0.06, 0.03);
  else { f.ball('S', w * 0.6, 1, s * x, yE, zH - 0.08, 1, 0.92, 1.05); for (const i of [-1, 0, 1]) f.ball('SL', w * 0.17, 0, s * x + i * w * 0.27, yE - w * 0.32, zH + 0.12); f.ball('cheek', w * 0.2, 0, s * x, yE - w * 0.46, zH - 0.06, 1.3, 0.4, 1.2); }
  bolts(f, [[s * (x + w / 2 + 0.01), yE, zH * 0.3], [s * (x + w / 2 + 0.01), yE, zH * 0.6]]);
  // wrist band, knuckle guard and an elbow pad
  f.box(hz() ? 'W' : 'tomato', w + 0.04, w * 0.98, 0.06, s * x, yE, zH - 0.2);
  f.rbox('SD', w * 0.7, 0.1, 0.22, s * x, yE + w * 0.5, zH - 0.12, 0.03);
  f.rbox('SD', w * 0.9, 0.2, 0.2, s * x, yE + 0.02, -w * 0.5, 0.05);
  if (hz()) f.gbox('G', 1.6, 0.03, 0.05, zH * 0.4, s * (x + w / 2 + 0.02), yE + 0.06, zH * 0.45);
  else for (let i = 0; i < 3; i++) f.box('SL', 0.03, 0.05, 0.05, s * (x + w / 2 + 0.02), yE - 0.06 + i * 0.07, zH * 0.45);
  if (hz() && !st) for (const i of [-1, 0, 1]) { f.cone('nail', w * 0.085, w * 0.34, 4, s * x + i * w * 0.27, yE - w * 0.3, zH + 0.06, H + 0.7); f.rbox('SD', w * 0.2, w * 0.14, w * 0.2, s * x + i * w * 0.27, yE - w * 0.36, zH - 0.04, 0.02); }
  if (hz() && !st) f.cone('nail', w * 0.08, w * 0.28, 4, s * (x - w * 0.4), yE + w * 0.26, zH + 0.04, H - 0.5);
  u.torus('SD', w * 0.44, 0.03, s * x, yE * 0.2, 0); u.torus('SD', w * 0.4, 0.03, s * x, yE * 0.7, 0);
  LIMB_OUT = { u, f, x: s * x, yE, zH };
  return f;
}

// Toast slice pauldron.
function arms_std(pal, mat, s) {
  const b = nb(pal);
  b.rbox('crust', 0.6, 0.56, 0.8, s * 0.14, 0.12, 0, 0.1);
  b.box('toast', 0.05, 0.4, 0.62, s * 0.46, 0.12, 0);
  b.box('toast', 0.44, 0.05, 0.62, s * 0.14, 0.41, 0);
  lit(b, 'butter', 2.0, 0.24, 0.08, 0.24, s * 0.14, 0.47, 0, 0, 0.4, 0);
  b.at(s * 0.14, 0, 0); seeds(b, 0.4, 0.56, 0.44, 5, s * 3 + 9); b.at();
  if (hz()) { b.box('PD', 0.62, 0.05, 0.05, s * 0.14, 0.12, 0.41); bolts(b, [[s * 0.47, 0.3, 0.3], [s * 0.47, 0.3, -0.3], [s * 0.47, -0.06, 0.3], [s * 0.47, -0.06, -0.3]]); }
  else b.box('lettuce', 0.62, 0.07, 0.84, s * 0.14, -0.18, 0);
  forelimb(b, s, 0.12, -0.62, 0.8, 0.36, 'stump');
  return { group: b.build(mat), hand: [s * 0.12, -0.62, 0.8] };
}
// Bat wing.
function arms_light(pal, mat, s) {
  const b = nb(pal);
  b.ball('berry', 0.3, 1, s * 0.1, 0.04, 0, 1, 0.9, 1.1);
  b.cyl('berry', 0.04, 0.05, 1.3, 5, s * 0.34, 0.5, -0.5, -0.9, 0, s * -0.3);
  b.cyl('berry', 0.03, 0.04, 1.0, 5, s * 0.36, 0.1, -0.6, -1.3, 0, s * -0.2);
  b.cyl('berry', 0.03, 0.04, 0.9, 5, s * 0.34, -0.2, -0.5, -1.8, 0, s * -0.1);
  b.tbox('berryD', 0.05, 0.9, 1.0, 1, 0.2, s * 0.3, 0.1, -0.6, 0.5, 0, s * -0.16);
  b.tbox('berryD', 0.05, 0.6, 0.8, 1, 0.2, s * 0.4, -0.1, -0.9, 0.9, 0, s * -0.2);
  b.cone('nail', 0.04, 0.16, 4, s * 0.5, 0.94, -1.0);
  if (hz()) { b.gbox('G', 1.8, 0.06, 0.06, 0.5, s * 0.36, 0.34, -0.4, 0.6); b.gbox('G', 1.8, 0.06, 0.06, 0.4, s * 0.4, 0.0, -0.7, 1.1); }
  forelimb(b, s, 0.1, -0.56, 0.74, 0.26, 'batwing');
  return { group: b.build(mat), hand: [s * 0.1, -0.56, 0.74] };
}
// Taco shell pauldron, overstuffed.
function arms_heavy(pal, mat, s) {
  const b = nb(pal);
  b.rbox('taco', 0.1, 0.9, 1.1, s * -0.02, 0.2, 0, 0.04, 0, 0, s * 0.42);
  b.rbox('taco', 0.1, 0.9, 1.1, s * 0.56, 0.2, 0, 0.04, 0, 0, s * -0.42);
  b.box('taco', 0.44, 0.1, 1.1, s * 0.27, -0.2, 0);
  b.box('meat', 0.4, 0.2, 1.0, s * 0.27, 0.2, 0);
  b.box('lettuce', 0.46, 0.2, 1.1, s * 0.27, 0.42, 0);
  for (let i = 0; i < 6; i++) b.box('lettuce', 0.22, 0.12, 0.22, s * (0.27 + (pr(i) - 0.5) * 0.4), 0.54, -0.5 + i * 0.2, 0, pr(i) * 2, 0.3);
  for (let i = -1; i <= 1; i++) { if (hz()) b.gbox('R', 2.2, 0.16, 0.12, 0.16, s * 0.27, 0.64, i * 0.34); else { b.ball(i ? 'tomato' : 'cheese', 0.15, 0, s * 0.27, 0.66, i * 0.34); b.box('cheese', 0.05, 0.05, 0.4, s * 0.2, 0.62, i * 0.3 + 0.1, 0, i + 0.5, 0); } }
  if (hz()) for (let i = -2; i <= 2; i++) bolts(b, [[s * 0.7, 0.2, i * 0.22]]);
  b.box('SD', 0.5, 0.1, 0.5, s * 0.18, -0.46, 0.44);
  forelimb(b, s, 0.18, -0.7, 0.92, 0.48, 'paw');
  return { group: b.build(mat), hand: [s * 0.18, -0.7, 0.92] };
}
// Nigiri pauldron on a steady flipper.
function arms_gyro(pal, mat, s) {
  const b = nb(pal);
  b.rbox('rice', 0.56, 0.4, 0.84, s * 0.14, 0.02, 0, 0.1);
  b.rbox('salmon', 0.6, 0.2, 0.96, s * 0.14, 0.3, 0, 0.08);
  for (let i = -3; i <= 3; i++) b.box(hz() ? 'PD' : 'rice', 0.62, 0.02, 0.04, s * 0.14, 0.405, i * 0.12, 0, 0.5, 0);
  b.box('nori', 0.62, 0.6, 0.2, s * 0.14, 0.1, 0);
  for (let i = 0; i < 6; i++) b.box('seed', 0.05, 0.05, 0.04, s * (0.14 + (pr(i) - 0.5) * 0.4), -0.06 + pr(i + 3) * 0.14, 0.43);
  b.torus('L', 0.26, 0.04, s * 0.45, 0.04, 0, 0, H, 0); b.torus('K', 0.18, 0.03, s * 0.46, 0.04, 0, 0, H, 0);
  b.gball('G', 2.2, 0.09, 0, s * 0.46, 0.04, 0);
  const f = forelimb(b, s, 0.12, -0.6, 0.82, 0.32, 'fin');
  f.rbox('S', 0.06, 0.3, 0.6, s * 0.32, -0.6, 0.3, 0.02);
  return { group: b.build(mat), hand: [s * 0.12, -0.6, 0.82] };
}
// Lobster claws: crushing pincers carried above the weapon.
function arms_claw(pal, mat, s) {
  const b = nb(pal);
  b.rbox('S', 0.66, 0.5, 0.8, s * 0.2, 0.12, 0, 0.14);
  for (const z of [-0.2, 0.1]) b.box('SD', 0.68, 0.06, 0.06, s * 0.2, 0.36, z);
  b.cone('SD', 0.08, 0.24, 4, s * 0.5, 0.44, 0);
  b.rbox('S', 0.3, 0.3, 0.5, s * 0.34, 0.16, 0.56, 0.06);
  if (!hz()) b.ball('butter', 0.1, 0, s * 0.4, 0.5, 0.2); // the claw itself is on the forearm now ('claw' hand), so it moves with the arm
  forelimb(b, s, 0.16, -0.68, 0.88, 0.42, 'claw');
  return { group: b.build(mat), hand: [s * 0.16, -0.68, 0.88] };
}
// Noodle arms: springy coils, fast and loose.
function arms_noodle(pal, mat, s) {
  const war = hz(), armPal = war || pal._cozy ? pal : { ...pal, S: 0xe87a38, SD: 0xa8481c, SL: 0xffe4b8 }, b = nb(armPal);
  if (war) {
    b.cbox('P', 0.54, 0.42, 0.72, s * 0.16, 0.14, 0, 0.06);
    b.cbox('PD', 0.58, 0.08, 0.6, s * 0.16, 0.34, 0, 0.02);
    b.cyl('K', 0.22, 0.22, 0.16, 10, s * 0.42, 0.14, 0, 0, 0, H);
    b.gbox('G', 2, 0.04, 0.06, 0.42, s * 0.45, 0.14, 0);
  } else {
    b.cyl('pot', 0.37, 0.27, 0.32, 12, s * 0.15, 0.12, 0);
    b.torus('tomato', 0.36, 0.032, s * 0.15, 0.265, 0, H, 0, 0, 12);
    b.cyl('broth', 0.33, 0.33, 0.05, 12, s * 0.15, 0.265, 0);
    b.ball('broth', 0.31, 1, s * 0.15, 0.275, 0, 1, 0.18, 1);
    b.deco(true);
    /* Compact central noodle nest in broth, with egg, narutomaki, nori & chopsticks arranged along the bowl rim */
    for (let i = 0; i < 3; i++) b.torus('noodle', 0.095 - i * 0.016, 0.034, s * 0.15, 0.298 + i * 0.012, 0, H + (i % 2 ? 0.14 : -0.12), 0, i * 1.1, 9);
    b.ball('cream', 0.1, 1, s * 0.36, 0.315, 0.14, 1.1, 0.45, 0.92);
    b.ball('butter', 0.052, 0, s * 0.34, 0.34, 0.13, 1, 0.65, 1);
    b.cyl('cream', 0.088, 0.088, 0.03, 10, s * -0.04, 0.32, 0.2, 0.28, s * -0.3, s * -0.28);
    b.torus('icing', 0.042, 0.013, s * -0.03, 0.335, 0.19, H + 0.28, s * -0.3, s * -0.28, 8);
    b.box('nori', 0.14, 0.2, 0.022, s * 0.03, 0.35, -0.26, -0.32, s * 0.24, 0);
    for (const a of [0.85, 2.25, -1.9]) b.torus('leaf', 0.03, 0.011, s * 0.15 + Math.cos(a) * 0.25, 0.298, Math.sin(a) * 0.25, H, 0, 0, 6);
    for (const q of [-0.035, 0.035]) b.cyl('pick', 0.018, 0.014, 0.54, 5, s * 0.34, 0.31, -0.21 + q, -0.52, 0, s * -0.32);
    b.deco(false);
  }
  const f = forelimb(b, s, 0.12, -0.58, 0.78, 0.3, 'wrap'), u = LIMB_OUT.u;
  for (let i = 0; i < 4; i++) u.torus(war ? (i % 2 ? 'L' : 'K') : 'noodle', 0.16, 0.045, s * 0.12, -0.1 - i * 0.11, 0, H, 0, 0, 10);
  for (let i = 0; i < 4; i++) f.torus(war ? (i % 2 ? 'L' : 'K') : 'noodle', 0.16, 0.042, s * 0.12, -0.58, 0.14 + i * 0.13, 0, 0, 0, 10);
  return { group: b.build(mat), hand: [s * 0.12, -0.58, 0.78] };
}

// =====================================================================
// Second wave: more species.
// =====================================================================
// Meatball Roller: one big ball in a fork (cozy: meatball in sauce and spaghetti / war: gyro sphere).
function legs_ball(pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.74;
  const b = nb(pal);
  b.rbox('S', 1.2, 0.36, 1.0, 0, hipY - 0.14, 0, 0.1); b.rbox('SL', 0.9, 0.12, 0.8, 0, hipY - 0.36, 0, 0.04);
  b.cyl('K', 0.36, 0.42, 0.2, 10, 0, hipY + 0.1, 0); b.torus('L', 0.4, 0.04, 0, hipY + 0.16, 0);
  b.sym((s) => { b.rbox('S', 0.2, 1.0, 0.4, s * 0.98, 1.14, 0, 0.05); b.box('SD', 0.22, 0.08, 0.42, s * 0.98, 1.3, 0); b.box('SD', 0.22, 0.08, 0.42, s * 0.98, 1.0, 0); b.axle('K', 0.22, 0.3, 8, s * 0.98, 0.8, 0); b.axle('L', 0.12, 0.34, 6, s * 0.98, 0.8, 0); piston(b, s * 0.98, 1.2, -0.3, 0.7, 0.3); });
  b.cone('S', 0.16, 0.6, 6, 0, hipY - 0.14, -0.7, -1.8);
  b.gbox('G', 1.8, 0.4, 0.07, 0.04, 0, hipY - 0.1, 0.51);
  const body = put(group, b.build(mat));
  const wb = nb(pal);
  wb.ao = 0.18;
  const r = 0.78, by = 0.82;
  if (hz()) {
    wb.ball('P', r, 2); wb.torus('PD', r - 0.02, 0.055, 0, 0, 0, 0, H, 0, 18); wb.torus('PD', r - 0.02, 0.05, 0, 0, 0, 0, 0, 0, 18);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; wb.gbox('G', 1.6, 0.06, 0.18, 0.05, 0.2, Math.cos(a) * (r - 0.02), Math.sin(a) * (r - 0.02), a, 0, 0); wb.rbox('PL', 0.46, 0.08, 0.26, 0, Math.cos(a + 0.4) * (r - 0.02), Math.sin(a + 0.4) * (r - 0.02), 0.03, a + 0.4); }
  } else {
    wb.ball('meat', r, 2);
    for (let i = 0; i < 10; i++) wb.ball(i % 3 ? 'tomato' : 'crust', 0.18 + pr(i) * 0.11, 0, (pr(i) - 0.5) * 1.15, (pr(i + 3) - 0.5) * 1.15, (pr(i + 6) - 0.5) * 1.15, 1, 0.5, 1);
    wb.torus('noodle', r - 0.01, 0.05, 0.26, 0, 0, 0, H, 0.3, 16); wb.torus('noodle', r - 0.01, 0.05, -0.24, 0, 0, 0, H, -0.2, 16); wb.torus('noodle', r - 0.01, 0.045, 0, 0, 0, 0.5, 0, 0, 16);
    for (let i = 0; i < 6; i++) wb.box('leaf', 0.08, 0.04, 0.08, (pr(i + 20) - 0.5) * 1.0, (pr(i + 23) - 0.5) * 1.05, (pr(i + 26) - 0.5) * 1.05);
  }
  const ball = put(group, wb.build(mat), 0, by, 0);
  return { group, hipY, kind: 'wheel', seatCap: 0.42, body, wheel: { nodes: [ball], r: by } };
}
// Stilt Walk: three long spotted legs splayed directly from a unified tripod hub under the core.
function legs_tripod(pal, mat) {
  const group = new THREE.Group();
  const hipY = 2.38, hy = 1.96, seatCap = 0.12;
  const b = nb(pal);
  b.cyl(hz() ? 'P' : 'S', 0.48, 0.66, hipY - hy + 0.3, 9, 0, (hipY + hy - 0.22) / 2, 0);
  b.cyl('SL', 0.5, 0.6, 0.12, 9, 0, hy - 0.26, 0);
  b.cyl('K', 0.38, 0.44, 0.2, 10, 0, hipY + 0.06, 0); b.torus('L', 0.42, 0.04, 0, hipY + 0.13, 0);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box('SD', 0.18, 0.15, 0.04, Math.sin(a) * 0.62, hy - 0.06, Math.cos(a) * 0.62, 0, a, 0); }
  b.cyl('S', 0.05, 0.07, 0.7, 5, 0, hy - 0.22, -0.78, -1.2); b.ball('SD', 0.12, 0, 0, hy - 0.48, -1.08);
  if (hz()) b.gbox('G', 1.8, 0.3, 0.06, 0.04, 0, hy - 0.04, 0.66);
  const body = put(group, b.build(mat));
  const L1 = 1.06, L2 = 1.26;
  const legs = [0, 2.2, -2.2].map((a) => walkerLeg(group, pal, mat,
    { hip: [Math.sin(a) * 0.48, hy - 0.08, Math.cos(a) * 0.48], home: [Math.sin(a) * 1.18, 0.2, Math.cos(a) * 1.18], L1, L2, bend: [Math.sin(a) * 0.94, -0.28, Math.cos(a) * 0.94] }, {
      upper: (u) => { u.rbox('S', 0.28, L1, 0.32, 0, -L1 / 2, 0, 0.06); for (let i = 0; i < 3; i++) u.box('SD', 0.13, 0.14, 0.04, (i % 2 ? 0.05 : -0.05), -0.2 - i * 0.26, 0.17); piston(u, 0, -L1 * 0.5, -0.18, 0.56); u.axle('K', 0.15, 0.38, 8, 0, 0, 0).axle('K', 0.14, 0.36, 8, 0, -L1, 0).axle('L', 0.08, 0.4, 6, 0, -L1, 0); return u; },
      lower: (u) => { u.rbox('S', 0.19, L2, 0.21, 0, -L2 / 2, 0, 0.05); for (let i = 0; i < 4; i++) u.box('SD', 0.1, 0.13, 0.04, (i % 2 ? 0.04 : -0.04), -0.2 - i * 0.24, 0.11); u.rbox('SD', 0.25, 0.18, 0.26, 0, -L2 + 0.12, 0, 0.04); return u; },
      foot: (u) => u.cyl('K', 0.2, 0.26, 0.24, 6, 0, -0.06, 0).cyl('nail', 0.27, 0.27, 0.06, 6, 0, -0.16, 0).box('K', 0.04, 0.2, 0.3, 0, -0.06, 0.16),
    }));
  return { group, hipY, seatCap, kind: 'walker', mount: 'strider', body, walker: { legs, stepLen: 0.66, stepHeight: 0.26, stepTime: 0.24, gait: [[0], [1, 2]], bobK: 1.8, swayK: 1.3, rock: 0.05, yawK: 1.6, nod: 0.07 } };
}

// Bagel Beaver: a seeded bagel with cream cheese and lox.
function core_bagel(pal, mat) {
  const b = nb(pal);
  waist(b, 0.44); belly(b, 1.2, 1.1, 0.4);
  b.torus('cake', 0.72, 0.36, 0, 0.9, 0, H, 0, 0, 16);
  b.torus('cream', 0.76, 0.2, 0, 1.14, 0, H, 0, 0, 16);
  if (hz()) drips(b, 'cream', 1.9, 1.9, 1.1, 6, 3); else roundDrips(b, 'cream', 0.98, 0.98, 1.14, 9, 3);
  b.torus('cake', 0.72, 0.36, 0, 1.4, 0, H, 0, 0, 16);
  b.rbox('salmon', 0.9, 0.08, 0.7, 0.5, 1.2, 0.4, 0.03, 0, 0.4, 0.1); b.ball('leaf', 0.2, 0, -0.7, 1.22, 0.5, 1.4, 0.3, 1);
  for (let i = 0; i < 26; i++) {
    const a = pr(i) * TAU, phi = (pr(i + 40) - 0.5) * 1.5, r = 0.72 + Math.sin(phi) * 0.34, y = 1.4 + Math.cos(phi) * 0.36;
    b.box(i % 3 === 0 ? 'nori' : (i % 3 === 1 ? 'seed' : 'cream'), 0.07, 0.035, 0.04, Math.cos(a) * r, y, Math.sin(a) * r, Math.sin(a) * phi * 0.6, a, -Math.cos(a) * phi * 0.6);
  }
  if (hz()) {
    b.gball('G', 2.6, 0.3, 1, 0, 1.5, 0); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; bolts(b, [[Math.cos(a) * 1.06, 1.4, Math.sin(a) * 1.06], [Math.cos(a) * 1.06, 0.9, Math.sin(a) * 1.06]]); }
    b.gbox('G', 1.8, 0.4, 0.08, 0.05, 0, 0.74, 1.06);
    b.sym((s) => b.axle('L', 0.26, 0.08, 8, s * 1.12, 1.05, 0));
    b.axle('K', 0.2, 2.3, 8, 0, 1.05, 0);
  }
  else {
    b.rbox('salmon', 0.82, 0.07, 0.62, -0.46, 1.19, -0.42, 0.03, 0, -0.5, -0.08);
    b.torus(0xa83868, 0.32, 0.042, -0.34, 1.23, 0.46, H + 0.1, 0.14, 0, 14);
    b.cyl('cream', 0.36, 0.36, 0.5, 10, 0, 1.3, 0); b.ball('tomato', 0.1, 0, 0.1, 1.58, 0.1); b.ball('leaf', 0.1, 0, -0.1, 1.58, -0.06);
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4; b.ball('olive', 0.055, 0, Math.cos(a) * 0.98, 1.18, Math.sin(a) * 0.98, 1.1, 0.8, 1.1); }
  }
  return { group: b.build(mat), shoulderX: 1.22, shoulderY: 1.05, head: [0, 0.92, 1.02], back: [0, 0.8, -1.08] };
}
// Burrito Boar: tightly wrapped, half in foil.
function core_burrito(pal, mat) {
  const b = nb(pal);
  waist(b, 0.42); belly(b, 1.1, 1.2, 0.38);
  b.tube('bun', 0.68, 1.9, 14, 0, 1.12, 0);
  b.tube(hz() ? 'PD' : 'L', 0.71, 1.0, 14, 0, 1.12, -0.5);
  for (let i = 0; i < 7; i++) b.box(hz() ? 'P' : 'cream', 0.3, 0.04, 0.2, (pr(i) - 0.5) * 0.9, 1.12 + Math.sqrt(Math.max(0, 0.5 - (pr(i) - 0.5) ** 2 * 0.81)) * 1.0, -0.2 - pr(i + 5) * 0.7, pr(i) - 0.5, pr(i + 2) * 3, 0);
  for (const z of [0.2, 0.5, 0.8]) b.box('crust', 0.9, 0.04, 0.07, 0, 1.8, z, 0, 0.5, 0);
  b.tube(hz() ? 'K' : 'bun', 0.6, 0.08, 14, 0, 1.12, 0.96);
  if (hz()) {
    b.gtube('G', 2.2, 0.4, 0.06, 12, 0, 1.12, 0.98); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box('L', 0.1, 0.1, 0.1, Math.cos(a) * 0.5, 1.12 + Math.sin(a) * 0.5, 0.98); } b.sym((s) => b.gbox('G', 1.5, 0.04, 0.12, 0.8, s * 0.7, 1.12, 0.3));
    b.sym((s) => b.axle('L', 0.24, 0.08, 8, s * 0.9, 1.05, 0));
    b.axle('K', 0.18, 1.9, 8, 0, 1.05, 0);
  }
  else { for (let i = 0; i < 9; i++) { const a = pr(i) * TAU, r = pr(i + 9) * 0.44; b.ball(['rice', 'meat', 'lettuce', 'tomato', 'cheese'][i % 5], 0.16, 0, Math.cos(a) * r, 1.12 + Math.sin(a) * r, 1.0, 1, 1, 0.6); } }
  return { group: b.build(mat), shoulderX: 1.02, shoulderY: 1.05, head: [0, 0.88, 0.92], back: [0, 0.76, -1.0] };
}
// Avocado Axolotl: a halved avocado with the pit still in.
function core_avocado(pal, mat) {
  const b = nb(pal);
  waist(b); belly(b, 1.1, 1.0, 0.38);
  b.ball('avoD', 1.0, 2, 0, 0.98, 0, 1, 0.52, 1.2);
  b.cyl('avoD', 0.92, 0.98, 0.12, 14, 0, 1.3, 0); b.cyl('avo', 0.84, 0.84, 0.08, 14, 0, 1.38, 0);
  for (let i = 0; i < 5; i++) b.cyl(hz() ? 'PD' : 'avo', 0.84 - i * 0.14, 0.84 - i * 0.14, 0.02, 14, 0, 1.425 + i * 0.002, 0);
  if (hz()) {
    b.gball('G', 2.8, 0.42, 2, 0, 1.46, 0, 1, 0.8, 1); b.torus('L', 0.5, 0.05, 0, 1.44, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box('L', 0.3, 0.06, 0.08, Math.cos(a) * 0.68, 1.44, Math.sin(a) * 0.68, 0, -a, 0); }
    b.gbox('G', 1.8, 0.4, 0.08, 0.05, 0, 0.8, 1.14);
    b.sym((s) => b.axle('L', 0.24, 0.08, 8, s * 1.0, 0.98, 0));
    b.axle('K', 0.2, 2.1, 8, 0, 0.98, 0);
  }
  else { b.ball('meat', 0.42, 2, 0, 1.46, 0, 1, 0.8, 1); b.box('cream', 0.14, 0.06, 0.1, -0.14, 1.76, 0.12); b.ball('tomato', 0.07, 0, 0.6, 1.44, 0.3); b.ball('tomato', 0.06, 0, -0.5, 1.44, -0.44); b.box('seed', 0.05, 0.03, 0.05, 0.3, 1.43, -0.6); }
  return { group: b.build(mat), shoulderX: 1.1, shoulderY: 0.98, head: [0, 0.82, 1.06], back: [0, 0.76, -1.1] };
}
// Boba Basilisk: a sealed cup of milk tea and pearls.
function core_boba(pal, mat) {
  const b = nb(pal);
  waist(b); belly(b, 1.0, 0.9, 0.38);
  b.cyl('toast', 0.82, 0.62, 1.3, 14, 0, 1.24, 0);
  b.cyl('crust', 0.7, 0.62, 0.4, 14, 0, 0.8, 0);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + pr(i); b.ball(hz() ? 'PD' : 'nori', 0.12, 0, Math.cos(a) * 0.66, 0.7 + pr(i + 8) * 0.3, Math.sin(a) * 0.66); }
  b.cyl(hz() ? 'L' : 'cream', 0.86, 0.86, 0.08, 14, 0, 1.9, 0); b.ball(hz() ? 'PD' : 'cream', 0.8, 1, 0, 1.9, 0, 1, 0.3, 1);
  if (!hz()) b.deco(true);
  b.cyl(hz() ? 'L' : 'tomato', 0.09, 0.09, 1.3, 8, 0.24, 2.3, -0.1, 0.2, 0, -0.2);
  b.deco(false);
  if (hz()) {
    b.gcyl('G', 2.4, 0.78, 0.74, 0.14, 14, 0, 1.4, 0); b.gcyl('G', 2.4, 0.1, 0.1, 0.06, 8, 0.36, 2.92, -0.22, 0.2, 0, -0.2); for (let i = 0; i < 4; i++) { const a = i * H + 0.78; b.box('PD', 0.14, 1.2, 0.14, Math.cos(a) * 0.76, 1.24, Math.sin(a) * 0.76); }
    b.gbox('G', 1.8, 0.3, 0.07, 0.05, 0, 0.66, 0.84);
    b.sym((s) => b.axle('L', 0.24, 0.08, 8, s * 0.94, 1.1, 0));
    b.axle('K', 0.2, 2.0, 8, 0, 1.1, 0);
  }
  else {
    b.cyl(0xfffbe8, 0.805, 0.77, 0.16, 14, 0, 1.78, 0);
    roundDrips(b, 'syrup', 0.71, 0.71, 1.18, 9, 6);
    b.deco(true);
    for (let i = 0; i < 5; i++) { const a = i * 1.25 + 0.4; b.cbox(0xeef6ff, 0.2, 0.16, 0.2, Math.cos(a) * 0.44, 1.94, Math.sin(a) * 0.44, 0.03, 0.28, a, -0.22); }
    b.cbox('cream', 0.5, 0.4, 0.04, 0, 1.4, 0.74, 0.03, -0.14, 0, 0); b.box('eye', 0.06, 0.08, 0.05, 0.1, 1.44, 0.76); b.box('eye', 0.06, 0.08, 0.05, -0.1, 1.44, 0.76); b.box('cheek', 0.14, 0.03, 0.05, 0, 1.32, 0.76);
    b.deco(false);
  }
  return { group: b.build(mat), shoulderX: 1.06, shoulderY: 1.1, head: [0, 0.74, 0.84], back: [0, 0.8, -0.86] };
}

// Axolotl: wide smile, feathery gills.
function head_axolotl(pal, mat) {
  const b = nb(pal);
  neck(b, 0.2, 0.36);
  b.ball('S', 0.44, 2, 0, 0.3, 0.46, 1.25, 0.8, 1);
  b.box('SL', 0.7, 0.1, 0.4, 0, 0.1, 0.5);
  eye(b, 0.38, 0.4, 0.74, 0.8); eye(b, -0.38, 0.4, 0.74, 0.8);
  b.box('SD', 0.5, 0.03, 0.05, 0, 0.2, 0.88); b.box('SD', 0.05, 0.06, 0.05, 0.27, 0.23, 0.86); b.box('SD', 0.05, 0.06, 0.05, -0.27, 0.23, 0.86);
  b.sym((s) => {
    for (let i = 0; i < 3; i++) { const rz = s * (-0.5 - i * 0.5); b.cone('salmon', 0.09, 0.6, 5, s * (0.6 + i * 0.03), 0.42 + i * 0.16, 0.26 - i * 0.04, 0, 0, rz); for (let k = 0; k < 3; k++) b.box(hz() ? 'G' : 'cheek', 0.05, 0.05, 0.14, s * (0.66 + k * 0.1 + i * 0.03), 0.46 + i * 0.2 + k * (0.1 - i * 0.04), 0.26); }
    if (!hz()) b.box('cheek', 0.12, 0.06, 0.04, s * 0.44, 0.24, 0.8);
  });
  if (!hz()) { b.cyl('avoD', 0.26, 0.26, 0.06, 10, 0, 0.66, 0.36); b.cyl('avo', 0.22, 0.22, 0.07, 10, 0, 0.67, 0.36); b.ball('meat', 0.09, 0, 0, 0.72, 0.36); }
  else { b.cbox('PD', 0.6, 0.08, 0.5, 0, 0.64, 0.4, 0.03); b.cyl('L', 0.02, 0.02, 0.4, 5, 0.2, 0.86, 0.3); }
  return { group: b.build(mat) };
}
// Boar: long snout, tusks, bristles.
function head_boar(pal, mat) {
  const b = nb(pal);
  neck(b, 0.28, 0.4);
  b.rbox('S', 0.84, 0.64, 0.7, 0, 0.36, 0.4, 0.14);
  b.rbox('S', 0.5, 0.4, 0.56, 0, 0.24, 0.94, 0.1);
  b.rbox('SL', 0.44, 0.34, 0.1, 0, 0.24, 1.24, 0.06); b.box('SD', 0.07, 0.1, 0.04, 0.1, 0.26, 1.3); b.box('SD', 0.07, 0.1, 0.04, -0.1, 0.26, 1.3);
  eye(b, 0.26, 0.5, 0.76, 0.9); eye(b, -0.26, 0.5, 0.76, 0.9);
  for (let i = 0; i < 5; i++) b.box('SD', 0.1, 0.16 - Math.abs(i - 2) * 0.03, 0.12, 0, 0.74, 0.14 + i * 0.14);
  b.box(hz() ? 'PD' : 'bun', 0.88, 0.18, 0.3, 0, 0.56, 0.3); if (!hz()) b.box('crust', 0.9, 0.03, 0.05, 0, 0.6, 0.4);
  b.sym((s) => {
    b.cone('nail', 0.07, 0.4, 5, s * 0.26, 0.26, 1.1, 0.5, 0, s * -0.5); b.cone('nail', 0.05, 0.2, 5, s * 0.18, 0.1, 1.2, Math.PI - 0.3);
    b.cone('S', 0.14, 0.3, 4, s * 0.36, 0.76, 0.2, 0, 0, s * -0.4); b.cone(hz() ? 'PD' : 'cheek', 0.08, 0.2, 4, s * 0.36, 0.74, 0.25, 0, 0, s * -0.4);
    b.box('SD', 0.06, 0.3, 0.3, s * 0.43, 0.3, 0.44);
    if (hz()) bolts(b, [[s * 0.43, 0.56, 0.6], [s * 0.26, 0.4, 1.2]]);
  });
  return { group: b.build(mat) };
}
// Cheetah: small, sleek, tear-striped, with a churro crest.
function head_cheetah(pal, mat) {
  const b = nb(pal);
  neck(b, 0.18, 0.4);
  b.rbox('S', 0.6, 0.5, 0.64, 0, 0.34, 0.42, 0.14);
  b.rbox('SL', 0.36, 0.24, 0.3, 0, 0.22, 0.82, 0.07);
  b.box('eye', 0.12, 0.07, 0.05, 0, 0.3, 0.98); b.box('SD', 0.22, 0.03, 0.04, 0, 0.16, 0.96);
  eye(b, 0.18, 0.44, 0.75, 0.9); eye(b, -0.18, 0.44, 0.75, 0.9);
  b.sym((s) => {
    b.box('SD', 0.04, 0.26, 0.04, s * 0.2, 0.26, 0.76, 0, 0, s * -0.2);
    b.ball('S', 0.13, 0, s * 0.24, 0.64, 0.24, 1, 1, 0.6); b.ball(hz() ? 'PD' : 'SD', 0.07, 0, s * 0.24, 0.64, 0.29, 1, 1, 0.6);
    for (let i = 0; i < 4; i++) b.box('SD', 0.06, 0.06, 0.04, s * 0.31, 0.24 + (i % 2) * 0.2, 0.2 + i * 0.12);
    for (const y of [0.24, 0.19]) b.box('L', 0.26, 0.012, 0.012, s * 0.3, y, 0.86, 0, s * -0.3, 0);
  });
  b.tube('cake', 0.1, 0.7, 6, 0, 0.66, 0.36);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box(hz() ? 'PD' : 'syrup', 0.03, 0.03, 0.7, Math.cos(a) * 0.1, 0.66 + Math.sin(a) * 0.1, 0.36); }
  for (let i = 0; i < 6; i++) b.box('seed', 0.03, 0.03, 0.03, (pr(i) - 0.5) * 0.14, 0.77, 0.1 + i * 0.1);
  if (hz()) b.gtube('G', 2.4, 0.06, 0.04, 6, 0, 0.66, 0.72);
  return { group: b.build(mat) };
}
// Beaver: buck teeth and a bagel for a hat.
function head_beaver(pal, mat) {
  const b = nb(pal);
  neck(b, 0.24, 0.4);
  b.rbox('S', 0.74, 0.6, 0.68, 0, 0.36, 0.42, 0.16);
  b.rbox('SL', 0.5, 0.3, 0.3, 0, 0.24, 0.84, 0.1);
  b.box('eye', 0.16, 0.1, 0.06, 0, 0.36, 1.0);
  b.box('nail', 0.1, 0.18, 0.05, 0.06, 0.1, 0.98); b.box('nail', 0.1, 0.18, 0.05, -0.06, 0.1, 0.98); b.box('SD', 0.02, 0.18, 0.055, 0, 0.1, 0.98);
  eye(b, 0.22, 0.5, 0.77); eye(b, -0.22, 0.5, 0.77);
  b.sym((s) => { b.ball('S', 0.12, 0, s * 0.34, 0.68, 0.3, 1, 1, 0.6); b.ball(hz() ? 'PD' : 'SD', 0.06, 0, s * 0.34, 0.68, 0.35, 1, 1, 0.6); for (const y of [0.3, 0.24]) b.box('L', 0.26, 0.012, 0.012, s * 0.36, y, 0.9, 0, s * -0.3, 0); if (!hz()) b.box('cheek', 0.1, 0.06, 0.04, s * 0.3, 0.3, 0.78); });
  b.torus('cake', 0.26, 0.13, 0, 0.74, 0.4, H, 0, 0, 12); b.torus('cream', 0.27, 0.07, 0, 0.82, 0.4, H, 0, 0, 12);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.box('seed', 0.05, 0.03, 0.03, Math.cos(a) * 0.26, 0.89, 0.4 + Math.sin(a) * 0.26, 0, a, 0); }
  if (hz()) b.gcyl('G', 2.2, 0.1, 0.1, 0.06, 8, 0, 0.8, 0.4);
  return { group: b.build(mat) };
}

// Churro bundle on a spotted sprinter's arm.
function arms_churro(pal, mat, s) {
  const b = nb(pal);
  for (const [x, y] of [[0.02, 0.06], [0.26, 0.06], [0.14, 0.26]]) {
    b.tube('cake', 0.13, 0.9, 6, s * x, y, 0);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box(hz() ? 'PD' : 'syrup', 0.03, 0.03, 0.9, s * x + Math.cos(a) * 0.13, y + Math.sin(a) * 0.13, 0); }
    if (hz()) b.gtube('G', 2.0, 0.07, 0.03, 6, s * x, y, 0.46); else b.tube('syrup', 0.08, 0.04, 6, s * x, y, 0.46);
  }
  b.box(hz() ? 'L' : 'cream', 0.5, 0.5, 0.12, s * 0.14, 0.14, -0.1);
  for (let i = 0; i < 8; i++) b.box('seed', 0.04, 0.04, 0.04, s * (pr(i) * 0.3), 0.36 + pr(i + 3) * 0.06, (pr(i + 6) - 0.5) * 0.8);
  const f = forelimb(b, s, 0.1, -0.58, 0.78, 0.28, 'sprint');
  for (let i = 0; i < 4; i++) f.box('SD', 0.06, 0.06, 0.06, s * 0.25, -0.5 - (i % 2) * 0.14, 0.16 + i * 0.14);
  return { group: b.build(mat), hand: [s * 0.1, -0.58, 0.78] };
}
// Pie shields: a lattice pie strapped to each forearm.
function arms_shield(pal, mat, s) {
  const b = nb(pal);
  b.rbox('S', 0.6, 0.5, 0.74, s * 0.16, 0.1, 0, 0.14); b.box('SD', 0.62, 0.07, 0.3, s * 0.16, 0.34, 0);
  const f = forelimb(b, s, 0.14, -0.64, 0.84, 0.38, 'tray');
  const x = s * 0.5;
  f.axle(hz() ? 'PD' : 'L', 0.78, 0.08, 14, x, -0.36, 0.44);
  f.axle(hz() ? 'P' : 'crust', 0.72, 0.1, 14, x + s * 0.06, -0.36, 0.44);
  if (hz()) {
    f.gbox('G', 2.0, 0.04, 0.14, 0.7, x + s * 0.12, -0.2, 0.44); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; bolts(f, [[x + s * 0.12, -0.36 + Math.cos(a) * 0.62, 0.44 + Math.sin(a) * 0.62]]); }
    for (let i = -2; i <= 2; i++) f.box('W', 0.03, 0.12, 0.14, x + s * 0.12, -0.7, 0.44 + i * 0.2, 0.5);
  } else {
    f.axle('tomato', 0.6, 0.11, 14, x + s * 0.07, -0.36, 0.44);
    for (let i = -2; i <= 2; i++) { f.box('toast', 0.05, 0.1, 1.1 - Math.abs(i) * 0.2, x + s * 0.13, -0.36 + i * 0.24, 0.44); f.box('toast', 0.05, 1.1 - Math.abs(i) * 0.2, 0.1, x + s * 0.14, -0.36, 0.44 + i * 0.24); }
    f.torus('toast', 0.7, 0.07, x + s * 0.1, -0.36, 0.44, 0, H, 0, 14);
  }
  f.box('K', 0.3, 0.12, 0.12, s * 0.34, -0.5, 0.3); f.box('K', 0.3, 0.12, 0.12, s * 0.34, -0.5, 0.6);
  return { group: b.build(mat), hand: [s * 0.14, -0.64, 0.84] };
}

// =====================================================================
// Third wave.
// =====================================================================
// Capybara Trot: a sturdy four-legged mammal barrel joined directly to the underside of the core.
function legs_trot(pal, mat) {
  const group = new THREE.Group();
  const hipY = 2.04, hy = 1.6, seatCap = 0.14;
  const b = nb(pal);
  b.rbox(hz() ? 'P' : 'S', 1.14, 0.62, 2.06, 0, hipY - 0.28, 0, 0.2);
  b.rbox('SL', 0.92, 0.16, 1.82, 0, hy - 0.22, 0, 0.06);
  if (hz()) {
    b.cyl('K', 0.4, 0.46, 0.2, 10, 0, hipY + 0.06, 0); b.torus('L', 0.44, 0.04, 0, hipY + 0.14, 0);
    b.sym((s) => b.gbox('G', 1.6, 0.04, 0.12, 1.12, s * 0.58, hipY - 0.3, 0));
  } else {
    b.cyl('SD', 0.38, 0.44, 0.12, 10, 0, hipY + 0.05, 0);
    b.rbox('tomato', 1.02, 0.08, 0.36, 0, hipY - 0.04, -0.82, 0.03); b.rbox('cream', 0.98, 0.07, 0.3, 0, hipY - 0.03, -0.96, 0.03); b.ball('leaf', 0.14, 0, 0.32, hipY + 0.02, -0.9, 1.3, 0.3, 1);
  }
  for (const z of [-0.62, 0.62]) { b.box('SD', 1.16, 0.07, 0.09, 0, hipY - 0.06, z); b.sym((s) => bolts(b, [[s * 0.58, hipY - 0.26, z]])); }
  const tb = nb(pal); tail(tb, 'S', 'SD', 0, hipY - 0.24, -1.0, 0.5, 0.16, 0.2, 3);
  const body = put(group, b.build(mat)), pelvisTail = put(body, tb.build(mat));
  const L1 = 0.82, L2 = 0.86;
  const legs = [];
  for (const sz of [1, -1]) for (const sx of [1, -1]) {
    legs.push(walkerLeg(group, pal, mat,
      { hip: [sx * 0.52, hy - 0.06, sz * 0.74], home: [sx * 0.66, 0.2, sz * 0.84], L1, L2, bend: [sx * 0.26, -0.22, sz * 0.9] }, {
        upper: (u) => { u.lathe('S', LIMB(0.26, 0.2, L1), 10, 0, 0.02, 0, Math.PI).box('SD', 0.42, 0.07, 0.46, 0, -L1 * 0.7, 0).axle('K', 0.14, 0.46, 8, 0, -L1, 0); piston(u, 0, -L1 * 0.5, -0.22 * sz, 0.4); return u; },
        lower: (u) => u.lathe('S', LIMB(0.19, 0.18, L2), 10, 0, 0, 0, Math.PI).box('SD', 0.34, 0.1, 0.38, 0, -L2 + 0.1, 0),
        foot: (u) => nails(u.rbox('S', 0.44, 0.22, 0.56, 0, -0.07, 0.06, 0.07).cyl('K', 0.1, 0.1, 0.36, 8, 0, 0.04, 0, 0, 0, H), 0.38, -0.1, 0.36),
      }));
  }
  return { group, hipY, seatCap, kind: 'walker', body, pelvisTail, walker: { legs, stepLen: 0.52, stepHeight: 0.22, stepTime: 0.17, gait: [[0, 3], [1, 2]] } };
}
// Basilisk Slither: a coiled base and a tail that snakes behind.
function legs_slither(pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.34;
  const base = node(group);
  const b = nb(pal);
  b.torus('S', 0.72, 0.32, 0, 0.36, 0, H, 0, 0, 14); b.torus('SD', 0.72, 0.12, 0, 0.62, 0, H, 0, 0, 14);
  b.torus('S', 0.52, 0.28, 0, 0.82, 0.04, H, 0, 0, 12);
  b.cyl('S', 0.4, 0.5, 0.4, 10, 0, 1.06, 0); b.cyl('SL', 0.3, 0.44, 0.5, 8, 0, 0.9, 0.36, 0.3);
  b.cyl('K', 0.36, 0.42, 0.2, 10, 0, hipY - 0.06, 0); b.torus('L', 0.4, 0.04, 0, hipY, 0);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; if (hz()) b.gbox('G', 1.5, 0.08, 0.08, 0.08, Math.cos(a) * 1.02, 0.36, Math.sin(a) * 1.02); else b.ball('nori', 0.09, 0, Math.cos(a) * 1.0, 0.4, Math.sin(a) * 1.0); }
  put(base, b.build(mat));
  const segs = [], step = 0.4, z0 = -0.58;
  for (let i = 0; i < 6; i++) {
    const r = 0.38 - i * 0.048;
    const sb = nb(pal);
    sb.ball('S', r, 1, 0, 0, 0, 1, 0.82, 1.55);
    sb.torus('SD', r * 0.92, 0.042, 0, 0, r * 0.42, 0, 0, 0, 12);
    sb.cyl('SD', r * 0.9, r * 0.9, 0.08, 10, 0, 0, 0, H);
    sb.rbox('SL', r * 1.1, 0.07, r * 2.1, 0, -r * 0.68, 0, 0.02);
    if (!hz()) { sb.ball('nori', 0.075, 0, r * 0.48, r * 0.48, 0.12); sb.ball('nori', 0.06, 0, -r * 0.44, r * 0.42, -0.14); }
    else { sb.gbox('G', 1.6, 0.06, 0.06, r * 1.4, 0, r * 0.7, 0); sb.sym((s) => sb.cbox('PD', 0.05, r * 0.7, r * 1.2, s * r * 0.86, 0, 0, 0.015)); }
    if (i === 5) sb.cone('SD', r * 0.65, 0.52, 8, 0, 0, -0.48, -H);
    const n = put(group, sb.build(mat), 0, 0.28 + r * 0.3, z0 - i * step);
    segs.push(n);
  }
  return { group, hipY, kind: 'slither', seatCap: 0.42, body: base, slither: { segs, phase: 0, z0, step } };
}

// Caprese Capybara: tomato, mozzarella and basil, stacked.
function core_caprese(pal, mat) {
  const b = nb(pal);
  waist(b); belly(b, 1.2, 1.1, 0.4);
  for (let i = 0; i < 5; i++) {
    const y = 0.76 + i * 0.24, ox = (i % 2 ? 0.07 : -0.06), oz = (i % 3 - 1) * 0.05;
    b.cyl(i % 2 ? 'cream' : 'tomato', 0.96 - i * 0.03, 0.98 - i * 0.03, 0.2, 14, ox, y, oz);
    if (hz()) b.gcyl('G', 1.5, 0.99 - i * 0.03, 0.99 - i * 0.03, 0.03, 14, ox, y + 0.11, oz);
    else if (i < 4) for (let k = 0; k < 3; k++) { const a = i * 1.3 + k * 2.1; b.ball('leaf', 0.24, 0, Math.cos(a) * 0.92, y + 0.12, Math.sin(a) * 0.92, 1.3, 0.2, 0.8); }
  }
  if (hz()) {
    b.cyl('PD', 0.5, 0.7, 0.2, 10, 0, 2.0, 0); b.gball('G', 2.6, 0.2, 0, 0, 2.14, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; bolts(b, [[Math.cos(a) * 0.8, 1.86, Math.sin(a) * 0.8]]); }
    b.gbox('G', 1.8, 0.4, 0.08, 0.05, 0, 0.82, 0.99);
    b.sym((s) => b.axle('L', 0.26, 0.08, 8, s * 1.0, 1.05, 0));
    b.axle('K', 0.2, 2.1, 8, 0, 1.05, 0);
  }
  else {
    b.at(-0.06, 1.835, 0, 0.65);
    for (let i = 0; i < 5; i++) { const z = (i - 2) * 0.24, len = 2 * Math.sqrt(Math.max(0.04, 0.76 * 0.76 - z * z)); b.cbox('syrup', len, 0.025, 0.055, 0, 0, z, 0.01); }
    b.at();
    roundDrips(b, 'syrup', 0.85, 0.85, 1.78, 6, 2);
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.3; b.ball('leaf', 0.26, 0, -0.06 + Math.cos(a) * 0.18, 1.89, Math.sin(a) * 0.18, 1.45, 0.22, 0.85); }
    for (let i = 0; i < 8; i++) { const a = pr(i) * TAU, r = 0.2 + pr(i + 5) * 0.48; b.box(i % 2 ? 'cream' : 'nori', 0.04, 0.025, 0.04, -0.06 + Math.cos(a) * r, 1.84, Math.sin(a) * r, 0, a, 0); }
  }
  return { group: b.build(mat), shoulderX: 1.12, shoulderY: 1.05, head: [0, 0.86, 0.98], back: [0, 0.8, -1.0] };
}
// Churro Cheetah: a paper cone of churros with a pot of chocolate.
function core_churros(pal, mat) {
  const b = nb(pal);
  waist(b, 0.36); belly(b, 0.9, 0.84, 0.4);
  b.tbox(hz() ? 'PD' : 'cream', 1.0, 0.9, 0.9, 1.3, 1.3, 0, 1.0, 0);
  if (!hz()) for (let i = 0; i < 5; i++) b.box('tomato', 0.1, 0.92, 0.03, -0.4 + i * 0.2, 1.0, 0.52, -0.16);
  const pts = [[0, 0], [0.34, 0.14], [-0.34, 0.14], [0.2, -0.3], [-0.2, -0.3], [0, 0.36]];
  pts.forEach(([x, z], i) => {
    const h = 1.2 + pr(i) * 0.4;
    b.cyl('cake', 0.15, 0.15, h, 6, x, 1.3 + h / 2, z, (pr(i + 3) - 0.5) * 0.2, 0, (pr(i + 5) - 0.5) * 0.2);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.box(hz() ? 'PD' : 'syrup', 0.03, h, 0.03, x + Math.cos(a) * 0.15, 1.3 + h / 2, z + Math.sin(a) * 0.15); }
    if (hz()) b.gcyl('G', 2.4, 0.1, 0.1, 0.05, 6, x, 1.32 + h, z); else for (let k = 0; k < 3; k++) b.box('seed', 0.04, 0.04, 0.04, x + (pr(i + k) - 0.5) * 0.2, 1.5 + k * 0.3, z + 0.15);
  });
  if (!hz()) b.deco(true);
  b.cyl(hz() ? 'L' : 'cream', 0.26, 0.2, 0.3, 10, 0.66, 0.9, -0.3); b.gcyl(hz() ? 'G' : 'meat', hz() ? 2.2 : 0.9, 0.22, 0.22, 0.04, 10, 0.66, 1.05, -0.3);
  b.deco(false);
  if (hz()) {
    b.gbox('G', 1.8, 0.3, 0.07, 0.05, 0, 0.72, 0.5);
    b.sym((s) => b.axle('L', 0.22, 0.08, 8, s * 0.86, 1.0, 0));
    b.axle('K', 0.16, 1.8, 8, 0, 1.0, 0);
  }
  return { group: b.build(mat), shoulderX: 1.0, shoulderY: 1.0, head: [0, 0.74, 0.74], back: [0, 0.74, -0.74] };
}
// Benedict Lobster: muffin, ham, a poached egg, and too much hollandaise.
function core_benedict(pal, mat) {
  const b = nb(pal);
  waist(b, 0.46); belly(b, 1.4, 1.2, 0.42);
  b.cyl('toast', 1.04, 1.0, 0.36, 14, 0, 0.86, 0); b.cyl('crust', 1.06, 1.06, 0.1, 14, 0, 0.86, 0);
  for (let i = 0; i < 12; i++) b.box('crust', 0.07, 0.07, 0.05, Math.cos(i * 0.52) * 1.03, 0.76 + pr(i) * 0.2, Math.sin(i * 0.52) * 1.03);
  b.cyl('salmon', 1.1, 1.1, 0.1, 14, 0.03, 1.1, 0);
  if (hz()) frill(b, 'PD', 2.0, 2.0, 1.08, 10, 0.3); else roundFrill(b, 'salmon', 1.08, 1.08, 1.09, 14, 0.28);
  b.ball(hz() ? 'PL' : 'cream', 0.94, 2, 0, 1.24, 0, 1, 0.56, 1);
  if (hz()) {
    b.gball('G', 2.6, 0.5, 2, 0, 1.56, 0.1, 1, 0.6, 1); b.torus('L', 0.56, 0.05, 0, 1.6, 0.1); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; bolts(b, [[Math.cos(a) * 0.9, 1.3, Math.sin(a) * 0.9]]); }
    b.gbox('G', 1.8, 0.4, 0.08, 0.05, 0, 0.8, 1.06);
    b.sym((s) => b.axle('L', 0.28, 0.08, 8, s * 1.1, 1.05, 0));
    b.axle('K', 0.22, 2.3, 8, 0, 1.05, 0);
  }
  else {
    b.ball('butter', 0.62, 2, 0, 1.54, 0.06, 1.08, 0.56, 1.08);
    b.cyl('butter', 0.88, 0.92, 0.06, 14, 0, 1.38, 0);
    roundDrips(b, 'butter', 0.91, 0.91, 1.38, 10, 4);
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = 0.14 + pr(i) * 0.36; b.torus('leaf', 0.044, 0.016, Math.cos(a) * r, 1.82 - r * 0.16, 0.06 + Math.sin(a) * r, H, 0, 0, 8); }
    for (let i = 0; i < 10; i++) { const a = pr(i + 12) * TAU, r = 0.1 + pr(i + 20) * 0.44; b.box(0xd8442f, 0.032, 0.02, 0.032, Math.cos(a) * r, 1.83 - r * 0.18, 0.06 + Math.sin(a) * r, 0, a, 0); }
  }
  return { group: b.build(mat), shoulderX: 1.22, shoulderY: 1.05, head: [0, 0.84, 1.04], back: [0, 0.8, -1.08] };
}
// Sundae Giraffe: a tall parfait glass, layered to the brim.
function core_parfait(pal, mat) {
  const b = nb(pal);
  waist(b, 0.36); belly(b, 0.9, 0.84, 0.4);
  b.cyl(hz() ? 'L' : 'cream', 0.5, 0.6, 0.12, 12, 0, 0.72, 0);
  const layers = ['berry', 'cream', 'toast', 'cherry', 'cream'];
  layers.forEach((c, i) => {
    const r0 = 0.5 + i * 0.07, r1 = 0.57 + i * 0.07;
    b.cyl(c, r1, r0, 0.26, 14, 0, 0.9 + i * 0.26, 0);
    if (hz()) b.gcyl('G', 1.5, r1 + 0.01, r1 + 0.01, 0.03, 14, 0, 1.03 + i * 0.26, 0);
  });
  b.torus(hz() ? 'L' : 'cream', 0.86, 0.05, 0, 2.06, 0);
  if (hz()) {
    b.cyl('PD', 0.7, 0.86, 0.2, 12, 0, 2.16, 0); b.cyl('L', 0.06, 0.06, 0.8, 6, 0.3, 2.5, -0.2); b.gball('G', 2.6, 0.1, 0, 0.3, 2.94, -0.2); for (let i = 0; i < 4; i++) { const a = i * H + 0.78; b.box('PD', 0.1, 1.4, 0.1, Math.cos(a) * 0.74, 1.4, Math.sin(a) * 0.74, 0, 0, 0); }
    b.gbox('G', 1.8, 0.3, 0.07, 0.05, 0, 0.72, 0.5);
    b.sym((s) => b.axle('L', 0.22, 0.08, 8, s * 0.86, 1.1, 0));
    b.axle('K', 0.16, 1.8, 8, 0, 1.1, 0);
  }
  else { b.ball('cream', 0.7, 2, 0, 2.2, 0, 1, 0.6, 1); b.ball('cream', 0.44, 1, 0.06, 2.56, 0, 1, 0.7, 1); b.deco(true); b.ball('cherry', 0.16, 0, 0.06, 2.9, 0); b.cyl('woodD', 0.015, 0.015, 0.2, 4, 0.1, 3.06, 0, 0, 0, -0.4); b.box('cake', 0.3, 0.7, 0.05, -0.4, 2.6, -0.2, 0, 0.4, 0.3); for (let i = 0; i < 8; i++) b.box(['icing', 'butter', 'leaf', 'tomato'][i % 4], 0.04, 0.04, 0.1, (pr(i) - 0.5) * 0.9, 2.5 + pr(i + 6) * 0.2, (pr(i + 3) - 0.5) * 0.9, pr(i), pr(i + 1) * 3, 0); b.box('syrup', 0.1, 0.4, 0.04, 0.3, 2.2, 0.62); b.deco(false); }
  return { group: b.build(mat), shoulderX: 1.0, shoulderY: 1.1, head: [0, 0.74, 0.72], back: [0, 0.8, -0.78] };
}

// Capybara: unbothered, with something balanced on its head.
function head_capybara(pal, mat) {
  const b = nb(pal);
  neck(b, 0.26, 0.4);
  b.rbox('S', 0.72, 0.58, 1.0, 0, 0.36, 0.54, 0.18);
  b.rbox('SD', 0.5, 0.26, 0.1, 0, 0.36, 1.06, 0.06); b.box('eye', 0.06, 0.06, 0.04, 0.1, 0.38, 1.11); b.box('eye', 0.06, 0.06, 0.04, -0.1, 0.38, 1.11); b.box('SD', 0.3, 0.03, 0.04, 0, 0.2, 1.05);
  b.sym((s) => { eye(b, s * 0.24, 0.52, 0.86, 0.8); b.box('S', 0.18, 0.08, 0.05, s * 0.24, 0.58, 0.87); b.ball('S', 0.1, 0, s * 0.3, 0.7, 0.22, 1, 1, 0.6); b.ball(hz() ? 'PD' : 'SD', 0.05, 0, s * 0.3, 0.7, 0.26, 1, 1, 0.6); for (const y of [0.3, 0.24]) b.box('L', 0.24, 0.012, 0.012, s * 0.4, y, 0.98, 0, s * -0.3, 0); });
  if (hz()) { b.cbox('PD', 0.6, 0.08, 0.7, 0, 0.68, 0.5, 0.03); b.gbox('G', 2.0, 0.3, 0.05, 0.05, 0, 0.74, 0.7); }
  else { b.cyl('tomato', 0.2, 0.2, 0.08, 10, 0, 0.7, 0.5); b.cyl('cream', 0.18, 0.18, 0.08, 10, 0.02, 0.78, 0.5); b.ball('leaf', 0.14, 0, 0, 0.84, 0.5, 1.4, 0.3, 1); b.ball('tomato', 0.1, 0, 0.02, 0.9, 0.5); }
  return { group: b.build(mat) };
}
// Salamander: flat spotted head, crouton crown.
function head_salamander(pal, mat) {
  const b = nb(pal);
  neck(b, 0.2, 0.36);
  b.tbox('S', 0.86, 0.3, 0.9, 0.4, 1, 0, 0.26, 0.5, H); b.rbox('S', 0.86, 0.3, 0.5, 0, 0.26, 0.3, 0.1);
  b.rbox('SL', 0.7, 0.1, 0.9, 0, 0.1, 0.5, 0.03);
  b.sym((s) => { b.ball('S', 0.17, 1, s * 0.3, 0.44, 0.5); eye(b, s * 0.3, 0.46, 0.65, 0.9); for (let i = 0; i < 3; i++) b.ball(hz() ? 'G' : 'butter', 0.06, 0, s * (0.16 + i * 0.1), 0.42, 0.14 + pr(i) * 0.5, 1, 0.4, 1); b.box('SD', 0.04, 0.04, 0.04, s * 0.08, 0.3, 0.94); });
  b.box('SD', 0.5, 0.03, 0.04, 0, 0.18, 0.92);
  frill(b, 'lettuce', 0.9, 0.3, 0.3, 8, 0.2);
  if (hz()) { b.cbox('PD', 0.5, 0.08, 0.5, 0, 0.44, 0.3, 0.03); b.cyl('L', 0.02, 0.02, 0.5, 5, -0.2, 0.7, 0.2); }
  else for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; b.rbox('toast', 0.16, 0.16, 0.16, Math.cos(a) * 0.22, 0.52, 0.24 + Math.sin(a) * 0.18, 0.03, pr(i), pr(i + 1), 0); b.box('crust', 0.17, 0.03, 0.17, Math.cos(a) * 0.22, 0.61, 0.24 + Math.sin(a) * 0.18, pr(i), pr(i + 1), 0); }
  return { group: b.build(mat) };
}
// Basilisk: hooded, fanged, crowned in pearls.
function head_basilisk(pal, mat) {
  const b = nb(pal);
  neck(b, 0.2, 0.5);
  b.rbox('S', 0.56, 0.4, 0.6, 0, 0.36, 0.36, 0.12); b.tbox('S', 0.56, 0.4, 0.5, 0.5, 0.6, 0, 0.36, 0.9, H);
  b.rbox('SL', 0.44, 0.1, 0.8, 0, 0.14, 0.6, 0.03);
  b.sym((s) => {
    b.tbox('S', 0.5, 0.9, 0.08, 0.5, 1, s * 0.5, 0.36, 0.1, 0, s * 0.4, s * -0.5); b.tbox('SL', 0.4, 0.7, 0.05, 0.5, 1, s * 0.5, 0.36, 0.15, 0, s * 0.4, s * -0.5);
    eye(b, s * 0.2, 0.46, 0.67, 0.9);
    b.cone('nail', 0.04, 0.24, 4, s * 0.12, 0.02, 1.0, Math.PI);
    b.box(hz() ? 'G' : 'tomato', 0.03, 0.03, 0.3, s * 0.05, 0.16, 1.26, 0, s * 0.3, 0);
  });
  for (let i = 0; i < 5; i++) b.ball(hz() ? 'G' : 'nori', 0.08 - i * 0.008, 0, 0, 0.62, 0.7 - i * 0.16);
  b.box('SD', 0.3, 0.03, 0.04, 0, 0.2, 1.12);
  return { group: b.build(mat) };
}
// Badger: white stripe, bun on top.
function head_badger(pal, mat) {
  const b = nb(pal);
  neck(b, 0.24, 0.4);
  b.rbox('S', 0.7, 0.54, 0.7, 0, 0.36, 0.42, 0.16); b.tbox('S', 0.5, 0.34, 0.5, 0.5, 0.6, 0, 0.3, 0.92, H);
  b.box('SL', 0.2, 0.56, 0.72, 0, 0.37, 0.42); b.box('SL', 0.16, 0.3, 0.4, 0, 0.36, 0.94);
  b.box('eye', 0.12, 0.08, 0.05, 0, 0.3, 1.16);
  b.sym((s) => { eye(b, s * 0.22, 0.46, 0.78); b.box('SD', 0.2, 0.3, 0.05, s * 0.22, 0.44, 0.77); b.ball('S', 0.1, 0, s * 0.3, 0.66, 0.22, 1, 1, 0.6); b.ball('SL', 0.05, 0, s * 0.3, 0.66, 0.27, 1, 1, 0.6); b.cone('nail', 0.03, 0.1, 4, s * 0.1, 0.14, 1.06, Math.PI); });
  b.ball(hz() ? 'PL' : 'bun', 0.34, 1, 0, 0.72, 0.36, 1, 0.6, 1);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.box(hz() ? 'PD' : 'toast', 0.03, 0.03, 0.2, Math.sin(a) * 0.14, 0.9, 0.36 + Math.cos(a) * 0.14, 0.5, a, 0); }
  if (hz()) b.gball('G', 2.4, 0.07, 0, 0, 0.94, 0.36);
  return { group: b.build(mat) };
}

// Bao mitts: a steamed bun for a fist.
function arms_bao(pal, mat, s) {
  const b = nb(pal);
  b.cyl('wood', 0.42, 0.42, 0.3, 12, s * 0.16, 0.14, 0); b.cyl('woodD', 0.44, 0.44, 0.06, 12, s * 0.16, 0.14, 0); b.cyl('woodD', 0.44, 0.44, 0.06, 12, s * 0.16, 0.28, 0);
  b.ball(hz() ? 'PL' : 'bun', 0.3, 1, s * 0.16, 0.36, 0, 1, 0.6, 1);
  const f = forelimb(b, s, 0.14, -0.64, 0.84, 0.36, 'digger');
  f.ball(hz() ? 'P' : 'bun', 0.4, 2, s * 0.14, -0.62, 0.46, 1, 0.9, 1.1);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.box(hz() ? 'PD' : 'toast', 0.03, 0.03, 0.24, s * 0.14 + Math.sin(a) * 0.14, -0.3, 0.46 + Math.cos(a) * 0.14, 0.5, a, 0); }
  if (hz()) { for (const z of [0.3, 0.6]) f.gbox('G', 1.6, 0.06, 0.06, 0.06, s * 0.52, -0.6, z); f.box('W', 0.5, 0.06, 0.1, s * 0.14, -0.24, 0.46); }
  return { group: b.build(mat), hand: [s * 0.14, -0.64, 0.84] };
}
// Salad tongs: precise, with a bowl on the shoulder.
function arms_tongs(pal, mat, s) {
  const b = nb(pal);
  b.cyl(hz() ? 'PD' : 'wood', 0.42, 0.26, 0.3, 12, s * 0.14, 0.12, 0); b.torus(hz() ? 'L' : 'woodD', 0.42, 0.04, s * 0.14, 0.27, 0);
  if (hz()) b.gcyl('G', 2.0, 0.34, 0.34, 0.04, 10, s * 0.14, 0.27, 0);
  else { b.ball('lettuce', 0.34, 1, s * 0.14, 0.3, 0, 1, 0.5, 1); frill(b, 'lettuce', 0.5, 0.5, 0.36, 8, 0.2); b.ball('tomato', 0.1, 0, s * 0.24, 0.44, 0.1); b.ball('tomato', 0.09, 0, s * 0.02, 0.44, -0.1); b.rbox('toast', 0.12, 0.12, 0.12, s * 0.1, 0.46, 0.16, 0.02, 0.4, 0.4, 0); }
  const f = forelimb(b, s, 0.1, -0.58, 0.78, 0.28, 'wrap');
  for (const y of [-0.34, -0.82]) { f.cbox('L', 0.08, 0.04, 1.2, s * 0.32, y, 0.9, 0.015, y > -0.5 ? 0.06 : -0.06); f.cbox('L', 0.14, 0.05, 0.2, s * 0.32, y + (y > -0.5 ? -0.06 : 0.06), 1.5, 0.015); }
  f.cyl('K', 0.05, 0.05, 0.56, 6, s * 0.32, -0.58, 0.3);
  return { group: b.build(mat), hand: [s * 0.1, -0.58, 0.78] };
}

// =====================================================================
// Organic forms: lathed skulls, snouts, ears and tails (used by the reworked heads below).
// =====================================================================
const EGG = [[0, 0], [0.2, 0.02], [0.36, 0.12], [0.45, 0.3], [0.44, 0.5], [0.34, 0.68], [0.18, 0.78], [0, 0.82]];
// A rounded skull whose long axis points forward (+Z). w/h/len are full sizes.
function skull(b, key, w, h, len, x, y, z) { b.lathe(key, EGG.map(([r, t]) => [r / 0.45 * 0.5, (t / 0.82 - 0.5) * len]), 12, x, y, z, H, 0, 0, w, h); }
// A tapering muzzle from radius r0 down to r1.
function snout(b, key, r0, r1, len, x, y, z, flat = 0.8) { const pd = b.isDeco; b.deco(true); b.lathe(key, [[r0, 0], [r0 * 0.98, len * 0.3], [(r0 + r1) / 2, len * 0.7], [r1, len * 0.92], [r1 * 0.6, len], [0, len * 1.02]], 10, x, y, z, H, 0, 0, 1, flat); b.deco(pd); }
// A leaf-shaped ear that flops a little.
function ear(b, key, inner, x, y, z, size, tilt, s) {
  const pd = b.isDeco; b.deco(true);
  const P = [[0, 0], [0.5, 0.12], [0.62, 0.4], [0.5, 0.7], [0.22, 0.94], [0, 1]];
  b.flex(0.32, true);
  b.lathe(key, P.map(([r, t]) => [r * size * 0.5, t * size]), 8, x, y, z, 0.15, 0, tilt, 1, 0.36);
  b.lathe(inner, P.map(([r, t]) => [r * size * 0.3, t * size * 0.8]), 8, x, y + size * 0.06, z + size * 0.07, 0.15, 0, tilt, 1, 0.3);
  b.flex(0);
  b.deco(pd);
}
// A tail of tapering segments along an upward curl; whips about on the spring.
function tail(b, key, key2, x, y, z, len, r, curl = 0.5, n = 5) {
  let px = x, py = y, pz = z, a = -0.25; // angle above straight-back
  const seg = len / n;
  for (let i = 0; i < n; i++) {
    const r0 = r * (1 - i / (n + 0.6)), r1 = r * (1 - (i + 1) / (n + 0.6));
    b.flex(0.12 + i * 0.2);
    b.lathe(i % 2 ? key2 : key, [[r0, 0], [(r0 + r1) / 2 * 1.06, seg * 0.5], [r1, seg], [0, seg * 1.04]], 8, px, py, pz, a - H, 0, 0);
    // advance along the segment's own axis (a lathe built up +Y, pitched by -a - H about X)
    const th = a - H;
    py += Math.cos(th) * seg; pz += Math.sin(th) * seg;
    a += curl;
  }
  b.flex(0);
}

// Tortoise: domed skull, soft beak, heavy lids.
function head_std_o(pal, mat) {
  const b = nb(pal);
  neck(b);
  skull(b, 'S', 0.92, 0.78, 1.0, 0, 0.32, 0.5);
  b.deco(true);
  snout(b, 'S', 0.3, 0.2, 0.3, 0, 0.24, 0.84, 0.7);
  b.lathe('SL', [[0, 0], [0.3, 0.02], [0.34, 0.1], [0.2, 0.16], [0, 0.17]], 10, 0, 0.06, 0.56, 0, 0, 0, 1, 1.3);
  for (const [x, y, z] of [[0, 0.7, 0.42], [0.2, 0.66, 0.26], [-0.2, 0.66, 0.26], [0, 0.66, 0.1], [0.28, 0.58, 0.5], [-0.28, 0.58, 0.5]]) b.rbox('SD', 0.16, 0.06, 0.14, x, y, z, 0.03);
  eye(b, 0.3, 0.44, 0.8, 1.1); eye(b, -0.3, 0.44, 0.8, 1.1);
  mouth(b, 0, 0.17, 1.12, 0.3); b.box('SD', 0.04, 0.05, 0.05, 0.07, 0.3, 1.14); b.box('SD', 0.04, 0.05, 0.05, -0.07, 0.3, 1.14);
  if (hz()) { b.cyl('L', 0.02, 0.02, 0.5, 5, -0.24, 0.9, 0.3); b.rbox('PD', 0.56, 0.1, 0.5, 0, 0.7, 0.46, 0.04); b.sym((s) => { b.rbox('PD', 0.08, 0.24, 0.34, s * 0.44, 0.3, 0.44, 0.03); bolts(b, [[s * 0.47, 0.38, 0.5]]); }); }
  else b.sym((s) => b.box('cheek', 0.1, 0.07, 0.04, s * 0.36, 0.26, 0.9));
  return { group: b.build(mat) };
}
// Tiger: broad cheeks, leaf ears, fanged muzzle.
function head_heavy_o(pal, mat) {
  const b = nb(pal);
  neck(b, 0.26, 0.4);
  skull(b, 'S', 1.06, 0.84, 0.96, 0, 0.36, 0.44);
  b.deco(true);
  b.sym((s) => b.lathe('SL', [[0, 0], [0.2, 0.03], [0.26, 0.14], [0.16, 0.26], [0, 0.28]], 8, s * 0.36, 0.2, 0.5, H, 0, 0, 1, 0.8));
  snout(b, 'SL', 0.3, 0.2, 0.34, 0, 0.22, 0.78, 0.74);
  b.rbox('eye', 0.16, 0.1, 0.08, 0, 0.3, 1.12, 0.04); b.box('SD', 0.03, 0.12, 0.04, 0, 0.2, 1.11); mouth(b, 0, 0.12, 1.08, 0.3);
  eye(b, 0.26, 0.5, 0.84, 1.15); eye(b, -0.26, 0.5, 0.84, 1.15);
  for (const x of [-0.22, 0, 0.22]) b.rbox('SD', 0.09, 0.07, 0.44, x, 0.76 - Math.abs(x) * 0.2, 0.36, 0.03);
  b.rbox('SD', 0.2, 0.07, 0.1, 0, 0.7, 0.74, 0.03);
  b.sym((s) => {
    ear(b, 'S', hz() ? 'PD' : 'cheek', s * 0.36, 0.66, 0.2, 0.5, s * -0.35, s);
    for (const y of [0.52, 0.36, 0.2]) b.rbox('SD', 0.07, 0.09, 0.3 - (0.52 - y) * 0.2, s * 0.5, y, 0.36, 0.03);
    b.cone('nail', 0.06, hz() ? 0.36 : 0.2, 4, s * 0.16, hz() ? -0.08 : 0.0, 1.0, Math.PI);
    b.flex(0.14); for (const y of [0.26, 0.2, 0.14]) b.box('L', 0.34, 0.015, 0.015, s * 0.42, y, 0.98, 0, s * -0.3, (y - 0.2) * s); b.flex(0);
    for (let i = 0; i < 3; i++) b.box('SD', 0.03, 0.03, 0.03, s * (0.1 + i * 0.05), 0.2 + (i % 2) * 0.04, 1.1);
    if (hz()) { b.rbox('PD', 0.3, 0.1, 0.5, s * 0.3, 0.76, 0.5, 0.04); bolts(b, [[s * 0.5, 0.12, 0.6]]); }
  });
  return { group: b.build(mat) };
}
// Boar: long tapering snout, flat disc nose, tusks, bristles.
function head_boar_o(pal, mat) {
  const b = nb(pal);
  mouth(b, 0, 0.1, 1.22, 0.3);
  neck(b, 0.28, 0.4);
  skull(b, 'S', 0.98, 0.86, 0.9, 0, 0.38, 0.42);
  b.deco(true);
  snout(b, 'S', 0.34, 0.22, 0.7, 0, 0.28, 0.7, 0.86);
  b.cyl('SL', 0.22, 0.22, 0.08, 10, 0, 0.28, 1.42, H); b.box('SD', 0.07, 0.1, 0.04, 0.09, 0.3, 1.47); b.box('SD', 0.07, 0.1, 0.04, -0.09, 0.3, 1.47);
  eye(b, 0.28, 0.54, 0.78, 0.9); eye(b, -0.28, 0.54, 0.78, 0.9);
  b.flex(0.2, true); for (let i = 0; i < 6; i++) b.cone('SD', 0.07, 0.3 - Math.abs(i - 2.5) * 0.04, 4, 0, 0.9, 0.06 + i * 0.13, -0.3); b.flex(0);
  b.rbox(hz() ? 'PD' : 'bun', 1.0, 0.2, 0.34, 0, 0.62, 0.26, 0.06); if (!hz()) b.box('crust', 1.02, 0.03, 0.05, 0, 0.66, 0.36);
  b.sym((s) => {
    b.cone('nail', 0.08, 0.46, 5, s * 0.28, 0.3, 1.16, 0.6, 0, s * -0.5); b.cone('nail', 0.05, 0.2, 5, s * 0.2, 0.12, 1.26, Math.PI - 0.3);
    ear(b, 'S', hz() ? 'PD' : 'cheek', s * 0.4, 0.72, 0.16, 0.42, s * -0.6, s);
    b.rbox('SD', 0.06, 0.3, 0.3, s * 0.48, 0.34, 0.44, 0.03);
    if (hz()) bolts(b, [[s * 0.48, 0.58, 0.6], [s * 0.3, 0.42, 1.2]]);
  });
  return { group: b.build(mat) };
}
// Capybara: long loaf of a head, blunt nose, sleepy eyes.
function head_capybara_o(pal, mat) {
  const b = nb(pal);
  neck(b, 0.26, 0.4);
  skull(b, 'S', 0.82, 0.74, 1.3, 0, 0.38, 0.6);
  b.deco(true);
  b.lathe('SD', [[0, 0], [0.26, 0.02], [0.3, 0.1], [0.24, 0.18], [0, 0.2]], 10, 0, 0.36, 1.1, H, 0, 0, 1, 0.8);
  b.box('eye', 0.06, 0.06, 0.04, 0.1, 0.4, 1.3); b.box('eye', 0.06, 0.06, 0.04, -0.1, 0.4, 1.3); mouth(b, 0, 0.2, 1.2, 0.3);
  b.sym((s) => { eye(b, s * 0.26, 0.56, 0.92, 0.8); b.rbox('S', 0.2, 0.09, 0.06, s * 0.26, 0.63, 0.93, 0.03); ear(b, 'S', hz() ? 'PD' : 'SD', s * 0.32, 0.66, 0.2, 0.26, s * -0.4, s); b.flex(0.14); for (const y of [0.3, 0.24]) b.box('L', 0.24, 0.012, 0.012, s * 0.4, y, 1.1, 0, s * -0.3, 0); b.flex(0); });
  if (hz()) { b.rbox('PD', 0.6, 0.08, 0.7, 0, 0.74, 0.5, 0.03); b.gbox('G', 2.0, 0.3, 0.05, 0.05, 0, 0.8, 0.7); return { group: b.build(mat) }; }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { hb.cyl('tomato', 0.2, 0.2, 0.08, 10, 0, 0.78, 0.5); hb.cyl('cream', 0.18, 0.18, 0.08, 10, 0.02, 0.86, 0.5); hb.ball('leaf', 0.14, 0, 0, 0.92, 0.5, 1.4, 0.3, 1); hb.ball('tomato', 0.1, 0, 0.02, 0.98, 0.5); }) };
}
// Badger: wedge muzzle, white blaze, small round ears, bun on top.
function head_badger_o(pal, mat) {
  const b = nb(pal);
  mouth(b, 0, 0.19, 1.12, 0.18);
  neck(b, 0.24, 0.4);
  skull(b, 'S', 0.86, 0.72, 0.9, 0, 0.36, 0.42);
  b.deco(true);
  snout(b, 'S', 0.3, 0.14, 0.6, 0, 0.3, 0.66, 0.8);
  b.rbox('SL', 0.2, 0.5, 0.9, 0, 0.44, 0.46, 0.06); snout(b, 'SL', 0.14, 0.09, 0.62, 0, 0.36, 0.66, 0.9);
  b.rbox('eye', 0.13, 0.09, 0.07, 0, 0.3, 1.28, 0.03);
  b.sym((s) => { eye(b, s * 0.24, 0.5, 0.8); b.rbox('SD', 0.2, 0.3, 0.06, s * 0.24, 0.48, 0.79, 0.04); ear(b, 'S', 'SL', s * 0.32, 0.6, 0.18, 0.28, s * -0.4, s); b.cone('nail', 0.03, 0.1, 4, s * 0.08, 0.16, 1.16, Math.PI); });
  if (hz()) {
    b.flex(0.12); b.ball('PL', 0.34, 2, 0, 0.78, 0.36, 1, 0.62, 1);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.box('PD', 0.03, 0.03, 0.2, Math.sin(a) * 0.14, 0.97, 0.36 + Math.cos(a) * 0.14, 0.5, a, 0); }
    b.flex(0); b.gball('G', 2.4, 0.07, 0, 0, 1.02, 0.36);
    return { group: b.build(mat) };
  }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { hb.flex(0.12); hb.ball('bun', 0.34, 2, 0, 0.78, 0.36, 1, 0.62, 1); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; hb.box('toast', 0.03, 0.03, 0.2, Math.sin(a) * 0.14, 0.97, 0.36 + Math.cos(a) * 0.14, 0.5, a, 0); } hb.flex(0); }) };
}
// Cheetah: small sleek skull, tear lines, churro crest.
function head_cheetah_o(pal, mat) {
  const b = nb(pal);
  neck(b, 0.18, 0.4);
  skull(b, 'S', 0.7, 0.62, 0.8, 0, 0.36, 0.42);
  b.deco(true);
  snout(b, 'SL', 0.22, 0.14, 0.3, 0, 0.26, 0.7, 0.8);
  b.rbox('eye', 0.12, 0.08, 0.06, 0, 0.3, 1.0, 0.03); mouth(b, 0, 0.16, 0.98, 0.22);
  eye(b, 0.2, 0.46, 0.76, 0.9); eye(b, -0.2, 0.46, 0.76, 0.9);
  b.sym((s) => {
    b.box('SD', 0.04, 0.28, 0.04, s * 0.2, 0.26, 0.8, 0, 0, s * -0.2);
    ear(b, 'S', hz() ? 'PD' : 'SD', s * 0.26, 0.58, 0.2, 0.3, s * -0.3, s);
    for (let i = 0; i < 5; i++) b.rbox('SD', 0.07, 0.07, 0.05, s * (0.3 + (i % 2) * 0.04), 0.22 + (i % 3) * 0.14, 0.14 + i * 0.1, 0.02);
    b.flex(0.14); for (const y of [0.24, 0.19]) b.box('L', 0.26, 0.012, 0.012, s * 0.3, y, 0.9, 0, s * -0.3, 0); b.flex(0);
  });
  if (hz()) {
    b.tube('cake', 0.1, 0.7, 6, 0, 0.72, 0.36);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box('PD', 0.03, 0.03, 0.7, Math.cos(a) * 0.1, 0.72 + Math.sin(a) * 0.1, 0.36); }
    b.gtube('G', 2.4, 0.06, 0.04, 6, 0, 0.72, 0.72);
    return { group: b.build(mat) };
  }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { hb.tube('cake', 0.1, 0.7, 6, 0, 0.72, 0.36); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; hb.box('syrup', 0.03, 0.03, 0.7, Math.cos(a) * 0.1, 0.72 + Math.sin(a) * 0.1, 0.36); } for (let i = 0; i < 6; i++) hb.box('seed', 0.03, 0.03, 0.03, (pr(i) - 0.5) * 0.14, 0.83, 0.1 + i * 0.1); }) };
}
// Beaver: chubby cheeks, buck teeth, bagel hat.
function head_beaver_o(pal, mat) {
  const b = nb(pal);
  mouth(b, 0, 0.21, 1.0, 0.26);
  neck(b, 0.24, 0.4);
  skull(b, 'S', 0.9, 0.78, 0.9, 0, 0.38, 0.42);
  b.deco(true);
  b.sym((s) => b.lathe('SL', [[0, 0], [0.2, 0.03], [0.26, 0.14], [0.16, 0.26], [0, 0.28]], 8, s * 0.22, 0.24, 0.62, H, 0, 0, 1, 0.9));
  b.rbox('eye', 0.17, 0.11, 0.08, 0, 0.4, 1.0, 0.04);
  b.rbox('nail', 0.11, 0.2, 0.06, 0.065, 0.08, 0.96, 0.02); b.rbox('nail', 0.11, 0.2, 0.06, -0.065, 0.08, 0.96, 0.02);
  eye(b, 0.24, 0.54, 0.78); eye(b, -0.24, 0.54, 0.78);
  b.sym((s) => { ear(b, 'S', hz() ? 'PD' : 'SD', s * 0.36, 0.62, 0.22, 0.26, s * -0.5, s); b.flex(0.14); for (const y of [0.3, 0.24]) b.box('L', 0.26, 0.012, 0.012, s * 0.4, y, 0.9, 0, s * -0.3, 0); b.flex(0); if (!hz()) b.box('cheek', 0.1, 0.06, 0.04, s * 0.36, 0.3, 0.82); });
  if (hz()) {
    b.torus('cake', 0.26, 0.13, 0, 0.8, 0.4, H, 0, 0, 12); b.torus('cream', 0.27, 0.07, 0, 0.88, 0.4, H, 0, 0, 12);
    b.gcyl('G', 2.2, 0.1, 0.1, 0.06, 8, 0, 0.86, 0.4);
    return { group: b.build(mat) };
  }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { hb.torus('cake', 0.26, 0.13, 0, 0.8, 0.4, H, 0, 0, 12); hb.torus('cream', 0.27, 0.07, 0, 0.88, 0.4, H, 0, 0, 12); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; hb.box('seed', 0.05, 0.03, 0.03, Math.cos(a) * 0.26, 0.95, 0.4 + Math.sin(a) * 0.26, 0, a, 0); } }) };
}

export const ANIMAL = {
  legs_trot, legs_slither, core_caprese, core_churros, core_benedict, core_parfait,
  head_capybara, head_salamander, head_basilisk, head_badger, arms_bao, arms_tongs,
  legs_ball, legs_tripod, core_bagel, core_burrito, core_avocado, core_boba,
  head_axolotl, head_boar, head_cheetah, head_beaver, arms_churro, arms_shield,
  legs_biped, legs_rj, legs_quad, legs_hex, legs_tread, legs_wheel, legs_hover,
  core_std, core_light, core_heavy, core_reactor, core_taco, core_berry, core_bao,
  head_std, head_radar, head_heavy, head_sniper, head_newt, head_giraffe, head_lobster,
  arms_std, arms_light, arms_heavy, arms_gyro, arms_claw, arms_noodle,
};
// ---------------------------------------------------------------------
// The remaining heads, rebuilt from lathed forms.
// ---------------------------------------------------------------------
// Bat: round berry head, enormous ears.
function head_radar_o(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  neck(b, 0.18, 0.36);
  skull(b, 'berry', 0.86, 0.8, 0.84, 0, 0.36, 0.42);
  b.deco(true);
  snout(b, 'S', 0.2, 0.13, 0.22, 0, 0.26, 0.74, 0.8);
  b.rbox('eye', 0.09, 0.07, 0.06, 0, 0.3, 0.97, 0.02); mouth(b, 0, 0.18, 0.92, 0.2);
  eye(b, 0.22, 0.46, 0.76, 1.0); eye(b, -0.22, 0.46, 0.76, 1.0);
  b.sym((s) => { ear(b, 'berry', hz() ? 'PD' : 'cheek', s * 0.32, 0.62, 0.24, 1.18, s * -0.34, s); b.box('nail', 0.06, 0.13, 0.045, s * 0.08, 0.12, 0.94); b.rbox('berryD', 0.14, 0.12, 0.14, s * 0.36, 0.64, 0.3, 0.03); });
  for (let i = 0; i < 5; i++) b.box('seed', 0.045, 0.045, 0.045, (pr(i) - 0.5) * 0.5, 0.7 + pr(i + 2) * 0.06, 0.3 + pr(i + 5) * 0.2);
  group.add(b.build(mat));
  const d = nb(pal); d.deco(true);
  if (hz()) { d.cyl('B', 0.42, 0.12, 0.12, 12, 0, 0, 0.1, 1.15); d.cyl('L', 0.035, 0.035, 0.3, 6, 0, 0.1, 0.22, 1.15); d.gball('G', 2.4, 0.06, 0, 0, 0.18, 0.32); d.box('K', 0.12, 0.12, 0.18, 0, -0.04, -0.04); }
  else { d.cyl('woodD', 0.035, 0.035, 0.28, 5, 0, 0.0, 0); d.ball('leaf', 0.26, 0, 0.24, 0.14, 0, 1.5, 0.34, 0.85); d.ball('leaf', 0.26, 0, -0.24, 0.14, 0, 1.5, 0.34, 0.85); }
  const spin = put(group, d.build(mat), 0, 0.88, 0.36);
  if (!hz()) spin.name = 'speciesHat';
  return { group, spin };
}
// Seal: sleek skull, long whiskered muzzle, monocle.
function head_sniper_o(pal, mat) {
  const b = nb(pal);
  mouth(b, 0, 0.13, 0.98, 0.22);
  neck(b);
  skull(b, 'S', 0.84, 0.76, 0.9, 0, 0.34, 0.4);
  b.deco(true);
  snout(b, 'SL', 0.28, 0.17, 0.38, 0, 0.24, 0.68, 0.78);
  b.rbox('eye', 0.14, 0.1, 0.08, 0, 0.3, 1.06, 0.03); b.box('SD', 0.035, 0.09, 0.04, 0, 0.2, 1.05);
  eye(b, -0.24, 0.44, 0.74);
  b.tube('M', 0.19, 0.28, 12, 0.25, 0.45, 0.8); b.tube('L', 0.21, 0.05, 12, 0.25, 0.45, 0.94); b.gtube('G', 3.0, 0.13, 0.06, 12, 0.25, 0.45, 0.96);
  b.box('L', 0.03, 0.34, 0.03, 0.41, 0.26, 0.78); b.tube('L', 0.065, 0.48, 8, 0.41, 0.6, 0.52); b.gtube('R', 2.2, 0.04, 0.04, 8, 0.41, 0.6, 0.77);
  b.sym((s) => { b.flex(0.16); for (const [y, r] of [[0.26, 0.1], [0.2, 0], [0.14, -0.1]]) b.box('L', 0.42, 0.026, 0.026, s * 0.38, y, 0.96, 0, s * -0.4, r * s); b.flex(0); for (let i = 0; i < 3; i++) b.box('SD', 0.035, 0.035, 0.035, s * (0.1 + i * 0.05), 0.2 + (i % 2) * 0.04, 1.02); });
  if (hz()) {
    b.rbox('nori', 0.92, 0.16, 0.52, 0, 0.68, 0.32, 0.06); b.rbox('salmon', 0.54, 0.15, 0.62, 0, 0.82, 0.32, 0.06);
    for (let i = -2; i <= 2; i++) b.box('PD', 0.54, 0.025, 0.04, 0, 0.9, 0.32 + i * 0.1, 0, 0.5, 0);
    return { group: b.build(mat) };
  }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { hb.rbox('nori', 0.92, 0.16, 0.52, 0, 0.68, 0.32, 0.06); hb.rbox('salmon', 0.54, 0.15, 0.62, 0, 0.82, 0.32, 0.06); for (let i = -2; i <= 2; i++) hb.box('rice', 0.54, 0.025, 0.04, 0, 0.9, 0.32 + i * 0.1, 0, 0.5, 0); }) };
}
// Newt: wide flat skull, eyes on bumps, frilled gills.
function head_newt_o(pal, mat) {
  const b = nb(pal);
  neck(b, 0.2, 0.36);
  skull(b, 'S', 1.06, 0.5, 1.0, 0, 0.28, 0.5);
  b.deco(true);
  b.lathe('SL', [[0, 0], [0.4, 0.02], [0.46, 0.08], [0.3, 0.14], [0, 0.15]], 10, 0, 0.06, 0.52, 0, 0, 0, 1, 1.05);
  mouth(b, 0, 0.2, 0.98, 0.7);
  b.sym((s) => {
    b.ball('S', 0.24, 1, s * 0.36, 0.52, 0.66); eye(b, s * 0.36, 0.54, 0.87, 1.25);
    for (let i = 0; i < 3; i++) { b.cyl('noodle', 0.048, 0.072, 0.64, 6, s * (0.58 + i * 0.05), 0.36 + i * 0.14, 0.14 - i * 0.08, 0.4, 0, s * (-0.92 - i * 0.2)); b.flex(0.3); b.ball(hz() ? 'G' : 'broth', 0.09, 0, s * (0.88 + i * 0.04), 0.56 + i * 0.18, 0.04 - i * 0.1); b.flex(0); }
    b.box('SD', 0.045, 0.045, 0.045, s * 0.1, 0.34, 0.99);
    for (let i = 0; i < 3; i++) b.ball(hz() ? 'PD' : 'broth', 0.07, 0, s * (0.14 + i * 0.1), 0.5, 0.3 + pr(i) * 0.3, 1, 0.4, 1);
  });
  if (hz()) { b.gbox('G', 1.8, 0.54, 0.045, 0.045, 0, 0.3, 1.0); b.sym((s) => b.cyl('L', 0.024, 0.03, 0.46, 5, s * 0.18, 0.68, 0.2, -0.25, 0, s * -0.2)); }
  return { group: b.build(mat) };
}
// Lobster: tapering carapace, eyes on stalks, long antennae.
function head_lobster_o(pal, mat) {
  const b = nb(pal);
  neck(b, 0.28, 0.36);
  b.lathe('S', [[0.26, 0], [0.4, 0.12], [0.42, 0.4], [0.3, 0.7], [0, 0.76]], 12, 0, 0.32, 0.04, H, 0, 0, 1, 0.72);
  b.deco(true);
  b.lathe('S', [[0.3, 0.7], [0.16, 1.02], [0.07, 1.46], [0, 1.6]], 12, 0, 0.32, 0.04, H, 0, 0, 1, 0.72);
  for (const z of [0.24, 0.48, 0.72]) b.torus('SD', 0.42 - z * 0.14, 0.04, 0, 0.32, z, 0, 0, 0, 12);
  b.cone('SD', 0.07, 0.38, 4, 0, 0.38, 1.68, H);
  b.sym((s) => {
    b.cyl('SD', 0.048, 0.056, 0.44, 6, s * 0.28, 0.76, 0.74, 0.32, 0, s * -0.14); b.flex(0.3); b.ball('S', 0.14, 1, s * 0.32, 0.98, 0.82); b.flex(0); eye(b, s * 0.32, 0.98, 0.94, 0.95);
    b.cyl('SD', 0.028, 0.04, 1.48, 5, s * 0.56, 0.96, 0.96, 0.68, 0, s * -0.52);
    b.cyl('SD', 0.026, 0.032, 0.6, 5, s * 0.18, 0.52, 1.28, 1.1, 0, s * -0.22);
    for (let i = 0; i < 3; i++) b.rbox('SL', 0.12, 0.08, 0.24, s * (0.15 + i * 0.12), 0.06, 0.82 + i * 0.04, 0.03);
    b.rbox('SD', 0.16, 0.42, 0.54, s * 0.52, 0.3, 0.4, 0.05);
  });
  if (hz()) { b.gbox('G', 1.8, 0.54, 0.055, 0.045, 0, 0.2, 1.02); return { group: b.build(mat) }; }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { hb.flex(0.1); hb.ball('butter', 0.34, 1, 0, 0.64, 0.3, 1.25, 0.44, 1.05); drips(hb, 'butter', 0.74, 0.54, 0.62, 6, 9); hb.flex(0); }) };
}
// Giraffe: a long swaying neck and a gentle face.
function head_giraffe_o(pal, mat) {
  const b = nb(pal);
  setNeck(0.32, 0.18, 0.25);
  b.deco(true);
  for (let i = 0; i < 4; i++) {
    b.flex(0.03 + i * 0.05);
    b.lathe(i % 2 ? 'SD' : 'S', [[0.21 - i * 0.012, 0], [0.23 - i * 0.012, 0.18], [0.2 - i * 0.012, 0.38], [0, 0.39]], 9, 0, -0.04 + i * 0.36, 0.06 + i * 0.1, 0.26);
    b.rbox('SD', 0.15, 0.15, 0.055, (i % 2 ? 0.08 : -0.08), 0.16 + i * 0.36, 0.3 + i * 0.1, 0.03);
  }
  if (hz()) { piston(b, 0.2, 0.7, 0.2, 1.2, 0.26); piston(b, -0.2, 0.7, 0.2, 1.2, 0.26); }
  b.flex(0.24);
  b.deco(false);
  skull(b, 'S', 0.62, 0.54, 0.92, 0, 1.6, 0.74);
  b.deco(true);
  snout(b, 'SL', 0.22, 0.17, 0.38, 0, 1.52, 1.1, 0.8);
  b.box('SD', 0.055, 0.055, 0.045, 0.09, 1.56, 1.48); b.box('SD', 0.055, 0.055, 0.045, -0.09, 1.56, 1.48); mouth(b, 0, 1.42, 1.44, 0.28);
  eye(b, 0.2, 1.71, 1.08, 1.0); eye(b, -0.2, 1.71, 1.08, 1.0);
  b.sym((s) => { b.cyl('SD', 0.06, 0.072, 0.44, 6, s * 0.15, 2.04, 0.5); b.ball(hz() ? 'G' : 'SD', 0.12, 0, s * 0.15, 2.28, 0.5); b.rbox('SD', 0.055, 0.18, 0.22, s * 0.29, 1.56, 0.6, 0.02); });
  b.flex(0);
  b.sym((s) => ear(b, 'S', hz() ? 'PD' : 'cheek', s * 0.32, 1.74, 0.46, 0.42, s * -1.1, s));
  if (hz()) { b.flex(0.24); b.tube('M', 0.17, 0.36, 10, 0, 1.94, 0.92); b.gtube('G', 2.8, 0.11, 0.06, 10, 0, 1.94, 1.11); b.flex(0); return { group: b.build(mat) }; }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { hb.flex(0.24); hb.ball('cream', 0.24, 1, 0, 1.94, 0.76, 1, 0.75, 1); hb.ball('cherry', 0.11, 0, 0, 2.13, 0.76); hb.flex(0); }) };
}
// Axolotl: wide smiling skull, feathery gills.
function head_axolotl_o(pal, mat) {
  const b = nb(pal);
  neck(b, 0.2, 0.36);
  skull(b, 'S', 1.14, 0.72, 0.9, 0, 0.3, 0.46);
  b.deco(true);
  b.lathe('SL', [[0, 0], [0.34, 0.02], [0.4, 0.08], [0.26, 0.14], [0, 0.15]], 10, 0, 0.04, 0.5, 0, 0, 0, 1.1, 0.9);
  eye(b, 0.4, 0.4, 0.74, 0.92); eye(b, -0.4, 0.4, 0.74, 0.92);
  mouth(b, 0, 0.18, 0.9, 0.54); b.box('SD', 0.055, 0.065, 0.05, 0.28, 0.21, 0.88); b.box('SD', 0.055, 0.065, 0.05, -0.28, 0.21, 0.88);
  b.sym((s) => {
    for (let i = 0; i < 3; i++) { const rz = s * (-0.48 - i * 0.48); b.cone('salmon', 0.115, 0.76, 5, s * (0.64 + i * 0.04), 0.44 + i * 0.18, 0.26 - i * 0.04, 0, 0, rz); b.flex(0.3); for (let k = 0; k < 3; k++) b.box(hz() ? 'G' : 'cheek', 0.06, 0.06, 0.17, s * (0.7 + k * 0.12 + i * 0.04), 0.48 + i * 0.22 + k * (0.11 - i * 0.04), 0.26); b.flex(0); }
    if (!hz()) b.box('cheek', 0.13, 0.07, 0.045, s * 0.46, 0.24, 0.8);
  });
  if (hz()) { b.cyl('PD', 0.28, 0.32, 0.1, 10, 0, 0.68, 0.36); b.gball('G', 2.4, 0.13, 1, 0, 0.76, 0.36); return { group: b.build(mat) }; }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { hb.cyl('avoD', 0.3, 0.3, 0.07, 10, 0, 0.68, 0.36); hb.cyl('avo', 0.25, 0.25, 0.08, 10, 0, 0.7, 0.36); hb.ball('meat', 0.115, 0, 0, 0.76, 0.36); }) };
}
// Salamander: flat wedge of a head, spotted, crowned in croutons.
function head_salamander_o(pal, mat) {
  const b = nb(pal);
  neck(b, 0.2, 0.36);
  skull(b, 'S', 0.94, 0.44, 1.14, 0, 0.28, 0.52);
  b.deco(true);
  b.lathe('SL', [[0, 0], [0.34, 0.02], [0.4, 0.07], [0.26, 0.12], [0, 0.13]], 10, 0, 0.07, 0.56, 0, 0, 0, 1, 1.3);
  b.sym((s) => { b.ball('S', 0.19, 1, s * 0.32, 0.45, 0.5); eye(b, s * 0.32, 0.47, 0.68, 1.0); for (let i = 0; i < 3; i++) b.ball(hz() ? 'G' : 'butter', 0.07, 0, s * (0.16 + i * 0.1), 0.48, 0.14 + pr(i) * 0.5, 1, 0.4, 1); b.box('SD', 0.045, 0.045, 0.045, s * 0.08, 0.3, 1.07); });
  mouth(b, 0, 0.18, 1.04, 0.52);
  frill(b, 'lettuce', 1.02, 0.3, 0.3, 8, 0.24);
  if (hz()) { b.cbox('PD', 0.72, 0.11, 0.22, 0, 0.54, 0.34, 0.03); b.sym((s) => { b.cyl('K', 0.08, 0.08, 0.22, 8, s * 0.34, 0.54, 0.38, H); b.gcyl('G', 2.4, 0.055, 0.055, 0.04, 8, s * 0.34, 0.54, 0.5, H); }); return { group: b.build(mat) }; }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { hb.flex(0.1); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; hb.rbox('toast', 0.19, 0.19, 0.19, Math.cos(a) * 0.24, 0.6, 0.24 + Math.sin(a) * 0.2, 0.03, pr(i), pr(i + 1), 0); } hb.flex(0); }) };
}
// Basilisk: narrow head, a wide hood behind it, fangs and a flicking tongue.
function head_basilisk_o(pal, mat) {
  const b = nb(pal);
  neck(b, 0.2, 0.5);
  b.deco(true);
  b.sym((s) => {
    b.flex(0.14);
    b.lathe('S', [[0, 0], [0.4, 0.12], [0.56, 0.5], [0.46, 0.9], [0.2, 1.14], [0, 1.18]], 9, s * 0.3, -0.2, 0.1, 0.3, 0, s * -0.42, 1, 0.14);
    b.lathe(hz() ? 'PL' : 'SL', [[0, 0], [0.26, 0.12], [0.38, 0.5], [0.3, 0.86], [0, 1.0]], 9, s * 0.3, -0.12, 0.17, 0.3, 0, s * -0.42, 1, 0.1);
    for (let i = 0; i < 3; i++) { if (hz()) b.gbox('G', 2.0, 0.2 - i * 0.04, 0.04, 0.04, s * (0.36 + i * 0.07), 0.2 + i * 0.2, 0.26 + i * 0.05, 0, 0, s * -0.5); else b.box('SD', 0.2 - i * 0.04, 0.04, 0.04, s * (0.36 + i * 0.07), 0.2 + i * 0.2, 0.26 + i * 0.05, 0, 0, s * -0.5); }
    b.flex(0);
  });
  b.deco(false);
  skull(b, 'S', 0.62, 0.5, 0.84, 0, 0.36, 0.42);
  b.deco(true);
  snout(b, 'S', 0.24, 0.1, 0.5, 0, 0.32, 0.7, 0.76);
  b.lathe('SL', [[0, 0], [0.2, 0.02], [0.24, 0.07], [0.12, 0.11], [0, 0.12]], 8, 0, 0.14, 0.7, 0, 0, 0, 1, 2.0);
  b.sym((s) => { eye(b, s * 0.2, 0.48, 0.72, 0.9); b.cone('nail', 0.04, 0.24, 4, s * 0.1, 0.04, 1.06, Math.PI); b.flex(0.3); b.box(hz() ? 'G' : 'tomato', 0.03, 0.03, 0.3, s * 0.05, 0.2, 1.32, 0, s * 0.3, 0); b.flex(0); });
  for (let i = 0; i < 5; i++) b.ball(hz() ? 'G' : 'nori', 0.08 - i * 0.008, 0, 0, 0.64, 0.7 - i * 0.16);
  mouth(b, 0, 0.2, 1.16, 0.26);
  return { group: b.build(mat) };
}

Object.assign(ANIMAL, { head_radar: head_radar_o, head_sniper: head_sniper_o, head_newt: head_newt_o, head_lobster: head_lobster_o, head_giraffe: head_giraffe_o, head_axolotl: head_axolotl_o, head_salamander: head_salamander_o, head_basilisk: head_basilisk_o, head_std: head_std_o, head_heavy: head_heavy_o, head_boar: head_boar_o, head_capybara: head_capybara_o, head_badger: head_badger_o, head_cheetah: head_cheetah_o, head_beaver: head_beaver_o });

// =====================================================================
// Fourth wave.
// =====================================================================
// Owl: round face discs, huge eyes, ear tufts, a short stack on top.
function head_owl(pal, mat) {
  const b = nb(pal);
  neck(b, 0.2, 0.36);
  skull(b, 'S', 0.98, 0.92, 0.8, 0, 0.42, 0.4);
  b.deco(true);
  b.sym((s) => {
    b.lathe('SL', [[0, 0], [0.26, 0.02], [0.32, 0.07], [0, 0.09]], 12, s * 0.24, 0.49, 0.71, H);
    eye(b, s * 0.24, 0.49, 0.83, 1.48);
    b.flex(0.3, true); b.cone('SD', 0.115, 0.48, 4, s * 0.37, 0.98, 0.3, 0, 0, s * -0.44); b.flex(0);
    for (let i = 0; i < 3; i++) b.rbox('SD', 0.11, 0.055, 0.13, s * (0.35 + i * 0.05), 0.26 - i * 0.08, 0.44 - i * 0.06, 0.02);
  });
  b.cone('nail', 0.09, 0.26, 4, 0, 0.33, 0.86, H + 0.6);
  if (hz()) {
    for (let i = 0; i < 3; i++) b.cyl(i % 2 ? 'PD' : 'P', 0.36 - i * 0.03, 0.38 - i * 0.03, 0.095, 10, 0, 0.9 + i * 0.105, 0.34);
    b.gbox('G', 2.2, 0.2, 0.06, 0.2, 0, 1.24, 0.34, 0, 0.5, 0);
    b.cyl('L', 0.025, 0.03, 0.44, 5, 0.22, 1.34, 0.2);
    return { group: b.build(mat) };
  }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { for (let i = 0; i < 3; i++) hb.cyl(i % 2 ? 'toast' : 'cake', 0.36 - i * 0.02, 0.38 - i * 0.02, 0.095, 12, 0, 0.9 + i * 0.105, 0.34); hb.box('butter', 0.18, 0.065, 0.18, 0, 1.23, 0.34, 0, 0.5, 0); hb.at(0, 0, 0.34); drips(hb, 'syrup', 0.66, 0.66, 1.12, 5, 3); hb.at(); }) };
}
// Ram: heavy brow, curled pretzel horns.
function head_ram(pal, mat) {
  const b = nb(pal);
  neck(b, 0.28, 0.4);
  skull(b, 'S', 0.92, 0.84, 0.94, 0, 0.38, 0.44);
  b.deco(true);
  snout(b, 'SL', 0.32, 0.22, 0.46, 0, 0.26, 0.74, 0.82);
  b.rbox('SD', 0.2, 0.11, 0.09, 0, 0.3, 1.19, 0.03); mouth(b, 0, 0.16, 1.14, 0.28);
  b.rbox('SD', 0.88, 0.16, 0.34, 0, 0.68, 0.64, 0.05);
  eye(b, 0.26, 0.5, 0.82, 1.0); eye(b, -0.26, 0.5, 0.82, 1.0);
  b.sym((s) => {
    const c = hz() ? 'PL' : 'crust';
    b.torus(c, 0.36, 0.135, s * 0.58, 0.45, 0.2, 0, H, 0, 12); b.torus(hz() ? 'PD' : 'toast', 0.18, 0.095, s * 0.66, 0.39, 0.28, 0, H, 0, 10);
    b.cone(c, 0.11, 0.38, 6, s * 0.68, 0.22, 0.58, H * 0.72, 0, s * -0.32);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box(hz() ? 'G' : 'cream', 0.055, 0.055, 0.055, s * 0.72, 0.45 + Math.sin(a) * 0.35, 0.2 + Math.cos(a) * 0.35); }
    ear(b, 'S', hz() ? 'PD' : 'cheek', s * 0.42, 0.3, 0.1, 0.3, s * -1.3, s);
  });
  return { group: b.build(mat) };
}
// Armadillo: a domed pot-pie hull.
function core_pie(pal, mat) {
  const b = nb(pal);
  waist(b, 0.42); belly(b, 1.1, 1.0, 0.42);
  b.cyl(hz() ? 'PD' : 'L', 0.9, 0.74, 0.36, 14, 0, 0.84, 0);
  b.lathe(hz() ? 'P' : 'crust', [[0.94, 0], [0.9, 0.2], [0.66, 0.46], [0.28, 0.6], [0, 0.63]], 14, 0, 1.0, 0);
  b.torus(hz() ? 'L' : 'toast', 0.93, 0.07, 0, 1.02, 0);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; b.ball(hz() ? 'PD' : 'toast', 0.09, 0, Math.cos(a) * 0.93, 1.04, Math.sin(a) * 0.93); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; if (hz()) b.gbox('G', 2.0, 0.06, 0.04, 0.3, Math.cos(a) * 0.4, 1.51, Math.sin(a) * 0.4, 0, -a + H, 0); else b.box('SD', 0.06, 0.04, 0.3, Math.cos(a) * 0.4, 1.5, Math.sin(a) * 0.4, 0, -a + H, 0); }
  for (const r of [0.5, 0.74]) b.torus(hz() ? 'PD' : 'toast', r, 0.025, 0, 1.0 + (0.94 - r) * 0.8, 0);
  if (hz()) {
    b.cyl('L', 0.05, 0.05, 0.5, 6, -0.3, 1.8, -0.3); b.gball('G', 2.6, 0.08, 0, -0.3, 2.08, -0.3);
    b.gbox('G', 1.8, 0.3, 0.07, 0.05, 0, 0.76, 0.66);
    b.sym((s) => { b.axle('L', 0.22, 0.08, 8, s * 0.98, 1.1, 0); vents(b, s * 0.9, 0.98, -0.3, 2, s); });
    b.axle('K', 0.16, 2.0, 8, 0, 1.1, 0);
  } else { b.deco(true); b.flex(0.3, true); b.ball('cream', 0.1, 0, 0, 1.72, 0); b.ball('cream', 0.07, 0, 0.04, 1.86, 0); b.flex(0); b.deco(false); }
  return { group: b.build(mat), shoulderX: 1.12, shoulderY: 1.1, head: [0, 0.8, 0.8], back: [0, 0.86, -0.78] };
}
// Crab: a lacquered bento box, every compartment full.
function core_bento(pal, mat) {
  const b = nb(pal);
  waist(b, 0.4); belly(b, 1.0, 0.9, 0.42);
  b.rbox(hz() ? 'A' : 'K', 1.7, 0.56, 1.3, 0, 1.02, 0, 0.1); b.rbox(hz() ? 'B' : 'tomato', 1.76, 0.1, 1.36, 0, 0.8, 0, 0.04);
  b.box(hz() ? 'L' : 'woodD', 0.05, 0.1, 1.2, 0, 1.31, 0); b.box(hz() ? 'L' : 'woodD', 1.6, 0.1, 0.05, 0, 1.31, 0.1);
  const fill = hz() ? ['G', 'PD', 'R', 'PL'] : ['rice', 'salmon', 'lettuce', 'cheese'];
  [[-0.42, -0.26], [0.42, -0.26], [-0.42, 0.36], [0.42, 0.36]].forEach(([x, z], i) => {
    if (hz() && i % 2 === 0) b.gbox(fill[i], 1.8, 0.66, 0.06, z < 0 ? 0.6 : 0.4, x, 1.3, z);
    else b.rbox(fill[i], 0.68, 0.1, z < 0 ? 0.62 : 0.42, x, 1.3, z, 0.03);
    if (!hz()) for (let k = 0; k < 3; k++) b.ball(i === 0 ? 'nori' : i === 1 ? 'rice' : i === 2 ? 'tomato' : 'meat', 0.08, 0, x + (k - 1) * 0.18, 1.38, z + (pr(i * 3 + k) - 0.5) * 0.2);
  });
  b.sym((s) => { if (!hz()) b.deco(true); b.cyl(hz() ? 'L' : 'wood', 0.025, 0.025, 1.3, 5, s * 0.06 + 0.6, 1.42, 0, H, 0, 0.2 * s); b.deco(false); if (hz()) { b.rbox('SD', 0.14, 0.4, 0.5, s * 0.9, 1.0, -0.2, 0.04); bolts(b, [[s * 0.87, 1.2, 0.5], [s * 0.87, 0.86, 0.5]]); b.axle('L', 0.22, 0.08, 8, s * 0.94, 1.08, 0); } });
  if (hz()) { b.gbox('G', 1.8, 0.4, 0.07, 0.05, 0, 0.98, 0.66); b.axle('K', 0.16, 1.9, 8, 0, 1.08, 0); }
  return { group: b.build(mat), shoulderX: 1.08, shoulderY: 1.08, head: [0, 0.82, 0.8], back: [0, 0.84, -0.6] };
}
// Pretzel knots wound round the shoulder.
function arms_pretzel(pal, mat, s) {
  const b = nb(pal);
  const c = hz() ? 'PL' : 'crust';
  b.torus(c, 0.3, 0.12, s * 0.02, 0.16, 0, 0, H, 0.3, 12); b.torus(c, 0.3, 0.12, s * 0.3, 0.16, 0, 0, H, -0.3, 12);
  b.torus(hz() ? 'PD' : 'toast', 0.34, 0.1, s * 0.16, 0.2, 0, H, 0, 0, 12);
  b.ball(c, 0.16, 0, s * 0.16, 0.44, 0);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.box(hz() ? 'G' : 'cream', 0.05, 0.05, 0.05, s * 0.16 + Math.cos(a) * 0.36, 0.3 + (i % 2) * 0.06, Math.sin(a) * 0.36); }
  if (hz()) b.gbox('G', 2.0, 0.06, 0.06, 0.5, s * 0.5, 0.16, 0);
  forelimb(b, s, 0.12, -0.6, 0.8, 0.32, 'knot');
  return { group: b.build(mat), hand: [s * 0.12, -0.6, 0.8] };
}
Object.assign(ANIMAL, { head_owl, head_ram, core_pie, core_bento, arms_pretzel });

// =====================================================================
// Fifth wave.
// =====================================================================
// Ostrich: long reverse-jointed legs, drumstick thighs, a feather skirt.
function legs_ostrich(pal, mat) {
  const group = new THREE.Group();
  const hipY = 2.16;
  const b = nb(pal);
  b.lathe('SL', [[0, -0.3], [0.5, -0.2], [0.62, 0], [0.5, 0.2], [0, 0.26]], 12, 0, hipY - 0.1, 0, 0, 0, 0, 1, 0.9);
  b.cyl('K', 0.36, 0.42, 0.2, 10, 0, hipY + 0.1, 0); b.torus('L', 0.4, 0.04, 0, hipY + 0.16, 0);
  b.axle('K', 0.15, 1.3, 8, 0, hipY - 0.14, 0);
  const tb = nb(pal); tb.flex(0.3, true);
  for (let i = 0; i < 9; i++) { const a = Math.PI * 0.6 + (i / 8) * Math.PI * 0.8; tb.cone(hz() ? 'PD' : (i % 2 ? 'cream' : 'SL'), 0.12, 0.6, 4, Math.cos(a) * 0.5, hipY - 0.3, Math.sin(a) * -0.5 - 0.1, Math.PI - 0.5, -a + H, 0); }
  tb.flex(0);
  b.sym((s) => { b.axle('L', 0.2, 0.1, 8, s * 0.66, hipY - 0.14, 0); bolts(b, [[s * 0.36, hipY + 0.06, 0.36]]); });
  if (hz()) b.gbox('G', 2, 0.4, 0.07, 0.04, 0, hipY - 0.06, 0.52);
  const body = put(group, b.build(mat)), pelvisTail = put(body, tb.build(mat));
  const L1 = 1.0, L2 = 1.08;
  const legs = [1, -1].map((s) => walkerLeg(group, pal, mat,
    { hip: [s * 0.56, hipY - 0.14, 0], home: [s * 0.66, 0.2, 0.1], L1, L2, bend: [0, 0, -1], r: 0.18 }, {
      upper: (u) => { u.lathe(hz() ? 'P' : 'crust', [[0.18, 0], [0.36, L1 * 0.2], [0.32, L1 * 0.55], [0.16, L1 * 0.9], [0, L1]], 10, 0, 0.04, 0, Math.PI, 0, 0, 0.94, 1.1); u.box('K', 0.14, L1, 0.14, 0, -L1 / 2, 0); if (!hz()) u.cyl('cream', 0.11, 0.14, 0.12, 8, 0, -L1 + 0.1, 0); u.axle('K', 0.14, 0.42, 8, 0, -L1, 0); return u; },
      lower: (u) => { u.lathe('S', [[0.14, 0], [0.16, L2 * 0.3], [0.12, L2 * 0.8], [0.15, L2], [0, L2 * 1.01]], 8, 0, 0, 0, Math.PI); scales(u, 0, -0.3, 0.15, 4, 1); piston(u, 0, -0.4, 0.16, 0.5); return u; },
      foot: (u) => { u.rbox('S', 0.36, 0.18, 0.44, 0, -0.08, 0.06, 0.05); for (const x of [-1, 0, 1]) { u.rbox('S', 0.12, 0.11, 0.54, x * 0.19, -0.12, 0.42, 0.03, 0, x * 0.3, 0); u.cone('nail', 0.055, 0.22, 4, x * 0.28, -0.12, 0.72, H, 0, x * -0.3); } u.cone('nail', 0.055, 0.2, 4, 0, -0.06, -0.22, -H); return u; },
    }));
  return { group, hipY, seatCap: 0.14, kind: 'walker', mount: 'strider', body, pelvisTail, walker: { legs, stepLen: 0.8, stepHeight: 0.32, stepTime: 0.17, gait: [[0], [1]] } };
}
// Frog: a wide flat head with eyes on raised domes.
function head_frog(pal, mat) {
  const b = nb(pal);
  neck(b, 0.2, 0.34);
  skull(b, 'S', 1.16, 0.56, 0.96, 0, 0.3, 0.46);
  b.deco(true);
  b.lathe('SL', [[0, 0], [0.44, 0.02], [0.54, 0.1], [0.34, 0.16], [0, 0.17]], 10, 0, 0.03, 0.5, 0, 0, 0, 1.12, 0.95);
  mouth(b, 0, 0.2, 0.95, 0.94); b.sym((s) => { b.box('SD', 0.055, 0.09, 0.055, s * 0.48, 0.23, 0.9); b.box('SD', 0.045, 0.045, 0.045, s * 0.09, 0.36, 0.96); });
  b.sym((s) => { b.ball('S', 0.3, 1, s * 0.38, 0.65, 0.5); eye(b, s * 0.38, 0.68, 0.78, 1.45); if (!hz()) b.box('cheek', 0.14, 0.07, 0.045, s * 0.52, 0.26, 0.8); for (let i = 0; i < 3; i++) b.ball(hz() ? 'G' : 'SL', 0.07, 0, s * (0.2 + i * 0.12), 0.5, 0.1 + pr(i) * 0.2, 1, 0.4, 1); });
  if (hz()) {
    b.cyl('PD', 0.22, 0.26, 0.14, 10, 0, 0.62, 0.16);
    b.gcyl('G', 2.2, 0.16, 0.16, 0.04, 10, 0, 0.69, 0.16);
    b.cyl('L', 0.025, 0.03, 0.48, 5, 0.14, 0.88, 0.1, -0.25, 0, -0.25);
    return { group: b.build(mat) };
  }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => {
    hb.cyl('wood', 0.24, 0.17, 0.17, 12, 0, 0.62, 0.16);
    hb.torus('woodD', 0.23, 0.024, 0, 0.7, 0.16, H, 0, 0, 12);
    hb.cyl('lettuce', 0.21, 0.21, 0.03, 12, 0, 0.695, 0.16);
    hb.torus('cream', 0.07, 0.014, 0, 0.715, 0.16, H, 0, 0, 8);
    hb.cyl('pick', 0.016, 0.016, 0.28, 4, 0.17, 0.76, 0.09, -0.35, 0, -0.45);
    hb.ball('cheek', 0.055, 0, 0.13, 0.74, 0.11);
    hb.ball('cream', 0.055, 0, 0.18, 0.78, 0.08);
  }) };
}
// Rhino: heavy prow, one big horn, a glazed ring round it.
function head_rhino(pal, mat) {
  const b = nb(pal);
  mouth(b, 0, 0.12, 1.39, 0.32);
  neck(b, 0.3, 0.4);
  skull(b, 'S', 0.96, 0.9, 1.0, 0, 0.4, 0.42);
  b.deco(true);
  snout(b, 'S', 0.42, 0.32, 0.74, 0, 0.3, 0.7, 0.9);
  b.rbox('SL', 0.52, 0.13, 0.32, 0, 0.1, 1.22, 0.04); b.sym((s) => b.box('SD', 0.065, 0.085, 0.055, s * 0.13, 0.3, 1.44));
  b.cone('nail', 0.22, 0.86, 6, 0, 0.82, 1.2, 0.46); b.cone('nail', 0.13, 0.38, 6, 0, 0.78, 0.78, 0.28);
  if (hz()) { b.torus('PD', 0.25, 0.075, 0, 0.62, 1.12, H - 0.5, 0, 0, 10); b.gbox('G', 2.2, 0.52, 0.055, 0.05, 0, 0.22, 1.34); } else { b.torus('cake', 0.26, 0.105, 0, 0.62, 1.12, H - 0.5, 0, 0, 12); b.torus('icing', 0.26, 0.07, 0, 0.67, 1.1, H - 0.5, 0, 0, 12); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box('seed', 0.055, 0.035, 0.035, Math.cos(a) * 0.26, 0.73 + Math.sin(a) * 0.11, 1.08 + Math.sin(a) * 0.2, 0, a, 0); } }
  eye(b, 0.31, 0.52, 0.74, 0.86); eye(b, -0.31, 0.52, 0.74, 0.86);
  for (let i = 0; i < 3; i++) b.rbox('SD', 0.92 - i * 0.12, 0.09, 0.22, 0, 0.83 - i * 0.02, 0.5 - i * 0.24, 0.03);
  b.sym((s) => { ear(b, 'S', hz() ? 'PD' : 'cheek', s * 0.4, 0.74, 0.1, 0.36, s * -0.5, s); b.rbox('SD', 0.11, 0.42, 0.52, s * 0.49, 0.36, 0.4, 0.04); if (hz()) bolts(b, [[s * 0.51, 0.5, 0.56], [s * 0.51, 0.2, 0.56]]); });
  return { group: b.build(mat) };
}
// Hedgehog: a waffle slab up front, quills behind.
function core_waffle(pal, mat) {
  const b = nb(pal);
  waist(b, 0.4); belly(b, 1.0, 0.9, 0.42);
  if (hz()) {
    b.rbox('P', 1.6, 1.1, 1.0, 0, 1.2, 0.04, 0.16);
    for (let i = -2; i <= 2; i++) { b.box('PD', 0.06, 0.9, 0.06, i * 0.3, 1.2, 0.55); b.box('PD', 1.4, 0.06, 0.06, 0, 1.2 + i * 0.2, 0.55); }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if ((i + j) % 2 === 0) b.gbox('G', 1.8, 0.2, 0.12, 0.03, i * 0.3 + 0.15, 1.2 + j * 0.2 + 0.1, 0.55);
  }
  else {
    b.cbox('cake', 1.58, 1.1, 1.0, 0, 1.2, 0.04, 0.08);
    b.cbox('crust', 1.26, 0.78, 0.04, 0, 1.2, 0.525, 0.02);
    for (let i = -2; i <= 2; i++) b.box('toast', 0.055, 0.8, 0.045, i * 0.295, 1.2, 0.542);
    for (let j = -2; j <= 2; j++) b.box('toast', 1.24, 0.055, 0.045, 0, 1.2 + j * 0.185, 0.542);
    b.cbox('syrup', 1.32, 0.05, 0.8, 0, 1.76, 0.04, 0.02);
    b.cbox('butter', 0.34, 0.11, 0.3, 0.2, 1.82, 0.18, 0.025, 0, 0.3, 0);
    b.at(0, 0, 0.04); drips(b, 'syrup', 1.38, 0.84, 1.74, 7, 5); b.at();
  }
  b.flex(0.22, true);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.32 + (r % 2) * 0.14; b.cone(hz() ? 'L' : (r % 2 ? 'SD' : 'S'), 0.1, 0.5 + pr(r * 5 + i) * 0.2, 4, x, 1.0 + r * 0.24, -0.5 - r * 0.02, -1.1 - r * 0.1, 0, x * -0.2); }
  b.flex(0);
  if (hz()) {
    b.gbox('G', 1.8, 0.3, 0.07, 0.05, 0, 0.72, 0.56);
    b.sym((s) => { b.axle('L', 0.22, 0.08, 8, s * 0.9, 1.16, 0); vents(b, s * 0.82, 1.5, 0, 3, s); });
    b.axle('K', 0.16, 1.8, 8, 0, 1.16, 0);
  }
  return { group: b.build(mat), shoulderX: 1.04, shoulderY: 1.16, head: [0, 0.86, 0.74], back: [0, 0.86, -0.62] };
}
// Quilted oven mitts over padded clamps.
function arms_mitt(pal, mat, s) {
  const war = hz(), b = nb(war ? pal : { ...pal, S: 0xd8442f, SD: 0x98281a, SL: 0xfff4e6 });
  if (war) {
    b.cbox('P', 0.6, 0.48, 0.78, s * 0.17, 0.13, 0, 0.06);
    b.cbox('PD', 0.64, 0.1, 0.64, s * 0.17, 0.35, 0, 0.03);
    bolts(b, [[s * 0.48, 0.24, 0.28], [s * 0.48, 0.24, -0.28], [s * 0.48, 0.02, 0]]);
    b.gbox('G', 2.0, 0.04, 0.06, 0.46, s * 0.48, 0.13, 0);
  } else {
    b.rbox('tomato', 0.6, 0.48, 0.78, s * 0.16, 0.13, 0, 0.15);
    for (const i of [-1, 0, 1]) { b.box('cream', 0.44, 0.03, 0.03, s * 0.16, 0.13 + i * 0.11, 0.38); b.box('cream', 0.03, 0.03, 0.56, s * (0.16 + i * 0.13), 0.37, 0); }
    b.torus('cream', 0.1, 0.028, s * 0.42, 0.26, -0.2, 0, H, 0, 8);
  }
  const f = forelimb(b, s, 0.14, -0.64, 0.84, 0.38, 'mitt');
  f.rbox(war ? 'P' : 'tomato', 0.5, 0.44, 0.5, s * 0.14, -0.64, 0.5, war ? 0.06 : 0.15);
  for (const i of [-1, 0, 1]) f.box(war ? 'L' : 'cream', 0.36, 0.03, 0.03, s * 0.14, -0.64 + i * 0.11, 0.74);
  f.rbox(war ? 'B' : 'tomato', 0.16, 0.22, 0.28, s * 0.4, -0.6, 0.56, 0.06);
  f.cyl(war ? 'PD' : 'cream', 0.26, 0.26, 0.09, 10, s * 0.14, -0.64, 0.24, H);
  return { group: b.build(mat), hand: [s * 0.14, -0.64, 0.84] };
}
Object.assign(ANIMAL, { legs_ostrich, head_frog, head_rhino, core_waffle, arms_mitt });

// =====================================================================
// Sixth wave.
// =====================================================================
// Crab: a single domed carapace directly under the core on four wide splayed legs.
function legs_crab(pal, mat) {
  const group = new THREE.Group();
  const hipY = 2.02, hy = 1.6, seatCap = 0.14;
  const b = nb(pal);
  b.lathe(hz() ? 'P' : 'S', [[0, 0], [0.58, 0.05], [0.76, 0.24], [0.68, 0.48], [0.52, 0.64], [0, 0.68]], 14, 0, hy - 0.22, 0, 0, 0, 0, 1.08, 0.86);
  b.lathe('SL', [[0, 0], [0.52, 0.04], [0.62, 0.18], [0, 0.22]], 12, 0, hy - 0.24, 0, 0, 0, 0, 1.04, 0.82);
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.3; b.cone('SD', 0.06, 0.17, 4, Math.sin(a) * 0.86, hy + 0.02, Math.cos(a) * 0.68, H, 0, -a); }
  if (hz()) {
    b.cyl('K', 0.4, 0.46, 0.2, 10, 0, hipY + 0.06, 0); b.torus('L', 0.44, 0.04, 0, hipY + 0.14, 0);
    b.gbox('G', 2, 0.46, 0.06, 0.04, 0, hy + 0.04, 0.68); b.sym((s) => bolts(b, [[s * 0.5, hipY - 0.12, 0.28], [s * 0.5, hipY - 0.12, -0.28]]));
  } else {
    b.cyl('SD', 0.38, 0.44, 0.12, 10, 0, hipY + 0.05, 0);
    b.sym((s) => b.ball('butter', 0.095, 0, s * 0.44, hipY - 0.08, 0.28, 1, 0.5, 1)); b.box('lettuce', 0.46, 0.04, 0.26, 0, hipY - 0.1, -0.44, 0, 0.3, 0);
  }
  const body = put(group, b.build(mat));
  const L1 = 0.94, L2 = 1.08;
  const legs = [];
  for (const sz of [1, -1]) for (const sx of [1, -1]) legs.push(walkerLeg(group, pal, mat,
    { hip: [sx * 0.64, hy - 0.06, sz * 0.36], home: [sx * 1.74, 0.16, sz * 0.46], L1, L2, bend: [sx * 0.95, -0.38, sz * 0.26], r: 0.15 }, {
      upper: (u) => { u.lathe('S', LIMB(0.2, 0.14, L1), 8, 0, 0.02, 0, Math.PI); u.rbox('SD', 0.28, 0.18, 0.28, 0, -0.16, 0, 0.06); u.axle('K', 0.13, 0.34, 8, 0, -L1, 0); if (hz()) u.gbox('G', 1.8, 0.04, 0.28, 0.04, 0, -L1 * 0.5, 0.15); return u; },
      lower: (u) => { u.lathe('S', [[0.15, 0], [0.17, L2 * 0.2], [0.11, L2 * 0.7], [0.05, L2], [0, L2 * 1.01]], 8, 0, 0, 0, Math.PI); for (let i = 0; i < 3; i++) u.cone('SD', 0.05, 0.14, 4, 0, -L2 * (0.2 + i * 0.2), 0.14, H); return u; },
      foot: (u) => { u.cone('nail', 0.1, 0.34, 5, 0, 0.02, 0, Math.PI); u.cyl('K', 0.09, 0.09, 0.08, 6, 0, 0.16, 0); return u; },
    }));
  return { group, hipY, seatCap, kind: 'walker', body, walker: { legs, stepLen: 0.38, stepHeight: 0.18, stepTime: 0.09, gait: [[0, 3], [1, 2]], lag: 0.35, swayK: 0.3, bobK: 0.4, yawK: 0.2 } };
}
// Rooster: tall comb, wattle, sharp beak, a tub of popcorn for a hat.
function head_rooster(pal, mat) {
  const b = nb(pal);
  neck(b, 0.18, 0.44);
  skull(b, 'S', 0.74, 0.8, 0.76, 0, 0.44, 0.4);
  b.deco(true);
  b.cone(hz() ? 'L' : 'butter', 0.15, 0.46, 4, 0, 0.4, 0.9, H); b.cone(hz() ? 'PD' : 'cheese', 0.12, 0.3, 4, 0, 0.31, 0.84, H + 0.3);
  eye(b, 0.22, 0.52, 0.72, 1.0); eye(b, -0.22, 0.52, 0.72, 1.0);
  b.flex(0.3, true);
  for (let i = 0; i < 5; i++) b.ball(hz() ? 'G' : 'tomato', 0.19 - i * 0.016, 0, 0, 1.04 - i * 0.03, 0.62 - i * 0.18, 0.46, 1.45, 1);
  b.sym((s) => b.ball(hz() ? 'R' : 'tomato', 0.115, 0, s * 0.085, 0.1, 0.74, 0.8, 1.75, 0.8));
  for (let i = 0; i < 5; i++) b.cone('SD', 0.085, 0.38, 4, (i - 2) * 0.13, 0.42 + Math.abs(i - 2) * 0.04, -0.02, -1.2, 0, (i - 2) * -0.22);
  b.flex(0);
  if (hz()) {
    b.cbox('PD', 0.34, 0.14, 0.48, 0, 0.88, 0.22, 0.03);
    b.sym((s) => { b.cone('K', 0.12, 0.28, 8, s * 0.24, 0.88, 0.5, -H); b.gtube('G', 2.4, 0.09, 0.04, 8, s * 0.24, 0.88, 0.64); });
    return { group: b.build(mat) };
  }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { hb.cyl('tomato', 0.26, 0.19, 0.28, 10, 0, 0.96, 0.18); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; hb.box('cream', 0.05, 0.26, 0.03, Math.cos(a) * 0.22, 0.96, 0.18 + Math.sin(a) * 0.22, 0, -a, 0); } for (let i = 0; i < 7; i++) hb.ball(0xfffbe8, 0.105, 0, (pr(i) - 0.5) * 0.32, 1.14 + pr(i + 2) * 0.08, 0.18 + (pr(i + 4) - 0.5) * 0.32); }) };
}
// Shark: long pointed snout, dorsal fin, a great many teeth.
function head_shark(pal, mat) {
  const b = nb(pal);
  mouth(b, 0, 0.27, 1.16, 0.3);
  neck(b, 0.26, 0.4);
  skull(b, 'S', 0.84, 0.74, 1.0, 0, 0.38, 0.42);
  b.deco(true);
  b.lathe('S', [[0.36, 0], [0.32, 0.34], [0.22, 0.68], [0.09, 0.96], [0, 1.04]], 10, 0, 0.36, 0.7, H, 0, 0, 1, 0.68);
  b.lathe('SL', [[0.32, 0], [0.28, 0.34], [0.15, 0.62], [0, 0.68]], 10, 0, 0.19, 0.62, H, 0, 0, 1, 0.42);
  for (let i = 0; i < 7; i++) b.sym((s) => b.cone('nail', 0.044, 0.13, 4, s * (0.28 - i * 0.032), 0.21, 0.68 + i * 0.09, Math.PI));
  b.sym((s) => { eye(b, s * 0.34, 0.46, 0.72, 0.82); for (let i = 0; i < 3; i++) b.box('SD', 0.04, 0.22, 0.035, s * 0.43, 0.34, 0.3 - i * 0.09, 0, 0, 0.2); });
  b.flex(0.14); b.lathe('S', [[0, 0], [0.34, 0.05], [0.26, 0.42], [0.08, 0.78], [0, 0.84]], 6, 0, 0.72, 0.18, -0.34, 0, 0, 0.16, 1); b.flex(0);
  if (hz()) {
    b.sym((s) => { b.gbox('G', 2.2, 0.04, 0.045, 0.68, s * 0.31, 0.44, 1.04); b.cbox('PD', 0.24, 0.04, 0.32, s * 0.46, 0.32, 0.56, 0.015, 0, s * 0.25, -s * 0.22); });
    bolts(b, [[0.36, 0.6, 0.5], [-0.36, 0.6, 0.5]]);
    return { group: b.build(mat) };
  }
  return { group: crownHat(b.build(mat), pal, mat, (hb) => { for (let i = 0; i < 3; i++) { hb.rbox('salmon', 0.24, 0.075, 0.32, (i - 1) * 0.23, 0.78, 0.58, 0.025, 0, 0, (i - 1) * -0.3); hb.box('rice', 0.24, 0.016, 0.036, (i - 1) * 0.23, 0.822, 0.58, 0, 0.5, (i - 1) * -0.3); } }) };
}
// Panda: a pleated dumpling in a steamer basket.
function core_dumpling(pal, mat) {
  const b = nb(pal);
  waist(b, 0.42); belly(b, 1.06, 0.96, 0.42);
  b.cyl(hz() ? 'PD' : 'wood', 0.92, 0.92, 0.34, 14, 0, 0.86, 0);
  for (const y of [0.74, 0.98]) b.torus(hz() ? 'L' : 'woodD', 0.93, 0.04, 0, y, 0);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.box(hz() ? 'L' : 'woodD', 0.04, 0.3, 0.04, Math.cos(a) * 0.93, 0.86, Math.sin(a) * 0.93); }
  b.lathe(hz() ? 'P' : 'bun', [[0.84, 0], [0.86, 0.2], [0.7, 0.5], [0.4, 0.72], [0.14, 0.84], [0, 0.86]], 14, 0, 1.02, 0);
  b.flex(0.12);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.rbox(hz() ? 'PD' : 'bun', 0.1, 0.14, 0.4, Math.cos(a) * 0.3, 1.8, Math.sin(a) * 0.3, 0.03, 0.5, -a + H, 0); }
  b.ball(hz() ? 'PL' : 'bun', 0.14, 0, 0, 1.92, 0);
  b.flex(0);
  if (hz()) {
    b.sym((s) => { b.cyl('L', 0.07, 0.07, 0.5, 6, s * 0.5, 1.7, -0.5, -0.3); b.gcyl('G', 2.0, 0.05, 0.05, 0.04, 6, s * 0.5, 1.96, -0.58, -0.3); b.axle('L', 0.22, 0.08, 8, s * 0.98, 1.14, 0); vents(b, s * 0.94, 0.94, -0.36, 2, s); });
    b.gbox('R', 2.0, 0.12, 0.12, 0.04, 0.3, 1.3, 0.74);
    b.gbox('G', 1.8, 0.3, 0.07, 0.05, 0, 0.72, 0.62);
    b.axle('K', 0.16, 2.0, 8, 0, 1.14, 0);
  }
  else b.sym((s) => { b.ball('nori', 0.2, 0, s * 0.36, 1.5, 0.62, 1, 1.2, 0.4); b.box('eyeW', 0.06, 0.06, 0.03, s * 0.36, 1.52, 0.7); });
  return { group: b.build(mat), shoulderX: 1.12, shoulderY: 1.14, head: [0, 0.84, 0.82], back: [0, 0.86, -0.8] };
}
// Cannoli cuffs: a crisp tube stuffed with cream.
function arms_cannoli(pal, mat, s) {
  const b = nb(pal);
  b.tube(hz() ? 'P' : 'cake', 0.34, 0.9, 12, s * 0.16, 0.14, 0);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.box(hz() ? 'PD' : 'toast', 0.05, 0.05, 0.92, s * 0.16 + Math.cos(a) * 0.34, 0.14 + Math.sin(a) * 0.34, 0); }
  for (const z of [0.46, -0.46]) { if (hz()) b.gtube('G', 2.2, 0.26, 0.05, 10, s * 0.16, 0.14, z); else { b.ball('cream', 0.3, 1, s * 0.16, 0.14, z, 1, 1, 0.5); for (let i = 0; i < 4; i++) b.box(i % 2 ? 'syrup' : 'cherry', 0.06, 0.06, 0.05, s * 0.16 + Math.cos(i * 1.6) * 0.16, 0.14 + Math.sin(i * 1.6) * 0.16, z + Math.sign(z) * 0.14); } }
  if (hz()) bolts(b, [[s * 0.5, 0.14, 0.3], [s * 0.5, 0.14, -0.3], [s * 0.16, 0.5, 0.3], [s * 0.16, 0.5, -0.3]]);
  forelimb(b, s, 0.12, -0.6, 0.8, 0.3, 'tube');
  return { group: b.build(mat), hand: [s * 0.12, -0.6, 0.8] };
}
Object.assign(ANIMAL, { legs_crab, head_rooster, head_shark, core_dumpling, arms_cannoli });

export { mouth, nb, hz, skull, snout, ear, eye, neck, waist, belly, forelimb, walkerLeg, piston, tail, drips, seeds, bolts, LIMB, nails, put, pr, crownHat, node };
