// @ts-check
// Bespoke 3D Cozy (Market) and War (Horror) models for the 12 new back weapons/rigs and 9 species back units.
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const hz = () => Theme.idx === 1;
const nb = (pal) => new Builder(pal);
const bolts = (b, pts, key = 'L', s = 0.05) => { for (const [x, y, z] of pts) b.box(key, s, s, s, x, y, z); };

// Shared flush rear mounting bracket that seats cleanly on every species core's packPlate (z ~ -0.02..-0.34).
function backBase(b, w = 0.72, h = 0.34, y = 0.46) {
  b.cbox('M', w, h, 0.32, 0, y, -0.18, 0.05);
  b.sym((s) => bolts(b, [[s * (w * 0.42), y + h * 0.28, -0.04], [s * (w * 0.42), y - h * 0.28, -0.04]]));
}

// 1. Fondue Fountain / ION Cannon (sweeping shoulder mega-beam)
function b_ion(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.76, 0.38, 0.48);
  if (!hz()) {
    // Copper warming pot + 3 cascading chocolate tiers + over-shoulder pouring spout
    b.cyl(0xc87438, 0.36, 0.3, 0.34, 12, 0, 0.74, -0.36);
    b.torus(0xe8b84a, 0.36, 0.03, 0, 0.9, -0.36, 0, 0, 0, 10);
    for (let i = 0; i < 3; i++) {
      const r = 0.28 - i * 0.055, y = 1.06 + i * 0.2;
      b.cyl(0x5a2e18, r * 0.85, r, 0.12, 10, 0, y, -0.36);
      b.torus(0x7a3e20, r, 0.026, 0, y - 0.05, -0.36, 0, 0, 0, 10);
    }
    b.cyl(0xe8b84a, 0.065, 0.08, 0.72, 8, 0, 1.52, -0.06, H * 0.92);
    b.torus(0x7a3e20, 0.09, 0.025, 0, 1.55, 0.26, H, 0, 0, 8);
    b.gball(0xffb44a, 1.8, 0.075, 0, 0, 1.55, 0.28);
  } else {
    b.cbox('A', 0.56, 0.72, 0.44, 0, 0.92, -0.38, 0.06);
    for (let i = 0; i < 3; i++) b.box('K', 0.62, 0.05, 0.32, 0, 0.72 + i * 0.2, -0.42);
    b.cbox('M', 0.28, 0.26, 0.86, 0, 1.48, -0.06, 0.04);
    for (let i = 0; i < 3; i++) b.gtorus('G', 2.4, 0.15, 0.022, 0, 1.48, 0.04 + i * 0.14, H, 0, 0, 8);
    b.gtube('G', 2.6, 0.06, 0.22, 8, 0, 1.48, 0.36);
  }
  return { group: b.build(mat), ports: [[0, 1.5, 0.34]] };
}

// 2. Cannoli Twin / RAIL Cannon (2-charge over-shoulder piercing rail)
function b_railpack(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.78, 0.36, 0.48);
  if (!hz()) {
    b.cbox('wood', 0.68, 0.42, 0.34, 0, 0.88, -0.34, 0.05);
    b.sym((s) => {
      b.tube(0xd89a4a, 0.12, 0.88, 10, s * 0.2, 1.38, -0.02, 0.09);
      b.cyl(0xfff8ea, 0.095, 0.095, 0.92, 8, s * 0.2, 1.38, -0.02, H);
      b.ball(0x98d86a, 0.055, 0, s * 0.2, 1.38, 0.44);
      b.torus(0x7a3e20, 0.125, 0.018, s * 0.2, 1.38, 0.18, H, 0, 0, 8);
    });
  } else {
    b.cbox('K', 0.64, 0.56, 0.4, 0, 0.92, -0.36, 0.05);
    b.sym((s) => {
      b.box('A', 0.13, 0.07, 0.96, s * 0.2, 1.47, 0.0);
      b.box('A', 0.13, 0.07, 0.96, s * 0.2, 1.33, 0.0);
      b.gbox('G', 2.4, 0.04, 0.05, 0.88, s * 0.2, 1.4, 0.02);
      b.cbox('L', 0.15, 0.18, 0.12, s * 0.2, 1.4, -0.34, 0.02);
    });
  }
  return { group: b.build(mat), ports: [[-0.2, 1.4, 0.46], [0.2, 1.4, 0.46]] };
}

