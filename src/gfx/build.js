// @ts-check
// ---------------------------------------------------------------------------------------------
// SHADING API (pixel-art look) — for anyone painting model detail:
//  * Every toon material shades through a stepped ramp (SHADE.cfg: on, steps, dither, rim) with a hue shift:
//    shadows lean toward SHADE.cool, highlights toward SHADE.warm (set per layer by the renderer).
//  * MATERIAL CLASS per palette key decides the highlight: 0 matte, 1 metal, 2 enamel/glaze, 3 wood, 4 fabric,
//    5 bread, 6 icing, 7 fruit, 8 glass, 9 rubber. Table: MAT_CLASS (extend it: MAT_CLASS.myKey = 2), or force a
//    class for everything built next with setMatClass(n) (setMatClass(-1) to stop).
//  * TEXEL DETAIL: a 16-tile greyscale pattern atlas (32 px tiles, 16 px per world unit, 128 = neutral) multiplies
//    the surface after shading, so painted detail stays crisp. Tiles: 1 crumb, 2 hide, 3 plate, 4 wood grain, 5 leaf,
//    6 soft grain, 7 worn, 8 weave, 9 rivet panel, 10 stitching, 11 glaze speckle, 12 seeds, 13 grill marks, 14 knit,
//    15 brushed metal, 16 fruit pores. Choose per palette key with DETAIL.myKey = 9, or for everything built next with
//    setDetail(n) (setDetail(-1) to stop). setSkinPat(n) still overrides the skin keys S/SD/SL for coats.
//  * The per-vertex attribute aFx = (pattern u, pattern v, tile + 32 * class, flex).
// ---------------------------------------------------------------------------------------------
// Geometry builder: accumulates primitives with baked vertex colours and merges
// them into one lit mesh (+ one emissive mesh). Every rigid piece of a mech or
// prop is a single draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Theme } from '../core/theme.js';

const gradTex = new THREE.DataTexture(new Uint8Array([96, 158, 214, 255]), 4, 1, THREE.RedFormat);
gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter;
gradTex.needsUpdate = true;

