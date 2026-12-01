// @ts-check
// Shared 64x64 pixel-painting primitives, colour ramps, living eyes/mouths and themed backdrops for ui/portraits*.js.

export const S = 64, N = S * S;
/** @param {number | string | undefined} c */
export const num = (c) => (typeof c === 'number' ? c : parseInt(String(c || '#888888').replace('#', ''), 16) || 0);
/** @param {number} v */
export const cb = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
/** @param {number} r @param {number} g @param {number} b */
export const pack = (r, g, b) => (cb(r) << 16) | (cb(g) << 8) | cb(b);
/** @param {number} a @param {number} b @param {number} k */
export const mix = (a, b, k) => pack((a >> 16) + (((b >> 16) - (a >> 16)) * k), ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * k), (a & 255) + (((b & 255) - (a & 255)) * k));
/** @param {number} c @param {number} k */
export const mul = (c, k) => pack((c >> 16) * k, ((c >> 8) & 255) * k, (c & 255) * k);
/** Dark to light in five steps; shadows lean towards `cool`, highlights towards `warm`.
 * @param {number | string} base @param {number} [cool] @param {number} [warm] */
export const ramp = (base, cool = 0x2a2040, warm = 0xfff2c8) => {
  const b = num(base);
  return [mix(mul(b, 0.4), cool, 0.35), mix(mul(b, 0.68), cool, 0.18), b, mix(b, warm, 0.32), mix(b, warm, 0.6)];
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** @param {number} x @param {number} y */
export const dith = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;

/** @type {Int32Array[]} */
const _bufPool = [];
/** @type {Int32Array} */
let L = new Int32Array(N).fill(-1);
export const fresh = () => { const b = _bufPool.pop() || new Int32Array(N); b.fill(-1); return b; };
/** @param {Int32Array} b */
export const giveBuf = (b) => { if (b && _bufPool.length < 16) _bufPool.push(b); };
/** @param {Int32Array} buf */
export const setBuf = (buf) => { const prev = L; L = buf; return prev; };
export const getBuf = () => L;

/** @param {number} x @param {number} y @param {number} c */
export function put(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < S && y < S) L[y * S + x] = c; }
/** @param {number} x @param {number} y */
export function get(x, y) { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < S && y < S ? L[y * S + x] : -1; }
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} c */
export function rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); }

/** A rounded form. `r` is one colour, or a 5-step ramp shaded from the upper left.
 * @param {number} cx @param {number} cy @param {number} rx @param {number} ry @param {number | number[]} r @param {any} [o] */
export function ball(cx, cy, rx, ry, r, o = {}) {
  const flat = !Array.isArray(r), n = flat ? 0 : r.length - 1;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny; if (d > 1) continue;
    if (o.clip && !o.clip(x, y)) continue;
    if (flat) { put(x, y, /** @type {number} */ (r)); continue; }
    const v = (-nx * 0.44 - ny * 0.58 + Math.sqrt(1 - d) * 0.7) * (o.k ?? 1) + (o.b ?? 0);
    put(x, y, /** @type {number[]} */ (r)[Math.max(0, Math.min(n, Math.round((v * 0.5 + 0.5) * n + dith(x, y) * (o.d ?? 0.72))))]);
  }
}

/** A filled polygon; `c` is a colour or `(x, y) => colour`.
 * @param {number[][]} pts @param {number | ((x: number, y: number) => number)} c */
export function poly(pts, c) {
  let y0 = 99, y1 = -99; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const xs = [], yy = y + 0.5;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) put(x, y, typeof c === 'function' ? c(x, y) : c);
  }
}

/** @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {number} c @param {number} [w] */
export function line(x0, y0, x1, y1, c, w = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; if (w > 1) rect(Math.round(x), Math.round(y), w, w, c); else put(x, y, c); }
}

/** Paint into a new layer, then outline it from its own edge colours (with optional cold rim in dark scenes).
 * @param {() => void} fn @param {number} [k] @param {number} [rim] */
export function figure(fn, k = 0.3, rim = 0) {
  const keep = L, me = (L = fresh()); fn(); L = keep;
  const out = _bufPool.pop() || new Int32Array(N); out.set(me);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (me[y * S + x] >= 0) continue;
    const a = x > 0 ? me[y * S + x - 1] : -1, b = x < S - 1 ? me[y * S + x + 1] : -1, c = y > 0 ? me[(y - 1) * S + x] : -1, d = y < S - 1 ? me[(y + 1) * S + x] : -1;
    const nb = a >= 0 ? a : b >= 0 ? b : c >= 0 ? c : d;
    if (nb >= 0) {
      const base = mix(mul(nb, k), 0x140c1c, 0.35);
      out[y * S + x] = rim && (b >= 0 || d >= 0) && a < 0 && c < 0 ? mix(base, rim, 0.42) : base;
    }
  }
  for (let i = 0; i < N; i++) if (out[i] >= 0) L[i] = out[i];
  giveBuf(me); giveBuf(out);
}

