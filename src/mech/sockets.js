// @ts-check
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
  const sl = []; let outerWide = 0; const yLim = 1.7 * group.scale.x;
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    m.copy(o.matrixWorld); if (inv) m.premultiply(inv);
    const a = o.geometry.attributes.position, n = o.userData.hullVerts !== undefined ? Math.min(a.count, o.userData.hullVerts) : a.count;
    for (let i = 0; i < n; i++) {
      _v.fromBufferAttribute(a, i).applyMatrix4(m); const s = Math.floor(_v.y / STEP); if (s < 0 || s > 60) continue;
      const q = sl[s] || (sl[s] = { hx: 0, z0: 0, z1: 0, n: 0, zb: [] });
      const ax = Math.abs(_v.x); if (ax > q.hx) q.hx = ax; if (_v.z < q.z0) q.z0 = _v.z; if (_v.z > q.z1) q.z1 = _v.z; q.n++;
      const bi = Math.min(9, Math.floor(ax / XB)); if (q.zb[bi] === undefined || _v.z < q.zb[bi]) q.zb[bi] = _v.z; // the back surface, by distance from the centre line
    }
    for (let i = n; i < a.count; i++) { _v.fromBufferAttribute(a, i).applyMatrix4(m); if (_v.y >= 0 && _v.y < yLim && Math.abs(_v.x) > outerWide) outerWide = Math.abs(_v.x); }
  });
  for (let i = 0; i < sl.length; i++) if (!sl[i]) sl[i] = { hx: 0, z0: 0, z1: 0, n: 0, zb: [] };
  // the belt: the lowest height at which the body has spread to most of its width (below it is only the waist stem)
  let wide = 0; const lim = Math.min(sl.length, Math.round(1.7 * group.scale.x / STEP)); for (let i = 0; i < lim; i++) if (sl[i].hx > wide) wide = sl[i].hx;
  let fullWide = wide; for (let i = lim; i < sl.length; i++) if (sl[i].hx > fullWide) fullWide = sl[i].hx;
  let belt = 0; for (let i = 0; i < lim; i++) if (sl[i].hx >= wide * 0.8) { belt = i; break; }
  let stem = 0; for (let i = 0; i < belt; i++) if (sl[i].hx > stem) stem = sl[i].hx;
  const P = { sl, beltY: belt * STEP, beltX: sl[belt] ? sl[belt].hx : wide, beltZ0: sl[belt] ? sl[belt].z0 : 0, beltZ1: sl[belt] ? sl[belt].z1 : 0, stem: stem || wide * 0.6, wide, fullWide, outerWide: Math.max(wide, outerWide), top: sl.length * STEP };
  cache.set(k, P); return P;
}
// The slice of a profile at a height (clamped), averaged with its neighbours so a single stray vertex does not decide a socket.
export function at(P, y) {
  const i = Math.max(0, Math.min(P.sl.length - 1, Math.round(y / STEP)));
  const a = P.sl[Math.max(0, i - 1)], b = P.sl[i], c = P.sl[Math.min(P.sl.length - 1, i + 1)];
  return { hx: Math.max(b.hx, Math.min(a.hx, c.hx)), z0: Math.min(b.z0, Math.max(a.z0, c.z0)), z1: Math.max(b.z1, Math.min(a.z1, c.z1)), n: b.n };
}

// Receptor class of a built leg set: decides how deeply a Cozy dish seats and what mount adapter bridges hip to hull.
/** @param {any} L @returns {HP.LegMount} */
export function legMount(L) {
  if (L.mount) return L.mount;
  if (L.kind === 'ring') return 'ring';
  if (L.kind === 'slither') return 'coiled';
  if (L.kind !== 'walker' || !L.walker) return 'deck';
  const legs = L.walker.legs;
  if (legs.length >= 4) return 'quad';
  if (legs.length === 3) return 'strider';
  let mr = 0; for (const d of legs) mr = Math.max(mr, d.r ?? 0.22);
  return mr <= 0.18 && L.hipY >= 1.52 ? 'strider' : 'biped';
}

