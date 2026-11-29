// @ts-check
// Scene III Finale of the Noodle Newt cold-open sequence ('noodle_newt_emerging'):
// Begins 100% SUBMERGED beneath the invisible `#050409` liquid horizon (`y = -0.88`), stirring delicate golden
// ripples before the entire high-detail Middle Noodle Newt (steaming ramen-bowl carapace, sleeping 88x60 head,
// 6 striated scallion gills, 64x40 flexing S-wave torso, 4 webbed 3-joint limbs, and 5-blade scallion tail)
// emerges smoothly into full view, followed by an unbroken macro zoom into its awakening foreground eye!
import * as THREE from 'three';
import { Builder, toonMat, setSoft, setMatClass, setDetail } from './build.js';
import { Theme } from '../core/theme.js';
import { clamp, lerp, smooth } from '../core/util.js';
import {
  pushSweptTube,
  lerpHex,
  smoother,
  addGourmetRamenBowl,
  addGourmetRamenToppings,
  addCloudSteamPlume,
} from './still-life-sculpt.js';
import { buildEmbeddedMacroEye, addHighDetailNewtHead } from './still-life-head.js';

const TAU = Math.PI * 2;
const _c = new THREE.Color();
const _vPaw = new THREE.Vector3();
const _qWorld = new THREE.Quaternion();
const _qParent = new THREE.Quaternion();

/**
 * @param {boolean} war
 * @param {{ rim?: number, rimColor?: number }} [opts]
 */
export function studioMat(war, opts = {}) {
  const m = toonMat();
  m.userData.char.value = 0.5;
  m.userData.rim.value = opts.rim ?? (war ? 0.18 : 0.18);
  m.userData.rimColor.value.set(opts.rimColor ?? (war ? 0xff78dc : 0xffe8c4));
  if (war) m.userData.war.value.set(1.35, 4.1, 0.22, -4.0);
  return m;
}

/**
 * Build an INVISIBLE abyssal occlusion plane (`#050409` matching the void, spanning 48x48 world units well past
 * every screen edge so `dEdge` never outlines it) that cleanly masks submerged anatomy below `y = -0.88`!
 */
function createInvisibleAbyssalPlane() {
  const geo = new THREE.PlaneGeometry(48, 48, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.88, 0);
  const occMat = new THREE.MeshBasicMaterial({ color: 0x050409, toneMapped: false });
  const mesh = new THREE.Mesh(geo, occMat);
  return { mesh, geo, occMat };
}

/**
 * High-resolution 64x40 live vertex-flexing Golden Dough Torso & Scalloped Saddle mesh (`+0.70` neck -> `-0.70` tail base)
 * with plush costal skin folds, 3D raised golden dough freckles/tubercles, and ventral chest creases.
 * @param {boolean} war
 * @param {THREE.Material} mat
 */
