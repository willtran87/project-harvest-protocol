// @ts-check
// Dialogue and pilot portraits, drawn on a 64x64 pixel grid and scaled up by CSS (image-rendering: pixelated).
// Market layer: warm living food-animal caterers (chef collars, expressive eyes, species snouts and culinary garnishes).
// War layer: weathered armoured War-Frames (bolted casques, scanline visors, optical LEDs and cold rim lighting).
import './story.css';
import { Theme } from '../core/theme.js';
import { SPEC } from '../mech/species-data.js';
import { S, N, num, mix, mul, ramp, dith, fresh, giveBuf, setBuf, put, get, rect, ball, poly, line, figure, backdrop, eye, mouth } from './portraits-kit.js';
import { chorus, line07, pilot, hatchlings, system } from './portraits-cast.js';

// ---- Tabs & T.A.B.S. ----
const EARS = { bright: [0, -1, 0, -1], shock: [-1, -2, 1, -2], concerned: [-4, 3, 4, 3], glitch: [-3, 2, 5, 4], angry: [-6, 5, 6, 5], skeptical: [0, 0, 5, 3], resolved: [1, 0, -1, 0], overconfident: [-1, 0, 1, 0], plain: [0, 0, 0, 0] };
/** @param {number} t @param {string} mood @param {boolean} war @param {any} [o] */
function cat(t, mood, war, o = {}) {
  const F = ramp(war ? 0xa39688 : 0xf29f46, war ? 0x16222a : 0x6a2838);
  const D = war ? 0x5c524a : 0xc2681e;
  const MZ = ramp(war ? 0xdcd3c6 : 0xffeac8, war ? 0x2a343c : 0x9a5848, 0xffffff);
  const ink = war ? 0x14181c : 0x361e14, pink = war ? 0x9e706b : 0xf49d8e, iris = war ? 0xf0aa34 : 0xdc8620;
  const e = EARS[mood] || EARS.plain, blink = Math.sin(t * 1.9) > 0.985 && mood !== 'shock';
  const bob = mood === 'bright' ? Math.round(Math.sin(t * 5) * 0.6) : mood === 'shock' ? -1 : 0;
  figure(() => {
    /* Shoulders, baker collar peek & knotted neckerchief (or tactical harness in War) */
    ball(32, 66 + bob, 24, 13.5, F);
    if (!war) ball(32, 56 + bob, 13, 4, ramp(0xfffaf0, 0x9e8478, 0xffffff));
    const K = ramp(war ? 0x8e4c40 : 0xd95036, 0x3a1626);
    poly([[14, 53 + bob], [50, 53 + bob], [46, 59 + bob], [32, 62 + bob], [18, 59 + bob]], (x, y) => K[y - bob < 55 ? 3 : y - bob > 58 ? 1 : 2]);
    poly([[28, 58 + bob], [36, 58 + bob], [39, 64], [25, 64]], (x) => K[x < 32 ? 2 : 1]);
    if (!war) {
      /* 3D center knot + crisp cream polka dots */
      ball(32, 58 + bob, 3.2, 2.5, K, { b: 0.2 });
      for (const [x, y] of [[20, 56], [25, 55], [39, 55], [44, 56], [29, 62], [35, 62]]) put(x, y + bob, 0xfff6e4);
    } else {
      poly([[39, 52 + bob], [45, 52 + bob], [58, 64], [51, 64]], 0x2c3633);
      rect(45, 57 + bob, 3, 3, 0x94a8a0);
      rect(29, 57 + bob, 6, 5, 0x26302d);
      rect(30, 58 + bob, 4, 3, 0xe8a23a);
      /* Padded headset arch behind ears */
      for (let a = 3.22; a < 6.22; a += 0.03) {
        rect(32 + Math.cos(a) * 23.8, 31 + bob + Math.sin(a) * 21.2, 2, 2, a > 4.2 && a < 5.2 ? 0x627a73 : 0x323f3c);
      }
    }
    /* Sculpted cat ears with deep inner crease & cream ear-fluff wisps */
    for (const sg of [-1, 1]) {
      const tx0 = 32 + sg * 20 + e[sg < 0 ? 0 : 2], ty = 4 + e[sg < 0 ? 1 : 3] + bob, bx0 = 32 + sg * 21.5, bx1 = 32 + sg * 6.5;
      poly(sg < 0 ? [[tx0, ty], [bx1, 20 + bob], [bx0, 30 + bob]] : [[tx0, ty], [bx0, 30 + bob], [bx1, 20 + bob]], (x) => F[sg < 0 ? (x < tx0 + 3 ? 4 : 3) : (x > tx0 - 1 ? 1 : 2)]);
      const ix = tx0 - sg * 2, iy = ty + 5.5;
      poly(sg < 0 ? [[ix, iy], [bx1 - sg * 3.8, 22 + bob], [bx0 - sg * 3.8, 27 + bob]] : [[ix, iy], [bx0 - sg * 3.8, 27 + bob], [bx1 - sg * 3.8, 22 + bob]], (x, y) => (y > 22 + bob ? mul(pink, 0.78) : pink));
      /* Fluffy cream ear-base tufts */
      line(32 + sg * 12, 23 + bob, 32 + sg * 16, 21 + bob, MZ[4]);
      line(32 + sg * 13, 25 + bob, 32 + sg * 17, 24 + bob, MZ[3]);
      if ((war || o.worn) && sg > 0) poly([[tx0 + 4, ty + 7], [tx0 - 4.5, ty + 11], [tx0 + 4, ty + 15]], -1);
    }
    /* Rounded head, layered cheek fluff & tabby markings */
    ball(32, 34 + bob, 22.2, 18.2, F);
    for (const sg of [-1, 1]) {
      poly([[32 + sg * 20, 37 + bob], [32 + sg * 27.5, 41.5 + bob], [32 + sg * 19, 45 + bob]], F[sg < 0 ? 3 : 1]);
      poly([[32 + sg * 19, 42.5 + bob], [32 + sg * 25.5, 48 + bob], [32 + sg * 16, 49 + bob]], F[sg < 0 ? 2 : 1]);
    }
    for (const [x, y0, h] of [[26, 17, 5], [31, 16, 7], [36, 17, 5]]) { rect(x, y0 + bob, 2, h, D); put(x, y0 + h + bob, D); }
    for (const sg of [-1, 1]) for (const [y, w] of [[35, 5], [39, 4]]) rect(sg < 0 ? 11 : 53 - w, y + bob, w, 2, D);
    /* Soft rosy cheeks in Market */
    if (!war && mood !== 'shock') {
      ball(16, 39 + bob, 3.2, 1.8, 0xf78c7e);
      ball(48, 39 + bob, 3.2, 1.8, 0xf78c7e);
    }
    /* Muzzle & pink nose */
    ball(32, 45 + bob, 10.8, 6.6, MZ);
    ball(32, 49 + bob, 6.2, 3.5, MZ, { b: -0.2 });
    poly([[29.5, 39 + bob], [34.5, 39 + bob], [32, 42 + bob]], pink);
    put(30, 39 + bob, mix(pink, 0xffffff, 0.55));
    if (war) { line(13, 23 + bob, 19, 29 + bob, 0xe0cabd); line(14, 23 + bob, 20, 29 + bob, mul(F[1], 0.88)); }
    const eo = { ink, iris, skin: mix(F[1], F[2], 0.6), white: war ? 0xf6efe0 : 0xffffff, tired: war ? 0.14 : 0, bag: war ? F[0] : undefined, irisK: 0.9, slit: 0, brow: war ? 0x4a423c : 0x9a4f18 };
    eye(21.5, 32 + bob, 10.2, 9.2, mood, -1, eo, blink);
    eye(42.5, 32 + bob, 10.2, 9.2, mood, 1, eo, blink);
    const my = 43 + bob, m = mood === 'glitch' ? 'concerned' : mood;
    put(31, 42 + bob, ink); put(32, 42 + bob, ink);
    if (m === 'bright') mouth(32, my, 5, 'bright', { ink });
    else if (m === 'shock') mouth(32, my + 1, 4, 'shock', { ink });
    else if (m === 'angry') mouth(32, my + 1, 5, 'angry', { ink });
    else if (m === 'overconfident') { for (const sg of [-1, 1]) for (let i = 0; i < 5; i++) put(32 - 0.5 + sg * (i + 0.5), my + [1, 2, 2, 1, 0][i] - (sg > 0 && i > 2 ? 1 : 0), ink); }
    else if (m === 'concerned') { for (let dx = -4; dx <= 3; dx++) put(32 + dx, my + 2 + (Math.abs(dx + 0.5) > 2.5 ? 1 : 0), ink); }
    else if (m === 'skeptical') { line(28, my + 2, 34, my + 1, ink); put(35, my, ink); put(36, my - 1, ink); }
    else if (m === 'resolved') { rect(27, my + 1, 10, 1, ink); put(26, my + 2, ink); put(37, my + 2, ink); }
    else for (const sg of [-1, 1]) for (let i = 0; i < 4; i++) put(32 - 0.5 + sg * (i + 0.5), my + [1, 2, 2, 1][i], ink);
    if (war) {
      for (const sg of [-1, 1]) {
        ball(32 + sg * 23.5, 36 + bob, 5, 8.2, ramp(0x4c615c, 0x0a1014, 0xc8ebe2));
        rect(32 + sg * 24.5 - (sg > 0 ? 1 : 0), 33 + bob, 2, 6, 0x1c2624);
        rect(32 + sg * 23.5 - (sg > 0 ? 1 : 0), 34 + bob, 1, 4, 0x3ddc84);
      }
    }
    if (mood === 'concerned' && !war) { put(52, 22 + bob, 0x9fd8f0); rect(51, 23 + bob, 3, 2, 0x9fd8f0); put(51, 23 + bob, 0xffffff); }
  }, 0.3, war ? 0x9cb8b2 : 0);
  const wc = war ? 0xdad4ca : 0xfff8ea, droop = mood === 'concerned' || mood === 'glitch' ? 2 : mood === 'angry' ? -2 : mood === 'bright' ? -1 : 0;
  for (const sg of [-1, 1]) for (const [dy, len] of [[-2, 13], [1, 14], [4, 12]]) line(32 + sg * 13, 45 + bob + dy * 0.6, 32 + sg * (13 + len), 44 + bob + dy * 1.8 + droop, wc);
  if (war) {
    line(9, 43 + bob, 13, 51 + bob, 0x222c29);
    line(10, 43 + bob, 14, 51 + bob, 0x5c736d);
    line(13, 51 + bob, 21, 54 + bob, 0x465954);
    const on = Math.sin(t * 3) > -0.6;
    rect(20, 52 + bob, 5, 5, 0x102420);
    rect(21, 53 + bob, 3, 3, on ? 0x3ddc84 : 0x1f6a50);
    if (on) put(21, 53 + bob, 0xe6fff2);
  }
}

