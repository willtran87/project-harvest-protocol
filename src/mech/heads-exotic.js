// @ts-check
// Twelve standalone high-character head builders: eight kitchen-appliance / war-casque silhouettes
// and four exaggerated creature-dish silhouettes. Each builds distinct Market and War geometry.
import * as THREE from 'three';
import { mouth, nb, hz, skull, snout, eye, neck, bolts, drips, put, pr, crownHat } from './animal.js';

const H = Math.PI / 2, TAU = Math.PI * 2;

// 1. Grand Toque / COMMAND Mast
function head_toque(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  neck(b, 0.21, 0.42);
  skull(b, 'S', 0.76, 0.72, 0.78, 0, 0.4, 0.4);
  mouth(b, 0, 0.24, 0.8, 0.2);
  b.deco(true);
  eye(b, 0.21, 0.44, 0.77, 0.92);
  eye(b, -0.21, 0.44, 0.77, 0.92);
  if (hz()) {
    b.cbox('PD', 0.62, 0.12, 0.66, 0, 0.74, 0.4, 0.03);
    b.cbox('P', 0.46, 0.56, 0.44, 0, 1.04, 0.36, 0.04);
    b.cbox('K', 0.52, 0.1, 0.5, 0, 1.12, 0.38, 0.02);
    b.gbox('G', 2.4, 0.36, 0.05, 0.05, 0, 1.12, 0.63);
    b.sym((s) => {
      b.gbox('G', 2.0, 0.04, 0.05, 0.28, s * 0.26, 1.12, 0.38);
      b.cyl('L', 0.018, 0.024, 0.44, 5, s * 0.2, 1.48, 0.24);
      bolts(b, [[s * 0.22, 0.9, 0.58], [s * 0.22, 1.26, 0.58]]);
    });
    group.add(b.build(mat));
    const sb = nb(pal); sb.deco(true);
    sb.cyl('K', 0.06, 0.07, 0.14, 6, 0, 0.07, 0);
    sb.cbox('L', 0.62, 0.08, 0.12, 0, 0.16, 0, 0.02);
    sb.gbox('G', 2.4, 0.54, 0.045, 0.03, 0, 0.16, 0.065);
    const spin = put(group, sb.build(mat), 0, 1.32, 0.36);
    return { group, spin };
  }
  b.sym((s) => {
    b.torus('butter', 0.11, 0.018, s * 0.21, 0.44, 0.8, 0, 0, 0, 10);
    b.ball('woodD', 0.09, 0, s * 0.13, 0.31, 0.82, 1.6, 0.55, 0.6);
  });
  b.box('butter', 0.12, 0.022, 0.03, 0, 0.46, 0.81);
  group.add(b.build(mat));
  crownHat(group, pal, mat, (hb) => {
    hb.cyl('tomato', 0.39, 0.37, 0.13, 14, 0, 0.74, 0.38);
    hb.box('butter', 0.14, 0.11, 0.04, 0, 0.74, 0.77);
    hb.lathe('cream', [[0.36, 0], [0.39, 0.25], [0.44, 0.58], [0.42, 0.74], [0, 0.78]], 14, 0, 0.8, 0.38);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      hb.rbox('bun', 0.075, 0.62, 0.075, Math.cos(a) * 0.4, 1.15, 0.38 + Math.sin(a) * 0.4, 0.03, 0, -a, 0);
    }
    hb.ball('cream', 0.34, 1, 0, 1.54, 0.38, 1.25, 0.65, 1.25);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      hb.ball('cream', 0.22, 1, Math.cos(a) * 0.25, 1.5, 0.38 + Math.sin(a) * 0.25, 1.05, 0.78, 1.05);
    }
  });
  return { group };
}

