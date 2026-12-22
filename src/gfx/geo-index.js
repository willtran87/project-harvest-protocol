// @ts-check
// Indexed geometry helpers for lossless vertex-count reduction across Builder, mechs, still-life sculptures and world tiles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** @type {Map<number, THREE.BufferGeometry>} */
const _icoCache = new Map();

/**
 * Ensure `geo` carries an index attribute without altering any vertex position, normal or attribute data.
 * @param {THREE.BufferGeometry} geo
 * @returns {THREE.BufferGeometry}
 */
export function ensureIndexed(geo) {
  if (geo.index) return geo;
  const pos = geo.attributes.position;
  const n = pos ? pos.count : 0;
  const idx = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

/**
 * Return an indexed icosahedron of radius `r` and subdivision `detail`.
 * For `detail >= 1` Three.js `PolyhedronGeometry` assigns smooth radial normals `normalize(pos)` to every duplicated vertex,
 * so welding coincident vertices on a cached unit template cuts vertex count by ~82% with bit-identical positions & normals.
 * For `detail <= 0` vertices keep their exact faceted flat normals (sequentially indexed).
 * @param {number} r
 * @param {number} [detail=1]
 * @returns {THREE.BufferGeometry}
 */
export function indexedIcosahedron(r, detail = 1) {
  const d = Math.max(0, detail | 0);
  if (d === 0) {
    const g = new THREE.IcosahedronGeometry(r, 0);
    g.deleteAttribute('uv');
    return ensureIndexed(g);
  }
  let tpl = _icoCache.get(d);
  if (!tpl) {
    const raw = new THREE.IcosahedronGeometry(1, d);
    raw.deleteAttribute('uv');
    const pa = raw.attributes.position.array;
    const na = raw.attributes.normal.array;
    const n = raw.attributes.position.count;
    const map = new Map();
    const posOut = [];
    const norOut = [];
    const idx = new Uint16Array(n);
    let next = 0;
    for (let i = 0; i < n; i++) {
      const x = pa[i * 3], y = pa[i * 3 + 1], z = pa[i * 3 + 2];
      const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
      let vi = map.get(key);
      if (vi === undefined) {
        vi = next++;
        map.set(key, vi);
        posOut.push(x, y, z);
        norOut.push(na[i * 3], na[i * 3 + 1], na[i * 3 + 2]);
      }
      idx[i] = vi;
    }
    tpl = new THREE.BufferGeometry();
    tpl.setAttribute('position', new THREE.Float32BufferAttribute(posOut, 3));
    tpl.setAttribute('normal', new THREE.Float32BufferAttribute(norOut, 3));
    tpl.setIndex(new THREE.BufferAttribute(idx, 1));
    raw.dispose();
    _icoCache.set(d, tpl);
  }
  const out = tpl.clone();
  if (r !== 1) out.scale(r, r, r);
  return out;
}

/**
 * Flip triangle winding in place (used after negative-determinant mirror transforms).
 * @param {THREE.BufferGeometry} geo
 */
export function flipWinding(geo) {
  const idx = geo.index;
  if (idx) {
    const arr = idx.array;
    for (let i = 0; i + 2 < arr.length; i += 3) {
      const t = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = t;
    }
    idx.needsUpdate = true;
    return;
  }
  for (const key in geo.attributes) {
    const at = geo.attributes[key];
    const n = at.itemSize;
    const arr = at.array;
    for (let i = 0; i + 2 < at.count; i += 3) {
      for (let c = 0; c < n; c++) {
        const t = arr[(i + 1) * n + c];
        arr[(i + 1) * n + c] = arr[(i + 2) * n + c];
        arr[(i + 2) * n + c] = t;
      }
    }
    at.needsUpdate = true;
  }
}

/**
 * Merge a non-empty list of BufferGeometries while keeping the result indexed.
 * Fast path avoids `mergeGeometries` overhead when all inputs share identical non-interleaved attribute schemas.
 * @param {THREE.BufferGeometry[]} geos
 * @returns {THREE.BufferGeometry | null}
 */
export function mergeIndexed(geos) {
  if (!geos || !geos.length) return null;
  for (let i = 0; i < geos.length; i++) ensureIndexed(geos[i]);
  if (geos.length === 1) return geos[0].clone();
  const g0 = geos[0];
  const names = Object.keys(g0.attributes);
  const a0 = g0.attributes;
  let fast = true;
  let totalVerts = 0;
  let totalIdx = 0;
  for (let gi = 0; gi < geos.length; gi++) {
    const g = geos[gi];
    if (Object.keys(g.morphAttributes).length || g.morphTargetsRelative !== g0.morphTargetsRelative) { fast = false; break; }
    const ks = Object.keys(g.attributes);
    if (ks.length !== names.length) { fast = false; break; }
    for (let j = 0; j < ks.length; j++) {
      const k = ks[j], a = /** @type {any} */ (g.attributes[k]), b = /** @type {any} */ (a0[k]);
      if (!b || a.isInterleavedBufferAttribute || a.array.constructor !== b.array.constructor || a.itemSize !== b.itemSize || a.normalized !== b.normalized || a.gpuType !== b.gpuType) {
        fast = false;
        break;
      }
    }
    if (!fast) break;
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : 0;
  }
  if (!fast) return mergeGeometries(geos, false);

  const out = new THREE.BufferGeometry();
  for (let j = 0; j < names.length; j++) {
    const name = names[j];
    const b = a0[name];
    const itemSize = b.itemSize;
    const Ctor = /** @type {any} */ (b.array.constructor);
    const arr = new Ctor(totalVerts * itemSize);
    let off = 0;
    for (let gi = 0; gi < geos.length; gi++) {
      const a = geos[gi].attributes[name];
      arr.set(a.array, off);
      off += a.count * itemSize;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, itemSize, b.normalized));
  }
  const idxArr = totalVerts > 65535 ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);
  let iOff = 0;
  let vOff = 0;
  for (let gi = 0; gi < geos.length; gi++) {
    const g = geos[gi];
    const src = /** @type {THREE.BufferAttribute} */ (g.index).array;
    for (let k = 0; k < src.length; k++) idxArr[iOff + k] = src[k] + vOff;
    iOff += src.length;
    vOff += g.attributes.position.count;
  }
  out.setIndex(new THREE.BufferAttribute(idxArr, 1));
  return out;
}

/**
 * Freeze static Object3D transforms (`updateMatrix(); matrixAutoUpdate = false`) on a non-dynamic subtree.
 * Skips any branch tagged `userData.dyn` or `userData.turns` or `userData.moving`.
 * @param {THREE.Object3D} root
 */
export function freezeStatic(root) {
  if (!root) return;
  const walk = (/** @type {any} */ o) => {
    const u = o.userData;
    if (u && (u.dyn || u.turns || u.moving)) return;
    o.updateMatrix();
    o.matrixAutoUpdate = false;
    const kids = o.children;
    for (let i = 0; i < kids.length; i++) walk(kids[i]);
  };
  walk(root);
}
