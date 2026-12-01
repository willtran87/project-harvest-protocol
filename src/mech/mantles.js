// @ts-check
// Bespoke 3D builders and procedural movers for all 29 dorsal Toppers / Mantles (mech/tailmantle-data.js).
// Market layer: sculpted culinary crowns, parasols, cloches, kettles, lanterns, sundaes, mills, and wings.
// War layer: dorsal tactical hardware, radomes, boilers, Savonius turbines, VLS spines, gyro flywheels, and flak canopies.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp } from '../core/util.js';
import { MANTLE_PARTS } from './tailmantle-data.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const hz = () => Theme.idx === 1;
const mkB = (/** @type {any} */ p) => new Builder(p).rigid();
const BY = Object.fromEntries(MANTLE_PARTS.map((p) => [p.id, p]));
const SP_MANTLE = Object.fromEntries(MANTLE_PARTS.filter((p) => p.species).map((p) => [p.species, p.id]));

/** Natural species dorsal topper for wild/held frames when no explicit mantle is fitted. @param {string | undefined} sp */
export const speciesMantle = (sp) => (sp && SP_MANTLE[sp]) || null;

/** Build seated dorsal mounting collar (`mantleBase`) so every topper sits flush on any hull (`gap <= 0.08`). */
function addBase(root, pal, mat, war, w = 0.34, d = 0.26) {
  const base = mkB(pal);
  base.cyl(war ? 'K' : 'woodD', w * 0.44, w * 0.5, 0.08, 10, 0, 0.02, 0);
  base.cbox(war ? 'PD' : 'wood', w, 0.07, d, 0, 0.055, 0, 0.028);
  if (war) {
    const bx = w * 0.36, bz = d * 0.34;
    for (const sx of [-bx, bx]) for (const sz of [-bz, bz]) base.cyl('L', 0.024, 0.024, 0.03, 6, sx, 0.095, sz);
  } else {
    base.torus('cream', w * 0.38, 0.018, 0, 0.085, 0, H, 0, 0, 10);
  }
  const bm = base.build(mat);
  bm.name = 'mantleBase';
  root.add(bm);
}

function buildWingPair(root, movers, pal, mat, war, span, chord, c1, c2, ribs, berryTip) {
  for (const side of [1, -1]) {
    const g = new THREE.Group();
    g.position.set(side * 0.11, 0.11, -0.02);
    const b = mkB(pal);
    b.cyl(war ? 'K' : 'woodD', 0.032, 0.022, span, 6, (side * span) / 2, 0.03, 0.02, 0, 0, H);
    b.ball(war ? 'L' : 'cream', 0.048, 0, side * 0.04, 0.03, 0.02);
    for (let i = 0; i < ribs; i++) {
      const k = (i + 0.5) / ribs, w = chord * (1 - k * 0.52), x = side * span * k;
      b.cbox(i % 2 ? c2 : c1, (span / ribs) * 0.98, 0.034, w, x, 0, -w / 2 + 0.03, 0.016, -0.06, 0, side * -0.05);
      if (!war && berryTip && i % 2 === 0) b.ball('cherry', 0.036, 0, x, 0.026, -w * 0.35);
    }
    if (war) b.gbox('G', 2.2, 0.08, 0.028, 0.14, side * span * 0.92, 0.01, -0.04);
    g.add(b.build(mat));
    g.rotation.z = side * 0.46;
    root.add(g);
    movers.push({ node: g, side, kind: 'wing', rest: side * 0.46 });
  }
}

