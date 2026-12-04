// @ts-check
// Shaped particles: small flat silhouettes that always face the camera.
// Two renderers share one spawn call:
//   pixel sheet (default): every kind is a 12x12 pixel sprite in four crisp frames (pop, hold, hold, dither out), drawn
//     from one atlas with nearest sampling, a baked one-pixel outline, a shaded rim and a highlight. Sizes snap to whole
//     art pixels and frames step, so effects sit on the same grid as the models.
//   polygons (fallback): one instanced mesh per outline, used when the sheet cannot be built or `usePix` is off.
import * as THREE from 'three';
import { TAU } from '../core/util.js';

const poly = (pts, hole) => {
  const sh = new THREE.Shape(); pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]))); sh.closePath();
  if (hole) { const h = new THREE.Path(); hole.forEach((p, i) => (i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1]))); h.closePath(); sh.holes.push(h); }
  const g = new THREE.ShapeGeometry(sh); g.userData.pts = pts; g.userData.hole = hole || null;
  return g;
};
const radial = (n, f, rot = 0) => { const a = []; for (let i = 0; i < n; i++) { const t = (i / n) * TAU + rot; const r = f(i, t); a.push([Math.cos(t) * r, Math.sin(t) * r]); } return a; };

// Every outline fits roughly in a unit circle. Kept low-poly on purpose: at game size these are a handful of pixels.
const SHAPES = {
  puff: () => poly(radial(20, (i, t) => 0.74 + 0.26 * Math.abs(Math.cos(t * 2.5)))), // a scalloped cloud
  spark: () => poly(radial(8, (i) => (i % 2 ? 0.16 : 1))), // four-point glint
  sliver: () => poly([[-1, 0], [0, 0.12], [1, 0], [0, -0.12]]), // a hot streak
  shard: () => poly([[-0.7, -0.6], [0.9, -0.3], [-0.1, 0.95]]), // broken glass / plate
  crumb: () => poly([[-0.8, -0.3], [-0.2, -0.8], [0.7, -0.5], [0.9, 0.3], [0.1, 0.8], [-0.7, 0.5]]),
  drip: () => poly([[0, 1], [0.34, 0.2], [0.52, -0.3], [0.36, -0.74], [0, -0.92], [-0.36, -0.74], [-0.52, -0.3], [-0.34, 0.2]]), // teardrop
  star: () => poly(radial(10, (i) => (i % 2 ? 0.42 : 1), Math.PI / 2)),
  ring: () => poly(radial(14, () => 1), radial(14, () => 0.66).reverse()),
  leaf: () => poly([[-1, 0], [-0.4, 0.42], [0.4, 0.4], [1, 0], [0.4, -0.4], [-0.4, -0.42]]),
  ember: () => poly([[0, 1], [0.5, 0], [0, -0.7], [-0.5, 0]]), // a kite that tumbles
  bubble: () => poly(radial(14, () => 1), radial(14, () => 0.78).reverse()),
  heart: () => poly([[0, -0.9], [0.9, 0.05], [0.84, 0.6], [0.46, 0.86], [0, 0.5], [-0.46, 0.86], [-0.84, 0.6], [-0.9, 0.05]]),
  note: () => poly([[-0.5, -0.9], [0.05, -0.9], [0.3, -0.6], [0.14, -0.3], [0.14, 0.9], [0.8, 0.6], [0.8, 0.25], [0.3, 0.5], [-0.06, 0.34], [-0.06, -0.36], [-0.5, -0.36], [-0.74, -0.62]]),
  flake: () => poly(radial(12, (i) => (i % 2 ? 0.3 : 1))), // six-armed snowflake / salt crystal
  zap: () => poly([[-0.3, 1], [0.5, 1], [0.05, 0.2], [0.6, 0.2], [-0.4, -1], [-0.1, -0.1], [-0.6, -0.1]]),
  plus: () => poly([[-0.25, 1], [0.25, 1], [0.25, 0.25], [1, 0.25], [1, -0.25], [0.25, -0.25], [0.25, -1], [-0.25, -1], [-0.25, -0.25], [-1, -0.25], [-1, 0.25], [-0.25, 0.25]]),
  drop: () => poly(radial(10, () => 1)), // a plain round dot (seeds, pips, peppercorns)
  chevron: () => poly([[-1, -0.5], [0, 0.4], [1, -0.5], [1, 0], [0, 0.9], [-1, 0]]),
  bone: () => poly([[-1, 0.3], [-0.7, 0.5], [-0.5, 0.2], [0.5, 0.2], [0.7, 0.5], [1, 0.3], [0.86, 0], [1, -0.3], [0.7, -0.5], [0.5, -0.2], [-0.5, -0.2], [-0.7, -0.5], [-1, -0.3], [-0.86, 0]]),
  honey_drip: () => poly([[0, 1], [0.16, 0.42], [0.48, -0.15], [0.58, -0.52], [0.34, -0.88], [0, -1], [-0.34, -0.88], [-0.58, -0.52], [-0.48, -0.15], [-0.16, 0.42]]),
  hex: () => poly(radial(6, () => 0.96, Math.PI / 6), radial(6, () => 0.46, Math.PI / 6).reverse()),
  crescent: () => {
    const a = [];
    for (let i = 0; i <= 10; i++) { const t = -1.25 + (i / 10) * 2.5; a.push([Math.cos(t) * 0.98, Math.sin(t) * 0.98]); }
    for (let i = 10; i >= 0; i--) { const t = -1.1 + (i / 10) * 2.2; a.push([Math.cos(t) * 0.56 + 0.24, Math.sin(t) * 0.52]); }
    return poly(a);
  },
  seed: () => poly([[0, 0.95], [0.36, 0.15], [0.42, -0.45], [0, -0.88], [-0.42, -0.45], [-0.36, 0.15]]),
  noodle: () => poly([[-0.95, 0.24], [-0.35, 0.54], [0.35, -0.06], [0.95, 0.26], [0.95, -0.24], [0.35, -0.54], [-0.35, 0.06], [-0.95, -0.26]]),
  pin: () => poly([[-0.98, 0], [-0.55, 0.22], [0.45, 0.2], [0.98, 0], [0.45, -0.2], [-0.55, -0.22]]),
  swirl: () => poly([[-0.2, 0.94], [0.56, 0.78], [0.94, 0.15], [0.68, -0.58], [-0.05, -0.9], [-0.74, -0.52], [-0.86, 0.18], [-0.38, 0.46], [-0.3, 0.04], [-0.02, -0.34], [0.36, -0.15], [0.32, 0.28], [-0.15, 0.42]]),
  flame_lick: () => poly([[0, 0.98], [0.32, 0.45], [0.58, -0.05], [0.42, -0.68], [0, -0.92], [-0.46, -0.62], [-0.54, -0.05], [-0.18, 0.35], [-0.28, 0.72]]),
  crown: () => poly([[-0.82, -0.85], [-0.96, 0.28], [-0.56, -0.18], [-0.46, 0.78], [-0.16, -0.08], [0, 0.98], [0.16, -0.08], [0.46, 0.78], [0.56, -0.18], [0.96, 0.28], [0.82, -0.85], [0, -0.62]]),
  petal: () => poly([[0, 0.98], [0.44, 0.46], [0.52, -0.18], [0, -0.95], [-0.52, -0.18], [-0.44, 0.46]]),
  diamond: () => poly([[0, 1], [0.62, 0], [0, -1], [-0.62, 0]], [[0, 0.42], [0.24, 0], [0, -0.42], [-0.24, 0]].reverse()),
  spiral: () => poly([[0, 0.96], [0.68, 0.72], [0.96, 0], [0.58, -0.74], [-0.18, -0.92], [-0.82, -0.46], [-0.78, 0.32], [-0.24, 0.56], [-0.36, 0.08], [-0.06, -0.42], [0.42, -0.22], [0.44, 0.34], [-0.04, 0.52]]),
};
const CAP = { puff: 280, spark: 180, sliver: 180, drop: 140, crumb: 150, star: 140, shard: 120, honey_drip: 160, crescent: 120, seed: 110, pin: 140, swirl: 120, flame_lick: 140, crown: 110, petal: 120, diamond: 120, spiral: 110 };

