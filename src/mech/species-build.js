// Generic builders driven by species-data.js: one head, body, arm, leg, weapon and back-unit builder each,
// shaped by a compact spec. Also the evolution-tier decorations added to grown heads and bodies.
import * as THREE from 'three';
import { SPEC, ARMS, LEGS, WEAPONS, BACKS } from './species-data.js';
import { skirtPlates } from './warsurf.js';
import { NEW_LEGS } from './legs-new.js';
import { mouth, nb, hz, skull, snout, ear, eye, neck, waist, belly, forelimb, walkerLeg, tail, drips, seeds, bolts, LIMB, nails, put, pr } from './animal.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const fc = (c, hk = 'P') => (hz() ? hk : c); // food colour in the market, plate in the war layer
// The most colourful of a species' three food colours, used as its unit marking; dimmed for the war layer.
function speciesTint(S, war) {
  let best = 0xffffff, sat = -1;
  for (const c of S.c.c) { const r = (c >> 16) & 255, g = (c >> 8) & 255, bl = c & 255, s = Math.max(r, g, bl) - Math.min(r, g, bl); if (s > sat) { sat = s; best = c; } }
  if (!war) return best;
  const k = 0.62; return (Math.round(((best >> 16) & 255) * k) << 16) | (Math.round(((best >> 8) & 255) * k) << 8) | Math.round((best & 255) * k);
}
const PINK = 0xf7b0b8, CREAM = 0xfffbe8;

// ---------------------------------------------------------------------------------------------
function genHat(b, hat, y, z) {
  const [k, c1, c2, c3] = hat || ['none'];
  if (k === 'none') return;
  if (hz()) { b.rbox('PD', 0.44, 0.08, 0.44, 0, y + 0.02, z, 0.03); b.gbox('G', 2, 0.3, 0.04, 0.05, 0, y + 0.07, z + 0.2); b.cyl('L', 0.02, 0.02, 0.44, 5, 0.16, y + 0.26, z - 0.12); return; }
  b.flex(0.1);
  switch (k) {
    case 'stack': for (let i = 0; i < 3; i++) b.cyl(i % 2 ? c2 : c1, 0.3 - i * 0.02, 0.32 - i * 0.02, 0.08, 12, 0, y + 0.02 + i * 0.09, z); b.rbox(c3, 0.14, 0.05, 0.14, 0, y + 0.3, z, 0.02, 0, 0.5, 0); break;
    case 'scoop': b.ball(c1, 0.26, 1, 0, y + 0.1, z, 1, 0.8, 1); b.ball(c2, 0.18, 1, 0.04, y + 0.32, z, 1, 0.8, 1); if (c3) b.ball(c3, 0.07, 0, 0.04, y + 0.48, z); break;
    case 'slab': b.rbox(c1, 0.5, 0.12, 0.44, 0, y + 0.04, z, 0.04); b.rbox(c2, 0.2, 0.05, 0.2, 0.06, y + 0.12, z, 0.02, 0, 0.4, 0); break;
    case 'ring': b.torus(c1, 0.2, 0.09, 0, y + 0.06, z); b.torus(c2, 0.2, 0.06, 0, y + 0.1, z); break;
    case 'chip': b.cyl(c1, 0.3, 0.3, 0.05, 3, 0, y + 0.2, z, H, 0.25, 0.12); b.cyl(c2, 0.2, 0.2, 0.05, 3, 0.16, y + 0.14, z + 0.1, H, -0.5, -0.3); if (c3) for (let i = 0; i < 4; i++) b.box(c3, 0.03, 0.03, 0.03, (pr(i) - 0.5) * 0.3, y + 0.16 + pr(i + 2) * 0.14, z + 0.04); break;
    case 'bowl': b.cyl(c1, 0.3, 0.2, 0.16, 10, 0, y + 0.06, z); b.cyl(c2, 0.27, 0.27, 0.03, 10, 0, y + 0.14, z); if (c3) for (let i = 0; i < 3; i++) b.ball(c3, 0.06, 0, Math.cos(i * 2.1) * 0.14, y + 0.17, z + Math.sin(i * 2.1) * 0.14); break;
    case 'leaf': for (let i = 0; i < 3; i++) b.ball(i % 2 ? c2 : c1, 0.16, 0, Math.cos(i * 2.1) * 0.12, y + 0.05, z + Math.sin(i * 2.1) * 0.12, 1.5, 0.3, 0.9); b.cyl(c2, 0.02, 0.02, 0.2, 4, 0, y + 0.14, z); break;
    case 'wrap': b.torus(c1, 0.3, 0.07, 0, y - 0.06, z, H, 0, 0.2, 12); b.ball(c2, 0.1, 0, 0.26, y + 0.0, z); break;
    case 'jar': b.cyl(c1, 0.18, 0.18, 0.26, 10, 0, y + 0.12, z); b.cyl(c2, 0.2, 0.2, 0.06, 10, 0, y + 0.28, z); break;
    case 'pop': for (let i = 0; i < 7; i++) b.ball(i % 2 ? c2 : c1, 0.1, 0, (pr(i) - 0.5) * 0.36, y + 0.04 + pr(i + 3) * 0.14, z + (pr(i + 6) - 0.5) * 0.36); break;
    case 'slices': for (let i = 0; i < 3; i++) { b.cyl(c2, 0.16, 0.16, 0.04, 10, (i - 1) * 0.2, y + 0.03 + i * 0.02, z, 0, 0, 0.2); b.cyl(c1, 0.12, 0.12, 0.045, 10, (i - 1) * 0.2, y + 0.03 + i * 0.02, z, 0, 0, 0.2); } break;
    case 'roll': b.ball(c1, 0.24, 1, 0, y + 0.06, z, 1.4, 0.6, 0.8); b.ball(c2, 0.12, 0, 0.3, y + 0.04, z, 1, 0.8, 0.8); b.ball(c2, 0.12, 0, -0.3, y + 0.04, z, 1, 0.8, 0.8); break;
  }
  b.flex(0);
}

// What makes each generated species its own shape: one or two pieces only that animal has.
const SCULPT = {
  prawn: (b, c) => { for (let i = 0; i < 4; i++) b.torus(c.skD, c.w * (0.44 - i * 0.05), 0.045, 0, c.cy + 0.02, c.cz - 0.12 - i * 0.17, 0, 0, 0, 8); b.cone(c.skD, 0.06, 0.6, 4, 0, c.cy + c.hh * 0.32, c.zf + 0.32, H - 0.2); b.flex(0.3, true); for (let i = -2; i <= 2; i++) b.cone(c.sk, 0.11, 0.42, 3, i * 0.14, c.cy - 0.04, c.cz - 0.84, -H, 0, i * 0.3); b.flex(0); },
  hamster: (b, c) => { b.sym((s) => b.ball(c.skL, 0.32, 1, s * c.w * 0.44, c.cy - c.hh * 0.22, c.zf - 0.32, 1, 0.9, 0.9)); b.sym((s) => b.box('nail', 0.05, 0.1, 0.04, s * 0.03, c.cy - c.hh * 0.4, c.zf + 0.14));
    // war layer: the generic crown plate says nothing about chips, so three triangular armour shards stand along the crown
    if (hz()) for (const i of [-1, 0, 1]) b.cone('PD', 0.2, 0.36 - Math.abs(i) * 0.06, 3, i * c.w * 0.22, c.cy + c.hh * 0.56, c.zf - 0.46 - Math.abs(i) * 0.06, 0, i * 0.5, i * -0.2); },
  goose: (b, c) => { b.ball(c.sk, 0.17, 0, 0, c.cy + c.hh * 0.52, c.zf - 0.22); b.flex(0.3, true); for (let i = 0; i < 3; i++) b.cone(c.skL, 0.07, 0.32, 3, (i - 1) * 0.1, c.cy + c.hh * 0.3, c.cz - c.len * 0.52, -1.2, 0, (i - 1) * 0.3); b.flex(0); },
  cobra: (b, c) => { for (let i = 0; i < 5; i++) b.box(c.skD, 0.32 - i * 0.03, 0.04, 0.05, 0, c.cy - 0.3 + i * 0.16, c.cz - 0.38, 0.3); b.sym((s) => b.ball(fc(0xfff0a0, 'G'), 0.08, 0, s * 0.3, c.cy + 0.12, c.cz - 0.2)); },
  koala: (b, c) => { b.sym((s) => { b.flex(0.3, true); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.cone(c.skL, 0.08, 0.26, 3, s * (c.w * 0.42 + Math.cos(a) * 0.2), c.cy + c.hh * 0.44 + Math.sin(a) * 0.2, c.cz - 0.06, 0, 0, s * (a - H)); } b.flex(0); }); b.ball('eye', 0.14, 0, 0, c.cy - c.hh * 0.06, c.zf + 0.08, 1, 1.3, 0.7); },
  gecko: (b, c) => { for (let i = 0; i < 6; i++) b.cone(c.skD, 0.05, 0.18, 3, 0, c.cy + c.hh * 0.52, c.cz + 0.3 - i * 0.14); b.sym((s) => { b.ball(c.skL, 0.11, 0, s * c.w * 0.5, c.cy - c.hh * 0.24, c.zf - 0.1, 1, 0.5, 1); b.ball(c.skL, 0.09, 0, s * c.w * 0.46, c.cy - c.hh * 0.26, c.zf - 0.34, 1, 0.5, 1); }); },
  penguin: (b, c) => { b.flex(0.3, true); for (let i = 0; i < 3; i++) b.cone(fc(0xffd84a, 'L'), 0.055, 0.34, 3, (i - 1) * 0.09, c.cy + c.hh * 0.56, c.cz + 0.12 - i * 0.06, -0.5, 0, (i - 1) * 0.3); b.flex(0); b.sym((s) => b.ball(c.skL, 0.2, 0, s * c.w * 0.4, c.cy - c.hh * 0.04, c.zf - 0.3, 0.5, 1.2, 1)); },
  python: (b, c) => { b.torus(c.sk, c.w * 0.56, 0.17, 0, c.cy - 0.22, c.cz - 0.5, H * 0.86, 0, 0, 12); b.torus(c.skD, c.w * 0.44, 0.13, 0, c.cy - 0.02, c.cz - 0.62, H * 0.86, 0, 0, 10); for (let i = 0; i < 4; i++) b.rbox(c.skD, 0.14, 0.04, 0.14, 0, c.cy + c.hh * 0.47, c.cz + 0.26 - i * 0.2, 0.02, 0, 0.78, 0); },
  crab: (b, c) => { b.sym((s) => { for (let i = 0; i < 3; i++) b.cone(c.skD, 0.08, 0.3, 4, s * (c.w * 0.5 + 0.08), c.cy + 0.04, c.cz + 0.2 - i * 0.2, 0, 0, s * -H); b.ball(c.sk, 0.16, 0, s * c.w * 0.4, c.cy - c.hh * 0.5, c.zf + 0.1, 1, 0.8, 1.3); b.cone('nail', 0.06, 0.2, 4, s * c.w * 0.4, c.cy - c.hh * 0.5, c.zf + 0.32, H); }); },
  porcupine: (b, c) => { b.flex(0.3, true); for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.2; b.cone(i % 2 ? c.skD : fc(CREAM, 'L'), 0.045, 0.7 - r * 0.12, 4, Math.sin(a) * c.w * 0.44, c.cy + Math.cos(a) * c.hh * 0.44, c.cz - c.len * 0.3 - r * 0.14, -1.3, 0, -a * 0.6); } b.flex(0); },
  yeti: (b, c) => { b.rbox(c.skD, c.w * 0.9, 0.12, 0.2, 0, c.cy + c.hh * 0.26, c.zf - 0.12, 0.04); b.flex(0.3, true); for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; b.cone(c.skL, 0.1, 0.4, 3, Math.cos(a) * c.w * 0.5, c.cy - c.hh * 0.4 - Math.sin(a) * 0.06, c.cz + Math.sin(a) * 0.3, Math.PI, 0, Math.cos(a) * 0.3); } b.flex(0); },
  dodo: (b, c) => { b.flex(0.4, true); for (let i = 0; i < 4; i++) b.lathe(c.skL, [[0.05, 0], [0.09, 0.2], [0.03, 0.4], [0, 0.42]], 5, (i - 1.5) * 0.08, c.cy + c.hh * 0.46, c.cz - 0.1 - i * 0.04, -0.6 - i * 0.2, 0, (i - 1.5) * 0.2); b.flex(0); b.ball(c.skL, 0.2, 0, 0, c.cy - c.hh * 0.1, c.zf - 0.06, 1.2, 0.8, 0.6); },
  hare: (b, c) => { b.sym((s) => { b.box('nail', 0.07, 0.14, 0.04, s * 0.04, c.cy - c.hh * 0.42, c.zf + 0.2); b.ball(c.skL, 0.16, 0, s * c.w * 0.36, c.cy - c.hh * 0.24, c.zf - 0.08, 1, 0.8, 0.8); }); b.ball(fc(0xff8ab0, 'R'), 0.06, 0, 0, c.cy - c.hh * 0.16, c.zf + 0.24); },
  mantis: (b, c) => { b.cone(c.sk, c.w * 0.3, 0.44, 4, 0, c.cy - c.hh * 0.56, c.zf - 0.1, Math.PI); for (let i = 0; i < 3; i++) b.ball(c.skD, 0.11 - i * 0.015, 0, 0, c.cy - 0.3 - i * 0.16, c.cz - 0.34 - i * 0.06); b.sym((s) => b.ball('eye', 0.1, 0, s * c.w * 0.4, c.cy + c.hh * 0.3, c.cz + c.len * 0.3)); },
  caterpillar: (b, c) => { for (let i = 0; i < 3; i++) { b.flex(0.1 + i * 0.1); b.ball(i % 2 ? c.sk : c.skD, c.w * (0.4 - i * 0.07), 1, 0, c.cy - 0.06 - i * 0.03, c.cz - 0.5 - i * 0.42); b.sym((s) => b.cone(c.skD, 0.04, 0.16, 3, s * c.w * (0.36 - i * 0.06), c.cy - 0.34, c.cz - 0.5 - i * 0.42, Math.PI)); } b.flex(0); b.sym((s) => b.ball(fc(0xffd84a, 'G'), 0.06, 0, s * c.w * 0.26, c.cy + c.hh * 0.98, c.zf + 0.26)); },
  chameleon: (b, c) => { b.torus(c.sk, 0.22, 0.07, c.w * 0.5 + 0.1, c.cy - 0.2, c.cz - 0.4, 0, H, 0, 10); b.torus(c.skD, 0.1, 0.05, c.w * 0.5 + 0.1, c.cy - 0.2, c.cz - 0.4, 0, H, 0, 8); b.sym((s) => b.cone(c.skD, 0.14, 0.2, 6, s * c.w * 0.4, c.cy + c.hh * 0.2, c.cz + c.len * 0.2, 0, 0, s * -H)); },
  walrus: (b, c) => { b.sym((s) => { b.ball(c.skL, 0.2, 1, s * 0.16, c.cy - c.hh * 0.3, c.zf + 0.14, 1.1, 0.9, 0.9); for (let i = 0; i < 5; i++) b.box('SD', 0.025, 0.025, 0.025, s * (0.08 + (i % 3) * 0.07), c.cy - c.hh * (0.24 + (i % 2) * 0.1), c.zf + 0.31); }); b.rbox(c.skD, c.w * 0.8, 0.1, 0.3, 0, c.cy + c.hh * 0.4, c.cz - 0.2, 0.04); },
  armadillo: (b, c) => { for (let i = 0; i < 4; i++) b.torus(i % 2 ? c.sk : c.skD, c.w * 0.5, 0.09, 0, c.cy - 0.04, c.cz - 0.3 - i * 0.17, 0, 0, 0, 10); b.ball(c.skD, c.w * 0.46, 1, 0, c.cy - 0.04, c.cz - 0.96, 1, 1, 0.5); },
  lynx: (b, c) => { b.sym((s) => { b.flex(0.3, true); for (let i = 0; i < 3; i++) b.cone(c.skL, 0.09, 0.4, 3, s * (c.w * 0.46 + i * 0.03), c.cy - c.hh * (0.14 + i * 0.12), c.cz + 0.16 - i * 0.08, 0, 0, s * (-H - 0.5 - i * 0.2)); b.flex(0); }); b.rbox(c.skD, 0.1, 0.06, 0.3, 0, c.cy + c.hh * 0.48, c.cz + 0.1, 0.02); },
  otter: (b, c) => { b.sym((s) => { b.ball(c.skL, 0.15, 0, s * 0.13, c.cy - c.hh * 0.26, c.zf + 0.12, 1, 0.8, 0.8); b.cone(c.skD, 0.1, 0.5, 4, s * c.w * 0.3, c.cy - 0.1, c.cz - 0.74, -H, 0, s * 0.2); }); b.ball('eye', 0.08, 0, 0, c.cy - c.hh * 0.12, c.zf + 0.22); },
  sheep: (b, c) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.ball(fc(CREAM, 'PL'), 0.17, 0, Math.cos(a) * c.w * 0.46, c.cy + Math.sin(a) * c.hh * 0.42, c.cz - 0.08); } },
  kraken: (b, c) => { b.sym((s) => { b.flex(0.2); b.ball(c.sk, 0.34, 0, s * c.w * 0.5, c.cy + c.hh * 0.3, c.cz - 0.1, 0.9, 1.1, 0.24); b.flex(0); for (let i = 0; i < 3; i++) b.ball(c.skL, 0.07, 0, s * c.w * 0.3, c.cy + c.hh * (0.3 - i * 0.18), c.zf - 0.3, 1, 1, 0.4); }); b.cone(c.sk, c.w * 0.3, 0.5, 6, 0, c.cy + c.hh * 0.6, c.cz - 0.06); },
  fox: (b, c) => { b.flex(0.4, true); b.lathe(c.sk, [[0.06, 0], [0.22, 0.3], [0.26, 0.6], [0.14, 0.9], [0, 1.0]], 7, c.w * 0.3, c.cy - 0.2, c.cz - 0.5, -H - 0.4, 0.3, 0); b.lathe(fc(CREAM, 'L'), [[0.2, 0.7], [0.14, 0.9], [0, 1.0]], 7, c.w * 0.3, c.cy - 0.2, c.cz - 0.5, -H - 0.4, 0.3, 0); b.flex(0); b.sym((s) => b.cone(c.skL, 0.08, 0.26, 3, s * c.w * 0.44, c.cy - c.hh * 0.14, c.cz + 0.14, 0, 0, s * (-H - 0.6))); },
  mammoth: (b, c) => { b.ball(c.sk, c.w * 0.34, 1, 0, c.cy + c.hh * 0.5, c.cz - 0.1, 1, 0.8, 1); b.flex(0.3, true); for (let i = 0; i < 7; i++) b.cone(c.skD, 0.09, 0.36, 3, (i - 3) * c.w * 0.13, c.cy + c.hh * 0.3, c.zf - 0.16, Math.PI - 0.4, 0, (i - 3) * 0.08); b.flex(0); },
  golem: (b, c) => { for (let i = 0; i < 3; i++) b.ball(fc([0xff5a7a, 0x6fd0ff, 0x8dff6a][i], 'G'), 0.1, 0, (i - 1) * c.w * 0.26, c.cy + c.hh * 0.52, c.cz + 0.06, 1, 0.8, 1); b.sym((s) => { b.rbox(c.sk, 0.2, 0.3, 0.2, s * (c.w * 0.5 + 0.08), c.cy, c.cz, 0.06); b.box(fc(CREAM, 'L'), 0.04, 0.2, 0.04, s * (c.w * 0.5 + 0.19), c.cy, c.cz); }); },
  oyster: (b, c) => { b.flex(0.4, true); for (let i = 0; i < 3; i++) b.box(fc(0x4f9a3a, 'PD'), 0.08, 0.5 - i * 0.1, 0.03, c.w * 0.3 + i * 0.07, c.cy + 0.5, c.cz - 0.4, 0, 0, -0.2 - i * 0.2); b.flex(0); for (let i = 0; i < 5; i++) b.ball(c.skD, 0.07, 0, (pr(i) - 0.5) * c.w * 0.8, c.cy - 0.2, c.cz + (pr(i + 3) - 0.5) * c.len * 0.7, 1, 0.6, 1); },
  goat: (b, c) => { b.sym((s) => { b.lathe('nail', [[0.07, 0], [0.06, 0.3], [0.03, 0.6], [0, 0.64]], 5, s * c.w * 0.26, c.cy + c.hh * 0.44, c.cz - 0.04, -1.0, 0, s * -0.3); for (let i = 0; i < 3; i++) b.torus('SD', 0.06 - i * 0.008, 0.012, s * (c.w * 0.26 + i * 0.03), c.cy + c.hh * 0.5 + i * 0.06, c.cz - 0.12 - i * 0.12, -1.0 + H, 0, 0, 6); }); },
  viper: (b, c) => { b.torus(c.sk, c.w * 0.6, 0.14, 0, c.cy - 0.2, c.cz - 0.5, H * 0.86, 0, 0, 12); b.sym((s) => { b.rbox(c.skD, 0.2, 0.06, 0.34, s * c.w * 0.26, c.cy + c.hh * 0.42, c.zf - 0.3, 0.02, 0, s * 0.3, s * -0.2); b.ball(c.skL, 0.14, 0, s * c.w * 0.4, c.cy - c.hh * 0.1, c.cz + 0.04, 0.8, 1, 1.4); }); },
};

