// Draw-call reduction for assembled frames.
// A frame is built from dozens of small part builds, each its own mesh, and every mesh is drawn in several passes.
// Once the rig has run a few frames, anything the rig does not hold a reference to cannot be animated on its own,
// so those meshes are merged into one mesh per material under the nearest node the rig does move.
import * as THREE from 'three';
import { DEBUG } from '../core/report.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
const plain = (o) => !o.name && bare(o.userData) && o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender && o.onAfterRender === THREE.Object3D.prototype.onAfterRender;
const sig = (m) => { const g = m.geometry, a = Object.keys(g.attributes).sort().map((k) => k + g.attributes[k].itemSize).join(','); return m.material.uuid + '|' + (m.castShadow ? 1 : 0) + (m.receiveShadow ? 1 : 0) + '|' + m.layers.mask + '|' + m.renderOrder + '|' + (m.frustumCulled ? 1 : 0) + '|' + a; };

export function bakeMech(mech) {
  const root = mech.root; if (!root) return 0;
  const keep = tracked(mech);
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
        let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        g.applyMatrix4(rel);
        if (rel.determinant() < 0) { // mirrored piece: restore the winding
          for (const key in g.attributes) { const at = g.attributes[key], n = at.itemSize, arr = at.array; for (let i = 0; i + 2 < at.count; i += 3) for (let c = 0; c < n; c++) { const t = arr[(i + 1) * n + c]; arr[(i + 1) * n + c] = arr[(i + 2) * n + c]; arr[(i + 2) * n + c] = t; } }
        }
        geos.push(g);
      }
      let merged = null; try { merged = mergeGeometries(geos, false); } catch (e) { merged = null; }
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
{
  const from = 'objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;';
  const to = '{ mat3 hpSkinM = mat3( skinMatrix ); objectNormal = abs( determinant( hpSkinM ) ) > 1e-12 ? transpose( inverse( hpSkinM ) ) * objectNormal : objectNormal; }';
  if (THREE.ShaderChunk.skinnormal_vertex.indexOf(from) >= 0) THREE.ShaderChunk.skinnormal_vertex = THREE.ShaderChunk.skinnormal_vertex.replace(from, to);
}

// Far level of detail for a skinned frame (set by the swarm's field pass, src/game/swarm.js): with many frames on the field, the
// ones furthest from the player give up their own shadow (the blob under them stays) and their cable layer, and their rig runs
// on alternate frames (Mech.update). `near` frames always stay whole; nothing changes until more than `full` are alive.
// Past `mid` in the ranking the rig runs on every third frame.
export const LOD = { on: true, near: 8, full: 10, mid: 16 };
if (DEBUG && typeof window !== 'undefined') window.__hpLod = LOD;
export function lodMech(mech, lod) {
  const S = mech._skin;
  if (!S) { mech.lod = 0; return; }
  if (mech.lod === lod && mech._lodS === S) return;
  if (lod && !mech.lod) mech._lodN = (Math.random() * 6) | 0; // spread the held frames across the field
  mech.lod = lod; mech._lodS = S;
  for (const sm of S.meshes) {
    const U = sm.userData; if (U.cs0 === undefined) { U.cs0 = sm.castShadow; U.aux = !sm.castShadow && sm.material !== mech.mat && !!sm.material.isMeshToonMaterial; }
    sm.castShadow = lod ? false : U.cs0;
    if (U.aux) sm.visible = !lod;
  }
}

export const BAKE = { skin: true }; // switch for comparing against the unskinned frame
if (DEBUG && typeof window !== 'undefined') window.__hpBake = BAKE;

export function skinMech(mech) {
  const root = mech.root; if (!root || mech._skin) return 0;
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((o) => { if (skinnable(o, mech)) { const k = sig(o); (groups.get(k) || groups.set(k, []).get(k)).push(o); } });
  const bones = [], index = new Map(), meshes = [], masks = [];
  _inv.copy(root.matrixWorld).invert();
  let rad = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = [];
    for (const m of list) {
      let bi = index.get(m); if (bi === undefined) { bi = bones.length; bones.push(m); index.set(m, bi); }
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const k in g.morphAttributes) delete g.morphAttributes[k];
      const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      if (m.matrixWorld.determinant() * root.matrixWorld.determinant() < 0) { // mirrored node: its triangles arrive wound the other way
        for (const key in g.attributes) { const at = g.attributes[key], w = at.itemSize, arr = at.array; for (let i = 0; i + 2 < at.count; i += 3) for (let c = 0; c < w; c++) { const t = arr[(i + 1) * w + c]; arr[(i + 1) * w + c] = arr[(i + 2) * w + c]; arr[(i + 2) * w + c] = t; } }
      }
      geos.push(g);
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      _rel.multiplyMatrices(_inv, m.matrixWorld); _sph.copy(m.geometry.boundingSphere).applyMatrix4(_rel);
      rad = Math.max(rad, _c.set(0, 1.5, 0).distanceTo(_sph.center) + _sph.radius);
    }
    let merged = null; try { merged = mergeGeometries(geos, false); } catch (e) { merged = null; }
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const first = list[0], sm = new THREE.SkinnedMesh(merged, first.material);
    sm.castShadow = first.castShadow; sm.receiveShadow = first.receiveShadow; sm.layers.mask = first.layers.mask; sm.renderOrder = first.renderOrder;
    sm.userData.hpSkin = true; sm.userData.list = list;
    meshes.push(sm);
  }
  if (!meshes.length) return 0;
  const used = new Set(); for (const sm of meshes) for (const m of sm.userData.list) used.add(m);
  const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  const hidden = new Uint8Array(bones.length);
  const base = THREE.Skeleton.prototype.update;
  skeleton.update = function () { base.call(this); const bm = this.boneMatrices; for (let i = 0; i < hidden.length; i++) if (hidden[i]) bm.fill(0, i * 16, i * 16 + 16); };
  let saved = 0;
  for (const sm of meshes) {
    sm.bind(skeleton, _one);
    sm.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), rad * 1.5 + 1); // generous and fixed: the pose changes, the reach does not
    sm.frustumCulled = true;
    root.add(sm); saved += sm.userData.list.length - 1; delete sm.userData.list;
  }
  for (const b of bones) { masks.push(b.layers.mask); b.layers.mask = 0; }
  mech._skin = { bones, masks, meshes, skeleton, hidden, mats: bones.map((b) => b.material), geos: bones.map((b) => b.geometry) };
  return saved;
}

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
}

export function unskinMech(mech) {
  const S = mech._skin; if (!S) return;
  mech._skin = null;
  for (let i = 0; i < S.bones.length; i++) if (S.bones[i].layers.mask === 0) S.bones[i].layers.mask = S.masks[i];
  for (const sm of S.meshes) { if (sm.parent) sm.parent.remove(sm); sm.geometry.dispose(); }
  S.skeleton.dispose();
}
if (DEBUG && typeof window !== 'undefined') { window.__hpSkin = skinMech; window.__hpUnskin = unskinMech; window.__hpTick = skinTick; }
