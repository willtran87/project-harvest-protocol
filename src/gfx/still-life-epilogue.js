// @ts-check
// Epilogue Bookend ('epilogue' — after Course 10, mirror-inversion of Chapter 0):
//   1. 'unhooking_silk':    41-pin Chorus Reliquary Loom unhooking live catenary silk into 3D 18-ray dandelion pappus seeds
//   2. 'morning_toast':     Stamped canteen tray -> hand-painted stoneware plate, linen napkin, brioche, melting butter & live pouring tea
//   3. 'sleeping_newt_cup': Full Chapter-0-anatomy 64x40 breathing Noodle Newt curled around a steaming teacup as its eyes close
import * as THREE from 'three';
import { Builder, setSoft, setMatClass, setDetail } from './build.js';
import { Theme } from '../core/theme.js';
import { clamp, lerp } from '../core/util.js';
import {
  pushSweptTube,
  pushPaintedGeo,
  lerpHex,
  smoother,
  addGourmetRamenBowl,
  addGourmetRamenToppings,
  addCloudSteamPlume,
} from './still-life-sculpt.js';
import {
  studioCleanMat,
  pushCuppedPetal,
  pushDandelionSeed,
  createLiveLiquidSurface,
  createDeformableTube,
} from './still-life-kit.js';
import { buildEmbeddedMacroEye, addHighDetailNewtHead } from './still-life-head.js';

const TAU = Math.PI * 2;
const _c = new THREE.Color();

/**
 * Scene 1 of 'epilogue': 41-Pin Chorus Reliquary Loom Unhooking Live Catenary Silk into 3D Dandelion Seeds ('unhooking_silk')
 * @param {0 | 1} [layerOverride]
 */