// How far the body sinks onto its legs so the wide part of it, not a thin waist, meets the hips.
// Four-legged and vehicle chassis take the body lower than two-legged ones (which need room for the thighs to swing).
// Capped at 32% of L.hipY so short crawlers and tracks keep clear daylight and never drag arm-mounted weapons on the floor.
export function seatDrop(P, L) {
  const hCap = Math.max(0.24, (L.hipY || 1.3) * 0.32);
  if (Theme.idx) {
    const quad = L.walker && L.walker.legs.length >= 4, walker = L.kind === 'walker';
    const cap0 = quad ? 0.62 : walker ? 0.46 : 0.4;
    const cap = Math.min(hCap, L.seatCap !== undefined ? Math.min(cap0, L.seatCap) : cap0);
    return Math.max(0, Math.min(P.beltY - 0.34, cap));
  }
  const m = legMount(L);
  const cap0 = m === 'quad' ? 0.6 : m === 'deck' ? 0.6 : m === 'coiled' ? 0.5 : m === 'strider' ? 0.5 : m === 'ring' ? 0.48 : 0.46;
  const cap = Math.min(hCap, L.seatCap !== undefined ? Math.min(cap0, L.seatCap) : cap0);
  const floor = m === 'biped' ? 0.18 : m === 'strider' ? 0.14 : m === 'coiled' ? 0.1 : 0.06;
  return Math.max(0, Math.min(P.beltY - floor, cap));
}

const _lbox = new THREE.Box3();
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Hull-driven adaptive sizing for both walking legs and non-walker running gear (tanks, carts, skimmers, flyers, coils).
// Walkers widen their hip/foot track, gain modest height, and thicken limbs under heavy/wide bodies; vehicles scale so
// their deck or track spans beyond the seated body's belt while preserving circular wheels/rotors/spheres.
export function stance(P, L) {
  const depth = Math.max(0.35, (P.beltZ1 - P.beltZ0) / 2);
  if (L.walker) {
    const legs = L.walker.legs; let hx = 0, hz = 0;
    for (const d of legs) { hx = Math.max(hx, Math.abs(d.hip[0])); hz = Math.max(hz, Math.abs(d.hip[2])); }
    const sx = hx > 0.05 ? clamp((P.beltX * 0.78) / hx, 0.96, 1.36) : 1;
    const sz = hz > 0.05 ? clamp((depth * 0.82) / hz, 0.96, 1.3) : 1;
    const sy = clamp(1 + (Math.max(1, sx) - 1) * 0.28, 1, 1.12);
    const limb = clamp(Math.pow(Math.max(1, (P.beltX * 0.88) / Math.max(0.55, hx)), 0.52), 1, 1.24);
    return { sx, sy, sz, limb };
  }
  const src = L.kind === 'slither' && L.body ? L.body : L.group;
  src.updateMatrixWorld(true);
  _lbox.setFromObject(src);
  const cw = Math.max(0.9, _lbox.max.x - _lbox.min.x), cd = Math.max(0.9, _lbox.max.z - _lbox.min.z);
  if (L.kind === 'ring') {
    const u = clamp(Math.max(1, (depth * 1.05) / 1.0, (P.beltX * 0.96) / 1.0), 1, 1.16);
    return { sx: u, sy: u, sz: u, limb: 1 };
  }
  if ((L.wheel && L.wheel.nodes && L.wheel.nodes.length === 1) || L.kind === 'clockwork') {
    const u = clamp((P.beltX * 1.95) / cw, 1, 1.26);
    return { sx: u, sy: u, sz: u, limb: 1 };
  }
  if (L.kind === 'flyer') {
    const u = clamp((P.beltX * 2.15) / cw, 1, 1.26);
    return { sx: u, sy: clamp(1 + (u - 1) * 0.65, 1, 1.18), sz: u, limb: 1 };
  }
  if (L.kind === 'slither') {
    const u = clamp((P.beltX * 1.85) / cw, 1, 1.26);
    return { sx: u, sy: clamp(1 + (u - 1) * 0.6, 1, 1.16), sz: clamp(1 + (u - 1) * 0.5, 1, 1.14), limb: 1 };
  }
  if (L.kind === 'top' || L.kind === 'skillet' || L.kind === 'orbit' || L.kind === 'mortar') {
    const u = clamp(Math.max((P.beltX * 2.05) / cw, (depth * 2.05) / cd), 1, 1.24);
    return { sx: u, sy: clamp(1 + (u - 1) * 0.55, 1, 1.16), sz: u, limb: 1 };
  }
  if (L.kind === 'screw' || L.kind === 'tesla') {
    const u = clamp((P.beltX * 2.12) / cw, 1, 1.24);
    return { sx: u, sy: u, sz: clamp(Math.max(u, (depth * 2.06) / cd), 1, 1.22), limb: 1 };
  }
  const sx = clamp((P.beltX * 2.16) / cw, 1, 1.32);
  const yz = clamp(Math.max(1 + (sx - 1) * 0.55, (depth * 2.12) / cd), 1, 1.22);
  return { sx, sy: yz, sz: yz, limb: 1 };
}