// ---- surface pattern atlas: 16 tiles of 32px greyscale modulation (128 = neutral) ----
// 1 crumb (bread), 2 hide (scales/fur), 3 plate (armour), 4 wood grain, 5 leaf, 6 soft grain, 7 worn (props), 8 weave
function makePatterns() {
  const T = 32, cv = document.createElement('canvas');
  cv.width = T * 16; cv.height = T;
  const g = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d'));
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const px = (t, x, y, w, h, v) => { g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(t * T + ((x % T) + T) % T, ((y % T) + T) % T, w, h); };
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, T * 16, T);
  for (let i = 0; i < 70; i++) px(0, (rnd() * T) | 0, (rnd() * T) | 0, 1, 1, rnd() < 0.5 ? 108 : 146);
  for (let i = 0; i < 10; i++) px(0, (rnd() * T) | 0, (rnd() * T) | 0, 2, 1, 98);
  for (let y = 0; y < T; y += 4) for (let x = (y / 4) % 2 ? 0 : 3; x < T; x += 6) { px(1, x, y + 2, 3, 1, 108); px(1, x - 1, y + 1, 1, 1, 112); px(1, x + 3, y + 1, 1, 1, 112); px(1, x, y, 2, 1, 140); }
  for (const k of [0, 16]) { px(2, 0, k, T, 1, 96); px(2, 0, k + 1, T, 1, 148); px(2, k, 0, 1, T, 100); px(2, k + 1, 0, 1, T, 144); }
  for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12], [19, 19], [28, 19], [19, 28], [28, 28]]) { px(2, x, y, 1, 1, 150); px(2, x, y + 1, 1, 1, 100); }
  for (let i = 0; i < 16; i++) px(2, (rnd() * T) | 0, (rnd() * T) | 0, 1 + ((rnd() * 4) | 0), 1, rnd() < 0.5 ? 118 : 138);
  for (let y = 1; y < T; y += 3) { let x = 0; while (x < T) { const w = 3 + ((rnd() * 9) | 0); px(3, x, y + (rnd() < 0.3 ? 1 : 0), w, 1, 108 + ((rnd() * 10) | 0)); x += w + 1 + ((rnd() * 3) | 0); } }
  for (let i = 0; i < 3; i++) { const x = (rnd() * T) | 0, y = (rnd() * T) | 0; px(3, x, y, 2, 2, 100); px(3, x, y, 1, 1, 90); }
  for (let i = -T; i < T * 2; i += 7) for (let k = 0; k < T; k++) { px(4, i + k, k, 1, 1, 112); if (k % 6 === 0) px(4, i + k + 1, k - 2, 2, 1, 142); }
  for (let i = 0; i < 46; i++) px(5, (rnd() * T) | 0, (rnd() * T) | 0, 1, 1, rnd() < 0.5 ? 116 : 140);
  for (let i = 0; i < 34; i++) px(6, (rnd() * T) | 0, (rnd() * T) | 0, 1 + ((rnd() * 2) | 0), 1, rnd() < 0.6 ? 112 : 142);
  for (let i = 0; i < 5; i++) { let x = (rnd() * T) | 0, y = (rnd() * T) | 0; for (let k = 0; k < 7; k++) { px(6, x, y, 1, 1, 100); x += (rnd() * 3 | 0) - 1; y += 1; } }
  for (let y = 0; y < T; y += 2) for (let x = (y / 2) % 2; x < T; x += 2) px(7, x, y, 1, 1, 118);
  for (let y = 0; y < T; y += 4) px(7, 0, y, T, 1, 138);
  // 9 rivet panel: seams every 16 px with a rivet in each corner
  for (const k of [0, 16]) { px(8, 0, k, T, 1, 92); px(8, 0, k + 1, T, 1, 150); px(8, k, 0, 1, T, 96); px(8, k + 1, 0, 1, T, 146); }
  for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12], [19, 3], [28, 3], [19, 12], [28, 12], [3, 19], [12, 19], [3, 28], [12, 28], [19, 19], [28, 19], [19, 28], [28, 28]]) { px(8, x, y, 2, 1, 156); px(8, x, y + 1, 2, 1, 96); }
  // 10 stitching: dashed seams
  for (const y of [5, 21]) for (let x = 0; x < T; x += 4) { px(9, x, y, 2, 1, 152); px(9, x, y + 1, 2, 1, 104); }
  for (let i = 0; i < 20; i++) px(9, (rnd() * T) | 0, (rnd() * T) | 0, 1, 1, 120);
  // 11 glaze speckle: little highlight dots with a dark heel
  for (let i = 0; i < 14; i++) { const x = (rnd() * T) | 0, y = (rnd() * T) | 0; px(10, x, y, 2, 1, 168); px(10, x, y + 1, 1, 1, 112); }
  // 12 seeds
  for (let i = 0; i < 12; i++) { const x = (rnd() * T) | 0, y = (rnd() * T) | 0; px(11, x, y, 2, 1, 164); px(11, x + 1, y + 1, 1, 1, 150); px(11, x, y + 1, 1, 1, 100); }
  // 13 grill marks: diagonal dark bars
  for (let i = -T; i < T * 2; i += 11) for (let k = 0; k < T; k++) { px(12, i + k, k, 2, 1, 92); px(12, i + k + 2, k, 1, 1, 142); }
  // 14 knit: little v stitches
  for (let y = 0; y < T; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < T; x += 4) { px(13, x, y, 1, 2, 110); px(13, x + 1, y + 1, 1, 2, 142); px(13, x + 2, y, 1, 2, 110); }
  // 15 brushed metal: long faint streaks
  for (let y = 0; y < T; y += 2) { let x = (rnd() * 6) | 0; while (x < T) { const w = 6 + ((rnd() * 14) | 0); px(14, x, y, w, 1, rnd() < 0.5 ? 118 : 140); x += w + 2 + ((rnd() * 5) | 0); } }
  // 16 fruit pores
  for (let y = 2; y < T; y += 5) for (let x = (y % 2) * 3 + 1; x < T; x += 6) { px(15, x + ((rnd() * 2) | 0), y, 1, 1, 104); px(15, x + 1, y - 1, 1, 1, 146); }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  return tex;
}
let PATTERNS = null;
export const FX_TIME = { value: 0 };
// K once appeared twice here (K: 10 after tomato, then K: 3): the later one always won, so K: 3 is what players see; the dead K: 10 was removed.
const PAT_COZY = { toast: 1, crust: 1, bun: 12, cake: 1, taco: 1, cream: 11, icing: 11, butter: 6, cheese: 6, tomato: 16, S: 2, SD: 2, SL: 14, P: 2, PD: 2, PL: 2, A: 3, B: 3, M: 3, L: 3, K: 3, W: 3, R: 3, pot: 3, pick: 4, wood: 4, woodD: 4, lettuce: 5, leaf: 5, avo: 5, avoD: 5, berry: 5, berryD: 5 };
let SYM_ONE = false;
export const setSymOne = (v) => { SYM_ONE = v; };
let SKIN_PAT = -1; // a coat chosen in the hangar replaces the default skin pattern while a frame is being built
export const setSkinPat = (v) => { SKIN_PAT = v; };
// Market frames are softer: bevels and rounded corners built while this is above 1 are widened by it.
let SOFT = 1;
export const setSoft = (v) => { SOFT = v; };
// Per-key detail tile and material class (see the SHADING API note at the top of this file).
export const DETAIL = {};
let DETAIL_ALL = -1;
export const setDetail = (v) => { DETAIL_ALL = v; };
export const MAT_CLASS = { M: 1, L: 1, A: 2, B: 2, P: 1, PD: 1, PL: 1, W: 2, R: 2, pot: 1, K: 9, nail: 2, wood: 3, woodD: 3, pick: 3, toast: 5, crust: 5, bun: 5, cake: 5, taco: 5, cream: 6, icing: 6, butter: 6, cheese: 6, tomato: 7, berry: 7, berryD: 7, avo: 7, avoD: 7, lettuce: 4, leaf: 4, eye: 8, G: 8 };
let CLASS_ALL = -1;
export const setMatClass = (v) => { CLASS_ALL = v; };
// In the market the hide keys are fur and cloth, not plate; plain numeric colours are classed by what they look like.
const CLASS_COZY = { S: 4, SD: 4, SL: 4, P: 4, PD: 4, PL: 4, A: 4, B: 4, W: 6, R: 7, K: 9 };
const PAT_WAR = { P: 9, PD: 15, PL: 3, S: 9, SD: 15, SL: 3, M: 15, L: 15, A: 3, B: 9, W: 7, R: 3, K: 0, pot: 15, wood: 4, woodD: 4, nail: 15 };
const _auto = new Map();
function autoOf(c) { // [class, tile] for a plain colour
  const key = c + (Theme.idx ? 16777216 : 0); let v = _auto.get(key); if (v) return v;
  const R = ((c >> 16) & 255) / 255, G = ((c >> 8) & 255) / 255, B = (c & 255) / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), sat = mx > 0 ? (mx - mn) / mx : 0;
  let h = 0; if (mx > mn) { h = mx === R ? ((G - B) / (mx - mn)) % 6 : mx === G ? (B - R) / (mx - mn) + 2 : (R - G) / (mx - mn) + 4; h *= 60; if (h < 0) h += 360; }
  if (Theme.idx) v = mx < 0.22 ? [9, 0] : sat > 0.55 ? [2, 3] : sat < 0.18 ? [1, 15] : [1, 9];
  else if (mx > 0.82 && sat < 0.22) v = [6, 11]; // cream, icing, rice
  else if (sat < 0.16) v = mx < 0.3 ? [2, 11] : [1, 15]; // nori and pans; steel
  else if (h >= 12 && h < 50) v = mx < 0.5 ? [2, 11] : sat > 0.72 ? [2, 11] : [5, 1]; // chocolate and sauce; crust and crumb
  else if (h >= 50 && h < 72) v = [6, 6]; // butter, cheese, egg
  else if (h >= 72 && h < 170) v = [4, 5]; // leaves
  else if (h >= 170 && h < 260) v = [2, 11]; // glaze and candy
  else v = sat > 0.4 ? [7, 16] : [6, 11]; // fruit; pink icing
  _auto.set(key, v); return v;
}
const clsOf = (c) => (CLASS_ALL >= 0 ? CLASS_ALL : typeof c === 'string' ? ((!Theme.idx && CLASS_COZY[c] !== undefined) ? CLASS_COZY[c] : (MAT_CLASS[c] ?? 0)) : autoOf(c)[0]);
// Shared shading state for every toon material: cfg = (on, ramp steps, dither amount, rim), cool/warm = hue shift of shadows/highlights, off = dither anchor.
export const SHADE = { cfg: { value: new THREE.Vector4(1, 8, 0.5, 0.5) }, cool: { value: new THREE.Color(0.82, 0.78, 1.0) }, warm: { value: new THREE.Color(1.07, 1.02, 0.92) }, off: { value: new THREE.Vector2() } };
const patOf = (c) => (SKIN_PAT >= 0 && (c === 'S' || c === 'SD' || c === 'SL') ? SKIN_PAT : DETAIL_ALL >= 0 ? DETAIL_ALL : typeof c === 'string' && DETAIL[c] !== undefined ? DETAIL[c] : _patOf(c));
const _patOf = (c) => (typeof c !== 'string' ? autoOf(c)[1] : Theme.idx ? (PAT_WAR[c] ?? 3) : (PAT_COZY[c] ?? 6));
// keys that never flex, and keys that always flutter a little
const RIGID = { nail: 1, M: 1, K: 1, W: 1, L: 1, R: 1, A: 1, B: 1, P: 1, PD: 1, PL: 1, pot: 1, taco: 1, crust: 1, toast: 1 };
const FLUTTER = { lettuce: 0.3, leaf: 0.34, noodle: 0.24, berryD: 0.3 };

