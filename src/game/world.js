// @ts-check
// Arena construction, collision, line of sight, and flow-field navigation.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder, toonMat } from '../gfx/build.js';
import { groundTexture, TEX_UNITS } from '../gfx/textures.js';
import { ARENAS } from './arenas.js';
import { PROPS, explosiveBarrel, rimDecor, propDetail } from './props.js';
import { buildCenterpiece, SETPIECES, BREAKABLES, arch, lowWall, plinth, bridge } from './landmarks.js';
import { addLights } from './hangar.js';
import { Theme, LOOKS } from '../core/theme.js';
import { makeRng, rand } from '../core/util.js';
import { buildScenery } from './scenery.js';
import { Plan, R } from './layout.js';
import { PLACES, PLACE_KIND, PLACE_CENTER, buildSignature, signpost } from './places.js';
import { cellQuads, uvQuadMesh, buildEdge, buildGateways, hidesFloor, contours, Strip } from './edge.js';
import { planBridges } from './bridges.js';
import { WATER_FS, WATER_LEVEL, waterExtraU, waterLife } from './water.js';

const WATER_FRAG = /* glsl */`
uniform float time; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; varying vec3 vW;
uniform sampler2D uMask; uniform float uExt; uniform float uNight; uniform float uWar; uniform vec4 uRip[8]; uniform vec4 uLit[4]; uniform vec3 uLitC[4];
void main(){
  vec2 p = floor(vW.xz * 6.0) / 6.0;
  float n = sin(p.x * 0.9 + time * 0.8 + sin(p.y * 0.7 + time * 0.5) * 1.5) * sin(p.y * 1.3 - time * 0.6 + sin(p.x * 0.5) * 1.2);
  float s = sin(p.x * 3.1 + p.y * 2.3 + time * 2.0) * sin(p.x * 1.7 - p.y * 2.9 - time * 1.3);
  vec3 col = n > 0.1 ? c2 : c1;
  // a long slow swell under the chop
  float sw = sin(p.x * 0.22 + p.y * 0.31 + time * 0.5) * sin(p.x * 0.13 - p.y * 0.17 - time * 0.3);
  if (sw > 0.55) col = mix(col, c2, 0.45); else if (sw < -0.6) col = mix(col, c1 * 0.82, 0.6);
  if (n > 0.8 || s > 0.93) col = c3;
  // foam lapping at the quay: bands that roll in toward the shore
  vec2 uv = p / (2.0 * uExt) + 0.5;
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    float d = texture2D(uMask, uv).r * 8.0;
    if (d < 0.45 || (d < 2.8 && sin(d * 2.4 + time * 1.5 + sin(p.x * 0.7 + p.y * 0.5) * 1.3) > 0.74 + d * 0.06)) col = mix(c3, vec3(1.0), uWar > 0.5 ? 0.0 : 0.5);
    else if (d < 1.6) col = mix(col, c2, 0.5);
  }
  // rings from shots, feet and rising fish
  for (int i = 0; i < 8; i++) { vec4 r = uRip[i]; if (r.w > 0.0) { vec2 dr = p - r.xy; float rm = r.z + 0.16 + 0.06 * r.w, q2 = dot(dr, dr); if (q2 < rm * rm) { float q = sqrt(q2); if (abs(q - r.z) < 0.16 + 0.06 * r.w) col = mix(col, c3, clamp(r.w * 1.4, 0.0, 1.0)); else if (q < r.z && r.z < 0.9) col = mix(col, c3, r.w * 0.6); } } }
  // flashes from the fight, broken up on the chop
  for (int i = 0; i < 4; i++) { vec4 L = uLit[i]; if (L.w > 0.0) { vec2 dl = p - L.xy; float lr = L.z * 1.6, q2 = dot(dl, dl); if (q2 < lr * lr) { float g = L.w * (1.0 - smoothstep(0.0, lr, sqrt(q2))); float st = step(0.45, fract(sin(dot(floor(p * 3.0), vec2(12.9898, 78.233)) + floor(time * 7.0)) * 43758.5453)); col += uLitC[i] * g * (0.3 + 0.7 * st); } } }
  // stars on the water at night; neon glints on the oil in the war layer
  float h = fract(sin(dot(floor(vW.xz * 2.0), vec2(127.1, 311.7))) * 43758.5453);
  if (h > 0.991 && sin(time * 2.0 + h * 90.0) > 0.1) col = mix(col, uWar > 0.5 ? c3 * 1.3 : vec3(1.0, 0.97, 0.85), max(uNight * 0.9, uWar * 0.85));
  gl_FragColor = vec4(col, 1.0);
}`;
// Shared by every water surface and the wet-ground sheet: a shore-distance / inside mask, ripple rings, and the lights the fight throws.
function makeWaterU(sdf, half, horror) {
  const S = 256, ext = half + 8, d = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const s = sdf(((i + 0.5) / S) * 2 * ext - ext, ((j + 0.5) / S) * 2 * ext - ext), k = (j * S + i) * 4; d[k] = Math.max(0, Math.min(255, Math.round((-s / 8) * 255))); d[k + 1] = s > 0.3 ? 255 : 0; d[k + 2] = Math.max(0, Math.min(255, Math.round((s / 8) * 255))); d[k + 3] = 255; }
  const tex = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0));
  return { uMask: { value: tex }, uExt: { value: ext }, uNight: { value: 0 }, uWar: { value: horror ? 1 : 0 }, uRip: { value: v4(8) }, uLit: { value: v4(4) }, uLitC: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) } };
}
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

// ---------------------------------------------------------------------------------------------
// Footprints. An arena is a union of discs, lanes, rings and rooms inside a big square; everything outside is water, town or cliff.
export const SHAPE_OF = { cross: 'trail', piers: 'islands', ring: 'lake', line: 'ell', open: 'arena', maze: 'ringroad', parade: 'pier', halls: 'cross', gauntlet: 'crescent' };
const CHOKE = 4.9, STREET = 6.6; // half-widths: the narrowest lane still leaves a route its 6 clear after the edge wobble
export function makeShape(kind, h, seed, opts) { // (exported for the mission list's level preview: pure maths, no scene)
  const P = /** @type {any[]} */ ([]), D = /** @type {any[]} */ ([]), ST = /** @type {any[]} */ ([]), GT = /** @type {any[]} */ ([]), HT = /** @type {[string, number, number, number, number][]} */ ([]); // HT: raised ground this shape asks for, [kind, district index, top half-size x, z, tiers] (placed by buildWorld, see "height")
  const disc =(u, v, r) => P.push([0, u * h, v * h, r * h]);
  const lane = (u0, v0, u1, v1, w) => P.push([1, u0 * h, v0 * h, u1 * h, v1 * h, w]);
  const room = (u, v, hu, hv) => P.push([4, u * h, v * h, hu * h, hv * h]);
  const dist = (u, v, r) => D.push({ x: u * h, z: v * h, r: r * h });
  const stage = (u, v, r) => ST.push({ x: u * h, z: v * h, r: r * h });
  // a gate sits in the gap between two spaces, on the line joining them
  const gate = (u0, v0, r0, u1, v1, r1, w) => { const d = Math.hypot(u1 - u0, v1 - v0), t = (r0 + (d - r0 - r1) / 2) / d; GT.push({ x: (u0 + (u1 - u0) * t) * h, z: (v0 + (v1 - v0) * t) * h, w, yaw: Math.atan2(u1 - u0, v1 - v0) }); };
  let edge = 'town';
  switch (kind) {
    case 'islands': edge = 'water';
      // six districts of five sizes: a small hub, four islands that are not alike (the far one a big lumpy island), and a landing half way along a boardwalk
      disc(0, 0, 0.3); dist(0, 0, 0.3);
      for (const [su, sv, r] of [[1, 1, 0.345], [-1, 1, 0.28], [1, -1, 0.31], [-1, -1, 0.33]]) { disc(su * 0.63, sv * 0.63, r); lane(0, 0, su * 0.63, sv * 0.63, CHOKE); if (su > 0 || sv > 0) dist(su * 0.63, sv * 0.63, r); }
      disc(-0.8, -0.36, 0.16); disc(-0.36, -0.82, 0.15); dist(-0.66, -0.64, 0.42); // the big island: three lobes
      lane(0.63, 0.63, -0.63, 0.63, CHOKE); lane(0.63, -0.63, -0.63, -0.63, CHOKE); // outer boardwalks, so the islands make a loop
      disc(0, 0.63, 0.17); dist(0, 0.63, 0.17);
      HT.push(['tiers', 4, 8, 6, 3], ['court', 1, 8, 6, 2]);
      break;
    case 'lake': edge = 'water';
      // seven: the isle, and six unequal quarters round the ring; the far quarter swells into the lake
      P.push([2, 0, 0, 0.56 * h, 0.93 * h]); disc(0, 0, 0.24); dist(0, 0, 0.3);
      disc(-0.47, -0.47, 0.24); dist(-0.5, -0.5, 0.44);
      for (const [u, v] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) lane(0, 0, u * 0.62, v * 0.62, CHOKE);
      dist(0, -0.75, 0.3); dist(0.75, 0, 0.36); dist(0, 0.75, 0.3); dist(-0.75, 0, 0.26); dist(0.53, 0.53, 0.3);
      HT.push(['tiers', 1, 9, 7, 4], ['court', 3, 8, 6, 2]);
      break;
    case 'ringroad': edge = 'water';
      // five: the island, and four unequal quarters of the ring road; the far corner is filled in to a broad irregular square
      P.push([3, 0.5 * h, 0.9 * h]); disc(0, 0, 0.27); dist(0, 0, 0.3);
      disc(-0.52, -0.52, 0.26); dist(-0.64, -0.64, 0.46);
      for (const [u, v] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) lane(0, 0, u * 0.56, v * 0.56, 5);
      dist(0.66, -0.5, 0.36); dist(0.5, 0.68, 0.4); dist(-0.7, 0.3, 0.3);
      HT.push(['tiers', 1, 9, 7, 3], ['court', 3, 8, 6, 2]);
      break;
    case 'ell':
      // six: the far hall is one big room of a disc, a square bay and an alcove; the side rooms differ in size
      disc(0, 0, 0.3); room(0, 0.67, 0.37, 0.28); room(0.67, 0, 0.28, 0.37); lane(0, 0, 0, 0.6, CHOKE); lane(0, 0, 0.6, 0, CHOKE);
      disc(-0.56, -0.56, 0.39); room(-0.66, -0.52, 0.3, 0.24); disc(-0.3, -0.82, 0.15); lane(0, 0, -0.56, -0.56, STREET); disc(-0.7, 0.2, 0.22); lane(-0.56, -0.56, -0.7, 0.2, CHOKE); disc(0.2, -0.7, 0.27); lane(-0.56, -0.56, 0.2, -0.7, CHOKE);
      dist(0, 0, 0.3); dist(0, 0.67, 0.36); dist(0.67, 0, 0.36); dist(-0.6, -0.56, 0.46); dist(-0.7, 0.2, 0.24); dist(0.2, -0.7, 0.27);
      stage(0, 0, 0.3); stage(0, 0.67, 0.27); stage(0.67, 0, 0.27);
      gate(0, 0, 0.3, 0, 0.67, 0.27, CHOKE); gate(0, 0, 0.3, 0.67, 0, 0.27, CHOKE);
      HT.push(['tiers', 3, 10, 7, 3], ['court', 1, 9, 6, 2]);
      break;
    case 'cross':
      // six: a small hub, four arms of two sizes, and the back court grown into one big irregular hall
      // (the far yard is not a quarter of its own: its nearest neighbour but one is across the hub, and a route drawn between them crowds the middle)
      disc(0, 0, 0.3); dist(0, 0, 0.26);
      for (const [u, v, r] of [[0, -1, 0.3], [1, 0, 0.3], [0, 1, 0.26], [-1, 0, 0.26]]) { disc(u * 0.68, v * 0.68, 0.3); lane(0, 0, u * 0.68, v * 0.68, CHOKE); dist(u * 0.68, v * 0.68, r); }
      disc(-0.5, 0.5, 0.34); room(-0.58, 0.58, 0.26, 0.2); lane(-0.68, 0, -0.5, 0.5, CHOKE); lane(0, 0.68, -0.5, 0.5, CHOKE); dist(-0.52, 0.52, 0.42); // the back court between the two open streets
      disc(0.45, 0.63, 0.22); lane(0, 0.68, 0.45, 0.63, CHOKE); disc(-0.63, -0.45, 0.22); lane(-0.68, 0, -0.63, -0.45, CHOKE); // yards off the open streets (kept clear of the gated ones)
      stage(0, 0, 0.3); stage(0.68, 0, 0.3); stage(0, -0.68, 0.3);
      gate(0, 0, 0.3, 0.68, 0, 0.3, CHOKE); gate(0, 0, 0.3, 0, -0.68, 0.3, CHOKE);
      HT.push(['tiers', 5, 9, 7, 3], ['court', 1, 8, 6, 2]);
      break;
    case 'pier': edge = 'water';
      // seven: three squares down the pier and four arms that differ; the far arm's two platforms run together into one long irregular quay
      lane(0, -0.95, 0, 0.95, 9); disc(0, 0, 0.32); disc(0, 0.71, 0.27); disc(0, -0.71, 0.27);
      for (const [su, sv, r, r2] of [[1, 1, 0.24, 0.2], [-1, 1, 0.25, 0.22], [1, -1, 0.27, 0.18], [-1, -1, 0.3, 0.24]]) { lane(0, sv * 0.36, su * 0.65, sv * 0.36, CHOKE); disc(su * 0.65, sv * 0.36, r); lane(su * 0.65, sv * 0.36, su * 0.65, sv * 0.76, CHOKE); disc(su * 0.65, sv * 0.76, r2); }
      disc(-0.8, -0.56, 0.15);
      dist(0, 0, 0.26); dist(0, 0.72, 0.26); dist(0, -0.72, 0.26); dist(0.65, 0.36, 0.24); dist(0.65, -0.36, 0.27); dist(-0.65, 0.36, 0.25); dist(-0.66, -0.54, 0.42);
      HT.push(['tiers', 6, 8, 6, 3], ['tiers', 4, 5, 4, 2]);
      break;
    case 'crescent': edge = 'water';
      // five, of four sizes: the crescent is one broad irregular bank with a small hub, two horns and the islet
      P.push([5, 0.94 * h, 0.7 * h, 0.52 * h]); disc(0.74, 0, 0.14); lane(0.1, 0, 0.74, 0, CHOKE);
      dist(0, 0, 0.22); dist(-0.58, 0, 0.46); dist(0.38, -0.74, 0.26); dist(0.38, 0.74, 0.3); dist(0.74, 0, 0.16);
      HT.push(['tiers', 1, 10, 8, 4], ['court', 1, 9, 7, 2]);
      break;
    case 'arena': { edge = 'cliff';
      // four: a hub and three unequal bays; the bowl is lumpy, not round
      disc(0, 0, 0.7); dist(0, 0, 0.4);
      const a0 = (seed % 7) * 0.9;
      for (const [da, q, r] of [[0.4, 0.62, 0.32], [2.6, 0.66, 0.27], [4.4, 0.7, 0.22]]) { const u = Math.cos(a0 + da) * q, v = Math.sin(a0 + da) * q; disc(u, v, r); dist(u, v, r - 0.02); }
      HT.push(['tiers', 1, 9, 7, 4], ['court', 2, 8, 6, 2]);
      break; }
    case 'bowl': { edge = 'cliff';
      // six: the hub, four bays of four sizes round a smaller floor, and an inner ring
      disc(0, 0, 0.66); dist(0, 0, 0.36);
      const a0 = (seed % 7) * 0.9;
      for (const [da, q, r] of [[0.3, 0.64, 0.3], [1.7, 0.7, 0.22], [3.3, 0.66, 0.28], [4.9, 0.72, 0.2]]) { const u = Math.cos(a0 + da) * q, v = Math.sin(a0 + da) * q; disc(u, v, r); dist(u, v, r); }
      dist(Math.cos(a0 + 2.5) * 0.42, Math.sin(a0 + 2.5) * 0.42, 0.2);
      HT.push(['tiers', 1, 8, 6, 3], ['tiers', 3, 6, 5, 2], ['court', 5, 7, 6, 2]);
      break; }
    default: // 'trail': street, then plaza, then dock, with a garden off to one side
      // six: the west side is one big kidney-shaped green of three courts run together
      disc(0, 0, 0.32); disc(0.63, -0.36, 0.31); disc(0.04, -0.76, 0.23); disc(-0.62, 0.46, 0.35); disc(0.02, 0.71, 0.25);
      lane(0, 0, 0.63, -0.36, CHOKE); lane(0.63, -0.36, 0.04, -0.76, CHOKE); lane(0, 0, -0.62, 0.46, STREET); lane(0, 0, 0.02, 0.71, STREET);
      disc(-0.65, -0.33, 0.3); disc(-0.72, 0.07, 0.24); lane(0, 0, -0.65, -0.33, CHOKE); lane(-0.62, 0.46, -0.65, -0.33, CHOKE); disc(0.64, 0.54, 0.31); lane(0.02, 0.71, 0.64, 0.54, CHOKE); // side courts, joined in a loop
      disc(-0.22, -0.74, 0.2); // the dock runs on round the corner
      dist(0, 0, 0.3); dist(0.63, -0.36, 0.31); dist(0.04, -0.76, 0.24); dist(-0.67, 0.08, 0.5); dist(0.02, 0.71, 0.25); dist(0.64, 0.54, 0.3);
      stage(0, 0, 0.32); stage(0.63, -0.36, 0.31); stage(0.04, -0.76, 0.23);
      gate(0, 0, 0.32, 0.63, -0.36, 0.31, CHOKE); gate(0.63, -0.36, 0.31, 0.04, -0.76, 0.23, CHOKE);
      HT.push(['tiers', 3, 10, 7, 3], ['court', 5, 9, 7, 2]);
  }
  // whatever the mission needs to stand on is always part of the shape
  const need = (x, z, r) => { P.push([0, x, z, r]); if (Math.hypot(x, z) > 8) P.push([1, 0, 0, x, z, 5]); };
  if (opts.center) need(opts.center[0], opts.center[1], 15);
  if (opts.spawn) need(opts.spawn[0], opts.spawn[1], 9);
  for (const k of opts.keep || []) need(k.x, k.z, (k.r || 4) + 4);
  const s1 = seed * 0.37, s2 = seed * 0.71;
  // skip 1: no lanes at all; skip 2: no lane where it is carried over water on a span (the land as it is drawn)
  const onSpan = (p, x, z) => { const bx = p[3] - p[1], bz = p[4] - p[2], L = Math.hypot(bx, bz) || 1, t = ((x - p[1]) * bx + (z - p[2]) * bz) / L; for (const s of p.spans) if (t > s[0] && t < s[1]) return true; return false; };
  const sdx = (x, z, skip) => {
    let m = -1e9;
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; let v;
      if (skip && p[0] === 1 && (skip === 1 || (skip === 2 ? p.spans && onSpan(p, x, z) : p === skip))) continue; // any other value of skip: leave out that one lane
      switch (p[0]) {
        case 0: v = p[3] - Math.hypot(x - p[1], z - p[2]); break;
        case 1: { const ax = p[1], az = p[2], bx = p[3] - ax, bz = p[4] - az; let t = ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; v = p[5] - Math.hypot(x - ax - bx * t, z - az - bz * t); break; }
        case 2: { const d = Math.hypot(x - p[1], z - p[2]); v = Math.min(d - p[3], p[4] - d); break; }
        case 3: { const d = Math.max(Math.abs(x), Math.abs(z)); v = Math.min(d - p[1], p[2] - d); break; }
        case 4: v = Math.min(p[3] - Math.abs(x - p[1]), p[4] - Math.abs(z - p[2])); break;
        default: v = Math.min(p[1] - Math.hypot(x, z), Math.hypot(x - p[2], z) - p[3]);
      }
      if (v > m) m = v;
    }
    // a wobble so no edge is a ruler line
    m += Math.sin(x * 0.23 + s1) * 0.3 + Math.sin(z * 0.19 + s2) * 0.3 + Math.sin((x + z) * 0.11 + s1) * 0.25 - 0.3;
    return Math.min(m, h - 1.2 - Math.max(Math.abs(x), Math.abs(z)));
  };
  const sd = (x, z) => sdx(x, z, 0);
  // where a lane crosses open water it becomes a bridge span (see bridges.js); widest lanes first, so a narrow lane inside a wide one adds nothing
  const spans = [];
  if (edge === 'water') for (const p of P.filter((q) => q[0] === 1).sort((a, b) => b[5] - a[5])) {
    const bx = p[3] - p[1], bz = p[4] - p[2], L = Math.hypot(bx, bz); if (L < 12) continue; const ux = bx / L, uz = bz / L, S = []; let run = -1;
    for (let t = 0; t <= L + 1; t += 1) { const wet = t <= L && sdx(p[1] + ux * t, p[2] + uz * t, p) < -1.2; if (wet && run < 0) run = t; else if (!wet && run >= 0) { if (run > 0.5 && t <= L && t - run >= 9) S.push([run - 0.5, t - 0.5]); run = -1; } }
    if (!S.length) continue; p.spans = S;
    for (const s of S) { const mx = p[1] + ux * (s[0] + s[1]) / 2, mz = p[2] + uz * (s[0] + s[1]) / 2; if (spans.some((q) => { const dx = mx - q.ax, dz = mz - q.az, t = dx * q.ux + dz * q.uz; return t > 0 && t < q.L && Math.abs(dx * q.uz - dz * q.ux) < q.w; })) continue; spans.push({ ax: p[1] + ux * s[0], az: p[2] + uz * s[0], bx: p[1] + ux * s[1], bz: p[2] + uz * s[1], ux, uz, L: s[1] - s[0], w: p[5] }); }
  }
  // true inside the narrow part of a lane (not where it runs through a plaza or room)
  const corridor = (x, z, pad = 0) => {
    let inLane = false;
    for (let i = 0; i < P.length; i++) { const p = P[i]; if (p[0] !== 1 || p[5] > 5.2) continue; const ax = p[1], az = p[2], bx = p[3] - ax, bz = p[4] - az; let t = ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; if (Math.hypot(x - ax - bx * t, z - az - bz * t) < p[5] + pad + 1) { inLane = true; break; } }
    if (!inLane) return false;
    for (let i = 0; i < P.length; i++) { const p = P[i]; if (p[0] === 0 && p[3] - Math.hypot(x - p[1], z - p[2]) > pad + 3) return false; if (p[0] === 4 && Math.min(p[3] - Math.abs(x - p[1]), p[4] - Math.abs(z - p[2])) > pad + 3) return false; if ((p[0] === 2 || p[0] === 3 || p[0] === 5) && p.length && sdPrim(p, x, z) > pad + 3) return false; }
    return true;
  };
  function sdPrim(p, x, z) { if (p[0] === 2) { const d = Math.hypot(x - p[1], z - p[2]); return Math.min(d - p[3], p[4] - d); } if (p[0] === 3) { const d = Math.max(Math.abs(x), Math.abs(z)); return Math.min(d - p[1], p[2] - d); } return Math.min(p[1] - Math.hypot(x, z), Math.hypot(x - p[2], z) - p[3]); }
  return { kind, edge, sd, sdLand: spans.length ? (x, z) => sdx(x, z, 2) : sd, spans, corridor, prims: P, districts: D, stages: ST, gates: GT, heights: HT, travel: ST.length > 0 };
}
// Named quarters per arena: [market name, war name, kind]. The first is the hub; a level takes as many of the rest as its shape has
// districts (four to seven), starting from its seed. Missions with a place of their own (places.js) are listed under the place's name.
export const DISTRICT_NAMES = {
  patio: [['Bandstand Square', 'PARADE GROUND', 'plaza'], ['Food Court', 'MESS HALL', 'court'], ['Tea Garden', 'GRID T-1', 'garden'], ['Bakers Row', 'SUPPLY ROW', 'kitchen'], ['Picnic Green', 'DROP ZONE', 'garden'], ['Honey Steps', 'SIGNAL STEPS', 'court'], ['Kite Lawn', 'MORTAR LAWN', 'garden']],
  docks: [['Chowder Court', 'CANTEEN', 'court'], ['Fish Dock', 'PIER 9', 'dock'], ['Net Yard', 'CONTAINER YARD', 'yard'], ['Crab Shack Pier', 'FUEL PIER', 'dock'], ['Lighthouse Point', 'WATCH POINT', 'plaza'], ['Rope Walk', 'CABLE WALK', 'yard'], ['Oyster Landing', 'RELAY LANDING', 'dock']],
  festival: [['Lantern Lane', 'SEARCHLIGHT LANE', 'plaza'], ['Game Booths', 'CHECKPOINT ROW', 'bazaar'], ['Candy Corner', 'MUNITIONS CORNER', 'court'], ['Ferris Green', 'ANTENNA FIELD', 'garden'], ['Fireworks Dock', 'LAUNCH PAD', 'dock'], ['Toffee Steps', 'RELAY STEPS', 'court'], ['Puppet Green', 'DECOY GREEN', 'garden']],
  kitchen: [['Back Kitchen', 'BOILER ROOM', 'kitchen'], ['Cold Store', 'CRYO STORE', 'ice'], ['Pantry', 'ARMOURY', 'yard'], ['Dish Pit', 'COOLANT PIT', 'kitchen'], ['Loading Bay', 'LOADING BAY', 'yard'], ['Still Room', 'PUMP ROOM', 'ice'], ['Bread Oven Hall', 'KILN HALL', 'kitchen']],
  peak: [['Sundae Summit', 'SUMMIT RELAY', 'ice'], ['Sprinkle Slope', 'SHARD SLOPE', 'ice'], ['Wafer Ridge', 'RIDGE BATTERY', 'plaza'], ['Cherry Top', 'BEACON TOP', 'garden'], ['Cream Hollow', 'CRATER HOLLOW', 'court']],
  bazaar: [['Tea House Square', 'COMMAND SQUARE', 'plaza'], ['Spice Row', 'FUEL ROW', 'bazaar'], ['Carpet Court', 'SCRAP COURT', 'court'], ['Rooftop Garden', 'ROOFTOP NEST', 'garden'], ['Caravan Yard', 'MOTOR POOL', 'yard']],
};
for (const k in PLACES) if (PLACES[k].names) DISTRICT_NAMES[k] = PLACES[k].names;
const DISTRICT_KIND = { // props that dress it, floor tint in the market, floor tint in the war layer
  garden: [['planter', 'pine', 'lamp', 'balloons'], 0x8fd070, 0x2f6a3a], court: [['umbrella', 'stall', 'counter'], 0xffc070, 0x7a4a20], plaza: [['pillar', 'lamp', 'barrier'], 0xe0c8ff, 0x4a4a7a],
  kitchen: [['wok', 'steamer', 'vat', 'counter'], 0xff9a7a, 0x6a2a22], dock: [['fishcrate', 'barrel', 'crates'], 0x7ad0e8, 0x1f5a66], yard: [['container', 'crates', 'barrel'], 0xc8a878, 0x4a4030],
  bazaar: [['spice', 'booth', 'brazier'], 0xffb04a, 0x6a4412], ice: [['iceblock', 'parfait', 'pine'], 0xbfe8ff, 0x255a7a],
};
// One flat mesh from a list of [x0, x1, z0, z1] cells.
function quadMesh(quads, y, mat) {
  const pos = new Float32Array(quads.length * 18), nor = new Float32Array(quads.length * 18);
  let i = 0;
  for (const [x0, x1, z0, z1] of quads) for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; nor[i + 1] = 1; i += 3; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
  return m;
}

