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

// recovered: pilots brought back alive so far (the war bay's cots)
export function buildHangar(progress = 0, recovered = 0) { // progress: orders cleared so far; each leaves something on the back wall
  const horror = Theme.idx === 1;
  const scene = new THREE.Scene();
  const P = horror
    ? { bg: 0x0b100e, floor: [0x3a3f45, 0x2c3036, 0x15171b], wall: 0x2a2f36, wallD: 0x1c2026, trim: 0x8a2f25, wood: 0x3a3230, plate: 0x4a5058, plateRim: 0xe9b22a, glow: 0xff3b2a, glow2: 0x49ff8a, cloth1: 0x7a2a22, cloth2: 0xb8aa8a, jar: 0x3f6b5a }
    : { bg: 0xf3dcc0, floor: [0xf2e6cf, 0xd98a6a, 0x9a6a55], wall: 0xf6e7c8, wallD: 0xe0c9a2, trim: 0xd8553a, wood: 0xb07a4a, plate: 0xe6d6b8, plateRim: 0xd8553a, glow: 0xffd27a, glow2: 0xfff0b0, cloth1: 0xd8553a, cloth2: 0xfaf3e4, jar: 0x8fc9a8 };
  scene.background = new THREE.Color(P.bg);
  const lights = addLights(scene, horror
    ? { hemi: [0x6f8a86, 0x1a1418, 1.3], sun: [0xcfe6d8, 1.5], sunDir: [-0.5, 1, 0.5] }
    : { hemi: [0xfff1dc, 0xc79a78, 0.82], sun: [0xfff2d6, 1.2], sunDir: [-0.5, 1, 0.5] }, 14);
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
    b.gbox(P.glow, horror ? 1.8 : 0.9, 0.3, 0.05, 0.12, Math.cos(a) * 2.85, 0.27, Math.sin(a) * 2.85, 0, -a, 0);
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
    for (const [x, z] of [[2.6, -7.6], [8.2, -7.6]]) { b.cyl(0xc2743c, 0.5, 0.4, 0.7, 8, x, 0.35, z); b.ball(0x5fa052, 0.7, 1, x, 1.2, z, 1, 0.9, 1); b.ball(0x7fc06a, 0.4, 1, x + 0.3, 1.7, z + 0.1); }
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
  // the room keeps count: round the back of the turntable, a little flag for every order served (market), a lit marker for every sortie (war)
  // Where things stand: the build screen's camera is fixed (it looks in from +x,+z), and its two side panels leave a gap in the
  // middle with the frame in it. `at(u, d)` places a thing by where it lands in that gap: u is across the screen (the gap runs
  // from about -5.5 to 5.5), d is depth (negative is behind the frame, so higher up the screen; a thing at depth d shows whole
  // up to a height of about 6 + 0.4 d). The back walls above head height are out of the picture, so the room's keepsakes stand
  // on the floor: behind the turntable and down either side of it.
  const at = (u, d) => [(u + d) / 2, (d - u) / 2], FACE = Math.PI / 4; // FACE: turned square-on to the camera
  if (progress > 0) {
    const n = Math.min(10, progress);
    for (let i = 0; i < n; i++) { // down the two sides of the turntable, alternating right and left, back to front
      const b0 = ((i >> 1) * 15 - 40) * Math.PI / 180, a = (i % 2 ? Math.PI - b0 : b0) - Math.PI / 4, x = Math.cos(a) * 3.85, z = Math.sin(a) * 3.85;
      if (horror) { b.box(0x15171b, 0.2, 0.56, 0.2, x, 0.28, z); b.gbox(i % 5 === 4 ? P.plateRim : P.glow2, 1.8, 0.24, 0.12, 0.24, x, 0.62, z); }
      else { b.cyl(0x8a6558, 0.035, 0.035, 0.9, 5, x, 0.45, z); b.box([P.trim, 0xf2a02e, 0x4fb3bf, 0xfaf3e4][i % 4], 0.36, 0.22, 0.04, x + 0.17, 0.78, z, 0, 0.6, 0); b.cyl(P.wood, 0.1, 0.12, 0.08, 6, x, 0.04, z); }
    }
  }
  // the room changes as the story goes on (all merged into the room's one mesh): four stages across the ten orders
  if (progress >= 2) {
    // a board on two legs, behind the turntable to the left, turned a little towards the light so its face is not in its own shade
    const BF = Math.PI / 8, bc = Math.cos(BF), bs = Math.sin(BF), [bx, bz] = at(-2.6, -8.3), along = (k, fwd = 0) => [bx + k * bc + fwd * bs, bz - k * bs + fwd * bc]; // k: along the board, fwd: out from its face
    if (horror) { // the Chorus map, on a stand: one pin per sortie, joined in the order they were flown
      for (const k of [-1.0, 1.0]) { const [x, z] = along(k, -0.06); b.box(0x2c3036, 0.12, 2.0, 0.12, x, 1.0, z, 0, BF, 0); }
      b.box(0x101418, 2.4, 1.5, 0.1, bx, 1.22, bz, 0, BF, 0); { const [x, z] = along(0, 0.01); b.box(0x3a4048, 2.56, 0.1, 0.16, x, 2.0, z, 0, BF, 0); b.box(0x3a4048, 2.56, 0.1, 0.16, x, 0.44, z, 0, BF, 0); }
      for (let i = 0; i < Math.min(10, progress); i++) { const k = -0.88 + (i % 5) * 0.44, py = 1.57 - Math.floor(i / 5) * 0.62 + ((i * 7) % 3 - 1) * 0.07, [x, z] = along(k, 0.09);
        b.gbox(0xff78dc, 2.4, 0.15, 0.15, 0.06, x, py, z, 0, BF, 0); if (i % 5) { const [lx, lz] = along(k - 0.22, 0.07); b.box(0x4a6a72, 0.3, 0.035, 0.03, lx, py, lz, 0, BF, 0); } }
    } else { // bunting strung between two posts behind the turntable, one pennant per order (up to fourteen)
      const [lx, lz] = at(-5.4, -8.8), [rx, rz] = at(5.2, -8.8), nP = Math.min(14, Math.max(4, progress + 2));
      for (const [x, z] of [[lx, lz], [rx, rz]]) { b.cyl(0x8a6558, 0.07, 0.09, 2.45, 6, x, 1.22, z); b.cyl(P.wood, 0.22, 0.26, 0.12, 8, x, 0.06, z); b.ball(P.trim, 0.12, 0, x, 2.5, z); }
      for (let i = 0; i < 28; i++) { const t = (i + 0.5) / 28; b.box(0x8a6558, 0.4, 0.03, 0.03, lx + (rx - lx) * t, 2.36 - Math.sin(t * Math.PI) * 0.42, lz + (rz - lz) * t, 0, FACE, -Math.cos(t * Math.PI) * 0.12); } // the string, sagging
      for (let i = 0; i < nP; i++) { const t = (i + 0.75) / (nP + 0.5); b.box([P.trim, 0xf2a02e, 0x4fb3bf, 0xfaf3e4][i % 4], 0.34, 0.34, 0.04, lx + (rx - lx) * t, 2.36 - Math.sin(t * Math.PI) * 0.42 - 0.2, lz + (rz - lz) * t, 0, FACE, Math.PI / 4); }
    }
    if (progress >= 8 && !horror) { // framed pictures of the places visited, pinned to a board on two legs, with flowers at its foot
      for (const k of [-1.0, 1.0]) { const [x, z] = along(k, -0.06); b.box(P.wood, 0.12, 2.0, 0.12, x, 1.0, z, 0, BF, 0); }
      b.box(0xe8cfa0, 2.4, 1.5, 0.1, bx, 1.22, bz, 0, BF, 0); { const [x, z] = along(0, 0.01); b.box(P.wood, 2.56, 0.1, 0.16, x, 2.0, z, 0, BF, 0); b.box(P.wood, 2.56, 0.1, 0.16, x, 0.44, z, 0, BF, 0); }
      for (let i = 0; i < 4; i++) { const k = -0.84 + i * 0.56, py = 1.24 + (i % 2 ? -0.1 : 0.12), tilt = (i % 2 ? 1 : -1) * 0.05, [x, z] = along(k, 0.07), [x2, z2] = along(k, 0.1), [x3, z3] = along(k, 0.12), [x4, z4] = along(k + 0.08, 0.12);
        b.box(0xfaf3e4, 0.48, 0.62, 0.05, x, py, z, 0, BF, tilt); b.box([0xa8d8f0, 0xf7c8d8, 0xbfe6c8, 0xfbe0a0][i], 0.38, 0.5, 0.04, x2, py, z2, 0, BF, tilt);
        b.box([0xf2a02e, 0x4fb3bf, 0x7ac27a, 0xd9534f][i], 0.38, 0.2, 0.04, x3, py - 0.15, z3, 0, BF, tilt); b.box(0xfff0b0, 0.1, 0.1, 0.04, x4, py + 0.12, z4, 0, BF, 0); } // a strip of ground and a sun in each
      for (let i = 0; i < 3; i++) { const [x, z] = along(-0.7 + i * 0.7, 0.62); b.cyl(0xd9d2c0, 0.18, 0.13, 0.36, 8, x, 0.18, z); b.cyl(0x5aa05a, 0.035, 0.035, 0.5, 5, x, 0.58, z); b.ball([0xf07aa0, 0xf2c02e, 0xfaf3e4][i], 0.17, 0, x, 0.9, z, 1, 0.7, 1); }
    }
  }
  if (progress >= 5) {
    if (horror) { // cots for the pilots brought back, in a row along the back wall to the right of the turntable:
      // one cot per two pilots recovered alive (three to five cots), and a blanketed shape with a lit monitor on each one in use
      const cots = Math.max(3, Math.min(5, Math.ceil(recovered / 2))), used = Math.min(cots, recovered);
      for (let i = 0; i < cots; i++) { const x = -3.5 - i * 1.12, z = -7.2; b.box(0x3a4048, 1.0, 0.3, 0.9, x, 0.3, z); b.box(0x6a7a6a, 0.84, 0.12, 0.86, x + 0.06, 0.5, z); b.box(0xd8d2c0, 0.26, 0.14, 0.6, x - 0.33, 0.56, z);
        if (i < used) { b.box(0x8a9a8a, 0.6, 0.26, 0.6, x + 0.12, 0.66, z); b.box(0x2c3036, 0.06, 1.0, 0.06, x - 0.42, 0.5, z - 0.52); b.gbox(0x7dffb0, 2.6, 0.2, 0.2, 0.1, x - 0.42, 1.08, z - 0.5); } else b.gbox(P.glow2, 0.7, 0.1, 0.1, 0.1, x - 0.42, 0.72, z - 0.5); }
    } else { // a keepsake bench in front of the counter: jars and a small cup from the orders served
      const x0 = -3.5, z0 = -6.6;
      b.box(P.wood, 1.9, 0.1, 0.55, x0, 0.95, z0); b.box(P.wood, 1.8, 0.08, 0.5, x0, 0.45, z0); for (const sx of [-0.88, 0.88]) for (const sz of [-0.2, 0.2]) b.box(0x7a5a48, 0.09, 0.95, 0.09, x0 + sx, 0.475, z0 + sz);
      for (let i = 0; i < 6; i++) b.cyl([0xf2a02e, 0xd9534f, 0x7ac27a, 0x4fb3bf, 0xfaf3e4, 0xb07ad0][i], 0.14, 0.14, 0.34 + (i % 2) * 0.12, 8, x0 - 0.75 + i * 0.3, 1.17 + (i % 2) * 0.06, z0);
      for (let i = 0; i < 6; i++) b.cyl(P.wood, 0.11, 0.11, 0.05, 8, x0 - 0.75 + i * 0.3, 1.37 + (i % 2) * 0.12, z0); // lids
      b.cyl(0xe9b22a, 0.16, 0.1, 0.3, 8, x0 - 0.45, 0.64, z0); b.cyl(0xe9b22a, 0.14, 0.14, 0.04, 8, x0 - 0.45, 0.5, z0); b.ball(0xfaf3e4, 0.2, 0, x0 + 0.3, 0.66, z0, 1, 0.8, 1); // the little cup, and a ball of dough that never got used
    }
  }
  if (progress >= 8 && horror) { // a Chorus relay mast taken as a trophy, its lamp dead: to the left of the turntable
    const [x, z] = at(-5.1, -5.0);
    b.cyl(0x3a4048, 0.45, 0.55, 0.36, 8, x, 0.18, z); b.cyl(0x7a848e, 0.1, 0.13, 3.0, 6, x, 1.8, z); b.box(0x7a848e, 1.1, 0.1, 0.1, x, 2.95, z, 0, FACE, 0); b.box(0x7a848e, 0.7, 0.1, 0.1, x, 2.5, z, 0, FACE, 0); b.box(0x4a2a36, 0.26, 0.26, 0.26, x, 3.4, z, 0, FACE, 0);
    for (const k of [-0.5, 0.5]) b.box(0xb8aa8a, 0.1, 0.22, 0.1, x + k * 0.7071, 2.82, z - k * 0.7071); // dead insulators
    b.box(P.plateRim, 0.5, 0.06, 0.5, x, 0.39, z, 0, FACE, 0); // a hazard plate round its foot
  }
  if (progress >= 10) {
    if (horror) { const [x, z] = at(-3.7, -6.6); for (let i = 0; i < 5; i++) b.cyl(i % 2 ? 0x2a2f36 : 0x4a5058, 0.6 - i * 0.02, 0.6 - i * 0.02, 0.14, 12, x, 0.08 + i * 0.14, z); b.cyl(0x15171b, 0.26, 0.26, 0.76, 8, x, 0.4, z); b.box(0x4a5058, 0.3, 0.3, 0.3, x + 0.42, 0.86, z + 0.3, 0.3, 0.6, 0.2); b.box(0xc8803a, 0.2, 0.2, 0.08, x + 0.52, 0.9, z + 0.42, 0.3, 0.6, 0.2); } // the Chorus's trunk cable, coiled and dark, its cut end on top
    else { const [x, z] = at(-4.8, -7.0); // the cake for the Long Table's last sitting, on its own little table to the left of the turntable
      b.cyl(P.wood, 0.08, 0.1, 0.8, 6, x, 0.4, z); b.cyl(P.wood, 0.34, 0.4, 0.08, 10, x, 0.04, z); b.cyl(P.cloth2, 0.72, 0.72, 0.08, 14, x, 0.84, z); b.cyl(P.cloth1, 0.74, 0.74, 0.03, 14, x, 0.8, z);
      b.cyl(0xfaf3e4, 0.56, 0.62, 0.36, 14, x, 1.06, z); b.cyl(0xf7c8d8, 0.43, 0.48, 0.3, 14, x, 1.39, z); b.cyl(0xfaf3e4, 0.3, 0.34, 0.26, 14, x, 1.67, z); b.ball(0xd9534f, 0.11, 0, x, 1.88, z);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.ball(0xd9534f, 0.07, 0, x + Math.cos(a) * 0.5, 1.26, z + Math.sin(a) * 0.5); } }
  }
  // war bay: T.A.B.S. has a terminal on a post to the right of the turntable; its lamp (tabsLamp, below) flares when a part is fitted
  if (horror) { const [x, z] = at(5.1, -5.0), f = 0.06;
    b.box(0x2c3036, 0.2, 1.4, 0.2, x, 0.7, z); b.cyl(0x2c3036, 0.34, 0.4, 0.12, 8, x, 0.06, z); b.box(0x15171b, 1.0, 0.8, 0.18, x, 1.75, z, 0, FACE, 0); b.gbox(0x49ff8a, 1.8, 0.84, 0.62, 0.06, x + f, 1.75, z + f, 0, FACE, 0);
    for (let i = 0; i < 3; i++) b.box(0x0b2a18, 0.6 - i * 0.14, 0.05, 0.02, x + f + 0.03 - (0.07 + i * 0.05) * 0.7071, 1.9 - i * 0.14, z + f + 0.03 + (0.07 + i * 0.05) * 0.7071, 0, FACE, 0); // lines of text on the screen
    b.box(0x4a5058, 0.5, 0.08, 0.3, x + 0.14, 1.26, z + 0.14, 0.4, FACE, 0); }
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
  const lamp = new THREE.PointLight(horror ? 0xff4030 : 0xffd9a0, horror ? 9 : 2, 18, 1.4);
  lamp.position.set(-3, 3.2, 0);
  scene.add(lamp);
  const lamp2 = new THREE.PointLight(horror ? 0x49ff8a : 0xfff0c8, horror ? 10 : 1.6, 22, 1.4);
  lamp2.position.set(2, 5, -5);
  scene.add(lamp2);

  const anchor = new THREE.Group();
  anchor.position.y = 0.26;
  scene.add(anchor);
  // turntable lighting: two coloured rim lights circle the plate, and a key light breathes above it
  const rimA = new THREE.PointLight(horror ? 0x2ee6ff : 0xff9ab8, horror ? 16 : 3.6, 13, 1.6), rimB = new THREE.PointLight(horror ? 0xff5a1a : 0x8fd8ff, horror ? 14 : 3.2, 13, 1.6);
  const key = new THREE.PointLight(horror ? 0xcfe6d8 : 0xfff2c8, horror ? 10 : 2.6, 16, 1.5); key.position.set(1.5, 7.5, 1.5);
  scene.add(rimA, rimB, key);
  const tabsLamp = horror ? new THREE.PointLight(0x49ff8a, 1.5, 7, 1.6) : null; if (tabsLamp) { tabsLamp.position.set(0.7, 1.9, -4.4); scene.add(tabsLamp); } // just in front of the terminal's screen
  const back = buildBackdrop(scene, horror);
  const kitchen = horror ? null : buildKitchen(scene, P);
  let t = 0, pop = 0;
  return {
    scene, anchor, lights,
    // the market kitchen is lit from every side: keep the bloom and haze low so pale enamel does not burn out
    look: horror ? null : { bloom: 0.34, atmo: [0.04, 0.02, 0], contrast: 1.05 },
    flourish(k = 1) { pop = Math.max(pop, k); if (kitchen && k >= 1) kitchen.stir(); },
    update(dt) {
      t += dt;
      if (horror) lamp.intensity = 8 + Math.sin(t * 3) * 1.5 + (Math.sin(t * 37) > 0.96 ? -5 : 0);
      const a = t * 0.55;
      rimA.position.set(Math.cos(a) * 5.2, 2.6 + Math.sin(t * 0.7) * 0.6, Math.sin(a) * 5.2);
      rimB.position.set(Math.cos(a + Math.PI) * 5.2, 3.4 + Math.cos(t * 0.6) * 0.6, Math.sin(a + Math.PI) * 5.2);
      pop = Math.max(0, pop - dt * 2.6);
      key.intensity = (horror ? 10 : 2.6) * (1 + Math.sin(t * 0.9) * 0.12 + pop * 1.6);
      if (tabsLamp) tabsLamp.intensity = 1.5 + Math.sin(t * 2.2) * 0.4 + pop * 14; // the terminal answers a fitted part
      const s = 1 + Math.sin(Math.min(1, pop) * Math.PI) * 0.07; anchor.scale.set(s, 1 + Math.sin(Math.min(1, pop) * Math.PI) * 0.11, s);
      back.update(dt, t);
      if (kitchen) kitchen.update(dt, t);
    },
    dispose() { scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isLight && o.shadow && o.shadow.dispose) o.shadow.dispose(); }); tex.dispose(); },
  };
}

