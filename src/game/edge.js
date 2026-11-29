// @ts-check
// The level's edge at ground level: what the footprint ends in, out to about a dozen units beyond the play boundary.
// Water levels get a lowered water table with banks (quay, sea wall, beach, rocks, reeds); town levels sit below a retaining
// wall with the town on a terrace above it; cliff levels drop away into a chasm. The edge is drawn from a smooth contour of the
// footprint, so it is never a bare cut or a staircase of cells. Everything here is static and merged into the level's chunks.
import * as THREE from 'three';

const hash2 = (a, b) => ((Math.imul(a + 7919, 73856093) ^ Math.imul(b + 104729, 19349663)) >>> 0);

// Runs of unit cells for which pred(centre) holds, as [x0, x1, z0, z1].
export function cellQuads(half, pred, pad = 1) {
  const q = [], lo = -half - pad, hi = half + pad;
  for (let z = lo; z < hi; z++) { let run = null; for (let x = lo; x <= hi; x++) { const on = x < hi && pred(x + 0.5, z + 0.5); if (on && run === null) run = x; else if (!on && run !== null) { q.push([run, x, z, z + 1]); run = null; } } }
  return q;
}

// One flat mesh from [x0, x1, z0, z1] cells, with world-anchored uvs (the same mapping the old ground plane used).
export function uvQuadMesh(quads, y, mat, off, TU) {
  const n = quads.length, pos = new Float32Array(n * 18), nor = new Float32Array(n * 18), uv = new Float32Array(n * 12);
  let i = 0, u = 0;
  for (const [x0, x1, z0, z1] of quads) for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; nor[i + 1] = 1; i += 3; uv[u++] = (x + off) / TU; uv[u++] = (off - z) / TU; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.updateMatrix();
  return m;
}

// Marching squares over f = level. Returns chains of points { x, z, nx, nz } with (nx, nz) pointing out of the footprint.
export function contours(f, half, level = 0.25, step = 2, pad = 3) {
  const lo = -half - pad, n = Math.ceil((2 * (half + pad)) / step) + 1;
  const v = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[j * n + i] = f(lo + i * step, lo + j * step) - level;
  const pts = new Map(), adj = new Map();
  const pt = (key, i0, j0, i1, j1) => { if (!pts.has(key)) { const a = v[j0 * n + i0], b = v[j1 * n + i1], t = a / (a - b || 1e-6); pts.set(key, [lo + (i0 + (i1 - i0) * t) * step, lo + (j0 + (j1 - j0) * t) * step]); } return key; };
  const link = (a, b) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); };
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = v[j * n + i] > 0, b = v[j * n + i + 1] > 0, c = v[(j + 1) * n + i + 1] > 0, d = v[(j + 1) * n + i] > 0;
    const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
    if (code === 0 || code === 15) continue;
    const T = () => pt(i * 2 + j * 2 * 4096, i, j, i + 1, j), Rt = () => pt((i + 1) * 2 + 1 + j * 2 * 4096, i + 1, j, i + 1, j + 1), B = () => pt(i * 2 + (j + 1) * 2 * 4096, i, j + 1, i + 1, j + 1), L = () => pt(i * 2 + 1 + j * 2 * 4096, i, j, i, j + 1);
    switch (code) {
      case 1: case 14: link(T(), L()); break;
      case 2: case 13: link(T(), Rt()); break;
      case 4: case 11: link(Rt(), B()); break;
      case 8: case 7: link(L(), B()); break;
      case 3: case 12: link(L(), Rt()); break;
      case 6: case 9: link(T(), B()); break;
      case 5: link(T(), Rt()); link(L(), B()); break;
      default: link(T(), L()); link(Rt(), B());
    }
  }
  const used = new Set(), loops = [];
  const walk = (start) => {
    const chain = [start]; used.add(start); let cur = start;
    for (;;) { const nx = (adj.get(cur) || []).find((k) => !used.has(k)); if (nx === undefined) break; used.add(nx); chain.push(nx); cur = nx; }
    return chain;
  };
  for (const [k, a] of adj) if (!used.has(k) && a.length === 1) loops.push({ keys: walk(k), closed: false });
  for (const k of adj.keys()) if (!used.has(k)) loops.push({ keys: walk(k), closed: true });
  const out = [];
  for (const L of loops) {
    if (L.keys.length < 4) continue;
    const P = /** @type {any} */ (L.keys.map((k) => { const [x, z] = pts.get(k); let gx = f(x + 0.7, z) - f(x - 0.7, z), gz = f(x, z + 0.7) - f(x, z - 0.7); const gl = Math.hypot(gx, gz) || 1; return /** @type {any} */ ({ x, z, nx: -gx / gl, nz: -gz / gl }); }));
    // two passes of smoothing take the facets off without moving the line
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < P.length; i++) { const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length]; if (!L.closed && (i === 0 || i === P.length - 1)) continue; P[i].sx = (a.x + P[i].x * 2 + b.x) / 4; P[i].sz = (a.z + P[i].z * 2 + b.z) / 4; P[i].snx = a.nx + P[i].nx * 2 + b.nx; P[i].snz = a.nz + P[i].nz * 2 + b.nz; }
    for (const p of P) if (p.sx !== undefined) { p.x = p.sx; p.z = p.sz; const l = Math.hypot(p.snx, p.snz) || 1; p.nx = p.snx / l; p.nz = p.snz / l; }
    let len = 0; P[0].s = 0; for (let i = 1; i < P.length; i++) { len += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); P[i].s = len; }
    P.closed = L.closed; P.len = len; out.push(P);
  }
  return out;
}

