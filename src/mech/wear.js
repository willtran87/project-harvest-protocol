// @ts-check
// Headwear & neckwear geometry (`hat` slot and Market villagers/sleepers).
// Drawn directly into the passed Builder so static hats merge cleanly into the head/villager mesh with zero extra draw calls;
// kinetic hats attach optional `hatMover` child groups via `buildHatGroup`.
// Every style has a distinct silhouette in both Market (`!war`) and War (`war`) layers.
// o = { ty: top of skull, cz: skull centre z, r: skull radius, ny: neck height, nz?: neck z, nr: neck radius, col, alt, war }
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { wearExoticOn, buildHatMovers, hatTick } from './wear-exotic.js';
export { hatTick };

const H = Math.PI / 2, TAU = Math.PI * 2;
const CREAM = 0xfff6e8, STRAW = 0xe8c878, STRAW_D = 0xc8a050, GOLD = 0xffd84a, GOLD_D = 0xd89a28;

function scarf(b, o, long) {
  const { ny, nr, col, alt } = o, nz = o.nz ?? o.cz, t = Math.max(0.055, nr * 0.2);
  b.torus(col, nr, t, 0, ny, nz, H, 0, 0, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    b.ball(alt, t * 0.8, 0, Math.cos(a) * nr, ny + 0.012, nz + Math.sin(a) * nr, 1.5, 1.04, 1.5);
  }
  b.ball(col, t * 1.5, 0, nr * 0.62, ny - 0.01, nz + nr * 0.8, 1, 0.9, 0.9);
  const L = long ? 0.62 : 0.3;
  b.flex(0.5, true);
  b.rbox(col, t * 2.2, L, t * 0.9, nr * 0.62, ny - L / 2 - 0.03, nz + nr * 0.86, 0.03, 0.12, 0, -0.1);
  b.rbox(alt, t * 2.3, 0.07, t * 0.95, nr * 0.63 + 0.02, ny - L * 0.55, nz + nr * 0.88, 0.02, 0.12, 0, -0.1);
  b.rbox(alt, t * 2.3, 0.07, t * 0.95, nr * 0.66 + 0.04, ny - L * 0.9, nz + nr * 0.9, 0.02, 0.12, 0, -0.1);
  if (long) {
    b.rbox(col, t * 2.0, L * 0.7, t * 0.9, nr * 0.2, ny - L * 0.35 - 0.03, nz - nr * 0.95, 0.03, -0.25, 0, 0.12);
    b.rbox(alt, t * 2.1, 0.07, t * 0.95, nr * 0.16, ny - L * 0.62, nz - nr * 1.02, 0.02, -0.25, 0, 0.12);
  }
  b.flex(0);
}

function kerchief(b, o) {
  const { ny, nr, col, alt } = o, nz = o.nz ?? o.cz, t = Math.max(0.045, nr * 0.16);
  b.torus(col, nr, t, 0, ny, nz, H, 0, 0, 12);
  b.cone(col, nr * 0.6, nr * 0.75, 3, 0, ny - nr * 0.34, nz + nr * 0.92, Math.PI + 0.2, 0, 0);
  b.ball(alt, t * 1.1, 0, 0, ny, nz + nr + t * 0.4);
}

function warWrap(b, o, long) {
  const nz = o.nz ?? o.cz, nr = o.nr, ny = o.ny, t = Math.max(0.06, nr * 0.22);
  b.torus('K', nr, t, 0, ny, nz, H, 0, 0, 10);
  b.cbox('M', nr * 1.25, 0.18, 0.06, 0, ny - 0.09, nz + nr * 0.92, 0.02, 0.15);
  if (long) {
    b.flex(0.5, true);
    for (const s of [-1, 1]) {
      b.cbox(s > 0 ? 'PD' : 'M', t * 2.1, 0.54, 0.045, s * nr * 0.34, ny - 0.28, nz - nr * 0.92, 0.015, -0.24, 0, s * 0.1);
      b.box('B', t * 2.15, 0.055, 0.05, s * nr * 0.37, ny - 0.46, nz - nr * 0.98, -0.24, 0, s * 0.1);
    }
    b.flex(0);
  }
}

