// @ts-check
// War-layer remains. A defeated frame does not vanish and nothing about it is quick:
//  * the hull shudders and bulges, a seam splits and vents, and its plates peel back or tear off one by one;
//  * what it was built around comes out through the split over several seconds, in pulses, and spreads across the floor:
//    a mass of churned food and tissue (lobes, sacs, strands, membranes), never a tidy heap of one dish;
//  * cables rip free, whip, then hang and drip while the Chorus's light drains down them;
//  * most of the time nobody was left inside. Sometimes a shape lies still in the split. Now and then one crawls out and passes out.
// Remains are scenery: nothing targets them, they never block movement or shots, and shots and blasts break them down.
//
// Cost (docs/PERFORMANCE.md): nothing here is built at the moment of a defeat. Each kind of hostile has a TEMPLATE, made
// ahead in slices from one live frame of that kind: its husk parts (limbs cut down to their big pieces, plates made to the
// body's measure, for each stage of damage), a few spills with their cables, and whoever might be inside. A defeat only
// hangs meshes on those shared geometries and takes materials from a pool; several at once wait their turn, one a frame.
// What cannot be shared (a spill on broken ground, a set piece) is built by the same slices and appears when it is done.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, toonMat } from '../gfx/build.js';
import { ensureIndexed } from '../gfx/geo-index.js';
import { foodPal } from '../mech/animal.js';
import { piecesSteps, stripCopy, stripPlanned } from '../mech/bake.js';
import { lerp, rand } from '../core/util.js';
import { TUNE } from '../core/tune.js';
import { slices } from '../core/slices.js';
import { warm } from '../core/warm.js';
import { ENEMY_DEFS, enemyPal } from './enemies.js';
import { buildDrone, buildRoller, buildTurret } from '../mech/builders.js';

