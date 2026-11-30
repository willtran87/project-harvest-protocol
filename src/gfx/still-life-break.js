// @ts-check
// Chapter I Intermission ('break' — after Course 5 / Wave 5 when the Dream Broadcaster falls):
//   1. 'parfait_reverse': Watertight double-walled cut-crystal Banana Split Parfait & 6-pointed frost stars reversing upward
//   2. 'sugar_giraffe':   Seamless 80x42 continuous-skin Giraffe -> 4-legged Truss Broadcaster unlatching tethers & kneeling
//   3. 'frosted_cloche':  Spun-sugar dormouse in a cinnamon-babka nest -> unsealing cryo-pod with a shivering waking Dormouse pilot!
import * as THREE from 'three';
import { Builder, setSoft, setMatClass, setDetail } from './build.js';
import { Theme } from '../core/theme.js';
import { clamp, lerp, smooth } from '../core/util.js';
import { pushSweptTube, pushPaintedGeo, lerpHex, smoother } from './still-life-sculpt.js';
import {
  studioCleanMat,
  pushThickShell,
  createAbyssalPlane,
  pushCuppedPetal,
  pushFrostCrystal,
  createDeformableTube,
} from './still-life-kit.js';

const TAU = Math.PI * 2;
const _c = new THREE.Color();

/**
 * Scene 1 of 'break': Double-Walled Cut-Crystal Banana Split Parfait -> Larder Nine Cryo-Signal Dish ('parfait_reverse')
 * @param {0 | 1} [layerOverride]
 */