for (const k of ['yeti', 'dodo', 'lynx', 'otter', 'walrus']) delete SCULPT[k]; // these five have their own skulls below
// Whole skull shapes for species the common egg skull does not suit.
const SKULLS = {
  // a tall shaggy cone under a heavy brow
  yeti: (b, c) => {
    b.lathe(c.sk, [[0, 0], [c.w * 0.56, 0.04], [c.w * 0.6, c.hh * 0.35], [c.w * 0.46, c.hh * 0.8], [c.w * 0.22, c.hh * 1.12], [0, c.hh * 1.2]], 12, 0, c.cy - c.hh * 0.5, c.cz, 0, 0, 0, 1, c.len / c.w);
    b.flex(0.25, true);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + r * 0.3; if (Math.sin(a) > 0.5 && r < 2) continue; b.cone(r % 2 ? c.skL : c.sk, 0.11, 0.36, 3, Math.cos(a) * c.w * (0.58 - r * 0.09), c.cy - c.hh * 0.3 + r * c.hh * 0.36, c.cz + Math.sin(a) * c.len * (0.58 - r * 0.09), Math.PI, 0, 0); }
    b.flex(0);
    b.rbox(c.skD, c.w * 0.8, 0.14, 0.22, 0, c.cy + c.hh * 0.32, c.zf - 0.14, 0.05);
    b.sym((s) => b.ball(c.skL, 0.16, 0, s * c.w * 0.3, c.cy - c.hh * 0.3, c.zf - 0.06, 1, 0.8, 0.8));
  },
  // a pear: small crown, heavy bare face, a great bulb of a beak root and a tuft of tail plumes
  dodo: (b, c) => {
    b.ball(c.sk, 0.5, 2, 0, c.cy - c.hh * 0.12, c.cz, c.w * 1.05, c.hh * 0.8, c.len * 0.95);
    b.ball(c.sk, 0.5, 2, 0, c.cy + c.hh * 0.3, c.cz + 0.02, c.w * 0.72, c.hh * 0.7, c.len * 0.78);
    b.ball(c.skL, 0.5, 1, 0, c.cy + 0.06, c.zf - 0.24, c.w * 0.9, c.hh * 0.8, 0.36);
    b.ball(fc(0xe8c060, 'L'), 0.25, 1, 0, c.cy - c.hh * 0.1, c.zf + 0.04, 1, 0.9, 1.1);
    b.flex(0.4, true); for (let i = 0; i < 5; i++) b.lathe(c.skL, [[0.05, 0], [0.1, 0.2], [0.04, 0.42], [0, 0.45]], 5, (i - 2) * 0.09, c.cy + c.hh * 0.5, c.cz - 0.16 - Math.abs(i - 2) * 0.03, -0.7, 0, (i - 2) * 0.24); b.flex(0);
  },
  // a wide flat wedge with long cheek ruffs sweeping down and out
  lynx: (b, c) => {
    b.ball(c.sk, 0.5, 2, 0, c.cy + c.hh * 0.06, c.cz, c.w * 0.94, c.hh * 0.86, c.len);
    b.rbox(c.sk, c.w * 0.5, 0.1, c.len * 0.6, 0, c.cy + c.hh * 0.46, c.cz, 0.04); b.rbox(c.skD, 0.1, 0.06, 0.34, 0, c.cy + c.hh * 0.52, c.cz + 0.1, 0.02);
    b.sym((s) => { b.cone(c.skL, c.w * 0.3, c.hh * 0.84, 4, s * c.w * 0.46, c.cy - c.hh * 0.3, c.cz + 0.1, Math.PI, 0, s * 0.6); b.flex(0.3, true); b.cone(c.skD, 0.07, 0.32, 3, s * c.w * 0.66, c.cy - c.hh * 0.66, c.cz + 0.1, Math.PI, 0, s * 0.6); b.cone(c.skL, 0.07, 0.3, 3, s * c.w * 0.56, c.cy - c.hh * 0.72, c.cz + 0.16, Math.PI, 0, s * 0.4); b.flex(0); });
  },
  // long, low and sleek: a flat crown, a thick neck running straight back, broad whisker pads and two tail flukes
  otter: (b, c) => {
    b.ball(c.sk, 0.5, 2, 0, c.cy - 0.04, c.cz - 0.06, c.w * 0.92, c.hh * 0.74, c.len * 1.3);
    b.ball(c.skD, 0.5, 1, 0, c.cy + c.hh * 0.26, c.cz - 0.1, c.w * 0.7, c.hh * 0.2, c.len * 0.9);
    b.ball(c.sk, 0.5, 1, 0, c.cy - 0.14, c.cz - c.len * 0.62, c.w * 0.8, c.hh * 0.7, 0.6);
    b.sym((s) => { b.ball(c.skL, 0.17, 0, s * 0.13, c.cy - c.hh * 0.24, c.zf + 0.1, 1, 0.8, 0.8); b.flex(0.3, true); b.cone(c.skD, 0.1, 0.5, 4, s * c.w * 0.3, c.cy - 0.1, c.cz - c.len * 0.9, -H, 0, s * 0.3); b.flex(0); });
    b.ball('eye', 0.08, 0, 0, c.cy - c.hh * 0.1, c.zf + 0.2);
  },
  // small crown over enormous jowls and neck rolls
  walrus: (b, c) => {
    b.ball(c.sk, 0.5, 2, 0, c.cy + c.hh * 0.2, c.cz - 0.04, c.w * 0.9, c.hh * 0.7, c.len);
    b.ball(c.sk, 0.5, 2, 0, c.cy - c.hh * 0.22, c.cz, c.w * 1.14, c.hh * 0.7, c.len);
    for (let i = 0; i < 2; i++) b.torus(c.skD, c.w * (0.5 - i * 0.04), 0.1, 0, c.cy - c.hh * 0.5 - i * 0.1, c.cz - 0.2 - i * 0.1);
    b.rbox(c.skD, c.w * 0.7, 0.1, 0.24, 0, c.cy + c.hh * 0.36, c.zf - 0.16, 0.04);
    b.sym((s) => { b.ball(c.skL, 0.24, 1, s * 0.18, c.cy - c.hh * 0.3, c.zf + 0.14, 1.1, 0.9, 0.9); for (let i = 0; i < 6; i++) b.box('SD', 0.025, 0.025, 0.025, s * (0.08 + (i % 3) * 0.08), c.cy - c.hh * (0.24 + (i % 2) * 0.1), c.zf + 0.35); });
  },
};

function genHead(S, pal, mat) {
  const h = S.h, b = nb(pal), X = h.x || [], has = (k) => X.includes(k);
  const [w, hh, len] = h.sk;
  const sk = h.skin !== undefined ? fc(h.skin, 'P') : 'S', skD = h.skin !== undefined ? fc(h.skin, 'PD') : 'SD', skL = h.skin !== undefined ? fc(CREAM, 'PL') : 'SL';
  let oy = 0, oz = 0;
  if (has('neckLong')) {
    for (let i = 0; i < 3; i++) { b.flex(0.04 + i * 0.06); b.lathe(i % 2 ? 'SD' : 'S', [[0.17, 0], [0.19, 0.18], [0.16, 0.36], [0, 0.37]], 8, 0, -0.04 + i * 0.34, 0.06 + i * 0.1, 0.26); }
    b.flex(0); oy = 0.92; oz = 0.3;
  } else neck(b, Math.min(0.3, w * 0.28), 0.4);
  b.at(0, oy, oz);
  const cy = 0.2 + hh * 0.5, cz = 0.42, zf = cz + len * 0.5;
  if (has('shell')) {
    b.lathe(sk, [[0, 0], [w * 0.5, 0.05], [w * 0.56, 0.2], [w * 0.5, 0.24], [0, 0.2]], 12, 0, cy - 0.26, cz, 0, 0, 0, 1, len / w);
    b.flex(0.08); b.lathe(sk, [[0, 0], [w * 0.5, 0.05], [w * 0.56, 0.2], [w * 0.5, 0.24], [0, 0.2]], 12, 0, cy + 0.42, cz - 0.1, Math.PI - 0.34, 0, 0, 1, len / w); b.flex(0);
    for (let i = 0; i < 5; i++) b.box(skD, 0.04, 0.03, len * 0.8, (i - 2) * w * 0.18, cy + 0.36, cz - 0.04, -0.34);
    b.ball(skL, 0.3, 1, 0, cy + 0.02, cz, 1.2, 0.5, 1);
  } else if (has('boxhead')) { b.rbox(sk, w, hh, len, 0, cy, cz, 0.08); b.rbox(skD, w * 1.04, 0.08, len * 1.04, 0, cy - hh * 0.5, cz, 0.03); }
  else if (SKULLS[S.s]) SKULLS[S.s](b, { w, hh, len, cy, cz, zf, sk, skD, skL });
  else skull(b, sk, w, hh, len, 0, cy, cz);
  if (has('bib')) b.lathe('SL', [[0, 0], [w * 0.3, 0.02], [w * 0.36, 0.08], [0, 0.1]], 10, 0, cy - 0.04, zf - 0.16, H, 0, 0, 1, 1.2);
  if (h.sn) {
    const [r0, r1, l, fl] = h.sn;
    snout(b, skL === 'SL' && !has('cheek') ? 'SL' : skL, r0, r1, l, 0, cy - hh * 0.14, zf - 0.14, fl);
    b.rbox(skD, r1 * 1.1, r1 * 0.7, 0.06, 0, cy - hh * 0.1, zf - 0.14 + l, 0.02); mouth(b, 0, cy - hh * 0.34 + oy, zf - 0.06 + l * 0.5 + oz, r0 * 1.2);
  }
  if (h.beak) {
    const [r, l, c] = h.beak;
    b.cone(fc(c, 'L'), r, l, 5, 0, cy - hh * 0.08, zf - 0.04 + l * 0.5, H); b.cone(fc(c, 'PD'), r * 0.8, l * 0.6, 5, 0, cy - hh * 0.2, zf - 0.06 + l * 0.3, H + 0.2);
    if (has('hook')) b.cone(fc(c, 'L'), r * 0.6, l * 0.4, 5, 0, cy - hh * 0.24, zf + l * 0.82, Math.PI - 0.3);
  }
  // eyes
  let ex = w * 0.27, ey = cy + hh * 0.14, ez = zf - 0.1, es = 1;
  if (has('stalk')) { b.sym((s) => { b.cyl(skD, 0.035, 0.045, 0.36, 5, s * ex, cy + hh * 0.5 + 0.1, cz + 0.2, 0.2); b.flex(0.3); b.ball(sk, 0.12, 1, s * ex, cy + hh * 0.5 + 0.3, cz + 0.26); b.flex(0); }); ey = cy + hh * 0.5 + 0.3; ez = cz + 0.37; es = 0.85; }
  else if (has('bulge')) { ex = w * 0.36; b.sym((s) => b.ball(sk, 0.22, 1, s * ex, cy + hh * 0.2, cz + len * 0.16)); ey = cy + hh * 0.22; ez = cz + len * 0.16 + 0.2; es = 1.25; }
  else if (has('shell')) { ey = cy + 0.06; ez = zf - 0.06; es = 0.8; }
  eye(b, ex, ey + oy, ez + oz, es); eye(b, -ex, ey + oy, ez + oz, es);
  if (!h.sn && !h.beak && !has('shell') && !has('icing')) mouth(b, 0, cy - hh * 0.26 + oy, zf - len * 0.07 + 0.02 + oz, w * 0.3);
  else if (h.beak) mouth(b, 0, cy - hh * 0.38 + oy, zf - 0.03 + oz, h.beak[0] * 1.5);
  else if (has('shell')) mouth(b, 0, cy - 0.12 + oy, zf + oz, w * 0.3);
  else if (has('icing')) mouth(b, 0, cy - hh * 0.32 + oy, zf + 0.02 + oz, w * 0.24);
  // ears
  if (h.ears) {
    const [k, sz, tilt] = h.ears;
    b.sym((s) => {
      if (k === 'round') { b.flex(0.2); b.ball(sk, sz * 0.5, 1, s * w * 0.42, cy + hh * 0.44, cz - 0.06, 1, 1, 0.5); b.ball(fc(PINK, 'PD'), sz * 0.3, 0, s * w * 0.42, cy + hh * 0.44, cz + 0.02, 1, 1, 0.4); b.flex(0); }
      else {
        ear(b, sk, fc(PINK, 'PD'), s * w * 0.34, cy + hh * 0.36, cz - 0.1, sz, s * tilt, s);
        if (k === 'tuft') { b.flex(0.4, true); b.cone(skD, 0.04, 0.22, 4, s * w * 0.34 - Math.sin(s * tilt) * sz, cy + hh * 0.36 + Math.cos(tilt) * sz + 0.06, cz - 0.06); b.flex(0); }
      }
    });
  }
  // horns and tusks
  if (h.horns === 'tusk') b.sym((s) => b.cone('nail', 0.07, 0.56, 5, s * (h.sn ? h.sn[0] * 0.7 : w * 0.2), cy - hh * 0.46, zf + 0.04, Math.PI - 0.25, 0, s * 0.12));
  if (h.horns === 'spike') b.sym((s) => b.cone('nail', 0.07, 0.36, 5, s * w * 0.24, cy + hh * 0.58, cz - 0.04, -0.3, 0, s * -0.3));
  if (h.horns === 'curl') b.sym((s) => { b.torus(fc(0xe8dcc0, 'PL'), 0.2, 0.08, s * (w * 0.5 + 0.02), cy + hh * 0.2, cz - 0.1, 0, H, 0, 10); b.cone(fc(0xe8dcc0, 'PL'), 0.07, 0.2, 5, s * (w * 0.5 + 0.06), cy + hh * 0.02, cz + 0.12, H * 0.7); });
  // features
  if (has('ant')) b.sym((s) => b.cyl(skD, 0.018, 0.026, 0.8, 4, s * w * 0.16, cy + hh * 0.66, zf - 0.02, 0.8, 0, s * -0.3));
  if (has('mand')) b.sym((s) => b.cone('nail', 0.05, 0.22, 4, s * w * 0.16, cy - hh * 0.36, zf + 0.02, Math.PI - 0.5, 0, s * 0.5));
  if (has('fang')) b.sym((s) => b.cone('nail', 0.035, 0.18, 4, s * 0.09, cy - hh * 0.42, zf + (h.sn ? h.sn[2] * 0.6 : 0), Math.PI));
  if (has('tongue')) { b.flex(0.35); b.box(fc(0xd8442f, 'G'), 0.05, 0.03, 0.4, 0, cy - hh * 0.3, zf + (h.sn ? h.sn[2] : 0) + 0.12); b.sym((s) => b.box(fc(0xd8442f, 'G'), 0.03, 0.03, 0.12, s * 0.04, cy - hh * 0.3, zf + (h.sn ? h.sn[2] : 0) + 0.36, 0, s * 0.5, 0)); b.flex(0); }
  if (has('hood')) b.sym((s) => { b.flex(0.14); b.lathe(sk, [[0, 0], [0.36, 0.1], [0.5, 0.46], [0.4, 0.84], [0, 1.06]], 9, s * 0.26, cy - 0.5, cz - 0.3, 0.3, 0, s * -0.42, 1, 0.14); b.lathe(skL, [[0, 0], [0.24, 0.1], [0.34, 0.46], [0.26, 0.8], [0, 0.92]], 9, s * 0.26, cy - 0.44, cz - 0.23, 0.3, 0, s * -0.42, 1, 0.1); b.flex(0); });
  if (has('quill')) { b.flex(0.25, true); for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) b.cone(i % 2 ? skD : fc(CREAM, 'L'), 0.05, 0.44, 4, (i - 2) * w * 0.16, cy + hh * 0.34 - r * 0.14, cz - len * 0.2 - r * 0.12, -1.0 - r * 0.2, 0, (i - 2) * -0.16); b.flex(0); }
  if (has('ruff')) { b.flex(0.25, true); for (let i = 0; i < 8; i++) { const a = -0.4 + (i / 7) * (Math.PI + 0.8); b.cone(skL, 0.09, 0.34, 4, Math.cos(a) * w * 0.5, cy - hh * 0.1 - Math.sin(a) * hh * 0.34, cz + 0.02, 0, 0, a + H + (Math.cos(a) > 0 ? Math.PI : 0)); } b.flex(0); }
  if (has('whisk')) b.sym((s) => { b.flex(0.16); for (const yy of [-0.2, -0.26]) b.box('L', 0.3, 0.012, 0.012, s * (w * 0.3 + 0.1), cy + hh * yy, zf + (h.sn ? h.sn[2] * 0.5 : 0), 0, s * -0.3, 0); b.flex(0); });
  if (has('cheek')) b.sym((s) => { b.ball(skL, 0.24, 1, s * w * 0.36, cy - hh * 0.18, zf - 0.22, 1, 0.9, 0.9); if (!hz()) b.box('cheek', 0.1, 0.06, 0.04, s * w * 0.42, cy - hh * 0.1, zf - 0.02); });
  if (has('trunk')) { for (let i = 0; i < 5; i++) { b.flex(0.08 + i * 0.12); b.lathe(i % 2 ? skD : sk, [[0.17 - i * 0.022, 0], [0.18 - i * 0.022, 0.12], [0.15 - i * 0.022, 0.24], [0, 0.25]], 8, 0, cy - hh * 0.1 - i * 0.2, zf - 0.04 + i * 0.06, Math.PI - 0.3 + i * 0.1); } b.flex(0); }
  if (has('plates')) for (let i = 0; i < 4; i++) b.rbox(skD, w * (0.9 - i * 0.08), 0.08, 0.16, 0, cy + hh * 0.44 - i * 0.03, cz + 0.16 - i * 0.18, 0.03);
  if (has('crest')) { b.lathe(sk, [[0, 0], [0.2, 0.06], [0.14, 0.34], [0, 0.46]], 6, 0, cy + hh * 0.36, cz - len * 0.24, -0.5, 0, 0, 0.3, 1); for (let i = 0; i < 4; i++) b.cone(skD, 0.04, 0.12, 4, 0, cy + hh * 0.5, cz + 0.14 - i * 0.14); }
  if (has('wool')) for (let i = 0; i < 9; i++) b.ball(fc(CREAM, 'PL'), 0.15, 0, (pr(i) - 0.5) * w * 0.8, cy + hh * 0.38 + pr(i + 3) * 0.12, cz - 0.1 + (pr(i + 6) - 0.5) * len * 0.6);
  if (has('tent')) { b.flex(0.3, true); for (let i = 0; i < 5; i++) b.cone(i % 2 ? skL : sk, 0.09, 0.5, 5, (i - 2) * w * 0.18, cy - hh * 0.6, cz + 0.2 + Math.abs(i - 2) * -0.06, Math.PI - 0.2, 0, (i - 2) * 0.14); b.flex(0); }
  if (has('icing')) { b.box(fc(CREAM, 'G'), w * 0.4, 0.04, 0.03, 0, cy - hh * 0.22, zf - 0.02); b.sym((s) => { b.box(fc(CREAM, 'G'), 0.04, 0.08, 0.03, s * w * 0.22, cy - hh * 0.18, zf - 0.02); b.ball(fc(0xff5a7a, 'R'), 0.06, 0, s * w * 0.34, cy - hh * 0.04, zf - 0.08); }); for (let i = 0; i < 6; i++) b.box(fc(CREAM, 'L'), 0.08, 0.04, 0.03, (i - 2.5) * w * 0.16, cy + hh * 0.4, zf - 0.1, 0, 0, i % 2 ? 0.5 : -0.5); }
  if (has('beard')) { b.flex(0.35, true); b.cone(skL, 0.1, 0.4, 4, 0, cy - hh * 0.62, zf + 0.06, Math.PI); b.flex(0); }
  if (has('pearl')) b.gball(fc(CREAM, 'G'), 1.6, 0.14, 1, 0, cy + 0.1, cz + 0.06);
  if (SCULPT[S.s]) SCULPT[S.s](b, { w, hh, len, cy, cz, zf, sk, skD, skL });
  const hatB = h.hat && h.hat[0] !== 'none' ? nb(pal) : null; if (hatB) genHat(hatB, h.hat, 0, 0);
  const hatAt = [0, cy + hh * 0.5, cz - 0.04];
  // species marking: a blaze of its food colour on the brow (market) or a painted unit stripe (war)
  if (S.c && !has('shell') && h.skin === undefined) { const t = speciesTint(S, hz()); if (hz()) { b.box(t, w * 0.72, 0.07, 0.06, 0, cy + hh * 0.36, zf - 0.2); b.sym((s) => b.box(t, 0.05, hh * 0.4, 0.3, s * w * 0.46, cy, cz + 0.06)); } else b.ball(t, w * 0.19, 0, 0, cy + hh * 0.34, zf - 0.22, 1.2, 0.6, 0.5); }
  b.at();
  const grp = b.build(mat), dangly = [];
  if (hatB) { let hm = null; try { hm = hatB.build(mat); } catch (e) { hm = null; } if (hm) { hm.position.set(...hatAt); grp.add(hm); dangly.push({ node: hm, k: 60, d: 4.5, gain: 0.9, amp: 0.3, idle: 0.015 }); } }
  return { group: grp, dangly };
}