const V3 = THREE.Vector3;
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), _v = new V3(), _p3 = new V3(), _s3 = new V3(), _one = new V3(1, 1, 1), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e3 = new THREE.Euler(), _box = new THREE.Box3(), _c = new THREE.Color(), _c2 = new THREE.Color();
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const backOut = (t) => { const c = 1.4; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const bounce = (t) => { if (t < 0.62) { const k = t / 0.62; return k * k; } if (t < 0.86) { const k = (t - 0.74) / 0.12; return 1 - 0.1 * (1 - k * k); } const k = (t - 0.93) / 0.07; return 1 - 0.03 * (1 - k * k); };
const pick = (a) => a[(Math.random() * a.length) | 0];

// ---- knobs ----
// How often somebody inside is still alive, by what the frame was. `still` = of the rest, how often a body shows in the split.
export const SURVIVE = { frame: 0.2, elite: 0.1, boss: 0.35, small: 0, still: 0.4 };
// Seconds: the seam splits at RUPT; the hull has finished coming apart at SETTLE; the spill keeps coming until about OOZE.
const RUPT = 0.42, SETTLE = 2.1, OOZE = 9, QUIET = 24;
// Raising: milliseconds a frame that may go on hanging husks once the first of the frame is up (the rest wait a frame).
// Building ahead: how many spills each kind keeps to choose from (frames, small machines) and how many sets of plates per
// stage of damage; how level the floor under a spill must be for a shared one to be used (anything rougher gets one built
// to the ground it lies on).
const RAISE_MS = 1.5, SPILLS = { mech: 2, small: 2 }, SHELLS = 2, FLAT = 0.18, WAIT = 1; // (each spill is also shown mirrored, so a kind has twice that many to show)
const LEVEL_AT = [0, 0, 0, 0, 0, 1.4, 0, 2.7, 0, 3.6, 0.8, 0.8, -0.8, 0.8, 0.7, 2, -0.7, 2, 1.6, 0.6, -1.6, 0.6, 2.6, 0.6, -2.6, 0.6, 2.1, 2.3, -2.1, 2.3, 2, -1, -2, -1]; // where the floor is felt under a spill, in spill radii (x, z along its run); the first is the hull's own middle
let PHASE = ''; // what the building generators are on (for the record of slow steps: Remains.stat)
const smallKey = (model, r, pal) => 's|' + model + '|' + r + '|' + ((pal && pal.A) | 0);
const LEANS = [0.47, 0.88]; // how far over the hull lies in each spill a frame keeps: shot down, thrown

// ---- materials ----
// The spill has its own material (lifted and rimmed, so the war grade cannot crush it) and each remains holds one:
// the vertex shader grows the spill out of the split along its flow, and the fragment shader draws the tissue on the pixel grid.
// Every material a remains shows is taken from a pool and handed back when it goes: none is made or thrown away during play.
function spillMat() {
  const m = toonMat({ side: THREE.DoubleSide }), U = m.userData;
  U.char.value = 0.5; m.color.setScalar(1.5); U.rim.value = 0.45; U.rimColor.value.set(1, 0.9, 0.72);
  U.grow = { value: 0 }; U.slump = { value: 0 }; U.snap = { value: 0 }; U.live = { value: 1 }; U.vein = { value: 1 };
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
            if (ok < 1.5 || ok > 2.5) {
              float h1 = fract(sin(dot(tc, vec2(12.9898, 78.233))) * 43758.5453);
              vec2 bc = floor(tc / 5.0); float h2 = fract(sin(dot(bc, vec2(39.346, 11.135))) * 24634.6345);
              if (uVein > 0.5) {
                float vn = abs(fract(tc.x / 13.0 + sin(tc.y / 5.0) * 0.33 + h2 * 0.25) - 0.5);
                if (h2 < 0.2) outgoingLight *= vec3(0.68, 0.5, 0.8);            // bruised
                else if (h2 > 0.84) outgoingLight *= vec3(1.18, 1.1, 0.72);     // fat showing through
                bool hitV = vn < 0.045;
                if (!hitV) hitV = abs(fract(tc.y / 17.0 + sin(tc.x / 7.0) * 0.4) - 0.5) < 0.03;
                if (hitV) outgoingLight = mix(outgoingLight, vec3(0.34, 0.02, 0.08), ok > 2.5 ? 0.8 : 0.55); // veins
              }
              if (h1 < 0.06) outgoingLight *= 0.55;                              // pores
              else if (h1 > 0.95 && hpN.z > 0.3) outgoingLight += vec3(0.5, 0.46, 0.38); // wet points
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
/** @type {{ husk: any[], glow: any[], glow2: any[], spill: any[], ring: any[] }} */
const POOL = { husk: [], glow: [], glow2: [], spill: [], ring: [] };
const takeSpill = (veins) => { const m = POOL.spill.pop() || spillMat(), U = m.userData; U.grow.value = 0; U.slump.value = 0; U.snap.value = 0; U.live.value = 1; U.vein.value = veins ? 1 : 0; return m; };
const takeGlow = (two) => { const m = (two ? POOL.glow2 : POOL.glow).pop() || new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: two ? THREE.DoubleSide : THREE.FrontSide }); m.color.setRGB(1, 1, 1); return m; };
const takeRing = () => POOL.ring.pop() || new THREE.MeshBasicMaterial({ color: 0x8ff0ff, toneMapped: false });
const giveMat = (m) => { if (!m) return; const U = m.userData; (U && U.grow ? POOL.spill : U && U.damage ? POOL.husk : m.vertexColors ? (m.side === THREE.DoubleSide ? POOL.glow2 : POOL.glow) : POOL.ring).push(m); };
// A husk's material: a pooled one given the dead frame's own values, then turned down. A husk is a step lighter than a live
// frame's shadow side, holed through to what is lit inside it, and edged warm. (The frame's own material is never touched:
// flipping a live material to two-sided rebuilds its shader, and the frame may be going back to a pool.)
function huskMatFrom(src, lift = 1.75, rim = 0.55) {
  const mat = POOL.husk.pop() || toonMat({ side: THREE.DoubleSide }), U = mat.userData, S = (src && src.userData) || {};
  for (const k in U) { const u = U[k], s = S[k]; if (!s) continue; if (u.value && u.value.copy) u.value.copy(s.value); else u.value = s.value; }
  mat.color.setScalar(lift); mat.emissive.setScalar(0); // (a hit flash caught mid-fade must not be left on it for good)
  U.damage.value = Math.max(U.damage.value * 0.6, 0.4); U.dmgColor.value.set(0x2a2018);
  U.rim.value = rim < 0.5 ? rim : Math.max(U.rim.value, rim); U.rimColor.value.set(1, 0.82, 0.5); // (a held frame carries a strong rim of its own: left on, it washes a plate husk out to cream)
  U.war.value.x = Math.max(U.war.value.x, 0); // its plating, grime and markings stay; its lamps are driven by the remains
  return mat;
}
// The merged husk a remains settles into is written into a buffer from a pool (solid: place, normal, colour, surface; lit: place, colour).
const HUSKS = [[], []], HUSK_STEP = 2048;
function takeHusk(glow, n) {
  const list = HUSKS[glow ? 1 : 0]; let bi = -1;
  for (let i = 0; i < list.length; i++) { const c = list[i].userData.cap; if (c >= n && (bi < 0 || c < list[bi].userData.cap)) bi = i; }
  if (bi >= 0) return list.splice(bi, 1)[0];
  const cap = Math.max(1, Math.ceil(n / HUSK_STEP)) * HUSK_STEP, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
  if (!glow) { g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cap * 3), 3)); g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(cap * 4), 4)); }
  g.userData.cap = cap; g.userData.glow = !!glow; g.boundingSphere = new THREE.Sphere();
  return g;
}
const giveHusk = (g) => { if (!g) return; const list = HUSKS[g.userData.glow ? 1 : 0]; if (list.length < 28) list.push(g); else g.dispose(); };
// Write a set of placed pieces into one pooled buffer. items: [geometry, matrix] pairs, flat.
function mergeHusk(items, glow, reach) {
  let n = 0; for (let i = 0; i < items.length; i += 2) { const g0 = items[i]; n += g0.index ? g0.index.count : g0.attributes.position.count; }
  if (!n) return null;
  const g = takeHusk(glow, n), P = g.attributes.position.array, C = g.attributes.color.array, N = glow ? null : g.attributes.normal.array, F = glow ? null : g.attributes.aFx.array; let o = 0;
  for (let i = 0; i < items.length; i += 2) {
    const src = items[i], a = src.attributes, p = a.position.array, ix = src.index ? src.index.array : null, cnt = ix ? ix.length : a.position.count, e = items[i + 1].elements;
    const e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e8 = e[8], e9 = e[9], e10 = e[10], e12 = e[12], e13 = e[13], e14 = e[14];
    const ca = a.color.array;
    if (ix) {
      for (let k = 0, w = o * 3; k < cnt; k++, w += 3) {
        const v3 = ix[k] * 3, x = p[v3], y = p[v3 + 1], z = p[v3 + 2];
        P[w] = e0 * x + e4 * y + e8 * z + e12; P[w + 1] = e1 * x + e5 * y + e9 * z + e13; P[w + 2] = e2 * x + e6 * y + e10 * z + e14;
        C[w] = ca[v3]; C[w + 1] = ca[v3 + 1]; C[w + 2] = ca[v3 + 2];
      }
      if (!glow) {
        const q = _n3.getNormalMatrix(items[i + 1]).elements, nn = a.normal.array, fa = a.aFx.array;
        for (let k = 0, w = o * 3, w4 = o * 4; k < cnt; k++, w += 3, w4 += 4) {
          const vi = ix[k], v3 = vi * 3, v4 = vi * 4, x = nn[v3], y = nn[v3 + 1], z = nn[v3 + 2];
          let nx = q[0] * x + q[3] * y + q[6] * z, ny = q[1] * x + q[4] * y + q[7] * z, nz = q[2] * x + q[5] * y + q[8] * z; const l = Math.hypot(nx, ny, nz) || 1;
          N[w] = nx / l; N[w + 1] = ny / l; N[w + 2] = nz / l;
          F[w4] = fa[v4]; F[w4 + 1] = fa[v4 + 1]; F[w4 + 2] = fa[v4 + 2]; F[w4 + 3] = fa[v4 + 3];
        }
      }
    } else {
      for (let v = 0, w = o * 3; v < cnt * 3; v += 3, w += 3) { const x = p[v], y = p[v + 1], z = p[v + 2]; P[w] = e0 * x + e4 * y + e8 * z + e12; P[w + 1] = e1 * x + e5 * y + e9 * z + e13; P[w + 2] = e2 * x + e6 * y + e10 * z + e14; }
      C.set(ca.subarray(0, cnt * 3), o * 3);
      if (!glow) {
        const q = _n3.getNormalMatrix(items[i + 1]).elements, nn = a.normal.array;
        for (let v = 0, w = o * 3; v < cnt * 3; v += 3, w += 3) { const x = nn[v], y = nn[v + 1], z = nn[v + 2]; let nx = q[0] * x + q[3] * y + q[6] * z, ny = q[1] * x + q[4] * y + q[7] * z, nz = q[2] * x + q[5] * y + q[8] * z; const l = Math.hypot(nx, ny, nz) || 1; N[w] = nx / l; N[w + 1] = ny / l; N[w + 2] = nz / l; }
        F.set(a.aFx.array.subarray(0, cnt * 4), o * 4);
      }
    }
    o += cnt;
  }
  g.setDrawRange(0, o); for (const k in g.attributes) g.attributes[k].needsUpdate = true;
  g.boundingSphere.center.set(0, reach * 0.5, 0); g.boundingSphere.radius = reach * 2.5 + 3; // generous and fixed: the tail of the buffer is not part of it
  return g;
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
/** @type {Record<number, THREE.BufferGeometry>} */
const ORGAN_BASE = {};
let /** @type {THREE.BufferGeometry | null} */ OCT_BASE = null;
// A lobed, creased mass. Never a sphere: the surface is pushed in and out and folded along wandering creases.
function organ(r, det, amp, sx = 1, sy = 1, sz = 1, crease = 0.6) {
  let base = ORGAN_BASE[det];
  if (!base) {
    let raw = new THREE.IcosahedronGeometry(1, det); raw.deleteAttribute('uv'); raw.deleteAttribute('normal');
    base = ORGAN_BASE[det] = mergeVertices(raw, 1e-4);
    raw.dispose();
  }
  const g = base.clone();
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
// across the floor in a tongue. o: { key, mix[], fp, Rm, H, Hb, back, gore (2 full, 1 reduced), crack (the split shows its light along a line), q (how much of everything), gnd(x, z), deadHead (whose body to leave in it) }.
// A generator: it yields between pieces so it can be built a slice at a time. Returns its pieces unjoined:
// { solid[], glow[], crack[] (lit, along +z through the hull's middle: turned to the split when it is used), dead (a body, drawn only when there was one), hAt, mouth, bubbles[], leaks[] }.
function* spillGen(o) {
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
  pool(sauces[0], Rm * 1.3, 0, Rm * 0.7, 0.22, 0.5); yield; pool(sauces[1] ?? sauces[0], Rm * 0.9, Rm * rand(-0.35, 0.35), Rm * 1.9, 0.5, 0.7); pool(sauces[2] ?? sauces[0], Rm * 0.7, Rm * rand(-0.8, 0.8), Rm * 1.1, 0.4, 0.5); yield;
  for (let i = 0; i < N(7); i++) { const a = rand(-2.2, 2.2), d = Rm * rand(1.5, 3.1); if (pool(sauces[i % sauces.length], Rm * rand(0.14, 0.34), Math.sin(a) * d, Rm * 0.6 + Math.cos(a) * d, rand(0.6, 0.98), 0.9) && i < 3) bubbles.push([Math.sin(a) * d, lv, Rm * 0.6 + Math.cos(a) * d]); if (i & 1) yield; }
  if (full) {
    pool(GORE, Rm * 1.0, Rm * rand(-0.4, 0.4), Rm * rand(0.2, 0.7), 0.3, 0.6); yield; pool(GORE_D, Rm * 0.62, Rm * rand(-0.9, 0.9), -back * rand(0.5, 1.0), 0.12, 0.4); pool(GORE_D, Rm * 0.45, Rm * rand(-0.3, 0.3), Rm * rand(0.5, 1.0), 0.46, 0.3); yield;
    for (let i = 0; i < N(8); i++) { const a = rand(6.28), d = Rm * rand(1.0, 2.7); pool(i % 3 ? GORE : GORE_D, Rm * rand(0.07, 0.2), Math.sin(a) * d, Rm * 0.3 + Math.cos(a) * d, rand(0.5, 1.0), 1.1); if (i & 1) yield; }
    pool(BILE, Rm * 0.4, Rm * rand(-1.0, -0.4), Rm * rand(0.3, 1.2), 0.7, 0.8); pool(SLIME, Rm * 0.26, Rm * rand(0.5, 1.1), Rm * rand(-0.3, 0.6), 0.8, 0.8); yield;
  }
  bubbles.push([Rm * rand(-0.3, 0.3), 0.05, Rm * rand(0.5, 1.2)], [Rm * rand(-0.4, 0.4), 0.05, Rm * rand(1.4, 2.1)]);
  // --- secondary leaks: joints, vents and barrels round the hull each feed a small pool of their own
  for (let i = 0; i < N(4); i++) { const a = rand(6.28), d = back * rand(0.9, 1.5), x = Math.sin(a) * d, z = -back + Math.cos(a) * d; if (pool(i & 1 ? (full ? GORE_D : sauces[0]) : BILE, Rm * rand(0.12, 0.22), x, z, rand(0.75, 1.02), 0.4)) leaks.push([x, rand(0.35, 0.9) * Math.max(0.6, Hb), z]); if (i & 1) yield; }
  yield; b.ao = 0.32;
  // --- the mass: lobes of it packed under the split and slumping out along the tongue
  b.fade(0.18, 0x2a0d10);
  const base = hex(R.b), nL = N(9);
  for (let i = 0; i < nL; i++) {
    const u = i / Math.max(1, nL - 1), z = Rm * lerp(-0.5, 2.1, u) + Rm * rand(-0.12, 0.12), x = Rm * rand(-0.42, 0.42) * (u > 0.6 ? 0.6 : 1), h = hAt(x, z), rr = Rm * rand(0.36, 0.52) * (u > 0.6 ? 0.78 : 1), g = gnd(x, z); if (g === null) continue;
    m0 = b.solid.length; b._push(organ(rr, u < 0.3 ? 2 : 1, 0.3, rand(1, 1.3), Math.max(0.3, (h * 0.75) / rr), rand(1, 1.3)), i % 3 === 0 ? tint(base, flesh(), 0.45) : tint(flesh(), base, 0.3), 0, x, h * 0.4 + g, z, rand(-0.2, 0.2), rand(6.28), rand(-0.2, 0.2));
    tag(b, m0, mouth.x, mouth.y, mouth.z, bz(x, 0, z), 1, i % 4 === 1 ? 0.035 * k : 0); yield;
  }
  m0 = b.solid.length; b._push(organ(Rm * 0.52, 1, 0.3, 1.1, (Hb * 0.6) / (Rm * 0.52), 1.1), tint(flesh(), 0x2a0d10, 0.35), 0, 0, Hb * 0.36, -back, 0, rand(6.28), 0); tag(b, m0, 0, 0, 0, -1, 1, 0.02 * k, true); // the rest of it, still inside
  b.fade(0);
  // --- sacs: smooth, tight, clustered; the pale ones are membrane and show their veins
  for (let i = 0; i < N(5); i++) {
    const z = Rm * rand(-0.3, 1.5), x = Rm * rand(-0.6, 0.6), g = gnd(x, z); if (g === null) continue; const rr = Rm * rand(0.16, 0.26), y = hAt(x, z) * rand(0.7, 1) + rr * 0.4 + g;
    m0 = b.solid.length; b._push(organ(rr, 1, 0.12, rand(0.8, 1.1), rand(0.8, 1.3), rand(1, 1.5), 0.2), full ? pick([0xe8b4a8, 0xe8d09a, 0xc890b0, 0xd87a7a]) : tint(base, 0xd8c8b0, 0.5), 0, x, y, z, rand(-0.5, 0.5), rand(6.28), rand(-0.5, 0.5));
    tag(b, m0, mouth.x, mouth.y, mouth.z, bz(x, 0, z) + 0.05, 3, i === 0 ? 0.03 * k : 0); yield;
    if (i < 2) bubbles.push([x, y + rr, z]);
  }
  // --- loops of it: gut and noodle wound through the mass and trailing off down the tongue
  const guts = [...GUT.map((c) => (full ? c : tint(base, 0xc8b8a0, 0.4))), fp.noodle ?? 0xe8d8a0];
  for (let i = 0; i < N(8); i++) {
    const pts = []; let x = Rm * rand(-0.5, 0.5), z = Rm * rand(-0.4, 1.2), a = rand(-0.6, 0.6), ok = true; const rr = 0.07 * k * rand(0.7, 1.3), n = 7;
    for (let j = 0; j < n; j++) { const g = gnd(x, z); if (g === null) { ok = false; break; } pts.push(new V3(x, Math.max(rr * 0.8, hAt(x, z) * rand(0.85, 1.05) + rr * 0.6) + g, z)); a += rand(-1.3, 1.3); x += Math.sin(a) * Rm * 0.32; z += Math.cos(a) * Rm * 0.32 + Rm * 0.08; x *= 0.92; }
    if (!ok || pts.length < 3) continue;
    m0 = b.solid.length; b._push(strandGeo(pts, rr, rr * rand(0.6, 1), 11, 0.22), pick(guts), 0, 0, 0, 0, 0, 0, 0); tag(b, m0, mouth.x, mouth.y, mouth.z, bz, 1, i === 2 ? 0.02 * k : 0); yield;
  }
  // --- food: what it was built round, with two or three other dishes churned through it, half sunk in the mass
  const lots = [[R, 1.05], ...o.mix.map((mk) => [RECIPE[mk], 0.5])];
  for (const [rc, share] of lots) for (const [c, shape, n0, s] of rc.it) {
    const n = Math.max(rc === R ? 2 : 1, Math.round(n0 * share * q));
    for (let i = 0; i < n; i++) {
      const u = Math.pow(Math.random(), 0.8), z = Rm * lerp(-0.6, 2.7, u), x = Rm * rand(-0.95, 0.95) * (1 - u * 0.45) * Math.sqrt(Math.random()), g = gnd(x, z); if (g === null) continue;
      m0 = b.solid.length; item(b, full && Math.random() < 0.14 ? tint(c, pick(FLESH), 0.45) : mute(c), shape, x, 0.03 + hAt(x, z) * rand(0.62, 1.0) + g, z, s * k * (rc === R ? 1 : 0.85)); tag(b, m0, mouth.x, mouth.y, mouth.z, bz(x, 0, z), 0); yield;
    }
  }
  // thrown clear: little clusters out past the tongue, each in its own wet
  for (let j = 0; j < N(4); j++) {
    const a = rand(-1.5, 1.5), d = Rm * rand(2.5, 3.5), cx = Math.sin(a) * d, cz = Rm * 0.4 + Math.cos(a) * d, g = gnd(cx, cz); if (g === null) continue; const bt = rand(0.3, 0.6);
    pool(sauces[j % sauces.length], Rm * rand(0.16, 0.26), cx, cz, bt + 0.2, 0.6);
    m0 = b.solid.length; b._push(organ(0.14 * k, 1, 0.35, 1.2, 0.6, 1.1), flesh(), 0, cx, 0.06 + g, cz, 0, rand(6.28), 0); for (let w = 0; w < 2; w++) { const it = pick(pick(lots)[0].it); item(b, mute(it[0]), it[1], cx + rand(-0.16, 0.16) * k, 0.08 + g, cz + rand(-0.16, 0.16) * k, it[3] * k * 0.8); } tag(b, m0, mouth.x, mouth.y + 0.4, mouth.z, bt, 1); yield;
  }
  // --- strings: tissue stretched from the lip of the split down into the mass. They sag, and over time they part.
  b.flex(0.22, false);
  for (let i = 0; i < N(9); i++) {
    const x0 = Rm * rand(-0.75, 0.75), top = new V3(x0, Hb * rand(0.62, 1.0), -back * rand(0.25, 0.85)), z1 = Rm * rand(-0.1, 1.3), x1 = x0 * 0.6 + Rm * rand(-0.3, 0.3), bot = new V3(x1, hAt(x1, z1) * 0.8 + 0.04, z1), sag = top.distanceTo(bot) * rand(0.1, 0.3);
    const pts = [top]; for (let j = 1; j < 4; j++) { const t = j / 4; pts.push(new V3(lerp(top.x, bot.x, t) + rand(-0.04, 0.04), lerp(top.y, bot.y, t) - sag * Math.sin(Math.PI * t), lerp(top.z, bot.z, t))); } pts.push(bot);
    m0 = b.solid.length; b._push(strandGeo(pts, 0.03 * k * rand(0.7, 1.4), 0.014 * k, 10, 0.5), full ? pick([GORE, 0xe08a8a, SLIME, 0xe8c896]) : pick([mute(R.s), 0xc8c0a0]), 0, 0, 0, 0, 0, 0, 0);
    tag(b, m0, top.x, top.y, top.z, rand(0.0, 0.2), 4, 0); const kk = b.solid[b.solid.length - 1].attributes.aKind, ph = 0.12 + (i / 9) * 0.8; for (let j = 0; j < kk.count; j++) kk.setZ(j, ph); yield;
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
      tag(b, m0, mouth.x, mouth.y, mouth.z, bz(x, 0, z) + 0.04, 1, i === 0 ? 0.03 * k : 0); yield;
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
  let dead = null;
  if (o.deadHead) { const C = yield* critterGen(o.deadHead, fp); yield; const g = critterGeo(C), z = Rm * rand(-0.15, 0.45), x = Rm * rand(-0.3, 0.3), yaw = rand(-0.8, 0.8); _m.compose(_v.set(x, hAt(x, z) * 0.72, z), _q.setFromEuler(new THREE.Euler(1.15, yaw, rand(0.5, 1.2) * (Math.random() < 0.5 ? 1 : -1), 'YXZ')), new V3(o.deadS, o.deadS, o.deadS)); g.applyMatrix4(_m); const c = g.attributes.color.array; for (let i = 0; i < c.length; i += 3) { c[i] *= 0.62; c[i + 1] *= 0.56; c[i + 2] *= 0.5; } tag({ solid: [g] }, 0, mouth.x, mouth.y, mouth.z, 0.12, 1, 0); dead = g; yield; }
  // --- the hull's own ribs, bared where the plates came away
  yield; m0 = b.solid.length;
  if (o.ribs) for (let i = 0; i < N(5); i++) { const z = -back * lerp(0.35, 1.5, i / 4), rr = Math.min(Rm * 0.85, back * 0.8) * rand(0.85, 1.05); b.torus(i & 1 ? 0xaeb4bc : 0x8a8f96, rr, 0.035 * k, 0, Hb * 0.3, z, 0, 0, rand(-0.12, 0.12), 9); if (i < 3) b.cyl(0x6a7078, 0.03 * k, 0.03 * k, Hb * 0.7, 5, rr * rand(-0.6, 0.6), Hb * 0.4, z, rand(-0.3, 0.3), 0, rand(-0.3, 0.3)); }
  tag(b, m0, 0, 0, 0, -1, 0, 0, true); yield;
  for (let q2 = 0; q2 < b.solid.length; q2++) { if (!b.solid[q2].attributes.aOrg) still(b.solid[q2]); if ((q2 & 15) === 15) yield; }
  yield;
  // --- what is still lit inside the split: seen through the tear and through every hole in the plating
  b.gball(INNARD, 1.5, Rm * 0.42, 1, 0, Hb * 0.5, -back, 1.15, 0.8, 1.15);
  b.gball(INNARD_HOT, 1.8, Rm * 0.2, 0, Rm * rand(-0.15, 0.15), Hb * 0.62, -back * 0.9, 1, 0.8, 1);
  for (let i = 0; i < 6; i++) { const x = Rm * rand(-0.55, 0.55), z = -back * rand(0.3, 0.72), y = Hb * rand(0.5, 1.0); b.gball(i % 3 === 0 ? INNARD_HOT : i % 3 === 1 ? INNARD : 0x9af04a, 1.6, Rm * rand(0.1, 0.18), 0, x, y, z, 1.1, 0.8, 1); if (i < 3) { const len = y * rand(0.4, 0.8); b.gcyl(INNARD, 1.3, 0.022 * k, 0.008 * k, len, 5, x + rand(-0.1, 0.1) * Rm, y - len * 0.5, z + Rm * 0.08); } }
  b.gball(0x6f9418, 1, Rm * 0.6, 0, Rm * rand(-0.2, 0.2), 0.07, -back * 0.3, 1.2, 0.02, 0.8); // and its light lying on the wet floor under it
  yield;
  const cb = new Builder(fp);
  if (o.crack) for (let i = -3; i <= 3; i++) { const d = i * back * 0.2 + rand(-0.05, 0.05) * Rm; cb.gball(i & 1 ? INNARD_HOT : INNARD, 1.7, Rm * rand(0.12, 0.19), 0, 0, Hb * rand(0.72, 1.0), d, 1, 0.75, 1); }
  return { solid: b.solid, glow: b.glow, crack: cb.glow, dead, hAt, mouth, bubbles, leaks };
}

// Cables. Each hangs from the hull under its own weight: down to the floor, along it, then up into the spill or off to a plug.
function ribbed(curve, seg, rad) {
  const g = new THREE.TubeGeometry(curve, seg, rad, 4, false), pos = g.attributes.position, ring = 5;
  for (let i = 1; i <= seg; i += 2) { curve.getPointAt(i / seg, _v); for (let j = 0; j < ring; j++) { const q = i * ring + j; pos.setXYZ(q, _v.x + (pos.getX(q) - _v.x) * 1.42, _v.y + (pos.getY(q) - _v.y) * 1.42, _v.z + (pos.getZ(q) - _v.z) * 1.42); } }
  return g;
}
// (a generator, like the spill: { solid[], glow[] (the beads of light on them), beads[], lows[] })
function* wireGen(list, k, gore = 2) {
  const b = new Builder(), gb = new Builder(), beads = [], lows = [];
  b.ao = 0.15;
  for (let wi = 0; wi < list.length; wi++) {
    const w = list[wi];
    const curve = new THREE.CatmullRomCurve3(w.pts, false, 'centripetal'), kind = wi % 3, rad = (kind === 0 ? 0.075 : kind === 1 ? 0.05 : 0.06) * Math.min(k, 1.35), col = WIRE_COLS[kind];
    b.flex(0.7, false); b._push(ribbed(curve, 14, rad), col, 0, 0, 0, 0, 0, 0, 0); yield; yield;
    const len = curve.getLength(), nb = Math.min(9, Math.max(3, Math.round(len / (0.34 * Math.min(k, 1.35))))), octBase = OCT_BASE || (OCT_BASE = new THREE.OctahedronGeometry(1, 0));
    for (let j = 1; j < nb; j++) { const p = curve.getPointAt(j / nb, _v), og = octBase.clone(); og.scale(rad * 1.6, rad * 1.6, rad * 1.6); b._push(og, kind === 1 ? 0x12383c : kind === 2 ? 0x3a3a14 : 0x4a1212, 0, p.x, p.y, p.z, 0, 0, 0); } // (eight faces: a collar on a cable is a couple of pixels)
    b.flex(0); yield;
    const a = w.pts[0], z = w.pts[w.pts.length - 1];
    b.cyl('M', rad * 1.9, rad * 1.9, rad * 2.4, 6, a.x, a.y, a.z, rand(-0.5, 0.5), 0, rand(-0.5, 0.5)); // the socket it tore out of
    if (gore >= 2) b._push(organ(rad * 2.2, 0, 0.35, 1, 0.8, 1), wi & 1 ? GORE_D : BILE, 0, a.x, a.y - rad, a.z, 0, 0, 0); // and what came out with it
    if (w.plug) { b.rbox('M', 0.2 * k, 0.13 * k, 0.24 * k, z.x, z.y + 0.04, z.z, 0.03, 0, rand(6.28), 0); b.box('K', 0.08 * k, 0.05 * k, 0.26 * k, z.x, z.y + 0.12, z.z, 0, rand(6.28), 0); }
    else if (gore >= 1) b._push(organ(rad * 2.4, 0, 0.35, 1.2, 0.6, 1.2), gore >= 2 ? BILE : 0x8a8672, 0, z.x, z.y, z.z, 0, 0, 0);
    yield;
    for (let j = 0; j < 4; j++) { const p = curve.getPointAt(0.08 + j * 0.24, _v); gb.gball(CHORUS, 1.6, rad * 1.3, 0, p.x, p.y + rad * 0.9, p.z); beads.push(j + wi * 0.22); }
    const lo = curve.getPointAt(0.35, new V3()); if (lo.y > 0.25) lows.push(lo);
    yield;
  }
  for (let i = 0; i < b.solid.length; i++) { still(b.solid[i]); if ((i & 15) === 15) yield; }
  return { solid: b.solid, glow: gb.glow, beads, lows };
}
// Where a remains' cables run, in the spill's own space (it runs along +z; the hull's middle is `back` behind it): most go
// from the hull down into the spill, a few crawl off across the floor to a plug. D: what is being dressed (see Remains._look).
function wireList(D) {
  const list = [], r = D.r, k = D.k, back = D.back, aR = D.aR;
  for (let i = 0; i < D.nW; i++) {
    const a = rand(-2.5, 2.5) * (i % 4 === 3 ? 1.25 : 0.8), ca = Math.sin(a), cb = Math.cos(a);
    const anchor = new V3(ca * aR * rand(0.75, 1.1), D.aY ? D.aY * rand(0.6, 1) : Math.min(1.0 + r * 0.45, Math.max(0.45, D.by + D.bodyH * rand(0.22, 0.58))), -back + cb * aR * rand(0.75, 1.1)); // low on the slumped hull: a cable from high up reads as a pole
    if (i % 3 === 2) { const d = r * rand(2.1, 3.2) + 0.6; list.push({ pts: hang(anchor, new V3(ca * d, 0.06 * k, -back + cb * d), k), plug: true }); }
    else { const u = rand(0.1, 1.9); list.push({ pts: hang(anchor, new V3(rand(-0.5, 0.5) * D.Rm, D.Hm * rand(0.2, 0.5) * (u < 1 ? 1 : 0.5), D.Rm * u + rand(-0.5, 0.5) * D.Rm), k) }); }
  }
  return list;
}
// Join geometries end to end: only the named attributes are kept. (Nothing is uploaded until the result is drawn.)
function concat(list, names) {
  let n = 0, indexed = false;
  for (const g of list) { n += g.attributes.position.count; if (g.index) indexed = true; }
  const out = new THREE.BufferGeometry();
  for (const k of names) { const sz = list[0].attributes[k].itemSize, arr = new Float32Array(n * sz); let o = 0; for (const g of list) { const a = g.attributes[k].array, m = g.attributes.position.count * sz; arr.set(a.length === m ? a : a.subarray(0, m), o); o += m; } out.setAttribute(k, new THREE.BufferAttribute(arr, sz)); }
  if (indexed) {
    let totalIdx = 0;
    for (const g of list) { ensureIndexed(g); totalIdx += g.index ? g.index.count : 0; }
    const idx = n > 65535 ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);
    let io = 0, vo = 0;
    for (const g of list) {
      const ia = g.index.array;
      for (let k = 0; k < ia.length; k++) idx[io + k] = ia[k] + vo;
      io += ia.length; vo += g.attributes.position.count;
    }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  return out;
}
const SOLID_ATTR = ['position', 'normal', 'color', 'aFx'], LIT_ATTR = ['position', 'color'], PILE_ATTR = ['position', 'normal', 'color', 'aFx', 'aOrg', 'aKind'];
// The connected pieces of a list of triangle soups, biggest first, to a budget of triangles: which to keep. (Worked
// out a geometry at a time, so it can be sliced.) Returns { keep: per geometry, a byte per
// triangle, n: triangles kept, total }.
function* bigPieces(list, minD, budget = 1e9) {
  const units = [], ids = [], keep = []; let total = 0, since = 0;
  for (let gi = 0; gi < list.length; gi++) {
    const g = list[gi], P = yield* piecesSteps(g), p = g.attributes.position.array, gIdx = g.index ? g.index.array : null, nt = ((gIdx ? gIdx.length : g.attributes.position.count) / 3) | 0, n = P ? P.n : 1, id = P ? P.id : null, bb = new Float32Array(n * 6), cnt = new Uint32Array(n);
    for (let i = 0; i < n; i++) { bb[i * 6] = bb[i * 6 + 1] = bb[i * 6 + 2] = 1e9; bb[i * 6 + 3] = bb[i * 6 + 4] = bb[i * 6 + 5] = -1e9; }
    for (let t = 0; t < nt; t++) {
      const q0 = id ? id[t] : 0, o = q0 * 6; cnt[q0]++;
      for (let k = 0; k < 3; k++) { const v3 = (gIdx ? gIdx[t * 3 + k] : t * 3 + k) * 3, x = p[v3], y = p[v3 + 1], z = p[v3 + 2]; if (x < bb[o]) bb[o] = x; if (y < bb[o + 1]) bb[o + 1] = y; if (z < bb[o + 2]) bb[o + 2] = z; if (x > bb[o + 3]) bb[o + 3] = x; if (y > bb[o + 4]) bb[o + 4] = y; if (z > bb[o + 5]) bb[o + 5] = z; }
    }
    for (let i = 0; i < n; i++) units.push([Math.hypot(bb[i * 6 + 3] - bb[i * 6], bb[i * 6 + 4] - bb[i * 6 + 1], bb[i * 6 + 5] - bb[i * 6 + 2]), gi, i, cnt[i]]);
    ids.push(id); keep.push(new Uint8Array(nt)); total += nt;
    if ((since += nt) > 200) { since = 0; yield; }
  }
  let kept = 0;
  if (units.length < 2) { for (const kq of keep) kq.fill(1); return { keep, n: total, total }; }
  const ok = units.filter((u) => u[0] >= minD).sort((a, b) => b[0] - a[0]), on = new Set();
  for (const u of ok) { if (kept && kept + u[3] > budget) continue; on.add(u[1] * 65536 + u[2]); kept += u[3]; }
  for (let gi = 0; gi < list.length; gi++) { const id = ids[gi], kq = keep[gi]; if (!id) { if (on.has(gi * 65536)) kq.fill(1); continue; } for (let t = 0; t < kq.length; t++) if (on.has(gi * 65536 + id[t])) kq[t] = 1; }
  return { keep, n: kept, total };
}
// A list of soups joined into one, keeping only its big pieces (limbs and heads of a husk).
function* keepBig(list, names, minD, budget) {
  const B = yield* bigPieces(list, minD, budget), out = new THREE.BufferGeometry();
  for (const k of names) {
    const itemSz = list[0].attributes[k].itemSize, sz = itemSz * 3, arr = new Float32Array(B.n * sz); let o = 0;
    for (let gi = 0; gi < list.length; gi++) {
      const g = list[gi], a = g.attributes[k].array, gIdx = g.index ? g.index.array : null, kq = B.keep[gi];
      if (gIdx) {
        for (let t = 0; t < kq.length; t++) if (kq[t]) {
          for (let c = 0; c < 3; c++) { const f = gIdx[t * 3 + c] * itemSz; for (let q = 0; q < itemSz; q++) arr[o++] = a[f + q]; }
        }
      } else {
        for (let t = 0; t < kq.length; t++) if (kq[t]) { for (let q = 0, f = t * sz; q < sz; q++) arr[o + q] = a[f + q]; o += sz; }
      }
    }
    out.setAttribute(k, new THREE.BufferAttribute(arr, itemSz)); yield;
  }
  return out;
}
// An index for one piece of a spill (a triangle soup with every attribute a spill carries): corners that are the same in
// every attribute become one vertex. Returns { n: vertices, map: corner -> vertex, first: vertex -> a corner it stands for }.
function dedupe(g) {
  const pa = g.attributes.position.array, nv = g.attributes.position.count, arrs = [], szs = [];
  for (const k of PILE_ATTR) { arrs.push(g.attributes[k].array); szs.push(g.attributes[k].itemSize); }
  let cap = 64; while (cap < nv * 2) cap <<= 1;
  const mask = cap - 1, head = new Int32Array(cap).fill(-1), next = new Int32Array(nv), map = new Uint32Array(nv), first = new Uint32Array(nv); let n = 0;
  for (let v = 0; v < nv; v++) {
    const h = (Math.imul(Math.round(pa[v * 3] * 4096) | 0, 73856093) ^ Math.imul(Math.round(pa[v * 3 + 1] * 4096) | 0, 19349663) ^ Math.imul(Math.round(pa[v * 3 + 2] * 4096) | 0, 83492791)) & mask;
    let e = head[h], hit = -1;
    for (; e >= 0 && hit < 0; e = next[e]) { let same = true; for (let a = 0; a < arrs.length && same; a++) { const A = arrs[a], sz = szs[a], p = e * sz, q = v * sz; for (let c = 0; c < sz; c++) if (A[p + c] !== A[q + c]) { same = false; break; } } if (same) hit = e; }
    if (hit >= 0) map[v] = map[hit]; else { map[v] = n; first[n++] = v; next[v] = head[h]; head[h] = v; }
  }
  return { n, map, first };
}
// One spill with its cables, ready to be shown any number of times. The solid part is ONE set of buffers laid out
// [crumbs and scraps][the big pieces][the cables], and four geometries look into it: everything that pours (full), what is
// kept once it has gone quiet (thin), the same with the cables lying in it (thinW), and the cables alone (wires). Going
// quiet is then a change of geometry on a mesh, with nothing built. D: what is being dressed; gnd: the floor under it, or
// none for level ground; deadHead: whose body lies in it (only when it is built for one remains).
function* pileGen(D, gnd, deadHead) {
  PHASE = 'spill';
  const sp = D.gore > 0 ? yield* spillGen({ key: D.key, mix: D.mix, fp: D.fp, Rm: D.Rm, H: D.Hm, Hb: D.Hb, back: D.back, gore: D.gore, q: D.q, gnd, deadHead, deadS: D.deadS, ribs: D.ribs, crack: D.ribs }) : null;
  PHASE = 'wires';
  const wl = wireList(D), wr = wl.length ? yield* wireGen(wl, D.k, D.gore) : null;
  const pile = sp ? sp.solid : [], wires = wr ? wr.solid : [];
  PHASE = 'pile';
  const B = yield* bigPieces(pile, 0.1 * Math.max(1, D.r), D.small ? 2000 : D.boss ? 10000 : 4400);
  if (B.total && !B.n) for (const kq of B.keep) kq.fill(1); // (nothing big in it at all: it stays as it is)
  const big = B.total && !B.n ? B.total : B.n, crumbs = B.total - big; let nw = 0; for (const g of wires) nw += (g.index ? g.index.count : g.attributes.position.count) / 3;
  /** @type {any} */
  const V = { D, geos: [], beadFree: [], crumbs, big, nw, hAt: sp && sp.hAt, mouth: sp && sp.mouth, bubbles: sp ? sp.bubbles : [], leaks: sp ? sp.leaks : [], lows: wr ? wr.lows : [], beads: wr ? wr.beads : [], lean: D.lean, own: false };
  const nt = crumbs + big + nw, attrs = {};
  if (nt) {
    // Each piece is given an index of its own first (a rounded piece shares most of its corners: the soup is four or five
    // times the size it need be, and this is held for as long as the mission runs), then they are laid end to end; the
    // order described above is the order of the INDEX, so a draw range still picks out crumbs, big pieces or cables.
    const all = pile.concat(wires), ix = []; let nv = 0, since = 0; PHASE = 'index';
    for (let gi = 0; gi < all.length; gi++) { const m = dedupe(all[gi]); ix.push(m); nv += m.n; if ((since += all[gi].attributes.position.count) > 220) { since = 0; yield; } }
    const index = new (nv > 65535 ? Uint32Array : Uint16Array)(nt * 3); let oc = 0, ob = crumbs * 3, base = 0;
    for (let gi = 0; gi < all.length; gi++) {
      const ia = ix[gi].map, gIdx = all[gi].index ? all[gi].index.array : null, kq = gi < pile.length ? B.keep[gi] : null;
      const tn = ((gIdx ? gIdx.length : ia.length) / 3) | 0;
      for (let t = 0; t < tn; t++) {
        const f = t * 3;
        const a = gIdx ? ia[gIdx[f]] : ia[f], b = gIdx ? ia[gIdx[f + 1]] : ia[f + 1], c = gIdx ? ia[gIdx[f + 2]] : ia[f + 2];
        if (!kq || kq[t]) { index[ob] = a + base; index[ob + 1] = b + base; index[ob + 2] = c + base; ob += 3; }
        else { index[oc] = a + base; index[oc + 1] = b + base; index[oc + 2] = c + base; oc += 3; }
      }
      base += ix[gi].n; if ((since += tn * 3) > 400) { since = 0; yield; }
    }
    yield; since = 0;
    for (const k of PILE_ATTR) {
      const sz = all[0].attributes[k].itemSize, arr = new Float32Array(nv * sz); let o = 0;
      for (let gi = 0; gi < all.length; gi++) { const a = all[gi].attributes[k].array, m = ix[gi], fr = m.first; for (let j = 0; j < m.n; j++, o += sz) { const f = fr[j] * sz; for (let q = 0; q < sz; q++) arr[o + q] = a[f + q]; } if ((since += m.n * sz) > 1000) { since = 0; yield; } }
      attrs[k] = new THREE.BufferAttribute(arr, sz); yield;
    }
    const indexAttr = new THREE.BufferAttribute(index, 1); V.nv = nv;
    const view = (from, n) => { const g = new THREE.BufferGeometry(); g.setIndex(indexAttr); for (const k of PILE_ATTR) g.setAttribute(k, attrs[k]); g.setDrawRange(from * 3, n * 3); V.geos.push(g); return g; };
    if (crumbs + big) { V.gFull = view(0, crumbs + big); V.gThin = view(crumbs, big); V.gThinW = view(crumbs, big + nw); V.gFull.computeBoundingSphere(); for (const g of [V.gThin, V.gThinW]) g.boundingSphere = V.gFull.boundingSphere.clone(); }
    if (nw) { V.gWires = view(crumbs + big, nw); V.gWires.boundingSphere = V.gFull ? V.gFull.boundingSphere.clone() : new THREE.Sphere(new V3(0, 0.5, 0), D.r * 4 + 2); }
    yield;
  }
  const lit = (list) => { if (!list || !list.length) return null; const g = concat(list, LIT_ATTR); g.computeBoundingSphere(); V.geos.push(g); return g; };
  if (sp) { V.gGlow = lit(sp.glow); yield; V.gCrack = lit(sp.crack); if (sp.dead) { V.gDead = sp.dead; sp.dead.computeBoundingSphere(); V.geos.push(sp.dead); } yield; }
  if (wr && wr.glow.length) { const g = lit(wr.glow); if (g) { V.gBead = g; V.bead0 = g.attributes.color.array.slice(); } }
  return V;
}
// The beads of light on a remains' cables are dimmed one by one, so each remains needs colours of its own: the places are shared.
function takeBead(V) {
  let g = V.beadFree.pop();
  if (!g) { g = new THREE.BufferGeometry(); if (V.gBead.index) g.setIndex(V.gBead.index); g.setAttribute('position', V.gBead.attributes.position); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(V.bead0.length), 3)); g.boundingSphere = V.gBead.boundingSphere.clone(); V.geos.push(g); }
  g.attributes.color.array.set(V.bead0); g.attributes.color.needsUpdate = true;
  return g;
}
const scrapPile = (V) => { for (const g of V.geos) g.dispose(); V.geos.length = 0; V.beadFree.length = 0; };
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
// (a generator: body, then head)
function* critterGen(headKey, fp0) {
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
  yield;
  const body = b.build(mat, { shadow: false }).userData.solid;
  yield;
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
  yield;
  const head = h.build(mat, { shadow: false }).userData.solid;
  const g = new THREE.Group(), hg = new THREE.Group(); hg.position.set(0, 0.6 + neck, 0.03); hg.add(head); g.add(body, hg); g.rotation.order = 'YXZ';
  body.geometry.computeBoundingSphere(); head.geometry.computeBoundingSphere();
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
// A copy of a geometry, as a triangle soup, moved by `mat` (into the space of the part of the husk it will belong to).
// Solid parts lose their smallest triangles (rivets, studs): a husk has none left to show.
function grab(src, mat, glow, minA = 0) {
  const a = src.attributes;
  if (!a.position || !a.color || (!glow && (!a.normal || !a.aFx))) return null;
  let g = src.index ? src.toNonIndexed() : src.clone();
  for (const k of Object.keys(g.attributes)) if (glow ? k !== 'position' && k !== 'color' : !SOLID_ATTR.includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {}; g.groups.length = 0;
  _m.copy(mat);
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
// ---- the hull, rebuilt as plate ----
// A frame's body is hundreds of overlapping pieces; torn into sectors it is a heap of fragments with their insides showing,
// and at fight distance that is a dark clutter. What a husk keeps of the body is its outline: the body is measured (how far
// out it reaches at each height, each way round, and what colour it is there) and one skin of plate is made to that measure,
// in NS side plates and two roof plates that fit each other along crooked seams until they part. Each plate is thick, ribbed
// on the inside, and bare bright metal along the edges it tore on. Inside stand a few ribs and what is still lit.
const N_ANG = 32, RING_F = [0, 0.16, 0.32, 0.46, 0.6, 0.8, 0.94], COL_F = [0, 0.16, 0.5, 0.84];
const TORN = new THREE.Color(0xffe9c4), CHAR = new THREE.Color(0x2c1512), RIBC = new THREE.Color(0x8a7a66), BONE = new THREE.Color(0xa89880), BONE_D = new THREE.Color(0x6a5c50);
const C_INN = new THREE.Color(INNARD), C_GRN = new THREE.Color(0x7ce83a), C_RIM = new THREE.Color(CHORUS), C_DIM = new THREE.Color(0x4a5a18);
// The toon ramp works on the square root of the light and the war layer's lamps are strong, so anything but a very dark
// surface comes out a pale mid grey, which is what washed husks out. A plate husk's material is turned down to this, so
// the frame's own pieces go as dark as its plate without touching their colours.
const HUSK_DARK = 0.2;
function soup(glow) {
  const P = [], Nn = [], C = [], F = [];
  const tri = (a, b, c, col, cls, out, k = 1) => {
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
    if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
    if (!glow && cls === 288) k *= 1 / HUSK_DARK; // bare metal, ribs and scorch are painted at their own value: the husk's material is turned right down (see huskMatFrom)
    for (const v of [a, b, c]) { P.push(v[0], v[1], v[2]); C.push(col.r * k, col.g * k, col.b * k); if (!glow) { Nn.push(nx, ny, nz); F.push(v[3] !== undefined ? v[3] : v[0] + v[2], v[1], cls, 0); } }
  };
  return {
    tri, quad(a, b, c, d, col, cls, out, k) { tri(a, b, c, col, cls, out, k); tri(a, c, d, col, cls, out, k); }, n: () => P.length / 9,
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); if (!glow) { g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Nn), 3)); g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(F), 4)); } return g; },
  };
}
// The measuring is done once for a kind of frame at each stage of damage (hullMeasure: a generator, it yields between the
// body's pieces); plates are then cut to that measure as many times as wanted (hullPlates), each set differently seamed.
// geos: the body's solid geometry standing upright, its side-to-side along x. (ax, az): its axis.
function* hullMeasure(geos, ax, az, yLo, yHi, r, pal) {
  const NR = RING_F.length, TAU = Math.PI * 2; let n = 0; for (const g of geos) n += g.attributes.position.count;
  // its top is where its bulk ends: a pole or an aerial is not hull
  const hist = new Uint32Array(24), span = yHi - yLo || 1;
  let since = 0;
  for (const g of geos) { const p = g.attributes.position.array; for (let i = 1; i < p.length; i += 3) { hist[Math.min(23, Math.max(0, Math.floor(((p[i] - yLo) / span) * 24)))]++; if ((since += 3) > 6000) { since = 0; yield; } } }
  let acc = 0, top = 23; for (; top > 5; top--) { acc += hist[top]; if (acc > n * 0.02) break; }
  const H = Math.max(0.3, ((top + 1) / 24) * span);
  const knownPal = !!(pal && pal.A !== undefined && pal.B !== undefined);
  const rad = new Float32Array(NR * N_ANG), hue = knownPal ? null : new Float32Array(4096 * 4), avg = [0, 0, 0], alt = [0, 0, 0];
  since = 0;
  for (const g of geos) {
    const p = g.attributes.position.array, c = g.attributes.color.array;
    for (let i = 0; i < p.length; i += 3) {
      if ((since += 3) > 1500) { since = 0; yield; }
      const f = (p[i + 1] - yLo) / H; if (f > 1.03) continue;
      let j = 0; while (j < NR - 1 && f > (RING_F[j] + RING_F[j + 1]) / 2) j++;
      const dx = p[i] - ax, dz = p[i + 2] - az, rr = Math.hypot(dx, dz), k = ((Math.floor(((Math.atan2(dx, dz) + Math.PI) / TAU) * N_ANG) % N_ANG) + N_ANG) % N_ANG, q = j * N_ANG + k;
      if (rr > rad[q]) rad[q] = rr;
      if (hue && i % 9 === 0) { const h = (Math.min(15, (Math.sqrt(c[i]) * 15.99) | 0) << 8) | (Math.min(15, (Math.sqrt(c[i + 1]) * 15.99) | 0) << 4) | Math.min(15, (Math.sqrt(c[i + 2]) * 15.99) | 0); hue[h * 4] += c[i]; hue[h * 4 + 1] += c[i + 1]; hue[h * 4 + 2] += c[i + 2]; hue[h * 4 + 3]++; }
    }
  }
  // what colour it is: the paint most of it wears, and the next most common that is not a shade of the same (one plate in six is that)
  if (knownPal) { const t = new THREE.Color(pal.A); avg[0] = t.r; avg[1] = t.g; avg[2] = t.b; t.set(pal.B); alt[0] = t.r; alt[1] = t.g; alt[2] = t.b; } // a held frame's paint is known: drab, and its unit colour gone to rust
  else if (hue) { let b0 = -1, b1 = -1; for (let h = 0; h < 4096; h++) if (hue[h * 4 + 3] > (b0 < 0 ? 0 : hue[b0 * 4 + 3])) b0 = h;
    if (b0 >= 0) { const n0 = hue[b0 * 4 + 3]; avg[0] = hue[b0 * 4] / n0; avg[1] = hue[b0 * 4 + 1] / n0; avg[2] = hue[b0 * 4 + 2] / n0; for (let h = 0; h < 4096; h++) { if (!hue[h * 4 + 3] || Math.abs((h >> 8) - (b0 >> 8)) + Math.abs(((h >> 4) & 15) - ((b0 >> 4) & 15)) + Math.abs((h & 15) - (b0 & 15)) < 4) continue; if (b1 < 0 || hue[h * 4 + 3] > hue[b1 * 4 + 3]) b1 = h; } }
    else avg[0] = avg[1] = avg[2] = 0.2;
    if (b1 >= 0) { const n1 = hue[b1 * 4 + 3]; alt[0] = hue[b1 * 4] / n1; alt[1] = hue[b1 * 4 + 1] / n1; alt[2] = hue[b1 * 4 + 2] / n1; } else { alt[0] = avg[0] * 0.6; alt[1] = avg[1] * 0.6; alt[2] = avg[2] * 0.6; } }
  { const l0 = Math.max(avg[0], avg[1], avg[2], 1e-3), k0 = 0.34 / l0, l1 = Math.max(alt[0], alt[1], alt[2], 1e-3), k1 = 0.5 / l1; for (let q = 0; q < 3; q++) { avg[q] *= k0; alt[q] *= k1; } } // a husk's plate is dark, whatever it was painted
  // each ring: fill the gaps, rein in what sticks out (a barrel, a rack), round it off, and close the top
  const med = []; let Rb = 0;
  for (let j = 0; j < NR; j++) { const row = Array.from(rad.subarray(j * N_ANG, (j + 1) * N_ANG)).filter((v) => v > 0).sort((a, b) => a - b); med.push(row.length > 3 ? row[row.length >> 1] : 0); }
  for (let j = 0; j < NR; j++) { if (!med[j]) med[j] = j ? med[j - 1] * 0.75 : r * 0.5; if (j > 4) med[j] = Math.min(med[j], med[j - 1] * (j === 5 ? 0.9 : 0.72)); if (j <= 4 && med[j] > Rb) Rb = med[j]; }
  for (let j = 0; j < NR; j++) {
    const o = j * N_ANG, row = new Float32Array(N_ANG);
    for (let k = 0; k < N_ANG; k++) row[k] = Math.max(med[j] * 0.74, Math.min(med[j] * 1.2, rad[o + k] || med[j]));
    for (let k = 0; k < N_ANG; k++) rad[o + k] = 0.25 * row[(k + N_ANG - 1) % N_ANG] + 0.5 * row[k] + 0.25 * row[(k + 1) % N_ANG];
  }
  return { rad, avg, alt, H, Rb };
}
// One set of plates cut to a measure M, round the origin: NS round the sides and two over the top, split along z (so either
// side of x). rot: where round the hull the first seam falls. Its ribs arch across +z (the way it will spill) and are turned
// to the spill when they are used.
// (a generator: it yields between plates)
const AX_X = new V3(1, 0, 0), PLAN_Z = { sx: 0, sz: 1 };
function* hullPlates(M, NS, rot) {
  const { rad, avg, alt, H, Rb } = M, ax = 0, az = 0, yLo = 0, s = AX_X, plan = PLAN_Z, NR = RING_F.length, TAU = Math.PI * 2;
  const R =(th, j) => { const u = ((th + Math.PI) / TAU) * N_ANG - 0.5, k0 = Math.floor(u), t = u - k0, a = rad[j * N_ANG + (((k0 % N_ANG) + N_ANG) % N_ANG)], b = rad[j * N_ANG + ((((k0 + 1) % N_ANG) + N_ANG) % N_ANG)]; return a + (b - a) * t; };
  const swap = []; for (let i = 0; i < NS + 2; i++) swap.push(Math.random() < 0.17);
  const cOf = (pl, j, out) => { const c = swap[pl] ? alt : avg, k = (j & 1 ? 0.78 : 1) * rand(0.94, 1.06); return out.setRGB(c[0] * k, c[1] * k, c[2] * k); }; // banded: every other course a shade down
  // the grid the plates are cut from: 4 columns to a side plate; a seam's column is crooked and stands proud, the same for both plates that share it
  const NG = NS * COL_F.length, tk = Math.max(0.03, Rb * 0.075), th = [], seam = [];
  for (let i = 0; i < NS; i++) { const sj = []; for (let j = 0; j < NR; j++) sj.push([(j & 1 ? 1 : -1) * rand(0.03, 0.1), 1 + rand(0.0, 0.07)]); seam.push(sj); for (const f of COL_F) th.push(-rot + ((i + f) / NS) * TAU); }
  const topJ = []; for (let G = 0; G < NG; G++) topJ.push((G & 1 ? 1 : -1) * rand(0.015, 0.05) * H);
  const pt = (G, j, inset = 0, dy = 0) => { G = ((G % NG) + NG) % NG; const sm = G % COL_F.length === 0 ? seam[G / COL_F.length][j] : null, a = th[G] + (sm ? sm[0] : 0), rr = Math.max(0.02, R(th[G], j) * (sm ? sm[1] : 1) - inset), y = yLo + RING_F[j] * H + (j === 4 ? topJ[G] : 0) + dy; return [ax + Math.sin(a) * rr, y, az + Math.cos(a) * rr, a * Rb]; };
  const outOf = (G) => { const a = th[((G % NG) + NG) % NG] + 0.01; return [Math.sin(a), 0.15, Math.cos(a)]; }, inOf = (G) => { const o = outOf(G); return [-o[0], -o[1], -o[2]]; };
  const tint = new THREE.Color(), /** @type {Array<[THREE.BufferGeometry | null, THREE.BufferGeometry | null]>} */ parts = [];
  for (let i = 0; i < NS; i++) {
    const S = soup(false), L = soup(true), G0 = i * COL_F.length;
    for (let c = 0; c < COL_F.length; c++) {
      const G = G0 + c, edge = c === 0 || c === COL_F.length - 1, out = outOf(G), inn = inOf(G);
      for (let j = 0; j < 4; j++) {
        cOf(i, j, tint); if (edge) tint.lerp(TORN, 0.7); // bare metal where it tore
        S.quad(pt(G, j), pt(G + 1, j), pt(G + 1, j + 1), pt(G, j + 1), tint, 32, out, edge ? 0.55 / HUSK_DARK : 1);
        // inside: a panel, then a rib standing off it
        const h = (RING_F[j + 1] - RING_F[j]) * H, d = tk * 1.3, e0 = 0, yb = -h * 0.3;
        const A0 = pt(G, j, tk), A1 = pt(G + 1, j, tk), B0 = pt(G, j + 1, tk, yb), B1 = pt(G + 1, j + 1, tk, yb), C0 = pt(G, j + 1, tk + d, yb), C1 = pt(G + 1, j + 1, tk + d, yb), D0 = pt(G, j + 1, tk + d, e0), D1 = pt(G + 1, j + 1, tk + d, e0), E0 = pt(G, j + 1, tk), E1 = pt(G + 1, j + 1, tk);
        if (edge) S.quad(A0, A1, B1, B0, CHAR, 288, inn, 1.6); else { const h1 = Math.random(); L.quad(A0, A1, B1, B0, h1 < 0.5 ? C_INN : h1 < 0.75 ? C_GRN : h1 < 0.85 ? C_RIM : C_DIM, 0, null, h1 < 0.85 ? rand(3.6, 5.4) : 1.5); } // between the ribs it is still lit
        S.quad(B0, B1, C1, C0, RIBC, 288, [0, -1, 0], 0.35); S.quad(C0, C1, D1, D0, edge ? TORN : RIBC, 288, inn); S.quad(D0, D1, E1, E0, RIBC, 288, [0, 1, 0], 0.5);
      }
      // the thickness of the plate along its top and bottom
      S.quad(pt(G, 4), pt(G + 1, 4), pt(G + 1, 4, tk), pt(G, 4, tk), TORN, 288, [0, 1, 0]); S.quad(pt(G, 0), pt(G + 1, 0), pt(G + 1, 0, tk), pt(G, 0, tk), TORN, 288, [0, -1, 0], 0.7);
    }
    for (let j = 0; j < 4; j++) for (const G of [G0, G0 + COL_F.length]) S.quad(pt(G, j), pt(G, j + 1), pt(G, j + 1, tk), pt(G, j, tk), TORN, 288, null); // and down the seams
    parts.push([S.geo(), L.geo()]); yield;
  }
  // the roof: two halves either side of the spine
  const apex = [ax, yLo + H, az, 0], apexIn = [ax, yLo + H - tk, az, 0], side = (G) => { const a = (th[G] + (G + 1 < NG ? th[G + 1] : th[0] + TAU)) / 2; return Math.sin(a) * s.x + Math.cos(a) * s.z >= 0 ? 1 : 0; };
  for (let hf = 0; hf < 2; hf++) {
    const S = soup(false), L = soup(true);
    for (let G = 0; G < NG; G++) {
      if (side(G) !== hf) continue;
      const out = [outOf(G)[0] * 0.5, 1, outOf(G)[2] * 0.5], inn = [-out[0], -1, -out[2]], split = side((G + 1) % NG) !== hf || side((G + NG - 1) % NG) !== hf;
      for (let j = 4; j < 6; j++) {
        cOf(NS + hf, j, tint); if (split) tint.lerp(TORN, 0.7);
        S.quad(pt(G, j), pt(G + 1, j), pt(G + 1, j + 1), pt(G, j + 1), tint, 32, out, split ? 0.55 / HUSK_DARK : 1);
        if (j === 4 && !split && G % COL_F.length !== 0) { const h1 = Math.random(); L.quad(pt(G, j, tk), pt(G + 1, j, tk), pt(G + 1, j + 1, tk), pt(G, j + 1, tk), h1 < 0.55 ? C_INN : h1 < 0.8 ? C_GRN : C_DIM, 0, null, h1 < 0.8 ? rand(3.6, 5.4) : 1.5); }
        else S.quad(pt(G, j, tk), pt(G + 1, j, tk), pt(G + 1, j + 1, tk), pt(G, j + 1, tk), j & 1 ? RIBC : CHAR, 288, inn, split ? 1.6 : 1);
      }
      cOf(NS + hf, 6, tint); if (split) tint.lerp(TORN, 0.7);
      S.tri(pt(G, 6), pt(G + 1, 6), apex, tint, 32, out, split ? 0.55 / HUSK_DARK : 1); S.tri(pt(G, 6, tk), pt(G + 1, 6, tk), apexIn, CHAR, 288, inn, split ? 1.6 : 1);
      S.quad(pt(G, 4), pt(G + 1, 4), pt(G + 1, 4, tk), pt(G, 4, tk), TORN, 288, [0, -1, 0]);
      for (const [Ge, on] of [[G, side((G + NG - 1) % NG) !== hf], [G + 1, side((G + 1) % NG) !== hf]]) if (on) { for (let j = 4; j < 6; j++) S.quad(pt(Ge, j), pt(Ge, j + 1), pt(Ge, j + 1, tk), pt(Ge, j, tk), TORN, 288, null); S.tri(pt(Ge, 6), apex, pt(Ge, 6, tk), TORN, 288, null); }
    }
    parts.push([S.geo(), L.n() ? L.geo() : null]); yield;
  }
  // what stands inside when the plates have gone: ribs arching across the way it spills, and the light of what it was run on
  const ribs = soup(false), glow = soup(true), qx = -plan.sz, qz = plan.sx, w = Math.max(0.035, Rb * 0.07);
  for (let k = 0; k < 3; k++) {
    const off = (k - 1) * Rb * 0.5, Ra = Math.sqrt(Math.max(0.1, 1 - ((k - 1) * 0.5) ** 2)) * Rb * 0.8, Ha = H * (k === 1 ? 0.74 : 0.62), NSEG = 7, ring = [];
    for (let q = 0; q <= NSEG; q++) { const u = (q / NSEG) * Math.PI, cx = ax + plan.sx * off + qx * Math.cos(u) * Ra, cz = az + plan.sz * off + qz * Math.cos(u) * Ra, cy = yLo + Math.sin(u) * Ha, ox = qx * Math.cos(u), oy = Math.sin(u) * 0.9, oz = qz * Math.cos(u); ring.push([[cx - plan.sx * w - ox * w, cy - oy * w, cz - plan.sz * w - oz * w], [cx + plan.sx * w - ox * w, cy - oy * w, cz + plan.sz * w - oz * w], [cx + plan.sx * w + ox * w, cy + oy * w, cz + plan.sz * w + oz * w], [cx - plan.sx * w + ox * w, cy + oy * w, cz - plan.sz * w + oz * w]]); }
    for (let q = 0; q < NSEG; q++) for (let e = 0; e < 4; e++) ribs.quad(ring[q][e], ring[q][(e + 1) % 4], ring[q + 1][(e + 1) % 4], ring[q + 1][e], q & 1 ? BONE_D : BONE, 288, null, e === 2 ? 1.15 : 1);
  }
  { const NC = 9, Rg = Rb * 0.55, Hg = H * 0.3, c0 = [ax, yLo + Hg, az], mid = [], low = [];
    for (let k = 0; k < NC; k++) { const a = (k / NC) * TAU, wob = rand(0.85, 1.12); mid.push([ax + Math.sin(a) * Rg * 0.62 * wob, yLo + Hg * 0.78 * wob, az + Math.cos(a) * Rg * 0.62 * wob]); low.push([ax + Math.sin(a) * Rg * wob, yLo + 0.02, az + Math.cos(a) * Rg * wob]); }
    for (let k = 0; k < NC; k++) { const k1 = (k + 1) % NC; glow.tri(c0, mid[k], mid[k1], C_INN, 0, null, 2.6); glow.quad(mid[k], low[k], low[k1], mid[k1], k & 1 ? C_GRN : C_INN, 0, null, k & 1 ? 2.0 : 1.5); } }
  const out = { parts, ribs: ribs.geo(), glow: glow.geo(), H, Rb, rot };
  for (const p of parts) for (let i = 0; i < 2; i++) { const g = p[i]; if (g && !g.attributes.position.count) p[i] = null; else if (g) g.computeBoundingSphere(); }
  out.ribs.computeBoundingSphere(); out.glow.computeBoundingSphere();
  return out;
}

