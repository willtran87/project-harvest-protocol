// @ts-check
// Title screen waterfront diorama: sculpted artisan market plaza & living harbour (cozy) / Ark Sector 09 recovery dock (horror).
// All static architecture and props merge into a single Builder draw call; animated garnishes disable shadow casting so shadows stay rock-steady.
import * as THREE from 'three';
import { Builder, toonMat, setMatClass, setDetail } from '../gfx/build.js';
import { freezeStatic } from '../gfx/geo-index.js';
import { groundTexture, TEX_UNITS } from '../gfx/textures.js';
import { Theme } from '../core/theme.js';
import { WATER_FS, waterExtraU } from './water.js';

const H = Math.PI / 2;
const DIO_WATER_VERT = /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** Run `fn` with explicit Builder material class & texel pattern tile, then restore auto-classification. */
function withMat(cls, det, fn) {
  setMatClass(cls);
  setDetail(det);
  try { fn(); } finally { setMatClass(-1); setDetail(-1); }
}

function addDioLights(scene, def, shadowSize = 18) {
  const hemi = new THREE.HemisphereLight(def.hemi[0], def.hemi[1], def.hemi[2]);
  hemi.userData.base = def.hemi[2];
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(def.sun[0], def.sun[1]);
  const d = def.sunDir || [-0.55, 1, 0.35];
  sun.userData.dir = new THREE.Vector3(...d).normalize();
  sun.position.copy(sun.userData.dir).multiplyScalar(60);
  sun.userData.base = def.sun[1];
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const c = sun.shadow.camera;
  c.left = -shadowSize; c.right = shadowSize; c.top = shadowSize; c.bottom = -shadowSize; c.near = 1; c.far = 160;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);
  return { hemi, sun };
}

function makeDioWater(horror, tod = 0) {
  const S = 192, ext = 26, data = new Uint8Array(S * S * 4);
  const sdf = (x, z) => {
    const dIsland = 15.15 - Math.hypot(x, z);
    const dx = Math.abs(x + 15.4) - 1.5, dz = Math.abs(z + 2.4) - 0.85;
    const dPier = -(Math.max(dx, dz));
    return Math.max(dIsland, dPier);
  };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = ((i + 0.5) / S) * 2 * ext - ext, z = ((j + 0.5) / S) * 2 * ext - ext;
    const s = sdf(x, z), k = (j * S + i) * 4;
    data[k] = Math.max(0, Math.min(255, Math.round((-s / 8) * 255)));
    data[k + 1] = s > 0.3 ? 255 : 0;
    data[k + 2] = Math.max(0, Math.min(255, Math.round((s / 8) * 255)));
    data[k + 3] = 255;
  }
  const maskTex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  maskTex.magFilter = maskTex.minFilter = THREE.LinearFilter;
  maskTex.needsUpdate = true;
  const uRip = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0));
  const uLit = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0));
  const uLitC = Array.from({ length: 4 }, () => new THREE.Vector3());
  if (horror) {
    uLit[0].set(-15.8, 2.4, 3.2, 0.45); uLitC[0].set(0.24, 0.86, 0.52);
    uLit[1].set(-16.6, -2.4, 2.8, 0.38); uLitC[1].set(1.0, 0.47, 0.86);
  } else {
    const glowMul = tod === 2 ? 0.72 : tod === 1 ? 0.58 : 0.42;
    uLit[0].set(-16.8, -2.4, 3.6, glowMul); uLitC[0].set(1.0, 0.82, 0.45);
    uLit[1].set(-9.5, -6.5, 4.4, glowMul * 0.85); uLitC[1].set(1.0, 0.8, 0.48);
  }
  const extra = waterExtraU(horror);
  if (!horror && tod === 1) { extra.uBed.value.set(0xe4d4a6); extra.uGlow.value.set(0xffb866); }
  else if (!horror && tod === 2) { extra.uBed.value.set(0x889ab0); extra.uGlow.value.set(0xffd27a); }
  const c1 = horror ? 0x0e201d : tod === 2 ? 0x265c80 : tod === 1 ? 0x3b8ea8 : 0x45a4c0;
  const c2 = horror ? 0x1a3832 : tod === 2 ? 0x488caa : tod === 1 ? 0x8bc9c8 : 0x7fd4e4;
  const c3 = horror ? 0x4affc0 : tod === 2 ? 0xffe8c2 : tod === 1 ? 0xfff3d6 : 0xf0fdff;
  const uniforms = {
    uMask: { value: maskTex },
    uExt: { value: ext },
    uNight: { value: horror ? 1 : tod === 2 ? 0.82 : tod === 1 ? 0.36 : 0 },
    uWar: { value: horror ? 1 : 0 },
    uRip: { value: uRip },
    uLit: { value: uLit },
    uLitC: { value: uLitC },
    ...extra,
    time: { value: 0 },
    c1: { value: new THREE.Color(c1) },
    c2: { value: new THREE.Color(c2) },
    c3: { value: new THREE.Color(c3) },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: DIO_WATER_VERT, fragmentShader: WATER_FS, uniforms });
  mat.customProgramCacheKey = () => 'hp-dio-water';
  const geo = new THREE.PlaneGeometry(96, 96);
  geo.rotateX(-H);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  mesh.position.y = -1.16;
  return { mesh, mat, maskTex, uRip };
}

/** Build the sculpted moored sailboat / War stealth skiff. */
function buildMooredBoat(horror) {
  const grp = new THREE.Group();
  const bb = new Builder();
  const hull = horror ? 0x222830 : 0xc8583a, trim = horror ? 0x3a434e : 0xfdf4e2;
  withMat(horror ? 1 : 3, horror ? 9 : 4, () => {
    bb.cbox(hull, 1.48, 0.52, 2.75, 0, 0.18, -0.15, 0.06);
    bb.tbox(hull, 1.44, 0.5, 1.15, 0.22, 1.0, 0, 0.2, 1.72, 0, 0, 0, 0, 0.2);
    bb.cbox(trim, 1.58, 0.1, 2.84, 0, 0.46, -0.15, 0.03);
    bb.rbox(horror ? 0x161a20 : 0xeacfa8, 1.02, 0.64, 1.1, 0, 0.78, -0.72, 0.05);
    bb.cbox(horror ? 0x2c343e : 0x8a5a36, 1.1, 0.08, 1.18, 0, 1.12, -0.72, 0.02);
    bb.rbox(horror ? 0x283038 : 0x9c6840, 1.18, 0.08, 0.28, 0, 0.44, 0.48, 0.02);
  });
  // Portholes & port/starboard nav lamps
  withMat(1, 15, () => {
    for (const s of [-1, 1]) bb.cyl(horror ? 0x48525e : 0xd49a35, 0.11, 0.11, 0.04, 8, s * 0.52, 0.82, -0.72, 0, 0, H);
  });
  bb.gball(0xff4a3a, 1.6, 0.06, 0, -0.76, 0.56, 0.45);
  bb.gball(0x3ddc84, 1.6, 0.06, 0, 0.76, 0.56, 0.45);
  if (horror) {
    bb.gbox(0x3ddc84, 1.8, 0.56, 0.14, 0.06, 0, 0.86, -0.16);
    withMat(1, 15, () => {
      bb.cyl(0x38414c, 0.04, 0.05, 1.25, 6, 0, 1.72, -0.72);
      bb.box(0x4a5562, 0.78, 0.06, 0.12, 0, 2.26, -0.72, 0, 0.4, 0);
    });
    bb.gball(0xff78dc, 1.8, 0.11, 0, 0, 2.38, -0.72);
    bb.gball(0xd8f4ff, 2.0, 0.1, 0, 0, 0.54, 2.15);
  } else {
    withMat(3, 4, () => {
      bb.cyl(0x7a4e2e, 0.05, 0.065, 2.35, 7, 0, 1.56, 0.28);
      bb.cyl(0x8a5a36, 0.035, 0.04, 1.35, 6, 0, 1.08, 0.88, H, 0, 0);
      bb.cbox(0xc89252, 0.42, 0.34, 0.42, -0.26, 0.6, -0.02, 0.03);
    });
    // Billowed 3-panel gaff sail + masthead pennant
    withMat(4, 10, () => {
      bb.rbox(0xfdf6e6, 0.07, 0.72, 0.98, 0.06, 1.48, 0.82, 0.03, 0, 0.08, -0.05);
      bb.rbox(0xfffaf0, 0.07, 0.68, 0.84, 0.09, 2.08, 0.74, 0.03, 0.06, 0.1, -0.08);
      bb.cone(0xd8553a, 0.09, 0.42, 4, 0, 2.74, 0.12, -1.35, 0, 0);
    });
    // Coiled bow rope + brass milk churn + apples
    withMat(4, 8, () => bb.torus(0xd6b482, 0.18, 0.045, 0, 0.48, 1.32, H, 0, 0, 9));
    withMat(1, 15, () => {
      bb.cyl(0xd8a642, 0.13, 0.16, 0.36, 8, 0.28, 0.6, 0.05);
      bb.cyl(0xeac062, 0.09, 0.12, 0.1, 8, 0.28, 0.82, 0.05);
    });
  }
  grp.add(bb.build(undefined, { shadow: false }));
  grp.position.set(-17.1, -1.12, -4.8);
  grp.rotation.y = 0.88;
  return grp;
}

