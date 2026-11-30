// @ts-check
// War-layer hangar ("Frame Bay"): armoured turntable detail, articulated gantry arms, machine-shop racks,
// telemetry workstation, and T.A.B.S. on watch beside the turntable.
import * as THREE from 'three';
import { Builder, setMatClass, setDetail } from '../gfx/build.js';

const H = Math.PI / 2;
const FACE = Math.PI / 4;

/** Run `fn` with an explicit Builder material class and pattern tile, then restore defaults.
 * @param {number} cls @param {number} det @param {() => void} fn */
function withMat(cls, det, fn) {
  setMatClass(cls);
  setDetail(det);
  try { fn(); } finally { setMatClass(-1); setDetail(-1); }
}

/** Ribbed conduit run with clamped bends, merged into `b`.
 * @param {Builder} b @param {number[][]} pts @param {number} r @param {number} c @param {number} clamp */
function hose(b, pts, r, c, clamp) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz) || 1e-4;
    const rx = Math.atan2(dz, dy), rz = -Math.asin(Math.max(-1, Math.min(1, dx / L)));
    b.cyl(c, r, r, L + r, 5, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, rx, 0, rz);
    b.cyl(c, r * 1.3, r * 1.3, L * 0.22, 5, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, rx, 0, rz);
    if (i) b.box(clamp, r * 2.8, r * 1.4, r * 2.8, p[0], p[1], p[2]);
  }
}

/** Add War-layer heavy turntable collar, bolted deck plates, cardinal hydraulic clamps, and articulated service arms
 * into the room's main static `Builder` so they merge into the single static room draw call.
 * @param {Builder} b @param {Record<string, any>} P */
export function addWarRig(b, P) {
  /* Stepped armoured pit rim + 24-segment hazard chevron collar */
  withMat(1, 9, () => {
    b.cyl(0x161a20, 3.76, 3.88, 0.12, 24, 0, 0.06, 0);
    b.cyl(0x283038, 3.52, 3.64, 0.16, 24, 0, 0.09, 0);
    b.cyl(0x12161b, 3.24, 3.28, 0.2, 24, 0, 0.11, 0);
    b.cyl(0x39414a, 3.12, 3.16, 0.14, 24, 0, 0.19, 0);
    b.cyl(0x262c34, 1.45, 1.55, 0.018, 16, 0, 0.252, 0);
  });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const col = i % 2 === 0 ? P.plateRim : 0x181c22;
    b.cbox(col, 0.44, 0.06, 0.22, Math.cos(a) * 3.44, 0.16, Math.sin(a) * 3.44, 0.015, 0, -a + H, 0);
  }
  /* 12 recessed deck perimeter status bars + 4 cardinal hydraulic wheel-lock clamps */
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isCard = i % 3 === 0;
    const col = isCard ? P.glow2 : P.glow;
    b.gbox(col, isCard ? 2.1 : 1.5, 0.32, 0.045, 0.1, Math.cos(a) * 2.9, 0.275, Math.sin(a) * 2.9, 0, -a, 0);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ca = Math.cos(a), sa = Math.sin(a);
    withMat(1, 15, () => {
      b.cbox(0x2c343e, 0.46, 0.22, 0.56, ca * 3.56, 0.18, sa * 3.56, 0.03, 0, -a + H, 0);
      b.cbox(0x4a5562, 0.32, 0.14, 0.42, ca * 3.28, 0.28, sa * 3.28, 0.025, 0, -a + H, 0);
      b.cyl(0x8896a4, 0.045, 0.045, 0.36, 6, ca * 3.44, 0.24, sa * 3.44, 0, -a, H);
    });
    b.gbox(P.plateRim, 1.8, 0.14, 0.06, 0.08, ca * 3.62, 0.31, sa * 3.62, 0, -a + H, 0);
  }

  /* Articulated twin gantry service arms beside the turntable */
  for (const s of [1, -1]) {
    const z0 = s * 3.45;
    withMat(1, 9, () => {
      /* Heavy bolted base plinth & H-column stanchion */
      b.cbox(0x1e242b, 1.05, 0.24, 1.05, -4.45, 0.12, z0, 0.04);
      b.cbox(P.plateRim, 1.1, 0.06, 1.1, -4.45, 0.26, z0, 0.02);
      b.cbox(0x323a44, 0.56, 3.65, 0.56, -4.45, 2.08, z0, 0.035);
      b.box(0x1b2026, 0.62, 3.3, 0.2, -4.45, 2.05, z0);
      /* Shoulder turret collar & elbow housing */
      b.cbox(0x46505c, 0.74, 0.42, 0.74, -4.45, 3.72, z0, 0.04);
      b.cbox(P.plateRim, 0.78, 0.1, 0.78, -4.45, 3.96, z0, 0.02);
      b.cbox(0x38414c, 1.95, 0.28, 0.34, -3.55, 3.42, z0, 0.03, 0, 0, -0.28);
      b.cbox(0x262d35, 0.42, 0.36, 0.44, -2.68, 3.12, z0, 0.03);
    });
    /* Hydraulic lift cylinder + bright chrome ram + scanner/welder head */
    withMat(1, 15, () => {
      b.cyl(0x222830, 0.085, 0.085, 1.15, 7, -4.05, 2.72, z0, 0, 0, -0.52);
      b.cyl(0x9fb0c0, 0.048, 0.048, 0.95, 6, -3.62, 3.12, z0, 0, 0, -0.52);
      b.cyl(0x4e5a68, 0.11, 0.14, 0.34, 8, -2.42, 2.96, z0, 0, 0, -1.15);
    });
    b.gbox(s > 0 ? 0x2ee6ff : P.glow2, 2.2, 0.14, 0.14, 0.22, -2.28, 2.86, z0);
    b.gball(P.glow, 1.9, 0.075, 0, -4.45, 4.1, z0);
    hose(b, [
      [-4.45, 3.55, z0 + s * 0.26],
      [-3.95, 3.05, z0 + s * 0.3],
      [-3.25, 2.92, z0 + s * 0.26],
      [-2.72, 3.08, z0 + s * 0.18],
    ], 0.035, 0x8a2c22, 0x4a5562);
  }
}