// Hand-drawn sprites that exist only on the pixel sheet. '#' body, '+' shade, 'o' highlight; the outline is added.
const BITMAPS = {
  zzz: ['............', '.....#####..', '........#...', '.......#....', '......#.....', '.....#####..', '............', '.####.......', '...#........', '..#.........', '.####.......', '............'],
  cup: ['............', '...o..o.....', '....o..o....', '............', '.########...', '.#oo####+##.', '.#o#####+.#.', '.#######+##.', '..######+...', '...####+....', '.+++++++++..', '............'],
  crack: ['............', '.....#......', '....#.......', '....##......', '.....#..#...', '..#..##.#...', '...#..##....', '....###.....', '.....#.#....', '....#...#...', '...#........', '............'],
  plaster: ['............', '..#......#..', '.###....###.', '..###..###..', '...######...', '....#oo#....', '....#oo#....', '...######...', '..###..###..', '.###....###.', '..#......#..', '............'],
};
const PX = 16, FR = 4;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const KINDS = [...Object.keys(SHAPES), ...Object.keys(BITMAPS), 'halo'];
const ROW = {}; KINDS.forEach((k, i) => (ROW[k] = i));
const NO_OUTLINE = { halo: 1, zzz: 0, crack: 1, puff: 1 };
const GLOSSY = new Set(['honey_drip', 'drip', 'bubble', 'drop', 'heart', 'star', 'spark', 'diamond', 'crown', 'hex', 'flame_lick', 'zap', 'petal']);
const FLICKER = new Set(['spark', 'star', 'zap', 'flame_lick', 'diamond', 'sliver']);
const EXPAND = new Set(['ring', 'bubble', 'hex', 'puff', 'crown']);