// ---- Player, Pilots & Line 22: Dual-layer Food-Animal (Market) / War-Frame (War) ----
/** @type {Record<string, string>} */
const ALIAS = { std: 'tortoise', radar: 'bat', heavy: 'tiger', sniper: 'seal' };
const BY_SHORT = Object.fromEntries(Object.entries(SPEC).map(([k, v]) => [v.s, k]));
/** @param {string} [head] */
const speciesOf = (head) => {
  const h = String(head || 'head_std').replace(/^(head_|p_|core_)/, '');
  if (ALIAS[h]) return ALIAS[h];
  if (SPEC[h]) return SPEC[h].s;
  return h;
};

/** Canonical food-palette colours `[A, B, G]` for each species so Pilot cards look vibrant & distinct. */
const BASE_SPECIES_PAINT = /** @type {Record<string, [number, number, number]>} */ ({
  tortoise: [0x88c45c, 0xd94e34, 0x6ff2ff],
  seal: [0xfbf4e6, 0xff6b4a, 0x6ff2ff],
  tiger: [0xf29a30, 0xd8442f, 0xffc94a],
  bat: [0x8c52b5, 0x62b858, 0xff7ad9],
  newt: [0xe8643c, 0xf6dc96, 0x8dff6a],
  giraffe: [0xf6cf5c, 0xe03c32, 0x6ff2ff],
  lobster: [0xd94832, 0xf5c84c, 0xffc94a],
  cheetah: [0xe8a444, 0x7a4224, 0xffc94a],
  penguin: [0x3e4f69, 0xe8a44c, 0x6ff2ff],
  fox: [0xeb8c38, 0xe6c068, 0xffc94a],
  mammoth: [0xf4a8c8, 0x9ce0a8, 0xff7ad9],
  beaver: [0xb57438, 0xf5906e, 0x6ff2ff],
  axolotl: [0xf7b2c8, 0x7ec850, 0x8dff6a],
  boar: [0x9e6240, 0xe6b85c, 0xff5a4a],
  capybara: [0xc48c58, 0xd8442f, 0x8dff6a],
  basilisk: [0x78b868, 0x4a342c, 0xff7ad9],
  badger: [0x6e6a74, 0xfbf4e6, 0x6ff2ff],
  toque: [0xf4e6cf, 0xd8442f, 0x6ff2ff],
  kettle: [0xd98438, 0xf2c84b, 0xffc94a],
  cloche: [0x505868, 0xf0b83a, 0xffc94a],
  espresso: [0xd4e0e8, 0x7a4224, 0xffc94a],
  cruet: [0xc89a5a, 0x4e3c34, 0x6ff2ff],
  brulee: [0xf6df9e, 0xd86828, 0x6ff2ff],
  colander: [0xe8b844, 0xd8442f, 0x8dff6a],
  sorbet: [0x8ff5d8, 0xff8ab8, 0x6ff2ff],
  angler: [0x6a5498, 0xff8ab8, 0xffc94a],
  hammer: [0x6c9688, 0x9ce06c, 0x8dff6a],
  toucan: [0x383e4c, 0xe89c38, 0xffc94a],
  triceratops: [0xd89842, 0xf2bc38, 0xff5a4a],
});
/** @param {string} sp @returns {HP.Paint} */
export function speciesPaint(sp) {
  if (BASE_SPECIES_PAINT[sp]) { const [A, B, G] = BASE_SPECIES_PAINT[sp]; return { A, B, G }; }
  const full = BY_SHORT[sp], S0 = full && SPEC[full];
  if (S0 && S0.c && S0.c.c) return { A: S0.skin || S0.c.c[0], B: S0.c.c[1] || 0xd8553a, G: 0x6ff2ff };
  return { A: 0x8fb86a, B: 0xd8553a, G: 0x6ff2ff };
}