// What is beyond the two back walls: rooftops, clouds and a low sun over the market; a dead skyline, searchlights and beacons in the war layer.
function buildBackdrop(scene, horror) {
  const b = new Builder();
  const sky = horror ? [0x0e1614, 0x16221e, 0x1e2e28] : [0xbfe6f5, 0xd6eef5, 0xfbe6c8];
  for (const [ax, sgn] of [['x', 1], ['z', 1]]) {
    for (let i = 0; i < 3; i++) { const y = 9 + i * 5; if (ax === 'x') b.box(sky[2 - i], 44, 5.2, 0.4, 2, y, -16); else b.box(sky[2 - i], 0.4, 5.2, 44, -16, y, 2); }
    for (let i = 0; i < 11; i++) {
      const u = -16 + i * 3.6, h = 2.5 + ((i * 7) % 5) * (horror ? 1.5 : 0.8), w = 2.6 + ((i * 3) % 3) * 0.5;
      const col = horror ? [0x14191c, 0x1a2024, 0x101416][i % 3] : [0xe8b89a, 0xf2d6b0, 0xd98a6a, 0xf6e7c8][i % 4];
      const place = (cx, cy, cz, sx, sy, sz, c, glow) => { if (ax === 'x') { glow ? b.gbox(c, glow, sx, sy, sz, cx, cy, cz) : b.box(c, sx, sy, sz, cx, cy, cz); } else { glow ? b.gbox(c, glow, sz, sy, sx, cz, cy, cx) : b.box(c, sz, sy, sx, cz, cy, cx); } };
      place(u, 7 + h / 2, -13, w, h, 2, col);
      if (horror) { if (i % 2) place(u, 7 + h * 0.6, -11.95, 0.4, 0.3, 0.1, 0xff3b2a, 2.2); if (i % 4 === 0) place(u + 0.5, 7 + h + 0.3, -13, 0.2, 0.6, 0.2, 0xff3b2a, 2.6); }
      else { place(u, 7 + h + 0.3, -13, w + 0.5, 0.6, 2.4, [0xd8553a, 0x8fc9a8, 0xe9b22a][i % 3]); place(u - 0.5, 7 + h * 0.5, -11.95, 0.5, 0.7, 0.1, 0xfff0b0, 1.3); place(u + 0.6, 7 + h * 0.5, -11.95, 0.5, 0.7, 0.1, 0xa8d8f0); }
    }
  }
  if (!horror) { b.gball(0xfff0b0, 1.5, 2.2, 0, 7, 17, -15.5); for (let i = 0; i < 7; i++) b.cone([0xd8553a, 0xe9b22a, 0x8fc9a8, 0xfaf3e4][i % 4], 0.3, 0.6, 3, -15.4, 8.6 - Math.sin((i / 6) * Math.PI) * 0.5, -6 + i * 2.2, Math.PI, 0, 0); }
  else b.gball(0xff3b2a, 1.2, 1.6, 0, -6, 19, -15.5, 1, 1, 0.3);
  scene.add(b.build());
  // moving parts: drifting clouds (market) or two searchlight beams (war)
  const mov = new THREE.Group(); scene.add(mov);
  const mb = new Builder(), parts = [];
  if (!horror) { for (let i = 0; i < 5; i++) { const cb = new Builder(); cb.ball(0xffffff, 1.3, 0, 0, 0, 0, 1.6, 0.7, 0.5); cb.ball(0xffffff, 0.9, 0, 1.2, -0.1, 0, 1.4, 0.7, 0.5); cb.ball(0xfaf3e4, 0.8, 0, -1.1, -0.15, 0, 1.3, 0.6, 0.5); const m = cb.build(); const onX = i % 2 === 0; m.position.set(onX ? -14 + i * 6 : -15.2, 14 + (i % 3) * 2.2, onX ? -15.2 : -14 + i * 6); if (!onX) m.rotation.y = Math.PI / 2; mov.add(m); parts.push({ m, onX, sp: 0.25 + (i % 3) * 0.12 }); } }
  else { for (let i = 0; i < 2; i++) { const sb = new Builder(); sb.gbox(0xcfffe6, 1.1, 0.5, 16, 0.12, 0, 8, 0); const m = sb.build(); m.position.set(i ? -15.3 : -4 + i, 7.5, i ? 3 : -15.3); mov.add(m); parts.push({ m, onX: !i, sp: 0.4 + i * 0.23, ph: i * 2 }); } }
  void mb;
  return { update(dt, t) { for (const p of parts) { if (!horror) { const k = p.onX ? 'x' : 'z'; p.m.position[k] += dt * p.sp; if (p.m.position[k] > 20) p.m.position[k] = -18; } else { const a = Math.sin(t * p.sp + (p.ph || 0)) * 0.6; if (p.onX) p.m.rotation.z = a; else p.m.rotation.x = a; } } } };
}

