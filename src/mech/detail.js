// @ts-check
// Layered detail fitted to real geometry.
// Every part is one merged mesh, so secondary and tertiary detail (straps, buckles, overlapping plates, bolts, cuffs,
// joint balls) is measured off the part's own surface and merged into that same mesh: it costs triangles, never a draw call.
//   Cloud       points sampled over a surface: highest point near (x, z), nearest surface point, extents
//   fuse        merge a Builder's geometry into the mesh a node already has
//   surface     a node's triangles in its own frame, for placing things on it
//   band        a strap that follows the outline of a part round one axis, with buckle, studs and hanging plates
//   plates      overlapping plates laid on the surface, bolted at the corners
//   layerFrame  the standard layers for a whole frame (called at the end of assembly)
import * as THREE from 'three';
import { report } from '../core/report.js';
import { mergeIndexed } from '../gfx/geo-index.js';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { dressChassis } from './legs-polish.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _i = new THREE.Matrix4();
const _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3(), _e = new THREE.Euler();
const NO_RIBBON = new Set(['core_reactor', 'core_shark', 'core_newt', 'core_salamander', 'core_gecko', 'core_crab', 'core_oyster', 'core_prawn', 'core_sheep', 'core_viper', 'core_taco', 'core_avocado', 'core_benedict']);

// ---------------------------------------------------------------------------------------------
// Point cloud over a surface.
export class Cloud {
  constructor(P) {
    this.P = P; this.g = new Map(); this.h = new Map(); this.c = 0.06; this.hc = 0.18;
    this.min = [Infinity, Infinity, Infinity]; this.max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      const k = Math.floor(x / this.c) * 8192 + Math.floor(z / this.c), s = this.g.get(k);
      if (!s) this.g.set(k, [y, y]); else { if (y < s[0]) s[0] = y; if (y > s[1]) s[1] = y; }
      const hk = this._hk(Math.floor(x / this.hc), Math.floor(y / this.hc), Math.floor(z / this.hc)); let a = this.h.get(hk); if (!a) this.h.set(hk, (a = [])); a.push(i);
      for (let q = 0; q < 3; q++) { const v = P[i + q]; if (v < this.min[q]) this.min[q] = v; if (v > this.max[q]) this.max[q] = v; }
    }
  }
  _hk(a, b, c) { return (a + 512) * 1048576 + (b + 512) * 1024 + (c + 512); }
  // highest (or lowest) surface within r of (x, z); undefined when there is nothing there
  top(x, z, r = 0.1, low = false) {
    const c = this.c, n = Math.ceil(r / c); const ix = Math.floor(x / c), iz = Math.floor(z / c); let y;
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      if ((a * a + b * b) * c * c > (r + c) * (r + c)) continue;
      const s = this.g.get((ix + a) * 8192 + (iz + b)); if (!s) continue;
      const v = low ? s[0] : s[1]; if (y === undefined || (low ? v < y : v > y)) y = v;
    }
    return y;
  }
  // top with a widening search, and a fallback
  topW(x, z, r = 0.1, fb = 0) { for (const k of [1, 2, 4, 8]) { const y = this.top(x, z, r * k); if (y !== undefined) return y; } return fb; }
  // nearest surface point to (x, y, z) within maxR: [x, y, z, d] or null
  nearest(x, y, z, maxR = 0.6) {
    const P = this.P, c = this.hc, ix = Math.floor(x / c), iy = Math.floor(y / c), iz = Math.floor(z / c); let best = Infinity, bi = -1;
    for (let ring = 1; ring <= Math.ceil(maxR / c) + 1; ring++) {
      for (let a = -ring; a <= ring; a++) for (let b = -ring; b <= ring; b++) for (let d = -ring; d <= ring; d++) {
        if (Math.max(Math.abs(a), Math.abs(b), Math.abs(d)) !== ring && ring > 1) continue;
        const arr = this.h.get(this._hk(ix + a, iy + b, iz + d)); if (!arr) continue;
        for (const i of arr) { const q = (P[i] - x) ** 2 + (P[i + 1] - y) ** 2 + (P[i + 2] - z) ** 2; if (q < best) { best = q; bi = i; } }
      }
      if (bi >= 0 && best <= ((ring - 1) * c) ** 2) break;
    }
    if (bi < 0 || best > maxR * maxR) return null;
    return [P[bi], P[bi + 1], P[bi + 2], Math.sqrt(best)];
  }
  // furthest surface along +z (or -z) within r of (x, y)
  front(x, y, r = 0.12, back = false) {
    const P = this.P; let z;
    for (let i = 0; i < P.length; i += 3) { if ((P[i] - x) ** 2 + (P[i + 1] - y) ** 2 > r * r) continue; const v = P[i + 2]; if (z === undefined || (back ? v < z : v > z)) z = v; }
    return z;
  }
}