export function buildUnhookingSilkPiece(layerOverride) {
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
    b.ao = war ? 0.18 : 0.10;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 0.95 : 1.32);

    const stage = new THREE.Group();
    stage.rotation.set(0.32, 0, -0.10);
    root.add(stage);

    const loomGrp = new THREE.Group();
    loomGrp.position.y = -0.32;
    stage.add(loomGrp);

    // 1. Hero Central Sculpture: Stepped 41-Pin Porcelain/Brass Loom Ring (Market) / Clean Neural Manifold Crown (War)!
    loomGrp.add(piece((b) => {
      const ringProf = [
        [0.82, -0.10], [1.09, -0.10], [1.13, -0.03], [1.09, 0.055], [0.96, 0.085], [0.84, 0.03], [0.82, -0.10],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const rGeo = new THREE.LatheGeometry(ringProf, 80);
      pushPaintedGeo(b, rGeo, (x, y, z) => {
        const a = Math.atan2(z, x);
        if (war) {
          if (y > 0.055) return 0x8ea8c6;
          return y > 0.01 ? (Math.sin(a * 41) > 0.45 ? 0x607896 : 0x44566e) : 0x263140;
        }
        return y > 0.048 ? 0xeac062 : (Math.sin(a * 24) > 0.3 ? 0xfcf6ea : 0xeee2cc);
      }, { matClass: war ? 1 : 2, detail: 0 });

      // Central Cradle Pedestal Chalice + 6 Double-Filigree Arched Ribs
      const hubProf = [
        [0.002, -0.16], [0.32, -0.16], [0.25, -0.04], [0.18, 0.06], [0.24, 0.12], [0.002, 0.08],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      pushPaintedGeo(
        b,
        new THREE.LatheGeometry(hubProf, 56),
        (_x, y) => (war ? (y > 0.05 ? 0x68809c : 0x2c3848) : (y > 0.05 ? 0xeac062 : 0xf9f2e4)),
        { matClass: war ? 1 : 2, detail: 0 }
      );

      for (let sp = 0; sp < 6; sp++) {
        const sa = (sp / 6) * TAU;
        const cx = Math.cos(sa), cz = Math.sin(sa);
        pushSweptTube(
          b,
          [
            [cx * 0.22, -0.03, cz * 0.22],
            [cx * 0.54, -0.11, cz * 0.54],
            [cx * 0.85, -0.02, cz * 0.85],
          ],
          (u) => 0.020 + Math.sin(u * Math.PI) * 0.006,
          { tubularSegs: 20, radialSegs: 10, squareness: 0.18, color: war ? 0x4c607a : 0xdba84c, matClass: war ? 1 : 2, detail: 0 }
        );
        // Delicate cradling lotus petal / armor calyx around the central pearl!
        pushCuppedPetal(b, {
          length: 0.26, width: 0.12, cup: 0.03, curl: 0.04,
          baseColor: war ? 0x36465c : 0xf6ebd4,
          tipColor: war ? 0x7c96b4 : 0xf0c868,
          pos: [cx * 0.18, 0.06, cz * 0.18],
          rotY: -sa + Math.PI / 2,
          pitch: 0.72,
          matClass: war ? 1 : 2,
          detail: 0,
        });
      }

      // 41 Individual Socket Pins around the ring (one for each of the 41 hatchlings!)
      setMatClass(war ? 1 : 2); setDetail(0);
      for (let p = 0; p < 41; p++) {
        const pa = (p / 41) * TAU;
        b.cyl(war ? 0x90aac8 : 0xf4cc6a, 0.012, 0.016, 0.068, 10, Math.cos(pa) * 0.98, 0.105, Math.sin(pa) * 0.98);
      }
      setMatClass(-1);
    }));

    // Breathing Central Nursery Pearl (pulses gently as its 16 filaments unhook!)
    const pearlGrp = new THREE.Group();
    pearlGrp.position.set(0, 0.17, 0);
    pearlGrp.add(piece((b) => {
      b.gball(war ? 0xffa6e8 : 0xffeaa8, 2.15, 0.135, 3, 0, 0, 0);
      b.gball(0xffffff, 2.45, 0.058, 2, 0, 0.01, 0);
    }, false));
    loomGrp.add(pearlGrp);

    // 16 Hinged Perimeter Latch Clasps + 16 Live Catenary-Slackening Silk Filaments (`createDeformableTube`)!
    /** @type {Array<{ clasp: THREE.Group, strand: ReturnType<typeof createDeformableTube>, ang: number, delay: number }>} */
    const silkUnits = [];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * TAU;
      const clasp = new THREE.Group();
      clasp.position.set(Math.cos(ang) * 0.98, 0.115, Math.sin(ang) * 0.98);
      clasp.rotation.y = -ang;
      clasp.add(piece((b) => {
        setMatClass(war ? 1 : 2); setDetail(0);
        b.cbox(war ? 0x6c84a2 : 0xe6b658, 0.088, 0.032, 0.038, 0.032, 0.015, 0, 0.008);
        setMatClass(-1);
        b.gball(war ? 0xff78dc : 0xffe69c, 1.90, 0.018, 1, -0.01, 0.02, 0);
      }));
      loomGrp.add(clasp);

      const strand = createDeformableTube(mat, {
        tubularSegs: 24,
        radialSegs: 6,
        radiusFn: (u) => lerp(0.011, 0.0045, u),
        colorFn: (u) => (war ? lerpHex(0xff78dc, 0xffe69e, u) : lerpHex(0xf6ca68, 0xfff8dc, u)),
        glow: 1.90,
      });
      loomGrp.add(strand.mesh);
      disposables.push(strand.geo);
      silkUnits.push({ clasp, strand, ang, delay: (i % 8) * 0.28 });
    }

    // 2. 18 True 3D Botanical Dandelion Pappus Umbrella Seeds (`pushDandelionSeed`) blooming & floating upward!
    /** @type {Array<{ grp: THREE.Group, x0: number, z0: number, delay: number, spd: number, ph: number }>} */
    const pappusSeeds = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + 0.15;
      const r = 0.24 + (i % 3) * 0.30;
      const sc = 0.86 + (i % 3) * 0.18;
      const sg = piece((b) => {
        pushDandelionSeed(b, 0, 0, 0, sc, war && i % 4 === 0);
      }, false);
      stage.add(sg);
      pappusSeeds.push({
        grp: sg,
        x0: Math.cos(a) * r,
        z0: Math.sin(a) * r * 0.85,
        delay: 1.3 + (i % 6) * 0.36,
        spd: 0.20 + (i % 4) * 0.045,
        ph: i * 1.3,
      });
    }

    const applyUnhook = (t) => {
      loomGrp.rotation.y = -0.15 + t * 0.09;
      pearlGrp.scale.setScalar(1 + Math.sin(t * 2.1) * 0.055);
      pearlGrp.position.y = 0.17 + Math.sin(t * 1.4) * 0.012;

      for (let i = 0; i < silkUnits.length; i++) {
        const su = silkUnits[i];
        const uk = smoother(clamp((t - 1.1 - su.delay) / 4.2, 0, 1));
        const ca = Math.cos(su.ang), sa = Math.sin(su.ang);

        su.clasp.rotation.z = -uk * 0.96;

        const breeze = Math.sin(t * 1.6 + i * 0.7) * 0.04 * uk;
        const rInner = lerp(0.14, 0.62, uk) + breeze;
        const yInner = lerp(0.17, 0.70 + (i % 3) * 0.14, Math.pow(uk, 1.3));
        const sag = Math.sin(uk * Math.PI) * 0.16;
        su.strand.updatePoints([
          [ca * 0.96, 0.12, sa * 0.96],
          [ca * lerp(0.68, 0.88, uk), lerp(0.14, 0.26, uk) - sag, sa * lerp(0.68, 0.88, uk)],
          [ca * lerp(0.40, 0.76, uk) - sa * breeze, lerp(0.16, 0.48, uk) - sag * 0.6, sa * lerp(0.40, 0.76, uk) + ca * breeze],
          [ca * rInner - sa * breeze * 1.4, yInner, sa * rInner + ca * breeze * 1.4],
        ]);
      }

      for (let i = 0; i < pappusSeeds.length; i++) {
        const ps = pappusSeeds[i];
        const age = Math.max(0, t - ps.delay);
        const vis = smoother(clamp(age / 1.4, 0, 1));
        ps.grp.visible = vis > 0.01;
        if (ps.grp.visible) {
          const cycle = (age * ps.spd) % 1.95;
          const fadeTop = smoother(clamp((1.95 - cycle) / 0.45, 0, 1));
          ps.grp.position.set(
            ps.x0 + Math.sin(t * 0.85 + ps.ph) * 0.13 + cycle * 0.08 * Math.cos(ps.ph),
            -0.22 + cycle * 0.95,
            ps.z0 + Math.cos(t * 0.75 + ps.ph) * 0.11
          );
          ps.grp.rotation.set(
            Math.sin(t * 0.9 + ps.ph) * 0.20,
            t * 0.35 + ps.ph,
            Math.cos(t * 0.8 + ps.ph) * 0.20
          );
          ps.grp.scale.setScalar(vis * fadeTop);
        }
      }
    };

    applyUnhook(0);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applyUnhook(t); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}

/**
 * Helper: Push a 40x40 vertex-sculpted fluted Brioche Toast Slice (`detail: 0` for clean cel-shaded golden crumb & glossy egg-wash crust!)
 * @param {import('./build.js').Builder} b
 * @param {number} tx
 * @param {number} ty
 * @param {number} tz
 * @param {number} rx
 * @param {number} ry
 * @param {boolean} war
 */
