// @ts-check
// Set dressing: what turns a level's bare floor and plain built pieces into a place.
//   terraceDress  a raised terrace's surface: boards, a mat and lantern posts (market); plate seams, a hazard border, a lit edge
//                 and a glowing floor grate (war). Drawn into the deck's own mesh.
//   warWall / warRoof   the war layer's buildings: hazard bands, panel seams, lit eaves, vents (they were blank dark boxes)
//   setDress      per mission, once, behind the loading screen (structures.js calls it when the level stands): value patches on
//                 bare ground, the boss arena's floor, the way to the Long Table, a lit marker by the drop point
//   stageTick     a hunted boss's arena floor is built at load and stood where the boss is due once that is known
// Rules it keeps (docs/PERFORMANCE.md): everything is built at load from the shared materials (two meshes a group, no new
// program, no light); nothing here is an obstacle: it is paint on the floor or small things no taller than a shin, so
// collision and the routes are exactly what they were.
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { makeRng } from '../core/util.js';
import { SCRIPT } from './scenery.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const AMBER = 0xe9b22a, INK = 0x1a1c20, CREAM = 0xfff4e0, TEAL = 0x3f9a92;
/** @param {number} a @param {number} b @param {number} t */
function mix(a, b, t) { const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255; return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t); }
// a flat band round a circle, as n short boxes (k > 0: lit)
function band(b, c, r, wid, y, n, k = 0, c2 = c) { const len = (TAU * r) / n + 0.02; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, col = i % 2 ? c2 : c; if (k) b.gbox(col, k, len, 0.02, wid, x, y, z, 0, -a + H, 0); else b.box(col, len, 0.02, wid, x, y, z, 0, -a + H, 0); } }

