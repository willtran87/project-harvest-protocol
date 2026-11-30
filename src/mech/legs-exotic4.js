// @ts-check
// Bespoke Cozy (Market) and War (Horror) 3D models for the fourth wave of exotic running gear:
//   paddleboat - Gravy Sidewheeler / IRONCLAD Paddle-Skiff (river-steamer / ironclad hull + twin giant side paddle-wheels)
//   clockwork  - Egg-Timer Windup / CHRONO Escapement (wide kitchen bell-timer / torsion-escapement dial + giant rear wind-up key & twin bells)
//   trolley    - Dim-Sum Tea Trolley / DISPENSER Minelayer (two-tier banquet trolley / combat minelayer + 3-slot rear steamer/mine chute)
// Kept in its own focused module (<30 KB) and re-exported through EXOTIC_LEGS in src/mech/legs-exotic.js.
import * as THREE from 'three';
import { nb, hz, bolts, put } from './animal.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const m = (cozy, warKey = 'P') => (hz() ? warKey : cozy);
const node = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

function hip(b, y) {
  b.cyl('K', 0.44, 0.52, 0.22, 12, 0, y - 0.08, 0);
  b.torus('L', 0.46, 0.045, 0, y + 0.04, 0, H, 0, 0, 12);
  b.cyl('SD', 0.36, 0.44, 0.2, 12, 0, y + 0.09, 0);
}

// ---------------------------------------------------------------------------------------------
// 1. Gravy Sidewheeler / IRONCLAD Paddle-Skiff: riverboat / ironclad monitor flanked by twin giant paddle-wheels (hipY = 1.78).
function buildPaddleWheel(pal, mat, R, W) {
  const b = nb(pal);
  b.ao = 0.13;
  const walnut = m(0x6e3a1a, 'P'), oak = m(0xb87030, 'PL'), brass = m(0xf4bc3c, 'L'), red = m(0xd83c2e, 'S'), hub = m(0x3e2212, 'K');
  /* Chunky riverboat drive hub + outer red/brass star-medallion cap + twin spoked rims + 10 deep watermill buckets / cleavers! */
  b.axle(hub, 0.17, W * 1.16, 12, 0, 0, 0);
  b.axle(red, 0.24, W * 0.92, 12, 0, 0, 0);
  b.axle(brass, 0.13, W * 1.24, 10, 0, 0, 0);
  for (const s of [-1, 1]) {
    b.torus(brass, R * 0.89, 0.042, s * W * 0.42, 0, 0, 0, H, 0, 20);
    b.torus(red, R * 0.58, 0.032, s * W * 0.4, 0, 0, 0, H, 0, 16);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU, cy = Math.cos(a), cz = Math.sin(a);
    for (const s of [-1, 1]) {
      b.box(brass, 0.036, R * 0.86, 0.05, s * W * 0.4, cy * R * 0.44, cz * R * 0.44, a);
    }
    if (hz()) {
      /* Heavy bevelled ironclad cleaver-paddles with bright tungsten bite edges & plasma vents! */
      b.rbox('PD', W * 0.98, 0.062, 0.175, 0, cy * (R - 0.055), cz * (R - 0.055), 0.016, a);
      b.box('L', W, 0.034, 0.055, 0, cy * (R - 0.014), cz * (R - 0.014), a);
      if (i % 2 === 0) b.gbox('G', 2.2, 0.1, 0.038, 0.048, 0, cy * (R - 0.018), cz * (R - 0.018), a);
    } else {
      /* Deep roasted-walnut & golden-oak riverboat paddle-buckets tipped with savoury broth foam! */
      b.rbox(i % 2 ? oak : walnut, W * 0.98, 0.065, 0.18, 0, cy * (R - 0.055), cz * (R - 0.055), 0.02, a);
      b.box(0xfff4dc, W * 0.92, 0.026, 0.045, 0, cy * (R - 0.012), cz * (R - 0.012), a);
    }
  }
  return b.build(mat);
}