function addSculptedBriocheSlice(b, tx, ty, tz, rx, ry, war) {
  const geo = new THREE.BoxGeometry(0.68, 0.118, 0.64, 40, 8, 40);
  const gp = geo.attributes.position;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0));
  const qInv = q.clone().invert();
  const v = new THREE.Vector3();

  for (let i = 0; i < gp.count; i++) {
    let x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i);
    const ux = x / 0.34, uz = z / 0.32;
    if (!war) {
      const waist = Math.exp(-(((uz + 0.18) / 0.22) ** 2)) * -0.075;
      const crown = uz < -0.20 ? Math.cos(ux * Math.PI * 0.85) * 0.088 * clamp((-uz - 0.20) / 0.8, 0, 1) : 0;
      const roundBot = uz > 0.2 ? -(ux * ux) * 0.042 : 0;
      x *= (1 + waist * 1.3);
      z += crown + roundBot;
    }
    const crumbTex = Math.abs(y) > 0.046 ? Math.sin(x * 58 + z * 53) * Math.cos(z * 64 - x * 47) * 0.0042 : 0;
    v.set(x, y + crumbTex, z).applyQuaternion(q);
    gp.setXYZ(i, v.x + tx, v.y + ty, v.z + tz);
  }

  pushPaintedGeo(b, geo, (px, py, pz, _nx, ny) => {
    v.set(px - tx, py - ty, pz - tz).applyQuaternion(qInv);
    if (war) {
      const score = Math.abs(v.z + 0.09) < 0.018 || Math.abs(v.z - 0.09) < 0.018;
      return Math.abs(ny) < 0.55 ? 0x6c5a42 : score ? 0x62523c : 0x928064;
    }
    const edgeDist = Math.max(Math.abs(v.x) / 0.32, Math.abs(v.z) / 0.32);
    if (Math.abs(v.y) < 0.049 || edgeDist > 0.88) {
      return v.z < -0.14 ? 0x8e4212 : 0xb8621e;
    }
    const cell = Math.sin(v.x * 74 + v.z * 68) * Math.cos(v.z * 79 - v.x * 61);
    const toast = clamp(0.42 - Math.hypot(v.x, v.z) * 0.88, 0, 0.42);
    const base = lerpHex(0xfae296, 0xd88c2e, toast);
    return cell > 0.58 ? lerpHex(base, 0xc07422, 0.34) : base;
  }, { matClass: 5, detail: 0 });
}

/**
 * Helper: Hand-painted Scalloped Bone-China Teacup (or Clean Brushed-Steel Canteen Mug in War) + Live Rippling Tea!
 * @param {(fn: (b: Builder) => void, shadow?: boolean) => THREE.Group} piece
 * @param {THREE.Material} mat
 * @param {Array<{ dispose: () => void }>} disposables
 * @param {boolean} war
 * @param {boolean} withSaucer
 */