// Smoke and dust: a solid cloud in three tones lit from above (6 light, 7 body, 8 warm underside, 9 soft side rim), with no dark
// outline. It never dithers out: its last frame is a smaller, dimmer solid cloud. Each lobe is
// [x, y, radius] in sheet pixels (row 0 = bottom); one list per frame (pop, hold, billow, thinning).
const PUFF_LOBES = [
  [[8, 8, 4.3], [6.2, 9.4, 2.6]],
  [[6.2, 8.6, 4.1], [10.4, 7.4, 3.9], [8.6, 11.2, 3.3], [4.6, 5.6, 2.3]],
  [[5.8, 9, 4.3], [10.8, 7.2, 4.1], [8.8, 11.8, 3.3], [4.2, 5.2, 2.5], [12.2, 11, 2.1]],
  [[8, 8.4, 3.1], [5.2, 7.2, 2], [10.8, 9.4, 1.8]],
];
function puffCell(g, frame) {
  const L = PUFF_LOBES[frame];
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
    for (const l of L) if (Math.hypot(x + 0.5 - l[0], y + 0.5 - l[1]) < l[2]) { g[x + y * PX] = 7; break; }
  }
  // one light band along the top of the whole cloud and one shade band along its underside: lobes are not shaded one by one
  // (that mottled a pile of clouds); the soft rim is the body pixel beside open air
  const at = (x, y) => (x < 0 || y < 0 || x >= PX || y >= PX ? 0 : g[x + y * PX]);
  const o = g.slice(), deep = frame === 3 ? 1 : 2;
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
    if (!g[x + y * PX]) continue;
    if (!at(x, y + 1) || (deep > 1 && !at(x, y + 2) && at(x - 1, y + 1) && at(x + 1, y + 1))) o[x + y * PX] = 6;
    else if (!at(x, y - 1) || (deep > 1 && !at(x, y - 2))) o[x + y * PX] = 8;
    else if (!at(x + 1, y) || !at(x - 1, y)) o[x + y * PX] = 9;
  }
  if (frame === 3) for (let i = 0; i < o.length; i++) o[i] = o[i] === 6 ? 7 : o[i] === 7 ? 9 : o[i]; // thinning out: every tone a step down
  g.set(o);
}
// sheet values of the cloud tones: [colour multiplier, added white, warm underside amount (blue below half; above half is the outline flag)]
const PUFF_TONE = { 6: [255, 34, 0], 7: [200, 0, 0], 8: [120, 0, 112], 9: [168, 0, 30] };

const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

