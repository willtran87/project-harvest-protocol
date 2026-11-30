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
      } else {
        // Clean-Shaded War Twin: 3-Tiered Cryo-Nursery Manifold (`detail: 0`)!
        const baseProf = [
          [0.005, -0.52], [0.62, -0.52], [0.64, -0.45], [0.42, -0.40], [1.18, -0.26], [1.20, -0.19], [0.005, -0.19],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(b, new THREE.LatheGeometry(baseProf, 56), (_x, y) => (y > -0.25 ? 0x3e5068 : 0x1e2836), { matClass: 1, detail: 0 });

        for (let ti = 0; ti < tiers.length; ti++) {
          const tr = tiers[ti];
          setMatClass(1); setDetail(0);
          b.cyl(0x303e52, tr.r * 0.98, tr.r, tr.h * 0.88, 48, 0, tr.y0 + tr.h * 0.46, 0);
          b.torus(0x6c86a6, tr.r * 1.01, 0.020, 0, tr.y0 + tr.h * 0.90, 0, Math.PI / 2, 0, 0, 48);
          for (let f = 0; f < 12; f++) {
            const fa = (f / 12) * TAU;
            b.cbox(0x526884, 0.032, tr.h * 0.78, 0.08, Math.cos(fa) * tr.r * 0.99, tr.y0 + tr.h * 0.46, Math.sin(fa) * tr.r * 0.99, 0.008, 0, -fa, 0);
          }
          setMatClass(-1);
          b.torus(0x72d8ff, tr.r * 0.99, 0.008, 0, tr.y0 + 0.04, 0, Math.PI / 2, 0, 0, 48);

          setMatClass(1); setDetail(0);
          for (let ci = 0; ci < tr.n; ci++) {
            const a = (ci / tr.n) * TAU;
            const cx = Math.cos(a) * tr.cRing;
            const cz = Math.sin(a) * tr.cRing;
            b.cyl(0x647e9e, 0.015, 0.020, 0.13, 10, cx, tr.y0 + tr.h + 0.055, cz);
            b.torus(0x8ea8c6, 0.020, 0.005, cx, tr.y0 + tr.h + 0.02, cz, Math.PI / 2, 0, 0, 12);
          }
          setMatClass(-1);
        }
        setMatClass(2); setDetail(0);
        b.cyl(0x74a6ce, 0.12, 0.14, 0.24, 32, 0, 0.86, 0);
        setMatClass(1);
        b.cyl(0x526884, 0.14, 0.13, 0.04, 32, 0, 0.99, 0);
        setMatClass(-1);
        b.gball(0x72d8ff, 2.25, 0.085, 2, 0, 0.86, 0, 0.9, 1.5, 0.9);
      }
    }));

    /** @type {Array<{ grp: THREE.Group, angle: number }>} */
    const flames = [];
    tiers.forEach((tr) => {
      for (let ci = 0; ci < tr.n; ci++) {
        const a = (ci / tr.n) * TAU;
        const fx = Math.cos(a) * tr.cRing;
        const fy = tr.y0 + tr.h + 0.155;
        const fz = Math.sin(a) * tr.cRing;
        const fg = piece((b) => {
          const cOuter = war ? 0xff78dc : 0xffad38;
          const cCore = war ? 0xffeafa : 0xffffe4;
          pushSweptTube(
            b,
            [[0, -0.008, 0], [0, 0.026, 0], [0, 0.068, 0]],
            (u) => (0.006 + Math.sin(Math.pow(u, 0.65) * Math.PI) * 0.022) * (1 - u * 0.45),
            { tubularSegs: 12, radialSegs: 8, color: cOuter, glow: 2.05 }
          );
          b.gball(cCore, 2.55, 0.013, 1, 0, 0.016, 0, 0.72, 1.45, 0.72);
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
        b.gball(war ? 0xffa8ef : 0xfff0a6, 2.45, 0.011, 1);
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
        const tx = -Math.sin(F.angle);
        const tz = Math.cos(F.angle);
        const flicker = 0.93 + 0.09 * Math.sin(t * 9.2 + i * 1.7);
        const sc = lerp(1.0, 0.36, dip) * flicker + Math.abs(help) * 0.24;
        F.grp.scale.set(sc * 0.92, sc * 1.12, sc * 0.92);
        F.grp.rotation.set(tz * help + Math.sin(t * 5.0 + i) * 0.07, 0, -tx * help + Math.cos(t * 4.5 + i) * 0.07);
      }

      for (let s = 0; s < sparks.length; s++) {
        const ti = s % 3;
        const side = s < 3 ? 1 : -1;
        const tr = tiers[ti];
        const u = (t * 1.8 + s * 0.31) % 1;
        const aCur = draftAng + side * lerp(0.36, 0.02, u);
        const fy = tr.y0 + tr.h + 0.185 + Math.sin(u * Math.PI) * 0.045;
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
        setMatClass(-1);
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
      // War Twin: Armored 6-Wheeled Nursery Convoy Hauler Shielding 41 Synchronized Glowing Cradles!
      vesselGrp.add(piece((b) => {
        // Sloped Armored Convoy Chassis & Cab Prow (`detail: 0` clean cel ramps!)
        const cabGeo = new THREE.BoxGeometry(1.06, 0.44, 2.28, 16, 10, 28);
        const cp = cabGeo.attributes.position;
        for (let i = 0; i < cp.count; i++) {
          let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
          if (z > 0.52 && y > -0.05) y -= (z - 0.52) * 0.36;
          if (y > 0.05 && Math.abs(z) < 0.58 && Math.abs(x) < 0.42) y = 0.02;
          cp.setXYZ(i, x * (y > 0.08 ? 0.88 : 1.0), y - 0.14, z);
        }
        pushPaintedGeo(b, cabGeo, (x, y, z) => {
          if (z > 0.72 && y > -0.08 && Math.abs(x) < 0.32) return 0x182434;
          return y > 0.02 ? 0x566e8c : 0x2e3c4e;
        }, { matClass: 1, detail: 0 });

        // Twin Warm Convoy Headlights + Cab Visor Bar
        b.gbox(0x72d8ff, 2.05, 0.52, 0.035, 0.035, 0, -0.02, 0.88, -0.35, 0, 0);
        for (const s of [-1, 1]) {
          b.gball(0xffd278, 2.35, 0.055, 2, s * 0.36, -0.22, 1.14);
          setMatClass(1); setDetail(0);
          b.cbox(0x3e5068, 0.14, 0.18, 2.08, s * 0.56, -0.22, -0.04, 0.025);
          setMatClass(-1);
        }

        // Protective Arched Rib-Cage Canopy shielding the open Nursery Bay!
        for (const rz of [-0.52, -0.18, 0.16, 0.46]) {
          pushSweptTube(
            b,
            [[-0.48, 0.04, rz], [-0.36, 0.34, rz], [0, 0.40, rz], [0.36, 0.34, rz], [0.48, 0.04, rz]],
            () => 0.032,
            { tubularSegs: 20, radialSegs: 8, squareness: 0.22, color: 0x647e9e, matClass: 1, detail: 0 }
          );
        }
      }));

      // 41 Linked Pulsing Nursery Capsules inside the Hauler's Protected Bay!
      nurseryCore = piece((b) => {
        for (let i = 0; i < 41; i++) {
          const row = Math.floor(i / 7);
          const col = i % 7;
          const px = (col - 3) * 0.11;
          const pz = -0.52 + row * 0.19;
          b.gball(i % 3 === 0 ? 0xffd284 : 0xff78dc, 2.15, 0.038, 1, px, 0.02 + Math.sin(col) * 0.015, pz, 0.9, 1.25, 1.25);
        }
      }, false);
      vesselGrp.add(nurseryCore);

      // 6 Articulated Rotating Treaded Bogie Wheels!
      for (const s of [-1, 1]) {
        for (const wz of [-0.74, 0.0, 0.74]) {
          const wg = new THREE.Group();
          wg.position.set(s * 0.58, -0.32, wz);
          wg.add(piece((b) => {
            setMatClass(9); setDetail(0);
            b.cyl(0x1c222c, 0.20, 0.20, 0.14, 24, 0, 0, 0, 0, 0, Math.PI / 2);
            setMatClass(1);
            b.cyl(0x5c7492, 0.11, 0.11, 0.15, 18, 0, 0, 0, 0, 0, Math.PI / 2);
            for (let lug = 0; lug < 8; lug++) {
              const la = (lug / 8) * TAU;
              b.cbox(0x2a3444, 0.145, 0.032, 0.045, 0, Math.cos(la) * 0.195, Math.sin(la) * 0.195, 0.006, la, 0, 0);
            }
            setMatClass(-1);
            b.gball(0x72d8ff, 1.9, 0.024, 1, s * 0.08, 0, 0);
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
  const skinMain = war ? 0xe0b4d0 : 0xf2c862;
  const skinHi = war ? 0xf6e6f0 : 0xfceca8;
  const gillBase = war ? 0xd84ab2 : 0x349222;
  const gillTip = war ? 0xffcdf4 : 0xb2f072;

  headWrap.add(piece((b) => {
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
      if (!war && z > 0.08 && y < 0.02 && y > -0.08 && Math.abs(Math.abs(x) - 0.19) < 0.065) {
        return lerpHex(skinMain, 0xf28882, 0.58);
      }
      const freckle = !war && y > 0.06 && Math.sin(x * 65) * Math.cos(z * 65) > 0.68 ? 0.35 : 0;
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
        { tubularSegs: 14, radialSegs: 6, color: war ? 0x5c2850 : 0x42200e, matClass: 2, detail: 0 }
      );
      b.ball(war ? 0xc898bc : 0xd89e38, 0.011, 1, s * 0.045, 0.018, 0.232);
    }
    pushSweptTube(
      b,
      [[-0.075, -0.025, 0.222], [0, -0.042, 0.238], [0.075, -0.025, 0.222]],
      () => 0.0055,
      { tubularSegs: 14, radialSegs: 6, color: war ? 0x5c2850 : 0x42200e, matClass: 2, detail: 0 }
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
            glow: war ? 1.75 : 0,
            matClass: 6,
            detail: 0,
          }
        );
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
      } else {
        pushThickShell(b, {
          uSegs: 64,
          vSegs: 20,
          pointFn: (u, v, isInner) => {
            const a = u * TAU;
            const rBase = (0.86 + v * 0.34) + (isInner ? -0.08 : 0);
            return [Math.cos(a) * rBase, -0.42 + v * 0.34 + (isInner ? 0.04 * (1 - v) : 0), Math.sin(a) * rBase];
          },
          colorFn: (_x, _y, _z, isInner, v) => (v > 0.90 ? 0x6c86a6 : isInner ? 0x1c2634 : 0x2e3c50),
          matClass: 1,
        });

        const foilGeo = new THREE.SphereGeometry(0.88, 48, 24);
        const fp = foilGeo.attributes.position;
        for (let i = 0; i < fp.count; i++) {
          const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i);
          const crinkle = Math.sin(x * 16 + z * 12) * Math.cos(z * 17 - x * 11) * 0.020;
          fp.setXYZ(i, x * 1.04, -0.22 + y * 0.18 + crinkle, z * 0.96);
        }
        pushPaintedGeo(b, foilGeo, (x, _y, z) => lerpHex(0x3a3048, 0xb88836, smoother(clamp((Math.sin(x * 14) * Math.cos(z * 14) - 0.1) / 0.4, 0, 1))), { matClass: 2, detail: 0 });

        for (let p = 0; p < 8; p++) {
          const a = (p / 8) * TAU;
          b.gbox(p % 2 ? 0xff78dc : 0x72d8ff, 1.95, 0.12, 0.022, 0.028, Math.cos(a) * 1.16, -0.06, Math.sin(a) * 1.16, 0, -a + Math.PI / 2, 0);
        }
      }
    }));

    /** @type {Array<{ grp: THREE.Group, headWrap: THREE.Group, gills: Array<{ grp: THREE.Group, side: number, idx: number }>, bodyTube: ReturnType<typeof createDeformableTube> }>} */
    const babies = [];
    const skinMain = war ? 0xe0b4d0 : 0xf2c862;
    const skinBelly = war ? 0xf6e6f0 : 0xfceca8;

    for (const s of [-1, 1]) {
      const bg = new THREE.Group();
      bg.position.set(s * 0.26, -0.08, s * 0.08);
      bg.rotation.y = s > 0 ? 0.36 : Math.PI + 0.36;
      nestGrp.add(bg);

      const bodyTube = createDeformableTube(mat, {
        tubularSegs: 40,
        radialSegs: 18,
        radiusFn: (u) => (0.155 + Math.sin(u * Math.PI * 0.55) * 0.032) * (1 - u * 0.72),
        colorFn: (u, ang) => {
          if (Math.sin(ang) < -0.2) return skinBelly;
          const dot = !war && Math.sin(u * 38) * Math.cos(ang * 5) > 0.55 ? 0.35 : 0;
          return lerpHex(lerpHex(skinMain, skinBelly, u * 0.3), 0xc88224, dot);
        },
        matClass: 6,
        detail: 0,
      });
      bg.add(bodyTube.mesh);
      disposables.push(bodyTube.geo);

      const { headWrap, gills } = buildSculptedHatchlingHead(piece, war);
      headWrap.position.set(0.05, 0.09, 0.30);
      bg.add(headWrap);

      bg.add(piece((b) => {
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