/** @type {Record<string, (dx: number, dy: number, sg: number) => boolean>} */
const LED = {
  bright: (dx, dy) => Math.abs(dy - (-2.2 + dx * dx * 0.24)) < 1.15 && Math.abs(dx) <= 4,
  overconfident: (dx, dy) => Math.abs(dy - (-1.6 + dx * dx * 0.2)) < 1.05 && Math.abs(dx) <= 4,
  concerned: (dx, dy, sg) => (dx / 3.6) ** 2 + (dy / 2.9) ** 2 <= 1 && dy >= -3.4 + (sg * dx + 4) * 0.5,
  angry: (dx, dy, sg) => (dx / 4.2) ** 2 + (dy / 2.9) ** 2 <= 1 && dy >= -3 + (-sg * dx + 4) * 0.62,
  shock: (dx, dy) => { const d = (dx / 4.3) ** 2 + (dy / 3.9) ** 2; return d <= 1 && d >= 0.42; },
  skeptical: (dx, dy, sg) => (sg < 0 ? Math.abs(dy - 1) < 0.9 && Math.abs(dx) <= 4 : (dx / 3.8) ** 2 + ((dy + 1) / 3) ** 2 <= 1),
  resolved: (dx, dy) => Math.abs(dy) < 1.4 && Math.abs(dx) <= 4.2 && !(Math.abs(dx) > 3.6 && Math.abs(dy) > 0.6),
  glitch: (dx, dy) => (dx / 3.6) ** 2 + (dy / 2.9) ** 2 <= 1 && ((dy + 9) % 3 | 0) !== 0,
  plain: (dx, dy) => (dx / 3.6) ** 2 + (dy / 2.9) ** 2 <= 1,
};