// 2. Whistling Kettle / KLAXON Boiler
function head_kettle(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  neck(b, 0.24, 0.38);
  skull(b, hz() ? 'P' : 'crust', 0.86, 0.72, 0.84, 0, 0.39, 0.38);
  b.deco(true);
  eye(b, 0.25, 0.45, 0.78, 0.94);
  eye(b, -0.25, 0.45, 0.78, 0.94);
  if (hz()) {
    b.cyl('PD', 0.34, 0.42, 0.14, 10, 0, 0.76, 0.38);
    b.cone('K', 0.22, 0.38, 10, 0, 0.34, 0.96, -H);
    b.torus('L', 0.22, 0.032, 0, 0.34, 1.14, 0, 0, 0, 10);
    b.gcyl('G', 2.5, 0.15, 0.15, 0.05, 10, 0, 0.34, 1.12, H);
    b.sym((s) => {
      b.cyl('K', 0.075, 0.09, 0.42, 7, s * 0.28, 0.88, 0.14, -0.35, 0, s * -0.22);
      b.torus('L', 0.088, 0.022, s * 0.32, 1.07, 0.07, 0.35, 0, s * 0.22, 7);
      bolts(b, [[s * 0.36, 0.62, 0.56], [s * 0.38, 0.34, 0.64]]);
    });
    group.add(b.build(mat));
    const vb = nb(pal); vb.deco(true);
    vb.cbox('PD', 0.66, 0.11, 0.22, 0, 0.03, 0.12, 0.03);
    vb.gbox('G', 2.0, 0.52, 0.035, 0.04, 0, -0.02, 0.23);
    const visor = put(group, vb.build(mat), 0, 0.57, 0.66);
    return { group, visor };
  }
  b.lathe('butter', [[0.44, 0], [0.46, 0.08], [0.34, 0.18], [0, 0.2]], 12, 0, 0.68, 0.38);
  b.ball('woodD', 0.095, 0, 0, 0.91, 0.38);
  b.cyl('crust', 0.1, 0.15, 0.46, 8, 0, 0.42, 0.9, 0.95, 0, 0);
  b.torus('butter', 0.11, 0.025, 0, 0.55, 1.08, 0.95, 0, 0, 8);
  b.sym((s) => b.cyl('butter', 0.035, 0.04, 0.38, 6, s * 0.38, 0.84, 0.38, 0, 0, s * -0.18));
  b.rbox('woodD', 0.56, 0.095, 0.11, 0, 1.06, 0.38, 0.04);
  b.sym((s) => b.torus('butter', 0.13, 0.02, s * 0.25, 0.45, 0.77, 0, 0, 0, 10));
  group.add(b.build(mat));
  const vb = nb(pal); vb.deco(true);
  vb.cone('tomato', 0.12, 0.16, 8, 0, 0.06, 0.06, 0.95);
  vb.ball('cream', 0.045, 0, 0, 0.13, 0.13);
  const visor = put(group, vb.build(mat), 0, 0.54, 1.06);
  return { group, visor };
}

// 3. Cast-Iron Cloche / CASEMATE Glacis
function head_cloche(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  neck(b, 0.26, 0.36);
  skull(b, hz() ? 'P' : 'pot', 0.94, 0.66, 0.9, 0, 0.37, 0.4);
  b.deco(true);
  eye(b, 0.23, 0.36, 0.83, 0.86);
  eye(b, -0.23, 0.36, 0.83, 0.86);
  if (hz()) {
    b.lathe('P', [[0.58, 0], [0.56, 0.14], [0.46, 0.36], [0.28, 0.5], [0, 0.53]], 12, 0, 0.34, 0.4);
    b.torus('PD', 0.58, 0.045, 0, 0.35, 0.4, H, 0, 0, 12);
    b.sym((s) => {
      b.cbox('PD', 0.16, 0.18, 0.34, s * 0.48, 0.46, 0.44, 0.03, 0, 0, s * -0.28);
      bolts(b, [[s * 0.42, 0.36, 0.72], [s * 0.52, 0.36, 0.4], [s * 0.36, 0.68, 0.56]]);
    });
    b.cbox('K', 0.28, 0.1, 0.28, 0, 0.88, 0.4, 0.03);
    group.add(b.build(mat));
    const vb = nb(pal); vb.deco(true);
    vb.cbox('PD', 0.78, 0.13, 0.24, 0, 0.04, 0.1, 0.03, 0.18);
    vb.gbox('G', 2.4, 0.6, 0.04, 0.04, 0, -0.01, 0.22);
    const visor = put(group, vb.build(mat), 0, 0.46, 0.68);
    return { group, visor };
  }
  b.lathe('pot', [[0.58, 0], [0.55, 0.16], [0.44, 0.4], [0.24, 0.54], [0, 0.57]], 14, 0, 0.34, 0.4);
  b.torus('butter', 0.58, 0.04, 0, 0.34, 0.4, H, 0, 0, 14);
  b.torus('SD', 0.36, 0.025, 0, 0.72, 0.4, H, 0, 0, 12);
  b.cyl('butter', 0.09, 0.12, 0.08, 10, 0, 0.92, 0.4);
  b.torus('butter', 0.095, 0.026, 0, 1.02, 0.4, 0, 0, 0, 10);
  b.sym((s) => b.torus('butter', 0.11, 0.028, s * 0.58, 0.42, 0.4, H, 0, H, 8));
  b.gbox('butter', 1.8, 0.48, 0.05, 0.08, 0, 0.28, 0.8);
  group.add(b.build(mat));
  const vb = nb(pal); vb.deco(true);
  vb.rbox('pot', 0.74, 0.12, 0.22, 0, 0.04, 0.08, 0.04, 0.12);
  vb.box('butter', 0.68, 0.03, 0.04, 0, -0.01, 0.19);
  const visor = put(group, vb.build(mat), 0, 0.45, 0.68);
  return { group, visor };
}

