// @ts-check
// What the level sits inside: a row of large buildings behind the edge band, a taller row behind that, far slabs and a
// horizon, with the little life that makes them a place (windows that switch, wires that pulse, a wheel that turns).
//
// The camera is fixed (yaw 45 deg, 30 deg above the ground), which decides most of this:
//   * only the +x and +z faces of anything are ever seen, so windows and dressing go on those two faces only;
//   * a wall at height y hides the ground y / tan(30) further from the camera, so every lot is capped at the height
//     whose shadow-of-sight stays outside the play area: buildings on the camera side come out low (their roofs show),
//     those on the far side rise out of frame, and nothing here can stand between the camera and the player;
//   * everything is static and merged per 80-unit chunk: a chunk is four scene nodes, and nothing casts a shadow.
// Per-level looks are data in data/borders.js. Switch: world.lookFlags.skyline = false.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder, SHARED_TOON, SHARED_GLOW } from '../gfx/build.js';
import { borderFor } from '../data/borders.js';

export const SKY = { on: true, gap: 8, waterGap: 38, bayHp: 260, rubbleHp: 320, maxA: 76, maxB: 72, maxC: 44, live: 900 };
const CX = Math.SQRT1_2, CZ = Math.SQRT1_2, TAN = Math.tan(Math.PI / 6), ST = 2.7, CH = 80;
const hash = (a, b) => ((Math.imul(Math.floor(a) + 9000, 73856093) ^ Math.imul(Math.floor(b) + 9000, 19349663)) >>> 0) / 4294967296;
const _a = new THREE.Color(), _b = new THREE.Color();
const mixHex = (a, b, k) => _a.set(a).lerp(_b.set(b), k).getHex();
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const RING = [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
const FEAT_H = { tower: 44, chimney: 30, crane: 28, silo: 16, watertower: 15, billboard: 20, gasometer: 13, spire: 30, dome: 20, clock: 26, ferris: 26, lighthouse: 24, tent: 10, mast: 42, monolith: 58 };

export function buildSkyline(scene, W, C, X) {
  const { seed, horror, sdf, half, P } = C, { S, night, isWater, add, keep, far, layer1, blob } = X;
  const T = borderFor(seed), ti = horror ? 1 : 0, fog = S.fog, GAP = isWater ? SKY.waterGap : SKY.gap, R = half + 96;
  const near = add(new THREE.Group());
  const litK = horror ? 2.1 : 1.25 + night * 0.7, litShare = horror ? 0.36 : 0.1 + night * 0.5;
  const winLit = horror ? [S.accent, 0xff3a2a, 0xffb02a, 0xff78dc] : [0xffe8a0, 0xfff4d0, 0xffd890, 0xbfe8ff];
  const glass = horror ? [0x0a0c12, 0x10131a] : night > 0.5 ? [0x2a3a52, 0x34465e] : [0x7fa8c8, 0x9cc4dc, 0x6a94b8];
  const TL = W.tramLine, lots = [], gates = [], chunks = new Map(), bays = [], movers = [];

  // ---- where nothing may stand: the streets that lead away from each gateway and tram end, and the distant tram lines
  const grad = (x, z) => { const gx = sdf(x + 1, z) - sdf(x - 1, z), gz = sdf(x, z + 1) - sdf(x, z - 1), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };
  for (const d of W.districts || []) { let q = null; try { q = W.edgePoint && W.edgePoint(d.x, d.z, 6); } catch (e) { q = null; } if (!q) continue; const [gx, gz] = grad(q.x, q.z); gates.push({ x: q.x, z: q.z, nx: -gx, nz: -gz, w: 4 }); }
  if (TL) gates.push({ x: TL.ax, z: TL.az, nx: -TL.dx, nz: -TL.dz, w: 6.5 }, { x: TL.bx, z: TL.bz, nx: TL.dx, nz: TL.dz, w: 6.5 });
  const street = (x, z, hx, hz) => {
    const e = Math.max(hx, hz);
    for (const g of gates) { const rx = x - g.x, rz = z - g.z, t = rx * g.nx + rz * g.nz; if (t > -3 && t < 130 && Math.abs(rx * g.nz - rz * g.nx) < g.w + e) return true; }
    if (!isWater && (Math.abs(z - (half + 22)) < 5 + hz || Math.abs(x + (half + 31)) < 5 + hx)) return true;
    return false;
  };
  // the tallest a wall at this lot may be before it would hide part of the play area (or its edge band) from the camera
  const capAt = (x, z, hx, hz) => { let D = 999; for (let i = 0; i < 5; i++) { const px = x + RING[i][0] * hx, pz = z + RING[i][1] * hz; for (let t = 0; t <= 150; t += 2) if (sdf(px - CX * t, pz - CZ * t) > -9) { if (t < D) D = t; break; } } return D >= 999 ? 999 : D * TAN; };
  const sMax = (x, z, hx, hz) => { let m = -1e9; for (const [ox, oz] of RING) { const s = sdf(x + ox * hx, z + oz * hz); if (s > m) m = s; } return m; };
  const free = (x, z, hx, hz, gap) => { for (const l of lots) if (Math.abs(l.x - x) < l.hx + hx + gap && Math.abs(l.z - z) < l.hz + hz + gap) return false; return true; };

  // ---- lots: candidates in a hashed order, nearest row first so the street wall is tight
  const cand = [];
  for (let gz = -R; gz <= R; gz += 3.5) for (let gx = -R; gx <= R; gx += 3.5) { const s = sdf(gx, gz); if (s > -(isWater ? 3 : GAP) - 3 || s < -132) continue; if (!isWater && W.waterAt && (W.waterAt(gx, gz) != null || W.waterAt(gx + 6, gz + 6) != null || W.waterAt(gx - 6, gz - 6) != null)) continue; /* a basin level: nothing stands in the basin */ cand.push([hash(gx * 3 + seed, gz * 5), gx + (hash(gx, gz + seed) - 0.5) * 2.4, gz + (hash(gz + 7, gx) - 0.5) * 2.4, s]); }
  cand.sort((p, q) => p[0] - q[0]);
  const kc = {}, LIM = { ferris: 1, lighthouse: 2, clock: 2, tent: 3, monolith: 5, dome: 3, gasometer: 2, spire: 4, crane: 5, silo: 4, watertower: 5, chimney: 5, tower: 7, mast: 4, billboard: 6 }; // a landmark is a landmark because there are few of it
  /** @type {Array<[row: string, lo: number, hi: number, max: number, f0: number, f1: number, gap: number]>} */
  const ROWS = [['A', GAP, GAP + 6, SKY.maxA, 4, 7.5, 1.1], ['B', GAP + 11, GAP + 30, SKY.maxB, 4.5, 8.5, 1.6], ['C', GAP + 36, GAP + 72, SKY.maxC, 6, 12, 3]];
  // water-edged levels: the big rows stand far out across the water, so a sparse row of harbour pieces goes in the middle distance
  // where the camera can see it from the far banks: quay blocks on wharves, moored ships, a lighthouse, cranes on moles.
  // (the camera stops 9 short of the far edges, so only about 12 units of water are on screen there: the row has to stand close in)
  if (isWater) ROWS.unshift(['W', 4.5, 13, SKY.maxW || 64, 3.0, 5.2, 3]); // 8-16 off the bank: on screen from the far shores (the view reaches about 14 past the edge)
  const laneNear = (x, z, r) => { for (const l of W.boatLanes || []) for (const q of l.pts) if (Math.abs(q[0] - x) < r && Math.abs(q[1] - z) < r) return true; return false; };
  for (const [row, lo, hi, max, f0, f1, gap] of ROWS) {
    let n = 0;
    for (const c of cand) {
      if (n >= max) break;
      const x = c[1], z = c[2]; if (-c[3] < lo + 3 || -c[3] > hi + 15) continue;
      const r0 = hash(x * 11 + 3, z * 7 + seed), r1 = hash(x * 5 + 19, z * 13), r2 = hash(z * 3 + 41, x * 17), r3 = hash(x + z * 31, seed * 7 + z);
      let hx = f0 + r0 * (f1 - f0), hz = f0 * 0.9 + r1 * (f1 - f0) * 0.9, kind = null;
      if (row === 'B' && r3 < T.featRate) { kind = pick(T.feats, r2); if (kind === 'monolith' && !horror && r1 < 0.5) kind = 'tower'; if ((kc[kind] || 0) >= (LIM[kind] || 4)) kind = null; }
      if (row === 'W') { kind = r3 < 0.3 ? 'ship' : r3 < 0.38 ? 'lighthouse' : r3 < 0.5 ? 'crane' : null; if (kind && kind !== 'ship' && (kc[kind] || 0) >= (LIM[kind] || 4)) kind = null; if (kind === 'ship') { hx = 2.2 + r0 * 1.2; hz = 5.5 + r1 * 3; if (r2 > 0.5) { const t = hx; hx = hz; hz = t; } } }
      if (kind && kind !== 'ship') { hx = hz = kind === 'gasometer' || kind === 'ferris' || kind === 'tent' ? 7.5 : kind === 'crane' || kind === 'silo' || kind === 'dome' ? 5.5 : 3.6; }
      const m = -sMax(x, z, hx, hz); if (m < lo || m > hi) continue;
      if (street(x, z, hx, hz) || !free(x, z, hx, hz, gap)) continue;
      if (row === 'W' && W.bridges && W.bridges.near && W.bridges.near(x, z, Math.max(hx, hz) + 7)) continue; // not in the channel beside a bridge
      if (row === 'W' && (laneNear(x, z, Math.max(hx, hz) + 5) || (W.gateways || []).some((g) => Math.hypot(g.x - x, g.z - z) < Math.max(hx, hz) + 8))) continue; // clear of the boat lanes, jetties and slipways
      const cap = capAt(x, z, hx, hz);
      let fl = row === 'A' ? T.a[0] + Math.floor(r2 * (T.a[1] - T.a[0] + 0.99)) : row === 'B' ? T.b[0] + Math.floor(r2 * (T.b[1] - T.b[0] + 0.99)) : 0;
      if (row === 'W') fl = 2 + Math.floor(r2 * 2.99);
      let h = row === 'C' ? 16 + r2 * 46 : fl * ST + 0.7;
      if (kind === 'ship') { if (cap < 9) continue; h = 6; }
      if (kind && kind !== 'ship' && cap < FEAT_H[kind] * 1.3 + 2) kind = null; // a landmark stands only where it is clearly under the sightline (masts, wheels and finials overrun their nominal height; at 0.8x they hid floor on some level seeds)
      if (!kind) { h = Math.min(h, (cap - 0.4) / (row === 'C' ? 1.32 : 1)); if (h < 3.4) continue; }
      if (row === 'W' && !kind && cap < 30) continue; // quay blocks only where the camera looks across at them (the far banks): nothing low and blank on the near side
      if (kind) kc[kind] = (kc[kind] || 0) + 1;
      lots.push({ row, x, z, hx, hz, h, cap, kind, r0, r1, r2, r3, near: m, fogK: row === 'A' || row === 'W' ? 0 : row === 'B' ? (horror ? 0.1 : 0.14) : horror ? 0.4 : 0.5, wins: [] }); n++;
    }
  }

  // ---- geometry: one toon mesh, one glow mesh and one window mesh per chunk
  const chunkOf = (L) => { const k = Math.floor((L.x + 800) / CH) + ':' + Math.floor((L.z + 800) / CH) + (L.row === 'C' ? 'c' : ''); let c = chunks.get(k); if (!c) chunks.set(k, (c = { b: new Builder(P), wp: [], wc: [], farC: L.row === 'C', attr: null })); return c; };
  /** @type {{ wp: number[], wc: number[], e: any[], attr: any }} */
  const live = { wp: [], wc: [], e: [], attr: null };
  const col3 = (hex, k = 1) => { _a.set(hex); return [_a.r * k, _a.g * k, _a.b * k]; };
  // face 0 looks along +x, 1 along +z, 2 up; (x, y, z) is the middle of the bottom edge (or the middle, for 2)
  const quad = (T2, face, x, y, z, w, h, rgb) => {
    const p = T2.wp, c = T2.wc, i = p.length / 18, hw = w / 2;
    if (face === 1) p.push(x - hw, y, z, x + hw, y, z, x + hw, y + h, z, x - hw, y, z, x + hw, y + h, z, x - hw, y + h, z);
    else if (face === 0) p.push(x, y, z + hw, x, y, z - hw, x, y + h, z - hw, x, y, z + hw, x, y + h, z - hw, x, y + h, z + hw);
    else { const hd = h / 2; p.push(x - hw, y, z - hd, x - hw, y, z + hd, x + hw, y, z + hd, x - hw, y, z - hd, x + hw, y, z + hd, x + hw, y, z - hd); }
    for (let k = 0; k < 6; k++) c.push(rgb[0], rgb[1], rgb[2]);
    return i;
  };
  const liveQuad = (kind, face, x, y, z, w, h, hex, k, ph, extra) => { if (live.e.length >= SKY.live) return null; const rgb = col3(hex, k), e = { i: quad(live, face, x, y, z, w, h, rgb), kind, rgb, ph, on: true, ...extra }; live.e.push(e); return e; };
  // a box with rows of windows on its two seen faces
  const tier = (L, ch, cx, cz, hw, hd, y0, y1, wall, sparse) => {
    const b = ch.b; b.box(wall, hw * 2, y1 - y0, hd * 2, cx, (y0 + y1) / 2, cz);
    const rows = Math.floor((y1 - y0 - 0.4) / ST); if (rows < 1) return;
    for (let face = 0; face < 2; face++) {
      const span = (face ? hw : hd) * 2, n = Math.max(1, Math.floor((span - 0.9) / 1.8)), step = span / n;
      for (let f = 0; f < rows; f++) for (let i = 0; i < n; i++) {
        const hh = hash(L.x * 7 + f * 13 + i * 3 + face * 101 + y0, L.z * 5 + i * 17 + f * 7);
        if (sparse && hh > 0.2) continue;
        const u = -span / 2 + step * (i + 0.5), y = y0 + 0.85 + f * ST, wx = L.x + (face ? cx + u : cx + hw + 0.05), wz = L.z + (face ? cz + hd + 0.05 : cz + u);
        const lit = hh < litShare || (sparse && hh < 0.14), lc = pick(winLit, (hh * 53) % 1);
        if (lit && !sparse && hh < 0.035 && L.row !== 'C' && !L.noLive) { // a few windows live: they switch, and in the market someone stands in them
          quad(ch, face, wx, y, wz, 0.95, 1.3, col3(pick(glass, hh * 9 % 1)));
          const e = liveQuad('win', face, wx + (face ? 0 : 0.03), y, wz + (face ? 0.03 : 0), 0.95, 1.3, lc, litK, hh * 40);
          if (e && !horror && hh < 0.02) liveQuad('fig', face, wx + (face ? 0.1 : 0.06), y, wz + (face ? 0.06 : 0.1), 0.34, 0.8, 0x2a2430, 1, hh * 90, { of: e });
          continue;
        }
        const k = L.fogK, rgb = lit ? col3(k ? mixHex(lc, fog, k * 0.5) : lc, litK) : col3(mixHex(pick(glass, (hh * 31) % 1), fog, k));
        const qi = quad(ch, face, wx, y, wz, 0.95, 1.3, rgb); if (L.row === 'A') L.wins.push(qi);
      }
    }
  };
  const roofKit = (L, b, c, y, w, d) => { // what a roof carries: seen mostly on the camera side, where the roofs are the view
    const k1 = Math.floor(L.r1 * 6), k2 = Math.floor(L.r3 * 6), dark = c(horror ? 0x14151a : 0x6a6f78), ox = w * 0.22, oz = d * 0.2;
    for (const [k, sx, sz] of [[k1, -1, -1], [k2, 1, 1]]) {
      const x = sx * ox, z = sz * oz;
      if (k === 0) { b.cyl(c(horror ? 0x22242c : 0x9a7a5a), 1.05, 1.05, 1.7, 8, x, y + 1.9, z); b.cone(dark, 1.2, 0.6, 8, x, y + 3.05, z); for (const [lx, lz] of [[0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) b.box(dark, 0.14, 1.1, 0.14, x + lx, y + 0.55, z + lz); }
      else if (k === 1) { b.box(c(horror ? 0x2a2c34 : 0xc8ccd4), 1.9, 0.9, 1.3, x, y + 0.45, z); b.box(dark, 1.5, 0.12, 0.9, x, y + 0.96, z); }
      else if (k === 2) { b.box(c(pick(T.walls[ti], L.r2)), 2.2, 2.3, 2, x, y + 1.15, z); b.box(dark, 2.5, 0.2, 2.3, x, y + 2.4, z); }
      else if (k === 3) { b.box(dark, 0.14, 4.2, 0.14, x, y + 2.1, z); b.box(dark, 1.4, 0.1, 0.1, x, y + 3.3, z); b.gbox(horror ? 0xff3a2a : 0xff5a3a, 2.2, 0.2, 0.2, 0.2, x, y + 4.3, z); }
      else if (k === 4 && !horror) { b.box(c(0x8a6a4a), 2.6, 0.3, 1.8, x, y + 0.15, z); b.ball(c(0x7ab85a), 0.7, 1, x - 0.6, y + 0.8, z); b.ball(c(0xffb0c8), 0.5, 1, x + 0.6, y + 0.7, z + 0.3); b.cone(c(pick(T.accent, L.r0)), 1.1, 0.5, 8, x + 0.3, y + 2, z - 0.3); b.box(dark, 0.07, 1.8, 0.07, x + 0.3, y + 0.9, z - 0.3); }
      else if (night > 0.3 || horror) quad(ch0, 2, L.x + x, y + 0.06, L.z + z, 1.8, 1.2, col3(pick(winLit, L.r2), litK * 0.8)); else b.box(c(0x9cc4dc), 1.8, 0.14, 1.2, x, y + 0.07, z);
    }
  };
  let ch0 = null;
  const block = (L) => {
    const ch = (ch0 = chunkOf(L)), b = ch.b, w = L.hx * 2, d = L.hz * 2, k = L.fogK, h = L.h;
    const c = (hex) => (k ? mixHex(hex, fog, k) : hex);
    const wall = c(pick(T.walls[ti], L.r0)), acc = pick(T.accent, L.r1), trim = c(horror ? 0x6a7080 : mixHex(wall, 0xffffff, 0.4)), roofC = c(pick(T.roofs[ti], L.r2));
    b.at(L.x, 0, L.z, 0);
    if (isWater) { const wy = (W.waterAt ? W.waterAt(L.x, L.z) : W.waterY) ?? -1.8, wb = wy - 0.7; b.box(c(horror ? 0x14161a : 0x9a8f80), w + 3.4, 0.6 - wb, d + 3.4, 0, (0.6 + wb) / 2, 0); b.box(c(horror ? 0x0c1412 : 0x4a4f52), w + 3.46, 0.5, d + 3.46, 0, wy + 0.2, 0); } // a wharf under it, down into the water, with a wet tide band
    if (L.row === 'C') { // far slabs: plain, a few lights, sometimes a mast
      tier(L, ch, 0, 0, L.hx, L.hz, 0, h, wall, true);
      if (L.r3 < 0.4) tier(L, ch, -L.hx * 0.2, -L.hz * 0.2, L.hx * 0.6, L.hz * 0.6, h, h * 1.3, wall, true);
      if (L.r1 > 0.7 && L.cap > h * 1.3 + 10) { b.box(c(0x2a2c34), 0.3, 9, 0.3, 0, h + 4.5, 0); b.gbox(0xff3a2a, 2.2, 0.4, 0.4, 0.4, 0, h + 9.2, 0); }
      return;
    }
    const g0 = Math.min(3.1, h * 0.42), A = L.row === 'A', base = c(horror ? 0x30333e : mixHex(wall, acc, 0.5));
    b.box(base, w + 0.14, g0, d + 0.14, 0, g0 / 2, 0);
    b.box(trim, w + 0.5, 0.28, d + 0.5, 0, g0 + 0.14, 0);
    const split = !A && h > 22 && L.r3 > 0.35, h1 = split ? g0 + (h - g0) * 0.66 : h;
    tier(L, ch, 0, 0, L.hx, L.hz, g0 + 0.28, h1, wall, false);
    let top = h1, tw = w, td = d;
    if (split) { tw = w * 0.7; td = d * 0.7; b.box(trim, w + 0.3, 0.3, d + 0.3, 0, h1 + 0.15, 0); tier(L, ch, -w * 0.12, -d * 0.12, tw / 2, td / 2, h1 + 0.3, h, c(mixHex(wall, 0xffffff, horror ? 0.05 : 0.15)), false); top = h; }
    // the ground floor is what the far side shows: shopfronts, doors, awnings or shutters
    for (let face = 0; face < 2; face++) {
      const span = (face ? w : d), n = Math.max(1, Math.floor((span - 0.8) / 2.9)), step = span / n;
      for (let i = 0; i < n; i++) {
        const u = -span / 2 + step * (i + 0.5), hh = hash(L.x * 3 + i * 7 + face * 31, L.z * 9 + i), door = hh < 0.22;
        const wx = L.x + (face ? u : L.hx + 0.13), wz = L.z + (face ? L.hz + 0.13 : u), lit = horror ? hh > 0.72 : night > 0.3 || hh > 0.5;
        if (horror && hh > 0.4 && hh < 0.66) { b.box(0x24262e, face ? 2.1 : 0.12, g0 - 0.7, face ? 0.12 : 2.1, face ? u : L.hx + 0.1, (g0 - 0.7) / 2 + 0.1, face ? L.hz + 0.1 : u); continue; } // shutters down
        quad(ch, face, wx, 0.25, wz, door || horror ? 1.2 : 2.1, g0 - (door ? 0.7 : horror ? 1.5 : 1.1), lit ? col3(pick(winLit, hh * 7 % 1), horror ? litK : 0.9 + night * 0.8) : col3(pick(glass, hh * 5 % 1)));
        if (!horror && A && L.r2 < T.dress.awning && !door) { const ac = c(i % 2 ? acc : 0xffffff); if (face) b.box(ac, 2.4, 0.1, 1.2, u, g0 - 0.5, L.hz + 0.6, 0.38); else b.box(ac, 1.2, 0.1, 2.4, L.hx + 0.6, g0 - 0.5, u, 0, 0, -0.38); }
      }
    }
    const face = L.r1 > 0.5 ? 1 : 0, fx = face ? 0 : L.hx + 0.2, fz = face ? L.hz + 0.2 : 0, len = face ? w : d;
    // one bold feature per building
    if (L.r3 < T.dress.sign && h > 8) { // a painted sign, with lit letters at night
      const sw = len * 0.62, sh = Math.min(4.4, (h1 - g0) * 0.34), sy = g0 + (h1 - g0) * 0.55;
      if (face) { b.box(c(acc), sw, sh, 0.22, 0, sy, fz); b.box(c(mixHex(acc, 0xffffff, 0.6)), sw * 0.86, sh * 0.2, 0.26, 0, sy - sh * 0.24, fz); } else { b.box(c(acc), 0.22, sh, sw, fx, sy, 0); b.box(c(mixHex(acc, 0xffffff, 0.6)), 0.26, sh * 0.2, sw * 0.86, fx, sy - sh * 0.24, 0); }
      for (let i = 0; i < 4; i++) { const u = (i - 1.5) * sw * 0.2, lit = horror ? i % 2 === 0 : night > 0.3; const qi = quad(ch, face, L.x + (face ? u : fx + 0.14), sy + sh * 0.02, L.z + (face ? fz + 0.14 : u), sw * 0.13, sh * 0.34, lit ? col3(horror ? 0xff3a2a : 0xfff4d0, litK) : col3(horror ? 0x2a1014 : 0xffffff)); if (A) L.wins.push(qi); }
    } else if (L.r3 < T.dress.sign + T.dress.balcony * 0.5 && !horror) { // balconies up one face
      for (let f = 1; f * ST + g0 < h1 - 1; f++) { const y = g0 + f * ST + 0.3; if (face) { b.box(trim, len * 0.8, 0.12, 0.8, 0, y, L.hz + 0.4); b.box(c(acc), len * 0.8, 0.5, 0.07, 0, y + 0.3, L.hz + 0.78); } else { b.box(trim, 0.8, 0.12, len * 0.8, L.hx + 0.4, y, 0); b.box(c(acc), 0.07, 0.5, len * 0.8, L.hx + 0.78, y + 0.3, 0); } }
    } else if (L.r3 > 1 - T.dress.escape - (horror ? 0.25 : 0)) { // a fire escape zig-zags up one face
      const dk = c(horror ? 0x0c0c10 : 0x3a3f48), u0 = len * 0.22;
      for (let f = 1; f * ST + g0 < h1 - 1; f++) { const y = g0 + f * ST, s = f % 2 ? 1 : -1; if (face) { b.box(dk, 2.6, 0.1, 0.9, u0, y, L.hz + 0.45); b.box(dk, 2.9, 0.1, 0.5, u0, y + ST / 2, L.hz + 0.6, 0, 0, s * 0.75); } else { b.box(dk, 0.9, 0.1, 2.6, L.hx + 0.45, y, u0); b.box(dk, 0.5, 0.1, 2.9, L.hx + 0.6, y + ST / 2, u0, s * 0.75); } }
    }
    // the Chorus's cable climbs the wall in the war layer; a string of lights along the cornice in the market
    if (horror && L.r2 > 0.62) { const u = -len * 0.3; if (face) b.box(0x0c0c10, 0.45, h1 + 0.8, 0.45, u, (h1 + 0.8) / 2, L.hz + 0.25); else b.box(0x0c0c10, 0.45, h1 + 0.8, 0.45, L.hx + 0.25, (h1 + 0.8) / 2, u); for (let y = 1.2, n = 0; y < h1; y += 2.3, n++) liveQuad('bead', face, L.x + (face ? u : L.hx + 0.5), y, L.z + (face ? L.hz + 0.5 : u), 0.5, 0.36, 0xff78dc, 2.4, L.r0 * 20, { n }); }
    else if (!horror && A && L.r2 > 0.55) for (let u = -len / 2 + 0.6, n = 0; u < len / 2; u += 1.5, n++) liveQuad('fairy', face, L.x + (face ? u : L.hx + 0.3), g0 + 0.36 - Math.sin((n % 4) / 3 * Math.PI) * 0.14, L.z + (face ? L.hz + 0.3 : u), 0.22, 0.22, pick([0xffe8a0, 0xff9ab0, 0x9ae8ff, 0xfff4d0], (n * 0.37) % 1), 1.5 + night, L.r0 * 30 + n * 0.8);
    // the roof
    if (A && !split && L.r3 < T.pitched && Math.max(w, d) / Math.min(w, d) < 1.4 && !horror) b.cone(roofC, Math.max(w, d) * 0.74, 3, 4, 0, top + 1.5, 0, 0, Math.PI / 4);
    else {
      b.at(L.x - (split ? w * 0.12 : 0), 0, L.z - (split ? d * 0.12 : 0), 0);
      b.box(trim, tw + 0.36, 0.5, td + 0.36, 0, top + 0.25, 0); b.box(roofC, tw - 0.5, 0.12, td - 0.5, 0, top + 0.54, 0);
      if (horror && L.r0 > 0.7) b.box(wall, tw * 0.45, 1.6, td, -tw * 0.27, top + 0.8, 0); // a bitten skyline
      const keepX = L.x, keepZ = L.z; L.x -= split ? w * 0.12 : 0; L.z -= split ? d * 0.12 : 0; roofKit(L, b, c, top + 0.6, tw, td); L.x = keepX; L.z = keepZ;
      b.at(L.x, 0, L.z, 0);
    }
    if (!A && L.r0 > 0.55 && L.cap > top + 8) { b.box(c(0x2a2c34), 0.24, 7, 0.24, -w * 0.12, top + 4, -d * 0.12); const e = liveQuad('blink', 1, L.x - w * 0.12, top + 7.4, L.z - d * 0.12 + 0.2, 0.5, 0.5, 0xff3a2a, 2.6, L.r1 * 9); if (e) liveQuad('blink', 0, L.x - w * 0.12 + 0.2, top + 7.4, L.z - d * 0.12, 0.5, 0.5, 0xff3a2a, 2.6, L.r1 * 9); }
    // a tree or a pylon out front
    if (A && L.r1 < 0.34 && L.cap > 6) { const tx = face ? -len * 0.3 : L.hx + 1.1, tz = face ? L.hz + 1.1 : -len * 0.3; if (horror) { b.box(0x16181e, 0.2, 5, 0.2, tx, 2.5, tz); b.box(0x16181e, 1.8, 0.12, 0.12, tx, 4.4, tz); } else { b.cyl(c(0x8a6a4a), 0.16, 0.22, 2, 5, tx, 1, tz); b.ball(c(pick([0x6aaa4a, 0x8dc85a, 0xffb0c8], L.r2)), 1.3, 1, tx, 2.9, tz, 1, 0.9, 1); } }
  };

  // ---- landmarks: the shapes that make a skyline
  const feature = (L) => {
    const ch = (ch0 = chunkOf(L)), b = ch.b, k = L.fogK, c = (hex) => (k ? mixHex(hex, fog, k) : hex), wall = c(pick(T.walls[ti], L.r0)), acc = c(horror ? 0x3a3238 : pick(T.accent, L.r1)), dk = c(horror ? 0x14151a : 0x4a505a), wh = c(horror ? 0x30323a : 0xfff4e4), K = L.kind;
    const beacon = (x, y, z, hex = 0xff3a2a) => { liveQuad('blink', 1, L.x + x, y, L.z + z + 0.3, 0.6, 0.6, hex, 2.6, L.r1 * 9); liveQuad('blink', 0, L.x + x + 0.3, y, L.z + z, 0.6, 0.6, hex, 2.6, L.r1 * 9); };
    b.at(L.x, 0, L.z, 0);
    if (isWater) b.box(c(horror ? 0x14161a : 0x9a8f80), L.hx * 2 + 3.4, 1.6, L.hz * 2 + 3.4, 0, -0.2, 0);
    if (K === 'tower' || K === 'monolith') {
      const H = FEAT_H[K] - L.r2 * 8, mono = K === 'monolith' && horror, body = mono ? 0x1c1c26 : wall;
      tier(L, ch, 0, 0, 3.4, 3.4, 0, H * 0.72, body, mono); tier(L, ch, 0, 0, 2.5, 2.5, H * 0.72, H, body, mono);
      b.box(c(mono ? 0x2a2a36 : mixHex(wall, 0xffffff, 0.4)), 7.3, 0.4, 7.3, 0, H * 0.72, 0);
      if (mono) { for (const u of [-1.7, 1.7]) { b.gbox(0xff78dc, 1.8, 0.18, H * 0.66, 0.06, u, H * 0.36, 3.44); b.gbox(0xff78dc, 1.8, 0.06, H * 0.66, 0.18, 3.44, H * 0.36, u); } for (let y = 3, n = 0; y < H * 0.7; y += 2.6, n++) liveQuad('bead', 1, L.x, y, L.z + 3.6, 0.7, 0.5, 0xff78dc, 2.6, 0, { n }); }
      else if (K === 'monolith') { b.cyl(c(0xe8c85a), 2.8, 2.8, 1.2, 10, 0, H + 0.6, 0); b.ball(c(0xffd84a), 2.6, 1, 0, H + 1.4, 0, 1, 0.7, 1); }
      b.cone(dk, 1.3, 5, 6, 0, H + (K === 'monolith' && !horror ? 4.6 : 2.5), 0); b.box(dk, 0.18, 6, 0.18, 0, H + 7, 0); beacon(0, H + 9.6, 0, mono ? 0xff78dc : 0xff3a2a);
    } else if (K === 'chimney') {
      const H = 24 + L.r2 * 9; b.box(wall, 8, 5.5, 6.4, -0.6, 2.75, 0.4); b.box(dk, 8.4, 0.4, 6.8, -0.6, 5.7, 0.4);
      b.cyl(c(horror ? 0x2a2428 : 0xb86a4a), 1.0, 1.7, H, 10, 1.2, H / 2, -0.8); for (const f of [0.84, 0.92]) b.cyl(c(horror ? 0x3a3a44 : 0xfff4e4), 1.16 + (1 - f) * 0.7, 1.2 + (1 - f) * 0.7, 0.8, 10, 1.2, H * f, -0.8);
      if (horror) b.gcyl(0xff7a2a, 1.8, 0.8, 0.8, 0.3, 8, 1.2, H + 0.1, -0.8); else for (let i = 0; i < 3; i++) b.ball(c(0xf0f0f4), 1.3 + i * 0.55, 1, 1.2 + i * 1.3, H + 1.6 + i * 1.7, -0.8 - i * 0.8);
      beacon(1.2, H * 0.6, -0.8);
    } else if (K === 'crane') {
      const H = 22 + L.r2 * 8, yel = c(horror ? 0x2c2a26 : 0xffc83a); b.box(dk, 3.4, 1.2, 3.4, 0, 0.6, 0); b.box(yel, 0.9, H, 0.9, 0, H / 2, 0);
      const ry = L.r0 * 6.28; b.box(yel, 21, 0.7, 0.7, Math.cos(ry) * 6.5, H + 0.6, -Math.sin(ry) * 6.5, 0, ry); b.box(dk, 2.4, 1.6, 1.4, -Math.cos(ry) * 4.6, H + 0.2, Math.sin(ry) * 4.6, 0, ry); b.box(wh, 1.4, 1.5, 1.4, 0.9, H - 0.9, 0.9);
      b.box(dk, 0.08, H * 0.5, 0.08, Math.cos(ry) * 13, H * 0.75 + 0.3, -Math.sin(ry) * 13); b.box(yel, 0.8, 0.8, 0.8, Math.cos(ry) * 13, H * 0.5, -Math.sin(ry) * 13); beacon(0, H + 1.4, 0);
    } else if (K === 'silo') {
      for (let i = 0; i < 3; i++) { const x = (i - 1) * 3.5, H = 12 + ((L.r2 * 7 + i * 3) % 4); b.cyl(i % 2 ? wh : wall, 1.7, 1.7, H, 10, x, H / 2, 0); b.ball(dk, 1.7, 1, x, H, 0, 1, 0.5, 1); b.cyl(acc, 1.76, 1.76, 0.5, 10, x, H * 0.7, 0); }
      b.box(dk, 9, 0.3, 0.9, 0, 15.6, 0); b.box(dk, 0.3, 15.6, 0.3, 4.9, 7.8, 0);
    } else if (K === 'watertower') {
      for (const [x, z] of [[1.7, 1.7], [-1.7, 1.7], [1.7, -1.7], [-1.7, -1.7]]) b.box(dk, 0.26, 9.4, 0.26, x, 4.7, z, 0, 0, -x * 0.04);
      b.box(dk, 3.6, 0.16, 0.16, 0, 5, 1.7); b.box(dk, 0.16, 0.16, 3.6, 1.7, 5, 0); b.cyl(horror ? dk : acc, 2.7, 2.5, 3.8, 10, 0, 11.3, 0); b.cyl(wh, 2.76, 2.76, 0.5, 10, 0, 11.6, 0); b.cone(dk, 3, 1.6, 10, 0, 14, 0);
    } else if (K === 'billboard') {
      const H = 12 + L.r2 * 5; tier(L, ch, 0, 0, 3.4, 3.4, 0, H, wall, false); b.box(dk, 7.2, 0.4, 7.2, 0, H + 0.2, 0);
      const f = L.r1 > 0.5 ? 1 : 0; for (const u of [-2.6, 2.6]) b.box(dk, 0.3, 3, 0.3, f ? u : 2.6, H + 1.6, f ? 2.6 : u);
      if (f) b.box(acc, 9, 4.6, 0.3, 0, H + 5.2, 2.6); else b.box(acc, 0.3, 4.6, 9, 2.6, H + 5.2, 0);
      for (let i = 0; i < 3; i++) quad(ch, f, L.x + (f ? (i - 1) * 2.6 : 2.8), H + 3.9, L.z + (f ? 2.8 : (i - 1) * 2.6), 1.9, 2.6, col3(horror ? (i === 1 ? 0xff3a2a : 0x2a1014) : pick([0xfff4d0, 0xffffff, 0xffe8a0], i / 3), horror || night > 0.3 ? litK : 1));
    } else if (K === 'gasometer') {
      const H = 9 + L.r2 * 3; b.cyl(c(horror ? 0x26282e : 0x9aa8a0), 6, 6, H, 14, 0, H / 2, 0); b.ball(c(horror ? 0x2c2e36 : 0xb0beb4), 6, 1, 0, H, 0, 1, 0.22, 1);
      for (let i = 0; i < 8; i++) { const a = i * 0.785; b.box(dk, 0.28, H + 3.4, 0.28, Math.cos(a) * 6.5, (H + 3.4) / 2, Math.sin(a) * 6.5); } b.torus(dk, 6.5, 0.16, 0, H + 3.2, 0, Math.PI / 2, 0, 0, 16); b.torus(dk, 6.5, 0.14, 0, H * 0.55, 0, Math.PI / 2, 0, 0, 16);
    } else if (K === 'spire' || K === 'clock') {
      const H = (K === 'clock' ? 20 : 17) + L.r2 * 4, st = c(horror ? 0x282a32 : mixHex(wall, 0xd8ccb8, 0.5)), rf = c(pick(T.roofs[ti], L.r2));
      if (K === 'spire') { b.box(st, 5.6, 9, 9.6, -0.6, 4.5, -1.6); b.box(rf, 4.4, 0.3, 10, -0.6 - 1.5, 10.4, -1.6, 0, 0, 0.75); b.box(rf, 4.4, 0.3, 10, -0.6 + 1.5, 10.4, -1.6, 0, 0, -0.75); }
      tier(L, ch, 1.2, 1.6, 1.9, 1.9, 0, H, st, true); b.box(c(horror ? 0x3a3c46 : 0xfff4e4), 4.3, 0.4, 4.3, 1.2, H, 1.6); b.cone(rf, 2.7, K === 'clock' ? 4.6 : 10.5, 4, 1.2, H + (K === 'clock' ? 2.3 : 5.25), 1.6, 0, Math.PI / 4);
      if (K === 'clock') for (const f of [0, 1]) quad(ch, f, L.x + 1.2 + (f ? 0 : 1.96), H - 3.4, L.z + 1.6 + (f ? 1.96 : 0), 2.3, 2.3, col3(horror ? 0xff3a2a : 0xfff4d0, horror || night > 0.3 ? litK : 1.05));
      else quad(ch, 1, L.x - 0.6, 3.4, L.z + 3.26, 1.5, 3.6, col3(horror ? 0xff78dc : 0xc890ff, horror || night > 0.3 ? litK : 1));
    } else if (K === 'dome') {
      const H = 9 + L.r2 * 3; tier(L, ch, 0, 0, 5.2, 5.2, 0, H * 0.6, wall, false); b.box(wh, 11, 0.4, 11, 0, H * 0.6, 0); b.cyl(wh, 3.9, 3.9, H * 0.4, 12, 0, H * 0.8, 0);
      b.ball(c(horror ? 0x30303c : pick([0x5ab0a0, 0xe8c85a, 0x8a9ac8], L.r1)), 4.1, 2, 0, H, 0, 1, 0.9, 1); b.cyl(wh, 0.6, 0.7, 1.6, 6, 0, H + 4.2, 0); b.cone(dk, 0.7, 1.6, 6, 0, H + 5.8, 0);
    } else if (K === 'lighthouse') {
      const H = 20 + L.r2 * 4; b.cyl(wh, 1.3, 2.4, H, 10, 0, H / 2, 0); for (const f of [0.25, 0.55]) b.cyl(c(horror ? 0x3a2428 : 0xe8483a), 1.5 + (1 - f) * 0.8, 1.7 + (1 - f) * 0.8, H * 0.16, 10, 0, H * f, 0);
      b.cyl(dk, 1.9, 1.9, 0.3, 10, 0, H + 0.15, 0); b.gcyl(horror ? 0xff3a2a : 0xfff4b0, 2.2, 1.1, 1.1, 1.5, 8, 0, H + 1.05, 0); b.cone(dk, 1.6, 1.4, 8, 0, H + 2.5, 0); b.box(wall, 5, 3.4, 4, -2.6, 1.7, 1.4);
    } else if (K === 'tent') {
      const col2 = c(pick(T.accent, L.r2)); b.cyl(horror ? dk : wh, 6.6, 6.6, 2.6, 12, 0, 1.3, 0); b.cone(horror ? c(0x2a2630) : col2, 7.1, 5.4, 12, 0, 5.3, 0); b.cone(horror ? dk : wh, 3.6, 2.9, 12, 0, 7.4, 0);
      b.box(dk, 0.14, 3.4, 0.14, 0, 9.9, 0); b.box(horror ? 0x3a2428 : acc, 1.4, 0.7, 0.06, 0.7, 11.2, 0);
      if (!horror) for (let i = 0; i < 10; i++) liveQuad('fairy', i % 2, L.x + Math.cos(i * 0.628) * 6.9, 2.9, L.z + Math.sin(i * 0.628) * 6.9, 0.3, 0.3, pick([0xffe8a0, 0xff9ab0, 0x9ae8ff], (i * 0.37) % 1), 1.6 + night, i);
    } else if (K === 'mast') {
      const H = FEAT_H.mast - L.r2 * 10; b.box(wall, 5.4, 3.6, 5, 0, 1.8, 0); b.box(dk, 0.5, H, 0.5, 0, H / 2 + 3.6, 0); for (const f of [0.35, 0.6, 0.82]) { b.box(dk, 3.4 * (1.2 - f), 0.16, 0.16, 0, 3.6 + H * f, 0); b.box(wh, 1.1, 1.1, 0.3, 0.7, 3.6 + H * f - 0.9, 0.3); beacon(0, 3.6 + H * f + 0.3, 0); }
      for (const s of [-1, 1]) b.box(dk, 0.07, H * 0.95, 0.07, s * 3.4, H * 0.45 + 3, 0, 0, 0, s * 0.15);
      beacon(0, H + 3.9, 0);
    } else if (K === 'ferris') {
      const dkM = horror ? 0x16171c : 0x5a606a; for (const s of [-1, 1]) { b.box(dk, 0.4, 15, 0.4, s * 3.2 + CX * 1.2, 7, -s * 3.2 + CZ * 1.2, 0, 0, 0); }
      b.box(dk, 0.5, 0.5, 2.4, 0, 13.6, 0, 0, Math.PI / 4);
      const wb = new Builder(P); wb.torus(dkM, 10.6, 0.22, 0, 0, 0, 0, 0, 0, 22); wb.torus(horror ? dkM : pick(T.accent, L.r2), 9.6, 0.14, 0, 0, 0, 0, 0, 0, 22); for (let i = 0; i < 6; i++) wb.box(dkM, 21, 0.16, 0.16, 0, 0, 0, 0, 0, i * 0.5236);
      for (let i = 0; i < 12; i++) { const a = i * 0.5236; if (horror && i % 3 === 0) continue; wb.box(horror ? 0x2a2c34 : pick(T.accent.concat([0xfff4e4]), (i * 0.29) % 1), 1.3, 1.1, 1.3, Math.cos(a) * 10.6, Math.sin(a) * 10.6 - 0.2, 0); if (!horror || i % 4 === 1) wb.gbox(horror ? 0xff3a2a : 0xffe8a0, 1.6 + night, 0.3, 0.3, 0.3, Math.cos(a) * 9.6, Math.sin(a) * 9.6, 0); }
      const holder = new THREE.Group(), wm = wb.build(SHARED_TOON, { shadow: false }); holder.position.set(L.x, 13.6, L.z); holder.rotation.y = Math.PI / 4; holder.add(wm); near.add(holder); wm.traverse((o) => { o.receiveShadow = false; });
      movers.push({ kind: 'wheel', m: wm, sp: horror ? 0 : 0.12 });
    }
  };

  // a moored ship: raked bow hull, forecastle, deck coamings, bridge wings, funnel or cargo derrick, riding at the water line
  const ship = (L) => {
    const ch = chunkOf(L), b = ch.b, wy = (W.waterAt ? W.waterAt(L.x, L.z) : W.waterY) ?? -1.8, along = L.hz > L.hx, len = Math.max(L.hx, L.hz) * 2, wid = Math.min(L.hx, L.hz) * 2, H2 = Math.PI / 2;
    const hull = horror ? pick([0x4a3a44, 0x34404e, 0x4c3e34], L.r0) : pick([0xd8553a, 0x3f7fb5, 0x2f8f7a, 0xf2ead8], L.r0);
    const deck = horror ? 0x4a4c56 : 0xe8d6a0, house = horror ? 0x5a606c : 0xfaf3e4, dk = horror ? 0x16171c : 0x3a3f4a, boot = horror ? 0x8a2f25 : 0xd8442f;
    b.at(L.x, wy, L.z, along ? 0 : H2);
    b.cbox(hull, wid, 1.48, len * 0.72, 0, 0.52, -len * 0.08, 0.08);
    b.tbox(hull, wid, len * 0.24, 1.52, 0.18, 0.68, 0, 0.56, len * 0.4, H2, 0, 0, 0, -0.22);
    b.cbox(boot, wid + 0.1, 0.22, len * 0.74, 0, 0.06, -len * 0.08, 0.03);
    b.cbox(horror ? 0x6a7080 : 0xfaf3e4, wid + 0.12, 0.18, len * 0.74, 0, 1.18, -len * 0.08, 0.04);
    b.box(deck, wid - 0.28, 0.1, len * 0.7, 0, 1.28, -len * 0.08);
    // Stepped bridge superstructure, bridge wings & window band
    b.cbox(house, wid * 0.68, 1.18, len * 0.22, 0, 1.9, -len * 0.24, 0.05);
    b.tbox(house, wid * 0.84, 0.68, len * 0.16, 0.92, 0.88, 0, 2.76, -len * 0.22);
    b.cbox(dk, wid * 0.9, 0.14, len * 0.19, 0, 3.16, -len * 0.22, 0.03);
    b.gbox(horror ? S.accent : 0xffe8a0, horror ? 1.8 : 1.25, wid * 0.72, 0.24, 0.06, 0, 2.82, -len * 0.135);
    for (const s of [-1, 1]) {
      b.gbox(horror ? S.accent : 0xffe8a0, horror ? 1.8 : 1.2, 0.06, 0.36, len * 0.14, s * (wid * 0.34 + 0.02), 2.02, -len * 0.24);
      b.gball(s < 0 ? 0xff4a3a : 0x4ae88a, 2.0, 0.1, 0, s * (wid * 0.43), 2.88, -len * 0.22);
    }
    if (L.r1 > 0.5) {
      b.cyl(horror ? 0x2a2c34 : 0xd8553a, 0.4, 0.5, 1.95, 10, 0, 4.1, -len * 0.28);
      b.cyl(dk, 0.44, 0.44, 0.32, 10, 0, 5.02, -len * 0.28);
    } else {
      b.cyl(dk, 0.12, 0.16, 4.6, 6, 0, 3.6, len * 0.08);
      b.box(horror ? dk : 0xffc83a, 0.12, 2.6, 0.12, 0, 2.9, len * 0.18, 0.72);
      b.gbox(horror ? 0xff3a2a : 0xffe8a0, 2.0, 0.2, 0.2, 0.2, 0, 6.0, len * 0.08);
    }
    for (let i = 0; i < 3; i++) {
      const cc = horror ? 0x30333e : pick([0xf2c14e, 0x4fb3bf, 0xe0527a], (L.r2 + i * 0.37) % 1);
      b.cbox(cc, wid * 0.48, 0.72, 0.96, (i - 1) * 0.1, 1.72, -len * 0.02 + i * 1.12, 0.04);
    }
  };
  const mole = (L) => { // the stone mole a harbour light or crane stands on, out in the water
    const b = chunkOf(L).b, wy = (W.waterAt ? W.waterAt(L.x, L.z) : W.waterY) ?? -1.8, wb = wy - 0.7, w = L.hx * 2 + 2.4, d = L.hz * 2 + 2.4, st = horror ? 0x3a3d48 : 0x9a8f80;
    b.at(L.x, 0, L.z, 0); b.box(st, w, 0.5 - wb, d, 0, (0.5 + wb) / 2 - 0.25, 0); b.box(horror ? 0x0c1412 : 0x4a4f52, w + 0.06, 0.5, d + 0.06, 0, wy + 0.2, 0);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.box(horror ? 0x23252d : 0x3a3f4a, 0.3, 0.6, 0.3, sx * (w / 2 - 0.4), 0.5, sz * (d / 2 - 0.4));
  };
  for (const L of lots) { if (L.kind === 'ship') ship(L); else if (L.kind) { if (L.row === 'W') mole(L); feature(L); } else block(L); }

  // ---- facade bays that a heavy blast can bring down into the level as cover (far side and flanks only)
  if (!isWater) {
    const pool = lots.filter((L) => L.row === 'A' && !L.kind && L.cap > 12 && L.near < 17 && L.h > 8).sort((p, q) => p.r3 - q.r3);
    for (const L of pool) {
      if (bays.length >= 5) break; if (bays.some((B) => Math.hypot(B.L.x - L.x, B.L.z - L.z) < 34)) continue;
      const face = sdf(L.x + L.hx + 3, L.z) > sdf(L.x, L.z + L.hz + 3) ? 0 : 1; if (sdf(L.x + (face ? 0 : L.hx + 3), L.z + (face ? L.hz + 3 : 0)) < sdf(L.x, L.z) + 1) continue; // that face must look at the level
      const bb = new Builder(P), bw = (face ? L.hx : L.hz) * 0.9, bh = Math.min(L.h - 1, 6.2), wallC = pick(T.walls[ti], L.r0), cx = L.x + (face ? 0 : L.hx + 0.5), cz = L.z + (face ? L.hz + 0.5 : 0);
      bb.box(wallC, face ? bw : 1, bh, face ? 1 : bw, 0, 0, 0); bb.box(horror ? 0x3a3c46 : 0xfff4e4, face ? bw + 0.3 : 1.2, 0.3, face ? 1.2 : bw + 0.3, 0, bh / 2 + 0.15, 0);
      for (let f = 0; f * ST + 2 < bh; f++) for (const u of [-bw * 0.24, bw * 0.24]) bb.gbox(horror ? 0xff3a2a : night > 0.3 ? 0xffe8a0 : 0x9cc4dc, horror || night > 0.3 ? 1.8 : 1, face ? 0.9 : 0.1, 1.2, face ? 0.1 : 0.9, face ? u : 0.5, 1.2 - bh / 2 + f * ST, face ? 0.5 : u);
      const m = bb.build(SHARED_TOON, { shadow: false }); m.position.set(cx, 3.2 + bh / 2, cz); near.add(m);
      const cb = chunkOf(L).b; cb.at(0, 0, 0, 0); cb.box(0x0e0c0c, face ? bw * 0.94 : 0.1, bh * 0.96, face ? 0.1 : bw * 0.94, L.x + (face ? 0 : L.hx + 0.06), 3.2 + bh / 2, L.z + (face ? L.hz + 0.06 : 0));
      bays.push({ L, face, m, x: cx, z: cz, y: 3.2 + bh / 2, w: bw, h: bh, hp: SKY.bayHp, state: 0, t: 0, wall: wallC });
    }
  }

  // ---- far things ride the backdrop group (a slight parallax against the near rows): viaducts, the horizon, weather
  const fb = new Builder(P), fc = (hex, k = 0.55) => mixHex(hex, fog, k);
  const viaductY = 5.3;
  if (!isWater) { const dkV = fc(horror ? 0x1a1c22 : 0xb8a898, 0.25), len = 2 * R + 60; fb.at(0, 0, 0, 0); fb.box(dkV, len, 0.6, 3, 0, viaductY - 0.3, half + 22); fb.box(dkV, 3, 0.6, len, -(half + 31), viaductY - 0.3, 0); for (let p = -R - 20; p <= R + 20; p += 13) { fb.box(dkV, 1.2, viaductY - 0.6, 2, p, (viaductY - 0.6) / 2, half + 22); fb.box(dkV, 2, viaductY - 0.6, 1.2, -(half + 31), (viaductY - 0.6) / 2, p); } }
  { // the horizon: what closes the view depends on the level
    const HZ = T.horizon, n = 46;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + hash(i, seed) * 0.1, rr = half + (isWater ? 128 : 112) + hash(i * 7, seed + 3) * 34, x = Math.cos(a) * rr * 1.25, z = Math.sin(a) * rr * 1.25, h0 = hash(i * 13 + 1, seed), h1 = hash(i * 5 + 9, seed * 3);
      if (capAt(x, z, 6, 6) < 30) continue;
      fb.at(x, 0, z, 0);
      if (HZ === 'hills') { fb.cone(fc(horror ? 0x14161c : 0x8dc85a, 0.5), 16 + h0 * 12, 9 + h1 * 9, 7, 0, 4 + h1 * 4, 0); }
      else if (HZ === 'peaks') { const hh = 30 + h0 * 34; fb.cone(fc(horror ? 0x16181e : 0x8a9aa8, 0.55), 15 + h1 * 9, hh, 6, 0, hh / 2, 0); if (!horror) fb.cone(fc(0xffffff, 0.35), (15 + h1 * 9) * 0.34, hh * 0.34, 6, 0, hh * 0.84, 0); }
      else if (HZ === 'city') { for (let j = 0; j < 3; j++) { const hh = 30 + hash(i * 3 + j, seed) * 60; fb.box(fc(horror ? 0x1c1e26 : pick(T.walls[0], h1), 0.68), 7 + j * 2, hh, 7, (j - 1) * 9, hh / 2, (j % 2) * 5); if ((i + j) % 3 === 0) fb.gbox(horror ? 0xff3a2a : 0xffe8a0, 1.6, 0.6, 0.6, 0.6, (j - 1) * 9, hh + 0.5, (j % 2) * 5); } }
      else if (HZ === 'harbour') { const y = 0; if (h0 < 0.4) { fb.box(fc(horror ? 0x1c1e24 : 0x3a5a7a, 0.5), 24, 3.4, 6, 0, y + 1.7, 0); fb.box(fc(horror ? 0x2a2228 : 0xfff4e4, 0.5), 6, 4, 5, -7, y + 5.4, 0); for (let j = 0; j < 3; j++) fb.box(fc(pick(horror ? [0x2a2c34, 0x3a2428] : [0xc8583a, 0x3aa0c0, 0xffd84a], (h1 + j * 0.37) % 1), 0.5), 4, 2.4, 4.6, 1 + j * 4.6, y + 4.6, 0); }
        else if (h0 < 0.75) { const yel = fc(horror ? 0x2c2a26 : 0xffc83a, 0.5); for (const s of [-1, 1]) fb.box(yel, 1, 22, 1, s * 4, 11, 0); fb.box(yel, 24, 1.2, 1.4, 6, 22, 0); fb.box(yel, 1.2, 1.2, 9, 0, 16, 0); }
        else fb.cone(fc(horror ? 0x14161c : 0x8dc85a, 0.55), 14 + h1 * 8, 8 + h1 * 6, 7, 0, 3, 0); }
      else { const hh = 26 + h0 * 22; fb.cyl(fc(horror ? 0x22242c : 0xa87a5a, 0.6), 1.5, 2.6, hh, 8, 0, hh / 2, 0); fb.box(fc(horror ? 0x1c1e24 : 0xb8a898, 0.6), 16, 8, 10, 4, 4, 2); if (horror) fb.gcyl(0xff7a2a, 1.6, 1.2, 1.2, 0.4, 8, 0, hh + 0.2, 0); }
    }
  }
  const farMesh = fb.build(SHARED_TOON, { shadow: false }); far.add(farMesh);

  // ---- build the chunks
  const basic = SHARED_GLOW;
  const winMesh = (T2, dyn) => { const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(T2.wp), 3)); const ca = new THREE.BufferAttribute(new Float32Array(T2.wc), 3); if (dyn) ca.setUsage(THREE.DynamicDrawUsage); g.setAttribute('color', ca); T2.attr = ca; const m = new THREE.Mesh(g, basic); m.castShadow = false; m.receiveShadow = false; return m; };
  let tris = 0, nodes = 4;
  for (const c of chunks.values()) { const m = c.b.build(SHARED_TOON, { shadow: false }); if (c.wp.length) m.add(winMesh(c, false)); (c.farC ? far : near).add(m); c.m = m; }
  if (live.wp.length) { const m = winMesh(live, true); m.frustumCulled = false; near.add(m); }
  // fog banks between the rows hide where the ground stops, and separate near from far
  const soft = [];
  if (blob) {
    const mk = (x, y, z, sx, sz, col, op, addv, up) => { const pg = keep(new THREE.PlaneGeometry(1, 1)); if (!up) pg.rotateX(-Math.PI / 2); const m = layer1(new THREE.Mesh(pg, keep(new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: op, depthWrite: false, color: col, blending: addv ? THREE.AdditiveBlending : THREE.NormalBlending })))); m.position.set(x, y, z); m.scale.set(sx, up ? sz : 1, up ? 1 : sz); if (up) m.rotation.y = Math.PI / 4; m.renderOrder = 6; near.add(m); return m; };
    let nb = 0;
    for (const L of lots) { if (L.row !== 'C' || nb >= 12 || L.r0 > 0.45 || L.cap < 60) continue; mk(L.x, 2.2 + L.r1 * 2, L.z, 34, 20, fog, horror ? 0.3 : 0.2); nb++; } /* far side and flanks only: nothing soft may sit between the camera and the level */
    // weather on the horizon: cloud banks stand behind the far rows; a warm glow at dusk; rain curtains when it rains
    for (let i = 0; i < 6; i++) { const a = -2.356 + (i - 2.5) * 0.5, rr = half + 90; const m = mk(Math.cos(a) * rr, 26 + (i % 3) * 7, Math.sin(a) * rr, 70, 26, horror ? mixHex(0x0c0c14, fog, 0.4) : night > 0.5 ? 0x8a8fb0 : 0xffffff, horror ? 0.5 : 0.4, false, true); soft.push({ m, kind: 'cloud', base: m.material.opacity, col: m.material.color.getHex() }); }
    if (!horror && night > 0.15) for (let i = 0; i < 3; i++) { const a = -2.356 + (i - 1) * 0.7, rr = half + 100; mk(Math.cos(a) * rr, 16, Math.sin(a) * rr, 90, 22, night > 0.6 ? 0xff9a70 : 0xffc890, 0.22, true, true); }
    if (S.rain) for (let i = 0; i < 4; i++) { const a = -2.356 + (i - 1.5) * 0.55, rr = half + 64; const m = mk(Math.cos(a) * rr, 16, Math.sin(a) * rr, 46, 34, horror ? 0x8a9aa8 : 0xd8e8f4, 0.16, false, true); m.scale.x = 46; soft.push({ m, kind: 'rain', ph: i }); }
  }
  // searchlights sweep from the tall rows in the war layer
  if (horror && blob) { let n = 0; for (const L of lots) { if (L.row !== 'B' || L.kind || n >= 3 || L.r1 > 0.3 || L.cap < 60) continue; if ([16, 30, 46].some((y) => sdf(L.x - CX * y / TAN, L.z - CZ * y / TAN) > -6)) continue; /* its beam must never cross in front of the level */ const pg = keep(new THREE.PlaneGeometry(1, 1)); pg.translate(0, 0.5, 0); const m = layer1(new THREE.Mesh(pg, keep(new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, color: mixHex(0xdcecff, S.accent, 0.3), side: THREE.DoubleSide })))); m.position.set(L.x, L.h + 1, L.z); m.scale.set(5, 46, 1); m.renderOrder = 7; near.add(m); movers.push({ kind: 'beam', m, ph: L.r0 * 6, sp: 0.3 + L.r2 * 0.3 }); n++; } }
  // ships cross the far water
  if (isWater || T.horizon === 'harbour') for (let i = 0; i < 2; i++) {
    const sb = new Builder(P), hull = fc(horror ? 0x1c1e24 : [0x3a5a7a, 0xc8583a][i], 0.35), house = fc(horror ? 0x2a2228 : 0xfff4e4, 0.35), H2 = Math.PI / 2;
    sb.cbox(hull, 5.0, 2.6, 17.5, 0, 1.1, -2.0, 0.12);
    sb.tbox(hull, 5.0, 5.2, 2.7, 0.18, 0.68, 0, 1.2, 9.3, H2, 0, 0, 0, -0.35);
    sb.box(fc(horror ? 0x8a2f25 : 0xfaf3e4, 0.35), 5.14, 0.3, 18.0, 0, 2.25, -1.8);
    sb.cbox(house, 4.0, 2.6, 4.6, 0, 3.7, -7.2, 0.08);
    sb.tbox(house, 4.8, 1.2, 3.2, 0.92, 0.88, 0, 5.5, -7.0);
    sb.gbox(horror ? S.accent : 0xffe8a0, 1.8, 4.2, 0.36, 0.14, 0, 5.6, -5.35);
    sb.cyl(fc(horror ? 0x14161c : 0xe8483a, 0.35), 0.72, 0.88, 2.6, 8, 0, 7.2, -8.2);
    for (let j = 0; j < 3; j++) sb.cbox(fc(pick(horror ? [0x2a2c34, 0x3a2428] : [0xffd84a, 0x3aa0c0, 0xff8a5a], (j * 0.37 + i * 0.2) % 1), 0.35), 4.2, 2.2, 3.8, 0, 3.5, j * 4.3 - 1.5, 0.06);
    if (horror) sb.gbox(0xff3a2a, 2, 0.4, 0.4, 0.4, 0, 8.8, -8.2);
    const m = sb.build(SHARED_TOON, { shadow: false }); far.add(m); movers.push({ kind: 'ship', m, off: (half + 74 + i * 26) * (i ? -1 : 1), axis: i, t: hash(i, seed) * 600, sp: 2.2 + i });
  }

  // everything but the movers and the bays is static: fix the matrices once
  const fix = (o) => { o.traverse((n) => { n.castShadow = false; n.receiveShadow = false; n.updateMatrix(); n.matrixAutoUpdate = false; nodes++; if (n.isMesh && n.geometry) { const g = n.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); };
  near.position.y = (!isWater && W.edgeInfo && W.edgeInfo.TH) || 0; // town levels: the streets beyond stand on the terrace (edge.js), so the buildings do too
  fix(near); fix(farMesh);
  for (const m of movers) m.m.traverse((n) => { n.matrixAutoUpdate = true; });
  for (const s of soft) s.m.matrixAutoUpdate = true;
  near.matrixAutoUpdate = false; near.updateMatrixWorld(true);

  // ------------------------------------------------------------------------------------------------ runtime
  const tmp = new THREE.Color();
  const setQuad = (T2, i, r, g, b) => { const a = T2.attr.array, o = i * 18; for (let k = 0; k < 18; k += 3) { a[o + k] = r; a[o + k + 1] = g; a[o + k + 2] = b; } };
  const lotAt = (x, z) => { for (const L of lots) if (L.row !== 'C' && Math.abs(x - L.x) < L.hx + 0.6 && Math.abs(z - L.z) < L.hz + 0.6) return L; return null; };
  const dark = col3(horror ? 0x050608 : 0x1a2028);
  const breakWin = (L, n = 1) => { const ch = chunkOf(L); if (!ch.attr || !L.wins.length) return false; for (let i = 0; i < n && L.wins.length; i++) { const j = Math.floor(Math.random() * L.wins.length); setQuad(ch, L.wins[j], dark[0], dark[1], dark[2]); L.wins.splice(j, 1); } ch.attr.needsUpdate = true; api.stats.broken += n; return true; };
  // a point in the air that the camera sees against the buildings rather than over the level
  const skyPoint = (fx0, fz0, y, out) => { for (let i = 0; i < 8; i++) { const sx = (Math.random() - 0.5) * 34, sy = (Math.random() - 0.5) * 17, gx = fx0 + CZ * sx - CX * sy * 2, gz = fz0 - CX * sx - CZ * sy * 2; if (sdf(gx, gz) > -11) continue; out.x = gx + CX * (y / TAN); out.z = gz + CZ * (y / TAN); out.y = y; return true; } return false; };
  const P3 = { x: 0, y: 0, z: 0 };
  let liveT = 0, evT = 3, ambT = 5, strayT = 0, boltT = 8, bolt = null, time0 = 0;
  const amb = (a, kind) => { // heard from beyond the edge: quiet, and never more than one at a time
    if (!a || !a.tone) return; const v = 0.035;
    if (a.bump && a.amb) a.bump(0, a.amb); // on the ambience bus: it hushes with the room when a fight is close, and gives up its voices first
    try {
      if (kind === 'bell') { const f = [523, 659, 784][Math.floor(Math.random() * 3)]; a.tone('sine', f, f, 1.6, v, { attack: 0.004 }); a.tone('sine', f * 2.01, f * 2, 0.9, v * 0.4); }
      else if (kind === 'gull') { for (let i = 0; i < 2; i++) a.tone('sine', 1500, 950, 0.22, v * 0.8, { t: i * 0.3, attack: 0.03 }); }
      else if (kind === 'traffic') a.noise(2.4, v * 0.9, { type: 'lowpass', f0: 240, f1: 520, attack: 0.9 });
      else if (kind === 'horn') { a.tone('sawtooth', 146, 146, 1.1, v * 0.5, { attack: 0.08, lp: 600 }); a.tone('sawtooth', 185, 185, 1.1, v * 0.4, { attack: 0.08, lp: 600 }); }
      else if (kind === 'wind') a.noise(3, v, { type: 'bandpass', f0: 380, f1: 760, q: 1.4, attack: 1.2 });
      else { a.tone('sine', 70, 38, 0.5, v * 1.6, { attack: 0.02 }); a.noise(0.5, v * 0.7, { type: 'lowpass', f0: 500, f1: 120, attack: 0.02 }); if (Math.random() < 0.5) for (let i = 0; i < 4; i++) a.noise(0.05, v * 0.5, { t: 0.5 + i * 0.09, type: 'bandpass', f0: 1400, q: 2 }); }
    } catch (e) { report('skyline:sound', e); /* sound is optional */ }
  };

  function collapse(B, game) {
    if (B.state) return; B.state = 1; B.t = 0; api.stats.collapsed++;
    const L = B.L, [gx, gz] = grad(B.x, B.z); let tx = B.x, tz = B.z, ok = false;
    for (let t = 2; t < 40 && !ok; t += 1) { const x = B.x + gx * t, z = B.z + gz * t; if (sdf(x, z) > 3) { for (const off of [0, 3.5, -3.5, 7, -7]) { const cx2 = x - gz * off, cz2 = z + gx * off; if (sdf(cx2, cz2) < 2.6 || !W.inside(cx2, cz2)) continue; const LAY = W.plan; /* (the reservation map: this read W.layout, which is the layout's NAME, so the test never ran and rubble came down on routes) */ if (LAY && LAY.blocks && LAY.blocks(cx2, cz2, 2.6)) continue; if (LAY && LAY.overlapsObstacle && LAY.overlapsObstacle({ x: cx2, z: cz2, r: 2.2 }, 0.4)) continue; tx = cx2; tz = cz2; ok = true; break; } if (!ok && t > 12) break; } }
    B.to = ok ? { x: tx, z: tz } : null; B.m.traverse((n) => { n.matrixAutoUpdate = true; });
    breakWin(L, 6);
    try { game.fx.shake(0.55); game.audio.play('explode', { vol: 0.55, size: 1.5 }); if (game.fx.wreck) game.fx.wreck(B.x + gx * 3, B.z + gz * 3, 3); } catch (e) { report('skyline:fallFx', e); /* effects are optional */ }
  }
  function settle(B, game) {
    B.state = 2; if (B.m.parent) B.m.parent.remove(B.m); B.m.traverse((n) => { if (n.geometry) n.geometry.dispose(); });
    if (!B.to) return;
    const rb = new Builder(P), wc = B.wall, dk = horror ? 0x1c1d22 : mixHex(wc, 0x6a6058, 0.5);
    rb.box(wc, 3, 0.9, 1.9, 0, 0.45, 0, 0.1, 0.3, 0.06); rb.box(dk, 2.2, 0.8, 1.6, 0.3, 1.05, -0.1, -0.2, -0.4, 0.14); rb.box(wc, 1.3, 0.6, 1, -0.9, 1.3, 0.3, 0.3, 0.9, -0.2); rb.box(dk, 0.9, 0.5, 0.8, 1.3, 0.3, 0.9, 0, 0.5, 0.3); rb.box(horror ? 0x3a3c46 : 0xfff4e4, 1.6, 0.2, 0.4, -0.2, 1.62, -0.3, 0.2, 0.2, 0.5);
    const m = rb.build(); m.position.set(B.to.x, 0, B.to.z); m.rotation.y = Math.random() * 6.28; scene.add(m);
    try { W.addObstacle({ x: B.to.x, z: B.to.z, hx: 1.7, hz: 1.3, h: 1.6, alive: true, hp: SKY.rubbleHp, kind: 'rubble', mesh: m, colors: [wc, dk] }); api.stats.cover++; game.fx.shake(0.4); game.audio.play('land', { vol: 0.7 }); if (game.fx.wreck) game.fx.wreck(B.to.x, B.to.z, 2.4); } catch (e) { report('skyline:rubble', e); }
  }

  const api = {
    theme: T.id, lots, bays, viaductY, groups: [near, farMesh], stats: { lots: lots.length, nodes, tris: Math.round(tris), live: live.e.length, broken: 0, collapsed: 0, cover: 0 },
    // scenery's own backdrop keeps only what is out on open water
    blocked(x, z, s) { return isWater ? s < -(SKY.waterGap - 2) : true; },
    // a blast near the edge shakes the fronts: windows go, and enough of it brings a bay down into the level
    blast(x, z, r, dmg, game) {
      if (sdf(x, z) > 14 + r) return;
      for (const B of bays) { if (B.state) continue; const d = Math.hypot(x - B.x, z - B.z), reach = r + 26; if (d < reach) { B.hp -= (dmg || 40) * (1 - d / reach); if (B.hp <= 0) collapse(B, game); } }
      const [gx, gz] = grad(x, z); for (let t = 6; t < 30; t += 2) { const L = lotAt(x - gx * t, z - gz * t); if (L) { breakWin(L, 2 + Math.floor(Math.random() * 3)); break; } }
    },
    // an enterable building that stands at the far edge gets storeys above it; they lift away with its roof
    annex(structs, game) {
      let best = null, bd = 13;
      for (const B of structs.buildings || []) { if (!B.roof || B.annex || B.noAnnex) continue; let t = 0; for (; t < 14; t += 1) if (sdf(B.x - CX * (B.hx + t), B.z - CZ * (B.hz + t)) < 0.5) break; if (t < bd) { bd = t; best = B; } }
      { const Q = structs.border; if (Q && Q.roof && !Q.annex && !Q.noAnnex) { best = Q; bd = Math.min(bd, 12, Q.bd ?? 12); } } // the building placed at the far edge on purpose (structures.js) is always the one
      if (!best) return null;
      const B = best, tb = { b: new Builder(P), wp: [], wc: [], attr: null }, L = { x: 0, z: 0, hx: B.hx * 0.92, hz: B.hz * 0.92, row: 'B', fogK: 0, wins: [], noLive: true }, H = Math.max(7, 15 - bd);
      const wall = pick(T.walls[ti], hash(B.x, B.z));
      tier(L, tb, 0, 0, L.hx, L.hz, 0.5, H, wall, false); tb.b.box(horror ? 0x3a3c46 : mixHex(wall, 0xffffff, 0.4), L.hx * 2 + 0.4, 0.5, L.hz * 2 + 0.4, 0, H + 0.25, 0); tb.b.box(pick(T.roofs[ti], 0.3), L.hx * 2 - 0.5, 0.12, L.hz * 2 - 0.5, 0, H + 0.54, 0);
      const m = tb.b.build(SHARED_TOON, { shadow: false }); if (tb.wp.length) m.add(winMesh(tb, false)); m.traverse((n) => { n.castShadow = false; });
      B.roof.add(m); B.annex = true; api.annexed = B; return B;
    },
    enterAnnex(B, game) {
      try { game.banner(['Back office: the petty cash is yours', 'RECORDS FLOOR // SALVAGE RECOVERED'], 'good', 1.8); for (let i = 0; i < 3; i++) game.pickups.drop(B.x + (i - 1) * 1.2, B.z + (i % 2) * 0.8, 40 + (game.tier || 0) * 6); game.audio.play('chime'); } catch (e) { report('skyline:reward', e); /* reward is optional */ }
    },
    update(dt, time, focus, fx, game, q, reduce) {
      time0 = time; const fx0 = focus ? focus.x : 0, fz0 = focus ? focus.z : 0;
      // the live quads: switching windows, people at them, pulsing wires, blinking beacons, fairy lights
      if (live.attr && (liveT -= dt) <= 0) {
        liveT = 0.12;
        for (const e of live.e) {
          let k = 1;
          if (e.kind === 'win') { if (Math.random() < 0.004) e.on = !e.on; k = e.on ? 1 : 0.06; }
          else if (e.kind === 'fig') { const s = Math.sin(time * 0.35 + e.ph); if (!e.of.on || s < 0.2) { setQuad(live, e.i, e.of.rgb[0] * (e.of.on ? 1 : 0.06), e.of.rgb[1] * (e.of.on ? 1 : 0.06), e.of.rgb[2] * (e.of.on ? 1 : 0.06)); continue; } }
          else if (e.kind === 'bead') { const w = (time * 1.5 - e.n * 0.28 + e.ph) % 4; k = w > 0 && w < 0.7 ? 1 : 0.16; }
          else if (e.kind === 'blink') k = (time * 0.8 + e.ph) % 1.6 < 0.5 ? 1 : 0.05;
          else if (e.kind === 'fairy') k = 0.6 + 0.4 * Math.sin(time * 2.2 + e.ph);
          setQuad(live, e.i, e.rgb[0] * k, e.rgb[1] * k, e.rgb[2] * k);
        }
        live.attr.needsUpdate = true;
      }
      for (const m of movers) {
        if (m.kind === 'wheel') m.m.rotation.z += m.sp * dt;
        else if (m.kind === 'beam') { const a = time * m.sp + m.ph; m.m.rotation.set(Math.sin(a) * 0.5, Math.PI / 4, Math.cos(a * 0.7) * 0.6); m.m.material.opacity = reduce ? 0.08 : 0.16 + 0.05 * Math.sin(time * 3 + m.ph); }
        else if (m.kind === 'ship') { m.t += dt * m.sp; const p = (m.t % 640) - 320; if (m.axis) { m.m.position.set(m.off, 0, p); m.m.rotation.y = 0; } else { m.m.position.set(p, 0, m.off); m.m.rotation.y = Math.PI / 2; } }
      }
      for (const s of soft) { if (s.kind === 'rain') { s.m.position.y = 16 - ((time * 9 + s.ph * 5) % 6); s.m.material.opacity = 0.1 + 0.08 * Math.sin(time * 1.3 + s.ph); } }
      // lightning walks along the cloud banks in the war layer
      if (horror && soft.length && !reduce) { if (bolt) { bolt.t += dt; const on = bolt.t < 0.07 || (bolt.t > 0.16 && bolt.t < 0.22); bolt.s.m.material.opacity = on ? 0.95 : bolt.s.base; bolt.s.m.material.color.set(on ? 0xdcecff : bolt.s.col); if (bolt.t > 0.3) { bolt = null; if (game && game.audio && Math.random() < 0.6) amb(game.audio, 'fight'); } } else if ((boltT -= dt) <= 0) { boltT = 6 + Math.random() * 10; const cl = soft.filter((s) => s.kind === 'cloud'); if (cl.length) bolt = { s: cl[Math.floor(Math.random() * cl.length)], t: 0 }; } }
      // distant events, placed where the camera sees them against the buildings and never over the fight
      if (fx && fx.glow && fx.glow.spawn && !reduce && (evT -= dt) <= 0) {
        evT = 2.6 + Math.random() * 4;
        if (!horror && (night > 0.15 || T.id === 'fairground' || T.id === 'seafront')) { // fireworks
          if (skyPoint(fx0, fz0, 15 + Math.random() * 8, P3)) { const c1 = pick([0xff5a7a, 0x4ac8ff, 0xffd84a, 0x8dff6a, 0xc890ff], Math.random()); for (let i = 0; i < 16; i++) { const a = i * 0.3927, sp = 5 + Math.random() * 2; fx.glow.spawn(P3.x, P3.y, P3.z, Math.cos(a) * sp * CZ, Math.sin(a) * sp, -Math.cos(a) * sp * CX, 0.7 + Math.random() * 0.4, 0.34, 0.05, 0xffffff, c1, 3, 1.4, 0, 2); } api.stats.events = (api.stats.events || 0) + 1; }
        } else if (horror) { // a pod comes down beyond the rooftops
          if (skyPoint(fx0, fz0, 20, P3)) { for (let i = 0; i < 7; i++) fx.glow.spawn(P3.x, P3.y + i * 1.1, P3.z, 0, -17, 0, 0.9, 0.5 - i * 0.05, 0.1, 0xffffff, i ? 0xff7a1a : S.accent, 0, 0, 0, 2.2); api.stats.events = (api.stats.events || 0) + 1; }
        }
      }
      if (game && game.audio && (ambT -= dt) <= 0) { ambT = 5 + Math.random() * 7; if (sdf(fx0, fz0) < 26) amb(game.audio, horror && Math.random() < 0.6 ? 'fight' : pick(T.amb, Math.random())); }
      // shots that leave the level put out a window where they would land
      strayT -= dt;
      if (game && game.proj && game.proj.list && strayT <= 0) {
        for (const p of game.proj.list) {
          if (p.team !== 0 || p.alive === false || p.dead || (p._skT !== undefined && time - p._skT < 2 && time >= p._skT)) continue;
          if (Math.abs(p.x) < half - 14 && Math.abs(p.z) < half - 14 && sdf(p.x, p.z) > 4) continue;
          if (sdf(p.x, p.z) > 1.5) continue;
          const sp = Math.hypot(p.vx || 0, p.vz || 0); if (sp < 1) continue; const dx = p.vx / sp, dz = p.vz / sp;
          if (sdf(p.x + dx * 2, p.z + dz * 2) > sdf(p.x, p.z)) continue; // heading back in
          p._skT = time;
          for (let t = 8; t < 60; t += 1.5) { const L = lotAt(p.x + dx * t, p.z + dz * t); if (!L) continue; if (L.row === 'A' && breakWin(L, 1)) { strayT = 0.2; try { const hx2 = p.x + dx * (t - 1), hz2 = p.z + dz * (t - 1); for (let i = 0; i < 4; i++) fx.glow.spawn(hx2, 1.5 + Math.random() * 4, hz2, (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.4, 0.14, 0.03, 0xffffff, horror ? 0xff78dc : 0xbfe8ff, 9, 0, 0, 1.4); if (game.audio.tone) game.audio.tone('triangle', 2600 + Math.random() * 900, 3900, 0.05, 0.03); } catch (e) { report('skyline:tone', e); /* optional */ } } break; }
          if (strayT > 0) break;
        }
      }
      // bays on their way down
      for (const B of bays) {
        if (B.state !== 1) continue; B.t += dt; const k = Math.min(1, B.t / 0.8), to = B.to || { x: B.x, z: B.z };
        B.m.position.set(B.x + (to.x - B.x) * k, B.y * (1 - k * k) + 0.7 * k + Math.sin(k * Math.PI) * 1.6 - (B.to ? 0 : 6 * k), B.z + (to.z - B.z) * k); B.m.rotation.x = k * 1.2 * (B.face ? 1 : 0); B.m.rotation.z = -k * 1.2 * (B.face ? 0 : 1);
        if (k >= 1) settle(B, game);
      }
    },
  };
  return api;
}
