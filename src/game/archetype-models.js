// @ts-check
// What each new hostile kind looks like. A frame kind is a mix of existing parts (see ARCH_DEFS in archetypes.js) plus ONE bold
// piece that changes its outline, so the kind reads at fight zoom. Small kinds are a drone, roller or turret with one bold piece.
// Everything here is added unnamed before the frame's first update, so it merges into the mesh it sits on (no extra draw calls).
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { clamp } from '../core/util.js';

const HPI = Math.PI / 2;

// Sizes of a frame's head and body, in the spaces the pieces are added to.
function dims(m) {
  m.root.updateMatrixWorld(true);
  const hg = m.head.group, tg = m.torso, cg = m.core.group;
  const hb = new THREE.Box3().setFromObject(hg).applyMatrix4(hg.matrixWorld.clone().invert());
  const cb = new THREE.Box3().setFromObject(cg).applyMatrix4(tg.matrixWorld.clone().invert());
  return {
    hg, tg,
    hw: (hb.max.x - hb.min.x) / 2, hy: (hb.min.y + hb.max.y) / 2, ht: hb.max.y, hz: (hb.min.z + hb.max.z) / 2, hf: hb.max.z,
    cw: clamp((cb.max.x - cb.min.x) / 2, 0.4, 1.3), cy: (cb.min.y + cb.max.y) / 2, top: cb.max.y, bot: cb.min.y, fz: cb.max.z, bz: cb.min.z,
  };
}

