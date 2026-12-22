// @ts-check
// Draw-call reduction for assembled frames.
// A frame is built from dozens of small part builds, each its own mesh, and every mesh is drawn in several passes.
// Once the rig has run a few frames, anything the rig does not hold a reference to cannot be animated on its own,
// so those meshes are merged into one mesh per material under the nearest node the rig does move.
import * as THREE from 'three';
import { DEBUG, report } from '../core/report.js';
import { Theme } from '../core/theme.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ensureIndexed, flipWinding } from '../gfx/geo-index.js';

const SKIP_KEYS = new Set(['game', 'fx', 'world', 'scene', 'app', 'px', 'audio', 'battle', 'owner', 'mat', 'pal', 'stats', 'loadout', 'paint']);

// Every Object3D the rig (or its animation state) holds on to.
export function tracked(mech) {
  const set = new Set(), seen = new Set();
  let budget = 40000;
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || seen.has(v) || budget-- <= 0) return;
    seen.add(v);
    if (v.isObject3D) { set.add(v); return; }
    if (v.isMaterial || v.isBufferGeometry || v.isTexture || v.isVector3 || v.isQuaternion || v.isMatrix4 || v.isColor || v.isEuler || ArrayBuffer.isView(v)) return;
    if (depth > 7) return;
    if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return; }
    if (v instanceof Map) { for (const x of v.values()) walk(x, depth + 1); return; }
    if (v instanceof Set) { for (const x of v) walk(x, depth + 1); return; }
    for (const k in v) { if (SKIP_KEYS.has(k)) continue; let x; try { x = v[k]; } catch (e) { continue; } walk(x, depth + 1); }
  };
  for (const k in mech) { if (SKIP_KEYS.has(k)) continue; walk(mech[k], 0); }
  set.add(mech.root);
  return set;
}

// a part build tags its group with its own solid/glow meshes; nothing on a frame reads those tags
const bare = (ud) => { for (const k in ud) if (k !== 'solid' && k !== 'glow') return false; return true; };
const plain = (o) => (!o.name || o.name === 'neckCollar') && bare(o.userData) && o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender && o.onAfterRender === THREE.Object3D.prototype.onAfterRender;
const sig = (m) => { const g = m.geometry, a = Object.keys(g.attributes).sort().map((k) => k + g.attributes[k].itemSize).join(','); return m.material.uuid + '|' + (m.castShadow ? 1 : 0) + (m.receiveShadow ? 1 : 0) + '|' + m.layers.mask + '|' + m.renderOrder + '|' + (m.frustumCulled ? 1 : 0) + '|' + a; };

// Run a generator below straight through (a frame built whole, on the spot) and hand back what it returns.
const runAll = (it) => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
// mergeGeometries for what is merged here (no index, no morph targets, plain attributes), an attribute at a time with a pause
// between, for a frame made a stage at a time (game/framepool.js). The result is the same; anything else is passed to
// mergeGeometries whole.
function* mergeSteps(geos) {
  const g0 = geos[0]; if (!g0) return mergeGeometries(geos, false);
  const indexed = geos.some((g) => !!g.index);
  if (indexed) for (const g of geos) ensureIndexed(g);
  const names = Object.keys(g0.attributes), a0 = g0.attributes;
  for (const g of geos) {
    if (Object.keys(g.morphAttributes).length || g.morphTargetsRelative !== g0.morphTargetsRelative) return mergeGeometries(geos, false);
    const ks = Object.keys(g.attributes); if (ks.length !== names.length) return mergeGeometries(geos, false);
    for (const k of ks) { const a = g.attributes[k], b = a0[k]; if (!b || a.isInterleavedBufferAttribute || a.array.constructor !== b.array.constructor || a.itemSize !== b.itemSize || a.normalized !== b.normalized || a.gpuType !== b.gpuType) return mergeGeometries(geos, false); }
  }
  const out = new THREE.BufferGeometry();
  let totalVerts = 0;
  for (const n of names) {
    let len = 0; for (const g of geos) { const a = g.attributes[n]; len += a.count * a.itemSize; }
    const b = a0[n], arr = new b.array.constructor(len); let off = 0;
    for (const g of geos) { const a = g.attributes[n]; arr.set(a.array, off); off += a.count * a.itemSize; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, b.itemSize, b.normalized));
    if (n === 'position') totalVerts = len / b.itemSize;
    yield;
  }
  if (indexed) {
    let totalIdx = 0; for (const g of geos) totalIdx += g.index ? g.index.count : 0;
    const idxArr = totalVerts > 65535 ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);
    let iOff = 0, vOff = 0;
    for (const g of geos) {
      const src = g.index.array;
      for (let k = 0; k < src.length; k++) idxArr[iOff + k] = src[k] + vOff;
      iOff += src.length; vOff += g.attributes.position.count;
    }
    out.setIndex(new THREE.BufferAttribute(idxArr, 1));
    yield;
  }
  return out;
}

export function bakeMech(mech) { return runAll(bakeSteps(mech)); }
// the same, a mesh at a time (the frame must not be posed or changed between steps)
export function* bakeSteps(mech) {
  const root = mech.root; if (!root) return 0;
  const keep = tracked(mech);
  yield;
  root.updateMatrixWorld(true);
  let saved = 0;
  const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  const anchors = []; root.traverse((o) => { if (keep.has(o)) anchors.push(o); });
  for (const A of anchors) {
    // meshes below this anchor that hang only off untracked, visible, plain nodes
    const found = [];
    const down = (o) => {
      for (const c of o.children) {
        if (keep.has(c) || !c.visible || !plain(c)) continue;
        if (c.isMesh) { if (c.geometry && c.material && !Array.isArray(c.material) && !c.isInstancedMesh && !c.isSkinnedMesh && !c.morphTargetInfluences && c.children.length === 0) found.push(c); continue; }
        if (c.isLight || c.isCamera || c.isSprite || c.isLine || c.isPoints) continue;
        down(c);
      }
    };
    down(A);
    if (found.length < 2) continue;
    const groups = new Map();
    for (const m of found) { const k = sig(m); (groups.get(k) || groups.set(k, []).get(k)).push(m); }
    inv.copy(A.matrixWorld).invert();
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const geos = [];
      for (const m of list) {
        rel.multiplyMatrices(inv, m.matrixWorld);
        const g = m.geometry.clone();
        g.applyMatrix4(rel);
        if (rel.determinant() < 0) flipWinding(g); // mirrored piece: restore the winding
        geos.push(g);
        yield;
      }
      let merged = null; try { merged = yield* mergeSteps(geos); } catch (e) { merged = null; }
      for (const g of geos) g.dispose();
      if (!merged) continue;
      const first = list[0], mesh = new THREE.Mesh(merged, first.material);
      mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.layers.mask = first.layers.mask; mesh.renderOrder = first.renderOrder; mesh.frustumCulled = first.frustumCulled;
      for (const m of list) { const par = m.parent; par.remove(m); m.geometry.dispose(); saved++; }
      A.add(mesh); saved--;
    }
  }
  // empty leftover groups cost a little traversal: drop them
  const empty = []; root.traverse((o) => { if (!keep.has(o) && !o.isMesh && o.children.length === 0 && plain(o) && o.parent) empty.push(o); });
  for (const o of empty) o.parent.remove(o);
  return saved;
}

