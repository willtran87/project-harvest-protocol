// @ts-check
// Floor layers that flash and swap as the camera moves.
//
// Levels are built from many merged meshes whose flat tops were authored at round heights (0, 0.0005, 0.001, 0.02, 0.0205,
// 0.021, 0.85 ...), and flat see-through layers (district tints, patterns, zone discs, puddles, weather sheets) sit among
// them. Where two flat tops lie within a hair of each other over the same ground, the depth test cannot tell them apart
// reliably, and as the camera slides by fractions of a pixel the winner changes from pixel to pixel: tiles appear to pulse,
// grow and shrink, or flash another colour. A scan found this over thousands of square metres on every mission.
//
// Two passes fix it:
// 1. separateFlats(), once per scene at load: every flat top of the static level (each mesh, each height it uses) is put in
//    order, and each is raised just enough to sit at least GAP above every flat top below it on the same ground. Order is
//    kept: the higher surface stays higher; on an exact tie a see-through layer goes under a solid one, and a smaller solid
//    goes over a larger one (decoration over the ground it sits on). Heights change by a few millimetres at most, which is
//    invisible, and the change is made in the vertices, so two heights inside one merged mesh are separated too.
// 2. overlayBias(): flat see-through layers get a small constant depth bias (sixteen depth steps, under a millimetre of height, well inside GAP) so a layer that still ends up
//    level with a solid draws consistently. No slope term: at this camera slant one slope unit is about 0.02 world units,
//    enough to lift a layer through the paving above it (that caused green and pink flashing on mission 1).
// Both walk the scene, so they run at load and once more a second into the mission (battle.js), never every frame.
import * as THREE from 'three';
import { DEBUG } from '../core/report.js';

const GAP = 0.002;      // world units between stacked flat tops: about 40 depth steps at this camera, ten times the error seen
const BAND = 12;        // only tops below this height are considered (floors, paving, decks, roofs of low buildings)
const MAXRAISE = 0.03;  // no surface is raised more than this
const CELL = 1;         // ground grid used to decide whether two tops share ground

export const sepStats = { ms: 0, entries: 0, raised: 0, meshes: 0, maxRaise: 0 };
if (DEBUG && typeof window !== 'undefined') window.__hpSep = sepStats; // read by tests

const isFrame = (o) => { for (let p = o; p; p = p.parent) if (p.userData && p.userData.mech) return true; return false; };

const GRID = 512, HALF_G = 256;
const _cellStamp = new Int32Array(GRID * GRID);
const _topY = new Float32Array(GRID * GRID);
const _topStamp = new Int32Array(GRID * GRID);
let _stampSeq = 1;

// every flat top of one mesh, by height: { y, area, cells:number[], info }
function tops(o, both, out, info) {
  const g = o.geometry, pos = g.attributes.position, idx = g.index, e = o.matrixWorld.elements, tri = idx ? idx.count / 3 : pos.count / 3;
  if (tri > 300000) return;
  const H = new Map();
  const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
  const P = (i, r) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); r[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; r[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; r[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; };
  for (let t = 0; t < tri; t++) {
    P(idx ? idx.getX(t * 3) : t * 3, a); P(idx ? idx.getX(t * 3 + 1) : t * 3 + 1, b); P(idx ? idx.getX(t * 3 + 2) : t * 3 + 2, c);
    if (Math.abs(a[1] - b[1]) > 5e-5 || Math.abs(a[1] - c[1]) > 5e-5 || a[1] < -0.05 || a[1] > BAND) continue;
    const ar = ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) / 2; // > 0 faces up
    if ((both ? Math.abs(ar) : ar) < 1e-5) continue;
    const k = Math.round(a[1] * 2e4); let h = H.get(k);
    if (!h) H.set(k, (h = { y: k / 2e4, area: 0, cells: /** @type {number[]} */ ([]), stamp: ++_stampSeq, info }));
    h.area += Math.abs(ar);
    if (h.cells.length < 120000) {
      const x0 = Math.floor(Math.min(a[0], b[0], c[0]) / CELL), x1 = Math.floor((Math.max(a[0], b[0], c[0]) - 1e-6) / CELL);
      const z0 = Math.floor(Math.min(a[2], b[2], c[2]) / CELL), z1 = Math.floor((Math.max(a[2], b[2], c[2]) - 1e-6) / CELL);
      const st = h.stamp;
      for (let x = x0; x <= x1; x++) {
        const gx = x + HALF_G;
        if (gx < 0 || gx >= GRID) continue;
        const row = gx * GRID;
        for (let z = z0; z <= z1; z++) {
          const gz = z + HALF_G;
          if (gz < 0 || gz >= GRID) continue;
          const ci = row + gz;
          if (_cellStamp[ci] !== st) {
            _cellStamp[ci] = st;
            h.cells.push(ci);
          }
        }
      }
    }
  }
  for (const h of H.values()) out.push(h);
}

