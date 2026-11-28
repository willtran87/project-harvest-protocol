// Small rendered thumbnails of parts for cards and HUD slots (own tiny renderer, cached as data URLs).
import * as THREE from 'three';
import { BUILDERS } from '../mech/builders.js';
import { tmBuilder } from '../mech/tailmantle.js';
import { toonMat, BASE_PAL } from '../gfx/build.js';
import { foodPal, takeEyes, takeLimb, buildEye } from '../mech/animal.js';
import { Theme } from '../core/theme.js';
import { Walker, Mech } from '../mech/mech.js';

const SIZE = 72;
let R = null, scene, cam, holder;
const cache = new Map();

function init() {
  R = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
  R.setSize(SIZE, SIZE, false);
  R.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(-3, 6, 4); scene.add(sun);
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  holder = new THREE.Group(); scene.add(holder);
}

export function thumb(id, paint = {}) {
  const fn = BUILDERS[id];
  if (!fn || id === 'b_none') return '';
  const key = id + '|' + Theme.idx + '|' + (paint.A ?? '') + (paint.B ?? '') + (paint.G ?? '');
  if (cache.has(key)) return cache.get(key);
  let url = '';
  try {
    if (!R) init();
    const pal = { ...BASE_PAL, ...foodPal(paint), ...paint };
    const mat = toonMat();
    takeEyes(); takeLimb();
    const built = fn(pal, mat, 1);
    const g = new THREE.Group();
    g.add(built.group);
    for (const e of takeEyes()) { const n = new THREE.Object3D(); n.position.set(e.x, e.y, e.z); const b = buildEye(pal, mat, e.s); n.add(b.pupil); n.add(b.brow); built.group.add(n); }
    const l = takeLimb();
    if (l) { g.add(l.u.build(mat)); const f = l.f.build(mat); f.position.set(l.x, l.yE, 0); g.add(f); }
    holder.add(g);
    g.updateMatrixWorld(true);
    // pose walking legs so the card shows them standing, not folded at the origin
    if (built.walker) { const wk = new Walker(built.walker); wk.reset(g); wk.update(0.016, g, new THREE.Matrix4(), 0, 0, 0, false, null); g.updateMatrixWorld(true); }
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const r = Math.max(s.x, s.y, s.z) * 0.62 + 0.05;
    cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.updateProjectionMatrix();
    cam.position.set(c.x + 6, c.y + 5, c.z + 6); cam.lookAt(c);
    R.render(scene, cam);
    url = R.domElement.toDataURL('image/png');
    holder.remove(g);
    g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    mat.dispose();
  } catch (e) { url = ''; }
  cache.set(key, url);
  return url;
}

// ---- review renders: any part or a whole frame, at any size and angle (used by the model gallery and audits) ----
let R2 = null, scene2, cam2, holder2;
function shoot(g, size, yaw, pitch, bg) {
  if (!R2) {
    R2 = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
    scene2 = new THREE.Scene();
    scene2.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(-3, 6, 4); scene2.add(sun);
    cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
    holder2 = new THREE.Group(); scene2.add(holder2);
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
  const pal = { ...BASE_PAL, ...foodPal(o.paint || {}), ...(o.paint || {}) }, mat = toonMat();
  takeEyes(); takeLimb();
  const built = fn(pal, mat, 1), g = new THREE.Group(); g.add(built.group);
  for (const e of takeEyes()) { const n = new THREE.Object3D(); n.position.set(e.x, e.y, e.z); const b = buildEye(pal, mat, e.s); n.add(b.pupil); n.add(b.brow); built.group.add(n); }
  const l = takeLimb(); if (l) { g.add(l.u.build(mat)); const f = l.f.build(mat); f.position.set(l.x, l.yE, 0); g.add(f); }
  g.updateMatrixWorld(true);
  if (built.walker) { const wk = new Walker(built.walker); wk.reset(g); wk.update(0.016, g, new THREE.Matrix4(), 0, 0, 0, false, null); }
  const url = shoot(g, o.size || 128, o.yaw ?? 0.78, o.pitch ?? 0.5, o.bg);
  g.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); mat.dispose();
  return url;
}
// Any built model (a small machine, a vehicle): rendered once, its geometry freed afterwards.
export function objThumb(group, o = {}) {
  const g = new THREE.Group(); g.add(group);
  const url = shoot(g, o.size || 128, o.yaw ?? 0.78, o.pitch ?? 0.5, o.bg);
  g.traverse((x) => { if (x.geometry) x.geometry.dispose(); });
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
