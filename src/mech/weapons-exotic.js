// @ts-check
// Bespoke 3D Cozy (Market) and War (Horror) models for the 10 exotic spatial/physics weapons.
// Imported and merged into BUILDERS in src/mech/builders.js before fitWeapon / kindShape / layerWeapon wrap them.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const hz = () => Theme.idx === 1;
const nb = (pal) => new Builder(pal);
const put = (parent, built, x = 0, y = 0, z = 0) => { built.position.set(x, y, z); parent.add(built); return built; };
const bolts = (b, pts, key = 'L', s = 0.05) => { for (const [x, y, z] of pts) b.box(key, s, s, s, x, y, z); };
const mount = (b, w = 0.26, h = 0.3, len = 0.7) =>
  b.cbox('M', w, h, len, 0, 0, len / 2 - 0.05, 0.05)
    .box('K', w + 0.04, h * 0.5, 0.12, 0, 0, 0.02)
    .cbox('K', w * 0.42, 0.05, len * 0.7, 0, h / 2 + 0.02, len * 0.46, 0.01)
    .box('L', 0.05, 0.1, 0.05, 0, h / 2 + 0.08, len - 0.14)
    .box('L', 0.12, 0.07, 0.04, 0, h / 2 + 0.07, 0.12)
    .gbox('G', 2.2, 0.04, 0.04, 0.03, 0, h / 2 + 0.08, 0.15)
    .cyl('K', 0.025, 0.025, len * 0.5, 5, -w / 2 - 0.03, -h * 0.3, len * 0.3, H)
    .sym((s) => bolts(b, [[s * (w / 2 + 0.01), h * 0.2, 0.2], [s * (w / 2 + 0.01), h * 0.2, len - 0.2]]));

// 1. Spaghetti Forks / MAG-CLAMP Winch
function w_clacker(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.32, 0.68);
  if (!hz()) {
    // Pasta reel drum + twin silver forks twirling golden spaghetti around a meatball
    b.cyl(0xd8442f, 0.2, 0.2, 0.26, 10, 0, -0.22, 0.52, 0, 0, H);
    for (let i = -1; i <= 1; i++) b.torus(0xf6dc96, 0.19, 0.028, i * 0.06, -0.22, 0.52, 0, H, 0, 10);
    b.sym((s) => {
      b.cyl(0xd8dce4, 0.032, 0.038, 0.75, 6, s * 0.16, 0.02, 0.88, H);
      b.cbox(0xd8dce4, 0.06, 0.15, 0.05, s * 0.16, 0.02, 1.26, 0.015);
      for (const ty of [-0.05, 0, 0.05]) b.box(0xe8eef6, 0.022, 0.022, 0.34, s * 0.16, 0.02 + ty, 1.44);
      b.torus(0xf6dc96, 0.085, 0.022, s * 0.16, 0.02, 1.36, 0, 0.3 * s, 0, 8);
    });
    b.ball(0x8a3c24, 0.15, 1, 0, 0.03, 1.48);
    b.ball(0xd8442f, 0.09, 0, 0, 0.14, 1.46, 1.2, 0.5, 1.2);
    b.ball('leaf', 0.05, 0, 0.04, 0.18, 1.46, 1.5, 0.4, 1);
  } else {
    b.cbox('A', 0.38, 0.16, 0.58, 0, 0.2, 0.38, 0.04);
    b.cyl('K', 0.22, 0.22, 0.28, 10, 0, -0.24, 0.52, 0, 0, H);
    b.torus('B', 0.22, 0.026, 0, -0.24, 0.52, 0, H, 0, 10);
    b.sym((s) => {
      b.cbox('M', 0.08, 0.14, 0.82, s * 0.17, 0.02, 0.98, 0.02);
      b.cbox('L', 0.07, 0.2, 0.24, s * 0.18, 0.02, 1.46, 0.02, 0, -s * 0.18, 0);
      b.gbox('G', 2.4, 0.035, 0.14, 0.18, s * 0.14, 0.02, 1.48);
    });
    b.gball('G', 2.6, 0.09, 0, 0, 0.02, 1.32);
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.6] };
}

