// @ts-check
// War-layer wiring.
// A war frame is threaded with cable, in two kinds of geometry:
//   runs      conduit clipped down along a part's own measured surface, with a socket at each end. Merged into the mesh
//             the part already is (detail.js fuse), so they cost triangles and never a draw call.
//   harness   everything that spans two moving parts: the slack loop over each joint, the feed into each weapon, the
//             neck bundle, the Chorus's control wires. One skinned mesh per frame (two on a held frame: its Chorus
//             wires glow and pulse). Every vertex is weighted between the two parts its cable joins, so the loops
//             follow the rig on the GPU; the frame's own sway uniform makes the slack swing. No per-frame CPU work.
// Three cable types, used the same way everywhere:
//   conduit   ribbed red trunk line (power from the hull: spine, shoulders, neck)        power: the teal one, into energy weapons
//   tube      olive fluid line (hydraulics: hips, knees, flame and mortar feeds)
//   bundle    three thin wires, teal / brass / black (signal: wrists, ankles, packs)
// Damage: at two thirds and one third health a share of the loops part and hang, sparking. That is a change of draw range
// on the one mesh (the sections are laid out so each stage is one contiguous run), not a rebuild.
import * as THREE from 'three';
import { DEBUG, report } from '../core/report.js';
import { mergeIndexed } from '../gfx/geo-index.js';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { surface, ringOf, fuse, oriented, rng, tailCollar, boxIn } from './detail.js';
import { PARTS } from './parts.js';

export const WIRES = { on: true, dry: false, fx: /** @type {WeakRef<any> | null} */ (null) }; // dry: route everything but fuse nothing (the audit measures against the bare parts)
export const setWireFx = (fx) => { WIRES.fx = fx ? new WeakRef(fx) : null; }; // the battle's effects, held weakly: a finished battle is not kept alive by its sparks
if (DEBUG && typeof window !== 'undefined') window.__hpWires = WIRES; // switch for comparing against the unwired frame

// Palette discipline: ONE cable accent (the red key conduits); every other line is neutral rubber or steel, so the wiring reads
// as a few bold drapes instead of coloured noise. TEAL / OLIVE / BRASS keep their names (power, fluid, belt) but are neutral now.
// PALE is the Chorus's own colour (the pink of its nodes and of the beads in the remains): only a held frame carries it.
const RED = 0xd9482f, TEAL = 0x4a505c, OLIVE = 0x4e5248, BRASS = 0x9a8650, BLACK = 0x1c1d22, STEEL = 0x8c94a3, DARK = 0x3a3e48, PALE = 0xff78dc, HOT = 0xffb040, SLIME = 0xb4cc2c, WARN = 0x2a2c33;
const TYPES = {
  // few and bold: at fight zoom a cable is two or three art pixels across, so the key runs are thick and their ribs only a shade darker
  conduit: { r: 0.088, rib: 0.76, c: RED },
  power: { r: 0.066, rib: 0.82, c: TEAL },
  tube: { r: 0.058, rib: 1, c: OLIVE },
  bundle: { r: 0.034, strands: [DARK, 0x5c626e] },
  chorus: { r: 0.084, rib: 1, c: PALE, glow: 1.3 }, // (was 3.2: three times over white, the "pink" wire rendered as a white one) // its plugs (1.7 r) are the pink beads that mark a held frame from across the field
};
const girth = (type) => { const T = TYPES[type]; return T.strands ? T.r * 2.05 : T.r; };
// what feeds each kind of weapon
const FEED = { bullet: 'belt', shell: 'belt', missile: 'bundle', laser: 'power', plasma: 'power', rail: 'power', flame: 'tube', lob: 'tube', blade: 'bundle' };

const UP = new THREE.Vector3(0, 1, 0), FW = new THREE.Vector3(0, 0, 1), IDENT = new THREE.Matrix4();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------------------------------------
// Closest point on a part's real surface.
function closestOnTri(p, a, b, c, out) {
  const ab = _a.subVectors(b, a), ac = _b.subVectors(c, a), ap = _c.subVectors(p, a);
  const d1 = ab.dot(ap), d2 = ac.dot(ap); if (d1 <= 0 && d2 <= 0) return out.copy(a);
  const bp = _d.subVectors(p, b), d3 = ab.dot(bp), d4 = ac.dot(bp); if (d3 >= 0 && d4 <= d3) return out.copy(b);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return out.copy(a).addScaledVector(ab, d1 / (d1 - d3));
  const cp = _d.subVectors(p, c), d5 = ab.dot(cp), d6 = ac.dot(cp); if (d6 >= 0 && d5 <= d6) return out.copy(c);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return out.copy(a).addScaledVector(ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return out.copy(b).addScaledVector(_d.subVectors(c, b), w); }
  const dn = 1 / (va + vb + vc); return out.copy(a).addScaledVector(ab, vb * dn).addScaledVector(ac, vc * dn);
}
// { p, n, d } on S nearest to q, or null when nothing is within maxR. `want` (a direction) prefers faces turned that way.
function snap(S, q, maxR = 0.6, want) {
  let best = maxR, bp = null, bn = null, bf = 0; const r = new THREE.Vector3();
  for (const t of S.tris) {
    if (t.e === undefined) t.e = Math.max(t.a.distanceTo(t.b), t.a.distanceTo(t.c));
    const dx = t.a.x - q.x, dy = t.a.y - q.y, dz = t.a.z - q.z, da = Math.sqrt(dx * dx + dy * dy + dz * dz); if (da - t.e > best) continue;
    if (t.fw > 0.32 || (want && t.n.dot(want) < -0.1)) continue; // never on the floppiest things (leaves, fins); on a body that wobbles the cable is given the same wobble
    closestOnTri(q, t.a, t.b, t.c, r); const d = r.distanceTo(q);
    if (d < best) { best = d; bp = bp || new THREE.Vector3(); bp.copy(r); bn = t.n; bf = t.fw || 0; }
  }
  return bp ? { p: bp, n: bn.clone(), d: best, fw: bf } : null;
}