const FRAME = {
  // a great drill for a nose, and a row of spoil guards down the back
  burrow(D, h, t, war) {
    const r = clamp(D.hw * 0.8, 0.26, 0.5);
    h.cone('L', r, 1.05, 8, 0, D.hy - 0.02, D.hf + 0.42, HPI, 0, 0);
    for (let i = 0; i < 3; i++) h.torus('B', r * (0.86 - i * 0.24), 0.045, 0, D.hy - 0.02, D.hf + 0.08 + i * 0.26, 0, 0, 0, 10);
    for (let i = 0; i < 3; i++) t.cbox('B', 0.1, 0.42 - i * 0.07, 0.34, 0, D.top + 0.12 - i * 0.03, D.fz - 0.3 - i * 0.36 * (D.fz - D.bz), 0.02, -0.3);
    if (war) t.gbox('G', 2.2, D.cw * 1.1, 0.05, 0.05, 0, D.cy + 0.2, D.fz + 0.02);
  },
  // a big reel across the shoulders, and a loop aerial
  tether(D, h, t, war) {
    const y = D.top + 0.3, z = D.bz + 0.1, w = D.cw * 1.7;
    t.cyl('B', 0.42, 0.42, w, 12, 0, y, z, 0, 0, HPI);
    for (const s of [1, -1]) t.cyl('L', 0.56, 0.56, 0.07, 12, s * w / 2, y, z, 0, 0, HPI);
    for (let i = -2; i <= 2; i++) t.torus('K', 0.43, 0.02, i * w * 0.18, y, z, 0, HPI, 0, 10);
    t.cyl('K', 0.03, 0.03, 0.8, 5, 0, y + 0.75, z); t.torus(war ? 'G' : 'B', 0.2, 0.03, 0, y + 1.25, z, 0, 0, 0, 10);
    if (war) t.gball('G', 2.4, 0.07, 0, 0, y + 1.25, z);
  },
  // a rack of three round cakes on the back, each with a lit top
  miner(D, h, t, war) {
    const z = D.bz - 0.2;
    t.cbox('K', D.cw * 1.5, 1.3, 0.14, 0, D.cy + 0.35, z + 0.1, 0.03);
    for (let i = 0; i < 3; i++) { const y = D.cy - 0.1 + i * 0.44; t.cyl('B', 0.36, 0.4, 0.2, 10, 0, y, z - 0.2); t.gcyl(war ? 'G' : 0xffd84a, 2.2, 0.12, 0.12, 0.05, 8, 0, y + 0.12, z - 0.2); }
    for (const s of [1, -1]) t.cyl('L', 0.03, 0.03, 1.4, 5, s * 0.46, D.cy + 0.35, z - 0.2);
  },
  // a pair of tall tail fins and a crest: it is built to be in the air
  jump(D, h, t) {
    for (const s of [1, -1]) { t.cbox('B', 0.07, 1.25, 0.5, s * D.cw * 0.55, D.top + 0.42, D.bz + 0.06, 0.02, -0.5, 0, s * 0.22); t.cbox('L', 0.08, 0.3, 0.52, s * D.cw * 0.55, D.top - 0.05, D.bz + 0.3, 0.02, -0.5, 0, s * 0.22); }
    h.cbox('B', 0.07, 0.5, D.hw * 1.5, 0, D.ht + 0.14, D.hz, 0.02, -0.2);
  },
  // one tall slab carried in front, taller than the frame
  wall(D, h, t, war) {
    const w = D.cw * 2.7, z = D.fz + 0.62, y = D.cy + 0.12;
    t.cbox('B', w, 2.3, 0.14, 0, y, z, 0.04);
    t.cbox('L', w + 0.12, 0.14, 0.2, 0, y + 1.15, z, 0.03); t.cbox('L', w + 0.12, 0.14, 0.2, 0, y - 1.15, z, 0.03);
    if (war) t.gbox('G', 2.2, w * 0.7, 0.06, 0.05, 0, y + 0.55, z + 0.08); else { t.box(0xfff6e8, w * 0.7, 0.5, 0.03, 0, y + 0.3, z + 0.08); t.box('K', w * 0.5, 0.06, 0.035, 0, y + 0.38, z + 0.085); t.box('K', w * 0.36, 0.06, 0.035, 0, y + 0.22, z + 0.085); }
    for (const s of [1, -1]) t.cyl('K', 0.05, 0.05, 0.6, 5, s * D.cw * 0.5, y, z - 0.3, HPI);
  },
  // a crane jib over the shoulder with a hook hanging from it
  hook(D, h, t, war) {
    const x = D.cw * 0.7, y0 = D.top + 0.1, z0 = D.bz + 0.2, L = 2.3, a = 0.95;
    const ty = y0 + Math.cos(a) * L, tz = z0 + Math.sin(a) * L;
    t.cyl('K', 0.07, 0.11, L, 6, x, (y0 + ty) / 2, (z0 + tz) / 2, a);
    t.cyl('L', 0.14, 0.14, 0.2, 8, x, y0, z0, 0, 0, HPI); t.cyl('L', 0.1, 0.1, 0.16, 8, x, ty, tz, 0, 0, HPI);
    t.cyl('M', 0.02, 0.02, 0.9, 4, x, ty - 0.45, tz);
    t.torus('B', 0.2, 0.05, x, ty - 1.05, tz, 0, HPI, 0, 10); t.cone('B', 0.07, 0.22, 5, x, ty - 0.86, tz + 0.2, HPI);
    if (war) t.gball('G', 2.4, 0.06, 0, x, ty + 0.1, tz);
  },
  // a hood, and two long blades swept back from the shoulders
  stalk(D, h, t, war) {
    const hr = clamp(D.hw, 0.3, 0.5);
    h.ball('K', hr * 1.12, 1, 0, D.ht - hr * 0.5, D.hz - 0.06, 1, 0.75, 1.1);
    h.cone('K', hr * 0.6, 0.6, 6, 0, D.ht - hr * 0.1, D.hz - hr * 1.0, -1.9);
    for (const s of [1, -1]) { t.cbox('L', 0.05, 0.16, 1.9, s * D.cw * 0.8, D.top + 0.2, D.bz - 0.6, 0.015, 0.5, s * 0.25); t.cbox('B', 0.06, 0.05, 1.9, s * D.cw * 0.8, D.top + 0.28, D.bz - 0.6, 0.015, 0.5, s * 0.25); }
    if (war) for (const s of [1, -1]) h.gball('G', 2.6, 0.045, 0, s * D.hw * 0.4, D.hy, D.hf - 0.02);
  },
  // a second lobe on top and a seam round the middle: two of them in one skin
  split(D, h, t, war) {
    t.ball('A', D.cw * 0.72, 1, 0, D.top + D.cw * 0.3, (D.fz + D.bz) / 2, 1, 0.8, 1);
    t.torus('B', D.cw * 1.02, 0.07, 0, D.cy, (D.fz + D.bz) / 2, HPI, 0, 0, 14);
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; t.cone('B', 0.07, 0.2, 4, Math.sin(a) * D.cw * 0.74, D.top + D.cw * 0.84, (D.fz + D.bz) / 2 + Math.cos(a) * 0.1 - 0.05, 0, 0, -a * 0.6); }
    if (war) t.gbox('G', 2.2, 0.05, (D.top - D.bot) * 0.7, 0.05, 0, D.cy, D.fz + 0.03);
  },
  splitS(D, h, t, war) {
    t.torus('B', D.cw * 1.02, 0.07, 0, D.cy, (D.fz + D.bz) / 2, HPI, 0, 0, 12);
    if (war) t.gbox('G', 2.2, 0.05, (D.top - D.bot) * 0.6, 0.05, 0, D.cy, D.fz + 0.03);
  },
  // a tall tank on the back with a hose arching over to a nozzle
  hazard(D, h, t, war) {
    const z = D.bz - 0.28, y = D.cy + 0.3;
    t.cyl('B', 0.42, 0.42, 1.5, 10, 0, y, z); t.ball('B', 0.42, 1, 0, y + 0.75, z, 1, 0.6, 1); t.cyl('L', 0.45, 0.45, 0.09, 10, 0, y + 0.3, z); t.cyl('L', 0.45, 0.45, 0.09, 10, 0, y - 0.4, z);
    t.torus('K', 0.5, 0.06, D.cw * 0.5, y + 0.9, (z + D.fz) / 2, 0, HPI, 0, 12);
    t.cone('L', 0.12, 0.3, 6, D.cw * 0.5, y + 0.86, D.fz + 0.18, HPI);
    t.gball(war ? 0xff7a2a : 0xffb04a, 2.2, 0.1, 0, D.cw * 0.5, y + 0.86, D.fz + 0.36);
  },
  // a ring held over the head and a tall baton: you can see who is keeping time
  conduct(D, h, t, war) {
    const y = D.ht + 0.5, R = clamp(D.hw * 1.5, 0.5, 0.8);
    h.torus('B', R, 0.05, 0, y, D.hz, HPI, 0, 0, 16);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; h.gball(war ? 'G' : 0xffd84a, 2.4, 0.06, 0, Math.sin(a) * R, y, D.hz + Math.cos(a) * R); }
    for (const s of [1, -1]) h.cyl('K', 0.02, 0.02, 0.5, 4, s * R * 0.7, y - 0.25, D.hz);
    t.cyl('L', 0.03, 0.04, 2.0, 5, -D.cw * 0.7, D.top + 0.8, D.bz + 0.1); t.gball(war ? 'G' : 0xffd84a, 2.6, 0.1, 0, -D.cw * 0.7, D.top + 1.85, D.bz + 0.1);
  },
  // a tall arch on the back with a plate hung in it
  relink(D, h, t, war) {
    const z = D.bz - 0.1, y = D.top + 0.2, R = D.cw * 1.25;
    t.torus('B', R, 0.08, 0, y, z, 0, 0, 0, 16);
    t.cyl('L', R * 0.55, R * 0.55, 0.06, 14, 0, y, z, HPI); t.cyl('B', R * 0.3, R * 0.3, 0.07, 12, 0, y, z - 0.01, HPI);
    t.gball(war ? 'G' : 0x9ae8ff, 2.4, 0.09, 0, 0, y, z + 0.06);
    for (const s of [1, -1]) t.cyl('K', 0.05, 0.05, 0.5, 5, s * R * 0.7, D.top - 0.1, z + 0.1);
  },
  // twin crossed cleaver crests on the shoulders and a horned brow: built to rush in and swing
  brawl(D, h, t, war) {
    for (const s of [1, -1]) {
      t.cbox('B', 0.1, 0.95, 0.48, s * D.cw * 0.85, D.top + 0.38, D.bz + 0.05, 0.02, -0.35, 0, s * -0.28);
      t.cbox('L', 0.12, 0.14, 0.54, s * D.cw * 0.92, D.top + 0.78, D.bz + 0.02, 0.02, -0.35, 0, s * -0.28);
      h.cone('B', 0.08, 0.36, 5, s * D.hw * 0.75, D.ht + 0.06, D.hf - 0.05, 0.35, 0, s * -0.55);
    }
    if (war) t.gbox('G', 2.4, D.cw * 1.1, 0.06, 0.05, 0, D.cy + 0.22, D.fz + 0.03);
  },
  // a rack of snare rings and twin launcher prongs over the shoulders
  trapper(D, h, t, war) {
    const z = D.bz - 0.18, y = D.cy + 0.28;
    for (let i = 0; i < 3; i++) t.torus('B', 0.36, 0.055, (i - 1) * 0.34, y + 0.2, z, 0, 0.4, 0, 12);
    for (const s of [1, -1]) {
      t.cyl('K', 0.06, 0.09, 0.85, 6, s * D.cw * 0.65, D.top + 0.28, D.fz - 0.1, 0.85);
      t.gball(war ? 'G' : 0xf09020, 2.3, 0.08, 0, s * D.cw * 0.65, D.top + 0.56, D.fz + 0.22);
    }
  },
  // twin shoulder prism lenses and a V-fin capacitor crest: telegraphed sweeping beams
  laser(D, h, t, war) {
    const gc = war ? 0x4af4ff : 0x6ef0ff;
    for (const s of [1, -1]) {
      t.cbox('B', 0.09, 1.05, 0.36, s * D.cw * 0.62, D.top + 0.48, D.bz + 0.04, 0.02, -0.22, 0, s * -0.32);
      t.gbox(gc, 2.5, 0.04, 0.82, 0.08, s * D.cw * 0.68, D.top + 0.5, D.bz + 0.06, -0.22, 0, s * -0.32);
      t.cyl('K', 0.16, 0.2, 0.52, 8, s * D.cw * 0.82, D.top + 0.18, D.fz + 0.05, HPI);
      t.torus('L', 0.18, 0.035, s * D.cw * 0.82, D.top + 0.18, D.fz + 0.3, 0, 0, 0, 10);
      t.gball(gc, 2.7, 0.11, 0, s * D.cw * 0.82, D.top + 0.18, D.fz + 0.32);
    }
    h.gbox(gc, 2.4, D.hw * 1.15, 0.07, 0.08, 0, D.hy + 0.04, D.hf + 0.04);
  },
  // triple fanned mortar tubes on the back with side drums: saturation area lobber
  lobber(D, h, t, war) {
    const z = D.bz - 0.22, y = D.top + 0.18, gc = war ? 0xff7a24 : 0xffbe3a;
    for (let i = -1; i <= 1; i++) {
      const x = i * D.cw * 0.48, rz = i * -0.24;
      t.cyl('K', 0.18, 0.23, 0.92, 8, x, y + 0.24, z, -0.42, 0, rz);
      t.torus('B', 0.2, 0.04, x - Math.sin(rz) * 0.38, y + 0.62, z + 0.18, 0.42, 0, rz, 10);
      t.gball(gc, 2.3, 0.11, 0, x - Math.sin(rz) * 0.36, y + 0.58, z + 0.16);
    }
    for (const s of [1, -1]) t.cyl('B', 0.28, 0.28, 0.34, 10, s * D.cw * 0.82, D.cy + 0.15, z + 0.08, 0, 0, HPI);
  },
};

