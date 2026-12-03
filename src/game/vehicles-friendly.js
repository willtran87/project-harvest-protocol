// @ts-check
// Friendly, neutral and player-usable vehicles: Tabs's supply drone, the recovery skiff (war) / tea trolley (market),
// the wingmate's sled, boats on the boat lanes, a ferry, a cable car, civilian traffic, the gun truck,
// and the tow-cart side objective. Everything here is optional dressing or a modest player aid: numbers live in FRIENDLY.
import { Builder } from '../gfx/build.js';
import { report } from '../core/report.js';
import { SIDE, PLAN } from './content.js';
import { ink } from './marks.js';
import * as THREE from 'three';
import { vehiclesOf, buildVehicle, Vehicle, Solid, SPECS, groundOk, wetBetween, bridgeMask, groundSlope } from './vehkit.js'; // the shared kit and fleet: what is on the fleet counts against the frame budget (vehicleLoad)

export const FRIENDLY = {
  supply: { cd: 70, uses: 2, flyT: 2.6, orbs: ['mend', 'rapid'] },          // G with nothing else in reach: a hamper / resupply pod
  ambulance: { hp: 420, speed: 7.5, delay: 18, hold: 1.4, bonus: 14, load: 0.5 }, // coins per pilot carried out (or sleeper tucked in)
  wing: { minHalf: 56, speed: 15, gunDmg: 6, gunEvery: 0.34, range: 15, follow: 34 },
  boats: { speeds: [1.9, 2.6, 3.6] },
  ferry: { speed: 7, wait: 6, minLen: 20, maxLen: 95 },
  cable: { speed: 9, minY: 1.4, far: 22 }, // far: a lift to a deck that has ramps must start at least this far from every ramp
  traffic: { market: 3, war: 1, speed: 4.2, scare: 30, calm: 6 },
  truck: { dmg: 13, every: 0.125, heatMax: 6, cool: 1.6, ammo: 260, speed: 44, life: 0.6, spread: 0.035, load: 0.5 },
  tow: { reward: 120, hp: 300, near: 2.4, done: 3, escort: 4.8, roll: 4.4 },   // escort: how close you must stay; roll: units per second along the way to the mark
  // solid hulls of the vehicles here that are not built on the kit: half-width, half-length, height (weights: VEH.mass in vehkit.js)
  hull: { sled: { hx: 1.05, hz: 1.7, h: 1.1 }, tow: { hx: 0.85, hz: 1.25, h: 1.6 }, traffic: { hx: 0.9, hz: 1.7, h: 2 } },
};
const H = Math.PI / 2, WH = 0x1a1c22, TS = 1.55;
const key = (s) => Math.round(s.x * 2) + ',' + Math.round(s.z * 2);

// ---- survivors: whoever reaches one first has it (shared with the hostile harvester) -------------------------------
export function claimSurvivor(g, s, who) { const m = g.survivorClaims || (g.survivorClaims = new Map()), k = key(s), c = m.get(k); if (c && c !== who && c.alive !== false) return false; m.set(k, who); return true; }
export function releaseSurvivor(g, s, who) { const m = g.survivorClaims; if (m && m.get(key(s)) === who) m.delete(key(s)); }
// saved: carried out and counted as recovered. Not saved (the harvester): gone, and not counted.
export function takeSurvivor(g, s, saved = true) {
  const R = g.remains; if (!R || !R.pilots) return false;
  for (const P of R.pilots) if (P.st === 3 && Math.hypot(P.g.position.x - s.x, P.g.position.z - s.z) < 1.2) { P.st = 4; P.t = 0; if (saved) R._count(P); else g.stats.taken = (g.stats.taken || 0) + 1; if (g.survivorClaims) g.survivorClaims.delete(key(s)); return true; }
  return false;
}