export function separateFlats(scene) {
  if (!scene) return 0;
  const t0 = performance.now();
  scene.updateMatrixWorld(true);
  const entries = [];
  /** @type {Map<THREE.BufferGeometry, number>} */
  const geoUsers = new Map();
  scene.traverse((o) => {
    if (o.geometry) geoUsers.set(o.geometry, (geoUsers.get(o.geometry) || 0) + 1);
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.isSprite || !o.geometry || !o.geometry.attributes.position || o.layers.mask === 0) return;
    for (let p = o; p; p = p.parent) if (p.visible === false) return;
    if (isFrame(o)) return; // frames move and are rebuilt; they are not floor
    // (a warm-up copy: a piece shown at a five-hundredth of its size so it is compiled before it is needed, sharing its geometry
    // with the real ones. It is not floor, and a few millimetres of raise in the world is metres in its own units: the flat
    // parts of a drop pod's fallen panels were being lifted ten metres, and stood over the fight as tall dark slabs.)
    { const e = o.matrixWorld.elements; if (e[4] * e[4] + e[5] * e[5] + e[6] * e[6] < 0.01) return; }
    const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.depthTest === false) return;
    const info = { o, solid: !m.transparent || m.depthWrite, raise: new Map() };
    tops(o, m.side !== THREE.FrontSide, entries, info);
  });
  // order: by height; on a tie a see-through layer first (under), then the larger first (the smaller sits on top)
  entries.sort((p, q) => (p.y - q.y) || ((p.info.solid ? 1 : 0) - (q.info.solid ? 1 : 0)) || (q.area - p.area));
  const passStamp = ++_stampSeq;
  let maxRaise = 0;
  for (const h of entries) {
    let ny = h.y;
    const cells = h.cells, clen = cells.length;
    for (let i = 0; i < clen; i++) {
      const c = cells[i];
      if (_topStamp[c] === passStamp && _topY[c] + GAP > ny) ny = _topY[c] + GAP;
    }
    if (ny - h.y > MAXRAISE) ny = h.y + MAXRAISE;
    if (ny > h.y + 1e-7) { h.info.raise.set(Math.round(h.y * 2e4), ny - h.y); maxRaise = Math.max(maxRaise, ny - h.y); }
    for (let i = 0; i < clen; i++) {
      const c = cells[i];
      if (_topStamp[c] !== passStamp || ny > _topY[c]) { _topStamp[c] = passStamp; _topY[c] = ny; }
    }
  }
  // move the vertices: each vertex sitting at a raised height of its mesh goes up by that mesh's raise for that height
  const done = new Set(); let raised = 0, meshes = 0;
  const inv = new THREE.Matrix4();
  for (const h of entries) {
    const info = h.info; if (!info.raise.size || done.has(info)) continue; done.add(info);
    const o = info.o; let g = o.geometry;
    if (g.userData.__sharedChecked !== o) { // a geometry used by more than one mesh is copied before it is changed
      const users = geoUsers.get(g) || 0;
      if (users > 1) { geoUsers.set(g, users - 1); g = g.clone(); o.geometry = g; geoUsers.set(g, 1); }
      g.userData.__sharedChecked = o;
    }
    const pos = g.attributes.position, e = o.matrixWorld.elements;
    inv.copy(o.matrixWorld).invert();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const wy = e[1] * x + e[5] * y + e[9] * z + e[13];
      const r = info.raise.get(Math.round(wy * 2e4)); if (!r) continue;
      if (Math.abs(wy - Math.round(wy * 2e4) / 2e4) > 5e-5) continue;
      // world (0, r, 0) in the mesh's own axes (handles a plane turned flat, or a scaled mesh)
      const lx = inv.elements[4] * r, ly = inv.elements[5] * r, lz = inv.elements[6] * r;
      pos.setXYZ(i, x + lx, y + ly, z + lz); raised++;
    }
    pos.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); meshes++;
  }
  Object.assign(sepStats, { ms: Math.round(performance.now() - t0), entries: entries.length, raised, meshes, maxRaise: +maxRaise.toFixed(4) });
  return meshes;
}

const seen = new WeakMap(), box = new THREE.Box3(), sepScenes = new WeakSet();
// lying flat in the world (a plane turned onto the floor is thin in world height, not in its own y)
function flat(mesh) {
  const g = mesh.geometry; if (!g || !g.attributes || !g.attributes.position) return false;
  let f = seen.get(mesh);
  if (f === undefined) {
    if (!g.boundingBox) g.computeBoundingBox();
    mesh.updateWorldMatrix(true, false);
    box.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld);
    f = (box.max.y - box.min.y) < 0.012 && (box.max.x - box.min.x) * (box.max.z - box.min.z) > 0.5;
    seen.set(mesh, f);
  }
  return f;
}

export function overlayBias(scene) {
  if (!scene) return 0;
  if (!sepScenes.has(scene)) { sepScenes.add(scene); try { separateFlats(scene); } catch (e) { /* a level that cannot be scanned keeps its authored heights */ } }
  let n = 0;
  scene.traverse((o) => {
    if (!o.isMesh || o.isSprite) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || m._hpBias || !m.transparent || m.depthWrite || m.depthTest === false) continue;
      if (!flat(o)) continue;
      // (no needsUpdate: polygon offset is render state three sets from these fields at every draw, not part of the shader program)
      m._hpBias = true; m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -16; n++;
    }
  });
  return n;
}