// 2. Onion Ring Toss / STASIS Halo
function w_onionring(pal, mat) {
  const b = nb(pal);
  mount(b, 0.36, 0.34, 0.68);
  if (!hz()) {
    // Carnival peg launcher with three golden crispy onion rings stacked ready to toss
    b.cbox('wood', 0.38, 0.12, 0.92, 0, -0.1, 0.92, 0.04);
    b.cyl('woodD', 0.055, 0.065, 0.68, 8, 0, 0.22, 0.88, -0.35);
    b.ball('tomato', 0.075, 0, 0, 0.54, 0.76);
    for (let i = 0; i < 3; i++) {
      const y = 0.04 + i * 0.13, z = 0.94 - i * 0.045;
      b.torus(i % 2 ? 0xf5c448 : 0xe29a28, 0.23 - i * 0.015, 0.058, 0, y, z, H - 0.35, 0, 0, 12);
    }
    b.torus(0xf5c448, 0.22, 0.052, 0, 0.02, 1.32, H * 0.88, 0, 0, 12);
  } else {
    b.cbox('A', 0.4, 0.16, 0.62, 0, 0.2, 0.38, 0.04);
    b.sym((s) => {
      b.cbox('M', 0.07, 0.1, 0.96, s * 0.2, -0.04, 0.98, 0.02);
      b.gbox('G', 2.0, 0.03, 0.04, 0.82, s * 0.2, 0.03, 1.0);
    });
    for (let i = 0; i < 3; i++) {
      const z = 0.76 + i * 0.26, r = 0.24 - i * 0.02;
      b.torus('L', r, 0.032, 0, 0.08, z, H * 0.55, 0, 0, 12);
      b.gtube('G', 2.3, r * 0.88, 0.025, 10, 0, 0.08, z);
    }
  }
  return { group: b.build(mat), muzzle: [0, 0.06, 1.5] };
}

// 3. Yo-Yo Macaron / TETHER Saw
function w_yoyo(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  mount(b, 0.3, 0.3, 0.62);
  if (!hz()) {
    b.cyl(0xe8b84a, 0.16, 0.16, 0.14, 10, 0, 0.2, 0.44, 0, 0, H);
    b.sym((s) => {
      b.cbox('cream', 0.055, 0.14, 0.76, s * 0.17, 0, 0.88, 0.02);
      b.torus(0xe8b84a, 0.06, 0.016, s * 0.17, 0, 1.24, 0, H, 0, 8);
    });
  } else {
    b.cyl('K', 0.17, 0.17, 0.16, 10, 0, 0.22, 0.44, 0, 0, H);
    b.torus('B', 0.17, 0.022, 0, 0.22, 0.44, 0, H, 0, 10);
    b.sym((s) => {
      b.cbox('M', 0.065, 0.15, 0.82, s * 0.18, 0, 0.9, 0.02);
      b.gbox('G', 2.0, 0.025, 0.05, 0.65, s * 0.21, 0, 0.92);
    });
  }
  group.add(b.build(mat));
  const sb = nb(pal);
  sb.ao = 0;
  if (!hz()) {
    // Two domed raspberry macaron shells + cream filling ruffle
    sb.cyl(0xff7ab8, 0.26, 0.24, 0.075, 12, 0, 0.065, 0);
    sb.ball(0xff8ac4, 0.25, 1, 0, 0.08, 0, 1, 0.36, 1);
    sb.torus(0xfff4f8, 0.245, 0.042, 0, 0, 0, H, 0, 0, 12);
    sb.cyl(0xff7ab8, 0.24, 0.26, 0.075, 12, 0, -0.065, 0);
    sb.ball(0xff8ac4, 0.25, 1, 0, -0.08, 0, 1, 0.36, 1);
  } else {
    sb.cyl('L', 0.28, 0.28, 0.05, 12, 0, 0, 0);
    sb.torus('K', 0.25, 0.032, 0, 0, 0, H, 0, 0, 12);
    sb.gball('G', 2.8, 0.1, 0, 0, 0, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      sb.box('W', 0.07, 0.035, 0.11, Math.cos(a) * 0.29, 0, Math.sin(a) * 0.29, 0, -a + 0.35, 0);
    }
  }
  const spin = put(group, sb.build(mat), 0, 0, 1.24);
  return { group, muzzle: [0, 0, 1.52], spin };
}

