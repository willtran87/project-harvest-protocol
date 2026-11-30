// @ts-check
// Sculpted Market (culinary) and War (tactical hardware) 3D tail models.
// Pure geometry builder module: tailmantle.js imports buildTail from here and runs tmTick on its returned rig.
// Every joint uses inset rigid walls around a spherical knuckle ball so bends never gap and rings/segments never clip.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { TAIL_PARTS } from './tailmantle-data.js';
import { buildExoticTail } from './tails-exotic.js';

const H = Math.PI / 2;
const BY = Object.fromEntries(TAIL_PARTS.map((p) => [p.id, p]));
/** Rigid builder for skeletally animated tail links (prevents GPU FLUTTER/tipFlex from moving garnish rings out of sync with segments). */
const mkB = (/** @type {any} */ p) => new Builder(p).rigid();

/**
 * Articulated segment chain extending backward (-z) from the hull socket.
 * Rigid walls stop short of each hinge while a centered knuckle sphere bridges the joint seamlessly.
 * @param {any} pal
 * @param {any} mat
 * @param {boolean} war
 * @param {boolean} lite
 * @param {number} n0
 * @param {number | number[]} len
 * @param {number} r0
 * @param {number} r1
 * @param {string} col
 * @param {string | null} col2
 * @param {number | number[]} [pitch]
 * @param {number} [flat]
 * @param {((b: Builder, i: number, zMid: number, bodyL: number, rMid: number) => void) | null} [trim]
 * @param {boolean} [tipHinge]
 */
function chain(pal, mat, war, lite, n0, len, r0, r1, col, col2, pitch = 0.04, flat = 1, trim = null, tipHinge = false) {
  const n = lite && !Array.isArray(len) && !Array.isArray(pitch) && n0 > 3 ? 3 : n0;
  const kScale = n0 / n;
  const root = new THREE.Group(), segs = [];
  let par = root, total = 0;
  for (let i = 0; i < n; i++) {
    const lPrev = Array.isArray(len) ? len[i - 1] : len * kScale;
    const l = Array.isArray(len) ? len[i] : len * kScale;
    const rx = Array.isArray(pitch) ? pitch[i] : (i ? pitch * kScale : pitch * 0.5 * kScale);
    const g = new THREE.Group();
    /* seg[0] pivots just outside tailCollar (-0.045) so collar rings never clip when seg[0] turns or stows */
    g.position.z = i ? -lPrev : -0.045;
    g.rotation.x = rx;
    par.add(g);
    const k0 = i / n, k1 = (i + 1) / n;
    const ra = r0 + (r1 - r0) * k0, rb = r0 + (r1 - r0) * k1, rMid = (ra + rb) * 0.5;
    const b = mkB(pal), c = (i % 2 && col2) ? col2 : col;

    /* centered spherical knuckle ball at (0,0,0) for i > 0 (i === 0 rides tailCollar's socket sphere) */
    if (i > 0 && !lite) {
      b.ball(war ? 'K' : (col2 || col), Math.min(ra * 0.68, l * 0.36), 1, 0, 0, 0, 1, flat, 1);
    }

    /* inset rigid body walls away from both hinges so bending up to 35 deg per link has physical clearance */
    const z0 = lite ? 0 : (i === 0 ? -0.058 : -Math.min(l * 0.28, ra * 0.56));
    const hasNext = i < n - 1 || tipHinge;
    const z1 = lite ? -l : -l + (hasNext ? Math.min(l * 0.28, rb * 0.56) : 0);
    const bodyL = Math.max(0.045, z0 - z1), zMid = (z0 + z1) * 0.5;

    if (war) {
      if (lite) b.box(c, rMid * 1.8, rMid * 1.7 * flat, l * 1.02, 0, 0, -l / 2);
      else {
        b.cbox(c, rMid * 1.82, rMid * 1.72 * flat, bodyL, 0, 0, zMid, Math.min(0.035, rMid * 0.34));
        /* mid-segment actuator band (far from hinges so it never clips neighbour segments) */
        if (i % 2 === 1 && rMid > 0.05) {
          b.cbox('SL', rMid * 1.94, rMid * 1.84 * flat, Math.min(0.036, bodyL * 0.34), 0, 0, zMid, 0.01);
        }
      }
    } else {
      b.cyl(c, rb, ra, lite ? l * 1.02 : bodyL, lite ? 6 : 8, 0, 0, lite ? -l / 2 : zMid, H, 0, 0);
    }
    if (trim && !lite) trim(b, i, zMid, bodyL, rMid);
    const m = b.build(mat);
    if (!war && flat !== 1) m.scale.y = flat;
    g.add(m);
    segs.push(g);
    par = g;
    total = l;
  }
  return { root, segs, tip: par, len: total };
}

/** @param {THREE.Object3D} par @param {number} x @param {number} y @param {number} z */
function subNode(par, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  par.add(g);
  return g;
}

/**
 * Build a tail rig with distinct Market and War silhouettes plus clip-free live mover sub-parts.
 * @param {string} id
 * @param {any} pal
 * @param {any} [mat]
 * @param {boolean} [lite]
 */
