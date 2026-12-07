// @ts-check
// Small rendered thumbnails of parts for cards and HUD slots (own tiny renderer, cached as data URLs).
import * as THREE from 'three';
import { BUILDERS } from '../mech/builders.js';
import { tmBuilder } from '../mech/tailmantle.js';
import { toonMat, BASE_PAL, setSoft } from '../gfx/build.js';
import { foodPal, takeEyes, takeMouths, takeNeck, takeLimb, buildEye } from '../mech/animal.js';
import { cozyPartPal } from '../mech/species-pal.js';
import { warPaint, warSeed, warSurface } from '../mech/warsurf.js';
import { hipJoints } from '../mech/sockets.js';
import { Theme } from '../core/theme.js';
import { Walker, Mech } from '../mech/mech.js';

const SIZE = 72, MAX_SIZE = 256;
let R = null, scene, cam, holder, thumbMat = null, RReady = false, RWarming = false, RWarmP = null, cropCv = null, cropCx = null, swCv = null, swCx = null;
const cache = new Map(), _p = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _box = new THREE.Box3();

function snapCrop(sz, fmt = 'image/webp', q = 0.95) {
  if (!R) return '';
  if (sz === MAX_SIZE) return R.domElement.toDataURL(fmt, q);
  if (!cropCv) { cropCv = document.createElement('canvas'); cropCx = cropCv.getContext('2d'); }
  if (cropCv.width !== sz || cropCv.height !== sz) { cropCv.width = sz; cropCv.height = sz; }
  cropCx.clearRect(0, 0, sz, sz);
  cropCx.drawImage(R.domElement, 0, 0, sz, sz, 0, 0, sz, sz);
  return cropCv.toDataURL(fmt, q);
}

function buildPartGroup(id, fn, paint = {}) {
  const war = !!Theme.idx, wp = war ? warPaint(paint, false) : {};
  const base = { ...BASE_PAL, ...foodPal(wp), ...wp };
  const pal = war ? base : cozyPartPal(id, base), mat = thumbMat || (thumbMat = toonMat());
  warSurface(mat, war, war ? warSeed({ core: id }, 0) : 0, false);
  takeEyes(); takeMouths(); takeNeck(); takeLimb();
  if (!war) setSoft(1.7);
  let built;
  try { built = fn(pal, mat, 1); } finally { if (!war) setSoft(1); }
  takeMouths(); takeNeck();
  const g = new THREE.Group();
  g.add(built.group);
  for (const e of takeEyes()) { const n = new THREE.Object3D(); n.position.set(e.x, e.y, e.z); const b = buildEye(pal, mat, e.s); n.add(b.pupil); n.add(b.brow); built.group.add(n); }
  const l = takeLimb();
  if (l) { g.add(l.u.build(mat)); const f = l.f.build(mat); f.position.set(l.x, l.yE, 0); g.add(f); }
  if (built.walker) hipJoints(built, pal, mat);
  return { built, g, mat };
}

