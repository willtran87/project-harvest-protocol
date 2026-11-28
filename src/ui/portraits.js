// Dialogue portraits, drawn on a 64x64 pixel grid and scaled up by CSS (image-rendering: pixelated).
// Everything is painted into small pixel layers: rounded forms are shaded with a five-step, hue-shifted ramp and an
// ordered dither, lit from the upper left; each figure gets a dark outline taken from its own colours; then it is set on
// a background that belongs to the layer being looked at (market or war).
// The six moods the script uses (bright, concerned, shock, skeptical, resolved, angry) plus overconfident and glitch move
// the eyes, lids, brows, mouth and (where there are any) ears of whoever is talking.
import './story.css';
import { Theme } from '../core/theme.js';

const S = 64, N = S * S;
const num = (c) => (typeof c === 'number' ? c : parseInt(String(c || '#888888').replace('#', ''), 16) || 0);
const cb = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
const pack = (r, g, b) => (cb(r) << 16) | (cb(g) << 8) | cb(b);
const mix = (a, b, k) => pack((a >> 16) + (((b >> 16) - (a >> 16)) * k), ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * k), (a & 255) + (((b & 255) - (a & 255)) * k));
const mul = (c, k) => pack((c >> 16) * k, ((c >> 8) & 255) * k, (c & 255) * k);
// dark to light in five steps; shadows lean towards `cool`, highlights towards `warm`
const ramp = (base, cool = 0x2a2040, warm = 0xfff2c8) => { const b = num(base); return [mix(mul(b, 0.4), cool, 0.35), mix(mul(b, 0.68), cool, 0.18), b, mix(b, warm, 0.3), mix(b, warm, 0.58)]; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;

// ---- the pixel layer being painted ----
let L = null;
const fresh = () => new Int32Array(N).fill(-1);
function put(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < S && y < S) L[y * S + x] = c; }
function get(x, y) { return x >= 0 && y >= 0 && x < S && y < S ? L[y * S + x] : -1; }
function rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); }
// a rounded form. r is one colour, or a ramp to shade it as a ball lit from the upper left
function ball(cx, cy, rx, ry, r, o = {}) {
  const flat = !Array.isArray(r), n = flat ? 0 : r.length - 1;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny; if (d > 1) continue;
    if (o.clip && !o.clip(x, y)) continue;
    if (flat) { put(x, y, r); continue; }
    const v = (-nx * 0.42 - ny * 0.6 + Math.sqrt(1 - d) * 0.68) * (o.k ?? 1) + (o.b ?? 0);
    put(x, y, r[Math.max(0, Math.min(n, Math.round((v * 0.5 + 0.5) * n + dith(x, y) * (o.d ?? 0.85))))]);
  }
}
// a filled polygon; c is a colour or (x, y) => colour
function poly(pts, c) {
  let y0 = 99, y1 = -99; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const xs = [], yy = y + 0.5;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) put(x, y, typeof c === 'function' ? c(x, y) : c);
  }
}
function line(x0, y0, x1, y1, c, w = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; if (w > 1) rect(Math.round(x), Math.round(y), w, w, c); else put(x, y, c); }
}
// paint into a new layer, then give what was painted an outline made from its own edge colours
function figure(fn, k = 0.3) {
  const keep = L, me = (L = fresh()); fn(); L = keep;
  const out = me.slice();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (me[y * S + x] >= 0) continue;
    const a = x > 0 ? me[y * S + x - 1] : -1, b = x < S - 1 ? me[y * S + x + 1] : -1, c = y > 0 ? me[(y - 1) * S + x] : -1, d = y < S - 1 ? me[(y + 1) * S + x] : -1;
    const nb = a >= 0 ? a : b >= 0 ? b : c >= 0 ? c : d;
    if (nb >= 0) out[y * S + x] = mix(mul(nb, k), 0x140c1c, 0.35);
  }
  for (let i = 0; i < N; i++) if (out[i] >= 0) L[i] = out[i];
}
// a wall: two colours dithered top to bottom
function wall(top, bottom) { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(x, y, y / S + dith(x, y) * 0.5 > 0.5 ? bottom : top); }
// market: bunting across the top. war: conduit, a strip light and two indicator lamps
function backdrop(war, tint, t = 0) {
  const a = num(tint);
  if (!war) {
    wall(mix(a, 0xffffff, 0.25), mix(a, 0xf0b070, 0.22));
    const flags = [0xd8553a, 0xf2c14a, 0x6fb89a, 0xe58aa8, 0x7aa8d8];
    for (let i = 0; i < 8; i++) { const x = i * 9 - 2, sag = Math.round(3 - Math.abs(i - 3.5) * 0.7), c = flags[i % 5]; for (let j = 0; j < 5; j++) rect(x + j + 1 - (j > 2 ? j - 2 : 0) + (j > 2 ? j - 2 : 0), 2 + sag + j, Math.max(1, 6 - j * 2 + (j > 2 ? 0 : 0)), 1, j === 0 ? mix(c, 0xffffff, 0.3) : c); }
    for (let x = 0; x < S; x++) put(x, 1 + Math.round(3 - Math.abs(x / 9 - 3.6) * 0.7), 0x8a5a3a);
  } else {
    wall(mix(a, 0x0c1416, 0.82), mix(a, 0x05090a, 0.9));
    for (const x of [5, 18, 47, 58]) { rect(x, 0, 2, S, mix(a, 0x0a1012, 0.9)); rect(x, 0, 1, S, mix(a, 0x1c2a2c, 0.8)); }
    rect(22, 2, 20, 2, mix(a, 0x9fd8c8, 0.75)); rect(22, 4, 20, 1, mix(a, 0x2a4a44, 0.8));
    put(50, 9, Math.sin(t * 2.1) > 0 ? 0xe8a23a : 0x5a3f18); put(50, 12, 0x3ddc84); put(12, 10, 0x2ee6ff);
  }
}