// ---------------------------------------------------------------------------------------------
// Tube along a polyline. Returns the geometry and, per vertex, how far along it is (0..1) and which segment it belongs to.
/** @param {THREE.Vector3[]} P @param {number} r @param {number} sides @param {number} [rib=1] @param {number[] | undefined} [off] @param {boolean} [segmented=false] */
function tubeGeo(P, r, sides, rib = 1, off = undefined, segmented = false) {
  const n = P.length, rings = []; let N = null;
  for (let i = 0; i < n; i++) {
    const T = new THREE.Vector3().subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]); if (T.lengthSq() < 1e-10) T.set(0, 1, 0); T.normalize();
    if (!N) N = Math.abs(T.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    N = N.clone().addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-8) N.set(T.z, T.x, T.y).addScaledVector(T, -(T.z * T.x + T.x * T.y + T.y * T.z)); N.normalize();
    const B = new THREE.Vector3().crossVectors(T, N);
    rings.push({ c: off ? P[i].clone().addScaledVector(N, off[0]).addScaledVector(B, off[1]) : P[i], N, B, r: r * (rib !== 1 && i % 2 === 0 && i > 0 && i < n - 1 ? rib : 1) });
  }
  const segN = n - 1, iCnt = segN * sides * 6;
  if (segmented) {
    const vCnt = segN * sides * 2, pos = new Float32Array(vCnt * 3), nor = new Float32Array(vCnt * 3), tv = new Float32Array(vCnt), seg = new Uint16Array(vCnt);
    const idx = vCnt > 65535 ? new Uint32Array(iCnt) : new Uint16Array(iCnt);
    let k = 0, ii = 0;
    const put = (i, s, sg) => {
      const R = rings[i], an = (s / sides) * Math.PI * 2, cx = Math.cos(an), sx = Math.sin(an), nx = R.N.x * cx + R.B.x * sx, ny = R.N.y * cx + R.B.y * sx, nz = R.N.z * cx + R.B.z * sx;
      pos[k * 3] = R.c.x + nx * R.r; pos[k * 3 + 1] = R.c.y + ny * R.r; pos[k * 3 + 2] = R.c.z + nz * R.r;
      nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz; tv[k] = i / segN; seg[k] = sg; k++;
    };
    for (let i = 0; i < segN; i++) {
      const r0 = k; for (let s = 0; s < sides; s++) put(i, s, i);
      const r1 = k; for (let s = 0; s < sides; s++) put(i + 1, s, i);
      for (let s = 0; s < sides; s++) { const s1 = (s + 1) % sides; idx[ii++] = r0 + s; idx[ii++] = r0 + s1; idx[ii++] = r1 + s; idx[ii++] = r0 + s1; idx[ii++] = r1 + s1; idx[ii++] = r1 + s; }
    }
    const geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    return { geo, tv, seg };
  }
  const vCnt = n * sides, pos = new Float32Array(vCnt * 3), nor = new Float32Array(vCnt * 3), tv = new Float32Array(vCnt), seg = new Uint16Array(vCnt);
  const idx = vCnt > 65535 ? new Uint32Array(iCnt) : new Uint16Array(iCnt);
  let k = 0, ii = 0;
  for (let i = 0; i < n; i++) {
    const R = rings[i];
    for (let s = 0; s < sides; s++) {
      const an = (s / sides) * Math.PI * 2, cx = Math.cos(an), sx = Math.sin(an), nx = R.N.x * cx + R.B.x * sx, ny = R.N.y * cx + R.B.y * sx, nz = R.N.z * cx + R.B.z * sx;
      pos[k * 3] = R.c.x + nx * R.r; pos[k * 3 + 1] = R.c.y + ny * R.r; pos[k * 3 + 2] = R.c.z + nz * R.r;
      nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz; tv[k] = i / segN; seg[k] = i; k++;
    }
  }
  for (let i = 0; i < segN; i++) {
    const r0 = i * sides, r1 = (i + 1) * sides;
    for (let s = 0; s < sides; s++) { const s1 = (s + 1) % sides; idx[ii++] = r0 + s; idx[ii++] = r0 + s1; idx[ii++] = r1 + s; idx[ii++] = r0 + s1; idx[ii++] = r1 + s1; idx[ii++] = r1 + s; }
  }
  const geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return { geo, tv, seg };
}
const subdiv = (P) => { const out = []; for (let i = 0; i < P.length; i++) { out.push(P[i]); if (i < P.length - 1) out.push(P[i].clone().lerp(P[i + 1], 0.5)); } return out; };
function pushGeo(b, geo, col, glow = 0) { const pf = b.fk, pt = b.ftip; b.fk = 0; b._push(geo, col, glow, 0, 0, 0, 0, 0, 0); b.fk = pf; b.ftip = pt; const list = glow ? b.glow : b.solid; return list[list.length - 1]; }
// One cable of a type along P. Returns [{ g, tv }] (the geometries now sit in the builder).
function cable(b, P, type, sides, glow) {
  const T = TYPES[type], out = [];
  if (type === 'belt') { // linked cartridges: brass rounds on a dark carrier
    const Q = subdiv(P), tx = new THREE.Vector3(), up = new THREE.Vector3(), sd = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < Q.length - 1; i++) {
      tx.subVectors(Q[i + 1], Q[i]); const L = tx.length(); if (L < 1e-4) continue; p.addVectors(Q[i], Q[i + 1]).multiplyScalar(0.5);
      sd.crossVectors(tx, UP); if (sd.lengthSq() < 1e-6) sd.crossVectors(tx, FW); sd.normalize(); up.crossVectors(sd, tx).normalize();
      const n0 = b.solid.length; oriented(b, 'box', i % 2 ? BRASS : DARK, L * 0.94, 0.17, 0.06, p, tx, sd, up); if (i % 2) { p.addScaledVector(up, 0.035); oriented(b, 'box', BRASS, L * 0.5, 0.2, 0.06, p, tx, sd, up); }
      const t = (i + 0.5) / (Q.length - 1); for (const g of b.solid.splice(n0)) { out.push({ g, tv: new Float32Array(g.attributes.position.count).fill(t) }); b.solid.push(g); }
    }
    return out;
  }
  if (T.strands) { (sides <= 4 ? T.strands.slice(0, 2) : T.strands).forEach((c, i) => { const a = i * 2.094 + 0.5, G = tubeGeo(P, T.r, 3, 1, [Math.cos(a) * T.r * 1.05, Math.sin(a) * T.r * 1.05]); out.push({ g: pushGeo(b, G.geo, c), tv: G.tv }); }); return out; }
  const Q = T.rib !== 1 ? subdiv(P) : P, G = tubeGeo(Q, T.r, sides, T.rib, undefined, T.rib !== 1 || !!T.band), g = pushGeo(b, G.geo, T.c, glow && T.glow ? T.glow : 0);
  const col = g.attributes.color;
  if (T.rib !== 1) { for (let i = 0; i < col.count; i++) if (G.seg[i] % 2) col.setXYZ(i, col.getX(i) * 0.66, col.getY(i) * 0.66, col.getZ(i) * 0.66); }       // darker between the ribs
  else if (T.band) { for (let i = 0; i < col.count; i++) if (G.seg[i] % T.band === 1) col.setXYZ(i, col.getX(i) * 1.5, col.getY(i) * 1.5, col.getZ(i) * 1.5); } // a pale collar every so often
  out.push({ g, tv: G.tv }); return out;
}
// what a cable end plugs into: a square steel socket let onto the surface, with a dark collar
function socket(b, p, n, r, lite) {
  const tx = _a.crossVectors(n, Math.abs(n.y) > 0.9 ? FW : UP).normalize().clone(), ty = new THREE.Vector3().crossVectors(n, tx), q = new THREE.Vector3();
  oriented(b, lite ? 'box' : 'cbox', STEEL, r * 2.9, r * 2.9, r * 1.1, q.copy(p).addScaledVector(n, r * 0.4), tx, ty, n, 0.012); if (lite) return;
  oriented(b, 'box', BLACK, r * 2.1, r * 2.1, r * 0.7, q.copy(p).addScaledVector(n, r * 1.1), tx, ty, n);
}

// ---------------------------------------------------------------------------------------------
// A run of cable clipped along a part's surface: slices round `axis` from t0 to t1, at angle `ang` round it.
// Returns its two ends { a, na, b, nb } (in the part's frame, on the surface) or null.
function ringRun(P, axis, t0, t1, ang, type, o = {}) {
  const S = P.S, b = P.b, K = o.k ?? 5, r = girth(type), pts = [], nrm = []; let fwS = 0, fwN = 0;
  for (let i = 0; i <= K; i++) {
    const t = t0 + (t1 - t0) * (i / K), an = ang + (o.drift || 0) * (i / K), ring = ringOf(S, axis, t, { n: 16, cap: 1.6, tol: o.tol });
    let g, out;
    if (ring) { let k = Math.round((an / (Math.PI * 2)) * ring.N); k = ((k % ring.N) + ring.N) % ring.N; g = ring.pts[k]; out = ring.out[k]; }
    else { // too slight a part to outline (a strut of a leg): reach in from outside along the same bearing
      const iu = axis === 0 ? 2 : 0, iv = axis === 2 ? 1 : axis === 0 ? 1 : 2, cu = (S.min[iu] + S.max[iu]) / 2, cv = (S.min[iv] + S.max[iv]) / 2, rb = Math.max(S.max[iu] - S.min[iu], S.max[iv] - S.min[iv]) / 2 + 0.05, e = [0, 0, 0], d = [0, 0, 0];
      e[axis] = t; e[iu] = cu + Math.cos(an) * rb; e[iv] = cv + Math.sin(an) * rb; d[iu] = Math.cos(an); d[iv] = Math.sin(an); g = V(e[0], e[1], e[2]); out = V(d[0], d[1], d[2]); }
    const s = snap(S, g, ring ? 0.3 : 0.5, out); if (!s) continue;
    if (pts.length && pts[pts.length - 1].distanceTo(s.p) < 0.04) continue;
    pts.push(s.p); nrm.push(s.n.dot(out) > 0.25 ? s.n : out.clone()); fwS += s.fw; fwN++;
  }
  // a run never bridges open air: where the surface falls away between two points it is cut, and the longest stretch kept
  { let best = [0, 0], st = 0; const mid = new THREE.Vector3();
    for (let i = 1; i <= pts.length; i++) { let cut = i === pts.length; if (!cut) { mid.addVectors(pts[i - 1], pts[i]).multiplyScalar(0.5); const q = snap(S, mid, 0.2); cut = !q || q.d > 0.085 || pts[i - 1].distanceTo(pts[i]) > 0.6; } if (cut) { if (i - st > best[1] - best[0]) best = [st, i]; st = i; } }
    if (best[1] - best[0] < pts.length) { pts.splice(best[1]); pts.splice(0, best[0]); nrm.splice(best[1]); nrm.splice(0, best[0]); } }
  if (pts.length < 3) return null;
  const Q = pts.map((p, i) => p.clone().addScaledVector(nrm[i], i === 0 || i === pts.length - 1 ? r * 0.35 : r * 0.95));
  const fw = fwN ? fwS / fwN : 0;
  if (!WIRES.dry) {
    for (const { g } of cable(b, Q, type, P.sides)) if (fw > 0.02) { const fx = g.attributes.aFx; for (let i = 0; i < fx.count; i++) fx.setW(i, fw); }
    b.flex(fw, false);
    const tx = new THREE.Vector3(), ac = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 1; i < pts.length - 1; i += o.clip ?? 2) { tx.subVectors(pts[i + 1], pts[i - 1]).normalize(); ac.crossVectors(nrm[i], tx).normalize(); oriented(b, 'box', DARK, r * 3.5, r * 1.15, r * 2.4, q.copy(pts[i]).addScaledVector(nrm[i], r * 1.0), ac, tx, nrm[i]); // a clip over it, bolted down either side
      if (P.sides > 4) for (const s of [-1, 1]) oriented(b, 'box', STEEL, r * 0.7, r * 0.7, r * 0.6, q.copy(pts[i]).addScaledVector(ac, s * r * 1.45).addScaledVector(nrm[i], r * 0.3), ac, tx, nrm[i]); }
    socket(b, pts[0], nrm[0], r, P.sides <= 4); socket(b, pts[pts.length - 1], nrm[nrm.length - 1], r, P.sides <= 4);
    b.flex(0);
  }
  const L = pts.length - 1; P.ends.push([P.key, pts[0]], [P.key, pts[L]]);
  return { a: pts[0], na: nrm[0], b: pts[L], nb: nrm[L], P, fw };
}