// ---- models (one merged piece each; big shapes, a few bold features) ---------------------------------------------------
const wheel = (b, r, w, x, z) => {
  b.cyl(WH, r, r, w, 12, x, r, z, 0, 0, H);
  b.cyl(0x282b34, r * 0.72, r * 0.72, w + 0.02, 10, x, r, z, 0, 0, H);
  b.cyl(0xcfc8b8, r * 0.44, r * 0.44, w + 0.05, 8, x, r, z, 0, 0, H);
  b.cyl(0xe8e4da, r * 0.18, r * 0.18, w + 0.08, 6, x, r, z, 0, 0, H);
};
const MODELS = {
  drone(b, war, P) {
    const bodyC = war ? P.metalD : 0xfff4e4, trimC = war ? P.metal : 0xffe8cc, accC = war ? P.accent : 0xff7a5a;
    const chr = war ? 0x7a828e : 0xdadce2;
    b.cbox(bodyC, 1.34, 0.46, 1.78, 0, 0, 0, 0.08);
    b.tbox(trimC, 1.04, 0.24, 1.18, 0.76, 0.74, 0, 0.34, -0.04);
    b.cbox(accC, 1.4, 0.12, 0.56, 0, 0.08, 0.04, 0.02);
    b.cyl(war ? P.metalD : 0xffd84a, 0.22, 0.26, 0.1, 10, 0, 0.5, -0.18);
    for (let k = -1; k <= 1; k++) b.box(WH, 0.56, 0.03, 0.08, 0, 0.47, -0.48 + k * 0.14);
    for (const sx of [1, -1]) {
      b.cyl(chr, 0.032, 0.032, 1.38, 6, sx * 0.54, -0.62, 0, H);
      for (const sz of [1, -1]) {
        b.cbox(war ? P.metal : 0xd8c8a8, 0.14, 0.11, 1.02, sx * 0.86, 0.2, sz * 0.76, 0.02, 0, sx * sz * 0.7, 0);
        b.cyl(war ? P.metalD : 0xfff4e4, 0.68, 0.68, 0.18, 12, sx * 1.18, 0.34, sz * 1.14);
        b.torus(war ? P.accent : 0xd8442f, 0.67, 0.045, sx * 1.18, 0.43, sz * 1.14, H, 0, 0, 12);
        b.gcyl(war ? 0x4ad8ff : 0x9adcf0, 1.7, 0.56, 0.56, 0.035, 10, sx * 1.18, 0.34, sz * 1.14);
        b.cyl(WH, 0.12, 0.14, 0.2, 8, sx * 1.18, 0.35, sz * 1.14);
        for (let rb = 0; rb < 3; rb++) b.box(WH, 1.06, 0.025, 0.1, sx * 1.18, 0.38, sz * 1.14, 0, rb * 1.05 + sx * 0.3, 0);
        b.cyl(chr, 0.032, 0.032, 0.46, 5, sx * 0.52, -0.4, sz * 0.48, 0, 0, sx * -0.12);
        b.cyl(WH, 0.022, 0.022, 0.48, 4, sx * 0.34, -0.42, sz * 0.34);
      }
      b.gball(sx < 0 ? 0xff4a3a : 0x4ae88a, 2.2, 0.065, 0, sx * 1.82, 0.36, 1.14);
    }
    b.cbox(WH, 0.34, 0.24, 0.32, 0, -0.16, 0.78, 0.04);
    b.ball(war ? 0x262a32 : 0xfff4e4, 0.18, 1, 0, -0.18, 0.94);
    b.gball(war ? P.glow : 0xffe08a, 2.4, 0.095, 0, 0, -0.18, 1.09);
    b.cbox(war ? 0x2a2e36 : 0xc8824a, 0.88, 0.62, 0.88, 0, -0.78, 0, 0.05);
    b.cbox(war ? P.metal : 0xfff4e4, 0.92, 0.1, 0.92, 0, -0.5, 0, 0.02);
    b.box(war ? P.accent : 0xff5a8a, 0.92, 0.1, 0.92, 0, -0.78, 0);
    b.box(war ? P.accent : 0xff5a8a, 0.14, 0.66, 0.92, 0, -0.78, 0);
    b.cbox(chr, 0.18, 0.14, 0.06, 0, -0.72, 0.46, 0.02);
  },
  skiff(b, war, P) { // war: the recovery skiff. market: a tea trolley under a balloon
    if (war) {
      const chr = 0x7c8490;
      b.cbox(P.metalD, 1.76, 0.46, 3.16, 0, 0, -0.14, 0.08);
      b.tbox(P.metalD, 1.72, 0.96, 0.46, 0.24, 0.7, 0, 0.02, 1.86, H, 0, 0, 0, -0.09);
      b.cbox(0xe8e4d8, 1.8, 0.32, 1.72, 0, 0.24, -0.36, 0.05);
      b.box(0xd03a3a, 0.94, 0.06, 0.28, 0, 0.41, -0.36);
      b.box(0xd03a3a, 0.28, 0.06, 0.94, 0, 0.41, -0.36);
      b.tbox(P.metal, 1.38, 0.56, 1.04, 0.84, 0.74, 0, 0.5, 1.04, 0, 0, 0, 0, -0.1);
      b.box(WH, 1.12, 0.26, 0.05, 0, 0.54, 1.51, -0.24);
      b.gbox(P.glow, 2.3, 1.02, 0.19, 0.06, 0, 0.54, 1.53, -0.24);
      b.cbox(P.metal, 0.84, 0.1, 0.22, 0, 0.84, 1.02, 0.02);
      for (const s of [1, -1]) {
        b.gbox(s > 0 ? 0xff4a3a : 0x4ad8ff, 2.5, 0.3, 0.09, 0.18, s * 0.24, 0.85, 1.02);
        b.gbox(0x4ad8ff, 2.2, 0.16, 0.08, 2.74, s * 0.9, -0.22, -0.04);
        b.box(chr, 0.05, 0.05, 1.56, s * 0.94, 0.44, -0.36);
        b.cbox(P.metal, 0.36, 0.36, 1.18, s * 1.06, 0.08, -1.08, 0.06);
        b.cyl(WH, 0.16, 0.18, 0.24, 8, s * 1.06, 0.08, -0.44, H);
        b.gcyl(0x4ad8ff, 2.1, 0.12, 0.12, 0.08, 8, s * 1.06, 0.08, -1.7, H);
        b.cbox(0xd03a3a, 0.28, 0.1, 1.18, s * 0.42, 0.42, -0.42, 0.02);
      }
      b.box(chr, 0.1, 0.1, 0.78, 0.68, 0.62, -0.52);
      b.gball(0xffe9a0, 2.3, 0.1, 0, 0, -0.08, 2.28);
    } else {
      b.cbox(0xc8824a, 1.38, 0.12, 2.08, 0, 0, 0, 0.03);
      b.box(0xfff4e4, 1.44, 0.07, 2.14, 0, 0.08, 0);
      for (const s of [-1, 1]) {
        for (let k = -2; k <= 2; k++) b.cone(k % 2 ? 0xfff4e4 : 0xff9ac0, 0.14, 0.22, 4, s * 0.71, -0.06, k * 0.4, Math.PI);
        b.box(0xffd84a, 0.04, 0.04, 1.96, s * 0.64, 0.2, 0);
      }
      b.cbox(0xc8824a, 1.34, 0.1, 2.02, 0, -0.58, 0, 0.03);
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        b.cyl(0x8a5a32, 0.045, 0.045, 0.74, 6, sx * 0.6, -0.26, sz * 0.92);
        b.cyl(WH, 0.16, 0.16, 0.08, 10, sx * 0.62, -0.68, sz * 0.92, 0, 0, H);
        b.cyl(0xffd84a, 0.08, 0.08, 0.1, 6, sx * 0.62, -0.68, sz * 0.92, 0, 0, H);
      }
      b.cyl(0x8a5a32, 0.04, 0.04, 1.24, 6, 0, 0.34, -1.08, 0, 0, H);
      b.ball(0x6fc0e0, 0.36, 2, 0.06, 0.42, 0.34, 1, 0.9, 1);
      b.cyl(0x6fc0e0, 0.055, 0.1, 0.42, 6, 0.44, 0.5, 0.34, 0, 0, -0.9);
      b.torus(0x6fc0e0, 0.14, 0.03, -0.26, 0.44, 0.34, 0, 0, 0, 8);
      b.ball(0xffd84a, 0.075, 0, 0.06, 0.76, 0.34);
      // Tiered pastry stand + teacups
      b.cyl(0xffd84a, 0.03, 0.04, 0.48, 6, -0.24, 0.34, -0.38);
      b.cyl(0xfff4e4, 0.28, 0.28, 0.04, 10, -0.24, 0.26, -0.38);
      b.cyl(0xfff4e4, 0.2, 0.2, 0.04, 10, -0.24, 0.48, -0.38);
      for (const a of [0, 2.1, 4.2]) b.ball(0xff7a9a, 0.065, 0, -0.24 + Math.cos(a) * 0.14, 0.32, -0.38 + Math.sin(a) * 0.14);
      for (const [cx, cz] of [[0.32, -0.28], [0.28, -0.68]]) {
        b.cyl(0xfff4e4, 0.15, 0.15, 0.03, 8, cx, 0.13, cz);
        b.cyl(0xfff4e4, 0.12, 0.09, 0.16, 8, cx, 0.22, cz);
      }
      for (const sx of [-0.46, 0.46]) for (const sz of [-0.56, 0.56]) b.cyl(0x8a5a32, 0.022, 0.022, 1.78, 4, sx * 0.54, 1.02, sz * 0.54, sz * -0.14, 0, sx * 0.14);
      b.torus(0xc8824a, 0.3, 0.04, 0, 1.68, 0, H, 0, 0, 10);
      b.gball(0xffb84a, 2.3, 0.13, 0, 0, 1.82, 0);
      b.ball(0xff7a9a, 0.92, 2, 0, 2.62, 0, 1.02, 1.18, 1.02);
      for (let k = 0; k < 3; k++) b.torus(k % 2 ? 0xfff4e4 : 0xffd84a, 0.82 - Math.abs(k - 1) * 0.14, 0.042, 0, 2.3 + k * 0.33, 0, H, 0, 0, 14);
      for (let i = 0; i < 4; i++) b.torus(i % 2 ? 0xfff4e4 : 0x9adcf0, 0.93, 0.03, 0, 2.62, 0, 0, (i / 4) * Math.PI, 0, 14);
    }
  },
  sled(b, war, P) {
    const hullC = war ? P.metalD : 0x5aa0d8, trimC = war ? P.metal : 0xfff4e4, skiC = war ? P.metal : 0xffd84a;
    const chr = war ? 0x7c8490 : 0xdadce2;
    b.cbox(hullC, 1.62, 0.32, 2.54, 0, 0.32, -0.2, 0.06);
    b.tbox(hullC, 1.58, 0.84, 0.3, 0.36, 0.68, 0, 0.33, 1.42, H, 0, 0, 0, -0.06);
    b.cbox(WH, 0.72, 0.12, 0.1, 0, 0.28, 1.82, 0.02);
    b.tbox(trimC, 1.28, 0.3, 1.02, 0.74, 0.72, 0, 0.55, 0.88);
    b.box(WH, 1.08, 0.26, 0.05, 0, 0.74, 1.25, -0.45);
    b.box(war ? P.glow2 ?? 0x4ad8ff : 0x9adcf0, 1.0, 0.21, 0.06, 0, 0.75, 1.26, -0.45);
    b.cyl(chr, 0.028, 0.028, 0.78, 6, 0, 0.72, 0.72, 0, 0, H);
    for (const s of [1, -1]) {
      b.cbox(skiC, 0.28, 0.18, 3.16, s * 0.94, 0.14, -0.06, 0.04);
      b.tbox(skiC, 0.26, 0.62, 0.16, 0.42, 0.55, s * 0.94, 0.21, 1.76, H, 0, 0, 0, -0.08);
      b.tbox(war ? P.accent : 0xd8442f, 0.06, 0.34, 0.48, 0.5, 0.6, s * 1.02, 0.36, -1.32, 0, 0, s * -0.18, 0, -0.06);
      b.gbox(war ? 0x4ad8ff : 0xffe9a0, 2.2, 0.15, 0.06, 2.5, s * 0.94, 0.03, -0.06);
      b.cyl(chr, 0.048, 0.048, 0.34, 5, s * 0.75, 0.24, 0.76, 0, 0, s * -0.42);
      b.cyl(chr, 0.048, 0.048, 0.34, 5, s * 0.75, 0.24, -0.86, 0, 0, s * -0.42);
    }
    b.cyl(WH, 0.26, 0.32, 0.56, 10, 0, 0.36, -1.52, H);
    b.gcyl(war ? 0x4ad8ff : 0xff9a4a, 2.0, 0.2, 0.2, 0.08, 10, 0, 0.36, -1.82, H);
    b.cyl(war ? P.metal : 0xd8c8a8, 0.34, 0.4, 0.34, 10, 0, 0.65, -0.58);
    b.cbox(war ? P.accent : 0xff7a5a, 0.6, 0.38, 0.68, 0, 0.92, -0.62, 0.05);
    b.tbox(trimC, 0.82, 0.44, 0.08, 0.82, 1.0, 0, 0.98, -0.22, -0.2);
    b.cyl(war ? 0x4a5638 : 0xffd84a, 0.16, 0.16, 0.26, 8, 0.38, 0.92, -0.62, 0, 0, H);
    for (const s of [-0.12, 0.12]) {
      b.cyl(WH, 0.06, 0.07, 1.52, 7, s, 0.94, 0.18, H);
      b.cyl(chr, 0.085, 0.085, 0.38, 7, s, 0.94, -0.05, H);
      b.cyl(war ? P.accent : 0xd8442f, 0.08, 0.08, 0.14, 7, s, 0.94, 0.94, H);
    }
    b.gbox(war ? 0x4ad8ff : 0xffe9a0, 2.0, 0.18, 0.07, 0.05, 0, 1.18, -0.2);
  },
  barge(b, war, P) {
    const hc = war ? 0x3e4650 : 0x3a6a8a, dc = war ? 0x2a2c32 : 0xfff4e4, chr = war ? 0x7c8490 : 0xdadce2;
    b.cbox(WH, 2.06, 0.18, 5.2, 0, -0.14, -0.45, 0.03);
    b.cbox(hc, 2.24, 0.68, 5.4, 0, 0.16, -0.45, 0.06);
    b.tbox(hc, 2.22, 1.48, 0.68, 0.22, 0.68, 0, 0.16, 2.95, H, 0, 0, 0, -0.14);
    b.cbox(dc, 2.34, 0.11, 5.46, 0, 0.54, -0.44, 0.03);
    b.tbox(dc, 2.28, 1.42, 0.1, 0.2, 0.9, 0, 0.56, 2.93, H, 0, 0, 0, -0.08);
    b.cyl(chr, 0.14, 0.16, 0.24, 8, 0, 0.72, 2.86);
    for (const s of [1, -1]) {
      b.box(dc, 0.1, 0.2, 5.22, s * 1.1, 0.66, -0.44);
      for (const z of [-2.7, -0.4, 1.9]) b.cyl(chr, 0.08, 0.1, 0.24, 6, s * 0.94, 0.7, z);
      for (const z of [-1.4, 0.6]) b.torus(war ? 0x1a1c22 : 0xd03a3a, 0.22, 0.055, s * 1.18, 0.38, z, 0, H, 0, 10);
      if (war) b.gbox(P.glow, 1.8, 0.06, 0.1, 5.1, s * 1.15, 0.42, -0.44);
    }
    for (let i = 0; i < 3; i++) {
      const cc = war ? P.metalD : [0xc8824a, 0xe0a04a, 0xb86a3a][i], cx = i % 2 ? 0.28 : -0.28, cz = 1.45 - i * 1.38;
      b.cbox(cc, 1.28, 0.78, 1.14, cx, 0.98, cz, 0.05, 0, i * 0.22, 0);
      b.box(war ? WH : 0x7a4e28, 1.32, 0.08, 1.18, cx, 1.33, cz, 0, i * 0.22, 0);
      b.box(war ? P.accent : 0xffd84a, 1.31, 0.8, 0.08, cx, 0.98, cz, 0, i * 0.22, 0);
    }
    b.cbox(war ? 0x1e222a : 0xd03a3a, 1.56, 1.06, 1.28, 0, 1.12, -2.42, 0.05);
    b.cbox(dc, 1.72, 0.12, 1.46, 0, 1.68, -2.4, 0.03);
    b.cyl(WH, 0.12, 0.15, 0.82, 8, -0.48, 2.0, -2.76);
    b.cyl(war ? P.accent : 0xffd84a, 0.14, 0.14, 0.12, 8, -0.48, 2.24, -2.76);
    for (const s of [-1, 1]) {
      b.box(war ? 0x14161c : 0xbfefff, 0.05, 0.34, 0.76, s * 0.78, 1.34, -2.42);
      b.gball(s < 0 ? 0xff4a3a : 0x4ae88a, 2.0, 0.065, 0, s * 0.86, 1.72, -2.1);
    }
    if (war) b.gbox(P.glow, 2.2, 1.08, 0.22, 0.06, 0, 1.34, -1.78);
    else { b.box(0xbfefff, 1.1, 0.36, 0.06, 0, 1.34, -1.78); b.torus(0xfff4e4, 0.2, 0.045, 0.8, 1.15, -2.42, 0, H, 0, 10); }
  },
  rowboat(b, war, P) {
    const hc = war ? 0x48505a : 0xffd84a, gun = war ? 0x30323a : 0xc8583a, chr = war ? 0x7c8490 : 0xdadce2;
    b.cbox(hc, 1.24, 0.38, 2.12, 0, 0.1, -0.32, 0.05);
    b.tbox(hc, 1.22, 1.08, 0.38, 0.14, 0.62, 0, 0.1, 1.24, H, 0, 0, 0, -0.09);
    b.cbox(gun, 1.3, 0.075, 2.16, 0, 0.33, -0.3, 0.02);
    b.tbox(gun, 1.26, 1.04, 0.075, 0.14, 0.9, 0, 0.35, 1.22, H, 0, 0, 0, -0.06);
    for (const z of [-0.92, -0.12, 0.62]) b.box(war ? P.metalD : 0x9a6638, 1.1, 0.065, 0.25, 0, 0.24, z);
    for (let k = -2; k <= 2; k++) b.box(gun, 1.06, 0.03, 0.05, 0, -0.02, -0.9 + k * 0.45);
    for (const s of [1, -1]) {
      b.torus(chr, 0.055, 0.018, s * 0.62, 0.4, 0.0, 0, 0, 0, 6);
      b.cyl(war ? P.metal : 0x8a5a32, 0.035, 0.035, 1.68, 6, s * 1.04, 0.36, 0.0, 0, s * 0.28, H + s * -0.24);
      b.box(war ? P.metal : 0xc8824a, 0.44, 0.032, 0.17, s * 1.74, 0.18, -0.22, 0, s * 0.28, s * -0.24);
    }
    b.torus(0xd8b47a, 0.13, 0.03, 0, 0.3, 1.08, H, 0, 0, 8);
    if (war) {
      b.cbox(P.metalD, 0.66, 0.5, 0.66, 0, 0.58, -0.38, 0.05);
      b.gbox(P.glow, 2.4, 0.36, 0.1, 0.05, 0, 0.68, -0.04);
      b.cbox(WH, 0.32, 0.46, 0.36, 0, 0.34, -1.44, 0.04);
      b.cyl(chr, 0.08, 0.1, 0.22, 7, 0, 0.1, -1.58, H);
    } else {
      b.ball(0xf2d6a0, 0.23, 1, 0, 0.9, -0.35);
      b.cbox(0x4aa0d8, 0.48, 0.48, 0.38, 0, 0.55, -0.35, 0.05);
      b.cyl(0xfff4e4, 0.34, 0.3, 0.07, 10, 0, 1.1, -0.35);
      b.torus(0xd03a3a, 0.22, 0.025, 0, 1.12, -0.35, H, 0, 0, 10);
      b.cyl(0x8a5a32, 0.025, 0.025, 0.32, 5, 0, 0.52, 1.58);
      b.gball(0xffe9a0, 2.1, 0.1, 0, 0, 0.68, 1.64);
    }
  },
  launch(b, war, P) {
    const hc = war ? 0x3e4650 : 0xfff4e4, ac = war ? P.accent : 0x3aa0c0, chr = war ? 0x7c8490 : 0xdadce2;
    b.cbox(hc, 1.66, 0.58, 3.52, 0, 0.15, -0.42, 0.06);
    b.tbox(hc, 1.64, 1.4, 0.58, 0.16, 0.62, 0, 0.15, 2.0, H, 0, 0, 0, -0.13);
    b.box(ac, 1.72, 0.12, 3.58, 0, 0.33, -0.4);
    b.tbox(ac, 1.68, 1.36, 0.1, 0.16, 0.85, 0, 0.37, 1.98, H, 0, 0, 0, -0.1);
    for (const s of [-1, 1]) {
      b.box(chr, 0.04, 0.04, 1.12, s * 0.58, 0.64, 1.12, 0, s * -0.22, 0);
      b.cyl(chr, 0.025, 0.025, 0.24, 5, s * 0.68, 0.52, 0.64);
      b.cyl(chr, 0.025, 0.025, 0.24, 5, s * 0.44, 0.54, 1.62);
      b.torus(war ? WH : 0xff5a5a, 0.19, 0.045, s * 0.67, 0.78, -0.62, 0, H, 0, 10);
      b.gball(s < 0 ? 0xff4a3a : 0x4ae88a, 2.0, 0.06, 0, s * 0.68, 1.32, -0.1);
    }
    b.tbox(war ? P.metalD : ac, 1.26, 0.78, 1.58, 0.88, 0.82, 0, 0.88, -0.52);
    b.box(war ? 0x14161c : 0xbfefff, 1.14, 0.32, 0.06, 0, 0.98, 0.24, -0.24);
    b.box(war ? 0x14161c : 0xbfefff, 1.28, 0.28, 0.96, 0, 1.0, -0.55);
    b.cbox(hc, 1.36, 0.1, 1.7, 0, 1.3, -0.53, 0.03);
    b.cyl(war ? P.metal : 0x8a5a32, 0.04, 0.045, 1.08, 6, 0, 1.84, -1.02);
    b.cbox(WH, 0.38, 0.5, 0.44, 0, 0.3, -2.28, 0.04);
    b.cyl(chr, 0.1, 0.13, 0.24, 8, 0, 0.08, -2.44, H);
    if (war) {
      b.gbox(0xff4a3a, 2.6, 0.2, 0.18, 0.2, 0, 2.38, -1.02);
      b.gball(0xffe9a0, 2.2, 0.12, 0, 0, 1.44, 0.22);
    } else {
      b.box(0xff5a5a, 0.52, 0.3, 0.03, 0.28, 2.14, -1.02);
      b.cbox(0xfff4e4, 0.94, 0.22, 0.46, 0, 0.56, -1.68, 0.04);
    }
  },
  ferry(b, war, P) {
    const hc = war ? 0x3e4650 : 0x8a5a32, dc = war ? 0x30323a : 0xe8c890, rail = war ? P.metal : 0xfff4e4;
    const chr = war ? 0x7c8490 : 0xdadce2;
    b.cbox(WH, 4.42, 0.2, 7.36, 0, -0.18, 0, 0.04);
    b.cbox(hc, 4.66, 0.62, 7.62, 0, 0.12, 0, 0.08);
    b.cbox(dc, 4.46, 0.12, 7.28, 0, 0.47, 0, 0.03);
    for (let k = -2; k <= 2; k++) b.box(WH, 0.05, 0.025, 6.8, k * 0.72, 0.535, 0);
    for (const ez of [-3.74, 3.74]) {
      b.tbox(war ? P.metalD : 0xc89a62, 3.64, 0.11, 0.58, 0.88, 1, 0, 0.5, ez, ez > 0 ? 0.16 : -0.16);
      for (let k = -2; k <= 2; k++) b.box(war ? 0xe9b22a : rail, 0.44, 0.035, 0.11, k * 0.68, 0.56, ez);
    }
    for (const s of [1, -1]) {
      b.box(rail, 0.14, 0.12, 6.44, s * 2.2, 1.24, 0);
      b.box(rail, 0.1, 0.08, 6.44, s * 2.2, 0.88, 0);
      for (let i = -2; i <= 2; i++) b.box(rail, 0.12, 0.84, 0.12, s * 2.2, 0.88, i * 1.56);
      for (const ez of [-3.35, 3.35]) b.cyl(chr, 0.09, 0.11, 0.26, 6, s * 1.98, 0.64, ez);
      for (const z of [-2.1, 0, 2.1]) b.cyl(WH, 0.38, 0.38, 0.28, 10, s * 2.48, 0.28, z, 0, 0, H);
      for (const z of [-1.2, 1.1]) b.torus(0xd03a3a, 0.25, 0.058, s * 2.28, 0.96, z, 0, H, 0, 10);
    }
    if (!war) {
      b.cbox(0xfff4e4, 1.92, 0.26, 3.24, -1.02, 0.65, 0.4, 0.04);
      b.cbox(0xc8824a, 1.78, 0.32, 0.14, -1.02, 0.92, 0.4, 0.02);
    }
    b.cbox(war ? P.metalD : 0xd03a3a, 1.66, 1.58, 1.38, 1.3, 1.25, -2.9, 0.06);
    b.cbox(rail, 1.84, 0.12, 1.56, 1.3, 2.08, -2.9, 0.03);
    b.box(war ? 0x14161c : 0xbfefff, 1.68, 0.44, 0.96, 1.3, 1.58, -2.84);
    b.box(rail, 1.7, 0.06, 0.98, 1.3, 1.58, -2.84);
    b.cyl(war ? P.metal : 0x2a2224, 0.2, 0.26, 1.08, 8, 1.3, 2.56, -3.22);
    b.cyl(war ? P.accent : 0xd03a3a, 0.22, 0.22, 0.16, 8, 1.3, 2.9, -3.22);
    for (const s of [-1, 1]) b.gball(s < 0 ? 0xff4a3a : 0x4ae88a, 2.0, 0.08, 0, 1.3 + s * 0.88, 2.14, -2.4);
    if (war) b.gbox(P.glow, 2.4, 0.26, 0.2, 0.26, -1.6, 0.94, -3.3);
    else b.gball(0xffe9a0, 2.2, 0.18, 1, 1.3, 2.28, -2.18);
  },
  gondola(b, war, P) {
    const bodyC = war ? P.metalD : 0xd03a3a, trimC = war ? P.metal : 0xfff4e4, chr = war ? 0x7c8490 : 0xdadce2;
    b.cbox(WH, 3.1, 0.14, 3.1, 0, -0.06, 0, 0.04);
    b.cbox(bodyC, 3.04, 0.22, 3.04, 0, 0.08, 0, 0.05);
    b.cbox(bodyC, 2.96, 0.48, 2.96, 0, 0.38, 0, 0.04);
    b.box(war ? P.accent : 0xffd84a, 3.02, 0.1, 3.02, 0, 0.62, 0);
    for (const sx of [1, -1]) for (const sz of [1, -1]) b.cbox(trimC, 0.14, 1.2, 0.14, sx * 1.4, 0.72, sz * 1.4, 0.02);
    for (const s of [1, -1]) {
      b.box(trimC, 0.11, 0.1, 2.94, s * 1.4, 1.28, 0);
      b.box(trimC, 2.94, 0.1, 0.11, 0, 1.28, s * 1.4);
      b.box(war ? 0x14161c : 0xbfefff, 0.04, 0.56, 2.62, s * 1.42, 0.94, 0);
      b.box(trimC, 0.07, 0.6, 0.08, s * 1.43, 0.94, 0);
      b.cbox(war ? P.metal : 0xc8824a, 0.36, 0.1, 2.2, s * 1.1, 0.44, 0, 0.02);
    }
    b.box(war ? P.metal : 0x8a5a32, 0.16, 3.48, 0.16, 0, 2.96, -1.4);
    b.box(war ? P.metal : 0x8a5a32, 0.12, 1.62, 0.12, 0, 4.06, -0.7, 0.68, 0, 0);
    b.tbox(war ? P.accent : 0xffd84a, 3.26, 0.24, 3.26, 0.84, 0.84, 0, 4.72, 0);
    b.cbox(trimC, 1.24, 0.16, 1.24, 0, 4.9, 0, 0.03);
    for (const z of [-0.42, 0.42]) {
      b.cyl(WH, 0.25, 0.25, 0.15, 10, 0, 5.08, z, 0, 0, H);
      b.cyl(chr, 0.11, 0.11, 0.18, 6, 0, 5.08, z, 0, 0, H);
    }
    b.cbox(war ? P.metal : 0x8a5a32, 0.44, 0.32, 1.24, 0, 5.02, 0, 0.04);
    if (war) b.gbox(P.glow, 2.4, 0.22, 0.22, 0.22, 1.4, 1.36, 1.4);
    else b.gball(0xffe9a0, 2.0, 0.15, 0, 0, 4.5, 0);
  },
  pylon(b, war, P) {
    const baseC = war ? P.accent : 0xd03a3a, colC = war ? P.metalD : 0x8a5a32, braceC = war ? P.metal : 0xc89a62;
    b.cbox(WH, 1.56, 0.18, 1.56, 0, 0.09, 0, 0.03);
    b.cbox(baseC, 1.36, 0.34, 1.36, 0, 0.3, 0, 0.05);
    b.tbox(colC, 0.66, 6.1, 0.66, 0.66, 0.66, 0, 3.35, 0);
    for (let y = 1.3; y <= 5.3; y += 1.0) {
      b.box(braceC, 0.72, 0.08, 0.72, 0, y, 0);
      b.box(braceC, 0.06, 0.96, 0.68, 0, y + 0.48, 0, 0.56, 0, 0);
    }
    b.cbox(war ? P.metal : 0xfff4e4, 1.88, 0.34, 0.72, 0, 6.32, 0, 0.04);
    for (const s of [-1, 1]) {
      b.box(braceC, 0.1, 0.72, 0.1, s * 0.56, 5.92, 0, 0, 0, s * -0.48);
      b.cyl(WH, 0.25, 0.25, 0.15, 10, s * 0.76, 6.48, 0, 0, 0, H);
      b.cyl(0xdadce2, 0.11, 0.11, 0.18, 6, s * 0.76, 6.48, 0, 0, 0, H);
    }
    b.gball(war ? 0xff4a3a : 0xffe9a0, 2.2, 0.1, 0, 0, 6.62, 0);
  },
  scooter(b, war, P) { // a civilian on a scooter (market) / an automated hauler (war)
    if (war) {
      b.cbox(WH, 1.76, 0.46, 2.96, 0, 0.26, 0, 0.08);
      b.cbox(P.metalD, 1.54, 0.86, 2.62, 0, 0.78, -0.04, 0.08);
      b.tbox(P.metal, 1.48, 0.54, 0.58, 0.84, 0.76, 0, 0.82, 1.18, 0, 0, 0, 0, -0.08);
      for (const s of [-1, 1]) {
        for (let k = -1; k <= 1; k++) {
          b.axle(0x282c36, 0.24, 0.2, 10, s * 0.86, 0.24, k * 0.88);
          b.axle(P.metal, 0.12, 0.23, 6, s * 0.86, 0.24, k * 0.88);
        }
        for (let i = 0; i < 3; i++) b.box(P.metal, 0.06, 0.58, 0.08, s * 0.79, 0.82, -0.9 + i * 0.65);
      }
      for (let k = 0; k < 5; k++) b.box(k % 2 ? WH : 0xe9b22a, 0.3, 0.14, 0.05, -0.6 + k * 0.3, 0.28, 1.5);
      b.box(P.accent, 1.58, 0.14, 0.52, 0, 0.96, 0.82);
      b.gbox(P.glow, 2.4, 0.88, 0.14, 0.06, 0, 0.86, 1.48);
      b.cyl(P.metal, 0.22, 0.26, 0.14, 8, 0, 1.28, 0.72);
      b.cyl(P.metal, 0.03, 0.04, 0.85, 5, -0.55, 1.58, -0.9);
      b.gball(P.glow, 2.2, 0.085, 0, -0.55, 2.02, -0.9);
      return;
    }
    wheel(b, 0.3, 0.16, 0, 0.76); wheel(b, 0.3, 0.16, 0, -0.76);
    b.cbox(0x6fc0e0, 0.44, 0.18, 1.36, 0, 0.4, 0, 0.05);
    b.tbox(0x6fc0e0, 0.5, 0.74, 0.24, 0.75, 0.8, 0, 0.76, 0.62, -0.16);
    b.cbox(0x6fc0e0, 0.34, 0.16, 0.42, 0, 0.38, 0.8, 0.05);
    b.cbox(0x6fc0e0, 0.54, 0.38, 0.64, 0, 0.55, -0.58, 0.08);
    b.cbox(0x3a2e2a, 0.38, 0.12, 0.54, 0, 0.76, -0.34, 0.04);
    b.cyl(0xd8dce4, 0.035, 0.035, 0.84, 6, 0, 1.14, 0.58, 0, 0, H);
    for (const s of [-1, 1]) {
      b.cyl(0xd8dce4, 0.016, 0.016, 0.18, 4, s * 0.36, 1.24, 0.58, 0, 0, s * -0.24);
      b.ball(0xfff4e4, 0.045, 0, s * 0.41, 1.32, 0.58, 1.1, 0.85, 0.45);
    }
    b.cyl(0xd8dce4, 0.12, 0.14, 0.1, 8, 0, 1.06, 0.7, H);
    b.gball(0xffe9a0, 2.0, 0.1, 0, 0, 1.06, 0.76);
    b.cbox(0xff7a5a, 0.42, 0.54, 0.34, 0, 1.02, -0.2, 0.06, 0.1);
    b.ball(0xf2d6a0, 0.21, 1, 0, 1.48, -0.18);
    b.ball(0xfff4e4, 0.24, 1, 0, 1.56, -0.22, 1, 0.74, 1.04);
    b.cbox(0xc8824a, 0.54, 0.44, 0.52, 0, 0.88, -0.82, 0.04);
    b.box(0xd8442f, 0.56, 0.07, 0.54, 0, 0.9, -0.82);
  },
  icevan(b, war, P) {
    for (const s of [1, -1]) {
      wheel(b, 0.36, 0.2, s * 0.9, 1.1); wheel(b, 0.36, 0.2, s * 0.9, -1.1);
      b.cbox(0xfffbe8, 0.12, 0.24, 0.84, s * 0.94, 0.48, 1.1, 0.04);
      b.cbox(0xfffbe8, 0.12, 0.24, 0.84, s * 0.94, 0.48, -1.1, 0.04);
      b.cbox(0xd8dce4, 0.06, 0.18, 0.1, s * 1.02, 1.48, 1.38, 0.02);
      b.gball(0xffe9a8, 1.8, 0.11, 0, s * 0.64, 0.82, 1.65);
      b.gbox(0xff4a3a, 2.0, 0.18, 0.1, 0.05, s * 0.66, 0.78, -1.83);
    }
    b.cbox(0xfff4e4, 1.82, 1.48, 2.74, 0, 1.24, -0.44, 0.08);
    b.tbox(0xfff4e4, 1.78, 1.38, 0.78, 0.9, 0.82, 0, 1.18, 1.24, 0, 0, 0, 0, -0.08);
    b.box(0xff9ac0, 1.86, 0.4, 3.44, 0, 0.72, -0.1);
    b.cbox(0x2a2622, 0.78, 0.24, 0.05, 0, 0.78, 1.62, 0.02);
    for (let k = -1; k <= 1; k++) b.box(0xd8dce4, 0.68, 0.025, 0.06, 0, 0.78 + k * 0.06, 1.63);
    b.cbox(0xd8dce4, 1.88, 0.16, 0.16, 0, 0.48, 1.68, 0.03);
    b.cbox(0xd8dce4, 1.88, 0.16, 0.16, 0, 0.48, -1.84, 0.03);
    b.box(0xbfefff, 1.52, 0.52, 0.06, 0, 1.5, 1.56, -0.2);
    b.box(0xbfefff, 0.06, 0.6, 1.34, 0.92, 1.46, -0.34);
    b.cbox(0xfffbe8, 0.32, 0.07, 1.46, 1.05, 1.16, -0.34, 0.02);
    for (let k = 0; k < 4; k++) b.box(k % 2 ? 0xfff4e4 : 0xff9ac0, 0.56, 0.06, 0.38, 1.2, 1.9, -0.9 + k * 0.38, 0, 0, -0.3);
    b.cone(0xffd84a, 0.18, 0.38, 8, 0.62, 2.12, 0.88, -H);
    b.cone(0xe0a04a, 0.36, 0.82, 10, 0, 2.48, -0.44, Math.PI, 0, 0.18);
    b.ball(0xfff4e4, 0.42, 1, -0.06, 3.04, -0.44);
    b.ball(0xff9ac0, 0.32, 1, -0.1, 3.38, -0.44);
    b.box(0xc88a4a, 0.08, 0.44, 0.16, 0.14, 3.44, -0.42, 0, 0, -0.42);
    b.ball(0xff5a8a, 0.14, 1, -0.12, 3.68, -0.44);
  },
  milkfloat(b, war, P) {
    for (const s of [1, -1]) {
      wheel(b, 0.3, 0.18, s * 0.8, 1.0); wheel(b, 0.3, 0.18, s * 0.8, -1.0);
      b.cbox(0xd8dce4, 0.06, 0.16, 0.1, s * 0.9, 1.52, 1.36, 0.02);
      b.gball(0xffe9a8, 1.8, 0.1, 0, s * 0.56, 0.88, 1.62);
      b.gbox(0xff4a3a, 2.0, 0.16, 0.09, 0.05, s * 0.58, 0.62, -1.63);
      b.box(0xd8dce4, 0.04, 0.04, 2.0, s * 0.76, 1.08, -0.52);
    }
    b.cbox(0x2a2622, 1.36, 0.18, 2.8, 0, 0.42, -0.1, 0.03);
    b.cbox(0x9adcf0, 1.64, 0.26, 3.24, 0, 0.6, 0, 0.05);
    b.cbox(0xfff4e4, 1.68, 0.14, 0.14, 0, 0.54, 1.64, 0.03);
    b.cbox(0xfff4e4, 1.68, 0.14, 0.14, 0, 0.54, -1.64, 0.03);
    b.tbox(0xfff4e4, 1.6, 1.32, 0.96, 0.9, 0.84, 0, 1.36, 1.1);
    b.box(0xbfefff, 1.38, 0.5, 0.06, 0, 1.56, 1.56, -0.14);
    b.cbox(0xffd84a, 1.42, 0.08, 0.16, 0, 1.88, 1.5, 0.02);
    b.cbox(0x9adcf0, 1.72, 0.12, 3.34, 0, 2.06, 0, 0.04);
    for (const sx of [1, -1]) for (const z of [-1.52, -0.46]) b.box(0xfff4e4, 0.08, 1.32, 0.08, sx * 0.74, 1.4, z);
    for (let i = 0; i < 3; i++) {
      b.cbox(0xc8824a, 1.32, 0.36, 0.52, 0, 0.91, 0.2 - i * 0.62, 0.03);
      for (const sx of [-0.42, 0, 0.42]) {
        b.cyl(0xfffbe8, 0.09, 0.11, 0.34, 8, sx, 1.26, 0.2 - i * 0.62);
        b.cyl(0xd8442f, 0.095, 0.095, 0.04, 8, sx, 1.44, 0.2 - i * 0.62);
      }
    }
    b.cyl(0xd8dce4, 0.18, 0.2, 0.52, 10, 0, 0.98, -1.38);
    b.cyl(0xd8dce4, 0.12, 0.18, 0.12, 10, 0, 1.28, -1.38);
  },
  truckgun(b, war, P) {
    const chr = war ? 0x7c8490 : 0xdadce2, baseC = war ? P.metal : 0xfff4e4, breechC = war ? P.metalD : 0xff7a5a;
    b.cyl(WH, 0.66, 0.72, 0.14, 12, 0, 0.07, 0);
    b.cyl(baseC, 0.52, 0.62, 0.38, 12, 0, 0.3, 0);
    b.torus(war ? P.accent : 0xffd84a, 0.54, 0.035, 0, 0.48, 0, H, 0, 0, 12);
    b.tbox(breechC, 0.98, 0.7, 1.22, 0.84, 0.88, 0, 0.82, -0.08);
    for (const s of [-1, 1]) {
      b.cbox(war ? 0x4a5638 : 0xffd84a, 0.3, 0.44, 0.62, s * 0.64, 0.82, -0.06, 0.04);
      b.cyl(chr, 0.055, 0.065, 0.58, 6, s * 0.36, 0.58, 0.24, 0.52);
      b.cyl(WH, 0.04, 0.04, 0.34, 5, s * 0.28, 0.92, -0.78, 0.32);
    }
    for (const s of [-0.18, 0.18]) {
      b.cyl(war ? 0x14161c : 0xffd84a, 0.085, 0.105, 1.98, 8, s, 0.9, 1.3, H);
      b.cyl(chr, 0.125, 0.125, 0.72, 8, s, 0.9, 0.82, H);
      for (let k = 0; k < 3; k++) b.torus(WH, 0.128, 0.018, s, 0.9, 0.6 + k * 0.22, 0, 0, 0, 8);
      b.cyl(war ? P.accent : 0xd8442f, 0.135, 0.12, 0.24, 8, s, 0.9, 2.26, H);
    }
    if (!war) {
      b.cyl(0x9adcf0, 0.32, 0.28, 0.36, 10, 0, 1.34, -0.18);
      for (const [px, pz] of [[-0.1, -0.16], [0.1, -0.22], [0, -0.08]]) b.ball(0xfffbe8, 0.11, 0, px, 1.54, pz);
    }
    b.tbox(war ? P.accent : 0x5aa878, 1.44, 0.94, 0.1, 0.82, 1, 0, 0.96, 0.52, -0.22);
    b.cbox(WH, 0.48, 0.22, 0.16, 0, 1.24, 0.48, 0.02, -0.22);
    b.gbox(war ? P.glow : 0x9ae8ff, 1.9, 0.4, 0.15, 0.18, 0, 1.24, 0.49, -0.22);
  },
  truckleg(b, war, P) {
    const chr = war ? 0x7c8490 : 0xdadce2;
    b.cbox(WH, 0.28, 0.28, 0.24, 0, 0.02, 0.12, 0.03);
    b.cbox(war ? P.metal : 0xfff4e4, 0.22, 0.22, 0.92, 0, 0, 0.52, 0.03);
    b.cyl(chr, 0.075, 0.075, 0.56, 8, 0, 0, 1.06, H);
    b.cyl(WH, 0.055, 0.055, 0.22, 6, 0, -0.06, 1.32);
    b.cyl(war ? P.accent : 0xffd84a, 0.36, 0.42, 0.12, 10, 0, -0.14, 1.32);
    b.box(WH, 0.52, 0.04, 0.12, 0, -0.08, 1.32);
  },
  cart(b, war, P) {
    const chr = war ? 0x7c8490 : 0xdadce2;
    for (const s of [1, -1]) {
      wheel(b, 0.34, 0.16, s * 0.76, 0.62);
      wheel(b, 0.34, 0.16, s * 0.76, -0.62);
      b.box(WH, 0.08, 0.12, 1.64, s * 0.62, 0.46, 0);
      b.box(war ? P.metal : 0x8a5a32, 0.09, 0.22, 2.04, s * 0.74, 0.84, 0);
      for (const z of [-0.9, 0, 0.9]) b.box(chr, 0.11, 0.28, 0.08, s * 0.75, 0.82, z);
    }
    b.cbox(war ? P.metalD : 0xc8824a, 1.56, 0.2, 2.08, 0, 0.64, 0, 0.04);
    b.box(war ? P.metal : 0x8a5a32, 1.48, 0.22, 0.08, 0, 0.84, 0.98);
    for (const s of [-0.46, 0.46]) b.cyl(war ? P.metal : 0x8a5a32, 0.045, 0.045, 1.16, 6, s, 0.92, -1.42, -0.52);
    b.cyl(war ? P.metal : 0x8a5a32, 0.05, 0.05, 1.08, 6, 0, 1.22, -1.88, 0, 0, H);
    for (const s of [-0.32, 0.32]) b.cyl(WH, 0.062, 0.062, 0.24, 6, s, 1.22, -1.88, 0, 0, H);
    if (war) {
      for (const [x, z] of [[0.36, 0.42], [-0.36, 0.42], [0, -0.38]]) {
        b.cyl(0x8a2a22, 0.34, 0.34, 0.92, 10, x, 1.2, z);
        b.cyl(WH, 0.26, 0.32, 0.08, 10, x, 1.68, z);
        for (const hy of [0.96, 1.44]) b.cyl(0xffd84a, 0.355, 0.355, 0.08, 10, x, hy, z);
      }
      b.cbox(WH, 0.38, 0.22, 0.32, 0, 1.72, 0.08, 0.03);
      b.gbox(0x2ee6ff, 2.2, 0.24, 0.08, 0.05, 0, 1.74, -0.09);
      b.gball(0xff4a3a, 2.6, 0.13, 0, 0, 1.94, 0.08);
    } else {
      b.cyl(0xffd84a, 0.82, 0.86, 0.08, 14, 0, 0.78, 0);
      b.cyl(0xfff4e4, 0.72, 0.72, 0.48, 14, 0, 1.04, 0);
      b.torus(0xff9ac0, 0.72, 0.05, 0, 1.28, 0, H, 0, 0, 14);
      b.cyl(0xfff4e4, 0.48, 0.5, 0.42, 12, 0, 1.52, 0);
      b.torus(0xff9ac0, 0.49, 0.042, 0, 1.73, 0, H, 0, 0, 12);
      b.cyl(0xff9ac0, 0.28, 0.3, 0.28, 10, 0, 1.88, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4, cx = Math.cos(a) * 0.38, cz = Math.sin(a) * 0.38;
        b.cyl(0xfffbe8, 0.025, 0.025, 0.22, 5, cx, 1.84, cz);
        b.gball(0xffd84a, 2.0, 0.045, 0, cx, 1.98, cz);
      }
      b.ball(0xd03a3a, 0.15, 1, 0, 2.1, 0);
    }
  },
};