export function paddleboatLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.78, R = 0.46, W = 0.44, px = 1.26, py = 0.49, pz = -0.02;
  const b = nb(pal);
  const porcelain = m(0xfff8ea, 'P'), copper = m(0xc4561e, 'PD'), brass = m(0xf2b838, 'L'), gravy = m(0x683214, 'K'), herb = m(0x64b83e, 'G'), red = m(0xd83c2e, 'S');

  if (hz()) {
    /* Broad, hunkered IRONCLAD river-monitor hull (`W = 1.68, L = 2.66`) + armoured casemate ram prow + twin diesel stacks! */
    b.tbox('PD', 1.66, 0.44, 2.42, 1.06, 1.04, 0, 0.28, 0.02);
    b.tbox('P', 1.58, 0.42, 2.24, 0.88, 0.9, 0, 0.7, 0.02);
    b.tbox('P', 1.38, 0.46, 0.72, 0.46, 0.62, 0, 0.56, 1.36, 0.16);
    b.tbox('K', 0.66, 0.36, 0.42, 0.22, 0.5, 0, 0.36, 1.66, 0.12);
    b.sym((s) => b.gbox('G', 2.4, 0.26, 0.07, 0.06, s * 0.38, 0.74, 1.4, 0, s * 0.28, 0));
    /* Wide armoured turret barbette (`r = 1.04 -> 0.60` up to hipY = 1.78 — squat, muscular, zero skinny neck!). */
    b.lathe('P', [[0, 0], [1.04, 0.04], [0.9, 0.38], [0.6, hipY - 0.9], [0, hipY - 0.86]], 16, 0, 0.88, -0.02);
    b.torus('L', 0.94, 0.052, 0, 1.12, -0.02, H, 0, 0, 16);
    b.sym((s) => {
      b.cyl('K', 0.13, 0.16, 0.64, 10, s * 0.44, 1.14, -1.14, -0.1);
      b.torus('L', 0.145, 0.03, s * 0.44, 1.41, -1.17, H - 0.1, 0, 0, 10);
      b.gcyl('G', 2.2, 0.095, 0.095, 0.06, 8, s * 0.44, 1.45, -1.18, -0.1);
    });
  } else {
    /* Sculpted porcelain & burnished-copper Gravy-Boat river-steamer (`W = 1.68, L = 2.66`)! */
    b.lathe(copper, [[0, 0], [0.78, 0.04], [0.88, 0.32], [0.9, 0.48], [0, 0.5]], 22, 0, 0.06, 0.04, 0, 0, 0, 0.96, 1.46);
    b.lathe(porcelain, [[0.82, 0], [0.9, 0.38], [0.86, 0.52], [0, 0.54]], 22, 0, 0.48, 0.04, 0, 0, 0, 0.96, 1.48);
    b.torus(brass, 0.88, 0.052, 0, 0.52, 0.04, H, 0, 0, 22);
    b.torus(red, 0.89, 0.036, 0, 0.72, 0.04, H, 0, 0, 22);
    /* Bold upward-swept porcelain gravy-pour spout prow (`z = 1.08..1.72`) with rich glossy roast-gravy pour! */
    b.tbox(porcelain, 1.02, 0.4, 0.74, 0.44, 0.72, 0, 0.78, 1.34, -0.24);
    b.tbox(gravy, 0.78, 0.13, 0.66, 0.32, 0.82, 0, 0.93, 1.32, -0.24);
    b.ball(gravy, 0.095, 0, 0, 0.78, 1.68, 0.85, 1.4, 0.85);
    /* Wide savoury gravy moat + broad copper-and-cream riverboat pilothouse (`r = 1.02 -> 0.60` up to hipY = 1.78)! */
    b.cyl(gravy, 0.84, 0.84, 0.08, 20, 0, 0.98, 0);
    b.lathe(copper, [[0, 0], [1.02, 0.04], [0.9, 0.32], [0, 0.34]], 20, 0, 0.98, -0.02);
    b.lathe(porcelain, [[0.88, 0], [0.76, 0.26], [0.6, hipY - 1.24], [0, hipY - 1.2]], 18, 0, 1.24, -0.02);
    b.torus(brass, 0.92, 0.054, 0, 1.22, -0.02, H, 0, 0, 20);
    b.rbox(0xffe268, 0.26, 0.075, 0.24, 0.32, 1.04, 0.72, 0.02, 0.08, 0.35, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.4;
      b.rbox(herb, 0.17, 0.042, 0.065, Math.sin(a) * 0.82, 1.03, Math.cos(a) * 0.82, 0.015, 0, a + 0.5, 0);
    }
    /* Twin tall brass & copper riverboat smokestacks aft (`x = ±0.44, z = -1.14, y = 0.88..1.50`)! */
    b.sym((s) => {
      b.cyl(brass, 0.115, 0.14, 0.64, 12, s * 0.44, 1.16, -1.14, -0.08);
      b.torus(copper, 0.15, 0.036, s * 0.44, 1.45, -1.16, H - 0.08, 0, 0, 12);
      b.torus(red, 0.13, 0.028, s * 0.44, 1.22, -1.15, H - 0.08, 0, 0, 12);
    });
  }

  /* Low-profile side paddle-box arches & outrigger axle beams (`x = ±1.26`, topping at `y = 0.98` well below arm sweep!). */
  b.sym((s) => {
    b.rbox(hz() ? 'PD' : copper, 0.58, 0.22, 0.44, s * 0.94, 0.54, pz, 0.045);
    b.rbox(hz() ? 'P' : porcelain, 0.5, 0.1, 0.88, s * px, 0.93, pz, 0.038);
    b.rbox(hz() ? 'L' : brass, 0.52, 0.07, 0.98, s * px, 0.86, pz, 0.028);
    for (const dir of [-1, 1]) {
      b.rbox(hz() ? 'PD' : copper, 0.48, 0.24, 0.15, s * px, 0.72, pz + dir * 0.43, 0.032, dir * 0.38);
    }
    b.rbox('SD', 0.12, 0.2, 0.24, s * (px + 0.26), py, pz, 0.03);
    bolts(b, [[s * (px + 0.2), 0.95, pz - 0.26], [s * (px + 0.2), 0.95, pz + 0.26]], brass, 0.042);
  });

  hip(b, hipY);
  const body = put(group, b.build(mat));

  /* Twin oversized port & starboard riverboat paddle-wheels (`left`, `right`). */
  const left = put(group, buildPaddleWheel(pal, mat, R, W), px, py, pz);
  const right = put(group, buildPaddleWheel(pal, mat, R, W), -px, py, pz);

  return { group, hipY, kind: 'paddleboat', mount: 'deck', seatCap: 0.22, body, paddle: { left, right, r: R } };
}

