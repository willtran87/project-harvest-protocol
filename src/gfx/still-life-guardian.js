// @ts-check
// Chapter III Guardian Portrait ('guardian' — after Course 8, honoring Line 07 "The Dutch Oven Tortoise"):
//   1. 'simmering_dutch_oven':      80-seg Flame-Persimmon Cast-Iron Dutch Oven with herb bouquet & live braise / Vault Bulkhead Drum
//   2. 'steadfast_tortoise':        Atlas Tortoise Bearing the Weight — Realistic Giant Tortoise bracing on all four legs in the dark void
//                                   under a crushing carved millstone press (Market) / collapsing blast-gate slab (War), sheltering a tiny
//                                   glowing night-lantern & tea blossom / Chorus cryo-cradle safely beneath its arched plastron
//   3. 'dutch_oven_tortoise_rest':  Service Bell Relief — Spun-brass service bell rings once on a walnut/steel watch bench beside forged
//                                   gate keys, a steaming yunomi broth cup, folded apron / unlatched helm, and a sleeping jade tortoise
import * as THREE from 'three';
import { Builder, setSoft, setMatClass, setDetail } from './build.js';
import { Theme } from '../core/theme.js';
import { clamp, lerp, smooth } from '../core/util.js';
import { pushSweptTube, pushPaintedGeo, lerpHex, smoother, addCloudSteamPlume } from './still-life-sculpt.js';
import {
  studioCleanMat,
  createAbyssalPlane,
  pushCuppedPetal,
  createLiveLiquidSurface,
  createDeformableTube,
} from './still-life-kit.js';

const TAU = Math.PI * 2;

/**
 * Helper: Build the 80-seg heirloom persimmon Cast-Iron Dutch Oven / Siege Bulkhead Drum + live simmering interior + heavy lid!
 * @param {(fn: (b: Builder) => void, shadow?: boolean) => THREE.Group} piece
 * @param {THREE.Material} mat
 * @param {Array<{ dispose: () => void }>} disposables
 * @param {boolean} war
 * @param {number} [scale=1]
 */
function buildDutchOvenVessel(piece, mat, disposables, war, scale = 1) {
  const potGrp = new THREE.Group();
  potGrp.scale.setScalar(scale);

  /** @type {THREE.Group[]} */
  const lockDogs = [];
  /** @type {THREE.Group | null} */
  let needleGrp = null;

  potGrp.add(piece((b) => {
    const profile = [
      [0.002, -0.44], [0.74, -0.44], [0.86, -0.37], [0.96, -0.19],
      [1.00, 0.06], [1.01, 0.28], [1.06, 0.31], [1.04, 0.345], [0.95, 0.345],
      [0.92, 0.27], [0.87, -0.16], [0.002, -0.20],
    ].map(([r, y]) => new THREE.Vector2(r, y));

    if (!war) {
      const lathe = new THREE.LatheGeometry(profile, 80);
      pushPaintedGeo(b, lathe, (x, y, z, nx, _ny, nz) => {
        const r = Math.hypot(x, z);
        const outer = (nx * x + nz * z) > 0 && r > 0.80;
        if (y > 0.328) return 0x241d1b;
        if (!outer) return lerpHex(0xe4d4b8, 0xfbf4e4, clamp((y + 0.20) / 0.50, 0, 1));
        const u = clamp((y + 0.44) / 0.77, 0, 1);
        const rib = Math.abs(y - 0.20) < 0.015 || Math.abs(y + 0.29) < 0.015 ? 0.22 : 0;
        const base = u < 0.48
          ? lerpHex(0x6e180a, 0xcf4216, u / 0.48)
          : lerpHex(0xcf4216, 0xf47b2a, (u - 0.48) / 0.52);
        return lerpHex(base, 0xffb44c, clamp(rib + Math.max(0, u - 0.74) * 0.9, 0, 0.65));
      }, { matClass: 2, detail: 0 });

      for (const s of [-1, 1]) {
        pushSweptTube(
          b,
          [
            [s * 0.96, 0.21, -0.22],
            [s * 1.23, 0.235, -0.14],
            [s * 1.27, 0.245, 0.0],
            [s * 1.23, 0.235, 0.14],
            [s * 0.96, 0.21, 0.22],
          ],
          (u) => 0.044 + Math.sin(u * Math.PI) * 0.014,
          {
            tubularSegs: 32, radialSegs: 14, sx: 1.22, sy: 0.78,
            color: (u) => lerpHex(0xb83812, 0xf26e26, Math.sin(u * Math.PI)),
            matClass: 2, detail: 0,
          }
        );
      }
      setMatClass(4); setDetail(0);
      for (let tw = -2; tw <= 2; tw++) {
        b.torus(0xd8bc8c, 0.052, 0.009, 1.26, 0.245, tw * 0.022, 0, Math.PI / 2, 0, 18);
      }

      setMatClass(2); setDetail(0);
      for (let d = 0; d < 10; d++) {
        const da = d * 0.62 + 0.3;
        const dy = 0.14 + (d % 3) * 0.055;
        const dr = 1.005;
        b.ball(0xffbe68, 0.016 + (d % 2) * 0.005, 2, Math.cos(da) * dr, dy, Math.sin(da) * dr, 0.9, 1.35, 0.9);
      }

      setMatClass(6); setDetail(0);
      for (const [ox, oz, col, r, sy] of [
        [-0.36, 0.22, 0xf8eed8, 0.096, 0.65],
        [0.30, -0.24, 0xf8eed8, 0.088, 0.65],
        [0.38, 0.18, 0xe8621a, 0.094, 0.48],
        [-0.22, -0.34, 0xe8621a, 0.086, 0.48],
        [0.06, 0.34, 0xf4dfb4, 0.068, 0.58],
      ]) {
        b.ball(col, r, 2, ox, 0.192, oz, 1.12, sy, 1.12);
      }
      pushCuppedPetal(b, {
        length: 0.27, width: 0.115, cup: 0.016, curl: 0.022,
        baseColor: 0x356222, tipColor: 0x6ca448, veinColor: 0x8cc262,
        pos: [-0.08, 0.205, 0.10], rotY: 0.82, pitch: 1.48, uSegs: 12, vSegs: 8,
      });
      pushCuppedPetal(b, {
        length: 0.22, width: 0.095, cup: 0.014, curl: 0.018,
        baseColor: 0x2f581e, tipColor: 0x629840,
        pos: [0.16, 0.203, -0.04], rotY: -1.65, pitch: 1.50, uSegs: 10, vSegs: 8,
      });

      // Hand-Forged Cast-Iron & Terracotta Hearth Trivet with Softly Glowing Warm Stove-Embers beneath the Pot Base (`y = -0.47`)!
      setMatClass(4);
      b.cyl(0x884c2c, 0.96, 1.02, 0.06, 48, 0, -0.475, 0);
      setMatClass(1);
      b.torus(0x3a2c28, 0.99, 0.024, 0, -0.435, 0, Math.PI / 2, 0, 0, 48);
      for (let ft = 0; ft < 6; ft++) {
        const fa = (ft / 6) * TAU + 0.26;
        const fx = Math.cos(fa), fz = Math.sin(fa);
        b.cbox(0x4a362e, 0.11, 0.10, 0.24, fx * 0.98, -0.455, fz * 0.98, 0.012, -0.22, -fa, 0);
        b.ball(0xe4ae44, 0.024, 1, fx * 1.09, -0.46, fz * 1.09);
      }
      // Embossed brass heritage medallion on front pot belly + roasted garlic cloves & thyme sprigs on the trivet rim
      b.cyl(0xdca038, 0.082, 0.086, 0.024, 24, 0, 0.08, 1.00, Math.PI / 2, 0, 0);
      b.torus(0xf8dc88, 0.076, 0.007, 0, 0.08, 1.012, 0, 0, 0, 24);
      setMatClass(6);
      for (const [gx, gz, gyaw] of [[-0.78, 0.66, 0.4], [0.82, 0.62, -0.5], [-0.88, -0.48, 1.1]]) {
        b.ball(0xf6ebd2, 0.048, 2, gx, -0.418, gz, 1.28, 0.72, 0.86);
        b.ball(0xc89656, 0.016, 1, gx + Math.sin(gyaw) * 0.048, -0.412, gz + Math.cos(gyaw) * 0.048);
      }
      setMatClass(-1); setDetail(-1);
      b.torus(0xffa43c, 0.88, 0.014, 0, -0.432, 0, Math.PI / 2, 0, 0, 48);
      for (let em = 0; em < 8; em++) {
        const ea = (em / 8) * TAU;
        b.gball(em % 2 === 0 ? 0xff8a2b : 0xffd86e, 2.05, 0.032, 1, Math.cos(ea) * 0.92, -0.432, Math.sin(ea) * 0.92, 1.4, 0.45, 1.4);
      }
    } else {
      // High-Detail Robotic Pressurized Reactor Containment Cauldron (`LINE-07 BULKHEAD VESSEL`)!
      const drumGeo = new THREE.LatheGeometry(profile, 64);
      pushPaintedGeo(b, drumGeo, (x, y, z, nx, _ny, nz) => {
        if (y > 0.32) return 0x7c98b8;
        const out = (nx * x + nz * z) > 0;
        if (!out) return 0x161e2a;
        const ang = Math.atan2(z, x);
        // Yellow-black hazard chevron band around lower equator (`y = -0.22 .. -0.14`)
        if (y > -0.22 && y < -0.14) {
          return Math.sin(ang * 16 + y * 28) > 0 ? 0xdca032 : 0x18202c;
        }
        const seam = Math.abs(y - 0.06) < 0.020 || Math.abs(Math.sin(ang * 8)) > 0.985;
        if (seam) return 0x1c2636;
        return y > 0.06 ? 0x465c78 : 0x2e3d52;
      }, { matClass: 1, detail: 0 });

      setMatClass(1); setDetail(0);
      // 1. Octagonal Bolted Stabilizer Sub-Frame, 8 Outrigger Gusset Skids & Under-Slung Coolant Ring (`y = -0.50 .. -0.34`)
      b.cyl(0x202c3c, 0.84, 0.90, 0.06, 8, 0, -0.46, 0);
      b.torus(0x5c7696, 0.92, 0.022, 0, -0.39, 0, Math.PI / 2, 0, 0, 36);
      b.torus(0x7692b4, 1.03, 0.024, 0, 0.29, 0, Math.PI / 2, 0, 0, 48);
      b.torus(0xd47c38, 0.99, 0.014, 0, -0.04, 0, Math.PI / 2, 0, 0, 48);

      // 2. 8 Articulated Heatsink Rib-Columns, Chrome Tension Tie-Rods, Hex Bolts & Braided Coolant Loops!
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const cx = Math.cos(a), cz = Math.sin(a);
        // Outrigger foot skid
        b.cbox(0x3a4d66, 0.11, 0.14, 0.24, cx * 0.94, -0.43, cz * 0.94, 0.012, -0.28, -a, 0);
        b.cbox(0xe2a234, 0.09, 0.032, 0.10, cx * 1.04, -0.48, cz * 1.04, 0.004, 0, -a, 0);
        // Vertical armored rib column + 4 slotted heatsink fins + twin chrome tie-rods
        b.cbox(0x5c7696, 0.092, 0.66, 0.105, cx * 0.99, -0.04, cz * 0.99, 0.014, 0, -a, 0);
        for (let fn = -1; fn <= 2; fn++) {
          b.cbox(0x88a4c6, 0.115, 0.022, 0.125, cx * 1.00, -0.20 + fn * 0.12, cz * 1.00, 0.004, 0, -a, 0);
        }
        const rodA = a + 0.11;
        b.cyl(0xd4e6f8, 0.011, 0.011, 0.62, 8, Math.cos(rodA) * 1.03, -0.03, Math.sin(rodA) * 1.03);
        for (const ry of [-0.30, 0.28]) {
          b.ball(0xb4cce8, 0.020, 1, cx * 1.05, ry, cz * 1.05);
        }
        // Braided high-pressure jumper hose arching between every other bay
        if (i % 2 === 1 && i !== 1) {
          const a2 = a + Math.PI / 4;
          pushSweptTube(
            b,
            [
              [cx * 1.02, 0.12, cz * 1.02],
              [Math.cos((a + a2) * 0.5) * 1.11, 0.02, Math.sin((a + a2) * 0.5) * 1.11],
              [Math.cos(a2) * 1.02, 0.12, Math.sin(a2) * 1.02],
            ],
            () => 0.016,
            { tubularSegs: 12, radialSegs: 6, color: 0x222e3e, matClass: 1, detail: 0 }
          );
        }
      }

      // 3. Heavy Industrial Gantry Side-Handles with Knurled Grip Sleeves & Sight-Glass Columns (`x = ±1.02`)!
      for (const s of [-1, 1]) {
        pushSweptTube(
          b,
          [[s * 0.98, 0.19, -0.22], [s * 1.25, 0.19, -0.15], [s * 1.25, 0.19, 0.15], [s * 0.98, 0.19, 0.22]],
          () => 0.038,
          { tubularSegs: 18, radialSegs: 8, squareness: 0.32, color: 0x6c86a6, matClass: 1, detail: 0 }
        );
        b.cyl(0xdca032, 0.048, 0.048, 0.22, 14, s * 1.25, 0.19, 0, Math.PI / 2, 0, 0);
        // Armored vertical sight-glass housing on front-left & front-right (`±0.68, *, +0.76`)
        b.cbox(0x324258, 0.075, 0.34, 0.075, s * 0.68, 0.02, 0.76, 0.008, 0, s * 0.72, 0);
      }

      // 4. Front Telemetry & Dual-Gauge Instrumentation Cluster (`z = +1.02`) + Manual Relief Valve Wheel & Side Cryo-Accumulators!
      b.cbox(0x283648, 0.52, 0.28, 0.09, 0, 0.05, 0.99, 0.012);
      b.cyl(0xdca032, 0.168, 0.176, 0.08, 32, 0, 0.06, 1.02, Math.PI / 2, 0, 0);
      // Secondary sub-gauge + manual red/amber relief handwheel on right of cluster
      b.cyl(0x7692b4, 0.078, 0.082, 0.07, 20, -0.22, 0.09, 1.00, Math.PI / 2, 0, 0);
      b.torus(0xe25234, 0.072, 0.012, 0.23, 0.04, 1.04, 0, 0, 0, 18);
      b.cyl(0x98b4d4, 0.016, 0.016, 0.08, 10, 0.23, 0.04, 1.01, Math.PI / 2, 0, 0);
      // Twin external copper-ringed pressure equalizer bottles mounted at rear-flank quadrants (`z = -0.74, x = ±0.74`)
      for (const s of [-1, 1]) {
        b.cyl(0x3a4d66, 0.056, 0.056, 0.28, 14, s * 0.74, 0.02, -0.74);
        b.torus(0xd8823c, 0.058, 0.008, s * 0.74, 0.09, -0.74, Math.PI / 2, 0, 0, 14);
        b.torus(0xd8823c, 0.058, 0.008, s * 0.74, -0.05, -0.74, Math.PI / 2, 0, 0, 14);
      }

      // 5. Submerged Interior Reactor Fuel-Rod Caps & Vortex Stator Ring peeking through the boiling plasma!
      b.torus(0x4c6482, 0.48, 0.022, 0, 0.19, 0, Math.PI / 2, 0, 0, 32);
      for (let rd = 0; rd < 6; rd++) {
        const ra = (rd / 6) * TAU + 0.2;
        b.cyl(0x7692b4, 0.048, 0.055, 0.08, 12, Math.cos(ra) * 0.48, 0.20, Math.sin(ra) * 0.48);
      }

      setMatClass(2); setDetail(0);
      b.cyl(0xf6f0de, 0.135, 0.135, 0.09, 32, 0, 0.06, 1.026, Math.PI / 2, 0, 0);
      for (let tk = -3; tk <= 3; tk++) {
        const ta = tk * 0.36;
        b.cbox(tk >= 2 ? 0xd83222 : 0x263140, 0.010, 0.028, 0.012, -Math.sin(ta) * 0.098, 0.06 + Math.cos(ta) * 0.098, 1.072, 0.002, 0, 0, ta);
      }
      setMatClass(-1); setDetail(-1);
      b.gbox(0xff422e, 1.95, 0.044, 0.016, 0.014, 0.058, 0.112, 1.074, 0, 0, -0.52);
      b.gball(0x62d8ff, 2.15, 0.048, 1, -0.22, 0.09, 1.04, 1.0, 1.0, 0.35);
      for (const s of [-1, 1]) {
        b.gbox(0x62d8ff, 2.15, 0.026, 0.24, 0.026, s * 0.69, 0.02, 0.79, 0, s * 0.72, 0);
      }
      for (let rd = 0; rd < 6; rd++) {
        const ra = (rd / 6) * TAU + 0.2;
        b.gball(rd % 2 === 0 ? 0x62d8ff : 0xff78dc, 2.05, 0.028, 1, Math.cos(ra) * 0.48, 0.245, Math.sin(ra) * 0.48);
      }
    }
  }));

  if (war) {
    needleGrp = new THREE.Group();
    needleGrp.position.set(0, 0.06, 1.076);
    needleGrp.add(piece((b) => {
      setMatClass(1); setDetail(0);
      b.cbox(0x18202a, 0.013, 0.10, 0.012, 0, 0.038, 0, 0.003);
      b.ball(0xb88c3e, 0.020, 1, 0, 0, 0.004);
      setMatClass(-1);
    }, false));
    potGrp.add(needleGrp);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const dg = new THREE.Group();
      dg.position.set(Math.cos(a) * 1.01, 0.32, Math.sin(a) * 1.01);
      dg.rotation.y = -a;
      dg.add(piece((b) => {
        setMatClass(1); setDetail(0);
        // Detailed Hydraulic C-Clamp Lock-Dog with Hinge Pin & Amber Locking Jaw!
        b.cbox(0x7c96b4, 0.105, 0.095, 0.065, -0.03, 0.035, 0, 0.012);
        b.cyl(0xd4e6f8, 0.016, 0.016, 0.088, 10, 0.01, 0.01, 0, Math.PI / 2, 0, 0);
        b.cbox(0xe2a234, 0.055, 0.024, 0.058, -0.055, 0.078, 0, 0.004);
        setMatClass(-1);
      }));
      potGrp.add(dg);
      lockDogs.push(dg);
    }
  }

  const braise = createLiveLiquidSurface(mat, {
    radius: 0.88,
    y: 0.195,
    centerHex: war ? 0xff7a2a : 0xe87c1e,
    edgeHex: war ? 0x6e1e14 : 0x7c280c,
    meniscusHex: war ? 0xff78dc : 0xffd878,
    crestHex: war ? 0xffe49e : 0xffe89c,
    amp: 0.014,
  });
  potGrp.add(braise.mesh);
  disposables.push(braise.geo);

  const lidGrp = new THREE.Group();
  lidGrp.position.set(0, 0.33, 0);
  lidGrp.add(piece((b) => {
    if (!war) {
      const lidProf = [
        [0.002, 0.245], [0.36, 0.225], [0.72, 0.152], [0.98, 0.052], [1.045, 0.0], [0.96, -0.025], [0.002, 0.14],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const lidGeo = new THREE.LatheGeometry(lidProf, 80);
      pushPaintedGeo(b, lidGeo, (x, y, z) => {
        const r = Math.hypot(x, z);
        if (y < 0.008) return 0x3b2820;
        const t = clamp(1 - r / 1.05, 0, 1);
        return lerpHex(0xb83814, 0xf47b2a, Math.pow(t, 0.75) * 0.75 + 0.20);
      }, { matClass: 2, detail: 0 });

      // 3D Raised Concentric French-Enamel Fluting Rings & Cream-Gold Rim Bead so the lid catches warm studio highlights!
      setMatClass(2); setDetail(0);
      b.torus(0xf8963e, 0.36, 0.014, 0, 0.222, 0, Math.PI / 2, 0, 0, 56);
      b.torus(0xf48430, 0.64, 0.015, 0, 0.168, 0, Math.PI / 2, 0, 0, 64);
      b.torus(0xe86c22, 0.90, 0.016, 0, 0.082, 0, Math.PI / 2, 0, 0, 72);
      b.torus(0xf6dec0, 1.015, 0.015, 0, 0.024, 0, Math.PI / 2, 0, 0, 72);

      // Sculpted Brushed-Brass Escutcheon Plate + Riveted Arching Brass Bail Handle on the Lid Crown!
      setMatClass(1); setDetail(0);
      b.cyl(0xdca038, 0.165, 0.185, 0.022, 32, 0, 0.245, 0);
      b.torus(0xf8dc88, 0.165, 0.008, 0, 0.256, 0, Math.PI / 2, 0, 0, 32);
      for (const s of [-1, 1]) {
        b.ball(0xfce494, 0.022, 1, s * 0.125, 0.262, 0);
      }
      pushSweptTube(
        b,
        [[-0.125, 0.26, 0], [-0.10, 0.345, 0], [0, 0.372, 0], [0.10, 0.345, 0], [0.125, 0.26, 0]],
        (u) => 0.020 + Math.sin(u * Math.PI) * 0.008,
        { tubularSegs: 20, radialSegs: 10, color: (u) => lerpHex(0xc88e2e, 0xffe898, Math.sin(u * Math.PI)), matClass: 1, detail: 0 }
      );

      // Glossy Simmer Condensation Beads & Whole Black Peppercorns around the Enamel Lid
      setMatClass(2);
      for (let cd = 0; cd < 10; cd++) {
        const ca = cd * 2.1 + 0.4;
        const cr = 0.46 + (cd % 3) * 0.17;
        const cy = lerp(0.21, 0.09, (cr - 0.36) / 0.58);
        b.ball(cd % 3 === 0 ? 0x3b2218 : 0xfff4dc, cd % 3 === 0 ? 0.013 : 0.015, 1, Math.cos(ca) * cr, cy, Math.sin(ca) * cr, 1.1, 0.65, 1.1);
      }

      pushSweptTube(
        b,
        [[-0.38, 0.195, 0.18], [0.02, 0.252, 0.24], [0.42, 0.185, 0.14]],
        (u) => lerp(0.016, 0.010, u),
        { tubularSegs: 24, radialSegs: 8, color: 0x684426, matClass: 4, detail: 0 }
      );
      for (let lf = 0; lf < 18; lf++) {
        const lu = lf / 17;
        const lx = lerp(-0.32, 0.36, lu);
        const lz = lerp(0.19, 0.16, lu) + Math.sin(lu * Math.PI) * 0.05;
        const s = lf % 2 ? 1 : -1;
        pushSweptTube(
          b,
          [[lx, 0.23, lz], [lx + 0.06, 0.285 + (lf % 3) * 0.008, lz + s * 0.085]],
          (u) => 0.016 * (1 - u * 0.72),
          { tubularSegs: 8, radialSegs: 6, groove: 0, color: (u) => lerpHex(0x2c7420, 0x92e462, u), matClass: 6, detail: 0 }
        );
      }
      setMatClass(6); setDetail(0);
      for (let k = 0; k < 8; k++) {
        const ka = (k / 8) * TAU + 0.18;
        const cx = -0.26 + Math.cos(ka) * 0.055;
        const cz = -0.22 + Math.sin(ka) * 0.055;
        pushSweptTube(
          b,
          [[-0.26, 0.236, -0.22], [cx, 0.242, cz], [-0.26 + Math.cos(ka) * 0.105, 0.230, -0.22 + Math.sin(ka) * 0.105]],
          (u) => Math.sin(u * Math.PI * 0.88) * 0.025 + 0.005,
          { tubularSegs: 8, radialSegs: 6, sx: 1.15, sy: 0.62, color: 0x6e2e16, matClass: 6, detail: 0 }
        );
        b.ball(0xc86c2c, 0.012, 1, cx, 0.250, cz);
      }
      setMatClass(-1); setDetail(-1);
    } else {
      // High-Detail Robotic Bulkhead Hatch Lid: 8 Radial Structural Ribs, 24 Hex Rivets, Twin Relief Valves & Geared Lock-Wheel!
      const hProf = [
        [0.002, 0.19], [0.54, 0.18], [0.74, 0.12], [1.02, 0.055], [1.06, 0.0], [0.96, -0.02], [0.002, 0.10],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      pushPaintedGeo(
        b,
        new THREE.LatheGeometry(hProf, 64),
        (x, y, z) => {
          const r = Math.hypot(x, z);
          if (Math.abs(r - 0.72) < 0.022 && y > 0.08) return 0xdca032;
          return y > 0.12 ? 0x566e8c : y > 0.03 ? 0x3b4d64 : 0x222e3e;
        },
        { matClass: 1, detail: 0 }
      );
      setMatClass(1); setDetail(0);
      // Concentric brushed-titanium compression ring (`r = 0.70`) + outer rim collar (`r = 1.00`)
      b.torus(0xdca032, 0.70, 0.018, 0, 0.136, 0, Math.PI / 2, 0, 0, 48);
      b.torus(0x7692b4, 0.99, 0.022, 0, 0.064, 0, Math.PI / 2, 0, 0, 56);
      // 8 True Radial Beveled Structural Gusset I-Beams radiating from Central Hub (`r = 0.20`) to Perimeter Rim (`r = 0.95`)!
      for (let rb = 0; rb < 8; rb++) {
        const ra = (rb / 8) * TAU;
        const cx = Math.cos(ra), cz = Math.sin(ra);
        pushSweptTube(
          b,
          [[cx * 0.19, 0.202, cz * 0.19], [cx * 0.56, 0.172, cz * 0.56], [cx * 0.95, 0.078, cz * 0.95]],
          (u) => lerp(0.034, 0.026, u),
          { tubularSegs: 8, radialSegs: 6, squareness: 0.65, color: rb % 2 === 0 ? 0x8aa6c8 : 0x5c7696, matClass: 1, detail: 0 }
        );
        // Gusset flange bolts along each rib
        b.ball(0xd4e6f8, 0.015, 1, cx * 0.44, 0.192, cz * 0.44);
        b.ball(0xd4e6f8, 0.015, 1, cx * 0.82, 0.112, cz * 0.82);
      }
      // 4 Recessed Armored Reactor Core Sight-Glass Viewports nestled between the radial gusset ribs!
      for (let vp = 0; vp < 4; vp++) {
        const va = (vp / 4) * TAU + Math.PI / 8;
        const vx = Math.cos(va) * 0.48, vz = Math.sin(va) * 0.48;
        b.cyl(0x324258, 0.082, 0.092, 0.036, 16, vx, 0.176, vz);
        b.torus(0x98b4d4, 0.074, 0.010, vx, 0.194, vz, Math.PI / 2, 0, 0, 16);
      }
      for (let rv = 0; rv < 16; rv++) {
        const va = (rv / 16) * TAU + 0.19;
        b.ball(0xc4dcf4, 0.018, 1, Math.cos(va) * 0.94, 0.076, Math.sin(va) * 0.94);
      }
      // Twin Spring-Loaded Brass/Chrome Pressure Blowoff Valves (`x = ±0.56, z = +0.23`) + Copper Coils & Braided Sensor Cables
      for (const s of [-1, 1]) {
        const vx = s * 0.54, vz = 0.22;
        b.cyl(0x384a62, 0.056, 0.068, 0.055, 14, vx, 0.175, vz);
        b.cyl(0xd4e6f8, 0.028, 0.028, 0.11, 12, vx, 0.24, vz);
        for (let sp = 0; sp < 3; sp++) {
          b.torus(0xd47c38, 0.038, 0.007, vx, 0.215 + sp * 0.022, vz, Math.PI / 2, 0, 0, 12);
        }
        b.cyl(0xe2a234, 0.048, 0.038, 0.028, 14, vx, 0.298, vz);
        pushSweptTube(
          b,
          [[vx, 0.21, vz], [s * 0.32, 0.245, 0.10], [s * 0.14, 0.225, 0]],
          () => 0.012,
          { tubularSegs: 10, radialSegs: 6, color: 0x202c3c, matClass: 1, detail: 0 }
        );
      }
      // Lid Telemetry Junction Box (`z = -0.52`)
      b.cbox(0x465c78, 0.22, 0.065, 0.15, 0, 0.185, -0.52, 0.008);
      b.cbox(0xe2a234, 0.16, 0.018, 0.09, 0, 0.220, -0.52, 0.003);
      // Geared Central Motorized Lock-Wheel Turret (`y = 0.18 .. 0.35`)
      b.cyl(0x3a4d66, 0.17, 0.20, 0.065, 18, 0, 0.20, 0);
      b.cyl(0x7692b4, 0.072, 0.086, 0.15, 24, 0, 0.255, 0);
      b.torus(0xa8c4e4, 0.34, 0.030, 0, 0.318, 0, Math.PI / 2, 0, 0, 44);
      b.cyl(0xe2a234, 0.082, 0.082, 0.036, 16, 0, 0.342, 0);
      for (let sp = 0; sp < 3; sp++) {
        const sa = (sp / 3) * Math.PI;
        b.cbox(0x98b4d4, 0.66, 0.028, 0.038, 0, 0.318, 0, 0.008, 0, sa, 0);
      }
      setMatClass(-1); setDetail(-1);
      b.torus(0x62d8ff, 0.18, 0.009, 0, 0.232, 0, Math.PI / 2, 0, 0, 24);
      for (let vp = 0; vp < 4; vp++) {
        const va = (vp / 4) * TAU + Math.PI / 8;
        b.gball(vp % 2 === 0 ? 0x62d8ff : 0xff8ce0, 2.25, 0.056, 2, Math.cos(va) * 0.48, 0.186, Math.sin(va) * 0.48, 1.0, 0.32, 1.0);
      }
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.39;
        b.gball(k % 2 ? 0xff78dc : 0x62d8ff, 2.15, 0.026, 1, Math.cos(a) * 0.84, 0.108, Math.sin(a) * 0.84);
      }
    }
  }));
  potGrp.add(lidGrp);

  return { potGrp, lidGrp, braise, lockDogs, needleGrp };
}