// ---------------------------------------------------------------------------------------------
function genTop(b, k, c2, c3, w, d, y) {
  b.flex(0.1);
  switch (k) {
    case 'drips': drips(b, c3, w * 0.9, d * 0.9, y - 0.04, 7, 3); b.rbox(0xffd84a, 0.3, 0.09, 0.26, 0.1, y + 0.04, 0, 0.03, 0, 0.3, 0); break;
    case 'seeds': seeds(b, w * 0.8, d * 0.8, y + 0.01, 14, 5); break;
    case 'slab': b.rbox(c3, w * 0.7, 0.14, d * 0.8, 0, y + 0.06, 0, 0.06); for (let i = -2; i <= 2; i++) b.box(CREAM, w * 0.72, 0.02, 0.04, 0, y + 0.135, i * d * 0.14, 0, 0.5, 0); break;
    case 'noodle': for (let i = 0; i < 4; i++) b.torus(c3, 0.18 + i * 0.07, 0.05, (i % 2 ? 0.1 : -0.08), y + 0.02 + i * 0.02, 0.04, H, 0, i * 0.3, 10); b.ball(CREAM, 0.16, 0, w * 0.22, y + 0.06, -d * 0.16, 1, 0.5, 1); b.ball(0xffb41e, 0.08, 0, w * 0.22, y + 0.12, -d * 0.16); b.box(0x1f2a24, 0.26, 0.3, 0.03, -w * 0.26, y + 0.14, -d * 0.2, 0.2, 0.3, 0); break;
    case 'leaf': for (let i = 0; i < 7; i++) b.ball(i % 2 ? c2 : 0x6fb04a, 0.2, 0, (pr(i) - 0.5) * w * 0.7, y + 0.04 + pr(i + 2) * 0.08, (pr(i + 5) - 0.5) * d * 0.7, 1.4, 0.35, 1); for (let i = 0; i < 4; i++) b.rbox(c3, 0.13, 0.13, 0.13, (pr(i + 9) - 0.5) * w * 0.6, y + 0.14, (pr(i + 12) - 0.5) * d * 0.6, 0.02, pr(i), pr(i + 1), 0); break;
    case 'egg': for (const [x, z] of [[-0.3, 0.1], [0.3, -0.1]]) { b.ball(c3, 0.26, 1, x, y + 0.02, z, 1, 0.24, 1); b.ball(0xffb41e, 0.11, 0, x, y + 0.08, z, 1, 0.7, 1); } for (let i = 0; i < 4; i++) b.box(0x6fb04a, 0.08, 0.02, 0.04, (pr(i) - 0.5) * w * 0.7, y + 0.03, (pr(i + 4) - 0.5) * d * 0.7, 0, pr(i) * 3, 0); break;
    // triangular tortilla chips standing in the basket (flat three-sided prisms), not sticks: the hamster's food is corn chips
    case 'chips': for (let i = 0; i < 8; i++) { const r = 0.24 + pr(i) * 0.1; b.cyl(i % 2 ? c3 : c2, r, r, 0.05, 3, (i - 3.5) * w * 0.1, y + 0.1 + r * 0.55, (pr(i + 3) - 0.5) * d * 0.5, H, (pr(i + 5) - 0.5) * 0.9, (i - 3.5) * -0.07 + (pr(i + 7) - 0.5) * 0.3); } for (let i = 0; i < 5; i++) b.box(0xd8442f, 0.03, 0.03, 0.03, (pr(i + 11) - 0.5) * w * 0.6, y + 0.03, (pr(i + 13) - 0.5) * d * 0.6); break;
    case 'straw': b.cyl(c2, 0.04, 0.04, 0.6, 6, 0.12, y + 0.3, 0, 0, 0, -0.2); b.ball(c3, 0.16, 0, -0.16, y + 0.06, 0.1, 1.5, 0.3, 1); break;
    case 'slices': for (let i = 0; i < 4; i++) { b.cyl(c2, 0.2, 0.2, 0.05, 10, (i - 1.5) * w * 0.2, y + 0.04 + (i % 2) * 0.03, (i % 2 ? 0.14 : -0.14), 0, 0, 0.2); b.cyl(c3, 0.15, 0.15, 0.055, 10, (i - 1.5) * w * 0.2, y + 0.04 + (i % 2) * 0.03, (i % 2 ? 0.14 : -0.14), 0, 0, 0.2); } break;
    case 'chunks': for (let i = 0; i < 12; i++) b.rbox(i % 3 === 0 ? c3 : i % 3 === 1 ? c2 : CREAM, 0.12, 0.1, 0.12, (pr(i) - 0.5) * w * 0.7, y + 0.03 + pr(i + 2) * 0.05, (pr(i + 5) - 0.5) * d * 0.7, 0.02, pr(i), pr(i + 1), 0); break;
    case 'pop': for (let i = 0; i < 14; i++) b.ball(i % 3 ? c2 : c3, 0.12, 0, (pr(i) - 0.5) * w * 0.7, y + 0.04 + pr(i + 2) * 0.22, (pr(i + 5) - 0.5) * d * 0.7); break;
    case 'scoop': b.ball(c2, 0.4, 1, 0, y + 0.1, 0, 1, 0.7, 1); b.ball(c3, 0.26, 1, 0.1, y + 0.4, 0, 1, 0.7, 1); b.ball(0xd8442f, 0.09, 0, 0.1, y + 0.6, 0); break;
    case 'pleat': for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.rbox(c3, 0.1, 0.12, 0.34, Math.cos(a) * 0.24, y - 0.06, Math.sin(a) * 0.24, 0.03, 0.5, -a + H, 0); } b.ball(c3, 0.12, 0, 0, y + 0.04, 0); break;
    case 'peaks': for (let i = 0; i < 9; i++) b.cone(i % 2 ? c3 : 0xfff0c0, 0.16, 0.34 + pr(i) * 0.14, 6, (pr(i) - 0.5) * w * 0.6, y + 0.1, (pr(i + 4) - 0.5) * d * 0.6); break;
    case 'twist': b.sym((s) => { b.cone(c2, 0.3, 0.4, 8, s * (w * 0.5 + 0.14), y - 0.45, 0, 0, 0, s * H); b.torus(c3, 0.16, 0.04, s * w * 0.5, y - 0.45, 0, 0, H, 0, 8); }); break;
    case 'fur': for (let i = 0; i < 14; i++) b.ball(i % 4 === 0 ? c3 : CREAM, 0.17, 0, (pr(i) - 0.5) * w * 0.8, y - 0.2 + pr(i + 2) * 0.3, (pr(i + 5) - 0.5) * d * 0.8); break;
    case 'slip': b.box(CREAM, 0.5, 0.02, 0.14, w * 0.3, y - 0.2, d * 0.3, 0, 0.3, 0.3); b.torus(c2, w * 0.3, 0.05, 0, y - 0.3, 0, 0.4, 0, 0, 10); break;
    case 'dust': for (let i = 0; i < 14; i++) b.box(CREAM, 0.05, 0.03, 0.05, (pr(i) - 0.5) * w * 0.7, y - 0.02, (pr(i + 5) - 0.5) * d * 0.7); b.ball(c3, 0.18, 0, 0, y + 0.04, 0, 1, 0.5, 1); break;
    case 'buttons': for (let i = 0; i < 3; i++) b.ball(i % 2 ? 0x6fd0ff : c3, 0.09, 0, 0, y - 0.3 - i * 0.26, d * 0.36); for (let i = 0; i < 7; i++) b.box(c2, 0.16, 0.05, 0.04, (i - 3) * w * 0.12, y - 0.06, d * 0.36, 0, 0, i % 2 ? 0.6 : -0.6); break;
    case 'pearl': b.gball(CREAM, 1.5, 0.22, 1, 0, y + 0.06, 0); b.ball(c2, 0.3, 1, 0, y - 0.04, 0, 1.4, 0.4, 1.2); break;
  }
  b.flex(0);
}

function genCore(S, pal, mat) {
  const c = S.c, b = nb(pal), [c1, c2, c3] = c.c, w = c.w, h = c.h, d = c.d, k = d / w;
  waist(b, 0.4); belly(b, Math.min(1.1, w * 0.68), Math.min(1.0, d * 0.78), 0.42);
  const y0 = 0.72, yc = y0 + h * 0.5; let top = y0 + h;
  switch (c.shape) {
    case 'drum': b.cyl(fc(c1), w * 0.5, w * 0.5, h, 14, 0, yc, 0); for (const yy of [0.2, 0.5, 0.8]) b.torus(fc(c2, 'PD'), w * 0.505, 0.035, 0, y0 + h * yy, 0); b.cyl(fc(c2, 'L'), w * 0.52, w * 0.52, 0.08, 14, 0, top, 0); break;
    case 'box': b.rbox(fc(c1), w, h, d, 0, yc, 0, 0.14); for (let i = -2; i <= 2; i++) { b.box(fc(c2, 'PD'), 0.05, h * 0.8, 0.05, i * w * 0.2, yc, d / 2 + 0.01); b.box(fc(c2, 'PD'), w * 0.86, 0.05, 0.05, 0, yc + i * h * 0.18, d / 2 + 0.01); } break;
    case 'bowl': b.lathe(fc(c1), [[w * 0.26, 0], [w * 0.44, h * 0.4], [w * 0.52, h], [w * 0.48, h], [0, h * 0.5]], 14, 0, y0, 0, 0, 0, 0, 1, k); b.lathe(fc(c2, 'PD'), [[0, 0], [w * 0.47, 0], [w * 0.47, 0.05], [0, 0.05]], 14, 0, top - 0.06, 0, 0, 0, 0, 1, k); b.lathe(fc(c1, 'L'), [[w * 0.2, 0], [w * 0.27, 0.06], [w * 0.2, 0.1]], 12, 0, y0 - 0.06, 0, 0, 0, 0, 1, k); break;
    case 'pan': b.lathe(fc(c1, 'PD'), [[0, 0], [w * 0.5, 0], [w * 0.54, h * 0.5], [w * 0.5, h * 0.5], [0, h * 0.3]], 14, 0, y0 + 0.3, 0, 0, 0, 0, 1, k); b.lathe(fc(c2, 'P'), [[0, 0], [w * 0.48, 0], [w * 0.48, 0.05], [0, 0.05]], 14, 0, y0 + 0.3 + h * 0.4, 0, 0, 0, 0, 1, k); b.box(fc(c1, 'K'), 0.14, 0.1, 0.8, w * 0.3, y0 + 0.3 + h * 0.4, -d * 0.5 - 0.3); top = y0 + 0.36 + h * 0.4; break;
    case 'bottle': b.lathe(fc(c1), [[w * 0.4, 0], [w * 0.46, h * 0.1], [w * 0.46, h * 0.62], [w * 0.2, h * 0.84], [w * 0.16, h], [0, h]], 12, 0, y0, 0, 0, 0, 0, 1, k); b.lathe(fc(c2, 'PD'), [[w * 0.47, h * 0.2], [w * 0.47, h * 0.5]], 12, 0, y0, 0, 0, 0, 0, 1, k); b.cyl(fc(c3, 'L'), w * 0.18, w * 0.18, 0.12, 10, 0, top + 0.04, 0); top += 0.1; break;
    case 'ball': b.ball(fc(c1), 0.5, 2, 0, yc, 0, w, h, d); b.lathe(fc(c2, 'PD'), [[w * 0.505, -0.04], [w * 0.505, 0.04]], 14, 0, yc, 0, 0, 0, 0, 1, k); top = y0 + h * 0.96; break;
    case 'stack': for (let i = 0; i < 4; i++) b.lathe(fc(i % 2 ? c2 : c1, i % 2 ? 'PD' : 'P'), [[0, 0], [w * 0.5, 0.02], [w * 0.52, h / 8], [w * 0.5, h / 4 - 0.02], [0, h / 4]], 14, 0, y0 + i * h / 4, 0, 0, 0, 0, 1, k); break;
    case 'roll': b.lathe(fc(c1), [[0, -w / 2], [h * 0.5, -w / 2 + 0.05], [h * 0.5, w / 2 - 0.05], [0, w / 2]], 14, 0, yc, 0, 0, 0, H, 1, d / h); b.lathe(fc(c2, 'PD'), [[h * 0.51, -w * 0.16], [h * 0.51, w * 0.16]], 14, 0, yc, 0, 0, 0, H, 1, d / h); break;
    case 'coil': for (let i = 0; i < 3; i++) b.torus(fc(i % 2 ? c2 : c1, i % 2 ? 'PD' : 'P'), w * 0.36 - i * 0.05, h * 0.2, 0, y0 + h * 0.2 + i * h * 0.3, 0); b.cyl(fc(c2, 'PD'), w * 0.2, w * 0.2, h * 0.8, 10, 0, yc, 0); break;
    case 'ring': b.torus(fc(c1), w * 0.32, h * 0.3, 0, yc, 0, 0, 0, 0, 14); b.torus(fc(c2, 'PD'), w * 0.32, h * 0.22, 0, yc, 0.1, 0, 0, 0, 14); b.cyl('K', w * 0.14, w * 0.14, 0.5, 8, 0, yc, 0, H); top = yc + w * 0.32 + h * 0.26; break;
    case 'slab': b.rbox(fc(c1), w, h, d * 0.7, 0, yc, 0, 0.1); b.sym((s) => b.box(fc(c2, 'L'), 0.05, h * 0.84, 0.04, s * w * 0.44, yc, d * 0.36)); for (const yy of [-0.44, 0.44]) b.box(fc(c2, 'L'), w * 0.88, 0.05, 0.04, 0, yc + h * yy, d * 0.36); break;
    case 'dome': b.cyl(fc(c2, 'PD'), w * 0.5, w * 0.46, 0.2, 14, 0, y0 + 0.1, 0); b.lathe(fc(c1), [[w * 0.5, 0], [w * 0.48, h * 0.3], [w * 0.34, h * 0.7], [w * 0.12, h * 0.92], [0, h * 0.95]], 14, 0, y0 + 0.2, 0, 0, 0, 0, 1, k); top = y0 + 0.2 + h * 0.95; break;
  }
  if (hz()) {
    b.gbox('G', 1.8, w * 0.5, 0.06, 0.05, 0, yc, d * 0.5 + 0.03);
    b.sym((s) => { b.gbox('G', 1.8, 0.05, h * 0.5, 0.05, s * w * 0.3, yc, d * 0.5 + 0.03); bolts(b, [[s * w * 0.44, yc + h * 0.3, d * 0.36], [s * w * 0.44, yc - h * 0.3, d * 0.36]]); });
    b.cyl('L', 0.03, 0.03, 0.5, 5, -w * 0.3, top + 0.2, -d * 0.3); b.gball('R', 2.4, 0.06, 0, -w * 0.3, top + 0.46, -d * 0.3);
    // unit markings so hulls of the same shape still read apart: an accent band, side stripes, and a row of pips set by the hull's own proportions
    { const t = speciesTint(S, true); b.box(t, w * 0.72, 0.12, 0.06, 0, y0 + h * 0.82, d * 0.5 + 0.035); b.sym((s) => { b.box(t, 0.06, h * 0.5, d * 0.46, s * (w * 0.5 + 0.012), yc, 0); b.box('W', 0.065, h * 0.1, d * 0.46, s * (w * 0.5 + 0.014), yc - h * 0.3, 0); }); b.rbox(t, w * 0.4, 0.06, d * 0.4, 0, top + 0.03, 0, 0.02); }
    { const n = 2 + Math.round((w * 7 + h * 5 + d * 3) % 4); for (let i = 0; i < n; i++) b.box(i % 2 ? 'B' : 'L', 0.09, 0.09, 0.05, -w * 0.3 + i * 0.16, y0 + h * 0.2, d * 0.5 + 0.035); }
  } else { genTop(b, c.top, c2, c3, w, d, top); b.gbox('G', 1.8, 0.3, 0.07, 0.05, 0, 0.7, Math.min(0.66, d * 0.5 + 0.04)); }
  const sx = w * 0.5 + 0.22, sy = Math.min(1.2, y0 + h * 0.45);
  b.sym((s) => b.axle('L', 0.22, 0.08, 8, s * (sx - 0.14), sy, 0)); b.axle('K', 0.16, sx * 2 - 0.3, 8, 0, sy, 0);
  return { group: b.build(mat), shoulderX: sx, shoulderY: sy, head: [0, 0.82, d * 0.5 + 0.24], back: [0, 0.86, -(d * 0.5 + 0.1)] };
}

