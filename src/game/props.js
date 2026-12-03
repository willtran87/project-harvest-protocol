// @ts-check
// Arena props. Each adds geometry to the builder at its current origin and
// returns a footprint { hx, hz, h } (h < 1.2 = low cover: blocks movement, not shots).
const H = Math.PI / 2;

export const PROPS = {
  stall(b, P, r, horror) {
    const w = 2.8, d = 1.5;
    for (const sx of [1, -1]) for (const sz of [1, -1]) b.box(P.woodD, 0.14, 2.7, 0.14, sx * (w / 2 - 0.1), 1.35, sz * (d / 2 - 0.1));
    b.box(P.wood, w, 0.9, d * 0.8, 0, 0.45, 0);
    b.box(P.cloth2, w + 0.1, 0.08, d * 0.8 + 0.1, 0, 0.94, 0);
    const n = 7;
    for (let i = 0; i < n; i++) {
      if (horror && r.chance(0.2)) continue; // torn strips
      b.box(i % 2 ? P.cloth2 : P.cloth1, (w + 0.4) / n, 0.08, d + 0.9, -w / 2 - 0.2 + ((i + 0.5) * (w + 0.4)) / n, 2.78, 0.12, 0.2);
      b.box(i % 2 ? P.cloth2 : P.cloth1, (w + 0.4) / n, horror ? r.range(0.15, 0.5) : 0.26, 0.06, -w / 2 - 0.2 + ((i + 0.5) * (w + 0.4)) / n, 2.56, d / 2 + 0.56);
    }
    if (horror) {
      b.box(P.metalD, 0.8, 0.5, 0.6, -0.7, 1.23, 0); b.gbox(P.glow, 2, 0.2, 0.1, 0.04, -0.7, 1.3, 0.31);
      b.box(P.metal, 0.5, 0.3, 0.5, 0.6, 1.13, 0.1);
    } else {
      for (let i = 0; i < 7; i++) b.ball([P.food1, P.food2, P.food3][i % 3], 0.2, 0, -1.0 + i * 0.33, 1.16, r.range(-0.3, 0.3));
      b.box(P.woodD, 0.9, 0.3, 0.6, 0.8, 1.13, -0.1);
    }
    return { hx: w / 2, hz: d / 2, h: 3 };
  },
  crates(b, P, r) {
    const n = r.int(1, 3);
    b.box(P.wood, 1.2, 1.0, 1.2, 0, 0.5, 0); b.box(P.woodD, 1.26, 0.14, 1.26, 0, 0.9, 0); b.box(P.woodD, 1.26, 0.14, 1.26, 0, 0.12, 0);
    if (n > 1) { b.box(P.wood, 0.9, 0.8, 0.9, 0.1, 1.4, -0.05, 0, 0.4, 0); b.box(P.woodD, 0.96, 0.12, 0.96, 0.1, 1.72, -0.05, 0, 0.4, 0); }
    if (n > 2) b.box(P.wood, 0.8, 0.7, 0.8, 0.95, 0.35, 0.5, 0, 0.2, 0);
    return { hx: n > 2 ? 1.1 : 0.7, hz: 0.75, h: n > 1 ? 1.8 : 1.2 };
  },
  barrel(b, P, r) {
    const n = r.int(2, 3);
    for (let i = 0; i < n; i++) {
      const x = [0, 0.8, 0.35][i], z = [0, 0.1, 0.75][i];
      b.cyl(P.metalD, 0.42, 0.42, 1.1, 8, x, 0.55, z);
      b.cyl(P.accent, 0.44, 0.44, 0.12, 8, x, 0.8, z);
      b.cyl(P.metal, 0.38, 0.38, 0.06, 8, x, 1.12, z);
    }
    return { hx: 0.85, hz: 0.8, h: 1.2 };
  },
  umbrella(b, P, r, horror) {
    b.cyl(P.metalD, 0.07, 0.07, 2.6, 6, 0, 1.3, 0);
    b.cyl(P.cloth2, 0.9, 0.9, 0.1, 10, 0, 0.9, 0);
    b.cyl(P.woodD, 0.5, 0.6, 0.1, 8, 0, 0.05, 0);
    if (horror) { b.cone(P.cloth1, 1.5, 0.5, 8, 0.2, 2.5, 0, 0, 0, 0.3); b.box(P.metalD, 0.5, 0.4, 0.4, 0.2, 1.15, 0); b.gbox(P.glow, 2, 0.1, 0.1, 0.04, 0.2, 1.2, 0.21); }
    else {
      b.cone(P.cloth1, 1.7, 0.7, 8, 0, 2.7, 0); b.cone(P.cloth2, 1.0, 0.5, 8, 0, 2.86, 0); b.ball(P.cloth3, 0.12, 0, 0, 3.12, 0);
      b.cyl(P.food2, 0.2, 0.16, 0.08, 8, 0.3, 0.99, 0.2); b.cyl(P.food1, 0.12, 0.1, 0.2, 6, -0.3, 1.05, -0.2);
    }
    for (const a of [0.6, 2.7, 4.6]) { b.box(P.wood, 0.4, 0.5, 0.4, Math.cos(a) * 1.25, 0.25, Math.sin(a) * 1.25); }
    return { hx: 0.95, hz: 0.95, h: 2.9 };
  },
  planter(b, P, r, horror) {
    b.tbox(P.stone, 2.6, 0.7, 1.0, 1.06, 1.1, 0, 0.35, 0); b.box(P.stoneD, 2.7, 0.12, 1.1, 0, 0.72, 0);
    for (let i = 0; i < 4; i++) {
      const x = -0.95 + i * 0.64;
      if (horror) { b.cyl(P.plantD, 0.03, 0.05, r.range(0.5, 1.1), 4, x, 1.1, r.range(-0.2, 0.2), r.range(-0.3, 0.3), 0, r.range(-0.3, 0.3)); }
      else { b.ball(i % 2 ? P.plant : P.plantD, r.range(0.36, 0.5), 1, x, 1.1, r.range(-0.1, 0.1)); b.ball([P.food1, P.food2, P.cloth2][i % 3], 0.1, 0, x + 0.1, 1.5, 0.2); }
    }
    return { hx: 1.35, hz: 0.55, h: 1.3 };
  },
  lamp(b, P, r, horror) {
    b.cyl(P.metalD, 0.22, 0.3, 0.3, 8, 0, 0.15, 0);
    b.cyl(P.metalD, 0.08, 0.1, 3.6, 6, 0, 1.9, 0);
    b.box(P.metalD, 0.9, 0.08, 0.08, 0.35, 3.6, 0);
    b.box(P.metal, 0.4, 0.14, 0.4, 0.75, 3.5, 0);
    b.gbox(horror ? P.glow : P.glow, horror ? 2.4 : 1.9, 0.3, 0.2, 0.3, 0.75, 3.34, 0);
    if (!horror) for (let i = 0; i < 3; i++) b.cone([P.cloth1, P.cloth3, P.cloth2][i], 0.14, 0.3, 3, -0.2 - i * 0.2, 3.3, 0, Math.PI, 0, 0);
    return { hx: 0.32, hz: 0.32, h: 4 };
  },
  barrier(b, P, r, horror) {
    if (horror) {
      b.tbox(P.stone, 2.8, 1.2, 0.8, 1, 0.45, 0, 0.6, 0);
      for (let i = -2; i <= 2; i++) b.box(i % 2 ? P.accent : P.stoneD, 0.4, 0.3, 0.5, i * 0.5, 0.95, 0, 0, 0, 0.5);
      b.gbox(P.glow, 2.2, 0.12, 0.12, 0.12, 1.2, 1.3, 0);
    } else {
      for (const x of [-1.2, 0, 1.2]) b.box(P.cloth2, 0.16, 1.3, 0.16, x, 0.65, 0);
      b.box(P.cloth2, 2.8, 0.14, 0.1, 0, 1.0, 0); b.box(P.cloth2, 2.8, 0.14, 0.1, 0, 0.5, 0);
      for (let i = 0; i < 6; i++) b.cone([P.cloth1, P.cloth3, P.food3][i % 3], 0.16, 0.34, 3, -1.15 + i * 0.46, 1.1, 0.08, Math.PI, 0, 0);
      b.ball(P.plant, 0.4, 1, -0.6, 0.3, 0.3); b.ball(P.food1, 0.1, 0, -0.5, 0.6, 0.5);
    }
    return { hx: 1.4, hz: 0.42, h: 1.3 };
  },
  container(b, P, r, horror) {
    if (horror) {
      b.box(P.metal, 4.4, 2.4, 2.1, 0, 1.25, 0);
      for (let i = -4; i <= 4; i++) b.box(P.metalD, 0.12, 2.3, 2.16, i * 0.5, 1.25, 0);
      b.box(P.accent, 4.46, 0.2, 2.16, 0, 2.36, 0); b.box(P.metalD, 4.5, 0.14, 2.2, 0, 0.07, 0);
      b.gbox(P.glow, 2, 0.14, 0.14, 0.04, 1.9, 1.9, 1.07);
    } else {
      b.box(P.cloth2, 4.0, 1.6, 2.0, 0, 1.3, 0); b.box(P.cloth1, 4.04, 0.5, 2.04, 0, 0.9, 0);
      b.box(P.metalD, 2.2, 0.7, 0.1, -0.4, 1.6, 1.0); b.box(P.glow2, 2.0, 0.5, 0.1, -0.4, 1.6, 1.02);
      for (let i = 0; i < 8; i++) b.box(i % 2 ? P.cloth2 : P.cloth1, 0.5, 0.08, 1.0, -1.9 + i * 0.5 + 0.15, 2.3, 1.3, 0.3);
      for (const x of [-1.3, 1.3]) for (const z of [-1, 1]) b.axle(0x2a2a30, 0.42, 0.3, 10, x, 0.42, z * 0.9, 0);
      b.box(P.cloth3, 1.0, 0.6, 0.1, 1.4, 1.6, 1.02);
    }
    return { hx: 2.2, hz: 1.08, h: 2.6 };
  },
  vat(b, P, r, horror) {
    if (horror) {
      for (const a of [0.8, 2.4, 3.9, 5.5]) b.box(P.metalD, 0.2, 0.8, 0.2, Math.cos(a) * 1.0, 0.4, Math.sin(a) * 1.0);
      b.cyl(P.metal, 1.25, 1.25, 2.0, 10, 0, 1.7, 0); b.cyl(P.metalD, 1.3, 1.3, 0.16, 10, 0, 0.8, 0); b.cyl(P.metalD, 0.8, 1.25, 0.4, 10, 0, 2.9, 0);
      b.gcyl(P.glow2, 1.6, 1.27, 1.27, 0.36, 10, 0, 1.6, 0);
      b.cyl(P.metalD, 0.12, 0.12, 1.6, 6, 1.3, 2.2, 0.3); b.box(P.accent, 0.5, 0.3, 0.06, 0, 2.2, 1.26);
    } else {
      b.cyl(P.metal, 1.3, 1.15, 1.8, 12, 0, 0.9, 0); b.cyl(P.metalD, 1.36, 1.36, 0.14, 12, 0, 1.7, 0);
      b.cyl(P.food2, 1.2, 1.2, 0.08, 12, 0, 1.82, 0);
      b.box(P.metalD, 0.3, 0.14, 0.5, 1.4, 1.4, 0); b.box(P.metalD, 0.3, 0.14, 0.5, -1.4, 1.4, 0);
      b.cyl(P.woodD, 0.06, 0.06, 1.6, 6, 0.5, 2.3, 0.2, 0.3, 0, 0.4);
      b.ball(P.food1, 0.18, 0, -0.4, 1.9, 0.3); b.ball(P.food3, 0.16, 0, 0.2, 1.9, -0.5);
    }
    return { hx: 1.3, hz: 1.3, h: 2.9, emit: horror ? ['smoke', 0, 3.2, 0, 0.5] : ['steam', 0, 2.1, 0, 1.2] };
  },
  fishcrate(b, P, r, horror) {
    b.box(P.wood, 2.0, 0.6, 1.4, 0, 0.3, 0); b.box(P.woodD, 2.1, 0.12, 1.5, 0, 0.56, 0);
    b.box(horror ? P.stoneD : P.cloth2, 1.8, 0.14, 1.2, 0, 0.66, 0);
    for (let i = 0; i < 4; i++) b.ball(horror ? P.food2 : [P.food1, P.food3][i % 2], 0.22, 0, -0.6 + i * 0.4, 0.8, r.range(-0.3, 0.3), 1.8, 0.6, 0.8);
    return { hx: 1.02, hz: 0.72, h: 0.9 };
  },
  booth(b, P, r, horror) {
    b.box(P.wood, 3.0, 1.1, 2.2, 0, 0.55, 0);
    for (let i = 0; i < 6; i++) b.box(i % 2 ? P.cloth2 : P.cloth1, 0.5, 1.06, 0.06, -1.25 + i * 0.5, 0.55, 1.12);
    for (const sx of [1, -1]) b.box(P.woodD, 0.16, 2.2, 0.16, sx * 1.4, 2.0, 1.0);
    b.box(P.woodD, 3.0, 2.0, 0.16, 0, 2.0, -1.0);
    b.tbox(P.cloth1, 3.4, 0.7, 2.6, 0.9, 0.2, 0, 3.3, 0); b.tbox(P.cloth2, 1.2, 0.72, 2.62, 0.9, 0.2, 0, 3.3, 0);
    for (let i = 0; i < 7; i++) b.gbox(i % 2 ? P.glow : P.glow2, horror ? (r.chance(0.5) ? 2.2 : 0.3) : 1.8, 0.14, 0.14, 0.1, -1.35 + i * 0.45, 2.9, 1.14);
    if (!horror) for (let i = 0; i < 4; i++) b.ball([P.food1, P.food2, P.food3][i % 3], 0.2, 0, -0.9 + i * 0.6, 1.3, 0.6);
    return { hx: 1.55, hz: 1.15, h: 3.4 };
  },
  balloons(b, P, r, horror) {
    b.box(P.woodD, 0.5, 0.4, 0.5, 0, 0.2, 0);
    if (horror) {
      b.cyl(P.metalD, 0.06, 0.06, 2.6, 6, 0, 1.5, 0); b.box(P.metal, 0.6, 0.5, 0.6, 0, 3.0, 0, 0.5, 0.5, 0); b.gbox(P.glow2, 2.6, 0.4, 0.4, 0.06, 0.16, 2.86, 0.22, 0.5, 0.5, 0);
    } else {
      for (let i = 0; i < 3; i++) {
        const x = [-0.4, 0.1, 0.45][i], z = [0.1, -0.3, 0.25][i], y = 3.0 + i * 0.35;
        b.cyl(P.cloth2, 0.015, 0.015, y - 0.4, 4, x / 2, y / 2 + 0.2, z / 2, z * 0.3, 0, -x * 0.3);
        b.ball([P.cloth1, P.cloth3, P.food2][i], 0.45, 1, x, y, z, 1, 1.15, 1);
      }
    }
    return { hx: 0.4, hz: 0.4, h: 3.4 };
  },
  spice(b, P, r, horror) {
    b.box(horror ? P.metalD : P.cloth3, 2.6, 0.06, 2.0, 0, 0.03, 0);
    b.box(horror ? P.stoneD : P.cloth2, 2.2, 0.07, 1.6, 0, 0.04, 0);
    const cols = horror ? [P.stoneD, P.metalD, P.stone] : [P.food1, P.food2, P.food3, P.cloth3];
    for (let i = 0; i < 4; i++) {
      const x = -0.8 + (i % 2) * 1.5 + r.range(-0.1, 0.1), z = -0.4 + Math.floor(i / 2) * 0.9;
      b.cyl(P.woodD, 0.44, 0.36, 0.2, 8, x, 0.16, z);
      b.cone(cols[i % cols.length], 0.4, r.range(0.5, 0.8), 8, x, 0.6, z);
      if (horror && i % 2 === 0) b.gball(P.glow, 2.2, 0.1, 0, x + 0.1, 0.6, z + 0.2);
    }
    return { hx: 1.25, hz: 0.95, h: 1.0 };
  },
  brazier(b, P, r, horror) {
    b.cyl(P.stoneD, 0.3, 0.5, 0.9, 8, 0, 0.45, 0); b.cyl(P.metalD, 0.7, 0.4, 0.4, 8, 0, 1.1, 0);
    b.gball(P.glow, 2.4, 0.42, 1, 0, 1.36, 0, 1, 0.6, 1);
    return { hx: 0.62, hz: 0.62, h: 1.5, emit: ['fire', 0, 1.6, 0, 9] };
  },
  pillar(b, P, r, horror) {
    // (a stub of a column, no taller than a frame: at 4.5 it stood up through the player whenever it was on the camera's side)
    b.box(P.stoneD, 1.3, 0.5, 1.3, 0, 0.25, 0); b.cyl(P.stone, 0.48, 0.52, 2.1, 8, 0, 1.55, 0); b.box(P.stoneD, 1.2, 0.4, 1.2, 0, 2.8, 0);
    if (horror) { b.gbox(P.glow, 2.2, 0.16, 0.5, 0.06, 0, 1.8, 0.5); for (let i = 0; i < 3; i++) b.cyl(P.metalD, 0.05, 0.05, 1.9, 5, 0.45, 1.6, -0.2 + i * 0.16); b.gbox(P.glow, 1.8, 1.24, 0.06, 1.24, 0, 3.03, 0); }
    else { b.box(P.cloth1, 0.7, 1.2, 0.06, 0, 1.8, 0.52); b.box(P.cloth2, 0.3, 0.3, 0.07, 0, 2.0, 0.53); b.ball(P.plant, 0.42, 1, 0, 3.2, 0, 1, 0.7, 1); b.ball(P.cloth3, 0.1, 0, 0.2, 3.42, 0.1); }
    return { hx: 0.62, hz: 0.62, h: 3 };
  },
  iceblock(b, P, r, horror) {
    const c = horror ? P.metal : 0xbfe6f7, c2 = horror ? P.metalD : 0xe4f6ff;
    b.tbox(c, 1.9, 1.5, 1.6, 0.7, 0.75, 0, 0.75, 0, 0, r.range(0, 0.5), 0); b.tbox(c2, 0.9, 1.0, 0.9, 0.5, 0.6, 0.8, 0.5, 0.5, 0, r.range(0, 1), 0);
    if (horror) b.gbox(P.glow, 2.2, 0.6, 0.12, 0.06, 0, 0.9, 0.82);
    return { hx: 1.05, hz: 0.9, h: 1.8 };
  },
  pine(b, P, r, horror) {
    if (horror) {
      b.cyl(P.metalD, 0.5, 0.6, 0.5, 8, 0, 0.25, 0); b.cyl(P.metal, 0.2, 0.26, 3.6, 6, 0, 2.2, 0);
      for (let i = 0; i < 3; i++) { b.cyl(P.metalD, 0.5 - i * 0.08, 0.5 - i * 0.08, 0.14, 8, 0, 1.4 + i * 0.9, 0); b.gcyl(P.glow, 2.0, 0.3, 0.3, 0.12, 8, 0, 1.6 + i * 0.9, 0); }
    } else {
      b.cyl(P.woodD, 0.2, 0.26, 1.0, 6, 0, 0.5, 0);
      for (let i = 0; i < 3; i++) { b.cone(i % 2 ? P.plantD : P.plant, 1.2 - i * 0.3, 1.5, 7, 0, 1.6 + i * 0.9, 0); b.cone(0xffffff, 0.7 - i * 0.18, 0.6, 7, 0, 2.2 + i * 0.9, 0); }
    }
    return { hx: 0.6, hz: 0.6, h: 4 };
  },
  parfait(b, P, r, horror) {
    if (horror) {
      b.cyl(P.metalD, 0.9, 1.0, 0.4, 10, 0, 0.2, 0); b.cyl(P.metal, 0.8, 0.8, 2.6, 10, 0, 1.7, 0); b.gcyl(P.glow, 1.8, 0.82, 0.82, 1.2, 10, 0, 1.7, 0);
      b.cyl(P.metalD, 0.86, 0.86, 0.2, 10, 0, 1.0, 0); b.cyl(P.metalD, 0.86, 0.86, 0.2, 10, 0, 2.4, 0); b.cyl(P.metalD, 0.5, 0.8, 0.4, 10, 0, 3.2, 0);
    } else {
      b.cyl(P.metal, 0.6, 0.7, 0.14, 10, 0, 0.07, 0); b.cyl(P.metal, 0.12, 0.12, 0.6, 6, 0, 0.4, 0);
      const cols = [P.food3, P.food2, P.food1, 0xffffff];
      for (let i = 0; i < 4; i++) b.cyl(cols[i], 0.5 + i * 0.12, 0.42 + i * 0.12, 0.5, 10, 0, 0.95 + i * 0.5, 0);
      b.ball(0xffffff, 0.7, 1, 0, 3.1, 0, 1, 0.7, 1); b.ball(0xd8442f, 0.22, 0, 0.1, 3.7, 0);
    }
    return { hx: 0.85, hz: 0.85, h: 3.4 };
  },
  steamer(b, P, r, horror) {
    const n = r.int(2, 4);
    for (let i = 0; i < n; i++) {
      b.cyl(horror ? P.metal : P.wood, 0.9, 0.9, 0.5, 10, 0, 0.25 + i * 0.52, 0);
      b.cyl(horror ? P.metalD : P.woodD, 0.94, 0.94, 0.1, 10, 0, 0.46 + i * 0.52, 0);
    }
    b.cyl(horror ? P.metalD : P.woodD, 0.5, 0.92, 0.2, 10, 0, 0.12 + n * 0.52, 0);
    if (horror) b.gbox(P.glow, 2, 0.3, 0.1, 0.05, 0, 0.3, 0.9);
    return { hx: 0.9, hz: 0.9, h: 0.3 + n * 0.52, emit: ['steam', 0, 0.4 + n * 0.52, 0, 0.8] };
  },
  wok(b, P, r, horror) {
    b.box(P.metal, 1.8, 0.9, 1.8, 0, 0.45, 0); b.box(P.metalD, 1.9, 0.1, 1.9, 0, 0.92, 0);
    b.gbox(P.glow, 2.3, 1.0, 0.3, 0.06, 0, 0.4, 0.91);
    b.cyl(0x2a2a30, 1.0, 0.5, 0.4, 10, 0, 1.2, 0);
    if (!horror) { b.cyl(P.food2, 0.9, 0.9, 0.06, 10, 0, 1.36, 0); b.ball(P.food3, 0.16, 0, 0.3, 1.44, 0.1); b.ball(P.food1, 0.14, 0, -0.3, 1.44, -0.2); }
    else b.gcyl(P.glow, 1.2, 0.86, 0.86, 0.05, 10, 0, 1.36, 0);
    return { hx: 0.98, hz: 0.98, h: 1.45, emit: ['steam', 0, 1.6, 0, 1.6] };
  },
  counter(b, P, r, horror) {
    b.box(P.metal, 4.0, 1.0, 1.1, 0, 0.5, 0); b.box(horror ? P.metalD : P.wood, 4.1, 0.12, 1.2, 0, 1.06, 0);
    for (let i = 0; i < 4; i++) b.box(P.metalD, 0.8, 0.6, 0.04, -1.5 + i * 1.0, 0.5, 0.56);
    if (horror) { b.gbox(P.glow2, 2, 0.1, 0.1, 0.04, 1.6, 0.9, 0.57); b.box(P.metalD, 0.6, 0.5, 0.6, -1.2, 1.36, 0); }
    else {
      b.box(P.woodD, 0.8, 0.06, 0.6, -1.2, 1.15, 0); b.cyl(P.food1, 0.3, 0.2, 0.2, 8, 0, 1.22, 0); b.cyl(P.cloth2, 0.3, 0.2, 0.2, 8, 0.8, 1.22, 0.1);
      for (let i = 0; i < 3; i++) b.ball(P.food1, 0.16, 0, 1.4 + i * 0.2, 1.26, -0.1 + (i % 2) * 0.2);
    }
    return { hx: 2.02, hz: 0.58, h: 1.3 };
  },
};