// Points over everything visible under objs, in `frame`'s coordinates, no further apart than sp.
export function sampleCloud(objs, frame, sp = 0.07, skip, hullOnly = false) { const it = sampleCloudSteps(objs, frame, sp, skip, hullOnly); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// the same, a few hundred triangles per step, for a frame made a stage at a time (its own matrices: another cloud may be sampled
// between its steps; nothing may move the objects meanwhile)
export function* sampleCloudSteps(objs, frame, sp = 0.07, skip, hullOnly = false) {
  const P = [], I = new THREE.Matrix4(), M = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), Cv = new THREE.Vector3(); let tris = 0;
  if (frame) { frame.updateMatrixWorld(true); I.copy(frame.matrixWorld).invert(); } else I.identity();
  const walk = function* (o) {
    if (!o || !o.visible || (skip && skip(o))) return;
    if (o.isMesh && o.geometry && o.geometry.attributes.position && o.layers.mask !== 2 && !(o.material && o.material.transparent)) {
      const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? (hullOnly && o.userData.hullIndices !== undefined ? Math.min(idx.count, o.userData.hullIndices) : idx.count) : (hullOnly && o.userData.hullVerts !== undefined ? Math.min(pos.count, o.userData.hullVerts) : pos.count); M.multiplyMatrices(I, o.matrixWorld);
      for (let i = 0; i + 2 < n; i += 3) {
        if (++tris % 300 === 0) yield;
        A.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(M); B.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(M); Cv.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(M);
        const e = Math.max(A.distanceTo(B), B.distanceTo(Cv), Cv.distanceTo(A)), k = Math.min(24, Math.max(1, Math.ceil(e / sp)));
        for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { const s = u / k, t = v / k, w = 1 - s - t; P.push(A.x * w + B.x * s + Cv.x * t, A.y * w + B.y * s + Cv.y * t, A.z * w + B.z * s + Cv.z * t); }
      }
    }
    for (const c of o.children) yield* walk(c);
  };
  for (const o of objs) if (o) { o.updateMatrixWorld(true); yield* walk(o); }
  return new Cloud(P);
}

// ---------------------------------------------------------------------------------------------
// Merge a Builder's pieces into the mesh `node` already carries (built in node's own frame). No new mesh unless there is none to join.
function hostMesh(node, key, stop) {
  if (node.userData && node.userData[key] && node.userData[key].parent) return node.userData[key];
  let found = null;
  const walk = (o, d) => { for (const c of o.children) { if (found) return; if (stop && stop(c)) continue; if (c.userData && c.userData[key] && c.userData[key].parent === c) { found = c.userData[key]; return; } if (d < 2 && !c.isMesh) walk(c, d + 1); } };
  walk(node, 0);
  return found;
}
export function fuse(node, b, mat, stop) {
  node.updateMatrixWorld(true);
  for (const key of ['solid', 'glow']) {
    const list = b[key]; if (!list.length) continue;
    const host = hostMesh(node, key, stop); if (!host) continue;
    const want = Object.keys(host.geometry.attributes);
    _m.copy(host.matrixWorld).invert().multiply(node.matrixWorld);
    const ident = _m.equals(_i.identity());
    let ok = true;
    for (const g of list) { if (!ident) g.applyMatrix4(_m); for (const k of Object.keys(g.attributes)) if (!want.includes(k)) g.deleteAttribute(k); for (const k of want) if (!g.attributes[k]) ok = false; }
    if (!ok) continue;
    let merged = null; try { merged = mergeIndexed([host.geometry, ...list]); } catch (e) { merged = null; }
    if (!merged) continue;
    host.geometry.dispose(); host.geometry = merged;
    for (const g of list) g.dispose();
    b[key] = [];
  }
  if (b.solid.length || b.glow.length) node.add(b.build(mat)); // nothing to join: it becomes its own piece
}

// ---------------------------------------------------------------------------------------------
// A node's own surface, in its frame: triangles for placing detail, with how far each one flexes.
export function surface(node, stop, extra, hullOnly = false) {
  node.updateMatrixWorld(true); _i.copy(node.matrixWorld).invert();
  const tris = []; let total = 0; const V = [];
  const walk = (o) => {
    if (!o.visible || (stop && stop(o))) return;
    if (o.isMesh && o.geometry && o.geometry.attributes.position && o.geometry.attributes.normal && o.layers.mask !== 2) {
      const pos = o.geometry.attributes.position, idx = o.geometry.index, fx = o.geometry.attributes.aFx, n = idx ? (hullOnly && o.userData.hullIndices !== undefined ? Math.min(idx.count, o.userData.hullIndices) : idx.count) : (hullOnly && o.userData.hullVerts !== undefined ? Math.min(pos.count, o.userData.hullVerts) : pos.count); _m.multiplyMatrices(_i, o.matrixWorld);
      for (let i = 0; i + 2 < n; i += 3) {
        const i0 = idx ? idx.getX(i) : i, a = new THREE.Vector3().fromBufferAttribute(pos, i0).applyMatrix4(_m), b = new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(_m), c = new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(_m);
        const fw = fx ? fx.getW(i0) : 0;
        V.push(a.x, a.y, a.z, fw, b.x, b.y, b.z, fw, c.x, c.y, c.z, fw);
        _a.subVectors(b, a); _b.subVectors(c, a); const nn = new THREE.Vector3().crossVectors(_a, _b), ar = nn.length() / 2; if (ar < 0.0015) continue;
        nn.normalize(); total += ar; tris.push({ a, b, c, n: nn, ar, acc: total, fw });
      }
    }
    for (const c of o.children) walk(c);
  };
  walk(node); if (extra) for (const e of extra) if (e) { e.updateMatrixWorld(true); walk(e); } // extra: other nodes measured in this node's frame (things worn over it)
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < V.length; i += 4) for (let q = 0; q < 3; q++) { const v = V[i + q]; if (v < min[q]) min[q] = v; if (v > max[q]) max[q] = v; }
  return { tris, total, V, min, max, node };
}
export function rng(seed) { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; }; }