// ---------------------------------------------------------------------------------------------
function genArms(a, pal, mat, s) {
  const b = nb(pal), k = a.k, x = 0.13, yE = -0.62, zH = 0.82;
  const w = k === 'fist' ? 0.46 : k === 'pincer' || k === 'scythe' || k === 'ribbon' ? 0.28 : k === 'wing' ? 0.3 : 0.4;
  const G = fc(0xb06a2a);
  switch (k) {
    case 'pincer': b.ball('S', 0.34, 1, s * 0.14, 0.14, 0, 1, 0.9, 1.2); for (const z of [-0.2, 0.1]) b.torus('SD', 0.33, 0.03, s * 0.14, 0.14, z, 0, 0, 0, 10); b.cone('SD', 0.06, 0.24, 4, s * 0.4, 0.4, 0); break;
    case 'wing': b.ball('S', 0.3, 1, s * 0.12, 0.1, 0, 1, 0.9, 1.1); b.flex(0.3, true); for (let i = 0; i < 6; i++) b.cone(i % 2 ? fc(CREAM, 'PL') : 'SL', 0.12, 0.9 - i * 0.08, 4, s * (0.3 + i * 0.03), 0.3 - i * 0.14, -0.4 - i * 0.04, -1.5 - i * 0.12, 0, s * -0.3); b.flex(0); break;
    case 'flipper': b.ball('S', 0.36, 1, s * 0.14, 0.12, 0, 1, 0.9, 1.1); b.rbox('SL', 0.5, 0.1, 0.5, s * 0.14, -0.14, 0, 0.04); break;
    case 'fist': b.ball('SL', 0.44, 1, s * 0.16, 0.16, 0); b.flex(0.25, true); for (let i = 0; i < 8; i++) { const a2 = (i / 8) * TAU; b.cone('SL', 0.1, 0.3, 4, s * 0.16 + Math.cos(a2) * 0.4, 0.16 + Math.sin(a2) * 0.3, Math.sin(a2 * 2) * 0.2, 0, 0, a2 - H); } b.flex(0); break;
    case 'scythe': b.rbox('S', 0.44, 0.4, 0.6, s * 0.14, 0.12, 0, 0.12); b.cone('SD', 0.08, 0.4, 4, s * 0.3, 0.46, -0.1, -0.3, 0, s * -0.3); break;
    case 'ribbon': for (let i = 0; i < 3; i++) b.torus(fc(i % 2 ? 0x9ae8ff : 0xff8ab0, i % 2 ? 'PD' : 'P'), 0.3, 0.09, s * 0.14, 0.12, -0.22 + i * 0.22, 0, 0, 0, 10); b.flex(0.5, true); for (let i = 0; i < 3; i++) b.box(fc(i % 2 ? 0x9ae8ff : 0xff8ab0, 'G'), 0.1, 0.03, 0.7, s * (0.3 + i * 0.06), 0.2 - i * 0.14, -0.6, 0.3 * i, 0, 0); b.flex(0); break;
    case 'tentacle': b.ball('S', 0.38, 1, s * 0.14, 0.14, 0, 1, 0.9, 1.1); for (let i = 0; i < 5; i++) b.ball('SL', 0.07, 0, s * 0.14 + Math.cos(i * 1.3) * 0.34, 0.0, Math.sin(i * 1.3) * 0.34); b.flex(0.35, true); b.cone('S', 0.14, 0.9, 6, s * 0.44, -0.3, -0.2, Math.PI - 0.3, 0, s * 0.4); b.flex(0); break;
    case 'slab': b.rbox(G, 0.66, 0.6, 0.8, s * 0.16, 0.12, 0, 0.08); for (let i = -1; i <= 1; i++) { b.box(fc(CREAM, 'L'), 0.16, 0.05, 0.04, s * (0.16 + i * 0.18), 0.12, 0.41, 0, 0, i % 2 ? 0.6 : -0.6); b.ball(fc(i ? 0x6fd0ff : 0xff5a7a, 'G'), 0.06, 0, s * (0.16 + i * 0.18), 0.43, 0.2 * i); } break;
  }
  if (hz()) b.gbox('G', 2, 0.05, 0.05, 0.4, s * 0.48, 0.14, 0);
  const f = forelimb(b, s, x, yE, zH, w, { pincer: 'pincer', wing: 'feather', flipper: 'fin', fist: 'fist', scythe: 'hook', ribbon: 'wrap', tentacle: 'tentacle', slab: 'block' }[k]);
  switch (k) {
    case 'pincer': f.cone('S', 0.12, 0.62, 5, s * x, yE + 0.3, zH + 0.12, H - 0.2); f.cone('SD', 0.09, 0.46, 5, s * x, yE + 0.14, zH + 0.16, H + 0.12); break;
    case 'wing': f.flex(0.3, true); for (let i = 0; i < 5; i++) f.cone(i % 2 ? fc(CREAM, 'PL') : 'SL', 0.1, 0.7, 4, s * (x + 0.2), yE + 0.1, 0.1 + i * 0.16, -1.9, 0, s * -0.4); f.flex(0); break;
    case 'flipper': f.rbox('S', 0.08, 0.56, 1.0, s * (x + w * 0.62), yE - 0.08, zH * 0.5, 0.03); f.rbox('SL', 0.05, 0.4, 0.8, s * (x + w * 0.68), yE - 0.08, zH * 0.5, 0.02); break;
    case 'fist': f.ball('SL', 0.38, 1, s * x, yE, zH - 0.24, 1, 1, 1.1); for (let i = -1; i <= 1; i++) f.rbox('SD', 0.16, 0.14, 0.12, s * x + i * 0.2, yE + 0.26, zH - 0.14, 0.04); break;
    case 'scythe': { const bl = hz() ? 'L' : 'nail'; for (let i = 0; i < 5; i++) { f.cbox(bl, 0.07, 0.3 - i * 0.04, 0.36, s * (x + w * 0.56), yE + 0.4 + Math.sin(i * 0.5) * 0.36, 0.1 + i * 0.3, 0.02, -0.5 + i * 0.26); if (hz() && i < 4) f.box('B', 0.08, 0.05, 0.3, s * (x + w * 0.56), yE + 0.52 + Math.sin(i * 0.5) * 0.36 - i * 0.02, 0.1 + i * 0.3, -0.5 + i * 0.26); } f.cone(bl, 0.07, 0.36, 4, s * (x + w * 0.56), yE + 0.34, 1.54, H + 0.7); break; } // the blade is half as deep again, bright steel with an accent spine in the war layer: it has to be picked out in a fight
    case 'ribbon': f.flex(0.5, true); for (let i = 0; i < 3; i++) f.box(fc(i % 2 ? 0x9ae8ff : 0xff8ab0, 'G'), 0.08, 0.03, 0.6, s * (x + w * 0.5), yE + 0.1 - i * 0.12, 0.0, 0.2 * i, 0, 0); f.flex(0); f.torus(fc(0xff8ab0, 'PD'), w * 0.52, 0.05, s * x, yE, zH * 0.5, 0, 0, 0, 8); break;
    case 'tentacle': for (let i = 0; i < 4; i++) f.ball('SL', 0.06, 0, s * x, yE - w * 0.5, 0.14 + i * 0.18); f.flex(0.3, true); f.cone('S', w * 0.3, 0.6, 6, s * x, yE + w * 0.5, zH + 0.12, H - 0.5); f.flex(0); break;
    case 'slab': f.rbox(G, w + 0.12, w * 0.9, zH * 0.7, s * x, yE, zH * 0.48, 0.06); for (let i = 0; i < 4; i++) f.box(fc(CREAM, 'L'), 0.04, 0.05, 0.14, s * (x + w * 0.5 + 0.07), yE, 0.2 + i * 0.14, i % 2 ? 0.5 : -0.5); break;
  }
  return { group: b.build(mat), hand: [s * x, yE, zH] };
}