// Quads gathered into one geometry and handed to a Builder (so they pick up its colours, patterns and chunking).
export class Strip {
  constructor(eb) { this.eb = eb; this.pos = []; this.nor = []; this.n = 0; }
  // corners in order round the quad; (hx, hy, hz) is roughly where the face should look
  quad(a, b, c, d, hx, hy, hz) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const flip = nx * hx + ny * hy + nz * hz < 0; if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    const order = flip ? [a, d, c, a, c, b] : [a, b, c, a, c, d];
    for (const p of order) { this.pos.push(p[0], p[1], p[2]); this.nor.push(nx, ny, nz); }
    this.n++;
  }
  flush(color, glow = 0) { // glow > 0: unlit at that brightness (a wall that faces away from the sun would otherwise be one flat shade, striped with shadow acne)
    if (!this.n) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    const e = this.eb, ox = e.ox, oy = e.oy, oz = e.oz, oyaw = e.oyaw; e.at(0, 0, 0, 0);
    e._push(g, color, glow, 0, 0, 0, 0, 0, 0);
    e.at(ox, oy, oz, oyaw);
    this.pos = []; this.nor = []; this.n = 0;
  }
}

// Bank kinds by level: [quay, sea wall, beach, rocks, reeds] weights.
const BANKS = { islands: [6, 1, 1, 1, 1], pier: [6, 2, 0, 1, 1], lake: [1, 0, 4, 2, 4], ringroad: [3, 5, 0, 1, 1], crescent: [1, 1, 5, 3, 2] };

// Does something standing at (x, z) and reaching up to `top` stand in front of floor, seen from the game's fixed camera?
// The camera looks down along (-0.612, -0.5, -0.612): a point at height h hides the ground 1.2247 h back along -x and -z.
export const SIGHT = 0.612 / 0.5;
export function hidesFloor(sdf, x, z, top, from = 1.2, pad = 0.6) { for (let h = from; h <= top + 0.01; h += 0.5) if (sdf(x - SIGHT * h, z - SIGHT * h) > pad) return true; return false; }

