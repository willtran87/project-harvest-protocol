// @ts-check
// Dedicated 3D builders for species & weapon-handling arm sets (20 classic + 6 archetype sets).
// Cozy layer: species-tinted culinary & creature silhouettes (food pauldrons, cuffs, claws, scoops, shells).
// War layer: hard-surface industrial actuators, bevelled armour plates, recoil cradles, shields and vents.
import { nb, hz, forelimb, bolts, drips } from './animal.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const CREAM = 0xfffaf0, GOLD = 0xf2b632, WOOD = 0xc89a5a, IRON = 0x3a3d44;

// Species limb tones in Cozy mode so Yeti, Gingerbread, Prawn, Croissant, etc. never fall back to generic green.
/** @type {Record<string, [number, number, number]>} */
const TONE = {
  pincer: [0xff7a5a, 0xc84830, 0xffd0bc],
  wing: [0x8fd05a, 0x569232, 0xeefbe0],
  flipper: [0x36404e, 0x1e242e, 0xfff6e4],
  fist: [0xe8f6ff, 0xa8cde8, 0xffffff],
  scythe: [0x8fd870, 0x458e40, 0xdffbe0],
  ribbon: [0xff9ac0, 0xd86492, 0xcff4ff],
  tentacle: [0xe6ac62, 0xa86e2e, 0xffe4b0],
  slab: [0xb06a2a, 0x7c4618, 0xfff8ee],
  scoop: [0xe04832, 0x9e281a, 0xffd85a],
  quickpaw: [0xe6be6e, 0xb08438, 0xfff8e6],
  trunk: [0xffc4dc, 0xd486a8, 0xf4fff0],
  pad: [0x78c850, 0x46882c, 0xffe88a],
  rake: [0xffe05a, 0xd49a2a, 0xfffdf2],
  buckler: [0xe06828, 0x9a3c14, 0xffcb6b],
  lash: [0xd8442f, 0x8e2418, 0xffe8d6],
  thumper: [0xdcb468, 0x9e7634, 0xf6eed8],
  crank: [0xe6ac62, 0xa87232, 0xff9ec4],
  quill: [0xd8442f, 0x96261a, 0xfff4c2],
  grip: [0x4c8864, 0x28523a, 0xf6f2e4],
  tuskbrace: [0xe6ac62, 0xa46828, 0xfff4d4],
  mortar: [0x464a54, 0x282b32, 0xff7a48],
  siphon: [0xe8c49a, 0x9c7248, 0xfff6ea],
  duelist: [0xd8dde6, 0x8e96a4, 0xf6c452],
  shell: [0xbfe8f4, 0x78b4c8, 0xf4fcff],
  frill: [0x9ed868, 0x42642e, 0xffb4c8],
  fang: [0x6fb04a, 0x3e6e28, 0xffe680],
};

/** @type {Record<string, [number, string]>} */
const RIG = {
  pincer: [0.3, 'pincer'], wing: [0.3, 'feather'], flipper: [0.38, 'fin'], fist: [0.46, 'fist'],
  scythe: [0.28, 'hook'], ribbon: [0.3, 'wrap'], tentacle: [0.4, 'tentacle'], slab: [0.44, 'block'],
  scoop: [0.38, 'tube'], quickpaw: [0.3, 'paw'], trunk: [0.46, 'fist'], pad: [0.32, 'wrap'],
  rake: [0.32, 'paw'], buckler: [0.38, 'pincer'], lash: [0.32, 'wrap'], thumper: [0.32, 'paw'],
  crank: [0.38, 'tube'], quill: [0.36, 'hook'], grip: [0.4, 'mitt'], tuskbrace: [0.46, 'block'],
  mortar: [0.44, 'block'], siphon: [0.36, 'tube'], duelist: [0.36, 'paw'], shell: [0.42, 'pincer'],
  frill: [0.34, 'fin'], fang: [0.3, 'hook'],
};

/**
 * @param {{ id: string, k: string }} a
 * @param {any} pal
 * @param {any} mat
 * @param {number} s
 */
export function buildArm(a, pal, mat, s) {
  const war = hz(), k = a.k, t = TONE[k];
  const armPal = !war && !pal._cozy && t ? { ...pal, S: t[0], SD: t[1], SL: t[2] } : pal;
  const b = nb(armPal), rg = RIG[k] || [0.36, 'paw'];
  const x = rg[0] >= 0.42 ? 0.16 : 0.13, yE = rg[0] >= 0.42 ? -0.66 : -0.62, zH = rg[0] >= 0.42 ? 0.86 : 0.82, w = rg[0];
  pauldron(b, k, s, war);
  const f = forelimb(b, s, x, yE, zH, w, rg[1]);
  forearm(f, k, s, x, yE, zH, w, war);
  return { group: b.build(mat), hand: [s * x, yE, zH] };
}

/** @param {any} b @param {string} k @param {number} s @param {number} [w] @param {number} [h] @param {number} [d] */
function warBracket(b, k, s, w = 0.56, h = 0.44, d = 0.72) {
  b.cbox('P', w, h, d, s * 0.17, 0.14, 0, 0.06);
  b.cbox('PD', w + 0.04, 0.08, d * 0.84, s * 0.17, 0.14 + h * 0.48, 0, 0.02);
  bolts(b, [[s * (0.17 + w * 0.5), 0.24, d * 0.34], [s * (0.17 + w * 0.5), 0.24, -d * 0.34], [s * (0.17 + w * 0.5), 0.02, 0]]);
}