// Hull-driven adaptive tail sizing: scales reach and cross-sectional girth from the body's real 3D bulk and stance
// (like stance() does for legs), while trimming vertical/axial droop on low-slung chassis so tails never drag on the floor.
/** @param {any} P @param {THREE.Box3} cb @param {any} L @param {any} stn @param {number} ty */
export function tailSize(P, cb, L, stn, ty) {
  const w = Math.max(0.6, cb.max.x - cb.min.x), h = Math.max(0.6, cb.max.y - cb.min.y), d = Math.max(0.6, cb.max.z - cb.min.z);
  const vol = Math.cbrt(w * h * d);
  const span = Math.max(w * 0.5, P.wide || 0.8, (P.beltZ1 - P.beltZ0) * 0.42);
  const sy = stn?.sy || 1, limb = stn?.limb || 1;
  const k = clamp((vol * 0.54 + span * 0.46) * (0.55 + sy * 0.45), 1.24, 2.58);
  const girth = clamp(0.93 + (limb - 1) * 0.65, 0.93, 1.1);
  const clearK = Math.max(1.18, ((L.hipY || 1.2) + ty - 0.12) / 0.37);
  const ky = Math.min(k, clearK);
  const kz = Math.min(k * clamp(0.95 + (vol - 2.0) * 0.05, 0.94, 1.06), clearK * 1.1);
  return { k, kx: k * girth, ky, kz };
}

// Hull-driven adaptive back-pack sizing: enlarges back attachments so they read with weapon-grade presence on compact
// frames and scale up proportionally with the hull's 3D bulk and shoulder span on medium, heavy, and mammoth bodies.
/** @param {any} P @param {THREE.Box3} cb @param {any} C @param {number} fk @param {boolean} pair @param {THREE.Box3 | null} ubox */
export function backSize(P, cb, C, fk, pair, ubox) {
  const w = Math.max(1.2, (cb.max.x - cb.min.x) * fk, (P.wide || 0.75) * 2);
  const h = Math.max(1.2, (cb.max.y - cb.min.y) * fk);
  const d = Math.max(0.95, (cb.max.z - cb.min.z) * fk, P.beltZ1 - P.beltZ0);
  const vol = Math.cbrt(w * h * d);
  const span = Math.max(w * 0.52, C.shoulderX * 0.95);
  const bulk = vol * 0.62 + span * 0.68;
  const uw = ubox ? ubox.max.x - ubox.min.x : 0.9;
  const unitK = clamp(1.13 - Math.max(0.65, uw) * 0.12, 0.96, 1.05);
  const single = clamp((0.68 + bulk * 0.38) * unitK, 1.28, 1.88);
  const sc = pair ? clamp(single * 0.76, 1.0, 1.42) : single;
  const off = pair ? clamp(Math.min(C.shoulderX * 0.62, w * 0.33), 0.44, 1.04) : 0;
  const dy = ubox ? -Math.max(0, ubox.min.y) * (sc - 1) : 0;
  return { sc, off, dy };
}