// 4. Moka Percolator / THERMOGRAPHIC Hood
function head_espresso(pal, mat) {
  const b = nb(pal);
  neck(b, 0.22, 0.38);
  skull(b, hz() ? 'P' : 'L', 0.78, 0.74, 0.78, 0, 0.42, 0.38);
  b.deco(true);
  eye(b, 0.21, 0.44, 0.79, 0.9);
  eye(b, -0.21, 0.44, 0.79, 0.9);
  if (hz()) {
    b.cyl('PD', 0.42, 0.34, 0.22, 8, 0, 0.22, 0.38);
    b.cyl('K', 0.38, 0.38, 0.08, 8, 0, 0.37, 0.38);
    b.cyl('P', 0.48, 0.37, 0.48, 8, 0, 0.64, 0.38);
    b.cyl('PD', 0.12, 0.48, 0.18, 8, 0, 0.96, 0.38);
    b.cbox('K', 0.34, 0.22, 0.26, 0, 0.68, 0.76, 0.03);
    b.gcyl('G', 2.8, 0.11, 0.11, 0.06, 10, 0, 0.68, 0.88, H);
    b.torus('L', 0.12, 0.022, 0, 0.68, 0.89, 0, 0, 0, 10);
    b.sym((s) => {
      for (let i = 0; i < 3; i++) b.box('K', 0.05, 0.04, 0.28, s * 0.45, 0.54 + i * 0.09, 0.38);
    });
    return { group: b.build(mat) };
  }
  b.cyl('L', 0.42, 0.34, 0.22, 8, 0, 0.22, 0.38);
  b.torus('butter', 0.39, 0.03, 0, 0.36, 0.38, H, 0, 0, 8);
  b.cyl('L', 0.49, 0.38, 0.48, 8, 0, 0.64, 0.38);
  b.cone('L', 0.18, 0.34, 4, 0, 0.72, 0.82, H * 0.82);
  b.cyl('L', 0.14, 0.5, 0.18, 8, 0, 0.96, 0.38);
  b.ball(0xdff4ff, 0.13, 1, 0, 1.12, 0.38, 1, 1.15, 1);
  b.ball('syrup', 0.085, 0, 0, 1.09, 0.38);
  b.box('woodD', 0.09, 0.44, 0.1, -0.54, 0.58, 0.38, 0, 0, 0.18);
  b.box('woodD', 0.18, 0.08, 0.1, -0.45, 0.78, 0.38);
  b.box('woodD', 0.16, 0.08, 0.1, -0.42, 0.39, 0.38);
  return { group: b.build(mat) };
}