// ---------------------------------------------------------------------------------------------
const LEGP = {
  // Four bipeds that used to differ only in their feet. Now: the seal lies low and slides on wide flippers, hips swinging;
  // the penguin stands narrow and rocks from foot to foot; the beaver squats wide on big webbed feet; the golem stomps.
  flipper: { hipY: 1.12, L1: 0.52, L2: 0.52, hx: 0.6, fx: 0.92, bend: [0, 0, 1], r: 0.2, foot: 'flip', step: [0.74, 0.07, 0.26], tail: 'seal', g: { swayK: 0.5, yawK: 4.5, bobK: 0.4 } },
  waddle: { hipY: 1.3, L1: 0.58, L2: 0.58, hx: 0.34, fx: 0.36, bend: [0, 0, 1], r: 0.22, foot: 'web', step: [0.3, 0.14, 0.13], tail: 'stub', g: { swayK: 2.6, rock: 0.2, yawK: 0.4 } },
  paddle: { hipY: 1.5, L1: 0.76, L2: 0.76, hx: 0.6, fx: 0.86, bend: [0, 0, 1], r: 0.26, foot: 'web2', step: [0.56, 0.3, 0.2], tail: 'paddle', g: { swayK: 1.3, yawK: 2, nod: 0.07 } },
  hopper: { hipY: 2.0, L1: 0.92, L2: 0.98, hx: 0.46, fx: 0.5, bend: [0, 0, -1], r: 0.18, foot: 'long', step: [0.9, 0.6, 0.16], tail: 'puff' },
  pillar: { hipY: 1.9, L1: 0.9, L2: 0.9, hx: 0.6, fx: 0.72, bend: [0, 0, 1], r: 0.32, foot: 'round', step: [0.6, 0.3, 0.26], quad: [0.62, 0.8], tail: 'thin', g: { bobK: 1.6, nod: 0.05, yawK: 0.5 } },
  // Kraken: six thick tentacles that taper, bow outward and end in a tip that curls. They lift in a ripple, not in step.
  tentacle: { hipY: 1.46, L1: 0.85, L2: 1.15, hx: 0.62, fx: 1.36, bend: [0, 1, 0], r: 0.34, foot: 'curl', step: [0.5, 0.3, 0.2], six: [0.52, 1.0], g: { lag: 0.7, bobK: 1.5, swayK: 0.6, rock: 0.06 } },
  slab: { hipY: 1.9, L1: 0.9, L2: 0.9, hx: 0.5, fx: 0.5, bend: [0, 0, 1], r: 0.24, foot: 'block', step: [0.5, 0.6, 0.3], flat: 0xb06a2a, g: { bobK: 2.6, swayK: 0.7, yawK: 0.3, rock: 0.12 } },
  // four-legged cats: a long low body on slim legs. The lynx stalks: square, low, diagonal pairs, a little give in the back.
  // The cheetah gallops: front pair then hind pair, the spine flexing between them.
  lynx: { hipY: 1.42, L1: 0.72, L2: 0.78, hx: 0.5, fx: 0.56, bend: [0, 0, -1], r: 0.17, foot: 'paw', step: [0.62, 0.3, 0.17], quad: [0.7, 0.78], tail: 'puff', long: 1.7, g: { flex: 0.09, swayK: 0.6 } },
  cheetah: { hipY: 1.86, L1: 0.92, L2: 1.0, hx: 0.4, fx: 0.44, bend: [0, 0, -1], r: 0.14, foot: 'long', step: [1.2, 0.5, 0.12], quad: [0.95, 1.1], tail: 'thin', long: 2.2, gait: [[0, 1], [2, 3]], g: { flex: 0.24, swayK: 0.4, bobK: 1.6 } },
  // ---- species that used to borrow someone else's legs ----
  // sprawlers: knees out to the side, belly low, the whole body snaking from side to side as they go
  axolotl: { hipY: 0.9, L1: 0.44, L2: 0.5, hx: 0.7, fx: 1.3, bend: [0, 1, 0], r: 0.22, foot: 'frill', step: [0.44, 0.14, 0.2], quad: [0.6, 0.72], tail: 'fin', deco: 'gills', long: 1.8, g: { yawK: 4.4, swayK: 1.8 } },
  // the lobster: six short legs that scuttle in threes under an arched shell, the tail fan held up behind
  lobster: { hipY: 1.24, L1: 0.6, L2: 0.7, hx: 0.5, fx: 1.3, bend: [0, 1, 0], r: 0.12, foot: 'tip', step: [0.3, 0.16, 0.07], six: [0.5, 0.62], deco: 'carapace', long: 1.9, g: { lag: 0.2, swayK: 0.2, bobK: 0.3, yawK: 0.6 } },
  salamander: { hipY: 0.94, L1: 0.46, L2: 0.54, hx: 0.5, fx: 0.98, bend: [0, 1, 0], r: 0.15, foot: 'pad', step: [0.5, 0.16, 0.12], quad: [0.8, 0.9], tail: 'whip', long: 2.3, g: { yawK: 5, swayK: 1.8 } },
  gecko: { hipY: 1.1, L1: 0.56, L2: 0.6, hx: 0.62, fx: 1.2, bend: [0, 1, 0], r: 0.17, foot: 'pad', step: [0.56, 0.24, 0.11], quad: [0.6, 0.86], tail: 'fat', long: 1.6, g: { yawK: 2.4, lag: 0.3 } },
  // the chameleon: tall, narrow, slow, rocking forward and back before it commits to a step
  chameleon: { hipY: 1.7, L1: 0.8, L2: 0.86, hx: 0.3, fx: 0.34, bend: [0, 0, 1], r: 0.15, foot: 'grasp', step: [0.5, 0.4, 0.34], quad: [0.6, 0.66], tail: 'curl', long: 1.5, g: { rock: 0.1, swayK: 1.8, flex: 0.06 } },
  walrus: { hipY: 1.2, L1: 0.56, L2: 0.56, hx: 0.8, fx: 1.16, bend: [0, 0, 1], r: 0.34, foot: 'flip', step: [0.6, 0.12, 0.42], quad: [0.5, 0.5], tail: 'seal', deco: 'blubber', long: 2.2, gait: [[0, 1], [2, 3]], g: { bobK: 3.2, flex: 0.2, yawK: 1.2, nod: 0.06 }, hind: 0.5 }, // heaves itself forward: slow, long, heavy steps and a big body bob
  porcupine: { hipY: 1.0, L1: 0.42, L2: 0.46, hx: 0.5, fx: 0.6, bend: [0, 0, 1], r: 0.2, foot: 'paw', step: [0.26, 0.14, 0.1], quad: [0.5, 0.56], deco: 'quills', long: 1.6, g: { swayK: 2.6, rock: 0.16 } }, // low and quick-footed, rocking under the spines
  yeti: { hipY: 2.0, L1: 0.94, L2: 0.94, hx: 0.62, fx: 0.78, bend: [0, 0, 1], r: 0.34, foot: 'boot', step: [0.7, 0.44, 0.3], tail: 'puff', g: { bobK: 1.9, swayK: 1.5, rock: 0.04, nod: 0.1 } },
  // the mantis: a raptor's stance, knees back, long shins, two-toed feet, the abdomen held out behind as a counterweight
  mantis: { hipY: 2.2, L1: 0.9, L2: 1.3, hx: 0.4, fx: 0.52, bend: [0, 0, -1], r: 0.12, foot: 'raptor', step: [1.0, 0.56, 0.15], tail: 'abdomen', g: { bobK: 1.4, swayK: 0.6, yawK: 1.6 } },
  otter: { hipY: 1.1, L1: 0.5, L2: 0.52, hx: 0.42, fx: 0.48, bend: [0, 0, -1], r: 0.18, foot: 'web', step: [0.6, 0.3, 0.14], quad: [0.8, 0.9], tail: 'thick', long: 2.2, gait: [[0, 1], [2, 3]], g: { flex: 0.2, bobK: 1.4 } },
  sheep: { hipY: 1.5, L1: 0.72, L2: 0.74, hx: 0.34, fx: 0.36, bend: [0, 0, 1], r: 0.1, foot: 'hoof', step: [0.36, 0.2, 0.17], quad: [0.44, 0.46], deco: 'wool', long: 1.7, g: { bobK: 2.2, swayK: 1.2, rock: 0.06 } }, // thin close-set legs under a wide cloud: a trundle
  fox: { hipY: 1.34, L1: 0.66, L2: 0.72, hx: 0.3, fx: 0.32, bend: [0, 0, -1], r: 0.11, foot: 'paw', step: [0.86, 0.3, 0.1], quad: [0.84, 0.92], tail: 'brush', deco: 'ruff', long: 2.0, gait: [[0, 3], [1, 2]], g: { flex: 0.18, swayK: 0.4, yawK: 2.2 } }, // long, low and narrow: a quick slinking trot with the brush streaming
  // the goat: stiff legs, small hooves, a high prancing step
  goat: { hipY: 1.9, L1: 0.9, L2: 0.96, hx: 0.46, fx: 0.5, bend: [0, 0, -1], r: 0.12, foot: 'hoof', step: [0.4, 0.8, 0.2], quad: [0.5, 0.52], deco: 'shag', long: 1.3, g: { bobK: 3.0, rock: 0.08 } }, // tall and short-coupled: each hoof snapped high
};
function genLegs(l, pal, mat) {
  const P = LEGP[l.k], group = new THREE.Group(), hipY = P.hipY, r = P.r;
  const b = nb(pal), col = P.flat !== undefined ? fc(P.flat) : 'S', colL = P.flat !== undefined ? fc(CREAM, 'L') : 'SL';
  const bw = P.six ? 1.5 : P.quad ? 1.3 : 1.0, bd = P.long ?? (P.six ? 1.6 : P.quad ? 1.5 : 0.9);
  if (P.flat !== undefined) b.rbox(col, 1.2, 0.5, 0.7, 0, hipY - 0.1, 0, 0.1);
  else b.lathe(colL, [[0, -0.3], [0.5, -0.2], [0.6, 0], [0.5, 0.2], [0, 0.26]], 12, 0, hipY - 0.1, 0, 0, 0, 0, bw, bd);
  b.cyl('K', 0.36, 0.42, 0.2, 10, 0, hipY + 0.12, 0); b.torus('L', 0.4, 0.04, 0, hipY + 0.18, 0);
  b.sym((s) => bolts(b, [[s * 0.36, hipY + 0.08, 0.34]]));
  if (hz()) b.gbox('G', 2, 0.4, 0.06, 0.04, 0, hipY - 0.06, bd * 0.56);
  switch (P.tail) {
    case 'seal': b.flex(0.3); b.sym((s) => b.rbox('S', 0.5, 0.08, 0.7, s * 0.3, hipY - 0.3, -0.9, 0.03, 0.2, s * 0.4, 0)); b.lathe('S', [[0.4, 0], [0.3, 0.4], [0.14, 0.7], [0, 0.72]], 8, 0, hipY - 0.2, -0.3, -H - 0.2, 0, 0, 1, 0.6); b.flex(0); break;
    case 'stub': b.flex(0.3); b.cone('S', 0.2, 0.4, 5, 0, hipY - 0.3, -0.6, -H - 0.3); b.flex(0); break;
    case 'paddle': b.flex(0.4); b.rbox('SD', 0.7, 0.1, 1.1, 0, hipY - 0.4, -1.0, 0.05, 0.3, 0, 0); for (let i = -2; i <= 2; i++) { b.box('S', 0.04, 0.02, 1.0, i * 0.14, hipY - 0.34, -1.0, 0.3, 0, 0); b.box('S', 0.66, 0.02, 0.04, 0, hipY - 0.34 + i * 0.06, -1.0 + i * 0.2, 0.3, 0, 0); } b.flex(0); break;
    case 'puff': b.flex(0.3); b.ball(fc(CREAM, 'PL'), 0.28, 1, 0, hipY - 0.1, -0.6); b.flex(0); break;
    case 'thin': tail(b, 'S', 'SD', 0, hipY - 0.1, -0.8, 0.7, 0.1, 0.2, 3); break;
    case 'brush': tail(b, 'S', fc(CREAM, 'SL'), 0, hipY - 0.04, -bd * 0.5, 1.2, 0.24, 0.5, 4); b.flex(0.6); b.ball(fc(CREAM, 'SL'), 0.2, 0, 0, hipY + 0.5, -bd * 0.5 - 1.0); b.flex(0); break;
    case 'thick': tail(b, 'S', 'SD', 0, hipY - 0.16, -bd * 0.5, 1.3, 0.27, 0.12, 4); break;
    case 'whip': tail(b, 'S', 'SD', 0, hipY - 0.14, -bd * 0.5, 1.8, 0.2, 0.06, 6); break;
    case 'fat': b.flex(0.3); b.ball('S', 0.36, 1, 0, hipY - 0.16, -bd * 0.5 - 0.5, 0.8, 0.6, 2.0); b.ball('SD', 0.2, 0, 0, hipY - 0.16, -bd * 0.5 - 1.2, 0.8, 0.6, 1.4); b.flex(0); break;
    case 'fin': b.flex(0.3); b.rbox('S', 0.12, 0.66, 1.2, 0, hipY - 0.08, -bd * 0.5 - 0.5, 0.05); b.rbox('SL', 0.06, 0.4, 0.9, 0, hipY - 0.08, -bd * 0.5 - 0.6, 0.03); b.flex(0); break;
    case 'curl': b.flex(0.3); b.cyl('S', 0.14, 0.2, 0.6, 6, 0, hipY - 0.2, -bd * 0.5 - 0.2, -H + 0.3); b.torus('S', 0.3, 0.11, 0, hipY - 0.56, -bd * 0.5 - 0.5, 0, H, 0, 10); b.torus('SD', 0.14, 0.07, 0, hipY - 0.56, -bd * 0.5 - 0.5, 0, H, 0, 8); b.flex(0); break;
    case 'abdomen': b.flex(0.2); b.ball('S', 0.42, 1, 0, hipY + 0.14, -1.0, 0.7, 0.6, 1.9); for (let i = 0; i < 4; i++) b.torus('SD', 0.26 - i * 0.03, 0.03, 0, hipY + 0.14, -0.6 - i * 0.3, 0, 0, 0, 8); b.cone('SD', 0.08, 0.3, 4, 0, hipY + 0.16, -1.9, -H); b.flex(0); break;
  }
  switch (P.deco) {
    // each of these is the one big shape that tells the legs apart at a glance: a fan of spines, a wool cloud, a hump with tusks...
    case 'quills': // a raised dome bristling with long banded spines that fan back and out: twice the height of the legs under it
      b.ball('SD', 0.5, 1, 0, hipY + 0.16, -0.1, bw * 0.8, 0.7, bd * 0.56);
      for (let i = 0; i < 26; i++) { const row = i % 3, a = (pr(i + 2) - 0.5) * 2.2; b.cone(fc(i % 3 ? CREAM : 0xd8442f, 'SL'), 0.06, 0.8 + pr(i) * 0.5 + row * 0.12, 4, Math.sin(a) * 0.5, hipY + 0.36 + Math.cos(a) * 0.14, 0.34 - pr(i + 7) * (bd * 1.0), -0.5 - pr(i) * 0.7, 0, -a * 0.8); }
      break;
    case 'wool': // a tall cloud of wool that hides the hips: thin dark legs under a ball twice their width
      for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + k * 0.35, rr = k ? 0.3 : 0.4; b.ball(fc(CREAM, 'PL'), rr + pr(i + k * 9) * 0.08, 0, Math.cos(a) * bw * (k ? 0.3 : 0.5), hipY + 0.06 + k * 0.42 + pr(i + 4) * 0.1, Math.sin(a) * bd * (k ? 0.3 : 0.5)); }
      b.ball(fc(CREAM, 'PL'), 0.44, 0, 0, hipY + 0.7, 0, 1.2, 0.8, 1.2);
      break;
    case 'gills': // axolotl: a wide flat pad with three feathery gill stalks fanning from each side of the front
      b.rbox('S', bw * 1.3, 0.2, bd * 0.9, 0, hipY - 0.02, 0, 0.09);
      b.sym((s) => { for (let i = 0; i < 3; i++) { const a = 0.5 + i * 0.5; b.flex(0.5); b.rbox(fc(0xff8fb0, 'G'), 0.1, 0.1, 0.8, s * (0.6 + Math.sin(a) * 0.36), hipY + 0.16 + i * 0.16, bd * 0.36 - Math.cos(a) * 0.1, 0.04, -0.5 - i * 0.2, s * a, 0); for (let j = 0; j < 4; j++) b.ball(fc(0xffc0d0, 'G'), 0.08, 0, s * (0.6 + Math.sin(a) * (0.5 + j * 0.16)), hipY + 0.22 + i * 0.16 + j * 0.07, bd * 0.36 + Math.cos(a) * (0.1 + j * 0.14) - 0.2); b.flex(0); } });
      break;
    case 'blubber': // walrus: a great sloping hump, high at the shoulder and sagging to the rear, with two long tusks out in front
      b.ball('S', 0.7, 1, 0, hipY + 0.3, bd * 0.16, bw * 0.84, 0.86, bd * 0.5); b.ball('SL', 0.56, 1, 0, hipY + 0.08, -bd * 0.3, bw * 0.8, 0.66, bd * 0.4);
      for (let i = 0; i < 3; i++) b.torus('SD', 0.62 - i * 0.07, 0.04, 0, hipY + 0.22 - i * 0.05, bd * 0.02 - i * 0.34, 0.2, 0, 0, 12);
      b.sym((s) => b.cone('nail', 0.1, 0.9, 5, s * 0.26, hipY - 0.18, bd * 0.56, Math.PI - 0.5, 0, 0));
      break;
    case 'ruff': // fox: a slim arched back and a deep white chest ruff under the front
      b.rbox('S', 0.5, 0.3, bd * 1.0, 0, hipY + 0.14, 0, 0.14, -0.08, 0, 0);
      for (let i = 0; i < 5; i++) b.cone(fc(CREAM, 'SL'), 0.16, 0.5, 4, (i - 2) * 0.14, hipY - 0.22, bd * 0.5 - Math.abs(i - 2) * 0.05, Math.PI - 0.3, 0, (i - 2) * 0.12);
      break;
    case 'shag': // goat: a shaggy skirt hanging between stiff legs, a short upright tail and a bell under the chin end
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.cone(fc(CREAM, 'SL'), 0.14, 0.6 + pr(i) * 0.2, 4, Math.cos(a) * bw * 0.4, hipY - 0.44, Math.sin(a) * bd * 0.42, Math.PI, 0, 0); }
      b.rbox('SD', 0.5, 0.2, bd * 0.8, 0, hipY + 0.18, 0, 0.08); b.cone('S', 0.1, 0.4, 5, 0, hipY + 0.36, -bd * 0.5, -0.5);
      b.cyl(fc(0xe6b422, 'L'), 0.12, 0.17, 0.2, 8, 0, hipY - 0.4, bd * 0.52); b.ball('K', 0.05, 0, 0, hipY - 0.54, bd * 0.52);
      break;
    case 'carapace': // lobster: an arched, banded shell over the legs and a broad five-plate tail fan held up behind
      for (let i = 0; i < 4; i++) b.lathe(i % 2 ? 'SD' : 'S', [[0, 0], [0.5 - i * 0.03, 0.02], [0.56 - i * 0.03, 0.2], [0.4 - i * 0.03, 0.36], [0, 0.4]], 10, 0, hipY + 0.06 - i * 0.03, bd * 0.3 - i * 0.34, 0.16, 0, 0, 1.2, 0.42);
      b.flex(0.4); for (let i = -2; i <= 2; i++) b.rbox(i % 2 ? 'SD' : 'S', 0.34, 0.07, 0.7, i * 0.3, hipY + 0.06 + Math.abs(i) * -0.03, -bd * 0.5 - 0.62, 0.05, 0.5, i * -0.34, 0); b.flex(0);
      b.sym((s) => { b.cyl('SD', 0.03, 0.02, 1.3, 4, s * 0.2, hipY + 0.5, bd * 0.5 + 0.5, 1.0, 0, s * -0.3); b.ball('K', 0.07, 0, s * 0.16, hipY + 0.3, bd * 0.52); });
      break;
  }
  const body = put(group, b.build(mat));
  const { L1, L2 } = P, defs = [];
  if (P.six) for (const sz of [1, 0, -1]) for (const sx of [1, -1]) defs.push({ hip: [sx * P.hx * (sz ? 0.9 : 1.1), hipY - 0.14, sz * P.six[0]], home: [sx * P.fx * (sz ? 1 : 1.14), 0.16, sz * P.six[1]] });
  else if (P.quad) for (const sz of [1, -1]) for (const sx of [1, -1]) { const hk = sz < 0 && P.hind ? P.hind : 1; defs.push({ hip: [sx * P.hx * (hk < 1 ? 0.7 : 1), hipY - 0.14, sz * P.quad[0]], home: [sx * P.fx * hk, 0.18, sz * P.quad[1]] }); }
  else for (const s of [1, -1]) defs.push({ hip: [s * P.hx, hipY - 0.14, 0], home: [s * P.fx, 0.2, 0.06] });
  const legs = defs.map((d) => walkerLeg(group, pal, mat, { ...d, L1, L2, bend: P.bend, r: r * 0.9 }, {
    upper: (u) => { if (P.flat !== undefined) u.rbox(col, r * 2.2, L1, r * 1.4, 0, -L1 / 2, 0, 0.05); else u.lathe(col, LIMB(r * 1.2, r, L1), 10, 0, 0.02, 0, Math.PI); u.axle('K', r * 0.6, r * 2 + 0.1, 8, 0, -L1, 0); return u; },
    lower: (u) => { if (P.flat !== undefined) { u.rbox(col, r * 2, L2, r * 1.3, 0, -L2 / 2, 0, 0.05); u.box(colL, r * 2.02, 0.05, r * 1.32, 0, -L2 * 0.7, 0); } else if (P.foot === 'curl') { // a tentacle: a run of fat segments that taper and bow, suckers along the inside
        for (let i = 0; i < 7; i++) { const t = i / 6, rr = r * (1.05 - t * 0.55), bow = Math.sin(t * Math.PI) * 0.16; u.ball(i % 2 ? colL : col, rr, 1, 0, -L2 * t, bow, 1, 1.25, 1); if (i < 6) u.ball(fc(CREAM, 'L'), 0.055, 0, 0, -L2 * (t + 0.08), bow - rr * 0.9); }
      } else if (P.foot === 'tip') { u.lathe(col, [[r, 0], [r * 1.1, L2 * 0.2], [r * 0.7, L2 * 0.7], [r * 0.3, L2], [0, L2 * 1.01]], 8, 0, 0, 0, Math.PI); for (let i = 0; i < 4; i++) u.ball(colL, 0.05, 0, 0, -L2 * (0.2 + i * 0.18), r * 0.8); } else u.lathe(col, LIMB(r, r * 0.9, L2), 10, 0, 0, 0, Math.PI); return u; },
    foot: (u) => {
      switch (P.foot) {
        case 'flip': u.rbox(col, 0.54, 0.1, 0.9, 0, -0.1, 0.24, 0.04); for (let i = -1; i <= 1; i++) u.box('SD', 0.04, 0.03, 0.7, i * 0.16, -0.04, 0.28, 0, i * 0.12, 0); break;
        case 'web': u.rbox(fc(0xffa02a, 'L'), 0.46, 0.08, 0.6, 0, -0.12, 0.14, 0.03); for (let i = -1; i <= 1; i++) u.cone(fc(0xe8801a, 'PD'), 0.06, 0.2, 4, i * 0.16, -0.12, 0.5, H, 0, i * -0.2); break;
        case 'paw': nails(u.rbox(col, 0.56, 0.26, 0.8, 0, -0.06, 0.1, 0.08), 0.5, -0.1, 0.44); break;
        case 'long': nails(u.rbox(col, 0.34, 0.18, 1.1, 0, -0.08, 0.3, 0.06), 0.84, -0.1, 0.28); u.ball(colL, 0.14, 0, 0, -0.14, 0.5, 1, 0.5, 1.4); break;
        case 'round': u.cyl(col, 0.36, 0.4, 0.34, 10, 0, -0.02, 0); for (let i = -1; i <= 1; i++) u.rbox('nail', 0.16, 0.16, 0.1, i * 0.22, -0.1, 0.36 - Math.abs(i) * 0.06, 0.04); break;
        case 'tip': u.cone('nail', 0.1, 0.3, 5, 0, 0.02, 0, Math.PI); break;
        case 'curl': u.ball(col, r * 0.5, 0, 0, -0.04, 0); break; // the curling tip itself is a chain of nodes added below
        case 'web2': u.rbox(fc(0xe8801a, 'L'), 0.74, 0.07, 0.9, 0, -0.13, 0.22, 0.03); for (let i = -1.5; i <= 1.5; i++) u.box('SD', 0.05, 0.04, 0.8, i * 0.2, -0.08, 0.24, 0, i * 0.1, 0); u.ball(col, 0.2, 0, 0, -0.04, -0.06); break;
        case 'hoof': u.cyl(col, 0.15, 0.19, 0.22, 6, 0, -0.02, 0); u.cyl('nail', 0.2, 0.22, 0.12, 6, 0, -0.13, 0.02); u.box('SD', 0.03, 0.13, 0.26, 0, -0.13, 0.08); break;
        case 'pad': u.rbox(col, 0.34, 0.1, 0.4, 0, -0.12, 0.06, 0.04); for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) u.ball(colL, 0.12, 0, Math.sin(a) * 0.34, -0.14, 0.2 + Math.cos(a) * 0.26, 1, 0.45, 1); break;
        case 'grasp': u.ball(col, 0.14, 0, 0, -0.04, 0); for (const s of [1, -1]) { u.rbox(col, 0.16, 0.13, 0.4, s * 0.16, -0.12, 0.1, 0.05, 0, s * 0.5, 0); u.cone('nail', 0.05, 0.14, 4, s * 0.26, -0.13, 0.3, H, 0, s * -0.5); } break;
        case 'boot': u.rbox(col, 0.7, 0.36, 1.0, 0, -0.02, 0.12, 0.13); u.torus(fc(CREAM, 'SL'), 0.32, 0.11, 0, 0.18, 0, H, 0, 0, 10); nails(u, 0.6, -0.1, 0.54); break;
        case 'raptor': u.ball(col, 0.13, 0, 0, -0.04, 0); for (const s of [1, -1]) u.cone('nail', 0.07, 0.62, 4, s * 0.13, -0.12, 0.32, H, 0, s * -0.16); u.cone('nail', 0.05, 0.3, 4, 0, -0.08, -0.2, -H); u.cone('nail', 0.05, 0.26, 4, 0, 0.1, 0.1, 0.5); break;
        case 'frill': u.cyl(col, 0.2, 0.25, 0.14, 8, 0, -0.1, 0); for (const a of [-0.7, -0.24, 0.24, 0.7]) u.ball(colL, 0.1, 0, Math.sin(a) * 0.26, -0.13, 0.12 + Math.cos(a) * 0.2, 1, 0.5, 1.2); break;
        case 'block': u.rbox(col, 0.5, 0.24, 0.7, 0, -0.06, 0.08, 0.05); u.box(colL, 0.52, 0.05, 0.06, 0, 0.02, 0.4); break;
      }
      return u;
    },
  }));
  // tentacle tips: three nested nodes per foot, pointing away from the body along the floor; Mech.update curls them
  let tips;
  if (P.foot === 'curl') tips = legs.map((leg, i) => {
    const hold = new THREE.Object3D(); hold.rotation.y = Math.atan2(leg.home[0], leg.home[2] * 0.6); hold.position.y = -0.04; leg.foot.add(hold);
    const nodes = []; let par = hold;
    for (let j = 0; j < 3; j++) { const n = new THREE.Object3D(); n.position.z = j ? 0.3 : 0.06; par.add(n); const tb = nb(pal), rr = r * (0.5 - j * 0.11); tb.ball(j % 2 ? colL : col, rr, 1, 0, 0, 0.16, 1, 1, 1.9); tb.ball(fc(CREAM, 'L'), 0.04, 0, 0, -rr * 0.8, 0.16); if (j === 2) tb.cone(col, rr * 0.7, 0.24, 5, 0, 0, 0.42, H); n.add(tb.build(mat)); nodes.push(n); par = n; }
    return { i, nodes, ph: i * 1.7 };
  });
  const gait = P.gait || (P.six ? [[0, 3, 4], [1, 2, 5]] : P.quad ? [[0, 3], [1, 2]] : [[0], [1]]);
  return { group, hipY, kind: 'walker', body, tips, walker: { legs, stepLen: P.step[0], stepHeight: P.step[1], stepTime: P.step[2], gait, ...(P.g || {}) } };
}

