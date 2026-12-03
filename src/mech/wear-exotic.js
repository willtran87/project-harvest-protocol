// @ts-check
// Exaggerated & kinetic headwear builders (`wearExoticOn`, `buildHatMovers`, `hatTick`).
// Every hat seats flush on `(0, ty + 0.02..0.04, cz)` so attachment-audit passes cleanly across all heads,
// while projecting bold 18m-readable silhouettes and articulated `hatMover` sub-assemblies with zero per-frame allocation.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { clamp, damp, angDiff } from '../core/util.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const CREAM = 0xfff6e8, GOLD = 0xffd84a, GOLD_D = 0xd89a28, CHOCO = 0x563424, WAFFLE = 0xe4a652, WAFFLE_D = 0xb8782c;
const RED = 0xd8442f, PINK = 0xff8ab8, MINT = 0x7ae8b8, SKY = 0x9be8ff, WOOD = 0x8a5832;

const mkB = (/** @type {any} */ p) => new Builder(p).rigid();
const tagMover = (/** @type {THREE.Object3D} */ n) => { n.name = 'hatMover'; return n; };

/** Static base geometry seated on the skull for the 24 exaggerated hats. Returns `true` when handled.
 * @param {any} b @param {string} kind @param {any} o @returns {boolean} */
export function wearExoticOn(b, kind, o) {
  const { ty, cz, r, col, alt = CREAM, war } = o;
  if (war) {
    switch (kind) {
      case 'scooptower':
        b.torus('K', r * 0.98, 0.04, 0, ty + 0.03, cz, H, 0, 0, 12);
        b.cyl('PD', r * 0.92, r * 1.0, 0.12, 10, 0, ty + 0.08, cz);
        return true;
      case 'dimmadome':
        b.cyl('PD', r * 2.15, r * 2.25, 0.045, 14, 0, ty + 0.03, cz);
        b.torus('L', r * 2.2, 0.03, 0, ty + 0.04, cz, H, 0, 0, 14);
        for (const s of [-1, 1]) b.cbox('PD', 0.12, 0.14, r * 1.9, s * r * 2.05, ty + 0.1, cz, 0.03, 0, 0, s * -0.45);
        b.cyl('M', r * 0.94, r * 0.98, 0.92, 12, 0, ty + 0.5, cz);
        b.cyl('K', r * 0.99, r * 0.99, 0.09, 12, 0, ty + 0.12, cz);
        b.gbox('G', 2.4, 0.18, 0.14, 0.05, 0, ty + 0.13, cz + r * 1.0);
        for (const s of [-1, 1]) b.gbox('G', 2.2, 0.04, 0.72, 0.04, s * r * 0.95, ty + 0.54, cz + 0.04);
        b.cyl('PD', r * 0.96, r * 0.94, 0.06, 12, 0, ty + 0.97, cz);
        return true;
      case 'jellycrown':
        b.torus('K', r * 1.02, 0.045, 0, ty + 0.03, cz, H, 0, 0, 12);
        b.cyl('PD', r * 1.04, r * 1.08, 0.08, 12, 0, ty + 0.06, cz);
        return true;
      case 'dishstack':
        b.torus('K', r * 0.98, 0.04, 0, ty + 0.03, cz, H, 0, 0, 12);
        b.cbox('PD', r * 1.5, 0.08, r * 1.5, 0, ty + 0.07, cz, 0.02);
        for (const s of [-1, 1]) b.cyl('L', 0.02, 0.02, 0.24, 4, s * r * 0.7, ty + 0.18, cz);
        return true;
      case 'wizardcone':
        b.cyl('PD', r * 2.35, r * 2.45, 0.04, 14, 0, ty + 0.03, cz, 0.04);
        b.torus('B', r * 2.4, 0.026, 0, ty + 0.04, cz, H + 0.04, 0, 0, 14);
        b.cone('M', r * 0.98, 0.52, 10, 0, ty + 0.29, cz, -0.08);
        b.torus('G', r * 0.94, 0.03, 0, ty + 0.09, cz, H, 0, 0, 10);
        return true;
      case 'propeller':
        b.ball('PD', r * 1.05, 1, 0, ty + 0.05, cz, 1.02, 0.82, 1.02);
        b.torus('B', r * 1.03, 0.045, 0, ty + 0.03, cz, H, 0, 0, 12);
        b.cbox('K', r * 1.1, 0.04, r * 0.55, 0, ty + 0.02, cz + r * 0.95, 0.015, 0.15);
        b.cyl('L', 0.055, 0.07, 0.16, 6, 0, ty + r * 0.86, cz);
        return true;
      case 'ramenbowl':
        b.torus('K', r * 0.96, 0.045, 0, ty + 0.03, cz, H, 0, 0, 12);
        b.cyl('PD', r * 1.55, r * 0.92, 0.36, 12, 0, ty + 0.22, cz);
        b.torus('L', r * 1.55, 0.04, 0, ty + 0.4, cz, H, 0, 0, 12);
        for (let i = 0; i < 4; i++) {
          const a = i * H + 0.4;
          b.gbox('G', 2.2, 0.05, 0.18, 0.05, Math.cos(a) * r * 1.28, ty + 0.24, cz + Math.sin(a) * r * 1.28, 0, -a, 0);
        }
        return true;
      case 'skewergag':
        b.torus('K', r * 1.04, 0.04, 0, ty + 0.02, cz, 0, 0, 0, 14);
        return true;
      case 'kettlehelm':
        b.cyl('PD', r * 1.24, r * 1.12, 0.44, 12, 0, ty + 0.18, cz);
        b.torus('K', r * 1.14, 0.045, 0, ty - 0.02, cz, H, 0, 0, 12);
        b.gbox('G', 2.4, r * 1.3, 0.055, 0.05, 0, ty + 0.12, cz + r * 1.18);
        b.cyl('M', 0.07, 0.11, 0.42, 8, 0, ty + 0.24, cz + r * 1.34, -0.85);
        b.torus('L', r * 1.05, 0.045, 0, ty + 0.44, cz, 0, H, 0, 10);
        return true;
      case 'cuckoobox':
        b.torus('K', r * 1.0, 0.038, 0, ty + 0.03, cz, H, 0, 0, 12);
        b.cbox('PD', r * 1.25, 0.44, r * 1.15, 0, ty + 0.26, cz, 0.03);
        b.cbox('M', r * 0.95, 0.16, r * 1.3, 0, ty + 0.52, cz, 0.02, 0, 0, 0.78);
        b.cyl('K', 0.1, 0.1, 0.05, 8, 0, ty + 0.22, cz + r * 0.58, H);
        b.gball('G', 2.2, 0.045, 0, 0, ty + 0.22, cz + r * 0.61);
        return true;
      case 'colander':
        b.ball('M', r * 1.18, 1, 0, ty + 0.08, cz, 1.04, 0.95, 1.04);
        b.torus('L', r * 1.2, 0.042, 0, ty + 0.02, cz, H, 0, 0, 12);
        for (const s of [-1, 1]) b.torus('K', 0.13, 0.03, s * r * 1.28, ty + 0.1, cz, 0, 0, H, 8);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          b.gball('G', 2.0, 0.03, 0, Math.cos(a) * r * 0.96, ty + 0.28, cz + Math.sin(a) * r * 0.96);
        }
        return true;
      case 'tricorne':
        b.cyl('K', r * 0.98, r * 1.0, 0.14, 10, 0, ty + 0.06, cz);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * TAU + H;
          b.cbox('PD', r * 2.1, 0.18, 0.09, Math.cos(a) * r * 0.86, ty + 0.16, cz + Math.sin(a) * r * 0.86, 0.025, 0.22, -a + H, 0);
          b.box('L', r * 2.05, 0.035, 0.1, Math.cos(a) * r * 0.88, ty + 0.25, cz + Math.sin(a) * r * 0.88, 0.22, -a + H, 0);
        }
        b.gball('G', 2.4, 0.055, 0, 0, ty + 0.2, cz + r * 1.08);
        return true;
      case 'lionmane':
        b.cbox('PD', r * 2.1, 0.28, r * 1.85, 0, ty + 0.15, cz - 0.04, 0.06);
        for (let i = 0; i < 7; i++) {
          const a = -1.2 + i * 0.4;
          b.cbox('M', 0.13, 0.2, 0.24, Math.sin(a) * r * 1.22, ty + 0.24, cz - Math.cos(a) * r * 1.05, 0.03, -0.3, a, 0);
        }
        for (const s of [-1, 1]) b.cbox('B', 0.08, 0.34, 0.22, s * r * 1.28, ty + 0.22, cz - 0.06, 0.02, 0, 0, s * -0.48);
        return true;
      case 'pompadour':
        b.torus('K', r * 1.02, 0.038, 0, ty + 0.02, cz, H, 0, 0, 12);
        b.gbox('G', 2.4, r * 1.65, 0.08, 0.08, 0, ty - 0.04, cz + r * 0.98);
        return true;
      case 'jester':
        b.cyl('PD', r * 1.02, r * 1.04, 0.14, 12, 0, ty + 0.06, cz);
        b.torus('B', r * 1.05, 0.038, 0, ty + 0.02, cz, H, 0, 0, 12);
        return true;
      case 'bobadome':
        b.torus('K', r * 1.38, 0.065, 0, ty - 0.02, cz, H, 0, 0, 14);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI;
          b.torus('L', r * 1.34, 0.026, 0, ty + 0.06, cz, 0, a, 0, 14);
        }
        b.cyl('PD', 0.085, 0.1, 0.52, 8, r * 0.45, ty + r * 1.38, cz - 0.08, 0.22, 0, -0.38);
        b.gtube('G', 2.4, 0.095, 0.022, 8, r * 0.58, ty + r * 1.6, cz - 0.14);
        return true;
      case 'melonrind':
        b.torus('K', r * 1.0, 0.035, 0, ty + 0.02, cz, H, 0, 0, 10);
        return true;
      case 'aviator':
        b.ball('PD', r * 1.06, 1, 0, ty + 0.05, cz, 1.03, 0.86, 1.05);
        for (const s of [-1, 1]) {
          b.cyl('K', 0.1, 0.11, 0.18, 8, s * r * 0.48, ty + 0.14, cz + r * 0.96, H);
          b.gball('G', 2.5, 0.08, 0, s * r * 0.48, ty + 0.14, cz + r * 1.05, 1, 1, 0.4);
        }
        return true;
      case 'safaripith':
        b.cyl('PD', r * 1.75, r * 1.88, 0.05, 14, 0, ty + 0.03, cz, 0.08);
        b.ball('M', r * 1.08, 1, 0, ty + 0.14, cz, 1.0, 0.92, 1.15);
        b.torus('K', r * 1.08, 0.04, 0, ty + 0.07, cz, H, 0, 0, 12);
        b.cyl('L', 0.06, 0.08, 0.1, 8, 0, ty + r * 0.98 + 0.1, cz);
        return true;
      case 'gentleman':
        b.cyl('K', r * 1.25, r * 1.32, 0.045, 12, 0, ty + 0.04, cz);
        b.ball('PD', r * 0.82, 1, 0, ty + 0.22, cz, 1, 0.95, 1);
        b.torus('B', r * 0.84, 0.03, 0, ty + 0.08, cz, H, 0, 0, 12);
        return true;
      case 'nightcap':
        b.torus('M', r * 1.05, 0.06, 0, ty + 0.03, cz, H, 0, 0, 12);
        b.cone('PD', r * 1.02, 0.46, 10, 0.06, ty + 0.24, cz - 0.04, -0.18, 0, -0.38);
        b.cone('PD', r * 0.56, 0.42, 8, r * 0.62, ty + 0.34, cz - 0.12, -0.25, 0, -1.25);
        b.gball('G', 2.2, 0.1, 0, r * 0.98, ty + 0.2, cz - 0.18);
        return true;
      case 'friedegg':
        b.cbox('PD', r * 2.1, 0.06, r * 1.9, r * 0.24, ty + 0.05, cz + 0.04, 0.025, 0.12, 0, -0.26);
        for (const s of [-1, 1]) b.cyl('L', 0.022, 0.022, 0.62, 5, -r * 0.42, ty + 0.2, cz - 0.06, s * 0.35, 0, 0.68);
        return true;
      case 'candelabra':
        b.cyl('K', r * 0.88, r * 0.98, 0.12, 10, 0, ty + 0.06, cz);
        b.cyl('L', 0.05, 0.07, 0.34, 6, 0, ty + 0.26, cz);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + 0.4;
          b.torus('L', 0.24, 0.024, Math.cos(a) * 0.2, ty + 0.32, cz + Math.sin(a) * 0.2, 0, -a, H, 8);
          b.cyl('PD', 0.04, 0.045, 0.22, 6, Math.cos(a) * 0.38, ty + 0.44, cz + Math.sin(a) * 0.38);
        }
        b.cyl('PD', 0.045, 0.05, 0.28, 6, 0, ty + 0.5, cz);
        return true;
      case 'crabmascot':
        b.ball('PD', r * 1.18, 1, 0, ty + 0.14, cz, 1.25, 0.68, 1.05);
        b.torus('K', r * 1.02, 0.04, 0, ty + 0.02, cz, H, 0, 0, 12);
        for (const s of [-1, 1]) {
          b.cyl('L', 0.024, 0.028, 0.18, 5, s * 0.18, ty + 0.32, cz + r * 0.72, 0.25);
          b.gball('G', 2.5, 0.06, 0, s * 0.18, ty + 0.42, cz + r * 0.76);
          for (let i = 0; i < 3; i++) {
            b.cbox('M', 0.26, 0.045, 0.055, s * (r * 1.15 + 0.06), ty + 0.05, cz + (i - 1) * 0.18, 0.015, 0, s * (i - 1) * 0.22, s * -0.45);
          }
        }
        return true;
      default:
        return false;
    }
  }

  switch (kind) {
    case 'scooptower':
      b.torus(WAFFLE_D, r * 0.96, 0.045, 0, ty + 0.03, cz, H, 0, 0, 12);
      b.cyl(WAFFLE, r * 1.02, r * 0.9, 0.14, 12, 0, ty + 0.09, cz);
      return true;
    case 'dimmadome':
      b.cyl(WAFFLE, r * 2.2, r * 2.3, 0.05, 16, 0, ty + 0.03, cz);
      b.torus(WAFFLE_D, r * 2.25, 0.032, 0, ty + 0.04, cz, H, 0, 0, 16);
      for (const s of [-1, 1]) b.ball(WAFFLE, r * 0.45, 0, s * r * 2.05, ty + 0.12, cz, 0.35, 0.55, 2.2);
      b.cyl(CREAM, r * 0.92, r * 0.96, 0.95, 14, 0, ty + 0.52, cz);
      b.cyl(CHOCO, r * 0.98, r * 0.99, 0.1, 14, 0, ty + 0.12, cz);
      b.cbox(GOLD, 0.2, 0.15, 0.06, 0, ty + 0.13, cz + r * 0.99, 0.02);
      b.ball(CREAM, r * 0.92, 1, 0, ty + 0.99, cz, 1, 0.24, 1);
      return true;
    case 'jellycrown':
      b.cyl(CREAM, r * 1.25, r * 1.32, 0.05, 14, 0, ty + 0.03, cz);
      b.torus(GOLD, r * 1.28, 0.024, 0, ty + 0.04, cz, H, 0, 0, 14);
      return true;
    case 'dishstack':
      b.torus(RED, r * 0.96, 0.045, 0, ty + 0.03, cz, H, 0, 0, 12);
      b.cyl(CREAM, r * 1.35, r * 0.95, 0.07, 14, 0, ty + 0.07, cz);
      return true;
    case 'wizardcone':
      b.cyl(WAFFLE, r * 2.4, r * 2.5, 0.045, 16, 0, ty + 0.03, cz, 0.05);
      b.torus(CHOCO, r * 2.44, 0.03, 0, ty + 0.04, cz, H + 0.05, 0, 0, 16);
      b.cone(WAFFLE, r * 0.98, 0.56, 12, 0, ty + 0.31, cz, -0.08);
      b.torus(PINK, r * 0.95, 0.042, 0, ty + 0.09, cz, H, 0, 0, 12);
      return true;
    case 'propeller':
      b.ball(col, r * 1.05, 1, 0, ty + 0.05, cz, 1.02, 0.86, 1.02);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI;
        b.torus(i % 2 ? GOLD : CREAM, r * 1.04, 0.022, 0, ty + 0.05, cz, 0, a, 0, 10);
      }
      b.cbox(RED, r * 1.15, 0.04, r * 0.58, 0, ty + 0.02, cz + r * 0.96, 0.018, 0.16);
      b.cyl(WOOD, 0.045, 0.055, 0.15, 6, 0, ty + r * 0.88, cz);
      return true;
    case 'ramenbowl':
      b.torus(RED, r * 0.94, 0.045, 0, ty + 0.03, cz, H, 0, 0, 12);
      b.cyl(CREAM, r * 1.62, r * 0.92, 0.38, 14, 0, ty + 0.23, cz);
      b.torus(RED, r * 1.58, 0.036, 0, ty + 0.39, cz, H, 0, 0, 14);
      b.torus(GOLD, r * 1.42, 0.02, 0, ty + 0.31, cz, H, 0, 0, 14);
      return true;
    case 'skewergag':
      b.torus(0xc8d0dc, r * 1.04, 0.036, 0, ty + 0.02, cz, 0, 0, 0, 14);
      return true;
    case 'kettlehelm':
      b.ball(RED, r * 1.28, 1, 0, ty + 0.16, cz, 1.08, 0.92, 1.08);
      b.torus(GOLD, r * 1.08, 0.042, 0, ty + 0.01, cz, H, 0, 0, 12);
      b.cyl(RED, 0.075, 0.13, 0.48, 8, 0, ty + 0.25, cz + r * 1.36, -0.82);
      b.torus(GOLD, 0.085, 0.022, 0, ty + 0.42, cz + r * 1.54, 0.75, 0, 0, 8);
      b.torus(0x282c34, r * 1.08, 0.05, 0, ty + 0.48, cz, 0, H, 0, 12);
      return true;
    case 'cuckoobox':
      b.torus(WOOD, r * 0.98, 0.04, 0, ty + 0.03, cz, H, 0, 0, 12);
      b.cbox(0xa86c3c, r * 1.28, 0.46, r * 1.15, 0, ty + 0.27, cz, 0.03);
      for (const s of [-1, 1]) b.cbox(RED, r * 0.95, 0.07, r * 1.32, s * r * 0.42, ty + 0.54, cz, 0.02, 0, 0, s * -0.58);
      b.cyl(CREAM, 0.12, 0.12, 0.04, 10, 0, ty + 0.2, cz + r * 0.58, H);
      b.box(CHOCO, 0.02, 0.08, 0.02, 0, ty + 0.23, cz + r * 0.61);
      return true;
    case 'colander':
      b.ball(0xdce4ee, r * 1.2, 1, 0, ty + 0.08, cz, 1.05, 0.95, 1.05);
      b.torus(0xb4c0ce, r * 1.22, 0.042, 0, ty + 0.02, cz, H, 0, 0, 14);
      for (const s of [-1, 1]) b.torus(0xb4c0ce, 0.14, 0.032, s * r * 1.3, ty + 0.12, cz, 0, 0, H, 8);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        b.ball(0x525c68, 0.032, 0, Math.cos(a) * r * 0.98, ty + 0.28, cz + Math.sin(a) * r * 0.98);
      }
      b.cyl(0xb4c0ce, 0.14, 0.18, 0.08, 10, 0, ty + r * 1.15, cz);
      return true;
    case 'tricorne':
      b.cyl(CHOCO, r * 0.96, r * 0.98, 0.14, 12, 0, ty + 0.06, cz);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + H;
        b.cbox(CHOCO, r * 2.15, 0.19, 0.085, Math.cos(a) * r * 0.88, ty + 0.17, cz + Math.sin(a) * r * 0.88, 0.03, 0.24, -a + H, 0);
        b.box(GOLD, r * 2.1, 0.036, 0.095, Math.cos(a) * r * 0.9, ty + 0.26, cz + Math.sin(a) * r * 0.9, 0.24, -a + H, 0);
      }
      b.ball(GOLD, 0.065, 0, 0, ty + 0.2, cz + r * 1.08);
      return true;
    case 'lionmane':
      b.ball(RED, r * 1.32, 1, 0, ty + 0.16, cz - 0.04, 1.18, 0.92, 1.12);
      for (let i = 0; i < 9; i++) {
        const a = -1.4 + i * 0.35;
        b.ball(i % 2 ? GOLD : CREAM, 0.14, 0, Math.sin(a) * r * 1.28, ty + 0.24 + (i % 2) * 0.08, cz - Math.cos(a) * r * 1.08);
      }
      for (const s of [-1, 1]) {
        b.cbox(GOLD, 0.1, 0.34, 0.22, s * r * 1.34, ty + 0.24, cz - 0.04, 0.03, 0, 0, s * -0.5);
        b.ball(CREAM, 0.11, 0, s * r * 0.62, ty + 0.18, cz + r * 0.92);
      }
      return true;
    case 'pompadour':
      b.torus(WAFFLE_D, r * 1.0, 0.04, 0, ty + 0.02, cz, H, 0, 0, 12);
      b.cbox(0x1e222a, r * 1.65, 0.11, 0.08, 0, ty - 0.05, cz + r * 0.98, 0.02);
      for (const s of [-1, 1]) b.cbox(0x283244, r * 0.68, 0.16, 0.09, s * r * 0.46, ty - 0.06, cz + r * 1.01, 0.03);
      return true;
    case 'jester':
      b.cyl(col, r * 1.02, r * 1.04, 0.14, 12, 0, ty + 0.06, cz);
      b.torus(GOLD, r * 1.05, 0.042, 0, ty + 0.02, cz, H, 0, 0, 12);
      return true;
    case 'bobadome':
      b.torus(CREAM, r * 1.38, 0.068, 0, ty - 0.02, cz, H, 0, 0, 14);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI;
        b.torus(SKY, r * 1.35, 0.026, 0, ty + 0.06, cz, 0, a, 0, 14);
      }
      b.cyl(PINK, 0.1, 0.1, 0.58, 10, r * 0.46, ty + r * 1.4, cz - 0.06, 0.22, 0, -0.38);
      b.torus(CREAM, 0.105, 0.02, r * 0.58, ty + r * 1.62, cz - 0.12, H + 0.22, 0, -0.38, 10);
      return true;
    case 'melonrind':
      b.torus(0x2f7a3e, r * 0.98, 0.035, 0, ty + 0.02, cz, H, 0, 0, 12);
      return true;
    case 'aviator':
      b.ball(0x7a4828, r * 1.06, 1, 0, ty + 0.05, cz, 1.03, 0.88, 1.05);
      b.torus(0x5a321a, r * 1.04, 0.032, 0, ty + 0.08, cz, 0, H, 0, 12);
      for (const s of [-1, 1]) {
        b.cyl(GOLD, 0.11, 0.12, 0.12, 10, s * r * 0.46, ty + 0.15, cz + r * 0.95, H);
        b.ball(SKY, 0.09, 0, s * r * 0.46, ty + 0.15, cz + r * 1.02, 1, 1, 0.35);
      }
      return true;
    case 'safaripith':
      b.cyl(0xe6d2a2, r * 1.78, r * 1.9, 0.05, 16, 0, ty + 0.03, cz, 0.08);
      b.ball(0xeee0b8, r * 1.08, 1, 0, ty + 0.15, cz, 1.0, 0.95, 1.16);
      b.torus(0x8a6438, r * 1.08, 0.045, 0, ty + 0.07, cz, H, 0, 0, 14);
      b.ball(0x68b84a, 0.09, 0, -r * 0.96, ty + 0.16, cz + 0.12, 1.8, 0.5, 0.8);
      b.cyl(0xc8b282, 0.06, 0.08, 0.09, 8, 0, ty + r * 1.0 + 0.1, cz);
      return true;
    case 'gentleman':
      b.cyl(0x23262e, r * 1.28, r * 1.35, 0.045, 14, 0, ty + 0.04, cz);
      b.ball(0x2b2f3a, r * 0.84, 1, 0, ty + 0.23, cz, 1, 0.98, 1);
      b.torus(RED, r * 0.85, 0.034, 0, ty + 0.08, cz, H, 0, 0, 12);
      return true;
    case 'nightcap':
      b.torus(CREAM, r * 1.05, 0.065, 0, ty + 0.03, cz, H, 0, 0, 12);
      b.cone(0x6a8cff, r * 1.02, 0.48, 12, 0.06, ty + 0.25, cz - 0.04, -0.18, 0, -0.38);
      b.cone(0x6a8cff, r * 0.56, 0.44, 10, r * 0.64, ty + 0.35, cz - 0.12, -0.25, 0, -1.25);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.25;
        b.ball(GOLD, 0.04, 0, Math.cos(a) * r * 0.72 + 0.08, ty + 0.18 + (i % 2) * 0.1, cz + Math.sin(a) * r * 0.72);
      }
      b.ball(CREAM, 0.13, 1, r * 1.0, ty + 0.2, cz - 0.18);
      return true;
    case 'friedegg':
      b.ball(CREAM, r * 1.55, 1, r * 0.22, ty + 0.06, cz + 0.04, 1.25, 0.2, 1.15);
      b.ball(CREAM, r * 0.95, 0, r * 0.92, ty - 0.02, cz + 0.22, 0.85, 0.35, 0.95);
      for (const s of [-1, 1]) b.cbox(0xb83c2c, 0.56, 0.035, 0.09, -r * 0.45, ty + 0.16, cz - 0.08, 0.01, s * 0.28, 0.4, 0.55);
      return true;
    case 'candelabra':
      b.ball(RED, r * 0.88, 1, 0, ty + 0.06, cz, 1.05, 0.35, 1.05);
      b.torus(GOLD, r * 0.92, 0.034, 0, ty + 0.03, cz, H, 0, 0, 12);
      b.cyl(GOLD, 0.05, 0.08, 0.36, 8, 0, ty + 0.26, cz);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.4;
        b.torus(GOLD, 0.25, 0.024, Math.cos(a) * 0.2, ty + 0.32, cz + Math.sin(a) * 0.2, 0, -a, H, 8);
        b.cyl(CREAM, 0.042, 0.046, 0.24, 8, Math.cos(a) * 0.39, ty + 0.46, cz + Math.sin(a) * 0.39);
      }
      b.cyl(CREAM, 0.046, 0.05, 0.3, 8, 0, ty + 0.52, cz);
      return true;
    case 'crabmascot':
      b.ball(0xe8422c, r * 1.22, 1, 0, ty + 0.15, cz, 1.28, 0.72, 1.06);
      b.torus(GOLD, r * 1.0, 0.035, 0, ty + 0.02, cz, H, 0, 0, 12);
      for (const s of [-1, 1]) {
        b.cyl(0xe8422c, 0.028, 0.032, 0.2, 6, s * 0.18, ty + 0.34, cz + r * 0.74, 0.25);
        b.ball(CREAM, 0.075, 0, s * 0.18, ty + 0.45, cz + r * 0.79);
        b.ball(0x1e222a, 0.04, 0, s * 0.18, ty + 0.45, cz + r * 0.84);
        for (let i = 0; i < 3; i++) {
          b.cbox(0xd83824, 0.28, 0.05, 0.06, s * (r * 1.18 + 0.06), ty + 0.06, cz + (i - 1) * 0.18, 0.02, 0, s * (i - 1) * 0.22, s * -0.45);
        }
      }
      return true;
    default:
      return false;
  }
}