// ---------------------------------------------------------------------------------------------
// The harness: cables between moving parts, built in the pose the frame is assembled in and skinned to the parts they join.
class Harness {
  constructor(pal, sides, lite) { this.b = new Builder(pal); this.b.ao = 0; this.bones = []; this.sec = { iA: [], iB: [], al: [], lA: [], lB: [] }; this.glow = []; this.sides = sides; this.lite = lite; this.links = []; }
  bone(node) { let i = this.bones.indexOf(node); if (i < 0) { i = this.bones.length; this.bones.push(node); } return i; }
  tag(g, ia, ib, w, flex, sec, glow) {
    const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), fx = g.attributes.aFx;
    for (let i = 0; i < n; i++) { const k = typeof w === 'number' ? w : w[i]; si[i * 4] = ia; si[i * 4 + 1] = ib; sw[i * 4] = 1 - k; sw[i * 4 + 1] = k; fx.setW(i, typeof flex === 'number' ? flex : flex[i]); }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    (glow ? this.glow : this.sec[sec]).push(g);
  }
  take(glow) { return (glow ? this.b.glow : this.b.solid).splice(0); }
  // a lit bead on a short lit stalk, riding one part: the Chorus's mark on the crown of a held frame. It is in the same lit mesh as
  // the control wires (so it beats with them) and stands clear of the skull, where the camera always sees it whichever way the frame faces.
  bead(node, p, r) { const b = this.b, i = this.bone(node); b.gcyl(PALE, 1.1, r * 0.34, r * 0.46, r * 2.2, 5, p.x, p.y + r * 1.1, p.z); b.gball(PALE, 1.25, r, 0, p.x, p.y + r * 2.6, p.z); for (const g of this.take(true)) this.tag(g, i, i, 0, 0, 'al', true); }
  // A, B: { node, p, n } in world space at assembly. o: { slack, sag, sway, glow, fixed (never parts) }
  link(A, B, type, o = {}) { if (!A || !B) return false; const d = A.p.distanceTo(B.p); if (d > (o.max ?? 0.85) || d < 0.05) return false; if (A.use) A.use(); if (B.use) B.use(); this.links.push({ A, B, type, o }); return true; } // a loop is short: nothing is strung across the frame
  _draw(L, sec) {
    const { A, B, type, o } = L, b = this.b, ia = this.bone(A.node), ib = this.bone(B.node), dist = A.p.distanceTo(B.p), r = type === 'belt' ? 0.05 : girth(type);
    const h = o.rise ?? clamp(dist * (o.slack ?? 0.6), 0.2, 0.44), sag = o.sag ?? 0.02 + dist * 0.05, n = this.lite ? 5 : 8, P = [];
    const c1 = A.p.clone().addScaledVector(A.n, h), c2 = B.p.clone().addScaledVector(B.n, h); c1.y -= sag; c2.y -= sag;
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; P.push(V().addScaledVector(A.p, u * u * u).addScaledVector(c1, 3 * u * u * t).addScaledVector(c2, 3 * u * t * t).addScaledVector(B.p, t * t * t)); }
    const sway = o.sway ?? clamp(0.1 + dist * 0.3, 0.1, 0.34), glow = !!o.glow, fa = A.fw || 0, fb = B.fw || 0;
    const wOf = (t) => { const x = clamp((t - 0.12) / 0.76, 0, 1); return x * x * (3 - 2 * x); };
    for (const { g, tv } of cable(b, P, type, this.sides, glow)) { this.take(glow); const w = new Float32Array(tv.length), f = new Float32Array(tv.length); for (let i = 0; i < tv.length; i++) { w[i] = wOf(tv[i]); f[i] = fa * (1 - tv[i]) + fb * tv[i] + sway * Math.sin(Math.PI * tv[i]); } this.tag(g, ia, ib, w, f, sec, glow); }
    // a plug at each end
    if (glow) { b.gball(PALE, 1.25, r * 1.7, 0, A.p.x, A.p.y, A.p.z); for (const g of this.take(true)) this.tag(g, ia, ib, 0, fa, sec, true); b.gball(PALE, 1.25, r * 1.7, 0, B.p.x, B.p.y, B.p.z); for (const g of this.take(true)) this.tag(g, ia, ib, 1, fb, sec, true); }
    else if (!this.lite) { b.ball(DARK, r * 1.35, 0, A.p.x + A.n.x * r, A.p.y + A.n.y * r, A.p.z + A.n.z * r); for (const g of this.take()) this.tag(g, ia, ib, 0, fa, sec); b.ball(DARK, r * 1.35, 0, B.p.x + B.n.x * r, B.p.y + B.n.y * r, B.p.z + B.n.z * r); for (const g of this.take()) this.tag(g, ia, ib, 1, fb, sec); }
    return { P, ia, ib, r };
  }
  // the same cable once it has parted: a length hanging from one end with a bared, hot tip, and a stub at the other
  _loose(L, D, sec) {
    const { type } = L, b = this.b, P = D.P, n = P.length - 1, t2 = type === 'belt' ? 'bundle' : type;
    const hang = (from, dir, keep, bi, w) => {
      const Q = []; for (let i = 0; i <= keep; i++) Q.push(P[from + dir * i]);
      const last = Q[Q.length - 1], tan = V().subVectors(last, Q[Q.length - 2] || last).normalize(), step = clamp(P[0].distanceTo(P[n]) * 0.16, 0.05, 0.12);
      let q = last; for (let k = 1; k <= 3; k++) { q = q.clone().addScaledVector(tan, step * (1 - k * 0.28)); q.y -= step * (0.5 + k * 0.3); Q.push(q); }
      for (const { g, tv } of cable(b, Q, t2, this.sides)) { this.take(); const f = new Float32Array(tv.length); for (let i = 0; i < tv.length; i++) f[i] = 0.75 * tv[i] * tv[i]; this.tag(g, D.ia, D.ib, w, f, sec); }
      b.ball(HOT, D.r * 1.2, 0, q.x, q.y, q.z); if (type === 'tube') b.cone(SLIME, D.r * 0.9, 0.14, 4, q.x, q.y - 0.09, q.z, Math.PI); // bared copper; a fluid line drips
      for (const g of this.take()) this.tag(g, D.ia, D.ib, w, 0.75, sec);
      return { bone: bi, p: q };
    };
    const tipA = hang(0, 1, Math.max(1, Math.round(n * 0.45)), D.ia, 0); hang(n, -1, 1, D.ib, 1);
    if (!this.lite) { b.ball(DARK, D.r * 1.35, 0, P[0].x, P[0].y, P[0].z); for (const g of this.take()) this.tag(g, D.ia, D.ib, 0, 0, sec);
      b.ball(DARK, D.r * 1.35, 0, P[n].x, P[n].y, P[n].z); for (const g of this.take()) this.tag(g, D.ia, D.ib, 1, 0, sec); }
    return tipA;
  }
  build(m, mat, R, RI0) {
    // which loops part at each stage: a share of the ones that are allowed to
    const can = this.links.filter((l) => !l.o.fixed && !l.o.glow); for (let i = can.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [can[i], can[j]] = [can[j], can[i]]; }
    const nA = can.length >= 2 ? Math.max(1, Math.round(can.length * 0.28)) : 0, nB = can.length >= 3 ? Math.max(1, Math.round(can.length * 0.28)) : 0;
    const tips = /** @type {any[][]} */ ([[], []]), mids = [];
    for (const L of this.links) {
      const k = can.indexOf(L), sec = k >= 0 && k < nA ? 'iA' : k >= nA && k < nA + nB ? 'iB' : 'al';
      const D = this._draw(L, sec); if (!L.o.glow) mids.push({ bone: D.ia, p: D.P[D.P.length >> 1] });
      if (sec !== 'al') { const st = sec === 'iA' ? 0 : 1; tips[st].push(this._loose(L, D, st ? 'lB' : 'lA')); }
    }
    const order = ['iA', 'iB', 'al', 'lA', 'lB'], geos = [], cnt = [];
    for (const k of order) { let n = 0; for (const g of this.sec[k]) { n += g.index ? g.index.count : g.attributes.position.count; geos.push(g); } cnt.push(n); }
    if (!geos.length) return null;
    // vertices are in the frame's own space as it stands now, so each part's inverse is taken in that space too: the result is
    // the same for every frame built from the same parts, wherever it stands (which is what lets hostiles share it, below)
    const bones = this.bones, inv = bones.map((bn) => new THREE.Matrix4().multiplyMatrices(RI0, bn.matrixWorld).invert());
    const geo = mergeIndexed(geos); for (const g of geos) g.dispose(); if (!geo) return null;
    let glowGeo = null; if (this.glow.length) { glowGeo = mergeIndexed(this.glow); for (const g of this.glow) g.dispose(); }
    const local = (list) => list.map((s) => ({ bone: s.bone, p: s.p.clone().applyMatrix4(inv[s.bone]) }));
    return { geo, glowGeo, bones, inv, cnt, tips: [local(tips[0]), local(tips[1])], mids: local(mids) };
  }
}
// Put a built harness on a frame: one skinned mesh (two with Chorus wires) following the parts in `bones`.
function attach(m, mat, D, bones, own) {
  const root = m.root, skeleton = new THREE.Skeleton(bones, D.inv.map((x) => x.clone()));
  const baseUp = THREE.Skeleton.prototype.update;
  const prevW = new Float32Array(bones.length * 12);
  let uploaded = false, lastRid = 0;
  skeleton.update = function () {
    const rid = /** @type {any} */ (THREE.Skeleton)._hpRenderId || 0;
    if (rid > 0 && rid === lastRid) return;
    if (uploaded) {
      let same = true;
      for (let i = 0, o = 0; i < bones.length; i++, o += 12) {
        const e = bones[i].matrixWorld.elements;
        if (
          prevW[o] !== e[0] || prevW[o + 1] !== e[1] || prevW[o + 2] !== e[2] ||
          prevW[o + 3] !== e[4] || prevW[o + 4] !== e[5] || prevW[o + 5] !== e[6] ||
          prevW[o + 6] !== e[8] || prevW[o + 7] !== e[9] || prevW[o + 8] !== e[10] ||
          prevW[o + 9] !== e[12] || prevW[o + 10] !== e[13] || prevW[o + 11] !== e[14]
        ) {
          same = false;
          break;
        }
      }
      if (same) { lastRid = rid; return; }
    }
    baseUp.call(this);
    uploaded = true; lastRid = rid;
    for (let i = 0, o = 0; i < bones.length; i++, o += 12) {
      const e = bones[i].matrixWorld.elements;
      prevW[o] = e[0]; prevW[o + 1] = e[1]; prevW[o + 2] = e[2];
      prevW[o + 3] = e[4]; prevW[o + 4] = e[5]; prevW[o + 5] = e[6];
      prevW[o + 6] = e[8]; prevW[o + 7] = e[9]; prevW[o + 8] = e[10];
      prevW[o + 9] = e[12]; prevW[o + 10] = e[13]; prevW[o + 11] = e[14];
    }
  };
  const mk = (src, material) => {
    const geo = own ? src : src.clone(), sm = new THREE.SkinnedMesh(geo, material); sm.bind(skeleton, IDENT); sm.castShadow = false; sm.receiveShadow = true; sm.name = 'wireHarness'; sm.userData.hpWires = true;
    // a fixed, generous sphere in the frame's own space: the pose changes, the reach does not
    if (D.rad === undefined) { let rad = 2.5; const pos = geo.attributes.position; for (let i = 0; i < pos.count; i += 7) { const d = _a.fromBufferAttribute(pos, i).distanceTo(_b.set(0, 1.5, 0)); if (d > rad) rad = d; } D.rad = rad; }
    sm.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), D.rad * 1.4 + 0.8); sm.frustumCulled = true;
    root.add(sm); return sm;
  };
  const mesh = mk(D.geo, mat); let glow = null, gmat = null;
  if (D.glowGeo) { gmat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); glow = mk(D.glowGeo, gmat); glow.layers.set(1); } // layer 1: drawn as a light, outside the outline pass (inked like a part, a bead a few pixels across was mostly outline and read as a white ring, not as pink)
  // whoever frees the frame's geometry (wreckage, remains, a rebuild, the end of a battle) frees the bone texture and the glow material with it
  mesh.geometry.addEventListener('dispose', () => { skeleton.dispose(); if (gmat) gmat.dispose(); });
  const live = (list) => list.map((s) => ({ bone: bones[s.bone], p: s.p }));
  return { mesh, glow, gmat, skeleton, cnt: D.cnt, tips: [live(D.tips[0]), live(D.tips[1])], mids: live(D.mids) };
}
// Hostiles of one type are the same frame many times over: the wiring is worked out once per set of parts and reused.
const CACHE = new Map();
export const wireCacheClear = () => { for (const C of CACHE.values()) { C.D.geo.dispose(); if (C.D.glowGeo) C.D.glowGeo.dispose(); for (const [, g] of C.parts) g.dispose(); } CACHE.clear(); };

