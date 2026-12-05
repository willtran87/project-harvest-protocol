// @ts-check
// One reservation map per level. Everything that puts something down asks here first, in a fixed order:
// routes, tram, gates and spawn; then objective points; then large structures; then small props.
// The grid is one cell per world unit over the whole square; a cell holds the kinds that have claimed it.
export const R = { ROUTE: 1, TRAM: 2, GATE: 4, SPAWN: 8, OBJ: 16, BIG: 32, KEEP: 64, CORE: 128 };
const HARD = R.TRAM | R.GATE | R.SPAWN | R.OBJ | R.BIG | R.KEEP;
export const CLEAR = 3; // half of the clear width every route keeps (about three frame-widths across)
export const ROUTE_WIDTH = CLEAR * 2; // the clear width itself: nothing stands closer than CLEAR to a route's centre line

class Heap { // small binary heap for the route search
  constructor() { this.k = []; this.v = []; }
  push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() { const K = this.k, V = this.v, top = V[0], k = K.pop(), v = V.pop(), n = K.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return top; }
  get size() { return this.k.length; }
}

export class Plan {
  constructor({ half, sdf, shape, center, spawn, keep }) {
    this.half = half; this.N = half * 2; this.g = new Uint8Array(this.N * this.N); this.sdf = sdf; this.shape = shape;
    this.center = center || [0, 0]; this.spawn = spawn || [0, 12]; this.keep = keep || [];
    this.claims = []; this.routes = []; this.lanes = []; this.tram = null; this.W = null; this.removed = 0; this.pinch = [];
    // phase A: what must stay clear before anything is put down
    for (const p of shape.prims) if (p[0] === 1) { const w = p[5] > 7 ? 5 : Math.min(CLEAR, p[5] - 1); this.lanes.push({ x0: p[1], z0: p[2], x1: p[3], z1: p[4], w: p[5], cw: w }); this.claim('ROUTE', { x0: p[1], z0: p[2], x1: p[3], z1: p[4], w }); }
    for (const g of shape.gates || []) this.claim('GATE', { x: g.x, z: g.z, r: 6.5 });
    this.claim('SPAWN', { x: this.spawn[0], z: this.spawn[1], r: 7 });
  }
  // True when a thing of radius r at x,z stays wholly off every lane's kept way. Measured exactly, not on the grid: blocks()
  // samples cell centres, so a solid standing either side of a lane can each reach most of a cell into it and leave less
  // than ROUTE_WIDTH between them (war m4, seed 166340).
  offLanes(x, z, r) { for (const l of this.lanes) { const bx = l.x1 - l.x0, bz = l.z1 - l.z0; let t = ((x - l.x0) * bx + (z - l.z0) * bz) / (bx * bx + bz * bz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; if (Math.hypot(x - l.x0 - bx * t, z - l.z0 - bz * t) < l.cw + r) return false; } return true; }
  cell(x, z) { const N = this.N, h = this.half; return Math.min(N - 1, Math.max(0, Math.floor(z + h))) * N + Math.min(N - 1, Math.max(0, Math.floor(x + h))); }
  at(x, z) { return this.g[this.cell(x, z)]; }
  // shapes: circle { x, z, r }, rectangle { x, z, hx, hz }, capsule { x0, z0, x1, z1, w }
  _each(s, pad, fn) {
    const h = this.half, N = this.N;
    let x0, x1, z0, z1;
    if (s.x0 !== undefined) { const w = s.w + pad; x0 = Math.min(s.x0, s.x1) - w; x1 = Math.max(s.x0, s.x1) + w; z0 = Math.min(s.z0, s.z1) - w; z1 = Math.max(s.z0, s.z1) + w; }
    else { const hx = (s.hx ?? s.r ?? 1) + pad, hz = (s.hz ?? s.r ?? 1) + pad; x0 = s.x - hx; x1 = s.x + hx; z0 = s.z - hz; z1 = s.z + hz; }
    const cx0 = Math.max(0, Math.floor(x0 + h)), cx1 = Math.min(N - 1, Math.floor(x1 + h)), cz0 = Math.max(0, Math.floor(z0 + h)), cz1 = Math.min(N - 1, Math.floor(z1 + h));
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
      const x = cx + 0.5 - h, z = cz + 0.5 - h;
      if (s.x0 !== undefined) { const bx = s.x1 - s.x0, bz = s.z1 - s.z0; let t = ((x - s.x0) * bx + (z - s.z0) * bz) / (bx * bx + bz * bz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; if (Math.hypot(x - s.x0 - bx * t, z - s.z0 - bz * t) > s.w + pad) continue; }
      else if (s.r !== undefined && s.hx === undefined && Math.hypot(x - s.x, z - s.z) > s.r + pad) continue;
      if (fn(cz * N + cx, x, z) === false) return false;
    }
    return true;
  }
  claim(kind, s, pad = 0, tag) { const bit = R[kind] || kind; this._each(s, pad, (c) => { this.g[c] |= bit; }); if (bit !== R.CORE) this.claims.push({ kind, s, pad, tag }); return s; }
  // which kinds of claim the shape touches
  hit(s, pad = 0, mask = HARD | R.ROUTE) { let m = 0; this._each(s, pad, (c) => { m |= this.g[c] & mask; }); return m; }
  blocks(x, z, r, mask = R.ROUTE | R.TRAM | R.GATE | R.SPAWN | R.OBJ | R.BIG) { return this.hit({ x, z, r }, 0, mask) !== 0; }
  inside(s, margin = 1) {
    if (s.x0 !== undefined) return this.sdf(s.x0, s.z0) > margin && this.sdf(s.x1, s.z1) > margin;
    const hx = s.hx ?? s.r ?? 1, hz = s.hz ?? s.r ?? 1;
    for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.sdf(s.x + a * hx, s.z + b * hz) < margin) return false;
    return true;
  }
  overlapsObstacle(s, pad = 0, skip) {
    const W = this.W; if (!W) return null;
    const hx = (s.hx ?? s.r ?? 1) + pad, hz = (s.hz ?? s.r ?? 1) + pad;
    for (const o of W.obstacles) if (o.alive && o !== skip && Math.abs(o.x - s.x) < o.hx + hx && Math.abs(o.z - s.z) < o.hz + hz) return o;
    return null;
  }
  // open ground: inside the footprint, nothing claimed, nothing standing there, and (unless told otherwise) walkable from the drop point
  free(s, pad = 0, o = {}) {
    if (!this.inside(s, o.margin ?? 1.2)) return false;
    if (this.hit(s, pad, o.mask ?? (HARD | R.ROUTE))) return false;
    if (o.obs !== false && this.overlapsObstacle(s, o.obsPad ?? 0.3)) return false;
    if (o.plaza && this.shape.corridor && this.shape.corridor(s.x, s.z, (s.hx ?? s.r ?? 1))) return false;
    if (o.reach !== false && this.W && this.W.reachable && !this.W.reachable(o.from ? o.from.x : this.spawn[0], o.from ? o.from.z : this.spawn[1], s.x, s.z) && !o.anyStage) return false;
    return true;
  }
  // the nearest open ground to where something wanted to go
  nearestFree(x, z, r = 1.5, o = {}) {
    const s = { x, z, r };
    if (this.free(s, 0, o)) return { x, z };
    for (let d = 1.5; d < (o.maxD || 70); d += 1.5) { const n = Math.max(8, Math.round(d * 2.2)); for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + d; s.x = x + Math.cos(a) * d; s.z = z + Math.sin(a) * d; if (this.free(s, 0, o)) return { x: s.x, z: s.z }; } }
    return null;
  }
  // put a point down for good: moved to open ground if it has to be, and claimed so nothing lands on it afterwards
  place(kind, x, z, r = 2, o = {}) {
    const p = this.nearestFree(x, z, r, o) || this.nearestFree(x, z, r, { ...o, mask: R.TRAM | R.GATE | R.BIG, reach: false }) || { x, z };
    this.claim(kind, { x: p.x, z: p.z, r }, 0, o.tag); return p;
  }
  // a rectangle of open ground: { hx, hz, pad, district: {x,z,r}, near: {x,z}, maxD, edge, plaza, tries }
  findSpot(o) {
    const h = this.half, s = { x: 0, z: 0, hx: o.hx ?? o.r ?? 2, hz: o.hz ?? o.r ?? 2 }, rnd = o.rng || Math.random;
    for (let i = 0; i < (o.tries || 140); i++) {
      if (o.district) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * o.district.r; s.x = o.district.x + Math.cos(a) * q; s.z = o.district.z + Math.sin(a) * q; }
      else if (o.near) { const a = rnd() * 6.283, q = (o.minD || 0) + rnd() * ((o.maxD || 30) - (o.minD || 0)); s.x = o.near.x + Math.cos(a) * q; s.z = o.near.z + Math.sin(a) * q; }
      else { s.x = (rnd() * 2 - 1) * (h - 6); s.z = (rnd() * 2 - 1) * (h - 6); }
      if (this.free(s, o.pad ?? 1, { margin: o.edge ?? 1.5, plaza: o.plaza, mask: o.mask, obs: o.obs, reach: o.reach, anyStage: o.anyStage, obsPad: o.obsPad })) return { x: s.x, z: s.z };
    }
    return null;
  }

  // ---------------------------------------------------------------- the tram
  // A straight run along a street, a ring road or across a square: inside the footprint for its whole length, clear of
  // lanes, gates, the centrepiece, the drop point and anything permanent. No such run: no tram on this level.
  planTram(obstacles) {
    const h = this.half, N = this.N, sdf = this.sdf, stat = new Uint8Array(N * N);
    for (const o of obstacles) { if (!o.alive || o.hp !== undefined || o.edge) continue; const x0 = Math.max(0, Math.floor(o.x - o.hx - 2.6 + h)), x1 = Math.min(N - 1, Math.floor(o.x + o.hx + 2.6 + h)), z0 = Math.max(0, Math.floor(o.z - o.hz - 2.6 + h)), z1 = Math.min(N - 1, Math.floor(o.z + o.hz + 2.6 + h)); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) stat[z * N + x] = 1; }
    const c = this.center, sp = this.spawn;
    const ok = (x, z) => {
      if (Math.abs(x) > h - 4 || Math.abs(z) > h - 4 || sdf(x, z) < 3.2) return false;
      if (stat[this.cell(x, z)] || (this.at(x, z) & (R.GATE | R.SPAWN))) return false;
      if (Math.hypot(x - c[0], z - c[1]) < 15 || Math.hypot(x - sp[0], z - sp[1]) < 11) return false;
      for (const k of this.keep) if (Math.hypot(x - k.x, z - k.z) < (k.r || 4) + 5) return false;
      if (this.shape.corridor && this.shape.corridor(x, z, 1)) return false;
      for (const s of /** @type {any} */ (this).steps || []) if (Math.abs(x - s.x) < s.hx + 3.6 && Math.abs(z - s.z) < s.hz + 3.6) return false; // raised ground (world.js "height"): the line goes round
      return true;
    };
    /** @type {any} */ let best = null;
    const tryDir = (dx, dz) => {
      const nx = -dz, nz = dx;
      for (let off = -h + 8; off <= h - 8; off += 2) {
        let t0 = null;
        for (let t = -h * 1.45; t <= h * 1.45 + 1; t += 1) {
          const x = nx * off + dx * t, z = nz * off + dz * t, good = t <= h * 1.45 && ok(x, z);
          if (good && t0 === null) t0 = t;
          if (!good && t0 !== null) {
            let a = t0, b = t - 1; const len0 = b - a;
            if (len0 >= 44) {
              if (len0 > 150) { const cut = (len0 - 150) / 2; a += cut; b -= cut; }
              const door = (tt, s) => this.hit({ x: nx * off + dx * (tt + s * 1.9), z: nz * off + dz * (tt + s * 1.9), r: 5 }, 0, R.ROUTE | R.GATE | R.SPAWN) !== 0;
              while (b - a > 44 && door(a, 1)) a += 2;
              while (b - a > 44 && door(b, -1)) b -= 2;
              let onRoute = 0; for (let tt = a; tt <= b; tt += 1) if (this.at(nx * off + dx * tt, nz * off + dz * tt) & R.ROUTE) onRoute++;
              if (door(a, 1) || door(b, -1) || onRoute > (b - a) * 0.22) { t0 = null; continue; }
              const edge = (tt, s) => sdf(nx * off + dx * (tt + s * 6), nz * off + dz * (tt + s * 6)) < 0.6;
              const e0 = a === t0 && edge(a, -1), e1 = b === t - 1 && edge(b, 1), score = (b - a) + (e0 ? 30 : 0) + (e1 ? 30 : 0) - Math.abs(off) * 0.05;
              if (!best || score > best.score) best = { score, ax: nx * off + dx * a, az: nz * off + dz * a, bx: nx * off + dx * b, bz: nz * off + dz * b, dx, dz, len: b - a, edges: [e0, e1] };
            }
            t0 = null;
          }
        }
      }
    };
    tryDir(0, 1); tryDir(1, 0);
    if (!best) { const q = Math.SQRT1_2; tryDir(q, q); tryDir(q, -q); }
    if (!best) return (this.tram = null);
    best.yaw = Math.atan2(best.dx, best.dz);
    this.tram = best;
    this.claim('TRAM', { x0: best.ax, z0: best.az, x1: best.bx, z1: best.bz, w: 2.7 });
    best.doors = [1.85, best.len - 1.85].map((u) => ({ x: best.ax + best.dx * u, z: best.az + best.dz * u, r: 4.4 }));
    return best;
  }
  // where a point sits against the tram line: u along it (0 at the first end), v across it
  tramUV(x, z) { const t = this.tram; if (!t) return null; const rx = x - t.ax, rz = z - t.az; return { u: rx * t.dx + rz * t.dz, v: rx * t.dz - rz * t.dx }; }

  // ---------------------------------------------------------------- routes
  // Walkable ways between the drop point and every district (and on between neighbours), found on the real ground
  // with everything permanent in place, leaning away from walls. They are claimed so nothing large lands on them.
  // fixed(o): true for breakable things that will NOT be cleared off a route afterwards (machines, posts, railings): the way goes round them
  planRoutes(obstacles, districts, stages, fixed) {
    const h = this.half, N = this.N, sdf = this.sdf, blk = new Uint8Array(N * N), soft = new Uint8Array(N * N), clr = new Float32Array(N * N).fill(9);
    for (let i = 0; i < N * N; i++) if (sdf((i % N) + 0.5 - h, ((i / N) | 0) + 0.5 - h) < 0.6) blk[i] = 1;
    for (const o of obstacles) { if (!o.alive || o.gate) continue; const hard = o.hp === undefined || o.hp >= 1e8 || o.kind === 'structure' || !!o.xmesh || !!o.wall || !!o.tramEnd || !!o.post || o.kind === 'secretwall' || !!o.isDeck || !!(fixed && fixed(o)), pad = hard ? 0.6 : 0.3, g = hard ? blk : soft; const x0 = Math.max(0, Math.floor(o.x - o.hx - pad + h)), x1 = Math.min(N - 1, Math.floor(o.x + o.hx + pad + h)), z0 = Math.max(0, Math.floor(o.z - o.hz - pad + h)), z1 = Math.min(N - 1, Math.floor(o.z + o.hz + pad + h)); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) g[z * N + x] = 1; }
    for (const d of (this.tram && this.tram.doors) || []) this._each(d, 0, (c) => { blk[c] = 1; });
    // a raised terrace is somewhere to climb, not a way through
    for (const d of (this.W && this.W.decks) || []) { if (d.dead || d.bridge) continue; this._each(d, 0.4, (c) => { blk[c] = 1; }); for (const r of d.ramps || []) this._each(r, 0.4, (c) => { blk[c] = 1; }); }
    // (the stepped terraces and court banks built with the level, world.js "height", are broad steps on every side: a route may cross them)
    // distance to the nearest wall, in cells (capped)
    // (two chamfer sweeps: near enough to straight-line distance that a diagonal lane is measured like a straight one)
    { for (let i = 0; i < N * N; i++) if (blk[i]) clr[i] = 0; const D = 1.4142;
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const c = z * N + x; let v = clr[c]; if (!v) continue; if (x > 0) v = Math.min(v, clr[c - 1] + 1); if (z > 0) { v = Math.min(v, clr[c - N] + 1); if (x > 0) v = Math.min(v, clr[c - N - 1] + D); if (x < N - 1) v = Math.min(v, clr[c - N + 1] + D); } clr[c] = v; }
      for (let z = N - 1; z >= 0; z--) for (let x = N - 1; x >= 0; x--) { const c = z * N + x; let v = clr[c]; if (!v) continue; if (x < N - 1) v = Math.min(v, clr[c + 1] + 1); if (z < N - 1) { v = Math.min(v, clr[c + N] + 1); if (x < N - 1) v = Math.min(v, clr[c + N + 1] + D); if (x > 0) v = Math.min(v, clr[c + N - 1] + D); } clr[c] = v; } }
    this._blk = blk; this._clr = clr;
    const open = (x, z) => { let c = this.cell(x, z); if (!blk[c] && clr[c] >= 2) return c; for (let r = 1; r < 30; r++) for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; c = this.cell(x + Math.cos(a) * r, z + Math.sin(a) * r); if (!blk[c] && clr[c] >= 2) return c; } return this.cell(x, z); };
    const nodes = [{ c: open(this.spawn[0], this.spawn[1]), x: this.spawn[0], z: this.spawn[1], name: 'spawn' }];
    for (const d of districts || []) nodes.push({ c: open(d.x, d.z), x: d.x, z: d.z, name: d.name || 'district' });
    for (const s of stages || []) nodes.push({ c: open(s.x, s.z), x: s.x, z: s.z, name: 'stage' });
    const pairs = new Set();
    for (let i = 0; i < nodes.length; i++) { const near = nodes.map((n, j) => [Math.hypot(n.x - nodes[i].x, n.z - nodes[i].z), j]).filter((q) => q[1] !== i && q[0] > 4).sort((a, b) => a[0] - b[0]).slice(0, i === 0 ? 1 : 2); for (const [, j] of near) pairs.add(i < j ? i + ':' + j : j + ':' + i); }
    const dist = new Float64Array(N * N), from = new Int32Array(N * N);
    for (const key of pairs) {
      // a node that stands on something solid (a centrepiece) is joined on the side the other end is on, so the way never wraps round it
      const toward = (n, m) => { const c0 = this.cell(n.x, n.z); if (!blk[c0] && clr[c0] >= 2) return c0; for (let r = 1; r < 30; r++) { let best = -1, bd = 1e9; for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.283, x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r, c = this.cell(x, z); if (blk[c] || clr[c] < 2) continue; const d = Math.hypot(x - m.x, z - m.z); if (d < bd) { bd = d; best = c; } } if (best >= 0) return best; } return n.c; };
      const [i, j] = key.split(':').map(Number), src = toward(nodes[i], nodes[j]), dst = toward(nodes[j], nodes[i]);
      // A way that keeps its full width is looked for first: ground closer than that to a wall is simply not used (except where the
      // route arrives, which is measured separately). Only if there is no such way is a tighter one accepted.
      const ex = (k) => { const x = (k % N) + 0.5 - h, z = ((k / N) | 0) + 0.5 - h; return Math.hypot(x - nodes[i].x, z - nodes[i].z) < 14 || Math.hypot(x - nodes[j].x, z - nodes[j].z) < 14; };
      { const need = 4.4;
        dist.fill(1e9); from.fill(-1); const H = new Heap(); dist[src] = 0; H.push(0, src);
        while (H.size) { const c = H.pop(); if (c === dst) break; const dc = dist[c], x = c % N;
          for (const k of [x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1, c - N, c + N]) { if (k < 0 || k >= N * N || blk[k]) continue; const cl = clr[k]; const nd = dc + 1 + (cl < 5.5 ? (5.5 - cl) * (cl < 3.6 ? 14 : 5) : 0) + (cl < need && !ex(k) ? (need - cl) * 60 : 0) + (soft[k] ? 5 : 0) + ((this.g[k] & R.ROUTE) ? -0.6 : 0); if (nd < dist[k]) { dist[k] = nd; from[k] = c; H.push(nd, k); } } }
      }
      if (from[dst] < 0 && dst !== src) { this.pinch.push({ a: nodes[i].name, b: nodes[j].name, sealed: true }); continue; }
      const cells = []; for (let c = dst; c >= 0 && cells.length < 4000; c = from[c]) { cells.push(c); if (c === src) break; }
      const pts = []; let minC = 9;
      for (let k = 0; k < cells.length; k++) { const c = cells[k], x = (c % N) + 0.5 - h, z = ((c / N) | 0) + 0.5 - h; minC = Math.min(minC, clr[c]); this.g[c] |= R.ROUTE; if (k % 3 === 0 || k === cells.length - 1) pts.push([x, z]); }
      // a grid path steps round corners: slide each point to the middle of the way where a step left it near a side
      for (const q of pts) for (let it = 0; it < 3; it++) { const c0 = this.cell(q[0], q[1]); if (clr[c0] >= CLEAR + 1.6) break; let bc = c0; for (const d of [1, -1, N, -N]) { const c = c0 + d; if (c >= 0 && c < N * N && clr[c] > clr[bc]) bc = c; } if (bc === c0) break; q[0] = (bc % N) + 0.5 - h; q[1] = ((bc / N) | 0) + 0.5 - h; }
      for (let k = 0; k + 1 < pts.length; k++) { const s = { x0: pts[k][0], z0: pts[k][1], x1: pts[k + 1][0], z1: pts[k + 1][1], w: CLEAR + 1 }; this._each(s, 0, (c) => { if (!blk[c]) this.g[c] |= R.ROUTE; }); s.w = CLEAR + 0.8; this._each(s, 0, (c) => { this.g[c] |= R.CORE; }); }
      this.routes.push({ pts, a: nodes[i].name, b: nodes[j].name, clear: minC, ends: [[nodes[i].x, nodes[i].z], [nodes[j].x, nodes[j].z]] });
      if (minC < 2) this.pinch.push({ a: nodes[i].name, b: nodes[j].name, clear: minC });
    }
  }
  // Straight-line distance from every cell to the edge of the ground (capped at 12). The footprint's own field is a union of
  // shapes and reads low where two of them overlap, so the edge is measured on the grid instead.
  edgeDist() {
    if (this._edge) return this._edge;
    const N = this.N, h = this.half, E = new Float32Array(N * N).fill(12), D = 1.4142;
    for (let i = 0; i < N * N; i++) if (this.sdf((i % N) + 0.5 - h, ((i / N) | 0) + 0.5 - h) < 0.1) E[i] = 0;
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const c = z * N + x; let v = E[c]; if (!v) continue; if (x > 0) v = Math.min(v, E[c - 1] + 1); if (z > 0) { v = Math.min(v, E[c - N] + 1); if (x > 0) v = Math.min(v, E[c - N - 1] + D); if (x < N - 1) v = Math.min(v, E[c - N + 1] + D); } E[c] = v; }
    for (let z = N - 1; z >= 0; z--) for (let x = N - 1; x >= 0; x--) { const c = z * N + x; let v = E[c]; if (!v) continue; if (x < N - 1) v = Math.min(v, E[c + 1] + 1); if (z < N - 1) { v = Math.min(v, E[c + N] + 1); if (x < N - 1) v = Math.min(v, E[c + N + 1] + D); if (x > 0) v = Math.min(v, E[c + N - 1] + D); } E[c] = v; }
    for (let i = 0; i < N * N; i++) if (E[i]) E[i] = Math.max(0, E[i] - 0.5); // from the cell's centre to the near side of the first cell off the ground
    return (this._edge = E);
  }
  // The narrowest point of any route: twice the distance from its centre line to the nearest thing standing (or to the edge of the ground).
  routeWidth(skipEnds = 4) {
    const W = this.W, obs = W ? W.obstacles.filter((o) => o.alive && !o.gate && !o.trigger && !o.moving && o.kind !== 'trolley') : [];
    const out = { min: 99, route: '', x: 0, z: 0, what: '' }, E = this.edgeDist();
    // a route ends AT something (a centrepiece, a stall, the drop pad): the width is measured along the way, not at the two places it joins
    for (const r of this.routes) { const A = r.pts[0], B = r.pts[r.pts.length - 1]; for (let pi = skipEnds; pi < r.pts.length - skipEnds; pi++) {
      const [x, z] = r.pts[pi]; if (Math.hypot(x - A[0], z - A[1]) < 14 || Math.hypot(x - B[0], z - B[1]) < 14) continue; if (r.ends && r.ends.some((q) => Math.hypot(x - q[0], z - q[1]) < 14)) continue; let d = E[this.cell(x, z)], what = 'the edge';
      for (const o of obs) { const dx = Math.max(0, Math.abs(o.x - x) - o.hx), dz = Math.max(0, Math.abs(o.z - z) - o.hz), q = Math.hypot(dx, dz); if (q < d) { d = q; what = (o.kind || (o.post ? 'bridge post' : o.explosive ? 'barrel' : o.hp === undefined ? 'a wall' : 'object')) + ' at ' + o.x.toFixed(0) + ',' + o.z.toFixed(0); } }
      if (d * 2 < out.min) { out.min = d * 2; out.route = r.a + ' - ' + r.b; out.x = x; out.z = z; out.what = what; }
    } }
    return out;
  }
  // Breakable clutter standing on the tram line, in a gate, on the drop point or in the middle of a route goes.
  enforce(obstacles, remove, only) {
    for (const o of obstacles) {
      if (!o.alive || o.hp === undefined || o.gate || o.trigger || o.tramEnd) continue;
      if (only && !only(o)) continue;
      const m = this.hit({ x: o.x, z: o.z, hx: o.hx, hz: o.hz }, 0, R.TRAM | R.GATE | R.SPAWN | R.CORE);
      if (m) { remove(o); this.removed++; }
    }
  }

  // ---------------------------------------------------------------- the check
  // Every rule the layout has to keep, tested against the level as it stands. Returns a list of faults (empty = clean).
  check(game) {
    const W = this.W, F = [], sdf = this.sdf, obs = W.obstacles.filter((o) => o.alive), S = game && game.structs, T = this.tram, h = this.half, N = this.N;
    const hard = (o) => o.hp === undefined || o.hp >= 1e8 || o.kind === 'structure' || !!o.xmesh || !!o.wall || !!o.tramEnd || !!o.post || o.kind === 'secretwall';
    // ground that can be walked to from the drop point with every gate open and every breakable thing broken
    const blk = new Uint8Array(N * N), seen = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) if (sdf((i % N) + 0.5 - h, ((i / N) | 0) + 0.5 - h) < 0.6) blk[i] = 1;
    for (const o of obs) { if (o.gate || !hard(o) || o.trigger || o.moving) continue; const x0 = Math.max(0, Math.floor(o.x - o.hx - 0.5 + h)), x1 = Math.min(N - 1, Math.floor(o.x + o.hx + 0.5 + h)), z0 = Math.max(0, Math.floor(o.z - o.hz - 0.5 + h)), z1 = Math.min(N - 1, Math.floor(o.z + o.hz + 0.5 + h)); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) blk[z * N + x] = 1; }
    { const q = new Int32Array(N * N); let head = 0, tail = 0, s = this.cell(this.spawn[0], this.spawn[1]); if (blk[s]) for (let r = 1; r < 12 && blk[s]; r++) for (let k = 0; k < 12 && blk[s]; k++) { const c = this.cell(this.spawn[0] + Math.cos(k * 0.52) * r, this.spawn[1] + Math.sin(k * 0.52) * r); if (!blk[c]) s = c; } seen[s] = 1; q[tail++] = s;
      while (head < tail) { const c = q[head++], x = c % N; for (const k of [x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1, c - N, c + N]) if (k >= 0 && k < N * N && !blk[k] && !seen[k]) { seen[k] = 1; q[tail++] = k; } } }
    const walk = (x, z) => { const c = this.cell(x, z); if (seen[c]) return true; for (const d of [1, -1, N, -N, 2, -2, 2 * N, -2 * N, N + 1, N - 1, -N + 1, -N - 1]) if (seen[c + d]) return true; return false; };
    const inOb = (x, z, min = 1.2) => obs.find((o) => !o.gate && !o.trigger && !o.moving && Math.max(o.hx, o.hz) > min && Math.abs(o.x - x) < o.hx - 0.2 && Math.abs(o.z - z) < o.hz - 0.2);
    // tram
    if (T) {
      for (let u = 0; u <= T.len; u += 2) { const x = T.ax + T.dx * u, z = T.az + T.dz * u; if (sdf(x, z) < 1) { F.push(`tram: off the footprint at ${x.toFixed(0)},${z.toFixed(0)}`); break; } }
      for (const o of obs) { if (o.gate || o.tramEnd || o.deckPost || o.moving) continue; const p = /** @type {{ u: number, v: number }} */ (this.tramUV(o.x, o.z)), ex = Math.abs(T.dx) * o.hz + Math.abs(T.dz) * o.hx, al = Math.abs(T.dx) * o.hx + Math.abs(T.dz) * o.hz; if (p.u > -al && p.u < T.len + al && Math.abs(p.v) < ex + 1.3) F.push(`tram: ${o.kind || 'object'} on the track at ${o.x.toFixed(0)},${o.z.toFixed(0)}`); }
      for (const d of (W.decks || [])) { if (d.dead) continue; const p = /** @type {{ u: number, v: number }} */ (this.tramUV(d.x, d.z)), ex = Math.abs(T.dx) * d.hz + Math.abs(T.dz) * d.hx, al = Math.abs(T.dx) * d.hx + Math.abs(T.dz) * d.hz; if (p.u > -al && p.u < T.len + al && Math.abs(p.v) < ex + 1.3 && !(d.bridge && d.y >= 3.4)) F.push(`tram: a terrace on the track at ${d.x.toFixed(0)},${d.z.toFixed(0)}`);
        if (d.bridge) for (const r of d.ramps || []) { const q = /** @type {{ u: number, v: number }} */ (this.tramUV(r.x, r.z)), e2 = Math.abs(T.dx) * r.hz + Math.abs(T.dz) * r.hx, a2 = Math.abs(T.dx) * r.hx + Math.abs(T.dz) * r.hz; if (q.u > -a2 && q.u < T.len + a2 && Math.abs(q.v) < e2 + 1.3) F.push(`tram: a bridge ramp on the track at ${r.x.toFixed(0)},${r.z.toFixed(0)}`); } }
    }
    // routes keep their width
    for (const r of this.routes) { let worst = null; for (let pi = 4; pi < r.pts.length - 4; pi++) { const [x, z] = r.pts[pi]; for (const o of obs) { if (o.gate || o.trigger || o.moving || o.kind === 'trolley') continue; const dx = Math.max(0, Math.abs(o.x - x) - o.hx), dz = Math.max(0, Math.abs(o.z - z) - o.hz), d = Math.hypot(dx, dz); if (d < (hard(o) ? 1.2 : 2.1) && (!worst || d < worst.d)) worst = { d, o, x, z }; } } if (worst) F.push(`route ${r.a} - ${r.b}: ${worst.o.kind || 'object'} leaves ${worst.d.toFixed(1)} clear at ${worst.x.toFixed(0)},${worst.z.toFixed(0)}`); }
    { const rw = this.routeWidth(); if (rw.min < ROUTE_WIDTH - 0.01) F.push(`route ${rw.route}: only ${rw.min.toFixed(1)} clear at ${rw.x.toFixed(0)},${rw.z.toFixed(0)} (${rw.what}); needs ${ROUTE_WIDTH}`); }
    for (const p of this.pinch) if (p.sealed) F.push(`route ${p.a} - ${p.b}: no way through`);
    // buildings
    const B = (S && S.buildings) || [];
    B.forEach((q, i) => {
      const tag = `building ${q.name || q.kind || i}`;
      if (this.shape.corridor && [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => this.shape.corridor(q.x + a * q.hx, q.z + b * q.hz, 0))) F.push(`${tag}: in a lane`);
      if (!this.inside(q, 3)) F.push(`${tag}: too close to the edge`);
      let core = 0; this._each(q, -0.5, (c) => { core |= this.g[c] & (R.CORE | R.TRAM | R.GATE | R.SPAWN); }); if (core) F.push(`${tag}: on ${core & R.TRAM ? 'the tram line' : core & R.GATE ? 'a gate' : core & R.SPAWN ? 'the drop point' : 'a route'}`);
      for (let j = i + 1; j < B.length; j++) if (Math.abs(B[j].x - q.x) < B[j].hx + q.hx && Math.abs(B[j].z - q.z) < B[j].hz + q.hz) F.push(`${tag}: overlaps another building`);
      for (const d of W.decks || []) if (!d.dead && Math.abs(d.x - q.x) < d.hx + q.hx && Math.abs(d.z - q.z) < d.hz + q.hz) F.push(`${tag}: overlaps a deck`);
      if (Math.hypot(q.x - this.center[0], q.z - this.center[1]) < Math.max(q.hx, q.hz) + 9) F.push(`${tag}: on the centrepiece`);
      for (const dr of q.doors || []) if (sdf(dr.x + dr.nx * 3, dr.z + dr.nz * 3) < 1.5 || inOb(dr.x + dr.nx * 2.6, dr.z + dr.nz * 2.6, 0.9)) F.push(`${tag}: a doorway faces a wall`);
    });
    // points that have to be on open, reachable ground
    const pts = []; const O = (game && game.obj) || {};
    for (const k of ['items', 'pts', 'drop', 'bc', 'end', 'goal', 'target', 'beacons']) { const v = O[k]; const add = (q, i) => { if (!q || typeof q !== 'object') return; if (k === 'drop') { const dx0 = q.x ?? q.grp.position.x, dz0 = q.z ?? q.grp.position.z; let ok = false; for (let a = 0; a < 8; a++) if (walk(dx0 + Math.cos(a * 0.785) * 9, dz0 + Math.sin(a * 0.785) * 9)) ok = true; if (!ok) F.push('objective drop: the ring round it cannot be walked to'); return; } if (typeof q.x === 'number' && typeof q.z === 'number') pts.push([`objective ${k}${i ?? ''}`, q.x, q.z, k === 'end' ? 1 : 0]); else if (q.grp && q.grp.position) { if (k === 'drop') { let ok = false; for (let a = 0; a < 8; a++) if (walk(q.grp.position.x + Math.cos(a * 0.785) * 9, q.grp.position.z + Math.sin(a * 0.785) * 9)) ok = true; if (!ok) F.push('objective drop: the ring round it cannot be walked to'); } else if (q.grp.visible !== false || k !== 'bc') pts.push([`objective ${k}${i ?? ''}`, q.grp.position.x, q.grp.position.z]); } }; if (Array.isArray(v)) v.forEach(add); else add(v); }
    const C = (game && game.content) || {};
    for (const m of C.machines || []) if (typeof m.x === 'number') pts.push([`machine ${m.kind || m.id || ''}`, m.x, m.z]);
    for (const b of C.bleeds || []) if (typeof b.x === 'number') pts.push(['bleed spot', b.x, b.z]);
    for (const p of C.sidePts || []) pts.push(['content point', p.x, p.z, 1]);
    for (const zl of (S && S.zips) || []) { pts.push(['zip tower', zl.a.x, zl.a.z, 1]); pts.push(['zip tower', zl.b.x, zl.b.z, 1]); if (zl.gated) F.push('zip line: crosses a locked gate'); }
    for (const p of (game && game.zones && game.zones.pads) || []) { pts.push(['bounce pad', p.x, p.z]); if (this.at(p.x, p.z) & R.GATE) F.push(`bounce pad: at a gate ${p.x.toFixed(0)},${p.z.toFixed(0)}`); }
    for (const d of W.districts || []) if (sdf(d.x, d.z) < 0.6) F.push(`district ${d.name}: centre is off the footprint`);
    for (const [n, x, z, own] of pts) { if (sdf(x, z) < 0.6) { F.push(`${n}: off the footprint at ${x.toFixed(0)},${z.toFixed(0)}`); continue; } let ob = own ? null : inOb(x, z); if (ob && ob.kind === 'vehicle' && Math.hypot(ob.x - x, ob.z - z) < 0.8) continue; /* a vehicle that is itself the machine (the gun truck) stands on its own point */ if (ob) F.push(`${n}: inside ${ob.kind || 'an object'} at ${x.toFixed(0)},${z.toFixed(0)}`); else if (!walk(x, z) && !(own && [0, 1, 2, 3, 4, 5, 6, 7].some((a) => walk(x + Math.cos(a * 0.785) * 3.4, z + Math.sin(a * 0.785) * 3.4)))) F.push(`${n}: cannot be walked to at ${x.toFixed(0)},${z.toFixed(0)}`); }
    // nothing large buried in something else, nothing off the footprint
    const big = obs.filter((o) => Math.min(o.hx, o.hz) > 1.6 && !o.gate && !o.trigger && !o.moving);
    for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) { const a = big[i], b = big[j]; if (Math.abs(a.x - b.x) < Math.min(a.hx, b.hx) && Math.abs(a.z - b.z) < Math.min(a.hz, b.hz) && !(Math.abs(a.x - b.x) < 0.4 && Math.abs(a.z - b.z) < 0.4) && !(a.wall && b.wall) && !a.boss && !b.boss) F.push(`overlap: ${a.kind || 'object'} and ${b.kind || 'object'} at ${a.x.toFixed(0)},${a.z.toFixed(0)}`); }
    for (const o of obs) if (!o.edge && !o.gate && !o.boundary && sdf(o.x, o.z) < -0.5) F.push(`off the footprint: ${o.kind || 'object'} at ${o.x.toFixed(0)},${o.z.toFixed(0)}`);
    if (inOb(this.spawn[0], this.spawn[1], 0.5)) F.push('drop point: something stands on it');
    // hostiles never arrive inside a building or behind a sealed wall
    if (W.spawnPoint) { let bad = 0; const from = [[this.spawn[0], this.spawn[1]], ...(W.districts || []).map((d) => [d.x, d.z])]; for (const [fx, fz] of from) for (let k = 0; k < 12; k++) { const p = W.spawnPoint(fx, fz); if (!p) continue; if ((this.at(p.x, p.z) & R.BIG) || sdf(p.x, p.z) < 0.6 || !walk(p.x, p.z)) bad++; } if (bad) F.push(`hostile arrivals: ${bad} of ${from.length * 12} sample points were inside a structure or cut off`); }
    // the world beyond stays beyond
    for (const q of (W.scenery && W.scenery.backBlocks) || []) if (sdf(q.x, q.z) > 0.6) { F.push(`backdrop: a block stands on the footprint at ${q.x.toFixed(0)},${q.z.toFixed(0)}`); break; }
    for (const ln of (game && game.level && game.level.destruct && game.level.destruct.cables) || []) { if (!ln || !ln.live || !ln.a || !ln.b) continue; for (let k = 1; k < 8; k++) { const x = ln.a.x + (ln.b.x - ln.a.x) * k / 8, z = ln.a.z + (ln.b.z - ln.a.z) * k / 8; if (this.at(x, z) & R.BIG) { F.push(`cable: strung through a structure at ${x.toFixed(0)},${z.toFixed(0)}`); break; } if (T && (this.at(x, z) & R.TRAM)) { F.push(`cable: hangs across the tram line at ${x.toFixed(0)},${z.toFixed(0)}`); break; } } }
    return F;
  }

  // ---------------------------------------------------------------- pictures
  // A top-down picture of the whole level: footprint, districts, routes, tram, reservations, objects and goals.
  topDown(game, size = 1024) {
    const W = this.W, h = this.half, k = size / (h * 2), cv = document.createElement('canvas'); cv.width = cv.height = size; const c = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d'));
    const X = (x) => (x + h) * k, Z = (z) => (z + h) * k, war = !!(W && W.horror);
    const img = c.createImageData(size, size), D = img.data, water = this.shape.edge === 'water';
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const x = i / k - h, z = j / k - h, s = this.sdf(x, z), o = (j * size + i) * 4; let r, g, b; if (s > 0.6) { r = 232; g = 222; b = 200; if (this.shape.corridor && this.shape.corridor(x, z, 0)) { r = 214; g = 204; b = 184; } } else if (water) { r = 96; g = 150; b = 190; } else { r = 120; g = 112; b = 104; } const m = this.at(x, z); if (s > 0.6) { if (m & R.ROUTE) { r -= 6; g += 8; b -= 20; } if (m & R.BIG) { r -= 30; g -= 30; b += 6; } if (m & R.OBJ) { r += 10; g -= 6; b -= 50; } if (m & R.GATE) { r += 14; g -= 50; b -= 50; } if (m & R.SPAWN) { r -= 50; g += 6; b -= 50; } if (m & R.TRAM) { r -= 60; g -= 60; b -= 60; } } D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255; }
    c.putImageData(img, 0, 0);
    c.font = `${Math.round(size / 70)}px monospace`; c.textAlign = 'center';
    for (const d of (W && W.districts) || []) { c.strokeStyle = 'rgba(60,60,160,0.5)'; c.lineWidth = 1; c.setLineDash([6, 5]); c.beginPath(); c.arc(X(d.x), Z(d.z), d.r * k, 0, 6.283); c.stroke(); c.setLineDash([]); c.fillStyle = '#226'; c.fillText(war ? d.nameWar || d.name : d.name, X(d.x), Z(d.z) - d.r * k * 0.6); }
    for (const r of this.routes) { c.strokeStyle = r.clear >= 3 ? '#1a8a2a' : r.clear >= 2 ? '#d88a1a' : '#d81a1a'; c.lineWidth = 2; c.beginPath(); r.pts.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.stroke(); }
    if (W) for (const o of W.obstacles) { if (!o.alive) continue; c.fillStyle = o.gate ? '#c22' : o.tramEnd ? '#222' : o.hp === undefined || o.hp >= 1e8 ? '#555' : o.kind === 'structure' ? '#77a' : '#a8743a'; c.fillRect(X(o.x - o.hx), Z(o.z - o.hz), o.hx * 2 * k, o.hz * 2 * k); }
    const S = game && game.structs;
    for (const q of (S && S.buildings) || []) { c.strokeStyle = '#1438c8'; c.lineWidth = 2; c.strokeRect(X(q.x - q.hx), Z(q.z - q.hz), q.hx * 2 * k, q.hz * 2 * k); c.fillStyle = '#1438c8'; for (const d of q.doors || []) c.fillRect(X(d.x) - 3, Z(d.z) - 3, 6, 6); }
    for (const d of (W && W.decks) || []) { if (d.dead) continue; c.strokeStyle = '#8a2ac8'; c.lineWidth = 2; c.strokeRect(X(d.x - d.hx), Z(d.z - d.hz), d.hx * 2 * k, d.hz * 2 * k); for (const r of d.ramps || []) { c.setLineDash([3, 3]); c.strokeRect(X(r.x - r.hx), Z(r.z - r.hz), r.hx * 2 * k, r.hz * 2 * k); c.setLineDash([]); } }
    for (const zl of (S && S.zips) || []) { c.strokeStyle = '#0aa'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(zl.a.x), Z(zl.a.z)); c.lineTo(X(zl.b.x), Z(zl.b.z)); c.stroke(); }
    if (this.tram) { const t = this.tram; c.strokeStyle = '#111'; c.lineWidth = 3.4 * k; c.beginPath(); c.moveTo(X(t.ax), Z(t.az)); c.lineTo(X(t.bx), Z(t.bz)); c.stroke(); c.strokeStyle = '#fc3'; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(t.ax), Z(t.az)); c.lineTo(X(t.bx), Z(t.bz)); c.stroke(); c.setLineDash([]); }
    const star = (x, z, col, lbl) => { c.fillStyle = col; c.beginPath(); c.arc(X(x), Z(z), 5, 0, 6.283); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 1; c.stroke(); if (lbl) { c.fillStyle = '#000'; c.fillText(lbl, X(x), Z(z) - 8); } };
    const O = (game && game.obj) || {}; for (const key in O) { const v = O[key]; const add = (q) => { if (!q || typeof q !== 'object') return; if (typeof q.x === 'number' && typeof q.z === 'number') star(q.x, q.z, '#fd2', key); else if (q.grp && q.grp.position) star(q.grp.position.x, q.grp.position.z, '#fd2', key); }; if (Array.isArray(v)) v.forEach(add); else add(v); }
    const C = (game && game.content) || {}; for (const m of C.machines || []) if (typeof m.x === 'number') star(m.x, m.z, '#f6a', 'M'); for (const p of C.sidePts || []) star(p.x, p.z, '#fa4', '*'); for (const b of C.bleeds || []) if (typeof b.x === 'number') star(b.x, b.z, '#c4f', 'B');
    star(this.spawn[0], this.spawn[1], '#2c4', 'drop');
    if (game && game.player) { c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.beginPath(); c.arc(X(game.player.x), Z(game.player.z), 4, 0, 6.283); c.fill(); c.stroke(); }
    return cv;
  }
}

// F8: the plan drawn over the game (routes coloured by their clear width, reserved zones, faults listed underneath).
let /** @type {any} */ panel = null, /** @type {any} */ timer = 0;
export function toggleOverlay(app) {
  if (panel) { clearInterval(timer); panel.remove(); panel = null; return false; }
  panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;right:8px;top:8px;z-index:99998;background:#111c;color:#fff;font:11px monospace;padding:6px;max-width:532px;max-height:96vh;overflow:auto;pointer-events:none';
  document.body.appendChild(panel);
  const draw = () => { const b = app.battle, P = b && b.world && b.world.plan; if (!P) { panel.textContent = 'no level'; return; } const cv = P.topDown(b, 520); const F = P.check(b); panel.innerHTML = ''; panel.appendChild(cv); const d = document.createElement('div'); d.innerHTML = `green/orange/red lines: routes by clear width - tinted ground: reserved (yellow goal, blue structure, red gate, dark tram)<br>${F.length ? F.length + ' faults:<br>' + F.slice(0, 14).join('<br>') : 'layout check: clean'}`; panel.appendChild(d); };
  draw(); timer = setInterval(draw, 1500); return true;
}
