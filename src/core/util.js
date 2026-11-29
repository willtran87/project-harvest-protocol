// @ts-check
// Small maths helpers. Typed with JSDoc (docs/TYPES.md): a string or an undefined passed to one of these is the usual
// source of a NaN position, and a checked caller is now told so.
export const TAU = Math.PI * 2;
/** @param {number} v @param {number} a @param {number} b */
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** @param {number} a @param {number} b @param {number} t */
export const lerp = (a, b, t) => a + (b - a) * t;
/** Frame-rate independent approach of a toward b. @param {number} a @param {number} b @param {number} k @param {number} dt */
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
/** Shortest signed turn from a to b, in -PI..PI. @param {number} a @param {number} b */
export const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
/** rand() 0..1, rand(a) 0..a, rand(a, b) a..b. @param {number} [a] @param {number} [b] */
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const randSign = () => (Math.random() < 0.5 ? -1 : 1);
/** @template T @param {ArrayLike<T>} arr @returns {T} undefined for an empty list */
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
/** @param {number} t */
export const smooth = (t) => t * t * (3 - 2 * t);

// Deterministic RNG (mulberry32) with helpers.
/** @param {number} seed */
export function makeRng(seed) {
  let s = seed >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** @param {number} a @param {number} b */
  f.range = (a, b) => a + f() * (b - a);
  /** @param {number} a @param {number} b */
  f.int = (a, b) => Math.floor(a + f() * (b - a + 1));
  /** @template T @param {ArrayLike<T>} arr @returns {T} */
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  /** @param {number} p */
  f.chance = (p) => f() < p;
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

/** Seconds as m:ss. @param {number} sec */
export function fmtTime(sec) {
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
