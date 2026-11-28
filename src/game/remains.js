// War-layer remains. A defeated frame does not vanish and nothing about it is quick:
//  * the hull shudders and bulges, a seam splits and vents, and its plates peel back or tear off one by one;
//  * what it was built around comes out through the split over several seconds, in pulses, and spreads across the floor:
//    a mass of churned food and tissue (lobes, sacs, strands, membranes), never a tidy heap of one dish;
//  * cables rip free, whip, then hang and drip while the Chorus's light drains down them;
//  * most of the time nobody was left inside. Sometimes a shape lies still in the split. Now and then one crawls out and passes out.
// Remains are scenery: nothing targets them, they never block movement or shots, and shots and blasts break them down.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, toonMat } from '../gfx/build.js';
import { foodPal } from '../mech/animal.js';
import { unskinMech } from '../mech/bake.js';
import { rand } from '../core/util.js';

const V3 = THREE.Vector3;
const _m = new THREE.Matrix4(), _v = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _box = new THREE.Box3(), _c = new THREE.Color(), _c2 = new THREE.Color();
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const backOut = (t) => { const c = 1.4; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const bounce = (t) => { if (t < 0.62) { const k = t / 0.62; return k * k; } if (t < 0.86) { const k = (t - 0.74) / 0.12; return 1 - 0.1 * (1 - k * k); } const k = (t - 0.93) / 0.07; return 1 - 0.03 * (1 - k * k); };
const pick = (a) => a[(Math.random() * a.length) | 0];

// ---- knobs ----
// How often somebody inside is still alive, by what the frame was. `still` = of the rest, how often a body shows in the split.
export const SURVIVE = { frame: 0.2, elite: 0.1, boss: 0.35, small: 0, still: 0.4 };
// Seconds: the seam splits at RUPT; the hull has finished coming apart at SETTLE; the spill keeps coming until about OOZE.
const RUPT = 0.42, SETTLE = 2.1, OOZE = 9, QUIET = 24;

// ---- materials ----
// The spill has its own material (lifted and rimmed, so the war grade cannot crush it) and each remains owns one:
// the vertex shader grows the spill out of the split along its flow, and the fragment shader draws the tissue on the pixel grid.
function spillMat(veins) {
  const m = toonMat({ side: THREE.DoubleSide }), U = m.userData;
  U.char.value = 0.5; m.color.setScalar(1.5); U.rim.value = 0.45; U.rimColor.value.set(1, 0.9, 0.72);
  U.grow = { value: 0 }; U.slump = { value: 0 }; U.snap = { value: 0 }; U.live = { value: 1 }; U.vein = { value: veins ? 1 : 0 };
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uGrow = U.grow; sh.uniforms.uSlump = U.slump; sh.uniforms.uSnap = U.snap; sh.uniforms.uLive = U.live; sh.uniforms.uVein = U.vein;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aOrg;\nattribute vec3 aKind;\nvarying vec3 vOrg;\nuniform float uGrow;\nuniform float uSlump;\nuniform float uSnap;\nuniform float uLive;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vOrg = aKind;
        {
          float gk = clamp((uGrow - aOrg.w) / 0.24, 0.0, 1.0);
          float ge = gk * gk * (3.0 - 2.0 * gk);
          float gy = clamp(gk * 2.0, 0.0, 1.0); gy = gy * (2.0 - gy);
          vec3 rest = transformed;
          bool pool = aKind.x > 1.5 && aKind.x < 2.5;
          if (!pool && aOrg.w > -0.5) {
            float fresh = 1.0 - clamp((uGrow - aOrg.w - 0.24) / 0.5, 0.0, 1.0);
            rest.y *= 1.0 + 0.4 * fresh - 0.14 * uSlump; // piled high as it lands, then it sinks
          }
          if (aKind.x > 3.5 && uSnap > aKind.z) rest.y = 0.03 + rest.y * 0.06; // a string that has parted lies where it fell
          transformed = vec3(mix(aOrg.x, rest.x, ge), mix(aOrg.y, rest.y, pool ? ge : gy), mix(aOrg.z, rest.z, ge));
          transformed += normal * (0.06 * sin(gk * 3.14159)); // it swells as it comes through
          if (aKind.y > 0.0) { float tp = fract(uTime * 0.19 + aKind.z); transformed += normal * (aKind.y * step(0.88, tp) * sin(uTime * 44.0 + aKind.z * 40.0) * uLive); }
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOrg;\nuniform float uVein;')
      .replace('outgoingLight += hpEmV;', `{
          float ok = vOrg.x;
          if (ok > 0.5) { // tissue and wet: drawn per texel, 16 to the unit, like every other painted detail
            vec2 tc = floor(vFx.xy * 32.0);
            float h1 = fract(sin(dot(tc, vec2(12.9898, 78.233))) * 43758.5453);
            vec2 bc = floor(tc / 5.0); float h2 = fract(sin(dot(bc, vec2(39.346, 11.135))) * 24634.6345);
            vec3 on = normalize(normal);
            if (ok < 1.5 || ok > 2.5) {
              if (uVein > 0.5) {
                float vn = abs(fract(tc.x / 13.0 + sin(tc.y / 5.0) * 0.33 + h2 * 0.25) - 0.5);
                float vm = abs(fract(tc.y / 17.0 + sin(tc.x / 7.0) * 0.4) - 0.5);
                if (h2 < 0.2) outgoingLight *= vec3(0.68, 0.5, 0.8);            // bruised
                else if (h2 > 0.84) outgoingLight *= vec3(1.18, 1.1, 0.72);     // fat showing through
                if (vn < 0.045 || vm < 0.03) outgoingLight = mix(outgoingLight, vec3(0.34, 0.02, 0.08), ok > 2.5 ? 0.8 : 0.55); // veins
              }
              if (h1 < 0.06) outgoingLight *= 0.55;                              // pores
              if (h1 > 0.95 && on.z > 0.3) outgoingLight += vec3(0.5, 0.46, 0.38); // wet points
            } else {
              float hs = fract(sin(dot(floor(tc / vec2(3.0, 1.0)), vec2(27.17, 61.7))) * 9431.31);
              if (hs > 0.9) outgoingLight += vec3(0.34, 0.32, 0.28);             // a pool carries streaks of light
              else if (hs < 0.12) outgoingLight *= 0.72;
            }
          }
        }
        outgoingLight += hpEmV;`);
  };
  m.customProgramCacheKey = () => 'hp-spill-2';
  return m;
}
let PLAIN_MAT = null, CRIT_MAT = null;
const plainMat = () => { if (!PLAIN_MAT) { PLAIN_MAT = toonMat(); PLAIN_MAT.userData.char.value = 0.5; PLAIN_MAT.color.setScalar(1.5); PLAIN_MAT.userData.rim.value = 0.45; PLAIN_MAT.userData.rimColor.value.set(1, 0.9, 0.72); } return PLAIN_MAT; };
const critMat = () => { if (!CRIT_MAT) { CRIT_MAT = toonMat(); CRIT_MAT.userData.char.value = 0.5; CRIT_MAT.color.setScalar(1.05); CRIT_MAT.userData.rim.value = 0.4; CRIT_MAT.userData.rimColor.value.set(0.85, 1, 0.75); } return CRIT_MAT; };

const SLIME = 0xb8cc2c, BILE = 0x8a9a24, GORE = 0xb0121c, GORE_D = 0x5e0a14, CHORUS = 0xff4a92, INNARD = 0xd8f23c, INNARD_HOT = 0xfff0a0;
const FLESH = [0xb8242c, 0x8e1a26, 0xd24a48, 0xe0b25e, 0xd8c078, 0x6a3a6e, 0xe08a8a, 0x94a030]; // raw, dark, wet red, fat, fat, bruise, pink, bile
const GUT = [0xe2a09a, 0xd88078, 0xe8c896, 0xb85a66];
const WIRE_COLS = [0xd23a3a, 0x30b4b8, 0xa8a83a]; // ribbed conduit, power, fluid
// Frames that share a body with another type still spill their own dish.
const TYPE_RECIPE = { flamer: 't_chili', charger: 't_nacho', warden: 't_stew', a_burrow: 't_truffle', a_hazard: 't_spill', a_conduct: 't_candy', a_relink: 't_setting' };

// What a body was built around. it = [palette key, shape, how many, size]; s = sauce pooled underneath; b = what it is packed with.
// Nothing spills as one dish: _dress folds two or three other recipes through it.
const RECIPE = {
  core_std: { s: 'butter', b: 'toast', it: [['toast', 'slab', 5, 1.1], ['lettuce', 'leaf', 6, 1], ['tomato', 'disc', 4, 0.9], ['cheese', 'slab', 3, 0.8], ['crust', 'crumb', 10, 1]] },
  core_light: { s: 'woodD', b: 'rice', it: [['rice', 'ball', 12, 0.62], ['salmon', 'slab', 4, 0.9], ['nori', 'slab', 4, 0.8], ['salmon', 'pearl', 12, 0.9], ['avo', 'cube', 3, 0.8]] },
  core_heavy: { s: 'butter', b: 'toast', it: [['toast', 'slab', 6, 1.2], ['meat', 'disc', 4, 1], ['lettuce', 'leaf', 5, 1], ['cheese', 'slab', 4, 0.9], ['olive', 'ball', 4, 0.5], ['pick', 'stick', 2, 0.9]] },
  core_reactor: { s: 'broth', b: 'noodle', it: [['noodle', 'noodle', 16, 1], ['meat', 'ball', 4, 0.75], ['lettuce', 'leaf', 4, 0.9], ['tomato', 'disc', 2, 0.8], ['cream', 'egg', 2, 1]] },
  core_taco: { s: 'tomato', b: 'meat', it: [['taco', 'shard', 6, 1.2], ['lettuce', 'leaf', 8, 0.9], ['tomato', 'cube', 8, 0.9], ['meat', 'crumb', 12, 1.1], ['cheese', 'slab', 4, 0.6]] },
  core_berry: { s: 'berryD', b: 'berryD', it: [['berry', 'ball', 12, 0.95], ['berryD', 'ball', 8, 0.8], ['leaf', 'leaf', 5, 0.8], ['berry', 'pearl', 8, 1.2]] },
  core_bao: { s: 'syrup', b: 'bun', it: [['bun', 'big', 6, 0.95], ['meat', 'crumb', 9, 1.1], ['wood', 'slab', 4, 0.8], ['leaf', 'leaf', 3, 0.8], ['bun', 'ball', 4, 0.8]] },
  core_caprese: { s: 'olive', b: 'cream', it: [['tomato', 'disc', 7, 1.1], ['cream', 'disc', 6, 1.05], ['leaf', 'leaf', 8, 0.9], ['tomato', 'ball', 3, 0.8]] },
  core_churros: { s: 'syrup', b: 'cake', it: [['cake', 'stick', 10, 1], ['cake', 'ring', 3, 1], ['cream', 'crumb', 12, 0.8], ['bun', 'shard', 3, 1]] },
  core_benedict: { s: 'butter', b: 'bun', it: [['bun', 'disc', 4, 1.3], ['salmon', 'slab', 4, 0.9], ['cream', 'egg', 4, 1.1], ['leaf', 'leaf', 3, 0.7], ['butter', 'ball', 4, 0.6]] },
  core_parfait: { s: 'icing', b: 'cream', it: [['icing', 'big', 4, 0.8], ['cream', 'big', 4, 0.75], ['berry', 'ball', 6, 0.7], ['eyeW', 'shard', 5, 1], ['cherry', 'ball', 3, 0.6], ['butter', 'stick', 2, 0.9]] },
  core_bagel: { s: 'cream', b: 'crust', it: [['crust', 'bagel', 4, 1], ['salmon', 'slab', 4, 0.9], ['cream', 'ball', 5, 0.8], ['seed', 'crumb', 14, 0.6], ['leaf', 'leaf', 2, 0.6]] },
  core_burrito: { s: 'tomato', b: 'rice', it: [['rice', 'ball', 14, 0.5], ['meat', 'crumb', 10, 1], ['bun', 'slab', 3, 1.3], ['tomato', 'cube', 6, 0.8], ['lettuce', 'leaf', 4, 0.8], ['nail', 'shard', 3, 0.9]] },
  core_avocado: { s: 'avo', b: 'avo', it: [['avo', 'big', 5, 0.8], ['woodD', 'big', 1, 1.1], ['avoD', 'slab', 4, 1], ['avo', 'ball', 5, 0.7], ['tomato', 'cube', 3, 0.7]] },
  core_boba: { s: 'cake', b: 'cake', it: [['nori', 'pearl', 26, 1.25], ['eyeW', 'shard', 4, 1.1], ['icing', 'stick', 1, 1.2], ['cream', 'ball', 3, 0.7], ['nori', 'ball', 5, 0.45]] },
  core_pie: { s: 'cherry', b: 'crust', it: [['crust', 'shard', 7, 1.2], ['cherry', 'ball', 9, 0.6], ['crust', 'slab', 3, 0.9], ['cream', 'ball', 3, 0.7]] },
  core_bento: { s: 'woodD', b: 'rice', it: [['rice', 'ball', 10, 0.6], ['salmon', 'cube', 4, 0.9], ['cheese', 'cube', 3, 0.9], ['lettuce', 'leaf', 4, 0.8], ['nori', 'slab', 3, 0.8], ['wood', 'slab', 3, 1]] },
  core_waffle: { s: 'syrup', b: 'cake', it: [['cake', 'slab', 5, 1.2], ['berry', 'ball', 5, 0.7], ['cream', 'big', 3, 0.7], ['butter', 'slab', 2, 0.5], ['cherry', 'ball', 2, 0.6]] },
  core_dumpling: { s: 'syrup', b: 'bun', it: [['bun', 'ball', 9, 1.05], ['meat', 'crumb', 7, 1], ['leaf', 'leaf', 4, 0.8], ['wood', 'slab', 2, 0.8]] },
  t_chili: { s: 'tomato', b: 'meat', it: [['tomato', 'shard', 9, 1.05], ['meat', 'crumb', 14, 1.1], ['cherry', 'ball', 9, 0.5], ['cheese', 'slab', 3, 0.7], ['leaf', 'leaf', 3, 0.7], ['tomato', 'stick', 3, 0.7]] },
  t_nacho: { s: 'cheese', b: 'taco', it: [['taco', 'shard', 11, 1.15], ['cheese', 'big', 3, 0.7], ['avo', 'ball', 5, 0.7], ['tomato', 'cube', 6, 0.8], ['olive', 'ring', 5, 0.6], ['cream', 'ball', 3, 0.7]] },
  t_stew: { s: 'broth', b: 'meat', it: [['meat', 'cube', 9, 1.35], ['butter', 'disc', 6, 0.9], ['bun', 'ball', 5, 0.95], ['leaf', 'leaf', 4, 0.8], ['wood', 'stick', 2, 1.3], ['cream', 'egg', 2, 1]] },
  // four of the archetypes get a mix of their own (the rest fall back to their body's recipe)
  t_truffle: { s: 'broth', b: 'nori', it: [['nori', 'ball', 8, 1.0], ['wood', 'stick', 5, 1.1], ['meat', 'crumb', 12, 0.9], ['cream', 'slab', 3, 0.8], ['leaf', 'leaf', 5, 0.8], ['seed', 'crumb', 10, 0.6]] },
  t_spill: { s: 'syrup', b: 'butter', it: [['butter', 'disc', 6, 1.0], ['cream', 'egg', 4, 1.0], ['tomato', 'shard', 6, 0.8], ['cheese', 'slab', 3, 0.8], ['bun', 'shard', 5, 0.9], ['berry', 'ball', 5, 0.5]] },
  t_candy: { s: 'icing', b: 'cake', it: [['cherry', 'ball', 8, 0.7], ['icing', 'stick', 6, 1.1], ['cake', 'ring', 3, 1.0], ['cream', 'crumb', 12, 0.7], ['berry', 'pearl', 10, 0.9], ['butter', 'cube', 3, 0.7]] },
  t_setting: { s: 'cream', b: 'bun', it: [['bun', 'slab', 4, 1.0], ['salmon', 'slab', 3, 0.9], ['leaf', 'leaf', 5, 0.8], ['cream', 'ball', 4, 0.8], ['cheese', 'cube', 5, 0.7], ['seed', 'crumb', 12, 0.6], ['tomato', 'disc', 3, 0.8]] },
  // the small machines carry a mouthful each; the Giraffe is a banana split; the Chorus is mostly itself
  drone: { s: 'berryD', b: 'berryD', it: [['berry', 'ball', 5, 0.8], ['leaf', 'leaf', 2, 0.7], ['berry', 'pearl', 5, 1.2]] },
  roller: { s: 'broth', b: 'meat', it: [['meat', 'ball', 5, 0.9], ['noodle', 'noodle', 5, 0.9], ['tomato', 'cube', 3, 0.8]] },
  turret: { s: 'cream', b: 'cream', it: [['cream', 'crumb', 14, 0.8], ['eyeW', 'shard', 3, 0.9], ['nail', 'disc', 2, 0.9], ['cream', 'ball', 3, 0.6]] },
  giraffe: { s: 'syrup', b: 'cream', it: [['butter', 'stick', 6, 1.6], ['icing', 'big', 5, 1], ['cream', 'big', 5, 0.95], ['cake', 'big', 4, 0.9], ['cherry', 'ball', 6, 0.7], ['eyeW', 'shard', 6, 1.3], ['berry', 'ball', 6, 0.7]] },
  chorus: { s: 'icing', b: 'icing', it: [['icing', 'big', 10, 1.1], ['cheek', 'big', 6, 0.9], ['icing', 'noodle', 14, 1.3], ['cream', 'ball', 6, 0.7], ['eyeW', 'shard', 5, 1.2]] },
};
const MIXERS = ['core_std', 'core_reactor', 'core_taco', 'core_berry', 'core_bao', 'core_burrito', 'core_pie', 'core_bagel', 'core_waffle', 'core_dumpling', 't_chili', 't_stew', 'core_light'];

// ---- organic shapes ----
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let u = x - xi, v = y - yi, w = z - zi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = lerp(lerp(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), lerp(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v), b = lerp(lerp(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), lerp(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v);
  return lerp(a, b, w);
}
// A lobed, creased mass. Never a sphere: the surface is pushed in and out and folded along wandering creases.
function organ(r, det, amp, sx = 1, sy = 1, sz = 1, crease = 0.6) {
  let g = new THREE.IcosahedronGeometry(1, det); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, sd = Math.random() * 60;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = vnoise(x * 1.5 + sd, y * 1.5, z * 1.5 + sd * 0.3) * 0.65 + vnoise(x * 3.4 + 5, y * 3.4 + sd, z * 3.4) * 0.35;
    const rg = Math.abs(vnoise(x * 2.7 + sd * 2, y * 2.7 + 3, z * 2.7) - 0.5), cr = rg < 0.1 ? 1 - rg / 0.1 : 0;
    const k = Math.max(0.3, 1 + amp * (n - 0.5) * 2.2 - crease * amp * cr) * r;
    p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
  }
  g.computeVertexNormals();
  return g;
}
// A strand swept along a path: thick at the root, thin at the tip, swelling and pinching along the way.
function strandGeo(pts, r0, r1, seg, lump = 0.25) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), g = new THREE.TubeGeometry(curve, seg, r0, 5, false), pos = g.attributes.position, ring = 6, ph = Math.random() * 6;
  for (let i = 0; i <= seg; i++) { const t = i / seg, k = lerp(1, r1 / r0, t) * (1 + lump * Math.sin(t * seg * 1.7 + ph)); curve.getPointAt(t, _v); for (let j = 0; j < ring; j++) { const q = i * ring + j; pos.setXYZ(q, _v.x + (pos.getX(q) - _v.x) * k, _v.y + (pos.getY(q) - _v.y) * k, _v.z + (pos.getZ(q) - _v.z) * k); } }
  g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}