// ---- a living face: eyes with lids, brows and a mouth for each mood ----
// lids: [inner, outer] share of the eye the upper lid covers; brow: [inner dy, outer dy, thickness]
const MOODS = {
  bright: { open: 1.1, lid: [0, 0], low: 0.2, pup: 1.15, brow: [-2, -1, 1] },
  concerned: { open: 1, lid: [0, 0.38], low: 0, pup: 1, brow: [-3, 0, 2], gy: 0.6 },
  shock: { open: 1.3, lid: [0, 0], low: 0, pup: 0.55, brow: [-4, -4, 1], wide: 1 },
  skeptical: { open: 1, lid: [0.44, 0.44], low: 0.15, pup: 0.9, brow: [1, 1, 2], gx: 1, odd: { lid: [0, 0], low: 0, brow: [-4, -5, 2] } },
  resolved: { open: 1, lid: [0.3, 0.26], low: 0, pup: 1, brow: [1, 0, 2] },
  angry: { open: 1, lid: [0.6, 0.05], low: 0.1, pup: 0.75, brow: [2, -2, 2] },
  overconfident: { shut: 1, brow: [-2, -1, 1] },
  glitch: { open: 1, lid: [0.1, 0.34], low: 0, pup: 0.95, brow: [-2, 0, 2], gx: -1.2 },
  plain: { open: 1, lid: [0.08, 0.08], low: 0, pup: 1, brow: [0, 0, 1] },
};
const moodOf = (m) => MOODS[m] || MOODS.plain;
// one eye. sg = -1 for the eye on the left of the picture. o: ink, white, iris, skin (lid colour), tired, slit, noBrow
function eye(cx, cy, w, h, mood, sg, o, blink) {
  let M = moodOf(mood); if (M.odd && sg > 0) M = { ...M, ...M.odd };
  const ink = o.ink, skin = o.skin, browC = o.brow ?? ink, rx = w / 2 + (M.wide ? 0.5 : 0), ry = (h / 2) * (M.open || 1), tired = o.tired || 0;
  if (!o.noBrow && M.brow) { // brows first, so a low brow sits behind the lid line
    const by = cy - ry - 2.5, xi = cx - sg * (rx + 0.5), xo = cx + sg * (rx + 1);
    for (let k = 0; k < M.brow[2]; k++) line(xi, by + M.brow[0] + k, xo, by + M.brow[1] + k, browC);
  }
  if (M.shut || blink) { // a closed curve: pleased when it arches, a blink when it is flat
    for (let dx = -Math.floor(rx); dx <= Math.floor(rx); dx++) { const u = dx / rx, y = cy + (blink && !M.shut ? 0.5 : -1.5 + u * u * 2.6); put(cx + dx, y, ink); if (M.shut) put(cx + dx, y + 1, Math.abs(u) > 0.6 ? ink : skin); }
    return;
  }
  const ir = Math.min(rx, ry) * (o.irisK ?? 0.78), gx = (M.gx || 0) * (o.gaze ?? 1), gy = M.gy || 0, pr = ir * 0.58 * (M.pup || 1);
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; if (nx * nx + ny * ny > 1) continue;
    const across = (sg * nx + 1) / 2, cover = Math.min(0.85, M.lid[0] + (M.lid[1] - M.lid[0]) * across + tired), v = (ny + 1) / 2; // across: 0 at the inner corner
    if (v < cover) { put(x, y, v > cover - 1.2 / (ry * 2) ? ink : skin); continue; }
    if (v > 1 - (M.low || 0)) { put(x, y, skin); continue; }
    const top = (nx * nx) + ((y - 0.5 - cy) / ry) ** 2 > 1; // the upper rim is always inked
    const dx = x + 0.5 - cx - gx, dy = y + 0.5 - cy - gy, dd = Math.hypot(dx, o.slit ? dy * 0.8 : dy);
    let c = o.white ?? 0xffffff;
    if (dd <= ir) c = dy < -ir * 0.2 ? mul(o.iris, 0.78) : o.iris;
    if (Math.hypot(o.slit ? dx * 1.9 : dx, dy) <= pr) c = o.pupil ?? ink;
    if (top && cover <= 0.02) c = ink;
    put(x, y, c);
  }
  if (!(M.lid[0] > 0.4 && M.lid[1] > 0.4)) { put(cx + gx - ir * 0.5, cy + gy - ir * 0.45, 0xffffff); if (M.pup > 1.1) put(cx + gx + ir * 0.45, cy + gy + ir * 0.4, 0xffffff); }
  if (tired) for (let dx = -Math.floor(rx) + 1; dx < rx - 1; dx++) put(cx + dx, cy + ry + 1.2, o.bag ?? mul(skin, 0.8));
}
// a mouth. w is its half width
function mouth(cx, y, w, mood, o) {
  const ink = o.ink, tongue = o.tongue ?? 0xe0705a, teeth = 0xfff8ec;
  if (mood === 'bright') { for (let dx = -w; dx <= w; dx++) { const u = dx / w, d = Math.round((1 - u * u) * (w * 0.75)); put(cx + dx, y, ink); for (let k = 1; k <= d; k++) put(cx + dx, y + k, k === d ? ink : k >= d - 1 - (w > 4 ? 1 : 0) && Math.abs(u) < 0.7 ? tongue : mul(tongue, 0.45)); } put(cx - w - 1, y - 1, ink); put(cx + w + 1, y - 1, ink); }
  else if (mood === 'overconfident') { for (let dx = -w; dx <= w; dx++) put(cx + dx, y + Math.round((1 - (dx / w) ** 2) * 2) - (dx > w * 0.3 ? 1 : 0), ink); put(cx + w + 1, y - 2, ink); }
  else if (mood === 'shock') { ball(cx, y + 2, Math.max(2, w * 0.55), Math.max(2.5, w * 0.7), ink); ball(cx, y + 2.6, Math.max(1, w * 0.3), Math.max(1.2, w * 0.38), mul(tongue, 0.55)); }
  else if (mood === 'angry') { rect(cx - w, y, w * 2 + 1, 3, ink); for (let dx = -w + 1; dx < w; dx++) put(cx + dx, y + 1, (dx + w) % 2 ? teeth : mul(teeth, 0.8)); put(cx - w - 1, y + 2, ink); put(cx + w + 1, y + 2, ink); put(cx - w - 1, y + 3, ink); put(cx + w + 1, y + 3, ink); }
  else if (mood === 'concerned' || mood === 'glitch') { for (let dx = -w + 1; dx <= w - 1; dx++) put(cx + dx, y + 1 + Math.round(((dx / w) ** 2) * 2), ink); }
  else if (mood === 'skeptical') { line(cx - w, y + 2, cx + w - 2, y + 1, ink); put(cx + w - 1, y, ink); put(cx + w, y - 1, ink); }
  else if (mood === 'resolved') { rect(cx - w, y + 1, w * 2 + 1, 1, ink); put(cx - w - 1, y + 2, ink); put(cx + w + 1, y + 2, ink); rect(cx - 1, y + 3, 3, 1, o.under ?? ink); }
  else for (let dx = -w + 1; dx <= w - 1; dx++) put(cx + dx, y + 1 - Math.round(((dx / w) ** 2) * 1.2) + 1, ink);
}