/**
 * Scene 1 of 'guardian': 80-Seg Simmering Dutch Oven / Pressurized Furnace Bulkhead ('simmering_dutch_oven')
 * @param {0 | 1} [layerOverride]
 */
export function buildSimmeringDutchOvenPiece(layerOverride) {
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
    setSoft(war ? 0.95 : 1.32);

    const stage = new THREE.Group();
    stage.rotation.set(0.24, 0, -0.09);
    root.add(stage);

    const spinGrp = new THREE.Group();
    stage.add(spinGrp);

    const { potGrp, lidGrp, braise, lockDogs, needleGrp } = buildDutchOvenVessel(piece, mat, disposables, war, 1.0);
    spinGrp.add(potGrp);

    /** @type {THREE.Group[]} */
    const plumes = [];
    for (let i = 0; i < 4; i++) {
      const pg = piece((b) => addCloudSteamPlume(b, war, i), false);
      const a = (i / 4) * TAU + 0.5;
      pg.position.set(Math.cos(a) * 0.74, 0.16, Math.sin(a) * 0.74);
      pg.rotation.y = -a;
      spinGrp.add(pg);
      plumes.push(pg);
    }

    /** @type {THREE.Group[]} */
    const sparks = [];
    for (let i = 0; i < 12; i++) {
      const sp = piece((b) => {
        b.gball(war ? (i % 2 ? 0xff78dc : 0xff8a32) : 0xffd678, 1.95, 0.019, 1);
      }, false);
      spinGrp.add(sp);
      sparks.push(sp);
    }

    const applySimmer = (t) => {
      spinGrp.rotation.y = -0.24 + Math.sin(t * 0.26) * 0.26;
      const surge = Math.pow(Math.max(0, Math.sin(t * 2.2)), 1.45);
      const chatter = Math.sin(t * 15.0) * 0.015 * surge;
      lidGrp.position.y = 0.33 + surge * 0.092 + Math.abs(chatter);
      lidGrp.rotation.x = -surge * 0.092 + chatter;
      lidGrp.rotation.z = Math.cos(t * 12.5) * 0.028 * surge;

      braise.update(t, Math.cos(t * 1.8) * 0.25, Math.sin(t * 1.8) * 0.25, 0.75 + surge);

      if (needleGrp) {
        needleGrp.rotation.z = -0.82 - surge * 0.34 + Math.sin(t * 22) * 0.05;
      }
      for (let i = 0; i < lockDogs.length; i++) {
        lockDogs[i].rotation.z = surge * 0.18;
      }

      for (let i = 0; i < plumes.length; i++) {
        const u = (t * 0.40 + i * 0.25) % 1;
        plumes[i].position.y = 0.18 + u * 0.44;
        plumes[i].scale.setScalar((0.62 + surge * 0.34) * (0.65 + Math.sin(u * Math.PI) * 0.48));
      }
      for (let i = 0; i < sparks.length; i++) {
        const u = (t * 0.58 + i * 0.17) % 1;
        const a = (i / 12) * TAU + 0.3;
        const rad = 0.98 + u * 0.38;
        sparks[i].position.set(Math.cos(a) * rad, 0.33 + Math.sin(u * Math.PI) * 0.24 - u * u * 0.36, Math.sin(a) * rad);
        sparks[i].scale.setScalar(1 - u * 0.85);
      }
    };

    applySimmer(0);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applySimmer(t); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}

/**
 * Helper: Push an anatomical 84x52 Sculpted Tortoise Carapace (5 vertebral + 8 costal + 16 scalloped marginal scutes,
 * concentric keratin growth annuli in Market, bolted Line 07 reactive casemate plates in War, or Celadon-Jade + Kintsugi Gold).
 * @param {import('./build.js').Builder} b
 * @param {number} radius
 * @param {boolean} war
 * @param {boolean} [jadeMode=false]
 * @param {number} [headDirZ=-1]
 */
function pushTortoiseScuteDome(b, radius, war, jadeMode = false, headDirZ = -1) {
  const geo = new THREE.SphereGeometry(radius, 84, 52, 0, TAU, 0, Math.PI * 0.53);
  const gp = geo.attributes.position;
  /** @type {Array<[number, number, number]>} */
  const scutes = [
    [0, 0.98, 0.0],
    [0, 0.88, 0.38 * headDirZ],
    [0, 0.88, -0.38 * headDirZ],
    [0, 0.64, 0.74 * headDirZ],
    [0, 0.62, -0.76 * headDirZ],
    [-0.56, 0.72, 0.54 * headDirZ],
    [0.56, 0.72, 0.54 * headDirZ],
    [-0.64, 0.76, 0.18 * headDirZ],
    [0.64, 0.76, 0.18 * headDirZ],
    [-0.64, 0.74, -0.22 * headDirZ],
    [0.64, 0.74, -0.22 * headDirZ],
    [-0.54, 0.68, -0.58 * headDirZ],
    [0.54, 0.68, -0.58 * headDirZ],
  ];
  for (let m = 0; m < 16; m++) {
    const a = ((m + 0.5) / 16) * TAU;
    scutes.push([Math.cos(a) * 0.95, 0.18, Math.sin(a) * 0.98]);
  }

  const seamArr = new Float32Array(gp.count);
  const ringArr = new Float32Array(gp.count);
  for (let i = 0; i < gp.count; i++) {
    const ux = gp.getX(i) / radius, uy = gp.getY(i) / radius, uz = gp.getZ(i) / radius;
    const fz = uz * headDirZ;
    let d1 = 9, d2 = 9;
    for (const sc of scutes) {
      const d = Math.hypot(ux - sc[0], uy - sc[1], uz - sc[2]);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
    const seam = smooth(clamp((d2 - d1) / 0.11, 0, 1));
    const annuli = (!war && !jadeMode) ? Math.sin(d1 * 56.0) * 0.5 + 0.5 : 0;
    seamArr[i] = seam;
    ringArr[i] = annuli;

    const rearBroaden = 1.0 - fz * 0.065;
    const ang = Math.atan2(uz, ux);
    const marginalScallop = uy < 0.22 ? (0.22 - uy) * (0.20 + 0.055 * Math.cos(ang * 16)) : 0;
    const nuchalArch = fz > 0.58 && uy < 0.28
      ? smooth(clamp((fz - 0.58) / 0.36, 0, 1)) * (1 - clamp(Math.abs(ux) / 0.44, 0, 1)) * (0.28 - uy) * 0.42
      : 0;
    const legArch = uy < 0.24 && Math.abs(ux) > 0.46 && (Math.abs(fz - 0.46) < 0.26 || Math.abs(fz + 0.48) < 0.26)
      ? (0.24 - uy) * 0.22
      : 0;
    const scuteBoss = seam * radius * (jadeMode ? 0.052 : 0.062) + ((!war && !jadeMode) ? (annuli - 0.5) * seam * radius * 0.008 : 0);

    gp.setXYZ(
      i,
      gp.getX(i) * (0.89 * rearBroaden + marginalScallop) + ux * scuteBoss,
      gp.getY(i) * (jadeMode ? 0.52 : 0.58) + (nuchalArch + legArch) * radius + uy * scuteBoss,
      gp.getZ(i) * (1.16 + marginalScallop * 0.85) + uz * scuteBoss
    );
  }

  let kIdx = 0;
  const nonIdx = geo.toNonIndexed();
  const idxAttr = geo.getIndex();
  const vCount = nonIdx.attributes.position.count;
  const triSeam = new Float32Array(vCount);
  const triRing = new Float32Array(vCount);
  if (idxAttr) {
    for (let k = 0; k < idxAttr.count; k++) {
      const vi = idxAttr.getX(k);
      triSeam[k] = seamArr[vi];
      triRing[k] = ringArr[vi];
    }
  }
  geo.dispose();

  pushPaintedGeo(b, nonIdx, (x, y, z) => {
    const idx = Math.min(vCount - 1, kIdx++);
    const sm = triSeam[idx];
    const rn = triRing[idx];
    const fz = (z / radius) * headDirZ;
    if (jadeMode) {
      if (sm < 0.17) return 0xf6cc62;
      if (war) return lerpHex(0x36596b, 0x76b8c8, clamp(y / (radius * 0.48) * 0.85 + sm * 0.2, 0, 1));
      return lerpHex(0x276e4e, 0x92eab8, clamp(y / (radius * 0.48) * 0.8 + sm * 0.24, 0, 1));
    }
    if (war) {
      if (sm < 0.15) return 0x18212e;
      if (fz > 0.18 && Math.abs(Math.abs(x / radius) - (fz - 0.12) * 0.72) < 0.068) return 0xe8a836;
      const hi = clamp(y / (radius * 0.54), 0, 1);
      return lerpHex(0x2e3d52, 0x6a84a4, hi * 0.82 + sm * 0.18);
    }
    if (sm < 0.13) return fz > 0.15 && Math.abs(x) < radius * 0.36 ? 0xecc464 : 0x3b1c0c;
    const crown = clamp(y / (radius * 0.56), 0, 1);
    const scuteCore = clamp(sm * 0.72 + crown * 0.38 - rn * 0.14, 0, 1);
    if (y < radius * 0.09) return lerpHex(0x4a3822, 0x8c6230, sm);
    return scuteCore < 0.52
      ? lerpHex(0x4e2410, 0xa8521c, scuteCore / 0.52)
      : lerpHex(0xa8521c, 0xe89c3c, (scuteCore - 0.52) / 0.48);
  }, { matClass: jadeMode ? 2 : (war ? 1 : 2), detail: 0 });
}

/**
 * Helper: Push sculpted Tortoise Plastron (undershell) & axillary/inguinal lateral shell bridges.
 * @param {import('./build.js').Builder} b
 * @param {number} radius
 * @param {boolean} war
 * @param {boolean} [jadeMode=false]
 * @param {number} [headDirZ=-1]
 */
function pushTortoisePlastron(b, radius, war, jadeMode = false, headDirZ = -1) {
  const pGeo = new THREE.BoxGeometry(radius * 1.32, radius * 0.16, radius * 1.78, 24, 4, 30);
  const pp = pGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    let x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
    const ux = x / (radius * 0.66), uz = z / (radius * 0.89);
    const fz = uz * headDirZ;
    const legCut = (Math.abs(fz - 0.52) < 0.34 || Math.abs(fz + 0.52) < 0.34) ? 0.74 : 1.0;
    const taper = 1.0 - Math.pow(Math.abs(uz), 2.2) * 0.34;
    x *= taper * legCut;
    const dish = y < 0 ? Math.cos(ux * 1.2) * Math.cos(uz * 1.2) * -radius * 0.025 : 0;
    const gularLip = fz > 0.72 ? (fz - 0.72) * radius * 0.12 : 0;
    pp.setXYZ(i, x, y - radius * 0.045 + dish + gularLip, z);
  }
  pushPaintedGeo(b, pGeo, (x, _y, z) => {
    if (jadeMode) return war ? 0x3b6476 : 0x357c5a;
    if (war) return Math.abs(x) > radius * 0.44 ? 0x3e5068 : 0x243042;
    const seam = Math.abs(x) < radius * 0.022 || Math.abs(Math.sin((z / radius) * 9.0)) < 0.09;
    return seam ? 0x8c6232 : 0xdcb878;
  }, { matClass: jadeMode ? 2 : (war ? 1 : 6), detail: 0 });

  for (const s of [-1, 1]) {
    pushSweptTube(
      b,
      [
        [s * radius * 0.72, radius * 0.04, headDirZ * radius * 0.24],
        [s * radius * 0.80, radius * 0.01, 0],
        [s * radius * 0.72, radius * 0.04, -headDirZ * radius * 0.24],
      ],
      () => radius * 0.095,
      {
        tubularSegs: 14, radialSegs: 10, sx: 0.85, sy: 1.25,
        color: jadeMode ? (war ? 0x48788c : 0x3d8c66) : (war ? 0x465a74 : 0x9c5c26),
        matClass: jadeMode ? 2 : (war ? 1 : 2), detail: 0,
      }
    );
  }
}

/**
 * Helper: Build a detailed anatomical Tortoise Head (sculpted prefrontal shields, supraorbital ridges, hooked keratinous beak,
 * tympanic cheek scale, lower jaw, and expressive eyes + upper/lower eyelids).
 * @param {(fn: (b: Builder) => void, shadow?: boolean) => THREE.Group} piece
 * @param {boolean} war
 * @param {number} [scale=1]
 * @param {boolean} [jadeMode=false]
 */