// 3. Pepper Grinder / VULCAN Pod (shoulder tracking rotary)
function b_gatturret(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.72, 0.36, 0.46);
  if (!hz()) {
    b.lathe(0x6a4024, [[0, 0], [0.28, 0.04], [0.24, 0.28], [0.2, 0.62], [0.25, 0.82], [0, 0.86]], 10, 0, 0.62, -0.34);
    b.cyl(0xdff4ff, 0.21, 0.21, 0.26, 10, 0, 1.02, -0.34);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.ball(i % 2 ? 0x2c201c : 0xc85a38, 0.045, 0, Math.cos(a) * 0.12, 1.02, -0.34 + Math.sin(a) * 0.12); }
    b.cyl(0xe8b84a, 0.04, 0.04, 0.22, 6, 0, 1.56, -0.34);
    b.box(0xe8b84a, 0.28, 0.035, 0.05, 0.1, 1.65, -0.34);
    b.tube(0xe8b84a, 0.09, 0.56, 8, 0, 1.38, 0.02);
  } else {
    b.cyl('B', 0.3, 0.3, 0.44, 10, 0, 0.84, -0.38, 0, 0, H);
    b.cbox('A', 0.38, 0.32, 0.42, 0, 1.34, -0.22, 0.04);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.cyl('L', 0.026, 0.026, 0.68, 5, Math.cos(a) * 0.085, 1.34 + Math.sin(a) * 0.085, 0.18, H);
    }
    b.torus('K', 0.11, 0.022, 0, 1.34, 0.42, H, 0, 0, 8);
    b.gbox('G', 2.2, 0.14, 0.05, 0.04, 0, 1.52, -0.04);
  }
  return { group: b.build(mat), ports: [[0, 1.36, 0.48]] };
}

// 4. Taffy Winch / HARPOON Winch (heavy tow-cable & cluster yank)
function b_grapple(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.72, 0.36, 0.46);
  b.sym((s) => b.cbox(hz() ? 'A' : 0xc87438, 0.1, 0.62, 0.44, s * 0.3, 0.94, -0.36, 0.03));
  b.cyl(hz() ? 'K' : 0xff8ac4, 0.24, 0.24, 0.48, 12, 0, 0.94, -0.36, 0, 0, H);
  for (let i = -2; i <= 2; i++) b.torus(hz() ? 'L' : (i % 2 ? 0x9ef0d0 : 0xffb8dc), 0.245, 0.024, i * 0.08, 0.94, -0.36, 0, H, 0, 10);
  if (!hz()) {
    b.cyl(0xfff8ea, 0.045, 0.045, 0.42, 6, 0, 1.32, -0.14, H * 0.8);
    b.torus(0xff5a6a, 0.11, 0.032, 0, 1.42, 0.08, 0, H, 0, 8);
  } else {
    b.tube('K', 0.08, 0.44, 6, 0, 1.32, -0.1);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.cone('L', 0.04, 0.22, 4, Math.cos(a) * 0.09, 1.32 + Math.sin(a) * 0.09, 0.18, H * 0.85); }
    b.gball('G', 2.2, 0.06, 0, 0, 1.32, 0.12);
  }
  return { group: b.build(mat), ports: [[0, 1.34, 0.14]] };
}

// 5. Churro Roller / NAPALM Carpet (vector fire-wall glider)
function b_carpet(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.78, 0.36, 0.46);
  if (!hz()) {
    b.cbox('woodD', 0.72, 0.5, 0.36, 0, 0.86, -0.36, 0.05, -0.22);
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * 0.19, y = 1.12 + Math.floor(i / 3) * 0.18;
      b.cyl(0xd88c3a, 0.065, 0.065, 0.56, 6, x, y, -0.38, -0.35);
      b.ball(0x5a2e18, 0.068, 0, x, y + 0.24, -0.47);
    }
    b.cyl(0x5a2e18, 0.14, 0.12, 0.18, 8, 0, 0.72, -0.58);
  } else {
    b.cbox('A', 0.68, 0.64, 0.4, 0, 0.94, -0.38, 0.05);
    b.sym((s) => b.tbox('B', 0.34, 0.06, 0.34, 0.4, 0.6, s * 0.48, 1.18, -0.4, 0, 0, s * -0.25));
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * 0.18, y = 0.84 + Math.floor(i / 3) * 0.28;
      b.cyl('K', 0.068, 0.068, 0.42, 7, x, y, -0.46, H * 0.8);
      b.gcyl('R', 2.2, 0.055, 0.055, 0.06, 6, x, y + 0.06, -0.62, H * 0.8);
    }
  }
  return { group: b.build(mat), ports: [[0, 1.36, -0.44]] };
}