// 4. Gelato Boulder / SCRAP Roller
function w_snowball(pal, mat) {
  const b = nb(pal);
  mount(b, 0.4, 0.38, 0.74);
  if (!hz()) {
    // Waffle-cone scoop chute holding a big swirled gelato boulder
    b.cone(0xd89a52, 0.28, 0.85, 10, 0, -0.02, 0.86, -H);
    b.torus(0x9ae8d0, 0.28, 0.035, 0, -0.02, 1.28, 0, 0, 0, 12);
    b.ball(0xeaf8ff, 0.26, 1, 0, 0.04, 1.4);
    b.ball(0xffb8d8, 0.16, 1, 0.09, 0.14, 1.46);
    b.ball(0xbfefff, 0.15, 1, -0.09, 0.12, 1.48);
    b.cyl(0xd8dce4, 0.03, 0.03, 0.42, 6, 0.22, 0.2, 0.78, 0.4);
  } else {
    b.cbox('A', 0.44, 0.18, 0.66, 0, 0.22, 0.38, 0.04);
    b.sym((s) => {
      b.cyl('B', 0.11, 0.11, 0.56, 8, s * 0.24, -0.14, 0.62, H);
      b.cbox('M', 0.08, 0.24, 0.62, s * 0.25, 0, 1.18, 0.02);
    });
    b.ball('L', 0.25, 0, 0, 0.02, 1.38);
    b.gball('G', 2.4, 0.18, 0, 0, 0.02, 1.4);
    b.torus('K', 0.26, 0.03, 0, 0.02, 1.38, 0.6, 0.4, 0, 8);
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.66] };
}

// 5. Biscuit Puck / KINETIC Disc
function w_puck(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.32, 0.68);
  if (!hz()) {
    // Brass shuffleboard / slapshot fork cradling a golden flaky biscuit with a butter pat
    b.cbox('wood', 0.36, 0.1, 0.62, 0, -0.08, 0.72, 0.03);
    b.sym((s) => {
      b.cbox(0xe8b84a, 0.06, 0.14, 0.58, s * 0.24, 0.02, 1.16, 0.02);
    });
    b.cyl(0xf2c068, 0.22, 0.23, 0.13, 12, 0, 0.03, 1.24);
    b.torus(0xd89438, 0.225, 0.02, 0, 0.03, 1.24, H, 0, 0, 12);
    b.cbox('butter', 0.11, 0.045, 0.11, 0, 0.11, 1.24, 0.01, 0, 0.4, 0);
  } else {
    b.cbox('A', 0.38, 0.14, 0.56, 0, 0.2, 0.36, 0.03);
    b.sym((s) => {
      b.cbox('M', 0.07, 0.16, 0.74, s * 0.24, 0, 1.08, 0.02);
      b.gbox('G', 2.2, 0.03, 0.05, 0.58, s * 0.2, 0, 1.12);
    });
    b.cyl('L', 0.22, 0.22, 0.09, 12, 0, 0, 1.22);
    b.torus('B', 0.225, 0.024, 0, 0, 1.22, H, 0, 0, 12);
    b.gball('G', 2.6, 0.09, 0, 0, 0.05, 1.22);
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.52] };
}

// 6. Fondue Posts / TRIPWIRE Launcher
function w_tripwire(pal, mat) {
  const b = nb(pal);
  mount(b, 0.38, 0.34, 0.68);
  if (!hz()) {
    // Twin orange enamelled fondue pots linked by a taut golden cheese strand
    b.cbox('woodD', 0.5, 0.1, 0.58, 0, -0.14, 0.88, 0.03);
    b.sym((s) => {
      b.cyl(0xe85a28, 0.15, 0.12, 0.26, 10, s * 0.17, 0.05, 0.96);
      b.torus(0x3a2a22, 0.155, 0.02, s * 0.17, 0.16, 0.96, H, 0, 0, 10);
      b.cyl(0xffc838, 0.135, 0.135, 0.05, 10, s * 0.17, 0.17, 0.96);
      b.cyl('L', 0.018, 0.018, 0.36, 5, s * 0.17, 0.32, 0.92, 0.25, 0, -s * 0.25);
    });
    b.cyl(0xffcf48, 0.028, 0.028, 0.34, 6, 0, 0.2, 0.96, 0, 0, H);
    b.tube(0xe85a28, 0.13, 0.36, 10, 0, 0.02, 1.32);
  } else {
    b.cbox('A', 0.46, 0.16, 0.62, 0, 0.2, 0.38, 0.04);
    b.sym((s) => {
      b.tube('M', 0.11, 0.78, 8, s * 0.16, 0.02, 0.98);
      b.cone('L', 0.11, 0.22, 6, s * 0.16, 0.02, 1.46, H);
      b.torus('B', 0.12, 0.022, s * 0.16, 0.02, 1.28, 0, 0, 0, 8);
    });
    b.cyl('K', 0.09, 0.09, 0.32, 8, 0, 0.22, 0.88, 0, 0, H);
    b.gbox('G', 2.4, 0.3, 0.035, 0.035, 0, 0.02, 1.38);
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.54] };
}