function init(syncCompile = true) {
  R = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
  R.setSize(MAX_SIZE, MAX_SIZE, false);
  R.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(-3, 6, 4); scene.add(sun);
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  holder = new THREE.Group(); scene.add(holder);
  const mat = thumbMat || (thumbMat = toonMat());
  const pinGeo = new THREE.BoxGeometry(0.01, 0.01, 0.01);
  pinGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pinGeo.attributes.position.count * 3).fill(1), 3));
  const pin = new THREE.Mesh(pinGeo, mat);
  pin.position.set(0, 0, 200); pin.frustumCulled = false; scene.add(pin);
  const pinGlow = new THREE.Mesh(pinGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  pinGlow.position.set(0, 0, 200); pinGlow.frustumCulled = false; scene.add(pinGlow);
  const pinTrans = new THREE.Mesh(pinGeo, toonMat({ transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  pinTrans.position.set(0, 0, 200); pinTrans.frustumCulled = false; scene.add(pinTrans);
  const pinInst = new THREE.InstancedMesh(pinGeo, mat, 1);
  pinInst.position.set(0, 0, 200); pinInst.frustumCulled = false; scene.add(pinInst);
  if (syncCompile) { R.compile(scene, cam); RReady = true; }
}

function warmPsoDraw() {
  if (!R || !scene || !cam) return;
  try {
    cam.position.set(0, 0, 210);
    cam.lookAt(0, 0, 200);
    cam.left = -1; cam.right = 1; cam.top = 1; cam.bottom = -1; cam.near = 0.1; cam.far = 60;
    cam.updateProjectionMatrix();
    R.setViewport(0, MAX_SIZE - 1, 1, 1);
    R.setScissor(0, MAX_SIZE - 1, 1, 1);
    R.setScissorTest(true);
    R.render(scene, cam);
    R.setScissorTest(false);
  } catch (e) { /* warm only */ }
}

/** Async pre-create + PSO warm for the thumbnail WebGL renderer (safe to await behind #boot). */
export function warmThumbAsync() {
  if (RReady) return Promise.resolve();
  if (RWarmP) return RWarmP;
  RWarming = true;
  RWarmP = (async () => {
    try {
      if (!R) init(false);
      scene.updateMatrixWorld(true);
      if (R && R.compileAsync) await R.compileAsync(scene, cam);
      warmPsoDraw();
    } catch (e) { /* warm only */ }
    RReady = true;
    RWarming = false;
  })();
  return RWarmP;
}

/** Pre-create and off-thread compile the thumbnail WebGL renderer so the first part render does not stall. */
export function warmThumbRenderer() {
  if (RReady) return false;
  if (!RWarmP) warmThumbAsync();
  return RWarming;
}

const paintKey = (paint) => (Theme.idx ? (paint.A ?? '') + (paint.B ?? '') + (paint.G ?? '') : 'cozy');
/** True when a part id has a 3D thumbnail builder. */
export const hasThumb = (id) => !!id && id !== 'b_none' && id !== 'm_none' && !!(BUILDERS[id] || tmBuilder(id));
/** A thumbnail already made by thumb(), or '' (never renders: the loading screen and fast tab switches use it). */
export const madeThumb = (id, paint = {}) => cache.get(id + '|' + Theme.idx + '|' + paintKey(paint)) || '';
export function thumb(id, paint = {}) {
  const fn = BUILDERS[id] || tmBuilder(id);
  if (!fn || id === 'b_none' || id === 'm_none') return '';
  const key = id + '|' + Theme.idx + '|' + paintKey(paint);
  if (cache.has(key)) return cache.get(key);
  let url = '';
  try {
    if (!R) init();
    const { built, g } = buildPartGroup(id, fn, paint);
    holder.add(g);
    g.updateMatrixWorld(true);
    // pose walking legs so the card shows them standing, not folded at the origin
    if (built.walker) { const wk = new Walker(built.walker); wk.reset(g); wk.update(0.016, g, _m4.identity(), 0, 0, 0, false, null); g.updateMatrixWorld(true); }
    const box = _box.setFromObject(g), c = box.getCenter(_c), s = box.getSize(_s);
    // a pole with something small on top (flags, lanterns): picture the top, not two units of stick
    if (/^f_/.test(id) && s.y > 2.2 * Math.max(s.x, s.z)) { box.min.y = box.max.y - Math.max(s.x, s.z, s.y * 0.34) * 1.15; box.getCenter(c); box.getSize(s); }
    // long serpent tails: frame around the forward hull and coils so the chassis fills the card
    if (/^legs_/.test(id) && s.z > 2.3 * Math.max(s.x, 1.1)) { box.min.z = Math.max(box.min.z, box.max.z - Math.max(s.x, s.y) * 1.85); box.getCenter(c); box.getSize(s); }
    // weapons are long and thin: seen three-quarters on they were a short diagonal stick, all alike. Side on, the barrel runs the width of the card.
    if (/^w_/.test(id)) cam.position.set(c.x + 9, c.y + 3.2, c.z + 2.8); else cam.position.set(c.x + 6, c.y + 5, c.z + 6);
    cam.lookAt(c); cam.updateMatrixWorld(true);
    // fit the picture to what the camera sees of the part (its box, projected), so nothing is cropped and nothing floats small in the card
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) { _p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, _p.x); x1 = Math.max(x1, _p.x); y0 = Math.min(y0, _p.y); y1 = Math.max(y1, _p.y); }
    const r = Math.max(x1 - x0, y1 - y0) * 0.53 + 0.03, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    cam.left = mx - r; cam.right = mx + r; cam.top = my + r; cam.bottom = my - r; cam.updateProjectionMatrix();
    R.setViewport(0, MAX_SIZE - SIZE, SIZE, SIZE);
    R.setScissor(0, MAX_SIZE - SIZE, SIZE, SIZE);
    R.setScissorTest(true);
    R.render(scene, cam);
    R.setScissorTest(false);
    url = snapCrop(SIZE);
    holder.remove(g);
    g.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); });
  } catch (e) { url = ''; }
  cache.set(key, url);
  return url;
}