// Hull-driven adaptive head sizing: enlarges heads for mascot/casque readability and scales proportionally with the
// body's real 3D bulk and shoulder span while normalizing intrinsically tiny or giant skull boxes.
/** @param {any} P @param {THREE.Box3} cb @param {any} C @param {THREE.Box3 | null} sbox */
export function headSize(P, cb, C, sbox) {
  const w = Math.max(1.2, cb.max.x - cb.min.x, (P.wide || 0.75) * 2);
  const h = Math.max(1.0, cb.max.y - cb.min.y);
  const d = Math.max(0.95, cb.max.z - cb.min.z, P.beltZ1 - P.beltZ0);
  const vol = Math.cbrt(w * h * d);
  const span = Math.max(w * 0.46, C.shoulderX * 0.82);
  const bulk = vol * 0.62 + span * 0.38;
  const sw = sbox ? Math.max(0.54, sbox.max.x - sbox.min.x) : 0.86;
  const sh = sbox ? Math.max(0.44, sbox.max.y - sbox.min.y) : 0.76;
  const sd = sbox ? Math.max(0.58, sbox.max.z - sbox.min.z) : 0.88;
  const svol = Math.cbrt(sw * sh * sd);
  const unitK = clamp(0.92 / Math.max(0.66, svol), 0.9, 1.22);
  return clamp((0.76 + bulk * 0.32) * unitK, 1.24, 1.66);
}

// Sockets on the body surface, in the torso frame, after the body has been seated (C is the builder's result, already moved).
export function sockets(P, C, seat) {
  const ySh = C.shoulderY + seat, sh = at(P, ySh), bk = at(P, C.back[1] + seat);
  let rimHx = sh.hx, rimDy = 0, bandHx = sh.hx;
  for (let dy = -0.52; dy <= 0.32; dy += 0.06) {
    const hx = at(P, ySh + dy).hx;
    if (hx > bandHx) bandHx = hx;
    if (dy < 0 && dy >= -0.28 && hx > rimHx + 0.14) { rimHx = hx; rimDy = dy; }
  }
  const surf = Math.max(sh.hx, rimHx * 0.92);
  return {
    // the shoulder joint sits just inside the body's side at shoulder height (never further out than the surface)
    shoulderX: Math.max(0.5, Math.min(C.shoulderX, surf + 0.1)), shoulderSurf: surf,
    pinSurf: sh.hx, rimSurf: rimHx, rimDy, armBandHx: bandHx,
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
    const R = (d.r ?? d.L1 / (d.fk || 1) * 0.2 + 0.04) * (d.fkW || d.fk || 1) / ky; // leg radius, in the host's units
    const x = d.hip[0] / kx, y = d.hip[1] / ky, z = d.hip[2] / kz, s = Math.sign(x) || 1;
    if (war) {
      b.cyl('K', R * 1.06, R * 1.06, R * 1.22, 10, x, y, z, 0, 0, Math.PI / 2);         // housing round the hip pin
      b.cyl('L', R * 0.54, R * 0.54, R * 1.36, 8, x, y, z, 0, 0, Math.PI / 2);          // pin cap
      b.cbox('PD', Math.abs(x) + 0.06, R * 0.8, R * 1.18, x / 2, y + R * 0.06, z, 0.03);  // cross-beam to the pelvis
      b.cbox('P', R * 1.06, R * 0.38, R * 1.36, x, y + R * 0.2, z, 0.03, 0, 0, s * -0.34); // low-profile hip guard plate
    } else {
      b.ball('S', R * 1.18, 1, x, y + R * 0.04, z, 1.0, 0.96, 1.06);                    // haunch
      b.ball('S', R * 1.38, 1, x * 0.55, y + R * 0.26, z * 0.8, 1.16, 0.92, 1.12);      // muscle running into the body
      b.ball('SL', R * 0.46, 0, x + s * R * 0.88, y, z, 0.45, 0.95, 0.95);              // a pale patch on the outside of the haunch
    }
  }
  const m = b.build(mat); m.name = 'hipJoints'; host.add(m); return m;
}