// A polyline to follow: pos(u) with heading.
function mkPath(pts) { const acc = [0]; let len = 0; for (let i = 0; i + 1 < pts.length; i++) { len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); acc.push(len); } return { pts, acc, len }; }
function pathAt(P, u, out) { u = Math.max(0, Math.min(P.len, u)); let k = 0; while (k < P.acc.length - 2 && P.acc[k + 1] < u) k++; const a = P.pts[k], c = P.pts[k + 1] || a, f = (u - P.acc[k]) / Math.max(1e-4, P.acc[k + 1] - P.acc[k]); out.x = a[0] + (c[0] - a[0]) * f; out.z = a[1] + (c[1] - a[1]) * f; out.yaw = Math.atan2(c[0] - a[0], c[1] - a[1]); return out; }

export class FriendlyVehicles {
  /** @type {any} */ ferry = null;
  /** @type {any} */ cable = null;
  /** @type {any[] | null} */ kitTraffic = null;
  /** @type {any[]} */ traffic = [];
  /** @type {any} */ truck = null;
  /** @type {any} */ amb = null;
  /** @type {any} */ wing = null;
  /** @type {any} */ inp = null;
  /** @type {boolean} */ _warned = false;
  /** @type {any[]} */ fleet = [];
  /** @type {any[]} */ bodies = [];
  /** @type {number} */ nBoats = 0;
  /** @type {number} */ _scan = 0;
  /** @type {boolean} */ _tip = false;
  /** @type {boolean} */ _ambDone = false;
  /** @type {any} */ side = null;