// ---- review renders: any part or a whole frame, at any size and angle (used by the model gallery and audits) ----
function shoot(g, size, yaw, pitch, bg, fmt = 'image/png', q = undefined) {
  if (!R) init();
  const sz = Math.min(MAX_SIZE, Math.max(16, size | 0));
  R.setClearColor(bg ?? 0x000000, bg === undefined ? 0 : 1);
  holder.add(g); g.updateMatrixWorld(true);
  const box = _box.setFromObject(g), c = box.getCenter(_c), s = box.getSize(_s);
  const r = Math.max(s.x, s.y, s.z) * 0.6 + 0.08;
  cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.near = 0.1; cam.far = 80; cam.updateProjectionMatrix();
  const d = 12, cp = Math.cos(pitch);
  cam.position.set(c.x + Math.sin(yaw) * cp * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * cp * d); cam.lookAt(c);
  try {
    R.setViewport(0, MAX_SIZE - sz, sz, sz);
    R.setScissor(0, MAX_SIZE - sz, sz, sz);
    R.setScissorTest(true);
    R.render(scene, cam);
    return snapCrop(sz, fmt, q);
  } finally {
    R.setScissorTest(false);
    holder.remove(g);
    R.setClearColor(0x000000, 0);
    cam.far = 60;
  }
}

/** Single-pass 64x64 contrast-boosted pattern swatch render (eliminates double PNG encode/decode). */
export function shootSwatch(group, contrast = 3.2) {
  if (!R) init();
  const sz = 96;
  const g = new THREE.Group(); g.add(group);
  R.setClearColor(0x000000, 0);
  holder.add(g); g.updateMatrixWorld(true);
  const box = _box.setFromObject(g), c = box.getCenter(_c), s = box.getSize(_s);
  const r = Math.max(s.x, s.y, s.z) * 0.6 + 0.08;
  cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.near = 0.1; cam.far = 80; cam.updateProjectionMatrix();
  const d = 12, cp = Math.cos(1.5);
  cam.position.set(c.x, c.y + Math.sin(1.5) * d, c.z + cp * d); cam.lookAt(c);
  try {
    R.setViewport(0, MAX_SIZE - sz, sz, sz);
    R.setScissor(0, MAX_SIZE - sz, sz, sz);
    R.setScissorTest(true);
    R.render(scene, cam);
    if (!swCv) { swCv = document.createElement('canvas'); swCv.width = swCv.height = 64; swCx = swCv.getContext('2d', { willReadFrequently: true }); }
    if (!swCx) return '';
    swCx.imageSmoothingEnabled = false;
    swCx.clearRect(0, 0, 64, 64);
    swCx.drawImage(R.domElement, 15, 15, 66, 66, 0, 0, 64, 64);
    const img = swCx.getImageData(0, 0, 64, 64), p = img.data;
    let n = 0, mr = 0, mg = 0, mb = 0;
    for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200) { mr += p[i]; mg += p[i + 1]; mb += p[i + 2]; n++; }
    if (n > 0) {
      mr /= n; mg /= n; mb /= n;
      for (let i = 0; i < p.length; i += 4) {
        p[i] = Math.max(0, Math.min(255, mr + (p[i] - mr) * contrast));
        p[i + 1] = Math.max(0, Math.min(255, mg + (p[i + 1] - mg) * contrast));
        p[i + 2] = Math.max(0, Math.min(255, mb + (p[i + 2] - mb) * contrast));
        p[i + 3] = 255;
      }
      swCx.putImageData(img, 0, 0);
    }
    return swCv.toDataURL('image/webp', 0.92);
  } finally {
    R.setScissorTest(false);
    holder.remove(g);
    g.traverse((/** @type {any} */ x) => { if (x.geometry) x.geometry.dispose(); });
    cam.far = 60;
  }
}

