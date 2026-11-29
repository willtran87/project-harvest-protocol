// @ts-check
// Bespoke 3D Cozy (Market) and War (Horror) models for the 16 new ranged arsenal weapons.
// Imported and merged into BUILDERS in src/mech/builders.js before fitWeapon / kindShape / layerWeapon wrap them.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const hz = () => Theme.idx === 1;
const nb = (pal) => new Builder(pal);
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

// 1. Pepper Mill / CANISTER Gun (shell)
function w_canister(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.34, 0.68);
  if (!hz()) {
    b.tube(0x6a4428, 0.2, 0.52, 10, 0, 0.02, 0.58, 0.17);
    b.tube(0xdff4ff, 0.17, 0.34, 10, 0, 0.02, 0.98);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.ball(i % 2 ? 0x3a2a22 : 0xb85a3a, 0.05, 0, Math.cos(a) * 0.09, 0.02 + Math.sin(a) * 0.09, 0.98);
    }
    b.tube(0x6a4428, 0.21, 0.26, 10, 0, 0.02, 1.28, 0.18);
    b.torus(0xe8b84a, 0.2, 0.025, 0, 0.02, 1.42, 0, 0, 0, 10);
    b.cyl(0xe8b84a, 0.05, 0.05, 0.18, 6, 0, 0.32, 0.52);
    b.ball(0xe8b84a, 0.08, 0, 0, 0.42, 0.52);
  } else {
    b.cbox('A', 0.38, 0.16, 0.56, 0, 0.22, 0.34, 0.04);
    b.tube('M', 0.2, 0.72, 10, 0, 0.02, 0.88);
    b.cyl('B', 0.22, 0.22, 0.26, 8, 0, -0.18, 0.56, 0, 0, H);
    b.cone('K', 0.25, 0.3, 10, 0, 0.02, 1.36, -H);
    b.torus('L', 0.25, 0.028, 0, 0.02, 1.5, 0, 0, 0, 10);
    b.gbox('G', 2.0, 0.06, 0.04, 0.34, 0, 0.24, 0.88);
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.54] };
}

// 2. Jawbreaker / BUNKER Buster (shell)
function w_bunker(pal, mat) {
  const b = nb(pal);
  mount(b, 0.36, 0.36, 0.74);
  if (!hz()) {
    b.tube('cream', 0.16, 1.05, 10, 0, 0, 1.04);
    for (let i = 0; i < 4; i++) b.torus([0xff5a7a, 0x6fd0ff, 0xffd84a, 0x8dff6a][i], 0.17, 0.024, 0, 0, 0.68 + i * 0.22, 0, 0, 0, 10);
    b.cyl(0xdff4ff, 0.22, 0.2, 0.28, 10, 0, 0.34, 0.46);
    b.ball(0xff5a7a, 0.16, 1, 0, 0.38, 0.46);
    b.cone(0xe8b84a, 0.15, 0.26, 8, 0, 0, 1.68, H);
  } else {
    b.cbox('A', 0.4, 0.18, 0.68, 0, 0.24, 0.38, 0.04);
    b.tube('K', 0.16, 1.15, 10, 0, 0, 1.1);
    b.sym((s) => b.box('L', 0.05, 0.08, 0.95, s * 0.19, 0, 1.02));
    b.cone('L', 0.18, 0.38, 8, 0, 0, 1.78, H);
    for (let i = 0; i < 3; i++) b.torus('W', 0.15 - i * 0.03, 0.02, 0, 0, 1.66 + i * 0.1, 0, 0, 0, 8);
    b.gbox('G', 2.2, 0.05, 0.05, 0.48, 0, 0.2, 1.05);
  }
  return { group: b.build(mat), muzzle: [0, 0, 1.9] };
}