export function buildEdge(o) {
  const { scene, eb, P, horror, sdf, sdL, half, EDGE, WL, rimWater, mkWater, kind, seed, toon, TU, bg, BR } = o;
  const out = { TH: 0, off: 1.3, gateways: /** @type {any[]} */ ([]), barriers: 0, loops: 0, kind: EDGE };
  const stone = horror ? P.metalD : P.stoneD, stoneL = horror ? P.stoneD : P.stone, wood = horror ? P.metalD : 0x9a6a42, woodD = horror ? 0x1a1c22 : 0x6f4a2c;
  const sand = horror ? 0x2a2c26 : 0xe8d6a0, sandW = horror ? 0x1c2420 : 0xcdb884, rock = horror ? 0x1a1c24 : 0x9aa4ae, reed = horror ? 0x2c3a30 : 0x6fa84a;
  const nearSpan = (x, z, pad) => BR && BR.near(x, z, pad);

  if (EDGE === 'water') {
    // ---- the water itself (levels whose arena sits in open water already have the big sheet) ----
    if (!rimWater) {
      const m = uvQuadMesh([[-half - 1.3, half + 1.3, -half - 1.3, half + 1.3]], WL, mkWater(), 0, 1); scene.add(m);
      // the basin wall where the water meets the ground beyond the square
      for (const s of [1, -1]) { eb.box(stone, 2 * (half + 1.9), -WL + 1.1, 0.9, 0, WL / 2 - 0.5, s * (half + 1.55)); eb.box(stone, 0.9, -WL + 1.1, 2 * (half + 1.9), s * (half + 1.55), WL / 2 - 0.5, 0); eb.box(stoneL, 2 * (half + 2.1), 0.14, 1.3, 0, 0.0, s * (half + 1.55)); eb.box(stoneL, 1.3, 0.14, 2 * (half + 2.1), s * (half + 1.55), 0.0, 0); }
    }
    const loops = contours(sdL, half, 0.25, 2); out.loops = loops.length;
    const W8 = BANKS[kind] || BANKS.islands, WS = W8.reduce((a, b) => a + b, 0);
    const top = new Strip(eb), wall = new Strip(eb), beach = new Strip(eb), wet = new Strip(eb);
    let li = 0;
    for (const L of loops) {
      li++;
      const N = L.length, segs = L.closed ? N : N - 1;
      // one jetty or flight of steps per piece of land, on a quay stretch away from the bridges
      let jetty = -1; if (L.len > 50) for (let k = 0; k < N && jetty < 0; k++) { const i = (hash2(li, seed + k) % N); const p = L[i]; if (!nearSpan(p.x, p.z, 9) && Math.max(Math.abs(p.x), Math.abs(p.z)) < half - 6 && sdL(p.x + p.nx * 7, p.z + p.nz * 7) < -5) jetty = i; }
      const typeAt = (i) => { const p = L[i]; if (nearSpan(p.x, p.z, 7) || (jetty >= 0 && Math.abs(i - jetty) < 5)) return 0; let r = hash2(Math.floor(p.s / 34) + li * 31, seed) % WS; for (let t = 0; t < 5; t++) { if (r < W8[t]) return t; r -= W8[t]; } return 0; };
      for (let i = 0; i < segs; i++) {
        const a = L[i], b = L[(i + 1) % N], ty = typeAt(i), tyb = typeAt((i + 1) % N), hsh = hash2(i * 13 + li * 977, seed);
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, nx = a.nx + b.nx, nz = a.nz + b.nz, nl = Math.hypot(nx, nz) || 1, ux = nx / nl, uz = nz / nl, yaw = Math.atan2(ux, uz), sl = Math.hypot(b.x - a.x, b.z - a.z);
        // coping: a paved lip that covers the stepped edge of the floor
        const lip = ty === 2 ? 0.0 : 0.25, inn = 2.0;
        top.quad([a.x - a.nx * inn, 0.045, a.z - a.nz * inn], [b.x - b.nx * inn, 0.045, b.z - b.nz * inn], [b.x + b.nx * lip, 0.045, b.z + b.nz * lip], [a.x + a.nx * lip, 0.045, a.z + a.nz * lip], 0, 1, 0);
        if (ty === 2 || tyb === 2) { // beach: sand running down under the water
          const ra = ty === 2 ? 5.2 : 0.6, rb = tyb === 2 ? 5.2 : 0.6;
          beach.quad([a.x, 0.045, a.z], [b.x, 0.045, b.z], [b.x + b.nx * rb, WL - 0.45, b.z + b.nz * rb], [a.x + a.nx * ra, WL - 0.45, a.z + a.nz * ra], ux, 0.6, uz);
          if (ty === 2 && hsh % 5 === 0) { eb.at(mx + ux * 1.6, -0.5, mz + uz * 1.6, yaw + (hsh % 7)); if (horror) { eb.box(P.metalD, 0.14, 0.9, 0.14, 0, 0.3, 0, 0.3, 0, 0.2); eb.box(P.metalD, 1.6, 0.06, 0.06, 0, 0.6, 0); } else { eb.cyl(0xfaf3e4, 0.06, 0.06, 1.7, 5, 0, 0.9, 0); eb.cone([P.cloth1, P.cloth3, P.food3][hsh % 3], 1.0, 0.5, 8, 0, 1.9, 0); } }
        } else { // a wall down into the water
          const bat = ty === 1 ? 0.12 : 0.34, yb = WL - 0.7;
          wall.quad([a.x + a.nx * lip, 0.045, a.z + a.nz * lip], [b.x + b.nx * lip, 0.045, b.z + b.nz * lip], [b.x + b.nx * (lip + bat), yb, b.z + b.nz * (lip + bat)], [a.x + a.nx * (lip + bat), yb, a.z + a.nz * (lip + bat)], ux, 0.1, uz);
          // the tide line: a dark wet band just above the water
          wet.quad([a.x + a.nx * (lip + bat * 0.62 + 0.03), WL + 0.55, a.z + a.nz * (lip + bat * 0.62 + 0.03)], [b.x + b.nx * (lip + bat * 0.62 + 0.03), WL + 0.55, b.z + b.nz * (lip + bat * 0.62 + 0.03)], [b.x + b.nx * (lip + bat + 0.03), yb, b.z + b.nz * (lip + bat + 0.03)], [a.x + a.nx * (lip + bat + 0.03), yb, a.z + a.nz * (lip + bat + 0.03)], ux, 0.1, uz);
        }
        // ---- what stands on or against each kind of bank ----
        eb.at(mx, 0, mz, yaw);
        if (ty === 0) { // quay: bollards, mooring rings, ladders, fenders
          if (hsh % 5 === 0) { eb.cyl(horror ? P.accent : 0x3a3f4a, 0.2, 0.26, 0.5, 6, 0, 0.3, -0.5); eb.cyl(horror ? P.accent : 0x3a3f4a, 0.3, 0.22, 0.12, 6, 0, 0.6, -0.5); }
          else if (hsh % 5 === 1) { eb.box(0x2a2a30, 0.34, 0.34, 0.08, 0, -0.5, 0.52); eb.box(stoneL, 0.14, 0.14, 0.2, 0, -0.3, 0.45); }
          else if (hsh % 17 === 2) { for (const s of [-0.3, 0.3]) eb.box(horror ? P.accent : 0x8a8f9a, 0.07, -WL + 0.5, 0.07, s, WL / 2 + 0.1, 0.5); for (let k = 0; k < 5; k++) eb.box(horror ? P.accent : 0x8a8f9a, 0.6, 0.06, 0.07, 0, -0.15 - k * 0.36, 0.5); }
          else if (hsh % 11 === 3) eb.cyl(0x1c1c22, 0.36, 0.36, 0.22, 8, 0, -0.75, 0.5, Math.PI / 2, 0, 0);
        } else if (ty === 1) { // sea wall: a parapet and lamps
          eb.box(stoneL, sl + 0.1, 0.75, 0.5, 0, 0.42, 0.0); eb.box(stone, sl + 0.14, 0.12, 0.66, 0, 0.84, 0.0);
          if (hsh % 6 === 0 && !hidesFloor(sdf, mx, mz, 3.3)) { eb.box(horror ? P.metalD : 0x3a3f4a, 0.12, 2.2, 0.12, 0, 1.9, 0); if (horror) eb.gbox(P.glow, 2.2, 0.26, 0.2, 0.26, 0, 3.05, 0); else eb.gball(0xffe6a0, 1.5, 0.22, 0, 0, 3.1, 0); }
          out.barriers++;
        } else if (ty === 3) { // rocks tumbled at the waterline
          for (let k = 0; k < 2; k++) { const h2 = hash2(hsh, k); eb.box(rock, 0.9 + (h2 % 5) * 0.25, 0.8 + (h2 % 4) * 0.3, 0.9 + (h2 % 3) * 0.3, (k - 0.5) * 1.1, WL + 0.2 + (h2 % 3) * 0.15, 1.0 + (h2 % 4) * 0.45, (h2 % 5) * 0.2, (h2 % 6) * 0.5, (h2 % 4) * 0.2); }
          if (hsh % 3 === 0) eb.box(rock, 0.8, 0.6, 0.8, 0.2, 0.2, -0.3, 0.2, hsh % 6, 0.1);
        } else if (ty === 4) { // reeds (market) or rusted rebar (war) standing in the shallows
          for (let k = 0; k < 4; k++) { const h2 = hash2(hsh, k + 5); eb.box(reed, 0.07, 1.5 + (h2 % 5) * 0.2, 0.07, ((h2 % 9) - 4) * 0.22, WL + 0.6, 0.8 + (h2 % 7) * 0.22, ((h2 % 5) - 2) * 0.05, 0, ((h2 % 3) - 1) * 0.06); if (!horror && h2 % 3 === 0) eb.box(0x6a4a2a, 0.11, 0.3, 0.11, ((h2 % 9) - 4) * 0.22, WL + 1.5 + (h2 % 5) * 0.1, 0.8 + (h2 % 7) * 0.22); }
        }
        if (ty !== 1 && hsh % 4 === 0) { // a low kerb with a post now and then: the barrier that turns you back
          eb.box(stoneL, sl * 0.9, 0.2, 0.34, 0, 0.14, 0.0); out.barriers++;
        }
      }
      top.flush(horror ? P.stoneD : (kind === 'lake' || kind === 'crescent' ? P.stone : 0xb89a78)); wall.flush(stone); beach.flush(sand); wet.flush(horror ? 0x0c1412 : 0x4a4f52);
      // ---- the jetty: steps down, a float, and something tied up to it ----
      if (jetty >= 0) {
        const p = L[jetty], yaw = Math.atan2(p.nx, p.nz);
        eb.at(p.x, 0, p.z, yaw);
        for (let k = 0; k < 4; k++) eb.box(wood, 2.4, 0.16, 0.8, 0, -0.1 - k * 0.36, 0.7 + k * 0.72);
        for (const s of [-1.3, 1.3]) for (const z of [0.9, 2.9, 5.6]) eb.box(woodD, 0.2, -WL + 1.2, 0.2, s * (z > 4 ? 1.25 : 1), WL / 2 + 0.2, z);
        eb.box(wood, 3.2, 0.2, 3.4, 0, WL + 0.42, 5.2); eb.box(woodD, 3.3, 0.3, 0.3, 0, WL + 0.2, 3.6); eb.box(woodD, 3.3, 0.3, 0.3, 0, WL + 0.2, 6.8);
        if (horror) { eb.box(P.accent, 0.5, 0.7, 0.5, 1.1, WL + 0.9, 6.2); eb.gbox(P.glow, 2, 0.2, 0.12, 0.2, 1.1, WL + 1.34, 6.2); }
        else { eb.box(P.cloth1, 1.0, 0.36, 2.3, 2.5, WL + 0.14, 5.3, 0, 0.12, 0); eb.box(0xfaf3e4, 0.84, 0.1, 2.0, 2.5, WL + 0.32, 5.3, 0, 0.12, 0); eb.box(woodD, 0.08, 0.08, 1.2, 1.9, WL + 0.4, 5.4, 0, 0.9, 0); }
        out.gateways.push({ x: p.x + p.nx * 2, z: p.z + p.nz * 2, nx: p.nx, nz: p.nz, kind: 'dock' });
      }
    }
    eb.at(0, 0, 0, 0);
  } else if (EDGE === 'cliff') {
    // ---- a drop: the floor ends at a lip and the rock falls away ----
    const D = -9, loops = contours(sdL, half, 0.25, 2); out.loops = loops.length; out.off = -0.7;
    const top = new Strip(eb), face = new Strip(eb), ledge = new Strip(eb);
    const dark = new THREE.Color(bg).multiplyScalar(horror ? 0.55 : 0.72);
    const fm = uvQuadMesh([[-half - 1.3, half + 1.3, -half - 1.3, half + 1.3]], D, new THREE.MeshLambertMaterial({ color: dark, emissive: dark, emissiveIntensity: 0.5 }), 0, 1); scene.add(fm);
    for (const s of [1, -1]) { eb.box(rock, 2 * (half + 2), -D + 1, 1.2, 0, D / 2 - 0.5, s * (half + 1.8)); eb.box(rock, 1.2, -D + 1, 2 * (half + 2), s * (half + 1.8), D / 2 - 0.5, 0); }
    let li = 0;
    for (const L of loops) {
      li++; const N = L.length, segs = L.closed ? N : N - 1;
      for (let i = 0; i < segs; i++) {
        const a = L[i], b = L[(i + 1) % N], hsh = hash2(i * 7 + li * 131, seed), ux = (a.nx + b.nx) / 2, uz = (a.nz + b.nz) / 2;
        top.quad([a.x - a.nx * 2, 0.045, a.z - a.nz * 2], [b.x - b.nx * 2, 0.045, b.z - b.nz * 2], [b.x + b.nx * 0.3, 0.045, b.z + b.nz * 0.3], [a.x + a.nx * 0.3, 0.045, a.z + a.nz * 0.3], 0, 1, 0);
        const j0 = 0.3, j1 = 1.4 + (hsh % 5) * 0.3, j2 = 2.2 + (hsh % 7) * 0.3, y1 = -2.6 - (hsh % 4) * 0.5;
        face.quad([a.x + a.nx * j0, 0.045, a.z + a.nz * j0], [b.x + b.nx * j0, 0.045, b.z + b.nz * j0], [b.x + b.nx * j1, y1, b.z + b.nz * j1], [a.x + a.nx * j1, y1, a.z + a.nz * j1], ux, 0.3, uz);
        ledge.quad([a.x + a.nx * j1, y1, a.z + a.nz * j1], [b.x + b.nx * j1, y1, b.z + b.nz * j1], [b.x + b.nx * j2, D, b.z + b.nz * j2], [a.x + a.nx * j2, D, a.z + a.nz * j2], ux, 0.2, uz);
        if (hsh % 9 === 0) out.barriers++;
      }
      top.flush(stoneL); face.flush(rock); ledge.flush(horror ? 0x101218 : 0x7a8692);
    }
  } else {
    // ---- town: the level sits a step below the streets around it, behind a retaining wall ----
    const TH = 0.85; out.TH = TH; out.off = 2.5;
    const loops = contours(sdf, half, 0.25, 2); out.loops = loops.length;
    const face = new Strip(eb), cap = new Strip(eb);
    const sheetCol = o.indoor ? (horror ? 0x101217 : 0x3b2e2a) : horror ? 0x2c2f3a : 0xa8927a; // war: a readable dark slate, not black (it fills the camera-side third of the view); indoors: the dark beyond the kitchen's walls
    const sm = uvQuadMesh(cellQuads(half, (x, z) => sdf(x, z) < -0.9).concat([[-170, 170, -170, -half - 1], [-170, 170, half + 1, 170], [-170, -half - 1, -half - 1, half + 1], [half + 1, 170, -half - 1, half + 1]]), TH, toon ? toon({ vertexColors: false, color: sheetCol }) : new THREE.MeshLambertMaterial({ color: sheetCol }), 0, 1);
    sm.receiveShadow = true; scene.add(sm);
    let li = 0;
    for (const L of loops) {
      li++; const N = L.length, segs = L.closed ? N : N - 1;
      for (let i = 0; i < segs; i++) {
        const a = L[i], b = L[(i + 1) % N], hsh = hash2(i * 11 + li * 313, seed), ux = (a.nx + b.nx) / 2, uz = (a.nz + b.nz) / 2;
        face.quad([a.x, 0, a.z], [b.x, 0, b.z], [b.x + b.nx * 0.12, TH + 0.06, b.z + b.nz * 0.12], [a.x + a.nx * 0.12, TH + 0.06, a.z + a.nz * 0.12], -ux, 0.1, -uz);
        cap.quad([a.x + a.nx * 0.12, TH + 0.06, a.z + a.nz * 0.12], [b.x + b.nx * 0.12, TH + 0.06, b.z + b.nz * 0.12], [b.x + b.nx * 2.3, TH + 0.06, b.z + b.nz * 2.3], [a.x + a.nx * 2.3, TH + 0.06, a.z + a.nz * 2.3], 0, 1, 0);
        if (hsh % 6 === 0) { const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; eb.at(mx + ux * 0.5, TH, mz + uz * 0.5, Math.atan2(ux, uz)); eb.box(horror ? P.metalD : 0x3a3f4a, 0.12, 1.0, 0.12, 0, 0.5, 0); eb.box(horror ? P.accent : 0x3a3f4a, 2.0, 0.07, 0.07, 0, 0.92, 0); eb.box(horror ? P.metalD : 0x3a3f4a, 2.0, 0.05, 0.05, 0, 0.5, 0); out.barriers++; }
      }
      face.flush(stone); cap.flush(stoneL);
    }
    eb.at(0, 0, 0, 0);
  }
  return out;
}