  constructor(game) {
    this.g = game; this.W = game.world; this.war = !!(this.W && this.W.horror); this.P = this.W.pal; /** @type {any[]} */ this.meshes = []; /** @type {any[]} */ this.mach = []; this.t = 0; this.ready = false;
    /** @type {any[]} */ this.targetsList = []; /** @type {any} */ this.ride = null; this.supplyCd = 8; this.supplyLeft = FRIENDLY.supply.uses; /** @type {any[]} */ this.flights = []; this.wing = null; /** @type {any[]} */ this.woken = [];
    /** @type {Vehicle[]} */ this.kit = []; // vehicles built from the shared kit (vehkit.js): traffic and the gun truck's chassis
    game.vehFriendly = this;
  }
  tx(a) { return a[this.war ? 1 : 0]; }
  mk(kind, shadow = false) { const b = new Builder(this.P); MODELS[kind](b, this.war, this.P); const m = b.build(undefined, { shadow }); m.userData.keepOutside = true; this.g.scene.add(m); this.meshes.push(m); return m; }
  machine(o) {
    const C = this.g.content; if (!C) return null;
    const col = this.war ? 0x2ee6ff : 0x5ec8e8;
    o.ring = C.marker(o.x, o.z, o.rr || 2.2, col, 0.35);
    o.ready = o.ready || (() => true);
    const prevUpd = o.update;
    if (C.addLabel && o.label) {
      o.tag = C.addLabel(o.x, o.z, o.rr || 2.2, 2.5, [o.label[0], o.label[1]], col);
    }
    o.update = (dt) => {
      if (prevUpd) prevUpd(dt);
      if (o.tag) {
        if (o.gone && o.gone()) { o.tag.live = false; return; }
        o.tag.x = o.x; o.tag.z = o.z;
        const st = o.state ? o.state() : '';
        if (o._lastSt !== st) {
          o._lastSt = st;
          o.tag.label[0] = o.label[0] + (st ? ' · ' + st : '');
          o.tag.label[1] = o.label[1] + (st ? ' · ' + st : '');
        }
      }
    };
    C.machines.push(o); this.mach.push(o); return o;
  }
  safe(fn) { try { fn(); } catch (e) { if (!this._warned) { this._warned = true; report('vehFriendly:tick', e); } } }
  _fleet(v) { try { vehiclesOf(this.g).add(v); (this.fleet || (this.fleet = [])).push(v); } catch (e) { report('vehFriendly:fleet', e); /* kit absent */ } }
  load() { let n = 0; if (this.amb && this.amb.alive) n += FRIENDLY.ambulance.load; if (this.truck) n += FRIENDLY.truck.load; return n; }
  targets(out) { for (const t of this.targetsList) if (t.alive) out.push(t); }
  _body(o) { const b = new Solid(this.g, o); (this.bodies || (this.bodies = [])).push(b); return b; } // a solid hull for a vehicle that is not built on the kit (vehkitjs Solid)

  _init() {
    this.ready = true; const g = this.g;
    this.safe(() => {
      const dm = this.mk('drone'); dm.visible = false; this._dronePool = [dm];
      const sm = this.mk('skiff'); sm.visible = false; this._skiff = sm;
      if (this.W && this.W.half >= FRIENDLY.wing.minHalf) { const wm = this.mk('sled', true); wm.visible = false; this._sled = wm; }
    });
    this.safe(() => this._boats()); this.safe(() => this._ferry()); this.safe(() => this._cable()); this.safe(() => this._traffic());
    this.safe(() => this._truck());
    if (!this.war) { const od = g.onEnemyDeath; if (od && !g._vfDeath) { g._vfDeath = true; g.onEnemyDeath = (e) => { if (e && e.mech && !(e.def && e.def.swarm) && this.woken.length < 12) this.woken.push({ x: e.x, z: e.z }); return od.call(g, e); }; } }
  }

  // ---- 32: boats on the lanes (the water code already moves whatever sits in its boat list) ----
  _boats() {
    const WLf = this.W.waterLife; if (!WLf || !WLf.boats) return; const kinds = ['barge', 'rowboat', 'launch'], extra = [];
    WLf.boats.forEach((b, i) => {
      const old = b.m, kind = kinds[i % 3], m = this.mk(kind); this.meshes.pop(); // the water code owns and frees it from here
      if (old) { old.traverse((/** @type {any} */ q) => q.geometry && q.geometry.dispose()); this.g.scene.remove(old); }
      b.m = m; b.kind = kind; b.v = FRIENDLY.boats.speeds[i % 3]; this.nBoats = (this.nBoats || 0) + 1;
      if (b.len > 60) for (let k = 1; k < 3; k++) { const m2 = this.mk(kinds[(i + k) % 3]); this.meshes.pop(); extra.push({ m: m2, L: b.L, acc: b.acc, len: b.len, u: (b.u + (b.len * k) / 3) % b.len, v: b.v, kind: kinds[(i + k) % 3] }); this.nBoats++; } // same pace on one lane, so they never run through each other
    });
    for (const e of extra) WLf.boats.push(e);
  }

