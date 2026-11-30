// @ts-check
// Hand-authored reference frames, and the moving sub-partsof back units.
//   backMotion  splits a pack into parts that actuate: blast doors and a recoil piston on launchers, fins and louvres on
//               thrusters and coolers, a turning dish and a bellows on support units. Brackets are merged into the pack; only
//               the moving pieces are their own nodes (the rig holds them, so they are never merged away).
//   backDrive   moves those parts each frame from what the pack is doing.
//   goldFrame   the gold-standard sets (starter tortoise, mochi mammoth, the berry grunt): part-specific layers authored on
//               top of the standard ones in detail.js, as the bar the rest of the catalogue is measured against.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { sampleCloud, sampleCloudSteps, surface, band, plates, fuse, ringOf, DETAIL } from './detail.js';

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

export function backMotion(U, id, kind, pal, mat) { const it = backMotionSteps(U, id, kind, pal, mat); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// the same, with pauses while the pack is measured (for a frame made a stage at a time)
export function* backMotionSteps(U, id, kind, pal, mat) {
  if (!DETAIL.on || !U || !U.group || !U.group.children.length || kind === 'none') return [];
  const war = !!Theme.idx, out = [];
  try {
    const pc = yield* sampleCloudSteps([U.group], U.group, 0.06), P = pc.P; if (P.length < 30) return out;
    yield;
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
  } catch (e) { report('gold:packParts', e); /* a pack without moving parts still works */ }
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
      case 'louvre': { const t = Math.max(st.venting ? 1 : 0, Math.min(1, st.heat * 1.2), use); m.v = dmp(m.v || 0, t, 8, dt); n.rotation.x = m.v * 0.75 + Math.sin(time * 33) * 0.03 * (st.venting ? 1 : 0); break; } // opens up and away from the pack (it used to fold down into it)
      case 'dish': m.a = (m.a || 0) + dt * (1.1 + use * 9) * st.power; n.rotation.y = m.a; n.rotation.x = -use * 0.35; break;
      case 'pump': { m.ph = (m.ph || 0) + dt * (1.6 + use * 16) * st.power; const k = 1 + Math.sin(m.ph) * (0.1 + use * 0.2); n.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k)); break; }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Gold-standard frames.
export function goldFrame(m, pal, mat, bodyCloud) { const it = goldSteps(m, pal, mat, bodyCloud); while (!it.next().done) { /* all at once */ } }
// the same, a piece per step (a piece given as a generator pauses inside as well)
export function* goldSteps(m, pal, mat, bodyCloud) {
  if (!DETAIL.on) return;
  const lo = m.loadout, war = !!Theme.idx;
  const nb = (p = pal) => { const b = new Builder(p); b.ao = 0.12; return b; };
  const nbHead = () => nb(m.headPal || pal), nbLegs = () => nb(m.legsPal || pal), nbArms = () => nb(m.armsPal || pal);
  const safe = function* (fn) { try { const r = fn(); if (r && typeof r.next === 'function') yield* r; } catch (e) { report('gold:frame', e); /* decoration only */ } yield; };
  const G = GOLD;
  if (G.core[lo.core]) yield* safe(function* () { const C = m.core.group, worn = m.torso ? m.torso.children.filter((c) => c.name === 'dress' || c.name === 'seatCollar') : null, S = surface(C, null, worn), b = nb(); yield; const r = G.core[lo.core](b, S, m, war); if (r && typeof r.next === 'function') yield* r; yield; fuse(C, b, mat); });
  if (G.head[lo.head]) yield* safe(() => { const Hd = m.head.group, stop = (o) => o.name === 'tierCrest' || m.eyes.some((e) => e.n === o) || (m.mouths || []).includes(o), S = surface(Hd, stop), b = nbHead(); G.head[lo.head](b, S, m, war); fuse(Hd, b, mat, stop); });
  if (!m.useTiers) return;
  // the seat collar's side walls are the biggest flat faces a war frame has: they carry the skirt armour and the unit's markings
  if (war && G.core[lo.core] && m.torso) yield* safe(() => { const col = m.torso.children.find((c) => c.name === 'seatCollar'); if (!col) return; const S = surface(col), b = nb();
    for (const s of [-1, 1]) { const c = flatOf(S, s, S.min[1] + 0.12, S.max[1] - 0.12, S.min[2] + 0.1, S.max[2] - 0.1), F = c && on(b, S, 0, c[0], c[1], s, 0.1); if (F) skirtArt(b, F, s, Math.max(0.55, Math.min(1.2, c[2] / 1.5))); }
    b.flex(0, false); fuse(col, b, mat); });
  if (G.legs[lo.legs] && m.walker) for (const leg of m.walker.legs) yield* safe(() => { G.legs[lo.legs](leg, m, war, nbLegs, mat); });
  if (G.arms[lo.arms]) for (const a of m.arms) yield* safe(() => { G.arms[lo.arms](a, m, war, nbArms, mat); });
}

// ---- shared pieces the gold sets are composed from ----
// a strap or cloth over the top of a body (round the z axis), from one flank to the other, with whatever hangs from its ends
function saddle(b, S, z, o) { return band(S, b, 2, z, { n: 22, tol: 0.09, cap: 1.25, arc: [0.35, Math.PI - 0.35], ...o }); }
// The showcase mark (war layer): one broad pale band over the hull, an accent stripe behind it. The gold sets carry more authored
// detail than any other frame, but detail is invisible at fight zoom: this is the one big, high-contrast shape that tells them
// apart at normal size. One mark, the same on all three, and nothing else pale that wide anywhere on an ordinary frame.
function commandBand(b, S, z) { try { saddle(b, S, z, { w: 0.38, th: 0.05, lift: 0.04, col: 0xe9e5d8 }); saddle(b, S, z - 0.27, { w: 0.1, th: 0.05, lift: 0.04, col: 'B' }); } catch (e) { report('gold:band', e); /* decoration only */ } }
// plates down the front of a limb segment (a greave or vambrace), laid like roof tiles
function greave(b, S, o) { return plates(S, b, { n: 1, rows: 3, w: 0.24, h: 0.15, th: 0.034, ...o }); }
// the furthest point out to each side of a head: where the ears end
function earTips(S) { const out = /** @type {Array<number[] | null>} */ ([null, null]); for (let i = 0; i < S.V.length; i += 4) { const x = S.V[i]; if (!out[0] || x > out[0][0]) out[0] = [x, S.V[i + 1], S.V[i + 2]]; if (!out[1] || x < out[1][0]) out[1] = [x, S.V[i + 1], S.V[i + 2]]; } return out; }