// 5. Salt & Pepper / SPLIT-FIRE Director
function head_cruet(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  neck(b, 0.23, 0.38);
  skull(b, hz() ? 'PD' : 'wood', 0.88, 0.54, 0.74, 0, 0.32, 0.38);
  b.deco(true);
  eye(b, 0.27, 0.52, 0.76, 0.94);
  eye(b, -0.27, 0.48, 0.76, 0.9);
  if (hz()) {
    b.cbox('P', 0.38, 0.62, 0.48, 0.27, 0.62, 0.4, 0.04);
    b.gcyl('G', 2.6, 0.11, 0.11, 0.06, 8, 0.27, 0.74, 0.64, H);
    b.cbox('PD', 0.4, 0.5, 0.52, -0.27, 0.55, 0.4, 0.04);
    b.gbox('G', 2.4, 0.24, 0.06, 0.05, -0.27, 0.66, 0.66);
    b.cbox('K', 0.22, 0.16, 0.3, 0, 0.48, 0.38, 0.03);
    bolts(b, [[0.44, 0.78, 0.56], [-0.44, 0.7, 0.56]]);
    group.add(b.build(mat));
    const sb = nb(pal); sb.deco(true);
    sb.cyl('L', 0.14, 0.16, 0.08, 8, 0, 0.04, 0);
    sb.cbox('K', 0.36, 0.06, 0.09, 0, 0.1, 0, 0.02);
    const spin = put(group, sb.build(mat), -0.27, 0.81, 0.4);
    return { group, spin };
  }
  b.cyl('cream', 0.2, 0.22, 0.54, 10, 0.27, 0.58, 0.4);
  b.ball('L', 0.2, 1, 0.27, 0.86, 0.4, 1, 0.65, 1);
  for (let i = -1; i <= 1; i++) b.box('K', 0.025, 0.025, 0.025, 0.27 + i * 0.05, 0.99, 0.4);
  b.cyl('woodD', 0.21, 0.23, 0.46, 10, -0.27, 0.54, 0.4);
  for (let i = 0; i < 6; i++) b.ball('nori', 0.045, 0, -0.27 + (pr(i) - 0.5) * 0.2, 0.44 + pr(i + 3) * 0.2, 0.54);
  b.ball('butter', 0.21, 1, -0.27, 0.78, 0.4, 1, 0.55, 1);
  b.cyl('wood', 0.035, 0.035, 0.58, 6, 0, 0.68, 0.36);
  b.torus('butter', 0.09, 0.024, 0, 1.02, 0.36, 0, 0, 0, 8);
  group.add(b.build(mat));
  const sb = nb(pal); sb.deco(true);
  sb.cyl('butter', 0.03, 0.03, 0.12, 6, 0, 0.06, 0);
  sb.box('butter', 0.24, 0.03, 0.05, 0.08, 0.12, 0);
  sb.ball('woodD', 0.045, 0, 0.18, 0.16, 0);
  const spin = put(group, sb.build(mat), -0.27, 0.89, 0.4);
  return { group, spin };
}

// 6. Flambe Visor / LASER Designator
function head_brulee(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  neck(b, 0.22, 0.4);
  skull(b, hz() ? 'P' : 'cream', 0.8, 0.72, 0.82, 0, 0.4, 0.4);
  b.deco(true);
  eye(b, 0.22, 0.44, 0.79, 0.9);
  eye(b, -0.22, 0.44, 0.79, 0.9);
  if (hz()) {
    b.cbox('PD', 0.56, 0.18, 0.64, 0, 0.78, 0.42, 0.04);
    b.tube('K', 0.095, 0.74, 8, 0, 0.82, 0.68);
    b.torus('L', 0.115, 0.024, 0, 0.82, 0.98, 0, 0, 0, 8);
    b.gtube('R', 2.8, 0.065, 0.06, 8, 0, 0.82, 1.06);
    b.sym((s) => {
      b.cyl('K', 0.07, 0.07, 0.38, 6, s * 0.42, 0.48, 0.44, H);
      bolts(b, [[s * 0.34, 0.68, 0.62]]);
    });
    group.add(b.build(mat));
    const vb = nb(pal); vb.deco(true);
    vb.cbox('PD', 0.72, 0.16, 0.22, 0, 0, 0.12, 0.03);
    vb.sym((s) => vb.gcyl('G', 2.5, 0.095, 0.095, 0.05, 8, s * 0.22, 0, 0.23, H));
    const visor = put(group, vb.build(mat), 0, 0.54, 0.66);
    return { group, visor };
  }
  b.cyl('cream', 0.44, 0.4, 0.16, 14, 0, 0.74, 0.4);
  b.cyl('crust', 0.41, 0.41, 0.06, 14, 0, 0.83, 0.4);
  drips(b, 'syrup', 0.66, 0.66, 0.82, 6, 4);
  b.sym((s) => {
    b.cyl('butter', 0.055, 0.065, 0.36, 7, s * 0.45, 0.48, 0.54, H);
    b.torus('L', 0.068, 0.018, s * 0.45, 0.48, 0.7, 0, 0, 0, 7);
    b.gball(0x6fd8ff, 2.6, 0.055, 0, s * 0.45, 0.48, 0.79, 0.8, 0.8, 1.8);
  });
  group.add(b.build(mat));
  const vb = nb(pal); vb.deco(true);
  vb.rbox('butter', 0.7, 0.18, 0.16, 0, 0, 0.1, 0.04);
  vb.sym((s) => {
    vb.cyl('butter', 0.13, 0.13, 0.08, 10, s * 0.21, 0, 0.19, H);
    vb.gcyl('cheese', 2.0, 0.095, 0.095, 0.04, 10, s * 0.21, 0, 0.22, H);
  });
  const visor = put(group, vb.build(mat), 0, 0.55, 0.66);
  return { group, visor };
}

