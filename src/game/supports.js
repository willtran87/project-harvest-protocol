// @ts-check
// What holds what up, worked out from the level as built (called by destruct.js when it cuts set pieces out of the static world).
//
// The static world is merged from separate solids (a pillar, a lintel, each slat of a deck, each flag on a line). The cut in
// destruct.js goes by triangle: each obstacle takes what is near it, so a beam between two pillars was cut in half, a long one
// left its middle in the air once both had gone, and a line of bunting stayed where it was whatever happened to its poles.
// Here every solid that is clear of the ground is looked at whole:
//   - one that sits on a single obstacle goes with that obstacle;
//   - solids that touch each other hang together. A group with one large member (a lintel, a deck, a canopy) is one piece, held
//     up by every obstacle it rests on; a group of small ones (a line of flags over several poles) is divided into spans, each
//     held by the two supports nearest to it, so the line comes down span by span as its poles go;
//   - scenery that cannot be cut by triangle (turned, nested or small: a sail, the top of a carousel) is taken whole, the same way;
//   - whatever rests only on things that cannot be destroyed is left alone. A span with one end on such a thing hangs from it
//     until its other end goes (`hold`: where that end is, so it can swing from there). One that rests on the level from
//     below (the cap of a pole) stays with the level, whatever breakable thing it is merely beside;
//   - a solid that touches nothing, or one standing on the ground wholly outside an obstacle's footprint, is never that
//     obstacle's, however near it is (the cut takes anything within three metres of a tall thing's top).
// Returns [{ parts: Map(mesh -> [triangle]), objs: [Object3D], supports: [obstacle], need, hold, x, z, hx, hz, y0, y1 }] and
// rewrites `buckets` (obstacle -> Map(mesh -> [triangle])) to match. Pieces go to Destruct.hang().
const CELL = 0.3, GROUND = 'ground';
// a cell of space as one small integer (11 bits across, 7 up, 11 deep: small integers are what a Map is quick with)
const NB = [0, 262144, -262144, 2048, -2048, 1, -1]; // a cell and its six neighbours, as key offsets
const ci = (v) => { const i = Math.floor(v / CELL) + 1024; return i < 0 ? 0 : i > 2047 ? 2047 : i; };
const ck = (x, y, z) => { const j = Math.floor(y / CELL) + 8; return (ci(x) << 18) | ((j < 0 ? 0 : j > 127 ? 127 : j) << 11) | ci(z); };
const tmp = new Float32Array(9), _triBuf = new Float32Array(9), COARSE = 0.42;

// Reusable stamp-cleared scratch grids (avoid ~9.2 MB per-call allocations and 8 MB Float32Array fills).
let _stamp = 0;
let _wgStamp = /** @type {Uint32Array | null} */ (null);
let _flagStamp = /** @type {Uint32Array | null} */ (null);
let _flagLo = /** @type {Float32Array | null} */ (null);
let _flagHi = /** @type {Float32Array | null} */ (null);
let _cStamp = /** @type {Uint32Array | null} */ (null);
let _cLo = /** @type {Float32Array | null} */ (null);
let _cHi = /** @type {Float32Array | null} */ (null);
let _ghStamp = /** @type {Uint32Array | null} */ (null);
let _ghVal = /** @type {Float32Array | null} */ (null);

function nextStamp() {
  if (++_stamp >= 0x7ffffff0) {
    _stamp = 1;
    if (_wgStamp) _wgStamp.fill(0);
    if (_flagStamp) _flagStamp.fill(0);
    if (_cStamp) _cStamp.fill(0);
    if (_ghStamp) _ghStamp.fill(0);
  }
  return _stamp;
}