const SMALL = {
  // a drone with one big lens and a ring round it
  spot(b, war) {
    b.torus('B', 0.62, 0.06, 0, 0, 0, HPI, 0, 0, 14);
    b.cyl('K', 0.26, 0.3, 0.3, 10, 0, -0.1, 0.5, HPI); b.gball(war ? 'G' : 0xffd84a, 2.6, 0.2, 1, 0, -0.1, 0.68);
    b.cbox('B', 0.06, 0.5, 0.4, 0, 0.3, -0.5, 0.02, -0.4);
  },
  // jammer: war = two whip aerials and a dish on its back; market = a kettle's spout, handle and a puff of steam
  jam(b, war) {
    if (war) { for (const s of [1, -1]) { b.cyl('K', 0.02, 0.03, 0.9, 4, s * 0.34, 0.5, -0.1, 0, 0, s * -0.25); b.gball('G', 2.4, 0.06, 0, s * 0.45, 0.94, -0.1); } b.cone('B', 0.42, 0.22, 10, 0, 0.3, -0.3, Math.PI); b.cyl('L', 0.03, 0.03, 0.3, 4, 0, 0.4, -0.3); b.torus('B', 0.6, 0.05, 0, 0, 0, HPI, 0, 0, 14); }
    else { b.cyl('B', 0.07, 0.12, 0.5, 6, 0, 0.1, 0.6, 1.0); b.torus('K', 0.3, 0.05, 0, 0.42, 0, 0, 0, 0, 10); for (let i = 0; i < 3; i++) b.ball(0xffffff, 0.16 - i * 0.03, 0, 0.1 * i, 0.5 + i * 0.22, 0.86 + i * 0.05); b.torus('B', 0.6, 0.05, 0, -0.05, 0, HPI, 0, 0, 14); }
  },
  // decoy: a fan of flat panels round a small lamp (war: projector plates; market: playing cards)
  decoy(b, war) {
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5; b.box(war ? 'B' : [0xffffff, 0xff8ab8, 0xffffff, 0xffd84a, 0xffffff][i], 0.26, 0.4, 0.03, Math.sin(a) * 0.5, 0.42, -0.2 + Math.cos(a) * 0.1, 0, 0, -a); }
    b.gball(war ? 'G' : 0xffc8f4, 2.2, 0.14, 0, 0, -0.08, 0.56); b.cyl('K', 0.03, 0.03, 0.3, 4, 0, 0.2, -0.2);
  },
  // a turret with a big horn: the music comes out of it
  lull(b, war) {
    b.cone('B', 0.5, 0.9, 10, 0, 0.5, 0.75, -HPI); b.cyl('L', 0.12, 0.12, 0.4, 8, 0, 0.5, 0.25, HPI);
    b.torus('L', 0.5, 0.04, 0, 0.5, 1.2, 0, 0, 0, 12);
    b.cyl('K', 0.03, 0.03, 0.5, 4, 0.5, 0.4, -0.1, 0, 0, HPI); b.ball(war ? 'G' : 0xffd84a, 0.09, 0, 0.78, 0.4, -0.1);
  },
  // a small ball with a lit fuse on top
  mine(b, war) {
    b.cyl('K', 0.05, 0.05, 0.3, 5, 0, 1.45, 0); b.gball(war ? 'G' : 0xffd84a, 3, 0.14, 0, 0, 1.65, 0);
    b.torus('B', 0.74, 0.06, 0, 0.72, 0, HPI, 0, 0, 12);
  },
  // open jaws / tart ring lying low to catch a foot
  snare(b, war) {
    b.torus('B', 0.92, 0.09, 0, 0.38, 0, HPI, 0, 0, 12);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.cone('L', 0.09, 0.28, 4, Math.sin(a) * 0.88, 0.54, Math.cos(a) * 0.88, 0, 0, 0); }
    b.gball(war ? 0xe050ff : 0xf09020, 2.6, 0.18, 0, 0, 0.95, 0);
  },
};

// Add the kind's bold piece. Called once from Enemy's constructor, before the frame's first update.
export function dressArch(e, war) {
  const kind = e.def.arch;
  if (e.mech) {
    if (e.mech._archDressed) return;
    const fn = FRAME[kind]; if (!fn) return;
    e.mech._archDressed = true;
    const m = e.mech, D = dims(m), h = new Builder(m.pal), t = new Builder(m.pal);
    fn(D, h, t, war);
    if (h.solid.length || h.glow.length) D.hg.add(h.build(m.mat));
    if (t.solid.length || t.glow.length) D.tg.add(t.build(m.mat));
  } else {
    const fn = SMALL[kind]; if (!fn) return;
    const b = new Builder(e.pal); fn(b, war);
    const mesh = b.build(e.mat);
    (kind === 'lull' && e.model && e.model.head ? e.model.head : e.root).add(mesh);
  }
}