// box-shaped piece with its long side along `tx`, its width along `ty` and its thickness along the outward `tz`
export function oriented(b, kind, col, L, w, th, p, tx, ty, tz, bv) {
  _bx.copy(tx).normalize(); _bz.copy(tz).addScaledVector(_bx, -tz.dot(_bx)).normalize(); _by.crossVectors(_bz, _bx);
  if (_by.dot(ty) < 0) { _by.negate(); _bx.negate(); }
  _m.makeBasis(_bx, _by, _bz); _e.setFromRotationMatrix(_m, 'XYZ');
  if (kind === 'cbox') b.cbox(col, L, w, th, p.x, p.y, p.z, bv ?? 0.015, _e.x, _e.y, _e.z);
  else if (kind === 'rbox') b.rbox(col, L, w, th, p.x, p.y, p.z, bv ?? 0.02, _e.x, _e.y, _e.z);
  else b.box(col, L, w, th, p.x, p.y, p.z, _e.x, _e.y, _e.z);
}

// A strap round a part. axis: 0 x, 1 y, 2 z (the strap circles this axis at coordinate t).
// o: { w width, th thickness, n segments, tol, col, arc:[a0,a1] (radians, only part of the way round), clear(p) (true: no segment centred at p), lift,
//      buckle:{ at angle, col, w, h }, studs:{ col, every, s }, hang:{ col, len, w, every, th, trim }, bow:{ at, col } }
// Returns the ring it followed ({ pts, out, med, c }) or null when there is nothing to wrap.
const AX = [[2, 1], [0, 2], [0, 1]]; // the two in-plane axes for each strap axis
const setV = (v, ai, t, p, q) => { const [iu, iv] = AX[ai]; const a = [0, 0, 0]; a[ai] = t; a[iu] = p; a[iv] = q; return v.set(a[0], a[1], a[2]); };
export function ringOf(S, axis, t, o = {}) {
  const [iu, iv] = AX[axis], V = S.V, tol = o.tol ?? 0.07, N = o.n ?? 16;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, cnt = 0, fw = 0;
  for (let i = 0; i < V.length; i += 4) { if (Math.abs(V[i + axis] - t) > tol) continue; const u = V[i + iu], v = V[i + iv]; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; cnt++; fw += V[i + 3]; }
  if (cnt < 6) return null;
  const cu = o.cu ?? (u0 + u1) / 2, cv = o.cv ?? (v0 + v1) / 2, R = new Array(N).fill(0);
  for (let i = 0; i < V.length; i += 4) { if (Math.abs(V[i + axis] - t) > tol) continue; const du = V[i + iu] - cu, dv = V[i + iv] - cv, r = Math.hypot(du, dv); if (r < 1e-4) continue; let k = Math.round((Math.atan2(dv, du) / (Math.PI * 2)) * N); k = ((k % N) + N) % N; if (r > R[k]) R[k] = r; }
  const full = R.filter((r) => r > 0).sort((a, b) => a - b); if (full.length < N * 0.4) return null;
  const med = full[full.length >> 1], cap = med * (o.cap ?? 1.3);
  for (let k = 0; k < N; k++) if (R[k] > cap) R[k] = cap;
  for (let pass = 0; pass < 3; pass++) for (let k = 0; k < N; k++) if (!R[k]) { const a = R[(k + N - 1) % N], b = R[(k + 1) % N]; if (a && b) R[k] = (a + b) / 2; else if (a || b) R[k] = a || b; }
  for (let k = 0; k < N; k++) { if (!R[k]) R[k] = med; const a = R[(k + N - 1) % N], b = R[(k + 1) % N]; if (R[k] < (a + b) * 0.36) R[k] = (a + b) * 0.45; } // no deep notches: a strap pulls tight across a gap
  const pts = [], out = [];
  for (let k = 0; k < N; k++) { const an = (k / N) * Math.PI * 2, r = R[k] + (o.lift ?? 0); pts.push(setV(new THREE.Vector3(), axis, t, cu + Math.cos(an) * r, cv + Math.sin(an) * r)); out.push(setV(new THREE.Vector3(), axis, 0, Math.cos(an), Math.sin(an))); }
  return { pts, out, med, R, N, axis, t, c: setV(new THREE.Vector3(), axis, t, cu, cv), fw: fw / cnt, ax: setV(new THREE.Vector3(), axis, 1, 0, 0) };
}
// The box `root` fills in `node`'s frame (leaving out the subtree at `stop`), or null when it is empty. Hull dressing laid on
// after the tail and crest are seated (the war belt and its tassets, the spine conduit) keeps clear of the tail's collar and the
// crest's base this way: laid through them, it buried their roots in the hull. tailCollar: a tail's root and first link only.
const _tb = new THREE.Box3(), _tm = new THREE.Matrix4(), _tn = new THREE.Matrix4();
export function boxIn(root, node, stop = null) {
  if (!root || !node) return null;
  const box = new THREE.Box3(); node.updateMatrixWorld(true); root.updateMatrixWorld(true); _tm.copy(node.matrixWorld).invert();
  const walk = (o) => { if (o === stop || !o.visible) return; if (o.isMesh && o.geometry && o.geometry.attributes.position) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); _tn.multiplyMatrices(_tm, o.matrixWorld); box.union(_tb.copy(/** @type {THREE.Box3} */ (o.geometry.boundingBox)).applyMatrix4(_tn)); } for (const c of o.children) walk(c); };
  walk(root);
  return box.isEmpty() ? null : box;
}
export const tailCollar = (m, node) => (m.tail && m.tail.segs && m.tail.segs[0] ? boxIn(m.tail.root, node, m.tail.segs[1] || null) : null);
export function band(S, b, axis, t, o = {}) {
  const ring = ringOf(S, axis, t, o); if (!ring) return null;
  const { pts, out, N, ax } = ring, w = o.w ?? 0.08, th = o.th ?? 0.03, col = o.col ?? 'K';
  const inArc = (k) => { if (!o.arc) return true; let an = (k / N) * Math.PI * 2; if (an > Math.PI) an -= Math.PI * 2; return an >= o.arc[0] && an <= o.arc[1]; };
  const pf = b.fk, pt = b.ftip; if (ring.fw > 0.02) b.flex(ring.fw, false);
  const mid = new THREE.Vector3(), tx = new THREE.Vector3(), oz = new THREE.Vector3(), p = new THREE.Vector3();
  for (let k = 0; k < N; k++) {
    const k1 = (k + 1) % N; if (!inArc(k) || !inArc(k1)) continue;
    mid.addVectors(pts[k], pts[k1]).multiplyScalar(0.5); if (o.clear && o.clear(mid)) continue;
    tx.subVectors(pts[k1], pts[k]); const L = tx.length(); oz.addVectors(out[k], out[k1]).normalize();
    p.copy(mid).addScaledVector(oz, th * 0.2);
    oriented(b, 'box', col, L + th * 1.2, w, th, p, tx, ax, oz);
    if (o.edge) { for (const s of [-1, 1]) { p.copy(mid).addScaledVector(oz, th * 0.35).addScaledVector(ax, s * (w / 2 - 0.012)); oriented(b, 'box', o.edge, L + th * 1.2, 0.024, th, p, tx, ax, oz); } }
    if (o.studs && k % (o.studs.every ?? 2) === 0) { const s = o.studs.s ?? 0.035; p.copy(mid).addScaledVector(oz, th * 0.75); oriented(b, 'box', o.studs.col ?? 'L', s, s, s, p, tx, ax, oz); }
    if (o.hang && k % (o.hang.every ?? 1) === 0) {
      const h = o.hang, hl = h.len ?? 0.2, lay = (k / (h.every ?? 1)) % 2, dn = h.dir ?? -1;
      p.copy(mid).addScaledVector(ax, dn * (w * 0.3 + hl / 2)).addScaledVector(oz, th * 0.5 + lay * (h.th ?? 0.03) * 0.9 + (h.flare ?? 0.02));
      oriented(b, h.kind ?? 'cbox', h.col ?? 'PD', (h.w ?? L * 1.25), hl, h.th ?? 0.03, p, tx, ax, oz, 0.012);
      if (h.trim) { p.addScaledVector(ax, dn * (hl / 2 - 0.02)).addScaledVector(oz, (h.th ?? 0.03) * 0.5); oriented(b, 'box', h.trim, (h.w ?? L * 1.25) * 0.94, 0.03, 0.02, p, tx, ax, oz); }
      if (h.rivet) { p.copy(mid).addScaledVector(ax, dn * (w * 0.3 + 0.045)).addScaledVector(oz, th * 0.5 + lay * (h.th ?? 0.03) * 0.9 + (h.flare ?? 0.02) + (h.th ?? 0.03) * 0.6); oriented(b, 'box', h.rivet, 0.03, 0.03, 0.03, p, tx, ax, oz); }
    }
  }
  const at = (ang) => { let k = Math.round((ang / (Math.PI * 2)) * N); k = ((k % N) + N) % N; return k; };
  if (o.buckle) { const k = at(o.buckle.at ?? 0), bw = o.buckle.w ?? w * 1.5, bh = o.buckle.h ?? w * 1.6; tx.subVectors(pts[(k + 1) % N], pts[(k + N - 1) % N]);
    p.copy(pts[k]).addScaledVector(out[k], th * 0.9); oriented(b, 'cbox', o.buckle.col ?? 'L', bw, bh, th * 1.5, p, tx, ax, out[k], 0.012);
    p.copy(pts[k]).addScaledVector(out[k], th * 1.7); oriented(b, 'box', col, bw * 0.34, bh * 0.56, th * 0.6, p, tx, ax, out[k]); }
  if (o.bow) { const k = at(o.bow.at ?? 0), c2 = o.bow.col ?? col, s = o.bow.s ?? w * 1.5; tx.subVectors(pts[(k + 1) % N], pts[(k + N - 1) % N]).normalize();
    p.copy(pts[k]).addScaledVector(out[k], th + s * 0.3);
    for (const sd of [-1, 1]) { b.ball(c2, s * 0.62, 0, p.x + tx.x * sd * s * 0.62, p.y + tx.y * sd * s * 0.62, p.z + tx.z * sd * s * 0.62, 1, 1, 1); const q = _c.copy(p).addScaledVector(tx, sd * s * 0.4).addScaledVector(ax, -s * 0.8); b.ball(c2, s * 0.36, 0, q.x, q.y, q.z, 1, 1, 1); }
    b.ball(o.bow.knot ?? c2, s * 0.36, 0, p.x, p.y, p.z); }
  b.flex(pf || 0, pt);
  return ring;
}