// ---------------------------------------------------------------------------------------------
function genWeapon(wp, pal, mat) {
  const [c1, c2, c3, kind] = wp.g, b = nb(pal), m = (c, k = 'A') => (hz() ? k : c);
  b.cbox('M', 0.32, 0.32, 0.46, 0, 0, 0.18, 0.05).box('K', 0.36, 0.16, 0.12, 0, 0, 0.02).cbox('K', 0.14, 0.05, 0.32, 0, 0.18, 0.2, 0.01);
  b.cbox(m(c1), 0.38, 0.34, 0.62, 0, 0.01, 0.54, 0.06); b.cbox(m(c2, 'B'), 0.42, 0.09, 0.34, 0, 0.21, 0.46, 0.02);
  b.sym((s) => bolts(b, [[s * 0.2, 0.1, 0.84], [s * 0.2, -0.1, 0.84]]));
  let mz = 1.4;
  switch (kind) {
    case 'wide': b.tube(m(c1, 'M'), 0.17, 0.5, 10, 0, 0, 1.06); b.tube('L', 0.2, 0.08, 10, 0, 0, 1.32); b.gtube('G', 2, 0.12, 0.03, 8, 0, 0, 1.36); break;
    case 'short': b.tube('K', 0.13, 0.4, 8, 0, 0, 1.0); b.tube('L', 0.16, 0.1, 8, 0, 0, 1.2); mz = 1.26; break;
    case 'long': b.tube('K', 0.06, 1.1, 6, 0, 0, 1.36); for (let i = 0; i < 3; i++) b.torus('L', 0.09, 0.02, 0, 0, 1.0 + i * 0.3, 0, 0, 0, 8); b.cbox(m(c2, 'B'), 0.1, 0.14, 0.34, 0, 0.3, 0.6, 0.02); b.gbox('G', 2.2, 0.06, 0.06, 0.03, 0, 0.3, 0.78); mz = 1.94; break;
    case 'multi': for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + H; b.tube('K', 0.06, 0.6, 6, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 1.14); } b.torus('L', 0.18, 0.03, 0, 0, 1.4, 0, 0, 0, 10); mz = 1.5; break;
    case 'blade': b.cbox('L', 0.05, 0.3, 1.1, 0, 0.02, 1.36, 0.02); b.cbox(m(c2, 'B'), 0.08, 0.1, 1.0, 0, -0.12, 1.3, 0.02); b.gbox('G', 1.8, 0.03, 0.03, 1.0, 0, 0.18, 1.36); mz = 1.7; break;
  }
  if (hz()) b.gbox('G', 2, 0.05, 0.05, 0.4, 0, 0.27, 0.5);
  else for (let i = 0; i < 4; i++) b.ball(c3, 0.07, 0, (pr(i) - 0.5) * 0.3, 0.3, 0.34 + i * 0.12);
  return { group: b.build(mat), muzzle: [0, 0, mz] };
}
function genBack(bk, pal, mat) {
  const [c1, c2, shape] = bk.g, b = nb(pal), m = (c, k = 'A') => (hz() ? k : c), z = -0.24;
  b.cbox('M', 0.8, 0.3, 0.3, 0, 0.4, -0.2, 0.05);
  switch (shape) {
    case 'ball': b.ball(m(c1), 0.44, 1, 0, 1.06, z); b.torus(m(c2, 'L'), 0.44, 0.05, 0, 1.06, z); if (bk.id === 'b_thorns') for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.cone(m(c2, 'L'), 0.07, 0.3, 4, Math.cos(a) * 0.5, 1.06, z + Math.sin(a) * 0.5, 0, 0, a - H); } break;
    case 'drum': b.cyl(m(c1), 0.44, 0.44, 0.6, 12, 0, 0.94, z); for (const y of [0.74, 1.14]) b.torus(m(c2, 'L'), 0.45, 0.04, 0, y, z); b.cyl(m(c2, 'B'), 0.46, 0.46, 0.08, 12, 0, 1.28, z); break;
    case 'slab': b.rbox(m(c1), 0.9, 0.9, 0.24, 0, 1.1, z, 0.06); for (let i = -1; i <= 1; i++) b.rbox(m(c2, 'B'), 0.16, 0.7, 0.3, i * 0.3, 1.1, z, 0.04); break;
    case 'stack': for (let i = 0; i < 3; i++) b.ball(m(i % 2 ? c2 : c1, i % 2 ? 'B' : 'A'), 0.4 - i * 0.07, 1, 0, 0.8 + i * 0.3, z, 1, 0.6, 1); break;
    case 'bottle': b.lathe(m(c1), [[0.3, 0], [0.36, 0.1], [0.36, 0.5], [0.16, 0.74], [0.12, 0.9], [0, 0.9]], 12, 0, 0.6, z); b.cyl(m(c2, 'L'), 0.14, 0.14, 0.1, 8, 0, 1.54, z); b.torus(m(c1), 0.18, 0.04, 0.4, 1.1, z, 0, 0, 0, 8); break;
  }
  b.gball('G', 2.4, 0.08, 0, 0, 1.5 + (shape === 'bottle' ? 0.2 : 0), z);
  return { group: b.build(mat) };
}

// ---------------------------------------------------------------------------------------------
// Evolution tiers: what a grown head and body wear.
export function tierCrest(pal, mat, t, y = 0.9, z = 0.4, hw = 0.46, pin = 0.34) {
  const b = nb(pal), gold = fc(0xffd84a, 'L');
  b.gbox('G', 2.4, 0.1, 0.1, 0.06, 0, y - 0.06, z + 0.36);
  b.cyl(gold, 0.035, 0.035, pin, 5, 0, y + 0.02 - pin / 2, z + 0.26); // a pin down into the head, so the crest is planted whatever the head's top does
  b.sym((s) => b.cone(gold, 0.05, 0.2, 4, s * 0.16, y + 0.02, z + 0.3, 0.5, 0, s * -0.4));
  if (t >= 2) b.sym((s) => { b.rbox(gold, 0.06, 0.22, 0.3, s * hw, y - 0.34, z + 0.1, 0.02); b.gbox('G', 2, 0.03, 0.14, 0.04, s * (hw + 0.04), y - 0.34, z + 0.1); });
  if (t >= 3) { b.torus(gold, 0.26, 0.04, 0, y + 0.16, z); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; b.cone(gold, 0.05, 0.18, 4, Math.cos(a) * 0.26, y + 0.28, z + Math.sin(a) * 0.26); b.gbox('G', 2.6, 0.05, 0.05, 0.05, Math.cos(a) * 0.26, y + 0.19, z + Math.sin(a) * 0.26); } }
  return b.build(mat);
}
export function tierTrim(pal, mat, t, C, fit) {
  // fit: where the body's real surface is under each piece (top over the shoulders, front and back at chest height)
  const b = nb(pal), gold = fc(0xffd84a, 'L'), sx = C.shoulderX, sy = C.shoulderY, ty = fit ? fit.shTop + 0.04 : sy + 0.34, fz = fit ? fit.frontZ + 0.02 : C.head[2] - 0.2, bz = fit ? fit.backZ - 0.03 : C.back[2] - 0.2;
  b.sym((s) => { const ex = fit && fit.barX !== undefined ? fit.barX : sx - 0.2, ey = fit && fit.shL !== undefined ? (s > 0 ? fit.shL : fit.shR) + 0.01 : ty; b.rbox(gold, 0.12, 0.1, 0.5, s * ex, ey, 0, 0.03); for (const z of [-0.16, 0.16]) b.cyl(gold, 0.028, 0.028, 0.22, 5, s * ex, ey - 0.12, z); b.gbox('G', 2.2, 0.05, 0.05, 0.3, s * ex, ey + 0.06, 0); });
  if (t >= 2) { b.rbox(gold, 0.3, 0.3, 0.06, 0, sy + 0.1, fz, 0.04); b.gbox('G', 2.4, 0.14, 0.14, 0.04, 0, sy + 0.1, fz + 0.03); }
  if (t >= 3) { b.flex(0.5, true); b.sym((s) => { b.box(fc(0xd8442f, 'R'), 0.3, 0.9, 0.03, s * (sx - 0.3), sy + 0.1, bz, 0.2, 0, 0); b.box(gold, 0.32, 0.06, 0.04, s * (sx - 0.3), sy - 0.34, bz - 0.1, 0.2, 0, 0); }); b.flex(0); }
  return b.build(mat);
}

export const SPECIES_BUILDERS = {};
for (const S of Object.values(SPEC)) {
  if (S.h) SPECIES_BUILDERS['head_' + S.s] = (pal, mat) => genHead(S, pal, mat);
  SPECIES_BUILDERS['core_' + S.s] = (pal, mat) => genCore(S, pal, mat);
}
ARMS.forEach((a, i) => { SPECIES_BUILDERS[a.id] = (pal, mat, s) => { const A = genArms(a, pal, mat, s); A.group.add(armMark(i, A.group, pal, mat, s || 1)); return A; }; });
for (const l of LEGS) SPECIES_BUILDERS[l.id] = (pal, mat) => (NEW_LEGS[l.k] ? NEW_LEGS[l.k](l, pal, mat) : genLegs(l, pal, mat));
for (const w of WEAPONS) SPECIES_BUILDERS[w.id] = (pal, mat) => genWeapon(w, pal, mat);
BACKS.forEach((k, i) => { SPECIES_BUILDERS[k.id] = (pal, mat) => { const U = genBack(k, pal, mat); U.group.add(backMark(i, U.group, pal, mat)); return U; }; });

// ---------------------------------------------------------------------------------------------
// Shoulder mounts (sit on top of the pauldron) and flair (carried on a pole behind the shoulders).
import { EXTRA_PARTS } from './extras-data.js';
function genShoulder(id, pal, mat, s) {
  const b = nb(pal), m = (c, k = 'A') => (hz() ? k : c);
  b.cbox('K', 0.34, 0.08, 0.34, 0, 0.04, 0, 0.02);
  switch (id) {
    case 'sh_lamp': b.cyl('K', 0.04, 0.05, 0.4, 5, 0, 0.26, 0); b.cyl(m(0xffd84a, 'L'), 0.16, 0.1, 0.16, 8, 0, 0.5, 0.06, 0.5); b.gball(hz() ? 'G' : 0xfff0a0, 2.2, 0.1, 0, 0, 0.5, 0.14); break;
    case 'sh_plate': b.rbox(m(0xc0c4cc, 'PD'), 0.5, 0.5, 0.08, s * 0.14, 0.34, 0, 0.04, 0, 0, s * -0.5); b.cyl(m(0x5a3a22, 'L'), 0.06, 0.06, 0.1, 6, s * 0.08, 0.36, 0.05, H); break;
    case 'sh_fan': b.cyl(m(0x9fd8f0, 'M'), 0.24, 0.24, 0.12, 10, 0, 0.32, 0, H); b.torus('L', 0.24, 0.03, 0, 0.32, 0.07, 0, 0, 0, 10); for (let i = 0; i < 4; i++) b.box(m(0xfffbe8, 'K'), 0.06, 0.2, 0.02, Math.cos(i * H) * 0.1, 0.32 + Math.sin(i * H) * 0.1, 0.08, 0, 0, i * H + 0.4); break;
    case 'sh_spike': for (let i = -1; i <= 1; i++) b.cone(m(0xe8c890, 'L'), 0.06, 0.4 - Math.abs(i) * 0.08, 5, i * 0.12, 0.26, 0, 0, 0, i * -0.4 + s * -0.2); break;
    case 'sh_pod': b.cbox(m(0xff8ab0, 'A'), 0.34, 0.26, 0.4, 0, 0.22, 0, 0.04); for (const [x, y] of [[-0.08, 0.16], [0.08, 0.16], [-0.08, 0.3], [0.08, 0.3]]) { b.tube('K', 0.05, 0.06, 6, x, y, 0.2); b.gtube(hz() ? 'R' : 'G', 2, 0.03, 0.02, 6, x, y, 0.22); } break;
    case 'sh_battery': b.cyl(m(0x6fd0ff, 'A'), 0.16, 0.16, 0.4, 8, 0, 0.28, 0); b.cyl('L', 0.08, 0.08, 0.06, 6, 0, 0.5, 0); for (const y of [0.18, 0.3, 0.4]) b.gcyl('G', 1.8, 0.165, 0.165, 0.03, 8, 0, y, 0); break;
    case 'sh_bell': b.cyl('K', 0.03, 0.03, 0.3, 4, 0, 0.2, 0); b.flex(0.3); b.ball(m(0xffd84a, 'L'), 0.16, 1, 0, 0.42, 0, 1, 0.9, 1); b.ball('K', 0.05, 0, 0, 0.3, 0); b.flex(0); if (hz()) b.gball('R', 2.4, 0.06, 0, 0, 0.6, 0); break;
  }
  return { group: b.build(mat) };
}
function genFlair(kind, pal, mat) {
  const b = nb(pal), col = hz() ? 'B' : 'B', pole = hz() ? 'L' : 'woodD';
  switch (kind) {
    case 'flag': b.cyl(pole, 0.03, 0.04, 2.0, 5, 0, 1.0, 0); b.ball(fc(0xffd84a, 'L'), 0.07, 0, 0, 2.04, 0); b.flex(0.6, true); b.box(col, 0.03, 0.5, 0.8, 0, 1.7, -0.42); b.box(fc(CREAM, 'L'), 0.035, 0.12, 0.8, 0, 1.7, -0.42); b.flex(0); break;
    case 'balloon': b.cyl(fc(CREAM, 'K'), 0.012, 0.012, 1.6, 3, 0, 0.8, 0); b.flex(0.5, true); if (hz()) { b.ball('PD', 0.34, 1, 0, 1.9, 0, 1, 0.8, 1); b.gbox('G', 2, 0.5, 0.05, 0.05, 0, 1.9, 0.3); } else { b.ball('B', 0.36, 1, 0, 1.94, 0, 1, 1.2, 1); b.cone('B', 0.07, 0.1, 4, 0, 1.5, 0, Math.PI); b.ball(CREAM, 0.08, 0, 0.12, 2.06, 0.22, 1, 1.4, 0.4); } b.flex(0); break;
    case 'lantern': b.cyl(pole, 0.03, 0.04, 1.8, 5, 0, 0.9, 0); b.box(pole, 0.04, 0.04, 0.5, 0, 1.78, -0.22); b.flex(0.5, true); b.cyl('K', 0.01, 0.01, 0.2, 3, 0, 1.66, -0.44); b.gcyl(hz() ? 'G' : 0xffb060, hz() ? 2.2 : 1.6, 0.14, 0.14, 0.26, 8, 0, 1.44, -0.44); b.cyl(fc(0xd8442f, 'L'), 0.15, 0.15, 0.04, 8, 0, 1.58, -0.44); b.cyl(fc(0xd8442f, 'L'), 0.15, 0.15, 0.04, 8, 0, 1.3, -0.44); b.flex(0); break;
    case 'pennants': b.cyl(pole, 0.03, 0.04, 2.0, 5, 0, 1.0, 0); b.flex(0.6, true); for (let i = 0; i < 4; i++) b.cone([fc(0xff5a7a, 'B'), fc(0xffd84a, 'L'), fc(0x6fd0ff, 'B'), fc(0x8dff6a, 'L')][i], 0.14, 0.3, 3, 0, 1.9 - i * 0.22, -0.2 - i * 0.2, Math.PI, H, 0); b.flex(0); break;
    case 'bow': b.cyl(pole, 0.03, 0.04, 1.3, 5, 0, 0.65, 0); if (hz()) { b.cbox('PD', 0.5, 0.34, 0.05, 0, 1.4, 0, 0.03); b.gbox('R', 2, 0.3, 0.06, 0.03, 0, 1.45, 0.04); b.gbox('R', 2, 0.16, 0.06, 0.03, 0, 1.33, 0.04); } else { b.flex(0.3, true); b.sym((k) => { b.ball(col, 0.24, 0, k * 0.26, 1.42, 0, 1.2, 0.8, 0.45); b.ball(col, 0.12, 0, k * 0.14, 1.14, 0.02, 0.6, 1.6, 0.4); }); b.flex(0); b.ball(fc(CREAM, 'L'), 0.11, 0, 0, 1.42, 0.04); } break;
    case 'heart': b.cyl(pole, 0.012, 0.012, 1.7, 3, 0, 0.85, 0); b.flex(0.5, true); if (hz()) { b.cbox('K', 0.2, 0.26, 0.2, 0, 1.86, 0, 0.04); b.gball('R', 2.6, 0.1, 0, 0, 2.04, 0); } else { b.sym((k) => b.ball(0xff7a9a, 0.2, 1, k * 0.12, 1.96, 0)); b.cone(0xff7a9a, 0.26, 0.34, 6, 0, 1.74, 0, Math.PI); b.box(0xffffff, 0.06, 0.08, 0.02, -0.14, 2.04, 0.17); } b.flex(0); break;
    case 'posy': b.cyl(pole, 0.03, 0.04, 1.2, 5, 0, 0.6, 0); if (hz()) { b.cbox('PD', 0.36, 0.3, 0.3, 0, 1.3, 0, 0.05); for (let i = 0; i < 4; i++) b.cyl('K', 0.02, 0.02, 0.5, 4, (i % 2 - 0.5) * 0.2, 1.6, ((i >> 1) - 0.5) * 0.2); } else { b.cone(fc(CREAM, 'L'), 0.2, 0.36, 8, 0, 1.24, 0, Math.PI); b.flex(0.3, true); for (let i = 0; i < 6; i++) { const a2 = i * 1.05; b.ball([0xff8ab0, 0xffd84a, 0xc8a0ff][i % 3], 0.1, 0, Math.cos(a2) * 0.13, 1.5 + (i % 2) * 0.06, Math.sin(a2) * 0.13); b.ball('leaf', 0.06, 0, Math.cos(a2 + 0.5) * 0.2, 1.42, Math.sin(a2 + 0.5) * 0.2, 1.6, 0.4, 1); } b.flex(0); } break;
    case 'windmill': b.cyl(pole, 0.03, 0.04, 1.8, 5, 0, 0.9, 0); b.ball('K', 0.06, 0, 0, 1.8, 0.06); b.flex(0.3, true); for (let i = 0; i < 4; i++) b.box(i % 2 ? col : fc(CREAM, 'L'), 0.3, 0.16, 0.02, Math.cos(i * H) * 0.18, 1.8 + Math.sin(i * H) * 0.18, 0.08, 0, 0, i * H + 0.5); b.flex(0); break;
    case 'antenna': b.cyl(pole, 0.016, 0.03, 2.6, 4, 0, 1.3, 0); for (const y of [0.8, 1.4, 2.0]) b.torus('K', 0.05, 0.015, 0, y, 0); b.flex(0.6, true); b.gball(hz() ? 'R' : 0xfff0a0, 2.4, 0.06, 0, 0, 2.62, 0); if (!hz()) { b.cyl(CREAM, 0.006, 0.006, 0.7, 3, 0, 2.26, 0.14, 0.4); b.ball(0xff8a6a, 0.07, 0, 0, 1.94, 0.3, 0.6, 1, 1.6); } b.flex(0); break;
  }
  return { group: b.build(mat) };
}
for (const p of EXTRA_PARTS) {
  if (p.kind === 'shoulder' && p.id !== 'sh_none') SPECIES_BUILDERS[p.id] = (pal, mat, s) => genShoulder(p.id, pal, mat, s || 1);
  if (p.kind === 'flair' && p.fl) SPECIES_BUILDERS[p.id] = (pal, mat) => genFlair(p.fl, pal, mat);
}