// ---------------------------------------------------------------------------------------------------------------------
// terraces (structures.js _deckMesh): local coordinates, origin at the deck's middle on the ground
export function terraceDress(b, d, C, war, game) {
  const hx = d.hx, hz = d.hz, y = d.y, w = hx * 2, l = hz * 2;
  const rampX = d.ramps[0] ? Math.sign(d.ramps[0].x - d.x) : 0, rampZ = d.ramps[1] ? Math.sign(d.ramps[1].z - d.z) : 0;
  const corners = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  if (war) {
    const P = (game.world && game.world.pal) || {}, glow = game.mission && game.mission.arena === 'bazaar' ? 0xff6a1a : (P.glow || 0x4affc8);
    for (let x = -hx + 2.2; x < hx - 0.6; x += 2.2) b.box(0x2b3039, 0.07, 0.02, l - 0.7, x, y + 0.011, 0);   // plate seams
    for (let z = -hz + 2.2; z < hz - 0.6; z += 2.2) b.box(0x2b3039, w - 0.7, 0.02, 0.07, 0, y + 0.012, z);
    const nx = Math.round(w / 0.7), nz = Math.round(l / 0.7);                                                    // a hazard border
    for (let i = 0; i < nx; i++) for (const s of [1, -1]) b.box(i % 2 ? AMBER : INK, w / nx, 0.02, 0.26, -hx + (i + 0.5) * (w / nx), y + 0.014, s * (hz - 0.36));
    for (let i = 1; i < nz - 1; i++) for (const s of [1, -1]) b.box(i % 2 ? AMBER : INK, 0.26, 0.02, l / nz, s * (hx - 0.36), y + 0.014, -hz + (i + 0.5) * (l / nz));
    b.box(INK, 2.9, 0.02, 2.9, 0, y + 0.016, 0); b.box(0x565e6e, 3.1, 0.02, 3.1, 0, y + 0.0155, 0);              // a floor grate, lit from below
    for (let k = -2; k <= 2; k++) b.gbox(glow, 1.5, 2.4, 0.02, 0.24, 0, y + 0.03, k * 0.52);
    b.box(0x2b3039, 0.14, 0.03, 2.7, 0, y + 0.04, 0);
    b.gbox(glow, 1.5, w - 0.6, 0.07, 0.05, 0, y - 0.34, hz + 0.02); b.gbox(glow, 1.5, 0.05, 0.07, l - 0.6, hx + 0.02, y - 0.34, 0); // a lit edge on the sides the camera sees
    for (const [sx, sz] of corners) { b.box(0x23272e, 0.22, 1.2, 0.22, sx * (hx - 0.1), y + 0.6, sz * (hz - 0.1)); b.gbox(glow, 2.0, 0.26, 0.12, 0.26, sx * (hx - 0.1), y + 1.26, sz * (hz - 0.1)); }
  } else {
    const n = Math.max(4, Math.round(w / 0.85)), pw = w / n;                                                      // boards
    for (let i = 0; i < n; i++) b.box(i % 2 ? 0xe6cfa2 : 0xd6b884, pw - 0.06, 0.02, l - 0.5, -hx + (i + 0.5) * pw, y + 0.011, 0);
    for (const s of [1, -1]) { b.box(C.trim, w - 0.1, 0.022, 0.2, 0, y + 0.014, s * (hz - 0.2)); b.box(C.trim, 0.2, 0.022, l - 0.1, s * (hx - 0.2), y + 0.0145, 0); } // a border
    const mw = Math.min(4.2, w * 0.42), ml = Math.min(3.2, l * 0.4);                                               // a mat in the cool accent
    b.box(CREAM, mw + 0.3, 0.02, ml + 0.3, 0, y + 0.018, 0); b.box(TEAL, mw, 0.02, ml, 0, y + 0.022, 0); b.box(CREAM, 1.0, 0.02, 1.0, 0, y + 0.026, 0, 0, Math.PI / 4, 0); b.box(0xe8a04a, 0.5, 0.02, 0.5, 0, y + 0.03, 0, 0, Math.PI / 4, 0);
    for (const [sx, sz] of corners) { const cx = sx * (hx - 0.1), cz = sz * (hz - 0.1); b.box(C.trim, 0.14, 1.7, 0.14, cx, y + 0.85, cz); b.gball(0xffe6a0, 1.5, 0.2, 0, cx, y + 1.86, cz); b.cone(TEAL, 0.3, 0.26, 6, cx, y + 2.16, cz); } // lantern posts on the rail's corners
    for (let k = 0; k < Math.round(w / 0.8); k++) { const px = -hx + 0.5 + k * 0.8; if (px > hx - 0.4 || (rampZ > 0 && Math.abs(px) < 2.3)) continue; b.box([TEAL, CREAM, 0xe8a04a][k % 3], 0.5, 0.4, 0.04, px, y - 0.34, hz + 0.02); } // a valance on the near sides
    for (let k = 0; k < Math.round(l / 0.8); k++) { const pz = -hz + 0.5 + k * 0.8; if (pz > hz - 0.4 || (rampX > 0 && Math.abs(pz) < 2.3)) continue; b.box([TEAL, CREAM, 0xe8a04a][k % 3], 0.04, 0.4, 0.5, hx + 0.02, y - 0.34, pz); }
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// stepped terraces and courts (world.js, world coordinates): the top level was one flat plate. Market: boards with a trim line
// and, on a terrace, a mat round its mast; war: plate seams, hazard dashes and a grate lit from below. All of it lies flat.
export function stepDress(b, f, P, war, tint) {
  for (const s of f.rects) {
    if (s.y !== f.y) continue;
    const long = s.hx >= s.hz, L = (long ? s.hx : s.hz) * 2 - 0.7, Wd = (long ? s.hz : s.hx) * 2 - 0.7, Y = s.y + 0.024;
    if (Wd < 0.8 || L < 1.6) continue;
    const put = (c, l, w, u, v, dy = 0) => b.box(c, long ? l : w, 0.02, long ? w : l, s.x + (long ? u : v), Y + dy, s.z + (long ? v : u));
    if (!war && f.kind === 'court' && L > 5 && Wd > 1.3) { // a court's bank is a long plain walk: a rug every few metres, a floor lantern and a cushion by each (all shin high, nothing to walk into)
      const m = Math.floor(L / 5.2), rw = Math.min(Wd - 0.5, 1.9);
      for (let i = 0; i < m; i++) {
        const u = -L / 2 + (i + 0.5) * (L / m), e = i % 2 ? 1 : -1, at = (du, dv) => [s.x + (long ? u + du : dv), s.z + (long ? dv : u + du)];
        put(CREAM, 2.7, rw + 0.2, u, 0, 0.006); put([TEAL, 0xb8475e, 0xe8a04a][i % 3], 2.4, rw - 0.04, u, 0, 0.012); put(CREAM, 0.5, Math.min(0.5, rw * 0.5), u, 0, 0.018);
        const [lx, lz] = at(1.75 * e, 0), [cx, cz] = at(-1.75 * e, e * Math.min(0.3, rw * 0.2));
        b.cyl(0x6a4632, 0.17, 0.21, 0.1, 6, lx, s.y + 0.08, lz); b.gball(0xffd27a, 1.6, 0.15, 0, lx, s.y + 0.3, lz, 1, 1.3, 1); b.cone(0x6a4632, 0.14, 0.1, 6, lx, s.y + 0.52, lz);
        b.cbox([0xb8475e, TEAL, 0xe8a04a][i % 3], 0.62, 0.18, 0.62, cx, s.y + 0.12, cz, 0.06, 0, 0.5, 0);
      }
    }
    const n = Math.max(2, Math.round(L / 1.5));
    for (let i = 1; i < n; i++) put(war ? 0x2b3039 : mix(P.stoneD, 0x6a4632, 0.3), 0.07, Wd, -L / 2 + (i / n) * L, 0);
    for (const q of [1, -1]) {
      if (war) { for (let i = 0; i < n; i += 2) put(AMBER, (L / n) * 0.5, 0.12, -L / 2 + ((i + 0.5) / n) * L, q * (Wd / 2 - 0.3)); }
      else put(mix(P.cloth2, CREAM, 0.25), L, 0.1, 0, q * (Wd / 2 - 0.24));
    }
  }
  const r = Math.min(2.7, f.hx - 1.3, f.hz - 1.3);
  if (f.kind === 'court' || r < 1.1) return;
  const Y = f.y + 0.046;
  if (war) {
    b.box(0x565e6e, r * 2 + 0.2, 0.02, r * 2 + 0.2, f.x, Y - 0.004, f.z); b.box(INK, r * 2, 0.02, r * 2, f.x, Y, f.z);
    for (let k = -2; k <= 2; k++) b.gbox(P.glow, 1.6, r * 2 - 0.5, 0.02, r * 0.2, f.x, Y + 0.016, f.z + k * r * 0.38);
    b.box(0x2b3039, 0.14, 0.03, r * 2 - 0.2, f.x, Y + 0.03, f.z);
  } else {
    b.box(CREAM, r * 2 + 0.3, 0.02, r * 2 + 0.3, f.x, Y - 0.004, f.z); b.box(mix(TEAL, tint, 0.2), r * 2, 0.02, r * 2, f.x, Y, f.z);
    b.box(CREAM, r * 0.9, 0.02, r * 0.9, f.x, Y + 0.006, f.z, 0, Math.PI / 4, 0);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// the war layer's buildings (structures.js _building). A wall section: lx by lz on plan (one of them is the wall's thickness).
export function warWall(b, C, lx, lz, ax, WALL_H) {
  const len = ax ? lz : lx, n = Math.max(2, Math.round(len / 0.6)), t = (ax ? lx : lz) + 0.07;
  for (let i = 0; i < n; i++) { const m = -len / 2 + (i + 0.5) * (len / n); b.box(i % 2 ? AMBER : INK, ax ? t : len / n, 0.16, ax ? len / n : t, ax ? 0 : m, 0.42, ax ? m : 0); } // a hazard band above the footing
  for (const s of [-1, 1]) b.box(0x2b3039, ax ? t : 0.06, WALL_H - 0.9, ax ? 0.06 : t, ax ? 0 : s * len * 0.32, WALL_H / 2 + 0.2, ax ? s * len * 0.32 : 0);              // panel seams
  b.gbox(C.glow, 1.2, ax ? t : len - 0.2, 0.05, ax ? len - 0.2 : t, 0, WALL_H - 0.24, 0);                                                                              // a lit line under the eave
}
// The roof: local coordinates, the slab's top at 0.3; hx, hz the building's half sizes (the slab overhangs by 0.45).
export function warRoof(b, C, hx, hz) {
  const w = hx * 2 + 0.9, l = hz * 2 + 0.9, nx = Math.round(w / 0.8), nz = Math.round(l / 0.8);
  for (let i = 0; i < nx; i++) b.box(i % 2 ? AMBER : INK, w / nx, 0.03, 0.3, -w / 2 + (i + 0.5) * (w / nx), 0.31, l / 2 - 0.2);   // hazard bands on the near eaves
  for (let i = 0; i < nz - 1; i++) b.box(i % 2 ? AMBER : INK, 0.3, 0.03, l / nz, w / 2 - 0.2, 0.312, -l / 2 + (i + 0.5) * (l / nz));
  b.gbox(C.glow, 1.3, w - 0.3, 0.07, 0.05, 0, 0.16, l / 2 + 0.01); b.gbox(C.glow, 1.3, 0.05, 0.07, l - 0.3, w / 2 + 0.01, 0.16, 0);    // lit eaves on the sides the camera sees
  for (const s of [-1, 1]) { const vx = s * hx * 0.5, vz = hz + 0.45 - 1.25; b.cbox(0x2a2f38, 1.3, 0.36, 0.8, vx, 0.48, vz, 0.04); for (let k = -1; k <= 1; k++) b.gbox(C.glow, 1.2, 0.26, 0.04, 0.6, vx + k * 0.38, 0.67, vz); } // two vents that glow
  b.box(0x565e6e, 0.06, 0.03, l - 1.2, -hx * 0.2, 0.314, 0); b.box(0x565e6e, 0.06, 0.03, l - 1.2, hx * 0.2, 0.314, 0);                // panel lines
}

// ---------------------------------------------------------------------------------------------------------------------
// the ground
// what a mission gets: patches = value patches on bare ground; ring = a floor for the arena in the middle; path = the way from
// the drop point to the middle; stage = a floor for a hunted boss, stood where it is due
const DRESS = {
  m2: { dock: 10 },
  m4: { stage: 9.5, edge: true },
  m5: { patches: 16, ring: 13.2 },
  m6: { patches: 10, warOnly: true },
  m8: { stage: 9.5 },
  m10: { patches: 14, ring: 9, path: true },
};

function patch(b, war, kind, col, w, l) {
  if (war) {
    b.box(col.plate, w, 0.02, l, 0, 0.012, 0); b.box(col.line, w - 0.3, 0.02, l - 0.3, 0, 0.016, 0); b.box(col.plate, w - 0.44, 0.02, l - 0.44, 0, 0.02, 0);
    if (kind === 0) { for (let k = -1; k <= 1; k++) b.gbox(col.glow, 1.4, Math.min(1.6, w * 0.4), 0.02, 0.14, 0, 0.03, k * 0.34); for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.box(col.line, 0.16, 0.03, 0.16, sx * (w / 2 - 0.36), 0.026, sz * (l / 2 - 0.36)); }
    else if (kind === 1) { const n = Math.max(3, Math.round(w / 0.6)); for (let i = 0; i < n; i++) b.box(i % 2 ? AMBER : INK, (w - 0.5) / n, 0.02, 0.34, -(w - 0.5) / 2 + (i + 0.5) * ((w - 0.5) / n), 0.026, l / 2 - 0.42); b.box(col.line, w * 0.5, 0.02, 0.1, 0, 0.026, -l * 0.12); b.box(col.line, 0.1, 0.02, l * 0.4, 0, 0.0265, -l * 0.12); }
    else { b.box(col.line, 0.08, 0.02, l - 0.5, 0, 0.026, 0); b.box(col.line, w - 0.5, 0.02, 0.08, 0, 0.0265, 0); b.gbox(col.glow, 1.3, 0.3, 0.02, 0.3, w / 2 - 0.5, 0.03, -l / 2 + 0.5); }
  } else {
    if (kind === 0) { b.box(col.light, w, 0.02, l, 0, 0.012, 0); b.box(col.deep, w - 0.36, 0.02, l - 0.36, 0, 0.016, 0); b.box(col.light, w - 0.8, 0.02, l - 0.8, 0, 0.02, 0); b.box(col.accent, 0.9, 0.02, 0.9, 0, 0.024, 0, 0, Math.PI / 4, 0); } // a rug of paving
    else if (kind === 1) { const nx = Math.max(2, Math.round(w / 1.1)), nz = Math.max(2, Math.round(l / 1.1)); b.box(col.deep, w + 0.2, 0.02, l + 0.2, 0, 0.012, 0); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.box((i + j) % 2 ? col.light : col.mid, w / nx - 0.06, 0.02, l / nz - 0.06, -w / 2 + (i + 0.5) * (w / nx), 0.017, -l / 2 + (j + 0.5) * (l / nz)); } // a chequer
    else { const r = Math.min(w, l) * 0.5; b.cyl(col.deep, r, r, 0.02, 20, 0, 0.012, 0); b.cyl(col.light, r - 0.22, r - 0.22, 0.02, 20, 0, 0.016, 0); b.cyl(col.mid, r * 0.55, r * 0.55, 0.02, 16, 0, 0.02, 0); b.cyl(col.accent, r * 0.2, r * 0.2, 0.02, 10, 0, 0.024, 0); } // a round inset
  }
}

// A boss arena's floor, r across, drawn at the builder's origin.
function stageFloor(b, war, col, r, dark = false) {
  if (war) {
    b.cyl(col.plate, r, r, 0.02, 40, 0, 0.012, 0); b.cyl(col.plate2, r * 0.62, r * 0.62, 0.02, 32, 0, 0.016, 0);
    band(b, AMBER, r - 0.3, 0.42, 0.02, 48, 0, INK); band(b, col.glow, r - 0.72, 0.1, 0.022, 40, 1.5);
    band(b, col.line, r * 0.62, 0.12, 0.024, 36);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; b.box(col.line, 0.1, 0.02, r * 0.3, Math.cos(a) * r * 0.79, 0.021, Math.sin(a) * r * 0.79, 0, -a + H, 0); }
  } else {
    // (dark: a hunted boss's floor is a dark patch, so a bright boss stands out on it; the open arena's is a tone of the floor)
    const body = dark ? col.deep2 : mix(col.deep, col.light, 0.34), spoke = dark ? mix(col.deep2, 0x1e1e26, 0.28) : mix(col.deep, col.light, 0.1);
    b.cyl(CREAM, r, r, 0.02, 40, 0, 0.012, 0); b.cyl(body, r - 0.3, r - 0.3, 0.02, 40, 0, 0.016, 0);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; if (i % 2) b.box(spoke, 0.02 + r * 0.5, 0.02, r * 0.26, Math.cos(a) * r * 0.62, 0.02, Math.sin(a) * r * 0.62, 0, -a, 0); } // a trivet's spokes
    band(b, CREAM, r * 0.36, 0.18, 0.024, 28); band(b, col.accent, r - 0.75, 0.16, 0.024, 44, 0, CREAM);
    b.cyl(spoke, r * 0.2, r * 0.2, 0.02, 16, 0, 0.022, 0);
  }
}

// Dock dressing for the ground round a drop point (market): a net spread to dry, a coil of rope with a buoy, fish crates.
// Shin high at most and nothing solid: it is walked over.
function dock(b, kind) {
  const ROPE = 0xc9a66b, WOOD = 0xb9824e, RED = 0xe8503a;
  if (kind === 0) {
    b.box(0xd8c8a0, 2.7, 0.02, 2.7, 0, 0.012, 0);
    for (let i = -3; i <= 3; i++) { b.box(0x7a6a52, 0.06, 0.02, 2.6, i * 0.4, 0.018, 0); b.box(0x7a6a52, 2.6, 0.02, 0.06, 0, 0.0185, i * 0.4); }
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { b.cyl(sx * sz > 0 ? RED : CREAM, 0.14, 0.14, 0.1, 8, sx * 1.36, 0.07, sz * 1.36); }
    b.torus(ROPE, 0.34, 0.07, 1.7, 0.07, 0.4);
  } else if (kind === 1) {
    b.torus(ROPE, 0.56, 0.1, 0, 0.1, 0); b.torus(ROPE, 0.4, 0.1, 0, 0.22, 0); b.torus(ROPE, 0.26, 0.09, 0, 0.33, 0);
    b.ball(RED, 0.3, 1, 1.05, 0.28, 0.35); b.torus(CREAM, 0.3, 0.05, 1.05, 0.28, 0.35); b.cyl(0x4a4a52, 0.05, 0.05, 0.16, 6, 1.05, 0.6, 0.35);
    b.ball(TEAL, 0.24, 1, -0.9, 0.22, 0.7); b.torus(CREAM, 0.24, 0.045, -0.9, 0.22, 0.7);
  } else {
    for (const [x, z, ry, c] of [[0, 0, 0.2, WOOD], [1.05, 0.5, -0.3, 0xa87444]]) {
      b.cbox(c, 1.0, 0.3, 0.7, x, 0.15, z, 0.03, 0, ry, 0); b.box(0xe8f4f8, 0.84, 0.06, 0.54, x, 0.31, z, 0, ry, 0);
      for (let k = -1; k <= 1; k++) b.ball(k ? 0x9ab4c4 : 0xf0a090, 0.13, 0, x + k * 0.26, 0.37, z + (k ? 0.06 : -0.05), 1.7, 0.55, 0.8);
    }
    b.box(0x8a6a4a, 1.5, 0.05, 0.12, 0.4, 0.03, -0.75, 0, 0.5, 0);
  }
}

// Kitchen dressing round a hunted boss's floor (market): a band of two-tone tiles outside the disc and, on it, pots, sacks
// and crates no higher than a shin. The floor is stood wherever the boss is due, so nothing here is solid.
function kitchenEdge(b, col, r) {
  const COPPER = 0xb87333, R1 = r + 0.82;
  band(b, CREAM, R1, 1.36, 0.014, 40, 0, mix(TEAL, CREAM, 0.45)); band(b, col.accent, r + 1.6, 0.14, 0.018, 48, 0, CREAM);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.31, x = Math.cos(a) * R1, z = Math.sin(a) * R1, k = i % 4;
    if (k === 0) { b.cyl(COPPER, 0.36, 0.32, 0.4, 10, x, 0.2, z); b.cyl(0xd89858, 0.38, 0.38, 0.05, 10, x, 0.42, z); b.ball(0x4a3a30, 0.07, 0, x, 0.49, z); for (const s of [1, -1]) b.box(0x4a3a30, 0.1, 0.05, 0.16, x + Math.cos(a + H) * 0.4 * s, 0.34, z + Math.sin(a + H) * 0.4 * s, 0, -a, 0); } // a stockpot
    else if (k === 1) { b.ball(0xf4ead8, 0.4, 1, x, 0.24, z, 1, 0.62, 0.85); b.box(0xc8a878, 0.2, 0.06, 0.2, x, 0.48, z); b.box(TEAL, 0.5, 0.02, 0.2, x, 0.26, z + 0.34, 0.5, 0, 0); } // a sack of flour
    else if (k === 2) { b.cbox(0xb9824e, 0.9, 0.3, 0.6, x, 0.15, z, 0.03, 0, -a, 0); for (let j = -1; j <= 1; j++) b.ball([0xe8503a, 0x7ab648, 0xe8a04a][j + 1], 0.15, 0, x + Math.cos(a + H) * j * 0.24, 0.36, z + Math.sin(a + H) * j * 0.24); } // a crate of veg
    else { b.cyl(0x6a4632, 0.5, 0.5, 0.05, 12, x, 0.03, z); b.cyl(COPPER, 0.3, 0.26, 0.14, 10, x, 0.12, z); b.box(0x4a3a30, 0.6, 0.04, 0.07, x + Math.cos(a) * 0.4, 0.2, z + Math.sin(a) * 0.4, 0, -a, 0); } // a pan on a trivet
  }
}

export function setDress(game, S) {
  const W = game.world, m = game.mission; if (!W || !m || game.bare || m.bare) return null;
  const D = DRESS[m.id]; if (!D) return null;
  const war = !!Theme.idx, P = W.pal || {}, scr = (SCRIPT[m.seed] || SCRIPT[11])[war ? 1 : 0], R = makeRng(m.seed * 613 + 7);
  const hot = m.arena === 'bazaar' ? 0xff6a1a : scr.accent;
  const col = war
    ? { plate: mix(P.metalD ?? 0x33383f, 0x0c0e12, 0.35), plate2: mix(P.metalD ?? 0x33383f, 0x5a6272, 0.3), line: mix(P.metal ?? 0x5a6272, 0x8a94a8, 0.25), glow: hot }
    : { light: mix(P.stone ?? 0xe8dcc8, 0xffffff, 0.35), mid: mix(P.stone ?? 0xe8dcc8, scr.ink, 0.16), deep: mix(P.stoneD ?? 0xb8a890, scr.ink, 0.42), deep2: mix(mix(P.stoneD ?? 0xb8a890, scr.ink, 0.42), 0x2a2a34, 0.22), accent: scr.accent };
  const sp = S.spawn || { x: 0, z: 12.5 }, c = W.center || [0, 0], plan = W.plan;
  const flatAt = (x, z) => !(W.stepAt && W.stepAt(x, z) > 0) && (!W.sdf || W.sdf(x, z) > 1.5) && !(plan && (plan.at(x, z) & (2 | 4)));
  const clearOf = (x, z, r) => { // level ground, off the tram and the gates, clear of what is built and of the dash lanes
    for (const [ox, oz] of [[0, 0], [r, r], [r, -r], [-r, r], [-r, -r]]) { if (!flatAt(x + ox, z + oz) || (W.inLane && W.inLane(x + ox, z + oz))) return false; }
    for (const u of S.used) if (Math.abs(u.x - x) < u.hx + r + 1 && Math.abs(u.z - z) < u.hz + r + 1) return false;
    if (Math.hypot(x - c[0], z - c[1]) < 7 + r) return false;
    for (const o of W.obstacles) if (o.alive && (o.hp === undefined || o.wall || o.gate) && Math.abs(o.x - x) < o.hx + r * 0.7 && Math.abs(o.z - z) < o.hz + r * 0.7) return false;
    return true;
  };
  const out = /** @type {any} */ ({ stage: null, group: null });
  const b = new Builder(P);
  const ringR = D.ring || 0, mid = { x: 0, z: 0 }; // (the arena in the middle of these levels is the level's own middle: the centrepiece stands off it)
  if (!D.warOnly || war) {
    // ---- value patches: paving insets where the floor ran on bare (seeded: the same on every play of a layer)
    const done = [];
    for (let t = 0, n = 0; t < 400 && n < (D.patches || 0); t++) {
      const a = R() * TAU, q = 7 + Math.sqrt(R()) * 30, base = t % 3 ? sp : mid, x = Math.round(base.x + Math.cos(a) * q), z = Math.round(base.z + Math.sin(a) * q), w = 3 + Math.floor(R() * 3) * 1.1, l = 2.6 + Math.floor(R() * 3) * 1.1, kind = Math.floor(R() * 3), r = Math.max(w, l) / 2;
      if (Math.hypot(x - sp.x, z - sp.z) < 3.5 + r || (ringR && Math.hypot(x - mid.x, z - mid.z) < ringR + r + 1.5) || !clearOf(x, z, r)) continue;
      if (D.path && Math.abs(x - sp.x) < r + 3 && z < sp.z + 2 && z > mid.z) continue;
      let hit = false; for (const p of done) if (Math.hypot(p[0] - x, p[1] - z) < p[2] + r + 3.5) { hit = true; break; } if (hit) continue;
      b.at(x, 0, z, 0); patch(b, war, kind, col, w, l); done.push([x, z, r]); n++;
    }
    // ---- the arena's floor: the fight in the middle has a stage
    if (ringR) { b.at(mid.x, 0, mid.z, 0); stageFloor(b, war, col, ringR); }
    // ---- the way in: a runner from the drop point to the middle, candles along it (war: a lit approach lane)
    if (D.path) {
      const dx = mid.x - sp.x, dz = mid.z - sp.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, yaw = Math.atan2(ux, uz), len = L - ringR - 1.2, t0 = 1.6;
      if (len > 6) {
        const carpet = war ? 0x1c1820 : 0x8a3a6a, edge = war ? AMBER : 0xf0d090;
        for (let t = t0; t < len - 0.01; t += 1.2) { // in tiles, so a step or the tram line cuts it cleanly
          const x = sp.x + ux * (t + 0.6), z = sp.z + uz * (t + 0.6), k = Math.round((t - t0) / 1.2); if (!flatAt(x, z)) continue;
          b.at(x, 0, z, yaw);
          b.box(edge, 3.3, 0.02, 1.21, 0, 0.026, 0); b.box(carpet, 2.8, 0.02, 1.21, 0, 0.03, 0);
          if (war) { for (const s of [1, -1]) b.gbox(AMBER, 1.5, 0.08, 0.02, 1.1, s * 1.56, 0.036, 0); if (k % 2 === 0) for (const s of [1, -1]) b.box(AMBER, 0.9, 0.02, 0.16, s * 0.3, 0.034, 0, 0, s * -0.7, 0); }
          else if (k % 2 === 0) { b.box(edge, 0.7, 0.02, 0.7, 0, 0.034, 0, 0, Math.PI / 4, 0); b.box(carpet, 0.36, 0.02, 0.36, 0, 0.038, 0, 0, Math.PI / 4, 0); }
          if (k % 2 === 1) for (const s of [1, -1]) { // a candle each side (war: a marker stud): shin high, nothing to walk into
            if (war) { b.box(0x23272e, 0.22, 0.14, 0.22, s * 1.95, 0.07, 0); b.gbox(AMBER, 2.0, 0.14, 0.08, 0.14, s * 1.95, 0.18, 0); }
            else { b.cyl(0xf0d090, 0.2, 0.24, 0.08, 8, s * 1.95, 0.04, 0); b.cyl(0xfff6e8, 0.1, 0.1, 0.34, 6, s * 1.95, 0.25, 0); b.gball(0xffd27a, 1.8, 0.1, 0, s * 1.95, 0.5, 0, 1, 1.4, 1); }
          }
        }
      }
    }
  }
  // ---- dock dressing round the drop point (market)
  if (D.dock && !war) {
    const done = [];
    for (let t = 0, n = 0; t < 300 && n < D.dock; t++) {
      const a = R() * TAU, q = 5 + R() * 13, x = sp.x + Math.cos(a) * q, z = sp.z + Math.sin(a) * q, yaw = R() * TAU;
      if (!clearOf(x, z, 1.7)) continue;
      let hit = false; for (const p of done) if (Math.hypot(p[0] - x, p[1] - z) < 4.2) { hit = true; break; } if (hit) continue;
      b.at(x, 0, z, yaw); dock(b, n % 3); done.push([x, z]); n++;
    }
  }
  b.at(0, 0, 0, 0);
  const add = (g) => { g.userData.keepOutside = true; g.userData.dyn = true; g.traverse((o) => { o.castShadow = false; }); game.scene.add(g); return g; };
  out.group = add(b.build(undefined, { shadow: false }));
  // ---- a hunted boss's arena floor: built now, stood where the boss is due when the director has chosen the place (stageTick)
  if (D.stage) { const sb = new Builder(P); stageFloor(sb, war, col, D.stage, true); if (D.edge && !war) kitchenEdge(sb, col, D.stage); const g = add(sb.build(undefined, { shadow: false })); g.visible = false; g.position.set(0, -40, 0); out.stage = { group: g, on: false, r: D.stage }; }
  game.setDress = out;
  return out;
}

// Called a few times a second (structures.js): one comparison once the floor is down.
export function stageTick(game) {
  const st = game.setDress && game.setDress.stage; if (!st || st.on) return;
  const at = game.obj && game.obj.bossAt; if (!at || !isFinite(at.x) || !isFinite(at.z)) return;
  st.on = true; st.group.position.set(at.x, 0, at.z); st.group.visible = true;
}