// Overlapping plates on the surface. o: { n sets, w, h, th, col, col2, bolt, keep(p, n) -> bool, seed, rows, patch }
function pick(S, r) { const t = r() * S.total; let lo = 0, hi = S.tris.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (S.tris[m].acc < t) lo = m + 1; else hi = m; } return S.tris[lo]; }
function nearTri(S, p) { let best = null, bd = Infinity; for (const T of S.tris) { const d = (T.a.x - p.x) ** 2 + (T.a.y - p.y) ** 2 + (T.a.z - p.z) ** 2; if (d < bd) { bd = d; best = T; } } return best; }
const UP = new THREE.Vector3(0, 1, 0), FW = new THREE.Vector3(0, 0, 1);
export function plates(S, b, o = {}) {
  if (!S.tris.length) return 0;
  const r = rng(o.seed ?? 'p'), n = o.n ?? 2, w = o.w ?? 0.26, h = o.h ?? 0.2, th = o.th ?? 0.035, rows = o.rows ?? 2;
  const p = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), q = new THREE.Vector3(), nn = new THREE.Vector3(), done = [];
  let made = 0;
  for (let tries = 0; tries < n * 40 && made < n; tries++) {
    const T = pick(S, r), u0 = r(), v0 = r(), u = u0 + v0 > 1 ? 1 - u0 : u0, v = u0 + v0 > 1 ? 1 - v0 : v0;
    p.copy(T.a).addScaledVector(_a.subVectors(T.b, T.a), u).addScaledVector(_b.subVectors(T.c, T.a), v);
    if (o.keep && !o.keep(p, T.n)) continue;
    if (done.some((d) => d.distanceTo(p) < Math.max(w, h * rows) * 1.05)) continue;
    done.push(p.clone());
    t1.crossVectors(Math.abs(T.n.y) > 0.9 ? FW : UP, T.n).normalize(); t2.crossVectors(T.n, t1).normalize(); // t2 points up the surface
    const pf = b.fk, pt = b.ftip; if (T.fw > 0.02) b.flex(T.fw, false);
    for (let row = 0; row < rows; row++) { // laid from the bottom up, each overlapping the one below
      q.copy(p).addScaledVector(t2, (row - (rows - 1) / 2) * h * 0.72);
      const N2 = row === (rows >> 1) ? T : nearTri(S, q); nn.copy(N2.n).lerp(T.n, 0.5).normalize();
      const d = _c.subVectors(q, N2.a).dot(N2.n); q.addScaledVector(N2.n, -d);       // onto the surface under it
      q.addScaledVector(nn, th * 0.5 - 0.006 + row * th * 0.55);
      const k = 1 - row * 0.1;
      oriented(b, o.patch ? 'rbox' : 'cbox', row % 2 && o.col2 ? o.col2 : o.col ?? 'PD', w * k, h, th, q, t1, t2, nn, o.patch ? 0.03 : 0.014);
      if (o.bolt) for (const s of [-1, 1]) { _c.copy(q).addScaledVector(t1, s * w * k * 0.36).addScaledVector(t2, h * 0.26).addScaledVector(nn, th * 0.6); const bs = o.boltS ?? 0.034; if (o.patch) oriented(b, 'box', o.bolt, bs * 1.6, bs * 0.5, bs * 0.5, _c, t2, t1, nn); else oriented(b, 'box', o.bolt, bs, bs, bs, _c, t1, t2, nn); }
    }
    b.flex(pf || 0, pt);
    made++;
  }
  return made;
}