/** Add sculpted War-layer bulkhead ribs, armoured blast-slit windows, overhead bridge crane,
 * coolant tanks, spare-parts racks, machine-shop workbench, and tattered market awning relic.
 * @param {Builder} b @param {Record<string, any>} P @param {number} wallH */
export function addWarArchitecture(b, P, wallH) {
  /* Structural bulkhead ribs along both walls */
  withMat(1, 9, () => {
    for (const z of [-5.5, -0.5, 4.5]) {
      b.cbox(0x1d232a, 0.58, wallH, 0.72, -8.52, wallH / 2, z, 0.035);
      b.cbox(0x2e3640, 0.72, 0.9, 0.86, -8.46, 0.45, z, 0.03);
      b.cbox(0x38414c, 2.5, 0.24, 0.28, -7.55, 5.55, z, 0.02);
      b.gbox(P.glow, 2.0, 0.14, 0.34, 0.16, -8.18, 4.65, z);
    }
    for (const x of [-5.5, -0.5, 4.5]) {
      b.cbox(0x1d232a, 0.72, wallH, 0.58, x, wallH / 2, -8.52, 0.035);
      b.cbox(0x2e3640, 0.86, 0.9, 0.72, x, 0.45, -8.46, 0.03);
    }
  });

  /* Armoured louver blast-slit windows along the -Z wall */
  for (const x of [-3.0, 2.0]) {
    withMat(1, 9, () => {
      b.cbox(0x14181e, 3.2, 2.4, 0.34, x, 4.25, -8.62, 0.03);
      b.cbox(0x323a44, 3.46, 0.18, 0.44, x, 5.5, -8.56, 0.02);
      b.cbox(0x323a44, 3.46, 0.18, 0.44, x, 3.0, -8.56, 0.02);
    });
    b.gbox(0x3ad88a, 1.35, 2.86, 2.04, 0.08, x, 4.25, -8.68);
    for (let k = -2; k <= 2; k++) {
      b.box(0x181d24, 2.94, 0.12, 0.28, x, 4.25 + k * 0.4, -8.54, 0.35, 0, 0);
    }
  }

  /* Overhead gantry crane bridge I-beam + chain hoist trolley */
  withMat(1, 15, () => {
    b.box(0x262d36, 15.6, 0.32, 0.46, -1.0, 6.25, -4.8);
    b.box(P.plateRim, 15.6, 0.07, 0.52, -1.0, 6.06, -4.8);
    b.cbox(0x3a434e, 0.92, 0.44, 0.72, 1.8, 5.95, -4.8, 0.03);
    b.cyl(0x7d8b99, 0.035, 0.035, 1.05, 5, 1.8, 5.22, -4.8);
    b.torus(P.plateRim, 0.13, 0.035, 1.8, 4.62, -4.8, 0, 0, 0, 8);
  });

  /* High conduit bundle along -X wall */
  for (let i = 0; i < 4; i++) {
    b.cyl(i === 1 ? 0x7a2a22 : 0x1a2026, 0.075, 0.075, 15.5, 6, -8.35, 5.05 - i * 0.22, -0.5, H, 0, 0);
  }

  /* Upper spare-parts wall rack on -X wall (above progress trophies: y = 2.3..3.8, z = -1.8..2.4) */
  withMat(1, 9, () => {
    b.box(0x343d46, 0.16, 0.16, 4.6, -8.45, 3.45, 0.3);
    b.box(0x343d46, 0.16, 0.16, 4.6, -8.45, 2.25, 0.3);
    /* Hanging spare pauldron, twin barrel, sensor head & claw */
    b.cbox(0x4b5848, 0.36, 0.58, 0.54, -8.28, 2.86, -1.35, 0.04);
    b.cbox(P.plateRim, 0.38, 0.08, 0.56, -8.27, 3.12, -1.35, 0.02);
    b.cyl(0x525e6b, 0.065, 0.065, 1.05, 7, -8.28, 2.82, -0.35);
    b.cyl(0x525e6b, 0.065, 0.065, 1.05, 7, -8.28, 2.82, -0.16);
    b.cbox(0x3c4652, 0.38, 0.36, 0.42, -8.28, 2.85, 0.78, 0.04);
    b.gball(P.plateRim, 1.6, 0.07, 0, -8.08, 2.85, 0.78);
  });
  withMat(4, 8, () => b.torus(0x8a2c22, 0.28, 0.055, -8.3, 2.84, 1.78, 0, H, 0, 10));

  /* Left foreground multi-tier armoured Parts & Munitions Rack (x = -7.65, z = 5.0) */
  withMat(1, 9, () => {
    for (const dz of [-2.1, 0, 2.1]) {
      b.box(0x262d36, 1.35, 2.55, 0.14, -7.65, 1.28, 5.0 + dz);
    }
    for (const y of [0.18, 1.18, 2.15]) {
      b.cbox(0x343d46, 1.4, 0.1, 4.45, -7.65, y, 5.0, 0.02);
    }
    b.box(P.plateRim, 0.08, 0.11, 4.46, -6.96, 1.18, 5.0);
    /* Crates & ammo drums on the shelves */
    b.cbox(0x3d4a3e, 0.92, 0.62, 1.15, -7.62, 0.56, 3.85, 0.03);
    b.cbox(0x3a434e, 0.88, 0.58, 1.05, -7.62, 0.54, 6.05, 0.03);
    b.cbox(0x465244, 0.84, 0.54, 0.96, -7.62, 1.52, 5.55, 0.03);
  });
  withMat(1, 15, () => {
    for (let i = 0; i < 3; i++) {
      b.cyl(0x525e6b, 0.26, 0.26, 0.68, 9, -7.58, 1.58, 3.55 + i * 0.62);
      b.cyl(P.plateRim, 0.27, 0.27, 0.07, 9, -7.58, 1.72, 3.55 + i * 0.62);
    }
  });
  for (let i = 0; i < 3; i++) {
    b.gbox(i === 1 ? P.plateRim : P.glow2, 1.7, 0.08, 0.1, 0.34, -6.95, 0.62, 3.85 + i * 1.1);
  }

  /* Far-right Machine-Shop Workbench, Oscilloscope, Vise & Gas Welding Cylinders (x = 2.5, z = -7.75) */
  withMat(1, 9, () => {
    b.cbox(0x242b33, 4.1, 1.28, 1.38, 2.45, 0.64, -7.82, 0.03);
    b.cbox(0x3c4550, 4.28, 0.12, 1.52, 2.45, 1.34, -7.82, 0.02);
    b.box(P.plateRim, 4.28, 0.06, 0.06, 2.45, 1.34, -7.05);
    for (let i = 0; i < 3; i++) {
      b.cbox(0x1a2026, 1.12, 0.86, 0.06, 1.12 + i * 1.32, 0.66, -7.11, 0.015);
      b.box(0x6e7d8c, 0.32, 0.05, 0.05, 1.12 + i * 1.32, 0.88, -7.07);
    }
    /* Diagnostic oscilloscope & tool chest on the bench */
    b.cbox(0x1c2229, 0.82, 0.62, 0.66, 1.15, 1.71, -7.92, 0.03, 0, -0.18, 0);
    b.cbox(0x8a2f25, 1.02, 0.56, 0.62, 3.68, 1.68, -7.95, 0.03);
    b.box(0xc4cbd4, 0.82, 0.05, 0.04, 3.68, 1.76, -7.62);
  });
  b.gbox(P.glow2, 1.7, 0.58, 0.38, 0.04, 1.18, 1.73, -7.59, 0, -0.18, 0);
  /* Bench vise + battered steel field mug (steams in buildWarBay) */
  withMat(1, 15, () => {
    b.cbox(0x4e5a68, 0.34, 0.24, 0.38, 2.38, 1.52, -7.32, 0.02);
    b.cyl(0x98a6b5, 0.025, 0.025, 0.34, 5, 2.38, 1.5, -7.08, 0, 0, H);
    b.cyl(0x6e7b88, 0.13, 0.13, 0.28, 8, 1.92, 1.54, -7.42);
    b.torus(0x6e7b88, 0.08, 0.022, 2.06, 1.54, -7.42, 0, 0, 0, 7);
  });

  /* Twin Coolant / Cryo Pressure Tanks with Sight-Glass Tubes (x = 6.2..7.8, z = -7.35) */
  withMat(1, 15, () => {
    for (const [tx, tz, th] of [[6.05, -7.55, 2.35], [7.55, -7.15, 2.05]]) {
      b.cyl(0x343e48, 0.62, 0.66, th, 12, tx, th / 2, tz);
      b.ball(0x3e4954, 0.62, 1, tx, th, tz, 1, 0.45, 1);
      b.cyl(0x1e242c, 0.68, 0.7, 0.18, 12, tx, 0.09, tz);
      b.cyl(P.plateRim, 0.64, 0.64, 0.08, 12, tx, th * 0.72, tz);
    }
  });
  b.gcyl(P.glow2, 1.6, 0.12, 0.12, 1.25, 8, 5.52, 1.18, -7.12);
  b.gcyl(0x2ee6ff, 1.5, 0.11, 0.11, 1.05, 8, 7.05, 1.02, -6.72);

  /* Yellow-black bevelled floor cable-protector ramp running to the turntable */
  for (let i = 0; i < 6; i++) {
    b.cbox(i % 2 ? P.plateRim : 0x161a20, 0.52, 0.065, 0.46, 3.9 + i * 0.5, 0.032, 3.9 - i * 0.12, 0.015, 0, 0.24, 0);
  }

  /* Tattered market awning relic on -X wall: sagging canvas strips + splintered wooden batten */
  withMat(4, 10, () => {
    b.rbox(P.cloth1, 0.14, 0.92, 2.45, -8.36, 3.88, -3.45, 0.03, 0, 0, -0.34);
    for (let i = 0; i < 3; i++) {
      b.rbox(P.cloth2, 0.15, 0.24, 0.64, -8.22, 3.48 - (i % 2) * 0.08, -4.25 + i * 0.82, 0.02, 0.08 * (i - 1), 0, -0.42);
    }
  });
  withMat(3, 4, () => b.cyl(0x6b4c38, 0.04, 0.04, 2.6, 6, -8.16, 3.38, -3.45, H, 0, 0.06));
}

