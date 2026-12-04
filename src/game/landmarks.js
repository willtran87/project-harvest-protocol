// @ts-check
// Arena centerpieces (animated landmarks), mid-size set pieces, and destructible props.
// Everything has a cozy skin and a war-layer counterpart.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { rand } from '../core/util.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const ring = (n, r, fn, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; fn(Math.cos(a) * r, Math.sin(a) * r, a, i); } };

// ---------------------------------------------------------------------
// Centerpieces -> { group, boxes:[{x,z,hx,hz,h}], update(dt,t,fx) }  (local coords, origin at the plaza centre)
// ---------------------------------------------------------------------
function basin(b, P, r, horror) {
  b.cyl(P.stoneD, r, r + 0.3, 0.5, 20, 0, 0.25, 0); b.cyl(P.stone, r - 0.1, r - 0.1, 0.2, 20, 0, 0.56, 0);
  b.cyl(horror ? 0x0c1a14 : 0x7fd0e8, r - 0.5, r - 0.5, 0.06, 20, 0, 0.6, 0);
  b.gcyl(horror ? P.glow2 : 0xbfefff, horror ? 1.2 : 0.9, r - 1.2, r - 1.2, 0.02, 20, 0, 0.64, 0);
  ring(12, r + 0.02, (x, z, a) => b.box(P.stoneD, 0.5, 0.7, 0.3, x, 0.35, z, 0, -a + H, 0));
}