let WAR_WORLD = null;
function warWorldMat() { if (!WAR_WORLD) { WAR_WORLD = toonMat(); WAR_WORLD.userData.rim.value = 0.85; WAR_WORLD.userData.rimColor.value.set(0x8fb4d8); } return WAR_WORLD; }

export function buildWorld(scene, arenaId, seed, opts = {}) {
  const A = ARENAS[arenaId];
  const ti = Theme.idx, horror = ti === 1;
  const T = A.themes[ti];
  const P = { ...T.pal, ...((opts.pal && opts.pal[ti]) || {}), bgc: T.bg };
  // the war layer's props were near-black on a dark floor: what things are made of is lifted to mid-dark values (the floor stays put)
  if (horror) { const c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 }; for (const k of ['metal', 'metalD', 'stone', 'stoneD', 'wood', 'woodD', 'cloth1', 'cloth2', 'cloth3', 'plant']) { if (typeof P[k] !== 'number') continue; c.set(P[k]).getHSL(hsl); if (hsl.l < 0.34) { c.setHSL(hsl.h, Math.min(1, hsl.s * 1.1), Math.min(0.36, hsl.l * 1.45 + 0.05)); P[k] = c.getHex(); } } }
  const WMAT = horror ? warWorldMat() : undefined; // war-layer props and scenery carry a cold rim light, as held frames do
  const PLACE = PLACES[opts.place] || PLACES[arenaId] || null; // what makes this mission's level its own (places.js)
  const rng = makeRng(seed * 1013 + ti * 0 + 7);
  const half = A.half;
  // ---------- footprint ----------
  const SHP = makeShape(opts.shape || SHAPE_OF[opts.layout] || 'trail', half, seed, opts);
  const sdf = SHP.sd;
  const inside = (x, z) => sdf(x, z) > 0.6;
  const sdL = SHP.sdLand, WL = WATER_LEVEL, CUT = SHP.edge !== 'town'; // the land as drawn (no bridged lanes); water and cliff levels cut the floor to it
  // anything placed straight into the scene during the build is checked against the footprint at the end
  const _sceneAdd = scene.add; /** @type {any[]} */ const _added = [];
  scene.add = function (...o) { for (const k of o) _added.push(k); return _sceneAdd.apply(scene, o); };
  scene.background = new THREE.Color((opts.bg && opts.bg[ti]) ?? T.bg);
  // time of day in the market: each course is a little later than the last
  const TOD = { morning: [0xfff0c8, 1.0, 1.0, [-0.7, 0.72, 0.3]], noon: [0xffffff, 1.08, 1.05, [-0.25, 1, 0.2]], evening: [0xffb070, 0.92, 0.86, [-0.8, 0.5, 0.4]], lantern: [0xffc890, 0.74, 0.76, [-0.6, 0.6, 0.5]], dusk: [0xff9a8a, 0.82, 0.8, [-0.85, 0.42, 0.3]] };
  const lights = addLights(scene, horror ? { ...T, hemi: [T.hemi[0], T.hemi[1], T.hemi[2] * 1.7], sun: [T.sun[0], T.sun[1] * 1.45] } : T, 40);
  if (!horror && TOD[opts.tod]) { const [c, sk, hk, dir] = TOD[opts.tod]; lights.sun.color.lerp(new THREE.Color(c), 0.65); lights.sun.intensity *= sk; lights.sun.userData.base *= sk; lights.hemi.intensity *= hk; lights.hemi.userData.base *= hk; lights.sun.userData.dir.set(...dir).normalize(); lights.sun.position.copy(lights.sun.userData.dir).multiplyScalar(60); }
  const disposables = [];
  const WXU = makeWaterU(sdL, half, horror); Object.assign(WXU, waterExtraU(horror)); disposables.push(WXU.uMask.value);
  const rimIsWater = A.rimGround[ti] === 'water';
  const BR = planBridges(SHP, { half, seed, WL, sdf, sdL, rimWater: rimIsWater, escort: !!opts.noTram });

  // ---------- ground ----------
  const tex = groundTexture(A.ground[ti], T.g, seed);
  disposables.push(tex);
  { const gm = texturedPlane(half * 2 + 1.2, tex, 0); gm.material.color.set(horror ? 0xa9abba : 0xe4ded8);
    if (CUT) { const cut = uvQuadMesh(cellQuads(half, (x, z) => sdL(x, z) >= 1.0), 0, gm.material, half + 0.6, TEX_UNITS); cut.receiveShadow = true; gm.geometry.dispose(); scene.add(cut); } else scene.add(gm); }
  let water = null;
  if (A.rimGround[ti] === 'water') {
    const g = new THREE.PlaneGeometry(320, 320);
    g.rotateX(-Math.PI / 2);
    const wm = new THREE.ShaderMaterial({
      vertexShader: WATER_VERT, fragmentShader: WATER_FS,
      uniforms: { ...WXU, time: { value: 0 }, c1: { value: new THREE.Color(T.rim[0]) }, c2: { value: new THREE.Color(T.rim[1]) }, c3: { value: new THREE.Color(T.rim[2]).multiplyScalar(horror ? 1.6 : 1) } },
    });
    wm.customProgramCacheKey = () => 'hp-water-fs';
    water = new THREE.Mesh(g, wm);
    water.renderOrder = 1;
    water.position.y = SHP.edge === 'water' ? WL : -0.7;
    scene.add(water);
  } else {
    const rt = groundTexture(A.rimGround[ti], T.rim, seed + 3);
    disposables.push(rt);
    const rp = texturedPlane(320, rt, -0.06);
    if (CUT) { const q = half + 1.3; scene.add(uvQuadMesh([[-160, 160, -160, -q], [-160, 160, q, 160], [-160, -q, -q, q], [q, 160, -q, q]], -0.06, rp.material, 160, TEX_UNITS)); rp.geometry.dispose(); } else if (SHP.edge !== 'town') scene.add(rp); else rp.geometry.dispose(); // town levels are ringed by a raised terrace instead (edge.js)
  }

  const b = new Builder(P);
  // ---------- border ----------
  const E = half + 0.6, fence = SHP.edge === 'water' && !water;
  if (fence) for (const s of [1, -1]) {
    b.box(P.stoneD, E * 2 + 0.6, water ? 1.0 : 0.3, 0.7, 0, water ? -0.36 : 0.06, s * E);
    b.box(P.stoneD, 0.7, water ? 1.0 : 0.3, E * 2 + 0.6, s * E, water ? -0.36 : 0.06, 0);
  }
  if (fence) for (let i = -half; i <= half; i += 4) {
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
  /** @type {any[]} */ const obstacles = [];
  /** @type {any[]} */ const emitters = [];
  /** @type {any[]} */ const crowd = []; /** @type {any} */ const live = { cheer: 0 };
  const keep = [...(opts.keep || [])];
  const placed = [];
  // the reservation map: lanes, gates and the drop point are claimed before anything is put down
  const PLAN = new Plan({ half, sdf, shape: SHP, center: opts.center === undefined ? [0, 0] : opts.center, spawn: opts.spawn, keep });
  const AV = 4.6; // half-width of the two avenues that cross the arena
  const RING = half * 0.68; // an outer loop road
  // ---- layout rule: every mission lays its arena out differently ----
  const LAY = opts.layout || 'cross';
  const band = (v, period, lo, hi) => { const m = Math.abs(v) % period; return m >= lo && m <= hi; };
  const MASK = {
    cross: () => true, maze: () => true,
    piers: (x) => band(x, 16, 6, 11.5),
    ring: (x, z) => { const r = Math.hypot(x, z), q8 = Math.PI / 4, s = ((Math.atan2(z, x) % q8) + q8) % q8; return r > 13 && (band(r, 14, 0, 6.5) || r > 50) && s > 0.16 && s < q8 - 0.16; },
    line: (x, z) => band(z, 15, 6, 10) && !band(x, 24, 0, 3.2),
    open: (x, z) => Math.hypot(x, z) > 38,
    halls: (x, z) => !(Math.abs(Math.abs(x) - 27) < 3.4 || Math.abs(Math.abs(z) - 27) < 3.4),
    gauntlet: (x) => Math.abs(x) > 10,
    parade: (x) => Math.abs(x) > 8.5,
  };
  const mask = MASK[LAY] || MASK.cross;
  const SKIP = { maze: 0.08, open: 0.5, piers: 0.1, ring: 0.1, line: 0.12 }[LAY] ?? 0.26;
  const hasRing = !['piers', 'ring', 'line', 'open'].includes(LAY);
  const lanes = /** @type {any[]} */ ([]), spots = /** @type {{ interactive: any[], vendors: any[], walkers: any[] }} */ ({ interactive: [], vendors: [], walkers: [] });
  // ---------- height: stepped terraces and ringed courts (the shape asks for them by district: makeShape HT) ----------
  // Each is a stack of plain rectangles, every one a step higher than the one round it: broad steps on all sides, so anything on
  // legs walks up from anywhere and the flat navigation grid needs no ramps or rails. They are found here, before anything is put
  // down: props stand on a level part or off it (never across a riser), the tram and the routes go round, and the ground is
  // claimed so nothing is planned onto it later. world.steps holds the rectangles; world.heightAt (and structures.js) read them.
  const steps = /** @type {any[]} */ ([]), feats = /** @type {any[]} */ ([]); const TREAD = 1.8;
  const hAt = (x, z) => { let y = 0; for (let i = 0; i < feats.length; i++) { const f = feats[i]; if (Math.abs(x - f.x) > f.ox || Math.abs(z - f.z) > f.oz) continue; for (const s of f.rects) if (s.y > y && Math.abs(x - s.x) <= s.hx && Math.abs(z - s.z) <= s.hz) y = s.y; } return y; };
  const flat = (x, z, rad) => { if (!feats.length) return true; const y = hAt(x, z), q = rad + 0.4; for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (hAt(x + a * q, z + c * q) !== y) return false; return true; };
  {
    const c0 = opts.center === undefined ? [0, 0] : opts.center, sp = opts.spawn || [0, 12.5], land = CUT ? sdL : sdf, hubs = SHP.districts.concat(SHP.stages);
    const room = (x, z, ox, oz) => { // how much open ground the rectangle has round it, or -1 if it may not stand here
      const m = Math.max(ox, oz); let s = 99;
      for (const [a, c] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const px = x + a * (ox + 3), pz = z + c * (oz + 3), q = land(px, pz); if (q < 3.5 || SHP.corridor(px, pz, 1)) return -1; if (q < s) s = q; }
      if (c0 && Math.hypot(x - c0[0], z - c0[1]) < 26 + m) return -1;
      if (Math.hypot(x - sp[0], z - sp[1]) < 18 + m) return -1;
      for (const k of keep) if (Math.hypot(x - k.x, z - k.z) < k.r + m + 6) return -1;
      for (const d of hubs) if (Math.abs(x - d.x) < ox + 6 && Math.abs(z - d.z) < oz + 6) return -1; // the middle of a quarter is where its routes arrive
      for (const f of feats) if (Math.abs(x - f.x) < f.ox + ox + 14 && Math.abs(z - f.z) < f.oz + oz + 14) return -1;
      if (PLAN.hit({ x, z, hx: ox + 2.5, hz: oz + 2.5 }, 0, R.ROUTE | R.GATE | R.SPAWN)) return -1;
      return s;
    };
    for (const [kind, di, tx, tz, n0] of SHP.heights) {
      const court = kind === 'court', rise = 0.6, D0 = SHP.districts[di] || SHP.districts[0];
      // the size asked for, then smaller ones: first in the quarter asked for, then anywhere on the level that has the room
      const sizes = court ? [[tx, tz, 2], [tx - 1, tz - 1, 2], [6, 5, 2]] : [[tx, tz, n0], [Math.max(5, tx - 2), Math.max(4, tz - 1), n0], [Math.max(5, tx - 3), Math.max(4, tz - 2), Math.max(2, n0 - 1)], [5, 4, 2]];
      let best = null, n = n0;
      for (let pass = 0; pass < 2 && !best; pass++) for (const [sx, sz, sn] of sizes) {
        if (best) break;
        const ring = court ? TREAD * 2 + 2.4 : sn * TREAD, R0 = Math.floor(pass ? half - 6 : D0.r), cx = pass ? 0 : Math.round(D0.x), cz = pass ? 0 : Math.round(D0.z);
        for (const [hx, hz] of [[sx, sz], [sz, sx]]) { const ox = hx + ring, oz = hz + ring;
          for (let z = cz - R0; z <= cz + R0; z += 3) for (let x = cx - R0; x <= cx + R0; x += 3) {
            if (!pass && Math.hypot(x - D0.x, z - D0.z) > D0.r) continue;
            const s = room(x, z, ox, oz); if (s < 0) continue;
            const score = Math.min(s, 24) - (x + z) * 0.012; // room round it; of equals, the one further from the camera
            if (!best || score > best.score) { best = { x, z, hx, hz, ox, oz, score }; n = sn; }
          } }
      }
      if (!best) continue;
      const { x, z, hx, hz, ox, oz } = best, rects = [], put = (x0, x1, z0, z1, y) => rects.push({ x: x + (x0 + x1) / 2, z: z + (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, y, rise, ramps: [], step: true });
      if (court) { // a yard at ground level inside a low stepped bank, open at two ends
        const G = 4.6, T = TREAD;
        for (const s of [1, -1]) {
          const a = Math.min(s * hz, s * oz), c = Math.max(s * hz, s * oz); put(-ox, -G, a, c, rise); put(G, ox, a, c, rise);
          put(Math.min(s * hx, s * ox), Math.max(s * hx, s * ox), -hz, hz, rise);
          const a2 = Math.min(s * (hz + T), s * (oz - T)), c2 = Math.max(s * (hz + T), s * (oz - T)); put(-ox + T, -G - 1.4, a2, c2, rise * 2); put(G + 1.4, ox - T, a2, c2, rise * 2);
          put(Math.min(s * (hx + T), s * (ox - T)), Math.max(s * (hx + T), s * (ox - T)), -oz + T, oz - T, rise * 2);
        }
        for (const q of rects) if (q.y === rise) PLAN.claim('BIG', { x: q.x, z: q.z, hx: q.hx, hz: q.hz }, 0, 'steps');
      } else {
        for (let k = 1; k <= n; k++) put(-hx - (n - k) * TREAD, hx + (n - k) * TREAD, -hz - (n - k) * TREAD, hz + (n - k) * TREAD, k * rise);
        PLAN.claim('BIG', { x, z, hx: ox, hz: oz }, 0, 'steps');
      }
      feats.push({ kind, x, z, hx, hz, ox, oz, y: court ? rise * 2 : n * rise, rects, di }); steps.push(...rects);
    }
    /** @type {any} */ (PLAN).steps = steps;
  }
  // A pool of light on the ground under a landmark (additive, fades to nothing at the rim).
  const lightPool = (x, z, r, color, k) => {
    const g = new THREE.CircleGeometry(r, 28);
    g.rotateX(-Math.PI / 2);
    const col = new Float32Array(g.attributes.position.count * 3);
    const c = new THREE.Color(color).multiplyScalar(k);
    col[0] = c.r; col[1] = c.g; col[2] = c.b;
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.position.set(x, 0.05 + hAt(x, z), z); m.layers.set(1);
    scene.add(m);
  };
  const HP2 = Math.PI / 2;
  const fits = (x, z, rad) => {
    if (Math.abs(x) > half - 2 - rad || Math.abs(z) > half - 2 - rad) return false;
    if (sdf(x, z) < rad + 1.2 || SHP.corridor(x, z, rad) || !flat(x, z, rad)) return false;
    for (const k of keep) if (Math.hypot(x - k.x, z - k.z) < k.r + rad) return false;
    for (const p of placed) if (Math.hypot(x - p.x, z - p.z) < p.r + rad + 2.6) return false;
    if (PLAN.blocks(x, z, Math.max(1, rad * 0.8), R.ROUTE | R.GATE | R.SPAWN)) return false;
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
      emitters.push({ kind, x: x + ex * c + ez * sn, y: ey + hAt(x, z), z: z - ex * sn + ez * c, rate, acc: Math.random() });
    }
  };
  const addProp = (name, x, z, yawI) => {
    if (sdf(x, z) < 0.8 || SHP.corridor(x, z, 0.5) || PLAN.blocks(x, z, 1.3, R.ROUTE | R.GATE | R.SPAWN) || !flat(x, z, 1)) return;
    b.at(x, hAt(x, z), z, yawI * HP2);
    const fp = PROPS[name](b, P, rng, horror);
    propDetail(name, b, P, rng, horror);
    addStatic(fp, x, z, yawI);
  };
  const addBreakable = (kind, x, z, yawI = 0) => {
    if (sdf(x, z) < 0.8 || SHP.corridor(x, z, 0.5) || PLAN.blocks(x, z, 1.2, R.ROUTE | R.GATE | R.SPAWN) || !flat(x, z, 0.3)) return;
    const bb = new Builder(P);
    const fp = BREAKABLES[kind](bb, P, rng, horror);
    const mesh = bb.build(WMAT);
    mesh.position.set(x, hAt(x, z), z); mesh.rotation.y = yawI * HP2;
    scene.add(mesh);
    const hx = yawI % 2 ? fp.hz : fp.hx, hz = yawI % 2 ? fp.hx : fp.hz;
    obstacles.push({ ...fp, x, z, hx, hz, alive: true, mesh, kind });
    placed.push({ x, z, r: Math.max(hx, hz) });
  };
  const addOwnBreak = (x, z, yaw, fp, buildFn) => {
    const bb = new Builder(P);
    buildFn(bb);
    const mesh = bb.build(WMAT);
    const y0 = fp.y0 !== undefined ? fp.y0 : hAt(x, z);
    mesh.position.set(x, y0, z); mesh.rotation.y = yaw;
    scene.add(mesh);
    obstacles.push({ ...fp, x, z, y0, alive: true, _adopted: true, mesh });
    placed.push({ x, z, r: Math.max(fp.hx, fp.hz) });
  };

  const vendorAt = (x, z, yawI, ob) => { const yaw = yawI * HP2, c = Math.cos(yaw), sn = Math.sin(yaw); spots.vendors.push({ x: x + 0.5 * c - 1.35 * sn, z: z - 0.5 * sn - 1.35 * c, yaw, ob }); };

  // avenue paving
  const pave = horror ? P.stoneD : P.stone;
  // The old ground plan is a square grid. Its flat pieces (paving, kerbs, markings, worn paths) are only laid where the shape really is a street
  // running the same way; across a plaza or a court they are left out, and long strips are cut into lengths so each is judged where it lies.
  const box0 = b.box.bind(b);
  const streetish = (x, z, ax, az) => { const lim = SHP.kind === 'ringroad' ? 40 : 10.5, s = sdf(x, z); if (s < 0.6 || s > lim) return false; const a = sdf(x + ax * 7, z + az * 7), c = sdf(x - ax * 7, z - az * 7); return a > 0.3 && c > 0.3 && a < lim + 3 && c < lim + 3; };
  b.box = (c, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    if (h > 0.14 || (Math.abs(x) < 1.3 && w < 3 && d < 3)) return box0(c, w, h, d, x, y, z, rx, ry, rz); // solid things and the tram line are not paving
    const alongZ = d >= w, L = alongZ ? d : w, ax = alongZ ? 0 : 1, az = alongZ ? 1 : 0;
    if (L <= 8) return streetish(x, z, ax, az) ? box0(c, w, h, d, x, y, z, rx, ry, rz) : b;
    const n = Math.ceil(L / 4), l = L / n;
    for (let i = 0; i < n; i++) { const o = -L / 2 + (i + 0.5) * l, px = x + ax * o, pz = z + az * o; if (streetish(px, pz, ax, az)) box0(c, alongZ ? w : l + 0.02, h, alongZ ? l + 0.02 : d, px, y, pz, rx, ry, rz); }
    return b;
  };
  b.box(pave, AV * 2 - 0.8, 0.02, half * 2 - 2, 0, 0.008, 0); b.box(pave, half * 2 - 2, 0.02, AV * 2 - 0.8, 0, 0.009, 0);
  if (hasRing) for (const s of [1, -1]) { b.box(pave, 5, 0.02, RING * 2 + 5, s * RING, 0.0075, 0); b.box(pave, RING * 2 + 5, 0.02, 5, 0, 0.0076, s * RING); for (const e of [1, -1]) { b.box(mk, 0.14, 0.03, RING * 2, s * (RING + e * 2.6), 0.016, 0); b.box(mk, RING * 2, 0.03, 0.14, 0, 0.016, s * (RING + e * 2.6)); } }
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
    // (rails are laid further down, along the line the tram actually takes)
    for (let i = 0; i < 44; i++) {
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
    // trench lines: sandbagged scars across two blocks (breakable sandbag clusters line the trench)
    if (horror) for (const [sx, sz] of [[1, -1], [-1, 1]]) {
      const x0 = sx * (q + 5), z0 = sz * (q + len * 0.55);
      b.box(dark, len * 0.6, 0.014, 1.3, x0 + sx * len * 0.3, 0.012, z0);
      for (let g0 = 0; g0 < 3; g0++) for (const s of [1, -1]) {
        const bx = x0 + sx * (g0 * 3 + 1.5) * (len * 0.6 / 9), bz = z0 + s * 0.9;
        if (!fits(bx, bz, 1.4)) { gr.range(-0.2, 0.2); continue; }
        const ry = gr.range(-0.14, 0.14);
        addOwnBreak(bx, bz, ry, { hx: 1.25, hz: 0.34, h: 0.52, hp: 95, kind: 'dwall', colors: [0x4a463e, 0x625c50], scrap: 1 }, (bb) => {
          for (let j = -1; j <= 1; j++) {
            bb.rbox(0x4a463e, 0.86, 0.28, 0.44, j * 0.84, 0.14, 0, 0.09);
            if (j !== 1) bb.rbox(0x5c564c, 0.82, 0.24, 0.4, j * 0.84 + 0.42, 0.38, 0, 0.08);
          }
        });
      }
    }
  }
  for (let i = -half + 4; i < half - 3; i += 5) { if (Math.abs(i) < 9) continue; b.box(horror ? P.accent : P.cloth2, 0.24, 0.03, 1.8, 0, 0.02, i); b.box(horror ? P.accent : P.cloth2, 1.8, 0.03, 0.24, i, 0.02, 0); }

  b.box = box0;
  // Paving that follows the shape: a strip down every lane (only where it is a lane, not where it runs through a plaza), and a kerb ring round every plaza.
  for (const p of SHP.prims) {
    if (p[0] === 1) {
      const bx = p[3] - p[1], bz = p[4] - p[2], L = Math.hypot(bx, bz); if (L < 6) continue;
      const yaw = Math.atan2(bx, bz), n = Math.ceil(L / 3), axial = (Math.abs(bx) < 0.5 && Math.abs(p[1]) < 1) || (Math.abs(bz) < 0.5 && Math.abs(p[2]) < 1);
      if (axial) continue; // the avenues already pave these
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = p[1] + bx * t, z = p[2] + bz * t, s = sdf(x, z); if (s < 1 || s > p[5] + 2.2) continue; b.box(pave, p[5] * 2 - 1.2, 0.02, L / n + 0.06, x, 0.0105, z, 0, yaw, 0); if (i % 2) b.box(mk, 0.2, 0.03, (L / n) * 0.55, x, 0.019, z, 0, yaw, 0); }
    } else if (p[0] === 0 && p[3] > 14) {
      const n = Math.round(p[3] * 0.9);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = p[1] + Math.cos(a) * (p[3] - 2.4), z = p[2] + Math.sin(a) * (p[3] - 2.4), s = sdf(x, z); if (s < 1.2 || s > 4.4) continue; b.box(i % 2 ? mk : pave, 1.5, 0.025, 0.4, x, 0.013, z, 0, Math.PI / 2 - a, 0); }
    }
  }

  // centerpiece on its plaza (PointLight is always present so NUM_POINT_LIGHTS stays constant across all missions)
  const cpos = opts.center === undefined ? [0, 0] : opts.center;
  let centerpiece = null;
  {
    const pl = new THREE.PointLight(horror ? P.glow : 0xffe6b0, cpos ? (horror ? 22 : 14) : 0, 26, 1.5);
    if (cpos) pl.position.set(cpos[0], 6, cpos[1]);
    scene.add(pl);
  }
  if (cpos) {
    centerpiece = PLACE && PLACE.center && PLACE_CENTER[PLACE.center] ? PLACE_CENTER[PLACE.center](P, horror) : buildCenterpiece(arenaId, P, horror);
    centerpiece.group.position.set(cpos[0], 0, cpos[1]);
    centerpiece.group.traverse((/** @type {any} */ o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(centerpiece.group); centerpiece.group.userData.turns = true; // (parts of it move by themselves: tests/supports.browser.mjs)
    for (const bx of centerpiece.boxes) obstacles.push({ x: cpos[0] + bx.x, z: cpos[1] + bx.z, hx: bx.hx, hz: bx.hz, h: bx.h, alive: true });
    placed.push({ x: cpos[0], z: cpos[1], r: 5.5 });
    keep.push({ x: cpos[0], z: cpos[1], r: 8.5 });
    lightPool(cpos[0], cpos[1], 15, horror ? P.glow : 0xfff0c8, horror ? 0.3 : 0.26);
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
  [[1, 1], [-1, 1], [1, -1], [-1, -1], [1.62, 0.5], [-1.62, 0.5], [1.62, -0.5], [-1.62, -0.5], [0.5, 1.62], [-0.5, 1.62], [0.5, -1.62], [-0.5, -1.62]].forEach(([sx, sz], i) => {
    const x = sx * q + rng.range(-2, 2), z = sz * q + rng.range(-2, 2);
    if (!fits(x, z, 3.2)) return;
    if (LAY === 'open' && i < 4) return;
    const name = opts.sets ? opts.sets[i % opts.sets.length] : sp[(i + (seed % 4)) % sp.length], yawI = rng.int(0, 3);
    b.at(x, hAt(x, z), z, yawI * HP2);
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
    if (hasRing && (Math.abs(Math.abs(gx) - RING) < 4.4 || Math.abs(Math.abs(gz) - RING) < 4.4)) continue; // keep the ring road open
    if (rng() < SKIP) continue;
    if (!mask(gx, gz)) continue;
    const x = gx + rng.range(-0.9, 0.9), z = gz + rng.range(-0.9, 0.9);
    if (!fits(x, z, 1.4)) continue;
    const yawI = Math.abs(gx) < Math.abs(gz) ? (gx > 0 ? 3 : 1) : (gz > 0 ? 2 : 0);
    if (rng() < 0.22) { addBreakable('dstall', x, z, yawI); vendorAt(x, z, yawI, obstacles[obstacles.length - 1]); }
    else if (rng() < 0.44) addBreakable(rng.pick(breakBag), x, z, yawI);
    else {
      const pn = rng.pick(bag); addProp(pn, x, z, yawI); if (pn === 'stall' || pn === 'booth' || pn === 'counter' || pn === 'spice') vendorAt(x, z, yawI, null);
      // sometimes a small breakable tucked beside it
      if (rng() < 0.4) { const bx = x + rng.sign() * 2.6, bz = z + rng.sign() * 2.6; if (fits(bx, bz, 0.2) && Math.abs(bx) > AV + 1.2 && Math.abs(bz) > AV + 1.2) addBreakable(rng.pick(['dpot', 'dsign', 'dkeg', 'dcrate']), bx, bz, rng.int(0, 3)); }
    }
  }
  b.at();
  // ---------- cover and height: low walls stop shots, plinths stop feet but not shots, bridges cross overhead ----------
  {
    const lr = makeRng(seed * 23 + 9);
    const freeN = (x, z, rad, n0) => {
      if (Math.abs(x) > half - 2 - rad || Math.abs(z) > half - 2 - rad) return false;
    if (sdf(x, z) < rad + 1.2 || SHP.corridor(x, z, rad) || hAt(x, z) > 0 || !flat(x, z, rad + 1)) return false;
      // solid cover never stands on the line of a lane, plaza or not: that line is where the route to the next quarter runs
      for (const p of SHP.prims) { if (p[0] !== 1) continue; const bx = p[3] - p[1], bz = p[4] - p[2]; let t = ((x - p[1]) * bx + (z - p[2]) * bz) / (bx * bx + bz * bz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; if (Math.hypot(x - p[1] - bx * t, z - p[2] - bz * t) < rad + 4.2) return false; }
      for (const k of keep) if (Math.hypot(x - k.x, z - k.z) < k.r + rad) return false;
      // every route arrives at the centrepiece and at the drop point: nothing solid stands in the ring round them, or two pieces of
      // cover a few steps apart squeeze the way in to less than its width
      if (Math.hypot(x - cpos[0], z - cpos[1]) < 22 + rad) return false;
      if (opts.spawn && Math.hypot(x - opts.spawn[0], z - opts.spawn[1]) < 13 + rad) return false;
      for (let i = 0; i < n0; i++) { const p = placed[i]; if (Math.hypot(x - p.x, z - p.z) < p.r + rad + 0.4) return false; }
      return true;
    };
    const wallRun = (x0, z0, alongX, n, brk) => {
      const n0 = placed.length, yawI = alongX ? 0 : 1;
      for (let i = 0; i < n; i++) {
        const x = x0 + (alongX ? i * 3.04 : 0), z = z0 + (alongX ? 0 : i * 3.04);
        if (!freeN(x, z, 1.0, n0)) continue;
        if (brk) addBreakable(brk, x, z, yawI); else { b.at(x, 0, z, yawI * HP2); addStatic(lowWall(b, P, lr, horror), x, z, yawI); b.at(); }
      }
    };
    const addPlinth = (x, z, w, d) => { if (!freeN(x, z, Math.max(w, d) / 2, placed.length)) return; b.at(x, 0, z, 0); addStatic(plinth(b, P, lr, horror, w, d), x, z, 0); b.at(); };
    const addBridge = (x, z, alongX, span) => {
      if (!freeN(x + (alongX ? span / 2 : 0), z + (alongX ? 0 : span / 2), 0.8, placed.length) || !freeN(x - (alongX ? span / 2 : 0), z - (alongX ? 0 : span / 2), 0.8, placed.length)) return;
      b.at(x, 0, z, alongX ? 0 : HP2);
      for (const p of bridge(b, P, horror, span)) { const wx = x + (alongX ? p.x : 0), wz = z + (alongX ? 0 : -p.x); obstacles.push({ x: wx, z: wz, hx: p.hx, hz: p.hz, h: p.h, alive: true }); placed.push({ x: wx, z: wz, r: 0.8 }); }
      b.at();
    };
    // dash lanes: painted chevrons down a clear run; dashing along one gives pep back
    const lane = (x, z, hx, hz) => {
      lanes.push({ x, z, hx, hz });
      const alongX = hx > hz, L = alongX ? hx : hz, col = horror ? P.accent : P.cloth3;
      for (let d = -L + 2; d < L - 1; d += 5.5) for (const s of [1, -1]) if (!horror) { for (let k = 0; k < 2; k++) { const fx = x + (alongX ? d + k * 0.9 : s * (0.3 + k * 0.1)), fz = z + (alongX ? s * (0.3 + k * 0.1) : d + k * 0.9); b.cyl(col, 0.2, 0.2, 0.03, 8, fx, 0.021, fz); for (let t = -1; t <= 1; t++) b.cyl(col, 0.07, 0.07, 0.03, 6, fx + (alongX ? 0.28 : t * 0.15), 0.021, fz + (alongX ? t * 0.15 : 0.28)); } } else b.box(col, 0.9, 0.03, 0.22, x + (alongX ? d + 0.3 : s * 0.34), 0.021, z + (alongX ? s * 0.34 : d + 0.3), 0, alongX ? s * 0.9 + HP2 : s * -0.9, 0);
    };
    const W = (k) => (k % 2 ? 'dwall' : null); // alternate breakable and solid
    switch (LAY) {
      case 'piers':
        for (const lx of [16.75, 32.75]) for (const sx of [1, -1]) {
          lane(sx * lx, 0, 2.2, half - 8);
          [-40, -16, 12, 36].forEach((z, i) => wallRun(sx * (lx + (i % 2 ? 0.4 : -3.4)), z + (sx > 0 ? 6 : 0), true, 2, W(i)));
        }
        for (const z of [-26, 26]) for (const sx of [1, -1]) addBridge(sx * 16.75, z, true, 10.6);
        for (const sx of [1, -1]) for (const z of [-44, 44]) addPlinth(sx * 16.75, z, 5, 4);
        break;
      case 'ring':
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8, x = Math.cos(a) * 24.2, z = Math.sin(a) * 24.2; wallRun(x - (Math.abs(Math.cos(a)) < 0.7 ? 1.5 : 0), z - (Math.abs(Math.cos(a)) < 0.7 ? 0 : 1.5), Math.abs(Math.cos(a)) < 0.7, 2, W(k)); }
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; addPlinth(Math.cos(a) * 38.2, Math.sin(a) * 38.2, 5, 5); }
        for (let k = 0; k < 4; k++) { const a = k * HP2; lane(Math.cos(a) * 30, Math.sin(a) * 30, k % 2 ? 2 : 16, k % 2 ? 16 : 2); }
        break;
      case 'line':
        for (const cz of [15.5, 30.5, 45.5]) for (const sz of [1, -1]) {
          lane(0, sz * cz, half - 8, 2);
          [-38, -14, 14, 38].forEach((x, i) => wallRun(x, sz * cz - 1.5, false, 1, W(i + (sz > 0 ? 1 : 0))));
        }
        for (const sz of [1, -1]) for (const x of [-24, 24]) addBridge(x, sz * 15.5, false, 9.4);
        for (const sx of [1, -1]) for (const sz of [1, -1]) addPlinth(sx * 24, sz * 45.5, 4.4, 3.6);
        break;
      case 'open':
        for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 + 0.3; addPlinth(Math.cos(a) * 31, Math.sin(a) * 31, 4.4, 4.4); }
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39, ax = Math.abs(Math.cos(a)) < 0.7; wallRun(Math.cos(a) * 21 - (ax ? 1.5 : 0), Math.sin(a) * 21 - (ax ? 0 : 1.5), ax, 2, W(k)); }
        for (let k = 0; k < 4; k++) { const a = k * HP2 + Math.PI / 4; lane(Math.cos(a) * 26, Math.sin(a) * 26, k % 2 ? 2 : 10, k % 2 ? 10 : 2); }
        break;
      case 'maze':
        for (let i = 0, t = 0; i < 34 && t < 500; t++) {
          const gx = (lr.int(-5, 5) + 0.5) * STEP, gz = lr.int(-5, 5) * STEP, ax = lr.chance(0.5);
          const x = ax ? gz : gx, z = ax ? gx : gz;
          if (Math.abs(x) < AV + 3 || Math.abs(z) < AV + 3 || Math.abs(Math.abs(x) - RING) < 4 || Math.abs(Math.abs(z) - RING) < 4) continue;
          wallRun(x - (ax ? 1.5 : 0), z - (ax ? 0 : 1.5), ax, 2, W(i)); i++;
        }
        for (const s of [1, -1]) { addBridge(s * RING, 14, true, 7.4); addBridge(14, s * RING, false, 7.4); lane(s * RING, 0, 2.2, RING - 4); lane(0, s * RING, RING - 4, 2.2); }
        break;
      case 'halls':
        for (const s of [1, -1]) for (let d = -half + 5; d < half - 4; d += 3.04) {
          if (Math.abs(d) < AV + 2.5 || Math.abs(Math.abs(d) - RING) < 3.6 || band(d, 18, 7.5, 10.6)) continue;
          wallRun(s * 27, d, false, 1, null); wallRun(d, s * 27, true, 1, null);
        }
        for (const sx of [1, -1]) for (const sz of [1, -1]) { addPlinth(sx * 14, sz * 14, 5, 5); wallRun(sx * 44 - 1.5, sz * 44, true, 2, 'dwall'); }
        for (const s of [1, -1]) { lane(s * RING, 0, 2.2, RING - 4); lane(0, s * RING, RING - 4, 2.2); }
        break;
      case 'gauntlet':
        [-44, -30, -16, 16, 30, 44].forEach((z, i) => { const s = i % 2 ? 1 : -1; wallRun(s > 0 ? 2.6 : -8.7, z, true, 3, W(i)); });
        for (const z of [-23, 23]) addBridge(0, z, true, AV * 2 + 3.6);
        for (const sx of [1, -1]) for (const z of [-37, 0, 37]) addPlinth(sx * 13.5, z, 4, 6);
        for (const s of [1, -1]) lane(s * RING, 0, 2.2, RING - 4);
        break;
      case 'parade':
        for (const sx of [1, -1]) for (let z = -half + 9; z < half - 9; z += 12.2) { if (Math.abs(z) < AV + 3) continue; wallRun(sx * (AV + 1.7), z, false, 2, 'dwall'); }
        for (const sx of [1, -1]) for (const z of [-30, -10, 10, 30]) addPlinth(sx * 13, z, 4.4, 5);
        for (const z of [-20, 20]) addBridge(0, z, true, AV * 2 + 5.4);
        lane(0, 0, 2, half - 8);
        break;
      default: // cross
        for (const sx of [1, -1]) for (const sz of [1, -1]) {
          wallRun(sx * 12 - 1.5, sz * (AV + 2.2), true, 2, sx * sz > 0 ? 'dwall' : null); wallRun(sx * (AV + 2.2), sz * 21 - 1.5, false, 2, sx * sz > 0 ? null : 'dwall');
          addPlinth(sx * 17, sz * 17, 5, 5);
        }
        for (const s of [1, -1]) { addBridge(s * 24, 0, false, AV * 2 + 3.6); lane(s * RING, 0, 2.2, RING - 4); lane(0, s * RING, RING - 4, 2.2); }
    }
    // things to set off on purpose: bells, hanging signs, carts to tip into cover
    for (const [kind, count] of /** @type {[string, number][]} */ ([['icart', 4], ['isign', 3], ['ibell', 2]])) for (let i = 0, t = 0; i < count && t < 200; t++) {
      const onX = lr.chance(0.5), off = (AV + 2.7) * lr.sign(), along = lr.range(9, half - 9) * lr.sign();
      const x = onX ? off : along, z = onX ? along : off;
      if (LAY === 'parade' && Math.abs(x) < 9) continue;
      if (!freeN(x, z, 1.7, placed.length)) continue;
      const yawI = onX ? (off > 0 ? 3 : 1) : (off > 0 ? 2 : 0);
      spots.interactive.push({ kind, x, z, yawI }); placed.push({ x, z, r: 1.7 }); i++;
    }
  }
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
    mesh.position.set(x, hAt(x, z), z);
    scene.add(mesh);
    obstacles.push({ x, z, hx: 0.46, hz: 0.46, h: 1.25, alive: true, hp: 22, explosive: true, mesh, colors: horror ? [0xd8442f, 0x4a5160] : [0xd8442f, 0xfffbe8, 0xff8ab0], jam: !horror });
    placed.push({ x, z, r: 0.5 });
    i++;
  }
  // ---------- street furniture: lots of small things to smash through ----------
  {
    const r2 = makeRng(seed * 17 + 3);
    let n = 0;
    // food court, garden, back alley, stage
    const DIST = [['dchair', 'dchair', 'dchair', 'dsoda', 'dbin'], ['dplanter', 'dplanter', 'dplanter', 'dlantern', 'dballoon'], ['dflour', 'dsoda', 'dfryer', 'dbin', 'dflour'], ['dballoon', 'dballoon', 'dlantern', 'dchair', 'dfryer']];
    { const tint = horror ? [0x2c2a2e, 0x232a26, 0x2a2622, 0x2a2430] : [0xf4e6cc, 0xd4e4ba, 0xdcd2c6, 0xf2d6dc], q0 = AV + 5, len = half - q0 - 6; for (let qi = 0; qi < 4; qi++) { const sx = qi & 1 ? 1 : -1, sz = qi & 2 ? 1 : -1; b.rbox(tint[qi], len, 0.012, len, sx * (q0 + len / 2), 0.004, sz * (q0 + len / 2), 0.004); } }
    for (let i = 0; i < 1900 && n < (LAY === 'open' ? 110 : 190); i++) {
      const x = r2.range(-half + 3, half - 3), z = r2.range(-half + 3, half - 3);
      if (Math.abs(x) < AV + 0.8 || Math.abs(z) < AV + 0.8 || (hasRing && (Math.abs(Math.abs(x) - RING) < 2.3 || Math.abs(Math.abs(z) - RING) < 2.3))) continue;
      if (LAY === 'parade' && Math.abs(x) < 8) continue;
      const kerb = Math.min(Math.abs(Math.abs(x) - (AV + 1.5)), Math.abs(Math.abs(z) - (AV + 1.5))) < 0.8;
      if (!kerb && r2.chance(0.5)) continue;
      if (!fits(x, z, 0.6)) continue;
      let clear = true;
      for (const p of placed) if (Math.hypot(x - p.x, z - p.z) < p.r + 0.9) { clear = false; break; }
      if (!clear) continue;
      const kind = kerb ? r2.pick(['dlantern', 'dbin', 'dplanter', 'dchair', 'dchair', 'dplanter']) : r2.pick(DIST[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]);
      addBreakable(kind, x, z, r2.int(0, 3)); n++;
    }
  }

  // ---------- ground clutter (no collision) ----------
  const HP = Math.PI / 2;
  for (let i = 0; i < 380; i++) {
    const x = rng.range(-half + 1, half - 1), z = rng.range(-half + 1, half - 1);
    if (Math.abs(x) < AV + 0.6 || Math.abs(z) < AV + 0.6 || i % 3 === 0) continue; // keep the avenues clear
    b.at(x, hAt(x, z), z, rng.range(0, 6.28));
    const k = rng.int(0, 6);
    if (horror) {
      if (k === 0) { b.box(P.stoneD, 0.5, 0.16, 0.36, 0, 0.08, 0); b.box(P.stone, 0.3, 0.12, 0.24, 0.3, 0.06, 0.2, 0, 0.6, 0); b.box(P.stoneD, 0.14, 0.08, 0.14, -0.3, 0.04, 0.26); }
      else if (k === 1) { for (let j = 0; j < 4; j++) b.cyl(P.accent, 0.035, 0.035, 0.14, 5, j * 0.13 - 0.2, 0.04, (j % 2) * 0.12, HP, j * 0.9, 0); }
      else if (k === 2) b.cyl(0x0c0a0c, rng.range(0.5, 1.1), rng.range(0.5, 1.1), 0.02, 9, 0, 0.012, 0);
      else if (k === 3) { b.cyl(P.metalD, 0.05, 0.05, rng.range(1.2, 2.6), 5, 0, 0.05, 0, HP, 0, 0); b.cyl(P.metalD, 0.08, 0.08, 0.12, 6, 0, 0.05, 0.4, HP); }
      else if (k === 4) { b.box(P.metal, 0.5, 0.1, 0.3, 0, 0.05, 0, 0, 0, 0.1); b.box(P.metalD, 0.1, 0.34, 0.1, 0.2, 0.16, 0, 0, 0, 0.5); if (rng.chance(0.5)) b.gbox(P.glow, 1.5, 0.06, 0.06, 0.06, -0.15, 0.13, 0); }
      else if (k === 5) { b.box(P.cloth1, 0.7, 0.02, 0.5, 0, 0.014, 0); b.box(P.cloth2, 0.2, 0.022, 0.5, 0.1, 0.015, 0); }
      else { b.cyl(P.metal, 0.14, 0.14, 0.2, 7, 0, 0.1, 0, HP * rng.int(0, 1)); b.cyl(P.accent, 0.145, 0.145, 0.05, 7, 0, 0.1, 0, 0); }
    } else {
      if (k === 0) { const c = [P.food1, P.cloth3, P.cloth2, P.accent][rng.int(0, 3)]; for (let j = 0; j < 3; j++) { const fx_ = (j - 1) * 0.2, fz = (j % 2) * 0.16; b.cyl(P.plant, 0.025, 0.025, 0.3, 4, fx_, 0.15, fz); b.ball(c, 0.09, 0, fx_, 0.33, fz); b.ball(P.glow, 0.04, 0, fx_, 0.37, fz); } }
      else if (k === 1) { b.ball(P.food1, 0.14, 0, 0, 0.13, 0); b.ball(P.food2, 0.12, 0, 0.26, 0.11, 0.1); b.cyl(P.plantD, 0.02, 0.02, 0.08, 4, 0, 0.28, 0); }
      else if (k === 2) { b.box(P.cloth2, 0.4, 0.02, 0.4, 0, 0.014, 0); b.box(P.cloth1, 0.4, 0.022, 0.07, 0, 0.015, 0.1); b.box(P.cloth1, 0.07, 0.022, 0.4, 0.1, 0.015, 0); }
      else if (k === 3) { for (let j = 0; j < 4; j++) b.cone(j % 2 ? P.plant : P.plantD, 0.05, 0.26, 4, (j - 1.5) * 0.09, 0.13, (j % 2) * 0.08, 0, 0, (j - 1.5) * 0.2); }
      else if (k === 4) { for (let j = 0; j < 5; j++) b.box(j % 2 ? P.wood : P.cloth3, 0.06, 0.04, 0.06, rng.range(-0.3, 0.3), 0.02, rng.range(-0.3, 0.3)); }
      else if (k === 5) b.cyl([P.food1, P.food2, P.food3][rng.int(0, 2)], rng.range(0.3, 0.6), rng.range(0.3, 0.6), 0.02, 9, 0, 0.012, 0);
      else { b.cyl(P.cloth2, 0.16, 0.12, 0.2, 8, 0, 0.1, 0); b.cyl(P.food2, 0.13, 0.13, 0.02, 8, 0, 0.2, 0); b.cyl(P.cloth1, 0.015, 0.015, 0.3, 4, 0.06, 0.3, 0, 0, 0, -0.3); }
    }
  }
  b.at();
  // dressing the market: bunting and string lights over the roads, flower beds at the kerbs, picnics on the grass, balloons in the sky
  {
    const dr = makeRng(seed * 9 + 2), flag = horror ? [P.cloth2, P.metalD, P.accent, P.cloth1, P.metal] : [P.cloth2, P.cloth3, P.accent, 0xffd84a, 0x6fd0ff];
    const poleOk = (px, pz) => sdf(px, pz) >= 1.3 && !SHP.corridor(px, pz, 0.35) && !PLAN.blocks(px, pz, 1.0, R.ROUTE | R.GATE | R.SPAWN) && flat(px, pz, 0.5) && !placed.some((p) => Math.hypot(px - p.x, pz - p.z) < p.r + 0.8);
    const bunting = (ax, az, bx, bz, hgt) => {
      if (hAt(ax, az) > 0 || hAt(bx, bz) > 0 || hAt((ax + bx) / 2, (az + bz) / 2) > 0) return; // (raised ground has its own dressing)
      if (!poleOk(ax, az) || !poleOk(bx, bz)) return;
      for (const [px, pz] of [[ax, az], [bx, bz]]) {
        b.cyl(horror ? P.metalD : P.woodD, 0.07, 0.09, hgt, 6, px, hgt / 2, pz, 0, 0, horror ? dr.range(-0.08, 0.08) : 0);
        if (horror) b.gbox(P.glow, 1.8, 0.14, 0.14, 0.14, px, hgt + 0.08, pz); else b.ball(0xffd84a, 0.12, 0, px, hgt + 0.08, pz);
        obstacles.push({ x: px, z: pz, hx: 0.18, hz: 0.18, h: hgt + 0.2, alive: true, post: true });
        placed.push({ x: px, z: pz, r: 0.4 });
      }
      const n = 11, yaw = Math.atan2(bx - ax, bz - az);
      for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = hgt - Math.sin(t * Math.PI) * 0.9; if (horror) { if (dr.chance(0.3)) continue; b.box(flag[i % flag.length], 0.3, 0.5 + (i % 3) * 0.16, 0.03, x, y - 0.3 - (i % 3) * 0.08, z, 0, yaw + HP2, dr.range(-0.2, 0.2)); b.box(0x101114, 0.5, 0.03, 0.03, x, y, z, 0, yaw + HP2, 0); if (i % 3 === 0) b.gball(P.glow, 2, 0.06, 0, x, y - 0.04, z); } else { b.cone(flag[i % flag.length], 0.2, 0.42, 3, x, y - 0.2, z, Math.PI, yaw, 0); if (i % 2) b.gball(0xffe6a0, 1.5, 0.07, 0, x, y + 0.04, z); } }
      // the line itself, pole top to pole top, so the flags hang from something (and come down with it: supports.js)
      const L = Math.hypot(bx - ax, bz - az) / n;
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y0 = hgt - Math.sin(t0 * Math.PI) * 0.9, y1 = hgt - Math.sin(t1 * Math.PI) * 0.9, tm = (t0 + t1) / 2; b.box(horror ? 0x101114 : 0xf4e8d0, Math.hypot(L, y1 - y0) + 0.02, 0.025, 0.025, ax + (bx - ax) * tm, (y0 + y1) / 2, az + (bz - az) * tm, 0, yaw + HP2, Math.atan2(y0 - y1, L)); }
    };
    for (let d = 12; d < half - 5; d += 13) for (const s of [1, -1]) { bunting(-AV - 0.5, s * d, AV + 0.5, s * d, 3.6); bunting(s * d, -AV - 0.5, s * d, AV + 0.5, 3.6); }
    if (hasRing) for (let d = -RING + 9; d < RING - 6; d += 17) for (const s of [1, -1]) { if (Math.abs(d) < AV + 4) continue; bunting(s * RING - 3.5, d, s * RING + 3.5, d, 3.2); bunting(d, s * RING - 3.5, d, s * RING + 3.5, 3.2); }
    // flower beds along the kerbs
    const fl = [0xff5a7a, 0xffd84a, 0xc48aff, 0xfffbe8, 0xff9a3c];
    for (let i = 0; i < 150; i++) {
      const side = dr.int(0, 3), along = dr.range(AV + 2, half - 4) * dr.sign(), off = (AV + 1.0) * dr.sign();
      const x = side < 2 ? off : along, z = side < 2 ? along : off;
      if (hAt(x, z) > 0) continue;
      if (horror) { b.torus(P.metalD, 0.28, 0.025, x, 0.28, z, 0, side < 2 ? 0 : HP2, 0, 7); b.torus(P.metal, 0.28, 0.025, x + (side < 2 ? 0 : 0.3), 0.28, z + (side < 2 ? 0.3 : 0), 0, side < 2 ? 0 : HP2, 0, 7); for (let k = 0; k < 2; k++) b.cyl(P.metalD, 0.02, 0.02, dr.range(0.4, 0.8), 4, x + dr.range(-0.3, 0.3), 0.3, z + dr.range(-0.3, 0.3), dr.range(-0.3, 0.3), 0, dr.range(-0.3, 0.3)); if (dr.chance(0.2)) b.gbox(P.glow, 1.6, 0.06, 0.06, 0.06, x, 0.1, z); continue; }
      b.ball(P.plant, 0.3, 0, x, 0.1, z, 1.4, 0.5, 1.2);
      for (let k = 0; k < 3; k++) { const fx_ = x + dr.range(-0.3, 0.3), fz = z + dr.range(-0.3, 0.3), fh = dr.range(0.3, 0.55); b.cyl(P.plant, 0.02, 0.02, fh, 4, fx_, fh / 2, fz); b.ball(dr.pick(fl), 0.1, 0, fx_, fh + 0.04, fz); b.ball(0xffd84a, 0.04, 0, fx_, fh + 0.1, fz); }
    }
    // picnic blankets (flat on the ground) with a breakable wicker basket / supply box on top
    for (let i = 0, t = 0; i < 16 && t < 400; t++) {
      const x = dr.range(-half + 6, half - 6), z = dr.range(-half + 6, half - 6);
      if (Math.abs(x) < AV + 3 || Math.abs(z) < AV + 3 || (hasRing && (Math.abs(Math.abs(x) - RING) < 4 || Math.abs(Math.abs(z) - RING) < 4)) || !fits(x, z, 1.6)) continue;
      let clear = true; for (const p of placed) if (Math.hypot(x - p.x, z - p.z) < p.r + 1.6) { clear = false; break; }
      if (!clear) continue;
      const c1 = dr.pick([0xd8442f, 0x6fb0e0, 0x7fc24a]), yaw = dr.range(0, 1.5), gy0 = hAt(x, z);
      b.at(x, gy0, z, yaw);
      if (horror) {
        b.box(P.cloth2, 2.4, 0.02, 2.4, 0, 0.014, 0); b.box(P.cloth1, 2.4, 0.022, 0.3, 0, 0.016, 0.6);
        b.at();
        addOwnBreak(x, z, yaw, { hx: 0.72, hz: 0.62, h: 0.45, y0: gy0, hp: 50, kind: 'dcrate', sparks: true, colors: [P.metalD, P.metal, P.accent], scrap: 2 }, (bb) => {
          bb.cbox(P.metalD, 0.7, 0.36, 0.44, 0.35, 0.2, 0.2, 0.04); bb.box(P.accent, 0.3, 0.1, 0.02, 0.35, 0.24, 0.43);
          for (let u = 0; u < 4; u++) bb.cyl(P.accent, 0.04, 0.04, 0.18, 5, -0.42 + u * 0.14, 0.05, -0.25, HP2, u, 0);
          bb.cyl(P.metal, 0.16, 0.16, 0.3, 7, -0.4, 0.15, 0.35);
        });
        i++; continue;
      }
      b.box(0xfffbe8, 2.4, 0.02, 2.4, 0, 0.014, 0); for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) if ((u + v) % 2 === 0) b.box(c1, 0.48, 0.022, 0.48, u * 0.48, 0.016, v * 0.48);
      b.at();
      const fruitCol = dr.pick(fl);
      addOwnBreak(x, z, yaw, { hx: 0.72, hz: 0.62, h: 0.48, y0: gy0, hp: 40, kind: 'dcrate', colors: [P.wood, 0xfffbe8, c1], scrap: 2 }, (bb) => {
        bb.cbox(P.wood, 0.6, 0.36, 0.44, 0.35, 0.2, 0.2, 0.05); bb.torus(P.woodD, 0.24, 0.03, 0.35, 0.42, 0.2, 0, 0, 0, 8);
        bb.cyl(0xfffbe8, 0.3, 0.3, 0.03, 10, -0.35, 0.04, -0.25); bb.ball(fruitCol, 0.14, 0, -0.35, 0.14, -0.25);
        bb.ball(0xe6ac62, 0.16, 0, -0.4, 0.14, 0.35, 1.4, 0.7, 1);
      });
      i++;
    }
    // hot-air balloons hanging in the sky beyond the walls
    for (let i = 0; i < (PLACE && PLACE.indoor ? 0 : 9); i++) { // (none indoors: there is no sky over a kitchen)
      const bb = new Builder(P), a = (i / 9) * 6.283 + dr.range(0, 0.5), d = half + dr.range(9, 20), c1 = dr.pick(fl), c2 = dr.pick([0xfffbe8, 0x6fd0ff, 0xffd84a]);
      if (horror) { bb.ball(P.metalD, 1.7, 1, 0, 2.4, 0, 2.2, 1, 1); bb.cbox(P.metal, 1.2, 0.08, 1.6, -3.2, 2.4, 0, 0.02); bb.cbox(P.metal, 1.2, 1.4, 0.08, -3.2, 2.9, 0, 0.02); bb.gbox(P.glow, 2.2, 0.3, 0.2, 0.3, 3.4, 2.2, 0); bb.cbox(P.metalD, 1.2, 0.5, 0.7, 0, 0.5, 0, 0.04); bb.cyl(0x101114, 0.02, 0.02, 9, 3, 0, -4.5, 0); } else { bb.lathe(c1, [[0.6, 0], [1.9, 1.4], [2.3, 2.8], [1.7, 4.0], [0, 4.5]], 12, 0, 0, 0); } if (!horror) for (let k = 0; k < 6; k++) { const an = (k / 6) * 6.283; bb.box(c2, 0.5, 3.6, 0.08, Math.cos(an) * 2.0, 2.4, Math.sin(an) * 2.0, 0, -an + Math.PI / 2, 0); }
      if (!horror) bb.cbox(P.wood, 0.8, 0.6, 0.8, 0, -1.2, 0, 0.05); if (!horror) for (const [x, z] of [[0.36, 0.36], [-0.36, 0.36], [0.36, -0.36], [-0.36, -0.36]]) bb.cyl(P.woodD, 0.015, 0.015, 1.2, 3, x, -0.5, z);
      // on the camera's side (+x / +z) a balloon 16 up would hang in front of 20 units of floor: those ride further out
      const dd = Math.max(Math.cos(a), Math.sin(a)) > 0.25 ? d + 24 : d;
      const m = bb.build(); m.position.set(Math.cos(a) * dd, 0, Math.sin(a) * dd); scene.add(m);
      crowd.push({ m, ph: dr.range(0, 6.28), sp: dr.range(3, 6), base: dr.range(9, 15), amp: dr.range(0.5, 1.1) });
    }
  }
  // onlookers round the edge of the market: they bounce along and jump when something goes well
  {
    const cr = makeRng(seed * 5 + 11);
    for (let side = 0; side < (PLACE && PLACE.indoor ? 0 : 4); side++) for (let g2 = 0; g2 < 7; g2++) { // (no crowd beyond the walls indoors)
      const cb = new Builder(P);
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) * 1.5 + cr.range(-0.3, 0.3), z = cr.range(-0.6, 0.6), c = cr.pick([0xe8b06a, 0xf2d6a0, 0xc88a5a, 0xf7b0b8, 0xbfe0a0, 0xd8c0f0, 0xfff0d0]), s = cr.range(0.8, 1.15), ek = cr.int(0, 2);
        if (horror) { cb.cbox(P.metalD, 0.7 * s, 1.5 * s, 0.6 * s, x, 0.75 * s, z, 0.06); cb.box(0x101114, 0.5 * s, 0.9 * s, 0.05, x, 0.9 * s, z + 0.31 * s); cb.gbox(i % 4 === ek ? P.glow : P.glow2, 1.9, 0.3 * s, 0.07, 0.04, x, 1.25 * s, z + 0.33 * s); cb.cyl(P.metal, 0.05, 0.05, 0.5, 5, x + 0.2 * s, 1.7 * s, z - 0.2); cb.box(P.accent, 0.72 * s, 0.07, 0.62 * s, x, 0.2, z); continue; }
        cb.ball(c, 0.4 * s, 1, x, 0.42 * s, z, 1, 1.1, 0.9); cb.ball(c, 0.32 * s, 1, x, 1.0 * s, z + 0.06);
        for (const e of [1, -1]) {
          if (ek === 0) cb.ball(c, 0.12 * s, 0, x + e * 0.22 * s, 1.3 * s, z); else if (ek === 1) cb.cone(c, 0.09 * s, 0.4 * s, 4, x + e * 0.16 * s, 1.44 * s, z); else cb.ball(c, 0.16 * s, 0, x + e * 0.3 * s, 1.1 * s, z, 1, 1, 0.4);
          cb.box(0x2a2224, 0.06, 0.08, 0.04, x + e * 0.11 * s, 1.04 * s, z + 0.33 * s);
        }
        cb.box(cr.pick([P.cloth2, P.cloth3, P.accent]), 0.5 * s, 0.14, 0.5 * s, x, 0.72 * s, z);
        if (cr.chance(0.3)) { cb.cyl(P.woodD, 0.02, 0.02, 0.9, 4, x + 0.36, 1.3, z); cb.box(cr.pick([P.cloth2, P.cloth3]), 0.4, 0.26, 0.03, x + 0.56, 1.6, z); }
      }
      const m = cb.build();
      const along = (g2 - 3) * 16 + cr.range(-2, 2), d = half + 1.9;
      m.position.set(side < 2 ? along : (side === 2 ? d : -d), 0, side < 2 ? (side === 0 ? d : -d) : along);
      m.rotation.y = side === 0 ? Math.PI : side === 1 ? 0 : side === 2 ? -Math.PI / 2 : Math.PI / 2;
      scene.add(m); crowd.push({ m, ph: cr.range(0, 6.28), sp: cr.range(5, 8), bx: m.position.x, bz: m.position.z, nx: side === 2 ? 1 : side === 3 ? -1 : 0, nz: side === 0 ? 1 : side === 1 ? -1 : 0, fear: 0 });
    }
  }
  // distant fires beyond the walls (war layer)
  if (horror && !(PLACE && PLACE.indoor)) for (let i = 0; i < 9; i++) { const side = i % 4, along = rng.range(-half, half), d = half + rng.range(7, 15); const fx_ = side === 0 ? along : side === 1 ? along : side === 2 ? d : -d, fz = side === 0 ? d : side === 1 ? -d : along; b.gbox(0xff5a1a, 2.4, 1.6, 0.5, 1.6, fx_, 0.3, fz); b.gbox(0xffc060, 2.6, 0.7, 0.3, 0.7, fx_, 0.5, fz); emitters.push({ kind: 'bigfire', x: fx_, y: 0.6, z: fz, rate: 14, acc: 0 }); }
  // ---------- districts: named quarters with their own floor, dressing and light ----------
  const districts = [];
  {
    const names = (PLACE && PLACE.names) || DISTRICT_NAMES[arenaId] || DISTRICT_NAMES.patio, dr = makeRng(seed * 17 + 9);
    SHP.districts.forEach((d, i) => {
      const nm = names[(i === 0 ? 0 : 1 + ((i - 1 + seed) % (names.length - 1)))] || names[i % names.length], K = DISTRICT_KIND[nm[2]] || PLACE_KIND[nm[2]] || DISTRICT_KIND.plaza;
      districts.push({ id: i, name: nm[0], nameWar: nm[1], x: d.x, z: d.z, r: d.r, floor: nm[2], tint: K[horror ? 2 : 1], props: K[0] });
    });
  }
  const districtAt = (x, z) => {
    if (sdf(x, z) < -1) return null;
    let best = null, bd = 1e9;
    for (const d of districts) { const q = Math.hypot(x - d.x, z - d.z) / d.r; if (q < bd) { bd = q; best = d; } }
    return best;
  };
  const mixc = (a, c, t) => new THREE.Color(a).lerp(new THREE.Color(c), t).getHex();
  // the raised ground itself (see "height" above): one merged, static mesh for every terrace and court on the level. Each step is a
  // slab in the riser colour with a lighter plate set into its top, so the treads read as steps from the play camera; the top level
  // takes the tint of the quarter it stands in. A lit post marks each corner of a terrace and each end of a court's bank.
  if (feats.length) {
    // (war layer: the floor is near black, so the steps are mid-grey plate with a lit line in the quarter's colour along every edge)
    const hb = new Builder(P), lr = makeRng(seed * 41 + 5), side = horror ? 0x2c3442 : P.stoneD, tread = horror ? 0x4a556c : P.stone;
    for (const f of feats) {
      const D = districtAt(f.x, f.z) || districts[0], tint = D.tint, topc = mixc(horror ? 0x5a6684 : P.stone, tint, horror ? 0.3 : 0.34), court = f.kind === 'court', line = mixc(tint, 0xffffff, 0.25);
      for (const s of f.rects) {
        hb.box(side, s.hx * 2, s.rise, s.hz * 2, s.x, s.y - s.rise / 2, s.z); hb.box(s.y === f.y ? topc : tread, s.hx * 2 - 0.5, 0.06, s.hz * 2 - 0.5, s.x, s.y - 0.018, s.z);
        if (horror) for (const q of [1, -1]) { hb.gbox(line, 1.5, s.hx * 2 - 0.3, 0.05, 0.1, s.x, s.y + 0.03, s.z + q * (s.hz - 0.12)); hb.gbox(line, 1.5, 0.1, 0.05, s.hz * 2 - 0.3, s.x + q * (s.hx - 0.12), s.y + 0.03, s.z); }
      }
      const pts = court ? [[-6.4, f.hz + 3], [6.4, f.hz + 3], [-6.4, -f.hz - 3], [6.4, -f.hz - 3]] : [[f.hx - 0.5, f.hz - 0.5], [-f.hx + 0.5, f.hz - 0.5], [f.hx - 0.5, -f.hz + 0.5], [-f.hx + 0.5, -f.hz + 0.5]];
      for (const [ox, oz] of pts) {
        const x = f.x + ox, z = f.z + oz;
        if (sdf(x, z) < 0.8) continue;
        addOwnBreak(x, z, 0, { hx: 0.3, hz: 0.3, h: 1.35, y0: f.y, hp: 85, post: true, kind: 'dpost', sparks: horror, colors: [side, horror ? P.accent : P.cloth2, tint], scrap: 1 }, (bb) => {
          bb.box(side, 0.5, 1.0, 0.5, 0, 0.5, 0); bb.box(horror ? P.accent : P.cloth2, 0.64, 0.12, 0.64, 0, 1.03, 0);
          if (horror) bb.gbox(tint, 2.2, 0.3, 0.3, 0.3, 0, 1.26, 0); else bb.gball(mixc(0xffe6a0, tint, 0.4), 1.5, 0.22, 0, 0, 1.3, 0);
        });
      }
      if (!court) { // on top: a breakable mast with the quarter's pennant, and a corner of low wall to fight from
        if (fits(f.x, f.z, 0.9)) {
          addOwnBreak(f.x, f.z, 0, { hx: 0.24, hz: 0.24, h: 4.8, y0: f.y, hp: 130, post: true, kind: 'dpost', sparks: horror, colors: [horror ? P.metalD : P.woodD, tint], scrap: 3 }, (bb) => {
            bb.box(horror ? P.metalD : P.woodD, 0.18, 4.6, 0.18, 0, 2.3, 0);
            bb.box(tint, 1.6, 0.9, 0.06, 0.9, 4.0, 0);
            if (horror) bb.gbox(tint, 2, 0.26, 0.26, 0.26, 0, 4.7, 0); else bb.ball(tint, 0.24, 0, 0, 4.75, 0);
          });
        }
        const wx = f.x - Math.min(2.5, f.hx - 3.6), wz = f.z - f.hz + 2.2;
        if (flat(wx, wz, 3.2)) { b.at(wx, f.y, wz, 0); addStatic(lowWall(b, P, lr, horror), wx, wz, 0); b.at(wx + 1.9, f.y, wz + 1.1, HP2); addStatic(lowWall(b, P, lr, horror), wx + 1.9, wz + 1.1, 1); b.at(0, 0, 0, 0); }
      }
    }
    const sm = hb.build(WMAT); sm.userData.dyn = true; /* never cut up for the breakable props that stand on it (destruct.js) */ sm.traverse((/** @type {any} */ o) => { o.matrixAutoUpdate = false; o.updateMatrix(); if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(sm);
  }
  for (const d of districts) {
    const dr = makeRng(seed * 131 + d.id * 977 + 3);
    // floor tint
    const quads = [];
    const x0 = Math.floor(d.x - d.r * 1.6), x1 = Math.ceil(d.x + d.r * 1.6), z0 = Math.floor(d.z - d.r * 1.6), z1 = Math.ceil(d.z + d.r * 1.6);
    for (let z = z0; z < z1; z += 2) { let run = null; for (let x = x0; x <= x1; x += 2) { const on = x < x1 && (CUT ? sdL(x + 1, z + 1) > 1.7 : sdf(x + 1, z + 1) > -0.2) && districtAt(x + 1, z + 1) === d; if (on && run === null) run = x; else if (!on && run !== null) { quads.push([run, x, z, z + 2]); run = null; } } }
    if (quads.length) { const fm = quadMesh(quads, 0.006, new THREE.MeshBasicMaterial({ color: d.tint, transparent: true, opacity: horror ? 0.3 : 0.2, depthWrite: false })); fm.layers.set(1); fm.renderOrder = -1; scene.add(fm); }
    // a breakable banner pole and a pool of the quarter's own light
    { const a = dr.range(0, 6.283), px = d.x + Math.cos(a) * d.r * 0.5, pz = d.z + Math.sin(a) * d.r * 0.5;
      if (fits(px, pz, 1.1) && sdf(px, pz) > 2.2) {
        addOwnBreak(px, pz, 0, { hx: 0.25, hz: 0.25, h: 5.4, y0: hAt(px, pz), hp: 140, post: true, kind: 'dpost', sparks: horror, colors: [horror ? P.metalD : P.cloth2, d.tint], scrap: 3 }, (bb) => {
          bb.box(horror ? P.metalD : P.cloth2, 0.22, 5.2, 0.22, 0, 2.6, 0);
          bb.box(d.tint, 1.7, 1.0, 0.08, 0.95, 4.5, 0);
          bb.box(d.tint, 1.7, 1.0, 0.08, 0.95, 3.3, 0);
          if (horror) bb.gbox(d.tint, 2, 0.3, 0.3, 0.3, 0, 5.3, 0); else bb.ball(d.tint, 0.26, 0, 0, 5.4, 0);
        });
      }
      lightPool(d.x, d.z, Math.min(16, d.r * 0.6), d.tint, horror ? 0.34 : 0.16); }
    // the quarter's signature piece: one tall thing that matches its name and can be picked out from the hub (places.js).
    // It stands on the far side of the quarter from the centre of the level, so the way in never runs into it.
    if (d.id > 0) {
      const c0 = cpos || [0, 0], base = Math.atan2(d.z - c0[1], d.x - c0[0]);
      for (let t = 0; t < 60; t++) {
        const a = t < 14 ? base + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 0.42 : dr.range(0, 6.283), q = d.r * (t < 8 ? 0.5 : t < 14 ? 0.32 : dr.range(0.2, 0.8)), x = d.x + Math.cos(a) * q, z = d.z + Math.sin(a) * q;
        if (!fits(x, z, t < 30 ? 3.4 : 2.4) || sdf(x, z) < (t < 30 ? 6 : 4.5) || districtAt(x, z) !== d) continue;
        b.at(x, hAt(x, z), z, 0); const sg = buildSignature(b, P, dr, horror, d); b.at(0, 0, 0, 0);
        addStatic(sg.fp, x, z, 0); d.sig = { x, z, kind: sg.kind, h: sg.fp.h }; lightPool(x, z, 7, d.tint, horror ? 0.4 : 0.2);
        break;
      }
    }
    // cover where fights now happen: two corners of low wall in every outer quarter (squads step behind them between attacks).
    // Each is an L of two pieces, off the lanes and well clear of the quarter's centre, where the routes arrive.
    // (a level with six or seven quarters gives its small ones one corner, and every quarter a little less dressing, so the level as a
    // whole carries about what five quarters did: each standing prop and breakable is a scene node of its own once the battle starts)
    if (d.id > 0) for (let c = 0, t = 0; c < (districts.length > 5 && d.r < 34 ? 1 : 2) && t < 40; t++) {
      const a = dr.range(0, 6.283), q = d.r * dr.range(0.42, 0.8), x = d.x + Math.cos(a) * q, z = d.z + Math.sin(a) * q;
      if (!fits(x, z, 3.2) || sdf(x, z) < 5 || districtAt(x, z) !== d || Math.hypot(x - d.x, z - d.z) < 9) continue;
      const cpx = (cpos || [0, 0])[0], cpz = (cpos || [0, 0])[1]; if (Math.hypot(x - cpx, z - cpz) < 24 || (opts.spawn && Math.hypot(x - opts.spawn[0], z - opts.spawn[1]) < 15)) continue;
      { const y = hAt(x, z); b.at(x, y, z, 0); addStatic(lowWall(b, P, dr, horror), x, z, 0); b.at(x + 1.9, y, z + 1.1, HP2); addStatic(lowWall(b, P, dr, horror), x + 1.9, z + 1.1, 1); b.at(0, 0, 0, 0); c++; }
    }
    // dressing that belongs to this quarter
    const brk = ['dcrate', 'dkeg', 'dtable', 'dchair', 'dbin', 'dplanter', 'dlantern', 'dsign', 'dcart', 'dpot'].filter((k) => BREAKABLES[k]);
    let made = 0; const want = Math.round((6 + d.r * 0.35) * Math.min(1, 5.2 / districts.length));
    for (let t = 0; t < 120 && made < want; t++) {
      const a = dr.range(0, 6.283), q = Math.sqrt(dr.range(0.05, 1)) * d.r * 0.85, x = d.x + Math.cos(a) * q, z = d.z + Math.sin(a) * q;
      if (!fits(x, z, 1.8) || districtAt(x, z) !== d) continue;
      if (made % 2 && brk.length) { addBreakable(dr.pick(brk), x, z, dr.int(0, 3)); made++; continue; }
      const name = dr.pick(d.props); if (!PROPS[name]) continue;
      addProp(name, x, z, dr.int(0, 3)); made++;
    }
    b.at(0, 0, 0, 0);
    // the quarter's own street furniture: lamps of one design (four designs, by quarter), bunting in its colours strung between
    // them, its own pattern of drain cover, and a dashed ring in its colour round its middle: a quarter is told from the next by
    // more than the tint of its floor. All of it goes into the level's merged static mesh.
    {
      const st = d.id % 4, lit = horror ? d.tint : mixc(0xffe6a0, d.tint, 0.45), post = horror ? P.metalD : [P.woodD, 0xfaf3e4, P.metalD, P.stoneD][st], lamps = [];
      const cols = [d.tint, mixc(d.tint, 0xffffff, 0.6), mixc(d.tint, horror ? 0x000000 : 0xff5a7a, 0.45)], land = CUT ? sdL : sdf;
      const lamp = (x, y, z) => {
        b.at(x, y, z, 0);
        if (horror) b.gcyl(lit, 0.42, 2.1, 2.1, 0.02, 14, 0, 0.036, 0); // war layer: its light lies on the dark floor as a dim disc of the quarter's colour
        if (st === 0) { b.cyl(post, 0.08, 0.11, 3.2, 6, 0, 1.6, 0); b.cyl(post, 0.2, 0.26, 0.2, 8, 0, 0.1, 0); if (horror) b.gbox(lit, 2.2, 0.34, 0.34, 0.34, 0, 3.35, 0); else b.gball(lit, 1.6, 0.3, 0, 0, 3.4, 0); }
        else if (st === 1) { b.cyl(post, 0.08, 0.1, 3.6, 6, 0, 1.8, 0); b.box(post, 1.7, 0.1, 0.1, 0, 3.5, 0); for (const s of [1, -1]) { b.box(post, 0.04, 0.4, 0.04, s * 0.75, 3.26, 0); b.gbox(lit, horror ? 2.2 : 1.5, 0.3, 0.4, 0.3, s * 0.75, 2.9, 0); } }
        else if (st === 2) { b.cyl(post, 0.07, 0.09, 3.0, 6, 0, 1.5, 0); b.box(post, 0.9, 0.08, 0.08, 0.45, 2.96, 0); b.cone(horror ? P.metal : P.cloth2, 0.34, 0.3, 6, 0.85, 2.82, 0); if (horror) b.gbox(lit, 2.2, 0.22, 0.3, 0.22, 0.85, 2.52, 0); else b.gball(lit, 1.6, 0.2, 0, 0.85, 2.56, 0); }
        else { b.cyl(post, 0.2, 0.24, 1.0, 8, 0, 0.5, 0); b.gbox(lit, horror ? 2.2 : 1.5, 0.46, 0.16, 0.46, 0, 0.86, 0); b.cyl(post, 0.24, 0.2, 0.14, 8, 0, 1.07, 0); }
        b.at(0, 0, 0, 0);
      };
      const nL = st === 3 ? 7 : 5, a0 = dr.range(0, 6.283);
      for (let k = 0, t = 0; k < nL && t < nL * 4; t++) {
        const lap = Math.floor(t / nL), a = a0 + (t / nL) * 6.283 + lap * 0.3, q = d.r * (0.5 - lap * 0.09), x = d.x + Math.cos(a) * q, z = d.z + Math.sin(a) * q;
        if (!fits(x, z, 1.2) || sdf(x, z) < 3 || districtAt(x, z) !== d) continue;
        const y = hAt(x, z);
        if (st === 3) {
          if (horror) { b.at(x, y, z, 0); b.gcyl(lit, 0.42, 2.1, 2.1, 0.02, 14, 0, 0.036, 0); b.at(0, 0, 0, 0); }
          addOwnBreak(x, z, 0, { hx: 0.24, hz: 0.24, h: 1.15, y0: y, hp: 75, post: true, kind: 'dpost', sparks: horror, colors: [post, lit], scrap: 1 }, (bb) => {
            bb.cyl(post, 0.2, 0.24, 1.0, 8, 0, 0.5, 0); bb.gbox(lit, horror ? 2.2 : 1.5, 0.46, 0.16, 0.46, 0, 0.86, 0); bb.cyl(post, 0.24, 0.2, 0.14, 8, 0, 1.07, 0);
          });
        } else {
          lamp(x, y, z);
          obstacles.push({ x, z, hx: 0.22, hz: 0.22, h: st === 1 ? 3.6 : st === 0 ? 3.5 : 3.05, alive: true, post: true });
          placed.push({ x, z, r: 0.5 });
        }
        lamps.push([x, y, z]); k++;
      }
      if (st !== 3) for (let k = 0; k + 1 < lamps.length; k++) {
        const [ax, ay, az] = lamps[k], [bx, by, bz] = lamps[k + 1], L = Math.hypot(bx - ax, bz - az); if (L > 22 || L < 4 || ay !== by) continue;
        const n = Math.max(5, Math.round(L / 1.3)), yaw = Math.atan2(bx - ax, bz - az), top = (st === 1 ? 3.45 : st === 0 ? 3.1 : 2.9) + ay;
        for (let i = 1; i < n; i++) {
          const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = top - Math.sin(t * Math.PI) * Math.min(0.9, L * 0.05), c = cols[i % 3];
          if (st === 0) b.cone(c, 0.22, 0.46, 3, x, y - 0.24, z, Math.PI, yaw, 0); else if (st === 1) b.box(c, 0.5, 0.5, 0.04, x, y - 0.27, z, 0, yaw + HP2, 0); else if (horror) b.gbox(c, 1.6, 0.18, 0.18, 0.18, x, y - 0.1, z); else b.ball(c, 0.17, 0, x, y - 0.13, z);
        }
        // the line, lamp to lamp in one piece, so what hangs on it hangs from the lamps (supports.js)
        const sag = Math.min(0.9, L * 0.05), Ls = L / n;
        for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y0 = top - Math.sin(t0 * Math.PI) * sag, y1 = top - Math.sin(t1 * Math.PI) * sag, tm = (t0 + t1) / 2; b.box(horror ? 0x101114 : P.woodD, Math.hypot(Ls, y1 - y0) + 0.03, 0.03, 0.03, ax + (bx - ax) * tm, (y0 + y1) / 2, az + (bz - az) * tm, 0, yaw + HP2, Math.atan2(y0 - y1, Ls)); }
      }
      const dk = horror ? 0x0b0b0e : 0x4a4f52, rim = horror ? P.metal : 0x8a8f98;
      for (let k = 0, t = 0; k < 7 && t < 50; t++) {
        const a = dr.range(0, 6.283), q = d.r * dr.range(0.15, 0.8), x = d.x + Math.cos(a) * q, z = d.z + Math.sin(a) * q, yaw = dr.int(0, 3) * HP2;
        if (land(x, z) < 3 || hAt(x, z) > 0 || !flat(x, z, 1.6) || districtAt(x, z) !== d || (PLAN.at(x, z) & (R.GATE | R.SPAWN))) continue;
        b.at(x, 0, z, yaw);
        if (st === 0) { b.cyl(rim, 0.8, 0.8, 0.02, 12, 0, 0.022, 0); b.cyl(dk, 0.66, 0.66, 0.02, 12, 0, 0.026, 0); b.box(rim, 1.2, 0.02, 0.1, 0, 0.03, 0); b.box(rim, 0.1, 0.02, 1.2, 0, 0.03, 0); }
        else if (st === 1) { b.box(rim, 3.2, 0.02, 0.56, 0, 0.022, 0); for (let j = -3; j <= 3; j++) b.box(dk, 0.3, 0.02, 0.4, j * 0.44, 0.026, 0); }
        else if (st === 2) { b.box(rim, 1.3, 0.02, 1.3, 0, 0.022, 0); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) b.box(dk, 0.3, 0.02, 0.3, i * 0.38, 0.026, j * 0.38); }
        else { b.box(d.tint, 1.5, 0.02, 1.5, 0, 0.022, 0, 0, Math.PI / 4, 0); b.box(horror ? 0x15171b : 0xfffbe8, 1.0, 0.02, 1.0, 0, 0.026, 0, 0, Math.PI / 4, 0); b.box(d.tint, 0.5, 0.02, 0.5, 0, 0.03, 0, 0, Math.PI / 4, 0); }
        b.at(0, 0, 0, 0); k++;
      }
      if (d.id > 0) { const rr = Math.min(9, d.r * 0.3); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, x = d.x + Math.cos(a) * rr, z = d.z + Math.sin(a) * rr; if (land(x, z) < 1.5 || hAt(x, z) > 0) continue; b.box(i % 2 ? d.tint : (horror ? P.metalD : 0xfffbe8), 1.4, 0.02, 0.34, x, 0.024, z, 0, -a + HP2, 0); } }
      d.lamp = st;
    }
  }

  // ---------- travelling levels: gates between one space and the next ----------
  /** @type {any[]} */ const stages = SHP.stages.map((s, i) => ({ id: i, x: s.x, z: s.z, r: s.r, gate: null, open: false }));
  const gates = [];
  SHP.gates.forEach((g, i) => {
    const gb = new Builder(P), w = g.w + 1.4;
    if (horror) { gb.box(P.metalD, w * 2, 3.4, 1.0, 0, 1.7, 0); for (let k = -2; k <= 2; k++) gb.box(P.accent, 0.3, 3.4, 1.06, k * w * 0.4, 1.7, 0, 0, 0, 0.5); gb.gbox(P.glow, 2.2, w * 1.6, 0.16, 1.1, 0, 3.0, 0); gb.sym((s) => gb.box(P.stoneD, 1.1, 4.4, 1.5, s * (w + 0.3), 2.2, 0)); }
    else { for (let k = 0; k < 8; k++) gb.box(k % 2 ? P.cloth1 : 0xfaf3e4, (w * 2) / 8, 3.0, 0.7, -w + (k + 0.5) * (w * 2) / 8, 1.5, 0); gb.box(P.cloth2, w * 2 + 0.6, 0.5, 1.0, 0, 3.2, 0); gb.sym((s) => { gb.box(P.stone, 1.0, 4.2, 1.3, s * (w + 0.3), 2.1, 0); gb.ball(P.cloth3, 0.5, 0, s * (w + 0.3), 4.5, 0); }); gb.box(0xfaf3e4, 3.0, 0.9, 0.12, 0, 1.9, -0.42); gb.box(P.cloth1, 2.2, 0.16, 0.14, 0, 1.9, -0.44); }
    const mesh = gb.build(); mesh.position.set(g.x, 0, g.z); mesh.rotation.y = g.yaw; mesh.userData.keepOutside = true; scene.add(mesh);
    const ob = { x: g.x, z: g.z, hx: w, hz: w, h: 4, alive: true, mesh, gate: true, sturdy: true, kind: 'gate' };
    obstacles.push(ob); gates.push(ob);
  });
  // gate k leaves the space it was declared from: stage order is the order they open in
  gates.forEach((g, i) => { if (stages[i]) stages[i].gate = g; });

  // ---------- nothing stands outside the footprint ----------
  for (let i = obstacles.length - 1; i >= 0; i--) { const o = obstacles[i]; if (!o.gate && (sdf(o.x, o.z) < 0.3 || SHP.corridor(o.x, o.z, Math.min(o.hx, o.hz)))) { o.alive = false; if (o.mesh) scene.remove(o.mesh); obstacles.splice(i, 1); } }
  delete scene.add;
  for (const o of _added) { if (!o || !o.position || o.isLight || o.isCamera) continue; const x = o.position.x, z = o.position.z; if ((x || z) && !o.userData.keepOutside && Math.max(Math.abs(x), Math.abs(z)) < half + 1 && sdf(x, z) < -0.5) scene.remove(o); }
  for (const key of ['vendors', 'interactive', 'walkers']) spots[key] = spots[key].filter((s) => sdf(s.x, s.z) > 1.2 && (!s.ob || s.ob.alive));
  for (let i = lanes.length - 1; i >= 0; i--) if (sdf(lanes[i].x, lanes[i].z) < 2) lanes.splice(i, 1);

  // ---------- what lies beyond the edge: water, town blocks, or cliff ----------
  const waterMats = [];
  /** @type {any} */ let edgeInfo = { TH: 0, off: 1.3, gateways: [] };
  const eb = new Builder(P);
  {
    const EDGE = SHP.edge, quads = [];
    // the edge at ground level: banks down to lowered water, a retaining wall under the town, or a drop (edge.js); spans over water (bridges.js)
    const mkWater = () => { const wm = new THREE.ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_FS, uniforms: { ...WXU, time: { value: 0 }, c1: { value: new THREE.Color(horror ? 0x10221f : 0x4fa8c0) }, c2: { value: new THREE.Color(horror ? 0x1c3a34 : 0x86d4e0) }, c3: { value: new THREE.Color(horror ? 0x4affc0 : 0xeafcff) } } }); wm.customProgramCacheKey = () => 'hp-water-fs'; waterMats.push(wm); return wm; };
    edgeInfo = buildEdge({ scene, eb, P, horror, sdf, sdL, half, EDGE, WL, rimWater: !!water, mkWater, kind: SHP.kind, seed, TU: TEX_UNITS, bg: scene.background, BR, indoor: !!(PLACE && PLACE.indoor) });
    BR.build(eb, P, scene, { obstacles, plan: PLAN });
    if (EDGE === '-') {
      let wm = water ? water.material : null;
      if (!wm) { wm = new THREE.ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, uniforms: { ...WXU, time: { value: 0 }, c1: { value: new THREE.Color(horror ? 0x10221f : 0x4fa8c0) }, c2: { value: new THREE.Color(horror ? 0x1c3a34 : 0x86d4e0) }, c3: { value: new THREE.Color(horror ? 0x4affc0 : 0xeafcff) } } }); wm.customProgramCacheKey = () => 'hp-water-frag'; waterMats.push(wm); }
      else { const R = 170; quads.push([-R, R, -R, -half - 1], [-R, R, half + 1, R], [-R, -half - 1, -half - 1, half + 1], [half + 1, R, -half - 1, half + 1]); }
      const qm = quadMesh(quads, 0.085, wm); qm.renderOrder = 1; scene.add(qm);
    }
    const kerb = horror ? P.metalD : P.stoneD;
    if (EDGE !== 'water') for (let cz = -half - 1; cz < half + 1; cz++) for (let cx = -half - 1; cx < half + 1; cx++) {
      const x = cx + 0.5, z = cz + 0.5, s = sdf(x, z);
      if (s > 0.25 || s < -0.85) continue;
      let gx = sdf(x + 0.6, z) - sdf(x - 0.6, z), gz = sdf(x, z + 0.6) - sdf(x, z - 0.6); const gl = Math.hypot(gx, gz) || 1; gx /= -gl; gz /= -gl; // outward
      const hsh = (Math.imul(cx + 500, 73856093) ^ Math.imul(cz + 500, 19349663)) >>> 0, yaw = Math.atan2(gx, gz);
      const seg = (Math.imul(Math.floor((cx + 500) / 13), 83492791) ^ Math.imul(Math.floor((cz + 500) / 13), 2654435761)) >>> 0;
      if (EDGE === 'water') {
        eb.at(x, 0, z, 0); eb.box(kerb, 1.08, 0.5, 1.08, 0, 0.06, 0);
        eb.at(x + gx * 0.2, 0, z + gz * 0.2, yaw);
        if (hsh % 9 === 0) { eb.cyl(horror ? P.accent : P.cloth2, 0.16, 0.2, 0.7, 6, 0, 0.6, 0); if (horror) eb.gbox(P.glow, 2, 0.14, 0.1, 0.14, 0, 1.0, 0); else eb.ball(P.cloth1, 0.2, 0, 0, 1.0, 0); }
        else if (hsh % 41 === 3) { // something moored
          if (horror) { eb.box(P.metalD, 1.8, 0.7, 4.0, 0, 0.3, 3.0); eb.box(P.accent, 1.2, 0.8, 1.2, 0, 1.0, 3.8); eb.gbox(P.glow2 || P.glow, 2, 0.5, 0.2, 0.1, 0, 1.0, 3.2); }
          else { eb.box(P.cloth1, 1.7, 0.6, 3.6, 0, 0.3, 3.0); eb.box(0xfaf3e4, 1.5, 0.14, 3.4, 0, 0.64, 3.0); eb.box(P.cloth3, 1.1, 0.8, 1.2, 0, 1.1, 3.6); eb.box(P.cloth2, 0.08, 2.2, 0.08, 0, 1.7, 2.4); eb.box(0xfaf3e4, 0.06, 1.2, 1.0, 0, 2.0, 2.95); }
        } else if (hsh % 17 === 5) { for (let k = 0; k < 3; k++) eb.box(horror ? P.stoneD : 0x6fa84a, 0.12, 0.9 + k * 0.3, 0.12, (k - 1) * 0.3, 0.4 + k * 0.15, 0.9 + (k % 2) * 0.3); }
        else if (hsh % 29 === 7) eb.ball(horror ? P.accent : P.cloth1, 0.34, 0, 0, 0.2, 2.6 + (hsh % 3));
      } else {
        const type = EDGE === 'cliff' ? 3 : seg % 4;
        if ((cx + cz * 2) % 3 !== 0 && type !== 3) continue;
        eb.at(x + gx * edgeInfo.off, edgeInfo.TH, z + gz * edgeInfo.off, yaw);
        // The camera looks in from +x / +z. On those sides anything tall on the edge stands in front of the floor (a 4-high house
        // front hid 6 units of it), so there the edge is dressed low: a parapet with planters or sandbags, a clipped hedge, low rock.
        const camSide = hidesFloor(sdf, x + gx * edgeInfo.off, z + gz * edgeInfo.off, type === 3 ? 4.2 : 5.8, 1.2, -1.6); // (the pieces are 3 wide, hence the -1.6; a winding level has floor behind its far banks too)
        // in a tight inside corner even the low dressing (top about 1 above the terrace) would cover a strip of floor: leave that spot bare
        if (camSide && [-1.6, 0, 1.6].some((t) => hidesFloor(sdf, x + gx * edgeInfo.off - gz * t, z + gz * edgeInfo.off + gx * t, edgeInfo.TH + 1.0, 1.0, 1.3))) continue;
        if (camSide && type !== 3) {
          if (horror) { eb.box(P.stoneD, 3.2, 0.5, 0.7, 0, 0.25, 0.1); eb.box(P.metalD, 3.2, 0.05, 0.05, 0, 0.62, 0.1); if (hsh % 3 === 0) eb.gbox(P.glow, 1.8, 0.16, 0.12, 0.16, (hsh % 2 ? 1.2 : -1.2), 0.6, 0.1); }
          else if (type === 1) { eb.box(0x4f9a3a, 3.3, 0.55, 1.2, 0, 0.28, 0.2); if (hsh % 2) eb.ball([0xff8ab0, 0xffd84a, 0xffffff][hsh % 3], 0.14, 0, 0.5, 0.62, 0.1); }
          else { eb.box(P.stone, 3.2, 0.42, 0.6, 0, 0.21, 0.0); eb.box(0x9a6a42, 1.3, 0.22, 0.5, (hsh % 2 ? 0.8 : -0.8), 0.52, 0.0); eb.ball(0x63b04a, 0.26, 0, (hsh % 2 ? 0.6 : -1.0), 0.72, 0.0); eb.ball([0xff8ab0, 0xffd84a, 0xff6a5a][hsh % 3], 0.2, 0, (hsh % 2 ? 1.05 : -0.55), 0.74, 0.0); }
          continue;
        }
        if (camSide && type === 3) { const c = horror ? [P.stoneD, 0x2a2c36][hsh % 2] : [P.stone, P.stoneD, 0xdfe9f2][hsh % 3]; eb.box(c, 1.5 + (hsh % 3) * 0.4, 0.5 + (hsh % 3) * 0.14, 1.4 + (hsh % 4) * 0.3, 0, 0.1, 0.5, 0, (hsh % 6) * 0.5, 0); continue; }
        if (PLACE && PLACE.indoor) continue; // indoors the far sides are the kitchen wall (below): no house fronts, hedges or trucks behind it
        if (type === 0) { // shop and house fronts
          const H = 2.3 + (hsh % 5) * 0.45, wall = horror ? [P.stoneD, P.metalD, 0x22242c][hsh % 3] : [0xf4e2c4, 0xe8c8b0, 0xd8e4c8, 0xf0d0d8][hsh % 4];
          eb.box(wall, 3.3, H, 3.2, 0, H / 2, 0.6); eb.box(horror ? 0x0c0d10 : [0xb85a3a, 0x8a5a4a, 0x5a7a8a][hsh % 3], 3.6, 0.34, 3.5, 0, H + 0.17, 0.6);
          eb.gbox(horror ? P.glow : 0xffe6a0, horror ? 2 : 1.3, 0.7, 0.7, 0.08, (hsh % 2 ? 0.8 : -0.8), H * 0.55, -1.02);
          if (!horror) eb.box([P.cloth1, P.cloth2, P.cloth3][hsh % 3], 3.3, 0.14, 1.0, 0, 1.75, -1.4, 0.28); else eb.box(P.accent, 3.3, 0.2, 0.2, 0, 1.2, -1.1);
        } else if (type === 1) { // hedges, or sandbags and wire
          if (horror) { eb.box(P.stoneD, 3.2, 0.9, 1.1, 0, 0.45, 0); eb.box(P.metalD, 3.2, 0.06, 0.06, 0, 1.3, 0); eb.box(P.metalD, 0.1, 1.4, 0.1, 1.4, 0.7, 0); }
          else { eb.box(0x4f9a3a, 3.3, 1.3, 1.5, 0, 0.65, 0.2); eb.ball(0x63b04a, 0.8, 0, -0.9, 1.25, 0.2); eb.ball(0x63b04a, 0.7, 0, 0.8, 1.3, 0.2); if (hsh % 3 === 0) eb.ball([0xff8ab0, 0xffd84a, 0xffffff][hsh % 3], 0.16, 0, 0.2, 1.75, -0.2); }
        } else if (type === 2) { // parked trucks along a low wall
          eb.box(horror ? P.stoneD : P.stone, 3.2, 0.8, 0.6, 0, 0.4, -0.4);
          if (hsh % 4 === 0) { const body = horror ? P.metalD : [P.cloth1, P.cloth3, 0xfaf3e4][hsh % 3]; eb.box(body, 4.6, 2.0, 2.2, 0, 1.4, 1.6); eb.box(horror ? P.accent : P.cloth2, 1.5, 1.5, 2.1, 3.0, 1.1, 1.6); eb.gbox(horror ? P.glow : 0xcfeeff, 1.2, 0.1, 0.6, 1.6, 3.76, 1.4, 1.6); for (const wx of [-1.5, 1.4, 3.0]) eb.cyl(0x2a2a30, 0.45, 0.45, 2.4, 8, wx, 0.45, 1.6, Math.PI / 2); }
        } else { // rock
          const c = horror ? [P.stoneD, 0x1a1c24][hsh % 2] : [P.stone, P.stoneD, 0xdfe9f2][hsh % 3];
          eb.box(c, 1.5 + (hsh % 3) * 0.4, 1.0 + (hsh % 7) * 0.45, 1.5 + (hsh % 4) * 0.3, 0, 0.4 + (hsh % 7) * 0.2, 0.2, 0, (hsh % 6) * 0.5, 0);
          if (hsh % 5 === 0) eb.box(c, 1.0, 0.7, 1.0, 0.9, 0.3, 1.4, 0.2, 0.6, 0.1);
        }
      }
    }
    eb.at(0, 0, 0, 0);
  }

  // ---------- static geometry, built in chunks so far-off parts can be skipped ----------
  const chunks = [];
  const buildChunked = (bl, filter) => {
    const CH = 44, groups = new Map(), grp = new THREE.Group(), c = new THREE.Vector3(), sz = new THREE.Vector3();
    for (const key of ['solid', 'glow']) for (const g of bl[key]) {
      g.computeBoundingBox(); g.boundingBox.getCenter(c); g.boundingBox.getSize(sz);
      const mx = Math.max(Math.abs(c.x), Math.abs(c.z)), big = Math.max(sz.x, sz.z) > 30;
      // where the floor is cut to the land (water and cliff levels), flat paving must lie wholly on it: nothing may hang out over the drop
      if (filter && CUT && g.boundingBox.max.y < 0.15) { const bb = g.boundingBox, q = big ? 9 : Math.max(sz.x, sz.z) > 6 ? 4 : 2; let off = false; for (let i = 0; i <= q && !off; i++) for (let j = 0; j <= q; j++) if (sdL(bb.min.x + (sz.x * i) / q, bb.min.z + (sz.z * j) / q) < 0.3) { off = true; break; } if (off) { g.dispose(); continue; } }
      if (filter && feats.length && !big) { const hy = hAt(c.x, c.z); if (hy > 0 && g.boundingBox.min.y < hy - 0.3) { g.dispose(); continue; } } // whatever was laid on the flat plan under raised ground (kerbs, paint, a bed of flowers) is not built
      if (filter && mx <= half + 1.3 && ((sdf(c.x, c.z) < -0.4 && !big) || mx > half - 0.4 || (!big && g.boundingBox.max.y > 0.35 && SHP.corridor(c.x, c.z, 0)))) { g.dispose(); continue; }
      const k = big || mx > half + 2 ? 'all' : Math.floor((c.x + 440) / CH) + ',' + Math.floor((c.z + 440) / CH);
      let e = groups.get(k); if (!e) groups.set(k, (e = { solid: [], glow: [], x: 0, z: 0, n: 0, always: k === 'all' }));
      e[key].push(g); e.x += c.x; e.z += c.z; e.n++;
    }
    for (const e of groups.values()) { const cb = new Builder(P); cb.solid = e.solid; cb.glow = e.glow; const m = cb.build(WMAT); m.userData.cx = e.x / e.n; m.userData.cz = e.z / e.n; m.userData.always = e.always; chunks.push(m); grp.add(m); }
    return grp;
  };
  // ---------- indoors: a kitchen has walls. Along the far sides of the footprint (the sides the camera looks at, never the near
  // ones, where a wall would hide the floor) stands a tiled wall with ranges, counters and shelves against it. It is all just
  // outside the footprint, so there is nothing to walk into and no route to keep clear (it goes in the edge builder: the level's own
  // builder throws away anything standing off the footprint).
  // The wall is one unbroken run drawn along a contour of the footprint (it used to be separate panels with gaps, sunk into the
  // terrace), standing on the terrace step 1.3 beyond the kerb, checker-tiled below a coloured band, with a lintel over every
  // gateway and tram mouth. It is built with the gateways, once the tram line is known. Beyond it there is no town: see W.indoor.
  const INDOOR = !!(PLACE && PLACE.indoor);
  const indoorWalls = !INDOOR ? null : (eb) => {
    const TH = edgeInfo.TH || 0, H = TH + 6.4, steel = horror ? P.metal : 0xc8d0d8, wood = horror ? P.metalD : P.wood, top = horror ? P.metal : 0xd8e4e0;
    const S = { skirt: new Strip(eb), tA: new Strip(eb), tB: new Strip(eb), band: new Strip(eb), up: new Strip(eb), corn: new Strip(eb), cap: new Strip(eb) };
    const COL = horror ? { skirt: 0x15171b, tA: 0x4a5362, tB: 0x394150, band: P.accent, up: 0x2f3540, corn: 0x1c1f25, cap: 0x596270 } : { skirt: 0x2f6f60, tA: 0xffffff, tB: 0xcfe8de, band: 0x3f8f7a, up: 0xf7ecd6, corn: 0xa9743f, cap: 0xc99a5c };
    const T = tramLine, G = edgeInfo.gateways || [];
    // an opening: where the tram line runs out through the wall, and at each gate or loading bay
    const opening = (x, z) => { if (T) { const rx = x - T.ax, rz = z - T.az, u = rx * T.dx + rz * T.dz; if ((u < 3 || u > T.len - 3) && Math.abs(rx * T.dz - rz * T.dx) < 3.3) return true; } for (const g of G) if ((g.kind === 'gate' || g.kind === 'bay') && Math.hypot(x - g.x - g.nx * 3.8, z - g.z - g.nz * 3.8) < 3.7) return true; return false; };
    let n = 0, run = 0;
    for (const L of contours(sdf, half, -1.3, 2)) {
      const N = L.length, segs = L.closed ? N : N - 1;
      for (let i = 0; i < segs; i++) {
        const a = L[i], b = L[(i + 1) % N], ux = (a.nx + b.nx) / 2, uz = (a.nz + b.nz) / 2, ul = Math.hypot(ux, uz) || 1;
        // only walls whose inner face looks at the camera; and where the footprint turns a corner there can be floor behind a far wall as well: none stands where it would hide any
        if (-(ux + uz) / ul < 0.35 || hidesFloor(sdf, a.x, a.z, H, 0.2, 0.2) || hidesFloor(sdf, b.x, b.z, H, 0.2, 0.2)) { run = 0; continue; }
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, open = opening(mx, mz);
        const face = (st, y0, y1) => st.quad([a.x, y0, a.z], [b.x, y0, b.z], [b.x, y1, b.z], [a.x, y1, a.z], -ux, 0, -uz);
        if (!open) { face(S.skirt, TH, TH + 0.4); face(n % 2 ? S.tA : S.tB, TH + 0.4, TH + 1.7); face(n % 2 ? S.tB : S.tA, TH + 1.7, TH + 3.0); face(S.band, TH + 3.0, TH + 3.4); }
        face(S.up, open ? TH + 4.3 : TH + 3.4, H - 0.5); face(S.corn, H - 0.5, H);
        S.cap.quad([a.x, H, a.z], [b.x, H, b.z], [b.x + b.nx * 0.7, H, b.z + b.nz * 0.7], [a.x + a.nx * 0.7, H, a.z + a.nz * 0.7], 0, 1, 0);
        n++; run = open ? 0 : run + 1;
        // something against the wall every third length, where the wall runs straight and nothing would reach in over the floor
        if (open || run % 3 !== 2 || a.nx * b.nx + a.nz * b.nz < 0.96 || sdf(mx - (ux / ul) * 1.7, mz - (uz / ul) * 1.7) > 0.7 || opening(mx - (uz / ul) * 2.4, mz + (ux / ul) * 2.4) || opening(mx + (uz / ul) * 2.4, mz - (ux / ul) * 2.4)) continue;
        const fk = (run - 2) / 3 % 4;
        eb.at(mx, TH, mz, Math.atan2(-ux, -uz));
        if (fk === 3) { // the pass: a lit hatch with a shelf under it
          eb.box(horror ? 0x08090c : 0x3a2a22, 2.7, 1.6, 0.12, 0, 2.2, 0.08); eb.gbox(horror ? P.glow : 0xffc070, horror ? 2.2 : 1.5, 2.3, 1.2, 0.06, 0, 2.2, 0.16); eb.box(wood, 3.0, 0.14, 0.7, 0, 1.36, 0.35); eb.box(steel, 2.9, 0.12, 0.5, 0, 3.1, 0.3); for (let k = -1; k <= 1; k++) { eb.cyl(0xffffff, 0.24, 0.24, 0.05, 8, k * 0.9, 1.46, 0.4); if (!horror) eb.ball([P.food1, P.food2, P.food3][k + 1], 0.15, 0, k * 0.9, 1.58, 0.4); }
        } else
        if (fk === 0) { eb.cbox(steel, 2.6, 1.15, 1.0, 0, 0.58, 0.8, 0.05); eb.gbox(horror ? P.glow : 0xffa040, horror ? 2.4 : 1.7, 1.6, 0.5, 0.06, 0, 0.55, 1.31); eb.cbox(steel, 2.8, 0.5, 1.2, 0, 3.9, 0.7, 0.05); eb.box(steel, 0.5, 1.4, 0.5, 0, 4.8, 0.5); for (let k = -1; k <= 1; k++) eb.cyl(horror ? P.metalD : 0x3a3a44, 0.28, 0.24, 0.3, 8, k * 0.8, 1.3, 0.8); }
      else if (fk === 1) { eb.cbox(wood, 3.0, 1.0, 0.9, 0, 0.5, 0.78, 0.05); eb.box(top, 3.1, 0.08, 1.0, 0, 1.03, 0.78); eb.cyl(horror ? P.metalD : 0x3a3a44, 0.36, 0.3, 0.44, 9, -0.8, 1.28, 0.8); if (horror) eb.gbox(P.glow2 || P.glow, 2.0, 0.9, 0.3, 0.06, 0.6, 1.2, 0.8); else { eb.cyl(0xffffff, 0.3, 0.3, 0.05, 9, 0.5, 1.1, 0.8); eb.ball(P.food1, 0.18, 0, 0.5, 1.24, 0.8); } for (let k = 0; k < 4; k++) eb.cyl(steel, 0.02, 0.02, 0.6, 4, -1.1 + k * 0.7, 4.1, 0.34); for (let k = 0; k < 4; k++) eb.cyl(horror ? P.metalD : [0xc8704a, 0x3a3a44][k % 2], 0.22, 0.22, 0.05, 8, -1.1 + k * 0.7, 3.8, 0.36, HP2, 0, 0); }
      else { for (let r = 0; r < 3; r++) { eb.box(wood, 3.0, 0.1, 0.6, 0, 1.2 + r * 1.2, 0.5); for (let q = 0; q < 5; q++) { if (horror) eb.cbox(q % 2 ? P.metalD : P.accent, 0.44, 0.6, 0.44, -1.2 + q * 0.6, 1.56 + r * 1.2, 0.5, 0.03); else eb.cyl([P.food1, P.food2, P.food3, 0xfaf3e4, P.cloth3][(q + r) % 5], 0.2, 0.2, 0.6, 7, -1.2 + q * 0.6, 1.56 + r * 1.2, 0.5); } } eb.cbox(wood, 2.4, 0.8, 0.8, 0, 0.4, 0.75, 0.05); }
      eb.at(0, 0, 0, 0);
      }
      for (const k in S) S[k].flush(COL[k], k === 'cap' ? 0 : horror ? 0.9 : 0.84); // the faces are unlit: every far wall faces away from the sun
    }
    scene.userData.indoorWalls = n;
  };
  rimDecor(INDOOR ? new Builder(P) : b, P, rng, arenaId, horror, half, SHP.edge === 'town' ? 0.85 : 0); // (indoors it is built and dropped: nothing lies out in the dark beyond a kitchen's walls, and the random sequence stays as it was) // town levels: the streets beyond sit on the terrace (edge.js TH)
  const staticMesh = buildChunked(b, true);
  scene.add(staticMesh);
  { const em = buildChunked(eb, false); em.userData.border = true; scene.add(em); } // edge dressing: tagged for the sightline check (tests/layout.test.mjs)

  // ---------- the tram line and the routes, now that everything permanent is standing ----------
  const toCome = spots.interactive.map((s) => ({ x: s.x, z: s.z, hx: 1.7, hz: 1.7, alive: true })); // bells, signs and carts are stood on these later
  const tramLine = opts.noTram ? null : PLAN.planTram(obstacles.concat(toCome));
  // gateways on the border (docks, gates, tunnel mouths) and the rails carrying on beyond both ends of the tram line
  { const gb = new Builder(P); buildGateways({ eb: gb, P, horror, sdf, sdL, half, EDGE: SHP.edge, WL, seed, tramLine }, edgeInfo); if (indoorWalls) indoorWalls(gb); const gm = buildChunked(gb, false); gm.userData.border = true; scene.add(gm); }
  PLAN.planRoutes(obstacles.concat(toCome), districts, stages);
  PLAN.enforce(obstacles, (o) => { o.alive = false; if (o.mesh) { o.mesh.traverse((m) => m.geometry && m.geometry.dispose()); scene.remove(o.mesh); } });
  // ---------- ways between the quarters: stepping stones along every route, and a breakable signpost near each end pointing where it leads ----------
  const routeClear = (qx, qz) => !PLAN.routes.some((rt) => rt.pts.some((pt) => Math.hypot(pt[0] - qx, pt[1] - qz) < 3.45)) && (!tramLine || Math.abs((PLAN.tramUV(qx, qz) || { v: 99 }).v) > 2.0);
  {
    const pb = new Builder(P), tintOf = (n) => { const d = districts.find((q) => q.name === n); return d ? d.tint : (horror ? P.glow : 0xfaf3e4); };
    const stone = horror ? [P.metal, P.stone] : [0xf6ead0, 0xead8b4];
    for (const r of PLAN.routes) {
      const n = r.pts.length; if (n < 8) continue;
      for (let k = 2; k + 2 < n; k++) { const [x, z] = r.pts[k], [x1, z1] = r.pts[k + 1]; if (sdL(x, z) < 1.2 || (PLAN.at(x, z) & (R.TRAM | R.GATE)) || !flat(x, z, 0.6)) continue; pb.box(stone[k % 2], 1.5, 0.02, 0.86, x + ((k * 7) % 3 - 1) * 0.18, 0.031 + hAt(x, z), z + ((k * 5) % 3 - 1) * 0.18, 0, Math.atan2(x1 - x, z1 - z) - HP2, 0); }
      for (const [i0, i1, from, to] of [[5, 7, r.a, r.b], [n - 6, n - 8, r.b, r.a]]) {
        if (!r.pts[i0] || !r.pts[i1]) continue;
        const [x, z] = r.pts[i0], dx = r.pts[i1][0] - x, dz = r.pts[i1][1] - z, l = Math.hypot(dx, dz) || 1, px = x - (dz / l) * 4.3, pz = z + (dx / l) * 4.3;
        if (sdL(px, pz) < 1.6 || hAt(px, pz) > 0 || PLAN.overlapsObstacle({ x: px, z: pz, r: 0.6 }, 0.3) || (PLAN.at(px, pz) & (R.TRAM | R.GATE | R.SPAWN | R.CORE)) || !routeClear(px, pz)) continue;
        const tTo = tintOf(to), tFrom = tintOf(from);
        addOwnBreak(px, pz, 0, { hx: 0.2, hz: 0.2, h: 3.3, y0: 0, hp: 65, post: true, kind: 'dsign', sparks: horror, colors: [horror ? P.metalD : P.woodD, tTo, tFrom], scrap: 1 }, (sb) => {
          signpost(sb, P, horror, [{ ang: Math.atan2(dx, dz), tint: tTo }, { ang: Math.atan2(-dx, -dz), tint: tFrom }]);
        });
      }
    }
    const pm = pb.build(undefined, { shadow: false }); pm.matrixAutoUpdate = false; pm.updateMatrix(); pm.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); scene.add(pm);
  }
  if (tramLine) {
    const T = tramLine, tb = new Builder(P), L = T.len, axial = Math.abs(T.dx) < 0.01 || Math.abs(T.dz) < 0.01;
    // rails and sleepers, in the line's own frame (z runs along it)
    for (let u = 0.8; u < L; u += 1.6) { if (horror && ((u * 7.3) % 5) < 1) continue; tb.box(P.metalD, 2.3, 0.03, 0.34, 0, 0.026, u, 0, horror ? Math.sin(u) * 0.16 : 0, 0); }
    for (const s of [1, -1]) tb.box(P.metal, 0.12, 0.06, L, s * 0.85, 0.05, L / 2);
    // a painted crossing wherever a walking route goes over the line, with breakable warning posts
    { let on = false, u0 = 0; for (let u = 6; u <= L - 5; u += 1) { const c = (PLAN.at(T.ax + T.dx * u, T.az + T.dz * u) & R.CORE) !== 0 && u < L - 6; if (c && !on) { on = true; u0 = u; } if (!c && on) { on = false; const mid = (u0 + u) / 2, w = Math.min(9, u - u0 + 3); for (let k = -3; k <= 3; k++) tb.box(horror ? 0xff7a2a : 0xfff2c8, 0.5, 0.02, w, k * 0.9, 0.034, mid); for (const s of [1, -1]) { const lx = s * 3.4, lz = mid - Math.max(w / 2, 4.2), wx = T.ax + T.dz * lx + T.dx * lz, wz = T.az - T.dx * lx + T.dz * lz; if (sdL(wx, wz) < 1.4 || hAt(wx, wz) > 0 || PLAN.overlapsObstacle({ x: wx, z: wz, r: 0.5 }, 0.2) || (PLAN.at(wx, wz) & (R.GATE | R.SPAWN | R.CORE)) || !routeClear(wx, wz)) continue; addOwnBreak(wx, wz, T.yaw, { hx: 0.2, hz: 0.2, h: 1.85, y0: 0, hp: 60, post: true, kind: 'dsign', sparks: horror, colors: [horror ? 0x23272e : 0x8a4f22, horror ? 0xff3a2a : 0xffd84a], scrap: 1 }, (cb) => { cb.box(horror ? 0x23272e : 0x8a4f22, 0.16, 1.5, 0.16, 0, 0.75, 0); cb.box(horror ? 0xff3a2a : 0xffd84a, 0.5, 0.5, 0.08, 0, 1.6, 0); }); } } } }
    // each end is a doorway the tram comes out of and goes into: a tunnel mouth at the edge, a depot shed elsewhere
    const ends = [[0, 1], [L, -1]];
    for (const [u, s] of ends) {
      const z0 = u - s * 1.5, z1 = u + s * 5.2, zm = (z0 + z1) / 2, len = Math.abs(z1 - z0), wall = horror ? P.metalD : 0xc8744a, trim = horror ? P.metal : 0xfff2c8, roof = horror ? 0x23272e : 0xd8442f;
      // four designs on one footprint: 0 depot shed, 1 tunnel mouth (where the line meets the edge), 2 a halt with a pitched roof, 3 a tram barn with a clock tower
      // picked per level from its seed so the two ends differ and levels differ; a tunnel only where the line really meets the edge
      const ei = u === 0 ? 0 : 1, ORD = [1, 2, 3, 0], pick = (i) => ORD[(seed + i * (1 + ((seed >> 2) & 1)) + i) % 4];
      let style = pick(ei); const other = pick(1 - ei);
      if (style === 1 && !(T.edges && T.edges[ei])) style = [2, 3, 0].find((q) => q !== other) ?? 0;
      if (ei === 1 && style === T.ends[0]) style = [2, 3, 0, 1].find((q) => q !== T.ends[0] && (q !== 1 || (T.edges && T.edges[1]))) ?? 0;
      // the barn's clock tower is 17 tall: at an end on the camera's side it would stand in front of 20 units of floor. A low design there.
      if (style === 3) { const ex = T.ax + T.dx * u, ez = T.az + T.dz * u; let hides = false; for (const hh of [6, 10, 14, 17]) if (sdf(ex - 1.2247 * hh, ez - 1.2247 * hh) > 1.5) hides = true; if (hides) style = [2, 0].find((q) => q !== (ei === 1 ? T.ends[0] : -1)) ?? 2; }
      (T.ends = T.ends || [])[ei] = style;
      tb.box(0x0b0c10, 3.8, 3.4, 0.3, 0, 1.7, z0 + s * 0.2); // the dark behind the doorway
      if (style === 1) {
        const stone = horror ? 0x2a2e35 : 0xb9a58c, stone2 = horror ? 0x3a3f47 : 0x9c8a74;
        for (const sx of [1, -1]) { tb.cbox(stone, 1.15, 3.9, len, sx * 2.45, 1.95, zm, 0.1); tb.box(stone2, 0.9, 0.8, len, sx * 1.62, 3.5, zm, 0, 0, sx * 0.62); for (let k = 0; k < 3; k++) tb.box(stone2, 1.2, 0.08, len + 0.06, sx * 2.45, 0.9 + k * 1.1, zm); }
        tb.cbox(stone, 6.1, 0.95, len + 0.4, 0, 4.25, zm, 0.1);
        for (let k = -2; k <= 2; k++) tb.cbox(k % 2 ? stone : stone2, 0.78, 0.62, 0.42, k * 0.86, 3.5 + (2 - Math.abs(k)) * 0.3, z1 + s * 0.05, 0.05, 0, 0, -k * 0.2);
        tb.cbox(trim, 0.8, 1.15, 0.5, 0, 4.25, z1 + s * 0.1, 0.06);
        if (horror) { for (let k = -3; k <= 3; k++) tb.box(k % 2 ? 0xe9b22a : 0x15171b, 0.8, 0.3, 0.1, k * 0.8, 4.55, z1 + s * 0.22, 0, 0, 0.5); for (const sx of [1, -1]) tb.gbox(0xff3a2a, 2.4, 0.3, 0.3, 0.16, sx * 2.45, 3.2, z1 + s * 0.06); tb.ball(0x23272e, 2.6, 0, 0, 4.6, zm - s * 1.0, 1.1, 0.3, 1.0); }
        else { tb.ball(0x6fae5a, 2.9, 1, 0, 4.55, zm - s * 0.8, 1.05, 0.34, 1.0); tb.ball(0x8fc96a, 1.3, 1, 1.4, 4.9, zm - s * 1.6, 1, 0.5, 1); for (const sx of [1, -1]) { tb.cyl(0x8a4f22, 0.07, 0.07, 0.7, 5, sx * 2.45, 3.0, z1 + s * 0.4, Math.PI / 2); tb.gball(0xffe08a, 1.7, 0.24, 0, sx * 2.45, 2.9, z1 + s * 0.75); } }
        // seen from behind (the camera's usual side at one end of every line) the mouth was a blank slab: bank the back into the ground and mark the roof
        tb.cbox(stone2, 6.4, 0.6, 4.4, 0, 2.3, z0 - s * 1.5, 0.1, -s * 0.75, 0, 0); for (const sx of [1, -1]) tb.cbox(stone, 0.5, 1.6, 3.2, sx * 3.0, 0.8, z0 - s * 1.3, 0.1, -s * 0.5, 0, 0);
        for (let k = 0; k < 3; k++) tb.cbox(stone2, 6.3, 0.18, 0.5, 0, 4.8, zm + (k - 1) * len * 0.3, 0.04);
        if (horror) { for (const sx of [1, -1]) for (let k = 0; k < 6; k++) tb.box(k % 2 ? 0xe9b22a : 0x15171b, 0.1, 0.3, len / 6, sx * 3.08, 4.3, zm + (k - 2.5) * (len / 6)); tb.cyl(P.metal, 0.08, 0.08, 0.9, 6, 0, 5.3, zm); tb.gball(0xff3a2a, 2.4, 0.2, 0, 0, 5.85, zm); }
      } else if (style === 2) {
        const glass = horror ? 0x2a4a44 : 0xa8d8f0;
        for (const sx of [1, -1]) { tb.cbox(wall, 0.7, 1.5, len, sx * 2.25, 0.75, zm, 0.06); tb.box(glass, 0.24, 1.7, len - 0.7, sx * 2.25, 2.35, zm); tb.box(trim, 0.34, 0.14, len, sx * 2.25, 1.56, zm); for (const lz of [z0, zm, z1]) tb.cbox(trim, 0.4, 3.5, 0.4, sx * 2.25, 1.75, lz, 0.05); tb.box(roof, 3.5, 0.26, len + 1.3, sx * 1.5, 4.12, zm, 0, 0, -sx * 0.4); for (let k = 0; k < 4; k++) tb.box(trim, 0.5, 0.36, 0.14, sx * (0.5 + k * 0.72), 3.56 - k * 0.3 + 0.62, z1 + s * 0.7, 0, 0, -sx * 0.4); }
        tb.box(trim, 0.34, 0.34, len + 1.5, 0, 4.78, zm);
        tb.cbox(horror ? 0x23272e : 0xfff2c8, 2.7, 0.8, 0.2, 0, 3.5, z1 + s * 0.05, 0.05);
        if (horror) { tb.gbox(0xff3a2a, 2.2, 1.9, 0.26, 0.1, 0, 3.5, z1 + s * 0.16); tb.cyl(P.metal, 0.09, 0.12, 5.4, 6, 3.15, 2.7, z1 - s * 0.6); tb.gbox(0xcfffe6, 1.8, 0.7, 0.3, 0.5, 3.15, 5.3, z1 - s * 0.3); tb.cbox(0x23272e, 0.5, 1.1, 0.5, -3.1, 0.55, z1 - s * 0.4, 0.05); for (let k = 0; k < 4; k++) tb.box(k % 2 ? 0xe9b22a : 0x15171b, 0.2, 0.2, 0.62, -3.1, 1.2, z1 - s * (0.4 + k * 0.62)); }
        else { tb.gbox(0xffe08a, 1.5, 1.9, 0.26, 0.1, 0, 3.5, z1 + s * 0.16); tb.cyl(0x8a4f22, 0.08, 0.1, 3.3, 6, 3.15, 1.65, z1 - s * 0.6); tb.cyl(0xfff2c8, 0.46, 0.46, 0.2, 12, 3.15, 3.6, z1 - s * 0.6, Math.PI / 2); tb.cyl(0xd8442f, 0.54, 0.54, 0.12, 12, 3.15, 3.6, z1 - s * 0.6, Math.PI / 2); tb.box(0x4a2f2a, 0.05, 0.3, 0.26, 3.15, 3.7, z1 - s * 0.6); tb.cbox(0x8a4f22, 0.5, 0.1, 1.8, -3.1, 0.55, zm, 0.03); tb.cbox(0x8a4f22, 0.1, 0.5, 1.8, -3.36, 0.85, zm, 0.03); for (const k of [-0.7, 0.7]) tb.box(0x5a3a22, 0.4, 0.5, 0.1, -3.1, 0.27, zm + k); }
      } else if (style === 3) {
        for (const sx of [1, -1]) { tb.cbox(wall, 0.7, 3.5, len, sx * 2.25, 1.75, zm, 0.06); for (let k = 0; k < 3; k++) tb.box(horror ? 0x15171b : 0xa85a34, 0.74, 0.1, len + 0.04, sx * 2.25, 0.8 + k * 1.0, zm); }
        tb.cbox(roof, 5.9, 0.5, len + 0.6, 0, 3.75, zm, 0.08);
        for (let k = 0; k < 3; k++) tb.cbox(k === 1 ? trim : wall, 5.6 - k * 1.5, 0.62, 0.5, 0, 4.25 + k * 0.6, z1 - s * 0.2, 0.05);
        tb.cyl(horror ? 0x15171b : 0xfff2c8, 0.62, 0.62, 0.16, 12, 0, 4.7, z1 + s * 0.1, Math.PI / 2); tb.box(horror ? 0xff3a2a : 0x4a2f2a, 0.07, 0.42, 0.06, 0, 4.86, z1 + s * 0.2); tb.box(horror ? 0xff3a2a : 0x4a2f2a, 0.3, 0.07, 0.06, 0.12, 4.7, z1 + s * 0.2);
        const tz = zm - s * 1.4; tb.cbox(wall, 1.7, 2.6, 1.7, 0, 5.3, tz, 0.06); tb.cbox(trim, 1.9, 0.24, 1.9, 0, 6.6, tz, 0.04);
        if (horror) { tb.cbox(0x23272e, 1.5, 0.5, 1.5, 0, 6.95, tz, 0.05); tb.cyl(P.metal, 0.05, 0.05, 2.0, 5, 0.4, 8.1, tz); tb.gball(0xff3a2a, 2.6, 0.2, 0, 0.4, 9.15, tz); for (const sx of [1, -1]) tb.gbox(0x49ff8a, 1.6, 0.5, 0.7, 0.1, sx * 0.4, 5.5, tz + s * 0.86); }
        else { tb.cone(roof, 1.5, 1.5, 4, 0, 7.45, tz, 0, Math.PI / 4); tb.gbox(0xffe08a, 1.3, 0.6, 0.8, 0.1, 0, 5.6, tz + s * 0.86); tb.cyl(0x8a4f22, 0.04, 0.04, 0.8, 4, 0, 8.5, tz); tb.cone(0xffd84a, 0.2, 0.34, 3, 0.2, 8.75, tz, 0, 0, -Math.PI / 2); }
      } else {
        for (const sx of [1, -1]) tb.cbox(wall, 0.7, 3.5, len, sx * 2.25, 1.75, zm, 0.06);
        tb.cbox(roof, 5.6, 0.5, len + 0.6, 0, 3.75, zm, 0.08); tb.cbox(trim, 5.3, 0.3, 0.3, 0, 3.4, z1, 0.04);
        for (let k = 0; k < 5; k++) tb.box(k % 2 ? trim : roof, 0.76, 0.34, 0.34, -1.7 + k * 0.85, 4.15, z1);
        if (horror) tb.gbox(0xff3a2a, 2.2, 0.5, 0.2, 0.1, 0, 3.0, z1 + s * 0.06); else tb.gbox(0xffe08a, 1.6, 0.5, 0.2, 0.1, 0, 3.0, z1 + s * 0.06);
      }
      // the walls of the doorway are solid
      const put = (lx, lz, hlx, hlz) => { const wx = T.ax + T.dz * lx + T.dx * lz, wz = T.az - T.dx * lx + T.dz * lz; obstacles.push({ x: wx, z: wz, hx: axial ? Math.abs(T.dz) * hlx + Math.abs(T.dx) * hlz : Math.max(hlx, hlz) * 0.75, hz: axial ? Math.abs(T.dx) * hlx + Math.abs(T.dz) * hlz : Math.max(hlx, hlz) * 0.75, h: 3.8, alive: true, tramEnd: true, nobreak: true, sturdy: true, kind: 'tramdoor' }); };
      if (axial) { put(2.25, zm, 0.4, len / 2); put(-2.25, zm, 0.4, len / 2); put(0, z0, 2.2, 0.3); } else for (const lz of [z0, zm, z1]) { put(2.25, lz, 0.5, 0.5); put(-2.25, lz, 0.5, 0.5); }
      PLAN.claim('BIG', { x: T.ax + T.dx * zm, z: T.az + T.dz * zm, r: 4.2 }, 0, 'tram door');
    }
    const tm = tb.build(); tm.position.set(T.ax, 0, T.az); tm.rotation.y = T.yaw; tm.userData.dyn = true; tm.traverse((/** @type {any} */ m) => { if (m.isMesh) { m.receiveShadow = true; m.castShadow = true; } }); scene.add(tm);
  }
  // ---------- navigation grid ----------
  const N = half * 2;
  const blocked = new Uint8Array(N * N), maskG = new Uint8Array(N * N), comp = new Int16Array(N * N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) maskG[z * N + x] = sdf(x + 0.5 - half, z + 0.5 - half) > 0.6 ? 1 : 0;
  const queue = new Int32Array(N * N);
  let navVer = 0;
  const rebuildNav = () => {
    for (let i = 0; i < blocked.length; i++) blocked[i] = maskG[i] ? 0 : 1;
    for (const o of obstacles) {
      if (!o.alive || o.nonav) continue; // nonav: a vehicle that is driving (vehkit.js): hostiles are steered round its hull, not routed round where it was
      const x0 = Math.max(0, Math.floor(o.x - o.hx - 0.9 + half)), x1 = Math.min(N - 1, Math.floor(o.x + o.hx + 0.9 + half));
      const z0 = Math.max(0, Math.floor(o.z - o.hz - 0.9 + half)), z1 = Math.min(N - 1, Math.floor(o.z + o.hz + 0.9 + half));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) blocked[z * N + x] = 1;
    }
    // connected regions: a spawn or a goal is only useful if it can be walked to
    comp.fill(0); let label = 0;
    for (let s = 0; s < blocked.length; s++) {
      if (blocked[s] || comp[s]) continue;
      label++; let head = 0, tail = 0; comp[s] = label; queue[tail++] = s;
      while (head < tail) { const c = queue[head++], x = c % N, z = (c / N) | 0;
        if (x > 0 && !blocked[c - 1] && !comp[c - 1]) { comp[c - 1] = label; queue[tail++] = c - 1; }
        if (x < N - 1 && !blocked[c + 1] && !comp[c + 1]) { comp[c + 1] = label; queue[tail++] = c + 1; }
        if (z > 0 && !blocked[c - N] && !comp[c - N]) { comp[c - N] = label; queue[tail++] = c - N; }
        if (z < N - 1 && !blocked[c + N] && !comp[c + N]) { comp[c + N] = label; queue[tail++] = c + N; } }
    }
    navVer++;
  };
  // The cells round one obstacle (or an area { x, z, hx, hz }) worked out again at once, from what stands there now: cheap,
  // so a wall that just appeared is never walked into and a gap that just opened is open to new routes straight away. The
  // connected regions and the cached routes wait for the next full rebuild (navDirty: at most every 0.15 s).
  const navPatch = (o) => {
    const x0 = Math.max(0, Math.floor(o.x - o.hx - 0.9 + half)), x1 = Math.min(N - 1, Math.floor(o.x + o.hx + 0.9 + half));
    const z0 = Math.max(0, Math.floor(o.z - o.hz - 0.9 + half)), z1 = Math.min(N - 1, Math.floor(o.z + o.hz + 0.9 + half));
    if (x1 < x0 || z1 < z0) return;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) blocked[z * N + x] = maskG[z * N + x] ? 0 : 1;
    for (const q of obstacles) {
      if (!q.alive || q.nonav) continue;
      const a0 = Math.max(x0, Math.floor(q.x - q.hx - 0.9 + half)), a1 = Math.min(x1, Math.floor(q.x + q.hx + 0.9 + half)); if (a1 < a0) continue;
      const b0 = Math.max(z0, Math.floor(q.z - q.hz - 0.9 + half)), b1 = Math.min(z1, Math.floor(q.z + q.hz + 0.9 + half)); if (b1 < b0) continue;
      for (let z = b0; z <= b1; z++) for (let x = a0; x <= a1; x++) blocked[z * N + x] = 1;
    }
  };
  rebuildNav();
  const cellOf = (x, z) => Math.min(N - 1, Math.max(0, Math.floor(z + half))) * N + Math.min(N - 1, Math.max(0, Math.floor(x + half)));
  const compAt = (x, z) => { const c = cellOf(x, z); if (comp[c]) return comp[c]; for (const d of [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1, 2, -2, 2 * N, -2 * N]) { const k = c + d; if (k >= 0 && k < comp.length && comp[k]) return comp[k]; } return 0; };
  const reachable = (x0, z0, x1, z1) => { const a = compAt(x0, z0), q = compAt(x1, z1); return !a || !q || a === q; };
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
    if (!bx && !bz) {
      if (best < 65535) return false; // on the target cell
      // Standing in a cell the field does not cover: inside the margin kept round an obstacle, or put ashore hard against a closed gap.
      // Callers used to fall back to a straight line from here, which pressed them into the obstacle for good. Make for the nearest
      // cell the field does cover instead (cells cut off from the target, such as the inside of a closed gap, are never covered).
      let br = 1e9, bv = 65535;
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
        if (Math.abs(i) < 2 && Math.abs(j) < 2) continue;
        const nx = cx + i, nz = cz + j; if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const v = d[nz * N + nx]; if (v >= 65535) continue;
        const r = i * i + j * j; if (r < br || (r === br && v < bv)) { br = r; bv = v; bx = i; bz = j; }
      }
      if (!bx && !bz) return false;
    }
    const tx = cx + bx + 0.5 - half - x, tz = cz + bz + 0.5 - half - z;
    const l = Math.hypot(tx, tz) || 1;
    out.x = tx / l; out.z = tz / l;
    return true;
  };

  // ---------- spatial obstacle grid + collision ----------
  const GCELL = 8, GSIDE = Math.ceil((half * 2 + 16) / GCELL), GOFF = half + 8;
  /** @type {any[][]} */
  const obGrid = Array.from({ length: GSIDE * GSIDE }, () => []);
  /** @type {any[]} */
  const dynObs = [];
  let obIndexed = 0, obStamp = 1;
  const gClamp = (v) => (v < 0 ? 0 : v >= GSIDE ? GSIDE - 1 : v);
  const indexOb = (o) => {
    if (o._indexed) return;
    o._indexed = true;
    if (o.moving) { o._dynOb = true; dynObs.push(o); return; }
    o._gx = o.x; o._gz = o.z; o._ghx = o.hx; o._ghz = o.hz;
    const x0 = gClamp(Math.floor((o.x - o.hx + GOFF) / GCELL)), x1 = gClamp(Math.floor((o.x + o.hx + GOFF) / GCELL));
    const z0 = gClamp(Math.floor((o.z - o.hz + GOFF) / GCELL)), z1 = gClamp(Math.floor((o.z + o.hz + GOFF) / GCELL));
    for (let gz = z0; gz <= z1; gz++) {
      const row = gz * GSIDE;
      for (let gx = x0; gx <= x1; gx++) obGrid[row + gx].push(o);
    }
  };
  const syncObGrid = () => {
    while (obIndexed < obstacles.length) indexOb(obstacles[obIndexed++]);
  };
  const checkMovedObs = () => {
    syncObGrid();
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (!o.alive || o._dynOb) continue;
      if (o.x !== o._gx || o.z !== o._gz || o.hx !== o._ghx || o.hz !== o._ghz) { o._dynOb = true; dynObs.push(o); }
    }
  };

  const collide = (e, r = e.radius) => {
    if (obIndexed < obstacles.length) syncObGrid();
    const lim = half - r;
    if (e.x > lim) e.x = lim; else if (e.x < -lim) e.x = -lim;
    if (e.z > lim) e.z = lim; else if (e.z < -lim) e.z = -lim;
    let hit = false;
    // a flying frame may leave the land where there is water under it (never the dressed rim: it turns back 12 short of the edge)
    const overWater = !!(e.flying || e.amphib) && SHP.edge === 'water' && sdL(e.x, e.z) < 0;
    if (overWater) { const fl = half - 12; if (e.x > fl) e.x = fl; else if (e.x < -fl) e.x = -fl; if (e.z > fl) e.z = fl; else if (e.z < -fl) e.z = -fl; }
    if (!overWater) { const m = Math.min(1.6, r * 0.55) + 0.3; let s = sdf(e.x, e.z);
      for (let it = 0; it < 3 && s < m; it++) { let gx = sdf(e.x + 0.4, e.z) - sdf(e.x - 0.4, e.z), gz = sdf(e.x, e.z + 0.4) - sdf(e.x, e.z - 0.4); const gl = Math.hypot(gx, gz) || 1, push = Math.min(m - s, 3) + 0.01; e.x += (gx / gl) * push; e.z += (gz / gl) * push; s = sdf(e.x, e.z); hit = true; } }
    const st = ++obStamp;
    const testCol = (o) => {
      if (!o.alive || o.obb || o._st === st) return;
      o._st = st;
      const dx = e.x - o.x, dz = e.z - o.z;
      const ax = Math.abs(dx) - o.hx, az = Math.abs(dz) - o.hz;
      if (ax > r || az > r) return;
      if (ax <= 0 && az <= 0) {
        if (ax > az) e.x = o.x + Math.sign(dx || 1) * (o.hx + r); else e.z = o.z + Math.sign(dz || 1) * (o.hz + r);
        hit = true;
      } else if (ax > 0 && az > 0) {
        const d = Math.hypot(ax, az);
        if (d < r) { const k = (r - d) / d; e.x += Math.sign(dx) * ax * k; e.z += Math.sign(dz) * az * k; hit = true; }
      } else if (ax > 0) { e.x = o.x + Math.sign(dx) * (o.hx + r); hit = true; }
      else { e.z = o.z + Math.sign(dz) * (o.hz + r); hit = true; }
    };
    const x0 = gClamp(Math.floor((e.x - r + GOFF) / GCELL)), x1 = gClamp(Math.floor((e.x + r + GOFF) / GCELL));
    const z0 = gClamp(Math.floor((e.z - r + GOFF) / GCELL)), z1 = gClamp(Math.floor((e.z + r + GOFF) / GCELL));
    for (let gz = z0; gz <= z1; gz++) {
      const row = gz * GSIDE;
      for (let gx = x0; gx <= x1; gx++) {
        const cell = obGrid[row + gx];
        for (let k = 0; k < cell.length; k++) { const o = cell[k]; if (!o._dynOb) testCol(o); }
      }
    }
    for (let k = 0; k < dynObs.length; k++) testCol(dynObs[k]);
    return hit;
  };
  // Ray vs. shot-blocking obstacles. Returns distance (or maxT) and sets ray.ob.
  /** @type {{ ob: any }} */ const ray = { ob: null }, edgeOb = { x: 0, z: 0, hx: 0.6, hz: 0.6, h: 9, alive: true, edge: true, sturdy: true };
  const rayHit = (x, z, dx, dz, maxT) => {
    if (obIndexed < obstacles.length) syncObGrid();
    let best = maxT; ray.ob = null;
    const st = ++obStamp;
    const testRay = (o) => {
      if (!o.alive || o.h < 1.2 || o._st === st) return;
      o._st = st;
      if (o.roofSkip && Math.abs(x - o.x) <= o.hx + 0.4 && Math.abs(z - o.z) <= o.hz + 0.4) return;
      let t0 = 0, t1 = best;
      if (Math.abs(dx) < 1e-8) { if (Math.abs(x - o.x) > o.hx) return; }
      else { let a = (o.x - o.hx - x) / dx, c = (o.x + o.hx - x) / dx; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return; }
      if (Math.abs(dz) < 1e-8) { if (Math.abs(z - o.z) > o.hz) return; }
      else { let a = (o.z - o.hz - z) / dz, c = (o.z + o.hz - z) / dz; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return; }
      if (t0 < best) { best = t0; ray.ob = o; }
    };
    const ex = x + dx * maxT, ez = z + dz * maxT;
    const x0 = gClamp(Math.floor((Math.min(x, ex) + GOFF) / GCELL)), x1 = gClamp(Math.floor((Math.max(x, ex) + GOFF) / GCELL));
    const z0 = gClamp(Math.floor((Math.min(z, ez) + GOFF) / GCELL)), z1 = gClamp(Math.floor((Math.max(z, ez) + GOFF) / GCELL));
    for (let gz = z0; gz <= z1; gz++) {
      const row = gz * GSIDE;
      for (let gx = x0; gx <= x1; gx++) {
        const cell = obGrid[row + gx];
        for (let k = 0; k < cell.length; k++) { const o = cell[k]; if (!o._dynOb) testRay(o); }
      }
    }
    for (let k = 0; k < dynObs.length; k++) testRay(dynObs[k]);
    if (SHP.edge !== 'water') for (let t = 0.5; t < best; t += 1) { const px = x + dx * t, pz = z + dz * t; if (sdf(px, pz) < -0.9) { best = t; edgeOb.x = px + dx * 0.6; edgeOb.z = pz + dz * 0.6; ray.ob = edgeOb; break; } }
    return best;
  };
  const los = (x0, z0, x1, z1) => {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz);
    if (l < 0.01) return true;
    return rayHit(x0, z0, dx / l, dz / l, l) >= l - 0.01;
  };
  const forEachObInBox = (bx0, bz0, bx1, bz1, fn) => {
    if (obIndexed < obstacles.length) syncObGrid();
    const st = ++obStamp;
    const x0 = gClamp(Math.floor((Math.min(bx0, bx1) + GOFF) / GCELL)), x1 = gClamp(Math.floor((Math.max(bx0, bx1) + GOFF) / GCELL));
    const z0 = gClamp(Math.floor((Math.min(bz0, bz1) + GOFF) / GCELL)), z1 = gClamp(Math.floor((Math.max(bz0, bz1) + GOFF) / GCELL));
    for (let gz = z0; gz <= z1; gz++) {
      const row = gz * GSIDE;
      for (let gx = x0; gx <= x1; gx++) {
        const cell = obGrid[row + gx];
        for (let k = 0; k < cell.length; k++) { const o = cell[k]; if (o.alive && !o._dynOb && o._st !== st) { o._st = st; fn(o); } }
      }
    }
    for (let k = 0; k < dynObs.length; k++) { const o = dynObs[k]; if (o.alive && o._st !== st) { o._st = st; fn(o); } }
  };
  const edgePoint = (awayX, awayZ, minD = 15) => {
    for (let i = 0; i < 160; i++) {
      const x = i < 110 ? awayX + rand(-46, 46) : rand(-half + 3, half - 3), z = i < 110 ? awayZ + rand(-46, 46) : rand(-half + 3, half - 3), s = sdf(x, z);
      if (s < 2 || s > 9 || !reachable(x, z, awayX, awayZ)) continue;
      if (Math.hypot(x - awayX, z - awayZ) < minD) continue;
      const cx = Math.floor(x + half), cz = Math.floor(z + half);
      if (blocked[cz * N + cx] || (PLAN.at(x, z) & R.BIG)) continue;
      return { x, z };
    }
    return randomSpot({ from: { x: awayX, z: awayZ }, minDist: minD, reach: { x: awayX, z: awayZ } });
  };
  // A point near (but not on top of) the player to bring hostiles in.
  const spawnPoint = (px, pz, rMin = 17, rMax = 27) => {
    for (let i = 0; i < 50; i++) {
      const a = rand(6.283), d = rand(rMin, rMax);
      const x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
      if (Math.abs(x) > half - 3 || Math.abs(z) > half - 3 || sdf(x, z) < 1.6) continue;
      if (blocked[Math.floor(z + half) * N + Math.floor(x + half)] || !reachable(x, z, px, pz) || (PLAN.at(x, z) & R.BIG)) continue;
      return { x, z };
    }
    return edgePoint(px, pz, 12);
  };
  const freePoint = (cx, cz, rMin, rMax) => {
    for (let i = 0; i < 40; i++) {
      const a = rand(6.283), d = rand(rMin, rMax);
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (Math.abs(x) > half - 2 || Math.abs(z) > half - 2 || sdf(x, z) < 1.4) continue;
      if (blocked[Math.floor(z + half) * N + Math.floor(x + half)] || (PLAN.at(x, z) & R.BIG)) continue;
      return { x, z };
    }
    return snap(cx, cz);
  };

  // A clear spot inside the footprint. opts: { district, minDist, from: {x,z}, reach: {x,z} }
  const randomSpot = (o = {}) => {
    const d = o.district !== undefined && o.district !== null ? (typeof o.district === 'number' ? districts[o.district] : o.district) : null;
    for (let i = 0; i < 80; i++) {
      let x, z;
      if (d) { const a = rand(6.283), q = Math.sqrt(Math.random()) * d.r; x = d.x + Math.cos(a) * q; z = d.z + Math.sin(a) * q; }
      else { x = rand(-half + 3, half - 3); z = rand(-half + 3, half - 3); }
      if (sdf(x, z) < 2.2 || blocked[cellOf(x, z)] || (PLAN.at(x, z) & (R.BIG | R.TRAM | R.GATE))) continue;
      if (o.from && o.minDist && Math.hypot(x - o.from.x, z - o.from.z) < o.minDist) continue;
      if (o.reach && !reachable(x, z, o.reach.x, o.reach.z)) continue;
      return { x, z };
    }
    return d ? { x: d.x, z: d.z } : { x: 0, z: 0 };
  };
  // The nearest walkable point to (x,z): for anything that was placed by a rule that knows nothing about the footprint.
  const snap = (x, z, margin = 2) => {
    if (sdf(x, z) > margin && !blocked[cellOf(x, z)]) return { x, z };
    for (let r = 2; r < half * 2; r += 2) for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283 + r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (sdf(px, pz) > margin && !blocked[cellOf(px, pz)]) return { x: px, z: pz }; }
    return { x: 0, z: 0 };
  };
  // Route finding for anyone who is not chasing the player: a few cached flow fields, keyed by where they lead.
  const navCache = new Map();
  let navFrame = 0, flowRefreshedAt = -1;
  const navDir = (fx, fz, tx, tz, out) => {
    const key = Math.floor(tx / 3) + ',' + Math.floor(tz / 3);
    let e = navCache.get(key);
    if (!e) {
      if (navCache.size >= 8) { let old = null; for (const [k, v] of navCache) if (!old || v.used < navCache.get(old).used) old = k; e = navCache.get(old); navCache.delete(old); }
      else e = { flow: makeFlow(), ver: -1, used: 0 };
      navCache.set(key, e);
      const g = snap(tx, tz, 0.8); computeFlow(e.flow, g.x, g.z); e.ver = navVer; flowRefreshedAt = navFrame;
    } else if (e.ver !== navVer && flowRefreshedAt !== navFrame) {
      const g = snap(tx, tz, 0.8); computeFlow(e.flow, g.x, g.z); e.ver = navVer; flowRefreshedAt = navFrame;
    }
    e.used = time;
    if (flowDir(e.flow, fx, fz, out)) return true;
    const dx = tx - fx, dz = tz - fz, l = Math.hypot(dx, dz) || 1; out.x = dx / l; out.z = dz / l;
    return false;
  };
  // decks are filled in by whoever builds raised structures: { x, z, hx, hz, y, ramps: [{ x, z, hx, hz, axis: 'x'|'z', dir: 1|-1 }] }
  /** @type {any[]} */ const decks = [];
  const heightAt = (x, z) => {
    let y = BR.heightAt(x, z); // bridge decks (a pontoon rides below the bank, so this can be negative)
    if (feats.length) { const hs = hAt(x, z); if (hs > y) y = hs; } // stepped terraces and courts
    for (const d of decks) {
      if (Math.abs(x - d.x) <= d.hx && Math.abs(z - d.z) <= d.hz) { if (d.y > y) y = d.y; continue; }
      if (d.ramps) for (const r of d.ramps) { if (Math.abs(x - r.x) > r.hx || Math.abs(z - r.z) > r.hz) continue; const t = r.axis === 'x' ? (x - r.x) / (r.hx || 1) : (z - r.z) / (r.hz || 1), k = Math.min(1, Math.max(0, 0.5 + 0.5 * t * (r.dir || 1))); if (d.y * k > y) y = d.y * k; }
    }
    return y;
  };
  // Skip what the camera cannot see: static chunks and prop meshes far from the focus.
  const cull = (cx, cz) => {
    for (const m of chunks) m.visible = m.userData.always || (Math.abs(m.userData.cx - cx) < 104 && Math.abs(m.userData.cz - cz) < 104);
    for (const o of obstacles) { if (!o.mesh || !o.alive) continue; const far = Math.abs(o.x - cx) > 86 || Math.abs(o.z - cz) > 86; if (far && o.mesh.visible) { o.mesh.visible = false; o._culled = true; } else if (!far && o._culled) { o.mesh.visible = true; o._culled = false; } }
  };
  let cullT = 0, curDistrict = null, gateHold = 0;
  const openGate = (i) => {
    const st = stages[i], g = st && st.gate;
    if (!g || !g.alive) return false;
    g.alive = false; st.open = true; if (g.mesh) scene.remove(g.mesh);
    rebuildNav(); navCache.clear();
    if (W.onStage) W.onStage(i + 1, stages[i + 1] || null, g);
    return true;
  };


  // ---------- per-frame ----------
  const anchor = new THREE.Vector3(1e9, 0, 0);
  let time = 0, wacc = 0, amb = 0;
  const weather = T.weather;
  // what drifts through each arena, per layer: [kind, per-second]
  const AMBIENT = {
    patio: [[['butterfly', 3], ['crumbs', 2], ['vent', 2]], [['static', 3], ['sparks', 1.2], ['groundsmoke', 4]]],
    docks: [[['bubbles', 4], ['gull', 0.5], ['mist', 3]], [['drip', 5], ['mist', 4], ['static', 1.5]]],
    festival: [[['lanternglow', 4], ['streamer', 3], ['bubbles', 2]], [['static', 5], ['sparks', 2], ['groundsmoke', 3]]],
    bazaar: [[['spice', 7], ['vent', 2], ['butterfly', 1]], [['cinder', 8], ['sparks', 2.4], ['groundsmoke', 4]]],
    peak: [[['sparkle', 6], ['sprinkle', 3], ['mist', 2]], [['frost', 5], ['static', 2], ['mist', 3]]],
    kitchen: [[['vent', 5], ['bubbles', 2], ['crumbs', 2]], [['vent', 4], ['drip', 3], ['sparks', 1.5], ['static', 2]]],
  }[arenaId][ti];
  const ambAcc = AMBIENT.map(() => 0);
  // navDirty(): a collapse or a pile of rubble asks for the routes to be worked out again; that is done here, at most once
  // every 0.15 s however many asked (docs/PERFORMANCE.md rule 9), never inside the damage call itself (while the level is
  // still being built, before the first frame, it is done at once)
  let navWant = false, navGap = 0;
  const update = (dt, focus, fx, hot, game) => {
    time += dt; navFrame++;
    checkMovedObs();
    navGap -= dt; if (navWant && navGap <= 0) { navWant = false; navGap = 0.15; rebuildNav(); }
    if (W.scenery) W.scenery.update(dt, time, focus, fx, game);
    if (water) water.material.uniforms.time.value = time;
    for (const wm of waterMats) wm.uniforms.time.value = time;
    BR.update(dt, game); if (W.waterLife) W.waterLife.update(dt, focus, fx);
    if ((cullT -= dt) <= 0) { cullT = 0.2; cull(focus.x, focus.z);
      const d = districtAt(focus.x, focus.z); if (d && d !== curDistrict) { curDistrict = d; W.district = d; if (W.onDistrict) W.onDistrict(d); } }
    if (!W.stageLock) { let near = false; for (let i = 0; i < stages.length; i++) { const g = stages[i].gate; if (!g || !g.alive) continue; if (Math.abs(focus.x - g.x) < g.hx + 3.2 && Math.abs(focus.z - g.z) < g.hz + 3.2) { near = true; gateHold += dt; if (gateHold > 0.7) { gateHold = 0; openGate(i); } } break; } if (!near) gateHold = 0; }
    live.cheer = Math.max(0, live.cheer - dt * 1.2);
    for (const c of crowd) {
      if (c.amp) { c.m.position.y = c.base + Math.sin(time * c.sp * 0.1 + c.ph) * c.amp; continue; }
      // onlookers shrink back from a fight that comes close, and lean in again when it moves off
      let near = false;
      if (hot) for (const h of hot) if (Math.abs(h.x - c.bx) < 15 && Math.abs(h.z - c.bz) < 15) { near = true; break; }
      c.fear += ((near ? 1 : 0) - c.fear) * Math.min(1, dt * (near ? 6 : 1.2));
      const sh = horror && c.fear > 0.05 ? Math.sin(time * 31 + c.ph) * 0.05 * c.fear : 0, back = horror ? 1.7 : 0.45; // the market crowd only steps back a little, and cheers
      c.m.position.x = c.bx + c.nx * c.fear * back + sh; c.m.position.z = c.bz + c.nz * c.fear * back + sh;
      c.m.position.y = horror ? (live.cheer > 0.5 ? Math.sin(time * 40 + c.ph) * 0.03 : 0) - c.fear * 0.25 : Math.abs(Math.sin(time * c.sp * (0.5 + c.fear * 0.7) + c.ph)) * (0.1 + live.cheer * 0.55 + c.fear * 0.3);
    }
    live.fear = 0; for (const c of crowd) if (c.fear > live.fear) live.fear = c.fear;
    // motes of pollen and the odd butterfly drifting through the market
    if (!horror && Math.random() < dt * 5) fx.glow.spawn(focus.x + rand(-20, 20), rand(0.6, 3.4), focus.z + rand(-20, 20), rand(-0.7, 0.7), rand(0.05, 0.5), rand(-0.7, 0.7), rand(2.5, 4.5), 0.1, 0.1, 0xffffff, [0xfff0a0, 0xffc0dc, 0xbfefff, 0xd8ffb0][(Math.random() * 4) | 0], 0, 0.2, 0, 1.3);
    if (centerpiece && Math.abs(focus.x - cpos[0]) < 40 && Math.abs(focus.z - cpos[1]) < 40) centerpiece.update(dt, time, fx, cpos[0], cpos[1]);
    if (Math.abs(focus.x - anchor.x) > 7 || Math.abs(focus.z - anchor.z) > 7) {
      anchor.set(Math.round(focus.x / 2) * 2, 0, Math.round(focus.z / 2) * 2);
      lights.sun.target.position.copy(anchor);
      lights.sun.position.copy(anchor).addScaledVector(lights.sun.userData.dir, 70);
      lights.sun.target.updateMatrixWorld();
      if (game && game.px && game.px.renderer) game.px.renderer.shadowMap.needsUpdate = true;
    }
    for (const e of emitters) {
      // steam, smoke and fire belong to the prop they rise from: bound to it on first use, and they stop when it is destroyed
      if (e.ob === undefined) { let best = null, bd = 9; for (const o of obstacles) { if (!o.alive || o.gate) continue; const dx = Math.max(0, Math.abs(o.x - e.x) - o.hx), dz = Math.max(0, Math.abs(o.z - e.z) - o.hz), q = dx * dx + dz * dz; if (q < bd) { bd = q; best = o; } } e.ob = best; }
      if (e.ob && !e.ob.alive) continue;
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
    // the arena's own ambient layer: each market drifts with something different, and so does the war under it
    for (let ai = 0; ai < AMBIENT.length; ai++) {
      ambAcc[ai] += AMBIENT[ai][1] * dt;
      while (ambAcc[ai] > 1) {
        ambAcc[ai] -= 1;
        const x = focus.x + rand(-24, 24), z = focus.z + rand(-24, 24);
        if (Math.abs(x) > half + 4 || Math.abs(z) > half + 4 || (SHP.edge !== 'water' && sdf(x, z) < -3)) continue;
        switch (AMBIENT[ai][0]) {
          case 'butterfly': { const c = [0xffd84a, 0xff9ad0, 0x9ae8ff, 0xffffff][(Math.random() * 4) | 0]; fx.lit.spawn(x, rand(0.8, 2.6), z, rand(-1.2, 1.2), rand(-0.2, 0.5), rand(-1.2, 1.2), rand(2.5, 4.5), 0.11, 0.11, c, c, 0, 0.3); break; }
          case 'crumbs': fx.lit.spawn(x, rand(2, 4), z, rand(-0.5, 0.5), -rand(0.4, 1), rand(-0.5, 0.5), rand(2, 3.5), 0.07, 0.05, 0xf2d6a0, 0xc8964e, 0.6, 0.2, 0.3); break;
          case 'vent': { const e = emitters.length ? emitters[(Math.random() * emitters.length) | 0] : null, vx = e && Math.abs(e.x - focus.x) < 30 && Math.abs(e.z - focus.z) < 30 ? e.x : x, vz = vx === x ? z : e.z; for (let k = 0; k < 3; k++) fx.lit.spawn(vx + rand(-0.4, 0.4), 0.15 + k * 0.3, vz + rand(-0.4, 0.4), rand(-0.25, 0.25), rand(1.1, 2), rand(-0.25, 0.25), rand(1.4, 2.4), 0.25, 1.1, horror ? T.smoke : 0xffffff, horror ? T.smoke : 0xf4f2ea, -0.15, 0.6); break; }
          case 'bubbles': fx.glow.spawn(x, 0.3, z, rand(-0.2, 0.2), rand(0.5, 1.1), rand(-0.2, 0.2), rand(2, 3.5), 0.14, 0.05, 0xffffff, [0xbfefff, 0xffd0e8][(Math.random() * 2) | 0], -0.1, 0.2, 0, 1.1); break;
          case 'gull': for (let k = 0; k < 5; k++) fx.lit.spawn(x + k * 0.5, 8.5 + Math.abs(k - 2) * 0.2, z + Math.abs(k - 2) * 0.5, 4.2, 0, 1, 5, 0.16, 0.16, 0xffffff, 0xe8f0f4, 0, 0); break;
          case 'mist': fx.lit.spawn(x, 0.3, z, rand(0.3, 0.9), rand(0, 0.1), rand(-0.2, 0.2), rand(3.5, 5.5), 0.7, 1.6, horror ? 0x1c2a2a : 0xeaf6fc, horror ? 0x101818 : 0xd8ecf4, 0, 0.1); break;
          case 'lanternglow': fx.glow.spawn(x, rand(2.5, 5), z, rand(-0.2, 0.2), rand(0.1, 0.4), rand(-0.2, 0.2), rand(2.5, 4), 0.16, 0.04, 0xfff0c0, [0xffb04a, 0xff7ab0, 0xffd84a][(Math.random() * 3) | 0], 0, 0, 0, 1.5); break;
          case 'streamer': { const c = [0xe0527a, 0xf2c14e, 0x4fb3bf, 0xfaf3e4, 0x8a4a9c][(Math.random() * 5) | 0]; for (let k = 0; k < 4; k++) fx.lit.spawn(x, 7 - k * 0.22, z + k * 0.1, 0.5, -rand(1.2, 1.5), 0.2, 4.5, 0.12, 0.12, c, c, 0, 0); break; }
          case 'spice': fx.glow.spawn(x, rand(0.4, 3.5), z, rand(0.4, 1.1), rand(-0.1, 0.3), rand(-0.3, 0.3), rand(2, 4), 0.07, 0.02, 0xffe9a0, [0xff9a2e, 0xd8442f, 0xe8d04a][(Math.random() * 3) | 0], 0, 0, 0, 1.3); break;
          case 'sparkle': fx.glow.spawn(x, rand(0.2, 4), z, 0, rand(-0.3, 0.1), 0, rand(0.5, 1.1), 0.02, 0.16, 0xffffff, 0xbfefff, 0, 0, 0, 2.2); break;
          case 'sprinkle': { const c = [0xf08aa8, 0x8ad4d8, 0xfff2c8, 0xffd84a][(Math.random() * 4) | 0]; fx.lit.spawn(x, 9, z, rand(-0.3, 0.3), -rand(2.4, 3.4), rand(-0.3, 0.3), 3.4, 0.09, 0.09, c, c, 0, 0, 0.4); break; }
          // ---- war layer ----
          case 'static': { const y = rand(0.4, 5), c = [T.pal.glow, T.pal.glow2, 0xffffff][(Math.random() * 3) | 0]; for (let k = 0; k < 6; k++) fx.glow.spawn(x + k * 0.34, y, z, rand(9, 14), 0, 0, 0.09, 0.1, 0.02, 0xffffff, c, 0, 0, 0, 2.4); break; }
          case 'sparks': fx.sparks(x, rand(1.6, 3.4), z, 5, T.pal.glow2, 6); if (Math.random() < 0.3) fx.light(x, 2.4, z, T.pal.glow2, 6, 0.1); break;
          case 'groundsmoke': fx.lit.spawn(x, 0.25, z, rand(-0.9, -0.3), rand(0.05, 0.2), rand(-0.3, 0.3), rand(3, 5), 0.5, 1.1, 0x1c1a20, 0x0e0d10, 0, 0.1); break;
          case 'drip': fx.glow.spawn(x, rand(5, 8), z, 0, -rand(9, 13), 0, 0.7, 0.07, 0.05, T.pal.glow, T.pal.glow, 0, 0, 0, 1.6); break;
          case 'cinder': fx.glow.spawn(x, 0.2, z, rand(-0.6, 0.6), rand(0.8, 2.2), rand(-0.6, 0.6), rand(1.5, 3.5), 0.07, 0.02, 0xffb030, 0xff3a10, -0.3, 0, 0, 1.8); break;
          case 'frost': fx.glow.spawn(x, rand(0.2, 3), z, rand(-1.6, -0.6), rand(-0.2, 0.1), rand(-0.2, 0.2), rand(1.2, 2.4), 0.05, 0.02, 0xffffff, 0x4ad8ff, 0, 0, 0, 1.6); break;
        }
      }
    }
  };

  const look = { ...LOOKS[Theme.name], ...(T.look || {}) };
  /** @type {any} */
  const W = {
    live,
    shape: { kind: SHP.kind, edge: SHP.edge, travel: SHP.travel, bounds: { minX: -half, maxX: half, minZ: -half, maxZ: half } }, inside, sdf, maskGrid: { N, half, data: maskG },
    districts, districtAt, district: null, onDistrict: null, randomSpot, snap, reachable,
    stages, stage: 0, stageLock: false, onStage: null, openGate(i) { const ok = openGate(i); if (ok) W.stage = Math.max(W.stage, i + 1); return ok; },
    decks, steps, heights: feats, stepAt: hAt, heightAt, navDir, navDirty(o) { if (o && o.nonav) return; if (time > 0) { navWant = true; if (o) navPatch(o); } else { rebuildNav(); navCache.clear(); } }, cull,
    arena: A, theme: T, pal: P, half, obstacles, lights, look, horror,
    layout: LAY, plan: PLAN, tramLine, corridor: SHP.corridor, layoutCheck(game) { return PLAN.check(game); }, lanes, spots, AV, RING, hasRing, inLane(x, z) { for (const l of lanes) if (Math.abs(x - l.x) < l.hx && Math.abs(z - l.z) < l.hz) return true; return false; },
    collide, rayHit, ray, los, forEachObInBox, edgePoint, freePoint, spawnPoint, center: cpos, makeFlow, computeFlow, flowDir, rebuildNav, update,
    removeObstacle(o) { o.alive = false; if (o.mesh) { o.mesh.traverse((m) => m.geometry && m.geometry.dispose()); scene.remove(o.mesh); } if (!o.nonav) W.navDirty(o); }, // (the routes: at once round it, in full within 0.15 s)
    addObstacle(o) { obstacles.push(o); W.navDirty(o); return o; },
    dispose() { for (const d of disposables) d.dispose(); for (const wm of waterMats) wm.dispose(); BR.dispose(); if (W.waterLife) W.waterLife.dispose(); },
    // the border: water level, the land as drawn, bridges and the boat lanes under them, and the places things come in by
    rimWater: rimIsWater, waterY: SHP.edge === 'water' ? WL : null, waterAt(x, z) { return SHP.edge === 'water' && sdL(x, z) < 0 && (rimIsWater || Math.max(Math.abs(x), Math.abs(z)) < half + 1.3) ? WL : null; }, sdLand: sdL, bridges: BR, boatLanes: BR.lanes, gateways: edgeInfo.gateways, edgeInfo, camLimit: half - 9,
  };
  BR.attach(W);
  if (SHP.edge === 'water') { try { W.waterLife = waterLife(scene, W, { P, horror, half, sdL, seed, lanes: BR.lanes, rimWater: rimIsWater }); } catch (e) { report('world:waterLife', e); } }
  // the look of the place: water, weather, floor art, the world beyond and the sky (each can be switched off)
  PLAN.W = W;
  W.indoor = INDOOR; // a kitchen: walled on the far sides, with a dark void beyond instead of town and sky (edge.js, scenery.js)
  W.lookFlags = { water: true, weather: true, backdrop: true, sky: true, tufts: true, floor: true, grade: true, ...(opts.lookFlags || {}) };
  W.waterU = WXU;
  try { W.scenery = buildScenery(scene, W, { arenaId, seed, opts, P, horror, sdf, half, disposables }); } catch (e) { report('world:scenery', e); W.scenery = null; }
  W.script = W.scenery ? W.scenery.script : null;
  W.splash = (x, z, size = 1) => { if (W.scenery) W.scenery.splash(x, z, size); if (W.waterLife) W.waterLife.splash(x, z, size); };
  W.litter = (x, z, n, spread, up) => { if (W.scenery) W.scenery.litter(x, z, n, spread, up); };
  return W;
}