  // ---- 32: a ferry between two landings, on a schedule; step aboard with G while it is tied up ----
  _ferry() {
    const W = this.W, g = this.g; if (W.waterY == null || !W.sdLand) return; const F = FRIENDLY.ferry, WL = W.waterY;
    const stops = [];
    const add = (x, z, nx, nz) => { // nx,nz points from the land to the water
      let land = null, wat = null; for (let d = 1.5; d <= 6 && !land; d += 0.75) if (W.inside(x - nx * d, z - nz * d) && W.sdLand(x - nx * d, z - nz * d) > 1.2) land = { x: x - nx * d, z: z - nz * d };
      for (let d = 4; d <= 9 && !wat; d += 1) if (W.sdLand(x + nx * d, z + nz * d) < -3) wat = { x: x + nx * d, z: z + nz * d };
      if (land && wat) stops.push({ land, wat, nx, nz });
    };
    for (const gw of W.gateways || []) if (gw.kind === 'dock') { add(gw.x, gw.z, gw.nx, gw.nz); add(gw.x, gw.z, -gw.nx, -gw.nz); }
    const h = W.half; for (let x = -h + 4; x < h - 3 && stops.length < 40; x += 6) for (let z = -h + 4; z < h - 3; z += 6) { if (!W.inside(x, z)) continue; for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (W.sdLand(x + nx * 7, z + nz * 7) < -3 && W.sdLand(x, z) > 1 && W.sdLand(x, z) < 4.5) { add(x + nx * 2, z + nz * 2, nx, nz); break; } }
    const clear = (a, c) => { const L = Math.hypot(c.x - a.x, c.z - a.z), n = Math.ceil(L / 1.5); for (let i = 0; i <= n; i++) { const x = a.x + (c.x - a.x) * i / n, z = a.z + (c.z - a.z) * i / n; if (W.sdLand(x, z) > -2.6 || (W.bridges && W.bridges.at && W.bridges.at(x, z)) || Math.max(Math.abs(x), Math.abs(z)) > h + 14) return false; } return true; };
    let best = null; for (let i = 0; i < stops.length; i++) for (let j = i + 1; j < stops.length; j++) { const a = stops[i], c = stops[j], L = Math.hypot(c.wat.x - a.wat.x, c.wat.z - a.wat.z), walk = Math.hypot(c.land.x - a.land.x, c.land.z - a.land.z); if (L < F.minLen || L > F.maxLen || !clear(a.wat, c.wat)) continue; const score = L + (W.reachable(a.land.x, a.land.z, c.land.x, c.land.z) ? 0 : 60) - Math.abs(L - walk) * 0.1; if (!best || score > best.score) best = { a, c, L, score }; }
    if (!best) return;
    const m = this.mk('ferry'), yaw = Math.atan2(best.c.wat.x - best.a.wat.x, best.c.wat.z - best.a.wat.z);
    for (const s of [best.a, best.c]) {
      const b = new Builder(this.P), L = Math.hypot(s.wat.x - s.land.x, s.wat.z - s.land.z) - 2.6, ya = Math.atan2(s.nx, s.nz);
      const jx = (s.land.x + s.wat.x) / 2 - s.nx * 1.3, jz = (s.land.z + s.wat.z) / 2 - s.nz * 1.3, cy = Math.cos(ya), sy = Math.sin(ya);
      b.at(jx, 0, jz, ya);
      b.box(this.war ? 0x30323a : 0xc8a070, 2.4, 0.16, L, 0, WL + 0.62, 0);
      for (const sx of [1, -1]) for (const sz of [-0.4, 0.4]) b.box(this.war ? 0x3e4650 : 0x8a5a32, 0.22, 2.6, 0.22, sx * 1.1, WL - 0.5, sz * L);
      const jm = b.build(undefined, { shadow: false }); jm.userData.keepOutside = true; g.scene.add(jm); this.meshes.push(jm);
      const addJettyPost = (lx, lz, hgt, fn) => {
        const pb = new Builder(this.P), wx = jx + cy * lx + sy * lz, wz = jz - sy * lx + cy * lz;
        fn(pb);
        const pm = pb.build(undefined, { shadow: false }); pm.position.set(wx, WL + 0.7, wz); pm.rotation.y = ya; pm.userData.keepOutside = true; g.scene.add(pm); this.meshes.push(pm);
        if (W.addObstacle) W.addObstacle({ x: wx, z: wz, hx: 0.24, hz: 0.24, h: hgt, y0: WL + 0.7, alive: true, hp: 65, edge: true, nonav: true, _adopted: true, kind: 'dpost', mesh: pm, sparks: this.war, colors: this.war ? [0x4a525e, 0x2ee6ff] : [0x7a5232, 0xe85a4a], scrap: 1, onBreak: () => { const idx = this.meshes.indexOf(pm); if (idx >= 0) this.meshes.splice(idx, 1); } });
      };
      addJettyPost(1.1, L * 0.42, 2.1, (pb) => {
        pb.cyl(this.war ? 0x4a525e : 0x7a5232, 0.08, 0.1, 2.1, 6, 0, 0.98, 0);
        pb.box(this.war ? 0x4a525e : 0x7a5232, 0.55, 0.07, 0.07, -0.24, 1.98, 0);
        pb.gball(this.war ? 0x2ee6ff : 0xffe69a, 2.2, 0.16, 0, -0.48, 1.78, 0);
        pb.torus(this.war ? 0xe9b22a : 0xe85a4a, 0.24, 0.06, 0.08, 0.75, 0, 0, H, 0, 10);
      });
      addJettyPost(-1.1, -L * 0.25, 1.0, (pb) => {
        pb.cbox(this.war ? 0x262b34 : 0xfffbe8, 0.08, 0.48, 0.62, 0, 0.65, 0, 0.02);
        pb.cyl(this.war ? 0x3e4650 : 0x7a5232, 0.06, 0.07, 0.9, 5, 0, 0.35, 0);
      });
    }
    const f = this.ferry = /** @type {any} */ ({ m, a: best.a, c: best.c, L: best.L, yaw, u: 0, dir: 1, wait: F.wait, at: best.a, x: best.a.wat.x, z: best.a.wat.z, rider: false });
    f.mach = this.machine({ x: best.a.land.x, z: best.a.land.z, r: 3.4, rr: 2.4, label: ['Hop on the ferry', 'BOARD FERRY'], ready: () => !!f.at && !this.ride, state: () => (f.at ? this.tx(['leaving in ', 'DEPARTS ']) + Math.ceil(f.wait) + 's' : this.tx(['back soon', 'IN TRANSIT'])), use: () => { this.ride = { kind: 'ferry' }; f.rider = true; f.wait = Math.min(f.wait, 1.2); g.audio.play('chime', { pitch: 1.2 }); } });
  }
  _ferryTick(dt) {
    const f = this.ferry, g = this.g, F = FRIENDLY.ferry, p = g.player, WL = this.W.waterY;
    if (!f || WL == null) return;
    if (f.at) { f.wait -= dt; if (f.wait <= 0) { f.at = null; f.dir = f.u < 0.5 ? 1 : -1; } }
    else { f.u += (f.dir * F.speed * dt) / f.L; if (f.u >= 1 || f.u <= 0) { f.u = f.u >= 1 ? 1 : 0; f.at = f.u ? f.c : f.a; f.wait = F.wait; if (f.mach) { f.mach.x = f.at.land.x; f.mach.z = f.at.land.z; f.mach.ring.position.x = f.mach.x; f.mach.ring.position.z = f.mach.z; } if (f.rider) this._off(f.at.land.x, f.at.land.z); f.rider = false; } }
    const k = f.u * f.u * (3 - 2 * f.u); f.x = f.a.wat.x + (f.c.wat.x - f.a.wat.x) * k; f.z = f.a.wat.z + (f.c.wat.z - f.a.wat.z) * k;
    f.m.position.set(f.x, WL + Math.sin(this.t * 1.4) * 0.05, f.z); f.m.rotation.y = f.yaw; f.m.rotation.z = Math.sin(this.t * 1.1) * 0.02;
    if (!f.at && g.fx.lit && Math.random() < dt * 8) g.fx.lit.spawn(f.x - Math.sin(f.yaw) * f.dir * 3.8, WL + 0.05, f.z - Math.cos(f.yaw) * f.dir * 3.8, 0, 0.1, 0, 0.9, 0.34, 0.7, this.war ? 0x1c3a34 : 0xffffff, this.war ? 0x10221f : 0xbfefff, 0, 0);
    if (f.rider) {
      if (!p.alive) { f.rider = false; this.ride = null; p.y = 0; return; }
      if (this.inp && this.inp.hit && this.inp.hit('Space')) {
        const b = this._bailSpot(f.x, f.z);
        if (b) { f.rider = false; this._off(b.x, b.z); g.fx.dust(b.x, b.z, 3, 0.4, 1.1); return; }
      }
      this._carry(f.x, WL + 0.52, f.z);
    }
  }
  _bailSpot(x, z) {
    const W = this.W;
    if (groundOk(W, x, z, 0.9)) return { x, z };
    for (let d = 1.6; d <= 3.6; d += 1.0) {
      for (let a = 0; a < 8; a++) {
        const th = a * (Math.PI / 4), qx = x + Math.cos(th) * d, qz = z + Math.sin(th) * d;
        if (groundOk(W, qx, qz, 1.0)) return { x: qx, z: qz };
      }
    }
    return null;
  }
  // hold the player on a moving deck: lifted just clear of the ground rules so the level's edge does not push back
  _carry(x, y, z) { const p = this.g.player; p.x = x; p.z = z; p.vx *= 0.5; p.vz *= 0.5; p.y = 1.25; p.gyHold = y - 1.25; p.dashT = 0; p.untargetable = false; } // a rider can always be aimed at and hit: boarding mid-jump must not leave the jump's cover switched on
  _off(x, z) { const p = this.g.player; p.x = x; p.z = z; p.y = 0; p.vx = p.vz = 0; this.ride = null; if (this.W.collide) this.W.collide(p); this.g.audio.play('chime', { pitch: 0.9 }); }

  // ---- 33: a cable car up to the first raised deck worth the trip ----
  _cable() {
    const W = this.W, g = this.g, C = FRIENDLY.cable; let best = null;
    for (const d of W.decks || []) { if (!(d.y >= C.minY) || Math.min(d.hx, d.hz) < 2.2) continue; if (d.bridge || d.dead) continue; /* the tram footbridge is a crossing, not a place to go */ if (!best || d.y > best.y) best = d; }
    if (!best) return; const d = best; let base = null;
    // a deck with ramps still earns a lift when the lift starts well away from them: it must save a real walk (C.far), so small levels get none
    const walk = !!(d.ramps && d.ramps.length), R0 = Math.max(d.hx, d.hz), farOk = (q) => { if (!walk) return true; for (const r of d.ramps) if (Math.hypot(q.x - r.x, q.z - r.z) < (C.far || 22)) return false; return true; };
    for (let i = 0; i < 60 && !base; i++) { const q = W.freePoint(d.x, d.z, R0 + (walk ? 16 : 9), R0 + (walk ? 34 : 20)); if (q && W.inside(q.x, q.z) && W.sdLand(q.x, q.z) > 3 && Math.abs(W.heightAt(q.x, q.z)) < 0.3 && farOk(q) && W.reachable(q.x, q.z, g.player.x, g.player.z)) base = q; }
    if (!base) return;
    const top = { x: d.x, z: d.z, y: d.y }, bot = { x: base.x, z: base.z, y: 0 }, L = Math.hypot(top.x - bot.x, top.z - bot.z), yaw = Math.atan2(top.x - bot.x, top.z - bot.z);
    const b = new Builder(this.P); for (const s of [bot, top]) { b.at(s.x - Math.cos(yaw) * 2.2, s.y, s.z + Math.sin(yaw) * 2.2, yaw); MODELS.pylon(b, this.war, this.P); }
    b.at((top.x + bot.x) / 2 - Math.cos(yaw) * 2.2, 0, (top.z + bot.z) / 2 + Math.sin(yaw) * 2.2, yaw); b.box(WH, 0.07, 0.07, Math.hypot(L, d.y), 0, 6.3 + d.y / 2, 0, -Math.atan2(d.y, L), 0, 0);
    const st = b.build(undefined, { shadow: false }); st.userData.keepOutside = true; g.scene.add(st); this.meshes.push(st);
    const c = this.cable = /** @type {any} */ ({ m: this.mk('gondola'), top, bot, L, yaw, u: 0, dir: 0, rider: false });
    const end = () => (c.u < 0.5 ? bot : top);
    c.mach = this.machine({ x: bot.x, z: bot.z, r: 3.2, rr: 2.2, label: ['Ride the cable car', 'CABLE LIFT'], ready: () => c.dir === 0 && !this.ride, state: () => (c.dir ? this.tx(['on its way', 'MOVING']) : ''),
      use: () => { const p = g.player, here = Math.hypot(p.x - end().x, p.z - end().z) < 4; if (here) { this.ride = { kind: 'cable' }; c.rider = true; } c.dir = c.u < 0.5 ? 1 : -1; g.audio.play('chime', { pitch: 1.4 }); } });
    c.mach2 = this.machine({ x: top.x, z: top.z, r: 3.2, rr: 2.2, label: ['Ride the cable car', 'CABLE LIFT'], ready: () => c.dir === 0 && !this.ride, state: () => (c.dir ? this.tx(['on its way', 'MOVING']) : ''), use: () => c.mach.use() });
  }
  _cableTick(dt) {
    const c = this.cable, g = this.g, p = g.player;
    if (c.dir) { c.u += (c.dir * FRIENDLY.cable.speed * dt) / c.L; if (c.u >= 1 || c.u <= 0) { c.u = c.u >= 1 ? 1 : 0; c.dir = 0; if (c.rider) { const e = c.u ? c.top : c.bot; this._off(e.x, e.z); } c.rider = false; } }
    const k = c.u * c.u * (3 - 2 * c.u), x = c.bot.x + (c.top.x - c.bot.x) * k, z = c.bot.z + (c.top.z - c.bot.z) * k, y = c.top.y * k + Math.sin(Math.PI * k) * 1.6 + 0.12;
    c.m.position.set(x, y, z); c.m.rotation.y = c.yaw; c.m.rotation.x = Math.sin(this.t * 1.7) * 0.02 * (c.dir ? 2 : 1);
    if (c.rider) {
      if (!p.alive) { c.rider = false; this.ride = null; p.y = 0; return; }
      if (this.inp && this.inp.hit && this.inp.hit('Space')) {
        const b = this._bailSpot(x, z);
        if (b) { c.rider = false; this._off(b.x, b.z); g.fx.dust(b.x, b.z, 3, 0.4, 1.1); return; }
      }
      this._carry(x, y + 0.1, z);
    }
  }