// Second detail pass, layered on top of a prop after it is built.
export function propDetail(name, b, P, r, horror) {
  const H2 = Math.PI / 2;
  switch (name) {
    case 'stall':
      if (horror) {
        for (let i = 0; i < 4; i++) b.cyl(P.metalD, 0.02, 0.02, r.range(0.5, 1.2), 4, -1.1 + i * 0.7, 2.2, 0.7, 0, 0, r.range(-0.2, 0.2));
        b.box(P.metalD, 1.0, 0.36, 0.06, 0.6, 2.2, 0.78); b.gbox(P.glow, r.chance(0.6) ? 2.2 : 0.3, 0.7, 0.12, 0.03, 0.6, 2.2, 0.82);
        for (let i = 0; i < 3; i++) b.cbox(P.stoneD, 0.6, 0.24, 0.36, -1.0 + i * 0.3, 0.12 + (i % 2) * 0.22, 0.86, 0.07, 0, r.range(-0.3, 0.3), 0);
        b.cyl(0x0c0a0c, 0.5, 0.5, 0.02, 8, 1.2, 0.012, 0.9);
      } else {
        for (let i = 0; i < 5; i++) { b.cyl(P.woodD, 0.01, 0.01, 0.22, 4, -1.1 + i * 0.55, 2.42, 0.82); b.gball([P.glow, P.glow2, P.cloth3][i % 3], 1.7, 0.1, 0, -1.1 + i * 0.55, 2.26, 0.82); }
        b.cbox(P.woodD, 0.9, 0.5, 0.05, 0, 1.5, -0.5, 0.02); b.box(P.cloth2, 0.76, 0.36, 0.06, 0, 1.5, -0.47); for (let i = 0; i < 3; i++) b.box(P.accent, 0.5 - i * 0.12, 0.04, 0.07, 0, 1.6 - i * 0.1, -0.46);
        b.cbox(P.wood, 0.6, 0.4, 0.5, 1.6, 0.2, 0.5, 0.03); for (let i = 0; i < 4; i++) b.ball([P.food1, P.food2, P.food3][i % 3], 0.14, 0, 1.46 + (i % 2) * 0.24, 0.48, 0.38 + Math.floor(i / 2) * 0.22);
        b.ball(P.cloth2, 0.3, 1, -1.6, 0.26, 0.4, 1, 0.9, 1); b.cyl(P.woodD, 0.08, 0.1, 0.12, 6, -1.6, 0.54, 0.4);
      }
      break;
    case 'crates':
      if (horror) { b.box(P.accent, 0.5, 0.2, 0.03, 0, 0.5, 0.61, 0, 0, 0.78); b.box(P.metalD, 1.24, 0.08, 0.1, 0, 0.5, 0.56); b.box(P.metalD, 0.1, 1.02, 1.24, 0.3, 0.5, 0); b.gbox(P.glow, 1.8, 0.06, 0.06, 0.03, -0.4, 0.8, 0.61); }
      else { b.box(P.cloth2, 0.5, 0.3, 0.03, 0, 0.5, 0.61); b.box(P.accent, 0.3, 0.06, 0.04, 0, 0.56, 0.62); b.box(P.plant, 0.3, 0.06, 0.04, 0, 0.44, 0.62); for (let i = 0; i < 4; i++) b.box(P.food2, 0.5, 0.03, 0.04, -0.3 + i * 0.2, 1.01, r.range(-0.4, 0.4), 0, r.range(0, 3), 0); }
      for (const [x, z] of [[0.56, 0.56], [-0.56, 0.56], [0.56, -0.56], [-0.56, -0.56]]) b.box(P.woodD, 0.1, 1.02, 0.1, x, 0.5, z);
      break;
    case 'barrel':
      b.cyl(P.metal, 0.44, 0.44, 0.05, 8, 0, 0.3, 0); b.cyl(P.metal, 0.44, 0.44, 0.05, 8, 0.8, 0.3, 0.1);
      if (horror) { b.box(P.accent, 0.3, 0.3, 0.03, 0, 0.6, 0.43, 0, 0, 0.78); b.cyl(0x0c0a0c, 0.6, 0.6, 0.02, 8, 0.4, 0.012, 0.7); b.cyl(P.metalD, 0.04, 0.04, 0.3, 5, 0, 1.2, 0.2); }
      else { b.cyl(P.woodD, 0.05, 0.05, 0.2, 6, 0, 0.5, 0.48, H2); b.cyl(P.metal, 0.07, 0.07, 0.06, 6, 0, 0.5, 0.6, H2); b.ball(P.food1, 0.12, 0, 0.3, 1.2, 0); b.ball(P.food1, 0.11, 0, 0.5, 1.2, 0.16); b.ball(P.plant, 0.08, 0, 0.4, 1.3, 0.08, 1.5, 0.3, 1); }
      break;
    case 'umbrella':
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; b.cyl(P.metalD, 0.012, 0.012, 1.5, 4, Math.cos(a) * 0.7, 2.5, Math.sin(a) * 0.7, 0, -a, 1.1); }
      if (horror) { b.cyl(P.metal, 0.12, 0.12, 0.16, 7, 0.4, 1.03, -0.2); b.cyl(P.metal, 0.12, 0.12, 0.16, 7, -0.3, 1.03, 0.3, H2); b.box(P.stoneD, 0.3, 0.02, 0.2, -0.2, 0.96, -0.3); }
      else { for (const [x, z] of [[0.5, 0], [-0.5, 0.1], [0, -0.5]]) { b.cyl(P.cloth2, 0.18, 0.14, 0.03, 8, x, 0.97, z); b.cyl(P.cloth3, 0.1, 0.1, 0.02, 8, x, 0.99, z); } b.cyl(P.glow2, 0.07, 0.05, 0.14, 6, 0.12, 1.02, 0.36); b.cyl(P.plantD, 0.02, 0.02, 0.2, 4, -0.1, 1.06, -0.06); b.ball(P.food1, 0.07, 0, -0.1, 1.18, -0.06); }
      break;
    case 'lamp':
      if (horror) { b.box(P.metalD, 0.3, 0.26, 0.2, -0.2, 3.1, 0); b.cone(P.metal, 0.16, 0.3, 6, -0.2, 3.1, 0.2, H2); b.cyl(P.metalD, 0.02, 0.02, 2.8, 4, 0.1, 1.9, 0.06, 0, 0, 0.03); b.box(P.accent, 0.2, 0.28, 0.02, 0, 1.5, 0.11); }
      else { b.cyl(P.woodD, 0.01, 0.01, 0.4, 4, -0.3, 3.36, 0); b.cyl(P.wood, 0.22, 0.14, 0.2, 8, -0.3, 3.1, 0); b.ball(P.plant, 0.26, 0, -0.3, 3.26, 0, 1, 0.7, 1); for (let i = 0; i < 4; i++) b.ball([P.food1, P.cloth3, P.cloth2][i % 3], 0.07, 0, -0.3 + Math.cos(i * 1.6) * 0.2, 3.34, Math.sin(i * 1.6) * 0.2); b.torus(P.metal, 0.12, 0.02, 0, 0.5, 0); }
      break;
    case 'container':
      if (horror) { for (let i = 0; i < 3; i++) b.box([P.accent, P.cloth1, P.stoneD][i], r.range(0.4, 1.2), 0.1, 0.02, r.range(-1.4, 1.4), 0.8 + i * 0.4, 1.07, 0, 0, r.range(-0.3, 0.3)); b.box(P.metalD, 0.5, 0.5, 0.1, -1.6, 1.4, 1.08); for (let i = 0; i < 4; i++) b.box(0x101114, 0.4, 0.04, 0.12, -1.6, 1.24 + i * 0.1, 1.1); b.cyl(P.metalD, 0.06, 0.06, 2.2, 5, 2.26, 1.3, 0.6); }
      else { b.cbox(P.woodD, 0.9, 0.6, 0.05, 1.3, 1.9, 1.06, 0.02); for (let i = 0; i < 3; i++) b.box(P.cloth2, 0.6, 0.05, 0.06, 1.3, 2.06 - i * 0.14, 1.08); b.cyl(P.metal, 0.08, 0.08, 0.5, 6, -1.8, 2.3, -0.4); b.cyl(P.metalD, 0.1, 0.1, 0.06, 6, -1.8, 2.56, -0.4); for (let i = 0; i < 3; i++) { b.cyl(P.cloth3, 0.14, 0.12, 0.2, 8, -1.2 + i * 0.4, 1.34, 1.0); } }
      break;
    case 'vat': case 'steamer': case 'wok':
      b.cyl(P.metalD, 0.05, 0.05, 1.0, 5, 1.0, 0.5, 0.6); b.cyl(P.metalD, 0.05, 0.05, 0.6, 5, 0.74, 0.96, 0.6, 0, 0, H2); b.torus(P.metal, 0.09, 0.025, 1.0, 0.7, 0.6, H2, 0, 0, 6);
      if (horror) b.gbox(P.glow2, 1.6, 0.08, 0.08, 0.04, 1.0, 0.3, 0.66); else b.box(P.cloth1, 0.3, 0.3, 0.02, -0.9, 0.5, 0.7, 0, 0, 0.3);
      break;
    case 'booth':
      if (horror) { for (let i = 0; i < 3; i++) b.box(P.stoneD, 3.0, 0.14, 0.05, 0, 1.4 + i * 0.36, 1.1, 0, 0, r.range(-0.12, 0.12)); b.cyl(P.metalD, 0.02, 0.02, 1.6, 4, 1.2, 2.2, 1.14, 0, 0, 0.2); }
      else { for (let i = 0; i < 3; i++) b.ball([P.cloth1, P.cloth3, P.food2][i], 0.2, 0, -0.9 + i * 0.9, 2.3, 0.9); b.cbox(P.cloth2, 1.4, 0.4, 0.06, 0, 3.0, 1.2, 0.02); for (let i = 0; i < 4; i++) b.box(P.accent, 0.2, 0.2, 0.07, -0.45 + i * 0.3, 3.0, 1.22); }
      break;
    case 'pillar':
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.box(P.stoneD, 0.08, 1.9, 0.08, Math.cos(a) * 0.5, 1.55, Math.sin(a) * 0.5); }
      if (!horror) { b.torus(P.plant, 0.56, 0.06, 0, 1.4, 0); for (let i = 0; i < 5; i++) b.ball(P.food1, 0.07, 0, Math.cos(i * 1.3) * 0.58, 1.44, Math.sin(i * 1.3) * 0.58); }
      else b.cbox(P.stoneD, 0.5, 0.2, 0.4, 0.7, 0.1, 0.5, 0.05, 0, 0.5, 0);
      break;
    case 'planter': case 'barrier': case 'counter': case 'fishcrate': case 'spice':
      if (horror) { b.box(P.metalD, 0.06, 0.5, 0.06, 1.2, 0.5, 0.5, 0, 0, 0.3); b.gbox(P.glow, 1.4, 0.05, 0.05, 0.05, -1.0, 0.2, 0.56); }
      else { b.ball(P.food2, 0.1, 0, 1.1, 0.1, 0.6); b.cyl(P.plant, 0.02, 0.02, 0.24, 4, -1.1, 0.12, 0.6); b.ball(P.cloth3, 0.08, 0, -1.1, 0.26, 0.6); }
      break;
  }
}