// ---------------------------------------------------------------------------------------------------------------
// Rigid skinning for frames that are not the player's own.
// After the merge above a frame is still ~35 separately drawn meshes, because the rig moves that many nodes.
// Here every remaining opaque mesh becomes a "bone": its vertices are copied, untouched, into one mesh per material
// and follow the original node's world matrix through a bone texture. The originals stay in the scene graph (the rig
// still moves them, the game still reads them) but are put on no layer, so they are not drawn. The picture is the
// same; a frame goes from ~35 draws to one per material.
// Anything the copy cannot follow (a swapped material or geometry, a node taken off the frame) undoes it.
const _one = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _rel = new THREE.Matrix4(), _sph = new THREE.Sphere(), _c = new THREE.Vector3();
const skinnable = (m, mech) => m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && m !== mech.blob && m.geometry && m.geometry.attributes.position && m.material && !Array.isArray(m.material)
  && !m.material.transparent && !m.morphTargetInfluences && m.layers.mask !== 0 && !m.userData.hpSkin
  && m.onBeforeRender === THREE.Object3D.prototype.onBeforeRender && m.onAfterRender === THREE.Object3D.prototype.onAfterRender && !m.customDepthMaterial;

// three skins normals with the bone matrix itself, which is only right for rotation and even scale. Parts here are
// stretched and squashed unevenly, so the normal goes through the inverse transpose, exactly as an unskinned mesh's does.
// Rigid skinMech binds 1 bone per vertex (and wires at most 2), so zero-weight bone fetches and multiplies are skipped.
{
  const C = THREE.ShaderChunk;
  if (C.skinbase_vertex && C.skinbase_vertex.indexOf('skinWeight.y > 0.0') < 0) {
    C.skinbase_vertex = `#ifdef USE_SKINNING
\tmat4 boneMatX = getBoneMatrix( skinIndex.x );
\tmat4 boneMatY = mat4( 0.0 );
\tmat4 boneMatZ = mat4( 0.0 );
\tmat4 boneMatW = mat4( 0.0 );
\tif ( skinWeight.y > 0.0 ) boneMatY = getBoneMatrix( skinIndex.y );
\tif ( skinWeight.z > 0.0 ) boneMatZ = getBoneMatrix( skinIndex.z );
\tif ( skinWeight.w > 0.0 ) boneMatW = getBoneMatrix( skinIndex.w );
#endif`;
  }
  if (C.skinning_vertex && C.skinning_vertex.indexOf('if ( skinWeight.y > 0.0 )') < 0) {
    C.skinning_vertex = `#ifdef USE_SKINNING
\tvec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
\tvec4 skinned = boneMatX * skinVertex * skinWeight.x;
\tif ( skinWeight.y > 0.0 ) skinned += boneMatY * skinVertex * skinWeight.y;
\tif ( skinWeight.z > 0.0 ) skinned += boneMatZ * skinVertex * skinWeight.z;
\tif ( skinWeight.w > 0.0 ) skinned += boneMatW * skinVertex * skinWeight.w;
\ttransformed = ( bindMatrixInverse * skinned ).xyz;
#endif`;
  }
  const from = 'objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;';
  const to = '{ mat3 hpSkinM = mat3( skinMatrix ); vec3 hpC0 = cross( hpSkinM[1], hpSkinM[2] ); float hpDet = dot( hpSkinM[0], hpC0 ); objectNormal = abs( hpDet ) > 1e-12 ? mat3( hpC0, cross( hpSkinM[2], hpSkinM[0] ), cross( hpSkinM[0], hpSkinM[1] ) ) * ( ( hpDet < 0.0 ? -1.0 : 1.0 ) * objectNormal ) : objectNormal; }';
  if (C.skinnormal_vertex.indexOf(from) >= 0) {
    C.skinnormal_vertex = C.skinnormal_vertex
      .replace('mat4 skinMatrix = mat4( 0.0 );\n\tskinMatrix += skinWeight.x * boneMatX;\n\tskinMatrix += skinWeight.y * boneMatY;\n\tskinMatrix += skinWeight.z * boneMatZ;\n\tskinMatrix += skinWeight.w * boneMatW;',
        'mat4 skinMatrix = skinWeight.x * boneMatX;\n\tif ( skinWeight.y > 0.0 ) skinMatrix += skinWeight.y * boneMatY;\n\tif ( skinWeight.z > 0.0 ) skinMatrix += skinWeight.z * boneMatZ;\n\tif ( skinWeight.w > 0.0 ) skinMatrix += skinWeight.w * boneMatW;')
      .replace(from, to);
  }
}

// Far level of detail for a skinned frame (set by the swarm's field pass, src/game/swarm.js): with many frames on the field, the
// ones furthest from the player give up their own shadow (the blob under them stays) and their cable layer, and their rig runs
// on alternate frames (Mech.update). `near` frames always stay whole; nothing changes until more than `full` are alive.
// Past `mid` in the ranking the rig runs on every third frame.
export const LOD = { on: true, near: 8, full: 10, mid: 16 };
if (DEBUG && typeof window !== 'undefined') window.__hpLod = LOD;
let _lodSeq = 0;
export function lodMech(mech, lod) {
  const S = mech._skin, W = mech.wires || null;
  if (!S) { mech.lod = 0; return; }
  if (mech.lod === lod && mech._lodS === S && mech._lodW === W) return;
  if (lod && !mech.lod) mech._lodN = (_lodSeq = (_lodSeq + 1) % 6); // spread the held frames evenly across phases
  mech.lod = lod; mech._lodS = S; mech._lodW = W;
  for (const sm of S.meshes) {
    const U = sm.userData; if (U.cs0 === undefined) { U.cs0 = sm.castShadow; U.aux = !sm.castShadow && sm.material !== mech.mat && !!sm.material.isMeshToonMaterial; }
    sm.castShadow = lod || mech.off ? false : U.cs0;
    sm.visible = !mech.off && (!U.aux || !lod);
  }
  if (W) {
    if (W.mesh) W.mesh.visible = !mech.off && !lod;
    if (W.glow) W.glow.visible = !mech.off && !lod;
  }
  if (mech.footBlobs) {
    const showF = !mech.off && !lod;
    for (let i = 0; i < mech.footBlobs.length; i++) mech.footBlobs[i].visible = showF;
  }
}

export const BAKE = { skin: true, strip: true }; // switches for comparing against the unskinned frame, and against frames that keep all their pieces
if (DEBUG && typeof window !== 'undefined') window.__hpBake = BAKE;

