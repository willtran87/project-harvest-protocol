// Procedural pixel-art ground textures (16 px per world unit, 128 px tiles).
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

export function groundTexture(style, cols, seed = 1) {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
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
