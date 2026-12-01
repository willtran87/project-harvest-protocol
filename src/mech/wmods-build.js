// @ts-check
// Procedural 3D models for all 20 Seasonings / Weapon Mods (`m_*`):
//   Market (Cozy): culinary shakers, jars, dippers, piping tips, skewers, bottles and service bells.
//   War (Horror): tactical weapon-rail modules, bolt carriers, coils, cryo sleeves, drums and collimators.
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const hz = () => Theme.idx === 1;
const nb = (pal) => new Builder(pal);

/** Common compact rail clamp base for War-layer weapon attachments. */
function railBase(b, w = 0.44, d = 0.56) {
  b.cbox('K', w, 0.12, d, 0, -0.22, 0, 0.025);
  b.sym((s) => {
    b.box('M', 0.06, 0.08, d * 0.86, s * (w * 0.46), -0.15, 0);
    b.box('L', 0.05, 0.05, 0.05, s * (w * 0.48), -0.22, d * 0.3);
    b.box('L', 0.05, 0.05, 0.05, s * (w * 0.48), -0.22, -d * 0.3);
  });
}

/** Common glass/ceramic spice jar helper for Market-layer seasonings. */
function spiceJar(b, fillCol, lidCol, r = 0.24, h = 0.42) {
  b.cyl(0xfffaf0, r, r * 0.94, h, 10, 0, 0, 0);
  b.cyl(fillCol, r * 0.86, r * 0.82, h * 0.72, 10, 0, -h * 0.08, 0);
  b.torus(0xe6dcc8, r * 0.98, 0.025, 0, h * 0.46, 0, H, 0, 0, 10);
  b.cyl(lidCol, r * 0.92, r * 0.96, 0.11, 10, 0, h * 0.56, 0);
}

// 1. Thick Cut / Heavy Bolt
function m_heavy(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.48, 0.64);
    b.cbox('M', 0.42, 0.28, 0.58, 0, -0.02, 0, 0.04);
    b.cyl('L', 0.13, 0.13, 0.72, 8, 0, 0.04, 0.04, H);
    for (let i = -1; i <= 1; i++) b.torus('K', 0.145, 0.024, 0, 0.04, i * 0.18, 0, 0, 0, 8);
    b.gbox('G', 2.0, 0.08, 0.05, 0.36, 0, 0.15, 0);
  } else {
    b.cbox(0x9c6838, 0.58, 0.12, 0.46, 0, -0.18, 0, 0.04);
    b.rbox(0xd87a42, 0.42, 0.24, 0.32, -0.03, 0.02, 0, 0.06);
    b.rbox(0xfff4dc, 0.36, 0.18, 0.26, -0.03, 0.03, 0, 0.04);
    b.ball(0xffd84a, 0.09, 0, 0.04, 0.16, 0.02, 1.2, 0.5, 1.2);
    b.ball(0x6fb04a, 0.055, 0, -0.08, 0.17, -0.04, 1.5, 0.4, 1);
  }
  return { group: b.build(mat) };
}

// 2. Fine Mince / Hair Trigger
function m_rapid(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.4, 0.58);
    b.cbox('A', 0.3, 0.22, 0.48, 0, -0.04, 0, 0.03);
    for (let i = 0; i < 3; i++) b.cyl('L', 0.045, 0.045, 0.56, 6, (i - 1) * 0.09, 0.12, 0.04, H);
    b.gbox('G', 2.2, 0.22, 0.04, 0.08, 0, 0.1, -0.18);
  } else {
    b.cbox(0x7c4e28, 0.24, 0.1, 0.16, 0, 0.24, 0, 0.03);
    b.sym((s) => b.cyl(0x7c4e28, 0.05, 0.06, 0.22, 6, s * 0.22, 0.18, 0, 0, 0, s * 0.4));
    b.tbox(0xd8e0ea, 0.54, 0.28, 0.06, 1, 0.65, 0, -0.04, 0);
    for (let i = -1; i <= 1; i++) b.ball(0x6fb04a, 0.045, 0, i * 0.14, -0.2, 0.08, 1.3, 0.5, 1);
  }
  return { group: b.build(mat) };
}

