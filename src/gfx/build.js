// Geometry builder: accumulates primitives with baked vertex colours and merges
// them into one lit mesh (+ one emissive mesh). Every rigid piece of a mech or
// prop is a single draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Theme } from '../core/theme.js';

const gradTex = new THREE.DataTexture(new Uint8Array([96, 158, 214, 255]), 4, 1, THREE.RedFormat);
gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter;
gradTex.needsUpdate = true;

// ---- surface pattern atlas: 8 tiles of 32px greyscale modulation (128 = neutral) ----
// 1 crumb (bread), 2 hide (scales/fur), 3 plate (armour), 4 wood grain, 5 leaf, 6 soft grain, 7 worn (props), 8 weave
function makePatterns() {
  const T = 32, cv = document.createElement('canvas');
  cv.width = T * 8; cv.height = T;
  const g = cv.getContext('2d');
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const px = (t, x, y, w, h, v) => { g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(t * T + ((x % T) + T) % T, ((y % T) + T) % T, w, h); };
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, T * 8, T);
  for (let i = 0; i < 70; i++) px(0, (rnd() * T) | 0, (rnd() * T) | 0, 1, 1, rnd() < 0.5 ? 108 : 146);
  for (let i = 0; i < 10; i++) px(0, (rnd() * T) | 0, (rnd() * T) | 0, 2, 1, 98);
  for (let y = 0; y < T; y += 4) for (let x = (y / 4) % 2 ? 0 : 3; x < T; x += 6) { px(1, x, y + 2, 3, 1, 108); px(1, x - 1, y + 1, 1, 1, 112); px(1, x + 3, y + 1, 1, 1, 112); px(1, x, y, 2, 1, 140); }
  for (const k of [0, 16]) { px(2, 0, k, T, 1, 96); px(2, 0, k + 1, T, 1, 148); px(2, k, 0, 1, T, 100); px(2, k + 1, 0, 1, T, 144); }
  for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12], [19, 19], [28, 19], [19, 28], [28, 28]]) { px(2, x, y, 1, 1, 150); px(2, x, y + 1, 1, 1, 100); }
  for (let i = 0; i < 16; i++) px(2, (rnd() * T) | 0, (rnd() * T) | 0, 1 + ((rnd() * 4) | 0), 1, rnd() < 0.5 ? 118 : 138);
  for (let y = 1; y < T; y += 3) { let x = 0; while (x < T) { const w = 3 + ((rnd() * 9) | 0); px(3, x, y + (rnd() < 0.3 ? 1 : 0), w, 1, 108 + ((rnd() * 10) | 0)); x += w + 1 + ((rnd() * 3) | 0); } }
  for (let i = 0; i < 3; i++) { const x = (rnd() * T) | 0, y = (rnd() * T) | 0; px(3, x, y, 2, 2, 100); px(3, x, y, 1, 1, 90); }
  for (let i = -T; i < T * 2; i += 7) for (let k = 0; k < T; k++) { px(4, i + k, k, 1, 1, 112); if (k % 6 === 0) px(4, i + k + 1, k - 2, 2, 1, 142); }
  for (let i = 0; i < 46; i++) px(5, (rnd() * T) | 0, (rnd() * T) | 0, 1, 1, rnd() < 0.5 ? 116 : 140);
  for (let i = 0; i < 34; i++) px(6, (rnd() * T) | 0, (rnd() * T) | 0, 1 + ((rnd() * 2) | 0), 1, rnd() < 0.6 ? 112 : 142);
  for (let i = 0; i < 5; i++) { let x = (rnd() * T) | 0, y = (rnd() * T) | 0; for (let k = 0; k < 7; k++) { px(6, x, y, 1, 1, 100); x += (rnd() * 3 | 0) - 1; y += 1; } }
  for (let y = 0; y < T; y += 2) for (let x = (y / 2) % 2; x < T; x += 2) px(7, x, y, 1, 1, 118);
  for (let y = 0; y < T; y += 4) px(7, 0, y, T, 1, 138);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  return tex;
}
let PATTERNS = null;
export const FX_TIME = { value: 0 };
const PAT_COZY = { toast: 1, crust: 1, bun: 1, cake: 1, taco: 1, S: 2, SD: 2, SL: 2, P: 2, PD: 2, PL: 2, A: 3, B: 3, M: 3, L: 3, K: 3, W: 3, R: 3, pot: 3, pick: 4, wood: 4, woodD: 4, lettuce: 5, leaf: 5, avo: 5, avoD: 5, berry: 5, berryD: 5 };
const patOf = (c) => (typeof c !== 'string' ? 7 : Theme.idx ? (c === 'wood' || c === 'woodD' ? 4 : c === 'K' ? 0 : 3) : (PAT_COZY[c] ?? 6));
// keys that never flex, and keys that always flutter a little
const RIGID = { nail: 1, M: 1, K: 1, W: 1, L: 1, R: 1, A: 1, B: 1, P: 1, PD: 1, PL: 1, pot: 1, taco: 1, crust: 1, toast: 1 };
const FLUTTER = { lettuce: 0.3, leaf: 0.34, noodle: 0.24, berryD: 0.3 };