const shown = (o, root) => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; }; // the root itself may be hidden (smog, culling): what is left behind still shows
const isGlow = (m) => m && m.isMeshBasicMaterial && m.vertexColors && !m.transparent;
// A matrix with any scale taken out of it: where a part of a frame is and which way it faces, nothing else.
const rigid = (m, out) => { m.decompose(_p3, _q, _s3); return out.compose(_p3, _q, _one); };

// ---- templates ----
// Read a frame for a template: every mesh it shows, which part of the husk it belongs to, and where it sits in that part's
// own space (legs and anything loose: the frame; each arm: its shoulder; the head: its neck; the body: upright at the
// torso, side-to-side along x). Nothing is copied here and the frame is not touched; the geometry is worked through later.
// Wear dressing that a frame shows only once it is damaged is noted with the stage it comes in at.
const LIMBS = ['legs', 'arm0', 'arm1', 'head'];
function readMech(e) {
  const mech = e.mech, root = mech.root; root.updateMatrixWorld(true);
  const a0 = mech.arms && mech.arms[0] && mech.arms[0].pivot, a1 = mech.arms && mech.arms[1] && mech.arms[1].pivot, hd = mech.head && mech.head.group, shared = mech.blob && mech.blob.geometry, wear = mech.wear || [];
  const te = mech.torso.matrixWorld.elements, s = new V3(te[0], 0, te[2]); if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize();
  const inv = { legs: rigid(root.matrixWorld, new THREE.Matrix4()).invert(), arm0: a0 ? rigid(a0.matrixWorld, new THREE.Matrix4()).invert() : null, arm1: a1 ? rigid(a1.matrixWorld, new THREE.Matrix4()).invert() : null, head: hd ? rigid(hd.matrixWorld, new THREE.Matrix4()).invert() : null, body: /** @type {THREE.Matrix4 | null} */ (null) };
  inv.body = new THREE.Matrix4().makeBasis(s, _v.set(0, 1, 0), new V3(-s.z, 0, s.x)).setPosition(te[12], te[13], te[14]).invert();
  const parts = []; let probe = null;
  root.traverse((/** @type {any} */ o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry || o.geometry === shared) return;
    const glow = o.material !== mech.mat; if (glow && !isGlow(o.material)) return;
    let kind = 'legs', need = 0, k0 = null;
    for (let p = o; p && p !== root; p = p.parent) {
      if (p === wear[0]) need = Math.max(need, 1); else if (p === wear[1]) need = Math.max(need, 2); else if (!p.visible) return;
      if (!k0) { if (p === a0) k0 = 'arm0'; else if (p === a1) k0 = 'arm1'; else if (p === hd) k0 = 'head'; else if (p === mech.torso) k0 = 'body'; }
    }
    if (k0) kind = k0;
    if (kind === 'body' && glow) return; // the body is only measured: its plates are made new (hullPlates)
    parts.push({ g: o.geometry, kind, glow, need, rel: new THREE.Matrix4().multiplyMatrices(/** @type {THREE.Matrix4} */ (inv[kind]), o.matrixWorld) });
    if (!glow && !probe) probe = o.geometry;
  });
  return { mech, parts, probe, torsoY: te[13] - root.position.y, /** @type {any} */ e: null };
}
// One stage of damage of a frame's husk parts (n: 0 whole .. 3). A generator; returns { limbs: { legs, arm0, arm1, head: [solid, lit] }, shells[], bp }.
function* stageGen(C, n, r, pal) {
  const K = { legs: [[], []], arm0: [[], []], arm1: [[], []], head: [[], []] }, body = [], minA = 0.0017 * r * r; let since = 0;
  for (const p of C.parts) {
    if (p.need > n) continue; PHASE = 'grab';
    if (since > 0 && (n > 0 || p.g.attributes.position.count > 240)) { since = 0; yield; }
    const cut = n ? stripCopy(C.mech, p.g, n, !p.glow) : null;
    if (cut) { since = 0; yield; }
    const g = grab(cut || p.g, p.rel, p.kind === 'body' ? false : p.glow, p.kind === 'body' ? 0 : minA);
    if (cut) cut.dispose();
    if (g && g.attributes.position.count) (p.kind === 'body' ? body : K[p.kind][p.glow ? 1 : 0]).push(g);
    if ((since += p.g.attributes.position.count) > 180) { since = 0; yield; }
  }
  // limbs and head keep only their biggest pieces, to a budget: trim, studs and fittings are gone, and so is most of the clutter
  const limbs = {};
  for (const k of LIMBS) {
    PHASE = 'limb';
    let solid = K[k][0].length ? yield* keepBig(K[k][0], SOLID_ATTR, r * 0.3, k === 'legs' ? 900 : k === 'head' ? 460 : 400) : null, lit = K[k][1].length ? concat(K[k][1], LIT_ATTR) : null;
    if (solid && !solid.attributes.position.count) solid = null;
    if (solid) solid.computeBoundingSphere(); if (lit) lit.computeBoundingSphere();
    limbs[k] = [solid, lit]; yield;
  }
  // the body's footing, and plates to its measure
  PHASE = 'measure'; _box.makeEmpty(); for (const g of body) { g.computeBoundingBox(); if (g.boundingBox) _box.union(g.boundingBox); }
  if (_box.isEmpty()) _box.set(new V3(-r * 0.6, -r * 0.5, -r * 0.6), new V3(r * 0.6, r * 0.5, r * 0.6));
  const bp = new V3((_box.min.x + _box.max.x) / 2, _box.min.y, (_box.min.z + _box.max.z) / 2), yHi = _box.max.y;
  const M = yield* hullMeasure(body, bp.x, bp.z, bp.y, yHi, r, pal), shells = [];
  for (let v = 0; v < SHELLS; v++) { yield; PHASE = 'plates'; shells.push(yield* hullPlates(M, 6, rand(6.28))); }
  return { limbs, shells, bp };
}
// A small machine or a set piece, read the same way: its meshes as they stand, in a space of their own. `frame` turns the
// world into that space (a small machine is read squared up, so the template can be turned to face any way).
function readSimple(root, mat, frame) {
  const parts = [];
  root.traverse((/** @type {any} */ m) => { if (!m.isMesh || !m.geometry || !shown(m, root)) return; const glow = m.material !== mat; if (glow && !isGlow(m.material)) return; parts.push({ g: m.geometry, glow, rel: new THREE.Matrix4().multiplyMatrices(frame, m.matrixWorld) }); });
  return parts;
}
// Its husk parts: two halves split along its facing (x), or, for a tall thing, three sections up its height. A generator;
// returns { parts: [[solid, lit], ...], bp, bodyH, wide, tall }.
function* simpleGen(parts0, r, boss, tallOpt) {
  /** @type {[THREE.BufferGeometry[], THREE.BufferGeometry[]]} */ const geos = [[], []]; let since = 0; PHASE = 'simple';
  for (const p of parts0) { const g = grab(p.g, p.rel, p.glow, boss ? 0.002 * r : 0); if (g && g.attributes.position.count) geos[p.glow ? 1 : 0].push(g); if ((since += p.g.attributes.position.count) > 1200) { since = 0; yield; } }
  _box.makeEmpty(); for (const q of geos[0]) { q.computeBoundingBox(); if (q.boundingBox) _box.union(q.boundingBox); }
  if (_box.isEmpty()) _box.set(new V3(-r, 0, -r), new V3(r, r, r));
  const bp = new V3((_box.min.x + _box.max.x) / 2, _box.min.y, (_box.min.z + _box.max.z) / 2), bodyH = Math.max(0.3, _box.max.y - _box.min.y), wide = Math.max(_box.max.x - _box.min.x, _box.max.z - _box.min.z);
  const tall = tallOpt ?? bodyH > wide * 1.5, NB = tall ? 3 : 2, /** @type {Array<[THREE.BufferGeometry[], THREE.BufferGeometry[]]>} */ lists = []; for (let i = 0; i < NB; i++) lists.push([[], []]);
  const cut = (py) => Math.max(0, Math.min(NB - 1, Math.floor(((py - bp.y) / bodyH) * NB)));
  for (const q of geos[0]) { (tall ? tear(q, NB, (px, py) => cut(py)) : tear(q, 2, (px) => (px - bp.x >= 0 ? 1 : 0))).forEach((g, i) => { if (g.attributes.position.count) lists[i][0].push(g); }); if ((since += q.attributes.position.count) > 1200) { since = 0; yield; } }
  for (const q of geos[1]) { q.computeBoundingBox(); const c = q.boundingBox ? q.boundingBox.getCenter(_v) : _v.set(0, 0, 0); lists[tall ? cut(c.y) : c.x - bp.x >= 0 ? 1 : 0][1].push(q); }
  const parts = [];
  for (const L of lists) { const solid = L[0].length ? concat(L[0], SOLID_ATTR) : null, lit = L[1].length ? concat(L[1], LIT_ATTR) : null; if (solid) solid.computeBoundingSphere(); if (lit) lit.computeBoundingSphere(); parts.push([solid, lit]); yield; }
  return { parts, bp, bodyH, wide, tall };
}
const scrapStage = (S) => { if (!S) return; if (S.limbs) for (const k in S.limbs) for (const g of S.limbs[k]) if (g) g.dispose(); if (S.shells) for (const sh of S.shells) { for (const p of sh.parts) for (const g of p) if (g) g.dispose(); sh.ribs.dispose(); sh.glow.dispose(); } if (S.parts) for (const p of S.parts) for (const g of p) if (g) g.dispose(); };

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
  } catch (e) { report('remains:sound', e); /* sound is never worth a crash */ }
}