// ---- the authoring kit: a mount is a small frame seated on the real surface, and pieces are placed in it by hand ----
// hit: where a line along `axis` through (u, v) leaves the part on the `sign` side (exact, against the triangles)
const AXQ = [[1, 2], [0, 2], [0, 1]], cmp = (v, i) => (i === 0 ? v.x : i === 1 ? v.y : v.z);
// The triangles are binned once per surface and axis by their extent across the line (grown by the most the tolerance below
// lets a point stand outside one), so a query only looks at the triangles that can contain it, in their original order: the
// same answer as testing every triangle, without testing every triangle (flatOf asks over a hundred times).
const HGRID = new WeakMap(), HN = 24;
function hitGrid(S, axis) {
  let G = HGRID.get(S); if (!G) HGRID.set(S, (G = [])); if (G[axis]) return G[axis];
  const [iu, iv] = AXQ[axis], tris = S.tris, n = tris.length, bb = new Float64Array(n * 4);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let k = 0; k < n; k++) { const T = tris[k], au = cmp(T.a, iu), bu = cmp(T.b, iu), cu = cmp(T.c, iu), av = cmp(T.a, iv), bvv = cmp(T.b, iv), cv = cmp(T.c, iv);
    let a = Math.min(au, bu, cu), b = Math.max(au, bu, cu), c = Math.min(av, bvv, cv), d = Math.max(av, bvv, cv); const mu = (b - a) * 0.0021 + 1e-7, mv = (d - c) * 0.0021 + 1e-7; a -= mu; b += mu; c -= mv; d += mv;
    bb[k * 4] = a; bb[k * 4 + 1] = b; bb[k * 4 + 2] = c; bb[k * 4 + 3] = d; if (a < u0) u0 = a; if (b > u1) u1 = b; if (c < v0) v0 = c; if (d > v1) v1 = d; }
  const cu = (u1 - u0) / HN || 1, cv = (v1 - v0) / HN || 1, /** @type {number[][]} */ cells = []; for (let i = 0; i < HN * HN; i++) cells.push([]);
  const ci = (x, o, s) => Math.max(0, Math.min(HN - 1, Math.floor((x - o) / s)));
  for (let k = 0; k < n; k++) { const i0 = ci(bb[k * 4], u0, cu), i1 = ci(bb[k * 4 + 1], u0, cu), j0 = ci(bb[k * 4 + 2], v0, cv), j1 = ci(bb[k * 4 + 3], v0, cv); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) cells[i * HN + j].push(k); }
  return (G[axis] = { u0, u1, v0, v1, cu, cv, cells, ci });
}
const NONE = [];
function hit(S, axis, u, v, sign) {
  const [iu, iv] = AXQ[axis]; let best = null, bv = -Infinity;
  const HG = hitGrid(S, axis), cand = u < HG.u0 || u > HG.u1 || v < HG.v0 || v > HG.v1 ? NONE : HG.cells[HG.ci(u, HG.u0, HG.cu) * HN + HG.ci(v, HG.v0, HG.cv)];
  for (let ci = 0; ci < cand.length; ci++) { const T = S.tris[cand[ci]];
    const ax = cmp(T.a, iu), ay = cmp(T.a, iv), bx = cmp(T.b, iu), by = cmp(T.b, iv), cx = cmp(T.c, iu), cy = cmp(T.c, iv);
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-9) continue;
    const l1 = ((by - cy) * (u - cx) + (cx - bx) * (v - cy)) / d, l2 = ((cy - ay) * (u - cx) + (ax - cx) * (v - cy)) / d, l3 = 1 - l1 - l2;
    if (l1 < -0.001 || l2 < -0.001 || l3 < -0.001) continue;
    const w = (cmp(T.a, axis) * l1 + cmp(T.b, axis) * l2 + cmp(T.c, axis) * l3) * sign;
    if (w > bv) { bv = w; best = T; }
  }
  if (best) return { w: bv * sign, n: best.n, fw: best.fw };
  // finely faceted surfaces keep no triangles big enough to place things on: fall back to the vertices near the line
  const V = S.V; let fw = 0;
  for (const r of [0.07, 0.14, 0.28]) { for (let i = 0; i < V.length; i += 4) { const du = V[i + iu] - u, dv = V[i + iv] - v; if (du * du + dv * dv > r * r) continue; const w = V[i + axis] * sign; if (w > bv) { bv = w; fw = V[i + 3]; } } if (bv > -Infinity) break; }
  return bv > -Infinity ? { w: bv * sign, n: _hn.set(0, 0, 0).setComponent(axis, sign).clone(), fw } : null;
}
const _hn = new THREE.Vector3();
// mount: { o origin on the surface, x / y tangents, z outward, f (multiply an x offset by it to move forward on a flank) }
//   axis 0 = a flank (u = height, v = z), 1 = the top (u = x, v = z; +y of the mount runs to the rear), 2 = front or rear (u = x, v = height)
function mount(S, axis, u, v, sign = 1, lean = 0.5) {
  const h = hit(S, axis, u, v, sign); if (!h) return null;
  const o = new THREE.Vector3(), A = new THREE.Vector3(); const [iu, iv] = AXQ[axis];
  o.setComponent(axis, h.w); o.setComponent(iu, u); o.setComponent(iv, v); A.setComponent(axis, sign);
  const z = new THREE.Vector3().copy(A); if (h.n.dot(A) > 0.25) z.multiplyScalar(1 - lean).addScaledVector(h.n, lean).normalize();
  const x = axis === 0 ? new THREE.Vector3(0, 0, -sign) : axis === 2 ? new THREE.Vector3(sign, 0, 0) : new THREE.Vector3(sign, 0, 0);
  x.addScaledVector(z, -x.dot(z)).normalize(); const y = new THREE.Vector3().crossVectors(z, x);
  return { o, x, y, z, f: axis === 0 ? -sign : 1, fw: h.fw };
}
const _gx = new THREE.Vector3(), _gy = new THREE.Vector3(), _gz = new THREE.Vector3(), _gp = new THREE.Vector3(), _gt = new THREE.Vector3(), _gm = new THREE.Matrix4(), _ge = new THREE.Euler();
// put: one primitive in a mount. d = its dimensions, off = [along x, along y, out], o: { rz spin about the outward axis, rx tip about x,
//   out (stand the primitive's own up-axis on the outward axis), bv, seg, k (glow) }
function put(b, F, kind, col, d, off = [0, 0, 0], o = {}) {
  if (!F) return;
  _gx.copy(F.x); _gy.copy(F.y); _gz.copy(F.z);
  if (o.rz) { _gx.applyAxisAngle(F.z, o.rz); _gy.applyAxisAngle(F.z, o.rz); }
  if (o.out) { _gt.copy(_gy); _gy.copy(_gz); _gz.copy(_gt).negate(); }
  if (o.rx) { _gt.copy(_gx); _gy.applyAxisAngle(_gt, o.rx); _gz.applyAxisAngle(_gt, o.rx); }
  _gm.makeBasis(_gx, _gy, _gz); _ge.setFromRotationMatrix(_gm, 'XYZ');
  _gp.copy(F.o).addScaledVector(F.x, off[0]).addScaledVector(F.y, off[1]).addScaledVector(F.z, off[2]);
  const p = _gp, e = _ge;
  switch (kind) {
    case 'box': b.box(col, d[0], d[1], d[2], p.x, p.y, p.z, e.x, e.y, e.z); break;
    case 'cbox': b.cbox(col, d[0], d[1], d[2], p.x, p.y, p.z, o.bv ?? 0.015, e.x, e.y, e.z); break;
    case 'rbox': b.rbox(col, d[0], d[1], d[2], p.x, p.y, p.z, o.bv ?? 0.03, e.x, e.y, e.z); break;
    case 'gbox': b.gbox(col, o.k ?? 1.6, d[0], d[1], d[2], p.x, p.y, p.z, e.x, e.y, e.z); break;
    case 'tbox': b.tbox(col, d[0], d[1], d[2], d[3], d[4], p.x, p.y, p.z, e.x, e.y, e.z); break;
    case 'cyl': b.cyl(col, d[0], d[1], d[2], o.seg ?? 8, p.x, p.y, p.z, e.x, e.y, e.z); break;
    case 'gcyl': b.gcyl(col, o.k ?? 1.6, d[0], d[1], d[2], o.seg ?? 8, p.x, p.y, p.z, e.x, e.y, e.z); break;
    case 'cone': b.cone(col, d[0], d[1], o.seg ?? 8, p.x, p.y, p.z, e.x, e.y, e.z); break;
    case 'torus': b.torus(col, d[0], d[1], p.x, p.y, p.z, e.x, e.y, e.z, o.seg ?? 10); break;
    case 'ball': b.ball(col, d[0], o.det ?? (d[0] < 0.1 ? 0 : 1), p.x, p.y, p.z, d[1] ?? 1, d[2] ?? 1, d[3] ?? 1); break;
    case 'gball': b.gball(col, o.k ?? 2, d[0], 1, p.x, p.y, p.z); break;
  }
}
// seat a mount and carry the surface's own wobble into what is built on it
function on(b, S, axis, u, v, sign, lean) { const F = mount(S, axis, u, v, sign, lean); b.flex(F && F.fw > 0.02 ? F.fw : 0, false); return F; }
// an armour panel: the plate, a raised rim top and bottom, a dark break line, and a bolt in each corner
function panel(b, F, col, L, Hh, th, o = {}) {
  if (!F) return; const dx = o.dx ?? 0, dy = o.dy ?? 0, z = th / 2 - 0.01;
  put(b, F, 'cbox', col, [L, Hh, th], [dx, dy, z], { bv: o.bv ?? 0.02 });
  if (o.rim) for (const s of [-1, 1]) put(b, F, 'box', o.rim, [L * 0.96, 0.035, th * 0.6], [dx, dy + s * (Hh / 2 - 0.03), z + th * 0.55]);
  if (o.line) put(b, F, 'box', 'K', [0.02, Hh * 0.8, 0.012], [dx + (o.lineX ?? 0), dy, z + th / 2]);
  if (o.bolt) for (const sx of [-1, 1]) for (const sy of [-1, 1]) put(b, F, 'box', o.bolt, [0.04, 0.04, 0.03], [dx + sx * (L / 2 - 0.07), dy + sy * (Hh / 2 - 0.085), z + th / 2 + 0.008]);
}
// hazard chevrons across a panel
function chevrons(b, F, col, n, w, gap, dx, dy, z, rz = 0.7) { n = Math.min(n, 2); gap *= 1.5; for (let i = 0; i < n; i++) put(b, F, 'box', col, [0.075, w * 1.15, 0.012], [dx + (i - (n - 1) / 2) * gap, dy, z], { rz }); } // two bold bars read; a row of five thin ones was noise
// the height (between lo and hi) at which a flank stands furthest out at depth v: where something hung on it would rest
function widest(S, v, sign, lo, hi, n = 9) { let best = (lo + hi) / 2, bw = -Infinity; for (let i = 0; i < n; i++) { const u = lo + ((hi - lo) * i) / (n - 1), t = hit(S, 0, u, v, sign); if (t && t.w * sign > bw) { bw = t.w * sign; best = u; } } return best; }
// the middle of the outermost flat face on a flank (a side skirt): [height, depth, its length], or null
function flatOf(S, sign, u0, u1, v0, v1) {
  const G = [], nu = 9, nv = 13; let top = -Infinity;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u = u0 + ((u1 - u0) * i) / (nu - 1), v = v0 + ((v1 - v0) * j) / (nv - 1), t = hit(S, 0, u, v, sign); if (!t) continue; const w = t.w * sign; G.push([u, v, w]); if (w > top) top = w; }
  let su = 0, n = 0, a = Infinity, z = -Infinity; for (const g of G) if (g[2] > top - 0.03) { su += g[0]; n++; if (g[1] < a) a = g[1]; if (g[1] > z) z = g[1]; }
  return n ? [su / n, (a + z) / 2, z - a + (v1 - v0) / (nv - 1)] : null;
}
// skirt armour for a shield face: three bolted plates (the middle one proud, in the frame's own paint) on a rail, unit bars forward, chevrons aft
function skirtArt(b, F, s, k = 1) {
  put(b, F, 'cyl', 'L', [0.026, 0.026, 1.3 * k], [0, 0.25 * k, 0.05], { rz: -H, seg: 6 });
  for (const dx of [-0.6, 0, 0.6]) put(b, F, 'cbox', 'K', [0.07, 0.1, 0.09], [dx * k, 0.25 * k, 0.03]);
  for (let i = 0; i < 3; i++) { const dx = (i - 1) * 0.43 * k;
    panel(b, F, i === 1 ? 'PD' : 'M', 0.4 * k, 0.38 * k, 0.045, { dx, dy: 0.02, bolt: 'L', rim: i === 1 ? 'L' : null, bv: 0.03 });
    put(b, F, 'tbox', i === 1 ? 'PD' : 'M', [0.34 * k, 0.1, 0.04, 0.6, 1], [dx, -0.215 * k, 0.012], { rx: Math.PI }); }
  put(b, F, 'box', 'A', [0.045, 0.18 * k, 0.012], [0.5 * k * F.f, 0.04, 0.045]); put(b, F, 'box', 'A', [0.045, 0.18 * k, 0.012], [0.41 * k * F.f, 0.04, 0.045]);
  chevrons(b, F, 'W', 3, 0.12 * k, 0.09 * k, -0.43 * k * F.f, -0.07 * k, 0.045, 0.7 * s);
  put(b, F, 'torus', 'L', [0.055, 0.018], [-0.68 * k * F.f, 0.25 * k, 0.07], { out: true, seg: 8 });
}