function buildArtisanalTeacup(piece, mat, disposables, war, withSaucer = true) {
  const cupWrap = new THREE.Group();
  cupWrap.add(piece((b) => {
    if (!war) {
      if (withSaucer) {
        const saucProf = [
          [0.002, -0.15], [0.22, -0.15], [0.43, -0.09], [0.46, -0.07], [0.43, -0.058], [0.20, -0.12], [0.002, -0.12],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(b, new THREE.LatheGeometry(saucProf, 64), (x, _y, z) => {
          const r = Math.hypot(x, z);
          if (r > 0.43) return 0xe8be62;
          return r > 0.35 && Math.sin(Math.atan2(z, x) * 18) > 0.32 ? 0x345cb8 : 0xfcf8f0;
        }, { matClass: 2, detail: 0 });
      } else {
        // Clean Sculpted Woven Bamboo Coaster under the Noodle Newt's cup (`detail: 0`)!
        setMatClass(6); setDetail(0);
        b.cyl(0xd4a862, 0.34, 0.33, 0.032, 48, 0, -0.13, 0);
        b.torus(0xa87a38, 0.335, 0.015, 0, -0.115, 0, Math.PI / 2, 0, 0, 48);
        setMatClass(-1);
      }

      const cupProf = [
        [0.002, -0.12], [0.16, -0.12], [0.18, -0.09], [0.25, 0.02], [0.295, 0.19],
        [0.285, 0.205], [0.270, 0.19], [0.21, -0.05], [0.002, -0.08],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const cupGeo = new THREE.LatheGeometry(cupProf, 64);
      pushPaintedGeo(b, cupGeo, (x, y, z, nx, _ny, nz) => {
        const outer = (nx * x + nz * z) > 0;
        if (y > 0.192) return 0xeac062;
        if (outer && y > 0.01 && y < 0.14) {
          const a = Math.atan2(z, x);
          const flower = Math.hypot(((a % (TAU / 5) + TAU / 5) % (TAU / 5)) - TAU / 10, (y - 0.075) * 2.2);
          if (flower < 0.12) return flower < 0.04 ? 0xe8be62 : 0x2e56b8;
        }
        return outer ? 0xfcf8f0 : 0xf6efe2;
      }, { matClass: 2, detail: 0 });

      pushSweptTube(
        b,
        [[0.26, 0.15, 0], [0.39, 0.14, 0], [0.38, 0.01, 0], [0.22, -0.04, 0]],
        () => 0.018,
        { tubularSegs: 22, radialSegs: 10, color: 0xfcf8f0, matClass: 2, detail: 0 }
      );
    } else {
      // Clean-Shaded Brushed-Tin Canteen Mug (`detail: 0`)
      const mugProf = [
        [0.002, -0.12], [0.25, -0.12], [0.26, 0.19], [0.275, 0.205], [0.24, 0.205], [0.235, -0.08], [0.002, -0.08],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      pushPaintedGeo(
        b,
        new THREE.LatheGeometry(mugProf, 56),
        (x, y, z, nx, _ny, nz) => {
          if (y > 0.19) return 0x8ea8c6;
          return (nx * x + nz * z) > 0 ? 0x566c88 : 0x263140;
        },
        { matClass: 1, detail: 0 }
      );
      pushSweptTube(
        b,
        [[0.255, 0.15, 0], [0.385, 0.14, 0], [0.385, -0.03, 0], [0.255, -0.05, 0]],
        () => 0.019,
        { tubularSegs: 18, radialSegs: 8, squareness: 0.25, color: 0x6c84a2, matClass: 1, detail: 0 }
      );
    }
  }));

  const tea = createLiveLiquidSurface(mat, {
    radius: war ? 0.234 : 0.262,
    y: 0.145,
    centerHex: war ? 0xc26e22 : 0xe4801e,
    edgeHex: war ? 0x703610 : 0x9c420e,
    meniscusHex: 0xffe49e,
    crestHex: 0xfff0be,
    amp: 0.0055,
  });
  cupWrap.add(tea.mesh);
  disposables.push(tea.geo);

  return { cupWrap, tea };
}

/**
 * Scene 2 of 'epilogue': Stamped Canteen Tray -> Stoneware Plate, Linen Napkin, Brioche, Melting Butter & Live Pouring Tea ('morning_toast')
 * @param {0 | 1} [layerOverride]
 */
export function buildMorningToastPiece(layerOverride) {
  const prevIdx = Theme.idx, prevName = Theme.name;
  const war = (layerOverride ?? Theme.idx) === 1;
  Theme.idx = war ? 1 : 0;
  Theme.name = war ? 'horror' : 'cozy';

  const mat = studioCleanMat(war, { rim: 0.21 });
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
    setSoft(war ? 0.95 : 1.34);

    const stage = new THREE.Group();
    stage.rotation.set(0.24, 0, -0.08);
    root.add(stage);

    const spinGrp = new THREE.Group();
    spinGrp.position.y = -0.18;
    stage.add(spinGrp);

    spinGrp.add(piece((b) => {
      if (!war) {
        // Folded Cream Linen Breakfast Napkin with Royal-Blue Woven Bistro Stripe tucked beneath left plate rim!
        const napGeo = new THREE.BoxGeometry(0.92, 0.028, 1.18, 24, 2, 28);
        const np = napGeo.attributes.position;
        for (let i = 0; i < np.count; i++) {
          const x = np.getX(i), y = np.getY(i), z = np.getZ(i);
          const wave = Math.sin(z * 7.5 + x * 4.0) * 0.006;
          np.setXYZ(i - 0, x - 0.62, y - 0.195 + wave, z + 0.08);
        }
        napGeo.rotateY(0.18);
        pushPaintedGeo(b, napGeo, (x, _y, z) => {
          const stripe = Math.abs(x + 0.96) < 0.032 || Math.abs(z - 0.56) < 0.032;
          return stripe ? 0x365cb8 : 0xf6efe0;
        }, { matClass: 4, detail: 0 });

        // 80-Seg Hand-Painted Cobalt-and-Gold Stoneware Breakfast Plate (`detail: 0`)
        const plateProf = [
          [0.002, -0.18], [0.78, -0.18], [1.08, -0.10], [1.16, -0.068], [1.12, -0.054], [0.78, -0.13], [0.002, -0.14],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(b, new THREE.LatheGeometry(plateProf, 80), (x, _y, z) => {
          const r = Math.hypot(x, z);
          const a = Math.atan2(z, x);
          if (r > 1.11) return 0xdca448;
          if (r > 0.94 && r < 1.07) {
            const leaf = Math.sin(a * 16) * 0.03;
            if (Math.abs(r - (1.01 + leaf)) < 0.018) return 0x3258b4;
          }
          return r < 0.78 ? 0xfaf4e6 : 0xfcf8ef;
        }, { matClass: 2, detail: 0 });
      } else {
        // Clean-Shaded Stamped Brushed-Steel Mess Tray (`detail: 0`, zero plaid shader bands!)
        const trayGeo = new THREE.BoxGeometry(2.18, 0.085, 1.40, 44, 4, 30);
        const tp = trayGeo.attributes.position;
        for (let i = 0; i < tp.count; i++) {
          const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i);
          let dip = 0;
          if (y > 0) {
            const inMain = Math.abs(x + 0.36) < 0.58 && Math.abs(z) < 0.52;
            const inCup = Math.hypot(x - 0.66, z + 0.12) < 0.38;
            const inSide = Math.abs(x - 0.62) < 0.32 && z > 0.24 && z < 0.56;
            if (inMain || inCup || inSide) dip = -0.044;
          }
          tp.setXYZ(i, x + 0.16, y - 0.14 + dip, z);
        }
        pushPaintedGeo(b, trayGeo, (x, y, z) => {
          const rim = Math.abs(x - 0.16) > 1.02 || Math.abs(z) > 0.64;
          return rim ? 0x809ab8 : y > -0.115 ? 0x627a96 : 0x3a495e;
        }, { matClass: 1, detail: 0 });

        // Peaceful Unlatched Operator Dog-Tags & Beaded Ball-Chain resting in the side tray well!
        setMatClass(1); setDetail(0);
        b.rbox(0xa4bcd6, 0.17, 0.014, 0.098, 0.68, -0.155, 0.38, 0.02, 0, 0.34, 0);
        b.rbox(0x8ea6c2, 0.17, 0.014, 0.098, 0.73, -0.145, 0.43, 0.02, 0, 0.08, 0);
        pushSweptTube(
          b,
          [[0.58, -0.155, 0.36], [0.52, -0.158, 0.45], [0.64, -0.156, 0.51], [0.76, -0.155, 0.46]],
          () => 0.006,
          { tubularSegs: 20, radialSegs: 6, color: 0xb8cee4, matClass: 1, detail: 0 }
        );
        setMatClass(-1);
      }

      // Two Thick Sculpted Fluted Brioche Toast Slices
      addSculptedBriocheSlice(b, -0.24, -0.065, 0.12, 0.0, 0.22, war);
      addSculptedBriocheSlice(b, 0.04, 0.035, -0.04, 0.11, -0.24, war);

      if (!war) {
        // Olive-Wood & Brushed-Silver Butter Spreader + Fresh Halved Strawberry Garnish on the Plate!
        pushSweptTube(b, [[-0.78, -0.068, 0.48], [-0.52, -0.078, 0.62]], (u) => lerp(0.026, 0.020, u), {
          tubularSegs: 12, radialSegs: 10, color: 0x9c5c2c, matClass: 6, detail: 0,
        });
        setMatClass(1); setDetail(0);
        b.rbox(0xe2eaf2, 0.28, 0.009, 0.056, -0.34, -0.084, 0.71, 0.012, 0, -0.48, 0);
        // Ripe Strawberry with Calyx Leaves beside the toast
        setMatClass(6); setDetail(0);
        b.ball(0xdc2828, 0.082, 2, -0.62, -0.085, -0.22, 1.0, 0.88, 1.28);
        for (let lf = 0; lf < 5; lf++) {
          const la = (lf / 5) * TAU;
          pushCuppedPetal(b, {
            length: 0.065, width: 0.034, cup: 0.008, curl: 0.01,
            baseColor: 0x2e7e22, tipColor: 0x7ad854,
            pos: [-0.62, -0.04, -0.29], rotY: la, pitch: 1.25, uSegs: 6, vSegs: 6,
          });
        }
        setMatClass(-1);
      }
    }));

    const { cupWrap, tea } = buildArtisanalTeacup(piece, mat, disposables, war, true);
    cupWrap.position.set(0.92, -0.03, -0.14);
    spinGrp.add(cupWrap);

    // Scored Salted Honey-Butter Pat + Spreading Scalloped Melted Butter Glaze!
    const butterPat = new THREE.Group();
    butterPat.position.set(0.04, 0.105, -0.04);
    butterPat.rotation.set(0.11, 0.28, 0);
    spinGrp.add(butterPat);
    butterPat.add(piece((b) => {
      const bGeo = new THREE.BoxGeometry(0.19, 0.058, 0.19, 16, 6, 16);
      const bp = bGeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
        const ridge = y > 0 ? Math.sin(x * 65) * 0.004 : 0;
        bp.setXYZ(i, x, y + ridge, z);
      }
      pushPaintedGeo(b, bGeo, (_x, y) => (war ? 0xdcbe70 : lerpHex(0xf8d864, 0xfff6bc, clamp((y + 0.03) / 0.06, 0, 1))), { matClass: 6, detail: 0 });
    }));

    const butterPool = new THREE.Group();
    butterPool.position.set(0.04, 0.097, -0.04);
    butterPool.rotation.set(0.11, 0, 0);
    spinGrp.add(butterPool);
    butterPool.add(piece((b) => {
      const pGeo = new THREE.CylinderGeometry(0.24, 0.25, 0.012, 40);
      const pp = pGeo.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const x = pp.getX(i), z = pp.getZ(i);
        const lobe = 1 + 0.18 * Math.sin(Math.atan2(z, x) * 5 + 0.6);
        pp.setXYZ(i, x * lobe, pp.getY(i), z * lobe);
      }
      pushPaintedGeo(b, pGeo, () => 0xffd858, { glow: 1.32 });
    }, false));

    // Fluted Porcelain Teapot / Clean Canteen Kettle with Gentle Pouring Tilt & Live Fluid Stream!
    const potGrp = new THREE.Group();
    potGrp.position.set(1.42, 0.74, -0.14);
    potGrp.rotation.z = 0.54;
    spinGrp.add(potGrp);
    potGrp.add(piece((b) => {
      const col = war ? 0x5c728e : 0xfcf8f0;
      const potProf = [
        [0.002, -0.26], [0.20, -0.26], [0.31, -0.08], [0.30, 0.12], [0.20, 0.23], [0.22, 0.25], [0.002, 0.24],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const pGeo = new THREE.LatheGeometry(potProf, 64);
      const pp = pGeo.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const x = pp.getX(i), z = pp.getZ(i);
        const flute = !war ? 1 + 0.026 * Math.cos(Math.atan2(z, x) * 16) : 1;
        pp.setXYZ(i, x * flute, pp.getY(i), z * flute);
      }
      pushPaintedGeo(b, pGeo, (x, y, z) => {
        if (!war && Math.abs(y - 0.24) < 0.018) return 0xeac062;
        if (!war && Math.abs(y - 0.02) < 0.06) {
          const a = Math.atan2(z, x);
          if (Math.hypot(((a % (TAU / 6) + TAU / 6) % (TAU / 6)) - TAU / 12, (y - 0.02) * 2.4) < 0.09) return 0x3258b4;
        }
        return col;
      }, { matClass: war ? 1 : 2, detail: 0 });

      setMatClass(war ? 1 : 2); setDetail(0);
      b.ball(war ? 0x849eb8 : 0xeac062, 0.052, 2, 0, 0.29, 0);
      setMatClass(-1);
      pushSweptTube(b, [[-0.22, -0.02, 0], [-0.39, 0.12, 0], [-0.50, 0.19, 0]], (u) => lerp(0.062, 0.022, u), {
        tubularSegs: 20, radialSegs: 12, color: col, matClass: war ? 1 : 2, detail: 0,
      });
      pushSweptTube(b, [[0.20, 0.18, 0], [0.40, 0.16, 0], [0.39, -0.10, 0], [0.22, -0.16, 0]], () => 0.024, {
        tubularSegs: 22, radialSegs: 10, color: col, matClass: war ? 1 : 2, detail: 0,
      });
    }));

    const teaStream = createDeformableTube(mat, {
      tubularSegs: 24,
      radialSegs: 8,
      radiusFn: (u) => lerp(0.021, 0.013, u),
      colorFn: (u) => lerpHex(0xf69e2c, 0xffd878, u * 0.55),
      glow: 1.72,
    });
    spinGrp.add(teaStream.mesh);
    disposables.push(teaStream.geo);

    const steamGrp = piece((b) => addCloudSteamPlume(b, false, 0), false);
    steamGrp.position.set(0.92, 0.28, -0.14);
    spinGrp.add(steamGrp);

    const toastSteam = piece((b) => addCloudSteamPlume(b, false, 1), false);
    toastSteam.position.set(-0.08, 0.18, 0.02);
    spinGrp.add(toastSteam);

    const applyMorning = (t) => {
      spinGrp.rotation.y = -0.22 + Math.sin(t * 0.24) * 0.22;
      const melt = smoother(clamp((t - 1.0) / 6.5, 0, 1));
      butterPat.scale.set(1 + melt * 0.22, 1 - melt * 0.56, 1 + melt * 0.22);
      butterPool.scale.set(0.32 + melt * 0.88, 1, 0.32 + melt * 0.88);

      // Gentle hand-poured teapot tilt & fluid stream wobble!
      const pourBob = Math.sin(t * 1.45) * 0.032;
      potGrp.position.y = 0.74 + pourBob * 0.5;
      potGrp.rotation.z = 0.54 + pourBob;

      const wobbleX = Math.sin(t * 7.5) * 0.008;
      const wobbleZ = Math.cos(t * 6.8) * 0.008;
      teaStream.updatePoints([
        [1.03, 0.65 + pourBob * 0.4, -0.14],
        [0.95 + wobbleX, 0.42, -0.14 + wobbleZ],
        [0.92 + wobbleX * 0.5, 0.13, -0.14 - wobbleZ * 0.5],
      ]);

      tea.update(t, wobbleX * 2, wobbleZ * 2, 1.15);

      const u1 = (t * 0.26) % 1;
      steamGrp.position.y = 0.24 + u1 * 0.42;
      steamGrp.scale.setScalar(0.55 + Math.sin(u1 * Math.PI) * 0.42);

      const u2 = (t * 0.20 + 0.4) % 1;
      toastSteam.position.y = 0.14 + u2 * 0.34;
      toastSteam.scale.setScalar(0.38 + Math.sin(u2 * Math.PI) * 0.28);
    };

    applyMorning(0);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) { applyMorning(t); },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}

