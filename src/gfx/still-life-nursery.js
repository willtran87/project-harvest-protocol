// @ts-check
// Chapter II Interlude ('nursery' — Course 7, "Forty-One Paper Lanterns"):
//   1. 'candle_cake':      Clean-shaded 64-seg Lambeth ribbon cake with 41 wax-dripped candles, swan & relight sparks
//   2. 'paper_lanterns':   Sculpted Porcelain-and-Origami Swan Boat ferrying a glowing steamer basket -> 6-Wheeled Nursery Hauler!
//   3. 'hatchling_cradle': Twin sculpted Noodle-Newt hatchlings (recessed lashed eyelids, fluttering gills & live-breathing spines)
import * as THREE from 'three';
import { Builder, setSoft, setMatClass, setDetail } from './build.js';
import { Theme } from '../core/theme.js';
import { clamp, lerp, smooth } from '../core/util.js';
import { pushSweptTube, pushPaintedGeo, lerpHex, smoother, addCloudSteamPlume } from './still-life-sculpt.js';
import {
  studioCleanMat,
  pushThickShell,
  createAbyssalPlane,
  pushCuppedPetal,
  createDeformableTube,
} from './still-life-kit.js';

const TAU = Math.PI * 2;

/**
 * Scene 1 of 'nursery': 64-Segment Lambeth Ribbon Cake with 41 Relighting Beeswax Candles ('candle_cake')
 * @param {0 | 1} [layerOverride]
 */
