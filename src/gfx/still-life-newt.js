// @ts-check
// Scene II — Ultra-Detailed 3D Anatomical Newt ('realistic_newt'):
// 180x48 (8,800+ vertex) pebbled & ribbed amphibian trunk/tail with vertebral beads & fluted caudal fin scallops,
// 64x42 socketed skull with slit-pupil bronze-gold eyes & 30 feathery 2nd-order gill filaments, webbed 4-toe limbs,
// walking deliberately leftward as an invisible clockwise-turning plane carries its glowing footstep ripples.
import * as THREE from 'three';
import { Builder, setSoft, setMatClass, setDetail } from './build.js';
import { Theme } from '../core/theme.js';
import { clamp, lerp, smooth } from '../core/util.js';
import { pushSweptTube, pushPaintedGeo, lerpHex, smoother } from './still-life-sculpt.js';
import { studioMat } from './still-life-acts.js';

const TAU = Math.PI * 2;
const _c = new THREE.Color();
const _footWorld = new THREE.Vector3();

/**
 * Ultra-detailed 180x48 anatomical Salamander/Newt trunk & tail mesh (+0.92 neck -> -1.86 tail tip):
 * 12 costal rib muscles, raised dorsal vertebral beads, fluted translucent-amber fin scallops, multi-scale 3D
 * granular skin pebbles + honey-gold glandular tubercles, gular fold, and warm terracotta-to-cream relief.
 *
 * @param {boolean} war
 * @param {THREE.Material} mat
 */