/** Animal ears, horns, antennae, gills and crests behind the head. */
function topper(sp, A, B, y0) {
  const ear = (/** @type {number} */ h, /** @type {number} */ w, /** @type {number} */ out, /** @type {number} */ tip) => {
    for (const sg of [-1, 1]) {
      const bx = 32 + sg * 12, tx = 32 + sg * (12 + out);
      poly(sg < 0 ? [[tx, y0 - h], [bx + w, y0 + 6], [bx - w, y0 + 10]] : [[tx, y0 - h], [bx + w, y0 + 10], [bx - w, y0 + 6]], (x, y) => (tip && y < y0 - h + tip ? B[2] : A[sg < 0 ? 3 : 1]));
      poly(sg < 0 ? [[tx + 1, y0 - h + 5], [bx + w - 3, y0 + 6], [bx - w + 3, y0 + 8]] : [[tx - 1, y0 - h + 5], [bx + w - 3, y0 + 8], [bx - w + 3, y0 + 6]], 0xf29d92);
    }
  };
  const round = (/** @type {number} */ r, /** @type {number} */ x, /** @type {number} */ y) => {
    for (const sg of [-1, 1]) { ball(32 + sg * x, y0 + y, r, r, A); ball(32 + sg * x, y0 + y + 0.5, r * 0.55, r * 0.55, 0xf4a498, { b: -0.1 }); }
  };
  const antenna = (/** @type {number} */ len, /** @type {number} */ sway, /** @type {number} */ knob) => {
    for (const sg of [-1, 1]) {
      line(32 + sg * 8, y0 + 4, 32 + sg * (8 + sway), y0 - len, A[1]);
      line(32 + sg * 9, y0 + 4, 32 + sg * (9 + sway), y0 - len, A[3]);
      if (knob) ball(32 + sg * (8.5 + sway), y0 - len, knob, knob, B);
    }
  };
  switch (sp) {
    case 'fox': ear(15, 6, 3, 5); break;
    case 'bat': ear(17, 8, 7, 0); break;
    case 'tiger': ear(9, 6, 4, 0); break;
    case 'cheetah': ear(8, 5, 5, 0); break;
    case 'lynx': ear(12, 5, 4, 0); for (const sg of [-1, 1]) line(32 + sg * 16, y0 - 11, 32 + sg * 18, y0 - 16, A[0]); break;
    case 'badger': round(5.5, 16, 3); break;
    case 'hare': for (const sg of [-1, 1]) { ball(32 + sg * 9, y0 - 6, 4.5, 13, A); ball(32 + sg * 9, y0 - 5, 2.2, 9, 0xf4a498); } break;
    case 'hamster': round(6.5, 16, 3); break;
    case 'koala': round(9.5, 19, 6); break;
    case 'capybara': round(4.5, 15, 2); break;
    case 'beaver': round(5, 16, 3); break;
    case 'otter': round(4.5, 17, 4); break;
    case 'mammoth': round(10, 22, 14); break;
    case 'sheep': for (const [x, y, r] of [[20, 2, 7], [28, -2, 7], [37, -2, 7], [45, 2, 7], [32, 0, 8]]) ball(x, y0 + y, r, r, ramp(0xfffaf0, 0x6a6a8a, 0xffffff)); for (const sg of [-1, 1]) ball(32 + sg * 22, y0 + 13, 5, 3, A); break;
    case 'yeti': for (let i = 0; i < 9; i++) poly([[14 + i * 4, y0 + 8], [18 + i * 4, y0 + 8], [16 + i * 4 + (i - 4) * 0.8, y0 - 6 - (i % 2) * 3]], ramp(0xeef6ff, 0x5a6a8a)[i % 2 ? 3 : 2]); break;
    case 'ram': for (const sg of [-1, 1]) { ball(32 + sg * 19, y0 + 9, 8, 8, B); ball(32 + sg * 19, y0 + 9, 4.5, 4.5, B[0]); } break;
    case 'goat': for (const sg of [-1, 1]) { poly([[32 + sg * 7, y0 + 5], [32 + sg * 13, y0 + 4], [32 + sg * 19, y0 - 13]], B[sg < 0 ? 3 : 1]); ball(32 + sg * 22, y0 + 14, 5, 2.5, A); } break;
    case 'rhino': ear(6, 4, 5, 0); break;
    case 'giraffe': for (const sg of [-1, 1]) { rect(32 + sg * 9 - 1, y0 - 9, 3, 12, A[2]); ball(32 + sg * 9 + 0.5, y0 - 10, 3.2, 3.2, B); ball(32 + sg * 21, y0 + 10, 5.5, 3, A); } break;
    case 'boar': ear(8, 5, 6, 0); break;
    case 'owl': ear(10, 5, 7, 4); break;
    case 'rooster': for (const [x, r] of [[26, 4.5], [32, 6], [38, 4.5]]) ball(x, y0 - 1 - (x === 32 ? 3 : 0), r, r + 1, ramp(0xd8372a, 0x4a1030)); break;
    case 'crab': for (const sg of [-1, 1]) { rect(32 + sg * 8 - 1, y0 - 7, 2, 10, A[1]); ball(32 + sg * 8, y0 - 8, 3, 3, ramp(0xfffaf0)); put(32 + sg * 8, y0 - 8, 0x14161c); } break;
    case 'lobster': antenna(15, 12, 0); break;
    case 'prawn': antenna(16, 14, 0); break;
    case 'mantis': antenna(14, 6, 0); break;
    case 'caterpillar': antenna(9, 3, 2.4); break;
    case 'axolotl': for (const sg of [-1, 1]) for (const [a, l] of [[-0.9, 13], [-0.35, 14], [0.2, 12]]) { const x1 = 32 + sg * (19 + Math.cos(a) * l), y1 = y0 + 16 + Math.sin(a) * l; line(32 + sg * 18, y0 + 16, x1, y1, B[2], 2); ball(x1 + 0.5, y1 + 0.5, 2.2, 2.2, B[3]); } break;
    case 'newt': case 'salamander': for (const sg of [-1, 1]) for (const [a, l] of [[-0.6, 10], [0, 11]]) { const x1 = 32 + sg * (18 + Math.cos(a) * l), y1 = y0 + 15 + Math.sin(a) * l; line(32 + sg * 17, y0 + 15, x1, y1, B[2], 2); } break;
    case 'basilisk': poly([[22, y0 + 4], [42, y0 + 4], [46, y0 - 10], [38, y0 - 5], [33, y0 - 14], [28, y0 - 6], [20, y0 - 9]], (x) => B[(x >> 1) % 2 ? 2 : 3]); break;
    case 'chameleon': poly([[20, y0 + 6], [44, y0 + 6], [38, y0 - 12], [30, y0 - 9]], (x) => A[x < 30 ? 3 : 1]); break;
    case 'cobra': ball(32, y0 + 22, 29, 23, A); ball(32, y0 + 22, 24, 19, B, { b: -0.2 }); break;
    case 'shark': poly([[27, y0 + 4], [41, y0 + 4], [39, y0 - 13]], (x) => A[x < 34 ? 3 : 1]); break;
    case 'kraken': for (const sg of [-1, 1]) for (const k of [0, 1]) { const x = 32 + sg * (20 + k * 5); for (let i = 0; i < 14; i++) ball(x + Math.sin(i * 0.6 + k) * 2 * sg, y0 + 22 + i * 1.6, 2.6 - i * 0.1, 2.6 - i * 0.1, i % 3 ? A : B); } break;
    case 'porcupine': for (let i = 0; i < 11; i++) { const a = -2.6 + i * 0.21; line(32 + Math.cos(a) * 12, y0 + 12 + Math.sin(a) * 10, 32 + Math.cos(a) * 26, y0 + 12 + Math.sin(a) * 23, i % 2 ? 0xfff6e0 : A[0], 2); } break;
    case 'kettle': for (const sg of [-1, 1]) rect(32 + sg * 13 - 1, y0 - 8, 3, 12, B[2]); rect(19, y0 - 10, 26, 4, B[0]); ball(49, y0 + 14, 5, 3.5, A); break;
    case 'cloche': ball(32, y0 + 8, 26, 6, A); ball(32, y0 - 5, 4.5, 3.5, B); break;
    case 'espresso': poly([[20, y0 + 5], [44, y0 + 5], [38, y0 - 6], [26, y0 - 6]], (x) => A[x < 32 ? 3 : 1]); ball(32, y0 - 9, 3.5, 3.5, B); rect(9, y0 + 8, 5, 12, B[1]); break;
    case 'cruet': ball(23, y0 - 3, 6.5, 8, ramp(0xfffaf0, 0x7a7888, 0xffffff)); ball(41, y0 - 2, 6.5, 7, B); rect(31, y0 - 10, 2, 12, A[2]); break;
    case 'brulee': rect(29, y0 - 9, 6, 11, B[2]); ball(32, y0 - 10, 3, 3, 0xff6a4a); for (const sg of [-1, 1]) rect(32 + sg * 22 - 2, y0 + 12, 4, 5, B[3]); break;
    case 'colander': ball(32, y0 + 2, 25, 9, A); for (const sg of [-1, 1]) ball(32 + sg * 25, y0 + 5, 3.5, 3.5, B); break;
    case 'sorbet': for (const [dx, h, col] of [[-7, 12, 0x8ff5d8], [7, 11, 0xff8ab8], [0, 15, 0xdff6ff]]) poly([[32 + dx - 5, y0 + 4], [32 + dx + 5, y0 + 4], [32 + dx, y0 - h]], col); break;
    case 'angler': line(32, y0 + 2, 42, y0 - 11, B[2], 2); line(42, y0 - 11, 49, y0 - 3, B[3], 2); ball(50, y0, 4.2, 4.2, ramp(0xffe066, 0x9a5818, 0xffffff)); break;
    case 'hammer': rect(5, y0 + 10, 54, 7, A[2]); for (const sg of [-1, 1]) ball(32 + sg * 26, y0 + 13, 4.5, 5, B); break;
    case 'toucan': poly([[27, y0 + 4], [37, y0 + 4], [33, y0 - 9]], B[2]); break;
    case 'triceratops': ball(32, y0 + 11, 27, 18, B); for (const sg of [-1, 1]) poly([[32 + sg * 8, y0 + 5], [32 + sg * 13, y0 + 5], [32 + sg * 19, y0 - 12]], ramp(0xfff6e0)[4]); break;
    default: break;
  }
}

