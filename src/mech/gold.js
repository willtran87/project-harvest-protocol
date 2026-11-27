// Hand-authored reference frames, and the moving sub-parts of back units.
//   backMotion  splits a pack into parts that actuate: blast doors and a recoil piston on launchers, fins and louvres on
//               thrusters and coolers, a turning dish and a bellows on support units. Brackets are merged into the pack; only
//               the moving pieces are their own nodes (the rig holds them, so they are never merged away).
//   backDrive   moves those parts each frame from what the pack is doing.
//   goldFrame   the gold-standard sets (starter tortoise, mochi mammoth, the berry grunt): part-specific layers authored on
//               top of the standard ones in detail.js, as the bar the rest of the catalogue is measured against.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { sampleCloud, surface, band, plates, fuse, ringOf, DETAIL } from './detail.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const LAUNCH = new Set(['missile', 'mortar', 'barrage', 'mines', 'sentry', 'drone', 'wing', 'decoy', 'taunt']);
const THRUST = new Set(['boost', 'blink', 'over', 'ventburst', 'cool', 'pulse', 'chrono']);

// furthest point of a cloud along an axis (sign +1/-1) among points within r of (c1, c2) on the other two axes
function ext(P, axis, sign, c1, c2, r) {
  const i1 = (axis + 1) % 3, i2 = (axis + 2) % 3; let v;
  for (let i = 0; i < P.length; i += 3) { if ((P[i + i1] - c1) ** 2 + (P[i + i2] - c2) ** 2 > r * r) continue; const q = P[i + axis]; if (v === undefined || (sign > 0 ? q > v : q < v)) v = q; }
  return v;
}
const mover = (U, b, mat, x, y, z, type, extra) => { const n = new THREE.Object3D(); n.position.set(x, y, z); n.userData.moving = true; n.add(b.build(mat)); U.group.add(n); return { node: n, type, x, y, z, ...extra }; };