// ---------------------------------------------------------------------------------------------
// 2. Egg-Timer Windup / CHRONO Escapement: wide chef's bell-timer / clockwork escapement + giant rear wind-up key & twin bells (hipY = 1.76).
export function clockworkLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.76, R = 1.38;
  const b = nb(pal);
  const red = m(0xd8382a, 'P'), cream = m(0xfff7e6, 'PL'), brass = m(0xf2b432, 'L'), copper = m(0xc4581e, 'PD'), chrome = m(0xe6eff6, 'S'), ink = m(0x282428, 'K');

  /* Four chunky brass/tungsten claw-ball feet kissing the floor at y = 0.03..0.26 (`x = ±0.88, z = ±0.88`). */
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.ball(hz() ? 'K' : brass, 0.165, 1, sx * 0.88, 0.19, sz * 0.88, 1.15, 0.95, 1.15);
    b.cyl(hz() ? 'L' : copper, 0.13, 0.18, 0.14, 10, sx * 0.88, 0.28, sz * 0.88);
  }

  if (hz()) {
    /* Squat armoured CHRONO Escapement drum (`R = 1.38, y = 0.18..0.92`) + 16 exposed brass/gunmetal spur-gear teeth! */
    b.lathe('PD', [[0.6, 0], [R * 0.96, 0.08], [R, 0.44], [R * 0.94, 0.68], [0, 0.72]], 20, 0, 0.18, 0);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      b.rbox(i % 2 ? 'L' : 'P', 0.19, 0.24, 0.18, Math.sin(a) * (R + 0.05), 0.52, Math.cos(a) * (R + 0.05), 0.025, 0, a, 0);
    }
    b.gcyl('G', 2.4, R * 0.92, R * 0.92, 0.07, 20, 0, 0.78, 0);
    b.torus('L', R * 0.93, 0.058, 0, 0.86, 0, H, 0, 0, 20);
    /* Exposed front chrono-escapement balance-wheel port (`z = +1.28, y = 0.62`) so the clockwork theme pops from the front! */
    b.cyl('L', 0.38, 0.4, 0.14, 16, 0, 0.62, 1.24, H - 0.35);
    b.cyl('K', 0.3, 0.3, 0.16, 14, 0, 0.62, 1.26, H - 0.35);
    b.gtorus('G', 2.5, 0.22, 0.032, 0, 0.62, 1.32, -0.35, 0, 0, 14);
    /* Broad armoured escapement collar (`r = 1.08 -> 0.60` up to hipY = 1.76 — zero skinny neck!). */
    b.lathe('P', [[0, 0], [1.08, 0.04], [0.92, 0.38], [0.6, hipY - 0.88], [0, hipY - 0.84]], 18, 0, 0.86, 0);
    b.torus('L', 0.94, 0.052, 0, 1.14, 0, H, 0, 0, 18);
  } else {
    /* Wide retro tomato-red & brass Chef's Bell-Timer (`R = 1.38`): bold dial band + front clock face + flared red/brass collar! */
    b.lathe(red, [[0.6, 0], [R * 0.96, 0.08], [R, 0.38], [R * 0.98, 0.54], [0, 0.56]], 24, 0, 0.18, 0);
    b.lathe(cream, [[R * 0.97, 0], [R * 0.92, 0.24], [0, 0.26]], 24, 0, 0.68, 0);
    b.torus(brass, R * 0.96, 0.06, 0, 0.7, 0, H, 0, 0, 24);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, major = i % 3 === 0;
      b.rbox(major ? red : ink, major ? 0.12 : 0.07, 0.15, 0.1, Math.sin(a) * (R * 0.94), 0.83, Math.cos(a) * (R * 0.94), 0.015, -0.35, a, 0);
    }
    /* Oversized vintage front kitchen clock-dial (`z = +1.28, y = 0.62`) with brass bezel & crisp black hands! */
    b.cyl(brass, 0.4, 0.42, 0.14, 18, 0, 0.62, 1.24, H - 0.34);
    b.cyl(cream, 0.33, 0.33, 0.16, 18, 0, 0.62, 1.26, H - 0.34);
    b.box(ink, 0.045, 0.22, 0.04, -0.04, 0.69, 1.34, -0.34, 0, 0.42);
    b.box(red, 0.035, 0.26, 0.04, 0.06, 0.66, 1.35, -0.34, 0, -0.85);
    b.ball(brass, 0.05, 0, 0, 0.62, 1.35);
    /* Squat, wide tomato-red & copper knurled upper timer cap (`r = 1.08 -> 0.60` up to hipY = 1.76 — bold & rich!). */
    b.lathe(red, [[0, 0], [1.08, 0.04], [0.96, 0.32], [0, 0.34]], 22, 0, 0.88, 0);
    b.lathe(cream, [[0.92, 0], [0.78, 0.24], [0.6, hipY - 1.18], [0, hipY - 1.14]], 20, 0, 1.18, 0);
    b.torus(brass, 0.96, 0.056, 0, 1.16, 0, H, 0, 0, 22);
    b.torus(copper, 0.76, 0.046, 0, 1.42, 0, H, 0, 0, 20);
  }

  /* Twin oversized rear alarm-bell domes / arc-striker coils (`x = ±0.48, y = 1.06, z = -0.96`) + rear gearbox boss! */
  b.sym((s) => {
    b.cyl(brass, 0.055, 0.065, 0.28, 8, s * 0.48, 0.94, -0.94, -0.22);
    if (hz()) {
      b.lathe('L', [[0.3, 0], [0.29, 0.14], [0.19, 0.24], [0, 0.26]], 16, s * 0.48, 1.02, -0.96, -0.22);
      b.gtorus('G', 2.6, 0.28, 0.034, s * 0.48, 1.06, -0.96, H - 0.22, 0, 0, 16);
    } else {
      b.lathe(chrome, [[0.31, 0], [0.3, 0.15], [0.2, 0.25], [0, 0.27]], 18, s * 0.48, 1.02, -0.96, -0.22);
      b.torus(brass, 0.31, 0.026, s * 0.48, 1.03, -0.96, H - 0.22, 0, 0, 16);
      b.ball(brass, 0.065, 0, s * 0.48, 1.3, -1.02);
    }
  });
  b.tube(hz() ? 'K' : copper, 0.25, 0.3, 12, 0, 0.78, -1.24);
  b.torus(brass, 0.27, 0.046, 0, 0.78, -1.34, 0, 0, 0, 14);

  hip(b, hipY);
  const body = put(group, b.build(mat));

  /* Central vibrating bell-striker hammer (`hammer`, pivots around Z at (0, 0.92, -0.96) between the twin bells!). */
  const hammer = node(group, 0, 0.92, -0.96), hb = nb(pal);
  hb.ao = 0.08;
  hb.cyl(brass, 0.038, 0.046, 0.3, 8, 0, 0.15, -0.02);
  if (hz()) hb.gball('G', 2.6, 0.1, 1, 0, 0.31, -0.03);
  else hb.ball(brass, 0.1, 1, 0, 0.31, -0.03);
  put(hammer, hb.build(mat));

  /* Giant rear wind-up key (`key`, spins around Z at (0, 0.78, -1.36) — 1.06 m span, safely clear of ground at every angle!). */
  const key = node(group, 0, 0.78, -1.36), kb = nb(pal);
  kb.ao = 0.1;
  kb.tube(brass, 0.11, 0.42, 12, 0, 0, -0.2);
  kb.tube(copper, 0.16, 0.14, 12, 0, 0, -0.4);
  if (hz()) {
    /* Huge 4-wing industrial cruciform torsion wind-up key with glowing chrono nodes! */
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      kb.rbox('L', 0.12, 0.42, 0.1, Math.cos(a) * 0.22, Math.sin(a) * 0.22, -0.42, 0.028, 0, 0, a - H);
      kb.torus('P', 0.14, 0.042, Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.42, 0, 0, 0, 12);
      kb.gball('G', 2.4, 0.06, 0, Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.42);
    }
  } else {
    /* Exaggerated twin-loop brass figure-8 clockwork wind-up key (`1.06 m` wide, proud out the stern)! */
    for (const s of [-1, 1]) {
      kb.torus(brass, 0.24, 0.064, s * 0.29, 0, -0.42, 0, 0, 0, 20);
      kb.rbox(copper, 0.18, 0.12, 0.1, s * 0.1, 0, -0.42, 0.03);
    }
    kb.torus(copper, 0.13, 0.044, 0, 0, -0.46, 0, 0, 0, 12);
  }
  put(key, kb.build(mat));

  return { group, hipY, kind: 'clockwork', mount: 'deck', seatCap: 0.22, body, clock: { key, hammer } };
}