// A pool with a wandering edge and a tongue or two running off it.
function poolGeo(r, n = 13, tongue = 0) {
  const pos = [], sd = Math.random() * 40, ta = Math.random() * 6.28, rad = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; let d = Math.atan2(Math.sin(a - ta), Math.cos(a - ta)); rad.push(r * (0.7 + 0.55 * vnoise(Math.cos(a) * 1.3 + sd, Math.sin(a) * 1.3, sd) + tongue * Math.exp(-d * d * 7))); }
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, ra = rad[i], rb = rad[(i + 1) % n]; pos.push(0, 0, 0, Math.sin(b) * rb, 0, Math.cos(b) * rb, Math.sin(a) * ra, 0, Math.cos(a) * ra); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); const nr = new Float32Array(pos.length); for (let i = 1; i < nr.length; i += 3) nr[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  return g;
}
// A membrane hung between a row of points up on the hull and a row down in the spill.
function sheetGeo(top, bot, sag) {
  const nu = top.length, nv = 4, P = [], sd = Math.random() * 30, pos = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const t = j / nv, s = Math.sin(Math.PI * t), a = top[i], b = bot[i]; P.push(new V3(lerp(a.x, b.x, t) + (vnoise(i * 0.9 + sd, j * 0.9, 0) - 0.5) * 0.3 * s, lerp(a.y, b.y, t) - sag * s * (0.6 + 0.8 * vnoise(i * 0.7, j, sd)), lerp(a.z, b.z, t) + (vnoise(i, j * 0.8 + sd, 4) - 0.5) * 0.3 * s)); }
  const at = (i, j) => P[j * nu + i];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu - 1; i++) { if (h3(i + sd, j, 2) < 0.12) continue; const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z); } // holes: it is torn
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
  return g;
}
// Give every geometry pushed since `from` its emergence data: where it comes out of (ox, oy, oz), when (birth: a number, or a function of where it ends up),
// what it is (0 food / hardware, 1 tissue, 2 pool, 3 membrane, 4 string) and how it twitches.
function tag(b, from, ox, oy, oz, birth, kind = 0, tw = 0, own = false) {
  for (let q = from; q < b.solid.length; q++) {
    const g = b.solid[q]; if (g.attributes.aOrg) continue;
    const pos = g.attributes.position, n = pos.count, o = new Float32Array(n * 4), kk = new Float32Array(n * 3), ph = Math.random();
    for (let i = 0; i < n; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); o[i * 4] = own ? x : ox; o[i * 4 + 1] = own ? y : oy; o[i * 4 + 2] = own ? z : oz; o[i * 4 + 3] = typeof birth === 'function' ? birth(x, y, z) : birth; kk[i * 3] = kind; kk[i * 3 + 1] = tw; kk[i * 3 + 2] = ph; }
    g.setAttribute('aOrg', new THREE.BufferAttribute(o, 4)); g.setAttribute('aKind', new THREE.BufferAttribute(kk, 3));
  }
}
const still = (g) => { const pos = g.attributes.position, n = pos.count, o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = pos.getX(i); o[i * 4 + 1] = pos.getY(i); o[i * 4 + 2] = pos.getZ(i); o[i * 4 + 3] = -1; } g.setAttribute('aOrg', new THREE.BufferAttribute(o, 4)); g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); return g; };

function item(b, key, shape, x, y, z, s) {
  const rx = rand(-0.7, 0.7), ry = rand(6.28), rz = rand(-0.7, 0.7);
  switch (shape) {
    case 'slab': b.cbox(key, 0.5 * s, 0.11 * s, 0.46 * s, x, y, z, 0.03, rx, ry, rz); break;
    case 'leaf': b.box(key, 0.52 * s, 0.035, 0.34 * s, x, y, z, rx, ry, rz); b.box(key, 0.3 * s, 0.035, 0.42 * s, x + 0.06, y + 0.03, z, -rx, ry + 0.9, rz * 0.5); break;
    case 'disc': b.cyl(key, 0.24 * s, 0.24 * s, 0.08 * s, 8, x, y, z, rx, ry, rz); break;
    case 'crumb': b.box(key, 0.12 * s, 0.1 * s, 0.13 * s, x, y, z, rx, ry, rz); break;
    case 'cube': b.box(key, 0.18 * s, 0.17 * s, 0.18 * s, x, y, z, rx, ry, rz); break;
    case 'ball': b._push(organ(0.19 * s, s > 0.9 ? 1 : 0, 0.28, rand(0.9, 1.2), rand(0.7, 1), rand(0.9, 1.2), 0.4), key, 0, x, y, z, rx, ry, rz); break; // burst, split, squashed: never round
    case 'big': b._push(organ(0.32 * s, 1, 0.34, rand(0.9, 1.2), rand(0.6, 0.85), rand(0.9, 1.2), 0.7), key, 0, x, y + 0.04, z, rx * 0.5, ry, rz * 0.5); break;
    case 'pearl': b._push(new THREE.IcosahedronGeometry(0.075 * s, 0), key, 0, x, y, z, rx, ry, rz); break;
    case 'ring': b.torus(key, 0.2 * s, 0.065 * s, x, y, z, Math.PI / 2 + rx, ry, rz, 8); break;
    case 'bagel': b.torus(key, 0.21 * s, 0.11 * s, x, y + 0.05, z, Math.PI / 2 + rx * 0.6, ry, rz * 0.6, 9); break;
    case 'noodle': b.torus(key, rand(0.2, 0.32) * s, 0.034 * s, x, y, z, Math.PI / 2 + rx * 1.4, ry, rz * 1.4, 8); break;
    case 'stick': b.cyl(key, 0.055 * s, 0.055 * s, 0.7 * s, 6, x, y + 0.04, z, Math.PI / 2 + rx * 0.5, ry, rz); break;
    case 'shard': b.cone(key, 0.2 * s, 0.42 * s, 4, x, y, z, Math.PI / 2 + rx, ry, rz); break;
    case 'egg': b.cyl(key, 0.26 * s, 0.22 * s, 0.07 * s, 10, x, y, z, rx * 0.4, ry, rz * 0.4); b._push(organ(0.11 * s, 1, 0.2, 1, 0.7, 1, 0.3), 'butter', 0, x, y + 0.07 * s, z, 0, ry, 0); break;
    default: b._push(organ(0.15 * s, 0, 0.3), key, 0, x, y, z, rx, ry, rz);
  }
}