const GOLD = {
  core: {
    // Mochi mammoth: a parade saddle-cloth over the dome in the market; a howdah strap, tassets and flank shingles in the war layer.
    core_mammoth: (b, S, m, war) => {
      const zc = (S.min[2] + S.max[2]) / 2, top = S.max[1], h = S.max[1] - S.min[1];
      const y0 = S.min[1];
      if (war) commandBand(b, S, zc - (S.max[2] - S.min[2]) * 0.16);
      if (war) {
        // a siege beast: the howdah strap, a bossed barding shield hung on each flank, a row of fins down the brow of the dome, a mace on a chain astern
        saddle(b, S, zc - 0.08, { w: 0.34, th: 0.04, col: 'B', edge: 'L' });
        if (m.useTiers) { const F = on(b, S, 1, 0, zc - 0.08, 1, 0.1); if (F) { // the howdah: an armoured fighting box strapped on top of the dome, crenellated, with a signal mast and the unit's banner
          put(b, F, 'cbox', 'K', [0.96, 0.78, 0.08], [0, 0, 0.03], { bv: 0.02 });
          for (const sx of [-1, 1]) { put(b, F, 'cbox', 'PD', [0.07, 0.74, 0.3], [sx * 0.45, 0, 0.2], { bv: 0.015 }); put(b, F, 'box', 'L', [0.085, 0.76, 0.04], [sx * 0.45, 0, 0.36]);
            for (const dy of [-0.26, 0, 0.26]) put(b, F, 'cbox', 'PD', [0.08, 0.15, 0.1], [sx * 0.45, dy, 0.42], { bv: 0.012 });
            put(b, F, 'box', 'W', [0.012, 0.5, 0.09], [sx * 0.49, 0, 0.2]); }
          for (const sy of [-1, 1]) { put(b, F, 'cbox', 'PD', [0.86, 0.07, 0.3], [0, sy * 0.36, 0.2], { bv: 0.015 }); put(b, F, 'box', 'L', [0.88, 0.085, 0.04], [0, sy * 0.36, 0.36]);
            for (const dx of [-0.3, 0, 0.3]) put(b, F, 'cbox', 'PD', [0.17, 0.08, 0.1], [dx, sy * 0.36, 0.42], { bv: 0.012 }); }
          put(b, F, 'gbox', 'G', [0.5, 0.012, 0.06], [0, -0.4, 0.2], { k: 1.6 });                                              // a lit vision slit forward
          put(b, F, 'cyl', 'L', [0.022, 0.03, 1.0], [0.36, 0.3, 0.86], { out: true, seg: 5 });                                   // mast
          put(b, F, 'box', 'A', [0.36, 0.02, 0.26], [0.17, 0.3, 1.2]); put(b, F, 'box', 'W', [0.36, 0.024, 0.05], [0.17, 0.3, 1.1]); put(b, F, 'gball', 'G', [0.04], [0.36, 0.3, 1.38], { k: 2 }); } }
        saddle(b, S, zc + 0.3, { w: 0.07, th: 0.03, col: 'K', buckle: { at: Math.PI / 2, col: 'L' } });
        for (const s of [-1, 1]) {
          const F = on(b, S, 0, y0 + 1.2, zc - 0.34, s, 0.7); if (!F) continue;
          for (const dx of [-0.22, 0.22]) put(b, F, 'box', 'K', [0.06, 0.34, 0.03], [dx, 0.4, 0.012]);                 // the straps it hangs from
          panel(b, F, 'M', 0.84, 0.56, 0.055, { rim: 'L', bolt: 'L', bv: 0.05 });
          put(b, F, 'cbox', 'B', [0.6, 0.2, 0.03], [0, 0.1, 0.06], { bv: 0.02 });                                        // a raised field, a break line each side of it
          for (const dx of [-0.32, 0.32]) put(b, F, 'box', 'K', [0.016, 0.42, 0.012], [dx, 0, 0.058]);
          chevrons(b, F, 'W', 5, 0.15, 0.11, 0, -0.14, 0.058, 0.7 * s);
          put(b, F, 'torus', 'K', [0.1, 0.03], [0, 0.1, 0.075]); put(b, F, 'cone', 'L', [0.075, 0.24], [0, 0.1, 0.17], { out: true, seg: 6 }); // the boss
          for (const dx of [-0.3, -0.1, 0.1, 0.3]) put(b, F, 'tbox', 'M', [0.17, 0.13, 0.035, 0.5, 1], [dx, -0.335, 0.03], { rx: Math.PI }); // dags along the bottom edge
        }
        for (let i = 0; i < 3; i++) { const F = on(b, S, 1, 0, zc + 0.3 + i * 0.17, 1, 0.8); if (!F) continue;                 // brow fins
          put(b, F, 'tbox', 'M', [0.07, 0.2 - i * 0.03, 0.2, 0.4, 0.45], [0, 0, 0.09 - i * 0.012], { out: true, rz: 0 }); put(b, F, 'box', 'L', [0.03, 0.03, 0.22], [0, 0, 0.012]); }
        { const F = on(b, S, 2, 0, y0 + h * 0.42, -1, 0.3); if (F) {                                                      // the mace
          put(b, F, 'cbox', 'M', [0.2, 0.14, 0.06], [0, 0.04, 0.02]); for (let i = 0; i < 3; i++) put(b, F, 'torus', 'L', [0.045, 0.014], [0, -0.07 - i * 0.075, 0.07], { out: i % 2 === 0, seg: 6 });
          put(b, F, 'ball', 'K', [0.11], [0, -0.36, 0.08]); for (let i = 0; i < 6; i++) { const a = i * 1.047; put(b, F, 'cone', 'L', [0.035, 0.11], [Math.cos(a) * 0.13, -0.36 + Math.sin(a) * 0.13, 0.08], { rz: a - H, seg: 4 }); } } }
      } else {
        // a festival elephant: the parade cloth with a tassel fringe at each end, a bead garland swagged round the dome, a lantern astern
        const ring = saddle(b, S, zc - 0.1, { w: 0.5, th: 0.03, col: 'tomato', edge: 'butter' });
        saddle(b, S, zc - 0.1, { w: 0.2, th: 0.034, col: 'cream', lift: 0.012, studs: { col: 'butter', every: 2, s: 0.05 } });
        if (ring) for (const k of [Math.round((0.35 / TAU) * ring.N) + 1, Math.round(((Math.PI - 0.35) / TAU) * ring.N) - 1]) { const p = ring.pts[k], o = ring.out[k]; if (!p) continue;
          for (let i = -2; i <= 2; i++) { const x = p.x + o.x * 0.03, y = p.y - 0.02, z = zc - 0.1 + i * 0.105;
            b.cyl('butter', 0.034, 0.044, 0.06, 6, x, y - 0.03, z); b.cone(i % 2 ? 'cream' : 'tomato', 0.055, 0.17, 6, x, y - 0.15, z, Math.PI); b.ball('butter', 0.03, 0, x, y - 0.25, z); } }
        const G = ringOf(S, 1, y0 + h * 0.36, { n: 26, tol: 0.06, cap: 1.12 });
        if (G) { b.flex(G.fw > 0.02 ? G.fw : 0, false); const cols = ['butter', 'tomato', 'icing', 'leaf'];
          for (let k = 0; k < G.N; k++) { const p = G.pts[k], o = G.out[k], sag = [0, -0.07, -0.1, -0.07][k % 4]; b.ball(cols[k % 4], k % 4 === 2 ? 0.065 : 0.048, 0, p.x + o.x * 0.035, p.y + sag, p.z + o.z * 0.035); }
          for (let k = 0; k < G.N; k += 4) { const p = G.pts[k], o = G.out[k]; b.cone('tomato', 0.04, 0.13, 5, p.x + o.x * 0.04, p.y - 0.1, p.z + o.z * 0.04, Math.PI); } }
        { const F = on(b, S, 2, 0, y0 + h * 0.5, -1, 0.3); if (F) {                                                        // a paper lantern on a hook
          put(b, F, 'cyl', 'woodD', [0.016, 0.016, 0.2], [0, 0.1, 0.1], { out: true, seg: 5 }); put(b, F, 'cyl', 'woodD', [0.012, 0.012, 0.12], [0, 0.04, 0.2], { seg: 4 });
          put(b, F, 'ball', 'tomato', [0.13, 1, 1.15, 1], [0, -0.14, 0.2]); for (const dy of [-0.2, -0.14, -0.08]) put(b, F, 'torus', 'butter', [0.115 + (dy === -0.14 ? 0.018 : 0), 0.012], [0, dy, 0.2], { out: true, seg: 10 });
          put(b, F, 'cyl', 'butter', [0.05, 0.05, 0.04], [0, 0.0, 0.2], { seg: 6 }); put(b, F, 'cyl', 'butter', [0.05, 0.05, 0.04], [0, -0.29, 0.2], { seg: 6 }); put(b, F, 'cone', 'butter', [0.03, 0.14], [0, -0.38, 0.2], { rx: Math.PI, seg: 5 }); } }
      }
      b.flex(0, false);
    },
    // The starter tortoise: the frame every player sees first.
    core_std: function* (b, S, m, war) { // (a generator: a pause between its pieces)
      const zc = (S.min[2] + S.max[2]) / 2, h = S.max[1] - S.min[1];
      const y0 = S.min[1];
      if (war) { commandBand(b, S, zc + (S.max[2] - S.min[2]) * 0.2); yield; }
      if (war) {
        // a line tank: skirt armour on a rail down each flank, a glacis with hazard chevrons, an engine deck with louvres and twin stacks, lifting eyes
        for (const s of [-1, 1]) { const c = flatOf(S, s, y0 + 0.2, y0 + 1.3, S.min[2] + 0.15, S.max[2] - 0.15); yield; const F = c && on(b, S, 0, c[0], c[1], s, 0.1); if (F) skirtArt(b, F, s, Math.max(0.6, Math.min(1, c[2] / 1.45))); yield; }
        { const F = on(b, S, 2, 0, y0 + h * 0.24, 1, 0.3); if (F) {                                                         // glacis
          panel(b, F, 'M', 0.9, 0.36, 0.055, { rim: 'L', bolt: 'L', line: true, bv: 0.04 });
          chevrons(b, F, 'W', 4, 0.2, 0.12, -0.22, 0, 0.058, 0.7); chevrons(b, F, 'W', 4, 0.2, 0.12, 0.22, 0, 0.058, -0.7);
          for (const dx of [-0.3, 0.3]) put(b, F, 'torus', 'L', [0.06, 0.02], [dx, -0.2, 0.06], { out: true, seg: 8 });       // tow eyes
          if (m.useTiers) { // a ram prow: one big raked plate in the frame's own paint, hazard lip, three teeth, a brace to the hull either side
            put(b, F, 'cbox', 'PD', [1.34, 0.56, 0.08], [0, -0.32, 0.22], { rx: -0.62, bv: 0.03 }); put(b, F, 'cbox', 'A', [0.2, 0.48, 0.02], [0, -0.32, 0.27], { rx: -0.62, bv: 0.008 });
            put(b, F, 'box', 'W', [1.3, 0.08, 0.03], [0, -0.55, 0.385], { rx: -0.62 });                                         // one hazard lip, not a checkered row
            for (const dx of [-0.48, 0, 0.48]) put(b, F, 'cone', 'L', [0.09, 0.3], [dx, -0.66, 0.46], { out: true, rx: 0.9, seg: 5 });
            for (const dx of [-0.5, 0.5]) { put(b, F, 'cbox', 'M', [0.07, 0.3, 0.26], [dx, -0.22, 0.1], { bv: 0.012 }); put(b, F, 'box', 'L', [0.085, 0.05, 0.05], [dx, -0.1, 0.06]); } } } }
        yield;
        { const F = on(b, S, 2, 0, y0 + h * 0.3, -1, 0.3); if (F) {                                                         // engine deck
          panel(b, F, 'M', 0.86, 0.46, 0.06, { rim: 'L', bolt: 'L', bv: 0.03 });
          for (let i = 0; i < 5; i++) put(b, F, 'box', 'K', [0.62, 0.04, 0.05], [0, -0.14 + i * 0.07, 0.07], { rx: -0.5 });
          put(b, F, 'gbox', 'G', [0.56, 0.3, 0.012], [0, 0, 0.052], { k: 1.3 });
          // twin stacks, tall enough to break the outline: a heat shield of slats on each, a dark cowl, a glowing throat
          for (const dx of [-0.56, 0.56]) { put(b, F, 'cyl', 'L', [0.12, 0.135, 1.0], [dx, 0.46, 0.2], { rx: 0.3, seg: 8 }); put(b, F, 'cyl', 'K', [0.165, 0.14, 0.18], [dx, 0.93, 0.345], { rx: 0.3, seg: 8 }); put(b, F, 'gcyl', 'G', [0.1, 0.1, 0.03], [dx, 1.01, 0.37], { rx: 0.3, seg: 8, k: 1.6 });
            put(b, F, 'cbox', 'PD', [0.3, 0.42, 0.06], [dx, 0.4, 0.3], { rx: 0.3, bv: 0.015 });                                   // one heat shield, not four slats
            put(b, F, 'torus', 'K', [0.1, 0.03], [dx, 0.02, 0.06], { out: true, seg: 8 }); }
          put(b, F, 'torus', 'L', [0.07, 0.024], [0, -0.3, 0.07], { out: true, seg: 8 }); put(b, F, 'cbox', 'K', [0.14, 0.08, 0.08], [0, -0.26, 0.02]); } } // tow hook
        yield;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const F = on(b, S, 1, sx * 0.62, zc + sz * 0.62, 1, 0.2); if (F) { put(b, F, 'cbox', 'K', [0.12, 0.12, 0.04], [0, 0, 0.012]); put(b, F, 'torus', 'L', [0.06, 0.02], [0, 0, 0.07], { out: true, seg: 8, rz: sx * sz * 0.78 }); } }
      } else {
        // a deli sandwich to go: cocktail picks through the top, a gingham napkin over the stern, the order ticket pegged to one flank and the shop's seal on the other
        const pick = (x, z, flag) => { const F = on(b, S, 1, x, z, 1, 0.15); if (!F) return;
          put(b, F, 'cyl', 'pick', [0.02, 0.02, 0.62], [0, 0, 0.26], { out: true, seg: 5 });
          put(b, F, 'ball', 'avo', [0.095, 1, 1.15, 1], [0, 0, 0.3]); put(b, F, 'ball', 'tomato', [0.04], [0, 0, 0.4]);
          put(b, F, 'cone', 'tomato', [0.085, 0.07], [0, 0, 0.5], { out: true, rx: Math.PI, seg: 8 }); put(b, F, 'cone', 'cream', [0.065, 0.06], [0, 0, 0.535], { out: true, rx: Math.PI, seg: 8 }); // a frill
          if (flag) { put(b, F, 'box', 'cream', [0.24, 0.014, 0.15], [0.13, 0, 0.47]); put(b, F, 'box', 'tomato', [0.24, 0.016, 0.045], [0.13, 0, 0.47]); } };
        pick(0.58, zc + 0.5, true); pick(-0.6, zc - 0.52, false);
        { let F = null, zmin = Infinity; for (const fy of [0.45, 0.55, 0.65, 0.75]) { const t = mount(S, 2, 0, y0 + h * fy, -1, 0); if (t && t.o.z < zmin) { zmin = t.o.z; F = t; } }
          if (F) { b.flex(F.fw > 0.02 ? F.fw : 0, false); const q = 0.135;                                                   // the napkin: five checks wide, hanging to a point
            for (let r = 0; r < 4; r++) for (let c = -2; c <= 2; c++) { if (r === 3 && Math.abs(c) > 1) continue; if (r === 2 && Math.abs(c) > 1 && false) continue;
              put(b, F, 'box', (r + c + 4) % 2 ? 'tomato' : 'cream', [q, q, 0.022], [c * q, 0.1 - r * q, 0.02 + r * 0.004]); }
            put(b, F, 'box', 'cream', [q * 5.2, 0.04, 0.03], [0, 0.185, 0.022]);
            for (let c = -2; c <= 2; c++) put(b, F, 'ball', 'butter', [0.028], [c * q, (Math.abs(c) > 1 ? 0.1 - 2.6 * q : 0.1 - 3.6 * q), 0.03]); } }
        { const F = on(b, S, 0, y0 + h * 0.26, zc + 0.1, 1, 0.3); if (F) {                                                   // the order ticket
          put(b, F, 'box', 'cream', [0.3, 0.36, 0.014], [0, 0, 0.012], { rz: 0.08 }); for (let i = 0; i < 4; i++) put(b, F, 'box', i === 0 ? 'tomato' : 'woodD', [i === 3 ? 0.12 : 0.21, 0.022, 0.008], [i === 3 ? -0.045 : 0, 0.08 - i * 0.07, 0.022], { rz: 0.08 });
          put(b, F, 'cbox', 'wood', [0.07, 0.15, 0.05], [0, 0.2, 0.03], { rz: 0.08 }); put(b, F, 'box', 'L', [0.075, 0.02, 0.055], [0, 0.2, 0.03], { rz: 0.08 }); } }
        { const F = on(b, S, 0, y0 + h * 0.26, zc + 0.05, -1, 0.3); if (F) {                                                 // the seal
          put(b, F, 'cyl', 'butter', [0.17, 0.17, 0.024], [0, 0, 0.012], { out: true, seg: 12 }); put(b, F, 'torus', 'tomato', [0.15, 0.016], [0, 0, 0.026], { seg: 12 });
          for (let i = 0; i < 2; i++) put(b, F, 'box', 'tomato', [0.19, 0.06, 0.012], [0, 0, 0.03], { rz: i * H + 0.4 });
          for (const dx of [-0.07, 0.07]) put(b, F, 'tbox', 'tomato', [0.09, 0.2, 0.012, 0.3, 1], [dx, -0.22, 0.01], { rx: Math.PI, rz: dx * 3 }); } } // ribbon tails
      }
      b.flex(0, false);
    },
    // The berry grunt: the most common hostile.
    core_berry: (b, S, m, war) => {
      const zc = (S.min[2] + S.max[2]) / 2, h = S.max[1] - S.min[1];
      const y0 = S.min[1], full = !!m.useTiers;
      if (war) commandBand(b, S, zc - (S.max[2] - S.min[2]) * 0.12);
      if (war) {
        // a line trooper: a lit spine of three vertebrae up the back, a cuirass plate with a status slit on each flank, a gorget of dags under the crown
        for (let i = 0; i < 3; i++) { const F = on(b, S, 2, 0, y0 + h * (0.34 + i * 0.13), -1, 0.4); if (!F) continue;
          put(b, F, 'cbox', 'M', [0.26 - i * 0.03, 0.18, 0.12], [0, 0, 0.04], { bv: 0.03 }); put(b, F, 'gbox', 'G', [0.14 - i * 0.02, 0.04, 0.02], [0, 0, 0.105], { k: 1.8 });
          for (const dx of [-1, 1]) put(b, F, 'box', 'L', [0.04, 0.1, 0.06], [dx * (0.14 - i * 0.015), 0, 0.05]);
          if (i < 2) put(b, F, 'cyl', 'K', [0.03, 0.03, 0.2], [0, 0.16, 0.05], { seg: 5 });
          // a dorsal blade on each vertebra, swept back and tallest in the middle: the grunt's outline from any angle
          put(b, F, 'box', 'L', [0.075, 0.32, 0.6 + (i === 1 ? 0.24 : 0)], [0, 0.04, 0.33 + (i === 1 ? 0.12 : 0)], { rx: 0.45 }); } // plain steel, half as big again: outline, not ornament
        { const F = on(b, S, 2, 0.2, y0 + h * 0.74, -1, 0.2); if (F) { // a back banner on a pole: whose line this trooper holds
          put(b, F, 'box', 'L', [0.04, 1.1, 0.04], [0, 0.52, 0.08]); put(b, F, 'box', 'A', [0.42, 0.5, 0.02], [0.23, 0.8, 0.08]); } }
        for (const s of [-1, 1]) { const F = on(b, S, 0, y0 + h * 0.36, zc - 0.05, s, 0.45); if (!F) continue;
          panel(b, F, 'M', 0.5, 0.4, 0.05, { rim: 'L', bolt: full ? 'L' : null, bv: 0.05 });
          put(b, F, 'box', 'K', [0.3, 0.07, 0.012], [0, 0.04, 0.05]); put(b, F, 'gbox', 'G', [0.24, 0.03, 0.012], [0, 0.04, 0.056], { k: 1.8 });
          chevrons(b, F, 'W', 3, 0.11, 0.09, 0, -0.1, 0.05, 0.7 * s); }
        band(S, b, 1, y0 + h * 0.6, { n: full ? 16 : 9, w: 0.06, th: 0.03, col: 'K', tol: 0.06, cap: 1.1, hang: { col: 'M', len: 0.24, every: 2, th: 0.03, flare: 0.03 } });
      } else {
        // a ripe berry off the vine: a tendril curling from the stalk, a second little bunch hanging at the flank, and a ladybird that has come along for the ride
        { const F = on(b, S, 1, 0.22, zc - 0.1, 1, 0.2); if (F) {                                                            // the tendril: a spiral of leaf-green beads
          for (let i = 0; i < (full ? 11 : 7); i++) { const a = i * 0.75, r = 0.13 - i * 0.008; put(b, F, 'ball', i % 3 ? 'leaf' : 'lettuce', [0.034 - i * 0.0012], [0.1 + Math.cos(a) * r, Math.sin(a) * r, 0.06 + i * 0.04]); }
          put(b, F, 'tbox', 'leaf', [0.16, 0.03, 0.22, 0.2, 0.3], [0.2, 0, 0.5], { rz: 0.5 }); } }
        { const F = on(b, S, 0, y0 + h * 0.42, zc - 0.25, -1, 0.3); if (F) {                                                 // the little bunch
          put(b, F, 'cyl', 'woodD', [0.016, 0.016, 0.16], [0, 0.05, 0.06], { seg: 4 }); put(b, F, 'tbox', 'leaf', [0.14, 0.03, 0.2, 0.3, 0.3], [0.06, 0.12, 0.07], { rz: -0.6 });
          const B = [[0, -0.06, 0.09, 0.085], [-0.08, -0.1, 0.06, 0.075], [0.08, -0.12, 0.07, 0.075], [0, -0.2, 0.08, 0.075], [-0.05, -0.28, 0.06, 0.06], [0.04, -0.33, 0.07, 0.05]];
          B.forEach(([x, y, z, r], i) => { put(b, F, 'ball', i % 2 ? 'berryD' : 'berry', [r], [x, y, z]); if (full) put(b, F, 'ball', 'cream', [r * 0.22], [x + r * 0.35, y + r * 0.4, z + r * 0.75]); }); } }
        { const F = on(b, S, 0, y0 + h * 0.55, zc + 0.2, 1, 0.9); if (F) {                                                   // the ladybird
          put(b, F, 'ball', 'tomato', [0.085, 1, 1, 1], [0, 0, 0.04]); put(b, F, 'ball', 'K', [0.045], [0, 0.085, 0.035]); put(b, F, 'box', 'K', [0.012, 0.16, 0.012], [0, 0, 0.122]);
          for (const [x, y] of [[-0.04, 0.02], [0.04, 0.02], [-0.035, -0.045], [0.035, -0.045]]) put(b, F, 'ball', 'K', [0.02], [x, y, 0.105]);
          for (const sx of [-1, 1]) put(b, F, 'cyl', 'K', [0.006, 0.006, 0.07], [sx * 0.03, 0.14, 0.05], { seg: 3, rz: -sx * 0.5 }); } }
      }
      b.flex(0, false);
    },
  },
  head: {
    head_mammoth: (b, S, m, war) => {
      const top = S.max[1], h = S.max[1] - S.min[1];
      // a brow plate with a jewel, and a ring through each ear
      const ey = m.eyes[0] ? m.eyes[0].n.position.y : top - h * 0.4;
      if (war) { const F = on(b, S, 2, 0, ey + 0.2, 1, 0.6); if (F) {                                                        // a chanfron: ridged plate down the brow, a horn at its head
        put(b, F, 'tbox', 'M', [0.2, 0.42, 0.05, 1.7, 1], [0, 0.02, 0.02]); put(b, F, 'box', 'L', [0.04, 0.44, 0.03], [0, 0.02, 0.055]);
        for (const dx of [-0.11, 0.11]) put(b, F, 'box', 'L', [0.035, 0.035, 0.03], [dx, 0.16, 0.05]);
        put(b, F, 'cone', 'L', [0.06, 0.3], [0, 0.2, 0.16], { out: true, rx: -0.5, seg: 6 }); put(b, F, 'torus', 'K', [0.07, 0.022], [0, 0.2, 0.05], { seg: 8 }); }
      } else { const F = on(b, S, 2, 0, ey + 0.2, 1, 0.6); if (F) {                                                          // a festival brow-cloth: a pointed drop with a jewel and a fringe of beads
        put(b, F, 'tbox', 'tomato', [0.12, 0.36, 0.03, 2.4, 1], [0, 0.02, 0.012]); put(b, F, 'tbox', 'butter', [0.05, 0.3, 0.012, 2.6, 1], [0, 0.04, 0.03]);
        put(b, F, 'ball', 'icing', [0.05], [0, 0.1, 0.05]); put(b, F, 'box', 'butter', [0.3, 0.035, 0.035], [0, 0.2, 0.015]);
        for (const dx of [-0.12, -0.04, 0.04, 0.12]) put(b, F, 'ball', 'butter', [0.026], [dx, 0.2 - 0.05 - Math.abs(dx) * 0.2, 0.03]);
        put(b, F, 'ball', 'butter', [0.034], [0, -0.19, 0.03]); } }
      { const yT = S.min[1] + 0.2; for (let i = 0; i < 2; i++) band(S, b, 1, yT + i * 0.17, { n: 10, w: 0.04, th: 0.022, tol: 0.05, cap: 1.15, col: war ? 'K' : 'butter', studs: { col: war ? 'L' : 'tomato', every: 2, s: 0.03 } }); } // trunk bangles
      b.flex(0, false);
      for (const t of earTips(S)) if (t) { const sx = Math.sign(t[0]); b.torus(war ? 'L' : 'butter', 0.07, 0.018, t[0] - sx * 0.06, t[1] - 0.1, t[2], 0, Math.PI / 2, 0, 8); if (!war) b.ball('tomato', 0.04, 0, t[0] - sx * 0.06, t[1] - 0.2, t[2]); }
    },
    head_std: (b, S, m, war) => {
      const top = S.max[1], h = S.max[1] - S.min[1];
      const e0 = m.eyes[0] ? m.eyes[0].n.position : { x: 0.3, y: top - h * 0.5, z: S.max[2] * 0.7 };
      if (war) {
        // a tanker's helm: a ridged crown plate, a bolted cheek guard under each eye, a whip aerial
        { const F = !m.head.group.getObjectByName('tierCrest') && on(b, S, 1, 0, e0.z - 0.42, 1, 0.5); if (F) { put(b, F, 'cbox', 'M', [0.36, 0.44, 0.045], [0, 0, 0.015], { bv: 0.03 }); put(b, F, 'box', 'L', [0.05, 0.46, 0.035], [0, 0, 0.05]);
          for (const sx of [-1, 1]) for (const sy of [-1, 1]) put(b, F, 'box', 'L', [0.035, 0.035, 0.03], [sx * 0.13, sy * 0.16, 0.04]);
          put(b, F, 'cyl', 'K', [0.012, 0.006, 0.6], [0.14, 0.2, 0.3], { out: true, seg: 4, rx: 0.2 }); put(b, F, 'cbox', 'K', [0.07, 0.07, 0.06], [0.14, 0.2, 0.03]); } }
        for (const s of [-1, 1]) { const F = on(b, S, 0, e0.y - 0.24, e0.z - 0.28, s, 0.5); if (F) { panel(b, F, 'M', 0.34, 0.2, 0.04, { bolt: 'L', bv: 0.03 }); put(b, F, 'box', 'K', [0.2, 0.02, 0.012], [0, 0, 0.042]); } }
      } else {
        // off to market: a daisy tucked behind one ear and a gingham neckerchief knotted at the back of the head
        { const F = on(b, S, 1, 0.26, e0.z - 0.5, 1, 0.7); if (F) { for (let i = 0; i < 6; i++) { const a = i * 1.047; put(b, F, 'ball', 'cream', [0.05, 1, 0.5, 1], [Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.035]); }
          put(b, F, 'ball', 'butter', [0.05], [0, 0, 0.05]); put(b, F, 'tbox', 'leaf', [0.1, 0.02, 0.18, 0.3, 0.3], [0.1, 0.1, 0.015], { rz: 0.8 }); } }
        { const F = on(b, S, 2, 0, S.min[1] + h * 0.42, -1, 0.3); if (F) { const q = 0.09;
          for (let r = 0; r < 3; r++) for (let c = -2 + r; c <= 2 - r; c++) put(b, F, 'box', (r + c + 4) % 2 ? 'tomato' : 'cream', [q, q, 0.02], [c * q, 0.06 - r * q, 0.014]);
          put(b, F, 'ball', 'tomato', [0.05], [0, 0.13, 0.03]); for (const sx of [-1, 1]) put(b, F, 'tbox', 'tomato', [0.07, 0.14, 0.02, 0.3, 1], [sx * 0.08, 0.17, 0.03], { rz: -sx * 0.9 }); } }
      }
      b.flex(0, false);
    },
    head_radar: (b, S, m, war) => {
      const top = S.max[1], h = S.max[1] - S.min[1];
      if (war) plates(S, b, { n: 2, seed: 'rd', w: 0.2, h: 0.12, th: 0.03, rows: 2, col: 'PD', col2: 'P', bolt: 'L', keep: (p, n) => Math.abs(n.x) > 0.5 && Math.abs(n.y) < 0.6 && p.y > top - h * 0.6 });
    },
    head_heavy: (b, S, m, war) => {
      const top = S.max[1], h = S.max[1] - S.min[1], ey = m.eyes[0] ? m.eyes[0].n.position.y : top - h * 0.45;
      if (war) { const F = on(b, S, 2, 0, ey + 0.18, 1, 0.5); if (F) { panel(b, F, 'PD', 0.42, 0.14, 0.045, { bolt: 'L', bv: 0.03 }); put(b, F, 'box', 'W', [0.32, 0.03, 0.02], [0, -0.03, 0.045]); } }
      else { const F = on(b, S, 1, 0, S.min[2] + (S.max[2] - S.min[2]) * 0.45, 1, 0.6); if (F) { put(b, F, 'torus', 'L', [0.1, 0.024], [0, 0, 0.04], { rx: Math.PI / 2, seg: 8 }); } }
    },
    head_sniper: (b, S, m, war) => {
      if (war) plates(S, b, { n: 2, seed: 'sn', w: 0.18, h: 0.12, th: 0.028, rows: 1, col: 'PD', col2: 'K', bolt: 'L', keep: (p, n) => n.x < -0.4 && Math.abs(n.y) < 0.5 });
      else { const F = on(b, S, 0, S.min[1] + (S.max[1] - S.min[1]) * 0.4, (S.min[2] + S.max[2]) * 0.5, -1, 0.5); if (F) put(b, F, 'ball', 'leaf', [0.055, 1.4, 0.5, 1], [0, 0, 0.02]); }
    },
    head_owl: (b, S, m, war) => {
      const ey = m.eyes[0] ? m.eyes[0].n.position.y : (S.min[1] + S.max[1]) * 0.5;
      if (war) { for (const s of [-1, 1]) { const F = on(b, S, 0, ey, (S.min[2] + S.max[2]) * 0.5, s, 0.5); if (F) panel(b, F, 'PD', 0.22, 0.22, 0.035, { bolt: 'L', bv: 0.02 }); } }
      else { const F = on(b, S, 2, 0, ey - 0.18, 1, 0.5); if (F) { for (const sx of [-1, 1]) put(b, F, 'tbox', 'tomato', [0.09, 0.07, 0.025, 0.4, 1], [sx * 0.06, 0, 0.02], { rz: sx * 1.4 }); put(b, F, 'ball', 'butter', [0.035], [0, 0, 0.03]); } }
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
    arms_std: (a, m, war, nb, mat) => {
      { // the shoulder shield is the widest flat face on the frame: it carries the frame's markings
        const stopP = (o) => o === a.upper || o === a.hand || o.name === 'shoulderMount', S = surface(a.pauld, stopP), b = nb();
        const zc = (S.min[2] + S.max[2]) / 2, hh = S.max[1] - S.min[1], u = widest(S, zc, a.side, S.min[1] + hh * 0.15, S.min[1] + hh * 0.6), F = on(b, S, 0, u, zc, a.side, 0.3);
        if (F && war) skirtArt(b, F, a.side, Math.min(1, (S.max[2] - S.min[2]) / 1.5));
        else if (F) { // market: a quilted patch with a cross-stitched heart, and a button
          put(b, F, 'rbox', 'cream', [0.34, 0.3, 0.03], [0, 0, 0.012], { bv: 0.05, rz: 0.1 });
          for (let i = 0; i < 8; i++) { const an = i * 0.785; put(b, F, 'box', 'tomato', [0.05, 0.014, 0.008], [Math.cos(an) * 0.15, Math.sin(an) * 0.13, 0.03], { rz: an + H }); }
          for (const sx of [-1, 1]) put(b, F, 'ball', 'tomato', [0.05, 1, 1, 0.4], [sx * 0.035, 0.02, 0.03]); put(b, F, 'tbox', 'tomato', [0.13, 0.08, 0.02, 0.1, 1], [0, -0.035, 0.03], { rx: Math.PI });
          put(b, F, 'cyl', 'butter', [0.045, 0.045, 0.02], [0.2, -0.17, 0.02], { out: true, seg: 8 }); }
        b.flex(0, false); fuse(a.pauld, b, mat, stopP);
      }
      if (war && a.upper) { // the upper arm is a slab of shield: a steel facing with the unit's bars, a hazard band and a grab rail
        const stopU = (o) => o === a.elbow, S = surface(a.upper, stopU), b = nb(), zc = (S.min[2] + S.max[2]) / 2, yc = (S.min[1] + S.max[1]) / 2, hh = S.max[1] - S.min[1], ww = S.max[2] - S.min[2];
        const F = on(b, S, 0, yc, zc, a.side, 0.1);
        if (F) { const L = ww * 0.78, Hh = hh * 0.7;
          panel(b, F, 'M', L, Hh, 0.04, { rim: 'L', bolt: 'L', bv: 0.03 });
          put(b, F, 'cbox', 'PD', [L * 0.62, Hh * 0.3, 0.025], [0, Hh * 0.2, 0.045], { bv: 0.015 });
          for (const dx of [-0.07, 0.07]) put(b, F, 'box', 'A', [0.05, Hh * 0.22, 0.01], [dx, Hh * 0.2, 0.06]);
          chevrons(b, F, 'W', 4, Hh * 0.2, L * 0.2, 0, -Hh * 0.2, 0.045, 0.7 * a.side);
          put(b, F, 'box', 'K', [L * 0.86, 0.016, 0.01], [0, 0, 0.042]);
          put(b, F, 'cyl', 'L', [0.02, 0.02, L * 0.6], [0, -Hh * 0.42, 0.07], { rz: -H, seg: 5 }); for (const dx of [-1, 1]) put(b, F, 'box', 'L', [0.03, 0.03, 0.06], [dx * L * 0.3, -Hh * 0.42, 0.04]); }
        b.flex(0, false); fuse(a.upper, b, mat, stopU);
      }
      if (!a.elbow) return; const stop = (o) => o === a.hand, S = surface(a.elbow, stop), b = nb(), zH = a.limb.zH;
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