// 6. Sorbet Scoop / CRYO Barrage (5-canister frost saturation cluster)
function b_cryobomb(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.76, 0.36, 0.46);
  const cols = [0x9ae8ff, 0xff9ac8, 0xc8f69a, 0xffe48a, 0xc8b4ff];
  if (!hz()) {
    b.cbox(0xd8e8f4, 0.74, 0.48, 0.44, 0, 0.86, -0.38, 0.06);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU, x = Math.cos(a) * 0.2, z = -0.38 + Math.sin(a) * 0.13;
      b.ball(cols[i], 0.14, 1, x, 1.18, z);
      b.torus(0xffffff, 0.13, 0.022, x, 1.1, z, 0, 0, 0, 8);
    }
    b.ball('leaf', 0.07, 0, 0, 1.34, -0.38, 1.5, 0.4, 1);
  } else {
    b.cbox('M', 0.7, 0.46, 0.44, 0, 0.82, -0.38, 0.05);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU, x = Math.cos(a) * 0.2, z = -0.38 + Math.sin(a) * 0.13;
      b.cyl('A', 0.085, 0.095, 0.48, 8, x, 1.24, z, -0.18);
      b.gtorus('G', 2.4, 0.09, 0.018, x, 1.44, z - 0.04, 0, 0, 0, 8);
    }
  }
  return { group: b.build(mat), ports: [[0, 1.42, -0.38]] };
}

// 7. Pretzel Stake / GRAVITY Pylon (magnetic grouping stake)
function b_tether(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.7, 0.36, 0.46);
  if (!hz()) {
    b.cyl('wood', 0.24, 0.28, 0.56, 10, 0, 0.82, -0.36);
    b.torus('L', 0.26, 0.025, 0, 0.98, -0.36, 0, 0, 0, 10);
    b.cyl(0x9a5422, 0.055, 0.065, 0.88, 7, 0, 1.3, -0.36);
    b.sym((s) => b.torus(0x9a5422, 0.16, 0.042, s * 0.11, 1.58, -0.36, H, 0, 0, 10));
    for (let i = 0; i < 5; i++) b.box(0xffffff, 0.032, 0.032, 0.032, (i - 2) * 0.07, 1.62 + (i % 2) * 0.06, -0.31);
  } else {
    b.cbox('A', 0.48, 0.56, 0.38, 0, 0.84, -0.36, 0.05);
    b.cyl('K', 0.07, 0.09, 0.92, 8, 0, 1.32, -0.36);
    for (let i = 0; i < 3; i++) b.gtorus('G', 2.4, 0.2 - i * 0.025, 0.026, 0, 1.24 + i * 0.2, -0.36, 0, 0, 0, 10);
    b.gball('G', 2.8, 0.1, 1, 0, 1.78, -0.36);
  }
  return { group: b.build(mat), ports: [[0, 1.68, -0.36]] };
}