function createSculptedNewtTrunkAndTail(war, mat) {
  const axialSegs = 180;
  const radialSegs = 48;
  const cols = radialSegs + 1;
  const rows = axialSegs + 1;
  const zNeck = 0.92;
  const zTail = -1.86;

  const vCount = rows * cols;
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const fx = new Float32Array(vCount * 4);
  const indices = [];
  const tid = war ? (9 + 32 * 1) : (0 + 32 * 6);

  for (let i = 0; i < rows; i++) {
    const u = i / axialSegs;
    const z = lerp(zNeck, zTail, u);

    let rx = 0.01, ry = 0.01, yOff = 0, crest = 0;
    if (u < 0.09) {
      const nu = u / 0.09;
      const gular = 1 - 0.06 * Math.exp(-((nu - 0.45) ** 2) / 0.04);
      rx = lerp(0.168, 0.218, smooth(nu)) * gular;
      ry = lerp(0.148, 0.188, smooth(nu)) * gular;
      yOff = lerp(0.03, 0.04, nu);
      crest = 0.032 * nu;
    } else if (u < 0.48) {
      const tu = (u - 0.09) / 0.39;
      const arch = Math.sin(tu * Math.PI);
      const girdle = Math.exp(-((tu - 0.08) ** 2) / 0.008) * 0.042 + Math.exp(-((tu - 0.90) ** 2) / 0.009) * 0.038;
      const ribWave = Math.cos(tu * Math.PI * 24);
      const ribs = 1 + 0.122 * ribWave * arch;
      rx = (0.198 + 0.070 * arch + girdle) * ribs;
      ry = (0.175 + 0.054 * arch + girdle * 0.6) * (1 + 0.060 * ribWave * arch);
      yOff = 0.044 * arch + 0.015;
      const scallop = 0.68 + 0.32 * Math.abs(Math.sin(tu * Math.PI * 22));
      crest = (0.048 + 0.046 * arch) * scallop;
    } else {
      const qu = (u - 0.48) / 0.52;
      const taper = 1 - qu;
      const myomere = 1 + 0.072 * Math.cos(qu * Math.PI * 34) * taper;
      rx = Math.max(0.004, 0.182 * Math.pow(taper, 1.35) * 0.74 * myomere);
      const bladeSwell = Math.sin(Math.min(1, qu * 1.12) * Math.PI) * 0.102;
      ry = Math.max(0.005, 0.165 * Math.pow(taper, 0.82) + bladeSwell);
      yOff = 0.015 * (1 - qu);
      crest = 0.082 * Math.sin(qu * Math.PI) * (0.70 + 0.30 * Math.abs(Math.sin(qu * Math.PI * 26)));
    }

    if (i === axialSegs) { rx = 0.002; ry = 0.002; crest = 0; }

    for (let j = 0; j < cols; j++) {
      const ang = (j / radialSegs) * TAU;
      const ca = Math.cos(ang), sa = Math.sin(ang);

      const topPinch = sa > 0.28 ? Math.pow((sa - 0.28) / 0.72, 1.85) : 0;
      const flankFold = 1 + 0.10 * Math.exp(-((sa + 0.20) ** 2) / 0.040);
      const bellyFlat = sa < -0.24 ? 0.78 + 0.03 * Math.cos(z * 26) : 1.0;

      const spotField = sa > -0.06 ? Math.sin(z * 14.5 + ang * 3.0) * Math.cos(z * 9.2 - ang * 4.0) : -1;
      const isSpot = spotField > 0.44 ? clamp((spotField - 0.44) / 0.30, 0, 1) : 0;
      const pebble = sa > -0.18 ? Math.max(0, Math.sin(z * 52 + ang * 15) * Math.cos(z * 39 - ang * 13)) * 0.024 : 0;
      const spineBead = sa > 0.82 ? Math.max(0, Math.cos(z * 38)) * 0.018 * ((sa - 0.82) / 0.18) : 0;

      // In War mode: angled overlapping biomechanical chevron armor plates, recessed hydraulic expansion seams,
      // longitudinal dorsal neural-rail housing, and pleated ventral flex-plating!
      const plateWave = Math.cos(z * 21.0 + Math.abs(sa - 0.12) * 2.35);
      const warSeam = war ? smooth(clamp((-plateWave - 0.62) / 0.30, 0, 1)) : 0;
      const warBevel = war ? smooth(clamp((plateWave - 0.66) / 0.28, 0, 1)) : 0;
      const warChine = war ? Math.exp(-(((Math.abs(sa) - 0.30) / 0.09) ** 2)) * 0.018 : 0;
      const bump = war
        ? (1 - warSeam * 0.058 + warBevel * 0.020)
        : (1 + isSpot * 0.075 + pebble);

      const px = ca * rx * (1 - topPinch * (war ? 0.46 : 0.54)) * flankFold * bump + Math.sign(ca) * warChine;
      const py = yOff + sa * ry * bellyFlat * bump + topPinch * crest + (war ? warBevel * 0.008 : spineBead);

      const idx = i * cols + j;
      pos[idx * 3] = px;
      pos[idx * 3 + 1] = py;
      pos[idx * 3 + 2] = z;

      if (!war) {
        let hex = 0xa85830;
        if (topPinch > 0.20) {
          hex = lerpHex(0xc46e3c, 0xffdc74, clamp(topPinch * 1.2 + spineBead * 14, 0, 1));
        } else if (sa < -0.28) {
          const bu = clamp((-sa - 0.28) / 0.65, 0, 1);
          hex = lerpHex(0xf49842, 0xfef4dc, bu * 0.88);
        } else if (sa < -0.06) {
          const lu = clamp((-sa - 0.06) / 0.22, 0, 1);
          hex = lerpHex(0xb46236, 0xf6a248, lu);
        } else {
          if (u >= 0.09 && u < 0.48) {
            const tu = (u - 0.09) / 0.39;
            const ribCrown = 0.5 + 0.5 * Math.cos(tu * Math.PI * 24);
            hex = lerpHex(0x8a4424, 0xcc7842, clamp(ribCrown + pebble * 6, 0, 1));
          } else {
            hex = lerpHex(0x944b29, 0xc67240, clamp(0.5 + 0.5 * ca + pebble * 5, 0, 1));
          }
          if (isSpot > 0.05) {
            hex = lerpHex(hex, 0xffe27c, smooth(isSpot));
          }
        }
        _c.setHex(hex);
      } else {
        let hex = 0x435368;
        if (sa < -0.34) {
          const pleat = 0.5 + 0.5 * Math.cos(z * 38);
          hex = lerpHex(0x1b222c, 0x2b3646, pleat * 0.65);
        } else if (warSeam > 0.35) {
          hex = warSeam > 0.78 && Math.abs(sa - 0.15) < 0.25 ? 0xd8823c : lerpHex(0x3e4d62, 0x19202a, warSeam);
        } else if (sa > 0.72) {
          hex = sa > 0.90 ? (Math.cos(z * 28) > 0.3 ? 0xe2a234 : 0x26303e) : 0x7c98b8;
        } else {
          hex = lerpHex(0x3f4f64, 0x748eae, clamp(warBevel * 0.65 + (sa > 0.18 ? 0.32 : 0), 0, 1));
        }
        _c.setHex(hex);
      }
      col[idx * 3] = _c.r;
      col[idx * 3 + 1] = _c.g;
      col[idx * 3 + 2] = _c.b;

      fx[idx * 4] = z * 0.5;
      fx[idx * 4 + 1] = (j / radialSegs) * 0.5;
      // Wet amphibian specular sheen (`matClass = 2`) in Market; rubber ventral / brushed-plate dorsal in War!
      fx[idx * 4 + 2] = !war
        ? (sa > 0.18 ? (0 + 32 * 2) : tid)
        : (sa < -0.34 ? (0 + 32 * 9) : warSeam > 0.4 ? (15 + 32 * 1) : tid);
      fx[idx * 4 + 3] = 0;
    }
  }

  for (let i = 0; i < axialSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j, b = a + 1, c = (i + 1) * cols + j, d = c + 1;
      if (war) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
  geo.computeVertexNormals();

  const basePos = new Float32Array(pos);
  const baseNor = new Float32Array(geo.attributes.normal.array);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  return { mesh, geo, basePos, baseNor };
}

/**
 * Continuous sculpted Crested-Newt Dorsal & Caudal Fin Membrane (`+0.74` -> `-1.82`) with 24 embossed fin-ray ribs,
 * pelvic waist dip, scalloped sunlit golden-amber margin, and live phase-lagged silk ribbon undulation!
 * @param {boolean} war
 * @param {THREE.Material} mat
 */
function createUndulatingFinRibbon(war, mat) {
  const axialSegs = 128;
  const radialSegs = 10;
  const cols = radialSegs + 1;
  const rows = axialSegs + 1;
  const vCount = rows * cols;
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const fx = new Float32Array(vCount * 4);
  const vFrac = new Float32Array(vCount);
  const indices = [];
  const tid = war ? (9 + 32 * 1) : (0 + 32 * 7);

  for (let i = 0; i < rows; i++) {
    const u = i / axialSegs;
    const z = lerp(0.74, -1.82, u);
    const baseY = u < 0.45
      ? 0.195 + Math.sin((u / 0.45) * Math.PI) * 0.048
      : lerp(0.175, 0.012, (u - 0.45) / 0.55);
    // Crested-newt profile: dorsal crest -> slight pelvic dip at u=0.45 -> broad leaf-like caudal fin -> pointed tip!
    const env = u < 0.45
      ? Math.sin((u / 0.45) * Math.PI) * 0.115
      : Math.sin(((u - 0.45) / 0.55) * Math.PI) * 0.135;
    const scallop = 0.78 + 0.22 * Math.cos(u * Math.PI * 44);
    const finH = (i === 0 || i === axialSegs) ? 0.002 : Math.max(0.004, env * scallop);
    const rayRib = 1 + 0.36 * Math.max(0, Math.cos(u * Math.PI * 44));

    for (let j = 0; j < cols; j++) {
      const ang = (j / radialSegs) * TAU;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      // Tall thin blade cross-section (`v` = 0 at root `sa=-1`, `v` = 1 at top crest `sa=+1`)
      const v = 0.5 + 0.5 * sa;
      const thick = 0.011 * (1 - v * 0.68) * rayRib;
      const idx = i * cols + j;
      pos[idx * 3] = ca * thick;
      pos[idx * 3 + 1] = baseY + v * finH;
      pos[idx * 3 + 2] = z;
      vFrac[idx] = v;

      if (!war) {
        const cRoot = 0xc46836;
        const cMid = rayRib > 1.2 ? 0xffd264 : 0xf29e3e;
        const cTip = 0xfff0a2;
        _c.setHex(v < 0.55 ? lerpHex(cRoot, cMid, v / 0.55) : lerpHex(cMid, cTip, (v - 0.55) / 0.45));
      } else {
        const isStrut = rayRib > 1.22;
        const cWeb = lerpHex(0x1b232e, 0x344254, v);
        _c.setHex(v > 0.80 ? 0xff8ae2 : isStrut ? 0x627894 : cWeb);
      }
      col[idx * 3] = _c.r;
      col[idx * 3 + 1] = _c.g;
      col[idx * 3 + 2] = _c.b;

      fx[idx * 4] = z * 0.5;
      fx[idx * 4 + 1] = v * 0.5;
      fx[idx * 4 + 2] = war && v > 0.78 ? (0 + 32 * 2) : tid;
      fx[idx * 4 + 3] = 0;
    }
  }

  for (let i = 0; i < axialSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j, b = a + 1, c = (i + 1) * cols + j, d = c + 1;
      if (war) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
  geo.computeVertexNormals();

  const basePos = new Float32Array(pos);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return { mesh, geo, basePos, vFrac };
}

/**
 * Scene II — "The Realistic Newt" ('realistic_newt')
 * @param {0 | 1} [layerOverride]
 */
export function buildRealisticNewtPiece(layerOverride) {
  const prevIdx = Theme.idx, prevName = Theme.name;
  const war = (layerOverride ?? Theme.idx) === 1;
  Theme.idx = war ? 1 : 0;
  Theme.name = war ? 'horror' : 'cozy';

  const mat = studioMat(war, { rim: war ? 0.28 : 0.22 });
  if (war) mat.userData.war.value.set(2.0, 4.1, 0.28, -4.0);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group();
  /** @type {Array<{ dispose: () => void }>} */
  const disposables = [mat, glowMat];

  /** @param {(b: Builder) => void} fn */
  const piece = (fn, shadow = true) => {
    const b = new Builder();
    b.ao = war ? 0.20 : 0.10;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 0.85 : 1.25);

    const stageTilt = new THREE.Group();
    const leftTilt = new THREE.Vector3(-0.14, 0.985, 0.10).normalize();
    stageTilt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), leftTilt);
    root.add(stageTilt);

    // 1. Film-Shallow Water Horizon (`ripplePlaneGrp` at `y = -0.434`, zero solid occlusion mesh so 100% of the
    //    newt's 4-toe webbed paws stay ON TOP and completely visible!):
    //    Ripples trigger via an exact sole-touchdown height check (`_footWorld.y <= 0.015`) so each ripple blooms
    //    only at the exact instant a paw touches down onto the shallow water film and streams backward!
    const ripplePlaneGrp = new THREE.Group();
    ripplePlaneGrp.position.set(0, -0.434, 0);
    stageTilt.add(ripplePlaneGrp);

    const RIPPLE_COUNT = 18;
    /** @type {Array<{ grp: THREE.Group, bornT: number, active: boolean, x0: number, z0: number }>} */
    const ripplePool = [];
    for (let i = 0; i < RIPPLE_COUNT; i++) {
      const rp = piece((b) => {
        const col = war ? 0xff78dc : 0xffd87c;
        const col2 = war ? 0x9e3b86 : 0xe89238;
        pushSweptTube(
          b,
          Array.from({ length: 28 }, (_, k) => [Math.cos((k / 28) * TAU), 0, Math.sin((k / 28) * TAU)]),
          () => 0.011,
          { closed: true, tubularSegs: 44, radialSegs: 6, color: col, glow: 1.75 }
        );
        pushSweptTube(
          b,
          Array.from({ length: 22 }, (_, k) => [Math.cos((k / 22) * TAU) * 0.64, 0, Math.sin((k / 22) * TAU) * 0.64]),
          () => 0.008,
          { closed: true, tubularSegs: 36, radialSegs: 6, color: col2, glow: 1.35 }
        );
      }, false);
      rp.visible = false;
      ripplePlaneGrp.add(rp);
      ripplePool.push({ grp: rp, bornT: -99, active: false, x0: 0, z0: 0 });
    }

    // 2. Ultra-Detailed 3D Anatomical Newt staying CENTERED while walking SCREEN-LEFT
    const HEADING_YAW = -0.62;
    const BACK_X = -Math.sin(HEADING_YAW);
    const BACK_Z = -Math.cos(HEADING_YAW);
    const newtHeading = new THREE.Group();
    newtHeading.rotation.y = HEADING_YAW;
    newtHeading.position.set(-0.08, -0.14, 0.22);
    stageTilt.add(newtHeading);

    const bodySkin = createSculptedNewtTrunkAndTail(war, mat);
    disposables.push(bodySkin.geo);
    newtHeading.add(bodySkin.mesh);

    const finRibbon = createUndulatingFinRibbon(war, mat);
    disposables.push(finRibbon.geo);
    newtHeading.add(finRibbon.mesh);

    // High-Resolution (64x42) Socketed Amphibian Skull + Slit-Pupil Iris + 30 Feathery 2nd-Order Gill Filaments!
    const skullGrp = new THREE.Group();
    newtHeading.add(skullGrp);
    skullGrp.add(piece((b) => {
      if (!war) {
        const skGeo = new THREE.SphereGeometry(0.218, 64, 42);
        const sp = skGeo.attributes.position;
        for (let i = 0; i < sp.count; i++) {
          const ux = sp.getX(i) / 0.218;
          const uy = sp.getY(i) / 0.218;
          const uz = sp.getZ(i) / 0.218;
          const snoutTaper = uz > 0 ? 1 - 0.23 * uz * uz : 1 + 0.09 * (-uz);
          let x = ux * 0.208 * snoutTaper;
          let y = uy * 0.115 * (uz > 0.1 ? 1 - 0.22 * uz : 1);
          let z = uz * 0.278 + 0.15;
          const brow = Math.exp(-((Math.abs(ux) - 0.62) ** 2) / 0.07) * Math.exp(-((uz - 0.16) ** 2) / 0.20) * Math.max(0, uy);
          const paro = Math.exp(-((Math.abs(ux) - 0.72) ** 2) / 0.09) * Math.exp(-((uz + 0.45) ** 2) / 0.16) * Math.max(0, uy + 0.2);
          const pebble = uy > -0.2 ? Math.max(0, Math.sin(x * 58 + z * 48) * Math.cos(x * 42 - z * 52)) * 0.0045 : 0;
          y += brow * 0.038 + paro * 0.030 + pebble;
          x += Math.sign(ux) * (paro * 0.026 + pebble * 0.5);
          sp.setXYZ(i, x, y + 0.022, z);
        }
        pushPaintedGeo(b, skGeo, (x, y, z) => {
          if (y < -0.022) return lerpHex(0xf69e46, 0xfef4dc, clamp((-y - 0.022) / 0.065, 0, 1));
          if (y < 0.012) return lerpHex(0xb86638, 0xf6a248, clamp((0.012 - y) / 0.034, 0, 1));
          const browSpot = Math.exp(-((Math.abs(x) - 0.13) ** 2) / 0.0022) * Math.exp(-((z - 0.16) ** 2) / 0.018);
          const speckle = Math.max(0, Math.sin(x * 42 + z * 36) * Math.cos(x * 28 - z * 33) - 0.45);
          const base = lerpHex(0xa6562e, 0xcf7b44, clamp((y + 0.02) / 0.12, 0, 1));
          return lerpHex(base, 0xffe27c, clamp(browSpot * 0.92 + speckle * 1.4, 0, 1));
        }, { matClass: 6, detail: 0 });

        // Sculpted mouth labial groove, raised nostril rims, & parotoid pore clusters
        pushSweptTube(
          b,
          [[-0.145, -0.002, 0.16], [-0.09, -0.008, 0.31], [0, -0.004, 0.422], [0.09, -0.008, 0.31], [0.145, -0.002, 0.16]],
          () => 0.0065,
          { tubularSegs: 20, radialSegs: 6, color: 0x6c3016, matClass: 2, detail: 0 }
        );
        setMatClass(6); setDetail(0);
        for (const s of [-1, 1]) {
          b.ball(0xffda72, 0.046, 2, s * 0.160, 0.094, -0.02, 0.85, 0.58, 1.45);
          for (let p = 0; p < 4; p++) {
            b.ball(0xc46e38, 0.009, 1, s * (0.168 + (p % 2) * 0.012), 0.112 - p * 0.006, -0.05 + p * 0.026);
          }
          // Golden supraorbital skin tubercles along brow arch
          for (let tb = 0; tb < 3; tb++) {
            b.ball(0xffe68a, 0.0075, 1, s * (0.118 + tb * 0.010), 0.108 - tb * 0.004, 0.12 + tb * 0.042);
          }
          b.torus(0xd88846, 0.015, 0.005, s * 0.058, 0.042, 0.404, 0.4, s * 0.3, 0, 12);
          b.ball(0x52220e, 0.011, 1, s * 0.058, 0.041, 0.408);
        }
        // Subtle glistening water-dew micro-droplets on amphibian snout & crown
        for (const [dx, dy, dz] of [[0.035, 0.126, 0.18], [-0.052, 0.118, 0.08], [0.022, 0.088, 0.31]]) {
          b.gball(0xfff6dc, 1.85, 0.0065, 1, dx, dy, dz);
        }

        // Detailed Amphibian Eyes: upper/lower eyelid folds + golden-amber iris + horizontal oval pupil + dual catchlights!
        setMatClass(8); setDetail(0);
        for (const s of [-1, 1]) {
          b.torus(0xda8a46, 0.062, 0.011, s * 0.146, 0.064, 0.194, 0, s * 0.92, 0.12, 20);
          b.ball(0xffcf58, 0.062, 2, s * 0.150, 0.064, 0.196, 0.92, 0.95, 1.15);
          b.ball(0x0c090c, 0.049, 2, s * 0.164, 0.065, 0.204, 0.92, 0.68, 1.16);
          b.gball(0xffffff, 2.15, 0.018, 1, s * 0.177, 0.086, 0.226);
          b.gball(0xffe69c, 1.65, 0.010, 1, s * 0.172, 0.048, 0.180);
        }

        // 6 Branched Gill Rachises + 24 Delicate Secondary Feathery Gill Filaments!
        for (const s of [-1, 1]) {
          for (let gi = 0; gi < 3; gi++) {
            const gy = 0.076 - gi * 0.034;
            const len = 0.26 - gi * 0.024;
            const rPts = /** @type {Array<[number, number, number]>} */ ([
              [s * 0.165, gy, -0.06 - gi * 0.02],
              [s * (0.165 + len * 0.55), gy + len * 0.28, -0.13 - gi * 0.03],
              [s * (0.165 + len), gy + len * 0.48, -0.22 - gi * 0.04],
            ]);
            pushSweptTube(b, rPts, (u) => lerp(0.024, 0.008, u), {
              tubularSegs: 16,
              radialSegs: 8,
              color: (u) => lerpHex(0xe26632, 0xffe27c, u),
              flex: (u) => u * u * 0.36,
              matClass: 6,
              detail: 0,
            });
            for (let fi = 1; fi <= 4; fi++) {
              const fu = fi / 4.6;
              const bx = lerp(rPts[0][0], rPts[2][0], fu);
              const by = lerp(rPts[0][1], rPts[2][1], fu);
              const bz = lerp(rPts[0][2], rPts[2][2], fu);
              const sideSign = fi % 2 === 0 ? 1 : -1;
              pushSweptTube(
                b,
                [
                  [bx, by, bz],
                  [bx + s * 0.038, by + sideSign * 0.028, bz - 0.035],
                  [bx + s * 0.068, by + sideSign * 0.046, bz - 0.068],
                ],
                (u) => lerp(0.009, 0.003, u),
                {
                  tubularSegs: 8,
                  radialSegs: 6,
                  color: (u) => lerpHex(0xee7c3e, 0xfff0a6, u),
                  flex: (u) => 0.16 + u * 0.28,
                  matClass: 6,
                  detail: 0,
                }
              );
            }
          }
        }
      } else {
        // 64x42 Sculpted Armored Biomechanical Cranium + Supraorbital Sensor Brows + Parotoid Gill Manifolds!
        const skGeo = new THREE.SphereGeometry(0.220, 64, 42);
        const sp = skGeo.attributes.position;
        for (let i = 0; i < sp.count; i++) {
          const ux = sp.getX(i) / 0.220;
          const uy = sp.getY(i) / 0.220;
          const uz = sp.getZ(i) / 0.220;
          const snoutWedge = uz > 0 ? 1 - 0.28 * uz * uz : 1 + 0.11 * (-uz);
          let x = ux * 0.214 * snoutWedge;
          let y = uy * 0.116 * (uz > 0.08 ? 1 - 0.28 * uz : 1);
          let z = uz * 0.286 + 0.15;
          const browRidge = Math.exp(-((Math.abs(ux) - 0.64) ** 2) / 0.05) * Math.exp(-((uz - 0.16) ** 2) / 0.18) * Math.max(0, uy);
          const manifold = Math.exp(-((Math.abs(ux) - 0.76) ** 2) / 0.07) * Math.exp(-((uz + 0.44) ** 2) / 0.14) * Math.max(0, uy + 0.25);
          const crestChine = Math.abs(ux) < 0.24 && uy > 0.35 ? (1 - Math.abs(ux) / 0.24) * 0.022 : 0;
          const panelStep = Math.cos(z * 28) > 0.55 && uy > 0 ? 0.005 : 0;
          y += browRidge * 0.044 + manifold * 0.032 + crestChine + panelStep;
          x += Math.sign(ux) * (manifold * 0.032);
          sp.setXYZ(i, x, y + 0.024, z);
        }
        pushPaintedGeo(b, skGeo, (x, y, z) => {
          if (y < -0.015) return 0x1a212b;
          const seam = Math.abs(Math.sin(z * 26)) < 0.10 || (Math.abs(Math.abs(x) - 0.065) < 0.008 && y > 0.04);
          if (seam) return 0x1c232e;
          if (Math.abs(x) < 0.036 && y > 0.09) return 0x6a809c;
          return y > 0.055 ? 0x566880 : 0x3e4d62;
        }, { matClass: 1, detail: 9 });

        // Articulated Lower Mandible + Amber Forehead Rangefinder Crest + Glowing Chorus Intake Slit + Cranial Conduits
        setMatClass(1); setDetail(0);
        b.cbox(0x232c38, 0.25, 0.048, 0.32, 0, -0.042, 0.13, 0.014);
        b.cbox(0x7692b4, 0.14, 0.028, 0.22, 0, 0.138, 0.12, 0.006, 0.12, 0, 0);
        b.cbox(0xe2a234, 0.055, 0.024, 0.18, 0, 0.150, 0.14, 0.004, 0.12, 0, 0);
        setMatClass(-1); setDetail(-1);
        b.gbox(0xff78dc, 1.85, 0.16, 0.012, 0.024, 0, -0.016, 0.405);
        b.gbox(0x72d8ff, 2.05, 0.062, 0.012, 0.028, 0, 0.148, 0.24);

        for (const s of [-1, 1]) {
          // Braided neural/hydraulic neck cable + exposed chrome temple damper ram & copper bus collar
          pushSweptTube(
            b,
            [[s * 0.135, 0.025, 0.08], [s * 0.168, 0.010, -0.04], [s * 0.145, 0.018, -0.16]],
            () => 0.014,
            { tubularSegs: 14, radialSegs: 8, color: 0x6c809a, matClass: 1, detail: 15 }
          );
          setMatClass(1); setDetail(0);
          pushSweptTube(
            b,
            [[s * 0.118, 0.082, 0.06], [s * 0.148, 0.072, -0.08]],
            () => 0.0085,
            { tubularSegs: 8, radialSegs: 6, color: 0xe6f2ff, matClass: 1, detail: 0 }
          );
          b.cyl(0xd8823c, 0.016, 0.016, 0.032, 10, s * 0.142, 0.032, 0.02, 0, 0, Math.PI / 2);
          b.ball(0xdceaf8, 0.008, 1, s * 0.088, 0.122, 0.14);

          // Compound Chorus Multi-Optic Eye Assembly (obsidian lens + glowing hot-magenta iris & slit core + cyan sensor)
          setMatClass(1); setDetail(9);
          b.torus(0x1b222c, 0.064, 0.013, s * 0.148, 0.066, 0.194, 0, s * 0.92, 0.12, 20);
          setMatClass(8); setDetail(0);
          b.ball(0x0b0e16, 0.056, 2, s * 0.148, 0.066, 0.196, 0.88, 0.94, 1.14);
          setMatClass(-1); setDetail(-1);
          b.gball(0xff58cc, 2.25, 0.044, 2, s * 0.172, 0.066, 0.204, 0.72, 0.78, 1.12);
          b.gball(0x160818, 0.20, 0.028, 2, s * 0.184, 0.066, 0.208, 0.65, 0.38, 1.14);
          b.gball(0xfff0fc, 2.65, 0.015, 1, s * 0.194, 0.078, 0.224);
          b.gball(0x72d8ff, 2.15, 0.016, 1, s * 0.124, 0.058, 0.312);
          b.gball(0xff78dc, 1.95, 0.012, 1, s * 0.064, 0.045, 0.402);

          // 3 Articulated Titanium Gill-Arch Racks + 12 Glowing Fiber-Optic Sensor Filaments per side (30 total!)
          for (let gi = 0; gi < 3; gi++) {
            const gy = 0.078 - gi * 0.034;
            const len = 0.265 - gi * 0.024;
            const rPts = /** @type {Array<[number, number, number]>} */ ([
              [s * 0.162, gy, -0.05 - gi * 0.02],
              [s * (0.162 + len * 0.56), gy + len * 0.28, -0.13 - gi * 0.03],
              [s * (0.162 + len), gy + len * 0.48, -0.22 - gi * 0.04],
            ]);
            pushSweptTube(b, rPts, (u) => lerp(0.026, 0.009, u), {
              tubularSegs: 16,
              radialSegs: 8,
              color: (u) => lerpHex(0x3a485c, 0x748aa6, u),
              flex: (u) => u * u * 0.32,
              matClass: 1,
              detail: 15,
            });
            for (let fi = 1; fi <= 4; fi++) {
              const fu = fi / 4.6;
              const bx = lerp(rPts[0][0], rPts[2][0], fu);
              const by = lerp(rPts[0][1], rPts[2][1], fu);
              const bz = lerp(rPts[0][2], rPts[2][2], fu);
              const sideSign = fi % 2 === 0 ? 1 : -1;
              pushSweptTube(
                b,
                [
                  [bx, by, bz],
                  [bx + s * 0.040, by + sideSign * 0.028, bz - 0.036],
                  [bx + s * 0.072, by + sideSign * 0.048, bz - 0.070],
                ],
                (u) => lerp(0.0095, 0.0035, u),
                {
                  tubularSegs: 8,
                  radialSegs: 6,
                  color: (u) => lerpHex(0xff58cc, 0xffd2f6, u),
                  glow: 1.92,
                  flex: (u) => 0.16 + u * 0.28,
                }
              );
            }
          }
        }
      }
      setMatClass(-1); setDetail(-1);
    }));

    // 3. 4 High-Detail Muscular 3-Joint Amphibian Limbs with Deltoid Swells, Wrist Folds, Webbing & Bulbous Toe Pads
    /** @type {Array<{ shoulder: THREE.Group, elbow: THREE.Group, wrist: THREE.Group, toeSensor: THREE.Object3D, side: number, front: boolean, zAttach: number, wasSubmerged: boolean }>} */
    const limbs = [];
    for (const ls of [
      { side: 1, front: true, zAttach: 0.58 },
      { side: -1, front: true, zAttach: 0.58 },
      { side: 1, front: false, zAttach: -0.32 },
      { side: -1, front: false, zAttach: -0.32 },
    ]) {
      const s = ls.side;
      const shoulder = new THREE.Group();
      shoulder.add(piece((b) => {
        if (!war) {
          pushSweptTube(
            b,
            [[0, 0, 0], [s * 0.19, -0.025, 0.02], [s * 0.38, -0.08, 0]],
            (u) => 0.075 + Math.sin(u * Math.PI) * 0.026 - u * 0.012,
            {
              tubularSegs: 18,
              radialSegs: 14,
              sx: 1.08,
              sy: 0.92,
              groove: 0.18,
              color: (u, ang) => {
                const sa = Math.sin(ang);
                if (sa < -0.12) return lerpHex(0xf6a248, 0xfef0d0, clamp((-sa - 0.12) / 0.75, 0, 1));
                const spot = sa > 0.35 && Math.sin(u * 14) > 0.35 ? 0.55 : 0;
                return lerpHex(lerpHex(0xb05e34, 0xd48248, 0.5 + 0.5 * Math.sin(u * Math.PI)), 0xffe07a, spot);
              },
              matClass: 6,
              detail: 0,
            }
          );
          setMatClass(6); setDetail(0);
          b.ball(0xd48046, 0.068, 2, s * 0.06, 0.022, 0.01, 1.25, 0.85, 1.05);
          b.ball(0xffd86c, 0.054, 2, s * 0.38, -0.075, 0, 1.0, 0.88, 1.0);
          setMatClass(-1); setDetail(-1);
        } else {
          // Sculpted Armored Deltoid Pauldron + Twin Chrome Hydraulic Pistons + Rotary Chorus Elbow Actuator!
          pushSweptTube(
            b,
            [[0, 0.008, 0], [s * 0.19, -0.020, 0.02], [s * 0.36, -0.072, 0]],
            (u) => 0.076 + Math.sin(u * Math.PI) * 0.022 - u * 0.014,
            {
              tubularSegs: 16,
              radialSegs: 12,
              sx: 1.12,
              sy: 0.88,
              squareness: 0.14,
              color: (u, ang) => (Math.sin(ang) < -0.2 ? 0x222b38 : lerpHex(0x4a5c74, 0x667c98, Math.sin(u * Math.PI))),
              matClass: 1,
              detail: 9,
            }
          );
          pushSweptTube(
            b,
            [[s * 0.06, -0.042, -0.028], [s * 0.21, -0.068, -0.018], [s * 0.36, -0.094, -0.012]],
            () => 0.020,
            { tubularSegs: 10, radialSegs: 8, color: 0xe6f2ff, matClass: 1, detail: 0 }
          );
          setMatClass(1); setDetail(0);
          b.cyl(0x6c86a6, 0.068, 0.074, 0.08, 14, s * 0.05, 0.018, 0.01, 0, 0, Math.PI / 2);
          b.torus(0xd8823c, 0.056, 0.011, s * 0.19, -0.042, 0.015, 0, Math.PI / 2, -s * 0.25, 14);
          b.torus(0x88a4c6, 0.054, 0.013, s * 0.38, -0.078, 0, 0, Math.PI / 2, 0, 16);
          b.cyl(0xe2a234, 0.038, 0.038, 0.072, 12, s * 0.38, -0.078, 0, Math.PI / 2, 0, 0);
          setMatClass(-1); setDetail(-1);
          b.gball(0xff78dc, 2.05, 0.028, 1, s * 0.38, -0.072, 0.042);
          b.gball(0x72d8ff, 1.95, 0.018, 1, s * 0.16, 0.052, 0.042);
        }
      }));

      const elbow = new THREE.Group();
      elbow.position.set(s * 0.38, -0.08, 0);
      elbow.add(piece((b) => {
        if (!war) {
          pushSweptTube(
            b,
            [[0, 0, 0], [s * 0.05, -0.10, 0.06], [s * 0.08, -0.19, 0.12]],
            (u) => 0.060 + Math.sin(u * Math.PI) * 0.018 - u * 0.006,
            {
              tubularSegs: 16,
              radialSegs: 12,
              groove: 0.22,
              color: (u, ang) => (Math.sin(ang) < -0.12 ? 0xf8ad52 : lerpHex(0xb86638, 0xe08e4e, u)),
              matClass: 6,
              detail: 0,
            }
          );
          setMatClass(6); setDetail(0);
          b.torus(0xda8848, 0.048, 0.012, s * 0.08, -0.185, 0.118, Math.PI / 2 - 0.3, 0, 0, 16);
          setMatClass(-1); setDetail(-1);
        } else {
          // Dual-Strut Biomechanical Forearm + Hydraulic Cylinder + Armored Wrist Cuff!
          pushSweptTube(
            b,
            [[0, 0, 0], [s * 0.05, -0.10, 0.06], [s * 0.08, -0.19, 0.12]],
            (u) => lerp(0.058, 0.046, u),
            {
              tubularSegs: 14,
              radialSegs: 10,
              squareness: 0.16,
              color: (u, ang) => (Math.sin(ang) < -0.2 ? 0x202834 : lerpHex(0x425268, 0x5c708a, u)),
              matClass: 1,
              detail: 9,
            }
          );
          pushSweptTube(
            b,
            [[-s * 0.022, -0.01, -0.022], [s * 0.025, -0.10, 0.032], [s * 0.055, -0.18, 0.092]],
            () => 0.016,
            { tubularSegs: 10, radialSegs: 8, color: 0x8298b2, matClass: 1, detail: 15 }
          );
          setMatClass(1); setDetail(9);
          b.torus(0x5c708a, 0.050, 0.012, s * 0.08, -0.185, 0.118, Math.PI / 2 - 0.3, 0, 0, 16);
          setMatClass(-1); setDetail(-1);
        }
      }));
      shoulder.add(elbow);

      const wrist = new THREE.Group();
      wrist.position.set(s * 0.08, -0.19, 0.12);
      wrist.add(piece((b) => {
        setMatClass(war ? 1 : 6); setDetail(war ? 9 : 0);
        b.ball(war ? 0x46566c : 0xc87642, 0.065, 2, 0, -0.01, 0.035, 1.32, 0.46, 1.32);
        if (!war) {
          // Soft interdigital webbing fan cushion
          b.ball(0xe8984c, 0.082, 2, s * 0.01, -0.016, 0.075, 1.35, 0.18, 1.20);
        } else {
          // Dark ballistic stabilizer web membrane + glowing metacarpal node
          setMatClass(9); setDetail(0);
          b.ball(0x1c232e, 0.080, 2, s * 0.01, -0.016, 0.074, 1.32, 0.16, 1.18);
          setMatClass(-1); setDetail(-1);
          b.gball(0xff78dc, 1.95, 0.018, 1, 0, 0.016, 0.042);
        }
        for (let d = 0; d < 4; d++) {
          const da = (d - 1.5) * 0.42 + s * 0.10;
          const len = d === 1 || d === 2 ? 0.182 : 0.145;
          const dx = Math.sin(da) * len;
          const dz = 0.03 + Math.cos(da) * len;
          pushSweptTube(
            b,
            [[0, -0.01, 0.02], [dx * 0.55, -0.002, dz * 0.55], [dx, -0.020, dz]],
            (u) => lerp(0.027, 0.014, u) + (u > 0.72 ? 0.006 : 0),
            {
              tubularSegs: 12,
              radialSegs: 8,
              squareness: war ? 0.15 : 0,
              color: war
                ? (u) => lerpHex(0x3e4d62, 0x768ca8, u)
                : (u) => lerpHex(0xc87642, 0xffe482, u),
              matClass: war ? 1 : 6,
              detail: war ? 15 : 0,
            }
          );
          if (!war) {
            setMatClass(6); setDetail(0);
            b.ball(0xffea96, 0.020, 1, dx, -0.020, dz, 1.15, 0.75, 1.15);
            setMatClass(-1); setDetail(-1);
          } else {
            b.gball(d === 1 || d === 2 ? 0xff78dc : 0xffa6ea, 2.05, 0.018, 1, dx, -0.020, dz, 0.95, 0.72, 1.25);
          }
        }
        setMatClass(-1); setDetail(-1);
      }));
      const toeSensor = new THREE.Object3D();
      // Placed on the sole of the webbed paw so ripples trigger right as the visible paw touches the shallow water!
      toeSensor.position.set(s * 0.01, -0.022, 0.075);
      wrist.add(toeSensor);

      elbow.add(wrist);
      newtHeading.add(shoulder);
      limbs.push({ shoulder, elbow, wrist, toeSensor, side: s, front: ls.front, zAttach: ls.zAttach, wasSubmerged: true });
    }

    // 4. War-Mode Live-Flexing Chorus Bioluminescent Crest Nodes & Lateral Costal Heat-Vent Slits!
    /** @type {Array<{ grp: THREE.Group, x0: number, y0: number, z0: number, phase: number }>} */
    const warNodes = [];
    if (war) {
      for (let i = 0; i < 16; i++) {
        const u = i / 15;
        const z0 = lerp(0.68, -1.58, u);
        const env = u < 0.45
          ? 0.215 + Math.sin((u / 0.45) * Math.PI) * 0.145
          : lerp(0.180, 0.025, (u - 0.45) / 0.55) + Math.sin(((u - 0.45) / 0.55) * Math.PI) * 0.125;
        const sz = lerp(0.015, 0.008, u);
        const nd = piece((b) => {
          b.gball(i % 4 === 2 ? 0x72d8ff : 0xff78dc, 2.10, sz, 1, 0, 0, 0, 0.75, 0.65, 1.65);
        }, false);
        newtHeading.add(nd);
        warNodes.push({ grp: nd, x0: 0, y0: env, z0, phase: u * 7.5 });
      }
      for (let ri = 0; ri < 7; ri++) {
        const ru = ri / 6;
        const z0 = lerp(0.44, -0.18, ru);
        const arch = Math.sin(lerp(0.15, 0.85, ru) * Math.PI);
        const rx0 = 0.242 + 0.068 * arch;
        for (const s of [-1, 1]) {
          const vt = piece((b) => {
            b.gbox(ri % 3 === 1 ? 0x72d8ff : 0xff78dc, 2.05, 0.016, 0.056, 0.015, 0, 0, 0, 0.22, 0, -s * 0.18);
          }, false);
          newtHeading.add(vt);
          warNodes.push({ grp: vt, x0: s * rx0, y0: 0.045 + 0.032 * arch, z0, phase: ru * 4.2 + (s > 0 ? 0 : 0.6) });
        }
      }
    }

    let nextRipple = 0;
    const spawnFootRipple = (lx, lz, tNow) => {
      const slot = ripplePool[nextRipple % RIPPLE_COUNT];
      nextRipple++;
      slot.x0 = lx;
      slot.z0 = lz;
      slot.grp.position.set(slot.x0, 0, slot.z0);
      slot.bornT = tNow;
      slot.active = true;
      slot.grp.visible = true;
    };

    const waveAt = (z, w) => {
      const u = clamp((0.92 - z) / 2.78, 0, 1);
      const amp = 0.080 + u * u * 0.27;
      const k = 2.28;
      const ph = w - (0.92 - z) * k;
      return {
        x: Math.sin(ph) * amp,
        y: Math.cos(ph * 2) * 0.008 * (1 - u * 0.5),
        yaw: Math.atan(Math.cos(ph) * k * amp),
      };
    };

    const applyGait = (t) => {
      // Slow, dramatic, weighty amphibian stride (`1.26 rad/s`) while staying centered in the frame!
      const w = t * 1.26;
      newtHeading.position.set(-0.08, -0.14 + Math.sin(w * 2) * 0.013, 0.22);
      newtHeading.rotation.set(Math.cos(w * 2) * 0.015, HEADING_YAW, Math.cos(w) * 0.048);

      const pAttr = /** @type {THREE.BufferAttribute} */ (bodySkin.geo.attributes.position);
      const nAttr = /** @type {THREE.BufferAttribute} */ (bodySkin.geo.attributes.normal);
      const pa = pAttr.array, na = nAttr.array;
      const bp = bodySkin.basePos, bn = bodySkin.baseNor;
      for (let i = 0, n = pAttr.count; i < n; i++) {
        const i3 = i * 3;
        const x0 = bp[i3], y0 = bp[i3 + 1], z0 = bp[i3 + 2];
        const wv = waveAt(z0, w);
        const cy = Math.cos(wv.yaw), sy = Math.sin(wv.yaw);
        pa[i3] = wv.x + x0 * cy;
        pa[i3 + 1] = y0 + wv.y;
        pa[i3 + 2] = z0 - x0 * sy;

        const nx0 = bn[i3], nz0 = bn[i3 + 2];
        na[i3] = nx0 * cy + nz0 * sy;
        na[i3 + 1] = bn[i3 + 1];
        na[i3 + 2] = -nx0 * sy + nz0 * cy;
      }
      pAttr.needsUpdate = true;
      nAttr.needsUpdate = true;

      const fpAttr = /** @type {THREE.BufferAttribute} */ (finRibbon.geo.attributes.position);
      const fpa = fpAttr.array, fbp = finRibbon.basePos, fvf = finRibbon.vFrac;
      for (let i = 0, n = fpAttr.count; i < n; i++) {
        const i3 = i * 3;
        const x0 = fbp[i3], y0 = fbp[i3 + 1], z0 = fbp[i3 + 2];
        const v = fvf[i];
        const wv = waveAt(z0, w);
        const whip = Math.sin(w - (0.92 - z0) * 2.85 - 0.95) * 0.042 * v * v;
        const cy = Math.cos(wv.yaw), sy = Math.sin(wv.yaw);
        fpa[i3] = wv.x + (x0 + whip) * cy;
        fpa[i3 + 1] = y0 + wv.y;
        fpa[i3 + 2] = z0 - (x0 + whip) * sy;
      }
      fpAttr.needsUpdate = true;
      finRibbon.geo.computeVertexNormals();

      if (warNodes.length) {
        for (let i = 0; i < warNodes.length; i++) {
          const wn = warNodes[i];
          const wv = waveAt(wn.z0, w);
          const cy = Math.cos(wv.yaw), sy = Math.sin(wv.yaw);
          wn.grp.position.set(
            wv.x + wn.x0 * cy,
            wn.y0 + wv.y,
            wn.z0 - wn.x0 * sy
          );
          wn.grp.rotation.y = wv.yaw;
          const pulse = 0.82 + 0.26 * Math.sin(w * 2.2 - wn.phase);
          wn.grp.scale.setScalar(pulse);
        }
      }

      const hw = waveAt(0.90, w);
      skullGrp.position.set(hw.x, 0.04 + hw.y + Math.sin(w * 2 - 0.5) * 0.011, 0.88);
      skullGrp.rotation.x = Math.cos(w * 2 - 0.6) * 0.028;
      // Subtle amphibian gaze stabilization (`0.62 * hw.yaw` instead of stiffly swinging 1:1 with the neck!)
      skullGrp.rotation.y = hw.yaw * 0.62;
      skullGrp.rotation.z = Math.sin(w - 0.3) * 0.042;

      root.updateMatrixWorld(true);
      for (let li = 0; li < limbs.length; li++) {
        const L = limbs[li];
        const gw = waveAt(L.zAttach, w);
        const off = L.side * 0.165;
        L.shoulder.position.set(
          gw.x + Math.cos(gw.yaw) * off,
          0.005 + gw.y,
          L.zAttach - Math.sin(gw.yaw) * off
        );
        const diagPhase = w + (L.front === (L.side > 0) ? 0 : Math.PI);
        const swing = Math.sin(diagPhase);
        // Crisp shallow-water wading lift: lifts cleanly clear of the `-0.355` water surface during swing (`cos > -0.2`),
        // then plants deep on the shallow streambed (`lift = 0`) during the backward wading push!
        const liftRaw = clamp((Math.cos(diagPhase) + 0.15) / 1.15, 0, 1);
        const lift = smoother(liftRaw);
        const elbowSwing = Math.sin(diagPhase - 0.62);
        const elbowLift = smoother(clamp((Math.cos(diagPhase - 0.45) + 0.15) / 1.15, 0, 1));
        const wristTrail = Math.sin(diagPhase - 1.18);

        L.shoulder.rotation.y = gw.yaw - L.side * swing * 0.54;
        L.shoulder.rotation.z = L.side * (lift * 0.52 - 0.10);
        L.shoulder.rotation.x = swing * 0.10;

        L.elbow.rotation.x = -elbowSwing * 0.36;
        L.elbow.rotation.z = -L.side * elbowLift * 0.34;

        L.wrist.rotation.x = wristTrail * 0.32 + lift * 0.26;
        L.wrist.rotation.z = -L.side * lift * 0.16;

        L.toeSensor.updateMatrixWorld(true);
        L.toeSensor.getWorldPosition(_footWorld);
        ripplePlaneGrp.worldToLocal(_footWorld);

        // Exact sole-touchdown check (`local y <= 0.016` on `ripplePlaneGrp` at `y = -0.434`):
        // Paws stay 100% on top and visible while ripples bloom ONLY at the exact moment the paw touches down!
        const isPlanted = _footWorld.y <= 0.016;
        if (isPlanted && !L.wasSubmerged) {
          spawnFootRipple(_footWorld.x, _footWorld.z, t);
        }
        L.wasSubmerged = isPlanted;
      }

      // Advect every spawned footstep ripple steadily BACKWARDS (`BACK_X, BACK_Z` + subtle clockwise wake curve)
      // at the exact stride speed (`0.54` units/s) so the centered newt clearly walks forward across the dark water!
      const life = 4.5;
      const vBack = 0.54;
      const cwPerpX = -BACK_Z;
      const cwPerpZ = BACK_X;
      for (const rp of ripplePool) {
        if (!rp.active) continue;
        const age = t - rp.bornT;
        if (age < 0 || age > life) {
          rp.active = false;
          rp.grp.visible = false;
        } else {
          const u = age / life;
          const dist = vBack * age;
          const cwArc = 0.032 * age * age;
          rp.grp.position.set(
            rp.x0 + BACK_X * dist + cwPerpX * cwArc,
            0,
            rp.z0 + BACK_Z * dist + cwPerpZ * cwArc
          );
          const rad = 0.09 + smooth(u) * 0.64;
          const thin = Math.max(0.01, (1 - u) * (1 - u * 0.4));
          rp.grp.visible = true;
          rp.grp.scale.set(rad, thin, rad);
        }
      }
    };

    // Pre-warm 4.6s of footsteps so a rich backward-streaming wake of ripples trails behind the newt at cut-in!
    for (let pt = 0; pt <= 4.6; pt += 0.1) applyGait(pt);

    return {
      root,
      mat,
      /** @param {number} t */
      update(t) {
        applyGait(t + 4.6);
      },
      dispose() {
        for (const d of disposables) d.dispose();
      },
    };
  } finally {
    setSoft(1); setMatClass(-1); setDetail(-1);
    Theme.idx = prevIdx; Theme.name = prevName;
  }
}