// 3. Cucumber Press / Heat-Sink Jacket
function m_cool(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.46, 0.6);
    b.cyl('M', 0.17, 0.17, 0.56, 8, 0, 0.02, 0, H);
    for (let i = -2; i <= 2; i++) b.cyl('L', 0.24, 0.24, 0.035, 8, 0, 0.02, i * 0.11, H);
    b.gcyl('G', 2.4, 0.11, 0.11, 0.6, 8, 0, 0.02, 0, H);
  } else {
    spiceJar(b, 0x9fd870, 0x4f9a3a, 0.23, 0.4);
    for (let i = 0; i < 3; i++) {
      b.cyl(0x4f9a3a, 0.13, 0.13, 0.04, 10, (i - 1) * 0.08, 0.3 + i * 0.04, (i % 2) * 0.05, 0.4, 0, 0.3 * i);
      b.cyl(0xdff4c8, 0.1, 0.1, 0.045, 10, (i - 1) * 0.08, 0.3 + i * 0.04, (i % 2) * 0.05, 0.4, 0, 0.3 * i);
    }
  }
  return { group: b.build(mat) };
}

// 4. Long Pour / Extended Barrel
function m_long(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.38, 0.68);
    b.cyl('K', 0.11, 0.13, 0.78, 8, 0, 0.02, 0.06, H);
    b.cyl('L', 0.15, 0.15, 0.12, 8, 0, 0.02, 0.42, H);
    b.gtube('G', 2.0, 0.04, 0.5, 6, 0, 0.16, 0.02);
  } else {
    b.lathe(0xd88838, [[0, 0], [0.22, 0.02], [0.24, 0.22], [0.16, 0.38], [0, 0.4]], 10, 0, -0.22, -0.08);
    b.cyl(0xf0b848, 0.035, 0.02, 0.66, 6, 0, 0.06, 0.22, H * 0.72);
    b.torus(0xd88838, 0.14, 0.028, 0, -0.02, -0.28, 0, H, 0, 8);
  }
  return { group: b.build(mat) };
}

// 5. Family Platter / Choke Spreader
function m_wide(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.54, 0.54);
    b.tbox('M', 0.34, 0.22, 0.48, 1.55, 1.15, 0, 0.02, 0.04);
    for (let i = -1; i <= 1; i++) b.cyl('K', 0.065, 0.065, 0.14, 6, i * 0.15, 0.02, 0.26, H);
    b.gbox('G', 2.1, 0.36, 0.04, 0.06, 0, 0.14, 0.18);
  } else {
    b.cyl(0xfff6e6, 0.34, 0.28, 0.08, 12, 0, -0.12, 0);
    b.torus(0xd8442f, 0.33, 0.028, 0, -0.08, 0, H, 0, 0, 12);
    const cols = [0xffb84a, 0xd8442f, 0x8fd05a, 0xffe37a, 0xf48ab0];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      b.ball(cols[i], 0.095, 0, Math.cos(a) * 0.16, 0.0, Math.sin(a) * 0.16, 1.1, 0.85, 1.1);
    }
    b.ball(0xfffbe8, 0.1, 0, 0, 0.05, 0);
  }
  return { group: b.build(mat) };
}

// 6. Piping Tip / Laser Collimator
function m_focus(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.4, 0.58);
    b.cyl('M', 0.16, 0.16, 0.48, 10, 0, 0.04, 0, H);
    b.torus('L', 0.17, 0.025, 0, 0.04, 0.2, 0, 0, 0, 10);
    b.gball('G', 2.8, 0.11, 0, 0, 0.04, 0.24);
  } else {
    b.cone(0xd8dce4, 0.24, 0.5, 10, 0, 0.02, 0);
    b.torus(0xf0b848, 0.24, 0.028, 0, -0.2, 0, H, 0, 0, 10);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.box(0xb8c2d0, 0.03, 0.12, 0.03, Math.cos(a) * 0.06, 0.26, Math.sin(a) * 0.06);
    }
    b.ball(0xff8ab8, 0.065, 0, 0, 0.34, 0);
  }
  return { group: b.build(mat) };
}

// 7. Popping Crust / High-Ex Filler
function m_blast(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.48, 0.56);
    b.sym((s) => {
      b.cyl('B', 0.11, 0.11, 0.46, 8, s * 0.13, 0.02, 0, H);
      b.torus('L', 0.115, 0.02, s * 0.13, 0.02, 0.14, 0, 0, 0, 8);
    });
    b.gball('R', 2.4, 0.08, 0, 0, 0.14, 0.18);
  } else {
    b.lathe(0xc88a42, [[0, 0], [0.24, 0.02], [0.3, 0.2], [0, 0.22]], 10, 0, -0.18, 0);
    b.ball(0xe6ac62, 0.27, 1, 0, 0.04, 0, 1.05, 0.72, 1.05);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      b.ball(0xff7a2a, 0.06, 0, Math.cos(a) * 0.12, 0.22 + (i % 2) * 0.06, Math.sin(a) * 0.12);
    }
    b.ball(0xffe08a, 0.075, 0, 0, 0.28, 0);
  }
  return { group: b.build(mat) };
}