// ---- Tabs ----
// Market: a ginger kitchen cat in a red neckerchief. War (T.A.B.S.): the same cat seen plainly - fur gone to ash, the
// same neckerchief faded under a harness strap, a headset, one notched ear, eye bags. Worn, steady, and on your side.
const EARS = { bright: [0, -1, 0, -1], shock: [-1, -2, 1, -2], concerned: [-4, 3, 4, 3], glitch: [-3, 2, 5, 4], angry: [-6, 5, 6, 5], skeptical: [0, 0, 5, 3], resolved: [1, 0, -1, 0], overconfident: [-1, 0, 1, 0], plain: [0, 0, 0, 0] };
function cat(t, mood, war, o = {}) {
  const F = ramp(war ? 0x9c8f82 : 0xf0a04a, war ? 0x16222a : 0x6a2a3a), D = war ? 0x5e544c : 0xc56f24, MZ = ramp(war ? 0xd6cdc0 : 0xfde6c2, war ? 0x2a343c : 0x9a5a4a, 0xffffff);
  const ink = war ? 0x15181c : 0x3a2418, pink = war ? 0x9a6f6a : 0xf2a090, iris = war ? 0xe8a23a : 0xd98a26;
  const e = EARS[mood] || EARS.plain, blink = Math.sin(t * 1.9) > 0.985 && mood !== 'shock';
  const bob = mood === 'bright' ? Math.round(Math.sin(t * 5) * 0.6) : mood === 'shock' ? -1 : 0;
  figure(() => {
    // shoulders, then the neckerchief
    ball(32, 66 + bob, 23, 13, F);
    const K = ramp(war ? 0x8e4c40 : 0xd8553a, 0x3a1626);
    poly([[15, 53 + bob], [49, 53 + bob], [46, 59 + bob], [32, 62 + bob], [18, 59 + bob]], (x, y) => K[y - bob < 55 ? 3 : y - bob > 58 ? 1 : 2]);
    poly([[28, 58 + bob], [36, 58 + bob], [38, 64], [26, 64]], (x, y) => K[x < 31 ? 2 : 1]);
    if (!war) for (const [x, y] of [[20, 56], [26, 55], [38, 55], [44, 56], [31, 61], [34, 63]]) put(x, y + bob, 0xfff4e0);
    if (war) { poly([[40, 52 + bob], [45, 52 + bob], [58, 64], [52, 64]], 0x2c3432); put(47, 58 + bob, 0x8a9a94); rect(29, 58 + bob, 5, 4, 0x2c3432); rect(30, 59 + bob, 3, 2, 0xe8a23a); } // harness strap and an amber tag
    if (war) { for (let a = 3.2; a < 6.25; a += 0.03) rect(32 + Math.cos(a) * 23.5, 31 + bob + Math.sin(a) * 21, 2, 2, a > 4.4 && a < 5 ? 0x4a5854 : 0x2f3a37); } // headset band, behind the ears
    // ears: outer, then the pink inside
    for (const sg of [-1, 1]) {
      const tx0 = 32 + sg * 20 + e[sg < 0 ? 0 : 2], ty = 4 + e[sg < 0 ? 1 : 3] + bob, bx0 = 32 + sg * 21, bx1 = 32 + sg * 7;
      poly(sg < 0 ? [[tx0, ty], [bx1, 20 + bob], [bx0, 30 + bob]] : [[tx0, ty], [bx0, 30 + bob], [bx1, 20 + bob]], (x, y) => F[sg < 0 ? (x < tx0 + 3 ? 3 : 2) : (x > tx0 - 1 ? 1 : 2)]);
      const ix = tx0 - sg * 2, iy = ty + 6;
      poly(sg < 0 ? [[ix, iy], [bx1 - sg * 4, 22 + bob], [bx0 - sg * 4, 27 + bob]] : [[ix, iy], [bx0 - sg * 4, 27 + bob], [bx1 - sg * 4, 22 + bob]], (x, y) => (y > 22 + bob ? mul(pink, 0.8) : pink));
      if ((war || o.worn) && sg > 0) poly([[tx0 + 4, ty + 7], [tx0 - 4, ty + 11], [tx0 + 4, ty + 15]], -1); // the notch
    }
    // head, cheek fluff, tabby marks
    ball(32, 34 + bob, 22, 18, F);
    for (const sg of [-1, 1]) { poly([[32 + sg * 20, 38 + bob], [32 + sg * 27, 42 + bob], [32 + sg * 19, 45 + bob]], F[sg < 0 ? 3 : 1]); poly([[32 + sg * 19, 43 + bob], [32 + sg * 25, 48 + bob], [32 + sg * 16, 49 + bob]], F[sg < 0 ? 2 : 1]); }
    for (const [x, y0, h] of [[26, 17, 5], [31, 16, 7], [36, 17, 5]]) { rect(x, y0 + bob, 2, h, D); put(x, y0 + h + bob, D); }
    for (const sg of [-1, 1]) for (const [y, w] of [[35, 5], [39, 4]]) rect(sg < 0 ? 11 : 53 - w, y + bob, w, 2, D);
    // muzzle, nose
    ball(32, 45 + bob, 10.5, 6.5, MZ); ball(32, 49 + bob, 6, 3.5, MZ, { b: -0.25 });
    rect(30, 39 + bob, 4, 2, pink); rect(31, 41 + bob, 2, 1, mul(pink, 0.8)); put(30, 39 + bob, mix(pink, 0xffffff, 0.5));
    if (war) { line(13, 23 + bob, 19, 29 + bob, 0xd9c2b6); line(14, 23 + bob, 20, 29 + bob, mul(F[1], 0.9)); } // an old scar through the left brow
    const eo = { ink, iris, skin: mix(F[1], F[2], 0.6), white: war ? 0xf4ecd8 : 0xffffff, tired: war ? 0.14 : 0, bag: war ? F[0] : undefined, irisK: 0.92, slit: 0, brow: war ? 0x4a423c : 0x9a4f18 };
    eye(21.5, 32 + bob, 10, 9, mood, -1, eo, blink); eye(42.5, 32 + bob, 10, 9, mood, 1, eo, blink);
    // a cat's mouth hangs off the nose
    const my = 43 + bob, m = mood === 'glitch' ? 'concerned' : mood;
    put(31, 42 + bob, ink); put(32, 42 + bob, ink);
    if (m === 'bright') mouth(32, my, 5, 'bright', { ink });
    else if (m === 'shock') mouth(32, my + 1, 4, 'shock', { ink });
    else if (m === 'angry') { mouth(32, my + 1, 5, 'angry', { ink }); }
    else if (m === 'overconfident') { for (const sg of [-1, 1]) for (let i = 0; i < 5; i++) put(32 - 0.5 + sg * (i + 0.5), my + [1, 2, 2, 1, 0][i] - (sg > 0 && i > 2 ? 1 : 0), ink); }
    else if (m === 'concerned') { for (let dx = -4; dx <= 3; dx++) put(32 + dx, my + 2 + (Math.abs(dx + 0.5) > 2.5 ? 1 : 0), ink); }
    else if (m === 'skeptical') { line(28, my + 2, 34, my + 1, ink); put(35, my, ink); put(36, my - 1, ink); }
    else if (m === 'resolved') { rect(27, my + 1, 10, 1, ink); put(26, my + 2, ink); put(37, my + 2, ink); }
    else for (const sg of [-1, 1]) for (let i = 0; i < 4; i++) put(32 - 0.5 + sg * (i + 0.5), my + [1, 2, 2, 1][i], ink);
    if (war) { ball(8.5, 36 + bob, 4.5, 7.5, ramp(0x3a4643, 0x0a1014, 0xbfe0d8)); rect(7, 33 + bob, 2, 6, 0x1c2422); } // earcup
    if (mood === 'concerned' && !war) { put(52, 22 + bob, 0x9fd8f0); rect(51, 23 + bob, 3, 2, 0x9fd8f0); put(51, 23 + bob, 0xffffff); } // a bead of worry
  });
  // whiskers, and the boom mic with its lit tip, sit over the outline
  const wc = war ? 0xd8d2c8 : 0xfff6e4, droop = mood === 'concerned' || mood === 'glitch' ? 2 : mood === 'angry' ? -2 : mood === 'bright' ? -1 : 0;
  for (const sg of [-1, 1]) for (const [dy, len] of [[-2, 13], [1, 14], [4, 12]]) line(32 + sg * 13, 45 + bob + dy * 0.6, 32 + sg * (13 + len), 44 + bob + dy * 1.8 + droop, wc);
  if (war) { line(9, 43 + bob, 13, 51 + bob, 0x2f3a37); line(13, 51 + bob, 21, 54 + bob, 0x2f3a37); const on = Math.sin(t * 3) > -0.6; rect(21, 53 + bob, 3, 3, on ? 0x4ad8ff : 0x1f6a80); if (on) put(22, 54 + bob, 0xd8f8ff); }
}