  // ---- 34: traffic on the routes; it pulls over when a fight is near and stays out of the way ----
  // Kit vehicles on the routes (wheels that turn, lights, suspension). They are not solid and crush nothing; when a fight is
  // near they steer to the kerb and stop. The plain path-followers below are the fallback if the kit cannot build one.
  _traffic() {
    const W = this.W, g = this.g, T = FRIENDLY.traffic, routes = ((W.plan && W.plan.routes) || []).filter((r) => r.pts && r.pts.length > 14).sort((a, c) => c.pts.length - a.pts.length);
    const n = Math.min(routes.length, this.war ? T.war : T.market); this.kitTraffic = [];
    const specs = this.war ? [{ ...SPECS.van(true), driver: false, kind: 'hauler' }] : [{ ...SPECS.scooter(false), driver: true, kind: 'courier' }, { ...SPECS.foodTruck(false), kind: 'icevan', palette: [0xfff4e4, 0xff9ac0], accents: [0xff9ac0, 0xffd84a] }, { ...SPECS.trike(false), kind: 'milkfloat', cargo: 'catering', palette: [0x9adcf0, 0xfff4e4] }];
    try {
      for (let i = 0; i < n; i++) {
        const raw = routes[i].pts.slice(5, -5), fwd = []; for (let k = 0; k < raw.length; k += 2) fwd.push({ x: raw[k][0], z: raw[k][1] }); if (fwd.length < 4) continue;
        const loop = fwd.concat(fwd.slice(1, -1).reverse()), s0 = fwd[Math.min(fwd.length - 2, 1 + i)], s1 = fwd[Math.min(fwd.length - 1, 2 + i)], spec = specs[i % specs.length], sp = T.speed * (spec.kind === 'courier' ? 1.5 : 1);
        const veh = new Vehicle(g, buildVehicle(spec, this.P, this.war), { x: s0.x, z: s0.z, yaw: Math.atan2(s1.x - s0.x, s1.z - s0.z), speed: sp, team: -1, yield: 'bodies', gentle: true /* solid but harmless: it waits for whoever is in the road and never shoves */, crush: false, cost: 0, sound: null, hp: 300, kind: spec.kind });
        veh.setPath(loop, { loop: true, speed: sp }); veh.pi = Math.min(loop.length - 1, 2 + i); this.kit.push(veh); this.kitTraffic.push({ veh, loop, calm: 0, pulled: false, sc: false });
      }
    } catch (e) { report('vehFriendly:kitTraffic', e); for (const t of this.kitTraffic) { try { t.veh.dispose(); } catch (err) { report('vehFriendly:trafficDispose', err); } } this.kitTraffic = null; this._trafficOld(); }
  }
  _kitTrafficTick(dt) {
    if (!this.kitTraffic) return;
    const g = this.g, T = FRIENDLY.traffic, p = g.player, W = this.W; this._scan = (this._scan || 0) + 1;
    for (const t of this.kitTraffic) {
      const v = t.veh; if (!v.alive) continue;
      let scared = Math.hypot(p.x - v.x, p.z - v.z) < 5.5;
      if (!scared && this._scan % 4 === 0) { t.sc = false; for (const e of g.enemies) if (e.alive && !(e.post && e.post.asleep) && Math.abs(e.x - v.x) + Math.abs(e.z - v.z) < T.scare) { t.sc = true; break; } }
      scared = scared || t.sc; t.calm = scared ? T.calm : t.calm - dt;
      t.hornCd = Math.max(0, (t.hornCd || 0) - dt);
      if (t.calm > 0 && !t.pulled) {
        t.pulled = true;
        if (t.hornCd <= 0 && g.audio && g.audio.playAt && Math.hypot(p.x - v.x, p.z - v.z) < 28) { t.hornCd = 7; g.audio.playAt('vehHorn', v.x, v.z, { vol: 0.45, pitch: 1.25 }); }
        if (W.bridges && W.bridges.near && W.bridges.near(v.x, v.z, 3)) v.brake();
        else {
          const nx = Math.cos(v.yaw), nz = -Math.sin(v.yaw), fw = Math.sin(v.yaw) * 2.5, fz = Math.cos(v.yaw) * 2.5;
          const okSide = (sg) => {
            const px = v.x + nx * sg * 3.4 + fw, pz = v.z + nz * sg * 3.4 + fz;
            if (!groundOk(W, px, pz, 2.0) || (W.bridges && W.bridges.near && W.bridges.near(px, pz, 2))) return null;
            if (W.plan && W.plan.overlapsObstacle && W.plan.overlapsObstacle({ x: px, z: pz, r: (v.radius || 1.5) + 0.3 }, 0, v.ob)) return null;
            return { x: px, z: pz };
          };
          const to = okSide(1) || okSide(-1);
          if (to) v.steerTo(to.x, to.z); else v.brake();
        }
      }
      else if (t.calm <= 0 && t.pulled) { t.pulled = false; for (const tl of v.built.lights.tail) tl.visible = false; let bi = 0, bd = 1e9; t.loop.forEach((q, i) => { const d = Math.hypot(q.x - v.x, q.z - v.z); if (d < bd) { bd = d; bi = i; } }); v.setPath(t.loop, { loop: true }); v.pi = (bi + 1) % t.loop.length; }
      v.update(dt);
      if (t.pulled && v.alarmT <= 0) { const hzOn = Math.sin((this.t + v.x * 0.2) * 14) > 0; for (const tl of v.built.lights.tail) tl.visible = hzOn; }
    }
  }
  _trafficOld() {
    const W = this.W, g = this.g, T = FRIENDLY.traffic, routes = ((W.plan && W.plan.routes) || []).filter((r) => r.pts && r.pts.length > 14).sort((a, c) => c.pts.length - a.pts.length);
    const n = Math.min(routes.length, this.war ? T.war : T.market), kinds = this.war ? ['scooter'] : ['scooter', 'icevan', 'milkfloat']; this.traffic = [];
    for (let i = 0; i < n; i++) {
      const P = mkPath(routes[i].pts.slice(5, -5)); if (P.len < 14) continue;
      const v = /** @type {any} */ ({ m: this.mk(kinds[i % kinds.length], true), P, u: P.len * (0.2 + 0.3 * i), dir: i % 2 ? 1 : -1, side: 0, calm: 0, v: T.speed * (kinds[i % kinds.length] === 'scooter' && !this.war ? 1.5 : 1), q: {}, alive: true, hp: 280 });
      v.ob = W.addObstacle && W.addObstacle({ x: 0, z: 0, hx: 1.0, hz: 1.8, h: 1.8, alive: true, hp: 1e9, kind: 'vehicle', obb: true, nonav: true, moving: true, vehicle: {
        team: -1,
        damage: (d) => {
          if (!v.alive || d <= 0) return;
          v.hp -= d; g.fx.sparks(v.m.position.x, 1.1, v.m.position.z, 3, 0xffd84a, 5);
          if (v.hp <= 0) {
            v.alive = false; if (v.body) v.body.remove(); if (v.ob && W.removeObstacle) W.removeObstacle(v.ob);
            g.explode(v.m.position.x, v.m.position.z, 3.0, 75, 0, { color: this.war ? 0xff7a2a : 0xffd84a });
            const idx = this.meshes.indexOf(v.m); if (idx >= 0) this.meshes.splice(idx, 1);
            if (g.wrecks) g.wrecks.add(v.m, { vy: 4.5, floor: 0.12, life: 4, smoke: true }); else v.m.visible = false;
          }
        },
      } });
      this.traffic.push(v);
    }
  }
  _trafficTick(dt) {
    const g = this.g, T = FRIENDLY.traffic, p = g.player, W = this.W;
    for (const v of this.traffic) {
      if (!v.alive) continue;
      pathAt(v.P, v.u, v.q); let scared = Math.hypot(p.x - v.q.x, p.z - v.q.z) < 5;
      if (!scared && (this._scan = (this._scan || 0) + 1) % 3 === 0) { for (const e of g.enemies) if (e.alive && !(e.post && e.post.asleep) && Math.abs(e.x - v.q.x) + Math.abs(e.z - v.q.z) < T.scare) { scared = true; break; } v.sc = scared; } else if (!scared) scared = !!v.sc;
      v.calm = scared ? T.calm : v.calm - dt; const pull = v.calm > 0, onBr = !!(W.bridges && W.bridges.near && W.bridges.near(v.q.x, v.q.z, 3));
      if (!pull) {
        const nu = v.u + v.dir * v.v * dt, nq = { x: 0, z: 0, yaw: 0 }; pathAt(v.P, nu, nq);
        if (!groundOk(W, nq.x, nq.z, 1.0)) v.dir = -v.dir;
        else { v.u = nu; if (v.u >= v.P.len || v.u <= 0) { v.dir = -v.dir; v.u = Math.max(0, Math.min(v.P.len, v.u)); } }
      } else if (!onBr && (v.sideSign === undefined || v.side < 0.05)) {
        const nx = Math.cos(v.q.yaw), nz = -Math.sin(v.q.yaw);
        v.sideSign = groundOk(W, v.q.x + nx * 3.8, v.q.z + nz * 3.8, 1.8) ? 1 : groundOk(W, v.q.x - nx * 3.8, v.q.z - nz * 3.8, 1.8) ? -1 : 0;
      }
      v.side += ((pull && !onBr && v.sideSign ? 1 : 0) - v.side) * Math.min(1, dt * 2.5);
      const off = 3.4 * v.side * (v.sideSign || 1), yaw = v.q.yaw + (v.dir < 0 ? Math.PI : 0);
      v.m.position.set(v.q.x + Math.cos(v.q.yaw) * off, W.heightAt(v.q.x, v.q.z) || 0, v.q.z - Math.sin(v.q.yaw) * off); v.m.rotation.y = yaw + v.side * 0.5 * (v.sideSign || 1) * (v.dir < 0 ? -1 : 1); v.m.rotation.z = pull ? Math.sin(this.t * 22) * 0.012 * v.side : 0;
      if (!v.body) v.body = this._body({ kind: this.war ? 'hauler' : 'van', ...FRIENDLY.hull.traffic, fixed: true, gentle: true }); v.body.set(v.m.position.x, v.m.position.z, v.m.rotation.y, dt); // solid, and it only ever eases a frame aside
      if (v.ob) { v.ob.x = v.m.position.x; v.ob.z = v.m.position.z; }
    }
  }