export function buildTail(id, pal, mat, lite = false) {
  const p = BY[id];
  if (!p || id === 'tl_none') return null;
  const war = Theme.idx === 1, K = 'K', L = war ? 'SL' : 'L', G = 'G', W = 'W', R = 'R';
  /** @type {Array<Record<string, any>>} */
  const movers = [];
  let C, gait = 'feline', actKind = 'sweep', noKink = false;
  const ch = (n, len, r0, r1, col, col2, pitch, flat, trim, tipHinge = false) =>
    chain(pal, mat, war, lite, n, len, r0, r1, col, col2, pitch, flat, trim, tipHinge);
  const tipB = mkB(pal);
  const addTip = (zOff = 0) => {
    const m = tipB.build(mat);
    m.position.z = -C.len + zOff;
    C.tip.add(m);
    return m;
  };

  switch (id) {
    case 'tl_paddle': {
      gait = 'heavy'; actKind = 'sweep'; noKink = true;
      C = ch(3, [0.18, 0.2, 0.18], 0.105, 0.085, war ? 'PD' : 'wood', war ? K : 'woodD', [0.02, 0.05, 0.04], 0.8,
        war ? (b, i, zMid, bodyL) => { if (i === 1) for (const s of [-1, 1]) b.cyl(L, 0.018, 0.018, bodyL * 0.85, 6, s * 0.095, 0.025, zMid, H, 0, 0); } : null);
      if (war) {
        tipB.cbox('P', 0.56, 0.075, 0.64, 0, 0, -0.34, 0.05);
        tipB.cbox('PD', 0.44, 0.04, 0.48, 0, 0.045, -0.33, 0.03);
        tipB.box(W, 0.5, 0.03, 0.07, 0, 0.045, -0.6);
        for (const x of [-0.2, 0.2]) for (const z of [-0.16, -0.48]) tipB.cyl(L, 0.026, 0.026, 0.035, 6, x, 0.06, z);
      } else {
        /* wooden baker's peel paddle cradling a golden sesame bagel with hole & schmear */
        tipB.cbox('wood', 0.42, 0.04, 0.56, 0, -0.028, -0.3, 0.04);
        tipB.torus('crust', 0.2, 0.08, 0, 0.035, -0.34, H, 0, 0, 12);
        tipB.torus('cream', 0.195, 0.042, 0, 0.072, -0.34, H, 0, 0, 10);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          tipB.box('seed', 0.042, 0.02, 0.025, Math.cos(a) * 0.195, 0.12, -0.34 + Math.sin(a) * 0.195, 0, a, 0);
        }
      }
      addTip();
      break;
    }

    case 'tl_shark': {
      gait = 'aquatic'; actKind = 'carve'; noKink = true;
      C = ch(4, 0.2, 0.135, 0.065, war ? 'P' : 'tomato', war ? 'PD' : 'S', [0.02, 0.03, 0.04, 0.03], 1.2,
        (b, i, zMid, bodyL, rMid) => {
          if (i === 2) for (const s of [-1, 1]) b.cbox(war ? L : 'cream', 0.08, 0.022, bodyL * 0.8, s * (rMid + 0.035), 0, zMid, 0.01);
        });
      if (war) {
        tipB.cbox('P', 0.05, 0.54, 0.24, 0, 0.2, -0.15, 0.02, -0.42, 0, 0);
        tipB.cbox('PD', 0.045, 0.34, 0.18, 0, -0.14, -0.12, 0.02, 0.44, 0, 0);
        tipB.box(L, 0.02, 0.52, 0.04, 0, 0.21, -0.26, -0.42, 0, 0);
        tipB.gbox(G, 1.8, 0.024, 0.26, 0.025, 0, 0.18, -0.07, -0.42, 0, 0);
      } else {
        /* shakshuka fin with poached egg yolk medallion & herb garnish */
        tipB.cone('S', 0.18, 0.54, 5, 0, 0.23, -0.15, -0.46, 0, 0);
        tipB.cone('SD', 0.13, 0.34, 5, 0, -0.15, -0.12, 0.48 + Math.PI, 0, 0);
        for (const s of [-1, 1]) {
          tipB.ball('cream', 0.085, 1, s * 0.048, 0.12, -0.13, 0.35, 1.1, 1.1);
          tipB.ball('butter', 0.048, 1, s * 0.068, 0.12, -0.13, 0.4, 0.9, 0.9);
        }
        const m = addTip();
        m.scale.x = 0.42;
        break;
      }
      addTip();
      break;
    }

    case 'tl_cheetah': {
      gait = 'feline'; actKind = 'cutback';
      C = ch(6, 0.2, 0.08, 0.044, war ? 'PD' : 'cake', war ? K : 'crust', [-0.03, -0.01, 0.03, 0.06, 0.09, 0.1], 1,
        (b, i, zMid, bodyL, rMid) => {
          if (war && i === 3) b.box(W, rMid * 1.98, rMid * 1.98, Math.min(0.045, bodyL * 0.45), 0, 0, zMid);
          if (!war) for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; b.box('syrup', 0.02, 0.02, bodyL * 0.88, Math.cos(a) * rMid * 0.92, Math.sin(a) * rMid * 0.92, zMid); }
        }, true);
      const vn = subNode(C.tip, 0, 0, -C.len);
      const vb = mkB(pal);
      if (!lite) vb.ball(war ? K : 'syrup', 0.036, 0, 0, 0, 0);
      if (war) {
        vb.cbox('P', 0.12, 0.1, 0.16, 0, 0, -0.11, 0.025);
        for (const s of [-1, 1]) vb.gcyl(G, 2.0, 0.024, 0.032, 0.055, 6, s * 0.072, 0, -0.11, 0, 0, H);
      } else {
        /* glossy dark chocolate-dipped churro tip with sugar crystals */
        vb.cyl('syrup', 0.038, 0.062, 0.2, 7, 0, 0, -0.12, H, 0, 0);
        vb.ball('syrup', 0.05, 1, 0, 0, -0.22, 1, 1, 1.25);
        vb.ball('cream', 0.025, 0, 0, 0.05, -0.09);
      }
      vn.add(vb.build(mat));
      movers.push({ node: vn, kind: 'vernier' });
      break;
    }

    case 'tl_curl': {
      gait = 'coil'; actKind = 'uncoil';
      C = ch(7, [0.15, 0.15, 0.14, 0.13, 0.12, 0.11, 0.1], 0.09, 0.038, war ? 'P' : 'lettuce', war ? 'PD' : 'tomato',
        [0.05, 0.12, 0.16, 0.2, 0.22, 0.2, 0.16], 1,
        !war ? (b, i, zMid, _bl, rMid) => { if (i < 5) b.box('leaf', rMid * 0.48, rMid * 0.65, 0.04, 0, rMid * 0.9, zMid, -0.25, 0, 0); } : null, true);
      const cn = subNode(C.tip, 0, 0, -C.len);
      const cb = mkB(pal);
      if (!lite) cb.ball(war ? K : 'tomato', 0.032, 0, 0, 0, 0);
      if (war) {
        cb.cyl(K, 0.044, 0.05, 0.07, 6, 0, 0, -0.06, H, 0, 0);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          cb.box(L, 0.02, 0.04, 0.1, Math.cos(a) * 0.045, Math.sin(a) * 0.045, -0.12, 0.25 * Math.sin(a), -0.25 * Math.cos(a), 0);
        }
        cb.gball(G, 2.2, 0.026, 0, 0, 0, -0.1);
      } else {
        cb.torus('tomato', 0.058, 0.024, 0, 0.035, -0.085, 0, H, 0, 10);
        cb.ball('seed', 0.022, 0, 0, 0.055, -0.13);
      }
      cn.add(cb.build(mat));
      movers.push({ node: cn, kind: 'claw' });
      break;
    }

    case 'tl_brush': {
      gait = 'feline'; actKind = 'veil'; noKink = true;
      C = ch(3, 0.19, 0.095, 0.135, war ? 'PD' : 'taco', war ? K : 'crust', [0.06, 0.12, 0.08], 1, null, war);
      if (war) {
        tipB.cbox('PD', 0.26, 0.22, 0.32, 0, 0, -0.19, 0.045);
        tipB.box(W, 0.275, 0.048, 0.07, 0, 0.075, -0.14);
        for (const s of [-1, 1]) for (const y of [-0.055, 0.055]) tipB.cyl(K, 0.042, 0.046, 0.3, 7, s * 0.095, y, -0.2, H, 0, 0);
        addTip();
        /* vented diffuser cap mounted cleanly outside the rear face (-0.37) */
        const sn = subNode(C.tip, 0, 0, -C.len - 0.38);
        const sb = mkB(pal);
        sb.cyl(L, 0.08, 0.095, 0.1, 8, 0, 0, -0.06, H, 0, 0);
        sb.gball(G, 1.6, 0.032, 0, 0, 0, -0.12);
        sn.add(sb.build(mat));
        movers.push({ node: sn, kind: 'slip' });
      } else {
        /* fortune-cookie cuff + two-tone fox brush + paper fortune slip mounted OUTSIDE the brush plume */
        tipB.torus('taco', 0.135, 0.032, 0, 0.01, -0.05, 0, 0, 0, 9);
        tipB.ball('crust', 0.22, 1, 0, 0.02, -0.25, 0.9, 0.9, 1.38);
        tipB.ball('cream', 0.16, 1, 0, 0.03, -0.52, 0.86, 0.86, 1.12);
        addTip();
        const sn = subNode(C.tip, 0.18, 0.14, -C.len - 0.06);
        const sb = mkB(pal);
        sb.box('cream', 0.085, 0.012, 0.26, 0.05, 0.02, -0.14, 0.16, -0.34, 0);
        sb.box('tomato', 0.045, 0.014, 0.16, 0.05, 0.022, -0.14, 0.16, -0.34, 0);
        sn.add(sb.build(mat));
        movers.push({ node: sn, kind: 'slip' });
      }
      break;
    }

    case 'tl_rudder': {
      gait = 'aquatic'; actKind = 'trim'; noKink = true;
      C = ch(4, 0.19, 0.115, 0.065, war ? 'P' : 'icing', war ? 'PD' : 'cream', [0.02, 0.04, 0.04, 0.02], 0.78,
        /* mid-segment candy twist bands perpendicular to segment axis so they hug cleanly */
        !war ? (b, i, zMid, _bl, rMid) => { b.torus(i % 2 ? 'icing' : 'butter', rMid * 1.1, 0.02, 0, 0, zMid, 0, 0, 0, 12); } : null, true);
      const rn = subNode(C.tip, 0, 0, -C.len);
      const rb = mkB(pal);
      if (!lite) rb.ball(war ? K : 'cream', 0.05, 0, 0, 0, 0);
      if (war) {
        rb.cbox('PD', 0.052, 0.4, 0.32, 0, 0.05, -0.2, 0.028);
        rb.cbox(W, 0.058, 0.32, 0.065, 0, 0.05, -0.33, 0.014);
        rb.gball(R, 2.0, 0.026, 0, 0, 0.26, -0.3);
      } else {
        /* candy-striped saltwater taffy steering blade */
        rb.rbox('icing', 0.062, 0.36, 0.32, 0, 0.03, -0.2, 0.038);
        rb.box('cream', 0.066, 0.1, 0.3, 0, 0.03, -0.2);
        rb.box('butter', 0.068, 0.048, 0.26, 0, 0.135, -0.19);
      }
      rn.add(rb.build(mat));
      movers.push({ node: rn, kind: 'vane' });
      break;
    }

    case 'tl_fan': {
      gait = 'aquatic'; actKind = 'kick'; noKink = true;
      C = ch(3, 0.18, 0.135, 0.105, war ? 'P' : 'tomato', war ? 'PD' : 'toast', [0.02, -0.03, -0.03], 0.68,
        !war ? (b, _i, zMid, bodyL, rMid) => { b.cbox('salmon', rMid * 1.95, 0.032, bodyL * 0.6, 0, rMid * 0.68, zMid, 0.015); } : null, true);
      if (!war) tipB.ball('butter', 0.075, 1, 0, 0.065, -0.01, 1.2, 0.55, 1.0);
      else tipB.gcyl(G, 1.8, 0.065, 0.08, 0.05, 8, 0, 0, -0.01, H, 0, 0);
      addTip(0.03);
      /* imbricated fan blades stepped in Y so adjacent uropods glide in distinct horizontal planes without clipping */
      for (let i = -2; i <= 2; i++) {
        const restY = -i * 0.27;
        const yStep = -Math.abs(i) * 0.044;
        const fn = subNode(C.tip, i * 0.06, yStep, -C.len - 0.045);
        fn.rotation.y = restY;
        const fb = mkB(pal);
        if (war) {
          fb.cbox(i % 2 ? 'PD' : 'P', 0.135, 0.034, 0.34, 0, 0, -0.19, 0.018);
          fb.box(W, 0.115, 0.038, 0.048, 0, 0, -0.33);
        } else {
          fb.rbox(i % 2 ? 'tomato' : 'salmon', 0.145, 0.034, 0.34, 0, 0, -0.19, 0.024);
          if (Math.abs(i) === 0) fb.ball('butter', 0.042, 0, 0, 0.03, -0.21, 1.1, 0.45, 1.3);
        }
        fn.add(fb.build(mat));
        movers.push({ node: fn, kind: 'fanBlade', side: i, rest: restY });
      }
      break;
    }

    case 'tl_stripe': {
      gait = 'feline'; actKind = 'slam'; noKink = true;
      C = ch(5, 0.19, 0.095, 0.072, war ? 'P' : 'taco', war ? K : 'meat', [0.02, 0.06, 0.08, 0.09, 0.07], 1,
        (b, i, zMid, bodyL, rMid) => {
          if (war && i === 2) b.box(W, rMid * 1.96, rMid * 1.96, Math.min(0.05, bodyL * 0.45), 0, 0, zMid);
          if (!war && i % 2 === 0) b.torus('lettuce', rMid * 1.1, 0.02, 0, 0, zMid, 0, 0, 0, 12);
        });
      if (war) {
        tipB.cyl('PD', 0.135, 0.135, 0.24, 8, 0, -0.02, -0.15, 0, 0, 0);
        tipB.cbox(L, 0.23, 0.055, 0.23, 0, -0.145, -0.15, 0.02);
        tipB.box(W, 0.21, 0.038, 0.21, 0, 0.095, -0.15);
      } else {
        /* loaded crunchy taco-shell slammer mace */
        tipB.rbox('taco', 0.21, 0.19, 0.26, 0, 0, -0.15, 0.065);
        tipB.ball('meat', 0.09, 1, 0, 0.065, -0.15, 0.9, 0.7, 1.25);
        tipB.ball('lettuce', 0.06, 0, -0.04, 0.115, -0.13);
        tipB.ball('tomato', 0.048, 0, 0.045, 0.115, -0.18);
      }
      addTip();
      break;
    }

    case 'tl_newt': {
      gait = 'aquatic'; actKind = 'mend';
      C = ch(6, 0.175, 0.105, 0.042, war ? 'PD' : 'noodle', war ? K : 'broth', [0.0, 0.03, 0.05, 0.06, 0.05, 0.03], 1.15,
        (b, i, zMid, bodyL, rMid) => {
          if (!war && i < 4) {
            for (const s of [-1, 1]) b.cyl('noodle', rMid * 0.38, rMid * 0.35, bodyL * 0.92, 6, s * rMid * 0.72, 0, zMid, H, 0, 0);
            if (i % 2 === 1) b.torus('lettuce', rMid * 1.1, 0.018, 0, 0, zMid, 0, 0, 0, 12);
          }
        }, true);
      if (war) {
        for (let i = 1; i <= 3; i++) {
          const yOff = (0.105 - i * 0.012) * 1.15 + 0.048;
          const pn = subNode(C.segs[i], 0, yOff, -0.088);
          const pb = mkB(pal);
          pb.gcyl(G, 2.0, 0.028, 0.028, 0.08, 6, 0, 0, 0, H, 0, 0);
          pb.torus(L, 0.034, 0.009, 0, 0, 0, 0, 0, 0, 6);
          pn.add(pb.build(mat));
          movers.push({ node: pn, kind: 'pulse', phase: i * 1.1 });
        }
      }
      const wn = subNode(C.tip, 0, 0, -C.len - 0.06);
      const wb = mkB(pal);
      if (war) {
        wb.cyl(L, 0.072, 0.072, 0.048, 8, 0, 0, -0.03, H, 0, 0);
        wb.gball(G, 2.2, 0.042, 0, 0, 0, -0.065);
      } else {
        /* spinning pink-swirl narutomaki fishcake medallion */
        wb.cyl('cream', 0.105, 0.105, 0.044, 10, 0, 0, -0.03, 0, 0, H);
        wb.torus('icing', 0.052, 0.016, 0, 0, -0.03, 0, H, 0, 8);
        wb.ball('broth', 0.032, 0, 0, -0.078, -0.06);
      }
      wn.add(wb.build(mat));
      movers.push({ node: wn, kind: 'spinZ' });
      break;
    }

    case 'tl_rattle': {
      gait = 'coil'; actKind = 'rattle';
      C = ch(5, 0.165, 0.085, 0.058, war ? 'P' : 'cream', war ? 'PD' : 'cake', [0.06, 0.11, 0.15, 0.16, 0.14], 1, null, true);
      const rn = subNode(C.tip, 0, 0, -C.len - 0.02);
      const rb = mkB(pal);
      if (!lite) rb.ball(war ? K : 'cake', 0.046, 0, 0, 0, 0);
      if (war) {
        for (let i = 0; i < 3; i++) {
          const r = 0.085 - i * 0.013, z = -0.085 - i * 0.09;
          rb.cyl('PD', r, r * 0.9, 0.07, 8, 0, 0, z, H, 0, 0);
          rb.torus(L, r * 1.05, 0.013, 0, 0, z, 0, 0, 0, 8);
        }
        rb.gball(G, 2.2, 0.038, 0, 0, 0, -0.175);
      } else {
        /* boba shaker cup dome packed with dark tapioca pearls & wide straw, inset clear of pivot */
        rb.cyl('cream', 0.096, 0.078, 0.2, 8, 0, 0, -0.145, H, 0, 0);
        rb.torus('icing', 0.102, 0.016, 0, 0, -0.055, 0, 0, 0, 10);
        for (let i = 0; i < 5; i++) {
          const a = i * 1.25;
          rb.ball('syrup', 0.038, 0, Math.cos(a) * 0.042, Math.sin(a) * 0.042, -0.1 - i * 0.03);
        }
        rb.cyl('icing', 0.026, 0.026, 0.15, 7, 0.02, 0.045, -0.28, H + 0.22, 0, 0);
      }
      rn.add(rb.build(mat));
      movers.push({ node: rn, kind: 'rattle' });
      break;
    }

    case 'tl_gecko': {
      gait = 'aquatic'; actKind = 'autotomy'; noKink = true;
      /* breakaway collar sits mid-seg[0] so seg[1] pivots & regrows cleanly without touching the ring */
      C = ch(5, [0.15, 0.17, 0.19, 0.17, 0.15], 0.09, 0.058, war ? 'P' : 'S', war ? 'PD' : 'SD', [0.02, 0.03, 0.04, 0.03, 0.02], 0.85,
        (b, i, zMid, bodyL, rMid) => {
          if (i === 0) b.torus(war ? W : 'tomato', rMid * 1.12, 0.02, 0, 0, zMid, 0, 0, 0, 12);
          if (i === 2) {
            if (war) {
              b.cbox('P', 0.26, 0.17, bodyL * 1.05, 0, 0, zMid, 0.035);
              b.gball(G, 2.0, 0.036, 0, 0, 0.095, zMid);
            } else {
              b.ball('S', 0.135, 1, 0, 0, zMid, 1.2, 0.82, 0.62);
              b.box('tomato', 0.055, 0.042, 0.055, -0.042, 0.105, zMid + 0.015, 0.1, 0.3, 0);
              b.box('lettuce', 0.052, 0.04, 0.052, 0.046, 0.105, zMid - 0.018, -0.1, 0.5, 0);
              b.box('cream', 0.044, 0.04, 0.044, 0.008, 0.112, zMid, 0, 0.2, 0);
            }
          }
        });
      if (war) {
        tipB.cone('PD', 0.07, 0.17, 6, 0, 0, -0.09, -H, 0, 0);
        tipB.gball(R, 2.0, 0.026, 0, 0, 0.038, -0.05);
      } else {
        tipB.cone('S', 0.075, 0.19, 7, 0, 0, -0.095, -H, 0, 0);
        tipB.box('tomato', 0.042, 0.038, 0.042, 0, 0.058, -0.04);
      }
      addTip();
      break;
    }

    case 'tl_axolotl': {
      gait = 'aquatic'; actKind = 'coolwake'; noKink = true;
      C = ch(5, 0.2, 0.115, 0.045, war ? 'PD' : 'avoD', war ? L : 'avo', [0.01, 0.02, 0.03, 0.02, 0.01], 1.12,
        (b, i, zMid, bodyL, rMid) => {
          const fh = 0.12 + Math.sin(((i + 0.5) / 5) * Math.PI) * 0.11;
          /* fin plates sized strictly to bodyL so adjacent segment fins never collide during S-wave */
          if (war) {
            b.cbox('P', 0.03, fh, bodyL * 0.92, 0, rMid * 0.72 + fh * 0.42, zMid, 0.01);
            b.gbox(G, 1.7, 0.02, fh * 0.52, bodyL * 0.78, 0, rMid * 0.72 + fh * 0.65, zMid);
            b.cbox('PD', 0.026, fh * 0.58, bodyL * 0.88, 0, -rMid * 0.62 - fh * 0.25, zMid, 0.01);
          } else {
            b.rbox('avo', 0.036, fh * 1.06, bodyL * 0.94, 0, rMid * 0.68 + fh * 0.44, zMid, 0.018);
            b.rbox('lettuce', 0.03, fh * 0.64, bodyL * 0.9, 0, -rMid * 0.62 - fh * 0.28, zMid, 0.016);
            if (i === 0) for (const s of [-1, 1]) b.cbox('icing', 0.11, 0.032, 0.045, s * 0.145, 0.055, zMid, 0.014, 0, s * 0.32, s * 0.22);
          }
        });
      if (war) tipB.cbox(L, 0.03, 0.2, 0.22, 0, 0.02, -0.12, 0.02);
      else tipB.cone('avo', 0.13, 0.26, 5, 0, 0.02, -0.14, -H, 0, 0);
      const tm = addTip();
      if (!war) tm.scale.x = 0.28;
      break;
    }

    case 'tl_viper': {
      gait = 'coil'; actKind = 'uncoil'; noKink = true;
      C = ch(6, 0.175, 0.08, 0.042, war ? K : 'avoD', war ? 'PD' : 'syrup',
        [0.07, 0.18, 0.16, 0.04, -0.1, -0.12], 1,
        !war ? (b, i, zMid, _bl, rMid) => { if (i % 2 === 0) b.torus('butter', rMid * 1.1, 0.017, 0, 0, zMid, 0, 0, 0, 12); } : null, true);
      const pn = subNode(C.tip, 0, 0, -C.len - 0.03);
      const pb = mkB(pal);
      if (war) {
        pb.cyl('PD', 0.056, 0.046, 0.15, 7, 0, 0, -0.09, H, 0, 0);
        pb.gcyl(G, 2.2, 0.04, 0.04, 0.09, 7, 0, 0.034, -0.09, H, 0, 0);
        pb.cyl(L, 0.015, 0.024, 0.15, 6, 0, 0, -0.22, H, 0, 0);
      } else {
        /* glass vinaigrette cruet bulb + cork collar + golden oil droplet, clear of C.tip */
        pb.ball('cream', 0.08, 1, 0, 0, -0.1, 0.95, 0.95, 1.25);
        pb.cyl('woodD', 0.04, 0.034, 0.055, 7, 0, 0, -0.205, H, 0, 0);
        pb.cyl('L', 0.017, 0.022, 0.095, 6, 0, 0.01, -0.265, H - 0.14, 0, 0);
        pb.ball('butter', 0.032, 0, 0, -0.02, -0.33, 0.9, 1.2, 0.9);
      }
      pn.add(pb.build(mat));
      movers.push({ node: pn, kind: 'pulse', phase: 0 });
      break;
    }

    case 'tl_prawn': {
      gait = 'aquatic'; actKind = 'kick'; noKink = true;
      C = ch(4, 0.17, 0.125, 0.082, war ? 'PD' : 'salmon', war ? K : 'tomato', [0.04, 0.05, 0.02, -0.04], 0.82,
        (b, i, zMid, _bl, rMid) => {
          if (!war) {
            b.torus('tomato', rMid * 1.1, 0.02, 0, 0, zMid, 0, 0, 0, 12);
            b.ball(K, 0.02, 0, (i % 2 ? 1 : -1) * 0.048, rMid * 0.85, zMid);
          }
        }, true);
      if (war) {
        tipB.cyl(K, 0.082, 0.098, 0.09, 8, 0, 0, -0.035, H, 0, 0);
        tipB.gcyl(G, 2.4, 0.06, 0.07, 0.04, 8, 0, 0, -0.075, H, 0, 0);
      } else {
        tipB.cone('avo', 0.08, 0.13, 5, 0, 0.085, -0.02, 0, 0, H);
      }
      addTip(0.02);
      /* imbricated 4-petal prawn fan stepped cleanly in Y so inner & outer petals never overlap */
      for (const i of [-1.5, -0.5, 0.5, 1.5]) {
        const restY = -i * 0.28;
        const yStep = Math.abs(i) > 1 ? -0.044 : 0;
        const fn = subNode(C.tip, i * 0.052, yStep, -C.len - 0.085);
        fn.rotation.y = restY;
        const fb = mkB(pal);
        if (war) {
          fb.cbox('P', 0.105, 0.032, 0.28, 0, 0, -0.16, 0.016);
          fb.box(L, 0.085, 0.036, 0.055, 0, 0, -0.27);
        } else {
          fb.rbox(Math.abs(i) > 1 ? 'tomato' : 'salmon', 0.115, 0.032, 0.3, 0, 0, -0.17, 0.022);
          fb.box('cream', 0.085, 0.034, 0.048, 0, 0, -0.29);
        }
        fn.add(fb.build(mat));
        movers.push({ node: fn, kind: 'fanBlade', side: i, rest: restY });
      }
      break;
    }

    case 'tl_kelp': {
      gait = 'aquatic'; actKind = 'static';
      C = ch(3, 0.175, 0.105, 0.078, war ? K : 'nori', war ? 'PD' : 'lettuce', [0.04, 0.05, 0.03], 1, null, true);
      if (war) {
        tipB.cbox('PD', 0.24, 0.13, 0.12, 0, 0, -0.06, 0.028);
        tipB.box(W, 0.22, 0.038, 0.05, 0, 0.055, -0.06);
      } else {
        tipB.ball('nori', 0.088, 1, 0, 0, -0.06, 1.35, 0.95, 0.85);
        tipB.torus('nori', 0.1, 0.034, 0, 0, -0.055, 0, 0, 0, 12);
      }
      addTip(0.02);
      /* 3 ribbons separated in X and 3 distinct Y planes behind the knot so they undulate without crossing */
      for (let s = -1; s <= 1; s++) {
        const fn = subNode(C.tip, s * 0.11, s * 0.068, -C.len - 0.105);
        const fb = mkB(pal);
        const l = s === 0 ? 0.58 : 0.48;
        if (war) {
          fb.cyl(K, 0.02, 0.03, l, 6, 0, 0, -l / 2 - 0.02, H, 0, 0);
          fb.cyl(L, 0.026, 0.026, 0.075, 6, 0, 0, -l * 0.55 - 0.02, H, 0, 0);
          fb.gball(G, 2.2, 0.032, 0, 0, 0, -l - 0.02);
        } else {
          fb.rbox(s === 0 ? 'lettuce' : 'nori', 0.082, 0.024, l, 0, 0, -l / 2 - 0.02, 0.018, 0, 0, s * 0.22);
          fb.ball('seed', 0.022, 0, 0, 0.02, -l * 0.45 - 0.02);
          fb.gball(G, 1.5, 0.028, 0, 0, 0.02, -l * 0.88 - 0.02);
        }
        fn.add(fb.build(mat));
        movers.push({ node: fn, kind: 'frond', side: s, phase: s * 0.35 });
      }
      break;
    }

    case 'tl_club': {
      gait = 'heavy'; actKind = 'flail'; noKink = true;
      C = ch(4, 0.2, 0.085, 0.065, war ? K : 'wood', war ? L : 'bun', [-0.02, 0.02, 0.06, 0.08]);
      if (war) {
        tipB.ball('PD', 0.2, 1, 0, 0, -0.2);
        tipB.torus(W, 0.212, 0.024, 0, 0, -0.2, 0, 0, 0, 10);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          tipB.cbox(L, 0.055, 0.055, 0.085, Math.cos(a) * 0.195, Math.sin(a) * 0.195, -0.2, 0.014, 0, 0, a);
        }
      } else {
        /* plump pleated sesame soup-dumpling mace ball */
        tipB.ball('bun', 0.21, 1, 0, 0, -0.2, 1.04, 0.92, 1.04);
        tipB.torus('syrup', 0.215, 0.022, 0, -0.02, -0.2, H, 0, 0, 10);
        tipB.cone('bun', 0.085, 0.085, 7, 0, 0.19, -0.2);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          tipB.box('seed', 0.038, 0.02, 0.024, Math.cos(a) * 0.14, 0.15, -0.2 + Math.sin(a) * 0.14, 0, a, 0);
        }
      }
      addTip();
      break;
    }

    case 'tl_quill': {
      gait = 'heavy'; actKind = 'bristle'; noKink = true;
      C = ch(3, 0.18, 0.12, 0.1, war ? 'PD' : 'tomato', war ? K : 'cream', [0.05, 0.09, 0.07], 1, null, true);
      if (war) {
        tipB.cbox('PD', 0.34, 0.16, 0.2, 0, 0, -0.1, 0.035);
        tipB.box(W, 0.32, 0.038, 0.055, 0, 0.072, -0.05);
      } else {
        /* striped cinema popcorn tub mount ending cleanly at z = -0.20 */
        tipB.cyl('tomato', 0.155, 0.125, 0.2, 8, 0, 0.01, -0.1, H, 0, 0);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          tipB.box('cream', 0.045, 0.036, 0.185, Math.cos(a) * 0.132, 0.01 + Math.sin(a) * 0.132, -0.1);
        }
      }
      addTip(0.02);
      /* 5 quills seated on the open rear face (-0.21) in an arched radial fan so they never touch tub or each other */
      for (let i = -2; i <= 2; i++) {
        const qn = subNode(C.tip, i * 0.088, 0.02 + (2 - Math.abs(i)) * 0.034, -C.len - 0.21);
        const restX = 0.14 + (2 - Math.abs(i)) * 0.04, restY = -i * 0.28;
        qn.rotation.set(restX, restY, 0);
        const qb = mkB(pal);
        if (war) {
          qb.cbox('P', 0.044, 0.044, 0.32, 0, 0, -0.18, 0.014);
          qb.cone(L, 0.028, 0.11, 5, 0, 0, -0.38, -H, 0, 0);
          qb.gball(R, 1.8, 0.02, 0, 0, 0.022, -0.32);
        } else {
          qb.cone('crust', 0.038, 0.26, 6, 0, 0, -0.21, -H, 0, 0);
          qb.ball('cream', 0.048, 1, 0, 0.015, -0.075);
          qb.ball('butter', 0.04, 0, 0.012, 0.03, -0.135);
        }
        qn.add(qb.build(mat));
        movers.push({ node: qn, kind: 'quill', side: i, restX, restY });
      }
      break;
    }

    case 'tl_weight': {
      gait = 'heavy'; actKind = 'ballast'; noKink = true;
      C = ch(2, 0.18, 0.065, 0.06, war ? K : 'wood', null, [0.02, -0.05]);
      if (war) {
        tipB.cbox('PD', 0.36, 0.26, 0.32, 0, -0.05, -0.19, 0.045);
        tipB.box(W, 0.37, 0.05, 0.33, 0, -0.05, -0.19);
        tipB.torus(L, 0.085, 0.022, 0, 0.115, -0.18, 0, 0, 0, 8);
      } else {
        /* plump tied baker's flour sack with red mill stripe */
        tipB.rbox('bun', 0.35, 0.27, 0.32, 0, -0.05, -0.2, 0.085);
        tipB.box('tomato', 0.36, 0.042, 0.19, 0, -0.05, -0.2);
        tipB.torus('woodD', 0.09, 0.024, 0, 0.105, -0.17, H, 0, 0, 8);
        tipB.cone('bun', 0.085, 0.075, 7, 0, 0.15, -0.17);
      }
      addTip();
      break;
    }

    case 'tl_boom': {
      gait = 'feline'; actKind = 'spotter'; noKink = true;
      C = ch(4, 0.21, 0.045, 0.028, war ? K : 'wood', war ? L : 'woodD', [0.07, 0.13, 0.13, 0.09]);
      /* vertical riser pin lifting the spinning dish/weather-vane cleanly above C.tip */
      tipB.cyl(war ? K : 'woodD', 0.022, 0.028, 0.12, 6, 0, 0.06, -0.02);
      addTip();
      const vn = subNode(C.tip, 0, 0.15, -C.len - 0.02);
      const vb = mkB(pal);
      if (war) {
        vb.cyl('PD', 0.15, 0.048, 0.065, 10, 0, 0.045, 0, 0.48, 0, 0);
        vb.gball(G, 2.4, 0.038, 0, 0, 0.1, 0.02);
        vb.box(L, 0.3, 0.018, 0.018, 0, -0.01, 0);
        vb.box(L, 0.018, 0.018, 0.3, 0, -0.01, 0);
      } else {
        vb.box('woodD', 0.28, 0.02, 0.02, 0, 0, 0);
        vb.box('woodD', 0.02, 0.02, 0.28, 0, 0, 0);
        vb.cbox('butter', 0.028, 0.13, 0.26, 0, 0.085, 0, 0.014);
        vb.cone('tomato', 0.042, 0.085, 5, 0, 0.17, 0.035, 0.3, 0, 0);
      }
      vn.add(vb.build(mat));
      movers.push({ node: vn, kind: 'vaneSpin' });
      break;
    }

    case 'tl_hook': {
      gait = 'heavy'; actKind = 'salvage'; noKink = true;
      C = ch(3, 0.19, 0.058, 0.045, war ? K : 'wood', war ? 'PD' : 'woodD', [0.05, 0.03, -0.05], 1,
        war ? (b, i, zMid, bodyL) => { if (i === 1) b.box(W, 0.105, 0.105, Math.min(0.06, bodyL * 0.5), 0, 0, zMid); } : null, true);
      /* clevis ball at -C.len; swinging hook geometry stays strictly below/behind pivot so it never touches seg[2] */
      const hn = subNode(C.tip, 0, -0.02, -C.len - 0.03);
      const hb = mkB(pal);
      if (!lite) hb.ball(war ? K : 'pot', 0.038, 0, 0, 0, 0);
      if (war) {
        hb.cbox('PD', 0.1, 0.09, 0.1, 0, -0.06, -0.05, 0.018);
        hb.torus(L, 0.11, 0.028, 0, -0.2, -0.07, 0, H, 0, 10);
        hb.box(W, 0.026, 0.085, 0.026, 0, -0.16, -0.155, 0.45, 0, 0);
      } else {
        hb.cyl('pot', 0.02, 0.02, 0.08, 6, 0, -0.05, -0.02);
        hb.torus('pot', 0.095, 0.024, 0, -0.17, -0.05, 0, H, 0, 10);
        hb.ball('cream', 0.058, 1, 0, -0.18, -0.05, 0.9, 1.12, 0.9);
      }
      hn.add(hb.build(mat));
      movers.push({ node: hn, kind: 'swing' });
      break;
    }

    case 'tl_sting': {
      gait = 'coil'; actKind = 'turret'; noKink = true;
      C = ch(4, 0.19, 0.09, 0.068, war ? 'PD' : 'wood', war ? K : 'woodD', [0.12, 0.22, 0.24, 0.2], 1, null, true);
      /* elevated spherical gimbal pedestal on C.tip so turret housing clears seg[3] across full yaw/pitch */
      tipB.cyl(war ? K : 'woodD', 0.042, 0.052, 0.1, 7, 0, 0.05, -0.01);
      tipB.ball(war ? L : 'wood', 0.055, 1, 0, 0.11, -0.01);
      addTip(0.02);

      const tn = subNode(C.tip, 0, 0.16, -C.len + 0.01);
      tn.rotation.x = -0.78;
      const tb = mkB(pal);
      /* barrel recoil node sits strictly forward (-z) of turret receiver (-0.17) so recoil never penetrates receiver */
      const bn = subNode(tn, 0, 0.08, -0.18);
      const bb = mkB(pal);
      if (war) {
        tb.cbox('P', 0.2, 0.15, 0.22, 0, 0.095, -0.04, 0.035);
        tb.cyl('PD', 0.078, 0.078, 0.09, 8, 0.12, 0.085, -0.03, 0, 0, H);
        tb.box(W, 0.035, 0.078, 0.078, 0.155, 0.085, -0.03);
        tb.gball(G, 2.4, 0.034, 0, -0.045, 0.185, -0.11);
        bb.cbox(L, 0.12, 0.065, 0.09, 0, 0, -0.05, 0.016);
        for (const s of [-1, 1]) bb.cyl(K, 0.026, 0.028, 0.24, 6, s * 0.042, 0, -0.19, H, 0, 0);
      } else {
        /* turned wooden pepper-mill turret sitting cleanly atop gimbal + top crank + front pepper spout */
        tb.cyl('woodD', 0.1, 0.115, 0.22, 9, 0, 0.12, -0.03);
        tb.torus('L', 0.112, 0.018, 0, 0.21, -0.03, H, 0, 0, 9);
        tb.ball('tomato', 0.048, 0, 0, 0.265, -0.03);
        const kn = subNode(tn, 0, 0.325, -0.03);
        const kb = mkB(pal);
        kb.box('L', 0.2, 0.02, 0.032, 0, 0, 0);
        kb.ball('L', 0.024, 0, 0.09, 0.026, 0);
        kn.add(kb.build(mat));
        movers.push({ node: kn, kind: 'vaneSpin' });
        bb.cyl('pot', 0.045, 0.058, 0.18, 8, 0, 0, -0.09, H, 0, 0);
      }
      tn.add(tb.build(mat));
      bn.add(bb.build(mat));
      movers.push({ node: tn, kind: 'turret', baseX: -0.78 });
      movers.push({ node: bn, kind: 'recoil' });
      break;
    }

    case 'tl_piping': {
      gait = 'heavy'; actKind = 'pump'; noKink = true;
      C = ch(2, 0.17, 0.095, 0.082, war ? K : 'wood', null, [0.02, -0.03], 1, null, true);
      const pn = subNode(C.tip, 0, 0, -C.len - 0.03);
      const pb = mkB(pal);
      if (war) {
        pb.cbox('PD', 0.28, 0.22, 0.28, 0, 0.02, -0.17, 0.038);
        pb.box(W, 0.26, 0.042, 0.055, 0, 0.12, -0.26);
        pb.cbox(L, 0.16, 0.11, 0.14, 0, -0.05, -0.34, 0.018, -0.28, 0, 0);
        pb.gball(R, 2.0, 0.026, 0, 0, 0.14, -0.13);
      } else {
        /* pastry piping bag starting at z = -0.03 with ribbon ring sized cleanly outside the cone wall */
        pb.cone('cream', 0.155, 0.34, 9, 0, 0.01, -0.2, -H, 0, 0);
        pb.torus('tomato', 0.158, 0.024, 0, 0.01, -0.075, 0, 0, 0, 9);
        pb.cone('L', 0.05, 0.12, 6, 0, 0.01, -0.4, -H, 0, 0);
        pb.ball('icing', 0.038, 0, 0, 0.01, -0.475);
      }
      pn.add(pb.build(mat));
      movers.push({ node: pn, kind: 'pump' });
      break;
    }

    default: {
      const ex = buildExoticTail(id, pal, mat, war, lite, ch, subNode, mkB, movers);
      if (!ex) return null;
      C = ex.C; gait = ex.gait; actKind = ex.actKind; noKink = ex.noKink;
      break;
    }
  }

  /* hull socket collar: spans z = -0.025..+0.085 with centered socket ball at z = -0.045 */
  const cb = mkB(pal);
  cb.cyl(war ? K : 'woodD', 0.16, 0.2, 0.11, lite ? 6 : 8, 0, 0, 0.03, H, 0, 0);
  if (!lite) {
    cb.ball(war ? K : 'wood', 0.068, 1, 0, 0, -0.045);
    if (war) {
      cb.torus(L, 0.178, 0.02, 0, 0, -0.012, 0, 0, 0, 12);
      for (const s of [-1, 1]) cb.cyl(L, 0.02, 0.02, 0.028, 6, s * 0.15, 0.08, 0.02, H, 0, 0);
    } else {
      cb.torus('SL', 0.178, 0.019, 0, 0, -0.012, 0, 0, 0, 12);
    }
  }
  const collar = cb.build(mat);
  if (!lite) collar.name = 'tailCollar';
  C.root.add(collar);
  C.root.name = 'tail';
  const segsOut = lite ? [C.segs[0]] : C.segs;

  return {
    root: C.root,
    collar: lite ? null : collar,
    segs: segsOut,
    tip: lite ? null : C.tip,
    len: C.len,
    movers: lite ? [] : movers,
    lite,
    gait,
    actKind,
    noKink,
    part: p,
    rest: segsOut.map((s) => s.rotation.x),
  };
}