// ---------------------------------------------------------------------------------------------
// WAR SURFACE. A war-layer frame sets mat.userData.war = (1, seed, heat 0..1, ground y) and its armour (metal and enamel
// classes) is painted in the shader, on the same 16 px per unit texel grid as the pattern atlas: bolted plates of uneven
// value with dark seams and a lit top edge, chips, soot, rust under the bolts, mud near the ground, and a seeded scatter of
// seepage, hazard bands, stencilled unit numbers, tally marks, warning labels, open grilles, blinking lamps and lit slits.
// It costs no geometry and no draw call.
const WAR_PARS = `
float hpH1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
const int HPD[10] = int[10](31599, 9362, 29671, 29647, 23497, 31183, 31215, 29257, 31727, 31695);
bool hpDigit(int d, vec2 q){ if (q.x < 0.0 || q.x > 2.5 || q.y < 0.0 || q.y > 4.5) return false; int bit = 14 - (int(q.x) + 3 * (4 - int(q.y))); return ((HPD[d] >> bit) & 1) == 1; }
`;
const WAR_SURFACE = `
        if (uWar.x > 0.5) {
          vec2 tp = floor(vFx.xy * 32.0);
          float hpSide = step(abs(vHpW.x), 0.6);
          vec3 wc = diffuseColor.rgb;
          if (hpCls < 7.5) { // everything but glass and rubber is plate in the war layer
            hpPat = 1.0;
            float row = floor(tp.y / 10.0);
            float off = floor(hpH1(vec2(row, uWar.y)) * 14.0);
            vec2 cell = vec2(floor((tp.x + off) / 14.0), row);
            vec2 lp = vec2(mod(tp.x + off, 14.0), mod(tp.y, 10.0));
            float h = hpH1(cell + uWar.y * 7.31), h2 = hpH1(cell * 1.7 + 3.1 + uWar.y), ht = hpH1(tp + uWar.y);
            float hpHost = step(1.5, uWar.x); // held frames (uWar.x = 2) are painted a step lighter and cleaner so they read in a dark fight
            // Hierarchy pass: the plating is a quiet ground for a few bold features. Plates differ only a little in value, one
            // in ten is bare metal, bolts and chips are a shade off the paint, and the scattered features are about a third as
            // common as they were (no tallies or warning labels; lamps are one colour: amber on the player, the Chorus's pink on a held frame).
            wc *= (0.96 + 0.08 * h2) * (1.0 + 0.45 * hpHost);
            if (h2 > 0.9) wc = mix(wc, vec3(dot(wc, vec3(0.36))) * vec3(0.94, 1.0, 1.12), 0.6); // a replaced plate, bare gunmetal
            float soot = hpH1(floor(tp / 3.0) + uWar.y) * 0.5 + hpH1(floor(tp / 7.0) + 9.0) * 0.5;
            if (soot > 0.76 + 0.1 * hpHost - uDamage * 0.3) wc *= 0.85;
            bool bx = (lp.x > 1.5 && lp.x < 2.5) || (lp.x > 10.5 && lp.x < 11.5);
            if (bx && ((lp.y > 1.5 && lp.y < 2.5) || (lp.y > 6.5 && lp.y < 7.5))) wc *= 1.2; // bolt heads
            else if (bx && ((lp.y > 0.5 && lp.y < 1.5) || (lp.y > 5.5 && lp.y < 6.5))) wc *= 0.82;
            else if (hpSide > 0.5 && lp.x > 1.5 && lp.x < 2.5 && lp.y > 2.5 && lp.y < 5.5 && h2 > 0.82) wc = mix(wc, vec3(0.44, 0.2, 0.08), 0.5); // rust weeping from a bolt
            if (lp.x < 0.5 || lp.y < 0.5) wc *= 0.5; // seam
            else if (lp.y > 8.5) wc *= 1.14; // lit top edge of the plate
            else if (lp.x < 1.5) wc *= 1.06;
            else if ((lp.x > 12.5 || lp.y < 1.5) && ht > 0.955) wc = mix(wc, vec3(0.6, 0.62, 0.64), 0.6); // chipped paint on the worn edges
            h *= 2.3; // every feature below is this much rarer
            if (h > 0.125 && h < 0.145) h = 1.0; // (warning labels are gone)
            else if (h > 0.105 && h < 0.125) h = 1.0; // (tallies are gone)
            if (h < 0.035) { if (hpSide > 0.5) { float sx = 3.0 + floor(h2 * 8.0), len = 3.0 + floor(h * 150.0); float dxs = lp.x - sx; if (lp.y > 9.0 - len && (abs(dxs) < 0.5 || (dxs > 0.5 && dxs < 1.5 && lp.y > 7.5))) { wc = vec3(0.6, 0.72, 0.12); hpEmV = vec3(0.1, 0.14, 0.02); } } } // seepage
            else if (h < 0.07) { if (lp.y > 0.5 && lp.y < 3.5 && lp.x > 0.5) wc = mod(lp.x + lp.y, 4.0) < 2.0 ? vec3(0.8, 0.56, 0.08) : vec3(0.07, 0.07, 0.08); } // hazard band
            else if (h < 0.105) { int d1 = int(h2 * 9.99), d2 = int(fract(h2 * 10.0) * 9.99); vec2 lq = (dFdx(vFx.x) * dFdy(vFx.y) - dFdy(vFx.x) * dFdx(vFx.y)) < 0.0 ? vec2(13.0 - lp.x, lp.y) : lp; /* a mirrored part maps its surface backwards: stencils are flipped back so they read */ if (hpDigit(d1, lq - vec2(3.0, 2.0)) || hpDigit(d2, lq - vec2(7.0, 2.0))) wc = mix(wc, vec3(0.86, 0.84, 0.74), 0.9); } // unit number
            else if (h < 0.125) { float nt = 1.0 + floor(h2 * 4.0); if (lp.y > 2.5 && lp.y < 6.5 && mod(lp.x, 2.0) > 0.5 && lp.x > 2.5 && lp.x < 2.5 + nt * 2.0) wc = mix(wc, vec3(0.86, 0.84, 0.74), 0.85); } // tally
            else if (h < 0.145) { if (lp.x > 2.5 && lp.x < 8.5 && lp.y > 2.5 && lp.y < 6.5) wc = (lp.x < 3.5 || lp.x > 7.5 || lp.y < 3.5 || lp.y > 5.5) ? vec3(0.7, 0.1, 0.07) : (lp.y < 4.5 ? vec3(0.86, 0.84, 0.74) : vec3(0.7, 0.1, 0.07)); } // warning label
            else if (h < 0.19) { if (lp.x > 9.5 && lp.x < 11.5 && lp.y > 3.5 && lp.y < 5.5) { vec3 lc = hpHost > 0.5 ? vec3(1.0, 0.42, 0.86) : vec3(1.0, 0.62, 0.1); float on = step(0.42, fract(uTime * (0.35 + h2 * 1.3) + h * 37.0)); wc = lc * 0.3; hpEmV = lc * on * 1.5; } else if (lp.x > 8.5 && lp.x < 12.5 && lp.y > 2.5 && lp.y < 6.5) wc *= 0.45; } // status lamp in its bezel
            else if (h < 0.225) { if (lp.y > 3.5 && lp.y < 5.5 && lp.x > 2.5 && lp.x < 10.5) { vec3 sc = mix(vec3(1.0, 0.8, 0.22), vec3(1.0, 0.45, 0.12), uWar.z); wc = sc * 0.4; hpEmV = sc * (0.75 + 0.2 * step(0.5, fract(uTime * 0.7 + h2 * 9.0)) + uWar.z * 1.2); } else if (lp.y > 2.5 && lp.y < 6.5 && lp.x > 1.5 && lp.x < 11.5) wc *= 0.4; } // lit slit, hotter with heat
            else if (h < 0.26) { if (lp.x > 2.5 && lp.x < 11.5 && lp.y > 1.5 && lp.y < 7.5) { wc *= mod(lp.y, 2.0) < 1.0 ? 0.26 : 0.5; if (lp.x > 4.5 && lp.x < 5.5) wc = vec3(0.4, 0.25, 0.13); else if (lp.x > 8.5 && lp.x < 9.5) wc = vec3(0.2, 0.22, 0.26); hpEmV += vec3(1.0, 0.35, 0.08) * uWar.z * 0.35 * step(1.0, mod(lp.y, 2.0)); } } // open grille: ribs and pipes inside, glowing when hot
          }
          float mudY = vHpW.y - uWar.w;
          if (mudY < 0.9 && hpH1(floor(tp / 2.0) + 4.0) < (0.9 - mudY) * 0.8) wc = mix(wc, vec3(0.2, 0.15, 0.1), 0.7); // mud on feet and shins
          diffuseColor.rgb = wc;
        }`;