/** Market-layer culinary garnishes perched on the crown so every food-animal reads unmistakably as its dish! */
function foodCrown(sp, B, y0) {
  const cream = ramp(0xfffaf0, 0x9a8880, 0xffffff);
  if (sp === 'tortoise') {
    /* Crisp folded white baker's Paper Hat with red band */
    poly([[20, y0 + 4], [44, y0 + 4], [42, y0 - 5], [32, y0 - 7], [22, y0 - 5]], (x) => cream[x < 32 ? 4 : 2]);
    rect(20, y0 + 2, 24, 3, B[2]);
  } else if (sp === 'seal') {
    /* Glossy Salmon Nigiri slice with white sashimi marbling stripes */
    ball(32, y0 + 3, 17, 6.5, ramp(0xff6b4a, 0x8a2820, 0xffcab8), { clip: (/** @type {number} */ x, /** @type {number} */ y) => y <= y0 + 7 });
    for (const x0 of [21, 28, 35, 41]) line(x0, y0 - 2, x0 + 3, y0 + 6, 0xfff6ee);
  } else if (sp === 'giraffe' || sp === 'mammoth' || sp === 'yeti' || sp === 'lynx') {
    /* Swirled Whipped Cream / Mochi / Meringue scoop + glossy red cherry! */
    const sc = sp === 'mammoth' ? ramp(0xffb8d8, 0x8a4868, 0xffffff) : sp === 'lynx' ? ramp(0xffe868, 0x9a6820, 0xffffff) : cream;
    ball(32, y0 + 1, 9.5, 5.5, sc);
    ball(32, y0 - 3, 6.5, 4, sc);
    ball(32, y0 - 7.5, 3.2, 3.2, ramp(0xe63828, 0x5c1014, 0xffb0a8));
    put(31, y0 - 9, 0xffffff);
  } else if (sp === 'penguin' || sp === 'walrus') {
    /* Golden Pancake / Waffle stack + melting butter pat */
    const cake = ramp(0xe8a44c, 0x6e3818, 0xffdf9a);
    ball(32, y0 + 2, 12, 3.5, cake); ball(32, y0 - 1, 10.5, 3.2, cake);
    rect(29, y0 - 5, 6, 3, 0xffe45c); rect(30, y0 - 5, 3, 2, 0xfff9b8);
  } else if (sp === 'bat') {
    /* Plump Berry cluster + fresh green mint leaf */
    for (const [dx, dy, r] of [[-4, 1, 4], [4, 1, 4], [0, -2, 4.4]]) {
      ball(32 + dx, y0 + dy, r, r, ramp(0x7c3ca8, 0x28103c, 0xd8a8ff));
      put(32 + dx - 1, y0 + dy - 1, 0xf2dcff);
    }
    poly([[22, y0 + 2], [28, y0], [26, y0 + 5]], 0x62c448);
  } else if (sp === 'newt' || sp === 'salamander') {
    /* Ramen Narutomaki fishcake swirl + scallion */
    ball(32, y0 + 1, 7.5, 5, cream);
    ball(32, y0 + 1, 3.5, 2.4, 0xff7298);
    put(32, y0 + 1, 0xffffff);
  } else if (sp === 'dodo' || sp === 'python' || sp === 'kraken') {
    /* Pink-iced Donut / Golden Croissant ring */
    ball(32, y0 + 1, 11, 4.5, ramp(0xe6a24c, 0x6e3818, 0xffdf9a));
    if (sp === 'dodo') {
      ball(32, y0, 10.5, 3.5, ramp(0xff82b0, 0x8a2854, 0xffd8ea));
      put(27, y0 - 1, 0xfff898); put(33, y0 - 2, 0x8ef0ff); put(37, y0, 0xffffff);
    }
  } else if (sp === 'popcorn' || sp === 'porcupine') {
    for (const [dx, dy] of [[-5, 0], [5, 0], [0, -3]]) ball(32 + dx, y0 + dy, 4.5, 4, ramp(0xfff6d4, 0xb88838, 0xffffff));
  } else if (sp === 'lobster' || sp === 'crab') {
    /* Rich golden Hollandaise / Curry pour */
    ball(32, y0 + 2, 13, 4.5, ramp(0xffcf48, 0x9a5c14, 0xfff8b8));
    ball(27, y0 + 5, 2.5, 3.5, 0xffcf48); ball(38, y0 + 4.5, 2.2, 3, 0xffcf48);
  } else if (sp === 'fox') {
    /* Crisp golden Fortune Cookie + white paper fortune slip! */
    ball(32, y0 + 1, 7.5, 4.5, ramp(0xebc062, 0x7a4c18, 0xfff2b2));
    rect(35, y0 - 1, 6, 2, 0xffffff);
  } else if (sp === 'axolotl') {
    /* Halved Avocado with glossy brown pit on crown! */
    ball(32, y0 + 1, 9.5, 4.5, ramp(0x9be060, 0x2c5c20, 0xe4ffaa));
    ball(32, y0, 4, 3.2, ramp(0x7a4424, 0x2e140c, 0xc88254));
  } else if (sp === 'beaver') {
    /* Seeded golden Bagel & cream cheese ring! */
    ball(32, y0 + 1, 10.5, 4, ramp(0xdc8c34, 0x6a3014, 0xffd88c));
    ball(32, y0 + 2.5, 9.5, 2, cream);
  } else if (sp === 'tiger' || sp === 'triceratops') {
    /* Crispy golden Taco / Nacho crest with cheddar & salsa bits! */
    ball(32, y0 + 1, 9.5, 4.5, ramp(0xf2bc3c, 0x7a4814, 0xfff29a));
    put(29, y0 - 1, 0x62cc44); put(32, y0 - 2, 0xe03c2c); put(35, y0 - 1, 0x62cc44);
  } else if (sp === 'brulee') {
    ball(32, y0 + 2, 13, 4, ramp(0xd87824, 0x6a2c10, 0xffdf98));
  } else if (sp === 'hammer') {
    ball(32, y0 + 1, 7.5, 4.5, ramp(0x98e068, 0x386c24, 0xe4ffb8));
    ball(38, y0 + 2, 5, 2.5, 0xf7a8b8);
  } else if (sp === 'sorbet') {
    rect(20, y0 + 2, 24, 3, 0xe2eef6);
    line(40, y0 + 2, 46, y0 - 9, 0xe6ac62, 2);
  } else if (sp === 'colander') {
    ball(32, y0 - 6, 4.5, 3, ramp(0xe03c2c, 0x5c1014, 0xffa898));
    poly([[26, y0 - 6], [31, y0 - 8], [29, y0 - 4]], 0x62c448);
  }
}