// ---- a frame's head: the player, and Line 22 ----
// The helmet takes the frame's own paint (A body, B trim, G glow) and the shape of the species its head part belongs to.
const ALIAS = { std: 'tortoise', radar: 'bat', heavy: 'tiger', sniper: 'seal' };
const speciesOf = (head) => { const h = String(head || 'head_std').replace(/^head_/, ''); return ALIAS[h] || h; };
// the eyes are lit shapes on the visor glass; (dx, dy) from the eye's centre, sg as for eye()
const LED = {
  bright: (dx, dy) => Math.abs(dy - (-2.2 + dx * dx * 0.24)) < 1.15 && Math.abs(dx) <= 4,
  overconfident: (dx, dy) => Math.abs(dy - (-1.6 + dx * dx * 0.2)) < 1.05 && Math.abs(dx) <= 4,
  concerned: (dx, dy, sg) => (dx / 3.6) ** 2 + (dy / 2.9) ** 2 <= 1 && dy >= -3.4 + (sg * dx + 4) * 0.5,
  angry: (dx, dy, sg) => (dx / 4.2) ** 2 + (dy / 2.9) ** 2 <= 1 && dy >= -3 + (-sg * dx + 4) * 0.62,
  shock: (dx, dy) => { const d = (dx / 4.3) ** 2 + (dy / 3.9) ** 2; return d <= 1 && d >= 0.42; },
  skeptical: (dx, dy, sg) => (sg < 0 ? Math.abs(dy - 1) < 0.9 && Math.abs(dx) <= 4 : (dx / 3.8) ** 2 + ((dy + 1) / 3) ** 2 <= 1),
  resolved: (dx, dy) => Math.abs(dy) < 1.4 && Math.abs(dx) <= 4.2 && !(Math.abs(dx) > 3.6 && Math.abs(dy) > 0.6),
  glitch: (dx, dy, sg) => (dx / 3.6) ** 2 + (dy / 2.9) ** 2 <= 1 && ((dy + 9) % 3 | 0) !== 0,
  plain: (dx, dy) => (dx / 3.6) ** 2 + (dy / 2.9) ** 2 <= 1,
};
function topper(sp, A, B, G, y0) { // what stands above and beside the helmet: drawn before it, so the helmet overlaps the roots
  const ear = (h, w, out, tip) => { for (const sg of [-1, 1]) { const bx = 32 + sg * 12, tx = 32 + sg * (12 + out); poly(sg < 0 ? [[tx, y0 - h], [bx + w, y0 + 6], [bx - w, y0 + 10]] : [[tx, y0 - h], [bx + w, y0 + 10], [bx - w, y0 + 6]], (x, y) => (tip && y < y0 - h + tip ? B[2] : A[sg < 0 ? 3 : 1])); poly(sg < 0 ? [[tx + 1, y0 - h + 5], [bx + w - 3, y0 + 6], [bx - w + 3, y0 + 8]] : [[tx - 1, y0 - h + 5], [bx + w - 3, y0 + 8], [bx - w + 3, y0 + 6]], A[0]); } };
  const round = (r, x, y) => { for (const sg of [-1, 1]) { ball(32 + sg * x, y0 + y, r, r, A); ball(32 + sg * x, y0 + y + 0.5, r * 0.55, r * 0.55, B, { b: -0.2 }); } };
  const antenna = (len, sway, knob) => { for (const sg of [-1, 1]) { line(32 + sg * 8, y0 + 4, 32 + sg * (8 + sway), y0 - len, A[1]); line(32 + sg * 9, y0 + 4, 32 + sg * (9 + sway), y0 - len, A[3]); if (knob) ball(32 + sg * (8.5 + sway), y0 - len, knob, knob, B); } };
  switch (sp) {
    case 'fox': ear(15, 6, 3, 5); break;
    case 'bat': ear(17, 8, 7, 0); break;
    case 'tiger': ear(8, 6, 4, 0); for (const x of [25, 31, 37]) rect(x, y0 - 1, 2, 5, A[0]); break;
    case 'cheetah': ear(7, 5, 5, 0); break;
    case 'lynx': ear(11, 5, 4, 0); for (const sg of [-1, 1]) line(32 + sg * 16, y0 - 11, 32 + sg * 18, y0 - 16, A[0]); break;
    case 'badger': ear(6, 5, 6, 0); rect(29, y0 - 2, 6, 14, 0xf4ecdc); break;
    case 'hare': for (const sg of [-1, 1]) { ball(32 + sg * 9, y0 - 6, 4.5, 13, A); ball(32 + sg * 9, y0 - 5, 2, 9, B, { b: -0.2 }); } break;
    case 'hamster': round(6, 16, 3); break;
    case 'koala': round(9.5, 19, 6); break;
    case 'capybara': round(4, 15, 2); break;
    case 'beaver': round(4.5, 16, 3); break;
    case 'otter': round(4, 17, 4); break;
    case 'mammoth': round(10, 22, 14); ball(32, y0 + 2, 9, 6, A); break;
    case 'sheep': for (const [x, y, r] of [[20, 2, 7], [28, -2, 7], [37, -2, 7], [45, 2, 7], [32, 0, 8]]) ball(x, y0 + y, r, r, ramp(0xf4efe4, 0x6a6a8a)); for (const sg of [-1, 1]) ball(32 + sg * 22, y0 + 13, 5, 3, A); break;
    case 'yeti': for (let i = 0; i < 9; i++) poly([[14 + i * 4, y0 + 8], [18 + i * 4, y0 + 8], [16 + i * 4 + (i - 4) * 0.8, y0 - 6 - (i % 2) * 3]], ramp(0xeef2f4, 0x5a6a8a)[i % 2 ? 3 : 2]); break;
    case 'ram': for (const sg of [-1, 1]) { ball(32 + sg * 19, y0 + 9, 8, 8, B); ball(32 + sg * 19, y0 + 9, 4.5, 4.5, B[0]); ball(32 + sg * 20, y0 + 10, 2, 2, B[3]); } break;
    case 'goat': for (const sg of [-1, 1]) { poly([[32 + sg * 7, y0 + 5], [32 + sg * 13, y0 + 4], [32 + sg * 19, y0 - 13]], B[sg < 0 ? 3 : 1]); ball(32 + sg * 22, y0 + 14, 5, 2.5, A); } break;
    case 'rhino': ear(6, 4, 5, 0); break;
    case 'giraffe': for (const sg of [-1, 1]) { rect(32 + sg * 7 - 1, y0 - 9, 3, 12, A[2]); ball(32 + sg * 7 + 0.5, y0 - 10, 3, 3, B); ball(32 + sg * 21, y0 + 10, 5.5, 3, A); } break;
    case 'boar': ear(7, 5, 6, 0); break;
    case 'owl': ear(9, 5, 7, 4); break;
    case 'rooster': for (const [x, r] of [[26, 4.5], [32, 6], [38, 4.5]]) ball(x, y0 - 1 - (x === 32 ? 3 : 0), r, r + 1, ramp(0xd8372a, 0x4a1030)); break;
    case 'crab': for (const sg of [-1, 1]) { rect(32 + sg * 8 - 1, y0 - 7, 2, 10, A[1]); ball(32 + sg * 8, y0 - 8, 3, 3, ramp(0xf4f0e6)); put(32 + sg * 8, y0 - 8, 0x14161c); ball(32 + sg * 25, y0 + 22, 6, 7, A); poly([[32 + sg * 25, y0 + 15], [32 + sg * 28, y0 + 22], [32 + sg * 23, y0 + 21]], A[0]); } break;
    case 'lobster': antenna(16, 12, 0); for (const sg of [-1, 1]) ball(32 + sg * 25, y0 + 24, 5, 8, A); rect(31, y0 - 6, 2, 8, A[3]); break;
    case 'prawn': antenna(17, 15, 0); poly([[30, y0 + 3], [34, y0 + 3], [32, y0 - 11]], B[3]); break;
    case 'mantis': antenna(14, 6, 0); for (const sg of [-1, 1]) ball(32 + sg * 19, y0 + 9, 6, 7, B); break;
    case 'caterpillar': antenna(9, 3, 2.2); break;
    case 'axolotl': for (const sg of [-1, 1]) for (const [a, l] of [[-0.9, 13], [-0.35, 14], [0.2, 12]]) { const x1 = 32 + sg * (19 + Math.cos(a) * l), y1 = y0 + 16 + Math.sin(a) * l; line(32 + sg * 18, y0 + 16, x1, y1, B[2], 2); ball(x1 + 0.5, y1 + 0.5, 2, 2, B[3]); } break;
    case 'newt': case 'salamander': for (let i = 0; i < 5; i++) poly([[24 + i * 4, y0 + 3], [28 + i * 4, y0 + 3], [26 + i * 4, y0 - 4 + Math.abs(i - 2) * 2]], B[i % 2 ? 2 : 3]); break;
    case 'basilisk': poly([[22, y0 + 4], [42, y0 + 4], [46, y0 - 10], [38, y0 - 5], [33, y0 - 14], [28, y0 - 6], [20, y0 - 9]], (x, y) => B[(x >> 1) % 2 ? 2 : 3]); break;
    case 'chameleon': poly([[20, y0 + 6], [44, y0 + 6], [38, y0 - 12], [30, y0 - 9]], (x, y) => A[x < 30 ? 3 : 1]); break;
    case 'gecko': case 'frog': for (const sg of [-1, 1]) { ball(32 + sg * 12, y0 + 1, 7, 7, A); ball(32 + sg * 12, y0 + 1, 4, 4, ramp(0xf6f0d8)); rect(32 + sg * 12 - (sp === 'gecko' ? 0 : 1), y0 - 1, sp === 'gecko' ? 1 : 3, sp === 'gecko' ? 5 : 3, 0x14161c); } break;
    case 'cobra': ball(32, y0 + 22, 30, 24, A); ball(32, y0 + 22, 25, 20, B, { b: -0.2 }); break;
    case 'shark': poly([[27, y0 + 4], [41, y0 + 4], [39, y0 - 13]], (x, y) => A[x < 34 ? 3 : 1]); break;
    case 'kraken': for (const sg of [-1, 1]) for (const k of [0, 1]) { const x = 32 + sg * (20 + k * 5); for (let i = 0; i < 14; i++) ball(x + Math.sin(i * 0.6 + k) * 2 * sg, y0 + 22 + i * 1.6, 2.6 - i * 0.1, 2.6 - i * 0.1, i % 3 ? A : B); } break;
    case 'porcupine': for (let i = 0; i < 11; i++) { const a = -2.6 + i * 0.21; line(32 + Math.cos(a) * 12, y0 + 12 + Math.sin(a) * 10, 32 + Math.cos(a) * 26, y0 + 12 + Math.sin(a) * 23, i % 2 ? 0xf4ecd8 : A[0], 2); } break;
    case 'dodo': case 'penguin': case 'goose': for (const sg of [-1, 1]) poly([[32 + sg * 3, y0 + 3], [32 + sg * 8, y0 + 3], [32 + sg * 9, y0 - 5]], A[sg < 0 ? 3 : 1]); break;
    default: break;
  }
}
function frame(t, mood, paint, head, o = {}) {
  const A = ramp(num(paint && paint.A !== undefined ? paint.A : 0x8fb86a), 0x1c2038), B = ramp(num(paint && paint.B !== undefined ? paint.B : 0xd8553a), 0x241430), G = num(paint && paint.G !== undefined ? paint.G : 0x6ff2ff);
  const war = Theme.idx, sp = speciesOf(head), steel = ramp(0x565c68, 0x14182a), bone = ramp(0xf4ecd8, 0x6a5a6a);
  const dy = mood === 'shock' ? -2 : mood === 'concerned' ? 1 : mood === 'bright' ? Math.round(Math.sin(t * 5) * 0.6) : 0, hy = 31 + dy, y0 = hy - 19;
  const shell = /tortoise|armadillo|oyster|golem/.test(sp), wide = /mammoth|walrus|golem|rhino|yeti/.test(sp), slim = /cobra|python|viper|mantis|newt|gecko|hare/.test(sp);
  const rx = wide ? 22 : slim ? 18 : 20, ry = 18;
  figure(() => {
    // shoulders, collar
    ball(32, 70, 31, 15, steel); for (const sg of [-1, 1]) { ball(32 + sg * 25, 62, 10, 8, A); rect(32 + sg * 25 - 1, 55, 3, 9, B[2]); }
    rect(23, 50 + dy, 18, 6, steel[1]); rect(23, 50 + dy, 18, 1, steel[3]); for (const x of [26, 31, 36]) rect(x, 52 + dy, 2, 3, steel[0]);
    topper(sp, A, B, G, y0);
    if (o.toque) { const W = ramp(0xf6f2ea, 0x6a6a8a, 0xffffff); for (const [x, r] of [[21, 8], [32, 9.5], [43, 8]]) ball(x, y0 - 5 - (x === 32 ? 2 : 0), r, r, W); rect(18, y0 - 1, 28, 7, W[2]); }
    // helmet
    ball(32, hy, rx, ry, A);
    poly([[32 - rx + 3, hy + 6], [32 + rx - 3, hy + 6], [32 + rx - 9, hy + 21], [32 - rx + 9, hy + 21]], (x, y) => A[x < 24 ? 2 : x > 42 ? 0 : 1]); // jaw
    if (o.toque) { const W = ramp(0xf6f2ea, 0x6a6a8a, 0xffffff); rect(15, y0 + 2, 34, 5, W[3]); rect(15, y0 + 6, 34, 1, W[1]); for (const x of [20, 26, 32, 38, 44]) rect(x, y0 + 2, 1, 4, W[1]); } // the band of the toque sits on the brow
    else if (shell) { for (let i = -2; i <= 2; i++) line(32 + i * 7, y0 + 2 + Math.abs(i), 32 + i * 9, y0 + 12, A[0]); line(13, y0 + 12, 51, y0 + 12, A[0]); if (sp === 'golem') for (let x = 14; x < 50; x++) put(x, y0 + 6 + (((x >> 1) % 2) ? 1 : 0), 0xfff8ec); }
    else rect(30, y0 + 1, 4, 9, B[2]), rect(30, y0 + 1, 1, 9, B[3]); // crest stripe in the trim colour
    if (sp === 'giraffe' || sp === 'cheetah' || sp === 'salamander') for (const [x, y] of [[17, 24], [45, 22], [20, 42], [44, 43], [38, 15], [25, 15]]) ball(x, y + dy, 2, 1.6, sp === 'cheetah' ? A[0] : B[1]);
    if (sp === 'armadillo') for (const y of [y0 + 5, y0 + 8]) line(15, y + 2, 49, y + 2, A[0]);
    if (sp === 'penguin' || sp === 'badger') ball(32, hy + 10, 12, 9, bone, { b: -0.1 });
    // visor: a dark band, glass, and a sheen
    const vy = hy - 1, glass = mix(G, 0x06080c, 0.86), led = mix(G, 0xffffff, mood === 'angry' ? 0.1 : 0.45), ledC = mood === 'angry' ? mix(led, 0xff5a3a, 0.45) : led;
    ball(32, vy, rx - 3, 8.5, 0x14161c); ball(32, vy, rx - 4.5, 7, glass);
    for (let i = 0; i < 7; i++) put(18 + i, vy - 5 + (i >> 2), mix(glass, 0xffffff, 0.3));
    const blink = Math.sin(t * 1.7 + 1) > 0.985 && mood !== 'shock', test = LED[mood] || LED.plain, lit = [];
    for (const sg of [-1, 1]) { const ex = 32 + sg * 8; for (let j = -4; j <= 4; j++) for (let i = -5; i <= 5; i++) if (blink ? j === 0 && Math.abs(i) <= 4 : test(i, j, sg)) lit.push([ex + i, vy + j]); }
    for (const [x, y] of lit) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (get(x + a, y + b) === glass) put(x + a, y + b, mix(glass, ledC, 0.42));
    for (const [x, y] of lit) put(x, y, ledC);
    if (sp === 'seal') { for (let a = 0; a < 6.3; a += 0.2) put(40 + Math.cos(a) * 7, vy + Math.sin(a) * 6.5, 0xe8c86a); line(46, vy + 4, 49, vy + 14, 0xe8c86a); } // the tasting monocle
    // jaw plate and mouth grille
    const my = hy + 13, dark = 0x101216;
    rect(24, my - 2, 16, 8, B[1]); rect(24, my - 2, 16, 1, B[3]); rect(24, my + 5, 16, 1, B[0]);
    if (mood === 'shock') { ball(32, my + 2, 3.5, 3.5, dark); put(31, my + 1, mix(G, dark, 0.5)); }
    else if (mood === 'angry') { rect(26, my, 12, 4, dark); for (let x = 27; x < 37; x += 2) rect(x, my + 1, 1, 2, 0xff6a4a); }
    else if (mood === 'bright' || mood === 'overconfident') { for (let dx = -5; dx <= 5; dx++) { const y = my + 1 + Math.round((1 - (dx / 5) ** 2) * 2.4); put(32 + dx, y, dark); put(32 + dx, y - 1, Math.abs(dx) < 5 ? led : dark); } }
    else if (mood === 'concerned') { for (let dx = -4; dx <= 4; dx++) put(32 + dx, my + 1 + Math.round(((dx / 4) ** 2) * 2), dark); }
    else if (mood === 'skeptical') { line(27, my + 3, 35, my + 1, dark); put(36, my, dark); put(37, my, dark); }
    else if (mood === 'resolved') { rect(26, my + 1, 12, 2, dark); rect(26, my + 4, 12, 1, B[0]); }
    else for (const x of [27, 30, 33, 36]) rect(x, my, 2, 4, dark);
    for (const sg of [-1, 1]) { ball(32 + sg * (rx - 4), hy + 9, 2, 2, steel); } // cheek bolts
    // what the species adds to the face
    if (/owl|penguin|rooster/.test(sp)) { poly([[28, hy + 7], [36, hy + 7], [32, hy + 14]], ramp(0xf2a53a, 0x5a2a1a)[3]); line(32, hy + 8, 32, hy + 13, 0xb8701e); }
    if (sp === 'dodo') { poly([[26, hy + 6], [38, hy + 6], [37, hy + 16], [30, hy + 19], [28, hy + 14]], (x, y) => ramp(0xe8c06a, 0x5a3a1a)[x < 31 ? 3 : 2]); rect(29, hy + 15, 4, 2, 0x8a5a2a); }
    if (sp === 'goose') { ball(32, hy + 11, 9, 4, ramp(0xf28a2a, 0x5a2a1a)); line(24, hy + 11, 40, hy + 11, 0x8a4a12); }
    if (sp === 'rooster') ball(32, hy + 18, 3, 4, ramp(0xd8372a, 0x4a1030));
    if (sp === 'boar') { ball(32, hy + 9, 7, 5, A, { b: 0.15 }); rect(29, hy + 8, 2, 2, dark); rect(34, hy + 8, 2, 2, dark); for (const sg of [-1, 1]) poly([[32 + sg * 9, hy + 14], [32 + sg * 12, hy + 13], [32 + sg * 13, hy + 4]], bone[3]); }
    if (sp === 'walrus') { for (const sg of [-1, 1]) { poly([[32 + sg * 4, hy + 14], [32 + sg * 8, hy + 14], [32 + sg * 7, hy + 30]], bone[sg < 0 ? 4 : 2]); for (const [x, y] of [[11, 10], [14, 12], [11, 13]]) put(32 + sg * x, hy + y, dark); } }
    if (sp === 'mammoth') { for (const sg of [-1, 1]) poly([[32 + sg * 8, hy + 13], [32 + sg * 12, hy + 12], [32 + sg * 17, hy + 27], [32 + sg * 13, hy + 22]], bone[sg < 0 ? 4 : 2]); for (let i = 0; i < 9; i++) ball(32 + Math.sin(i * 0.5) * 1.5, hy + 12 + i * 2.4, 4 - i * 0.2, 2, A, { b: i % 2 ? -0.2 : 0.1 }); }
    if (sp === 'rhino') poly([[28, hy + 9], [36, hy + 9], [33, hy - 6]], (x, y) => bone[x < 32 ? 4 : 2]);
    if (sp === 'beaver' || sp === 'hamster' || sp === 'hare' || sp === 'capybara') { rect(30, my + 4, 2, 4, 0xfff8ec); rect(33, my + 4, 2, 4, 0xfff8ec); }
    if (sp === 'shark') for (let x = 23; x < 41; x += 3) poly([[x, hy + 9], [x + 3, hy + 9], [x + 1.5, hy + 12]], 0xfff8ec);
    if (sp === 'viper' || sp === 'python' || sp === 'cobra') { line(32, my + 6, 32, my + 10, 0xd8372a); put(31, my + 11, 0xd8372a); put(33, my + 11, 0xd8372a); if (sp === 'viper') for (const sg of [-1, 1]) rect(32 + sg * 5, my + 6, 1, 4, 0xfff8ec); }
    if (sp === 'goat') poly([[29, hy + 21], [35, hy + 21], [32, hy + 29]], bone[2]);
    if (sp === 'ram' || sp === 'sheep') ball(32, y0 + 4, 9, 4, ramp(0xf4efe4, 0x6a6a8a));
    if (/otter|seal|tiger|lynx|cheetah|fox|hamster/.test(sp)) for (const sg of [-1, 1]) for (const k of [0, 1]) line(32 + sg * 10, hy + 12 + k * 2, 32 + sg * 17, hy + 11 + k * 4, bone[3]);
    if (sp === 'oyster') { for (let i = -3; i <= 3; i++) line(32 + i * 5, y0 + 1, 32 + i * 7, y0 + 11, A[3]); ball(32, my + 1, 2.5, 2.5, 0xfdf6ff); put(31, my, 0xffffff); }
    if (sp === 'chameleon') for (const sg of [-1, 1]) { ball(32 + sg * 17, hy - 2, 5, 5, A); put(32 + sg * 18, hy - 2, dark); }
    if (o.scorch) for (const [x, y, r] of [[18, hy - 9, 4], [45, hy + 9, 5], [40, hy - 12, 3], [22, hy + 12, 3]]) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r && dith(x + i, y + j) + 0.5 > Math.hypot(i, j) / r - 0.1 && get(x + i, y + j) >= 0 && get(x + i, y + j) !== glass) put(x + i, y + j, mix(get(x + i, y + j), 0x1a1410, 0.62));
    if (o.kerchief) { const K = ramp(0xd8553a, 0x3a1626); poly([[20, 53 + dy], [44, 53 + dy], [41, 58 + dy], [32, 63], [23, 58 + dy]], (x, y) => K[y < 55 + dy ? 3 : 2]); put(27, 56 + dy, 0xfff4e0); put(36, 56 + dy, 0xfff4e0); put(32, 59 + dy, 0xfff4e0); }
  });
  if (war && o.headset) { line(32 - rx, hy + 4, 32 - rx + 4, hy + 16, 0x2f3a37); line(32 - rx + 4, hy + 16, 23, hy + 19, 0x2f3a37); rect(22, hy + 18, 3, 3, 0x4ad8ff); }
}