// every cell a triangle passes through, near enough (P: nine numbers from index i, plus an offset). `step`: how far apart it is
// sampled: under a cell for what is being recorded, COARSE (over a cell) for what is only tested against a record that has a cell of margin
function samp(P, i, ox, oy, oz, fn, step = 0.2) {
  const ax = P[i] + ox, ay = P[i + 1] + oy, az = P[i + 2] + oz, bx = P[i + 3] + ox, by = P[i + 4] + oy, bz = P[i + 5] + oz, cx = P[i + 6] + ox, cy = P[i + 7] + oy, cz = P[i + 8] + oz;
  const L = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz)), n = Math.min(120, Math.max(1, Math.ceil(L / step)));
  for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const a = u / n, b = v / n, c = 1 - a - b; if (fn(ck(ax * c + bx * a + cx * b, ay * c + by * a + cy * b, az * c + bz * a + cz * b)) === true) return true; } // (fn may say: enough)
  return false;
}
function sampTri(P, ix, t, ox, oy, oz, fn, step = 0.2) {
  if (!ix) return samp(P, t * 9, ox, oy, oz, fn, step);
  const ia = ix[t * 3] * 3, ib = ix[t * 3 + 1] * 3, ic = ix[t * 3 + 2] * 3;
  _triBuf[0] = P[ia]; _triBuf[1] = P[ia + 1]; _triBuf[2] = P[ia + 2];
  _triBuf[3] = P[ib]; _triBuf[4] = P[ib + 1]; _triBuf[5] = P[ib + 2];
  _triBuf[6] = P[ic]; _triBuf[7] = P[ic + 1]; _triBuf[8] = P[ic + 2];
  return samp(_triBuf, 0, ox, oy, oz, fn, step);
}
// a large triangle (a wall, a quay): split in four until the parts are small, and only the parts over ground that `flagged` says matters are sampled
function sampBig(a, flagged, fn, depth) { // (true: fn said enough)
  const x0 = Math.min(a[0], a[3], a[6]), x1 = Math.max(a[0], a[3], a[6]), z0 = Math.min(a[2], a[5], a[8]), z1 = Math.max(a[2], a[5], a[8]);
  if (!flagged(x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.4, Math.max(a[1], a[4], a[7]), Math.min(a[1], a[4], a[7]))) return false;
  if (depth >= 8 || x1 - x0 + z1 - z0 + Math.max(a[1], a[4], a[7]) - Math.min(a[1], a[4], a[7]) < 3) return samp(a, 0, 0, 0, 0, fn, COARSE);
  const m = new Float32Array(9); for (let k = 0; k < 3; k++) { m[k] = (a[k] + a[3 + k]) / 2; m[3 + k] = (a[3 + k] + a[6 + k]) / 2; m[6 + k] = (a[6 + k] + a[k]) / 2; } // mid-points of ab, bc, ca
  const sub = (p, q, r) => { const s = new Float32Array(9); s.set(p, 0); s.set(q, 3); s.set(r, 6); return sampBig(s, flagged, fn, depth + 1); };
  return sub(a.subarray(0, 3), m.subarray(0, 3), m.subarray(6, 9)) || sub(m.subarray(0, 3), a.subarray(3, 6), m.subarray(3, 6)) || sub(m.subarray(6, 9), m.subarray(3, 6), a.subarray(6, 9)) || sub(m.subarray(0, 3), m.subarray(3, 6), m.subarray(6, 9));
}
// the same for a whole object, wherever it stands and however it is turned (only what is clear of the ground)
function sampObj(root, fn, step) {
  root.updateWorldMatrix(true, true);
  root.traverse((c) => {
    if (!c.isMesh || c.isInstancedMesh || c.isSkinnedMesh || !c.geometry || !c.geometry.attributes.position || c.geometry.attributes.position.isInterleavedBufferAttribute) return;
    const pos = c.geometry.attributes.position, idx = c.geometry.index, e = c.matrixWorld.elements, n = ((idx ? idx.count : pos.count) / 3) | 0, A = pos.array;
    for (let t = 0; t < n; t++) {
      for (let k = 0; k < 3; k++) { const v = (idx ? idx.getX(t * 3 + k) : t * 3 + k) * 3, x = A[v], y = A[v + 1], z = A[v + 2]; tmp[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; tmp[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; tmp[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
      if (Math.max(tmp[1], tmp[4], tmp[7]) >= 0.5) samp(tmp, 0, 0, 0, 0, fn, step);
    }
  });
}
const flatAt = (P, ia, ib, ic) => P[ia] === P[ib] && P[ia] === P[ic] && P[ia + 1] === P[ib + 1] && P[ia + 1] === P[ic + 1] && P[ia + 2] === P[ib + 2] && P[ia + 2] === P[ic + 2]; // a triangle that was cut out earlier

/**
 * Open-addressed typed vertex hash linking triangles that share a quantised corner (8 mm resolution).
 * Avoids JS Map allocations on tens of thousands of world vertices.
 * @param {Float32Array | ArrayLike<number>} P
 * @param {Uint16Array | Uint32Array | null} ix
 * @param {number[]} tris
 * @param {Int32Array} par
 */
function unionSharedCorners(P, ix, tris, par) {
  const m = tris.length;
  if (!m) return;
  const maxEntries = m * 3;
  let cap = 64;
  while (cap < maxEntries * 2) cap <<= 1;
  const mask = cap - 1;
  const tab = new Int32Array(cap).fill(-1);
  const qx = new Int32Array(maxEntries), qy = new Int32Array(maxEntries), qz = new Int32Array(maxEntries), qtri = new Int32Array(maxEntries);
  let used = 0;
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let ti = 0; ti < m; ti++) {
    const t = tris[ti];
    par[t] = t;
    const base = t * 3;
    for (let q = 0; q < 3; q++) {
      const vi = (ix ? ix[base + q] : base + q) * 3;
      const x = Math.round(P[vi] * 128) | 0, y = Math.round(P[vi + 1] * 128) | 0, z = Math.round(P[vi + 2] * 128) | 0;
      let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask;
      for (;;) {
        const e = tab[h];
        if (e < 0) {
          tab[h] = used;
          qx[used] = x; qy[used] = y; qz[used] = z; qtri[used] = t;
          used++;
          break;
        }
        if (qx[e] === x && qy[e] === y && qz[e] === z) {
          const a = find(qtri[e]), b = find(t);
          if (a !== b) par[b] = a;
          break;
        }
        h = (h + 1) & mask;
      }
    }
  }
}

// findSpans runs it straight through (the level being built); during play destruct.js steps spansGen a slice at a time.
export function findSpans(W, list, meshes, buckets, whole = []) { const it = spansGen(W, list, meshes, buckets, whole); for (;;) { const r = it.next(); if (r.done) return r.value; } }
export function* spansGen(W, list, meshes, buckets, whole = []) {
  const out = [], oid = new Map(); list.forEach((o, i) => oid.set(o, i));
  const stamp = nextStamp();
  // only the ground around what is being adopted is looked at (the whole level the first time, a corner of it later)
  const wgS = _wgStamp || (_wgStamp = new Uint32Array(256 * 256));
  const wi = (v) => { const i = Math.floor(v * 0.125) + 128; return i < 0 ? 0 : i > 255 ? 255 : i; }, wk = (x, z) => wi(x) * 256 + wi(z), wide = { has: (k) => wgS[k] === stamp };
  for (const o of list) for (let i = wi(o.x - o.hx - 9); i <= wi(o.x + o.hx + 9); i++) for (let j = wi(o.z - o.hz - 9); j <= wi(o.z + o.hz + 9); j++) wgS[i * 256 + j] = stamp;
  const wideBox = (x0, x1, z0, z1) => { for (let i = wi(x0), i1 = wi(x1), j0 = wi(z0), j1 = wi(z1); i <= i1; i++) for (let j = j0; j <= j1; j++) if (wgS[i * 256 + j] === stamp) return true; return false; };
  // "clear of the ground" is measured from the floor that is there: a raised court or a step is ground as well (world.js "height")
  const stepAt = W.steps && W.steps.length && W.stepAt ? W.stepAt : null;
  const ghS = stepAt ? (_ghStamp || (_ghStamp = new Uint32Array(512 * 512))) : null;
  const ghV = stepAt ? (_ghVal || (_ghVal = new Float32Array(512 * 512))) : null;
  const gy = stepAt && ghS && ghV ? (x, z) => { const i = Math.floor(x) + 256, j = Math.floor(z) + 256; if (i < 0 || i > 511 || j < 0 || j > 511) return 0; const k = i * 512 + j; if (ghS[k] !== stamp) { ghS[k] = stamp; ghV[k] = Math.max(0, stepAt(x, z) || 0); } return ghV[k]; } : () => 0;
  const M = [], byMesh = new Map(), isl = [];
  for (const m of meshes) {
    const geo = m.geometry, pos = geo.attributes.position; if (!pos || pos.isInterleavedBufferAttribute) continue;
    const ix = geo.index ? /** @type {Uint16Array | Uint32Array} */ (geo.index.array) : null;
    const e = m.matrixWorld.elements, n = ((ix ? ix.length : pos.count) / 3) | 0, R = { m, P: pos.array, ix, ox: e[12], oy: e[13], oz: e[14], n, own: new Int32Array(n).fill(-1), of: new Int32Array(n).fill(-1) };
    M.push(R); byMesh.set(m, R);
  }
  for (const [o, bm] of buckets) { const id = oid.get(o); for (const [m, arr] of bm) { const R = byMesh.get(m); if (R) for (const t of arr) R.own[t] = id; } }
  yield;

  // ---- solids standing on the ground beside an obstacle (a lamp post next to an arch, a pole a garland is strung from): the cut
  // above took the faces of theirs that were near enough, so they lost a side when the obstacle went. One that stands wholly
  // outside the footprint of every obstacle that took part of it is not theirs: it is given back to the level whole.
  for (const R of M) {
    const { P, ix, ox, oy, oz, n, own } = R, gb = R.m.geometry.boundingBox || (R.m.geometry.computeBoundingBox(), R.m.geometry.boundingBox);
    if (!wideBox(gb.min.x + ox, gb.max.x + ox, gb.min.z + oz, gb.max.z + oz)) continue;
    let any = false; for (let t = 0; t < n; t++) if (own[t] >= 0) { any = true; break; } if (!any) continue;
    const par = new Int32Array(n).fill(-1), active = [];
    for (let t = 0; t < n; t++) {
      const b3 = t * 3, ia = (ix ? ix[b3] : b3) * 3, ib = (ix ? ix[b3 + 1] : b3 + 1) * 3, ic = (ix ? ix[b3 + 2] : b3 + 2) * 3;
      const ya = P[ia + 1], yb = P[ib + 1], yc = P[ic + 1], low = Math.min(ya, yb, yc) + oy;
      if (low > 0.5 || Math.max(ya, yb, yc) + oy < 0.14 || !wide.has(wk(P[ia] + ox, P[ia + 2] + oz)) || flatAt(P, ia, ib, ic)) continue;
      active.push(t);
    }
    unionSharedCorners(P, ix, active, par);
    const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    const comp = new Map(); // root -> { n, mine: Map(id -> count), x0.. }
    for (let ai = 0; ai < active.length; ai++) {
      const t = active[ai], r = find(t);
      let C = comp.get(r); if (!C) comp.set(r, (C = { n: 0, mine: new Map(), x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, tris: [] }));
      C.n++; C.tris.push(t); if (own[t] >= 0) C.mine.set(own[t], (C.mine.get(own[t]) || 0) + 1);
      const b3 = t * 3;
      for (let q = 0; q < 3; q++) { const v = (ix ? ix[b3 + q] : b3 + q) * 3, x = P[v] + ox, z = P[v + 2] + oz; if (x < C.x0) C.x0 = x; if (x > C.x1) C.x1 = x; if (z < C.z0) C.z0 = z; if (z > C.z1) C.z1 = z; }
    }
    for (const C of comp.values()) {
      if (!C.mine.size || C.n > 400) continue;
      let clear = true; // (clear: it does not reach into the footprint of any obstacle that took part of it)
      for (const id of C.mine.keys()) { const o = list[id]; if (C.x1 > o.x - o.hx - 0.05 && C.x0 < o.x + o.hx + 0.05 && C.z1 > o.z - o.hz - 0.05 && C.z0 < o.z + o.hz + 0.05) clear = false; }
      if (clear) for (const t of C.tris) own[t] = -1;
    }
    yield;
  }

  // ---- raised solids: triangles clear of the ground that share a corner (the cap of a pillar, a lintel, a slat, a lamp's head)
  for (const R of M) {
    const { P, ix, ox, oy, oz, n, own } = R, gb = R.m.geometry.boundingBox || (R.m.geometry.computeBoundingBox(), R.m.geometry.boundingBox);
    if (!wideBox(gb.min.x + ox, gb.max.x + ox, gb.min.z + oz, gb.max.z + oz)) continue;
    const par = new Int32Array(n).fill(-1), active = [], roots = new Map();
    for (let t = 0; t < n; t++) {
      const b3 = t * 3, ia = (ix ? ix[b3] : b3) * 3, ib = (ix ? ix[b3 + 1] : b3 + 1) * 3, ic = (ix ? ix[b3 + 2] : b3 + 2) * 3;
      const low = Math.min(P[ia + 1], P[ib + 1], P[ic + 1]) + oy;
      if (low <= 0.5 || !wide.has(wk(P[ia] + ox, P[ia + 2] + oz)) || (stepAt && low <= 0.5 + gy(P[ia] + ox, P[ia + 2] + oz)) || flatAt(P, ia, ib, ic)) continue;
      active.push(t);
    }
    unionSharedCorners(P, ix, active, par);
    const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    for (let ai = 0; ai < active.length; ai++) {
      const t = active[ai], r = find(t); let I = roots.get(r);
      if (!I) { I = { R, id: isl.length, tris: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, own: null, node: -1 }; roots.set(r, I); isl.push(I); }
      I.tris.push(t); R.of[t] = I.id;
      const b3 = t * 3;
      for (let q = 0; q < 3; q++) { const v = (ix ? ix[b3 + q] : b3 + q) * 3, x = P[v] + ox, y = P[v + 1] + oy, z = P[v + 2] + oz; if (x < I.x0) I.x0 = x; if (x > I.x1) I.x1 = x; if (y < I.y0) I.y0 = y; if (y > I.y1) I.y1 = y; if (z < I.z0) I.z0 = z; if (z > I.z1) I.z1 = z; }
      if (own[t] >= 0) (I.own || (I.own = new Map())).set(own[t], (I.own.get(own[t]) || 0) + 1);
    }
    yield;
  }
  // scenery that can only be taken whole, where it is clear of the ground
  for (const m of whole) {
    const gb = m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox), e = m.matrixWorld.elements, I = { obj: m, id: isl.length, tris: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, own: null, node: -1 };
    for (let c = 0; c < 8; c++) { const x = c & 1 ? gb.max.x : gb.min.x, y = c & 2 ? gb.max.y : gb.min.y, z = c & 4 ? gb.max.z : gb.min.z, wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14]; if (wx < I.x0) I.x0 = wx; if (wx > I.x1) I.x1 = wx; if (wy < I.y0) I.y0 = wy; if (wy > I.y1) I.y1 = wy; if (wz < I.z0) I.z0 = wz; if (wz > I.z1) I.z1 = wz; }
    if (I.y0 > 0.5 + gy((I.x0 + I.x1) / 2, (I.z0 + I.z1) / 2) && I.y0 < 30 && I.x1 - I.x0 < 40 && I.z1 - I.z0 < 40 && wide.has(wk((I.x0 + I.x1) / 2, (I.z0 + I.z1) / 2))) isl.push(I);
  }
  yield;

  // ---- which of them may be hanging ("nodes"): those cut between obstacles, those that overhang the one they belong to, those
  // right beside something breakable, and (found below) the unclaimed ones that touch any of these.
  // cells: the space the nodes fill; near: that space and a cell around it; flag: the squares of ground with a node over them
  // and how low and how high it reaches (nothing else needs a close look); edges: which nodes touch.
  // under: the cell straight below each node cell (what is found there is something the node rests on, not just beside)
  const nodes = [], cells = new Map(), near = new Map(), under = new Map(), loose = [], edges = new Set();
  const flagS = _flagStamp || (_flagStamp = new Uint32Array(1024 * 1024));
  const flag = _flagLo || (_flagLo = new Float32Array(1024 * 1024));
  const flagHi = _flagHi || (_flagHi = new Float32Array(1024 * 1024));
  const cS = _cStamp || (_cStamp = new Uint32Array(64 * 64));
  const cLo = _cLo || (_cLo = new Float32Array(64 * 64));
  const cHi = _cHi || (_cHi = new Float32Array(64 * 64));
  const link = (a, b) => { if (a !== b) edges.add(a < b ? a * 65536 + b : b * 65536 + a); };
  const fi = (v) => { const i = Math.floor(v * 0.5) + 512; return i < 0 ? 0 : i > 1023 ? 1023 : i; };
  const fc = (v) => { const i = Math.floor(v * 0.03125) + 32; return i < 0 ? 0 : i > 63 ? 63 : i; }; // (the same by squares of 32, for asking about something large)
  const flagged = (x0, x1, z0, z1, top = 1e9, bot = -1e9) => {
    if (x1 - x0 + z1 - z0 > 24) { for (let i = fc(x0), i1 = fc(x1), j0 = fc(z0), j1 = fc(z1); i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i * 64 + j; if (cS[k] === stamp && top >= cLo[k] && bot <= cHi[k]) return true; } return false; }
    for (let i = fi(x0), i1 = fi(x1), j0 = fi(z0), j1 = fi(z1); i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i * 1024 + j; if (flagS[k] === stamp && top >= flag[k] && bot <= flagHi[k]) return true; } return false;
  };
  const keysOf = (I) => { if (!I.keys) { const s = new Set(), R = I.R; if (I.obj) sampObj(I.obj, (k) => s.add(k)); else for (const t of I.tris) sampTri(R.P, R.ix, t, R.ox, R.oy, R.oz, (k) => s.add(k)); I.keys = s; } return I.keys; };
  const addNode = (I) => {
    const id = (I.node = nodes.length); nodes.push(I); I.touch = new Set();
    const lo = I.y0 - 0.4, hi = I.y1 + 0.4;
    for (let i = fi(I.x0 - 0.4); i <= fi(I.x1 + 0.4); i++) for (let j = fi(I.z0 - 0.4); j <= fi(I.z1 + 0.4); j++) { const k = i * 1024 + j; if (flagS[k] !== stamp) { flagS[k] = stamp; flag[k] = lo; flagHi[k] = hi; } else { if (lo < flag[k]) flag[k] = lo; if (hi > flagHi[k]) flagHi[k] = hi; } }
    for (let i = fc(I.x0 - 0.4); i <= fc(I.x1 + 0.4); i++) for (let j = fc(I.z0 - 0.4); j <= fc(I.z1 + 0.4); j++) { const k = i * 64 + j; if (cS[k] !== stamp) { cS[k] = stamp; cLo[k] = lo; cHi[k] = hi; } else { if (lo < cLo[k]) cLo[k] = lo; if (hi > cHi[k]) cHi[k] = hi; } }
    for (const k of keysOf(I)) {
      if ((k >> 11) & 127 && !under.has(k - 2048)) under.set(k - 2048, id);
      const c = cells.get(k); if (c !== undefined) { link(c, id); continue; }
      cells.set(k, id);
      for (let d = 0; d < 7; d++) { const k2 = k + NB[d], q = near.get(k2); if (q === undefined) near.set(k2, id); else link(q, id); }
    }
  };
  // obstacles by square, for "is this solid right beside one": those being adopted, and tall breakable things with a mesh of their own (a lamp post, a stall)
  const og = new Map(), ogAdd = (o) => { for (let i = Math.floor((o.x - o.hx - 0.4) / 4); i <= Math.floor((o.x + o.hx + 0.4) / 4); i++) for (let j = Math.floor((o.z - o.hz - 0.4) / 4); j <= Math.floor((o.z + o.hz + 0.4) / 4); j++) { const k = (i + 1024) * 4096 + j + 1024; let a = og.get(k); if (!a) og.set(k, (a = [])); a.push(o); } };
  const brk = (o) => o.alive && o.mesh && o.hp !== undefined && o.hp < 1e8 && !o.isRubble && !o.vehicle && !o.moving && !o.trigger;
  for (const o of list) ogAdd(o);
  for (const o of W.obstacles) if (brk(o) && !oid.has(o) && (o.top || o.h || 0) >= 1.6 && wide.has(wk(o.x, o.z))) ogAdd(o);
  yield;
  const byOb = (I) => { for (let i = Math.floor(I.x0 / 4); i <= Math.floor(I.x1 / 4); i++) for (let j = Math.floor(I.z0 / 4); j <= Math.floor(I.z1 / 4); j++) { const a = og.get((i + 1024) * 4096 + j + 1024); if (a) for (const o of a) if (I.x0 < o.x + o.hx + 0.4 && I.x1 > o.x - o.hx - 0.4 && I.z0 < o.z + o.hz + 0.4 && I.z1 > o.z - o.hz - 0.4 && (oid.has(o) || I.y0 <= (o.top || o.h) + 0.4)) return true; } return false; };
  let since = 0;
  for (const I of isl) {
    if (++since >= 6) { since = 0; yield; }
    if (I.own && I.own.size === 1) { const o = list[I.own.keys().next().value]; if (Math.abs((I.x0 + I.x1) / 2 - o.x) <= o.hx + 0.5 && Math.abs((I.z0 + I.z1) / 2 - o.z) <= o.hz + 0.5) { I.anchor = o; continue; } }
    if (I.own || (I.x1 - I.x0 < 40 && I.z1 - I.z0 < 40 && byOb(I))) addNode(I);
    else if (!I.obj && I.y0 < 1.2 + gy((I.x0 + I.x1) / 2, (I.z0 + I.z1) / 2)) I.low = true; // (the level, below)
    else loose.push(I);
  }
  for (const I of isl) if (I.anchor) { const id = oid.get(I.anchor); for (const t of I.tris) I.R.own[t] = id; } // (whole, not just the triangles that were near enough)
  const hand = function* () { // hand the triangles back out
    for (const bm of buckets.values()) for (const R of M) bm.delete(R.m);
    for (const R of M) { for (let t = 0; t < R.n; t++) {
      const v = R.own[t]; if (v === -1) continue;
      let bm; if (v >= 0) { const o = list[v]; bm = buckets.get(o); if (!bm) buckets.set(o, (bm = new Map())); } else bm = out[-10 - v].parts;
      let arr = bm.get(R.m); if (!arr) bm.set(R.m, (arr = [])); arr.push(t);
    } yield; }
    for (const [o, bm] of buckets) if (!bm.size) buckets.delete(o);
    return out;
  };
  if (!nodes.length) return yield* hand();
  // what a node touches: an obstacle (which holds it up) or something that stays (GROUND; `at`: where)
  // (k: the cell where they meet. Met straight below a node, it rests on it: gB on the level, oB on a breakable thing.)
  const touch = (q, what, x, z, k) => {
    const I = nodes[q]; I.touch.add(what); if (what === GROUND && !I.at) I.at = { x, z };
    const u = under.get(k); if (u === undefined) return false; const U = nodes[u]; if (what === GROUND) U.gB = true; else U.oB = true; return true;
  };
  // Unclaimed solids that touch a hanging one hang with it. One that starts close to the floor (the body of a wall on its kerb, a
  // cupboard on its feet: `low`, above) is the level instead and is not followed, or a whole kitchen would be walked through.
  for (let pass = 0, grew = true; grew && pass < 12; pass++) {
    grew = false;
    for (const I of loose) {
      if (I.node >= 0 || !flagged(I.x0 - 0.4, I.x1 + 0.4, I.z0 - 0.4, I.z1 + 0.4, I.y1, I.y0)) continue;
      let hit = false; for (const k of keysOf(I)) if (near.has(k)) { hit = true; break; }
      if (hit) { addNode(I); grew = true; }
      if (++since >= 6) { since = 0; yield; }
    }
  }

  // ---- what else each node touches
  let lowest = 1e9, X0 = 1e9, X1 = -1e9, Z0 = 1e9, Z1 = -1e9; for (const I of nodes) { if (I.y0 - 0.4 < lowest) lowest = I.y0 - 0.4; if (I.x0 < X0) X0 = I.x0; if (I.x1 > X1) X1 = I.x1; if (I.z0 < Z0) Z0 = I.z0; if (I.z1 > Z1) Z1 = I.z1; } lowest = Math.max(0.5, lowest);
  for (const R of M) { // every triangle that is not itself hanging: what an obstacle took is that obstacle, the rest is the level
    const { P, ix, ox, oy, oz, n, own, of } = R, gb = R.m.geometry.boundingBox || (R.m.geometry.computeBoundingBox(), R.m.geometry.boundingBox);
    if (!flagged(gb.min.x + ox - 0.4, gb.max.x + ox + 0.4, gb.min.z + oz - 0.4, gb.max.z + oz + 0.4)) continue;
    for (let t = 0; t < n; t++) {
      const b3 = t * 3, ia = (ix ? ix[b3] : b3) * 3, ib = (ix ? ix[b3 + 1] : b3 + 1) * 3, ic = (ix ? ix[b3 + 2] : b3 + 2) * 3;
      const ya = P[ia + 1], yb = P[ib + 1], yc = P[ic + 1], top = Math.max(ya, yb, yc) + oy; if (top < lowest) continue; // (under everything that hangs: most of the level)
      const xa = P[ia], xb = P[ib], xc = P[ic], tx1 = Math.max(xa, xb, xc) + ox + 0.4; if (tx1 < X0) continue; const tx0 = Math.min(xa, xb, xc) + ox - 0.4; if (tx0 > X1) continue; // (nowhere near anything that hangs)
      const za = P[ia + 2], zb = P[ib + 2], zc = P[ic + 2], tz1 = Math.max(za, zb, zc) + oz + 0.4; if (tz1 < Z0) continue; const tz0 = Math.min(za, zb, zc) + oz - 0.4; if (tz0 > Z1) continue;
      const I = of[t] >= 0 ? isl[of[t]] : null; if (I && !I.anchor && !I.low) continue; // (hanging itself, or clear of everything that is)
      if (!flagged(tx0, tx1, tz0, tz1, top, Math.min(ya, yb, yc) + oy) || flatAt(P, ia, ib, ic)) continue;
      const what = I && I.anchor ? I.anchor : own[t] >= 0 ? list[own[t]] : GROUND, x = xa + ox, z = za + oz, fn = (k) => { const q = near.get(k); if (q === undefined) return false; return touch(q, what, x, z, k) && what === GROUND; }; // (a triangle of the level is asked until something is found resting on it)
      if (Math.abs(xb - xa) + Math.abs(xc - xa) + Math.abs(zb - za) + Math.abs(zc - za) + Math.abs(yb - ya) + Math.abs(yc - ya) < 5) sampTri(P, ix, t, ox, oy, oz, fn, COARSE);
      else { const a = new Float32Array(9); a[0] = xa + ox; a[1] = ya + oy; a[2] = za + oz; a[3] = xb + ox; a[4] = yb + oy; a[5] = zb + oz; a[6] = xc + ox; a[7] = yc + oy; a[8] = zc + oz; sampBig(a, flagged, fn, 0); }
      if (++since >= 400) { since = 0; yield; }
    }
    yield;
  }
  for (const o of W.obstacles) { // things with a mesh of their own: breakable ones hold up what is strung from them, the others are the level
    if (!o.alive || !o.mesh || o.isRubble || o.vehicle || o.moving || o.trigger || !flagged(o.x - o.hx - 0.4, o.x + o.hx + 0.4, o.z - o.hz - 0.4, o.z + o.hz + 0.4, (o.top || o.h || 1) + 0.4)) continue;
    const what = brk(o) ? o : GROUND;
    sampObj(o.mesh, (k) => { const q = near.get(k); if (q !== undefined) touch(q, what, o.x, o.z, k); }, COARSE);
    if (++since >= 4) { since = 0; yield; }
  }

  // ---- settle each group of nodes that touch
  /** @type {number[][]} */
  const adj = nodes.map(() => []); for (const e of edges) { const a = Math.floor(e / 65536), b = e % 65536; adj[a].push(b); adj[b].push(a); }
  const box = (L) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (const I of L) { x0 = Math.min(x0, I.x0); x1 = Math.max(x1, I.x1); y0 = Math.min(y0, I.y0); y1 = Math.max(y1, I.y1); z0 = Math.min(z0, I.z0); z1 = Math.max(z1, I.z1); } return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: Math.max(0.3, (x1 - x0) / 2), hz: Math.max(0.3, (z1 - z0) / 2), y0, y1 }; };
  const supsOf = (I) => { const s = new Set(I.touch); if (I.own) for (const id of I.own.keys()) s.add(list[id]); return s; };
  // one settled set of nodes: part of the one obstacle that carries it, or a piece held up by `sup` (and, with `at`, by the level at that point)
  const settle = (L, sup, at) => {
    if (!sup.length) return;
    const b = box(L), objs = L.filter((I) => I.obj).map((I) => I.obj), fresh = sup.filter((o) => oid.has(o)); let tris = 0; for (const I of L) tris += I.tris.length;
    if (!tris && !objs.length) return;
    if (fresh.length && !objs.length && !at && (sup.length === 1 || tris < 6)) {
      let best = fresh[0], bd = 1e9; for (const o of fresh) { const d = Math.hypot(o.x - b.x, o.z - b.z); if (d < bd) { bd = d; best = o; } }
      const id = oid.get(best); for (const I of L) for (const t of I.tris) I.R.own[t] = id; return;
    }
    const code = -10 - out.length; for (const I of L) for (const t of I.tris) I.R.own[t] = code;
    out.push({ parts: new Map(), objs, supports: sup, need: at ? sup.length : undefined, hold: at || null, ...b });
  };
  const seen = new Uint8Array(nodes.length);
  for (let s = 0; s < nodes.length; s++) {
    if (seen[s]) continue;
    yield;
    const G = [], st = [s]; seen[s] = 1; while (st.length) { const a = /** @type {number} */ (st.pop()); G.push(nodes[a]); for (const b of adj[a]) if (!seen[b]) { seen[b] = 1; st.push(b); } }
    const sup = new Set(); let ground = false, rests = false; for (const I of G) { for (const q of supsOf(I)) { if (q === GROUND) ground = true; else sup.add(q); } for (const q of I.touch) if (q !== GROUND) rests = true; }
    if (!sup.size) continue;
    // it stands on the level and touches no obstacle: it was only near one (the head of a lamp beside a stall). It stays with the level, whole.
    // So does one that rests on the level and on nothing breakable, whatever it is beside (the cap of a pole under a shop's eave)
    let gB = false, oB = false; for (const I of G) { if (I.gB) gB = true; if (I.oB) oB = true; }
    // And so does one that touches nothing at all and is not over any obstacle that took part of it (a flag of a line strung
    // across the road, three metres above a crate: the cut took it for the crate's because it was near)
    let none = true; for (const I of G) if (I.touch.size) { none = false; break; }
    if ((ground && !rests) || (gB && !oB) || (none && !G.some((I) => I.obj))) { for (const I of G) for (const t of I.tris) I.R.own[t] = -1; continue; }
    const b = box(G), span = Math.hypot(b.hx, b.hz) * 2; let big = 0; for (const I of G) big = Math.max(big, Math.hypot(I.x1 - I.x0, I.z1 - I.z0));
    if (G.length <= 3 || big >= span * 0.6 || sup.size + (ground ? 1 : 0) < 3) { // one piece (a lintel, a deck, a canopy), unless the level holds it too
      if (!ground) settle(G, [...sup]);
      else if (sup.size === 1 && big < span * 0.6) { let at = null; for (const I of G) if (I.at) { at = I.at; break; } settle(G, [...sup], at); } // a line from one breakable thing to something that stays
      continue;
    }
    // a line over several supports: each node goes to the span between the two supports nearest to it along the line
    const src = [GROUND, ...sup], sid = new Map(src.map((q, i) => [q, i])), best = /** @type {Array<Array<{ s: any, d: number, from: any }>>} */ (G.map(() => [])), gi = new Map(G.map((I, i) => [I.node, i])), Q = [];
    const offer = (i, sIdx, d, from) => { const B = best[i]; const same = B.find((r) => r.s === sIdx); if (same) { if (d >= same.d) return false; same.d = d; same.from = from; } else if (B.length < 2) B.push({ s: sIdx, d, from }); else { const w = B[0].d > B[1].d ? 0 : 1; if (d >= B[w].d) return false; B[w] = { s: sIdx, d, from }; } return true; };
    G.forEach((I, i) => { for (const q of supsOf(I)) if (offer(i, sid.get(q), 0, I)) Q.push([i, sid.get(q), 0, I]); });
    for (let h = 0; h < Q.length && h < 200000; h++) {
      const [i, sIdx, d, from] = Q[h], B = best[i].find((r) => r.s === sIdx); if (!B || B.d < d) continue;
      const I = G[i]; for (const nb of adj[I.node]) { const j = gi.get(nb); if (j === undefined) continue; const J = G[j], d2 = d + Math.hypot((I.x0 + I.x1 - J.x0 - J.x1) / 2, (I.z0 + I.z1 - J.z0 - J.z1) / 2) + 0.01; if (offer(j, sIdx, d2, from)) Q.push([j, sIdx, d2, from]); }
    }
    const spans = new Map();
    G.forEach((I, i) => { const B = best[i].slice().sort((p, q) => p.s - q.s), key = B.map((r) => r.s).join(':'); let S = spans.get(key); if (!S) spans.set(key, (S = { L: [], B })); S.L.push(I); });
    for (const S of spans.values()) { const g = S.B.find((r) => r.s === 0); settle(S.L, S.B.filter((r) => r.s !== 0).map((r) => src[r.s]), g ? g.from.at || { x: (g.from.x0 + g.from.x1) / 2, z: (g.from.z0 + g.from.z1) / 2 } : null); }
  }
  return yield* hand();
}