// The skirt: the body carried down to the hips. A body on a thin stem reads as perched on its legs, and the legs as
// detached from it, so the gap between the hips and the body's belt is bridged cleanly:
// an armoured basket under a war hull, or a receptor-matched culinary/creature mount in the market.
export function seatCollar(P, L, seat, pal, mat) {
  const war = !!Theme.idx, b = new Builder(pal);
  let hx = 0.5, hz = 0.5; if (L.walker) { hx = 0; hz = 0; for (const d of L.walker.legs) { hx = Math.max(hx, Math.abs(d.hip[0])); hz = Math.max(hz, Math.abs(d.hip[2])); } }
  const R = Math.max(P.beltX * 0.84, P.wide * 0.8, (P.fullWide || P.wide) * 0.82), r0 = Math.max(P.stem * 0.9, Math.min(R, Math.max(P.beltX * 0.62, hx * 0.9)));
  const depth = Math.max(0.3, (P.beltZ1 - P.beltZ0) / 2), rz = Math.max(0.55, Math.min(1.5, Math.max(depth * 0.84, hz + r0 * 0.3) / R)), zc = (P.beltZ0 + P.beltZ1) / 2 * 0.6;
  const y0 = -seat - 0.12, y1 = Math.max(y0 + 0.3, P.beltY - seat + 0.06), hh = y1 - y0;
  if (war) {
    b.lathe('PD', [[r0 * 0.9, 0], [r0, 0.04], [R, Math.min(0.24, hh * 0.5)], [R, hh - 0.04], [R * 0.9, hh]], 16, 0, y0, zc, 0, 0, 0, 1, rz);
    b.torus('K', R * 1.01, 0.04, 0, y0 + Math.min(0.24, hh * 0.5), zc, Math.PI / 2, 0, 0, 18); b.torus('L', R * 1.01, 0.03, 0, y1 - 0.08, zc, Math.PI / 2, 0, 0, 18);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.box('L', 0.06, 0.06, 0.05, Math.cos(a) * R * 1.02, y0 + hh * 0.62, zc + Math.sin(a) * R * 1.02 * rz, 0, -a, 0); }
    for (const s of [-1, 1]) b.cbox('K', 0.06, Math.max(0.12, hh * 0.5), 0.3, s * R * 1.0, y0 + hh * 0.6, zc, 0.02);
  } else {
    const mnt = legMount(L), R2 = Math.max(R, (P.fullWide || P.wide) * 0.86, (P.outerWide || 0) * 0.82), dz = Math.max(0.58, Math.min(1.38, (depth * 0.92) / R2));
    /* Rim height in torso space stays <= 0.30 so top-heavy dishes still meet the waist silhouette rule without a bloated barrel. */
    const yRim = Math.min(0.28, Math.max(0.14, P.beltY - seat)), yb = Math.max(-0.22, -Math.min(seat, 0.22));
    if (mnt === 'biped') {
      const rb = Math.min(R2 * 0.76, Math.max(0.32, hx * 0.92));
      b.lathe('S', [[rb * 0.72, 0], [rb, 0.07], [R2 * 0.92, Math.max(0.14, (yRim - yb) * 0.62)], [R2 * 0.88, yRim - yb]], 16, 0, yb, zc, 0, 0, 0, 1, dz);
      b.lathe('SL', [[0, 0], [rb * 0.58, 0.02], [R2 * 0.6, (yRim - yb) * 0.5], [0, yRim - yb - 0.02]], 12, 0, yb + 0.02, zc + R2 * dz * 0.34, 0, 0, 0, 1, 0.62);
      b.lathe('wood', [[R2 * 0.82, 0], [R2 * 1.02, 0.04], [R2 * 1.01, 0.09], [0, 0.09]], 16, 0, yRim - 0.04, zc, 0, 0, 0, 1, dz);
      b.torus('cream', R2 * 0.98, 0.026, 0, yRim + 0.04, zc, Math.PI / 2, 0, 0, 18);
    } else if (mnt === 'strider') {
      const rb = Math.min(0.42, Math.max(0.26, hx * 0.82)), ym = Math.max(yb + 0.1, yRim - 0.12);
      b.lathe('S', [[rb * 0.75, 0], [rb, 0.06], [rb * 1.08, ym - yb]], 14, 0, yb, zc, 0, 0, 0, 1, Math.min(1.1, dz));
      b.lathe('woodD', [[rb * 1.02, 0], [R2 * 0.74, 0.05], [R2 * 1.02, 0.11], [R2 * 0.99, 0.15], [0, 0.15]], 16, 0, ym - 0.02, zc, 0, 0, 0, 1, dz);
      b.lathe('cream', [[R2 * 0.86, 0], [R2 * 1.02, 0.03], [0, 0.04]], 16, 0, ym + 0.11, zc, 0, 0, 0, 1, dz);
    } else if (mnt === 'quad') {
      const yq = Math.max(-0.16, yb * 0.75), hq = Math.max(0.18, yRim - yq), rb = Math.min(R2 * 0.8, Math.max(0.42, hx * 0.88));
      b.lathe('S', [[rb * 0.88, 0], [rb, hq * 0.36], [R2 * 1.0, hq * 0.72], [R2 * 0.96, hq], [0, hq]], 16, 0, yq, zc, 0, 0, 0, 1, Math.max(dz, 0.86));
      b.lathe('woodD', [[R2 * 0.84, 0], [R2 * 1.01, 0.04], [R2 * 0.97, 0.08], [0, 0.08]], 16, 0, yq + hq - 0.05, zc, 0, 0, 0, 1, dz);
    } else if (mnt === 'coiled') {
      const rc = Math.min(0.44, R2 * 0.62), yc0 = Math.max(-0.14, yb * 0.65), hc = Math.max(0.18, yRim - yc0);
      b.lathe('S', [[rc * 0.88, 0], [rc, hc * 0.45], [R2 * 0.76, hc * 0.8], [R2 * 1.01, hc]], 16, 0, yc0, zc, 0, 0, 0, 1, dz);
      b.torus('cream', rc * 1.06, 0.036, 0, yc0 + hc * 0.35, zc, Math.PI / 2, 0, 0, 14);
      b.lathe('wood', [[R2 * 0.78, 0], [R2 * 1.02, 0.05], [0, 0.07]], 16, 0, yc0 + hc - 0.03, zc, 0, 0, 0, 1, dz);
    } else {
      /* 'deck' and 'ring': warm wooden serving cradle & cream porcelain rim, no green creature belly on vehicles/flyers. */
      const yd = Math.max(-0.14, yb * 0.6), hd = Math.max(0.18, yRim - yd), rc = Math.min(0.46, R2 * 0.66);
      b.lathe('woodD', [[rc * 0.85, 0], [rc, hd * 0.3], [R2 * 0.94, hd * 0.66], [R2 * 1.03, hd - 0.05], [R2 * 1.03, hd], [0, hd]], 16, 0, yd, zc, 0, 0, 0, 1, dz);
      b.lathe('cream', [[R2 * 0.86, 0], [R2 * 1.04, 0.02], [R2 * 1.04, 0.05], [0, 0.05]], 16, 0, yd + hd - 0.02, zc, 0, 0, 0, 1, dz);
    }
  }
  const m = b.build(mat); m.name = 'seatCollar'; return m;
}