// 7. Brass Colander / PHASED Radome
function head_colander(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  neck(b, 0.22, 0.38);
  skull(b, 'S', 0.78, 0.66, 0.78, 0, 0.36, 0.4);
  b.deco(true);
  eye(b, 0.22, 0.37, 0.78, 0.9);
  eye(b, -0.22, 0.37, 0.78, 0.9);
  if (hz()) {
    b.sym((s) => b.cbox('K', 0.1, 0.28, 0.16, s * 0.22, 0.76, 0.34, 0.02, 0, 0, s * -0.18));
    b.gbox('G', 2.2, 0.44, 0.05, 0.05, 0, 0.52, 0.78);
    group.add(b.build(mat));
    const sb = nb(pal); sb.deco(true);
    sb.lathe('P', [[0, 0], [0.58, 0.05], [0.64, 0.14], [0.56, 0.24], [0.28, 0.31], [0, 0.33]], 16, 0, 0, 0);
    sb.cbox('B', 0.18, 0.34, 1.24, 0, 0.16, 0, 0.03);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      sb.gbox('G', 2.4, 0.09, 0.045, 0.04, Math.cos(a) * 0.61, 0.14, Math.sin(a) * 0.61, 0, -a + H, 0);
    }
    const spin = put(group, sb.build(mat), 0, 0.84, 0.36);
    return { group, spin };
  }
  b.lathe('butter', [[0.62, 0], [0.58, 0.14], [0.46, 0.3], [0.24, 0.4], [0, 0.43]], 16, 0, 0.56, 0.38);
  b.torus('butter', 0.62, 0.036, 0, 0.56, 0.38, H, 0, 0, 16);
  for (let r = 0; r < 2; r++) {
    const n = 10 - r * 3, rad = 0.48 - r * 0.16, yy = 0.7 + r * 0.14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r * 0.3;
      b.box('woodD', 0.045, 0.045, 0.045, Math.cos(a) * rad, yy, 0.38 + Math.sin(a) * rad);
    }
  }
  b.sym((s) => b.torus('butter', 0.13, 0.028, s * 0.64, 0.64, 0.38, H, 0, H, 8));
  group.add(b.build(mat));
  const sb = nb(pal); sb.deco(true);
  sb.torus('noodle', 0.16, 0.05, 0, 0.06, 0, H, 0, 0, 10);
  sb.ball('tomato', 0.095, 0, 0.06, 0.15, 0.04);
  sb.ball('leaf', 0.08, 0, -0.09, 0.14, -0.04, 1.5, 0.45, 0.9);
  const spin = put(group, sb.build(mat), 0, 0.98, 0.38);
  return { group, spin };
}