// ---------------------------------------------------------------------------------------------
// The standard layers for a whole frame. Player frames get the full set; hostiles a lighter one (there are a dozen on screen).
const H = Math.PI / 2;
export const DETAIL = { on: true, lite: false }; // switch for measuring what the layers cost (and a quality lever)
export function layerFrame(m, pal, mat) { const it = layerSteps(m, pal, mat); while (!it.next().done) { /* all at once */ } }
// the same, a piece of dressing per step (the pieces are made in the same order either way)
export function* layerSteps(m, pal, mat) {
  if (!DETAIL.on) return;
  const war = !!Theme.idx, full = !!m.useTiers, N = full ? 16 : 10, lo = m.loadout;
  const strap = war ? 'K' : 'woodD', metal = war ? 'L' : 'butter', plate = war ? 'PD' : 'SL', cloth = war ? 'B' : 'tomato';
  const nb = (p = pal) => { const b = new Builder(p); b.ao = 0.12; return b; };
  const armPal = m.armsPal || pal, legPal = m.legsPal || pal, headPal = m.headPal || pal;
  const jobs = [], safe = (fn) => { jobs.push(fn); };

  // ---- arms: a strap on the upper arm, a cuff and a joint ball at the wrist, plates on the pauldron ----
  for (const a of m.arms) {
    const hand = a.hand;
    if (a.limb && a.elbow) {
      safe(() => { // forearm: wrist cuff and the wrist joint itself
        const S = surface(a.elbow, (o) => o === hand), b = nb(armPal), zH = a.limb.zH;
        const ring = band(S, b, 2, zH * 0.5, { n: N, w: 0.07, th: 0.028, col: strap, buckle: full && !war ? { at: a.side > 0 ? 0 : Math.PI, col: metal } : null }); // war: a plain cuff (studs and buckles were noise at any size)
        const R = ring ? ring.med : 0.16, cx = ring ? ring.c.x : 0, cy = ring ? ring.c.y : 0;
        if (war) { b.ball('K', R * 0.74, 1, cx, cy, zH - 0.02); b.torus('L', R * 0.8, 0.022, cx, cy, zH - 0.09, 0, 0, 0, 10); if (full) b.axle('L', R * 0.2, R * 1.9, 6, cx, cy, zH - 0.02); }
        else { b.ball('S', R * 0.8, 1, cx, cy, zH - 0.03); b.torus(cloth, R * 0.92, 0.035, cx, cy, zH - 0.14, 0, 0, 0, 10); }
        fuse(a.elbow, b, mat, (o) => o === hand);
        a.wristR = R;
      });
      if (full && !war) safe(() => { // upper arm (market only: in the war layer the upper arm stays a clean plane under the shoulder drape)
        const S = surface(a.upper, (o) => o === a.elbow), b = nb(armPal), yE = a.limb.yE;
        band(S, b, 1, yE * 0.34, { n: N, w: 0.07, th: 0.028, col: strap, buckle: { at: a.side > 0 ? 0 : Math.PI, col: metal }, hang: war ? { col: plate, len: Math.abs(yE) * 0.3, every: 2, rivet: 'L', th: 0.03 } : null, arc: war ? (a.side > 0 ? [-1.6, 1.6] : null) : null });
        fuse(a.upper, b, mat, (o) => o === a.elbow);
      });
    }
    if (full && !a.pauld.getObjectByName('shoulderMount')) safe(() => { // pauldron: overlapping plates over the top (left clear when something is mounted there)
      const stop = (o) => o === a.upper || o === hand || o.name === 'shoulderMount', S = surface(a.pauld, stop), b = nb(armPal);
      plates(S, b, { n: 1, seed: lo.arms + a.side, w: 0.3, h: 0.17, th: 0.035, rows: 3, col: war ? 'PD' : 'SL', col2: war ? 'P' : 'S', bolt: war ? 'L' : 'woodD', patch: !war, keep: (p, n) => n.y > 0.25 && n.x * a.side > -0.2 && p.y > S.min[1] + (S.max[1] - S.min[1]) * 0.45 });
      fuse(a.pauld, b, mat, stop);
    });
  }

  // ---- legs: a strap on the thigh, a cuff above the ankle and a real ankle joint ----
  if (m.walker) for (const leg of m.walker.legs) {
    const L1 = leg.L1 / (leg.fk || 1), L2 = leg.L2 / (leg.fk || 1);
    let R = (leg.r ?? L2 * 0.2) * 0.95;
    safe(() => {
      const S = surface(leg.lower), b = nb(legPal);
      const ring = band(S, b, 1, -L2 * 0.78, { n: N, w: 0.075, th: 0.03, col: strap, buckle: full && !war ? { at: H, col: metal } : null, edge: !war && full ? 'cream' : null });
      if (ring) R = ring.med;
      if (false) band(S, b, 1, -L2 * 0.26, { n: N, w: 0.06, th: 0.026, col: strap, hang: { col: plate, len: L2 * 0.22, every: 2, rivet: 'L' }, arc: [0.2, Math.PI - 0.2] });
      fuse(leg.lower, b, mat);
    });
    if (full && !war) safe(() => {
      const S = surface(leg.upper), b = nb(legPal);
      band(S, b, 1, -L1 * 0.5, { n: N, w: 0.08, th: 0.03, col: strap, buckle: { at: H, col: metal }, hang: war ? { col: plate, len: L1 * 0.2, every: 2, rivet: 'L' } : null, arc: war ? [0.3, Math.PI - 0.3] : null });
      fuse(leg.upper, b, mat);
    });
    safe(() => { // the ankle: a ball the shin turns on, pinned through in the war layer
      const b = nb(legPal), FS = surface(leg.foot);
      if (FS.max[2] > 0) leg.toeL = Math.max(0.16, FS.max[2]) * (leg.fk || 1); // how far the toes reach past the ankle: limits how far the foot may tip
      if (war) { b.ball('K', R * 0.86, 1, 0, 0.02, 0); b.axle('L', R * 0.3, R * 2.1, 6, 0, 0.02, 0); if (full) b.sym((s) => b.cbox('PD', 0.05, R * 1.3, R * 1.2, s * R * 0.98, -0.02, 0, 0.015)); }
      else { b.ball('S', R * 0.9, 1, 0, 0.02, 0); if (full) b.torus(cloth, R * 0.98, 0.03, 0, 0.1, 0, H, 0, 0, 10); }
      fuse(leg.foot, b, mat);
    });
  } else safe(() => dressChassis(m, legPal, mat));

  // ---- body: a strap round the belt line with a buckle, pouches or a bow; plates up the flanks in the war layer ----
  const C = m.core, fk = m.coreBase || 1;
  if (!m.sleeper) safe(() => {
    const S = surface(C.group, null, null, true), b = nb(pal), BP = m.bodyProfile, y = (BP.beltY + (war ? 0.12 : 0.16)) / fk;
    if (war) {
      const tc = tailCollar(m, C.group), hl = 0.22 / fk, gap = 0.1 / fk; // the belt and its tassets stop either side of a tail's collar
      band(S, b, 1, y, { n: full ? 20 : 12, w: 0.09 / fk, th: 0.035, col: 'K', tol: 0.06, cap: 1.25, buckle: { at: H - 0.6, col: 'L', w: 0.16, h: 0.15 },
        hang: full ? { col: 'PD', len: hl, every: 2, th: 0.03 } : null, // a skirt of plain tassets: one bold break at the waist, no studs, rivets or trim
        clear: tc ? (p) => p.z < tc.max.z + gap && p.x > tc.min.x - gap && p.x < tc.max.x + gap && p.y > tc.min.y - hl - gap && p.y < tc.max.y + gap : null });
      if (full) plates(S, b, { n: 2, seed: lo.core, w: 0.34, h: 0.22, th: 0.035, rows: 2, col: 'PD', col2: 'P', bolt: 'L', keep: (p, n) => Math.abs(n.y) < 0.5 && n.z < 0.35 && p.y > y + 0.25 && Math.abs(n.x) > 0.3 });
    } else if (full && !NO_RIBBON.has(lo.core)) {
      band(S, b, 1, y, { n: 20, w: 0.075 / fk, th: 0.028, col: 'B', tol: 0.06, cap: 1.0, edge: 'cream', bow: { at: -Math.PI + 0.35, col: 'B', knot: 'butter', s: 0.095 } }); // drawn in to the body's own girth, with the bow tucked behind the shoulder
    }
    fuse(C.group, b, mat);
  });

  // ---- head: riveted plates over the crown (war) ----
  if (war && full) safe(() => {
    const Hd = m.head.group, stop = (o) => o.name === 'tierCrest' || m.eyes.some((e) => e.n === o) || (m.mouths || []).includes(o), S = surface(Hd, stop, null, true), b = nb(headPal), top = S.max[1], h = S.max[1] - S.min[1];
    plates(S, b, { n: 1, seed: lo.head, w: 0.24, h: 0.14, th: 0.03, rows: 2, col: 'PD', col2: 'P', bolt: 'L', keep: (p, n) => n.y > 0.5 && n.z < 0.3 && p.y > top - h * 0.4 && Math.abs(p.x) < 0.3 });
    fuse(Hd, b, mat, stop);
  });

  // ---- packs: a strap round each with a buckle at the back ----
  for (const u of m.backs) {
    if (u.kind === 'none' || !u.group.children.length) continue;
    safe(() => {
      const stop = (o) => !!(o.userData && o.userData.moving), S = surface(u.group, stop), b = nb(u.pal || pal), y = S.min[1] + (S.max[1] - S.min[1]) * 0.36;
      band(S, b, 1, y, { n: N, w: 0.07, th: 0.03, col: strap, cap: 1.3, buckle: { at: -H, col: metal }, bow: !war && full ? { at: -H + 0.9, col: cloth, s: 0.1 } : null });
      fuse(u.group, b, mat, stop);
    });
  }
  for (const fn of jobs) { try { fn(); } catch (e) { report('detail:layer', e); /* decoration only */ } yield; }
}

