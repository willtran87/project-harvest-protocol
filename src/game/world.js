// Arena construction, collision, line of sight, and flow-field navigation.
import * as THREE from 'three';
import { Builder, toonMat } from '../gfx/build.js';
import { groundTexture, TEX_UNITS } from '../gfx/textures.js';
import { ARENAS } from './arenas.js';
import { PROPS, explosiveBarrel, rimDecor, propDetail } from './props.js';
import { buildCenterpiece, SETPIECES, BREAKABLES, arch } from './landmarks.js';
import { addLights } from './hangar.js';
import { Theme, LOOKS } from '../core/theme.js';
import { makeRng, rand } from '../core/util.js';

const WATER_FRAG = /* glsl */`
uniform float time; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; varying vec3 vW;
void main(){
  vec2 p = floor(vW.xz * 6.0) / 6.0;
  float n = sin(p.x * 0.9 + time * 0.8 + sin(p.y * 0.7 + time * 0.5) * 1.5) * sin(p.y * 1.3 - time * 0.6 + sin(p.x * 0.5) * 1.2);
  float s = sin(p.x * 3.1 + p.y * 2.3 + time * 2.0) * sin(p.x * 1.7 - p.y * 2.9 - time * 1.3);
  vec3 col = n > 0.1 ? c2 : c1;
  if (n > 0.8 || s > 0.93) col = c3;
  gl_FragColor = vec4(col, 1.0);
}`;
const WATER_VERT = /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

function texturedPlane(size, tex, y) {
  const g = new THREE.PlaneGeometry(size, size);
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * size) / TEX_UNITS, (uv.getY(i) * size) / TEX_UNITS);
  const m = new THREE.Mesh(g, toonMat({ vertexColors: false, map: tex }));
  m.position.y = y; m.receiveShadow = true;
  return m;
}