  // ---- 35: the gun truck. Park-and-hold: step up with G, fire with the left trigger, G or dash to step down ----
  _truck() {
    const g = this.g, W = this.W, K = FRIENDLY.truck, p = g.player; if (W.half < 40) return;
    let at = null; for (let i = 0; i < 30 && !at; i++) { const q = W.freePoint(p.x, p.z, 16, 30); if (q && W.sdLand(q.x, q.z) > 5 && Math.abs(W.heightAt(q.x, q.z)) < 0.2 && W.reachable(q.x, q.z, p.x, p.z) && !this._onRoute(q.x, q.z, 7.5) && this._clearOfContent(q.x, q.z, 6) && (!W.plan || !W.plan.hit || !W.plan.hit({ x: q.x, z: q.z, hx: 4.5, hz: 4.5 }, 1))) at = q; }
    if (!at) return;
    const yaw = Math.floor(Math.random() * 4) * H /* square to the level: its cover and the routes round it fit the hull exactly */, t = this.truck = /** @type {any} */ ({ x: at.x, z: at.z, yaw, gun: this.mk('truckgun'), legs: [this.mk('truckleg'), this.mk('truckleg')], dep: 0, on: false, heat: 0, ammo: K.ammo, cd: 0, aim: yaw, jam: 0 });
    // the chassis is a kit vehicle (flat-bed truck, parked): it is on the fleet, solid, and takes blasts like any other
    const built = buildVehicle({ ...SPECS.truck(this.war), kind: 'guntruck', style: 'flat', cab: false, driver: false }, this.P, this.war);
    t.veh = new Vehicle(g, built, { x: at.x, z: at.z, yaw, team: -1, crush: false, cost: K.load, sound: null, hp: 720, kind: 'guntruck', scale: TS,
      onWreck: () => {
        if (t.on) { t.on = false; this._off(t.x + Math.cos(t.yaw) * 3.6, t.z - Math.sin(t.yaw) * 3.6); }
        t.gun.visible = false; for (const L of t.legs) L.visible = false;
      } });
    this.kit.push(t.veh);
    built.group.scale.setScalar(TS); built.group.updateMatrixWorld(true); t.bed = Math.max(0.9, new THREE.Box3().setFromObject(built.body).max.y - 0.5); // sized to carry a frame
    for (const q of [t.gun, ...t.legs]) q.scale.setScalar(TS);
    t.bx = at.x; t.bz = at.z;
    t.mach = this.machine({ x: at.x, z: at.z, r: 6.4 /* reachable from either end of the hull, now that it cannot be stood in */, rr: 2.8, label: ['Popper wagon', 'GUN TRUCK'],
      ready: () => t.veh.alive && (t.ammo > 0 || t.on),
      gone: () => !t.veh.alive,
      state: () => (t.on ? this.tx(['pops left ', 'RDS ']) + t.ammo + (t.jam > 0 ? this.tx(['  cooling', '  OVERHEAT']) : '') : t.ammo > 0 ? '' : this.tx(['all popped', 'EMPTY'])),
      use: () => { if (!t.veh.alive) return; t.on = !t.on; if (t.on) { this.ride = { kind: 'truck' }; g.audio.play('chime', { pitch: 0.8 }); } else this._off(t.x + Math.cos(t.yaw) * 3.6, t.z - Math.sin(t.yaw) * 3.6); } });
  }
  // nothing parks on a machine, a bleed spot, a side-objective point or a district's centre
  _clearOfContent(x, z, r) { const C = this.g.content || {}; for (const k of ['machines', 'bleeds', 'sidePts']) for (const q of C[k] || []) if (q && typeof q.x === 'number' && Math.hypot(q.x - x, q.z - z) < r) return false; for (const d of this.W.districts || []) if (Math.hypot(d.x - x, d.z - z) < r) return false; return true; }
  _onRoute(x, z, r) { for (const rt of (this.W.plan && this.W.plan.routes) || []) for (let i = 0; i < rt.pts.length; i += 2) if (Math.abs(rt.pts[i][0] - x) < r && Math.abs(rt.pts[i][1] - z) < r) return true; const T = this.W.tramLine; if (T && T.ax !== undefined) { const dx = x - T.ax, dz = z - T.az, al = dx * T.dx + dz * T.dz, la = Math.abs(dx * T.dz - dz * T.dx); if (al > -4 && al < T.len + 4 && la < r) return true; } return false; }
  _truckTick(dt) {
    const t = this.truck, g = this.g, K = FRIENDLY.truck, p = g.player, inp = this.inp;
    if (!t.veh.alive) { t.veh.update(dt); return; }
    t.veh.team = t.on ? 0 : -1;
    t.dep += ((t.on ? 1 : 0) - t.dep) * Math.min(1, dt * 4); t.cd -= dt; if (t.cd < -0.3) t.heat = Math.max(0, t.heat - K.cool * dt); /* cools only once the gun has been quiet a moment */ if (t.jam > 0) { t.jam -= dt; }
    t.recoil = Math.max(0, (t.recoil || 0) - dt * 2.8);
    t.firing = false;
    if (t.on) {
      if (!p.alive || (inp && inp.hit && inp.hit('Space'))) { t.on = false; this._off(t.x + Math.cos(t.yaw) * 3.6, t.z - Math.sin(t.yaw) * 3.6); }
      else {
        p.x = t.bx; p.z = t.bz; p.vx = p.vz = 0; p.y = 1.25; p.gyHold = t.bed - 1.25; p.dashT = 0; p.untargetable = false; // lifted clear of the ground rules: the chassis under it is solid
        const ap = p.aimPoint; if (ap) t.aim = Math.atan2(ap.x - t.bx, ap.z - t.bz);
        if (inp && inp.mb && inp.mb[0] && t.dep > 0.9 && t.jam <= 0 && t.ammo > 0 && t.cd <= 0) {
          t.cd = K.every; t.ammo--; t.heat += K.every; t.firing = true; t.recoil = 0.24;
          if (t.heat >= K.heatMax) { t.jam = 2.5; g.floatText(t.x, 4, t.z, this.tx(['Too warm!', 'OVERHEAT']), 'warn'); }
          const a = t.aim + (Math.random() - 0.5) * 2 * K.spread, gs = Math.sin(t.yaw) * -1.9 * TS, gc = Math.cos(t.yaw) * -1.9 * TS, mx = t.x + gs + Math.sin(t.aim) * 3.2, mz = t.z + gc + Math.cos(t.aim) * 3.2;
          g.proj.spawn({ team: 0, kind: 'bullet', x: mx, y: 3.2, z: mz, ang: a, speed: K.speed, life: K.life, dmg: K.dmg, color: this.war ? 0xffd84a : 0xff9ac0, wid: 0.14, len: 0.8 });
          g.fx.sparks(mx, 3.2, mz, 2, this.war ? 0xffd84a : 0xff9ac0, 6);
          if (t.ammo % 3 === 0) g.audio.play('shot', { vol: 0.25, pitch: 1.5 }); if (t.ammo === 0) g.floatText(t.x, 4, t.z, this.tx(['All popped!', 'AMMO OUT']), 'warn');
        }
      }
    }
    t.veh.update(dt); t.veh.group.scale.setScalar(TS);
    const gy = t.bed + t.dep * 0.5 * TS, s = Math.sin(t.yaw), c = Math.cos(t.yaw), rc = t.recoil || 0; // the gun stands at the tail of the bed, behind where the frame stands
    if ((t.heat > K.heatMax * 0.65 || t.jam > 0) && Math.random() < dt * (t.jam > 0 ? 10 : 4)) g.fx.smoke(t.x + s * -1.9 * TS, gy + 0.65, t.z + c * -1.9 * TS, 1, 0.35, 0xd8dce4);
    t.gun.position.set(t.x + s * -1.9 * TS - Math.sin(t.aim) * rc, gy, t.z + c * -1.9 * TS - Math.cos(t.aim) * rc); t.gun.rotation.y = t.on ? t.aim : t.yaw + Math.PI; t.gun.rotation.x = (1 - t.dep) * 0.5 - rc * 0.22;
    t.legs.forEach((L, i) => { const sd = i ? 1 : -1; L.position.set(t.x + (c * sd * 1.0 - s * 0.6) * TS, (0.9 - t.dep * 0.62) * TS, t.z + (-s * sd * 1.0 - c * 0.6) * TS); L.rotation.y = t.yaw + sd * H; L.rotation.x = (1 - t.dep) * -1.2; });
  }

  // ---- 29: Tabs's supply drone. G with nothing else in reach calls it ----
  _supplyTick(dt, input) {
    const g = this.g, S = FRIENDLY.supply, p = g.player; this.supplyCd -= dt;
    const C = g.content, free = !C || !C.promptText;
    if (free && !this.ride && p.alive && this.supplyLeft > 0 && this.supplyCd <= 0 && input && input.hit && input.hit('KeyG')) {
      this.supplyLeft--; if (g.stats) g.stats.supply = (g.stats.supply || 0) + 1; this.supplyCd = S.cd; const tx = p.x + Math.sin(p.heading || 0) * 3.2, tz = p.z + Math.cos(p.heading || 0) * 3.2, a = Math.random() * 6.28;
      const dm = (this._dronePool && this._dronePool.length) ? this._dronePool.pop() : this.mk('drone');
      dm.visible = true;
      this.flights.push({ m: dm, t: 0, x0: tx + Math.cos(a) * 46, z0: tz + Math.sin(a) * 46, tx, tz, a, dropped: false });
      g.banner(['Tabs is sending a hamper', 'T.A.B.S.: RESUPPLY INBOUND'], 'info', 2); g.audio.play('chime', { pitch: 1.5 });
    } else if (free && !this.ride && this.supplyCd <= 0 && this.supplyLeft > 0 && !this._tip && this.t > 25 && p.hp < p.maxHp * 0.5) { this._tip = true; g.floatText(p.x, 3.6, p.z, this.tx(['[G] call a hamper', '[G] CALL RESUPPLY']), this.war ? 'grim' : 'cozy'); }
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i]; f.t += dt; const k = Math.min(1, f.t / S.flyT), out = Math.max(0, (f.t - S.flyT - 0.6) / 2.2), e = 1 - (1 - k) * (1 - k);
      const x = f.x0 + (f.tx - f.x0) * e - Math.cos(f.a + 2) * out * out * 50, z = f.z0 + (f.tz - f.z0) * e - Math.sin(f.a + 2) * out * out * 50;
      f.m.position.set(x, 8.5 + Math.sin(this.t * 6) * 0.12 + out * 6, z); f.m.rotation.y = Math.atan2(f.tx - f.x0, f.tz - f.z0); f.m.rotation.x = (1 - k) * 0.25;
      if (k >= 1 && !f.dropped) { f.dropped = true; const give = () => { S.orbs.forEach((o, j) => g.zones.orb(f.tx + (j ? 1.2 : -1.2), f.tz, o)); }; if (g.drops && g.drops.supply) { try { g.drops.supply(f.tx, f.tz, give); } catch (err) { give(); } } else give(); }
      if (out >= 1) { f.m.visible = false; (this._dronePool || (this._dronePool = [])).push(f.m); this.flights.splice(i, 1); }
    }
  }

  // ---- 30: the recovery skiff (war) / tea trolley (market) ----
  _ambTick(dt) {
    const g = this.g, A = FRIENDLY.ambulance, p = g.player, W = this.W;
    if (!this.amb) {
      if (this.t < A.delay || this._ambDone) return; const jobs = this.war ? (g.remains && g.remains.survivors ? g.remains.survivors() : []) : this.woken; if (!jobs.length) return;
      const e = W.edgePoint ? W.edgePoint(p.x, p.z, 26) : null, x = e ? e.x : p.x + 30, z = e ? e.z : p.z;
      const sm = this._skiff || this.mk('skiff'); this._skiff = null; sm.visible = true;
      const a = this.amb = /** @type {any} */ ({ m: sm, x, z, y: 9, vx: 0, vz: 0, radius: 1.3, alive: true, hp: A.hp, maxHp: A.hp, team: 0, job: null, hold: 0, carried: 0, yaw: 0, flash: 0 });
      a.takeDamage = (d) => { if (!a.alive) return; a.hp -= d; a.flash = 0.12; if (a.hp <= 0) { a.alive = false; this._ambDone = true; if (a.job) releaseSurvivor(g, a.job, a); g.fx.dust(a.x, a.z, 12, 0.6, 3); g.fx.sparks(a.x, 2, a.z, 10, 0xffd84a, 5); g.banner(['The tea trolley went home early', 'RECOVERY SKIFF LOST'], 'warn', 2.4); g.scene.remove(a.m); } };
      a.active = true; a.cost = A.load; this._fleet(a);
      this.targetsList.push(a); g.banner(['The tea trolley is doing its rounds', 'RECOVERY SKIFF INBOUND // KEEP IT ALIVE'], 'info', 2.6); return;
    }
    const a = this.amb; if (!a.alive) return; a.flash -= dt;
    if (!a.job) { const list = this.war ? (g.remains && g.remains.survivors ? g.remains.survivors() : []) : this.woken; let best = null, bd = 1e9; for (const s of list) { if (this.war && !claimSurvivor(g, s, a)) continue; const d = Math.hypot(s.x - a.x, s.z - a.z); if (d < bd) { if (best && this.war) releaseSurvivor(g, best, a); best = s; bd = d; } else if (this.war) releaseSurvivor(g, s, a); } a.job = best; a.hold = 0; }
    let tx, tz, low = false; if (a.job) { tx = a.job.x; tz = a.job.z; } else { tx = p.x - Math.sin(p.heading || 0) * 7; tz = p.z - Math.cos(p.heading || 0) * 7; }
    const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
    if (d > 0.6) { const v = Math.min(A.speed, d * 2); a.vx = (dx / d) * v; a.vz = (dz / d) * v; a.x += a.vx * dt; a.z += a.vz * dt; a.yaw = Math.atan2(dx, dz); } else { a.vx = a.vz = 0; }
    if (a.job && d < 1.2) { low = true; a.hold += dt; if (a.hold >= A.hold) { let ok = true; if (this.war) ok = takeSurvivor(g, a.job, true); else { this.woken.splice(this.woken.indexOf(a.job), 1); if (g.fx._hearts) g.fx._hearts(a.x, 2.4, a.z, 5); } if (ok) { a.carried++; g.dropScrap(p.x, p.z, A.bonus); g.floatText(a.x, 3.6, a.z, this.tx(['Tucked in!', 'PILOT ABOARD']), 'good'); } a.job = null; } }
    else if (a.job && this.war && !(g.remains.survivors().some((s) => Math.hypot(s.x - a.job.x, s.z - a.job.z) < 1.2))) { releaseSurvivor(g, a.job, a); a.job = null; }
    const gy = W.heightAt(a.x, a.z) || 0, want = (low || (a.job && d < 5) ? 0.9 : 3.4) + Math.max(0, gy); a.y += (want - a.y) * Math.min(1, dt * 2.2);
    a.m.position.set(a.x, a.y + Math.sin(this.t * 2.2) * 0.1, a.z); a.m.rotation.y = a.yaw; a.m.rotation.z = Math.sin(this.t * 1.6) * 0.04; a.m.visible = a.flash > 0 ? Math.sin(this.t * 80) > 0 : true;
  }

  // ---- 31: the wingmate rides in on a sled where there is room, and the sled's gun keeps firing from where it parks ----
  wingRide(ally) {
    const W = this.W, g = this.g, K = FRIENDLY.wing, p = g.player; if (!W || W.half < K.minHalf || this.wing || !W.edgePoint) return false;
    const e = W.edgePoint(p.x, p.z, 26); if (!e) return false;
    ally.x = e.x; ally.z = e.z; ally.y = 0;
    const wm = this._sled || this.mk('sled', true); this._sled = null; wm.visible = true;
    const w = this.wing = /** @type {any} */ ({ ally, m: wm, x: e.x, z: e.z, yaw: 0, riding: true, cd: 0, mv: null, alive: true, hp: 460, flash: 0 });
    w.ob = W.addObstacle && W.addObstacle({ x: e.x, z: e.z, hx: 0.95, hz: 1.35, h: 1.2, alive: false, hp: 1e9, kind: 'vehicle', obb: true, nonav: true, moving: true, vehicle: {
      team: -1,
      damage: (d) => {
        if (!w.alive || w.riding || w.mv || d <= 0) return;
        w.hp -= d; w.flash = 0.12; g.fx.sparks(w.x, 0.9, w.z, 4, 0xffd84a, 5);
        if (w.hp <= 0) {
          w.alive = false; if (w.body) w.body.remove(); if (w.ob && W.removeObstacle) W.removeObstacle(w.ob);
          g.explode(w.x, w.z, 2.8, 70, 0, { color: this.war ? 0x4ad8ff : 0xffd84a });
          const idx = this.meshes.indexOf(w.m); if (idx >= 0) this.meshes.splice(idx, 1);
          if (g.wrecks) g.wrecks.add(w.m, { vy: 5, floor: 0.12, life: 4, smoke: true }); else w.m.visible = false;
          g.floatText(w.x, 2.8, w.z, this.tx(['Sled kaput!', 'SLED WRECKED']), 'warn');
        }
      },
    } });
    return true;
  }
  _wingTick(dt) {
    const w = this.wing, g = this.g, K = FRIENDLY.wing, p = g.player, a = w.ally, W = this.W, o = w._o || (w._o = { x: 0, z: 0 });
    if (!w.alive) return;
    w.flash = Math.max(0, (w.flash || 0) - dt);
    const stepOn = (ent, tx, tz, stopR) => {
      const dx = tx - ent.x, dz = tz - ent.z, d = Math.hypot(dx, dz); if (d < stopR) return false;
      let ux = dx / d, uz = dz / d;
      if ((d > 10 || (W.los && !W.los(ent.x, ent.z, tx, tz)) || wetBetween(W, ent.x, ent.z, tx, tz)) && g.flow && W.flowDir && Math.hypot(tx - p.x, tz - p.z) < 10 && W.flowDir(g.flow, ent.x, ent.z, o)) { ux = o.x; uz = o.z; }
      const ox = ent.x, oz = ent.z, nx = ox + ux * K.speed * dt, nz = oz + uz * K.speed * dt;
      if (groundOk(W, nx, nz, 1.1)) { ent.x = nx; ent.z = nz; if (W.collide) W.collide(ent, 1.0); if (!groundOk(W, ent.x, ent.z, 0.8)) { ent.x = ox; ent.z = oz; } }
      w.yaw = Math.atan2(ux, uz);
      return true;
    };
    if (w.riding) {
      if (!a.alive) { w.riding = false; }
      else {
        if (!stepOn(a, p.x, p.z, 7)) { w.riding = false; g.fx.dust(a.x, a.z, 6, 0.4, 2); }
        else { if (a.mech && a.mech.root) { a.mech.root.position.x = a.x; a.mech.root.position.z = a.z; } if (Math.random() < dt * 12) g.fx.dust(a.x - Math.sin(w.yaw) * 1.6, a.z - Math.cos(w.yaw) * 1.6, 1, 0.3, 1); }
        w.x = a.x; w.z = a.z;
      }
    } else {
      const d = Math.hypot(p.x - w.x, p.z - w.z);
      if (!w.mv && d > K.follow) { const q = W.freePoint(p.x, p.z, 5, 9); if (q && groundOk(W, q.x, q.z, 1.4)) w.mv = q; }
      if (w.mv) { w.mvT = (w.mvT || 0) + dt; if (!stepOn(w, w.mv.x, w.mv.z, 1.0) || w.mvT > 6) { w.mv = null; w.mvT = 0; } }
      else { w.cd -= dt; let best = null, bd = K.range; for (const e of g.enemies) { if (!e.alive || (e.post && e.post.asleep)) continue; const dd = Math.hypot(e.x - w.x, e.z - w.z); if (dd < bd && (!W.los || W.los(w.x, w.z, e.x, e.z))) { best = e; bd = dd; } }
        if (best) { const ang = Math.atan2(best.x - w.x, best.z - w.z); w.yaw += Math.atan2(Math.sin(ang - w.yaw), Math.cos(ang - w.yaw)) * Math.min(1, dt * 6); if (w.cd <= 0) { w.cd = K.gunEvery; g.proj.spawn({ team: 0, kind: 'bullet', x: w.x + Math.sin(w.yaw) * 1.0, y: (W.heightAt(w.x, w.z) || 0) + 1.3, z: w.z + Math.cos(w.yaw) * 1.0, ang: w.yaw + (Math.random() - 0.5) * 0.06, speed: 40, life: 0.5, dmg: K.gunDmg, color: this.war ? 0x4ad8ff : 0xffe9a0, wid: 0.1, len: 0.6 }); } } }
    }
    const moving = w.riding || w.mv, gs = groundSlope(W, w.x, w.z, Math.sin(w.yaw), Math.cos(w.yaw), 1.3);
    w.m.rotation.order = 'YXZ'; w.m.position.set(w.x, gs.y + (moving ? 0.35 : 0.12) + Math.sin(this.t * 3) * 0.04, w.z); w.m.rotation.y = w.yaw; w.m.rotation.x = gs.pitch + (moving ? -0.06 : 0);
    w.m.visible = w.flash > 0 ? Math.sin(this.t * 80) > 0 : true;
    // parked, the sled is solid (and light: it can be nudged); skimming along it is clear of the ground
    if (!w.body) w.body = this._body({ kind: 'sled', x: w.x, z: w.z, yaw: w.yaw, ...FRIENDLY.hull.sled, on: false, onNudge: (dx, dz) => { w.x += dx; w.z += dz; } });
    w.body.on = !moving; w.body.set(w.x, w.z, w.yaw, 0);
    if (w.ob) { w.ob.alive = !moving; w.ob.x = w.x; w.ob.z = w.z; }
  }

  update(dt, input) {
    this.t += dt; if (!this.ready) { if (this.t > 0.05) this._init(); return; }
    input = this.inp = input || this.g.input || (this.g.app && this.g.app.input);
    if (this.g.player) this.g.player.riding = !!this.ride; // a rider is carried at an odd height (a ferry deck sits below ground level): marked moves must still reach them (moves.js strike)
    if (this.ferry) this.safe(() => this._ferryTick(dt)); if (this.cable) this.safe(() => this._cableTick(dt)); if (this.kitTraffic && this.kitTraffic.length) this.safe(() => this._kitTrafficTick(dt)); else if (this.traffic && this.traffic.length) this.safe(() => this._trafficTick(dt));
    if (this.truck) this.safe(() => this._truckTick(dt));
    this.safe(() => this._supplyTick(dt, input)); this.safe(() => this._ambTick(dt)); if (this.wing) this.safe(() => this._wingTick(dt));
  }

  dispose() {
    const g = this.g, C = g.content;
    if (this.ride && g.player) g.player.y = 0;
    for (const m of this.meshes) { m.traverse((q) => q.geometry && q.geometry.dispose()); g.scene.remove(m); }
    for (const o of this.mach) { if (o.ring) { if (o.ring.geometry) o.ring.geometry.dispose(); g.scene.remove(o.ring); } if (C && C.machines) { const i = C.machines.indexOf(o); if (i >= 0) C.machines.splice(i, 1); } }
    for (const b of this.bodies || []) b.remove();
    for (const v of this.kit) { try { v.dispose(); } catch (e) { report('vehFriendly:kitDispose', e); } } this.kit.length = 0;
    for (const v of this.fleet || []) { try { vehiclesOf(g).delete(v); } catch (e) { report('vehFriendly:fleetDelete', e); } }
    this.meshes.length = 0; this.mach.length = 0; this.targetsList.length = 0; if (g.vehFriendly === this) g.vehFriendly = null;
  }
}

