// Body-driven sockets. Every body is measured once (its width and depth at each height) and the places parts
// attach are read off its real surface: how far it sits down onto the legs, where the shoulders, back mounts
// and neck are, and how wide the legs should stand under it. Parts hang from these, not from fixed offsets.
import * as THREE from 'three';
import { Theme } from '../core/theme.js';

const STEP = 0.1, XB = 0.2, cache = new Map(), _v = new THREE.Vector3();

// Width profile of a built body group (in its parent's frame): one slice every STEP from y = 0 upward.
export function profile(key, group) {
  const k = key + '|' + Theme.idx + '|' + group.scale.x.toFixed(3);
  if (cache.has(k)) return cache.get(k);
  group.updateMatrixWorld(true);
  const inv = group.parent ? new THREE.Matrix4().copy(group.parent.matrixWorld).invert() : null, m = new THREE.Matrix4();
  const sl = [];
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    m.copy(o.matrixWorld); if (inv) m.premultiply(inv);
    const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      _v.fromBufferAttribute(a, i).applyMatrix4(m); const s = Math.floor(_v.y / STEP); if (s < 0 || s > 60) continue;
      const q = sl[s] || (sl[s] = { hx: 0, z0: 0, z1: 0, n: 0, zb: [] });
      const ax = Math.abs(_v.x); if (ax > q.hx) q.hx = ax; if (_v.z < q.z0) q.z0 = _v.z; if (_v.z > q.z1) q.z1 = _v.z; q.n++;
      const bi = Math.min(9, Math.floor(ax / XB)); if (q.zb[bi] === undefined || _v.z < q.zb[bi]) q.zb[bi] = _v.z; // the back surface, by distance from the centre line
    }
  });
  for (let i = 0; i < sl.length; i++) if (!sl[i]) sl[i] = { hx: 0, z0: 0, z1: 0, n: 0, zb: [] };
  // the belt: the lowest height at which the body has spread to most of its width (below it is only the waist stem)
  let wide = 0; const lim = Math.min(sl.length, Math.round(1.7 * group.scale.x / STEP)); for (let i = 0; i < lim; i++) if (sl[i].hx > wide) wide = sl[i].hx;
  let belt = 0; for (let i = 0; i < lim; i++) if (sl[i].hx >= wide * 0.8) { belt = i; break; }
  let stem = 0; for (let i = 0; i < belt; i++) if (sl[i].hx > stem) stem = sl[i].hx;
  const P = { sl, beltY: belt * STEP, beltX: sl[belt] ? sl[belt].hx : wide, beltZ0: sl[belt] ? sl[belt].z0 : 0, beltZ1: sl[belt] ? sl[belt].z1 : 0, stem: stem || wide * 0.6, wide, top: sl.length * STEP };
  cache.set(k, P); return P;
}
// The slice of a profile at a height (clamped), averaged with its neighbours so a single stray vertex does not decide a socket.
export function at(P, y) {
  const i = Math.max(0, Math.min(P.sl.length - 1, Math.round(y / STEP)));
  const a = P.sl[Math.max(0, i - 1)], b = P.sl[i], c = P.sl[Math.min(P.sl.length - 1, i + 1)];
  return { hx: Math.max(b.hx, Math.min(a.hx, c.hx)), z0: Math.min(b.z0, Math.max(a.z0, c.z0)), z1: Math.max(b.z1, Math.min(a.z1, c.z1)), n: b.n };
}

// How far the body sinks onto its legs so the wide part of it, not a thin waist, meets the hips.
// Four-legged and vehicle chassis take the body lower than two-legged ones (which need room for the thighs to swing).
export function seatDrop(P, L) {
  const quad = L.walker && L.walker.legs.length >= 4, walker = L.kind === 'walker';
  const want = P.beltY - (Theme.idx ? 0.34 : 0.3);
  return Math.max(0, Math.min(want, quad ? 0.62 : walker ? 0.46 : 0.4));
}

// How wide and deep the legs stand for this body: hips sit under the body's own edges, within what the leg set can do.
export function stance(P, L) {
  if (!L.walker) return { sx: 1, sz: 1 };
  const legs = L.walker.legs; let hx = 0, hz = 0; for (const d of legs) { hx = Math.max(hx, Math.abs(d.hip[0])); hz = Math.max(hz, Math.abs(d.hip[2])); }
  const sx = hx > 0.05 ? Math.max(0.9, Math.min(1.28, (P.beltX * 0.6) / hx)) : 1;
  const depth = (P.beltZ1 - P.beltZ0) / 2, sz = hz > 0.05 ? Math.max(0.9, Math.min(1.25, (depth * 0.72) / hz)) : 1;
  return { sx, sz };
}