// One cell: returns a PX*PX array of 0 empty, 1 mid body, 2 deep shade, 3 bevel highlight, 4 hot specular glint, 5 inner light (row 0 = bottom).
function cell(kind, geos, frame) {
  const g = new Uint8Array(PX * PX);
  const sc = frame === 0 ? 0.72 : frame === 2 ? (EXPAND.has(kind) ? 1.07 : FLICKER.has(kind) ? 0.92 : 1.0) : frame === 3 ? 0.92 : 1;
  if (kind === 'halo') { // layered radial glow: hot white core, inner cushion, two dithered corona bands
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
      const d = Math.hypot(x + 0.5 - PX / 2, y + 0.5 - PX / 2) / (PX / 2) / sc, b = BAYER[(x & 3) + (y & 3) * 4];
      g[x + y * PX] = d < 0.24 ? 4 : d < 0.44 ? 3 : d < 0.72 ? (b < 11 ? 1 : 0) : d < 1 ? (b < 5 ? 2 : 0) : 0;
    }
  } else if (kind === 'puff') { puffCell(g, frame); return g;
  } else if (BITMAPS[kind]) {
    const B = BITMAPS[kind], N = B.length, half = (N - 1) * 0.5;
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
      const sx = Math.round((((x + 0.5) / PX - 0.5) / sc) * N + half), sy = Math.round((((y + 0.5) / PX - 0.5) / sc) * N + half);
      if (sx < 0 || sy < 0 || sx >= N || sy >= N) continue;
      const ch = B[N - 1 - sy][sx]; g[x + y * PX] = ch === '#' ? 1 : ch === '+' ? 2 : ch === 'o' ? 4 : 0;
    }
  } else {
    const ud = geos[kind].userData;
    const sx = frame === 2 && !EXPAND.has(kind) && !FLICKER.has(kind) ? 1.07 : 1;
    const sy = frame === 2 && !EXPAND.has(kind) && !FLICKER.has(kind) ? 0.93 : 1;
    const rot = frame === 2 && FLICKER.has(kind) ? 0.22 : 0, cs = Math.cos(rot), sn = Math.sin(rot);
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
      const ux = ((((x + 0.5) / PX) * 2 - 1) * 1.18) / (sc * sx), uy = ((((y + 0.5) / PX) * 2 - 1) * 1.18) / (sc * sy);
      const px = ux * cs - uy * sn, py = ux * sn + uy * cs;
      const holeSc = frame === 2 && EXPAND.has(kind) ? 0.88 : 1;
      if (inPoly(ud.pts, px, py) && !(ud.hole && inPoly(ud.hole, px * holeSc, py * holeSc))) g[x + y * PX] = 1;
    }
    const at = (x, y) => (x < 0 || y < 0 || x >= PX || y >= PX ? 0 : g[x + y * PX]);
    const o = g.slice(); // 2-step pixel bevel: upper-left light source, inner cushion, deep lower-right rim, plus glossy specular glint
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
      if (!g[x + y * PX]) continue;
      if (!at(x + 1, y) || !at(x, y - 1)) o[x + y * PX] = 2;
      else if (!at(x - 1, y) || !at(x, y + 1)) o[x + y * PX] = !at(x - 1, y) && !at(x, y + 1) ? 4 : 3;
      else if (!at(x - 2, y) && !at(x, y + 2)) o[x + y * PX] = 5;
    }
    if (frame === 0) {
      for (let y = 6; y <= 9; y++) for (let x = 6; x <= 9; x++) if (o[x + y * PX] && Math.hypot(x - 7.3, y - 8.2) < 2.1) o[x + y * PX] = 4;
    } else if (GLOSSY.has(kind) && frame < 3) {
      const gx = frame === 2 ? 6 : 5, gy = frame === 2 ? 10 : 9;
      for (let dy = 0; dy <= 1; dy++) for (let dx = 0; dx <= 1; dx++) {
        const xx = gx + dx, yy = gy + dy;
        if (at(xx, yy) && at(xx + 1, yy) && at(xx, yy - 1)) o[xx + yy * PX] = dx === 0 && dy === 1 ? 4 : 3;
      }
    }
    g.set(o);
  }
  if (frame === 3) for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) if (BAYER[(x & 3) + (y & 3) * 4] < 7) g[x + y * PX] = 0; // dither out
  return g;
}

function buildAtlas(geos) {
  const W = PX * FR, H = PX * KINDS.length, data = new Uint8Array(W * H * 4);
  KINDS.forEach((kind, row) => {
    for (let f = 0; f < FR; f++) {
      const g = cell(kind, geos, f), outline = !NO_OUTLINE[kind];
      for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
        const v = g[x + y * PX], o = ((row * PX + y) * W + f * PX + x) * 4;
        if (v >= 6) { const T = PUFF_TONE[v]; data[o] = T[0]; data[o + 1] = T[1]; data[o + 2] = T[2]; data[o + 3] = 255; }
        else if (v) {
          data[o] = v === 2 ? 148 : v === 1 ? 242 : 255;
          data[o + 1] = v === 4 ? 225 : v === 3 ? 118 : v === 5 ? 54 : 0;
          data[o + 2] = 0; data[o + 3] = 255;
        } else if (outline) { const n = (xx, yy) => xx >= 0 && yy >= 0 && xx < PX && yy < PX && g[xx + yy * PX]; if (n(x + 1, y) || n(x - 1, y) || n(x, y + 1) || n(x, y - 1)) { data[o] = 70; data[o + 2] = 255; data[o + 3] = 255; } }
      }
    }
  });
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

