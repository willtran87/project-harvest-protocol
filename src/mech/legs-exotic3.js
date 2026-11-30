// @ts-check
// Bespoke Cozy (Market) and War (Horror) 3D models for the third wave of exotic running gear:
//   zamboni - Gelato Resurfacer / GLACIER Cryo-Sled (rink-grooming gelato cart / cryo-tanker with front shaver auger & rear squeegee)
//   tesla   - Eggbeater Dynamo / TESLA-COIL Skates (twin canted open-wire copper balloon-whisk / Tesla-coil rollers + dynamo rotor)
//   mortar  - Granite Mortar & Pestle / THUMPER Pile-Driver (wide basalt molcajete / seismic tripod + spring-loaded drop-hammer pestle)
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
// 1. Gelato Resurfacer / GLACIER Cryo-Sled: boxy rink-resurfacer / cryo-groomer with front shaver auger & rear squeegee (hipY = 1.86).
export function zamboniLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.86, wr = 0.34, wx = 0.82, wz = 0.78;
  const b = nb(pal);
  const mint = m(0x7ed8c8, 'P'), cream = m(0xfff8ec, 'L'), berry = m(0xf0688c, 'S'), chrome = m(0xdce6ee, 'PL'), waffle = m(0xdca054, 'PD');

  /* Wide, boxy-rounded Zamboni / Cryo-Groomer cab deck (`y = 0.24..1.08`, kept compact laterally above 0.90 so arms clear!). */
  b.rbox(mint, 1.56, 0.56, 2.28, 0, 0.72, 0.04, 0.14);
  b.rbox(cream, 1.66, 0.14, 2.38, 0, 0.46, 0.04, 0.05);
  if (hz()) {
    /* Sloped armoured cryo-tanker cab + front ice-breaker hood + aft liquid-nitrogen bottle & frost vents! */
    b.tbox('P', 1.32, 0.58, 1.44, 0.8, 0.82, 0, 1.32, 0.02);
    b.tbox('PL', 1.48, 0.34, 0.68, 0.72, 0.78, 0, 0.66, 1.32, 0.18);
    b.axle('PD', 0.32, 1.18, 14, 0, 1.16, -0.86);
    b.sym((s) => {
      b.torus('L', 0.33, 0.038, s * 0.38, 1.16, -0.86, 0, H, 0, 14);
      b.gbox('G', 2.4, 0.22, 0.08, 0.06, s * 0.46, 0.76, 1.58);
      b.rbox('SD', 0.34, 0.32, 2.12, s * 0.84, 0.32, 0.04, 0.06);
    });
    b.gcyl('G', 2.2, 0.16, 0.16, 1.06, 12, 0, 1.16, -0.86, 0, 0, H);
  } else {
    /* Pastel-mint & cream vintage gelato-rink Zamboni cab + strawberry racing stripe + frosted sorbet barrel aft! */
    b.lathe(mint, [[0, 0], [0.84, 0.04], [0.76, 0.36], [0.58, hipY - 0.98], [0, hipY - 0.94]], 18, 0, 0.98, 0.02, 0, 0, 0, 0.96, 1.08);
    b.torus(berry, 0.74, 0.052, 0, 1.24, 0.02, H, 0, 0, 18);
    b.rbox(berry, 1.68, 0.1, 2.34, 0, 0.68, 0.04, 0.035);
    /* Sloped front hood with twin vintage chrome headlights & waffle-cone bumper trim! */
    b.rbox(cream, 1.46, 0.32, 0.62, 0, 0.74, 1.22, 0.09, 0.16);
    b.rbox(waffle, 1.64, 0.14, 0.22, 0, 0.48, 1.48, 0.045);
    b.sym((s) => {
      b.tube(chrome, 0.13, 0.12, 12, s * 0.48, 0.78, 1.48);
      b.gball(0xdff8ff, 2.2, 0.095, 0, s * 0.48, 0.78, 1.54);
      b.rbox(mint, 0.34, 0.28, 2.08, s * 0.84, 0.32, 0.04, 0.06);
    });
    /* Frosted horizontal gelato/sorbet conditioner drum on the aft deck (tucked at y = 1.14, z = -0.86 below packs). */
    b.axle(cream, 0.3, 1.16, 14, 0, 1.14, -0.86);
    b.sym((s) => b.torus(berry, 0.31, 0.035, s * 0.36, 1.14, -0.86, 0, H, 0, 14));
    b.ball(0x98f0e2, 0.16, 1, 0, 1.44, -0.86, 1.1, 0.8, 1.1);
  }
  /* Front auger shroud & rear squeegee tow-hitch brackets. */
  b.sym((s) => {
    b.rbox('SD', 0.14, 0.26, 0.36, s * 0.82, 0.34, 1.26, 0.035);
    b.cyl(chrome, 0.045, 0.045, 0.46, 8, s * 0.56, 0.34, -1.16, 1.22);
  });
  hip(b, hipY);
  const body = put(group, b.build(mat));

  /* Front spinning shaved-ice / cryo-breaker auger (`auger`, spins around X at y = 0.28, z = 1.34). */
  const ab = nb(pal);
  ab.ao = 0.12;
  ab.axle(hz() ? 'K' : chrome, 0.14, 1.56, 12, 0, 0, 0);
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 0.15, a = i * 0.75;
    ab.cbox(hz() ? 'L' : (i % 2 ? 0xbfefff : chrome), 0.045, 0.42, 0.12, x, 0, 0, 0.015, a, 0.35, 0);
  }
  const auger = put(group, ab.build(mat), 0, 0.28, 1.34);

  /* Trailing hinged rink-conditioner squeegee & frost-spreader bar (`squeegee`, pivots at y = 0.24, z = -1.18). */
  const squeegee = node(group, 0, 0.24, -1.18), sqb = nb(pal);
  sqb.ao = 0.12;
  sqb.sym((s) => sqb.rbox(chrome, 0.08, 0.08, 0.34, s * 0.56, 0.04, -0.14, 0.02, -0.12));
  sqb.rbox(hz() ? 'PD' : chrome, 1.94, 0.14, 0.2, 0, -0.02, -0.32, 0.04);
  if (hz()) {
    sqb.gbox('G', 2.4, 1.82, 0.06, 0.08, 0, -0.08, -0.4);
    for (let i = -3; i <= 3; i++) sqb.tube('K', 0.045, 0.14, 6, i * 0.24, -0.06, -0.42);
  } else {
    /* Wide blue-and-white rink-conditioning towel skirt kissing the ice at y = 0.03! */
    sqb.rbox(0x5ec8f2, 1.9, 0.12, 0.24, 0, -0.12, -0.34, 0.035);
    for (let i = -3; i <= 3; i++) sqb.box(cream, 0.12, 0.13, 0.26, i * 0.26, -0.12, -0.34);
  }
  put(squeegee, sqb.build(mat));

  /* Four tucked low bogie wheels (`wheels`). */
  const wheels = [];
  for (const s of [1, -1]) for (const z of [wz, -wz]) {
    const wb = nb(pal);
    wb.ao = 0.12;
    wb.axle(m(0x3a4048, 'K'), wr, 0.22, 14, 0, 0, 0);
    wb.axle(cream, wr * 0.56, 0.25, 10, 0, 0, 0);
    wb.axle(hz() ? 'PD' : berry, wr * 0.26, 0.27, 8, 0, 0, 0);
    wheels.push(put(group, wb.build(mat), s * wx, wr, z));
  }

  return { group, hipY, kind: 'zamboni', mount: 'deck', seatCap: 0.22, body, zamboni: { wheels, auger, squeegee, r: wr } };
}