export function backMotion(U, id, kind, pal, mat) {
  if (!DETAIL.on || !U || !U.group || !U.group.children.length || kind === 'none') return [];
  const war = !!Theme.idx, out = [];
  try {
    const pc = sampleCloud([U.group], U.group, 0.06), P = pc.P; if (P.length < 30) return out;
    const cx = (pc.min[0] + pc.max[0]) / 2, cz = (pc.min[2] + pc.max[2]) / 2, y0 = pc.min[1], y1 = pc.max[1], ym = y0 + (y1 - y0) * 0.55, hw = (pc.max[0] - pc.min[0]) / 2, hd = (pc.max[2] - pc.min[2]) / 2;
    const st = new Builder(pal); st.ao = 0.1; // brackets and sleeves: merged into the pack itself
    const K = war ? 'K' : 'woodD', L = war ? 'L' : 'butter', A = war ? 'PD' : 'cream', B = war ? 'B' : 'tomato';
    const cls = LAUNCH.has(kind) ? 'launch' : THRUST.has(kind) ? 'thrust' : 'support';
    if (cls === 'launch') {
      // two blast doors over the top, hinged along their outer edges
      const dw = Math.min(0.3, hw * 0.62), dd = Math.min(0.5, Math.max(0.24, hd * 1.2));
      for (const s of [1, -1]) {
        const hx = cx + s * dw, ty = Math.max(pc.topW(hx, cz, 0.1, y1), pc.topW(cx + s * dw * 0.4, cz, 0.1, y1)) + 0.03;
        st.cyl(K, 0.03, 0.03, dd * 0.9, 5, hx, ty, cz, H);                                         // the hinge pin, fixed
        st.box(K, 0.05, Math.max(0.06, ty - (pc.top(hx, cz, 0.06) ?? ty) + 0.08), 0.08, hx, ty - 0.04, cz); // and its post down into the pack
        const d = new Builder(pal); d.ao = 0.1;
        d.cbox(A, dw, 0.04, dd, -s * dw / 2, 0.01, 0, 0.012); d.box(B, dw * 0.7, 0.012, 0.05, -s * dw / 2, 0.035, dd * 0.3); d.box(L, 0.05, 0.03, 0.05, -s * (dw - 0.05), 0.04, 0);
        if (!war) d.ball(L, 0.045, 0, -s * dw * 0.5, 0.06, -dd * 0.2);
        out.push(mover(U, d, mat, hx, ty, cz, 'door', { side: s }));
      }
      // a recoil piston out of the rear: the sleeve is fixed, the rod and its cap slide
      const rz = pc.front(cx, y0 + (y1 - y0) * 0.3, 0.16, true) ?? pc.min[2], py = y0 + (y1 - y0) * 0.3;
      st.tube(K, 0.06, 0.16, 8, cx, py, rz + 0.02);
      const r = new Builder(pal); r.ao = 0.1; r.tube(L, 0.035, 0.2, 6, 0, 0, -0.02); r.tube(A, 0.07, 0.05, 8, 0, 0, -0.13); if (!war) r.ball(B, 0.06, 0, 0, 0, -0.17);
      out.push(mover(U, r, mat, cx, py, rz - 0.03, 'piston', {}));
    } else if (cls === 'thrust') {
      // a fin each side that flares when the unit works, and a louvre across the top that opens with heat
      const fy = y0 + (y1 - y0) * 0.5, fh = Math.min(0.5, (y1 - y0) * 0.5), fl = Math.min(0.44, Math.max(0.26, hd * 1.3));
      for (const s of [1, -1]) {
        const sx = ext(P, 0, s, fy, cz, 0.16) ?? cx + s * hw;
        st.cyl(K, 0.028, 0.028, fh * 0.9, 5, sx, fy, cz + 0.02);                                   // hinge post, fixed
        st.box(K, 0.1, 0.06, 0.06, sx - s * 0.04, fy, cz + 0.02);
        const f = new Builder(pal); f.ao = 0.1;
        f.cbox(A, 0.035, fh, fl, s * 0.02, 0, -fl / 2, 0.012); f.box(B, 0.04, fh * 0.2, fl * 0.8, s * 0.022, fh * 0.3, -fl / 2); f.box(L, 0.045, 0.04, 0.04, s * 0.02, -fh * 0.3, -fl + 0.05);
        out.push(mover(U, f, mat, sx, fy, cz + 0.02, 'fin', { side: s }));
      }
      const ty = pc.topW(cx, cz, 0.12, y1) + 0.02, lw = Math.min(0.4, hw * 1.2);
      st.box(K, lw + 0.06, 0.03, 0.04, cx, ty, cz + 0.07);
      const v = new Builder(pal); v.ao = 0.1; for (let i = 0; i < 3; i++) v.box(i === 1 ? B : A, lw, 0.016, 0.07, 0, 0.02 + i * 0.002, -0.04 - i * 0.075, 0.25); v.box(L, 0.03, 0.03, 0.2, lw / 2, 0.02, -0.1);
      out.push(mover(U, v, mat, cx, ty + 0.01, cz + 0.07, 'louvre', {}));
    } else {
      // a dish on a mast that keeps turning, and a bellows on the side that pumps when the unit is used
      const tx = cx + Math.min(0.2, hw * 0.5), ty = pc.topW(tx, cz, 0.08, y1);
      st.cyl(K, 0.022, 0.03, 0.26, 5, tx, ty + 0.1, cz); st.box(L, 0.06, 0.04, 0.06, tx, ty + 0.01, cz);
      const d = new Builder(pal); d.ao = 0.1;
      if (war) { d.lathe(A, [[0, 0], [0.1, 0.02], [0.16, 0.08], [0.17, 0.1], [0, 0.04]], 8, 0, 0.02, 0.02, H * 0.72); d.cyl(L, 0.012, 0.012, 0.14, 4, 0, 0.1, 0.1, H * 0.72); d.box(B, 0.03, 0.03, 0.03, 0, 0.15, 0.16); }
      else { for (let i = 0; i < 4; i++) d.box(i % 2 ? B : A, 0.16, 0.1, 0.014, Math.cos(i * H) * 0.09, 0.08 + Math.sin(i * H) * 0.09, 0.03, 0, 0, i * H + 0.5); d.ball(L, 0.04, 0, 0, 0.08, 0.05); }
      out.push(mover(U, d, mat, tx, ty + 0.22, cz, 'dish', {}));
      const s = -1, by = y0 + (y1 - y0) * 0.42, sx = ext(P, 0, s, by, cz, 0.16) ?? cx + s * hw;
      st.cyl(K, 0.07, 0.07, 0.04, 8, sx + s * 0.03, by - 0.11, cz, 0, 0, 0); st.box(K, 0.1, 0.05, 0.06, sx, by - 0.11, cz);
      const p = new Builder(pal); p.ao = 0.1; for (let i = 0; i < 4; i++) p.cyl(i % 2 ? A : B, 0.06 - (i % 2) * 0.012, 0.06 - (i % 2) * 0.012, 0.05, 8, 0, 0.025 + i * 0.05, 0); p.cyl(L, 0.07, 0.07, 0.03, 8, 0, 0.215, 0);
      out.push(mover(U, p, mat, sx + s * 0.03, by - 0.09, cz, 'pump', {}));
    }
    fuse(U.group, st, mat, (o) => !!(o.userData && o.userData.moving));
  } catch (e) { /* a pack without moving parts still works */ }
  return out;
}