export function skinMech(mech) { return runAll(skinSteps(mech)); }
// the same, a mesh at a time (the frame must not be posed or changed between steps)
export function* skinSteps(mech) {
  const root = mech.root; if (!root || mech._skin) return 0;
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((o) => { if (skinnable(o, mech)) { const k = sig(o); (groups.get(k) || groups.set(k, []).get(k)).push(o); } });
  const bones = [], index = new Map(), meshes = [], masks = [];
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(); // (its own: another frame may be skinned between the steps)
  let rad = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = [];
    for (const m of list) {
      let bi = index.get(m); if (bi === undefined) { bi = bones.length; bones.push(m); index.set(m, bi); }
      const g = m.geometry.clone();
      for (const k in g.morphAttributes) delete g.morphAttributes[k];
      const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      if (m.matrixWorld.determinant() * root.matrixWorld.determinant() < 0) flipWinding(g); // mirrored node: its triangles arrive wound the other way
      geos.push(g);
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      _rel.multiplyMatrices(inv, m.matrixWorld); _sph.copy(m.geometry.boundingSphere).applyMatrix4(_rel);
      rad = Math.max(rad, _c.set(0, 1.5, 0).distanceTo(_sph.center) + _sph.radius);
      yield;
    }
    let merged = null; try { merged = yield* mergeSteps(geos); } catch (e) { merged = null; }
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const first = list[0], sm = new THREE.SkinnedMesh(merged, first.material);
    sm.castShadow = first.castShadow; sm.receiveShadow = first.receiveShadow; sm.layers.mask = first.layers.mask; sm.renderOrder = first.renderOrder;
    sm.userData.hpSkin = true; sm.userData.list = list;
    sm.userData.src = list.map((m) => m.geometry); // what each run of triangles was copied from, in order (staged damage, below)
    meshes.push(sm);
  }
  if (!meshes.length) return 0;
  const used = new Set(); for (const sm of meshes) for (const m of sm.userData.list) used.add(m);
  const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  const hidden = new Uint8Array(bones.length);
  const base = THREE.Skeleton.prototype.update;
  const prevW = new Float32Array(bones.length * 13);
  let uploaded = false, lastRid = 0;
  skeleton.update = function () {
    const rid = /** @type {any} */ (THREE.Skeleton)._hpRenderId || 0;
    if (rid > 0 && rid === lastRid) return;
    if (uploaded) {
      let same = true;
      for (let i = 0, o = 0; i < bones.length; i++, o += 13) {
        const e = bones[i].matrixWorld.elements;
        if (
          prevW[o] !== e[0] || prevW[o + 1] !== e[1] || prevW[o + 2] !== e[2] ||
          prevW[o + 3] !== e[4] || prevW[o + 4] !== e[5] || prevW[o + 5] !== e[6] ||
          prevW[o + 6] !== e[8] || prevW[o + 7] !== e[9] || prevW[o + 8] !== e[10] ||
          prevW[o + 9] !== e[12] || prevW[o + 10] !== e[13] || prevW[o + 11] !== e[14] ||
          prevW[o + 12] !== hidden[i]
        ) {
          same = false;
          break;
        }
      }
      if (same) { lastRid = rid; return; }
    }
    base.call(this);
    uploaded = true; lastRid = rid;
    const bm = this.boneMatrices;
    for (let i = 0, p = 0; i < hidden.length; i++, p += 13) {
      const e = bones[i].matrixWorld.elements;
      prevW[p] = e[0]; prevW[p + 1] = e[1]; prevW[p + 2] = e[2];
      prevW[p + 3] = e[4]; prevW[p + 4] = e[5]; prevW[p + 5] = e[6];
      prevW[p + 6] = e[8]; prevW[p + 7] = e[9]; prevW[p + 8] = e[10];
      prevW[p + 9] = e[12]; prevW[p + 10] = e[13]; prevW[p + 11] = e[14];
      prevW[p + 12] = hidden[i];
      const o = i * 16, s = bm[o] + bm[o + 1] + bm[o + 2] + bm[o + 4] + bm[o + 5] + bm[o + 6] + bm[o + 8] + bm[o + 9] + bm[o + 10] + bm[o + 12] + bm[o + 13] + bm[o + 14];
      if (hidden[i] || s !== s) bm.fill(0, o, o + 16);
    }
  };
  let saved = 0;
  for (const sm of meshes) {
    sm.bind(skeleton, _one);
    sm.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), rad * 1.5 + 1); // generous and fixed: the pose changes, the reach does not
    sm.frustumCulled = true; sm.userData.cs0 = sm.castShadow; if (mech.off || mech.lod) sm.castShadow = false;
    root.add(sm); saved += sm.userData.list.length - 1; delete sm.userData.list;
  }
  for (const b of bones) { masks.push(b.layers.mask); b.layers.mask = 0; }
  mech._skin = { bones, masks, meshes, skeleton, hidden, mats: bones.map((b) => b.material), geos: bones.map((b) => b.geometry), shown: 0, cut: false };
  return saved;
}

// ---------------------------------------------------------------------------------------------------------------
// Staged damage: pieces come off a skinned frame at each break (75 / 50 / 25% of its hull, Mech.setDamage).
// A frame is a heap of separate closed pieces (plates, trim, pots, add-ons) that overlap one another, so taking a piece away
// shows the piece under it. The first time a frame is damaged every bone's triangles are sorted into their connected pieces,
// and each piece is given the break it comes off at (0 = it stays): small trim first, then plates and add-ons, then the big
// outer pieces, always worst on one side, which is what changes the outline. What a lost piece covered is left raw ("scar").
// The skinned copies are then reordered so the pieces that go at the third break are last, the second before them, and so on:
// a break is a shorter draw range, with no extra draw call, no shader work and fewer triangles drawn.
// The plan is kept against the source geometry, so the real meshes can be cut the same way when the copy is undone
// (unskinMech): remains and wreckage made from a stripped frame are stripped too.
const PLANS = new WeakMap(); // source geometry -> { st, sc }: per triangle, the break it comes off at, and the break that bares it (+ a shade in the upper bits)
const STRIP_ORDER = [0, 3, 2, 1];
const SCAR = [[0x2a1512, 0x9a1c20, 0xff8a30, 0xc9d2de], [0xfff2d8, 0xf2c48a, 0xe8a8b8, 0xfff2d8]]; // war: char, raw, still hot, bare metal; market: cream, sponge, jam
const SCAR_FX = [288, 160]; // the surface class a scar is drawn with: plain (no plating over it) in the war layer, sponge in the market
const _col = new THREE.Color(), _scar = SCAR.map((l) => l.map((h) => { _col.setHex(h); return [_col.r, _col.g, _col.b]; }));