// A fixed neck joint bridging the hull's upper-front surface to the head's neck stem, so no head ever floats over an
// open bowl, ring, pan, or wrapper in either layer. Symmetric twin struts bridge center-slotted or ring hulls.
/** @param {THREE.Vector3} hp @param {number[] | null} q @param {number[] | null} q2 @param {any} nk @param {number} hs @param {any} pal @param {any} mat */
export function neckCollar(hp, q, q2, nk, hs, pal, mat) {
  const war = !!Theme.idx, b = new Builder(pal);
  const R = clamp((nk ? nk.nr : 0.28) * hs * 0.96, 0.22, 0.48);
  const nx = hp.x, ny = hp.y + 0.04 * hs, nz = hp.z + 0.06 * hs;
  const anchors = q && q2 ? [q, q2] : [q || [nx, ny - 0.16 * hs, nz - 0.16 * hs]];
  const split = anchors.length > 1;
  for (const a of anchors) {
    const bx = a[0], qy = a[1], qz = a[2], dx = nx - bx, dy = ny - qy, dz = nz - qz;
    const len = Math.max(0.08, Math.hypot(dx, dy, dz));
    const ux = dx / len, uy = dy / len, uz = dz / len;
    const cx = bx + dx * 0.48 - ux * 0.02, cy = qy + dy * 0.48 - uy * 0.02, cz = qz + dz * 0.48 - uz * 0.02;
    const rx = Math.atan2(dz, dy), rz = -Math.atan2(dx, Math.hypot(dy, dz));
    const rArm = split ? R * 0.64 : R;
    if (war) {
      b.cyl('PD', rArm * 0.94, rArm * 1.18, len + 0.1, 10, cx, cy, cz, rx, 0, rz);
      b.cyl('K', rArm * 1.24, rArm * 1.32, 0.08, 10, bx - ux * 0.02, qy - uy * 0.02, qz - uz * 0.02, rx, 0, rz);
      const nB = Math.max(1, Math.min(4, Math.round(len / 0.09)));
      for (let i = 0; i < nB; i++) {
        const t = (i + 0.5) / nB;
        b.cyl(i % 2 ? 'K' : 'L', rArm * 1.05, rArm * 1.05, 0.04, 8, bx + dx * t, qy + dy * t, qz + dz * t, rx, 0, rz);
      }
    } else {
      b.cyl('wood', rArm * 1.12, rArm * 1.24, 0.07, 12, bx - ux * 0.02, qy - uy * 0.02, qz - uz * 0.02, rx, 0, rz);
      b.cyl('S', rArm * 0.92, rArm * 1.08, len + 0.1, 12, cx, cy, cz, rx, 0, rz);
    }
  }
  if (war) {
    b.cyl('PD', R * 1.12, R * 1.04, 0.09, 10, nx, ny, nz, 1.0, 0, 0);
    for (const sd of [-1, 1]) b.cbox('L', 0.06, 0.12, R * 1.2, nx + sd * R * 1.06, ny + 0.02, nz - 0.02, 0.015, 0.4, 0, sd * -0.2);
  } else {
    b.torus('cream', R * 0.96, 0.038 * Math.min(1.3, hs * 0.8), nx, ny, nz, Math.PI / 2 + 1.0, 0, 0, 14);
    b.ball('SL', R * 0.56, 0, nx, ny - R * 0.28, nz + R * 0.52, 1.1, 0.72, 0.85);
  }
  const m = b.build(mat); m.name = 'neckCollar'; return m;
}