// Sockets on the body surface, in the torso frame, after the body has been seated (C is the builder's result, already moved).
export function sockets(P, C, seat) {
  const sh = at(P, C.shoulderY + seat), bk = at(P, C.back[1] + seat);
  return {
    // the shoulder joint sits just inside the body's side at shoulder height (never further out than the surface)
    shoulderX: Math.max(0.5, Math.min(C.shoulderX, sh.hx + 0.1)), shoulderSurf: sh.hx,
    // the pack plate lies on the back surface at mount height
    backZ: Math.min(-0.2, bk.z0 + 0.04), backSurf: bk.z0,
  };
}

// ---- joint pieces ----
import { Builder } from '../gfx/build.js';

// A real joint at every hip: a housing sized to the leg, tied back to the middle of the pelvis, so no leg ever
// hangs off thin air whatever body it is under. Market: furry haunches. War: armoured housings on a cross-beam.
// Built into the pelvis (L.body) so it rides the walk bob with the hips.
export function hipJoints(L, pal, mat) {
  if (!L.walker) return null;
  const war = !!Theme.idx, b = new Builder(pal), host = L.body || L.group;
  const kx = host.scale.x, ky = host.scale.y, kz = host.scale.z;
  for (const d of L.walker.legs) {
    const R = (d.r ?? d.L1 / (d.fk || 1) * 0.2 + 0.04) * (d.fk || 1) / ky; // leg radius, in the host's units
    const x = d.hip[0] / kx, y = d.hip[1] / ky, z = d.hip[2] / kz, s = Math.sign(x) || 1;
    if (war) {
      b.cyl('K', R * 1.18, R * 1.18, R * 1.5, 10, x, y, z, 0, 0, Math.PI / 2);          // housing round the hip pin
      b.cyl('L', R * 0.6, R * 0.6, R * 1.7, 8, x, y, z, 0, 0, Math.PI / 2);              // pin cap
      b.cbox('PD', Math.abs(x) + 0.06, R * 0.9, R * 1.3, x / 2, y + R * 0.1, z, 0.03);    // cross-beam to the pelvis
      b.cbox('P', R * 1.5, R * 0.7, R * 1.9, x + s * R * 0.2, y + R * 1.0, z, 0.04, 0, 0, s * -0.25); // hip guard plate
    } else {
      b.ball('S', R * 1.32, 1, x, y + R * 0.1, z, 1.05, 1, 1.1);                          // haunch
      b.ball('S', R * 1.5, 1, x * 0.55, y + R * 0.35, z * 0.8, 1.2, 0.95, 1.15);          // muscle running into the body
      b.ball('SL', R * 0.5, 0, x + s * R * 1.0, y, z, 0.5, 1, 1);                          // a pale patch on the outside of the haunch
    }
  }
  const m = b.build(mat); m.name = 'hipJoints'; host.add(m); return m;
}

// The skirt: the body carried down to the hips. A body on a thin stem reads as perched on its legs, and the legs as
// detached from it, so the gap between the hips and the body's belt is filled with a mass nearly as wide as the body:
// a furry barrel under market food, an armoured basket under a war hull. Sized to both the body and the leg set.
export function seatCollar(P, L, seat, pal, mat) {
  const war = !!Theme.idx, b = new Builder(pal);
  let hx = 0.5, hz = 0.5; if (L.walker) { hx = 0; hz = 0; for (const d of L.walker.legs) { hx = Math.max(hx, Math.abs(d.hip[0])); hz = Math.max(hz, Math.abs(d.hip[2])); } }
  const R = Math.max(P.beltX * 0.84, P.wide * 0.8), r0 = Math.max(P.stem * 0.9, Math.min(R, Math.max(P.beltX * 0.62, hx * 0.9)));
  const depth = Math.max(0.3, (P.beltZ1 - P.beltZ0) / 2), rz = Math.max(0.55, Math.min(1.5, Math.max(depth * 0.84, hz + r0 * 0.3) / R)), zc = (P.beltZ0 + P.beltZ1) / 2 * 0.6;
  const y0 = -seat - 0.12, y1 = Math.max(y0 + 0.3, P.beltY - seat + 0.06), hh = y1 - y0;
  if (war) {
    b.lathe('PD', [[r0 * 0.9, 0], [r0, 0.04], [R, Math.min(0.24, hh * 0.5)], [R, hh - 0.04], [R * 0.9, hh]], 16, 0, y0, zc, 0, 0, 0, 1, rz);
    b.torus('K', R * 1.01, 0.04, 0, y0 + Math.min(0.24, hh * 0.5), zc, Math.PI / 2, 0, 0, 18); b.torus('L', R * 1.01, 0.03, 0, y1 - 0.08, zc, Math.PI / 2, 0, 0, 18);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.box('L', 0.06, 0.06, 0.05, Math.cos(a) * R * 1.02, y0 + hh * 0.62, zc + Math.sin(a) * R * 1.02 * rz, 0, -a, 0); }
    for (const s of [-1, 1]) b.cbox('K', 0.06, Math.max(0.12, hh * 0.5), 0.3, s * R * 1.0, y0 + hh * 0.6, zc, 0.02);
  } else {
    b.lathe('S', [[r0 * 0.8, 0], [r0, 0.06], [R, Math.min(0.26, hh * 0.5)], [R * 1.01, hh * 0.8], [R * 0.9, hh]], 16, 0, y0, zc, 0, 0, 0, 1, rz);
    b.ball('SL', R * 0.62, 1, 0, y0 + hh * 0.5, zc + R * rz * 0.62, 1.05, Math.min(1, hh / (R * 1.1)), 0.55); // pale belly
  }
  const m = b.build(mat); m.name = 'seatCollar'; return m;
}