// Toon material with: surface patterns, spring sway on flexible vertices, damage (scorch + holes), character mask in alpha.
export function toonMat(opts = {}) {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradTex, ...opts });
  // A geometry without the aFx attribute (floors, paving, anything not made by the Builder) must read it as all zeros. WebGL's
  // own default for a missing attribute is (0, 0, 0, 1), and w is the sway weight: every such mesh was bobbing and sliding by
  // up to 0.03 on a timer, so floors rose through the tints and patterns lying on them and tiles appeared to pulse and change.
  /** @type {any} */ (mat).defaultAttributeValues = { aFx: [0, 0, 0, 0] }; // read by WebGLRenderer for any material, typed only on ShaderMaterial
  if (!PATTERNS) PATTERNS = makePatterns();
  const U = (mat.userData = { sway: { value: new THREE.Vector3() }, damage: { value: 0 }, dmgColor: { value: new THREE.Color(0x141214) }, char: { value: 1 }, rim: { value: 0 }, rimColor: { value: new THREE.Color(1, 0.95, 0.85) }, war: { value: new THREE.Vector4(0, 0, 0, 0) } }); // war = (on, seed, heat, ground y): see WAR SURFACE
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSway = U.sway; sh.uniforms.uDamage = U.damage; sh.uniforms.uDmgColor = U.dmgColor; sh.uniforms.uChar = U.char; sh.uniforms.uRim = U.rim; sh.uniforms.uRimColor = U.rimColor; sh.uniforms.uWar = U.war;
    sh.uniforms.uPat = { value: PATTERNS }; sh.uniforms.uTime = FX_TIME;
    sh.uniforms.uShade = SHADE.cfg; sh.uniforms.uCool = SHADE.cool; sh.uniforms.uWarm = SHADE.warm; sh.uniforms.uShadeOff = SHADE.off;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFx;\nvarying vec4 vFx;\nvarying vec2 vHpW;\nuniform vec3 uSway;\nuniform float uTime;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vFx = aFx;
        vHpW = vec2(normal.y, (modelMatrix * vec4(transformed, 1.0)).y);
        if (aFx.w > 0.0) {
          float ph = uTime * 4.2 + position.x * 3.1 + position.z * 2.3;
          vec3 wv = uSway * aFx.w + vec3(sin(ph), sin(ph * 1.3) * 0.4, cos(ph * 0.8)) * (aFx.w * 0.03);
          mvPosition.xyz += (viewMatrix * vec4(wv, 0.0)).xyz;
          gl_Position = projectionMatrix * mvPosition;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vFx;\nvarying vec2 vHpW;\nuniform vec4 uWar;\nuniform float uTime;\n' + WAR_PARS + 'uniform sampler2D uPat;\nuniform float uDamage;\nuniform vec3 uDmgColor;\nuniform float uChar;\nuniform float uRim;\nuniform vec3 uRimColor;\nuniform vec4 uShade;\nuniform vec3 uCool;\nuniform vec3 uWarm;\nuniform vec2 uShadeOff;\nfloat hpBayer(vec2 p){ vec2 q = floor(mod(p, 4.0)); float i = q.x + q.y * 4.0; float v = 5.0; if (i < 0.5) v = 0.0; else if (i < 1.5) v = 8.0; else if (i < 2.5) v = 2.0; else if (i < 3.5) v = 10.0; else if (i < 4.5) v = 12.0; else if (i < 5.5) v = 4.0; else if (i < 6.5) v = 14.0; else if (i < 7.5) v = 6.0; else if (i < 8.5) v = 3.0; else if (i < 9.5) v = 11.0; else if (i < 10.5) v = 1.0; else if (i < 11.5) v = 9.0; else if (i < 12.5) v = 15.0; else if (i < 13.5) v = 7.0; else if (i < 14.5) v = 13.0; return v / 16.0 - 0.47; }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float hpTile = mod(vFx.z + 0.5, 32.0) - 0.5; float hpCls = floor((vFx.z + 0.5) / 32.0);
        float hpPat = 1.0;
        if (hpTile > 0.5) { vec2 pq = fract(vFx.xy); hpPat = texture2D(uPat, vec2((floor(hpTile + 0.5) - 1.0 + pq.x) / 16.0, pq.y)).r * 2.0; }
        vec3 hpEmV = vec3(0.0);
        ${WAR_SURFACE}
        if (uShade.x < 0.5) diffuseColor.rgb *= hpPat;
        if (uDamage > 0.0) {
          vec2 dc = floor(vFx.xy * 4.0);
          float dh = fract(sin(dot(dc, vec2(12.9898, 78.233))) * 43758.5453);
          if (dh < uDamage * 0.15) discard;
          if (dh < uDamage * 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, uDmgColor, 0.72);
        }`)
      .replace('#include <opaque_fragment>', `
        if (uShade.x > 0.5) { // stepped ramp with a hue shift; the painted pattern goes on afterwards so it stays crisp
          float hpL = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
          if (hpL > 0.0001) {
            vec3 hpC = outgoingLight / hpL;
            vec3 hpN = normalize(normal);
            float hpS = uShade.y;
            float hpQ = sqrt(min(hpL, 4.0)) * hpS + hpBayer(gl_FragCoord.xy + uShadeOff) * uShade.z * (uChar < 0.75 ? 1.0 : 0.3); // the world gets only a whisper of dither: big flat floors must not stipple
            float hpSpec = 0.0; float hpSoft = 0.0;
            #if NUM_DIR_LIGHTS > 0
              float hpNH = dot(hpN, normalize(directionalLights[0].direction + vec3(0.0, 0.0, 1.0)));
              if (hpCls > 0.5 && hpCls < 1.5) hpSpec = step(0.955, hpNH) * 1.3;        // metal: broad hard glint
              else if (hpCls < 2.5 && hpCls > 1.5) hpSpec = step(0.972, hpNH) * 1.6;   // enamel / glaze: small bright spot
              else if (hpCls > 5.5 && hpCls < 6.5) hpSpec = step(0.975, hpNH) * 1.0;   // icing
              else if (hpCls > 6.5 && hpCls < 7.5) hpSpec = step(0.968, hpNH) * 1.2;   // fruit
              else if (hpCls > 7.5 && hpCls < 8.5) hpSpec = step(0.95, hpNH) * 2.0;    // glass
              else if (hpCls > 8.5) hpSpec = step(0.985, hpNH) * 0.7;                   // rubber
              // the soft classes take a coloured step up, never a white glint
              else if (hpCls > 2.5 && hpCls < 3.5) hpSoft = step(0.9, hpNH) * step(0.42, fract(vFx.x * 1.5 + vFx.y * 0.25)); // wood: a waxed sheen broken into streaks along the grain
              else if (hpCls > 4.5 && hpCls < 5.5) hpSoft = step(0.86 + hpBayer(gl_FragCoord.xy + uShadeOff) * 0.16, hpNH); // bread: a broad oven-top bloom with a floury, stippled edge
            #endif
            if (hpCls > 3.5 && hpCls < 4.5) hpSoft = step(0.8, 1.0 - clamp(hpN.z, 0.0, 1.0)) * step(-0.25, hpN.y) * 0.8; // fabric: no glint at all, a nap of light where the cloth turns away
            float hpRim = uChar < 0.75 ? step(0.74, 1.0 - clamp(hpN.z, 0.0, 1.0)) * step(0.15, hpN.y) * uShade.w : 0.0; // a lit edge along the top of every frame
            hpQ = floor(hpQ + 0.5 + hpSpec + max(hpRim, hpSoft)) / hpS;
            vec3 hpH = mix(uCool, vec3(1.0), smoothstep(0.3, 0.72, hpQ));
            hpH = mix(hpH, uWarm, smoothstep(0.9, 1.25, hpQ));
            outgoingLight = hpC * (hpQ * hpQ) * hpH;
            if (hpSpec > 0.0) outgoingLight = mix(outgoingLight, vec3(hpQ * hpQ) * uWarm, 0.35);
          }
          outgoingLight *= 1.0 + (hpPat - 1.0) * (uChar < 0.75 ? 1.9 : 1.0); // painted detail reads stronger on frames than on floors
        }
        outgoingLight += hpEmV;
        if (uWar.x > 0.5) outgoingLight += diffuseColor.rgb * (uWar.x > 1.5 ? 0.26 : 0.1); // war layer: a little fill so a frame's shadow side never sinks to black (held frames more: they must separate from the dark ground)
        if (uRim > 0.0) { float rf = 1.0 - clamp(normalize(normal).z, 0.0, 1.0); outgoingLight += uRimColor * diffuseColor.rgb * (step(0.62, rf) * uRim) + uRimColor * (step(0.86, rf) * uRim * 0.25); }
#include <opaque_fragment>`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = uChar;');
  };
  mat.customProgramCacheKey = () => 'hp-toon-5';
  return mat;
}
export const SHARED_TOON = toonMat();
export const SHARED_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _c = new THREE.Color();
const _c2 = new THREE.Color();