// ---------------------------------------------------------------------------------------------
// 2. Eggbeater Dynamo / TESLA-COIL Skates: twin oversized open-wire copper balloon-whisk / Tesla-cage rollers (hipY = 1.78).
function buildWhiskRoller(pal, mat) {
  const b = nb(pal);
  b.ao = 0.12;
  const copper = m(0xc4581e, 'P'), brass = m(0xf0b232, 'L'), cream = m(0xfff6e4, 'PL'), blue = m(0x7ee8ff, 'G');
  const R = 0.45, L = 2.04;
  /* Central spindle + glowing dynamo core rod + fore/aft porcelain/tungsten end hubs. */
  b.tube(hz() ? 'K' : copper, 0.12, L, 10, 0, 0, 0);
  b.gtube(blue, hz() ? 2.5 : 1.9, 0.072, L * 0.78, 8, 0, 0, 0);
  for (const dir of [1, -1]) {
    b.tube(hz() ? cream : 0x3868b8, 0.21, 0.24, 12, 0, 0, dir * (L * 0.44));
    b.torus(brass, 0.225, 0.04, 0, 0, dir * (L * 0.35), 0, 0, 0, 12);
    b.cone(hz() ? 'PD' : copper, 0.2, 0.24, 12, 0, 0, dir * (L * 0.5 + 0.08), dir > 0 ? H : -H);
  }
  if (hz()) {
    /* 5 heavy copper-wound Tesla induction rings + 6 longitudinal conductor bars around the open cage! */
    for (let k = -2; k <= 2; k++) {
      const rRing = R * (1 - Math.abs(k) * 0.09);
      b.torus(k % 2 ? 'P' : 'L', rRing, 0.048, 0, 0, k * 0.34, 0, 0, 0, 18);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, cx = Math.cos(a) * (R - 0.04), cy = Math.sin(a) * (R - 0.04);
      b.rbox('L', 0.065, 0.065, L * 0.76, cx, cy, 0, 0.02, 0, 0, a);
      if (i % 2 === 0) b.gbox('G', 2.4, 0.05, 0.05, 0.28, cx * 1.03, cy * 1.03, 0, 0, 0, a);
    }
  } else {
    /* 6 chunky burnished-copper & brass balloon-whisk wire loops forming a bold 3D eggbeater cage! */
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.torus(i % 2 ? copper : brass, R * 0.94, 0.052, 0, 0, 0, 0, H, a, 22);
    }
    for (const z of [-0.42, 0, 0.42]) b.torus(copper, R * (z ? 0.88 : 0.96), 0.038, 0, 0, z, 0, 0, 0, 18);
    /* Whipped meringue puffs & static sugar glints clinging to the whisk wires! */
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3, z = (i - 2.5) * 0.24;
      b.ball(cream, 0.085, 0, Math.cos(a) * (R - 0.04), Math.sin(a) * (R - 0.04), z);
    }
  }
  return b.build(mat);
}