// 3. Cork Popper / RECOIL Howitzer (shell)
function w_siegegun(pal, mat) {
  const b = nb(pal);
  mount(b, 0.44, 0.42, 0.82);
  if (!hz()) {
    b.tube(0x2d5a36, 0.23, 0.78, 12, 0, 0.02, 0.76);
    b.tube(0x2d5a36, 0.15, 0.48, 10, 0, 0.02, 1.34, 0.22);
    b.tube(0xe8c060, 0.16, 0.24, 10, 0, 0.02, 1.52);
    b.cyl(0xc89a68, 0.17, 0.14, 0.26, 10, 0, 0.02, 1.74, H);
    b.torus(0xd8dce4, 0.18, 0.018, 0, 0.02, 1.66, 0, 0, 0, 10);
    b.sym((s) => b.tube('L', 0.055, 0.62, 6, s * 0.24, -0.16, 0.72));
  } else {
    b.cbox('A', 0.5, 0.2, 0.72, 0, 0.26, 0.4, 0.04);
    b.tube('M', 0.22, 1.18, 12, 0, 0.02, 1.12);
    b.sym((s) => {
      b.tube('L', 0.075, 0.82, 8, s * 0.25, -0.14, 0.88);
      b.tube('K', 0.09, 0.24, 8, s * 0.25, -0.14, 0.56);
    });
    b.cbox('K', 0.54, 0.26, 0.28, 0, 0.02, 1.78, 0.04);
    b.torus('W', 0.24, 0.028, 0, 0.02, 1.6, 0, 0, 0, 10);
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.94] };
}

// 4. Boba Blaster / NOVA Core (plasma)
function w_taro(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.34, 0.68);
  if (!hz()) {
    b.cyl(0xc89ef0, 0.24, 0.19, 0.56, 12, 0, 0.14, 0.58);
    b.cyl('cream', 0.26, 0.25, 0.08, 12, 0, 0.44, 0.58);
    b.tube(0xff8ab8, 0.16, 0.68, 10, 0, 0.04, 1.16);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      b.ball(0x2a1a28, 0.06, 0, Math.cos(a) * 0.14, -0.02, 0.58 + Math.sin(a) * 0.14);
    }
    b.gball(0xd9b8ff, 1.8, 0.15, 1, 0, 0.04, 1.54);
  } else {
    b.cbox('M', 0.36, 0.18, 0.54, 0, 0.2, 0.34, 0.04);
    b.sym((s) => b.box('L', 0.06, 0.1, 0.92, s * 0.22, 0.04, 1.02));
    b.torus('K', 0.25, 0.032, 0, 0.04, 1.12, H, 0, 0, 12);
    b.torus('K', 0.25, 0.032, 0, 0.04, 1.12, 0, H, 0, 12);
    b.gball('G', 2.8, 0.2, 1, 0, 0.04, 1.12);
    b.torus('L', 0.18, 0.028, 0, 0.04, 1.52, 0, 0, 0, 10);
  }
  return { group: b.build(mat), muzzle: [0, 0.04, 1.6] };
}

// 5. Custard Globe / SOLAR Caster (plasma)
function w_custard(pal, mat) {
  const b = nb(pal);
  mount(b, 0.36, 0.34, 0.7);
  if (!hz()) {
    b.cyl(0xd8883a, 0.24, 0.16, 0.32, 12, 0, -0.04, 0.58);
    b.ball(0xffe066, 0.21, 1, 0, 0.12, 0.58, 1, 0.7, 1);
    b.sym((s) => {
      b.cyl('cream', 0.04, 0.03, 0.78, 6, s * 0.18, 0.04, 1.08, H);
      b.torus(0xe8b84a, 0.12, 0.02, s * 0.14, 0.04, 1.44, 0, H, 0, 8);
    });
    b.gball(0xffe880, 2.0, 0.18, 1, 0, 0.04, 1.44);
  } else {
    b.cbox('A', 0.38, 0.2, 0.58, 0, 0.18, 0.36, 0.04);
    b.cyl('B', 0.18, 0.18, 0.42, 10, 0, -0.18, 0.54, H);
    b.sym((s) => {
      b.tbox('L', 0.08, 0.14, 0.88, 0.7, 1, s * 0.21, 0.04, 1.12);
      b.gbox('G', 2.2, 0.03, 0.05, 0.68, s * 0.17, 0.04, 1.16);
    });
    b.gball('G', 2.8, 0.19, 1, 0, 0.04, 1.42);
  }
  return { group: b.build(mat), muzzle: [0, 0.04, 1.62] };
}