// the connected pieces of a triangle soup: a piece id per triangle
export function pieces(geo) { return runAll(piecesSteps(geo)); }
// the same, a few thousand vertices or triangles per step
export function* piecesSteps(geo) {
  const pos = geo.attributes.position; if (!pos || pos.isInterleavedBufferAttribute || pos.itemSize !== 3) return null;
  const pa = pos.array, ix = geo.index ? geo.index.array : null, nv = pos.count, nt = ((ix ? ix.length : nv) / 3) | 0;
  // vertices at one place are one vertex: an open-addressed table of quantised positions (this runs on a live frame, so no Map)
  let cap = 64; while (cap < nv * 2) cap <<= 1; const mask = cap - 1, tab = new Int32Array(cap).fill(-1), q3 = new Int32Array(nv * 3), par = new Int32Array(nv);
  for (let v = 0; v < nv; v++) {
    if ((v & 4095) === 4095) yield;
    const x = Math.round(pa[v * 3] * 1024) | 0, y = Math.round(pa[v * 3 + 1] * 1024) | 0, z = Math.round(pa[v * 3 + 2] * 1024) | 0; q3[v * 3] = x; q3[v * 3 + 1] = y; q3[v * 3 + 2] = z;
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask;
    for (;;) { const e = tab[h]; if (e < 0) { tab[h] = v; par[v] = v; break; } if (q3[e * 3] === x && q3[e * 3 + 1] === y && q3[e * 3 + 2] === z) { par[v] = e; break; } h = (h + 1) & mask; }
  }
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  yield;
  for (let t = 0; t < nt; t++) { if ((t & 4095) === 4095) yield; const a = find(ix ? ix[t * 3] : t * 3), b = find(ix ? ix[t * 3 + 1] : t * 3 + 1), c = find(ix ? ix[t * 3 + 2] : t * 3 + 2); if (b !== a) par[b] = a; if (c !== a) par[find(c)] = a; }
  const id = new Int32Array(nt), dense = new Int32Array(nv).fill(-1); let n = 0;
  yield;
  for (let t = 0; t < nt; t++) { if ((t & 4095) === 4095) yield; const r = find(ix ? ix[t * 3] : t * 3); let q = dense[r]; if (q < 0) { q = n++; dense[r] = q; } id[t] = q; }
  return { id, n, nt };
}