function buildSculptedTortoiseHead(piece, war, scale = 1, jadeMode = false) {
  const headGrp = new THREE.Group();
  headGrp.scale.setScalar(scale);

  headGrp.add(piece((b) => {
    if (war && !jadeMode) {
      // Dedicated Hard-Surface Industrial Mecha-Tortoise Cranium, Optic Gimbal Turrets, Respirators & Hydraulic Mandible!
      setMatClass(1); setDetail(0);
      // Main faceted titanium cranial chassis + sloped armored snout hood + rear occipital heatsink block
      b.cbox(0x4c6482, 0.20, 0.13, 0.24, 0, 0.018, -0.01, 0.014);
      b.cbox(0x6e8aa8, 0.17, 0.095, 0.18, 0, 0.022, 0.10, 0.012, 0.16, 0, 0);
      b.cbox(0x88a4c4, 0.12, 0.062, 0.10, 0, -0.002, 0.175, 0.008, 0.24, 0, 0);
      // Forehead `UNIT-07` armored rangefinder crest + amber hazard cowling + twin micro-antennas
      b.cbox(0x36485e, 0.13, 0.042, 0.19, 0, 0.088, 0.02, 0.006, 0.10, 0, 0);
      b.cbox(0xf0b242, 0.068, 0.026, 0.15, 0, 0.108, 0.035, 0.004, 0.10, 0, 0);
      for (let fn = -2; fn <= 2; fn++) {
        b.cbox(0x243042, 0.15, 0.016, 0.016, 0, 0.078, -0.09 + fn * 0.026, 0.002);
      }
      for (const s of [-1, 1]) {
        // Sloped side cheek armor plates + hex rivets + copper/steel respirator canister pods
        b.cbox(0x7692b4, 0.042, 0.088, 0.19, s * 0.104, 0.006, 0.01, 0.007, 0.06, s * 0.14, 0);
        b.ball(0xdceaf8, 0.011, 1, s * 0.124, 0.034, 0.04);
        b.ball(0xdceaf8, 0.011, 1, s * 0.124, -0.018, -0.04);
        // Side cylindrical respirator filter canister with copper end-cap
        b.cyl(0x324258, 0.030, 0.030, 0.065, 12, s * 0.116, -0.032, -0.055, 0.25, 0, Math.PI / 2);
        b.cyl(0xd47c38, 0.024, 0.024, 0.074, 12, s * 0.116, -0.032, -0.055, 0.25, 0, Math.PI / 2);
        // Brow armor visor hood & circular bolted optic gimbal bezel (`s * 0.090, 0.030, 0.072`)
        b.cbox(0x8aa6c8, 0.058, 0.028, 0.095, s * 0.088, 0.068, 0.075, 0.004, 0.12, s * 0.32, -s * 0.18);
        b.torus(0xa8c4e4, 0.032, 0.007, s * 0.092, 0.030, 0.076, 0, Math.PI / 2 - s * 0.42, 0, 16);
        // Exposed miniature chrome hydraulic jaw-actuator piston connecting skull to lower mandible!
        pushSweptTube(
          b,
          [[s * 0.102, 0.005, -0.01], [s * 0.086, -0.055, 0.065]],
          () => 0.009,
          { tubularSegs: 6, radialSegs: 6, color: 0xe2eefc, matClass: 1, detail: 0 }
        );
        // Snout intake louver slots + micro sensor whip antenna
        b.cbox(0x161e2a, 0.020, 0.012, 0.022, s * 0.032, 0.014, 0.215, 0.002);
        b.cyl(0x9cb8d8, 0.004, 0.006, 0.085, 6, s * 0.068, 0.125, -0.08, -0.32, 0, -s * 0.15);
      }
      // Heavy articulated mechanical lower mandible clamp + front vox/intake grille bars + chin tow-ring
      b.cbox(0x36485e, 0.145, 0.048, 0.21, 0, -0.058, 0.045, 0.008, -0.06, 0, 0);
      b.cbox(0x6c86a6, 0.115, 0.038, 0.095, 0, -0.056, 0.145, 0.006, -0.10, 0, 0);
      for (let gr = -1; gr <= 1; gr++) {
        b.cbox(0x141c28, 0.016, 0.024, 0.02, gr * 0.028, -0.056, 0.188, 0.002);
      }
      b.torus(0xe2a234, 0.022, 0.0055, 0, -0.078, 0.175, Math.PI / 2, 0, 0, 12);
      setMatClass(-1);
      b.gbox(0x62d8ff, 2.25, 0.072, 0.014, 0.022, 0, 0.088, 0.118, 0.16, 0, 0);
      b.gbox(0xff9c38, 2.05, 0.064, 0.010, 0.016, 0, -0.036, 0.192);
      return;
    }

    const cGeo = new THREE.SphereGeometry(0.145, 36, 26);
    const cp = cGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
      const ux = x / 0.145, uy = y / 0.145, uz = z / 0.145;
      const snout = uz > 0 ? 1.0 - uz * 0.34 : 1.0 - (-uz) * 0.12;
      x *= 0.82 * snout;
      y *= uz > 0.2 ? lerp(0.76, 0.56, clamp((uz - 0.2) / 0.8, 0, 1)) : 0.76;
      z *= 1.38;
      if (uy > 0.22 && Math.abs(ux) > 0.38 && uz > 0.05 && uz < 0.68) {
        y += 0.018;
        x += Math.sign(x) * 0.010;
      }
      if (uz > 0.72 && uy < 0.08) {
        y -= (uz - 0.72) * 0.055;
      }
      cp.setXYZ(i, x, y, z);
    }
    pushPaintedGeo(b, cGeo, (x, y, z) => {
      if (jadeMode) return war ? 0x5c96a8 : 0x4ca87c;
      if (z > 0.122 && y < 0.025) return 0xd8b87c;
      if (y > 0.064) return 0xc8a062;
      return lerpHex(0x886c42, 0xc29c5e, clamp((y + 0.09) / 0.18, 0, 1));
    }, { matClass: jadeMode ? 2 : 6, detail: 0 });

    setMatClass(jadeMode ? 2 : 6); setDetail(0);
    const jawCol = jadeMode ? (war ? 0x487a8c : 0x3c8c66) : 0xa4824c;
    b.ball(jawCol, 0.088, 2, 0, -0.058, 0.045, 0.78, 0.44, 1.36);

    const cheekCol = jadeMode ? 0xf6cc62 : 0xd4b070;
    const browCol = jadeMode ? (war ? 0x74b0c2 : 0x62be90) : 0xd8b474;
    for (const s of [-1, 1]) {
      b.ball(cheekCol, 0.034, 1, s * 0.104, -0.008, -0.035, 0.40, 0.96, 0.98);
      b.ball(cheekCol, 0.019, 1, s * 0.094, -0.034, 0.015, 0.48, 0.72, 0.85);
      b.ball(browCol, 0.026, 1, s * 0.076, 0.062, 0.072, 1.18, 0.48, 1.38);
      if (!jadeMode) {
        // Prefrontal, supraocular & temporal cranial shield scales + hooked beak tomium ridge
        b.ball(0xc89e60, 0.025, 1, s * 0.034, 0.068, 0.118, 0.96, 0.36, 1.22);
        b.ball(0xb88e52, 0.028, 1, s * 0.048, 0.074, 0.018, 1.05, 0.34, 1.15);
        b.ball(0xe2c286, 0.018, 1, s * 0.062, -0.024, 0.128, 0.72, 0.55, 1.35);
        b.ball(0x3a2818, 0.010, 1, s * 0.026, 0.024, 0.188);
      }
    }
    if (!jadeMode) {
      b.ball(0xdfc084, 0.030, 1, 0, 0.075, 0.065, 1.10, 0.34, 1.30);
      b.ball(0xc49a5c, 0.032, 1, 0, 0.076, -0.015, 1.15, 0.32, 1.20);
      // Hooked upper keratinous beak tip
      pushSweptTube(
        b,
        [[-0.048, -0.012, 0.155], [0, -0.026, 0.204], [0.048, -0.012, 0.155]],
        (u) => 0.012 + Math.sin(u * Math.PI) * 0.006,
        { tubularSegs: 10, radialSegs: 6, color: 0xe6ca90, matClass: 2, detail: 0 }
      );
    }
    setMatClass(-1);
  }));

  /** @type {THREE.Group[]} */
  const eyes = [];
  /** @type {THREE.Group[]} */
  const lids = [];
  for (const s of [-1, 1]) {
    const ePivot = new THREE.Group();
    ePivot.position.set(s * 0.090, 0.030, 0.072);
    ePivot.rotation.y = s * 0.42;
    headGrp.add(ePivot);

    const eyeBall = piece((b) => {
      if (war && !jadeMode) {
        setMatClass(1); setDetail(0);
        b.cyl(0x161e2a, 0.026, 0.026, 0.022, 14, 0, 0, 0.004, Math.PI / 2, 0, 0);
        setMatClass(-1);
        b.torus(0xffa838, 0.017, 0.0045, 0, 0, 0.016, 0, 0, 0, 16);
        b.gball(0xffe69c, 2.45, 0.011, 1, 0, 0, 0.018);
      } else if (jadeMode) {
        b.gball(0xffe28a, 2.15, 0.024, 2, 0, 0, 0);
      } else {
        setMatClass(2); setDetail(0);
        b.ball(0xdca034, 0.026, 2, 0, 0, 0);
        b.ball(0x140d0a, 0.015, 1, 0, 0, 0.015);
        setMatClass(-1);
        b.gball(0xfff4d2, 2.1, 0.006, 1, -s * 0.005, 0.008, 0.022);
      }
    }, false);
    ePivot.add(eyeBall);
    eyes.push(eyeBall);

    const lidGrp = new THREE.Group();
    lidGrp.add(piece((b) => {
      const lidCol = jadeMode ? (war ? 0x5c96a8 : 0x4ca87c) : (war ? 0x5c7696 : 0x967646);
      setMatClass(jadeMode ? 2 : (war ? 1 : 6)); setDetail(0);
      b.ball(lidCol, 0.029, 2, 0, 0.006, 0, 1.06, 0.72, 1.06);
      setMatClass(-1);
    }));
    lidGrp.scale.set(1, 0.15, 1);
    ePivot.add(lidGrp);
    lids.push(lidGrp);
  }

  return { headGrp, eyes, lids };
}

/**
 * Scene 2 of 'guardian' ('steadfast_tortoise'):
 *   Atlas Tortoise Bearing the Weight — Floating in the chiaroscuro void on an abyssal threshold plane, an ancient, realistic
 *   Giant Tortoise braces four-square under a living mossy river-crag & gnarled persimmon bonsai world-stone (Market) /
 *   collapsing 12-ton armored blast-gate slab (War) while sheltering a tiny glowing lantern / Chorus sleeper pod safely underneath!
 * @param {0 | 1} [layerOverride]
 */