function toBlobUrl(cv, fmt = 'image/webp', q = 0.9) {
  return new Promise((res) => {
    try {
      cv.toBlob((b) => res(b ? URL.createObjectURL(b) : ''), fmt, q);
    } catch {
      res('');
    }
  });
}

/**
 * Time-sliceable turntable strip generator (yields per angle and encodes off-thread when `useBlob` is true).
 * @param {THREE.Object3D} group
 * @param {number} count
 * @param {number} cellPx
 * @param {number} [yaw0=0.78]
 * @param {number} [pitch=0.45]
 * @param {number} [perStep=2]
 * @param {boolean} [useBlob=false]
 */
export function* shootSpinStripSteps(group, count, cellPx, yaw0 = 0.78, pitch = 0.45, perStep = 2, useBlob = false) {
  if (!R) init(!useBlob);
  const sz = Math.min(MAX_SIZE, Math.max(16, cellPx | 0));
  const cv = document.createElement('canvas');
  cv.width = sz * count; cv.height = sz;
  const cx = cv.getContext('2d');
  if (!cx) return '';
  const g = new THREE.Group(); g.add(group);
  g.updateMatrixWorld(true);
  const box = _box.setFromObject(g), c = box.getCenter(_c).clone(), s = box.getSize(_s);
  const r = Math.max(s.x, s.y, s.z) * 0.6 + 0.08;
  const d = 12, cp = Math.cos(pitch);
  if (useBlob && R && R.compileAsync) {
    holder.add(g);
    scene.updateMatrixWorld(true);
    let compiled = false;
    R.compileAsync(scene, cam).then(() => { compiled = true; }, () => { compiled = true; });
    holder.remove(g);
    while (!compiled) yield 'wait';
  }
  for (let i = 0; i < count; i += perStep) {
    R.setClearColor(0x000000, 0);
    holder.add(g);
    cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.near = 0.1; cam.far = 80; cam.updateProjectionMatrix();
    try {
      R.setViewport(0, MAX_SIZE - sz, sz, sz);
      R.setScissor(0, MAX_SIZE - sz, sz, sz);
      R.setScissorTest(true);
      const end = Math.min(count, i + perStep);
      for (let j = i; j < end; j++) {
        const yaw = yaw0 + (j / count) * Math.PI * 2;
        cam.position.set(c.x + Math.sin(yaw) * cp * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * cp * d);
        cam.lookAt(c);
        R.render(scene, cam);
        cx.drawImage(R.domElement, 0, 0, sz, sz, j * sz, 0, sz, sz);
      }
    } finally {
      R.setScissorTest(false);
      holder.remove(g);
      cam.far = 60;
    }
    if (i + perStep < count) yield 'gpu';
  }
  if (!useBlob) return cv.toDataURL('image/webp', 0.9);
  yield 'gpu';
  let done = false, outUrl = '';
  toBlobUrl(cv, 'image/webp', 0.9).then((u) => { outUrl = u; done = true; });
  while (!done) yield 'wait';
  return outUrl;
}

/**
 * Render `count` turntable angles of a single already-built model onto one horizontal strip data URL (avoids rebuilding the model `count` times).
 * @param {THREE.Object3D} group
 * @param {number} count
 * @param {number} cellPx
 * @param {number} [yaw0=0.78]
 * @param {number} [pitch=0.45]
 */
export function shootSpinStrip(group, count, cellPx, yaw0 = 0.78, pitch = 0.45) {
  const it = shootSpinStripSteps(group, count, cellPx, yaw0, pitch, count, false);
  for (;;) { const r = it.next(); if (r.done) return r.value || ''; }
}
export function partThumb(id, o = {}) {
  const fn = BUILDERS[id] || tmBuilder(id); if (!fn) return ''; // tails and mantles build from tailmantle.js
  const { built, g } = buildPartGroup(id, fn, o.paint || {});
  g.updateMatrixWorld(true);
  if (built.walker) { const wk = new Walker(built.walker); wk.reset(g); wk.update(0.016, g, _m4.identity(), 0, 0, 0, false, null); }
  const url = shoot(g, o.size || 128, o.yaw ?? 0.78, o.pitch ?? 0.5, o.bg, o.fmt || 'image/png', o.q);
  g.traverse((/** @type {any} */ x) => { if (x.geometry) x.geometry.dispose(); });
  return url;
}
// Any built model (a small machine, a vehicle): rendered once, its geometry freed afterwards.
export function objThumb(group, o = {}) {
  const g = new THREE.Group(); g.add(group);
  const url = shoot(g, o.size || 128, o.yaw ?? 0.78, o.pitch ?? 0.5, o.bg, o.fmt || 'image/png', o.q);
  g.traverse((/** @type {any} */ x) => { if (x.geometry) x.geometry.dispose(); });
  return url;
}

