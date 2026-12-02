// @ts-check
// Procedural pixel-art ground textures (16 px per world unit, 128 pxtiles).
import * as THREE from 'three';
import { makeRng } from '../core/util.js';

const css = (hex, k = 1) => {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((hex >> 8) & 255) * k));
  const b = Math.min(255, Math.round((hex & 255) * k));
  return `rgb(${r},${g},${b})`;
};
const mix = (a, b, t) => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};

export const TEX_UNITS = 8; // world units covered by one texture repeat

const MAX_TEX_CACHE = 160;
/** @type {Map<string, { tex: THREE.CanvasTexture, origDispose: () => void }>} */
const _texCache = new Map();

/** @param {string} key @param {() => THREE.CanvasTexture} make */
function cachedTex(key, make) {
  const hit = _texCache.get(key);
  if (hit) {
    _texCache.delete(key);
    _texCache.set(key, hit);
    return hit.tex;
  }
  const tex = make();
  const origDispose = tex.dispose.bind(tex);
  tex.dispose = () => {};
  if (_texCache.size >= MAX_TEX_CACHE) {
    const oldestKey = _texCache.keys().next().value;
    if (oldestKey !== undefined) {
      const old = _texCache.get(oldestKey);
      _texCache.delete(oldestKey);
      if (old) old.origDispose();
    }
  }
  _texCache.set(key, { tex, origDispose });
  return tex;
}

export function groundTexture(style, cols, seed = 1) {
  return cachedTex(`g|${style}|${cols.join(',')}|${seed}`, () => _groundTexture(style, cols, seed));
}