// ---------------------------------------------------------------------------------------------
// Weapons: a second and third layer on every weapon build, measured off the weapon's own body and merged into the piece its
// fittings already are (no new mesh). War: clamp bands with studs, bolted side housings, rivet lines. Market: twine wraps,
// a ribbon with a bow, a stitched gingham label and a scatter of sprinkles. Where they land is drawn from the weapon's id, so no two match.
// Nothing here touches the muzzle point or anything the rig moves.
export function rivets(S, b, o = {}) {
  const r = rng(o.seed ?? 'r'), n = o.n ?? 6, s = o.s ?? 0.026, cols = o.cols || ['L']; let made = 0;
  const p = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  for (let tries = 0; tries < n * 30 && made < n; tries++) {
    const T = pick(S, r), u0 = r(), v0 = r(), u = u0 + v0 > 1 ? 1 - u0 : u0, v = u0 + v0 > 1 ? 1 - v0 : v0;
    p.copy(T.a).addScaledVector(_a.subVectors(T.b, T.a), u).addScaledVector(_b.subVectors(T.c, T.a), v);
    if (o.keep && !o.keep(p, T.n)) continue;
    t1.crossVectors(Math.abs(T.n.y) > 0.9 ? FW : UP, T.n).normalize(); t2.crossVectors(T.n, t1).normalize(); p.addScaledVector(T.n, s * 0.3);
    if (o.ball) b.ball(cols[made % cols.length], s * 0.6, 0, p.x, p.y, p.z); else oriented(b, 'box', cols[made % cols.length], s, s, s, p, t1, t2, T.n);
    made++;
  }
  return made;
}
// points spread evenly over a surface's triangles (stride 4, like S.V): what a strap is wrapped round when the faces are big and flat
function spread(S, sp = 0.045) {
  const V = [];
  for (const T of S.tris) { const e = Math.max(T.a.distanceTo(T.b), T.b.distanceTo(T.c), T.c.distanceTo(T.a)), k = Math.min(14, Math.max(1, Math.ceil(e / sp)));
    for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { const s = u / k, t = v / k, w = 1 - s - t; V.push(T.a.x * w + T.b.x * s + T.c.x * t, T.a.y * w + T.b.y * s + T.c.y * t, T.a.z * w + T.b.z * s + T.c.z * t, T.fw); } }
  return V;
}
const WSURF = new Map();
export function layerWeapon(id, W, b, fit = '') {
  if (!DETAIL.on || !W || !W.group) return;
  try {
    const war = !!Theme.idx, G = W.group; let nv = 0; G.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position) nv += o.geometry.attributes.position.count; });
    const key = id + '|' + Theme.idx + '|' + nv; let S = WSURF.get(key);
    if (!S) { const s0 = surface(G); S = { tris: s0.tris, total: s0.total, V: spread(s0), min: s0.min, max: s0.max }; WSURF.set(key, S); if (WSURF.size > 200) WSURF.delete(WSURF.keys().next().value); }
    if (S.tris.length < 8) return;
    const r = rng('w' + id), mz = W.muzzle ? W.muzzle[2] : S.max[2], z0 = Math.max(S.min[2], -0.05), z1 = Math.min(S.max[2], mz), len = z1 - z0; if (len < 0.45) return;
    const lite = DETAIL.lite, melee = lite || /^pommel/.test(fit), t1 = z0 + len * (melee ? 0.1 : 0.2 + r() * 0.12), t2 = z0 + len * (0.52 + r() * 0.22), side = r() < 0.5 ? 1 : -1;
    const body = (p) => p.z > z0 + 0.04 && p.z < z1 - 0.12;
    if (war) {
      band(S, b, 2, t1, { n: 8, w: 0.05, th: 0.022, tol: 0.035, cap: 1.05, col: 'K' }); r(); // hierarchy pass: one clamp band and one bolted housing per weapon; studs, the second band, rivet lines and hazard pips are gone
      plates(S, b, { n: 1, seed: 'wp' + id, w: 0.24 + r() * 0.06, h: 0.1, th: 0.022, rows: 2, col: 'M', col2: 'K', bolt: 'L', boltS: 0.022, keep: (p, n) => Math.abs(n.x) > 0.6 && body(p) });
    } else {
      for (const dz of [0, 0.05]) band(S, b, 2, t1 + dz, { n: 8, w: 0.026, th: 0.02, tol: 0.035, cap: 1.0, col: 'woodD' });
      if (!melee) band(S, b, 2, t2, { n: 8, w: 0.05, th: 0.02, tol: 0.035, cap: 1.0, col: r() < 0.5 ? 'tomato' : 'butter', bow: { at: Math.PI / 2 + side * 0.9, col: 'tomato', knot: 'butter', s: 0.07 } });
      plates(S, b, { n: 1, seed: 'wp' + id, w: 0.17, h: 0.075, th: 0.018, rows: 2, col: 'cream', col2: 'tomato', bolt: 'woodD', boltS: 0.02, patch: true, keep: (p, n) => n.x * side > 0.6 && body(p) });
      rivets(S, b, { n: melee ? 4 : 6, seed: 'ws' + id, s: 0.03, cols: ['butter', 'tomato', 'icing', 'leaf'], keep: (p, n) => n.y > 0.4 && body(p) });
    }
    b.flex(0, false);
  } catch (e) { report('detail:bellows', e); /* decoration only */ }
}