// 7. Whistling Kettles / CONDUIT Darts
function w_kettle(pal, mat) {
  const b = nb(pal);
  mount(b, 0.36, 0.36, 0.64);
  if (!hz()) {
    // Copper tea-rack cradling four miniature whistling copper kettles
    b.cbox(0x5a3a24, 0.48, 0.44, 0.68, 0, 0.02, 0.78, 0.05);
    for (const sx of [-0.13, 0.13]) for (const sy of [-0.11, 0.13]) {
      b.ball(0xc87438, 0.1, 1, sx, sy, 1.14, 1, 0.85, 1);
      b.torus(0x2a2422, 0.075, 0.015, sx, sy + 0.08, 1.14, 0, H, 0, 8);
      b.cyl(0xe8a858, 0.028, 0.036, 0.14, 6, sx, sy + 0.03, 1.25, H * 0.75);
    }
    b.torus(0xe8a858, 0.22, 0.024, 0, 0.28, 0.76, 0, 0, 0, 10);
  } else {
    b.cbox('A', 0.48, 0.46, 0.74, 0, 0.02, 0.8, 0.05);
    b.cbox('B', 0.5, 0.08, 0.36, 0, 0.24, 0.62, 0.02);
    for (const sx of [-0.13, 0.13]) for (const sy of [-0.11, 0.13]) {
      b.tube('K', 0.085, 0.16, 8, sx, sy, 1.18);
      b.cone('L', 0.06, 0.18, 6, sx, sy, 1.32, H);
      b.gtube('G', 2.2, 0.065, 0.035, 6, sx, sy, 1.24);
    }
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.4] };
}

// 8. Pastry Ribbon / MONOWIRE Painter
function w_ribbon(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.34, 0.76);
  if (!hz()) {
    // Articulated brass baker's arm holding a fluted golden pastry-cutter wheel + ribbon roll
    b.cyl('wood', 0.08, 0.09, 0.96, 8, 0, 0.02, 0.92, H);
    b.cyl(0xf5d08a, 0.17, 0.17, 0.22, 10, 0, 0.24, 0.66, 0, 0, H);
    b.sym((s) => b.cbox(0xe8b84a, 0.04, 0.1, 0.48, s * 0.09, 0.02, 1.52, 0.015));
    b.cyl(0xe8b84a, 0.22, 0.22, 0.045, 14, 0, 0.02, 1.72, 0, 0, H);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      b.box(0xfff2c8, 0.048, 0.045, 0.05, 0, 0.02 + Math.sin(a) * 0.22, 1.72 + Math.cos(a) * 0.22);
    }
  } else {
    b.cbox('A', 0.32, 0.14, 0.56, 0, 0.22, 0.38, 0.03);
    b.cyl('K', 0.16, 0.16, 0.2, 10, 0, -0.22, 0.58, 0, 0, H);
    b.torus('B', 0.165, 0.022, 0, -0.22, 0.58, 0, H, 0, 10);
    b.sym((s) => {
      b.cbox('M', 0.06, 0.09, 1.28, s * 0.11, 0.02, 1.18, 0.02);
      b.cone('L', 0.04, 0.24, 5, s * 0.11, 0.02, 1.92, H);
    });
    b.gbox('G', 2.4, 0.025, 0.05, 1.2, 0, 0.02, 1.24);
    b.gball('G', 2.8, 0.065, 0, 0, 0.02, 1.88);
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.98] };
}