// Explosive barrel (individual destructible mesh).
export function explosiveBarrel(b, P, horror) {
  if (!horror) { // a big jar of strawberry jam with a gingham lid
    b.cyl(0xc8343a, 0.44, 0.4, 0.9, 12, 0, 0.47, 0); b.cyl(0xe86a6a, 0.36, 0.36, 0.5, 10, 0.06, 0.5, 0.06);
    b.cyl(0xfffbe8, 0.46, 0.46, 0.34, 12, 0, 0.5, 0); b.box(0xff5a7a, 0.16, 0.14, 0.04, 0, 0.5, 0.46); b.box(0xff5a7a, 0.04, 0.14, 0.16, 0.46, 0.5, 0);
    b.cyl(0xfffbe8, 0.5, 0.5, 0.16, 12, 0, 1.0, 0); for (let i = 0; i < 6; i++) { const an = (i / 6) * 6.283; b.box(0xd8442f, 0.14, 0.17, 0.14, Math.cos(an) * 0.42, 1.0, Math.sin(an) * 0.42, 0, -an, 0); }
    b.torus(0xe8c890, 0.46, 0.03, 0, 0.9, 0); b.ball(0xd8442f, 0.1, 0, 0, 1.14, 0);
    return;
  }
  b.cyl(0x8a2f25, 0.46, 0.46, 1.2, 8, 0, 0.6, 0);
  b.cyl(0x23252d, 0.48, 0.48, 0.16, 8, 0, 0.9, 0);
  b.cyl(0x23252d, 0.48, 0.48, 0.16, 8, 0, 0.3, 0);
  b.box(0xe9b22a, 0.3, 0.3, 0.06, 0, 0.6, 0.45); b.box(0xe9b22a, 0.06, 0.3, 0.3, 0.45, 0.6, 0);
  b.gcyl(0xff3b2a, 1.8, 0.2, 0.2, 0.06, 6, 0, 1.22, 0);
}

