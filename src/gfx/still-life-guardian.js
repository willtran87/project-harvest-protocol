// @ts-check
// Chapter III Guardian Portrait ('guardian' — after Course 8, honoring Line 07 "The Dutch Oven Tortoise"):
//   1. 'simmering_dutch_oven':      80-seg Flame-Persimmon Cast-Iron Dutch Oven with herb bouquet & live braise / Vault Bulkhead Drum
//   2. 'steadfast_tortoise':        Held Pass Doors — Bowed double pass/blast doors straining against a roaring glow, braced shut by a
//                                   13-scute Tortoiseshell Rondache & quilted mitts (Market) / Line 07 Hydraulic Siege Shields (War)
//   3. 'dutch_oven_tortoise_rest':  Service Bell Relief — Brass service bell rings once on a quiet bench beside set-down gate keys,
//                                   a folded linen apron / Line 07 unlatched helm, steaming broth, and a sleeping carved jade tortoise
import * as THREE from 'three';
import { Builder, setSoft, setMatClass, setDetail } from './build.js';
import { Theme } from '../core/theme.js';
import { clamp, lerp, smooth } from '../core/util.js';
import { pushSweptTube, pushPaintedGeo, lerpHex, smoother, addCloudSteamPlume } from './still-life-sculpt.js';
import {
  studioCleanMat,
  pushCuppedPetal,
  createLiveLiquidSurface,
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
      setMatClass(-1); setDetail(-1);
    } else {
      const drumGeo = new THREE.LatheGeometry(profile, 64);
      pushPaintedGeo(b, drumGeo, (x, y, z, nx, _ny, nz) => {
        if (y > 0.32) return 0x6c84a2;
        const out = (nx * x + nz * z) > 0;
        if (!out) return 0x1a222e;
        const band = Math.abs(y - 0.06) < 0.035 ? 0.18 : 0;
        return lerpHex(y > 0.05 ? 0x3b4a60 : 0x283344, 0x5c728e, band);
      }, { matClass: 1, detail: 0 });

      setMatClass(1); setDetail(0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const cx = Math.cos(a), cz = Math.sin(a);
        b.cbox(0x546882, 0.095, 0.68, 0.105, cx * 0.99, -0.05, cz * 0.99, 0.02, 0, -a, 0);
        for (const ry of [-0.28, -0.05, 0.18]) {
          b.ball(0x88a2be, 0.020, 1, cx * 1.045, ry, cz * 1.045);
        }
      }
      for (const s of [-1, 1]) {
        pushSweptTube(
          b,
          [[s * 0.98, 0.19, -0.20], [s * 1.22, 0.19, -0.13], [s * 1.22, 0.19, 0.13], [s * 0.98, 0.19, 0.20]],
          () => 0.038,
          { tubularSegs: 18, radialSegs: 8, squareness: 0.28, color: 0x68809c, matClass: 1, detail: 0 }
        );
      }
      b.cyl(0xb88c3e, 0.168, 0.176, 0.08, 32, 0, 0.06, 1.02, Math.PI / 2, 0, 0);
      setMatClass(2); setDetail(0);
      b.cyl(0xf6f0de, 0.135, 0.135, 0.09, 32, 0, 0.06, 1.026, Math.PI / 2, 0, 0);
      for (let tk = -3; tk <= 3; tk++) {
        const ta = tk * 0.36;
        b.cbox(tk >= 2 ? 0xd83222 : 0x263140, 0.010, 0.028, 0.012, -Math.sin(ta) * 0.098, 0.06 + Math.cos(ta) * 0.098, 1.072, 0.002, 0, 0, ta);
      }
      setMatClass(-1); setDetail(-1);
      b.gbox(0xff422e, 1.85, 0.044, 0.016, 0.014, 0.058, 0.112, 1.074, 0, 0, -0.52);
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
        b.cbox(0x7c96b4, 0.092, 0.082, 0.056, -0.03, 0.03, 0, 0.012);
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
        if (y < 0.008) return 0x241d1b;
        const ring = Math.abs(r - 0.36) < 0.020 || Math.abs(r - 0.62) < 0.020 || Math.abs(r - 0.86) < 0.020;
        const base = lerpHex(0xc83c14, 0xf67a2c, clamp(y / 0.245, 0, 1));
        return ring ? lerpHex(base, 0xffae46, 0.65) : base;
      }, { matClass: 2, detail: 0 });

      const knobProf = [
        [0.002, 0.232], [0.082, 0.232], [0.054, 0.275], [0.162, 0.305], [0.150, 0.340], [0.002, 0.348],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      pushPaintedGeo(
        b,
        new THREE.LatheGeometry(knobProf, 48),
        (_x, y) => lerpHex(0xb88028, 0xfce28e, clamp((y - 0.232) / 0.115, 0, 1)),
        { matClass: 1, detail: 0 }
      );

      pushSweptTube(
        b,
        [[-0.38, 0.185, 0.15], [0.02, 0.242, 0.20], [0.42, 0.175, 0.11]],
        (u) => lerp(0.015, 0.009, u),
        { tubularSegs: 24, radialSegs: 8, color: 0x684426, matClass: 4, detail: 0 }
      );
      for (let lf = 0; lf < 18; lf++) {
        const lu = lf / 17;
        const lx = lerp(-0.32, 0.36, lu);
        const lz = lerp(0.16, 0.13, lu) + Math.sin(lu * Math.PI) * 0.05;
        const s = lf % 2 ? 1 : -1;
        pushSweptTube(
          b,
          [[lx, 0.22, lz], [lx + 0.06, 0.275 + (lf % 3) * 0.008, lz + s * 0.082]],
          (u) => 0.015 * (1 - u * 0.72),
          { tubularSegs: 8, radialSegs: 6, groove: 0, color: (u) => lerpHex(0x2c7420, 0x86da58, u), matClass: 6, detail: 0 }
        );
      }
      setMatClass(6); setDetail(0);
      for (let k = 0; k < 8; k++) {
        const ka = (k / 8) * TAU + 0.18;
        const cx = -0.24 + Math.cos(ka) * 0.052;
        const cz = -0.18 + Math.sin(ka) * 0.052;
        pushSweptTube(
          b,
          [[-0.24, 0.228, -0.18], [cx, 0.232, cz], [-0.24 + Math.cos(ka) * 0.098, 0.222, -0.18 + Math.sin(ka) * 0.098]],
          (u) => Math.sin(u * Math.PI * 0.88) * 0.024 + 0.005,
          { tubularSegs: 8, radialSegs: 6, sx: 1.15, sy: 0.62, color: 0x5c2612, matClass: 6, detail: 0 }
        );
        b.ball(0xa85824, 0.011, 1, cx, 0.240, cz);
      }
      setMatClass(-1); setDetail(-1);
    } else {
      const hProf = [
        [0.002, 0.18], [0.58, 0.17], [0.74, 0.11], [1.02, 0.05], [1.05, 0.0], [0.96, -0.02], [0.002, 0.10],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      pushPaintedGeo(
        b,
        new THREE.LatheGeometry(hProf, 64),
        (_x, y) => (y > 0.11 ? 0x526884 : y > 0.03 ? 0x3b4b60 : 0x263140),
        { matClass: 1, detail: 0 }
      );
      setMatClass(1); setDetail(0);
      b.torus(0x8ea8c6, 0.30, 0.026, 0, 0.29, 0, Math.PI / 2, 0, 0, 44);
      b.cyl(0x607692, 0.058, 0.072, 0.16, 24, 0, 0.21, 0);
      for (let sp = 0; sp < 3; sp++) {
        const sa = (sp / 3) * Math.PI;
        b.cbox(0x8ea8c6, 0.58, 0.024, 0.032, 0, 0.29, 0, 0.008, 0, sa, 0);
      }
      setMatClass(-1); setDetail(-1);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.4;
        b.gball(k % 2 ? 0xff78dc : 0xff8a32, 2.05, 0.026, 1, Math.cos(a) * 0.84, 0.105, Math.sin(a) * 0.84);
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
 * Helper: Push a sculpted 13-Scute Tortoiseshell Rondache Crest (Bronze/Amber/Kintsugi in Market, Reactive Casemate Steel in War).
 * @param {import('./build.js').Builder} b
 * @param {number} radius
 * @param {boolean} war
 * @param {boolean} jadeMode
 */
function pushTortoiseScuteDome(b, radius, war, jadeMode = false) {
  const geo = new THREE.SphereGeometry(radius, 72, 44, 0, TAU, 0, Math.PI * 0.52);
  const gp = geo.attributes.position;
  const scutes = [
    [0, 1.0, 0.0],
    [0, 0.86, 0.50],
    [0, 0.86, -0.50],
    [0, 0.60, 0.86],
    [0, 0.60, -0.86],
  ];
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    scutes.push([Math.cos(a) * 0.75, 0.58, Math.sin(a) * 0.78]);
  }

  /** @type {Float32Array} */
  const seamArr = new Float32Array(gp.count);
  for (let i = 0; i < gp.count; i++) {
    const ux = gp.getX(i) / radius, uy = gp.getY(i) / radius, uz = gp.getZ(i) / radius;
    let d1 = 9, d2 = 9;
    for (const sc of scutes) {
      const d = Math.hypot(ux - sc[0], uy - sc[1], uz - sc[2]);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
    const seam = smooth(clamp((d2 - d1) / 0.16, 0, 1));
    seamArr[i] = seam;
    const lift = seam * radius * 0.065;
    const rimFlare = uy < 0.16 ? (0.16 - uy) * 0.18 : 0;
    gp.setXYZ(
      i,
      gp.getX(i) * (0.94 + rimFlare) + ux * lift,
      gp.getY(i) * 0.46 + uy * lift,
      gp.getZ(i) * (1.08 + rimFlare) + uz * lift
    );
  }

  let kIdx = 0;
  const nonIdx = geo.toNonIndexed();
  const idxAttr = geo.getIndex();
  const triSeam = new Float32Array(nonIdx.attributes.position.count);
  if (idxAttr) {
    for (let k = 0; k < idxAttr.count; k++) {
      triSeam[k] = seamArr[idxAttr.getX(k)];
    }
  }
  geo.dispose();

  pushPaintedGeo(b, nonIdx, (x, y, z) => {
    const sm = triSeam[Math.min(triSeam.length - 1, kIdx++)];
    if (jadeMode) {
      // Translucent celadon-emerald jade with gleaming 24k gold kintsugi lacquer along scute seams!
      if (sm < 0.18) return 0xf4c85a;
      if (war) return lerpHex(0x3a5c6e, 0x6ea8b8, clamp(y / (radius * 0.45), 0, 1));
      return lerpHex(0x2f7858, 0x8be2b0, clamp(y / (radius * 0.45) * 0.8 + sm * 0.25, 0, 1));
    }
    if (war) {
      if (sm < 0.14) return 0x1c2532;
      if (z > radius * 0.35 && Math.abs(Math.abs(x) - (z - radius * 0.25) * 0.75) < radius * 0.065) return 0xe2a232;
      return y > radius * 0.22 ? 0x5c7492 : 0x38485e;
    }
    // Burnished bronze & warm translucent amber tortoiseshell rondache with gilded kintsugi veins!
    if (sm < 0.16) return 0xeac062;
    const sunBurst = clamp((y / (radius * 0.46)), 0, 1);
    return lerpHex(0x6e2c12, 0xe08c34, sunBurst * 0.85 + sm * 0.15);
  }, { matClass: jadeMode ? 2 : (war ? 1 : 2), detail: 0 });
}

/**
 * Scene 2 of 'guardian' (NEW CONCEPT — 'steadfast_tortoise'):
 *   Held Pass Doors — Monumental arched double kitchen pass doors / scarred canteen blast doors visibly bowed & straining
 *   against a roaring golden/plasma storm behind the seam, held shut from our side by a colossal 13-scute Tortoiseshell
 *   Rondache Crossbar & twin braced Baker's Gauntlet / Hydraulic Siege-Pavise Struts!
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
    setSoft(war ? 0.95 : 1.30);
    setDetail(0);

    const stage = new THREE.Group();
    stage.rotation.set(0.06, -0.34, 0);
    stage.position.y = -0.10;
    root.add(stage);

    // 1. Monumental Threshold Plinth & Arched Pass / Bulkhead Portal Frame!
    stage.add(piece((b) => {
      if (!war) {
        // Beveled Warm Slate Hearth Plinth + Carved Terracotta-Sandstone Pillars & Arch!
        setMatClass(4); setDetail(0);
        b.rbox(0x3a3238, 2.55, 0.14, 1.48, 0, -0.88, 0.22, 0.03);
        b.rbox(0x4e4348, 2.32, 0.06, 1.24, 0, -0.79, 0.20, 0.015);
        for (const s of [-1, 1]) {
          // Fluted stone door-jamb columns
          b.rbox(0xc89e74, 0.28, 1.72, 0.34, s * 1.02, 0.08, -0.18, 0.04);
          b.cbox(0xe2bc8e, 0.34, 0.12, 0.40, s * 1.02, -0.72, -0.18, 0.02);
          b.cbox(0xe2bc8e, 0.34, 0.12, 0.40, s * 1.02, 0.92, -0.18, 0.02);
          // Forged iron floor anchor cleats bracing the struts
          setMatClass(1);
          b.tbox(0x362c28, 0.18, 0.11, 0.22, 0.7, 0.6, s * 0.56, -0.72, 0.58, -0.25, 0, 0);
          setMatClass(4);
        }
        // Curved Romanesque Stone Arch Lintel + Carved Keystone + Brass Pass Lantern!
        for (let k = 0; k < 11; k++) {
          const u = k / 10;
          const a = lerp(Math.PI - 0.18, 0.18, u);
          const ax = Math.cos(a) * 1.02;
          const ay = 0.88 + Math.sin(a) * 0.38;
          const isKey = k === 5;
          b.rbox(isKey ? 0xeac062 : (k % 2 ? 0xd4aa7e : 0xbe9268), isKey ? 0.24 : 0.22, isKey ? 0.30 : 0.24, 0.38, ax, ay, -0.18, 0.03, 0, 0, a - Math.PI / 2);
        }
        setMatClass(-1);
        b.gball(0xffe49c, 2.25, 0.068, 2, 0, 1.12, 0.06);
      } else {
        // Scarred Steel Bulkhead Deck + Riveted Blast-Door Portal Frame + Hazard Threshold!
        setMatClass(1); setDetail(0);
        b.cbox(0x202938, 2.58, 0.14, 1.52, 0, -0.88, 0.22, 0.025);
        for (let hz = -4; hz <= 4; hz++) {
          b.cbox(hz % 2 === 0 ? 0xd89628 : 0x18202c, 0.20, 0.02, 0.18, hz * 0.22, -0.805, 0.78, 0.004);
        }
        for (const s of [-1, 1]) {
          b.cbox(0x3a4b62, 0.30, 1.82, 0.38, s * 1.02, 0.10, -0.18, 0.03);
          b.cbox(0x566e8c, 0.10, 1.72, 0.42, s * 0.90, 0.10, -0.18, 0.015);
          // Hydraulic floor spade anchors
          b.tbox(0x5c7492, 0.22, 0.14, 0.26, 0.65, 0.55, s * 0.56, -0.72, 0.60, -0.28, 0, 0);
        }
        // Heavy Armored Bulkhead Header Beam
        b.cbox(0x465a74, 2.38, 0.28, 0.44, 0, 1.06, -0.18, 0.03);
        b.cbox(0x283446, 1.68, 0.12, 0.48, 0, 1.08, -0.16, 0.015);
        setMatClass(-1);
        for (const s of [-1, 1]) {
          b.gball(0xff5232, 2.15, 0.045, 2, s * 0.92, 1.06, 0.06);
          b.gbox(0xff9e3c, 1.95, 0.14, 0.024, 0.03, s * 0.56, -0.77, 0.72);
        }
      }
    }));

    // 2. Intense Backlit Furnace / Kitchen Storm Glow roaring behind the straining center door seam!
    const seamGlow = piece((b) => {
      const coreCol = war ? 0xff78dc : 0xffb848;
      const hotCol = war ? 0xffe2fa : 0xfff8dc;
      b.gbox(coreCol, 2.15, 0.16, 1.72, 0.06, 0, 0.08, -0.26);
      b.gbox(hotCol, 2.65, 0.055, 1.66, 0.08, 0, 0.08, -0.22);
      // Floor light spill streaming forward through the bottom crack!
      pushSweptTube(
        b,
        [[0, -0.75, -0.16], [0, -0.752, 0.35], [0, -0.755, 0.88]],
        (u) => lerp(0.06, 0.28, u),
        { tubularSegs: 16, radialSegs: 8, sx: 1.8, sy: 0.06, color: coreCol, glow: 1.55 }
      );
    }, false);
    stage.add(seamGlow);

    // 3. Double Pass / Blast Doors (`hinged at x = ±0.88`, bowed inward under tremendous pressure!)
    /** @type {THREE.Group[]} */
    const doors = [];
    for (const s of [-1, 1]) {
      const dPivot = new THREE.Group();
      dPivot.position.set(s * 0.88, 0.08, -0.18);
      dPivot.add(piece((b) => {
        const w = 0.86;
        const cx = -s * (w * 0.5 + 0.01);
        if (!war) {
          // Roasted Walnut & Burnished Copper Kitchen Pass Door with Bullseye Porthole & Forged Strap Hinges!
          setMatClass(6); setDetail(0);
          b.rbox(0x5e3418, w, 1.68, 0.10, cx, 0, 0, 0.02);
          b.cbox(0x7c4622, w * 0.76, 0.62, 0.12, cx, -0.42, 0, 0.015);
          b.cbox(0x7c4622, w * 0.76, 0.62, 0.12, cx, 0.42, 0, 0.015);
          // Burnished copper kickplate & Forged brass strap hinges
          setMatClass(1);
          b.cbox(0xc86d32, w * 0.92, 0.24, 0.115, cx, -0.68, 0, 0.008);
          for (const hy of [-0.58, 0.58]) {
            b.cbox(0xd8a248, 0.52, 0.055, 0.125, -s * 0.28, hy, 0, 0.008);
          }
          // Glowing Bullseye Kitchen Porthole Window!
          b.torus(0xd8a248, 0.15, 0.022, cx, 0.44, 0.058, 0, 0, 0, 28);
          setMatClass(-1);
          b.gball(0xffbe54, 1.95, 0.135, 2, cx, 0.44, 0.04, 1, 1, 0.25);
        } else {
          // Buckled Steel Canteen Blast-Door with Stenciled Gold Bars & Glowing Armored Vision Slit!
          setMatClass(1); setDetail(0);
          b.cbox(0x2e3c4f, w, 1.72, 0.12, cx, 0, 0, 0.02);
          for (const ry of [-0.56, -0.18, 0.20, 0.58]) {
            b.cbox(0x485d78, w * 0.86, 0.08, 0.145, cx, ry, 0, 0.012);
          }
          b.cbox(0xe2a232, 0.065, 0.32, 0.15, cx + s * 0.18, 0.39, 0, 0.004);
          setMatClass(-1);
          b.gbox(0xff78dc, 2.05, 0.26, 0.042, 0.04, cx, 0.46, 0.06);
        }
      }));
      // Pre-bowed inward angle so you feel 9 days of relentless force pushing from behind!
      dPivot.rotation.y = s * -0.11;
      stage.add(dPivot);
      doors.push(dPivot);
    }

    // 4. Hero Foreground Sculpture: 13-Scute Tortoiseshell Rondache Crossbar + Twin Guardian Gauntlet / Hydraulic Siege Struts!
    const shieldGrp = new THREE.Group();
    shieldGrp.position.set(0, 0.04, 0.04);
    stage.add(shieldGrp);

    shieldGrp.add(piece((b) => {
      // Heavy Cross-Timber / Steel Drawbar spanning both doors!
      if (!war) {
        setMatClass(6); setDetail(0);
        b.rbox(0x4a2812, 1.96, 0.16, 0.14, 0, 0, -0.02, 0.025);
        setMatClass(1);
        for (const sx of [-0.78, -0.46, 0.46, 0.78]) {
          b.cbox(0xd8a248, 0.06, 0.185, 0.165, sx, 0, -0.02, 0.008);
        }
      } else {
        setMatClass(1); setDetail(0);
        b.cbox(0x526884, 2.02, 0.17, 0.16, 0, 0, -0.02, 0.02);
        for (const sx of [-0.80, 0.80]) {
          b.cbox(0xe2a232, 0.12, 0.19, 0.18, sx, 0, -0.02, 0.008);
        }
      }
      setMatClass(-1);

      // Central 13-Scute Tortoiseshell Rondache Shield (`rotated +90 deg X` so the domed carapace faces forward!)
      const domeHolder = new Builder();
      pushTortoiseScuteDome(domeHolder, 0.54, war, false);
      for (const g of domeHolder.solid) {
        g.rotateX(Math.PI / 2);
        g.translate(0, 0.02, 0.05);
        b.solid.push(g);
      }
      // Outer Beveled Brass / Armored Shield Rim Ring
      setMatClass(1); setDetail(0);
      b.torus(war ? 0x7c96b4 : 0xeac062, 0.53, 0.032, 0, 0.02, 0.06, 0, 0, 0, 48, 1.0, 1.12);
      setMatClass(-1);

      // Twin Diagonal Bracing Struts + Quilted Baker's Mitts (Market) / Line 07 Hydraulic Siege Pistons & Pavises (War)!
      for (const s of [-1, 1]) {
        if (!war) {
          // Sculpted Quilted Linen-and-Copper Baker's Gauntlet gripping the shield rim + heavy oak brace timber down to floor cleat!
          setMatClass(4); setDetail(0);
          b.ball(0xdc7838, 0.145, 2, s * 0.42, -0.02, 0.14, 1.05, 0.88, 1.15);
          b.ball(0xc85e24, 0.075, 2, s * 0.31, 0.05, 0.16, 0.9, 1.1, 0.9);
          b.cyl(0xf2e4cc, 0.12, 0.14, 0.14, 18, s * 0.45, -0.14, 0.22, 0.68, 0, -s * 0.22);
          pushSweptTube(
            b,
            [[s * 0.44, -0.10, 0.18], [s * 0.56, -0.74, 0.56]],
            (u) => lerp(0.068, 0.058, u),
            { tubularSegs: 16, radialSegs: 10, squareness: 0.25, color: 0x6e3e1e, matClass: 6, detail: 0 }
          );
        } else {
          // Heavy Hydraulic Siege-Ram Cylinder + Chrome Piston Rod + Armored Pavise Plate braced into floor spade!
          pushSweptTube(
            b,
            [[s * 0.42, -0.04, 0.12], [s * 0.49, -0.40, 0.35]],
            () => 0.068,
            { tubularSegs: 12, radialSegs: 10, squareness: 0.22, color: 0x3b4d64, matClass: 1, detail: 0 }
          );
          pushSweptTube(
            b,
            [[s * 0.49, -0.38, 0.34], [s * 0.56, -0.75, 0.58]],
            () => 0.040,
            { tubularSegs: 12, radialSegs: 10, color: 0xb8cee6, matClass: 1, detail: 0 }
          );
          setMatClass(1); setDetail(0);
          b.cbox(0x586e8a, 0.28, 0.36, 0.048, s * 0.48, -0.34, 0.39, 0.012, -0.58, s * 0.16, 0);
          b.cbox(0xe2a232, 0.20, 0.036, 0.054, s * 0.48, -0.24, 0.34, 0.004, -0.58, s * 0.16, 0);
          setMatClass(-1);
          b.gball(0xff9e3c, 2.05, 0.028, 1, s * 0.42, -0.02, 0.16);
        }
      }
    }));

    // 5. Hissing Steam Jets & 18 Flying Pressure Sparks bursting from the center door seam!
    /** @type {THREE.Group[]} */
    const plumes = [];
    for (let i = 0; i < 3; i++) {
      const pg = piece((b) => addCloudSteamPlume(b, war, i), false);
      stage.add(pg);
      plumes.push(pg);
    }

    /** @type {THREE.Group[]} */
    const sparks = [];
    for (let i = 0; i < 18; i++) {
      const sp = piece((b) => {
        b.gball(war ? (i % 3 === 0 ? 0xff78dc : 0xff9a38) : 0xffe082, 2.15, 0.018, 1);
      }, false);
      stage.add(sp);
      sparks.push(sp);
    }

    const applyHold = (t) => {
      // Rhythmic battering surges from behind the pass doors — shuddering violently at peak, then forced back shut!
      const wave = Math.max(0, Math.sin(t * 2.15));
      const surge = Math.pow(wave, 2.4);
      const tremor = Math.sin(t * 34.0) * 0.008 * surge;

      for (let i = 0; i < doors.length; i++) {
        const s = i === 0 ? -1 : 1;
        doors[i].rotation.y = s * (-0.10 - surge * 0.065) + tremor;
      }

      // Tortoiseshell shield & struts absorb the impact shock (`+Z` push, subtle compression) without yielding!
      shieldGrp.position.set(tremor * 0.6, 0.04 - surge * 0.014, 0.04 + surge * 0.042);
      shieldGrp.rotation.z = tremor * 0.5;

      seamGlow.scale.set(1 + surge * 1.35, 1, 1 + surge * 0.35);

      for (let i = 0; i < plumes.length; i++) {
        const u = (t * 0.52 + i * 0.33) % 1;
        const side = i === 0 ? -1 : i === 1 ? 1 : 0;
        plumes[i].position.set(side * (0.08 + u * 0.32), -0.45 + i * 0.46 + u * 0.28, -0.10 + u * 0.45);
        plumes[i].scale.setScalar((0.48 + surge * 0.45) * Math.sin(u * Math.PI));
      }

      for (let i = 0; i < sparks.length; i++) {
        const u = (t * 0.85 + i * 0.13) % 1;
        const spreadX = ((i % 5) - 2) * 0.22 + (i % 2 ? 0.09 : -0.09);
        const y0 = -0.62 + ((i * 0.29) % 1.45);
        sparks[i].position.set(
          spreadX * u * 2.2,
          y0 + Math.sin(u * Math.PI) * 0.16 - u * u * 0.42,
          -0.14 + u * 1.15
        );
        sparks[i].scale.setScalar((1 - u * 0.85) * (0.55 + surge * 0.65));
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
 * Scene 3 of 'guardian' (NEW CONCEPT — 'dutch_oven_tortoise_rest'):
 *   Service Bell Relief — On a quiet closing-time butcher-block / steel watch bench:
 *     - A gleaming spun-brass Service Bell / Shift Chime taps once (`t = 2.2s`), sending golden sound-wave halos outward
 *     - Set-down heavy cast-iron Gate Keys & a softly folded Linen Apron with rosemary (Market) / Line 07's unlatched
 *       scarred Casemate Helm & Dog-Tags dimming their visor to rest (War)
 *     - A steaming stoneware / enamel cup of golden nightcap broth
 *     - A hand-carved Celadon-Jade & Kintsugi-Gold Tortoise figurine tucking its head onto its paws & closing its eyes!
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
    stage.rotation.set(0.24, -0.26, -0.04);
    stage.position.y = -0.06;
    root.add(stage);

    const tableGrp = new THREE.Group();
    stage.add(tableGrp);

    // 1. Quiet Closing-Time Butcher-Block Counter (Market) / Brushed-Steel Watch Bench (War) + Set-Down Apron / Helm!
    tableGrp.add(piece((b) => {
      if (!war) {
        // End-Grain Honey-Oak & Walnut Butcher-Block Slab (`detail: 0` vertex-painted squares, brass corner brackets!)
        const bGeo = new THREE.BoxGeometry(2.36, 0.16, 1.48, 36, 4, 24);
        bGeo.translate(0, -0.34, 0);
        pushPaintedGeo(b, bGeo, (x, y, z) => {
          if (y < -0.39) return 0x4e2c16;
          const gx = Math.floor((x + 1.2) * 5.0);
          const gz = Math.floor((z + 0.8) * 5.0);
          return (gx + gz) % 2 === 0 ? 0xc88e4e : 0xa86e34;
        }, { matClass: 6, detail: 0 });

        setMatClass(1); setDetail(0);
        for (const sx of [-1.15, 1.15]) {
          for (const sz of [-0.71, 0.71]) {
            b.cbox(0xd8a248, 0.08, 0.17, 0.08, sx, -0.34, sz, 0.01);
          }
        }

        // Softly Folded Cream-and-Persimmon Kitchen Linen Apron + Draped Ties + Fragrant Rosemary Sprig on the right!
        const apGeo = new THREE.BoxGeometry(0.86, 0.068, 0.88, 24, 4, 24);
        const ap = apGeo.attributes.position;
        for (let i = 0; i < ap.count; i++) {
          const x = ap.getX(i), y = ap.getY(i), z = ap.getZ(i);
          const fold = Math.sin(x * 9.0 + z * 4.0) * 0.010 + (y > 0 && Math.abs(z) < 0.08 ? -0.012 : 0);
          ap.setXYZ(i, x + 0.56, y - 0.228 + fold, z - 0.12);
        }
        apGeo.rotateY(-0.14);
        pushPaintedGeo(b, apGeo, (_x, _y, z) => {
          const stripe = Math.abs(z + 0.42) < 0.032 || Math.abs(z + 0.34) < 0.016;
          return stripe ? 0xd45222 : 0xf8f0df;
        }, { matClass: 4, detail: 0 });

        // Apron tie ribbon draping softly over the front edge of the butcher block!
        pushSweptTube(
          b,
          [[0.34, -0.23, 0.28], [0.42, -0.25, 0.68], [0.45, -0.38, 0.76], [0.48, -0.52, 0.74]],
          () => 0.018,
          { tubularSegs: 20, radialSegs: 8, sx: 1.8, sy: 0.35, color: 0xd45222, matClass: 4, detail: 0 }
        );
        // Rosemary sprig resting on the folded apron
        pushSweptTube(b, [[0.38, -0.185, -0.22], [0.74, -0.182, -0.04]], () => 0.010, {
          tubularSegs: 14, radialSegs: 6, color: 0x5c3c22, matClass: 4, detail: 0,
        });
        for (let lf = 0; lf < 10; lf++) {
          const u = lf / 9;
          const lx = lerp(0.42, 0.70, u), lz = lerp(-0.20, -0.06, u);
          const s = lf % 2 ? 1 : -1;
          pushSweptTube(
            b,
            [[lx, -0.18, lz], [lx + 0.03, -0.155, lz + s * 0.055]],
            (v) => 0.011 * (1 - v * 0.7),
            { tubularSegs: 6, radialSegs: 5, groove: 0, color: (v) => lerpHex(0x2d7620, 0x88dc5a, v), matClass: 6, detail: 0 }
          );
        }
        setMatClass(-1);
      } else {
        // Clean Brushed-Steel Watch Locker Bench + Brass Stencil Plate + Unlatched Line 07 Casemate Helm!
        const bGeo = new THREE.BoxGeometry(2.38, 0.14, 1.48, 28, 4, 20);
        bGeo.translate(0, -0.34, 0);
        pushPaintedGeo(b, bGeo, (x, y, z) => {
          const rim = Math.abs(x) > 1.12 || Math.abs(z) > 0.68;
          return rim ? 0x6c86a6 : y > -0.29 ? 0x42546c : 0x243040;
        }, { matClass: 1, detail: 0 });

        setMatClass(1); setDetail(0);
        b.cbox(0xc89242, 0.42, 0.048, 0.02, 0.0, -0.34, 0.745, 0.004);

        // Line 07's Unlatched Scarred Casemate Helm & Stencil-Gold Shoulder Pauldron set gently down on the right!
        b.rbox(0x3b4d64, 0.52, 0.34, 0.58, 0.58, -0.09, -0.16, 0.06, 0.06, -0.38, 0);
        b.cbox(0x243040, 0.44, 0.12, 0.50, 0.56, -0.20, -0.14, 0.02, 0.06, -0.38, 0);
        b.cbox(0x647e9e, 0.46, 0.085, 0.30, 0.52, 0.05, -0.06, 0.02, 0.22, -0.38, 0);
        b.cbox(0xe2a232, 0.042, 0.09, 0.20, 0.34, -0.06, -0.09, 0.006, 0.06, -0.38, 0);
        // Unplugged collar umbilical resting slack beside the helm
        pushSweptTube(
          b,
          [[0.62, -0.22, 0.12], [0.54, -0.255, 0.34], [0.68, -0.255, 0.48]],
          () => 0.014,
          { tubularSegs: 16, radialSegs: 8, color: 0x263244, matClass: 1, detail: 0 }
        );
        setMatClass(-1);
      }
    }));

    // Dimming Amber Visor Eye inside Line 07's Set-Down Helm (War mode)
    /** @type {THREE.Group | null} */
    let helmVisor = null;
    if (war) {
      helmVisor = piece((b) => {
        b.gbox(0xffa43e, 2.15, 0.24, 0.036, 0.03, 0, 0, 0);
      }, false);
      helmVisor.position.set(0.49, -0.07, 0.08);
      helmVisor.rotation.set(0.06, -0.38, 0);
      tableGrp.add(helmVisor);
    }

    // 2. Heavy Forged Gate Keyring / Vault Key-Cylinder (gently rocking to rest on the counter!)
    const keysGrp = new THREE.Group();
    keysGrp.position.set(-0.28, -0.25, 0.34);
    tableGrp.add(keysGrp);
    keysGrp.add(piece((b) => {
      setMatClass(1); setDetail(0);
      b.torus(war ? 0x98b2d0 : 0xd8a248, 0.095, 0.014, 0, 0, 0, Math.PI / 2, 0, 0, 28);
      for (let k = 0; k < 3; k++) {
        const ka = -0.35 + k * 0.38;
        const kx = Math.sin(ka) * 0.09, kz = Math.cos(ka) * 0.09;
        pushSweptTube(
          b,
          [[kx, 0, kz], [kx + Math.sin(ka) * 0.22, -0.005, kz + Math.cos(ka) * 0.22]],
          () => 0.013,
          { tubularSegs: 8, radialSegs: 6, color: war ? 0x748ea8 : 0x483832, matClass: 1, detail: 0 }
        );
        b.torus(war ? 0xc89242 : 0x5c463e, 0.034, 0.010, kx, 0.002, kz, Math.PI / 2, 0, 0, 16);
        b.cbox(war ? 0xc89242 : 0x483832, 0.042, 0.014, 0.028, kx + Math.sin(ka) * 0.20 + 0.02, -0.005, kz + Math.cos(ka) * 0.20, 0.003, 0, ka, 0);
      }
      setMatClass(-1);
    }));

    // 3. Gleaming Spun-Brass Counter Service Bell / Shift Telegraph Chime + Plunger + Expanding Sound-Wave Halos!
    const bellWrap = new THREE.Group();
    bellWrap.position.set(-0.68, -0.26, -0.08);
    tableGrp.add(bellWrap);

    bellWrap.add(piece((b) => {
      setMatClass(war ? 1 : 6); setDetail(0);
      b.cyl(war ? 0x263244 : 0x2c1c14, 0.28, 0.30, 0.045, 48, 0, 0.022, 0);
      setMatClass(1);
      b.torus(0xd8a248, 0.27, 0.012, 0, 0.046, 0, Math.PI / 2, 0, 0, 48);
      setMatClass(-1);
    }));

    const bellDome = new THREE.Group();
    bellWrap.add(bellDome);
    bellDome.add(piece((b) => {
      const bProf = [
        [0.002, 0.24], [0.09, 0.235], [0.19, 0.18], [0.245, 0.09], [0.255, 0.05], [0.235, 0.05], [0.17, 0.16], [0.002, 0.21],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      pushPaintedGeo(
        b,
        new THREE.LatheGeometry(bProf, 64),
        (_x, y) => (war ? lerpHex(0x88a4c4, 0xdcecff, clamp((y - 0.05) / 0.19, 0, 1)) : lerpHex(0xc48828, 0xffe898, clamp((y - 0.05) / 0.19, 0, 1))),
        { matClass: 1, detail: 0 }
      );
      setMatClass(1); setDetail(0);
      b.cyl(0xb88028, 0.018, 0.018, 0.08, 14, 0, 0.26, 0);
      setMatClass(-1);
    }));

    const bellPlunger = new THREE.Group();
    bellPlunger.position.set(0, 0.305, 0);
    bellWrap.add(bellPlunger);
    bellPlunger.add(piece((b) => {
      setMatClass(1); setDetail(0);
      b.cyl(0xffe28a, 0.044, 0.036, 0.024, 24, 0, 0, 0);
      setMatClass(-1);
    }));

    /** @type {THREE.Group[]} */
    const soundHalos = [];
    for (let h = 0; h < 3; h++) {
      const hg = piece((b) => {
        pushSweptTube(
          b,
          Array.from({ length: 40 }, (_, k) => [Math.cos((k / 40) * TAU), 0, Math.sin((k / 40) * TAU)]),
          () => 0.009,
          { closed: true, tubularSegs: 48, radialSegs: 6, color: war ? 0x72d8ff : 0xffe498, glow: 2.15 }
        );
      }, false);
      hg.visible = false;
      hg.position.set(-0.68, -0.06, -0.08);
      tableGrp.add(hg);
      soundHalos.push(hg);
    }

    // 4. Steaming Stoneware / Enamel Nightcap Cup of Golden Broth!
    const cupGrp = new THREE.Group();
    cupGrp.position.set(-0.08, -0.14, -0.22);
    tableGrp.add(cupGrp);
    cupGrp.add(piece((b) => {
      const cProf = [
        [0.002, -0.12], [0.16, -0.12], [0.22, 0.02], [0.24, 0.14], [0.225, 0.155], [0.205, 0.14], [0.15, -0.08], [0.002, -0.08],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      pushPaintedGeo(
        b,
        new THREE.LatheGeometry(cProf, 56),
        (x, y, z, nx, _ny, nz) => {
          const out = (nx * x + nz * z) > 0;
          if (!war) {
            if (y > 0.14) return 0xd88838;
            return out ? lerpHex(0xd8c6aa, 0xf6efe0, clamp((y + 0.12) / 0.26, 0, 1)) : 0xf4ead8;
          }
          return y > 0.14 ? 0x8ea8c6 : out ? 0x3b4d64 : 0x222c3b;
        },
        { matClass: war ? 1 : 2, detail: 0 }
      );
      pushSweptTube(
        b,
        [[-0.21, 0.10, 0], [-0.32, 0.09, 0], [-0.31, -0.03, 0], [-0.18, -0.06, 0]],
        () => 0.017,
        { tubularSegs: 18, radialSegs: 8, color: war ? 0x5c7492 : 0xeee2cc, matClass: war ? 1 : 2, detail: 0 }
      );
    }));

    const broth = createLiveLiquidSurface(mat, {
      radius: 0.206,
      y: 0.105,
      centerHex: war ? 0xd87c24 : 0xea8820,
      edgeHex: 0x8c3c10,
      meniscusHex: 0xffe69c,
      crestHex: 0xfff4c8,
      amp: 0.005,
    });
    cupGrp.add(broth.mesh);
    disposables.push(broth.geo);

    const cupSteam = piece((b) => addCloudSteamPlume(b, false, 0), false);
    cupSteam.position.set(-0.08, 0.08, -0.22);
    tableGrp.add(cupSteam);

    // 5. Hand-Carved Celadon-Jade & 24k Kintsugi-Gold Tortoise Figurine Talisman (tucks head & closes golden eyes)!
    const jadeGrp = new THREE.Group();
    jadeGrp.position.set(0.18, -0.235, 0.22);
    jadeGrp.rotation.y = -0.58;
    tableGrp.add(jadeGrp);

    jadeGrp.add(piece((b) => {
      pushTortoiseScuteDome(b, 0.24, war, true);
      // Carved Jade Plastron & 4 Tiny Carved Paws with Gold Claws
      setMatClass(2); setDetail(0);
      const jadeCol = war ? 0x4e7e8e : 0x3e8e68;
      b.ball(jadeCol, 0.20, 2, 0, -0.012, 0, 0.92, 0.18, 1.06);
      for (const [px, pz, yaw] of [[0.16, 0.15, 0.4], [-0.16, 0.15, -0.4], [0.15, -0.15, 0.6], [-0.15, -0.15, -0.6]]) {
        b.ball(jadeCol, 0.055, 2, px, -0.010, pz, 1.1, 0.48, 1.25);
        for (let c = -1; c <= 1; c++) {
          const ca = yaw + c * 0.3;
          b.ball(0xf4c85a, 0.011, 1, px + Math.sin(ca) * 0.058, -0.020, pz + Math.cos(ca) * 0.058);
        }
      }
      // Tiny Carved Jade Tail
      pushSweptTube(b, [[0, 0.0, -0.23], [0.04, -0.015, -0.31]], (u) => lerp(0.028, 0.008, u), {
        tubularSegs: 8, radialSegs: 6, color: jadeCol, matClass: 2, detail: 0,
      });
      setMatClass(-1);
    }));

    const jadeHead = new THREE.Group();
    jadeHead.position.set(0, 0.025, 0.26);
    jadeGrp.add(jadeHead);
    jadeHead.add(piece((b) => {
      const jadeCol = war ? 0x5c92a4 : 0x4ca47a;
      setMatClass(2); setDetail(0);
      b.ball(jadeCol, 0.068, 3, 0, 0.01, 0.03, 0.88, 0.78, 1.28);
      setMatClass(-1);
    }));

    /** @type {THREE.Group[]} */
    const jadeEyes = [];
    for (const s of [-1, 1]) {
      const je = piece((b) => {
        b.gball(0xffe28a, 2.15, 0.013, 1, 0, 0, 0);
      }, false);
      je.position.set(s * 0.048, 0.022, 0.068);
      jadeHead.add(je);
      jadeEyes.push(je);
    }

    const applyRelief = (t) => {
      tableGrp.rotation.y = Math.sin(t * 0.22) * 0.14;

      // Keys finish gently rocking to stillness in the first 2.0 seconds after being set down!
      const keySettle = Math.exp(-t * 1.8) * Math.sin(t * 9.0) * 0.08;
      keysGrp.rotation.z = keySettle;

      // At `t = 2.2s`: Service Bell plunger taps crisply once, ringing out 3 golden/cyan sound-wave halos!
      const tapT = t - 2.2;
      const tapPress = tapT > -0.15 && tapT < 0.45 ? Math.exp(-(((tapT - 0.05) / 0.09) ** 2)) : 0;
      bellPlunger.position.y = 0.305 - tapPress * 0.026;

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
          const rad = 0.26 + smooth(u) * 1.45;
          soundHalos[h].position.y = -0.06 + u * 0.22;
          soundHalos[h].scale.set(rad, Math.max(0.01, (1 - u) * 1.2), rad);
        }
      }

      // Broth ripples gently at the bell strike, then settles into calm warmth
      const ringRipple = tapT > 0 ? Math.exp(-tapT * 1.2) * 1.1 : 0;
      broth.update(t, 0, 0, 0.25 + ringRipple);

      const uSteam = (t * 0.18) % 1;
      cupSteam.position.y = 0.06 + uSteam * 0.36;
      cupSteam.scale.setScalar(0.45 + Math.sin(uSteam * Math.PI) * 0.32);

      // After the bell rings (`t = 3.0..7.2s`), the carved jade tortoise tucks its head cozily in & closes its golden eyes,
      // and Line 07's helm visor dims softly to rest!
      const restK = smoother(clamp((t - 3.0) / 4.0, 0, 1));
      jadeHead.position.set(0, lerp(0.028, 0.004, restK), lerp(0.26, 0.185, restK));
      jadeHead.rotation.x = lerp(-0.04, 0.22, restK);

      const blink = 1 - 0.85 * Math.exp(-(((t - 3.8) / 0.16) ** 2));
      const eyeOpen = clamp((1 - smoother(clamp((t - 4.4) / 2.4, 0, 1))) * blink, 0.08, 1);
      for (const je of jadeEyes) {
        je.scale.set(1, eyeOpen, 1);
      }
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