/** Add sculpted War-layer story-progress keepsakes (sortie perimeter beacons, Chorus tactical plot board,
 * tubular recovery cots with vitals monitors, captured Chorus relay mast, and severed Chorus trunk-cable drum).
 * @param {Builder} b @param {Record<string, any>} P @param {number} progress @param {number} recovered */
export function addWarKeepsakes(b, P, progress, recovered) {
  const at = (/** @type {number} */ u, /** @type {number} */ d) => [(u + d) / 2, (d - u) / 2];

  /* 1. Sortie perimeter beacons around the turntable rim (1 per cleared sortie, up to 10) */
  if (progress > 0) {
    const n = Math.min(10, progress);
    for (let i = 0; i < n; i++) {
      const b0 = ((i >> 1) * 15 - 40) * Math.PI / 180;
      const a = (i % 2 ? Math.PI - b0 : b0) - Math.PI / 4;
      const x = Math.cos(a) * 3.92, z = Math.sin(a) * 3.92;
      withMat(1, 9, () => {
        b.cbox(0x1b2128, 0.3, 0.12, 0.3, x, 0.06, z, 0.025, 0, -a, 0);
        b.cbox(P.plateRim, 0.25, 0.05, 0.25, x, 0.145, z, 0.015, 0, -a, 0);
        b.cbox(0x2c343e, 0.18, 0.38, 0.18, x, 0.35, z, 0.02, 0, -a, 0);
        b.cbox(0x3a4450, 0.25, 0.075, 0.25, x, 0.72, z, 0.02, 0, -a, 0);
      });
      b.gbox(i % 5 === 4 ? P.plateRim : P.glow2, 1.85, 0.21, 0.15, 0.21, x, 0.6, z, 0, -a, 0);
    }
  }

  /* 2. Chorus tactical plot board on A-frame bolted legs (progress >= 2; pink 0xff78dc reserved strictly for Chorus nodes) */
  if (progress >= 2) {
    const BF = Math.PI / 8, bc = Math.cos(BF), bs = Math.sin(BF);
    const [bx, bz] = at(-2.6, -8.3);
    const along = (/** @type {number} */ k, fwd = 0) => [bx + k * bc + fwd * bs, bz - k * bs + fwd * bc];
    withMat(1, 9, () => {
      for (const k of [-1.02, 1.02]) {
        const [lx, lz] = along(k, -0.07);
        const [fx, fz] = along(k, 0.02);
        b.cbox(0x283038, 0.15, 2.04, 0.15, lx, 1.02, lz, 0.02, 0, BF, 0);
        b.cbox(0x1a2026, 0.28, 0.09, 0.44, fx, 0.045, fz, 0.02, 0, BF, 0);
      }
      b.cbox(0x10151b, 2.48, 1.54, 0.11, bx, 1.24, bz, 0.025, 0, BF, 0);
      const [rx, rz] = along(0, 0.02);
      b.cbox(0x38424d, 2.66, 0.12, 0.22, rx, 2.04, rz, 0.025, 0, BF, 0);
      b.cbox(0x38424d, 2.66, 0.11, 0.18, rx, 0.44, rz, 0.025, 0, BF, 0);
      b.box(P.plateRim, 2.62, 0.04, 0.04, rx, 2.08, rz + 0.08, 0, BF, 0);
    });
    for (const gy of [0.85, 1.24, 1.63]) {
      const [gx, gz] = along(0, 0.062);
      b.box(0x1d2b32, 2.24, 0.022, 0.015, gx, gy, gz, 0, BF, 0);
    }
    for (let i = 0; i < Math.min(10, progress); i++) {
      const k = -0.88 + (i % 5) * 0.44;
      const py = 1.57 - Math.floor(i / 5) * 0.62 + ((i * 7) % 3 - 1) * 0.07;
      const [px, pz] = along(k, 0.095);
      b.gbox(0xff78dc, 2.4, 0.14, 0.14, 0.06, px, py, pz, 0, BF, 0);
      if (i % 5) {
        const [tx, tz] = along(k - 0.22, 0.075);
        b.box(0x527680, 0.3, 0.035, 0.03, tx, py, tz, 0, BF, 0);
      }
    }
  }

  /* 3. Med-bay recovery cots for rescued pilots along the far bulkhead (progress >= 5) */
  if (progress >= 5) {
    const cots = Math.max(3, Math.min(5, Math.ceil(recovered / 2)));
    const used = Math.min(cots, recovered);
    for (let i = 0; i < cots; i++) {
      const x = -3.5 - i * 1.12, z = -7.2;
      withMat(1, 15, () => {
        for (const dx of [-0.44, 0.44]) {
          for (const dz of [-0.38, 0.38]) {
            b.cyl(0x303842, 0.04, 0.04, 0.42, 6, x + dx, 0.21, z + dz);
          }
        }
        b.cbox(0x3a434e, 1.02, 0.09, 0.9, x, 0.41, z, 0.02);
        b.cbox(0x46515e, 0.06, 0.26, 0.86, x - 0.48, 0.56, z, 0.015);
      });
      withMat(4, 10, () => {
        b.rbox(0x5e6d5e, 0.88, 0.12, 0.82, x + 0.04, 0.5, z, 0.03);
        b.rbox(0xd8d2c2, 0.26, 0.13, 0.58, x - 0.31, 0.58, z, 0.035);
        if (i < used) {
          b.rbox(0x7d8e7d, 0.62, 0.24, 0.68, x + 0.13, 0.64, z, 0.045);
          b.rbox(0x4b584b, 0.14, 0.25, 0.7, x - 0.14, 0.65, z, 0.03);
        }
      });
      if (i < used) {
        withMat(1, 15, () => {
          b.cyl(0x252c34, 0.16, 0.18, 0.06, 8, x - 0.44, 0.03, z - 0.54);
          b.cyl(0x4a5562, 0.032, 0.032, 1.05, 6, x - 0.44, 0.55, z - 0.54);
          b.cbox(0x1c2229, 0.3, 0.26, 0.16, x - 0.44, 1.08, z - 0.52, 0.025);
        });
        b.gbox(0x7dffb0, 2.5, 0.22, 0.18, 0.06, x - 0.44, 1.08, z - 0.44);
      } else {
        b.gbox(P.glow2, 0.8, 0.09, 0.09, 0.09, x - 0.44, 0.72, z - 0.5);
      }
    }
  }

  /* 4. Captured Chorus relay mast trophy (progress >= 8): guyed plinth, cross-arms, ceramic insulators & dead lamp cage */
  if (progress >= 8) {
    const [x, z] = at(-5.1, -5.0);
    withMat(1, 9, () => {
      b.cyl(0x242b33, 0.54, 0.62, 0.18, 8, x, 0.09, z);
      b.cyl(0x38414b, 0.42, 0.48, 0.24, 8, x, 0.28, z);
      b.cbox(P.plateRim, 0.58, 0.06, 0.58, x, 0.41, z, 0.02, 0, FACE, 0);
      for (let i = 0; i < 4; i++) {
        const ga = FACE + (i * Math.PI) / 2;
        b.box(0x485360, 0.06, 0.58, 0.16, x + Math.sin(ga) * 0.22, 0.66, z + Math.cos(ga) * 0.22, -0.26, ga, 0);
      }
    });
    withMat(1, 15, () => {
      b.cyl(0x6e7882, 0.095, 0.135, 3.05, 8, x, 1.88, z);
      b.cbox(0x7b8692, 1.24, 0.1, 0.12, x, 2.96, z, 0.02, 0, FACE, 0);
      b.cbox(0x7b8692, 0.82, 0.09, 0.11, x, 2.48, z, 0.02, 0, FACE, 0);
      for (const k of [-0.52, 0.52]) {
        const ix = x + k * 0.7071, iz = z - k * 0.7071;
        for (let r = 0; r < 3; r++) b.cyl(0xc2b496, 0.068, 0.052, 0.07, 7, ix, 2.75 + r * 0.075, iz);
      }
      for (const k of [-0.34, 0.34]) {
        const ix = x + k * 0.7071, iz = z - k * 0.7071;
        b.cyl(0xc2b496, 0.055, 0.045, 0.14, 7, ix, 2.38, iz);
      }
      b.cbox(0x2a1d24, 0.32, 0.3, 0.32, x, 3.46, z, 0.03, 0, FACE, 0);
      b.box(0x4e3340, 0.22, 0.2, 0.22, x, 3.46, z, 0, FACE, 0);
    });
    hose(b, [
      [x + 0.36, 2.72, z - 0.36],
      [x + 0.28, 1.85, z - 0.22],
      [x + 0.32, 0.92, z - 0.16],
    ], 0.024, 0x1c2026, 0x4a5562);
  }

  /* 5. Severed Chorus trunk-cable drum with exposed copper conductors (progress >= 10) */
  if (progress >= 10) {
    const [x, z] = at(-3.7, -6.6);
    withMat(1, 9, () => {
      b.cyl(0x232931, 0.68, 0.7, 0.08, 14, x, 0.04, z);
      for (let i = 0; i < 5; i++) {
        b.cyl(i % 2 ? 0x2a3038 : 0x464f59, 0.62 - i * 0.018, 0.62 - i * 0.018, 0.13, 14, x, 0.14 + i * 0.13, z);
      }
      b.cyl(0x15191f, 0.26, 0.26, 0.76, 10, x, 0.44, z);
      b.cbox(0x4a5460, 0.34, 0.28, 0.32, x + 0.4, 0.88, z + 0.28, 0.03, 0.28, 0.6, 0.18);
    });
    withMat(1, 15, () => {
      for (const [ox, oy, oz] of [[0.51, 0.93, 0.39], [0.55, 0.88, 0.44], [0.48, 0.87, 0.45]]) {
        b.cyl(0xd88942, 0.045, 0.045, 0.14, 6, x + ox, oy, z + oz, 0.4, 0.6, 1.2);
      }
    });
  }
}