// A fixed joint on the body at each shoulder, reaching from the body's side out to the arm's pivot, so the arm
// is plugged into something at every pose (the arm's own shoulder ball turns inside it).
export function shoulderJoint(side, C, SK, pal, mat) {
  const war = !!Theme.idx, b = new Builder(pal), x1 = C.shoulderX, x0 = Math.min(x1 - 0.1, SK.shoulderSurf * 0.82), len = x1 - x0, y = C.shoulderY;
  if (war) { b.cyl('K', 0.2, 0.22, len, 10, side * (x0 + len / 2), y, 0, 0, 0, Math.PI / 2); b.torus('L', 0.23, 0.035, side * (x0 + 0.04), y, 0, 0, Math.PI / 2, 0, 12); b.cyl('PD', 0.26, 0.26, 0.1, 10, side * (x1 - 0.04), y, 0, 0, 0, Math.PI / 2); }
  else { b.ball('S', 0.26, 1, side * (x0 + len * 0.45), y - 0.02, 0, Math.max(1, len / 0.3), 0.95, 1); b.ball('SL', 0.12, 0, side * (x1 - 0.06), y + 0.16, 0.08, 1, 0.5, 1); }
  const m = b.build(mat); m.name = 'shoulderJoint'; return m;
}

// Where something can stand on top of a part: the middle of its upper mass, and the real surface height there
// (a bounding box will not do: wings, claws and bowls have their box top far from any surface).
export function mountPoint(obj, maxY = 1.1) {
  obj.updateMatrixWorld(true);
  const inv = obj.parent ? new THREE.Matrix4().copy(obj.parent.matrixWorld).invert() : null, m = new THREE.Matrix4(), P = [];
  obj.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; m.copy(o.matrixWorld); if (inv) m.premultiply(inv); const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { _v.fromBufferAttribute(a, i).applyMatrix4(m); P.push(_v.x, _v.y, _v.z); } });
  if (!P.length) return [0, 0.3, 0];
  let lo = Infinity, hi = -Infinity; for (let i = 1; i < P.length; i += 3) { if (P[i] < lo) lo = P[i]; if (P[i] > hi) hi = P[i]; }
  hi = Math.min(hi, maxY + 0.2);
  // the upper mass: centroid of everything in the top 40% (below the cap)
  let cx = 0, cz = 0, n = 0; const cut = hi - (hi - lo) * 0.4; for (let i = 0; i < P.length; i += 3) if (P[i + 1] >= cut && P[i + 1] <= hi) { cx += P[i]; cz += P[i + 2]; n++; }
  if (n) { cx /= n; cz /= n; }
  // the surface under that point: the highest vertex close to it, widening the search until one is found
  for (const r of [0.14, 0.24, 0.4, 0.8, 9]) { let y = -Infinity; for (let i = 0; i < P.length; i += 3) if (P[i + 1] <= hi && Math.hypot(P[i] - cx, P[i + 2] - cz) < r && P[i + 1] > y) y = P[i + 1]; if (y > -Infinity) return [cx, Math.min(maxY, y) - 0.04, cz]; }
  return [cx, lo, cz];
}