/**
 * Helper: Full Chapter-0 64x40 Golden Dough Torso with Depressed Bowl Saddle & Live Breathing Ribcage (`detail: 0`)!
 * @param {boolean} war
 * @param {THREE.Material} mat
 */
function createBreathingNewtTorso(war, mat) {
  const axialSegs = 64;
  const radialSegs = 40;
  const cols = radialSegs + 1;
  const vCount = (axialSegs + 1) * cols;
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const fx = new Float32Array(vCount * 4);
  const indices = [];
  const tid = 0 + 32 * (war ? 1 : 6);

  for (let i = 0; i <= axialSegs; i++) {
    const u = i / axialSegs;
    const z = lerp(0.70, -0.70, u);
    const inBowlZ = Math.sin(clamp((u - 0.14) / 0.72, 0, 1) * Math.PI);
    const baseR = u < 0.18
      ? lerp(0.34, 0.56, smoothStep(u / 0.18))
      : u < 0.78
        ? lerp(0.56, 0.50, (u - 0.18) / 0.60)
        : lerp(0.50, 0.25, smoothStep((u - 0.78) / 0.22));
    const centerY = lerp(0.06, -0.10, u) + inBowlZ * 0.04;

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * TAU;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const flankRim = inBowlZ * Math.exp(-(((sa - 0.35) / 0.42) ** 2)) * (0.14 + 0.025 * Math.cos(u * Math.PI * 10));
      const costalFold = Math.abs(sa) < 0.48 ? Math.sin(u * Math.PI * 12) * 0.011 * (1 - Math.abs(sa) / 0.48) : 0;
      const bump = !war && sa > 0.05 ? Math.max(0, Math.sin(u * 46 + ang * 7) * Math.cos(u * 33 - ang * 5) - 0.45) * 0.024 : 0;

      const px = ca * (baseR * 1.16 + flankRim + costalFold + bump);
      let py = centerY + sa * (baseR * 0.78 + flankRim * 0.72 + bump * 0.5);
      if (inBowlZ > 0.04 && sa > 0.08) {
        const innerMask = clamp((1 - Math.pow(Math.abs(ca), 2.4) * 0.96) * inBowlZ * 1.45, 0, 1);
        py = lerp(py, Math.min(py, 0.19), innerMask);
      }

      const idx = i * cols + j;
      pos[idx * 3] = px;
      pos[idx * 3 + 1] = py;
      pos[idx * 3 + 2] = z;

      if (!war) {
        const hex = sa < -0.12
          ? lerpHex(0xf5d272, 0xfdf0ca, clamp((-sa - 0.12) / 0.78, 0, 1))
          : lerpHex(0xf6d576, 0xe3a83e, clamp(Math.max(0, -Math.cos(u * Math.PI * 12)) * (1 - Math.abs(sa)) * 0.44 + bump * 6.5, 0, 0.78));
        _c.setHex(hex);
      } else {
        _c.setHex(sa < -0.55 && Math.abs(ca) < 0.22 ? 0xff78dc : sa < -0.20 ? 0x222a38 : 0x384558);
      }
      col[idx * 3] = _c.r; col[idx * 3 + 1] = _c.g; col[idx * 3 + 2] = _c.b;
      fx[idx * 4] = z * 0.5; fx[idx * 4 + 1] = (j / radialSegs) * 0.5; fx[idx * 4 + 2] = tid; fx[idx * 4 + 3] = 0;
    }
  }

  for (let i = 0; i < axialSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j, b = a + 1, c = (i + 1) * cols + j, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const basePos = new Float32Array(pos);
  // Bake the static spine curve into `pos` once before computing base normals so `setBreath` needs zero normal rebuilds!
  for (let i = 0; i <= axialSegs; i++) {
    const curveX = Math.pow(i / axialSegs, 1.5) * 0.24;
    for (let j = 0; j <= radialSegs; j++) {
      pos[(i * cols + j) * 3] += curveX;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
  geo.computeVertexNormals();
  const baseNrm = new Float32Array(geo.attributes.normal.array);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  /** @param {number} breath */
  const setBreath = (breath) => {
    const pa = geo.attributes.position.array;
    const na = geo.attributes.normal.array;
    for (let i = 0; i <= axialSegs; i++) {
      const u = i / axialSegs;
      const ribEnv = Math.sin(u * Math.PI);
      const curveX = Math.pow(u, 1.5) * 0.24;
      const sideExpand = 1 + breath * 0.044 * ribEnv;
      const invSide = 1 / sideExpand;
      for (let j = 0; j <= radialSegs; j++) {
        const idx3 = (i * cols + j) * 3;
        const bx = basePos[idx3], by = basePos[idx3 + 1], bz = basePos[idx3 + 2];
        pa[idx3] = bx * sideExpand + curveX;
        pa[idx3 + 1] = by + (by < 0.15 ? breath * 0.016 * ribEnv : 0);
        pa[idx3 + 2] = bz;
        const nx = baseNrm[idx3] * invSide, ny = baseNrm[idx3 + 1], nz = baseNrm[idx3 + 2];
        const invL = 1 / (Math.hypot(nx, ny, nz) || 1);
        na[idx3] = nx * invL;
        na[idx3 + 1] = ny * invL;
        na[idx3 + 2] = nz * invL;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
  };

  return { mesh, geo, setBreath };
}

function smoothStep(x) {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Scene 3 of 'epilogue': Full Chapter-0 Noodle Newt Curled Around Steaming Morning Tea, Closing Its Eyes ('sleeping_newt_cup')
 * @param {0 | 1} [layerOverride]
 */
export function buildSleepingNewtCupPiece(layerOverride) {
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
    setSoft(war ? 0.95 : 1.35);

    const creature = new THREE.Group();
    creature.position.set(-0.08, -0.26, 0);
    root.add(creature);

    // 1. Full Chapter-0 64x40 Breathing Golden Dough Torso + Body-Aligned Nested Ramen Bowl Carapace!
    const torso = createBreathingNewtTorso(war, mat);
    creature.add(torso.mesh);
    disposables.push(torso.geo);

    const bowlCarapace = new THREE.Group();
    bowlCarapace.position.set(0.06, 0.25, -0.31);
    bowlCarapace.scale.setScalar(0.84);
    bowlCarapace.add(piece((b) => {
      addGourmetRamenBowl(b, war);
      addGourmetRamenToppings(b, war);
    }));
    creature.add(bowlCarapace);

    const bowlSteam = piece((b) => addCloudSteamPlume(b, war, 0), false);
    bowlSteam.position.set(0.10, 0.46, 0.08);
    bowlCarapace.add(bowlSteam);

    // 2. 4 Articulated 3-Joint Webbed Limbs tucked warmly beside the chin & flanks!
    creature.add(piece((b) => {
      const skinTop = war ? 0x3b495c : 0xf4cf6c;
      const skinPad = war ? 0x252f3e : 0xfdf0ca;
      for (const ld of [
        { s: 1, front: true, x: 0.44, y: -0.14, z: 0.46, px: 0.42, pz: 0.78, yaw: -0.38 },
        { s: -1, front: true, x: -0.44, y: -0.14, z: 0.46, px: -0.36, pz: 0.78, yaw: 0.42 },
        { s: 1, front: false, x: 0.52, y: -0.18, z: -0.32, px: 0.64, pz: -0.12, yaw: -0.24 },
        { s: -1, front: false, x: -0.44, y: -0.18, z: -0.34, px: -0.58, pz: -0.18, yaw: 0.30 },
      ]) {
        pushSweptTube(
          b,
          [[ld.x, ld.y, ld.z], [(ld.x + ld.px) * 0.5 + ld.s * 0.08, -0.25, (ld.z + ld.pz) * 0.5], [ld.px, -0.32, ld.pz]],
          (u) => lerp(0.135, 0.088, u),
          { tubularSegs: 18, radialSegs: 12, color: (_u, ang) => (Math.sin(ang) < -0.2 ? skinPad : skinTop), matClass: war ? 1 : 6, detail: 0 }
        );
        setMatClass(war ? 1 : 6); setDetail(0);
        b.ball(skinPad, 0.095, 2, ld.px, -0.34, ld.pz + 0.03, 1.15, 0.46, 1.25);
        const toes = ld.front ? 4 : 5;
        for (let ti = 0; ti < toes; ti++) {
          const ta = ld.yaw + ((ti / (toes - 1)) - 0.5) * 1.05;
          const tl = 0.13 + (ti === 1 || ti === 2 ? 0.03 : 0);
          pushSweptTube(
            b,
            [[ld.px, -0.34, ld.pz + 0.02], [ld.px + Math.sin(ta) * tl, -0.355, ld.pz + 0.02 + Math.cos(ta) * tl]],
            (u) => lerp(0.026, 0.015, u),
            { tubularSegs: 8, radialSegs: 8, color: skinPad, matClass: war ? 1 : 6, detail: 0 }
          );
        }
        setMatClass(-1);
      }
    }));

    // 3. Live-Curling Speckled Golden Tail (`createDeformableTube`) + 5-Blade Botanical Scallion Tail Fin wrapping around the Teacup!
    const tailTube = createDeformableTube(mat, {
      tubularSegs: 48,
      radialSegs: 18,
      radiusFn: (u) => lerp(0.24, 0.072, u),
      colorFn: (u, ang) => {
        if (war) return Math.sin(ang) < -0.3 ? 0x263140 : 0x384558;
        if (Math.sin(ang) < -0.2) return lerpHex(0xfceec2, 0xf3cc68, u);
        const dot = Math.sin(ang) > 0.2 && Math.sin(u * 44) * Math.cos(ang * 6) > 0.48 ? 0.40 : 0;
        return lerpHex(lerpHex(0xf5d272, 0xe4aa42, u * 0.85), 0xd28e2c, dot);
      },
      matClass: war ? 1 : 6,
      detail: 0,
    });
    creature.add(tailTube.mesh);
    disposables.push(tailTube.geo);

    const tailFinGrp = new THREE.Group();
    tailFinGrp.add(piece((b) => {
      if (!war) {
        for (const [sx, len, spX] of [[0, 0.34, 0], [-0.02, 0.28, -0.16], [0.02, 0.28, 0.16], [-0.03, 0.20, -0.26], [0.03, 0.20, 0.26]]) {
          pushSweptTube(
            b,
            [[sx, 0, 0], [sx + spX * 0.5, len * 0.45, 0.03], [sx + spX, len, 0.07]],
            (u) => (0.038 + Math.sin(u * Math.PI * 0.72) * 0.024) * (1 - u * 0.68),
            {
              tubularSegs: 20, radialSegs: 14, groove: 0,
              color: (u) => (u < 0.4 ? lerpHex(0x2d8b20, 0x56c038, u / 0.4) : lerpHex(0x56c038, 0xa8ec68, (u - 0.4) / 0.6)),
              matClass: 6, detail: 0,
            }
          );
        }
      } else {
        b.gbox(0xff78dc, 1.90, 0.032, 0.28, 0.06, 0, 0.14, 0.02);
      }
    }));
    creature.add(tailFinGrp);

    // 4. Hand-Painted Porcelain Teacup on Bamboo Coaster with Live Rippling Amber Tea!
    const { cupWrap, tea } = buildArtisanalTeacup(piece, mat, disposables, war, false);
    cupWrap.position.set(0.76, -0.23, 0.16);
    creature.add(cupWrap);

    const cupSteam = piece((b) => addCloudSteamPlume(b, false, 1), false);
    cupSteam.position.set(0.76, 0.06, 0.16);
    creature.add(cupSteam);

    // 5. Full Chapter-0 88x60 Sculpted Head + 6 Breathing Scallion Gills + 41-Starlight Macro Eye!
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 0.16, 0.84);
    creature.add(headGrp);
    headGrp.add(piece((b) => addHighDetailNewtHead(b, war)));

    const eyeFG = buildEmbeddedMacroEye(piece, war, 1);
    const eyeBG = buildEmbeddedMacroEye(piece, war, -1);
    headGrp.add(eyeFG.group, eyeBG.group);

    /** @type {Array<{ grp: THREE.Group, side: number, baseZ: number, idx: number }>} */
    const gills = [];
    for (const side of [-1, 1]) {
      const fanAngles = [0.54, 0.12, -0.28];
      const lengths = [0.48, 0.54, 0.44];
      for (let gi = 0; gi < 3; gi++) {
        const gGrp = new THREE.Group();
        gGrp.position.set(side * 0.51, 0.12 - gi * 0.09, -0.02 - gi * 0.03);
        const L = lengths[gi];
        gGrp.add(piece((b) => {
          if (!war) {
            setMatClass(6); setDetail(0);
            b.ball(0xf2c962, 0.065, 2, -side * 0.015, 0, 0);
            setMatClass(-1);
            pushSweptTube(
              b,
              [[-side * 0.05, -0.02, 0.01], [side * L * 0.45, L * 0.22, -0.05], [side * L * 0.96, L * 0.50, -0.11]],
              (u) => 0.064 * (1 - u * 0.68),
              {
                tubularSegs: 24, radialSegs: 14, groove: 0,
                color: (u) => lerpHex(0x2d8b20, 0x9be65a, u),
                matClass: 6, detail: 0,
              }
            );
          } else {
            b.gbox(0xff78dc, 1.90, L * 0.55, 0.028, 0.036, side * L * 0.52, L * 0.26, -0.06, 0, 0, side * 0.45);
          }
        }));
        gGrp.rotation.z = side * fanAngles[gi];
        headGrp.add(gGrp);
        gills.push({ grp: gGrp, side, baseZ: fanAngles[gi], idx: gi });
      }
    }

    const applySleep = (t, eyeOpenK = 1, zoomK = 0) => {
      const settleK = 1 - zoomK;
      const sleepK = settleK * (1 - eyeOpenK);
      const breath = Math.sin(t * 1.15);

      torso.setBreath(breath);
      tea.update(t, 0, 0, 0.35);

      // Gills flutter gently on every breath and relax downward as the Newt drifts off!
      for (const gl of gills) {
        const wave = Math.sin(t * 1.15 - gl.idx * 0.45) * 0.042;
        gl.grp.rotation.z = gl.side * (gl.baseZ - sleepK * 0.07 + wave);
        gl.grp.rotation.y = -gl.side * (sleepK * 0.06 - wave * 0.5);
      }

      // Tail curls lovingly closer around the warm teacup as the Newt falls asleep!
      const hug = sleepK * 0.07 + Math.sin(t * 0.8) * 0.018;
      /** @type {Array<[number, number, number]>} */
      const tPts = [
        [0.22, -0.12, -0.66],
        [0.82, -0.24, -0.68],
        [1.24 - hug, -0.26, -0.16],
        [1.14 - hug, -0.25, 0.40 + hug],
        [0.64, -0.22, 0.54 - hug * 0.5],
      ];
      tailTube.updatePoints(tPts);
      tailFinGrp.position.set(0.58, -0.18, 0.55 - hug * 0.5);
      tailFinGrp.rotation.set(0.45, -1.15, 0.35 + breath * 0.045);

      headGrp.position.set(sleepK * 0.04, lerp(0.17, 0.07, sleepK) + breath * 0.008, 0.84);
      headGrp.rotation.x = lerp(0.02, 0.16, sleepK);
      headGrp.rotation.z = lerp(0, -0.06, sleepK) + Math.sin(t * 0.65) * 0.015 * settleK;

      eyeFG.setOpen(t, eyeOpenK);
      eyeBG.setOpen(t, eyeOpenK);

      const u1 = (t * 0.16) % 1;
      bowlSteam.position.y = 0.44 + u1 * 0.36;
      bowlSteam.scale.setScalar(0.55 + Math.sin(u1 * Math.PI) * 0.35);

      const u2 = (t * 0.19 + 0.35) % 1;
      cupSteam.position.y = 0.04 + u2 * 0.34;
      cupSteam.scale.setScalar(0.48 + Math.sin(u2 * Math.PI) * 0.32);
    };

    applySleep(0, 1, 1);

    return {
      root,
      mat,
      eyeFocus: eyeFG.focusAnchor,
      /** @param {number} t @param {{ eyeOpen?: number, zoom?: number }} [opts] */
      update(t, opts) {
        applySleep(t, opts && opts.eyeOpen !== undefined ? opts.eyeOpen : 0.0, opts && opts.zoom !== undefined ? opts.zoom : 0);
      },
      dispose() { for (const d of disposables) d.dispose(); },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}