// ---------------------------------------------------------------------------------------------
// War kits. In the war layer every hull carries hardware that says what it is for:
// T siege hull (glacis, skirts, stacks), D assault rig (gun shields, missile cell), S support (mast, dish, pods), F striker (fins, nacelles).
const WAR_ARCH = { core_std: 'T', core_heavy: 'T', core_bao: 'T', core_avocado: 'T', core_pie: 'T', core_waffle: 'T', core_taco: 'D', core_burrito: 'D', core_benedict: 'D',
  core_light: 'S', core_reactor: 'S', core_bagel: 'S', core_boba: 'S', core_caprese: 'S', core_parfait: 'S', core_bento: 'S', core_dumpling: 'S', core_berry: 'F', core_churros: 'F' };
export function warArch(coreId) { const S = Object.values(SPEC).find((x) => 'core_' + x.s === coreId); return S ? S.a : WAR_ARCH[coreId] || 'D'; }
export function warKit(coreId, C, pal, mat) {
  const a = warArch(coreId), b = nb(pal), sx = C.shoulderX, sy = C.shoulderY, fz = C.head[2], bz = C.back[2], len = Math.abs(fz - bz);
  b.torus('K', Math.min(0.7, sx * 0.62), 0.05, 0, 0.3, 0);
  switch (a) {
    case 'T':
      b.cbox('PD', sx * 1.5, 0.56, 0.1, 0, 0.5, fz - 0.14, 0.03, -0.5); b.box('W', sx * 1.5, 0.08, 0.04, 0, 0.28, fz + 0.0);
      b.sym((s) => {
        skirtPlates(b, s, sx, sy, fz, bz); for (let i = 0; i < 3; i++) b.box('L', 0.04, 0.07, 0.07, s * (sx + 0.04), sy - 0.2, fz - 0.5 - i * 0.3);
        b.cyl('K', 0.09, 0.09, 0.9, 6, s * sx * 0.5, sy + 0.5, bz + 0.2, -0.3); b.gcyl('R', 2, 0.07, 0.07, 0.05, 6, s * sx * 0.5, sy + 0.93, bz + 0.07, -0.3);
        for (let i = 0; i < 3; i++) b.tube('K', 0.05, 0.2, 5, s * (sx * 0.3 + i * 0.12), sy + 0.5, fz - 0.4);
      });
      break;
    case 'D':
      b.sym((s) => {
        b.cbox('PD', 0.08, 1.0, 0.9, s * (sx + 0.36), sy - 0.1, 0.3, 0.03, 0, 0, s * -0.2); b.gbox('R', 2, 0.03, 0.5, 0.05, s * (sx + 0.42), sy - 0.1, 0.74);
        for (let i = 0; i < 5; i++) b.box('L', 0.1, 0.06, 0.06, s * sx * 0.4, sy + 0.2 - i * 0.1, fz - 0.3 - i * 0.05);
      });
      b.cbox('A', 0.66, 0.36, 0.5, 0, sy + 0.62, bz + 0.5, 0.04, -0.3);
      for (let i = 0; i < 6; i++) b.gbox('R', 2, 0.1, 0.1, 0.04, -0.2 + (i % 3) * 0.2, sy + 0.62 + (i < 3 ? 0.1 : -0.06), bz + 0.76 + (i < 3 ? 0.03 : -0.02), -0.3);
      break;
    case 'S':
      b.cyl('L', 0.04, 0.05, 1.3, 5, sx * 0.4, sy + 0.9, bz + 0.3); b.lathe('PD', [[0.02, 0], [0.3, 0.08], [0.46, 0.22], [0.48, 0.26], [0, 0.1]], 10, sx * 0.4, sy + 1.5, bz + 0.3, -0.9); b.gball('G', 2.4, 0.07, 0, sx * 0.4, sy + 1.66, bz + 0.46);
      for (let i = 0; i < 3; i++) b.cyl('L', 0.015, 0.02, 0.8 + i * 0.3, 4, -sx * 0.4 - i * 0.1, sy + 0.7 + i * 0.15, bz + 0.2, 0, 0, 0.1 * i);
      b.sym((s) => { b.rbox('PD', 0.3, 0.24, 0.3, s * (sx - 0.1), sy + 0.34, fz - 0.5, 0.06); b.gbox('G', 2.2, 0.18, 0.1, 0.04, s * (sx - 0.1), sy + 0.34, fz - 0.34); });
      break;
    case 'F':
      b.sym((s) => {
        b.cbox('PD', 0.06, 0.7, 1.0, s * (sx + 0.1), sy + 0.3, bz + 0.3, 0.02, -0.5, 0, s * -0.5);
        b.cyl('K', 0.2, 0.26, 0.8, 8, s * sx * 0.6, sy - 0.2, bz - 0.1, H); b.gcyl('G', 2.4, 0.16, 0.2, 0.1, 8, s * sx * 0.6, sy - 0.2, bz - 0.5, H);
        b.cbox('A', 0.3, 0.16, 0.4, s * sx * 0.6, sy + 0.1, fz - 0.6, 0.03, 0.3);
      });
      break;
  }
  warPiece(b, coreId, sx, sy, fz, bz);
  return b.build(mat);
}

// ---------------------------------------------------------------------------------------------
// Measure a freshly built, not yet parented, part in its own space.
export function localBox(o) { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); }
const hsh = (str) => { let h = 0; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

// One piece of hardware per hull, so no two war frames carry the same kit: 13 kinds in 4 sizes, dealt out in a fixed order.
const CORE_IDS = [...Object.keys(WAR_ARCH), ...Object.values(SPEC).map((x) => 'core_' + x.s)].sort();
// Chosen per hull: [kind, size]. Kinds: 0 ram prow, 1 searchlights, 2 smoke launchers, 3 whip antennas, 4 dozer blade, 5 side stowage,
// 6 roll cage, 7 exhaust stacks, 8 radar bar, 9 side generator, 10 tow chain, 11 rear ammo boxes, 12 periscope. No pair repeats.
const WAR_PLAN = {
  core_std: [4, 1], core_berry: [3, 2], core_taco: [0, 2], core_bao: [4, 2], core_bagel: [10, 1], core_avocado: [9, 1], core_burrito: [0, 3], core_boba: [12, 2], core_churros: [7, 2],
  core_caprese: [1, 1], core_benedict: [2, 2], core_pie: [6, 1], core_bento: [11, 2], core_waffle: [4, 3], core_dumpling: [6, 2], core_seal: [12, 0], core_newt: [3, 0], core_salamander: [2, 0],
  core_shark: [0, 1], core_prawn: [7, 0], core_hamster: [5, 0], core_goose: [8, 1], core_cobra: [12, 3], core_koala: [5, 2], core_gecko: [1, 0], core_penguin: [8, 0], core_python: [10, 3],
  core_crab: [2, 3], core_porcupine: [3, 3], core_yeti: [4, 0], core_dodo: [1, 2], core_hare: [3, 1], core_mantis: [8, 3], core_caterpillar: [11, 3], core_chameleon: [12, 1], core_walrus: [0, 0],
  core_armadillo: [6, 3], core_lynx: [7, 1], core_otter: [10, 0], core_sheep: [9, 2], core_kraken: [10, 2], core_fox: [8, 2], core_mammoth: [5, 3], core_golem: [11, 1], core_oyster: [9, 0],
  core_goat: [7, 3], core_viper: [2, 1], core_light: [1, 3], core_heavy: [11, 0], core_reactor: [9, 3], core_parfait: [6, 0],
};
function warPiece(b, coreId, sx, sy, fz, bz) {
  let idx = CORE_IDS.indexOf(coreId); if (idx < 0) idx = hsh(coreId) % 52;
  const S = Object.values(SPEC).find((x) => 'core_' + x.s === coreId), tint = S ? speciesTint(S, true) : 'B';
  const wp = WAR_PLAN[coreId], k = wp ? wp[0] : idx % 13, v = wp ? wp[1] : Math.floor(idx / 13) % 4, n = v + 1, sd = v % 2 ? 1 : -1;
  switch (k) {
    case 0: b.cone('L', 0.2 + v * 0.04, 0.5 + v * 0.1, 4, 0, 0.62, fz + 0.2, H); b.box(tint, 0.5, 0.06, 0.06, 0, 0.84, fz + 0.02); break;
    case 1: for (let i = 0; i < n; i++) { const x = sd * (sx * 0.5 - i * 0.28); b.cyl('L', 0.03, 0.03, 0.3, 4, x, sy + 0.45, fz - 0.5); b.cyl('K', 0.12, 0.1, 0.16, 8, x, sy + 0.62, fz - 0.5, H); b.gcyl('G', 2.4, 0.1, 0.1, 0.03, 8, x, sy + 0.62, fz - 0.41, H); } break;
    case 2: for (let i = 0; i < n + 2; i++) { b.tube('K', 0.06, 0.26, 6, sd * sx * 0.74, sy + 0.34 + i * 0.03, fz - 0.8 - i * 0.16); b.gtube('R', 2, 0.04, 0.02, 6, sd * sx * 0.74, sy + 0.34 + i * 0.03, fz - 0.55 - i * 0.16); } b.box(tint, 0.2, 0.05, 0.2 + n * 0.16, sd * sx * 0.74, sy + 0.24, fz - 0.8 - n * 0.08); break;
    case 3: for (let i = 0; i < n + 1; i++) { const x = sd * (sx * 0.5 + i * 0.1), L = 1.0 + i * 0.4; b.cyl('L', 0.012, 0.02, L, 4, x, sy + 0.3 + L / 2, bz + 0.3); b.gball('R', 2.2, 0.04, 0, x, sy + 0.32 + L, bz + 0.3); } break;
    case 4: b.cbox('PD', sx * 1.7, 0.4, 0.1, 0, 0.36, fz + 0.16, 0.03, 0.3); b.box(tint, sx * 1.7, 0.06, 0.03, 0, 0.5, fz + 0.2, 0.3); for (let i = 0; i < n + 2; i++) b.box('L', 0.1, 0.12, 0.1, (i - (n + 1) / 2) * 0.3, 0.16, fz + 0.24); break;
    case 5: for (let i = 0; i < n + 1; i++) { b.cbox(tint, 0.2, 0.24, 0.3, sd * (sx + 0.12), sy - 0.6, -0.4 + i * 0.34, 0.03); b.box('L', 0.22, 0.04, 0.32, sd * (sx + 0.12), sy - 0.47, -0.4 + i * 0.34); } break;
    case 6: b.sym((s) => b.cyl('L', 0.035, 0.035, 1.0, 5, s * sx * 0.7, sy + 0.6, 0, H)); for (let i = 0; i < n + 1; i++) b.cyl('L', 0.035, 0.035, sx * 1.4, 5, 0, sy + 0.6, -0.4 + i * (0.8 / n), 0, 0, H); b.sym((s) => b.cyl('L', 0.035, 0.035, 0.4, 5, s * sx * 0.7, sy + 0.4, 0.5)); break;
    case 7: for (let i = 0; i < n + 1; i++) { b.cyl('K', 0.07, 0.09, 0.7, 6, sd * sx * 0.8, sy + 0.3, bz + 0.1 + i * 0.2, -0.5); b.gcyl('R', 2, 0.055, 0.055, 0.04, 6, sd * sx * 0.8, sy + 0.61, bz - 0.07 + i * 0.2, -0.5); } break;
    case 8: { const x = sd * sx * 0.3; b.cyl('L', 0.04, 0.04, 0.5, 5, x, sy + 0.7, bz + 0.4); b.cbox('PD', 0.7 + v * 0.1, 0.2, 0.06, x, sy + 1.0, bz + 0.4, 0.02, 0, v * 0.5, 0); b.gbox('G', 2, 0.3, 0.05, 0.07, x, sy + 1.0, bz + 0.4, 0, v * 0.5, 0); break; }
    case 9: b.rbox('PD', 0.3, 0.3, 0.4, sd * (sx + 0.2), sy - 0.5, 0.2, 0.06); b.box(tint, 0.32, 0.06, 0.2, sd * (sx + 0.2), sy - 0.34, 0.2); for (let i = 0; i < n; i++) b.tube('K', 0.04, 0.5, 6, sd * (sx + 0.2), sy - 0.5 + (i - (n - 1) / 2) * 0.1, 0.36); break;
    case 10: b.sym((s) => b.torus('L', 0.09, 0.03, s * sx * 0.6, 0.34, fz + 0.06, 0, 0, 0, 6)); for (let i = 0; i < n * 2 + 2; i++) { const u = i / (n * 2 + 1) - 0.5; b.torus('K', 0.05, 0.018, u * sx * 1.2, 0.32 - (0.25 - u * u) * 0.5, fz + 0.1, 0, i % 2 ? H : 0, 0, 6); } break;
    case 11: for (let i = 0; i < n + 1; i++) { const x = (i - n / 2) * 0.26; b.cbox(tint, 0.2, 0.34, 0.12, x, sy + 0.1, bz - 0.02, 0.03); b.box('K', 0.06, 0.05, 0.06, x, sy + 0.3, bz - 0.02); b.box('W', 0.16, 0.04, 0.13, x, sy + 0.1, bz - 0.02); } break;
    case 12: { const x = sd * sx * 0.3, L = 0.5 + v * 0.15; b.cyl('L', 0.05, 0.05, L, 5, x, sy + 0.5 + L / 2, fz - 0.6); b.cbox('PD', 0.16, 0.12, 0.2, x, sy + 0.56 + L, fz - 0.54, 0.02); b.gbox('G', 2.2, 0.1, 0.06, 0.03, x, sy + 0.56 + L, fz - 0.43); b.box(tint, 0.07, 0.07, 0.07, x, sy + 0.5, fz - 0.6); break; }
  }
}

// Generated arms and back units share a few templates; each gets its own marking on top so no two read the same.
function armMark(i, g, pal, mat, s) {
  const b = nb(pal), bx = localBox(g), top = bx.max.y, cx = (bx.min.x + bx.max.x) / 2, zf = bx.max.z, col = [fc(0xff5a7a, 'B'), fc(0xffd84a, 'L'), fc(0x6fd0ff, 'B'), fc(0x8dff6a, 'L'), fc(CREAM, 'W')][i % 5];
  switch (i % 7) {
    case 0: b.box(col, 0.5, 0.05, 0.1, cx, top + 0.01, 0); break;
    case 1: for (let k = -1; k <= 1; k++) b.ball(col, 0.06, 0, cx, top + 0.02, k * 0.2); break;
    case 2: b.torus(col, 0.16, 0.035, cx, top + 0.02, 0); break;
    case 3: b.cone(col, 0.1, 0.34, 4, cx, top + 0.14, -0.1, -0.4); break;
    case 4: b.rbox(col, 0.26, 0.26, 0.05, cx, top - 0.26, zf + 0.01, 0.04); break;
    case 5: b.sym((q) => b.box(col, 0.05, 0.05, 0.5, cx + q * 0.14, top + 0.01, 0)); break;
    case 6: b.cyl(col, 0.1, 0.12, 0.1, 8, cx, top + 0.04, 0.1); b.gball(hz() ? 'G' : 0xfff0a0, 1.8, 0.05, 0, cx, top + 0.12, 0.1); break;
  }
  return b.build(mat);
}
function backMark(i, g, pal, mat) {
  const b = nb(pal), bx = localBox(g), top = bx.max.y, cz = (bx.min.z + bx.max.z) / 2, col = [fc(0xff5a7a, 'B'), fc(0xffd84a, 'L'), fc(0x6fd0ff, 'B'), fc(0x8dff6a, 'L')][i % 4];
  switch (i % 5) {
    case 0: b.cyl('L', 0.015, 0.02, 0.5, 4, 0.2, top + 0.24, cz); b.gball(hz() ? 'R' : 0xfff0a0, 2.2, 0.05, 0, 0.2, top + 0.5, cz); break;
    case 1: b.cyl(fc(0xc8a070, 'L'), 0.014, 0.014, 0.4, 3, -0.2, top + 0.2, cz); b.flex(0.5, true); b.box(col, 0.02, 0.16, 0.26, -0.2, top + 0.32, cz - 0.14); b.flex(0); break;
    case 2: b.sym((s) => b.torus(col, 0.1, 0.025, s * 0.24, top + 0.04, cz, 0, 0, 0, 6)); break;
    case 3: b.cyl(fc(CREAM, 'L'), 0.13, 0.13, 0.05, 10, 0, top - 0.2, bx.min.z - 0.02, H); b.box('K', 0.02, 0.1, 0.02, 0, top - 0.17, bx.min.z - 0.05, 0, 0, 0.6); b.torus(col, 0.13, 0.02, 0, top - 0.2, bx.min.z - 0.03, 0, 0, 0, 10); break;
    case 4: b.cyl('K', 0.04, 0.04, 0.16, 5, 0, top + 0.08, cz); b.gball(hz() ? 'G' : 0xffb060, 1.8, 0.09, 0, 0, top + 0.22, cz); b.cone(col, 0.14, 0.1, 6, 0, top + 0.32, cz); break;
  }
  return b.build(mat);
}

// Where the face sits on a market body, per body: lift, push forward and scale so no face is buried by its food.
const FACE_SHAPE = { roll: [0.14, 0.12, 1.1], pan: [0.2, 0.06, 1.06], box: [0.04, 0.08, 1.04], slab: [0.04, 0.08, 1.04], dome: [0.1, 0.04, 1.04], bowl: [0.12, 0.06, 1.04], ring: [0.02, 0.1, 1.06], stack: [0.08, 0.06, 1.04], coil: [0.06, 0.08, 1.04], ball: [0.06, 0.06, 1.04], drum: [0.06, 0.04, 1.02], bottle: [0.04, 0.04, 1.02] };
const FACE_CORE = { core_seal: [0.2, 0.16, 1.14], core_taco: [0.12, 0.12, 1.08], core_burrito: [0.12, 0.12, 1.08], core_bento: [0.1, 0.1, 1.06], core_waffle: [0.08, 0.1, 1.06], core_heavy: [0.1, 0.08, 1.06], core_pie: [0.12, 0.06, 1.06], core_bagel: [0.04, 0.1, 1.06], core_dumpling: [0.1, 0.06, 1.04], core_bao: [0.1, 0.06, 1.04], core_avocado: [0.06, 0.08, 1.04], core_benedict: [0.1, 0.06, 1.04] };
// -> [x, y, z, scale] for the head group. cb is the body's measured box, hk the base head scale.
export function faceInset(coreId, C, cb, hk) {
  const S = Object.values(SPEC).find((x) => 'core_' + x.s === coreId), o = FACE_CORE[coreId] || (S && FACE_SHAPE[S.c.shape]) || [0.04, 0.04, 1.02];
  const k = hk * o[2];
  let y = C.head[1] + 0.1 + o[0], z = C.head[2] - 0.34 + o[1];
  z = Math.max(z, cb.max.z - 0.5 * k);                                   // the skull's middle never sits behind the food's front
  y = Math.max(y, cb.min.y + (cb.max.y - cb.min.y) * 0.3 - 0.2 * k);     // nor tucked under its belly
  return [C.head[0], y, Math.min(z, C.head[2] + 0.3), k];
}

// What each species grows as it evolves: [garnish, extra layer, crown], chosen to suit the food.
// garnish: 0 berry on a stem, 1 leaf sprig, 2 butter pat, 3 flag pick, 4 sugar cubes, 5 citrus wedge, 6 sesame seeds
// layer:   0 icing drips, 1 extra tier, 2 side buns, 3 skirt of blobs, 4 second slice, 5 wrap band
// crown:   0 candles, 1 sparklers, 2 dango tower, 3 halo, 4 jam dome, 5 paper umbrella
const TIER_PLAN = {
  core_std: [2, 4, 4], core_berry: [0, 3, 2], core_taco: [5, 0, 1], core_bao: [6, 1, 2], core_bagel: [6, 0, 3], core_avocado: [1, 3, 5], core_burrito: [5, 5, 1], core_boba: [0, 5, 5], core_churros: [4, 0, 1],
  core_caprese: [1, 4, 3], core_benedict: [2, 0, 4], core_pie: [0, 1, 0], core_bento: [6, 5, 5], core_waffle: [2, 0, 4], core_dumpling: [6, 1, 2], core_parfait: [0, 1, 5], core_seal: [6, 5, 2], core_newt: [1, 3, 5],
  core_salamander: [1, 3, 3], core_shark: [1, 0, 4], core_prawn: [5, 3, 1], core_hamster: [4, 3, 1], core_goose: [5, 5, 5], core_cobra: [1, 5, 3], core_koala: [1, 5, 2], core_gecko: [5, 3, 1], core_penguin: [2, 1, 4],
  core_python: [6, 5, 3], core_crab: [1, 0, 2], core_porcupine: [4, 3, 1], core_yeti: [0, 0, 2], core_dodo: [0, 0, 3], core_hare: [1, 3, 5], core_mantis: [1, 2, 5], core_caterpillar: [5, 1, 3], core_chameleon: [6, 3, 1],
  core_walrus: [2, 0, 4], core_armadillo: [6, 1, 2], core_lynx: [5, 1, 0], core_otter: [3, 5, 2], core_sheep: [5, 3, 5], core_kraken: [2, 2, 3], core_fox: [3, 5, 1], core_mammoth: [0, 2, 2], core_golem: [4, 0, 0],
  core_oyster: [5, 1, 2], core_goat: [0, 3, 1], core_viper: [1, 0, 5],
};
// Evolution changes the body's shape, differently for each species: a garnish at tier 1, an extra layer at tier 2, a crown at tier 3.
export function tierGrow(coreId, t, C, box, pal, mat, hullTop, surf) {
  const S = Object.values(SPEC).find((x) => 'core_' + x.s === coreId), b = nb(pal), war = hz(), h = hsh(coreId);
  const [c1, c2, c3] = S ? S.c.c : [0xfff1d0, 0xd8442f, 0xffd84a];
  const k1 = war ? 'PD' : c1, k2 = war ? 'L' : c2, k3 = war ? 'B' : c3, glow = war ? 'G' : 0xfff0a0, stick = war ? 'L' : 0xc8a070;
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, w = Math.min(2.2, box.max.x - box.min.x), d = Math.min(2.0, box.max.z - box.min.z);
  // the top the pieces stand on: the hull's measured top surface near its middle when given, else an estimate
  const top = hullTop !== undefined && hullTop > box.min.y + 0.3 ? Math.min(hullTop, box.max.y) - 0.04 : war ? C.shoulderY + 0.5 : box.max.y - 0.05, mid = (box.min.y + top) / 2;
  b.at(cx, 0, cz);
  // the body's real top under a piece (highest surface within its footprint), so each one stands on what is actually there
  const T = (x, z, r = 0.14) => { if (!surf) return top; for (const k of [1, 2, 4]) { const y = surf.top(cx + x, cz + z, r * k); if (y !== undefined) return Math.min(y, box.max.y + 0.3) - 0.02; } return top; };
  const tp = TIER_PLAN[coreId], gk = tp ? tp[0] : h % 5, lk = tp ? tp[1] : (h >>> 4) % 4, ck = tp ? tp[2] : (h >>> 7) % 4;
  switch (gk) {
    case 0: { const g = T(w * 0.2, 0, 0.08); b.ball(k2, 0.16, 1, w * 0.2, g + 0.12, 0); b.cyl(war ? 'L' : 0x4f9a3a, 0.012, 0.012, 0.2, 3, w * 0.2 + 0.04, g + 0.3, 0, 0, 0, -0.3); break; }
    case 1: { const g = T(-w * 0.2 + 0.06, 0.05, 0.08); b.flex(0.3, true); for (let i = 0; i < 3; i++) b.ball(war ? 'L' : 0x6fb04a, 0.14, 0, -w * 0.2 + i * 0.06, g + 0.1 + i * 0.1, 0.05 * i, 0.5, 1.4, 0.9); b.flex(0); break; }
    case 2: { const g = T(-w * 0.16, 0.06, 0.12); b.rbox(k3, 0.3, 0.12, 0.26, -w * 0.16, g + 0.05, 0.06, 0.03, 0, 0.4, 0); break; }
    case 3: { const g = T(w * 0.22, -0.05, 0.08); b.cyl(stick, 0.014, 0.014, 0.56, 3, w * 0.22, g + 0.22, -0.05, 0, 0, -0.15); b.flex(0.4, true); b.box(k2, 0.02, 0.16, 0.24, w * 0.25, g + 0.42, -0.17); b.flex(0); break; }
    case 4: { const gs = [0, 1, 2].map((i) => T((i - 1) * 0.16, 0.1 * (i % 2), 0.07)); gs[1] = Math.max(gs[1], Math.max(gs[0], gs[2]) - 0.04); for (let i = 0; i < 3; i++) b.rbox(war ? 'L' : 0xffffff, 0.12, 0.12, 0.12, (i - 1) * 0.16, gs[i] + 0.05 + (i === 1 ? 0.09 : 0), 0.1 * (i % 2), 0.02, 0, i * 0.5, 0); break; }
    case 5: { const g = T(w * 0.2, 0.04, 0.08); b.lathe(war ? 'L' : 0xfff0a0, [[0, 0], [0.19, 0.01], [0.19, 0.07], [0, 0.08]], 10, w * 0.2, g + 0.14, 0.02, H, 0.5, 0); b.torus(k2, 0.19, 0.03, w * 0.2, g + 0.14, 0.06, 0, 0.5, 0, 10); break; }
    case 6: for (let i = 0; i < 8; i++) { const x = (pr(i) - 0.5) * w * 0.5, z = (pr(i + 9) - 0.5) * d * 0.4; b.ball(war ? 'L' : 0xfff1d0, 0.055, 0, x, T(x, z, 0.1) + 0.05, z, 1.5, 0.7, 0.8); } break;
  }
  if (t >= 2) switch (lk) {
    case 0: { let rt = -Infinity; if (surf) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, y = surf.top(cx + Math.cos(a) * w * 0.42, cz + Math.sin(a) * w * 0.42, 0.12); if (y !== undefined && y > rt) rt = y; } b.torus(k3, w * 0.42, 0.09, 0, rt > -Infinity ? Math.min(rt, box.max.y) : top - 0.06, 0, H, 0, 0, 14); } for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.4; b.ball(k3, 0.09, 0, Math.cos(a) * w * 0.44, top - 0.2 - pr(i) * 0.14, Math.sin(a) * w * 0.44, 1, 1.7, 1); } break;
    case 1: b.cyl(k1, w * 0.3, w * 0.34, 0.26, 12, 0, top + 0.12, 0); b.torus(k2, w * 0.31, 0.05, 0, top + 0.25, 0); b.torus(k3, w * 0.35, 0.04, 0, top + 0.02, 0); break;
    case 2: b.sym((s) => { b.flex(0.2); b.ball(k2, 0.3, 1, s * (w * 0.5 + 0.1), mid + 0.24, -0.1, 0.5, 1, 1.3); b.ball(k3, 0.16, 0, s * (w * 0.5 + 0.2), mid + 0.24, -0.1, 0.5, 1, 1.3); b.flex(0); }); break;
    case 3: for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; if (Math.sin(a) > 0.7) continue; b.ball(i % 2 ? k2 : k3, 0.17, 0, Math.cos(a) * w * 0.52, mid - (top - mid) * 0.6, Math.sin(a) * d * 0.52, 1, 0.6, 1); } break;
    case 4: b.rbox(k1, w * 0.86, 0.16, d * 0.8, 0, top + 0.1, 0, 0.05, 0, 0.12, 0); b.rbox(k3, w * 0.9, 0.05, d * 0.84, 0, top + 0.005, 0, 0.02, 0, 0.12, 0); break;
    case 5: b.torus(war ? 'K' : k3, Math.max(w, d) * 0.52, 0.07, 0, mid, 0, H, 0, 0, 16); b.rbox(k2, 0.26, 0.2, 0.08, 0, mid, d * 0.52 + 0.02, 0.03); break;
  }
  if (t >= 2 && (lk === 1 || lk === 4)) b.at(cx, lk === 1 ? 0.26 : 0.18, cz); // the crown stands on the new layer
  else if (t >= 3 && surf) b.at(cx, T(0, -0.1, 0.22) - top, cz);                // or on the real top where it stands
  if (t >= 3) switch (ck) {
    case 0: for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.2, up = i === 1 ? 0.14 : 0; b.cyl(war ? 'L' : [0xff8ab0, 0x9ae8ff, 0xfff0a0][i], 0.035, 0.035, 0.4 + up, 6, x, top + 0.3 + up / 2, -0.12); b.gball(glow, 2.4, 0.05, 0, x, top + 0.56 + up, -0.12); } break;
    case 1: b.flex(0.3, true); for (let i = 0; i < 5; i++) { b.cyl(stick, 0.01, 0.01, 0.6, 3, (i - 2) * 0.12, top + 0.34, -0.14, 0, 0, (i - 2) * -0.22); b.gball(glow, 2.6, 0.045, 0, (i - 2) * 0.186, top + 0.63, -0.14); } b.flex(0); break;
    case 2: for (let i = 0; i < 4; i++) b.ball(i % 2 ? k2 : k3, 0.2 - i * 0.04, 1, 0, top + 0.2 + i * 0.24, -0.1); b.gball(glow, 2.4, 0.05, 0, 0, top + 1.1, -0.1); break;
    case 3: b.cyl(stick, 0.012, 0.012, 0.6, 3, 0, top + 0.4, -w * 0.3); b.torus(war ? 'L' : 0xffd84a, w * 0.3, 0.035, 0, top + 0.7, 0, H, 0, 0, 14); for (let i = 0; i < 4; i++) b.gball(glow, 2.4, 0.05, 0, Math.cos(i * H) * w * 0.3, top + 0.7, Math.sin(i * H) * w * 0.3); break;
    case 4: b.ball(k2, w * 0.26, 1, 0, top + 0.14, -0.05, 1, 0.6, 1); b.ball(war ? 'W' : 0xffffff, 0.06, 0, -w * 0.1, top + 0.28, 0.05, 1.4, 0.6, 1); for (let i = 0; i < 5; i++) { const a = i * 1.3; b.ball(k2, 0.07, 0, Math.cos(a) * w * 0.27, top + 0.02 - pr(i) * 0.1, -0.05 + Math.sin(a) * w * 0.27, 1, 1.6, 1); } b.gball(glow, 2.2, 0.05, 0, 0, top + 0.34, -0.05); break;
    case 5: b.cyl(stick, 0.012, 0.012, 0.6, 3, w * 0.1, top + 0.3, -0.1, 0, 0, -0.25); b.flex(0.3, true); b.cone(k2, 0.34, 0.16, 8, w * 0.1 + 0.08, top + 0.62, -0.1, 0, 0, -0.25); b.flex(0); b.gball(glow, 2.2, 0.04, 0, w * 0.1 + 0.1, top + 0.72, -0.1); break;
  }
  b.at();
  return b.build(mat);
}