function _groundTexture(style, cols, seed = 1) {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d'));
  const rng = makeRng(seed * 7919 + 13);
  const [c1, c2, c3] = cols;
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(((x % S) + S) % S, ((y % S) + S) % S, w, h); };
  const speckle = (n, c, k0 = 0.8, k1 = 1.2) => { for (let i = 0; i < n; i++) px(rng.int(0, S - 1), rng.int(0, S - 1), 1, 1, css(c, rng.range(k0, k1))); };
  const crack = (n, c) => {
    for (let i = 0; i < n; i++) {
      let x = rng.int(0, S), y = rng.int(0, S);
      const len = rng.int(6, 22);
      for (let j = 0; j < len; j++) { px(x, y, 1, 1, c); x += rng.int(-1, 1); y += rng.chance(0.7) ? 1 : 0; }
    }
  };
  g.fillStyle = css(c3); g.fillRect(0, 0, S, S);

  if (style === 'checker') {
    const T = 32;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const c = (i + j) % 2 ? c1 : c2;
      const k = rng.range(0.94, 1.05);
      px(i * T + 1, j * T + 1, T - 2, T - 2, css(c, k));
      px(i * T + 1, j * T + 1, T - 2, 1, css(c, k * 1.12));
      px(i * T + 1, j * T + 1, 1, T - 2, css(c, k * 1.08));
      px(i * T + 1, j * T + T - 2, T - 2, 1, css(c, k * 0.86));
      for (let s = 0; s < 6; s++) px(i * T + rng.int(3, T - 4), j * T + rng.int(3, T - 4), rng.int(1, 2), 1, css(c, rng.range(0.86, 0.95)));
    }
    crack(3, css(c3, 1.1));
  } else if (style === 'cobble') {
    const RH = 16;
    for (let j = 0; j < S / RH; j++) {
      let x = rng.int(-10, 0);
      while (x < S) {
        const w = rng.int(13, 26);
        const c = mix(c1, c2, rng());
        const k = rng.range(0.9, 1.08);
        px(x + 1, j * RH + 1, w - 2, RH - 2, css(c, k));
        px(x + 1, j * RH + 1, w - 2, 1, css(c, k * 1.16));
        px(x + 1, j * RH + 1, 1, RH - 2, css(c, k * 1.08));
        px(x + 1, j * RH + RH - 2, w - 2, 1, css(c, k * 0.8));
        px(x + w - 2, j * RH + 1, 1, RH - 2, css(c, k * 0.86));
        if (rng.chance(0.4)) px(x + rng.int(3, w - 4), j * RH + rng.int(4, RH - 5), rng.int(2, 4), 1, css(c, k * 0.82));
        x += w;
      }
    }
    speckle(60, c3, 1.0, 1.5);
  } else if (style === 'planks') {
    const RH = 16;
    for (let j = 0; j < S / RH; j++) {
      let x = rng.int(-40, 0);
      while (x < S) {
        const w = rng.int(44, 90);
        const c = mix(c1, c2, rng());
        const k = rng.range(0.92, 1.06);
        px(x, j * RH + 1, w - 1, RH - 1, css(c, k));
        px(x, j * RH + 1, w - 1, 1, css(c, k * 1.14));
        for (let s = 0; s < 3; s++) px(x + rng.int(2, w - 14), j * RH + rng.int(4, RH - 3), rng.int(5, 12), 1, css(c, k * 0.86));
        px(x + 2, j * RH + 4, 1, 1, css(c3, 1.3)); px(x + 2, j * RH + RH - 4, 1, 1, css(c3, 1.3));
        x += w;
      }
    }
  } else if (style === 'plate') {
    const T = 64;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const c = mix(c1, c2, rng() * 0.6);
      px(i * T + 1, j * T + 1, T - 2, T - 2, css(c));
      px(i * T + 1, j * T + 1, T - 2, 1, css(c, 1.2));
      px(i * T + 1, j * T + T - 2, T - 2, 1, css(c, 0.78));
      for (const [rx, ry] of [[5, 5], [T - 7, 5], [5, T - 7], [T - 7, T - 7]]) { px(i * T + rx, j * T + ry, 2, 2, css(c, 0.7)); px(i * T + rx, j * T + ry, 1, 1, css(c, 1.3)); }
      // tread pattern
      for (let y = 12; y < T - 10; y += 8) for (let x = 12 + ((y / 8) % 2) * 4; x < T - 12; x += 8) { px(i * T + x, j * T + y, 3, 1, css(c, 1.13)); px(i * T + x, j * T + y + 1, 3, 1, css(c, 0.88)); }
    }
    crack(4, css(c3, 1.2));
    speckle(50, c2, 0.6, 0.85);
  } else if (style === 'ice') {
    g.fillStyle = css(c1); g.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) {
      const w = rng.int(8, 30), h = rng.int(4, 12), x = rng.int(0, S), y = rng.int(0, S);
      const c = css(mix(c1, c2, rng.range(0.4, 1)));
      px(x, y, w, h, c); px(x + 2, y - 1, w - 4, 1, c); px(x + 2, y + h, w - 4, 1, c);
    }
    crack(9, css(c3));
    speckle(50, 0xffffff, 0.92, 1);
  } else if (style === 'tile') {
    const T = 16;
    for (let j = 0; j < S / T; j++) for (let i = 0; i < S / T; i++) {
      const c = rng.chance(0.12) ? c2 : c1;
      const k = rng.range(0.93, 1.05);
      px(i * T + 1, j * T + 1, T - 1, T - 1, css(c, k));
      px(i * T + 1, j * T + 1, T - 1, 1, css(c, k * 1.12));
      px(i * T + 1, j * T + T - 1, T - 1, 1, css(c, k * 0.86));
      if (rng.chance(0.15)) px(i * T + rng.int(3, 10), j * T + rng.int(3, 10), rng.int(2, 4), rng.int(1, 3), css(c, k * 0.84));
    }
  } else if (style === 'grass') {
    g.fillStyle = css(c1); g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) {
      const x = rng.int(0, S), y = rng.int(0, S);
      const c = css(rng.chance(0.5) ? c2 : c1, rng.range(0.85, 1.15));
      px(x, y, rng.int(1, 3), 1, c); px(x + 1, y - 1, 1, 1, c);
    }
    for (let i = 0; i < 16; i++) px(rng.int(0, S), rng.int(0, S), 1, 1, css(c3));
  } else { // dirt / concrete
    g.fillStyle = css(c1); g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) px(rng.int(0, S), rng.int(0, S), rng.int(4, 14), rng.int(2, 6), css(mix(c1, c2, rng()), rng.range(0.94, 1.06)));
    speckle(220, c1, 0.75, 1.25);
    crack(6, css(c3));
  }
  // pull the pattern toward its mean so the floor sits behind the action
  g.globalAlpha = 0.3; g.fillStyle = css(mix(c1, c2, 0.5)); g.fillRect(0, 0, S, S); g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export { css as cssColor, mix as mixHex };

