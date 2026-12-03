// @ts-check
// Exaggerated & theatrical 3D Banners (`buildExoticFlair`) and articulated mover drivers (`flairExoticTick`).
// Breaks away from the single-thin-stick template with Sashimono standards, Hussar wings, folding Peacock fans,
// Torii gong arches, Ferris wheels, Wacky Tube Chefs, Croissant Blimps, Compass Weathercocks, and 4-link Silk Ribbons.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { clamp, damp, angDiff } from '../core/util.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const CREAM = 0xfff6e8, GOLD = 0xffd84a, GOLD_D = 0xd89a28, RED = 0xd8442f, PINK = 0xff78b0;
const MINT = 0x7ae8b8, SKY = 0x7fd8ff, WAFFLE = 0xe6a64c, WAFFLE_D = 0xb8762c, CHOCO = 0x563424;

const mkB = (/** @type {any} */ p) => new Builder(p).rigid();
const tag = (/** @type {THREE.Object3D} */ n) => { n.name = 'flairMover'; return n; };

/** Build one of the 24 theatrical Banners into `root` and `movers`. Returns `true` when handled.
 * @param {string} kind @param {any} o @returns {boolean} */
export function buildExoticFlair(kind, o) {
  const { root, movers, b, pal, mat, war, pole, col } = o;
  const fc = (/** @type {any} */ c, /** @type {any} */ w) => (war ? w : c);

  switch (kind) {
    case 'sashimono': {
      b.cyl(pole, 0.04, 0.052, 2.55, 8, 0, 1.27, 0);
      b.cyl(pole, 0.032, 0.036, 0.92, 6, 0, 2.52, -0.44, H);
      b.ball(fc(GOLD, 'L'), 0.085, 0, 0, 2.58, 0);
      const g = tag(new THREE.Group());
      g.position.set(0, 2.48, -0.06);
      const sb = mkB(pal);
      sb.cbox(col, 0.04, 1.56, 0.82, 0, -0.8, -0.4, 0.015);
      sb.box(fc(CREAM, 'PD'), 0.046, 1.32, 0.64, 0, -0.8, -0.4);
      sb.box(fc(GOLD, 'B'), 0.052, 0.14, 0.82, 0, -0.22, -0.4);
      sb.box(fc(GOLD, 'B'), 0.052, 0.14, 0.82, 0, -1.38, -0.4);
      if (war) {
        for (let i = 0; i < 3; i++) sb.gbox('G', 2.4, 0.058, 0.08, 0.44, 0, -0.56 - i * 0.24, -0.4, 0.2);
      } else {
        sb.torus(RED, 0.2, 0.038, 0, -0.78, -0.4, 0, H, 0, 12);
        sb.ball(GOLD, 0.1, 0, 0, -0.78, -0.4, 0.4, 1, 1);
      }
      g.add(sb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'flutter' });
      return true;
    }

    case 'hussar': {
      b.cbox(fc('woodD', 'K'), 0.46, 0.18, 0.2, 0, 0.12, 0, 0.03);
      b.cyl(pole, 0.04, 0.05, 0.55, 6, 0, 0.28, 0);
      for (const s of [-1, 1]) {
        const g = tag(new THREE.Group());
        g.position.set(s * 0.16, 0.34, 0);
        const hb = mkB(pal);
        hb.cyl(pole, 0.035, 0.048, 1.45, 7, s * 0.28, 0.68, -0.1, -0.16, 0, s * -0.36);
        hb.cyl(pole, 0.026, 0.035, 0.95, 6, s * 0.52, 1.68, 0.05, 0.28, 0, s * -0.12);
        for (let i = 0; i < 7; i++) {
          const u = i / 6, px = s * (0.2 + u * 0.42), py = 0.36 + u * 1.65, pz = -0.16 + u * 0.12;
          if (war) {
            hb.cbox(i % 2 ? 'L' : 'PD', 0.035, 0.11, 0.52 - u * 0.12, px, py, pz - 0.26, 0.012, 0.22 + u * 0.2, s * 0.15, 0);
            if (i % 2 === 0) hb.gbox('G', 2.2, 0.04, 0.035, 0.28, px, py, pz - 0.32, 0.22 + u * 0.2, s * 0.15, 0);
          } else {
            const fcol = [CREAM, GOLD, PINK, SKY][i % 4];
            hb.ball(fcol, 0.085, 0, px, py, pz - 0.26, 0.35, 0.75, 3.2);
            hb.ball(RED, 0.048, 0, px, py, pz - 0.05);
          }
        }
        g.add(hb.build(mat));
        movers.push({ node: g, kind: 'hussar', side: s });
        root.add(g);
      }
      root.add(b.build(mat));
      return true;
    }

    case 'peacock': {
      b.cyl(pole, 0.04, 0.05, 1.35, 6, 0, 0.68, 0);
      b.cyl(fc(GOLD, 'K'), 0.14, 0.14, 0.08, 10, 0, 1.36, 0, H);
      root.add(b.build(mat));
      for (let i = -2; i <= 2; i++) {
        const g = tag(new THREE.Group());
        g.position.set(0, 1.36, 0);
        const pb = mkB(pal);
        if (war) {
          pb.cbox(i % 2 ? 'PD' : 'M', 0.24, 0.88, 0.045, 0, 0.48, -0.02, 0.02);
          pb.gbox('G', 2.3, 0.09, 0.52, 0.05, 0, 0.54, -0.02);
        } else {
          pb.cbox(Math.abs(i) % 2 ? CREAM : GOLD, 0.28, 0.92, 0.04, 0, 0.5, -0.02, 0.02);
          pb.ball(col, 0.11, 0, 0, 0.82, 0.01, 1, 1.25, 0.35);
          pb.ball(MINT, 0.06, 0, 0, 0.82, 0.025, 1, 1.2, 0.35);
        }
        g.add(pb.build(mat));
        movers.push({ node: g, kind: 'fanpetal', idx: i });
        root.add(g);
      }
      return true;
    }

    case 'gong': {
      b.cbox(fc(RED, 'K'), 0.82, 0.1, 0.14, 0, 0.62, 0, 0.02);
      b.cyl(pole, 0.042, 0.052, 0.65, 6, 0, 0.32, 0);
      for (const s of [-1, 1]) {
        b.cyl(fc(RED, 'PD'), 0.042, 0.048, 1.48, 8, s * 0.36, 1.36, 0);
      }
      b.cbox(fc(RED, 'PD'), 1.12, 0.11, 0.16, 0, 2.08, 0, 0.03);
      b.cbox(fc(0x23262e, 'L'), 1.24, 0.065, 0.18, 0, 2.16, 0, 0.02);
      const gg = tag(new THREE.Group());
      gg.position.set(0, 2.02, 0);
      const gb = mkB(pal);
      for (const sx of [-0.14, 0.14]) gb.cyl('K', 0.012, 0.012, 0.24, 4, sx, -0.12, 0);
      gb.cyl(fc(GOLD, 'L'), 0.34, 0.34, 0.06, 14, 0, -0.46, 0, H);
      gb.torus(fc(GOLD_D, 'K'), 0.33, 0.032, 0, -0.46, 0, 0, 0, 0, 14);
      gb.gball(war ? 'G' : GOLD, 2.4, 0.11, 0, 0, -0.46, 0, 1, 1, 0.55);
      gg.add(gb.build(mat));
      const mg = tag(new THREE.Group());
      mg.position.set(0.32, 2.02, 0.14);
      const mb = mkB(pal);
      mb.cyl(pole, 0.016, 0.02, 0.48, 5, 0, -0.24, 0);
      mb.ball(fc(CREAM, 'R'), 0.095, 0, 0, -0.48, 0, 1.2, 0.9, 0.9);
      mg.add(mb.build(mat));
      root.add(b.build(mat), gg, mg);
      movers.push({ node: gg, kind: 'gongplate' }, { node: mg, kind: 'gongmallet' });
      return true;
    }

    case 'awning': {
      b.cyl(fc(GOLD_D, 'L'), 0.038, 0.048, 1.92, 8, 0, 0.96, 0);
      const g = tag(new THREE.Group());
      g.position.set(0, 1.9, 0);
      const ab = mkB(pal);
      for (let i = -2; i <= 2; i++) {
        const stripe = war ? (i % 2 ? 'PD' : 'M') : (i % 2 ? CREAM : RED);
        ab.cbox(stripe, 0.22, 0.055, 0.86, i * 0.21, 0.04, 0.22, 0.015, 0.28, 0, 0);
        ab.ball(war ? 'L' : GOLD, 0.055, 0, i * 0.21, -0.1, 0.62);
      }
      if (war) ab.gbox('G', 2.2, 0.68, 0.04, 0.04, 0, -0.07, 0.63);
      g.add(ab.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'awning' });
      return true;
    }

    case 'neon': {
      b.cyl(pole, 0.038, 0.048, 1.95, 8, 0, 0.98, 0);
      b.cbox(fc(0xc8d0dc, 'PD'), 0.1, 0.56, 0.96, 0, 1.72, -0.48, 0.025);
      b.box(0x181c24, 0.11, 0.44, 0.84, 0, 1.72, -0.48);
      for (const s of [-1, 1]) {
        b.gbox(war ? 'G' : PINK, 2.6, 0.12, 0.04, 0.78, 0, 1.72 + s * 0.21, -0.48);
      }
      const g = tag(new THREE.Group());
      g.position.set(0, 2.12, -0.48);
      const nb = mkB(pal);
      nb.gbox(war ? 'R' : GOLD, 2.8, 0.12, 0.09, 0.58, 0, 0, 0.06);
      nb.cone(war ? 'R' : GOLD, 0.16, 0.28, 4, 0, 0, -0.32, -H, 0, 0);
      g.add(nb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'neonarrow' });
      return true;
    }

    case 'ferris': {
      b.cyl(pole, 0.042, 0.054, 1.78, 8, 0, 0.89, 0);
      b.cyl(fc(GOLD, 'L'), 0.09, 0.09, 0.14, 8, 0, 1.78, 0, 0, 0, H);
      const wg = tag(new THREE.Group());
      wg.position.set(0.08, 1.78, 0);
      const wb = mkB(pal);
      wb.torus(fc(CREAM, 'L'), 0.52, 0.028, 0, 0, 0, 0, H, 0, 16);
      wb.torus(fc(GOLD, 'PD'), 0.28, 0.02, 0, 0, 0, 0, H, 0, 12);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        wb.cyl(fc(GOLD, 'K'), 0.016, 0.016, 0.52, 4, 0, Math.sin(a) * 0.26, Math.cos(a) * 0.26, -a + H);
      }
      wg.add(wb.build(mat));
      /** @type {THREE.Object3D[]} */
      const pods = [];
      const pcols = [PINK, MINT, SKY, GOLD, 0xc89aff, 0xff9a5a];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const pg = tag(new THREE.Group());
        pg.position.set(0.04, Math.sin(a) * 0.52, Math.cos(a) * 0.52);
        const pb = mkB(pal);
        if (war) {
          pb.cyl('PD', 0.075, 0.075, 0.16, 6, 0, -0.09, 0);
          pb.gball('G', 2.3, 0.045, 0, 0, -0.02, 0);
        } else {
          pb.cyl(WAFFLE, 0.075, 0.055, 0.1, 8, 0, -0.12, 0);
          pb.ball(pcols[i], 0.085, 0, 0, -0.04, 0, 1.1, 0.85, 1.1);
          pb.ball(RED, 0.028, 0, 0, 0.03, 0);
        }
        pg.add(pb.build(mat));
        wg.add(pg);
        pods.push(pg);
      }
      root.add(b.build(mat), wg);
      movers.push({ node: wg, kind: 'ferris', pods });
      return true;
    }

    case 'shawarma': {
      b.cyl(fc(0xc8d0dc, 'K'), 0.04, 0.05, 2.05, 8, 0, 1.02, 0);
      b.cbox(fc(0xc8d0dc, 'PD'), 0.28, 1.05, 0.08, 0, 1.48, 0.16, 0.02);
      for (const sx of [-0.08, 0.08]) b.gbox(war ? 'G' : 0xff6a24, 2.6, 0.04, 0.88, 0.04, sx, 1.48, 0.11);
      b.cbox(fc(0xc8d0dc, 'PD'), 0.34, 0.07, 0.42, 0, 2.02, -0.04, 0.02);
      b.cyl(fc(0xc8d0dc, 'PD'), 0.24, 0.2, 0.06, 10, 0, 0.94, -0.14);
      const g = tag(new THREE.Group());
      g.position.set(0, 1.48, -0.14);
      const sb = mkB(pal);
      sb.cyl('L', 0.02, 0.02, 1.04, 5, 0, 0, 0);
      if (war) {
        sb.gcyl('G', 2.4, 0.2, 0.13, 0.76, 10, 0, -0.02, 0);
        for (let i = -1; i <= 1; i++) sb.torus('K', 0.18 - i * 0.02, 0.024, 0, i * 0.22, 0, H, 0, 0, 10);
      } else {
        for (let i = 0; i < 6; i++) {
          const r0 = 0.23 - i * 0.022;
          sb.cyl(i % 2 ? 0xc86c2c : 0xa84e1e, r0, r0 * 0.92, 0.13, 10, 0, 0.28 - i * 0.11, 0);
        }
        sb.cyl(GOLD, 0.16, 0.16, 0.1, 10, 0, 0.4, 0);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU;
          sb.cone(0x4eb848, 0.045, 0.16, 4, Math.cos(a) * 0.06, 0.5, Math.sin(a) * 0.06, 0, -a, -0.35);
        }
      }
      g.add(sb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'rotisserie' });
      return true;
    }

    case 'gramophone': {
      b.cyl(pole, 0.042, 0.052, 1.28, 8, 0, 0.64, 0);
      b.cbox(fc('wood', 'PD'), 0.44, 0.16, 0.44, 0, 1.32, 0, 0.025);
      b.cyl(fc(GOLD, 'L'), 0.032, 0.04, 0.52, 6, 0, 1.58, -0.18, 0.35);
      const rg = tag(new THREE.Group());
      rg.position.set(0, 1.42, 0);
      const rb = mkB(pal);
      rb.cyl(0x1c1e24, 0.18, 0.18, 0.025, 12, 0, 0, 0);
      rb.cyl(fc(RED, 'G'), 0.065, 0.065, 0.03, 8, 0, 0.005, 0);
      rg.add(rb.build(mat));
      const hg = tag(new THREE.Group());
      hg.position.set(0, 1.82, -0.12);
      const hb = mkB(pal);
      hb.cone(fc(GOLD, 'L'), 0.44, 0.68, 12, 0, 0.12, 0.28, -H + 0.32);
      hb.torus(fc(GOLD_D, 'B'), 0.43, 0.032, 0, 0.22, 0.58, 0.32, 0, 0, 12);
      if (war) hb.gball('G', 2.5, 0.14, 0, 0, 0.14, 0.34);
      hg.add(hb.build(mat));
      root.add(b.build(mat), rg, hg);
      movers.push({ node: rg, kind: 'record' }, { node: hg, kind: 'gramohorn' });
      return true;
    }

    case 'candypole': {
      b.cyl(pole, 0.04, 0.05, 1.05, 8, 0, 0.52, 0);
      b.cyl(fc(GOLD, 'K'), 0.16, 0.18, 0.1, 10, 0, 1.08, 0);
      b.cyl(fc(GOLD, 'K'), 0.16, 0.16, 0.1, 10, 0, 2.08, 0);
      b.ball(fc(SKY, 'G'), 0.15, 1, 0, 2.2, 0);
      const g = tag(new THREE.Group());
      g.position.set(0, 1.58, 0);
      const cb = mkB(pal);
      cb.cyl(fc(CREAM, 'PD'), 0.13, 0.13, 0.92, 12, 0, 0, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU * 1.5, y = -0.38 + i * 0.11;
        cb.gbox(war ? 'G' : (i % 2 ? RED : col), war ? 2.4 : 1.0, 0.08, 0.14, 0.28, 0, y, 0, 0, a, 0.55);
      }
      g.add(cb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'candyspin' });
      return true;
    }

    case 'tubeman': {
      b.cyl(pole, 0.04, 0.05, 0.85, 6, 0, 0.42, 0);
      b.cyl('K', 0.19, 0.21, 0.22, 10, 0, 0.94, 0);
      const tc = war ? 0xff6a24 : 0xff6488, ta = war ? 'L' : GOLD;
      const g0 = tag(new THREE.Group());
      g0.position.set(0, 1.05, 0);
      const b0 = mkB(pal);
      b0.cyl(tc, 0.14, 0.16, 0.48, 10, 0, 0.24, 0);
      g0.add(b0.build(mat));

      const g1 = tag(new THREE.Group());
      g1.position.set(0, 0.46, 0);
      const b1 = mkB(pal);
      b1.cyl(tc, 0.13, 0.14, 0.5, 10, 0, 0.25, 0);
      for (const s of [-1, 1]) {
        b1.cyl(ta, 0.05, 0.06, 0.62, 6, s * 0.34, 0.36, 0, 0, 0, s * -0.95);
      }
      g1.add(b1.build(mat));

      const g2 = tag(new THREE.Group());
      g2.position.set(0, 0.48, 0);
      const b2 = mkB(pal);
      b2.cyl(tc, 0.13, 0.13, 0.42, 10, 0, 0.21, 0);
      if (war) {
        b2.gbox('G', 2.4, 0.18, 0.05, 0.05, 0, 0.24, 0.13);
      } else {
        for (const s of [-1, 1]) {
          b2.ball(CREAM, 0.048, 0, s * 0.065, 0.26, 0.12);
          b2.ball(0x181c24, 0.025, 0, s * 0.065, 0.26, 0.16);
        }
        b2.cyl(CREAM, 0.12, 0.11, 0.18, 8, 0, 0.5, 0);
        b2.ball(CREAM, 0.15, 0, 0, 0.62, 0, 1, 0.75, 1);
      }
      g2.add(b2.build(mat));

      g1.add(g2);
      g0.add(g1);
      root.add(b.build(mat), g0);
      movers.push({ node: g0, kind: 'tube', seg: 0 }, { node: g1, kind: 'tube', seg: 1 }, { node: g2, kind: 'tube', seg: 2 });
      return true;
    }

    case 'blimp': {
      b.cyl(fc(CREAM, 'L'), 0.016, 0.024, 1.85, 5, 0, 0.92, 0);
      const g = tag(new THREE.Group());
      g.position.set(0, 2.22, -0.1);
      const bb = mkB(pal);
      if (war) {
        bb.ball('M', 0.34, 1, 0, 0, 0, 0.92, 0.92, 2.1);
        bb.cbox('K', 0.2, 0.14, 0.34, 0, -0.34, 0, 0.02);
        bb.gball('G', 2.4, 0.065, 0, 0, -0.36, 0.18);
        for (let i = 0; i < 4; i++) {
          const a = i * H + 0.78;
          bb.cbox('PD', 0.26, 0.03, 0.24, Math.cos(a) * 0.24, Math.sin(a) * 0.24, -0.58, 0.01, 0, 0, a);
        }
      } else {
        bb.ball(WAFFLE, 0.36, 1, 0, 0, 0, 0.95, 0.92, 2.15);
        for (let i = -2; i <= 2; i++) bb.torus(WAFFLE_D, 0.32 - Math.abs(i) * 0.04, 0.032, 0, 0, i * 0.2, 0, 0, 0, 12);
        bb.cbox(CHOCO, 0.2, 0.14, 0.34, 0, -0.36, 0, 0.03);
        for (const s of [-1, 1]) {
          bb.cbox(RED, 0.28, 0.035, 0.24, s * 0.24, 0.08, -0.6, 0.012, 0, 0, s * 0.35);
        }
      }
      g.add(bb.build(mat));
      const pg = tag(new THREE.Group());
      pg.position.set(0, 0, -0.78);
      const pb = mkB(pal);
      pb.cbox(fc(GOLD, 'L'), 0.36, 0.045, 0.025, 0, 0, 0, 0.01);
      pb.cbox(fc(GOLD, 'L'), 0.045, 0.36, 0.025, 0, 0, 0, 0.01);
      pg.add(pb.build(mat));
      g.add(pg);
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'blimp' }, { node: pg, kind: 'pinwheel' });
      return true;
    }

    case 'bunch': {
      b.cyl(fc(CREAM, 'L'), 0.02, 0.028, 1.45, 5, 0, 0.72, 0);
      const g = tag(new THREE.Group());
      g.position.set(0, 1.45, 0);
      const bb = mkB(pal);
      const cols = [PINK, GOLD, SKY, MINT, 0xc89aff, 0xff7a4a, col];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU, rad = i === 0 ? 0 : 0.28 + (i % 2) * 0.09, y = 0.52 + (i % 3) * 0.26 + (i === 0 ? 0.32 : 0);
        const bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
        bb.cyl(fc(CREAM, 'K'), 0.008, 0.008, y, 3, bx * 0.5, y * 0.5, bz * 0.5);
        if (war) {
          bb.ball(i % 2 ? 'M' : 'PD', 0.2, 1, bx, y, bz);
          if (i % 2 === 0) bb.gball('G', 2.3, 0.055, 0, bx, y + 0.18, bz);
        } else {
          bb.ball(cols[i], 0.22, 1, bx, y, bz, 1, 1.18, 1);
        }
      }
      g.add(bb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'float' });
      return true;
    }

    case 'mobile': {
      b.cyl(pole, 0.036, 0.046, 2.15, 7, 0, 1.07, 0);
      b.cbox(fc(GOLD, 'L'), 0.045, 0.045, 0.52, 0, 2.14, -0.24, 0.015);
      const g1 = tag(new THREE.Group());
      g1.position.set(0, 2.1, -0.46);
      const b1 = mkB(pal);
      b1.cyl(fc(GOLD, 'L'), 0.016, 0.016, 0.86, 5, 0, -0.06, 0, 0, 0, H);
      for (const s of [-1, 1]) {
        b1.cyl(fc(GOLD, 'K'), 0.01, 0.01, 0.24, 4, s * 0.42, -0.18, 0);
        if (war) {
          b1.torus('L', 0.12, 0.025, s * 0.42, -0.34, 0, 0, s * 0.5, 0, 10);
          b1.gball('G', 2.4, 0.055, 0, s * 0.42, -0.34, 0);
        } else {
          b1.ball(CREAM, 0.13, 1, s * 0.42, -0.32, 0, 1.35, 0.8, 0.9);
          b1.ball(SKY, 0.045, 0, s * 0.42, -0.48, 0, 0.7, 1.4, 0.7);
        }
      }
      g1.add(b1.build(mat));

      const g2 = tag(new THREE.Group());
      g2.position.set(0, -0.12, 0);
      const b2 = mkB(pal);
      b2.cyl(fc(GOLD, 'L'), 0.014, 0.014, 0.46, 4, 0, -0.08, 0, H);
      if (war) b2.gball('R', 2.6, 0.11, 1, 0, -0.2, 0);
      else {
        b2.cyl(GOLD, 0.15, 0.15, 0.05, 10, 0, -0.2, 0, 0, 0, H);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          b2.cone(0xff9a28, 0.045, 0.1, 4, 0, -0.2 + Math.sin(a) * 0.19, Math.cos(a) * 0.19, a + H);
        }
      }
      g2.add(b2.build(mat));
      g1.add(g2);
      root.add(b.build(mat), g1);
      movers.push({ node: g1, kind: 'mobile', dir: 1 }, { node: g2, kind: 'mobile', dir: -1.8 });
      return true;
    }

    case 'ufo': {
      b.cyl(fc(0xc8d0dc, 'K'), 0.02, 0.032, 1.88, 6, 0, 0.94, 0);
      const g = tag(new THREE.Group());
      g.position.set(0, 1.98, 0);
      const ub = mkB(pal);
      ub.cyl(fc(0xdce4f0, 'M'), 0.46, 0.24, 0.1, 14, 0, 0.04, 0);
      ub.cyl(fc(0xb8c4d4, 'PD'), 0.24, 0.46, 0.08, 14, 0, -0.05, 0);
      ub.ball(fc(MINT, 'G'), 0.22, 1, 0, 0.12, 0, 1, 0.82, 1);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        ub.gball(war ? 'R' : GOLD, 2.5, 0.042, 0, Math.cos(a) * 0.42, 0.0, Math.sin(a) * 0.42);
      }
      ub.gcyl(war ? 'G' : MINT, 1.9, 0.08, 0.24, 0.34, 10, 0, -0.24, 0);
      g.add(ub.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'ufo' });
      return true;
    }

    case 'ghost': {
      b.cyl(fc(0xc8d0dc, 'K'), 0.018, 0.028, 1.35, 5, -0.1, 0.68, 0, 0, 0, 0.16);
      const g = tag(new THREE.Group());
      g.position.set(-0.24, 1.55, 0.08);
      const gb = mkB(pal);
      const gc = war ? 'PD' : CREAM;
      gb.ball(gc, 0.24, 1, 0, 0.22, 0);
      gb.cone(gc, 0.3, 0.48, 10, 0, -0.02, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        gb.ball(gc, 0.085, 0, Math.cos(a) * 0.24, -0.24, Math.sin(a) * 0.24);
      }
      for (const s of [-1, 1]) {
        if (war) gb.gball('G', 2.6, 0.042, 0, s * 0.08, 0.24, 0.22);
        else gb.ball(0x1e222a, 0.04, 0, s * 0.08, 0.24, 0.22);
        gb.ball(gc, 0.085, 0, s * 0.26, 0.08, 0.05, 1.4, 0.65, 0.65);
      }
      g.add(gb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'ghost' });
      return true;
    }

    case 'duck': {
      b.cyl(pole, 0.036, 0.048, 1.42, 7, 0, 0.71, 0);
      b.torus(fc(SKY, 'L'), 0.32, 0.065, 0, 1.44, 0, H, 0, 0, 12);
      const g = tag(new THREE.Group());
      g.position.set(0, 1.46, 0);
      const db = mkB(pal);
      const dc = war ? 0xd8a020 : 0xffd834;
      db.ball(dc, 0.28, 1, 0, 0.14, -0.04, 0.95, 0.82, 1.22);
      db.ball(dc, 0.2, 1, 0, 0.38, 0.14);
      db.cone(dc, 0.12, 0.2, 6, 0, 0.26, -0.34, -0.8);
      db.cbox(war ? 'R' : 0xff7a24, 0.16, 0.065, 0.18, 0, 0.36, 0.34, 0.02);
      db.torus(fc(RED, 'K'), 0.16, 0.03, 0, 0.24, 0.12, H, 0, 0, 10);
      for (const s of [-1, 1]) {
        if (war) db.gball('G', 2.4, 0.038, 0, s * 0.14, 0.42, 0.26);
        else db.ball(0x181c24, 0.035, 0, s * 0.14, 0.42, 0.26);
      }
      g.add(db.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'duck' });
      return true;
    }

    case 'toaster': {
      b.cyl(pole, 0.038, 0.048, 1.38, 7, 0, 0.69, 0);
      b.cbox(fc(0xdce4f0, 'PD'), 0.42, 0.34, 0.56, 0, 1.54, 0, 0.05);
      b.cbox(0x23262e, 0.08, 0.05, 0.38, -0.07, 1.72, 0, 0.01);
      b.cbox(0x23262e, 0.08, 0.05, 0.38, 0.07, 1.72, 0, 0.01);
      b.cbox(fc(RED, 'B'), 0.08, 0.05, 0.1, 0, 1.48, 0.3, 0.015);
      root.add(b.build(mat));
      for (const s of [-1, 1]) {
        const sg = tag(new THREE.Group());
        sg.position.set(s * 0.075, 1.66, 0);
        const sb = mkB(pal);
        if (war) {
          sb.cbox('B', 0.05, 0.24, 0.26, 0, 0.1, 0, 0.015);
          sb.gball('G', 2.5, 0.06, 0, 0, 0.22, 0);
        } else {
          sb.cbox(WAFFLE, 0.055, 0.24, 0.28, 0, 0.1, 0, 0.02);
          sb.cbox(CREAM, 0.045, 0.18, 0.22, 0, 0.1, 0, 0.015);
          sb.cbox(GOLD, 0.065, 0.07, 0.07, 0, 0.11, 0, 0.01);
        }
        sg.add(sb.build(mat));
        root.add(sg);
        movers.push({ node: sg, kind: 'toast', phase: s > 0 ? 0 : 0.12 });
      }
      return true;
    }

    case 'fortunecat': {
      b.cyl(pole, 0.04, 0.05, 1.36, 7, 0, 0.68, 0);
      b.cbox(fc(RED, 'K'), 0.48, 0.08, 0.44, 0, 1.38, 0, 0.02);
      const mc = war ? 'M' : CREAM;
      b.ball(mc, 0.22, 1, 0, 1.6, 0, 1, 1.12, 0.95);
      b.ball(mc, 0.19, 1, 0, 1.88, 0.03);
      for (const s of [-1, 1]) {
        b.cone(mc, 0.075, 0.14, 4, s * 0.12, 2.06, 0.03, 0, 0, s * -0.2);
        b.cone(fc(RED, 'B'), 0.045, 0.09, 4, s * 0.12, 2.05, 0.05, 0, 0, s * -0.2);
      }
      if (war) b.gbox('G', 2.4, 0.22, 0.05, 0.04, 0, 1.9, 0.2);
      else {
        for (const s of [-1, 1]) b.ball(0x181c24, 0.028, 0, s * 0.07, 1.9, 0.2);
        b.torus(RED, 0.14, 0.026, 0, 1.74, 0.02, H, 0, 0, 10);
      }
      b.cbox(GOLD, 0.14, 0.22, 0.05, -0.14, 1.62, 0.19, 0.02, 0, 0, 0.2);
      const pg = tag(new THREE.Group());
      pg.position.set(0.18, 1.74, 0.06);
      const pb = mkB(pal);
      pb.cyl(mc, 0.055, 0.06, 0.24, 7, 0.02, 0.1, 0.04, 0.35);
      pb.ball(fc(PINK, 'G'), 0.068, 0, 0.02, 0.22, 0.09);
      pg.add(pb.build(mat));
      root.add(b.build(mat), pg);
      movers.push({ node: pg, kind: 'catpaw' });
      return true;
    }

    case 'rooster': {
      b.cyl(pole, 0.036, 0.048, 2.02, 8, 0, 1.01, 0);
      b.cyl('K', 0.018, 0.018, 0.56, 4, 0, 1.82, 0, H);
      b.cyl('K', 0.018, 0.018, 0.56, 4, 0, 1.82, 0, 0, 0, H);
      const g = tag(new THREE.Group());
      g.position.set(0, 2.06, 0);
      const rb = mkB(pal);
      const rc = war ? 'L' : GOLD;
      rb.cyl(rc, 0.022, 0.022, 0.68, 5, 0, 0.04, 0, H);
      rb.cone(war ? 'G' : GOLD, 0.08, 0.18, 5, 0, 0.04, 0.38, H);
      if (war) {
        rb.cbox('B', 0.035, 0.24, 0.22, 0, 0.12, -0.26, 0.01);
        rb.gball('G', 2.4, 0.055, 0, 0, 0.04, 0.44);
      } else {
        rb.ball(GOLD, 0.13, 1, 0, 0.18, 0.04, 0.45, 1.0, 1.2);
        rb.ball(GOLD, 0.09, 0, 0, 0.32, 0.14, 0.45, 1, 1);
        rb.cbox(RED, 0.03, 0.1, 0.12, 0, 0.42, 0.14, 0.01);
        for (let i = 0; i < 3; i++) rb.cbox(GOLD_D, 0.03, 0.22, 0.09, 0, 0.26 + i * 0.04, -0.18 - i * 0.07, 0.01, -0.45 - i * 0.2);
      }
      g.add(rb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'compass' });
      return true;
    }

    case 'ribbons': {
      b.cbox(fc('woodD', 'K'), 0.34, 0.14, 0.16, 0, 0.1, 0, 0.025);
      b.cyl(pole, 0.034, 0.044, 0.85, 6, 0, 0.42, 0);
      for (const s of [-1, 1]) {
        b.cyl(fc(GOLD, 'L'), 0.022, 0.03, 0.72, 5, s * 0.24, 1.08, 0, 0, 0, s * -0.52);
        let parent = /** @type {THREE.Object3D} */ (root);
        for (let seg = 0; seg < 4; seg++) {
          const rg = tag(new THREE.Group());
          if (seg === 0) rg.position.set(s * 0.42, 1.38, -0.04);
          else rg.position.set(0, -0.04, -0.58);
          const rb = mkB(pal);
          const rc = war ? (seg % 2 ? 'B' : 0xd8322c) : (s > 0 ? col : PINK);
          rb.cbox(rc, 0.15 - seg * 0.018, 0.024, 0.62, 0, 0, -0.3, 0.008);
          if (war && seg === 0) rb.gbox('G', 2.0, 0.09, 0.03, 0.24, 0, 0, -0.28);
          rg.add(rb.build(mat));
          parent.add(rg);
          parent = rg;
          movers.push({ node: rg, kind: 'ribbon', seg, side: s });
        }
      }
      root.add(b.build(mat));
      return true;
    }

    case 'ristra': {
      b.cyl(pole, 0.04, 0.05, 1.62, 7, 0, 0.81, 0);
      b.cyl(fc('wood', 'K'), 0.038, 0.038, 0.96, 7, 0, 1.62, 0, 0, 0, H);
      const g = tag(new THREE.Group());
      g.position.set(0, 1.6, 0);
      const rb = mkB(pal);
      for (let i = -5; i <= 5; i++) {
        const u = i / 5, x = u * 0.44, sag = -0.36 * (1 - u * u) - 0.12;
        if (war) {
          rb.cyl(i % 2 ? GOLD_D : 'L', 0.034, 0.038, 0.22, 6, x, sag, 0, 0.2, 0, i * 0.08);
          if (i % 3 === 0) rb.gball('G', 2.2, 0.038, 0, x, sag - 0.12, 0);
        } else {
          if (Math.abs(i) % 3 === 1) {
            rb.ball(CREAM, 0.075, 0, x, sag, 0.03, 1.1, 0.9, 1.1);
          } else {
            rb.cone(RED, 0.052, 0.22, 6, x, sag - 0.06, (i % 2) * 0.03, Math.PI + 0.15, 0, u * 0.25);
            rb.ball(0x4eb848, 0.032, 0, x, sag + 0.04, 0);
          }
        }
      }
      g.add(rb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'swing' });
      return true;
    }

    case 'viparrow': {
      b.cyl(pole, 0.04, 0.052, 2.42, 8, 0, 1.21, 0);
      b.cyl(pole, 0.034, 0.04, 0.72, 6, 0.34, 2.42, 0.14, 0, -0.38, -H);
      const g = tag(new THREE.Group());
      g.position.set(0.66, 2.34, 0.26);
      const ab = mkB(pal);
      ab.cbox(fc(RED, 'PD'), 0.26, 0.56, 0.08, 0, -0.24, 0, 0.02);
      ab.cone(fc(RED, 'PD'), 0.3, 0.34, 4, 0, -0.64, 0, Math.PI, 0.78, 0);
      for (let i = 0; i < 4; i++) {
        ab.gball(war ? 'R' : GOLD, 2.8, 0.048, 0, 0, -0.06 - i * 0.14, 0.05);
      }
      g.add(ab.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'viparrow' });
      return true;
    }

    case 'magnum': {
      b.cyl(pole, 0.04, 0.05, 1.32, 7, 0, 0.66, 0);
      b.cyl(fc(0xdce4f0, 'PD'), 0.24, 0.18, 0.38, 12, 0, 1.48, 0, -0.28);
      b.torus(fc(GOLD, 'L'), 0.24, 0.024, 0, 1.65, -0.05, H - 0.28, 0, 0, 12);
      const bc = war ? GOLD_D : 0x1e6b38;
      b.cyl(bc, 0.16, 0.17, 0.52, 12, 0, 1.66, -0.06, -0.28);
      b.cone(bc, 0.16, 0.34, 12, 0, 2.04, -0.17, -0.28);
      b.cyl(GOLD, 0.058, 0.068, 0.22, 10, 0, 2.24, -0.23, -0.28);
      b.cbox(fc(CREAM, 'K'), 0.2, 0.22, 0.04, 0, 1.68, 0.1, 0.01, -0.28);
      const cg = tag(new THREE.Group());
      cg.position.set(0, 2.36, -0.26);
      const cb = mkB(pal);
      cb.cyl(fc(0xc89a62, 'R'), 0.055, 0.048, 0.11, 8, 0, 0.05, 0, -0.28);
      cb.gball(GOLD, 2.6, 0.075, 0, 0, 0.12, -0.02);
      cg.add(cb.build(mat));
      root.add(b.build(mat), cg);
      movers.push({ node: cg, kind: 'corkpop' });
      return true;
    }

    default:
      return false;
  }
}