// 8. Bamboo Skewer / Sabot Core
function m_pierce(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.42, 0.62);
    for (let i = -1; i <= 1; i++) {
      b.cyl('K', 0.055, 0.055, 0.28, 6, i * 0.11, 0.0, -0.08, H);
      b.cone('L', 0.05, 0.34, 6, i * 0.11, 0.0, 0.22, H);
    }
  } else {
    b.torus(0xd8442f, 0.16, 0.032, 0, -0.02, -0.04, 0, 0, 0, 8);
    for (let i = -1; i <= 1; i++) {
      b.cyl(0xe6c88a, 0.028, 0.028, 0.62, 5, i * 0.08, i * 0.03, 0, H);
      b.cone(0xc89a52, 0.03, 0.16, 5, i * 0.08, i * 0.03, 0.38, H);
      b.ball(i === 0 ? 0xd8442f : 0x8fd05a, 0.065, 0, i * 0.08, i * 0.03, 0.14);
    }
  }
  return { group: b.build(mat) };
}

// 9. Mise en Place / Speed-Loader
function m_quick(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.46, 0.52);
    b.cyl('M', 0.22, 0.22, 0.18, 8, 0, 0.05, 0, H);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.cyl('L', 0.045, 0.045, 0.26, 6, Math.cos(a) * 0.13, 0.05 + Math.sin(a) * 0.13, 0.04, H);
    }
    b.gball('G', 2.2, 0.06, 0, 0, 0.05, 0.12);
  } else {
    b.cbox(0x9c6838, 0.56, 0.08, 0.48, 0, -0.18, 0, 0.03);
    const bowlCols = [0xff5a5a, 0xffd84a, 0x8fd05a];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5, x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.14;
      b.lathe(0xfffaf0, [[0, 0], [0.11, 0.02], [0.13, 0.12], [0, 0.12]], 8, x, -0.14, z);
      b.ball(bowlCols[i], 0.09, 0, x, -0.02, z, 1, 0.6, 1);
    }
  }
  return { group: b.build(mat) };
}

// 10. Honey Glaze / Adhesive Gel
function m_sticky(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.46, 0.56);
    b.cyl('K', 0.19, 0.19, 0.46, 9, 0, 0.03, 0, H);
    b.gcyl('G', 2.2, 0.195, 0.195, 0.12, 9, 0, 0.03, 0.06, H);
    b.cone('L', 0.09, 0.18, 7, 0, 0.03, 0.31, H);
  } else {
    b.lathe(0xe69c28, [[0, 0], [0.22, 0.02], [0.28, 0.18], [0.22, 0.34], [0, 0.36]], 10, 0, -0.22, 0);
    b.torus(0xffd84a, 0.22, 0.035, 0, 0.13, 0, H, 0, 0, 10);
    b.cyl(0x8a5a2a, 0.028, 0.028, 0.42, 6, 0.06, 0.22, 0, 0, 0, -0.35);
    for (let i = 0; i < 3; i++) b.torus(0xffc838, 0.085 - i * 0.012, 0.022, 0.12, 0.32 + i * 0.045, 0, H - 0.35, 0, 0, 8);
  }
  return { group: b.build(mat) };
}

// 11. Chili Crisp / Incendiary Load
function m_chili(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.46, 0.56);
    b.cyl('B', 0.2, 0.2, 0.44, 9, 0, 0.04, 0, H);
    b.torus('K', 0.205, 0.024, 0, 0.04, -0.1, 0, 0, 0, 9);
    b.torus('K', 0.205, 0.024, 0, 0.04, 0.1, 0, 0, 0, 9);
    b.gball('R', 2.5, 0.09, 0, 0, 0.04, 0.24);
  } else {
    spiceJar(b, 0xc8321e, 0xd8442f, 0.24, 0.4);
    b.box(0xfff6e0, 0.28, 0.16, 0.04, 0, -0.02, 0.23);
    b.cone(0xd8301f, 0.07, 0.24, 6, 0.12, 0.34, 0.04, 0.5, 0, -0.5);
    b.cyl(0x4f9a3a, 0.02, 0.02, 0.08, 5, 0.06, 0.42, -0.02, 0, 0, 0.5);
  }
  return { group: b.build(mat) };
}