// (a generator: the work is done a slice at a time from skinTick, see planTick, so it never costs a frame. It yields between bones.)
function* planStrip(mech) {
  const S = mech._skin, root = mech.root, layer = Theme.idx === 1 ? 0 : 1, gentle = layer === 1, inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  const arms = (mech.arms || []).map((a) => a && a.pivot), head = mech.head && mech.head.group, legs = mech.legs && mech.legs.group;
  const regOf = (o) => { for (let p = o; p && p !== root; p = p.parent) { if (p === legs) return 0; if (p === head) return 1; if (arms.includes(p)) return 2; } return 3; };
  const all = [], per = []; let H = 0.5;
  for (const b of S.bones) {
    const g = b.geometry, solid = b.material === mech.mat, glow = !solid && b.material.isMeshBasicMaterial;
    if (PLANS.has(g) || (!solid && !glow)) { per.push(null); continue; }
    const P = yield* piecesSteps(g); if (!P) { per.push(null); continue; }
    const pa = g.attributes.position.array, ca = g.attributes.color && g.attributes.color.itemSize === 3 ? g.attributes.color.array : null, ix = g.index ? g.index.array : null, nt = P.nt;
    const e = rel.multiplyMatrices(inv.copy(root.matrixWorld).invert(), b.matrixWorld).elements, cen = new Float32Array(nt * 3), cs = [], reg = regOf(b); // (measured in the frame's own space, as it stands this frame)
    // per piece: its box, where it is, its colour (flat arrays: this loop is the cost of the whole plan)
    const W = 13, acc = new Float64Array(P.n * W), idt = P.id, e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e8 = e[8], e9 = e[9], e10 = e[10], e12 = e[12], e13 = e[13], e14 = e[14];
    for (let i = 0; i < P.n; i++) { const o = i * W; acc[o] = acc[o + 1] = acc[o + 2] = 1e9; acc[o + 3] = acc[o + 4] = acc[o + 5] = -1e9; }
    for (let t = 0; t < nt; t++) {
      if ((t & 2047) === 2047) yield;
      const o = idt[t] * W; let sx = 0, sy = 0, sz = 0;
      for (let q = 0; q < 3; q++) {
        const v = (ix ? ix[t * 3 + q] : t * 3 + q) * 3, x = pa[v], y = pa[v + 1], z = pa[v + 2], wx = e0 * x + e4 * y + e8 * z + e12, wy = e1 * x + e5 * y + e9 * z + e13, wz = e2 * x + e6 * y + e10 * z + e14;
        if (wx < acc[o]) acc[o] = wx; if (wx > acc[o + 3]) acc[o + 3] = wx; if (wy < acc[o + 1]) acc[o + 1] = wy; if (wy > acc[o + 4]) acc[o + 4] = wy; if (wz < acc[o + 2]) acc[o + 2] = wz; if (wz > acc[o + 5]) acc[o + 5] = wz;
        sx += wx; sy += wy; sz += wz; if (ca) { acc[o + 9] += ca[v]; acc[o + 10] += ca[v + 1]; acc[o + 11] += ca[v + 2]; }
      }
      cen[t * 3] = sx / 3; cen[t * 3 + 1] = sy / 3; cen[t * 3 + 2] = sz / 3; acc[o + 6] += sx / 3; acc[o + 7] += sy / 3; acc[o + 8] += sz / 3; acc[o + 12]++;
    }
    let top = 0;
    for (let i = 0; i < P.n; i++) {
      const o = i * W, n = acc[o + 12] || 1, c = { n, x0: acc[o], y0: acc[o + 1], z0: acc[o + 2], x1: acc[o + 3], y1: acc[o + 4], z1: acc[o + 5], cx: acc[o + 6] / n, cy: acc[o + 7] / n, cz: acc[o + 8] / n, r: acc[o + 9] / (n * 3), g: acc[o + 10] / (n * 3), b: acc[o + 11] / (n * 3), reg, solid, st: 0, d: 0, keep: false, w: 0 };
      c.d = Math.hypot(c.x1 - c.x0, c.y1 - c.y0, c.z1 - c.z0); if (c.d > top) top = c.d; if (solid && c.y1 > H) H = c.y1; cs.push(c); all.push(c);
    }
    // what a bone is built round always stays: its biggest piece, and in the limbs and head whatever is near that size
    // (a head keeps its face: only what stands well clear of the skull, ears, horns, a hat, can go)
    if (solid) {
      const k = reg === 0 ? 0.45 : reg === 1 ? 0.5 : reg === 2 ? 0.7 : 0.999; let T = null; for (const c of cs) if (c.d >= top * k) { c.keep = true; if (c.d === top) T = c; }
      if (reg === 1 && T) for (const c of cs) if (!c.keep && Math.hypot(c.cx - T.cx, c.cy - T.cy, c.cz - T.cz) < T.d * 0.4) c.keep = true;
    }
    per.push({ g, P, cen, cs, st: new Uint8Array(nt), sc: new Uint8Array(nt), solid });
    yield;
  }
  // its height for sizing pieces is that of its bulk: a pole or an aerial on top must not make every plate count as small
  { let sy = 0, sn = 0; for (const c of all) if (c.solid && c.cy === c.cy) { sy += c.cy * c.n; sn += c.n; } const bulk = sn ? (sy / sn) * 2 : H; H = Math.max(0.5, Math.min(H, Math.max(bulk, mech.height > 0 ? mech.height : 0))); }
  // the side that takes it: somewhere across the front, and from above
  const a =(Math.random() - 0.5) * 2.6, dl = Math.hypot(1, 0.45), Dx = Math.sin(a) / dl, Dy = 0.45 / dl, Dz = Math.cos(a) / dl, Rn = 0.35 * H;
  // index 0 unused: stations are 1..3
  const cols = /** @type {number[][]} */ ([null, [], [], []]), at = /** @type {number[][]} */ ([null, [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]), gone = [];
  // A frame is hundreds of small pieces, so "small" alone would take whole limbs: each bone gives up only so much of itself
  // by each break (most from the body, least from the legs and head), worst-placed pieces first.
  const CAP = [[0.03, 0.08, 0.15], [0.05, 0.12, 0.22], [0.05, 0.16, 0.3], [0.12, 0.3, 0.5]];
  for (const B of per) {
    if (!B || !B.solid || !B.cs.length) continue;
    const list = [];
    for (const c of B.cs) {
      if (c.keep) continue;
      c.w = ((c.cx * Dx + (c.cy - 0.55 * H) * Dy + c.cz * Dz) / Rn) + (Math.random() - 0.5) * 0.6 - (c.reg === 0 ? 0.45 : c.reg === 1 ? 0.35 : c.reg === 2 ? 0.15 : 0) - (gentle ? 0.2 : 0);
      if (c.w === c.w) list.push(c);
    }
    list.sort((p, q) => q.w - p.w);
    const cap = CAP[B.cs[0].reg], nt = B.P.nt; let used = 0;
    for (const c of list) {
      const w = c.w, s = c.d / H; let st = 0;
      if (s < 0.2) st = w > 0.6 ? 1 : w > 0.0 ? 2 : w > -0.3 ? 3 : 0;
      else if (s < 0.42) { if (c.reg) st = gentle ? (w > 0.7 ? 2 : w > 0.25 ? 3 : 0) : w > 0.95 ? 1 : w > 0.4 ? 2 : w > 0.0 ? 3 : 0; }
      else if (!gentle && c.reg > 1) st = w > 0.85 ? 2 : w > 0.4 ? 3 : 0;
      while (st && st <= 3 && used + c.n > cap[st - 1] * nt) st++;
      if (!st || st > 3) continue;
      c.st = st; used += c.n;
    }
  }
  // The wound: scattered trim alone does not read at fight distance, so the second and third breaks also take everything
  // in one place, a bite out of the upper body on the side that took it (and the shoulder with it), down to the piece each
  // bone is built round, which is left raw. The market layer gets one small bite, at the last break, with sponge under it.
  const hl = Math.hypot(Dx, Dz) || 1, wx = (Dx / hl) * 0.2 * H, wy = 0.62 * H, wz = (Dz / hl) * 0.2 * H, bite = gentle ? [0, 0, 0.17 * H] : [0, 0.21 * H, 0.31 * H];
  for (const B of per) {
    if (!B || !B.solid || !B.cs.length || B.cs[0].reg < 2) continue;
    let top = B.cs[0]; for (const c of B.cs) if (c.d > top.d) top = c;
    for (const c of B.cs) {
      if (c === top) continue;
      const d = Math.hypot(c.cx - wx, c.cy - wy, c.cz - wz) * (c.d > 0.42 * H ? 1.6 : 1), st = d < bite[1] ? 2 : d < bite[2] ? 3 : 0;
      if (st && (!c.st || st < c.st)) c.st = st;
    }
  }
  for (const c of all) if (c.solid && c.st) { gone.push(c); const A = at[c.st]; A[0] += c.cx * c.n; A[1] += c.cy * c.n; A[2] += c.cz * c.n; A[3] += c.n; }
  yield;
  // a lamp goes with the plate it was set in
  for (const c of all) if (!c.solid) { let s = 0; for (const q of gone) { const mx = (q.x1 - q.x0) * 0.1 + 0.02, my = (q.y1 - q.y0) * 0.1 + 0.02, mz = (q.z1 - q.z0) * 0.1 + 0.02; if (c.cx > q.x0 - mx && c.cx < q.x1 + mx && c.cy > q.y0 - my && c.cy < q.y1 + my && c.cz > q.z0 - mz && c.cz < q.z1 + mz && (!s || q.st < s)) s = q.st; } c.st = s; }
  // what the lost pieces covered is left raw: only pieces big enough to have covered anything count
  const bare = gone.filter((c) => c.d > 0.2 * H).sort((p, q) => q.d - p.d).slice(0, 10), cell = 1 / (0.07 * H); // (the ten biggest: this is paid for on a live frame)
  for (const B of per) {
    if (!B) continue; const { P, cen, cs, st, sc } = B;
    yield;
    for (let t = 0; t < P.nt; t++) st[t] = cs[P.id[t]].st;
    if (B.solid && cs.length) {
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (const c of cs) { if (c.x0 < x0) x0 = c.x0; if (c.y0 < y0) y0 = c.y0; if (c.z0 < z0) z0 = c.z0; if (c.x1 > x1) x1 = c.x1; if (c.y1 > y1) y1 = c.y1; if (c.z1 > z1) z1 = c.z1; }
      const near = bare.filter((q) => q.x0 < x1 && q.x1 > x0 && q.y0 < y1 && q.y1 > y0 && q.z0 < z1 && q.z1 > z0), wr = bite[2] * 1.12;
      const body = cs[0].reg >= 2 && wx > x0 - wr && wx < x1 + wr && wy > y0 - wr && wy < y1 + wr && wz > z0 - wr && wz < z1 + wr; // (only bones the wound reaches are gone over)
      if (near.length || body) for (let t = 0; t < P.nt; t++) {
        if ((t & 1023) === 1023) yield;
        const x = cen[t * 3], y = cen[t * 3 + 1], z = cen[t * 3 + 2], mine = st[t]; let s = 0, hot = 0;
        for (const q of near) { if (q.st >= (s || 4) || (mine && mine <= q.st)) continue; const mx = (q.x1 - q.x0) * 0.06, my = (q.y1 - q.y0) * 0.06, mz = (q.z1 - q.z0) * 0.06; if (x > q.x0 + mx && x < q.x1 - mx && y > q.y0 + my && y < q.y1 - my && z > q.z0 + mz && z < q.z1 - mz) s = q.st; }
        if (body) { const d = Math.hypot(x - wx, y - wy, z - wz), ws = d < bite[1] * 1.12 ? 2 : d < bite[2] * 1.12 ? 3 : 0; if (ws && !(mine && mine <= ws) && (!s || ws <= s)) { s = ws; hot = 1; } } // inside the wound it is hotter
        if (s) { const hsh = Math.abs(Math.sin(Math.floor(x * cell) * 12.9898 + Math.floor(y * cell) * 78.233 + Math.floor(z * cell) * 37.719) * 43758.5453) % 1; sc[t] = s | ((hot ? (hsh < 0.45 ? 0 : hsh < 0.8 ? 1 : 2) : (hsh < 0.56 ? 0 : hsh < 0.8 ? 1 : hsh < 0.9 ? 2 : 3)) << 2); }
      }
    }
  }
  for (const B of per) if (B) PLANS.set(B.g, { st: B.st, sc: B.sc }); // (all at once: a plan half kept would be worse than none)
  // what flies off at each break is the colour of what came off, thrown from where it was
  for (let s = 1; s <= 3; s++) {
    const list = gone.filter((c) => c.st === s).sort((p, q) => q.n - p.n).slice(0, 3);
    for (const c of list) cols[s].push(_col.setRGB(c.r, c.g, c.b).getHex());
    const A = at[s]; if (A[3]) { A[0] /= A[3]; A[1] /= A[3]; A[2] /= A[3]; } else { A[1] = H * 0.6; }
  }
  mech._plan = { cols, at, layer };
  if (DEBUG && typeof window !== 'undefined' && window.__hpPlanDbg) window.__hpPlanDbg({ H, D: [Dx, Dy, Dz], all });
}

// once per skinned copy: put every mesh's triangles in the order they come off (a generator too: it yields between buffers,
// and a mesh's buffers are swapped in together, so it is never drawn half sorted)
function* arrange(mech) {
  const S = mech._skin;
  for (const sm of S.meshes) {
    const U = sm.userData, src = U.src, g = sm.geometry; U.cut = null; U.scar = null; U.scarBase = undefined;
    if (!src) continue;
    const gIdx = g.index;
    const nt = ((gIdx ? gIdx.count : g.attributes.position.count) / 3) | 0;
    const st = new Uint8Array(nt), sc = new Uint8Array(nt); let o = 0, any = false, scars = 0;
    for (const sg of src) { const n = ((sg.index ? sg.index.count : sg.attributes.position.count) / 3) | 0, P = PLANS.get(sg); if (P && P.st.length === n && o + n <= nt) { st.set(P.st, o); sc.set(P.sc, o); any = true; } o += n; }
    if (!any || o !== nt) continue;
    const cnt = [0, 0, 0, 0]; for (let t = 0; t < nt; t++) { cnt[st[t]]++; if (sc[t]) scars++; }
    if (gIdx) {
      let idxOut = gIdx.array;
      if (cnt[1] + cnt[2] + cnt[3] > 0) {
        const off = [0, 0, 0, 0]; let run = 0; for (const s of STRIP_ORDER) { off[s] = run; run += cnt[s]; }
        const runs = []; for (let t = 0; t < nt;) { const s = st[t]; let e = t + 1; while (e < nt && st[e] === s) e++; runs.push(t, e, off[s]); off[s] += e - t; t = e; }
        const old = gIdx.array; idxOut = old.slice();
        for (let i = 0; i < runs.length; i += 3) idxOut.set(old.subarray(runs[i] * 3, runs[i + 1] * 3), runs[i + 2] * 3);
        const sc2 = sc.slice(); for (let i = 0; i < runs.length; i += 3) sc.set(sc2.subarray(runs[i], runs[i + 1]), runs[i + 2]);
        yield;
      }
      if (mech._skin !== S) return;
      U.cut = [nt, nt - cnt[1], nt - cnt[1] - cnt[2], nt - cnt[1] - cnt[2] - cnt[3]];
      if (scars && g.attributes.color && g.attributes.aFx && sm.material === mech.mat) {
        // Dedicate unshared vertices ONLY for the small handful of scarred triangles so per-triangle scar coloring is bit-exact without un-indexing the whole mesh.
        const ix = new Uint32Array(scars); let m = 0;
        for (let t = 0; t < nt; t++) if (sc[t]) ix[m++] = t;
        const nv0 = g.attributes.position.count, extra = scars * 3, nv1 = nv0 + extra;
        if (nv1 > 65535 && !(idxOut instanceof Uint32Array)) idxOut = new Uint32Array(idxOut);
        else if (idxOut === gIdx.array) idxOut = idxOut.slice();
        const attrUpdates = [];
        for (const k in g.attributes) {
          yield;
          const at = g.attributes[k], sz = at.itemSize, old = at.array, next = new old.constructor(nv1 * sz);
          next.set(old);
          for (let si = 0; si < scars; si++) {
            const t = ix[si], base = nv0 + si * 3;
            for (let q = 0; q < 3; q++) {
              const sv = idxOut[t * 3 + q] * sz, dv = (base + q) * sz;
              for (let c = 0; c < sz; c++) next[dv + c] = old[sv + c];
            }
          }
          attrUpdates.push(k, new THREE.BufferAttribute(next, sz, at.normalized));
        }
        if (mech._skin !== S) return;
        for (let si = 0; si < scars; si++) {
          const t = ix[si], base = nv0 + si * 3;
          idxOut[t * 3] = base; idxOut[t * 3 + 1] = base + 1; idxOut[t * 3 + 2] = base + 2;
        }
        for (let i = 0; i < attrUpdates.length; i += 2) g.setAttribute(attrUpdates[i], attrUpdates[i + 1]);
        g.setIndex(new THREE.BufferAttribute(idxOut, 1));
        const c0 = new Float32Array(scars * 9), f0 = new Float32Array(scars * 3), ca = g.attributes.color.array, fa = g.attributes.aFx.array;
        for (let si = 0; si < scars; si++) {
          const base = nv0 + si * 3;
          for (let q = 0; q < 9; q++) c0[si * 9 + q] = ca[base * 3 + q];
          for (let q = 0; q < 3; q++) f0[si * 3 + q] = fa[(base + q) * 4 + 2];
        }
        U.scar = sc; U.scarIx = ix; U.scarBase = nv0; U.col0 = c0; U.fx0 = f0; U.scarAt = 0;
      } else if (idxOut !== gIdx.array) {
        gIdx.array = idxOut; gIdx.needsUpdate = true;
      }
      yield;
      continue;
    }
    const outs = [];
    if (cnt[1] + cnt[2] + cnt[3] > 0) {
      const off = [0, 0, 0, 0]; let run = 0; for (const s of STRIP_ORDER) { off[s] = run; run += cnt[s]; }
      // triangles that go together lie together (a piece is a run): each run is moved in one copy
      const runs = []; for (let t = 0; t < nt;) { const s = st[t]; let e = t + 1; while (e < nt && st[e] === s) e++; runs.push(t, e, off[s]); off[s] += e - t; t = e; }
      for (const k in g.attributes) { yield; const at = g.attributes[k], w = at.itemSize * 3, old = at.array, out = old.slice(); for (let i = 0; i < runs.length; i += 3) out.set(old.subarray(runs[i] * w, runs[i + 1] * w), runs[i + 2] * w); outs.push(at, out); }
      const sc2 = sc.slice(); for (let i = 0; i < runs.length; i += 3) sc.set(sc2.subarray(runs[i], runs[i + 1]), runs[i + 2]);
      yield;
    }
    if (mech._skin !== S) return;
    for (let i = 0; i < outs.length; i += 2) { outs[i].array = outs[i + 1]; outs[i].needsUpdate = true; }
    U.cut = [nt, nt - cnt[1], nt - cnt[1] - cnt[2], nt - cnt[1] - cnt[2] - cnt[3]];
    // what is left raw is few triangles: which they are, and what they looked like whole, is all that is kept
    if (scars && g.attributes.color && g.attributes.aFx && sm.material === mech.mat) {
      const ix = new Uint32Array(scars), c0 = new Float32Array(scars * 9), f0 = new Float32Array(scars * 3), ca = g.attributes.color.array, fa = g.attributes.aFx.array; let m = 0;
      for (let t = 0; t < nt; t++) if (sc[t]) { ix[m] = t; for (let q = 0; q < 9; q++) c0[m * 9 + q] = ca[t * 9 + q]; for (let q = 0; q < 3; q++) f0[m * 3 + q] = fa[(t * 3 + q) * 4 + 2]; m++; }
      U.scar = sc; U.scarIx = ix; U.col0 = c0; U.fx0 = f0; U.scarAt = 0;
    }
    yield;
  }
  S.cut = true;
}

// The plan and the sort are worked out ahead of need, a sliver of a frame at a time, for one frame after another: a frame
// that has just been marked gets a bigger share, so its pieces are never more than a few frames behind its sparks.
let /** @type {number | undefined} */ _planF = -1, _planMs = 0;
function planTick(mech) {
  const S = mech._skin, f = THREE.Object3D._hpFrame, cap = (mech._stripN | 0) > 0 ? 2.0 : 0.6;
  if (f !== _planF) { _planF = f; _planMs = 0; }
  if (_planMs >= cap) return;
  const J = S.job || (S.job = (function* () { if (!mech._plan) yield* planStrip(mech); yield* arrange(mech); })());
  const t0 = performance.now(); let dt = 0;
  try { do { if (J.next().done) { S.job = null; S.cut = true; break; } dt = performance.now() - t0; } while (_planMs + dt < cap); } catch (e) { S.job = null; S.cut = true; report('bake:plan', e); }
  _planMs += performance.now() - t0;
}

// Show a frame at break n (0 = whole). Called from skinTick when Mech.setDamage has asked for a different one.
function showStrip(mech) {
  const S = mech._skin, n = BAKE.strip ? Math.max(0, Math.min(3, mech._stripN | 0)) : 0;
  const P = mech._plan; if (!P) { S.shown = n; return; }
  for (const sm of S.meshes) {
    const U = sm.userData, g = sm.geometry; if (!U.cut) continue;
    g.setDrawRange(0, U.cut[n] * 3);
    if (U.scar && U.scarAt !== n) {
      const sc = U.scar, ix = U.scarIx, sBase = U.scarBase, col = g.attributes.color, fxa = g.attributes.aFx, ca = col.array, fa = fxa.array, c0 = U.col0, f0 = U.fx0, pal = _scar[P.layer], cls = SCAR_FX[P.layer], lo = Math.min(n, U.scarAt), hi = Math.max(n, U.scarAt);
      for (let m = 0; m < ix.length; m++) {
        const t = ix[m], s = sc[t] & 3; if (s <= lo || s > hi) continue;
        const on = s <= n, c = pal[sc[t] >> 2], v0 = sBase !== undefined ? sBase + m * 3 : t * 3;
        for (let q = 0; q < 3; q++) { const v = (v0 + q) * 3, f = (v0 + q) * 4 + 2; if (on) { ca[v] = c[0]; ca[v + 1] = c[1]; ca[v + 2] = c[2]; fa[f] = cls; } else { ca[v] = c0[m * 9 + q * 3]; ca[v + 1] = c0[m * 9 + q * 3 + 1]; ca[v + 2] = c0[m * 9 + q * 3 + 2]; fa[f] = f0[m * 3 + q]; } }
      }
      col.needsUpdate = true; fxa.needsUpdate = true; U.scarAt = n;
    }
  }
  S.shown = n;
  // the pieces that just went, as debris (Mech.shed is called from the break itself and leaves the effects here)
  const fx = mech._shedFx;
  if (fx && fx.debris) while ((mech._shed | 0) < Math.min(n, mech._shedTo | 0)) {
    const s = (mech._shed = (mech._shed | 0) + 1), A = P.at[s]; if (!P.cols[s].length) continue;
    _c.set(A[0], A[1], A[2]).applyMatrix4(mech.root.matrixWorld);
    fx.debris(_c.x, _c.y, _c.z, 3 + s * 2, P.cols[s], 5 + s);
  }
}

// The copy is being undone and the real meshes take over (remains, wreckage, a rig change): cut them the same way.
function keepStrip(mech, S) {
  const n = Math.max(0, Math.min(3, mech._stripN | 0)), P0 = mech._plan; if (!n || !P0) return;
  const pal = _scar[P0.layer], cls = SCAR_FX[P0.layer];
  for (const b of S.bones) {
    const g = b.geometry, P = g && PLANS.get(g); if (!P) continue;
    const nt = P.st.length; let kept = 0, scar = false; for (let t = 0; t < nt; t++) { if (!P.st[t] || P.st[t] > n) kept++; const s = P.sc[t] & 3; if (s && s <= n) scar = true; }
    if (kept === nt && !scar) continue;
    const ng = g.index ? g.toNonIndexed() : g.clone(); ng.groups.length = 0; ng.morphAttributes = {};
    if (ng.attributes.position.count !== nt * 3) { ng.dispose(); continue; }
    const st = new Uint8Array(kept), sc = new Uint8Array(kept);
    for (const k in ng.attributes) {
      const at = ng.attributes[k]; if (at.isInterleavedBufferAttribute) continue;
      const w = at.itemSize * 3, old = at.array, out = new old.constructor(kept * w); let o = 0;
      for (let t = 0; t < nt; t++) { if (P.st[t] && P.st[t] <= n) continue; for (let q = 0; q < w; q++) out[o * w + q] = old[t * w + q]; o++; }
      const na = new THREE.BufferAttribute(out, at.itemSize, at.normalized); ng.setAttribute(k, na);
    }
    { let o = 0; const ca = ng.attributes.color && ng.attributes.color.array, fa = ng.attributes.aFx && ng.attributes.aFx.array;
      for (let t = 0; t < nt; t++) { if (P.st[t] && P.st[t] <= n) continue; st[o] = P.st[t]; const s = P.sc[t] & 3; if (s && s <= n && ca && fa && b.material === mech.mat) { const c = pal[P.sc[t] >> 2]; for (let q = 0; q < 3; q++) { const v = (o * 3 + q) * 3; ca[v] = c[0]; ca[v + 1] = c[1]; ca[v + 2] = c[2]; fa[(o * 3 + q) * 4 + 2] = cls; } } else sc[o] = P.sc[t]; o++; } }
    ng.boundingSphere = null; ng.boundingBox = null;
    PLANS.set(ng, { st, sc });
    b.geometry = ng; g.dispose();
  }
}

// A copy of one of a frame's source geometries as it stands at break n (what keepStrip would leave of it), as a triangle
// soup; the frame is not touched. null when there is no plan for it yet, or the break takes nothing from it. Remains
// templates (game/remains.js) are made from these ahead of time, so a defeat never has to undo the skinned copy.
export function stripCopy(mech, g, n, solid) {
  const P = g && PLANS.get(g), P0 = mech._plan; n = Math.max(0, Math.min(3, n | 0)); if (!n || !P || !P0) return null;
  const pal = _scar[P0.layer], cls = SCAR_FX[P0.layer], nt = P.st.length; let kept = 0, scar = false;
  for (let t = 0; t < nt; t++) { if (!P.st[t] || P.st[t] > n) kept++; const s = P.sc[t] & 3; if (s && s <= n) scar = true; }
  if (kept === nt && !scar) return null;
  const src = g.index ? g.toNonIndexed() : g; if (src.attributes.position.count !== nt * 3) { if (src !== g) src.dispose(); return null; }
  const ng = new THREE.BufferGeometry();
  for (const k in src.attributes) {
    const at = src.attributes[k]; if (at.isInterleavedBufferAttribute) continue;
    const w = at.itemSize * 3, old = at.array, out = new old.constructor(kept * w); let o = 0;
    for (let t = 0; t < nt; t++) { if (P.st[t] && P.st[t] <= n) continue; out.set(old.subarray(t * w, t * w + w), o); o += w; }
    ng.setAttribute(k, new THREE.BufferAttribute(out, at.itemSize, at.normalized));
  }
  const ca = ng.attributes.color && ng.attributes.color.array, fa = ng.attributes.aFx && ng.attributes.aFx.array;
  if (solid && ca && fa) { let o = 0; for (let t = 0; t < nt; t++) { if (P.st[t] && P.st[t] <= n) continue; const s = P.sc[t] & 3; if (s && s <= n) { const c = pal[P.sc[t] >> 2]; for (let q = 0; q < 3; q++) { const v = (o * 3 + q) * 3; ca[v] = c[0]; ca[v + 1] = c[1]; ca[v + 2] = c[2]; fa[(o * 3 + q) * 4 + 2] = cls; } } o++; } }
  if (src !== g) src.dispose();
  return ng;
}
// Whether a frame's staged-damage plan has been worked out for this source geometry (stripCopy can cut it).
export function stripPlanned(mech, g) { return !!(mech && mech._plan && g && PLANS.has(g)); }
// Reuse an identical sibling frame's read-only staged-damage plan (PLANS entries + _plan summary) when bone counts
// and per-bone triangle counts match exactly, letting FramePool skip duplicate planStrip() passes (~40-60 ms each).
export function copyStripPlan(dstMech, srcMech) {
  const ds = dstMech && dstMech._skin, ss = srcMech && srcMech._skin, sp = srcMech && srcMech._plan;
  if (!ds || !ss || !sp || dstMech._plan || ds.bones.length !== ss.bones.length) return false;
  const pairs = [];
  for (let i = 0; i < ds.bones.length; i++) {
    const db = ds.bones[i], sb = ss.bones[i], dg = db.geometry, sg = sb.geometry;
    if (!dg || !sg) return false;
    const dNt = ((dg.index ? dg.index.count : dg.attributes.position.count) / 3) | 0;
    const sNt = ((sg.index ? sg.index.count : sg.attributes.position.count) / 3) | 0;
    if (dNt !== sNt) return false;
    const entry = PLANS.get(sg);
    if (entry) {
      if (entry.st.length !== dNt) return false;
      pairs.push([dg, entry]);
    }
  }
  if (!pairs.length) return false;
  for (let i = 0; i < pairs.length; i++) PLANS.set(pairs[i][0], pairs[i][1]);
  dstMech._plan = {
    cols: sp.cols.map((c) => (c ? c.slice() : c)),
    at: sp.at.map((a) => (a ? a.slice() : a)),
    layer: sp.layer,
  };
  return true;
}

// (measurement only: work a skinned frame's plan out again and say how long it took; the frame is not fit to show afterwards)
if (DEBUG && typeof window !== 'undefined') window.__hpReplan = (mech) => { if (!mech._skin) return -1; for (const b of mech._skin.bones) PLANS.delete(b.geometry); mech._plan = null; mech._skin.job = null; let steps = 0, worst = 0, t = performance.now(); const t0 = t; for (const x of planStrip(mech)) { const n = performance.now(); worst = Math.max(worst, n - t); t = n; steps++; } const t1 = performance.now(); t = t1; mech._skin.cut = false; for (const x of arrange(mech)) { const n = performance.now(); worst = Math.max(worst, n - t); t = n; steps++; } return [t1 - t0, performance.now() - t1, steps, worst]; };
// A frame being made ready ahead of need (game/framepool.js): work its plan and sort for up to `ms`, outside the per-frame share
// planTick keeps for frames on the field. Returns true once the frame can be stripped at once.
export function planAhead(mech, ms = 2) {
  const S = mech._skin; if (!S || S.cut || !BAKE.strip || !mech.hostile) return true;
  const J = S.job || (S.job = (function* () { if (!mech._plan) yield* planStrip(mech); yield* arrange(mech); })());
  const t0 = performance.now();
  try { do { if (J.next().done) { S.job = null; S.cut = true; break; } } while (performance.now() - t0 < ms); } catch (e) { S.job = null; S.cut = true; report('bake:planAhead', e); }
  return !!S.cut;
}
// Put a stripped, skinned frame back to whole at once (a recycled frame, framepool.js): what skinTick would do on its next call.
export function unstrip(mech) { mech._stripN = 0; mech._shed = 0; mech._shedTo = 0; const S = mech._skin; if (S && S.cut && S.shown !== 0) showStrip(mech); }
// Ask for a frame to be shown at break n (0..3). Cheap to call every hit; the work is done on the frame's next tick.
export function stripMech(mech, n) { mech._stripN = n; if (n < (mech._shed | 0)) { mech._shed = n; mech._shedTo = Math.min(mech._shedTo | 0, n); } }
// Triangles a skinned frame is drawing now, and at each break (for measurement).
export function stripStats(mech) { const S = mech._skin; if (!S) return null; let now = 0; const at = [0, 0, 0, 0]; for (const sm of S.meshes) { const U = sm.userData, nt = (sm.geometry.index ? sm.geometry.index.count : sm.geometry.attributes.position.count) / 3; now += Math.min(nt, sm.geometry.drawRange.count / 3); for (let i = 0; i < 4; i++) at[i] += U.cut ? U.cut[i] : nt; } return { now, at, shown: S.shown }; }

// Once a frame: carry visibility across, and back out if the rig did something the copy cannot follow.
export function skinTick(mech) {
  const S = mech._skin; if (!S) return;
  const root = mech.root, bones = S.bones, hidden = S.hidden;
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i];
    if (b.material !== S.mats[i] || b.geometry !== S.geos[i]) { unskinMech(mech); mech._skinWait = 90; return; }
    let vis = true, o = b;
    for (; o && o !== root; o = o.parent) if (!o.visible) vis = false;
    if (!o) { unskinMech(mech); mech._skinOff = true; return; } // taken off the frame (wreckage): the real meshes take over for good
    hidden[i] = vis ? 0 : 1;
  }
  if (!S.cut) { if (BAKE.strip && mech.hostile) planTick(mech); } // held frames only: nothing else is ever stripped
  else if ((BAKE.strip ? mech._stripN | 0 : 0) !== S.shown) showStrip(mech);
}

export function unskinMech(mech) {
  const S = mech._skin; if (!S) return;
  mech._skin = null;
  try { keepStrip(mech, S); } catch (e) { report('bake:strip', e); }
  for (let i = 0; i < S.bones.length; i++) if (S.bones[i].layers.mask === 0) S.bones[i].layers.mask = S.masks[i];
  for (const sm of S.meshes) { if (sm.parent) sm.parent.remove(sm); sm.geometry.dispose(); }
  S.skeleton.dispose();
}
if (DEBUG && typeof window !== 'undefined') { window.__hpSkin = skinMech; window.__hpUnskin = unskinMech; window.__hpTick = skinTick; }