export function teslaLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.78, R = 0.45, sx = 1.14, cy = 0.53;
  const b = nb(pal);
  const cobalt = m(0x3262b4, 'S'), porcelain = m(0xfbf2e2, 'PL'), copper = m(0xc4581e, 'P'), brass = m(0xf0b232, 'L');

  /* Wide, hunkered cobalt-and-cream ceramic mixing-bowl / armoured dynamo stator housing (`r = 0.98 -> 0.58`) with zero skinny neck. */
  if (hz()) {
    b.rbox('P', 1.42, 0.46, 1.56, 0, 0.96, 0, 0.12);
    b.tbox('PD', 1.24, 0.56, 1.32, 0.8, 0.8, 0, 1.42, 0);
    /* Twin crackling Jacob's-ladder arc horns on the aft fenders! */
    b.sym((s) => {
      b.cyl('L', 0.032, 0.045, 0.52, 6, s * 0.52, 1.16, -0.84, -0.22, 0, s * -0.28);
      b.cyl('L', 0.032, 0.045, 0.52, 6, s * 0.32, 1.16, -0.84, -0.22, 0, s * 0.28);
      b.gball('G', 2.6, 0.065, 0, s * 0.42, 1.36, -0.9);
    });
  } else {
    /* Rich cobalt-blue & cream ceramic mixing bowl + burnished copper gearbox collar! */
    b.lathe(cobalt, [[0, 0], [0.98, 0.04], [0.94, 0.34], [0.8, 0.62], [0, 0.64]], 20, 0, 0.72, 0);
    b.lathe(porcelain, [[0.78, 0], [0.74, 0.22], [0.58, hipY - 1.24], [0, hipY - 1.2]], 18, 0, 1.24, 0);
    b.torus(brass, 0.93, 0.056, 0, 1.02, 0, H, 0, 0, 20);
    b.torus(copper, 0.79, 0.05, 0, 1.28, 0, H, 0, 0, 18);
  }
  /* Heavy canted outrigger yokes clamping both whisk/Tesla cages at (±1.14, 0.49) below arm sweep! */
  b.sym((s) => {
    b.cbox(copper, 0.68, 0.18, 0.38, s * 0.8, 0.82, 0, 0.04, 0, 0, s * -0.32);
    for (const dir of [1, -1]) {
      const z = dir * 1.08;
      b.cbox(brass, 0.66, 0.16, 0.22, s * 0.78, 0.72, z * 0.8, 0.035, 0, dir * s * -0.22, s * -0.34);
      b.rbox('SD', 0.28, 0.3, 0.24, s * sx, cy + 0.02, z, 0.05);
      bolts(b, [[s * (sx + 0.09), cy + 0.12, z], [s * (sx - 0.09), cy + 0.12, z]], porcelain, 0.044);
    }
  });
  hip(b, hipY);
  const body = put(group, b.build(mat));

  /* Twin spinning open-wire whisk / Tesla rollers (`left`, `right`) + rear spinning Dynamo gear & charge orb (`gear`). */
  const left = put(group, buildWhiskRoller(pal, mat), sx, cy, 0);
  const right = put(group, buildWhiskRoller(pal, mat), -sx, cy, 0);

  const gear = node(group, 0, 1.02, -0.92), gb = nb(pal);
  gb.ao = 0.1;
  gb.torus(brass, 0.32, 0.045, 0, 0, 0, 0, 0, 0, 16);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    gb.box(copper, 0.06, 0.68, 0.05, 0, 0, 0, 0, 0, a);
  }
  gb.gball(hz() ? 'G' : 0x8aefff, 2.5, 0.15, 1, 0, 0, -0.06);
  put(gear, gb.build(mat));

  return { group, hipY, kind: 'tesla', mount: 'deck', seatCap: 0.22, body, tesla: { left, right, gear, r: R } };
}