/** Two-tone dithered wall gradient. @param {number} top @param {number} bottom */
export function wall(top, bottom) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(x, y, y / S + dith(x, y) * 0.45 > 0.52 ? bottom : top);
}

/** Market: sunlit kitchen wall, warm wood dado rail & festive bunting. War: ribbed bulkhead, strip lamp & status LEDs.
 * @param {number | boolean} war @param {number | string} tint @param {number} [t] */
export function backdrop(war, tint, t = 0) {
  const a = num(tint);
  if (!war) {
    wall(mix(a, 0xfffdf6, 0.34), mix(a, 0xefb478, 0.24));
    /* subtle warm wood wainscoting rail near the foot */
    rect(0, 54, S, 10, mix(a, 0xd8a46e, 0.36));
    rect(0, 54, S, 1, mix(a, 0xfff8e8, 0.45));
    rect(0, 55, S, 1, mix(a, 0x9e6b3e, 0.35));
    const flags = [0xd8553a, 0xf2c14a, 0x6fb89a, 0xe58aa8, 0x7aa8d8];
    for (let i = 0; i < 8; i++) {
      const x = i * 9 - 2, sag = Math.round(3 - Math.abs(i - 3.5) * 0.7), c = flags[i % 5];
      for (let j = 0; j < 5; j++) rect(x + j + 1, 2 + sag + j, Math.max(1, 6 - j * 2), 1, j === 0 ? mix(c, 0xffffff, 0.35) : c);
    }
    for (let x = 0; x < S; x++) put(x, 1 + Math.round(3 - Math.abs(x / 9 - 3.6) * 0.7), 0x8a5a3a);
  } else {
    wall(mix(a, 0x101c1e, 0.8), mix(a, 0x060b0c, 0.9));
    for (const x of [5, 18, 47, 58]) { rect(x, 0, 2, S, mix(a, 0x090f11, 0.9)); rect(x, 0, 1, S, mix(a, 0x223638, 0.8)); }
    /* overhead strip lamp + soft glow bar */
    rect(20, 2, 24, 2, mix(a, 0xb8f0df, 0.82));
    rect(19, 4, 26, 1, mix(a, 0x355e55, 0.8));
    put(51, 9, Math.sin(t * 2.1) > 0 ? 0xe8a23a : 0x5a3f18);
    put(51, 12, 0x3ddc84);
    put(11, 10, 0x2ee6ff);
  }
}

/** @type {Record<string, any>} */
export const MOODS = {
  bright: { open: 1.1, lid: [0, 0], low: 0.18, pup: 1.15, brow: [-2, -1, 1] },
  concerned: { open: 1, lid: [0, 0.38], low: 0, pup: 1, brow: [-3, 0, 2], gy: 0.6 },
  shock: { open: 1.3, lid: [0, 0], low: 0, pup: 0.55, brow: [-4, -4, 1], wide: 1 },
  skeptical: { open: 1, lid: [0.44, 0.44], low: 0.15, pup: 0.9, brow: [1, 1, 2], gx: 1, odd: { lid: [0, 0], low: 0, brow: [-4, -5, 2] } },
  resolved: { open: 1, lid: [0.28, 0.24], low: 0, pup: 1, brow: [1, 0, 2] },
  angry: { open: 1, lid: [0.58, 0.05], low: 0.1, pup: 0.78, brow: [2, -2, 2] },
  overconfident: { shut: 1, brow: [-2, -1, 1] },
  glitch: { open: 1, lid: [0.1, 0.34], low: 0, pup: 0.95, brow: [-2, 0, 2], gx: -1.2 },
  plain: { open: 1, lid: [0.06, 0.06], low: 0, pup: 1, brow: [0, 0, 1] },
};
/** @param {string} m */
export const moodOf = (m) => MOODS[m] || MOODS.plain;

/** Living eye with shaded iris, upper lash rim, brows and dual specular catchlights.
 * @param {number} cx @param {number} cy @param {number} w @param {number} h @param {string} mood @param {number} sg @param {any} o @param {boolean} [blink] */