// The spill, built facing +z (the way it runs): it comes out of the split hull behind it (at -back), heaps under the split and runs forward
// across the floor in a tongue. o: { key, mix[], fp, Rm, H, Hb, back, gore (2 full, 1 reduced), crack, q (how much of everything), gnd(x, z), dead (a body to leave in it) }.
// Returns { group, hAt, mouth, bubbles[], leaks[] }.
function buildSpill(o) {
  const R = RECIPE[o.key] || RECIPE.core_std, fp = o.fp, Rm = o.Rm, H = o.H, Hb = o.Hb, back = o.back, k = Rm / 0.7, q = o.q || 1, full = o.gore >= 2, b = new Builder(fp);
  const hex = (c) => (typeof c === 'number' ? c : fp[c] ?? 0xd8b070);
  const mute = (c) => { if (full) return c; _c.set(hex(c)); const l = (_c.r + _c.g + _c.b) / 3; return _c.lerp(_c2.setRGB(l, l * 0.96, l * 0.86), 0.55).getHex(); }; // reduced: the colour is knocked back
  const flesh = () => (full ? pick(FLESH) : _c.set(hex(R.b)).lerp(_c2.set(0x9a8a72), 0.5).getHex());
  const tint = (c, toward, t) => _c.set(hex(c)).lerp(_c2.set(toward), t).getHex();
  const N = (n) => Math.max(1, Math.round(n * q));
  // how high it stands at (x, z): a crest under the split, a lower tongue running out
  const hAt = (x, z) => H * Math.exp(-((x / (Rm * 0.8)) ** 2) - (((z + Rm * 0.05) / (Rm * 0.95)) ** 2)) + H * 0.42 * Math.exp(-((x / (Rm * 0.62)) ** 2) - (((z - Rm * 1.45) / (Rm * 0.95)) ** 2));
  const gnd = (x, z) => { const g = o.gnd ? o.gnd(x, z) : 0; return g === null || g > 0.3 ? null : Math.max(-1.5, g); }; // it will not climb, and it stops at an edge
  const mouth = new V3(0, Math.min(Hb * 0.6, H * 1.1), -back * 0.45);
  // later the further it has to run
  const bz = (x, y, z) => clamp01((z + back * 0.5) / (Rm * 3.5)) * 0.72 + Math.abs(x) / (Rm * 9) + h3(x * 7, y * 3, z * 5) * 0.08;
  const bubbles = [], leaks = [];
  let m0;
  // --- pools: its own sauce, the sauces of what is mixed through it, blood, bile, clear slime. Each on its own level so none fight.
  b.ao = 0; let lv = 0.016;
  const pool = (c, r, x, z, birth, tongue = 0) => { const g = gnd(x, z); if (g === null) return false; m0 = b.solid.length; lv += 0.0031; b._push(poolGeo(r, r > Rm * 0.5 ? 15 : 10, tongue), mute(c), 0, x, lv + g, z, 0, rand(6.28), 0); tag(b, m0, x, lv + g, z, birth, 2); return true; };
  const sauces = [R.s, ...o.mix.map((mk) => RECIPE[mk].s)];
  pool(sauces[0], Rm * 1.3, 0, Rm * 0.7, 0.22, 0.5); pool(sauces[1] ?? sauces[0], Rm * 0.9, Rm * rand(-0.35, 0.35), Rm * 1.9, 0.5, 0.7); pool(sauces[2] ?? sauces[0], Rm * 0.7, Rm * rand(-0.8, 0.8), Rm * 1.1, 0.4, 0.5);
  for (let i = 0; i < N(7); i++) { const a = rand(-2.2, 2.2), d = Rm * rand(1.5, 3.1); if (pool(sauces[i % sauces.length], Rm * rand(0.14, 0.34), Math.sin(a) * d, Rm * 0.6 + Math.cos(a) * d, rand(0.6, 0.98), 0.9) && i < 3) bubbles.push([Math.sin(a) * d, lv, Rm * 0.6 + Math.cos(a) * d]); }
  if (full) {
    pool(GORE, Rm * 1.0, Rm * rand(-0.4, 0.4), Rm * rand(0.2, 0.7), 0.3, 0.6); pool(GORE_D, Rm * 0.62, Rm * rand(-0.9, 0.9), -back * rand(0.5, 1.0), 0.12, 0.4); pool(GORE_D, Rm * 0.45, Rm * rand(-0.3, 0.3), Rm * rand(0.5, 1.0), 0.46, 0.3);
    for (let i = 0; i < N(8); i++) { const a = rand(6.28), d = Rm * rand(1.0, 2.7); pool(i % 3 ? GORE : GORE_D, Rm * rand(0.07, 0.2), Math.sin(a) * d, Rm * 0.3 + Math.cos(a) * d, rand(0.5, 1.0), 1.1); }
    pool(BILE, Rm * 0.4, Rm * rand(-1.0, -0.4), Rm * rand(0.3, 1.2), 0.7, 0.8); pool(SLIME, Rm * 0.26, Rm * rand(0.5, 1.1), Rm * rand(-0.3, 0.6), 0.8, 0.8);
  }
  bubbles.push([Rm * rand(-0.3, 0.3), 0.05, Rm * rand(0.5, 1.2)], [Rm * rand(-0.4, 0.4), 0.05, Rm * rand(1.4, 2.1)]);
  // --- secondary leaks: joints, vents and barrels round the hull each feed a small pool of their own
  for (let i = 0; i < N(4); i++) { const a = rand(6.28), d = back * rand(0.9, 1.5), x = Math.sin(a) * d, z = -back + Math.cos(a) * d; if (pool(i & 1 ? (full ? GORE_D : sauces[0]) : BILE, Rm * rand(0.12, 0.22), x, z, rand(0.75, 1.02), 0.4)) leaks.push([x, rand(0.35, 0.9) * Math.max(0.6, Hb), z]); }
  b.ao = 0.32;
  // --- the mass: lobes of it packed under the split and slumping out along the tongue
  b.fade(0.18, 0x2a0d10);
  const base = hex(R.b), nL = N(9);
  for (let i = 0; i < nL; i++) {
    const u = i / Math.max(1, nL - 1), z = Rm * lerp(-0.5, 2.1, u) + Rm * rand(-0.12, 0.12), x = Rm * rand(-0.42, 0.42) * (u > 0.6 ? 0.6 : 1), h = hAt(x, z), rr = Rm * rand(0.36, 0.52) * (u > 0.6 ? 0.78 : 1), g = gnd(x, z); if (g === null) continue;
    m0 = b.solid.length; b._push(organ(rr, u < 0.3 ? 2 : 1, 0.3, rand(1, 1.3), Math.max(0.3, (h * 0.75) / rr), rand(1, 1.3)), i % 3 === 0 ? tint(base, flesh(), 0.45) : tint(flesh(), base, 0.3), 0, x, h * 0.4 + g, z, rand(-0.2, 0.2), rand(6.28), rand(-0.2, 0.2));
    tag(b, m0, mouth.x, mouth.y, mouth.z, bz(x, 0, z), 1, i % 4 === 1 ? 0.035 * k : 0);
  }
  m0 = b.solid.length; b._push(organ(Rm * 0.52, 1, 0.3, 1.1, (Hb * 0.6) / (Rm * 0.52), 1.1), tint(flesh(), 0x2a0d10, 0.35), 0, 0, Hb * 0.36, -back, 0, rand(6.28), 0); tag(b, m0, 0, 0, 0, -1, 1, 0.02 * k, true); // the rest of it, still inside
  b.fade(0);
  // --- sacs: smooth, tight, clustered; the pale ones are membrane and show their veins
  for (let i = 0; i < N(5); i++) {
    const z = Rm * rand(-0.3, 1.5), x = Rm * rand(-0.6, 0.6), g = gnd(x, z); if (g === null) continue; const rr = Rm * rand(0.16, 0.26), y = hAt(x, z) * rand(0.7, 1) + rr * 0.4 + g;
    m0 = b.solid.length; b._push(organ(rr, 1, 0.12, rand(0.8, 1.1), rand(0.8, 1.3), rand(1, 1.5), 0.2), full ? pick([0xe8b4a8, 0xe8d09a, 0xc890b0, 0xd87a7a]) : tint(base, 0xd8c8b0, 0.5), 0, x, y, z, rand(-0.5, 0.5), rand(6.28), rand(-0.5, 0.5));
    tag(b, m0, mouth.x, mouth.y, mouth.z, bz(x, 0, z) + 0.05, 3, i === 0 ? 0.03 * k : 0);
    if (i < 2) bubbles.push([x, y + rr, z]);
  }
  // --- loops of it: gut and noodle wound through the mass and trailing off down the tongue
  const guts = [...GUT.map((c) => (full ? c : tint(base, 0xc8b8a0, 0.4))), fp.noodle ?? 0xe8d8a0];
  for (let i = 0; i < N(8); i++) {
    const pts = []; let x = Rm * rand(-0.5, 0.5), z = Rm * rand(-0.4, 1.2), a = rand(-0.6, 0.6), ok = true; const rr = 0.07 * k * rand(0.7, 1.3), n = 7;
    for (let j = 0; j < n; j++) { const g = gnd(x, z); if (g === null) { ok = false; break; } pts.push(new V3(x, Math.max(rr * 0.8, hAt(x, z) * rand(0.85, 1.05) + rr * 0.6) + g, z)); a += rand(-1.3, 1.3); x += Math.sin(a) * Rm * 0.32; z += Math.cos(a) * Rm * 0.32 + Rm * 0.08; x *= 0.92; }
    if (!ok || pts.length < 3) continue;
    m0 = b.solid.length; b._push(strandGeo(pts, rr, rr * rand(0.6, 1), 11, 0.22), pick(guts), 0, 0, 0, 0, 0, 0, 0); tag(b, m0, mouth.x, mouth.y, mouth.z, bz, 1, i === 2 ? 0.02 * k : 0);
  }
  // --- food: what it was built round, with two or three other dishes churned through it, half sunk in the mass
  const lots = [[R, 1.05], ...o.mix.map((mk) => [RECIPE[mk], 0.5])];
  for (const [rc, share] of lots) for (const [c, shape, n0, s] of rc.it) {
    const n = Math.max(rc === R ? 2 : 1, Math.round(n0 * share * q));
    for (let i = 0; i < n; i++) {
      const u = Math.pow(Math.random(), 0.8), z = Rm * lerp(-0.6, 2.7, u), x = Rm * rand(-0.95, 0.95) * (1 - u * 0.45) * Math.sqrt(Math.random()), g = gnd(x, z); if (g === null) continue;
      m0 = b.solid.length; item(b, full && Math.random() < 0.14 ? tint(c, pick(FLESH), 0.45) : mute(c), shape, x, 0.03 + hAt(x, z) * rand(0.62, 1.0) + g, z, s * k * (rc === R ? 1 : 0.85)); tag(b, m0, mouth.x, mouth.y, mouth.z, bz(x, 0, z), 0);
    }
  }
  // thrown clear: little clusters out past the tongue, each in its own wet
  for (let j = 0; j < N(4); j++) {
    const a = rand(-1.5, 1.5), d = Rm * rand(2.5, 3.5), cx = Math.sin(a) * d, cz = Rm * 0.4 + Math.cos(a) * d, g = gnd(cx, cz); if (g === null) continue; const bt = rand(0.3, 0.6);
    pool(sauces[j % sauces.length], Rm * rand(0.16, 0.26), cx, cz, bt + 0.2, 0.6);
    m0 = b.solid.length; b._push(organ(0.14 * k, 1, 0.35, 1.2, 0.6, 1.1), flesh(), 0, cx, 0.06 + g, cz, 0, rand(6.28), 0); for (let w = 0; w < 2; w++) { const it = pick(pick(lots)[0].it); item(b, mute(it[0]), it[1], cx + rand(-0.16, 0.16) * k, 0.08 + g, cz + rand(-0.16, 0.16) * k, it[3] * k * 0.8); } tag(b, m0, mouth.x, mouth.y + 0.4, mouth.z, bt, 1);
  }
  // --- strings: tissue stretched from the lip of the split down into the mass. They sag, and over time they part.
  b.flex(0.22, false);
  for (let i = 0; i < N(9); i++) {
    const x0 = Rm * rand(-0.75, 0.75), top = new V3(x0, Hb * rand(0.62, 1.0), -back * rand(0.25, 0.85)), z1 = Rm * rand(-0.1, 1.3), x1 = x0 * 0.6 + Rm * rand(-0.3, 0.3), bot = new V3(x1, hAt(x1, z1) * 0.8 + 0.04, z1), sag = top.distanceTo(bot) * rand(0.1, 0.3);
    const pts = [top]; for (let j = 1; j < 4; j++) { const t = j / 4; pts.push(new V3(lerp(top.x, bot.x, t) + rand(-0.04, 0.04), lerp(top.y, bot.y, t) - sag * Math.sin(Math.PI * t), lerp(top.z, bot.z, t))); } pts.push(bot);
    m0 = b.solid.length; b._push(strandGeo(pts, 0.03 * k * rand(0.7, 1.4), 0.014 * k, 10, 0.5), full ? pick([GORE, 0xe08a8a, SLIME, 0xe8c896]) : pick([mute(R.s), 0xc8c0a0]), 0, 0, 0, 0, 0, 0, 0);
    tag(b, m0, top.x, top.y, top.z, rand(0.0, 0.2), 4, 0); const kk = b.solid[b.solid.length - 1].attributes.aKind, ph = 0.12 + (i / 9) * 0.8; for (let j = 0; j < kk.count; j++) kk.setZ(j, ph);
  }
  b.flex(0);
  // --- a membrane or two hung in the mouth of the split, torn
  if (o.gore >= 1 && q >= 0.9) for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1, top = [], bot = []; for (let j = 0; j < 4; j++) { const u = j / 3; top.push(new V3(side * Rm * lerp(0.15, 0.75, u), Hb * rand(0.7, 0.95), -back * lerp(0.35, 0.75, u))); bot.push(new V3(side * Rm * lerp(0.1, 0.8, u), hAt(side * Rm * 0.4, Rm * 0.3) * 0.6 + 0.03, Rm * lerp(0.1, 0.7, u))); }
    m0 = b.solid.length; b._push(sheetGeo(top, bot, Hb * 0.16), full ? pick([0xe0a0a0, 0xd8b890]) : 0xc8c0a8, 0, 0, 0, 0, 0, 0, 0); tag(b, m0, mouth.x, Hb * 0.8, mouth.z, 0.06, 3, 0.012 * k);
  }
  if (full) {
    // eyes: few, sunk in sockets of flesh, one of them still moving
    const ne = Math.random() < 0.25 ? 0 : 1 + ((Math.random() * 2.4) | 0);
    for (let i = 0; i < Math.round(ne * Math.min(1.5, q)); i++) {
      const u = Math.random(), z = Rm * lerp(-0.1, 1.9, u), x = Rm * rand(-0.6, 0.6) * (1 - u * 0.4), g = gnd(x, z); if (g === null) continue; const r = 0.14 * k * rand(0.85, 1.2), y = hAt(x, z) + r * 0.15 + g, gx = rand(-0.5, 0.5);
      m0 = b.solid.length;
      b._push(organ(r * 1.7, 1, 0.3, 1.1, 0.55, 1.1), pick([0xb8242c, 0xd24a48, 0x8e1a26]), 0, x, y - r * 0.35, z, 0, rand(6.28), 0); // the socket it sits in
      b.ball('eyeW', r, 1, x, y, z); b.ball(i & 1 ? 0x7a3a1c : 0x3a7a5a, r * 0.55, 0, x + gx * r, y + r * 0.55, z + r * 0.55, 1, 1, 0.6); b.ball('eye', r * 0.3, 0, x + gx * r * 1.3, y + r * 0.7, z + r * 0.72, 1, 1, 0.6);
      b._push(strandGeo([new V3(x, y - r * 0.4, z - r), new V3(x + rand(-0.1, 0.1), y * 0.6, z - r - 0.2 * k), new V3(x + rand(-0.2, 0.2), hAt(x, z - 0.5 * k) * 0.7 + 0.04, z - r - 0.45 * k)], 0.03 * k, 0.014 * k, 6, 0.3), GORE, 0, 0, 0, 0, 0, 0, 0); // the stalk it came out on
      tag(b, m0, mouth.x, mouth.y, mouth.z, bz(x, 0, z) + 0.04, 1, i === 0 ? 0.03 * k : 0);
    }
    // teeth, sometimes: a row of them in a ridge of gum
    if (Math.random() < 0.4) {
      const z = Rm * rand(0.2, 1.4), x = Rm * rand(-0.5, 0.5), g = gnd(x, z); if (g !== null) { const y = hAt(x, z) * 0.9 + g, yaw = rand(6.28), cs = Math.cos(yaw), sn = Math.sin(yaw);
        m0 = b.solid.length; b._push(organ(0.2 * k, 1, 0.2, 1.7, 0.5, 0.7), 0xd87a7a, 0, x, y, z, 0, yaw, 0);
        for (let j = -2; j <= 2; j++) b.cone('eyeW', 0.035 * k, 0.11 * k * rand(0.7, 1.2), 4, x + cs * j * 0.07 * k, y + 0.1 * k, z - sn * j * 0.07 * k, rand(-0.2, 0.2), 0, rand(-0.2, 0.2));
        tag(b, m0, mouth.x, mouth.y, mouth.z, bz(x, 0, z) + 0.05, 1, 0); }
    }
  }
  // --- a body left in it, if there was one and it did not make it
  if (o.dead) { const g = o.dead, z = Rm * rand(-0.15, 0.45), x = Rm * rand(-0.3, 0.3), yaw = rand(-0.8, 0.8); _m.compose(_v.set(x, hAt(x, z) * 0.72, z), _q.setFromEuler(new THREE.Euler(1.15, yaw, rand(0.5, 1.2) * (Math.random() < 0.5 ? 1 : -1), 'YXZ')), new V3(o.deadS, o.deadS, o.deadS)); g.applyMatrix4(_m); const c = g.attributes.color.array; for (let i = 0; i < c.length; i += 3) { c[i] *= 0.62; c[i + 1] *= 0.56; c[i + 2] *= 0.5; } b.solid.push(g); tag(b, b.solid.length - 1, mouth.x, mouth.y, mouth.z, 0.12, 1, 0); }
  // --- the hull's own ribs, bared where the plates came away
  m0 = b.solid.length;
  if (o.ribs) for (let i = 0; i < N(5); i++) { const z = -back * lerp(0.35, 1.5, i / 4), rr = Math.min(Rm * 0.85, back * 0.8) * rand(0.85, 1.05); b.torus(i & 1 ? 0xaeb4bc : 0x8a8f96, rr, 0.035 * k, 0, Hb * 0.3, z, 0, 0, rand(-0.12, 0.12), 9); if (i < 3) b.cyl(0x6a7078, 0.03 * k, 0.03 * k, Hb * 0.7, 5, rr * rand(-0.6, 0.6), Hb * 0.4, z, rand(-0.3, 0.3), 0, rand(-0.3, 0.3)); }
  tag(b, m0, 0, 0, 0, -1, 0, 0, true);
  for (let q2 = 0; q2 < b.solid.length; q2++) if (!b.solid[q2].attributes.aOrg) still(b.solid[q2]);
  // --- what is still lit inside the split: seen through the tear and through every hole in the plating
  b.gball(INNARD, 1.5, Rm * 0.42, 1, 0, Hb * 0.5, -back, 1.15, 0.8, 1.15);
  b.gball(INNARD_HOT, 1.8, Rm * 0.2, 0, Rm * rand(-0.15, 0.15), Hb * 0.62, -back * 0.9, 1, 0.8, 1);
  for (let i = 0; i < 6; i++) { const x = Rm * rand(-0.55, 0.55), z = -back * rand(0.3, 0.72), y = Hb * rand(0.5, 1.0); b.gball(i % 3 === 0 ? INNARD_HOT : i % 3 === 1 ? INNARD : 0x9af04a, 1.6, Rm * rand(0.1, 0.18), 0, x, y, z, 1.1, 0.8, 1); if (i < 3) { const len = y * rand(0.4, 0.8); b.gcyl(INNARD, 1.3, 0.022 * k, 0.008 * k, len, 5, x + rand(-0.1, 0.1) * Rm, y - len * 0.5, z + Rm * 0.08); } }
  b.gball(0x6f9418, 1, Rm * 0.6, 0, Rm * rand(-0.2, 0.2), 0.07, -back * 0.3, 1.2, 0.02, 0.8); // and its light lying on the wet floor under it
  if (o.crack !== null && o.crack !== undefined) { const cs = Math.sin(o.crack), cc = Math.cos(o.crack); for (let i = -3; i <= 3; i++) { const d = i * back * 0.2 + rand(-0.05, 0.05) * Rm; b.gball(i & 1 ? INNARD_HOT : INNARD, 1.7, Rm * rand(0.12, 0.19), 0, cs * d, Hb * rand(0.72, 1.0), -back + cc * d, 1, 0.75, 1); } }
  return { build: (mat, glowMat) => b.build(mat, { shadow: false, glowMat }), hAt, mouth, bubbles, leaks };
}