/** @param {any} b @param {string} k @param {number} s @param {boolean} war */
function pauldron(b, k, s, war) {
  switch (k) {
    case 'pincer':
      if (war) {
        warBracket(b, k, s, 0.52, 0.42, 0.74);
        for (let i = -1; i <= 1; i++) b.cbox('PD', 0.56, 0.07, 0.16, s * 0.18, 0.26 - Math.abs(i) * 0.04, i * 0.24, 0.02);
        b.cbox('B', 0.12, 0.14, 0.34, s * 0.42, 0.22, 0.28, 0.02);
        b.gbox('G', 2, 0.04, 0.05, 0.36, s * 0.45, 0.12, 0);
      } else {
        for (let i = 0; i < 3; i++) b.rbox(i % 2 ? 0xe85d3f : 0xff8a6a, 0.56 - i * 0.04, 0.36 - i * 0.03, 0.32, s * 0.16, 0.16 - i * 0.03, 0.22 - i * 0.22, 0.1);
        b.rbox(CREAM, 0.46, 0.09, 0.68, s * 0.16, 0.35, 0, 0.04);
        b.cyl(WOOD, 0.022, 0.022, 0.74, 5, s * 0.36, 0.26, -0.06, -0.35, 0, s * -0.35);
        for (const z of [-0.14, 0.14]) b.ball(0x3a2a22, 0.045, 0, s * 0.24, 0.41, z);
      }
      break;
    case 'wing':
      if (war) {
        warBracket(b, k, s, 0.5, 0.38, 0.72);
        for (let i = 0; i < 3; i++) b.cbox(i === 1 ? 'B' : 'PL', 0.07, 0.18, 0.72 - i * 0.12, s * (0.38 + i * 0.05), 0.24 - i * 0.1, -0.22 - i * 0.12, 0.02, -0.22, 0, s * -0.18);
        b.gbox('G', 2, 0.04, 0.05, 0.42, s * 0.44, 0.14, 0.06);
      } else {
        b.rbox(0x8fd05a, 0.52, 0.38, 0.68, s * 0.15, 0.14, 0, 0.14);
        b.rbox(CREAM, 0.42, 0.08, 0.54, s * 0.16, 0.34, 0, 0.04);
        b.flex(0.28, true);
        for (let i = 0; i < 5; i++) b.rbox(i % 2 ? CREAM : 0x6fb04a, 0.09, 0.18, 0.66 - i * 0.07, s * (0.36 + i * 0.03), 0.24 - i * 0.09, -0.28 - i * 0.08, 0.04, -0.32 - i * 0.08, 0, s * -0.2);
        b.flex(0);
      }
      break;
    case 'flipper':
      if (war) {
        warBracket(b, k, s, 0.6, 0.44, 0.78);
        b.cbox('PL', 0.1, 0.48, 0.68, s * 0.48, 0.06, 0, 0.03, 0, 0, s * -0.16);
        b.gbox('G', 2, 0.04, 0.06, 0.44, s * 0.53, 0.12, 0);
      } else {
        for (let i = 0; i < 3; i++) b.cyl(i % 2 ? 0xd09050 : 0xe6ac62, 0.33 - i * 0.015, 0.35 - i * 0.015, 0.11, 12, s * 0.17, 0.04 + i * 0.11, 0);
        b.rbox(0x8a4a1c, 0.48, 0.05, 0.48, s * 0.17, 0.33, 0, 0.02);
        b.rbox(0xffe37a, 0.2, 0.08, 0.2, s * 0.18, 0.39, 0.04, 0.02, 0, 0.35, 0);
        b.at(s * 0.17, 0, 0); drips(b, 'syrup', 0.56, 0.56, 0.32, 5, 3); b.at();
      }
      break;
    case 'fist':
      if (war) {
        warBracket(b, k, s, 0.68, 0.52, 0.84);
        b.cbox('PL', 0.72, 0.16, 0.6, s * 0.18, 0.34, 0, 0.04);
        for (const z of [-0.24, 0.24]) b.cyl('K', 0.11, 0.11, 0.24, 8, s * 0.46, 0.14, z, 0, 0, H);
        b.gbox('G', 2, 0.05, 0.08, 0.46, s * 0.54, 0.18, 0);
      } else {
        b.ball(0xdff4ff, 0.42, 1, s * 0.18, 0.14, 0, 1.05, 0.88, 1.1);
        b.ball(CREAM, 0.34, 1, s * 0.18, 0.28, 0, 1.08, 0.55, 1.05);
        for (let i = 0; i < 6; i++) { const a2 = (i / 6) * TAU; b.ball(i % 2 ? 0xff5a7a : CREAM, 0.09, 0, s * 0.18 + Math.cos(a2) * 0.33, 0.12, Math.sin(a2) * 0.34, 1, 1.3, 1); }
        b.ball(0xd8442f, 0.1, 0, s * 0.22, 0.42, 0.06);
      }
      break;
    case 'scythe':
      if (war) {
        warBracket(b, k, s, 0.5, 0.4, 0.72);
        b.cbox('L', 0.08, 0.22, 0.84, s * 0.42, 0.26, -0.06, 0.02, -0.14, 0, s * -0.22);
        b.gbox('G', 2.2, 0.04, 0.05, 0.64, s * 0.46, 0.32, -0.06, -0.14);
      } else {
        b.rbox(0x4f9a3a, 0.52, 0.34, 0.74, s * 0.16, 0.12, 0, 0.12);
        b.rbox(0x9be47e, 0.46, 0.12, 0.66, s * 0.16, 0.31, 0, 0.05);
        b.rbox(0xff8a7a, 0.34, 0.07, 0.5, s * 0.16, 0.38, 0, 0.03);
        b.flex(0.25, true);
        for (const z of [-0.18, 0.14]) b.rbox(0x5ec888, 0.26, 0.05, 0.18, s * 0.38, 0.3, z, 0.02, 0, z * 0.8, s * -0.25);
        b.flex(0);
      }
      break;
    case 'ribbon':
      if (war) {
        warBracket(b, k, s, 0.52, 0.4, 0.72);
        for (const z of [-0.2, 0.2]) { b.cyl('K', 0.16, 0.16, 0.14, 10, s * 0.42, 0.14, z, 0, 0, H); b.cyl('B', 0.09, 0.09, 0.16, 8, s * 0.43, 0.14, z, 0, 0, H); }
      } else {
        for (let i = 0; i < 3; i++) b.cyl(i % 2 ? 0x9ae8ff : 0xff8ab0, 0.33, 0.33, 0.22, 12, s * 0.16, 0.14, -0.22 + i * 0.22, H, 0, 0);
        b.rbox(CREAM, 0.44, 0.1, 0.62, s * 0.16, 0.35, 0, 0.05);
        b.flex(0.45, true);
        for (let i = 0; i < 2; i++) b.box(i ? 0x9ae8ff : 0xff8ab0, 0.14, 0.04, 0.64, s * (0.36 + i * 0.05), 0.16 - i * 0.1, -0.52, 0.22 + i * 0.14, 0, 0);
        b.flex(0);
      }
      break;
    case 'tentacle':
      if (war) {
        warBracket(b, k, s, 0.62, 0.46, 0.8);
        for (let i = 0; i < 3; i++) b.torus('PD', 0.28 - i * 0.03, 0.045, s * 0.2, 0.14, -0.22 + i * 0.22, 0, 0, 0, 10);
        b.gbox('G', 2, 0.05, 0.06, 0.48, s * 0.5, 0.16, 0);
      } else {
        for (let i = 0; i < 4; i++) b.ball(i % 2 ? 0xc88a42 : 0xe6ac62, 0.36 - Math.abs(i - 1.5) * 0.05, 1, s * (0.15 + Math.abs(i - 1.5) * 0.03), 0.16 - Math.abs(i - 1.5) * 0.03, -0.27 + i * 0.18, 1.05, 0.85, 0.65);
        b.rbox(0xffd84a, 0.22, 0.07, 0.22, s * 0.16, 0.4, 0, 0.03);
        for (let i = 0; i < 4; i++) b.ball(CREAM, 0.065, 0, s * 0.44, 0.06, -0.22 + i * 0.15);
      }
      break;
    case 'slab':
      if (war) {
        b.cbox('P', 0.72, 0.62, 0.86, s * 0.18, 0.14, 0, 0.05);
        b.cbox('PD', 0.12, 0.54, 0.78, s * 0.52, 0.14, 0, 0.03);
        b.box('W', 0.74, 0.07, 0.88, s * 0.18, -0.1, 0);
        bolts(b, [[s * 0.59, 0.32, 0.3], [s * 0.59, 0.32, -0.3], [s * 0.59, -0.02, 0.3], [s * 0.59, -0.02, -0.3]]);
      } else {
        b.rbox(0xb06a2a, 0.68, 0.58, 0.82, s * 0.18, 0.14, 0, 0.1);
        b.rbox(CREAM, 0.6, 0.08, 0.74, s * 0.18, 0.41, 0, 0.04);
        for (let i = -2; i <= 2; i++) b.ball(CREAM, 0.065, 0, s * 0.52, 0.34, i * 0.15);
        for (const i of [-1, 0, 1]) b.ball(i === 0 ? 0x8dff6a : 0xff5a7a, 0.075, 0, s * 0.52, 0.12, i * 0.22);
      }
      break;
    case 'scoop':
      if (war) {
        warBracket(b, k, s, 0.58, 0.44, 0.76);
        for (const z of [-0.16, 0.16]) { b.tube('K', 0.11, 0.54, 8, s * 0.24, 0.38, z); b.gtube('R', 2, 0.07, 0.04, 8, s * 0.24, 0.38, z + 0.27); }
      } else {
        b.rbox(0xd8442f, 0.56, 0.42, 0.74, s * 0.16, 0.12, 0, 0.09);
        b.box(GOLD, 0.58, 0.08, 0.76, s * 0.16, 0.28, 0);
        b.rbox(0xf2b632, 0.46, 0.08, 0.62, s * 0.16, 0.36, 0, 0.03);
        for (const z of [-0.16, 0.16]) b.cyl(0xf7c844, 0.2, 0.2, 0.05, 3, s * 0.36, 0.34, z, H, z * 0.8, s * -0.35);
      }
      break;
    case 'quickpaw':
      if (war) {
        warBracket(b, k, s, 0.48, 0.38, 0.68);
        b.cbox('B', 0.5, 0.08, 0.24, s * 0.18, 0.34, 0.14, 0.02);
        b.cyl('L', 0.06, 0.06, 0.52, 6, s * 0.4, 0.2, -0.06, H);
      } else {
        b.ball(0xe6c070, 0.36, 1, s * 0.16, 0.14, 0, 1.05, 0.88, 1.15);
        b.rbox(0xc89a4a, 0.44, 0.08, 0.58, s * 0.16, 0.33, 0, 0.04);
        b.box(CREAM, 0.34, 0.03, 0.16, s * 0.36, 0.2, -0.24, 0, 0.25, s * -0.2);
        b.box(0xd8442f, 0.18, 0.015, 0.05, s * 0.42, 0.21, -0.24, 0, 0.25, s * -0.2);
      }
      break;
    case 'trunk':
      if (war) {
        warBracket(b, k, s, 0.66, 0.5, 0.82);
        for (const z of [-0.2, 0.2]) b.cyl('L', 0.09, 0.09, 0.58, 8, s * 0.44, 0.22, z, H);
        b.cbox('B', 0.54, 0.12, 0.54, s * 0.2, 0.38, 0, 0.03);
      } else {
        b.ball(0xffc0dc, 0.4, 1, s * 0.18, 0.12, 0, 1.08, 0.78, 1.12);
        b.ball(0xc8f0c0, 0.33, 1, s * 0.18, 0.3, 0, 1.05, 0.62, 1.05);
        b.rbox(CREAM, 0.36, 0.06, 0.36, s * 0.18, 0.41, 0, 0.03);
        b.cone(CREAM, 0.075, 0.38, 6, s * 0.36, 0.04, 0.42, H + 0.15);
      }
      break;
    case 'pad':
      if (war) {
        warBracket(b, k, s, 0.52, 0.4, 0.72);
        for (const z of [-0.18, 0.18]) { b.cbox('PD', 0.16, 0.14, 0.22, s * 0.42, 0.2, z, 0.03); b.gbox('G', 2, 0.04, 0.08, 0.14, s * 0.5, 0.2, z); }
      } else {
        b.cyl(IRON, 0.35, 0.28, 0.32, 12, s * 0.16, 0.14, 0);
        b.torus(0x26262c, 0.34, 0.026, s * 0.16, 0.295, 0, H, 0, 0, 12);
        b.cyl(0xd8442f, 0.31, 0.31, 0.05, 12, s * 0.16, 0.295, 0);
        b.deco(true);
        for (let i = 0; i < 3; i++) b.cbox(i % 2 ? CREAM : 0x8fd05a, 0.075, 0.05, 0.075, s * 0.16 + Math.cos(i * 2.1) * 0.07, 0.33, Math.sin(i * 2.1) * 0.07, 0.015);
        for (const a of [-0.7, -1.6, 2.3]) b.cyl(0xf2b632, 0.11, 0.11, 0.032, 3, s * 0.16 + Math.cos(a) * 0.25, 0.35, Math.sin(a) * 0.25, H + Math.sin(a) * 0.32, -a + H, Math.cos(a) * -0.32);
        b.cyl(0x8fd05a, 0.1, 0.1, 0.032, 8, s * 0.16 + s * 0.22, 0.34, 0.14, 0.28, 0, s * -0.45);
        for (const z of [-0.2, 0, 0.2]) b.ball(0xf2b632, 0.08, 0, s * 0.44, 0.16, z, 0.6, 1, 1);
        b.deco(false);
      }
      break;
    case 'rake':
      if (war) {
        warBracket(b, k, s, 0.54, 0.42, 0.74);
        for (let i = -1; i <= 1; i++) b.cbox('L', 0.06, 0.18, 0.48, s * 0.42, 0.26, i * 0.18, 0.02, -0.2, 0, s * -0.25);
      } else {
        b.cyl(0xe6ac62, 0.36, 0.31, 0.24, 12, s * 0.16, 0.08, 0);
        b.cyl(0xffe04a, 0.33, 0.33, 0.12, 12, s * 0.16, 0.24, 0);
        b.rbox(CREAM, 0.46, 0.12, 0.52, s * 0.16, 0.34, 0, 0.06);
        for (const z of [-0.16, 0, 0.16]) { b.cone(CREAM, 0.09, 0.18, 6, s * 0.3, 0.43, z, 0, 0, s * -0.2); b.ball(0xc88228, 0.04, 0, s * 0.33, 0.5, z); }
      }
      break;
    case 'buckler':
      if (war) {
        warBracket(b, k, s, 0.6, 0.46, 0.78);
        b.cyl('P', 0.42, 0.42, 0.09, 12, s * 0.48, 0.12, 0, 0, 0, H);
        b.cyl('B', 0.24, 0.24, 0.11, 10, s * 0.5, 0.12, 0, 0, 0, H);
        b.gball('G', 2, 0.07, 0, s * 0.56, 0.12, 0);
      } else {
        b.rbox(0xe06828, 0.56, 0.4, 0.72, s * 0.16, 0.14, 0, 0.12);
        b.rbox(0xe8a020, 0.44, 0.08, 0.58, s * 0.16, 0.35, 0, 0.04);
        b.cyl(0xc87830, 0.4, 0.4, 0.08, 12, s * 0.46, 0.12, 0, 0, 0, H);
        b.cyl(GOLD, 0.24, 0.24, 0.09, 12, s * 0.48, 0.12, 0, 0, 0, H);
        b.torus(IRON, 0.1, 0.025, s * 0.53, 0.12, 0, 0, 0, 0, 8);
      }
      break;
    case 'lash':
      if (war) {
        warBracket(b, k, s, 0.54, 0.42, 0.74);
        b.cyl('K', 0.24, 0.24, 0.22, 10, s * 0.4, 0.18, -0.06, 0, 0, H);
        b.cyl('L', 0.27, 0.27, 0.04, 10, s * 0.5, 0.18, -0.06, 0, 0, H);
      } else {
        b.cyl(0xdff4ff, 0.33, 0.31, 0.38, 12, s * 0.16, 0.14, 0);
        b.cyl(0xd8442f, 0.29, 0.29, 0.26, 10, s * 0.16, 0.12, 0);
        b.cyl(CREAM, 0.35, 0.35, 0.08, 12, s * 0.16, 0.35, 0);
        b.torus(0xf2902a, 0.2, 0.055, s * 0.42, 0.16, 0, 0, H, 0, 10);
      }
      break;
    case 'thumper':
      if (war) {
        warBracket(b, k, s, 0.5, 0.38, 0.7);
        for (const z of [-0.14, 0.14]) { b.cyl('K', 0.08, 0.08, 0.38, 8, s * 0.34, 0.24, z); b.cyl('L', 0.05, 0.05, 0.16, 6, s * 0.34, 0.44, z); }
      } else {
        b.rbox(0xe6c070, 0.56, 0.34, 0.72, s * 0.16, 0.14, 0, 0.1);
        b.rbox(0xc89a4a, 0.48, 0.08, 0.64, s * 0.16, 0.32, 0, 0.04);
        for (let i = -1; i <= 1; i++) b.ball(0x6fb04a, 0.08, 0, s * (0.16 + i * 0.1), 0.38, i * 0.16, 1.5, 0.4, 0.9);
        b.flex(0.25, true);
        for (const z of [-0.12, 0.12]) b.rbox(0xe6c070, 0.1, 0.34, 0.14, s * 0.38, 0.28, -0.22 + z * 0.6, 0.04, -0.55, 0, s * -0.25);
        b.flex(0);
      }
      break;
    case 'crank':
      if (war) {
        warBracket(b, k, s, 0.58, 0.44, 0.76);
        b.cyl('PD', 0.3, 0.3, 0.24, 12, s * 0.4, 0.14, 0, 0, 0, H);
        b.box('L', 0.06, 0.34, 0.08, s * 0.54, 0.22, 0.08, 0.3, 0, 0);
        b.cyl('B', 0.06, 0.06, 0.14, 8, s * 0.6, 0.36, 0.14, 0, 0, H);
      } else {
        b.torus(0xe6ac62, 0.28, 0.13, s * 0.2, 0.14, 0, 0, H, 0, 14);
        b.torus(0xf48ab0, 0.29, 0.09, s * 0.24, 0.16, 0, 0, H, 0, 14);
        b.rbox(0xf48ab0, 0.42, 0.1, 0.54, s * 0.16, 0.34, 0, 0.05);
        for (let i = 0; i < 5; i++) b.box(i % 2 ? 0x6fd0ff : 0xffe04a, 0.04, 0.04, 0.09, s * (0.12 + (i % 3) * 0.08), 0.4, -0.18 + i * 0.09, 0, i, 0);
        b.cyl(WOOD, 0.03, 0.03, 0.24, 6, s * 0.44, 0.14, 0, 0, 0, H);
        b.ball(CREAM, 0.075, 0, s * 0.56, 0.24, 0.1);
      }
      break;
    case 'quill':
      if (war) {
        warBracket(b, k, s, 0.56, 0.44, 0.76);
        b.cbox('PD', 0.38, 0.22, 0.44, s * 0.22, 0.34, 0, 0.03);
        for (const i of [-1, 0, 1]) b.tube('K', 0.055, 0.42, 6, s * (0.22 + i * 0.1), 0.36, 0.08);
      } else {
        b.cyl(CREAM, 0.35, 0.28, 0.38, 12, s * 0.16, 0.12, 0);
        for (let i = 0; i < 6; i++) { const a2 = (i / 6) * TAU; b.box(0xd8442f, 0.07, 0.36, 0.05, s * 0.16 + Math.cos(a2) * 0.32, 0.12, Math.sin(a2) * 0.32, 0, -a2, 0); }
        for (let i = 0; i < 7; i++) b.ball(i % 2 ? 0xffe08a : CREAM, 0.12, 0, s * 0.16 + Math.cos(i * 1.1) * 0.16, 0.34 + (i % 2) * 0.05, Math.sin(i * 1.1) * 0.16);
      }
      break;
    case 'grip':
      if (war) {
        warBracket(b, k, s, 0.6, 0.46, 0.78);
        b.cbox('PD', 0.28, 0.2, 0.34, s * 0.24, 0.38, 0.08, 0.03);
        b.gcyl('G', 2.4, 0.09, 0.09, 0.05, 8, s * 0.24, 0.38, 0.26, H);
      } else {
        b.rbox(CREAM, 0.56, 0.44, 0.72, s * 0.16, 0.14, 0, 0.14);
        b.box(0x23382c, 0.58, 0.32, 0.38, s * 0.16, 0.08, 0);
        b.rbox(0x5ca878, 0.44, 0.09, 0.54, s * 0.16, 0.37, 0, 0.04);
        b.cyl(WOOD, 0.12, 0.14, 0.1, 8, s * 0.34, 0.32, 0.24, H);
        b.ball(0xffd84a, 0.07, 0, s * 0.34, 0.32, 0.3);
      }
      break;
    case 'tuskbrace':
      if (war) {
        b.cbox('P', 0.68, 0.54, 0.84, s * 0.18, 0.14, 0, 0.06);
        b.cbox('PD', 0.7, 0.14, 0.66, s * 0.18, 0.38, 0, 0.03);
        for (const z of [-0.18, 0.18]) b.cbox('L', 0.1, 0.12, 0.46, s * 0.38, -0.02, 0.38 + z * 0.2, 0.02, 0.15);
      } else {
        b.rbox(0xe6ac62, 0.64, 0.48, 0.8, s * 0.18, 0.14, 0, 0.1);
        for (let i = -1; i <= 1; i++) { b.box(0xb87830, 0.66, 0.05, 0.05, s * 0.18, 0.14 + i * 0.13, 0.4); b.box(0xb87830, 0.05, 0.05, 0.74, s * (0.18 + i * 0.18), 0.39, 0); }
        b.rbox(0x8a4a1c, 0.46, 0.05, 0.58, s * 0.18, 0.38, 0, 0.02);
        for (const z of [-0.16, 0.16]) b.cone(CREAM, 0.075, 0.4, 6, s * 0.34, -0.02, 0.44 + z * 0.2, H + 0.2);
      }
      break;
    case 'mortar':
      if (war) {
        warBracket(b, k, s, 0.66, 0.5, 0.84);
        b.cyl('K', 0.22, 0.26, 0.56, 10, s * 0.24, 0.34, -0.04, -0.55, 0, 0);
        b.gtube('R', 2, 0.16, 0.05, 10, s * 0.24, 0.56, 0.1, -0.55, 0, 0);
      } else {
        b.cyl(IRON, 0.38, 0.32, 0.24, 12, s * 0.18, 0.16, 0);
        b.torus(IRON, 0.37, 0.026, s * 0.18, 0.275, 0, H, 0, 0, 12);
        b.cyl(0xd8442f, 0.34, 0.34, 0.055, 12, s * 0.18, 0.275, 0);
        b.deco(true);
        b.box(IRON, 0.12, 0.07, 0.38, s * 0.18, 0.2, -0.46, -0.2);
        b.ball(CREAM, 0.14, 1, s * 0.33, 0.315, 0.14, 1.08, 0.38, 0.96);
        b.ball(0xffb82e, 0.072, 0, s * 0.32, 0.35, 0.13, 1, 0.65, 1);
        b.cbox(0xd89a4a, 0.14, 0.065, 0.22, s * 0.02, 0.34, -0.21, 0.02, 0.42, s * -0.35, 0);
        for (const a of [1.85, 2.55, -2.2]) b.box(a > 0 ? CREAM : 0x5fb044, 0.05, 0.038, 0.05, s * 0.18 + Math.cos(a) * 0.24, 0.315, Math.sin(a) * 0.24, 0, a, 0);
        b.rbox(IRON, 0.08, 0.24, 0.28, s * 0.44, 0.28, -0.08, 0.02, -0.35, 0, s * -0.25);
        b.deco(false);
      }
      break;
    case 'siphon':
      if (war) {
        warBracket(b, k, s, 0.56, 0.44, 0.78);
        for (const z of [-0.18, 0.18]) { b.gcyl('G', 2.2, 0.08, 0.08, 0.38, 8, s * 0.42, 0.16, z); b.cyl('L', 0.1, 0.1, 0.06, 8, s * 0.42, 0.36, z); }
      } else {
        b.cyl(0xe8c89e, 0.34, 0.27, 0.4, 12, s * 0.16, 0.12, 0);
        b.cyl(CREAM, 0.36, 0.35, 0.08, 12, s * 0.16, 0.34, 0);
        for (let i = 0; i < 5; i++) b.ball(0x2a1e1c, 0.065, 0, s * 0.16 + Math.cos(i * 1.25) * 0.28, -0.01, Math.sin(i * 1.25) * 0.28);
        b.cyl(0xff7aa8, 0.065, 0.065, 0.36, 8, s * 0.34, 0.32, -0.14, -0.35, 0, s * -0.25);
      }
      break;
    case 'duelist':
      if (war) {
        warBracket(b, k, s, 0.58, 0.46, 0.78);
        b.cbox('B', 0.62, 0.1, 0.26, s * 0.18, 0.26, 0.18, 0.02, 0, 0.3, 0);
        b.cbox('L', 0.62, 0.1, 0.26, s * 0.18, 0.12, -0.16, 0.02, 0, -0.3, 0);
      } else {
        b.cyl(0xd4dae4, 0.34, 0.34, 0.74, 12, s * 0.17, 0.15, 0, H, 0, 0);
        b.cyl(0xeac47c, 0.29, 0.29, 0.78, 12, s * 0.17, 0.15, 0, H, 0, 0);
        b.rbox(0xd4dae4, 0.48, 0.09, 0.56, s * 0.17, 0.36, 0, 0.04);
        b.ball(0xffc83a, 0.13, 0, s * 0.17, 0.16, 0.4, 1, 0.9, 0.4);
        b.ball(0xd8442f, 0.1, 0, s * 0.24, 0.12, 0.41, 0.9, 0.8, 0.4);
        b.ball(0x8fd05a, 0.1, 0, s * 0.1, 0.2, 0.41, 0.9, 0.8, 0.4);
      }
      break;
    case 'shell':
      if (war) {
        warBracket(b, k, s, 0.64, 0.48, 0.82);
        b.cbox('PL', 0.14, 0.52, 0.76, s * 0.48, 0.14, 0, 0.04, 0, 0, s * -0.18);
        b.gbox('G', 2.2, 0.05, 0.28, 0.44, s * 0.55, 0.14, 0);
      } else {
        b.rbox(0x8ec4d8, 0.6, 0.24, 0.76, s * 0.18, 0.06, 0, 0.1);
        b.rbox(0xdff6ff, 0.56, 0.2, 0.72, s * 0.18, 0.28, 0, 0.09, 0, 0, s * -0.12);
        for (let i = -2; i <= 2; i++) b.rbox(0xbfe8f4, 0.58, 0.06, 0.09, s * 0.19, 0.36, i * 0.14, 0.03);
        b.gball(0xffffff, 1.5, 0.13, 1, s * 0.36, 0.18, 0.14);
      }
      break;
    case 'frill':
      if (war) {
        warBracket(b, k, s, 0.56, 0.42, 0.76);
        for (let i = -1; i <= 1; i++) { b.cbox('PD', 0.24, 0.08, 0.14, s * 0.46, 0.2 + i * 0.11, -0.08 + i * 0.14, 0.02, 0, 0, s * -0.2); b.gbox('G', 2.2, 0.18, 0.03, 0.08, s * 0.48, 0.2 + i * 0.11, -0.08 + i * 0.14); }
      } else {
        b.ball(0x3a5a28, 0.38, 1, s * 0.16, 0.14, 0, 1.05, 0.85, 1.15);
        b.rbox(0xcfe87a, 0.52, 0.14, 0.68, s * 0.16, 0.3, 0, 0.06);
        b.ball(0x6e4422, 0.16, 1, s * 0.18, 0.38, 0.02, 1, 0.75, 1);
        b.flex(0.32, true);
        for (let i = -1; i <= 1; i++) b.rbox(0xff8ab0, 0.26, 0.07, 0.1, s * 0.46, 0.22 + i * 0.1, -0.12 + i * 0.12, 0.03, 0, i * 0.2, s * 0.25);
        b.flex(0);
      }
      break;
    case 'fang':
      if (war) {
        warBracket(b, k, s, 0.5, 0.4, 0.72);
        for (const z of [-0.14, 0.14]) { b.cyl('K', 0.08, 0.08, 0.34, 8, s * 0.4, 0.18, z, 0.2); b.gcyl('G', 2.2, 0.055, 0.055, 0.2, 8, s * 0.4, 0.18, z, 0.2); }
      } else {
        b.lathe(0xdff4c8, [[0.2, 0], [0.34, 0.12], [0.32, 0.28], [0.15, 0.38], [0.14, 0.44], [0, 0.45]], 12, s * 0.16, -0.04, 0);
        b.torus(0x7a1e32, 0.28, 0.045, s * 0.16, 0.12, 0, 0.18, 0, 0, 10);
        b.cyl(WOOD, 0.13, 0.11, 0.09, 8, s * 0.16, 0.41, 0);
        for (const z of [-0.14, 0.14]) b.cone(CREAM, 0.055, 0.26, 5, s * 0.34, 0.02, 0.34 + z * 0.3, H + 0.3);
      }
      break;
  }
}