// 6. Taffy Bolas / TETHER Projector (plasma)
function w_taffy(pal, mat) {
  const b = nb(pal);
  mount(b, 0.42, 0.32, 0.68);
  if (!hz()) {
    b.cbox('cream', 0.46, 0.18, 0.36, 0, 0.04, 0.66, 0.05);
    b.sym((s) => {
      b.tube(s > 0 ? 0xff8ab8 : 0x7ae8ff, 0.075, 0.66, 8, s * 0.22, 0.04, 1.08);
      b.ball(s > 0 ? 0xff8ab8 : 0x7ae8ff, 0.14, 1, s * 0.22, 0.04, 1.44);
      b.torus('cream', 0.14, 0.022, s * 0.22, 0.04, 1.44, H, 0, 0, 8);
    });
    b.gbox(0xffe8a0, 1.6, 0.36, 0.04, 0.04, 0, 0.04, 1.44);
  } else {
    b.cbox('M', 0.48, 0.2, 0.42, 0, 0.06, 0.64, 0.04);
    b.sym((s) => {
      b.cbox('L', 0.1, 0.14, 0.74, s * 0.23, 0.04, 1.12, 0.02);
      b.gball('G', 2.6, 0.11, 1, s * 0.23, 0.04, 1.5);
    });
    b.gbox('G', 2.4, 0.38, 0.035, 0.035, 0, 0.04, 1.48);
  }
  return { group: b.build(mat), muzzle: [0, 0.04, 1.56] };
}

// 7. Frosting Bag / CRYO Jet (flame)
function w_gelato(pal, mat) {
  const b = nb(pal);
  mount(b, 0.32, 0.32, 0.66);
  if (!hz()) {
    b.cone(0xdff6ff, 0.27, 0.96, 12, 0, 0.02, 0.88, H);
    b.torus(0xff8ab8, 0.24, 0.03, 0, 0.02, 0.48, 0, 0, 0, 12);
    b.cone('L', 0.14, 0.26, 8, 0, 0.02, 1.42, -H);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.box('cream', 0.035, 0.035, 0.16, Math.cos(a) * 0.1, 0.02 + Math.sin(a) * 0.1, 1.48);
    }
  } else {
    b.cyl(0x88c8e8, 0.18, 0.18, 0.64, 10, 0, -0.24, 0.56, H);
    b.torus('L', 0.19, 0.024, 0, -0.24, 0.42, 0, 0, 0, 10);
    b.torus('L', 0.19, 0.024, 0, -0.24, 0.7, 0, 0, 0, 10);
    b.tube('M', 0.13, 0.78, 8, 0, 0.02, 0.94);
    b.cone('L', 0.24, 0.32, 6, 0, 0.02, 1.42, -H);
    b.gball('G', 2.4, 0.08, 0, 0, 0.02, 1.52);
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.56] };
}

// 8. Caramel Torch / PLASMA Cutter (flame)
function w_torch(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.32, 0.68);
  if (!hz()) {
    b.cyl(0xd8882a, 0.17, 0.17, 0.56, 10, 0, -0.28, 0.52);
    b.torus('cream', 0.175, 0.022, 0, -0.2, 0.52, H, 0, 0, 10);
    b.tube(0xe8b84a, 0.09, 0.88, 8, 0, 0.04, 1.02);
    b.cyl(0xd8442f, 0.07, 0.07, 0.08, 8, 0, 0.2, 0.62);
    b.tube('K', 0.12, 0.22, 8, 0, 0.04, 1.5);
    b.gball(0x6fd0ff, 2.4, 0.065, 0, 0, 0.04, 1.62);
  } else {
    b.cbox('B', 0.32, 0.22, 0.54, 0, -0.22, 0.48, 0.04);
    b.tube('K', 0.1, 0.96, 8, 0, 0.04, 1.04);
    for (let i = 0; i < 4; i++) b.torus('G', 0.13, 0.02, 0, 0.04, 0.82 + i * 0.2, 0, 0, 0, 8);
    b.cone('L', 0.14, 0.24, 8, 0, 0.04, 1.56, H);
    b.gball('G', 2.8, 0.07, 0, 0, 0.04, 1.66);
  }
  return { group: b.build(mat), muzzle: [0, 0.04, 1.68] };
}