const dmp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// u: the back entry on the frame ({ movers, k, pop, elev }); st: { time, dt, skate, speed, heat, venting, power }
export function backDrive(u, st) {
  const mv = u.movers; if (!mv || !mv.length) return;
  const { time, dt } = st, use = Math.min(1, u.k * 1.6 + u.pop), work = Math.max(use, u.elev || 0);
  for (const m of mv) {
    const n = m.node;
    switch (m.type) {
      case 'door': m.v = dmp(m.v || 0, Math.max(u.elev || 0, use > 0.08 ? 1 : 0), work > (m.v || 0) ? 18 : 3.2, dt); n.rotation.z = -m.side * (m.v * 1.25 + Math.sin(time * 31 + m.side) * 0.02 * use) * st.power; break;
      case 'piston': m.v = dmp(m.v || 0, use, use > (m.v || 0) ? 40 : 5, dt); n.position.z = m.z + m.v * 0.11 - (u.elev || 0) * 0.04; break;
      case 'fin': { const t = Math.max(st.skate ? 1 : 0, use, st.venting ? 0.8 : 0, Math.min(0.5, st.speed * 0.035)); m.v = dmp(m.v || 0, t, t > (m.v || 0) ? 14 : 3, dt); n.rotation.y = -m.side * (0.12 + m.v * 0.75 + Math.sin(time * 1.4 + m.side) * 0.035 * (1 - m.v)) * st.power; break; }
      case 'louvre': { const t = Math.max(st.venting ? 1 : 0, Math.min(1, st.heat * 1.2), use); m.v = dmp(m.v || 0, t, 8, dt); n.rotation.x = -m.v * 0.75 - Math.sin(time * 33) * 0.03 * (st.venting ? 1 : 0); break; }
      case 'dish': m.a = (m.a || 0) + dt * (1.1 + use * 9) * st.power; n.rotation.y = m.a; n.rotation.x = -use * 0.35; break;
      case 'pump': { m.ph = (m.ph || 0) + dt * (1.6 + use * 16) * st.power; const k = 1 + Math.sin(m.ph) * (0.1 + use * 0.2); n.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k)); break; }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Gold-standard frames.
export function goldFrame(m, pal, mat, bodyCloud) {
  if (!DETAIL.on) return;
  const lo = m.loadout, war = !!Theme.idx;
  const nb = () => { const b = new Builder(pal); b.ao = 0.12; return b; };
  const safe = (fn) => { try { fn(); } catch (e) { /* decoration only */ } };
  const G = GOLD;
  if (G.core[lo.core]) safe(() => { const C = m.core.group, S = surface(C), b = nb(); G.core[lo.core](b, S, m, war); fuse(C, b, mat); });
  if (G.head[lo.head]) safe(() => { const Hd = m.head.group, stop = (o) => o.name === 'tierCrest' || m.eyes.some((e) => e.n === o) || (m.mouths || []).includes(o), S = surface(Hd, stop), b = nb(); G.head[lo.head](b, S, m, war); fuse(Hd, b, mat, stop); });
  if (!m.useTiers) return; // hostiles carry the body layer only: there are a dozen of them on screen
  if (G.legs[lo.legs] && m.walker) for (const leg of m.walker.legs) safe(() => { G.legs[lo.legs](leg, m, war, nb, mat); });
  if (G.arms[lo.arms]) for (const a of m.arms) safe(() => { G.arms[lo.arms](a, m, war, nb, mat); });
}

// ---- shared pieces the gold sets are composed from ----
// a strap or cloth over the top of a body (round the z axis), from one flank to the other, with whatever hangs from its ends
function saddle(b, S, z, o) { return band(S, b, 2, z, { n: 22, tol: 0.09, cap: 1.25, arc: [0.35, Math.PI - 0.35], ...o }); }
// plates down the front of a limb segment (a greave or vambrace), laid like roof tiles
function greave(b, S, o) { return plates(S, b, { n: 1, rows: 3, w: 0.24, h: 0.15, th: 0.034, ...o }); }
// the furthest point out to each side of a head: where the ears end
function earTips(S) { const out = [null, null]; for (let i = 0; i < S.V.length; i += 4) { const x = S.V[i]; if (!out[0] || x > out[0][0]) out[0] = [x, S.V[i + 1], S.V[i + 2]]; if (!out[1] || x < out[1][0]) out[1] = [x, S.V[i + 1], S.V[i + 2]]; } return out; }

const GOLD = {
  core: {
    // Mochi mammoth: a parade saddle-cloth over the dome in the market; a howdah strap, tassets and flank shingles in the war layer.
    core_mammoth: (b, S, m, war) => {
      const zc = (S.min[2] + S.max[2]) / 2, top = S.max[1], h = S.max[1] - S.min[1];
      if (war) {
        saddle(b, S, zc - 0.08, { w: 0.34, th: 0.04, col: 'B', edge: 'L', studs: { col: 'L', every: 2, s: 0.04 } });
        saddle(b, S, zc + 0.3, { w: 0.07, th: 0.03, col: 'K', buckle: { at: Math.PI / 2, col: 'L' }, studs: { col: 'L', every: 3 } });
        plates(S, b, { n: 6, seed: 'mam', w: 0.32, h: 0.18, th: 0.036, rows: 3, col: 'PD', col2: 'P', bolt: 'L', keep: (p, n) => Math.abs(n.x) > 0.45 && Math.abs(n.y) < 0.55 && p.y > S.min[1] + h * 0.3 && p.y < top - h * 0.2 });
      } else {
        saddle(b, S, zc - 0.1, { w: 0.5, th: 0.03, col: 'tomato', edge: 'butter' });
        saddle(b, S, zc - 0.1, { w: 0.2, th: 0.034, col: 'cream', lift: 0.012, studs: { col: 'butter', every: 2, s: 0.05 } });
        saddle(b, S, zc + 0.34, { w: 0.05, th: 0.026, col: 'woodD', bow: { at: Math.PI / 2 - 0.5, col: 'butter', s: 0.1 } });
      }
    },
    // The starter tortoise: the frame every player sees first.
    core_std: (b, S, m, war) => {
      const zc = (S.min[2] + S.max[2]) / 2, h = S.max[1] - S.min[1];
      if (war) {
        saddle(b, S, zc - 0.25, { w: 0.09, th: 0.034, col: 'K', buckle: { at: Math.PI / 2 + 0.5, col: 'L' }, studs: { col: 'L', every: 2 } });
        plates(S, b, { n: 5, seed: 'tort', w: 0.3, h: 0.17, th: 0.036, rows: 3, col: 'PD', col2: 'P', bolt: 'L', keep: (p, n) => Math.abs(n.x) > 0.5 && Math.abs(n.y) < 0.5 && p.y > S.min[1] + h * 0.25 });
        plates(S, b, { n: 2, seed: 'tortb', w: 0.34, h: 0.18, th: 0.036, rows: 2, col: 'P', col2: 'PD', bolt: 'L', keep: (p, n) => n.z < -0.6 && Math.abs(n.y) < 0.5 });
      } else {
        saddle(b, S, zc - 0.3, { w: 0.045, th: 0.024, col: 'woodD', bow: { at: Math.PI / 2 + 0.6, col: 'tomato', knot: 'butter', s: 0.11 } }); // twine round the sandwich
        saddle(b, S, zc + 0.24, { w: 0.045, th: 0.024, col: 'woodD' });
      }
    },
    // The berry grunt: the most common hostile.
    core_berry: (b, S, m, war) => {
      const zc = (S.min[2] + S.max[2]) / 2, h = S.max[1] - S.min[1];
      if (war) {
        saddle(b, S, zc - 0.1, { w: 0.08, th: 0.032, col: 'K', buckle: { at: Math.PI / 2, col: 'L' }, studs: { col: 'L', every: 2 } });
        plates(S, b, { n: m.useTiers ? 4 : 2, seed: 'berry', w: 0.28, h: 0.16, th: 0.034, rows: 3, col: 'PD', col2: 'P', bolt: 'L', keep: (p, n) => Math.abs(n.x) > 0.5 && Math.abs(n.y) < 0.5 && p.y > S.min[1] + h * 0.3 });
      } else if (!m.sleeper) saddle(b, S, zc - 0.1, { w: 0.07, th: 0.026, col: 'cream', edge: 'tomato', bow: { at: Math.PI / 2 + 0.5, col: 'tomato', s: 0.1 } });
    },
  },
  head: {
    head_mammoth: (b, S, m, war) => {
      const top = S.max[1], h = S.max[1] - S.min[1];
      // a brow plate with a jewel, and a ring through each ear
      plates(S, b, { n: 1, seed: 'brow', w: 0.26, h: 0.14, th: 0.03, rows: 2, col: war ? 'PD' : 'tomato', col2: war ? 'B' : 'butter', bolt: war ? 'L' : 'butter', patch: !war, keep: (p, n) => n.z > 0.45 && n.y > -0.1 && Math.abs(p.x) < 0.1 && p.y > top - h * 0.42 && p.y < top - h * 0.12 });
      for (const t of earTips(S)) if (t) { const sx = Math.sign(t[0]); b.torus(war ? 'L' : 'butter', 0.07, 0.018, t[0] - sx * 0.06, t[1] - 0.1, t[2], 0, Math.PI / 2, 0, 8); if (!war) b.ball('tomato', 0.04, 0, t[0] - sx * 0.06, t[1] - 0.2, t[2]); }
    },
    head_std: (b, S, m, war) => {
      const top = S.max[1], h = S.max[1] - S.min[1];
      if (war) plates(S, b, { n: 2, seed: 'tb', w: 0.2, h: 0.12, th: 0.03, rows: 2, col: 'PD', col2: 'P', bolt: 'L', keep: (p, n) => n.y > 0.45 && n.z < 0.5 && p.y > top - h * 0.35 });
    },
    head_radar: (b, S, m, war) => {
      const top = S.max[1], h = S.max[1] - S.min[1];
      if (war) plates(S, b, { n: 2, seed: 'rd', w: 0.2, h: 0.12, th: 0.03, rows: 2, col: 'PD', col2: 'P', bolt: 'L', keep: (p, n) => Math.abs(n.x) > 0.5 && Math.abs(n.y) < 0.6 && p.y > top - h * 0.6 });
    },
  },
  legs: {
    // pillar legs: a knee cop, tiled greaves down the shin, and an anklet (bells in the market, spikes in the war layer)
    legs_pillar: (leg, m, war, nb, mat) => {
      const L1 = leg.L1 / (leg.fk || 1), L2 = leg.L2 / (leg.fk || 1);
      { const S = surface(leg.lower), b = nb();
        if (war) greave(b, S, { seed: 'pg' + leg.i, w: 0.3, h: 0.17, rows: 3, col: 'PD', col2: 'P', bolt: 'L', keep: (p, n) => n.z > 0.6 && p.y < -L2 * 0.3 && p.y > -L2 * 0.6 });
        band(S, b, 1, -L2 * 0.6, { n: 14, w: 0.085, th: 0.032, col: war ? 'L' : 'butter', studs: { col: war ? 'K' : 'tomato', every: 2, s: 0.04 }, hang: war ? { col: 'L', len: 0.09, every: 2, w: 0.05, th: 0.04 } : { col: 'butter', len: 0.07, every: 2, w: 0.07, th: 0.06, kind: 'rbox' } });
        fuse(leg.lower, b, mat); }
      { const S = surface(leg.upper), b = nb();
        greave(b, S, { seed: 'pk' + leg.i, w: 0.34, h: 0.18, rows: 2, col: war ? 'PD' : 'SL', col2: war ? 'B' : 'cream', bolt: war ? 'L' : 'woodD', patch: !war, keep: (p, n) => n.z > 0.6 && p.y < -L1 * 0.62 });
        fuse(leg.upper, b, mat); }
    },
    legs_biped: (leg, m, war, nb, mat) => {
      const L1 = leg.L1 / (leg.fk || 1), L2 = leg.L2 / (leg.fk || 1);
      { const S = surface(leg.lower), b = nb();
        greave(b, S, { seed: 'bg' + leg.i, w: 0.24, h: 0.14, rows: 3, col: war ? 'PD' : 'SL', col2: war ? 'P' : 'cream', bolt: war ? 'L' : 'woodD', patch: !war, keep: (p, n) => n.z > 0.6 && p.y < -L2 * 0.25 && p.y > -L2 * 0.6 });
        fuse(leg.lower, b, mat); }
      if (m.useTiers) { const S = surface(leg.upper), b = nb();
        greave(b, S, { seed: 'bk' + leg.i, w: 0.26, h: 0.15, rows: 2, col: war ? 'PD' : 'SL', col2: war ? 'B' : 'cream', bolt: war ? 'L' : 'woodD', patch: !war, keep: (p, n) => n.z > 0.5 && p.y < -L1 * 0.55 });
        fuse(leg.upper, b, mat); }
    },
  },
  arms: {
    // a tiled vambrace along the outside of the forearm
    arms_std: (a, m, war, nb, mat) => { if (!a.elbow) return; const stop = (o) => o === a.hand, S = surface(a.elbow, stop), b = nb(), zH = a.limb.zH;
      greave(b, S, { seed: 'vs' + a.side, w: 0.2, h: 0.14, rows: 3, col: war ? 'PD' : 'SL', col2: war ? 'P' : 'cream', bolt: war ? 'L' : 'woodD', patch: !war, keep: (p, n) => n.x * a.side > 0.6 && p.z > zH * 0.2 && p.z < zH * 0.75 });
      fuse(a.elbow, b, mat, stop); },
    arms_light: (a, m, war, nb, mat) => { if (!a.elbow || !m.useTiers) return; const stop = (o) => o === a.hand, S = surface(a.elbow, stop), b = nb(), zH = a.limb.zH;
      greave(b, S, { seed: 'vl' + a.side, w: 0.18, h: 0.12, rows: 2, col: war ? 'PD' : 'SL', col2: war ? 'P' : 'cream', bolt: war ? 'L' : 'woodD', patch: !war, keep: (p, n) => n.x * a.side > 0.6 && p.z > zH * 0.2 && p.z < zH * 0.75 });
      fuse(a.elbow, b, mat, stop); },
  },
};
export const GOLD_SETS = [
  { name: 'starter tortoise', lo: { core: 'core_std', head: 'head_std', arms: 'arms_std', legs: 'legs_biped' } },
  { name: 'mochi mammoth', lo: { core: 'core_mammoth', head: 'head_mammoth', legs: 'legs_pillar', bl: 'b_mochi' } },
  { name: 'berry grunt', lo: { core: 'core_berry', head: 'head_radar', arms: 'arms_light', legs: 'legs_biped' } },
];
