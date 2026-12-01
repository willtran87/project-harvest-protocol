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

    // 1. Hero Central Sculpture:
    //    - Market (`!war`): Open Floating Braided Golden-Brioche & Woven-Willow Harvest Wreath Ring (open hollow center like War!),
    //                       nestled with 41 Chamomile/Marigold Blossoms, Tea Leaves & a Suspended Lotus Honey-Cup!
    //    - War (`war`):     Stepped 41-Pin Chorus Neural Manifold Crown & Titanium Reliquary Loom!
    loomGrp.add(piece((b) => {
      if (!war) {
        // A. Open Hollow Turned Honey-Walnut & Brass-Filigree Wreath Cradle Ring (`r = 0.83 .. 1.09`, 100% open center!)
        const hoopProf = [
          [0.83, -0.09], [1.07, -0.09], [1.10, -0.03], [1.06, 0.015], [0.85, 0.015], [0.83, -0.09],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(
          b,
          new THREE.LatheGeometry(hoopProf, 72),
          (x, y, z) => {
            const r = Math.hypot(x, z);
            if (r > 1.075 && y > -0.045) return 0xe8b856;
            const grain = Math.sin(x * 14 + Math.sin(z * 9) * 1.4) * 0.5 + 0.5;
            return lerpHex(0x6e4222, 0xa26a3a, grain * 0.72);
          },
          { matClass: 6, detail: 0 }
        );

        // B. Plump 3-Strand Braided Golden-Brioche & Honey-Twist Harvest Wreath (`r = 0.96, y = 0.035`)!
        for (let st = 0; st < 3; st++) {
          const ph = (st / 3) * TAU;
          /** @type {Array<[number, number, number]>} */
          const braidPts = [];
          const segN = 96;
          for (let k = 0; k < segN; k++) {
            const a = (k / segN) * TAU;
            const weave = a * 16 + ph;
            const rr = 0.96 + Math.cos(weave) * 0.042;
            const yy = 0.036 + Math.sin(weave) * 0.036;
            braidPts.push([Math.cos(a) * rr, yy, Math.sin(a) * rr]);
          }
          pushSweptTube(
            b,
            braidPts,
            (u) => 0.056 + Math.sin(u * TAU * 16 + ph) * 0.007,
            {
              closed: true,
              tubularSegs: 120,
              radialSegs: 10,
              color: (u) => {
                const top = Math.sin(u * TAU * 16 + ph) * 0.5 + 0.5;
                return lerpHex(0xb86420, 0xf6ca68, top * 0.85);
              },
              matClass: 5,
              detail: 0,
            }
          );
        }

        // C. 6 Delicate Arched Willow-Vine Spokes bridging across the Open Starry Center + Lush Sage Tea Leaves!
        for (let sp = 0; sp < 6; sp++) {
          const sa = (sp / 6) * TAU;
          const cx = Math.cos(sa), cz = Math.sin(sa);
          pushSweptTube(
            b,
            [
              [cx * 0.21, -0.02, cz * 0.21],
              [cx * 0.54, -0.10, cz * 0.54],
              [cx * 0.85, -0.02, cz * 0.85],
            ],
            (u) => 0.018 + Math.sin(u * Math.PI) * 0.005,
            { tubularSegs: 20, radialSegs: 8, color: 0x9c6230, matClass: 6, detail: 0 }
          );
          // Tiny paired sprout leaves along each open-air vine spoke
          setMatClass(3); setDetail(0);
          for (const ls of [-1, 1]) {
            pushCuppedPetal(b, {
              length: 0.11, width: 0.052, cup: 0.012, curl: 0.020,
              baseColor: 0x3b6e30, tipColor: 0x8ad054,
              pos: [cx * 0.54, -0.085, cz * 0.54],
              rotY: -sa + ls * 0.85, pitch: 1.18, uSegs: 6, vSegs: 5,
            });
          }
        }
        setMatClass(3); setDetail(0);
        for (let lf = 0; lf < 24; lf++) {
          const la = (lf / 24) * TAU + 0.12;
          const side = lf % 2 === 0 ? 1 : -1;
          const lr = 0.96 + side * 0.068;
          pushCuppedPetal(b, {
            length: 0.15, width: 0.072, cup: 0.018, curl: 0.028,
            baseColor: 0x3b6e30, tipColor: lf % 3 === 0 ? 0x92cf5a : 0x6cb046,
            pos: [Math.cos(la) * lr, 0.055, Math.sin(la) * lr],
            rotY: -la + (side > 0 ? Math.PI / 2 + 0.35 : -Math.PI / 2 - 0.35),
            pitch: 1.05, uSegs: 8, vSegs: 6,
          });
        }

        // D. Suspended 12-Petal Cream & Apricot Tea-Lotus Center Chalice cradling the Warm Spun-Honey Heart!
        const cupProf = [
          [0.002, -0.14], [0.26, -0.14], [0.22, -0.03], [0.18, 0.07], [0.22, 0.11], [0.002, 0.06],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(
          b,
          new THREE.LatheGeometry(cupProf, 48),
          (_x, y) => (y > 0.04 ? 0xf2c25e : 0xfbf2e0),
          { matClass: 2, detail: 0 }
        );
        for (let pt = 0; pt < 12; pt++) {
          const pa = (pt / 12) * TAU;
          const inner = pt % 2 === 0;
          pushCuppedPetal(b, {
            length: inner ? 0.24 : 0.28,
            width: inner ? 0.105 : 0.125,
            cup: 0.032,
            curl: 0.042,
            baseColor: inner ? 0xffe29a : 0xfcf0dc,
            tipColor: inner ? 0xfffaf0 : 0xf6b868,
            pos: [Math.cos(pa) * (inner ? 0.15 : 0.18), inner ? 0.07 : 0.045, Math.sin(pa) * (inner ? 0.15 : 0.18)],
            rotY: -pa + Math.PI / 2,
            pitch: inner ? 0.68 : 0.92,
            matClass: 2,
            detail: 0,
          });
        }

        // E. 41 Warm Chamomile, Marigold & Osmanthus Tea-Blossoms + Pearl-Sugar Nibs & Gilded Binding Rings nestled atop the Braided Wreath!
        for (let p = 0; p < 41; p++) {
          const pa = (p / 41) * TAU;
          const bx = Math.cos(pa) * 0.95 + Math.cos(pa * 5) * 0.018;
          const bz = Math.sin(pa) * 0.95 + Math.sin(pa * 5) * 0.018;
          const by = 0.095 + Math.sin(pa * 14) * 0.016;
          const petalCol = p % 3 === 0 ? 0xfff6dc : (p % 3 === 1 ? 0xf6a63c : 0xf8be9c);
          setMatClass(2);
          for (let bp = 0; bp < 5; bp++) {
            const ba = pa + (bp / 5) * TAU;
            b.ball(petalCol, 0.022, 1, bx + Math.cos(ba) * 0.022, by, bz + Math.sin(ba) * 0.022, 1.15, 0.48, 0.85);
          }
          if (p % 2 === 0) {
            b.ball(0xfffaf0, 0.011, 1, Math.cos(pa + 0.04) * 1.01, 0.072, Math.sin(pa + 0.04) * 1.01);
          }
          setMatClass(-1);
          b.gball(0xffd86b, 1.85, 0.013, 1, bx, by + 0.008, bz);
        }
        // 6 Gilded brass binding ferrules where the willow spokes meet the walnut wreath cradle + 3 tiny golden honeybees!
        setMatClass(1);
        for (let sp = 0; sp < 6; sp++) {
          const sa = (sp / 6) * TAU;
          b.torus(0xeac062, 0.026, 0.006, Math.cos(sa) * 0.84, -0.02, Math.sin(sa) * 0.84, 0, sa + Math.PI / 2, 0, 12);
        }
        for (let bee = 0; bee < 3; bee++) {
          const ba = (bee / 3) * TAU + 0.62;
          const hx = Math.cos(ba) * 0.88, hz = Math.sin(ba) * 0.88;
          setMatClass(2);
          b.ball(0xf2b824, 0.020, 1, hx, 0.145, hz, 1.35, 0.85, 0.85);
          b.ball(0x281c14, 0.014, 1, hx + 0.016, 0.146, hz, 0.9, 0.85, 0.85);
          for (const ws of [-1, 1]) {
            pushCuppedPetal(b, {
              length: 0.036, width: 0.020, cup: 0.004, curl: 0.004,
              baseColor: 0xe6f4ff, tipColor: 0xffffff,
              pos: [hx, 0.156, hz], rotY: ws * 0.85, pitch: 0.45, uSegs: 5, vSegs: 4, glow: 1.45,
            });
          }
        }
        setMatClass(-1);
      } else {
        // High-Detail 12-Segment Hard-Surface Robotic Neural Stator Ring, Copper Coils & Gyroscopic Core!
        setMatClass(1); setDetail(0);
        // Inner & outer concentric copper/titanium bus-rings bridging all 12 armored stator segments
        b.torus(0x324258, 0.96, 0.088, 0, -0.01, 0, Math.PI / 2, 0, 0, 24);
        b.torus(0xd8823c, 0.84, 0.020, 0, 0.02, 0, Math.PI / 2, 0, 0, 48);
        b.torus(0x88a4c6, 1.09, 0.022, 0, 0.02, 0, Math.PI / 2, 0, 0, 48);
        for (let seg = 0; seg < 12; seg++) {
          const sa = (seg / 12) * TAU;
          const cx = Math.cos(sa), cz = Math.sin(sa);
          // Beveled modular armor block + exterior radial heatsink fin + amber sector bar + hex bolts!
          b.cbox(seg % 2 === 0 ? 0x5c7696 : 0x465c78, 0.26, 0.14, 0.44, cx * 0.96, 0.01, cz * 0.96, 0.014, 0, -sa, 0);
          b.cbox(0x8ea8c8, 0.048, 0.16, 0.095, cx * 1.13, 0.01, cz * 1.13, 0.005, 0, -sa, 0);
          if (seg % 3 === 0) {
            b.cbox(0xf0b242, 0.16, 0.032, 0.12, cx * 0.96, 0.082, cz * 0.96, 0.004, 0, -sa, 0);
          } else {
            // Exterior cylindrical cryo-capacitor canister & copper jumper loop on intermediate segments
            b.cyl(0x384a62, 0.034, 0.034, 0.11, 12, cx * 1.14, -0.02, cz * 1.14);
            b.torus(0xd8823c, 0.036, 0.006, cx * 1.14, 0.02, cz * 1.14, Math.PI / 2, 0, 0, 12);
          }
          b.ball(0xe2eefc, 0.017, 1, cx * 1.06, 0.082, cz * 1.06);
          b.ball(0xe2eefc, 0.017, 1, cx * 0.86, 0.082, cz * 0.86);
        }

        // Central Mechanical Gyro-Core Housing + 6 Truss Stator Spokes + Copper Jumper Conduits (zero organic petals!)
        b.cyl(0x283648, 0.26, 0.30, 0.16, 16, 0, -0.06, 0);
        b.cyl(0x6c86a6, 0.18, 0.22, 0.10, 16, 0, 0.06, 0);
        b.torus(0xd8823c, 0.22, 0.015, 0, 0.08, 0, Math.PI / 2, 0, 0, 28);
        // Crossed gyroscopic containment rings around the central core
        b.torus(0x8ea8c8, 0.22, 0.012, 0, 0.17, 0, 0.85, 0.35, 0, 32);
        b.torus(0xe2a234, 0.19, 0.010, 0, 0.17, 0, -0.85, -0.45, 0, 28);

        for (let sp = 0; sp < 6; sp++) {
          const sa = (sp / 6) * TAU;
          const cx = Math.cos(sa), cz = Math.sin(sa);
          pushSweptTube(
            b,
            [
              [cx * 0.22, -0.02, cz * 0.22],
              [cx * 0.54, -0.09, cz * 0.54],
              [cx * 0.84, -0.01, cz * 0.84],
            ],
            () => 0.026,
            { tubularSegs: 12, radialSegs: 6, squareness: 0.65, color: 0x5c7696, matClass: 1, detail: 0 }
          );
          pushSweptTube(
            b,
            [
              [cx * 0.24, -0.06, cz * 0.24],
              [cx * 0.54, -0.14, cz * 0.54],
              [cx * 0.82, -0.05, cz * 0.82],
            ],
            () => 0.012,
            { tubularSegs: 10, radialSegs: 6, color: 0xd8823c, matClass: 1, detail: 0 }
          );
          // 6 Angled Mechanical Claw Stanchions framing the central core
          b.cbox(0x7c98b8, 0.048, 0.18, 0.065, cx * 0.21, 0.11, cz * 0.21, 0.006, -0.35, -sa + Math.PI / 2, 0);
        }

        // 41 Individual Caged Glowing Neural Socket Pins around the War ring!
        for (let p = 0; p < 41; p++) {
          const pa = (p / 41) * TAU;
          b.cyl(0x88a4c6, 0.014, 0.018, 0.065, 8, Math.cos(pa) * 0.96, 0.105, Math.sin(pa) * 0.96);
        }
        setMatClass(-1);
        b.torus(0x62d8ff, 0.96, 0.009, 0, 0.095, 0, Math.PI / 2, 0, 0, 56);
        for (let seg = 0; seg < 12; seg += 2) {
          const sa = (seg / 12) * TAU + 0.26;
          b.gball(0x62d8ff, 2.15, 0.022, 1, Math.cos(sa) * 1.13, 0.06, Math.sin(sa) * 1.13);
        }
      }
    }));

    // Breathing Central Spun-Honey Heart (Market) / Nursery Pearl (War)!
    const pearlGrp = new THREE.Group();
    pearlGrp.position.set(0, 0.17, 0);
    pearlGrp.add(piece((b) => {
      b.gball(war ? 0xffa6e8 : 0xffcf68, 2.15, 0.135, 3, 0, 0, 0);
      b.gball(war ? 0xffffff : 0xfff6dc, 2.45, 0.062, 2, 0, 0.01, 0);
    }, false));
    loomGrp.add(pearlGrp);

    // 16 Untying Warm Persimmon Baker's Ribbon Bows (Market) / Hinged Perimeter Latch Clasps (War) + 16 Live Catenary Silk Threads!
    /** @type {Array<{ clasp: THREE.Group, strand: ReturnType<typeof createDeformableTube>, ang: number, delay: number }>} */
    const silkUnits = [];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * TAU;
      const clasp = new THREE.Group();
      clasp.position.set(Math.cos(ang) * (war ? 0.98 : 0.96), war ? 0.115 : 0.105, Math.sin(ang) * (war ? 0.98 : 0.96));
      clasp.rotation.y = -ang;
      clasp.add(piece((b) => {
        if (!war) {
          // Soft Warm Persimmon-Saffron Silk Ribbon Bow unfurling gently on the braided wreath!
          setMatClass(4); setDetail(0);
          b.ball(0xd85224, 0.022, 1, 0, 0.014, 0, 1.0, 0.85, 1.15);
          for (const bs of [-1, 1]) {
            pushCuppedPetal(b, {
              length: 0.088, width: 0.048, cup: 0.016, curl: 0.024,
              baseColor: 0xc8441c, tipColor: 0xf69c54,
              pos: [0.008, 0.016, bs * 0.012],
              rotY: bs > 0 ? 0.18 : Math.PI - 0.18,
              pitch: 1.02,
              matClass: 4, detail: 0, uSegs: 8, vSegs: 5,
            });
          }
          setMatClass(-1);
          b.gball(0xffe294, 1.85, 0.014, 1, -0.008, 0.022, 0);
        } else {
          // 2-Piece Mechanical Electromagnetic Stator Clamp-Dog with Chrome Hinge Pin & Amber Jaw!
          setMatClass(1); setDetail(0);
          b.cbox(0x7c98b8, 0.105, 0.042, 0.052, 0.035, 0.018, 0, 0.008);
          b.cyl(0xe6f2ff, 0.012, 0.012, 0.068, 8, 0.005, 0.015, 0, Math.PI / 2, 0, 0);
          b.cbox(0xf0b242, 0.042, 0.022, 0.048, -0.015, 0.032, 0, 0.004);
          setMatClass(-1);
          b.gball(i % 2 === 0 ? 0x62d8ff : 0xff78dc, 2.05, 0.018, 1, -0.012, 0.018, 0);
        }
      }));
      loomGrp.add(clasp);

      const strand = createDeformableTube(mat, {
        tubularSegs: 24,
        radialSegs: 6,
        radiusFn: (u) => lerp(0.011, 0.0045, u),
        colorFn: (u) => (war ? lerpHex(0x62d8ff, 0xff78dc, u) : lerpHex(0xf4b84c, 0xfff6dc, u)),
        glow: 1.90,
      });
      loomGrp.add(strand.mesh);
      disposables.push(strand.geo);
      silkUnits.push({ clasp, strand, ang, delay: (i % 8) * 0.28 });
    }

    // 2. 18 Botanical Dandelion Pappus Seeds (Market) / 18 Geometric Hex-Prism Robotic Telemetry Micro-Beacons (War) ascending free!
    /** @type {Array<{ grp: THREE.Group, x0: number, z0: number, delay: number, spd: number, ph: number }>} */
    const pappusSeeds = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + 0.15;
      const r = 0.24 + (i % 3) * 0.30;
      const sc = 0.86 + (i % 3) * 0.18;
      const sg = piece((b) => {
        if (!war) {
          pushDandelionSeed(b, 0, 0, 0, sc, false);
        } else {
          // Miniature Geometric Hex-Prism Telemetry Micro-Drone / Signal Beacon (replaces organic dandelion fluff in War!)
          setMatClass(1); setDetail(0);
          b.cyl(0x5c7696, 0.026 * sc, 0.022 * sc, 0.065 * sc, 6, 0, -0.08 * sc, 0);
          b.cyl(0xe2a234, 0.028 * sc, 0.028 * sc, 0.014 * sc, 6, 0, -0.05 * sc, 0);
          b.cyl(0xb4cce8, 0.005 * sc, 0.005 * sc, 0.13 * sc, 6, 0, 0.01 * sc, 0);
          // 4 Crossed Solar / Dipole Telemetry Vanes at the apex
          for (let vn = 0; vn < 4; vn++) {
            const va = (vn / 4) * TAU + 0.38;
            b.cbox(0x8ea8c8, 0.095 * sc, 0.006 * sc, 0.024 * sc, Math.cos(va) * 0.052 * sc, 0.065 * sc, Math.sin(va) * 0.052 * sc, 0.002, 0, -va, 0.28);
          }
          setMatClass(-1);
          b.gball(i % 2 === 0 ? 0x62d8ff : 0xff78dc, 2.35, 0.024 * sc, 1, 0, 0.072 * sc, 0);
          b.gball(0xffa43e, 2.05, 0.014 * sc, 1, 0, -0.115 * sc, 0);
        }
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
      // Robotic Cylindrical Cryo-Coolant Receiver Cell on Octagonal Magnetic Dock (`detail: 0`)!
      setMatClass(1); setDetail(0);
      b.cyl(0x1f2a3a, withSaucer ? 0.36 : 0.32, withSaucer ? 0.39 : 0.34, 0.032, 8, 0, -0.136, 0);
      for (let cl = 0; cl < 3; cl++) {
        const ca = (cl / 3) * TAU + 0.4;
        const cr = withSaucer ? 0.34 : 0.30;
        b.cbox(0x647e9e, 0.052, 0.062, 0.062, Math.cos(ca) * cr, -0.108, Math.sin(ca) * cr, 0.005, -0.22, -ca + Math.PI / 2, 0);
      }
      const mugProf = [
        [0.002, -0.12], [0.245, -0.12], [0.252, 0.188], [0.275, 0.206], [0.232, 0.206], [0.228, -0.08], [0.002, -0.08],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      pushPaintedGeo(
        b,
        new THREE.LatheGeometry(mugProf, 36),
        (x, y, z, nx, _ny, nz) => {
          if (y > 0.188) return 0x98b4d4;
          return (nx * x + nz * z) > 0 ? 0x384a62 : 0x1b2432;
        },
        { matClass: 1, detail: 0 }
      );
      for (let rb = 0; rb < 4; rb++) {
        const ra = (rb / 4) * TAU + 0.38;
        b.cbox(0x7692b4, 0.030, 0.26, 0.038, Math.cos(ra) * 0.255, 0.04, Math.sin(ra) * 0.255, 0.004, 0, -ra + Math.PI / 2, 0);
      }
      b.torus(0xe2a234, 0.260, 0.009, 0, 0.135, 0, Math.PI / 2, 0, 0, 28);
      pushSweptTube(
        b,
        [[0.255, 0.15, 0], [0.39, 0.145, 0], [0.39, -0.04, 0], [0.255, -0.055, 0]],
        () => 0.020,
        { tubularSegs: 16, radialSegs: 8, squareness: 0.35, color: 0x6c86a6, matClass: 1, detail: 0 }
      );
      setMatClass(-1);
      b.torus(0x62d8ff, withSaucer ? 0.31 : 0.28, 0.006, 0, -0.116, 0, Math.PI / 2, 0, 0, 8);
      b.gbox(0x62d8ff, 2.05, 0.024, 0.18, 0.024, 0, 0.04, 0.256);
    }
  }));

  const tea = createLiveLiquidSurface(mat, {
    radius: war ? 0.226 : 0.262,
    y: 0.145,
    centerHex: war ? 0x38bcf5 : 0xe4801e,
    edgeHex: war ? 0x144878 : 0x9c420e,
    meniscusHex: war ? 0xa8f2ff : 0xffe49e,
    crestHex: war ? 0xe8fcff : 0xfff0be,
    amp: 0.0055,
  });
  cupWrap.add(tea.mesh);
  disposables.push(tea.geo);

  return { cupWrap, tea };
}