const CENTER = {
  // Teapot fountain / ration dispenser spire
  patio(P, horror) {
    const group = new THREE.Group();
    const b = new Builder(P);
    basin(b, P, 4.4, horror);
    let spin = null;
    if (!horror) {
      b.cyl(P.stone, 1.0, 1.4, 1.6, 10, 0, 1.3, 0);
      b.ball(P.cloth2, 2.0, 2, 0, 3.6, 0, 1.1, 0.9, 1.1); b.cyl(P.cloth1, 1.3, 1.6, 0.2, 14, 0, 5.1, 0); b.ball(P.cloth2, 1.3, 1, 0, 5.2, 0, 1, 0.4, 1); b.ball(P.cloth1, 0.3, 0, 0, 5.9, 0);
      b.cyl(P.cloth2, 0.3, 0.5, 2.0, 8, 2.6, 4.0, 0, 0, 0, -0.9); b.torus(P.cloth2, 1.1, 0.22, -2.3, 3.7, 0, 0, 0, 0, 12);
      ring(8, 2.1, (x, z, a, i) => { b.ball([P.food1, P.cloth3, P.accent][i % 3], 0.26, 0, x * 1.06, 3.6 + Math.sin(i * 2.1) * 0.6, z * 1.06); b.ball(P.plant, 0.16, 0, x * 1.06 + 0.2, 3.4 + Math.sin(i * 2.1) * 0.6, z * 1.06); });
      b.torus(P.cloth1, 2.16, 0.08, 0, 3.0, 0); b.torus(P.cloth1, 2.0, 0.08, 0, 4.3, 0);
      b.gbox(0xe8a04a, 1.3, 0.2, 2.6, 0.2, 3.5, 2.2, 0, 0, 0, 0.14);
      b.cyl(P.cloth2, 0.9, 0.6, 0.7, 12, 3.6, 0.96, 0); b.gcyl(0xe8a04a, 1.2, 0.8, 0.8, 0.05, 12, 3.6, 1.3, 0); b.torus(P.cloth2, 0.4, 0.09, 4.5, 0.96, 0, 0, 0, 0, 8);
      ring(6, 3.3, (x, z, a, i) => { if (i === 0) return; b.cyl(P.stone, 0.3, 0.36, 0.5, 8, x, 0.86, z); b.ball(P.plant, 0.44, 1, x, 1.3, z, 1, 0.8, 1); b.ball([P.food1, P.cloth3][i % 2], 0.12, 0, x + 0.2, 1.6, z); });
      // the square's clock, on the basin's rim beside the teapot: a lit face turned to the camera that reads from the drop point
      // (the level's other clock, the Clock House, stands at the far edge of town)
      b.at(-3.0, 0, 3.0, Math.PI / 4);
      b.cbox(P.stoneD, 0.9, 0.5, 0.9, 0, 0.9, 0, 0.06); b.cyl(P.woodD, 0.1, 0.14, 3.6, 8, 0, 2.95, 0); b.torus(P.cloth1, 0.2, 0.05, 0, 1.3, 0);
      b.cyl(P.cloth1, 0.82, 0.82, 0.3, 14, 0, 5.4, 0, H, 0, 0); b.gcyl(0xfff2c8, 1.25, 0.66, 0.66, 0.34, 14, 0, 5.4, 0, H, 0, 0);
      for (const s of [1, -1]) { b.box(0x2a2024, 0.07, 0.44, 0.03, 0, 5.58, s * 0.19); b.box(0x2a2024, 0.32, 0.07, 0.03, 0.13 * s, 5.4, s * 0.19); }
      b.cone(P.cloth2, 0.5, 0.4, 8, 0, 6.42, 0); b.ball(P.cloth3, 0.12, 0, 0, 6.72, 0);
      b.at();
    } else {
      b.cyl(P.metalD, 1.6, 2.2, 2.0, 8, 0, 1.4, 0); b.cyl(P.metal, 1.2, 1.5, 5.0, 8, 0, 4.9, 0); b.cyl(P.metalD, 1.7, 1.2, 0.6, 8, 0, 7.6, 0);
      ring(8, 1.4, (x, z, a, i) => { b.box(P.metalD, 0.2, 5.0, 0.2, x, 4.9, z); b.gbox(P.glow, i % 2 ? 2.4 : 0.4, 0.3, 0.14, 0.06, x * 1.08, 3.2 + (i % 3) * 1.2, z * 1.08, 0, -a + H, 0); });
      ring(4, 2.0, (x, z, a) => { b.box(P.metalD, 0.7, 0.5, 1.6, x, 1.6, z, 0.5, -a + H, 0); b.box(0x101114, 0.5, 0.3, 0.2, x * 1.4, 1.2, z * 1.4, 0, -a + H, 0); b.gbox(P.glow2, 1.6, 0.3, 0.05, 0.1, x * 1.42, 1.06, z * 1.42, 0, -a + H, 0); });
      for (let i = 0; i < 7; i++) b.cyl(0x121316, 0.07, 0.07, 6, 5, Math.cos(i * 0.9) * 1.6, 3.6, Math.sin(i * 0.9) * 1.6, 0.5 * Math.cos(i), 0, 0.5 * Math.sin(i));
      b.cyl(P.metalD, 0.1, 0.1, 2.4, 5, 0, 9.0, 0); b.box(P.accent, 2.4, 0.2, 0.2, 0, 8.6, 0); b.box(P.accent, 0.2, 0.2, 2.4, 0, 8.6, 0);
      const sb = new Builder(P);
      sb.gbox(P.glow, 2.6, 0.5, 0.3, 0.3, 0.5, 0, 0); sb.gbox(P.glow, 2.6, 0.5, 0.3, 0.3, -0.5, 0, 0); sb.box(P.metalD, 0.5, 0.4, 0.5, 0, 0, 0);
      spin = sb.build(); spin.position.y = 10.3; group.add(spin);
    }
    group.add(b.build());
    let acc = 0;
    return { group, boxes: [{ x: 0, z: 0, hx: 4.5, hz: 4.5, h: 1.0 }, { x: 0, z: 0, hx: 1.9, hz: 1.9, h: 6 }],
      update(dt, t, fx, wx, wz) {
        if (spin) spin.rotation.y += dt * 3;
        acc += dt * 10;
        while (acc > 1) { acc--; if (horror) fx.glow.spawn(wx + rand(-3.4, 3.4), 0.7, wz + rand(-3.4, 3.4), 0, rand(0.4, 1), 0, rand(0.6, 1.2), 0.1, 0.02, P.glow2, P.glow2, 0, 0, 0, 1.4); else { fx.lit.spawn(wx + 3.5, 2.0, wz + rand(-0.1, 0.1), rand(-0.3, 0.3), rand(0.8, 1.6), rand(-0.3, 0.3), rand(0.6, 1.2), 0.2, 0.6, 0xffffff, 0xffffff, -0.3, 1.5); fx.glow.spawn(wx + rand(-3.4, 3.4), 0.7, wz + rand(-3.4, 3.4), 0, rand(0.3, 0.8), 0, 0.5, 0.1, 0.02, 0xffffff, 0xbfefff, 0, 0, 0, 1.3); } }
      } };
  },
  // Lighthouse / harvester gantry
  docks(P, horror) {
    const group = new THREE.Group();
    const b = new Builder(P);
    ring(9, 3.4, (x, z, a, i) => b.ball(P.stoneD, 1.2 + (i % 3) * 0.3, 0, x, 0.4, z, 1, 0.7, 1));
    b.cyl(P.stone, 3.2, 3.6, 1.0, 12, 0, 0.5, 0);
    let spin;
    const sb = new Builder(P);
    if (!horror) {
      for (let i = 0; i < 6; i++) b.cyl(i % 2 ? P.cloth2 : P.cloth1, 1.9 - i * 0.14, 2.04 - i * 0.14, 1.4, 12, 0, 1.7 + i * 1.4, 0);
      b.cyl(P.metalD, 1.7, 1.7, 0.2, 12, 0, 9.4, 0); ring(8, 1.6, (x, z) => b.cyl(P.metalD, 0.04, 0.04, 0.7, 4, x, 9.8, z)); b.torus(P.metalD, 1.6, 0.04, 0, 10.1, 0);
      b.cyl(0xffd070, 0.9, 0.9, 1.2, 8, 0, 10.1, 0); b.cone(P.cloth1, 1.4, 1.2, 8, 0, 11.3, 0); b.ball(P.glow, 0.2, 0, 0, 12, 0);
      b.box(P.wood, 0.9, 1.6, 0.2, 0, 1.8, 2.02); b.box(P.cloth2, 0.5, 0.5, 0.1, 0.8, 5, 1.5);
      b.cbox(P.wood, 1.6, 1.0, 1.0, 2.6, 1.5, 1.6, 0.06); for (let i = 0; i < 4; i++) b.ball(P.food1, 0.26, 0, 2.2 + (i % 2) * 0.6, 2.1, 1.4 + Math.floor(i / 2) * 0.4, 1.8, 0.6, 0.8);
      sb.gbox(P.glow, 2.6, 0.7, 0.7, 0.7, 0, 0, 0); sb.gbox(P.glow, 1.4, 0.3, 0.3, 9, 0, 0, 4.8); sb.gbox(P.glow, 1.4, 0.3, 0.3, 9, 0, 0, -4.8);
    } else {
      for (const [x, z] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) { b.box(P.metalD, 0.5, 9, 0.5, x, 5.5, z); for (let i = 0; i < 4; i++) b.box(P.metal, 0.14, 0.14, 4.4, x, 2.4 + i * 2, 0, i % 2 ? 0.44 : -0.44); }
      for (let i = 0; i < 4; i++) { b.box(P.metal, 4.4, 0.14, 0.14, 0, 3 + i * 2, 2, 0, 0, i % 2 ? 0.44 : -0.44); b.box(P.metal, 4.4, 0.14, 0.14, 0, 3 + i * 2, -2, 0, 0, i % 2 ? -0.44 : 0.44); }
      b.box(P.metalD, 5.4, 0.6, 5.4, 0, 10.2, 0); b.box(P.accent, 5.5, 0.14, 5.5, 0, 10.56, 0);
      b.cyl(P.metal, 1.5, 1.5, 2.4, 10, 0, 2.2, 0); b.gcyl(P.glow, 2.0, 1.52, 1.52, 0.5, 10, 0, 2.4, 0); b.cyl(P.metalD, 1.6, 1.6, 0.2, 10, 0, 3.4, 0);
      for (let i = 0; i < 3; i++) { b.cyl(0x121316, 0.03, 0.03, 3 + i, 4, -1 + i, 8.4 - i * 0.5, 0.6); b.cone(P.metal, 0.16, 0.5, 4, -1 + i, 6.7 - i, 0.6, Math.PI); }
      b.box(P.metalD, 1.6, 1.2, 1.6, 2.6, 10.9, 0); b.gbox(P.glow2, 2.0, 1.0, 0.4, 0.06, 2.6, 11, 0.82);
      sb.gbox(P.glow2, 2.6, 0.5, 0.4, 0.4, 0, 0, 0.6); sb.gbox(P.glow2, 2.6, 0.5, 0.4, 0.4, 0, 0, -0.6); sb.box(P.metalD, 0.5, 0.5, 0.5);
    }
    spin = sb.build(); spin.position.y = horror ? 11.9 : 10.1; group.add(spin);
    group.add(b.build());
    return { group, boxes: [{ x: 0, z: 0, hx: 3.5, hz: 3.5, h: 1.1 }, { x: 0, z: 0, hx: 2.1, hz: 2.1, h: 8 }], update(dt) { spin.rotation.y += dt * (horror ? 2.6 : 0.8); } };
  },
  // Carousel / checkpoint watchtower
  festival(P, horror) {
    const group = new THREE.Group();
    const b = new Builder(P);
    b.cyl(P.woodD, 4.8, 5.0, 0.4, 20, 0, 0.2, 0); b.cyl(P.wood, 4.6, 4.6, 0.12, 20, 0, 0.46, 0);
    const sb = new Builder(P);
    if (!horror) {
      b.cyl(P.cloth2, 0.7, 0.8, 4.4, 10, 0, 2.6, 0); for (let i = 0; i < 5; i++) b.torus(P.cloth1, 0.76, 0.06, 0, 1 + i * 0.8, 0);
      ring(16, 2.4, (x, z, a, i) => b.box(i % 2 ? P.cloth1 : P.cloth2, 1.0, 0.12, 4.9, x, 5.5, z, 0.32, -a + H, 0));
      b.cyl(P.cloth1, 4.9, 4.9, 0.5, 16, 0, 4.7, 0); ring(16, 4.92, (x, z, a, i) => { b.gbox([P.glow, P.glow2][i % 2], 1.9, 0.2, 0.2, 0.2, x, 4.7, z); b.cone([P.cloth3, P.cloth2][i % 2], 0.26, 0.5, 3, x, 4.3, z, Math.PI); });
      b.ball(P.cloth3, 0.5, 1, 0, 6.6, 0); b.cyl(P.metalD, 0.03, 0.03, 0.8, 4, 0, 7.3, 0); b.box(P.cloth1, 0.6, 0.4, 0.04, 0.3, 7.5, 0);
      ring(6, 3.3, (x, z, a, i) => {
        sb.cyl(P.glow2, 0.05, 0.05, 4.0, 5, x, 2.5, z);
        const y = 1.5 + Math.sin(i * 2.1) * 0.4, c = [P.food1, P.cloth3, P.food3, P.accent, P.food2, P.plant][i];
        sb.at(x, y, z, -a); sb.cbox(c, 0.7, 0.7, 1.4, 0, 0, 0, 0.2); sb.cbox(P.cloth2, 0.5, 0.5, 0.6, 0, 0.4, 0.8, 0.16); sb.box(0x2a2024, 0.08, 0.1, 0.05, 0.14, 0.5, 1.1); sb.box(0x2a2024, 0.08, 0.1, 0.05, -0.14, 0.5, 1.1);
        for (const [lx, lz] of [[0.2, 0.4], [-0.2, 0.4], [0.2, -0.4], [-0.2, -0.4]]) sb.box(c, 0.16, 0.5, 0.16, lx, -0.5, lz); sb.box(P.cloth1, 0.74, 0.14, 0.5, 0, 0.36, -0.1); sb.at();
      });
    } else {
      for (const [x, z] of [[1.4, 1.4], [-1.4, 1.4], [1.4, -1.4], [-1.4, -1.4]]) { b.box(P.metalD, 0.4, 8, 0.4, x, 4.4, z); }
      for (let i = 0; i < 4; i++) { b.box(P.metal, 3.0, 0.12, 0.12, 0, 2 + i * 1.7, 1.4, 0, 0, i % 2 ? 0.5 : -0.5); b.box(P.metal, 0.12, 0.12, 3.0, 1.4, 2 + i * 1.7, 0, i % 2 ? 0.5 : -0.5); b.box(P.metal, 3.0, 0.12, 0.12, 0, 2 + i * 1.7, -1.4, 0, 0, i % 2 ? -0.5 : 0.5); b.box(P.metal, 0.12, 0.12, 3.0, -1.4, 2 + i * 1.7, 0, i % 2 ? -0.5 : 0.5); }
      b.box(P.metalD, 4.2, 0.3, 4.2, 0, 8.4, 0); for (const s of [1, -1]) { b.box(P.metal, 4.2, 1.0, 0.14, 0, 9.0, s * 2.03); b.box(P.metal, 0.14, 1.0, 4.2, s * 2.03, 9.0, 0); }
      b.box(P.metalD, 4.6, 0.2, 4.6, 0, 10.8, 0); for (const [x, z] of [[1.9, 1.9], [-1.9, 1.9], [1.9, -1.9], [-1.9, -1.9]]) b.box(P.metalD, 0.14, 2.2, 0.14, x, 9.7, z);
      ring(10, 4.4, (x, z, a, i) => { b.cbox(P.stoneD, 1.4, 0.5, 0.7, x, 0.74, z, 0.14, 0, -a + H, 0); if (i % 2) b.cbox(P.stoneD, 1.2, 0.44, 0.6, x, 1.2, z, 0.12, 0, -a + H + 0.2, 0); });
      ring(14, 4.7, (x, z, a) => b.torus(P.metal, 0.3, 0.03, x, 1.7, z, 0, -a, 0, 8));
      b.gbox(P.glow, 2.4, 0.3, 0.3, 0.3, 0, 11.1, 0); b.cyl(P.metalD, 0.05, 0.05, 2.4, 4, 1.6, 12, 1.6);
      sb.box(P.metalD, 0.7, 0.7, 1.0, 0, 9.6, 1.6); sb.gbox(0xfff2c8, 2.6, 0.5, 0.5, 0.1, 0, 9.6, 2.14);
      sb.gbox(0xfff2c8, 0.34, 1.2, 0.03, 9, 0, 0.1, 9); sb.gbox(0xfff2c8, 0.24, 2.2, 0.03, 4, 0, 0.09, 14);
    }
    const spin = sb.build(); group.add(spin);
    group.add(b.build());
    return { group, boxes: horror ? [{ x: 0, z: 0, hx: 4.6, hz: 4.6, h: 1.3 }, { x: 0, z: 0, hx: 1.7, hz: 1.7, h: 8 }] : [{ x: 0, z: 0, hx: 4.4, hz: 4.4, h: 5 }], update(dt) { spin.rotation.y += dt * (horror ? 0.5 : 0.7); } };
  },
  // Grand tagine / foundry crucible
  bazaar(P, horror) {
    const group = new THREE.Group();
    const b = new Builder(P);
    b.cyl(P.stoneD, 4.6, 4.9, 0.6, 16, 0, 0.3, 0); b.cyl(P.stone, 4.2, 4.2, 0.2, 16, 0, 0.66, 0);
    if (!horror) {
      b.cyl(P.cloth1, 3.0, 2.4, 1.0, 16, 0, 1.3, 0); b.torus(P.cloth3, 3.0, 0.14, 0, 1.8, 0); ring(12, 2.8, (x, z, a, i) => b.box(i % 2 ? P.cloth2 : P.cloth3, 0.5, 0.5, 0.06, x * 0.98, 1.3, z * 0.98, 0, -a + H, 0));
      b.cone(P.cloth1, 2.9, 4.4, 16, 0, 4.0, 0); for (let i = 0; i < 4; i++) b.torus(i % 2 ? P.cloth2 : P.cloth3, 2.5 - i * 0.6, 0.1, 0, 2.5 + i * 0.9, 0);
      b.ball(P.cloth3, 0.44, 1, 0, 6.3, 0); b.cyl(P.cloth3, 0.14, 0.2, 0.4, 6, 0, 5.96, 0);
      ring(8, 3.9, (x, z, a, i) => { b.cyl(P.woodD, 0.5, 0.36, 0.3, 10, x, 0.9, z); b.cone([P.food1, P.food2, P.food3, P.cloth3, 0x7a3f9c, 0xd8442f, 0xe8d04a, 0x6fb05a][i], 0.44, 0.7, 10, x, 1.36, z); });
    } else {
      b.cyl(P.metalD, 3.0, 2.2, 2.4, 12, 0, 2.2, 0); b.torus(P.metal, 3.0, 0.2, 0, 3.4, 0); b.gcyl(0xff6a1a, 2.8, 2.7, 2.7, 0.08, 12, 0, 3.44, 0); b.gcyl(0xffd27a, 3.0, 1.4, 1.4, 0.05, 12, 0, 3.5, 0);
      ring(6, 3.2, (x, z, a) => { b.box(P.metalD, 0.5, 4.4, 0.5, x * 1.1, 2.8, z * 1.1); b.box(P.metal, 0.2, 0.2, 2.0, x * 0.8, 5.0, z * 0.8, 0.5, -a + H, 0); });
      b.torus(P.metalD, 3.6, 0.16, 0, 5.0, 0, H, 0, 0, 6);
      for (let i = 0; i < 4; i++) { const a = i * H + 0.5; b.cyl(0x121316, 0.04, 0.04, 2.6, 4, Math.cos(a) * 2, 5.6, Math.sin(a) * 2); b.cone(P.metal, 0.2, 0.5, 4, Math.cos(a) * 2, 4.2, Math.sin(a) * 2, Math.PI); }
      ring(4, 2.6, (x, z, a) => { b.gbox(0xff6a1a, 2.4, 0.5, 0.1, 2.2, x * 1.5, 0.72, z * 1.5, 0, -a + H, 0); b.box(P.metalD, 0.9, 0.5, 0.5, x * 1.02, 1.3, z * 1.02, 0, -a + H, 0); });
      ring(8, 2.6, (x, z, a, i) => bolts8(b, P, x, z, i));
    }
    group.add(b.build());
    let acc = 0;
    return { group, boxes: [{ x: 0, z: 0, hx: 4.5, hz: 4.5, h: 1.0 }, { x: 0, z: 0, hx: 2.9, hz: 2.9, h: 5 }],
      update(dt, t, fx, wx, wz) { acc += dt * (horror ? 14 : 6); while (acc > 1) { acc--; if (horror) { fx.fire(wx + rand(-2, 2), 3.6, wz + rand(-2, 2), 1, 0.7); if (Math.random() < 0.3) fx.glow.spawn(wx + rand(-2, 2), 3.6, wz + rand(-2, 2), rand(-3, 3), rand(4, 9), rand(-3, 3), rand(0.6, 1.4), 0.12, 0.03, 0xffe0a0, 0xff4a10, 10, 0.2, 1, 2.4); } else fx.lit.spawn(wx + rand(-0.4, 0.4), 6.4, wz + rand(-0.4, 0.4), rand(-0.3, 0.3), rand(1, 2), rand(-0.3, 0.3), rand(1, 2), 0.3, 1.0, 0xfff6e6, 0xffffff, -0.2, 0.8); } } };
  },
  // Sundae castle / cryo reactor
  peak(P, horror) {
    const group = new THREE.Group();
    const b = new Builder(P);
    b.cyl(P.stoneD, 4.6, 4.9, 0.6, 16, 0, 0.3, 0);
    const sb = new Builder(P);
    if (!horror) {
      b.cyl(0xf6e2b0, 3.6, 2.6, 1.4, 16, 0, 1.3, 0); ring(16, 3.1, (x, z, a) => b.box(0xd8b878, 0.08, 1.4, 0.3, x, 1.3, z, 0, -a, 0.2));
      const scoops = [[0, 2.8, 0, 2.0, 0xfff4e0], [1.8, 2.6, 0.8, 1.3, P.food1], [-1.7, 2.6, 0.9, 1.3, 0x8a5a3c], [0.2, 2.6, -1.9, 1.3, 0xbfe3c0], [0, 4.6, 0, 1.4, P.food1], [0, 6.0, 0, 1.0, 0xfff4e0]];
      for (const [x, y, z, r, c] of scoops) { b.ball(c, r, 2, x, y, z, 1, 0.86, 1); ring(7, r * 0.8, (dx, dz, a, i) => b.box([P.cloth3, P.accent, P.plant, 0xffffff][i % 4], 0.07, 0.07, 0.22, x + dx, y + r * 0.5, z + dz, a, a * 2, 0)); }
      b.cyl(0x8a5a3c, 1.5, 2.0, 0.3, 12, 0, 3.6, 0); for (let i = 0; i < 6; i++) b.box(0x8a5a3c, 0.3, 1.0 + (i % 3) * 0.5, 0.2, Math.cos(i * 1.05) * 1.9, 3.0, Math.sin(i * 1.05) * 1.9);
      b.ball(0xd8442f, 0.44, 1, 0, 7.1, 0); b.cyl(P.plantD, 0.03, 0.03, 0.5, 4, 0.1, 7.6, 0, 0, 0, -0.4);
      for (const [x, z, r] of [[2.4, -1.6, 0.3], [-2.6, -1.0, -0.3]]) { b.cbox(0xe8c888, 0.5, 4.4, 0.16, x, 4.2, z, 0.04, 0, 0.4, r); for (let i = 0; i < 5; i++) b.box(0xc8a060, 0.52, 0.04, 0.18, x + r * (i - 2) * 0.24, 2.8 + i * 0.7, z, 0, 0.4, r); }
      ring(8, 4.2, (x, z, a, i) => { b.cone(0xe8c888, 0.4, 0.9, 8, x, 1.0, z, Math.PI); b.ball([P.food1, 0xbfe3c0, 0xfff4e0][i % 3], 0.44, 1, x, 1.7, z); });
    } else {
      b.cyl(P.metalD, 3.0, 3.4, 1.2, 12, 0, 1.2, 0); b.cyl(P.metal, 2.2, 2.2, 5.2, 12, 0, 4.4, 0); b.cyl(P.metalD, 2.6, 2.6, 0.3, 12, 0, 2.2, 0); b.cyl(P.metalD, 2.6, 2.6, 0.3, 12, 0, 6.6, 0);
      b.gcyl(P.glow, 2.4, 2.24, 2.24, 2.2, 12, 0, 4.4, 0); for (let i = 0; i < 6; i++) b.box(P.metalD, 0.5, 4.4, 0.3, Math.cos(i * 1.05) * 2.3, 4.4, Math.sin(i * 1.05) * 2.3, 0, -i * 1.05 + H, 0);
      b.cyl(P.metalD, 1.6, 2.4, 1.2, 12, 0, 7.6, 0); b.gball(P.glow, 2.6, 0.5, 1, 0, 8.6, 0);
      ring(4, 3.6, (x, z, a) => { b.cyl(P.metal, 0.7, 0.7, 2.6, 10, x, 2.0, z); b.gcyl(P.glow, 1.8, 0.72, 0.72, 0.3, 10, x, 2.4, z); b.ball(P.metalD, 0.7, 1, x, 3.3, z, 1, 0.5, 1); b.cyl(P.metalD, 0.12, 0.12, 2.2, 5, x * 0.7, 3.2, z * 0.7, H, -a + H, 0); });
      ring(10, 4.6, (x, z, a, i) => b.ball(0xe4f6ff, 0.3 + (i % 3) * 0.14, 0, x, 0.7, z, 1, 0.5, 1));
      sb.torus(P.metal, 3.0, 0.1, 0, 5.4, 0, H, 0, 0, 16); ring(4, 3.0, (x, z) => sb.gbox(P.glow, 2.4, 0.3, 0.3, 0.3, x, 5.4, z));
    }
    const spin = sb.build(); group.add(spin);
    group.add(b.build());
    let acc = 0;
    return { group, boxes: [{ x: 0, z: 0, hx: 4.5, hz: 4.5, h: 1.0 }, { x: 0, z: 0, hx: 2.6, hz: 2.6, h: 6 }],
      update(dt, t, fx, wx, wz) { spin.rotation.y += dt * 1.2; if (!horror) return; acc += dt * 8; while (acc > 1) { acc--; const a = rand(TAU); fx.lit.spawn(wx + Math.cos(a) * 3.2, 1.0, wz + Math.sin(a) * 3.2, Math.cos(a) * rand(0.5, 1.5), rand(0.2, 0.6), Math.sin(a) * rand(0.5, 1.5), rand(1, 2), 0.3, 0.9, 0xe4f6ff, 0xbfe6f7, 0.1, 0.6); } } };
  },
  // Steamer tower / boiler stack
  kitchen(P, horror) {
    const group = new THREE.Group();
    const b = new Builder(P);
    b.cyl(P.stoneD, 4.6, 4.9, 0.6, 16, 0, 0.3, 0);
    if (!horror) {
      b.cyl(P.metal, 3.4, 3.0, 1.2, 14, 0, 1.2, 0); b.gbox(P.glow, 2.2, 1.6, 0.5, 0.1, 0, 1.0, 3.1); b.gbox(P.glow, 2.2, 0.1, 0.5, 1.6, 3.1, 1.0, 0);
      for (let i = 0; i < 6; i++) { const r = 3.0 - i * 0.26; b.cyl(P.wood, r, r, 0.86, 16, (i % 2) * 0.1, 2.3 + i * 0.9, 0); b.cyl(P.woodD, r + 0.04, r + 0.04, 0.12, 16, (i % 2) * 0.1, 2.0 + i * 0.9, 0); b.cyl(P.woodD, r + 0.04, r + 0.04, 0.12, 16, (i % 2) * 0.1, 2.64 + i * 0.9, 0); ring(10, r + 0.03, (x, z) => b.box(P.woodD, 0.06, 0.8, 0.06, x + (i % 2) * 0.1, 2.3 + i * 0.9, z)); }
      b.ball(P.food1, 1.5, 2, 0, 8.2, 0, 1, 0.8, 1); ring(10, 0.5, (x, z, a) => b.box(P.food2, 0.07, 0.07, 0.9, x, 9.2, z, 0.6, -a + H, 0)); b.ball(P.food1, 0.26, 0, 0, 9.5, 0);
      b.box(0x2a2024, 0.16, 0.2, 0.06, 0.4, 8.3, 1.36); b.box(0x2a2024, 0.16, 0.2, 0.06, -0.4, 8.3, 1.36); b.box(P.accent, 0.5, 0.08, 0.06, 0, 8.0, 1.4);
      ring(6, 4.0, (x, z, a, i) => { b.cyl(P.wood, 0.6, 0.6, 0.4, 10, x, 0.86, z); b.ball(P.food1, 0.3, 0, x - 0.2, 1.2, z); b.ball(P.food1, 0.3, 0, x + 0.24, 1.2, z + 0.1); b.ball(P.food3, 0.26, 0, x, 1.2, z - 0.26); });
    } else {
      b.cyl(P.metalD, 3.2, 3.4, 1.0, 12, 0, 1.1, 0); b.cyl(P.metal, 2.6, 2.8, 5.0, 12, 0, 4.1, 0); b.ball(P.metal, 2.6, 2, 0, 6.6, 0, 1, 0.6, 1);
      for (let i = 0; i < 4; i++) b.torus(P.metalD, 2.74, 0.12, 0, 2.2 + i * 1.3, 0); ring(16, 2.78, (x, z, a, i) => bolts8(b, P, x, z, i));
      b.gbox(P.glow, 2.4, 1.2, 0.8, 0.1, 0, 2.4, 2.8); for (let i = 0; i < 4; i++) b.box(P.metalD, 0.08, 0.84, 0.14, -0.45 + i * 0.3, 2.4, 2.84);
      ring(8, 2.7, (x, z, a, i) => { if (i % 2) b.gbox(P.glow, 2.0, 0.7, 0.4, 0.12, x, 4.15, z, 0, -a + H, 0); }, 0.39); // lit sight glasses round the drum: the boiler reads as lit from the drop point
      ring(3, 1.2, (x, z) => { b.cyl(P.metalD, 0.44, 0.5, 3.6, 8, x, 9.2, z); b.torus(P.metal, 0.5, 0.06, x, 10.9, z); });
      for (const [x, z, s] of [[3.4, 1, 1], [-3.4, -1, -1]]) { b.cyl(P.metalD, 0.26, 0.26, 4.0, 6, x, 2.6, z); b.cyl(P.metalD, 0.26, 0.26, 1.4, 6, x - s * 0.6, 4.6, z, 0, 0, H); b.torus(P.accent, 0.34, 0.06, x, 1.6, z + 0.4, 0, 0, 0, 8); }
      ring(5, 2.86, (x, z, a) => { b.cyl(P.cloth2, 0.3, 0.3, 0.06, 10, x, 4.6, z, H, -a + H, 0); b.box(P.glow2 ?? 0xff3b2a, 0.03, 0.2, 0.03, x * 1.02, 4.66, z * 1.02); }, 0.6);
    }
    group.add(b.build());
    let acc = 0;
    return { group, boxes: [{ x: 0, z: 0, hx: 4.5, hz: 4.5, h: 1.0 }, { x: 0, z: 0, hx: 2.9, hz: 2.9, h: 7 }],
      update(dt, t, fx, wx, wz) { acc += dt * (horror ? 9 : 7); while (acc > 1) { acc--; if (horror) fx.lit.spawn(wx + rand(-1.4, 1.4), 11, wz + rand(-1.4, 1.4), rand(-1.2, -0.2), rand(1.5, 3), rand(-0.5, 0.5), rand(2, 3.5), 0.6, 1.5, 0x4a4c44, 0x1c1d19, -0.2, 0.4); else fx.lit.spawn(wx + rand(-2.6, 2.6), rand(2, 7), wz + rand(-2.6, 2.6), rand(-0.4, 0.4), rand(1, 2), rand(-0.4, 0.4), rand(1, 2), 0.3, 0.9, 0xffffff, 0xfff6ee, -0.2, 0.8); } } };
  },
};
function bolts8(b, P, x, z, i) { b.box(P.metalD, 0.12, 0.12, 0.12, x, 1.4 + (i % 4) * 1.3, z); }