// Toon material with: surface patterns, spring sway on flexible vertices, damage (scorch + holes), character mask in alpha.
export function toonMat(opts = {}) {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradTex, ...opts });
  if (!PATTERNS) PATTERNS = makePatterns();
  const U = (mat.userData = { sway: { value: new THREE.Vector3() }, damage: { value: 0 }, dmgColor: { value: new THREE.Color(0x141214) }, char: { value: 1 }, rim: { value: 0 }, rimColor: { value: new THREE.Color(1, 0.95, 0.85) } });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSway = U.sway; sh.uniforms.uDamage = U.damage; sh.uniforms.uDmgColor = U.dmgColor; sh.uniforms.uChar = U.char; sh.uniforms.uRim = U.rim; sh.uniforms.uRimColor = U.rimColor;
    sh.uniforms.uPat = { value: PATTERNS }; sh.uniforms.uTime = FX_TIME;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFx;\nvarying vec4 vFx;\nuniform vec3 uSway;\nuniform float uTime;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vFx = aFx;
        if (aFx.w > 0.0) {
          float ph = uTime * 4.2 + position.x * 3.1 + position.z * 2.3;
          vec3 wv = uSway * aFx.w + vec3(sin(ph), sin(ph * 1.3) * 0.4, cos(ph * 0.8)) * (aFx.w * 0.03);
          mvPosition.xyz += (viewMatrix * vec4(wv, 0.0)).xyz;
          gl_Position = projectionMatrix * mvPosition;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vFx;\nuniform sampler2D uPat;\nuniform float uDamage;\nuniform vec3 uDmgColor;\nuniform float uChar;\nuniform float uRim;\nuniform vec3 uRimColor;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vFx.z > 0.5) { vec2 pq = fract(vFx.xy); diffuseColor.rgb *= texture2D(uPat, vec2((floor(vFx.z + 0.5) - 1.0 + pq.x) / 8.0, pq.y)).r * 2.0; }
        if (uDamage > 0.0) {
          vec2 dc = floor(vFx.xy * 4.0);
          float dh = fract(sin(dot(dc, vec2(12.9898, 78.233))) * 43758.5453);
          if (dh < uDamage * 0.15) discard;
          if (dh < uDamage * 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, uDmgColor, 0.72);
        }`)
      .replace('#include <opaque_fragment>', 'if (uRim > 0.0) { float rf = 1.0 - clamp(normalize(normal).z, 0.0, 1.0); outgoingLight += uRimColor * diffuseColor.rgb * (step(0.62, rf) * uRim) + uRimColor * (step(0.86, rf) * uRim * 0.25); }\n#include <opaque_fragment>')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = uChar;');
  };
  mat.customProgramCacheKey = () => 'hp-toon-2';
  return mat;
}
export const SHARED_TOON = toonMat();
export const SHARED_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
// Emissive FX: drawn after opaque geometry, never written to depth so it gets no outline.
export const FX_GLOW = new THREE.MeshBasicMaterial({
  vertexColors: false, toneMapped: false, transparent: true, depthWrite: false,
});
export const GRADIENT = gradTex;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _c = new THREE.Color();
const _c2 = new THREE.Color();

export const BASE_PAL = {
  M: 0x4a5160, // dark metal
  L: 0x9aa3b2, // light metal
  K: 0x23252d, // joints / rubber
  W: 0xe9b22a, // hazard
  R: 0xd8442f, // warning red
  A: 0xe8e0cc,
  B: 0xd8553a,
  G: 0x6ff2ff,
};

export class Builder {
  constructor(pal = BASE_PAL) {
    this.pal = pal;
    this.solid = [];
    this.glow = [];
    this.ao = 0.26;
    this.fadeT = 0;
    this.fadeC = new THREE.Color(0, 0, 0);
    this.ox = 0; this.oy = 0; this.oz = 0; // translation applied to subsequent adds
    this.oyaw = 0;
  }

  at(x = 0, y = 0, z = 0, yaw = 0) { this.ox = x; this.oy = y; this.oz = z; this.oyaw = yaw; return this; }
  fade(t, color) { this.fadeT = t; if (color !== undefined) this.fadeC.set(color); return this; }

  _color(c) {
    if (typeof c === 'string') c = this.pal[c] ?? BASE_PAL[c] ?? 0xff00ff;
    return _c.set(c);
  }

  // Flex state for following primitives: k = how far tips move, tip = weight by local height.
  flex(k = 0, tip = false) { this.fk = k; this.ftip = tip; return this; }

  _push(geo, color, glow, x, y, z, rx, ry, rz, tipFlex = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const pos = g.attributes.position;
    const n = pos.count;
    // flex weights from local shape (before it is moved into place)
    let fk = this.fk || 0, tip = this.ftip;
    if (!fk && !glow && typeof color === 'string') {
      if (tipFlex && !RIGID[color]) { fk = tipFlex; tip = true; }
      else if (FLUTTER[color]) { fk = FLUTTER[color]; tip = false; }
    }
    const fw = new Float32Array(n);
    if (fk) {
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < n; i++) { const yy = pos.getY(i); if (yy < lo) lo = yy; if (yy > hi) hi = yy; }
      const sp = hi - lo || 1;
      for (let i = 0; i < n; i++) fw[i] = fk * (tip ? (pos.getY(i) - lo) / sp : 1);
    }
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s);
    g.applyMatrix4(_m);
    if (this.oyaw || this.ox || this.oy || this.oz) {
      _m.makeRotationY(this.oyaw).setPosition(this.ox, this.oy, this.oz);
      g.applyMatrix4(_m);
    }
    const col = new Float32Array(n * 3);
    const fx = new Float32Array(n * 4);
    const base = this._color(color);
    const nor = g.attributes.normal;
    const tid = glow ? 0 : patOf(color);
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) { const yy = pos.getY(i); if (yy < minY) minY = yy; if (yy > maxY) maxY = yy; }
    const span = maxY - minY;
    for (let i = 0; i < n; i++) {
      let k = 1;
      if (glow) k = glow;
      else if (this.ao && span > 0.08) k = 1 - this.ao * (1 - (pos.getY(i) - minY) / span);
      _c2.copy(base);
      if (!glow && this.fadeT) _c2.lerp(this.fadeC, this.fadeT);
      col[i * 3] = _c2.r * k; col[i * 3 + 1] = _c2.g * k; col[i * 3 + 2] = _c2.b * k;
      // planar pattern coordinates from the dominant normal axis (0.5 tiles per unit = 16 px per unit)
      const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      let u, v;
      if (ay >= ax && ay >= az) { u = px; v = pz; } else if (ax >= az) { u = pz; v = py; } else { u = px; v = py; }
      fx[i * 4] = u * 0.5; fx[i * 4 + 1] = v * 0.5; fx[i * 4 + 2] = tid; fx[i * 4 + 3] = fw[i];
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
    (glow ? this.glow : this.solid).push(g);
    return this;
  }

  // Surface of revolution around Y from a profile of [radius, y] points; sx/sz squash it into an ellipse.
  lathe(c, pts, seg = 10, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sz = 1) {
    const g = new THREE.LatheGeometry(pts.map(([r, yy]) => new THREE.Vector2(Math.max(0.0001, r), yy)), seg);
    g.scale(sx, 1, sz);
    g.computeVertexNormals();
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }

  // Rounded box: flat faces with generously rounded edges and corners (organic bodies, bread, cast plate).
  rbox(c, w, h, d, x = 0, y = 0, z = 0, rv = 0.1, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
    const dims = [w, h, d].slice().sort((p, q) => p - q);
    const R = Math.max(rv * 1.7, dims[1] * 0.3);
    const rr = [Math.min(R, w * 0.49), Math.min(R, h * 0.49), Math.min(R, d * 0.49)], hf = [w / 2, h / 2, d / 2];
    const p = g.attributes.position, nm = g.attributes.normal, v = [0, 0, 0], e = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
      let len = 0;
      for (let k = 0; k < 3; k++) { const lim = hf[k] - rr[k]; const q = Math.max(-lim, Math.min(lim, v[k])); e[k] = (v[k] - q) / rr[k]; len += e[k] * e[k]; v[k] = q; }
      if (len > 1e-8) {
        len = Math.sqrt(len);
        let nl = 0;
        for (let k = 0; k < 3; k++) { v[k] += (e[k] / len) * rr[k]; e[k] = e[k] / len / rr[k]; nl += e[k] * e[k]; }
        nl = Math.sqrt(nl);
        p.setXYZ(i, v[0], v[1], v[2]); nm.setXYZ(i, e[0] / nl, e[1] / nl, e[2] / nl);
      }
    }
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }

  box(c, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.BoxGeometry(w, h, d), c, 0, x, y, z, rx, ry, rz);
  }
  gbox(c, k, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.BoxGeometry(w, h, d), c, k, x, y, z, rx, ry, rz);
  }
  // Tapered box: top face scaled by (tx, tz) and shifted by (sx, sz).
  tbox(c, w, h, d, tx, tz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 0, sz = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) { p.setX(i, p.getX(i) * tx + sx); p.setZ(i, p.getZ(i) * tz + sz); }
    }
    g.computeVertexNormals();
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }
  // Chamfered box: bevelled top and bottom edges for softer, more detailed plates.
  cbox(c, w, h, d, x = 0, y = 0, z = 0, bv = 0.07, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d, 1, 3, 1);
    const p = g.attributes.position;
    const b = Math.min(bv, h * 0.45, w * 0.45, d * 0.45);
    const sx = (w - 2 * b) / w, sz = (d - 2 * b) / d, hh = h / 2;
    for (let i = 0; i < p.count; i++) {
      const yy = p.getY(i);
      if (Math.abs(yy) > hh - 1e-4) { p.setX(i, p.getX(i) * sx); p.setZ(i, p.getZ(i) * sz); }
      else p.setY(i, Math.sign(yy) * (hh - b));
    }
    g.computeVertexNormals();
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }
  cyl(c, r1, r2, h, seg = 8, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.CylinderGeometry(r1, r2, h, seg), c, 0, x, y, z, rx, ry, rz, Math.max(r1, r2) <= 0.045 && h >= 0.3 ? 0.6 : 0);
  }
  gcyl(c, k, r1, r2, h, seg = 8, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.CylinderGeometry(r1, r2, h, seg), c, k, x, y, z, rx, ry, rz);
  }
  // Cylinder whose axis runs along Z (barrels, pistons).
  tube(c, r, len, seg = 8, x = 0, y = 0, z = 0, r2 = r) {
    return this._push(new THREE.CylinderGeometry(r2, r, len, seg), c, 0, x, y, z, Math.PI / 2, 0, 0);
  }
  gtube(c, k, r, len, seg = 8, x = 0, y = 0, z = 0) {
    return this._push(new THREE.CylinderGeometry(r, r, len, seg), c, k, x, y, z, Math.PI / 2, 0, 0);
  }
  // Cylinder whose axis runs along X (axles, wheels).
  axle(c, r, len, seg = 10, x = 0, y = 0, z = 0) {
    return this._push(new THREE.CylinderGeometry(r, r, len, seg), c, 0, x, y, z, 0, 0, Math.PI / 2);
  }
  ball(c, r, detail = 1, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const g = new THREE.IcosahedronGeometry(r, detail);
    g.scale(sx, sy, sz);
    return this._push(g, c, 0, x, y, z, 0, 0, 0);
  }
  gball(c, k, r, detail = 1, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const g = new THREE.IcosahedronGeometry(r, detail);
    g.scale(sx, sy, sz);
    return this._push(g, c, k, x, y, z, 0, 0, 0);
  }
  cone(c, r, h, seg = 8, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.ConeGeometry(r, h, seg), c, 0, x, y, z, rx, ry, rz, 0.45);
  }
  torus(c, r, tube, x = 0, y = 0, z = 0, rx = Math.PI / 2, ry = 0, rz = 0, seg = 14) {
    return this._push(new THREE.TorusGeometry(r, tube, 5, seg), c, 0, x, y, z, rx, ry, rz);
  }
  // Run fn for both sides (+1 / -1).
  sym(fn) { fn(1); fn(-1); return this; }

  build(mat = SHARED_TOON, { shadow = true, glowMat = SHARED_GLOW } = {}) {
    const group = new THREE.Group();
    if (this.solid.length) {
      const geo = mergeGeometries(this.solid, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = shadow; mesh.receiveShadow = true;
      group.add(mesh);
      group.userData.solid = mesh;
    }
    if (this.glow.length) {
      const geo = mergeGeometries(this.glow, false);
      geo.deleteAttribute('normal');
      const mesh = new THREE.Mesh(geo, glowMat);
      group.add(mesh);
      group.userData.glow = mesh;
    }
    for (const g of this.solid) g.dispose();
    for (const g of this.glow) g.dispose();
    this.solid = []; this.glow = [];
    return group;
  }
}

export function disposeTree(obj) {
  obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  if (obj.parent) obj.parent.remove(obj);
}