// The body's back surface at a height and a distance from the centre line (y in the builder's frame, before seating).
export function backAt(P, y, x = 0) {
  const s = Math.max(0, Math.min(P.sl.length - 1, Math.round(y / STEP))), bi = Math.min(9, Math.floor(Math.abs(x) / XB));
  let z; for (const ds of [0, 1, -1]) { const q = P.sl[s + ds]; if (!q) continue; for (const db of [0, -1, 1]) { const v = q.zb[bi + db]; if (v !== undefined && (z === undefined || v > z)) z = v; } if (z !== undefined) break; }
  return z !== undefined ? z : at(P, y).z0;
}
// A mounting plate where a pack meets the back: the pack sits on this, the plate sits on the body.
export function packPlate(x, y, z, sc, pal, mat, reach = 0) {
  const b = new Builder(pal);
  // where the pack stands off the body, two struts carry it back to the plate
  if (reach > 0.08) for (const sx of [-1, 1]) b.cyl(Theme.idx ? 'K' : 'wood', 0.05, 0.05, reach + 0.1, 6, x + sx * 0.18 * sc, y, z - reach / 2, Math.PI / 2);
  if (Theme.idx) { b.cbox('PD', 0.62 * sc, 0.5 * sc, 0.16, x, y, z, 0.03); b.cbox('K', 0.5 * sc, 0.38 * sc, 0.2, x, y, z - 0.02, 0.02); for (const sx of [-1, 1]) for (const sy of [-1, 1]) b.box('L', 0.06, 0.06, 0.06, x + sx * 0.25 * sc, y + sy * 0.19 * sc, z - 0.08); }
  else { b.rbox('SL', 0.6 * sc, 0.48 * sc, 0.18, x, y, z, 0.07); b.torus('K', 0.2 * sc, 0.03, x, y, z - 0.08, 0, 0, 0, 10); for (const sx of [-1, 1]) b.cyl('wood', 0.035, 0.035, 0.2, 6, x + sx * 0.24 * sc, y, z - 0.06, Math.PI / 2); }
  const m = b.build(mat); m.name = 'packPlate'; return m;
}
// The highest surface of a part near a point (in the part's own frame), for standing crests and trim on real geometry.
export function topAt(obj, x, z, r = 0.22, fallback = 0.8) {
  obj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), m = new THREE.Matrix4(); let y = -Infinity;
  obj.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; m.multiplyMatrices(inv, o.matrixWorld); const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { _v.fromBufferAttribute(a, i).applyMatrix4(m); if (Math.hypot(_v.x - x, _v.z - z) < r && _v.y > y) y = _v.y; } });
  return y > -Infinity ? y : fallback;
}

// The rear-most point of the body inside a footprint (torso frame), sampled across whole triangles so flat faces count.
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3(), _rc = new THREE.Vector3(), _rm = new THREE.Matrix4(), _ri = new THREE.Matrix4();
export function rearOf(torso, objs, x0, x1, y0, y1) {
  torso.updateMatrixWorld(true); _ri.copy(torso.matrixWorld).invert(); let z = Infinity;
  for (const obj of objs) if (obj) obj.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count; _rm.multiplyMatrices(_ri, o.matrixWorld);
    for (let i = 0; i < n; i += 3) {
      _ra.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(_rm); _rb.fromBufferAttribute(P, I ? I.getX(i + 1) : i + 1).applyMatrix4(_rm); _rc.fromBufferAttribute(P, I ? I.getX(i + 2) : i + 2).applyMatrix4(_rm);
      if (Math.max(_ra.x, _rb.x, _rc.x) < x0 || Math.min(_ra.x, _rb.x, _rc.x) > x1 || Math.max(_ra.y, _rb.y, _rc.y) < y0 || Math.min(_ra.y, _rb.y, _rc.y) > y1) continue;
      if (Math.min(_ra.z, _rb.z, _rc.z) >= z) continue;
      const k = Math.max(1, Math.min(8, Math.ceil(Math.max(_ra.distanceTo(_rb), _rb.distanceTo(_rc), _rc.distanceTo(_ra)) / 0.1)));
      for (let a = 0; a <= k; a++) for (let b = 0; b <= k - a; b++) { const u = a / k, v = b / k, w = 1 - u - v, x = _ra.x * u + _rb.x * v + _rc.x * w, y = _ra.y * u + _rb.y * v + _rc.y * w; if (x < x0 || x > x1 || y < y0 || y > y1) continue; const q = _ra.z * u + _rb.z * v + _rc.z * w; if (q < z) z = q; }
    }
  });
  return z;
}