// 8. Gelato Crown / CRYO-SCANNER
function head_sorbet(pal, mat) {
  const b = nb(pal);
  neck(b, 0.21, 0.4);
  skull(b, hz() ? 'P' : 'L', 0.8, 0.68, 0.8, 0, 0.38, 0.4);
  b.deco(true);
  eye(b, 0.22, 0.42, 0.78, 0.94);
  eye(b, -0.22, 0.42, 0.78, 0.94);
  if (hz()) {
    b.torus('L', 0.46, 0.04, 0, 0.66, 0.4, H, 0, 0, 12);
    const fins = [[0, 1.08, 0.38, 0, 0], [0.22, 0.98, 0.34, 0, -0.32], [-0.22, 0.98, 0.34, 0, 0.32]];
    for (const [x, y, z, rx, rz] of fins) {
      b.cone('PD', 0.15, 0.56, 5, x, y, z, rx, 0, rz);
      b.gbox('G', 2.6, 0.04, 0.42, 0.08, x, y, z + 0.06, rx, 0, rz);
    }
    b.sym((s) => {
      b.cyl('L', 0.09, 0.09, 0.36, 8, s * 0.46, 0.42, 0.36);
      b.gcyl('G', 2.2, 0.065, 0.065, 0.22, 8, s * 0.48, 0.42, 0.36);
    });
    return { group: b.build(mat) };
  }
  const grp = b.build(mat);
  return {
    group: crownHat(grp, pal, mat, (hb) => {
      hb.lathe('L', [[0.36, 0], [0.5, 0.14], [0.52, 0.18], [0, 0.18]], 14, 0, 0.62, 0.4);
      hb.ball(0x8ff5d8, 0.24, 1, -0.14, 0.86, 0.42);
      hb.ball(0xff8ab8, 0.23, 1, 0.16, 0.85, 0.4);
      hb.ball(0xdff6ff, 0.22, 1, 0, 0.98, 0.34);
      hb.cone(0x8ff5d8, 0.15, 0.48, 5, -0.16, 1.14, 0.42, 0.12, 0, 0.24);
      hb.cone(0xff8ab8, 0.14, 0.52, 5, 0.16, 1.16, 0.38, 0.08, 0, -0.22);
      hb.cone(0xdff6ff, 0.16, 0.58, 5, 0, 1.24, 0.34, -0.08, 0.3, 0);
      hb.cyl('cake', 0.045, 0.045, 0.52, 7, 0.28, 1.12, 0.48, 0.25, 0, -0.48);
    }),
  };
}

// 9. Boba Angler / LURE Abyssal
function head_angler(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  neck(b, 0.24, 0.4);
  skull(b, 'S', 0.9, 0.78, 0.86, 0, 0.44, 0.4);
  mouth(b, 0, 0.27, 0.84, 0.34);
  b.deco(true);
  eye(b, 0.31, 0.54, 0.75, 1.02);
  eye(b, -0.31, 0.54, 0.75, 1.02);
  b.sym((s) => b.lathe('SD', [[0, 0], [0.18, 0.04], [0.14, 0.22], [0, 0.3]], 5, s * 0.46, 0.46, 0.34, 0, s * 0.4, s * -0.9, 0.2, 1));
  group.add(b.build(mat));

  const jb = nb(pal); jb.deco(true);
  jb.rbox(hz() ? 'PD' : 'SL', 0.66, 0.16, 0.48, 0, -0.02, 0.24, 0.05);
  for (let i = -2; i <= 2; i++) {
    const h = Math.abs(i) === 2 ? 0.22 : 0.15;
    jb.cone(hz() ? 'L' : 'cream', 0.042, h, 4, i * 0.12, 0.11, 0.44 - Math.abs(i) * 0.03, -0.15);
  }
  const jaw = put(group, jb.build(mat), 0, 0.2, 0.52);

  const lb = nb(pal); lb.deco(true);
  const stalkCol = hz() ? 'K' : 0xff8ab8;
  lb.cyl(stalkCol, 0.045, 0.055, 0.48, 7, 0, 0.22, 0.1, 0.48);
  lb.cyl(hz() ? 'L' : 'cream', 0.04, 0.046, 0.46, 7, 0, 0.52, 0.38, 1.12);
  if (hz()) {
    lb.cone('PD', 0.16, 0.22, 8, 0, 0.52, 0.66, H + 0.3);
    lb.gball('G', 3.0, 0.15, 1, 0, 0.42, 0.74);
  } else {
    lb.gball(0xffd86a, 2.4, 0.19, 1, 0, 0.42, 0.72);
    lb.ball('nori', 0.11, 1, 0, 0.42, 0.82);
    lb.torus('cream', 0.055, 0.016, 0, 0.58, 0.64, H, 0, 0, 8);
  }
  const lure = put(group, lb.build(mat), 0, 0.74, 0.46);
  return { group, jaw, dangly: [{ node: lure, k: 65, d: 5, gain: 0.45, amp: 0.16, idle: 0.015 }] };
}