let ID = 1;

export class Remains {
  constructor(game) {
    this.g = game; this.list = []; this.made = 0; this.pilots = []; this.found = 0; this._sat = 0;
    this.max = Math.max(4, Math.round(+TUNE.remainsMax || 20)); // how many lie on the field at once (core/tune.js): past that the oldest sinks away, out of sight first
    this.tpls = new Map(); this.jobs = []; this.queue = []; this.frame = 0; this._raised = 0; this._raiseMs = 0; this._settled = -1; this.gone = false; this._surv = []; this._survF = -1; this.stat = { shared: 0, built: 0, waited: 0, late: 0, ms: 0, steps: 0, step: 0, stepAt: '', slow: /** @type {string[]} */ ([]) }; // spills shared / built for one remains; defeats raised a frame late / held for their kind to be measured; building time in all, and the longest single step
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
    if (!this._dry) for (const q of this.list) if (!q.sink && !q.wait && !q.boss && (!q.an || q.t > 0.5) && Math.hypot(q.x - x, q.z - z) < (q.r + r) * 1.65) q.sink = 1.4; // bury an older heap on the same spot so spills do not stack deep
    while (this._live() >= this.max) if (!this._evict()) break;
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.userData.dyn = true; this.g.scene.add(grp);
    const rem = { id: ID++, x, y, z, r, t: 0, grp, plan, hp0: 780 + 690 * r, stage: 0, small: !!o.small, boss: !!o.boss, mat: null, glowMat: null, husk: null, huskGlow: null, pile: null, sp: null, wires: null, beadMesh: null, beads: null, an: null, sink: 0, smokeT: 0, sparkT: 0, dripT: 1, bubT: rand(2.5, 4), pulse: 0, life: o.small ? rand(18, 24) : Infinity, foodCols: null, H: 0.6, rupt: o.rupt ?? RUPT, slow: o.slow || 1 };
    rem.hp = rem.hp0; this.list.push(rem); this.made++;
    return rem;
  }
  _live() { let n = 0; for (const q of this.list) if (!q.sink) n++; return n; }
  // Too many on the field: one sinks away. A small one first; else the oldest that is out of sight; else the oldest.
  _evict() {
    const cam = this.g.cam, far = (q) => !!cam && Math.hypot(q.x - cam.x, q.z - cam.z) > 26; let pick_ = null;
    for (const q of this.list) if (!q.sink && !q.wait && q.small) { pick_ = q; break; }
    if (!pick_) for (const q of this.list) if (!q.sink && !q.wait && !q.boss && !q.an && far(q)) { pick_ = q; break; }
    if (!pick_) for (const q of this.list) if (!q.sink && !q.wait && !q.boss) { pick_ = q; break; }
    if (!pick_) pick_ = this.list.find((q) => !q.sink && !q.wait);
    if (pick_) pick_.sink = 1.4;
    return !!pick_;
  }