export function buildSteadfastTortoisePiece(layerOverride) {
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
    b.ao = war ? 0.18 : 0.12;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 0.95 : 1.32);
    setDetail(0);

    // Seamless `#050409` abyssal floor plane (`y = -0.76`) matching Chapters 0 & II (auto-pruned in Journal thumbnails!)
    const abyss = createAbyssalPlane(-0.76);
    root.add(abyss.mesh);
    disposables.push(abyss);

    const stage = new THREE.Group();
    // Level `stage.rotation.x = 0` & `stage.position.y = 0` so all 360° of ground ripples sit cleanly above `abyss` (`-0.76`) with ZERO cutoff!
    stage.rotation.set(0, 0.26, 0);
    stage.position.set(0.0, 0.0, 0.0);
    root.add(stage);

    // 0. Detailed Environmental Frame & Ground Fractures (`y = -0.755`):
    //    Cozy: Multi-Course Carved Ashlar Shrine-Bridge Abutment Piers + Carved Corbels + Splintered Cedar Joists + Climbing Ivy + Rubble
    //    War:  Open-Web Lattice Steel H-Beam Blast-Gate Guide Towers + Toothed Gear-Racks + Hydraulic Brake Calipers + Caged Strobe Beacons!
    stage.add(piece((b) => {
      if (!war) {
        for (const s of [-1, 1]) {
          const px = s * 1.50;
          setMatClass(4); setDetail(0);
          // Stepped carved stone plinth + 5 courses of individual chiseled ashlar blocks with mortar joints
          b.cbox(0x4a3e38, 0.46, 0.14, 0.76, px, -0.685, -0.04, 0.022);
          b.cbox(0x5c4d44, 0.40, 0.08, 0.68, px, -0.575, -0.04, 0.015);
          for (let cr = 0; cr < 5; cr++) {
            const cy = -0.47 + cr * 0.115;
            const splitZ = (cr % 2 === 0 ? 0.06 : -0.06);
            b.cbox(cr % 2 === 0 ? 0x6e5d52 : 0x605046, 0.34, 0.102, 0.32, px + s * 0.01, cy, -0.20 + splitZ * 0.3, 0.014);
            b.cbox(cr % 2 === 0 ? 0x7c6a5e : 0x6a594e, 0.34, 0.102, 0.32, px - s * 0.01, cy, 0.14 + splitZ * 0.3, 0.014);
          }
          // Carved stone scroll corbel bracket + fractured cornice cap + splintered cedar bridge-joist timbers!
          b.cbox(0x887466, 0.40, 0.11, 0.64, px - s * 0.03, 0.11, -0.04, 0.018, 0.02, 0, s * 0.06);
          b.cbox(0x746256, 0.18, 0.14, 0.48, px - s * 0.18, 0.01, -0.04, 0.016, 0, 0, s * 0.38);
          setMatClass(6);
          for (const jz of [-0.18, 0.12]) {
            b.cbox(0x5c381e, 0.28, 0.065, 0.085, px - s * 0.22, 0.13, jz, 0.006, 0.05, s * 0.08, s * 0.16);
          }
          // Fallen rubble cobbles at the pier foot + lush moss cap + climbing ivy vine with 8 cupped leaves
          setMatClass(4);
          b.ball(0x5c4e46, 0.088, 1, px - s * 0.26, -0.71, 0.28, 1.25, 0.52, 1.1);
          b.ball(0x706056, 0.064, 1, px - s * 0.18, -0.72, 0.38, 1.15, 0.48, 1.2);
          setMatClass(3);
          b.ball(0x4e8c38, 0.21, 2, px - s * 0.02, 0.18, -0.02, 1.05, 0.32, 1.38);
          b.ball(0x447c32, 0.16, 1, px - s * 0.22, -0.735, 0.24, 1.35, 0.24, 1.25);
          pushSweptTube(
            b,
            [
              [px - s * 0.15, 0.14, 0.24],
              [px - s * 0.18, -0.08, 0.28],
              [px - s * 0.16, -0.34, 0.26],
              [px - s * 0.19, -0.58, 0.29],
            ],
            (u) => lerp(0.022, 0.008, u),
            { tubularSegs: 16, radialSegs: 6, color: 0x4e321e, matClass: 6, detail: 0 }
          );
          for (let iv = 0; iv < 7; iv++) {
            const iy = 0.08 - iv * 0.10;
            pushCuppedPetal(b, {
              length: 0.11, width: 0.068, cup: 0.014, curl: 0.022,
              baseColor: 0x2d6028, tipColor: iv % 2 === 0 ? 0x8ad054 : 0x62aa3e,
              pos: [px - s * 0.17, iy, 0.27],
              rotY: (iv % 2 === 0 ? 1 : -1) * 0.65 - s * 0.4, pitch: 1.22, uSegs: 6, vSegs: 5,
            });
          }
        }
      } else {
        // Open-Web Lattice Steel H-Beam Blast-Gate Guide Towers (`x = ±1.50, y = -0.755 .. +1.14`)!
        setMatClass(1); setDetail(0);
        for (const s of [-1, 1]) {
          const px = s * 1.50;
          // Heavy bolted deck anchor pad + 4 angled gusset plates + hex anchor bolts
          b.cbox(0x1e2838, 0.48, 0.10, 0.80, px, -0.705, 0, 0.012);
          for (const gz of [-0.28, 0.28]) {
            b.cbox(0x465c78, 0.16, 0.22, 0.045, px - s * 0.14, -0.58, gz, 0.006, 0, 0, s * 0.45);
            b.ball(0xb4cce8, 0.018, 1, px - s * 0.18, -0.648, gz);
          }
          // Twin Open-Web Front & Rear Vertical Steel H-Columns (`z = ±0.24`) + Top Cap Header
          for (const cz of [-0.24, 0.24]) {
            b.cbox(0x3a4d66, 0.18, 1.82, 0.11, px + s * 0.05, 0.24, cz, 0.010);
            b.cbox(0x6c86a6, 0.05, 1.80, 0.14, px - s * 0.04, 0.24, cz, 0.006);
          }
          b.cbox(0x4c6482, 0.28, 0.10, 0.66, px + s * 0.02, 1.14, 0, 0.012);
          // 5 Tiers of Open Diagonal X-Bracing Lattice Struts visible between Front & Rear Columns!
          for (let tr = 0; tr < 5; tr++) {
            const ty = -0.46 + tr * 0.34;
            b.cbox(0x5c7696, 0.045, 0.34, 0.44, px + s * 0.06, ty, 0, 0.005, 0.72, 0, 0);
            b.cbox(0x5c7696, 0.045, 0.34, 0.44, px + s * 0.06, ty, 0, 0.005, -0.72, 0, 0);
            b.cbox(0x283648, 0.20, 0.042, 0.56, px + s * 0.04, ty + 0.17, 0, 0.005);
          }
          // Inner Toothed Rack-and-Pinion Gear Track (`12` steel rack teeth) + Hydraulic Emergency Brake Caliper!
          for (let gt = 0; gt < 12; gt++) {
            b.cbox(gt % 2 === 0 ? 0x8ea8c6 : 0x324258, 0.07, 0.055, 0.16, px - s * 0.08, -0.52 + gt * 0.135, 0, 0.004);
          }
          b.cbox(0xdca032, 0.14, 0.22, 0.32, px - s * 0.09, 0.24, 0, 0.010);
          b.cyl(0xd4e6f8, 0.036, 0.036, 0.14, 12, px - s * 0.02, 0.24, 0.20, 0, 0, Math.PI / 2);
          // Exterior armored power conduit pipe + Caged Red Emergency Strobe Beacon on top!
          b.cyl(0x7692b4, 0.018, 0.018, 1.76, 10, px + s * 0.16, 0.22, 0.28);
          b.cyl(0x36485e, 0.055, 0.065, 0.04, 14, px, 1.21, 0.18);
          b.torus(0x98b4d4, 0.052, 0.005, px, 1.26, 0.18, 0, 0, 0, 14);
          b.torus(0x98b4d4, 0.052, 0.005, px, 1.26, 0.18, 0, Math.PI / 2, 0, 14);
          setMatClass(-1);
          b.gball(0xff4228, 2.35, 0.042, 2, px, 1.26, 0.18);
          b.gbox(0x62d8ff, 1.95, 0.022, 1.45, 0.022, px - s * 0.05, 0.22, 0.31);
          setMatClass(1);
        }
      }
      setMatClass(-1);
    }));

    // 1. Sheltered Sanctuary Beneath the Tortoise's Arched Plastron (`y = -0.755 .. -0.50`, framed dead-center between wide front legs!):
    const sanctuaryGrp = new THREE.Group();
    sanctuaryGrp.position.set(0.0, -0.755, 0.12);
    stage.add(sanctuaryGrp);

    const sanctuaryPulse = new THREE.Group();
    sanctuaryGrp.add(sanctuaryPulse);

    sanctuaryGrp.add(piece((b) => {
      if (!war) {
        setMatClass(4); setDetail(0);
        b.ball(0x52484c, 0.058, 1, -0.19, 0.012, 0.11, 1.35, 0.36, 1.15);
        b.ball(0x64585c, 0.044, 1, 0.03, 0.010, 0.15, 1.25, 0.34, 1.10);
        b.ball(0x4b4246, 0.050, 1, 0.24, 0.011, 0.08, 1.30, 0.35, 1.18);
        setMatClass(3);
        b.ball(0x3f7836, 0.072, 1, -0.14, 0.009, -0.08, 1.45, 0.26, 1.28);
        b.ball(0x569240, 0.056, 1, 0.05, 0.008, -0.11, 1.35, 0.25, 1.22);

        setMatClass(1);
        b.cyl(0xd8a248, 0.088, 0.098, 0.024, 24, -0.09, 0.012, 0.04);
        b.torus(0xeac062, 0.078, 0.007, -0.09, 0.026, 0.04, Math.PI / 2, 0, 0, 24);
        b.cyl(0xd8a248, 0.094, 0.076, 0.026, 24, -0.09, 0.192, 0.04);
        b.cone(0xc88e36, 0.106, 0.032, 24, -0.09, 0.212, 0.04);
        b.ball(0xeac062, 0.016, 1, -0.09, 0.232, 0.04);
        for (let r = 0; r < 6; r++) {
          const ra = (r / 6) * TAU + 0.3;
          b.cyl(0x5c3c22, 0.0055, 0.0055, 0.16, 6, -0.09 + Math.cos(ra) * 0.076, 0.102, 0.04 + Math.sin(ra) * 0.076);
        }
        pushSweptTube(
          b,
          [[-0.16, 0.19, 0.04], [-0.09, 0.252, 0.04], [-0.02, 0.19, 0.04]],
          () => 0.006,
          { tubularSegs: 12, radialSegs: 6, color: 0xeac062, matClass: 1, detail: 0 }
        );

        setMatClass(2);
        b.cyl(0xf8f0df, 0.105, 0.072, 0.022, 24, 0.13, 0.011, -0.02);
        b.torus(0xe8c472, 0.102, 0.006, 0.13, 0.021, -0.02, Math.PI / 2, 0, 0, 24);
        for (let p = 0; p < 8; p++) {
          const pa = (p / 8) * TAU;
          pushCuppedPetal(b, {
            length: 0.095, width: 0.046, cup: 0.016, curl: 0.020,
            baseColor: 0xffe49c, tipColor: 0xfffaf0,
            pos: [0.13, 0.024, -0.02], rotY: pa, pitch: 0.96, uSegs: 8, vSegs: 6,
          });
        }
        setMatClass(-1);
        b.gball(0xffd86e, 2.05, 0.024, 1, 0.13, 0.045, -0.02);
      } else {
        // High-Detail Chorus Hatchling Cryo-Cradle Pod with Roll-Hoops, Telemetry Bar & Coolant Manifolds
        setMatClass(1); setDetail(0);
        for (const sz of [-0.098, 0.098]) {
          b.cbox(0x5c7492, 0.38, 0.022, 0.028, 0, 0.011, sz, 0.004);
          b.cyl(0xb4cce8, 0.015, 0.015, 0.046, 8, -0.13, 0.034, sz);
          b.cyl(0xb4cce8, 0.015, 0.015, 0.046, 8, 0.13, 0.034, sz);
        }
        b.rbox(0xdce6f2, 0.34, 0.125, 0.22, 0, 0.084, 0, 0.036);
        b.cbox(0x3a4d66, 0.36, 0.034, 0.236, 0, 0.072, 0, 0.008);
        for (const rx of [-0.115, 0.0, 0.115]) {
          b.torus(0x6c86a6, 0.115, 0.010, rx, 0.095, 0, 0, Math.PI / 2, 0, 16);
        }
        b.cbox(0xe8a836, 0.09, 0.018, 0.242, -0.06, 0.10, 0, 0.003);
        pushSweptTube(
          b,
          [[-0.17, 0.078, 0.06], [-0.24, 0.045, 0.10], [-0.19, 0.018, 0.12]],
          () => 0.010,
          { tubularSegs: 10, radialSegs: 6, color: 0x7ea0c4, matClass: 1, detail: 0 }
        );
        setMatClass(-1);
        b.gball(0x62d8ff, 2.15, 0.016, 1, -0.15, 0.11, 0.08);
      }
    }));

    sanctuaryPulse.add(piece((b) => {
      if (!war) {
        b.gball(0xffe294, 2.35, 0.072, 2, -0.09, 0.102, 0.04, 0.92, 1.35, 0.92);
        b.gball(0xffb448, 1.55, 0.18, 2, 0.02, 0.018, 0.02, 1.5, 0.12, 1.3);
      } else {
        b.gbox(0xff8ce0, 2.25, 0.19, 0.034, 0.11, 0.02, 0.146, 0);
        b.gball(0xffe298, 2.15, 0.038, 1, 0.02, 0.132, 0);
        b.gball(0xff78dc, 1.45, 0.19, 2, 0, 0.018, 0, 1.6, 0.10, 1.3);
      }
    }, false));

    // 2. Wide-Splayed Power-Stance Tortoise Feet (`y = -0.72`) Digging Claws into Fractured Stone / Buckled Steel Deck Plates!
    /** @type {Array<[number, number, number, number, boolean]>} */
    const footSpecs = [
      [0.62, -0.72, 0.50, 0.36, true],
      [-0.62, -0.72, 0.50, -0.36, true],
      [0.58, -0.72, -0.46, 0.72, false],
      [-0.58, -0.72, -0.46, -0.72, false],
    ];
    stage.add(piece((b) => {
      const skinCol = war ? 0x4c6482 : 0x9c7b4a;
      const darkSkin = war ? 0x2e3d52 : 0x765a34;
      const scaleCol = war ? 0x7c98b8 : 0xd6b070;
      const clawCol = war ? 0xe8ad3c : 0xe8ce96;
      for (const [fx, fy, fz, cyaw] of footSpecs) {
        // Compact stone/steel grip pebbles tucked tightly under each heel (`y = -0.752` so they NEVER occlude ground ripples!)
        setMatClass(war ? 1 : 4); setDetail(0);
        for (let sh = 0; sh < 5; sh++) {
          const sa = cyaw + (sh - 2) * 0.42;
          const sx = fx + Math.sin(sa) * 0.135;
          const sz = fz + Math.cos(sa) * 0.135;
          b.cbox(
            war ? (sh % 2 === 0 ? 0x4c6482 : 0x36485e) : (sh % 2 === 0 ? 0x746256 : 0x5c4d44),
            0.09, 0.016, 0.10,
            sx, -0.752, sz,
            0.004, -0.06, sa, 0
          );
        }

        if (!war) {
          setMatClass(6);
          b.ball(skinCol, 0.144, 2, fx, fy, fz, 1.32, 0.48, 1.30);
          b.ball(darkSkin, 0.128, 2, fx, fy + 0.044, fz, 1.16, 0.38, 1.14);
          for (let k = -2; k <= 2; k++) {
            const ca = cyaw + k * 0.27;
            const dx = Math.sin(ca) * 0.126, dz = Math.cos(ca) * 0.126;
            b.ball(k % 2 === 0 ? scaleCol : skinCol, 0.038, 1, fx + dx * 0.70, fy - 0.002, fz + dz * 0.70, 0.98, 0.72, 1.18);
            b.ball(scaleCol, 0.026, 1, fx + dx * 0.50, fy + 0.026, fz + dz * 0.50, 1.05, 0.58, 1.05);
            pushSweptTube(
              b,
              [
                [fx + dx * 0.74, fy - 0.004, fz + dz * 0.74],
                [fx + dx * 1.14, fy - 0.012, fz + dz * 1.14],
                [fx + dx * 1.46, fy - 0.030, fz + dz * 1.46],
              ],
              (u) => lerp(0.030, 0.008, u),
              { tubularSegs: 8, radialSegs: 6, color: clawCol, matClass: 2, detail: 0 }
            );
          }
        } else {
          // Multi-Layered Robotic Heavy Stabilizer Foot Pad + Twin Ankle Actuators + 4 Articulated 2-Joint Spade-Talons!
          setMatClass(1);
          b.cbox(0x243042, 0.28, 0.052, 0.30, fx, fy - 0.004, fz, 0.010, 0, cyaw, 0);
          b.cbox(0x5c7696, 0.22, 0.046, 0.22, fx, fy + 0.036, fz, 0.008, 0, cyaw, 0);
          b.cyl(0x88a4c6, 0.092, 0.108, 0.058, 16, fx, fy + 0.072, fz);
          b.torus(0xe2a234, 0.096, 0.011, fx, fy + 0.062, fz, Math.PI / 2, 0, 0, 16);
          for (const bs of [-1, 1]) {
            const ba = cyaw + bs * 0.72;
            b.ball(0xdceaf8, 0.015, 1, fx + Math.sin(ba) * 0.11, fy + 0.060, fz + Math.cos(ba) * 0.11);
          }
          for (let k = -1.5; k <= 1.5; k += 1) {
            const ca = cyaw + k * 0.34;
            const sn = Math.sin(ca), cs = Math.cos(ca);
            // Knuckle servo clevis + chrome hinge pin + angled chisel digging talon!
            b.cbox(0x4c6482, 0.048, 0.036, 0.075, fx + sn * 0.135, fy + 0.004, fz + cs * 0.135, 0.004, 0.08, ca, 0);
            b.ball(0xe4f0fc, 0.014, 1, fx + sn * 0.165, fy + 0.008, fz + cs * 0.165);
            b.cbox(
              Math.abs(k) < 1 ? 0xf0b242 : 0x8ea8c8,
              0.050, 0.034, 0.115,
              fx + sn * 0.205, fy - 0.014, fz + cs * 0.205,
              0.005, 0.24, ca, 0
            );
          }
          setMatClass(-1);
          b.gbox(0x62d8ff, 2.05, 0.11, 0.014, 0.022, fx + Math.sin(cyaw) * 0.115, fy + 0.044, fz + Math.cos(cyaw) * 0.115, 0, cyaw, 0);
          setMatClass(1);
        }
      }
      setMatClass(-1);
    }));

    // 3. Hero Tortoise Body (`bodyGrp` at `y = -0.26`, pitched heroically upward in front `-0.065 rad` to drive INTO the load!)
    const bodyGrp = new THREE.Group();
    bodyGrp.position.set(0, -0.26, 0);
    stage.add(bodyGrp);

    bodyGrp.add(piece((b) => {
      pushTortoiseScuteDome(b, 0.74, war, false, 1);
      pushTortoisePlastron(b, 0.74, war, false, 1);

      // Sculpted marginal scute skirt plates & nuchal/supracaudal collar bosses around the carapace perimeter
      setMatClass(war ? 1 : 2); setDetail(0);
      for (let m = 0; m < 24; m++) {
        const ma = (m / 24) * TAU;
        const mx = Math.cos(ma) * 0.66;
        const mz = Math.sin(ma) * 0.855;
        if (mz > 0.70 && Math.abs(mx) < 0.26) continue;
        if (!war) {
          const mCol = m % 2 === 0 ? 0xb46024 : 0x864418;
          b.ball(mCol, 0.074, 1, mx, 0.036 + Math.cos(ma * 2) * 0.012, mz, 0.96, 0.46, 1.16);
        } else {
          b.cbox(m % 2 === 0 ? 0x5c7696 : 0x3a4d66, 0.11, 0.052, 0.14, mx, 0.038, mz, 0.008, 0, -ma, 0);
          b.ball(0xb4cce8, 0.014, 1, mx * 1.05, 0.052, mz * 1.05);
        }
      }

      // Muscular Neck-Pocket Skin Collar & Straining Gular Throat Tendons
      setMatClass(war ? 1 : 6);
      b.torus(war ? 0x3b4d64 : 0x7c5e36, 0.155, 0.036, 0, 0.02, 0.56, 0.22, 0, 0, 22);
      for (const s of [-1, 1]) {
        b.ball(war ? 0x5c7492 : 0xc29a5c, 0.048, 1, s * 0.12, -0.04, 0.60, 1.1, 0.68, 1.25);
      }

      if (!war) {
        // Luminous Golden Kintsugi Stress-Seams across the Carapace Crown & Costal Flanks!
        for (const s of [-1, 1]) {
          pushSweptTube(
            b,
            [[0, 0.41, 0.12], [s * 0.22, 0.37, 0.28], [s * 0.46, 0.22, 0.42], [s * 0.58, 0.08, 0.48]],
            (u) => lerp(0.013, 0.005, u),
            { tubularSegs: 14, radialSegs: 6, color: 0xffe082, glow: 2.05 }
          );
          pushSweptTube(
            b,
            [[0, 0.41, -0.08], [s * 0.24, 0.36, -0.24], [s * 0.48, 0.20, -0.36]],
            (u) => lerp(0.013, 0.005, u),
            { tubularSegs: 12, radialSegs: 6, color: 0xffe082, glow: 2.05 }
          );
        }
      } else {
        // War Mode: High-Detail Faceted Reactive Mecha Carapace, Front Brow Arch, Visible Load-Cell Pylons & Illuminated Chest Core!
        setMatClass(1); setDetail(0);
        // 1. Front Nuchal Armored Load-Bearing Brow Arch & `UNIT-07` Amber Keystone (`z = +0.56 .. +0.72`) right above the head!
        b.cbox(0x6c88a8, 0.44, 0.075, 0.18, 0, 0.215, 0.60, 0.010, 0.18, 0, 0);
        b.cbox(0xf0b242, 0.18, 0.068, 0.15, 0, 0.245, 0.62, 0.008, 0.18, 0, 0);
        for (const s of [-1, 1]) {
          b.cbox(0x4c6482, 0.22, 0.065, 0.16, s * 0.28, 0.175, 0.58, 0.008, 0.16, -s * 0.28, -s * 0.22);
          b.ball(0xe2eefc, 0.016, 1, s * 0.18, 0.245, 0.68);
          b.ball(0xe2eefc, 0.016, 1, s * 0.34, 0.195, 0.64);
        }

        // 2. Armored Gular Neck-Collar Bulkhead + Twin Exposed Chrome Cervical Hydraulic Pistons (`x = ±0.145, z = 0.56 .. 0.85`)!
        b.torus(0xd47c38, 0.168, 0.018, 0, 0.022, 0.58, 0.22, 0, 0, 24);
        for (const s of [-1, 1]) {
          b.cyl(0x324258, 0.026, 0.030, 0.14, 10, s * 0.145, 0.025, 0.62, Math.PI / 2 + 0.12, s * 0.10, 0);
          pushSweptTube(
            b,
            [[s * 0.145, 0.025, 0.64], [s * 0.115, 0.005, 0.86]],
            () => 0.015,
            { tubularSegs: 6, radialSegs: 8, color: 0xe6f2ff, matClass: 1, detail: 0 }
          );
          // Braided copper/steel umbilical cable looping alongside the neck
          pushSweptTube(
            b,
            [[s * 0.17, -0.03, 0.56], [s * 0.16, -0.06, 0.72], [s * 0.10, -0.02, 0.86]],
            () => 0.011,
            { tubularSegs: 10, radialSegs: 6, color: s > 0 ? 0xd47c38 : 0x243042, matClass: 1, detail: 0 }
          );
        }

        // 3. Ventral Plastron Chest Reactor Core, Copper Bus-Bars & Sanctuary Work-Lamps (`z = +0.34 .. +0.56, y = -0.09`)!
        b.cbox(0x36485e, 0.46, 0.068, 0.28, 0, -0.075, 0.44, 0.010, -0.10, 0, 0);
        b.cyl(0x7692b4, 0.095, 0.11, 0.045, 16, 0, -0.098, 0.46, 0.28, 0, 0);
        b.torus(0xe2a234, 0.082, 0.010, 0, -0.112, 0.47, Math.PI / 2 + 0.28, 0, 0, 18);
        for (const s of [-1, 1]) {
          b.cbox(0xd47c38, 0.12, 0.022, 0.032, s * 0.16, -0.092, 0.46, 0.004, 0, 0, s * 0.12);
          b.cyl(0x5c7696, 0.032, 0.038, 0.042, 12, s * 0.21, -0.102, 0.48, 0.35, 0, 0);
        }

        // 4. Camera-Visible Angled Load-Cell Hydraulic Jack-Pylons (`z = +0.40` front shoulders & `z = -0.12` flanks) + Faceted Scute Tiles!
        for (const s of [-1, 1]) {
          for (const [px, py, pz, tiltZ] of [
            [s * 0.37, 0.25, 0.38, -s * 0.18],
            [s * 0.46, 0.23, -0.14, -s * 0.22],
          ]) {
            b.cyl(0x283648, 0.078, 0.092, 0.11, 16, px, py, pz, 0, 0, tiltZ);
            b.cyl(0xe8f4ff, 0.048, 0.048, 0.16, 16, px - tiltZ * 0.25, py + 0.09, pz, 0, 0, tiltZ * 0.5);
            for (let sp = 0; sp < 4; sp++) {
              b.torus(0xd8823c, 0.064, 0.009, px - tiltZ * (0.08 + sp * 0.05), py + 0.035 + sp * 0.028, pz, Math.PI / 2, tiltZ * 0.5, 0, 14);
            }
            b.cbox(0xf0b242, 0.16, 0.036, 0.16, px - tiltZ * 0.35, py + 0.165, pz, 0.006);
          }

          // Multi-layered bolted reactive titanium scute armor plates + chrome lifting shackles across front & costal slopes!
          b.cbox(0x7c98b8, 0.24, 0.042, 0.24, s * 0.24, 0.255, 0.46, 0.008, 0.34, -s * 0.22, -s * 0.32);
          b.cbox(0x324258, 0.14, 0.046, 0.12, s * 0.25, 0.262, 0.46, 0.004, 0.34, -s * 0.22, -s * 0.32);
          b.cbox(0x6e8aa8, 0.22, 0.042, 0.28, s * 0.48, 0.185, 0.15, 0.008, 0.06, 0, -s * 0.52);
          b.torus(0xdceaf8, 0.032, 0.007, s * 0.30, 0.275, 0.52, 0.4, s * 0.3, 0, 12);

          // Flank louvered heatsink radiator pods + dual external braided & copper hydraulic manifolds!
          b.cbox(0x465c78, 0.18, 0.105, 0.68, s * 0.52, 0.165, -0.04, 0.012, 0, 0, s * 0.38);
          for (let fn = -3; fn <= 3; fn++) {
            b.cbox(fn % 2 === 0 ? 0x98b4d4 : 0x243042, 0.048, 0.11, 0.052, s * 0.59, 0.165, -0.04 + fn * 0.088, 0.004, 0, 0, s * 0.38);
          }
          pushSweptTube(
            b,
            [[s * 0.38, 0.28, 0.36], [s * 0.58, 0.20, 0.32], [s * 0.54, 0.05, 0.42]],
            () => 0.019,
            { tubularSegs: 12, radialSegs: 8, color: 0x1e2836, matClass: 1, detail: 0 }
          );
          pushSweptTube(
            b,
            [[s * 0.42, 0.25, 0.22], [s * 0.61, 0.16, 0.18], [s * 0.56, 0.04, 0.32]],
            () => 0.013,
            { tubularSegs: 10, radialSegs: 6, color: 0xd8823c, matClass: 1, detail: 0 }
          );
          b.torus(0x98b2d0, 0.056, 0.014, s * 0.36, 0.06, -0.76, -0.4, 0, 0, 18);
        }

        // Luminous Robotic Telemetry Strain-Seams across the Carapace (matching Cozy's golden kintsugi with crisp cyan/amber circuit traces!)
        for (const s of [-1, 1]) {
          pushSweptTube(
            b,
            [[s * 0.08, 0.36, 0.34], [s * 0.28, 0.30, 0.44], [s * 0.50, 0.16, 0.48]],
            () => 0.009,
            { tubularSegs: 12, radialSegs: 6, color: 0x62d8ff, glow: 2.15 }
          );
        }
        setMatClass(-1);
        b.gbox(0x62d8ff, 2.25, 0.11, 0.016, 0.024, 0, 0.248, 0.695, 0.18, 0, 0);
        b.gball(0x62d8ff, 2.35, 0.052, 2, 0, -0.118, 0.475, 1.0, 0.45, 1.0);
        for (const s of [-1, 1]) {
          b.gball(0xffe094, 2.15, 0.024, 1, s * 0.21, -0.118, 0.49);
          b.gbox(0xff9238, 2.15, 0.075, 0.026, 0.50, s * 0.53, 0.22, -0.04, 0, 0, s * 0.38);
          b.gball(0x62d8ff, 2.25, 0.032, 1, s * 0.37, 0.32, 0.44);
        }
      }

      if (!war) {
        pushSweptTube(
          b,
          [[0, -0.02, -0.76], [0.05, -0.10, -0.92], [0.11, -0.16, -1.00]],
          (u) => lerp(0.064, 0.016, u) * (1 + Math.sin(u * Math.PI * 7) * 0.08),
          { tubularSegs: 14, radialSegs: 8, color: 0x846840, matClass: 6, detail: 0 }
        );
      } else {
        setMatClass(1);
        for (let ts = 0; ts < 4; ts++) {
          const tz = -0.76 - ts * 0.075;
          const ty = -0.02 - ts * 0.038;
          b.cbox(ts % 2 === 0 ? 0x5c7696 : 0x36485e, 0.11 - ts * 0.018, 0.075 - ts * 0.012, 0.068, ts * 0.025, ty, tz, 0.006, -0.35, 0.12, 0);
        }
      }
      setMatClass(-1);
    }));

    // Four Wide-Bowed Muscular/Robotic 3-Joint Bracing Limbs (`legGroups` with rich front-facing osteoderms / hydraulic pistons!)
    /** @type {Array<{ grp: THREE.Group, s: number, front: boolean }>} */
    const legGroups = [];
    for (const [fx, , fz, , isFront] of footSpecs) {
      const s = Math.sign(fx);
      const sx = s * (isFront ? 0.44 : 0.45);
      const sy = -0.03;
      const sz = isFront ? 0.40 : -0.39;
      const lg = new THREE.Group();
      lg.position.set(sx, sy, sz);
      lg.add(piece((b) => {
        const dx = fx - sx;
        const dy = -0.45;
        const dz = fz - sz;
        const kx = dx * 0.58 + s * 0.21;
        const ky = dy * 0.40 + 0.05;
        const kz = dz * 0.55 + (isFront ? 0.09 : -0.06);
        const skinCol = war ? 0x3b4d64 : 0x9c7b4a;
        const scaleCol = 0xd6b06e;
        const brightScale = 0xecd092;
        const darkScale = 0x765832;

        if (!war) {
          setMatClass(6); setDetail(0);
          b.ball(darkScale, 0.168, 2, s * 0.03, -0.01, 0, 1.12, 0.82, 1.12);
          b.ball(skinCol, 0.156, 2, kx * 0.52, ky * 0.52, kz * 0.52, 1.18, 0.92, 1.12);

          pushSweptTube(
            b,
            [[0, 0, 0], [kx, ky, kz], [dx, dy, dz]],
            (u) => (u < 0.46 ? lerp(0.164, 0.184, u / 0.46) : lerp(0.184, 0.126, (u - 0.46) / 0.54)),
            {
              tubularSegs: 26, radialSegs: 12, sx: 1.18, sy: 0.96,
              color: (u) => lerpHex(skinCol, darkScale, clamp(u * 0.36, 0, 1)),
              matClass: 6, detail: 0,
            }
          );

          // Dense Camera-Facing & Lateral Imbricated Osteoderm Armor Scales (`9` rows x `5` arc columns in crisp 3D relief outside the `sx: 1.18` leg tube!)
          setMatClass(2);
          // Upper humerus/shoulder armor scales (`r = 0.195` clearing the `0.185` shoulder/upper-arm radius!)
          for (let ur = 0; ur < 4; ur++) {
            const uu = 0.22 + ur * 0.24;
            const ux = kx * uu, uy = ky * uu, uz = kz * uu;
            for (let uc = -2; uc <= 2; uc++) {
              const ua = s * (0.45 + uc * 0.34) + (isFront ? 0 : Math.PI * 0.85);
              b.ball(
                (ur + uc + 4) % 2 === 0 ? scaleCol : brightScale,
                0.046, 1,
                ux + Math.sin(ua) * 0.198, uy + 0.018, uz + Math.cos(ua) * 0.178,
                1.08, 0.68, 0.96
              );
            }
          }
          // Forearm/shin cylindrical wrap of 9 staggered rows x 5 radial columns sitting proud on the outer `sx: 1.18` surface (`0.208 .. 0.144`)!
          for (let r = 0; r < 9; r++) {
            const u = 0.02 + (r / 8) * 0.88;
            const cx = lerp(kx, dx, u);
            const cy = lerp(ky, dy, u);
            const cz = lerp(kz, dz, u);
            const rx = lerp(0.212, 0.146, u);
            const rz = lerp(0.182, 0.128, u);
            const stag = (r % 2) * 0.22;
            for (let c = 0; c < 5; c++) {
              const ang = s * (-0.18 + c * 0.42 + stag * 0.5) + (isFront ? 0 : Math.PI * 0.85);
              const colPick = (r + c) % 3 === 0 ? brightScale : ((r + c) % 2 === 0 ? scaleCol : 0xb48c4e);
              b.ball(
                colPick,
                0.045 - u * 0.007, 1,
                cx + Math.sin(ang) * rx,
                cy + 0.008,
                cz + Math.cos(ang) * rz,
                1.08, 0.68, 1.04
              );
            }
          }
        } else {
          // Open-Architecture Heavy Siege-Jack Robotic Limb: Shoulder Turret, Truss Humerus, Knee Gear-Drum & Exposed Dual-Piston Shin!
          setMatClass(1); setDetail(0);
          const fSign = isFront ? 1 : -1;
          // 1. Stepped Shoulder Rotary Servo-Turret + Amber Bearing Cap + 4 Hex Bolts
          b.cyl(0x526a88, 0.135, 0.135, 0.19, 18, 0, 0, 0, 0, 0, Math.PI / 2);
          b.cyl(0x88a4c6, 0.095, 0.095, 0.22, 16, s * 0.02, 0, 0, 0, 0, Math.PI / 2);
          b.cyl(0xe2a234, 0.052, 0.052, 0.24, 12, s * 0.02, 0, 0, 0, 0, Math.PI / 2);
          // Twin Open-Truss Upper Humerus Struts + Central Exposed Chrome Upper Hydraulic Ram!
          for (const uzOff of [-0.052, 0.052]) {
            pushSweptTube(b, [[0, 0, uzOff], [kx, ky, kz + uzOff]], () => 0.048, {
              tubularSegs: 6, radialSegs: 6, squareness: 0.65, color: 0x3e526c, matClass: 1, detail: 0,
            });
          }
          pushSweptTube(b, [[s * 0.04, 0.05, 0], [kx * 0.88, ky + 0.04, kz]], () => 0.032, {
            tubularSegs: 6, radialSegs: 8, color: 0xe6f2ff, matClass: 1, detail: 0,
          });
          // Looping black hydraulic jumper hose from shoulder manifold to knee drum
          pushSweptTube(
            b,
            [[s * 0.02, 0.11, fSign * 0.06], [kx * 0.55 + s * 0.10, ky * 0.2 + 0.12, kz * 0.6 + fSign * 0.10], [kx + s * 0.04, ky + 0.06, kz + fSign * 0.08]],
            () => 0.015,
            { tubularSegs: 12, radialSegs: 6, color: 0x1c2634, matClass: 1, detail: 0 }
          );

          // 2. Oversized Bolted Knee Planetary Gear-Drum + Amber Hub + Hex Bolt Ring + Sloped Knee-Cap Guard!
          b.cyl(0x7c98b8, 0.108, 0.108, 0.23, 18, kx, ky, kz, 0, fSign * 0.28, Math.PI / 2);
          b.cyl(0xf0b242, 0.064, 0.064, 0.255, 14, kx, ky, kz, 0, fSign * 0.28, Math.PI / 2);
          b.cbox(0x98b4d4, 0.14, 0.11, 0.08, kx + s * 0.06, ky + 0.03, kz + fSign * 0.095, 0.010, -fSign * 0.25, 0, -s * 0.20);
          for (let kb = 0; kb < 6; kb++) {
            const ka = (kb / 6) * TAU;
            b.ball(0xe8f4ff, 0.013, 1, kx + s * 0.128, ky + Math.sin(ka) * 0.082, kz + Math.cos(ka) * 0.082);
          }

          // 3. Split Open-Frame Forearm/Shin: Outer Lateral Armor Greave + COMPLETELY EXPOSED Front Twin Chrome Rams & Copper Coils!
          const mx = lerp(kx, dx, 0.50), my = lerp(ky, dy, 0.50), mz = lerp(kz, dz, 0.50);
          // Inner dark structural spine beam
          pushSweptTube(b, [[kx, ky, kz - fSign * 0.03], [dx, dy, dz - fSign * 0.02]], () => 0.058, {
            tubularSegs: 6, radialSegs: 6, squareness: 0.60, color: 0x283648, matClass: 1, detail: 0,
          });
          // Outer/lateral beveled reactive armor greave shield (offset outward & slightly aft so front hydraulic rams sit 100% proud in front!)
          const gx = mx + s * 0.088, gz = mz - fSign * 0.025;
          b.cbox(0x6c88a8, 0.145, 0.29, 0.165, gx, my, gz, 0.014, -fSign * 0.16, 0, -s * 0.22);
          b.cbox(0x324258, 0.155, 0.11, 0.125, gx + s * 0.01, my - 0.055, gz, 0.008, -fSign * 0.16, 0, -s * 0.22);
          b.cbox(0xf0b242, 0.152, 0.036, 0.172, gx + s * 0.005, my + 0.082, gz, 0.004, -fSign * 0.16, 0, -s * 0.22);
          for (let lv = -1; lv <= 1; lv++) {
            b.cbox(0x141c28, 0.025, 0.022, 0.085, gx + s * 0.072, my - 0.055 + lv * 0.032, gz, 0.002, -fSign * 0.16, 0, -s * 0.22);
          }
          b.ball(0xe4f0fc, 0.014, 1, gx + s * 0.072, my + 0.115, gz + fSign * 0.05);
          b.ball(0xe4f0fc, 0.014, 1, gx + s * 0.072, my - 0.115, gz + fSign * 0.05);

          // Proud Camera-Facing Primary Coil-Over Shock Cylinder + Secondary Chrome Hydraulic Jack-Ram (`+fSign` front face)!
          /** @type {[number, number, number]} */
          const p1Top = [kx + s * 0.03, ky - 0.02, kz + fSign * 0.105];
          /** @type {[number, number, number]} */
          const p1Bot = [dx + s * 0.02, dy + 0.03, dz + fSign * 0.095];
          /** @type {[number, number, number]} */
          const p1Mid = [lerp(p1Top[0], p1Bot[0], 0.44), lerp(p1Top[1], p1Bot[1], 0.44), lerp(p1Top[2], p1Bot[2], 0.44)];
          pushSweptTube(b, [p1Top, p1Mid], () => 0.036, {
            tubularSegs: 6, radialSegs: 10, color: 0x36485e, matClass: 1, detail: 0,
          });
          pushSweptTube(b, [p1Top, p1Bot], () => 0.024, {
            tubularSegs: 8, radialSegs: 10, color: 0xeef6ff, matClass: 1, detail: 0,
          });
          for (let sp = 0; sp < 5; sp++) {
            const su = 0.26 + sp * 0.125;
            b.torus(
              0xd8823c, 0.040, 0.0085,
              lerp(p1Top[0], p1Bot[0], su),
              lerp(p1Top[1], p1Bot[1], su),
              lerp(p1Top[2], p1Bot[2], su),
              Math.PI / 2, 0, -s * 0.20, 14
            );
          }
          // Secondary inboard chrome stabilizer piston rod
          pushSweptTube(
            b,
            [[kx - s * 0.055, ky - 0.03, kz + fSign * 0.082], [dx - s * 0.045, dy + 0.03, dz + fSign * 0.072]],
            () => 0.019,
            { tubularSegs: 8, radialSegs: 8, color: 0xdceaf8, matClass: 1, detail: 0 }
          );

          setMatClass(-1);
          b.gbox(0x62d8ff, 2.25, 0.028, 0.17, 0.028, gx + s * 0.076, my + 0.01, gz + fSign * 0.068, -fSign * 0.16, 0, -s * 0.22);
          b.gball(0xffa038, 2.15, 0.020, 1, kx + s * 0.03, ky - 0.02, kz + fSign * 0.125);
        }
        setMatClass(-1);
      }));
      bodyGrp.add(lg);
      legGroups.push({ grp: lg, s, front: isFront });
    }

    // Live-Flexing Muscular/Segmented Neck (`createDeformableTube`) + Fiercely Resolute Tortoise Head straining forward-upward!
    const neckTube = createDeformableTube(mat, {
      tubularSegs: 28,
      radialSegs: 16,
      radiusFn: (u) => lerp(0.148, 0.098, u) * (1 + Math.sin(u * Math.PI * (war ? 12 : 7)) * (war ? 0.095 : 0.062)),
      colorFn: (u, ang) => {
        if (war) {
          const w = Math.sin(u * Math.PI * 12);
          if (w < -0.55) return 0x16202e;
          if (w > 0.65) return Math.abs(u - 0.5) < 0.14 ? 0xe2a234 : 0x8ea8c8;
          return Math.sin(ang) < -0.2 ? 0x2c3b50 : 0x5c7696;
        }
        const fold = Math.sin(u * 42) * 0.5 + 0.5;
        return Math.sin(ang) < -0.2
          ? lerpHex(0xb4925a, 0xe2bf82, fold * 0.68)
          : lerpHex(0x7c5e36, 0xb28e54, fold * 0.76);
      },
      matClass: war ? 1 : 6,
      detail: 0,
    });
    bodyGrp.add(neckTube.mesh);
    disposables.push(neckTube.geo);

    const { headGrp, lids } = buildSculptedTortoiseHead(piece, war, 1.38, false);
    bodyGrp.add(headGrp);

    // 4. The Wide Collapsing Span (`weightGrp` spanning `x = -1.36 .. +1.36` between the Side Piers/Towers, held UP at `y = +0.145`!):
    const weightGrp = new THREE.Group();
    weightGrp.position.set(0, 0.145, 0);
    stage.add(weightGrp);

    weightGrp.add(piece((b) => {
      if (!war) {
        // A. Wide Fractured Ancient Shrine-Bridge Stone & Cedar Timber Lintel (`x = -1.36 .. +1.36`)!
        for (const s of [-1, 1]) {
          // Chiseled multi-block stone bridge lintel wings + carved balustrade posts + exposed cedar deck beams!
          const wingGeo = new THREE.BoxGeometry(0.96, 0.26, 0.92, 20, 8, 16);
          const wp = wingGeo.attributes.position;
          for (let i = 0; i < wp.count; i++) {
            const x = wp.getX(i), y = wp.getY(i), z = wp.getZ(i);
            const fracture = Math.sin(z * 7.5 + y * 9.0) * 0.024 + Math.cos(x * 8.5) * 0.018;
            const droop = -Math.abs(x + s * 0.48) * 0.038;
            wp.setXYZ(i, x + s * 0.86 + fracture, y + 0.16 + droop, z * (1 - Math.abs(x) * 0.12));
          }
          pushPaintedGeo(b, wingGeo, (x, y, z) => {
            if (y > 0.24 + Math.sin(x * 5 + z * 4) * 0.03) {
              return lerpHex(0x35682e, 0x7cb848, clamp((y - 0.23) / 0.08, 0, 1));
            }
            const seam = Math.abs(Math.sin(x * 6.5)) > 0.93 || Math.abs(y - 0.13) < 0.014;
            return seam ? 0x3b302b : lerpHex(0x5a4c44, 0x8a7566, clamp((y + 0.02) / 0.28, 0, 1));
          }, { matClass: 4, detail: 0 });

          // Carved stone bridge balustrade posts (`giboshi` onion-finial posts!) & cedar railing beam along front edge
          setMatClass(4); setDetail(0);
          b.cyl(0x7c6a5e, 0.052, 0.058, 0.18, 12, s * 1.06, 0.36, 0.34, 0, 0, -s * 0.08);
          b.torus(0x8e7c6e, 0.058, 0.012, s * 1.06, 0.45, 0.34, Math.PI / 2, 0, 0, 12);
          b.ball(0xc89a48, 0.044, 1, s * 1.06, 0.495, 0.34, 0.9, 1.25, 0.9);
          setMatClass(6);
          b.cbox(0x684022, 0.56, 0.038, 0.048, s * 0.80, 0.38, 0.34, 0.006, 0, 0, -s * 0.06);
          for (const jz of [-0.22, 0.18]) {
            b.cbox(0x56341a, 0.98, 0.055, 0.075, s * 0.86, 0.02, jz, 0.006);
          }
        }

        // Central Sculpted Multi-Peak Mossy River-Boulder Crag (`x = -0.98 .. +0.98, y = -0.02 .. 0.44`)
        const rockGeo = new THREE.SphereGeometry(0.96, 60, 42);
        const rp = rockGeo.attributes.position;
        for (let i = 0; i < rp.count; i++) {
          let x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i);
          const ux = x / 0.96, uy = y / 0.96, uz = z / 0.96;
          const ang = Math.atan2(uz, ux);
          const lobe = 1.0
            + 0.13 * Math.cos(ang * 3 + 0.7)
            + 0.08 * Math.sin(ang * 5 - 0.9)
            + 0.045 * Math.cos(ang * 7 + uy * 4.5)
            + 0.025 * Math.sin(ux * 6.5 - uz * 5.8);
          const strata = 0.028 * Math.sin(uy * 16.0 + Math.cos(ang * 2) * 1.3);
          x = x * (1.06 * lobe + strata) + 0.04 * Math.sin(uy * 3.0);
          z = z * (0.84 * lobe + strata) - 0.03 * Math.cos(uy * 2.6);
          const ridge = Math.max(0, uy) * (
            0.09 * Math.exp(-(((ux + 0.36) * (ux + 0.36) + (uz + 0.12) * (uz + 0.12)) / 0.18))
            + 0.06 * Math.exp(-(((ux - 0.34) * (ux - 0.34) + (uz - 0.18) * (uz - 0.18)) / 0.16))
          );
          const yMapped = uy < 0
            ? lerp(0.15, -0.025, clamp(-uy, 0, 1)) - (1 - Math.min(1, Math.hypot(ux, uz))) * 0.035
            : 0.15 + Math.pow(uy, 0.85) * 0.25 + ridge + 0.026 * Math.cos(ang * 5 + 0.4) * uy;
          rp.setXYZ(i, x, yMapped, z);
        }
        pushPaintedGeo(b, rockGeo, (x, y, z) => {
          const ang = Math.atan2(z, x);
          const r = Math.hypot(x, z);
          const mossLine = 0.20 + 0.055 * Math.sin(ang * 5 + 0.8) + 0.025 * Math.cos(ang * 9) - (1 - clamp(r / 0.88, 0, 1)) * 0.06;
          if (y > mossLine) {
            const lush = clamp((y - mossLine) / 0.14, 0, 1);
            const sunPatch = Math.sin(x * 8.5 + z * 7.2) * 0.5 + 0.5;
            return lerpHex(0x2d5c2a, lerpHex(0x4a8836, 0x84be4e, sunPatch * 0.78), lush);
          }
          const band = Math.sin(y * 36.0 + Math.cos(ang * 3) * 1.4) * 0.5 + 0.5;
          const warmStone = lerpHex(0x4c3f3a, 0x7e6b5e, clamp((y + 0.03) / 0.28, 0, 1));
          return lerpHex(warmStone, 0x98826e, band * 0.42);
        }, { matClass: 4, detail: 0 });

        // Woodland Shelf Mushrooms, Cliff-Fern Fronds & Tiny Golden Chamomile Wildflowers along the Mossy Span!
        /** @type {Array<[number, number, number, number]>} */
        const shelfSpots = [
          [0.78, 0.18, 0.38, 0.48],
          [1.08, 0.15, 0.32, 0.22],
          [-0.78, 0.20, 0.36, -0.45],
          [-1.06, 0.14, 0.30, -0.28],
          [0.24, 0.17, 0.72, 1.32],
          [-0.28, 0.16, 0.70, -1.18],
        ];
        for (const [sx, sy, sz, syaw] of shelfSpots) {
          pushCuppedPetal(b, {
            length: 0.13, width: 0.14, cup: -0.018, curl: -0.012,
            baseColor: 0x9c4e22, tipColor: 0xf2cc8c,
            pos: [sx, sy, sz], rotY: syaw, pitch: 1.48, uSegs: 8, vSegs: 6,
          });
        }
        for (let f = 0; f < 16; f++) {
          const fx = lerp(-1.18, 1.18, f / 15);
          const fz = (f % 2 === 0 ? 1 : -1) * (0.34 + (f % 3) * 0.09);
          for (let fr = -1; fr <= 1; fr++) {
            pushCuppedPetal(b, {
              length: 0.15, width: 0.052, cup: 0.014, curl: 0.036,
              baseColor: 0x2c5e28, tipColor: 0x8cd056,
              pos: [fx, 0.30, fz], rotY: fr * 0.45 + f, pitch: 0.88 + Math.abs(fr) * 0.18, uSegs: 8, vSegs: 5,
            });
          }
          // Tiny white-and-gold mountain wildflowers dotting the moss!
          if (f % 2 === 0) {
            setMatClass(2);
            b.ball(0xfff6dc, 0.022, 1, fx * 0.85, 0.35, fz * 0.82, 1.2, 0.45, 1.2);
            setMatClass(-1);
            b.gball(0xffd86b, 1.75, 0.010, 1, fx * 0.85, 0.36, fz * 0.82);
          }
        }

        // Carved 4-Tier Yukimi Snow-Viewing Stone Lantern on the front-right mossy shelf (`(0.44, 0.28, 0.44)`) + Hanging Shrine Bell & Vines!
        setMatClass(4); setDetail(0);
        b.cyl(0x74665c, 0.082, 0.098, 0.028, 16, 0.44, 0.27, 0.44);
        b.cyl(0x88786c, 0.054, 0.060, 0.078, 8, 0.44, 0.325, 0.44);
        b.cone(0x5c4e46, 0.125, 0.056, 6, 0.44, 0.39, 0.44);
        b.ball(0x7c6e64, 0.020, 1, 0.44, 0.425, 0.44);
        // Tiny bronze wind-bell (`furin`) & paper tanzaku strip suspended from the left bonsai bough (`(-0.56, 0.62, 0.16)`)
        setMatClass(1);
        b.cyl(0xc89238, 0.022, 0.032, 0.042, 14, -0.56, 0.59, 0.16);
        setMatClass(4);
        b.cbox(0xf8eed8, 0.018, 0.075, 0.004, -0.56, 0.51, 0.16, 0.001, 0, 0.35, 0.08);
        setMatClass(-1);
        b.gball(0xffda7e, 2.35, 0.036, 1, 0.44, 0.328, 0.46);

        // B. 14 Gnarled Ancient Bonsai Roots + Secondary Tendrils binding the Stone Bridge Lintel & gripping over the rim!
        for (let rt = 0; rt < 14; rt++) {
          const ra = (rt / 14) * TAU + 0.12;
          const twist = (rt % 2 === 0 ? 1 : -1) * 0.18;
          const spanX = Math.cos(ra) * 1.18;
          const spanZ = Math.sin(ra) * 0.72;
          pushSweptTube(
            b,
            [
              [Math.cos(ra) * 0.16 - 0.06, 0.39, Math.sin(ra) * 0.14],
              [spanX * 0.56, 0.33, spanZ * 0.62],
              [spanX + twist * 0.12, 0.14, spanZ],
              [spanX * 0.92, -0.02, spanZ * 0.92],
            ],
            (u) => lerp(0.058, 0.016, u) * (1 + Math.sin(u * Math.PI * 5) * 0.14),
            {
              tubularSegs: 18, radialSegs: 8, sx: 1.15, sy: 0.82,
              color: (u) => lerpHex(0x4e321e, 0x8a5e3c, clamp(u * 0.85, 0, 1)),
              matClass: 6, detail: 0,
            }
          );
        }

        // C. Ancient Windswept Persimmon Bonsai Tree rising clearly from the mossy span (`y = 0.36 .. 1.14`)!
        /** @type {Array<{ pts: Array<[number, number, number]>, r0: number, r1: number }>} */
        const boughs = [
          {
            pts: [[-0.08, 0.36, -0.02], [-0.26, 0.58, 0.06], [-0.04, 0.84, 0.04], [0.18, 1.04, 0.08]],
            r0: 0.118, r1: 0.038,
          },
          {
            pts: [[-0.22, 0.56, 0.05], [-0.56, 0.68, 0.16], [-0.84, 0.76, 0.22]],
            r0: 0.076, r1: 0.024,
          },
          {
            pts: [[-0.08, 0.78, 0.02], [0.32, 0.82, -0.12], [0.70, 0.88, -0.18]],
            r0: 0.064, r1: 0.022,
          },
          {
            pts: [[-0.14, 0.68, 0.04], [0.02, 0.78, 0.28], [0.20, 0.84, 0.44]],
            r0: 0.055, r1: 0.020,
          },
          {
            pts: [[-0.16, 0.66, -0.02], [-0.36, 0.82, -0.26], [-0.50, 0.92, -0.36]],
            r0: 0.052, r1: 0.020,
          },
        ];
        for (const bg of boughs) {
          pushSweptTube(
            b,
            bg.pts,
            (u) => lerp(bg.r0, bg.r1, u) * (1 + Math.sin(u * Math.PI * 6) * 0.09),
            {
              tubularSegs: 22, radialSegs: 10,
              color: (u) => lerpHex(0x4a2e1b, 0x8a5c3a, u * 0.78),
              matClass: 6, detail: 0,
            }
          );
        }

        // Organic Vertex-Sculpted Billowing Bonsai Leaf-Tuft Canopies + 70 Cupped Botanical Leaves
        /** @type {Array<[number, number, number, number]>} */
        const cloudPads = [
          [0.20, 1.07, 0.08, 0.26],
          [-0.82, 0.80, 0.22, 0.24],
          [0.68, 0.91, -0.18, 0.23],
          [0.20, 0.87, 0.44, 0.20],
          [-0.48, 0.95, -0.34, 0.21],
        ];
        for (let cpIdx = 0; cpIdx < cloudPads.length; cpIdx++) {
          const [px, py, pz, pr] = cloudPads[cpIdx];
          const tuftGeo = new THREE.SphereGeometry(pr, 26, 18);
          const tp = tuftGeo.attributes.position;
          for (let i = 0; i < tp.count; i++) {
            const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i);
            const ux = x / pr, uy = y / pr, uz = z / pr;
            const ang = Math.atan2(uz, ux);
            const bump = 1.0
              + 0.16 * Math.sin(ang * 5 + cpIdx * 1.7) * (1 - uy * uy * 0.5)
              + 0.12 * Math.cos(uy * 7.0 + ang * 3.0)
              + 0.08 * Math.sin(ux * 9.0 - uz * 8.0);
            const ySquash = uy < 0 ? 0.34 : 0.62;
            tp.setXYZ(i, px + x * 1.28 * bump, py + y * ySquash * bump, pz + z * 1.15 * bump);
          }
          pushPaintedGeo(b, tuftGeo, (x, y, z) => {
            const relY = clamp((y - (py - pr * 0.3)) / (pr * 0.95), 0, 1);
            const dapple = Math.sin(x * 16.0 + z * 14.0) * 0.5 + 0.5;
            const mid = lerpHex(0x285626, 0x54943c, relY);
            return lerpHex(mid, 0x8ed254, relY * dapple * 0.68);
          }, { matClass: 3, detail: 0 });

          for (let lf = 0; lf < 14; lf++) {
            const la = (lf / 14) * TAU + cpIdx * 0.45;
            const lr = pr * (0.72 + (lf % 2) * 0.18);
            pushCuppedPetal(b, {
              length: 0.145, width: 0.068, cup: 0.018, curl: 0.028,
              baseColor: 0x295c26, tipColor: lf % 3 === 0 ? 0x98dc5c : 0x6ab442,
              pos: [px + Math.cos(la) * lr, py + (lf % 2) * 0.03 - 0.01, pz + Math.sin(la) * lr * 0.9],
              rotY: la, pitch: 1.05 + (lf % 3) * 0.22, uSegs: 8, vSegs: 6,
            });
          }
        }

        // 9 Plump Ripe Glowing Vermilion Persimmon Fruits with 4-Leaf Calyxes hanging clearly below the bonsai boughs!
        /** @type {Array<[number, number, number]>} */
        const persimmons = [
          [-0.62, 0.65, 0.22],
          [-0.86, 0.68, 0.26],
          [0.50, 0.77, -0.14],
          [0.70, 0.79, -0.20],
          [0.16, 0.75, 0.44],
          [0.02, 0.72, 0.32],
          [0.24, 0.94, 0.14],
          [-0.38, 0.82, -0.32],
          [-0.24, 0.62, 0.18],
        ];
        for (const [fx, fy, fz] of persimmons) {
          setMatClass(2);
          b.ball(0xf0581e, 0.060, 2, fx, fy, fz, 1.08, 0.88, 1.08);
          setMatClass(3);
          for (let cl = 0; cl < 4; cl++) {
            const ca = (cl / 4) * TAU + 0.4;
            b.ball(0x3a6c2e, 0.022, 1, fx + Math.cos(ca) * 0.024, fy + 0.048, fz + Math.sin(ca) * 0.024, 1.25, 0.32, 0.85);
          }
          setMatClass(-1);
          b.gball(0xffa244, 1.75, 0.032, 1, fx, fy - 0.008, fz);
        }
        setMatClass(-1);
      } else {
        // High-Detail 20-Ton Guided Bunker Blast-Gate Bulkhead (`2.76 x 0.44 x 1.24`, with Ribbed Top Deck, Louvers, Gauges & Guide Rollers!)
        setMatClass(1); setDetail(0);
        b.cbox(0x283648, 2.76, 0.38, 1.22, 0, 0.24, 0, 0.024);
        b.cbox(0x465c78, 2.80, 0.08, 1.28, 0, 0.42, 0, 0.014);
        // Top Deck Structural Rib Grid, Cooling Louver Grilles & Hydraulic Manifold Junction Blocks (zero flat top roof!)
        for (let tr = -3; tr <= 3; tr++) {
          b.cbox(0x5c7696, 0.065, 0.045, 1.24, tr * 0.38, 0.47, 0, 0.006);
        }
        for (const sx of [-1.14, 0.0, 1.14]) {
          b.cbox(0x2e3d52, 0.32, 0.065, 0.46, sx, 0.48, 0.18, 0.008);
          for (let lv = -1; lv <= 1; lv++) {
            b.cbox(0x141c28, 0.24, 0.018, 0.06, sx, 0.515, 0.18 + lv * 0.12, 0.003);
          }
        }
        // Side Chrome Guide-Roller Bogies engaging the Lattice Tower Gear-Racks (`x = ±1.39`)
        for (const s of [-1, 1]) {
          for (const ry of [0.12, 0.36]) {
            b.cyl(0xd4e6f8, 0.048, 0.048, 0.16, 14, s * 1.39, ry, 0, Math.PI / 2, 0, 0);
          }
        }
        // Recessed armored coffer bays & diagonal structural cross-bracing trusses across all 3 bays
        for (const sx of [-0.84, 0.0, 0.84]) {
          b.cbox(0x1b2636, 0.66, 0.24, 1.24, sx, 0.24, 0, 0.008);
          b.cbox(0x5c7696, 0.62, 0.036, 1.26, sx, 0.24, 0, 0.006, 0, 0, 0.32);
          b.cbox(0x5c7696, 0.62, 0.036, 1.26, sx, 0.24, 0, 0.006, 0, 0, -0.32);
        }
        // Full-Span Lower Blast-Door Shear Jaws + Yellow-Black Hazard Chevrons threatening the Gap below!
        for (let hz = -6; hz <= 6; hz++) {
          b.cbox(hz % 2 === 0 ? 0xe2a232 : 0x161e2a, 0.195, 0.072, 1.25, hz * 0.205, 0.038, 0, 0.006);
        }
        // Heavy Vertical Stiffener I-Beams & Hex Bolt Rivets
        for (let rb = -3; rb <= 3; rb++) {
          b.cbox(0x526a88, 0.088, 0.32, 1.28, rb * 0.42, 0.24, 0, 0.010);
          for (const bz of [-0.65, 0.65]) {
            b.ball(0xb4cce8, 0.019, 1, rb * 0.42, 0.34, bz);
            b.ball(0xb4cce8, 0.019, 1, rb * 0.42, 0.14, bz);
          }
        }
        // Central Armored Vault Lock-Wheel & Twin Brass Pressure-Gauge Dials on Front Face (`z = +0.64`)
        b.cyl(0x647e9e, 0.145, 0.155, 0.055, 22, 0, 0.24, 0.63, Math.PI / 2, 0, 0);
        b.torus(0xe8a836, 0.115, 0.018, 0, 0.24, 0.668, 0, 0, 0, 22);
        for (let sp = 0; sp < 4; sp++) {
          b.cyl(0xd8e8f8, 0.012, 0.012, 0.22, 8, 0, 0.24, 0.668, 0, 0, (sp / 4) * Math.PI);
        }
        for (const s of [-1, 1]) {
          b.cyl(0xdca032, 0.068, 0.072, 0.045, 18, s * 0.84, 0.24, 0.63, Math.PI / 2, 0, 0);
          setMatClass(2);
          b.cyl(0xf4eee0, 0.052, 0.052, 0.05, 18, s * 0.84, 0.24, 0.636, Math.PI / 2, 0, 0);
          setMatClass(1);
        }

        // Twin Massive Overhead Hydraulic Crusher Cylinders, Chrome Rams, Manifold Blocks & Braided Hoses (`x = ±0.74, y = 0.46 .. 1.18`)
        for (const s of [-1, 1]) {
          b.cbox(0x3a4d66, 0.42, 0.08, 0.42, s * 0.74, 0.48, 0, 0.010);
          b.cyl(0x5c7492, 0.165, 0.18, 0.12, 22, s * 0.74, 0.54, 0);
          b.cyl(0xd4e6f8, 0.092, 0.092, 0.36, 22, s * 0.74, 0.74, 0);
          b.cyl(0x324258, 0.150, 0.150, 0.36, 22, s * 0.74, 1.02, 0);
          b.torus(0xe8a836, 0.158, 0.018, s * 0.74, 0.86, 0, Math.PI / 2, 0, 0, 22);
          pushSweptTube(
            b,
            [[s * 0.88, 1.00, 0.10], [s * 1.10, 0.78, 0.22], [s * 0.96, 0.50, 0.16]],
            () => 0.020,
            { tubularSegs: 14, radialSegs: 8, color: 0x202c3c, matClass: 1, detail: 0 }
          );
          pushSweptTube(
            b,
            [[s * 0.60, 0.98, -0.10], [s * 0.44, 0.76, -0.18], [s * 0.56, 0.50, -0.14]],
            () => 0.016,
            { tubularSegs: 12, radialSegs: 6, color: 0xd47c38, matClass: 1, detail: 0 }
          );
        }
        // Overhead Truss-Stiffened Cross-Header Crusher Gantry Beam
        b.cbox(0x38495e, 2.24, 0.14, 0.36, 0, 1.14, 0, 0.014);
        for (let gx = -4; gx <= 4; gx++) {
          b.cbox(0x647e9e, 0.045, 0.15, 0.38, gx * 0.24, 1.14, 0, 0.005);
        }
        setMatClass(-1);
        for (const s of [-1, 1]) {
          b.gball(0xff4e32, 2.25, 0.046, 2, s * 1.20, 0.24, 0.64);
          b.gbox(0xff9438, 2.05, 0.26, 0.028, 0.04, s * 0.74, 1.14, 0.19);
          b.gbox(0x72d8ff, 1.95, 0.30, 0.024, 0.03, s * 0.42, 0.38, 0.64);
        }
      }
    }));

    // 5. Crown Friction Stress Glow + 4 Radial Steam Plumes + 20 Grinding Sparks + 3 Level Unclipped Ground Shockwave Ripples!
    const contactGlow = piece((b) => {
      const col = war ? 0xff8a36 : 0xffcc62;
      b.gball(col, 2.15, 0.38, 2, 0, 0, 0, 1.25, 0.16, 1.25);
    }, false);
    stage.add(contactGlow);

    /** @type {THREE.Group[]} */
    const groundRings = [];
    for (let r = 0; r < 3; r++) {
      const rg = piece((b) => {
        // Seamless 72-seg luminous water/shockwave torus (`y = -0.734` well above floor & pebbles — 100% continuous 360°!)
        pushSweptTube(
          b,
          Array.from({ length: 64 }, (_, k) => [Math.cos((k / 64) * TAU), 0, Math.sin((k / 64) * TAU)]),
          () => 0.0135,
          { closed: true, tubularSegs: 72, radialSegs: 8, color: war ? 0xff9240 : 0xffd67a, glow: 1.95 }
        );
      }, false);
      rg.position.y = -0.734;
      stage.add(rg);
      groundRings.push(rg);
    }

    /** @type {THREE.Group[]} */
    const plumes = [];
    for (let i = 0; i < 4; i++) {
      const pg = piece((b) => addCloudSteamPlume(b, war, i), false);
      stage.add(pg);
      plumes.push(pg);
    }

    /** @type {THREE.Group[]} */
    const sparks = [];
    for (let i = 0; i < 20; i++) {
      const sp = piece((b) => {
        b.gball(war ? (i % 3 === 0 ? 0xff78dc : 0xffa03c) : 0xffe082, 2.15, 0.017, 1);
      }, false);
      stage.add(sp);
      sparks.push(sp);
    }

    const applyHold = (t) => {
      // Heavy rhythmic downward press surges — crushing down 4.2 cm, elbows bowing wide, then pushed INTENTIONALLY & RESOLUTELY back up!
      const wave = Math.max(0, Math.sin(t * 1.95));
      const surge = Math.pow(wave, 2.4);
      const driveUp = Math.max(0, -Math.sin(t * 1.95));
      const tremor = Math.sin(t * 36.0) * 0.007 * surge;
      const breath = Math.sin(t * 1.35);

      const dipY = surge * 0.042 - driveUp * 0.012;
      bodyGrp.position.set(tremor * 0.5, -0.26 - dipY + breath * 0.004, 0);
      bodyGrp.rotation.set(-0.065 + surge * 0.035, 0, tremor * 0.4);

      const legScaleY = clamp((0.45 - dipY) / 0.45, 0.86, 1.04);
      for (const lg of legGroups) {
        lg.grp.scale.set(1 + surge * 0.075, legScaleY, 1 + surge * 0.035);
        lg.grp.rotation.z = -lg.s * surge * 0.055;
      }

      weightGrp.position.set(-tremor * 0.6, 0.145 - dipY + breath * 0.004, 0);
      weightGrp.rotation.set(surge * 0.014, 0, -0.012 - surge * 0.016 + tremor * 0.5);

      contactGlow.position.set(0, 0.140 - dipY, 0);
      contactGlow.scale.set(0.90 + surge * 0.60, 1, 0.90 + surge * 0.60);

      sanctuaryPulse.scale.setScalar(1 + Math.sin(t * 2.4) * 0.065);

      const hx = 0.04 + tremor * 0.4;
      const hy = 0.03 - surge * 0.032 + driveUp * 0.015 + breath * 0.008;
      const hz = 0.94 + surge * 0.025;
      neckTube.updatePoints([
        [0, 0.03, 0.56],
        [0.01, -0.02 - surge * 0.018, 0.70],
        [hx * 0.65, hy - 0.015, 0.83],
        [hx, hy, hz],
      ]);
      headGrp.position.set(hx + 0.01, hy + 0.02, hz + 0.03);
      headGrp.rotation.set(-0.08 + surge * 0.14, 0.14, tremor * 0.8);

      const blink = Math.exp(-((((t % 5.4) - 2.6) / 0.11) ** 2));
      const lidClose = clamp(0.18 + surge * 0.58 + blink * 0.85, 0.15, 1.0);
      for (const ld of lids) {
        ld.scale.set(1, lidClose, 1);
      }

      // Unclipped 360° concentric water/shockwave ripples (`r = 0.36 .. 1.14`, `scale.y >= 0.85` so pixel-art bottom rows never drop!)
      for (let r = 0; r < groundRings.length; r++) {
        const u = ((t * 0.34) + r / 3) % 1;
        const rad = 0.36 + smooth(u) * 0.78;
        const vis = Math.sin(u * Math.PI);
        groundRings[r].visible = u > 0.015 && u < 0.985;
        groundRings[r].scale.set(rad, 0.85 + vis * (0.45 + surge * 0.55), rad * 0.86);
      }

      for (let i = 0; i < plumes.length; i++) {
        const u = (t * 0.48 + i * 0.25) % 1;
        const a = (i / 4) * TAU + 0.6;
        const rad = 0.48 + u * 0.55;
        plumes[i].position.set(Math.cos(a) * rad, 0.08 - dipY + u * 0.22, Math.sin(a) * rad);
        plumes[i].scale.setScalar((0.40 + surge * 0.42) * Math.sin(u * Math.PI));
      }

      for (let i = 0; i < sparks.length; i++) {
        const u = (t * 0.88 + i * 0.13) % 1;
        const a = (i / 20) * TAU + 0.25;
        const rad = 0.42 + u * 0.92;
        sparks[i].position.set(
          Math.cos(a) * rad,
          0.10 - dipY + Math.sin(u * Math.PI * 0.7) * 0.08 - u * u * 0.58,
          Math.sin(a) * rad
        );
        sparks[i].scale.setScalar((1 - u * 0.88) * (0.50 + surge * 0.75));
      }
    };

    applyHold(0);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applyHold(t); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}