/** @param {any} f @param {string} k @param {number} s @param {number} x @param {number} yE @param {number} zH @param {number} w @param {boolean} war */
function forearm(f, k, s, x, yE, zH, w, war) {
  const X = s * x, out = s * (x + w * 0.58);
  switch (k) {
    case 'pincer':
      f.rbox(war ? 'P' : 0xff7a5a, 0.24, 0.18, 0.54, X, yE + 0.22, zH + 0.04, 0.05, -0.18);
      f.cone(war ? 'L' : 0xe85d3f, 0.11, 0.48, 5, X, yE + 0.26, zH + 0.34, H - 0.18);
      f.cone(war ? 'PD' : CREAM, 0.085, 0.38, 5, X, yE + 0.08, zH + 0.28, H + 0.16);
      break;
    case 'wing':
      if (war) { f.cbox('PL', 0.07, 0.32, 0.74, out, yE + 0.04, zH * 0.48, 0.02); f.gbox('G', 2, 0.03, 0.06, 0.54, out + s * 0.04, yE + 0.08, zH * 0.48); }
      else { f.flex(0.28, true); for (let i = 0; i < 4; i++) f.rbox(i % 2 ? CREAM : 0x6fb04a, 0.07, 0.16, 0.58 - i * 0.06, out, yE + 0.1 - i * 0.08, 0.14 + i * 0.12, 0.03, -0.25, 0, s * -0.2); f.flex(0); }
      break;
    case 'flipper':
      f.rbox(war ? 'P' : 0x36404e, 0.1, 0.52, 0.92, out + s * 0.04, yE - 0.04, zH * 0.52, 0.04);
      f.rbox(war ? 'B' : 0xffe37a, 0.06, 0.32, 0.68, out + s * 0.09, yE - 0.04, zH * 0.52, 0.02);
      break;
    case 'fist':
      f.rbox(war ? 'P' : 0xdff4ff, 0.56, 0.5, 0.46, X, yE + 0.02, zH - 0.18, war ? 0.06 : 0.18);
      for (const i of [-1, 0, 1]) f.rbox(war ? 'L' : 0xff5a7a, 0.14, 0.14, 0.14, X + i * 0.17, yE + 0.24, zH - 0.04, 0.04);
      break;
    case 'scythe': {
      const bl = war ? 'L' : 0x5ec888;
      for (let i = 0; i < 4; i++) f.cbox(bl, 0.07, 0.26 - i * 0.03, 0.36, out, yE + 0.34 + Math.sin(i * 0.5) * 0.3, 0.14 + i * 0.28, 0.02, -0.45 + i * 0.24);
      f.cone(war ? 'B' : CREAM, 0.07, 0.34, 4, out, yE + 0.3, 1.38, H + 0.65);
      break;
    }
    case 'ribbon':
      for (const z of [0.22, 0.52]) f.torus(war ? 'B' : (z < 0.3 ? 0xff8ab0 : 0x9ae8ff), w * 0.54, 0.045, X, yE, z, 0, 0, 0, 10);
      if (!war) { f.flex(0.45, true); f.box(0xff8ab0, 0.09, 0.03, 0.54, out, yE + 0.08, 0.1, 0.18, 0, 0); f.flex(0); }
      break;
    case 'tentacle':
      for (let i = 0; i < 3; i++) f.torus(war ? 'PD' : (i % 2 ? 0xc88a42 : 0xe6ac62), w * (0.56 - i * 0.04), 0.05, X, yE, 0.2 + i * 0.2, 0, 0, 0, 10);
      for (let i = 0; i < 3; i++) f.ball(war ? 'L' : CREAM, 0.055, 0, X, yE - w * 0.52, 0.2 + i * 0.2);
      break;
    case 'slab':
      f.cbox(war ? 'P' : 0xb06a2a, w + 0.16, w * 0.94, 0.62, X, yE, zH * 0.5, war ? 0.04 : 0.08);
      for (const z of [0.26, 0.56]) f.box(war ? 'L' : CREAM, 0.05, w * 0.76, 0.07, out + s * 0.08, yE, z);
      break;
    case 'scoop':
      for (const q of [-1, 1]) {
        f.cyl(war ? 'K' : 0xe04832, 0.11, 0.13, 0.48, 8, X + q * 0.15, yE + 0.22, zH - 0.18, H);
        if (!war) f.cyl(0xf7c844, 0.13, 0.13, 0.05, 3, X + q * 0.15, yE + 0.26, zH + 0.06, H);
      }
      break;
    case 'quickpaw':
      f.rbox(war ? 'B' : 0xe6c070, w + 0.08, 0.14, 0.44, X, yE + w * 0.42, zH * 0.5, 0.04);
      if (!war) f.box(CREAM, 0.16, 0.025, 0.26, out, yE + 0.08, zH * 0.42);
      break;
    case 'trunk':
      f.cyl(war ? 'P' : 0xffc0dc, 0.26, 0.24, 0.46, 12, X, yE, zH - 0.24, H);
      f.torus(war ? 'L' : 0xc8f0c0, 0.26, 0.045, X, yE, zH - 0.04, 0, 0, 0, 10);
      break;
    case 'pad':
      for (const i of [-1, 0, 1]) f.ball(war ? 'L' : 0xf2b632, 0.095, 0, X + i * 0.13, yE - w * 0.22, zH + 0.08, 1, 0.55, 1.1);
      f.rbox(war ? 'PD' : 0xd8442f, w + 0.08, 0.1, 0.34, X, yE + w * 0.44, zH * 0.52, 0.03);
      break;
    case 'rake':
      for (const i of [-1, 0, 1]) f.cone(war ? 'L' : CREAM, 0.055, 0.52, 4, X + i * 0.11, yE + w * 0.34, zH + 0.22, H + 0.22);
      f.rbox(war ? 'B' : 0xffe04a, w + 0.08, 0.12, 0.38, X, yE + w * 0.38, zH * 0.52, 0.04);
      break;
    case 'buckler':
      f.cyl(war ? 'P' : 0xc87830, 0.42, 0.42, 0.07, 12, out + s * 0.08, yE, zH * 0.52, 0, 0, H);
      f.cyl(war ? 'B' : GOLD, 0.26, 0.26, 0.09, 12, out + s * 0.1, yE, zH * 0.52, 0, 0, H);
      f.ball(war ? 'L' : CREAM, 0.09, 0, out + s * 0.16, yE, zH * 0.52);
      break;
    case 'lash':
      for (let i = 0; i < 3; i++) f.torus(war ? 'L' : (i % 2 ? 0xf2902a : 0xd8442f), w * 0.54, 0.04, X, yE, 0.24 + i * 0.16, 0, 0, 0, 10);
      break;
    case 'thumper':
      f.rbox(war ? 'P' : 0xe6c070, w * 1.35, 0.18, 0.58, X, yE - w * 0.34, zH - 0.02, 0.06);
      if (!war) for (const i of [-1, 1]) f.ball(0x6fb04a, 0.06, 0, X + i * 0.1, yE + w * 0.42, zH * 0.5, 1.4, 0.4, 1);
      break;
    case 'crank':
      f.cyl(war ? 'PD' : 0xf48ab0, w * 0.62, w * 0.62, 0.14, 12, X, yE, zH * 0.44, H);
      f.cyl(war ? 'L' : WOOD, 0.03, 0.03, 0.22, 6, out + s * 0.04, yE + 0.1, zH * 0.44);
      f.ball(war ? 'B' : CREAM, 0.065, 0, out + s * 0.04, yE + 0.22, zH * 0.44);
      break;
    case 'quill':
      for (const q of [-1, 1]) f.tube(war ? 'K' : 0xd8442f, 0.06, 0.4, 6, X + q * 0.12, yE + w * 0.48, zH - 0.2);
      if (!war) for (let i = 0; i < 3; i++) f.cone(CREAM, 0.04, 0.38, 4, out, yE + 0.14, 0.18 + i * 0.16, -0.85, 0, s * -0.25);
      break;
    case 'grip':
      f.cbox(war ? 'PD' : 0x23382c, w + 0.12, w * 0.88, 0.38, X, yE, zH * 0.48, 0.04);
      f.cyl(war ? 'K' : WOOD, 0.07, 0.07, 0.28, 8, X, yE + w * 0.56, zH - 0.22, H);
      f.gball(war ? 'G' : 0xffd84a, war ? 2.2 : 1.3, 0.055, 0, X, yE + w * 0.56, zH - 0.06);
      break;
    case 'tuskbrace':
      f.cbox(war ? 'P' : 0xe6ac62, w + 0.14, w * 0.9, 0.54, X, yE, zH * 0.5, 0.05);
      for (const q of [-1, 1]) f.cone(war ? 'L' : CREAM, 0.06, 0.46, 5, X + q * 0.16, yE - w * 0.32, zH + 0.08, H + 0.25);
      break;
    case 'mortar':
      f.cbox(war ? 'P' : IRON, w + 0.14, 0.22, 0.58, X, yE - w * 0.26, zH * 0.52, 0.04);
      f.cyl(war ? 'K' : 0xd8442f, 0.16, 0.14, 0.44, 10, X, yE + w * 0.36, zH * 0.48, H);
      break;
    case 'siphon':
      f.cyl(war ? 'PD' : 0xe8c89e, w * 0.62, w * 0.58, 0.52, 10, X, yE, zH * 0.48, H);
      f.gcyl(war ? 'G' : 0xff7aa8, war ? 2 : 1.2, 0.065, 0.065, 0.54, 8, out, yE + 0.1, zH * 0.48, H);
      break;
    case 'duelist':
      f.cbox(war ? 'P' : 0xd4dae4, w + 0.1, w * 0.84, 0.48, X, yE, zH * 0.5, 0.05);
      f.box(war ? 'B' : 0xd8442f, w + 0.14, 0.07, 0.14, X, yE + 0.06, zH * 0.38, 0, 0.35, 0);
      f.cone(war ? 'L' : CREAM, 0.055, 0.32, 5, out + s * 0.04, yE + 0.08, zH * 0.68, H + 0.15);
      break;
    case 'shell':
      f.rbox(war ? 'PL' : 0xdff6ff, 0.12, 0.48, 0.68, out + s * 0.06, yE, zH * 0.52, 0.04);
      f.gball(war ? 'G' : 0xffffff, war ? 2 : 1.4, 0.08, 0, out + s * 0.12, yE, zH * 0.52);
      break;
    case 'frill':
      f.rbox(war ? 'PD' : 0x3a5a28, w + 0.08, w * 0.8, 0.44, X, yE, zH * 0.48, 0.05);
      for (let i = 0; i < 2; i++) f.rbox(war ? 'G' : 0xff8ab0, 0.18, 0.05, 0.1, out + s * 0.04, yE + 0.1 - i * 0.12, 0.32 + i * 0.18, 0.02, 0, 0, s * 0.25);
      break;
    case 'fang':
      for (let i = 0; i < 3; i++) f.torus(war ? 'PD' : (i % 2 ? 0x7a1e32 : 0x6fb04a), w * 0.54, 0.04, X, yE, 0.22 + i * 0.18, 0.2, 0, 0, 10);
      for (const q of [-1, 1]) f.cone(war ? 'L' : CREAM, 0.045, 0.3, 4, X + q * 0.1, yE + w * 0.36, zH + 0.14, H + 0.25);
      break;
  }
}