const PIX_VERT = `
attribute vec2 aCell;
uniform vec2 uGrid;
uniform vec2 uAreaRows;
varying vec2 vUv;
varying vec3 vCol;
varying vec3 vKeep;
void main() {
  vUv = (uv + aCell) / uGrid;
  vKeep.z = (abs(aCell.y - uAreaRows.x) < 0.5 || abs(aCell.y - uAreaRows.y) < 0.5) ? 1.0 : 0.0;
  vCol = vec3(1.0);
  #ifdef USE_INSTANCING_COLOR
  vCol = instanceColor;
  #endif
  vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * p;
  vKeep.xy = gl_Position.xy / gl_Position.w;
}`;
const PIX_FRAG = `
uniform sampler2D map;
uniform vec3 uOutline;
uniform vec3 uWarm;
uniform vec4 uKeep;
varying vec2 vUv;
varying vec3 vCol;
varying vec3 vKeep;
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a < 0.5) discard;
  if (vKeep.z > 0.5 && uKeep.z > 0.0) { vec2 d = (vKeep.xy - uKeep.xy) / uKeep.zw; if (dot(d, d) < 1.0) discard; }
  vec3 c = vCol * t.r + vec3(t.g) * 0.72;
  if (t.b > 0.5) c = mix(vCol * 0.32, uOutline, 0.58);
  else c += uWarm * (t.b * 2.0);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

// Market colours for anything an effect is asked to draw: soot becomes steam, cold grey warms up, nothing is blood red.
export function cozyCol(c) {
  if (typeof c !== 'number') return c;
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx < 78 && mx - mn < 26) return 0xf6ead8;
  if (r > 228 && g < 72 && b < 72) return 0xff8ab0;
  if (b > r + 10 && mx - mn < 60 && mx < 180) return (b << 16) | (g << 8) | r;
  return c;
}
const COZY_KIND = { shard: 'crumb', ember: 'flame_lick' };
// War smoke asked for in soot black is lifted to a dark grey, so the cloud's three tones show and it reads as smoke, not a hole.
function smokeLift(c) {
  if (typeof c !== 'number') return c;
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  if (Math.max(r, g, b) >= 88) return c;
  return ((64 + r * 0.6) << 16) | ((64 + g * 0.6) << 8) | ((64 + b * 0.6) | 0);
}
const PUFF_ROW = ROW.puff, NEAR_R2 = 3.4 * 3.4, NEAR_MAX = 4, NEAR_S = 0.72;

class Layer {
  constructor(scene, geo, max, mat) {
    this.max = max; this.n = 0;
    const f = (k = 1) => new Float32Array(max * k);
    this.p = f(3); this.v = f(3); this.life = f(); this.maxLife = f(); this.s0 = f(); this.s1 = f(); this.c0 = f(3); this.c1 = f(3);
    this.grav = f(); this.drag = f(); this.rot = f(); this.rotV = f(); this.flag = new Uint8Array(max); // 1 bounce, 2 lie along velocity
    const m = (this.mesh = new THREE.InstancedMesh(geo, mat || new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide }), max));
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); /** @type {THREE.InstancedBufferAttribute} */ (m.instanceColor).setUsage(THREE.DynamicDrawUsage);
    /** @type {Uint8Array} */ this.row = /** @type {any} */ (null); // frame rows: only the pixel sheet's layer (Sprites.P) has them
    m.frustumCulled = false; m.count = 0; m.layers.set(1); scene.add(m);
  }
}

const _k = new THREE.Vector3();
const _c = new THREE.Color(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3();
/** @type {Record<string, THREE.BufferGeometry> | null} */ let _sharedGeos = null;
/** @type {THREE.Texture | null} */ let _sharedAtlas = null;
/** @type {THREE.MeshBasicMaterial | null} */ let _sharedPolyMat = null;
/** @type {THREE.BufferGeometry | null} */ let _sharedQuadGeo = null;
const upRange = (attr, count) => { attr.clearUpdateRanges(); attr.addUpdateRange(0, count); attr.needsUpdate = true; };

export class Sprites {
  constructor(scene, horror) {
    this.scene = scene; this.horror = !!horror; this.L = {}; this.n = 0; this.ok = true;
    this.usePix = true; this.pix = false; this.texel = 0; this.stills = [];
    // Clouds are rationed around `focus` (the player's frame; Fx.keepClear sets it) so it is never hidden behind its own smoke
    // and dust: at most NEAR_MAX live there at once, none larger than NEAR_S. nearN is this frame's count.
    /** @type {{ x: number, z: number } | null} */ this.focus = null; this.nearN = 0; this._nn = 0;
    /** @type {THREE.Vector4 | null} */ this.keep = null; // the shader's kept-clear oval (centre and half-sizes on screen); set with the sheet below
    // the pixel sheet (set below; readers test this.pix first)
    /** @type {Layer} */ this.P = /** @type {any} */ (undefined);
    /** @type {THREE.InstancedBufferAttribute} */ this.cellAttr = /** @type {any} */ (undefined);
    /** @type {THREE.Texture} */ this.atlas = /** @type {any} */ (undefined);
    try {
      if (!_sharedGeos) { _sharedGeos = {}; for (const k in SHAPES) _sharedGeos[k] = SHAPES[k](); }
    } catch (e) { this.ok = false; this.L = {}; }
    try { // the pixel sheet: one atlas, one draw call
      if (!this.ok) throw 0;
      if (!_sharedQuadGeo) _sharedQuadGeo = new THREE.PlaneGeometry(2, 2);
      const MAXP = 3800, geo = _sharedQuadGeo.clone();
      this.cellAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 2), 2); this.cellAttr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aCell', this.cellAttr);
      if (!_sharedAtlas) _sharedAtlas = buildAtlas(_sharedGeos);
      this.atlas = _sharedAtlas;
      const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: this.atlas }, uGrid: { value: new THREE.Vector2(FR, KINDS.length) }, uOutline: { value: new THREE.Color(horror ? 0x08080c : 0x6a3a4a) }, uWarm: { value: horror ? new THREE.Vector3(0.26, 0.09, 0.02) : new THREE.Vector3(0.1, 0.03, 0.05) }, uAreaRows: { value: new THREE.Vector2(ROW.puff, ROW.halo) }, uKeep: { value: (this.keep = new THREE.Vector4(0, 0, 0, 1)) } }, vertexShader: PIX_VERT, fragmentShader: PIX_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false });
      mat.customProgramCacheKey = () => 'hp-pix-sprites';
      this.P = new Layer(scene, geo, MAXP, mat); this.P.row = new Uint8Array(MAXP); this.P.mesh.renderOrder = 4;
      this.pix = true;
    } catch (e) { this.pix = false; }
  }
  // opts: spin (rad/s, default random), k (brightness), bounce, along (stretch along its travel), rot (start angle), keep (no market remap)
  spawn(kind, x, y, z, vx, vy, vz, life, s0, s1, c0, c1, grav = 0, drag = 0, o) {
    if (!this.horror && !(o && o.keep)) { kind = COZY_KIND[kind] || kind; c0 = cozyCol(c0); if (c1 !== undefined && c1 !== null) c1 = cozyCol(c1); }
    const pix = this.pix && this.usePix && ROW[kind] !== undefined;
    if (kind === 'puff') {
      const F = this.focus;
      if (F) { const dx = x - F.x, dz = z - F.z; if (dx * dx + dz * dz < NEAR_R2) { if (this.nearN >= NEAR_MAX) return true; this.nearN++; if (s1 > NEAR_S) s1 = NEAR_S; if (s0 > NEAR_S * 0.7) s0 = NEAR_S * 0.7; } }
      if (this.horror) { c0 = smokeLift(c0); if (c1 !== undefined && c1 !== null) c1 = smokeLift(c1); }
    }
    if (!pix && !this.L[kind] && _sharedGeos && _sharedGeos[kind]) {
      if (!_sharedPolyMat) _sharedPolyMat = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
      this.L[kind] = new Layer(this.scene, _sharedGeos[kind], CAP[kind] || 80, _sharedPolyMat);
    }
    const L = pix ? this.P : this.L[kind]; if (!L || L.n >= L.max) return false;
    const i = L.n++, i3 = i * 3, k = (o && o.k) || (this.horror ? 1.9 : 1.18);
    L.p[i3] = x; L.p[i3 + 1] = y; L.p[i3 + 2] = z; L.v[i3] = vx; L.v[i3 + 1] = vy; L.v[i3 + 2] = vz;
    L.life[i] = life; L.maxLife[i] = life; L.s0[i] = s0; L.s1[i] = s1;
    _c.set(c0); L.c0[i3] = _c.r * k; L.c0[i3 + 1] = _c.g * k; L.c0[i3 + 2] = _c.b * k;
    _c.set(c1 ?? c0); L.c1[i3] = _c.r * k; L.c1[i3 + 1] = _c.g * k; L.c1[i3 + 2] = _c.b * k;
    L.grav[i] = grav; L.drag[i] = drag; L.rot[i] = o && o.rot !== undefined ? o.rot : Math.random() * TAU;
    L.rotV[i] = o && o.spin !== undefined ? o.spin : (Math.random() - 0.5) * (this.horror ? 9 : 4);
    L.flag[i] = (o && o.bounce ? 1 : 0) | (o && o.along ? 2 : 0);
    if (pix) L.row[i] = ROW[kind];
    if (pix && kind === 'puff') { L.rot[i] = 0; L.rotV[i] = 0; if (Math.random() < 0.5) L.flag[i] |= 4; } /* a cloud is lit from above: it never turns, half of them are mirrored */
    return true;
  }
  // A sprite drawn for this frame only, at a fixed frame of its sheet: marks that ride on a moving thing.
  // `lift` moves it toward the camera so it sits on the surface instead of inside the body.
  still(kind, x, y, z, s, color, frame = 1, lift = 0) { if (this.pix && this.usePix && ROW[kind] !== undefined && this.stills.length < 1600) this.stills.push(ROW[kind], x, y, z, s, color, frame, lift); }
  _snap(s) { const q = this.texel * 6; return q > 0 ? Math.max(1, Math.round(s / q)) * q : s; } // whole art pixels per sprite pixel
  _step(L, dt, pix) {
    const { p, v, life, maxLife, s0, s1, c0, c1, grav, drag, rot, rotV, flag } = L, m = L.mesh.instanceMatrix.array, col = /** @type {THREE.InstancedBufferAttribute} */ (L.mesh.instanceColor).array, row = L.row, cell = /** @type {Float32Array} */ (pix ? this.cellAttr.array : null);
    const F = this.focus;
    let i = 0;
    while (i < L.n) {
      life[i] -= dt;
      if (life[i] <= 0) {
        const j = --L.n;
        if (i !== j) { const a = i * 3, b = j * 3; for (let q = 0; q < 3; q++) { p[a + q] = p[b + q]; v[a + q] = v[b + q]; c0[a + q] = c0[b + q]; c1[a + q] = c1[b + q]; }
          life[i] = life[j]; maxLife[i] = maxLife[j]; s0[i] = s0[j]; s1[i] = s1[j]; grav[i] = grav[j]; drag[i] = drag[j]; rot[i] = rot[j]; rotV[i] = rotV[j]; flag[i] = flag[j]; if (row) row[i] = row[j]; }
        continue;
      }
      const i3 = i * 3;
      v[i3 + 1] -= grav[i] * dt;
      if (drag[i]) { const d = Math.max(0, 1 - drag[i] * dt); v[i3] *= d; v[i3 + 1] *= d; v[i3 + 2] *= d; }
      p[i3] += v[i3] * dt; p[i3 + 1] += v[i3 + 1] * dt; p[i3 + 2] += v[i3 + 2] * dt;
      if ((flag[i] & 1) && p[i3 + 1] < 0.1) { p[i3 + 1] = 0.1; v[i3 + 1] = Math.abs(v[i3 + 1]) * 0.3; v[i3] *= 0.55; v[i3 + 2] *= 0.55; rotV[i] *= 0.4; }
      let a;
      if (flag[i] & 2) { // point along its travel, as seen on screen
        const sx = v[i3] * _r.x + v[i3 + 1] * _r.y + v[i3 + 2] * _r.z, sy = v[i3] * _u.x + v[i3 + 1] * _u.y + v[i3 + 2] * _u.z;
        a = Math.atan2(sy, sx);
      } else { rot[i] += rotV[i] * dt; a = pix ? Math.round(rot[i] / (Math.PI / 2)) * (Math.PI / 2) : rot[i]; } // pixel sprites turn in quarter steps
      const t = 1 - life[i] / maxLife[i];
      let s;
      if (pix) { s = this._snap(s0[i] + (s1[i] - s0[i]) * (t < 0.45 ? 0 : t < 0.78 ? 0.5 : 1)); cell[i * 2] = t < 0.12 ? 0 : t < 0.48 ? 1 : t < 0.8 ? 2 : 3; cell[i * 2 + 1] = row[i]; } // size and frame move in steps
      else s = (s0[i] + (s1[i] - s0[i]) * t) * Math.min(1, (1 - t) * 4) * Math.min(1, 0.4 + t * 9);
      const cs = Math.cos(a) * s, sn = Math.sin(a) * s, o = i * 16;
      m[o] = _r.x * cs + _u.x * sn; m[o + 1] = _r.y * cs + _u.y * sn; m[o + 2] = _r.z * cs + _u.z * sn; m[o + 3] = 0;
      if (flag[i] & 4) { m[o] = -m[o]; m[o + 1] = -m[o + 1]; m[o + 2] = -m[o + 2]; }
      if (F && pix && row[i] === PUFF_ROW) { const dx = p[i3] - F.x, dz = p[i3 + 2] - F.z; if (dx * dx + dz * dz < NEAR_R2) this._nn++; }
      m[o + 4] = _u.x * cs - _r.x * sn; m[o + 5] = _u.y * cs - _r.y * sn; m[o + 6] = _u.z * cs - _r.z * sn; m[o + 7] = 0;
      m[o + 8] = _f.x * s; m[o + 9] = _f.y * s; m[o + 10] = _f.z * s; m[o + 11] = 0;
      m[o + 12] = p[i3]; m[o + 13] = p[i3 + 1]; m[o + 14] = p[i3 + 2]; m[o + 15] = 1;
      const ct = pix ? (t < 0.5 ? 0 : 1) : t; // pixel sprites change colour once, not in a fade
      col[i3] = c0[i3] + (c1[i3] - c0[i3]) * ct; col[i3 + 1] = c0[i3 + 1] + (c1[i3 + 1] - c0[i3 + 1]) * ct; col[i3 + 2] = c0[i3 + 2] + (c1[i3 + 2] - c0[i3 + 2]) * ct;
      i++;
    }
  }
  update(dt, cam) {
    if (!this.ok) return;
    if (cam) { _r.set(1, 0, 0).applyQuaternion(cam.quaternion); _u.set(0, 1, 0).applyQuaternion(cam.quaternion); _f.set(0, 0, 1).applyQuaternion(cam.quaternion); }
    else { _r.set(1, 0, 0); _u.set(0, 1, 0); _f.set(0, 0, 1); }
    let total = 0;
    for (const key in this.L) {
      const L = this.L[key]; if (!L.n) { if (L.mesh.count) L.mesh.count = 0; continue; }
      this._step(L, dt, false);
      L.mesh.count = L.n; upRange(L.mesh.instanceMatrix, L.n * 16); upRange(/** @type {THREE.InstancedBufferAttribute} */ (L.mesh.instanceColor), L.n * 3); total += L.n;
    }
    if (this.pix) {
      { // clouds and glows are not drawn over the player's frame: an upright oval on screen around it is kept clear of them
        const F = /** @type {any} */ (this.focus), K = this.keep;
        if (K && F && cam && cam.isOrthographicCamera && F.alive !== false) { _k.set(F.x, (F.gy || 0) + (F.y || 0) + 1.7, F.z).project(cam); const z = cam.zoom || 1; K.set(_k.x, _k.y, (1.25 * 2 * z) / (cam.right - cam.left), (2.0 * 2 * z) / (cam.top - cam.bottom)); }
        else if (K) K.z = 0;
      }
      const L = this.P; this._nn = 0; if (L.n) this._step(L, dt, true);
      this.nearN = this._nn;
      let n = L.n; const S = this.stills, m = L.mesh.instanceMatrix.array, col = /** @type {THREE.InstancedBufferAttribute} */ (L.mesh.instanceColor).array, cell = this.cellAttr.array, k = this.horror ? 1.9 : 1.15;
      for (let q = 0; q < S.length && n < L.max; q += 8, n++) { // this frame's fixed marks go after the live particles
        const s = this._snap(S[q + 4]), o = n * 16, lift = S[q + 7];
        m[o] = _r.x * s; m[o + 1] = _r.y * s; m[o + 2] = _r.z * s; m[o + 3] = 0; m[o + 4] = _u.x * s; m[o + 5] = _u.y * s; m[o + 6] = _u.z * s; m[o + 7] = 0;
        m[o + 8] = _f.x * s; m[o + 9] = _f.y * s; m[o + 10] = _f.z * s; m[o + 11] = 0;
        m[o + 12] = S[q + 1] + _f.x * lift; m[o + 13] = S[q + 2] + _f.y * lift; m[o + 14] = S[q + 3] + _f.z * lift; m[o + 15] = 1;
        _c.set(S[q + 5]); col[n * 3] = _c.r * k; col[n * 3 + 1] = _c.g * k; col[n * 3 + 2] = _c.b * k; cell[n * 2] = S[q + 6]; cell[n * 2 + 1] = S[q];
      }
      S.length = 0;
      L.mesh.count = n;
      if (n) { upRange(L.mesh.instanceMatrix, n * 16); upRange(/** @type {THREE.InstancedBufferAttribute} */ (L.mesh.instanceColor), n * 3); upRange(this.cellAttr, n * 2); }
      total += L.n;
    }
    this.n = total;
  }
  clear() { for (const k in this.L) { this.L[k].n = 0; this.L[k].mesh.count = 0; } if (this.pix) { this.P.n = 0; this.P.mesh.count = 0; } this.stills.length = 0; this.n = 0; }
  dispose() {
    for (const k in this.L) { const m = this.L[k].mesh; this.scene.remove(m); m.dispose(); } this.L = {};
    if (this.pix) { const m = this.P.mesh; this.scene.remove(m); m.dispose(); m.geometry.dispose(); m.material.dispose(); this.pix = false; }
  }
}
export const SPRITE_KINDS = KINDS;