// ---------------------------------------------------------------------------------------------
// Floor art. Tileable two-tone patterns laid over a district's ground, and one-off painted decals.
// Everything is drawn in a few flat tones on a transparent ground so the base floor shows through.
function inkCanvas(S) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d')); g.clearRect(0, 0, S, S);
  return /** @type {[HTMLCanvasElement, CanvasRenderingContext2D]} */ ([cv, g]);
}
function inkTexture(cv, repeat) {
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export const FLOOR_KINDS = ['herring', 'hex', 'checker', 'plank', 'mosaic', 'brick', 'grate', 'hazard', 'scallop', 'star'];
export function floorPattern(kind, cols, seed = 1) {
  return cachedTex(`fp|${kind}|${cols.join(',')}|${seed}`, () => _floorPattern(kind, cols, seed));
}
function _floorPattern(kind, cols, seed = 1) {
  const S = 64, [cv, g] = inkCanvas(S), rng = makeRng(seed * 4093 + 3), [a, b] = cols;
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const A = css(a), B = css(b);
  if (kind === 'herring') { for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 16) { const o = (y / 8) % 2 ? 8 : 0; R((x + o) % S, y, 7, 3, A); R((x + o + 8) % S, y + 4, 3, 7, B); } }
  else if (kind === 'hex') { for (let y = 0; y < S; y += 16) for (let x = 0; x < S; x += 16) { const o = (y / 16) % 2 ? 8 : 0, px = (x + o) % S; R(px + 3, y + 1, 10, 1, A); R(px + 1, y + 2, 1, 6, A); R(px + 14, y + 2, 1, 6, A); R(px + 3, y + 9, 10, 1, A); if (rng() < 0.3) R(px + 5, y + 4, 6, 3, B); } }
  else if (kind === 'checker') { for (let y = 0; y < S; y += 16) for (let x = 0; x < S; x += 16) { if (((x + y) / 16) % 2) R(x + 1, y + 1, 14, 14, A); else { R(x + 6, y + 6, 4, 4, B); } } }
  else if (kind === 'plank') { for (let y = 0; y < S; y += 8) { R(0, y, S, 1, A); const o = rng.int(0, 20); for (let x = o; x < S + o; x += 24) R(x % S, y, 1, 8, A); if (rng() < 0.6) R(rng.int(0, S - 8), y + 3, rng.int(4, 9), 1, B); } }
  else if (kind === 'mosaic') { for (let y = 0; y < S; y += 4) for (let x = 0; x < S; x += 4) { const d = Math.hypot(((x + 2) % 32) - 16, ((y + 2) % 32) - 16); if (Math.abs(d - 11) < 2) R(x, y, 3, 3, A); else if (d < 4) R(x, y, 3, 3, B); else if (rng() < 0.08) R(x, y, 3, 3, rng() < 0.5 ? A : B); } }
  else if (kind === 'brick') { for (let y = 0; y < S; y += 8) { R(0, y, S, 1, A); const o = (y / 8) % 2 ? 8 : 0; for (let x = o; x < S + o; x += 16) R(x % S, y, 1, 8, A); if (rng() < 0.5) R(rng.int(0, 3) * 16 + o + 2, y + 2, 12, 4, B); } }
  else if (kind === 'grate') { for (let y = 0; y < S; y += 16) for (let x = 0; x < S; x += 16) { R(x, y, 16, 1, A); R(x, y, 1, 16, A); for (let i = 3; i < 15; i += 3) R(x + 3, y + i, 10, 1, B); } }
  else if (kind === 'hazard') { for (let i = -S; i < S * 2; i += 16) for (let t = 0; t < S; t++) { const x = i + t; if (x >= 0 && x < S && (t % 32 < 3 || (t > 13 && t < 19 && i % 32 === 0))) R(x, t, 5, 1, t % 32 < 3 ? A : B); } R(0, 0, S, 1, A); R(0, 32, S, 1, A); }
  else if (kind === 'scallop') { for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 16) { const o = (y / 8) % 2 ? 8 : 0, px = (x + o) % S; R(px + 2, y + 6, 12, 1, A); R(px, y + 3, 2, 3, A); R(px + 14, y + 3, 2, 3, A); R(px + 4, y + 1, 8, 1, A); if (rng() < 0.2) R(px + 6, y + 3, 4, 2, B); } }
  else { for (let y = 0; y < S; y += 32) for (let x = 0; x < S; x += 32) { const o = (y / 32) % 2 ? 16 : 0, cx = (x + o) % S + 16, cy = y + 16; for (let i = -7; i <= 7; i++) { R(cx + i, cy, 1, 1, A); R(cx, cy + i, 1, 1, A); if (Math.abs(i) < 5) { R(cx + i, cy + i, 1, 1, B); R(cx + i, cy - i, 1, 1, B); } } R(cx - 12, cy - 12, 2, 2, B); } }
  return inkTexture(cv, true);
}
export function decalTexture(kind, cols, seed = 1) {
  return cachedTex(`dc|${kind}|${cols.join(',')}|${seed}`, () => _decalTexture(kind, cols, seed));
}
function _decalTexture(kind, cols, seed = 1) {
  const S = 32, [cv, g] = inkCanvas(S), rng = makeRng(seed * 2221 + 9), [a, b] = cols;
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const A = css(a), B = css(b);
  const disc = (cx, cy, r0, r1, c) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d >= r0 && d < r1) R(x, y, 1, 1, c); } };
  if (kind === 'manhole') { disc(16, 16, 0, 13, A); disc(16, 16, 11, 13, B); disc(16, 16, 5, 6.5, B); for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.283; R(Math.round(16 + Math.cos(t) * 9), Math.round(16 + Math.sin(t) * 9), 2, 2, B); } R(13, 15, 6, 2, B); }
  else if (kind === 'drain') { R(4, 8, 24, 16, A); for (let x = 7; x < 26; x += 4) R(x, 10, 2, 12, B); R(4, 8, 24, 1, B); R(4, 23, 24, 1, B); }
  else if (kind === 'chalk') { R(3, 4, 26, 1, A); R(3, 27, 26, 1, A); R(3, 4, 1, 24, A); R(28, 4, 1, 24, A); for (let y = 8; y < 26; y += 4) { const w = rng.int(8, 18); R(6, y, w, 1, A); R(24, y, 2, 1, B); } R(12, 6, 8, 1, B); }
  else if (kind === 'cross') { for (let x = 2; x < 30; x += 6) R(x, 4, 3, 24, A); }
  else if (kind === 'arrow') { R(14, 10, 4, 18, A); for (let i = 0; i < 8; i++) R(16 - i, 3 + i, i * 2, 1, A); R(14, 28, 4, 1, B); }
  else if (kind === 'compass') { disc(16, 16, 12, 13.5, A); for (let i = -10; i <= 10; i++) { R(16 + i, 16, 1, 1, A); R(16, 16 + i, 1, 1, A); } for (let i = 0; i < 6; i++) { R(16 - i >> 1, 5 + i, Math.max(1, i), 1, B); } disc(16, 16, 0, 2.5, B); }
  else if (kind === 'stain') { for (let i = 0; i < 9; i++) disc(16 + rng.range(-6, 6), 16 + rng.range(-6, 6), 0, rng.range(2, 6), i % 3 ? A : B); }
  else { const n = rng.int(1, 9), seg = [[1, 1, 1, 0, 1, 1, 1], [0, 0, 1, 0, 0, 1, 0], [1, 0, 1, 1, 1, 0, 1], [1, 0, 1, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1, 0], [1, 1, 0, 1, 0, 1, 1], [1, 1, 0, 1, 1, 1, 1], [1, 0, 1, 0, 0, 1, 0], [1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 0, 1, 1]][n]; if (seg[0]) R(11, 5, 10, 2, A); if (seg[1]) R(10, 6, 2, 10, A); if (seg[2]) R(20, 6, 2, 10, A); if (seg[3]) R(11, 15, 10, 2, A); if (seg[4]) R(10, 16, 2, 10, A); if (seg[5]) R(20, 16, 2, 10, A); if (seg[6]) R(11, 25, 10, 2, A); disc(16, 16, 14, 15.5, B); }
  return inkTexture(cv, false);
}