// 9. Cotton-Candy Spool / SILK Weaver
function w_spool(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  mount(b, 0.34, 0.34, 0.66);
  if (!hz()) {
    // Stainless carnival bowl + paper cone base
    b.cyl(0xd8dce4, 0.3, 0.22, 0.24, 12, 0, -0.04, 0.78, H);
    b.torus(0xff7ab8, 0.3, 0.028, 0, -0.04, 0.9, 0, 0, 0, 12);
  } else {
    b.cbox('A', 0.36, 0.14, 0.52, 0, 0.22, 0.34, 0.03);
    for (let i = 0; i < 3; i++) b.torus('L', 0.24 - i * 0.03, 0.026, 0, 0, 0.72 + i * 0.24, 0, 0, 0, 10);
  }
  group.add(b.build(mat));
  const sb = nb(pal);
  sb.ao = 0;
  if (!hz()) {
    sb.cone('cream', 0.07, 0.65, 8, 0, 0, 0.25, H);
    sb.ball(0xff9ad8, 0.24, 1, 0, 0, 0.34, 1, 1, 1.35);
    sb.ball(0x9ae8ff, 0.19, 1, 0.05, 0.04, 0.54, 1, 1, 1.2);
    sb.ball(0xffb8e6, 0.15, 1, -0.04, -0.03, 0.72, 1, 1, 1.15);
  } else {
    sb.cyl('K', 0.09, 0.09, 0.68, 8, 0, 0, 0.32, H);
    for (let i = 0; i < 4; i++) sb.gtube('G', 2.4, 0.14 - i * 0.015, 0.05, 8, 0, 0, 0.12 + i * 0.16);
    sb.gball('G', 2.8, 0.09, 0, 0, 0, 0.72);
  }
  const spin = put(group, sb.build(mat), 0, 0, 0.78);
  return { group, muzzle: [0, 0, 1.62], spin };
}

// 10. Truffle Mole / SEISMIC Torpedo
function w_mole(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  mount(b, 0.4, 0.38, 0.72);
  if (!hz()) {
    b.tube(0x8a542c, 0.22, 0.54, 10, 0, 0, 0.76);
    b.torus(0xe8b84a, 0.23, 0.03, 0, 0, 1.02, 0, 0, 0, 10);
    b.cyl(0xe8b84a, 0.08, 0.09, 0.12, 8, 0, 0.28, 0.78, H);
    b.gball(0xffe08a, 2.0, 0.065, 0, 0, 0.28, 0.86);
  } else {
    b.cbox('A', 0.44, 0.2, 0.64, 0, 0.22, 0.38, 0.04);
    b.tube('M', 0.23, 0.58, 10, 0, 0, 0.78);
    b.torus('B', 0.24, 0.032, 0, 0, 1.04, 0, 0, 0, 10);
    b.sym((s) => b.gbox('G', 2.2, 0.035, 0.08, 0.42, s * 0.24, 0, 0.78));
  }
  group.add(b.build(mat));
  const sb = nb(pal);
  sb.ao = 0;
  const coneCol = hz() ? 'L' : 0xc88a48, fluteCol = hz() ? 'W' : 0x5a3a22;
  sb.cone(coneCol, 0.22, 0.76, 10, 0, 0, 0.38, H);
  for (let i = 0; i < 4; i++) {
    sb.torus(fluteCol, 0.19 - i * 0.04, 0.026, 0, 0, 0.1 + i * 0.16, 0.25, 0, 0, 8);
  }
  if (!hz()) sb.ball(0xff8ab0, 0.055, 0, 0, 0, 0.78);
  else sb.gball('G', 2.6, 0.06, 0, 0, 0, 0.78);
  const spin = put(group, sb.build(mat), 0, 0, 1.04);
  return { group, muzzle: [0, 0, 1.84], spin };
}

export const EXOTIC_WEAPON_BUILDERS = {
  w_clacker,
  w_onionring,
  w_yoyo,
  w_snowball,
  w_puck,
  w_tripwire,
  w_kettle,
  w_ribbon,
  w_spool,
  w_mole,
};