// A fixed joint on the body at each shoulder, reaching from the body's side out to the arm's pivot, so the arm
// is plugged into something at every pose (the arm's own shoulder ball turns inside it).
export function shoulderJoint(side, C, SK, pal, mat, armX = C.shoulderX) {
  const war = !!Theme.idx, b = new Builder(pal), x1 = armX, y = C.shoulderY;
  if (war) {
    const x0 = Math.min(x1 - 0.12, Math.max(0.22, (SK.pinSurf || SK.shoulderSurf) * 0.8)), len = x1 - x0;
    b.cyl('K', 0.19, 0.22, len + 0.05, 10, side * (x0 + (len + 0.05) / 2), y, 0, 0, 0, Math.PI / 2);
    b.torus('L', 0.23, 0.035, side * (x0 + 0.05), y, 0, 0, Math.PI / 2, 0, 12);
    b.cyl('PD', 0.26, 0.26, 0.11, 10, side * (x1 - 0.01), y, 0, 0, 0, Math.PI / 2);
    if (len > 0.34) b.cbox('PD', len * 0.68, 0.08, 0.16, side * (x0 + len * 0.46), y - 0.1, 0, 0.02, 0, 0, side * 0.2);
  } else if ((SK.pinSurf ?? SK.shoulderSurf) < 0.32 && (SK.rimSurf || 0) > 0.45) {
    const x0 = Math.min(x1 - 0.12, SK.rimSurf * 0.92), y0 = y + (SK.rimDy || -0.14) * 0.92;
    const dx = x1 - x0, dy = y - y0, span = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    b.rbox('wood', 0.18, 0.15, 0.26, side * x0, y0 + 0.01, 0, 0.05);
    b.cyl('S', 0.19, 0.22, span + 0.08, 10, side * (x0 + dx * 0.52), (y0 + y) * 0.5, 0, 0, 0, Math.PI / 2 - side * ang);
    b.cyl('cream', 0.23, 0.21, 0.09, 10, side * (x1 - 0.01), y, 0, 0, 0, Math.PI / 2);
  } else {
    const x0 = Math.min(x1 - 0.14, Math.max(0.2, (SK.pinSurf || SK.shoulderSurf) * 0.66)), len = x1 - x0;
    b.ball('S', 0.24, 1, side * (x0 + len * 0.48), y - 0.02, 0, Math.max(0.95, (len + 0.08) / 0.44), 0.92, 0.98);
    b.cyl('cream', 0.23, 0.21, 0.09, 10, side * (x1 - 0.01), y, 0, 0, 0, Math.PI / 2);
    b.ball('SL', 0.11, 0, side * (x1 - 0.05), y + 0.14, 0.07, 1, 0.5, 1);
  }
  const m = b.build(mat); m.name = 'shoulderJoint'; return m;
}