/** Build the outer cruising supply launch / War patrol cutter. */
function buildCruisingLaunch(horror) {
  const grp = new THREE.Group();
  const cb = new Builder();
  const ch = horror ? 0x1e242c : 0x368dad, ct = horror ? 0x343d48 : 0xfff6e6;
  withMat(horror ? 1 : 3, horror ? 9 : 4, () => {
    cb.cbox(ch, 1.26, 0.46, 2.35, 0, 0.18, -0.2, 0.05);
    cb.tbox(ch, 1.22, 0.44, 0.95, 0.2, 1.0, 0, 0.2, 1.38, 0, 0, 0, 0, 0.18);
    cb.cbox(ct, 1.36, 0.09, 2.42, 0, 0.43, -0.2, 0.02);
    cb.rbox(horror ? 0x14181e : 0xf5dfbe, 0.88, 0.56, 1.02, 0, 0.72, -0.36, 0.04);
    cb.cbox(horror ? 0x262e38 : 0xd8553a, 0.96, 0.08, 1.1, 0, 1.02, -0.36, 0.02);
  });
  if (!horror) {
    withMat(3, 8, () => cb.cbox(0xc99658, 0.38, 0.28, 0.38, 0, 0.56, 0.58, 0.03));
  }
  cb.gball(horror ? 0x3ddc84 : 0xffe89e, 1.8, 0.1, 0, 0, 1.18, -0.36);
  grp.add(cb.build(undefined, { shadow: false }));
  return grp;
}

/** Add a round aproned villager (cozy) or dormant pilot stasis pod (horror) into a separate Group for gentle idle breathing. */
function buildPlazaResident(horror, idx) {
  const grp = new THREE.Group();
  const b = new Builder();
  if (horror) {
    withMat(1, 9, () => {
      b.cyl(0x20252c, 0.32, 0.38, 0.22, 8, 0, 0.11, 0);
      b.rbox(0x323942, 0.54, 0.98, 0.52, 0, 0.7, 0, 0.14);
      b.cbox(0xd99b26, 0.58, 0.07, 0.56, 0, 0.32, 0, 0.02);
    });
    b.gbox(idx === 0 ? 0x3ddc84 : 0x2ee6ff, 1.6, 0.32, 0.16, 0.05, 0, 0.86, 0.26);
    b.gball(0xff78dc, 1.5, 0.055, 0, 0.16, 0.58, 0.26);
  } else {
    const bodyCol = idx === 0 ? 0xffb890 : 0xffdf94;
    const hatCol = idx === 0 ? 0xfffaf0 : 0xe4b86a;
    withMat(4, 14, () => {
      b.ball(bodyCol, 0.38, 1, 0, 0.44, 0, 1, 1.06, 0.95);
      b.ball(bodyCol, 0.28, 1, 0, 0.98, 0.03);
      for (const s of [-1, 1]) {
        b.ball(bodyCol, 0.1, 0, s * 0.18, 1.22, 0);
        b.ball(bodyCol, 0.09, 0, s * 0.34, 0.56, 0.08);
      }
    });
    // Apron, eyes, rosy cheeks, and chef toque / straw sun-hat
    withMat(4, 10, () => b.ball(0xfff8ec, 0.28, 0, 0, 0.4, 0.18, 0.92, 0.88, 0.48));
    for (const s of [-1, 1]) {
      b.ball(0x3a2822, 0.034, 0, s * 0.095, 1.02, 0.26);
      b.ball(0xe86a7a, 0.046, 0, s * 0.17, 0.94, 0.23, 1, 0.6, 0.4);
    }
    if (idx === 0) {
      withMat(4, 10, () => {
        b.cyl(hatCol, 0.2, 0.19, 0.14, 10, 0, 1.24, 0);
        b.ball(hatCol, 0.23, 1, 0, 1.38, 0, 1.05, 0.72, 1.05);
      });
    } else {
      withMat(3, 8, () => {
        b.cyl(hatCol, 0.36, 0.36, 0.04, 12, 0, 1.21, 0);
        b.cyl(hatCol, 0.2, 0.22, 0.13, 10, 0, 1.28, 0);
      });
      b.cyl(0xd8553a, 0.215, 0.22, 0.035, 10, 0, 1.235, 0);
    }
  }
  const mesh = b.build();
  grp.add(mesh);
  return grp;
}