// 9. Pocky Box / SALVO Pod (missile)
function w_pocky(pal, mat) {
  const b = nb(pal);
  mount(b, 0.38, 0.34, 0.66);
  if (!hz()) {
    b.rbox(0xd83a34, 0.46, 0.38, 0.66, 0, 0.06, 0.74, 0.04);
    b.box('cream', 0.48, 0.1, 0.24, 0, 0.16, 0.76);
    for (let i = 0; i < 6; i++) {
      const ox = ((i % 3) - 1) * 0.12, oy = i < 3 ? 0.12 : -0.02;
      b.tube(0xe8c488, 0.032, 0.28, 6, ox, oy, 1.12);
      b.tube(i % 2 ? 0x4a2a1c : 0xff8ab8, 0.036, 0.24, 6, ox, oy, 1.34);
    }
  } else {
    b.cbox('A', 0.48, 0.38, 0.68, 0, 0.06, 0.78, 0.04);
    b.cbox('B', 0.5, 0.08, 0.54, 0, 0.26, 0.76, 0.02);
    for (let i = 0; i < 6; i++) {
      const ox = ((i % 3) - 1) * 0.13, oy = i < 3 ? 0.13 : -0.03;
      b.tube('K', 0.052, 0.14, 7, ox, oy, 1.13);
      b.gball('G', 2.0, 0.028, 0, ox, oy, 1.18);
    }
    b.gbox('G', 2.2, 0.14, 0.05, 0.04, 0, 0.31, 0.98);
  }
  return { group: b.build(mat), muzzle: [0, 0.06, 1.42] };
}

// 10. Sub Roll / WIRE Torpedo (missile)
function w_torpedo(pal, mat) {
  const b = nb(pal);
  mount(b, 0.38, 0.36, 0.76);
  if (!hz()) {
    b.cbox('L', 0.42, 0.14, 0.92, 0, -0.12, 0.88, 0.03);
    b.rbox(0xd89a52, 0.34, 0.28, 1.12, 0, 0.08, 0.98, 0.12);
    b.box(0x7fc24a, 0.36, 0.05, 0.98, 0, 0.06, 0.98);
    b.box(0xd8442f, 0.35, 0.04, 0.92, 0, 0.1, 0.98);
    b.cyl(0xe8b84a, 0.13, 0.13, 0.12, 10, 0.26, 0.02, 0.56, 0, 0, H);
  } else {
    b.cbox('M', 0.4, 0.2, 0.84, 0, 0.2, 0.54, 0.04);
    b.tube('A', 0.2, 1.24, 12, 0, -0.04, 1.04);
    b.cone('B', 0.2, 0.32, 12, 0, -0.04, 1.78, H);
    b.cyl('L', 0.15, 0.15, 0.14, 10, 0.26, 0.02, 0.58, 0, 0, H);
    b.gbox('G', 2.2, 0.06, 0.06, 0.3, 0.26, 0.14, 0.82);
  }
  return { group: b.build(mat), muzzle: [0, -0.02, 1.9] };
}

