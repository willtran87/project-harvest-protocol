// @ts-check
// Scenery: everything that makes a level a place rather than a floor plan.
// Living water (ripples, reflected flashes), weather (rain, wet ground, fog banks, wind), ground that reacts (tufts, litter),
// floor art per district, the world beyond the edge, and the sky over it. One colour script per mission and layer drives the mood.
// Each feature can be switched off with world.lookFlags = { water, weather, backdrop, sky, tufts, floor }.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder, toonMat } from '../gfx/build.js';
import { floorPattern, decalTexture, FLOOR_KINDS } from '../gfx/textures.js';
import { makeRng } from '../core/util.js';
import { buildSkyline } from './skyline.js';

// ---- colour scripts: one dominant mood per mission, keyed by mission seed; [market, war] ----
// grade: screen tint; fog: haze / void colour; accent: floor art and trim; rain 0..1 standing drizzle; banks: fog banks; wind 0..1;
// flakes: what drifts down; gloss: floor that is always a little wet (polished steel, a hosed-down dock)
export const SCRIPT = {
  11: [{ mood: 'Butter morning', grade: [1.05, 1.0, 0.92], fog: 0xfff0d2, accent: 0xff8a5a, ink: 0xc86a3a, rain: 0, banks: 0, wind: 0.45, flakes: 'petal', gloss: 0 },
    { mood: 'Cold start', grade: [0.84, 0.98, 1.17], fog: 0x2a4854, accent: 0x2ee6ff, ink: 0x0c5a6a, rain: 0, banks: 2, wind: 0.35, flakes: 'ash', gloss: 0.1 }],
  23: [{ mood: 'Seaside picnic', grade: [1.04, 1.01, 0.95], fog: 0xfdf0dc, accent: 0x5ab8b0, ink: 0x3a8a84, rain: 0.14, banks: 1, wind: 0.55, flakes: null, gloss: 0.3 },
    { mood: 'Oil tide', grade: [0.8, 1.07, 0.95], fog: 0x143a32, accent: 0x4affc0, ink: 0x0a5a44, rain: 0.5, banks: 3, wind: 0.7, flakes: 'ash', gloss: 0.45 }],
  37: [{ mood: 'Candyfloss noon', grade: [1.06, 0.98, 1.04], fog: 0xffe4f0, accent: 0xff6aa8, ink: 0xc8487a, rain: 0, banks: 0, wind: 0.5, flakes: 'confetti', gloss: 0 },
    { mood: 'Carnival lockdown', grade: [1.1, 0.84, 1.17], fog: 0x3a204c, accent: 0xff3ad8, ink: 0x6a1a7a, rain: 0, banks: 2, wind: 0.4, flakes: 'ash', gloss: 0.15 }],
  41: [{ mood: 'Copper kitchen', grade: [1.06, 1.0, 0.9], fog: 0xf4e0c0, accent: 0xe8a23a, ink: 0x2f8a88, rain: 0, banks: 1, wind: 0.15, flakes: 'flour', gloss: 0.4 },
    { mood: 'Sterile line', grade: [0.92, 1.1, 0.94], fog: 0x24382c, accent: 0x8dff6a, ink: 0x2a6a3a, rain: 0, banks: 2, wind: 0.1, flakes: null, gloss: 0.55 }],
  53: [{ mood: 'Winter market', grade: [1.04, 0.99, 0.98], fog: 0xfff0e4, accent: 0xffb0c8, ink: 0xffb4d0, rain: 0, banks: 1, wind: 0.45, flakes: 'snow', gloss: 0.15 },
    { mood: 'Signal peak', grade: [0.84, 0.92, 1.22], fog: 0x1e2a52, accent: 0x6a8aff, ink: 0x2a3a9a, rain: 0, banks: 3, wind: 0.9, flakes: 'snow', gloss: 0.2 }],
  67: [{ mood: 'Saffron dusk', grade: [1.1, 0.98, 0.86], fog: 0xffd8a8, accent: 0xe85a2a, ink: 0xa83a1a, rain: 0, banks: 1, wind: 0.6, flakes: 'spice', gloss: 0 },
    { mood: 'Ember market', grade: [1.16, 0.9, 0.8], fog: 0x40200c, accent: 0xff7a1a, ink: 0x8a3a0a, rain: 0, banks: 2, wind: 0.5, flakes: 'ember', gloss: 0 }],
  71: [{ mood: 'Parade evening', grade: [1.1, 0.96, 0.92], fog: 0xffd4b8, accent: 0x3ac8b8, ink: 0x1a8a7a, rain: 0, banks: 0, wind: 0.55, flakes: 'confetti', gloss: 0 },
    { mood: 'Convoy night', grade: [0.95, 0.94, 1.16], fog: 0x1c2046, accent: 0x2ee6ff, ink: 0x0c5a6a, rain: 0.35, banks: 2, wind: 0.6, flakes: 'ash', gloss: 0.3 }],
  83: [{ mood: 'Jade steam', grade: [0.98, 1.06, 0.96], fog: 0xe4f4e0, accent: 0x2ab88a, ink: 0x1a7a5a, rain: 0, banks: 2, wind: 0.15, flakes: 'flour', gloss: 0.45 },
    { mood: 'Pressure hall', grade: [1.12, 0.98, 0.82], fog: 0x3a2a14, accent: 0xff9a2a, ink: 0x8a4a0a, rain: 0, banks: 3, wind: 0.1, flakes: 'ember', gloss: 0.5 }],
  97: [{ mood: 'Lantern night', grade: [1.04, 0.94, 1.06], fog: 0xe8d0f0, accent: 0xd87aa0, ink: 0x9a4a6a, rain: 0.12, banks: 1, wind: 0.45, flakes: 'confetti', gloss: 0.2 },
    { mood: 'Acid festival', grade: [1.0, 1.12, 0.78], fog: 0x24380e, accent: 0x9aff3a, ink: 0x3a7a0a, rain: 0.45, banks: 2, wind: 0.6, flakes: 'ash', gloss: 0.35 }],
  101: [{ mood: 'Candlelit vault', grade: [1.1, 0.95, 1.02], fog: 0xf6dcf0, accent: 0xc87ad8, ink: 0x8a4a9a, rain: 0, banks: 2, wind: 0.2, flakes: 'petal', gloss: 0.4 },
    { mood: 'Final gate', grade: [1.16, 0.82, 1.1], fog: 0x34103e, accent: 0xff2a9a, ink: 0x7a0a5a, rain: 0, banks: 3, wind: 1.0, flakes: 'ember', gloss: 0.25 }],
};
const FLAKES = { // [colours, size, fall speed, flutter, glow-ish (brighter)]
  petal: [[0xffb0c8, 0xffd8e4, 0xfff0a0], 0.13, 0.9, 1.4], confetti: [[0xff5a7a, 0x4ac8ff, 0xffd84a, 0x8dff6a], 0.11, 1.1, 1.8], flour: [[0xfff6e8, 0xf4e8d0], 0.07, 0.4, 0.8],
  snow: [[0xffffff, 0xdcecff], 0.1, 1.2, 1.0], spice: [[0xe8a23a, 0xc8502a, 0xffd84a], 0.07, 0.5, 1.2], ash: [[0x8a8a90, 0x5a5a60, 0xb0b0b4], 0.09, 0.7, 1.0], ember: [[0xff7a1a, 0xffc24a, 0x8a8a90], 0.08, -0.5, 1.6],
};