// Cables. Each hangs from the hull under its own weight: down to the floor, along it, then up into the spill or off to a plug.
function ribbed(curve, seg, rad) {
  const g = new THREE.TubeGeometry(curve, seg, rad, 4, false), pos = g.attributes.position, ring = 5;
  for (let i = 1; i <= seg; i += 2) { curve.getPointAt(i / seg, _v); for (let j = 0; j < ring; j++) { const q = i * ring + j; pos.setXYZ(q, _v.x + (pos.getX(q) - _v.x) * 1.42, _v.y + (pos.getY(q) - _v.y) * 1.42, _v.z + (pos.getZ(q) - _v.z) * 1.42); } }
  return g;
}
function buildWires(list, k, gore = 2) {
  const b = new Builder(), gb = new Builder(), beads = [], lows = [];
  b.ao = 0.15;
  list.forEach((w, wi) => {
    const curve = new THREE.CatmullRomCurve3(w.pts, false, 'centripetal'), kind = wi % 3, rad = (kind === 0 ? 0.075 : kind === 1 ? 0.05 : 0.06) * Math.min(k, 1.35), col = WIRE_COLS[kind];
    b.flex(0.7, false); b._push(ribbed(curve, 14, rad), col, 0, 0, 0, 0, 0, 0, 0);
    const len = curve.getLength(), nb = Math.min(9, Math.max(3, Math.round(len / (0.34 * Math.min(k, 1.35)))));
    for (let j = 1; j < nb; j++) { const p = curve.getPointAt(j / nb, _v); b._push(new THREE.IcosahedronGeometry(rad * 1.5, 0), kind === 1 ? 0x12383c : kind === 2 ? 0x3a3a14 : 0x4a1212, 0, p.x, p.y, p.z, 0, 0, 0); }
    b.flex(0);
    const a = w.pts[0], z = w.pts[w.pts.length - 1];
    b.cyl('M', rad * 1.9, rad * 1.9, rad * 2.4, 6, a.x, a.y, a.z, rand(-0.5, 0.5), 0, rand(-0.5, 0.5)); // the socket it tore out of
    if (gore >= 2) b._push(organ(rad * 2.2, 0, 0.35, 1, 0.8, 1), wi & 1 ? GORE_D : BILE, 0, a.x, a.y - rad, a.z, 0, 0, 0); // and what came out with it
    if (w.plug) { b.rbox('M', 0.2 * k, 0.13 * k, 0.24 * k, z.x, z.y + 0.04, z.z, 0.03, 0, rand(6.28), 0); b.box('K', 0.08 * k, 0.05 * k, 0.26 * k, z.x, z.y + 0.12, z.z, 0, rand(6.28), 0); }
    else if (gore >= 1) b._push(organ(rad * 2.4, 0, 0.35, 1.2, 0.6, 1.2), gore >= 2 ? BILE : 0x8a8672, 0, z.x, z.y, z.z, 0, 0, 0);
    for (let j = 0; j < 4; j++) { const p = curve.getPointAt(0.08 + j * 0.24, _v); gb.gball(CHORUS, 1.6, rad * 1.3, 0, p.x, p.y + rad * 0.9, p.z); beads.push(j + wi * 0.22); }
    const lo = curve.getPointAt(0.35, new V3()); if (lo.y > 0.25) lows.push(lo);
  });
  const wires = b.build(plainMat(), { shadow: false }).userData.solid;
  const glowGeo = gb.glow.length ? mergeGeometries(gb.glow, false) : null; for (const g of gb.glow) g.dispose(); gb.glow = [];
  if (glowGeo) glowGeo.deleteAttribute('normal');
  return { wires, glowGeo, beads, lows };
}
// One hanging cable from a (up on the hull) to z: it sags to the floor and lies along it when it is long enough to.
function hang(a, z, k) {
  const pts = [], n = 7, d = Math.hypot(z.x - a.x, z.z - a.z), sag = Math.max(a.y, z.y) * 0.5 + d * rand(0.3, 0.5), px = -(z.z - a.z) / (d || 1), pz = (z.x - a.x) / (d || 1), wob = rand(-0.22, 0.22) * k, floor = 0.07 * k;
  for (let i = 0; i <= n; i++) { const t = i / n, s = Math.sin(Math.PI * t), y = Math.max(floor, lerp(a.y, z.y, t) - sag * s); const lie = y <= floor + 0.001 ? Math.sin(t * 9 + wob * 20) * 0.16 * k : 0; pts.push(new V3(lerp(a.x, z.x, t) + px * (wob * s + lie), i === 0 ? a.y : i === n ? z.y : y, lerp(a.z, z.z, t) + pz * (wob * s + lie))); }
  return pts;
}

// ---- whoever was inside: a small food animal ----
const TRAIT = {
  std: ['none', 'shell'], radar: ['bat'], heavy: ['round', 'shell'], sniper: ['point'], newt: ['none', 'gills', 'ltail'], salamander: ['none', 'gills', 'ltail'], axolotl: ['none', 'gills', 'ltail'],
  giraffe: ['ossi', 'spots', 'neck'], lobster: ['none', 'antenna', 'claws'], boar: ['point', 'tusks'], cheetah: ['round', 'spots', 'ltail'], beaver: ['round', 'teeth', 'ftail'], capybara: ['round'],
  basilisk: ['none', 'crest', 'ltail'], badger: ['round', 'stripe'], owl: ['tuft', 'beak'], ram: ['none', 'horns'], frog: ['none', 'top'], rhino: ['round', 'horn'], rooster: ['none', 'comb', 'beak'], shark: ['none', 'fin'],
};
const FUR = { std: 0x6fa85a, radar: 0xc0a2ec, heavy: 0xd08a5a, sniper: 0xd9a23a, newt: 0x4aa890, salamander: 0xe0622e, axolotl: 0xf08aa8, giraffe: 0xe0a83a, lobster: 0xd8442f, boar: 0xc48a5c, cheetah: 0xe8b040, beaver: 0xc88a4c, capybara: 0xb07840, basilisk: 0x5aa84a, badger: 0xa8adb8, owl: 0x9a7a5a, ram: 0xe8e0d0, frog: 0x6cc24a, rhino: 0x8a8f9a, rooster: 0xf4f0e6, shark: 0x6a8fb0 };
// Slicked down and half the colour it was: it has been inside a machine.
function buildCritter(headKey, fp0) {
  const nm = String(headKey || 'std').replace('head_', '').replace('_o', ''), fur = _c.set(FUR[nm] ?? 0xb07840).lerp(_c2.set(0x9aa25a), 0.3).getHex();
  const fp = { ...fp0, S: fur, SD: _c.set(fur).multiplyScalar(0.6).getHex(), SL: _c.set(fur).lerp(_c2.set(0xe8e0c0), 0.55).getHex() };
  const T = TRAIT[nm] || TRAIT.std, has = (t) => T.includes(t);
  const mat = critMat(), neck = has('neck') ? 0.2 : 0;
  const b = new Builder(fp); b.ao = 0.2;
  b._push(organ(0.3, 1, 0.1, 1, 0.84, 0.95, 0.2), 'S', 0, 0, 0.27, 0, 0, 0, 0); b._push(organ(0.21, 1, 0.08, 1, 0.9, 0.62, 0.1), 'SL', 0, 0, 0.23, 0.13, 0, 0, 0);
  b.ball('S', 0.09, 0, 0.26, 0.3, 0.1); b.ball('S', 0.09, 0, -0.26, 0.3, 0.1); b.ball('SD', 0.1, 0, 0.15, 0.05, 0.1, 1, 0.6, 1.3); b.ball('SD', 0.1, 0, -0.15, 0.05, 0.1, 1, 0.6, 1.3);
  if (neck) b.cyl('S', 0.1, 0.13, neck + 0.14, 8, 0, 0.5 + neck * 0.5, 0.02);
  if (has('shell')) b.ball('crust', 0.3, 1, 0, 0.3, -0.1, 1, 0.85, 0.85);
  if (has('ltail')) b.cyl('S', 0.03, 0.07, 0.42, 6, 0, 0.14, -0.38, Math.PI / 2 - 0.3, 0, 0);
  if (has('ftail')) b.rbox('SD', 0.2, 0.05, 0.34, 0, 0.08, -0.4, 0.03);
  if (has('claws')) { b.ball('tomato', 0.11, 0, 0.36, 0.32, 0.2, 1, 0.8, 1.3); b.ball('tomato', 0.11, 0, -0.36, 0.32, 0.2, 1, 0.8, 1.3); }
  if (has('fin')) b.cone('SD', 0.1, 0.24, 4, 0, 0.56, -0.12, -0.3, 0, 0);
  for (let i = 0; i < 4; i++) b._push(organ(0.07, 0, 0.3, 1.3, 0.5, 1.1), i & 1 ? SLIME : BILE, 0, rand(-0.2, 0.2), rand(0.3, 0.55), rand(-0.2, 0.15), 0, rand(6.28), 0); // what it is coated in
  const body = b.build(mat, { shadow: false }).userData.solid;
  const h = new Builder(fp); h.ao = 0.16;
  h.ball('S', 0.27, 1, 0, 0, 0, 1.06, 0.92, 0.96); h.ball('SL', 0.13, 1, 0, -0.06, 0.2, 1.15, 0.8, 0.8); h.ball('eye', 0.04, 0, 0, -0.02, 0.31);
  const ey = has('top') ? 0.2 : 0.06, ez = has('top') ? 0.08 : 0.2;
  for (const sx of [1, -1]) {
    h.ball('SD', 0.1, 1, sx * 0.12, ey + 0.012, ez + 0.03, 1, 0.9, 0.85); // its eyes are shut
    if (has('round')) h.ball('SD', 0.085, 0, sx * 0.2, 0.22, -0.02, 1, 1, 0.5);
    if (has('point')) h.cone('SD', 0.08, 0.18, 4, sx * 0.17, 0.28, -0.02, 0, 0, -sx * 0.3);
    if (has('bat')) h.cone('SD', 0.11, 0.34, 4, sx * 0.19, 0.34, -0.02, 0, 0, -sx * 0.35);
    if (has('tuft')) h.cone('SD', 0.06, 0.16, 4, sx * 0.17, 0.26, 0.02, 0, 0, -sx * 0.5);
    if (has('ossi')) { h.cyl('SD', 0.025, 0.025, 0.14, 5, sx * 0.09, 0.3, 0); h.ball('woodD', 0.045, 0, sx * 0.09, 0.38, 0); h.ball('SD', 0.06, 0, sx * 0.24, 0.16, 0, 1.4, 0.6, 0.6); }
    if (has('gills')) for (let i = 0; i < 3; i++) h.cone('icing', 0.035, 0.2, 4, sx * 0.26, 0.1 - i * 0.08, -0.04, 0, 0, -sx * (1.2 + i * 0.25));
    if (has('antenna')) h.cyl('tomato', 0.012, 0.02, 0.4, 4, sx * 0.08, 0.36, 0.1, 0.5, 0, -sx * 0.3);
    if (has('tusks')) h.cone('eyeW', 0.03, 0.12, 5, sx * 0.1, -0.1, 0.28, -0.5, 0, 0);
    if (has('horns')) h.torus('crust', 0.1, 0.035, sx * 0.24, 0.12, -0.02, 0, Math.PI / 2, 0, 8);
  }
  if (has('spots')) for (let i = 0; i < 6; i++) { const a = rand(6.28), e = rand(0.3, 1.2); h.ball('woodD', 0.04, 0, Math.sin(a) * Math.sin(e) * 0.27, Math.cos(e) * 0.24, -Math.abs(Math.cos(a) * Math.sin(e)) * 0.25, 1, 1, 0.5); }
  if (has('stripe')) h.rbox('eyeW', 0.1, 0.05, 0.4, 0, 0.23, 0.02, 0.02);
  if (has('crest')) for (let i = 0; i < 4; i++) h.cone('tomato', 0.04, 0.14, 4, 0, 0.3 - i * 0.03, 0.12 - i * 0.1, -0.3 - i * 0.2, 0, 0);
  if (has('comb')) for (let i = 0; i < 3; i++) h.ball('tomato', 0.06, 0, 0, 0.28, 0.1 - i * 0.09);
  if (has('beak')) h.cone('butter', 0.06, 0.14, 4, 0, -0.03, 0.33, Math.PI / 2, 0, 0);
  if (has('horn')) h.cone('eyeW', 0.05, 0.18, 5, 0, 0.02, 0.34, 0.9, 0, 0);
  if (has('teeth')) h.rbox('eyeW', 0.07, 0.07, 0.03, 0, -0.14, 0.27, 0.01);
  h.torus('K', 0.2, 0.025, 0, 0.17, 0, Math.PI / 2, 0, 0, 10); h.cyl('M', 0.035, 0.045, 0.07, 6, 0.12, 0.25, -0.08); h.cyl(0x8a2222, 0.012, 0.012, 0.3, 4, 0.16, 0.2, -0.2, 1.2, 0, 0.4); // the band the Chorus held it by, its lamp out
  const head = h.build(mat, { shadow: false }).userData.solid;
  const g = new THREE.Group(), hg = new THREE.Group(); hg.position.set(0, 0.6 + neck, 0.03); hg.add(head); g.add(body, hg); g.rotation.order = 'YXZ';
  return { g, hg, body, head };
}
// The same animal as one piece of geometry, head dropped: for one that did not make it.
function critterGeo(C) {
  C.hg.rotation.set(0.5, rand(-0.5, 0.5), rand(-0.3, 0.3)); C.g.updateMatrixWorld(true);
  const a = C.body.geometry.clone(), b = C.head.geometry.clone(); b.applyMatrix4(C.hg.matrix);
  const g = mergeGeometries([a, b], false); a.dispose(); b.dispose(); C.body.geometry.dispose(); C.head.geometry.dispose();
  return g;
}

// ---- taking a frame apart ----
const SOLID_ATTR = ['position', 'normal', 'color', 'aFx'];
// Lift a mesh's geometry into the remains' own space. Solid parts lose their smallest triangles (rivets, studs): a husk has none left to show.
function grab(o, ox, oy, oz, glow, minA = 0) {
  const src = o.geometry, a = src.attributes;
  if (!a.position || !a.color || (!glow && (!a.normal || !a.aFx))) return null;
  let g = src.index ? src.toNonIndexed() : src.clone();
  for (const k of Object.keys(g.attributes)) if (glow ? k !== 'position' && k !== 'color' : !SOLID_ATTR.includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {}; g.groups.length = 0;
  _m.copy(o.matrixWorld); _m.elements[12] -= ox; _m.elements[13] -= oy; _m.elements[14] -= oz;
  g.applyMatrix4(_m);
  if (_m.determinant() < 0) for (const key in g.attributes) { const at = g.attributes[key], n = at.itemSize, arr = at.array; for (let i = 0; i + 2 < at.count; i += 3) for (let c = 0; c < n; c++) { const t = arr[(i + 1) * n + c]; arr[(i + 1) * n + c] = arr[(i + 2) * n + c]; arr[(i + 2) * n + c] = t; } }
  if (!glow && minA > 0) {
    const p = g.attributes.position.array, tri = p.length / 9, keep = []; const m4 = minA * minA * 4;
    for (let t = 0; t < tri; t++) { const i = t * 9, ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2], cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx; if (cx * cx + cy * cy + cz * cz >= m4) keep.push(t); }
    if (keep.length < tri) { const out = new THREE.BufferGeometry(); for (const k in g.attributes) { const at = g.attributes[k], n = at.itemSize * 3, arr = new Float32Array(keep.length * n); for (let q = 0; q < keep.length; q++) arr.set(at.array.subarray(keep[q] * n, keep[q] * n + n), q * n); out.setAttribute(k, new THREE.BufferAttribute(arr, at.itemSize)); } g.dispose(); g = out; }
  }
  return g;
}
// Tear a triangle soup into pieces. idOf(x, y, z) names the piece a point belongs to; a triangle that straddles two is a torn edge and is left bright.
function tear(g, n, idOf) {
  const pos = g.attributes.position, col = g.attributes.color, tri = pos.count / 3, id = new Uint8Array(tri), cnt = new Uint32Array(n);
  for (let t = 0; t < tri; t++) {
    const i = t * 3, a = idOf(pos.getX(i), pos.getY(i), pos.getZ(i)), b = idOf(pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)), c = idOf(pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
    id[t] = a; cnt[a]++;
    if (col && (a !== b || b !== c)) for (let q = 0; q < 3; q++) col.setXYZ(i + q, Math.min(1, col.getX(i + q) * 1.7 + 0.16), Math.min(1, col.getY(i + q) * 1.5 + 0.12), Math.min(1, col.getZ(i + q) * 1.2 + 0.06));
  }
  const out = []; for (let q = 0; q < n; q++) out.push(new THREE.BufferGeometry());
  for (const k in g.attributes) {
    const at = g.attributes[k], sz = at.itemSize * 3, arrs = [], w = new Uint32Array(n); for (let q = 0; q < n; q++) arrs.push(new Float32Array(cnt[q] * sz));
    for (let t = 0; t < tri; t++) { const d = id[t]; arrs[d].set(at.array.subarray(t * sz, t * sz + sz), w[d]); w[d] += sz; }
    for (let q = 0; q < n; q++) out[q].setAttribute(k, new THREE.BufferAttribute(arrs[q], at.itemSize));
  }
  g.dispose();
  return out;
}
const shown = (o, root) => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; }; // the root itself may be hidden (smog, culling): what is left behind still shows
const isGlow = (m) => m && m.isMeshBasicMaterial && m.vertexColors && !m.transparent;

