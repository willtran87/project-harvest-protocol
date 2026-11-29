// @ts-check
// War-layer surface polish for frames: the darker service palette, the seed for the painted plating
// (see WAR SURFACE in src/gfx/build.js), segmented skirt armour, exposed internals and the tracking sensor eye.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';

const _a = new THREE.Color(), _b = new THREE.Color();
const mix = (a, b, t) => _a.set(a).lerp(_b.set(b), t).getHex();
const mul = (a, k) => { _a.set(a); return _a.setRGB(Math.min(1, _a.r * k), Math.min(1, _a.g * k), Math.min(1, _a.b * k)).getHex(); };

// The player's own frame in the war layer: the paint is knocked back to an olive-gunmetal service coat and the accent
// colour is kept, so the frame reads as worn armour with one species colour rather than as a bright toy.
export function warPaint(paint, hostile) {
  if (!Theme.idx || hostile) return paint;
  const A = paint.A ?? 0x8fb86a, B = paint.B ?? 0xd8553a;
  return { ...paint, A: mul(mix(A, 0x464a3c, 0.7), 0.8), B: mix(B, 0x8a2c1c, 0.25) };
}

// Stable seed per build, so a frame keeps its markings between rebuilds; hostiles add their own random offset.
export function warSeed(lo, extra = 0) {
  let h = 7; const s = (lo.core || '') + (lo.head || '') + (lo.arms || '') + (lo.legs || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return (h % 97) + 1 + extra;
}

// Switch the painted plating on or off for a frame's material.
export function warSurface(mat, on, seed, hostile) {
  const u = mat && mat.userData && mat.userData.war; if (!u) return;
  u.value.set(on ? (hostile ? 2 : 1) : 0, seed || 1, 0, 0);
}

// Segmented side skirt for siege hulls: three overlapping bolted plates on a dark hanger rail, with frame struts and a
// ribbed bellows showing in the gaps, in place of one flat slab. b is the war kit's builder; s the side (+1 / -1).
export function skirtPlates(b, s, sx, sy, fz, bz) {
  const len = Math.abs(fz - bz), z0 = (fz + bz) / 2 - 0.1, n = 3, seg = (len * 0.8) / n, x = s * (sx + 0.0);
  b.box('K', 0.05, 0.07, len * 0.82, s * (sx - 0.04), sy - 0.14, z0);                       // hanger rail
  for (let i = 0; i < n; i++) {
    const z = z0 + (i - (n - 1) / 2) * seg, drop = i === 1 ? 0.05 : 0, h = 0.34 - (i === 2 ? 0.06 : 0);
    b.cbox(i === 1 ? 'P' : 'PD', 0.07, h, seg * 0.86, x + s * (i === 1 ? 0.035 : 0), sy - 0.31 - drop, z, 0.025, 0, 0, s * -0.07); // plate, the middle one overlapping its neighbours
    b.box('L', 0.03, 0.05, 0.05, x + s * 0.06, sy - 0.2 - drop, z - seg * 0.28); b.box('L', 0.03, 0.05, 0.05, x + s * 0.06, sy - 0.2 - drop, z + seg * 0.28); // hanger bolts
    b.cyl('K', 0.022, 0.022, 0.16, 5, s * (sx - 0.04), sy - 0.2, z);                         // hanger link
  }
  b.box('W', 0.02, 0.05, seg * 0.7, x + s * 0.075, sy - 0.42, z0 - seg);                      // hazard strip on the rear plate
  for (let i = 0; i < 2; i++) { const z = z0 + (i - 0.5) * seg; b.cyl('M', 0.03, 0.03, 0.44, 5, s * (sx - 0.1), sy - 0.4, z, 0.5); b.cyl('L', 0.018, 0.018, 0.3, 5, s * (sx - 0.1), sy - 0.48, z + 0.1, 0.5); } // piston in each gap
  for (let i = 0; i < 4; i++) b.torus('K', 0.07, 0.022, s * (sx - 0.12), sy - 0.6 + i * 0.045, z0 + seg * 0.5, Math.PI / 2); // ribbed bellows behind the plates
}

// A cable laid through points: short ribbed lengths with a clamp at each bend. Merged into whatever b builds.
export function cableRun(b, pts, r = 0.03, c = 'K', clamp = 'L') {
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz) || 1e-4;
    const rx = Math.atan2(dz, dy), rz = -Math.asin(Math.max(-1, Math.min(1, dx / L)));
    b.cyl(c, r, r, L + r, 5, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, rx, 0, rz);
    b.cyl(c, r * 1.3, r * 1.3, L * 0.22, 5, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, rx, 0, rz); // rib
    if (i) b.box(clamp, r * 2.8, r * 1.4, r * 2.8, p[0], p[1], p[2]);
  }
}