// Gateways: places on the border where roads, rails and reinforcements come through. Returns [{ x, z, nx, nz, kind }].
export function buildGateways(o, ED) {
  const { eb, P, horror, sdf, half, EDGE, WL, seed, tramLine } = o;
  const G = ED.gateways, TH = ED.TH;
  const stone = horror ? P.metalD : P.stoneD, dark = horror ? 0x050607 : 0x2a2420, trim = horror ? P.accent : P.cloth1;
  // walk outward from the middle in eight directions to where the footprint ends
  for (let k = 0; k < 8; k++) {
    // On a town edge the gate is 8 wide and square to the wall: in the crease between two lobes of the footprint, or where the wall
    // curves hard, a post (or the road beyond) would stand inside the level. A bearing a little to either side is tried, else no gate here.
    let x = 0, z = 0, nx = 0, nz = 0, found = false;
    for (const da of EDGE !== 'water' ? [0, 0.14, -0.14, 0.28, -0.28] : [0]) {
      const a = (k / 8) * Math.PI * 2 + (seed % 5) * 0.13 + da, dx = Math.sin(a), dz = Math.cos(a);
      let t = 6, last = -1; for (; t < half * 1.5; t += 1) { if (sdf(dx * t, dz * t) > 0.6) last = t; }
      if (last < 20) continue;
      x = dx * (last + 0.6); z = dz * (last + 0.6);
      const gx = sdf(x + 0.8, z) - sdf(x - 0.8, z), gz = sdf(x, z + 0.8) - sdf(x, z - 0.8), gl = Math.hypot(gx, gz) || 1; nx = -gx / gl; nz = -gz / gl;
      if (EDGE === 'town' && [-4.2, -2.1, 0, 2.1, 4.2].some((l) => [0.6, 2, 4].some((d) => sdf(x - nz * l + nx * d, z + nx * l + nz * d) > 0.8))) continue;
      // a cliff tunnel mouth is rock 17 wide: where the lip turns inward (the bowl is lumpy, with bays) its ends would stand on the floor
      if (EDGE === 'cliff' && [-8.6, -5.5, 5.5, 8.6].some((l) => [-1, 1, 3].some((d) => sdf(x - nz * l + nx * d, z + nx * l + nz * d) > 2.4))) continue;
      found = true; break;
    }
    if (!found) continue;
    if (G.some((g) => Math.hypot(g.x - x, g.z - z) < 30)) continue;
    if (tramLine && (Math.hypot(tramLine.ax - x, tramLine.az - z) < 14 || Math.hypot(tramLine.bx - x, tramLine.bz - z) < 14)) continue;
    const yaw = Math.atan2(nx, nz), kind = EDGE === 'water' ? 'dock' : EDGE === 'cliff' ? 'tunnel' : (k % 2 ? 'bay' : 'gate');
    if (EDGE === 'water') {
      if (k % 2) continue; // docks come from the jetties; add a slipway on every other bearing
      eb.at(x, 0, z, yaw);
      eb.box(horror ? P.metalD : 0x9a6a42, 5.0, 0.22, 7.0, 0, -0.06, 3.2); for (const s of [-2.3, 2.3]) for (const zz of [0.8, 3.4, 6.2]) eb.box(horror ? 0x1a1c22 : 0x6f4a2c, 0.3, -WL + 1.3, 0.3, s, WL / 2 + 0.1, zz);
      eb.box(stone, 0.3, 1.1, 0.3, -2.3, 0.6, 6.4); eb.box(stone, 0.3, 1.1, 0.3, 2.3, 0.6, 6.4); eb.box(trim, 4.6, 0.1, 0.1, 0, 1.0, 6.4);
      if (horror) eb.gbox(P.glow, 2.2, 0.2, 0.2, 0.2, 2.3, 1.3, 6.4); else eb.gball(0xffe6a0, 1.4, 0.2, 0, 2.3, 1.35, 6.4);
    } else if (EDGE === 'cliff' && [-8.6, -5, 0, 5, 8.6].some((l) => hidesFloor(sdf, x - nz * l, z + nx * l, 5.4, 1.2, l ? 0.2 : 0.6))) { // (tested across the whole 17 of rock, not at the middle only: beside a bay of a lumpy bowl one end can stand in front of floor)
      // on the camera's side a tunnel mouth would stand in front of the floor: here the way in is a cutting that climbs up over the lip
      eb.at(x, 0, z, yaw);
      eb.box(horror ? 0x1c1d22 : 0x8a7a68, 5.0, 0.3, 9.0, 0, -1.6, 4.2, 0.36, 0, 0); for (const s of [-2.9, 2.9]) { eb.box(horror ? 0x1a1c24 : 0x9aa4ae, 0.9, 1.3, 2.4, s, 0.3, 0.6, 0, s * 0.2, 0); eb.box(stone, 0.4, 1.2, 0.4, s, 0.6, -0.6); if (horror) eb.gbox(P.glow, 2.2, 0.22, 0.22, 0.22, s, 1.3, -0.6); else eb.gball(0xffe6a0, 1.4, 0.2, 0, s, 1.35, -0.6); }
      for (let i = 0; i < 4; i++) eb.box(i % 2 ? 0xf2c14e : 0x2a2a30, 1.1, 0.16, 0.16, -1.65 + i * 1.1, 0.12, 0.2);
    } else if (EDGE === 'cliff') {
      eb.at(x, 0, z, yaw); // (it stood 1.4 further in, and its rock reached 4 units in over the play floor)
      eb.box(horror ? 0x1a1c24 : 0x9aa4ae, 9, 5.2, 4.5, 0, 2.2, 1.0, 0, 0, 0.04); eb.box(horror ? 0x14161c : 0x86929c, 6, 3.2, 3.6, 5.6, 1.4, 1.4, 0, 0.3, -0.06); eb.box(horror ? 0x14161c : 0x86929c, 5, 2.6, 3.4, -5.4, 1.1, 1.3, 0, -0.2, 0.05);
      eb.box(dark, 4.2, 3.4, 0.5, 0, 1.7, -1.3); eb.box(stone, 5.0, 0.5, 0.9, 0, 3.6, -1.4); for (const s of [-2.4, 2.4]) eb.box(stone, 0.6, 3.6, 0.9, s, 1.8, -1.4);
      if (horror) eb.gbox(P.glow, 2.2, 3.0, 0.14, 0.1, 0, 3.2, -1.9); else eb.box(trim, 3.6, 0.5, 0.1, 0, 3.0, -1.9);
    } else {
      eb.at(x, 0, z, yaw);
      // a doorway through the retaining wall, with a road running on beyond it
      const camSide = hidesFloor(sdf, x, z, 5.4); // facing the camera an arch would stand in front of the floor: a ramp up between two low gateposts instead
      if (camSide) {
        eb.box(horror ? 0x1c1d22 : 0x8a7a68, 6.0, 0.12, 4.2, 0, TH * 0.5, 1.6, -0.2, 0, 0);
        for (const s of [-3.4, 3.4]) { eb.box(stone, 1.0, 1.1, 1.2, s, 0.55, 0.9); eb.box(trim, 1.14, 0.14, 1.34, s, 1.16, 0.9); if (horror) eb.gbox(P.glow, 2.2, 0.22, 0.22, 0.22, s, 1.36, 0.9); else eb.gball(0xffe6a0, 1.4, 0.22, 0, s, 1.38, 0.9); }
        for (let i = 0; i < 5; i++) eb.box(i % 2 ? 0xf2c14e : 0x2a2a30, 1.2, 0.14, 0.14, -2.4 + i * 1.2, 0.1, -0.2);
      } else {
      eb.box(dark, 6.0, 3.3, 0.6, 0, 1.65, 0.5); for (const s of [-3.4, 3.4]) eb.box(stone, 1.0, 4.2, 1.6, s, 2.1, 0.6); eb.box(stone, 8.0, 0.9, 1.7, 0, 4.2, 0.6);
      }
      if (camSide) { /* low gate: nothing overhead */ } else
      if (kind === 'bay') { for (let i = 0; i < 5; i++) eb.box(i % 2 ? 0xf2c14e : 0x2a2a30, 1.2, 0.3, 0.1, -2.4 + i * 1.2, 3.5, -0.3); eb.box(horror ? P.metalD : 0x8a8f9a, 5.8, 1.5, 0.12, 0, 2.5, 0.15); }
      else { eb.box(trim, 5.2, 0.6, 0.12, 0, 3.6, -0.3); for (const s of [-3.4, 3.4]) { if (horror) eb.gbox(P.glow, 2.2, 0.3, 0.3, 0.3, s, 4.9, 0.2); else eb.gball(0xffe6a0, 1.4, 0.32, 0, s, 4.95, 0.2); } }
      // the road beyond runs on the terrace, in lengths: on a winding footprint a straight 46 would come back in over the play floor
      // 0.85 up (it did, 13 and 18 units in on the kitchens), so it stops at the first length that is not wholly outside
      { const px = -nz, pz = nx, outAt = (d) => [-3, 0, 3].every((l) => sdf(x + nx * d + px * l, z + nz * d + pz * l) < 0.3); let far = 1.5;
        for (let i = 0; i < 9; i++) { const d0 = 1.5 + i * 5, d1 = d0 + 5; if (!(i === 0 ? outAt(d1) && outAt((d0 + d1) / 2) : outAt(d0 + 1.7) && outAt(d0 + 3.4) && outAt(d1))) break; far = d1; eb.box(horror ? 0x1c1d22 : 0x8a7a68, 6.0, 0.06, 5.02, 0, TH + 0.05, d0 + 2.5); }
        for (let i = 0; i < 9; i++) if (3.5 + i * 5 + 1.1 < far) eb.box(horror ? P.accent : 0xfaf3e4, 0.24, 0.02, 2.2, 0, TH + 0.09, 3.5 + i * 5); }
      eb.box(horror ? 0x1c1d22 : 0x8a7a68, 6.0, 0.05, 3.2, 0, 0.03, -1.2);
    }
    G.push({ x: x - nx * 2.5, z: z - nz * 2.5, nx, nz, kind });
  }
  // the tram line carries on past both ends: rails to the vanishing point, and a trestle wherever it runs over a drop
  if (tramLine) {
    const T = tramLine, yawT = Math.atan2(T.dx, T.dz), yB = EDGE === 'town' ? TH : 0;
    for (const [ex, ez, s] of [[T.ax, T.az, -1], [T.bx, T.bz, 1]]) {
      eb.at(ex + T.dx * s * 26, 0, ez + T.dz * s * 26, yawT);
      if (EDGE === 'town') {
        // on the terrace the line beyond is laid a sleeper at a time and only outside the footprint: a line that ends at a shed in the
        // middle of the level used to carry on at terrace height straight over the play floor
        let laid = false;
        for (let i = -10; i <= 10; i++) { const d = s * (26 + i * 2.1) /* the point tested is the point the sleeper is laid at (the first end's were mirrored) */, wx = ex + T.dx * d, wz = ez + T.dz * d; const out = [-1.3, 0, 1.3].every((l) => sdf(wx + T.dz * l, wz - T.dx * l) < 0.3 && sdf(wx + T.dz * l + T.dx * s * 1.1, wz - T.dx * l + T.dz * s * 1.1) < 0.3); if (!out) { if (laid || i > -7) break; continue; } laid = true; eb.box(horror ? 0x1a1c22 : 0x6f4a2c, 2.2, 0.08, 0.34, 0, yB + 0.04, i * 2.1 * s); for (const r of [-0.75, 0.75]) eb.box(horror ? P.metalD : 0x6a6f7a, 0.12, 0.1, 2.12, r, yB + 0.1, i * 2.1 * s); }
      } else {
      for (const r of [-0.75, 0.75]) eb.box(horror ? P.metalD : 0x6a6f7a, 0.12, 0.1, 44, r, yB + 0.1, 0);
      for (let i = -10; i <= 10; i++) eb.box(horror ? 0x1a1c22 : 0x6f4a2c, 2.2, 0.08, 0.34, 0, yB + 0.04, i * 2.1);
      }
      if (EDGE !== 'town') for (let i = -5; i <= 5; i++) { const px = ex + T.dx * s * (26 + i * 4.2), pz = ez + T.dz * s * (26 + i * 4.2); if (sdf(px, pz) < -1) for (const r of [-0.9, 0.9]) eb.box(horror ? P.metalD : 0x6f4a2c, 0.3, 8.0, 0.3, r, -4.0, i * 4.2); }
      G.push({ x: ex, z: ez, nx: T.dx * s, nz: T.dz * s, kind: 'rail' });
    }
    if (EDGE !== 'town') for (let u = 2; u < T.len - 2; u += 4) { const px = T.ax + T.dx * u, pz = T.az + T.dz * u; if (o.sdL(px, pz) > -0.4) continue; eb.at(px, 0, pz, yawT); for (const r of [-1.2, 1.2]) eb.box(horror ? P.metalD : 0x6f4a2c, 0.34, 8.0, 0.34, r, -4.05, 0); eb.box(horror ? P.metalD : 0x6f4a2c, 3.0, 0.22, 0.4, 0, -0.16, 0); eb.box(horror ? 0x1a1c22 : 0x8a5a36, 3.2, 0.12, 4.0, 0, -0.02, 0); }
  }
  eb.at(0, 0, 0, 0);
  return G;
}