// A husk is a step lighter than a live frame's shadow side, holed through to what is lit inside it, and edged warm.
function huskLook(mat, lift = 1.75) {
  mat.side = THREE.DoubleSide; mat.needsUpdate = true; const U = mat.userData || {};
  if (mat.color) mat.color.setScalar(lift);
  if (mat.emissive) mat.emissive.setScalar(0); // a hit flash caught mid-fade must not be left on it for good
  if (U.damage) U.damage.value = Math.max(U.damage.value * 0.6, 0.4);
  if (U.dmgColor) U.dmgColor.value.set(0x2a2018);
  if (U.rim) { U.rim.value = Math.max(U.rim.value, 0.55); U.rimColor.value.set(1, 0.82, 0.5); }
  if (U.war) U.war.value.x = Math.max(U.war.value.x, 0); // its plating, grime and markings stay; its lamps are driven by the remains
}

// ---- sound: made here from the audio module's two voices, so nothing else needs to know about it ----
function snd(a, name, v = 1) {
  if (!a || !a.ctx || a.vol <= 0 || !a.noise || !a.tone) return;
  if (a.bump) a.bump(2); // a defeat keeps its voices ahead of ordinary hits when the mix is full
  const r = () => 0.9 + Math.random() * 0.2;
  try {
    switch (name) {
      case 'rupture': a.noise(0.3, 0.42 * v, { f0: 900 * r(), f1: 160 }); a.noise(0.13, 0.26 * v, { type: 'bandpass', f0: 2300 * r(), f1: 650, q: 1.5 }); a.tone('sine', 112 * r(), 44, 0.32, 0.24 * v); for (let i = 0; i < 3; i++) a.noise(0.07, 0.25 * v, { t: 0.06 + i * 0.08 * r(), type: 'bandpass', f0: 520 + Math.random() * 400, f1: 260, q: 2.2 }); break;
      case 'hiss': a.noise(0.9, 0.26 * v, { type: 'highpass', f0: 5200, f1: 2500, attack: 0.02 }); break;
      case 'creak': a.tone('sawtooth', 178 * r(), 92, 0.5, 0.26 * v * 0.3, { lp: 700 }); a.tone('sawtooth', 236 * r(), 128, 0.36, 0.26 * v * 0.22, { t: 0.13, lp: 900 }); break;
      case 'squelch': a.noise(0.15, 0.26 * v, { type: 'bandpass', f0: 430 * r(), f1: 230, q: 2.2 }); a.noise(0.06, 0.25 * v, { t: 0.09, type: 'bandpass', f0: 700 * r(), f1: 380, q: 3 }); break;
      case 'drip': a.tone('sine', 880 * r(), 300, 0.06, 0.25 * v * 0.3); break;
      case 'hum': a.tone('triangle', 92, 36, 2.6, 0.26 * v * 0.4, { attack: 0.05 }); a.tone('sine', 184, 66, 2.1, 0.25 * v * 0.2, { attack: 0.05 }); break;
      case 'cough': for (let i = 0; i < 2; i++) a.noise(0.07, 0.3 * v, { t: i * 0.17, type: 'bandpass', f0: 1150 * r(), f1: 480, q: 2 }); a.tone('triangle', 410 * r(), 250, 0.08, 0.25 * v * 0.4); break;
      case 'found': a.tone('sine', 520, 0, 0.5, 0.26 * v * 0.3, { attack: 0.03 }); a.tone('sine', 780, 0, 0.6, 0.25 * v * 0.2, { t: 0.14, attack: 0.03 }); break;
    }
  } catch (e) { /* sound is never worth a crash */ }
}

let ID = 1;

export class Remains {
  constructor(game) {
    this.g = game; this.list = []; this.max = 20; this.made = 0; this.pilots = []; this.found = 0; this._sat = 0;
    const st = game.app && game.app.save && game.app.save.settings; this.gore = st && Number.isFinite(+st.gore) ? Math.max(0, Math.min(2, Math.round(+st.gore))) : 2; // 2 full, 1 reduced, 0 a plain wreck
  }

  // Where this one will spill (towards the camera so it is seen, and downhill if the floor slopes) and where what it drops should land: beside the spill.
  plan(e) {
    const cam = this.g.px && this.g.px.camera; let cx = 0.7, cz = 0.7;
    if (cam) { cam.getWorldDirection(_v); const l = Math.hypot(_v.x, _v.z) || 1; cx = -_v.x / l; cz = -_v.z / l; }
    const a = rand(-0.75, 0.75), ca = Math.cos(a), sa = Math.sin(a); let sx = cx * ca - cz * sa, sz = cx * sa + cz * ca;
    const r = e.radius || 1, sgn = Math.random() < 0.5 ? 1 : -1, w = this.g.world;
    if (w && w.heightAt) { const d = 1.6 + r, gx = (w.heightAt(e.x - d, e.z) || 0) - (w.heightAt(e.x + d, e.z) || 0), gz = (w.heightAt(e.x, e.z - d) || 0) - (w.heightAt(e.x, e.z + d) || 0), gl = Math.hypot(gx, gz); if (gl > 0.12 && gl < 3) { sx = sx * 0.4 + (gx / gl); sz = sz * 0.4 + (gz / gl); const l = Math.hypot(sx, sz) || 1; sx /= l; sz /= l; } } // it runs downhill
    let dx = e.x + (-sz * sgn) * (r * 1.25 + 0.9) - sx * 0.4, dz = e.z + (sx * sgn) * (r * 1.25 + 0.9) - sz * 0.4;
    if (w && w.inside && !w.inside(dx, dz)) { dx = e.x - (-sz * sgn) * (r * 1.25 + 0.9); dz = e.z - (sx * sgn) * (r * 1.25 + 0.9); if (!w.inside(dx, dz)) { dx = e.x; dz = e.z; } }
    return (e._rm = { sx, sz, dx, dz });
  }

  _new(x, y, z, r, plan, o) {
    while (this.list.filter((q) => !q.sink).length >= this.max) this._evict();
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.userData.dyn = true; this.g.scene.add(grp);
    const rem = { id: ID++, x, y, z, r, t: 0, grp, plan, hp0: 780 + 690 * r, stage: 0, small: !!o.small, boss: !!o.boss, mat: null, glowMat: null, husk: null, huskGlow: null, pile: null, sp: null, wires: null, beadMesh: null, beads: null, an: null, sink: 0, smokeT: 0, sparkT: 0, dripT: 1, bubT: rand(2.5, 4), pulse: 0, life: o.small ? rand(18, 24) : Infinity, foodCols: null, H: 0.6, rupt: o.rupt ?? RUPT, slow: o.slow || 1 };
    rem.hp = rem.hp0; this.list.push(rem); this.made++;
    return rem;
  }
  _evict() { let pick_ = null; for (const q of this.list) if (!q.sink && q.small) { pick_ = q; break; } if (!pick_) for (const q of this.list) if (!q.sink && !q.boss) { pick_ = q; break; } if (!pick_) pick_ = this.list.find((q) => !q.sink); if (pick_) pick_.sink = 1.4; }

  // How it died decides how it lies: thrown back by a blast, slumped forward under fire, cut down mid-stride, or toppled out of the air.
  _cause(e, hx, hz) {
    if ((e.y || 0) - (e.gy || 0) > 1.2 || e.airborne) return 'fall';
    if (e.lastHitK === 'blast' || e.lastHitK === 'crush') return 'blast';
    if (Math.hypot(e.vx || 0, e.vz || 0) > 3.2) return 'stride';
    return 'shot';
  }