/**
 * Generator version of `objThumb` for Hub UI queues: compiles shaders off-thread via `compileAsync`,
 * renders a single cropped frame, and encodes WebP off-thread via `toBlob` + `URL.createObjectURL`.
 * @param {THREE.Object3D} group
 * @param {{ size?: number, yaw?: number, pitch?: number, bg?: number, fmt?: string, q?: number, keepGeo?: boolean }} [o]
 * @returns {Generator<string, string, any>}
 */
export function* objThumbSteps(group, o = {}) {
  if (!R) init(false);
  const sz = Math.min(MAX_SIZE, Math.max(16, (o.size || 128) | 0));
  const fmt = o.fmt || 'image/webp', q = o.q ?? 0.9;
  const g = new THREE.Group(); g.add(group);
  holder.add(g); g.updateMatrixWorld(true);
  const box = _box.setFromObject(g), c = box.getCenter(_c).clone(), s = box.getSize(_s);
  const r = Math.max(s.x, s.y, s.z) * 0.6 + 0.08;
  const yaw = o.yaw ?? 0.78, pitch = o.pitch ?? 0.5, d = 12, cp = Math.cos(pitch);
  if (R && R.compileAsync) {
    scene.updateMatrixWorld(true);
    let compiled = false;
    R.compileAsync(scene, cam).then(() => { compiled = true; }, () => { compiled = true; });
    holder.remove(g);
    while (!compiled) yield 'wait';
    holder.add(g);
  }
  const snapCv = document.createElement('canvas');
  snapCv.width = snapCv.height = sz;
  const snapCx = snapCv.getContext('2d');
  R.setClearColor(o.bg ?? 0x000000, o.bg === undefined ? 0 : 1);
  cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.near = 0.1; cam.far = 80; cam.updateProjectionMatrix();
  cam.position.set(c.x + Math.sin(yaw) * cp * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * cp * d);
  cam.lookAt(c);
  try {
    R.setViewport(0, MAX_SIZE - sz, sz, sz);
    R.setScissor(0, MAX_SIZE - sz, sz, sz);
    R.setScissorTest(true);
    R.render(scene, cam);
    if (snapCx) snapCx.drawImage(R.domElement, 0, 0, sz, sz, 0, 0, sz, sz);
  } finally {
    R.setScissorTest(false);
    holder.remove(g);
    R.setClearColor(0x000000, 0);
    cam.far = 60;
    if (!o.keepGeo) g.traverse((/** @type {any} */ x) => { if (x.geometry) x.geometry.dispose(); });
  }
  yield 'gpu';
  let done = false, outUrl = '';
  toBlobUrl(snapCv, fmt, q).then((u) => { outUrl = u; done = true; });
  while (!done) yield 'wait';
  return outUrl;
}
// A whole frame, standing: lo is a loadout (missing slots take the defaults).
export function frameThumb(lo = {}, o = {}) {
  const m = new Mech(lo, o.paint || {}, { noBake: true, noWear: o.damage === undefined, noShadow: true, noWires: !Theme.idx, ...(o.opts || {}) });
  if (o.damage !== undefined) m.setDamage(o.damage);
  for (let i = 0; i < (o.frames ?? 4); i++) m.update(1 / 60, o.state || { x: 0, y: 0, z: 0, heading: 0, aim: 0, vx: 0, vz: 0 });
  if (m.blob) m.blob.visible = false;
  if (m.mat.userData.rim) m.mat.userData.rim.value = o.rim ?? 0.12; if (m.mat.userData.char) m.mat.userData.char.value = 1;
  const url = shoot(m.root, o.size || 256, o.yaw ?? 0.78, o.pitch ?? 0.45, o.bg, o.fmt || 'image/png', o.q);
  m.dispose && m.dispose();
  return url;
}