// Decor outside the play area.
// The camera looks down along (-0.61, -0.5, -0.61): anything standing beyond the +x / +z sides hides floor 1.224 x its height back
// into the level. NEAR_K is that reach; a camera-side piece must stand NEAR_K x height (+ a margin) clear of the square.
export const NEAR_K = 1.224, NEAR_PAD = 2.2;
export function rimDecor(b, P, r, arenaId, horror, half, baseY = 0) {
  const band = 18;
  const place = (fn, count, minD = 3, maxD = band, tall = true, hEst = 0, farOnly = false) => {
    for (let i = 0; i < count; i++) {
      let side = r.int(0, 3); const along = r.range(-half - 6, half + 6);
      if (farOnly) side = side === 0 ? 1 : side === 2 ? 3 : side; // towers, cranes and wheels stand on the far sides only
      const near = side === 0 || side === 2; // sides facing the camera: keep tall decor well back
      let d = half + (near && tall ? r.range(13, maxD + 8) : r.range(minD, maxD));
      if (near && hEst) d = Math.max(d, half + (hEst + baseY) * NEAR_K + NEAR_PAD + 1.5); // low pieces too: far enough out that they hide no floor
      const x = side === 0 ? along : side === 1 ? along : side === 2 ? d : -d;
      const z = side === 0 ? d : side === 1 ? -d : along;
      const yaw = near ? (side === 0 ? 0 : H) : [Math.PI, 0, -H, H][side]; // camera-side pieces show their fronts to the camera, not blank backs
      b.at(x, baseY, z, yaw).fade(Math.min(horror ? 0.28 : 0.55, (d - half) / band * (horror ? 0.3 : 0.6)), P.bgc);
      fn(x, z, d - half, near ? (side === 0 ? 1 : 2) : 0);
    }
    b.at().fade(0);
  };
  // war layer: the palette's building and roof colours are near-black, which turned the border into black masses.
  // Lift them to a readable mid-dark (walls cold grey, roofs rust) and give every roof a pale edge.
  const mixHex = (a, c, k) => { const ar = a >> 16, ag = (a >> 8) & 255, ab = a & 255, cr = c >> 16, cg = (c >> 8) & 255, cb = c & 255; return (Math.round(ar + (cr - ar) * k) << 16) | (Math.round(ag + (cg - ag) * k) << 8) | Math.round(ab + (cb - ab) * k); };
  const BL = horror ? mixHex(P.bldg, 0x7a8494, 0.5) : P.bldg, RF = horror ? mixHex(P.roof, 0x8a6a5c, 0.5) : P.roof, EDGE_C = horror ? mixHex(P.roof, 0xb0b8c8, 0.5) : P.cloth2;
  const building = (bx, bz, out, near) => {
    const w = r.range(3.5, 7); let h = r.range(3.5, 9); const d = r.range(3.5, 6);
    // camera side: the whole building (roof included) stays under the sightline to the edge of the level
    if (near) h = Math.max(2.4, Math.min(h, (out - d / 2 - 0.4 - NEAR_PAD) / NEAR_K - 0.9 - baseY));
    b.box(BL, w, h, d, 0, h / 2, 0);
    b.tbox(RF, w + 0.5, 0.9, d + 0.5, 0.86, 0.6, 0, h + 0.45, 0);
    b.box(EDGE_C, w + 0.56, 0.1, d + 0.56, 0, h + 0.05, 0); // eaves: a pale line under the roof so the block reads as a building
    if (near) { // the roof is what the camera sees most of: a ridge, a skylight, a tank or a planter
      const rt = h + 0.92;
      b.box(horror ? P.metalD : P.cloth2, w * 0.62, 0.1, 0.22, 0, rt, 0);
      if (horror) { b.gbox(P.glow, 1.6, 0.9, 0.06, 0.6, -w * 0.18, rt + 0.02, d * 0.12); b.cyl(P.metal, 0.42, 0.42, 0.5, 6, w * 0.22, rt + 0.22, -d * 0.16); b.box(P.accent, w * 0.5, 0.08, 0.08, 0, rt + 0.06, d * 0.3); }
      else { b.gbox(0xfff2c0, 0.9, 0.9, 0.06, 0.6, -w * 0.18, rt + 0.02, d * 0.12); b.box(P.wood, 1.1, 0.24, 0.5, w * 0.2, rt + 0.1, -d * 0.16); b.ball(P.plant, 0.26, 0, w * 0.2 - 0.25, rt + 0.34, -d * 0.16); b.ball(P.food1, 0.2, 0, w * 0.2 + 0.22, rt + 0.32, -d * 0.16); }
      // and the side wall that faces the camera gets a row of windows of its own
      const sr = Math.max(1, Math.floor(h / 1.9)), sc = Math.max(1, Math.floor(d / 1.6));
      for (let i = 0; i < sc; i++) for (let j = 0; j < sr; j++) { const wz = -d / 2 + (i + 0.5) * (d / sc), wy = 1.4 + j * 1.8; if (wy > h - 0.5) continue; const sx = near === 2 ? -1 : 1; if ((i + j) % 3 !== 2) b.gbox(P.win, horror ? 1.7 : 1.2, 0.08, 0.8, 0.6, sx * (w / 2 + 0.02), wy, wz); else b.box(P.metalD, 0.08, 0.8, 0.6, sx * (w / 2 + 0.02), wy, wz); }
    }
    const cols = Math.floor(w / 1.4), rows = Math.floor(h / 1.9);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const lit = r.chance(horror ? 0.25 : 0.7);
      const wx = -w / 2 + (i + 0.5) * (w / cols), wy = 1.4 + j * 1.8;
      if (lit) b.gbox(P.win, horror ? 2.0 : 1.3, 0.6, 0.8, 0.08, wx, wy, d / 2 + 0.02);
      else b.box(P.metalD, 0.6, 0.8, 0.08, wx, wy, d / 2 + 0.02);
    }
    // door, sills, roofline
    b.box(horror ? P.metalD : P.wood, 0.9, 1.5, 0.1, -w * 0.25, 0.75, d / 2 + 0.03); b.box(horror ? P.accent : P.cloth2, 1.0, 0.1, 0.14, -w * 0.25, 1.56, d / 2 + 0.05);
    b.box(P.roof, w + 0.2, 0.14, 0.2, 0, h - 0.1, d / 2 + 0.06);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const wx = -w / 2 + (i + 0.5) * (w / cols), wy = 1.4 + j * 1.8; b.box(horror ? P.metalD : P.cloth2, 0.76, 0.08, 0.14, wx, wy - 0.46, d / 2 + 0.05); if (!horror && (i + j) % 2 === 0) { b.box(P.wood, 0.7, 0.14, 0.2, wx, wy - 0.56, d / 2 + 0.1); b.ball(P.plant, 0.14, 0, wx - 0.16, wy - 0.44, d / 2 + 0.12); b.ball(P.food1, 0.08, 0, wx + 0.14, wy - 0.4, d / 2 + 0.12); } if (horror && (i * 3 + j) % 4 === 0) { b.box(P.woodD, 0.8, 0.1, 0.05, wx, wy + 0.1, d / 2 + 0.08, 0, 0, 0.3); b.box(P.woodD, 0.8, 0.1, 0.05, wx, wy - 0.14, d / 2 + 0.08, 0, 0, -0.2); } }
    if (horror && near) { b.cyl(P.metalD, 0.1, 0.1, h * 0.8, 5, -w / 2 - 0.12, h * 0.45, d * 0.2); }
    else if (horror) { b.cyl(P.metalD, 0.1, 0.1, h * 0.8, 5, w / 2 + 0.12, h * 0.45, d * 0.2); b.box(P.metalD, 0.5, 0.4, 0.4, w * 0.2, h + 0.9, -d * 0.2); for (let i = 0; i < 3; i++) b.box(0x101114, 0.52, 0.04, 0.3, w * 0.2, h + 0.78 + i * 0.1, -d * 0.2); }
    else if (!near) { b.box(P.bldg, 0.6, 1.2, 0.6, w * 0.3, h + 1.2, -d * 0.2); b.box(P.roof, 0.7, 0.14, 0.7, w * 0.3, h + 1.84, -d * 0.2); }
    if (horror && r.chance(0.5) && !near) { b.cyl(P.metalD, 0.08, 0.08, 3, 5, w * 0.3, h + 2, 0); b.gbox(P.glow, 2.4, 0.2, 0.2, 0.2, w * 0.3, h + 3.5, 0); }
    if (!horror && r.chance(0.5)) for (let i = 0; i < 5; i++) b.box(i % 2 ? P.cloth2 : P.cloth1, w / 5, 0.08, 1.2, -w / 2 + (i + 0.5) * w / 5, 2.4, d / 2 + 0.55, 0.3);
  };
  const tree = () => {
    if (horror) { b.cyl(P.woodD, 0.14, 0.3, 3.4, 5, 0, 1.7, 0, 0.1, 0, 0.12); b.cyl(P.woodD, 0.06, 0.12, 1.6, 4, 0.5, 3.2, 0, 0, 0, -0.8); b.cyl(P.woodD, 0.05, 0.1, 1.3, 4, -0.4, 2.8, 0.2, 0.4, 0, 0.7); }
    else { b.cyl(P.woodD, 0.24, 0.32, 1.8, 6, 0, 0.9, 0); b.ball(P.plant, 1.5, 1, 0, 2.8, 0, 1, 0.9, 1); b.ball(P.plantD, 1.0, 1, 0.7, 2.3, 0.3); b.ball(P.plant, 0.9, 1, -0.6, 3.4, -0.2); }
  };
  const pine = () => PROPS.pine(b, P, r, horror);
  const stack = () => { // chimney / tower with light
    const h = r.range(7, 13);
    b.cyl(P.bldg, 0.9, 1.3, h, 8, 0, h / 2, 0); b.cyl(P.roof, 1.1, 1.1, 0.4, 8, 0, h, 0);
    b.gcyl(P.glow, 2.2, 0.8, 0.8, 0.3, 8, 0, h + 0.3, 0);
  };
  const crane = () => {
    b.box(P.metalD, 0.8, 11, 0.8, 0, 5.5, 0); b.box(P.metalD, 0.6, 0.6, 9, 0, 10.6, -3); b.box(P.accent, 1.4, 1.2, 1.4, 0, 10.6, 0.6);
    b.cyl(P.metalD, 0.04, 0.04, 5, 4, 0, 8, -6.5); b.box(P.metal, 1.2, 0.8, 1.2, 0, 5.3, -6.5); b.gbox(P.glow, 2.2, 0.2, 0.2, 0.2, 0, 11.4, 0.6);
  };
  const wheel = () => {
    b.torus(P.metalD, 5, 0.18, 0, 6.5, 0, 0, 0, 0, 20); b.torus(P.metal, 3.2, 0.1, 0, 6.5, 0, 0, 0, 0, 16);
    b.box(P.metalD, 0.4, 7, 0.4, -2, 3.4, 0, 0, 0, -0.3); b.box(P.metalD, 0.4, 7, 0.4, 2, 3.4, 0, 0, 0, 0.3);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.gbox(i % 2 ? P.glow : P.glow2, horror ? (i % 3 ? 0.3 : 2.4) : 1.8, 0.5, 0.5, 0.4, Math.cos(a) * 5, 6.5 + Math.sin(a) * 5, 0); b.box(P.metalD, 0.08, 5, 0.08, Math.cos(a) * 2.5, 6.5 + Math.sin(a) * 2.5, 0, 0, 0, a + H); }
  };
  const bigStall = () => PROPS.stall(b, P, r, horror);
  const sets = {
    patio: [[building, 16], [tree, 22], [bigStall, 6]],
    docks: [[building, 10], [crane, 5], [stack, 3]],
    festival: [[building, 18], [wheel, 2], [bigStall, 8], [tree, 6]],
    bazaar: [[building, 20], [stack, 6], [bigStall, 8]],
    peak: [[pine, 30], [building, 8], [stack, 2]],
    kitchen: [[building, 22], [stack, 6]],
  }[arenaId];
  for (const [fn, n] of sets) place(fn, n, fn === wheel || fn === crane ? 6 : 3.5, fn === wheel ? 12 : band, fn !== bigStall && fn !== tree, fn === tree ? 4.5 : fn === bigStall ? 3.4 : fn === pine ? 7 : 0, fn === wheel || fn === crane || fn === stack);
}