// ---- the Chorus ----
// Before mission 9: grown guests down both sides of a long table, all turned to you, blinking out of step.
// After it: the same table and the same chairs, and what sits in them is small. Hatchlings, holding on to each other.
function chorus(t, mood, known) {
  const war = Theme.idx, pink = war ? 0xff78dc : 0xc48aff, cloth = ramp(war ? 0x4a2a48 : 0xfff4ea, war ? 0x12060f : 0x8a6aa8), skin = ramp(war ? 0xf0b8d4 : 0xffe2c0, war ? 0x3a1030 : 0x8a4a6a);
  const down = ramp(war ? 0xe8d49a : 0xffe9a8, war ? 0x3a1030 : 0xa8684a), ink = war ? 0x26081e : 0x4a2a44, robe = ramp(war ? 0x7a3a70 : 0xd8b4f0, war ? 0x12060f : 0x5a3a7a);
  wall(war ? 0x1a0d18 : 0xfbe6ee, war ? 0x0c060b : 0xf2cfe0);
  // a row of lamps / the lattice overhead, receding
  for (let i = 0; i < 5; i++) { const x = 32 + (i - 2) * 11, y = 3 + Math.abs(i - 2); rect(x, 0, 1, y, war ? 0x5a2a52 : 0xd8a8c8); ball(x + 0.5, y + 1.5, 2, 2, war ? pink : 0xffe9a8); put(x, y + 1, 0xffffff); }
  // the table, running away from you
  const edge = (y) => 6 + ((y - 26) / 38) * 22; // half width at row y
  for (let y = 26; y < S; y++) { const w = edge(y); for (let x = Math.round(32 - w); x < Math.round(32 + w); x++) { const u = (x - 32) / w; put(x, y, cloth[Math.abs(u) > 0.86 ? 1 : Math.abs(u) < 0.16 ? (war ? 1 : 3) : u < 0 ? 3 : 2]); } }
  for (let y = 27; y < S; y++) for (const sg of [-1, 1]) if ((y * y) % 7 < 2) put(32 + sg * 0.16 * edge(y) * 1, y, pink); // the runner's edge
  for (const [y, r] of [[58, 3.4], [47, 2.6], [39, 2], [33, 1.4]]) for (const sg of [-1, 1]) { ball(32 + sg * edge(y) * 0.58, y, r * 1.5, r * 0.8, war ? 0x6a3a66 : 0xffffff); ball(32 + sg * edge(y) * 0.58, y, r * 0.8, r * 0.4, war ? 0x2a1426 : 0xf2d8e6); }
  // seats, far to near: [row y of the table edge, size]
  const seats = [[29, 2.4], [33, 3.2], [38, 4.2], [45, 5.4], [54, 7]];
  const at = (i, sg) => { const [ty, sz] = seats[i]; return [Math.round(32 + sg * (edge(ty) + sz * (known ? 0.35 : 0.75))), ty + Math.round(sz * 0.4), sz]; };
  const faceOn = (x, fy, hr, i, sg, near) => { // eyes, brows on the nearest, and a mouth or a beak
    const blink = Math.sin(t * 2.2 + i * 1.7 + sg) > 0.9, e = Math.max(1, Math.round(hr * (known ? 0.34 : 0.24))), gap = Math.max(1, Math.round(hr * 0.46));
    for (const s2 of [-1, 1]) {
      const ex = Math.round(x + s2 * gap - (s2 > 0 ? e - 1 : 0)), ey = Math.round(fy - e / 2);
      if (blink && mood !== 'shock') rect(ex, ey + (e >> 1), e, 1, ink);
      else { rect(ex, ey, e, e + (known && near ? 1 : 0), ink); if (e > 1) put(ex, ey, 0xffffff); if (mood === 'shock' && near) rect(ex, ey - 1, e, 1, 0xffffff); }
      if (near && (mood === 'concerned' || mood === 'angry' || mood === 'resolved')) line(ex + (s2 < 0 ? 0 : e - 1), ey - 3 + (mood === 'concerned' ? 1 : -1), ex + (s2 < 0 ? e - 1 : 0), ey - 3 + (mood === 'concerned' ? -1 : 1), ink);
    }
    if (hr < 3) return;
    const my = Math.round(fy + hr * 0.5);
    if (known) { rect(x - 1, my, 2, 1, 0xf2903a); if (near) { put(x - 1, my + 1, 0xc86a1e); put(x, my + 1, mood === 'shock' ? ink : 0xc86a1e); } }
    else if (mood === 'shock') rect(x - 1, my, 2, 2, ink);
    else if (mood === 'bright' || mood === 'overconfident') { rect(x - 1, my + 1, near ? 3 : 2, 1, ink); put(x - 2, my, ink); put(x + (near ? 2 : 1), my, ink); }
    else rect(x - 1, my, near ? 3 : 2, 1, ink);
  };
  // the far end of the table: too far to count
  for (let i = -2; i <= 2; i++) { const x = 32 + i * 3, y = 25 - (i === 0 ? 1 : 0), b = Math.sin(t * 2.2 + i * 2.1) > 0.9; rect(x - 1, y - (known ? 1 : 3), 2, known ? 2 : 3, known ? down[2] : skin[2]); if (!b) put(x - 1 + ((i + 2) % 2), y - (known ? 1 : 2), ink); if (!known) rect(x - 1, y, 2, 1, robe[1]); }
  if (!known) { // grown: shoulders in a robe, a head well clear of the cloth
    for (let i = 0; i < seats.length; i++) for (const sg of [-1, 1]) { const [x, ty, sz] = at(i, sg), hr = sz * 0.92, fy = ty - sz * 1.75;
      figure(() => { ball(x, ty + sz * 0.1, sz * 1.2, sz * 1.25, robe, { clip: (px, py) => py <= ty + 1 }); ball(x, fy, hr, hr * 1.05, skin); rect(x - sz * 0.5, ty - sz * 0.75, Math.max(1, sz), 1, pink); }, 0.34);
      faceOn(x, fy, hr, i, sg, i === seats.length - 1); }
  } else { // the chairs are the size they always were; what sits in them barely clears the cloth
    for (let i = 0; i < seats.length; i++) for (const sg of [-1, 1]) { const [x, ty, sz] = at(i, sg), cx = x + sg * sz * 0.7, h = sz * 2.9, w = Math.max(2, Math.round(sz * 1.8));
      figure(() => { rect(cx - w / 2, ty - h, w, h + 1, war ? 0x3a1a36 : 0xb88ad0); rect(cx - w / 2, ty - h, w, 1, war ? 0x6a3a66 : 0xe2c4f2); if (sz > 4) rect(cx - w / 4, ty - h + 2, Math.max(1, w / 2), 1, war ? 0x5a2a52 : 0xd8b4f0); }, 0.5); }
    // holding on to each other: a line of light from each to the next, and across the far end
    for (const sg of [-1, 1]) for (let i = 0; i < seats.length - 1; i++) { const a = at(i, sg), b = at(i + 1, sg), on = Math.sin(t * 3 - i * 0.9) > -0.3; line(a[0], a[1] - 1, b[0], b[1] - 1, on ? mix(pink, 0xffffff, 0.4) : pink); }
    rect(26, 27, 13, 1, pink);
    for (let i = 0; i < seats.length; i++) for (const sg of [-1, 1]) { const [x, ty, sz] = at(i, sg), hr = sz * 0.86, fy = ty - sz * 0.5;
      figure(() => { ball(x, fy, hr, hr * 0.94, down); if (sz > 3) { put(x - 1, fy - hr - 0.4, down[2]); put(x, fy - hr - 1.4, down[3]); put(x + 1, fy - hr - 0.4, down[2]); } }, 0.36);
      faceOn(x, fy + (hr > 4 ? 0 : 0.5), hr, i, sg, i === seats.length - 1); }
  }
  // the place kept for you, nearest of all
  const pulse = 0.5 + 0.5 * Math.sin(t * 2);
  ball(32, 59, 7, 3.2, war ? 0x6a3a66 : 0xffffff); ball(32, 59, 4.5, 1.9, mix(war ? 0x2a1426 : 0xf2d8e6, 0xffffff, pulse * 0.6));
  rect(22, 57, 1, 5, pink); rect(42, 57, 1, 5, pink); rect(41, 57, 1, 2, pink);
}