// ---- 37: push a cart to the mark (a side objective) ---------------------------------------------------------------------
SIDE.tow = function (C) {
  const g = C.g, W = g.world, T = FRIENDLY.tow, pl = g.player, a = C.spot(9, 15, pl); let t = null;
  for (let i = 0; i < 12 && !t; i++) { const q = C.spot(30, 46, pl); if (q && W.reachable(a.x, a.z, q.x, q.z) && Math.hypot(q.x - a.x, q.z - a.z) > 22) t = q; }
  if (!t) t = C.spot(22, 34, pl);
  const b = new Builder(C.P); MODELS.cart(b, C.war, C.P); const m = b.build(); g.scene.add(m);
  const sCol = ink('side');
  const mk = C.marker(t.x, t.z, 3, sCol, 0.55), mk2 = C.marker(a.x, a.z, 1.6, sCol, 0.4);
  const db = new Builder(C.P);
  if (C.war) {
    db.cyl(0x282d36, 1.15, 1.28, 0.18, 8, 0, 0.09, 0);
    db.cbox(0x3a404c, 0.92, 1.25, 0.72, 0, 0.72, -1.35, 0.05);
    db.gbox(sCol, 2.2, 0.62, 0.22, 0.06, 0, 1.05, -0.97);
    for (const s of [-1, 1]) { db.cyl(0x4a525e, 0.07, 0.09, 1.65, 6, s * 1.15, 0.85, -1.1); db.gball(sCol, 2.4, 0.13, 0, s * 1.15, 1.72, -1.1); }
  } else {
    db.cbox(0xfffbe8, 1.65, 0.78, 0.92, 0, 0.42, -1.35, 0.06);
    db.box(sCol, 1.72, 0.18, 0.98, 0, 0.72, -1.35);
    for (const s of [-1, 1]) {
      db.cyl(0x7a5234, 0.05, 0.06, 2.15, 6, s * 1.15, 1.08, -1.35);
      db.ball(s > 0 ? 0xff8ab0 : 0x6fd0ff, 0.24, 1, s * 1.22, 2.38, -1.35, 0.9, 1.15, 0.9);
    }
    db.box(0x7a5234, 2.38, 0.06, 0.06, 0, 2.12, -1.35);
    for (let k = -2; k <= 2; k++) db.cone(k % 2 ? 0xffd84a : sCol, 0.14, 0.28, 4, k * 0.42, 1.96, -1.35, Math.PI);
  }
  const dest = db.build(); dest.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
  dest.position.set(t.x, g.levelAt ? g.levelAt(t.x, t.z) : 0, t.z); g.scene.add(dest);
  if (C.addLabel) C.addLabel(t.x, t.z, 3, 2.75, ['Party table · wheel the cake here', 'BREACH MARK · PUSH CHARGE HERE'], sCol);
  const cart = { x: a.x, z: a.z, radius: 1.0, yaw: 0 }; let hp = T.hp, started = false, far = 0;
  // solid to you and to hostiles, but on its own guided way: walking into it does not shove it off course, it rolls when you are beside it
  const body = new Solid(g, { kind: 'tow', owner: cart, x: cart.x, z: cart.z, ...FRIENDLY.hull.tow, fixed: true });
  return { reward: T.reward, name: ['Wheel the cake to the party', 'PUSH THE CHARGE CART TO THE MARK'], pos: a,
    _dbg: () => ({ x: cart.x, z: cart.z, t, hp }),
    text: () => Math.round(Math.hypot(t.x - cart.x, t.z - cart.z)) + ' m' + (hp < T.hp ? '  ' + Math.round((hp / T.hp) * 100) + '%' : ''),
    update(dt) {
      const dx = cart.x - pl.x, dz = cart.z - pl.z, d = Math.hypot(dx, dz) || 1, sp = Math.hypot(pl.vx, pl.vz);
      if (pl.alive && d < T.escort) { // walk with it: the cart rolls while you are beside it and stops when you leave (pushing from behind was easy to get wrong)
        // the cart runs on a rail of its own: any push from behind sends it along the level's way to the mark (a flow field round
        // cover), at your pace, so it cannot be wedged into a corner or shoved off the route
        const ox = cart.x, oz = cart.z; let ux = dx / d, uz = dz / d;
        const bm = bridgeMask(W);
        if (W.makeFlow && W.computeFlow && W.flowDir) {
          if (!cart.flow || cart.bm !== bm) { cart.flow = cart.flow || W.makeFlow(); cart.bm = bm; W.computeFlow(cart.flow, t.x, t.z); cart.o = { x: 0, z: 0 }; }
          const tx0 = t.x - cart.x, tz0 = t.z - cart.z, td = Math.hypot(tx0, tz0) || 1;
          if (td < 8 && (!W.los || W.los(cart.x, cart.z, t.x, t.z)) && !wetBetween(W, cart.x, cart.z, t.x, t.z)) { ux = tx0 / td; uz = tz0 / td; }
          else if (W.flowDir(cart.flow, cart.x, cart.z, cart.o)) { ux = cart.o.x; uz = cart.o.z; }
        }
        const v = T.roll, nx = ox + ux * v * dt, nz = oz + uz * v * dt;
        if (groundOk(W, nx, nz, 1.0)) { cart.x = nx; cart.z = nz; W.collide(cart, 1.0); if (!groundOk(W, cart.x, cart.z, 0.8)) { cart.x = ox; cart.z = oz; } }
        const mv = Math.hypot(cart.x - ox, cart.z - oz); if (mv > 1e-3) { const ya = Math.atan2(cart.x - ox, cart.z - oz); cart.yaw += Math.atan2(Math.sin(ya - cart.yaw), Math.cos(ya - cart.yaw)) * Math.min(1, dt * 5); far += mv; }
        if (!started) { started = true; mk2.visible = false; }
      }
      const foes = C.foes(cart.x, cart.z, 6); if (foes && started) hp -= foes * 2.4 * dt;
      { const gs = groundSlope(W, cart.x, cart.z, Math.sin(cart.yaw), Math.cos(cart.yaw), 1.0); m.rotation.order = 'YXZ'; m.position.set(cart.x, gs.y, cart.z); m.rotation.y = cart.yaw; m.rotation.x = gs.pitch; } mk2.position.x = cart.x; mk2.position.z = cart.z; body.set(cart.x, cart.z, cart.yaw, dt);
      if (hp <= 0) { g.fx.dust(cart.x, cart.z, 12, 0.6, 3); if (C.war) g.fx.ring(cart.x, cart.z, 0.5, 5, 0.4, 0xff4a3a, 2); m.visible = false; body.remove(); return 'fail'; }
      if (Math.hypot(t.x - cart.x, t.z - cart.z) < T.done) { if (C.war) { g.fx.ring(t.x, t.z, 0.6, 7, 0.5, 0xffd84a, 2.4); g.audio.play('explode', { vol: 0.7 }); m.visible = false; } else { if (g.fx._confetti) g.fx._confetti(t.x, 2.5, t.z, 24); g.audio.play('buy'); } g.zones.orb(t.x + 1.6, t.z, 'mend'); if (C.war) body.remove(); return 'done'; }
      return null;
    },
    dispose() { body.remove(); g.scene.remove(m); g.scene.remove(dest); g.scene.remove(mk); g.scene.remove(mk2); C.drop(m); C.drop(dest); C.drop(mk); C.drop(mk2); } };
};
for (const id of ['m4', 'm8', 'm9']) if (PLAN[id] && !PLAN[id].side.includes('tow')) PLAN[id].side.push('tow');