export function buildCandleCakePiece(layerOverride) {
  const prevIdx = Theme.idx, prevName = Theme.name;
  const war = (layerOverride ?? Theme.idx) === 1;
  Theme.idx = war ? 1 : 0;
  Theme.name = war ? 'horror' : 'cozy';

  const mat = studioCleanMat(war, { rim: 0.20 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group();
  /** @type {Array<{ dispose: () => void }>} */
  const disposables = [mat, glowMat];

  /** @param {(b: Builder) => void} fn */
  const piece = (fn, shadow = true) => {
    const b = new Builder();
    b.ao = war ? 0.18 : 0.12;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 0.92 : 1.32);
    setDetail(0);

    const stage = new THREE.Group();
    stage.rotation.set(0.22, 0, -0.10);
    root.add(stage);

    const spinGrp = new THREE.Group();
    spinGrp.position.y = -0.32;
    stage.add(spinGrp);

    const tiers = [
      { r: 1.04, y0: -0.22, h: 0.36, cRing: 0.90, n: 18, col: 0xf4dfbe, hi: 0xfcf4e4, rib: 0x388fa6, swagN: 12 },
      { r: 0.73, y0: 0.14, h: 0.32, cRing: 0.61, n: 14, col: 0xf6d8e0, hi: 0xfdf0f4, rib: 0xdc7844, swagN: 10 },
      { r: 0.45, y0: 0.46, h: 0.28, cRing: 0.34, n: 9, col: 0xf5e2c4, hi: 0xfdf7ea, rib: 0x388fa6, swagN: 8 },
    ];

    spinGrp.add(piece((b) => {
      if (!war) {
        const standProf = [
          [0.005, -0.52], [0.54, -0.52], [0.56, -0.47], [0.40, -0.43], [0.22, -0.35],
          [0.28, -0.27], [1.14, -0.25], [1.22, -0.21], [1.18, -0.19], [0.005, -0.21],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        const standGeo = new THREE.LatheGeometry(standProf, 72);
        const sp = standGeo.attributes.position;
        for (let i = 0; i < sp.count; i++) {
          const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
          const r = Math.hypot(x, z);
          const scallop = r > 1.08 ? 1 + 0.022 * Math.cos(Math.atan2(z, x) * 28) : 1;
          sp.setXYZ(i, x * scallop, y, z * scallop);
        }
        pushPaintedGeo(b, standGeo, (x, y, z) => {
          const r = Math.hypot(x, z);
          if (r > 1.15 && y > -0.23) return 0xe4b656;
          return y < -0.30 ? 0xe4d6bc : 0xf8f0e0;
        }, { matClass: 2, detail: 0 });

        for (const tr of tiers) {
          const tierProf = [
            [0.005, tr.y0], [tr.r * 1.01, tr.y0], [tr.r * 1.005, tr.y0 + tr.h * 0.5],
            [tr.r * 0.995, tr.y0 + tr.h], [0.005, tr.y0 + tr.h + 0.008],
          ].map(([r, y]) => new THREE.Vector2(r, y));
          const tGeo = new THREE.LatheGeometry(tierProf, 64);
          pushPaintedGeo(b, tGeo, (_x, y) => {
            const u = clamp((y - tr.y0) / tr.h, 0, 1);
            const ridge = Math.sin(u * Math.PI * 8) * 0.08;
            return lerpHex(tr.col, tr.hi, clamp(u * 0.85 + ridge, 0, 1));
          }, { matClass: 6, detail: 0 });

          setMatClass(4); setDetail(0);
          b.cyl(tr.rib, tr.r * 1.014, tr.r * 1.016, 0.060, 64, 0, tr.y0 + 0.045, 0);
          setMatClass(-1);

          for (let sw = 0; sw < tr.swagN; sw++) {
            const a0 = (sw / tr.swagN) * TAU;
            const a1 = ((sw + 1) / tr.swagN) * TAU;
            /** @type {Array<[number, number, number]>} */
            const swagPts = [];
            for (let k = 0; k <= 10; k++) {
              const u = k / 10;
              const a = lerp(a0, a1, u);
              const sag = Math.sin(u * Math.PI) * 0.095;
              const rr = tr.r * 1.016;
              swagPts.push([Math.cos(a) * rr, tr.y0 + tr.h - 0.035 - sag, Math.sin(a) * rr]);
            }
            pushSweptTube(b, swagPts, () => 0.019, {
              tubularSegs: 16, radialSegs: 8, squareness: 0.20, color: 0xfffaf2, matClass: 6, detail: 0,
            });
          }

          const shells = tr.swagN * 2;
          setMatClass(6); setDetail(0);
          for (let p = 0; p < shells; p++) {
            const a = (p / shells) * TAU;
            b.ball(0xfffaf2, 0.025, 2, Math.cos(a) * tr.r * 0.99, tr.y0 + tr.h + 0.006, Math.sin(a) * tr.r * 0.99, 1.35, 0.72, 0.95);
          }
          // Piped Lambeth buttercream drop-rosettes & metallic sugar-pearl dragées at each swag junction
          for (let sw = 0; sw < tr.swagN; sw++) {
            const sa = (sw / tr.swagN) * TAU;
            const rx = Math.cos(sa) * tr.r * 1.022;
            const rz = Math.sin(sa) * tr.r * 1.022;
            const ry = tr.y0 + tr.h - 0.035;
            b.ball(sw % 2 === 0 ? 0xffd2de : 0xfff6e4, 0.024, 1, rx, ry, rz);
            setMatClass(2);
            b.ball(0xf2ca68, 0.010, 1, rx * 1.012, ry, rz * 1.012);
            b.ball(0xf2ca68, 0.0085, 1, Math.cos(sa + Math.PI / tr.swagN) * tr.r * 1.02, tr.y0 + tr.h - 0.142, Math.sin(sa + Math.PI / tr.swagN) * tr.r * 1.02);
            setMatClass(6);
          }
          setMatClass(-1);

          for (let ci = 0; ci < tr.n; ci++) {
            const a = (ci / tr.n) * TAU;
            const cx = Math.cos(a) * tr.cRing;
            const cz = Math.sin(a) * tr.cRing;
            const cy = tr.y0 + tr.h;
            const waxCol = ci % 2 ? 0xfbe8b8 : 0xf4cf84;
            pushSweptTube(
              b,
              [[cx, cy, cz], [cx, cy + 0.07, cz], [cx, cy + 0.135, cz]],
              (u) => lerp(0.019, 0.0145, u) * (1 + 0.07 * Math.sin(u * 18 + ci)),
              { tubularSegs: 10, radialSegs: 10, color: (u) => lerpHex(waxCol, 0xfff8dc, u), matClass: 6, detail: 0 }
            );
            const da = a + (ci % 3 - 1) * 0.9;
            pushSweptTube(
              b,
              [[cx + Math.cos(da) * 0.015, cy + 0.13, cz + Math.sin(da) * 0.015], [cx + Math.cos(da) * 0.017, cy + 0.065, cz + Math.sin(da) * 0.017]],
              (u) => (u > 0.75 ? 0.0065 : 0.0045),
              { tubularSegs: 6, radialSegs: 5, color: 0xfff6d6, matClass: 6, detail: 0 }
            );
            setMatClass(2);
            b.cyl(0x3a2416, 0.0028, 0.0032, 0.022, 6, cx, cy + 0.145, cz);
            setMatClass(-1);
            b.gball(0xffcf6a, 1.45, 0.017, 1, cx, cy + 0.132, cz, 1.1, 0.55, 1.1);
          }
        }

        for (const s of [-1, 1]) {
          pushCuppedPetal(b, {
            length: 0.16, width: 0.09, cup: 0.028, curl: 0.03,
            baseColor: 0xc86038, tipColor: 0xf4986a,
            pos: [0, 0.19, 0.75], rotY: s * 1.35, pitch: 1.15,
          });
          pushSweptTube(
            b,
            [[0, 0.18, 0.76], [s * 0.09, 0.06, 0.88], [s * 0.16, -0.08, 1.04]],
            (u) => lerp(0.024, 0.016, u),
            { tubularSegs: 14, radialSegs: 6, sx: 1.8, sy: 0.35, color: 0xdc7844, matClass: 4, detail: 0 }
          );
        }

        // Spun-Sugar Swan Centerpiece
        setMatClass(6); setDetail(0);
        b.ball(0xfdf6ea, 0.095, 3, 0, 0.79, -0.02, 0.85, 0.68, 1.32);
        setMatClass(-1);
        pushSweptTube(
          b,
          [[0, 0.80, 0.07], [0, 0.92, 0.12], [0, 1.02, 0.05], [0, 0.99, 0.13]],
          (u) => lerp(0.026, 0.010, u),
          { tubularSegs: 22, radialSegs: 10, color: (u) => (u > 0.88 ? 0xe89434 : 0xfffaf2), matClass: 6, detail: 0 }
        );
        for (const s of [-1, 1]) {
          for (let w = 0; w < 3; w++) {
            pushCuppedPetal(b, {
              length: 0.22 - w * 0.03, width: 0.095, cup: 0.025, curl: 0.04,
              baseColor: 0xfcf2e4, tipColor: 0xf4b6cc,
              pos: [s * 0.055, 0.81 + w * 0.022, -0.02 - w * 0.03],
              rotY: -s * (0.45 + w * 0.22), pitch: 0.78 + w * 0.16,
            });
          }
        }
        // Spun-sugar miniature rosebuds & mint leaves framing the swan centerpiece
        for (let rb = 0; rb < 5; rb++) {
          const ra = (rb / 5) * TAU + 0.3;
          const rx = Math.cos(ra) * 0.18, rz = Math.sin(ra) * 0.18 - 0.02;
          for (let pet = 0; pet < 4; pet++) {
            pushCuppedPetal(b, {
              length: 0.052, width: 0.038, cup: 0.012, curl: 0.008,
              baseColor: 0xe6688a, tipColor: 0xffdce6,
              pos: [rx, 0.745, rz], rotY: (pet / 4) * TAU + rb, pitch: 0.52, uSegs: 6, vSegs: 5,
            });
          }
          pushCuppedPetal(b, {
            length: 0.068, width: 0.032, cup: 0.006, curl: 0.012,
            baseColor: 0x3b8a42, tipColor: 0x9ce27e,
            pos: [rx * 1.12, 0.742, rz * 1.12], rotY: -ra + Math.PI / 2, pitch: 1.25, uSegs: 6, vSegs: 5,
          });
        }
      } else {
        // Clean-Shaded War Twin: High-Detail 3-Tiered Robotic Cryo-Telemetry Drum with 41 Caged Vacuum/Indicator Bulbs (`detail: 0`)!
        const baseProf = [
          [0.005, -0.52], [0.66, -0.52], [0.68, -0.45], [0.46, -0.40], [1.20, -0.26], [1.22, -0.19], [0.005, -0.19],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(b, new THREE.LatheGeometry(baseProf, 56), (_x, y) => (y > -0.25 ? 0x384a62 : 0x1b2432), { matClass: 1, detail: 0 });

        // 6 Radial Bolted Stabilizer Outrigger Gussets + Analog Bourdon Pressure Dials & Brass Handwheels
        setMatClass(1); setDetail(0);
        for (let g = 0; g < 6; g++) {
          const ga = (g / 6) * TAU + 0.26;
          const gx = Math.cos(ga), gz = Math.sin(ga);
          b.cbox(0x4c627e, 0.085, 0.16, 0.34, gx * 0.86, -0.36, gz * 0.86, 0.012, -0.35, -ga + Math.PI / 2, 0);
          b.ball(0xa8c2de, 0.020, 1, gx * 1.12, -0.20, gz * 1.12);
          if (g % 2 === 0) {
            b.cyl(0xdca032, 0.052, 0.056, 0.032, 16, gx * 1.02, -0.04, gz * 1.02, Math.PI / 2, 0, -ga + Math.PI / 2);
            setMatClass(2);
            b.cyl(0xf4eee0, 0.040, 0.040, 0.036, 16, gx * 1.024, -0.04, gz * 1.024, Math.PI / 2, 0, -ga + Math.PI / 2);
            setMatClass(1);
          } else {
            b.torus(0xd8823c, 0.048, 0.008, gx * 1.05, -0.04, gz * 1.05, 0, ga + Math.PI / 2, 0, 14);
          }
        }

        for (let ti = 0; ti < tiers.length; ti++) {
          const tr = tiers[ti];
          setMatClass(1); setDetail(0);
          // Recessed dark mechanical drum core + upper/lower bolted flange rings
          b.cyl(0x232f40, tr.r * 0.96, tr.r * 0.98, tr.h * 0.90, 48, 0, tr.y0 + tr.h * 0.46, 0);
          b.cyl(0x3a4d66, tr.r * 1.01, tr.r * 1.01, 0.036, 48, 0, tr.y0 + tr.h * 0.92, 0);
          b.torus(0x7692b4, tr.r * 1.015, 0.018, 0, tr.y0 + tr.h * 0.94, 0, Math.PI / 2, 0, 0, 48);
          b.torus(0x526a88, tr.r * 1.005, 0.016, 0, tr.y0 + 0.035, 0, Math.PI / 2, 0, 0, 48);

          // Segmented armored wall plates + vertical cooling louver vents + amber/steel bus stanchions
          for (let f = 0; f < 12; f++) {
            const fa = (f / 12) * TAU;
            const fx = Math.cos(fa) * tr.r * 0.985;
            const fz = Math.sin(fa) * tr.r * 0.985;
            b.cbox(0x526a88, 0.044, tr.h * 0.80, 0.075, fx, tr.y0 + tr.h * 0.46, fz, 0.008, 0, -fa, 0);
            if (f % 3 === 0) {
              b.cbox(0xe2a234, 0.024, 0.045, 0.082, fx, tr.y0 + tr.h * 0.72, fz, 0.003, 0, -fa, 0);
            }
            const midA = fa + Math.PI / 12;
            const vx = Math.cos(midA) * tr.r * 0.965;
            const vz = Math.sin(midA) * tr.r * 0.965;
            for (let lv = -1; lv <= 1; lv++) {
              b.cbox(0x141c28, 0.095, 0.022, 0.030, vx, tr.y0 + tr.h * 0.46 + lv * 0.055, vz, 0.003, 0, -midA + Math.PI / 2, 0);
            }
          }

          // Concentric Deck Power-Bus Conduit Ring feeding all bulbs on this tier
          b.torus(0x4c6482, tr.cRing, 0.011, 0, tr.y0 + tr.h + 0.012, 0, Math.PI / 2, 0, 0, 48);
          setMatClass(-1);
          b.torus(0x6ad4ff, tr.r * 0.99, 0.007, 0, tr.y0 + 0.065, 0, Math.PI / 2, 0, 0, 48);

          // 41 Robotic Caged Glass Telemetry Indicator Bulbs (Stepped Socket Base + Open Crossed Wire Guard Cage!)
          for (let ci = 0; ci < tr.n; ci++) {
            const a = (ci / tr.n) * TAU;
            const cx = Math.cos(a) * tr.cRing;
            const cz = Math.sin(a) * tr.cRing;
            const by = tr.y0 + tr.h;

            setMatClass(1);
            // Stepped industrial bayonet/screw bulb socket + knurled amber collar + radial bus tap
            b.cyl(0x283648, 0.038, 0.043, 0.026, 14, cx, by + 0.013, cz);
            b.cyl(0x7894b6, 0.031, 0.035, 0.026, 14, cx, by + 0.036, cz);
            b.torus(0xe2a436, 0.033, 0.005, cx, by + 0.048, cz, Math.PI / 2, 0, 0, 14);
            // Open 2-Arch Robotic Wire Guard Cage + Upper Guard Ring silhouetting over the luminous bulb!
            b.torus(0x98b4d4, 0.043, 0.0042, cx, by + 0.094, cz, 0, a, 0, 16);
            b.torus(0x98b4d4, 0.043, 0.0042, cx, by + 0.094, cz, 0, a + Math.PI / 2, 0, 16);
            b.torus(0xb4cce8, 0.028, 0.0038, cx, by + 0.130, cz, Math.PI / 2, 0, 0, 14);
          }
          setMatClass(-1);
        }

        // Braided Inter-Tier Telemetry Conduit Cables bridging the 3 tiers (`4` quadrants)
        for (let cb = 0; cb < 4; cb++) {
          const ca = (cb / 4) * TAU + 0.38;
          const ux = Math.cos(ca), uz = Math.sin(ca);
          pushSweptTube(
            b,
            [[ux * 0.80, 0.12, uz * 0.80], [ux * 0.78, 0.24, uz * 0.78], [ux * 0.73, 0.34, uz * 0.73]],
            () => 0.012,
            { tubularSegs: 10, radialSegs: 6, color: 0x5c7696, matClass: 1, detail: 0 }
          );
          pushSweptTube(
            b,
            [[ux * 0.56, 0.44, uz * 0.56], [ux * 0.54, 0.54, uz * 0.54], [ux * 0.49, 0.62, uz * 0.49]],
            () => 0.011,
            { tubularSegs: 10, radialSegs: 6, color: 0x5c7696, matClass: 1, detail: 0 }
          );
        }

        // Robotic Multi-Ring Gyro-Telemetry Turret & Optical Sensor Spire Centerpiece (`y = 0.74 .. 1.12`)!
        setMatClass(1); setDetail(0);
        b.cyl(0x324258, 0.165, 0.185, 0.06, 32, 0, 0.77, 0);
        b.cyl(0x526a88, 0.115, 0.145, 0.07, 28, 0, 0.83, 0);
        b.torus(0x88a4c6, 0.152, 0.011, 0, 0.91, 0, 1.18, 0.35, 0, 32);
        b.torus(0xe2a436, 0.132, 0.009, 0, 0.91, 0, -1.12, -0.55, 0, 32);
        for (let sn = 0; sn < 4; sn++) {
          const sa = (sn / 4) * TAU + 0.78;
          const sx = Math.cos(sa) * 0.118, sz = Math.sin(sa) * 0.118;
          b.cyl(0x647e9e, 0.028, 0.032, 0.045, 14, sx, 0.91, sz, Math.PI / 2, 0, -sa + Math.PI / 2);
        }
        b.cyl(0x465c78, 0.078, 0.105, 0.055, 24, 0, 1.01, 0);
        b.cyl(0x98b4d4, 0.012, 0.022, 0.11, 12, 0, 1.08, 0);
        setMatClass(2);
        b.ball(0x42688c, 0.082, 2, 0, 0.91, 0, 1.0, 1.18, 1.0);
        setMatClass(-1);
        b.gball(0x72d8ff, 2.35, 0.058, 2, 0, 0.91, 0, 0.95, 1.25, 0.95);
        b.gball(0xff78dc, 2.35, 0.022, 1, 0, 1.14, 0);
      }
    }));

    /** @type {Array<{ grp: THREE.Group, angle: number }>} */
    const flames = [];
    tiers.forEach((tr) => {
      for (let ci = 0; ci < tr.n; ci++) {
        const a = (ci / tr.n) * TAU;
        const fx = Math.cos(a) * tr.cRing;
        const fy = war ? (tr.y0 + tr.h + 0.090) : (tr.y0 + tr.h + 0.155);
        const fz = Math.sin(a) * tr.cRing;
        const fg = piece((b) => {
          if (!war) {
            pushSweptTube(
              b,
              [[0, -0.008, 0], [0, 0.026, 0], [0, 0.068, 0]],
              (u) => (0.006 + Math.sin(Math.pow(u, 0.65) * Math.PI) * 0.022) * (1 - u * 0.45),
              { tubularSegs: 12, radialSegs: 8, color: 0xffad38, glow: 2.05 }
            );
            b.gball(0xffffe4, 2.55, 0.013, 1, 0, 0.016, 0, 0.72, 1.45, 0.72);
          } else {
            // Luminous Domed Telemetry Bulb Envelope + White-Hot Tungsten/Plasma Filament Coil shining inside the Open Wire Cage!
            const bulbCol = ci % 3 === 0 ? 0x62d8ff : 0xff6ee0;
            b.gball(bulbCol, 1.85, 0.029, 2, 0, 0.002, 0, 1.0, 1.38, 1.0);
            b.gcyl(0xfff6ff, 2.75, 0.007, 0.007, 0.044, 8, 0, 0.002, 0);
            b.gball(0xffffff, 2.65, 0.013, 1, 0, 0.012, 0);
          }
        }, false);
        fg.position.set(fx, fy, fz);
        spinGrp.add(fg);
        flames.push({ grp: fg, angle: a });
      }
    });

    /** @type {THREE.Group[]} */
    const sparks = [];
    for (let s = 0; s < 6; s++) {
      const sg = piece((b) => {
        if (war) {
          b.gball(0x72d8ff, 2.55, 0.014, 1, 0, 0, 0, 1.35, 0.75, 1.35);
          b.gball(0xff94e8, 2.45, 0.009, 1, 0, 0.004, 0);
        } else {
          b.gball(0xfff0a6, 2.45, 0.011, 1);
        }
      }, false);
      spinGrp.add(sg);
      sparks.push(sg);
    }

    const applyFlames = (t) => {
      spinGrp.rotation.y = -0.16 + Math.sin(t * 0.24) * 0.24;
      const draftAng = (t * 0.78) % TAU;
      for (let i = 0; i < flames.length; i++) {
        const F = flames[i];
        let da = ((F.angle - draftAng) % TAU + TAU) % TAU;
        if (da > Math.PI) da -= TAU;
        const dip = Math.exp(-(da * da) / 0.11) * smooth(clamp((t - 1.0) / 1.4, 0, 1));
        const help = Math.exp(-(((Math.abs(da) - 0.36) / 0.22) ** 2)) * -Math.sign(da) * 0.68;
        if (!war) {
          const tx = -Math.sin(F.angle);
          const tz = Math.cos(F.angle);
          const flicker = 0.93 + 0.09 * Math.sin(t * 9.2 + i * 1.7);
          const sc = lerp(1.0, 0.36, dip) * flicker + Math.abs(help) * 0.24;
          F.grp.scale.set(sc * 0.92, sc * 1.12, sc * 0.92);
          F.grp.rotation.set(tz * help + Math.sin(t * 5.0 + i) * 0.07, 0, -tx * help + Math.cos(t * 4.5 + i) * 0.07);
        } else {
          // Robotic Telemetry Bulb Pulse: crisp voltage dip & neighbor-relay boost inside fixed glass cage (`0` candle sway!)
          const hum = 0.95 + 0.06 * Math.sin(t * 18.0 + i * 2.1);
          const sc = clamp(lerp(1.0, 0.22, dip) * hum + Math.abs(help) * 0.32, 0.18, 1.35);
          F.grp.scale.set(sc, lerp(0.45, 1.08, sc), sc);
          F.grp.rotation.set(0, 0, 0);
        }
      }

      for (let s = 0; s < sparks.length; s++) {
        const ti = s % 3;
        const side = s < 3 ? 1 : -1;
        const tr = tiers[ti];
        const u = (t * 1.8 + s * 0.31) % 1;
        const aCur = draftAng + side * lerp(0.36, 0.02, u);
        const fy = war
          ? (tr.y0 + tr.h + 0.022 + Math.sin(u * Math.PI) * 0.055)
          : (tr.y0 + tr.h + 0.185 + Math.sin(u * Math.PI) * 0.045);
        sparks[s].visible = t > 1.2;
        sparks[s].position.set(Math.cos(aCur) * tr.cRing, fy, Math.sin(aCur) * tr.cRing);
        sparks[s].scale.setScalar(Math.sin(u * Math.PI));
      }
    };

    applyFlames(0);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applyFlames(t); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}

/**
 * Scene 2 of 'nursery' (NEW CONCEPT):
 *   - Market: Sculpted Porcelain-and-Folded-Paper Swan Boat gliding across dark water, cradling a glowing bamboo steamer basket between 28 sculpted feathers!
 *   - War:    Armored 6-Wheeled Nursery Convoy Hauler rolling protectively through shallow water with 41 synchronized glowing cradles in its bay!
 * @param {0 | 1} [layerOverride]
 */
export function buildPaperLanternsPiece(layerOverride) {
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
    b.ao = war ? 0.18 : 0.11;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 0.92 : 1.35);
    setDetail(0);

    const abyssal = createAbyssalPlane(-0.46);
    root.add(abyssal.mesh);
    disposables.push(abyssal);

    const stage = new THREE.Group();
    stage.rotation.set(0.06, -0.56, 0);
    root.add(stage);

    const vesselGrp = new THREE.Group();
    stage.add(vesselGrp);

    /** @type {ReturnType<typeof createDeformableTube> | null} */
    let swanNeck = null;
    /** @type {THREE.Group | null} */
    let swanHead = null;
    /** @type {THREE.Group[]} */
    const wings = [];
    /** @type {THREE.Group[]} */
    const wheels = [];
    /** @type {THREE.Group | null} */
    let nurseryCore = null;
    /** @type {THREE.Group | null} */
    let basketSteam = null;

    if (!war) {
      // 1. Sculpted Porcelain-and-Origami Swan Boat Hull + Woven Bamboo Steamer Basket of Glowing Golden Eggs!
      vesselGrp.add(piece((b) => {
        // Double-walled graceful Swan Boat Hull (`pushThickShell`)
        pushThickShell(b, {
          uSegs: 72,
          vSegs: 24,
          pointFn: (u, v, isInner) => {
            const a = u * TAU;
            const ca = Math.cos(a), sa = Math.sin(a);
            // Pointed stern (-Z) and graceful breast (+Z)
            const pinchZ = 1 - 0.22 * Math.pow(Math.abs(sa), 3);
            const sternLift = sa < -0.2 ? Math.pow(-sa - 0.2, 2) * 0.34 * v : 0;
            const breastLift = sa > 0.3 ? Math.pow(sa - 0.3, 2) * 0.18 * v : 0;
            const rBase = (0.28 + Math.sin(v * Math.PI * 0.5) * 0.44) + (isInner ? -0.05 : 0);
            return [
              ca * rBase * 0.92 * pinchZ,
              -0.44 + v * 0.36 + sternLift + breastLift + (isInner ? 0.04 * (1 - v) : 0),
              sa * rBase * 1.62,
            ];
          },
          colorFn: (_x, y, _z, isInner, v) => {
            if (v > 0.93) return 0xeac062;
            const base = lerpHex(0xede0c8, 0xfffaf0, clamp((y + 0.44) / 0.48, 0, 1));
            return isInner ? lerpHex(base, 0xf6dfba, 0.35) : base;
          },
          matClass: 2,
        });

        // 5 Upturned Tail Plumage Feathers at Stern (-Z)
        for (let tf = -2; tf <= 2; tf++) {
          pushCuppedPetal(b, {
            length: 0.44 - Math.abs(tf) * 0.04,
            width: 0.14,
            cup: 0.032,
            curl: 0.06,
            baseColor: 0xf4e4c8,
            midColor: 0xfffaf2,
            tipColor: 0xffd2e0,
            pos: [tf * 0.065, -0.06, -0.96 + Math.abs(tf) * 0.04],
            rotY: Math.PI + tf * 0.18,
            pitch: 0.68 + Math.abs(tf) * 0.06,
          });
        }

        // Sculpted Feathered Breast & Gilded Prow Collar seamlessly blending the Swan Neck into the Gondola Bow!
        setMatClass(2); setDetail(0);
        b.ball(0xf8eee0, 0.185, 2, 0, -0.15, 0.68, 1.08, 0.62, 1.32);
        b.torus(0xeac062, 0.152, 0.012, 0, -0.11, 0.69, Math.PI / 2 - 0.25, 0, 0, 24);
        for (let pf = -2; pf <= 2; pf++) {
          pushCuppedPetal(b, {
            length: 0.22 - Math.abs(pf) * 0.02,
            width: 0.11,
            cup: 0.024,
            curl: 0.035,
            baseColor: 0xf2e4cc,
            midColor: 0xfffaf2,
            tipColor: 0xffe4b8,
            pos: [pf * 0.055, -0.10, 0.66 - Math.abs(pf) * 0.04],
            rotY: Math.PI + pf * 0.28,
            pitch: 1.15,
            uSegs: 10,
            vSegs: 8,
          });
        }

        // Hand-Woven Bamboo Steamer Basket nestled between the Swan's wings!
        setMatClass(2); setDetail(0);
        const bProf = [
          [0.005, -0.26], [0.46, -0.26], [0.48, -0.02], [0.45, 0.0], [0.43, -0.22], [0.005, -0.22],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(b, new THREE.LatheGeometry(bProf, 56), (x, y, z) => {
          const weave = Math.sin(Math.atan2(z, x) * 32 + y * 55) > 0.2 ? 0.25 : 0;
          const rim = Math.abs(y + 0.03) < 0.022 || Math.abs(y + 0.14) < 0.018;
          return rim ? 0x9c6830 : lerpHex(0xcfa05a, 0xe8be78, weave);
        }, { matClass: 6, detail: 0 });

        // Silk Parade Ribbon Sash + Softly Glowing Clutch of Warm Golden Eggs/Buns inside the basket!
        setMatClass(4); setDetail(0);
        b.cyl(0xdc7844, 0.486, 0.486, 0.042, 56, 0, -0.09, 0);
        // Gilded porcelain scrollwork filigree along port & starboard gunwales + hanging miniature paper bow-lantern!
        setMatClass(2);
        for (const gs of [-1, 1]) {
          pushSweptTube(
            b,
            [[gs * 0.62, -0.07, -0.48], [gs * 0.66, -0.10, 0.0], [gs * 0.56, -0.06, 0.48]],
            () => 0.012,
            { tubularSegs: 18, radialSegs: 6, color: 0xeac062, matClass: 2, detail: 0 }
          );
        }
        // Warm miniature paper bow-lantern with gilded caps & crimson silk tassel suspended forward of the breast collar
        b.cyl(0xdca032, 0.036, 0.040, 0.016, 14, 0, -0.14, 0.92);
        b.cyl(0xdca032, 0.034, 0.030, 0.016, 14, 0, -0.27, 0.92);
        b.cyl(0xc83c2b, 0.008, 0.016, 0.065, 8, 0, -0.32, 0.92);
        // Delicate pink lotus petals tucked around the bamboo steamer basket rim
        for (let lp = 0; lp < 6; lp++) {
          const la = (lp / 6) * TAU + 0.4;
          pushCuppedPetal(b, {
            length: 0.14, width: 0.085, cup: 0.018, curl: 0.022,
            baseColor: 0xf4b6cc, tipColor: 0xfff2f6,
            pos: [Math.cos(la) * 0.49, -0.02, Math.sin(la) * 0.49],
            rotY: -la + Math.PI / 2, pitch: 1.05, uSegs: 8, vSegs: 6,
          });
        }
        setMatClass(-1);
        b.gball(0xffd878, 2.25, 0.058, 2, 0, -0.205, 0.92, 0.88, 1.12, 0.88);
        for (let e = 0; e < 9; e++) {
          const a = e === 0 ? 0 : ((e - 1) / 8) * TAU;
          const rr = e === 0 ? 0 : 0.23;
          const ex = Math.cos(a) * rr, ez = Math.sin(a) * rr;
          b.gball(e % 2 ? 0xffd878 : 0xffe89e, 1.75, 0.098, 2, ex, -0.06, ez, 0.92, 1.18, 0.92);
          b.gball(0xffffea, 2.25, 0.038, 1, ex, -0.02, ez);
        }
      }));

      // 2. Live-Flexing Graceful S-Curved Swan Neck (`createDeformableTube`) + Sculpted Crowned Swan Head!
      swanNeck = createDeformableTube(mat, {
        tubularSegs: 44,
        radialSegs: 18,
        radiusFn: (u) => lerp(0.145, 0.068, Math.pow(u, 0.72)),
        colorFn: (u, ang) => lerpHex(0xf2e4cc, 0xfffcf6, clamp(u * 0.65 + 0.35 * Math.sin(ang), 0, 1)),
        matClass: 2,
        detail: 0,
        upHint: [0, 0, -1],
      });
      vesselGrp.add(swanNeck.mesh);
      disposables.push(swanNeck.geo);

      swanHead = new THREE.Group();
      vesselGrp.add(swanHead);
      swanHead.add(piece((b) => {
        setMatClass(2); setDetail(0);
        const hGeo = new THREE.SphereGeometry(0.105, 40, 28);
        hGeo.scale(0.86, 0.88, 1.24);
        pushPaintedGeo(b, hGeo, (_x, y) => lerpHex(0xf4e8d2, 0xfffdf8, clamp((y + 0.08) / 0.16, 0, 1)), { matClass: 2, detail: 0 });
        // Characteristic Mute-Swan Basal Knob + Sculpted Warm Persimmon Bill!
        b.ball(0x281e1c, 0.036, 2, 0, 0.028, 0.115, 0.9, 0.85, 1.1);
        pushSweptTube(
          b,
          [[0, -0.008, 0.11], [0, -0.022, 0.22], [0, -0.032, 0.30]],
          (u) => lerp(0.052, 0.022, u),
          { tubularSegs: 16, radialSegs: 10, sx: 1.18, sy: 0.56, color: (u) => (u > 0.86 ? 0x281e1c : 0xe87424), matClass: 2, detail: 0 }
        );
        // Serene Lashed Dark Eyes + Miniature Gilded Origami Crown!
        for (const s of [-1, 1]) {
          b.ball(0x1e120e, 0.022, 2, s * 0.072, 0.022, 0.055);
          b.gball(0xffffff, 2.0, 0.007, 1, s * 0.078, 0.030, 0.068);
        }
        for (let k = 0; k < 5; k++) {
          const ka = (k / 5) * TAU;
          pushCuppedPetal(b, {
            length: 0.065, width: 0.035, cup: 0.008, curl: 0.01,
            baseColor: 0xd8a23c, tipColor: 0xffe896,
            pos: [Math.cos(ka) * 0.025, 0.088, Math.sin(ka) * 0.025 - 0.01],
            rotY: -ka, pitch: 0.38, uSegs: 6, vSegs: 6,
          });
        }
        setMatClass(-1);
      }));

      // 3. Articulated 3-Tier Layered Feathered Wings (`14` cupped feathers per wing = 28 sculpted feathers!)
      for (const s of [-1, 1]) {
        const wg = new THREE.Group();
        wg.position.set(s * 0.44, -0.14, 0.18);
        wg.add(piece((b) => {
          const rows = [
            { n: 5, len: 0.72, w: 0.20, y: 0.08, pitch: 1.05, tip: 0xffcade },
            { n: 5, len: 0.56, w: 0.18, y: 0.14, pitch: 0.88, tip: 0xffe8c2 },
            { n: 4, len: 0.40, w: 0.16, y: 0.19, pitch: 0.72, tip: 0xfffcf6 },
          ];
          for (const rw of rows) {
            for (let f = 0; f < rw.n; f++) {
              const fu = f / (rw.n - 1);
              pushCuppedPetal(b, {
                length: rw.len * (1 - fu * 0.18),
                width: rw.w,
                cup: 0.042,
                curl: 0.08,
                baseColor: 0xefe2ca,
                midColor: 0xfffaf2,
                tipColor: rw.tip,
                pos: [s * 0.04, rw.y - fu * 0.04, -fu * 0.42],
                rotY: Math.PI + s * (0.28 + fu * 0.24),
                pitch: rw.pitch,
                roll: -s * 0.32,
                uSegs: 16,
                vSegs: 10,
              });
            }
          }
        }));
        vesselGrp.add(wg);
        wings.push(wg);
      }

      basketSteam = piece((b) => addCloudSteamPlume(b, false, 0), false);
      basketSteam.position.set(0, 0.08, 0);
      vesselGrp.add(basketSteam);
    } else {
      // War Twin: High-Detail Armored 6x6 Cryo-Convoy APC/Hauler Shielding 41 Individual Sleeper Pod Cradles!
      vesselGrp.add(piece((b) => {
        // 1. Sloped Multi-Plate Armored Convoy Chassis & Command Cab Prow (`detail: 0` clean cel ramps!)
        const cabGeo = new THREE.BoxGeometry(1.08, 0.46, 2.34, 18, 10, 30);
        const cp = cabGeo.attributes.position;
        for (let i = 0; i < cp.count; i++) {
          let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
          if (z > 0.54 && y > -0.05) y -= (z - 0.54) * 0.36;
          if (z < -0.96 && y > -0.04) y -= (-0.96 - z) * 0.25;
          if (y > 0.04 && z > -0.66 && z < 0.54 && Math.abs(x) < 0.44) y = -0.01;
          cp.setXYZ(i, x * (y > 0.08 ? 0.88 : 1.0), y - 0.14, z);
        }
        pushPaintedGeo(b, cabGeo, (x, y, z) => {
          if (z > 0.70 && z < 1.02 && y > -0.09 && Math.abs(x) > 0.035 && Math.abs(x) < 0.35) return 0x162232;
          if (Math.abs(x) > 0.48 && Math.abs(y + 0.14) < 0.04 && Math.abs(z) < 0.65) return 0xdca032;
          return y > 0.01 ? 0x587292 : (y > -0.22 ? 0x3b4d64 : 0x222e3e);
        }, { matClass: 1, detail: 0 });

        setMatClass(1); setDetail(0);
        // 2. Front V-Plow Bull-Bar Bumper, Armored Radiator Louvers & Twin Recovery Tow Shackles
        b.cbox(0x283648, 1.14, 0.14, 0.12, 0, -0.28, 1.18, 0.018);
        b.cbox(0x4c6482, 0.54, 0.11, 0.08, 0, -0.24, 1.23, 0.012);
        for (let lv = -2; lv <= 2; lv++) {
          b.cbox(0x141c28, 0.38, 0.016, 0.03, 0, -0.15 + lv * 0.024, 1.19, 0.003);
        }
        pushSweptTube(
          b,
          [[-0.50, -0.26, 1.16], [-0.38, -0.14, 1.26], [0, -0.12, 1.29], [0.38, -0.14, 1.26], [0.50, -0.26, 1.16]],
          () => 0.022,
          { tubularSegs: 18, radialSegs: 8, color: 0x7692b4, matClass: 1, detail: 0 }
        );
        for (const s of [-1, 1]) {
          b.torus(0xe2a234, 0.034, 0.009, s * 0.32, -0.30, 1.25, 0, Math.PI / 2, 0, 12);
          // Headlight armored bezels
          b.cyl(0x465c78, 0.068, 0.072, 0.05, 16, s * 0.38, -0.21, 1.16, Math.PI / 2, 0, 0);
        }

        // 3. Recessed Split Armored Cockpit Frame, Brow Visor & Roof Sensor / Searchlight Suite (`z = 0.56 .. 1.05`)
        b.cbox(0x4c6482, 0.86, 0.045, 0.14, 0, 0.04, 0.86, 0.008, 0.36, 0, 0);
        b.cbox(0x526a88, 0.048, 0.16, 0.34, 0, -0.02, 0.86, 0.006, 0.52, 0, 0);
        // Cab Roof Turret Deck + Comms Radome + Twin Forward Searchlights + Swept Whip Antennas
        b.cbox(0x3a4d66, 0.76, 0.055, 0.32, 0, 0.11, 0.66, 0.010);
        b.cyl(0x647e9e, 0.11, 0.13, 0.06, 20, -0.18, 0.16, 0.64);
        b.ball(0x88a4c6, 0.088, 2, -0.18, 0.20, 0.64, 1.0, 0.55, 1.0);
        b.cyl(0x485e78, 0.052, 0.062, 0.05, 16, 0.18, 0.16, 0.66);
        for (const s of [-1, 1]) {
          b.cyl(0x5c7696, 0.036, 0.042, 0.07, 14, s * 0.28, 0.155, 0.80, Math.PI / 2, 0, 0);
          pushSweptTube(
            b,
            [[s * 0.34, 0.14, 0.54], [s * 0.37, 0.38, 0.44], [s * 0.40, 0.58, 0.28]],
            (u) => lerp(0.010, 0.003, u),
            { tubularSegs: 12, radialSegs: 6, color: 0x98b4d4, matClass: 1, detail: 0 }
          );
        }

        // 4. Side Reactive-Armor Skirt Plates, Wheel-Well Fenders, Hydraulic Bogie Struts & Twin Rear Exhaust Stacks!
        for (const s of [-1, 1]) {
          // Segmented reactive armor side pods & grab rails
          for (let sp = 0; sp < 4; sp++) {
            b.cbox(0x465c78, 0.08, 0.14, 0.36, s * 0.55, -0.14, -0.62 + sp * 0.42, 0.010);
          }
          // Wheel-well trapezoidal armored mudguards + angled hydraulic coil struts over all 3 axles
          for (const wz of [-0.74, 0.0, 0.74]) {
            b.cbox(0x324258, 0.18, 0.048, 0.44, s * 0.57, -0.09, wz, 0.008);
            // Hydraulic shock-absorber strut + chrome piston rod + swing-arm link
            pushSweptTube(
              b,
              [[s * 0.46, -0.14, wz + 0.06], [s * 0.55, -0.31, wz]],
              (u) => (u < 0.55 ? 0.026 : 0.016),
              { tubularSegs: 8, radialSegs: 8, color: (u) => (u < 0.55 ? 0xe2a234 : 0xc8dcf2), matClass: 1, detail: 0 }
            );
            pushSweptTube(
              b,
              [[s * 0.45, -0.26, wz - 0.12], [s * 0.56, -0.32, wz]],
              () => 0.020,
              { tubularSegs: 6, radialSegs: 6, color: 0x526a88, matClass: 1, detail: 0 }
            );
          }
          // Twin Rear Vertical Diesel/Cryo Exhaust Stacks with Perforated Heat Shields (`z = -1.04`)
          b.cyl(0x283648, 0.042, 0.046, 0.38, 14, s * 0.44, 0.08, -1.04);
          b.cyl(0x6c86a6, 0.052, 0.052, 0.22, 14, s * 0.44, 0.06, -1.04);
          pushSweptTube(
            b,
            [[s * 0.44, 0.27, -1.04], [s * 0.46, 0.33, -1.10]],
            () => 0.036,
            { tubularSegs: 8, radialSegs: 8, color: 0x3b4d64, matClass: 1, detail: 0 }
          );
        }
        // Rear armored tailgate bulkhead + chevron hazard bar + front armored drum winch & side cryo-cell racks
        b.cbox(0x36485e, 0.96, 0.24, 0.10, 0, -0.14, -1.14, 0.012);
        b.cbox(0xe2a234, 0.72, 0.04, 0.11, 0, -0.08, -1.15, 0.004);
        // Front bumper motorized steel-cable recovery drum winch (`z = 1.28`)
        b.cyl(0x202c3c, 0.048, 0.048, 0.26, 16, 0, -0.25, 1.28, 0, 0, Math.PI / 2);
        for (let wc = -3; wc <= 3; wc++) {
          b.torus(0x98b4d4, 0.050, 0.0055, wc * 0.032, -0.25, 1.28, 0, Math.PI / 2, 0, 14);
        }
        b.torus(0xe2a234, 0.030, 0.008, 0, -0.28, 1.34, 0, 0, 0, 12);
        // Side auxiliary cryo-electrolyte canisters & rear formation strobe masts
        for (const s of [-1, 1]) {
          b.cyl(0xd8823c, 0.038, 0.038, 0.20, 12, s * 0.58, -0.06, -0.38, Math.PI / 2, 0, 0);
          b.cbox(0x7c98b8, 0.09, 0.018, 0.028, s * 0.58, -0.06, -0.38, 0.003);
          b.cyl(0x88a4c6, 0.008, 0.012, 0.24, 8, s * 0.46, 0.14, -1.12);
        }

        // 5. Open Cryo-Bay Deck: Longitudinal Coolant Rails + 41 Individual Robotic Sleeper Pod Cradles!
        for (const cx of [-0.39, 0.0, 0.39]) {
          b.cyl(0x4c6482, 0.016, 0.016, 1.18, 10, cx, -0.01, -0.05, Math.PI / 2, 0, 0);
        }
        for (let i = 0; i < 41; i++) {
          const row = Math.floor(i / 7);
          const col = i % 7;
          const px = (col - 3) * 0.112;
          const pz = -0.54 + row * 0.19;
          const py = -0.005 + Math.sin(col) * 0.012;
          // Individual micro-sculpted metallic cryo-pod socket collar & head-shield cowling
          b.cbox(0x283648, 0.086, 0.042, 0.135, px, py - 0.012, pz, 0.008);
          b.cbox(0x647e9e, 0.092, 0.034, 0.042, px, py + 0.014, pz + 0.048, 0.006);
        }

        // 6. Reinforced Overhead Roll-Cage Gantry Arches + Longitudinal Roof Stringers!
        for (const rz of [-0.58, -0.20, 0.18, 0.50]) {
          pushSweptTube(
            b,
            [[-0.49, 0.02, rz], [-0.40, 0.35, rz], [0, 0.42, rz], [0.40, 0.35, rz], [0.49, 0.02, rz]],
            () => 0.030,
            { tubularSegs: 20, radialSegs: 8, squareness: 0.25, color: 0x6c86a6, matClass: 1, detail: 0 }
          );
          b.cbox(0xe2a234, 0.12, 0.028, 0.048, 0, 0.425, rz, 0.004);
        }
        for (const sx of [-0.26, 0.26]) {
          b.cbox(0x4c6482, 0.032, 0.026, 1.18, sx, 0.385, -0.04, 0.005);
        }

        // Glowing Headlights, Split Cockpit Telemetry Slits, Convoy Beacon & Rear Tail Lamps
        setMatClass(-1);
        for (const s of [-1, 1]) {
          b.gbox(0x72d8ff, 2.15, 0.26, 0.038, 0.032, s * 0.19, -0.025, 0.89, -0.38, 0, 0);
          b.gball(0xffd684, 2.45, 0.050, 2, s * 0.38, -0.21, 1.19);
          b.gball(0xffe6a8, 2.35, 0.028, 1, s * 0.28, 0.155, 0.84);
          b.gbox(0xff4e38, 2.15, 0.11, 0.032, 0.025, s * 0.36, -0.18, -1.19);
        }
        b.gball(0xff9c38, 2.45, 0.036, 2, 0.18, 0.20, 0.66);
        b.gbox(0x64d4ff, 1.85, 0.022, 0.014, 1.14, 0, 0.405, -0.04);
      }));

      // 41 Linked Pulsing Nursery Capsules nestled inside their Individual Robotic Pod Cradles!
      nurseryCore = piece((b) => {
        for (let i = 0; i < 41; i++) {
          const row = Math.floor(i / 7);
          const col = i % 7;
          const px = (col - 3) * 0.112;
          const pz = -0.54 + row * 0.19;
          const py = 0.018 + Math.sin(col) * 0.012;
          b.gball(i % 3 === 0 ? 0xffd284 : 0xff78dc, 2.25, 0.034, 1, px, py, pz - 0.008, 0.88, 0.95, 1.28);
        }
      }, false);
      vesselGrp.add(nurseryCore);

      // 6 Articulated Rotating 12-Lug Treaded Off-Road Wheels with Bolted Planetary Hubcaps!
      for (const s of [-1, 1]) {
        for (const wz of [-0.74, 0.0, 0.74]) {
          const wg = new THREE.Group();
          wg.position.set(s * 0.59, -0.32, wz);
          wg.add(piece((b) => {
            setMatClass(9); setDetail(0);
            b.cyl(0x181e28, 0.205, 0.205, 0.155, 28, 0, 0, 0, 0, 0, Math.PI / 2);
            b.torus(0x242e3c, 0.165, 0.028, s * 0.068, 0, 0, 0, Math.PI / 2, 0, 24);
            setMatClass(1);
            b.cyl(0x4c6482, 0.125, 0.125, 0.162, 20, 0, 0, 0, 0, 0, Math.PI / 2);
            b.cyl(0x7692b4, 0.065, 0.075, 0.176, 16, 0, 0, 0, 0, 0, Math.PI / 2);
            for (let bl = 0; bl < 6; bl++) {
              const ba = (bl / 6) * TAU;
              b.ball(0xc8dcf2, 0.013, 1, s * 0.086, Math.cos(ba) * 0.095, Math.sin(ba) * 0.095);
            }
            for (let lug = 0; lug < 12; lug++) {
              const la = (lug / 12) * TAU;
              b.cbox(0x283242, 0.162, 0.026, 0.038, 0, Math.cos(la) * 0.202, Math.sin(la) * 0.202, 0.005, la, 0, 0);
            }
            setMatClass(-1);
            b.torus(0x72d8ff, 0.048, 0.005, s * 0.090, 0, 0, 0, Math.PI / 2, 0, 16);
          }));
          vesselGrp.add(wg);
          wheels.push(wg);
        }
      }
    }

    // Standing V-Shaped Bow-Wake + 14 Backward-Streaming Concentric Water Ripples!
    const bowWake = piece((b) => {
      pushSweptTube(
        b,
        [[-0.95, -0.448, -0.85], [-0.48, -0.446, 0.35], [0, -0.444, 1.18], [0.48, -0.446, 0.35], [0.95, -0.448, -0.85]],
        (u) => 0.007 + Math.sin(u * Math.PI) * 0.013,
        { tubularSegs: 40, radialSegs: 6, color: war ? 0xff78dc : 0xffe49c, glow: 1.75 }
      );
    }, false);
    stage.add(bowWake);

    /** @type {Array<{ grp: THREE.Group, zOff: number, x0: number }>} */
    const wakes = [];
    for (let w = 0; w < 14; w++) {
      const wg = piece((b) => {
        pushSweptTube(
          b,
          Array.from({ length: 32 }, (_, k) => [Math.cos((k / 32) * TAU), 0, Math.sin((k / 32) * TAU)]),
          () => 0.008,
          { closed: true, tubularSegs: 40, radialSegs: 5, color: war ? 0xff78dc : 0xffda88, glow: 1.55 }
        );
      }, false);
      stage.add(wg);
      wakes.push({ grp: wg, zOff: w / 14, x0: (w % 2 === 0 ? 1 : -1) * (0.18 + (w % 3) * 0.16) });
    }

    const applyGlide = (t) => {
      const syncBreath = Math.sin(t * 1.65);
      vesselGrp.position.y = Math.sin(t * 1.35) * 0.022;
      vesselGrp.rotation.x = Math.cos(t * 1.35) * 0.016;
      vesselGrp.rotation.z = Math.sin(t * 0.95) * 0.018;

      if (swanNeck && swanHead) {
        const nod = Math.sin(t * 1.35 - 0.5) * 0.035;
        /** @type {Array<[number, number, number]>} */
        const nPts = [
          [0, -0.14, 0.68],
          [0, 0.16, 0.96],
          [0, 0.56 + nod * 0.5, 0.78],
          [0, 0.78 + nod, 0.92],
        ];
        swanNeck.updatePoints(nPts);
        swanHead.position.set(0, 0.80 + nod, 0.94);
        swanHead.rotation.x = 0.14 - nod * 1.2;
      }

      for (let i = 0; i < wings.length; i++) {
        const s = i === 0 ? -1 : 1;
        wings[i].rotation.z = -s * (0.06 + (0.5 + 0.5 * syncBreath) * 0.09);
        wings[i].rotation.y = s * Math.sin(t * 1.35) * 0.04;
      }

      if (basketSteam) {
        const u = (t * 0.22) % 1;
        basketSteam.position.y = 0.06 + u * 0.38;
        basketSteam.scale.setScalar(0.52 + Math.sin(u * Math.PI) * 0.38);
      }

      for (const wh of wheels) {
        wh.rotation.x = t * 2.8;
      }
      if (nurseryCore) {
        const pulse = 1 + syncBreath * 0.06;
        nurseryCore.scale.set(1, pulse, 1);
      }

      bowWake.scale.set(1 + Math.sin(t * 3.8) * 0.025, 1, 1);
      for (let i = 0; i < wakes.length; i++) {
        const wk = wakes[i];
        const u = (t * 0.24 + wk.zOff) % 1;
        const rad = 0.18 + u * 1.22;
        wk.grp.position.set(wk.x0 * (0.6 + u * 0.9), -0.452, lerp(0.95, -2.10, u));
        wk.grp.scale.set(rad, Math.max(0.01, 1 - u), rad);
      }
    };

    applyGlide(0);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applyGlide(t); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}

/**
 * Helper: Build a clean-shaded sculpted sleeping Noodle-Newt hatchling head + 6 animated fluttering scallion-bud gills!
 * @param {(fn: (b: Builder) => void, shadow?: boolean) => THREE.Group} piece
 * @param {boolean} war
 */
function buildSculptedHatchlingHead(piece, war) {
  const headWrap = new THREE.Group();
  const skinMain = 0xf2c862;
  const skinHi = 0xfceca8;
  const gillBase = 0x349222;
  const gillTip = 0xb2f072;

  headWrap.add(piece((b) => {
    if (war) {
      // Dedicated Hard-Surface Robotic Micro-Chassis Hatchling Drone Cranium, Closed Optic Shutters & Cheek Servos!
      setMatClass(1); setDetail(0);
      b.cbox(0x4c6482, 0.42, 0.24, 0.36, 0, 0.01, -0.01, 0.022);
      b.cbox(0x6e8aa8, 0.34, 0.16, 0.24, 0, 0.02, 0.12, 0.018, 0.18, 0, 0);
      b.cbox(0x88a4c6, 0.24, 0.095, 0.14, 0, -0.02, 0.22, 0.012, 0.28, 0, 0);
      // Forehead amber V-crest & neural link socket
      b.cbox(0xe2a234, 0.075, 0.042, 0.24, 0, 0.14, 0.04, 0.006, 0.12, 0, 0);
      b.cyl(0xd8823c, 0.038, 0.044, 0.032, 14, 0, 0.145, -0.08);
      for (const s of [-1, 1]) {
        // Bolted circular closed optic gimbal shutter + glowing sleep-standby slit!
        b.cyl(0x283648, 0.068, 0.072, 0.042, 18, s * 0.155, 0.032, 0.175, Math.PI / 2 - 0.2, s * 0.42, 0);
        b.torus(0x98b4d4, 0.068, 0.010, s * 0.162, 0.034, 0.186, -0.2, s * 0.42, 0, 18);
        // Cheek rotary jaw-servo drum + copper end-cap + chrome hydraulic jaw link
        b.cyl(0x7c98b8, 0.048, 0.048, 0.055, 14, s * 0.225, -0.015, -0.04, 0, 0, Math.PI / 2);
        b.cyl(0xd47c38, 0.026, 0.026, 0.065, 12, s * 0.225, -0.015, -0.04, 0, 0, Math.PI / 2);
        pushSweptTube(
          b,
          [[s * 0.22, 0.01, -0.03], [s * 0.17, -0.05, 0.14]],
          () => 0.012,
          { tubularSegs: 6, radialSegs: 6, color: 0xe4f0fc, matClass: 1, detail: 0 }
        );
      }
      // Articulated lower jaw plate
      b.cbox(0x324258, 0.28, 0.058, 0.24, 0, -0.085, 0.09, 0.010, -0.08, 0, 0);
      setMatClass(-1);
      b.gball(0x62d8ff, 2.25, 0.024, 1, 0, 0.162, -0.08);
      for (const s of [-1, 1]) {
        b.gbox(0xff78dc, 2.15, 0.088, 0.012, 0.018, s * 0.168, 0.032, 0.205, 0, s * 0.42, 0);
      }
      return;
    }

    const hGeo = new THREE.SphereGeometry(0.22, 52, 34);
    const hp = hGeo.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const ux = hp.getX(i) / 0.22, uy = hp.getY(i) / 0.22, uz = hp.getZ(i) / 0.22;
      const dEyeL = Math.hypot(ux - 0.56, uy - 0.18, uz - 0.65);
      const dEyeR = Math.hypot(ux + 0.56, uy - 0.18, uz - 0.65);
      const socket = -(Math.exp(-(dEyeL * dEyeL) * 14) + Math.exp(-(dEyeR * dEyeR) * 14)) * 0.022;
      const cheek = uy < 0.05 && Math.abs(ux) > 0.45 && uz > 0 ? 0.022 : 0;
      hp.setXYZ(
        i,
        hp.getX(i) * 1.24 + Math.sign(ux) * cheek + ux * socket,
        hp.getY(i) * 0.84 + uy * socket,
        hp.getZ(i) * 1.08 + uz * socket
      );
    }
    pushPaintedGeo(b, hGeo, (x, y, z) => {
      if (z > 0.08 && y < 0.02 && y > -0.08 && Math.abs(Math.abs(x) - 0.19) < 0.065) {
        return lerpHex(skinMain, 0xf28882, 0.58);
      }
      const freckle = y > 0.06 && Math.sin(x * 65) * Math.cos(z * 65) > 0.68 ? 0.35 : 0;
      const base = y < -0.03 ? skinHi : lerpHex(skinMain, skinHi, clamp((y + 0.15) / 0.35, 0, 0.45));
      return freckle > 0 ? lerpHex(base, 0xc88224, freckle) : base;
    }, { matClass: 6, detail: 0 });

    for (const s of [-1, 1]) {
      setMatClass(6); setDetail(0);
      b.ball(skinMain, 0.058, 2, s * 0.145, 0.038, 0.165, 1.15, 0.78, 0.85);
      setMatClass(-1);
      pushSweptTube(
        b,
        [
          [s * 0.102, 0.042, 0.212],
          [s * 0.152, 0.024, 0.226],
          [s * 0.198, 0.045, 0.195],
        ],
        (u) => 0.0055 + Math.sin(u * Math.PI) * 0.0035,
        { tubularSegs: 14, radialSegs: 6, color: 0x42200e, matClass: 2, detail: 0 }
      );
      b.ball(0xd89e38, 0.011, 1, s * 0.045, 0.018, 0.232);
    }
    pushSweptTube(
      b,
      [[-0.075, -0.025, 0.222], [0, -0.042, 0.238], [0.075, -0.025, 0.222]],
      () => 0.0055,
      { tubularSegs: 14, radialSegs: 6, color: 0x42200e, matClass: 2, detail: 0 }
    );
  }));

  /** @type {Array<{ grp: THREE.Group, side: number, idx: number }>} */
  const gills = [];
  for (const gs of [-1, 1]) {
    for (let gi = 0; gi < 3; gi++) {
      const gg = new THREE.Group();
      const by = 0.065 - gi * 0.048;
      gg.position.set(gs * 0.23, by, -0.01);
      const len = 0.17 - gi * 0.022;
      gg.add(piece((b) => {
        if (!war) {
          pushSweptTube(
            b,
            [
              [0, 0, 0],
              [gs * len * 0.55, 0.045 - gi * 0.015, -0.04],
              [gs * len, 0.095 - gi * 0.025, -0.08],
            ],
            (u) => 0.030 * (1 - u * 0.72),
            {
              tubularSegs: 16,
              radialSegs: 10,
              groove: 0,
              color: (u) => lerpHex(gillBase, gillTip, u),
              matClass: 6,
              detail: 0,
            }
          );
        } else {
          // Miniature 3-Fin Copper & Titanium Heatsink Radiator Gill Blade!
          setMatClass(1); setDetail(0);
          b.cbox(0x526a88, len * 0.95, 0.034, 0.028, gs * len * 0.46, 0.035, -0.03, 0.004, 0, 0, gs * 0.42);
          for (let fn = 1; fn <= 3; fn++) {
            const fu = fn / 3.5;
            b.cbox(fn === 2 ? 0xd8823c : 0x98b4d4, 0.014, 0.048, 0.036, gs * len * fu * 0.88, 0.068 * fu, -0.03 - fu * 0.02, 0.002, 0, 0, gs * 0.42);
          }
          setMatClass(-1);
          b.gbox(gi === 0 ? 0x62d8ff : 0xff78dc, 2.15, len * 0.75, 0.012, 0.014, gs * len * 0.48, 0.048, -0.01, 0, 0, gs * 0.42);
        }
      }));
      headWrap.add(gg);
      gills.push({ grp: gg, side: gs, idx: gi });
    }
  }

  return { headWrap, gills };
}

/**
 * Scene 3 of 'nursery': Twin Sculpted Golden Hatchlings Sleeping Tail-in-Tail Inside a 24-Petal Lotus Cradle ('hatchling_cradle')
 * @param {0 | 1} [layerOverride]
 */
export function buildHatchlingCradlePiece(layerOverride) {
  const prevIdx = Theme.idx, prevName = Theme.name;
  const war = (layerOverride ?? Theme.idx) === 1;
  Theme.idx = war ? 1 : 0;
  Theme.name = war ? 'horror' : 'cozy';

  const mat = studioCleanMat(war, { rim: 0.20 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group();
  /** @type {Array<{ dispose: () => void }>} */
  const disposables = [mat, glowMat];

  /** @param {(b: Builder) => void} fn */
  const piece = (fn, shadow = true) => {
    const b = new Builder();
    b.ao = war ? 0.18 : 0.12;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 0.92 : 1.35);
    setDetail(0);

    const nestGrp = new THREE.Group();
    nestGrp.rotation.set(0.26, -0.18, 0);
    root.add(nestGrp);

    nestGrp.add(piece((b) => {
      if (!war) {
        const leafGeo = new THREE.CylinderGeometry(1.26, 1.18, 0.045, 64);
        const lp = leafGeo.attributes.position;
        for (let i = 0; i < lp.count; i++) {
          const x = lp.getX(i), z = lp.getZ(i);
          const a = Math.atan2(z, x);
          const wave = Math.sin(a * 8) * 0.035;
          const notch = Math.abs(a - 2.4) < 0.20 ? 0.42 : 1 + 0.04 * Math.cos(a * 16);
          lp.setXYZ(i, x * notch, lp.getY(i) - 0.30 + wave, z * notch);
        }
        pushPaintedGeo(b, leafGeo, (x, _y, z) => {
          const r = Math.hypot(x, z) / 1.26;
          const vein = Math.abs(Math.sin(Math.atan2(z, x) * 12)) < 0.08 ? 0.25 : 0;
          return lerpHex(lerpHex(0x245e20, 0x4ca038, r), 0x94dc66, vein);
        }, { matClass: 6, detail: 0 });

        for (let p = 0; p < 12; p++) {
          const a = (p / 12) * TAU;
          pushCuppedPetal(b, {
            length: 0.92, width: 0.52, cup: 0.13, curl: 0.12,
            baseColor: 0xeca4bc, midColor: 0xfde6ee, tipColor: 0xe27298, veinColor: 0xf8bcd0,
            pos: [Math.cos(a) * 0.36, -0.27, Math.sin(a) * 0.33],
            rotY: -a + Math.PI / 2, pitch: 1.08, uSegs: 18, vSegs: 12,
          });
        }
        for (let p = 0; p < 12; p++) {
          const a = (p / 12) * TAU + Math.PI / 12;
          pushCuppedPetal(b, {
            length: 0.80, width: 0.46, cup: 0.12, curl: 0.10,
            baseColor: 0xf6d8a8, midColor: 0xfcf2de, tipColor: 0xf6bad0, veinColor: 0xfae0be,
            pos: [Math.cos(a) * 0.28, -0.24, Math.sin(a) * 0.26],
            rotY: -a + Math.PI / 2, pitch: 0.78, uSegs: 18, vSegs: 12,
          });
        }

        const cushGeo = new THREE.SphereGeometry(0.82, 48, 28);
        const cp = cushGeo.attributes.position;
        for (let i = 0; i < cp.count; i++) {
          const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
          const quilt = y > 0 ? Math.sin(x * 14) * Math.cos(z * 14) * 0.018 : 0;
          cp.setXYZ(i, x * 1.10, -0.24 + y * 0.20 + quilt, z * 0.98);
        }
        pushPaintedGeo(b, cushGeo, (_x, y) => lerpHex(0xf2d6aa, 0xfcf4e4, clamp((y + 0.28) / 0.22, 0, 1)), { matClass: 6, detail: 0 });

        // 24 Delicate Golden Lotus Stamens framing the silk cushion + glistening crystal dewdrops on the lily pad!
        for (let st = 0; st < 24; st++) {
          const sa = (st / 24) * TAU;
          const sx = Math.cos(sa), sz = Math.sin(sa);
          pushSweptTube(
            b,
            [[sx * 0.78, -0.18, sz * 0.72], [sx * 0.88, -0.06, sz * 0.82]],
            () => 0.006,
            { tubularSegs: 8, radialSegs: 5, color: 0xf4c856, matClass: 6, detail: 0 }
          );
          b.gball(0xffe07a, 1.75, 0.016, 1, sx * 0.89, -0.052, sz * 0.83, 0.85, 1.35, 0.85);
        }
        setMatClass(8);
        for (let dw = 0; dw < 7; dw++) {
          const da = dw * 0.92 + 0.35;
          const dr = 1.02 + (dw % 2) * 0.11;
          const dx = Math.cos(da) * dr, dz = Math.sin(da) * dr;
          b.ball(0xc8f2e8, 0.024 + (dw % 2) * 0.008, 2, dx, -0.262, dz, 1.15, 0.62, 1.15);
          b.gball(0xffffff, 2.05, 0.008, 1, dx - 0.006, -0.248, dz + 0.008);
        }
        setMatClass(-1);
      } else {
        // High-Detail 12-Ribbed Industrial Dual Cryo-Incubator Stasis Bay: Grated Induction Deck, Copper Coils, Clamps & Vitals Console!
        pushThickShell(b, {
          uSegs: 64,
          vSegs: 20,
          pointFn: (u, v, isInner) => {
            const a = u * TAU;
            const rib = !isInner && Math.cos(a * 12) > 0.62 ? 1.04 : 1.0;
            const rBase = (0.86 + v * 0.34) + (isInner ? -0.08 : 0);
            return [Math.cos(a) * rBase * rib, -0.42 + v * 0.34 + (isInner ? 0.04 * (1 - v) : 0), Math.sin(a) * rBase * rib];
          },
          colorFn: (x, _y, z, isInner, v) => {
            if (v > 0.88) return Math.sin(Math.atan2(z, x) * 12) > 0.5 ? 0xe2a234 : 0x8ea8c8;
            return isInner ? 0x1a2432 : 0x324258;
          },
          matClass: 1,
        });

        setMatClass(1); setDetail(0);
        // Copper perimeter induction bus + 12 external radial heatsink fins + 12 rim hex bolts + 4 hydraulic clamp-dogs + 4 cryo canisters!
        b.torus(0xd47c38, 1.04, 0.018, 0, -0.22, 0, Math.PI / 2, 0, 0, 48);
        for (let fn = 0; fn < 12; fn++) {
          const fa = (fn / 12) * TAU;
          const cx = Math.cos(fa), cz = Math.sin(fa);
          b.cbox(0x5c7696, 0.046, 0.24, 0.095, cx * 1.08, -0.22, cz * 1.08, 0.005, 0.36, -fa, 0);
          b.ball(0xdceaf8, 0.018, 1, cx * 1.16, -0.065, cz * 1.16);
        }
        for (let cl = 0; cl < 4; cl++) {
          const ca = (cl / 4) * TAU + 0.42;
          const cx = Math.cos(ca), cz = Math.sin(ca);
          b.cbox(0x6c86a6, 0.14, 0.12, 0.16, cx * 1.18, -0.06, cz * 1.18, 0.010, 0, -ca, 0);
          b.cbox(0xf0b242, 0.10, 0.038, 0.17, cx * 1.16, 0.01, cz * 1.16, 0.004, 0, -ca, 0);
          const ma = ca + Math.PI / 4;
          b.cyl(0x3a4d66, 0.052, 0.052, 0.20, 14, Math.cos(ma) * 1.14, -0.22, Math.sin(ma) * 1.14);
          b.torus(0xd8823c, 0.054, 0.008, Math.cos(ma) * 1.14, -0.15, Math.sin(ma) * 1.14, Math.PI / 2, 0, 0, 14);
        }
        // Twin curved overhead biometric scanner sensor arcs at +/-X flanks of the stasis rim
        for (const s of [-1, 1]) {
          pushSweptTube(
            b,
            [[s * 1.12, -0.05, -0.32], [s * 1.02, 0.12, 0.0], [s * 1.12, -0.05, 0.32]],
            () => 0.018,
            { tubularSegs: 14, radialSegs: 8, color: 0x7c98b8, matClass: 1, detail: 0 }
          );
        }

        // Recessed Grated Stasis Induction Floor + Concentric Copper Stator Rings + 12 Caged Micro-Capacitor Pins!
        b.cyl(0x161e2c, 0.88, 0.86, 0.05, 36, 0, -0.24, 0);
        for (let gr = -6; gr <= 6; gr++) {
          const gz = gr * 0.12;
          const chord = Math.sqrt(Math.max(0.05, 0.84 * 0.84 - gz * gz)) * 1.92;
          b.cbox(gr % 2 === 0 ? 0x3b4d64 : 0x283648, chord, 0.018, 0.036, 0, -0.205, gz, 0.003);
        }
        b.torus(0xd8823c, 0.72, 0.016, 0, -0.19, 0, Math.PI / 2, 0, 0, 40);
        b.torus(0x7c98b8, 0.44, 0.014, 0, -0.185, 0, Math.PI / 2, 0, 0, 32);
        for (let cp = 0; cp < 12; cp++) {
          const ca = (cp / 12) * TAU + 0.26;
          const px = Math.cos(ca) * 0.76, pz = Math.sin(ca) * 0.76;
          b.cyl(0x4c6482, 0.028, 0.032, 0.065, 10, px, -0.165, pz);
          b.torus(0x98b4d4, 0.030, 0.004, px, -0.13, pz, 0, ca, 0, 10);
        }

        // Front Incubator Vitals Readout Console & Brass Cryo-Gauge (`z = +1.14`)
        b.cbox(0x283648, 0.36, 0.12, 0.14, 0, -0.18, 1.14, 0.010, -0.35, 0, 0);
        b.cyl(0xdca032, 0.058, 0.062, 0.038, 16, -0.24, -0.17, 1.13, Math.PI / 2 - 0.3, -0.2, 0);

        setMatClass(-1);
        b.torus(0x62d8ff, 0.58, 0.009, 0, -0.185, 0, Math.PI / 2, 0, 0, 36);
        b.gbox(0x62d8ff, 2.15, 0.22, 0.022, 0.024, 0.04, -0.15, 1.20, -0.35, 0, 0);
        for (let cp = 0; cp < 12; cp++) {
          const ca = (cp / 12) * TAU + 0.26;
          b.gball(cp % 2 === 0 ? 0x62d8ff : 0xff78dc, 2.25, 0.020, 1, Math.cos(ca) * 0.76, -0.125, Math.sin(ca) * 0.76);
        }
        for (let p = 0; p < 8; p++) {
          const a = (p / 8) * TAU;
          b.gbox(p % 2 ? 0xff78dc : 0x72d8ff, 2.05, 0.12, 0.022, 0.028, Math.cos(a) * 1.16, -0.055, Math.sin(a) * 1.16, 0, -a + Math.PI / 2, 0);
        }
      }
    }));

    /** @type {Array<{ grp: THREE.Group, headWrap: THREE.Group, gills: Array<{ grp: THREE.Group, side: number, idx: number }>, bodyTube: ReturnType<typeof createDeformableTube> }>} */
    const babies = [];
    const skinMain = 0xf2c862;
    const skinBelly = 0xfceca8;

    for (const s of [-1, 1]) {
      const bg = new THREE.Group();
      bg.position.set(s * 0.26, -0.08, s * 0.08);
      bg.rotation.y = s > 0 ? 0.36 : Math.PI + 0.36;
      nestGrp.add(bg);

      const bodyTube = createDeformableTube(mat, {
        tubularSegs: 40,
        radialSegs: 18,
        radiusFn: (u) => {
          const env = (0.155 + Math.sin(u * Math.PI * 0.55) * 0.032) * (1 - u * 0.72);
          return war ? env * (1 + Math.sin(u * Math.PI * 16) * 0.085) : env;
        },
        colorFn: (u, ang) => {
          if (war) {
            const sa = Math.sin(ang);
            const seg = Math.sin(u * Math.PI * 16);
            if (sa > 0.85 && Math.abs(Math.cos(ang)) < 0.22) return s > 0 ? 0x62d8ff : 0xff78dc;
            if (sa < -0.25) return 0x1c2634;
            if (seg < -0.58) return 0x182230;
            if (seg > 0.72) return Math.abs(u - 0.35) < 0.18 ? 0xd8823c : 0x8ea8c8;
            return sa > 0.25 ? 0x647e9e : 0x425670;
          }
          if (Math.sin(ang) < -0.2) return skinBelly;
          const dot = Math.sin(u * 38) * Math.cos(ang * 5) > 0.55 ? 0.35 : 0;
          return lerpHex(lerpHex(skinMain, skinBelly, u * 0.3), 0xc88224, dot);
        },
        matClass: war ? 1 : 6,
        detail: 0,
      });
      bg.add(bodyTube.mesh);
      disposables.push(bodyTube.geo);

      const { headWrap, gills } = buildSculptedHatchlingHead(piece, war);
      headWrap.position.set(0.05, 0.09, 0.30);
      bg.add(headWrap);

      bg.add(piece((b) => {
        if (!war) {
          setMatClass(6); setDetail(0);
          for (const [px, py, pz, yaw] of [
            [0.16, -0.03, 0.18, -0.3],
            [-0.14, -0.03, 0.14, 0.4],
            [-0.22, -0.04, -0.10, 0.8],
            [0.05, -0.04, -0.22, -0.6],
          ]) {
            b.ball(skinBelly, 0.048, 2, px, py, pz, 1.15, 0.52, 1.22);
            for (let t = -1; t <= 1; t++) {
              const ta = yaw + t * 0.38;
              pushSweptTube(
                b,
                [[px, py, pz], [px + Math.sin(ta) * 0.055, py - 0.008, pz + Math.cos(ta) * 0.055]],
                (u) => lerp(0.014, 0.008, u),
                { tubularSegs: 6, radialSegs: 6, color: skinBelly, matClass: 6, detail: 0 }
              );
            }
          }
          setMatClass(-1);
        } else {
          // Miniature Dorsal Cryo-Cell Ring + Spinal Armor Plates + 4 Articulated Titanium/Amber Servo Feet!
          setMatClass(1); setDetail(0);
          b.cyl(0x36485e, 0.115, 0.128, 0.058, 14, -0.11, 0.18, -0.02);
          b.torus(0xd8823c, 0.115, 0.010, -0.11, 0.20, -0.02, Math.PI / 2, 0, 0, 18);
          for (let fn = 0; fn < 6; fn++) {
            const fa = (fn / 6) * TAU;
            b.cbox(0x88a4c6, 0.018, 0.052, 0.042, -0.11 + Math.cos(fa) * 0.118, 0.18, -0.02 + Math.sin(fa) * 0.118, 0.003, 0, -fa, 0);
          }
          for (const [px, py, pz, yaw] of [
            [0.16, -0.03, 0.18, -0.3],
            [-0.14, -0.03, 0.14, 0.4],
            [-0.22, -0.04, -0.10, 0.8],
            [0.05, -0.04, -0.22, -0.6],
          ]) {
            b.cbox(0x4c6482, 0.075, 0.036, 0.082, px, py, pz, 0.006, 0, yaw, 0);
            b.cyl(0xe2a234, 0.024, 0.024, 0.032, 10, px, py + 0.022, pz);
            for (let t = -1; t <= 1; t++) {
              const ta = yaw + t * 0.40;
              b.cbox(t === 0 ? 0xf0b242 : 0x8ea8c8, 0.022, 0.020, 0.052, px + Math.sin(ta) * 0.052, py - 0.008, pz + Math.cos(ta) * 0.052, 0.003, 0.16, ta, 0);
            }
          }
          setMatClass(-1);
          b.gball(s > 0 ? 0x62d8ff : 0xff78dc, 2.35, 0.052, 2, -0.11, 0.21, -0.02, 1.0, 0.55, 1.0);
        }
      }));

      babies.push({ grp: bg, headWrap, gills, bodyTube });
    }

    const silkRibbon = createDeformableTube(mat, {
      tubularSegs: 32,
      radialSegs: 8,
      sx: 1.9,
      sy: 0.35,
      radiusFn: (u) => 0.014 + Math.sin(u * Math.PI) * 0.009,
      colorFn: (u) => (war ? lerpHex(0xff78dc, 0xffccf2, Math.sin(u * Math.PI)) : lerpHex(0xf4be56, 0xfff4c8, Math.sin(u * Math.PI))),
      glow: 1.55,
    });
    nestGrp.add(silkRibbon.mesh);
    disposables.push(silkRibbon.geo);

    const applyBreath = (t) => {
      nestGrp.rotation.y = -0.18 + Math.sin(t * 0.28) * 0.12;
      const breath = Math.sin(t * 1.55);
      const tailCurl = Math.sin(t * 0.95) * 0.04;

      for (const bb of babies) {
        bb.bodyTube.updatePoints([
          [0.03, 0.05 + breath * 0.014, 0.22],
          [-0.14, 0.03 + breath * 0.020, -0.02],
          [-0.09, 0.02 + breath * 0.012, -0.28],
          [0.18 + tailCurl, 0.02, -0.37],
          [0.38 + tailCurl * 1.4, 0.06, -0.20 + tailCurl],
        ]);
        bb.headWrap.position.set(0.05, 0.09 + breath * 0.012, 0.30);
        bb.headWrap.rotation.x = 0.06 - breath * 0.035;
        // Organic gill flutter on every breath!
        for (const g of bb.gills) {
          g.grp.rotation.z = g.side * Math.sin(t * 1.55 - g.idx * 0.4) * 0.08;
        }
      }

      silkRibbon.updatePoints([
        [-0.48, -0.02, -0.18],
        [-0.20, 0.09 + breath * 0.016, -0.04],
        [0.0, 0.12 + breath * 0.022, 0.02],
        [0.20, 0.09 + breath * 0.016, 0.08],
        [0.48, -0.02, 0.20],
      ]);
    };

    applyBreath(0);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applyBreath(t); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}