/** Build a dorsal Topper / Mantle 3D assembly. @param {string} id @param {any} pal @param {any} mat */
export function buildMantle(id, pal, mat) {
  const p = BY[id];
  if (!p || id === 'mt_none') return null;
  const war = hz(), K = 'K', L = war ? 'SL' : 'L', G = 'G';
  const root = new THREE.Group();
  /** @type {any[]} */
  const movers = [];
  const sub = (y, z = 0, x = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };
  const fin = (g, b, kind, side = 0) => { g.add(b.build(mat)); root.add(g); movers.push({ node: g, kind, side }); };
  addBase(root, pal, mat, war);

  switch (id) {
    case 'mt_bat':
      buildWingPair(root, movers, pal, mat, war, 0.66, 0.46, war ? 'PD' : 'berryD', war ? 'P' : 'berry', 3, true);
      break;
    case 'mt_goose':
      buildWingPair(root, movers, pal, mat, war, 0.92, 0.52, war ? 'P' : 'lettuce', war ? 'PL' : 'cream', 5, false);
      break;
    case 'mt_plume': {
      const g = sub(0.09), b = mkB(pal);
      b.cbox(war ? 'PD' : 'bun', 0.24, 0.1, 0.14, 0, 0.05, 0, 0.03);
      for (let i = -2; i <= 2; i++) {
        b.cbox(war ? (i % 2 ? 'P' : 'PL') : (i % 2 ? 'icing' : 'cake'), 0.11, 0.64 - Math.abs(i) * 0.08, 0.042, i * 0.13, 0.34, -0.02 - Math.abs(i) * 0.04, 0.028, 0, 0, -i * 0.2);
        if (!war) b.ball(i % 2 ? 'butter' : 'berry', 0.032, 0, i * 0.15, 0.48 - Math.abs(i) * 0.06, 0.01);
      }
      if (war) b.gball(G, 2.2, 0.05, 0, 0, 0.7, -0.02);
      else b.ball('cherry', 0.065, 1, 0, 0.68, -0.01);
      fin(g, b, 'fan');
      break;
    }
    case 'mt_dorsal': {
      const g = sub(0.09), b = mkB(pal);
      if (war) {
        b.cbox('PD', 0.12, 0.16, 0.34, 0, 0.08, -0.02, 0.03);
        b.tbox('P', 0.1, 0.78, 0.44, 0.35, 0.45, 0, 0.48, -0.06, -0.22, 0, 0);
        b.gbox(G, 2.2, 0.036, 0.56, 0.06, 0, 0.46, -0.22, -0.22, 0, 0);
        for (let i = 0; i < 3; i++) b.box(L, 0.13, 0.04, 0.16, 0, 0.26 + i * 0.16, 0.04 - i * 0.03, -0.2);
      } else {
        b.cyl('pot', 0.22, 0.2, 0.07, 12, 0, 0.04, 0);
        b.cyl('tomato', 0.18, 0.18, 0.04, 10, 0, 0.08, 0);
        b.tbox('S', 0.13, 0.76, 0.44, 0.32, 0.48, 0, 0.46, -0.05, -0.22, 0, 0);
        b.ball('cream', 0.11, 1, 0, 0.11, 0.1, 1.1, 0.35, 1.1);
        b.ball('butter', 0.065, 0, 0, 0.14, 0.1, 1, 0.55, 1);
      }
      fin(g, b, 'sway');
      break;
    }
    case 'mt_frill': {
      const g = sub(0.09), b = mkB(pal);
      for (let i = -3; i <= 3; i++) {
        b.cbox(war ? (i % 2 ? 'PD' : 'P') : (i % 2 ? 'lettuce' : 'cheese'), 0.13, 0.48, 0.034, i * 0.11, 0.27, -0.03 - (Math.abs(i) % 2) * 0.034, 0.02, 0, 0, -i * 0.25);
        if (war && i % 2 === 0) b.gbox(G, 2.0, 0.03, 0.32, 0.04, i * 0.11, 0.28, -0.02, 0, 0, -i * 0.25);
        else if (!war && Math.abs(i) <= 1) b.cbox('crust', 0.065, 0.065, 0.05, i * 0.12, 0.16, 0.02, 0.015);
      }
      g.scale.set(0.62, 0.68, 1);
      fin(g, b, 'frill');
      break;
    }
    case 'mt_shell': {
      const g = sub(0.08), b = mkB(pal);
      for (let i = 0; i < 3; i++) b.cbox(war ? (i % 2 ? 'PD' : 'P') : (i % 2 ? 'crust' : 'toast'), 0.52 - i * 0.07, 0.15, 0.26, 0, 0.12 + i * 0.04, 0.15 - i * 0.2, 0.05, -0.1 * (i - 1), 0, 0);
      if (war) {
        b.box('W', 0.44, 0.04, 0.08, 0, 0.21, 0.22);
        for (const x of [-0.16, 0.16]) b.cyl(L, 0.032, 0.032, 0.06, 6, x, 0.24, -0.02);
      } else b.cbox('butter', 0.18, 0.055, 0.18, 0, 0.24, 0.02, 0.02, 0, 0.35, 0);
      fin(g, b, 'breathe');
      break;
    }
    case 'mt_mane': {
      const g = sub(0.09), b = mkB(pal);
      b.cbox(war ? 'PD' : 'butter', 0.32, 0.09, 0.48, 0, 0.05, -0.04, 0.03);
      for (let i = 0; i < 6; i++) {
        const sx = i % 2 ? 0.07 : -0.07, sz = 0.16 - i * 0.085;
        if (war) {
          b.cyl(K, 0.045, 0.055, 0.34, 6, sx, 0.22, sz, -0.28, 0, i % 2 ? -0.18 : 0.18);
          b.torus(L, 0.055, 0.016, sx, 0.26, sz, H - 0.28, 0, 0, 8);
          b.gball(G, 2.4, 0.042, 0, sx * 1.3, 0.4, sz - 0.08);
        } else {
          b.cone(i % 2 ? 'cream' : 'butter', 0.105, 0.38 - Math.abs(i - 2.5) * 0.03, 6, sx, 0.24, sz, -0.32, 0, i % 2 ? -0.2 : 0.2);
          b.ball('crust', 0.035, 0, sx * 1.25, 0.4, sz - 0.09);
        }
      }
      fin(g, b, 'mane');
      break;
    }
    case 'mt_fin': {
      const b = mkB(pal);
      if (war) {
        b.cbox('PD', 0.38, 0.1, 0.28, 0, 0.12, 0, 0.025);
        const g = sub(0.16), fb = mkB(pal);
        for (let i = -2; i <= 2; i++) fb.cbox(i % 2 ? L : 'P', 0.032, 0.38, 0.3, i * 0.075, 0.2, -0.02, 0.01);
        fb.gbox(G, 2.0, 0.32, 0.04, 0.04, 0, 0.36, 0.12);
        root.add(b.build(mat)); fin(g, fb, 'fan');
      } else {
        for (const sx of [-0.18, 0.18]) b.cyl('wood', 0.026, 0.03, 0.52, 6, sx, 0.32, 0);
        b.axle(0xd87c46, 0.024, 0.44, 8, 0, 0.56, 0);
        const g = sub(0.56), tb = mkB(pal);
        tb.cbox('cream', 0.34, 0.44, 0.045, 0, -0.22, -0.02, 0.02);
        tb.box('tomato', 0.35, 0.06, 0.05, 0, -0.34, -0.02);
        tb.box('tomato', 0.35, 0.04, 0.05, 0, -0.14, -0.02);
        root.add(b.build(mat)); fin(g, tb, 'pendulum');
      }
      break;
    }
    case 'mt_sensor': {
      const b = mkB(pal);
      if (!war) { b.torus(0x7aa23a, 0.16, 0.055, 0, 0.12, 0, H, 0, 0, 10); b.cyl('tomato', 0.09, 0.09, 0.07, 8, 0, 0.13, 0); }
      b.cyl(war ? K : 0xd8a848, 0.034, 0.042, 0.52, 8, 0, 0.33, 0);
      const g = sub(0.6), hb = mkB(pal);
      if (war) {
        hb.cyl('PD', 0.28, 0.24, 0.09, 12, 0, 0.02, 0);
        hb.cbox('P', 0.32, 0.06, 0.08, 0, 0.08, 0, 0.02);
        hb.gbox(G, 2.4, 0.24, 0.045, 0.03, 0, 0.03, 0.25);
      } else {
        hb.cyl(0xd8a848, 0.075, 0.075, 0.18, 8, 0, 0.04, 0.04, H);
        hb.torus('woodD', 0.082, 0.02, 0, 0.04, 0.13, 0, 0, 0, 10);
        hb.ball(0x9ae8ff, 0.068, 0, 0, 0.04, 0.13, 1, 1, 0.4);
      }
      root.add(b.build(mat)); fin(g, hb, 'spin');
      break;
    }
    case 'mt_parasol': {
      const b = mkB(pal);
      b.cyl(war ? K : 'wood', 0.028, 0.034, 0.64, 6, 0, 0.38, 0);
      const g = sub(0.72), cb = mkB(pal);
      if (war) {
        cb.cyl('PD', 0.48, 0.52, 0.055, 6, 0, 0, 0);
        cb.gcyl(G, 2.2, 0.5, 0.5, 0.02, 6, 0, -0.034, 0);
        cb.gball(G, 2.4, 0.06, 0, 0, 0.07, 0);
      } else {
        cb.cone('tomato', 0.52, 0.22, 8, 0, 0.08, 0);
        cb.cone('cream', 0.5, 0.19, 8, 0, 0.065, 0, 0, Math.PI / 8, 0);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; cb.ball(i % 2 ? 'cream' : 'tomato', 0.055, 0, Math.cos(a) * 0.47, -0.02, Math.sin(a) * 0.47); }
        cb.ball('cherry', 0.055, 0, 0, 0.21, 0);
      }
      root.add(b.build(mat)); fin(g, cb, 'canopy');
      break;
    }
    case 'mt_banner': {
      const b = mkB(pal);
      b.cyl(war ? K : 'wood', 0.026, 0.034, 0.88, 6, 0, 0.48, 0);
      b.ball(war ? L : 'butter', 0.05, 0, 0, 0.94, 0);
      if (war) b.gball(G, 2.4, 0.04, 0, 0, 1.0, 0);
      const g = sub(0.78), fb = mkB(pal);
      for (let i = 0; i < 3; i++) fb.cbox(war ? (i % 2 ? 'PD' : 'P') : ['tomato', 'butter', 'lettuce'][i], 0.032, 0.22 - i * 0.03, 0.16, 0, -0.02 - i * 0.02, -0.1 - i * 0.15, 0.012);
      if (war) fb.gbox(G, 2.0, 0.04, 0.05, 0.36, 0, 0.06, -0.22);
      root.add(b.build(mat)); fin(g, fb, 'flag');
      break;
    }
    case 'mt_cloche': {
      const b = mkB(pal);
      b.cyl(war ? 'PD' : 0xd6dce6, 0.34, 0.3, 0.05, 12, 0, 0.1, 0);
      if (war) b.gball(G, 2.5, 0.11, 1, 0, 0.17, 0);
      else { b.ball('cream', 0.14, 1, 0, 0.15, 0, 1.2, 0.5, 1.2); b.ball('butter', 0.08, 0, 0, 0.19, 0); }
      const g = sub(0.12, -0.24), db = mkB(pal);
      if (war) {
        db.cyl('P', 0.28, 0.31, 0.16, 8, 0, 0.09, 0.24);
        db.cbox('PD', 0.34, 0.08, 0.34, 0, 0.19, 0.24, 0.03);
        db.gbox(G, 2.2, 0.18, 0.04, 0.04, 0, 0.11, 0.53);
      } else {
        db.ball(0xdde4ee, 0.29, 2, 0, 0.04, 0.24, 1.02, 0.85, 1.02);
        db.torus(0xffd85a, 0.055, 0.018, 0, 0.3, 0.24, 0, 0, 0, 8);
      }
      root.add(b.build(mat)); fin(g, db, 'hingeLid');
      break;
    }
    case 'mt_boiler': {
      const b = mkB(pal);
      if (war) {
        b.cyl('PD', 0.22, 0.24, 0.34, 8, 0, 0.25, 0);
        b.torus(L, 0.23, 0.025, 0, 0.26, 0, H, 0, 0, 8);
        b.gbox(G, 2.3, 0.06, 0.18, 0.05, 0, 0.25, 0.22);
      } else {
        b.cyl(0xc8d0da, 0.2, 0.24, 0.3, 8, 0, 0.23, 0);
        b.cyl(0xd8442f, 0.23, 0.21, 0.06, 8, 0, 0.39, 0);
        b.cbox('K', 0.05, 0.2, 0.12, 0, 0.26, -0.24, 0.02);
        b.cyl(0xc8d0da, 0.035, 0.05, 0.12, 6, 0, 0.36, 0.2, 0.65);
      }
      const g = sub(0.43), vb = mkB(pal);
      vb.cyl(war ? L : 0xffd85a, 0.06, 0.04, 0.11, 8, 0, 0.05, 0);
      if (war) vb.gball(G, 2.4, 0.045, 0, 0, 0.12, 0); else vb.ball(0xffd85a, 0.05, 0, 0, 0.12, 0);
      root.add(b.build(mat)); fin(g, vb, 'bob');
      break;
    }
    case 'mt_candle': {
      const b = mkB(pal);
      if (war) {
        b.cyl('PD', 0.16, 0.2, 0.12, 8, 0, 0.14, 0);
        b.cyl(K, 0.075, 0.085, 0.42, 8, 0, 0.38, 0);
        for (const y of [0.26, 0.46]) b.torus(L, 0.095, 0.018, 0, y, 0, H, 0, 0, 8);
      } else {
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.ball('cream', 0.085, 0, Math.cos(a) * 0.13, 0.12, Math.sin(a) * 0.13); }
        b.cyl('cream', 0.068, 0.074, 0.44, 10, 0, 0.34, 0);
        for (let i = 0; i < 3; i++) b.torus('berry', 0.073, 0.015, 0, 0.2 + i * 0.13, 0, H + 0.18, 0, 0, 10);
        b.cyl('K', 0.012, 0.012, 0.06, 4, 0, 0.58, 0);
      }
      const g = sub(0.62), fb = mkB(pal);
      fb.gball(war ? G : 0xffb838, 2.6, 0.075, 1, 0, 0.06, 0, 0.8, 1.45, 0.8);
      root.add(b.build(mat)); fin(g, fb, 'candleFlame');
      break;
    }
    case 'mt_sundae': {
      const b = mkB(pal);
      if (war) {
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * TAU;
          b.cyl('PD', 0.085, 0.09, 0.28, 8, Math.cos(a) * 0.13, 0.22, Math.sin(a) * 0.13);
          b.torus(L, 0.09, 0.016, Math.cos(a) * 0.13, 0.3, Math.sin(a) * 0.13, H, 0, 0, 8);
        }
      } else {
        b.cyl(0xdff4ff, 0.26, 0.18, 0.12, 10, 0, 0.14, 0);
        b.ball('cream', 0.22, 1, 0, 0.26, 0, 1, 0.8, 1);
        b.ball('cream', 0.16, 1, 0, 0.39, 0, 1, 0.85, 1);
        b.cyl('cake', 0.036, 0.036, 0.28, 6, 0.13, 0.38, -0.04, -0.2, 0, -0.45);
      }
      const g = sub(war ? 0.42 : 0.5), cb = mkB(pal);
      if (war) cb.gball(0x7ae8ff, 2.5, 0.105, 1, 0, 0.04, 0);
      else { cb.ball('cherry', 0.095, 1, 0, 0.04, 0); cb.cyl('leaf', 0.01, 0.012, 0.12, 4, 0.02, 0.15, 0, 0, 0, -0.35); }
      root.add(b.build(mat)); fin(g, cb, 'bob');
      break;
    }
    case 'mt_windmill': {
      const b = mkB(pal);
      if (war) { b.cyl('PD', 0.18, 0.2, 0.1, 8, 0, 0.13, 0); b.cyl(K, 0.028, 0.028, 0.46, 6, 0, 0.36, 0); }
      else { b.lathe('woodD', [[0.16, 0], [0.18, 0.08], [0.12, 0.22], [0.15, 0.36], [0.11, 0.44], [0, 0.45]], 10, 0, 0.09, 0); b.torus(0xd8a848, 0.135, 0.018, 0, 0.3, 0, H, 0, 0, 10); }
      const g = sub(war ? 0.38 : 0.56), rb = mkB(pal);
      if (war) {
        for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; rb.cbox(i % 2 ? 'P' : L, 0.16, 0.3, 0.05, Math.cos(a) * 0.11, 0, Math.sin(a) * 0.11, 0.02, 0, -a, 0); }
        rb.gball(G, 2.2, 0.045, 0, 0, 0.2, 0);
      } else { rb.ball(0xd8a848, 0.045, 0, 0, 0.02, 0); rb.cbox(0xd8a848, 0.28, 0.032, 0.05, 0.08, 0.05, 0, 0.012); rb.ball('wood', 0.048, 0, 0.21, 0.1, 0); }
      root.add(b.build(mat)); fin(g, rb, 'turbineSpin');
      break;
    }
    case 'mt_bell': {
      const b = mkB(pal);
      if (war) { for (const sx of [-0.18, 0.18]) { b.cbox('PD', 0.06, 0.44, 0.09, sx, 0.3, 0, 0.02); b.gbox(G, 2.2, 0.028, 0.3, 0.1, sx, 0.33, 0); } }
      else { b.cyl('woodD', 0.24, 0.26, 0.06, 12, 0, 0.11, 0); b.lathe(0xf2be42, [[0.21, 0], [0.2, 0.08], [0.15, 0.18], [0.06, 0.23], [0, 0.24]], 12, 0, 0.14, 0); }
      const g = sub(war ? 0.32 : 0.4), pb = mkB(pal);
      if (war) { pb.cyl(L, 0.12, 0.12, 0.06, 10, 0, 0, 0, H); pb.gball(G, 2.4, 0.05, 0, 0, 0, 0); }
      else { pb.cyl(0xd89a28, 0.022, 0.022, 0.08, 6, 0, 0, 0); pb.cyl(0xfff6e0, 0.065, 0.055, 0.035, 8, 0, 0.05, 0); }
      root.add(b.build(mat)); fin(g, pb, 'bob');
      break;
    }
    case 'mt_quills': {
      const g = sub(0.09), b = mkB(pal);
      b.cbox(war ? 'PD' : 'crust', 0.3, 0.12, 0.36, 0, 0.06, 0, 0.03);
      for (let i = 0; i < 6; i++) {
        const a = ((i - 2.5) / 2.5) * 0.65, sx = (i % 2 ? 1 : -1) * 0.06, sz = 0.13 - i * 0.052;
        if (war) {
          b.cyl(K, 0.038, 0.042, 0.36, 6, sx, 0.24, sz, -0.25, 0, -a * 0.7);
          b.cone(L, 0.04, 0.14, 5, sx - Math.sin(a * 0.7) * 0.18, 0.44, sz - 0.08, -0.25, 0, -a * 0.7);
        } else {
          b.cyl('wood', 0.016, 0.018, 0.44, 5, sx, 0.28, sz, -0.18, 0, -a * 0.75);
          b.ball(i % 2 ? 0x7aa23a : 'cheese', 0.055, 0, sx - Math.sin(a * 0.75) * 0.14, 0.32, sz - 0.05);
          b.cone(i % 2 ? 'tomato' : 'butter', 0.042, 0.1, 5, sx - Math.sin(a * 0.75) * 0.24, 0.48, sz - 0.08, Math.PI - 0.18, 0, -a * 0.75);
        }
      }
      fin(g, b, 'mane');
      break;
    }
    case 'mt_lantern': {
      const b = mkB(pal);
      b.cyl(war ? K : 'wood', 0.03, 0.038, 0.72, 6, 0, 0.42, 0.06, -0.16);
      b.cbox(war ? 'PD' : 'wood', 0.05, 0.05, 0.36, 0, 0.76, -0.14, 0.015);
      const g = sub(0.74, -0.28), lb = mkB(pal);
      lb.cyl(K, 0.014, 0.014, 0.12, 4, 0, -0.06, 0);
      if (war) {
        lb.cyl('PD', 0.13, 0.11, 0.06, 6, 0, -0.13, 0);
        lb.gcyl(0xff9a3a, 2.5, 0.11, 0.11, 0.22, 6, 0, -0.26, 0);
        lb.cyl('PD', 0.11, 0.09, 0.06, 6, 0, -0.39, 0);
      } else {
        lb.cyl('woodD', 0.11, 0.11, 0.045, 8, 0, -0.13, 0);
        lb.gball(0xffb85a, 2.0, 0.15, 2, 0, -0.27, 0, 1, 1.2, 1);
        lb.torus('tomato', 0.148, 0.018, 0, -0.27, 0, H, 0, 0, 10);
        lb.cyl('woodD', 0.1, 0.1, 0.045, 8, 0, -0.41, 0);
      }
      root.add(b.build(mat)); fin(g, lb, 'pendulum');
      break;
    }
    case 'mt_gills': {
      for (const side of [1, -1]) {
        const g = sub(0.12, 0, side * 0.12), b = mkB(pal);
        for (let i = 0; i < 3; i++) {
          const ay = -0.25 + i * 0.26, h = 0.42 - i * 0.05;
          if (war) {
            b.cbox('PD', 0.06, h, 0.12, side * (0.08 + i * 0.06), h * 0.5, -i * 0.06, 0.02, -0.15, ay * side, side * -0.42);
            b.gbox(G, 2.2, 0.028, h * 0.72, 0.13, side * (0.09 + i * 0.06), h * 0.52, -i * 0.06, -0.15, ay * side, side * -0.42);
          } else {
            b.cyl(0xff8ab0, 0.028, 0.036, h, 6, side * (0.08 + i * 0.06), h * 0.48, -i * 0.06, -0.15, 0, side * -0.46);
            b.ball('lettuce', 0.065, 0, side * (0.18 + i * 0.07), h * 0.85, -i * 0.06, 1.3, 0.6, 0.7);
          }
        }
        fin(g, b, 'gillWave', side);
      }
      break;
    }
    case 'mt_wheel': {
      const b = mkB(pal);
      for (const sx of [-0.14, 0.14]) b.cbox(war ? 'PD' : 'wood', 0.05, 0.28, 0.26, sx, 0.2, 0, 0.02);
      const g = sub(0.34), wb = mkB(pal);
      if (war) {
        wb.cyl('P', 0.28, 0.28, 0.12, 12, 0, 0, 0, 0, 0, H);
        wb.torus(L, 0.28, 0.028, 0, 0, 0, 0, H, 0, 12);
        for (let i = 0; i < 4; i++) wb.gbox(G, 2.1, 0.14, 0.04, 0.48, 0, 0, 0, (i / 4) * Math.PI, 0, 0);
      } else {
        wb.cyl(0xf2b632, 0.28, 0.28, 0.14, 14, 0, 0, 0, 0, 0, H);
        wb.torus(0xd8442f, 0.275, 0.025, 0, 0, 0, 0, H, 0, 14);
        for (const sx of [-0.075, 0.075]) { wb.ball(0xd99626, 0.05, 0, sx, 0.12, 0.08, 0.4, 1, 1); wb.ball(0xd99626, 0.04, 0, sx, -0.1, -0.11, 0.4, 1, 1); }
      }
      root.add(b.build(mat)); fin(g, wb, 'wheelSpin');
      break;
    }
    case 'mt_trophy': {
      const g = sub(0.09), b = mkB(pal);
      if (war) {
        b.cbox('PD', 0.44, 0.14, 0.24, 0, 0.08, 0.04, 0.03);
        b.sym((s) => { b.cbox('P', 0.14, 0.38, 0.18, s * 0.26, 0.24, 0.08, 0.03, 0.35, 0, s * -0.48); b.cone(L, 0.085, 0.32, 5, s * 0.42, 0.44, 0.2, 0.55, 0, s * -0.35); });
        b.box('W', 0.34, 0.045, 0.06, 0, 0.12, 0.16);
      } else {
        b.torus(0xb8742e, 0.24, 0.068, 0, 0.28, 0.02, -0.2, 0, 0, 12);
        b.sym((s) => { b.torus(0xb8742e, 0.14, 0.058, s * 0.22, 0.36, 0.04, -0.2, 0, 0, 10); for (let i = 0; i < 3; i++) b.ball('cream', 0.026, 0, s * (0.14 + i * 0.09), 0.46 - i * 0.04, 0.08); });
      }
      fin(g, b, 'fan');
      break;
    }
    case 'mt_hive': {
      const b = mkB(pal);
      if (war) {
        b.cbox('PD', 0.42, 0.24, 0.28, 0, 0.2, 0, 0.04);
        for (const sx of [-0.11, 0.11]) { b.box(K, 0.13, 0.13, 0.3, sx, 0.21, 0.01); b.gbox(G, 2.2, 0.09, 0.035, 0.04, sx, 0.16, 0.16); }
      } else {
        for (let i = 0; i < 3; i++) b.cyl(i % 2 ? 0xe6a024 : 0xffc84a, 0.24 - i * 0.04, 0.26 - i * 0.04, 0.11, 6, 0, 0.14 + i * 0.1, 0);
        b.ball(0xffb830, 0.055, 0, 0.16, 0.18, 0.14, 0.8, 1.5, 0.8);
      }
      const g = sub(0.48), db = mkB(pal);
      if (war) { db.cbox(L, 0.12, 0.05, 0.12, 0.22, 0, 0, 0.02); db.gball(G, 2.4, 0.038, 0, 0.22, 0, 0.07); }
      else { db.ball(0xffd84a, 0.065, 1, 0.22, 0, 0, 1, 0.85, 1.25); db.box('K', 0.11, 0.03, 0.04, 0.22, 0.01, 0); db.sym((s) => db.ball('cream', 0.045, 0, 0.22 + s * 0.06, 0.05, 0, 1.3, 0.35, 0.9)); }
      root.add(b.build(mat)); fin(g, db, 'spin');
      break;
    }
    case 'mt_magnet': {
      const b = mkB(pal);
      b.cyl(war ? K : 'cream', 0.028, 0.032, 0.44, 6, 0, 0.28, 0);
      const g = sub(0.54), mb = mkB(pal);
      if (war) { mb.torus(0xd87c46, 0.18, 0.038, 0, 0, 0, 0, 0, 0, 12); mb.torus('PD', 0.12, 0.028, 0, 0, 0, H, 0, 0, 10); mb.gball(G, 2.6, 0.065, 0, 0, 0, 0); }
      else { mb.cyl(0xff7ab0, 0.22, 0.22, 0.07, 14, 0, 0, 0, H); mb.torus('cream', 0.15, 0.025, 0, 0, 0.032, 0, 0, 0, 12); mb.torus('cream', 0.15, 0.025, 0, 0, -0.032, 0, 0, 0, 12); mb.ball(0xffd84a, 0.055, 0, 0, 0, 0.04); }
      root.add(b.build(mat)); fin(g, mb, 'spin');
      break;
    }
    case 'mt_censer': {
      const g = sub(0.09), b = mkB(pal);
      if (war) {
        for (let i = -1; i <= 1; i++) { const h = i === 0 ? 0.44 : 0.34; b.cyl('PD', 0.068, 0.078, h, 8, i * 0.13, h * 0.5, 0); b.gcyl(0x8dff6a, 2.3, 0.072, 0.072, 0.04, 8, i * 0.13, h - 0.03, 0); }
      } else {
        for (let i = 0; i < 2; i++) { b.cyl(0xd8a868, 0.22, 0.22, 0.12, 12, 0, 0.08 + i * 0.13, 0); b.torus('woodD', 0.225, 0.018, 0, 0.13 + i * 0.13, 0, H, 0, 0, 12); }
        b.cone(0xd8a868, 0.23, 0.11, 10, 0, 0.33, 0); b.ball('lettuce', 0.06, 0, 0, 0.4, 0);
      }
      fin(g, b, 'sway');
      break;
    }
    case 'mt_prism': {
      const b = mkB(pal);
      if (war) { b.torus('PD', 0.24, 0.032, 0, 0.34, 0, 0, 0, 0, 12); b.torus(L, 0.21, 0.024, 0, 0.34, 0, 0, H, 0, 10); }
      else { b.cyl(0xbfe8f4, 0.26, 0.16, 0.09, 10, 0, 0.12, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.ball('cream', 0.055, 0, Math.cos(a) * 0.21, 0.16, Math.sin(a) * 0.21); } }
      const g = sub(war ? 0.34 : 0.32), pb = mkB(pal);
      if (war) pb.gbox(0x9af8ff, 2.7, 0.18, 0.26, 0.18, 0, 0, 0, 0.4, 0.6, 0.4);
      else { pb.gbox(0x8ae8ff, 2.1, 0.12, 0.34, 0.12, 0, 0.06, 0, 0.1, 0.4, 0); pb.gbox(0xff9ad8, 2.0, 0.09, 0.24, 0.09, -0.1, 0.0, 0.04, 0, 0.2, 0.35); pb.gbox(0xffe48a, 2.0, 0.09, 0.24, 0.09, 0.1, 0.0, -0.04, 0, -0.2, -0.35); }
      root.add(b.build(mat)); fin(g, pb, 'spin');
      break;
    }
    case 'mt_drum': {
      const b = mkB(pal);
      for (const sx of [-0.15, 0.15]) b.cbox(war ? 'PD' : 'woodD', 0.06, 0.18, 0.22, sx, 0.15, 0, 0.02);
      if (war) { b.cyl('P', 0.23, 0.23, 0.32, 10, 0, 0.32, 0, H); b.gcyl(G, 2.2, 0.235, 0.235, 0.04, 10, 0, 0.32, 0, H); }
      else { b.cyl('tomato', 0.23, 0.23, 0.32, 12, 0, 0.32, 0, H); for (const sz of [-0.16, 0.16]) b.cyl('cream', 0.22, 0.22, 0.03, 12, 0, 0.32, sz, H); }
      for (const side of [1, -1]) {
        const g = sub(0.36, -0.12, side * 0.26), sb = mkB(pal);
        sb.cyl(war ? L : 'wood', 0.022, 0.022, 0.28, 5, -side * 0.06, 0.1, 0.08, 0.45, 0, side * 0.45);
        sb.ball(war ? 'PD' : 0xffc0dc, 0.055, 0, -side * 0.12, 0.2, 0.15);
        fin(g, sb, 'drumStick', side);
      }
      root.add(b.build(mat));
      break;
    }
    case 'mt_potlid': {
      const b = mkB(pal);
      for (const sx of [-0.1, 0.1]) b.cyl(war ? L : 'woodD', 0.032, 0.036, 0.32, 6, sx, 0.22, -0.02, -0.18);
      const g = sub(0.38, -0.04), lb = mkB(pal);
      if (war) {
        lb.cbox('P', 0.68, 0.07, 0.56, 0, 0.02, 0.04, 0.03, -0.22, 0, 0);
        for (const sx of [-0.2, 0, 0.2]) lb.cbox('PD', 0.16, 0.06, 0.42, sx, 0.06, 0.04, 0.02, -0.22, 0, 0);
        lb.box('W', 0.58, 0.035, 0.06, 0, 0.08, 0.26, -0.22);
      } else {
        lb.cyl(0xd87c46, 0.38, 0.44, 0.06, 14, 0, 0.01, 0.04, -0.2);
        lb.ball(0xe28c54, 0.36, 1, 0, 0.05, 0.04, 1, 0.28, 1);
        lb.torus(0xf2be42, 0.11, 0.024, 0, 0.14, 0.05, -0.2, H, 0, 10);
      }
      root.add(b.build(mat)); fin(g, lb, 'sway');
      break;
    }
    default: /* mt_siren */ {
      const g = sub(0.09), kb = mkB(pal);
      if (war) {
        kb.cbox('PD', 0.28, 0.16, 0.18, 0, 0.1, 0, 0.03);
        kb.sym((s) => {
          kb.cyl('P', 0.14, 0.06, 0.32, 8, s * 0.16, 0.26, 0.08, H - 0.35, s * 0.22, 0);
          kb.torus('W', 0.135, 0.02, s * 0.2, 0.32, 0.22, -0.35, s * 0.22, 0, 8);
          kb.gball(G, 2.3, 0.045, 0, s * 0.18, 0.29, 0.16);
        });
      } else {
        kb.ball('tomato', 0.23, 2, 0, 0.18, 0, 1.06, 0.85, 1.06);
        kb.cyl(0xd6dce6, 0.12, 0.13, 0.04, 10, 0, 0.36, 0);
        kb.torus('K', 0.18, 0.026, 0, 0.32, 0, 0, H, 0, 10);
        kb.cyl(0xd6dce6, 0.042, 0.065, 0.2, 8, 0, 0.28, 0.2, 0.78);
        kb.cyl(0xf2be42, 0.055, 0.048, 0.07, 8, 0, 0.35, 0.28, 0.78);
      }
      fin(g, kb, 'bob');
      break;
    }
  }
  root.name = 'mantle';
  return { root, movers, part: p };
}