function createFlexingNoodleNewtTorso(war, mat) {
  const axialSegs = 64;
  const radialSegs = 40;
  const cols = radialSegs + 1;
  const rows = axialSegs + 1;
  const vCount = rows * cols;
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const fx = new Float32Array(vCount * 4);
  const indices = [];
  const tid = war ? (9 + 32 * 1) : (0 + 32 * 6);

  for (let i = 0; i < rows; i++) {
    const u = i / axialSegs;
    const z = lerp(0.70, -0.70, u);
    const cap = i === 0 || i === axialSegs ? 0.02 : (i === 1 || i === axialSegs - 1 ? 0.72 : 1.0);
    const baseR = (0.425 + Math.sin(u * Math.PI) * 0.170) * (1 + 0.036 * Math.cos(u * Math.PI * 12)) * cap;
    const centerY = lerp(0.08, -0.10, u) + Math.sin(u * Math.PI) * 0.036;

    for (let j = 0; j < cols; j++) {
      const ang = (j / radialSegs) * TAU;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      // Contoured carapace socket around z = -0.31: wide golden flanks hug up to the Greek-key border (`y ~ 0.37`)
      // hiding the lower half of the bowl, while the inner dorsal cavity stays below `y = 0.20` so nothing pokes inside!
      const dzBowl = (z + 0.31) / 0.68;
      const inBowlZ = dzBowl * dzBowl < 1.20 ? Math.exp(-dzBowl * dzBowl * 1.45) : 0;
      const flankRim = inBowlZ * Math.exp(-(((sa - 0.34) / 0.25) ** 2)) * Math.pow(Math.abs(ca), 0.65) * 0.165;
      const bump = Math.abs(sa) < 0.52 ? Math.max(0, Math.sin(z * 24 + ang * 4) * Math.cos(z * 17 - ang * 7) - 0.52) * 0.052 : 0;
      const ventralCrease = sa < -0.55 ? Math.sin(z * 28) * 0.008 : 0;

      const px = ca * (baseR * 1.08 + flankRim * 1.05 + bump);
      let py = centerY + sa * (baseR * 0.78 + flankRim * 0.72 + bump * 0.5) + ventralCrease;
      if (inBowlZ > 0.04 && sa > 0.08) {
        const innerMask = clamp((1 - Math.pow(Math.abs(ca), 2.4) * 0.96) * inBowlZ * 1.45, 0, 1);
        py = lerp(py, Math.min(py, 0.19), innerMask);
      }

      const idx = i * cols + j;
      pos[idx * 3] = px;
      pos[idx * 3 + 1] = py;
      pos[idx * 3 + 2] = z;

      if (!war) {
        let hex = 0xf5d272;
        if (sa < -0.12) {
          hex = lerpHex(0xf5d272, 0xfdf0ca, clamp((-sa - 0.12) / 0.78, 0, 1));
        } else {
          const rib = Math.max(0, -Math.cos(u * Math.PI * 12)) * (1 - Math.abs(sa));
          hex = lerpHex(0xf6d576, 0xe3a83e, clamp(rib * 0.44 + bump * 6.5, 0, 0.78));
        }
        _c.setHex(hex);
      } else {
        _c.setHex(sa < -0.55 && Math.abs(ca) < 0.22 ? 0xff78dc : sa < -0.20 ? 0x1e2530 : 0x303946);
      }
      col[idx * 3] = _c.r;
      col[idx * 3 + 1] = _c.g;
      col[idx * 3 + 2] = _c.b;

      fx[idx * 4] = z * 0.5;
      fx[idx * 4 + 1] = (j / radialSegs) * 0.5;
      fx[idx * 4 + 2] = tid;
      fx[idx * 4 + 3] = 0;
    }
  }

  for (let i = 0; i < axialSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j, b = a + 1, c = (i + 1) * cols + j, d = c + 1;
      indices.push(a, c, b, b, c, d);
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
 * Scene III Finale — "The Full-Body Emergence & Awakening" ('noodle_newt_emerging')
 * @param {0 | 1} [layerOverride]
 */
export function buildNoodleNewtEmergingPiece(layerOverride) {
  const prevIdx = Theme.idx, prevName = Theme.name;
  const war = (layerOverride ?? Theme.idx) === 1;
  Theme.idx = war ? 1 : 0;
  Theme.name = war ? 'horror' : 'cozy';

  const mat = studioMat(war, { rim: war ? 0.20 : 0.20 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group();
  /** @type {Array<{ dispose: () => void }>} */
  const disposables = [mat, glowMat];

  /** @param {(b: Builder) => void} fn */
  const piece = (fn, shadow = true) => {
    const b = new Builder();
    b.ao = war ? 0.24 : 0.14;
    fn(b);
    const g = b.build(mat, { shadow, glowMat });
    g.traverse((/** @type {any} */ o) => { if (o.geometry) disposables.push(o.geometry); });
    return g;
  };

  try {
    setSoft(war ? 0.85 : 1.32);

    const abyss = createInvisibleAbyssalPlane();
    disposables.push(abyss.geo, abyss.occMat);
    root.add(abyss.mesh);

    // 16-Slot Pool of Double-Ring Shoreline & Footstep Ripples (`y = -0.873`) that advect STEADILY BACKWARDS (`-Z`)
    // opposite the Noodle Newt's forward walk so it unmistakably walks forward & upward ashore out of the dark water!
    const RIPPLE_COUNT = 16;
    /** @type {Array<{ grp: THREE.Group, bornT: number, life: number, x0: number, z0: number, r0: number, r1: number, active: boolean }>} */
    const ripplePool = [];
    for (let i = 0; i < RIPPLE_COUNT; i++) {
      const rp = piece((b) => {
        const c1 = war ? 0xff78dc : (i % 2 === 0 ? 0xffe29a : 0xffcf6e);
        const c2 = war ? 0x9e3b86 : 0xe69438;
        pushSweptTube(
          b,
          Array.from({ length: 32 }, (_, k) => [Math.cos((k / 32) * TAU), 0, Math.sin((k / 32) * TAU)]),
          () => 0.0095,
          { closed: true, tubularSegs: 48, radialSegs: 6, color: c1, glow: 1.72 }
        );
        pushSweptTube(
          b,
          Array.from({ length: 24 }, (_, k) => [Math.cos((k / 24) * TAU) * 0.64, 0, Math.sin((k / 24) * TAU) * 0.64]),
          () => 0.007,
          { closed: true, tubularSegs: 36, radialSegs: 6, color: c2, glow: 1.28 }
        );
      }, false);
      rp.position.y = -0.873;
      rp.visible = false;
      root.add(rp);
      ripplePool.push({ grp: rp, bornT: -99, life: 4.2, x0: 0, z0: 0, r0: 0.12, r1: 0.95, active: false });
    }

    /** @type {Array<{ grp: THREE.Group, x: number, z: number, yTop: number }>} */
    const strands = [];
    for (const [sx, sz, yTop] of [[0.0, 0.90, 0.04], [0.48, 0.62, -0.18], [-0.48, 0.62, -0.18], [0.54, -0.24, -0.14], [-0.54, -0.24, -0.14], [0.0, -0.84, -0.14]]) {
      const sg = piece((b) => {
        b.cyl(war ? 0xff78dc : 0xfad882, 0.010, 0.028, 1.0, 8, 0, 0.5, 0);
      }, false);
      root.add(sg);
      strands.push({ grp: sg, x: sx, z: sz, yTop });
    }

    // 2. The Ultra-Detailed Middle Noodle Newt!
    const creature = new THREE.Group();
    root.add(creature);

    const torsoSkin = createFlexingNoodleNewtTorso(war, mat);
    disposables.push(torsoSkin.geo);
    creature.add(torsoSkin.mesh);

    const bowlCarapace = new THREE.Group();
    bowlCarapace.position.set(0, 0.25, -0.31);
    bowlCarapace.rotation.set(0, 0.04, 0);
    bowlCarapace.scale.setScalar(0.71);
    bowlCarapace.add(piece((b) => {
      addGourmetRamenBowl(b, war);
      addGourmetRamenToppings(b, war);
    }));
    /** @type {THREE.Group[]} */
    const bowlPlumes = [];
    for (let i = 0; i < 2; i++) {
      const bp = piece((b) => addCloudSteamPlume(b, war, i), false);
      bowlCarapace.add(bp);
      bowlPlumes.push(bp);
    }
    creature.add(bowlCarapace);

    const headGrp = new THREE.Group();
    headGrp.position.set(0, 0.17, 0.88);
    headGrp.add(piece((b) => addHighDetailNewtHead(b, war)));

    // Living gular throat breathing cushion beneath the chin!
    const gularGrp = new THREE.Group();
    gularGrp.position.set(0, -0.24, 0.14);
    gularGrp.add(piece((b) => {
      setMatClass(war ? 1 : 6); setDetail(0);
      b.ball(war ? 0x1c232d : 0xfdf0ca, 0.28, 2, 0, 0, 0, 1.38, 0.42, 1.15);
      setMatClass(-1); setDetail(-1);
    }));
    headGrp.add(gularGrp);

    const eyeFG = buildEmbeddedMacroEye(piece, war, 1);
    const eyeBG = buildEmbeddedMacroEye(piece, war, -1);
    headGrp.add(eyeFG.group, eyeBG.group);

    // 6 Plump, Solid Botanical Scallion-Shoot Gills with Convex Round Volume & Plush Golden Root Sockets!
    /** @type {Array<{ grp: THREE.Group, side: number, idx: number, baseZ: number }>} */
    const gills = [];
    for (const side of [-1, 1]) {
      const fanAngles = [0.58, 0.14, -0.28];
      const lengths = [0.51, 0.57, 0.46];
      for (let gi = 0; gi < 3; gi++) {
        const gGrp = new THREE.Group();
        gGrp.position.set(side * 0.51, 0.12 - gi * 0.09, -0.02 - gi * 0.03);
        const L = lengths[gi];
        gGrp.add(piece((b) => {
          if (!war) {
            setMatClass(6); setDetail(0);
            b.ball(0xf2c962, 0.068, 2, -side * 0.015, 0.0, 0.0, 0.95, 1.05, 1.05);
            setMatClass(-1); setDetail(-1);
            pushSweptTube(
              b,
              [
                [-side * 0.05, -0.02, 0.01],
                [side * L * 0.30, L * 0.15, -0.03],
                [side * L * 0.66, L * 0.34, -0.08],
                [side * L * 0.98, L * 0.53, -0.12],
              ],
              (u) => (0.066 + Math.sin(u * Math.PI * 0.68) * 0.016) * (1 - u * 0.68),
              {
                tubularSegs: 32,
                radialSegs: 18,
                sx: 1.06,
                sy: 0.96,
                groove: 0,
                color: (u, ang) => {
                  const vein = 0.5 + 0.5 * Math.sin(ang * 10);
                  const topWarm = 0.5 + 0.5 * Math.sin(ang);
                  const cBase = u < 0.42
                    ? lerpHex(0x2d8b20, 0x56c038, u / 0.42)
                    : lerpHex(0x56c038, 0x9be65a, (u - 0.42) / 0.58);
                  const cLit = lerpHex(cBase, 0xb8f478, topWarm * 0.22 + vein * 0.08);
                  return cLit;
                },
                flex: (u) => u * u * 0.32,
                matClass: 6,
                detail: 0,
              }
            );
          } else {
            setMatClass(1); setDetail(15);
            b.cyl(0x28323e, 0.044, 0.032, L * 0.65, 10, side * L * 0.26, L * 0.14, -0.04, 0, 0, -side * 1.12);
            b.gbox(0xff78dc, 2.0, L * 0.55, 0.028, 0.038, side * L * 0.56, L * 0.29, -0.08, 0, 0, side * 0.45);
            setMatClass(-1); setDetail(-1);
          }
        }));
        const baseZ = side * fanAngles[gi];
        gGrp.rotation.z = baseZ;
        headGrp.add(gGrp);
        gills.push({ grp: gGrp, side, idx: gi, baseZ });
      }
    }
    creature.add(headGrp);

    // 4 High-Detail Plush 3-Joint Articulated Limbs (`shoulder` -> `elbow` -> `paw` + dimpled folds + webbed 4-toe pads)
    /** @type {Array<{ shoulder: THREE.Group, elbow: THREE.Group, paw: THREE.Group, side: number, front: boolean, x0: number, y0: number, z0: number, lastStepCycle: number, pawBasePos: THREE.Vector3, pawHomeRoot: THREE.Vector3, pawHomeQuat: THREE.Quaternion }>} */
    const legs = [];
    for (const ld of [
      { side: 1, front: true, x: 0.45, y: -0.10, z: 0.48 },
      { side: -1, front: true, x: -0.45, y: -0.10, z: 0.48 },
      { side: 1, front: false, x: 0.47, y: -0.11, z: -0.38 },
      { side: -1, front: false, x: -0.47, y: -0.11, z: -0.38 },
    ]) {
      const s = ld.side;
      const shoulder = new THREE.Group();
      shoulder.position.set(ld.x, ld.y, ld.z);
      shoulder.add(piece((b) => {
        if (!war) {
          pushSweptTube(
            b,
            [[0, 0.01, 0], [s * 0.13, -0.04, 0.03], [s * 0.25, -0.11, 0.06]],
            (u) => 0.168 + Math.sin(u * Math.PI) * 0.024 - u * 0.025,
            {
              tubularSegs: 22,
              radialSegs: 18,
              color: (u, ang) => (Math.sin(ang) < -0.25 ? 0xfdf0c6 : lerpHex(0xefbe58, 0xf6d574, Math.sin(u * Math.PI))),
              matClass: 6,
              detail: 0,
            }
          );
          setMatClass(6); setDetail(0);
          b.ball(0xf2c962, 0.162, 2, s * 0.05, -0.01, 0.01, 1.12, 0.92, 1.05);
          b.ball(0xe5ad42, 0.028, 1, s * 0.15, 0.052, 0.045);
          b.ball(0xe5ad42, 0.022, 1, s * 0.20, 0.018, 0.078);
          setMatClass(-1); setDetail(-1);
        } else {
          setMatClass(1); setDetail(9);
          b.rbox(0x36404e, 0.28, 0.22, 0.24, s * 0.13, -0.05, 0.03, 0.06, 0, 0, -s * 0.35);
          b.gball(0xff78dc, 1.9, 0.055, 1, s * 0.25, -0.11, 0.06);
          setMatClass(-1); setDetail(-1);
        }
      }));

      const elbow = new THREE.Group();
      elbow.position.set(s * 0.25, -0.11, 0.06);
      elbow.add(piece((b) => {
        if (!war) {
          setMatClass(6); setDetail(0);
          b.ball(0xf4ce6a, 0.146, 2, 0, 0, 0);
          setMatClass(-1); setDetail(-1);
          pushSweptTube(
            b,
            [[0, 0.0, 0], [s * 0.04, -0.13, 0.05], [s * 0.06, -0.27, 0.11]],
            (u) => lerp(0.146, 0.124, u) + Math.sin(u * Math.PI) * 0.016,
            {
              tubularSegs: 20,
              radialSegs: 16,
              color: (u, ang) => (Math.sin(ang) < -0.25 ? 0xfdf0c6 : lerpHex(0xf3cc68, 0xf9e08c, u)),
              matClass: 6,
              detail: 0,
            }
          );
        } else {
          setMatClass(1); setDetail(9);
          b.cyl(0x242c36, 0.105, 0.125, 0.28, 12, s * 0.03, -0.14, 0.05, 0.32, 0, -s * 0.20);
          setMatClass(-1); setDetail(-1);
        }
      }));
      shoulder.add(elbow);

      const paw = new THREE.Group();
      paw.position.set(s * 0.06, -0.27, 0.11);
      paw.add(piece((b) => {
        if (!war) {
          setMatClass(6); setDetail(0);
          b.ball(0xf6d87e, 0.120, 2, 0, 0.0, 0.0);
          b.ball(0xf8dc82, 0.142, 2, 0, -0.03, 0.065, 1.28, 0.38, 1.20);
          b.ball(0xfbe69c, 0.155, 2, s * 0.01, -0.040, 0.115, 1.25, 0.16, 1.10);
          setMatClass(-1); setDetail(-1);
          for (let ti = 0; ti < 4; ti++) {
            const ta = (ti - 1.5) * 0.40 + s * 0.16;
            const tx = Math.sin(ta) * 0.225;
            const tz = 0.04 + Math.cos(ta) * 0.225;
            pushSweptTube(
              b,
              [[0, -0.02, 0.03], [tx * 0.52, -0.03, tz * 0.52], [tx, -0.045, tz]],
              (u) => lerp(0.066, 0.046, u) + (u > 0.72 ? 0.010 : 0),
              {
                tubularSegs: 12,
                radialSegs: 10,
                sx: 1.04,
                sy: 0.72,
                color: (u) => lerpHex(0xf8dc84, 0xfff6d4, u),
                matClass: 6,
                detail: 0,
              }
            );
          }
        } else {
          setMatClass(1); setDetail(9);
          b.cbox(0x2e3642, 0.28, 0.09, 0.28, 0, -0.03, 0.05, 0.03);
          for (let ti = 0; ti < 4; ti++) {
            const ta = (ti - 1.5) * 0.40 + s * 0.16;
            b.box(ti === 1 ? 0xff78dc : 0x465262, 0.062, 0.055, 0.14, Math.sin(ta) * 0.19, -0.04, 0.04 + Math.cos(ta) * 0.19, 0, ta, 0);
          }
          setMatClass(-1); setDetail(-1);
        }
      }));
      elbow.add(paw);
      creature.add(shoulder);
      legs.push({
        shoulder,
        elbow,
        paw,
        side: s,
        front: ld.front,
        x0: ld.x,
        y0: ld.y,
        z0: ld.z,
        lastStepCycle: -99,
        pawBasePos: new THREE.Vector3(s * 0.06, -0.27, 0.11),
        pawHomeRoot: new THREE.Vector3(),
        pawHomeQuat: new THREE.Quaternion(),
      });
    }

    // Speckled Upward-Curling Golden Tail + Scallion Garnish Rings + Phase-Lagged 5-Blade Botanical Scallion Tail Fin!
    const tailGrp = new THREE.Group();
    tailGrp.position.set(0, -0.11, -0.60);
    tailGrp.add(piece((b) => {
      /** @type {Array<[number, number, number]>} */
      const tailCurve = [
        [0, 0.0, 0.04],
        [0, -0.09, -0.34],
        [0, -0.02, -0.68],
        [0, 0.24, -0.88],
        [0, 0.56, -0.84],
        [0, 0.72, -0.74],
      ];
      if (!war) {
        pushSweptTube(b, tailCurve, (u) => lerp(0.262, 0.080, u), {
          tubularSegs: 56,
          radialSegs: 20,
          color: (u, ang) => {
            const sa = Math.sin(ang);
            if (sa < -0.2) return lerpHex(0xfceec2, 0xf3cc68, u);
            const dot = sa > 0.22 && Math.sin(u * 48) * Math.cos(ang * 6) > 0.48 ? 0.42 : 0;
            return lerpHex(lerpHex(0xf5d272, 0xe4aa42, u * 0.85), 0xd28e2c, dot);
          },
          matClass: 6,
          detail: 0,
        });
        setMatClass(7); setDetail(0);
        for (const [rx, ry, rz, rad, tilt] of [
          [0.13, 0.05, -0.44, 0.052, -0.30],
          [-0.11, 0.13, -0.60, 0.046, 0.26],
          [0.06, 0.26, -0.78, 0.040, -0.20],
        ]) {
          b.torus(0x349a22, rad, 0.016, rx, ry, rz, Math.PI / 2 + 0.25, 0, tilt, 18);
          b.torus(0xb8f880, rad * 0.68, 0.010, rx, ry + 0.006, rz, Math.PI / 2 + 0.25, 0, tilt, 16);
        }
        setMatClass(-1); setDetail(-1);
      } else {
        pushSweptTube(b, tailCurve, (u) => lerp(0.24, 0.075, u), {
          tubularSegs: 36,
          radialSegs: 12,
          color: 0x2c3440,
          matClass: 1,
          detail: 9,
        });
      }
    }));

    const tailFinGrp = new THREE.Group();
    tailFinGrp.position.set(0, 0.70, -0.75);
    tailFinGrp.add(piece((b) => {
      if (!war) {
        for (const [sx, len, spreadX] of [[0, 0.45, 0], [-0.03, 0.37, -0.22], [0.03, 0.37, 0.22], [-0.04, 0.25, -0.35], [0.04, 0.25, 0.35]]) {
          pushSweptTube(
            b,
            [
              [sx, -0.02, -0.01],
              [sx + spreadX * 0.45, len * 0.42, 0.03],
              [sx + spreadX * 0.88, len * 0.82, 0.07],
              [sx + spreadX * 1.05, len, 0.10],
            ],
            (u) => (0.048 + Math.sin(u * Math.PI * 0.72) * 0.032) * (1 - u * 0.66),
            {
              tubularSegs: 24,
              radialSegs: 16,
              sx: 1.08,
              sy: 0.92,
              groove: 0,
              color: (u, ang) => {
                const vein = 0.5 + 0.5 * Math.sin(ang * 10);
                const topWarm = 0.5 + 0.5 * Math.sin(ang);
                const c0 = u < 0.40 ? lerpHex(0x2d8b20, 0x56c038, u / 0.40) : lerpHex(0x56c038, 0x9be65a, (u - 0.40) / 0.60);
                return lerpHex(c0, 0xb8f478, topWarm * 0.22 + vein * 0.08);
              },
              flex: (u) => u * u * 0.36,
              matClass: 6,
              detail: 0,
            }
          );
        }
      } else {
        b.gbox(0xff78dc, 2.0, 0.038, 0.38, 0.075, 0, 0.20, 0.05, 0.24, 0, 0);
        for (const s of [-1, 1]) {
          b.gbox(0xff78dc, 1.85, 0.032, 0.28, 0.065, s * 0.14, 0.14, 0.03, 0.22, 0, -s * 0.48);
        }
      }
    }));
    tailGrp.add(tailFinGrp);
    creature.add(tailGrp);

    /** @type {THREE.Group[]} */
    const drops = [];
    for (let i = 0; i < 14; i++) {
      const dr = piece((b) => {
        if (!war) b.gball(i % 2 ? 0xffeeb8 : 0xf4b848, 1.35, 0.025, 1, 0, 0, 0, 0.72, 1.55, 0.72);
        else b.gball(0xff78dc, 1.95, 0.024, 1);
      }, false);
      root.add(dr);
      drops.push(dr);
    }

    let nextRipple = 0;
    let lastWakePulse = -99;
    let lastT = -1;
    const spawnShoreRipple = (x0, z0, tNow, r0 = 0.11, r1 = 0.88, life = 4.2) => {
      const slot = ripplePool[nextRipple % RIPPLE_COUNT];
      nextRipple++;
      slot.x0 = x0;
      slot.z0 = z0;
      slot.r0 = r0;
      slot.r1 = r1;
      slot.life = life;
      slot.bornT = tNow;
      slot.active = true;
      slot.grp.visible = true;
    };

    // Capture exact neutral shore-grounded paw positions & orientations in `root` space so all 4 feet stay 100% planted
    // without sliding a single pixel during the gentle, slow pre-zoom body sway!
    creature.position.set(0, -0.26, 0);
    creature.rotation.set(-0.02, 0, 0);
    for (const L of legs) {
      const s = L.side;
      L.shoulder.position.set(L.x0, L.y0, L.z0);
      L.shoulder.rotation.set(0, -s * 0.12, s * 0.06);
      L.elbow.rotation.set(-0.06, 0, -s * 0.04);
      L.paw.position.copy(L.pawBasePos);
      L.paw.rotation.set(0.02, 0, -(s * 0.06 - s * 0.04) * 0.55);
    }
    root.updateMatrixWorld(true);
    for (const L of legs) {
      L.paw.getWorldPosition(L.pawHomeRoot);
      L.paw.getWorldQuaternion(L.pawHomeQuat);
    }

    const applyPose = (t, emergeK = 1, eyeOpenK = 1, zoomK = 0, showAbyss = false) => {
      if (t < lastT - 0.5) {
        lastWakePulse = -99;
        for (const L of legs) L.lastStepCycle = -99;
        for (const rp of ripplePool) { rp.active = false; rp.grp.visible = false; }
      }
      lastT = t;

      const u = clamp(emergeK, 0, 1);
      const zHold = 1 - smoother(clamp(zoomK, 0, 1)) * 0.95;
      abyss.mesh.visible = showAbyss && zoomK < 0.45;

      // 1. HEAD-FIRST SHORELINE WALK EMERGENCE + GENTLE, SLOW GROUNDED BODY SWAY!
      //    - `u = 0.00..0.76`: Walks nose-up ashore out of the water
      //    - `u = 0.78..0.995` (before zoom!): All 4 paws plant firmly on the shore (`settled = 1`) while a slow,
      //      gentle sway (`wigFreq = t * 3.5`, ~1.8s cycle) ripples softly through the torso, bowl, gills, and tail!
      const settled = smoother(clamp((u - 0.74) / 0.13, 0, 1));
      const walkAmp = (1 - settled) * zHold;
      const wiggleEnv = (u > 0.77 && u < 0.995
        ? Math.sin(((u - 0.77) / 0.225) * Math.PI)
        : 0) * settled * (1 - smoother(clamp(zoomK * 2.5, 0, 1)));
      const wigFreq = t * 3.5;
      const walkW = t * 1.24;

      const riseEase = smoother(u);
      const slopeLevel = smoother(clamp((u - 0.42) / 0.44, 0, 1));
      const shorePitch = lerp(-0.49, -0.02, slopeLevel);

      const stepBounce = Math.sin(walkW * 2 - 0.5) * 0.022 * walkAmp * smooth(clamp(u / 0.20, 0, 1));
      const breath = Math.sin(t * 1.35) * 0.018 * (0.30 + 0.70 * settled) * zHold;
      const chestBreath = 1 + Math.sin(t * 1.35) * 0.020 * zHold;

      const bodyRoll = (
        Math.cos(walkW) * 0.10 * walkAmp
        + Math.sin(wigFreq - 0.35) * 0.048 * wiggleEnv
        + Math.sin(t * 1.05) * 0.015 * settled
      ) * zHold;
      const bodyPitch = (shorePitch + Math.cos(walkW * 2 - 0.4) * 0.026 * walkAmp - 0.012 * wiggleEnv) * zHold;
      const bodySwayX = Math.sin(walkW) * 0.058 * walkAmp + Math.sin(wigFreq) * 0.028 * wiggleEnv;

      creature.position.set(
        bodySwayX,
        lerp(-1.96, -0.26, riseEase) + stepBounce + breath,
        lerp(-0.18, 0.0, riseEase)
      );
      creature.rotation.set(
        bodyPitch,
        Math.sin(walkW - 0.35) * 0.075 * walkAmp + Math.sin(wigFreq - 0.25) * 0.036 * wiggleEnv,
        bodyRoll
      );

      // 2. Live Traveling S-Wave Spine Deformation (walking undulation + gentle slow pre-zoom sway!)
      const spineAt = (z) => {
        const su = clamp((0.70 - z) / 1.40, 0, 1);
        const ph = walkW - (0.70 - z) * 2.15;
        const wPh = wigFreq - (0.70 - z) * 2.20;
        const idlePh = t * 1.05 - (0.70 - z) * 1.4;
        const ampWalk = (0.058 + su * 0.092) * walkAmp;
        const ampWig = (0.024 + su * 0.034) * wiggleEnv;
        const ampIdle = 0.012 * settled * zHold;
        const x = Math.sin(ph) * ampWalk + Math.sin(wPh) * ampWig + Math.sin(idlePh) * ampIdle;
        const y = Math.cos(ph * 2) * 0.014 * walkAmp + Math.cos(wPh * 2) * 0.005 * wiggleEnv;
        const yaw = Math.atan(
          Math.cos(ph) * 2.15 * ampWalk + Math.cos(wPh) * 2.20 * ampWig + Math.cos(idlePh) * 1.4 * ampIdle
        );
        return { x, y, yaw };
      };

      const pAttr = /** @type {THREE.BufferAttribute} */ (torsoSkin.geo.attributes.position);
      const nAttr = /** @type {THREE.BufferAttribute} */ (torsoSkin.geo.attributes.normal);
      const pa = pAttr.array, na = nAttr.array;
      const bp = torsoSkin.basePos, bn = torsoSkin.baseNor;
      for (let i = 0, n = pAttr.count; i < n; i++) {
        const i3 = i * 3;
        const x0 = bp[i3] * chestBreath;
        const y0 = bp[i3 + 1] * (0.5 + 0.5 * chestBreath);
        const z0 = bp[i3 + 2];
        const sp = spineAt(z0);
        const cy = Math.cos(sp.yaw), sy = Math.sin(sp.yaw);
        pa[i3] = sp.x + x0 * cy;
        pa[i3 + 1] = y0 + sp.y;
        pa[i3 + 2] = z0 - x0 * sy;

        const nx0 = bn[i3], nz0 = bn[i3 + 2];
        na[i3] = nx0 * cy + nz0 * sy;
        na[i3 + 1] = bn[i3 + 1];
        na[i3 + 2] = -nx0 * sy + nz0 * cy;
      }
      pAttr.needsUpdate = true;
      nAttr.needsUpdate = true;

      // 3. Bowl Carapace matches the exact angle of the Newt's body (`0` pitch/roll offset), nested into the back!
      const bowlSp = spineAt(-0.31);
      const slosh = Math.sin(walkW - 0.8) * 0.015 * walkAmp
        + Math.sin(wigFreq - 1.0) * 0.014 * wiggleEnv;
      bowlCarapace.position.set(bowlSp.x, 0.25 + bowlSp.y, -0.31);
      bowlCarapace.rotation.set(
        0,
        0.04 + bowlSp.yaw * 0.85,
        slosh
      );

      // 4. Head & Gills lead the emergence first, sway gently & slowly, then calm for the macro zoom!
      const neckSp = spineAt(0.70);
      headGrp.position.set(
        lerp(neckSp.x, 0, smoother(zoomK)),
        0.17 + neckSp.y * zHold,
        0.88
      );
      headGrp.rotation.x = lerp(
        lerp(-0.12, -0.04, slopeLevel) + Math.sin(walkW * 2 - 0.9) * 0.032 * walkAmp + Math.sin(t * 1.35 + 0.5) * 0.024 * settled,
        0.02,
        zoomK
      );
      headGrp.rotation.y = (
        neckSp.yaw * 0.85
        + Math.sin(wigFreq + 0.25) * 0.062 * wiggleEnv
        + Math.sin(t * 0.78) * 0.048 * settled
      ) * zHold;
      headGrp.rotation.z = -bodyRoll * 0.45 + Math.cos(wigFreq) * 0.038 * wiggleEnv;
      gularGrp.scale.set(1, 1 + Math.sin(t * 1.35 - 0.6) * 0.22 * zHold, 1);

      eyeFG.setOpen(t, eyeOpenK);
      eyeBG.setOpen(t, eyeOpenK);

      for (const g of gills) {
        const wavePh = walkW - 0.9 - g.idx * 0.65;
        const wigG = Math.sin(wigFreq - 0.7 - g.idx * 0.55) * 0.095 * wiggleEnv;
        const idleG = Math.sin(t * 1.45 - g.idx * 0.75) * (0.048 * zHold + 0.015);
        const fan = lerp(-g.side * 0.34, 0, riseEase) + g.side * (Math.sin(wavePh) * 0.14 * walkAmp + wigG + idleG);
        g.grp.rotation.z = g.baseZ + fan;
        g.grp.rotation.y = -g.side * lerp(0.38, 0.05, riseEase) + Math.cos(wavePh) * 0.08 * walkAmp;
      }

      // 5. Shoreline Walking Gait (`walkAmp`) -> 100% Grounded Paws (`settled`) with Natural Upper-Limb Flex!
      for (const L of legs) {
        const s = L.side;
        const gSp = spineAt(L.z0);
        L.shoulder.position.set(
          gSp.x + Math.cos(gSp.yaw) * L.x0,
          L.y0 + gSp.y,
          L.z0 - Math.sin(gSp.yaw) * L.x0
        );

        const diagPhase = walkW + (L.front === (s > 0) ? 0 : Math.PI);
        const swing = Math.sin(diagPhase);
        const lift = Math.pow(0.5 + 0.5 * Math.cos(diagPhase), 1.6);
        const elbowLag = Math.sin(diagPhase - 0.62);
        const elbowLift = Math.pow(0.5 + 0.5 * Math.cos(diagPhase - 0.48), 1.5);
        const pawLag = Math.sin(diagPhase - 1.20);

        const shZWalk = s * (-0.08 + lift * 0.52);
        const shYWalk = -s * (-0.04 + swing * 0.52);
        const shXWalk = -shorePitch * 0.45 + 0.10 - lift * 0.28;

        // Counter-lean shoulder & elbow naturally toward the stationary shore footprint as the body sways above!
        const swayDX = bodySwayX + gSp.x;
        const shZGrounded = s * 0.06 - swayDX / 0.38 - bodyRoll * 0.85;
        const shYGrounded = -s * 0.12 - creature.rotation.y - gSp.yaw * 0.35;

        L.shoulder.rotation.z = lerp(shZWalk, shZGrounded, settled);
        L.shoulder.rotation.y = gSp.yaw + lerp(shYWalk, shYGrounded - gSp.yaw, settled);
        L.shoulder.rotation.x = lerp(shXWalk, -(bodyPitch + 0.02) * 0.65, settled);

        L.elbow.rotation.z = lerp(-s * (0.12 + elbowLift * 0.38), -s * 0.04 - swayDX * 0.35, settled);
        L.elbow.rotation.x = lerp(0.10 - elbowLag * 0.34, -0.06 + breath * 1.2, settled);

        L.paw.position.copy(L.pawBasePos);
        L.paw.rotation.set(lerp(0.16 - pawLag * 0.36, 0.02, settled), 0, -L.shoulder.rotation.z * 0.55 - L.elbow.rotation.z * 0.55);

        // Pin `paw` in `root` space once ashore (`settled > 0`) so feet NEVER slide a single pixel during the sway!
        if (settled > 0.001) {
          root.updateMatrixWorld(true);
          _vPaw.copy(L.pawHomeRoot);
          root.localToWorld(_vPaw);
          L.elbow.worldToLocal(_vPaw);
          L.paw.position.lerp(_vPaw, settled);

          root.getWorldQuaternion(_qWorld);
          _qWorld.multiply(L.pawHomeQuat);
          L.elbow.getWorldQuaternion(_qParent);
          _qParent.invert().multiply(_qWorld);
          L.paw.quaternion.slerp(_qParent, settled);
        }

        // Spawn a backward-moving ripple right as the paw touches down (`0.78 * PI`) while walking out of the water!
        const stepCycle = Math.floor((diagPhase - Math.PI * 0.78) / TAU);
        if (stepCycle !== L.lastStepCycle) {
          L.lastStepCycle = stepCycle;
          if (t > 0.05 && u > 0.16 && u < 0.86 && zoomK < 0.25) {
            const px = bodySwayX + s * 0.60;
            const pz = creature.position.z + (L.front ? 0.62 : -0.34);
            spawnShoreRipple(px, pz, t, 0.11, 0.86, 4.4);
          }
        }
      }

      // 6. V-Shaped Bow-Wake & Shoreline Ripples spawning where the waterline intersects the rising body (`zWater`)
      //    and streaming STEADILY BACKWARDS (`-Z`) so the centered Noodle Newt clearly walks forward out of the water!
      const wakeCycle = Math.floor(t / 1.05);
      if (wakeCycle !== lastWakePulse && t > 0.02 && zoomK < 0.25) {
        lastWakePulse = wakeCycle;
        const vSide = wakeCycle % 2 === 0 ? 1 : -1;
        if (u < 0.15) {
          spawnShoreRipple(0.0, 0.74, t, 0.10, 1.05, 4.6);
        } else if (u < 0.88) {
          const zWater = lerp(0.76, -0.92, clamp((u - 0.15) / 0.73, 0, 1));
          spawnShoreRipple(bodySwayX, zWater, t, 0.16, 1.34, 4.8);
          spawnShoreRipple(bodySwayX + vSide * 0.34, zWater - 0.14, t, 0.10, 0.86, 4.2);
        } else {
          spawnShoreRipple(vSide * 0.16, -0.78, t, 0.13, 1.12, 4.6);
        }
      }

      // Advect ALL active ripples steadily BACKWARDS (`z = z0 - vBack * age`) opposite the forward shoreline walk!
      const vBack = 0.46;
      for (const rp of ripplePool) {
        if (!rp.active) continue;
        const age = t - rp.bornT;
        if (age < 0 || age > rp.life || zoomK >= 0.42) {
          if (age > rp.life) rp.active = false;
          rp.grp.visible = false;
        } else {
          const p = age / rp.life;
          const rad = lerp(rp.r0, rp.r1, Math.pow(p, 0.68));
          rp.grp.visible = true;
          rp.grp.position.set(rp.x0, -0.873, rp.z0 - vBack * age);
          rp.grp.scale.set(rad, Math.max(0.01, (1 - p) * (1 - p * 0.35)), rad);
        }
      }

      // 7. Trailing Tail along the Underwater Slope -> Gentle Slow Pre-Zoom Sway -> Proud Upward Curl!
      const tailSp = spineAt(-0.65);
      tailGrp.position.set(tailSp.x, -0.11 + tailSp.y, -0.60);
      const tailUnfurl = smoother(clamp((u - 0.54) / 0.32, 0, 1));
      const tailWave = Math.sin(walkW - 3.0) * 0.34 * walkAmp
        + Math.sin(wigFreq - 2.0) * 0.22 * wiggleEnv
        + Math.sin(t * 0.98 - 1.2) * 0.13 * settled * zHold;
      tailGrp.rotation.y = tailSp.yaw + tailWave;
      tailGrp.rotation.x = lerp(-0.96, 0.05, tailUnfurl) + Math.cos(walkW * 2 - 2.4) * 0.045 * walkAmp + Math.cos(t * 1.25) * 0.022 * zHold;

      tailFinGrp.rotation.z = -(
        Math.sin(walkW - 3.8) * 0.26 * walkAmp
        + Math.sin(wigFreq - 2.7) * 0.18 * wiggleEnv
        + Math.sin(t * 0.98 - 2.0) * 0.10 * settled * zHold
      );
      tailFinGrp.rotation.x = lerp(-0.22, 0.0, tailUnfurl) + Math.cos(walkW - 3.6) * 0.12 * walkAmp;

      // Steam rises once the Ramen Bowl carapace emerges behind the head (`u > 0.32`)!
      const bowlBreached = smooth(clamp((u - 0.32) / 0.26, 0, 1));
      for (let i = 0; i < bowlPlumes.length; i++) {
        const p = (t * 0.18 + i * 0.5) % 1;
        const a = i * Math.PI + 0.6;
        bowlPlumes[i].position.set(Math.cos(a) * 0.20, 0.44 + p * 0.52, Math.sin(a) * 0.20);
        bowlPlumes[i].rotation.y = -a + p * 0.6;
        bowlPlumes[i].scale.setScalar(Math.max(0.001, Math.sin(p * Math.PI) * bowlBreached));
      }

      for (const st of strands) {
        const rotY = st.yTop * Math.cos(bodyPitch) - st.z * Math.sin(bodyPitch);
        const attachY = creature.position.y + rotY;
        const span = attachY - (-0.88);
        const alive = span > 0.02 && span < 0.72 && u < 0.92;
        if (alive) {
          const thin = (1 - clamp(span / 0.72, 0, 1)) * 1.10;
          st.grp.visible = true;
          st.grp.position.set(st.x + bodySwayX, -0.88, creature.position.z + st.z * Math.cos(bodyPitch));
          st.grp.scale.set(thin, span, thin);
        } else {
          st.grp.visible = false;
        }
      }

      for (let i = 0; i < drops.length; i++) {
        const p = (t * 0.36 + i * 0.09) % 1;
        const a = (i / 14) * TAU + 0.4;
        const rad = 0.42 + (i % 3) * 0.24;
        const zOff = Math.sin(a) * rad;
        const rotY = 0.28 * Math.cos(bodyPitch) - zOff * Math.sin(bodyPitch);
        const topDropY = creature.position.y + rotY;
        drops[i].visible = topDropY > -0.84 && u < 0.95 && zoomK < 0.45;
        if (drops[i].visible) {
          drops[i].position.set(
            Math.cos(a) * rad + bodySwayX,
            lerp(topDropY, -0.90, p * p),
            creature.position.z + zOff
          );
        }
      }
    };

    applyPose(0, 1.0, 0.92, 0, false);

    return {
      root,
      mat,
      eyeFocus: eyeFG.focusAnchor,
      /** @param {number} t @param {{ emerge?: number, eyeOpen?: number, zoom?: number }} [opts] */
      update(t, opts) {
        applyPose(
          t,
          opts && opts.emerge !== undefined ? opts.emerge : 1.0,
          opts && opts.eyeOpen !== undefined ? opts.eyeOpen : 0.92,
          opts && opts.zoom !== undefined ? opts.zoom : 0,
          true
        );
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
