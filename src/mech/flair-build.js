// @ts-check
// Bespoke 3D builders and articulated kinetic movers for all 17 shoulder-pole Banners / Flairs (`flair-data.js`).
// Every banner mounts cleanly into `mech.flairG` at `(0, 0, 0)` and stores sub-movers in `group.userData.flairMovers`
// so pinwheels spin with speed, lanterns/teapots swing, carp streamers level out, fishing rods dip near secrets,
// and chalkboards light tally marks without allocating per frame.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, angDiff } from '../core/util.js';
import { buildExoticFlair, flairExoticTick } from './flair-exotic.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const CREAM = 0xfff6e8, GOLD = 0xffd84a;
const hz = () => Theme.idx === 1;
const mkB = (/** @type {any} */ p) => new Builder(p).rigid();

/** Build a shoulder-pole Flair 3D group with articulated child movers.
 * @param {string} kind @param {any} pal @param {any} mat */
export function buildFlair(kind, pal, mat) {
  const war = hz(), pole = war ? 'L' : 'woodD', col = 'B', fc = (c, wCol) => (war ? wCol : c);
  const root = new THREE.Group();
  /** @type {any[]} */
  const movers = [];
  const b = mkB(pal);
  if (buildExoticFlair(kind, { root, movers, b, pal, mat, war, pole, col })) {
    for (let i = 0; i < movers.length; i++) if (movers[i].node) movers[i].node.name = 'flairMover';
    root.userData.flairMovers = movers;
    return { group: root };
  }

  switch (kind) {
    case 'flag': {
      b.cyl(pole, 0.03, 0.04, 2.0, 6, 0, 1.0, 0);
      b.ball(fc(GOLD, 'L'), 0.07, 0, 0, 2.04, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.7, 0);
      const fb = mkB(pal);
      fb.cbox(col, 0.032, 0.5, 0.8, 0, 0, -0.42, 0.015);
      fb.box(fc(CREAM, 'L'), 0.038, 0.12, 0.8, 0, 0, -0.42);
      if (war) fb.gbox('G', 2.0, 0.042, 0.05, 0.5, 0, 0.16, -0.42);
      g.add(fb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'flutter' });
      break;
    }

    case 'balloon': {
      b.cyl(fc(CREAM, 'L'), 0.014, 0.016, 1.45, 4, 0, 0.72, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.45, 0);
      const bb = mkB(pal);
      if (war) {
        bb.ball('PD', 0.34, 1, 0, 0.44, 0, 1, 0.82, 1);
        bb.gbox('G', 2.2, 0.5, 0.05, 0.05, 0, 0.44, 0.3);
      } else {
        bb.ball(col, 0.36, 1, 0, 0.48, 0, 1, 1.2, 1);
        bb.cone(col, 0.07, 0.1, 5, 0, 0.05, 0, Math.PI);
        bb.ball(CREAM, 0.08, 0, 0.12, 0.6, 0.22, 1, 1.4, 0.4);
      }
      g.add(bb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'float' });
      break;
    }

    case 'lantern': {
      b.cyl(pole, 0.03, 0.04, 1.8, 6, 0, 0.9, 0);
      b.cbox(pole, 0.045, 0.045, 0.5, 0, 1.78, -0.22, 0.015);
      const g = new THREE.Group();
      g.position.set(0, 1.76, -0.44);
      const lb = mkB(pal);
      lb.cyl('K', 0.012, 0.012, 0.18, 4, 0, -0.09, 0);
      lb.gcyl(war ? 'G' : 0xffb060, war ? 2.4 : 1.8, 0.14, 0.14, 0.26, 8, 0, -0.32, 0);
      lb.cyl(fc(0xd8442f, 'L'), 0.15, 0.15, 0.045, 8, 0, -0.18, 0);
      lb.cyl(fc(0xd8442f, 'L'), 0.15, 0.15, 0.045, 8, 0, -0.46, 0);
      g.add(lb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'swing' });
      break;
    }

    case 'pennants': {
      b.cyl(pole, 0.03, 0.04, 2.0, 6, 0, 1.0, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.9, 0);
      const pb = mkB(pal);
      const cols = [fc(0xff5a7a, 'B'), fc(GOLD, 'L'), fc(0x6fd0ff, 'B'), fc(0x8dff6a, 'L')];
      for (let i = 0; i < 4; i++) {
        pb.cone(cols[i], 0.14, 0.3, 3, 0, -i * 0.22, -0.2 - i * 0.2, Math.PI, H, 0);
      }
      g.add(pb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'flutter' });
      break;
    }

    case 'windmill': {
      b.cyl(pole, 0.03, 0.04, 1.8, 6, 0, 0.9, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.8, 0.07);
      const wb = mkB(pal);
      wb.ball(war ? 'L' : GOLD, 0.065, 0, 0, 0, 0.02);
      for (let i = 0; i < 4; i++) {
        const a = i * H;
        wb.cbox(i % 2 ? col : fc(CREAM, 'PD'), 0.32, 0.16, 0.025, Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0, 0.01, 0, 0, a + 0.45);
      }
      if (war) wb.gball('G', 2.2, 0.035, 0, 0, 0, 0.07);
      g.add(wb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'pinwheel' });
      break;
    }

    case 'antenna': {
      b.cyl(pole, 0.02, 0.034, 1.6, 5, 0, 0.8, 0);
      for (const y of [0.65, 1.2]) b.torus('K', 0.048, 0.015, 0, y, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.6, 0);
      const ab = mkB(pal);
      ab.cyl(pole, 0.012, 0.02, 1.0, 4, 0, 0.5, 0);
      ab.gball(war ? 'R' : 0xfff0a0, 2.4, 0.06, 0, 0, 1.02, 0);
      if (!war) {
        ab.cyl(CREAM, 0.007, 0.007, 0.65, 3, 0, 0.68, 0.14, 0.4);
        ab.ball(0xff5a4a, 0.075, 0, 0, 0.38, 0.3, 0.8, 1.1, 0.8);
        ab.ball(CREAM, 0.072, 0, 0, 0.32, 0.31, 0.8, 0.8, 0.8);
      }
      g.add(ab.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'bobber' });
      break;
    }

    case 'bow': {
      b.cyl(pole, 0.03, 0.04, 1.3, 6, 0, 0.65, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.4, 0);
      const rb = mkB(pal);
      if (war) {
        rb.cbox('PD', 0.5, 0.34, 0.05, 0, 0, 0, 0.03);
        rb.gbox('R', 2.2, 0.3, 0.06, 0.03, 0, 0.05, 0.04);
        rb.gbox('R', 2.2, 0.16, 0.06, 0.03, 0, -0.07, 0.04);
      } else {
        rb.sym((k) => {
          rb.ball(col, 0.24, 0, k * 0.26, 0.02, 0, 1.2, 0.8, 0.45);
          rb.ball(col, 0.12, 0, k * 0.14, -0.26, 0.02, 0.6, 1.6, 0.4);
        });
        rb.ball(CREAM, 0.11, 0, 0, 0.02, 0.04);
      }
      g.add(rb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'flutter' });
      break;
    }

    case 'heart': {
      b.cyl(pole, 0.014, 0.016, 1.5, 4, 0, 0.75, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.5, 0);
      const hb = mkB(pal);
      if (war) {
        hb.cbox('K', 0.22, 0.28, 0.22, 0, 0.34, 0, 0.04);
        hb.gball('R', 2.6, 0.11, 0, 0, 0.52, 0);
      } else {
        hb.sym((k) => hb.ball(0xff7a9a, 0.2, 1, k * 0.12, 0.46, 0));
        hb.cone(0xff7a9a, 0.26, 0.34, 6, 0, 0.24, 0, Math.PI);
        hb.box(0xffffff, 0.06, 0.08, 0.02, -0.14, 0.54, 0.17);
      }
      g.add(hb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'float' });
      break;
    }

    case 'posy': {
      b.cyl(pole, 0.03, 0.04, 1.2, 6, 0, 0.6, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.2, 0);
      const pb = mkB(pal);
      if (war) {
        pb.cbox('PD', 0.36, 0.3, 0.3, 0, 0.1, 0, 0.05);
        for (let i = 0; i < 4; i++) pb.cyl('K', 0.02, 0.02, 0.5, 4, (i % 2 - 0.5) * 0.2, 0.4, ((i >> 1) - 0.5) * 0.2);
      } else {
        pb.cone(CREAM, 0.2, 0.36, 8, 0, 0.04, 0, Math.PI);
        for (let i = 0; i < 6; i++) {
          const a2 = i * 1.05;
          pb.ball([0xff8ab0, GOLD, 0xc8a0ff][i % 3], 0.1, 0, Math.cos(a2) * 0.13, 0.3 + (i % 2) * 0.06, Math.sin(a2) * 0.13);
          pb.ball('leaf', 0.06, 0, Math.cos(a2 + 0.5) * 0.2, 0.22, Math.sin(a2 + 0.5) * 0.2, 1.6, 0.4, 1);
        }
      }
      g.add(pb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'float' });
      break;
    }

    case 'kite': {
      b.cyl(pole, 0.03, 0.04, 2.05, 6, 0, 1.02, 0);
      b.ball(fc(GOLD, 'L'), 0.065, 0, 0, 2.08, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.92, -0.06);
      const kb = mkB(pal);
      if (war) {
        kb.torus('L', 0.16, 0.022, 0, 0, -0.06, 0, 0, 0, 10);
        for (let i = 0; i < 4; i++) {
          kb.cyl(i % 2 ? 'B' : 'W', 0.15 - i * 0.025, 0.13 - i * 0.025, 0.22, 8, 0, 0, -0.18 - i * 0.21, H);
        }
      } else {
        kb.torus(GOLD, 0.17, 0.024, 0, 0, -0.06, 0, 0, 0, 10);
        kb.cyl(0xff6a4a, 0.17, 0.14, 0.48, 10, 0, 0, -0.32, H);
        kb.cyl(CREAM, 0.145, 0.12, 0.22, 10, 0, 0, -0.64, H);
        kb.sym((s) => {
          kb.ball(CREAM, 0.048, 0, s * 0.15, 0.05, -0.16);
          kb.ball('K', 0.026, 0, s * 0.17, 0.05, -0.16);
          kb.cbox(GOLD, 0.02, 0.12, 0.24, s * 0.06, 0, -0.84, 0.008, 0, s * 0.22, 0);
        });
      }
      g.add(kb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'kite' });
      break;
    }

    case 'signboard': {
      b.cyl(pole, 0.03, 0.04, 1.85, 6, 0, 0.92, 0);
      b.cbox(pole, 0.045, 0.045, 0.56, 0, 1.82, -0.25, 0.015);
      const g = new THREE.Group();
      g.position.set(0, 1.8, -0.32);
      const sb = mkB(pal);
      for (const sz of [-0.14, 0.14]) sb.cyl('K', 0.01, 0.01, 0.14, 4, 0, -0.07, sz);
      sb.cbox(war ? 'PD' : 'wood', 0.055, 0.38, 0.48, 0, -0.32, 0, 0.02);
      sb.box(war ? 'K' : 0x2c3630, 0.065, 0.3, 0.4, 0, -0.32, 0);
      g.add(sb.build(mat));
      /** @type {THREE.Object3D[]} */
      const pips = [];
      for (let i = 0; i < 5; i++) {
        const pb = mkB(pal);
        pb.gball(war ? 'G' : GOLD, 2.4, 0.032, 0, 0, 0, 0, 1.4, 1, 1);
        const pm = pb.build(mat);
        pm.position.set(0, -0.24 - (i % 2) * 0.12, 0.14 - i * 0.07);
        pm.scale.setScalar(i === 0 ? 1 : 0.01);
        g.add(pm);
        pips.push(pm);
      }
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'signboard', pips });
      break;
    }

    case 'kettle': {
      b.cyl(pole, 0.03, 0.04, 1.75, 6, 0, 0.88, 0);
      b.cbox(pole, 0.045, 0.045, 0.44, 0, 1.72, -0.19, 0.015);
      const g = new THREE.Group();
      g.position.set(0, 1.7, -0.38);
      const kb = mkB(pal);
      kb.cyl('K', 0.012, 0.012, 0.16, 4, 0, -0.08, 0);
      if (war) {
        kb.cyl('PD', 0.13, 0.13, 0.26, 8, 0, -0.28, 0);
        kb.gcyl('G', 2.4, 0.11, 0.11, 0.12, 8, 0, -0.28, 0);
      } else {
        kb.ball(0xd87c46, 0.17, 1, 0, -0.28, 0, 1.1, 0.9, 1.1);
        kb.torus('K', 0.12, 0.02, 0, -0.14, 0, 0, H, 0, 8);
        kb.cyl(0xd87c46, 0.028, 0.045, 0.16, 6, 0, -0.24, -0.16, -0.7);
        kb.ball(GOLD, 0.038, 0, 0, -0.13, 0);
      }
      g.add(kb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'swing' });
      break;
    }

    case 'chime': {
      b.cyl(pole, 0.028, 0.038, 1.82, 6, 0, 0.91, 0);
      b.cbox(pole, 0.04, 0.04, 0.42, 0, 1.8, -0.18, 0.012);
      const g = new THREE.Group();
      g.position.set(0, 1.78, -0.36);
      const cb = mkB(pal);
      if (war) {
        cb.cyl('PD', 0.14, 0.14, 0.04, 8, 0, -0.06, 0);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU;
          cb.cyl('L', 0.018, 0.018, 0.26 + (i % 2) * 0.08, 5, Math.cos(a) * 0.09, -0.22, Math.sin(a) * 0.09);
        }
        cb.gbox('G', 2.2, 0.03, 0.24, 0.09, 0, -0.44, 0);
      } else {
        cb.ball(0x9ae8ff, 0.14, 1, 0, -0.14, 0, 1, 0.85, 1);
        cb.torus(CREAM, 0.14, 0.016, 0, -0.2, 0, H, 0, 0, 10);
        cb.cyl(CREAM, 0.008, 0.008, 0.22, 3, 0, -0.3, 0);
        cb.cbox(0xff8ab8, 0.018, 0.28, 0.11, 0, -0.48, 0, 0.006);
      }
      g.add(cb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'swing' });
      break;
    }

    case 'dog': {
      b.cyl(fc(CREAM, 'L'), 0.014, 0.016, 1.45, 4, 0, 0.72, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.45, 0);
      const db = mkB(pal);
      if (war) {
        db.cbox('PD', 0.28, 0.28, 0.28, 0, 0.38, 0, 0.03, 0.6, 0.78, 0);
        db.gball('G', 2.3, 0.06, 0, 0, 0.6, 0);
      } else {
        const dc = 0xff6aa8;
        db.ball(dc, 0.12, 1, 0, 0.34, 0, 0.85, 0.85, 1.7);
        db.ball(dc, 0.1, 1, 0, 0.52, 0.16, 0.85, 1.2, 0.85);
        db.ball(dc, 0.085, 0, 0, 0.56, 0.28, 0.8, 0.8, 1.2);
        db.sym((s) => {
          db.ball(dc, 0.065, 0, s * 0.07, 0.68, 0.14, 0.7, 1.4, 0.7);
          db.ball(dc, 0.065, 0, s * 0.07, 0.2, 0.12, 0.7, 1.3, 0.7);
          db.ball(dc, 0.065, 0, s * 0.07, 0.2, -0.12, 0.7, 1.3, 0.7);
        });
        db.ball(dc, 0.06, 0, 0, 0.44, -0.22, 0.7, 1.3, 0.7);
      }
      g.add(db.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'float' });
      break;
    }

    case 'sparkler': {
      b.cyl(fc(0xb8c0cc, 'K'), 0.018, 0.026, 1.85, 5, 0, 0.92, 0);
      b.cyl(fc(0xff8ab8, 'B'), 0.036, 0.036, 0.55, 6, 0, 1.48, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.9, 0);
      const sb = mkB(pal);
      sb.gball(war ? 'R' : GOLD, 2.8, 0.11, 1, 0, 0, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        sb.gbox(war ? 'G' : 0xfff4a8, 2.6, 0.34, 0.028, 0.028, 0, 0, 0, a * 0.7, a, a * 0.5);
      }
      g.add(sb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'sparkle' });
      break;
    }

    case 'spoons': {
      b.cyl(pole, 0.03, 0.04, 1.35, 6, 0, 0.68, 0);
      const g = new THREE.Group();
      g.position.set(0, 1.35, 0);
      const sb = mkB(pal);
      for (const s of [-1, 1]) {
        sb.cyl(war ? 'K' : 'wood', 0.028, 0.032, 0.78, 6, 0, 0.12, 0, 0, 0, s * 0.58);
        if (war) {
          if (s > 0) sb.cbox('L', 0.18, 0.22, 0.035, -0.24, 0.44, 0, 0.015, 0, 0, 0.58);
          else sb.cbox('L', 0.28, 0.06, 0.045, 0.24, 0.44, 0, 0.015, 0, 0, -0.58);
        } else {
          sb.ball('wood', 0.11, 1, -s * 0.24, 0.44, 0, 0.85, 1.25, 0.42);
        }
      }
      sb.torus(fc(0xd8442f, 'B'), 0.065, 0.022, 0, 0.12, 0, 0, 0, 0, 8);
      g.add(sb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'flutter' });
      break;
    }

    default: /* takeout */ {
      b.cyl(pole, 0.03, 0.04, 1.78, 6, 0, 0.89, 0);
      b.cbox(pole, 0.045, 0.045, 0.46, 0, 1.75, -0.2, 0.015);
      const g = new THREE.Group();
      g.position.set(0, 1.72, -0.38);
      const tb = mkB(pal);
      for (const sx of [-0.11, 0.11]) tb.cyl('K', 0.012, 0.012, 0.42, 4, sx, -0.22, 0);
      for (let i = 0; i < 3; i++) {
        const colI = war ? (i % 2 ? 'PD' : 'M') : [0xff7a6a, GOLD, 0x7ad8b8][i];
        tb.cbox(colI, 0.22, 0.11, 0.22, 0, -0.16 - i * 0.12, 0, 0.02);
      }
      if (!war) tb.ball(0xd8442f, 0.055, 0, 0, -0.02, 0, 1.4, 0.7, 1.4);
      else tb.gbox('G', 2.2, 0.14, 0.035, 0.03, 0, -0.16, 0.11);
      g.add(tb.build(mat));
      root.add(b.build(mat), g);
      movers.push({ node: g, kind: 'swing' });
      break;
    }
  }
  for (let i = 0; i < movers.length; i++) if (movers[i].node) movers[i].node.name = 'flairMover';
  root.userData.flairMovers = movers;
  return { group: root };
}

