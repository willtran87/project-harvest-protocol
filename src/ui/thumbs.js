// @ts-check
// Small rendered thumbnails of parts for cards and HUD slots (own tiny renderer, cached as data URLs).
import * as THREE from 'three';
import { BUILDERS } from '../mech/builders.js';
import { tmBuilder } from '../mech/tailmantle.js';
import { toonMat, BASE_PAL, setSoft } from '../gfx/build.js';
import { foodPal, takeEyes, takeLimb, buildEye } from '../mech/animal.js';
import { cozyPartPal } from '../mech/species-pal.js';
import { warPaint, warSeed, warSurface } from '../mech/warsurf.js';
import { hipJoints } from '../mech/sockets.js';
import { Theme } from '../core/theme.js';
import { Walker, Mech } from '../mech/mech.js';

const SIZE = 72;
let R = null, scene, cam, holder, thumbMat = null, RReady = false, RWarming = false;
const cache = new Map(), _p = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _box = new THREE.Box3();

function buildPartGroup(id, fn, paint = {}) {
  const war = !!Theme.idx, wp = war ? warPaint(paint, false) : {};
  const base = { ...BASE_PAL, ...foodPal(wp), ...wp };
  const pal = war ? base : cozyPartPal(id, base), mat = thumbMat || (thumbMat = toonMat());
  warSurface(mat, war, war ? warSeed({ core: id }, 0) : 0, false);
  takeEyes(); takeLimb();
  if (!war) setSoft(1.7);
  let built;
  try { built = fn(pal, mat, 1); } finally { if (!war) setSoft(1); }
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
  R.setSize(SIZE, SIZE, false);
  R.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(-3, 6, 4); scene.add(sun);
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  holder = new THREE.Group(); scene.add(holder);
  const mat = thumbMat || (thumbMat = toonMat());
  const pin = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), mat);
  pin.position.set(0, 0, 200); pin.frustumCulled = false; scene.add(pin);
  if (syncCompile) { R.compile(scene, cam); RReady = true; }
}

/** Pre-create and off-thread compile the thumbnail WebGL renderer so the first part render does not stall. */
export function warmThumbRenderer() {
  if (RReady) return false;
  if (!R && !RWarming) {
    RWarming = true;
    try {
      init(false);
      scene.updateMatrixWorld(true);
      if (R && R.compileAsync) {
        R.compileAsync(scene, cam).then(() => { RReady = true; RWarming = false; }, () => { RReady = true; RWarming = false; });
        return true;
      }
      RReady = true; RWarming = false;
    } catch (e) { RReady = true; RWarming = false; }
  }
  return RWarming;
}

const paintKey = (paint) => (Theme.idx ? (paint.A ?? '') + (paint.B ?? '') + (paint.G ?? '') : 'cozy');
/** True when a part id has a 3D thumbnail builder. */
export const hasThumb = (id) => !!id && id !== 'b_none' && !!(BUILDERS[id] || tmBuilder(id));
/** A thumbnail already made by thumb(), or '' (never renders: the loading screen and fast tab switches use it). */
export const madeThumb = (id, paint = {}) => cache.get(id + '|' + Theme.idx + '|' + paintKey(paint)) || '';
export function thumb(id, paint = {}) {
  const fn = BUILDERS[id] || tmBuilder(id);
  if (!fn || id === 'b_none') return '';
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
    R.render(scene, cam);
    url = R.domElement.toDataURL('image/png');
    holder.remove(g);
    g.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); });
  } catch (e) { url = ''; }
  cache.set(key, url);
  return url;
}

// ---- review renders: any part or a whole frame, at any size and angle (used by the model gallery and audits) ----
let R2 = null, scene2, cam2, holder2, thumbMat2 = null;
function shoot(g, size, yaw, pitch, bg) {
  if (!R2) {
    R2 = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
    scene2 = new THREE.Scene();
    scene2.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(-3, 6, 4); scene2.add(sun);
    cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
    holder2 = new THREE.Group(); scene2.add(holder2);
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), thumbMat2 || (thumbMat2 = toonMat()));
    pin.position.set(0, 0, 200); pin.frustumCulled = false; scene2.add(pin);
    R2.compile(scene2, cam2);
  }
  R2.setSize(size, size, false);
  R2.setClearColor(bg ?? 0x000000, bg === undefined ? 0 : 1);
  holder2.add(g); g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const r = Math.max(s.x, s.y, s.z) * 0.6 + 0.08;
  cam2.left = -r; cam2.right = r; cam2.top = r; cam2.bottom = -r; cam2.updateProjectionMatrix();
  const d = 12, cp = Math.cos(pitch);
  cam2.position.set(c.x + Math.sin(yaw) * cp * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * cp * d); cam2.lookAt(c);
  R2.render(scene2, cam2);
  const url = R2.domElement.toDataURL('image/png');
  holder2.remove(g);
  return url;
}
export function partThumb(id, o = {}) {
  const fn = BUILDERS[id] || tmBuilder(id); if (!fn) return ''; // tails and mantles build from tailmantle.js
  const { built, g } = buildPartGroup(id, fn, o.paint || {});
  g.updateMatrixWorld(true);
  if (built.walker) { const wk = new Walker(built.walker); wk.reset(g); wk.update(0.016, g, _m4.identity(), 0, 0, 0, false, null); }
  const url = shoot(g, o.size || 128, o.yaw ?? 0.78, o.pitch ?? 0.5, o.bg);
  g.traverse((/** @type {any} */ x) => { if (x.geometry) x.geometry.dispose(); });
  return url;
}
// Any built model (a small machine, a vehicle): rendered once, its geometry freed afterwards.
export function objThumb(group, o = {}) {
  const g = new THREE.Group(); g.add(group);
  const url = shoot(g, o.size || 128, o.yaw ?? 0.78, o.pitch ?? 0.5, o.bg);
  g.traverse((/** @type {any} */ x) => { if (x.geometry) x.geometry.dispose(); });
  return url;
}
// A whole frame, standing: lo is a loadout (missing slots take the defaults).
export function frameThumb(lo = {}, o = {}) {
  const m = new Mech(lo, o.paint || {}, o.opts || {});
  if (o.damage !== undefined) m.setDamage(o.damage);
  for (let i = 0; i < (o.frames ?? 8); i++) m.update(1 / 60, o.state || { x: 0, y: 0, z: 0, heading: 0, aim: 0, vx: 0, vz: 0 });
  if (m.blob) m.blob.visible = false;
  if (m.mat.userData.rim) m.mat.userData.rim.value = o.rim ?? 0.12; if (m.mat.userData.char) m.mat.userData.char.value = 1; // (and the frame mask it writes to alpha would make the picture see-through) // the in-game rim light is tuned for the pixel pipeline; flat renders wash out with it
  const url = shoot(m.root, o.size || 256, o.yaw ?? 0.78, o.pitch ?? 0.45, o.bg);
  m.dispose && m.dispose();
  return url;
}