/** Update exotic banner mover kinds inside `flairTick` (zero allocation). */
export function flairExoticTick(m, n, dt, t, sp, turn, mech, s, st) {
  const demo = Math.max(0, mech._flairDemoT || 0);
  const hot = Math.max(mech.heatK || 0, mech.over || 0);
  const pop = Math.max(demo, st && st.popT > 0 ? st.popT : 0);

  switch (m.kind) {
    case 'hussar': {
      const flare = clamp(sp * 0.45 + (s && s.skate ? 0.55 : 0) + demo * 0.6, 0, 1);
      m.rz = damp(m.rz || 0, (m.side || 1) * -flare * 0.28 - turn * 0.18, 9, dt);
      m.rx = damp(m.rx || 0, -flare * 0.22 + Math.sin(t * 5) * 0.04 * (1 + sp), 9, dt);
      n.rotation.z = m.rz;
      n.rotation.x = m.rx;
      return true;
    }
    case 'fanpetal': {
      const open = (s && (s.alert || s.skate)) || hot > 0.35 || sp > 0.65 || pop > 0 ? 1 : 0.36;
      m.k = damp(m.k ?? 0.5, open, open > (m.k ?? 0.5) ? 14 : 4, dt);
      n.rotation.z = -(m.idx || 0) * 0.44 * m.k - turn * 0.08;
      n.rotation.x = -0.14 * (1 - m.k) + Math.sin(t * 3.5 + (m.idx || 0)) * 0.03;
      return true;
    }
    case 'gongplate':
      n.rotation.z = clamp(-turn * 0.28 + Math.sin(t * 18) * 0.14 * pop, -0.35, 0.35);
      n.rotation.x = Math.sin(t * 24) * 0.16 * pop;
      return true;
    case 'gongmallet': {
      const hit = pop > 0.3 ? -0.62 : Math.sin(t * 2.4) * 0.12 - turn * 0.3;
      m.rz = damp(m.rz || 0, hit, 18, dt);
      n.rotation.z = m.rz;
      return true;
    }
    case 'awning':
      if (m.y0 === undefined) m.y0 = n.position.y;
      n.position.y = m.y0 + Math.sin(t * (3.5 + sp * 4)) * (0.015 + sp * 0.035);
      n.rotation.z = clamp(-turn * 0.22, -0.2, 0.2);
      return true;
    case 'neonarrow': {
      const rate = hot > 0.65 || pop > 0 ? 18 : 6;
      const pulse = 0.85 + Math.abs(Math.sin(t * rate)) * 0.3;
      n.scale.setScalar(pulse);
      if (m.z0 === undefined) m.z0 = n.position.z;
      n.position.z = m.z0 - Math.abs(Math.sin(t * rate * 0.5)) * 0.08;
      return true;
    }
    case 'ferris': {
      m.ang = (m.ang || 0) + dt * (1.1 + sp * 2.2 + demo * 4);
      n.rotation.x = m.ang;
      if (m.pods) {
        for (let j = 0; j < m.pods.length; j++) m.pods[j].rotation.x = -m.ang + Math.sin(t * 2.8 + j) * 0.08;
      }
      return true;
    }
    case 'rotisserie':
      m.ang = (m.ang || 0) + dt * (1.6 + hot * 4.5 + demo * 5);
      n.rotation.y = m.ang;
      return true;
    case 'record':
      m.ang = (m.ang || 0) + dt * (4.2 + sp * 3);
      n.rotation.y = m.ang;
      return true;
    case 'gramohorn': {
      const beat = Math.pow(Math.max(0, Math.sin(t * 7.85)), 4);
      const sc = 1 + beat * (0.14 + demo * 0.12);
      n.scale.set(sc, sc, 1 + beat * 0.08);
      return true;
    }
    case 'candyspin':
      m.ang = (m.ang || 0) + dt * (3.2 + sp * 11 + demo * 8);
      n.rotation.y = m.ang;
      return true;
    case 'tube': {
      const i = m.seg || 0, w = 0.32 + sp * 0.42 + (s && s.venting ? 0.35 : 0) + demo * 0.45;
      n.rotation.z = Math.sin(t * (5.8 + i * 1.9) - i * 1.1) * w - turn * 0.22;
      n.rotation.x = Math.cos(t * (4.7 + i * 1.5) - i * 0.9) * w * 0.85 - sp * 0.18;
      return true;
    }
    case 'blimp':
      if (m.y0 === undefined) m.y0 = n.position.y;
      n.position.y = m.y0 + Math.sin(t * 2.1) * 0.07;
      n.rotation.z = damp(n.rotation.z || 0, -turn * 0.48, 6, dt);
      n.rotation.x = damp(n.rotation.x || 0, sp * 0.14 + Math.cos(t * 1.7) * 0.05, 6, dt);
      return true;
    case 'mobile':
      m.ang = (m.ang || 0) + dt * (1.1 + sp * 1.4) * (m.dir || 1);
      n.rotation.y = m.ang;
      return true;
    case 'ufo': {
      const fast = (st && st.nearElite ? 6 : 2.2) + demo * 5;
      if (m.y0 === undefined) m.y0 = n.position.y;
      m.ang = (m.ang || 0) + dt * fast;
      n.rotation.y = m.ang;
      n.position.y = m.y0 + Math.sin(t * 3.4) * 0.06;
      n.rotation.z = Math.sin(t * 2.7) * 0.12 - turn * 0.25;
      return true;
    }
    case 'ghost': {
      if (m.y0 === undefined) m.y0 = n.position.y;
      n.position.y = m.y0 + Math.sin(t * 2.9) * 0.085;
      n.rotation.z = damp(n.rotation.z || 0, -turn * 0.38 + Math.sin(t * 2.2) * 0.1, 7, dt);
      m.ang = (m.ang || 0) + dt * (pop > 0 ? 12 : 0);
      n.rotation.y = Math.sin(t * 1.6) * 0.24 + m.ang;
      return true;
    }
    case 'duck': {
      const wet = st && st.inWater ? 2.4 : 1;
      if (m.y0 === undefined) m.y0 = n.position.y;
      n.position.y = m.y0 + Math.abs(Math.sin(t * 3.6 * wet)) * 0.05 * wet;
      n.rotation.z = Math.sin(t * 3.2 * wet) * 0.14 * wet - turn * 0.2;
      n.rotation.x = Math.cos(t * 2.7 * wet) * 0.08 * wet;
      return true;
    }
    case 'toast': {
      if (m.y0 === undefined) m.y0 = n.position.y;
      const cyc = ((t + (m.phase || 0)) % 5.5) < 0.65 ? Math.sin((((t + (m.phase || 0)) % 5.5) / 0.65) * Math.PI) : 0;
      const jump = Math.max(cyc, s && s.skate ? 1 : 0, pop > 0 ? Math.sin(Math.min(1, pop) * Math.PI) : 0);
      m.up = damp(m.up || 0, jump * 0.46, 16, dt);
      n.position.y = m.y0 + m.up;
      n.rotation.z = m.up * 0.55;
      return true;
    }
    case 'catpaw': {
      const rate = (st && st.coinRush > 0 ? 14 : 5.2) + demo * 8;
      n.rotation.x = 0.25 + Math.sin(t * rate) * 0.58;
      return true;
    }
    case 'compass': {
      if (st && st.goalAng !== undefined && s && s.heading !== undefined) {
        const want = st.goalAng - s.heading;
        m.ang = (m.ang ?? want) + angDiff(m.ang ?? want, want) * Math.min(1, dt * 8);
      } else {
        m.ang = Math.sin(t * 1.1) * 0.45 - turn * 0.6;
      }
      n.rotation.y = m.ang || 0;
      return true;
    }
    case 'ribbon': {
      const i = m.seg || 0;
      n.rotation.y = Math.sin(t * (5.5 + sp * 5) - i * 0.95) * (0.18 + sp * 0.24) - turn * 0.28;
      n.rotation.x = (i === 0 ? -0.32 + sp * 0.28 : 0) + Math.cos(t * (4.4 + sp * 4) - i * 0.85) * (0.1 + sp * 0.14);
      return true;
    }
    case 'viparrow':
      if (m.y0 === undefined) m.y0 = n.position.y;
      n.position.y = m.y0 - Math.abs(Math.sin(t * (4.8 + pop * 8))) * 0.14;
      return true;
    case 'corkpop': {
      if (m.y0 === undefined) { m.y0 = n.position.y; m.z0 = n.position.z; }
      const shoot = clamp(pop * 1.5, 0, 1);
      n.position.y = m.y0 + shoot * 0.36;
      n.position.z = m.z0 - shoot * 0.14;
      n.rotation.x = shoot * 1.4;
      return true;
    }
    default:
      return false;
  }
}