/** @param {number} t @param {string} mood @param {any} paint @param {string} [head] @param {any} [o] */
function frame(t, mood, paint, head, o = {}) {
  const sp = speciesOf(head), defP = speciesPaint(sp);
  const useToque = !!(o.toque || sp === 'toque');
  const pA = num(paint && paint.A !== undefined ? paint.A : defP.A);
  const pB = num(paint && paint.B !== undefined ? paint.B : defP.B);
  const G = num(paint && paint.G !== undefined ? paint.G : defP.G);
  const war = Theme.idx;
  const A = ramp(war ? mix(pA, 0x485652, 0.42) : pA, war ? 0x121a20 : 0x3a2030);
  const B = ramp(war ? mix(pB, 0x4a3c38, 0.25) : pB, 0x24142c);
  const steel = ramp(0x526068, 0x101822, 0xc4dce8), coat = ramp(0xfffaf0, 0x8c7874, 0xffffff), bone = ramp(0xfff6e4, 0x6a5a68, 0xffffff);
  const dy = mood === 'shock' ? -2 : mood === 'concerned' ? 1 : mood === 'bright' ? Math.round(Math.sin(t * 5) * 0.6) : 0;
  const hy = 32 + dy, y0 = hy - 18;
  const shell = /tortoise|armadillo|oyster|golem|cloche|colander/.test(sp), wide = /mammoth|walrus|golem|rhino|yeti|cloche|angler|triceratops/.test(sp), slim = /cobra|python|viper|mantis|newt|gecko|hare|espresso|toucan/.test(sp);
  const rx = wide ? 22 : slim ? 18.5 : 20.5, ry = 17.5;
  const blink = Math.sin(t * 1.7 + 1) > 0.985 && mood !== 'shock';

  if (!war) {
    /* ================ MARKET LAYER: COZY FOOD-ANIMAL CATERER ================ */
    figure(() => {
      /* Warm cream chef's jacket shoulders + trim piping + wooden/candy buttons */
      ball(32, 68, 30, 15.5, coat);
      poly([[22, 52 + dy], [42, 52 + dy], [36, 61], [28, 61]], B[2]);
      line(21, 53 + dy, 28, 63, coat[1]); line(43, 53 + dy, 36, 63, coat[1]);
      for (const bx of [25, 39]) ball(bx, 59, 1.8, 1.8, sp === 'golem' ? 0xff5278 : 0xd89a3c);
      if (o.kerchief) {
        poly([[18, 52 + dy], [46, 52 + dy], [42, 58 + dy], [32, 62], [22, 58 + dy]], (x, y) => B[y < 55 + dy ? 3 : 2]);
        put(26, 55 + dy, 0xfff6e4); put(38, 55 + dy, 0xfff6e4); put(32, 58 + dy, 0xfff6e4);
      }
      topper(sp, A, B, y0);
      if (useToque) {
        for (const [x, r] of [[21, 8.2], [32, 10], [43, 8.2]]) ball(x, y0 - 5 - (x === 32 ? 2 : 0), r, r, coat);
        rect(18, y0 - 1, 28, 7, coat[2]);
      } else {
        foodCrown(sp, B, y0);
      }
      /* Warm rounded animal head */
      ball(32, hy, rx, ry, A);
      if (useToque) {
        rect(15, y0 + 2, 34, 5, coat[3]); rect(15, y0 + 6, 34, 1, coat[1]);
        for (const x of [20, 26, 32, 38, 44]) rect(x, y0 + 2, 1, 4, coat[1]);
      } else if (sp === 'golem') {
        /* Crisp white royal icing wave across gingerbread brow! */
        for (let x = 14; x <= 50; x++) {
          const iy = y0 + 5 + Math.round(Math.sin(x * 0.55) * 1.4);
          put(x, iy, 0xffffff); put(x, iy + 1, 0xfff0dc);
        }
      } else if (sp === 'tiger') {
        for (const x of [26, 31, 36]) rect(x, y0 + 2, 2, 5, A[0]);
      } else if (sp === 'badger') {
        rect(29, y0 + 1, 6, 16, 0xfff8ec);
      } else if (/beaver|hamster|boar|goat/.test(sp)) {
        for (const [sx, sy] of [[24, 4], [31, 3], [38, 4], [28, 7], [35, 7]]) rect(sx, y0 + sy, 2, 1, 0xfff8e0);
      }
      if (/giraffe|cheetah|salamander/.test(sp)) {
        for (const [x, y] of [[17, 25], [46, 24], [19, 41], [45, 41]]) ball(x, y + dy, 2.2, 1.8, sp === 'cheetah' ? A[0] : B[1]);
      }
      if (sp === 'penguin') ball(32, hy + 4, rx - 5, ry - 4, bone, { b: 0.15 });
      /* Soft rosy blush cheeks */
      if (mood !== 'shock') {
        ball(32 - rx + 6, hy + 5, 3.4, 2, 0xff887c);
        ball(32 + rx - 6, hy + 5, 3.4, 2, 0xff887c);
      }
      /* Expressive living eyes! */
      const ink = 0x291518, iris = sp === 'seal' || sp === 'penguin' ? 0x4c688a : sp === 'bat' ? 0xb84898 : 0xc87a24;
      const eo = { ink, iris, skin: mix(A[1], A[2], 0.5), white: 0xffffff, irisK: 0.86, brow: A[0] };
      eye(22.5, hy - 1, 9.4, 8.8, mood, -1, eo, blink);
      eye(41.5, hy - 1, 9.4, 8.8, mood, 1, eo, blink);
      if (sp === 'seal' || sp === 'toque' || sp === 'brulee') {
        for (const cx of (sp === 'seal' ? [41.5] : [22.5, 41.5])) {
          for (let a = 0; a < 6.3; a += 0.18) put(cx + Math.cos(a) * 6.8, hy - 1 + Math.sin(a) * 6.5, 0xebc44c);
        }
        if (sp === 'seal') line(47, hy + 3, 50, hy + 13, 0xebc44c);
        else rect(29, hy - 2, 6, 2, 0xebc44c);
      }
      /* Species snouts, beaks, tusks, buck-teeth & smiling mouths */
      const my = hy + 9;
      if (/owl|penguin|rooster|dodo|goose|toucan/.test(sp)) {
        const bk = ramp(sp === 'dodo' ? 0xe8c060 : sp === 'toucan' ? 0xe89c38 : 0xf5982a, 0x5a2814, 0xffe898);
        if (sp === 'goose') { ball(32, hy + 8, 8.5, 3.8, bk); line(24, hy + 8, 40, hy + 8, 0x8a4812); }
        else if (sp === 'toucan') { poly([[26, hy + 3], [44, hy + 5], [48, hy + 14], [32, hy + 13]], (x) => (x > 43 ? 0x5a2e18 : bk[x < 35 ? 3 : 2])); }
        else { poly([[27, hy + 5], [37, hy + 5], [32, hy + 13]], (x) => bk[x < 32 ? 3 : 2]); }
        if (sp === 'rooster') ball(32, hy + 15, 3, 3.5, ramp(0xd8372a, 0x4a1030));
      } else if (sp === 'boar') {
        ball(32, hy + 7, 7, 4.8, ramp(0xf4988c, 0x6a2830, 0xffd8d0));
        rect(29, hy + 6, 2, 2, ink); rect(33, hy + 6, 2, 2, ink);
        for (const sg of [-1, 1]) poly([[32 + sg * 8, hy + 11], [32 + sg * 11, hy + 10], [32 + sg * 12, hy + 4]], bone[4]);
      } else if (sp === 'mammoth') {
        for (const sg of [-1, 1]) poly([[32 + sg * 8, hy + 10], [32 + sg * 12, hy + 9], [32 + sg * 16, hy + 22], [32 + sg * 12, hy + 18]], bone[4]);
        for (let i = 0; i < 8; i++) ball(32 + Math.sin(i * 0.5) * 1.4, hy + 8 + i * 2.2, 4.2 - i * 0.2, 2.2, A);
      } else {
        if (/seal|tiger|lynx|cheetah|fox|otter|hamster|beaver|hare|capybara|badger|walrus/.test(sp)) {
          ball(32, hy + 7.5, 7.8, 4.8, bone);
          poly([[30, hy + 4], [34, hy + 4], [32, hy + 6.5]], sp === 'fox' || sp === 'seal' || sp === 'badger' ? ink : 0xe87468);
        }
        mouth(32, my, 4, mood === 'glitch' ? 'concerned' : mood, { ink });
        if (/beaver|hamster|hare|capybara/.test(sp) && mood !== 'shock') {
          rect(30, my + 1, 2, 3, 0xffffff); rect(32, my + 1, 2, 3, 0xfff4dc);
        }
        if (sp === 'angler') {
          for (const fx of [25, 29, 35, 39]) poly([[fx - 1, my + 3], [fx + 1, my + 3], [fx, my - 2]], bone[4]);
        }
        if (sp === 'triceratops') poly([[29, hy + 7], [35, hy + 7], [32, hy + 1]], 0xffe066);
        if (sp === 'walrus') {
          for (const sg of [-1, 1]) poly([[32 + sg * 4, my + 1], [32 + sg * 7, my + 1], [32 + sg * 6, my + 12]], bone[4]);
        }
      }
      if (o.scorch) {
        /* Warm flour / cocoa dust smudges in the kitchen! */
        for (const [x, y, r] of [[18, hy - 8, 3.5], [45, hy + 7, 4]]) ball(x, y, r, r * 0.8, 0xfff8ec);
      }
    }, 0.3);
    if (/seal|otter|tiger|lynx|cheetah|fox|hamster|walrus/.test(sp)) {
      for (const sg of [-1, 1]) for (const k of [0, 1]) line(32 + sg * 11, hy + 8 + k * 2, 32 + sg * 19, hy + 7 + k * 3, 0xfffaf0);
    }
    return;
  }

  /* ================ WAR LAYER: WEATHERED ARMOURED WAR-FRAME ================ */
  figure(() => {
    /* Heavy gunmetal shoulders, pauldrons, hydraulic collar pistons & bolts */
    ball(32, 70, 31, 15, steel);
    for (const sg of [-1, 1]) {
      ball(32 + sg * 25, 62, 10, 8, A);
      rect(32 + sg * 25 - 1, 55, 3, 9, B[2]);
      rect(32 + sg * 13 - 1, 49 + dy, 3, 8, steel[3]);
    }
    rect(22, 50 + dy, 20, 6, steel[1]); rect(22, 50 + dy, 20, 1, steel[4]);
    for (const x of [25, 31, 37]) rect(x, 52 + dy, 2, 3, steel[0]);
    topper(sp, A, B, y0);
    /* Line 22 in War: cantilevered OWL Radar Dish mast instead of a white chef toque! */
    if (useToque) {
      rect(41, y0 - 11, 3, 14, steel[2]);
      ball(42.5, y0 - 11, 7.5, 4.2, steel, { b: 0.15 });
      put(42, y0 - 12, 0x4ad8ff); put(43, y0 - 12, 0xffffff);
    }
    /* Chamfered armoured casque + jaw plate */
    ball(32, hy, rx, ry, A);
    poly([[32 - rx + 3, hy + 6], [32 + rx - 3, hy + 6], [32 + rx - 9, hy + 21], [32 - rx + 9, hy + 21]], (x) => A[x < 24 ? 2 : x > 42 ? 0 : 1]);
    if (shell) {
      for (let i = -2; i <= 2; i++) line(32 + i * 7, y0 + 2 + Math.abs(i), 32 + i * 9, y0 + 12, A[0]);
      line(13, y0 + 12, 51, y0 + 12, A[0]);
    } else {
      rect(30, y0 + 1, 4, 9, B[2]); rect(30, y0 + 1, 1, 9, B[3]);
    }
    /* Recessed armoured visor + scanlines + glowing optical LEDs */
    const vy = hy - 1, glass = mix(G, 0x05080c, 0.86), led = mix(G, 0xffffff, mood === 'angry' ? 0.12 : 0.48), ledC = mood === 'angry' ? mix(led, 0xff5a3a, 0.45) : led;
    ball(32, vy, rx - 2.5, 8.8, 0x0e1217);
    ball(32, vy, rx - 4.2, 7.2, glass);
    for (let y = vy - 5; y <= vy + 5; y += 2) for (let x = Math.round(32 - rx + 6); x <= Math.round(32 + rx - 6); x++) {
      if (get(x, y) === glass) put(x, y, mul(glass, 0.72));
    }
    for (let i = 0; i < 8; i++) put(18 + i, vy - 5 + (i >> 2), mix(glass, 0xffffff, 0.34));
    const test = LED[mood] || LED.plain, lit = [];
    for (const sg of [-1, 1]) {
      const ex = 32 + sg * 8;
      for (let j = -4; j <= 4; j++) for (let i = -5; i <= 5; i++) {
        if (blink ? j === 0 && Math.abs(i) <= 4 : test(i, j, sg)) lit.push([ex + i, vy + j]);
      }
    }
    for (const [x, y] of lit) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cur = get(x + a, y + b);
      if (cur === glass || cur === mul(glass, 0.72)) put(x + a, y + b, mix(glass, ledC, 0.48));
    }
    for (const [x, y] of lit) put(x, y, ledC);
    if (sp === 'seal') {
      for (let a = 0; a < 6.3; a += 0.18) put(40 + Math.cos(a) * 7, vy + Math.sin(a) * 6.5, 0xe8c86a);
      line(46, vy + 4, 49, vy + 14, 0xe8c86a);
    }
    /* Armoured jaw grille & cheek bolts */
    const my = hy + 13, dark = 0x0d1014;
    rect(24, my - 2, 16, 8, B[1]); rect(24, my - 2, 16, 1, B[3]); rect(24, my + 5, 16, 1, B[0]);
    if (mood === 'shock') { ball(32, my + 2, 3.5, 3.5, dark); put(31, my + 1, mix(G, dark, 0.5)); }
    else if (mood === 'angry') { rect(26, my, 12, 4, dark); for (let x = 27; x < 37; x += 2) rect(x, my + 1, 1, 2, 0xff6a4a); }
    else if (mood === 'bright' || mood === 'overconfident') {
      for (let dx = -5; dx <= 5; dx++) { const y = my + 1 + Math.round((1 - (dx / 5) ** 2) * 2.4); put(32 + dx, y, dark); put(32 + dx, y - 1, Math.abs(dx) < 5 ? led : dark); }
    } else if (mood === 'concerned') {
      for (let dx = -4; dx <= 4; dx++) put(32 + dx, my + 1 + Math.round(((dx / 4) ** 2) * 2), dark);
    } else if (mood === 'skeptical') {
      line(27, my + 3, 35, my + 1, dark); put(36, my, dark); put(37, my, dark);
    } else if (mood === 'resolved') {
      rect(26, my + 1, 12, 2, dark); rect(26, my + 4, 12, 1, B[0]);
    } else {
      for (const x of [27, 30, 33, 36]) rect(x, my, 2, 4, dark);
    }
    for (const sg of [-1, 1]) ball(32 + sg * (rx - 4), hy + 9, 2, 2, steel);
    if (sp === 'boar') for (const sg of [-1, 1]) poly([[32 + sg * 9, hy + 14], [32 + sg * 12, hy + 13], [32 + sg * 13, hy + 4]], steel[4]);
    if (sp === 'walrus') for (const sg of [-1, 1]) poly([[32 + sg * 4, hy + 14], [32 + sg * 8, hy + 14], [32 + sg * 7, hy + 29]], steel[4]);
    if (sp === 'mammoth') for (const sg of [-1, 1]) poly([[32 + sg * 8, hy + 13], [32 + sg * 12, hy + 12], [32 + sg * 17, hy + 27], [32 + sg * 13, hy + 22]], steel[4]);
    if (sp === 'rhino') poly([[28, hy + 9], [36, hy + 9], [33, hy - 6]], (x) => steel[x < 32 ? 4 : 2]);
    if (o.scorch) {
      for (const [x, y, r] of [[18, hy - 9, 4], [45, hy + 9, 5], [40, hy - 12, 3]]) {
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          if (i * i + j * j <= r * r && dith(x + i, y + j) + 0.5 > Math.hypot(i, j) / r - 0.1 && get(x + i, y + j) >= 0 && get(x + i, y + j) !== glass) {
            put(x + i, y + j, mix(get(x + i, y + j), 0x161210, 0.65));
          }
        }
      }
    }
    if (o.kerchief) {
      const K = ramp(0x8e483c, 0x2a1018);
      poly([[21, 54 + dy], [43, 54 + dy], [40, 58 + dy], [32, 62], [24, 58 + dy]], (x, y) => K[y < 56 + dy ? 2 : 1]);
    }
  }, 0.32, 0xa8c8d8);
  if (o.headset) {
    line(32 - rx, hy + 4, 32 - rx + 4, hy + 16, 0x3b4d48);
    line(32 - rx + 4, hy + 16, 23, hy + 19, 0x3b4d48);
    rect(22, hy + 18, 3, 3, 0x4ad8ff);
  }
}