export const BASE_PAL = {
  M: 0x4a5160, // dark metal
  L: 0x9aa3b2, // light metal
  K: 0x23252d, // joints / rubber
  W: 0xe9b22a, // hazard
  R: 0xd8442f, // warning red
  A: 0xe8e0cc,
  B: 0xd8553a,
  G: 0x6ff2ff,
};

export class Builder {
  constructor(pal = BASE_PAL) {
    this.pal = pal;
    this.solid = [];
    this.glow = [];
    this.decoSolid = [];
    this.decoGlow = [];
    this.isDeco = false;
    this.noFlex = false;
    this.ao = 0.26;
    this.fadeT = 0;
    this.fadeC = new THREE.Color(0, 0, 0);
    this.ox = 0; this.oy = 0; this.oz = 0; // translation applied to subsequent adds
    this.oyaw = 0;
  }

  at(x = 0, y = 0, z = 0, yaw = 0) { this.ox = x; this.oy = y; this.oz = z; this.oyaw = yaw; return this; }
  fade(t, color) { this.fadeT = t; if (color !== undefined) this.fadeC.set(color); return this; }
  // Mark following primitives as non-structural flourishes (toppings, straws, picks, handles, spikes):
  // still merged into the single draw-call mesh, but appended after `hullVerts` so sockets & attachments bind to the main body.
  deco(on = true) { this.isDeco = !!on; return this; }