// ---------------------------------------------------------------------------------------------
// 3. Granite Mortar & Pestle / THUMPER Pile-Driver: wide basalt molcajete / seismic tripod + reciprocating drop-hammer pestle (hipY = 1.82).
export function mortarLegs(l, pal, mat) {
  const group = new THREE.Group();
  const hipY = 1.82, R = 1.36;
  const basalt = m(0x46444c, 'P'), basaltD = m(0x2c2a30, 'PD'), marble = m(0xfff7e8, 'L'), brass = m(0xe6a83a, 'SL'), salsa = m(0xd8442f, 'S'), avo = m(0x74c248, 'G');

  /* Wide, planted 3-footed molcajete / armoured seismic tripod kissing the ground at y = 0.03 + broad upper dome! */
  const b = nb(pal);
  b.ao = 0.15;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI;
    b.rbox(basaltD, 0.48, 0.34, 0.62, Math.sin(a) * 1.02, 0.2, Math.cos(a) * 1.02, 0.09, 0, a, 0);
    if (hz()) {
      b.tbox('K', 0.54, 0.14, 0.72, 0.82, 0.82, Math.sin(a) * 1.08, 0.1, Math.cos(a) * 1.08, 0, a, 0);
      b.gbox('G', 2.1, 0.24, 0.06, 0.06, Math.sin(a) * 1.36, 0.12, Math.cos(a) * 1.36, 0, a, 0);
    }
  }
  if (hz()) {
    /* Squat octagonal seismic blast-bowl + flared armoured reactor housing (`r = 1.02 -> 0.58` up to hipY = 1.82). */
    b.lathe('P', [[0.52, 0], [R * 0.94, 0.16], [R, 0.52], [R * 0.88, 0.68], [0.98, 0.72], [0.84, 1.16], [0.58, hipY - 0.22], [0, hipY - 0.18]], 16, 0, 0.18, 0);
    b.torus('PD', R * 0.95, 0.075, 0, 0.72, 0, H, 0, 0, 16);
    b.gcyl('G', 2.3, 0.98, 0.98, 0.06, 16, 0, 0.94, 0);
  } else {
    /* Chunky carved volcanic-basalt molcajete bowl (`R = 1.36`) brimming with guacamole/salsa + terracotta spice dome! */
    b.lathe(basalt, [[0.5, 0], [R * 0.92, 0.14], [R, 0.54], [R * 0.94, 0.68], [R * 0.8, 0.68], [R * 0.72, 0.42], [0.5, 0]], 22, 0, 0.18, 0);
    b.torus(basaltD, R * 0.94, 0.068, 0, 0.82, 0, H, 0, 0, 22);
    /* Rich green guacamole & salsa rim + lime wedges, cherry tomato halves, and cilantro leaves! */
    b.cyl(avo, R * 0.8, R * 0.8, 0.08, 20, 0, 0.76, 0);
    b.lathe(salsa, [[0, 0], [0.96, 0.04], [0.88, 0.36], [0.74, 0.68], [0.58, hipY - 0.82], [0, hipY - 0.78]], 18, 0, 0.8, 0);
    b.torus(brass, 0.88, 0.052, 0, 1.08, 0, H, 0, 0, 18);
    b.torus(marble, 0.7, 0.044, 0, 1.4, 0, H, 0, 0, 18);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.35, rx = Math.sin(a) * 1.04, rz = Math.cos(a) * 1.04;
      if (i % 3 === 0) b.ball(0xd83226, 0.11, 0, rx, 0.84, rz, 1.1, 0.75, 1.1);
      else if (i % 3 === 1) b.cyl(0xd8f268, 0.13, 0.13, 0.05, 8, rx, 0.84, rz, 0.35, a, 0.25);
      else b.rbox(0xfff0c8, 0.14, 0.05, 0.14, rx, 0.83, rz, 0.015, 0.2, a, 0);
    }
  }
  /* Twin side coil-spring guide towers (`x = ±0.98, y = 0.42..0.92`, tucked cleanly below arm height!). */
  b.sym((s) => {
    b.cyl('K', 0.075, 0.075, 0.58, 8, s * 0.98, 0.66, 0.38);
    for (let k = 0; k < 4; k++) b.torus(brass, 0.13, 0.028, s * 0.98, 0.46 + k * 0.12, 0.38, H, 0, 0, 10);
  });
  hip(b, hipY);
  const body = put(group, b.build(mat));

  /* Reciprocating Pestle / Drop-Hammer (`ram`): lower crusher head under the arch + front-bridged marble pestle / tungsten hammer! */
  const ram = node(group, 0, 0, 0), rb = nb(pal);
  rb.ao = 0.13;
  /* Heavy underbelly seismic foot-stamp (`y = 0.05..0.34`) + twin crosshead arms to `(±0.98, 0.86, 0.38)` + proud front pestle ram (`z = 1.18`)! */
  rb.cyl(hz() ? 'L' : marble, 0.48, 0.58, 0.24, 16, 0, 0.17, 0);
  rb.torus(brass, 0.54, 0.042, 0, 0.1, 0, H, 0, 0, 16);
  rb.rbox(hz() ? 'PD' : brass, 2.08, 0.12, 0.2, 0, 0.88, 0.38, 0.035);
  rb.rbox(hz() ? 'PD' : brass, 0.36, 0.13, 0.88, 0, 0.88, 0.78, 0.035);
  if (hz()) {
    /* Front vertical tungsten drop-hammer piston (`z = 1.18, y = 0.16..0.96`) with glowing kinetic impact ring! */
    rb.cyl('L', 0.22, 0.28, 0.72, 12, 0, 0.56, 1.18);
    rb.cyl('K', 0.32, 0.36, 0.18, 12, 0, 0.18, 1.18);
    rb.gcyl('G', 2.4, 0.34, 0.34, 0.055, 12, 0, 0.28, 1.18);
  } else {
    /* Iconic chunky cream-marble pestle (`z = 1.18, y = 0.14..0.98`) with rounded grinding bulb & brass collar! */
    rb.lathe(marble, [[0, 0], [0.28, 0.05], [0.3, 0.22], [0.2, 0.56], [0.24, 0.78], [0, 0.84]], 14, 0, 0.12, 1.18);
    rb.torus(brass, 0.24, 0.032, 0, 0.68, 1.18, H, 0, 0, 12);
    rb.ball(avo, 0.085, 0, 0.16, 0.22, 1.38, 1.2, 0.7, 1.1);
  }
  put(ram, rb.build(mat));

  return { group, hipY, kind: 'mortar', mount: 'deck', seatCap: 0.22, body, mortar: { ram } };
}

export const EXOTIC_LEGS_3 = { zamboni: zamboniLegs, tesla: teslaLegs, mortar: mortarLegs };