/** Per-frame motion tick for dorsal Toppers / Mantles (zero allocation, stow-safe). */
export function mantleTick(M, t, dt, sp, turn, stow, live) {
  const flare = (M.flareT = Math.max(0, (M.flareT || 0) - dt * 0.85)), spinK = M.spinK || 0;
  for (let i = 0; i < M.movers.length; i++) {
    const m = M.movers[i], n = m.node;
    switch (m.kind) {
      case 'wing': n.rotation.z = (m.rest + m.side * (Math.sin(t * 2.6) * 0.06 - sp * 0.28 - flare * 0.36)) * live + stow * m.side * 1.42; break;
      case 'spin': n.rotation.y = t * (1.8 + flare * 3.5) * live; n.scale.setScalar(1 - stow * 0.65); break;
      case 'turbineSpin': m.ang = (m.ang || 0) + dt * (1.6 + sp * 9 + spinK * 14 + flare * 12) * live; n.rotation.y = m.ang; n.scale.setScalar(1 - stow * 0.6); break;
      case 'wheelSpin': m.ang = (m.ang || 0) - dt * (1.2 + sp * 12 + spinK * 16 + flare * 10) * live; n.rotation.x = m.ang; n.scale.setScalar(1 - stow * 0.55); break;
      case 'canopy': n.rotation.y = t * 0.55 * live; n.scale.setScalar((1 - stow * 0.72) * (M.down ? 0.42 : 1 + flare * 0.08)); break;
      case 'frill': { const k = 0.62 + Math.min(1, flare * 1.5) * 0.55; n.scale.set(k * (1 - stow * 0.6), (0.68 + Math.min(1, flare * 1.5) * 0.45) * (1 - stow * 0.6), 1); break; }
      case 'flag': n.rotation.y = (Math.sin(t * (3.2 + sp * 3) + 1) * (0.24 + sp * 0.15) - turn * 0.35) * live; n.scale.setScalar(1 - stow * 0.65); break;
      case 'hingeLid': n.rotation.x = -Math.sin(clamp(flare, 0, 1) * Math.PI * 0.5) * 0.72 * live; n.scale.setScalar(1 - stow * 0.55); break;
      case 'candleFlame': { const sk = M.down ? 0.01 : 1 - stow * 0.7, flk = (1 + Math.sin(t * 23) * 0.12 * live + flare * 0.25 * live) * sk; n.scale.set(flk, (1 + Math.cos(t * 19) * 0.16 * live + flare * 0.3 * live) * sk, flk); break; }
      case 'pendulum': n.rotation.z = clamp(-turn * 0.42 + Math.sin(t * (2.8 + sp * 2)) * (0.08 + sp * 0.14), -0.45, 0.45) * live; n.rotation.x = (Math.cos(t * 2.3) * 0.06 * sp - flare * 0.22) * live; n.scale.setScalar(1 - stow * 0.65); break;
      case 'gillWave': n.rotation.z = m.side * (Math.sin(t * (3.2 + sp * 3) + m.side) * (0.09 + sp * 0.08) + flare * 0.24) * live; n.rotation.y = m.side * (Math.cos(t * 2.4) * 0.08) * live; n.scale.setScalar(1 - stow * 0.6); break;
      case 'drumStick': { const bt = M.beatT !== undefined ? M.beatT : t, strike = Math.pow(Math.abs(Math.sin((bt / 1.8) * Math.PI + (m.side > 0 ? 0 : 1.57))), 6); n.rotation.x = (-0.22 + (strike * 0.48 + flare * 0.3)) * live; n.scale.setScalar(1 - stow * 0.6); break; }
      case 'bob': { const j = Math.sin(t * (4 + flare * 16)) * (0.015 + flare * 0.04) * live; if (m.y0 === undefined) m.y0 = n.position.y; n.position.y = m.y0 + j; n.rotation.z = Math.sin(t * 14) * flare * 0.16 * live; n.scale.setScalar((1 + flare * 0.14 * live) * (1 - stow * 0.6)); break; }
      case 'mane': n.rotation.x = (Math.sin(t * 2.4) * 0.03 - sp * 0.08 + flare * 0.14) * live; n.scale.set(1 + flare * 0.12 * live, (1 + flare * 0.22 * live) * (1 - stow * 0.6), 1); break;
      case 'breathe': n.scale.set(1, (1 + Math.sin(t * 2.2) * 0.025 + flare * 0.1) * (1 - stow * 0.55), 1); break;
      default: n.rotation.x = (Math.sin(t * 2 + 0.5) * 0.04 - sp * 0.1 - flare * 0.18) * live; n.rotation.z = clamp(-turn * 0.2, -0.24, 0.24) * live; n.scale.y = 1 - stow * 0.6; break;
    }
  }
}