export function eye(cx, cy, w, h, mood, sg, o, blink = false) {
  let M = moodOf(mood); if (M.odd && sg > 0) M = { ...M, ...M.odd };
  const ink = o.ink, skin = o.skin, browC = o.brow ?? ink, rx = w / 2 + (M.wide ? 0.5 : 0), ry = (h / 2) * (M.open || 1), tired = o.tired || 0;
  if (!o.noBrow && M.brow) {
    const by = cy - ry - 2.5, xi = cx - sg * (rx + 0.5), xo = cx + sg * (rx + 1);
    for (let k = 0; k < M.brow[2]; k++) line(xi, by + M.brow[0] + k, xo, by + M.brow[1] + k, browC);
  }
  if (M.shut || blink) {
    for (let dx = -Math.floor(rx); dx <= Math.floor(rx); dx++) {
      const u = dx / rx, y = cy + (blink && !M.shut ? 0.5 : -1.5 + u * u * 2.6);
      put(cx + dx, y, ink);
      if (M.shut) put(cx + dx, y + 1, Math.abs(u) > 0.6 ? ink : skin);
    }
    return;
  }
  const ir = Math.min(rx, ry) * (o.irisK ?? 0.82), gx = (M.gx || 0) * (o.gaze ?? 1), gy = M.gy || 0, pr = ir * 0.56 * (M.pup || 1);
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; if (nx * nx + ny * ny > 1) continue;
    const across = (sg * nx + 1) / 2, cover = Math.min(0.85, M.lid[0] + (M.lid[1] - M.lid[0]) * across + tired), v = (ny + 1) / 2;
    if (v < cover) { put(x, y, v > cover - 1.2 / (ry * 2) ? ink : skin); continue; }
    if (v > 1 - (M.low || 0)) { put(x, y, skin); continue; }
    const top = (nx * nx) + ((y - 0.5 - cy) / ry) ** 2 > 1;
    const dx = x + 0.5 - cx - gx, dy = y + 0.5 - cy - gy, dd = Math.hypot(dx, o.slit ? dy * 0.8 : dy);
    let c = o.white ?? 0xffffff;
    if (dd <= ir) c = dy < -ir * 0.15 ? mul(o.iris, 0.72) : dy > ir * 0.25 ? mix(o.iris, 0xfff4c8, 0.32) : o.iris;
    if (Math.hypot(o.slit ? dx * 1.9 : dx, dy) <= pr) c = o.pupil ?? ink;
    if (top && cover <= 0.02) c = ink;
    put(x, y, c);
  }
  if (!(M.lid[0] > 0.42 && M.lid[1] > 0.42)) {
    put(cx + gx - ir * 0.48, cy + gy - ir * 0.45, 0xffffff);
    if (rx >= 4) put(cx + gx - ir * 0.48 + 1, cy + gy - ir * 0.45, 0xffffff);
    if (M.pup >= 1) put(cx + gx + ir * 0.42, cy + gy + ir * 0.42, 0xfff4e0);
  }
  if (tired) for (let dx = -Math.floor(rx) + 1; dx < rx - 1; dx++) put(cx + dx, cy + ry + 1.2, o.bag ?? mul(skin, 0.8));
}

/** Expressive mouth by mood (`w` is half-width).
 * @param {number} cx @param {number} y @param {number} w @param {string} mood @param {any} o */
export function mouth(cx, y, w, mood, o) {
  const ink = o.ink, tongue = o.tongue ?? 0xe5725c, teeth = 0xfff8ec;
  if (mood === 'bright') {
    for (let dx = -w; dx <= w; dx++) {
      const u = dx / w, d = Math.round((1 - u * u) * (w * 0.75));
      put(cx + dx, y, ink);
      for (let k = 1; k <= d; k++) put(cx + dx, y + k, k === d ? ink : k >= d - 1 - (w > 4 ? 1 : 0) && Math.abs(u) < 0.7 ? tongue : mul(tongue, 0.48));
    }
    put(cx - w - 1, y - 1, ink); put(cx + w + 1, y - 1, ink);
  } else if (mood === 'overconfident') {
    for (let dx = -w; dx <= w; dx++) put(cx + dx, y + Math.round((1 - (dx / w) ** 2) * 2) - (dx > w * 0.3 ? 1 : 0), ink);
    put(cx + w + 1, y - 2, ink);
  } else if (mood === 'shock') {
    ball(cx, y + 2, Math.max(2, w * 0.55), Math.max(2.5, w * 0.7), ink);
    ball(cx, y + 2.6, Math.max(1, w * 0.3), Math.max(1.2, w * 0.38), mul(tongue, 0.65));
  } else if (mood === 'angry') {
    rect(cx - w, y, w * 2 + 1, 3, ink);
    for (let dx = -w + 1; dx < w; dx++) put(cx + dx, y + 1, (dx + w) % 2 ? teeth : mul(teeth, 0.8));
    put(cx - w - 1, y + 2, ink); put(cx + w + 1, y + 2, ink);
  } else if (mood === 'concerned' || mood === 'glitch') {
    for (let dx = -w + 1; dx <= w - 1; dx++) put(cx + dx, y + 1 + Math.round(((dx / w) ** 2) * 2), ink);
  } else if (mood === 'skeptical') {
    line(cx - w, y + 2, cx + w - 2, y + 1, ink); put(cx + w - 1, y, ink); put(cx + w, y - 1, ink);
  } else if (mood === 'resolved') {
    rect(cx - w, y + 1, w * 2 + 1, 1, ink); put(cx - w - 1, y + 2, ink); put(cx + w + 1, y + 2, ink);
  } else {
    for (let dx = -w + 1; dx <= w - 1; dx++) put(cx + dx, y + 2 - Math.round(((dx / w) ** 2) * 1.3), ink);
  }
}