  _color(c) {
    if (typeof c === 'string') c = this.pal[c] ?? BASE_PAL[c] ?? 0xff00ff;
    return _c.set(c);
  }

  // Flex state for following primitives: k = how far tips move, tip = weight by local height.
  flex(k = 0, tip = false) { this.fk = k; this.ftip = tip; return this; }
  // Suppress automatic colour/shape vertex sway (FLUTTER / tipFlex) on parts driven by their own skeletal rig.
  rigid(on = true) { this.noFlex = !!on; return this; }

  _push(geo, color, glow, x, y, z, rx, ry, rz, tipFlex = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const pos = g.attributes.position;
    const n = pos.count;
    // flex weights from local shape (before it is moved into place)
    let fk = this.fk || 0, tip = this.ftip;
    if (!fk && !this.noFlex && !glow && typeof color === 'string') {
      if (tipFlex && !RIGID[color]) { fk = tipFlex; tip = true; }
      else if (FLUTTER[color]) { fk = FLUTTER[color]; tip = false; }
    }
    const fw = new Float32Array(n);
    if (fk) {
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < n; i++) { const yy = pos.getY(i); if (yy < lo) lo = yy; if (yy > hi) hi = yy; }
      const sp = hi - lo || 1;
      for (let i = 0; i < n; i++) fw[i] = fk * (tip ? (pos.getY(i) - lo) / sp : 1);
    }
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s);
    g.applyMatrix4(_m);
    if (this.oyaw || this.ox || this.oy || this.oz) {
      _m.makeRotationY(this.oyaw).setPosition(this.ox, this.oy, this.oz);
      g.applyMatrix4(_m);
    }
    const col = new Float32Array(n * 3);
    const fx = new Float32Array(n * 4);
    const base = this._color(color);
    const nor = g.attributes.normal;
    const tid = glow ? 0 : patOf(color) + 32 * clsOf(color);
    // (read straight from the arrays: what getX/getY/getZ return for these plain, unnormalised attributes; the colour is the same for every vertex)
    const pa = pos.array, na = nor.array, plain = !pos.normalized && !nor.normalized && !pos.isInterleavedBufferAttribute && !nor.isInterleavedBufferAttribute && pos.itemSize === 3 && nor.itemSize === 3;
    const gy = plain ? (i) => pa[i * 3 + 1] : (i) => pos.getY(i);
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) { const yy = gy(i); if (yy < minY) minY = yy; if (yy > maxY) maxY = yy; }
    const span = maxY - minY;
    _c2.copy(base); if (!glow && this.fadeT) _c2.lerp(this.fadeC, this.fadeT);
    const cr = _c2.r, cg = _c2.g, cbl = _c2.b, aoOn = !glow && this.ao && span > 0.08;
    for (let i = 0; i < n; i++) {
      let k = 1;
      if (glow) k = glow;
      else if (aoOn) k = 1 - this.ao * (1 - (gy(i) - minY) / span);
      col[i * 3] = cr * k; col[i * 3 + 1] = cg * k; col[i * 3 + 2] = cbl * k;
      // planar pattern coordinates from the dominant normal axis (0.5 tiles per unit = 16 px per unit)
      const ax = Math.abs(plain ? na[i * 3] : nor.getX(i)), ay = Math.abs(plain ? na[i * 3 + 1] : nor.getY(i)), az = Math.abs(plain ? na[i * 3 + 2] : nor.getZ(i));
      const px = plain ? pa[i * 3] : pos.getX(i), py = plain ? pa[i * 3 + 1] : pos.getY(i), pz = plain ? pa[i * 3 + 2] : pos.getZ(i);
      let u, v;
      if (ay >= ax && ay >= az) { u = px; v = pz; } else if (ax >= az) { u = pz; v = py; } else { u = px; v = py; }
      fx[i * 4] = u * 0.5; fx[i * 4 + 1] = v * 0.5; fx[i * 4 + 2] = tid; fx[i * 4 + 3] = fw[i];
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
    (glow ? (this.isDeco ? this.decoGlow : this.glow) : (this.isDeco ? this.decoSolid : this.solid)).push(g);
    return this;
  }

  // Surface of revolution around Y from a profile of [radius, y] points; sx/sz squash it into an ellipse.
  lathe(c, pts, seg = 10, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sz = 1) {
    const g = new THREE.LatheGeometry(pts.map(([r, yy]) => new THREE.Vector2(Math.max(0.0001, r), yy)), seg);
    g.scale(sx, 1, sz);
    g.computeVertexNormals();
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }

  // Rounded box: flat faces with generously rounded edges and corners (organic bodies, bread, cast plate).
  rbox(c, w, h, d, x = 0, y = 0, z = 0, rv = 0.1, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
    const dims = [w, h, d].slice().sort((p, q) => p - q);
    const R = Math.max(rv * 1.7, dims[1] * 0.3) * SOFT;
    const rr = [Math.min(R, w * 0.49), Math.min(R, h * 0.49), Math.min(R, d * 0.49)], hf = [w / 2, h / 2, d / 2];
    const p = g.attributes.position, nm = g.attributes.normal, v = [0, 0, 0], e = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
      let len = 0;
      for (let k = 0; k < 3; k++) { const lim = hf[k] - rr[k]; const q = Math.max(-lim, Math.min(lim, v[k])); e[k] = (v[k] - q) / rr[k]; len += e[k] * e[k]; v[k] = q; }
      if (len > 1e-8) {
        len = Math.sqrt(len);
        let nl = 0;
        for (let k = 0; k < 3; k++) { v[k] += (e[k] / len) * rr[k]; e[k] = e[k] / len / rr[k]; nl += e[k] * e[k]; }
        nl = Math.sqrt(nl);
        p.setXYZ(i, v[0], v[1], v[2]); nm.setXYZ(i, e[0] / nl, e[1] / nl, e[2] / nl);
      }
    }
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }

  box(c, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.BoxGeometry(w, h, d), c, 0, x, y, z, rx, ry, rz);
  }
  gbox(c, k, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.BoxGeometry(w, h, d), c, k, x, y, z, rx, ry, rz);
  }
  // Tapered box: top face scaled by (tx, tz) and shifted by (sx, sz).
  tbox(c, w, h, d, tx, tz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 0, sz = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) { p.setX(i, p.getX(i) * tx + sx); p.setZ(i, p.getZ(i) * tz + sz); }
    }
    g.computeVertexNormals();
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }
  // Chamfered box: bevelled top and bottom edges for softer, more detailed plates.
  cbox(c, w, h, d, x = 0, y = 0, z = 0, bv = 0.07, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d, 1, 3, 1);
    const p = g.attributes.position;
    const b = Math.min(bv * SOFT, h * 0.45, w * 0.45, d * 0.45);
    const sx = (w - 2 * b) / w, sz = (d - 2 * b) / d, hh = h / 2;
    for (let i = 0; i < p.count; i++) {
      const yy = p.getY(i);
      if (Math.abs(yy) > hh - 1e-4) { p.setX(i, p.getX(i) * sx); p.setZ(i, p.getZ(i) * sz); }
      else p.setY(i, Math.sign(yy) * (hh - b));
    }
    g.computeVertexNormals();
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }
  cyl(c, r1, r2, h, seg = 8, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.CylinderGeometry(r1, r2, h, seg), c, 0, x, y, z, rx, ry, rz, Math.max(r1, r2) <= 0.045 && h >= 0.3 ? 0.6 : 0);
  }
  gcyl(c, k, r1, r2, h, seg = 8, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.CylinderGeometry(r1, r2, h, seg), c, k, x, y, z, rx, ry, rz);
  }
  // Cylinder whose axis runs along Z (barrels, pistons).
  tube(c, r, len, seg = 8, x = 0, y = 0, z = 0, r2 = r) {
    return this._push(new THREE.CylinderGeometry(r2, r, len, seg), c, 0, x, y, z, Math.PI / 2, 0, 0);
  }
  gtube(c, k, r, len, seg = 8, x = 0, y = 0, z = 0) {
    return this._push(new THREE.CylinderGeometry(r, r, len, seg), c, k, x, y, z, Math.PI / 2, 0, 0);
  }
  // Cylinder whose axis runs along X (axles, wheels).
  axle(c, r, len, seg = 10, x = 0, y = 0, z = 0) {
    return this._push(new THREE.CylinderGeometry(r, r, len, seg), c, 0, x, y, z, 0, 0, Math.PI / 2);
  }
  ball(c, r, detail = 1, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const g = new THREE.IcosahedronGeometry(r, detail);
    g.scale(sx, sy, sz);
    return this._push(g, c, 0, x, y, z, 0, 0, 0);
  }
  gball(c, k, r, detail = 1, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const g = new THREE.IcosahedronGeometry(r, detail);
    g.scale(sx, sy, sz);
    return this._push(g, c, k, x, y, z, 0, 0, 0);
  }
  cone(c, r, h, seg = 8, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.ConeGeometry(r, h, seg), c, 0, x, y, z, rx, ry, rz, 0.45);
  }
  torus(c, r, tube, x = 0, y = 0, z = 0, rx = Math.PI / 2, ry = 0, rz = 0, seg = 14, sx = 1, sy = 1) {
    const g = new THREE.TorusGeometry(r, tube, 5, seg);
    if (sx !== 1 || sy !== 1) { g.scale(sx, sy, 1); g.computeVertexNormals(); }
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }
  gtorus(c, k, r, tube, x = 0, y = 0, z = 0, rx = Math.PI / 2, ry = 0, rz = 0, seg = 14) {
    return this._push(new THREE.TorusGeometry(r, tube, 5, seg), c, k, x, y, z, rx, ry, rz);
  }
  // Run fn for both sides (+1 / -1).
  // Mirror a piece to both sides. In single-side mode (back units that used to be a mirrored pair) it is built once, on the centre line.
  sym(fn) { if (SYM_ONE) { fn(0); return this; } fn(1); fn(-1); return this; }

  build(mat = SHARED_TOON, { shadow = true, glowMat = SHARED_GLOW } = {}) {
    const group = new THREE.Group();
    const hullVerts = this.solid.reduce((s, g) => s + g.attributes.position.count, 0);
    const solids = this.decoSolid.length ? [...this.solid, ...this.decoSolid] : this.solid;
    if (solids.length) {
      const geo = mergeGeometries(solids, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = shadow; mesh.receiveShadow = true;
      if (this.decoSolid.length) mesh.userData.hullVerts = hullVerts;
      group.add(mesh);
      group.userData.solid = mesh;
    }
    const glowHull = this.glow.reduce((s, g) => s + g.attributes.position.count, 0);
    const glows = this.decoGlow.length ? [...this.glow, ...this.decoGlow] : this.glow;
    if (glows.length) {
      const geo = mergeGeometries(glows, false);
      geo.deleteAttribute('normal');
      const mesh = new THREE.Mesh(geo, glowMat);
      if (this.decoGlow.length) mesh.userData.hullVerts = glowHull;
      group.add(mesh);
      group.userData.glow = mesh;
    }
    for (const g of solids) g.dispose();
    for (const g of glows) g.dispose();
    this.solid = []; this.glow = []; this.decoSolid = []; this.decoGlow = [];
    this.isDeco = false;
    return group;
  }
}