/** @type {THREE.DataTexture | null} */ let _sceneryBlobTex = null;
function blobTex() { // a soft round blob: fog banks, clouds, light pools, worn ground (cached once across missions)
  if (_sceneryBlobTex) return _sceneryBlobTex;
  const S = 64, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2), a = Math.max(0, 1 - r); const k = (y * S + x) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.round(255 * a * a * (3 - 2 * a)); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  t.dispose = () => {};
  _sceneryBlobTex = t;
  return t;
}
function mixHex(a, b, t) { const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255; return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t); }
function quadGeo(quads, y, uvScale) { // merged indexed flat quads [x0, x1, z0, z1] with world-space UVs (4 verts/quad)
  const n = quads.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), uv = new Float32Array(n * 8);
  const idx = n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6);
  let i = 0, j = 0, ii = 0, v0 = 0;
  for (const [x0, x1, z0, z1] of quads) {
    pos[i] = x0; pos[i + 1] = y; pos[i + 2] = z0; nor[i + 1] = 1; i += 3; uv[j++] = x0 * uvScale; uv[j++] = z0 * uvScale;
    pos[i] = x0; pos[i + 1] = y; pos[i + 2] = z1; nor[i + 1] = 1; i += 3; uv[j++] = x0 * uvScale; uv[j++] = z1 * uvScale;
    pos[i] = x1; pos[i + 1] = y; pos[i + 2] = z1; nor[i + 1] = 1; i += 3; uv[j++] = x1 * uvScale; uv[j++] = z1 * uvScale;
    pos[i] = x1; pos[i + 1] = y; pos[i + 2] = z0; nor[i + 1] = 1; i += 3; uv[j++] = x1 * uvScale; uv[j++] = z0 * uvScale;
    idx[ii++] = v0; idx[ii++] = v0 + 1; idx[ii++] = v0 + 2;
    idx[ii++] = v0; idx[ii++] = v0 + 2; idx[ii++] = v0 + 3;
    v0 += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

const WET_VERT = /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const WET_FRAG = /* glsl */`
uniform float time; uniform float uWet; uniform float uExt; uniform float uWar; uniform sampler2D uMask; uniform vec3 uSky; uniform vec4 uLit[4]; uniform vec3 uLitC[4]; varying vec3 vW;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  if (uWet < 0.02) discard;
  vec2 p = floor(vW.xz * 6.0) / 6.0;
  vec2 uv = p / (2.0 * uExt) + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
  if (texture2D(uMask, uv).g < 0.55) discard;
  float n = sin(p.x * 0.35 + sin(p.y * 0.27) * 2.0) * sin(p.y * 0.41 + sin(p.x * 0.19) * 2.0) * 0.5 + 0.5;
  float pth = 1.0 - uWet * (uWar > 0.5 ? 0.62 : 0.38);
  float puddle = 0.0;
  if (n * 0.8 >= pth - 0.2) {
    float n2 = sin(p.x * 1.3 + p.y * 0.9) * sin(p.x * 0.7 - p.y * 1.7) * 0.5 + 0.5;
    puddle = step(pth, n * 0.8 + n2 * 0.2);
  }
  vec3 col = uWar > 0.5 ? vec3(0.02, 0.04, 0.09) : vec3(0.075, 0.04, 0.035); float a = uWet * (uWar > 0.5 ? 0.2 : 0.24);
  float lit = 0.0; vec3 lc = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec4 L = uLit[i];
    if (L.w <= 0.0) break;
    if (L.z > 0.0) {
      vec2 dq = p - L.xy; float q2 = dot(dq, dq);
      if (q2 < L.z * L.z) {
        float g = L.w * (1.0 - smoothstep(0.0, L.z, sqrt(q2)));
        lit += g; lc += uLitC[i] * g;
      }
    }
  }
  if (puddle > 0.5) {
    col = uSky * (0.55 + 0.25 * sin(p.x * 0.8 + p.y * 0.6 + time * 0.7)); a = uWet * (uWar > 0.5 ? 0.42 : 0.8);
    if (hash(floor(p * 0.9) + floor(time * 3.0)) > 0.95) { col = uSky * 1.25; a = uWet * 0.7; }
    if (lit > 0.001) {
      float sp = step(0.4, hash(floor(p * 3.0) + floor(time * 8.0)));
      col += lc * (0.5 + 0.5 * sp); a = max(a, min(0.9, lit * 0.9));
    }
  } else if (lit > 0.001) { col += lc * 0.25; a = max(a, min(0.4, lit * 0.3 * uWet)); }
  gl_FragColor = vec4(col, a);
}`;

export function buildScenery(scene, W, C) {
  const { seed, opts, P, horror, sdf, half, disposables } = C;
  const ti = horror ? 1 : 0, rng = makeRng(seed * 331 + ti * 17 + 5);
  const S = (SCRIPT[seed] || SCRIPT[11])[ti];
  const F = W.lookFlags, U = W.waterU, isWater = W.shape && W.shape.edge === 'water';
  const add = (o) => { o.userData.keepOutside = true; o.userData.dyn = true; scene.add(o); return o; };
  const keep = (...d) => { for (const x of d) if (x && x.dispose) disposables.push(x); return d[0]; };
  const night = horror ? 1 : ({ lantern: 0.8, dusk: 0.5, evening: 0.2 }[opts.tod] || 0);
  if (U) U.uNight.value = night;
  const blob = keep(blobTex());
  const dummy = new THREE.Object3D(), tmpC = new THREE.Color(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const G = {}; // feature groups, so a flag can hide a whole feature
  const grp = (k) => (G[k] = G[k] || add(new THREE.Group()));
  const hsh = (x, z) => ((Math.imul((x | 0) + 9000, 73856093) ^ Math.imul((z | 0) + 9000, 19349663)) >>> 0) / 4294967296;
  const spot = (s0, s1, tries = 50) => { for (let i = 0; i < tries; i++) { const x = rng.range(-half, half), z = rng.range(-half, half), s = sdf(x, z); if (s > s0 && s < s1) return [x, z]; } return null; };
  const distAt = (x, z) => (W.districtAt ? W.districtAt(x, z) : null);
  const layer1 = (m) => { m.layers.set(1); m.frustumCulled = false; m.castShadow = false; return m; };

  // the mood: void colour and sunlight lean toward the script
  try {
    if (scene.background && scene.background.isColor && !(opts.bg && opts.bg[ti] !== undefined)) scene.background.lerp(tmpC.set(S.fog), horror ? 0.35 : 0.3);
    if (W.indoor && scene.background && scene.background.isColor) scene.background.set(horror ? 0x08090c : 0x2a201d); // a kitchen: the dark above and beyond its walls, not sky
    const sun = W.lights && W.lights.sun; if (sun) sun.color.lerp(tmpC.setRGB(S.grade[0], S.grade[1], S.grade[2]), 0.3);
  } catch (e) { report('scenery:lighting', e); /* lighting is not ours to break */ }
  const sky = new THREE.Color(S.fog).lerp(new THREE.Color(horror ? S.accent : 0xffffff), horror ? 0.35 : 0.4);

  // =================================================================================================
  // floor art: a tile pattern per district, painted decals, worn paths between districts
  if (F.floor !== false) {
    const g = grp('floor');
    const D = W.districts || [];
    D.forEach((d, di) => {
      const kind = FLOOR_KINDS[(di * 3 + (seed % 7) + ti * 2) % FLOOR_KINDS.length];
      const base = d.tint !== undefined ? d.tint : S.accent;
      const tex = keep(floorPattern(horror && (kind === 'checker' || kind === 'scallop') ? 'grate' : kind, [mixHex(base, S.ink, 0.55), mixHex(base, S.accent, 0.6)], seed + di));
      const quads = [], r = (d.r || 22) * 0.78, x0 = Math.floor(d.x - r), x1 = Math.ceil(d.x + r), z0 = Math.floor(d.z - r), z1 = Math.ceil(d.z + r);
      for (let z = z0; z < z1; z++) { let run = null; for (let x = x0; x <= x1; x++) { const cx = x + 0.5, cz = z + 0.5; const on = x < x1 && Math.hypot(cx - d.x, cz - d.z) < r + Math.sin(Math.atan2(cz - d.z, cx - d.x) * 5 + di) * 1.6 && sdf(cx, cz) > 1.3 && distAt(cx, cz) === d; if (on && run === null) run = x; else if (!on && run !== null) { quads.push([run, x, z, z + 1]); run = null; } } }
      if (!quads.length) return;
      const m = layer1(new THREE.Mesh(keep(quadGeo(quads, 0.004, 1 / 4)), keep(new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: horror ? 0.5 : 0.42, depthWrite: false }))));
      m.receiveShadow = true; m.renderOrder = 1; g.add(m);
    });
    // decals: one instanced sheet per kind
    const flat = keep(new THREE.PlaneGeometry(1, 1)); flat.rotateX(-Math.PI / 2);
    const plan = /** @type {[string, number, number, number, number][]} */ (horror
      ? [['manhole', 12, 2.2, 1.5, 99], ['drain', 12, 1.8, 0.8, 4], ['arrow', 10, 2.6, 1.5, 99], ['number', 8, 3.2, 2, 99], ['stain', 16, 3.4, 1.2, 99], ['cross', 6, 4.5, 1.6, 6]]
      : [['manhole', 8, 2.0, 1.5, 99], ['drain', 10, 1.7, 0.8, 4], ['chalk', 10, 2.4, 1.2, 6], ['cross', 8, 4.5, 1.6, 6], ['compass', 5, 4.2, 3, 99], ['stain', 10, 2.6, 1.2, 99], ['arrow', 6, 2.4, 1.5, 99]]);
    let yy = 0.034;
    for (const [kind, n, size, s0, s1] of plan) {
      const cols = kind === 'stain' ? [horror ? 0x08080c : mixHex(S.ink, 0x6a4a2a, 0.5), horror ? 0x14141a : mixHex(S.accent, 0xfff0d0, 0.4)] : kind === 'chalk' || kind === 'cross' || kind === 'arrow' || kind === 'number' ? [horror ? mixHex(S.accent, 0xffd84a, 0.5) : 0xfff8ec, S.accent] : [horror ? 0x2a2e36 : 0x7a7068, horror ? 0x0c0e12 : 0x4a423c];
      const mat = keep(new THREE.MeshLambertMaterial({ map: keep(decalTexture(kind, cols, seed + n)), transparent: true, opacity: kind === 'stain' ? 0.4 : 0.8, depthWrite: false, alphaTest: 0.05 }));
      const im = layer1(new THREE.InstancedMesh(flat, mat, n)); let k = 0;
      for (let i = 0; i < n; i++) { const p = spot(Math.max(s0, size * 0.64), Math.max(s1, size * 0.64 + 1.5)); if (!p || (W.plan && (W.plan.at(p[0], p[1]) & (2 | 4)))) continue; dummy.position.set(p[0], yy, p[1]); dummy.rotation.set(0, kind === 'chalk' || kind === 'stain' ? rng.range(0, 6.283) : (rng.int(0, 3) * Math.PI) / 2, 0); const sc = size * rng.range(0.85, 1.2); dummy.scale.set(sc, 1, sc); dummy.updateMatrix(); im.setMatrixAt(k++, dummy.matrix); }
      im.count = k; im.instanceMatrix.needsUpdate = true; im.renderOrder = 2; im.receiveShadow = true; g.add(im); yy += 0.002;
    }
    // worn paths: where feet (or treads) have gone between the quarters
    if (D.length > 1) {
      const pts = [];
      for (let i = 0; i < D.length; i++) { const a = D[i], b = D[(i + 1) % D.length], L = Math.hypot(b.x - a.x, b.z - a.z); for (let t = 0; t < L; t += 2.2) { const x = a.x + ((b.x - a.x) * t) / L + Math.sin(t * 0.21 + i) * 1.6, z = a.z + ((b.z - a.z) * t) / L + Math.cos(t * 0.17 + i) * 1.6; if (sdf(x, z) > 1.5) pts.push([x, z]); } if (i === D.length - 1 && D.length < 3) break; }
      const n = Math.min(pts.length, 520);
      if (n) {
        const im = layer1(new THREE.InstancedMesh(flat, keep(new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: horror ? 0.2 : 0.13, depthWrite: false, color: horror ? 0x000000 : mixHex(S.ink, 0x5a3a1a, 0.6) })), n));
        for (let i = 0; i < n; i++) { const p = pts[Math.floor((i * pts.length) / n)]; dummy.position.set(p[0], 0.026, p[1]); dummy.rotation.set(0, rng.range(0, 6.283), 0); dummy.scale.set(rng.range(3, 5), 1, rng.range(2.4, 4)); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }
        im.instanceMatrix.needsUpdate = true; g.add(im);
      }
    }
  }

  // =================================================================================================
  // tufts: grass and flowers (weeds and cable ends in the war layer) that bend away from whatever walks through
  const T = /** @type {any} */ ({ n: 0, x: null, z: null, s: null, lx: null, lz: null, yaw: null, buckets: new Map(), blades: null, heads: null, headOf: null });
  if (F.tufts !== false) {
    const MAX = 1500, pts = [];
    const patches = []; for (let i = 0; i < 14; i++) { const p = spot(2.5, 99); if (p) patches.push([p[0], p[1], rng.range(2.5, 5)]); }
    const sameLand = !W.sdLand || W.sdLand === sdf;
    for (let i = 0; i < 36000 && pts.length < MAX; i++) {
      const x = rng.range(-half, half), z = rng.range(-half, half), s = sdf(x, z);
      if (s < 0.5) continue;
      // nothing grows on bridge decks, plank piers or jetties: only on drawn land at ground level
      if ((sameLand ? s < 0.8 : W.sdLand(x, z) < 0.8) || (W.heightAt && Math.abs(W.heightAt(x, z) || 0) > 0.12)) { rng(); continue; }
      let ok = s < 2.4 && rng() < 0.5; // verges along every edge
      if (!ok) for (const p of patches) if (Math.hypot(x - p[0], z - p[1]) < p[2]) { ok = true; break; }
      // (nor on the walked line from the drop point to the level's middle: a runner is laid along it on some levels, setdress.js)
      if (ok && opts.spawn) { const ax = opts.spawn[0], az = opts.spawn[1], q = Math.max(0, Math.min(1, (x * -ax + z * -az + ax * ax + az * az) / (ax * ax + az * az || 1))); if (Math.hypot(x - ax * (1 - q), z - az * (1 - q)) < 2.4) ok = false; }
      if (ok) pts.push([x, z]);
    }
    const n = (T.n = pts.length);
    if (n) {
      T.x = new Float32Array(n); T.z = new Float32Array(n); T.s = new Float32Array(n); T.lx = new Float32Array(n); T.lz = new Float32Array(n); T.yaw = new Float32Array(n); T.headOf = new Int16Array(n).fill(-1);
      const bg = keep(new THREE.ConeGeometry(0.11, 0.62, 4)); bg.translate(0, 0.31, 0);
      const bm = keep(toonMat({ vertexColors: false })); const hm = keep(toonMat({ vertexColors: false }));
      const blades = (T.blades = layer1(new THREE.InstancedMesh(bg, bm, n))); blades.receiveShadow = true;
      blades.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const hg = keep(new THREE.IcosahedronGeometry(0.11, 0));
      const nh = Math.min(360, Math.ceil(n * 0.24)), heads = (T.heads = layer1(new THREE.InstancedMesh(hg, hm, nh)));
      heads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const gc = horror ? [0x2a3a34, 0x1c2a2a, 0x34404a] : [0x6aaa4a, 0x8dc85a, 0x4f9a3a, 0xa8d86a];
      const fc = horror ? [S.accent, 0xff3a3a, 0x8a8a90] : [0xff8ab0, 0xffd84a, 0xffffff, S.accent, 0xc890ff];
      let h = 0;
      for (let i = 0; i < n; i++) {
        T.x[i] = pts[i][0]; T.z[i] = pts[i][1]; T.s[i] = rng.range(0.7, 1.35); T.yaw[i] = rng.range(0, 6.283);
        blades.setColorAt(i, tmpC.set(gc[rng.int(0, gc.length - 1)]));
        if (h < nh && rng() < 0.26) { T.headOf[i] = h; heads.setColorAt(h, tmpC.set(fc[rng.int(0, fc.length - 1)])); h++; }
        const k = ((Math.floor(T.x[i] / 4) + 500) << 12) | (Math.floor(T.z[i] / 4) + 500); let b = T.buckets.get(k); if (!b) T.buckets.set(k, (b = [])); b.push(i);
      }
      heads.count = h;
      const g = grp('tufts'); g.add(blades); g.add(heads);
      for (let i = 0; i < n; i++) setTuft(i);
      blades.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
      if (blades.instanceColor) blades.instanceColor.needsUpdate = true; if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
    }
  }
  function setTuft(i) {
    const lx = T.lx[i], lz = T.lz[i], L = Math.hypot(lx, lz), s = T.s[i];
    dummy.position.set(T.x[i], 0, T.z[i]);
    if (L > 0.002) { tmpV.set(lz / L, 0, -lx / L); tmpQ.setFromAxisAngle(tmpV, Math.min(1.25, L)); dummy.quaternion.setFromAxisAngle(UP, T.yaw[i]).premultiply(tmpQ); } else dummy.quaternion.setFromAxisAngle(UP, T.yaw[i]);
    dummy.scale.set(s, s, s); dummy.updateMatrix(); T.blades.setMatrixAt(i, dummy.matrix);
    const h = T.headOf[i];
    if (h >= 0) { const a = Math.min(1.25, L), hy = Math.cos(a) * 0.64 * s, hr = Math.sin(a) * 0.64 * s; dummy.position.set(T.x[i] + (L > 0.002 ? (lx / L) * hr : 0), hy, T.z[i] + (L > 0.002 ? (lz / L) * hr : 0)); dummy.quaternion.identity(); dummy.scale.setScalar(s); dummy.updateMatrix(); T.heads.setMatrixAt(h, dummy.matrix); }
  }

  // =================================================================================================
  // litter: crumbs and confetti (grit and embers) that fall, settle, and get kicked about
  const LN = 320, Lit = /** @type {any} */ ({ n: 0, head: 0, x: new Float32Array(LN), y: new Float32Array(LN), z: new Float32Array(LN), vx: new Float32Array(LN), vy: new Float32Array(LN), vz: new Float32Array(LN), r: new Float32Array(LN), live: new Uint8Array(LN), mesh: null, dirty: false });
  const litCols = horror ? [0x2a2a30, 0x4a4a52, 0xff7a1a, 0x14141a] : [0xff5a7a, 0x4ac8ff, 0xffd84a, 0x8dff6a, 0xfff0d8, 0xd8a868];
  if (F.tufts !== false) {
    const lg = keep(new THREE.BoxGeometry(0.16, 0.035, 0.11));
    Lit.mesh = layer1(new THREE.InstancedMesh(lg, keep(new THREE.MeshLambertMaterial({ color: 0xffffff })), LN));
    dummy.position.set(0, -50, 0); dummy.scale.setScalar(0.001); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    for (let i = 0; i < LN; i++) { Lit.mesh.setMatrixAt(i, dummy.matrix); Lit.mesh.setColorAt(i, tmpC.set(litCols[i % litCols.length])); }
    Lit.mesh.count = 0;
    Lit.mesh.instanceMatrix.needsUpdate = true; if (Lit.mesh.instanceColor) Lit.mesh.instanceColor.needsUpdate = true;
    grp('tufts').add(Lit.mesh);
  }
  function litter(x, z, n = 6, spread = 1.5, up = 5) {
    if (!Lit.mesh) return;
    for (let k = 0; k < n; k++) { const i = Lit.head; Lit.head = (Lit.head + 1) % LN; if (i + 1 > Lit.n) { Lit.n = i + 1; Lit.mesh.count = Lit.n; } const a = Math.random() * 6.283, sp = Math.random() * spread * 2; Lit.x[i] = x; Lit.z[i] = z; Lit.y[i] = 0.5 + Math.random(); Lit.vx[i] = Math.cos(a) * sp; Lit.vz[i] = Math.sin(a) * sp; Lit.vy[i] = up * (0.5 + Math.random() * 0.7); Lit.r[i] = Math.random() * 6.283; Lit.live[i] = 2; }
  }

  // =================================================================================================
  // weather: rain, the wet it leaves, fog banks, and wind on anything that can flap
  const Wx = /** @type {any} */ ({ rain: 0, wet: S.gloss || 0, wind: new THREE.Vector2(Math.cos(seed), Math.sin(seed)).multiplyScalar(S.wind), gust: 0, rainMesh: null, wetMesh: null, banks: [], sway: [], rx: null });
  if (F.weather !== false) {
    const g = grp('weather');
    const RN = 280, rg = keep(new THREE.BoxGeometry(0.035, 1.3, 0.035));
    const rm = (Wx.rainMesh = layer1(new THREE.InstancedMesh(rg, keep(new THREE.MeshBasicMaterial({ color: horror ? mixHex(S.accent, 0x8aa0a8, 0.6) : 0xdff4ff, transparent: true, opacity: horror ? 0.5 : 0.6, depthWrite: false })), RN)));
    rm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    Wx.rx = new Float32Array(RN * 3); for (let i = 0; i < RN; i++) { Wx.rx[i * 3] = rng.range(-24, 24); Wx.rx[i * 3 + 1] = rng.range(0, 24); Wx.rx[i * 3 + 2] = rng.range(-20, 20); }
    rm.count = 0; rm.renderOrder = 6; g.add(rm);
    if (U) {
      const wm = keep(new THREE.ShaderMaterial({ vertexShader: WET_VERT, fragmentShader: WET_FRAG, transparent: true, depthWrite: false, forceSinglePass: true, uniforms: { time: { value: 0 }, uWet: { value: Wx.wet }, uExt: U.uExt, uWar: U.uWar, uMask: U.uMask, uSky: { value: horror ? sky.clone() : new THREE.Color(0x3fc4cc) }, uLit: U.uLit, uLitC: U.uLitC } }));
      wm.customProgramCacheKey = () => 'hp-wet-1';
      // WET_FRAG evaluates world-space vW.xz and clips to land via uMask, so a single viewport-sized quad follows the camera
      const wg = keep(new THREE.PlaneGeometry(68, 54)); wg.rotateX(-Math.PI / 2);
      Wx.wetMesh = layer1(new THREE.Mesh(wg, wm)); Wx.wetMesh.position.y = 0.045;
      Wx.wetMesh.renderOrder = 3; g.add(Wx.wetMesh);
    }
    for (let i = 0; i < (S.banks || 0); i++) {
      const pg = keep(new THREE.PlaneGeometry(1, 1)); pg.rotateX(-Math.PI / 2);
      const m = layer1(new THREE.Mesh(pg, keep(new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: 0, depthWrite: false, color: S.fog }))));
      const b = { m, x: rng.range(-half, half), z: rng.range(-half, half), sx: rng.range(34, 56), sz: rng.range(22, 36), sp: rng.range(0.6, 1.3), ph: rng.range(0, 6.283), o: (horror ? 0.5 : 0.2) * (W.indoor ? 0.45 : 1) * rng.range(0.7, 1) }; // (indoors it is steam, and thin: a 50-wide bank used to wash out the far wall)
      m.position.y = 2.2 + i * 0.5; m.renderOrder = 5; Wx.banks.push(b); g.add(m);
    }
    // anything built with flexible vertices (awnings, bunting, flags) leans with the wind
    const seen = new Set();
    scene.traverse((o) => { const m = o.material; if (m && m.userData && m.userData.sway && m.userData.sway.value && m.userData.sway.value.isVector3 && !seen.has(m)) { seen.add(m); Wx.sway.push(m.userData.sway.value); } });
  }

  // =================================================================================================
  // water: ripples from shots and feet, lights reflected, fish rising
  let gameRef = /** @type {any} */ (null);
  const Rip = { i: 0, age: new Float32Array(8), max: new Float32Array(8), k: new Float32Array(8), fishT: 2, stepT: new Map() };
  function splash(x, z, size = 1) {
    if (!U || F.water === false) return;
    const s = sdf(x, z); const onWater = isWater ? s < 0.4 : false;
    if (!onWater && !(Wx.wet > 0.35 && s > 0.6)) return;
    const i = Rip.i; Rip.i = (Rip.i + 1) % 8; const v = U.uRip.value[i];
    v.set(x, z, 0.1, 1); Rip.age[i] = 0; Rip.max[i] = (onWater ? 2.2 : 1.1) * (0.6 + size * 0.7); Rip.k[i] = onWater ? 1 : 0.6;
    if (gameRef && gameRef.audio && size >= 0.4) gameRef.audio.playAt('splash', x, z, { vol: Math.min(0.65, 0.22 + size * 0.18), pitch: Math.max(0.7, 1.25 - size * 0.18) });
  }

  // =================================================================================================
  // the world beyond the edge
  const Back = /** @type {any} */ ({ chunks: [], movers: [], cullT: 0 });
  let Sk = null; // the large buildings, skyline and horizon behind the edge band (skyline.js)
  if (F.backdrop !== false) {
    const g = grp('backdrop'), CH = 64, B = new Map();
    if (F.skyline !== false) { try { Sk = W.skyline = buildSkyline(scene, W, C, { S, night, isWater: isWater && W.rimWater !== false, add, keep, far: g, layer1, blob }); } catch (e) { report('scenery:skyline', e); Sk = null; } }
    const bOf = (x, z) => { const k = Math.floor(x / CH) + ':' + Math.floor(z / CH); let b = B.get(k); if (!b) B.set(k, (b = { b: new Builder(P), x: (Math.floor(x / CH) + 0.5) * CH, z: (Math.floor(z / CH) + 0.5) * CH, n: 0 })); b.n++; return b.b; };
    const wall = horror ? [0x1a1c22, 0x22242c, 0x16181e, 0x2a2228] : [0xf0d8b8, 0xe8c0a0, 0xd8e0e8, 0xf4e4c8, 0xe0b8b0];
    const roof = horror ? [0x0e0f14, 0x14161c] : [0xc8583a, 0x6a8aa8, 0x8a6a4a, 0xd88a4a];
    const win = horror ? [S.accent, 0xff3a2a, 0xffb02a] : [0xffe8a0, 0xfff4d0, 0xbfe8ff];
    const R = W.indoor ? -1 : half + 58; // indoors (a kitchen) nothing stands beyond the walls
    for (let gz = -R; gz <= R; gz += 6.5) for (let gx = -R; gx <= R; gx += 6.5) {
      const h0 = hsh(gx * 3.1, gz * 2.7), x = gx + (h0 - 0.5) * 3.4, z = gz + (hsh(gz, gx) - 0.5) * 3.4, s = sdf(x, z);
      if (s > -11 || s < -62) continue;
      if (Sk && Sk.blocked(x, z, s)) continue;
      if (Math.abs(z - (half + 22)) < 5 || Math.abs(x + (half + 31)) < 5) continue; // the distant tram lines stay clear
      const far = (-s - 11) / 51, h1 = hsh(gx + 77, gz - 31), h2 = hsh(gx - 13, gz + 59);
      if (isWater) {
        if (h1 > 0.16) continue; // open water mostly: a few islets, boats and marks
        if (W.waterAt && W.waterAt(x, z) == null) continue; // a basin level: beyond its wall there is ground, and an islet has no business on it
        const b = bOf(x, z); b.at(x, (W.waterAt && W.waterAt(x, z)) || 0, z, h2 * 6.283); // out on the water, which sits below the land (water.js)
        if (h2 < 0.3) { // islet with a tree or a ruin
          b.ball(horror ? 0x14181a : 0xe8d8a8, 2.6 + h0 * 2, 1, 0, 0.1, 0, 1.3, 0.22, 1); b.ball(horror ? 0x1a2420 : 0x7ab85a, 1.6 + h0, 1, 0, 0.5, 0, 1.2, 0.3, 1);
          if (horror) { b.box(wall[0], 0.5, 3 + h0 * 3, 0.5, 0.4, 2, 0, 0, 0, 0.12); b.gbox(win[0], 2, 0.2, 0.2, 0.2, 0.4, 3.6 + h0 * 3, 0); } else { b.cyl(0x8a6a4a, 0.14, 0.2, 2.4, 5, 0, 1.4, 0, 0, 0, 0.1); for (let i = 0; i < 5; i++) b.cone(0x4f9a3a, 0.5, 1.9, 4, Math.cos(i * 1.256) * 0.8, 2.6, Math.sin(i * 1.256) * 0.8, Math.sin(i * 1.256) * 1.2, 0, -Math.cos(i * 1.256) * 1.2); }
        } else if (h2 < 0.72) { // a boat at anchor
          const hc = horror ? 0x1c1e24 : 0xfff4e4, ac = horror ? 0x2a2228 : [0xc8583a, 0x3aa0c0, 0xffd84a][Math.floor(h0 * 3)];
          b.cbox(hc, 1.6, 0.66, 3.4, 0, 0.28, -0.35, 0.06);
          b.tbox(hc, 1.56, 1.25, 0.66, 0.18, 0.66, 0, 0.3, 1.96, 1.5708, 0, 0, 0, -0.14);
          b.cbox(ac, 1.72, 0.14, 3.5, 0, 0.66, -0.34, 0.03);
          b.tbox(horror ? 0x14161c : 0xf0d8b8, 1.12, 0.86, 1.38, 0.88, 0.84, 0, 1.14, -0.82);
          b.cbox(ac, 1.24, 0.1, 1.5, 0, 1.6, -0.82, 0.03);
          if (horror) {
            b.gbox(win[Math.floor(h0 * 3)], 2, 0.76, 0.2, 0.06, 0, 1.26, -0.12);
            b.cyl(0x14161c, 0.1, 0.13, 0.7, 6, 0, 1.9, -1.2);
          } else {
            b.box(0x8ec8e8, 0.86, 0.26, 0.06, 0, 1.26, -0.12);
            b.cyl(0x8a6a4a, 0.06, 0.07, 3.5, 5, 0, 2.4, 0.55);
            b.tbox(0xffffff, 0.05, 2.2, 1.45, 1, 0.25, 0, 2.55, 1.28, 0.14, 0, 0, 0, -0.25);
          }
        } else { // channel mark / wreck
          b.cyl(horror ? 0x2a2228 : 0xff5a3a, 0.4, 0.6, 1.4, 6, 0, 0.5, 0); b.cyl(horror ? 0x14161c : 0xffffff, 0.3, 0.4, 0.5, 6, 0, 1.4, 0); b.gbox(horror ? 0xff3a2a : 0xffe8a0, 2.2, 0.22, 0.22, 0.22, 0, 1.85, 0);
        }
        continue;
      }
      const b = bOf(x, z); b.at(x, 0, z, Math.round(h2 * 4) * 1.5708 + (h0 - 0.5) * 0.2);
      if (h1 < 0.5 - far * 0.2) { // a building: nearer ones lower, far ones taller so the skyline steps up
        const w = 3.2 + h0 * 2.4, d = 3.2 + h2 * 2.4, fl = 1 + Math.floor(h1 * 4 + far * 5), hgt = fl * 1.9, wc = wall[Math.floor(h0 * wall.length)];
        const broken = horror && h2 > 0.55;
        b.box(wc, w, hgt, d, 0, hgt / 2, 0);
        if (broken) { b.box(wc, w * 0.5, 1.4, d, -w * 0.25, hgt + 0.7, 0); b.box(0x0a0a0e, w * 0.3, 0.1, d * 0.6, w * 0.2, hgt + 0.05, 0, 0, 0, 0.3); }
        else if (h2 < 0.4) b.box(roof[Math.floor(h2 * 10) % roof.length], w + 0.4, 0.3, d + 0.4, 0, hgt + 0.15, 0); else { b.cone(roof[Math.floor(h0 * 10) % roof.length], Math.max(w, d) * 0.74, 1.6, 4, 0, hgt + 0.8, 0, 0, 0.785); }
        for (let f = 0; f < fl; f++) for (let k = -1; k <= 1; k++) { const hh = hsh(gx * 7 + f * 13, gz * 5 + k * 17); if (hh < (horror ? 0.72 : 0.35 - night * 0.3)) continue; const c = win[Math.floor(hh * 97) % win.length]; if (night > 0.3 || horror) b.gbox(c, horror ? 2.2 : 1.6, 0.6, 0.8, 0.06, k * w * 0.3, 1.0 + f * 1.9, d / 2 + 0.02); else b.box(0x6a8aa8, 0.6, 0.8, 0.06, k * w * 0.3, 1.0 + f * 1.9, d / 2 + 0.02); }
        if (!horror && h0 > 0.6) b.box([0xff5a7a, 0x3ac8b8, 0xffd84a][Math.floor(h2 * 3)], w * 0.8, 0.12, 1.1, 0, 1.9, d / 2 + 0.55, 0.25);
        if (horror && h0 > 0.7) { b.cyl(0x14161c, 0.08, 0.1, 3.5, 4, w * 0.3, hgt + 1.75, 0); b.gbox(0xff3a2a, 2.4, 0.16, 0.16, 0.16, w * 0.3, hgt + 3.5, 0); }
      } else if (h1 < 0.78) { // trees (dead trunks and pylons in the war layer)
        if (horror) { b.cyl(0x16181e, 0.14, 0.22, 3.4 + h0 * 2, 5, 0, 1.9, 0, 0, 0, 0.1); b.box(0x16181e, 1.8, 0.1, 0.1, 0, 3 + h0, 0, 0, 0, 0.3); if (h2 > 0.6) b.box(0x22242c, 1.6, 0.9, 2.6, 1.6, 0.45, 0.6, 0, 0.4); }
        else { const th = 1.2 + h0 * 1.4; b.cyl(0x8a6a4a, 0.18, 0.26, th, 5, 0, th / 2, 0); b.ball([0x6aaa4a, 0x8dc85a, 0x4f9a3a, 0xffb0c8][Math.floor(h2 * 3.99)], 1.3 + h0 * 0.9, 1, 0, th + 0.9, 0, 1, 0.9, 1); if (h2 > 0.5) b.ball(0x8dc85a, 0.8, 1, 0.8, th + 0.3, 0.3); }
      } else if (far > 0.45 && h1 > 0.9) { // hills on the horizon
        b.cone(horror ? 0x101218 : mixHex(0x8dc85a, S.fog, 0.45), 9 + h0 * 8, 5 + h2 * 6, 6, 0, 2.4 + h2 * 3, 0); if (!horror && h0 > 0.5) b.cone(0xffffff, 2.4, 1.6, 6, 0, 6.4 + h2 * 6, 0);
      }
    }
    for (const c of B.values()) { if (!c.n) continue; const m = c.b.build(); m.userData.keepOutside = true; m.userData.dyn = true; m.traverse((o) => { o.castShadow = false; o.frustumCulled = true; }); g.add(m); Back.chunks.push({ m, x: c.x, z: c.z }); }
    // things that move out there: a distant tram and, in the market, hot-air balloons; patrol lights in the war layer
    const mk = (fn) => { const b = new Builder(P); fn(b); const m = b.build(); m.traverse((o) => { o.castShadow = false; }); g.add(m); return m; };
    // indoors the town, its skyline and horizon are not seen at all (the skyline object stays: the far-edge building's upper storeys come from it)
    if (W.indoor) { g.visible = false; if (Sk) { for (const q of Sk.groups) if (q) q.visible = false; if (Sk.bays) Sk.bays.length = 0; } } // (and no facade falls in from a town that is not there)
    for (let i = 0; i < (isWater || W.indoor ? 0 : 2); i++) { // no distant trams out over open water
      const tram = mk((b) => {
        const bodyC = horror ? 0x22262e : [0xff8a5a, 0x3ac8b8][i], roofC = horror ? 0x101218 : 0xfff4e4, winC = horror ? 0xff3a2a : 0xffe8a0;
        for (let k = 0; k < 3; k++) {
          const zc = k * 4.9;
          b.cbox(0x12141a, 1.62, 0.32, 4.2, 0, 0.26, zc, 0.04);
          b.cbox(bodyC, 1.82, 1.56, 4.42, 0, 1.22, zc, 0.08);
          b.box(horror ? 0xffd020 : 0xfff4e4, 1.88, 0.14, 4.46, 0, 0.92, zc);
          b.tbox(roofC, 1.9, 0.24, 4.5, 0.88, 0.92, 0, 2.1, zc);
          b.gbox(winC, 1.8, 1.86, 0.46, 3.4, 0, 1.48, zc);
          if (k === 1) { b.box(0x7c8490, 0.08, 0.56, 0.08, 0, 2.48, zc, 0.45); b.box(0x7c8490, 1.1, 0.06, 0.08, 0, 2.72, zc + 0.22); }
          if (k < 2) b.box(0x16181e, 1.1, 1.1, 0.52, 0, 1.15, zc + 2.45);
        }
        b.gball(0xffe9a8, 2.2, 0.16, 0, 0, 0.95, 2 * 4.9 + 2.26);
        b.gball(0xff3a2a, 2.0, 0.14, 0, 0, 0.95, -2.26);
      });
      Back.movers.push({ m: tram, kind: 'tram', axis: i, off: (half + 22 + i * 9) * (i ? -1 : 1), t: rng.range(0, 300), sp: 9 + i * 3, y: Sk ? Sk.viaductY : 0 });
    }
    if (!horror && !W.indoor) for (let i = 0; i < 5; i++) {
      const c = [0xff5a7a, 0x4ac8ff, 0xffd84a, 0x8dff6a, 0xc890ff][i];
      const bal = mk((b) => {
        b.ball(c, 2.2, 2, 0, 4.25, 0, 1, 1.16, 1);
        b.torus(0xfffbe8, 2.16, 0.09, 0, 4.25, 0, 1.5708, 0, 0, 14);
        b.torus(0xffd84a, 1.72, 0.07, 0, 5.45, 0, 1.5708, 0, 0, 12);
        b.cbox(0x9a6c42, 0.88, 0.62, 0.88, 0, 0.9, 0, 0.06);
        b.box(0x6a4426, 0.94, 0.1, 0.94, 0, 1.22, 0);
        b.gball(0xffb84a, 2.0, 0.22, 0, 0, 1.95, 0);
        for (const [sx, sz] of [[0.34, 0.34], [-0.34, 0.34], [0.34, -0.34], [-0.34, -0.34]]) b.cyl(0x5a4a3a, 0.025, 0.025, 1.95, 4, sx, 2.15, sz);
      });
      const a = rng.range(0, 6.283); Back.movers.push({ m: bal, kind: 'balloon', a, r: half * rng.range(0.9, 1.3), y: rng.range(9, 15), sp: rng.range(0.008, 0.02) * (i % 2 ? 1 : -1), ph: rng.range(0, 6) });
    }
  }

  // =================================================================================================
  // the sky: clouds and birds over the market; smog, searchlights, flak and ash over the war
  const Sky = /** @type {any} */ ({ clouds: [], birds: null, bx: null, beams: [], flakes: null, fx: null, flakT: 2 });
  if (F.sky !== false) {
    const g = grp('sky');
    const nC = W.indoor ? 0 : horror ? 5 : night > 0.6 ? 2 : 5; // (no clouds or birds indoors)
    for (let i = 0; i < nC; i++) {
      const pg = keep(new THREE.PlaneGeometry(1, 1)); pg.rotateX(-Math.PI / 2);
      const m = layer1(new THREE.Mesh(pg, keep(new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: horror ? 0.2 : 0.14, depthWrite: false, depthTest: false, color: horror ? mixHex(0x08080c, S.fog, 0.5) : 0xffffff }))));
      m.renderOrder = 9; Sky.clouds.push({ m, x: rng.range(-60, 60), z: rng.range(-60, 60), sx: rng.range(26, 46), sz: rng.range(16, 26), sp: rng.range(0.7, 1.4) }); g.add(m);
    }
    // birds (bats in the war layer): a few small wings crossing high up
    const BN = horror ? 7 : 10, bg = keep(new THREE.BufferGeometry());
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.18, -0.55, 0, -0.12, 0, 0, -0.05, 0, 0, 0.18, 0, 0, -0.05, 0.55, 0, -0.12]), 3)); bg.computeVertexNormals();
    Sky.birds = layer1(new THREE.InstancedMesh(bg, keep(new THREE.MeshBasicMaterial({ color: horror ? 0x0a0a10 : 0xfff8f0, side: THREE.DoubleSide })), BN));
    Sky.bx = []; for (let i = 0; i < BN; i++) Sky.bx.push({ x: rng.range(-50, 50), z: rng.range(-50, 50), a: rng.range(0, 6.283), sp: rng.range(5, 9), ph: rng.range(0, 6), y: rng.range(8, 13), turn: rng.range(-0.25, 0.25) });
    Sky.birds.renderOrder = 8; Sky.birds.visible = !W.indoor; g.add(Sky.birds);
    if (horror) for (let i = 0; i < 3; i++) {
      const pg = keep(new THREE.PlaneGeometry(1, 1)); pg.rotateX(-Math.PI / 2);
      const m = layer1(new THREE.Mesh(pg, keep(new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, color: mixHex(0xdcecff, S.accent, 0.3) }))));
      m.position.y = 0.09; m.renderOrder = 4; Sky.beams.push({ m, ph: rng.range(0, 6.283), sp: rng.range(0.16, 0.3), r: rng.range(16, 30) }); g.add(m);
    }
    const fk = FLAKES[S.flakes];
    if (fk) {
      const FN = 130, fg = keep(new THREE.PlaneGeometry(1, 1));
      const fm = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }));
      Sky.flakes = layer1(new THREE.InstancedMesh(fg, fm, FN)); Sky.flakes.renderOrder = 7;
      Sky.flakes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      Sky.fx = new Float32Array(FN * 4);
      for (let i = 0; i < FN; i++) { Sky.fx[i * 4] = rng.range(-24, 24); Sky.fx[i * 4 + 1] = rng.range(0, 16); Sky.fx[i * 4 + 2] = rng.range(-20, 20); Sky.fx[i * 4 + 3] = rng.range(0, 6.283); Sky.flakes.setColorAt(i, tmpC.set(fk[0][i % fk[0].length])); }
      if (Sky.flakes.instanceColor) Sky.flakes.instanceColor.needsUpdate = true;
      g.add(Sky.flakes);
    }
  }

  // =================================================================================================
  let applied = false, plx = false, graded = false, q = 1, stepAcc = 0, tuftTick = 0; const prevT = [];
  const actors = [], bActors = [];
  function update(dt, time, focus, fx, game) {
    gameRef = game || gameRef;
    const fxx = focus ? focus.x : 0, fzz = focus ? focus.z : 0;
    const px = game && game.px;
    if (px && !applied) { applied = true; try { if (typeof px.addParallax === 'function' && G.backdrop && !plx) { plx = true; px.addParallax(G.backdrop, 0.06); } } catch (e) { report('scenery:parallax', e); /* optional */ } }
    // the colour script reaches the screen as a grade, unless the time-of-day arc is driving the grade this frame
    if (px && typeof px.setGrade === 'function' && F.grade !== false) { const driven = px._todFresh > 0; try { if (driven && graded) { px.setGrade(null); graded = false; } else if (!driven && !graded) { px.setGrade({ high: S.grade, shadow: [2 - S.grade[0], 2 - S.grade[1], 2 - S.grade[2]], amt: 0.6, contrast: horror ? 1.08 : 1, paper: horror ? 0 : 0.05, outline: horror ? 1 : 0.82 }); graded = true; } } catch (e) { report('scenery:grade', e); /* optional */ } }
    if (px && px.quality !== undefined) q = typeof px.quality === 'number' ? Math.max(0.3, Math.min(1, px.quality)) : px.quality === 'low' ? 0.4 : px.quality === 'medium' ? 0.7 : 1;
    for (const k in G) { const on = F[k] !== false; if (G[k].visible !== on) G[k].visible = on; }
    const reduce = !!(px && px.reduce && (px.reduce === true || px.reduce.flash));

    // who is about
    actors.length = 0;
    if (game) { const pl = game.player; if (pl && pl.alive !== false) actors.push(pl); const es = game.enemies; if (es) for (let i = 0; i < es.length && actors.length < 28; i++) { const e = es[i]; if (e.alive && Math.abs(e.x - fxx) < 44 && Math.abs(e.z - fzz) < 44 && !(e.def && e.def.fly)) actors.push(e); } }

    // ---- lights the action throws: reflected in water and puddles, and they shake loose a little litter ----
    if (U) {
      const LL = fx && fx.lights, lv = U.uLit.value, lc = U.uLitC.value; let n = 0;
      if (LL) for (let i = 0; i < LL.length && n < 4; i++) { const s = LL[i]; if (!(s.t < s.T) || !s.l) continue; const k = (1 - s.t / s.T) * Math.min(1, (s.i0 || 0) / 40); if (k < 0.04) continue; lv[n].set(s.l.position.x, s.l.position.z, 5 + Math.min(11, (s.i0 || 0) * 0.12), k); lc[n].set(s.l.color.r, s.l.color.g, s.l.color.b); n++;
        if ((prevT[i] === undefined || s.t < prevT[i]) && (s.i0 || 0) > 34) { if (!reduce) litter(s.l.position.x, s.l.position.z, 5, 2.2, 5); if (isWater || Wx.wet > 0.35) splash(s.l.position.x, s.l.position.z, 1.6); } }
      if (LL) for (let i = 0; i < LL.length; i++) prevT[i] = LL[i].t;
      for (; n < 4; n++) lv[n].w = 0;
    }

    // ---- water ----
    if (U && F.water !== false) {
      const rv = U.uRip.value;
      for (let i = 0; i < 8; i++) { const v = rv[i]; if (v.w <= 0) continue; Rip.age[i] += dt; const t = Rip.age[i] / 1.4; if (t >= 1) { v.w = 0; continue; } v.z = 0.15 + Rip.max[i] * t; v.w = (1 - t) * Rip.k[i]; }
      if (isWater) {
        if ((Rip.fishT -= dt) <= 0) { Rip.fishT = 0.9 + Math.random() * 2.2; for (let k = 0; k < 6; k++) { const x = fxx + (Math.random() - 0.5) * 60, z = fzz + (Math.random() - 0.5) * 60; if (sdf(x, z) < -1.5) { splash(x, z, 0.35); break; } } }
        stepAcc += dt;
        if (stepAcc > 0.33) { stepAcc = 0; for (const a of actors) { const s = sdf(a.x, a.z); if (s > 2.2) continue; const gx = sdf(a.x + 0.6, a.z) - sdf(a.x - 0.6, a.z), gz = sdf(a.x, a.z + 0.6) - sdf(a.x, a.z - 0.6), gl = Math.hypot(gx, gz) || 1; splash(a.x - (gx / gl) * (s + 0.9), a.z - (gz / gl) * (s + 0.9), 0.7); break; } }
      } else if (Wx.wet > 0.35) { stepAcc += dt; if (stepAcc > 0.4) { stepAcc = 0; const a = actors[(Math.random() * actors.length) | 0]; if (a) splash(a.x, a.z, 0.35); } }
    }

    // ---- weather ----
    if (F.weather !== false) {
      const zr = game && game.zones && game.zones.rain > 0 ? 1 : 0, th = W.theme && W.theme.weather === 'rain' ? 0.7 : 0;
      const ev = game && game.content && game.content.event; const flood = ev && (ev.kind === 'flood' || ev.id === 'flood' || ev.type === 'flood') ? 1 : 0;
      const want = Math.max(zr, th, S.rain || 0, flood * 0.8);
      Wx.rain += (want - Wx.rain) * Math.min(1, dt * 0.8);
      const wetWant = Math.max(S.gloss || 0, want > 0.05 ? 0.45 + want * 0.55 : 0);
      Wx.wet += (wetWant - Wx.wet) * Math.min(1, dt * (wetWant > Wx.wet ? 0.3 : 0.035));
      Wx.gust = 0.55 + 0.3 * Math.sin(time * 0.37) + 0.15 * Math.sin(time * 1.9 + 1.3) + Wx.rain * 0.3;
      const wx = Wx.wind.x * Wx.gust, wz = Wx.wind.y * Wx.gust;
      if (Wx.wetMesh) {
        const u = Wx.wetMesh.material.uniforms; u.uWet.value = Wx.wet; u.time.value = time;
        Wx.wetMesh.position.x = fxx; Wx.wetMesh.position.z = fzz;
        Wx.wetMesh.visible = Wx.wet > 0.02;
      }
      const fk = (W.scenery && W.scenery.fightK) || 0;
      if (game && game.audio && (Wx._audT = (Wx._audT || 0) - dt) <= 0) {
        Wx._audT = 0.2;
        const rOn = Wx.rain > 0.08 && game.state !== 'over';
        game.audio.loop('rain', rOn);
        if (rOn) game.audio.loopMod('rain', { gain: Math.min(1, Wx.rain * 1.15) * (1 - 0.35 * fk), filter: 0.8 + Wx.gust * 0.35 });
      }
      // rain makes raised decks and bridges slick (unless the mission already has its own footing rule)
      if (game && game.env && game.player) { const up = (game.player.gy || 0) > 0.4 && Wx.rain > 0.25; if (up && !Wx.slick && (game.env.grip ?? 1) > 0.99) { Wx.slick = true; game.env.grip = 0.55; } else if (!up && Wx.slick) { Wx.slick = false; game.env.grip = 1; } }
      const rm = Wx.rainMesh;
      if (rm) {
        const n = Math.floor(rm.instanceMatrix.count * Math.min(1, Wx.rain) * q * (1 - 0.6 * fk)); rm.count = n;
        if (n) {
          const a = Wx.rx, sl = 0.35, fall = 30, ma = rm.instanceMatrix.array;
          dummy.position.set(0, 0, 0); dummy.rotation.set(wz * sl, 0, -wx * sl); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          const me = dummy.matrix.elements;
          const m0 = me[0], m1 = me[1], m2 = me[2], m4 = me[4], m5 = me[5], m6 = me[6], m8 = me[8], m9 = me[9], m10 = me[10];
          for (let i = 0; i < n; i++) {
            const k3 = i * 3;
            let y = a[k3 + 1] - fall * dt, x = a[k3] + wx * 9 * dt, z = a[k3 + 2] + wz * 9 * dt;
            if (y < 0) { y += 24; x = (Math.random() - 0.5) * 48; z = (Math.random() - 0.5) * 40; }
            else { if (x > 24) x -= 48; else if (x < -24) x += 48; if (z > 20) z -= 40; else if (z < -20) z += 40; }
            a[k3] = x; a[k3 + 1] = y; a[k3 + 2] = z;
            const o = i * 16;
            ma[o] = m0; ma[o + 1] = m1; ma[o + 2] = m2; ma[o + 3] = 0;
            ma[o + 4] = m4; ma[o + 5] = m5; ma[o + 6] = m6; ma[o + 7] = 0;
            ma[o + 8] = m8; ma[o + 9] = m9; ma[o + 10] = m10; ma[o + 11] = 0;
            ma[o + 12] = fxx + x; ma[o + 13] = y; ma[o + 14] = fzz + z; ma[o + 15] = 1;
          }
          rm.instanceMatrix.clearUpdateRanges(); rm.instanceMatrix.addUpdateRange(0, n * 16); rm.instanceMatrix.needsUpdate = true;
        }
      }
      for (const b of Wx.banks) { b.x += wx * b.sp * 2.4 * dt + 0.25 * dt; b.z += wz * b.sp * 2.4 * dt; if (b.x - fxx > 75) b.x -= 150; else if (b.x - fxx < -75) b.x += 150; if (b.z - fzz > 75) b.z -= 150; else if (b.z - fzz < -75) b.z += 150; const k = 0.75 + 0.25 * Math.sin(time * 0.2 + b.ph); b.m.position.x = b.x; b.m.position.z = b.z; b.m.scale.set(b.sx * k, 1, b.sz * k); b.m.material.opacity = b.o * (0.7 + 0.3 * Math.sin(time * 0.13 + b.ph * 2)) * (reduce ? 0.5 : 1) * (0.75 + 0.6 * Math.min(1, Wx.rain)) * (1 - 0.5 * fk); }
      const sw = Wx.sway; if (sw.length) { const k = 0.09 * (0.4 + S.wind), o = Math.sin(time * 2.3) * 0.35 + Math.sin(time * 5.1) * 0.12; for (let i = 0; i < sw.length; i++) { const ph = Math.sin(time * 1.7 + i * 1.3) * 0.3; sw[i].set(wx * k * (1 + o + ph), 0, wz * k * (1 + o + ph)); } }
    }

    // ---- tufts lean with the wind and away from whatever walks through ----
    if (T.n && F.tufts !== false) {
      tuftTick = (tuftTick + 1) % 3;
      const wx = Wx.wind.x * Wx.gust * 0.22, wz = Wx.wind.y * Wx.gust * 0.22;
      const kFast = Math.min(1, dt * 9), kSlow = Math.min(1, dt * 27);
      const bx0 = Math.floor((fxx - 26) / 4), bx1 = Math.floor((fxx + 26) / 4), bz0 = Math.floor((fzz - 22) / 4), bz1 = Math.floor((fzz + 22) / 4);
      let minB = 1e9, maxB = -1, minH = 1e9, maxH = -1;
      for (let bx = bx0; bx <= bx1; bx++) for (let bz = bz0; bz <= bz1; bz++) {
        const b = T.buckets.get(((bx + 500) << 12) | (bz + 500)); if (!b) continue;
        const cx = bx * 4 + 2, cz = bz * 4 + 2;
        bActors.length = 0;
        for (let a = 0; a < actors.length; a++) {
          const A = actors[a], reach = (A.radius || 1) + 4.3;
          if (Math.abs(A.x - cx) < reach && Math.abs(A.z - cz) < reach) bActors.push(A);
        }
        const hasAct = bActors.length > 0;
        if (!hasAct && (((bx * 3 + bz + tuftTick) % 3) + 3) % 3 !== 0) continue;
        const k = hasAct ? kFast : kSlow, eps = hasAct ? 0.002 : 0.006;
        for (let j = 0; j < b.length; j++) {
          const i = b[j], x = T.x[i], z = T.z[i];
          let tx = wx * (1 + 0.5 * Math.sin(time * 2.6 + x * 0.7 + z * 0.5)), tz = wz * (1 + 0.5 * Math.sin(time * 2.2 + z * 0.6));
          for (let a = 0; a < bActors.length; a++) {
            const A = bActors[a], dx = x - A.x, dz = z - A.z, r = (A.radius || 1) + 1.3, d2 = dx * dx + dz * dz;
            if (d2 < r * r) {
              const d = Math.sqrt(d2) || 0.01, p = (1 - d / r) * 1.5;
              tx += (dx / d) * p; tz += (dz / d) * p;
              if (T.lx[i] * T.lx[i] + T.lz[i] * T.lz[i] < 0.05 && Math.random() < 0.05 && fx && fx.dust && !reduce) fx.dust(x, z, 1, 0.22, 0.8);
            }
          }
          const nx = T.lx[i] + (tx - T.lx[i]) * k, nz = T.lz[i] + (tz - T.lz[i]) * k;
          if (Math.abs(nx - T.lx[i]) + Math.abs(nz - T.lz[i]) < eps) continue;
          T.lx[i] = nx; T.lz[i] = nz; setTuft(i);
          if (i < minB) minB = i;
          if (i > maxB) maxB = i;
          const h = T.headOf[i];
          if (h >= 0) { if (h < minH) minH = h; if (h > maxH) maxH = h; }
        }
      }
      if (maxB >= minB) { T.blades.instanceMatrix.clearUpdateRanges(); T.blades.instanceMatrix.addUpdateRange(minB * 16, (maxB - minB + 1) * 16); T.blades.instanceMatrix.needsUpdate = true; }
      if (maxH >= minH) { T.heads.instanceMatrix.clearUpdateRanges(); T.heads.instanceMatrix.addUpdateRange(minH * 16, (maxH - minH + 1) * 16); T.heads.instanceMatrix.needsUpdate = true; }
    }
    // ---- litter falls, settles and gets kicked ----
    if (Lit.mesh && Lit.n && F.tufts !== false) {
      let dirty = false;
      for (let i = 0; i < Lit.n; i++) {
        const st = Lit.live[i]; if (!st) continue;
        if (st === 1) { // settled: a passing foot sends it off again
          for (let a = 0; a < actors.length; a++) { const A = actors[a], dx = Lit.x[i] - A.x, dz = Lit.z[i] - A.z; if (dx * dx + dz * dz < 1.6) { const d = Math.hypot(dx, dz) || 0.1; Lit.vx[i] = (dx / d) * 3; Lit.vz[i] = (dz / d) * 3; Lit.vy[i] = 2.5 + Math.random() * 2; Lit.live[i] = 2; break; } }
          if (Lit.live[i] === 1) continue;
        }
        Lit.vy[i] -= 14 * dt; Lit.x[i] += (Lit.vx[i] + Wx.wind.x * Wx.gust * 1.5) * dt; Lit.z[i] += (Lit.vz[i] + Wx.wind.y * Wx.gust * 1.5) * dt; Lit.y[i] += Lit.vy[i] * dt; Lit.r[i] += dt * 9; Lit.vx[i] *= 1 - dt * 1.5; Lit.vz[i] *= 1 - dt * 1.5;
        if (Lit.y[i] <= 0.03) { Lit.y[i] = 0.03; Lit.live[i] = sdf(Lit.x[i], Lit.z[i]) > 0.3 ? 1 : 0; }
        dummy.position.set(Lit.x[i], Lit.live[i] ? Lit.y[i] : -50, Lit.z[i]); dummy.rotation.set(Lit.live[i] === 2 ? Lit.r[i] : 0, Lit.r[i] * 0.7, 0); dummy.scale.setScalar(Lit.live[i] ? 1 : 0.001); dummy.updateMatrix(); Lit.mesh.setMatrixAt(i, dummy.matrix); dirty = true;
      }
      if (dirty) Lit.mesh.instanceMatrix.needsUpdate = true;
    }

    // ---- the world beyond ----
    if (Sk) Sk.update(dt, time, focus, fx, game, q, reduce);
    if (F.backdrop !== false) {
      if ((Back.cullT -= dt) <= 0) { Back.cullT = 0.3; for (const c of Back.chunks) { const R = q < 0.6 ? 72 : 84; c.m.visible = Math.abs(c.x - fxx) < R && Math.abs(c.z - fzz) < R; } }
      for (const m of Back.movers) {
        if (m.kind === 'tram') { m.t += dt * m.sp; const p = ((m.t % 520) - 260); if (m.axis) m.m.position.set(m.off, m.y || 0, p); else { m.m.position.set(p, m.y || 0, m.off); m.m.rotation.y = Math.PI / 2; } m.m.visible = Math.abs(m.m.position.x - fxx) < 120 && Math.abs(m.m.position.z - fzz) < 120; }
        else { m.a += m.sp * dt; m.m.position.set(Math.cos(m.a) * m.r, m.y + Math.sin(time * 0.5 + m.ph) * 0.8, Math.sin(m.a) * m.r); m.m.rotation.y = time * 0.05 + m.ph; }
      }
    }

    // ---- the sky ----
    if (F.sky !== false) {
      const wx = Wx.wind.x || 0.3, wz = Wx.wind.y || 0.2;
      for (const c of Sky.clouds) { c.x += wx * c.sp * 3 * dt + 0.4 * dt; c.z += wz * c.sp * 3 * dt; if (c.x > 80) c.x -= 160; else if (c.x < -80) c.x += 160; if (c.z > 80) c.z -= 160; else if (c.z < -80) c.z += 160; c.m.position.set(fxx + c.x, 22, fzz + c.z); c.m.scale.set(c.sx, 1, c.sz); }
      if (Sky.birds) { const B = Sky.bx; for (let i = 0; i < B.length; i++) { const b = B[i]; b.a += b.turn * dt; b.x += Math.sin(b.a) * b.sp * dt; b.z += Math.cos(b.a) * b.sp * dt; if (b.x > 60) b.x -= 120; else if (b.x < -60) b.x += 120; if (b.z > 60) b.z -= 120; else if (b.z < -60) b.z += 120; const flap = Math.sin(time * (horror ? 16 : 9) + b.ph); dummy.position.set(fxx + b.x, b.y + flap * 0.1, fzz + b.z); dummy.rotation.set(0, b.a, 0); dummy.scale.set(1.3 * (0.45 + 0.55 * Math.abs(flap)), 1, 1.3); dummy.updateMatrix(); Sky.birds.setMatrixAt(i, dummy.matrix); } Sky.birds.instanceMatrix.needsUpdate = true; }
      for (const b of Sky.beams) { const a = time * b.sp + b.ph; b.m.position.x = fxx + Math.cos(a) * b.r + Math.sin(a * 2.3) * 6; b.m.position.z = fzz + Math.sin(a * 1.3) * b.r; b.m.scale.set(11, 1, 7); b.m.rotation.y = a; b.m.material.opacity = reduce ? 0.08 : 0.17 + 0.05 * Math.sin(time * 3 + b.ph); }
      if (horror && fx && fx.glow && fx.glow.spawn && !reduce && (Sky.flakT -= dt) <= 0) { // flak over the far districts
        Sky.flakT = 1.2 + Math.random() * 2.4; const a = Math.random() * 6.283, r = 34 + Math.random() * 16, x = fxx + Math.cos(a) * r, z = fzz + Math.sin(a) * r, y = 13 + Math.random() * 8;
        for (let i = 0; i < 5; i++) fx.glow.spawn(x + (Math.random() - 0.5) * 2, y, z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, 0.25 + Math.random() * 0.3, 1.6, 0.1, 0xffffff, i % 2 ? 0xff7a1a : S.accent, 0, 1.5, 0, 2.2);
      }
      const fl = Sky.flakes, fk = FLAKES[S.flakes];
      if (fl && fk) {
        const a = Sky.fx, n = Math.floor(fl.instanceMatrix.count * q), sz = fk[1], fall = fk[2], flut = fk[3];
        fl.count = n;
        const wx2 = Wx.wind.x * Wx.gust, wz2 = Wx.wind.y * Wx.gust, ma = fl.instanceMatrix.array;
        for (let i = 0; i < n; i++) {
          const k = i * 4, ang = (a[k + 3] += dt * (1.5 + (i % 5) * 0.4));
          let y = a[k + 1] - fall * dt, x = a[k] + (wx2 * 2.2 + Math.sin(ang) * flut * 0.5) * dt, z = a[k + 2] + (wz2 * 2.2 + Math.cos(ang * 0.8) * flut * 0.5) * dt;
          if (y < 0.05 || y > 17) { y = fall > 0 ? 16 : 0.2; x = (Math.random() - 0.5) * 48; z = (Math.random() - 0.5) * 40; }
          if (x > 24) x -= 48; else if (x < -24) x += 48;
          if (z > 20) z -= 40; else if (z < -20) z += 40;
          a[k] = x; a[k + 1] = y; a[k + 2] = z;
          const sc = sz * (1 + (i % 3) * 0.3), c1 = Math.cos(ang), s1 = Math.sin(ang), c2 = Math.cos(ang * 0.7), s2 = Math.sin(ang * 0.7), o = i * 16;
          ma[o] = c2 * sc; ma[o + 1] = 0; ma[o + 2] = -s2 * sc; ma[o + 3] = 0;
          ma[o + 4] = s2 * s1 * sc; ma[o + 5] = c1 * sc; ma[o + 6] = c2 * s1 * sc; ma[o + 7] = 0;
          ma[o + 8] = s2 * c1 * sc; ma[o + 9] = -s1 * sc; ma[o + 10] = c2 * c1 * sc; ma[o + 11] = 0;
          ma[o + 12] = fxx + x; ma[o + 13] = y; ma[o + 14] = fzz + z; ma[o + 15] = 1;
        }
        if (n) { fl.instanceMatrix.clearUpdateRanges(); fl.instanceMatrix.addUpdateRange(0, n * 16); fl.instanceMatrix.needsUpdate = true; }
      }
    }
  }

  return { update, splash, litter, script: S, weather: Wx, flags: F, groups: G, setRain(k) { S.rain = k; }, tufts: T.n };
}