// The three small hostile machines in the war layer: the painted plating is switched on for their material and a little
// cabling, a junction box and a warning lamp are merged into the body mesh.
export function smallWar(b, mat, kind) {
  if (!Theme.idx) return;
  const u = mat && mat.userData && mat.userData.war; if (u) u.value.set(2, 3 + Math.floor(Math.random() * 80), 0, -0.6);
  if (kind === 'roller') {
    for (const s of [1, -1]) { const pts = []; for (let i = 0; i < 6; i++) { const a = 0.35 + i * 0.3; pts.push([s * 0.3, Math.cos(a) * 0.63, Math.sin(a) * 0.63 * s]); } cableRun(b, pts, 0.028); }
    b.box('M', 0.16, 0.1, 0.12, 0, 0.6, 0.12); b.gbox('R', 2, 0.05, 0.05, 0.03, 0, 0.67, 0.12);
  } else if (kind === 'turret') {
    cableRun(b, [[0.86, 0.5, 0.3], [0.8, 0.78, 0.34], [0.56, 1.04, 0.3], [0.34, 1.12, 0.1]], 0.035);
    cableRun(b, [[-0.9, 0.5, -0.2], [-0.82, 0.74, -0.26], [-0.56, 0.98, -0.3]], 0.03);
    b.cbox('M', 0.22, 0.2, 0.16, 0.92, 0.42, 0.3, 0.03); b.gbox('W', 1.6, 0.06, 0.04, 0.02, 0.92, 0.46, 0.39);
  } else {
    for (const s of [1, -1]) cableRun(b, [[s * 0.14, -0.06, -0.3], [s * 0.3, 0.06, -0.22], [s * 0.42, 0.1, -0.06]], 0.02);
    b.box('M', 0.12, 0.06, 0.1, 0, -0.2, -0.12); b.gbox('R', 2, 0.04, 0.03, 0.03, 0, -0.2, -0.06);
  }
}

// Sensor eye: a hooded lens on the brow with a small bright glint. The lens housing is merged into one mesh; the glint is a
// separate tiny mesh the rig slides across the lens toward whatever the frame is looking at.
export function sensorEye(pal, mat, r = 0.11, lite = false) {
  const g = new THREE.Group(), b = new Builder(pal);
  b.cyl('K', r * 1.25, r * 1.35, 0.12, 8, 0, 0, -0.03, Math.PI / 2);            // housing
  b.torus('L', r * 1.12, r * 0.2, 0, 0, 0.035);                                  // bezel
  b.box('PD', r * 2.9, 0.04, 0.16, 0, r * 1.3, 0.0);                             // hood
  b.gcyl('R', 1.5, r, r, 0.03, 8, 0, 0, 0.04, Math.PI / 2);                      // lens
  b.gcyl('R', 0.5, r * 0.55, r * 0.55, 0.035, 8, 0, 0, 0.042, Math.PI / 2);      // dark iris
  b.cyl('K', r * 0.4, r * 0.5, 0.3, 5, 0, -0.16, -0.04);                          // stalk down into the skull
  if (lite) { b.gbox('A', 2.2, r * 0.4, r * 0.4, 0.02, r * 0.3, r * 0.3, 0.07); g.add(b.build(mat)); return g; } // hostiles: the glint is painted on, no extra draw
  g.add(b.build(mat));
  const gl =new THREE.Mesh(new THREE.BoxGeometry(r * 0.42, r * 0.42, 0.02), new THREE.MeshBasicMaterial({ color: 0xfff2e0, toneMapped: false }));
  gl.position.set(r * 0.3, r * 0.3, 0.07); gl.castShadow = false; g.add(gl);
  g.userData.glint = gl; g.userData.r = r;
  return g;
}
export function aimGlint(eye, yawErr, pitch) {
  const gl = eye && eye.userData.glint; if (!gl) return; const r = eye.userData.r;
  gl.position.x = THREE.MathUtils.clamp(-yawErr * 3, -1, 1) * r * 0.55; gl.position.y = r * 0.25 + THREE.MathUtils.clamp(pitch, -1, 1) * r * 0.3;
}