// 8. Pop-Top Rack / FLAK Battery (passive shot-zapper + quad airburst)
function b_flak(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.76, 0.36, 0.46);
  if (!hz()) {
    b.cbox('wood', 0.68, 0.46, 0.44, 0, 0.84, -0.38, 0.04);
    b.box('tomato', 0.7, 0.12, 0.46, 0, 0.88, -0.38);
    const bc = [0x6fd0ff, 0xff7a5a, 0x8dff6a, 0xffd84a];
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 ? 1 : -1) * 0.17, z = -0.38 + (i < 2 ? 0.1 : -0.1);
      b.cyl(bc[i], 0.095, 0.105, 0.42, 8, x, 1.16, z);
      b.cyl(0xe8b84a, 0.065, 0.065, 0.06, 8, x, 1.4, z);
    }
  } else {
    b.cbox('A', 0.66, 0.56, 0.42, 0, 0.9, -0.38, 0.05);
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 ? 1 : -1) * 0.17, y = 0.88 + (i < 2 ? 0.18 : -0.06);
      b.tube('K', 0.075, 0.42, 7, x, y + 0.36, -0.44, 0.05);
    }
    b.cyl('L', 0.18, 0.06, 0.07, 10, 0, 1.46, -0.32, -0.5);
    b.gball('G', 2.2, 0.055, 0, 0, 1.5, -0.28);
  }
  return { group: b.build(mat), ports: [[-0.17, 1.38, -0.38], [0.17, 1.38, -0.38]] };
}

// 9. Popcorn Hopper / SLAM Thrusters (ballistic jump-jet slam)
function b_jetslam(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.82, 0.42, 0.5);
  const ports = [];
  if (!hz()) {
    b.cbox('cream', 0.68, 0.64, 0.42, 0, 0.96, -0.38, 0.05);
    for (let i = -1; i <= 1; i++) b.box('tomato', 0.11, 0.62, 0.44, i * 0.22, 0.96, -0.38);
    for (let i = 0; i < 7; i++) b.ball(i % 2 ? 0xffe48a : 0xfff8dc, 0.12, 0, ((i % 3) - 1) * 0.18, 1.34 + (i % 2) * 0.07, -0.38 + (i < 3 ? 0.08 : -0.08));
    b.sym((s) => {
      b.cone(0xe8b84a, 0.18, 0.36, 9, s * 0.28, 0.44, -0.5, Math.PI - 0.35);
      b.gball(0xffb44a, 2.0, 0.1, 0, s * 0.28, 0.28, -0.56);
      ports.push([s * 0.28, 0.26, -0.58]);
    });
  } else {
    b.cbox('A', 0.78, 0.58, 0.38, 0, 0.92, -0.34, 0.05);
    b.sym((s) => {
      b.cbox('B', 0.24, 0.68, 0.36, s * 0.34, 0.94, -0.44, 0.04, 0, 0, s * -0.14);
      b.cyl('K', 0.13, 0.24, 0.42, 9, s * 0.34, 0.44, -0.54, 0.45);
      b.gcyl('G', 2.4, 0.09, 0.18, 0.2, 8, s * 0.34, 0.28, -0.62, 0.45);
      ports.push([s * 0.34, 0.24, -0.66]);
    });
  }
  return { group: b.build(mat), ports };
}

// 10. Sushi Conveyor / AUTO-LOADER Rig (reload + belted munitions overdrive)
function b_autoload(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.8, 0.38, 0.48);
  if (!hz()) {
    b.cbox(0x2a2422, 0.86, 0.24, 0.42, 0, 0.96, -0.38, 0.08);
    b.torus(0xc84432, 0.34, 0.055, 0, 0.96, -0.38, H, 0, 0, 12);
    const tops = [0xff7a5a, 0xffd84a, 0xe84a5a];
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.26;
      b.cyl(0xdff4ff, 0.1, 0.08, 0.04, 8, x, 1.12, -0.38);
      b.rbox(0xfff8ea, 0.11, 0.06, 0.07, x, 1.16, -0.38, 0.02);
      b.rbox(tops[i], 0.12, 0.035, 0.075, x, 1.2, -0.38, 0.015);
    }
  } else {
    b.cbox('A', 0.82, 0.56, 0.42, 0, 0.92, -0.38, 0.05);
    b.sym((s) => {
      b.cyl('B', 0.18, 0.18, 0.36, 9, s * 0.24, 1.24, -0.38, H);
      for (let i = 0; i < 4; i++) b.box('L', 0.14, 0.045, 0.08, s * (0.28 + i * 0.04), 0.96 - i * 0.09, -0.22);
    });
    b.gbox('G', 2.2, 0.36, 0.06, 0.04, 0, 0.94, -0.6);
  }
  return { group: b.build(mat), ports: [[0, 1.18, -0.38]] };
}