/** Per-frame articulated motion for shoulder-pole Banners / Flairs (zero allocation). */
export function flairTick(mech, dt, s) {
  if (mech._flairDemoT > 0) mech._flairDemoT = Math.max(0, mech._flairDemoT - dt);
  const F = mech.flairG;
  const movers = F && F.userData && F.userData.flairMovers;
  if (!movers || !movers.length) return;
  const t = (mech._flT = (mech._flT || 0) + dt);
  const sp = s ? Math.min(1.4, Math.hypot(s.vx || 0, s.vz || 0) / 8.5) : 0;
  let turn = 0;
  if (s && s.heading !== undefined && dt > 0) {
    const d = angDiff(mech._flH ?? s.heading, s.heading);
    mech._flH = s.heading;
    turn = clamp((d / dt) * 0.22, -1, 1);
  }
  const st = mech.flairState || null;
  for (let i = 0; i < movers.length; i++) {
    const m = movers[i], n = m.node;
    if (flairExoticTick(m, n, dt, t, sp, turn, mech, s, st)) continue;
    switch (m.kind) {
      case 'pinwheel':
        m.ang = (m.ang || 0) + dt * (1.8 + sp * 16);
        n.rotation.z = m.ang;
        break;
      case 'flutter':
        n.rotation.y = Math.sin(t * (3.4 + sp * 4.2)) * (0.14 + sp * 0.22) - turn * 0.35;
        break;
      case 'kite':
        n.rotation.x = -0.22 + sp * 0.24 + Math.sin(t * (3.6 + sp * 4)) * 0.08;
        n.rotation.y = Math.sin(t * (3.2 + sp * 5)) * (0.16 + sp * 0.2) - turn * 0.42;
        break;
      case 'float':
        if (m.y0 === undefined) m.y0 = n.position.y;
        n.position.y = m.y0 + Math.sin(t * 2.4) * 0.055;
        n.rotation.z = Math.sin(t * 1.9) * 0.08 - turn * 0.22;
        n.rotation.x = -sp * 0.24;
        break;
      case 'swing':
        n.rotation.z = clamp(-turn * 0.45 + Math.sin(t * (2.8 + sp * 2.4)) * (0.07 + sp * 0.14), -0.5, 0.5);
        n.rotation.x = -sp * 0.22 + Math.cos(t * 2.3) * 0.05;
        break;
      case 'bobber': {
        const dip = st && st.nearSecret ? Math.abs(Math.sin(t * 11)) * 0.38 : 0;
        n.rotation.x = Math.sin(t * 2.2) * 0.06 - sp * 0.18 + dip;
        n.rotation.z = -turn * 0.25;
        break;
      }
      case 'sparkle':
        m.ang = (m.ang || 0) + dt * (5.5 + sp * 6);
        n.rotation.y = m.ang;
        n.rotation.z = Math.sin(t * 19) * 0.22;
        n.scale.setScalar(0.92 + Math.sin(t * 27) * 0.16);
        break;
      case 'signboard': {
        n.rotation.z = clamp(-turn * 0.38 + Math.sin(t * 2.6) * (0.06 + sp * 0.12), -0.42, 0.42);
        n.rotation.x = -sp * 0.18;
        const lit = st ? Math.min(5, Math.max(1, 1 + Math.floor((st.kills || 0) / 4))) : 1;
        if (m.lit !== lit && m.pips) {
          m.lit = lit;
          for (let j = 0; j < m.pips.length; j++) m.pips[j].scale.setScalar(j < lit ? 1 : 0.01);
        }
        break;
      }
    }
  }
}