// The title screen's diorama: the frame standing in a slice of market street (or what is under it).
// Built in whichever layer Theme says at the time of the call.
export function buildDiorama() {
  const horror = Theme.idx === 1;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(horror ? 0x0b100e : 0xbfe6f5);
  const lights = addLights(scene, horror
    ? { hemi: [0x6f8a86, 0x1a1418, 1.2], sun: [0xcfe6d8, 1.4], sunDir: [-0.5, 1, 0.5] }
    : { hemi: [0xfff1dc, 0xc79a78, 1.2], sun: [0xfff2d6, 1.8], sunDir: [-0.5, 1, 0.5] }, 16);
  lights.sun.target.position.set(0, 0, 0);
  const tex = groundTexture(horror ? 'plate' : 'checker', horror ? [0x3a3f45, 0x2c3036, 0x15171b] : [0xf2e6cf, 0xe8c9a0, 0xb08a6a], horror ? 5 : 3);
  const fg = new THREE.CircleGeometry(15, 28); fg.rotateX(-Math.PI / 2);
  const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 30 / TEX_UNITS, uv.getY(i) * 30 / TEX_UNITS);
  const floor = new THREE.Mesh(fg, toonMat({ vertexColors: false, map: tex })); floor.receiveShadow = true; scene.add(floor);
  const b = new Builder();
  // the island's rim, and the sea or the pit it stands in
  b.cyl(horror ? 0x15171b : 0x9a6a55, 15.3, 14.6, 1.2, 28, 0, -0.62, 0);
  b.cyl(horror ? 0x070a09 : 0x7cc6dc, 40, 40, 0.2, 24, 0, -1.4, 0);
  const W = horror ? { wood: 0x2a2c30, woodD: 0x1c1e22, a1: 0x4a2a26, a2: 0x3a3f45, post: 0x3a3f45, lamp: 0xff3b2a, crate: 0x33373c, leaf: 0x2a3a30, leaf2: 0x1e2a24 } : { wood: 0xb07a4a, woodD: 0x8a5a36, a1: 0xd8553a, a2: 0xfaf3e4, post: 0x8a5a36, lamp: 0xffd27a, crate: 0xc89a5a, leaf: 0x5fa052, leaf2: 0x7fc06a };
  // stalls behind and beside the frame (the camera looks in from +x, +z)
  const stalls = [[-6.5, -3.5, 0.5], [-2.5, -7, 0], [3.5, -8, -0.3], [-8.5, 2.5, 1.2]];
  stalls.forEach(([x, z, r], i) => {
    const c = Math.cos(r), s = Math.sin(r), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const tilt = horror ? (i % 2 ? 0.18 : -0.12) : 0;
    { const [px, pz] = P(0, 0); b.box(W.wood, 3.4, 1.1, 1.6, px, 0.55, pz, 0, r, tilt * 0.3); b.box(W.woodD, 3.6, 0.14, 1.8, px, 1.16, pz, 0, r, tilt * 0.3); }
    for (const sx of [-1.6, 1.6]) { const [px, pz] = P(sx, -0.7); b.box(W.post, 0.16, 3.2, 0.16, px, 1.6, pz, 0, r, tilt); }
    for (let k = 0; k < 5; k++) { const [px, pz] = P(-1.44 + k * 0.72, -0.2); if (horror && k === 2 && i % 2) continue; b.box(k % 2 ? W.a1 : W.a2, 0.72, 0.12, 2.3, px, 3.15 - (horror ? k * 0.05 : 0), pz, 0.22, r, tilt); }
    for (let k = 0; k < 4; k++) { const [px, pz] = P(-1.1 + k * 0.72, 0.1); if (horror) b.box(k % 2 ? 0x3c4148 : 0x2a2c32, 0.4, 0.3, 0.4, px, 1.38, pz, 0, k); else b.ball([0xd8442f, 0xe9b22a, 0x7fb65a, 0xff8ab0][(k + i) % 4], 0.24, 0, px, 1.42, pz); }
    if (horror) { const [px, pz] = P(0.6, 0.4); b.gbox(0xff5a1a, 2, 0.5, 0.08, 0.5, px, 0.06, pz); }
  });
  // lamp posts with bunting (or dead cable) strung between them
  const posts = [[-9.5, -6.5], [-4.5, -10], [1.5, -10.5], [7, -8]];
  posts.forEach(([x, z], i) => { b.cyl(W.post, 0.12, 0.16, 5, 6, x, 2.5, z); b.gball(W.lamp, horror ? (i % 2 ? 2.6 : 0.4) : 1.6, 0.3, 0, x, 5.1, z); });
  for (let i = 0; i < posts.length - 1; i++) { const [ax, az] = posts[i], [bx, bz] = posts[i + 1]; for (let k = 1; k < 7; k++) { const u = k / 7, x = ax + (bx - ax) * u, z = az + (bz - az) * u, y = 4.9 - Math.sin(u * Math.PI) * (horror ? 1.2 : 0.6); if (horror) b.box(0x15171b, 0.1, 0.1, 0.6, x, y, z, 0, Math.atan2(bx - ax, bz - az)); else b.cone([0xd8553a, 0xe9b22a, 0x8fc9a8, 0xfaf3e4][(k + i) % 4], 0.26, 0.5, 3, x, y - 0.25, z, Math.PI, 0, 0); } }
  // crates, barrels, a tree and planters
  for (const [x, z, s] of [[6.5, -4.5, 1], [7.6, -3.6, 0.8], [-10, -1, 1], [4.5, -10.5, 0.9]]) b.box(W.crate, s, s, s, x, s / 2, z, 0, x);
  b.cyl(W.woodD, 0.35, 0.45, 3.4, 7, -11, 1.7, -5); b.ball(W.leaf, 2.2, 1, -11, 4.4, -5, 1, 0.9, 1); b.ball(W.leaf2, 1.4, 1, -10.2, 5.4, -4.6);
  for (const [x, z] of [[9, -1.5], [-3, 9.5], [10, 4]]) { b.cyl(horror ? 0x2c3036 : 0xc2743c, 0.6, 0.5, 0.7, 8, x, 0.35, z); if (horror) b.cone(0x3a3f45, 0.3, 1.2, 4, x, 1.2, z); else { b.ball(W.leaf, 0.7, 1, x, 1.1, z); b.ball([0xff8ab0, 0xffd84a, 0xffffff][(x + 20) % 3 | 0], 0.22, 0, x + 0.3, 1.6, z + 0.2); } }
  // the paw sign: the one thing both layers keep
  b.box(W.post, 0.2, 3.6, 0.2, 9.5, 1.8, -6); b.box(horror ? 0x7a2a22 : 0xd8553a, 2.2, 1.3, 0.2, 9.5, 3.9, -6, 0, -0.6, horror ? 0.2 : 0); b.ball(0xfaf3e4, 0.3, 0, 9.4, 3.8, -5.86, 1, 1, 0.3);
  for (let k = 0; k < 3; k++) b.ball(0xfaf3e4, 0.13, 0, 9.4 + (k - 1) * 0.3, 4.25, -5.86 + (k - 1) * 0.2, 1, 1, 0.3);
  if (horror) { for (let i = 0; i < 7; i++) b.box(i % 2 ? 0x2a2c32 : 0x3c4148, 0.8 + (i % 3) * 0.4, 0.5, 0.7, -2 + i * 1.3, 0.25, 8.5 - (i % 2) * 0.8, 0.1 * i, i, 0); b.gbox(0x49ff8a, 1.6, 0.14, 1.6, 0.14, -7, 1.9, 6.5); b.box(0x1c2026, 0.3, 1.8, 0.3, -7, 0.9, 6.5); }
  else { b.cyl(0xd9d2c0, 1.6, 1.8, 0.6, 14, -6, 0.3, 7); b.cyl(0x8fd8ff, 1.4, 1.4, 0.1, 14, -6, 0.62, 7); b.cyl(0xd9d2c0, 0.3, 0.4, 1.4, 8, -6, 1.2, 7); b.gball(0xdff6ff, 1.2, 0.3, 0, -6, 2.0, 7); }
  scene.add(b.build());
  const lamp = new THREE.PointLight(horror ? 0xff4030 : 0xffd9a0, horror ? 12 : 5, 20, 1.4); lamp.position.set(-4, 4, -4); scene.add(lamp);
  const fill = new THREE.PointLight(horror ? 0x49ff8a : 0xff9ab8, horror ? 8 : 4, 16, 1.5); fill.position.set(5, 3, 4); scene.add(fill);
  // a little pinwheel (or a beacon) that keeps turning
  const spin = new THREE.Group(); { const sb = new Builder(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; if (horror) sb.gbox(k % 2 ? 0xff3b2a : 0x15171b, 2, 0.9, 0.16, 0.16, Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0, -a, 0); else sb.box([0xd8553a, 0xe9b22a, 0x8fc9a8, 0xfaf3e4][k], 0.9, 0.1, 0.4, Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0.4, -a, 0); } spin.add(sb.build()); } spin.position.set(6.5, 1.4, -4.5); scene.add(spin);
  const anchor = new THREE.Group(); anchor.position.y = 0.02; scene.add(anchor);
  let t = 0;
  return { scene, anchor, lights, horror, flourish() {},
    update(dt) { t += dt; spin.rotation.y += dt * (horror ? 2.6 : 1.4); lamp.intensity = horror ? 10 + Math.sin(t * 3) * 2 + (Math.sin(t * 31) > 0.95 ? -7 : 0) : 5 + Math.sin(t * 1.3) * 0.5; fill.position.set(Math.cos(t * 0.4) * 6, 3, Math.sin(t * 0.4) * 6); },
    dispose() { scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isLight && o.shadow && o.shadow.dispose) o.shadow.dispose(); }); tex.dispose(); } };
}