// ---------------------------------------------------------------------------------------------
// 3. Dim-Sum Tea Trolley / DISPENSER Minelayer: two-tier banquet trolley / engineer bogie + 3-slot rear trap chute (hipY = 1.80).
export function buildTrapItem(pal, mat) {
  const b = nb(pal);
  b.ao = 0.12;
  const bamboo = m(0xdca652, 'P'), bambooD = m(0x8e5620, 'PD'), bun = m(0xfffaf0, 'L'), roe = m(0xe8482e, 'S');
  if (hz()) {
    /* Heavy octagonal proximity puck-mine with 4 clamp lugs + bright armed `'G'` ring & sensor eye! */
    b.cyl('PD', 0.3, 0.33, 0.15, 10, 0, 0, 0);
    b.cyl('K', 0.21, 0.24, 0.18, 10, 0, 0.02, 0);
    b.gtorus('G', 2.5, 0.23, 0.032, 0, 0.085, 0, H, 0, 0, 12);
    b.gball('G', 2.6, 0.08, 0, 0, 0.115, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      b.rbox('L', 0.085, 0.12, 0.11, Math.sin(a) * 0.31, 0, Math.cos(a) * 0.31, 0.02, 0, a, 0);
    }
  } else {
    /* Authentic woven bamboo dim-sum steamer basket (`r = 0.32`) with dark rim weave & 3 roe-topped shumai dumplings! */
    b.cyl(bamboo, 0.32, 0.32, 0.18, 16, 0, 0, 0);
    b.torus(bambooD, 0.32, 0.034, 0, 0.075, 0, H, 0, 0, 16);
    b.torus(bambooD, 0.32, 0.034, 0, -0.075, 0, H, 0, 0, 16);
    b.cyl(0x5c3614, 0.27, 0.27, 0.045, 14, 0, 0.055, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.3, dx = Math.sin(a) * 0.125, dz = Math.cos(a) * 0.125;
      b.ball(bun, 0.105, 1, dx, 0.11, dz, 1.08, 0.88, 1.08);
      b.ball(roe, 0.042, 0, dx, 0.19, dz);
    }
  }
  return b.build(mat);
}