  // ---- building ahead ----
  // Every hostile is shown to this as it is made (Enemy), so its kind's template is under way long before one is defeated.
  // e: { type, def, mech | root + mat, pal, radius }; palFood: the palette its dish is drawn in. Safe to call any number of times.
  want(e, palFood) {
    try {
      if (!e || this.gone || !e.def || e.def.holo) return null;
      if (!palFood) palFood = enemyPal(e.type, false);
      if (e.mech) return this._tplMech(e, palFood);
      if (e.type !== 'swarm' && e.mat && e.mat.userData && e.mat.userData.damage && e.root && (e.def.model === 'drone' || e.def.model === 'roller' || e.def.model === 'turret')) return this._tplSmall(e, palFood);
    } catch (err) { report('remains:want', err); }
    return null;
  }
  _job(T, pri, it, label) { const j = { T, pri, it, label, skip: -1 }; this.jobs.push(j); return j; }
  // One step of the most pressing building there is: what a defeat is waiting on first, then by rank (every kind's whole
  // husk, a spill each, the stages of damage, the spares), oldest first within a rank. below: only work ranked under this.
  // Returns false when nothing can be done just now (no work, or all of it is waiting on a frame to stand up or be planned).
  _step1(below = 99) {
    const J = this.jobs, f = this.frame, S = this.stat; let bi = -1, bp = below;
    for (let i = 0; i < J.length; i++) { const j = J[i]; if (j.skip > f) continue; const p = j.T && j.T.rush ? Math.min(0, j.pri - 9) + j.pri * 0.01 : j.pri; if (p < bp) { bp = p; bi = i; } }
    if (bi < 0) return false;
    const j = J[bi], t0 = performance.now(); let r;
    try { r = j.it.next(); } catch (err) { report('remains:build:' + j.label, err); r = { done: true }; if (j.T) j.T.failed = true; }
    if (r.done) J.splice(bi, 1); else if (r.value === WAIT) j.skip = f + 12; // (looked at again in a fifth of a second)
    const d = performance.now() - t0; S.ms += d; S.steps++; if (d > S.step) { S.step = d; S.stepAt = j.label + ':' + PHASE; } // the longest single step so far, and what it was: a step is the least that can be done in a frame
    if (d > 4 && this.playing) { S.slow.push(PHASE + ' ' + d.toFixed(1)); if (S.slow.length > 24) S.slow.shift(); }
    return true;
  }
  // During play the building is done by the game's slice scheduler (core/slices.js), inside its allowance for the frame:
  // one job here that takes a step each time it is stepped, and ends when there is nothing it can do. It is put back each
  // frame there is work, ahead of the other jobs while a defeat is waiting on it.
  _kick() {
    if (this.gone || !this.jobs.length) return;
    let rush = false, any = false; for (const j of this.jobs) { if (j.skip <= this.frame) any = true; if (j.T && j.T.rush) rush = true; }
    if (!any) return;
    if (this._slice && !this._slice.finished) { if (!rush || this._slice.priority >= 6) return; this._slice.cancel(); }
    const me = this; this._slice = slices.add(function* () { while (!me.gone && me._step1()) yield; }, { priority: rush ? 6 : 1, ms: rush ? 2.5 : 1.0, label: 'remains', owner: this.g });
  }
  // Behind the loading screen (the warm-up calls it, core/warm.js): every kind of frame the pool has standing ready is read
  // and its template made: the husk at every stage of damage, and a spill. A generator: it yields every few milliseconds so
  // the loading bar keeps moving. The spare spills are left for quiet frames of play. Last, it hands back one mesh over each
  // geometry made, so the warm-up uploads them all before play.
  // Since the set-up steps can do it (prepSteps, below), this is normally left only the kinds that came in after them.
  *preload() {
    yield* this._prep(8);
    const grp = this._tplGroup(); if (grp.children.length) yield grp;
  }
  // As set-up steps (battle.js, after the frames are made): the same building, a few tens of milliseconds a step, so it
  // overlaps with the early shader work the loader does between steps (core/warm.js early). What it made is parked, hidden,
  // in the scene, where the warm-up finds it; it is taken out again on the first frame of play.
  *prepSteps() {
    yield* this._prep(40);
    const grp = this._tplGroup(); if (!grp.children.length) return;
    grp.visible = false; grp.userData.dyn = true; this.g.scene.add(grp); this._parked = grp;
  }
  *_prep(ms) {
    const F = this.g.frames, tmp = [];
    if (!ORGAN_BASE[0]) organ(0.1, 0, 0).dispose();
    if (!ORGAN_BASE[1]) organ(0.1, 1, 0).dispose();
    if (!ORGAN_BASE[2]) organ(0.1, 2, 0).dispose();
    if (POOL.husk.length < 4) { const made = []; for (let i = 0; i < 4; i++) made.push(huskMatFrom(plainMat()), takeSpill(true), takeGlow(false), takeGlow(false), takeGlow(false), takeGlow(true)); made.forEach(giveMat); } // the first few remains' materials, so the first defeat makes none
    if (HUSKS[0].length < 4) { const hs = [takeHusk(false, 2000), takeHusk(false, 4000), takeHusk(false, 6000), takeHusk(true, 2000), takeHusk(true, 4000)]; hs.forEach(giveHusk); }
    if (F && F.all) for (const fr of F.all) { const d = fr.def, m = fr.mech; if ((fr.state !== 'free' && fr.state !== 'out') || !m || !d || !d.lo || d.stock || d.holo) continue; const type = d.base || fr.key; this.want({ type, def: d, mech: m, root: m.root, pal: m.pal, radius: d.radius, state: 'fight' }, enemyPal(type, false)); }
    const holder = new THREE.Group();
    for (const type of this.g.roster || []) {
      const d = ENEMY_DEFS[type]; if (!d || (d.model !== 'drone' && d.model !== 'roller' && d.model !== 'turret')) continue;
      const pal = enemyPal(type, true), mat = toonMat(); mat.userData.char.value = 0.5;
      const fp = { ...foodPal(pal), ...pal }, built = d.model === 'drone' ? buildDrone(fp, mat) : d.model === 'roller' ? buildRoller(fp, mat) : buildTurret(fp, mat);
      if (d.scale) built.group.scale.setScalar(d.scale);
      holder.add(built.group); tmp.push(built.group);
      this.want({ type, def: d, mat, root: built.group, radius: d.radius || 0.6, x: 0, z: 0, gy: 0, aim: 0, alive: true, state: 'fight' }, enemyPal(type, false));
    }
    let t = performance.now();
    while (!this.gone && this._step1(4)) { if (performance.now() - t > ms) { yield; t = performance.now(); } }
    for (const grp of tmp) grp.traverse((/** @type {any} */ o) => o.geometry && o.geometry.dispose());
    if (!this._rehearsed && this._rehearse()) { this._rehearsed = true; yield; }
  }
  // One mesh over each template geometry not handed out before, for the warm-up to upload and draw.
  _tplGroup() {
    const grp = new THREE.Group(), solid = plainMat(), lit = warmLit(), add = (g, mat) => { if (g) grp.add(new THREE.Mesh(g, mat)); };
    if (!this._husksShown) { this._husksShown = true; for (const b of [0, 1]) for (const h of HUSKS[b]) add(h, b ? lit : solid); }
    for (const T of this.tpls.values()) {
      const sig = T.spills[0].length + T.spills[1].length + T.spills[2].length + T.stages.filter(Boolean).length * 100; // (what it had when it was last handed out)
      if (T.shown === sig) continue; T.shown = sig;
      for (const S of T.stages) { if (!S) continue; if (S.limbs) for (const k in S.limbs) { add(S.limbs[k][0], solid); add(S.limbs[k][1], lit); } if (S.shells) for (const sh of S.shells) { for (const p of sh.parts) { add(p[0], solid); add(p[1], lit); } add(sh.ribs, solid); add(sh.glow, lit); } if (S.parts) for (const p of S.parts) { add(p[0], solid); add(p[1], lit); } }
      for (const L of T.spills) for (const V of L) { add(V.gFull || V.gWires, solid); add(V.gGlow, lit); add(V.gCrack, lit); add(V.gDead, solid); }
    }
    return grp;
  }
  // (for tests and tools: run the building flat out for up to `ms`; true while there is more that can be done now)
  prime(ms = 8) { const t0 = performance.now(); this.frame++; while (this._step1() && performance.now() - t0 < ms) { /* a step at a time */ } return this.busy(); }
  busy() { for (const j of this.jobs) if (j.skip <= this.frame) return true; return false; }

  _tpl(key, kind, r) { const T = { key, kind, r, ready: false, failed: false, rush: 0, stages: [], spills: [[], [], []], asked: [0, 0, 0], crit: {}, cap: null, src: null, look: null, n: 0 }; this.tpls.set(key, T); return T; }
  _fit(e) { const m = e.mech; return !!(e.alive !== false && e.state !== 'drop' && e.root && e.root.parent && (!m || (!(m.stw) && !(m.power < 0.9)))); } // standing, unpacked, switched on: fit to be measured
  _tplMech(e, palFood) {
    const d = e.def, key = 'm|' + (d.elite ? 'x_' : '') + e.type;
    let T = this.tpls.get(key);
    if (T) { if (!T.cap && !T.ready && (!T.src || T.src.alive === false)) T.src = e; return T; }
    T = this._tpl(key, 'mech', d.radius || e.radius || 1); T.scale0 = e.mech.scale || d.scale || 1; T.src = e; T.pal = e.pal; T.type = e.type; T.big = !!d.boss || e.isBoss || T.r > 1.35 || /^x_|elite|warden/.test(e.type || '');
    T.recipe = TYPE_RECIPE[e.type] || (d.lo && d.lo.core) || 'core_std'; T.palFood = palFood || e.palFood || e.pal; T.head = d.lo && d.lo.head; T.boss = !!d.boss;
    const j = this._job(T, 1, null, key); j.it = this._mechJob(T, j);
    return T;
  }
  // (the order of the work: every kind's whole husk first, then a spill each, then the stages of damage and the spare spills)
  *_mechJob(T, job) {
    // a frame of this kind that is standing in the open; a defeat that cannot wait takes the dying frame as it is
    while (!T.cap) { const e = T.src; if (e && e.mech && e.mech.root && (T.rush || this._fit(e))) { T.cap = readMech(e); T.cap.e = e; break; } yield WAIT; }
    yield;
    T.stages[0] = yield* stageGen(T.cap, 0, T.r, T.pal); job.pri = 2;
    const S0 = T.stages[0], sh = S0.shells[0], bodyH = Math.max(0.4, sh.H), Rb = Math.max(0.3, sh.Rb), by0 = Math.max(0, T.cap.torsoY + S0.bp.y);
    // what the spill is built to: the hull lying as it will (the lean decides how high the split stands)
    T.look = (v, gore) => { const lean = LEANS[v % LEANS.length], rest = Math.max(0.1, Math.min(by0 * 0.3, T.r * 0.4)) + Rb * Math.sin(Math.min(1.2, lean)) * 0.55; return this._look({ recipe: T.recipe, pal: T.palFood, r: T.r, boss: T.boss, small: false, H: Math.min(T.r * 1.35, rest + bodyH * 0.42), Rm: T.r * 1.15, by: rest, bodyH, ribs: true, head: T.head, lean }, gore); };
    T.ready = true;
    yield* this._spillJob(T, 0); job.pri = 3;
    // the stages of damage, once the frame's plan for them exists; meanwhile the other spills
    let v = 1; const nv = SPILLS.mech;
    for (;;) {
      const C = T.cap, planned = C && C.probe && stripPlanned(C.mech, C.probe);
      if (planned && !T.stages[3]) { yield* this._stagesJob(T); continue; }
      if (C && !planned && C.e && C.e.alive === false) { T.cap = null; continue; } // it went before its plan was made: the next of its kind to fall damaged is read instead (addMech)
      if (v < nv) { job.pri = 4; yield* this._spillJob(T, v++); job.pri = 3; continue; }
      if (T.head && !T.crit[T.head] && (T.big ? SURVIVE.elite : SURVIVE.frame) > 0) { job.pri = 4; yield* this._critJob(T, T.head); job.pri = 3; continue; }
      if (T.stages[3] || !T.cap) break;
      yield WAIT;
    }
  }
  *_stagesJob(T) { const C = T.cap; for (let n = 1; n <= 3; n++) { const S = yield* stageGen(C, n, T.r, T.pal); if (this.gone) scrapStage(S); else T.stages[n] = S; } if (T.cap === C) T.cap = null; T.staging = false; }
  // One more spill for a template, at the gore setting in force.
  *_spillJob(T, v) { const gore = this.gore; T.asked[gore]++; const D = T.look(v, gore), V = yield* pileGen(D, null, D.gore >= 2 && !T.noDead ? T.head : null); V.v = v; if (this.gone) scrapPile(V); else T.spills[gore].push(V); }
  *_critJob(T, head) { const C = yield* critterGen(head, foodPal(T.palFood || {}, false)); C.T = T; this._ringGeo(Math.max(1.2, Math.min(1.8, 1 + T.r * 0.4))); C.head0 = head; if (this.gone) { C.body.geometry.dispose(); C.head.geometry.dispose(); } else (T.crit[head] || (T.crit[head] = [])).push(C); }