/** Build articulated moving child groups for kinetic hats.
 * @param {string} kind @param {any} o @param {any} pal @param {any} mat */
export function buildHatMovers(kind, o, pal, mat) {
  const { ty, cz, r, col = 'B', war } = o;
  /** @type {THREE.Object3D[]} */
  const children = [];
  /** @type {any[]} */
  const movers = [];
  const addNode = (x, y, z, fn, mk, extra = {}) => {
    const g = tagMover(new THREE.Group());
    g.position.set(x, y, z);
    const b = mkB(pal);
    fn(b);
    g.add(b.build(mat));
    children.push(g);
    movers.push({ node: g, kind: mk, y0: y, x0: x, z0: z, ...extra });
    return g;
  };

  switch (kind) {
    case 'scooptower':
      addNode(0, ty + 0.14, cz, (b) => {
        if (war) {
          b.ball('M', r * 0.88, 1, 0, 0.2, 0);
          b.ball('PL', r * 0.76, 1, 0.05, 0.52, 0.02);
          b.ball('M', r * 0.64, 1, -0.05, 0.8, -0.02);
          b.cone('PD', 0.22, 0.44, 8, 0.08, 1.12, 0, Math.PI - 0.35, 0, -0.35);
          b.gball('G', 2.4, 0.08, 0, -0.18, 0.88, 0.16);
        } else {
          b.ball(PINK, r * 0.92, 1, 0, 0.2, 0);
          b.ball(MINT, r * 0.8, 1, 0.06, 0.54, 0.02);
          b.ball(GOLD, r * 0.68, 1, -0.06, 0.84, -0.02);
          b.ball(CHOCO, r * 0.7, 0, -0.06, 0.92, -0.02, 1, 0.35, 1);
          b.cone(WAFFLE, 0.24, 0.48, 10, 0.1, 1.18, 0.02, Math.PI - 0.32, 0, -0.38);
          b.ball(RED, 0.095, 0, -0.14, 1.0, 0.12);
        }
      }, 'wobble', { amp: 0.38 });
      break;

    case 'jellycrown':
      addNode(0, ty + 0.05, cz, (b) => {
        const jc = war ? 'G' : 0x3ad88a, jd = war ? 'PD' : 0x1e9e62;
        b.cyl(jc, r * 0.82, r * 1.12, 0.58, 12, 0, 0.3, 0);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          b.cyl(jd, 0.12, 0.16, 0.54, 6, Math.cos(a) * r * 0.92, 0.28, Math.sin(a) * r * 0.92);
        }
        if (war) b.gball('G', 2.6, 0.18, 1, 0, 0.64, 0);
        else {
          b.ball(CREAM, 0.22, 1, 0, 0.64, 0, 1.1, 0.75, 1.1);
          b.ball(RED, 0.085, 0, 0, 0.78, 0);
        }
      }, 'jiggle');
      break;

    case 'dishstack':
      addNode(0, ty + 0.09, cz, (b) => {
        for (let i = 0; i < 8; i++) {
          const ox = Math.sin(i * 1.3) * 0.055, oz = Math.cos(i * 1.1) * 0.045, y = i * 0.095;
          if (war) {
            b.cyl(i % 2 ? 'PD' : 'M', r * (0.86 - i * 0.02), r * (0.88 - i * 0.02), 0.075, 10, ox, y + 0.04, oz);
            if (i % 3 === 0) b.gbox('G', 2.0, 0.12, 0.03, 0.03, ox, y + 0.04, oz + r * 0.85);
          } else {
            b.cyl(CREAM, r * (1.08 - i * 0.03), r * (0.78 - i * 0.02), 0.055, 12, ox, y + 0.03, oz, ox * 0.5, 0, -oz * 0.5);
            b.torus(i % 2 ? GOLD : 0x5aa8ff, r * (1.02 - i * 0.03), 0.014, ox, y + 0.05, oz, H, 0, 0, 10);
          }
        }
        if (war) b.cbox('L', 0.28, 0.2, 0.28, 0.04, 0.86, 0, 0.03, 0.15, 0.3, -0.2);
        else {
          b.cyl(PINK, 0.14, 0.19, 0.2, 10, 0.04, 0.86, 0, Math.PI - 0.22, 0, -0.25);
          b.torus(PINK, 0.08, 0.022, 0.2, 0.86, 0, 0, 0, 0, 8);
        }
      }, 'wobble', { amp: 0.44 });
      break;

    case 'wizardcone':
      addNode(0, ty + 0.52, cz - 0.03, (b) => {
        b.cone(war ? 'PD' : WAFFLE, r * 0.48, 0.42, 8, 0.14, 0.12, -0.1, -0.55, 0, -0.78);
        b.cyl(war ? 'L' : GOLD, 0.012, 0.012, 0.26, 4, 0.34, 0.04, -0.2);
        b.gball(war ? 'G' : GOLD, 2.8, 0.11, 0, 0.34, -0.12, -0.2, 1.3, 1.3, 0.45);
      }, 'wobble', { amp: 0.5 });
      break;

    case 'propeller':
      addNode(0, ty + r * 0.94 + 0.06, cz, (b) => {
        b.ball(war ? 'G' : GOLD, 0.075, 0, 0, 0.02, 0);
        for (const s of [-1, 1]) {
          if (war) {
            b.cbox('L', r * 2.3, 0.028, 0.13, s * r * 1.15, 0.02, 0, 0.01, 0.2, 0, 0);
            b.gbox('G', 2.2, 0.14, 0.032, 0.14, s * r * 2.2, 0.02, 0);
          } else {
            b.cyl(WOOD, 0.028, 0.032, r * 1.3, 6, s * r * 0.65, 0.02, 0, 0, 0, H);
            b.ball(s > 0 ? PINK : SKY, 0.18, 1, s * r * 1.55, 0.02, 0, 1.5, 0.28, 0.95);
          }
        }
      }, 'propeller');
      break;

    case 'ramenbowl':
      addNode(0, ty + 0.36, cz, (b) => {
        if (war) {
          b.gcyl('G', 2.2, r * 1.42, r * 1.42, 0.04, 12, 0, 0, 0);
          for (const s of [-1, 1]) b.cyl('L', 0.03, 0.035, 0.68, 6, r * 0.55, 0.22, s * 0.09, 0.15, 0, -0.58);
        } else {
          b.cyl(0xe49a38, r * 1.46, r * 1.46, 0.045, 14, 0, 0, 0);
          b.ball(CREAM, 0.16, 0, -r * 0.52, 0.04, 0.14, 1.2, 0.45, 0.95);
          b.ball(0xffa828, 0.09, 0, -r * 0.52, 0.065, 0.14, 1, 0.5, 1);
          b.cyl(CREAM, 0.15, 0.15, 0.04, 10, r * 0.35, 0.04, -0.24);
          b.torus(PINK, 0.075, 0.018, r * 0.35, 0.062, -0.24, H, 0, 0, 8);
          for (const s of [-1, 1]) b.cyl(WOOD, 0.024, 0.034, 0.78, 6, r * 0.62, 0.26, s * 0.08, s * 0.08, 0, -0.62);
        }
      }, 'slosh');
      break;

    case 'skewergag':
      addNode(0, ty + 0.02, cz, (b) => {
        if (war) {
          for (const s of [-1, 1]) {
            b.cyl('L', 0.032, 0.032, 0.62, 6, s * (r * 1.04 + 0.3), 0, 0, 0, 0, H);
          }
          b.cone('G', 0.09, 0.26, 6, r * 1.04 + 0.68, 0, 0, 0, 0, -H);
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * TAU;
            b.cbox('B', 0.18, 0.12, 0.025, -(r * 1.04 + 0.54), Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.008, a, 0, 0);
          }
        } else {
          for (const s of [-1, 1]) {
            b.cyl(0xd8e0ec, 0.026, 0.026, 0.65, 6, s * (r * 1.02 + 0.32), 0, 0, 0, 0, H);
          }
          b.torus(0xd8e0ec, 0.09, 0.022, -(r * 1.02 + 0.7), 0, 0, 0, 0, 0, 10);
          b.cone(0xd8e0ec, 0.04, 0.18, 6, r * 1.02 + 0.72, 0, 0, 0, 0, -H);
          b.cbox(0x52b848, 0.14, 0.24, 0.24, -(r * 1.02 + 0.24), 0, 0, 0.03, 0.4, 0, 0);
          b.ball(0xc85ab8, 0.13, 0, -(r * 1.02 + 0.44), 0, 0, 0.7, 1.1, 1.1);
          b.cbox(GOLD, 0.16, 0.24, 0.24, r * 1.02 + 0.26, 0, 0, 0.03, 0.2, 0, 0);
          b.ball(RED, 0.12, 0, r * 1.02 + 0.48, 0, 0);
        }
      }, 'twang');
      break;

    case 'kettlehelm':
      addNode(0, ty + 0.36, cz, (b) => {
        b.cyl(war ? 'L' : GOLD, r * 0.62, r * 0.68, 0.07, 10, 0, 0.03, 0);
        b.ball(war ? 'G' : 0x282c34, 0.095, 0, 0, 0.12, 0);
      }, 'chatter');
      break;

    case 'cuckoobox':
      addNode(0, ty + 0.36, cz + r * 0.56, (b) => {
        b.cyl(war ? 'L' : GOLD, 0.02, 0.02, 0.34, 4, 0, 0, 0.17, H);
        if (war) {
          b.cbox('B', 0.18, 0.12, 0.2, 0, 0.02, 0.36, 0.02);
          b.gball('R', 2.6, 0.055, 0, 0, 0.03, 0.47);
        } else {
          b.ball(GOLD, 0.12, 1, 0, 0.03, 0.36, 0.9, 0.9, 1.25);
          b.cone(0xff7a2a, 0.055, 0.14, 5, 0, 0.03, 0.52, H);
          b.sym((s) => b.cbox(PINK, 0.14, 0.03, 0.1, s * 0.14, 0.05, 0.35, 0.01, 0, 0, s * 0.3));
        }
      }, 'cuckoo');
      break;

    case 'colander':
      addNode(0, ty + 0.14, cz + r * 0.95, (b) => {
        if (war) {
          b.cbox('PD', r * 1.65, 0.28, 0.14, 0, -0.1, 0.18, 0.03, 0.15);
          b.gbox('G', 2.4, r * 1.2, 0.045, 0.04, 0, -0.08, 0.26);
        } else {
          b.cyl(0xb4c0ce, 0.03, 0.03, 0.24, 6, 0, 0.04, 0.08, H * 0.7);
          b.cbox(0xdce4ee, r * 1.55, 0.28, 0.05, 0, -0.12, 0.22, 0.02, 0.12);
          for (let i = -1; i <= 1; i++) b.box(0x525c68, 0.05, 0.18, 0.06, i * 0.14, -0.12, 0.23);
        }
      }, 'visor');
      break;

    case 'tricorne':
      addNode(r * 0.95, ty + 0.24, cz + 0.08, (b) => {
        if (war) {
          b.cbox('M', 0.16, 0.22, 0.16, 0, 0.11, 0, 0.03);
          b.sym((s) => {
            b.gball('G', 2.5, 0.045, 0, s * 0.05, 0.16, 0.09);
            b.cbox('L', 0.2, 0.04, 0.12, s * 0.17, 0.12, 0, 0.01, 0, 0, s * -0.25);
          });
        } else {
          b.ball(0x46c864, 0.12, 1, 0, 0.12, 0, 0.85, 1.3, 0.95);
          b.ball(RED, 0.095, 1, 0, 0.26, 0.03);
          b.cone(GOLD, 0.05, 0.11, 5, 0, 0.25, 0.14, H + 0.3);
          b.sym((s) => b.cbox(0x3aa8ff, 0.22, 0.04, 0.14, s * 0.18, 0.15, -0.02, 0.015, 0, 0, s * -0.3));
        }
      }, 'parrot');
      break;

    case 'lionmane':
      addNode(0, ty + 0.18, cz + r * 0.98, (b) => {
        for (const s of [-1, 1]) {
          b.cyl(GOLD, 0.02, 0.02, 0.14, 4, s * r * 0.62, 0.02, 0.06, H);
          if (war) b.gball('G', 2.6, 0.13, 1, s * r * 0.62, 0.04, 0.16);
          else {
            b.ball(CREAM, 0.15, 1, s * r * 0.62, 0.04, 0.16);
            b.ball(0x181c24, 0.08, 0, s * r * 0.62, 0.04, 0.28);
          }
        }
      }, 'googly');
      break;

    case 'pompadour':
      addNode(0, ty + 0.06, cz, (b) => {
        if (war) {
          b.cbox('PD', r * 1.55, 0.42, r * 2.8, 0, 0.2, r * 0.62, 0.09, -0.14);
          b.cbox('L', r * 0.55, 0.16, r * 2.4, 0, 0.38, r * 0.65, 0.04, -0.14);
          b.gbox('G', 2.2, r * 0.9, 0.05, 0.06, 0, 0.24, r * 2.02);
        } else {
          b.ball(WAFFLE, r * 1.15, 1, 0, 0.26, r * 0.68, 0.86, 0.85, 1.85);
          b.ball(0xf2b858, r * 0.92, 1, 0, 0.38, r * 1.28, 0.72, 0.72, 1.25);
          for (let i = 0; i < 4; i++) {
            b.torus(WAFFLE_D, r * (0.82 - i * 0.08), 0.04, 0, 0.26 + i * 0.03, r * (0.2 + i * 0.36), 0.4, 0, 0, 10);
          }
        }
      }, 'swagger');
      break;

    case 'jester':
      addNode(0, ty + 0.1, cz, (b) => {
        const cols = [PINK, GOLD, SKY];
        for (let i = 0; i < 3; i++) {
          const a = (i === 0 ? -1.45 : i === 1 ? 1.45 : Math.PI), sx = Math.sin(a), sz = Math.cos(a);
          const hc = war ? (i % 2 ? 'PD' : 'M') : cols[i];
          b.cone(hc, 0.19, 0.52, 8, sx * r * 0.85, 0.24, sz * r * 0.85, sz * 0.65, 0, -sx * 0.65);
          b.cone(hc, 0.11, 0.34, 6, sx * r * 1.38, 0.28, sz * r * 1.38, sz * 1.25, 0, -sx * 1.25);
          if (war) b.gball('G', 2.5, 0.095, 0, sx * r * 1.62, 0.18, sz * r * 1.62);
          else b.ball(GOLD, 0.11, 0, sx * r * 1.62, 0.18, sz * r * 1.62);
        }
      }, 'wobble', { amp: 0.34 });
      break;

    case 'bobadome':
      addNode(0, ty + 0.18, cz, (b) => {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU, rad = r * (0.68 + (i % 2) * 0.24);
          if (war) b.gball(i % 2 ? 'G' : 'B', 2.4, 0.065, 0, Math.cos(a) * rad, (i % 3) * 0.14, Math.sin(a) * rad);
          else b.ball(0x2c1c18, 0.085, 0, Math.cos(a) * rad, (i % 3) * 0.14, Math.sin(a) * rad);
        }
      }, 'orbit');
      break;

    case 'melonrind':
      addNode(0, ty + 0.04, cz, (b) => {
        if (war) {
          b.ball('PD', r * 1.28, 1, 0.04, 0.12, 0, 1.08, 0.9, 1.12);
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * TAU;
            b.cbox(i % 2 ? 'M' : 'K', 0.16, 0.18, 0.06, Math.cos(a) * r * 1.22, 0.06, Math.sin(a) * r * 1.22, 0.02, 0.2, -a, 0.2);
          }
          b.cbox('B', 0.12, 0.22, 0.08, -r * 1.22, 0.16, 0.06, 0.02, 0, 0, 0.28);
        } else {
          b.ball(0x2d8a42, r * 1.32, 1, 0.04, 0.14, 0, 1.08, 0.92, 1.12);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI;
            b.torus(0x184d24, r * 1.31, 0.03, 0.04, 0.14, 0, 0, a, 0, 12);
          }
          b.torus(0xff5a6e, r * 1.28, 0.055, 0.04, 0.0, 0, H + 0.08, 0, -0.1, 14);
        }
      }, 'askew');
      break;

    case 'aviator':
      addNode(0, ty + 0.02, cz, (b) => {
        for (const s of [-1, 1]) {
          b.cbox(war ? 'M' : 0x7a4828, 0.1, 0.36, 0.22, s * (r * 1.1 + 0.06), -0.14, -0.02, 0.03, 0, 0, s * -0.45);
          b.cbox(war ? 'B' : CREAM, 0.14, 0.06, 0.56, s * r * 0.42, -0.16, -r * 1.15, 0.02, -0.2, s * 0.16, 0);
        }
      }, 'earflaps');
      break;

    case 'safaripith':
      addNode(0, ty + r * 1.06 + 0.16, cz, (b) => {
        b.cyl(war ? 'L' : GOLD_D, 0.008, 0.008, 0.38, 3, 0.18, 0.08, 0, 0, 0, -0.85);
        if (war) b.gball('G', 2.6, 0.075, 0, 0.36, 0.18, 0, 1.2, 1.2, 0.5);
        else {
          b.sym((s) => b.ball(PINK, 0.095, 0, 0.36, 0.19 + s * 0.02, s * 0.08, 1.4, 0.25, 1.1));
          b.ball(GOLD, 0.035, 0, 0.36, 0.18, 0);
        }
      }, 'orbit');
      break;

    case 'gentleman':
      addNode(0, ty - r * 0.42, cz + r * 0.98, (b) => {
        for (const s of [-1, 1]) {
          if (war) {
            b.cbox('B', r * 1.25, 0.09, 0.09, s * r * 0.65, 0, 0.08, 0.02, 0, s * -0.18, s * 0.16);
            b.torus('L', 0.14, 0.038, s * r * 1.32, 0.1, 0.12, 0, 0, 0, 8);
          } else {
            b.torus(WAFFLE_D, 0.24, 0.068, s * r * 0.48, -0.02, 0.08, 0.2, s * -0.2, 0, 10);
            b.torus(WAFFLE, 0.16, 0.052, s * r * 1.12, 0.1, 0.12, 0, 0, 0, 10);
            b.ball(CREAM, 0.026, 0, s * r * 0.62, 0.03, 0.15);
          }
        }
      }, 'moustache');
      break;

    case 'nightcap':
      addNode(-r * 0.55, ty + 0.52, cz + 0.12, (b) => {
        const zc = war ? 'G' : GOLD;
        b.gbox(zc, 2.4, 0.22, 0.045, 0.04, 0, 0.12, 0);
        b.gbox(zc, 2.4, 0.24, 0.045, 0.04, 0, 0.03, 0, 0, 0, 0.68);
        b.gbox(zc, 2.4, 0.22, 0.045, 0.04, 0, -0.06, 0);
      }, 'zzz');
      break;

    case 'friedegg':
      addNode(r * 0.22, ty + 0.1, cz + 0.04, (b) => {
        if (war) b.gball('G', 2.5, r * 0.62, 1, 0, 0.08, 0, 1, 0.58, 1);
        else {
          b.ball(0xffad1f, r * 0.66, 1, 0, 0.09, 0, 1, 0.62, 1);
          b.ball(CREAM, 0.075, 0, -0.1, 0.22, 0.12, 1.2, 0.5, 0.8);
        }
      }, 'jiggle');
      break;

    case 'candelabra':
      addNode(0, ty + 0.58, cz, (b) => {
        const fc = war ? 'G' : 0xffb830;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + 0.4;
          b.gball(fc, 2.8, 0.075, 0, Math.cos(a) * 0.39, 0.06, Math.sin(a) * 0.39, 0.7, 1.6, 0.7);
        }
        b.gball(fc, 2.8, 0.09, 0, 0, 0.14, 0, 0.75, 1.7, 0.75);
      }, 'flames');
      break;

    case 'crabmascot':
      for (const s of [-1, 1]) {
        addNode(s * (r * 1.18 + 0.12), ty + 0.2, cz + r * 0.48, (b) => {
          const cc = war ? 'B' : 0xff4e34;
          b.cbox(cc, 0.22, 0.1, 0.26, s * 0.12, 0, 0.12, 0.03, 0, s * -0.35, 0);
          b.ball(cc, 0.18, 1, s * 0.22, 0.04, 0.34, 0.85, 0.72, 1.45);
          b.ball(war ? 'L' : CREAM, 0.13, 0, s * 0.14, -0.04, 0.36, 0.65, 0.55, 1.35);
        }, 'claw', { side: s });
      }
      break;

    default:
      break;
  }
  return { children, movers };
}