// 12. Mint Sugar / Cryo Jacket
function m_frost(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.46, 0.58);
    b.cbox('M', 0.38, 0.24, 0.48, 0, 0.02, 0, 0.04);
    for (let i = -1; i <= 1; i++) b.gcyl('G', 2.4, 0.055, 0.055, 0.42, 6, i * 0.11, 0.15, 0, H);
  } else {
    spiceJar(b, 0xbfefff, 0x7ad8c8, 0.23, 0.4);
    b.ball(0x6fd89a, 0.09, 0, -0.07, 0.33, 0.02, 1.6, 0.45, 1);
    b.ball(0x4fb878, 0.08, 0, 0.08, 0.34, -0.02, 1.5, 0.45, 1);
    b.ball(0xffffff, 0.065, 0, 0, 0.36, 0.05);
  }
  return { group: b.build(mat) };
}

// 13. Popping Zest / Voltaic Coil
function m_zest(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.44, 0.58);
    b.cyl('K', 0.09, 0.09, 0.52, 8, 0, 0.04, 0, H);
    for (let i = -2; i <= 2; i++) b.torus('G', 0.17, 0.026, 0, 0.04, i * 0.1, 0, 0, 0, 8);
    b.gball('G', 2.8, 0.09, 0, 0, 0.04, 0.28);
  } else {
    b.rbox(0xff5a9a, 0.42, 0.48, 0.14, 0, 0.02, 0, 0.04);
    b.box(0xffe04a, 0.44, 0.08, 0.15, 0, 0.24, 0);
    for (const [x, y, c] of [[-0.1, 0.34, 0x6ff2ff], [0.08, 0.38, 0xffe04a], [0.14, 0.3, 0xff9ad0]]) {
      b.ball(c, 0.06, 0, x, y, 0.04);
    }
  }
  return { group: b.build(mat) };
}

// 14. Truffle Salt / Target Paint
function m_umami(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.42, 0.56);
    b.cbox('K', 0.34, 0.24, 0.46, 0, 0.02, 0, 0.03);
    b.cyl('L', 0.1, 0.1, 0.12, 8, 0, 0.04, 0.24, H);
    b.gball('R', 2.6, 0.075, 0, 0, 0.04, 0.3);
  } else {
    b.lathe(0xfbf6ec, [[0, 0], [0.26, 0.03], [0.28, 0.2], [0.22, 0.24], [0, 0.22]], 10, 0, -0.18, 0);
    b.torus(0xe9b22a, 0.27, 0.024, 0, 0.02, 0, H, 0, 0, 10);
    b.ball(0x3a2a24, 0.15, 1, -0.03, 0.12, 0, 1.15, 0.9, 1.05);
    b.cyl(0xe9b22a, 0.02, 0.02, 0.34, 5, 0.14, 0.14, 0.06, 0.4, 0, -0.5);
  }
  return { group: b.build(mat) };
}

// 15. Crisp Bounce / Ricochet Block
function m_ricochet(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.46, 0.56);
    b.tbox('L', 0.38, 0.26, 0.44, 0.65, 1, 0, 0.02, 0.02);
    b.gbox('G', 2.2, 0.28, 0.04, 0.28, 0, 0.16, 0);
  } else {
    b.torus(0xe6ac62, 0.23, 0.065, 0, -0.06, 0, H, 0, 0, 12);
    b.torus(0xd88832, 0.19, 0.055, 0.03, 0.09, 0.02, H + 0.22, 0, 0.18, 12);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      b.ball(0xffe89a, 0.045, 0, Math.cos(a) * 0.24, 0.18, Math.sin(a) * 0.24);
    }
  }
  return { group: b.build(mat) };
}

// 16. Dash Drizzle / Snap-Draw Rig
function m_spritz(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.44, 0.56);
    b.sym((s) => b.box('A', 0.05, 0.24, 0.42, s * 0.2, 0.04, -0.02, -0.3, 0, s * 0.28));
    b.gcyl('G', 2.3, 0.09, 0.06, 0.44, 8, 0, 0.02, 0.04, H);
  } else {
    b.cyl(0xdff4c0, 0.18, 0.21, 0.42, 10, 0, -0.06, 0);
    b.cone(0x6fb04a, 0.15, 0.22, 8, 0, 0.24, 0);
    b.cyl(0xd8dce4, 0.028, 0.02, 0.24, 6, 0.08, 0.36, 0.06, 0.5, 0, -0.5);
    b.torus(0xc89a4a, 0.19, 0.022, 0, 0.08, 0, H, 0, 0, 10);
  }
  return { group: b.build(mat) };
}