/**
 * Scene 3 of 'guardian' ('dutch_oven_tortoise_rest'):
 *   Service Bell Relief — On a spacious hand-planed walnut counter / Line 07 steel watch-station desk (zero object clipping!):
 *     - Spun-brass Service Bell / Shift Telegraph Chime taps once (`t = 2.2s`), sending rising golden/cyan sound-wave halos into the air
 *     - Set-down forged warded Gate Keys & stamped brass `07` tag gently rocking to stillness
 *     - Steaming hand-thrown Yunomi stoneware cup on coaster + carved wooden spoon resting on a porcelain rest
 *     - Multi-layered folded Linen Apron with rosemary bouquet (Market) / Line 07's sculpted unlatched Casemate Helm & Dog-Tags (War)
 *     - Detailed Celadon-Jade & 24k Kintsugi-Gold Tortoise on a silk cushion tucking its head onto its paws & closing its eyelids!
 * @param {0 | 1} [layerOverride]
 */
export function buildDutchOvenTortoiseRestPiece(layerOverride) {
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
    setSoft(war ? 0.95 : 1.34);
    setDetail(0);

    const stage = new THREE.Group();
    stage.rotation.set(0.25, -0.26, -0.04);
    stage.position.y = -0.04;
    root.add(stage);

    const tableGrp = new THREE.Group();
    stage.add(tableGrp);

    // 1. Hand-Planed Walnut Plank Counter + Woven Runner (Market) / Armored Watch-Station Bench + Unlatched Helm (War)!
    //    Top surface sits cleanly at `y = -0.26`; every prop has verified non-overlapping footprint clearance!
    tableGrp.add(piece((b) => {
      if (!war) {
        const bGeo = new THREE.BoxGeometry(2.76, 0.17, 1.72, 42, 4, 28);
        const bp = bGeo.attributes.position;
        for (let i = 0; i < bp.count; i++) {
          const y = bp.getY(i), z = bp.getZ(i);
          const groove = y > 0 && Math.abs(Math.sin((z + 0.86) * Math.PI * 3.5)) < 0.06 ? -0.005 : 0;
          bp.setY(i, y - 0.345 + groove);
        }
        pushPaintedGeo(b, bGeo, (x, y, z) => {
          if (y < -0.40) return 0x3b2010;
          if (Math.abs(x) > 1.31) return 0x5c341a;
          const plank = Math.floor((z + 0.88) / 0.285);
          const seam = Math.abs(((z + 0.88) % 0.285) - 0.142) > 0.132;
          if (seam) return 0x4a2812;
          const grain = Math.sin(x * 4.2 + plank * 1.9) * 0.5 + 0.5;
          const base = plank % 2 === 0 ? 0x8e562c : 0x7a4822;
          return lerpHex(base, 0xad6e3a, grain * 0.55);
        }, { matClass: 6, detail: 0 });

        // Brass corner L-brackets & subtle front bevel rail
        setMatClass(1); setDetail(0);
        for (const sx of [-1.34, 1.34]) {
          for (const sz of [-0.82, 0.82]) {
            b.cbox(0xd8a248, 0.085, 0.178, 0.085, sx, -0.345, sz, 0.012);
          }
        }

        // Woven Cream & Indigo Tea-Runner Mat on left/center (`x: [-1.06, +0.28], z: [-0.62, +0.58]`, `y = -0.256`)
        const runGeo = new THREE.BoxGeometry(1.32, 0.010, 1.18, 24, 2, 24);
        runGeo.translate(-0.38, -0.255, -0.02);
        pushPaintedGeo(b, runGeo, (x, _y, z) => {
          const border = Math.abs(x + 0.38) > 0.60 || Math.abs(z + 0.02) > 0.53;
          if (border) return 0xc86432;
          const innerRule = Math.abs(Math.abs(z + 0.02) - 0.46) < 0.016;
          return innerRule ? 0x3b5888 : 0xf4ead6;
        }, { matClass: 4, detail: 0 });

        // Multi-Layered Folded Cream-and-Persimmon Kitchen Linen Apron on the Right (`x: [+0.42, +1.16], z: [-0.46, +0.38]`)!
        const apGeo = new THREE.BoxGeometry(0.72, 0.056, 0.82, 24, 4, 24);
        const ap = apGeo.attributes.position;
        for (let i = 0; i < ap.count; i++) {
          const x = ap.getX(i), y = ap.getY(i), z = ap.getZ(i);
          const loft = y > 0 ? Math.cos((x / 0.36) * 1.1) * 0.012 + Math.sin(z * 11.0) * 0.005 : 0;
          ap.setXYZ(i, x, y + loft, z);
        }
        apGeo.rotateY(-0.08);
        apGeo.translate(0.80, -0.232, -0.04);
        pushPaintedGeo(b, apGeo, (_x, _y, z) => {
          const stripe = Math.abs(z + 0.34) < 0.028 || Math.abs(z + 0.27) < 0.014;
          return stripe ? 0xd45222 : 0xf8f0df;
        }, { matClass: 4, detail: 0 });

        // Stitched front pocket welt + 3D spun-brass Chef/Guardian lapel pin on the folded apron!
        setMatClass(4); setDetail(0);
        b.rbox(0xefe4cc, 0.24, 0.014, 0.22, 0.68, -0.194, 0.14, 0.004, 0, -0.08, 0);
        b.cbox(0xd45222, 0.24, 0.016, 0.024, 0.68, -0.193, 0.04, 0.003, 0, -0.08, 0);
        setMatClass(1);
        b.cyl(0xeac062, 0.036, 0.038, 0.012, 20, 0.68, -0.186, 0.15);
        b.ball(0xf8dc88, 0.022, 1, 0.68, -0.180, 0.15, 0.9, 0.45, 1.15);

        // Warm Spun-Brass Closing-Time Candle Holder on the back-right corner (`(0.96, -0.256, -0.56)`)!
        b.cyl(0xd8a248, 0.11, 0.125, 0.022, 28, 0.96, -0.245, -0.56);
        b.torus(0xeac062, 0.105, 0.009, 0.96, -0.232, -0.56, Math.PI / 2, 0, 0, 28);
        b.torus(0xd8a248, 0.042, 0.008, 1.08, -0.215, -0.56, 0, 0, 0, 18);
        setMatClass(6);
        b.cyl(0xfbf2dc, 0.046, 0.048, 0.13, 20, 0.96, -0.172, -0.56);
        setMatClass(-1);
        b.gball(0xffd878, 2.25, 0.024, 2, 0.96, -0.088, -0.56, 0.72, 1.45, 0.72);

        // Second upper folded cloth lapel layer resting cleanly on top of the lower apron fold!
        const topFold = new THREE.BoxGeometry(0.64, 0.038, 0.44, 18, 3, 16);
        topFold.rotateY(-0.06);
        topFold.translate(0.82, -0.188, -0.16);
        pushPaintedGeo(b, topFold, (_x, _y, z) => (Math.abs(z + 0.32) < 0.022 ? 0xd45222 : 0xfbf4e6), { matClass: 4, detail: 0 });

        // Apron waist-ties riding cleanly across the walnut top (`y >= -0.248 > -0.260`) and draping past the front lip (`z = 0.860`) without clipping!
        for (const [ox, sway] of [[0.74, -0.03], [0.84, 0.04]]) {
          pushSweptTube(
            b,
            [
              [ox, -0.226, 0.36],
              [ox + sway * 0.4, -0.246, 0.60],
              [ox + sway * 0.8, -0.248, 0.835],
              [ox + sway * 1.0, -0.264, 0.895],
              [ox + sway * 1.25, -0.38, 0.918],
              [ox + sway * 1.4, -0.51, 0.902],
            ],
            () => 0.016,
            { tubularSegs: 28, radialSegs: 8, sx: 1.85, sy: 0.32, color: 0xd45222, matClass: 4, detail: 0 }
          );
        }

        // Tied Rosemary & Bay-Leaf Kitchen Bouquet resting on top of the folded apron (`x = 0.68..0.98, y = -0.162`)
        pushCuppedPetal(b, {
          length: 0.20, width: 0.088, cup: 0.012, curl: 0.016,
          baseColor: 0x356222, tipColor: 0x6ca448, veinColor: 0x8ec464,
          pos: [0.76, -0.164, -0.18], rotY: 0.95, pitch: 1.48, uSegs: 10, vSegs: 8,
        });
        pushSweptTube(b, [[0.64, -0.162, -0.22], [0.98, -0.158, -0.06]], () => 0.009, {
          tubularSegs: 14, radialSegs: 6, color: 0x5c3c22, matClass: 4, detail: 0,
        });
        for (let lf = 0; lf < 12; lf++) {
          const u = lf / 11;
          const lx = lerp(0.68, 0.94, u), lz = lerp(-0.20, -0.08, u);
          const s = lf % 2 ? 1 : -1;
          pushSweptTube(
            b,
            [[lx, -0.158, lz], [lx + 0.028, -0.134, lz + s * 0.052]],
            (v) => 0.010 * (1 - v * 0.72),
            { tubularSegs: 6, radialSegs: 5, groove: 0, color: (v) => lerpHex(0x2d7620, 0x88dc5a, v), matClass: 6, detail: 0 }
          );
        }
        setMatClass(-1);
      } else {
        // Multi-Bay Grated & Wired Robotic Tech-Workbench (`2.78 x 0.16 x 1.72`, top at `y = -0.26`)!
        const bGeo = new THREE.BoxGeometry(2.78, 0.16, 1.72, 44, 4, 30);
        const bp = bGeo.attributes.position;
        for (let i = 0; i < bp.count; i++) {
          const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
          let dip = 0;
          if (y > 0) {
            const inBayL = x > -1.16 && x < -0.52 && z > -0.62 && z < 0.56;
            const inBayC = x > -0.46 && x < 0.36 && z > -0.64 && z < -0.04;
            if (inBayL || inBayC) dip = -0.028;
          }
          bp.setXYZ(i, x, y - 0.34 + dip, z);
        }
        pushPaintedGeo(b, bGeo, (x, y, z) => {
          const rim = Math.abs(x) > 1.31 || Math.abs(z) > 0.78;
          if (rim) return 0x6c86a6;
          if (y < -0.272) return 0x161e2c;
          const seam = Math.abs(x - 0.42) < 0.012 || Math.abs(z - 0.02) < 0.012 || Math.abs(x + 0.50) < 0.012;
          if (seam) return 0x202c3c;
          return y > -0.27 ? 0x425670 : 0x243042;
        }, { matClass: 1, detail: 0 });

        setMatClass(1); setDetail(0);
        // Sub-flush steel deck grating bars & under-grate copper/steel coolant manifolds inside the recessed bays!
        for (let gb = 0; gb < 7; gb++) {
          b.cbox(0x36485e, 0.58, 0.010, 0.024, -0.84, -0.268, -0.50 + gb * 0.16, 0.002);
        }
        for (let gb = 0; gb < 5; gb++) {
          b.cbox(0x36485e, 0.76, 0.010, 0.024, -0.05, -0.268, -0.56 + gb * 0.12, 0.002);
        }
        b.cyl(0xd47c38, 0.016, 0.016, 1.04, 10, -0.96, -0.278, 0.02, Math.PI / 2, 0, 0);
        b.cyl(0x7692b4, 0.016, 0.016, 0.78, 10, -0.05, -0.278, -0.46, 0, 0, Math.PI / 2);

        // Front hazard chevron plate, 4 corner bumper clamps with lifting shackles & deck cooling louvers!
        b.cbox(0xdca032, 0.62, 0.052, 0.028, 0.0, -0.34, 0.866, 0.004);
        for (const sx of [-1.32, 1.32]) {
          for (const sz of [-0.80, 0.80]) {
            b.cbox(0x526a88, 0.13, 0.178, 0.13, sx, -0.34, sz, 0.012);
            b.cyl(0xb4cce8, 0.022, 0.022, 0.022, 6, sx * 0.95, -0.250, sz * 0.94);
            b.torus(0x88a4c6, 0.032, 0.007, sx * 1.02, -0.32, sz * 0.96, 0, Math.PI / 2, 0, 12);
          }
        }
        for (let lv = 0; lv < 6; lv++) {
          b.cbox(0x141c28, 0.30, 0.012, 0.026, 0.86, -0.256, 0.40 + lv * 0.052, 0.002);
        }

        // Magnetic Precision Micro-Tool Rack (`x = +0.44, z = -0.54`, clear between Coolant Cell & Console!)
        b.cbox(0x283648, 0.32, 0.018, 0.055, 0.46, -0.248, -0.62, 0.004);
        for (let tl = 0; tl < 4; tl++) {
          const tx = 0.34 + tl * 0.078;
          b.cyl(tl % 2 === 0 ? 0xdca032 : 0x5c7696, 0.013, 0.013, 0.065, 8, tx, -0.244, -0.58, Math.PI / 2, 0, 0);
          b.cyl(0xc8dcf2, 0.006, 0.006, 0.095, 8, tx, -0.244, -0.50, Math.PI / 2, 0, 0);
        }

        // Detached High-Detail Robotic Mecha Cranial Helm (`UNIT-07` Angular Droid Head at `x = +0.80, z = -0.08`)!
        const hx = 0.80, hz = -0.08, hyaw = -0.38;
        // Segmented neck-ring seal collar + multi-faceted titanium cranium + brow rangefinder pod
        b.cyl(0x243042, 0.22, 0.24, 0.048, 12, hx, -0.232, hz);
        b.torus(0xd47c38, 0.215, 0.009, hx, -0.205, hz, Math.PI / 2, 0, 0, 16);
        b.cbox(0x4c6482, 0.38, 0.21, 0.40, hx, -0.095, hz, 0.018, 0, hyaw, 0);
        b.cbox(0x7692b4, 0.31, 0.082, 0.42, hx, 0.025, hz - 0.02, 0.014, -0.14, hyaw, 0);
        b.cbox(0x36485e, 0.14, 0.055, 0.16, hx - 0.03, 0.072, hz + 0.09, 0.008, 0.10, hyaw, 0);
        // Forehead V-fin sensor crest + twin cheek respirator canisters + ear comms pods & dual antennas!
        for (const s of [-1, 1]) {
          b.cbox(0xe2a234, 0.026, 0.095, 0.16, hx + s * 0.055, 0.085, hz + 0.06, 0.004, 0.18, hyaw, -s * 0.38);
          const cx = hx + Math.cos(hyaw) * s * 0.165 - Math.sin(hyaw) * 0.14;
          const cz = hz - Math.sin(hyaw) * s * 0.165 - Math.cos(hyaw) * -0.14;
          b.cyl(0x5c7696, 0.042, 0.046, 0.085, 12, cx, -0.165, cz, Math.PI / 2, hyaw, 0);
          const ex = hx + Math.cos(hyaw) * s * 0.225;
          const ez = hz - Math.sin(hyaw) * s * 0.225;
          b.cbox(0x324258, 0.058, 0.145, 0.19, ex, -0.105, ez, 0.008, 0, hyaw, 0);
          b.cyl(0x98b4d4, 0.046, 0.052, 0.048, 14, ex, -0.105, ez, 0, hyaw, Math.PI / 2);
        }
        b.cbox(0x88a4c6, 0.40, 0.055, 0.16, hx - 0.04, -0.055, hz + 0.12, 0.010, 0.22, hyaw, 0);
        pushSweptTube(
          b,
          [[hx + 0.12, 0.04, hz - 0.12], [hx + 0.17, 0.28, hz - 0.22]],
          (u) => lerp(0.013, 0.004, u),
          { tubularSegs: 8, radialSegs: 6, color: 0xc8dcf2, matClass: 1, detail: 0 }
        );
        pushSweptTube(
          b,
          [[hx + 0.05, 0.05, hz - 0.15], [hx + 0.08, 0.21, hz - 0.23]],
          (u) => lerp(0.009, 0.003, u),
          { tubularSegs: 8, radialSegs: 6, color: 0xe2a234, matClass: 1, detail: 0 }
        );

        // Hinged Clamshell Diagnostic Oscilloscope Terminal on back-right corner (`(0.96, -0.256, -0.54)`)!
        b.cbox(0x283648, 0.30, 0.042, 0.24, 0.96, -0.236, -0.54, 0.008, 0, -0.30, 0);
        b.cbox(0x4c6482, 0.28, 0.17, 0.032, 0.98, -0.145, -0.60, 0.006, -0.38, -0.30, 0);
        // Tactile keypad keys & rotary encoder dial on terminal base
        b.cyl(0xdca032, 0.022, 0.024, 0.022, 12, 1.03, -0.21, -0.48);
        for (let kp = 0; kp < 3; kp++) {
          b.cbox(0x88a4c6, 0.032, 0.012, 0.028, 0.88 + kp * 0.045, -0.212, -0.50, 0.002, 0, -0.30, 0);
        }

        // Unplugged dual armored neural & copper umbilicals with machined quick-disconnect plugs
        pushSweptTube(
          b,
          [[0.86, -0.222, 0.12], [1.06, -0.244, 0.26], [0.95, -0.246, 0.44], [0.74, -0.246, 0.40]],
          () => 0.017,
          { tubularSegs: 20, radialSegs: 8, color: 0x202c3c, matClass: 1, detail: 0 }
        );
        pushSweptTube(
          b,
          [[0.78, -0.225, 0.14], [0.92, -0.245, 0.28], [0.82, -0.246, 0.36]],
          () => 0.011,
          { tubularSegs: 14, radialSegs: 6, color: 0xd47c38, matClass: 1, detail: 0 }
        );
        b.cyl(0xdca032, 0.025, 0.025, 0.058, 12, 0.72, -0.242, 0.39, Math.PI / 2, 0, 1.2);
        b.cyl(0xb4cce8, 0.016, 0.016, 0.035, 10, 0.69, -0.242, 0.38, Math.PI / 2, 0, 1.2);

        // Bundled Deck Telemetry Conduit feeding the Drone Induction Pad & Coolant Dock
        pushSweptTube(
          b,
          [[0.02, -0.248, -0.02], [-0.04, -0.250, -0.16], [-0.14, -0.250, -0.24]],
          () => 0.012,
          { tubularSegs: 10, radialSegs: 6, color: 0x4c6482, matClass: 1, detail: 0 }
        );

        // Machined Ident Data-Slates resting at `(0.54, -0.248, 0.44)`
        b.rbox(0x5c7696, 0.15, 0.014, 0.092, 0.54, -0.249, 0.42, 0.010, 0, 0.32, 0);
        b.rbox(0x88a4c6, 0.15, 0.014, 0.092, 0.59, -0.240, 0.47, 0.010, 0, 0.06, 0);

        // Glowing Under-Grate Bus Bars, Terminal Oscilloscope Bars & Deck Status Pips!
        setMatClass(-1);
        b.gbox(0x62d4ff, 2.05, 0.21, 0.10, 0.012, 0.97, -0.145, -0.585, -0.38, -0.30, 0);
        b.gbox(0xff78dc, 2.25, 0.14, 0.016, 0.014, 0.965, -0.135, -0.580, -0.38, -0.30, 0);
        b.gbox(0x52ccff, 1.85, 1.28, 0.006, 0.012, -0.42, -0.254, 0.62);
        b.gbox(0x38b8f0, 1.75, 0.48, 0.008, 0.018, -0.84, -0.278, -0.18);
        b.gbox(0xff78dc, 1.75, 0.56, 0.008, 0.018, -0.05, -0.278, -0.34);
        b.gbox(0xffa43e, 1.95, 0.08, 0.005, 0.022, 0.59, -0.231, 0.47, 0, 0.06, 0);
        for (let lp = 0; lp < 6; lp++) {
          b.gball(lp % 2 === 0 ? 0x62d8ff : 0xffa43e, 2.05, 0.009, 1, -1.10 + lp * 0.16, -0.252, 0.72);
        }
      }
    }));

    /** @type {THREE.Group | null} */
    let helmVisor = null;
    if (war) {
      helmVisor = piece((b) => {
        b.gbox(0xffa43e, 2.25, 0.24, 0.036, 0.03, 0, 0, 0);
        b.gball(0x72d8ff, 2.35, 0.018, 1, -0.07, 0, 0.012);
        b.gball(0x72d8ff, 2.35, 0.018, 1, 0.07, 0, 0.012);
      }, false);
      helmVisor.position.set(0.72, -0.125, 0.09);
      helmVisor.rotation.set(0.05, -0.38, 0);
      tableGrp.add(helmVisor);
    }

    // 2. Warded Gate Keys (Market) / 3 Machined Hex-Cypher Override Cartridges on Titanium Carabiner (War) (`(-0.38, -0.245, 0.48)`)!
    const keysGrp = new THREE.Group();
    keysGrp.position.set(-0.38, -0.245, 0.48);
    tableGrp.add(keysGrp);
    keysGrp.add(piece((b) => {
      if (!war) {
        setMatClass(1); setDetail(0);
        b.torus(0xd8a248, 0.078, 0.012, 0, 0, 0, Math.PI / 2, 0, 0, 28);
        for (let k = 0; k < 3; k++) {
          const ka = -0.52 + k * 0.34;
          const kx = Math.sin(ka) * 0.072, kz = Math.cos(ka) * 0.072;
          pushSweptTube(
            b,
            [[kx, 0, kz], [kx + Math.sin(ka) * 0.21, -0.004, kz + Math.cos(ka) * 0.21]],
            () => 0.011,
            { tubularSegs: 8, radialSegs: 6, color: 0x483832, matClass: 1, detail: 0 }
          );
          b.torus(0x6a4e3a, 0.028, 0.009, kx, 0.002, kz, Math.PI / 2, 0, 0, 16);
          b.cbox(
            0x483832,
            0.038, 0.012, 0.024,
            kx + Math.sin(ka) * 0.19 + Math.cos(ka) * 0.018, -0.004, kz + Math.cos(ka) * 0.19 - Math.sin(ka) * 0.018,
            0.003, 0, ka, 0
          );
        }
        b.rbox(0xe2b24e, 0.068, 0.010, 0.105, 0.095, -0.003, 0.065, 0.012, 0, 0.45, 0);
        setMatClass(-1);
      } else {
        // 3 Robotic Hex-Cypher Override Dongle Cartridges with Glowing Contacts linked on a Beveled Titanium Coupling Ring
        setMatClass(1); setDetail(0);
        b.torus(0x88a4c6, 0.072, 0.011, 0, 0, 0, Math.PI / 2, 0, 0, 8);
        for (let k = 0; k < 3; k++) {
          const ka = -0.54 + k * 0.38;
          const dx = Math.sin(ka) * 0.145, dz = Math.cos(ka) * 0.145;
          b.cbox(0x324258, 0.048, 0.018, 0.15, dx, -0.002, dz, 0.004, 0, ka, 0);
          b.cbox(0xdca032, 0.036, 0.014, 0.032, dx + Math.sin(ka) * 0.072, -0.002, dz + Math.cos(ka) * 0.072, 0.002, 0, ka, 0);
          setMatClass(-1);
          b.gball(k === 1 ? 0xff78dc : 0x72d8ff, 2.05, 0.008, 1, dx, 0.009, dz);
          setMatClass(1);
        }
        setMatClass(-1);
      }
    }));

    // 3. Spun-Brass Counter Service Bell (Market) / Solenoid Acoustic Shift-Telegraph Transducer Turret (War) (`(-0.82, -0.256, 0.14)`)!
    const bellWrap = new THREE.Group();
    bellWrap.position.set(-0.82, -0.256, 0.14);
    tableGrp.add(bellWrap);

    bellWrap.add(piece((b) => {
      if (!war) {
        const plinthProf = [
          [0.002, 0.0], [0.245, 0.0], [0.235, 0.028], [0.205, 0.045], [0.195, 0.058], [0.002, 0.058],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(
          b,
          new THREE.LatheGeometry(plinthProf, 48),
          (_x, y) => (y > 0.042 ? 0xd8a248 : 0x3b2012),
          { matClass: 6, detail: 0 }
        );
        setMatClass(1); setDetail(0);
        b.cyl(0xc88e32, 0.016, 0.022, 0.24, 16, 0, 0.16, 0);
        pushSweptTube(
          b,
          [[0.18, 0.065, 0.04], [0.25, 0.085, 0.06], [0.27, 0.092, 0.07]],
          (u) => lerp(0.012, 0.018, u),
          { tubularSegs: 8, radialSegs: 8, color: 0xeac062, matClass: 1, detail: 0 }
        );
        setMatClass(-1);
      } else {
        // Bolted Octagonal Robotic Transducer Base + 3 External Copper/Steel Solenoid Coil Stanchions!
        setMatClass(1); setDetail(0);
        b.cyl(0x222e3e, 0.255, 0.275, 0.042, 8, 0, 0.021, 0);
        b.cyl(0x4c6482, 0.205, 0.225, 0.026, 8, 0, 0.052, 0);
        b.cyl(0x98b4d4, 0.026, 0.032, 0.25, 12, 0, 0.16, 0);
        for (let st = 0; st < 3; st++) {
          const sa = (st / 3) * TAU + 0.52;
          const sx = Math.cos(sa) * 0.215, sz = Math.sin(sa) * 0.215;
          b.cyl(0x3a4d66, 0.022, 0.026, 0.18, 10, sx, 0.12, sz);
          for (let cl = 0; cl < 3; cl++) {
            b.torus(0xdca032, 0.026, 0.005, sx, 0.085 + cl * 0.035, sz, Math.PI / 2, 0, 0, 12);
          }
        }
        setMatClass(-1);
        b.torus(0x62d4ff, 0.195, 0.006, 0, 0.066, 0, Math.PI / 2, 0, 0, 24);
      }
    }));

    const bellDome = new THREE.Group();
    bellWrap.add(bellDome);
    bellDome.add(piece((b) => {
      if (!war) {
        const bProf = [
          [0.002, 0.255], [0.085, 0.248], [0.175, 0.195], [0.222, 0.105], [0.232, 0.062],
          [0.214, 0.062], [0.160, 0.175], [0.002, 0.225],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(
          b,
          new THREE.LatheGeometry(bProf, 64),
          (_x, y) => {
            const groove = Math.abs(y - 0.092) < 0.007 || Math.abs(y - 0.112) < 0.005;
            return groove ? 0x9e6418 : lerpHex(0xc48828, 0xffec9e, clamp((y - 0.06) / 0.19, 0, 1));
          },
          { matClass: 1, detail: 0 }
        );
      } else {
        // Faceted Robotic Acoustic Emitter Housing with 6 Radial Cooling Ribs & Glowing Core Ring!
        setMatClass(1); setDetail(0);
        b.cyl(0x384a62, 0.135, 0.185, 0.11, 8, 0, 0.135, 0);
        b.cyl(0x647e9e, 0.095, 0.135, 0.055, 8, 0, 0.215, 0);
        for (let rb = 0; rb < 6; rb++) {
          const ra = (rb / 6) * TAU;
          b.cbox(0x88a4c6, 0.022, 0.13, 0.055, Math.cos(ra) * 0.155, 0.145, Math.sin(ra) * 0.155, 0.004, -0.28, -ra + Math.PI / 2, 0);
        }
        setMatClass(-1);
        b.torus(0x72d8ff, 0.155, 0.008, 0, 0.155, 0, Math.PI / 2, 0, 0, 16);
      }
    }));

    const bellPlunger = new THREE.Group();
    bellPlunger.position.set(0, 0.305, 0);
    bellWrap.add(bellPlunger);
    bellPlunger.add(piece((b) => {
      setMatClass(1); setDetail(0);
      if (!war) {
        b.cyl(0xffe28a, 0.042, 0.032, 0.022, 24, 0, 0, 0);
        b.torus(0xd89c32, 0.038, 0.006, 0, 0.008, 0, Math.PI / 2, 0, 0, 24);
      } else {
        // Knurled Robotic Pneumatic Kill-Switch / Shift-End Actuator Button
        b.cyl(0x4c6482, 0.056, 0.048, 0.028, 8, 0, -0.012, 0);
        b.cyl(0xe2a234, 0.044, 0.044, 0.022, 12, 0, 0.008, 0);
        setMatClass(-1);
        b.gball(0x72d8ff, 2.25, 0.018, 1, 0, 0.020, 0, 1.3, 0.45, 1.3);
      }
      setMatClass(-1);
    }));

    // Sound-wave halos start cleanly above the bell crown (`y = +0.08`) and rise into open air so they never clip props!
    /** @type {THREE.Group[]} */
    const soundHalos = [];
    for (let h = 0; h < 3; h++) {
      const hg = piece((b) => {
        pushSweptTube(
          b,
          Array.from({ length: 44 }, (_, k) => [Math.cos((k / 44) * TAU), 0, Math.sin((k / 44) * TAU)]),
          () => 0.0085,
          { closed: true, tubularSegs: 52, radialSegs: 6, color: war ? 0x72d8ff : 0xffe498, glow: 2.15 }
        );
      }, false);
      hg.visible = false;
      hg.position.set(-0.82, 0.08, 0.14);
      tableGrp.add(hg);
      soundHalos.push(hg);
    }

    // 4. Steaming Stoneware Yunomi Cup & Wooden Spoon (Market) / Docked Reactor Coolant Cell & Torque Probe (War) (`(-0.20, -0.256, -0.32)`)!
    const cupGrp = new THREE.Group();
    cupGrp.position.set(-0.20, -0.256, -0.32);
    cupGrp.rotation.y = 0.78;
    tableGrp.add(cupGrp);
    cupGrp.add(piece((b) => {
      if (!war) {
        const saucProf = [
          [0.002, 0.0], [0.24, 0.0], [0.265, 0.022], [0.25, 0.032], [0.18, 0.018], [0.002, 0.018],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(
          b,
          new THREE.LatheGeometry(saucProf, 48),
          (x, _y, z) => (Math.hypot(x, z) > 0.23 ? 0x8e5628 : 0xc48c4c),
          { matClass: 6, detail: 0 }
        );

        const cProf = [
          [0.002, 0.018], [0.145, 0.018], [0.16, 0.048], [0.215, 0.155], [0.228, 0.272],
          [0.214, 0.286], [0.198, 0.272], [0.150, 0.055], [0.002, 0.055],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(
          b,
          new THREE.LatheGeometry(cProf, 60),
          (x, y, z, nx, _ny, nz) => {
            const out = (nx * x + nz * z) > 0;
            if (y > 0.272) return 0xc87428;
            if (out && y < 0.068) return 0x7c583c;
            if (out && Math.abs(y - 0.185) < 0.024) {
              const wave = Math.sin(Math.atan2(z, x) * 12) * 0.008;
              if (Math.abs(y - (0.185 + wave)) < 0.012) return 0x3b5c8c;
            }
            return out ? lerpHex(0xd8c6aa, 0xf8f1e2, clamp((y - 0.04) / 0.23, 0, 1)) : 0xf4ead8;
          },
          { matClass: 2, detail: 0 }
        );
        pushSweptTube(
          b,
          [[-0.20, 0.235, 0], [-0.305, 0.22, 0], [-0.295, 0.10, 0], [-0.175, 0.075, 0]],
          () => 0.016,
          { tubularSegs: 18, radialSegs: 8, color: 0xeee2cc, matClass: 2, detail: 0 }
        );
      } else {
        // Docked Cylindrical Reactor Coolant / Cryo-Electrolyte Canister with 4 External Rib Struts & Sight-Glass!
        setMatClass(1); setDetail(0);
        b.cyl(0x222e3e, 0.25, 0.27, 0.036, 12, 0, 0.018, 0);
        for (let cl = 0; cl < 3; cl++) {
          const ca = (cl / 3) * TAU + 0.3;
          b.cbox(0x647e9e, 0.045, 0.065, 0.055, Math.cos(ca) * 0.235, 0.045, Math.sin(ca) * 0.235, 0.005, -0.22, -ca + Math.PI / 2, 0);
        }
        const cellProf = [
          [0.002, 0.025], [0.215, 0.025], [0.222, 0.268], [0.240, 0.285], [0.198, 0.285], [0.195, 0.06], [0.002, 0.06],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(
          b,
          new THREE.LatheGeometry(cellProf, 36),
          (x, y, z, nx, _ny, nz) => {
            if (y > 0.268) return 0x8ea8c6;
            return (nx * x + nz * z) > 0 ? 0x36485e : 0x1a2432;
          },
          { matClass: 1, detail: 0 }
        );
        for (let rb = 0; rb < 4; rb++) {
          const ra = (rb / 4) * TAU + 0.4;
          b.cbox(0x7692b4, 0.028, 0.22, 0.036, Math.cos(ra) * 0.224, 0.15, Math.sin(ra) * 0.224, 0.004, 0, -ra + Math.PI / 2, 0);
        }
        b.torus(0xdca032, 0.228, 0.008, 0, 0.215, 0, Math.PI / 2, 0, 0, 28);
        setMatClass(-1);
        b.gbox(0x62d8ff, 2.05, 0.022, 0.15, 0.022, 0.224, 0.15, 0);
      }
    }));

    // Carved Wooden Broth Spoon & Stoneware Condiment Dish (Market) / Torque-Calibrator Probe & Copper Solder Spool (War)!
    tableGrp.add(piece((b) => {
      if (!war) {
        setMatClass(2); setDetail(0);
        b.rbox(0xf4ead8, 0.075, 0.018, 0.036, 0.13, -0.247, -0.33, 0.008, 0, 0.12, 0);
        // Tiny glazed stoneware condiment saucer (`(-0.56, -0.248, -0.36)`) with pickled umeboshi plum & shiso leaf
        b.cyl(0xf2e6d0, 0.092, 0.074, 0.018, 24, -0.56, -0.246, -0.36);
        b.torus(0x8e5628, 0.092, 0.006, -0.56, -0.237, -0.36, Math.PI / 2, 0, 0, 24);
        setMatClass(7);
        b.ball(0xc42838, 0.028, 2, -0.57, -0.222, -0.36, 1.08, 0.78, 1.08);
        pushCuppedPetal(b, {
          length: 0.068, width: 0.045, cup: 0.008, curl: 0.010,
          baseColor: 0x2e6e28, tipColor: 0x74be48,
          pos: [-0.56, -0.234, -0.36], rotY: 0.85, pitch: 1.42, uSegs: 6, vSegs: 5,
        });
        setMatClass(6);
        b.ball(0x9e5e2c, 0.042, 2, 0.13, -0.232, -0.43, 0.82, 0.36, 1.35);
        pushSweptTube(
          b,
          [[0.13, -0.230, -0.39], [0.13, -0.228, -0.26], [0.13, -0.218, -0.16]],
          (u) => lerp(0.013, 0.017, u),
          { tubularSegs: 12, radialSegs: 8, sx: 1.2, sy: 0.55, color: 0x9e5e2c, matClass: 6, detail: 0 }
        );
        setMatClass(-1);
      } else {
        setMatClass(1); setDetail(0);
        b.cbox(0x3a4d66, 0.068, 0.024, 0.038, 0.14, -0.244, -0.30, 0.004);
        b.cyl(0x526a88, 0.022, 0.022, 0.18, 12, 0.14, -0.228, -0.24, Math.PI / 2, 0, 0);
        b.cyl(0xb4cce8, 0.008, 0.012, 0.16, 10, 0.14, -0.228, -0.39, Math.PI / 2, 0, 0);
        // Wound copper micro-wire spool & titanium hex socket bit on the left tech bay (`(-0.58, -0.246, -0.36)`)
        b.cyl(0x4c6482, 0.068, 0.068, 0.008, 18, -0.58, -0.248, -0.36);
        b.cyl(0xd8823c, 0.052, 0.052, 0.048, 18, -0.58, -0.222, -0.36);
        b.cyl(0x6c86a6, 0.068, 0.068, 0.008, 18, -0.58, -0.196, -0.36);
        b.cyl(0xe2a234, 0.020, 0.020, 0.058, 6, -0.68, -0.225, -0.26);
        setMatClass(-1);
        b.gball(0x72d8ff, 2.15, 0.011, 1, 0.14, -0.228, -0.475);
      }
    }));

    const broth = createLiveLiquidSurface(mat, {
      radius: war ? 0.194 : 0.198,
      y: 0.238,
      centerHex: war ? 0x38b8f0 : 0xea8820,
      edgeHex: war ? 0x164a78 : 0x8c3c10,
      meniscusHex: war ? 0xa8f0ff : 0xffe69c,
      crestHex: war ? 0xe6fcff : 0xfff4c8,
      amp: 0.005,
    });
    cupGrp.add(broth.mesh);
    disposables.push(broth.geo);

    const cupSteam = piece((b) => addCloudSteamPlume(b, war, 0), false);
    cupSteam.position.set(-0.20, 0.08, -0.32);
    tableGrp.add(cupSteam);

    // 5. Celadon-Jade Tortoise Figurine on Cushion (Market) / Hard-Surface Robotic Bastion Tortoise Micro-Drone on Induction Pad (War)!
    const jadeGrp = new THREE.Group();
    jadeGrp.position.set(0.02, -0.256, 0.22);
    jadeGrp.rotation.y = -0.48;
    tableGrp.add(jadeGrp);

    /** @type {THREE.Group} */
    let jadeHead;
    /** @type {THREE.Group[]} */
    let jadeEyes = [];
    /** @type {THREE.Group[]} */
    let jadeLids = [];

    if (!war) {
      jadeGrp.add(piece((b) => {
        setMatClass(4); setDetail(0);
        b.rbox(0x8c2226, 0.44, 0.024, 0.50, 0, 0.012, 0.02, 0.010);
        setMatClass(1);
        for (const [cx, cz] of [[-0.21, -0.22], [0.21, -0.22], [-0.21, 0.26], [0.21, 0.26]]) {
          b.ball(0xf4c85a, 0.016, 1, cx, 0.014, cz, 1.1, 0.65, 1.1);
        }
        setMatClass(-1);

        const shHolder = new Builder();
        pushTortoiseScuteDome(shHolder, 0.205, false, true, 1);
        pushTortoisePlastron(shHolder, 0.205, false, true, 1);
        for (const g of shHolder.solid) {
          g.translate(0, 0.052, 0);
          b.solid.push(g);
        }

        const jadeCol = 0x388862;
        setMatClass(2); setDetail(0);
        /** @type {Array<[number, number, number, boolean]>} */
        const jadeLimbs = [
          [0.145, 0.145, 0.48, true],
          [-0.145, 0.145, -0.48, true],
          [0.140, -0.140, 2.45, false],
          [-0.140, -0.140, -2.45, false],
        ];
        for (const [px, pz, yaw, isFront] of jadeLimbs) {
          pushSweptTube(
            b,
            [[px * 0.68, 0.048, pz * 0.72], [px, 0.032, pz]],
            (u) => lerp(0.044, 0.036, u),
            { tubularSegs: 8, radialSegs: 8, color: jadeCol, matClass: 2, detail: 0 }
          );
          b.ball(jadeCol, 0.045, 2, px, 0.028, pz, 1.12, 0.48, 1.24);
          for (let c = -1; c <= 1; c++) {
            const ca = yaw + c * 0.30;
            const clen = isFront ? 0.048 : 0.044;
            b.ball(0xf6cc62, 0.010, 1, px + Math.sin(ca) * clen, 0.022, pz + Math.cos(ca) * clen);
          }
        }
        pushSweptTube(b, [[0, 0.048, -0.21], [0.035, 0.030, -0.29]], (u) => lerp(0.026, 0.008, u), {
          tubularSegs: 8, radialSegs: 6, color: jadeCol, matClass: 2, detail: 0,
        });
        setMatClass(-1);
      }));

      const jh = buildSculptedTortoiseHead(piece, false, 0.56, true);
      jadeHead = jh.headGrp;
      jadeEyes = jh.eyes;
      jadeLids = jh.lids;
      jadeHead.position.set(0, 0.072, 0.235);
      jadeGrp.add(jadeHead);
    } else {
      // War Mode: High-Detail Hard-Surface `UNIT-07` Bastion Tortoise Micro-Drone on a 12-Pin Copper-Coil Induction Pad!
      jadeGrp.add(piece((b) => {
        setMatClass(1); setDetail(0);
        // 12-Pin Radial Magnetic Induction Charging Dock + Concentric Copper Coil Ring + 3 Clamp Dogs!
        b.cyl(0x1b2534, 0.30, 0.32, 0.024, 12, 0, 0.012, 0.01);
        b.cyl(0x36485e, 0.25, 0.26, 0.012, 12, 0, 0.028, 0.01);
        b.torus(0xd47c38, 0.175, 0.008, 0, 0.035, 0.01, Math.PI / 2, 0, 0, 24);
        for (let pn = 0; pn < 6; pn++) {
          const pa = (pn / 6) * TAU + 0.52;
          b.cbox(0x647e9e, 0.028, 0.024, 0.048, Math.cos(pa) * 0.27, 0.028, 0.01 + Math.sin(pa) * 0.27, 0.003, 0, -pa, 0);
        }

        // Segmented Multi-Scute Hexagonal Armored Drone Carapace + Dorsal Radiator Rack + Rear Micro-Thrusters!
        b.cbox(0x222e3e, 0.30, 0.052, 0.38, 0, 0.068, 0.0, 0.010);
        // 7 Tiled Hexagonal Beveled Scute Armor Plates across the Carapace Dome
        b.cyl(0x6c86a6, 0.088, 0.105, 0.042, 6, 0, 0.182, 0.0);
        b.cbox(0xe2a234, 0.085, 0.020, 0.14, 0, 0.205, 0.0, 0.004);
        for (let sc = 0; sc < 6; sc++) {
          const sa = (sc / 6) * TAU;
          const sx = Math.cos(sa) * 0.115, sz = Math.sin(sa) * 0.135;
          b.cyl(sc % 2 === 0 ? 0x526a88 : 0x465c78, 0.072, 0.088, 0.055, 6, sx, 0.138, sz, Math.sin(sa) * 0.22, 0, -Math.cos(sa) * 0.28);
        }
        // Dorsal radiator louver fins, dual rear exhaust nozzles & folding whip antenna
        for (const s of [-1, 1]) {
          b.cbox(0x3a4d66, 0.085, 0.072, 0.30, s * 0.155, 0.102, 0.0, 0.008, 0, 0, s * 0.46);
          b.cyl(0x88a4c6, 0.024, 0.032, 0.072, 12, s * 0.085, 0.165, -0.14, -0.55, 0, 0);
        }
        pushSweptTube(
          b,
          [[-0.06, 0.19, -0.08], [-0.08, 0.29, -0.15]],
          (u) => lerp(0.008, 0.003, u),
          { tubularSegs: 8, radialSegs: 6, color: 0xc8dcf2, matClass: 1, detail: 0 }
        );

        // 4 Multi-Link Servo-Jointed Drone Legs with Chrome Hydraulic Pistons, Knee Drums & 3-Prong Mechanical Claws!
        for (const s of [-1, 1]) {
          for (const fz of [0.145, -0.145]) {
            b.cyl(0x88a4c6, 0.028, 0.028, 0.065, 12, s * 0.145, 0.075, fz, 0, 0, Math.PI / 2);
            b.cbox(0x5c7696, 0.062, 0.072, 0.066, s * 0.192, 0.066, fz, 0.008, 0, 0, -s * 0.28);
            b.cyl(0xdceaf8, 0.010, 0.010, 0.065, 8, s * 0.215, 0.072, fz + (fz > 0 ? 0.022 : -0.022), 0, 0, -s * 0.28);
            b.cbox(0x2c3b50, 0.082, 0.026, 0.092, s * 0.205, 0.036, fz + (fz > 0 ? 0.015 : -0.015), 0.005);
            for (let cl = -1; cl <= 1; cl++) {
              b.cbox(
                cl === 0 ? 0xe2a234 : 0x8ea8c6,
                0.016, 0.014, 0.036,
                s * 0.205 + cl * 0.022, 0.032, fz + (fz > 0 ? 0.068 : -0.068), 0.002
              );
            }
          }
        }

        // Glowing Induction Pad Ring, Scute Telemetry Seams & Rear Thruster Cores
        setMatClass(-1);
        b.torus(0x62d8ff, 0.225, 0.006, 0, 0.036, 0.01, Math.PI / 2, 0, 0, 12);
        b.torus(0x62d8ff, 0.092, 0.005, 0, 0.168, 0.0, Math.PI / 2, 0, 0, 6);
        b.gbox(0xff9438, 2.05, 0.052, 0.014, 0.10, 0, 0.214, 0.0);
        for (const s of [-1, 1]) {
          b.gball(0x62d8ff, 2.15, 0.016, 1, s * 0.085, 0.15, -0.17);
        }
      }));

      // Multi-Lens Robotic Sensor-Turret Drone Head with Brow Rangefinder & Mechanical Shutters!
      jadeHead = new THREE.Group();
      jadeHead.position.set(0, 0.082, 0.235);
      jadeHead.add(piece((b) => {
        setMatClass(1); setDetail(0);
        b.cbox(0x4c6482, 0.125, 0.076, 0.145, 0, 0, 0.02, 0.012);
        b.cbox(0x7c98b8, 0.102, 0.026, 0.118, 0, 0.040, 0.025, 0.005);
        b.cbox(0xe2a234, 0.040, 0.018, 0.088, 0, 0.052, 0.025, 0.003);
        b.cbox(0x2e3d52, 0.082, 0.022, 0.065, 0, -0.036, 0.045, 0.004);
        b.cyl(0xb4cce8, 0.006, 0.009, 0.068, 8, 0.042, 0.064, -0.01, -0.25, 0, 0);
        setMatClass(-1);
        b.gball(0xffa43e, 2.15, 0.010, 1, 0, 0.052, 0.072);
      }));
      for (const s of [-1, 1]) {
        const ePiv = new THREE.Group();
        ePiv.position.set(s * 0.036, 0.004, 0.090);
        jadeHead.add(ePiv);

        const eGlow = piece((b) => {
          b.gbox(0x72d8ff, 2.35, 0.036, 0.024, 0.014, 0, 0, 0);
        }, false);
        ePiv.add(eGlow);
        jadeEyes.push(eGlow);

        const lShutter = new THREE.Group();
        lShutter.add(piece((b) => {
          setMatClass(1); setDetail(0);
          b.cbox(0x324258, 0.040, 0.028, 0.018, 0, 0, 0.002, 0.003);
          setMatClass(-1);
        }));
        lShutter.scale.set(1, 0.15, 1);
        ePiv.add(lShutter);
        jadeLids.push(lShutter);
      }
      jadeGrp.add(jadeHead);
    }

    const applyRelief = (t) => {
      tableGrp.rotation.y = Math.sin(t * 0.22) * 0.14;

      const keySettle = Math.exp(-t * 1.8) * Math.sin(t * 9.0) * 0.075;
      keysGrp.rotation.z = keySettle;

      const tapT = t - 2.2;
      const tapPress = tapT > -0.15 && tapT < 0.45 ? Math.exp(-(((tapT - 0.05) / 0.09) ** 2)) : 0;
      bellPlunger.position.y = 0.305 - tapPress * 0.024;

      const ringVib = tapT > 0 ? Math.exp(-tapT * 2.2) * Math.sin(tapT * 42.0) * 0.028 : 0;
      bellDome.rotation.z = ringVib;
      bellDome.rotation.x = ringVib * 0.6;

      for (let h = 0; h < soundHalos.length; h++) {
        const age = tapT - h * 0.34;
        if (age <= 0 || age > 3.2) {
          soundHalos[h].visible = false;
        } else {
          const u = age / 3.2;
          soundHalos[h].visible = true;
          const rad = 0.22 + smooth(u) * 1.42;
          soundHalos[h].position.y = 0.08 + u * 0.28;
          soundHalos[h].scale.set(rad, Math.max(0.01, (1 - u) * 1.15), rad);
        }
      }

      const ringRipple = tapT > 0 ? Math.exp(-tapT * 1.2) * 1.1 : 0;
      broth.update(t, 0, 0, 0.25 + ringRipple);

      const uSteam = (t * 0.18) % 1;
      cupSteam.position.y = 0.06 + uSteam * 0.36;
      cupSteam.scale.setScalar(0.45 + Math.sin(uSteam * Math.PI) * 0.32);

      const restK = smoother(clamp((t - 3.0) / 4.0, 0, 1));
      jadeHead.position.set(0, lerp(0.076, 0.048, restK), lerp(0.242, 0.182, restK));
      jadeHead.rotation.x = lerp(-0.05, 0.24, restK);

      const blink = Math.exp(-(((t - 3.7) / 0.14) ** 2));
      const sleepClose = smoother(clamp((t - 4.3) / 2.4, 0, 1));
      const lidScale = clamp(0.15 + Math.max(blink * 0.85, sleepClose * 0.88), 0.15, 1.0);
      const eyeGlowScale = clamp(1 - sleepClose * 0.88, 0.10, 1.0);
      for (const jl of jadeLids) jl.scale.set(1, lidScale, 1);
      for (const je of jadeEyes) je.scale.set(1, eyeGlowScale, 1);

      if (helmVisor) {
        helmVisor.scale.set(1, Math.max(0.12, 1 - restK * 0.86), 1);
      }
    };

    applyRelief(0);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applyRelief(t); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}
