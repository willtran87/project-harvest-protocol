// Small rendered thumbnails of parts for cards and HUD slots (own tiny renderer, cached as data URLs).
import * as THREE from 'three';
import { BUILDERS } from '../mech/builders.js';
import { toonMat, BASE_PAL } from '../gfx/build.js';
import { foodPal, takeEyes, takeLimb, buildEye } from '../mech/animal.js';
import { Theme } from '../core/theme.js';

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