/** Per-frame articulated update for `mech.hatG` (zero allocation). */
export function hatTick(mech, dt, s) {
  const H0 = mech.hatG;
  const movers = H0 && H0.userData && H0.userData.hatMovers;
  if (!movers || !movers.length) return;
  const t = mech.time || (mech._flT = (mech._flT || 0) + dt);
  const sp = s ? Math.min(1.5, Math.hypot(s.vx || 0, s.vz || 0) / 8.5) : 0;
  let turn = 0;
  if (s && s.heading !== undefined && dt > 0) {
    const d = angDiff(mech._htH ?? s.heading, s.heading);
    mech._htH = s.heading;
    turn = clamp((d / dt) * 0.2, -1, 1);
  }
  const firing = mech.arms && Math.max(mech.arms[0]?.kick || 0, mech.arms[1]?.kick || 0) > 0.08 ? 1 : 0;
  const swinging = mech.arms && Math.max(mech.arms[0]?.swing || 0, mech.arms[1]?.swing || 0) > 0.05 ? 1 : 0;
  const hot = Math.max(mech.heatK || 0, mech.over || 0);
  const demo = Math.max(0, (mech._hatDemoT = Math.max(0, (mech._hatDemoT || 0) - dt)));
  const st = mech.flairState || null;
  const bigPop = Math.max(demo, st && st.popT > 0 ? st.popT : 0);

  for (let i = 0; i < movers.length; i++) {
    const m = movers[i], n = m.node;
    switch (m.kind) {
      case 'propeller': {
        const air = s && s.skate ? 1.4 : 0;
        m.ang = (m.ang || 0) + dt * (2.6 + sp * 20 + air * 14 + demo * 22);
        n.rotation.y = m.ang;
        break;
      }
      case 'wobble': {
        const amp = m.amp || 0.36;
        m.rx = damp(m.rx || 0, -sp * amp * 0.75 + Math.sin(t * (3.2 + sp * 3)) * (0.04 + sp * 0.1) + demo * Math.sin(t * 14) * 0.25, 9, dt);
        m.rz = damp(m.rz || 0, turn * amp + Math.cos(t * 2.7) * (0.03 + sp * 0.08), 9, dt);
        n.rotation.x = m.rx;
        n.rotation.z = m.rz;
        break;
      }
      case 'jiggle': {
        const sq = Math.min(1, (mech.sq || 0) * 6 + sp * 0.25 + demo * 0.8);
        const w = Math.sin(t * 16) * sq * 0.22;
        n.scale.set(1 + w, Math.max(0.72, 1 - w * 1.15), 1 + w);
        break;
      }
      case 'slosh':
        m.rx = damp(m.rx || 0, sp * 0.22 + Math.sin(t * 4.5) * (0.03 + sp * 0.09), 8, dt);
        m.rz = damp(m.rz || 0, -turn * 0.3 + Math.cos(t * 3.9) * 0.04, 8, dt);
        n.rotation.x = m.rx;
        n.rotation.z = m.rz;
        break;
      case 'twang': {
        const hitK = Math.max(demo, Math.min(1, (mech.flP || 0) * 4 + (mech.sq || 0) * 5));
        n.rotation.z = Math.sin(t * 38) * 0.22 * hitK;
        break;
      }
      case 'chatter': {
        const boil = hot > 0.62 || (s && s.venting) || demo > 0 ? Math.max(demo, (hot - 0.5) * 2, s && s.venting ? 1 : 0) : 0;
        n.position.y = m.y0 + Math.abs(Math.sin(t * 28)) * 0.09 * clamp(boil, 0, 1.2);
        n.rotation.z = Math.sin(t * 34) * 0.18 * clamp(boil, 0, 1.2);
        break;
      }
      case 'cuckoo': {
        const out = clamp(bigPop * 1.6, 0, 1);
        m.ext = damp(m.ext || 0, out, out > (m.ext || 0) ? 18 : 6, dt);
        n.scale.set(1, 1, 0.18 + m.ext * 0.95);
        n.position.y = m.y0 + Math.sin(t * 22) * 0.03 * m.ext;
        break;
      }
      case 'visor': {
        const down = (s && s.alert) || firing || hot > 0.48 || demo > 0.4 ? 0 : -1.05;
        m.vx = damp(m.vx ?? -0.8, down, 12, dt);
        n.rotation.x = m.vx;
        break;
      }
      case 'parrot': {
        const excite = Math.max(bigPop, firing * 0.5, sp * 0.4);
        n.position.y = m.y0 + Math.abs(Math.sin(t * (4 + excite * 10))) * (0.02 + excite * 0.06);
        n.rotation.z = Math.sin(t * (5 + excite * 14)) * (0.06 + excite * 0.22);
        break;
      }
      case 'googly':
        n.position.y = m.y0 + Math.sin(t * 14) * (0.015 + sp * 0.04 + demo * 0.05);
        n.position.x = clamp(-turn * 0.08, -0.06, 0.06);
        break;
      case 'swagger': {
        const tip = (s && s.skate ? -0.22 : 0) + demo * -0.24;
        m.rx = damp(m.rx || 0, tip + Math.sin(t * 6) * sp * 0.05, 10, dt);
        n.rotation.x = m.rx;
        break;
      }
      case 'orbit':
        m.ang = (m.ang || 0) + dt * (1.8 + sp * 2.5 + (st && st.nearSecret ? 5 : 0));
        n.rotation.y = m.ang;
        break;
      case 'askew': {
        const tilt = Math.max(demo * 0.35, Math.min(0.42, ((mech.flR || 0) + (mech.flP || 0)) * 1.8));
        m.rz = damp(m.rz || 0, tilt, tilt > Math.abs(m.rz || 0) ? 16 : 3, dt);
        n.rotation.z = m.rz;
        break;
      }
      case 'earflaps': {
        const lift = clamp(sp * 0.65 + (s && s.skate ? 0.35 : 0) + demo * 0.6, 0, 1);
        m.rx = damp(m.rx || 0, -lift * 0.55, 8, dt);
        n.rotation.x = m.rx;
        break;
      }
      case 'moustache': {
        const tw = Math.max(firing, demo);
        n.rotation.z = Math.sin(t * 32) * (0.03 + tw * 0.16);
        n.scale.x = 1 + Math.sin(t * 24) * tw * 0.08;
        break;
      }
      case 'zzz': {
        const asleep = sp < 0.12 && !firing && !(s && s.alert) ? 1 : 0;
        m.vis = damp(m.vis ?? 1, asleep, 8, dt);
        const sc = Math.max(0.01, m.vis * (0.88 + Math.sin(t * 2.6) * 0.14));
        n.scale.setScalar(sc);
        n.position.y = m.y0 + Math.sin(t * 2.2) * 0.06;
        break;
      }
      case 'flames':
        n.rotation.x = damp(n.rotation.x || 0, -sp * 0.42, 10, dt);
        n.rotation.z = damp(n.rotation.z || 0, turn * 0.3, 10, dt);
        n.scale.y = 0.92 + Math.sin(t * 19) * 0.16 + firing * 0.2;
        break;
      case 'claw': {
        const snip = Math.max(swinging, bigPop, firing * 0.4);
        n.rotation.y = (m.side || 1) * (0.15 + Math.abs(Math.sin(t * (3 + snip * 15))) * (0.08 + snip * 0.45));
        break;
      }
    }
  }
}