// ---------------------------------------------------------------------------------------------
// Wire a whole frame. Called at the end of assembly (war layer only).
export function wireFrame(m, pal, mat) { const t0 = typeof performance !== 'undefined' ? performance.now() : 0; try { return wireFrame0(m, pal, mat); } finally { WIRES.ms = (WIRES.ms || 0) + (typeof performance !== 'undefined' ? performance.now() - t0 : 0); WIRES.n = (WIRES.n || 0) + 1; } }
function wireFrame0(m, pal, mat) { const it = wireSteps(m, pal, mat); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// the same, a part of the harness per step, for a frame made a stage at a time (game/framepool.js); nothing may pose the frame between steps
export function* wireSteps(m, pal, mat) {
  if (m.wires) { try { m.wires.release(); } catch (e) { report('wires:release', e); /* already gone */ } }
  m.wires = null; m.chorusWires = null;
  if (!WIRES.on || !Theme.idx) return;
  // a frame that is not the player's own is one of many built from the same parts: reuse what the first one worked out
  const L0 = m.loadout, tlKey = m.tail && m.tail.part ? m.tail.part.id : '', mtKey = m.mantle && m.mantle.part ? m.mantle.part.id : '';
  const key = !m.useTiers && !WIRES.dry && !WIRES.nocache ? [m.hostile ? 1 : 0, L0.core, L0.head, L0.arms, L0.legs, L0.wl, L0.wr, L0.bl, L0.br, L0.sl, L0.sr, L0.hat, L0.flair, L0.pattern, tlKey, mtKey].join('|') : null, hit = key && CACHE.get(key);
  if (hit) {
    const bones = hit.boneKeys.map((k) => { const d = wireNode(m, k); return d && d.node && d.node.parent ? d.node : null; });
    if (bones.every(Boolean)) {
      for (const [k, g] of hit.parts) { const d = wireNode(m, k); if (!d || !d.node) continue; const b = new Builder(pal); b.solid = [g.clone()]; try { fuse(d.node, b, mat, d.skip); } catch (e) { report('wires:fuseHit', e); /* decoration only */ } yield; }
      yield;
      finish(m, mat, hit.D, bones, hit.ends, Math.random() * 6, false, hit.dbg); return;
    }
  }
  const full = !!m.useTiers, lite = !full, sides = full ? 6 : 4, root = m.root, lo = m.loadout, R = rng('wire' + lo.core + lo.arms + lo.legs + lo.head);
  // stand the legs first: the cables are fitted to the frame as it stands, not as its parts were built
  if (m.walker) { try { root.updateMatrixWorld(true); m.walker.update(1 / 60, root, new THREE.Matrix4().copy(root.matrixWorld).invert(), 0, 0, 0, false, null); m.walker.reset(root); } catch (e) { report('wires:walkerPose', e); /* fitted to the built pose instead */ } }
  root.updateMatrixWorld(true);
  const ends = [], parts = [], safe = (fn) => { try { return fn(); } catch (e) { if (WIRES.debug) console.warn('[wires]', e); return null; } };
  const RI0 = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const part = (key, node, stop) => { if (!node || !node.parent) return null; const P = { key, node, stop, S: surface(node, stop), b: new Builder(pal), sides, ends }; P.b.ao = 0; P.M = new THREE.Matrix4().multiplyMatrices(RI0, node.matrixWorld); P.MI = P.M.clone().invert(); P.k = Math.max(0.2, _a.setFromMatrixColumn(P.M, 0).length()); P.h = [P.S.max[0] - P.S.min[0], P.S.max[1] - P.S.min[1], P.S.max[2] - P.S.min[2]]; if (!P.S.tris.length) return null; parts.push(P); return P; };
  const H = new Harness(pal, sides, lite);
  // everything between parts is worked out in the frame's own space (x to its left side, y up, z ahead), wherever it is standing
  const toW = (P, p) => p.clone().applyMatrix4(P.M), dirW = (P, n) => n.clone().transformDirection(P.M);
  const toL = (P, w) => w.clone().applyMatrix4(P.MI);
  // an anchor: a point on a part's surface (socket let in there), as the harness sees it
  // (its socket is only cut once a cable is actually plugged in)
  const anchor = (P, p, n, r, fw = 0) => ({ node: P.node, p: toW(P, p), n: dirW(P, n), fw, use() { if (this.used) return; this.used = true; if (!WIRES.dry) { P.b.flex(fw, false); socket(P.b, p, n, r, lite); P.b.flex(0); } ends.push([P.key, p]); } });
  const near = (P, world, r, maxR = 0.7) => { if (!P) return null; const s = snap(P.S, toL(P, world), maxR / P.k); return s ? anchor(P, s.p, s.n, r, s.fw) : null; };
  // the part's upward-facing surface under a point in frame space (from above): decks and shoulders, where the camera looks
  const onTop = (P, x, z, r) => { if (!P) return null; const l = toL(P, V(x, 9, z)), up = V(0, 1, 0).transformDirection(P.MI), s = snap(P.S, l, 12 / P.k, up); if (!s) return null; const w = toW(P, s.p); return Math.hypot(w.x - x, w.z - z) < 0.3 ? anchor(P, s.p, s.n, r, s.fw) : null; };
  const at = (P, local, r, maxR = 0.9) => { if (!P) return null; const s = snap(P.S, local, maxR); return s ? anchor(P, s.p, s.n, r, s.fw) : null; };
  const endOf = (run, which) => ({ node: run.P.node, p: toW(run.P, run[which]), n: dirW(run.P, which === 'a' ? run.na : run.nb), fw: run.fw || 0 });
  const HP = Math.PI / 2;
  // exposed working parts: a hydraulic ram laid along a limb segment (sleeve, bright rod, a clevis at each end), standing just off the plate
  const ram = (P, axis, t0, t1, ang, r = 0.05) => { if (!P || WIRES.dry) return; const iu = axis === 1 ? 0 : 0, iv = axis === 1 ? 2 : 1, pt = (t) => { const q = V(); q.setComponent(axis, t); q.setComponent(iu, Math.cos(ang) * 2); q.setComponent(iv, Math.sin(ang) * 2); const s = snap(P.S, q, 4); return s ? s.p.clone().addScaledVector(s.n, r * 1.25) : null; };
    const a = pt(t0), c = pt(t1); if (!a || !c || a.distanceTo(c) < 0.16 || a.distanceTo(c) > Math.abs(t1 - t0) * 1.6 + 0.1) return; const mid = a.clone().lerp(c, 0.56), b = P.b;
    pushGeo(b, tubeGeo([a, mid], r, full ? 6 : 4).geo, DARK); pushGeo(b, tubeGeo([mid, c], r * 0.55, full ? 5 : 3).geo, STEEL); pushGeo(b, tubeGeo([mid.clone().lerp(a, 0.08), mid], r * 1.2, full ? 6 : 4).geo, BRASS);
    if (full) for (const e of [a, c]) b.cbox(DARK, r * 2.6, r * 2.2, r * 2.6, e.x, e.y, e.z, 0.012); };

  // ---- the body: a spine conduit up the back, signal bundles up the flanks, a fluid line across the chest ----
  const C = m.core, body = part('core', C.group);
  if (!body) return;
  yield;
  const y0 = body.S.min[1], bh = body.h[1];
  // (with a tail fitted the conduit and its junction box rise from above the tail's collar, and the conduit stops short of a
  // crest's base: run under either, it buried that part's root in the hull)
  const tc = safe(() => tailCollar(m, C.group)), cb = m.mantle ? safe(() => boxIn(m.mantle.root.getObjectByName('mantleBase') || m.mantle.root, C.group)) : null;
  const sy0 = Math.max(y0 + bh * 0.2, tc ? tc.max.y + 0.12 : -Infinity), sy1 = Math.min(y0 + bh * 0.84, cb ? cb.min.y - 0.12 : Infinity);
  if (sy1 - sy0 > bh * 0.15) safe(() => { const sp = ringRun(body, 1, sy0, sy1, -HP, 'conduit', { k: full ? 6 : 4, clip: 2 });
    if (sp && !WIRES.dry) { const tx = V(1, 0, 0), p = sp.a.clone().addScaledVector(sp.na, 0.035); oriented(body.b, 'cbox', STEEL, 0.24, 0.16, 0.07, p, tx, UP, sp.na, 0.014); for (const s of [-1, 1]) oriented(body.b, 'box', DARK, 0.04, 0.04, 0.03, p.clone().addScaledVector(tx, s * 0.085).addScaledVector(sp.na, 0.04), tx, UP, sp.na); oriented(body.b, 'box', WARN, 0.05, 0.03, 0.03, p.clone().addScaledVector(sp.na, 0.04), tx, UP, sp.na); } }); // the junction box it rises from
  for (const s of []) safe(() => ringRun(body, 1, y0 + bh * 0.26, y0 + bh * 0.78, -HP + s * 1.05, 'bundle', { k: full ? 5 : 3, drift: s * 0.3 }));
  // the waist: ribbed bellows under the hull where it turns on its seat
  if (!WIRES.dry && m.walker && full) safe(() => { const S = body.S, cxb = (S.min[0] + S.max[0]) / 2, czb = (S.min[2] + S.max[2]) / 2, rr = clamp(Math.min(body.h[0], body.h[2]) * 0.3, 0.2, 0.5);
    for (let i = 0; i < (full ? 3 : 2); i++) body.b.cyl(i % 2 ? BLACK : DARK, rr * (i % 2 ? 0.88 : 1), rr * (i % 2 ? 0.88 : 1), 0.06, full ? 10 : 6, cxb, y0 + 0.02 - i * 0.055, czb); });
  // over the top deck, where the camera looks: a trunk conduit front to back on one side, a signal bundle on the other
  { const z0 = body.S.min[2], bd = body.h[2]; let s0 = R() < 0.5 ? 1 : -1;
    // an evolved hull carries a garnish piece off to one side of the deck (species-build.js tierGrow): the conduit takes the other side,
    // or it runs through the piece (and, fused into the hull, buried it: the kraken's tier-1 slab)
    safe(() => { const tg = m.torso.children.find((o) => o.name === 'tierGrow'); if (!tg) return; tg.updateMatrixWorld(true); const c = new THREE.Box3().setFromObject(tg).getCenter(new THREE.Vector3()).applyMatrix4(RI0), dx = toL(body, c).x - (body.S.min[0] + body.S.max[0]) / 2; if (Math.abs(dx) > 0.06 * body.h[0]) s0 = dx < 0 ? -1 : 1; });
    safe(() => ringRun(body, 2, z0 + bd * 0.14, z0 + bd * 0.84, HP + s0 * 0.5, 'conduit', { k: full ? 6 : 4, drift: -s0 * 0.22, clip: 2 }));
  }
  yield;

  // ---- the head: neck bundle, aerials ----
  const Hd = m.head.group, head = part('head', Hd, (o) => o.name === 'tierCrest' || o.name === 'headWear' || m.eyes.some((e) => e.n === o) || (m.mouths || []).includes(o));
  yield;
  if (head) {
    const S = head.S, hh = head.h[1], cx = (S.min[0] + S.max[0]) / 2, hk = m.headK || 1;
    const xs = [-0.1, 0.1];
    xs.forEach((dx) => safe(() => {
      const type = 'power', r = girth(type);
      const a = at(head, V(cx + dx, S.min[1] + hh * 0.16, S.min[2] - 0.25), r); if (!a) return;
      const b2 = near(body, V(a.p.x, a.p.y - 0.38 * hk, a.p.z - 0.08), r, Math.max(0.95, 0.72 * hk)); if (!b2) return;
      H.link(b2, a, type, { fixed: true, rise: 0.2, sag: 0, sway: 0.08 });
    }));
    if (false) safe(() => ringRun(head, 2, S.min[2] + /** @type {any} */ (head).h[2] * 0.08, S.min[2] + /** @type {any} */ (head).h[2] * (full ? 0.62 : 0.5), HP + (R() < 0.5 ? 0.62 : -0.62), 'bundle', { k: 3 })); // a signal bundle over the crown
    // a whip aerial at the back of the skull, and on the player's frame a sensor mast beside it
    if (!WIRES.dry) safe(() => { const b = head.b, s0 = R() < 0.5 ? 1 : -1, hw = head.h[0] / 2;
      const base = snap(S, V(cx + s0 * hw * 0.55, S.max[1] + 0.3, S.min[2] + head.h[2] * 0.22), 1.2, UP); if (!base) return;
      const p = base.p, len = clamp(hh * 0.6, 0.3, 0.5);
      b.cyl(DARK, 0.045, 0.055, 0.07, 6, p.x, p.y + 0.03, p.z); b.flex(0.55, true); b.cyl(BLACK, 0.012, 0.022, len, 4, p.x, p.y + 0.06 + len / 2, p.z); b.flex(0.55, false); b.ball(WARN, 0.034, 0, p.x, p.y + 0.06 + len, p.z); b.flex(0);
      if (full) { const q = snap(S, V(cx - s0 * hw * 0.5, S.max[1] + 0.3, S.min[2] + head.h[2] * 0.3), 1.2, UP); if (q) { const m2 = q.p; b.cyl(STEEL, 0.026, 0.032, 0.22, 5, m2.x, m2.y + 0.11, m2.z); b.cbox(DARK, 0.13, 0.08, 0.1, m2.x, m2.y + 0.25, m2.z, 0.02); b.ball(TEAL, 0.03, 0, m2.x, m2.y + 0.25, m2.z + 0.055); b.flex(0.4, true); b.cyl(BLACK, 0.01, 0.016, 0.3, 4, m2.x + 0.04, m2.y + 0.44, m2.z - 0.02); b.flex(0); } } });
  }

  // ---- packs: a power line down each, a loop back into the hull, an aerial on top ----
  const chorusTo = [];
  const packs = [];
  for (let i = 0; i < m.backs.length; i++) { const u = m.backs[i]; packs.push(u.kind !== 'none' && u.group.children.length ? part('back' + i, u.group, (o) => !!(o.userData && o.userData.moving)) : null); yield; }
  for (let i = 0; i < packs.length; i++) { const pk = packs[i]; if (!pk) continue; const S = pk.S, side = m.backs.filter((u) => u.kind !== 'none').length > 1 ? (i ? -1 : 1) : (R() < 0.5 ? 1 : -1);
    const run = safe(() => ringRun(pk, 1, S.min[1] + pk.h[1] * 0.22, S.min[1] + pk.h[1] * 0.8, side > 0 ? -0.35 : Math.PI + 0.35, 'power', { k: full ? 4 : 3 }));
    safe(() => { const a = run ? endOf(run, 'a') : at(pk, V((S.min[0] + S.max[0]) / 2 + side * pk.h[0], S.min[1] + pk.h[1] * 0.3, S.max[2]), 0.05); if (!a) return; const b2 = near(body, V(a.p.x + side * 0.08, a.p.y - 0.12, a.p.z + 0.3), 0.05, 0.9); if (b2) H.link(b2, a, 'conduit', { slack: 0.5 }); });
    if (!WIRES.dry) safe(() => { const base = snap(S, V((S.min[0] + S.max[0]) / 2 - side * pk.h[0] * 0.3, S.max[1] + 0.3, S.min[2] + pk.h[2] * 0.3), 1.2, UP); if (!base) return; const p = base.p, b = pk.b, len = full ? 0.5 : 0.4;
      b.cyl(DARK, 0.04, 0.05, 0.06, 6, p.x, p.y + 0.03, p.z); b.flex(0.6, true); b.cyl(BLACK, 0.012, 0.02, len, 4, p.x, p.y + 0.05 + len / 2, p.z); b.flex(0.6, false); b.ball(BRASS, 0.03, 0, p.x, p.y + 0.05 + len, p.z); b.flex(0); });
    yield;
  }

  // ---- arms: conduit down the upper arm, a line along the forearm, a loop over shoulder, elbow and wrist, and the weapon's feed ----
  for (let i = 0; i < m.arms.length; i++) { yield; const a = m.arms[i], key = 'arm' + i, side = a.side, wk = (a.def && a.def.wk) || 'bullet', feed = FEED[wk] || 'bundle';
    const wp = part(key + '.weapon', a.weapon.group);
    let wristFrom = null;
    // shoulder: a trunk conduit out of the top of the hull and over onto the pauldron
    const pa = part(key + '.pauld', a.pauld, (o) => o === a.hand || o.name === 'shoulderMount');
    yield;
    if (pa) safe(() => { const S = pa.S, s = snap(S, V((S.min[0] + S.max[0]) / 2 + side * pa.h[0] * 0.1, S.max[1] + 0.3, S.min[2] + pa.h[2] * 0.3), 1.2, UP); if (!s) return; const p1 = anchor(pa, s.p, s.n, 0.06);
      if (m.hostile) { const s2 = snap(S, V((S.min[0] + S.max[0]) / 2 - side * pa.h[0] * 0.15, S.max[1] + 0.3, S.min[2] + pa.h[2] * 0.6), 1.2, UP); if (s2) chorusTo.push(anchor(pa, s2.p, s2.n, 0.02)); }
      let b2 = null; for (const k of [0.5, 0.62, 0.38]) { const c = onTop(body, side * Math.abs(p1.p.x) * k, p1.p.z - 0.06, 0.06); if (c && c.p.distanceTo(p1.p) > 0.3 && c.p.distanceTo(p1.p) < 1.1) { b2 = c; break; } }
      if (!b2) for (const dx of [0.75, 0.55, 0.4]) { const c = near(body, V(p1.p.x - side * dx, p1.p.y + 0.3, p1.p.z - 0.08), 0.06, 1.1); if (c && (!b2 || c.p.distanceTo(p1.p) > b2.p.distanceTo(p1.p))) b2 = c; if (b2 && b2.p.distanceTo(p1.p) > 0.34) break; }
      if (b2) H.link(b2, p1, 'conduit', { rise: 0.26, sag: -0.02, max: 1.1 }); });
    if (a.limb && a.upper && a.elbow) {
      const up = part(key + '.upper', a.upper, (o) => o === a.elbow), fo = part(key + '.fore', a.elbow, (o) => o === a.hand), yE = a.limb.yE, zH = a.limb.zH;
      const U = up && safe(() => ringRun(up, 1, yE * 0.14, yE * 0.86, side > 0 ? -0.8 : -Math.PI + 0.8, 'power', { k: full ? 4 : 3 }));
      const F = fo && safe(() => ringRun(fo, 2, zH * 0.12, zH * 0.8, side > 0 ? 0.75 : Math.PI - 0.75, feed === 'belt' ? 'bundle' : feed, { k: full ? 4 : 3 }));
      // (arm rams and the pauldron bundle were cut in the hierarchy pass: the arm keeps one shoulder drape and its feed)
      if (false) safe(() => { const ua = endOf(U, 'a'), S = /** @type {any} */ (pa).S, p2 = near(pa, V(ua.p.x + side * 0.1, ua.p.y + 0.3, ua.p.z - 0.15), 0.04, 0.9); if (p2) H.link(p2, ua, 'bundle', { rise: 0.2 }); });
      if (U && F) safe(() => H.link(endOf(U, 'b'), endOf(F, 'a'), 'power', { slack: 0.6 }));
      if (F) wristFrom = endOf(F, 'b');
    } else {
      safe(() => { if (!pa) return; const S = pa.S; wristFrom = at(pa, V((S.min[0] + S.max[0]) / 2, S.min[1] + pa.h[1] * 0.3, S.max[2] + 0.2), 0.045); });
    }
    if (!wp) continue; const S = wp.S, cxw = (S.min[0] + S.max[0]) / 2;
    // wrist: from the forearm into the top of the weapon's breech
    if (wristFrom) safe(() => { const t = feed === 'belt' ? 'bundle' : feed, w1 = at(wp, V(cxw, S.max[1] + 0.25, S.min[2] + wp.h[2] * 0.22), girth(t)); if (w1) H.link(wristFrom, w1, t, { slack: 0.55, sway: 0.16 }); });
    // feed: from the pack (or the hull) into the weapon's flank
    safe(() => { const src = packs[i] || packs[0] || packs[1], r = feed === 'belt' ? 0.05 : girth(feed);
      const w2 = at(wp, V(cxw + side * (wp.h[0] + 0.2), feed === 'belt' ? S.max[1] + 0.12 : (S.min[1] + S.max[1]) / 2, S.min[2] + wp.h[2] * 0.3), r); if (!w2) return; // a belt climbs over the top outer edge: under the arm it is never seen // the outer flank, so the feed drapes outside the arm where it can be seen
      let from = null;
      if (src) from = at(src, V((src.S.min[0] + src.S.max[0]) / 2 + side * src.h[0], src.S.min[1] + src.h[1] * 0.55, src.S.max[2] + 0.1), r);
      if (!from) { const pv = V().setFromMatrixPosition(_m.multiplyMatrices(RI0, a.pivot.matrixWorld)); from = near(body, V(pv.x - side * 0.18, pv.y - 0.45, pv.z - 0.3), r, 1.2); }
      if (from && from.p.distanceTo(w2.p) > 1.25) from = null;                       // the pack is too far off: feed it from the hull beside the arm instead
      if (!from) from = near(body, V(w2.p.x - side * 0.45, w2.p.y + 0.35, w2.p.z - 0.35), r, 1.2);
      if (from) { const d = from.p.distanceTo(w2.p), belt = feed === 'belt'; H.link(from, w2, feed, { rise: belt ? 0.34 : 0.24, sag: belt ? 0.03 : 0.1 + d * 0.3, sway: 0.3, max: 1.3 }); } });
  }

  // ---- legs: hydraulic lines down thigh and shin, a loop over hip, knee and ankle ----
  if (m.walker) for (let i = 0; i < m.walker.legs.length; i++) { yield; const leg = m.walker.legs[i]; if (!leg.upper || !leg.upper.parent) continue; const key = 'leg' + i, fk = leg.fk || 1, L1 = leg.L1 / fk, L2 = leg.L2 / fk, sx = (leg.hip ? leg.hip[0] : 0) >= 0 ? 1 : -1;
    const stop = (o) => o === leg.lower || o === leg.foot, up = part(key + '.upper', leg.upper, stop), lw = part(key + '.lower', leg.lower, (o) => o === leg.foot || o === leg.upper), ft = part(key + '.foot', leg.foot, (o) => o === leg.lower || o === leg.upper);
    const rev = leg.bend && leg.bend[2] < -0.5 ? -1 : 1, slk = clamp((leg.r || 0.2) * 2.3, 0.24, 0.54);
    const ang = sx * rev > 0 ? -0.75 : -Math.PI + 0.75;
    const U = up && safe(() => ringRun(up, 1, -L1 * 0.16, -L1 * 0.86, ang, 'tube', { k: full ? 4 : 3 }));
    const Lo = full && lw && safe(() => ringRun(lw, 1, -L2 * 0.12, -L2 * 0.66, ang, 'tube', { k: 4 })); // held frames keep the thigh line only
    safe(() => ram(up, 1, -L1 * 0.22, -L1 * 0.82, HP, 0.055)); // a ram down the front of the thigh, another behind the shin
    if (U) safe(() => { const ua = endOf(U, 'a'), b2 = near(body, V(ua.p.x * 0.8, ua.p.y + 0.34, ua.p.z * 0.8), 0.04, 1.0); if (b2) H.link(b2, ua, 'tube', { slack: Math.min(0.38, slk * 0.85) }); });
    if (U && Lo) safe(() => H.link(endOf(U, 'b'), endOf(Lo, 'a'), 'tube', { slack: slk }));
    if (Lo && ft) safe(() => { const lb = endOf(Lo, 'b'), f2 = near(ft, V(lb.p.x, lb.p.y - 0.24, lb.p.z), 0.045, 0.8); if (f2) H.link(lb, f2, 'bundle', { slack: slk * 0.72, sway: 0.08 }); });
  }
  else safe(() => { const ch = part('legs', chassisNode(m)); if (!ch) return; const S = ch.S; // a chassis: two trunk lines up into the hull
    const cx = (S.min[0] + S.max[0]) / 2;
    for (const s of [1, -1]) { const c1 = at(ch, V(cx + s * ch.h[0] * 0.3, S.max[1] + 0.3, S.min[2] + ch.h[2] * 0.25), 0.05); if (!c1) continue; const b2 = near(body, V(c1.p.x * 0.8, c1.p.y + 0.5, c1.p.z), 0.05, 1.2); if (b2) H.link(c1, b2, s > 0 ? 'conduit' : 'tube', { slack: 0.4 }); }
    // and its own runs: a conduit along each flank of the chassis, a power line across its deck, and a second pair of lines up from the front corners
    for (const s of [1, -1]) safe(() => ringRun(ch, 2, S.min[2] + ch.h[2] * 0.14, S.min[2] + ch.h[2] * 0.86, s > 0 ? 0.25 : Math.PI - 0.25, 'tube', { k: full ? 5 : 3, clip: 2 }));
    safe(() => ringRun(ch, 2, S.min[2] + ch.h[2] * 0.2, S.min[2] + ch.h[2] * 0.8, HP, 'power', { k: full ? 4 : 3 }));
    for (const s of [1, -1]) safe(() => { const c1 = at(ch, V(cx + s * ch.h[0] * 0.34, S.max[1] + 0.3, S.min[2] + ch.h[2] * 0.72), 0.045); if (!c1) return; const b2 = near(body, V(c1.p.x * 0.75, c1.p.y + 0.5, c1.p.z * 0.7), 0.045, 1.2); if (b2 && b2.p.distanceTo(c1.p) < 1.3) H.link(c1, b2, 'bundle', { slack: 0.45, sway: 0.14 }); }); });

  // ---- tail: hydraulic feed line from the rear hull into the first tail segment (hero frame only) ----
  if (full && m.tail && m.tail.segs && m.tail.segs[0]) {
    yield;
    safe(() => {
      const seg0 = m.tail.segs[0], seg1 = m.tail.segs[1] || null;
      const tp = part('tail', seg0, (o) => o === seg1); if (!tp) return;
      const tS = tp.S, t1 = at(tp, V(0, tS.max[1] + 0.12, (tS.min[2] + tS.max[2]) * 0.5), 0.04); if (!t1) return;
      const b2 = near(body, V(t1.p.x, t1.p.y + 0.24, t1.p.z + 0.3), 0.04, 0.9);
      if (b2 && b2.p.distanceTo(t1.p) > 0.14) H.link(b2, t1, 'tube', { slack: 0.45, sway: 0.12 });
    });
  }

  // ---- mantle: dorsal signal/power bundle from the upper hull into the mantle mounting collar ----
  if (full && m.mantle && m.mantle.root) {
    const mb = m.mantle.root.getObjectByName('mantleBase');
    if (mb) {
      yield;
      safe(() => {
        const mp = part('mantle', mb); if (!mp) return;
        const mS = mp.S, m1 = at(mp, V((mS.min[0] + mS.max[0]) * 0.5, (mS.min[1] + mS.max[1]) * 0.5, mS.min[2] - 0.08), 0.035); if (!m1) return;
        const b2 = near(body, V(m1.p.x, m1.p.y - 0.18, m1.p.z - 0.16), 0.035, 0.8);
        if (b2 && b2.p.distanceTo(m1.p) > 0.1) H.link(b2, m1, 'bundle', { slack: 0.32, sway: 0.08 });
      });
    }
  }

  // ---- a held frame: the Chorus's own wires, pale and lit, into the skull and the pilot's seat ----
  if (m.hostile && head) safe(() => { const S = body.S, hS = head.S, hcx = (hS.min[0] + hS.max[0]) / 2;
    const node = snap(S, V((S.min[0] + S.max[0]) / 2, y0 + bh * 0.9, S.min[2] - 0.3), 1.5); if (!node) return;
    if (!WIRES.dry) { const tx = V(1, 0, 0), ty = V().crossVectors(node.n, tx).normalize(), p = node.p.clone().addScaledVector(node.n, 0.04); oriented(body.b, 'cbox', DARK, 0.2, 0.16, 0.09, p, tx, ty, node.n, 0.02); oriented(body.b, 'box', PALE, 0.1, 0.05, 0.03, p.clone().addScaledVector(node.n, 0.05), tx, ty, node.n); }
    for (const s of [1, -1]) { const from = anchor(body, node.p.clone().addScaledVector(V(1, 0, 0), s * 0.06), node.n, 0.02), to = at(head, V(hcx + s * head.h[0] * 0.22, hS.max[1] - head.h[1] * 0.22, hS.min[2] - 0.25), 0.02); if (to) H.link(from, to, 'chorus', { glow: true, fixed: true, rise: 0.26, sag: -0.04, sway: 0.1, max: 1.7 }); }
    const chest = at(body, V((S.min[0] + S.max[0]) / 2, y0 + bh * 0.66, S.max[2] + 0.3), 0.02, 1.5), chin = at(head, V(hcx, hS.min[1] + head.h[1] * 0.1, (hS.min[2] + hS.max[2]) / 2), 0.02);
    if (chest && chin) H.link(chest, chin, 'chorus', { glow: true, fixed: true, rise: 0.2, sag: 0.02, sway: 0.08, max: 1.5 });
    for (const pa of chorusTo) { if (!pa) continue; const from = anchor(body, node.p.clone(), node.n, 0.02); H.link(from, pa, 'chorus', { glow: true, fixed: true, rise: 0.3, sag: 0, sway: 0.12, max: 1.6 }); } // and one to each shoulder: it holds the arms as well
    // the control stud on the crown: on some hulls every pink wire ran under a pauldron or behind a pack, and nothing marked the frame as held
    const top = snap(hS, V(hcx, hS.max[1] + 0.3, (hS.min[2] + hS.max[2]) / 2 - head.h[2] * 0.1), 1.2, UP); if (top) H.bead(Hd, toW(head, top.p), 0.17); });

  // sockets and runs become part of the pieces they sit on
  /** @type {any} */ let store = null;
  yield;
  if (key) { store = { parts: [] }; for (const P of parts) if (P.b.solid.length) { const g = safe(() => mergeIndexed(P.b.solid)); if (g) store.parts.push([P.key, g]); yield; } }
  if (!WIRES.dry) for (const P of parts) { if (P.b.solid.length || P.b.glow.length) { safe(() => fuse(P.node, P.b, mat, P.stop)); yield; } }
  const D = safe(() => H.build(m, mat, R, RI0));
  yield;
  const endsOut = ends.map(([k, p]) => ({ key: k, x: p.x, y: p.y, z: p.z })), dbg = WIRES.debug ? H.links.map((l) => l.type + (l.o.glow ? '*' : '') + ':' + l.A.p.distanceTo(l.B.p).toFixed(2)).join(' ') : '';
  let shared = false;
  // (the cache keeps the bones as keys only: the first frame's own bone nodes in it held that frame, and through it its whole battle, for the life of the page)
  if (store && D) { const keyOf = new Map(parts.map((P) => [P.node, P.key])); store.D = { ...D, bones: null }; store.boneKeys = D.bones.map((n) => keyOf.get(n)); store.ends = endsOut; store.dbg = dbg; if (store.boneKeys.every(Boolean)) { CACHE.set(key, store); shared = true; } }
  finish(m, mat, D, D ? D.bones : null, endsOut, R() * 6, !shared, dbg);
}

function finish(m, mat, D, bones, ends, t0, own, dbg) {
  const built = D ? attach(m, mat, D, bones, own) : null;
  const guard = [m.core.group, m.head.group, m.arms[0].pivot, m.arms[1].pivot, m.legs.group, m.tail && m.tail.root, m.mantle && m.mantle.root].filter(Boolean).map((n) => [n, n.parent]);
  const W = (m.wires = { mesh: built && built.mesh, glow: built && built.glow, gmat: built && built.gmat, cnt: built ? built.cnt : null, tips: built ? built.tips : [[], []], mids: built ? built.mids : [], ends, dbg,
    stage: -1, t: t0, sparkT: 1, hitCd: 0, lastFlash: 0, dead: false,
    release() { this.dead = true; for (const k of ['mesh', 'glow']) { const o = this[k]; if (o) { if (o.parent) o.parent.remove(o); o.geometry.dispose(); } this[k] = null; } if (built && built.skeleton) built.skeleton.dispose(); if (this.gmat) this.gmat.dispose(); },
    // the harness as plain meshes in the pose it is in now (frame space): for wreckage that keeps its wiring
    freeze() { const g = new THREE.Group(); for (const sm of [this.mesh, this.glow]) { if (!sm) continue; sm.updateMatrixWorld(true); /** @type {any} */ (built).skeleton.update(); const src = sm.geometry, ix = src.index, total = ix ? ix.count : src.attributes.position.count, dr = src.drawRange, s0 = dr.start, n = Math.max(0, Math.min(dr.count, total - s0)), geo = new THREE.BufferGeometry();
        if (ix) {
          const ia = ix.array;
          for (const k of ['position', 'normal', 'color', 'aFx']) { const at2 = src.attributes[k]; if (!at2) continue; const sz = at2.itemSize, out = new Float32Array(n * sz), sa = at2.array; for (let i = 0; i < n; i++) { const v = ia[s0 + i] * sz; for (let c = 0; c < sz; c++) out[i * sz + c] = sa[v + c]; } geo.setAttribute(k, new THREE.BufferAttribute(out, sz)); }
          const pos = geo.attributes.position, afx = geo.attributes.aFx; for (let i = 0; i < n; i++) { sm.getVertexPosition(ia[s0 + i], _a); pos.setXYZ(i, _a.x, _a.y, _a.z); if (afx) afx.setW(i, 0); } geo.computeVertexNormals();
        } else {
          for (const k of ['position', 'normal', 'color', 'aFx']) { const at2 = src.attributes[k]; if (at2) geo.setAttribute(k, new THREE.BufferAttribute(at2.array.slice(s0 * at2.itemSize, (s0 + n) * at2.itemSize), at2.itemSize)); }
          const pos = geo.attributes.position, afx = geo.attributes.aFx; for (let i = 0; i < n; i++) { sm.getVertexPosition(s0 + i, _a); pos.setXYZ(i, _a.x, _a.y, _a.z); if (afx) afx.setW(i, 0); } geo.computeVertexNormals();
        }
        const me = new THREE.Mesh(geo, sm.material); me.receiveShadow = true; g.add(me); } return g; },
  });
  if (built) {
    const watch = function () { if (W.dead) return; for (const [n, p] of guard) if (n.parent !== p) { W.dead = true; if (W.mesh) W.mesh.geometry.setDrawRange(0, 0); if (W.glow) W.glow.geometry.setDrawRange(0, 0); return; } }; // the frame has come apart: the harness goes with it
    built.mesh.onBeforeRender = watch;
    if (built.glow) m.chorusWires = { mesh: built.glow, material: built.gmat, dark: 0, dim(k = 1) { this.dark = clamp(k, 0, 1); /** @type {any} */ (built).gmat.color.setScalar((1 - this.dark) * 0.9 + 0.05); return this; } };
    setStage(m, 0);
  }
}

function setStage(m, st) {
  const W = m.wires; if (!W || !W.mesh || W.dead) return; W.stage = st; const c = W.cnt;
  if (st <= 0) W.mesh.geometry.setDrawRange(0, c[0] + c[1] + c[2]); else if (st === 1) W.mesh.geometry.setDrawRange(c[0], c[1] + c[2] + c[3]); else W.mesh.geometry.setDrawRange(c[0] + c[1], c[2] + c[3] + c[4]);
}
const spark = (s, n, speed) => { const fx = WIRES.fx && WIRES.fx.deref(); if (!fx || !fx.sparks || !s.bone.parent) return; _a.copy(s.p).applyMatrix4(s.bone.matrixWorld); fx.sparks(_a.x, _a.y, _a.z, n, Math.random() < 0.5 ? 0xffd27a : 0x9fe8ff, speed); };

// Once a frame: which loops have parted, the pulse in the Chorus's wires, and sparks from bared ends and from joints as they are hit.
export function wireTick(m, dt) {
  const W = m.wires; if (!W || W.dead || !W.mesh) return;
  const frac = 1 - (m.hurt || 0), st = frac < 0.33 ? 2 : frac < 0.66 ? 1 : 0;
  if (m.lod > 0 && st === W.stage && st === 0 && !(m.flash > W.lastFlash + 0.2)) {
    W.t += dt; W.hitCd -= dt; W.lastFlash = m.flash;
    return;
  }
  if (st !== W.stage) { const was = W.stage; setStage(m, st); if (st > was && was >= 0) for (let k = Math.max(0, was); k < st; k++) for (const s of W.tips[k]) spark(s, 7, 8); }
  W.t += dt;
  const ch = m.chorusWires; if (ch && ch.dark < 1) { const p = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(W.t * 4.4)) * (0.8 + 0.2 * Math.sin(W.t * 0.83 + 1)); /* a steady, obvious beat that never drops to dull: at its low point the pink must still read as the lit accent */ ch.material.color.setScalar(p * (1 - ch.dark) + 0.05 * ch.dark); }
  if (!WIRES.fx) return;
  if (st > 0 && (W.sparkT -= dt) <= 0) { W.sparkT = (m.useTiers ? 0.45 : 1.3) + Math.random() * 1.6; const live = st > 1 ? W.tips[0].concat(W.tips[1]) : W.tips[0]; if (live.length) spark(live[(Math.random() * live.length) | 0], 3, 5); }
  // a hurt held frame coughs dark exhaust off its rear deck (the player's own exhaust is richer and lives in anim.js)
  if (!m.useTiers && st > 0 && m.torso && m.root.visible && (W.exT = (W.exT ?? Math.random()) - dt) <= 0) { W.exT = st > 1 ? 0.7 : 1.3; const fx = WIRES.fx.deref(); if (fx && fx.smoke) { const bb = m.backBase; _a.set(0, bb ? bb[1] + 0.3 : 1.2, bb ? bb[2] - 0.12 : -0.6); m.torso.localToWorld(_a); fx.smoke(_a.x, _a.y, _a.z, 1, st > 1 ? 0.3 : 0.2, st > 1 ? 0x2a2624 : 0x5a5e66); } }
  W.hitCd -= dt;
  if (m.flash > W.lastFlash + 0.2 && W.hitCd <= 0 && W.mids.length) { W.hitCd = 0.16; spark(W.mids[(Math.random() * W.mids.length) | 0], m.useTiers ? 5 : 3, 6); }
  W.lastFlash = m.flash;
}

