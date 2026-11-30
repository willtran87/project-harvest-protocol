// @ts-check
// Models for the hostile vehicles (hvehicles.js): the second and third reads laid over the kit's chassis, and the gunship,
// which the ground-vehicle kit has no form for.
// The rule is the frames' rule: big clear shapes first, then a few bold pieces per vehicle, never small scatter. In the war
// layer the Chorus's pink is the one glowing accent (control conduit, aerial bead), plate breaks make the large planes read as
// armour from the camera's height, and hazard yellow marks the end that hurts. In the market each one is a shop on wheels.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { clamp } from '../core/util.js';

const H2 = Math.PI / 2;
const SEAM = 0x16181c;
export const lift = (c, k) => { const r = Math.min(255, ((c >> 16) & 255) * k) | 0, g = Math.min(255, ((c >> 8) & 255) * k) | 0, b = Math.min(255, (c & 255) * k) | 0; return (r << 16) | (g << 8) | b; };

// b: the kit's builder, mid-build. W: war layer. d: the kit's dims { L, W, H, floor }. S: the kit spec. C: this vehicle's colours.
export function detail(kind, b, W, d, S, C) {
  const { A, B, M, D, L, G } = C, f = d.floor, Hh = d.H, Ln = d.L, Wd = d.W, top = f + Hh;
  const cabL = S.cab ? clamp(Ln * 0.28, 0.9, 1.7) : 0, boxL = Ln - cabL, bz = -cabL / 2, z0 = bz - boxL / 2, z1 = bz + boxL / 2;
  const hi = lift(A, 1.2), lo = lift(A, 0.7), hx = Wd / 2;
  const seams = (n, y = top, w = Wd) => { for (let i = 1; i < n; i++) b.box(W ? SEAM : lo, w * 1.012, 0.05, 0.09, 0, y + 0.012, z0 + (boxL * i) / n); };
  const skirts = (n, h = Hh * 0.42, out = 0.07, y = f) => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) b.cbox(i % 2 ? hi : M, 0.1, h, (boxL / n) * 0.86, s * (hx + out), y + h * 0.55, z0 + (boxL * (i + 0.5)) / n, 0.03); };
  const aerial = (x, z, h, y = top) => { b.cyl(D, 0.03, 0.045, h, 5, x, y + h / 2, z); if (W) b.gball(G, 2.4, 0.1, 1, x, y + h, z); else b.ball(B, 0.11, 1, x, y + h, z); };
  const conduit = (s, y, za, zb) => { b.gbox(G, 1.5, 0.09, 0.09, zb - za, s * (hx + 0.06), y, (za + zb) / 2); for (let i = 0; i < 3; i++) b.box(SEAM, 0.14, 0.18, 0.14, s * (hx + 0.06), y, za + ((zb - za) * (i + 0.5)) / 3); };
  const chevrons = (y, z, w, n, h = 0.22) => { for (let i = 0; i < n; i++) b.box(i % 2 ? SEAM : 0xffd020, w / n, h, 0.07, -w / 2 + (w * (i + 0.5)) / n, y, z); };

  if (kind === 'carrier') {
    if (W) {
      seams(4); skirts(3); conduit(1, f + Hh * 0.84, z0 + 0.3, z1 - 0.2); aerial(-hx * 0.76, z0 + 0.5, 1.7);
      for (const s of [-1, 1]) for (const k of [-1, 1]) { b.cyl(M, 0.36, 0.4, 0.1, 10, s * hx * 0.44, top + 0.05, bz + k * boxL * 0.2); b.cyl(SEAM, 0.12, 0.12, 0.06, 6, s * hx * 0.44, top + 0.12, bz + k * boxL * 0.2); } // troop hatches
      b.cyl(M, 0.5, 0.56, 0.34, 10, 0, top + 0.17, z1 - 0.55); b.cyl(D, 0.09, 0.11, 1.3, 6, 0, top + 0.3, z1 + 0.15, H2); // cupola and its gun
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(SEAM, 0.06, 0.16, 0.5, s * (hx + 0.02), f + Hh * 0.62, z0 + boxL * (0.22 + i * 0.28)); // firing ports
      chevrons(f + 0.3, Ln / 2 + 0.24, Wd, 6);
      for (const k of [0, 1]) b.cbox(0x5a6a3a, 0.26, 0.5, 0.36, -(hx + 0.2), f + Hh * 0.35, z0 + 0.5 + k * 0.46, 0.04); // jerry cans
    } else {
      b.box(0x9ad8ff, 0.06, Hh * 0.34, boxL * 0.42, hx + 0.02, f + Hh * 0.62, bz); b.cbox(0xfff6dc, 0.4, 0.07, boxL * 0.48, hx + 0.2, f + Hh * 0.42, bz, 0.02); // serving window and counter
      b.box(B, 0.62, 0.07, boxL * 0.5, hx + 0.26, f + Hh * 0.92, bz, 0, 0, -0.4); // awning
      b.cyl(0xfff6dc, 0.8, 0.8, 0.1, 14, 0, top + 1.05, bz - boxL * 0.12, 0, 0, H2); b.torus(B, 0.8, 0.07, 0, top + 1.05, bz - boxL * 0.12, 0, H2, 0); b.cyl(D, 0.06, 0.06, 0.5, 5, 0, top + 0.42, bz - boxL * 0.12); // the plate sign
      const cols = [0xff8ab0, 0x9ad8ff, 0xffd84a]; for (let i = 0; i < 3; i++) b.cbox(cols[i], 0.6, 0.34, 0.5, -hx * 0.4, top + 0.34 + i * 0.36, z0 + 0.6, 0.06); // stacked lunch boxes
    }
  } else if (kind === 'crawler') {
    const y = f;
    if (W) {
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.cbox(i % 2 ? hi : M, 0.14, 0.82, (Ln / 4) * 0.88, s * (hx + 0.1), y + 0.36, -Ln / 2 + (Ln * (i + 0.5)) / 4, 0.04); // track skirts
      for (let i = 0; i < 4; i++) b.box(SEAM, Wd * 0.5, 0.06, 0.16, 0, top + 0.93, -Ln * 0.3 - 0.4 + i * 0.3); // engine louvres on the upper deck's rear
      for (const s of [-1, 1]) { b.cbox(M, 0.6, 0.5, 1.6, s * (hx - 0.36), top + 0.25, Ln * 0.22, 0.06); b.cyl(D, 0.17, 0.2, 1.2, 8, s * hx * 0.62, top + 1.3, -Ln * 0.44); b.gcyl(0xff6a20, 1.8, 0.14, 0.14, 0.1, 8, s * hx * 0.62, top + 1.92, -Ln * 0.44); }
      b.gbox(G, 1.5, 0.1, 0.1, Ln * 0.5, -(hx * 0.76 + 0.06), top + 0.5, -0.4); aerial(hx * 0.6, -Ln * 0.2, 2.0, top + 0.9);
      for (let i = 1; i < 4; i++) b.box(SEAM, Wd * 1.01, 0.05, 0.09, 0, top + 0.012, -Ln / 2 + (Ln * i) / 4);
      chevrons(f + 0.2, Ln / 2 + 0.47, Wd, 8, 0.2);
    } else {
      b.cyl(0xd9a066, 0.5, 0.5, Wd * 1.06, 14, 0, f + 0.3, Ln / 2 + 1.3, 0, 0, H2); for (const s of [-1, 1]) b.cyl(B, 0.16, 0.16, 0.6, 8, s * (hx + 0.8), f + 0.3, Ln / 2 + 1.3, 0, 0, H2); // the rolling pin
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; b.cyl(0xfff6dc, 0.07, 0.07, 0.5, 6, Math.cos(a) * 0.8, top + 1.75, -0.4 + Math.sin(a) * 0.8); b.gball(0xffd84a, 2, 0.11, 1, Math.cos(a) * 0.8, top + 2.06, -0.4 + Math.sin(a) * 0.8); } // candles
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { b.cyl(0xfff6dc, 0.5, 0.5, 0.07, 12, s * (hx - 0.55), top + 0.05, Ln * 0.34 - i * 1.15 + 0.6); b.cyl(B, 0.3, 0.3, 0.05, 10, s * (hx - 0.55), top + 0.1, Ln * 0.34 - i * 1.15 + 0.6); } // laid places
    }
  } else if (kind === 'relay') {
    const bed = f + Hh * 0.3;
    if (W) {
      for (const k of [0, 1]) { const z = z0 + 0.55 + k * 0.02, x = (k ? 1 : -1) * 0.56; b.cyl(M, 0.46, 0.46, 0.5, 10, x, bed + 0.5, z, 0, 0, H2); b.gcyl(G, 1.4, 0.4, 0.4, 0.3, 10, x, bed + 0.5, z, 0, 0, H2); } // cable drums
      for (const s of [-1, 1]) for (const k of [-1, 1]) { b.box(D, 0.5, 0.12, 0.16, s * (hx + 0.2), bed - 0.1, bz + k * boxL * 0.36); b.cyl(D, 0.2, 0.26, 0.5, 6, s * (hx + 0.42), bed - 0.36, bz + k * boxL * 0.36); } // outriggers
      conduit(1, bed + 0.08, z0 + 0.2, z1 - 0.2); aerial(-hx * 0.7, z1 - 0.3, 1.5, bed); aerial(hx * 0.7, z1 - 0.3, 1.1, bed);
      chevrons(bed - 0.05, z0 - 0.04, Wd, 6, 0.16);
    } else {
      b.cbox(0xb8834a, 1.04, 0.44, 1.12, 0, bed + 0.24, z0 + 0.88, 0.05);
      b.cyl(0x232024, 0.42, 0.42, 0.06, 12, 0, bed + 0.49, z0 + 0.88);
      b.cyl(0xffd84a, 0.12, 0.12, 0.08, 8, 0, bed + 0.51, z0 + 0.88);
      b.cone(0xffd84a, 0.95, 1.5, 12, 0, bed + 1.32, z0 + 0.46, -2.1);
      b.torus(0xfff6dc, 0.92, 0.045, 0, bed + 1.96, z0 - 0.18, 0.52, 0, 0, 12);
      b.cyl(0xb8834a, 0.1, 0.14, 0.82, 6, 0, bed + 0.58, z0 + 0.92);
      for (const s of [-1, 1]) {
        b.cbox(0x8a5a36, 0.36, 0.72, 0.62, s * (hx - 0.16), bed + 0.42, bz + 0.5, 0.04);
        b.cyl(0x3a2e2a, 0.26, 0.26, 0.1, 10, s * (hx + 0.04), bed + 0.52, bz + 0.5, 0, 0, H2);
        b.cyl(0xfff6dc, 0.12, 0.12, 0.12, 8, s * (hx + 0.05), bed + 0.52, bz + 0.5, 0, 0, H2);
        for (let i = 0; i < 3; i++) b.cone(i % 2 ? 0xfff6dc : B, 0.12, 0.24, 4, s * (hx + 0.02), bed + 0.18, z0 + 0.4 + i * 0.52, Math.PI);
      }
    }
  } else if (kind === 'harvest') {
    if (W) {
      seams(3); skirts(3, Hh * 0.36);
      b.cyl(M, 0.9, 0.9, Wd * 0.84, 12, 0, top + 0.5, z0 + 1.0, 0, 0, H2); for (const s of [-1, 1]) b.gcyl(0xd0f040, 1.4, 0.93, 0.93, 0.14, 12, s * Wd * 0.26, top + 0.5, z0 + 1.0, 0, 0, H2); // the collection tank
      b.box(D, 0.24, 0.24, 2.6, 0, top + 1.25, bz + 0.9, -0.5); b.cbox(M, 0.5, 0.5, 0.5, 0, top + 0.5, bz - 0.1, 0.06); for (const s of [-1, 1]) b.cone(L, 0.12, 0.7, 5, s * 0.22, top + 1.55, bz + 2.2, Math.PI + 0.3 * s, 0, s * 0.3); // crane boom and claw
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(D, 0.07, Hh * 0.5, 0.07, s * (hx + 0.04), f + Hh * 0.72, z0 + boxL * (0.16 + i * 0.22)); // cage bars
      conduit(-1, f + Hh * 0.9, z0 + 0.3, z1 - 0.2); aerial(hx * 0.74, z1 - 0.3, 1.6);
      chevrons(f + 0.25, Ln / 2 + 0.05, Wd, 6);
    } else {
      b.cyl(0xfff6dc, 0.62, 0.62, Wd * 0.78, 12, 0, top + 0.44, z0 + 1.25, 0, 0, H2);
      for (const s of [-1, 1]) {
        b.torus(B, 0.63, 0.045, s * Wd * 0.24, top + 0.44, z0 + 1.25, 0, H2, 0, 12);
        b.cyl(0x9ad8ff, 0.42, 0.42, 0.32, 10, s * (hx - 0.28), f + 0.22, Ln / 2 + 0.18);
        b.cyl(0xffd84a, 0.46, 0.46, 0.1, 10, s * (hx - 0.28), f + 0.1, Ln / 2 + 0.18);
      }
      b.cyl(0xb8834a, 0.045, 0.045, 2.3, 5, hx * 0.7, top + 0.98, z0 + 0.46, 0.25);
      b.cbox(0xffd84a, 0.52, 0.34, 0.18, hx * 0.7, top + 2.1, z0 + 0.78, 0.03);
      b.cyl(0x9ad8ff, 0.44, 0.34, 0.56, 10, -hx * 0.5, top + 0.3, z0 + 0.52);
      for (const [x, y, z, r] of [[0, 0.68, 0, 0.22], [0.2, 0.86, 0.1, 0.16], [-0.16, 0.92, -0.1, 0.13], [0.06, 1.08, -0.04, 0.1]]) b.ball(0xffffff, r, 1, -hx * 0.5 + x, top + y, z0 + 0.52 + z);
    }
  } else if (kind === 'bike') {
    if (W) {
      b.tbox(hi, 0.62, 0.5, 0.5, 0.55, 0.3, 0, f + 0.7, 0.8); // fairing
      for (const s of [-1, 1]) { b.cyl(D, 0.06, 0.08, 0.95, 6, s * 0.3, f + 0.22, -0.7, H2); b.gcyl(0xff6a20, 1.8, 0.07, 0.07, 0.08, 6, s * 0.3, f + 0.22, -1.2, H2); b.cbox(M, 0.2, 0.34, 0.5, s * 0.42, f + 0.5, -0.55, 0.04); }
      aerial(0, -0.95, 1.3, f + 0.85);
    } else {
      b.box(0x9ad8ff, 0.54, 0.46, 0.04, 0, f + 1.24, 0.72, -0.26);
      b.cbox(0xfff6dc, 0.74, 0.62, 0.72, 0, f + 1.0, -0.88, 0.08);
      b.box(B, 0.78, 0.14, 0.76, 0, f + 1.0, -0.88);
      b.cyl(0x8a5a36, 0.025, 0.025, 0.62, 4, 0.28, f + 1.6, -1.16);
      b.box(0xffd84a, 0.03, 0.22, 0.34, 0.28, f + 1.78, -1.32);
      for (const s of [-1, 1]) b.cbox(0xd9a066, 0.18, 0.34, 0.48, s * 0.42, f + 0.54, -0.52, 0.04);
      b.cbox(0xb8834a, 0.52, 0.3, 0.34, 0, f + 0.9, 0.98, 0.05);
      b.ball(0xd8442f, 0.11, 1, -0.1, f + 1.08, 0.98);
      b.ball(0xffd84a, 0.1, 1, 0.12, f + 1.07, 0.96);
    }
  } else if (kind === 'ram') {
    if (W) {
      seams(3); conduit(-1, f + Hh * 0.8, z0 + 0.2, z1 - 0.1); aerial(hx * 0.7, z0 + 0.4, 1.4);
      for (let i = 0; i < 6; i++) b.cone(L, 0.15, 0.6, 5, -Wd * 0.52 + i * Wd * 0.208, f + 0.2, Ln / 2 + 1.2, H2); // plough teeth
      chevrons(f + 1.0, Ln / 2 + 0.62, Wd * 1.1, 6, 0.26);
      for (const s of [-1, 1]) { for (const k of [-1, 1]) b.cyl(D, 0.06, 0.06, 0.9, 5, s * hx * 0.84, top + 0.45, bz + k * boxL * 0.4); b.box(D, 0.09, 0.09, boxL * 0.84, s * hx * 0.84, top + 0.9, bz); for (const z of [z0 + 0.55, z1 - 0.2]) b.cbox(M, 0.16, 0.4, 1.0, s * (hx + 0.06), f + 0.34, z, 0.05); } // roll cage, wheel arches
      b.box(D, Wd * 0.84, 0.09, 0.09, 0, top + 0.9, bz - boxL * 0.4);
    } else {
      b.cbox(0xb8834a, Wd * 1.08, 0.36, 0.22, 0, f + 0.24, Ln / 2 + 0.32, 0.04);
      for (let k = -1; k <= 1; k++) b.torus(0xd9a066, 0.2, 0.05, k * Wd * 0.32, f + 0.24, Ln / 2 + 0.44, 0, 0, 0, 8);
      for (const s of [-1, 1]) {
        b.box(0x8a5a36, 0.07, 0.54, boxL * 0.86, s * hx * 0.9, top + 0.27, bz);
        for (let k = -1; k <= 1; k++) b.box(0x6a4426, 0.09, 0.6, 0.09, s * hx * 0.9, top + 0.3, bz + k * boxL * 0.36);
      }
      for (const [x, y, z, s] of [[-0.42, 0.3, -0.1, 0.62], [0.36, 0.28, 0.12, 0.58], [0, 0.84, 0.04, 0.52]]) {
        b.cbox(0xd9a066, s, s, s, x, top + y, bz - boxL * 0.1 + z, 0.05);
        b.box(B, s * 1.04, 0.08, s * 1.04, x, top + y, bz - boxL * 0.1 + z);
      }
      b.cone(0xffd84a, 0.32, 0.74, 8, hx * 0.6, top + 0.38, z1 + 0.28, -H2);
      b.torus(0xfff6dc, 0.31, 0.035, hx * 0.6, top + 0.38, z1 + 0.64, 0, 0, 0, 8);
    }
  } else if (kind === 'van') {
    if (W) {
      seams(3); skirts(2); aerial(-hx * 0.74, z1 - 0.3, 1.5);
      b.cyl(M, 0.85, 0.45, 0.75, 10, 0, top + 0.9, -0.9); b.gcyl(G, 1.4, 0.87, 0.87, 0.08, 10, 0, top + 1.28, -0.9); b.cyl(SEAM, 0.76, 0.6, 0.1, 10, 0, top + 1.3, -0.9); // hopper: a lit rim round a dark mouth
      for (const s of [-1, 1]) {
        b.cyl(D, 0.1, 0.1, 1.5, 6, s * (hx - 0.1), top + 0.3, -0.9, 0, 0, s * 0.5);
        b.box(D, 0.12, 1.7, 0.12, s * hx * 0.84, f + Hh * 0.5, z0 - 0.08);
        for (let k = 0; k < 2; k++) b.cyl(D, 0.18, 0.2, 0.45, 8, s * (hx + 0.05), top - 0.25, -1.4 + k * 0.9, 0, 0, s * -0.9);
      } // feed pipes, chute frame, launch tubes
      b.box(D, Wd * 0.9, 0.12, 0.12, 0, top - 0.02, z0 - 0.08); chevrons(f + 0.3, z0 - 0.12, Wd * 0.9, 6, 0.18);
    } else {
      b.box(0x9ad8ff, 0.06, Hh * 0.36, 1.4, hx + 0.02, f + Hh * 0.6, -0.6); b.cbox(0xfff6dc, 0.36, 0.07, 1.5, hx + 0.18, f + Hh * 0.4, -0.6, 0.02);
      for (let i = 0; i < 4; i++) b.box(i % 2 ? 0xfff6dc : B, 0.6, 0.07, 0.4, hx + 0.26, f + Hh * 0.94, -1.2 + i * 0.4, 0, 0, -0.4); // striped awning
      b.box(0xd9a066, 0.1, 0.65, 0.22, 0.28, top + 1.88, -0.45, 0, 0, -0.45); // flake wafer in the soft-serve
      b.ball(0xd8442f, 0.15, 1, -0.05, top + 2.15, -0.6); // cherry on top
    }
  }
}