export function trolleyLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.8, wr = 0.33, wx = 0.82, wy = 0.36, wz = 0.76;
  const b = nb(pal);
  const rosewood = m(0x68241c, 'P'), crimson = m(0xc8322b, 'S'), brass = m(0xf2b83a, 'L'), cream = m(0xfff8ec, 'PL'), jade = m(0x5ec896, 'G');

  if (hz()) {
    /* Stubby armoured DISPENSER Minelayer bogie (`W = 1.60, D = 2.18`) + front dozer-bumper + side ammo panniers! */
    b.rbox('PD', 1.58, 0.24, 2.1, 0, 0.48, 0.04, 0.06);
    b.rbox('P', 1.52, 0.42, 1.94, 0, 0.78, 0.06, 0.09);
    b.tbox('L', 1.66, 0.24, 0.3, 0.86, 0.9, 0, 0.48, 1.2, 0.22);
    b.sym((s) => {
      b.rbox('SD', 0.24, 0.34, 1.54, s * 0.8, 0.72, 0.08, 0.05);
      b.gbox('G', 2.3, 0.22, 0.07, 0.06, s * 0.48, 0.78, 1.08);
    });
    b.lathe('P', [[0, 0], [0.98, 0.04], [0.84, 0.36], [0.6, hipY - 0.96], [0, hipY - 0.92]], 16, 0, 0.94, 0.04);
    b.torus('L', 0.88, 0.048, 0, 1.18, 0.04, H, 0, 0, 16);
  } else {
    /* Ornate two-tier Rosewood & Brass Dim-Sum Banquet Trolley (`W = 1.58, D = 2.14`)! */
    b.rbox(rosewood, 1.58, 0.15, 2.1, 0, 0.46, 0.04, 0.048);
    b.rbox(rosewood, 1.54, 0.15, 1.98, 0, 0.88, 0.06, 0.048);
    b.rbox(crimson, 1.46, 0.18, 0.14, 0, 0.76, 1.04, 0.032);
    b.box(brass, 1.48, 0.045, 0.16, 0, 0.68, 1.04);
    /* Four turned brass corner posts + brass gallery rails around the upper banquet tray! */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.cyl(brass, 0.055, 0.06, 0.58, 10, sx * 0.7, 0.7, 0.05 + sz * 0.88);
      b.ball(brass, 0.076, 0, sx * 0.7, 1.02, 0.05 + sz * 0.88);
    }
    b.sym((s) => {
      b.rbox(brass, 0.048, 0.048, 1.76, s * 0.7, 1.0, 0.05, 0.016);
      for (const z of [-0.45, 0.05, 0.55]) b.cyl(brass, 0.03, 0.03, 0.34, 6, s * 0.7, 0.68, z);
    });
    b.rbox(brass, 1.42, 0.048, 0.048, 0, 1.0, 0.93, 0.016);
    /* Porcelain jasmine teapot & jade teacups on the front serving shelf (`z = +0.76, y = 1.02`)! */
    b.ball(cream, 0.145, 1, 0.36, 1.05, 0.74, 1.1, 0.88, 1.1);
    b.ball(brass, 0.042, 0, 0.36, 1.19, 0.74);
    b.cyl(jade, 0.068, 0.052, 0.095, 10, -0.34, 0.99, 0.76);
    b.cyl(jade, 0.068, 0.052, 0.095, 10, -0.16, 0.99, 0.8);
    /* Broad crimson-brocade & rosewood lazy-susan pedestal (`r = 0.98 -> 0.60` up to hipY = 1.80)! */
    b.lathe(crimson, [[0, 0], [0.98, 0.04], [0.84, 0.36], [0.6, hipY - 0.94], [0, hipY - 0.9]], 18, 0, 0.94, 0.04);
    b.torus(brass, 0.9, 0.052, 0, 1.14, 0.04, H, 0, 0, 18);
    b.torus(rosewood, 0.74, 0.046, 0, 1.42, 0.04, H, 0, 0, 18);
  }

  /* Twin angled rear dispenser chute rails (`z = -0.78..-1.62, y = 0.96..0.44`, pitch = -0.56 rad) + caster forks! */
  b.sym((s) => {
    b.rbox(hz() ? 'L' : brass, 0.08, 0.095, 1.04, s * 0.36, 0.7, -1.2, 0.025, -0.56);
    b.rbox(hz() ? 'PD' : rosewood, 0.065, 0.145, 1.0, s * 0.39, 0.64, -1.2, 0.02, -0.56);
    for (const sz of [-1, 1]) {
      b.rbox(brass, 0.12, 0.22, 0.18, s * wx, wy + 0.12, sz * wz, 0.03);
    }
  });
  b.rbox(hz() ? 'K' : rosewood, 0.8, 0.09, 0.14, 0, 0.43, -1.62, 0.025, -0.56);

  hip(b, hipY);
  const body = put(group, b.build(mat));

  /* 3 physical Steamer Baskets / Proximity Puck-Mines (`rack: [p0, p1, p2]`) perched along the angled rear chute! */
  const slots = [
    [0, 0.54, -1.48],
    [0, 0.75, -1.18],
    [0, 0.96, -0.88],
  ];
  const rack = slots.map(([x, y, z]) => {
    const item = put(group, buildTrapItem(pal, mat), x, y, z);
    item.rotation.x = -0.56;
    return item;
  });

  /* Four spoked brass casters / bogie wheels (`wheels`, `wr = 0.33` at `y = 0.36` so `min.y = 0.03`!). */
  const wheels = [];
  for (const s of [1, -1]) for (const sz of [1, -1]) {
    const wb = nb(pal);
    wb.ao = 0.12;
    wb.axle(m(0x382820, 'K'), wr, 0.18, 14, 0, 0, 0);
    wb.torus(brass, wr * 0.76, 0.03, 0, 0, 0, 0, H, 0, 14);
    wb.axle(brass, wr * 0.28, 0.22, 8, 0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      wb.box(brass, 0.12, 0.04, wr * 0.76, 0, Math.cos(a) * wr * 0.38, Math.sin(a) * wr * 0.38, a + H);
    }
    wheels.push(put(group, wb.build(mat), s * wx, wy, sz * wz));
  }

  return { group, hipY, kind: 'trolley', mount: 'deck', seatCap: 0.22, body, trolley: { wheels, rack, r: wr } };
}

export const EXOTIC_LEGS_4 = { paddleboat: paddleboatLegs, clockwork: clockworkLegs, trolley: trolleyLegs };