export function buildParfaitReversePiece(layerOverride) {
  const prevIdx = Theme.idx, prevName = Theme.name;
  const war = (layerOverride ?? Theme.idx) === 1;
  Theme.idx = war ? 1 : 0;
  Theme.name = war ? 'horror' : 'cozy';

  const mat = studioCleanMat(war, { rim: 0.22 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group();
  /** @type {Array<{ dispose: () => void }>} */
  const disposables = [mat, glowMat];

  /** @param {(b: Builder) => void} fn */
  const piece = (fn, shadow = true) => {
    const b = new Builder();
    b.ao = war ? 0.16 : 0.10;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 0.95 : 1.32);
    setDetail(0);

    const tiltGrp = new THREE.Group();
    tiltGrp.rotation.set(0.28, 0.0, -0.16);
    root.add(tiltGrp);

    const spinGrp = new THREE.Group();
    tiltGrp.add(spinGrp);

    spinGrp.add(piece((b) => {
      if (!war) {
        // 1. Watertight Closed Cut-Crystal Pedestal Foot & Faceted Stem Knop
        const pedProf = [
          [0.005, -0.56], [0.48, -0.56], [0.50, -0.52], [0.40, -0.47], [0.20, -0.41],
          [0.13, -0.33], [0.21, -0.25], [0.14, -0.17], [0.24, -0.10], [0.005, -0.10],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        const pedGeo = new THREE.LatheGeometry(pedProf, 64);
        const pp = pedGeo.attributes.position;
        for (let i = 0; i < pp.count; i++) {
          const x = pp.getX(i), z = pp.getZ(i);
          const facet = 1 + 0.028 * Math.cos(Math.atan2(z, x) * 16);
          pp.setXYZ(i, x * facet, pp.getY(i), z * facet);
        }
        pushPaintedGeo(b, pedGeo, (_x, y) => {
          if (Math.abs(y + 0.25) < 0.018) return 0xf2ca68;
          return lerpHex(0xb8d2f0, 0xf6fbff, clamp((y + 0.56) / 0.46, 0, 1));
        }, { matClass: 2, detail: 0 });

        // 2. Watertight Double-Walled Scalloped Cut-Crystal Gondola Dish (`pushThickShell` — zero backface holes!)
        pushThickShell(b, {
          uSegs: 80,
          vSegs: 28,
          pointFn: (u, v, isInner) => {
            const a = u * TAU;
            const ca = Math.cos(a), sa = Math.sin(a);
            const flute = 1 + 0.032 * Math.cos(a * 20);
            const scallop = Math.pow(v, 2.2) * Math.sin(a * 14) * 0.036;
            const prowLift = Math.pow(Math.abs(ca), 2.2) * 0.16 * v;
            const wallOff = isInner ? -0.038 * (0.4 + 0.6 * v) : 0;
            const rBase = Math.sin(v * Math.PI * 0.5) * 0.68 + wallOff;
            const x = ca * Math.max(0.005, rBase * 1.64 * flute);
            const z = sa * Math.max(0.005, rBase * 0.94 * flute);
            const y = -0.12 + (1 - Math.cos(v * Math.PI * 0.5)) * 0.34 + scallop + prowLift + (isInner ? 0.022 * (1 - v) : 0);
            return [x, y, z];
          },
          colorFn: (_x, y, _z, isInner, v) => {
            if (v > 0.94) return 0xf6d88c;
            const uY = clamp((y + 0.12) / 0.40, 0, 1);
            const base = lerpHex(0xbcd6f4, 0xf9fcff, uY);
            return isInner ? lerpHex(base, 0xdceafa, 0.35) : base;
          },
          matClass: 2,
        });

        // 3. Two Curved Caramel-Brûléed Split Banana Halves
        for (const s of [-1, 1]) {
          pushSweptTube(
            b,
            [
              [-0.92, 0.22, s * 0.23],
              [-0.46, 0.06, s * 0.37],
              [0.0, 0.03, s * 0.40],
              [0.46, 0.06, s * 0.37],
              [0.92, 0.22, s * 0.23],
            ],
            (u) => 0.030 + Math.sin(u * Math.PI) * 0.090,
            {
              tubularSegs: 48,
              radialSegs: 16,
              sx: 1.06,
              sy: 0.78,
              color: (u, ang) => {
                const topFace = Math.sin(ang);
                if (topFace > 0.25) {
                  const blister = 0.5 + 0.5 * Math.sin(u * 34) * Math.cos(ang * 6);
                  const torch = smoother(clamp((topFace - 0.25) / 0.65, 0, 1));
                  return lerpHex(0xfbf0c2, lerpHex(0xd88224, 0x7c3612, blister * 0.65), torch * 0.82);
                }
                return lerpHex(0xfaf0c6, 0xe8ce86, clamp(-topFace, 0, 1) * 0.5);
              },
              matClass: 6,
              detail: 0,
            }
          );
        }

        // 4. Three Hand-Scooped Artisanal Gelato Spheres + Glossy Fudge/Coulis Cap + Star-Tipped Chantilly Rosettes!
        const scoops = [
          { x: -0.48, base: 0xf28eac, hi: 0xffd6e4, fleck: 0xc4325e, sauce: 0xb81e42 },
          { x: 0.0, base: 0xf7e6be, hi: 0xfffaf0, fleck: 0x6e4626, sauce: 0x3b1c12 },
          { x: 0.48, base: 0x9cd884, hi: 0xdff6cb, fleck: 0x3e7e2c, sauce: 0x3b1c12 },
        ];
        for (const sc of scoops) {
          const g = new THREE.SphereGeometry(0.315, 56, 38);
          const gp = g.attributes.position;
          for (let i = 0; i < gp.count; i++) {
            const gx = gp.getX(i), gy = gp.getY(i), gz = gp.getZ(i);
            const ang = Math.atan2(gz, gx);
            const rRoll = gy < -0.04 ? 1 + (0.13 + 0.05 * Math.sin(ang * 9)) * clamp((-gy - 0.04) / 0.26, 0, 1) : 1.0;
            const ridge = Math.sin(gx * 34 + gz * 29) * Math.cos(gy * 32) * 0.007;
            gp.setXYZ(i, sc.x + gx * rRoll + ridge, 0.18 + gy * 0.94 + ridge, gz * rRoll);
          }
          pushPaintedGeo(b, g, (px, py, pz) => {
            const fleck = smoother(clamp((Math.sin(px * 52 + pz * 47) * Math.cos(py * 54) - 0.68) / 0.25, 0, 1));
            const c0 = lerpHex(sc.base, sc.hi, clamp((py - 0.04) / 0.36, 0, 1));
            return lerpHex(c0, sc.fleck, fleck * 0.65);
          }, { matClass: 6, detail: 0 });

          for (let d = 0; d < 5; d++) {
            const da = (d / 5) * TAU + sc.x;
            const dripLen = 0.17 + (d % 2) * 0.07;
            pushSweptTube(
              b,
              [
                [sc.x + Math.cos(da) * 0.06, 0.47, Math.sin(da) * 0.06],
                [sc.x + Math.cos(da) * 0.22, 0.40, Math.sin(da) * 0.22],
                [sc.x + Math.cos(da) * 0.31, 0.38 - dripLen, Math.sin(da) * 0.31],
              ],
              (u) => (u > 0.82 ? 0.026 : lerp(0.035, 0.019, u)),
              { tubularSegs: 18, radialSegs: 8, sx: 1.4, sy: 0.55, color: sc.sauce, matClass: 2, detail: 0 }
            );
          }

          /** @type {Array<[number, number, number]>} */
          const swirlPts = [];
          for (let k = 0; k <= 32; k++) {
            const u = k / 32;
            const r = (1 - u) * 0.15;
            const a = u * TAU * 2.6;
            swirlPts.push([sc.x + Math.cos(a) * r, 0.44 + u * 0.19, Math.sin(a) * r]);
          }
          pushSweptTube(b, swirlPts, (u) => lerp(0.056, 0.010, u), {
            tubularSegs: 40,
            radialSegs: 12,
            squareness: 0.20,
            color: (u, ang) => lerpHex(0xf6ecda, 0xfffdf8, clamp(u * 0.6 + 0.4 * Math.cos(ang * 4), 0, 1)),
            matClass: 6,
            detail: 0,
          });
        }

        // 5. Striped Chocolate-Wafer Pirouettes, Toasted Almond Slivers & Glossy Stemmed Cherry
        for (const [wx, wz, rx, rz] of [[-0.22, -0.15, -0.30, -0.42], [0.25, -0.14, -0.26, 0.46]]) {
          pushSweptTube(
            b,
            [
              [wx, 0.30, wz],
              [wx - Math.sin(rz) * 0.26, 0.58, wz - Math.sin(rx) * 0.18],
              [wx - Math.sin(rz) * 0.52, 0.85, wz - Math.sin(rx) * 0.35],
            ],
            () => 0.036,
            {
              tubularSegs: 28,
              radialSegs: 14,
              color: (u, ang) => {
                const band = smoother(clamp((Math.sin(u * TAU * 4.5 + ang * 2) - 0.25) / 0.3, 0, 1));
                return lerpHex(0xe4b46e, 0x4a2212, band);
              },
              matClass: 6,
              detail: 0,
            }
          );
        }

        for (let al = 0; al < 9; al++) {
          const a = (al / 9) * TAU;
          pushCuppedPetal(b, {
            length: 0.11, width: 0.054, cup: 0.008, curl: 0.012,
            baseColor: 0xc4863c, tipColor: 0xf8e6bc,
            pos: [(al % 3 - 1) * 0.46 + Math.cos(a) * 0.16, 0.46, Math.sin(a) * 0.16],
            rotY: -a, pitch: 0.65, uSegs: 8, vSegs: 6,
          });
        }

        const chGeo = new THREE.SphereGeometry(0.086, 32, 24);
        const cp = chGeo.attributes.position;
        for (let i = 0; i < cp.count; i++) {
          const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
          const dimple = y > 0.04 ? -Math.exp(-(x * x + z * z) * 420) * 0.026 : 0;
          cp.setXYZ(i, x * 1.06, 0.68 + y * 0.94 + dimple, z * 1.06);
        }
        pushPaintedGeo(b, chGeo, (_x, y) => lerpHex(0x8c0e22, 0xe4203c, clamp((y - 0.59) / 0.16, 0, 1)), { matClass: 2, detail: 0 });
        b.gball(0xffffff, 2.0, 0.017, 1, -0.030, 0.72, 0.060);
        pushSweptTube(
          b,
          [[0, 0.74, 0], [0.05, 0.88, 0.04], [0.15, 0.98, 0.09]],
          (u) => lerp(0.010, 0.006, u),
          { tubularSegs: 16, radialSegs: 6, color: 0x6c1420, matClass: 6, detail: 0 }
        );
      } else {
        // War Twin: Clean Sculpted Gimbaled Parabolic Cryo-Telemetry Dish & 3 Vacuum Core Emitters (`detail: 0`)!
        const baseProf = [
          [0.005, -0.56], [0.54, -0.56], [0.56, -0.48], [0.42, -0.43], [0.24, -0.35], [0.22, -0.12], [0.005, -0.12],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(b, new THREE.LatheGeometry(baseProf, 56), (_x, y) => lerpHex(0x1c2532, 0x3c4d64, clamp((y + 0.56) / 0.44, 0, 1)), { matClass: 1, detail: 0 });

        for (const s of [-1, 1]) {
          pushSweptTube(
            b,
            [[s * 0.20, -0.34, 0], [s * 0.58, -0.22, 0], [s * 0.66, 0.04, 0]],
            () => 0.038,
            { tubularSegs: 18, radialSegs: 8, squareness: 0.22, color: 0x4e627e, matClass: 1, detail: 0 }
          );
          pushSweptTube(
            b,
            [[s * 0.16, -0.42, 0.14], [s * 0.46, -0.26, 0.34], [s * 0.48, 0.06, 0.22]],
            () => 0.018,
            { tubularSegs: 22, radialSegs: 8, color: (u) => (Math.sin(u * 42) > 0 ? 0x6c84a2 : 0x2a3646), matClass: 1, detail: 0 }
          );
        }

        // Double-walled Parabolic Dish (`pushThickShell`)
        pushThickShell(b, {
          uSegs: 72,
          vSegs: 24,
          pointFn: (u, v, isInner) => {
            const a = u * TAU;
            const rib = !isInner && Math.cos(a * 16) > 0.72 ? 1.028 : 1.0;
            const rBase = Math.sin(v * Math.PI * 0.5) * 0.70 + (isInner ? -0.032 : 0);
            return [
              Math.cos(a) * Math.max(0.005, rBase * 1.62 * rib),
              -0.12 + (1 - Math.cos(v * Math.PI * 0.5)) * 0.32 + (isInner ? 0.02 * (1 - v) : 0),
              Math.sin(a) * Math.max(0.005, rBase * 0.94 * rib),
            ];
          },
          colorFn: (_x, _y, _z, isInner, v) => (v > 0.93 ? 0x8aa4c2 : isInner ? 0x36465c : 0x243040),
          matClass: 1,
        });

        setMatClass(1); setDetail(0);
        for (const sx of [-0.48, 0, 0.48]) {
          b.cyl(0x263242, 0.26, 0.29, 0.16, 32, sx, 0.10, 0);
          for (let f = 0; f < 4; f++) {
            b.torus(0x5c7492, 0.27, 0.011, sx, 0.04 + f * 0.042, 0, Math.PI / 2, 0, 0, 32);
          }
          setMatClass(2);
          b.cyl(0x6e98be, 0.18, 0.18, 0.24, 32, sx, 0.29, 0);
          setMatClass(1);
          b.cyl(0x4e6480, 0.21, 0.20, 0.04, 32, sx, 0.42, 0);
          b.gball(0xff78dc, 2.1, 0.11, 2, sx, 0.30, 0, 0.9, 1.35, 0.9);
          b.gball(0xffe8fa, 2.4, 0.05, 1, sx, 0.31, 0);
        }
        b.cyl(0x68809e, 0.018, 0.040, 0.62, 16, 0, 0.72, 0);
        setMatClass(-1);
        b.torus(0x72d8ff, 0.12, 0.009, 0, 0.68, 0, Math.PI / 2, 0, 0, 28);
        b.torus(0xff78dc, 0.08, 0.008, 0, 0.84, 0, Math.PI / 2, 0, 0, 28);
        b.gball(0x72d8ff, 2.35, 0.050, 2, 0, 1.04, 0);
      }
    }));

    // 36 3D 6-Pointed Dendritic Frost / Sugar Crystals tumbling, suspending & reversing upward!
    /** @type {Array<{ grp: THREE.Group, x0: number, y0: number, z0: number, spd: number, ph: number }>} */
    const flakes = [];
    let seed = 913;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 36; i++) {
      const x0 = (rnd() - 0.5) * 2.8;
      const y0 = -0.85 + rnd() * 2.3;
      const z0 = (rnd() - 0.5) * 1.9;
      const sz = 0.030 + rnd() * 0.025;
      const fl = piece((b) => {
        const col = war
          ? (i % 3 === 0 ? 0x72d8ff : 0xff78dc)
          : (i % 4 === 0 ? 0xffe4b0 : 0xf4f8ff);
        pushFrostCrystal(b, 0, 0, 0, sz, col, war ? 1.85 : 1.65);
      }, false);
      root.add(fl);
      flakes.push({ grp: fl, x0, y0, z0, spd: 0.24 + rnd() * 0.22, ph: rnd() * TAU });
    }

    /** @type {THREE.Group[]} */
    const drops = [];
    for (let i = 0; i < 12; i++) {
      const dr = piece((b) => {
        const col = war ? (i % 2 ? 0xff78dc : 0x72d8ff) : (i % 3 === 0 ? 0xe84874 : 0xf6b84c);
        pushSweptTube(
          b,
          [[0, -0.05, 0], [0, 0.0, 0], [0, 0.06, 0]],
          (u) => (0.008 + Math.sin(u * Math.PI) * 0.017) * (1 - u * 0.35),
          { tubularSegs: 10, radialSegs: 6, color: col, glow: 1.75 }
        );
      }, false);
      spinGrp.add(dr);
      drops.push(dr);
    }

    const snowOffset = (t) => {
      const dt = 0.05;
      let y = 0;
      const steps = Math.min(260, Math.max(0, Math.floor(t / dt)));
      for (let s = 0; s < steps; s++) {
        const ts = s * dt;
        const rev = smoother(clamp((ts - 3.6) / 2.8, 0, 1));
        y += lerp(-0.32, 0.44, rev) * dt;
      }
      return y;
    };

    const applyAnim = (t) => {
      spinGrp.rotation.y = -0.18 + Math.sin(t * 0.26) * 0.22;
      tiltGrp.position.y = Math.sin(t * 0.7) * 0.018;
      const yFlow = snowOffset(t);
      const revK = smoother(clamp((t - 4.4) / 2.6, 0, 1));

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const py = ((f.y0 + yFlow * (0.75 + 0.5 * f.spd)) % 2.5 + 2.5) % 2.5 - 1.05;
        f.grp.position.set(
          f.x0 + Math.sin(t * 0.75 + f.ph) * 0.08,
          py,
          f.z0 + Math.cos(t * 0.68 + f.ph) * 0.08
        );
        f.grp.rotation.set(t * 0.55 + f.ph, t * 0.72, f.ph * 0.5);
      }

      for (let i = 0; i < drops.length; i++) {
        const a = (i / 12) * TAU + 0.25;
        const rise = revK * (((t * 0.26 + i * 0.11) % 1));
        drops[i].visible = revK > 0.04;
        drops[i].position.set(
          Math.cos(a) * (0.52 - rise * 0.14),
          0.22 + rise * 1.15,
          Math.sin(a) * 0.30
        );
        drops[i].scale.set(1 - rise * 0.55, 1 + rise * 0.45, 1 - rise * 0.55);
      }
    };

    applyAnim(0);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applyAnim(t); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}

/**
 *Deterministic 3D Voronoi reticulated-giraffe coat pattern (`secondDist - bestDist` polygon channels).
 */
const _GIRAFFE_SEEDS = (() => {
  /** @type {Array<[number, number, number]>} */
  const pts = [];
  let s = 1337;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  // Body & neck seed lattice in `(uScaled, cosAng, sinAng)` cylindrical feature space
  for (let iu = 0; iu < 26; iu++) {
    const ringN = iu < 9 ? 9 : 7;
    for (let ir = 0; ir < ringN; ir++) {
      const a = ((ir + (iu % 2) * 0.5 + (rnd() - 0.5) * 0.36) / ringN) * TAU;
      const uPos = iu * 0.52 + (rnd() - 0.5) * 0.20;
      pts.push([uPos, Math.cos(a), Math.sin(a)]);
    }
  }
  return pts;
})();

/**
 * Evaluate reticulated giraffe patch factor (`0 = cream lattice channel`, `1 = rich chestnut-caramel polygon center`).
 * @param {number} uCoord
 * @param {number} ca
 * @param {number} sa
 */
function giraffePatchFactor(uCoord, ca, sa) {
  let d1 = 99, d2 = 99;
  for (let k = 0; k < _GIRAFFE_SEEDS.length; k++) {
    const p = _GIRAFFE_SEEDS[k];
    const du = uCoord - p[0];
    if (Math.abs(du) > 1.35) continue;
    const dc = ca - p[1], ds = sa - p[2];
    const d = Math.sqrt(du * du + (dc * dc + ds * ds) * 0.52);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  const channel = d2 - d1;
  return smoother(clamp((channel - 0.055) / 0.095, 0, 1));
}

/**
 * Helper: Unified 96x44 Anatomically Proportioned Continuous-Skin Giraffe (compact steeply-sloped trunk, tall thoracic withers,
 * tucked-up flank, deep brisket, and towering slender S-curved neck — ZERO neck-to-body seam!) + Live Standing Dorsal Mane!
 * @param {THREE.Material} mat
 */
function createSeamlessGiraffeSkin(mat) {
  const axialSegs = 96;
  const radialSegs = 44;
  const cols = radialSegs + 1;
  const vCount = (axialSegs + 1) * cols;
  const pos = new Float32Array(vCount * 3);
  const nrm = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const fx = new Float32Array(vCount * 4);
  const cosLut = new Float32Array(cols);
  const sinLut = new Float32Array(cols);
  for (let j = 0; j <= radialSegs; j++) {
    const ang = (j / radialSegs) * TAU;
    cosLut[j] = Math.cos(ang);
    sinLut[j] = Math.sin(ang);
  }
  const rxTab = new Float32Array(axialSegs + 1);
  const ryTopTab = new Float32Array(axialSegs + 1);
  const ryBotTab = new Float32Array(axialSegs + 1);
  const brisketTab = new Float32Array(axialSegs + 1);
  const indices = [];
  const tid = 0 + 32 * 6;

  for (let i = 0; i <= axialSegs; i++) {
    const u = i / axialSegs;
    let rx = 0.06, ryTop = 0.07, ryBot = 0.07, bK = 0;
    if (u < 0.05) {
      const k = smoother(u / 0.05);
      rx = 0.008 + k * 0.175;
      ryTop = 0.008 + k * 0.165;
      ryBot = 0.008 + k * 0.155;
    } else if (u < 0.36) {
      const bu = (u - 0.05) / 0.31;
      const withers = Math.exp(-(((bu - 0.74) / 0.32) ** 2));
      bK = Math.exp(-(((bu - 0.68) / 0.30) ** 2));
      const flankTuck = Math.exp(-(((bu - 0.22) / 0.22) ** 2));
      rx = lerp(0.182, 0.148, bu) + bK * 0.044;
      ryTop = lerp(0.168, 0.172, bu) + withers * 0.095;
      ryBot = lerp(0.158, 0.152, bu) + bK * 0.132 - flankTuck * 0.036;
    } else {
      const nu = (u - 0.36) / 0.64;
      const ease = Math.pow(nu, 0.74);
      rx = lerp(0.148, 0.055, ease);
      ryTop = lerp(0.178, 0.068, ease);
      ryBot = lerp(0.155, 0.062, ease);
    }
    if (i === axialSegs) { rx *= 0.22; ryTop *= 0.22; ryBot *= 0.22; bK *= 0.22; }
    rxTab[i] = rx; ryTopTab[i] = ryTop; ryBotTab[i] = ryBot; brisketTab[i] = bK;

    // Patch scale shrinks naturally as we climb from the shoulders (`u=0.25`) up to the poll (`u=1.0`)
    const uCoord = u < 0.34 ? u * 9.5 : 3.23 + Math.pow((u - 0.34) / 0.66, 1.18) * 9.2;
    for (let j = 0; j <= radialSegs; j++) {
      const sa = sinLut[j];
      const ca = cosLut[j];
      const idx = i * cols + j;

      const creamBase = lerpHex(0xfbe5b2, 0xfff7e4, clamp((-sa + 0.6) * 0.65, 0, 1));
      // Cream underbelly & throat latch fade cleanly into reticulated polygons on flanks & neck
      const bellyMask = u < 0.36
        ? smoother(clamp((sa + 0.52) / 0.38, 0, 1))
        : smoother(clamp((sa + 0.78) / 0.28, 0, 1));
      const pollFade = 1 - smoother(clamp((u - 0.92) / 0.08, 0, 1)) * 0.65;
      const rumpCapFade = smoother(clamp(u / 0.04, 0, 1));
      const pK = giraffePatchFactor(uCoord, ca, sa) * bellyMask * pollFade * rumpCapFade;

      const patchShade = lerpHex(0xd47826, 0x9c4612, clamp((pK - 0.35) * 0.95 + (sa * 0.22), 0, 1));
      const hex = lerpHex(creamBase, patchShade, pK * 0.90);
      _c.setHex(hex);
      col[idx * 3] = _c.r; col[idx * 3 + 1] = _c.g; col[idx * 3 + 2] = _c.b;
      fx[idx * 4] = u; fx[idx * 4 + 1] = j / radialSegs; fx[idx * 4 + 2] = tid; fx[idx * 4 + 3] = 0;
    }
  }

  for (let i = 0; i < axialSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const nrmAttr = new THREE.BufferAttribute(nrm, 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', nrmAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // Continuous Standing Dorsal Mane (`22` overlapping slanted caramel-and-cream brush tufts riding along the neck crest!)
  const mTufts = 22;
  /** @type {THREE.Vector3[]} */
  const spinePts = Array.from({ length: 7 }, () => new THREE.Vector3());
  const cTmp = new THREE.Vector3(), tTmp = new THREE.Vector3(), nTmp = new THREE.Vector3(), bTmp = new THREE.Vector3(), upV = new THREE.Vector3();

  /**
   * Zero-allocation cubic Catmull-Rom sampler on `spinePts` (`length = 7`).
   * @param {number} u
   */
  const sampleSpine = (u) => {
    const nSeg = 6;
    const f = clamp(u, 0, 1) * nSeg;
    const seg = Math.min(nSeg - 1, Math.floor(f));
    const t = f - seg;
    const t2 = t * t, t3 = t2 * t;
    const p1 = spinePts[seg], p2 = spinePts[seg + 1];
    const p0x = seg > 0 ? spinePts[seg - 1].x : 2 * p1.x - p2.x;
    const p0y = seg > 0 ? spinePts[seg - 1].y : 2 * p1.y - p2.y;
    const p0z = seg > 0 ? spinePts[seg - 1].z : 2 * p1.z - p2.z;
    const p3x = seg + 2 < 7 ? spinePts[seg + 2].x : 2 * p2.x - p1.x;
    const p3y = seg + 2 < 7 ? spinePts[seg + 2].y : 2 * p2.y - p1.y;
    const p3z = seg + 2 < 7 ? spinePts[seg + 2].z : 2 * p2.z - p1.z;

    const c0 = -0.5 * t3 + t2 - 0.5 * t;
    const c1 = 1.5 * t3 - 2.5 * t2 + 1.0;
    const c2 = -1.5 * t3 + 2.0 * t2 + 0.5 * t;
    const c3 = 0.5 * t3 - 0.5 * t2;
    cTmp.set(
      c0 * p0x + c1 * p1.x + c2 * p2.x + c3 * p3x,
      c0 * p0y + c1 * p1.y + c2 * p2.y + c3 * p3y,
      c0 * p0z + c1 * p1.z + c2 * p2.z + c3 * p3z
    );

    const d0 = -1.5 * t2 + 2.0 * t - 0.5;
    const d1 = 4.5 * t2 - 5.0 * t;
    const d2 = -4.5 * t2 + 4.0 * t + 0.5;
    const d3 = 1.5 * t2 - t;
    tTmp.set(
      d0 * p0x + d1 * p1.x + d2 * p2.x + d3 * p3x,
      d0 * p0y + d1 * p1.y + d2 * p2.y + d3 * p3y,
      d0 * p0z + d1 * p1.z + d2 * p2.z + d3 * p3z
    ).normalize();
  };

  /**
   * @param {number} kneelK
   * @param {number} strideNod
   * @param {number} swayX
   * @param {number} breath
   * @param {THREE.Group[]} [maneNodes]
   */
  const updatePose = (kneelK, strideNod, swayX, breath, maneNodes) => {
    // True Giraffe Spine (`z = -0.42` muscular croup -> steep 32-deg climb to `+0.16` tall thoracic withers -> towering S-curved neck!)
    spinePts[0].set(0, 0.11, -0.42);
    spinePts[1].set(swayX * 0.10, 0.19 + breath * 0.008, -0.16);
    spinePts[2].set(swayX * 0.22, 0.32 + breath * 0.011, 0.15);
    spinePts[3].set(swayX * 0.38, lerp(0.64, 0.58, kneelK), lerp(0.28, 0.36, kneelK));
    spinePts[4].set(swayX * 0.62, lerp(1.04, 0.90, kneelK) + strideNod * 0.35, lerp(0.39, 0.58, kneelK));
    spinePts[5].set(swayX * 0.84, lerp(1.44, 1.18, kneelK) + strideNod * 0.70, lerp(0.47, 0.78, kneelK));
    spinePts[6].set(swayX, lerp(1.75, 1.38, kneelK) + strideNod, lerp(0.54, 0.96, kneelK));

    upV.set(1, 0, 0);

    for (let i = 0; i <= axialSegs; i++) {
      const u = i / axialSegs;
      sampleSpine(u);
      nTmp.crossVectors(tTmp, upV).normalize();
      bTmp.crossVectors(nTmp, tTmp).normalize();

      const bK = brisketTab[i];
      const rx = rxTab[i] + breath * 0.010 * bK;
      const ryTop = ryTopTab[i];
      const ryBot = ryBotTab[i] + breath * 0.012 * bK;
      const invRx = 1 / Math.max(0.004, rx);
      const invRyTop = 1 / Math.max(0.004, ryTop);
      const invRyBot = 1 / Math.max(0.004, ryBot);

      for (let j = 0; j <= radialSegs; j++) {
        const ca = cosLut[j], sa = sinLut[j];
        const ry = sa >= 0 ? ryTop : ryBot;
        const invRy = sa >= 0 ? invRyTop : invRyBot;
        const lx = ca * rx;
        const ly = sa * ry;
        const idx3 = (i * cols + j) * 3;
        pos[idx3] = cTmp.x + bTmp.x * lx + nTmp.x * ly;
        pos[idx3 + 1] = cTmp.y + bTmp.y * lx + nTmp.y * ly;
        pos[idx3 + 2] = cTmp.z + bTmp.z * lx + nTmp.z * ly;

        if (i === 0) {
          nrm[idx3] = -tTmp.x; nrm[idx3 + 1] = -tTmp.y; nrm[idx3 + 2] = -tTmp.z;
        } else {
          const rbx = ca * invRx, rny = sa * invRy;
          const nx = bTmp.x * rbx + nTmp.x * rny;
          const ny = bTmp.y * rbx + nTmp.y * rny;
          const nz = bTmp.z * rbx + nTmp.z * rny;
          const nl = Math.hypot(nx, ny, nz) || 1;
          nrm[idx3] = nx / nl; nrm[idx3 + 1] = ny / nl; nrm[idx3 + 2] = nz / nl;
        }
      }
    }
    posAttr.needsUpdate = true;
    nrmAttr.needsUpdate = true;

    if (maneNodes && maneNodes.length === mTufts) {
      for (let m = 0; m < mTufts; m++) {
        const mu = m / (mTufts - 1);
        const u = lerp(0.28, 0.97, mu);
        sampleSpine(u);
        nTmp.crossVectors(tTmp, upV).normalize();
        const nu = clamp((u - 0.36) / 0.64, 0, 1);
        const backR = u < 0.36 ? 0.21 : lerp(0.168, 0.062, Math.pow(nu, 0.74));
        const nd = maneNodes[m];
        nd.position.set(
          cTmp.x + nTmp.x * (backR - 0.012),
          cTmp.y + nTmp.y * (backR - 0.012),
          cTmp.z + nTmp.z * (backR - 0.012)
        );
        nd.rotation.x = Math.atan2(-nTmp.z, nTmp.y);
      }
    }

    return spinePts;
  };

  return { mesh, geo, mTufts, updatePose };
}

/**
 * Scene 2 of 'break': Anatomically Proportioned Continuous-Skin Giraffe -> Tall 4-Legged Truss Broadcaster Kneeling ('sugar_giraffe')
 * @param {0 | 1} [layerOverride]
 */
export function buildSugarGiraffePiece(layerOverride) {
  const prevIdx = Theme.idx, prevName = Theme.name;
  const war = (layerOverride ?? Theme.idx) === 1;
  Theme.idx = war ? 1 : 0;
  Theme.name = war ? 'horror' : 'cozy';

  const mat = studioCleanMat(war, { rim: 0.24 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group();
  /** @type {Array<{ dispose: () => void }>} */
  const disposables = [mat, glowMat];

  /** @param {(b: Builder) => void} fn */
  const piece = (fn, shadow = true) => {
    const b = new Builder();
    b.ao = war ? 0.18 : 0.10;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 0.92 : 1.35);
    setDetail(0);

    const abyssal = createAbyssalPlane(-1.04);
    root.add(abyssal.mesh);
    disposables.push(abyssal);

    const stage = new THREE.Group();
    stage.rotation.y = -0.58;
    root.add(stage);

    const rippleGrp = new THREE.Group();
    rippleGrp.position.y = -1.032;
    stage.add(rippleGrp);
    /** @type {Array<{ grp: THREE.Group, x0: number, z0: number, born: number, active: boolean }>} */
    const ripples = [];
    for (let i = 0; i < 16; i++) {
      const rp = piece((b) => {
        const c1 = war ? 0xff78dc : 0xffe49e;
        const c2 = war ? 0x72d8ff : 0xf4a848;
        pushSweptTube(
          b,
          Array.from({ length: 32 }, (_, k) => [Math.cos((k / 32) * TAU), 0, Math.sin((k / 32) * TAU)]),
          () => 0.0095,
          { closed: true, tubularSegs: 44, radialSegs: 6, color: c1, glow: 1.75 }
        );
        pushSweptTube(
          b,
          Array.from({ length: 24 }, (_, k) => [Math.cos((k / 24) * TAU) * 0.62, 0, Math.sin((k / 24) * TAU) * 0.62]),
          () => 0.0068,
          { closed: true, tubularSegs: 34, radialSegs: 6, color: c2, glow: 1.35 }
        );
      }, false);
      rp.visible = false;
      rippleGrp.add(rp);
      ripples.push({ grp: rp, x0: 0, z0: 0, born: -99, active: false });
    }

    const bodyGrp = new THREE.Group();
    stage.add(bodyGrp);

    /** @type {ReturnType<typeof createSeamlessGiraffeSkin> | null} */
    let giraffeSkin = null;
    /** @type {THREE.Group[]} */
    const maneNodes = [];
    /** @type {ReturnType<typeof createDeformableTube> | null} */
    let tailTube = null;
    /** @type {THREE.Group | null} */
    let tailTuft = null;
    /** @type {Array<ReturnType<typeof createDeformableTube>>} */
    const warNeckRails = [];
    /** @type {ReturnType<typeof createDeformableTube> | null} */
    let warCoreTube = null;

    if (!war) {
      giraffeSkin = createSeamlessGiraffeSkin(mat);
      bodyGrp.add(giraffeSkin.mesh);
      disposables.push(giraffeSkin.geo);

      for (let m = 0; m < giraffeSkin.mTufts; m++) {
        const mu = m / (giraffeSkin.mTufts - 1);
        const h = lerp(0.065, 0.042, mu) * Math.sin(clamp(mu * 6, 0, 1) * Math.PI * 0.5);
        const mg = piece((b) => {
          pushSweptTube(
            b,
            [[0, -0.01, 0], [0, h * 0.65, -0.012], [0, h, -0.024]],
            (u) => lerp(0.022, 0.008, u) * (1 - mu * 0.3),
            {
              tubularSegs: 6, radialSegs: 6, sx: 0.55, sy: 1.35,
              color: (u) => lerpHex(m % 2 ? 0xa84a14 : 0xdc822c, m % 3 === 0 ? 0xffc8d8 : 0xfff4d6, u),
              matClass: 6, detail: 0,
            }
          );
        });
        bodyGrp.add(mg);
        maneNodes.push(mg);
      }

      tailTube = createDeformableTube(mat, {
        tubularSegs: 24,
        radialSegs: 8,
        radiusFn: (u) => lerp(0.020, 0.009, u),
        colorFn: (u) => lerpHex(0xe8b068, 0xb85e1c, u),
        matClass: 6,
        detail: 0,
      });
      bodyGrp.add(tailTube.mesh);
      disposables.push(tailTube.geo);

      tailTuft = piece((b) => {
        setMatClass(6); setDetail(0);
        pushSweptTube(
          b,
          [[0, 0, 0], [0, -0.09, -0.015], [0, -0.18, -0.005]],
          (u) => Math.sin(Math.pow(u, 0.68) * Math.PI) * 0.028 + 0.004,
          { tubularSegs: 12, radialSegs: 10, color: (u) => lerpHex(0x8e3c12, 0xffacc8, Math.pow(u, 1.4)), matClass: 6, detail: 0 }
        );
        setMatClass(-1);
      });
      bodyGrp.add(tailTuft);
    } else {
      // High-Detail Architectural War Broadcaster Chassis (layered sloped armor, heat-sink louvers, twin withers capacitors, brass manifolds & catwalks!)
      bodyGrp.add(piece((b) => {
        const hullGeo = new THREE.BoxGeometry(0.44, 0.42, 0.80, 20, 14, 24);
        const hp = hullGeo.attributes.position;
        for (let i = 0; i < hp.count; i++) {
          const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
          const uz = (z + 0.40) / 0.80;
          const slopeY = lerp(0.08, 0.30, uz) + (y > 0 ? uz * 0.13 : (1 - uz) * 0.07);
          const taper = y > 0 ? 0.78 : 0.96;
          hp.setXYZ(i, x * taper, y * 0.88 + slopeY, z - 0.05);
        }
        pushPaintedGeo(b, hullGeo, (x, y, z) => {
          const louver = Math.abs(x) > 0.16 && z > -0.26 && z < 0.16 && Math.sin(z * 68) > 0.25;
          if (louver) return 0x141b24;
          return y > 0.30 ? 0x5f7898 : y < 0.06 ? 0x222c3b : 0x38485e;
        }, { matClass: 1, detail: 0 });

        setMatClass(1); setDetail(0);
        // Beveled Reactive Cheek-Armor Plates + Brass/Copper Coolant Manifolds + Stenciled Hazard Bars!
        for (const s of [-1, 1]) {
          b.cbox(0x4a5f7a, 0.055, 0.22, 0.34, s * 0.225, 0.24, 0.12, 0.015, -0.24, 0, -s * 0.12);
          b.cbox(0x283446, 0.068, 0.16, 0.68, s * 0.215, 0.08, -0.05, 0.018);
          b.cbox(0xe2a232, 0.022, 0.036, 0.20, s * 0.252, 0.25, 0.14, 0.004, -0.24, 0, 0);
          // Side maintenance handrail
          pushSweptTube(
            b,
            [[s * 0.22, 0.34, -0.26], [s * 0.26, 0.36, -0.22], [s * 0.26, 0.44, 0.18], [s * 0.20, 0.42, 0.24]],
            () => 0.0085,
            { tubularSegs: 16, radialSegs: 6, color: 0x8ea8c6, matClass: 1, detail: 0 }
          );
          // Copper waveguide / coolant pipe curving from rear drum to front withers socket!
          pushSweptTube(
            b,
            [[s * 0.16, 0.20, -0.36], [s * 0.24, 0.16, -0.10], [s * 0.21, 0.30, 0.18]],
            () => 0.016,
            { tubularSegs: 18, radialSegs: 8, color: 0xc88844, matClass: 1, detail: 0 }
          );
        }

        // Twin Dorsal Signal-Capacitor Drums on the High Thoracic Pylon + Aft Reactor Core Drum!
        for (const s of [-1, 1]) {
          b.cyl(0x526884, 0.072, 0.072, 0.22, 20, s * 0.095, 0.46, 0.04, 0.32, 0, 0);
          b.torus(0xb8863c, 0.074, 0.009, s * 0.095, 0.49, 0.05, Math.PI / 2 + 0.32, 0, 0, 20);
        }
        b.cyl(0x465a74, 0.155, 0.155, 0.40, 28, 0, 0.19, -0.38, 0, 0, Math.PI / 2);
        b.cyl(0x232e3e, 0.115, 0.115, 0.43, 24, 0, 0.19, -0.38, 0, 0, Math.PI / 2);
        // Front Pectus Spotlight / Sensor Grille
        b.cbox(0x566e8c, 0.24, 0.18, 0.12, 0, 0.20, 0.33, 0.02, -0.25, 0, 0);
        setMatClass(-1);

        for (const s of [-1, 1]) {
          b.gbox(0xff78dc, 1.90, 0.016, 0.022, 0.46, s * 0.252, 0.16, -0.04, -0.26, 0, 0);
          b.gball(0x72d8ff, 2.05, 0.020, 1, s * 0.095, 0.56, 0.07);
        }
        b.torus(0x72d8ff, 0.158, 0.010, 0, 0.19, -0.38, 0, Math.PI / 2, 0, 28);
        b.gbox(0xffa43e, 1.85, 0.12, 0.028, 0.02, 0, 0.19, 0.39, -0.25, 0, 0);
      }));

      // 4-Rail Open Lattice-Truss Neck Mast (`4` corner longerons + glowing central fiber-optic core conduit!)
      for (let r = 0; r < 4; r++) {
        const rail = createDeformableTube(mat, {
          tubularSegs: 40,
          radialSegs: 7,
          radiusFn: (u) => lerp(0.022, 0.012, Math.pow(u, 0.75)),
          colorFn: (u) => (Math.sin(u * 48) > 0.5 ? 0x88a2c0 : 0x4c627e),
          matClass: 1,
          detail: 0,
          upHint: [0, 0, -1],
        });
        bodyGrp.add(rail.mesh);
        disposables.push(rail.geo);
        warNeckRails.push(rail);
      }

      warCoreTube = createDeformableTube(mat, {
        tubularSegs: 36,
        radialSegs: 8,
        radiusFn: (u) => lerp(0.032, 0.016, u) * (1 + 0.18 * Math.sin(u * 56)),
        colorFn: (u) => (Math.sin(u * 56) > 0 ? 0xff78dc : 0x72d8ff),
        glow: 1.75,
        upHint: [0, 0, -1],
      });
      bodyGrp.add(warCoreTube.mesh);
      disposables.push(warCoreTube.geo);

      // Swaying Armored Counterweight Tail Cable + Finned Plumb-Bob Damper (mechanical twin of the Giraffe tail!)
      tailTube = createDeformableTube(mat, {
        tubularSegs: 22,
        radialSegs: 8,
        radiusFn: (u) => lerp(0.020, 0.012, u),
        colorFn: (u) => (Math.sin(u * 40) > 0 ? 0x526884 : 0x263140),
        matClass: 1,
        detail: 0,
      });
      bodyGrp.add(tailTube.mesh);
      disposables.push(tailTube.geo);

      tailTuft = piece((b) => {
        setMatClass(1); setDetail(0);
        b.cyl(0x5c7492, 0.026, 0.036, 0.11, 14, 0, -0.055, 0);
        for (let f = 0; f < 4; f++) {
          const fa = (f / 4) * TAU;
          b.cbox(0x88a2c0, 0.010, 0.09, 0.036, Math.sin(fa) * 0.032, -0.055, Math.cos(fa) * 0.032, 0.002, 0, fa, 0);
        }
        setMatClass(-1);
        b.gball(0xff78dc, 2.0, 0.018, 1, 0, -0.125, 0);
      });
      bodyGrp.add(tailTuft);
    }

    // 10 Articulated Lattice Bulkhead Collars with Diagonal X-Gussets & Dorsal Radiator Cooling Vanes!
    /** @type {THREE.Group[]} */
    const neckRings = [];
    if (war) {
      for (let m = 0; m < 10; m++) {
        const mu = (m + 0.5) / 10;
        const hw = lerp(0.082, 0.038, Math.pow(mu, 0.74));
        const hd = lerp(0.098, 0.046, Math.pow(mu, 0.74));
        const vaneH = lerp(0.072, 0.038, mu);
        const rg = piece((b) => {
          setMatClass(1); setDetail(0);
          // Rectangular truss bulkhead collar
          b.cbox(0x748ea8, hw * 2.2, 0.018, 0.020, 0, 0, hd, 0.004);
          b.cbox(0x748ea8, hw * 2.2, 0.018, 0.020, 0, 0, -hd, 0.004);
          b.cbox(0x748ea8, 0.020, 0.018, hd * 2.2, hw, 0, 0, 0.004);
          b.cbox(0x748ea8, 0.020, 0.018, hd * 2.2, -hw, 0, 0, 0.004);
          // Diagonal X-brace cross-gusset inside frame
          b.cbox(0x4c627e, hw * 2.4, 0.012, 0.012, 0, 0, 0, 0.002, 0, 0.72, 0);
          b.cbox(0x4c627e, hw * 2.4, 0.012, 0.012, 0, 0, 0, 0.002, 0, -0.72, 0);
          // Dorsal radiator cooling fin (echoes the Giraffe's standing mane along the back crest!)
          b.tbox(0x5c7492, 0.016, vaneH, 0.055, 0.65, 0.55, 0, vaneH * 0.35, -hd - 0.028, -0.45, 0, 0);
          setMatClass(-1);
          if (m % 2 === 0) {
            b.gball(0x72d8ff, 1.90, 0.011, 1, 0, vaneH * 0.68, -hd - 0.048);
          }
        });
        bodyGrp.add(rg);
        neckRings.push(rg);
      }
    }

    // Refined Aristocratic Giraffe Skull / Multi-Optic Gimbal Broadcast Head!
    const headGrp = new THREE.Group();
    bodyGrp.add(headGrp);
    /** @type {THREE.Group[]} */
    const ears = [];
    /** @type {THREE.Group[]} */
    const shutters = [];

    headGrp.add(piece((b) => {
      if (!war) {
        const skGeo = new THREE.SphereGeometry(0.112, 60, 42);
        const sp = skGeo.attributes.position;
        for (let i = 0; i < sp.count; i++) {
          const ux = sp.getX(i) / 0.112, uy = sp.getY(i) / 0.112, uz = sp.getZ(i) / 0.112;
          const snoutTaperX = uz > -0.1 ? lerp(1.0, 0.46, Math.pow(clamp((uz + 0.1) / 1.1, 0, 1), 0.85)) : 0.92;
          const snoutTaperY = uz > 0.0 ? lerp(0.92, 0.50, clamp(uz, 0, 1)) : 0.92;
          const browArch = Math.abs(ux) > 0.48 && uy > 0.12 && uz > -0.18 && uz < 0.34 ? 0.018 : 0;
          const medianBoss = Math.abs(ux) < 0.28 && uy > 0.55 && uz > 0.05 && uz < 0.48
            ? 0.014 * (1 - (ux / 0.28) ** 2) * Math.sin(((uz - 0.05) / 0.43) * Math.PI)
            : 0;
          const dishDrop = uz > 0.15 ? -0.048 * Math.pow(uz - 0.15, 1.15) : 0;
          sp.setXYZ(
            i,
            sp.getX(i) * 0.82 * snoutTaperX + Math.sign(ux) * browArch * 0.65,
            sp.getY(i) * snoutTaperY + browArch * 0.5 + medianBoss + dishDrop + 0.012,
            sp.getZ(i) * 1.62 + 0.085
          );
        }
        pushPaintedGeo(b, skGeo, (x, y, z) => {
          if (z > 0.19) return lerpHex(0xf6cf88, 0xd88e3c, clamp((z - 0.19) / 0.09, 0, 1));
          const cheekSpot = Math.abs(x) > 0.045 && z < 0.10 && Math.sin(z * 55 + y * 48) > 0.35 ? 0.45 : 0;
          const base = lerpHex(0xfeeac0, 0xe49842, clamp((y + 0.02) / 0.12, 0, 0.72));
          return lerpHex(base, 0xb85e1e, cheekSpot);
        }, { matClass: 6, detail: 0 });

        for (const s of [-1, 1]) {
          setMatClass(6); setDetail(0);
          b.ball(0x6e3212, 0.010, 1, s * 0.022, -0.022, 0.242, 0.65, 0.55, 1.45);

          pushSweptTube(
            b,
            [[s * 0.036, 0.088, 0.015], [s * 0.044, 0.165, -0.012], [s * 0.048, 0.225, -0.032]],
            (u) => lerp(0.019, 0.014, u) + (u > 0.72 ? 0.005 : 0),
            {
              tubularSegs: 14, radialSegs: 10,
              color: (u) => (u > 0.68 ? 0x6e3012 : lerpHex(0xf4c878, 0xc87226, u)),
              matClass: 6, detail: 0,
            }
          );
          setMatClass(2); setDetail(0);
          b.ball(0xd91e36, 0.026, 2, s * 0.050, 0.248, -0.036);
          b.gball(0xffffff, 1.9, 0.007, 1, s * 0.045, 0.260, -0.020);

          b.ball(0x1e0d06, 0.029, 2, s * 0.082, 0.028, 0.072);
          b.gball(0xfff6dc, 2.15, 0.0095, 1, s * 0.094, 0.038, 0.090);
          b.gball(0xffe0a8, 1.65, 0.005, 1, s * 0.092, 0.018, 0.058);
          setMatClass(-1);
          pushSweptTube(
            b,
            [[s * 0.082, 0.050, 0.042], [s * 0.102, 0.056, 0.074], [s * 0.084, 0.044, 0.104]],
            (u) => 0.0065 * (1 - Math.abs(u - 0.5) * 0.5),
            { tubularSegs: 10, radialSegs: 6, color: 0x2e1408, matClass: 2, detail: 0 }
          );
        }
      } else {
        // High-Detail Multi-Optic Gimbal Broadcast Head: U-Yoke, Finned Lamp Housing, Brass Fresnel Lens, Rangefinder & Dipole Masts!
        setMatClass(1); setDetail(0);
        // U-shaped gimbal trunnion cradle
        b.cbox(0x526884, 0.25, 0.032, 0.09, 0, -0.085, 0.02, 0.008);
        for (const s of [-1, 1]) {
          b.cbox(0x526884, 0.028, 0.12, 0.08, s * 0.118, -0.02, 0.02, 0.006);
          b.cyl(0xb8863c, 0.024, 0.024, 0.04, 14, s * 0.125, 0.02, 0.02, 0, 0, Math.PI / 2);
        }
        // Main faceted projector housing + sloped anti-glare rain hood + side cooling fins!
        b.rbox(0x324256, 0.20, 0.175, 0.34, 0, 0.02, 0.08, 0.028);
        b.cbox(0x5e7898, 0.23, 0.038, 0.28, 0, 0.115, 0.08, 0.010);
        b.cbox(0x465b76, 0.23, 0.028, 0.14, 0, 0.098, 0.28, 0.006, 0.22, 0, 0);
        for (let fn = 0; fn < 4; fn++) {
          const fz = -0.02 + fn * 0.052;
          b.cbox(0x6c86a6, 0.225, 0.11, 0.014, 0, 0.02, fz, 0.002);
        }
        // Under-chin secondary target-tracking rangefinder pod!
        b.rbox(0x243040, 0.11, 0.068, 0.18, 0, -0.085, 0.17, 0.014);
        b.cyl(0xb8863c, 0.024, 0.026, 0.04, 16, 0, -0.085, 0.265, Math.PI / 2, 0, 0);

        // Stepped Brass & Gunmetal Compound Fresnel Lens Barrel!
        b.cyl(0x4c627e, 0.092, 0.102, 0.085, 32, 0, 0.012, 0.28, Math.PI / 2, 0, 0);
        b.cyl(0xb8863c, 0.082, 0.088, 0.045, 32, 0, 0.012, 0.33, Math.PI / 2, 0, 0);
        b.torus(0x90aac8, 0.086, 0.009, 0, 0.012, 0.352, 0, 0, 0, 32);

        // Swept-Back Twin Telemetry Whip-Ossicones with Cross-Dipole Bars!
        for (const s of [-1, 1]) {
          b.cyl(0x7c96b4, 0.008, 0.018, 0.25, 12, s * 0.066, 0.20, -0.015, -0.22, 0, -s * 0.16);
          b.cbox(0x98b2d0, 0.075, 0.008, 0.008, s * 0.080, 0.24, -0.032, 0.002, 0, 0, -s * 0.16);
          b.cbox(0x98b2d0, 0.052, 0.007, 0.007, s * 0.086, 0.28, -0.040, 0.002, 0, 0, -s * 0.16);
        }
        setMatClass(-1);

        // Glowing Telemetry Beacons, Side Optic Eyes & Rangefinder Laser!
        for (const s of [-1, 1]) {
          b.gball(0x72d8ff, 2.15, 0.016, 1, s * 0.092, 0.32, -0.048);
          b.gball(0xff78dc, 1.95, 0.018, 1, s * 0.106, 0.042, 0.16);
        }
        b.gball(0x72d8ff, 2.10, 0.016, 1, 0, -0.085, 0.285);
      }
    }));

    // Articulated Ears: Leaf-Cupped Furred Ears in Market / Parabolic Dish Receiver-Ears in War!
    for (const s of [-1, 1]) {
      const eg = new THREE.Group();
      eg.position.set(s * (war ? 0.115 : 0.074), war ? 0.045 : 0.052, -0.018);
      eg.add(piece((b) => {
        if (!war) {
          pushCuppedPetal(b, {
            length: 0.165, width: 0.068, cup: 0.022, curl: 0.022,
            baseColor: 0xf4cf8e, midColor: 0xffe6ee, tipColor: 0xc86e24,
            pos: [0, 0, 0], rotY: -s * 1.22, pitch: 1.08,
          });
        } else {
          // Sculpted Parabolic Telemetry Receiver Dish-Ear with Feedhorn!
          pushCuppedPetal(b, {
            length: 0.155, width: 0.082, cup: 0.028, curl: 0.01,
            baseColor: 0x3b4d64, midColor: 0x5c7492, tipColor: 0x8ea8c6,
            pos: [0, 0, 0], rotY: -s * 1.25, pitch: 1.12, matClass: 1, detail: 0,
          });
          setMatClass(1); setDetail(0);
          b.cyl(0xb8863c, 0.005, 0.008, 0.055, 8, s * 0.065, 0.015, 0.025, 0, 0, -s * 1.1);
          setMatClass(-1);
          b.gball(0xff78dc, 1.85, 0.009, 1, s * 0.085, 0.022, 0.032);
        }
      }));
      headGrp.add(eg);
      ears.push(eg);
    }

    const lampGrp = piece((b) => {
      b.gball(0xffe89e, 2.45, war ? 0.074 : 0.012, 2, 0, 0.012, war ? 0.34 : 0.19);
      if (war) {
        pushSweptTube(
          b,
          [[0, 0.012, 0.36], [0, -0.035, 0.74], [0, -0.085, 1.16]],
          (u) => lerp(0.068, 0.21, u),
          { tubularSegs: 16, radialSegs: 14, color: 0xffdc92, glow: 1.22 }
        );
      }
    }, false);
    headGrp.add(lampGrp);

    if (war) {
      // 6-Blade Iris Aperture Shutters!
      for (let k = 0; k < 6; k++) {
        const sh = new THREE.Group();
        const a = (k / 6) * TAU;
        sh.position.set(Math.cos(a) * 0.078, 0.012 + Math.sin(a) * 0.078, 0.356);
        sh.rotation.z = a;
        sh.add(piece((b) => {
          setMatClass(1); setDetail(0);
          b.cbox(0x36485e, 0.072, 0.038, 0.010, -0.032, 0, 0, 0.003);
          setMatClass(-1);
        }));
        headGrp.add(sh);
        shutters.push(sh);
      }
    }

    /** @type {Array<ReturnType<typeof createDeformableTube>>} */
    const tethers = [];
    if (war) {
      for (let ti = 0; ti < 4; ti++) {
        const tb = createDeformableTube(mat, {
          tubularSegs: 22,
          radialSegs: 8,
          radiusFn: (u) => lerp(0.018, 0.010, u),
          colorFn: (u) => lerpHex(0x3a4a60, 0xff78dc, Math.pow(u, 0.65)),
          glow: 1.55,
          matClass: 1,
          detail: 0,
        });
        stage.add(tb.mesh);
        disposables.push(tb.geo);
        tethers.push(tb);
      }
    }

    // 4 Tall, Slender, Stilt-Proportioned 3-Joint Giraffe / Hydraulic Projector Legs (`1.12` units tall!)
    /** @type {Array<{ hip: THREE.Group, knee: THREE.Group, fetlock: THREE.Group, front: boolean, side: number, x0: number, z0: number, lastStep: number }>} */
    const legs = [];
    for (const ld of [
      { front: true, side: 1, x: 0.145, y: 0.10, z: 0.20, l1: 0.54, l2: 0.44 },
      { front: true, side: -1, x: -0.145, y: 0.10, z: 0.20, l1: 0.54, l2: 0.44 },
      { front: false, side: 1, x: 0.140, y: 0.06, z: -0.29, l1: 0.50, l2: 0.44 },
      { front: false, side: -1, x: -0.140, y: 0.06, z: -0.29, l1: 0.50, l2: 0.44 },
    ]) {
      const hip = new THREE.Group();
      hip.position.set(ld.x, ld.y, ld.z);
      hip.add(piece((b) => {
        if (!war) {
          pushSweptTube(
            b,
            [
              [-ld.side * 0.042, 0.08, ld.front ? -0.02 : 0.03],
              [0, -ld.l1 * 0.46, ld.front ? 0.008 : -0.018],
              [0, -ld.l1, 0.01],
            ],
            (u) => lerp(ld.front ? 0.108 : 0.118, 0.036, Math.pow(u, 0.72)),
            {
              tubularSegs: 20, radialSegs: 14,
              color: (u, ang) => {
                const pK = giraffePatchFactor(u * 3.8 + (ld.front ? 1.2 : 5.4), Math.cos(ang), Math.sin(ang)) * (1 - smoother(clamp((u - 0.58) / 0.38, 0, 1)));
                return lerpHex(0xfde8b8, 0xc86e22, pK * 0.85);
              },
              matClass: 6, detail: 0,
            }
          );
          setMatClass(6); setDetail(0);
          b.ball(0xe8bd78, 0.041, 2, 0, -ld.l1, ld.front ? 0.016 : -0.018, 0.88, 1.12, 1.18);
          setMatClass(-1);
        } else {
          // High-Detail Open-Frame Structural Thigh + Chrome Hydraulic Cylinder + Looped Hydraulic Jumper Hose!
          setMatClass(1); setDetail(0);
          b.rbox(0x3a4b62, 0.105, 0.14, 0.135, 0, -0.04, 0, 0.022);
          b.cbox(0x526884, 0.068, ld.l1 * 0.90, 0.072, 0, -ld.l1 * 0.48, 0.012, 0.014);
          // Secondary aft tension strut + chrome hydraulic piston cylinder
          b.cyl(0x38485e, 0.024, 0.024, ld.l1 * 0.46, 12, ld.side * 0.048, -ld.l1 * 0.28, -0.042);
          b.cyl(0xb8cee6, 0.013, 0.013, ld.l1 * 0.48, 10, ld.side * 0.048, -ld.l1 * 0.66, -0.042);
          // Brass clevis knee/hock knuckle + flexible hydraulic jumper hose!
          b.cyl(0x283446, 0.050, 0.050, 0.095, 18, 0, -ld.l1, 0.01, 0, 0, Math.PI / 2);
          b.cyl(0xb8863c, 0.024, 0.024, 0.112, 14, 0, -ld.l1, 0.01, 0, 0, Math.PI / 2);
          pushSweptTube(
            b,
            [
              [ld.side * 0.045, -ld.l1 * 0.68, 0.02],
              [ld.side * 0.078, -ld.l1 * 0.88, ld.front ? -0.055 : 0.055],
              [ld.side * 0.042, -ld.l1 - 0.04, 0.01],
            ],
            () => 0.010,
            { tubularSegs: 14, radialSegs: 6, color: 0x1e2632, matClass: 9, detail: 0 }
          );
          setMatClass(-1);
          b.gball(0xff78dc, 1.95, 0.016, 1, ld.side * 0.058, -ld.l1, 0.01);
        }
      }));

      const knee = new THREE.Group();
      knee.position.set(0, -ld.l1, 0.01);
      knee.add(piece((b) => {
        if (!war) {
          pushSweptTube(
            b,
            [[0, 0, 0], [0, -ld.l2, 0]],
            (u) => lerp(0.034, 0.026, u) + (u > 0.88 ? (u - 0.88) * 0.06 : 0),
            { tubularSegs: 16, radialSegs: 12, color: (u) => lerpHex(0xfce6b4, 0xfff8e6, u), matClass: 6, detail: 0 }
          );
        } else {
          // Twin-Strut Lower Cannon Leg with Cross-Clamps & Coil Shock Collar!
          setMatClass(1); setDetail(0);
          b.cyl(0x6c86a6, 0.019, 0.016, ld.l2, 12, 0, -ld.l2 * 0.5, 0.022);
          b.cyl(0x4c627e, 0.016, 0.014, ld.l2, 10, 0, -ld.l2 * 0.5, -0.022);
          for (const cy of [-0.11, -0.25, -0.37]) {
            b.cbox(0x88a2c0, 0.046, 0.022, 0.068, 0, cy, 0, 0.005);
          }
          for (let sp = 0; sp < 4; sp++) {
            b.torus(0xb8863c, 0.024, 0.0055, 0, -0.045 - sp * 0.015, 0.022, Math.PI / 2, 0, 0, 14);
          }
          b.cyl(0x283446, 0.034, 0.034, 0.072, 16, 0, -ld.l2, 0, 0, 0, Math.PI / 2);
          setMatClass(-1);
        }
      }));

      const fetlock = new THREE.Group();
      fetlock.position.set(0, -ld.l2, 0);
      fetlock.add(piece((b) => {
        if (!war) {
          pushSweptTube(
            b,
            [[0, 0.005, 0], [0, -0.095, 0.028]],
            (u) => lerp(0.031, 0.038, u),
            { tubularSegs: 8, radialSegs: 10, color: 0xfbe4b0, matClass: 6, detail: 0 }
          );
          setMatClass(2); setDetail(0);
          for (const hs of [-1, 1]) {
            b.tbox(0x52280e, 0.032, 0.068, 0.088, 0.82, 0.74, hs * 0.019, -0.126, 0.042, 0, hs * 0.04, 0);
          }
          setMatClass(-1);
        } else {
          setMatClass(1); setDetail(0);
          pushSweptTube(
            b,
            [[0, 0.01, 0], [0, -0.105, 0.022]],
            (u) => lerp(0.028, 0.034, u),
            { tubularSegs: 8, radialSegs: 8, squareness: 0.2, color: 0x566e8c, matClass: 1, detail: 0 }
          );
          b.cbox(0x2e3b4e, 0.105, 0.056, 0.14, 0, -0.125, 0.022, 0.014);
          // Splayed Twin-Claw Stabilizer Toes + Rear Anchor Spur!
          for (const hs of [-1, 1]) {
            b.tbox(0x748ea8, 0.036, 0.042, 0.092, 0.75, 0.65, hs * 0.038, -0.134, 0.095, 0.08, hs * 0.10, 0);
          }
          b.tbox(0x4c627e, 0.034, 0.036, 0.065, 0.7, 0.6, 0, -0.136, -0.055, -0.12, 0, 0);
          setMatClass(-1);
          b.gball(0x72d8ff, 1.90, 0.014, 1, ld.side * 0.040, -0.01, 0);
        }
      }));

      knee.add(fetlock);
      hip.add(knee);
      bodyGrp.add(hip);
      legs.push({ hip, knee, fetlock, front: ld.front, side: ld.side, x0: ld.x, z0: ld.z, lastStep: -99 });
    }

    let nextRp = 0;
    const spawnRp = (x, z, tNow) => {
      const slot = ripples[nextRp % ripples.length];
      nextRp++;
      slot.x0 = x; slot.z0 = z; slot.born = tNow; slot.active = true; slot.grp.visible = true;
    };

    /** @type {Array<[number, number, number]>} */
    const neckPts = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
    /** @type {Array<[number, number, number]>} */
    const tailPts = [[0, 0.11, -0.41], [0, 0, 0], [0, 0, 0]];
    const railOffsets = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    /** @type {Array<Array<[number, number, number]>>} */
    const railPts = Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => /** @type {[number, number, number]} */ ([0, 0, 0])));
    /** @type {Array<Array<[number, number, number]>>} */
    const tetherPts = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => /** @type {[number, number, number]} */ ([0, 0, 0])));

    const applyWalkAndKneel = (t) => {
      // Smooth, lingering kneel (`t = 5.4..11.2`, i.e. vignette `12.2..18.0s`) so the revealed giraffe continues folding
      // gracefully to rest after the `16.4s` wipe, followed by tranquil resting breath & gentle head sway!
      const kneelK = smoother(clamp((t - 5.4) / 5.8, 0, 1));
      const walkEnv = 1 - smoother(clamp((t - 4.6) / 3.6, 0, 1));
      const restEnv = smoother(clamp((t - 9.2) / 2.4, 0, 1));
      const phase = (t < 5.0 ? t * 1.48 : 5.0 * 1.48 + (1 - Math.exp(-(t - 5.0) * 0.9)) * 1.48);
      const breath = Math.sin(t * 1.65);

      // Calibrated kneel drop (`-0.48`) & forward bow (`+0.38 rad`): front knees rest on `y = -1.04`, rear legs flex in a true ungulate backward-hock Z-stance!
      bodyGrp.position.y = lerp(0.0, -0.48, kneelK) + Math.sin(phase * 2) * 0.024 * walkEnv + breath * 0.004 * restEnv;
      bodyGrp.rotation.x = lerp(0, 0.38, kneelK) + Math.cos(phase * 2) * 0.015 * walkEnv;
      bodyGrp.rotation.z = Math.sin(phase) * 0.022 * walkEnv;

      const strideNod = Math.sin(phase * 2 - 0.6) * 0.055 * walkEnv + Math.sin(t * 1.15 - 0.5) * 0.018 * restEnv;
      const swayX = Math.sin(phase - 0.4) * 0.038 * walkEnv + Math.sin(t * 0.78) * 0.022 * restEnv;

      neckPts[0][0] = swayX * 0.22; neckPts[0][1] = 0.36; neckPts[0][2] = 0.16;
      neckPts[1][0] = swayX * 0.38; neckPts[1][1] = lerp(0.64, 0.58, kneelK); neckPts[1][2] = lerp(0.28, 0.36, kneelK);
      neckPts[2][0] = swayX * 0.62; neckPts[2][1] = lerp(1.04, 0.90, kneelK) + strideNod * 0.35; neckPts[2][2] = lerp(0.39, 0.58, kneelK);
      neckPts[3][0] = swayX * 0.84; neckPts[3][1] = lerp(1.44, 1.18, kneelK) + strideNod * 0.70; neckPts[3][2] = lerp(0.47, 0.78, kneelK);
      neckPts[4][0] = swayX; neckPts[4][1] = lerp(1.75, 1.38, kneelK) + strideNod; neckPts[4][2] = lerp(0.54, 0.96, kneelK);

      if (giraffeSkin) {
        giraffeSkin.updatePose(kneelK, strideNod, swayX, breath, maneNodes);
      }
      if (tailTube && tailTuft) {
        const tw = Math.sin(phase - 1.2) * 0.11 * walkEnv + Math.sin(t * 1.35) * 0.035;
        tailPts[1][0] = tw * 0.45; tailPts[1][1] = -0.10; tailPts[1][2] = -0.49;
        tailPts[2][0] = tw; tailPts[2][1] = -0.34; tailPts[2][2] = -0.52;
        tailTube.updatePoints(tailPts);
        tailTuft.position.set(tw, -0.34, -0.52);
        tailTuft.rotation.z = tw * 0.8;
      }
      if (warCoreTube) {
        warCoreTube.updatePoints(neckPts);
      }
      if (warNeckRails.length === 4) {
        for (let r = 0; r < 4; r++) {
          const sx = railOffsets[r][0], sz = railOffsets[r][1];
          const rp = railPts[r];
          for (let idx = 0; idx < 5; idx++) {
            const u = idx * 0.25;
            const e = Math.pow(u, 0.74);
            const hw = lerp(0.082, 0.038, e);
            const hd = lerp(0.098, 0.046, e);
            rp[idx][0] = neckPts[idx][0] + sx * hw;
            rp[idx][1] = neckPts[idx][1];
            rp[idx][2] = neckPts[idx][2] + sz * hd;
          }
          warNeckRails[r].updatePoints(rp);
        }
      }

      for (let m = 0; m < neckRings.length; m++) {
        const u = (m + 0.5) / neckRings.length;
        const segF = u * (neckPts.length - 1);
        const i0 = Math.min(neckPts.length - 2, Math.floor(segF));
        const fu = segF - i0;
        const p0 = neckPts[i0], p1 = neckPts[i0 + 1];
        const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
        neckRings[m].position.set(lerp(p0[0], p1[0], fu), lerp(p0[1], p1[1], fu), lerp(p0[2], p1[2], fu));
        neckRings[m].rotation.set(Math.atan2(dz, Math.max(0.01, dy)), 0, -Math.atan2(dx, Math.max(0.01, dy)));
      }

      const tip = neckPts[4];
      headGrp.position.set(tip[0], tip[1], tip[2]);
      headGrp.rotation.set(lerp(0.08, 0.34, kneelK) - strideNod * 1.2, swayX * 1.2, 0);

      for (let i = 0; i < ears.length; i++) {
        const s = i === 0 ? -1 : 1;
        ears[i].rotation.z = s * Math.pow(Math.max(0, Math.sin(t * 2.1 + i * 1.8)), 4) * 0.22;
      }

      const closeShutters = smoother(clamp((t - 6.0) / 3.8, 0, 1));
      lampGrp.scale.setScalar(Math.max(0.05, 1 - closeShutters * 0.92));
      for (let k = 0; k < shutters.length; k++) {
        const a = (k / shutters.length) * TAU;
        const rIn = lerp(0.078, 0.026, closeShutters);
        shutters[k].position.set(Math.cos(a) * rIn, 0.012 + Math.sin(a) * rIn, 0.356);
      }

      const looseK = smoother(clamp((t - 4.2) / 3.4, 0, 1));
      for (let ti = 0; ti < tethers.length; ti++) {
        const s = ti % 2 === 0 ? 1 : -1;
        const front = ti < 2;
        const zAttach = front ? 0.18 : -0.22;
        const yAttach = bodyGrp.position.y + 0.10;
        const whip = Math.sin(t * 3.8 + ti * 1.7) * 0.14 * Math.sin(looseK * Math.PI);
        const tp = tetherPts[ti];
        tp[0][0] = s * 0.20; tp[0][1] = yAttach; tp[0][2] = zAttach;
        tp[1][0] = s * (0.44 + whip); tp[1][1] = lerp(yAttach - 0.42, -0.88, looseK); tp[1][2] = zAttach + (front ? 0.14 : -0.20);
        tp[2][0] = s * (0.68 - whip * 0.6); tp[2][1] = -1.01; tp[2][2] = lerp(zAttach + (front ? 0.38 : -0.52), zAttach - 0.65, looseK);
        tp[3][0] = s * 0.86; tp[3][1] = -1.02; tp[3][2] = zAttach - lerp(0.45, 1.18, looseK);
        tethers[ti].updatePoints(tp);
      }

      for (const L of legs) {
        const dp = phase + (L.side > 0 ? 0 : Math.PI) + (L.front ? 0.38 : 0);
        const sw = Math.sin(dp) * walkEnv;
        const lift = Math.pow(Math.max(0, Math.cos(dp)), 1.5) * walkEnv;
        const ankleLag = Math.sin(dp - 0.9) * walkEnv;
        if (L.front) {
          // Front carpal knees fold smoothly down onto `y = -1.04` with slender cannon tucked backward
          L.hip.rotation.x = lerp(sw * 0.28, -0.48, kneelK);
          L.knee.rotation.x = lerp(lift * 0.50, 1.68, kneelK);
          L.fetlock.rotation.x = lerp(-ankleLag * 0.24, 0.36, kneelK);
        } else {
          // True ungulate rear Z-flex: gaskin angles backward to the hock (`+0.44`), rear cannon angles forward/down (`-1.78`), hoof flat (`+0.96`)!
          L.hip.rotation.x = lerp(sw * 0.26, 0.44, kneelK);
          L.knee.rotation.x = lerp(-lift * 0.42, -1.78, kneelK);
          L.fetlock.rotation.x = lerp(ankleLag * 0.22, 0.96, kneelK);
        }
        const cyc = Math.floor((dp - Math.PI * 0.5) / TAU);
        if (cyc !== L.lastStep) {
          L.lastStep = cyc;
          if (walkEnv > 0.2) spawnRp(L.x0, L.z0 + sw * 0.22, t);
        }
      }

      const vBack = 0.48 * (0.15 + 0.85 * walkEnv);
      for (const r of ripples) {
        if (!r.active) continue;
        const age = t - r.born;
        if (age < 0 || age > 4.2) {
          r.active = false; r.grp.visible = false;
        } else {
          const u = age / 4.2;
          r.grp.visible = true;
          r.grp.position.set(r.x0, 0, r.z0 - vBack * age);
          const sc = 0.09 + smooth(u) * 0.72;
          r.grp.scale.set(sc, Math.max(0.01, 1 - u), sc);
        }
      }
    };

    for (let pt = 0; pt <= 3.6; pt += 0.1) applyWalkAndKneel(pt);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applyWalkAndKneel(t + 3.6); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}

/**
 * Helper: Build the sleeper for Scene 3 ('frosted_cloche'):
 *   - When `!robotSleeper` (Cozy mode): Living, plush Hazel Dormouse (chestnut fur, cream belly, pink 4-toed paws, fluffy tail, dark eyes)
 *   - When `robotSleeper`  (War mode):  Articulated Clockwork / Micro-Chassis Robot Dormouse (segmented slate & brass plates, radar-coil ears,
 *                                       fiber-optic sensor whiskers, servo claws, ball-jointed tail & glowing optical shutter eyes)!
 * @param {(fn: (b: Builder) => void, shadow?: boolean) => THREE.Group} piece
 * @param {THREE.Material} mat
 * @param {Array<{ dispose: () => void }>} disposables
 * @param {boolean} robotSleeper
 */
function buildCurledDormouse(piece, mat, disposables, robotSleeper) {
  const mouseGrp = new THREE.Group();
  const coatMain = 0xb87442;
  const coatBack = 0x8c4e24;
  const coatBelly = 0xf6ead6;
  const pink = 0xe89ca4;

  // 1. Live-Breathing Curled Body (`createDeformableTube`, 44x22) — Plush Fur (!robotSleeper) vs Segmented Slate/Brass Carapace (robotSleeper)!
  const bodyTube = createDeformableTube(mat, {
    tubularSegs: 48,
    radialSegs: 22,
    sx: 1.12,
    sy: 0.92,
    radiusFn: (u) => {
      const env = Math.sin(Math.pow(u, 0.78) * Math.PI);
      const segGroove = robotSleeper ? (Math.sin(u * Math.PI * 12) > 0.72 ? -0.012 : 0.005) : 0;
      return 0.045 + env * 0.205 + segGroove * env;
    },
    colorFn: (u, ang) => {
      const sa = Math.sin(ang);
      const ca = Math.cos(ang);
      if (!robotSleeper) {
        if (sa < -0.22) return coatBelly;
        const furStreak = 0.5 + 0.5 * Math.sin(u * 58 + ang * 11);
        const dorsal = clamp((sa + 0.22) / 1.22, 0, 1);
        return lerpHex(coatMain, coatBack, dorsal * (0.65 + 0.35 * furStreak));
      }
      // Segmented micro-chassis armor: dark carbon belly, brushed slate plates, brass seam collars & dorsal magenta spine bus!
      if (sa < -0.28) return 0x1e2634;
      if (sa > 0.86 && Math.abs(ca) < 0.22) return 0xff78dc;
      const seam = Math.sin(u * Math.PI * 12);
      if (seam > 0.72) return 0xc89242;
      return sa > 0.25 ? 0x5c7696 : 0x3a4c62;
    },
    matClass: robotSleeper ? 1 : 6,
    detail: 0,
  });
  mouseGrp.add(bodyTube.mesh);
  disposables.push(bodyTube.geo);

  // 2. Curled Dormouse Tail — Fluffy Fur Tail (!robotSleeper) vs 14-Ring Ball-Jointed Mechanical Sensor Tail (robotSleeper)!
  const tailTube = createDeformableTube(mat, {
    tubularSegs: 40,
    radialSegs: 14,
    radiusFn: (u) => {
      if (!robotSleeper) return (0.048 + Math.sin(u * Math.PI * 0.75) * 0.026) * (1 - u * 0.35);
      const ring = 1 + 0.18 * Math.cos(u * Math.PI * 28);
      return lerp(0.038, 0.018, u) * ring;
    },
    colorFn: (u, ang) => {
      if (!robotSleeper) {
        const tuft = 0.5 + 0.5 * Math.sin(u * 64 + ang * 7);
        return u > 0.78 ? lerpHex(coatMain, coatBelly, (u - 0.78) * 2.8) : lerpHex(coatBack, coatMain, tuft * 0.7);
      }
      if (u > 0.88) return 0xff78dc;
      return Math.cos(u * Math.PI * 28) > 0.35 ? 0xc89242 : 0x3b4d64;
    },
    matClass: robotSleeper ? 1 : 6,
    detail: 0,
  });
  mouseGrp.add(tailTube.mesh);
  disposables.push(tailTube.geo);

  // 3. Tucked 4-Toed Paws — Soft Pink Paws (!robotSleeper) vs Brass-and-Steel Servo Claws (robotSleeper)!
  mouseGrp.add(piece((b) => {
    setMatClass(robotSleeper ? 1 : 6); setDetail(0);
    const padCol = robotSleeper ? 0x4a5e78 : pink;
    const digitCol = robotSleeper ? 0xc89242 : pink;
    for (const [px, py, pz, yaw] of [[0.14, -0.05, 0.22, -0.2], [0.02, -0.05, 0.26, 0.25], [-0.18, -0.07, 0.14, 0.65]]) {
      b.ball(padCol, 0.036, 2, px, py, pz, 1.1, 0.55, 1.25);
      for (let d = -1.5; d <= 1.5; d += 1) {
        const da = yaw + d * 0.26;
        pushSweptTube(
          b,
          [[px, py, pz], [px + Math.sin(da) * 0.044, py - 0.008, pz + Math.cos(da) * 0.044]],
          (u) => lerp(0.010, 0.005, u),
          { tubularSegs: 6, radialSegs: 6, color: digitCol, matClass: robotSleeper ? 1 : 6, detail: 0 }
        );
      }
    }
    setMatClass(-1);
  }));

  // 4. Sculpted Dormouse Head + Ears + Whiskers + Eyelid-Rigged Eyes!
  const headGrp = new THREE.Group();
  headGrp.position.set(0.10, 0.06, 0.22);
  mouseGrp.add(headGrp);

  headGrp.add(piece((b) => {
    const hGeo = new THREE.SphereGeometry(0.165, 52, 36);
    const hp = hGeo.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const ux = hp.getX(i) / 0.165, uy = hp.getY(i) / 0.165, uz = hp.getZ(i) / 0.165;
      const snoutTaper = uz > 0 ? 1 - uz * 0.52 : 1.0;
      const cheek = uy < 0.05 && Math.abs(ux) > 0.4 && uz > -0.2 && uz < 0.45 ? 0.024 : 0;
      hp.setXYZ(
        i,
        hp.getX(i) * 1.02 * snoutTaper + Math.sign(ux) * cheek,
        hp.getY(i) * (uz > 0.1 ? 0.78 * (1 - uz * 0.28) : 0.92) - (uz > 0.2 ? (uz - 0.2) * 0.035 : 0),
        hp.getZ(i) * 1.28 + 0.04
      );
    }
    pushPaintedGeo(b, hGeo, (x, y, z) => {
      if (!robotSleeper) {
        if (y < -0.035) return coatBelly;
        if (z > 0.16 && y < 0.02) return lerpHex(coatMain, coatBelly, 0.55);
        return lerpHex(coatMain, coatBack, clamp((y + 0.04) / 0.18, 0, 0.75));
      }
      // Robot Dormouse Helm: brushed titanium crown, brass forehead seam, dark jaw chassis
      if (y < -0.04) return 0x222c3b;
      if (Math.abs(x) < 0.014 && y > 0.02) return 0xc89242;
      return y > 0.03 ? 0x627c9c : 0x42556e;
    }, { matClass: robotSleeper ? 1 : 6, detail: 0 });

    if (!robotSleeper) {
      setMatClass(2); setDetail(0);
      b.ball(pink, 0.022, 2, 0, -0.018, 0.252, 1.15, 0.88, 0.95);
      b.gball(0xffffff, 1.9, 0.006, 1, -0.006, -0.010, 0.268);
      setMatClass(-1);
    } else {
      // Brass Olfactory Sensor Nose Cone + Cyan Telemetry Bead!
      setMatClass(1); setDetail(0);
      b.cyl(0xc89242, 0.016, 0.024, 0.032, 14, 0, -0.018, 0.248, Math.PI / 2, 0, 0);
      for (const s of [-1, 1]) {
        b.torus(0xc89242, 0.046, 0.006, s * 0.098, 0.032, 0.118, 0, s * 0.72, 0, 18);
      }
      setMatClass(-1);
      b.gball(0x72d8ff, 2.15, 0.011, 1, 0, -0.018, 0.266);
    }
  }));

  // Ears: Velvet Pink-Lined Ears (!robotSleeper) vs Copper-Coil Radar Dish Ears (robotSleeper)!
  /** @type {THREE.Group[]} */
  const ears = [];
  for (const s of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(s * 0.115, 0.115, -0.03);
    eg.add(piece((b) => {
      pushCuppedPetal(b, {
        length: 0.125, width: 0.115, cup: 0.032, curl: 0.01,
        baseColor: robotSleeper ? 0x3a4c62 : coatBack,
        midColor: robotSleeper ? 0xc89242 : pink,
        tipColor: robotSleeper ? 0x748ea8 : coatBack,
        pos: [0, 0, 0], rotY: s * 0.45, pitch: 0.35, uSegs: 12, vSegs: 10,
        matClass: robotSleeper ? 1 : 6, detail: 0,
      });
      if (robotSleeper) {
        b.gball(0xff78dc, 1.85, 0.010, 1, 0, 0.055, 0.022);
      }
    }));
    headGrp.add(eg);
    ears.push(eg);
  }

  // 10 Swept Whiskers — Fine White Fur Whiskers (!robotSleeper) vs Cyan-Tipped Fiber-Optic Sensor Antennae (robotSleeper)!
  const whiskerGrp = new THREE.Group();
  whiskerGrp.position.set(0, -0.015, 0.21);
  headGrp.add(whiskerGrp);
  whiskerGrp.add(piece((b) => {
    const wCol = robotSleeper ? 0x9cdfff : 0xfaf0e4;
    for (const s of [-1, 1]) {
      for (let w = 0; w < 5; w++) {
        const wy = (w - 2) * 0.012;
        const wz = (w % 2) * 0.015;
        const ex = s * 0.25, ey = wy - 0.018, ez = wz - 0.06;
        pushSweptTube(
          b,
          [[s * 0.035, wy, wz], [s * 0.14, wy + 0.012, wz - 0.02], [ex, ey, ez]],
          (u) => lerp(0.0032, 0.0012, u),
          { tubularSegs: 10, radialSegs: 5, color: wCol, glow: robotSleeper ? 1.65 : 1.25 }
        );
        if (robotSleeper && w % 2 === 0) {
          b.gball(0xff78dc, 2.05, 0.0045, 1, ex, ey, ez);
        }
      }
    }
  }, false));

  // Eyes: Dewy Obsidian Eyes (!robotSleeper) vs Glowing Cyan/Magenta Optical Lenses with Metal Shutter Lids (robotSleeper)!
  /** @type {Array<{ upper: THREE.Group, lower: THREE.Group }>} */
  const eyes = [];
  for (const s of [-1, 1]) {
    const eWrap = new THREE.Group();
    eWrap.position.set(s * 0.098, 0.032, 0.115);
    eWrap.rotation.y = s * 0.72;
    eWrap.add(piece((b) => {
      if (!robotSleeper) {
        setMatClass(2); setDetail(0);
        b.ball(0x0d0908, 0.042, 3, 0, 0, 0);
        setMatClass(-1);
        b.gball(0xffffff, 2.25, 0.011, 1, -0.010, 0.014, 0.038);
        b.gball(0x9ce2ff, 1.85, 0.006, 1, 0.012, -0.010, 0.038);
      } else {
        b.gball(0x72d8ff, 2.15, 0.040, 2, 0, 0, 0);
        b.gball(0xff78dc, 2.35, 0.020, 1, 0, 0, 0.024);
        b.gball(0xffffff, 2.55, 0.009, 1, -0.008, 0.010, 0.036);
      }
    }));
    const upper = new THREE.Group();
    upper.add(piece((b) => {
      const lGeo = new THREE.SphereGeometry(0.046, 20, 12, 0, TAU, 0, Math.PI * 0.54);
      pushPaintedGeo(b, lGeo, () => (robotSleeper ? 0x36485e : coatMain), { matClass: robotSleeper ? 1 : 6, detail: 0 });
    }));
    const lower = new THREE.Group();
    lower.add(piece((b) => {
      const lGeo = new THREE.SphereGeometry(0.045, 20, 12, 0, TAU, Math.PI * 0.46, Math.PI * 0.54);
      pushPaintedGeo(b, lGeo, () => (robotSleeper ? 0x263344 : coatBelly), { matClass: robotSleeper ? 1 : 6, detail: 0 });
    }));
    eWrap.add(upper, lower);
    headGrp.add(eWrap);
    eyes.push({ upper, lower });
  }

  /**
   * @param {number} t
   * @param {number} wakeK
   * @param {number} eyeOpenK
   */
  const updateDormouse = (t, wakeK, eyeOpenK) => {
    const breath = Math.sin(t * 2.4);
    const shiver = Math.sin(t * 29.0) * 0.0040 * Math.sin(clamp(t / 7.2, 0, 1) * Math.PI);

    bodyTube.updatePoints([
      [-0.24, -0.02, -0.18],
      [-0.28, 0.02 + breath * 0.012, 0.06],
      [-0.12, 0.05 + breath * 0.016, 0.22],
      [0.08 + shiver, lerp(0.04, 0.09, wakeK) + breath * 0.010, 0.18],
    ]);

    const tailUncurl = wakeK * 0.08;
    tailTube.updatePoints([
      [-0.22, -0.04, -0.20],
      [0.06, -0.08, -0.32],
      [0.32, -0.06, -0.10],
      [0.34 + tailUncurl, -0.03, 0.20 + tailUncurl],
      [0.16 + tailUncurl * 1.4, lerp(0.01, -0.04, wakeK), 0.36],
    ]);

    headGrp.position.set(
      0.10 + shiver,
      lerp(0.04, 0.15, wakeK) + breath * 0.008,
      lerp(0.20, 0.24, wakeK)
    );
    headGrp.rotation.set(
      lerp(0.28, -0.34, wakeK) + Math.sin(t * 1.7) * 0.03 * wakeK,
      lerp(-0.35, 0.18, wakeK) + Math.cos(t * 1.1) * 0.06 * wakeK,
      shiver * 3.0
    );

    for (let i = 0; i < ears.length; i++) {
      const s = i === 0 ? -1 : 1;
      const flick = Math.pow(Math.max(0, Math.sin(t * 3.4 + i * 1.9)), 6) * 0.28 * wakeK;
      ears[i].rotation.set(lerp(0.35, -0.10, wakeK), 0, s * flick);
    }
    whiskerGrp.rotation.y = Math.sin(t * 11.0) * 0.08 * wakeK;
    whiskerGrp.rotation.x = Math.cos(t * 9.5) * 0.05 * wakeK;

    for (const e of eyes) {
      e.upper.rotation.x = lerp(0.02, -0.96, eyeOpenK);
      e.lower.rotation.x = lerp(-0.02, 0.82, eyeOpenK);
    }
  };

  return { mouseGrp, updateDormouse };
}

/**
 * Scene 3 of 'break' (INVERTED DUAL-MODE JUXTAPOSITION):
 *   - Cozy Mode (`!war`, layer 0): Cozy Living Hazel Dormouse waking inside an unlatching Robot Cryo-Pod Crib!
 *   - War Mode  (`war`,  layer 1): Clockwork/Micro-Chassis Robot Dormouse waking inside a warm Braided Cinnamon-Babka & Glass Pastry Crib!
 * @param {0 | 1} [layerOverride]
 */
export function buildFrostedClochePiece(layerOverride) {
  const prevIdx = Theme.idx, prevName = Theme.name;
  const war = (layerOverride ?? Theme.idx) === 1;
  Theme.idx = war ? 1 : 0;
  Theme.name = war ? 'horror' : 'cozy';

  const robotCrib = !war;
  const robotSleeper = war;

  const mat = studioCleanMat(war, { rim: 0.24 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group();
  /** @type {Array<{ dispose: () => void }>} */
  const disposables = [mat, glowMat];

  /** @param {(b: Builder) => void} fn */
  const piece = (fn, shadow = true) => {
    const b = new Builder();
    b.ao = war ? 0.16 : 0.12;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 1.15 : 1.25);
    setDetail(0);

    const cradle = new THREE.Group();
    cradle.rotation.set(0.18, -0.38, 0);
    root.add(cradle);

    /** @type {THREE.Group[]} */
    const latchDogs = [];

    // 1. Crib Base: Robot Cryo-Pod in Cozy Mode (`robotCrib`) / Warm Porcelain Plate & Braided Cinnamon-Babka Nest in War Mode (`!robotCrib`)!
    cradle.add(piece((b) => {
      if (!robotCrib) {
        // Warm Cozy Crib (shown in War mode to cradle the Robot Dormouse!)
        const plateProf = [
          [0.005, -0.36], [0.82, -0.36], [1.08, -0.29], [1.14, -0.26], [1.10, -0.24], [0.80, -0.31], [0.005, -0.32],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(b, new THREE.LatheGeometry(plateProf, 72), (x, y, z) => {
          const r = Math.hypot(x, z);
          if (r > 1.08 && y > -0.27) return 0xeac062;
          return r > 0.88 && Math.sin(Math.atan2(z, x) * 28) > 0.35 ? 0xf2e6ce : 0xfcf6ea;
        }, { matClass: 2, detail: 0 });

        for (let k = 0; k < 2; k++) {
          const ka = k * Math.PI;
          /** @type {Array<[number, number, number]>} */
          const babkaPts = [];
          for (let s = 0; s <= 36; s++) {
            const u = (s / 36) * TAU;
            const r = 0.54 + 0.055 * Math.cos(u * 5 + ka);
            babkaPts.push([Math.cos(u) * r * 1.08, -0.20 + 0.048 * Math.sin(u * 5 + ka), Math.sin(u) * r * 0.92]);
          }
          pushSweptTube(b, babkaPts, () => 0.115, {
            closed: true,
            tubularSegs: 64,
            radialSegs: 14,
            color: (u, ang) => {
              const swirl = smoother(clamp((Math.sin(u * TAU * 8 + ang * 2) - 0.25) / 0.3, 0, 1));
              return lerpHex(k === 0 ? 0xe8ad52 : 0xd4882c, 0x6e3212, swirl * 0.78);
            },
            matClass: 6,
            detail: 0,
          });
        }
        // Dusted pearl sugar nibs on the warm babka wreath
        setMatClass(2); setDetail(0);
        for (let p = 0; p < 16; p++) {
          const pa = (p / 16) * TAU + 0.2;
          b.ball(0xfff8ea, 0.015, 1, Math.cos(pa) * 0.56 * 1.08, -0.09, Math.sin(pa) * 0.56 * 0.92);
        }
        setMatClass(-1);
      } else {
        // Robot Cryo-Sleeper Crib (shown in Cozy mode to cradle the living Hazel Dormouse!)
        pushThickShell(b, {
          uSegs: 72,
          vSegs: 22,
          pointFn: (u, v, isInner) => {
            const a = u * TAU;
            const rBase = (0.58 + v * 0.34) + (isInner ? -0.075 : 0);
            const y = -0.42 + v * 0.28 + (isInner ? 0.05 * (1 - v) : 0);
            return [Math.cos(a) * rBase * 1.24, y, Math.sin(a) * rBase * 0.96];
          },
          colorFn: (_x, _y, _z, isInner, v) => (v > 0.90 ? 0x748ea8 : isInner ? 0x1e2836 : 0x36485e),
          matClass: 1,
        });

        const padGeo = new THREE.SphereGeometry(0.66, 48, 24);
        const pp = padGeo.attributes.position;
        for (let i = 0; i < pp.count; i++) {
          const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
          const rib = y > 0 ? Math.sin(z * 18) * 0.014 : 0;
          pp.setXYZ(i, x * 1.12, -0.25 + y * 0.14 + rib, z * 0.86);
        }
        pushPaintedGeo(b, padGeo, (_x, y) => lerpHex(0x232e3e, 0x3c4e66, clamp((y + 0.26) / 0.16, 0, 1)), { matClass: 6, detail: 0 });

        for (const s of [-1, 1]) {
          b.gbox(0x72d8ff, 2.0, 0.026, 0.022, 0.32, s * 1.04, -0.14, 0.18);
          b.gbox(0xff9e3c, 1.85, 0.024, 0.020, 0.12, s * 1.04, -0.14, -0.22);
        }

        for (let c = 0; c < 5; c++) {
          const ca = -0.8 + c * 0.52;
          const rx = Math.cos(ca), rz = Math.sin(ca);
          pushSweptTube(
            b,
            [
              [rx * 0.86, -0.15, rz * 0.68],
              [rx * 0.64, -0.19, rz * 0.50],
              [rx * 0.42 + 0.04, -0.18, rz * 0.34],
            ],
            (u) => (u > 0.88 ? 0.015 : 0.0085),
            {
              tubularSegs: 16, radialSegs: 6,
              color: (u) => (u > 0.88 ? 0x8ea8c6 : lerpHex(0x463056, 0xff78dc, 1 - u * 0.5)),
              glow: 1.35,
            }
          );
        }
      }
    }));

    if (robotCrib) {
      for (const [lx, lz] of [[-0.96, -0.22], [0.96, -0.22], [-0.96, 0.24], [0.96, 0.24]]) {
        const ld = new THREE.Group();
        ld.position.set(lx, -0.13, lz);
        ld.add(piece((b) => {
          setMatClass(1); setDetail(0);
          b.cbox(0x8ea8c6, 0.09, 0.032, 0.045, 0, 0, 0, 0.008);
          setMatClass(-1);
        }));
        cradle.add(ld);
        latchDogs.push(ld);
      }
    }

    // 2. The Sleeper: Cozy Living Dormouse (`!robotSleeper` in Cozy mode) / Clockwork Robot Dormouse (`robotSleeper` in War mode)!
    const { mouseGrp, updateDormouse } = buildCurledDormouse(piece, mat, disposables, robotSleeper);
    mouseGrp.position.set(-0.02, -0.13, -0.02);
    cradle.add(mouseGrp);

    // 3. Hinged Canopy: Robot Cryo-Canopy (`robotCrib`) / Blown-Glass Pastry Cloche (`!robotCrib`)!
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, -0.16, -0.78);
    cradle.add(lidPivot);
    lidPivot.add(piece((b) => {
      if (!robotCrib) {
        setMatClass(2); setDetail(0);
        b.torus(0xeac062, 0.90, 0.018, 0, -0.06, 0.78, Math.PI / 2, 0, 0, 64);
        b.ball(0xf6d888, 0.090, 3, 0, 0.78, 0.78);
        setMatClass(-1);
        for (let m = 0; m < 8; m++) {
          const a = (m / 8) * TAU;
          /** @type {Array<[number, number, number]>} */
          const ribPts = [];
          for (let k = 0; k <= 16; k++) {
            const phi = (k / 16) * Math.PI * 0.48;
            const r = Math.cos(phi) * 0.90;
            ribPts.push([Math.cos(a) * r, Math.sin(phi) * 0.80 - 0.06, 0.78 + Math.sin(a) * r]);
          }
          pushSweptTube(b, ribPts, () => (m % 2 === 0 ? 0.010 : 0.006), {
            tubularSegs: 22, radialSegs: 6, color: m === 1 || m === 2 ? 0xffffff : 0xcce2fa, glow: m === 1 ? 1.85 : 1.22,
          });
        }
      } else {
        setMatClass(1); setDetail(0);
        for (const sx of [-0.74, -0.26, 0.26, 0.74]) {
          const isOuter = Math.abs(sx) > 0.5;
          pushSweptTube(
            b,
            [[sx, 0.02, 0.08], [sx * 1.08, 0.48, 0.52], [sx * 1.08, 0.52, 1.04], [sx, 0.04, 1.48]],
            () => (isOuter ? 0.038 : 0.022),
            { tubularSegs: 24, radialSegs: 8, squareness: 0.22, color: isOuter ? 0x526884 : 0x6c86a6, matClass: 1, detail: 0 }
          );
        }
        pushSweptTube(b, [[-0.74, 0.04, 1.48], [0, 0.08, 1.56], [0.74, 0.04, 1.48]], () => 0.036, {
          tubularSegs: 20, radialSegs: 8, squareness: 0.2, color: 0x526884, matClass: 1, detail: 0,
        });
        setMatClass(-1);
        for (const gx of [-0.48, 0.0, 0.48]) {
          pushSweptTube(
            b,
            [[gx - 0.05, 0.34, 0.42], [gx + 0.04, 0.50, 0.84], [gx + 0.06, 0.22, 1.32]],
            (u) => Math.sin(u * Math.PI) * 0.015,
            { tubularSegs: 18, radialSegs: 6, sx: 2.2, sy: 0.3, color: 0xc8e8ff, glow: 1.45 }
          );
        }
      }
    }));

    const breathFog = piece((b) => {
      for (const r of [0.15, 0.09, 0.04]) {
        pushSweptTube(
          b,
          Array.from({ length: 24 }, (_, k) => [Math.cos((k / 24) * TAU) * r, 0, Math.sin((k / 24) * TAU) * r * 0.78]),
          () => 0.015,
          { closed: true, tubularSegs: 28, radialSegs: 6, sx: 1.8, sy: 0.25, color: robotCrib ? 0xd8f2ff : 0xfff8ec, glow: 1.35 }
        );
      }
    }, false);
    breathFog.position.set(0.08, 0.46, 0.96);
    breathFog.rotation.x = 0.20;
    lidPivot.add(breathFog);

    const noseBreath = piece((b) => {
      pushSweptTube(
        b,
        [[0.12, 0.02, 0.28], [0.22, 0.16, 0.40], [0.18, 0.36, 0.46]],
        (u) => Math.sin(u * Math.PI) * 0.024,
        { tubularSegs: 20, radialSegs: 8, sx: 1.6, sy: 0.4, color: robotSleeper ? 0x9ce8ff : 0xfff8ec, glow: 1.28 }
      );
    }, false);
    cradle.add(noseBreath);

    const heroFlake = piece((b) => {
      pushFrostCrystal(b, 0, 0, 0, 0.052, robotCrib ? 0xd8f4ff : 0xfff2c8, 2.15);
    }, false);
    cradle.add(heroFlake);

    const applyWake = (t) => {
      const fogK = smoother(clamp((t - 0.3) / 1.8, 0, 1)) * (1 - smoother(clamp((t - 4.0) / 3.5, 0, 1)) * 0.65);
      breathFog.scale.setScalar(Math.max(0.01, fogK));

      const latchK = smoother(clamp((t - 1.1) / 0.9, 0, 1));
      for (let i = 0; i < latchDogs.length; i++) {
        latchDogs[i].rotation.y = latchK * (i % 2 === 0 ? 1.45 : -1.45);
      }

      const openK = smoother(clamp((t - 1.8) / 4.4, 0, 1));
      lidPivot.rotation.x = -openK * 0.68;

      // In BOTH Cozy (Cozy Sleeper / Robot Crib) and War (Robot Sleeper / Cozy Crib), the sleeper double-blinks awake & looks up!
      const wakeK = smoother(clamp((t - 2.6) / 4.2, 0, 1));
      const rawOpen = smoother(clamp((t - 2.4) / 2.2, 0, 1));
      const blink1 = Math.exp(-(((t - 3.5) / 0.16) ** 2));
      const blink2 = Math.exp(-(((t - 5.7) / 0.14) ** 2));
      const eyeOpenK = clamp(rawOpen * (1 - blink1 * 0.92) * (1 - blink2 * 0.88), 0, 1);
      updateDormouse(t, wakeK, eyeOpenK);

      const breathCycle = (t * 0.38) % 1;
      noseBreath.visible = openK > 0.15;
      noseBreath.position.y = breathCycle * 0.18;
      noseBreath.scale.setScalar(Math.sin(breathCycle * Math.PI) * openK);

      const flakeU = smoother(clamp((t - 2.2) / 6.8, 0, 1));
      heroFlake.position.set(
        lerp(0.38, 0.24, flakeU) + Math.sin(t * 1.5) * 0.04 * (1 - flakeU),
        lerp(0.92, 0.08, flakeU),
        lerp(0.48, 0.42, flakeU)
      );
      heroFlake.rotation.set(t * 0.65, t * 0.85, 0.3);
    };

    applyWake(0);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applyWake(t); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}