export function wearOn(b, kind, o) {
  if (wearExoticOn(b, kind, o)) return;
  const { ty, cz, r, col, alt = CREAM, war } = o, nz = o.nz ?? cz;
  if (war) {
    switch (kind) {
      case 'straw':
        b.cyl('PD', r * 1.85, r * 1.95, 0.04, 12, 0, ty + 0.03, cz, 0.05);
        b.torus('K', r * 1.9, 0.024, 0, ty + 0.03, cz, H + 0.05, 0, 0, 12);
        b.cyl('M', r * 0.9, r * 1.02, 0.2, 10, 0, ty + 0.13, cz);
        b.box('B', r * 1.2, 0.05, 0.05, 0, ty + 0.09, cz + r * 0.96);
        for (const s of [-1, 1]) {
          b.cyl('L', 0.016, 0.02, 0.28, 4, s * r * 1.35, ty + 0.18, cz - 0.06);
          b.gball('G', 2.2, 0.03, 0, s * r * 1.35, ty + 0.33, cz - 0.06);
        }
        return;
      case 'beret':
        b.torus('K', r * 0.94, 0.04, 0, ty + 0.03, cz, H, 0, 0, 10);
        b.cbox('PD', r * 2.15, 0.16, r * 1.95, r * 0.18, ty + 0.11, cz, 0.06, 0, 0, -0.22);
        b.gbox('G', 2.2, 0.09, 0.09, 0.03, -r * 0.32, ty + 0.12, cz + r * 0.92);
        warWrap(b, o, false);
        return;
      case 'bobble':
        b.ball('PD', r * 1.08, 1, 0, ty + 0.04, cz, 1.04, 0.88, 1.04);
        b.torus('M', r * 1.04, 0.065, 0, ty + 0.04, cz, H, 0, 0, 10);
        for (const s of [-1, 1]) b.cyl('K', 0.11, 0.11, 0.07, 8, s * r * 1.02, ty - 0.04, cz, 0, 0, H);
        b.cyl('L', 0.05, 0.06, 0.08, 6, 0, ty + r * 0.92, cz);
        b.gball('G', 2.4, 0.075, 0, 0, ty + r * 0.98 + 0.05, cz);
        warWrap(b, o, true);
        return;
      case 'chef':
        b.torus('K', r * 0.98, 0.038, 0, ty + 0.03, cz, H, 0, 0, 10);
        b.cyl('M', r * 0.94, r * 0.98, 0.38, 10, 0, ty + 0.22, cz);
        b.cyl('PD', r * 1.02, r * 0.96, 0.08, 10, 0, ty + 0.43, cz);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          b.box('L', 0.025, 0.28, 0.03, Math.cos(a) * r * 0.96, ty + 0.22, cz + Math.sin(a) * r * 0.96, 0, -a, 0);
        }
        b.gbox('G', 2.2, r * 0.65, 0.05, 0.03, 0, ty + 0.43, cz + r * 0.98);
        warWrap(b, o, false);
        return;
      case 'crown':
        b.cyl('K', r * 0.94, r * 0.96, 0.12, 10, 0, ty + 0.06, cz);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          b.cbox('L', 0.07, 0.22, 0.04, Math.cos(a) * r * 0.92, ty + 0.18, cz + Math.sin(a) * r * 0.92, 0.015, 0, -a, 0);
          b.gball('G', 2.4, 0.032, 0, Math.cos(a) * r * 0.95, ty + 0.29, cz + Math.sin(a) * r * 0.95);
        }
        return;
      case 'headphones':
        b.torus('M', r * 1.18, 0.048, 0, ty + 0.04, cz, 0, 0, 0, 12);
        for (const s of [-1, 1]) {
          b.cyl('PD', 0.17, 0.17, 0.12, 10, s * r * 1.22, ty + 0.02, cz, 0, 0, H);
          b.torus('G', 0.14, 0.02, s * r * 1.28, ty + 0.02, cz, 0, H, 0, 10);
          b.cone('L', 0.09, 0.22, 4, s * r * 0.68, ty + 0.24, cz, 0, 0, s * -0.25);
        }
        b.cyl('L', 0.014, 0.018, 0.34, 4, r * 1.24, ty + 0.26, cz - 0.05);
        b.gball('G', 2.4, 0.03, 0, r * 1.24, ty + 0.44, cz - 0.05);
        return;
      case 'viking':
        b.cyl('PD', r * 0.98, r * 1.04, 0.16, 10, 0, ty + 0.07, cz);
        b.box('L', 0.06, 0.2, r * 2.08, 0, ty + 0.1, cz);
        for (const s of [-1, 1]) {
          b.cyl('M', 0.09, 0.11, 0.14, 6, s * r * 1.02, ty + 0.1, cz, 0, 0, H);
          b.cone('L', 0.09, 0.38, 6, s * r * 1.28, ty + 0.28, cz + 0.04, 0.2, 0, s * -0.65);
        }
        return;
      case 'bandana':
        b.cyl('PD', r * 1.03, r * 1.05, 0.13, 12, 0, ty + 0.04, cz);
        b.box('B', r * 2.08, 0.04, r * 2.08, 0, ty + 0.04, cz);
        b.ball('PD', 0.09, 0, 0, ty + 0.03, cz - r * 1.04);
        b.flex(0.5, true);
        for (const s of [-1, 1]) b.cbox('B', 0.07, 0.3, 0.03, s * 0.09, ty - 0.12, cz - r * 1.12, 0.01, -0.35, 0, s * 0.28);
        b.flex(0);
        return;
      case 'halo':
        b.cbox('K', 0.1, 0.24, 0.08, 0, ty + 0.1, cz - r * 0.55, 0.02, 0.25);
        b.torus('L', r * 0.88, 0.035, 0, ty + 0.24, cz, H + 0.08, 0, 0, 14);
        b.gtube('G', 2.8, r * 0.88, 0.025, 12, 0, ty + 0.25, cz);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU;
          b.gball('G', 2.6, 0.038, 0, Math.cos(a) * r * 0.88, ty + 0.24, cz + Math.sin(a) * r * 0.88);
        }
        return;
      case 'loupe':
        b.torus('K', r * 1.03, 0.032, 0, ty + 0.02, cz, H, 0, 0, 12);
        b.cyl('L', 0.13, 0.14, 0.14, 10, r * 0.46, ty - 0.02, cz + r * 0.96, H);
        b.gball('G', 2.6, 0.1, 0, r * 0.46, ty - 0.02, cz + r * 1.03, 1, 1, 0.35);
        b.cyl('M', 0.02, 0.02, 0.22, 5, r * 0.78, ty + 0.06, cz + r * 0.72, 0, 0, -0.5);
        return;
      case 'sombrero':
        b.cyl('PD', r * 2.25, r * 2.35, 0.04, 14, 0, ty + 0.03, cz);
        b.cone('M', r * 0.92, 0.32, 10, 0, ty + 0.19, cz);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          b.gball('G', 2.2, 0.04, 0, Math.cos(a) * r * 2.22, ty + 0.01, cz + Math.sin(a) * r * 2.22);
        }
        return;
      case 'captain':
        b.cyl('K', r * 0.96, r * 0.98, 0.1, 10, 0, ty + 0.05, cz);
        b.cyl('PL', r * 1.22, r * 0.98, 0.14, 10, 0, ty + 0.16, cz, -0.08);
        b.cbox('K', r * 1.45, 0.035, r * 0.75, 0, ty + 0.01, cz + r * 0.95, 0.012, 0.16);
        b.gball('G', 2.4, 0.05, 0, 0, ty + 0.15, cz + r * 1.08);
        return;
      case 'laurels':
        b.torus(GOLD_D, r * 1.02, 0.03, 0, ty + 0.03, cz, H, 0, 0, 12);
        for (const s of [-1, 1]) {
          for (let i = 0; i < 5; i++) {
            const a = 0.35 + i * 0.36;
            b.cbox(GOLD, 0.04, 0.15, 0.08, s * Math.sin(a) * r * 1.05, ty + 0.06 + i * 0.035, cz + Math.cos(a) * r * 1.02, 0.015, 0.35, s * a, s * -0.2);
          }
        }
        b.gball('G', 2.5, 0.05, 0, 0, ty + 0.14, cz + r * 1.04);
        return;
      default:
        warWrap(b, o, true);
        return;
    }
  }

  switch (kind) {
    case 'straw':
      b.cyl(STRAW, r * 1.9, r * 2.0, 0.035, 14, 0, ty + 0.02, cz, 0.06);
      b.torus(STRAW_D, r * 1.95, 0.022, 0, ty + 0.02, cz, H + 0.06, 0, 0, 14);
      b.cyl(STRAW, r * 0.86, r * 1.0, 0.24, 12, 0, ty + 0.15, cz);
      b.ball(STRAW, r * 0.86, 1, 0, ty + 0.27, cz, 1, 0.28, 1);
      b.cyl(col, r * 1.02, r * 1.03, 0.07, 12, 0, ty + 0.08, cz);
      b.ball(alt, 0.05, 0, r * 0.7, ty + 0.1, cz + r * 0.76);
      for (let i = 0; i < 4; i++) b.torus(STRAW_D, r * (0.9 + i * 0.26), 0.008, 0, ty + 0.042 - i * 0.003, cz, H + 0.06, 0, 0, 12);
      break;
    case 'beret':
      b.ball(col, r * 1.25, 1, r * 0.16, ty + 0.1, cz - 0.02, 1.05, 0.34, 1);
      b.torus(alt, r * 0.9, 0.035, 0, ty + 0.03, cz, H, 0, 0, 12);
      b.cyl(col, 0.02, 0.02, 0.1, 4, r * 0.16, ty + 0.25, cz - 0.02);
      b.ball(col, 0.035, 0, r * 0.16, ty + 0.31, cz - 0.02);
      kerchief(b, o);
      break;
    case 'bobble':
      b.ball(col, r * 1.04, 1, 0, ty + 0.03, cz, 1, 0.92, 1);
      b.torus(alt, r * 1.02, 0.07, 0, ty + 0.04, cz, H, 0, 0, 12);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        b.box(col, 0.03, 0.12, 0.03, Math.cos(a) * r * 1.06, ty + 0.04, cz + Math.sin(a) * r * 1.06, 0, -a, 0);
      }
      b.torus(alt, r * 0.8, 0.025, 0, ty + 0.52 * r + 0.14, cz, H, 0, 0, 10);
      b.flex(0.4, true);
      b.ball(alt, 0.13, 1, 0, ty + r * 0.98 + 0.1, cz);
      b.flex(0);
      scarf(b, o, true);
      break;
    case 'chef':
      b.cyl(CREAM, r * 0.92, r * 0.96, 0.3, 12, 0, ty + 0.16, cz);
      b.torus(0xe8dcc8, r * 0.96, 0.03, 0, ty + 0.04, cz, H, 0, 0, 12);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        b.ball(CREAM, r * 0.52, 1, Math.cos(a) * r * 0.6, ty + 0.4, cz + Math.sin(a) * r * 0.6, 1, 0.8, 1);
      }
      b.ball(CREAM, r * 0.8, 1, 0, ty + 0.44, cz, 1, 0.7, 1);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        b.box(0xe8dcc8, 0.012, 0.24, 0.012, Math.cos(a) * r * 0.95, ty + 0.17, cz + Math.sin(a) * r * 0.95);
      }
      kerchief(b, { ...o, col: 0xe2573d });
      break;
    case 'crown':
      b.cyl(GOLD, r * 0.9, r * 0.9, 0.12, 10, 0, ty + 0.07, cz);
      b.torus(0xe8a83a, r * 0.9, 0.02, 0, ty + 0.02, cz, H, 0, 0, 10);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        b.cone(GOLD, 0.085, 0.2, 4, Math.cos(a) * r * 0.86, ty + 0.22, cz + Math.sin(a) * r * 0.86);
        b.ball(i % 2 ? col : alt, 0.035, 0, Math.cos(a) * r * 0.93, ty + 0.08, cz + Math.sin(a) * r * 0.93);
      }
      break;
    case 'headphones':
      b.torus(0xf48ab0, r * 1.16, 0.048, 0, ty + 0.02, cz, 0, 0, 0, 14);
      for (const s of [-1, 1]) {
        b.cyl(CREAM, 0.18, 0.18, 0.1, 12, s * r * 1.2, ty + 0.0, cz, 0, 0, H);
        b.torus(0xf48ab0, 0.16, 0.035, s * r * 1.16, ty + 0.0, cz, 0, H, 0, 12);
        b.ball(0xffb8d0, 0.075, 0, s * r * 1.26, ty + 0.0, cz, 0.35, 1, 1);
        b.cone(CREAM, 0.11, 0.22, 4, s * r * 0.66, ty + 0.22, cz, 0, 0, s * -0.24);
        b.cone(0xff8ab0, 0.065, 0.14, 4, s * r * 0.67, ty + 0.21, cz + 0.03, 0, 0, s * -0.24);
      }
      break;
    case 'viking':
      b.ball(0xd8923c, r * 1.02, 1, 0, ty + 0.06, cz, 1.02, 0.68, 1.02);
      b.torus(0xb6702c, r * 1.02, 0.045, 0, ty + 0.03, cz, H, 0, 0, 12);
      for (const s of [-1, 1]) {
        b.torus(0xf0b24a, 0.17, 0.072, s * r * 1.08, ty + 0.18, cz + 0.02, 0.2, 0, s * 0.6, 10);
        b.cone(0xe69c38, 0.075, 0.2, 6, s * r * 1.24, ty + 0.34, cz + 0.04, 0.2, 0, s * -0.45);
      }
      break;
    case 'bandana':
      b.ball(0xd8442f, r * 1.04, 1, 0, ty + 0.04, cz, 1.02, 0.55, 1.02);
      b.torus(CREAM, r * 1.04, 0.038, 0, ty + 0.03, cz, H, 0, 0, 12);
      b.ball(0xd8442f, 0.095, 0, 0, ty + 0.03, cz - r * 1.04);
      b.flex(0.5, true);
      for (const s of [-1, 1]) b.rbox(s > 0 ? 0xd8442f : CREAM, 0.08, 0.32, 0.035, s * 0.1, ty - 0.12, cz - r * 1.12, 0.015, -0.35, 0, s * 0.3);
      b.flex(0);
      break;
    case 'halo':
      b.cyl(GOLD_D, 0.02, 0.024, 0.22, 5, 0, ty + 0.11, cz - r * 0.45, 0.2);
      b.torus(0xe6ac62, r * 0.85, 0.095, 0, ty + 0.24, cz, H + 0.06, 0, 0, 14);
      b.torus(0xff8ab8, r * 0.85, 0.075, 0, ty + 0.27, cz, H + 0.06, 0, 0, 14);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        b.ball([0xffe066, 0x7ae8ff, CREAM, 0x8dff9a][i % 4], 0.028, 0, Math.cos(a) * r * 0.85, ty + 0.34, cz + Math.sin(a) * r * 0.85);
      }
      break;
    case 'loupe':
      b.torus(0x8a5228, r * 1.03, 0.03, 0, ty + 0.02, cz, H, 0, 0, 12);
      b.cyl(GOLD, 0.024, 0.024, 0.28, 6, r * 0.62, ty + 0.1, cz + r * 0.78, 0.3, 0, 0.55);
      b.ball(GOLD, 0.13, 1, r * 0.42, ty - 0.02, cz + r * 0.98, 1, 1.15, 0.42);
      b.ball(CREAM, 0.07, 0, r * 0.42, ty - 0.02, cz + r * 1.03, 1, 1, 0.3);
      break;
    case 'sombrero':
      b.cyl(0xefc058, r * 2.3, r * 2.4, 0.04, 16, 0, ty + 0.03, cz);
      b.torus(0xd8442f, r * 2.35, 0.03, 0, ty + 0.04, cz, H, 0, 0, 16);
      b.cone(0xefc058, r * 0.92, 0.38, 12, 0, ty + 0.22, cz);
      b.torus(0x6fb04a, r * 0.9, 0.035, 0, ty + 0.08, cz, H, 0, 0, 12);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        b.ball(i % 2 ? 0xd8442f : CREAM, 0.048, 0, Math.cos(a) * r * 2.28, ty - 0.02, cz + Math.sin(a) * r * 2.28);
      }
      break;
    case 'captain':
      b.cyl(0x283448, r * 0.96, r * 0.98, 0.09, 12, 0, ty + 0.05, cz);
      b.cyl(CREAM, r * 1.24, r * 0.96, 0.15, 12, 0, ty + 0.16, cz, -0.08);
      b.cbox(0x1e2530, r * 1.45, 0.035, r * 0.72, 0, ty + 0.01, cz + r * 0.94, 0.015, 0.16);
      b.torus(GOLD, r * 0.97, 0.022, 0, ty + 0.06, cz, H, 0, 0, 12);
      b.ball(GOLD, 0.055, 0, 0, ty + 0.14, cz + r * 1.06);
      break;
    case 'laurels':
      b.cyl(CREAM, r * 0.94, r * 0.98, 0.36, 12, 0, ty + 0.2, cz);
      b.torus(GOLD, r * 0.98, 0.038, 0, ty + 0.05, cz, H, 0, 0, 12);
      b.torus(GOLD, r * 0.95, 0.028, 0, ty + 0.22, cz, H, 0, 0, 12);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        b.ball(CREAM, r * 0.54, 1, Math.cos(a) * r * 0.62, ty + 0.46, cz + Math.sin(a) * r * 0.62, 1, 0.85, 1);
      }
      b.ball(CREAM, r * 0.82, 1, 0, ty + 0.5, cz, 1, 0.75, 1);
      b.ball(GOLD, 0.065, 0, 0, ty + 0.14, cz + r * 1.0);
      kerchief(b, { ...o, col: GOLD });
      break;
    default:
      scarf(b, o, true);
      break;
  }
}

/** Build a complete `headWear` object (single Mesh for static hats, or Group with `hatMovers` for kinetic hats).
 * @param {string} kind @param {any} o @param {any} pal @param {any} mat */
export function buildHatGroup(kind, o, pal, mat) {
  const wb = new Builder(pal);
  wearOn(wb, kind, o);
  const base = wb.build(mat);
  const { children, movers } = buildHatMovers(kind, o, pal, mat);
  if (!movers.length) {
    base.name = 'headWear';
    return base;
  }
  const g = new THREE.Group();
  g.name = 'headWear';
  g.add(base, ...children);
  g.userData.hatMovers = movers;
  return g;
}