// Where something can stand on top of a part: the middle of its upper mass, and the real surface height there
// (a bounding box will not do: wings, claws and bowls have their box top far from any surface).
export function mountPoint(obj, maxY = 1.1, hullOnly = false) {
  obj.updateMatrixWorld(true);
  const inv = obj.parent ? new THREE.Matrix4().copy(obj.parent.matrixWorld).invert() : null, m = new THREE.Matrix4(), P = [];
  obj.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; m.copy(o.matrixWorld); if (inv) m.premultiply(inv); const a = o.geometry.attributes.position, cnt = hullOnly && o.userData.hullVerts !== undefined ? Math.min(a.count, o.userData.hullVerts) : a.count; for (let i = 0; i < cnt; i++) { _v.fromBufferAttribute(a, i).applyMatrix4(m); P.push(_v.x, _v.y, _v.z); } });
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
const _ti = new THREE.Matrix4(), _tm = new THREE.Matrix4();
// The highest surface of a part near a point (in the part's own frame), for standing crests and trim on real geometry.
export function topAt(obj, x, z, r = 0.22, fallback = 0.8, hullOnly = false) {
  obj.updateMatrixWorld(true);
  _ti.copy(obj.matrixWorld).invert(); let y = -Infinity;
  obj.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; _tm.multiplyMatrices(_ti, o.matrixWorld); const a = o.geometry.attributes.position, n = hullOnly && o.userData.hullVerts !== undefined ? Math.min(a.count, o.userData.hullVerts) : a.count; for (let i = 0; i < n; i++) { _v.fromBufferAttribute(a, i).applyMatrix4(_tm); if (Math.hypot(_v.x - x, _v.z - z) < r && _v.y > y) y = _v.y; } });
  return y > -Infinity ? y : fallback;
}

// The rear-most point of the body inside a footprint (torso frame), sampled across whole triangles so flat faces count.
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3(), _rc = new THREE.Vector3(), _rm = new THREE.Matrix4(), _ri = new THREE.Matrix4();
export function rearOf(torso, objs, x0, x1, y0, y1, hullOnly = false) {
  torso.updateMatrixWorld(true); _ri.copy(torso.matrixWorld).invert(); let z = Infinity;
  for (const obj of objs) if (obj) obj.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? (hullOnly && o.userData.hullIndices !== undefined ? Math.min(I.count, o.userData.hullIndices) : I.count) : (hullOnly && o.userData.hullVerts !== undefined ? Math.min(P.count, o.userData.hullVerts) : P.count); _rm.multiplyMatrices(_ri, o.matrixWorld);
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
    const P = o.geometry.attributes.position, F = o.geometry.attributes.aFx, I = o.geometry.index, n = I ? (o.userData.hullIndices !== undefined ? Math.min(I.count, o.userData.hullIndices) : I.count) : (o.userData.hullVerts !== undefined ? Math.min(P.count, o.userData.hullVerts) : P.count); _rm.multiplyMatrices(_ri, o.matrixWorld);
    for (let i = 0; i < n; i += 3) {
      const ia = I ? I.getX(i) : i, ib = I ? I.getX(i + 1) : i + 1, ic = I ? I.getX(i + 2) : i + 2;
      if (!war && F) { const cls = Math.floor(F.getZ(ia) / 32); if (cls === 1 || cls === 2 || cls === 3 || cls === 8 || cls === 9) continue; }
      const a = new THREE.Vector3().fromBufferAttribute(P, ia).applyMatrix4(_rm), b = new THREE.Vector3().fromBufferAttribute(P, ib).applyMatrix4(_rm), c = new THREE.Vector3().fromBufferAttribute(P, ic).applyMatrix4(_rm);
      if (!war && Math.min(a.y, b.y, c.y) < 0.22) continue;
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