// 10. Wasabi Hammerhead / BOOM-SIGHT Array
function head_hammer(pal, mat) {
  const b = nb(pal);
  neck(b, 0.23, 0.4);
  skull(b, 'S', 0.78, 0.68, 0.88, 0, 0.39, 0.42);
  mouth(b, 0, 0.22, 0.86, 0.28);
  b.deco(true);
  b.cbox('S', 1.68, 0.24, 0.38, 0, 0.48, 0.68, 0.06);
  b.cbox('SL', 1.56, 0.09, 0.32, 0, 0.36, 0.68, 0.03);
  b.sym((s) => {
    b.cbox('S', 0.26, 0.3, 0.48, s * 0.8, 0.48, 0.68, 0.07);
    eye(b, s * 0.78, 0.48, 0.93, 0.92);
    for (let i = 0; i < 3; i++) b.box('SD', 0.035, 0.16, 0.03, s * 0.39, 0.3, 0.34 - i * 0.09);
  });
  b.lathe('S', [[0, 0], [0.26, 0.04], [0.2, 0.34], [0.06, 0.62], [0, 0.68]], 6, 0, 0.7, 0.22, -0.34, 0, 0, 0.16, 1);
  if (hz()) {
    b.gbox('G', 2.2, 1.16, 0.04, 0.04, 0, 0.52, 0.88);
    b.sym((s) => {
      b.gcyl('G', 2.6, 0.09, 0.09, 0.05, 8, s * 0.8, 0.48, 0.92, H);
      bolts(b, [[s * 0.56, 0.61, 0.68], [s * 0.8, 0.64, 0.68]]);
    });
    return { group: b.build(mat) };
  }
  const grp = b.build(mat);
  return {
    group: crownHat(grp, pal, mat, (hb) => {
      hb.box('nori', 0.34, 0.06, 0.42, 0, 0.74, 0.56);
      hb.lathe('avo', [[0.2, 0], [0.17, 0.12], [0.1, 0.24], [0, 0.3]], 8, 0, 0.76, 0.62);
      hb.sym((s) => hb.rbox(0xf7a8b8, 0.22, 0.035, 0.18, s * 0.24, 0.77, 0.56, 0.015, 0.2, s * 0.3, s * -0.25));
    }),
  };
}

// 11. Croissant Toucan / RAM-PROW Beak
function head_toucan(pal, mat) {
  const b = nb(pal);
  neck(b, 0.21, 0.42);
  skull(b, 'S', 0.76, 0.76, 0.78, 0, 0.42, 0.38);
  b.deco(true);
  eye(b, 0.25, 0.54, 0.66, 0.96);
  eye(b, -0.25, 0.54, 0.66, 0.96);
  if (hz()) {
    b.lathe('P', [[0.28, 0], [0.27, 0.32], [0.21, 0.68], [0.11, 0.98], [0, 1.12]], 10, 0, 0.42, 0.68, H + 0.12, 0, 0, 0.72, 1.05);
    b.lathe('B', [[0.14, 0], [0.08, 0.22], [0, 0.32]], 10, 0, 0.31, 1.5, H + 0.22, 0, 0, 0.72, 1.0);
    b.cyl('L', 0.018, 0.024, 0.28, 6, 0, 0.25, 1.88, H + 0.22);
    b.gbox('G', 2.4, 0.04, 0.05, 0.76, 0, 0.58, 1.12, 0.14);
    b.cbox('PD', 0.08, 0.32, 0.46, 0, 0.88, 0.28, 0.02, -0.28);
    return { group: b.build(mat) };
  }
  /** @type {[string, number, number, number, number][]} */
  const segs = [
    ['crust', 0.27, 0.44, 0.76, 0.06],
    ['toast', 0.25, 0.46, 0.98, 0.14],
    ['crust', 0.21, 0.44, 1.2, 0.24],
    ['butter', 0.16, 0.39, 1.4, 0.36],
    ['syrup', 0.11, 0.31, 1.56, 0.5],
  ];
  for (const [col, r, y, z, rx] of segs) {
    b.ball(col, r, 1, 0, y, z, 0.72, 1.05, 1.25);
    b.torus('crust', r * 0.86, 0.026, 0, y, z - 0.05, rx, 0, 0, 10);
  }
  b.rbox('SD', 0.34, 0.09, 0.58, 0, 0.26, 1.02, 0.03, 0.16);
  const grp = b.build(mat);
  return {
    group: crownHat(grp, pal, mat, (hb) => {
      hb.ball('berry', 0.15, 0, 0, 0.84, 0.34, 0.9, 1.1, 1.2);
      hb.ball('cherry', 0.11, 0, 0, 0.94, 0.22, 0.8, 1.1, 1.1);
      hb.ball('leaf', 0.08, 0, 0.1, 0.82, 0.28, 1.5, 0.45, 0.9);
    }),
  };
}