/**
 * Helper: Push a Hard-Surface Robotic Solid-State Energy Battery Cassette (`war` replacement for brioche toast in Scene 2!)
 * @param {import('./build.js').Builder} b
 * @param {number} tx
 * @param {number} ty
 * @param {number} tz
 * @param {number} rx
 * @param {number} ry
 */
function addRoboticPowerCassette(b, tx, ty, tz, rx, ry) {
  setMatClass(1); setDetail(0);
  b.cbox(0x2c3b50, 0.68, 0.112, 0.62, tx, ty, tz, 0.018, rx, ry, 0);
  b.cbox(0x526a88, 0.60, 0.026, 0.54, tx, ty + 0.052, tz, 0.008, rx, ry, 0);
  // Gold/amber high-current bus-bar terminal header + 5 recessed cooling heatsink ribs
  const cy = Math.cos(ry), sy = Math.sin(ry);
  b.cbox(0xe2a234, 0.44, 0.032, 0.068, tx - sy * 0.24, ty + 0.050, tz - cy * 0.24, 0.005, rx, ry, 0);
  for (let fn = -2; fn <= 2; fn++) {
    const offZ = fn * 0.075 + 0.05;
    b.cbox(0x182230, 0.46, 0.018, 0.032, tx + sy * offZ, ty + 0.058, tz + cy * offZ, 0.003, rx, ry, 0);
  }
  setMatClass(-1);
  b.gbox(0x62d8ff, 2.05, 0.042, 0.014, 0.34, tx + cy * 0.26, ty + 0.058, tz - sy * 0.26, rx, ry, 0);
  b.gbox(0xff78dc, 1.95, 0.16, 0.014, 0.024, tx - sy * 0.24, ty + 0.064, tz - cy * 0.24, rx, ry, 0);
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

    const plateX = -0.38;
    const cupX = 1.18;
    const cupZ = -0.14;

    spinGrp.add(piece((b) => {
      if (!war) {
        // Warm Chamfered Honey-Walnut Breakfast Tray with Brass Corner Brackets & Side Handles (`y = -0.24`, zero clipping!)
        setMatClass(6); setDetail(0);
        b.cbox(0x5c361a, 2.86, 0.068, 1.56, 0.20, -0.245, 0.0, 0.016);
        b.cbox(0x784824, 2.74, 0.022, 1.44, 0.20, -0.212, 0.0, 0.008);
        setMatClass(1);
        for (const sx of [-1.18, 1.58]) {
          for (const sz of [-0.73, 0.73]) {
            b.cbox(0xdca448, 0.095, 0.072, 0.095, sx, -0.242, sz, 0.006);
          }
          pushSweptTube(
            b,
            [[sx, -0.21, -0.24], [sx + Math.sign(sx - 0.20) * 0.08, -0.15, 0], [sx, -0.21, 0.24]],
            () => 0.018,
            { tubularSegs: 12, radialSegs: 8, color: 0xdca448, matClass: 1, detail: 0 }
          );
        }

        // Folded Cream Linen Breakfast Napkin with Royal-Blue Woven Bistro Stripe tucked cleanly beneath left plate rim (`y = -0.195 < -0.18`)!
        const napGeo = new THREE.BoxGeometry(0.88, 0.024, 1.14, 24, 2, 28);
        const np = napGeo.attributes.position;
        for (let i = 0; i < np.count; i++) {
          const x = np.getX(i), y = np.getY(i), z = np.getZ(i);
          const wave = Math.sin(z * 7.5 + x * 4.0) * 0.004;
          np.setXYZ(i, x, y + wave, z);
        }
        napGeo.rotateY(0.18);
        napGeo.translate(plateX - 0.52, -0.195, 0.10);
        pushPaintedGeo(b, napGeo, (x, _y, z) => {
          const stripe = Math.abs(x - (plateX - 0.84)) < 0.032 || Math.abs(z - 0.54) < 0.032;
          return stripe ? 0x365cb8 : 0xf6efe0;
        }, { matClass: 4, detail: 0 });

        // Miniature Faceted Apricot-Marmalade Jam Pot, Carved Jam Spoon & Golden Honeycomb Drizzle Dipper (`x = +0.58, z = +0.44`)!
        setMatClass(2);
        b.cyl(0xf6eee0, 0.125, 0.105, 0.14, 24, 0.58, -0.13, 0.44);
        b.torus(0xdca448, 0.125, 0.009, 0.58, -0.06, 0.44, Math.PI / 2, 0, 0, 24);
        b.cyl(0xf28222, 0.108, 0.108, 0.03, 20, 0.58, -0.068, 0.44);
        pushSweptTube(
          b,
          [[0.58, -0.065, 0.44], [0.66, 0.035, 0.50], [0.74, 0.095, 0.55]],
          (u) => lerp(0.016, 0.011, u),
          { tubularSegs: 10, radialSegs: 6, color: 0xa86832, matClass: 6, detail: 0 }
        );
        // Tiny porcelain sugar-cube saucer with 2 ivory & brown demerara sugar cubes beside the teacup (`(0.62, -0.195, -0.44)`)
        b.cyl(0xfaf4e8, 0.115, 0.095, 0.018, 24, 0.62, -0.192, -0.44);
        b.torus(0xdca448, 0.115, 0.006, 0.62, -0.183, -0.44, Math.PI / 2, 0, 0, 24);
        setMatClass(6);
        b.cbox(0xfffaf0, 0.048, 0.044, 0.048, 0.60, -0.162, -0.45, 0.006, 0, 0.25, 0);
        b.cbox(0xdca45c, 0.046, 0.042, 0.046, 0.65, -0.163, -0.42, 0.006, 0, -0.35, 0);
        // Scattered toasted brioche crumbs & flaky sea-salt crystals on the stoneware plate well
        for (let cr = 0; cr < 9; cr++) {
          const ca = cr * 1.9 + 0.5;
          const rad = 0.44 + (cr % 3) * 0.07;
          b.ball(cr % 3 === 0 ? 0xfff8e6 : 0xc87826, 0.011 + (cr % 2) * 0.004, 1, plateX + Math.cos(ca) * rad, -0.122, 0.02 + Math.sin(ca) * rad);
        }
        setMatClass(-1);
        b.gball(0xffb448, 1.65, 0.065, 1, 0.58, -0.06, 0.44, 1.2, 0.35, 1.2);

        // 80-Seg Hand-Painted Cobalt-and-Gold Stoneware Breakfast Plate (`outer radius = 1.04`, right edge `-0.38 + 1.04 = +0.66 < saucer +0.72`!)
        const plateProf = [
          [0.002, -0.18], [0.71, -0.18], [0.97, -0.10], [1.04, -0.068], [1.00, -0.054], [0.71, -0.13], [0.002, -0.14],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        const plateGeo = new THREE.LatheGeometry(plateProf, 80);
        plateGeo.translate(plateX, 0, 0.02);
        pushPaintedGeo(b, plateGeo, (x, _y, z) => {
          const lx = x - plateX, lz = z - 0.02;
          const r = Math.hypot(lx, lz);
          const a = Math.atan2(lz, lx);
          if (r > 0.990) return 0xdca448;
          if (Math.abs(r - 0.725) < 0.016) return 0x3258b4;
          if (r > 0.82 && r < 0.97) {
            const leaf = Math.sin(a * 16) * 0.028;
            if (Math.abs(r - (0.90 + leaf)) < 0.024) return 0x2c52b0;
          }
          return r < 0.71 ? 0xfaf4e6 : 0xfcf8ef;
        }, { matClass: 2, detail: 0 });
      } else {
        // Bolted Robotic Power-Cell & Coolant Maintenance Deck (`2.78 x 0.095 x 1.50`, recessed circuit bays & warning chevrons!)
        const trayGeo = new THREE.BoxGeometry(2.78, 0.095, 1.50, 52, 4, 32);
        const tp = trayGeo.attributes.position;
        for (let i = 0; i < tp.count; i++) {
          const wx = tp.getX(i) + 0.20;
          const y = tp.getY(i);
          const wz = tp.getZ(i);
          let dip = 0;
          if (y > 0) {
            const inMain = Math.abs(wx - plateX) < 0.60 && Math.abs(wz - 0.04) < 0.56;
            const inCup = Math.hypot(wx - cupX, wz - cupZ) < 0.40;
            const inSide = Math.abs(wx - 0.48) < 0.28 && wz > 0.18 && wz < 0.58;
            if (inMain || inCup || inSide) dip = -0.046;
          }
          tp.setXYZ(i, wx, y - 0.14 + dip, wz);
        }
        pushPaintedGeo(b, trayGeo, (x, y, z) => {
          const rim = Math.abs(x - 0.20) > 1.32 || Math.abs(z) > 0.69;
          if (rim) return 0x6c86a6;
          if (y > -0.115) return 0x465c78;
          const grid = Math.abs(Math.sin(x * 16)) > 0.96 || Math.abs(Math.sin(z * 16)) > 0.96;
          return grid ? 0x324258 : 0x1e2838;
        }, { matClass: 1, detail: 0 });

        setMatClass(1); setDetail(0);
        // Corner bumper clamps, front hazard chevron bar & side diagnostic probe + data-slates
        b.cbox(0xe2a234, 0.62, 0.042, 0.026, 0.20, -0.135, 0.755, 0.004);
        for (const sx of [-1.14, 1.54]) {
          for (const sz of [-0.71, 0.71]) {
            b.cyl(0x98b4d4, 0.024, 0.024, 0.022, 6, sx, -0.092, sz);
          }
        }
        // Machined Ident Data-Slates, Twin Cryo-Filter Canisters & Calibrator Probe in the center bay (`x = +0.48`)
        b.rbox(0x5c7696, 0.16, 0.014, 0.095, 0.46, -0.132, 0.36, 0.010, 0, 0.32, 0);
        b.rbox(0x88a4c6, 0.16, 0.014, 0.095, 0.52, -0.122, 0.42, 0.010, 0, 0.08, 0);
        b.cyl(0x4c6482, 0.020, 0.020, 0.28, 10, 0.48, -0.125, -0.26, Math.PI / 2, 0, 0);
        b.cyl(0xb4cce8, 0.008, 0.012, 0.16, 8, 0.48, -0.125, -0.46, Math.PI / 2, 0, 0);
        for (const fx of [0.36, 0.60]) {
          b.cyl(0x3a4d66, 0.042, 0.042, 0.11, 14, fx, -0.085, 0.06);
          b.torus(0xd8823c, 0.044, 0.006, fx, -0.055, 0.06, Math.PI / 2, 0, 0, 14);
        }
        setMatClass(-1);
        b.gbox(0x62d8ff, 1.85, 0.98, 0.006, 0.014, 0.20, -0.090, -0.66);
        b.gball(0x72d8ff, 2.15, 0.012, 1, 0.48, -0.125, -0.545);
      }

      if (!war) {
        // Two Thick Sculpted Fluted Brioche Toast Slices centered cleanly at `plateX`
        addSculptedBriocheSlice(b, plateX - 0.20, -0.065, 0.14, 0.0, 0.22, false);
        addSculptedBriocheSlice(b, plateX + 0.06, 0.035, -0.02, 0.11, -0.24, false);

        // Olive-Wood & Brushed-Silver Butter Spreader + Ripe Strawberry Garnish seated cleanly inside the plate well!
        pushSweptTube(b, [[plateX - 0.68, -0.068, 0.44], [plateX - 0.44, -0.078, 0.56]], (u) => lerp(0.025, 0.019, u), {
          tubularSegs: 12, radialSegs: 10, color: 0x9c5c2c, matClass: 6, detail: 0,
        });
        setMatClass(1); setDetail(0);
        b.rbox(0xe2eaf2, 0.26, 0.009, 0.052, plateX - 0.28, -0.084, 0.64, 0.012, 0, -0.48, 0);
        setMatClass(6); setDetail(0);
        b.ball(0xdc2828, 0.080, 2, plateX - 0.54, -0.085, -0.20, 1.0, 0.88, 1.28);
        for (let lf = 0; lf < 5; lf++) {
          const la = (lf / 5) * TAU;
          pushCuppedPetal(b, {
            length: 0.062, width: 0.032, cup: 0.008, curl: 0.01,
            baseColor: 0x2e7e22, tipColor: 0x7ad854,
            pos: [plateX - 0.54, -0.042, -0.27], rotY: la, pitch: 1.25, uSegs: 6, vSegs: 6,
          });
        }
        setMatClass(-1);
      } else {
        // Two Hard-Surface Robotic Solid-State Energy Battery Cassettes + Braided Jumper Conduit!
        addRoboticPowerCassette(b, plateX - 0.20, -0.065, 0.14, 0.0, 0.22);
        addRoboticPowerCassette(b, plateX + 0.06, 0.042, -0.02, 0.10, -0.24);
        pushSweptTube(
          b,
          [[plateX - 0.58, -0.06, 0.46], [plateX - 0.72, -0.10, 0.22], [plateX - 0.56, -0.11, -0.18]],
          () => 0.018,
          { tubularSegs: 14, radialSegs: 8, color: 0x243042, matClass: 1, detail: 0 }
        );
      }
    }));

    // Teacup & Saucer (Market) / Robotic Cryo-Coolant Receiver Cell (War) seated cleanly at `(1.18, *, -0.14)`!
    const { cupWrap, tea } = buildArtisanalTeacup(piece, mat, disposables, war, true);
    cupWrap.position.set(cupX, war ? -0.016 : -0.03, cupZ);
    cupWrap.rotation.y = -0.38;
    spinGrp.add(cupWrap);

    // Scored Salted Honey-Butter Pat (Market) / Hexagonal Inductive Flux Fuse Core (War)!
    const butterPat = new THREE.Group();
    butterPat.position.set(plateX + 0.06, 0.112, -0.02);
    butterPat.rotation.set(0.10, 0.28, 0);
    spinGrp.add(butterPat);
    butterPat.add(piece((b) => {
      if (!war) {
        const bGeo = new THREE.BoxGeometry(0.19, 0.058, 0.19, 16, 6, 16);
        const bp = bGeo.attributes.position;
        for (let i = 0; i < bp.count; i++) {
          const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
          const ridge = y > 0 ? Math.sin(x * 65) * 0.004 : 0;
          bp.setXYZ(i, x, y + ridge, z);
        }
        pushPaintedGeo(b, bGeo, (_x, y) => lerpHex(0xf8d864, 0xfff6bc, clamp((y + 0.03) / 0.06, 0, 1)), { matClass: 6, detail: 0 });
      } else {
        setMatClass(1); setDetail(0);
        b.cyl(0x3a4d66, 0.115, 0.125, 0.052, 6, 0, 0, 0);
        b.cyl(0xe2a234, 0.082, 0.092, 0.018, 6, 0, 0.028, 0);
        setMatClass(-1);
        b.gball(0xff78dc, 2.35, 0.048, 2, 0, 0.036, 0, 1.15, 0.55, 1.15);
      }
    }));

    const butterPool = new THREE.Group();
    butterPool.position.set(plateX + 0.06, 0.102, -0.02);
    butterPool.rotation.set(0.10, 0, 0);
    spinGrp.add(butterPool);
    butterPool.add(piece((b) => {
      if (!war) {
        const pGeo = new THREE.CylinderGeometry(0.24, 0.25, 0.012, 40);
        const pp = pGeo.attributes.position;
        for (let i = 0; i < pp.count; i++) {
          const x = pp.getX(i), z = pp.getZ(i);
          const lobe = 1 + 0.18 * Math.sin(Math.atan2(z, x) * 5 + 0.6);
          pp.setXYZ(i, x * lobe, pp.getY(i), z * lobe);
        }
        pushPaintedGeo(b, pGeo, () => 0xffd858, { glow: 1.32 });
      } else {
        // Crisp 8-Sided Glowing Inductive Circuit Halo expanding across the top battery cassette!
        b.torus(0x62d8ff, 0.22, 0.010, 0, 0.005, 0, Math.PI / 2, 0, 0, 8);
        b.torus(0xff78dc, 0.14, 0.007, 0, 0.007, 0, Math.PI / 2, 0, 0, 8);
      }
    }, false));

    // Fluted Porcelain Teapot (Market) / Articulated Robotic Cryo-Coolant Servo-Injector Head (War) behind-right of `(cupX, cupZ)`!
    const potGrp = new THREE.Group();
    potGrp.position.set(cupX + 0.44, 0.78, cupZ - 0.36);
    potGrp.rotation.set(0, 0.68, 0.54);
    spinGrp.add(potGrp);
    potGrp.add(piece((b) => {
      if (!war) {
        const col = 0xfcf8f0;
        const potProf = [
          [0.002, -0.26], [0.20, -0.26], [0.31, -0.08], [0.30, 0.12], [0.20, 0.23], [0.22, 0.25], [0.002, 0.24],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        const pGeo = new THREE.LatheGeometry(potProf, 64);
        const pp = pGeo.attributes.position;
        for (let i = 0; i < pp.count; i++) {
          const x = pp.getX(i), z = pp.getZ(i);
          const flute = 1 + 0.026 * Math.cos(Math.atan2(z, x) * 16);
          pp.setXYZ(i, x * flute, pp.getY(i), z * flute);
        }
        pushPaintedGeo(b, pGeo, (x, y, z) => {
          if (Math.abs(y - 0.24) < 0.018) return 0xeac062;
          if (Math.abs(y - 0.02) < 0.06) {
            const a = Math.atan2(z, x);
            if (Math.hypot(((a % (TAU / 6) + TAU / 6) % (TAU / 6)) - TAU / 12, (y - 0.02) * 2.4) < 0.09) return 0x3258b4;
          }
          return col;
        }, { matClass: 2, detail: 0 });

        setMatClass(2); setDetail(0);
        b.ball(0xeac062, 0.052, 2, 0, 0.29, 0);
        setMatClass(-1);
        pushSweptTube(b, [[-0.22, -0.02, 0], [-0.39, 0.12, 0], [-0.50, 0.19, 0]], (u) => lerp(0.062, 0.022, u), {
          tubularSegs: 20, radialSegs: 12, color: col, matClass: 2, detail: 0,
        });
        pushSweptTube(b, [[0.20, 0.18, 0], [0.40, 0.16, 0], [0.39, -0.10, 0], [0.22, -0.16, 0]], () => 0.024, {
          tubularSegs: 22, radialSegs: 10, color: col, matClass: 2, detail: 0,
        });
      } else {
        // Hard-Surface Robotic Cryo-Coolant Dispenser Unit: Hexagonal Pressure Chamber, Heatsink Fins, Servo Gimbal & Precision Injector Nozzle!
        setMatClass(1); setDetail(0);
        b.cyl(0x2e3d52, 0.25, 0.26, 0.48, 8, 0, 0.0, 0);
        b.cyl(0x526a88, 0.275, 0.275, 0.055, 8, 0, 0.21, 0);
        b.cyl(0x526a88, 0.275, 0.275, 0.055, 8, 0, -0.21, 0);
        for (let fn = 0; fn < 4; fn++) {
          const fa = (fn / 4) * TAU + 0.39;
          b.cbox(0x7692b4, 0.036, 0.38, 0.055, Math.cos(fa) * 0.26, 0.0, Math.sin(fa) * 0.26, 0.005, 0, -fa + Math.PI / 2, 0);
        }
        // Top Robotic Wrist Servo Drum + Hydraulic Strut Arm + Braided Feed Hose
        b.cyl(0x6c86a6, 0.11, 0.11, 0.16, 16, 0.06, 0.30, 0, Math.PI / 2, 0, 0);
        b.cbox(0xe2a234, 0.14, 0.038, 0.18, 0.06, 0.30, 0, 0.004);
        b.cbox(0x3a4d66, 0.12, 0.32, 0.10, 0.32, 0.04, 0, 0.010);
        pushSweptTube(b, [[0.14, 0.26, 0.08], [0.38, 0.18, 0.14], [0.34, -0.14, 0.08]], () => 0.022, {
          tubularSegs: 16, radialSegs: 8, color: 0x202c3c, matClass: 1, detail: 0,
        });
        // Multi-Stepped Machined Coolant Injector Nozzle Spout + Focusing Rings
        pushSweptTube(b, [[-0.22, -0.02, 0], [-0.38, 0.11, 0], [-0.51, 0.19, 0]], (u) => lerp(0.068, 0.024, u), {
          tubularSegs: 16, radialSegs: 8, squareness: 0.25, color: 0x88a4c6, matClass: 1, detail: 0,
        });
        b.torus(0xe2a234, 0.048, 0.008, -0.36, 0.095, 0, 0, Math.PI / 2, -0.65, 14);
        setMatClass(-1);
        b.gbox(0x62d8ff, 2.15, 0.028, 0.26, 0.028, 0, 0.0, 0.265);
        b.gball(0x72d8ff, 2.35, 0.024, 1, -0.51, 0.19, 0);
      }
    }));

    const teaStream = createDeformableTube(mat, {
      tubularSegs: 24,
      radialSegs: 8,
      radiusFn: (u) => lerp(0.021, 0.013, u),
      colorFn: (u) => (war ? lerpHex(0x38c8ff, 0xe4fcff, u * 0.65) : lerpHex(0xf69e2c, 0xffd878, u * 0.55)),
      glow: war ? 2.05 : 1.72,
    });
    spinGrp.add(teaStream.mesh);
    disposables.push(teaStream.geo);

    const steamGrp = piece((b) => addCloudSteamPlume(b, war, 0), false);
    steamGrp.position.set(cupX, 0.28, cupZ);
    spinGrp.add(steamGrp);

    const toastSteam = piece((b) => addCloudSteamPlume(b, war, 1), false);
    toastSteam.position.set(plateX - 0.06, 0.18, 0.04);
    spinGrp.add(toastSteam);

    const applyMorning = (t) => {
      spinGrp.rotation.y = -0.22 + Math.sin(t * 0.24) * 0.22;
      const melt = smoother(clamp((t - 1.0) / 6.5, 0, 1));
      butterPat.scale.set(1 + melt * 0.22, 1 - melt * 0.56, 1 + melt * 0.22);
      butterPool.scale.set(0.32 + melt * 0.88, 1, 0.32 + melt * 0.88);

      // Gentle hand-poured teapot tilt & fluid stream wobble!
      const pourBob = Math.sin(t * 1.45) * 0.032;
      potGrp.position.y = 0.78 + pourBob * 0.5;
      potGrp.rotation.z = 0.54 + pourBob;

      const wobbleX = Math.sin(t * 7.5) * 0.008;
      const wobbleZ = Math.cos(t * 6.8) * 0.008;
      teaStream.updatePoints([
        [cupX + 0.03, 0.68 + pourBob * 0.4, cupZ - 0.03],
        [cupX + 0.01 + wobbleX, 0.42, cupZ - 0.01 + wobbleZ],
        [cupX + wobbleX * 0.5, 0.13, cupZ - wobbleZ * 0.5],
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
        // Segmented Titanium Mecha-Chassis Armor Plating Bands, Dark Hydraulic Joint Seams & Glowing Ventral Bus!
        const plateSeam = Math.abs(Math.sin(u * Math.PI * 16)) > 0.92;
        const sideStripe = Math.abs(sa - 0.12) < 0.08 && Math.sin(u * Math.PI * 8) > 0;
        const hex = sa < -0.58 && Math.abs(ca) < 0.22
          ? 0x62d8ff
          : plateSeam
            ? 0x161e2c
            : sideStripe
              ? 0xdca032
              : sa < -0.20
                ? 0x243042
                : 0x4c6482;
        _c.setHex(hex);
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
      if (!war) {
        addGourmetRamenBowl(b, false);
        addGourmetRamenToppings(b, false);
        // Matching Chapter-0 woven-bamboo & crimson-silk carapace collar, donburi medallions, scallion rings & toasted sesame!
        setMatClass(3); setDetail(0);
        b.torus(0xc89652, 0.68, 0.028, 0, -0.18, 0, Math.PI / 2, 0, 0, 48);
        setMatClass(4);
        b.torus(0xc44834, 0.72, 0.018, 0, -0.12, 0, Math.PI / 2, 0, 0, 48);
        setMatClass(2);
        for (let m = 0; m < 12; m++) {
          const ma = (m / 12) * TAU;
          const mx = Math.cos(ma), mz = Math.sin(ma);
          b.torus(m % 2 === 0 ? 0xe2b454 : 0xc44b36, 0.058, 0.007, mx * 1.03, 0.16, mz * 1.03, -0.38, ma + Math.PI / 2, 0, 14);
          b.ball(0xfff4dc, 0.013, 1, mx * 1.04, 0.16, mz * 1.04);
        }
        for (let sc = 0; sc < 6; sc++) {
          const sa = sc * 1.08 + 0.4;
          const sr = 0.28 + (sc % 3) * 0.14;
          b.torus(sc % 2 === 0 ? 0x58b83c : 0xa6e268, 0.036, 0.009, Math.cos(sa) * sr, 0.255, Math.sin(sa) * sr, Math.PI / 2 + 0.12, sa, 0, 14);
        }
        for (let ss = 0; ss < 14; ss++) {
          const sa = ss * 2.39996;
          const sr = 0.18 + ((ss * 19) % 11) * 0.048;
          b.ball(ss % 4 === 0 ? 0x241c18 : 0xfaf0d2, 0.011, 1, Math.cos(sa) * sr, 0.252, Math.sin(sa) * sr, 1.45, 0.55, 0.85);
        }
        setMatClass(-1);
      } else {
        // Bespoke High-Detail 12-Sided Robotic Dorsal Cryo-Reactor & Neural Core Turret (replaces smooth ramen bowl in War!)
        const rProf = [
          [0.002, -0.22], [0.58, -0.22], [0.74, -0.06], [0.86, 0.16], [0.92, 0.30],
          [0.95, 0.35], [0.84, 0.35], [0.78, 0.12], [0.68, -0.04], [0.002, -0.04],
        ].map(([r, y]) => new THREE.Vector2(r, y));
        pushPaintedGeo(
          b,
          new THREE.LatheGeometry(rProf, 24),
          (x, y, z, nx, _ny, nz) => {
            if (y > 0.32) return 0x8ea8c6;
            const out = (nx * x + nz * z) > 0;
            if (!out) return y > 0.08 ? 0x243042 : 0x141c28;
            if (y > 0.18 && y < 0.23) return Math.sin(Math.atan2(z, x) * 16) > 0 ? 0xe2a234 : 0x18202c;
            return y > 0.08 ? 0x4c6482 : 0x2c3b50;
          },
          { matClass: 1, detail: 0 }
        );

        setMatClass(1); setDetail(0);
        // Copper induction rings + 12 external radial heatsink fins + 12 rim hex bolts!
        b.torus(0xd47c38, 0.81, 0.018, 0, 0.08, 0, Math.PI / 2, 0, 0, 36);
        b.torus(0x7692b4, 0.92, 0.020, 0, 0.28, 0, Math.PI / 2, 0, 0, 36);
        for (let fn = 0; fn < 12; fn++) {
          const fa = (fn / 12) * TAU;
          const cx = Math.cos(fa), cz = Math.sin(fa);
          b.cbox(0x6c86a6, 0.042, 0.30, 0.095, cx * 0.84, 0.14, cz * 0.84, 0.006, 0.32, -fa, 0);
          b.ball(0xc8dcf2, 0.020, 1, cx * 0.90, 0.36, cz * 0.90);
        }
        // 4 Heavy Articulated Hydraulic Clamp-Claws + Copper Purge Handwheels + Braided Coolant Hoses routing into the Mech Spine
        for (let cl = 0; cl < 4; cl++) {
          const ca = (cl / 4) * TAU + 0.65;
          const cx = Math.cos(ca), cz = Math.sin(ca);
          b.cbox(0x526a88, 0.13, 0.32, 0.16, cx * 0.86, 0.18, cz * 0.86, 0.012, 0.22, -ca, 0);
          b.cbox(0xe2a234, 0.10, 0.048, 0.18, cx * 0.84, 0.37, cz * 0.84, 0.004, 0, -ca, 0);
          if (cl % 2 === 0) {
            b.torus(0xd8823c, 0.048, 0.008, cx * 0.98, 0.18, cz * 0.98, 0, ca + Math.PI / 2, 0, 12);
          }
          pushSweptTube(
            b,
            [[cx * 0.92, 0.22, cz * 0.92], [cx * 1.04, 0.04, cz * 1.04], [cx * 0.78, -0.18, cz * 0.78]],
            () => 0.022,
            { tubularSegs: 12, radialSegs: 8, color: 0x202c3c, matClass: 1, detail: 0 }
          );
        }
        b.torus(0x465c78, 0.66, 0.024, 0, -0.14, 0, Math.PI / 2, 0, 0, 32);

        // Open Interior Turbine Core: 6 Copper/Steel Stator Spokes, Stepped Central Rotor Hub, 12 Micro-Capacitor Cages & Radar Mast!
        b.cyl(0x36485e, 0.22, 0.26, 0.18, 16, 0, 0.08, 0);
        b.cyl(0x7c98b8, 0.13, 0.16, 0.12, 16, 0, 0.22, 0);
        b.torus(0xd47c38, 0.18, 0.016, 0, 0.19, 0, Math.PI / 2, 0, 0, 24);
        b.torus(0x5c7696, 0.52, 0.020, 0, 0.14, 0, Math.PI / 2, 0, 0, 32);
        for (let sp = 0; sp < 6; sp++) {
          const sa = (sp / 6) * TAU;
          b.cbox(0x88a4c6, 0.048, 0.042, 0.56, Math.cos(sa) * 0.38, 0.14, Math.sin(sa) * 0.38, 0.005, 0, -sa, 0);
        }
        for (let cp = 0; cp < 12; cp++) {
          const ca = (cp / 12) * TAU + 0.26;
          const px = Math.cos(ca) * 0.52, pz = Math.sin(ca) * 0.52;
          b.cyl(0x465c78, 0.032, 0.036, 0.08, 10, px, 0.18, pz);
          b.torus(0x98b4d4, 0.034, 0.004, px, 0.23, pz, 0, ca, 0, 10);
        }
        // Rear Comms Radome Dish + Twin Whip Antennas
        b.cyl(0x5c7696, 0.14, 0.06, 0.06, 16, -0.28, 0.42, -0.58, -0.55, 0.3, 0);
        for (const s of [-1, 1]) {
          pushSweptTube(
            b,
            [[s * 0.38, 0.36, -0.52], [s * 0.46, 0.74, -0.68]],
            (u) => lerp(0.016, 0.005, u),
            { tubularSegs: 10, radialSegs: 6, color: 0xb4cce8, matClass: 1, detail: 0 }
          );
        }

        // Luminous Plasma Containment Rings, Central Turbine Core & 12 Glowing Micro-Capacitors!
        setMatClass(-1);
        b.gball(0x62d8ff, 2.35, 0.095, 2, 0, 0.28, 0, 1.1, 0.65, 1.1);
        b.torus(0xff78dc, 0.34, 0.012, 0, 0.17, 0, Math.PI / 2, 0, 0, 32);
        b.torus(0x62d8ff, 0.64, 0.010, 0, 0.20, 0, Math.PI / 2, 0, 0, 36);
        for (let cp = 0; cp < 12; cp++) {
          const ca = (cp / 12) * TAU + 0.26;
          b.gball(cp % 2 === 0 ? 0x62d8ff : 0xff78dc, 2.25, 0.022, 1, Math.cos(ca) * 0.52, 0.235, Math.sin(ca) * 0.52);
        }
        b.gball(0xffa43e, 2.25, 0.024, 1, 0.46, 0.74, -0.68);
      }
    }));
    creature.add(bowlCarapace);

    const bowlSteam = piece((b) => addCloudSteamPlume(b, war, 0), false);
    bowlSteam.position.set(0.10, 0.46, 0.08);
    bowlCarapace.add(bowlSteam);

    // 2. 4 Articulated Webbed Limbs (Market) / Dorsal Spinal Armor, Flank Harnesses & 4 Multi-Link Servo Legs (War)!
    creature.add(piece((b) => {
      if (!war) {
        const skinTop = 0xf4cf6c;
        const skinPad = 0xfdf0ca;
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
            { tubularSegs: 18, radialSegs: 12, color: (_u, ang) => (Math.sin(ang) < -0.2 ? skinPad : skinTop), matClass: 6, detail: 0 }
          );
          setMatClass(6); setDetail(0);
          b.ball(skinPad, 0.095, 2, ld.px, -0.34, ld.pz + 0.03, 1.15, 0.46, 1.25);
          const toes = ld.front ? 4 : 5;
          for (let ti = 0; ti < toes; ti++) {
            const ta = ld.yaw + ((ti / (toes - 1)) - 0.5) * 1.05;
            const tl = 0.13 + (ti === 1 || ti === 2 ? 0.03 : 0);
            pushSweptTube(
              b,
              [[ld.px, -0.34, ld.pz + 0.02], [ld.px + Math.sin(ta) * tl, -0.355, ld.pz + 0.02 + Math.cos(ta) * tl]],
              (u) => lerp(0.026, 0.015, u),
              { tubularSegs: 8, radialSegs: 8, color: skinPad, matClass: 6, detail: 0 }
            );
          }
          setMatClass(-1);
        }
      } else {
        // Hard-Surface Mecha Dorsal Vertebrae Plates, Flank Heatsink Cowlings, Copper Conduits & Multi-Piston Servo Legs!
        setMatClass(1); setDetail(0);
        // Overlapping titanium cervical/lumbar spine plates & chrome stabilizer rods
        for (let vp = 0; vp < 5; vp++) {
          const vz = 0.64 - vp * 0.11;
          b.cbox(vp % 2 === 0 ? 0x6c86a6 : 0x526a88, 0.26 - vp * 0.015, 0.055, 0.095, vp * 0.01, 0.34 - vp * 0.015, vz, 0.008, 0.18, 0, 0);
        }
        for (const s of [-1, 1]) {
          // Ribbed flank armor cowlings + slotted cooling vents + copper & braided hydraulic cable harnesses!
          b.cbox(0x465c78, 0.15, 0.18, 0.64, s * 0.58, -0.01, 0.10, 0.014, 0, 0, s * 0.25);
          b.cbox(0xe2a234, 0.065, 0.042, 0.40, s * 0.64, 0.04, 0.12, 0.004, 0, 0, s * 0.25);
          for (let lv = -2; lv <= 2; lv++) {
            b.cbox(0x161e2c, 0.04, 0.095, 0.045, s * 0.65, -0.02, 0.10 + lv * 0.10, 0.003, 0, 0, s * 0.25);
          }
          pushSweptTube(
            b,
            [[s * 0.52, 0.12, 0.54], [s * 0.64, 0.02, 0.12], [s * 0.56, -0.08, -0.34]],
            () => 0.018,
            { tubularSegs: 16, radialSegs: 8, color: 0xd47c38, matClass: 1, detail: 0 }
          );
          pushSweptTube(
            b,
            [[s * 0.48, 0.16, 0.52], [s * 0.61, 0.08, 0.12], [s * 0.52, -0.02, -0.32]],
            () => 0.013,
            { tubularSegs: 16, radialSegs: 6, color: 0x98b4d4, matClass: 1, detail: 0 }
          );
        }
        for (const ld of [
          { s: 1, front: true, x: 0.46, y: -0.13, z: 0.46, px: 0.44, pz: 0.78, yaw: -0.36 },
          { s: -1, front: true, x: -0.46, y: -0.13, z: 0.46, px: -0.38, pz: 0.78, yaw: 0.40 },
          { s: 1, front: false, x: 0.54, y: -0.17, z: -0.32, px: 0.66, pz: -0.12, yaw: -0.22 },
          { s: -1, front: false, x: -0.46, y: -0.17, z: -0.34, px: -0.60, pz: -0.18, yaw: 0.28 },
        ]) {
          const kx = (ld.x + ld.px) * 0.5 + ld.s * 0.12;
          const ky = -0.21;
          const kz = (ld.z + ld.pz) * 0.5;
          // Shoulder & Knee cylindrical servo drums with amber end-caps & hex bolts
          b.cyl(0x6c86a6, 0.10, 0.10, 0.15, 16, ld.x, ld.y, ld.z, 0, 0, Math.PI / 2);
          b.cyl(0x88a4c6, 0.084, 0.084, 0.15, 16, kx, ky, kz, 0, ld.yaw, Math.PI / 2);
          b.cyl(0xe2a234, 0.048, 0.048, 0.165, 12, kx, ky, kz, 0, ld.yaw, Math.PI / 2);
          // Beveled upper & lower robotic leg armor housings + dual chrome hydraulic pistons + shock coil!
          pushSweptTube(b, [[ld.x, ld.y, ld.z], [kx, ky, kz]], () => 0.098, {
            tubularSegs: 8, radialSegs: 6, squareness: 0.45, color: 0x384a62, matClass: 1, detail: 0,
          });
          pushSweptTube(b, [[kx, ky, kz], [ld.px, -0.32, ld.pz]], () => 0.086, {
            tubularSegs: 8, radialSegs: 6, squareness: 0.45, color: 0x5c7696, matClass: 1, detail: 0,
          });
          pushSweptTube(b, [[ld.x + ld.s * 0.07, ld.y + 0.05, ld.z], [ld.px + ld.s * 0.05, -0.27, ld.pz]], () => 0.020, {
            tubularSegs: 8, radialSegs: 8, color: 0xdceaf8, matClass: 1, detail: 0,
          });
          for (let sc = 0; sc < 3; sc++) {
            const su = 0.25 + sc * 0.20;
            b.torus(
              0xd47c38, 0.030, 0.006,
              lerp(ld.x + ld.s * 0.07, ld.px + ld.s * 0.05, su),
              lerp(ld.y + 0.05, -0.27, su),
              lerp(ld.z, ld.pz, su),
              Math.PI / 2, 0, 0, 12
            );
          }
          // Mechanical ankle clevis + foot housing + 3 articulated steel talons
          b.cbox(0x283648, 0.20, 0.072, 0.23, ld.px, -0.335, ld.pz + 0.02, 0.010, 0, ld.yaw, 0);
          b.cbox(0x7c98b8, 0.14, 0.028, 0.14, ld.px, -0.295, ld.pz + 0.01, 0.006, 0, ld.yaw, 0);
          for (let ti = -1; ti <= 1; ti++) {
            const ta = ld.yaw + ti * 0.42;
            b.cbox(
              ti === 0 ? 0xe2a234 : 0x8ea8c6,
              0.044, 0.034, 0.13,
              ld.px + Math.sin(ta) * 0.145, -0.348, ld.pz + 0.02 + Math.cos(ta) * 0.145,
              0.005, 0.12, ta, 0
            );
          }
          setMatClass(-1);
          b.gball(0x62d8ff, 2.15, 0.022, 1, kx + ld.s * 0.082, ky, kz);
          setMatClass(1);
        }
        setMatClass(-1);
      }
    }));

    // 3. Live-Curling Speckled Golden Tail (Market) / Segmented Armored Mecha-Conduit Tail & 5-Vane Thruster Fin (War)!
    const tailTube = createDeformableTube(mat, {
      tubularSegs: 48,
      radialSegs: 18,
      radiusFn: (u) => lerp(0.24, 0.072, u) * (war ? (1 + Math.sin(u * Math.PI * 22) * 0.085) : 1),
      colorFn: (u, ang) => {
        if (war) {
          if (Math.abs(Math.sin(u * Math.PI * 22)) > 0.84) return 0x141c28;
          if (Math.abs(Math.sin(u * Math.PI * 11)) < 0.09 && ang > 0.3) return 0xdca032;
          if (Math.abs(ang - 1.57) < 0.28) return 0x88a4c6;
          return Math.sin(ang) < -0.3 ? 0x222e3e : 0x4c6482;
        }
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
        // High-Detail Robotic 5-Vane Tail Plasma Thruster & Heatsink Stabilizer Assembly!
        setMatClass(1); setDetail(0);
        b.cyl(0x6c86a6, 0.072, 0.088, 0.12, 12, 0, 0.04, 0);
        b.torus(0xdca032, 0.082, 0.010, 0, 0.06, 0, Math.PI / 2, 0, 0, 14);
        for (const [vx, vy, rotZ] of [[0, 0.22, 0], [-0.11, 0.19, 0.42], [0.11, 0.19, -0.42], [-0.20, 0.14, 0.82], [0.20, 0.14, -0.82]]) {
          b.cbox(0x465c78, 0.028, 0.26, 0.095, vx, vy, 0.02, 0.005, 0, 0, rotZ);
        }
        setMatClass(-1);
        for (const [vx, vy, rotZ] of [[0, 0.24, 0], [-0.12, 0.20, 0.42], [0.12, 0.20, -0.42], [-0.21, 0.15, 0.82], [0.21, 0.15, -0.82]]) {
          b.gbox(Math.abs(rotZ) < 0.2 ? 0x62d8ff : 0xff78dc, 2.15, 0.016, 0.22, 0.035, vx, vy, 0.055, 0, 0, rotZ);
        }
      }
    }));
    creature.add(tailFinGrp);

    // 4. Porcelain Teacup on Bamboo Coaster (Market) / Docked Robotic Cryo-Coolant Station with Valve & Gauge (War)!
    const { cupWrap, tea } = buildArtisanalTeacup(piece, mat, disposables, war, false);
    if (war) {
      cupWrap.add(piece((b) => {
        setMatClass(1); setDetail(0);
        // External mini pressure-gauge dial + red/amber shutoff valve wheel + umbilical coupling on the Coolant Cell!
        b.cyl(0xdca032, 0.052, 0.055, 0.036, 16, -0.26, 0.06, 0.08, 0, 0.3, Math.PI / 2);
        b.torus(0xe25234, 0.052, 0.009, -0.18, 0.15, -0.21, 0.4, 0.6, 0, 14);
        pushSweptTube(
          b,
          [[-0.24, -0.08, -0.14], [-0.42, -0.12, -0.24], [-0.58, -0.11, -0.18]],
          () => 0.016,
          { tubularSegs: 12, radialSegs: 6, color: 0xd47c38, matClass: 1, detail: 0 }
        );
        setMatClass(-1);
        b.gball(0x62d8ff, 2.15, 0.036, 1, -0.28, 0.06, 0.08, 0.35, 1.0, 1.0);
      }));
    }
    cupWrap.position.set(1.12, -0.24, 0.18);
    cupWrap.rotation.y = 1.18;
    creature.add(cupWrap);

    const cupSteam = piece((b) => addCloudSteamPlume(b, war, 1), false);
    cupSteam.position.set(1.12, 0.05, 0.18);
    creature.add(cupSteam);

    // 5. Sculpted Head + 6 Breathing Scallion Gills (Market) / Multi-Piece Mecha Head Armor, Optic Bezels & 4-Fin Radiator Gill Racks (War)!
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 0.16, 0.84);
    creature.add(headGrp);
    headGrp.add(piece((b) => {
      addHighDetailNewtHead(b, war);
      if (war) {
        // Multi-Layered Brushed-Titanium Mecha Cranial Plates, Brow Rangefinder, Jaw Pistons, Nasal Louvers & Optic Gimbal Bezels!
        setMatClass(1); setDetail(0);
        // Segmented crown & parietal armor plates with crisp dark seam gaps + hex rivets
        b.cbox(0x5c7696, 0.62, 0.085, 0.34, 0, 0.275, -0.06, 0.014, 0.08, 0, 0);
        b.cbox(0x7692b4, 0.50, 0.075, 0.30, 0, 0.245, 0.24, 0.014, 0.22, 0, 0);
        b.cbox(0x88a4c6, 0.34, 0.062, 0.26, 0, 0.175, 0.46, 0.012, 0.34, 0, 0);
        // Forehead V-fin crest + central optical rangefinder pod
        b.cbox(0xe2a234, 0.08, 0.055, 0.36, 0, 0.32, 0.06, 0.006, 0.14, 0, 0);
        b.cbox(0x36485e, 0.18, 0.058, 0.16, 0, 0.295, 0.28, 0.008, 0.22, 0, 0);
        for (const s of [-1, 1]) {
          b.cbox(0xdca032, 0.028, 0.085, 0.22, s * 0.18, 0.31, 0.02, 0.004, 0.16, 0, -s * 0.42);
          // Nasal intake louvers on snout
          b.cbox(0x161e2c, 0.075, 0.022, 0.048, s * 0.11, 0.145, 0.56, 0.003, 0.35, s * 0.2, 0);
          // Bolted circular titanium optic gimbal bezel framing each 41-starlight eye!
          b.torus(0x8ea8c6, 0.175, 0.020, s * 0.31, 0.055, 0.33, 0.12, s * 0.52, 0, 24);
          // Articulated lower mandible armor + dual chrome cheek hydraulic jaw-pistons & ear servo-drum!
          b.cyl(0x7c98b8, 0.078, 0.078, 0.09, 16, s * 0.50, -0.01, -0.06, 0, 0, Math.PI / 2);
          b.cyl(0xd47c38, 0.042, 0.042, 0.105, 12, s * 0.50, -0.01, -0.06, 0, 0, Math.PI / 2);
          b.cbox(0x465c78, 0.095, 0.115, 0.38, s * 0.46, -0.10, 0.16, 0.010, 0.08, s * 0.22, 0);
          pushSweptTube(
            b,
            [[s * 0.51, 0.04, -0.04], [s * 0.44, -0.09, 0.28]],
            () => 0.018,
            { tubularSegs: 8, radialSegs: 8, color: 0xdceaf8, matClass: 1, detail: 0 }
          );
          for (const rz of [-0.14, 0.16]) {
            b.ball(0xc8dcf2, 0.015, 1, s * 0.24, 0.30, rz);
          }
        }
        setMatClass(-1);
        b.gbox(0x62d8ff, 2.25, 0.12, 0.022, 0.03, 0, 0.295, 0.365, 0.22, 0, 0);
        b.gbox(0xff78dc, 2.15, 0.22, 0.018, 0.03, 0, 0.11, 0.59, 0.34, 0, 0);
      }
    }));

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
            // High-Detail 4-Blade Stacked Copper & Titanium Heatsink Radiator Gill Rack!
            setMatClass(1); setDetail(0);
            b.cyl(0x7692b4, 0.052, 0.052, 0.072, 12, 0, 0, 0, Math.PI / 2, 0, 0);
            b.cbox(0x4c6482, L * 0.92, 0.082, 0.052, side * L * 0.45, L * 0.22, -0.05, 0.008, 0, 0, side * 0.45);
            for (let fn = 1; fn <= 4; fn++) {
              const fu = fn / 4.5;
              b.cbox(
                fn % 2 === 0 ? 0xd47c38 : 0x98b4d4,
                0.024, 0.105, 0.064,
                side * L * fu * 0.88, L * fu * 0.44, -0.05 - fu * 0.03,
                0.003, 0, 0, side * 0.45
              );
            }
            b.cbox(0xe2a234, 0.048, 0.092, 0.060, side * L * 0.86, L * 0.43, -0.08, 0.004, 0, 0, side * 0.45);
            setMatClass(-1);
            b.gbox(gi === 1 ? 0x62d8ff : 0xff78dc, 2.15, L * 0.76, 0.034, 0.058, side * L * 0.45, L * 0.22, -0.05, 0, 0, side * 0.45);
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

      // Tail curls lovingly around the outer perimeter of the warm teacup without clipping the cup or ribs!
      const hug = sleepK * 0.06 + Math.sin(t * 0.8) * 0.015;
      /** @type {Array<[number, number, number]>} */
      const tPts = [
        [0.22, -0.12, -0.66],
        [1.02, -0.24, -0.64],
        [1.74 - hug, -0.26, -0.02],
        [1.62 - hug, -0.25, 0.64 + hug * 0.25],
        [1.02, -0.23, 0.74 - hug * 0.20],
      ];
      tailTube.updatePoints(tPts);
      tailFinGrp.position.set(0.95, -0.19, 0.75 - hug * 0.20);
      tailFinGrp.rotation.set(0.42, -1.28, 0.32 + breath * 0.045);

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