// 11. Dim Sum Basket / FUNNEL Pod (4 orbiting laser-funnel bits)
function b_bitrack(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.78, 0.38, 0.48);
  const ports = [];
  b.cbox(hz() ? 'M' : 'woodD', 0.74, 0.72, 0.3, 0, 0.98, -0.32, 0.04);
  for (let i = 0; i < 4; i++) {
    const sx = (i % 2 ? 1 : -1) * 0.23, sy = i < 2 ? 1.18 : 0.78;
    if (!hz()) {
      b.cyl(0xd8a868, 0.15, 0.15, 0.14, 10, sx, sy, -0.48, H);
      b.torus(0xb88444, 0.15, 0.02, sx, sy, -0.54, H, 0, 0, 10);
      b.ball(0xfff8ea, 0.075, 0, sx, sy, -0.55);
    } else {
      b.cyl('A', 0.14, 0.08, 0.2, 6, sx, sy, -0.5, H);
      b.gball('G', 2.4, 0.065, 0, sx, sy, -0.6);
    }
    ports.push([sx, sy, -0.56]);
  }
  return { group: b.build(mat), ports };
}

// 12. Matcha Whisk / RESONANCE Mast (status amp & contagion aura)
function b_amp(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.72, 0.36, 0.46);
  if (!hz()) {
    b.lathe(0x3a5a3c, [[0, 0], [0.24, 0.03], [0.3, 0.2], [0.28, 0.34], [0, 0.32]], 10, 0, 0.62, -0.36);
    b.cyl(0x88d468, 0.24, 0.24, 0.04, 10, 0, 0.92, -0.36);
    b.cyl(0xd8b46a, 0.075, 0.09, 0.34, 8, 0, 1.12, -0.36);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      b.cyl(0xe6c882, 0.014, 0.014, 0.42, 4, Math.cos(a) * 0.13, 1.46, -0.36 + Math.sin(a) * 0.13, 0, 0, Math.cos(a) * -0.18);
    }
    b.torus(0x2a2422, 0.09, 0.016, 0, 1.26, -0.36, 0, 0, 0, 8);
  } else {
    b.cbox('A', 0.54, 0.44, 0.36, 0, 0.8, -0.36, 0.05);
    b.sym((s) => b.cbox('L', 0.08, 0.76, 0.1, s * 0.18, 1.38, -0.36, 0.02));
    b.gball('G', 2.6, 0.11, 1, 0, 1.42, -0.36);
    b.gtorus('G', 2.2, 0.24, 0.02, 0, 1.42, -0.36, H, 0, 0, 10);
  }
  return { group: b.build(mat), ports: [[0, 1.62, -0.36]] };
}

// ---- 9 Bespoke Species Back Models (replacing generic primitive switch) ----

function b_thorns(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.74, 0.34, 0.46);
  if (!hz()) {
    b.ball(0x3a6428, 0.44, 1, 0, 1.02, -0.32, 0.95, 1.15, 0.55);
    b.ball(0xa8e068, 0.38, 1, 0, 1.02, -0.38, 0.92, 1.1, 0.45);
    b.ball(0x6a3e22, 0.22, 1, 0, 0.98, -0.48);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.cone(0x8fd05a, 0.055, 0.24, 4, Math.cos(a) * 0.42, 1.02 + Math.sin(a) * 0.46, -0.36, 0, 0, a - H); }
  } else {
    b.cbox('A', 0.74, 0.74, 0.32, 0, 1.02, -0.34, 0.06);
    for (let i = 0; i < 9; i++) b.cone('L', 0.055, 0.26, 4, ((i % 3) - 1) * 0.22, 0.8 + Math.floor(i / 3) * 0.22, -0.56, -H);
    b.gtorus('G', 2.2, 0.28, 0.02, 0, 1.02, -0.5, H, 0, 0, 8);
  }
  return { group: b.build(mat) };
}