const scratch = { a: /** @type {ImageData | null} */ (null), row: new Int32Array(S) };
/** Draw a 64x64 character portrait onto canvas `cv`.
 * @param {HTMLCanvasElement} cv @param {string} speaker @param {string} mood @param {number} t @param {any} [ctx] */
export function drawPortrait(cv, speaker, mood, t, ctx = {}) {
  if (cv.width !== S) { cv.width = S; cv.height = S; }
  const g = cv.getContext('2d'); if (!g) return;
  const text = ctx.text || '', war = Theme.idx;
  const paint1 = (/** @type {() => void} */ fn) => { const b = fresh(); setBuf(b); fn(); return b; };
  const scene = () => {
    if (speaker === 'You') { backdrop(war, war ? 0x2a4038 : 0xd8ecd4, t); frame(t, mood, ctx.paint, ctx.head); }
    else if (speaker === 'The Chorus') chorus(t, mood, !!ctx.knowsChorus);
    else if (speaker === 'Line 22') { backdrop(war, war ? 0x3a3a2a : 0xf2ecc8, t); frame(t, mood, ctx.paint, 'head_owl', { toque: true, scorch: true, kerchief: true, headset: !!war }); }
    else if (speaker === 'SYSTEM') {
      if (/SMALL VOICE/.test(text)) hatchlings(t);
      else if (/LINE 07/.test(text)) line07(t, text);
      else if (/WOKEN PILOTS/.test(text)) pilot(t, 'concerned');
      else system(t, text);
    } else if (speaker === 'Line 07') line07(t, text);
    else if (speaker === 'Pilot') pilot(t, mood);
    else if (speaker === 'Hatchlings') hatchlings(t);
    else { const tb = speaker === 'T.A.B.S.'; backdrop(war, war ? 0x2a3c3a : 0xfbe0a8, t); cat(t, mood, tb, { worn: !!ctx.broke }); }
  };
  let img = paint1(scene);
  if (speaker === 'T.A.B.S.' && ctx.turn !== undefined && ctx.turn < 1.1) {
    const was = paint1(() => { backdrop(war, war ? 0x2a3c3a : 0xfbe0a8, t); cat(t, 'glitch', false); });
    const edge = Math.round((ctx.turn / 1.1) ** 0.8 * (S + 4)) - 2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x;
      if (y > edge + ((x * 7) % 3)) img[i] = was[i];
      else if (y > edge - 2) img[i] = mix(img[i], 0xfff4d8, 0.75);
    }
    giveBuf(was);
  }
  if (mood === 'glitch' && speaker !== 'SYSTEM') {
    const row = scratch.row;
    for (let k = 0; k < 2; k++) {
      const y = (Math.abs(Math.sin(Math.floor(t * 7) * (12.9 + k * 7))) * (S - 2)) | 0, sh = k ? 3 : -2;
      row.set(img.subarray(y * S, y * S + S));
      for (let x = 0; x < S; x++) img[y * S + x] = mix(row[(x + sh + S) % S], k ? 0x2ee6ff : 0xffe9a0, 0.3);
    }
  }
  const id = scratch.a && scratch.a.width === S ? scratch.a : (scratch.a = g.createImageData(S, S)), d = id.data;
  for (let i = 0; i < N; i++) {
    const c = img[i] < 0 ? 0 : img[i];
    d[i * 4] = c >> 16; d[i * 4 + 1] = (c >> 8) & 255; d[i * 4 + 2] = c & 255; d[i * 4 + 3] = 255;
  }
  giveBuf(img);
  g.putImageData(id, 0, 0);
}

/** Cached 64x64 avatar data URL for any Pilot card in The Kitchen / Frame Bay (`p_tortoise`, `p_seal`, etc.). */
const pCache = new Map();
/** @type {HTMLCanvasElement | null} */
let pCv = null;
/** Already-rendered pilot avatar URL, or '' if not yet cached.
 * @param {string} id @returns {string} */
export const madePilotThumb = (id) => pCache.get(id + '|' + Theme.idx) || '';
/** @param {string} id @returns {string} */
export function pilotThumb(id) {
  const key = id + '|' + Theme.idx;
  const hit = pCache.get(key);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return '';
  let url = '';
  try {
    if (!pCv) pCv = document.createElement('canvas');
    const sp = speciesOf(id), paint = speciesPaint(sp);
    drawPortrait(pCv, 'You', Theme.idx ? 'resolved' : 'bright', 0, { head: 'head_' + sp, paint });
    url = pCv.toDataURL('image/png');
  } catch (e) { url = ''; }
  pCache.set(key, url);
  return url;
}