// The gunship (war) and the kite blimp (market). parts.eng0 / parts.eng1 are the engines the battle code knocks out.
export function buildGunship(pal, W, mat) {
  const part = (fn, x = 0, y = 0, z = 0) => { const q = new Builder(); fn(q); const m = q.build(mat); m.position.set(x, y, z); return m; };
  const g = new THREE.Group(), body = new THREE.Group(), parts = {};
  const A = W ? lift(pal.A, 1.5) : pal.A, B = pal.B, M = W ? lift(pal.M, 1.5) : pal.M, D = W ? 0x3a3e46 : 0x6a5a55, G = 0xff78dc;
  const b = new Builder();
  if (W) {
    // Tandem stepped fuselage, sloped nose radome, armored canopies, stub wings with winglets, chin turret + FLIR ball, V-tail and skids
    b.cbox(A, 1.66, 1.22, 4.6, 0, 0, 0, 0.16);
    b.tbox(M, 1.44, 0.88, 1.75, 0.52, 0.4, 0, -0.1, 3.05, 0, 0, 0, 0, -0.32);
    b.tbox(D, 1.12, 0.52, 1.85, 0.72, 0.62, 0, 0.74, 1.35, 0, 0, 0, 0, -0.15);
    b.gbox(0xff4030, 1.9, 0.92, 0.26, 0.1, 0, 0.12, 3.82);
    b.gbox(0xff6a3a, 1.6, 0.86, 0.24, 0.55, 0, 0.76, 2.02, -0.25);
    b.gbox(0xff6a3a, 1.5, 0.92, 0.22, 0.62, 0, 0.84, 0.95, -0.15);
    b.tbox(M, 0.72, 0.64, 2.9, 0.58, 0.92, 0, 0.22, -3.65);
    for (const s of [-1, 1]) {
      b.tbox(D, 0.12, 1.35, 1.05, 0.6, 0.55, s * 0.62, 0.88, -4.55, 0, 0, s * -0.32, 0, -0.18);
      b.box(A, 0.14, 0.72, 0.85, s * 2.84, 0.34, -0.25, 0, 0, s * -0.18);
      b.cyl(D, 0.32, 0.32, 1.55, 8, s * 1.55, -0.14, 0.12, H2);
      b.gcyl(0xff4030, 1.7, 0.26, 0.26, 0.08, 8, s * 1.55, -0.14, 0.91, H2);
      for (let k = 0; k < 2; k++) b.cyl(0xd8a020, 0.08, 0.08, 1.15, 6, s * (2.15 + k * 0.22), -0.08, 0.2, H2);
      b.cyl(D, 0.06, 0.06, 3.5, 5, s * 0.78, -1.06, 0.2, H2);
      for (const z of [-0.85, 1.25]) b.cyl(D, 0.05, 0.05, 0.52, 5, s * 0.72, -0.82, z);
    }
    b.box(D, 2.3, 0.12, 0.78, 0, 0.38, -4.65);
    b.cbox(M, 5.7, 0.24, 1.32, 0, 0.3, -0.2, 0.06);
    b.ball(D, 0.28, 1, 0, -0.52, 3.25); b.gball(0xff4030, 2.2, 0.12, 0, 0, -0.56, 3.48);
    b.cbox(D, 0.44, 0.42, 0.66, 0, -0.7, 1.9, 0.05);
    for (const s of [-0.09, 0.09]) b.cyl(0x9aa2b0, 0.055, 0.065, 1.55, 6, s, -0.78, 2.75, H2);
    for (let i = 1; i < 4; i++) b.box(SEAM, 1.68, 0.05, 0.09, 0, 0.62, -2.3 + i * 1.15);
    b.gbox(G, 1.6, 0.12, 0.08, 2.6, 0.5, 0.63, -0.6);
    for (let i = 0; i < 5; i++) b.box(i % 2 ? SEAM : 0xffd020, 0.34, 0.2, 0.06, -0.68 + i * 0.34, -0.5, 2.31);
    b.cyl(D, 0.03, 0.045, 1.2, 5, -0.5, 1.2, -1.4); b.gball(G, 2.4, 0.1, 1, -0.5, 1.8, -1.4);
  } else {
    // Festive market kite-blimp: ribbed envelope, nose cone, tail fins, wicker gondola with sandbags, awning and bunting
    b.ball(A, 1.52, 2, 0, 0.62, 0, 1.02, 0.86, 1.92);
    for (let i = 0; i < 5; i++) b.torus(i % 2 ? B : 0xfff6dc, 1.38 - Math.abs(i - 2) * 0.2, 0.065, 0, 0.62, -1.8 + i * 0.9, 0, 0, 0, 14);
    b.cbox(0xb8834a, 1.02, 0.54, 1.56, 0, -0.92, 0, 0.1);
    b.cbox(0x8a5a36, 1.08, 0.1, 1.62, 0, -0.64, 0, 0.03);
    for (const s of [-1, 1]) {
      for (const z of [-0.52, 0.52]) b.cyl(0x7a5a48, 0.032, 0.032, 1.08, 4, s * 0.44, -0.22, z);
      for (const z of [-0.42, 0.42]) b.ball(0xd9a066, 0.14, 0, s * 0.56, -0.82, z, 0.8, 1.2, 0.8);
    }
    b.ball(0xf2c9a0, 0.18, 1, 0, -0.44, 0.25); b.cyl(B, 0.2, 0.22, 0.06, 8, 0, -0.28, 0.25);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; b.tbox(B, 0.1, 1.05, 1.05, 1, 0.3, Math.cos(a) * 0.72, 0.62 + Math.sin(a) * 0.72, -2.72, 0, 0, a - H2, 0, -0.3); }
    for (let i = 0; i < 6; i++) b.box(i % 2 ? 0xfff6dc : B, 0.3, 0.34, 0.04, 0, -1.52 - (i % 2) * 0.05, -0.9 + i * 0.36, 0, 0, 0.78);
    b.cone(0xffd84a, 0.42, 0.56, 10, 0, 0.62, 2.94, H2);
  }
  for (const s of [-1, 1]) parts['eng' + (s < 0 ? 0 : 1)] = part((q) => {
    q.cyl(W ? M : 0xfff6dc, 0.48, 0.42, 1.38, 12, 0, 0, 0, H2);
    q.torus(D, 0.47, 0.045, 0, 0, 0.66, 0, 0, 0, 12);
    q.cyl(D, 0.38, 0.44, 0.24, 10, 0, 0, -0.74, H2);
    q.gcyl(W ? 0xff8a30 : 0x9ad8ff, 1.9, 0.31, 0.31, 0.1, 10, 0, 0, -0.86, H2);
    q.cone(W ? D : B, 0.18, 0.28, 8, 0, 0, 0.88, H2);
    if (W) q.box(SEAM, 0.98, 0.06, 0.1, 0, 0.44, 0);
    for (let i = 0; i < 3; i++) q.box(D, 1.76, 0.05, 0.18, 0, 0, 0.74, 0, 0, i * 1.05);
  }, s * (W ? 2.5 : 1.7), W ? 0.3 : -0.5, W ? -0.2 : -0.6);
  const main = b.build(mat); body.add(main); for (const p of Object.values(parts)) body.add(p);
  g.add(body); g.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, body, wheels: [], lights: [], driver: null, cargo: null, parts, footprint: { hx: 2.6, hz: 2.4 } };
}