/** Build the living War-layer Frame Bay station: T.A.B.S.'s telemetry console, armoured perch crate,
 * sculpted 3D T.A.B.S. in tactical harness & headset, rotating turntable Vernier ring, and ambient steam/motes.
 * @param {THREE.Scene} scene @param {Record<string, any>} P */
export function buildWarBay(scene, P) {
  const g = new THREE.Group();
  scene.add(g);

  /* 1. T.A.B.S.'s Dual-Screen Telemetry Workstation & Armoured Perch Crate
        Positioned in the upper-right of the centre gap (u = +3.35..+4.45, d = -4.85..-6.15),
        completely clear of #bleft, #sheet, the turntable (r = 3.5), and the med-bay cots. */
  const PX = -0.22, PZ = -4.62, PY = 0.94;
  const CX = -1.38, CZ = -4.82;
  {
    const sb = new Builder();
    /* Telemetry console pedestal, hooded phosphor CRT, swivel sub-monitor & keyboard deck */
    const cYaw = FACE - 0.18;
    withMat(1, 9, () => {
      sb.cbox(0x1e242c, 0.95, 0.12, 0.82, CX, 0.06, CZ, 0.03, 0, cYaw, 0);
      sb.cbox(0x2b333d, 0.34, 1.22, 0.34, CX, 0.66, CZ, 0.03, 0, cYaw, 0);
      sb.cbox(0x38424e, 1.18, 0.12, 0.66, CX + 0.12, 1.22, CZ + 0.12, 0.025, 0.28, cYaw, 0);
      sb.cbox(0x161b22, 1.16, 0.86, 0.42, CX - 0.04, 1.76, CZ - 0.04, 0.035, 0, cYaw, 0);
      sb.cbox(0x2e3742, 1.24, 0.1, 0.52, CX, 2.22, CZ, 0.02, 0, cYaw, 0);
      /* Secondary side scope on an articulated arm */
      sb.cbox(0x1b2129, 0.54, 0.46, 0.26, CX - 0.62, 1.92, CZ + 0.38, 0.025, 0, cYaw + 0.38, 0);
    });
    /* Main phosphor CRT screen + dark scanline rules + amber/emerald deck switches */
    sb.gbox(0x3ef08e, 1.65, 0.96, 0.62, 0.05, CX + 0.13, 1.76, CZ + 0.13, 0, cYaw, 0);
    sb.gbox(0x2ee6ff, 1.45, 0.4, 0.3, 0.04, CX - 0.5, 1.92, CZ + 0.48, 0, cYaw + 0.38, 0);
    for (let i = 0; i < 3; i++) {
      sb.box(0x092416, 0.66 - i * 0.14, 0.045, 0.02, CX + 0.17, 1.9 - i * 0.14, CZ + 0.17, 0, cYaw, 0);
    }
    sb.gball(P.plateRim, 1.8, 0.045, 0, CX + 0.36, 1.3, CZ + 0.02);
    sb.gball(P.glow2, 1.8, 0.045, 0, CX + 0.22, 1.3, CZ + 0.16);

    /* Heavy stencilled munitions crate + folded olive field pad for T.A.B.S. */
    const pYaw = FACE + 0.12;
    withMat(1, 9, () => {
      sb.cbox(0x28313a, 1.06, 0.82, 0.96, PX, 0.41, PZ, 0.04, 0, pYaw, 0);
      sb.cbox(0x1a2026, 1.1, 0.12, 1.0, PX, 0.06, PZ, 0.02, 0, pYaw, 0);
      sb.cbox(P.plateRim, 1.1, 0.08, 1.0, PX, 0.84, PZ, 0.02, 0, pYaw, 0);
    });
    withMat(4, 10, () => {
      sb.rbox(0x4b594b, 0.84, 0.1, 0.78, PX, 0.91, PZ, 0.035, 0, pYaw - 0.06, 0);
    });
    /* Dented tin ration dish + small power cell beside the crate */
    withMat(1, 15, () => {
      sb.cyl(0x7c8792, 0.2, 0.16, 0.045, 10, PX + 0.68, 0.024, PZ + 0.18);
      sb.cyl(0x3a434e, 0.11, 0.11, 0.26, 8, PX + 0.56, 0.13, PZ - 0.46);
    });
    sb.gbox(P.glow2, 1.5, 0.12, 0.05, 0.12, PX + 0.56, 0.27, PZ - 0.46);

    /* Ribbed umbilical conduit linking console -> crate -> turntable rim */
    hose(sb, [
      [CX + 0.05, 0.12, CZ + 0.18],
      [PX - 0.35, 0.07, PZ + 0.32],
      [-0.45, 0.06, -3.65],
    ], 0.04, 0x1c2228, 0x4a5562);

    const stMesh = sb.build();
    stMesh.traverse((/** @type {any} */ o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.add(stMesh);
  }

  /* 2. Sculpted 3D T.A.B.S. (weathered taupe-slate tabby, notched right ear, tactical harness & headset) */
  const cat = new THREE.Group();
  cat.position.set(PX, PY, PZ);
  cat.rotation.y = -H + 0.36;
  cat.scale.setScalar(1.24);
  g.add(cat);

  const coat = 0x968b7e, stripe = 0x4a433d, cream = 0xdad1c4, harness = 0x283330, collar = 0x8e4c40;
  const cb = new Builder();
  withMat(4, 2, () => {
    /* Seated/perched haunches, torso, chest ruff & tucked front paws */
    cb.ball(coat, 0.48, 1, -0.04, 0.3, 0, 1.28, 0.78, 0.94);
    cb.ball(cream, 0.3, 1, 0.3, 0.25, 0.02, 0.92, 0.72, 0.72);
    for (const s of [-1, 1]) {
      cb.ball(cream, 0.13, 0, 0.42, 0.08, s * 0.15, 1.25, 0.62, 0.85);
    }
    for (const sx of [-0.26, -0.04, 0.18]) {
      cb.rbox(stripe, 0.085, 0.03, 0.54, sx, 0.62, 0, 0.012);
    }
  });
  /* Olive-slate tactical harness straps, brushed steel buckle & glowing amber ID tag */
  withMat(4, 10, () => {
    cb.torus(collar, 0.27, 0.05, 0.36, 0.36, 0, 0, H, -0.35, 10);
    cb.rbox(harness, 0.52, 0.06, 0.66, 0.12, 0.36, 0, 0.02);
    cb.rbox(harness, 0.12, 0.38, 0.7, 0.16, 0.28, 0, 0.02);
  });
  withMat(1, 15, () => cb.box(0x98a8a2, 0.08, 0.08, 0.1, 0.38, 0.32, 0.24));
  cb.gbox(0xe8a23a, 1.6, 0.05, 0.09, 0.13, 0.52, 0.28, 0);
  const catBody = cb.build();
  cat.add(catBody);

  const catHead = new THREE.Group();
  catHead.position.set(0.56, 0.48, 0.02);
  cat.add(catHead);
  const hb = new Builder();
  withMat(4, 2, () => {
    hb.ball(coat, 0.32, 1, 0, 0, 0, 1.02, 0.92, 1.02);
    /* Cheek tufts, cream muzzle & tabby brow bars */
    for (const s of [-1, 1]) hb.ball(coat, 0.16, 0, 0.04, -0.05, s * 0.24, 0.85, 0.72, 0.95);
    hb.ball(cream, 0.17, 0, 0.22, -0.07, 0, 1.0, 0.72, 1.05);
    hb.ball(0x2a2220, 0.042, 0, 0.35, -0.03, 0);
    for (const sz of [-0.08, 0, 0.08]) hb.box(stripe, 0.12, 0.025, 0.035, 0.12, 0.24, sz);
    /* Left ear (intact) & Right ear (battle-notched tip) */
    hb.cone(coat, 0.135, 0.25, 4, 0.01, 0.31, 0.185, 0.14, 0, -0.08);
    hb.cone(0x9e706b, 0.068, 0.14, 4, 0.055, 0.29, 0.185, 0.14, 0, -0.08);
    hb.cone(coat, 0.135, 0.2, 4, 0.01, 0.285, -0.185, -0.14, 0, -0.08);
    hb.cone(0x9e706b, 0.064, 0.12, 4, 0.055, 0.275, -0.185, -0.14, 0, -0.08);
    hb.box(0x231f1d, 0.06, 0.045, 0.065, -0.01, 0.3, -0.245, 0.25, 0, 0);
  });
  /* Over-ear padded tactical headset (left-to-right YZ arch behind brow), earcups, boom mic & whip antenna */
  withMat(4, 10, () => {
    hb.rbox(0x3a4a45, 0.11, 0.055, 0.44, -0.05, 0.285, 0, 0.02);
  });
  withMat(1, 15, () => {
    hb.box(0x6e807a, 0.058, 0.026, 0.5, -0.05, 0.308, 0);
    for (const s of [-1, 1]) {
      hb.cbox(0x52625d, 0.055, 0.26, 0.045, -0.04, 0.165, s * 0.285, 0.012, -s * 0.22, 0, 0);
      hb.cyl(0x1e2724, 0.105, 0.105, 0.05, 8, -0.03, 0.035, s * 0.295, H, 0, 0);
      hb.cyl(0x3b4b46, 0.09, 0.095, 0.055, 8, -0.03, 0.035, s * 0.325, H, 0, 0);
    }
    hb.cyl(0x5c706a, 0.014, 0.014, 0.24, 5, 0.14, -0.075, -0.245, 0, 0, 1.15);
    hb.ball(0x1e2624, 0.034, 0, 0.26, -0.115, -0.19);
    hb.cyl(0x6e827a, 0.014, 0.02, 0.28, 5, -0.07, 0.35, -0.29, -0.16, 0, -0.1);
  });
  hb.gbox(P.plateRim, 1.7, 0.035, 0.035, 0.02, 0.01, 0.045, -0.355);
  hb.gball(P.glow2, 2.0, 0.036, 0, -0.1, 0.5, -0.33);
  catHead.add(hb.build());

  /* Expressive amber-gold eyes that blink naturally and widen on part fit */
  const catEyes = [];
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf4b23a });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x16120e });
  for (const s of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(0.28, 0.045, s * 0.125);
    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.078, 0.092), eyeMat);
    const pup = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.068, 0.034), pupilMat);
    eg.add(iris, pup);
    catHead.add(eg);
    catEyes.push(eg);
  }

  /* Multi-segment striped tail curled forward-right beside T.A.B.S.'s crate perch */
  const catTail = new THREE.Group();
  catTail.position.set(-0.46, 0.16, -0.14);
  cat.add(catTail);
  {
    const tb = new Builder();
    withMat(4, 2, () => {
      for (let i = 0; i < 6; i++) {
        const col = i === 5 ? cream : i % 2 ? stripe : coat;
        tb.ball(col, 0.095 - i * 0.006, 0, -0.04 + i * 0.065, -0.01 + i * 0.018, -0.08 - i * 0.11);
      }
    });
    catTail.add(tb.build());
  }
  cat.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });

  /* 3. Rotating emerald Vernier calibration ring around the turntable */
  const turnRing = new THREE.Group();
  turnRing.position.y = 0.28;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: 0.46, depthWrite: false });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, major = i % 6 === 0;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(major ? 0.09 : 0.045, 0.01, major ? 0.28 : 0.15), ringMat);
    const rad = major ? 3.02 : 3.06;
    tick.position.set(Math.sin(a) * rad, 0, Math.cos(a) * rad);
    tick.rotation.y = a;
    turnRing.add(tick);
  }
  g.add(turnRing);

  /* 4. Live animated telemetry bar on T.A.B.S.'s console + soft steam wisps from the workbench mug + drifting bay motes */
  const barMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.055, 0.025),
    new THREE.MeshBasicMaterial({ color: 0x9effc8, transparent: true, opacity: 0.85 }),
  );
  barMesh.position.set(CX + 0.17, 1.62, CZ + 0.18);
  barMesh.rotation.y = FACE - 0.18;
  g.add(barMesh);

  const puffs = [];
  const puffGeo = new THREE.SphereGeometry(0.085, 6, 5);
  for (let i = 0; i < 5; i++) {
    const pm = new THREE.Mesh(
      puffGeo,
      new THREE.MeshBasicMaterial({ color: 0xcfe8dc, transparent: true, opacity: 0, depthWrite: false }),
    );
    pm.userData.k = i / 5;
    g.add(pm);
    puffs.push(pm);
  }

  const motes = [];
  const moteGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
  for (let i = 0; i < 8; i++) {
    const mm = new THREE.Mesh(
      moteGeo,
      new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xe9b22a : 0x7fd8ff, transparent: true, opacity: 0, depthWrite: false }),
    );
    mm.userData = { ph: i / 8, r: 2.2 + (i % 4) * 0.85, a: i * 0.785 };
    g.add(mm);
    motes.push(mm);
  }

  let wake = 0;
  return {
    stir() { wake = 2.4; },
    update(dt, t) {
      wake = Math.max(0, wake - dt);
      const alert = Math.min(1, wake / 0.65) * Math.min(1, (2.4 - wake) / 0.18);
      const hop = wake > 0 ? Math.max(0, Math.sin(Math.min(1, (2.4 - wake) / 0.36) * Math.PI)) : 0;

      /* T.A.B.S. breathes, glances between the mech and his telemetry screen, blinks naturally, and perks up on equip */
      cat.position.y = PY + hop * 0.26;
      catBody.scale.y = 1 + Math.sin(t * 1.6) * 0.03 + alert * 0.12;
      const glance = Math.sin(t * 0.65) > 0.58 ? -0.42 : 0.08 * Math.sin(t * 0.9);
      catHead.position.y = 0.48 + alert * 0.14 + Math.sin(t * 1.6) * 0.01;
      catHead.rotation.z = -0.06 + alert * 0.22;
      catHead.rotation.y = alert > 0.15 ? Math.sin(t * 4.5) * 0.16 : glance;

      const blinkCyc = (t * 0.31) % 1;
      const blink = alert < 0.2 && blinkCyc > 0.955 ? 0.12 : 1 + alert * 0.22;
      for (const e of catEyes) e.scale.y = blink;

      catTail.rotation.y = Math.sin(t * (1.4 + alert * 5.2)) * (0.18 + alert * 0.45);
      catTail.rotation.z = 0.12 + alert * 0.55;

      /* Vernier ring & console scan bar */
      turnRing.rotation.y = t * 0.12;
      ringMat.opacity = 0.38 + Math.sin(t * 2.1) * 0.08 + alert * 0.32;
      barMesh.scale.x = 0.35 + 0.65 * Math.abs(Math.sin(t * (2.2 + alert * 6)));

      /* Workbench field-mug vapour wisps */
      for (const p of puffs) {
        const k = (p.userData.k + t * 0.2) % 1;
        p.position.set(1.92 + Math.sin(t * 1.5 + p.userData.k * 7) * 0.06 * k, 1.72 + k * 1.15, -7.42);
        p.scale.setScalar(0.45 + k * 1.45);
        p.material.opacity = Math.sin(k * Math.PI) * 0.28;
      }

      /* Ambient dust motes in the bay key light */
      for (const m of motes) {
        const u = (m.userData.ph + t * 0.06) % 1;
        const a = m.userData.a + u * 0.9;
        m.position.set(Math.cos(a) * m.userData.r, 1.1 + u * 3.4, Math.sin(a) * m.userData.r);
        m.material.opacity = Math.sin(u * Math.PI) * 0.34;
      }
    },
  };
}