export function buildWorld(scene, arenaId, seed, opts = {}) {
  const A = ARENAS[arenaId];
  const ti = Theme.idx, horror = ti === 1;
  const T = A.themes[ti];
  const P = { ...T.pal, bgc: T.bg };
  const rng = makeRng(seed * 1013 + ti * 0 + 7);
  const half = A.half;
  scene.background = new THREE.Color(T.bg);
  const lights = addLights(scene, horror ? { ...T, hemi: [T.hemi[0], T.hemi[1], T.hemi[2] * 1.7], sun: [T.sun[0], T.sun[1] * 1.45] } : T, 40);
  const disposables = [];

  // ---------- ground ----------
  const tex = groundTexture(A.ground[ti], T.g, seed);
  disposables.push(tex);
  { const gm = texturedPlane(half * 2 + 1.2, tex, 0); gm.material.color.set(horror ? 0xa9abba : 0xe4ded8); scene.add(gm); }
  let water = null;
  if (A.rimGround[ti] === 'water') {
    const g = new THREE.PlaneGeometry(320, 320);
    g.rotateX(-Math.PI / 2);
    water = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
      uniforms: { time: { value: 0 }, c1: { value: new THREE.Color(T.rim[0]) }, c2: { value: new THREE.Color(T.rim[1]) }, c3: { value: new THREE.Color(T.rim[2]).multiplyScalar(horror ? 1.6 : 1) } },
    }));
    water.position.y = -0.7;
    scene.add(water);
  } else {
    const rt = groundTexture(A.rimGround[ti], T.rim, seed + 3);
    disposables.push(rt);
    scene.add(texturedPlane(320, rt, -0.06));
  }

  const b = new Builder(P);
  // ---------- border ----------
  const E = half + 0.6;
  for (const s of [1, -1]) {
    b.box(P.stoneD, E * 2 + 0.6, water ? 1.0 : 0.3, 0.7, 0, water ? -0.36 : 0.06, s * E);
    b.box(P.stoneD, 0.7, water ? 1.0 : 0.3, E * 2 + 0.6, s * E, water ? -0.36 : 0.06, 0);
  }
  for (let i = -half; i <= half; i += 4) {
    for (const s of [1, -1]) for (const axis of [0, 1]) {
      const x = axis ? s * E : i, z = axis ? i : s * E;
      b.box(horror ? P.metalD : P.cloth2, 0.22, 1.3, 0.22, x, 0.7, z);
      if (horror) { if ((i / 4) % 3 === 0) b.gbox(P.glow, 2.2, 0.16, 0.16, 0.16, x, 1.44, z); }
      else b.ball(P.cloth1, 0.16, 0, x, 1.42, z);
      if (i < half) {
        const mx = axis ? x : i + 2, mz = axis ? i + 2 : z;
        b.box(horror ? P.accent : P.cloth2, axis ? 0.08 : 4, 0.1, axis ? 4 : 0.08, mx, 1.05, mz);
        if (horror) b.box(P.metalD, axis ? 0.08 : 4, 0.08, axis ? 4 : 0.08, mx, 0.6, mz);
        else for (let k = 0; k < 4; k++) b.cone([P.cloth1, P.cloth3, P.food3, P.cloth2][k], 0.16, 0.32, 3, axis ? x : i + 0.5 + k, 0.86, axis ? i + 0.5 + k : z, Math.PI, 0, 0);
      }
    }
  }
  // ---------- floor markings ----------
  const mk = horror ? P.accent : P.cloth1;
  for (const s of [1, -1]) {
    for (let i = -3; i <= 3; i++) {
      b.box(mk, 0.24, 0.03, 1.6, i * 3.2, 0.016, s * (half - 6));
      b.box(mk, 1.6, 0.03, 0.24, s * (half - 6), 0.016, i * 3.2);
    }
  }

  // ---------- layout: avenues, plaza, market grid ----------
  const obstacles = [];
  const emitters = [];
  const keep = [...(opts.keep || [])];
  const placed = [];
  const AV = 4.6; // half-width of the two avenues that cross the arena
  // A pool of light on the ground under a landmark (additive, fades to nothing at the rim).
  const lightPool = (x, z, r, color, k) => {
    const g = new THREE.CircleGeometry(r, 28);
    g.rotateX(-Math.PI / 2);
    const col = new Float32Array(g.attributes.position.count * 3);
    const c = new THREE.Color(color).multiplyScalar(k);
    col[0] = c.r; col[1] = c.g; col[2] = c.b;
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.position.set(x, 0.05, z); m.layers.set(1);
    scene.add(m);
  };
  const HP2 = Math.PI / 2;
  const fits = (x, z, rad) => {
    if (Math.abs(x) > half - 2 - rad || Math.abs(z) > half - 2 - rad) return false;
    for (const k of keep) if (Math.hypot(x - k.x, z - k.z) < k.r + rad) return false;
    for (const p of placed) if (Math.hypot(x - p.x, z - p.z) < p.r + rad + 2.6) return false;
    return true;
  };
  const addStatic = (fp, x, z, yawI) => {
    const yaw = yawI * HP2;
    const hx = yawI % 2 ? fp.hz : fp.hx, hz = yawI % 2 ? fp.hx : fp.hz;
    obstacles.push({ x, z, hx, hz, h: fp.h, alive: true });
    placed.push({ x, z, r: Math.max(hx, hz) });
    if (fp.emit) {
      const [kind, ex, ey, ez, rate] = fp.emit;
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      emitters.push({ kind, x: x + ex * c + ez * sn, y: ey, z: z - ex * sn + ez * c, rate, acc: Math.random() });
    }
  };
  const addProp = (name, x, z, yawI) => {
    b.at(x, 0, z, yawI * HP2);
    const fp = PROPS[name](b, P, rng, horror);
    propDetail(name, b, P, rng, horror);
    addStatic(fp, x, z, yawI);
  };
  const addBreakable = (kind, x, z, yawI = 0) => {
    const bb = new Builder(P);
    const fp = BREAKABLES[kind](bb, P, rng, horror);
    const mesh = bb.build();
    mesh.position.set(x, 0, z); mesh.rotation.y = yawI * HP2;
    scene.add(mesh);
    const hx = yawI % 2 ? fp.hz : fp.hx, hz = yawI % 2 ? fp.hx : fp.hz;
    obstacles.push({ ...fp, x, z, hx, hz, alive: true, mesh, kind });
    placed.push({ x, z, r: Math.max(hx, hz) });
  };

  // avenue paving
  const pave = horror ? P.stoneD : P.stone;
  b.box(pave, AV * 2 - 0.8, 0.02, half * 2 - 2, 0, 0.008, 0); b.box(pave, half * 2 - 2, 0.02, AV * 2 - 0.8, 0, 0.009, 0);
  for (const s of [1, -1]) { b.box(mk, 0.2, 0.03, half * 2 - 2, s * AV, 0.018, 0); b.box(mk, half * 2 - 2, 0.03, 0.2, 0, 0.018, s * AV); }
  // ground plan: kerbs, tram rails, drain grates, puddles and worn paths (market) / broken rails, craters, cracks and trench lines (war)
  {
    const gr = makeRng(seed * 31 + 5), q = AV + 0.45, len = half - q - 2, mid = q + len / 2;
    const dark = 0x0b0b0e;
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      // raised kerb round each block (gaps where the war layer has chewed it up)
      for (let i = 0; i < 6; i++) {
        if (horror && gr.chance(0.3)) continue;
        const o = q + (i + 0.5) * (len / 6), l = len / 6 - (horror ? 0.3 : 0.06);
        b.box(P.metal, 0.3, 0.13, l, sx * q, 0.065, sz * o, 0, horror ? gr.range(-0.05, 0.05) : 0, 0);
        b.box(P.metal, l, 0.13, 0.3, sx * o, 0.065, sz * q, 0, horror ? gr.range(-0.05, 0.05) : 0, 0);
      }
      // a worn path cutting into the block
      if (!horror) { b.box(pave, 2.2, 0.012, len * 0.7, sx * (mid + 2), 0.006, sz * (q + len * 0.36)); b.box(pave, len * 0.5, 0.012, 2.0, sx * (q + len * 0.3), 0.006, sz * (mid + 3)); }
      // drain grates at the kerb
      for (const o of [q + 6, q + len - 5]) { b.box(P.metalD, 0.9, 0.03, 0.6, sx * (q - 0.7), 0.02, sz * o); for (let j = -1; j <= 1; j++) b.box(dark, 0.14, 0.032, 0.46, sx * (q - 0.7 + j * 0.26), 0.022, sz * o); }
    }
    // tram rails down one avenue
    for (let z = -half + 3; z < half - 3; z += 1.6) {
      if (Math.abs(z) < 7) continue;
      if (horror && gr.chance(0.25)) { z += 1.6; continue; }
      b.box(P.metalD, 2.3, 0.03, 0.34, 0, 0.024, z, 0, horror ? gr.range(-0.2, 0.2) : 0, 0);
      for (const s of [1, -1]) b.box(P.metal, 0.12, 0.06, 1.62, s * 0.85, 0.045, z, 0, 0, horror ? gr.range(-0.04, 0.04) : 0);
    }
    for (let i = 0; i < 26; i++) {
      const x = gr.range(-half + 4, half - 4), z = gr.range(-half + 4, half - 4), r = gr.range(0.7, 1.9);
      { const cc = opts.center || [0, 0]; if (Math.hypot(x - cc[0], z - cc[1]) < 10) continue; }
      if (horror) {
        if (i % 2) { // crater
          b.cyl(dark, r * 0.92, r * 0.92, 0.014, 12, x, 0.012, z); b.torus(0x1d1b20, r, r * 0.2, x, 0.02, z, Math.PI / 2, 0, 0, 10);
          for (let j = 0; j < 5; j++) { const a = gr.range(0, 6.28); b.box(0x1d1b20, 0.3, 0.2, 0.3, x + Math.cos(a) * r * 1.3, 0.08, z + Math.sin(a) * r * 1.3, gr.range(0, 1), gr.range(0, 3), 0); }
          if (gr.chance(0.4)) b.gbox(0xff5a1a, 1.4, 0.2, 0.03, 0.2, x, 0.03, z);
        } else { // crack
          let cx = x, cz = z, a = gr.range(0, 6.28);
          for (let j = 0; j < 5; j++) { const l = gr.range(0.8, 1.8); b.box(dark, 0.09, 0.014, l, cx + Math.sin(a) * l / 2, 0.012, cz + Math.cos(a) * l / 2, 0, a, 0); cx += Math.sin(a) * l; cz += Math.cos(a) * l; a += gr.range(-0.9, 0.9); }
        }
      } else if (Math.abs(x) > q + 1 && Math.abs(z) > q + 1) { // puddle with a sky highlight
        b.cyl(0x9fc6da, r, r, 0.012, 12, x, 0.012, z); b.cyl(0x9fc6da, r * 0.6, r * 0.6, 0.012, 10, x + r * 0.7, 0.012, z + r * 0.3);
        b.cyl(0xe8f6fc, r * 0.34, r * 0.34, 0.012, 8, x - r * 0.25, 0.016, z + r * 0.2);
      }
    }
    // trench lines: sandbagged scars across two blocks
    if (horror) for (const [sx, sz] of [[1, -1], [-1, 1]]) {
      const x0 = sx * (q + 5), z0 = sz * (q + len * 0.55);
      b.box(dark, len * 0.6, 0.014, 1.3, x0 + sx * len * 0.3, 0.012, z0);
      for (let i = 0; i < 9; i++) for (const s of [1, -1]) b.rbox(0x4a463e, 0.9, 0.3, 0.44, x0 + sx * (i + 0.5) * (len * 0.6 / 9), 0.15, z0 + s * 0.9, 0.1, 0, gr.range(-0.2, 0.2), 0);
    }
  }
  for (let i = -half + 4; i < half - 3; i += 5) { if (Math.abs(i) < 9) continue; b.box(horror ? P.accent : P.cloth2, 0.24, 0.03, 1.8, 0, 0.02, i); b.box(horror ? P.accent : P.cloth2, 1.8, 0.03, 0.24, i, 0.02, 0); }

  // centerpiece on its plaza
  const cpos = opts.center === undefined ? [0, 0] : opts.center;
  let centerpiece = null;
  if (cpos) {
    centerpiece = buildCenterpiece(arenaId, P, horror);
    centerpiece.group.position.set(cpos[0], 0, cpos[1]);
    centerpiece.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(centerpiece.group);
    for (const bx of centerpiece.boxes) obstacles.push({ x: cpos[0] + bx.x, z: cpos[1] + bx.z, hx: bx.hx, hz: bx.hz, h: bx.h, alive: true });
    placed.push({ x: cpos[0], z: cpos[1], r: 5.5 });
    keep.push({ x: cpos[0], z: cpos[1], r: 8.5 });
    lightPool(cpos[0], cpos[1], 15, horror ? P.glow : 0xfff0c8, horror ? 0.3 : 0.26);
    { const pl = new THREE.PointLight(horror ? P.glow : 0xffe6b0, horror ? 22 : 14, 26, 1.5); pl.position.set(cpos[0], 6, cpos[1]); scene.add(pl); }
    b.cyl(pave, 9.2, 9.2, 0.02, 28, cpos[0], 0.011, cpos[1]);
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; b.box(i % 2 ? mk : (horror ? P.metalD : P.cloth3), 1.3, 0.03, 0.36, cpos[0] + Math.cos(a) * 8.6, 0.022, cpos[1] + Math.sin(a) * 8.6, 0, -a + HP2, 0); }
  }
  if (opts.spawn) keep.push({ x: opts.spawn[0], z: opts.spawn[1], r: 5 });

  // arches where the avenues enter
  for (let k = 0; k < 4; k++) {
    const ax = k === 2 ? half - 3 : k === 3 ? -half + 3 : 0, az = k === 0 ? half - 3 : k === 1 ? -half + 3 : 0;
    const yaw = k < 2 ? 0 : HP2;
    b.at(ax, 0, az, yaw);
    for (const p of arch(b, P, horror, AV + 1)) { const wx = ax + (k < 2 ? p.x : 0), wz = az + (k < 2 ? 0 : -p.x); obstacles.push({ x: wx, z: wz, hx: p.hx, hz: p.hz, h: p.h, alive: true }); placed.push({ x: wx, z: wz, r: 0.8 }); }
  }
  b.at();

  // one set piece in each quadrant
  const sp = Object.keys(SETPIECES);
  const q = half * 0.52;
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => {
    const x = sx * q + rng.range(-2, 2), z = sz * q + rng.range(-2, 2);
    if (!fits(x, z, 3.2)) return;
    const name = sp[(i + (seed % 4)) % sp.length], yawI = rng.int(0, 3);
    b.at(x, 0, z, yawI * HP2);
    addStatic(SETPIECES[name](b, P, rng, horror), x, z, yawI);
    lightPool(x, z, 8.5, horror ? P.glow2 : 0xfff0c8, horror ? 0.2 : 0.2);
    for (let j = 0; j < 12; j++) { const a = (j / 12) * Math.PI * 2; b.at(); b.box(mk, 0.8, 0.03, 0.2, x + Math.cos(a) * 5.4, 0.018, z + Math.sin(a) * 5.4, 0, -a + HP2, 0); }
  });
  b.at();

  // market grid: rows of stalls, props and breakables facing the avenues
  const bag = [];
  for (const [name, wgt] of A.props) for (let i = 0; i < wgt; i++) bag.push(name);
  const breakBag = ['dcrate', 'dcrate', 'dcrate', 'dkeg', 'dkeg', 'dcart', 'dcart', 'dpot', 'dpot', 'dmachine', 'dtable', 'dtable', 'dsign'];
  const STEP = 7.4;
  for (let gx = -STEP * 5; gx <= STEP * 5 + 0.1; gx += STEP) for (let gz = -STEP * 5; gz <= STEP * 5 + 0.1; gz += STEP) {
    if (Math.abs(gx) < AV + 2.4 || Math.abs(gz) < AV + 2.4) continue;
    if (rng() < 0.26) continue;
    const x = gx + rng.range(-0.9, 0.9), z = gz + rng.range(-0.9, 0.9);
    if (!fits(x, z, 1.4)) continue;
    const yawI = Math.abs(gx) < Math.abs(gz) ? (gx > 0 ? 3 : 1) : (gz > 0 ? 2 : 0);
    if (rng() < 0.44) addBreakable(rng.pick(breakBag), x, z, yawI);
    else {
      addProp(rng.pick(bag), x, z, yawI);
      // sometimes a small breakable tucked beside it
      if (rng() < 0.4) { const bx = x + rng.sign() * 2.6, bz = z + rng.sign() * 2.6; if (fits(bx, bz, 0.2) && Math.abs(bx) > AV + 1.2 && Math.abs(bz) > AV + 1.2) addBreakable(rng.pick(['dpot', 'dsign', 'dkeg', 'dcrate']), bx, bz, rng.int(0, 3)); }
    }
  }
  b.at();
  // explosives
  for (let i = 0, t = 0; i < (opts.tanks ?? 7) && t < 300; t++) {
    const x = rng.range(-half + 6, half - 6), z = rng.range(-half + 6, half - 6);
    if (!fits(x, z, 2.2)) continue;
    addBreakable('dtank', x, z, rng.int(0, 1)); i++;
  }
  for (let i = 0, t = 0; i < (opts.barrels ?? 10) && t < 300; t++) {
    const x = rng.range(-half + 4, half - 4), z = rng.range(-half + 4, half - 4);
    if (!fits(x, z, 0.4)) continue;
    const bb = new Builder(P);
    explosiveBarrel(bb, P, horror);
    const mesh = bb.build();
    mesh.position.set(x, 0, z);
    scene.add(mesh);
    obstacles.push({ x, z, hx: 0.46, hz: 0.46, h: 1.25, alive: true, hp: 22, explosive: true, mesh, colors: [0xd8442f, 0x4a5160] });
    placed.push({ x, z, r: 0.5 });
    i++;
  }
  // ---------- ground clutter (no collision) ----------
  const HP = Math.PI / 2;
  for (let i = 0; i < 380; i++) {
    const x = rng.range(-half + 1, half - 1), z = rng.range(-half + 1, half - 1);
    if (Math.abs(x) < AV + 0.6 || Math.abs(z) < AV + 0.6 || i % 3 === 0) continue; // keep the avenues clear
    b.at(x, 0, z, rng.range(0, 6.28));
    const k = rng.int(0, 6);
    if (horror) {
      if (k === 0) { b.box(P.stoneD, 0.5, 0.16, 0.36, 0, 0.08, 0); b.box(P.stone, 0.3, 0.12, 0.24, 0.3, 0.06, 0.2, 0, 0.6, 0); b.box(P.stoneD, 0.14, 0.08, 0.14, -0.3, 0.04, 0.26); }
      else if (k === 1) { for (let j = 0; j < 4; j++) b.cyl(P.accent, 0.035, 0.035, 0.14, 5, j * 0.13 - 0.2, 0.04, (j % 2) * 0.12, HP, j * 0.9, 0); }
      else if (k === 2) b.cyl(0x0c0a0c, rng.range(0.5, 1.1), rng.range(0.5, 1.1), 0.02, 9, 0, 0.012, 0);
      else if (k === 3) { b.cyl(P.metalD, 0.05, 0.05, rng.range(1.2, 2.6), 5, 0, 0.05, 0, HP, 0, 0); b.cyl(P.metalD, 0.08, 0.08, 0.12, 6, 0, 0.05, 0.4, HP); }
      else if (k === 4) { b.box(P.metal, 0.5, 0.1, 0.3, 0, 0.05, 0, 0, 0, 0.1); b.box(P.metalD, 0.1, 0.34, 0.1, 0.2, 0.16, 0, 0, 0, 0.5); if (rng.chance(0.5)) b.gbox(P.glow, 1.5, 0.06, 0.06, 0.06, -0.15, 0.13, 0); }
      else if (k === 5) { b.box(P.cloth1, 0.7, 0.02, 0.5, 0, 0.012, 0); b.box(P.cloth2, 0.2, 0.022, 0.5, 0.1, 0.013, 0); }
      else { b.cyl(P.metal, 0.14, 0.14, 0.2, 7, 0, 0.1, 0, HP * rng.int(0, 1)); b.cyl(P.accent, 0.145, 0.145, 0.05, 7, 0, 0.1, 0, 0); }
    } else {
      if (k === 0) { const c = [P.food1, P.cloth3, P.cloth2, P.accent][rng.int(0, 3)]; for (let j = 0; j < 3; j++) { const fx_ = (j - 1) * 0.2, fz = (j % 2) * 0.16; b.cyl(P.plant, 0.025, 0.025, 0.3, 4, fx_, 0.15, fz); b.ball(c, 0.09, 0, fx_, 0.33, fz); b.ball(P.glow, 0.04, 0, fx_, 0.37, fz); } }
      else if (k === 1) { b.ball(P.food1, 0.14, 0, 0, 0.13, 0); b.ball(P.food2, 0.12, 0, 0.26, 0.11, 0.1); b.cyl(P.plantD, 0.02, 0.02, 0.08, 4, 0, 0.28, 0); }
      else if (k === 2) { b.box(P.cloth2, 0.4, 0.02, 0.4, 0, 0.012, 0); b.box(P.cloth1, 0.4, 0.022, 0.07, 0, 0.013, 0.1); b.box(P.cloth1, 0.07, 0.022, 0.4, 0.1, 0.013, 0); }
      else if (k === 3) { for (let j = 0; j < 4; j++) b.cone(j % 2 ? P.plant : P.plantD, 0.05, 0.26, 4, (j - 1.5) * 0.09, 0.13, (j % 2) * 0.08, 0, 0, (j - 1.5) * 0.2); }
      else if (k === 4) { for (let j = 0; j < 5; j++) b.box(j % 2 ? P.wood : P.cloth3, 0.06, 0.04, 0.06, rng.range(-0.3, 0.3), 0.02, rng.range(-0.3, 0.3)); }
      else if (k === 5) b.cyl([P.food1, P.food2, P.food3][rng.int(0, 2)], rng.range(0.3, 0.6), rng.range(0.3, 0.6), 0.02, 9, 0, 0.012, 0);
      else { b.cyl(P.cloth2, 0.16, 0.12, 0.2, 8, 0, 0.1, 0); b.cyl(P.food2, 0.13, 0.13, 0.02, 8, 0, 0.2, 0); b.cyl(P.cloth1, 0.015, 0.015, 0.3, 4, 0.06, 0.3, 0, 0, 0, -0.3); }
    }
  }
  b.at();
  // distant fires beyond the walls (war layer)
  if (horror) for (let i = 0; i < 9; i++) { const side = i % 4, along = rng.range(-half, half), d = half + rng.range(7, 15); const fx_ = side === 0 ? along : side === 1 ? along : side === 2 ? d : -d, fz = side === 0 ? d : side === 1 ? -d : along; b.gbox(0xff5a1a, 2.4, 1.6, 0.5, 1.6, fx_, 0.3, fz); b.gbox(0xffc060, 2.6, 0.7, 0.3, 0.7, fx_, 0.5, fz); emitters.push({ kind: 'bigfire', x: fx_, y: 0.6, z: fz, rate: 14, acc: 0 }); }
  rimDecor(b, P, rng, arenaId, horror, half);
  const staticMesh = b.build();
  scene.add(staticMesh);

  // ---------- navigation grid ----------
  const N = half * 2;
  const blocked = new Uint8Array(N * N);
  const rebuildNav = () => {
    blocked.fill(0);
    for (const o of obstacles) {
      if (!o.alive) continue;
      const x0 = Math.max(0, Math.floor(o.x - o.hx - 0.9 + half)), x1 = Math.min(N - 1, Math.floor(o.x + o.hx + 0.9 + half));
      const z0 = Math.max(0, Math.floor(o.z - o.hz - 0.9 + half)), z1 = Math.min(N - 1, Math.floor(o.z + o.hz + 0.9 + half));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) blocked[z * N + x] = 1;
    }
  };
  rebuildNav();
  const queue = new Int32Array(N * N);
  const makeFlow = () => ({ dist: new Uint16Array(N * N).fill(65535) });
  const computeFlow = (flow, tx, tz) => {
    const d = flow.dist;
    d.fill(65535);
    let cx = Math.min(N - 1, Math.max(0, Math.floor(tx + half))), cz = Math.min(N - 1, Math.max(0, Math.floor(tz + half)));
    let head = 0, tail = 0;
    d[cz * N + cx] = 0; queue[tail++] = cz * N + cx;
    while (head < tail) {
      const c = queue[head++];
      const x = c % N, z = (c / N) | 0, nd = d[c] + 1;
      if (x > 0 && !blocked[c - 1] && d[c - 1] > nd) { d[c - 1] = nd; queue[tail++] = c - 1; }
      if (x < N - 1 && !blocked[c + 1] && d[c + 1] > nd) { d[c + 1] = nd; queue[tail++] = c + 1; }
      if (z > 0 && !blocked[c - N] && d[c - N] > nd) { d[c - N] = nd; queue[tail++] = c - N; }
      if (z < N - 1 && !blocked[c + N] && d[c + N] > nd) { d[c + N] = nd; queue[tail++] = c + N; }
    }
  };
  // Direction to move from (x,z) to approach the flow target. Returns false if unknown.
  const flowDir = (flow, x, z, out) => {
    const d = flow.dist;
    const cx = Math.min(N - 1, Math.max(0, Math.floor(x + half))), cz = Math.min(N - 1, Math.max(0, Math.floor(z + half)));
    let best = d[cz * N + cx], bx = 0, bz = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if (!i && !j) continue;
      const nx = cx + i, nz = cz + j;
      if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
      if (i && j && (blocked[cz * N + nx] || blocked[nz * N + cx])) continue;
      const v = d[nz * N + nx];
      if (v < best) { best = v; bx = i; bz = j; }
    }
    if (!bx && !bz) return false;
    const tx = cx + bx + 0.5 - half - x, tz = cz + bz + 0.5 - half - z;
    const l = Math.hypot(tx, tz) || 1;
    out.x = tx / l; out.z = tz / l;
    return true;
  };

  // ---------- collision ----------
  const collide = (e, r = e.radius) => {
    const lim = half - r;
    if (e.x > lim) e.x = lim; else if (e.x < -lim) e.x = -lim;
    if (e.z > lim) e.z = lim; else if (e.z < -lim) e.z = -lim;
    let hit = false;
    for (const o of obstacles) {
      if (!o.alive) continue;
      const dx = e.x - o.x, dz = e.z - o.z;
      const ax = Math.abs(dx) - o.hx, az = Math.abs(dz) - o.hz;
      if (ax > r || az > r) continue;
      if (ax <= 0 && az <= 0) { // centre inside
        if (ax > az) e.x = o.x + Math.sign(dx || 1) * (o.hx + r); else e.z = o.z + Math.sign(dz || 1) * (o.hz + r);
        hit = true;
      } else if (ax > 0 && az > 0) {
        const d = Math.hypot(ax, az);
        if (d < r) { const k = (r - d) / d; e.x += Math.sign(dx) * ax * k; e.z += Math.sign(dz) * az * k; hit = true; }
      } else if (ax > 0) { e.x = o.x + Math.sign(dx) * (o.hx + r); hit = true; }
      else { e.z = o.z + Math.sign(dz) * (o.hz + r); hit = true; }
    }
    return hit;
  };
  // Ray vs. shot-blocking obstacles. Returns distance (or maxT) and sets ray.ob.
  const ray = { ob: null };
  const rayHit = (x, z, dx, dz, maxT) => {
    let best = maxT; ray.ob = null;
    for (const o of obstacles) {
      if (!o.alive || o.h < 1.2) continue;
      let t0 = 0, t1 = best;
      if (Math.abs(dx) < 1e-8) { if (Math.abs(x - o.x) > o.hx) continue; }
      else { let a = (o.x - o.hx - x) / dx, c = (o.x + o.hx - x) / dx; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (Math.abs(dz) < 1e-8) { if (Math.abs(z - o.z) > o.hz) continue; }
      else { let a = (o.z - o.hz - z) / dz, c = (o.z + o.hz - z) / dz; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (t0 < best) { best = t0; ray.ob = o; }
    }
    return best;
  };
  const los = (x0, z0, x1, z1) => {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz);
    if (l < 0.01) return true;
    return rayHit(x0, z0, dx / l, dz / l, l) >= l - 0.01;
  };
  const edgePoint = (awayX, awayZ, minD = 15) => {
    for (let i = 0; i < 40; i++) {
      const side = (Math.random() * 4) | 0, along = rand(-half + 3, half - 3), d = half - rand(2.5, 6);
      const x = side === 0 ? along : side === 1 ? along : side === 2 ? d : -d;
      const z = side === 0 ? d : side === 1 ? -d : along;
      if (Math.hypot(x - awayX, z - awayZ) < minD) continue;
      const cx = Math.floor(x + half), cz = Math.floor(z + half);
      if (blocked[cz * N + cx]) continue;
      return { x, z };
    }
    return { x: -awayX * 0.5, z: half - 4 };
  };
  // A point near (but not on top of) the player to bring hostiles in.
  const spawnPoint = (px, pz, rMin = 17, rMax = 27) => {
    for (let i = 0; i < 50; i++) {
      const a = rand(6.283), d = rand(rMin, rMax);
      const x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
      if (Math.abs(x) > half - 3 || Math.abs(z) > half - 3) continue;
      if (blocked[Math.floor(z + half) * N + Math.floor(x + half)]) continue;
      return { x, z };
    }
    return edgePoint(px, pz, 12);
  };
  const freePoint = (cx, cz, rMin, rMax) => {
    for (let i = 0; i < 40; i++) {
      const a = rand(6.283), d = rand(rMin, rMax);
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (Math.abs(x) > half - 2 || Math.abs(z) > half - 2) continue;
      if (blocked[Math.floor(z + half) * N + Math.floor(x + half)]) continue;
      return { x, z };
    }
    return { x: cx, z: cz };
  };

  // ---------- per-frame ----------
  const anchor = new THREE.Vector3(1e9, 0, 0);
  let time = 0, wacc = 0, amb = 0;
  const weather = T.weather;
  const update = (dt, focus, fx) => {
    time += dt;
    if (water) water.material.uniforms.time.value = time;
    if (centerpiece && Math.abs(focus.x - cpos[0]) < 40 && Math.abs(focus.z - cpos[1]) < 40) centerpiece.update(dt, time, fx, cpos[0], cpos[1]);
    if (Math.abs(focus.x - anchor.x) > 7 || Math.abs(focus.z - anchor.z) > 7) {
      anchor.set(Math.round(focus.x / 2) * 2, 0, Math.round(focus.z / 2) * 2);
      lights.sun.target.position.copy(anchor);
      lights.sun.position.copy(anchor).addScaledVector(lights.sun.userData.dir, 70);
      lights.sun.target.updateMatrixWorld();
    }
    for (const e of emitters) {
      if (Math.abs(e.x - focus.x) > 42 || Math.abs(e.z - focus.z) > 42) continue;
      e.acc += e.rate * dt;
      while (e.acc > 1) {
        e.acc -= 1;
        if (e.kind === 'bigfire') { fx.fire(e.x + rand(-0.8, 0.8), e.y, e.z + rand(-0.8, 0.8), 1, 1.3); if (Math.random() < 0.3) fx.smoke(e.x, e.y + 2, e.z, 1, 1.4); }
        else if (e.kind === 'fire') fx.fire(e.x, e.y, e.z, 1, 0.45);
        else if (e.kind === 'steam') fx.lit.spawn(e.x + rand(-0.3, 0.3), e.y, e.z + rand(-0.3, 0.3), rand(-0.3, 0.3), rand(1, 1.8), rand(-0.3, 0.3), rand(1, 1.8), 0.3, 0.9, 0xf4f2ea, 0xf4f2ea, -0.2, 0.8);
        else fx.smoke(e.x, e.y, e.z, 1, 0.7);
      }
    }
    const rates = { petals: 12, rain: 110, snow: 34, embers: 18, ash: 14, confetti: 14, motes: 9, steam: 4 };
    wacc += (rates[weather] || 0) * dt;
    while (wacc > 1) {
      wacc -= 1;
      const x = focus.x + rand(-26, 26), z = focus.z + rand(-26, 26);
      switch (weather) {
        case 'petals': fx.lit.spawn(x, 9, z, rand(0.5, 1.5), -rand(1.4, 2.2), rand(-0.6, 0.6), 5, 0.1, 0.1, 0xffc4d6, 0xffe0ea, 0, 0); break;
        case 'confetti': fx.lit.spawn(x, 9, z, rand(-0.6, 0.6), -rand(1.6, 2.6), rand(-0.6, 0.6), 4.4, 0.1, 0.1, [0xe0527a, 0xf2c14e, 0x4fb3bf, 0xfaf3e4][(Math.random() * 4) | 0], undefined, 0, 0); break;
        case 'snow': fx.lit.spawn(x, 10, z, rand(-0.8, 0.2), -rand(1.8, 2.8), rand(-0.4, 0.4), 4.6, 0.09, 0.09, 0xffffff, 0xffffff, 0, 0); break;
        case 'ash': fx.lit.spawn(x, 9, z, rand(-0.6, 0.6), -rand(1.0, 1.8), rand(-0.6, 0.6), 6, 0.07, 0.07, 0x8a8890, 0x55535a, 0, 0); break;
        case 'rain': fx.glow.spawn(x, 11, z, -2, -rand(24, 30), 1, 0.42, 0.06, 0.06, horror ? 0x5fa890 : 0xbfe8ff, undefined, 0, 0, 0, 0.9); break;
        case 'embers': fx.glow.spawn(x, 0.2, z, rand(-0.8, 0.8), rand(1.2, 3), rand(-0.8, 0.8), rand(1.5, 3), 0.08, 0.03, 0xffb030, 0xff4a10, -0.4, 0, 0, 1.8); break;
        case 'motes': fx.glow.spawn(x, rand(0.5, 4), z, rand(-0.4, 0.4), rand(0.1, 0.5), rand(-0.4, 0.4), rand(2, 4), 0.06, 0.02, 0xffe9a0, 0xffc060, 0, 0, 0, 1.2); break;
        case 'steam': fx.lit.spawn(x, 0.2, z, rand(-0.2, 0.2), rand(0.8, 1.4), rand(-0.2, 0.2), rand(1.5, 2.5), 0.3, 1.0, T.smoke, T.smoke, -0.1, 0.5); break;
      }
    }
    // second ambient layer: butterflies and bubbles in the illusion; embers and ground smoke beneath it
    amb += (horror ? 9 : 6) * dt;
    while (amb > 1) {
      amb -= 1;
      const x = focus.x + rand(-24, 24), z = focus.z + rand(-24, 24);
      if (horror) {
        if (Math.random() < 0.6) fx.glow.spawn(x, 0.2, z, rand(-0.6, 0.6), rand(0.8, 2.2), rand(-0.6, 0.6), rand(1.5, 3.5), 0.07, 0.02, 0xffb030, 0xff3a10, -0.3, 0, 0, 1.8);
        else fx.lit.spawn(x, 0.25, z, rand(-0.9, -0.3), rand(0.05, 0.2), rand(-0.3, 0.3), rand(3, 5), 0.5, 1.1, 0x1c1a20, 0x0e0d10, 0, 0.1);
      } else if (Math.random() < 0.5) {
        const c = [0xffd84a, 0xff9ad0, 0x9ae8ff, 0xffffff][(Math.random() * 4) | 0];
        fx.lit.spawn(x, rand(0.8, 2.6), z, rand(-1.2, 1.2), rand(-0.2, 0.5), rand(-1.2, 1.2), rand(2.5, 4.5), 0.11, 0.11, c, c, 0, 0.3);
      } else fx.glow.spawn(x, 0.3, z, rand(-0.2, 0.2), rand(0.5, 1.1), rand(-0.2, 0.2), rand(2, 3.5), 0.14, 0.05, 0xffffff, [0xbfefff, 0xffd0e8][(Math.random() * 2) | 0], -0.1, 0.2, 0, 1.1);
    }
  };

  const look = { ...LOOKS[Theme.name], ...(T.look || {}) };
  return {
    arena: A, theme: T, pal: P, half, obstacles, lights, look, horror,
    collide, rayHit, ray, los, edgePoint, freePoint, spawnPoint, center: cpos, makeFlow, computeFlow, flowDir, rebuildNav, update,
    removeObstacle(o) { o.alive = false; if (o.mesh) { o.mesh.traverse((m) => m.geometry && m.geometry.dispose()); scene.remove(o.mesh); } rebuildNav(); },
    addObstacle(o) { obstacles.push(o); rebuildNav(); return o; },
    dispose() { for (const d of disposables) d.dispose(); },
  };
}
