// @ts-check
// The market made homely: comforts, food on show, small lives going on, seasonal dressing, charming mess that gets tidied,
// and the dream's little temptations. Every piece has a war-layer counterpart built at the same spot, so the layers flip one for one.
// Nothing here collides: frames knock things over, and when the fight moves on somebody puts them back.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { makeRng } from '../core/util.js';
import { PARTS } from '../mech/parts.js';
import { wearOn } from '../mech/wear.js';
import { Bystanders } from './bystanders.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const WARM = { wood: 0x9a6a3c, woodD: 0x7a4e2a, cream: 0xfff4e0, linen: 0xf2e2c8, butter: 0xffd98a, peach: 0xffb48a, berry: 0xd8607a, sage: 0x9ac08a, plum: 0x6a3a5a, tomato: 0xe2573d, crust: 0xd9a05a, sky: 0xbfe4e0 };
const GRIM = { metal: 0x3c4148, metalD: 0x23262b, rust: 0x6a3a22, warn: 0xe9b22a, red: 0xff3a2a, cyan: 0x2ee6ff, tarp: 0x3a4438, bone: 0x8a8a84 };
const SEASON = { m1: 'spring', m2: 'seaside', m3: 'fete', m4: 'harvest', m5: 'winter', m6: 'harvest', m7: 'spring', m8: 'harvest', m9: 'winter', m10: 'winter' };
const CHEERS = ['Ooh!', 'Bravo!', 'Lovely!', 'Hooray!', 'Encore!', 'So tidy!'];

/** @type {THREE.CanvasTexture | null} */ let _blobTex = null;
function blob() {
  if (_blobTex) return _blobTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; _blobTex = t; return t;
}
function card(lines, war) { // a little standing card with writing on it
  const c = document.createElement('canvas'); c.width = 128; c.height = 80; const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  x.fillStyle = war ? '#14181c' : '#fff6e4'; x.fillRect(0, 0, 128, 80); x.strokeStyle = war ? '#2ee6ff' : '#c86a3a'; x.lineWidth = 4; x.strokeRect(4, 4, 120, 72);
  x.fillStyle = war ? '#9ff0ff' : '#6a3a2a'; x.textAlign = 'center'; x.font = 'bold 15px Georgia, serif'; x.fillText(lines[0], 64, 30); x.font = 'bold 17px Georgia, serif'; x.fillText(String(lines[1]).slice(0, 13), 64, 56);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.94), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false })); m.position.y = 1.5; m.rotation.x = -0.35; return m;
}

// A villager: a round little food animal in an apron (war: a dormant pod on a stand).
export function villager(b, war, i, small = 1) {
  if (war) { b.cyl(GRIM.metalD, 0.26, 0.32, 0.5, 8, 0, 0.25, 0); b.rbox(GRIM.metal, 0.5, 0.9, 0.5, 0, 0.95, 0, 0.16); b.gbox(GRIM.cyan, 1.6, 0.3, 0.12, 0.04, 0, 1.1, 0.26); return; }
  const body = [WARM.peach, WARM.butter, WARM.sage, WARM.sky, WARM.cream][i % 5], k = small;
  b.ball(body, 0.42 * k, 1, 0, 0.5 * k, 0, 1, 1.05, 0.95); b.ball(body, 0.3 * k, 1, 0, 1.08 * k, 0.03);
  b.ball(WARM.cream, 0.3 * k, 0, 0, 0.44 * k, 0.2 * k, 0.9, 0.9, 0.5); // apron
  for (const s of [1, -1]) { b.ball(body, 0.11 * k, 0, s * 0.2 * k, 1.34 * k, 0); b.ball(0x3a2a22, 0.035 * k, 0, s * 0.1 * k, 1.12 * k, 0.28 * k); b.ball(WARM.berry, 0.05 * k, 0, s * 0.18 * k, 1.02 * k, 0.24 * k, 1, 0.6, 0.4); }
  // what they put on this morning: a little cap, or one of the hats and scarves a frame can wear
  const wk = [null, 'straw', 'bobble', null, 'beret', 'scarf', 'chef', 'dimmadome', null, 'safaripith', 'nightcap'][i % 11], wc = [WARM.tomato, WARM.berry, WARM.sage][i % 3];
  if (wk) wearOn(b, wk, { ty: 1.32 * k, cz: 0.02, r: 0.25 * k, ny: 0.84 * k, nr: 0.26 * k, col: wc, alt: WARM.cream });
  else b.ball(wc, 0.16 * k, 0, 0, 1.38 * k, -0.04, 1.2, 0.5, 1.2);
}