// 11. Rock Candy / PRISM Beam (laser)
function w_prism(pal, mat) {
  const b = nb(pal);
  mount(b, 0.32, 0.32, 0.68);
  if (!hz()) {
    b.tube('wood', 0.055, 0.86, 6, 0, 0.02, 0.78);
    const cols = [0xff8ab8, 0x7ae8ff, 0xffe07a];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.ball(cols[i % 3], 0.13, 0, Math.cos(a) * 0.11, 0.02 + Math.sin(a) * 0.11, 1.02 + (i % 2) * 0.18, 0.8, 0.8, 1.5);
    }
    for (const s of [-1, 0, 1]) b.cone(cols[s + 1], 0.085, 0.32, 5, s * 0.12, 0.02, 1.52, H, s * 0.18, 0);
  } else {
    b.cbox('M', 0.34, 0.22, 0.62, 0, 0.06, 0.52, 0.04);
    for (let i = 0; i < 3; i++) {
      b.cyl('L', 0.24 - i * 0.03, 0.24 - i * 0.03, 0.06, 3, 0, 0.04, 0.92 + i * 0.24, H);
      b.gcyl('G', 2.4, 0.14 - i * 0.02, 0.14 - i * 0.02, 0.08, 3, 0, 0.04, 0.92 + i * 0.24, H);
    }
    b.gball('G', 3.0, 0.09, 0, 0, 0.04, 1.58);
  }
  return { group: b.build(mat), muzzle: [0, 0.04, 1.64] };
}

// 12. Glaze Torch / SWEEP Laser (laser)
function w_brule(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.3, 0.68);
  if (!hz()) {
    b.cyl('wood', 0.065, 0.075, 0.68, 8, 0, 0.02, 0.72, H);
    b.cbox(0xd8882a, 0.52, 0.12, 0.24, 0, 0.02, 1.28, 0.03);
    b.gbox(0xffe07a, 2.0, 0.46, 0.05, 0.08, 0, 0.02, 1.42);
    b.cyl(0xd8442f, 0.12, 0.12, 0.34, 8, 0, -0.22, 0.56, H);
  } else {
    b.cbox('A', 0.36, 0.2, 0.64, 0, 0.08, 0.54, 0.04);
    b.cbox('K', 0.54, 0.14, 0.44, 0, 0.04, 1.18, 0.03);
    for (let i = -2; i <= 2; i++) b.box('L', 0.03, 0.2, 0.3, i * 0.1, 0.04, 1.14);
    b.gbox('G', 2.8, 0.46, 0.04, 0.06, 0, 0.04, 1.42);
  }
  return { group: b.build(mat), muzzle: [0, 0.04, 1.48] };
}

// 13. Pinball Plunger / BANK Rail (rail)
function w_pinball(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.32, 0.72);
  if (!hz()) {
    b.cbox(0x3a4a8a, 0.38, 0.18, 1.05, 0, -0.02, 0.94, 0.03);
    b.sym((s) => b.box(0xffd84a, 0.05, 0.12, 1.02, s * 0.18, 0.08, 0.94));
    for (let i = 0; i < 4; i++) b.torus('L', 0.09, 0.018, 0, 0.06, 0.52 + i * 0.11, 0, 0, 0, 8);
    b.ball(0xe8eef6, 0.12, 1, 0, 0.08, 1.24);
    b.cyl(0xd8442f, 0.11, 0.11, 0.08, 10, 0, 0.2, 0.62);
  } else {
    b.cbox('M', 0.36, 0.2, 0.64, 0, 0.08, 0.5, 0.04);
    b.sym((s) => {
      b.box('L', 0.06, 0.1, 1.06, s * 0.14, 0.04, 1.12);
      b.box('W', 0.08, 0.14, 0.18, s * 0.17, 0.04, 1.56, 0, s * -0.25, 0);
    });
    b.gbox('G', 2.4, 0.05, 0.04, 0.92, 0, 0.04, 1.12);
  }
  return { group: b.build(mat), muzzle: [0, 0.04, 1.68] };
}