// The node a chassis's cables ride on. A hover skirt bobs and breathes inside its legs group (Mech.update moves hover.float),
// so cables plugged into the group itself were left up to 0.09 off the skirt at the ends of the bob: they ride the float instead.
// A flyer's wings flap and a chip wheel's hoop turns inside their legs groups, so their cables ride the fixed keel or carriage (legs.body).
const chassisNode = (m) => (m.legs.hover && m.legs.hover.float && m.legs.hover.float.parent ? m.legs.hover.float : (m.legs.kind === 'flyer' || m.legs.kind === 'ring') && m.legs.body && m.legs.body.parent ? m.legs.body : m.legs.group);

// which node a recorded cable end sits on (for the attachment audit)
export function wireNode(m, key) {
  const [a, b] = key.split('.');
  if (a === 'core') return { node: m.core.group };
  if (a === 'head') return { node: m.head.group, skip: (o) => o.name === 'tierCrest' || o.name === 'headWear' || m.eyes.some((e) => e.n === o) || (m.mouths || []).includes(o) };
  if (a === 'legs') return { node: chassisNode(m) };
  if (a === 'tail') return m.tail && m.tail.segs && m.tail.segs[0] ? { node: m.tail.segs[0], skip: (o) => o === (m.tail.segs[1] || null) } : null;
  if (a === 'mantle') { const mb = m.mantle && m.mantle.root && m.mantle.root.getObjectByName('mantleBase'); return mb ? { node: mb } : null; }
  if (a.startsWith('back')) return { node: m.backs[+a.slice(4)].group, skip: (o) => !!(o.userData && o.userData.moving) };
  if (a.startsWith('arm')) { const A = m.arms[+a.slice(3)]; return b === 'upper' ? { node: A.upper, skip: (o) => o === A.elbow } : b === 'fore' ? { node: A.elbow, skip: (o) => o === A.hand } : b === 'weapon' ? { node: A.weapon.group } : { node: A.pauld, skip: (o) => o === A.hand || o.name === 'shoulderMount' }; }
  if (a.startsWith('leg')) { const L = m.walker.legs[+a.slice(3)]; return b === 'upper' ? { node: L.upper, skip: (o) => o === L.lower || o === L.foot } : b === 'lower' ? { node: L.lower, skip: (o) => o === L.foot || o === L.upper } : { node: L.foot, skip: (o) => o === L.lower || o === L.upper }; }
  return null;
}