  // How it died decides how it lies: thrown back by a blast, slumped forward under fire, cut down mid-stride, or toppled out of the air.
  _cause(e, hx, hz) {
    if ((e.y || 0) - (e.gy || 0) > 1.2 || e.airborne) return 'fall';
    if (e.lastHitK === 'blast' || e.lastHitK === 'crush') return 'blast';
    if (Math.hypot(e.vx || 0, e.vz || 0) > 3.2) return 'stride';
    return 'shot';
  }

  // A walking frame: it staggers and bulges, the seam goes, and its plates peel back or tear off one at a time while the body goes down.
  // What happens on the frame of the defeat is small: the frame is stopped where it stands and the remains is entered. It
  // is raised (its husk hung from its kind's template) at once if nothing else was raised this frame, else on a following one.
  addMech(e, hx = 0, hz = 0) {
    const mech = e.mech, root = mech.root;
    // the frame's own harness goes with the plating it ran over; the cables a husk trails are its own (wireGen)
    try { if (mech.chorusWires) mech.chorusWires.dim(1); if (mech.wires && mech.wires.release && !mech._pool) mech.wires.release(); } catch (err) { report('remains:wires', err); } // (a frame from the pool keeps its harness: it leaves the field whole, with the frame)
    if (mech.blob) mech.blob.visible = false; if (mech.footBlobs) for (const f of mech.footBlobs) f.visible = false;
    root.position.x = e.x; root.position.z = e.z; root.visible = true; // a frame hidden by smog or distance has a stale root
    if (mech._skin) for (const sm of mech._skin.meshes) sm.visible = true;
    root.updateMatrixWorld(true);
    const plan = e._rm || this.plan(e), r = e.radius || 1, x = e.x, y = e.gy || 0, z = e.z;
    const rem = this._new(x, y, z, r, plan, { boss: !!(e.def && e.def.boss) });
    const T = this._tplMech(e, e.palFood);
    rem.T = T; rem.wait = { kind: 'mech', e, hx, hz, f0: this.frame };
    if (!T.ready) { T.src = e; T.rush++; rem.rushing = true; } // nothing of its kind has been measured yet (it fell as it arrived): it stands as it is while that is done, first in line
    else if (!T.stages[3] && !T.cap && !T.staging && (mech._stripN | 0) > 0) { const C = readMech(e); if (C.probe && stripPlanned(mech, C.probe)) { C.e = e; T.cap = C; T.staging = true; this._job(T, 3, this._stagesJob(T), T.key + ':stages'); } } // its kind's stages of damage were never made (the frame they were to be read from went first): this one is read for them
    this.queue.push(rem); this._serve(); if (rem.rushing) this._kick();
    return rem;
  }
  // Defeats waiting to be raised: oldest first, one a frame (more only while there is time left in the allowance).
  _serve() {
    const Q = this.queue;
    for (let i = 0; i < Q.length; i++) {
      const rem = Q[i], w = rem.wait, T = rem.T;
      if (!w || rem.gone) { Q.splice(i--, 1); continue; }
      if (T && T.failed) { Q.splice(i--, 1); this._drop0(rem); continue; }
      if (T && !T.ready) continue; // (still being measured: those behind it need not wait for it)
      if (this._raised && (this._raised >= 3 || this._raiseMs > RAISE_MS)) break;
      Q.splice(i--, 1); this._raised++;
      if (rem.rushing) { rem.rushing = false; T.rush = Math.max(0, T.rush - 1); this.stat.late++; }
      if (this.frame > w.f0) this.stat.waited++;
      const t0 = performance.now();
      try { if (w.kind === 'mech') this._raiseMech(rem, w); else this._raiseSimple(rem, w); rem.wait = null; this._release(w); } catch (err) { report('remains:raise', err); this._drop0(rem); }
      this._raiseMs += performance.now() - t0;
    }
  }
  // A remains that could not be made: what stood there is cleared away and nothing is left.
  _drop0(rem) { const w = rem.wait; rem.wait = null; if (rem.rushing && rem.T) { rem.rushing = false; rem.T.rush = Math.max(0, rem.T.rush - 1); } if (w) this._release(w); rem.sink = 0.01; }
  // Let go of what was defeated: the frame (or the small machine's model) is no longer needed once its remains stands.
  _release(w) {
    const e = w.e;
    try {
      if (e && e.mech) e.mech.dispose();
      else if (w.root) { w.root.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); if (w.root.parent) w.root.parent.remove(w.root); if (w.mat) w.mat.dispose(); }
    } catch (err) { report('remains:release', err); }
  }
  _raiseMech(rem, w) {
    const e = w.e, hx = w.hx, hz = w.hz, mech = e.mech, root = mech.root, T = rem.T, plan = rem.plan, r = rem.r, x = rem.x, y = rem.y, z = rem.z;
    const want = Math.max(0, Math.min(3, mech._stripN | 0)); let S = null; for (let n = want; n >= 0 && !S; n--) S = T.stages[n]; // (a stage not made yet: the one before it)
    const SH = pick(S.shells), big = T.big;
    const te = mech.torso.matrixWorld.elements;
    const s = new V3(te[0], 0, te[2]); if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize();
    const f = new V3(-s.z, 0, s.x); if (f.x * te[8] + f.z * te[10] < 0) f.multiplyScalar(-1);
    const a0 = mech.arms && mech.arms[0] && mech.arms[0].pivot, a1 = mech.arms && mech.arms[1] && mech.arms[1].pivot, hd = mech.head && mech.head.group;
    const psi = Math.atan2(-s.z, s.x), cps = Math.cos(psi), sps = Math.sin(psi); // the template's body stands with its side-to-side along x: this turns it to the frame
    const mat = (rem.mat = huskMatFrom(mech.mat, HUSK_DARK, 0.2)); // dark plate: its torn edges, ribs and what is lit inside are what read
    const gmat = (rem.glowMat = takeGlow(true)); // (the lit panels inside the plates are single sheets)
    // the body's footing: where the template's stood under its torso, carried to this frame's
    const bp = new V3(te[12] - x + S.bp.x * cps + S.bp.z * sps, te[13] - y + S.bp.y, te[14] - z - S.bp.x * sps + S.bp.z * cps);
    // plates: NS round the sides, two over the top either side of the spine, made to the body's measure
    const NS = 6, rot = SH.rot - psi;
    const bodyH = Math.max(0.4, SH.H), Rb = Math.max(0.3, SH.Rb), yRoof = bp.y + SH.H * 0.6;
    const idOf = (px, py, pz) => (py > yRoof ? NS + ((px - bp.x) * s.x + (pz - bp.z) * s.z >= 0 ? 1 : 0) : (((Math.floor(((Math.atan2(px - bp.x, pz - bp.z) + rot + 20 * Math.PI) / (2 * Math.PI)) * NS)) % NS) + NS) % NS);
    // a part of the husk: a group at its pivot, with the template's geometry hung in it where the frame's part stood (m: that part's place and facing, in the remains' space)
    const node = (geos, pivot, parent, parentPivot, m, cast = true) => {
      const n = new THREE.Group(); n.position.copy(pivot).sub(parentPivot); parent.add(n);
      if (geos) for (let gi = 0; gi < 2; gi++) { if (!geos[gi]) continue; const mesh = new THREE.Mesh(geos[gi], gi ? gmat : mat); mesh.castShadow = !gi && cast; mesh.receiveShadow = !gi; mesh.matrixAutoUpdate = false; mesh.matrix.copy(m); mesh.matrix.elements[12] -= pivot.x; mesh.matrix.elements[13] -= pivot.y; mesh.matrix.elements[14] -= pivot.z; n.add(mesh); }
      return n;
    };
    const O = new V3(), mB = new THREE.Matrix4().makeRotationY(psi).setPosition(bp.x, bp.y, bp.z), mP = new THREE.Matrix4();
    const legs = node(S.limbs.legs, O, rem.grp, O, rigid(root.matrixWorld, mP).setPosition(_p3.x - x, _p3.y - y, _p3.z - z));
    const body = node([null, SH.glow], bp, rem.grp, O, mB, false);
    { const ribs = new THREE.Mesh(SH.ribs, mat); ribs.castShadow = true; ribs.receiveShadow = true; ribs.rotation.y = Math.atan2(plan.sx, plan.sz); body.add(ribs); } // the ribs arch across the way it spills
    const plates = [];
    for (let i = 0; i < NS + 2; i++) {
      const roof = i >= NS, a = roof ? 0 : -rot + ((i + 0.5) / NS) * 2 * Math.PI, dir = roof ? s.clone().multiplyScalar(i === NS ? -1 : 1) : new V3(Math.sin(a), 0, Math.cos(a));
      const pv = new V3(bp.x + dir.x * Rb * (roof ? 0.72 : 0.85), roof ? yRoof : bp.y + bodyH * 0.06, bp.z + dir.z * Rb * (roof ? 0.72 : 0.85));
      // the side it spills from (which is the side seen) opens right out and lies down; the far side stands, so its ribs and what is lit between them face the eye
      const face = dir.x * plan.sx + dir.z * plan.sz, torn = !roof && face > 0.25 && Math.random() < 0.5;
      const open = roof ? (face > 0 ? rand(1.35, 1.75) : rand(0.2, 0.5)) : torn ? rand(1.45, 1.62) : face > 0.25 ? rand(1.15, 1.45) : face > -0.3 ? rand(0.3, 0.6) : rand(0.04, 0.16);
      plates.push({ n: node(SH.parts[i], pv, body, bp, mB, false), ax: new V3(dir.z, 0, -dir.x), open, at: RUPT + (roof ? rand(0, 0.25) : face > 0.25 ? rand(0.1, 0.5) : rand(0.3, 0.9)), dur: rand(0.4, 0.75), out: torn ? rand(0.2, 0.5) * r : 0, dir, tw: rand(-0.25, 0.25), said: false });
    }
    const plateAt = (p) => plates[idOf(p.x, Math.min(p.y, yRoof - 0.01), p.z)].n, pivotOf = (pl) => _v.copy(pl.position).add(bp).clone();
    const arms = [];
    [[a0, S.limbs.arm0], [a1, S.limbs.arm1]].forEach(([pv, geos]) => { if (!pv || !shown(pv, root)) return; rigid(pv.matrixWorld, mP); const p = new V3(_p3.x - x, _p3.y - y, _p3.z - z); mP.setPosition(p.x, p.y, p.z); const par = plateAt(p); arms.push({ n: node(geos, p, par, pivotOf(par), mP, false), k: rand(0.85, 1.25), tw: rand(-0.3, 0.3) }); });
    let head = null;
    if (hd && shown(hd, root)) { rigid(hd.matrixWorld, mP); const p = new V3(_p3.x - x, _p3.y - y, _p3.z - z); mP.setPosition(p.x, p.y, p.z); const par = plates[NS + (Math.random() < 0.5 ? 1 : 0)].n; head = node(S.limbs.head, p, par, pivotOf(par), mP, false); }
    // the pose
    const cause = this._cause(e, hx, hz), sgF = new V3(-s.z, 0, s.x).dot(f) >= 0 ? 1 : -1, hl = Math.hypot(hx, hz), vl = Math.hypot(e.vx || 0, e.vz || 0);
    let ax = s.clone(), lean = rand(0.38, 0.55) * sgF, slide = new V3(), roll = rand(-0.15, 0.15), armK = 1, legTilt = 0, headK = 0.8;
    if (cause === 'blast') { const d = hl > 0.1 ? new V3(hx / hl, 0, hz / hl) : f.clone().multiplyScalar(-1); ax = new V3(d.z, 0, -d.x); lean = rand(0.75, 1.0); slide = d.multiplyScalar(r * rand(0.5, 1.0)); armK = -0.9; headK = -0.5; }
    else if (cause === 'stride') { const d = vl > 0.1 ? new V3(e.vx / vl, 0, e.vz / vl) : f.clone(); ax = new V3(d.z, 0, -d.x); lean = rand(0.8, 0.98); slide = d.multiplyScalar(r * rand(0.5, 0.8)); legTilt = -0.5; armK = 1.3; }
    else if (cause === 'fall') { ax = f.clone(); lean = rand(1.05, 1.3) * (Math.random() < 0.5 ? 1 : -1); roll = 0; armK = 0.6; }
    const rest = Math.max(0.1, Math.min(bp.y * 0.3, r * 0.4)) + Rb * Math.sin(Math.min(1.2, Math.abs(lean))) * 0.55;
    rem.an = { kind: 'mech', legs, body, plates, arms, head, s, f, bp, drop: bp.y - rest, ax, lean, slide, roll, armK, legTilt, headK, hr: rand(-0.5, 0.5), T: SETTLE, cause };
    rem.cause = cause;
    const sc0 = (rem.sc0 = (mech.scale || e.def.scale || 1) / (T.scale0 || 1));
    if (Math.abs(sc0 - 1) > 0.01) rem.grp.scale.setScalar(sc0);
    const H = Math.min(r * 1.35, rest + bodyH * 0.42);
    rem.reach = Math.max(r, bp.y + bodyH);
    this._dress(rem, T.recipe, T.palFood, { H, Rm: r * 1.15, cx: bp.x + slide.x, cz: bp.z + slide.z, by: rest, bodyH, ribs: true, lean: Math.abs(lean), alive: (this.dbg && this.dbg.alive !== undefined ? this.dbg.alive : Math.random() < (big ? SURVIVE.elite : SURVIVE.frame)) ? 1 : 0, head: T.head });
  }

  // Anything else that has one material: a small machine drops and cracks, a tall one comes down in sections.
  addSimple(root, mat, o) {
    const x = o.x, y = o.y || 0, z = o.z, r = o.r || 1;
    if (!o.keepPos) { root.position.x = x; root.position.z = z; }
    root.updateMatrixWorld(true);
    const ent = { x, z, radius: r }; const plan = o.plan || this.plan(ent);
    const rem = this._new(x, y, z, r, plan, { small: o.small, boss: o.boss, rupt: o.boss ? 1.1 : RUPT, slow: o.boss ? 1.5 : 1 }); if (o.boss) this.setPiece = true;
    // a small machine has its kind's template; anything else (a set piece) is read as it stands and its parts built now, first in line
    let T = o.small && o.tall === false ? this.tpls.get(smallKey(o.recipe, r, o.pal)) : null;
    if (!T || !T.ready) {
      T = this._tpl('o|' + rem.id, o.small ? 'small' : 'set', r); T.once = true; T.noDead = true; T.palFood = o.pal;
      T.cap = readSimple(root, mat, _m2.makeRotationY(o.aim || 0).setPosition(x, y, z).invert());
      this._job(T, 1, this._onceJob(T, !!o.boss, o.tall), T.key);
    }
    rem.T = T; rem.wait = { kind: 'simple', root, mat, o, f0: this.frame };
    if (!T.ready) { T.rush++; rem.rushing = true; }
    this.queue.push(rem); this._serve(); if (rem.rushing) this._kick();
    return rem;
  }
  *_onceJob(T, boss, tall) { const S = yield* simpleGen(T.cap, T.r, boss, tall); T.cap = null; if (this.gone || !this.tpls.has(T.key)) { scrapStage(S); return; } T.stages[0] = S; T.ready = true; }
  _tplSmall(e, palFood) {
    const key = smallKey(e.def.model, e.radius, palFood); let T = this.tpls.get(key);
    if (T) { if (!T.cap && !T.ready && (!T.src || T.src.alive === false)) T.src = e; return T; }
    T = this._tpl(key, 'small', e.radius || 1); T.src = e; T.recipe = e.def.model; T.palFood = palFood; T.noDead = true;
    const j = this._job(T, 1, null, key); j.it = this._smallJob(T, j);
    return T;
  }
  *_smallJob(T, job) {
    // one of its kind that is up and about, read squared up to the way it faces so the template can be turned to any other
    for (;;) { const e = T.src; if (e && e.root && this._fit(e)) { const gy = e.gy || 0; e.root.updateMatrixWorld(true); T.cap = readSimple(e.root, e.mat, _m2.makeRotationY(e.aim || 0).setPosition(e.x, gy, e.z).invert()); T.rootY = e.root.position.y - gy; break; } yield WAIT; }
    const S = (T.stages[0] = yield* simpleGen(T.cap, T.r, false, false)); T.cap = null; job.pri = 2;
    const rest = Math.min(0.12, Math.max(0, S.bp.y));
    T.look = (v, gore) => this._look({ recipe: T.recipe, pal: T.palFood, r: T.r, small: true, boss: false, H: Math.min(T.r * 1.5, rest + S.bodyH * 0.5), Rm: T.r * 0.62, by: rest, bodyH: S.bodyH, ribs: false }, gore);
    T.ready = true;
    for (let v = 0; v < SPILLS.small; v++) { yield* this._spillJob(T, v); job.pri = 4; }
  }
  _raiseSimple(rem, w) {
    const root = w.root, o = w.o, T = rem.T, S = T.stages[0], r = rem.r, y = rem.y;
    const aim = o.aim || 0, s = new V3(Math.cos(aim), 0, -Math.sin(aim)), f = new V3(Math.sin(aim), 0, Math.cos(aim));
    const mat = (rem.mat = huskMatFrom(w.mat, o.boss ? 1.0 : o.small ? 1.1 : 1.3)), gmat = (rem.glowMat = takeGlow(false));
    // the template faces along its own z and stands on its own floor: turned to this one's facing, and lifted to where this one hung
    const dy = T.once ? 0 : root.position.y - y - T.rootY, ca = Math.cos(aim), sa = Math.sin(aim), mF = new THREE.Matrix4().makeRotationY(aim).setPosition(0, dy, 0);
    const bp = new V3(S.bp.x * ca + S.bp.z * sa, S.bp.y + dy, -S.bp.x * sa + S.bp.z * ca), bodyH = S.bodyH, wide = S.wide, tall = S.tall, O = new V3();
    const node = (geos, pivot, parent, parentPivot) => {
      const n = new THREE.Group(); n.position.copy(pivot).sub(parentPivot); parent.add(n);
      if (geos) for (let gi = 0; gi < 2; gi++) { if (!geos[gi]) continue; const mesh = new THREE.Mesh(geos[gi], gi ? gmat : mat); mesh.castShadow = !gi; mesh.receiveShadow = !gi; mesh.matrixAutoUpdate = false; mesh.matrix.copy(mF); mesh.matrix.elements[12] -= pivot.x; mesh.matrix.elements[13] -= pivot.y; mesh.matrix.elements[14] -= pivot.z; n.add(mesh); }
      return n;
    };
    const body = node(null, bp, rem.grp, O), sign = o.fallSign || 1;
    if (tall) {
      // three sections up its height; each gives way after the one below it, so it comes down like a felled mast and folds as it goes
      const NB = 3, secs = []; let par = body, pp = bp;
      for (let i = 0; i < NB; i++) { const pv = new V3(bp.x, bp.y + (bodyH * i) / NB, bp.z), n = node(S.parts[i], pv, par, pp); secs.push({ n, at: 0.9 + i * 0.75, bend: i ? rand(0.3, 0.5) * sign : 0, said: false, y: (bodyH * (i + 0.5)) / NB }); par = n; pp = pv; }
      rem.an = { kind: 'tall', body, secs, s, f, bp, drop: bp.y, lean: 1.36 * sign, T: 3.9 };
    } else {
      const rest = Math.min(0.12, bp.y);
      rem.an = { kind: 'simple', body, hN: node(S.parts[0], bp, body, bp), hP: node(S.parts[1], bp, body, bp), s, f, bp, drop: bp.y - rest, lean: rand(0.2, 0.45) * (Math.random() < 0.5 ? 1 : -1), roll: rand(-0.2, 0.2), A: rand(0.4, 0.6), T: 1.5 };
    }
    const rest = tall ? 0 : Math.min(0.12, bp.y), lay = tall ? bodyH * 0.45 : 0; // a felled thing spills where its middle lands
    const H = tall ? Math.min(wide * 0.5, r * 0.9) : Math.min(r * 1.5, rest + bodyH * 0.5);
    rem.reach = Math.max(r, bp.y + bodyH);
    this._dress(rem, o.recipe || 'core_std', o.pal, { H, Rm: (o.pileR || r * (o.small ? 0.62 : 0.72)), cx: bp.x + f.x * lay * Math.sign(rem.an.lean), cz: bp.z + f.z * lay * Math.sign(rem.an.lean), by: rest, bodyH: tall ? wide * 0.5 : bodyH, alive: o.small ? 0 : o.pilots && Math.random() < SURVIVE.boss ? 1 : 0, none: o.small || !o.pilots, head: o.head, wires: o.wires, gore: o.gore, delay: tall ? 2.6 : 0 });
  }

  // Only what comes out of it, its cables and whoever is left: for something whose body stays where it is. It comes in surges.
  addHeap(o) {
    const r = o.r || 2, ent = { x: o.x, z: o.z, radius: r }, plan = o.plan || this.plan(ent);
    const rem = this._new(o.x, o.y || 0, o.z, r, plan, { boss: true, rupt: 0.5, slow: 2.1 }); this.setPiece = true; rem.surge = [3.2, 6.2];
    const T = (rem.T = this._tpl('o|' + rem.id, 'set', r)); T.once = true; T.ready = true; T.noDead = true; T.palFood = o.pal; // (nothing of its own to stand: only a place to keep whoever comes out of it)
    this._dress(rem, o.recipe, o.pal, { H: o.H || r * 0.6, Rm: o.pileR || r * 0.7, cx: 0, cz: 0, by: 0.2, bodyH: o.H || r, heads: o.heads, wires: o.wires || 10, anchorR: o.anchorR, anchorY: o.anchorY });
    return rem;
  }

  // What a remains is dressed with, worked out from what it is. The same numbers build a kind's shared spills ahead of
  // time (from its template's measure) and a one-off for a single remains.
  _look(o, goreSet) {
    const r = o.r, gore = Math.min(goreSet, o.gore === 0 ? 1 : 2), key = RECIPE[o.recipe] ? o.recipe : 'core_std', k = Math.max(0.7, Math.min(2.4, o.Rm / 0.7)), mix = [];
    if (gore > 0) while (mix.length < (o.small ? 1 : o.boss ? 3 : 2)) { const mk = pick(MIXERS); if (mk !== key && !mix.includes(mk)) mix.push(mk); }
    return { key, mix, fp: foodPal(o.pal || {}, false), r, k, Rm: o.Rm, Hb: o.H, Hm: Math.min(o.H, Math.max(0.5, r * 0.78)), back: r * 0.85, gore, q: o.small ? 0.4 : o.boss ? 1.5 : 1, small: !!o.small, boss: !!o.boss, ribs: !!o.ribs,
      deadS: Math.max(1.2, Math.min(1.8, 1 + r * 0.4)), nW: o.wires ?? (o.small ? 4 : o.boss ? 12 : 11), aR: o.anchorR ?? r * 0.6, aY: o.anchorY || 0, by: o.by, bodyH: o.bodyH, lean: o.lean || 0 };
  }
  _dress(rem, recipe, pal, o) {
    const r = rem.r, plan = rem.plan, w = this.g.world, T = rem.T;
    const D = (rem.D = this._look({ recipe, pal, r, small: rem.small, boss: rem.boss, H: o.H, Rm: o.Rm, by: o.by, bodyH: o.bodyH, ribs: o.ribs, wires: o.wires, anchorR: o.anchorR, anchorY: o.anchorY, gore: o.gore, lean: o.lean }, this.gore)), gore = D.gore;
    rem.H = o.H; rem.Rm = o.Rm; rem.cx = o.cx; rem.cz = o.cz; rem.Hm = D.Hm;
    rem.foodCols = RECIPE[D.key].it.slice(0, 3).map((q) => D.fp[q[0]] ?? 0xd8b070);
    const yaw = Math.atan2(plan.sx, plan.sz), px = o.cx + plan.sx * r * 0.85, pz = o.cz + plan.sz * r * 0.85, cy = Math.cos(yaw), sy = Math.sin(yaw);
    rem.px = px; rem.pz = pz; rem.yaw = yaw; rem.delay = o.delay || 0;
    rem.crack = rem.an && rem.an.kind === 'mech' ? Math.atan2(rem.an.f.x, rem.an.f.z) - yaw : 0; // the split shows its light along the frame's own line
    // who was inside, if anyone, and whether they are still there
    const heads = o.heads || (o.none ? [] : [o.head]);
    rem.dead = !o.heads && !o.none && !o.alive && gore >= 2 && o.head && (this.dbg && this.dbg.still !== undefined ? this.dbg.still : Math.random() < SURVIVE.still) ? o.head : null;
    if (gore === 0 && this.g.fx.decal && !this._dry) this.g.fx.decal(rem.x + px, rem.z + pz, r * 1.3, 0x120a08); // off: a plain wreck on a scorch
    // The spill, sat under the split and pushed a little the way it runs, and the cables. One of its kind's ready-made ones
    // when the floor it lies on is level; on a slope, a step or an edge, one is built to that floor and appears when it is done.
    const gnd = w && w.heightAt && !this._dry ? (lx, lz) => { const wx = rem.x + px + lx * cy + lz * sy, wz = rem.z + pz + lz * cy - lx * sy; if (w.inside && !w.inside(wx, wz)) return null; return (w.heightAt(wx, wz) || 0) - rem.y; } : null;
    let shared = !!(T && T.look && !T.once && !T.failed), /** @type {number | null} */ g0 = 0;
    if (shared && gnd) { // level: everywhere under it the floor is where it is at the spill's own middle (which may be a step up or down from where the frame stood: the spill is set at that height)
      g0 = gnd(0, 0); if (g0 === null || g0 > 0.3 || g0 < -1.5) shared = false;
      for (let i = 0; i < LEVEL_AT.length && shared; i += 2) { const g = gnd(LEVEL_AT[i] * D.Rm, i ? LEVEL_AT[i + 1] * D.Rm : -D.back * 0.5); if (g === null || g0 === null || Math.abs(g - g0) > FLAT) shared = false; }
    }
    rem.pileY = shared && g0 !== null ? g0 : 0;
    const V = shared ? this._pickPile(T, D) : null;
    if (shared && !V && T.spills[gore].length) shared = false; // (its kind has spills, but none to this one's measure: it gets its own)
    let added = false;
    if (shared) {
      if (V) { this._hangPile(rem, V); this.stat.shared++; }
      else { rem.pileWait = T; T.rush++; if (T.asked[gore] < 1) { this._job(T, 2, this._spillJob(T, 0), T.key + ':spill'); added = true; } } // (the setting was changed, or it fell before its kind's first spill was done)
    } else { this.stat.built++; this._job({ rush: 1 }, 1, this._ownPile(rem, D, gnd), 'pile'); added = true; }
    // survivors: they live in the world, not in the remains, so they outlast it
    const alive = (this.g && this.g.bare) ? 0 : o.heads ? heads.length : o.alive ? 1 : 0;
    for (let i = 0; i < alive; i++) {
      const sc = Math.max(1.2, Math.min(1.8, 1 + r * 0.4)), many = alive > 1, side = many ? (i - (alive - 1) / 2) * 0.55 : rand(-0.5, 0.5);
      const len = o.Rm * (many ? 2.0 + (i % 2) * 0.5 : rand(2.0, 2.6)) + 0.6, hd = yaw + side * (many ? 0.5 : 0.7);
      const P = { g: null, hg: null, C: null, T, head: heads[i], rem, sc, st: 0, t: 0, wake: (o.delay || 0) + (many ? 4.5 + i * 1.6 : rand(4.5, 6.5)), x0: rem.x + px - plan.sx * r * 0.35, z0: rem.z + pz - plan.sz * r * 0.35, hd, len, p: 0, mk: 0, side: Math.random() < 0.5 ? 1 : -1, ph: rand(6.28), auto: !!o.heads };
      this.pilots.push(P);
      const have = T.crit[P.head]; if (have && have.length) this._seat(P, have.pop()); else { this._job(T, 1, this._critJob(T, P.head), T.key + ':crit'); added = true; } // (it has several seconds before it stirs: whoever it is is made in that time)
    }
    if (added) this._kick();
  }
  _pickPile(T, D) {
    let best = null, bs = 1e9;
    for (const V of T.spills[D.gore]) { const d = V.D; if (d.key !== D.key || Math.abs(d.Rm - D.Rm) > 1e-3 || d.nW !== D.nW || d.q !== D.q || d.aY !== D.aY || d.ribs !== D.ribs) continue; const sc = (Math.abs(d.lean - D.lean) > 0.22 ? 10 : 0) + Math.random(); if (sc < bs) { bs = sc; best = V; } }
    return best;
  }
  *_ownPile(rem, D, gnd) { const V = yield* pileGen(D, gnd, rem.dead); V.own = true; if (rem.gone || rem.sink || this.gone) scrapPile(V); else this._hangPile(rem, V); }
  // Hang a spill and its cables on a remains: meshes over the spill's shared geometry, materials from the pool.
  _hangPile(rem, V) {
    const D = rem.D, mir = (rem.mir = V.own || Math.random() < 0.5 ? 1 : -1); rem.V = V; rem.sp = V.gFull ? V : null; // (a shared spill is shown either way round: two looks from each)
    if (V.gFull) {
      rem.smat = takeSpill(D.gore >= 2); rem.inMat = takeGlow(false);
      const pile = (rem.pile = new THREE.Group()), solid = new THREE.Mesh(V.gFull, rem.smat); solid.receiveShadow = true; pile.add(solid); pile.userData.solid = solid;
      if (V.gGlow) { const gl = new THREE.Mesh(V.gGlow, rem.inMat); pile.add(gl); pile.userData.glow = gl; if (V.gCrack && D.ribs) { const c = new THREE.Mesh(V.gCrack, rem.inMat); c.position.set(0, 0, -D.back); c.rotation.y = rem.crack * mir; gl.add(c); } }
      if (rem.dead && V.gDead) { const d = new THREE.Mesh(V.gDead, rem.smat); d.receiveShadow = true; pile.add(d); }
      pile.rotation.y = rem.yaw; pile.position.set(rem.px, rem.pileY || 0, rem.pz); pile.scale.x = mir; pile.visible = false; rem.grp.add(pile);
    }
    if (V.gWires) { // (the cables whip about the remains' own middle, so they hang in a holder there; their geometry is in the spill's space)
      const holder = (rem.wires = new THREE.Group()), mesh = new THREE.Mesh(V.gWires, plainMat()); mesh.receiveShadow = true; mesh.position.set(rem.px, 0, rem.pz); mesh.rotation.y = rem.yaw; mesh.scale.x = mir; holder.add(mesh); holder.visible = false; rem.grp.add(holder); rem.lows = V.lows;
      if (V.gBead) { rem.beadMat = takeGlow(false); const bm = (rem.beadMesh = new THREE.Mesh(takeBead(V), rem.beadMat)); bm.position.set(rem.px, 0, rem.pz); bm.rotation.y = rem.yaw; bm.scale.x = mir; bm.visible = false; rem.beads = V.beads; rem.bead0 = V.bead0; rem.grp.add(bm); }
    }
    if (rem.cracked) { // it opened before its spill was ready: it starts coming out now
      if (rem.pile) rem.pile.visible = true; if (rem.wires) rem.wires.visible = true; if (rem.beadMesh) rem.beadMesh.visible = true;
      rem.delay = Math.max(rem.delay || 0, rem.t - rem.rupt); rem.beadAt = rem.t - rem.rupt;
    }
  }
  _seat(P, C) { P.C = C; P.g = C.g; P.hg = C.hg; C.g.visible = false; C.g.scale.setScalar(0.01); C.g.rotation.set(0, 0, 0); C.hg.rotation.set(0, 0, 0); C.g.userData.dyn = true; this.g.scene.add(C.g); }

  // The hull has come to rest: its parts (each a mesh over a template's geometry) are written out as one husk, into a pooled buffer.
  _settle(rem) {
    const an = rem.an, solids = [], glows = [];
    rem.grp.updateMatrixWorld(true);
    _m.copy(rem.grp.matrixWorld).invert();
    for (const top of [an.legs, an.body]) if (top) top.traverse((m) => { if (!m.isMesh) return; (m.material === rem.mat ? solids : glows).push(m.geometry, new THREE.Matrix4().multiplyMatrices(_m, m.matrixWorld)); });
    const mk = (items, glow, mat) => { const g = mergeHusk(items, glow, rem.reach || rem.r); if (!g) return null; const mesh = new THREE.Mesh(g, mat); mesh.castShadow = false; mesh.receiveShadow = true; rem.grp.add(mesh); return mesh; };
    rem.husk = mk(solids, false, rem.mat); rem.huskGlow = mk(glows, true, rem.glowMat);
    if (an.legs) rem.grp.remove(an.legs); rem.grp.remove(an.body);
    rem.an = null;
    if (this._dry) return;
    const fx = this.g.fx; fx.dust(rem.x, rem.z, 5, 0.5 + rem.r * 0.2, 2.4 + rem.r); if (rem.boss) fx.shake(0.4);
  }
  // Behind the loading screen: one defeat gone through from end to end, off stage, with a frame standing in the pool: its
  // husk hung, its spill hung, the husk written out, the spill thinned, all of it handed back. The first real defeat then
  // runs code that has already run, takes buffers that already exist, and costs what every later one costs.
  _rehearse() {
    let T = null; for (const q of this.tpls.values()) if (q.kind === 'mech' && q.ready && q.src && q.src.mech && q.src.mech.root && q.spills[this.gore].length) { T = q; break; }
    if (!T) return false;
    const src = T.src, dbg = this.dbg, n0 = this.made;
    this._dry = true; this.dbg = { alive: 0, still: 1 };
    try {
      src.mech.root.updateMatrixWorld(true);
      for (let i = 0; i < 2; i++) {
        const rem = this._new(0, 0, 0, T.r, { sx: 0, sz: 1, dx: 0, dz: 0 }, { boss: false }); this.list.pop(); this.g.scene.remove(rem.grp); rem.T = T;
        this._raiseMech(rem, { e: { type: T.type, def: src.def, mech: src.mech, pal: src.pal, radius: T.r, x: 0, z: 0, y: 0, gy: 0, vx: 0, vz: 0 }, hx: 0, hz: 0 });
        this._settle(rem); this._bake(rem); this._free(rem);
      }
    } catch (err) { report('remains:rehearse', err); }
    this._dry = false; this.dbg = dbg; this.made = n0;
    return true;
  }

  // Once it has gone quiet, and nobody is watching it pour, a remains' crumbs, beads and scraps are let go and its biggest
  // pieces kept, with the cables lying in them: a change of geometry on the spill's mesh (the spill was laid out for it,
  // see pileGen), so going quiet builds nothing. What is left is the husk, what is lit in it, and the spill.
  _bake(rem) {
    rem.baked = true; const V = rem.V, U = rem.pile && rem.pile.userData; if (!V || !U || !U.solid) return;
    if (rem.wires) rem.wires.rotation.set(0, 0, 0);
    if (rem.wires && !rem.wiresDown && Math.abs(rem.pileY || 0) < 0.02) { U.solid.geometry = V.gThinW; rem.wires.scale.set(1, 1, 1); rem.wires.visible = false; rem.wiresIn = true; } // (still up: drawn with the spill from now on; they are shown apart again if they are cut down)
    else U.solid.geometry = V.gThin;
  }

  hurt(rem, d, sx, sz, blast) {
    if (rem.sink || rem.stage >= 3 || rem.an || rem.wait) return;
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
      if (rem.wires && !rem.wiresDown) {
        if (rem.wiresIn && rem.V && rem.pile) { rem.pile.userData.solid.geometry = rem.V.gThin; rem.wires.visible = true; } // (they were being drawn with the spill: shown apart again, lying flat)
        for (let i = 0; i < 3; i++) fx.cableFall(x + rand(-r, r), y + rand(0.3, 1), z + rand(-r, r)); rem.wires.rotation.set(0, 0, 0); rem.wires.scale.set(1, 0.1, 1); rem.wires.position.y = 0.02; rem.wiresDown = true; this._drop(rem, 'beadMesh'); if (rem.beadMat) { giveMat(rem.beadMat); rem.beadMat = null; } fx.sparks(x, y + 0.5, z, 6, 0x9ae8ff, 7);
      }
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
  // Take one of a remains' own meshes away. Nothing is thrown out: a husk's buffer and a set of bead colours go back where they came from.
  _drop(rem, key) { const m = rem[key]; if (!m) return; if (key === 'husk' || key === 'huskGlow') giveHusk(m.geometry); else if (key === 'beadMesh' && rem.V) rem.V.beadFree.push(m.geometry); if (m.parent) m.parent.remove(m); rem[key] = null; }

  // Area attacks only scuff a husk (they come from the hostiles' big moves, all fight long); the player's own fire is what takes one apart.
  blast(x, z, r, dmg) { for (const rem of this.list) { const d = Math.hypot(rem.x - x, rem.z - z); if (d < r + rem.r * 0.6) this.hurt(rem, dmg * 0.1 * (1 - 0.5 * d / (r + rem.r)), rem.x, rem.z, true); } }

  // Survivors still lying out, for anything that wants to guard or fetch them: [{ x, z }].
  survivors() { if (this._survF !== this.frame) { this._survF = this.frame; const out = (this._surv = []); for (const P of this.pilots) if (P.st === 3) out.push({ x: P.g.position.x, z: P.g.position.z }); } return this._surv; } // (asked for by several things every frame: worked out once a frame)
  // The fight is over: whoever is still lying out is brought in.
  collect() { for (const P of this.pilots) if (P.st >= 1 && P.st <= 3) { P.st = 4; P.t = 0; this._count(P, true); } }
  _count(P, quiet) { const g = this.g; g.stats.recovered = (g.stats.recovered || 0) + 1; this.found++; if (!quiet) { snd(g.audio, 'found'); if (g.floatText) g.floatText(P.g.position.x, P.g.position.y + 1.6, P.g.position.z, 'RECOVERED', 'good'); } }
  // how high the spill stands under a point in the world
  _spillY(rem, wx, wz) { if (!rem || rem.gone || !rem.sp || !rem.pile || !rem.smat || rem.sink || rem.stage >= 3) return 0; const dx = wx - rem.x - rem.px, dz = wz - rem.z - rem.pz, cy = Math.cos(rem.yaw), sy = Math.sin(rem.yaw); return rem.sp.hAt(dx * cy - dz * sy, dx * sy + dz * cy) * 0.8 * clamp01(rem.smat.userData.grow.value) * rem.pile.scale.y; }

  // Somebody alive in it. It does not get up: it drags itself clear of the mass, a body length at a time, and stops.
  _pilot(P, dt) {
    const g = this.g, G = P.g, rem = P.rem, w = g.world; P.t += dt;
    const gy = (x, z) => (w && w.heightAt ? w.heightAt(x, z) || 0 : rem.y) + this._spillY(rem, x, z);
    if (!G && P.st > 0) { this._freePilot(P); return; }
    if (P.st === 0) {
      if (!G) { const have = P.T && P.T.crit[P.head]; if (have && have.length) this._seat(P, have.pop()); return; } // (whoever it is, is still being made)
      if (!rem.gone && (rem.t < P.wake || rem.an || rem.wait)) return;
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
        P.ring = new THREE.Mesh(this._ringGeo(P.sc), takeRing()); P.ring.scale.set(1, 1, 1); P.ring.rotation.x = Math.PI / 2; P.ring.position.set(G.position.x, (w && w.heightAt ? w.heightAt(G.position.x, G.position.z) || 0 : rem.y) + 0.09, G.position.z); g.scene.add(P.ring);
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
  // Whoever it was goes back to its kind's template, to be the next one of that kind; its marker's material goes back to the pool.
  _freePilot(P) {
    P.st = 5; const C = P.C, T = P.T;
    if (C) { if (C.g.parent) C.g.parent.remove(C.g); C.g.visible = false; if (!this.gone && T && this.tpls.get(T.key) === T) (T.crit[P.head] || (T.crit[P.head] = [])).push(C); else { C.body.geometry.dispose(); C.head.geometry.dispose(); } P.C = null; }
    if (P.ring) { giveMat(P.ring.material); if (P.ring.parent) P.ring.parent.remove(P.ring); P.ring = null; }
  }
  _ringGeo(sc) { const k = Math.round(sc * 100), R = this.rings || (this.rings = new Map()); let g = R.get(k); if (!g) { g = new THREE.TorusGeometry(0.62 * sc, 0.035, 4, 20); R.set(k, g); } return g; }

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
    if (g.ways && g.ways.idle) g.ways.idle(dt); // a fallen husk may be stood back up by a support or an elite near it (entries-story.js `raise`)
    this.frame++; this.playing = true;
    if (this._parked) { if (this._parked.parent) this._parked.parent.remove(this._parked); this._parked = null; } // (the templates were parked in the scene for the warm-up: prepSteps)
    this._serve(); // defeats waiting their turn to be raised
    // the colour drains for a moment when one goes
    if (this._sat > 0) { const u = g.px && g.px.composeMat && g.px.composeMat.uniforms && g.px.composeMat.uniforms.sat; if (u) { if (this._sat0 === undefined || this._satDone) { this._sat0 = u.value; this._satDone = false; } this._sat -= dt; u.value = this._sat0 * (1 - 0.5 * clamp01(this._sat / 0.55)); if (this._sat <= 0) { u.value = this._sat0; this._satDone = true; } } else this._sat = 0; }
    for (let i = this.pilots.length - 1; i >= 0; i--) { const P = this.pilots[i]; if (P.st < 5) this._pilot(P, dt); if (P.st >= 5) this.pilots.splice(i, 1); }
    const shots = g.proj && g.proj.list, shotGrid = g.proj && g.proj.playerShotGrid, cam = g.cam;
    let liveAn = 0;
    for (let k = 0; k < list.length; k++) if (list[k].an && !list[k].sink) liveAn++;
    for (let i = list.length - 1; i >= 0; i--) {
      const rem = list[i];
      if (rem.wait) { if (rem.sink) { this._free(rem); list.splice(i, 1); } continue; } // not raised yet: what was defeated stands as it is, and its clock has not started
      if (rem.grp && !rem.boss && cam) rem.grp.visible = Math.abs(rem.x - cam.x) < 34 && Math.abs(rem.z - cam.z) < 34;
      if (rem.pileWait) { const Tp = rem.pileWait, V = Tp.failed ? null : this._pickPile(Tp, rem.D); if (V || Tp.failed || Tp.spills[rem.D.gore].length) { Tp.rush = Math.max(0, Tp.rush - 1); rem.pileWait = null; if (V) { this._hangPile(rem, V); this.stat.shared++; } else if (!Tp.failed) { this.stat.built++; this._job({ rush: 1 }, 1, this._ownPile(rem, rem.D, null), 'pile'); this._kick(); } } } // its kind's spill has just been finished
      rem.t += dt; const t = rem.t, an = rem.an, R0 = rem.rupt;
      if (rem.asleep && !rem.sink) {
        // gone quiet for good: nothing about it moves any more but the ember inside it, and shots still chew at it
        if (rem.inMat) { const fl = Math.random() < 0.02 ? 0.35 : 1, v = 0.34 * fl * (0.9 + 0.1 * Math.sin(t * 3.3)); rem.inMat.color.setRGB(v, v, v * 0.75); }
        if (shots && shots.length && rem.stage < 3) {
          const rh = rem.r * 0.7, rr = rh * rh;
          const cand = shotGrid ? shotGrid.queryBox(rem.x - rh, rem.z - rh, rem.x + rh, rem.z + rh) : shots;
          for (let j = 0; j < cand.length; j++) { const p = cand[j]; if (p.team !== 0 || p.dead || p._rm === rem.id) continue; const dx = p.x - rem.x, dz = p.z - rem.z; if (dx * dx + dz * dz < rr && p.y - rem.y < rem.H + 0.8) { p._rm = rem.id; this.hurt(rem, (p.dmg || 6) * 0.6, p.x, p.z); if (rem.stage >= 3) break; } }
        }
        if (rem.life !== Infinity && t > rem.life) rem.sink = 1.4;
        continue;
      }
      if (an) {
        const rushSettle = an.kind === 'mech' && liveAn > 3 && t > R0 + 0.35 && this._settled !== this.frame;
        const T = rushSettle ? t : an.T, e1 = rushSettle ? 1 : bounce(clamp01((t - R0 * 0.6) / (an.T - R0 * 0.6 - 0.1))), pre = clamp01(t / R0), wob = rushSettle ? 0 : Math.sin(t * 41) * 0.05 * (1 - e1) * (1 + pre * (t < R0 ? 2 : 0));
        if (an.kind === 'mech') {
          const bulge = rushSettle ? 1 : t < R0 ? 1 + 0.09 * pre * pre * (0.7 + 0.3 * Math.sin(t * 50)) : 1 + 0.09 * Math.max(0, 1 - (t - R0) / 0.12); // pressure behind the plates, let go all at once
          if (an.legs) { an.legs.scale.set(1 + 0.2 * e1, lerp(1, 0.42, e1), 1 + 0.2 * e1); an.legs.quaternion.setFromAxisAngle(an.ax, an.legTilt * e1 + wob * 0.4); }
          an.body.position.set(an.bp.x + an.slide.x * e1, an.bp.y - an.drop * e1, an.bp.z + an.slide.z * e1); an.body.scale.setScalar(bulge);
          _q.setFromAxisAngle(an.ax, an.lean * e1 + wob); _q2.setFromAxisAngle(an.f, an.roll * e1 + wob * 0.6); an.body.quaternion.copy(_q).multiply(_q2);
          for (const p of an.plates) {
            const k = rushSettle ? 1 : clamp01((t - p.at) / p.dur), e = k <= 0 ? 0 : backOut(k);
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
        if (t >= T && this._settled !== this.frame) { this._settled = this.frame; this._settle(rem); } // (one a frame: hulls that came down together are written out on frames that follow one another)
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
      if (rem.wires && rem.cracked && !rem.wiresDown && !rem.wiresIn) { const tw = t - R0 - (rem.beadAt || 0); if (tw < 1.8) { const k = Math.exp(-tw * 2.4); rem.wires.rotation.set(Math.sin(tw * 19) * 0.2 * k, Math.sin(tw * 13) * 0.12 * k, Math.cos(tw * 16) * 0.2 * k); rem.wires.scale.set(1, 1 + 0.45 * k, 1); } else if (rem.wires.rotation.x !== 0) { rem.wires.rotation.set(0, 0, 0); rem.wires.scale.set(1, 1, 1); } }
      // the Chorus letting go: its light runs down each cable, bead by bead, and goes out
      if (rem.beadMesh && rem.cracked) {
        const col = rem.beadMesh.geometry.attributes.color, arr = col.array, b0 = rem.bead0, n = rem.beads.length, per = arr.length / n, tb = t - R0 - (rem.beadAt || 0);
        if (tb > 0.6 + (rem.beads[n - 1] || 0) * 0.75 + 0.7) { this._drop(rem, 'beadMesh'); giveMat(rem.beadMat); rem.beadMat = null; }
        else if (((this.frame + rem.id) & 1) === 0) {
          for (let j = 0; j < n; j++) { const die = 0.6 + rem.beads[j] * 0.75, k = tb < die ? 0.55 + 0.45 * Math.sin(tb * 14 - rem.beads[j] * 2.2) : Math.max(0, 1 - (tb - die) / 0.4) * (Math.random() < 0.4 ? 0.3 : 1); const o = j * per; for (let q = 0; q < per; q++) arr[o + q] = b0[o + q] * k; }
          col.needsUpdate = true;
        }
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
          if (pickN < 0.4 && rem.sp.leaks.length) { const L = pick(rem.sp.leaks), l0 = L[0] * (rem.mir || 1); lx = rem.px + l0 * cy + L[2] * sy; lz = rem.pz + L[2] * cy - l0 * sy; ly = L[1]; c = Math.random() < 0.5 && this.gore >= 2 ? GORE : BILE; }
          else if (pickN < 0.7 && rem.lows && rem.lows.length && rem.wires && !rem.wiresDown) { const L = pick(rem.lows), l0 = L.x * (rem.mir || 1); lx = rem.px + l0 * cy + L.z * sy; lz = rem.pz + L.z * cy - l0 * sy; ly = L.y; }
          else { lx = rem.px - rem.plan.sx * rem.r * 0.4 + rand(-0.4, 0.4) * rem.r; lz = rem.pz - rem.plan.sz * rem.r * 0.4 + rand(-0.4, 0.4) * rem.r; ly = rem.H * rand(0.7, 1.1); c = rem.foodCols ? pick(rem.foodCols) : SLIME; }
          fx.sparks(rem.x + lx, rem.y + ly, rem.z + lz, 1, c, 0.6); if (Math.random() < 0.25) snd(g.audio, 'drip', 0.5);
        }
        // a bubble comes up through it and breaks
        rem.bubT -= dt;
        if (rem.bubT <= 0 && rem.sp && rem.sp.bubbles.length && tr > 2) {
          rem.bubT = rand(1.3, 3.4); const B = pick(rem.sp.bubbles), b0 = B[0] * (rem.mir || 1), cy = Math.cos(rem.yaw), sy = Math.sin(rem.yaw), wx = rem.x + rem.px + b0 * cy + B[2] * sy, wz = rem.z + rem.pz + B[2] * cy - b0 * sy;
          fx.sparks(wx, rem.y + B[1] + 0.08, wz, 2, this.gore >= 2 ? pick([SLIME, BILE, 0xe8c896]) : 0xc8c0a0, 1.4); if (fx.ring) fx.ring(wx, wz, 0.04, 0.2 + rem.r * 0.06, 0.3, 0xd8dc9a, 1.2, rem.y + B[1] + 0.04); snd(g.audio, 'drip', 0.7);
        }
      }
      if (!rem.baked && !an && rem.cracked && (rem.dark || !rem.glowMat) && (!rem.smat || rem.smat.userData.grow.value >= 1.3) && tr > 6.5 * rem.slow && !rem.beadMesh && !rem.sink) this._bake(rem);
      // shots pass through and chew at it; they are never stopped
      if (shots && shots.length && !an && rem.stage < 3 && !rem.sink) {
        const rh = rem.r * 0.7, rr = rh * rh;
        const cand = shotGrid ? shotGrid.queryBox(rem.x - rh, rem.z - rh, rem.x + rh, rem.z + rh) : shots;
        for (let j = 0; j < cand.length; j++) { const p = cand[j]; if (p.team !== 0 || p.dead || p._rm === rem.id) continue; const dx = p.x - rem.x, dz = p.z - rem.z; if (dx * dx + dz * dz < rr && p.y - rem.y < rem.H + 0.8) { p._rm = rem.id; this.hurt(rem, (p.dmg || 6) * 0.6, p.x, p.z); if (rem.stage >= 3) break; } }
      }
      if (rem.life !== Infinity && t > rem.life && !rem.sink) rem.sink = 1.4;
      if (rem.baked && !rem.sink && tr > 36 * rem.slow && (!rem.smat || rem.smat.userData.grow.value >= 1.3)) rem.asleep = true; // everything about it has run its course
      if (rem.sink) {
        const sc0 = rem.sc0 || 1;
        rem.sink -= dt; rem.grp.position.y -= dt * (0.5 + rem.r * 0.5); const k = Math.max(0.02, rem.sink / 1.4); rem.grp.scale.set(sc0, sc0 * k, sc0);
        if (rem.sink <= 0) { this._free(rem); list.splice(i, 1); }
      }
    }
    if (this.g.state !== 'won' || this.setPiece) this._kick(); // building ahead: handed to the slice scheduler
    this._raised = 0; this._raiseMs = 0;
  }

  // A remains goes: its meshes are taken down and everything it borrowed is handed back. Its kind's template is not touched.
  _free(rem) {
    if (rem.wait) { const w = rem.wait; rem.wait = null; this._release(w); }
    if (rem.rushing && rem.T) { rem.rushing = false; rem.T.rush = Math.max(0, rem.T.rush - 1); }
    if (rem.pileWait) { rem.pileWait.rush = Math.max(0, rem.pileWait.rush - 1); rem.pileWait = null; }
    this._drop(rem, 'husk'); this._drop(rem, 'huskGlow'); this._drop(rem, 'beadMesh');
    if (rem.grp.parent) rem.grp.parent.remove(rem.grp);
    for (const k of ['mat', 'glowMat', 'beadMat', 'smat', 'inMat']) if (rem[k]) { giveMat(rem[k]); rem[k] = null; }
    if (rem.V && rem.V.own) scrapPile(rem.V); rem.V = null; rem.sp = null; rem.pile = null; rem.wires = null;
    if (rem.T && rem.T.once) this._scrap(rem.T);
    rem.gone = true;
  }
  // A template goes (the mission is over, or it was made for one remains): this is where its geometry is let go.
  _scrap(T) {
    for (const S of T.stages) scrapStage(S); T.stages.length = 0;
    for (const L of T.spills) { for (const V of L) scrapPile(V); L.length = 0; }
    for (const h in T.crit) { for (const C of T.crit[h]) { C.body.geometry.dispose(); C.head.geometry.dispose(); } T.crit[h].length = 0; }
    T.cap = null; T.src = null; T.failed = true; this.tpls.delete(T.key);
  }
  dispose() {
    this.gone = true; this.jobs.length = 0; this.queue.length = 0;
    for (const rem of this.list) this._free(rem); this.list.length = 0;
    for (const P of this.pilots) this._freePilot(P); this.pilots.length = 0;
    for (const T of [...this.tpls.values()]) this._scrap(T);
    if (this.rings) { for (const g of this.rings.values()) g.dispose(); this.rings.clear(); }
    if (this._sat0 !== undefined && !this._satDone) { const u = this.g.px && this.g.px.composeMat && this.g.px.composeMat.uniforms && this.g.px.composeMat.uniforms.sat; if (u) u.value = this._sat0; }
  }
}

// Everything a remains can show, one of each, for the warm-up (core/warm.js): a husk and its lit insides (two-sided, and
// casting a shadow as a husk does while it comes down), a spill, the lit parts of one, cables, whoever was inside, and the
// marker over a survivor. Drawn once behind the loading screen so no shader is compiled at the first defeat.
let WARM = null, WARM_LIT = null;
const warmLit = () => WARM_LIT || (WARM_LIT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
export function remainsWarm() {
  if (WARM) return WARM; // (made once and kept: its materials are never given back, so the programs they hold are never let go)
  const grp = (WARM = new THREE.Group()), b = new Builder(); b.box('M', 0.2, 0.2, 0.2, 0, 0.1, 0); b.gbox('G', 2, 0.1, 0.1, 0.1, 0, 0.3, 0);
  const built = b.build(plainMat(), { shadow: false }), solid = built.userData.solid.geometry, lit = built.userData.glow.geometry, spill = solid.clone(); still(spill);
  const add = (geo, mat, shadow) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !!shadow; m.receiveShadow = true; grp.add(m); };
  // The shadow pass draws everything with one shared depth material and only looks at an object's sidedness when the KIND
  // of object changes (skinned, plain, instanced). A husk part is two-sided and is drawn among live frames, which are
  // skinned: so a skinned caster goes in just ahead of the husk here, and the two-sided depth program is made now.
  { const sg = solid.clone(), n = sg.attributes.position.count, w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1;
    sg.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4), 4)); sg.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
    const bone = new THREE.Bone(), sk = new THREE.SkinnedMesh(sg, plainMat()); sk.add(bone); sk.bind(new THREE.Skeleton([bone])); sk.castShadow = true; sk.frustumCulled = false; grp.add(sk); }
  add(solid, huskMatFrom(plainMat(), HUSK_DARK, 0.2), true); add(lit, takeGlow(true)); add(lit, warmLit()); add(spill, takeSpill(true)); add(solid, plainMat()); add(solid, critMat()); add(new THREE.TorusGeometry(0.3, 0.03, 4, 8), takeRing());
  return grp;
}
// The warm-up: one of everything a remains shows, then (war layer) the templates of every kind of frame standing ready.
warm.add('remains', function* (ctx) {
  const R = ctx && ctx.battle && ctx.battle.remains; if (!R) return;
  yield remainsWarm();
  yield* R.preload();
});