// ---- Line 07, the warden: a dutch-oven tortoise who holds doors ----
function line07(t, text) {
  const war = Theme.idx, iron = ramp(0x4e463e, 0x10101c, 0xf2d8a8), olive = ramp(0x8a7c58, 0x1c1a26, 0xf8e8b8), amber = 0xf0aa3c;
  const soft = /not holding|standing here/i.test(text || ''); // the last thing it says: the doors are open
  wall(war ? 0x17120e : 0x3a2c22, war ? 0x0a0806 : 0x1e1612);
  // a doorway behind it, with light in it once the doors are open
  for (let y = 4; y < S; y++) for (let x = 14; x < 50; x++) put(x, y, soft ? (y / S + dith(x, y) * 0.5 > 0.55 ? 0xf2c88a : 0xffe9b8) : (war ? 0x0e0b09 : 0x241a14));
  rect(12, 2, 40, 2, 0x5a4a3a); rect(12, 2, 2, 62, 0x5a4a3a); rect(50, 2, 2, 62, 0x5a4a3a);
  figure(() => {
    ball(32, 72, 32, 20, iron); for (const sg of [-1, 1]) { ball(32 + sg * 24, 58, 11, 8, iron, { b: 0.1 }); for (const k of [-4, 0, 4]) put(32 + sg * (24 + k), 53 + Math.abs(k) / 2, iron[4]); }
    ball(32, 41, 15, 13, olive); // the face under the lid
    poly([[18, 44], [46, 44], [41, 56], [23, 56]], (x, y) => olive[x < 26 ? 2 : x > 40 ? 0 : 1]);
    ball(32, 22, 23, 14, iron, { clip: (x, y) => y <= 28 }); rect(8, 27, 48, 4, iron[1]); rect(8, 27, 48, 1, iron[4]); rect(8, 30, 48, 1, iron[0]); // the lid and its rim
    ball(32, 8, 5, 3.5, iron, { b: 0.2 }); rect(30, 10, 4, 3, iron[1]);
    for (const x of [14, 24, 40, 50]) put(x, 29, iron[4]);
    rect(19, 35, 26, 7, 0x12100e); rect(20, 36, 24, 5, 0x241a10); // the slit
    for (const sg of [-1, 1]) { const ex = 32 + sg * 7; if (soft) { for (let dx = -3; dx <= 3; dx++) { put(ex + dx, 37 + Math.round((dx * dx) * 0.22), amber); } } else if (Math.sin(t * 1.3) > 0.985) rect(ex - 3, 38, 7, 1, amber); else { rect(ex - 3, 37, 7, 3, amber); rect(ex - 3, 37, 7, 1, 0xffd88a); rect(ex - 1, 38, 2, 2, 0x5a3208); } }
    rect(26, 47, 12, soft ? 1 : 2, 0x12100e); if (soft) { put(25, 46, 0x12100e); put(38, 46, 0x12100e); }
    for (const x of [22, 42]) ball(x, 51, 1.6, 1.6, iron);
    rect(28, 60, 8, 3, amber); rect(28, 60, 8, 1, 0xffd88a);
  });
}