// 14. Cinnamon Stick / GAUSS Stake (rail)
function w_gauss(pal, mat) {
  const b = nb(pal);
  mount(b, 0.34, 0.34, 0.74);
  if (!hz()) {
    for (const [ox, oy] of [[-0.08, 0.06], [0.08, 0.06], [0, -0.06]]) {
      b.tube(0x9a4a24, 0.075, 1.28, 8, ox, oy, 1.08);
      b.tube(0x5a2812, 0.042, 1.3, 6, ox, oy, 1.09);
    }
    b.torus('cream', 0.18, 0.025, 0, 0.02, 0.74, 0, 0, 0, 10);
    b.torus('cream', 0.18, 0.025, 0, 0.02, 1.32, 0, 0, 0, 10);
  } else {
    b.cbox('A', 0.36, 0.2, 0.66, 0, 0.18, 0.46, 0.04);
    b.tube('K', 0.09, 1.32, 8, 0, 0.02, 1.14);
    for (let i = 0; i < 5; i++) {
      b.torus(0xd8883a, 0.16, 0.026, 0, 0.02, 0.72 + i * 0.22, 0, 0, 0, 10);
    }
    b.gbox('G', 2.4, 0.04, 0.04, 1.1, 0, 0.14, 1.14);
  }
  return { group: b.build(mat), muzzle: [0, 0.02, 1.82] };
}

// 15. Espresso Tamper / MAGNUM Six (bullet)
function w_magnum(pal, mat) {
  const b = nb(pal);
  mount(b, 0.3, 0.32, 0.64);
  if (!hz()) {
    b.cyl('wood', 0.08, 0.095, 0.48, 8, 0, 0.02, 0.44, H);
    b.cyl('L', 0.22, 0.22, 0.28, 12, 0, 0.04, 0.82, H);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.cyl(0x3a2418, 0.045, 0.045, 0.3, 6, Math.cos(a) * 0.13, 0.04 + Math.sin(a) * 0.13, 0.82, H);
    }
    b.tube('L', 0.085, 0.62, 8, 0, 0.08, 1.24);
    b.cyl(0xe8b84a, 0.13, 0.11, 0.12, 10, 0, 0.08, 1.56, H);
  } else {
    b.cyl('B', 0.22, 0.22, 0.32, 10, 0, 0.02, 0.72, H);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.cyl('K', 0.05, 0.05, 0.34, 6, Math.cos(a) * 0.13, 0.02 + Math.sin(a) * 0.13, 0.72, H);
    }
    b.cbox('L', 0.14, 0.22, 0.86, 0, 0.08, 1.26, 0.03);
    b.tube('K', 0.065, 0.88, 8, 0, 0.06, 1.28);
  }
  return { group: b.build(mat), muzzle: [0, 0.08, 1.7] };
}

// 16. Pizza Wheel / RIPPER Disc (bullet)
function w_cutter(pal, mat) {
  const group = new THREE.Group();
  const b = nb(pal);
  mount(b, 0.34, 0.3, 0.68);
  b.sym((s) => b.cbox(hz() ? 'A' : 'tomato', 0.07, 0.14, 0.78, s * 0.16, 0.02, 0.92, 0.02));
  b.axle('K', 0.07, 0.38, 8, 0, 0.02, 1.26);
  group.add(b.build(mat));
  const sb = nb(pal);
  sb.ao = 0;
  sb.cyl('L', 0.34, 0.34, 0.045, 16, 0, 0, 0, 0, 0, H);
  sb.torus(hz() ? 'W' : 'cream', 0.22, 0.022, 0, 0, 0, 0, H, 0, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    sb.box(hz() ? 'G' : 'L', 0.04, 0.09, 0.09, 0, Math.cos(a) * 0.34, Math.sin(a) * 0.34, a, 0, 0);
  }
  const disc = sb.build(mat);
  disc.position.set(0, 0.02, 1.26);
  group.add(disc);
  return { group, muzzle: [0, 0.02, 1.62], spin: disc };
}

export const NEW_WEAPON_BUILDERS = {
  w_canister, w_bunker, w_siegegun,
  w_taro, w_custard, w_taffy,
  w_gelato, w_torch,
  w_pocky, w_torpedo,
  w_prism, w_brule,
  w_pinball, w_gauss,
  w_magnum, w_cutter,
};