  // A walking frame: it staggers and bulges, the seam goes, and its plates peel back or tear off one at a time while the body goes down.
  addMech(e, hx = 0, hz = 0) {
    const mech = e.mech, root = mech.root;
    if (mech._skin) unskinMech(mech); mech._skinOff = true;
    // the frame's own harness stays on the husk, posed as it died, with the Chorus's light gone out of it
    let harness = null;
    try { if (mech.chorusWires) mech.chorusWires.dim(1); if (mech.wires) { if (mech.wires.freeze && mech.wires.mesh) { const sm = mech.wires.mesh; sm.updateMatrixWorld(true); const fz = mech.wires.freeze(), me = fz.children[0]; if (me && me.geometry.attributes.aFx && me.geometry.attributes.color) { harness = { geometry: me.geometry, matrixWorld: sm.matrixWorld.clone() }; } for (const c of fz.children) if (!harness || c.geometry !== harness.geometry) c.geometry.dispose(); } if (mech.wires.release) mech.wires.release(); } } catch (err) { console.warn('[remains] wires', err); harness = null; }
    if (mech.blob) mech.blob.visible = false; if (mech.footBlobs) for (const f of mech.footBlobs) f.visible = false;
    root.position.x = e.x; root.position.z = e.z; root.visible = true; // a frame hidden by smog or distance has a stale root
    root.updateMatrixWorld(true);
    const plan = e._rm || this.plan(e), r = e.radius || 1, x = e.x, y = e.gy || 0, z = e.z;
    const big = !!(e.def && e.def.boss) || e.isBoss || r > 1.35 || /^x_|elite|warden/.test(e.type || '');
    const rem = this._new(x, y, z, r, plan, { boss: !!(e.def && e.def.boss) });
    const te = mech.torso.matrixWorld.elements;
    const s = new V3(te[0], 0, te[2]); if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize();
    const f = new V3(-s.z, 0, s.x); if (f.x * te[8] + f.z * te[10] < 0) f.multiplyScalar(-1);
    const kinds = { legs: [[], []], body: [[], []], arm0: [[], []], arm1: [[], []], head: [[], []] };
    const a0 = mech.arms && mech.arms[0] && mech.arms[0].pivot, a1 = mech.arms && mech.arms[1] && mech.arms[1].pivot, hd = mech.head && mech.head.group, lg = mech.legs && mech.legs.group, shared = mech.blob && mech.blob.geometry;
    const minA = 0.0017 * r * r;
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.geometry === shared || !shown(o, root)) return;
      const glow = o.material !== mech.mat; if (glow && !isGlow(o.material)) return;
      let kind = 'legs';
      for (let p = o; p && p !== root; p = p.parent) { if (p === a0) { kind = 'arm0'; break; } if (p === a1) { kind = 'arm1'; break; } if (p === hd) { kind = 'head'; break; } if (p === lg) { kind = 'legs'; break; } if (p === mech.torso) { kind = 'body'; break; } }
      const g = grab(o, x, y, z, glow, minA); if (g && g.attributes.position.count) kinds[kind][glow ? 1 : 0].push(g);
    });
    if (harness) { const g = grab(harness, x, y, z, false, minA * 0.5); if (g && g.attributes.position.count) kinds.body[0].push(g); harness.geometry.dispose(); }
    // free the frame itself; its material lives on with the husk
    root.traverse((o) => { if (o.geometry && o.geometry !== shared) o.geometry.dispose(); }); if (root.parent) root.parent.remove(root);
    const mat = (rem.mat = mech.mat); huskLook(mat, 1.25);
    const gmat = (rem.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    // the body's footing
    _box.makeEmpty(); for (const g of kinds.body[0]) { g.computeBoundingBox(); _box.union(g.boundingBox); }
    if (_box.isEmpty()) _box.set(new V3(-r * 0.6, r * 0.8, -r * 0.6), new V3(r * 0.6, r * 1.8, r * 0.6));
    const bp = new V3((_box.min.x + _box.max.x) / 2, _box.min.y, (_box.min.z + _box.max.z) / 2), bodyH = Math.max(0.4, _box.max.y - _box.min.y), Rb = Math.max(0.3, Math.max(_box.max.x - _box.min.x, _box.max.z - _box.min.z) * 0.5);
    // plates: NS round the sides, two over the top either side of the spine
    const NS = 6, yRoof = bp.y + bodyH * 0.6, rot = rand(6.28);
    const idOf = (px, py, pz) => (py > yRoof ? NS + ((px - bp.x) * s.x + (pz - bp.z) * s.z >= 0 ? 1 : 0) : (((Math.floor(((Math.atan2(px - bp.x, pz - bp.z) + rot + 20 * Math.PI) / (2 * Math.PI)) * NS)) % NS) + NS) % NS);
    const parts = []; for (let i = 0; i < NS + 2; i++) parts.push([[], []]);
    for (const g of kinds.body[0]) tear(g, NS + 2, idOf).forEach((q, i) => parts[i][0].push(q));
    for (const g of kinds.body[1]) { g.computeBoundingBox(); const c = g.boundingBox.getCenter(_v); parts[idOf(c.x, c.y, c.z)][1].push(g); }
    const node = (geos, pivot, parent, parentPivot) => {
      const n = new THREE.Group(); n.position.copy(pivot).sub(parentPivot); parent.add(n);
      for (let gi = 0; gi < 2; gi++) { const list = geos[gi].filter((g) => g.attributes.position.count > 0); if (!list.length) { for (const g of geos[gi]) g.dispose(); continue; } let m = null; try { m = list.length > 1 ? mergeGeometries(list, false) : list[0].clone(); } catch (err) { m = null; } for (const g of geos[gi]) g.dispose(); if (!m) continue; m.translate(-pivot.x, -pivot.y, -pivot.z); const mesh = new THREE.Mesh(m, gi ? gmat : mat); mesh.castShadow = !gi; mesh.receiveShadow = !gi; n.add(mesh); }
      return n;
    };
    const O = new V3();
    const legs = node(kinds.legs, O, rem.grp, O);
    const body = node([[], []], bp, rem.grp, O);
    const plates = [];
    for (let i = 0; i < NS + 2; i++) {
      const roof = i >= NS, a = roof ? 0 : -Math.PI - rot + ((i + 0.5) / NS) * 2 * Math.PI, dir = roof ? s.clone().multiplyScalar(i === NS ? -1 : 1) : new V3(Math.sin(a), 0, Math.cos(a));
      const pv = new V3(bp.x + dir.x * Rb * (roof ? 0.72 : 0.85), roof ? yRoof : bp.y + bodyH * 0.06, bp.z + dir.z * Rb * (roof ? 0.72 : 0.85));
      const face = dir.x * plan.sx + dir.z * plan.sz, torn = !roof && face > 0.25 && Math.random() < 0.5;
      const open = roof ? (Math.random() < 0.5 ? rand(1.1, 1.7) : rand(0.35, 0.8)) : torn ? rand(1.45, 1.62) : face > 0.25 ? rand(0.8, 1.25) : face > -0.3 ? rand(0.25, 0.55) : rand(0.05, 0.2);
      plates.push({ n: node(parts[i], pv, body, bp), ax: new V3(dir.z, 0, -dir.x), open, at: RUPT + (roof ? rand(0, 0.25) : face > 0.25 ? rand(0.1, 0.5) : rand(0.3, 0.9)), dur: rand(0.4, 0.75), out: torn ? rand(0.2, 0.5) * r : 0, dir, tw: rand(-0.25, 0.25), said: false });
    }
    const plateAt = (p) => plates[idOf(p.x, Math.min(p.y, yRoof - 0.01), p.z)].n, pivotOf = (pl) => _v.copy(pl.position).add(bp).clone();
    const arms = [];
    [[a0, kinds.arm0], [a1, kinds.arm1]].forEach(([pv, geos]) => { if (!pv) return; const p = pv.getWorldPosition(new V3()); p.x -= x; p.y -= y; p.z -= z; const par = plateAt(p); arms.push({ n: node(geos, p, par, pivotOf(par)), k: rand(0.85, 1.25), tw: rand(-0.3, 0.3) }); });
    let head = null;
    if (hd) { const p = hd.getWorldPosition(new V3()); p.x -= x; p.y -= y; p.z -= z; const par = plates[NS + (Math.random() < 0.5 ? 1 : 0)].n; head = node(kinds.head, p, par, pivotOf(par)); }
    // the pose
    const cause = this._cause(e, hx, hz), sgF = new V3(-s.z, 0, s.x).dot(f) >= 0 ? 1 : -1, hl = Math.hypot(hx, hz), vl = Math.hypot(e.vx || 0, e.vz || 0);
    let ax = s.clone(), lean = rand(0.38, 0.55) * sgF, slide = new V3(), roll = rand(-0.15, 0.15), armK = 1, legTilt = 0, headK = 0.8;
    if (cause === 'blast') { const d = hl > 0.1 ? new V3(hx / hl, 0, hz / hl) : f.clone().multiplyScalar(-1); ax = new V3(d.z, 0, -d.x); lean = rand(0.75, 1.0); slide = d.multiplyScalar(r * rand(0.5, 1.0)); armK = -0.9; headK = -0.5; }
    else if (cause === 'stride') { const d = vl > 0.1 ? new V3(e.vx / vl, 0, e.vz / vl) : f.clone(); ax = new V3(d.z, 0, -d.x); lean = rand(0.8, 0.98); slide = d.multiplyScalar(r * rand(0.5, 0.8)); legTilt = -0.5; armK = 1.3; }
    else if (cause === 'fall') { ax = f.clone(); lean = rand(1.05, 1.3) * (Math.random() < 0.5 ? 1 : -1); roll = 0; armK = 0.6; }
    const rest = Math.max(0.1, Math.min(bp.y * 0.3, r * 0.4)) + Rb * Math.sin(Math.min(1.2, Math.abs(lean))) * 0.55;
    rem.an = { kind: 'mech', legs, body, plates, arms, head, s, f, bp, drop: bp.y - rest, ax, lean, slide, roll, armK, legTilt, headK, hr: rand(-0.5, 0.5), T: SETTLE, cause };
    rem.cause = cause;
    const H = Math.min(r * 1.35, rest + bodyH * 0.42);
    this._dress(rem, TYPE_RECIPE[e.type] || (e.def && e.def.lo && e.def.lo.core) || 'core_std', e.palFood || e.pal, { H, Rm: r * 1.15, cx: bp.x + slide.x, cz: bp.z + slide.z, by: rest, bodyH, alive: (this.dbg && this.dbg.alive !== undefined ? this.dbg.alive : Math.random() < (big ? SURVIVE.elite : SURVIVE.frame)) ? 1 : 0, head: e.def && e.def.lo && e.def.lo.head });
    return rem;
  }

  // Anything else that has one material: a small machine drops and cracks, a tall one comes down in sections.
  addSimple(root, mat, o) {
    const x = o.x, y = o.y || 0, z = o.z, r = o.r || 1;
    if (!o.keepPos) { root.position.x = x; root.position.z = z; }
    root.updateMatrixWorld(true);
    const ent = { x, z, radius: r }; const plan = o.plan || this.plan(ent);
    const rem = this._new(x, y, z, r, plan, { small: o.small, boss: o.boss, rupt: o.boss ? 1.1 : RUPT, slow: o.boss ? 1.5 : 1 }); if (o.boss) this.setPiece = true;
    const aim = o.aim || 0, s = new V3(Math.cos(aim), 0, -Math.sin(aim)), f = new V3(Math.sin(aim), 0, Math.cos(aim));
    const geos = [[], []];
    root.traverse((m) => { if (!m.isMesh || !m.geometry || !shown(m, root)) return; const glow = m.material !== mat; if (glow && !isGlow(m.material)) return; const gg = grab(m, x, y, z, glow, o.boss ? 0.002 * r : 0); if (gg && gg.attributes.position.count) geos[glow ? 1 : 0].push(gg); });
    root.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); if (root.parent) root.parent.remove(root);
    rem.mat = mat; huskLook(mat, o.boss ? 1.0 : o.small ? 1.1 : 1.3);
    const gmat = (rem.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    _box.makeEmpty(); for (const q of geos[0]) { q.computeBoundingBox(); _box.union(q.boundingBox); }
    if (_box.isEmpty()) _box.set(new V3(-r, 0, -r), new V3(r, r, r));
    const bp = new V3((_box.min.x + _box.max.x) / 2, _box.min.y, (_box.min.z + _box.max.z) / 2), bodyH = Math.max(0.3, _box.max.y - _box.min.y), wide = Math.max(_box.max.x - _box.min.x, _box.max.z - _box.min.z);
    const tall = o.tall ?? bodyH > wide * 1.5, O = new V3();
    const node = (gl, pivot, parent, parentPivot) => {
      const n = new THREE.Group(); n.position.copy(pivot).sub(parentPivot); parent.add(n);
      for (let gi = 0; gi < 2; gi++) { const list = gl[gi].filter((q) => q.attributes.position.count > 0); if (!list.length) { for (const q of gl[gi]) q.dispose(); continue; } let m = null; try { m = list.length > 1 ? mergeGeometries(list, false) : list[0].clone(); } catch (err) { m = null; } for (const q of gl[gi]) q.dispose(); if (!m) continue; m.translate(-pivot.x, -pivot.y, -pivot.z); const mesh = new THREE.Mesh(m, gi ? gmat : mat); mesh.castShadow = !gi; mesh.receiveShadow = !gi; n.add(mesh); }
      return n;
    };
    const body = node([[], []], bp, rem.grp, O), sign = o.fallSign || 1;
    if (tall) {
      // three sections up its height; each gives way after the one below it, so it comes down like a felled mast and folds as it goes
      const NB = 3, cut = (py) => Math.max(0, Math.min(NB - 1, Math.floor(((py - bp.y) / bodyH) * NB))), parts = []; for (let i = 0; i < NB; i++) parts.push([[], []]);
      for (const q of geos[0]) tear(q, NB, (px, py) => cut(py)).forEach((g, i) => parts[i][0].push(g));
      for (const q of geos[1]) { q.computeBoundingBox(); parts[cut(q.boundingBox.getCenter(_v).y)][1].push(q); }
      const secs = []; let par = body, pp = bp;
      for (let i = 0; i < NB; i++) { const pv = new V3(bp.x, bp.y + (bodyH * i) / NB, bp.z), n = node(parts[i], pv, par, pp); secs.push({ n, at: 0.9 + i * 0.75, bend: i ? rand(0.3, 0.5) * sign : 0, said: false, y: (bodyH * (i + 0.5)) / NB }); par = n; pp = pv; }
      rem.an = { kind: 'tall', body, secs, s, f, bp, drop: bp.y, lean: 1.36 * sign, T: 3.9 };
    } else {
      const parts = [[[], []], [[], []]];
      for (const q of geos[0]) tear(q, 2, (px, py, pz) => ((px - bp.x) * s.x + (pz - bp.z) * s.z >= 0 ? 1 : 0)).forEach((g, i) => parts[i][0].push(g));
      for (const q of geos[1]) { q.computeBoundingBox(); const c = q.boundingBox.getCenter(_v); parts[(c.x - bp.x) * s.x + (c.z - bp.z) * s.z >= 0 ? 1 : 0][1].push(q); }
      const rest = Math.min(0.12, bp.y);
      rem.an = { kind: 'simple', body, hN: node(parts[0], bp, body, bp), hP: node(parts[1], bp, body, bp), s, f, bp, drop: bp.y - rest, lean: rand(0.2, 0.45) * (Math.random() < 0.5 ? 1 : -1), roll: rand(-0.2, 0.2), A: rand(0.4, 0.6), T: 1.5 };
    }
    const rest = tall ? 0 : Math.min(0.12, bp.y), lay = tall ? bodyH * 0.45 : 0; // a felled thing spills where its middle lands
    const H = tall ? Math.min(wide * 0.5, r * 0.9) : Math.min(r * 1.5, rest + bodyH * 0.5);
    this._dress(rem, o.recipe || 'core_std', o.pal, { H, Rm: (o.pileR || r * (o.small ? 0.62 : 0.72)), cx: bp.x + f.x * lay * Math.sign(rem.an.lean), cz: bp.z + f.z * lay * Math.sign(rem.an.lean), by: rest, bodyH: tall ? wide * 0.5 : bodyH, alive: o.small ? 0 : o.pilots && Math.random() < SURVIVE.boss ? 1 : 0, none: o.small || !o.pilots, head: o.head, wires: o.wires, gore: o.gore, delay: tall ? 2.6 : 0 });
    return rem;
  }

  // Only what comes out of it, its cables and whoever is left: for something whose body stays where it is. It comes in surges.
  addHeap(o) {
    const r = o.r || 2, ent = { x: o.x, z: o.z, radius: r }, plan = o.plan || this.plan(ent);
    const rem = this._new(o.x, o.y || 0, o.z, r, plan, { boss: true, rupt: 0.5, slow: 2.1 }); this.setPiece = true; rem.surge = [3.2, 6.2];
    this._dress(rem, o.recipe, o.pal, { H: o.H || r * 0.6, Rm: o.pileR || r * 0.7, cx: 0, cz: 0, by: 0.2, bodyH: o.H || r, heads: o.heads, wires: o.wires || 10, anchorR: o.anchorR, anchorY: o.anchorY });
    return rem;
  }

  _dress(rem, recipe, pal, o) {
    const fp = foodPal(pal || {}, false), r = rem.r, plan = rem.plan, k = Math.max(0.7, Math.min(2.4, o.Rm / 0.7)), w = this.g.world;
    const gore = Math.min(this.gore, o.gore === 0 ? 1 : 2);
    rem.H = o.H; rem.Rm = o.Rm; rem.cx = o.cx; rem.cz = o.cz;
    const key = RECIPE[recipe] ? recipe : 'core_std', R = RECIPE[key]; rem.foodCols = R.it.slice(0, 3).map((q) => fp[q[0]] ?? 0xd8b070);
    const yaw = Math.atan2(plan.sx, plan.sz), px = o.cx + plan.sx * r * 0.85, pz = o.cz + plan.sz * r * 0.85, cy = Math.cos(yaw), sy = Math.sin(yaw);
    rem.px = px; rem.pz = pz; rem.yaw = yaw;
    // who was inside, if anyone, and whether they are still there
    const heads = o.heads || (o.none ? [] : [o.head]);
    let dead = null;
    if (!o.heads && !o.none && !o.alive && gore >= 2 && (this.dbg && this.dbg.still !== undefined ? this.dbg.still : Math.random() < SURVIVE.still)) dead = critterGeo(buildCritter(o.head, fp));
    // the spill sits under the split, pushed a little the way it runs
    const Hm = (rem.Hm = Math.min(o.H, Math.max(0.5, r * 0.78)));
    if (gore > 0) {
      const mix = []; while (mix.length < (rem.small ? 1 : rem.boss ? 3 : 2)) { const mk = pick(MIXERS); if (mk !== key && !mix.includes(mk)) mix.push(mk); }
      const gnd = w && w.heightAt ? (lx, lz) => { const wx = rem.x + px + lx * cy + lz * sy, wz = rem.z + pz + lz * cy - lx * sy; if (w.inside && !w.inside(wx, wz)) return null; return (w.heightAt(wx, wz) || 0) - rem.y; } : null;
      const sp = (rem.sp = buildSpill({ key, mix, fp, Rm: o.Rm, H: Hm, Hb: o.H, back: r * 0.85, gore, q: rem.small ? 0.4 : rem.boss ? 1.5 : 1, gnd, dead, deadS: Math.max(1.2, Math.min(1.8, 1 + r * 0.4)), ribs: !!(rem.an && rem.an.kind === 'mech'), crack: rem.an && rem.an.kind === 'mech' ? Math.atan2(rem.an.f.x, rem.an.f.z) - yaw : null }));
      rem.smat = spillMat(gore >= 2); rem.inMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      const pile = (rem.pile = sp.build(rem.smat, rem.inMat));
      pile.rotation.y = yaw; pile.position.set(px, 0, pz); pile.visible = false; rem.grp.add(pile);
      rem.delay = o.delay || 0;
    } else if (this.g.fx.decal) this.g.fx.decal(rem.x + px, rem.z + pz, r * 1.3, 0x120a08); // off: a plain wreck on a scorch
    // cables: most run from the hull down into the spill, a few crawl off across the floor to a plug
    const nW = o.wires ?? (rem.small ? 4 : rem.boss ? 12 : 11), list = [], aR = o.anchorR ?? r * 0.6, aY = o.anchorY ?? (o.by + o.bodyH * 0.6);
    for (let i = 0; i < nW; i++) {
      const a = yaw + rand(-2.5, 2.5) * (i % 4 === 3 ? 1.25 : 0.8), ca = Math.sin(a), cb = Math.cos(a);
      const anchor = new V3(o.cx + ca * aR * rand(0.75, 1.1), o.anchorY ? aY * rand(0.6, 1) : Math.min(1.0 + r * 0.45, Math.max(0.45, o.by + o.bodyH * rand(0.22, 0.58))), o.cz + cb * aR * rand(0.75, 1.1)); // low on the slumped hull: a cable from high up reads as a pole
      if (i % 3 === 2) { const d = r * rand(2.1, 3.2) + 0.6; list.push({ pts: hang(anchor, new V3(o.cx + ca * d, 0.06 * k, o.cz + cb * d), k), plug: true }); }
      else { const u = rand(0.1, 1.9); list.push({ pts: hang(anchor, new V3(px + plan.sx * o.Rm * u + rand(-0.5, 0.5) * o.Rm, Hm * rand(0.2, 0.5) * (u < 1 ? 1 : 0.5), pz + plan.sz * o.Rm * u + rand(-0.5, 0.5) * o.Rm), k) }); }
    }
    if (list.length) {
      const W = buildWires(list, k, gore); rem.wires = W.wires; rem.wires.visible = false; rem.grp.add(W.wires); rem.lows = W.lows;
      if (W.glowGeo) { rem.beadMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); rem.beadMesh = new THREE.Mesh(W.glowGeo, rem.beadMat); rem.beadMesh.visible = false; rem.beads = W.beads; rem.bead0 = W.glowGeo.attributes.color.array.slice(); rem.grp.add(rem.beadMesh); }
    }
    // survivors: they live in the world, not in the remains, so they outlast it
    const alive = o.heads ? heads.length : o.alive ? 1 : 0;
    for (let i = 0; i < alive; i++) {
      const C = buildCritter(heads[i], fp), sc = Math.max(1.2, Math.min(1.8, 1 + r * 0.4)), many = alive > 1, side = many ? (i - (alive - 1) / 2) * 0.55 : rand(-0.5, 0.5);
      const len = o.Rm * (many ? 2.0 + (i % 2) * 0.5 : rand(2.0, 2.6)) + 0.6, hd = yaw + side * (many ? 0.5 : 0.7);
      const P = { ...C, rem, sc, st: 0, t: 0, wake: (o.delay || 0) + (many ? 4.5 + i * 1.6 : rand(4.5, 6.5)), x0: rem.x + px - plan.sx * r * 0.35, z0: rem.z + pz - plan.sz * r * 0.35, hd, len, p: 0, mk: 0, side: Math.random() < 0.5 ? 1 : -1, ph: rand(6.28), auto: !!o.heads };
      C.g.visible = false; C.g.scale.setScalar(0.01); C.g.userData.dyn = true; this.g.scene.add(C.g); this.pilots.push(P);
    }
  }

  _settle(rem) {
    const an = rem.an, solids = [], glows = [];
    rem.grp.updateMatrixWorld(true);
    _m.copy(rem.grp.matrixWorld).invert();
    for (const top of [an.legs, an.body]) if (top) top.traverse((m) => { if (!m.isMesh) return; const g = m.geometry; g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(_m, m.matrixWorld)); (m.material === rem.mat ? solids : glows).push(g); });
    const mk = (list, mat) => { if (!list.length) return null; let g = null; try { g = list.length > 1 ? mergeGeometries(list, false) : list[0]; } catch (e) { g = null; } if (list.length > 1) for (const q of list) q.dispose(); if (!g) return null; const mesh = new THREE.Mesh(g, mat); mesh.castShadow = false; mesh.receiveShadow = true; rem.grp.add(mesh); return mesh; };
    rem.husk = mk(solids, rem.mat); rem.huskGlow = mk(glows, rem.glowMat);
    if (an.legs) rem.grp.remove(an.legs); rem.grp.remove(an.body);
    rem.an = null;
    const fx = this.g.fx; fx.dust(rem.x, rem.z, 5, 0.5 + rem.r * 0.2, 2.4 + rem.r); if (rem.boss) fx.shake(0.4);
  }

  // Once it has gone quiet a remains is three meshes: the husk, the spill with its cables, and everything that is lit.
  _bake(rem) {
    rem.baked = true; const pile = rem.pile, U = pile && pile.userData; if (!pile || !U.solid) return;
    pile.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(pile.matrixWorld).invert(), rel = new THREE.Matrix4();
    const flat = (g) => (g.index ? g.toNonIndexed() : g.clone());
    const join = (dst, src, tint) => {
      src.updateMatrixWorld(true); const a = flat(dst.geometry), b = flat(src.geometry); b.applyMatrix4(rel.multiplyMatrices(inv, src.matrixWorld));
      if (a.attributes.aOrg && !b.attributes.aOrg) still(b);
      for (const k of Object.keys(b.attributes)) if (!a.attributes[k]) b.deleteAttribute(k);
      if (tint) for (const k of Object.keys(a.attributes)) if (!b.attributes[k]) a.deleteAttribute(k); // lit pieces need only where they are and what colour
      for (const k of Object.keys(a.attributes)) if (!b.attributes[k]) { a.dispose(); b.dispose(); return -1; }
      if (tint) { const c = b.attributes.color.array; for (let i = 0; i < c.length; i += 3) { c[i] *= tint.r; c[i + 1] *= tint.g; c[i + 2] *= tint.b; } }
      let m = null; try { m = mergeGeometries([a, b], false); } catch (e) { m = null; }
      const at = a.attributes.position.count; a.dispose(); b.dispose(); if (!m) return -1;
      dst.geometry.dispose(); dst.geometry = m; return at;
    };
    if (rem.wires) { rem.wires.rotation.set(0, 0, 0); rem.wires.scale.set(1, rem.wiresDown ? 0.1 : 1, 1); const at = join(U.solid, rem.wires); if (at >= 0) { rem.wireAt = at; const down = rem.wiresDown; this._drop(rem, 'wires'); rem.wiresIn = true; rem.wiresDown = down; } }
    if (rem.huskGlow && rem.glowMat && U.glow) { _c.copy(rem.glowMat.color).multiplyScalar(1 / Math.max(0.05, rem.inMat.color.r)); if (join(U.glow, rem.huskGlow, _c) >= 0) this._drop(rem, 'huskGlow'); }
  }

  hurt(rem, d, sx, sz, blast) {
    if (rem.sink || rem.stage >= 3 || rem.an) return;
    rem.hp -= d; const fx = this.g.fx;
    if (Math.random() < 0.5) fx.sparks(sx ?? rem.x, rem.y + 0.6, sz ?? rem.z, 2, 0xffc070, 5);
    if (!blast && rem.pile && Math.random() < 0.3) fx.sparks(sx ?? rem.x, rem.y + 0.3, sz ?? rem.z, 2, rem.foodCols ? pick(rem.foodCols) : SLIME, 4);
    const st = rem.hp <= 0 ? 3 : rem.hp < rem.hp0 * 0.33 ? 2 : rem.hp < rem.hp0 * 0.66 ? 1 : 0;
    while (rem.stage < st) this._stage(rem, ++rem.stage);
  }
  _stage(rem, s) {
    const fx = this.g.fx, x = rem.x, y = rem.y, z = rem.z, r = rem.r;
    if (s === 1) { // the cables part, and every string with them
      if (rem.smat) rem.smat.userData.snap.value = 1;
      if (rem.wires) { for (let i = 0; i < 3; i++) fx.cableFall(x + rand(-r, r), y + rand(0.3, 1), z + rand(-r, r)); rem.wires.scale.y = 0.1; rem.wires.position.y = 0.02; rem.wiresDown = true; this._drop(rem, 'beadMesh'); if (rem.beadMat) { rem.beadMat.dispose(); rem.beadMat = null; } fx.sparks(x, y + 0.5, z, 6, 0x9ae8ff, 7); }
      else if (rem.wiresIn && !rem.wiresDown) { const pos = rem.pile.userData.solid.geometry.attributes.position; for (let i = rem.wireAt; i < pos.count; i++) pos.setY(i, pos.getY(i) * 0.1 + 0.02); pos.needsUpdate = true; rem.wiresDown = true; for (let i = 0; i < 3; i++) fx.cableFall(x + rand(-r, r), y + rand(0.3, 1), z + rand(-r, r)); fx.sparks(x, y + 0.5, z, 6, 0x9ae8ff, 7); }
      if (rem.husk) { rem.husk.scale.y *= 0.86; rem.husk.rotation.z += rand(-0.08, 0.08); }
    } else if (s === 2) { // the hull caves in, what came out of it is knocked flat
      if (rem.husk) rem.husk.scale.y *= 0.72;
      fx.debris(x, y + 0.5, z, 10, rem.foodCols || [0xd8b070], 7); fx.dust(x, z, 4, 0.5, 2 + r);
      if (rem.pile) rem.pile.scale.set(rem.pile.scale.x * 1.12, rem.pile.scale.y * 0.72, rem.pile.scale.z * 1.12);
      this._drop(rem, 'huskGlow'); snd(this.g.audio, 'squelch', 0.8);
    } else { // nothing left of the frame but plate and what was in it
      fx.debris(x, y + 0.6, z, 14, [0x2a2d34, 0x4a5160, 0x1a1c20], 9); fx.debris(x, y + 0.4, z, 8, rem.foodCols || [0xd8b070], 6); fx.dust(x, z, 6, 0.6, 2.5 + r); fx.sparks(x, y + 0.6, z, 8, 0xffb060, 8);
      this._drop(rem, 'husk'); this._drop(rem, 'huskGlow');
      if (rem.pile) { rem.pile.scale.y *= 0.7; const gl = rem.pile.userData.glow; if (gl) gl.visible = false; } // nothing left for the light to be inside
      this.g.audio.play('break', { vol: 0.5 });
    }
  }
  _drop(rem, key) { const m = rem[key]; if (!m) return; if (m.geometry) m.geometry.dispose(); if (m.parent) m.parent.remove(m); rem[key] = null; }

  // Area attacks only scuff a husk (they come from the hostiles' big moves, all fight long); the player's own fire is what takes one apart.
  blast(x, z, r, dmg) { for (const rem of this.list) { const d = Math.hypot(rem.x - x, rem.z - z); if (d < r + rem.r * 0.6) this.hurt(rem, dmg * 0.1 * (1 - 0.5 * d / (r + rem.r)), rem.x, rem.z, true); } }

  // Survivors still lying out, for anything that wants to guard or fetch them: [{ x, z }].
  survivors() { return this.pilots.filter((P) => P.st === 3).map((P) => ({ x: P.g.position.x, z: P.g.position.z })); }
  // The fight is over: whoever is still lying out is brought in.
  collect() { for (const P of this.pilots) if (P.st >= 1 && P.st <= 3) { P.st = 4; P.t = 0; this._count(P, true); } }
  _count(P, quiet) { const g = this.g; g.stats.recovered = (g.stats.recovered || 0) + 1; this.found++; if (!quiet) { snd(g.audio, 'found'); if (g.floatText) g.floatText(P.g.position.x, P.g.position.y + 1.6, P.g.position.z, 'RECOVERED', 'good'); } }
  // how high the spill stands under a point in the world
  _spillY(rem, wx, wz) { if (!rem || rem.gone || !rem.sp || !rem.pile || !rem.smat || rem.sink || rem.stage >= 3) return 0; const dx = wx - rem.x - rem.px, dz = wz - rem.z - rem.pz, cy = Math.cos(rem.yaw), sy = Math.sin(rem.yaw); return rem.sp.hAt(dx * cy - dz * sy, dx * sy + dz * cy) * 0.8 * clamp01(rem.smat.userData.grow.value) * rem.pile.scale.y; }

  // Somebody alive in it. It does not get up: it drags itself clear of the mass, a body length at a time, and stops.
  _pilot(P, dt) {
    const g = this.g, G = P.g, rem = P.rem, w = g.world; P.t += dt;
    const gy = (x, z) => (w && w.heightAt ? w.heightAt(x, z) || 0 : rem.y) + this._spillY(rem, x, z);
    if (P.st === 0) {
      if (!rem.gone && (rem.t < P.wake || rem.an)) return;
      P.st = 1; P.t = 0; G.visible = true; G.position.set(P.x0, gy(P.x0, P.z0), P.z0); G.rotation.set(1.2, P.hd, 0); snd(g.audio, 'cough', 0.9);
      return;
    }
    if (P.st === 1) { // the crawl: a heave, a rest, a heave
      const lurch = Math.max(0, Math.sin(P.t * 2.6 + P.ph)) ** 2, tired = 1 - P.p * 0.55; P.p = Math.min(1, P.p + (dt * 0.95 * lurch * tired) / Math.max(1, P.len / 2.4));
      const d = P.p * P.len, x = P.x0 + Math.sin(P.hd) * d, z = P.z0 + Math.cos(P.hd) * d, e = smooth(P.t / 0.9);
      G.scale.set(P.sc * (0.7 + 0.3 * e), P.sc * e * (1 - lurch * 0.06), P.sc * (0.7 + 0.3 * e) * (1 + lurch * 0.08));
      G.position.set(x, gy(x, z) + 0.2 * P.sc * e, z);
      G.rotation.set(1.2 - lurch * 0.14, P.hd + Math.sin(P.t * 2.6 + P.ph) * 0.2, Math.sin(P.t * 33) * 0.05 + Math.sin(P.t * 1.3) * 0.12); // it shakes
      P.hg.rotation.x = -0.5 * lurch + 0.25; P.hg.rotation.z = Math.sin(P.t * 2.1) * 0.25;
      if (d - P.mk > 0.42) { P.mk = d; if (g.fx.mark) g.fx.mark(x, z, 0.26 * P.sc, 0.16 * P.sc, P.hd, Math.random() < 0.5 ? 0x5a6418 : GORE_D, 40); } // what it leaves behind it
      if (Math.random() < dt * 5) g.fx.sparks(x + rand(-0.2, 0.2), G.position.y + 0.25, z + rand(-0.2, 0.2), 1, SLIME, 1.5);
      if (lurch > 0.96 && !P.cq && Math.random() < 0.3) { P.cq = true; snd(g.audio, 'cough', 0.5); } else if (lurch < 0.1) P.cq = false;
      if (P.p >= 1 || P.t > 18) { P.st = 2; P.t = 0; P.rx = G.rotation.x; snd(g.audio, 'cough', 0.6); }
      return;
    }
    if (P.st === 2) { // it gives out: over onto its side
      const k = smooth(P.t / 1.1); G.rotation.set(lerp(P.rx, 1.35, k), P.hd + P.side * 0.5 * k, P.side * 1.25 * k + Math.sin(P.t * 30) * 0.03 * (1 - k));
      P.hg.rotation.x = lerp(P.hg.rotation.x, 0.6, k); P.hg.rotation.z = P.side * 0.3 * k; G.position.y = gy(G.position.x, G.position.z) + lerp(0.2, 0.14, k) * P.sc;
      if (k >= 1) { P.st = 3; P.t = 0; g.fx.dust(G.position.x, G.position.z, 2, 0.2, 0.8); }
      return;
    }
    if (P.st === 3) { // out cold, breathing, marked for whoever comes
      const br = 1 + Math.sin(P.t * 1.9 + P.ph) * 0.03; G.scale.set(P.sc, P.sc * br, P.sc / br);
      if (!P.ring && P.t > 1.1) {
        P.ring = new THREE.Mesh(new THREE.TorusGeometry(0.62 * P.sc, 0.035, 4, 20), new THREE.MeshBasicMaterial({ color: 0x8ff0ff, toneMapped: false })); P.ring.rotation.x = Math.PI / 2; P.ring.position.set(G.position.x, (w && w.heightAt ? w.heightAt(G.position.x, G.position.z) || 0 : rem.y) + 0.09, G.position.z); g.scene.add(P.ring);
        if (!this._told && g.banner) { this._told = true; g.banner(['Tabs: "Someone is stirring over there. Do go and say hello."', 'T.A.B.S. // ONE ALIVE IN THE WRECK. MARKED. WALK TO IT.'], 'info', 3.2); }
      }
      if (P.ring) { const s = 1 + 0.12 * Math.sin(P.t * 3.2); P.ring.scale.set(s, s, 1); P.ring.material.color.setScalar(0.55 + 0.45 * Math.abs(Math.sin(P.t * 1.6))).multiply(_c.set(0x8ff0ff)); }
      const pl = g.player; if (pl && P.t > 0.8 && Math.hypot(pl.x - G.position.x, pl.z - G.position.z) < 1.5 + (pl.radius || 1) * 0.5) { P.st = 4; P.t = 0; this._count(P); }
      return;
    }
    if (P.st === 4) { // taken up
      const k = clamp01(P.t / 0.6); G.position.y += dt * 1.6; G.scale.setScalar(Math.max(0.01, P.sc * (1 - k))); if (P.ring) P.ring.scale.setScalar(Math.max(0.01, 1 - k));
      if (k >= 1) this._freePilot(P);
    }
  }
  _freePilot(P) { P.st = 5; P.g.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); if (P.g.parent) P.g.parent.remove(P.g); if (P.ring) { P.ring.geometry.dispose(); P.ring.material.dispose(); if (P.ring.parent) P.ring.parent.remove(P.ring); P.ring = null; } }

  // The seam goes: the one loud moment. A held breath first, then everything at once.
  _rupture(rem, power = 1) {
    const g = this.g, fx = g.fx, a = g.audio, x = rem.x + (rem.cx || 0), z = rem.z + (rem.cz || 0), y = rem.y + Math.max(0.5, rem.H);
    if (g.hitstop && !rem.small) g.hitstop(0.05 * power);
    if (a && a._duck && !rem.small) a._duck(0.8, 0.3); // a beat of near silence under it
    snd(a, 'rupture', (rem.small ? 0.5 : 1) * power); snd(a, 'hiss', rem.small ? 0.4 : 0.9); if (!rem.small) { snd(a, 'creak', 0.9); snd(a, 'hum', 0.8); }
    fx.shake((rem.small ? 0.08 : 0.2) * power); if (!rem.small && !(g.px && g.px.reduce && g.px.reduce.flash)) this._sat = 0.55;
    fx.sparks(x, y, z, rem.small ? 4 : 9, 0xffc070, 8);
    for (let i = 0; i < (rem.small ? 2 : 5); i++) fx.sparks(x + rand(-0.3, 0.3) * rem.r, y - 0.1, z + rand(-0.3, 0.3) * rem.r, 2, i & 1 ? SLIME : (rem.foodCols ? pick(rem.foodCols) : SLIME), 5, rem.plan.sx, rem.plan.sz); // what was under pressure
    if (fx.smoke) for (let i = 0; i < (rem.small ? 1 : 3); i++) fx.smoke(x + rand(-0.4, 0.4) * rem.r, y + 0.3 + i * 0.3, z + rand(-0.4, 0.4) * rem.r, 1, 0.3, 0xd8dcc8); // it vents
    if (fx.mark && this.gore >= 2) fx.mark(rem.x + rem.plan.sx * rem.r, rem.z + rem.plan.sz * rem.r, rem.r * 0.9, rem.r * 0.6, Math.atan2(rem.plan.sx, rem.plan.sz), GORE_D, 30);
    if (rem.wires) { rem.wires.visible = true; for (let i = 0; i < 2; i++) fx.sparks(x + rand(-0.6, 0.6) * rem.r, y, z + rand(-0.6, 0.6) * rem.r, 3, 0x9ae8ff, 7); }
    if (rem.beadMesh) rem.beadMesh.visible = true;
    if (rem.pile) rem.pile.visible = true;
  }

  update(dt) {
    const g = this.g, fx = g.fx, list = this.list;
    // the colour drains for a moment when one goes
    if (this._sat > 0) { const u = g.px && g.px.composeMat && g.px.composeMat.uniforms && g.px.composeMat.uniforms.sat; if (u) { if (this._sat0 === undefined || this._satDone) { this._sat0 = u.value; this._satDone = false; } this._sat -= dt; u.value = this._sat0 * (1 - 0.5 * clamp01(this._sat / 0.55)); if (this._sat <= 0) { u.value = this._sat0; this._satDone = true; } } else this._sat = 0; }
    for (let i = this.pilots.length - 1; i >= 0; i--) { const P = this.pilots[i]; if (P.st < 5) this._pilot(P, dt); if (P.st >= 5) this.pilots.splice(i, 1); }
    if (!list.length) return;
    const shots = g.proj && g.proj.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const rem = list[i]; rem.t += dt; const t = rem.t, an = rem.an, R0 = rem.rupt;
      if (an) {
        const T = an.T, e1 = bounce(clamp01((t - R0 * 0.6) / (T - R0 * 0.6 - 0.1))), pre = clamp01(t / R0), wob = Math.sin(t * 41) * 0.05 * (1 - e1) * (1 + pre * (t < R0 ? 2 : 0));
        if (an.kind === 'mech') {
          const bulge = t < R0 ? 1 + 0.09 * pre * pre * (0.7 + 0.3 * Math.sin(t * 50)) : 1 + 0.09 * Math.max(0, 1 - (t - R0) / 0.12); // pressure behind the plates, let go all at once
          if (an.legs) { an.legs.scale.set(1 + 0.2 * e1, lerp(1, 0.42, e1), 1 + 0.2 * e1); an.legs.quaternion.setFromAxisAngle(an.ax, an.legTilt * e1 + wob * 0.4); }
          an.body.position.set(an.bp.x + an.slide.x * e1, an.bp.y - an.drop * e1, an.bp.z + an.slide.z * e1); an.body.scale.setScalar(bulge);
          _q.setFromAxisAngle(an.ax, an.lean * e1 + wob); _q2.setFromAxisAngle(an.f, an.roll * e1 + wob * 0.6); an.body.quaternion.copy(_q).multiply(_q2);
          for (const p of an.plates) {
            const k = clamp01((t - p.at) / p.dur), e = k <= 0 ? 0 : backOut(k);
            _q.setFromAxisAngle(p.ax, p.open * e + (k > 0 && k < 1 ? Math.sin(t * 60) * 0.03 : 0)); _q2.setFromAxisAngle(p.dir, p.tw * e); p.n.quaternion.copy(_q).multiply(_q2);
            if (p.out) p.n.position.addScaledVector(p.dir, (p.out * e - (p.o0 || 0))), (p.o0 = p.out * e);
            if (k > 0 && !p.said) { p.said = true; if (p.open > 0.7) { p.n.getWorldPosition(_v); fx.sparks(_v.x, _v.y + 0.2, _v.z, 3, 0xffb060, 6, p.dir.x, p.dir.z); if (Math.random() < 0.5) snd(g.audio, 'creak', 0.5); } }
          }
          for (const a of an.arms) { _q.setFromAxisAngle(an.s, a.k * an.armK * e1); _q2.setFromAxisAngle(an.f, a.tw * e1); a.n.quaternion.copy(_q).multiply(_q2); }
          if (an.head) { _q.setFromAxisAngle(an.s, an.headK * e1); _q2.setFromAxisAngle(an.f, an.hr * e1); an.head.quaternion.copy(_q).multiply(_q2); }
        } else if (an.kind === 'tall') {
          const k = smooth(clamp01((t - 0.6) / (T - 0.9))); an.body.position.y = an.bp.y;
          _q.setFromAxisAngle(an.s, an.lean * k * k + Math.sin(t * 9) * 0.03 * (1 - k)); an.body.quaternion.copy(_q);
          for (const sc of an.secs) {
            const kk = clamp01((t - sc.at) / 0.8); if (sc.bend) sc.n.quaternion.setFromAxisAngle(an.s, sc.bend * backOut(kk) * (kk > 0 ? 1 : 0));
            if (t > sc.at - 0.5 && !sc.said) { sc.said = true; const wx = rem.x + an.bp.x, wz = rem.z + an.bp.z; fx.sparks(wx, rem.y + sc.y, wz, 10, 0xffc070, 10); if (fx.smoke) fx.smoke(wx, rem.y + sc.y, wz, 2, 0.5); fx.shake(0.18); snd(g.audio, 'creak', 1); snd(g.audio, 'rupture', 0.6); } // each section goes in turn, bottom first
          }
        } else {
          const e2 = backOut(clamp01((t - R0) / 0.4)); an.body.position.y = an.bp.y - an.drop * e1; an.body.scale.setScalar(t < R0 ? 1 + 0.08 * pre * pre : 1);
          _q.setFromAxisAngle(an.s, an.lean * e1 + wob); _q2.setFromAxisAngle(an.f, an.roll * e1 + wob * 0.6); an.body.quaternion.copy(_q).multiply(_q2);
          an.hP.quaternion.setFromAxisAngle(an.f, -an.A * e2); an.hN.quaternion.setFromAxisAngle(an.f, an.A * 0.85 * e2);
        }
        if (t >= T) this._settle(rem);
      }
      const tr = t - R0 - (rem.delay || 0); // time since it opened
      if (!rem.cracked && t >= R0) { rem.cracked = true; this._rupture(rem); }
      if (rem.surge && rem.surge.length && t >= rem.surge[0]) { rem.surge.shift(); this._rupture(rem, 0.8); rem.pulse = 1; }
      // it comes out: in pulses, quickly at first, and goes on spreading long after
      if (rem.smat && rem.cracked && tr > 0) {
        const U = rem.smat.userData, tt = tr / rem.slow, beat = 0.5 + 0.5 * Math.sin(tt * 4.4 - 1.2);
        if (U.grow.value < 1.3) { U.grow.value = Math.min(1.3, U.grow.value + dt / rem.slow * (0.52 * Math.exp(-tt / 2.6) + 0.012) * (0.25 + 1.5 * beat * beat)); if (beat > 0.97 && !rem.sq && tt < 6) { rem.sq = true; snd(g.audio, 'squelch', rem.small ? 0.3 : 0.6 * Math.exp(-tt / 4)); } else if (beat < 0.5) rem.sq = false; }
        U.slump.value = smooth((tt - 11) / 2.2); if (!rem.slumped && tt > 11.6) { rem.slumped = true; snd(g.audio, 'squelch', 0.4); } // it settles once more, late
        U.snap.value = Math.max(U.snap.value, clamp01((tt - 5) / 30) * 0.5); // its strings part one at a time
        U.live.value = 1 - smooth((tt - 14) / (QUIET - 14));
        if (rem.inMat) { const k = Math.exp(-tr / 2.2), fl = Math.random() < 0.3 * k + 0.02 ? 0.35 : 1, v = (0.34 + 1.3 * k) * fl * (0.9 + 0.1 * Math.sin(t * 3.3)); rem.inMat.color.setRGB(v, v, v * (0.75 + 0.25 * k)); } // what is lit inside it gutters down to an ember
      }
      // the cables rip free and whip before they hang
      if (rem.wires && rem.cracked && !rem.wiresDown && !rem.wiresIn) { const tw = t - R0; if (tw < 1.8) { const k = Math.exp(-tw * 2.4); rem.wires.rotation.set(Math.sin(tw * 19) * 0.2 * k, Math.sin(tw * 13) * 0.12 * k, Math.cos(tw * 16) * 0.2 * k); rem.wires.scale.set(1, 1 + 0.45 * k, 1); } else if (rem.wires.rotation.x !== 0) { rem.wires.rotation.set(0, 0, 0); rem.wires.scale.set(1, 1, 1); } }
      // the Chorus letting go: its light runs down each cable, bead by bead, and goes out
      if (rem.beadMesh && rem.cracked) {
        const col = rem.beadMesh.geometry.attributes.color, arr = col.array, b0 = rem.bead0, n = rem.beads.length, per = arr.length / n, tb = t - R0;
        for (let j = 0; j < n; j++) { const die = 0.6 + rem.beads[j] * 0.75, k = tb < die ? 0.55 + 0.45 * Math.sin(tb * 14 - rem.beads[j] * 2.2) : Math.max(0, 1 - (tb - die) / 0.4) * (Math.random() < 0.4 ? 0.3 : 1); const o = j * per; for (let q = 0; q < per; q++) arr[o + q] = b0[o + q] * k; }
        col.needsUpdate = true;
        if (tb > 0.6 + (rem.beads[n - 1] || 0) * 0.75 + 0.7) { this._drop(rem, 'beadMesh'); rem.beadMat.dispose(); rem.beadMat = null; }
      }
      if (rem.glowMat && !rem.dark) { // its own lamps fail: they stutter, brown out, and are gone but for a trace
        const k = t < R0 ? 1 : Math.max(0, 1 - (t - R0) / 4.2), fl = Math.random() < 0.35 ? 0.2 : 1, lo = 0.2; rem.glowMat.color.setRGB(Math.max(k * fl, lo * 0.95), Math.max(k * fl * 0.9, lo), Math.max(k * fl * 0.6, lo * 0.35));
        if (k <= 0) { rem.dark = true; rem.glowMat.color.setRGB(lo * 0.95, lo, lo * 0.35); }
      }
      if (rem.cracked && t < QUIET && !rem.sink) {
        if (t < 6) { rem.smokeT -= dt; if (rem.smokeT <= 0) { rem.smokeT = rem.small ? rand(1.4, 2.2) : rand(0.9, 1.5); fx.smoke(rem.x + rand(-0.3, 0.3) * rem.r - rem.plan.sx * rem.r * 1.0, rem.y + rem.H + 1.1, rem.z + rand(-0.3, 0.3) * rem.r - rem.plan.sz * rem.r * 1.0, 1, 0.22 + rem.r * 0.05); } } // thin, and off the far side: it must not sit on the spill
        if (t < 3.2) { rem.sparkT -= dt; if (rem.sparkT <= 0) { rem.sparkT = rand(0.18, 0.5); const sx = rem.x + rand(-0.6, 0.6) * rem.r, sz = rem.z + rand(-0.6, 0.6) * rem.r; fx.sparks(sx, rem.y + rand(0.4, 1.2) * rem.r, sz, 3, Math.random() < 0.5 ? CHORUS : 0x9ae8ff, 6); if (fx._L && Math.random() < 0.5) fx._L(sx, rem.y + 1, sz, CHORUS, 0.7, 4, 0.1); } }
        // drips: off the hanging cables, out of the joints and vents, off the lip of the split
        rem.dripT -= dt;
        if (rem.dripT <= 0 && rem.sp) {
          rem.dripT = rand(0.35, 0.9) * (1 + t / 10); const cy = Math.cos(rem.yaw), sy = Math.sin(rem.yaw); let lx, ly, lz, c = SLIME;
          const pickN = Math.random();
          if (pickN < 0.4 && rem.sp.leaks.length) { const L = pick(rem.sp.leaks); lx = rem.px + L[0] * cy + L[2] * sy; lz = rem.pz + L[2] * cy - L[0] * sy; ly = L[1]; c = Math.random() < 0.5 && this.gore >= 2 ? GORE : BILE; }
          else if (pickN < 0.7 && rem.lows && rem.lows.length && rem.wires && !rem.wiresDown) { const L = pick(rem.lows); lx = L.x; ly = L.y; lz = L.z; }
          else { lx = rem.px - rem.plan.sx * rem.r * 0.4 + rand(-0.4, 0.4) * rem.r; lz = rem.pz - rem.plan.sz * rem.r * 0.4 + rand(-0.4, 0.4) * rem.r; ly = rem.H * rand(0.7, 1.1); c = rem.foodCols ? pick(rem.foodCols) : SLIME; }
          fx.sparks(rem.x + lx, rem.y + ly, rem.z + lz, 1, c, 0.6); if (Math.random() < 0.25) snd(g.audio, 'drip', 0.5);
        }
        // a bubble comes up through it and breaks
        rem.bubT -= dt;
        if (rem.bubT <= 0 && rem.sp && rem.sp.bubbles.length && tr > 2) {
          rem.bubT = rand(1.3, 3.4); const B = pick(rem.sp.bubbles), cy = Math.cos(rem.yaw), sy = Math.sin(rem.yaw), wx = rem.x + rem.px + B[0] * cy + B[2] * sy, wz = rem.z + rem.pz + B[2] * cy - B[0] * sy;
          fx.sparks(wx, rem.y + B[1] + 0.08, wz, 2, this.gore >= 2 ? pick([SLIME, BILE, 0xe8c896]) : 0xc8c0a0, 1.4); if (fx.ring) fx.ring(wx, wz, 0.04, 0.2 + rem.r * 0.06, 0.3, 0xd8dc9a, 1.2, rem.y + B[1] + 0.04); snd(g.audio, 'drip', 0.7);
        }
      }
      if (!rem.baked && !an && rem.cracked && (rem.dark || !rem.glowMat) && tr > (OOZE + 4) * rem.slow && !rem.beadMesh && !rem.sink) this._bake(rem);
      // shots pass through and chew at it; they are never stopped
      if (shots && !an && rem.stage < 3 && !rem.sink) {
        const rr = (rem.r * 0.7) * (rem.r * 0.7);
        for (let j = 0; j < shots.length; j++) { const p = shots[j]; if (p.team !== 0 || p.dead || p._rm === rem.id) continue; const dx = p.x - rem.x, dz = p.z - rem.z; if (dx * dx + dz * dz < rr && p.y - rem.y < rem.H + 0.8) { p._rm = rem.id; this.hurt(rem, (p.dmg || 6) * 0.6, p.x, p.z); if (rem.stage >= 3) break; } }
      }
      if (rem.life !== Infinity && t > rem.life && !rem.sink) rem.sink = 1.4;
      if (rem.sink) {
        rem.sink -= dt; rem.grp.position.y -= dt * (0.5 + rem.r * 0.5); const k = Math.max(0.02, rem.sink / 1.4); rem.grp.scale.set(1, k, 1);
        if (rem.sink <= 0) { this._free(rem); list.splice(i, 1); }
      }
    }
  }

  _free(rem) {
    rem.grp.traverse((m) => { if (m.geometry) m.geometry.dispose(); });
    if (rem.grp.parent) rem.grp.parent.remove(rem.grp);
    for (const k of ['mat', 'glowMat', 'beadMat', 'smat', 'inMat']) if (rem[k]) { rem[k].dispose(); rem[k] = null; }
    rem.gone = true;
  }
  dispose() {
    for (const rem of this.list) this._free(rem); this.list.length = 0;
    for (const P of this.pilots) this._freePilot(P); this.pilots.length = 0;
    if (this._sat0 !== undefined && !this._satDone) { const u = this.g.px && this.g.px.composeMat && this.g.px.composeMat.uniforms && this.g.px.composeMat.uniforms.sat; if (u) u.value = this._sat0; }
  }
}