// Wear that builds up with damage: [light, heavy]. Crumbs, drips and a bite in the market; scorch, chipped paint and weld seams in the war layer.
export function wearMarks(coreId, box, pal, mat, fit) {
  const war = hz(), h = hsh(coreId), cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2, cz = (box.min.z + box.max.z) / 2;
  const rx = (box.max.x - box.min.x) * 0.5, ry = (box.max.y - box.min.y) * 0.5, rz = (box.max.z - box.min.z) * 0.5;
  // a point on the body's surface in a direction: the box's ellipsoid, pulled onto the body's measured outline at that height
  const sf = (ax, ay, az, k = 0.96) => {
    const l = Math.hypot(ax, ay, az) || 1, y = cy + (ay / l) * ry * k; let x = cx + (ax / l) * rx * k, z = cz + (az / l) * rz * k;
    if (fit) { const q = fit.P.sl[Math.max(0, Math.min(fit.P.sl.length - 1, Math.round((y + fit.seat) / 0.1)))], hl = Math.hypot(ax, az);
      if (q && q.n > 3 && hl > 0.05) { const ex = Math.max(0.1, q.hx), ez = Math.max(0.1, (q.z1 - q.z0) / 2), zc = (q.z0 + q.z1) / 2, dx = ax / hl, dz = az / hl, t = 1 / Math.sqrt((dx / ex) ** 2 + (dz / ez) ** 2), w = Math.min(1, Math.sqrt(Math.max(0, 1 - (ay / l) ** 2)) * 1.9); // the outline at this height is already the surface; only marks near the very top are drawn in
        x = dx * t * w * (k + 0.02); z = zc + dz * t * w * (k + 0.02); } }
    if (fit && fit.cloud) { const q = fit.cloud.nearest(x, y, z, 0.7); if (q) return [q[0], q[1], q[2]]; } // onto the real surface nearest that spot
    return [x, y, z];
  };
  const sgn = h % 2 ? 1 : -1, out = [];
  for (let stage = 0; stage < 2; stage++) {
    const b = nb(pal);
    if (war) {
      if (!stage) {
        b.ball('K', 0.2, 0, ...sf(sgn * 0.5, 0.3, 0.8), 1, 1, 0.5); b.ball('K', 0.13, 0, ...sf(-sgn * 0.7, -0.1, 0.6), 1, 1, 0.5);
        for (let i = 0; i < 5; i++) b.box('L', 0.07, 0.05, 0.05, ...sf((pr(i + h % 7) - 0.5) * 1.6, pr(i + 3) - 0.3, 0.7, 1.0), 0, 0, pr(i) * 3);
      } else {
        b.ball('K', 0.3, 0, ...sf(-sgn * 0.4, 0.5, 0.7), 1, 1, 0.5); b.gball('R', 2.2, 0.05, 0, ...sf(-sgn * 0.4, 0.5, 0.7, 1.02)); b.gball('R', 1.8, 0.035, 0, ...sf(-sgn * 0.55, 0.4, 0.7, 1.02));
        for (let i = 0; i < 6; i++) { const u = i / 5 - 0.5; b.box('L', 0.09, 0.05, 0.05, ...sf(sgn * (0.3 + u * 0.5), 0.1 + u * 0.9 + (i % 2) * 0.08, 0.8, 1.0), 0, 0, i % 2 ? 0.7 : -0.7); }
        b.cbox('PD', 0.34, 0.26, 0.04, ...sf(sgn * 0.8, -0.3, 0.5, 1.04), 0.02, 0.3, sgn * 0.6, 0.2);
        b.cyl('K', 0.02, 0.02, 0.3, 4, ...sf(-sgn * 0.3, 0.9, 0.2, 1.05), 0, 0, 0.5);
      }
    } else if (!stage) {
      for (let i = 0; i < 6; i++) b.rbox(i % 2 ? 'cream' : 'SL', 0.07, 0.05, 0.07, ...sf((pr(i + h % 5) - 0.5) * 1.4, 0.7, 0.3 + pr(i + 2) * 0.5, 1.0), 0.02, 0, pr(i) * 3, 0);
      { const p = sf(sgn * 0.5, 0.2, 0.8); b.ball('cream', 0.09, 0, p[0], p[1], p[2]); b.ball('cream', 0.06, 0, p[0], p[1] - 0.14, p[2] + 0.01, 1, 1.8, 1); }
    } else {
      { const p = sf(-sgn * 0.75, 0.55, 0.5, 0.98); b.ball('SD', 0.2, 0, p[0], p[1], p[2], 1, 1, 0.6); for (let i = 0; i < 6; i++) { const a = (i / 5) * Math.PI; b.ball('cream', 0.07, 0, p[0] + Math.cos(a) * 0.2 * sgn, p[1] - Math.sin(a) * 0.2, p[2] + 0.03); } }
      { const p = sf(sgn * 0.3, 0.1, 0.9, 1.0); b.box('cream', 0.26, 0.07, 0.03, p[0], p[1], p[2], 0, 0, 0.6); b.box('cream', 0.26, 0.07, 0.03, p[0], p[1], p[2], 0, 0, -0.6); }
      for (let i = 0; i < 5; i++) b.rbox('SL', 0.08, 0.06, 0.08, ...sf((pr(i + 4) - 0.5) * 1.8, 0.4 + pr(i) * 0.4, 0.2 + pr(i + 7) * 0.6, 1.0), 0.02, 0, pr(i) * 3, 0);
      { const p = sf(-sgn * 0.2, 0.3, 0.9); b.ball('cream', 0.1, 0, p[0], p[1], p[2]); b.ball('cream', 0.07, 0, p[0], p[1] - 0.2, p[2] + 0.01, 1, 2.2, 1); }
    }
    const g = b.build(mat); g.visible = false; out.push(g);
  }
  return out;
}

// A completed set shows: three matching parts of one species (or three sharing a trait) add a glowing collar, four add shoulder studs, five a halo.
export function setTrim(n, key, C, box, pal, mat) {
  const b = nb(pal), h = hsh(String(key)), war = hz(), sx = C.shoulderX, sy = C.shoulderY;
  const col = war ? ['G', 'R', 'G', 'R'][h % 4] : [0xffd84a, 0xff8ab0, 0x9ae8ff, 0x8dff6a, 0xffb060][h % 5];
  b.torus('L', Math.min(0.5, sx * 0.4), 0.035, C.head[0], C.head[1] + 0.02, C.head[2] - 0.3, H + 0.5); // collar
  for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; b.gball(col, 2.2, 0.045, 0, C.head[0] + Math.sin(a) * Math.min(0.5, sx * 0.4), C.head[1] + 0.02 - Math.cos(a) * 0.1, C.head[2] - 0.3 + Math.cos(a) * Math.min(0.5, sx * 0.4)); }
  if (n >= 6) b.sym((s) => { for (let i = -1; i <= 1; i++) b.gball(col, 2.2, 0.05, 0, s * (sx - 0.06), sy + 0.3, i * 0.2); });
  if (n >= 7) { const top = box.max.y + 0.5; b.flex(0.2, true); b.torus('L', 0.34, 0.025, 0, top, box.min.z + 0.2, H); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.gball(col, 2.6, 0.04, 0, Math.cos(a) * 0.34, top, box.min.z + 0.2 + Math.sin(a) * 0.34); } b.flex(0); }
  return b.build(mat);
}