export function buildCenterpiece(arenaId, P, horror) { return CENTER[arenaId](P, horror); }

// ---------------------------------------------------------------------
// Set pieces (static, merged into the arena mesh). Return a footprint.
// ---------------------------------------------------------------------
export const SETPIECES = {
  // Bandstand / guard post
  gazebo(b, P, r, horror) {
    b.cyl(P.woodD, 2.6, 2.8, 0.4, 8, 0, 0.2, 0);
    ring(6, 2.3, (x, z) => { b.cyl(horror ? P.metalD : P.cloth2, 0.14, 0.16, 3.2, 6, x, 2.0, z); b.box(P.woodD, 0.4, 0.2, 0.4, x, 0.5, z); });
    if (horror) { b.cyl(P.metalD, 2.9, 2.9, 0.2, 8, 0, 3.7, 0); ring(8, 2.6, (x, z, a) => b.cbox(P.stoneD, 1.3, 0.5, 0.6, x, 0.86, z, 0.12, 0, -a + H, 0)); b.box(P.metal, 1.0, 1.0, 0.8, 0, 0.9, 0); b.gbox(P.glow, 2.2, 0.5, 0.3, 0.05, 0, 1.1, 0.41); b.cyl(P.metalD, 0.04, 0.04, 2.6, 4, 1, 5, 1); b.gbox(P.glow, 2.4, 0.14, 0.14, 0.14, 1, 6.3, 1); }
    else { b.cone(P.cloth1, 3.2, 1.6, 8, 0, 4.4, 0); b.cone(P.cloth2, 2.0, 1.1, 8, 0, 4.76, 0); b.ball(P.cloth3, 0.24, 0, 0, 5.4, 0); ring(8, 3.0, (x, z, a, i) => b.cone([P.cloth3, P.cloth2, P.food3][i % 3], 0.2, 0.4, 3, x, 3.5, z, Math.PI)); ring(6, 2.3, (x, z, a) => b.box(P.cloth2, 2.3, 0.1, 0.08, Math.cos(a + 0.52) * 2.0, 1.2, Math.sin(a + 0.52) * 2.0, 0, -a - 0.52 + H, 0)); b.cyl(P.wood, 0.6, 0.6, 0.8, 8, 0, 0.8, 0); b.gball(P.glow, 1.6, 0.2, 0, 0, 3.4, 0); }
    return { hx: 2.6, hz: 2.6, h: 4 };
  },
  // Food truck / wrecked carrier
  truck(b, P, r, horror) {
    const dark = horror ? 0x121316 : 0x282422, chr = horror ? 0x7c8490 : 0xdadce2;
    if (horror) {
      // Wrecked 6x6 APC carrier: canted hull, sloped glacis cab, armored bogies, turret with bent barrel, jerry cans & scorch
      b.cbox(dark, 5.4, 0.28, 2.36, -0.1, 0.52, 0, 0.05, 0, 0, 0.06);
      b.cbox(P.metal, 4.3, 1.76, 2.58, -0.55, 1.36, 0, 0.16, 0, 0, 0.06);
      b.tbox(P.metalD, 1.56, 1.56, 2.46, 0.72, 0.86, 2.15, 1.38, 0, 0, 0, 0.06, -0.16, 0);
      b.tbox(P.metalD, 1.4, 0.72, 2.28, 0.8, 0.84, 2.02, 2.32, 0, 0, 0, 0.06, -0.12, 0);
      b.box(0x101114, 0.08, 0.42, 1.76, 2.68, 2.34, 0, 0, 0, -0.18);
      b.gbox(P.glow, 1.6, 0.09, 0.16, 0.66, 2.7, 2.34, 0.42);
      b.cbox(P.metalD, 0.24, 0.28, 2.66, 2.92, 0.68, 0, 0.04);
      for (const x of [-1.95, -0.25, 1.65]) for (const s of [-1, 1]) {
        b.cbox(P.metalD, 1.06, 0.42, 0.14, x, 0.74, s * 1.33, 0.04);
        b.cyl(dark, 0.54, 0.54, 0.34, 12, x, 0.54, s * 1.24, H);
        b.cyl(P.metal, 0.3, 0.3, 0.38, 8, x, 0.54, s * 1.24, H);
        b.cyl(chr, 0.13, 0.13, 0.42, 6, x, 0.54, s * 1.24, H);
      }
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) b.box(dark, 0.48, 0.16, 0.06, -1.8 + i * 1.05, 1.68, s * 1.3);
        for (let i = 0; i < 5; i++) b.box(i % 2 ? P.accent : dark, 0.44, 0.18, 0.04, -2.1 + i * 0.46, 0.92, s * 1.31);
      }
      // Roof turret cupola + bent cannon barrel + rear jerry cans & open ramp slab
      b.cyl(P.metalD, 0.62, 0.7, 0.36, 10, -0.65, 2.38, 0.08, 0, 0, 0.08);
      b.cyl(dark, 0.11, 0.14, 2.35, 8, -1.55, 2.56, 0.32, 0.15, 0.22, 1.28);
      b.cbox(0x4c5a3a, 0.24, 0.48, 0.36, -2.78, 1.18, 0.62, 0.03);
      b.cbox(0x4c5a3a, 0.24, 0.48, 0.36, -2.78, 1.18, -0.62, 0.03);
      b.gbox(P.glow, 1.5, 0.08, 0.2, 0.28, 2.86, 1.06, 0.86);
      b.cyl(0x0c0a0c, 1.6, 1.6, 0.02, 10, -1, 0.012, 1.8);
    } else {
      // Gourmet Market Food Truck: stepped raked cab, grille, mirrors, hubbed wheels, kitchen counter, awning & roof steamer
      b.cbox(dark, 5.0, 0.24, 2.16, 0.1, 0.54, 0, 0.04);
      b.cbox(P.cloth2, 3.9, 2.16, 2.4, -0.68, 1.62, 0, 0.16);
      b.cbox(P.cloth3, 1.52, 1.08, 2.28, 1.98, 1.12, 0, 0.12);
      b.tbox(0xfff8ec, 1.4, 0.94, 2.2, 0.88, 0.78, 1.92, 2.06, 0, 0, 0, 0, -0.14, 0);
      b.box(P.cloth1, 3.96, 0.48, 2.44, -0.68, 0.88, 0);
      b.cbox(chr, 0.18, 0.2, 2.38, 2.78, 0.62, 0, 0.04);
      b.cbox(chr, 0.18, 0.2, 2.44, -2.68, 0.62, 0, 0.04);
      // Cab windscreen, radiator grille, headlights & wing mirrors
      b.box(dark, 0.07, 0.62, 1.82, 2.58, 2.04, 0, 0, 0, 0.22);
      b.box(0xbfefff, 0.08, 0.54, 1.72, 2.59, 2.04, 0, 0, 0, 0.22);
      b.cbox(dark, 0.06, 0.38, 1.04, 2.75, 1.02, 0, 0.02);
      for (let k = -1; k <= 1; k++) b.box(chr, 0.07, 0.035, 0.92, 2.76, 1.02 + k * 0.1, 0);
      for (const s of [-1, 1]) {
        b.box(0xbfefff, 0.78, 0.48, 0.06, 1.92, 2.04, s * 1.11);
        b.cbox(chr, 0.08, 0.22, 0.12, 2.38, 1.98, s * 1.24, 0.02);
        b.gball(0xffe9a8, 1.8, 0.12, 0, 2.76, 1.04, s * 0.82);
        b.gbox(0xff4a3a, 1.8, 0.06, 0.14, 0.22, -2.65, 0.88, s * 0.88);
        for (const x of [-1.58, 1.82]) {
          b.cbox(0xfff8ec, 0.98, 0.36, 0.14, x, 0.72, s * 1.22, 0.04);
          b.cyl(dark, 0.48, 0.48, 0.32, 12, x, 0.48, s * 1.12, H);
          b.cyl(0xfff8ec, 0.28, 0.28, 0.36, 8, x, 0.48, s * 1.12, H);
          b.cyl(chr, 0.12, 0.12, 0.4, 6, x, 0.48, s * 1.12, H);
        }
      }
      // Serving window, counter, menu board, awning & rear propane tanks
      b.box(dark, 2.38, 0.94, 0.08, -0.72, 1.92, 1.2);
      b.box(P.glow2, 2.22, 0.78, 0.08, -0.72, 1.92, 1.22);
      b.cbox(0x2a3430, 0.48, 0.76, 0.06, 0.72, 1.92, 1.22, 0.02);
      b.cbox(P.wood, 2.52, 0.1, 0.48, -0.72, 1.42, 1.42, 0.02);
      for (let i = 0; i < 4; i++) b.ball([P.food1, P.food2, P.food3][i % 3], 0.14, 0, -1.52 + i * 0.52, 1.56, 1.44);
      for (let i = 0; i < 8; i++) b.box(i % 2 ? P.cloth2 : P.cloth1, 0.34, 0.07, 1.16, -1.92 + i * 0.34, 2.62, 1.66, 0.28);
      for (const s of [-0.42, 0.42]) b.cyl(0xd8dce4, 0.18, 0.18, 0.68, 8, -2.76, 1.12, s);
      // Roof AC unit + giant bamboo steamer & bao sign
      b.cbox(0xfff8ec, 0.86, 0.22, 0.92, 0.42, 2.8, 0, 0.04);
      b.cyl(0xd9a066, 0.78, 0.82, 0.38, 12, -1.05, 2.88, 0);
      b.torus(0xb87c44, 0.8, 0.045, -1.05, 3.06, 0, H, 0, 0, 12);
      for (const [bx, bz] of [[-1.25, -0.18], [-0.82, -0.16], [-1.05, 0.24]]) b.ball(0xfffbe8, 0.28, 1, bx, 3.18, bz, 1, 0.78, 1);
    }
    return { hx: 2.9, hz: 1.4, h: 3 };
  },
  // Clock tower / comms mast
  tower(b, P, r, horror) {
    b.cbox(P.stoneD, 2.2, 0.6, 2.2, 0, 0.3, 0, 0.1);
    if (horror) { for (const [x, z] of [[0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) b.box(P.metalD, 0.2, 9, 0.2, x * (1 - 0), 4.8, z); for (let i = 0; i < 6; i++) { b.box(P.metal, 1.6, 0.08, 0.08, 0, 1.4 + i * 1.4, 0.7, 0, 0, i % 2 ? 0.6 : -0.6); b.box(P.metal, 0.08, 0.08, 1.6, 0.7, 1.4 + i * 1.4, 0, i % 2 ? 0.6 : -0.6); } b.cyl(P.metal, 0.9, 0.3, 0.2, 10, 0.6, 8.6, 0, 0, 0, 0.9); b.cyl(P.metal, 0.7, 0.2, 0.2, 10, -0.5, 7.4, 0.3, 0.9); b.gbox(P.glow, 2.6, 0.2, 0.2, 0.2, 0, 9.5, 0); b.box(P.metalD, 1.0, 1.2, 0.8, 0, 1.2, 0); b.gbox(P.glow2, 1.8, 0.6, 0.3, 0.05, 0, 1.4, 0.42); }
    else { b.cbox(P.bldg, 1.8, 6.4, 1.8, 0, 3.8, 0, 0.1); b.box(P.stoneD, 2.0, 0.2, 2.0, 0, 5.4, 0); for (const [x, z, ry] of [[0, 0.92, 0], [0.92, 0, H]]) { b.cyl(P.cloth2, 0.6, 0.6, 0.06, 12, x, 6.2, z, H, ry, 0); b.box(0x2a2024, 0.06, 0.4, 0.03, x + (ry ? 0.04 : 0), 6.34, z + (ry ? 0 : 0.04)); b.box(0x2a2024, 0.3, 0.06, 0.03, x + (ry ? 0.04 : 0.1), 6.2, z + (ry ? 0.1 : 0.04), 0, ry, 0); } b.tbox(P.roof, 2.2, 1.6, 2.2, 0.1, 0.1, 0, 7.8, 0); b.ball(P.glow, 0.16, 0, 0, 8.7, 0); b.box(P.wood, 0.7, 1.3, 0.1, 0, 1.25, 0.92); b.box(P.plant, 1.9, 0.3, 0.3, 0, 0.75, 1.0); for (let i = 0; i < 4; i++) b.ball([P.food1, P.cloth3][i % 2], 0.1, 0, -0.6 + i * 0.4, 0.96, 1.06); }
    return { hx: 1.15, hz: 1.15, h: 8 };
  },
  // Toast Tortoise statue / dead war-frame
  statue(b, P, r, horror) {
    if (horror) {
      b.cbox(P.metal, 2.4, 1.4, 2.0, 0, 1.0, 0, 0.2, 0.2, 0.3, 0.3); b.cbox(P.metalD, 1.6, 1.0, 1.4, 0.4, 2.0, 0.2, 0.16, 0.2, 0.3, 0.3); b.cbox(P.metalD, 0.6, 1.8, 0.7, -1.6, 0.5, 0.8, 0.1, 0, 0.4, 1.3); b.cbox(P.metalD, 0.6, 1.6, 0.7, 1.4, 0.4, -1.0, 0.1, 0.3, 0, -1.2);
      b.cyl(P.metalD, 0.14, 0.14, 2.2, 6, 1.6, 1.6, 0.9, 0.2, 0, -1.0); b.ball(P.metal, 0.5, 1, 1.5, 0.5, 1.9); b.gbox(P.glow, r.chance(0.5) ? 2.2 : 0.4, 0.3, 0.1, 0.05, 1.5, 0.6, 2.36);
      b.cyl(0x0c0a0c, 2.4, 2.4, 0.02, 10, 0, 0.012, 0); for (let i = 0; i < 5; i++) b.box(P.metalD, 0.3, 0.2, 0.4, r.range(-2.4, 2.4), 0.1, r.range(-2.2, 2.2), 0, r.range(0, 3), 0);
    } else {
      b.cbox(P.stone, 3.0, 0.9, 3.0, 0, 0.45, 0, 0.14); b.box(P.stoneD, 3.2, 0.14, 3.2, 0, 0.94, 0); b.box(P.cloth2, 1.4, 0.4, 0.06, 0, 0.5, 1.52);
      b.cbox(P.plant, 1.4, 0.8, 1.9, 0, 1.6, 0, 0.3); b.cbox(0xf8e2b0, 1.9, 0.4, 2.2, 0, 2.3, 0, 0.12); b.box(0x7fc24a, 2.0, 0.1, 2.3, 0, 2.56, 0); b.box(0xd8442f, 1.8, 0.12, 2.1, 0, 2.66, 0); b.cbox(0xc98a3c, 1.9, 0.4, 2.2, 0, 2.94, 0, 0.14); b.cbox(0xffe37a, 0.5, 0.14, 0.5, 0, 3.2, 0, 0.04, 0, 0.4, 0);
      b.ball(P.plant, 0.6, 2, 0, 1.9, 1.4, 1, 0.9, 1.1); b.box(0x2a2024, 0.14, 0.18, 0.06, 0.26, 2.04, 1.94); b.box(0x2a2024, 0.14, 0.18, 0.06, -0.26, 2.04, 1.94);
      for (const [x, z] of [[0.6, 0.7], [-0.6, 0.7], [0.6, -0.7], [-0.6, -0.7]]) b.cbox(P.plantD, 0.5, 0.6, 0.5, x, 1.24, z, 0.12);
      ring(8, 1.9, (x, z, a, i) => { b.cyl(P.plant, 0.02, 0.02, 0.3, 4, x, 0.15, z); b.ball([P.food1, P.cloth3, P.cloth2][i % 3], 0.1, 0, x, 0.34, z); });
    }
    return { hx: 1.7, hz: 1.7, h: 3.2 };
  },
};

// Entrance arch over an avenue (two pillars + banner). Returns two pillar footprints (local).
export function arch(b, P, horror, width = 5.4) {
  for (const s of [1, -1]) {
    b.cbox(P.stoneD, 1.4, 0.6, 1.4, s * width, 0.3, 0, 0.1); b.cbox(horror ? P.metalD : P.stone, 1.0, 5.0, 1.0, s * width, 3.0, 0, 0.1); b.cbox(P.stoneD, 1.3, 0.4, 1.3, s * width, 5.6, 0, 0.08);
    if (horror) { b.gbox(P.glow, 2.2, 0.2, 1.6, 0.06, s * width, 3.0, 0.52); b.box(P.accent, 1.04, 0.5, 1.04, s * width, 1.2, 0); }
    else { b.ball(P.glow, 0.36, 1, s * width, 6.2, 0); b.torus(P.plant, 0.6, 0.1, s * width, 2.2, 0); }
  }
  b.cbox(horror ? P.metalD : P.wood, width * 2 + 1.2, 0.5, 0.5, 0, 6.0, 0, 0.06);
  if (horror) { for (let i = -4; i <= 4; i++) b.box(i % 2 ? P.accent : 0x15171b, 1.1, 0.5, 0.52, i * 1.15, 6.0, 0); for (let i = -2; i <= 2; i++) b.cyl(0x121316, 0.03, 0.03, 1.2 + Math.abs(i) * 0.3, 4, i * 1.8, 5.2, 0); }
  else { b.cbox(P.cloth1, width * 1.3, 1.1, 0.14, 0, 5.1, 0, 0.04); b.box(P.cloth2, width * 1.1, 0.7, 0.16, 0, 5.1, 0); for (let i = -5; i <= 5; i++) b.cone([P.cloth1, P.cloth3, P.food3, P.cloth2][(i + 8) % 4], 0.24, 0.5, 3, i * 0.9, 4.3, 0, Math.PI); }
  return [{ x: width, z: 0, hx: 0.6, hz: 0.6, h: 5 }, { x: -width, z: 0, hx: 0.6, hz: 0.6, h: 5 }];
}

// ---------------------------------------------------------------------
// Destructibles (each is its own mesh). Return { hx, hz, h, hp, scrap, colors, explosive?, blast?, dmg?, splat? }
// ---------------------------------------------------------------------
export const BREAKABLES = {
  dcrate(b, P, r, horror) {
    const two = r.chance(0.5);
    b.cbox(P.wood, 1.1, 1.0, 1.1, 0, 0.5, 0, 0.04); for (const [x, z] of [[0.52, 0.52], [-0.52, 0.52], [0.52, -0.52], [-0.52, -0.52]]) b.box(P.woodD, 0.1, 1.02, 0.1, x, 0.5, z); b.box(P.woodD, 1.14, 0.1, 1.14, 0, 0.95, 0);
    if (two) { b.cbox(P.wood, 0.8, 0.7, 0.8, 0.1, 1.36, 0, 0.04, 0, 0.5, 0); b.box(P.woodD, 0.84, 0.08, 0.84, 0.1, 1.68, 0, 0, 0.5, 0); }
    if (horror) b.box(P.accent, 0.4, 0.2, 0.03, 0, 0.5, 0.57, 0, 0, 0.78); else for (let i = 0; i < 3; i++) b.ball([P.food1, P.food2, P.food3][i], 0.16, 0, -0.2 + i * 0.2, two ? 1.78 : 1.08, 0.1);
    return { hx: 0.58, hz: 0.58, h: two ? 1.7 : 1.1, hp: 34, scrap: 3, colors: [P.wood, P.woodD, horror ? P.metalD : P.food1] };
  },
  dkeg(b, P, r, horror) {
    b.cyl(horror ? P.metalD : P.wood, 0.5, 0.5, 1.2, 10, 0, 0.6, 0); for (const y of [0.2, 0.6, 1.0]) b.cyl(horror ? P.accent : P.metalD, 0.52, 0.52, 0.08, 10, 0, y, 0);
    b.cyl(horror ? P.metal : P.woodD, 0.44, 0.44, 0.04, 10, 0, 1.22, 0);
    if (!horror) { b.cyl(P.metal, 0.05, 0.05, 0.2, 6, 0, 0.4, 0.54, H); b.box(P.food1, 0.3, 0.3, 0.03, 0, 0.8, 0.5); } else b.gbox(P.glow2, 1.4, 0.2, 0.2, 0.03, 0, 0.7, 0.51);
    return { hx: 0.5, hz: 0.5, h: 1.25, hp: 28, scrap: 2, colors: [horror ? P.metalD : P.wood, horror ? P.accent : P.woodD], splat: horror ? 0x0c0a0c : [0xd8442f, 0xf2c14e, 0x8a48b0][r.int(0, 2)] };
  },
  dcart(b, P, r, horror) {
    const frameC = horror ? P.metalD : P.wood, trimC = horror ? P.metal : P.woodD, chr = horror ? 0x7c8490 : 0xd8a84a;
    b.cbox(frameC, 2.38, 0.44, 1.2, 0, 0.9, 0, 0.05);
    b.box(trimC, 2.48, 0.1, 1.3, 0, 1.14, 0);
    for (const s of [-1, 1]) {
      b.box(trimC, 2.0, 0.08, 0.08, 0, 0.62, s * 0.5);
      b.cyl(trimC, 0.045, 0.045, 0.56, 6, 1.38, 0.92, s * 0.54, 0, 0, -1.35);
      // Correctly oriented wheels rolling along X (axis along Z) with rims, spokes & brass/steel hubs
      for (const x of [-0.78, 0.78]) {
        const wz = s * 0.66;
        if (horror) {
          b.cyl(0x14161c, 0.42, 0.42, 0.14, 10, x, 0.42, wz, H);
          b.cyl(P.metal, 0.24, 0.24, 0.17, 8, x, 0.42, wz, H);
          b.cyl(chr, 0.1, 0.1, 0.2, 6, x, 0.42, wz, H);
        } else {
          b.torus(trimC, 0.39, 0.055, x, 0.44, wz, 0, 0, 0, 12);
          b.torus(chr, 0.42, 0.02, x, 0.44, wz, 0, 0, 0, 12);
          b.cyl(chr, 0.1, 0.1, 0.16, 8, x, 0.44, wz, H);
          for (let k = 0; k < 3; k++) b.box(P.wood, 0.04, 0.72, 0.04, x, 0.44, wz, 0, 0, k * 1.047);
        }
      }
    }
    b.cyl(trimC, 0.045, 0.045, 1.24, 6, 1.62, 0.98, 0, H);
    b.box(trimC, 0.08, 0.48, 0.08, 1.06, 0.28, 0);
    if (horror) {
      b.cbox(P.metalD, 1.04, 0.58, 0.84, -0.48, 1.46, 0, 0.05);
      b.box(P.accent, 1.08, 0.08, 0.88, -0.48, 1.56, 0);
      b.gbox(P.glow, 1.9, 0.26, 0.1, 0.04, -0.48, 1.56, 0.44);
      b.cbox(P.metal, 0.72, 0.44, 0.72, 0.58, 1.38, 0.06, 0.05);
      b.cyl(0x4c5a3a, 0.18, 0.18, 0.52, 8, 0.58, 1.44, -0.34);
    } else {
      for (const cx of [-0.62, 0.48]) b.cbox(P.woodD, 0.92, 0.22, 0.96, cx, 1.26, 0, 0.03);
      for (let i = 0; i < 9; i++) b.ball([P.food1, P.food2, P.food3][i % 3], 0.19, 0, -0.9 + (i % 5) * 0.45, 1.42 + Math.floor(i / 5) * 0.18, -0.28 + (i % 3) * 0.28);
      for (const x of [-1.08, 1.08]) for (const z of [-0.54, 0.54]) b.cyl(P.woodD, 0.038, 0.038, 1.28, 5, x, 1.8, z);
      for (let i = 0; i < 6; i++) b.box(i % 2 ? P.cloth2 : P.cloth1, 0.42, 0.07, 1.38, -1.05 + i * 0.42, 2.44, 0.08, 0.18);
      b.gball(0xffe6a0, 1.9, 0.1, 0, 1.08, 2.18, 0.58);
    }
    return { hx: 1.25, hz: 0.66, h: horror ? 1.8 : 2.4, hp: 70, scrap: 8, colors: [P.wood, P.woodD, horror ? P.metal : P.food1, horror ? P.metalD : P.food2] };
  },
  dpot(b, P, r, horror) {
    b.cyl(horror ? P.stoneD : 0xc2743c, 0.5, 0.36, 0.8, 10, 0, 0.4, 0); b.torus(horror ? P.stone : 0xa85a2c, 0.5, 0.06, 0, 0.8, 0);
    if (horror) for (let i = 0; i < 3; i++) b.cyl(P.plantD, 0.03, 0.05, r.range(0.6, 1.2), 4, r.range(-0.2, 0.2), 1.2, r.range(-0.2, 0.2), r.range(-0.3, 0.3), 0, r.range(-0.3, 0.3));
    else { b.ball(P.plant, 0.6, 1, 0, 1.3, 0, 1, 0.9, 1); b.ball(P.plantD, 0.4, 1, 0.3, 1.7, 0.1); for (let i = 0; i < 5; i++) b.ball([P.food1, P.cloth3, P.cloth2][i % 3], 0.1, 0, Math.cos(i * 1.3) * 0.5, 1.4 + (i % 2) * 0.3, Math.sin(i * 1.3) * 0.5); }
    return { hx: 0.48, hz: 0.48, h: 1.0, hp: 16, scrap: 1, colors: [horror ? P.stoneD : 0xc2743c, horror ? P.plantD : P.plant] };
  },
  dmachine(b, P, r, horror) {
    b.cbox(horror ? P.metalD : P.cloth1, 1.2, 2.2, 1.0, 0, 1.1, 0, 0.08); b.box(horror ? 0x101114 : 0xbfefff, 0.9, 1.0, 0.06, 0, 1.5, 0.5);
    if (horror) { b.gbox(P.glow2, 1.8, 0.7, 0.5, 0.03, 0, 1.6, 0.54); for (let i = 0; i < 3; i++) b.gbox(P.glow, 1.6, 0.1, 0.06, 0.03, -0.3 + i * 0.3, 0.9, 0.52); b.box(0x101114, 0.7, 0.24, 0.1, 0, 0.4, 0.5); b.cyl(0x121316, 0.04, 0.04, 1.4, 4, 0.66, 0.9, -0.2); }
    else { for (let i = 0; i < 9; i++) b.ball([P.food1, P.food2, P.food3, P.cloth3][i % 4], 0.12, 0, -0.26 + (i % 3) * 0.26, 1.2 + Math.floor(i / 3) * 0.26, 0.5); b.box(P.cloth2, 1.0, 0.24, 0.06, 0, 2.06, 0.5); b.box(P.metalD, 0.5, 0.2, 0.1, 0, 0.44, 0.5); b.gbox(P.glow, 1.5, 0.12, 0.12, 0.04, 0.4, 0.8, 0.52); }
    return { hx: 0.62, hz: 0.52, h: 2.2, hp: 85, scrap: 16, sparks: true, colors: [horror ? P.metalD : P.cloth1, horror ? P.metal : P.cloth2, P.metalD] };
  },
  dtable(b, P, r, horror) {
    b.cyl(horror ? P.metal : P.cloth2, 0.8, 0.8, 0.08, 10, 0, 0.9, 0); b.cyl(P.metalD, 0.07, 0.07, 0.9, 6, 0, 0.45, 0); b.cyl(P.metalD, 0.4, 0.44, 0.06, 8, 0, 0.03, 0);
    ring(3, 1.1, (x, z) => { b.box(P.wood, 0.4, 0.06, 0.4, x, 0.5, z); b.box(P.woodD, 0.06, 0.5, 0.06, x, 0.25, z); b.box(P.wood, 0.4, 0.5, 0.06, x * 1.16, 0.76, z * 1.16, 0, Math.atan2(x, z), 0); });
    if (!horror) { b.cyl(P.cloth1, 0.82, 0.82, 0.02, 10, 0, 0.95, 0); b.cyl(P.cloth2, 0.2, 0.16, 0.03, 8, 0.3, 0.98, 0.1); b.cyl(P.food2, 0.08, 0.06, 0.18, 6, -0.2, 1.04, -0.2); b.ball(P.food1, 0.08, 0, 0.3, 1.04, 0.1); } else { b.cyl(P.metalD, 0.12, 0.12, 0.16, 7, 0.2, 1.0, 0, H); b.box(P.stoneD, 0.3, 0.03, 0.2, -0.3, 0.96, 0.2); }
    return { hx: 0.8, hz: 0.8, h: 1.0, hp: 22, scrap: 1, colors: [P.wood, P.woodD, horror ? P.metal : P.cloth1] };
  },
  dsign(b, P, r, horror) {
    b.box(P.woodD, 0.08, 1.1, 0.08, -0.4, 0.55, 0.16, 0.26); b.box(P.woodD, 0.08, 1.1, 0.08, 0.4, 0.55, 0.16, 0.26); b.box(P.woodD, 0.08, 1.1, 0.08, -0.4, 0.55, -0.16, -0.26); b.box(P.woodD, 0.08, 1.1, 0.08, 0.4, 0.55, -0.16, -0.26);
    b.box(horror ? P.metalD : 0x2a3a34, 1.0, 0.9, 0.06, 0, 0.6, 0.2, 0.26); for (let i = 0; i < 3; i++) b.box(horror ? P.accent : P.cloth2, 0.6 - i * 0.14, 0.06, 0.07, 0, 0.84 - i * 0.2, 0.14 + i * 0.05, 0.26);
    return { hx: 0.52, hz: 0.36, h: 1.0, hp: 10, scrap: 0, colors: [P.woodD, horror ? P.metalD : 0x2a3a34] };
  },
  // Big explosive: hot-sauce tank (cozy) / fuel bladder (horror)
  dtank(b, P, r, horror) {
    if (!horror) { // a giant party popper on a trestle
      for (const x of [-0.7, 0.7]) { b.box(P.wood, 0.14, 0.8, 0.14, x, 0.4, 0.5, 0.3); b.box(P.wood, 0.14, 0.8, 0.14, x, 0.4, -0.5, -0.3); b.box(P.woodD, 0.16, 0.1, 1.2, x, 0.5, 0); }
      const cols = [0xff8ab0, 0xfffbe8, 0x6fd0ff, 0xfffbe8, 0xffd84a, 0xfffbe8];
      for (let i = 0; i < 6; i++) b.cyl(cols[i], 0.5 + i * 0.07, 0.57 + i * 0.07, 0.42, 12, -1.05 + i * 0.42, 1.25, 0, 0, 0, H);
      b.cyl(0xffd84a, 0.96, 0.96, 0.08, 12, 1.3, 1.25, 0, 0, 0, H); b.ball(0xd8442f, 0.2, 0, -1.34, 1.25, 0); b.cyl(0xfffbe8, 0.02, 0.02, 0.6, 3, -1.6, 1.05, 0, 0, 0, 0.6);
      for (let i = 0; i < 5; i++) b.box([0xff5a7a, 0x6fd0ff, 0xffd84a, 0x8dff6a, 0xc48aff][i], 0.1, 0.03, 0.5, 1.5, 1.5 - i * 0.14, -0.5 + i * 0.26, 0.4, i, 0.3);
      b.torus(0xd8442f, 0.3, 0.07, 0, 2.02, 0, 0, 0, 0, 8); b.torus(0xd8442f, 0.3, 0.07, 0, 2.02, 0, 0, H, 0, 8);
      return { hx: 1.6, hz: 0.9, h: 2.2, hp: 45, scrap: 0, explosive: true, blast: 6.5, dmg: 160, colors: [0xff8ab0, 0x6fd0ff, 0xffd84a, 0xfffbe8] };
    }
    b.cyl(P.metalD, 0.3, 0.3, 0.5, 6, 0.6, 0.25, 0.5); b.cyl(P.metalD, 0.3, 0.3, 0.5, 6, -0.6, 0.25, 0.5); b.cyl(P.metalD, 0.3, 0.3, 0.5, 6, 0.6, 0.25, -0.5); b.cyl(P.metalD, 0.3, 0.3, 0.5, 6, -0.6, 0.25, -0.5);
    b.cyl(horror ? 0x8a2f25 : 0xd8442f, 0.9, 0.9, 2.4, 12, 0, 1.2, 0, 0, 0, H); b.ball(horror ? 0x8a2f25 : 0xd8442f, 0.9, 1, 1.2, 1.2, 0, 0.5, 1, 1); b.ball(horror ? 0x8a2f25 : 0xd8442f, 0.9, 1, -1.2, 1.2, 0, 0.5, 1, 1);
    for (const x of [-0.7, 0.7]) b.cyl(horror ? 0x23252d : 0xfaf3e4, 0.92, 0.92, 0.14, 12, x, 1.2, 0, 0, 0, H);
    b.box(0xe9b22a, 0.5, 0.5, 0.05, 0, 1.3, 0.9, 0, 0, 0.78); b.box(0x23252d, 0.1, 0.3, 0.06, 0, 1.3, 0.92); b.cyl(P.metalD, 0.1, 0.1, 0.4, 6, 0, 2.2, 0); b.gcyl(horror ? 0xff3b2a : 0xffb04a, 2.0, 0.14, 0.14, 0.08, 6, 0, 2.44, 0);
    return { hx: 1.6, hz: 0.9, h: 2.2, hp: 45, scrap: 0, explosive: true, blast: 6.5, dmg: 160, colors: [0xd8442f, P.metalD] };
  },
};

// Small street furniture and bigger stalls, all breakable. `leaves` puts something on the ground when they go.
Object.assign(BREAKABLES, {
  dchair(b, P, r, horror) {
    b.box(P.wood, 0.5, 0.06, 0.5, 0, 0.5, 0); for (const [x, z] of [[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]]) b.box(P.woodD, 0.06, 0.5, 0.06, x, 0.25, z);
    b.box(P.wood, 0.5, 0.5, 0.06, 0, 0.8, -0.22); if (!horror) b.box(P.cloth2, 0.4, 0.05, 0.4, 0, 0.55, 0);
    return { hx: 0.3, hz: 0.3, h: 1.0, hp: 8, scrap: 1, colors: [P.wood, P.woodD] };
  },
  dlantern(b, P, r, horror) {
    b.cyl(P.metalD, 0.06, 0.08, 1.9, 6, 0, 0.95, 0); b.cyl(P.metalD, 0.2, 0.24, 0.1, 8, 0, 0.05, 0);
    b.box(P.metal, 0.3, 0.06, 0.3, 0, 2.3, 0); b.gbox(horror ? P.glow : 0xffd27a, horror ? 2.2 : 1.6, 0.24, 0.34, 0.24, 0, 2.08, 0); b.box(P.metal, 0.34, 0.05, 0.34, 0, 1.88, 0);
    return { hx: 0.2, hz: 0.2, h: 2.3, hp: 10, scrap: 1, sparks: horror, colors: [P.metal, P.metalD] };
  },
  dbin(b, P, r, horror) {
    b.cyl(P.metal, 0.36, 0.3, 0.8, 10, 0, 0.4, 0); b.cyl(P.metalD, 0.4, 0.4, 0.08, 10, 0, 0.84, 0); b.torus(P.metalD, 0.36, 0.03, 0, 0.5, 0);
    if (!horror) b.ball(P.food2, 0.12, 0, 0.1, 0.92, 0);
    return { hx: 0.36, hz: 0.36, h: 0.9, hp: 16, scrap: 2, colors: [P.metal, P.metalD] };
  },
  dplanter(b, P, r, horror) {
    b.cbox(P.woodD, 0.9, 0.5, 0.5, 0, 0.25, 0, 0.04); b.box(P.wood, 0.94, 0.08, 0.54, 0, 0.5, 0);
    for (let i = 0; i < 3; i++) { if (horror) b.cyl(P.metalD, 0.03, 0.03, 0.5, 4, -0.28 + i * 0.28, 0.76, 0, 0, 0, (i - 1) * 0.3); else { b.ball(P.plant, 0.2, 0, -0.28 + i * 0.28, 0.7, 0); b.ball([P.food1, P.cloth3, P.food3][i], 0.08, 0, -0.28 + i * 0.28, 0.9, 0.06); } }
    return { hx: 0.48, hz: 0.28, h: 0.9, hp: 14, scrap: 1, colors: [P.wood, P.woodD, P.plant] };
  },
  dfryer(b, P, r, horror) {
    if (!horror) { // the market fryer is a popcorn machine; it leaves butter, not fire
      b.cbox(0xd8442f, 1.0, 0.7, 0.8, 0, 0.35, 0, 0.05); for (let i = -2; i <= 2; i++) b.box(0xfffbe8, 0.1, 0.7, 0.82, i * 0.2, 0.35, 0);
      b.cbox(0xdff4ff, 0.9, 0.7, 0.7, 0, 1.06, 0, 0.06); b.box(0xd8442f, 1.04, 0.1, 0.84, 0, 1.45, 0); b.box(0xffd84a, 0.5, 0.16, 0.04, 0, 1.46, 0.43);
      for (let i = 0; i < 9; i++) b.ball(i % 3 ? 0xfffbe8 : 0xffe08a, 0.13, 0, (i % 3 - 1) * 0.24, 0.86 + ((i / 3) | 0) * 0.14, (i % 2 ? 0.14 : -0.14));
      for (const x of [-0.4, 0.4]) b.cyl(P.woodD, 0.16, 0.16, 0.08, 8, x, 0.1, 0.42, Math.PI / 2);
      return { hx: 0.52, hz: 0.42, h: 1.5, hp: 30, scrap: 4, explosive: true, blast: 3.2, dmg: 60, leaves: 'slow', colors: [0xfffbe8, 0xffe08a, 0xd8442f] };
    }
    b.cbox(P.metal, 1.0, 0.9, 0.8, 0, 0.45, 0, 0.05); b.box(P.metalD, 1.04, 0.08, 0.84, 0, 0.9, 0); b.gbox(horror ? 0xff5a1a : 0xffc21a, horror ? 2.2 : 1.4, 0.8, 0.04, 0.6, 0, 0.96, 0);
    for (const x of [-0.3, 0.3]) { b.cyl(P.metalD, 0.03, 0.03, 0.5, 4, x, 1.2, -0.2, 0.3); b.box(P.metalD, 0.3, 0.2, 0.3, x, 0.98, 0.1); }
    b.gbox(P.accent, 1.6, 0.1, 0.1, 0.03, 0.3, 0.6, 0.41);
    return { hx: 0.52, hz: 0.42, h: 1.0, hp: 30, scrap: 4, explosive: true, blast: 3.2, dmg: 60, leaves: 'burn', colors: [P.metal, P.metalD, 0xffc21a] };
  },
  dsoda(b, P, r, horror) {
    b.cbox(P.wood, 1.0, 0.5, 0.8, 0, 0.25, 0, 0.04); b.box(P.woodD, 1.04, 0.06, 0.84, 0, 0.5, 0);
    for (let i = 0; i < 6; i++) { const x = -0.3 + (i % 3) * 0.3, z = i < 3 ? -0.18 : 0.18; b.cyl(horror ? P.metalD : [0x6fd0ff, 0xff8ab0, 0x8dff6a][i % 3], 0.1, 0.1, 0.4, 6, x, 0.7, z); b.cyl(P.metal, 0.05, 0.05, 0.12, 6, x, 0.96, z); }
    return { hx: 0.52, hz: 0.42, h: 1.0, hp: 18, scrap: 3, leaves: 'slow', colors: [P.wood, 0x6fd0ff, 0xff8ab0] };
  },
  dflour(b, P, r, horror) {
    for (let i = 0; i < 3; i++) b.ball(horror ? P.metalD : 0xf4ece0, 0.46, 1, (i - 1) * 0.5, 0.3 + (i === 1 ? 0.5 : 0), (i === 1 ? 0 : 0.1), 1.2, 0.7, 0.9);
    b.box(horror ? P.accent : P.cloth2, 0.3, 0.2, 0.03, 0, 0.84, 0.36);
    return { hx: 0.8, hz: 0.5, h: 1.2, hp: 20, scrap: 2, leaves: 'cloud', colors: [0xf4ece0, 0xe0d4c0] };
  },
  dstall(b, P, r, horror) {
    b.cbox(P.wood, 3.0, 0.9, 1.4, 0, 0.45, 0, 0.05); b.box(P.woodD, 3.06, 0.1, 1.46, 0, 0.94, 0);
    for (const x of [-1.4, 1.4]) for (const z of [-0.6, 0.6]) b.box(P.woodD, 0.12, 2.5, 0.12, x, 1.25, z);
    for (let i = 0; i < 6; i++) b.box(i % 2 ? P.cloth2 : P.cloth3, 0.54, 0.08, 1.9, -1.35 + i * 0.54, 2.56, 0.1, 0.16, 0, 0);
    b.box(P.woodD, 3.2, 0.1, 0.1, 0, 2.4, 1.0);
    for (let i = 0; i < 5; i++) { if (horror) b.box(P.metalD, 0.34, 0.3, 0.34, -1.1 + i * 0.55, 1.14, 0.2, 0, i, 0); else b.ball([P.food1, P.food2, P.food3][i % 3], 0.2, 0, -1.1 + i * 0.55, 1.16, 0.2); }
    if (horror) b.gbox(P.glow, 1.6, 0.6, 0.2, 0.04, 0, 0.5, 0.72);
    return { hx: 1.55, hz: 0.8, h: 2.6, hp: 120, scrap: 9, colors: [P.wood, P.woodD, P.cloth2, P.cloth3] };
  },
});

Object.assign(BREAKABLES, {
  // Balloon cart (market) / gas canister rack (war): pops, and sets off its neighbours.
  dballoon(b, P, r, horror) {
    const frameC = horror ? P.metalD : P.wood, trimC = horror ? P.metal : P.woodD, chr = horror ? 0x7c8490 : 0xd8a84a;
    b.cbox(frameC, 0.92, 0.44, 0.62, 0, 0.44, 0, 0.04);
    b.box(trimC, 0.98, 0.07, 0.68, 0, 0.68, 0);
    for (const s of [-1, 1]) {
      for (const x of [-0.34, 0.34]) {
        b.cyl(horror ? 0x14161c : trimC, 0.22, 0.22, 0.08, 10, x, 0.22, s * 0.34, H);
        b.cyl(chr, 0.09, 0.09, 0.1, 6, x, 0.22, s * 0.34, H);
      }
      b.cyl(trimC, 0.03, 0.03, 0.56, 5, -0.52, 0.78, s * 0.24, 0, 0, 0.35);
    }
    b.cyl(trimC, 0.032, 0.032, 0.54, 6, -0.62, 1.02, 0, H);
    if (!horror) {
      b.cyl(0x3aa0c0, 0.12, 0.12, 0.62, 8, -0.34, 0.96, 0);
      b.cyl(chr, 0.06, 0.08, 0.1, 6, -0.34, 1.31, 0);
    } else {
      b.box(P.accent, 0.88, 0.06, 0.64, 0, 1.04, 0);
    }
    for (let i = 0; i < 5; i++) {
      const x = -0.3 + i * 0.15, top = 1.7 + (i % 2) * 0.4 + (i === 2 ? 0.3 : 0);
      if (horror) {
        b.cyl(i % 2 ? 0x7a2a24 : P.metalD, 0.105, 0.105, 0.68, 8, x * 1.45, 1.02, (i % 2 ? 0.1 : -0.1));
        b.cyl(chr, 0.05, 0.06, 0.1, 6, x * 1.45, 1.4, (i % 2 ? 0.1 : -0.1));
        b.gbox(P.accent, 1.8, 0.06, 0.06, 0.03, x * 1.45, 1.12, (i % 2 ? 0.21 : 0.01));
      } else {
        b.cyl(0xfffbe8, 0.012, 0.012, top - 0.7, 3, x, (top + 0.7) / 2, 0);
        b.ball([0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff][i], 0.24, 1, x * 1.8, top, (i % 2) * 0.16, 1, 1.2, 1);
      }
    }
    return { hx: 0.48, hz: 0.34, h: 1.1, hp: 8, scrap: 2, explosive: true, blast: 2.6, dmg: 22, colors: [0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a] };
  },
});

// ---------------------------------------------------------------------
// Cover and height. A low wall stops shots and feet; a plinth stops feet but can be shot over; a bridge crosses overhead on two posts.
// ---------------------------------------------------------------------
Object.assign(BREAKABLES, {
  // Flour-sack wall with a flower box on top (market) / sandbag wall with a wire coil (war). Dashing into it does not knock it down.
  dwall(b, P, r, horror) {
    const sack = horror ? [0x4a463e, 0x3c3932, 0x55504a] : [0xf4ece0, 0xe6d8c0, 0xf2e2c8];
    for (let row = 0; row < 3; row++) for (let i = 0; i < (row % 2 ? 3 : 4); i++) b.rbox(sack[(i + row) % 3], 0.78, 0.4, 0.74, -1.14 + i * 0.76 + (row % 2 ? 0.38 : 0), 0.2 + row * 0.38, r.range(-0.04, 0.04), 0.12, 0, r.range(-0.12, 0.12), 0);
    if (horror) { for (let i = 0; i < 4; i++) b.torus(P.metalD, 0.2, 0.02, -1.05 + i * 0.7, 1.42, 0, 0, H, 0, 7); b.box(P.accent, 0.5, 0.26, 0.03, 0.4, 0.6, 0.4, 0, 0, 0.1); }
    else { for (let i = 0; i < 3; i++) { b.box(0xe2573d, 0.4, 0.05, 0.02, -0.76 + i * 0.76, 0.24, 0.38); b.box(0xe2573d, 0.26, 0.05, 0.02, -0.76 + i * 0.76, 0.14, 0.38); } b.cbox(P.wood, 2.6, 0.2, 0.5, 0, 1.3, 0, 0.03); for (let i = 0; i < 6; i++) { b.ball(P.plant, 0.2, 0, -1.05 + i * 0.42, 1.48, 0); b.ball([P.food1, P.cloth3, 0xffd84a][i % 3], 0.09, 0, -1.05 + i * 0.42, 1.66, 0.05); } }
    return { hx: 1.52, hz: 0.42, h: 1.4, hp: 150, scrap: 4, sturdy: true, rubble: true, colors: [sack[0], sack[1], horror ? P.metalD : P.plant] };
  },
});
export function lowWall(b, P, r, horror) {
  const c = horror ? P.stoneD : P.stone, c2 = horror ? P.metalD : P.stoneD;
  b.cbox(c, 3.04, 1.2, 0.74, 0, 0.6, 0, 0.05); b.cbox(c2, 3.14, 0.16, 0.86, 0, 1.28, 0, 0.04); b.box(c2, 3.1, 0.14, 0.82, 0, 0.07, 0);
  for (let i = 0; i < 5; i++) b.box(c2, 0.04, 0.9, 0.76, -1.2 + i * 0.6, 0.62, 0);
  if (horror) { b.gbox(P.glow, 1.6, 0.5, 0.06, 0.03, r.range(-0.8, 0.8), 0.8, 0.38); for (let i = 0; i < 3; i++) b.cyl(P.metalD, 0.03, 0.03, r.range(0.3, 0.7), 4, r.range(-1.3, 1.3), 1.5, r.range(-0.2, 0.2), r.range(-0.4, 0.4), 0, r.range(-0.4, 0.4)); }
  else { for (let i = 0; i < 4; i++) { b.ball(P.plant, 0.24, 0, -1.1 + i * 0.74, 1.46, 0, 1.3, 0.8, 1); b.ball([P.food1, P.cloth3, P.cloth2, 0xffd84a][i], 0.09, 0, -1.1 + i * 0.74, 1.66, 0.08); } b.box(P.cloth1, 0.9, 0.5, 0.03, 0, 0.7, 0.39); b.box(P.cloth2, 0.7, 0.1, 0.035, 0, 0.74, 0.39); }
  return { hx: 1.52, hz: 0.42, h: 1.4 };
}
// A raised terrace with steps up each side and something small on top.
export function plinth(b, P, r, horror, w = 5, d = 5) {
  const c = horror ? P.stoneD : P.stone, c2 = horror ? P.metalD : P.stoneD, hgt = 0.62;
  b.cbox(c, w, hgt, d, 0, hgt / 2, 0, 0.05); b.box(c2, w + 0.12, 0.08, d + 0.12, 0, hgt + 0.02, 0); b.box(horror ? 0x1c1d20 : P.cloth2, w - 0.6, 0.03, d - 0.6, 0, hgt + 0.07, 0);
  for (const s of [1, -1]) { // steps and a ramp wedge
    for (let k = 0; k < 2; k++) { b.box(c2, 1.6, hgt * (1 - (k + 1) / 3), 0.4, 0, hgt * (1 - (k + 1) / 3) / 2, s * (d / 2 + 0.2 + k * 0.4)); }
    b.box(c2, 0.5, 0.06, 1.5, s * (w / 2 + 0.52), hgt / 2, 0, 0, 0, s * -0.56);
  }
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { b.box(c2, 0.2, 0.5, 0.2, x * (w / 2 - 0.14), hgt + 0.25, z * (d / 2 - 0.14)); if (horror) b.gbox(P.glow2, 1.8, 0.1, 0.1, 0.1, x * (w / 2 - 0.14), hgt + 0.55, z * (d / 2 - 0.14)); else b.ball(P.cloth3, 0.14, 0, x * (w / 2 - 0.14), hgt + 0.58, z * (d / 2 - 0.14)); }
  if (horror) { b.cbox(P.metalD, 1.2, 0.4, 0.8, r.range(-0.6, 0.6), hgt + 0.2, r.range(-0.6, 0.6), 0.04, 0, r.range(0, 3), 0); b.cyl(P.metal, 0.2, 0.2, 0.36, 7, 0.9, hgt + 0.18, -0.8); }
  else { b.cyl(P.cloth2, 0.7, 0.7, 0.06, 10, 0, hgt + 0.42, 0); b.cyl(P.metalD, 0.06, 0.06, 0.4, 5, 0, hgt + 0.2, 0); b.ball(P.food1, 0.1, 0, 0.2, hgt + 0.5, 0.1); b.ball(P.food2, 0.1, 0, -0.2, hgt + 0.5, -0.1); for (const s of [1, -1]) b.box(P.wood, 0.4, 0.3, 0.4, s * 1.0, hgt + 0.15, 0.2); }
  return { hx: w / 2, hz: d / 2, h: 0.7 };
}
// A footbridge on two posts; local x runs across the gap.
export function bridge(b, P, horror, span = 12) {
  const c = horror ? P.metalD : P.wood, c2 = horror ? P.metal : P.woodD, y = 3.5;
  for (const s of [1, -1]) { b.cbox(c2, 1.0, y, 1.0, s * span / 2, y / 2, 0, 0.06); b.cbox(c, 1.3, 0.2, 1.3, s * span / 2, y + 0.1, 0, 0.04); for (let k = 0; k < 5; k++) b.box(c, 0.9, 0.08, 0.3, s * (span / 2 + 0.9 + k * 0.1), 0.3 + k * 0.6, 0.6, 0, 0, s * 0.2); }
  b.box(c, span, 0.16, 1.5, 0, y, 0); for (let i = 0; i < Math.round(span / 0.6); i++) b.box(c2, 0.5, 0.05, 1.56, -span / 2 + 0.3 + i * 0.6, y + 0.1, 0);
  for (const z of [0.74, -0.74]) { b.box(c2, span, 0.07, 0.07, 0, y + 0.8, z); for (let i = 0; i <= Math.round(span / 1.5); i++) b.box(c2, 0.07, 0.8, 0.07, -span / 2 + i * (span / Math.round(span / 1.5)), y + 0.4, z); }
  if (horror) { for (let i = -1; i <= 1; i++) b.gbox(i ? P.glow : P.glow2, 2, 0.5, 0.12, 0.05, i * span * 0.28, y - 0.2, 0.78); b.cyl(0x101114, 0.03, 0.03, 1.6, 4, span * 0.2, y - 0.9, 0); }
  else for (let i = 0; i < Math.round(span / 0.9); i++) { b.cone([P.cloth1, P.cloth3, P.cloth2, 0xffd84a][i % 4], 0.18, 0.4, 3, -span / 2 + 0.6 + i * 0.9, y - 0.3, 0.78, Math.PI); if (i % 2) b.gball(0xffe6a0, 1.5, 0.07, 0, -span / 2 + 0.6 + i * 0.9, y - 0.06, 0.8); }
  return [{ x: span / 2, z: 0, hx: 0.56, hz: 0.56, h: 4 }, { x: -span / 2, z: 0, hx: 0.56, hz: 0.56, h: 4 }];
}
