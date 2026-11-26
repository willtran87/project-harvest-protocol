// Hub scene: the mech on a turntable. Cozy = "The Kitchen", horror = "Frame Bay".
import * as THREE from 'three';
import { Builder, toonMat } from '../gfx/build.js';
import { groundTexture, TEX_UNITS } from '../gfx/textures.js';
import { Theme } from '../core/theme.js';

export function addLights(scene, def, shadowSize = 30) {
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

export function buildHangar() {
  const horror = Theme.idx === 1;
  const scene = new THREE.Scene();
  const P = horror
    ? { bg: 0x0b100e, floor: [0x3a3f45, 0x2c3036, 0x15171b], wall: 0x2a2f36, wallD: 0x1c2026, trim: 0x8a2f25, wood: 0x3a3230, plate: 0x4a5058, plateRim: 0xe9b22a, glow: 0xff3b2a, glow2: 0x49ff8a, cloth1: 0x7a2a22, cloth2: 0xb8aa8a, jar: 0x3f6b5a }
    : { bg: 0xf3dcc0, floor: [0xf2e6cf, 0xd98a6a, 0x9a6a55], wall: 0xf6e7c8, wallD: 0xe0c9a2, trim: 0xd8553a, wood: 0xb07a4a, plate: 0xfaf3e4, plateRim: 0xd8553a, glow: 0xffd27a, glow2: 0xfff0b0, cloth1: 0xd8553a, cloth2: 0xfaf3e4, jar: 0x8fc9a8 };
  scene.background = new THREE.Color(P.bg);
  const lights = addLights(scene, horror
    ? { hemi: [0x6f8a86, 0x1a1418, 1.3], sun: [0xcfe6d8, 1.5], sunDir: [-0.5, 1, 0.5] }
    : { hemi: [0xfff1dc, 0xc79a78, 1.15], sun: [0xfff2d6, 1.75], sunDir: [-0.5, 1, 0.5] }, 14);
  lights.sun.target.position.set(0, 0, 0);

  // floor
  const tex = groundTexture(horror ? 'plate' : 'checker', P.floor, horror ? 5 : 3);
  const fg = new THREE.PlaneGeometry(60, 60);
  fg.rotateX(-Math.PI / 2);
  const uv = fg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 60 / TEX_UNITS, uv.getY(i) * 60 / TEX_UNITS);
  const floor = new THREE.Mesh(fg, toonMat({ vertexColors: false, map: tex }));
  floor.receiveShadow = true;
  scene.add(floor);

  const b = new Builder();
  // turntable
  b.cyl(P.plateRim, 3.3, 3.5, 0.16, 20, 0, 0.08, 0);
  b.cyl(P.plate, 3.1, 3.1, 0.12, 20, 0, 0.2, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.gbox(P.glow, 1.8, 0.3, 0.05, 0.12, Math.cos(a) * 2.85, 0.27, Math.sin(a) * 2.85, 0, -a, 0);
  }
  // back walls (two walls forming the far corner; camera looks from +x,+z)
  const wallH = 7;
  b.box(P.wall, 26, wallH, 0.6, 0, wallH / 2, -9);
  b.box(P.wall, 0.6, wallH, 26, -9, wallH / 2, 0);
  b.box(P.wallD, 26, 1.0, 0.8, 0, 0.5, -8.9);
  b.box(P.wallD, 0.8, 1.0, 26, -8.9, 0.5, 0);
  b.box(P.trim, 26, 0.2, 0.84, 0, 1.1, -8.9);
  b.box(P.trim, 0.84, 0.2, 26, -8.9, 1.1, 0);
  if (!horror) {
    // shelves with jars, hanging pans, a big window
    for (const z of [-5, 0, 5]) {
      b.box(P.wood, 0.5, 0.14, 3.2, -8.5, 3.4, z);
      b.box(P.wood, 0.5, 0.14, 3.2, -8.5, 4.9, z);
      for (let i = 0; i < 4; i++) {
        b.cyl([P.jar, 0xe9b22a, 0xd8553a, 0xfaf3e4][(i + z + 10) % 4], 0.24, 0.24, 0.6, 8, -8.5, 3.78, z - 1.1 + i * 0.74);
        b.cyl(P.wood, 0.2, 0.2, 0.1, 8, -8.5, 4.12, z - 1.1 + i * 0.74);
        b.cyl([0xfaf3e4, P.jar, 0xe9b22a][(i + z + 9) % 3], 0.2, 0.26, 0.5, 8, -8.5, 5.22, z - 1.1 + i * 0.74);
      }
    }
    for (const x of [-4.5, 3.5]) {
      b.box(0xa8d8f0, 4.4, 3.0, 0.2, x, 4.2, -8.7);
      b.gbox(0xfff6d8, 1.25, 4.0, 2.6, 0.1, x, 4.2, -8.62);
      b.box(P.wood, 4.8, 0.2, 0.4, x, 2.6, -8.6); b.box(P.wood, 4.8, 0.2, 0.4, x, 5.8, -8.6);
      b.box(P.wood, 0.2, 3.2, 0.4, x - 2.3, 4.2, -8.6); b.box(P.wood, 0.2, 3.2, 0.4, x + 2.3, 4.2, -8.6);
      b.box(P.wood, 0.14, 3.0, 0.3, x, 4.2, -8.6);
      // gingham curtains
      b.box(P.cloth1, 0.9, 1.0, 0.12, x - 1.8, 5.2, -8.4); b.box(P.cloth1, 0.9, 1.0, 0.12, x + 1.8, 5.2, -8.4);
      b.box(P.cloth2, 0.9, 0.2, 0.14, x - 1.8, 5.0, -8.4); b.box(P.cloth2, 0.9, 0.2, 0.14, x + 1.8, 5.0, -8.4);
    }
    // counter with crates of produce
    b.box(P.wood, 1.6, 1.3, 6, -7.6, 0.65, 4.5);
    b.box(P.cloth2, 1.8, 0.14, 6.2, -7.6, 1.36, 4.5);
    for (let i = 0; i < 3; i++) {
      b.box(P.wood, 1.0, 0.5, 1.0, -7.6, 1.68, 2.8 + i * 1.7);
      for (let k = 0; k < 5; k++) b.ball([0xd8442f, 0xe9b22a, 0x7fb65a][i], 0.2, 0, -7.9 + (k % 3) * 0.3, 2.0, 2.5 + i * 1.7 + (k % 2) * 0.4);
    }
    // toolbox trolley + stool
    b.box(P.trim, 1.6, 1.0, 0.9, 5.5, 0.7, -7.6); b.box(0xfaf3e4, 1.7, 0.12, 1.0, 5.5, 1.26, -7.6);
    b.cyl(P.wood, 0.5, 0.5, 0.14, 10, 7.6, 1.0, -6.4); b.cyl(P.wood, 0.08, 0.08, 1.0, 6, 7.6, 0.5, -6.4);
    // bunting
    for (let i = 0; i < 14; i++) b.cone([P.cloth1, 0xe9b22a, P.jar, 0xfaf3e4][i % 4], 0.3, 0.6, 3, -7.6 + i * 1.2, 6.3 - Math.sin((i / 13) * Math.PI) * 0.5, -8.5, Math.PI, 0, 0);
    // potted herbs
    for (const [x, z] of [[-7.4, -7.4], [8.2, -7.6]]) { b.cyl(0xc2743c, 0.5, 0.4, 0.7, 8, x, 0.35, z); b.ball(0x5fa052, 0.7, 1, x, 1.2, z, 1, 0.9, 1); b.ball(0x7fc06a, 0.4, 1, x + 0.3, 1.7, z + 0.1); }
  } else {
    // gantry, cables, warning lights, toxic window slits
    for (const z of [-5, 0, 5]) {
      b.box(0x1c2026, 0.5, wallH, 0.7, -8.5, wallH / 2, z);
      b.gbox(P.glow, 2.2, 0.16, 0.3, 0.16, -8.2, 4.6, z);
      b.box(0x3a3f45, 2.4, 0.2, 0.2, -7.6, 5.4, z);
    }
    for (const x of [-5, 0, 5]) {
      b.box(0x1c2026, 0.7, wallH, 0.5, x, wallH / 2, -8.5);
      b.gbox(P.glow2, 1.5, 0.3, 2.2, 0.1, x + 2.5, 4.2, -8.62);
      b.box(0x15171b, 0.5, 2.4, 0.3, x + 2.5, 4.2, -8.6, 0, 0, 0.5);
    }
    for (let i = 0; i < 9; i++) b.cyl(0x15171b, 0.09, 0.09, 6 + (i % 3), 6, -8.3 + (i % 2) * 0.2, 5.6 - i * 0.24, -6 + i * 1.5, Math.PI / 2 + (i % 3 - 1) * 0.08);
    b.box(0x2c3036, 1.6, 1.4, 5, -7.6, 0.7, 4.8); b.box(P.plateRim, 1.64, 0.16, 5.04, -7.6, 1.2, 4.8);
    for (let i = 0; i < 4; i++) b.gbox(i % 2 ? P.glow : P.glow2, 1.6, 0.1, 0.1, 0.5, -6.78, 0.8, 3.2 + i * 1.0);
    b.cyl(0x3a3f45, 0.7, 0.7, 2.2, 10, 6.6, 1.1, -7.4); b.gcyl(P.glow2, 1.5, 0.72, 0.72, 0.2, 10, 6.6, 1.4, -7.4);
    b.cyl(0x3a3f45, 0.7, 0.7, 2.2, 10, 8.3, 1.1, -7.0); b.gcyl(P.glow2, 1.5, 0.72, 0.72, 0.2, 10, 8.3, 0.9, -7.0);
    for (let i = 0; i < 6; i++) b.box(i % 2 ? 0xe9b22a : 0x15171b, 0.6, 0.06, 0.6, 4.6 + i * 0.6, 0.03, 4.6);
    // tattered awning with paw mark, the last cozy thing left
    b.box(P.cloth1, 3.6, 0.1, 1.8, -7.4, 3.3, -3.0, 0, 0, -0.3);
    for (let i = 0; i < 3; i++) b.box(P.cloth2, 0.6, 0.12, 1.84, -8.3 + i * 1.2 * 0.95, 3.6 - i * 0.36, -3.0, 0, 0, -0.3);
  }
  // service arms beside the turntable
  for (const s of [1, -1]) {
    const col = horror ? 0x3a3f45 : 0xd9d2c0;
    b.box(col, 0.6, 3.6, 0.6, -4.4, 1.8, s * 3.4);
    b.box(horror ? 0xe9b22a : P.trim, 0.7, 0.3, 0.7, -4.4, 3.5, s * 3.4);
    b.box(col, 1.8, 0.3, 0.3, -3.6, 3.2, s * 3.4, 0, 0, -0.3);
    b.gbox(P.glow, 2.0, 0.18, 0.18, 0.18, -2.8, 2.9, s * 3.4);
  }
  scene.add(b.build());

  // hangar lamps
  const lamp = new THREE.PointLight(horror ? 0xff4030 : 0xffd9a0, horror ? 9 : 4, 18, 1.4);
  lamp.position.set(-3, 3.2, 0);
  scene.add(lamp);
  const lamp2 = new THREE.PointLight(horror ? 0x49ff8a : 0xfff0c8, horror ? 10 : 3, 22, 1.4);
  lamp2.position.set(2, 5, -5);
  scene.add(lamp2);

  const anchor = new THREE.Group();
  anchor.position.y = 0.26;
  scene.add(anchor);
  let t = 0;
  return {
    scene, anchor, lights,
    update(dt) {
      t += dt;
      if (horror) lamp.intensity = 8 + Math.sin(t * 3) * 1.5 + (Math.sin(t * 37) > 0.96 ? -5 : 0);
    },
    dispose() { scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); tex.dispose(); },
  };
}