function b_cleanse(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.76, 0.34, 0.46);
  if (!hz()) {
    for (let i = 0; i < 2; i++) {
      const y = 0.82 + i * 0.28;
      b.cyl(0xd4a464, 0.4, 0.4, 0.24, 12, 0, y, -0.38);
      b.torus(0xa8783c, 0.41, 0.025, 0, y + 0.1, -0.38, 0, 0, 0, 12);
    }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.ball(0xfff8ea, 0.13, 0, Math.cos(a) * 0.16, 1.28, -0.38 + Math.sin(a) * 0.16, 1, 0.75, 1); }
  } else {
    b.sym((s) => {
      b.cyl('A', 0.2, 0.2, 0.68, 10, s * 0.22, 0.98, -0.38);
      b.tube('L', 0.09, 0.22, 8, s * 0.22, 1.4, -0.38);
      b.gcyl('G', 2.2, 0.205, 0.205, 0.08, 10, s * 0.22, 1.1, -0.38);
    });
  }
  return { group: b.build(mat) };
}

function b_copy(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.7, 0.34, 0.46);
  if (!hz()) {
    b.sym((s) => b.ball(0xe6b862, 0.3, 1, s * 0.14, 1.0, -0.36, 0.85, 1.1, 0.7));
    b.box(0xfffbe8, 0.26, 0.46, 0.03, 0, 1.32, -0.36, 0.08);
    b.box('tomato', 0.28, 0.05, 0.035, 0, 1.52, -0.36, 0.08);
  } else {
    b.cbox('A', 0.62, 0.56, 0.34, 0, 0.92, -0.36, 0.05);
    b.sym((s) => { b.cyl('L', 0.028, 0.028, 0.54, 5, s * 0.2, 1.44, -0.36); b.gtorus('G', 2.4, 0.12, 0.02, s * 0.2, 1.56, -0.36, H, 0, 0, 8); });
  }
  return { group: b.build(mat) };
}

function b_mochi(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.74, 0.34, 0.46);
  if (!hz()) {
    b.cyl('wood', 0.035, 0.035, 1.05, 6, 0, 1.12, -0.36);
    const mc = [0xc8f0b8, 0xfff8ea, 0xffb8d4];
    for (let i = 0; i < 3; i++) b.ball(mc[i], 0.34 - i * 0.04, 1, 0, 0.78 + i * 0.3, -0.36, 1.05, 0.68, 1.05);
    b.ball(0xff9438, 0.11, 0, 0, 1.62, -0.36);
  } else {
    for (let i = 0; i < 3; i++) {
      b.cyl('A', 0.34 - i * 0.04, 0.34 - i * 0.04, 0.18, 10, 0, 0.8 + i * 0.28, -0.36);
      b.gtorus('G', 2.2, 0.35 - i * 0.04, 0.02, 0, 0.8 + i * 0.28, -0.36, 0, 0, 0, 10);
    }
  }
  return { group: b.build(mat) };
}

function b_syrup(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.72, 0.34, 0.46);
  if (!hz()) {
    b.lathe(0x9a4e1c, [[0, 0], [0.32, 0.04], [0.36, 0.36], [0.2, 0.68], [0.14, 0.88], [0, 0.9]], 12, 0, 0.62, -0.36);
    b.cyl(0xe8b84a, 0.16, 0.16, 0.1, 8, 0, 1.54, -0.36);
    b.torus(0x9a4e1c, 0.16, 0.036, 0.34, 1.12, -0.36, 0, 0, 0, 8);
    b.ball(0xffc84a, 0.09, 0, 0, 1.06, -0.68, 1.1, 1.3, 0.4);
  } else {
    b.cyl('A', 0.32, 0.34, 0.72, 10, 0, 0.98, -0.38);
    b.gcyl('G', 2.2, 0.26, 0.26, 0.24, 10, 0, 0.98, -0.44);
    b.torus('L', 0.28, 0.03, 0, 1.42, -0.38, 0, 0, 0, 10);
  }
  return { group: b.build(mat) };
}