// ---- a woken pilot under a blanket, carrying one of the little ones ----
function pilot(t, mood) {
  const war = Theme.idx, wool = ramp(war ? 0xcfd2d6 : 0xf6f1e6, 0x4a4a6a, 0xffffff), face = ramp(war ? 0x5e5450 : 0x6e5448, 0x1a1020, 0xf2d8c0), blanket = ramp(war ? 0x6a5a48 : 0xe2b25a, war ? 0x16121a : 0x7a3a2a), ink = 0x2a1a1c;
  backdrop(war, war ? 0x2a3440 : 0xcfe0f2, t);
  const blink = Math.sin(t * 1.5) > 0.96;
  figure(() => {
    ball(32, 62, 30, 20, blanket); // the blanket over the shoulders, one edge folded across
    poly([[6, 50], [30, 44], [40, 64], [4, 64]], (x, y) => blanket[(x + y) % 9 < 2 ? 1 : 3]); line(30, 44, 40, 64, blanket[0]);
    for (const [x, y, r] of [[18, 16, 7], [26, 10, 7.5], [36, 9, 7.5], [45, 15, 7], [32, 13, 8], [14, 24, 5], [50, 24, 5]]) ball(x, y, r, r, wool); // wool
    for (const sg of [-1, 1]) { poly([[32 + sg * 9, 27], [32 + sg * 24, 30], [32 + sg * 22, 35], [32 + sg * 10, 32]], face[sg < 0 ? 2 : 1]); line(32 + sg * 13, 30, 32 + sg * 20, 32, 0xd89a94); } // ears held low, out to the sides
    ball(32, 30, 9.5, 11, face); ball(32, 40, 7.5, 7, face, { b: 0.12 }); // a long dark face
    for (const [x, y, r] of [[25, 19, 4.5], [32, 17, 5], [39, 19, 4.5]]) ball(x, y, r, r, wool); // a fringe of wool over the brow
    const eo = { ink, iris: 0xc8952e, skin: face[1], white: 0xf8f0e0, tired: 0.2, bag: face[0], irisK: 0.85, brow: wool[1] };
    eye(25.5, 30, 7, 6, mood === 'glitch' ? 'concerned' : mood, -1, eo, blink); eye(38.5, 30, 7, 6, mood === 'glitch' ? 'concerned' : mood, 1, eo, blink);
    poly([[29, 40], [35, 40], [32, 43]], 0x2a1a1c); line(32, 43, 32, 45, ink); for (const sg of [-1, 1]) { put(32 + sg, 46, ink); put(32 + sg * 2, 46, ink); put(32 + sg * 3, 45, ink); }
    ball(46, 52, 6.5, 6, ramp(0xffe08a, 0x9a5a3a)); put(44, 50, 0xfff4c8); put(46, 46, 0xffe08a); put(47, 45, 0xfff0b0); // a hatchling asleep in the crook of the blanket
    line(43, 52, 45, 53, ink); line(48, 52, 50, 53, ink); rect(46, 55, 2, 1, 0xf2903a);
    poly([[38, 56], [56, 53], [58, 64], [36, 64]], (x, y) => blanket[(x + y) % 9 < 2 ? 1 : 2]);
  });
}