// The market hangar is a working kitchen: spare parts on hooks, a counter under the window, a kettle on the hob,
// and Tabs asleep on a stool beside the turntable. Tabs hops awake when you fit a part, then goes back to sleep.
function buildKitchen(scene, P) {
  const g = new THREE.Group(); scene.add(g);
  let b = new Builder();
  const KX = -7; // the counter sits in the far corner, the part of the room the hub panels leave open
  // counter along the far wall
  b.box(P.wood, 8.4, 1.5, 1.5, 3.6, 0.75, -7.9); b.box(0xfaf3e4, 8.7, 0.16, 1.7, 3.6, 1.58, -7.9);
  for (let i = 0; i < 4; i++) { b.box(0x9a6a45, 1.7, 1.0, 0.06, 0.6 + i * 2.0, 0.78, -7.13); b.ball(0xe9b22a, 0.07, 0, 0.6 + i * 2.0, 1.08, -7.08); }
  // hob and kettle
  b.box(0x5a5650, 1.5, 0.12, 1.2, 1.6, 1.72, -7.9); b.cyl(0x2c2a28, 0.42, 0.42, 0.05, 12, 1.6, 1.8, -7.9);
  b.cyl(0xd8553a, 0.42, 0.5, 0.62, 12, 1.6, 2.13, -7.9); b.cyl(0xb8442f, 0.3, 0.42, 0.14, 12, 1.6, 2.5, -7.9); b.ball(0x4a2f2a, 0.09, 0, 1.6, 2.62, -7.9);
  b.cyl(0xd8553a, 0.07, 0.11, 0.5, 6, 2.12, 2.3, -7.9, 0, 0, -0.9); b.torus(0x4a2f2a, 0.3, 0.045, 1.6, 2.62, -7.9, 0, 0, 0, 10);
  // bread bin, a loaf, a teapot and two cups
  b.box(0xf6d98a, 1.5, 0.8, 1.0, 5.9, 2.06, -8.0); b.box(0xe0a020, 1.54, 0.1, 1.04, 5.9, 2.5, -8.0);
  b.ball(0xc98a4a, 0.34, 0, 3.4, 1.86, -7.7, 1.5, 0.8, 1); b.ball(0xfaf3e4, 0.3, 0, 7.1, 1.92, -7.8, 1, 0.9, 1); b.cyl(0xfaf3e4, 0.05, 0.08, 0.36, 6, 7.44, 1.96, -7.8, 0, 0, -0.8);
  for (const x of [6.5, 7.6]) { b.cyl(0xfaf3e4, 0.16, 0.12, 0.2, 8, x, 1.76, -7.3); b.cyl(0xc98a4a, 0.13, 0.13, 0.02, 8, x, 1.86, -7.3); }
  { const ct = b.build(); ct.position.x = KX; ct.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.add(ct); b = new Builder(); }
  // a rail of hooks on the side wall, with spare bits of frame hanging from it
  b.box(0x8a6a4a, 0.12, 0.12, 13, -8.55, 2.75, 0);
  for (let i = 0; i < 9; i++) {
    const z = -5.6 + i * 1.4, k = i % 5;
    b.cyl(0x5a5650, 0.03, 0.03, 0.3, 4, -8.45, 2.58, z);
    if (k === 0) { b.cyl(0x5a5650, 0.34, 0.34, 0.06, 12, -8.42, 2.0, z, 0, 0, Math.PI / 2); b.box(0x4a2f2a, 0.06, 0.5, 0.08, -8.42, 2.42, z); } // pan
    else if (k === 1) { b.ball(0xd8553a, 0.3, 0, -8.36, 2.02, z, 0.6, 1.1, 0.9); b.ball(0xfaf3e4, 0.2, 0, -8.36, 2.34, z, 0.6, 0.5, 0.9); } // oven mitt
    else if (k === 2) { b.cyl(0xc98a4a, 0.11, 0.11, 0.9, 8, -8.4, 1.95, z); b.cyl(0x8a6a4a, 0.05, 0.05, 1.2, 6, -8.4, 1.95, z); } // rolling pin
    else if (k === 3) { b.cyl(0xb8b4a8, 0.03, 0.03, 0.5, 4, -8.4, 2.25, z); for (let j = 0; j < 4; j++) b.torus(0xb8b4a8, 0.16, 0.014, -8.4, 1.84, z, 0, j * 0.8, 0, 8); } // whisk
    else { b.box(0x8fc9a8, 0.3, 0.5, 0.34, -8.36, 2.1, z); b.ball(0x8fc9a8, 0.2, 0, -8.36, 1.78, z); b.cyl(0x5a5650, 0.1, 0.1, 0.12, 8, -8.36, 2.4, z); } // a spare paw
  }
  // a rug by the turntable and a stool
  b.cyl(0xe9b22a, 2.0, 2.0, 0.03, 16, 4.6, 0.02, -4.4); b.cyl(0xd8553a, 1.5, 1.5, 0.035, 16, 4.6, 0.02, -4.4); b.cyl(0xfaf3e4, 0.9, 0.9, 0.04, 16, 4.6, 0.02, -4.4);
  b.cyl(P.wood, 0.5, 0.5, 0.1, 10, 6.6, 1.0, -5.6); for (const [dx, dz] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) b.cyl(P.wood, 0.05, 0.07, 1.0, 5, 6.6 + dx, 0.5, -5.6 + dz);
  const st = b.build(); st.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.add(st);

  // Tabs, loafing on a cushioned stool to the right of the turntable, where the build screen's panels leave it in view
  const CX = 0.05, CZ = -5.05, CY = 1.02;
  { const sb = new Builder(); sb.cyl(P.wood, 0.62, 0.62, 0.1, 12, CX, 0.86, CZ); for (const [dx, dz] of [[0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) sb.cyl(P.wood, 0.05, 0.07, 0.84, 5, CX + dx, 0.42, CZ + dz);
    sb.cyl(P.cloth1, 0.6, 0.64, 0.14, 12, CX, 0.96, CZ); sb.cyl(P.cloth2, 0.42, 0.42, 0.03, 12, CX, 1.035, CZ);
    const sm = sb.build(); sm.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.add(sm); }
  const cat = new THREE.Group(); cat.position.set(CX, CY, CZ); cat.rotation.y = -Math.PI / 2 + 0.25; cat.scale.setScalar(1.25); g.add(cat); // nose towards the frame and the camera
  const cb = new Builder(); cb.ball(0xf2a65a, 0.5, 1, 0, 0.3, 0, 1.35, 0.72, 0.95); cb.ball(0xfaf3e4, 0.3, 0, 0.3, 0.22, 0.3, 1, 0.6, 0.6);
  for (const x of [-0.3, 0, 0.3]) cb.box(0xd98a3a, 0.09, 0.02, 0.5, x - 0.1, 0.65, 0, 0, 0, 0);
  const body = cb.build(); cat.add(body);
  const head = new THREE.Group(); head.position.set(0.62, 0.42, 0.12); cat.add(head);
  const hb = new Builder(); hb.ball(0xf2a65a, 0.32, 1, 0, 0, 0, 1, 0.9, 1); hb.ball(0xfaf3e4, 0.16, 0, 0.2, -0.08, 0.1, 1, 0.7, 1); hb.ball(0xd8553a, 0.04, 0, 0.33, -0.04, 0.12);
  for (const s of [1, -1]) { hb.cone(0xf2a65a, 0.13, 0.24, 4, 0.02, 0.3, s * 0.18); hb.cone(0xf7b8b0, 0.07, 0.14, 4, 0.05, 0.28, s * 0.18); }
  head.add(hb.build());
  const eyes = []; for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.12), new THREE.MeshBasicMaterial({ color: 0x4a2f2a })); e.position.set(0.27, 0.05, 0.12 + s * 0.13); head.add(e); eyes.push(e); }
  const tail = new THREE.Group(); tail.position.set(-0.62, 0.22, 0.1); cat.add(tail);
  const tb = new Builder(); for (let i = 0; i < 5; i++) tb.ball(i === 4 ? 0xfaf3e4 : 0xf2a65a, 0.1 - i * 0.006, 0, -i * 0.05, 0, 0.14 + i * 0.15); tail.add(tb.build());
  cat.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // kettle steam: a few soft puffs that rise, swell and fade
  const puffs = []; const pg = new THREE.SphereGeometry(0.12, 6, 5);
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.userData.k = i / 6; g.add(m); puffs.push(m); }
  let wake = 0;
  return {
    stir() { wake = 2.6; },
    update(dt, t) {
      wake = Math.max(0, wake - dt);
      const up = Math.min(1, wake / 0.7) * Math.min(1, (2.6 - wake) / 0.25); // lifts quickly, settles slowly
      const hop = wake > 0 ? Math.max(0, Math.sin(Math.min(1, (2.6 - wake) / 0.42) * Math.PI)) : 0; // one small startled hop as the part goes on
      cat.position.y = CY + hop * 0.34;
      body.scale.y = 1 + Math.sin(t * 1.3) * 0.035 + up * 0.16; // breathing; sits up a little when awake
      head.position.y = 0.42 + up * 0.26 + Math.sin(t * 1.3) * 0.012; head.rotation.z = -0.5 + up * 0.62; head.rotation.y = up * Math.sin(t * 3) * 0.3;
      for (const e of eyes) e.scale.y = 1 + up * 4.2; // closed slits open when it looks up
      tail.rotation.y = Math.sin(t * (1 + up * 6)) * (0.12 + up * 0.6); tail.rotation.z = up * 0.7; // the tail comes up and flicks
      for (const p of puffs) { const k = (p.userData.k + t * 0.22) % 1; p.position.set(2.42 + KX + k * 0.25 + Math.sin(t * 1.7 + p.userData.k * 9) * 0.06 * k, 2.52 + k * 1.5, -7.9); p.scale.setScalar(0.5 + k * 1.9); p.material.opacity = Math.sin(k * Math.PI) * 0.5; }
    },
  };
}