function b_income(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.72, 0.34, 0.46);
  if (!hz()) {
    b.cyl(0xdff4ff, 0.34, 0.32, 0.64, 12, 0, 0.94, -0.36);
    b.cyl(0xe8b84a, 0.36, 0.36, 0.09, 12, 0, 1.3, -0.36);
    b.box('K', 0.22, 0.03, 0.05, 0, 1.36, -0.36);
    b.torus('tomato', 0.35, 0.025, 0, 1.14, -0.36, 0, 0, 0, 10);
    for (let i = 0; i < 5; i++) b.cyl(0xffd84a, 0.11, 0.11, 0.04, 8, ((i % 3) - 1) * 0.11, 0.78 + i * 0.07, -0.36, 0.3, 0, i * 0.2);
  } else {
    b.cbox('A', 0.64, 0.56, 0.38, 0, 0.9, -0.36, 0.05);
    b.cone('B', 0.28, 0.28, 8, 0, 1.34, -0.36, Math.PI);
    b.gtorus('G', 2.2, 0.26, 0.022, 0, 1.46, -0.36, 0, 0, 0, 8);
  }
  return { group: b.build(mat) };
}

function b_taunt(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.8, 0.36, 0.46);
  if (!hz()) {
    b.cbox('L', 0.84, 0.1, 0.44, 0, 0.68, -0.38, 0.03);
    for (let i = -2; i <= 2; i++) b.torus('L', 0.2, 0.022, i * 0.16, 0.88, -0.38, 0, H, 0, 8);
    for (let i = -1; i <= 1; i++) {
      b.rbox('crust', 0.09, 0.46, 0.38, i * 0.24, 1.04, -0.38, 0.03);
      b.rbox('toast', 0.1, 0.38, 0.32, i * 0.24, 1.04, -0.38, 0.02);
    }
  } else {
    b.cbox('A', 0.96, 0.88, 0.2, 0, 1.04, -0.36, 0.05);
    b.sym((s) => b.cbox('B', 0.18, 0.82, 0.26, s * 0.34, 1.04, -0.38, 0.04));
    b.gbox('G', 2.2, 0.42, 0.06, 0.04, 0, 1.24, -0.48);
  }
  return { group: b.build(mat) };
}

function b_cover(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.8, 0.36, 0.46);
  if (!hz()) {
    b.rbox(0xb06a2a, 0.88, 0.72, 0.22, 0, 1.0, -0.34, 0.05);
    b.rbox(0xfffbe8, 0.9, 0.12, 0.25, 0, 1.32, -0.34, 0.04);
    b.sym((s) => { b.cyl(0xfffbe8, 0.065, 0.065, 0.7, 7, s * 0.42, 1.0, -0.42); b.torus('tomato', 0.07, 0.018, s * 0.42, 1.14, -0.42, 0, 0, 0, 7); });
  } else {
    for (let i = -1; i <= 1; i++) b.cbox(i ? 'B' : 'A', 0.32, 0.78, 0.22, i * 0.28, 1.02, -0.34 - Math.abs(i) * 0.05, 0.04);
    b.gbox('G', 2.0, 0.56, 0.05, 0.04, 0, 1.26, -0.46);
  }
  return { group: b.build(mat) };
}

function b_mirror(pal, mat) {
  const b = nb(pal);
  backBase(b, 0.74, 0.34, 0.46);
  if (!hz()) {
    b.cyl(0xbfe8f4, 0.46, 0.42, 0.12, 12, 0, 1.06, -0.34, H);
    b.torus(0xfffbe8, 0.45, 0.045, 0, 1.06, -0.34, 0, 0, 0, 12);
    b.gball(0xffffff, 1.8, 0.16, 1, 0, 1.06, -0.42);
  } else {
    b.cyl('A', 0.46, 0.34, 0.18, 8, 0, 1.06, -0.36, H);
    b.gtorus('G', 2.4, 0.38, 0.028, 0, 1.06, -0.45, 0, 0, 0, 8);
    b.gball('G', 2.6, 0.12, 1, 0, 1.06, -0.46);
  }
  return { group: b.build(mat) };
}

export const NEW_BACK_BUILDERS = {
  b_ion, b_railpack, b_gatturret, b_grapple, b_carpet, b_cryobomb,
  b_tether, b_flak, b_jetslam, b_autoload, b_bitrack, b_amp,
};

export const SPECIES_BACK_BUILDERS = {
  b_thorns, b_cleanse, b_copy, b_mochi, b_syrup, b_income, b_taunt, b_cover, b_mirror,
};