// Every kind of thing, in both readings. Returns nothing: draws into the builder at the origin.
const MAKE = {
  bench(b, w, r) {
    if (w) { b.cbox(GRIM.metalD, 2.2, 0.5, 0.8, 0, 0.25, 0, 0.04); b.cbox(GRIM.tarp, 2.2, 0.16, 0.84, 0, 0.56, 0, 0.03); b.box(GRIM.warn, 0.5, 0.18, 0.02, -0.5, 0.3, 0.41); return; }
    b.rbox(WARM.wood, 2.2, 0.14, 0.7, 0, 0.5, 0, 0.05); b.rbox(WARM.wood, 2.2, 0.5, 0.12, 0, 0.9, -0.3, 0.05, -0.15); for (const s of [1, -1]) b.rbox(WARM.woodD, 0.14, 0.5, 0.6, s * 0.9, 0.25, 0, 0.04);
    b.rbox([WARM.berry, WARM.sage, WARM.butter][r.int(0, 2)], 0.9, 0.1, 0.72, 0.5, 0.6, 0, 0.05); b.ball(WARM.cream, 0.22, 0, -0.6, 0.72, -0.05, 1.2, 0.7, 1); // a folded blanket and a cushion
  },
  tea(b, w) {
    if (w) { b.cyl(GRIM.rust, 0.5, 0.5, 0.8, 10, 0, 0.4, 0); for (let i = 0; i < 3; i++) b.cyl(GRIM.bone, 0.12, 0.12, 0.2, 6, Math.cos(i * 2.1) * 0.22, 0.9, Math.sin(i * 2.1) * 0.22); return; }
    b.cyl(WARM.woodD, 0.08, 0.1, 0.7, 6, 0, 0.35, 0); b.cyl(WARM.cream, 0.7, 0.7, 0.08, 14, 0, 0.74, 0); b.cyl(WARM.berry, 0.72, 0.72, 0.03, 14, 0, 0.7, 0);
    b.ball(WARM.sky, 0.2, 1, 0, 0.96, 0, 1, 0.85, 1); b.torus(WARM.sky, 0.1, 0.03, 0.24, 0.96, 0, 0, 0, 0, 8); b.cone(WARM.sky, 0.05, 0.2, 5, -0.24, 1.0, 0, 0, 0, 1.0); b.ball(WARM.butter, 0.05, 0, 0, 1.16, 0);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.6; b.cyl(WARM.cream, 0.09, 0.07, 0.1, 8, Math.cos(a) * 0.46, 0.83, Math.sin(a) * 0.46); b.cyl(WARM.linen, 0.13, 0.13, 0.02, 8, Math.cos(a) * 0.46, 0.79, Math.sin(a) * 0.46); }
  },
  display(b, w, r, i) { // bread, fruit or cakes on a stepped stand
    if (w) { b.cbox(GRIM.metalD, 1.8, 1.2, 0.7, 0, 0.6, 0, 0.04); for (let k = 0; k < 6; k++) b.box(GRIM.bone, 0.34, 0.2, 0.4, -0.6 + (k % 3) * 0.6, 0.5 + ((k / 3) | 0) * 0.46, 0.1); b.gbox(GRIM.red, 1.4, 0.3, 0.06, 0.03, 0.5, 1.12, 0.36); return; }
    b.rbox(WARM.wood, 1.9, 0.5, 0.9, 0, 0.25, 0, 0.06); b.rbox(WARM.wood, 1.9, 0.4, 0.5, 0, 0.7, -0.2, 0.06); b.rbox(WARM.linen, 1.94, 0.04, 0.94, 0, 0.52, 0, 0.02);
    const kind = i % 3;
    for (let k = 0; k < 7; k++) { const x = -0.75 + (k % 4) * 0.5, up = k > 3, y = up ? 0.98 : 0.62, z = up ? -0.2 : 0.18;
      if (kind === 0) { b.ball(WARM.crust, 0.17, 0, x, y, z, 1.4, 0.7, 0.9); b.box(WARM.cream, 0.04, 0.02, 0.2, x, y + 0.1, z, 0, 0.5); }
      else if (kind === 1) b.ball([WARM.tomato, 0xf2a03a, 0xa8c84a, WARM.berry][k % 4], 0.15, 1, x, y + 0.03, z);
      else { b.cyl([WARM.cream, 0xffc8d8, WARM.butter][k % 3], 0.16, 0.17, 0.2, 10, x, y, z); b.ball(WARM.tomato, 0.05, 0, x, y + 0.14, z); } }
    b.cyl(WARM.woodD, 0.04, 0.04, 1.3, 5, -0.9, 1.1, -0.4); b.cyl(WARM.woodD, 0.04, 0.04, 1.3, 5, 0.9, 1.1, -0.4); b.rbox(WARM.woodD, 1.9, 0.06, 0.06, 0, 1.74, -0.4, 0.02);
    for (let k = 0; k < 5; k++) { b.cone(WARM.sage, 0.08, 0.34, 4, -0.7 + k * 0.35, 1.52, -0.4, Math.PI); } // herbs hung to dry
  },
  menu(b, w, r) {
    if (w) { b.cbox(GRIM.metalD, 0.9, 1.3, 0.1, 0, 0.75, 0, 0.03, -0.12); for (let k = 0; k < 4; k++) b.gbox(GRIM.cyan, 1.2, 0.6 - (k % 2) * 0.2, 0.05, 0.02, -0.08, 1.15 - k * 0.22, 0.07, -0.12); return; }
    for (const s of [1, -1]) b.rbox(WARM.wood, 0.9, 1.3, 0.08, 0, 0.66, s * 0.22, 0.04, s * -0.3);
    b.box(0x4a4a44, 0.74, 1.0, 0.02, 0, 0.72, 0.28, -0.3); for (let k = 0; k < 4; k++) b.box(k ? WARM.cream : WARM.butter, 0.5 - (k % 2) * 0.14, 0.05, 0.02, -0.04, 1.06 - k * 0.2, 0.2 + k * 0.062, -0.3);
    b.ball(WARM.berry, 0.07, 0, 0.26, 0.4, 0.42);
  },
  lantern(b, w) {
    if (w) { b.cyl(GRIM.metalD, 0.07, 0.09, 3.0, 6, 0, 1.5, 0); b.gball(GRIM.red, 2.2, 0.16, 0, 0, 3.05, 0); b.cbox(GRIM.metal, 0.3, 0.12, 0.3, 0, 2.86, 0, 0.03); return; }
    b.cyl(WARM.woodD, 0.07, 0.1, 2.8, 6, 0, 1.4, 0); b.rbox(WARM.woodD, 0.9, 0.07, 0.07, 0.35, 2.74, 0, 0.02); b.cyl(WARM.wood, 0.2, 0.26, 0.2, 8, 0, 0.1, 0);
    b.gball(0xffd98a, 2.0, 0.2, 1, 0.74, 2.42, 0, 1, 1.25, 1); b.cyl(WARM.woodD, 0.12, 0.12, 0.05, 8, 0.74, 2.68, 0); b.cyl(WARM.woodD, 0.1, 0.1, 0.05, 8, 0.74, 2.17, 0);
  },
  bike(b, w) {
    if (w) { b.cbox(GRIM.rust, 1.5, 0.3, 0.2, 0, 0.3, 0, 0.03, 0, 0, 0.5); b.torus(GRIM.metalD, 0.36, 0.05, -0.6, 0.2, 0.1, H, 0, 0.6, 10); b.torus(GRIM.metalD, 0.36, 0.05, 0.7, 0.36, 0, 0, 0, 0, 10); return; }
    for (const s of [1, -1]) b.torus(WARM.plum, 0.38, 0.035, s * 0.62, 0.4, 0, 0, 0, 0, 12); b.rbox(WARM.tomato, 1.1, 0.06, 0.06, 0, 0.72, 0, 0.02, 0, 0, 0.12); b.rbox(WARM.tomato, 0.06, 0.6, 0.06, -0.2, 0.62, 0, 0.02, 0, 0, 0.3); b.rbox(WARM.tomato, 0.06, 0.56, 0.06, 0.56, 0.7, 0, 0.02, 0, 0, -0.3);
    b.ball(WARM.woodD, 0.1, 0, -0.34, 0.98, 0, 1.6, 0.5, 1); b.rbox(WARM.wood, 0.4, 0.05, 0.05, 0.5, 1.02, 0, 0.02, 0, H); b.cbox(WARM.crust, 0.42, 0.3, 0.36, 0.74, 0.84, 0, 0.05);
    b.ball(WARM.crust, 0.12, 0, 0.74, 1.02, 0, 1.5, 0.7, 0.8); b.ball(WARM.sage, 0.1, 0, 0.8, 1.04, 0.1); // a loaf and some greens in the basket
  },
  dog(b, w) {
    if (w) { b.rbox(GRIM.metal, 0.8, 0.3, 0.5, 0, 0.15, 0, 0.1); b.gbox(GRIM.red, 1.0, 0.1, 0.06, 0.02, 0.3, 0.22, 0.2); for (const s of [1, -1]) b.cyl(GRIM.metalD, 0.16, 0.16, 0.04, 8, s * 0.3, 0.32, -0.1); return; }
    b.ball(WARM.crust, 0.34, 1, 0, 0.2, 0, 1.5, 0.6, 1.0); b.ball(WARM.crust, 0.2, 1, 0.46, 0.18, 0.12, 1.1, 0.8, 1); b.ball(WARM.woodD, 0.09, 0, 0.56, 0.3, 0.02, 0.6, 1.3, 0.8); b.ball(WARM.woodD, 0.09, 0, 0.44, 0.3, 0.26, 0.6, 1.3, 0.8);
    b.ball(0x3a2a22, 0.04, 0, 0.66, 0.16, 0.14); b.cone(WARM.crust, 0.08, 0.4, 5, -0.5, 0.14, 0.1, 0, 0, 1.3); b.cyl(WARM.berry, 0.6, 0.6, 0.05, 12, 0, 0.03, 0); // on its own little rug
  },
  cat(b, w, r, i) {
    if (w) { b.ball(GRIM.metalD, 0.16, 0, 0, 0.14, 0, 1.6, 0.8, 1); b.gball(GRIM.red, 1.4, 0.035, 0, 0.2, 0.16, 0.04); b.cone(GRIM.rust, 0.03, 0.4, 4, -0.34, 0.1, 0, 0, 0, 1.4); return; }
    const c = [0xf2a03a, 0x6a5a52, WARM.cream, 0x2e2a2a][i % 4];
    b.ball(c, 0.24, 1, 0, 0.2, 0, 1.4, 0.75, 1); b.ball(c, 0.17, 1, 0.3, 0.3, 0); for (const s of [1, -1]) b.cone(c, 0.06, 0.12, 3, 0.3, 0.48, s * 0.09);
    b.torus(c, 0.2, 0.04, -0.2, 0.08, 0.1, H, 0, 0, 8); b.ball(0x3a2a22, 0.025, 0, 0.44, 0.32, 0.06); b.ball(0x3a2a22, 0.025, 0, 0.44, 0.32, -0.06);
  },
  pigeon(b, w) {
    if (w) { b.ball(GRIM.metalD, 0.1, 0, 0, 0.1, 0, 1.4, 0.8, 1); b.gball(GRIM.red, 1.2, 0.025, 0, 0.11, 0.14, 0); return; }
    b.ball(0xb8b0c0, 0.12, 0, 0, 0.14, 0, 1.3, 1, 1); b.ball(0xd8d0dc, 0.07, 0, 0.12, 0.26, 0); b.cone(0xf2a03a, 0.02, 0.07, 3, 0.2, 0.26, 0, 0, 0, -H);
  },
  season(b, w, r, i, sea) {
    if (w) { b.cyl(GRIM.rust, 0.34, 0.34, 0.9, 8, 0, 0.45, 0); b.cyl(GRIM.warn, 0.35, 0.35, 0.12, 8, 0, 0.6, 0); b.cbox(GRIM.metalD, 0.5, 0.4, 0.3, 0.6, 0.2, 0.2, 0.03); return; }
    if (sea === 'harvest') { for (let k = 0; k < 3; k++) { b.ball(0xf28a2a, 0.3 - k * 0.05, 1, k * 0.5 - 0.4, 0.26 - k * 0.04, (k % 2) * 0.3, 1.15, 0.85, 1.15); b.cyl(WARM.sage, 0.03, 0.04, 0.12, 4, k * 0.5 - 0.4, 0.52 - k * 0.07, (k % 2) * 0.3); } b.rbox(WARM.butter, 1.0, 0.6, 0.7, 0.2, 0.3, -0.6, 0.08); for (let k = 0; k < 3; k++) b.box(WARM.crust, 1.02, 0.03, 0.72, 0.2, 0.16 + k * 0.16, -0.6); }
    else if (sea === 'seaside') { b.cyl(WARM.cream, 0.04, 0.04, 2.0, 5, 0, 1.0, 0, 0, 0, 0.12); b.cone(WARM.tomato, 1.1, 0.4, 10, -0.24, 2.0, 0, 0, 0, 0.12); b.cone(WARM.cream, 1.12, 0.1, 10, -0.22, 1.86, 0, 0, 0, 0.12); b.rbox(WARM.sky, 1.4, 0.04, 0.8, 0.5, 0.03, 0.5, 0.02, 0, 0.3); b.cyl(WARM.berry, 0.16, 0.12, 0.26, 8, -0.5, 0.13, 0.6); b.ball(WARM.butter, 0.2, 1, 0.9, 0.2, -0.3); }
    else if (sea === 'winter') { b.ball(0xffffff, 0.4, 1, 0, 0.36, 0); b.ball(0xffffff, 0.28, 1, 0, 0.9, 0); b.cone(0xf28a2a, 0.04, 0.2, 4, 0, 0.9, 0.3, H); b.torus(WARM.berry, 0.2, 0.06, 0, 0.68, 0, H, 0, 0, 8); b.cyl(WARM.plum, 0.16, 0.2, 0.2, 8, 0, 1.2, 0); b.gball(0xffd98a, 1.8, 0.12, 0, 0.7, 0.16, 0.5); b.cyl(WARM.woodD, 0.14, 0.14, 0.06, 6, 0.7, 0.03, 0.5); }
    else { b.cyl(WARM.cream, 0.06, 0.08, 3.2, 6, 0, 1.6, 0); b.ball(WARM.butter, 0.14, 0, 0, 3.24, 0); for (let k = 0; k < 6; k++) { const a = k * 1.047, c = [WARM.berry, WARM.sky, WARM.butter, WARM.sage, WARM.peach, 0xffc8d8][k]; b.box(c, 0.07, 2.0, 0.02, Math.cos(a) * 0.5, 2.3, Math.sin(a) * 0.5, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
      for (let k = 0; k < 8; k++) { const a = k * 0.785; b.ball([0xffc8d8, WARM.butter, 0xffffff, WARM.berry][k % 4], 0.12, 0, Math.cos(a) * 0.6, 0.12, Math.sin(a) * 0.6); } b.torus(WARM.sage, 0.6, 0.06, 0, 0.06, 0, H, 0, 0, 12); }
  },
  seat(b, w) { // the seat that is being kept for you
    if (w) { b.cbox(GRIM.metalD, 0.9, 0.2, 0.9, 0, 0.5, 0, 0.03); b.cbox(GRIM.metal, 0.9, 1.2, 0.14, 0, 1.1, -0.4, 0.03, -0.1); for (const s of [1, -1]) b.gbox(GRIM.cyan, 1.4, 0.05, 0.5, 0.05, s * 0.4, 0.9, -0.3); b.cyl(GRIM.metalD, 0.3, 0.4, 0.4, 8, 0, 0.2, 0); return; }
    b.rbox(WARM.berry, 1.0, 0.4, 0.9, 0, 0.42, 0, 0.16); b.rbox(WARM.berry, 1.0, 1.0, 0.3, 0, 1.0, -0.36, 0.16, -0.12); for (const s of [1, -1]) b.rbox(WARM.plum, 0.24, 0.5, 0.9, s * 0.5, 0.62, 0, 0.1);
    b.ball(WARM.butter, 0.26, 0, 0, 0.72, 0.05, 1.2, 0.6, 1); b.cyl(WARM.woodD, 0.06, 0.06, 0.6, 5, 0.9, 0.3, 0.2); b.cyl(WARM.wood, 0.26, 0.26, 0.05, 10, 0.9, 0.62, 0.2); b.cyl(WARM.cream, 0.09, 0.07, 0.12, 8, 0.9, 0.7, 0.2);
  },
  table(b, w, r, n = 5) { // one long table, set for everyone
    const L = n * 1.3;
    if (w) { for (let k = 0; k < n; k++) for (const s of [1, -1]) { b.cbox(GRIM.metalD, 0.8, 0.5, 0.9, -L / 2 + 0.65 + k * 1.3, 0.25, s * 1.1, 0.04); b.gbox(GRIM.cyan, 1.3, 0.5, 0.06, 0.04, -L / 2 + 0.65 + k * 1.3, 0.52, s * 1.1); } b.cbox(GRIM.metal, L, 0.12, 0.5, 0, 0.9, 0, 0.03); return; }
    b.rbox(WARM.cream, L, 0.1, 1.2, 0, 0.8, 0, 0.04); b.rbox(WARM.berry, L * 0.96, 0.02, 0.4, 0, 0.86, 0, 0.01); for (let k = 0; k <= n; k += n) for (const s of [1, -1]) b.cyl(WARM.woodD, 0.06, 0.08, 0.8, 5, -L / 2 + 0.2 + (k ? L - 0.4 : 0), 0.4, s * 0.45);
    for (let k = 0; k < n; k++) for (const s of [1, -1]) { const x = -L / 2 + 0.65 + k * 1.3; b.cyl(WARM.linen, 0.2, 0.2, 0.02, 10, x, 0.87, s * 0.36); b.cyl(WARM.sky, 0.07, 0.06, 0.1, 6, x + 0.3, 0.91, s * 0.3); b.rbox(WARM.wood, 0.5, 0.06, 0.5, x, 0.46, s * 0.95, 0.04); b.rbox(WARM.wood, 0.5, 0.5, 0.06, x, 0.76, s * 1.2, 0.04); }
    for (let k = 0; k < 3; k++) { b.cyl(WARM.cream, 0.05, 0.05, 0.3, 5, -L / 3 + k * L / 3, 1.0, 0); b.gball(0xffd98a, 1.8, 0.06, 0, -L / 3 + k * L / 3, 1.2, 0, 1, 1.5, 1); }
  },
};

export class Cozy {
  /** @type {any[]} */ items;
  /** @type {any[]} */ folk;
  /** @type {any[]} */ spots;
  /** @type {any} */ pool;
  /** @type {any} */ steam;
  /** @type {any} */ fruit;
  /** @type {any[]} */ puffs = [];
  /** @type {any[]} */ kettles = [];
  /** @type {any[]} */ rolls = [];
  /** @type {any} */ seen;
  /** @type {any} */ _M;
  /** @type {any} */ _C;
  /** @type {number} */ stT = 0;
  /** @type {number} */ scanT = 0;
  /** @type {any} */ run = null;
  /** @type {any} */ poolSpots;

  constructor(game, o = {}) {
    this.game = game; this.war = o.war ?? !!Theme.idx; this.scene = o.scene || game.scene; this.items = []; this.folk = []; this.t = 0; this.cullT = 0; this.cheerT = 3; /** @type {Record<string, any>} */ this.said = {};
    const W = game.world, P = W && W.plan; this.world = W;
    const save = (game.app && game.app.save) || {}; this.perfect = !this.war && !!save.broke; this.tier = game.tier || 0;
    this.spots = o.spots || null; const fresh = !this.spots; if (fresh) this.spots = [];
    if (fresh && !P) return;
    const mid = (game.mission && game.mission.id) || 'm1', sea = SEASON[mid] || 'spring', rng = makeRng(((game.mission && game.mission.seed) || 7) * 31 + 5);
    this.rng = rng; this.sea = sea;
    const sp = P ? P.spawn : [0, 0], D = (W.districts || []).slice(0, 5);
    const want = (kind, r, opt = {}) => { // a spot from the plan, claimed so nothing else lands on it
      if (!fresh) return null;
      const q = P.findSpot({ r, pad: 0.6, rng, edge: 2.2, ...opt, tries: opt.tries || 60 }); if (!q) return null;
      if (W.heightAt && W.heightAt(q.x, q.z) > 0.2) return null;
      P.claim('KEEP', { x: q.x, z: q.z, r }, 0, 'cozy'); const s = { kind, x: q.x, z: q.z, ry: rng() * TAU, i: this.spots.length, ...opt.data }; this.spots.push(s); return s;
    };
    if (fresh) {
      D.forEach((d, di) => { const dz = { district: { x: d.x, z: d.z, r: Math.min(d.r || 16, 20) } };
        want('bench', 1.5, dz); want('tea', 1.2, dz); want('display', 1.5, { ...dz, data: { v: di } }); want('menu', 0.9, dz); want('lantern', 0.8, dz); want('season', 1.4, dz); if (di % 2) want('lantern', 0.8, dz); });
      for (let i = 0; i < 2; i++) want('bike', 1.2); want('dog', 1.0, { near: { x: sp[0], z: sp[1] }, minD: 8, maxD: 26 });
      for (let i = 0; i < 4; i++) want('cat', 0.7, { data: { v: i } });
      for (let i = 0; i < 2; i++) want('flock', 3.2, { data: { v: i } });
      for (let i = 0; i < 3; i++) want('folk', 1.4, { data: { v: i, n: 3 } });
      // people where the player actually goes: two little groups in sight of the drop point, and one in every quarter near its centre
      // (three groups scattered over a level this size were never on screen)
      for (let i = 0; i < 2; i++) want('folk', 1.4, { near: { x: sp[0], z: sp[1] }, minD: 9, maxD: 24, data: { v: 7 + i, n: 2 + i } });
      D.forEach((d, di) => want('folk', 1.4, { near: { x: d.x, z: d.z }, minD: 5, maxD: Math.min(d.r || 16, 15), data: { v: 11 + di, n: 2 + (di % 2) } }));
      if (this.tier >= 1) want('card', 1.2, { near: { x: sp[0], z: sp[1] }, minD: 7, maxD: 16 });
      if (this.tier >= 3) want('seat', 1.4, { near: { x: sp[0], z: sp[1] }, minD: 9, maxD: 20 });
      if (save.broke && D[1]) (want('table', 3.7, { district: { x: D[1].x, z: D[1].z, r: Math.min(D[1].r || 16, 20) }, tries: 220, data: { n: 4 } }) || want('table', 3.7, { tries: 220, data: { n: 4 } }));
      // a queue outside up to four stalls
      let q = 0; for (const ob of W.obstacles) { if (q >= 4 || ob.kind !== 'dstall' || !ob.alive) continue; const p = P.nearestFree(ob.x, ob.z + ob.hz + 1.6, 1.2, { maxD: 5 }); if (!p) continue; P.claim('KEEP', { x: p.x, z: p.z, r: 1.2 }, 0, 'cozy'); this.spots.push({ kind: 'folk', x: p.x, z: p.z, ry: Math.atan2(ob.x - p.x, ob.z - p.z), i: this.spots.length, v: q + 3, n: 2, queue: 1 }); q++; }
    }
    for (const s of this.spots) this._build(s, rng);
    this._pools();
    this._windows();
    try { this.run = new Bystanders(this); } catch (e) { report('cozy:bystanders', e); this.run = null; } // they get out of a fight (bystanders.js)
  }

  _mesh(fn) { const b = new Builder(); fn(b); const m = b.build(); m.traverse((/** @type {any} */ o) => { if (o.isMesh) { o.castShadow = true; o.userData.dyn = true; } }); m.userData.dyn = true; return m; }
  _build(s, rng) {
    const w = this.war, name = (() => { const lo = (this.game.app && this.game.app.save && this.game.app.save.loadout) || {}; const p = PARTS[lo.core] || PARTS[lo.head]; return (p && (p.species ? p.species[0].toUpperCase() + p.species.slice(1) : (Array.isArray(p.name) ? p.name[this.war ? 1 : 0] : p.name))) || 'You'; })();
    let m;
    if (s.kind === 'flock') { // pigeons, and somebody small chasing them round and round (war: scrap things circling a dead sensor)
      m = new THREE.Group(); m.userData.dyn = true; const birds = [];
      for (let i = 0; i < 5; i++) { const bm = this._mesh((b) => MAKE.pigeon(b, w)); m.add(bm); birds.push(bm); }
      const kid = this._mesh((b) => villager(b, w, s.v + 2, 0.62)); m.add(kid); s.birds = birds; s.kid = kid;
    } else if (s.kind === 'folk') {
      m = new THREE.Group(); m.userData.dyn = true; s.people = [];
      for (let i = 0; i < (s.n || 3); i++) { const pm = this._mesh((b) => villager(b, w, s.v + i, 0.9 + ((s.v + i) % 3) * 0.08)); pm.position.set(s.queue ? 0 : Math.cos(i * 2.1) * 0.8, 0, s.queue ? -i * 0.9 : Math.sin(i * 2.1) * 0.8); if (!s.queue) pm.rotation.y = -i * 2.1 - H; m.add(pm); s.people.push(pm); }
    } else if (s.kind === 'card') {
      m = this._mesh((b) => (w ? MAKE.tea(b, true) : (b.cyl(WARM.woodD, 0.07, 0.09, 0.9, 6, 0, 0.45, 0), b.cyl(WARM.cream, 0.6, 0.6, 0.07, 12, 0, 0.93, 0), this.tier >= 2 ? (b.cyl(WARM.linen, 0.3, 0.3, 0.03, 10, 0.1, 0.98, 0.2), b.ball(0xd8dce4, 0.24, 1, 0.1, 1.0, 0.2, 1, 0.8, 1), b.ball(WARM.butter, 0.04, 0, 0.1, 1.2, 0.2)) : 0)));
      const c = card(w ? ['HELD //', name.toUpperCase()] : ['Reserved for', name], w); c.position.set(-0.1, 1.42, -0.1); c.scale.setScalar(0.7); m.add(c);
    } else m = this._mesh((b) => MAKE[s.kind](b, w, rng || this.rng || Math.random, s.v ?? s.i, s.kind === 'season' ? this.sea : s.n));
    if (!w && (s.kind === 'bench' || s.kind === 'tea') && this.world && this.world.scenery && this.world.scenery.script && this.world.scenery.script.rain > 0) m.add(this._mesh((b) => { b.cyl(WARM.woodD, 0.04, 0.04, 2.4, 5, -0.9, 1.2, -0.3); b.cone([WARM.berry, WARM.butter, WARM.sage][s.i % 3], 1.5, 0.5, 10, -0.9, 2.5, -0.3); b.ball(WARM.cream, 0.07, 0, -0.9, 2.78, -0.3); })); // umbrellas out in the drizzle
    m.position.set(s.x, 0, s.z); m.rotation.y = s.ry; this.scene.add(m);
    const live = s.kind === 'folk' || s.kind === 'flock' || s.kind === 'cat' || s.kind === 'dog';
    if (s.kind === 'table') {
      m.traverse((/** @type {any} */ q) => q.geometry && q.geometry.dispose());
      this.scene.remove(m);
      const c = Math.cos(s.ry), sn = Math.sin(s.ry);
      for (const sg of [-1, 1]) {
        const ox = c * sg * 1.35, oz = -sn * sg * 1.35, sx = s.x + ox, sz = s.z + oz;
        const sm = this._mesh((b) => MAKE.table(b, w, rng || this.rng || Math.random, 2));
        sm.position.set(sx, 0, sz); sm.rotation.y = s.ry; this.scene.add(sm);
        const it = /** @type {any} */ ({ s: { ...s, x: sx, z: sz }, m: sm, r: 1.1, down: 0, calm: 0, tip: 0, live: false, ph: 0, dead: false });
        if (this.scene === this.game.scene && this.world && this.world.addObstacle) {
          const hx = Math.abs(c) * 1.3 + Math.abs(sn) * 0.85, hz = Math.abs(c) * 0.85 + Math.abs(sn) * 1.3;
          it.ob = this.world.addObstacle({
            x: sx, z: sz, hx, hz, h: 1.15, alive: true, hp: 120, _adopted: true, kind: 'dtable', mesh: sm, sparks: w,
            colors: w ? [GRIM.metalD, GRIM.metal, GRIM.rust] : [WARM.wood, WARM.linen, WARM.berry], scrap: 3,
            onBreak: () => { it.dead = true; if (!w) this.spill(sx, sz, 6); },
          });
        }
        this.items.push(it);
      }
      return;
    }
    const r = { bench: 1.2, tea: 0.8, display: 1.2, menu: 0.6, lantern: 0.4, bike: 0.9, season: 0.9, seat: 0.9, card: 0.7 }[s.kind] || 0;
    const it = /** @type {any} */ ({ s, m, r, down: 0, calm: 0, tip: 0, live, ph: this.perfect ? 0 : (s.i * 1.7) % TAU, dead: false });
    if (r > 0 && this.scene === this.game.scene && this.world && this.world.addObstacle) {
      const FP = {
        bench: [0.95, 0.42, 0.95, 75], tea: [0.62, 0.62, 0.9, 55], display: [0.95, 0.62, 1.35, 80],
        menu: [0.38, 0.35, 1.15, 45], lantern: [0.28, 0.28, 2.8, 60], bike: [0.75, 0.35, 1.05, 55],
        season: [0.72, 0.72, 1.5, 65], seat: [0.72, 0.65, 1.1, 70], card: [0.58, 0.58, 1.1, 50],
      }[s.kind] || [0.6, 0.6, 1.0, 55];
      const c = Math.abs(Math.cos(s.ry)), sn = Math.abs(Math.sin(s.ry));
      it.ob = this.world.addObstacle({
        x: s.x, z: s.z, hx: FP[0] * c + FP[1] * sn, hz: FP[1] * c + FP[0] * sn, h: FP[2], alive: true, hp: FP[3],
        _adopted: true, kind: s.kind === 'lantern' ? 'dlantern' : s.kind === 'display' ? 'dstall' : 'dchair',
        mesh: m, sparks: w && (s.kind === 'lantern' || s.kind === 'menu'),
        colors: w ? [GRIM.metalD, GRIM.metal, GRIM.rust] : [WARM.wood, WARM.cream, WARM.berry], scrap: 2,
        onBreak: () => { it.dead = true; if (!w) this.spill(s.x, s.z, s.kind === 'display' ? 8 : 3); },
      });
    }
    this.items.push(it);
  }
  // warm pools of light under every lantern and stall, steam off the tea, and fruit that rolls when something breaks
  _pools() {
    const w = this.war, tex = blob(), spots = [];
    for (const it of this.items) if (it.s.kind === 'lantern' || it.s.kind === 'tea' || it.s.kind === 'seat' || it.s.kind === 'table') spots.push([it.s.x + (it.s.kind === 'lantern' ? Math.sin(it.s.ry + H) * 0.74 : 0), it.s.z + (it.s.kind === 'lantern' ? Math.cos(it.s.ry + H) * 0.74 : 0), it.s.kind === 'table' ? 4.4 : 3.4, it.ob]);
    if (!w && this.world) for (const ob of this.world.obstacles) if (ob.kind === 'dstall' && ob.alive && spots.length < 60) spots.push([ob.x, ob.z, 3.0, ob]);
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-H);
    const pm = (this.pool = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: tex, color: w ? 0xff3a2a : 0xffc070, transparent: true, opacity: w ? 0.16 : 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), Math.max(1, spots.length)));
    const M = new THREE.Matrix4(); spots.forEach((p, i) => { M.makeScale(p[2] * 2, 1, p[2] * 2).setPosition(p[0], 0.05 + (i % 5) * 0.001, p[1]); pm.setMatrixAt(i, M); });
    pm.count = spots.length; pm.frustumCulled = false; pm.layers.set(1); pm.userData.dyn = true; this.scene.add(pm); this.poolSpots = spots;
    if (w) return;
    const sm = (this.steam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }), 36)); sm.frustumCulled = false; sm.layers.set(1); sm.count = 0; sm.userData.dyn = true; this.scene.add(sm);
    this.puffs = []; this.kettles = this.items.filter((it) => it.s.kind === 'tea' || it.s.kind === 'seat' || it.s.kind === 'card');
    const fm = (this.fruit = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), 90)); fm.setColorAt(0, new THREE.Color(0xffffff)); fm.frustumCulled = false; fm.count = 0; fm.castShadow = true; fm.userData.dyn = true; this.scene.add(fm);
    this.rolls = []; this.seen = new WeakSet(); if (this.world) for (const ob of this.world.obstacles) if (ob.alive) this.seen.add(ob);
  }
  // window boxes, a glowing window and a dish cooling on the sill of every building (war: vents and a dead window)
  _windows() {
    const S = this.game.structs, w = this.war; if (!S || !S.buildings) return;
    const D = this.game.level && this.game.level.destruct;
    for (const bd of S.buildings) for (const sz of [1, -1]) for (const dx of [-0.5, 0.5]) { // (one mesh a window: each hangs on its own section of wall and comes down with it)
      const m = this._mesh((b) => { { const x = dx * bd.hx;
        if (w) { b.cbox(GRIM.metalD, 1.0, 0.7, 0.1, x, 1.7, 0, 0.03); for (let k = 0; k < 3; k++) b.box(GRIM.metal, 0.9, 0.06, 0.12, x, 1.5 + k * 0.2, 0); }
        else { b.gbox(0xffd98a, 1.5, 0.9, 0.8, 0.04, x, 1.9, -0.04); b.rbox(WARM.cream, 1.06, 0.08, 0.1, x, 1.46, 0.02, 0.02); b.rbox(WARM.wood, 1.0, 0.2, 0.3, x, 1.34, 0.16, 0.05); for (let k = 0; k < 4; k++) { b.ball(WARM.sage, 0.13, 0, x - 0.36 + k * 0.24, 1.5, 0.16); b.ball([WARM.berry, WARM.butter, 0xffc8d8, 0xffffff][k], 0.06, 0, x - 0.36 + k * 0.24, 1.62, 0.2); }
          if (dx > 0) { b.cyl(WARM.linen, 0.2, 0.2, 0.03, 10, x + 0.2, 1.52, 0.04); b.ball(WARM.crust, 0.17, 1, x + 0.2, 1.58, 0.04, 1, 0.5, 1); } } } });
      m.position.set(bd.x, 0, bd.z + sz * (bd.hz + 0.12)); m.rotation.y = sz > 0 ? 0 : Math.PI; this.scene.add(m); this.items.push({ s: { kind: 'window', x: bd.x, z: bd.z }, m, r: 0, live: false, ph: 0 });
      const wx = bd.x + sz * dx * bd.hx, wz = bd.z + sz * bd.hz, on = (bd.walls || []).filter((q) => q.alive && q.hp < 1e8 && Math.abs(q.z - wz) < 0.4 && Math.abs(q.x - wx) < q.hx + 0.3);
      if (D && D.hang && on.length) D.hang({ mesh: m, supports: on, need: on.length, x: wx, z: wz + sz * 0.2, hx: 0.6, hz: 0.3, y0: 1.2, y1: 2.4, colors: w ? [GRIM.metalD, GRIM.metal] : [WARM.wood, WARM.cream, WARM.sage], quiet: true, swing: false, wait: 0.1 });
    }
  }
  // the war layer's version of everything here, in another scene (the reality break turns one into the other)
  mirror(scene) { try { return new Cozy(this.game, { war: true, scene, spots: this.spots.map((s) => ({ kind: s.kind, x: s.x, z: s.z, ry: s.ry, i: s.i, v: s.v, n: s.n, queue: s.queue })) }); } catch (e) { report('cozy:mirror', e); return null; } }

  spill(x, z, n = 5) { // apples, oranges and bread rolls go everywhere
    if (!this.rolls) return; const cols = [0xe2573d, 0xf2a03a, 0xa8c84a, 0xd9a05a, 0xffd98a];
    for (let i = 0; i < n && this.rolls.length < 90; i++) { const a = Math.random() * TAU, v = 2 + Math.random() * 4; this.rolls.push({ x, y: 0.6 + Math.random() * 0.6, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2 + Math.random() * 2, c: cols[(Math.random() * 5) | 0], life: 26 + Math.random() * 10 }); }
  }
  blast(x, z, r) {
    const fx = this.game && this.game.fx, R = r + 1.2;
    for (const it of this.items) {
      if (it.dead || !it.r || it.down) continue;
      const dx = it.s.x - x, dz = it.s.z - z; if (dx * dx + dz * dz > (R + it.r) * (R + it.r)) continue;
      it.down = 1; it.calm = 0; it.dir = Math.atan2(dx, dz);
      if (fx && fx.dust) fx.dust(it.s.x, it.s.z, 3, 0.4, 1.4);
      if (!this.war) this.spill(it.s.x, it.s.z, it.s.kind === 'display' ? 7 : 2);
    }
  }

  update(dt) {
    const g = this.game, pl = g.player, fx = g.fx, w = this.war; this.t += dt; const t = this.t;
    if (!pl) return;
    if (this.run) this.run.update(dt);
    // is there a fight on, and where
    let hot = null; const en = g.enemyTargets || [];
    for (const e of en) if (e.alive && e.def && Math.hypot(e.x - pl.x, e.z - pl.z) < 30) { hot = e; break; }
    const cam = g.cam || pl;
    this.cullT -= dt;
    const cull = this.cullT <= 0 || Math.abs(cam.x - (this._cx ?? 1e9)) > 12 || Math.abs(cam.z - (this._cz ?? 1e9)) > 12;
    if (cull) { this.cullT = 0.35; this._cx = cam.x; this._cz = cam.z; }
    if (cull && this.pool && this.poolSpots) {
      const M0 = this._M || (this._M = new THREE.Matrix4()); let dirty = false;
      for (let i = 0; i < this.poolSpots.length; i++) {
        const p = this.poolSpots[i];
        if (p[3] && !p[3].alive && !p[4]) { p[4] = 1; M0.makeScale(0, 0, 0); this.pool.setMatrixAt(i, M0); dirty = true; }
      }
      if (dirty) this.pool.instanceMatrix.needsUpdate = true;
    }
    for (const it of this.items) {
      if (it.ob && !it.ob.alive && !it.dead) { it.dead = true; if (it.m.parent === this.scene) it.m.visible = false; }
      if (it.dead) continue;
      const s = it.s, m = it.m;
      if (cull) m.visible = Math.abs(s.x - cam.x) < 66 && Math.abs(s.z - cam.z) < 66;
      if (!m.visible) continue;
      const dx = s.x - pl.x, dz = s.z - pl.z, d2 = dx * dx + dz * dz;
      // knocked over by whoever walks through it, and put back when things calm down
      if (it.r && !it.down) { let hit = d2 < (it.r + 0.9) * (it.r + 0.9) ? pl : null; if (!hit && d2 < 1600) for (const e of en) if (e.alive && !(e.def && e.def.fly) && Math.abs(e.x - s.x) < 2.6 && Math.abs(e.z - s.z) < 2.6 && Math.hypot(e.x - s.x, e.z - s.z) < it.r + (e.radius || 1) * 0.8) { hit = e; break; }
        if (hit) { it.down = 1; it.calm = 0; it.dir = Math.atan2(s.x - hit.x, s.z - hit.z); if (fx && fx.dust) fx.dust(s.x, s.z, 4, 0.4, 1.6); if (!w) { this.spill(s.x, s.z, s.kind === 'display' ? 7 : 2); if (hit === pl && Math.random() < 0.25) g.floatText(s.x, 2.2, s.z, ['Oops!', 'Sorry!', 'Whoops!'][(Math.random() * 3) | 0], 'cozy'); } } }
      if (it.down) { it.tip = Math.min(1, it.tip + dt * 5); it.calm = hot && d2 < 900 ? 0 : it.calm + dt;
        if (it.calm > (w ? 1e9 : 6) && d2 > 16) { it.down = 0; if (fx && fx.ring) fx.ring(s.x, s.z, 0.3, 1.6, 0.4, 0xfff0b8, 1.6, 0.4); if (Math.random() < 0.3) g.floatText(s.x, 2.4, s.z, ['Good as new!', 'All tidy!', 'There we are.'][(Math.random() * 3) | 0], 'cozy'); } }
      else it.tip = Math.max(0, it.tip - dt * 3);
      if (it.r) { const k = it.tip * it.tip * (3 - 2 * it.tip) * 1.45; m.rotation.x = Math.cos(it.dir || 0) * k; m.rotation.z = -Math.sin(it.dir || 0) * k; }
      if (w || !it.live) continue;
      const near = hot && Math.hypot(hot.x - s.x, hot.z - s.z) < 22, ph = it.ph;
      if (s.kind === 'folk') { const P = s.people; for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.userData.away) continue; const q = this.perfect ? 0 : i * 1.3; p.position.y = near ? Math.abs(Math.sin(t * 7 + ph + q)) * 0.34 : Math.max(0, Math.sin(t * 1.6 + ph + q)) * 0.05; p.rotation.z = near ? Math.sin(t * 14 + q) * 0.1 : Math.sin(t * 0.8 + ph + q) * 0.04; p.scale.y = 1 + Math.sin(t * 2.2 + ph + q) * 0.02; } }
      else if (s.kind === 'flock') { const R = 1.9, a = t * (near ? 2.6 : 1.1) + ph; if (!s.kid.userData.away) { s.kid.position.set(Math.cos(a) * R, Math.abs(Math.sin(t * 9)) * 0.12, Math.sin(a) * R); s.kid.rotation.y = -a; }
        const B = s.birds; for (let i = 0; i < B.length; i++) { const bm = B[i]; if (bm.userData.away) continue; const ba = a + 0.7 + i * 0.32, up = near ? 1.6 + Math.sin(t * 6 + i) * 0.4 : Math.max(0, Math.sin(t * 5 + i * 2 + ph)) * 0.16; bm.position.set(Math.cos(ba) * (R + (i % 2) * 0.4), up, Math.sin(ba) * (R + (i % 2) * 0.4)); bm.rotation.y = -ba; } }
      else if (!m.userData.away) m.scale.y = 1 + Math.sin(t * (s.kind === 'dog' ? 1.3 : 1.8) + ph) * 0.05; // asleep in the sun, breathing
    }
    if (w) return;
    // somebody cheers
    this.cheerT -= dt; if (hot && this.cheerT <= 0) { this.cheerT = 3.5 + Math.random() * 3; let best = null, bd = 1e9; for (const it of this.items) if (it.s.kind === 'folk' && it.m.visible && !it.m.userData.away) { const d = Math.hypot(it.s.x - pl.x, it.s.z - pl.z); if (d < bd) { bd = d; best = it; } } if (best && bd < 34) g.floatText(best.s.x, 2.6, best.s.z, CHEERS[(Math.random() * CHEERS.length) | 0], 'cozy'); }
    // the dream, being kind
    for (const it of this.items) { if (it.dead) continue; const k = it.s.kind; if ((k === 'seat' || k === 'card' || k === 'table') && !this.said[k] && Math.hypot(it.s.x - pl.x, it.s.z - pl.z) < 5) { this.said[k] = 1; g.floatText(it.s.x, 3, it.s.z, k === 'seat' ? 'We kept it warm for you.' : k === 'card' ? 'Your place is set.' : 'Everyone has a seat.', 'cozy'); } }
    // light pools breathe a little
    if (this.pool) this.pool.material.opacity = 0.27 + Math.sin(t * 1.3) * 0.04;
    // steam off the cups
    const M = this._M || (this._M = new THREE.Matrix4()), C = this._C || (this._C = new THREE.Color());
    if (this.steam) { this.stT = (this.stT || 0) - dt; if (this.stT <= 0 && this.kettles.length) { this.stT = 0.16; const it = this.kettles[(Math.random() * this.kettles.length) | 0]; if (!it.dead && it.m.visible && !it.down && this.puffs.length < 36) this.puffs.push({ x: it.s.x + (Math.random() - 0.5) * 0.2, y: 1.15, z: it.s.z + (Math.random() - 0.5) * 0.2, a: 0 }); }
      let n = 0; for (let i = this.puffs.length - 1; i >= 0; i--) { const p = this.puffs[i]; p.a += dt; p.y += dt * 0.55; p.x += Math.sin(t * 2 + i) * dt * 0.1; if (p.a > 1.8) { this.puffs.splice(i, 1); continue; } const k = (0.5 + p.a * 0.7) * (1 - p.a / 1.8); M.makeScale(k, k, k).setPosition(p.x, p.y, p.z); this.steam.setMatrixAt(n++, M); }
      this.steam.count = n; if (n) { this.steam.instanceMatrix.clearUpdateRanges(); this.steam.instanceMatrix.addUpdateRange(0, n * 16); this.steam.instanceMatrix.needsUpdate = true; } }
    // whatever breaks, something round rolls out of it
    this.scanT = (this.scanT || 0) - dt; if (this.scanT <= 0 && this.world) { this.scanT = 0.3; for (const ob of this.world.obstacles) if (!ob.alive && this.seen.has(ob)) { this.seen.delete(ob); if (/^d(stall|crate|cart|table|planter|keg|pot|flour|fryer)/.test(ob.kind || '')) this.spill(ob.x, ob.z, ob.kind === 'dstall' ? 8 : 4); } else if (ob.alive && !this.seen.has(ob)) this.seen.add(ob); }
    if (this.fruit) { let n = 0; for (let i = this.rolls.length - 1; i >= 0; i--) { const p = this.rolls[i]; p.life -= dt; if (p.life <= 0) { this.rolls.splice(i, 1); continue; }
        p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.14) { p.y = 0.14; p.vy = p.vy < -1.5 ? -p.vy * 0.35 : 0; const f = Math.exp(-1.6 * dt); p.vx *= f; p.vz *= f; }
        const kx = pl.x - p.x, kz = pl.z - p.z, kd = kx * kx + kz * kz; if (kd < 1.4 && kd > 0.001) { const q = Math.sqrt(kd); p.vx -= (kx / q) * 5; p.vz -= (kz / q) * 5; p.vy = 1.5; } // kicked along
        if (this.world.inside && !this.world.inside(p.x, p.z)) { p.vx = -p.vx * 0.5; p.vz = -p.vz * 0.5; p.x += p.vx * dt * 2; p.z += p.vz * dt * 2; }
        const k = Math.min(1, p.life * 0.6); M.makeScale(k, k * 0.92, k).setPosition(p.x, p.y, p.z); this.fruit.setMatrixAt(n, M); this.fruit.setColorAt(n, C.set(p.c)); n++; }
      this.fruit.count = n;
      if (n) { this.fruit.instanceMatrix.clearUpdateRanges(); this.fruit.instanceMatrix.addUpdateRange(0, n * 16); this.fruit.instanceMatrix.needsUpdate = true; if (this.fruit.instanceColor) { this.fruit.instanceColor.clearUpdateRanges(); this.fruit.instanceColor.addUpdateRange(0, n * 3); this.fruit.instanceColor.needsUpdate = true; } } }
  }

  dispose() {
    for (const it of this.items) if (it.m.parent === this.scene) { this.scene.remove(it.m); it.m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) { if (o.material.map !== _blobTex) o.material.map.dispose(); o.material.dispose(); } }); }
    for (const m of [this.pool, this.steam, this.fruit]) if (m) { this.scene.remove(m); m.geometry.dispose(); if (m.material.map && m.material.map !== _blobTex) m.material.map.dispose(); m.material.dispose(); }
    this.items = [];
  }
}