// 17. Caramel Brittle / Breaker Load
function m_crunch(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.48, 0.58);
    b.cbox('M', 0.4, 0.26, 0.42, 0, 0.02, -0.04, 0.03);
    for (const s of [-1, 1]) b.cone('L', 0.09, 0.24, 4, s * 0.11, 0.02, 0.26, H);
  } else {
    b.box(0xe69c2c, 0.38, 0.09, 0.34, -0.04, -0.08, 0, 0.12, 0.3, -0.08);
    b.box(0xf5b842, 0.32, 0.09, 0.28, 0.06, 0.05, 0.03, -0.2, -0.4, 0.22);
    for (const [x, z] of [[-0.08, -0.05], [0.09, 0.06], [0.02, -0.08], [-0.04, 0.09]]) {
      b.ball(0xfff4d8, 0.05, 0, x, 0.11, z, 1.3, 0.6, 1);
    }
  }
  return { group: b.build(mat) };
}

// 18. Reduction Broth / Siphon Feed
function m_glaze(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.46, 0.58);
    b.cbox('K', 0.34, 0.22, 0.44, 0, 0.02, 0, 0.03);
    b.torus('G', 0.16, 0.032, 0, 0.12, 0, 0, H, 0, 10);
    b.gcyl('G', 2.2, 0.06, 0.06, 0.48, 6, 0, 0.02, 0.04, H);
  } else {
    b.lathe(0xb05838, [[0, 0], [0.24, 0.02], [0.28, 0.22], [0.26, 0.28], [0, 0.27]], 10, 0, -0.18, 0);
    b.cyl(0xffb0c8, 0.23, 0.23, 0.04, 10, 0, 0.08, 0);
    b.cyl(0x7c4e28, 0.026, 0.026, 0.44, 6, -0.18, 0.02, 0, 0, 0, H);
    b.cyl(0xd8dce4, 0.022, 0.022, 0.38, 5, 0.1, 0.22, 0, 0, 0, -0.45);
  }
  return { group: b.build(mat) };
}

// 19. Ghost Pepper / Redline Chamber
function m_scoville(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.46, 0.58);
    b.cbox('B', 0.38, 0.26, 0.48, 0, 0.03, 0, 0.04);
    for (let i = -1; i <= 1; i++) b.gbox('R', 2.6, 0.4, 0.05, 0.06, 0, 0.06, i * 0.14);
  } else {
    b.cyl(0x3a1814, 0.18, 0.2, 0.36, 10, 0, -0.08, 0);
    b.cyl(0xff3a1a, 0.15, 0.17, 0.26, 10, 0, -0.09, 0);
    b.cyl(0x3a1814, 0.08, 0.1, 0.16, 8, 0, 0.16, 0);
    b.cyl(0xe6c070, 0.09, 0.08, 0.08, 8, 0, 0.26, 0);
    b.ball(0xfff6e8, 0.08, 0, 0, -0.06, 0.18, 1, 1.1, 0.4);
  }
  return { group: b.build(mat) };
}

// 20. Chef's Encore / Harmonic Chamber
function m_echo(pal, mat) {
  const b = nb(pal);
  if (hz()) {
    railBase(b, 0.48, 0.58);
    b.sym((s) => b.box('L', 0.06, 0.18, 0.46, s * 0.14, 0.06, 0.04));
    b.gball('G', 2.8, 0.12, 0, 0, 0.06, 0.08);
    b.torus('G', 0.2, 0.025, 0, 0.06, 0.08, 0, 0, 0, 10);
  } else {
    b.cyl(0x3a2a22, 0.28, 0.3, 0.07, 12, 0, -0.18, 0);
    b.lathe(0xf2b830, [[0, 0.26], [0.08, 0.25], [0.22, 0.14], [0.26, 0], [0, 0]], 12, 0, -0.14, 0);
    b.cyl(0xd8dce4, 0.03, 0.03, 0.1, 6, 0, 0.15, 0);
    b.ball(0xfff0a0, 0.075, 0, 0, 0.21, 0, 1.3, 0.6, 1.3);
  }
  return { group: b.build(mat) };
}

export const WMOD_BUILDERS = {
  m_heavy, m_rapid, m_cool, m_long, m_wide, m_focus, m_blast, m_pierce, m_quick,
  m_sticky, m_chili, m_frost, m_zest, m_umami,
  m_ricochet, m_spritz, m_crunch, m_glaze, m_scoville, m_echo,
};