// Small detail set on a body's real surface: seeds, crumbs and glints on food; bolts, vents and unit marks on war hulls.
// Points are sampled on the body's own triangles (area-weighted, deterministic per body), so nothing floats or sinks.
const _dn = new THREE.Vector3(), _de = new THREE.Vector3(), _df = new THREE.Vector3();
export function surfaceDress(torso, body, pal, mat, seedStr, war, count = 34) {
  torso.updateMatrixWorld(true); _ri.copy(torso.matrixWorld).invert();
  const tris = []; let total = 0;
  body.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || (o.material && o.material.transparent)) return;
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count; _rm.multiplyMatrices(_ri, o.matrixWorld);
    for (let i = 0; i < n; i += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(_rm), b = new THREE.Vector3().fromBufferAttribute(P, I ? I.getX(i + 1) : i + 1).applyMatrix4(_rm), c = new THREE.Vector3().fromBufferAttribute(P, I ? I.getX(i + 2) : i + 2).applyMatrix4(_rm);
      _de.subVectors(b, a); _df.subVectors(c, a); const nn = new THREE.Vector3().crossVectors(_de, _df), ar = nn.length() / 2; if (ar < 0.004) continue;
      nn.normalize(); total += ar; tris.push({ a, b, c, n: nn, ar, acc: total });
    }
  });
  const B = new Builder(pal); B.ao = 0;
  if (!tris.length) return B.build(mat);
  let h = 2166136261; for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
  const pick = () => { const t = rnd() * total; let lo = 0, hi = tris.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (tris[m].acc < t) lo = m + 1; else hi = m; } const T = tris[lo]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } return { x: T.a.x + (T.b.x - T.a.x) * u + (T.c.x - T.a.x) * v, y: T.a.y + (T.b.y - T.a.y) * u + (T.c.y - T.a.y) * v, z: T.a.z + (T.b.z - T.a.z) * u + (T.c.z - T.a.z) * v, n: T.n }; };
  const seedCol = [0xfff2c8, 0x4a2f1c, 0xffe08a, 0xffffff][h % 4], mark = [0xe9b22a, 0xf2f2f2, 0xff5a3a][h % 3];
  let tops = 0, sides = 0;
  for (let i = 0; i < count * 5 && tops + sides < count; i++) {
    const p = pick(), n = p.n; if (n.z > 0.75 && Math.abs(p.x) < 0.5) continue; // keep the face clear
    const ox = n.x * 0.012, oy = n.y * 0.012, oz = n.z * 0.012, yaw = Math.atan2(n.x, n.z);
    if (n.y > 0.55 && tops < count * 0.55) { tops++;
      if (war) { if (tops % 4 === 0) { B.box('K', 0.26, 0.03, 0.05, p.x, p.y + 0.012, p.z, 0, yaw); B.box('K', 0.26, 0.03, 0.05, p.x - Math.sin(yaw + 1.57) * 0.09, p.y + 0.012, p.z - Math.cos(yaw + 1.57) * 0.09, 0, yaw); } else B.box('L', 0.07, 0.05, 0.07, p.x, p.y + 0.018, p.z, 0, rnd() * 3); }
      else if (tops % 5 === 0) B.box(0xffffff, 0.09, 0.012, 0.045, p.x + ox, p.y + 0.008, p.z + oz, 0, 0.6); // a glint
      else B.ball(seedCol, 0.046, 0, p.x + ox, p.y + oy + 0.008, p.z + oz, 1.5, 0.55, 0.9);
    } else if (Math.abs(n.y) < 0.45 && sides < count * 0.5) { sides++;
      if (war) {
        if (sides % 5 === 0) { for (let k = 0; k < 3; k++) B.box('K', 0.2, 0.028, 0.03, p.x + ox * 2, p.y + (k - 1) * 0.06, p.z + oz * 2, 0, yaw); } // a vent
        else if (sides % 5 === 1) { B.box(mark, 0.22, 0.05, 0.02, p.x + ox * 2, p.y, p.z + oz * 2, 0, yaw); B.box(mark, 0.1, 0.05, 0.02, p.x + ox * 2, p.y - 0.08, p.z + oz * 2, 0, yaw); } // a unit mark
        else for (let k = -1; k <= 1; k++) B.box('L', 0.045, 0.045, 0.045, p.x + ox * 2 + Math.cos(yaw) * k * 0.11, p.y, p.z + oz * 2 - Math.sin(yaw) * k * 0.11, 0, yaw); // a row of bolts
      } else if (sides % 3 === 0) B.ball(seedCol, 0.04, 0, p.x + ox * 2, p.y - 0.03, p.z + oz * 2, 0.8, 1.7, 0.8); // a drip
      else B.ball(seedCol, 0.03, 0, p.x + ox * 2, p.y, p.z + oz * 2, 1, 1, 1); // a crumb
    }
  }
  const m = B.build(mat); m.name = 'dress'; return m;
}