// ---- the hatchlings, awake in the dark ("SMALL VOICE") ----
function hatchlings(t) {
  const war = Theme.idx, down = ramp(0xffe08a, 0x7a4a5a, 0xffffff), ink = 0x2a1a1c;
  wall(war ? 0x10151c : 0x1c2236, war ? 0x06080c : 0x0e1220);
  poly([[40, 0], [64, 0], [64, 40], [52, 64], [30, 64]], (x, y) => (dith(x, y) > 0.1 ? (war ? 0x2a2c30 : 0x3a3550) : (war ? 0x1a1c20 : 0x2a2844))); // light from an open door
  const k = [[13, 38, 9, 0], [33, 33, 10.5, 1], [52, 39, 8.5, 2]];
  for (const [x, y, r, i] of k) {
    const blink = Math.sin(t * 2.4 + i * 2.2) > 0.9, look = i === 1 ? 0 : i ? -1 : 1;
    figure(() => {
      ball(x, y + r * 1.5, r * 1.15, r * 1.3, down, { b: -0.15 }); ball(x, y, r, r * 0.95, down);
      put(x - 1, y - r - 1, down[2]); put(x, y - r - 2, down[3]); put(x + 2, y - r - 1, down[2]); put(x + 1, y - r, down[3]);
      for (const sg of [-1, 1]) { const ex = x + sg * r * 0.42 + look * 0.5, ey = y - r * 0.05; if (blink) rect(ex - 1, ey, 3, 1, ink); else { ball(ex + 0.5, ey + 0.5, r * 0.24, r * 0.3, ink); put(ex, ey - 1, 0xffffff); if (r > 9) put(ex + 1, ey + 1, 0x8a8aa8); } }
      poly([[x - 2, y + r * 0.35], [x + 2, y + r * 0.35], [x, y + r * 0.35 + 3]], 0xf2903a); line(x - 1, y + r * 0.35 + 1, x + 1, y + r * 0.35 + 1, 0xb86a1e);
    }, 0.36);
  }
  line(21, 45, 24, 46, down[1]); line(43, 45, 45, 46, down[1]); // wings touching
  const B = ramp(war ? 0x4a5a6c : 0x8fb0d8, 0x101426);
  figure(() => { for (let x = 0; x < S; x++) { const y = 50 + Math.round(Math.sin(x * 0.35) * 1.5); rect(x, y, 1, S - y, B[x % 11 < 2 ? 1 : 2]); put(x, y, B[4]); put(x, y + 1, B[3]); } }, 0.5);
}

// ---- a system line: a console, steady enough to read beside ----
function system(t, text) {
  wall(0x0d1614, 0x070b0a);
  for (let y = 0; y < S; y += 2) rect(0, y, S, 1, 0x0a100f);
  rect(4, 4, 56, 7, 0x8a1c14); rect(4, 4, 56, 1, 0xd8372a); for (let i = 0; i < 6; i++) rect(7 + i * 5, 6, 3, 3, i < 2 ? 0xffe9a0 : 0x4a100c);
  const roll = Math.floor(t * 2.5);
  for (let i = 0; i < 6; i++) { const w = 12 + ((i + roll) * 37) % 34; rect(6, 16 + i * 5, w, 2, i === 5 ? 0xffe9a0 : (i + roll) % 4 === 0 ? 0xd8372a : 0x3ddc84); }
  if (Math.sin(t * 6) > 0) rect(8 + (12 + ((5 + roll) * 37) % 34), 41, 3, 3, 0xffe9a0);
  figure(() => { poly([[32, 44], [45, 62], [19, 62]], 0xffe9a0); rect(31, 49, 2, 7, 0x1a1408); rect(31, 58, 2, 2, 0x1a1408); }, 0.2);
  if (/LARDER NINE/.test(text || '')) { for (const r of [5, 9]) for (let a = -2.4; a < -0.7; a += 0.12) put(52 + Math.cos(a) * r, 60 + Math.sin(a) * r, 0x4ad8ff); rect(51, 58, 2, 5, 0x4ad8ff); }
}

// Who is drawn for a line. speaker, mood, time, and what the portrait needs to know:
//   paint, head     the player's frame (save.paint, save.loadout.head)
//   knowsChorus     the hatchlings have been named as the Chorus (mission 9)
//   broke           the market has broken (mission 5): Tabs keeps his notched ear when he goes back to being Tabs
//   turn            seconds since Tabs became T.A.B.S. on this line, or undefined
//   text            the line itself (system lines are drawn by who is on the channel)
const scratch = { a: null };
export function drawPortrait(cv, speaker, mood, t, ctx = {}) {
  if (cv.width !== S) { cv.width = S; cv.height = S; }
  const g = cv.getContext('2d'), text = ctx.text || '', war = Theme.idx;
  const paint1 = (fn) => { L = fresh(); fn(); return L; };
  const scene = () => {
    if (speaker === 'You') { backdrop(war, war ? 0x2a4038 : 0xd8ecd4, t); frame(t, mood, ctx.paint, ctx.head); }
    else if (speaker === 'The Chorus') chorus(t, mood, !!ctx.knowsChorus);
    else if (speaker === 'Line 22') { backdrop(war, war ? 0x3a3a2a : 0xf2ecc8, t); frame(t, mood, ctx.paint, 'head_radar', { toque: true, scorch: true, kerchief: true }); }
    else if (speaker === 'SYSTEM') { if (/SMALL VOICE/.test(text)) hatchlings(t); else if (/LINE 07/.test(text)) line07(t, text); else if (/WOKEN PILOTS/.test(text)) pilot(t, 'concerned'); else system(t, text); }
    else if (speaker === 'Line 07') line07(t, text);
    else if (speaker === 'Pilot') { pilot(t, mood); }
    else if (speaker === 'Hatchlings') hatchlings(t);
    else { const tb = speaker === 'T.A.B.S.'; backdrop(war, war ? 0x2a3c3a : 0xfbe0a8, t); cat(t, mood, tb, { worn: !!ctx.broke }); }
  };
  let img = paint1(scene);
  // the moment Tabs becomes T.A.B.S.: the ginger cat is wiped away downwards, a bright line at the edge
  if (speaker === 'T.A.B.S.' && ctx.turn !== undefined && ctx.turn < 1.1) {
    const was = paint1(() => { backdrop(war, war ? 0x2a3c3a : 0xfbe0a8, t); cat(t, 'glitch', false); }), edge = Math.round((ctx.turn / 1.1) ** 0.8 * (S + 4)) - 2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; if (y > edge + ((x * 7) % 3)) img[i] = was[i]; else if (y > edge - 2) img[i] = mix(img[i], 0xfff4d8, 0.75); }
  }
  if (mood === 'glitch' && speaker !== 'SYSTEM') { // a signal hiccup, not a villain: two thin rows slip sideways
    for (let k = 0; k < 2; k++) { const y = (Math.abs(Math.sin(Math.floor(t * 7) * (12.9 + k * 7))) * (S - 2)) | 0, sh = k ? 3 : -2; const row = img.slice(y * S, y * S + S); for (let x = 0; x < S; x++) img[y * S + x] = mix(row[(x + sh + S) % S], k ? 0x2ee6ff : 0xffe9a0, 0.3); }
  }
  const id = scratch.a && scratch.a.width === S ? scratch.a : (scratch.a = g.createImageData(S, S)), d = id.data;
  for (let i = 0; i < N; i++) { const c = img[i] < 0 ? 0 : img[i]; d[i * 4] = c >> 16; d[i * 4 + 1] = (c >> 8) & 255; d[i * 4 + 2] = c & 255; d[i * 4 + 3] = 255; }
  g.putImageData(id, 0, 0);
}