// 12. Nacho Triceratops / GUN-SHIELD Crest
function head_triceratops(pal, mat) {
  const b = nb(pal);
  neck(b, 0.25, 0.4);
  skull(b, 'S', 0.84, 0.72, 0.9, 0, 0.4, 0.42);
  snout(b, 'S', 0.52, 0.44, 0.42, 0, 0.32, 0.92);
  b.deco(true);
  eye(b, 0.28, 0.48, 0.74, 0.92);
  eye(b, -0.28, 0.48, 0.74, 0.92);
  b.cone(hz() ? 'L' : 'butter', 0.14, 0.28, 5, 0, 0.26, 1.14, H + 0.35);
  b.cone(hz() ? 'L' : 'cheese', 0.095, 0.32, 6, 0, 0.54, 1.04, 0.72);
  b.sym((s) => {
    b.cone(hz() ? 'L' : 'cream', 0.11, 0.68, 7, s * 0.28, 0.72, 0.92, 0.98, 0, s * -0.18);
    if (!hz()) b.cone('cheese', 0.065, 0.24, 6, s * 0.33, 0.85, 1.14, 0.98, 0, s * -0.18);
  });
  if (hz()) {
    b.cbox('P', 1.44, 0.86, 0.12, 0, 0.82, 0.2, 0.04, -0.24);
    b.cbox('PD', 1.52, 0.12, 0.15, 0, 1.22, 0.1, 0.03, -0.24);
    b.sym((s) => {
      b.cbox('PD', 0.14, 0.78, 0.15, s * 0.72, 0.82, 0.2, 0.03, -0.24);
      b.gbox('G', 2.3, 0.22, 0.06, 0.06, s * 0.38, 0.98, 0.26, -0.24);
      for (let i = 0; i < 3; i++) bolts(b, [[s * (0.24 + i * 0.22), 1.2, 0.16]]);
    });
    return { group: b.build(mat) };
  }
  b.cbox('taco', 1.38, 0.82, 0.1, 0, 0.82, 0.2, 0.04, -0.24);
  for (let i = 0; i < 7; i++) {
    const a = ((i / 6) - 0.5) * 1.9;
    b.cone('crust', 0.18, 0.24, 4, Math.sin(a) * 0.68, 0.84 + Math.cos(a) * 0.44, 0.16 - Math.cos(a) * 0.08, -0.24, 0, -a);
  }
  b.rbox('cheese', 0.88, 0.18, 0.13, 0, 1.14, 0.14, 0.05, -0.24);
  b.ball('tomato', 0.14, 0, 0, 0.98, 0.25, 1.3, 0.8, 0.5);
  b.sym((s) => {
    b.torus('avoD', 0.1, 0.032, s * 0.38, 0.94, 0.24, -0.24, 0, 0, 8);
    b.ball('avo', 0.06, 0, s * 0.38, 0.94, 0.24, 1, 1, 0.4);
  });
  return { group: b.build(mat) };
}

export const EXOTIC_HEAD_BUILDERS = {
  head_toque, head_kettle, head_cloche, head_espresso,
  head_cruet, head_brulee, head_colander, head_sorbet,
  head_angler, head_hammer, head_toucan, head_triceratops,
};