export function buildDiorama(progress = 0) {
  const horror = Theme.idx === 1;
  const tod = horror ? 0 : progress >= 8 ? 2 : progress >= 4 ? 1 : 0;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(horror ? 0x0a110f : tod === 2 ? 0x4d5d84 : tod === 1 ? 0xf6cea4 : 0xbee6f5);
  const lights = addDioLights(scene, horror
    ? { hemi: [0x76948e, 0x1c151e, 1.15], sun: [0xcfe8da, 1.35], sunDir: [-0.5, 1, 0.5] }
    : tod === 2
      ? { hemi: [0xe6d4c8, 0x5c4c68, 0.76], sun: [0xffb48c, 0.88], sunDir: [-0.78, 0.56, 0.44] }
      : tod === 1
        ? { hemi: [0xffebd0, 0xb88268, 0.84], sun: [0xffc47c, 1.22], sunDir: [-0.74, 0.68, 0.46] }
        : { hemi: [0xfff3df, 0xc79a78, 0.88], sun: [0xfff4da, 1.28], sunDir: [-0.5, 1, 0.5] }, 18);
  lights.sun.target.position.set(0, 0, 0);

  const tex = groundTexture(horror ? 'plate' : 'cobble', horror ? [0x3d434a, 0x2e333a, 0x171a1f] : [0xf5ead5, 0xe4c79c, 0xb28b68], horror ? 5 : 7);
  const fg = new THREE.CircleGeometry(15, 36); fg.rotateX(-H);
  const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 30 / TEX_UNITS, uv.getY(i) * 30 / TEX_UNITS);
  const floor = new THREE.Mesh(fg, toonMat({ vertexColors: false, map: tex })); floor.receiveShadow = true; scene.add(floor);
  floor.position.y = 0.012; // lifted clear of the plaza slab's top face at y = 0: the two fought for depth and the paving showed dark hatched streaks

  const sea = makeDioWater(horror, tod);
  scene.add(sea.mesh);

  const b = new Builder();
  const W = horror
    ? { wood: 0x2d3138, woodD: 0x1e2126, a1: 0x522d28, a2: 0x3e444c, post: 0x3e444c, lamp: 0xff3b2a, crate: 0x363b42, leaf: 0x2a3a30, leaf2: 0x1e2a24 }
    : { wood: 0xb07a4a, woodD: 0x8a5a36, a1: 0xd8553a, a2: 0xfaf3e4, post: 0x8a5a36, lamp: 0xffd27a, crate: 0xc89a5a, leaf: 0x5fa052, leaf2: 0x7fc06a };

  // 1. Dressed masonry quay wall, bevelled stone coping blocks, and cast bollards with mooring rings
  withMat(horror ? 1 : 0, horror ? 9 : 6, () => {
    b.cyl(horror ? 0x181c22 : 0x9c6e56, 15.18, 14.75, 1.24, 36, 0, -0.62, 0);
    b.cyl(horror ? 0x101418 : 0x7d5542, 15.42, 15.2, 0.34, 36, 0, -1.12, 0);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2, rx = Math.cos(a) * 14.92, rz = Math.sin(a) * 14.92;
      const copeCol = horror ? (i % 2 ? 0x2a3038 : 0x22272e) : (i % 2 ? 0xefe0c6 : 0xe3ceae);
      b.cbox(copeCol, 2.52, 0.18, 0.56, rx, 0.07, rz, 0.04, 0, -a + H, 0);
    }
  });
  withMat(1, 15, () => {
    for (let i = 1; i < 36; i += 4) {
      const a = (i / 36) * Math.PI * 2, bx = Math.cos(a) * 14.5, bz = Math.sin(a) * 14.5;
      b.cyl(horror ? 0x383f47 : 0x4e3c34, 0.15, 0.21, 0.44, 8, bx, 0.28, bz);
      b.cyl(horror ? 0xd99b26 : 0x6b5246, 0.22, 0.18, 0.1, 8, bx, 0.53, bz);
      if (!horror && i % 8 === 1) b.torus(0xd49a35, 0.23, 0.05, bx, 0.14, bz, H, 0, 0, 8);
    }
  });

  // 2. Timber harbour jetty with cross-braced pilings, fenders, lobster pots, and lifebuoy ring
  {
    const px = -15.55, pz = -2.4;
    withMat(horror ? 1 : 3, horror ? 9 : 4, () => {
      b.cbox(horror ? 0x262b32 : 0x9c6840, 3.25, 0.18, 1.82, px, -0.18, pz, 0.04);
      for (let k = 0; k < 6; k++) {
        b.cbox(horror ? 0x323840 : (k % 2 ? 0xb98252 : 0xa87346), 0.46, 0.07, 1.74, px - 1.25 + k * 0.5, -0.06, pz, 0.02);
      }
      for (const [dx, dz] of [[-1.35, -0.78], [-1.35, 0.78], [0.4, -0.78], [0.4, 0.78]]) {
        b.cyl(horror ? 0x1c2026 : 0x6e472b, 0.13, 0.15, 1.75, 6, px + dx, -0.58, pz + dz);
      }
      b.box(horror ? 0x222830 : 0x7a5032, 0.08, 0.08, 1.72, px - 1.35, -0.45, pz, 0.32, 0, 0);
      b.cyl(horror ? 0x383f47 : 0x7a5032, 0.09, 0.11, 1.68, 6, px - 1.35, 0.74, pz - 0.74);
    });
    // Pier lantern + mounted lifebuoy ring
    withMat(1, 15, () => b.cbox(horror ? 0x2c343e : 0x4a382e, 0.28, 0.08, 0.28, px - 1.35, 1.68, pz - 0.74, 0.02));
    b.gball(horror ? 0xff78dc : 0xffe29a, 1.75, 0.2, 0, px - 1.35, 1.52, pz - 0.74);
    withMat(9, 10, () => {
      b.torus(horror ? 0xd99b26 : 0xfdf6e6, 0.25, 0.065, px - 1.24, 0.72, pz - 0.74, 0, H, 0, 10);
      for (const a of [0, H, Math.PI, H * 3]) {
        b.box(horror ? 0x20252c : 0xd8553a, 0.09, 0.13, 0.13, px - 1.23, 0.72 + Math.sin(a) * 0.25, pz - 0.74 + Math.cos(a) * 0.25);
      }
    });
    // Hanging fenders & crab/lobster pots on pier
    for (const dz of [-0.42, 0.42]) b.cyl(horror ? 0x1e2228 : 0x3d3530, 0.1, 0.1, 0.42, 7, px - 1.66, -0.26, pz + dz);
    withMat(horror ? 1 : 3, horror ? 9 : 8, () => {
      b.rbox(horror ? 0x343b44 : 0xc69456, 0.56, 0.36, 0.44, px + 0.35, 0.14, pz + 0.48, 0.06, 0, 0.25, 0);
      b.rbox(horror ? 0x2b3138 : 0xb58348, 0.48, 0.3, 0.38, px + 0.85, 0.11, pz + 0.52, 0.05, 0, -0.2, 0);
    });
    for (const [lx, lz, r0] of [[-15.9, 5.4, 0.36], [-16.4, 6.1, 0.28], [-13.8, -8.2, 0.34], [-14.4, -8.8, 0.26]]) {
      b.cyl(horror ? 0x182822 : 0x5da84e, r0, r0, 0.03, 7, lx, -1.13, lz);
      if (!horror && r0 > 0.3) b.ball(0xff9ec0, 0.11, 0, lx + 0.05, -1.07, lz);
    }
  }

  // 3. Inlaid centrepiece medallion under the Frame
  if (horror) {
    withMat(1, 9, () => {
      b.cyl(0x1f252b, 3.65, 3.72, 0.02, 8, 0, 0.01, 0);
      b.cyl(0x2d353d, 3.18, 3.22, 0.024, 8, 0, 0.012, 0);
      b.cyl(0x161b20, 2.78, 2.8, 0.028, 8, 0, 0.014, 0);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + Math.PI / 8, rx = Math.cos(a) * 3.02, rz = Math.sin(a) * 3.02;
        b.box(k % 2 ? 0xd99b26 : 0x232a30, 0.56, 0.028, 0.16, rx, 0.016, rz, 0, -a, 0);
      }
    });
    for (let k = 0; k < 4; k++) {
      const a = (k * H) + Math.PI / 4;
      b.gbox(0x3ddc84, 1.7, 0.36, 0.03, 0.12, Math.cos(a) * 2.55, 0.018, Math.sin(a) * 2.55, 0, -a, 0);
    }
  } else {
    withMat(0, 6, () => {
      b.cyl(0xc97853, 3.55, 3.6, 0.018, 24, 0, 0.009, 0);
      b.cyl(0xfaf0dc, 3.18, 3.2, 0.022, 24, 0, 0.011, 0);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        b.box(k % 2 ? 0xd8553a : 0xe9b22a, 0.24, 0.024, 2.95, 0, 0.012, 0, 0, a, 0);
      }
      b.cyl(0x8fc9a8, 2.18, 2.2, 0.025, 20, 0, 0.013, 0);
      b.cyl(0xfdf6e6, 1.84, 1.86, 0.028, 20, 0, 0.014, 0);
    });
  }

  // 4. Four Artisan Market Stalls (cozy) / Fortified Salvage Bays (horror)
  const stalls = [[-6.5, -3.5, 0.5], [-2.5, -7, 0], [3.5, -8, -0.3], [-8.5, 2.5, 1.2]];
  stalls.forEach(([x, z, r], i) => {
    const c = Math.cos(r), s = Math.sin(r), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const tilt = horror ? (i % 2 ? 0.16 : -0.1) : 0;
    // Panelled wood counter + chamfered overhang top + corner posts with knee braces
    withMat(horror ? 1 : 3, horror ? 9 : 4, () => {
      const [px, pz] = P(0, 0);
      b.cbox(W.wood, 3.4, 1.06, 1.56, px, 0.53, pz, 0.05, 0, r, tilt * 0.3);
      for (const lx of [-0.95, 0, 0.95]) {
        const [fx, fz] = P(lx, 0.77);
        b.cbox(W.woodD, 0.76, 0.68, 0.06, fx, 0.52, fz, 0.02, 0, r, 0);
      }
      b.cbox(W.woodD, 3.64, 0.14, 1.82, px, 1.14, pz, 0.04, 0, r, tilt * 0.3);
      for (const sx of [-1.6, 1.6]) {
        const [qx, qz] = P(sx, -0.7);
        b.cbox(W.post, 0.17, 3.22, 0.17, qx, 1.61, qz, 0.02, 0, r, tilt);
        const [kx, kz] = P(sx - Math.sign(sx) * 0.24, -0.68);
        b.box(W.woodD, 0.52, 0.09, 0.09, kx, 2.74, kz, 0, r, Math.sign(sx) * 0.65);
      }
    });
    // Stitched striped awning + scalloped valance + table runner
    const aw1 = horror ? W.a1 : [0x6fa889, 0xd8553a, 0xe0a020, 0xd8553a][i % 4];
    withMat(horror ? 1 : 4, horror ? 7 : 10, () => {
      if (!horror) {
        const [rx0, rz0] = P(0, 0.06);
        b.cbox(0xfff8ea, 3.2, 0.04, 1.24, rx0, 1.22, rz0, 0.015, 0, r, 0);
      }
      for (let k = 0; k < 5; k++) {
        const [px, pz] = P(-1.44 + k * 0.72, -0.2);
        if (horror && k === 2 && i % 2) continue;
        b.cbox(k % 2 ? aw1 : W.a2, 0.74, 0.12, 2.34, px, 3.15 - (horror ? k * 0.05 : 0), pz, 0.03, 0.22, r, tilt);
        if (!horror) {
          const [vx, vz] = P(-1.44 + k * 0.72, 0.94);
          b.rbox(k % 2 ? aw1 : W.a2, 0.7, 0.24, 0.08, vx, 2.81, vz, 0.03, 0, r, 0);
        }
      }
    });
    // Artisan stall goods (Market) vs Stencilled Salvage Cases (War)
    if (horror) {
      withMat(1, 9, () => {
        for (let k = 0; k < 3; k++) {
          const [px, pz] = P(-0.95 + k * 0.92, 0.12);
          b.cbox(k % 2 ? 0x3c424a : 0x262b32, 0.56, 0.34, 0.46, px, 1.38, pz, 0.03, 0, r + k * 0.25, 0);
          b.box(0xd99b26, 0.26, 0.05, 0.02, px, 1.4, pz + 0.23, 0, r + k * 0.25, 0);
        }
      });
      const [gx, gz] = P(0.6, 0.45);
      b.gbox(i % 2 ? 0x3ddc84 : 0xff5a1a, 1.9, 0.48, 0.07, 0.14, gx, 1.25, gz, 0, r, 0);
    } else if (i === 0) {
      // Bakery stall: wicker baskets of scored baguettes + brass scale
      withMat(3, 8, () => {
        for (const lx of [-0.95, 0.05]) {
          const [bx, bz] = P(lx, 0.12);
          b.rbox(0xd6b07c, 0.78, 0.16, 0.56, bx, 1.3, bz, 0.04, 0, r, 0);
        }
      });
      withMat(5, 1, () => {
        for (let k = 0; k < 3; k++) {
          const [bx, bz] = P(-1.12 + k * 0.18, 0.12);
          b.rbox(0xdfa052, 0.15, 0.13, 0.58, bx, 1.44, bz, 0.05, 0.18, r + 0.12, 0);
        }
        for (let k = 0; k < 3; k++) {
          const [bx, bz] = P(-0.1 + k * 0.18, 0.14);
          b.ball(0xe6ac5c, 0.14, 1, bx, 1.43, bz, 1.3, 0.72, 0.9);
        }
      });
      withMat(1, 15, () => {
        const [sx, sz] = P(1.08, 0.14);
        b.cyl(0xd49a35, 0.16, 0.2, 0.08, 8, sx, 1.28, sz);
        b.cyl(0xd49a35, 0.035, 0.04, 0.36, 6, sx, 1.46, sz);
        b.box(0xeac062, 0.42, 0.03, 0.03, sx, 1.62, sz, 0, r, 0);
      });
    } else if (i === 1) {
      // Patisserie stall: frosted layer cakes, berry tarts, and hanging herbs under eaves
      withMat(2, 11, () => {
        for (const [lx, col] of [[-0.95, 0xfff4e2], [0, 0xffcdd8], [0.95, 0xffe59e]]) {
          const [cx, cz] = P(lx, 0.14);
          b.cyl(0xffffff, 0.3, 0.26, 0.06, 10, cx, 1.27, cz);
          b.cyl(col, 0.24, 0.25, 0.22, 10, cx, 1.41, cz);
          b.ball(0xd8442f, 0.065, 0, cx, 1.56, cz);
        }
      });
      withMat(4, 5, () => {
        for (let k = 0; k < 4; k++) {
          const [hx, hz] = P(-1.05 + k * 0.7, 0.55);
          b.cone(k % 2 ? 0x7ab668 : 0x9c7ec4, 0.1, 0.36, 5, hx, 2.68, hz, Math.PI, 0, 0);
        }
      });
    } else if (i === 2) {
      // Fromagerie & jam jars
      withMat(6, 6, () => {
        for (const [lx, col] of [[-0.9, 0xf4c44e], [-0.2, 0xfbe08a]]) {
          const [cx, cz] = P(lx, 0.12);
          b.cyl(col, 0.26, 0.26, 0.18, 10, cx, 1.33, cz);
        }
      });
      withMat(8, 11, () => {
        for (let k = 0; k < 3; k++) {
          const [jx, jz] = P(0.48 + k * 0.34, 0.14);
          b.cyl([0xd8442f, 0xe8962e, 0x9c4878][k], 0.11, 0.11, 0.24, 8, jx, 1.36, jz);
          b.cyl(0xfdf6e6, 0.12, 0.12, 0.04, 8, jx, 1.5, jz);
        }
      });
    } else {
      // Orchard produce stall: tilted wicker crates overflowing with fruit
      withMat(3, 8, () => {
        for (let k = 0; k < 3; k++) {
          const [bx, bz] = P(-0.95 + k * 0.95, 0.12);
          b.cbox(0xd2a870, 0.68, 0.18, 0.52, bx, 1.32, bz, 0.03, 0.15, r, 0);
        }
      });
      withMat(7, 16, () => {
        for (let k = 0; k < 6; k++) {
          const [fx, fz] = P(-1.08 + k * 0.44, 0.14);
          b.ball([0xd8442f, 0xf2a02e, 0x7fb65a][k % 3], 0.16, 1, fx, 1.45, fz);
        }
      });
    }
    if (!horror && i < 3) {
      const [bx, bz] = P(2.05, 0.25);
      withMat(3, 8, () => b.cyl(0xb8834e, 0.34, 0.27, 0.48, 9, bx, 0.24, bz));
      withMat(7, 16, () => {
        b.ball(i % 2 ? 0xf2a83b : 0xd8553a, 0.17, 1, bx - 0.08, 0.53, bz);
        b.ball(0x7fb65a, 0.15, 1, bx + 0.1, 0.52, bz + 0.06);
      });
    }
  });

  // 5. Scrollwork Lamp Posts, Lantern Housings & Fluttering Bunting
  const posts = [[-9.5, -6.5], [-4.5, -10], [1.5, -10.5], [7, -8]];
  posts.forEach(([x, z], i) => {
    withMat(horror ? 1 : 3, horror ? 15 : 4, () => {
      b.cyl(W.woodD, 0.24, 0.3, 0.38, 8, x, 0.19, z);
      b.cyl(W.post, 0.11, 0.16, 4.9, 7, x, 2.55, z);
      b.torus(W.post, 0.24, 0.04, x + 0.22, 4.78, z + 0.1, 0, -0.4, 0, 8);
      b.cyl(W.woodD, 0.24, 0.12, 0.14, 7, x, 5.42, z);
    });
    b.gball(W.lamp, horror ? (i % 2 ? 2.4 : 0.5) : 1.75, 0.28, 1, x, 5.12, z, 0.92, 1.12, 0.92);
  });
  for (let i = 0; i < posts.length - 1; i++) {
    const [ax, az] = posts[i], [bx, bz] = posts[i + 1];
    for (let k = 1; k < 7; k++) {
      const u = k / 7, x = ax + (bx - ax) * u, z = az + (bz - az) * u, y = 4.9 - Math.sin(u * Math.PI) * (horror ? 1.2 : 0.6);
      if (horror) {
        b.box(0x181c21, 0.1, 0.1, 0.6, x, y, z, 0, Math.atan2(bx - ax, bz - az));
        if (k === 3 && i === 2) b.gball(0xff78dc, 1.8, 0.14, 0, x, y - 0.12, z);
      } else {
        withMat(4, 10, () => b.cone([0xd8553a, 0xe9b22a, 0x8fc9a8, 0xfaf3e4][(k + i) % 4], 0.26, 0.52, 4, x, y - 0.26, z, Math.PI, 0, 0));
        if (k % 3 === 0) b.gball(k === 3 ? 0xffe6a3 : 0xffb294, 1.4, 0.2, 1, x, y - 0.18, z, 0.9, 1.18, 0.9);
      }
    }
  }

  // 6. Bevelled Crates, Gnarled Blossom Tree with Mason-Jar Lanterns, Planters & Paw Sign
  withMat(horror ? 1 : 3, horror ? 9 : 4, () => {
    for (const [x, z, s] of [[6.5, -4.5, 1], [7.6, -3.6, 0.8], [-10, -1, 1], [4.5, -10.5, 0.9]]) {
      b.cbox(W.crate, s, s, s, x, s / 2, z, 0.05, 0, x, 0);
    }
    // Gnarled tree roots, trunk, and forked boughs
    b.cyl(W.woodD, 0.42, 0.58, 3.4, 8, -11, 1.7, -5);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + 0.4;
      b.cone(W.woodD, 0.22, 0.75, 5, -11 + Math.cos(a) * 0.44, 0.28, -5 + Math.sin(a) * 0.44, 0, -a, -0.55);
    }
    b.cyl(W.woodD, 0.18, 0.28, 1.6, 6, -10.35, 3.65, -4.55, 0.25, 0, -0.52);
    b.cyl(W.woodD, 0.16, 0.26, 1.5, 6, -11.65, 3.55, -5.45, -0.22, 0, 0.48);
  });
  withMat(4, 5, () => {
    b.ball(W.leaf, 2.28, 1, -11, 4.5, -5, 1.05, 0.88, 1.05);
    b.ball(W.leaf2, 1.55, 1, -10.05, 5.42, -4.45);
    b.ball(W.leaf2, 1.42, 1, -11.9, 4.95, -5.6);
    b.ball(W.leaf, 1.15, 1, -10.2, 4.15, -3.85);
  });
  if (!horror) {
    for (const [fx, fy, fz] of [[-9.7, 4.85, -3.5], [-11.6, 5.5, -4.05], [-10.4, 6.12, -4.8], [-9.4, 4.35, -3.65], [-10.9, 4.6, -3.4]]) {
      b.ball(fx > -10.2 ? 0xffb4c8 : 0xfff4f6, 0.2, 0, fx, fy, fz);
    }
    // Two hanging mason-jar lanterns under the blossom boughs
    for (const [jx, jy, jz] of [[-9.85, 3.35, -3.95], [-11.55, 3.45, -4.45]]) {
      b.cyl(0x6e472b, 0.018, 0.018, 0.65, 4, jx, jy + 0.42, jz);
      b.cyl(0x4a382e, 0.1, 0.1, 0.05, 7, jx, jy + 0.14, jz);
      b.gball(0xffe29a, 1.65, 0.13, 1, jx, jy, jz, 0.88, 1.2, 0.88);
    }
  }
  const planterCoords = progress >= 4 && !horror
    ? [[9, -1.5], [-3, 9.5], [10, 4], [1.6, 8.9], [-7.8, 6.8]]
    : [[9, -1.5], [-3, 9.5], [10, 4]];
  planterCoords.forEach(([x, z], pi) => {
    withMat(0, 6, () => {
      b.cyl(horror ? 0x2c3036 : 0xc2743c, 0.62, 0.48, 0.72, 9, x, 0.36, z);
      b.cyl(horror ? 0x3a3f45 : 0xd6884e, 0.69, 0.64, 0.13, 9, x, 0.72, z);
    });
    if (horror) b.cone(0x3a3f45, 0.3, 1.2, 4, x, 1.2, z);
    else {
      withMat(4, 5, () => {
        b.ball(W.leaf, 0.72, 1, x, 1.15, z);
        b.ball(W.leaf2, 0.48, 1, x - 0.22, 1.42, z - 0.15);
      });
      for (let k = 0; k < 3; k++) {
        const fa = k * 2.1 + pi;
        b.ball([0xff8ab0, 0xffd84a, 0xffffff][(pi + k) % 3], 0.18, 0, x + Math.cos(fa) * 0.32, 1.48 + (k % 2) * 0.12, z + Math.sin(fa) * 0.32);
      }
    }
  });

  // Paw sign (both layers)
  withMat(horror ? 1 : 3, horror ? 9 : 4, () => {
    b.cbox(W.post, 0.22, 3.6, 0.22, 9.5, 1.8, -6, 0.03);
    b.cbox(horror ? 0x7a2a22 : 0xd8553a, 2.24, 1.34, 0.22, 9.5, 3.9, -6, 0.04, 0, -0.6, horror ? 0.2 : 0);
  });
  b.ball(0xfaf3e4, 0.3, 0, 9.4, 3.8, -5.86, 1, 1, 0.3);
  for (let k = 0; k < 3; k++) b.ball(0xfaf3e4, 0.13, 0, 9.4 + (k - 1) * 0.3, 4.25, -5.86 + (k - 1) * 0.2, 1, 1, 0.3);

  // 7. Foreground Octagonal Fountain (Market) / Fractured Coolant Manifold (War) + Bistro Corner + Vintage Bicycle
  const FX = -2.3, FZ = 5.2;
  if (horror) {
    // Fractured octagonal monument / Chorus conduit at (-2.3, 5.2) + salvaged courier bike + tactical telemetry
    withMat(1, 9, () => {
      b.cyl(0x232830, 1.48, 1.62, 0.44, 8, FX, 0.22, FZ);
      b.cyl(0x161a20, 1.22, 1.24, 0.1, 8, FX, 0.46, FZ);
      b.cbox(0x2e353e, 0.56, 0.92, 0.56, FX, 0.88, FZ, 0.04, 0.08, 0.4, -0.06);
      for (let i = 0; i < 6; i++) {
        b.cbox(i % 2 ? 0x2a2e36 : 0x3c4148, 0.78 + (i % 3) * 0.35, 0.46, 0.66, -1.6 + i * 1.35, 0.23, 8.5 - (i % 2) * 0.75, 0.04, 0.1 * i, i, 0);
      }
      b.cbox(0x1c2026, 0.3, 1.72, 0.3, 8.2, 0.86, -2.6, 0.03);
      b.cyl(0x28222e, 0.16, 0.22, 2.2, 6, 5.6, 1.1, -6.9);
      // Wrecked courier bike beside salvage bay
      b.cbox(0x523428, 1.35, 0.18, 0.14, 3.55, 0.24, -4.35, 0.02, 0, -0.45, 0.48);
      b.torus(0x22262c, 0.34, 0.045, 3.1, 0.16, -4.15, H, 0, 0.35, 10);
      b.torus(0x22262c, 0.34, 0.045, 4.0, 0.34, -4.55, 0, -0.45, 0, 10);
    });
    b.gball(0xff78dc, 1.9, 0.17, 0, FX, 1.42, FZ);
    b.gbox(0x3ddc84, 1.5, 0.32, 0.06, 0.32, FX + 0.42, 0.52, FZ + 0.24);
    b.gbox(0x3ddc84, 1.5, 0.14, 1.35, 0.14, 8.2, 1.75, -2.6);
    b.gball(0xff78dc, 2.0, 0.18, 0, 5.6, 2.3, -6.9);
    for (let k = 0; k < 5; k++) {
      const u = k / 4;
      b.gball(0xff78dc, 1.5, 0.075, 0, 3.8 + u * 1.8, 1.15 - Math.sin(u * Math.PI) * 0.42 + u * 0.65, -7.7 + u * 0.8);
    }
  } else {
    // Carved octagonal stone fountain with bevelled coping, brass spouts, wish-coins & multi-petal water lilies
    withMat(0, 6, () => {
      b.cyl(0xcdc4b0, 1.56, 1.68, 0.22, 8, FX, 0.11, FZ);
      b.cyl(0xdcd4c2, 1.42, 1.5, 0.42, 8, FX, 0.38, FZ);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + Math.PI / 8;
        b.cbox(0xefe8d8, 1.18, 0.13, 0.28, FX + Math.cos(a) * 1.38, 0.61, FZ + Math.sin(a) * 1.38, 0.03, 0, -a + H, 0);
      }
      b.cyl(0xd9d2c0, 0.28, 0.4, 1.15, 8, FX, 1.04, FZ);
      b.cyl(0xefe8d8, 0.64, 0.46, 0.16, 8, FX, 1.34, FZ);
      b.cyl(0xd9d2c0, 0.16, 0.22, 0.36, 8, FX, 1.58, FZ);
    });
    withMat(8, 11, () => {
      b.cyl(0x74d0f0, 1.26, 1.26, 0.08, 12, FX, 0.56, FZ);
      b.cyl(0x88dcfa, 0.52, 0.52, 0.05, 8, FX, 1.41, FZ);
    });
    withMat(1, 15, () => {
      for (let k = 0; k < 4; k++) {
        const a = k * H + 0.4;
        b.cyl(0xd49a35, 0.04, 0.05, 0.22, 6, FX + Math.cos(a) * 0.52, 1.36, FZ + Math.sin(a) * 0.52, 0, -a, H * 0.8);
      }
      for (const [cx, cz] of [[0.35, -0.42], [-0.48, 0.22], [0.18, 0.58]]) {
        b.cyl(0xf2b838, 0.055, 0.055, 0.02, 7, FX + cx, 0.605, FZ + cz);
      }
    });
    b.gball(0xe8f9ff, 1.35, 0.21, 1, FX, 1.82, FZ);
    for (const [lx, lz, r0, fl] of [[0.62, 0.26, 0.23, 0xff9ab8], [-0.56, -0.38, 0.2, 0xfff4f8], [0.18, -0.68, 0.17, 0]]) {
      b.cyl(0x6ebd5e, r0, r0, 0.03, 8, FX + lx, 0.615, FZ + lz);
      if (fl) {
        for (let p = 0; p < 4; p++) {
          const pa = p * H;
          b.ball(fl, 0.065, 0, FX + lx + Math.cos(pa) * 0.06, 0.66, FZ + lz + Math.sin(pa) * 0.06, 1.2, 0.7, 1.2);
        }
        b.ball(0xffd84a, 0.045, 0, FX + lx, 0.68, FZ + lz);
      }
    }

    // Chalkboard A-frame with campaign tally stars (4.8, -4.9) + Vintage Delivery Bicycle (3.55, -4.35)
    withMat(3, 4, () => {
      for (const s of [-1, 1]) b.rbox(0x8a5a36, 0.78, 1.08, 0.07, 4.8 + s * 0.08, 0.52, -4.9 - s * 0.14, 0.03, s * -0.22, -0.55, 0);
    });
    b.box(0x363230, 0.62, 0.82, 0.04, 4.86, 0.56, -4.77, -0.22, -0.55, 0);
    const stars = Math.min(10, progress);
    for (let k = 0; k < Math.max(2, stars); k++) {
      const row = (k / 5) | 0, col = k % 5;
      b.box(stars > 0 ? 0xffd86b : 0xfaf3e4, 0.06, 0.06, 0.02, 4.68 + col * 0.09, 0.78 - row * 0.14, -4.68 - col * 0.05, -0.22, -0.55, 0);
    }
    // Vintage ruby-red bakery bicycle with wicker basket & baguettes
    {
      const bx0 = 3.55, bz0 = -4.25, byaw = -0.52, bc = Math.cos(byaw), bs = Math.sin(byaw);
      const BP = (lx, lz) => [bx0 + lx * bc + lz * bs, bz0 - lx * bs + lz * bc];
      withMat(9, 0, () => {
        for (const lx of [-0.52, 0.52]) {
          const [wx, wz] = BP(lx, 0);
          b.torus(0x4a3430, 0.32, 0.038, wx, 0.34, wz, 0, byaw, 0, 12);
        }
      });
      withMat(2, 11, () => {
        const [mx, mz] = BP(0, 0), [fx2, fz2] = BP(0.42, 0), [rx2, rz2] = BP(-0.22, 0);
        b.rbox(0xd84834, 0.92, 0.055, 0.055, mx, 0.62, mz, 0.02, 0, byaw, 0.12);
        b.rbox(0xd84834, 0.055, 0.54, 0.055, fx2, 0.64, fz2, 0.02, 0, byaw, -0.26);
        b.rbox(0xd84834, 0.055, 0.52, 0.055, rx2, 0.58, rz2, 0.02, 0, byaw, 0.28);
      });
      withMat(3, 4, () => {
        const [sx, sz] = BP(-0.32, 0), [hx, hz] = BP(0.36, 0);
        b.ball(0x6e472b, 0.1, 0, sx, 0.88, sz, 1.5, 0.5, 1);
        b.rbox(0xede6d6, 0.05, 0.05, 0.38, hx, 0.92, hz, 0.02, 0, byaw, 0);
      });
      const [kx, kz] = BP(0.58, 0);
      withMat(3, 8, () => b.cbox(0xc89658, 0.32, 0.24, 0.34, kx, 0.76, kz, 0.04, 0, byaw, 0));
      withMat(5, 1, () => b.rbox(0xe2a452, 0.11, 0.24, 0.11, kx - 0.04, 0.94, kz, 0.04, 0.25, byaw, -0.2));
      withMat(4, 5, () => b.ball(0x6fb85c, 0.1, 0, kx + 0.06, 0.91, kz + 0.05));
    }

    // Bistro Table (7.3, 1.35) with Bentwood Chairs, Porcelain Tea Service & Shortcake / Celebration Cake
    const BX = 7.3, BZ = 1.35;
    withMat(3, 4, () => {
      b.cyl(0x6e472b, 0.34, 0.4, 0.09, 10, BX, 0.045, BZ);
      b.cyl(0x8a5a36, 0.075, 0.095, 1.02, 7, BX, 0.52, BZ);
      b.cyl(0x8a5a36, 0.05, 0.06, 2.48, 7, BX, 2.26, BZ);
      // Two curved bentwood cafe chairs around the bistro table
      for (const [cx, cz, cyaw] of [[BX + 1.22, BZ - 0.48, -1.95], [BX + 0.35, BZ + 1.28, -2.85]]) {
        b.cyl(0x8a5a36, 0.34, 0.34, 0.06, 10, cx, 0.52, cz);
        b.cyl(0xfdf6e6, 0.29, 0.29, 0.03, 10, cx, 0.56, cz);
        for (const [dx, dz] of [[0.22, 0.22], [-0.22, 0.22], [0.22, -0.22], [-0.22, -0.22]]) {
          b.cyl(0x7a4e2e, 0.03, 0.04, 0.52, 5, cx + dx, 0.26, cz + dz);
        }
        b.torus(0x7a4e2e, 0.28, 0.032, cx - Math.sin(cyaw) * 0.24, 0.84, cz - Math.cos(cyaw) * 0.24, 0, cyaw, 0, 10);
      }
    });
    withMat(4, 10, () => {
      b.cyl(0xd8553a, 1.06, 1.08, 0.05, 14, BX, 1.03, BZ);
      b.cyl(0xfffaf0, 1.02, 0.98, 0.09, 14, BX, 1.08, BZ);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        b.cone(k % 2 ? 0xd8553a : 0xfdf6e6, 0.7, 0.64, 4, BX + Math.cos(a) * 0.72, 3.36, BZ + Math.sin(a) * 0.72, 0, -a, 0);
      }
    });
    b.ball(0xd49a35, 0.09, 0, BX, 3.72, BZ);
    // Porcelain teapot + teacups on saucers + pastry or 3-tier Campaign Celebration Cake
    withMat(2, 11, () => {
      const tx0 = BX - 0.28, tz0 = BZ - 0.18;
      b.ball(0xa8dce8, 0.2, 1, tx0, 1.28, tz0, 1, 0.86, 1);
      b.torus(0xa8dce8, 0.1, 0.028, tx0 - 0.18, 1.28, tz0, 0, 0, 0, 8);
      b.cone(0xa8dce8, 0.045, 0.18, 5, tx0 + 0.2, 1.32, tz0, 0, 0, -1.05);
      b.ball(0xf2b838, 0.045, 0, tx0, 1.46, tz0);
      for (const [ux, uz] of [[0.34, -0.22], [0.16, 0.36]]) {
        b.cyl(0xfffaf0, 0.14, 0.12, 0.025, 9, BX + ux, 1.14, BZ + uz);
        b.cyl(0xfff4e0, 0.09, 0.07, 0.11, 9, BX + ux, 1.2, BZ + uz);
      }
    });
    if (progress >= 10) {
      withMat(6, 11, () => {
        b.cyl(0xfffaf0, 0.32, 0.34, 0.18, 12, BX - 0.18, 1.22, BZ + 0.32);
        b.cyl(0xffc2d4, 0.23, 0.25, 0.15, 12, BX - 0.18, 1.38, BZ + 0.32);
        b.cyl(0xfffaf0, 0.15, 0.16, 0.12, 10, BX - 0.18, 1.51, BZ + 0.32);
        b.ball(0xd8442f, 0.065, 0, BX - 0.18, 1.61, BZ + 0.32);
      });
    } else {
      withMat(6, 11, () => {
        b.cyl(0xffffff, 0.17, 0.15, 0.025, 9, BX - 0.22, 1.14, BZ + 0.34);
        b.cbox(0xfff0d4, 0.18, 0.12, 0.14, BX - 0.22, 1.21, BZ + 0.34, 0.02, 0, 0.4, 0);
        b.ball(0xd8442f, 0.05, 0, BX - 0.22, 1.3, BZ + 0.34);
      });
    }
  }
  scene.add(b.build());

  // 8. Interactive Turntable Compass / Azimuth Ring around the Frame medallion
  const turnRing = new THREE.Group();
  turnRing.position.y = 0.032;
  const ringMat = new THREE.MeshBasicMaterial({
    color: horror ? 0x3ddc84 : 0xd49a35,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, major = i % 6 === 0;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(major ? 0.11 : 0.055, 0.01, major ? 0.34 : 0.18), ringMat);
    const rad = major ? 3.38 : 3.42;
    tick.position.set(Math.sin(a) * rad, 0, Math.cos(a) * rad);
    tick.rotation.y = a;
    turnRing.add(tick);
  }
  scene.add(turnRing);

  // 9. Sculpted Boats & Buoy
  const boatGrp = buildMooredBoat(horror);
  scene.add(boatGrp);

  const buoyGrp = new THREE.Group();
  {
    const ub = new Builder();
    withMat(1, 15, () => {
      ub.cyl(horror ? 0xd94832 : 0xe45c3c, 0.26, 0.38, 0.68, 8, 0, 0.24, 0);
      ub.cyl(horror ? 0x1a2026 : 0xfdf6e6, 0.18, 0.26, 0.24, 8, 0, 0.68, 0);
    });
    ub.gball(horror ? 0x3ddc84 : 0xffe89e, 2.0, 0.13, 0, 0, 0.92, 0);
    buoyGrp.add(ub.build(undefined, { shadow: false }));
  }
  buoyGrp.position.set(-15.4, -1.14, -9.8);
  scene.add(buoyGrp);

  const cruiseGrp = buildCruisingLaunch(horror);
  scene.add(cruiseGrp);

  // 10. Two Plaza Residents (Market Villagers / War Dormant Stasis Pods)
  const residents = [
    { grp: buildPlazaResident(horror, 0), x: -4.55, z: -4.75, ry: 2.35, ph: 0 },
    { grp: buildPlazaResident(horror, 1), x: -12.4, z: 1.35, ry: -1.35, ph: 1.9 },
  ];
  for (const rs of residents) {
    rs.grp.position.set(rs.x, 0, rs.z);
    rs.grp.rotation.y = rs.ry;
    scene.add(rs.grp);
  }

  // 11. Gliding Harbour Gulls / Recon Micro-Drones
  const birds = [];
  for (let i = 0; i < 3; i++) {
    const bg = new THREE.Group();
    const bb2 = new Builder();
    if (horror) {
      bb2.box(0x283038, 0.42, 0.1, 0.3, 0, 0, 0);
      bb2.gball(i === 0 ? 0xff78dc : 0x3ddc84, 2.2, 0.08, 0, 0, -0.02, 0.15);
    } else {
      bb2.ball(0xffffff, 0.18, 0, 0, 0, 0, 0.82, 0.72, 1.65);
      bb2.cone(0xf2a83b, 0.05, 0.15, 4, 0, 0, 0.28, H, 0, 0);
    }
    bg.add(bb2.build(undefined, { shadow: false }));
    const wings = [];
    for (const s of [-1, 1]) {
      const wg = new THREE.Group();
      const wb = new Builder();
      wb.box(horror ? 0x36404a : 0xfdfbf7, 0.46, 0.035, 0.2, s * 0.24, 0, -0.02);
      if (!horror) wb.box(0x4a3d38, 0.15, 0.038, 0.16, s * 0.48, 0.005, -0.03);
      wg.add(wb.build(undefined, { shadow: false }));
      bg.add(wg);
      wings.push({ wg, s });
    }
    scene.add(bg);
    birds.push({ bg, wings, ph: i * 2.09, r: 5.8 + i * 1.15, y: 3.35 + i * 0.32, sp: 0.22 + i * 0.035 });
  }

  // 12. Tabs with Tabby Stripes, Pink Nose, Blinking Eyes & Fish-Biscuit Saucer (or T.A.B.S. Perch)
  const TX = 5.35, TZ = 2.45, TY = 0.88;
  {
    const sb2 = new Builder();
    if (horror) {
      withMat(1, 9, () => {
        sb2.cbox(0x262c34, 0.92, 0.78, 0.92, TX, 0.39, TZ, 0.04, 0, 0.28, 0);
        sb2.cbox(0xd99b26, 0.96, 0.08, 0.96, TX, 0.8, TZ, 0.02, 0, 0.28, 0);
      });
      sb2.gbox(0x3ddc84, 1.5, 0.22, 0.04, 0.16, TX + 0.68, 0.03, TZ + 0.22, 0, -0.4, 0);
    } else {
      withMat(3, 4, () => {
        sb2.cyl(0x8a5a36, 0.52, 0.52, 0.09, 12, TX, 0.74, TZ);
        for (const [dx, dz] of [[0.32, 0.32], [-0.32, 0.32], [0.32, -0.32], [-0.32, -0.32]]) {
          sb2.cyl(0x8a5a36, 0.045, 0.06, 0.72, 5, TX + dx, 0.36, TZ + dz);
        }
      });
      withMat(4, 10, () => {
        sb2.cyl(0xd8553a, 0.5, 0.54, 0.12, 12, TX, 0.83, TZ);
        sb2.cyl(0xfdf6e6, 0.35, 0.35, 0.025, 12, TX, 0.895, TZ);
      });
      // Tiny porcelain saucer + golden fish-biscuit beside Tabs's stool
      withMat(2, 11, () => sb2.cyl(0xfffaf0, 0.22, 0.18, 0.035, 10, TX + 0.74, 0.02, TZ + 0.24));
      withMat(5, 1, () => {
        sb2.ball(0xe6a44e, 0.085, 0, TX + 0.72, 0.06, TZ + 0.24, 1.5, 0.5, 0.9);
        sb2.cone(0xe6a44e, 0.06, 0.09, 3, TX + 0.84, 0.06, TZ + 0.24, 0, 0, H);
      });
    }
    scene.add(sb2.build());
  }
  const cat = new THREE.Group();
  cat.position.set(TX, TY, TZ);
  cat.rotation.y = 0.72;
  cat.scale.setScalar(1.14);
  scene.add(cat);
  const catCol = horror ? 0x3b4844 : 0xf2a65a, catCream = horror ? 0x8fb8a4 : 0xfaf3e4;
  const cb3 = new Builder();
  withMat(horror ? 1 : 4, horror ? 9 : 2, () => {
    cb3.ball(catCol, 0.46, 1, 0, 0.28, 0, 1.35, 0.72, 0.95);
    cb3.ball(catCream, 0.28, 0, 0.28, 0.2, 0.26, 1, 0.6, 0.6);
    if (!horror) {
      for (const sx of [-0.2, 0.02, 0.24]) {
        const kx = Math.sqrt(Math.max(0.2, 1 - (sx / 0.62) ** 2));
        cb3.ball(0xd47d2e, 0.31, 1, sx, 0.28, 0, 0.22, 1.08 * kx, 1.43 * kx);
      }
    }
  });
  const catBody = cb3.build();
  cat.add(catBody);
  const catHead = new THREE.Group();
  catHead.position.set(0.56, 0.4, 0.1);
  cat.add(catHead);
  const hb2 = new Builder();
  withMat(horror ? 1 : 4, horror ? 9 : 2, () => {
    hb2.ball(catCol, 0.3, 1, 0, 0, 0, 1, 0.9, 1);
    hb2.ball(catCream, 0.15, 0, 0.18, -0.07, 0.09, 1, 0.7, 1);
    hb2.ball(horror ? 0x3ddc84 : 0xd8553a, 0.04, 0, 0.31, -0.03, 0.1);
    for (const s of [-1, 1]) {
      hb2.cone(catCol, 0.12, 0.23, 4, 0.02, 0.28, s * 0.16);
      if (!horror) hb2.cone(0xf7b8b0, 0.065, 0.13, 4, 0.05, 0.26, s * 0.16);
    }
    if (horror) hb2.cyl(0x6e827a, 0.015, 0.02, 0.28, 5, -0.05, 0.36, -0.18);
  });
  if (horror) hb2.gball(0xff78dc, 1.8, 0.035, 0, -0.05, 0.51, -0.18);
  catHead.add(hb2.build());
  const catEyes = [];
  for (const s of [-1, 1]) {
    const em = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.032, 0.11),
      new THREE.MeshBasicMaterial({ color: horror ? 0x4ef098 : 0x4a2f2a }),
    );
    em.position.set(0.26, 0.05, 0.1 + s * 0.12);
    catHead.add(em);
    catEyes.push(em);
  }
  const catTail = new THREE.Group();
  catTail.position.set(-0.56, 0.2, 0.08);
  cat.add(catTail);
  const tb2 = new Builder();
  for (let i = 0; i < 5; i++) tb2.ball(i === 4 ? catCream : catCol, 0.09 - i * 0.005, 0, -i * 0.045, 0, 0.12 + i * 0.14);
  catTail.add(tb2.build());
  cat.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });

  // 13. Sparkling Fountain Droplets + Bistro Tea-Steam Puffs + Drifting Blossom Petals / Ash Spores
  const dropGeo = new THREE.SphereGeometry(0.065, 5, 4);
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xeaffff, transparent: true, opacity: 0.85, depthWrite: false });
  const drops = [];
  /** @type {THREE.InstancedMesh | null} */
  let dropMesh = null;
  const _dropM = new THREE.Matrix4(), _dropP = new THREE.Vector3(), _dropQ = new THREE.Quaternion(), _dropS = new THREE.Vector3();
  if (!horror) {
    dropMesh = new THREE.InstancedMesh(dropGeo, dropMat, 8);
    dropMesh.frustumCulled = false;
    dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    dropMesh.userData.dyn = true;
    scene.add(dropMesh);
    for (let i = 0; i < 8; i++) drops.push({ a: (i / 8) * Math.PI * 2, ph: i / 8 });
  }
  const steamGeo = new THREE.SphereGeometry(0.09, 6, 5);
  const teaPuffs = [];
  if (!horror) {
    for (let i = 0; i < 5; i++) {
      const sm = new THREE.Mesh(steamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      sm.userData = { ph: i / 5 };
      scene.add(sm);
      teaPuffs.push(sm);
    }
  }
  const petalGeo = new THREE.CircleGeometry(horror ? 0.06 : 0.085, 4);
  const petals = [];
  for (let i = 0; i < 10; i++) {
    const pCol = horror ? (i % 3 === 0 ? 0xff78dc : 0x8aa49a) : (i % 2 ? 0xffb8cc : 0xfff5f8);
    const pm = new THREE.Mesh(petalGeo, new THREE.MeshBasicMaterial({ color: pCol, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false }));
    pm.userData = { ph: i / 10, lane: (i % 5) - 2, sp: 0.075 + (i % 3) * 0.018 };
    scene.add(pm);
    petals.push(pm);
  }

  // 14. Balanced Stationary Scene Lamps, Pinwheel / Beacon & Drifting Motes
  const lampBase = horror ? 5.2 : tod === 2 ? 3.4 : tod === 1 ? 2.2 : 1.5;
  const lamp = new THREE.PointLight(horror ? 0xff4030 : tod === 2 ? 0xffc878 : 0xffd9a0, lampBase, 22, 1.4);
  lamp.position.set(-2.5, 5.4, -5.5);
  scene.add(lamp);
  const fill = new THREE.PointLight(horror ? 0x49ff8a : tod === 2 ? 0x8ea8ff : 0xffe4d0, horror ? 3.4 : 1.4, 16, 1.5);
  fill.position.set(4.8, 3.6, 4.2);
  scene.add(fill);

  const spin = new THREE.Group();
  {
    const sb = new Builder();
    for (let k = 0; k < 4; k++) {
      const a = k * H;
      if (horror) sb.gbox(k % 2 ? 0xff3b2a : 0x15171b, 2, 0.9, 0.16, 0.16, Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0, -a, 0);
      else sb.box([0xd8553a, 0xe9b22a, 0x8fc9a8, 0xfaf3e4][k], 0.9, 0.1, 0.4, Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0.4, -a, 0);
    }
    spin.add(sb.build());
  }
  spin.position.set(6.5, 1.4, -4.5);
  scene.add(spin);

  const moteGeo = new THREE.SphereGeometry(0.055, 5, 4);
  const moteMats = [
    new THREE.MeshBasicMaterial({ color: horror ? 0x7ef0be : 0xfff3c4, transparent: true, opacity: 0, depthWrite: false }),
    new THREE.MeshBasicMaterial({ color: horror ? 0xff78dc : 0xffcfa8, transparent: true, opacity: 0, depthWrite: false }),
  ];
  const motes = [];
  for (let i = 0; i < 14; i++) {
    const mat = moteMats[i % 4 === 0 ? 1 : 0].clone();
    const m = new THREE.Mesh(moteGeo, mat);
    const bx = -2.5 + ((i * 3.7) % 11.5), bz = -7.5 + ((i * 5.3) % 13.5);
    m.userData = { bx, bz, ph: i * 0.73, sp: 0.13 + (i % 4) * 0.035 };
    scene.add(m);
    motes.push(m);
  }

  const anchor = new THREE.Group();
  anchor.position.y = 0.025;
  scene.add(anchor);

  // Freeze all non-animated diorama geometry so static world matrices are never re-checked per frame.
  /** @type {Set<THREE.Object3D>} */
  const movingRoots = new Set([turnRing, boatGrp, buoyGrp, cruiseGrp, cat, spin, anchor, ...birds.map((bd) => bd.bg), ...residents.map((rs) => rs.grp), ...teaPuffs, ...petals, ...motes]);
  if (dropMesh) movingRoots.add(dropMesh);
  for (const child of scene.children) {
    if (!(/** @type {any} */ (child)).isLight && !movingRoots.has(child)) freezeStatic(child);
  }

  const look = horror
    ? { bloom: 0.72, vignette: 0.36 }
    : tod === 2
      ? { tint: [0.88, 0.9, 1.06], rampCool: [0.68, 0.7, 1.04], rampWarm: [1.1, 0.96, 0.84], atmo: [0.06, 0.03, 0.07], atmoColor: 0x58669c, bloom: 0.46, contrast: 1.05, vignette: 0.27 }
      : tod === 1
        ? { tint: [1.05, 0.95, 0.86], rampCool: [0.88, 0.7, 0.95], rampWarm: [1.1, 0.98, 0.84], atmo: [0.06, 0.03, 0.01], atmoColor: 0xffb884, bloom: 0.38, contrast: 1.05, vignette: 0.22 }
        : { bloom: 0.36, atmo: [0.05, 0.025, 0], contrast: 1.04 };

  let t = 0, catWake = 0, spinBoost = 0, ringGlow = 0, waveT = 2.4, callT = 5.5;
  return {
    scene, anchor, lights, horror, look, tabsPos: [TX, TY + 0.35, TZ],
    stir() { catWake = 2.5; },
    flourish() { spinBoost = 1.6; catWake = Math.max(catWake, 1.4); ringGlow = 1; },
    update(dt, opts) {
      t += dt;
      catWake = Math.max(0, catWake - dt);
      spinBoost = Math.max(0, spinBoost - dt * 1.4);
      const dragging = !!(opts && opts.dragging);
      const turnYaw = opts && typeof opts.turn === 'number' ? opts.turn : 0;
      ringGlow = dragging ? Math.min(1, ringGlow + dt * 5.5) : Math.max(0, ringGlow - dt * 2.4);
      turnRing.rotation.y = turnYaw;
      ringMat.opacity = 0.24 + ringGlow * 0.66;

      // Soft procedural waterfront ambience (plays only when Web Audio is unlocked and active on the title screen)
      const aud = opts && opts.audio;
      if (aud && aud.ctx && aud.ctx.state === 'running' && !aud.held && aud.vol > 0 && aud.fxVol > 0) {
        waveT -= dt;
        callT -= dt;
        if (waveT <= 0) {
          waveT = 3.6 + Math.random() * 2.2;
          if (horror) aud.noise(2.0, 0.015, { type: 'bandpass', f0: 210, f1: 125, q: 1.4, attack: 0.65, dest: aud.amb });
          else aud.noise(1.65, 0.017, { type: 'bandpass', f0: 340, f1: 185, q: 0.85, attack: 0.55, dest: aud.amb });
        }
        if (callT <= 0) {
          callT = 8.0 + Math.random() * 5.0;
          if (horror) {
            aud.tone('sine', 880, 868, 0.32, 0.011, { attack: 0.012, lp: 1500, dest: aud.amb });
          } else {
            aud.tone('sine', 1320, 960, 0.21, 0.012, { attack: 0.035, lp: 2200, dest: aud.amb });
            aud.tone('sine', 1180, 850, 0.25, 0.009, { t: 0.27, attack: 0.04, lp: 2000, dest: aud.amb });
          }
        }
      }

      sea.mat.uniforms.time.value = t;
      const r0 = (t * 0.55) % 1, r1 = (t * 0.42 + 0.5) % 1;
      sea.uRip[0].set(boatGrp.position.x, boatGrp.position.z, 0.8 + r0 * 2.3, (1 - r0) * 0.55);
      sea.uRip[1].set(buoyGrp.position.x, buoyGrp.position.z, 0.4 + r1 * 1.8, (1 - r1) * 0.5);
      boatGrp.position.y = -1.12 + Math.sin(t * 1.35) * 0.055;
      boatGrp.rotation.z = Math.sin(t * 1.1) * 0.045;
      boatGrp.rotation.x = Math.cos(t * 0.9) * 0.03;
      buoyGrp.position.y = -1.14 + Math.cos(t * 1.6) * 0.05;
      buoyGrp.rotation.z = Math.cos(t * 1.4) * 0.08;

      const ca = -2.96 + ((t * 0.055 + 0.38) % 1) * 0.58, cr = 18.6;
      const cx = Math.cos(ca) * cr, cz = Math.sin(ca) * cr;
      cruiseGrp.position.set(cx, -1.12 + Math.sin(t * 1.5 + 1) * 0.045, cz);
      cruiseGrp.rotation.set(Math.sin(t * 1.2) * 0.025, Math.atan2(-Math.sin(ca), Math.cos(ca)), Math.cos(t * 1.1) * 0.035);
      const w2 = (t * 0.85) % 1, w3 = (t * 0.85 + 0.5) % 1;
      const tx2 = -Math.sin(ca), tz2 = Math.cos(ca);
      sea.uRip[2].set(cx - tx2 * (1.1 + w2 * 2.0), cz - tz2 * (1.1 + w2 * 2.0), 0.35 + w2 * 1.55, (1 - w2) * 0.55);
      sea.uRip[3].set(cx - tx2 * (1.1 + w3 * 2.0), cz - tz2 * (1.1 + w3 * 2.0), 0.35 + w3 * 1.55, (1 - w3) * 0.55);

      for (const bd of birds) {
        const ba = t * bd.sp + bd.ph;
        const bx = -1.2 + Math.cos(ba) * bd.r, bz = -0.8 + Math.sin(ba) * bd.r * 0.78;
        bd.bg.position.set(bx, bd.y + Math.sin(t * 1.2 + bd.ph) * 0.26, bz);
        bd.bg.rotation.y = Math.atan2(-Math.sin(ba) * bd.r, Math.cos(ba) * bd.r * 0.78);
        bd.bg.rotation.z = -0.18;
        const flap = horror ? Math.sin(t * 2.4 + bd.ph) * 0.14 : Math.sin(t * 5.4 + bd.ph * 2) * 0.5;
        for (const w of bd.wings) w.wg.rotation.z = w.s * flap;
      }

      // Plaza villagers gentle breathing & sway (dormant pods stay still in war)
      if (!horror) {
        for (const rs of residents) {
          rs.grp.scale.y = 1 + Math.sin(t * 1.8 + rs.ph) * 0.024;
          rs.grp.rotation.y = rs.ry + Math.sin(t * 0.75 + rs.ph) * 0.12;
        }
      }

      // Tabs breathing, eye blink / wake, tail swish, and click-to-stir hop
      const up = Math.min(1, catWake / 0.65) * Math.min(1, (2.5 - catWake) / 0.22);
      const hop = catWake > 0 ? Math.max(0, Math.sin(Math.min(1, (2.5 - catWake) / 0.4) * Math.PI)) : 0;
      cat.position.y = TY + hop * 0.32;
      catBody.scale.y = 1 + Math.sin(t * 1.4) * 0.035 + up * 0.15;
      catHead.position.y = 0.4 + up * 0.22 + Math.sin(t * 1.4) * 0.012;
      catHead.rotation.z = -0.36 + up * 0.54;
      catHead.rotation.y = up * Math.sin(t * 3.2) * 0.28;
      for (const em of catEyes) em.scale.y = 1 + up * 3.6;
      catTail.rotation.y = Math.sin(t * (1.2 + up * 5.5)) * (0.14 + up * 0.55);
      catTail.rotation.z = up * 0.65;

      if (dropMesh) {
        for (let i = 0; i < drops.length; i++) {
          const u = drops[i], p = (t * 1.15 + u.ph) % 1, rad = 0.48 + p * 0.58;
          _dropP.set(-2.3 + Math.cos(u.a) * rad, 0.68 + (1 - p) * 0.72 + Math.sin(p * Math.PI) * 0.36, 5.2 + Math.sin(u.a) * rad);
          _dropS.setScalar(0.55 + (1 - p) * 0.45);
          _dropM.compose(_dropP, _dropQ, _dropS);
          dropMesh.setMatrixAt(i, _dropM);
        }
        dropMesh.instanceMatrix.needsUpdate = true;
      }
      for (const sm of teaPuffs) {
        const k = (sm.userData.ph + t * 0.26) % 1;
        sm.position.set(7.02 + Math.sin(t * 1.6 + sm.userData.ph * 8) * 0.08 * k, 1.52 + k * 1.15, 1.17 + k * 0.12);
        sm.scale.setScalar(0.45 + k * 1.35);
        sm.material.opacity = Math.sin(k * Math.PI) * 0.42;
      }
      for (const pm of petals) {
        const u = pm.userData, k = (t * u.sp + u.ph) % 1;
        pm.position.set(-10.4 + k * 13.5 + Math.sin(t * 1.3 + u.ph * 9) * 0.45, 4.6 - k * 4.15, -4.4 + u.lane * 1.4 + k * 7.2);
        pm.rotation.set(t * 1.9 + u.ph * 6, t * 1.4 + u.ph * 5, t * 2.2);
        pm.material.opacity = Math.sin(k * Math.PI) * (horror ? 0.55 : 0.85);
      }
      spin.rotation.y += dt * ((horror ? 2.6 : 1.4) + spinBoost * 5.5);
      lamp.intensity = lampBase + Math.sin(t * 1.2) * (horror ? 0.45 : 0.16);
      for (const m of motes) {
        const u = m.userData, k = (t * u.sp + u.ph) % 1;
        m.position.set(u.bx + Math.sin(t * 0.7 + u.ph * 4) * 0.45, 0.35 + k * 4.4, u.bz + Math.cos(t * 0.6 + u.ph * 3) * 0.45);
        m.scale.setScalar(0.65 + Math.sin(k * Math.PI) * 0.75);
        m.material.opacity = Math.sin(k * Math.PI) * (horror ? 0.52 : 0.62);
      }
    },
    dispose() {
      scene.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isLight && o.shadow && o.shadow.dispose) o.shadow.dispose(); });
      sea.mat.dispose();
      sea.maskTex.dispose();
      ringMat.dispose();
      dropGeo.dispose();
      dropMat.dispose();
      steamGeo.dispose();
      petalGeo.dispose();
      moteGeo.dispose();
      for (const m of motes) m.material.dispose();
      for (const m of teaPuffs) m.material.dispose();
      for (const m of petals) m.material.dispose();
      tex.dispose();
    },
  };
}
