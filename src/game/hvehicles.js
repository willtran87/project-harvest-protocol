// @ts-check
// Hostile vehicles. Eight kinds that drive (or fly) rather than walk, each with one marked action, a weak point and a counter:
//   v_carrier  brings a squad in from a gateway and lets it out; stop it first and the squad never arrives
//   v_crawler  slow armoured mini-boss: front shrugs hits off, tracks can be thrown, the rear is soft
//   v_relay    parks, raises a mast, and every hostile near it hits harder until the mast is shot off
//   v_harvest  war: collects what the fallen left, and whoever is lying out alive; market: a tidy-up cart worth stopping
//   v_bike     outriders: a pack that circles, drops timed charges and throws a line
//   v_gunship  crosses overhead along a marked lane; lose both engines and it comes down as cover
//   v_ram      marks a lane and runs it; into a wall it stuns itself, and it flattens hostiles in the way
//   v_van      a mobile nest for the swarm tier
// They sit in battle.enemies with the same surface an Enemy has (x, z, radius, hp, alive, takeDamage, die, update, knock, stunT...),
// so shots, blasts, abilities, the minimap, the director's frame budget and wave objectives treat them as hostiles.
// They have no `mech`, so squads (tactics.js) and modifiers leave them alone.
// Models come from buildVehicle() below, which follows the shared vehicle-kit contract ({ group, body, wheels, lights, parts, footprint }).
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder, toonMat } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { tele } from './telegraph.js';
import { mvKit as K, MOVE } from './moves.js';
import { bossRun } from './bosskit.js';
import { stageOf } from './bossstage.js';
import { buildVehicle as buildKit, Solid, groundOk, wetBetween, bridgeMask, groundSlope, landRay } from './vehkit.js';
import { detail, buildGunship, lift } from './hvehicle-models.js';
import { warSurface } from '../mech/warsurf.js';
import { TOUGH, toughOf } from '../data/tough.js';
import { control, shoveK, slowMul } from './control.js';
import { claimSurvivor, releaseSurvivor } from './vehicles-friendly.js'; // a survivor goes to whichever of the harvester and the recovery skiff reaches them first
import { LOOK_DEF, buildLook, wayDrive, riderTick, crawlerBay } from './entries-veh.js'; // transports that bring a group in on an entrance run: their looks, and how they drive while on one

import { HVEH_DEFS, HVEH_TABLE, HVEH } from '../data/enemy-defs.js';
export { HVEH_DEFS, HVEH_TABLE, HVEH };

const war = () => Theme.idx === 1;
const hyp = Math.hypot;
const O = { x: 0, z: 0 };
const CH = 0xff78dc; // the Chorus's colour (war)

// ---------------------------------------------------------------------------------------------------------------
// Models. Forward is +z. One merged body, a wheel mesh per axle, and at most two moving parts.
let MAT; // the material of the vehicle being built (one per vehicle: its own hit flash and damage look)
function part(fn, x = 0, y = 0, z = 0) { const b = new Builder(); fn(b); const m = b.build(MAT); m.position.set(x, y, z); return m; }

// Ground vehicles are built on the shared kit (vehkit.js): its chassis, cab, driver, headlights, tail lights and axles, with this
// vehicle's own bold pieces added through spec.dress and its moving parts hung on the body afterwards.
const KSPEC = {
  carrier: { len: 6.2, wid: 2.5, hgt: 1.9, wheels: 6, cab: true, driver: true, style: 'box', lamp: true },
  crawler: { len: 6.6, wid: 4.2, hgt: 1.6, wheels: 'tracks', wheelR: 0.6, cab: false, driver: false, style: 'box' },
  relay: { len: 5.0, wid: 2.3, hgt: 1.9, wheels: 4, cab: true, driver: true, style: 'flat' },
  harvest: { len: 6.0, wid: 3.3, hgt: 2.0, wheels: 6, wheelR: 0.6, cab: true, driver: true, style: 'box', lamp: true },
  bike: { len: 1.9, wid: 0.55, hgt: 0.55, wheels: 2, inline: true, wheelR: 0.36, cab: false, driver: false, style: 'box' },
  ram: { len: 4.6, wid: 2.3, hgt: 1.5, wheels: 4, wheelR: 0.52, cab: true, driver: true, style: 'box' },
  van: { len: 4.6, wid: 2.3, hgt: 2.0, wheels: 4, cab: true, driver: true, style: 'box' },
};
export function buildHostile(kind, pal, P, W, mat, isBoss = false) {
  if (kind === 'gunship') return buildGunship(pal, W, mat);
  MAT = mat;
  const A = W ? lift(pal.A, 1.5) : pal.A, B = pal.B, M = W ? lift(pal.M, 1.5) : pal.M, D = W ? 0x3a3e46 : 0x6a5a55, L = W ? 0x9aa2b0 : 0xfff6dc, G = W ? CH : 0xffe9a0, H2 = Math.PI / 2;
  const dress = (b, S, war_, d) => {
    const f = d.floor, Hh = d.H, Ln = d.L, Wd = d.W, top = f + Hh;
    if (kind === 'carrier') { if (W) { for (const s of [-1, 1]) b.gbox(G, 1.6, 0.08, 0.3, Ln * 0.5, s * (Wd / 2 + 0.02), f + Hh * 0.55, -Ln * 0.14); b.box(D, Wd * 1.04, 0.5, 0.2, 0, f + 0.3, Ln / 2 + 0.12); } else { b.cbox(B, Wd * 1.08, 0.12, Ln * 0.74, 0, top + 0.1, -Ln * 0.13, 0.04); for (let i = 0; i < 4; i++) b.box(i % 2 ? 0xfff6dc : B, Wd * 0.27, 0.06, Ln * 0.745, -Wd * 0.405 + i * Wd * 0.27, top + 0.17, -Ln * 0.13); } }
    else if (kind === 'crawler') {
      b.tbox(A, Wd, 1.4, 1.8, 0.85, 0.3, 0, f + 0.75, Ln / 2 + 0.6, 0, 0, 0, 0, -0.5); b.cbox(M, Wd * 0.76, 0.9, Ln * 0.5, 0, top + 0.45, -0.4, 0.12); // raked glacis, upper deck
      b.cbox(D, 2.2, 0.9, 0.7, 0, f + 0.6, -Ln / 2 - 0.2, 0.06); for (const s of [-1, 1]) b.gcyl(W ? 0xff6a20 : 0xffd84a, 2.2, 0.3, 0.3, 0.5, 8, s * 0.6, f + 0.6, -Ln / 2 - 0.6, H2); // exhausts: the soft rear
      if (W) { b.box(0xffd020, Wd * 1.01, 0.2, 0.5, 0, f + 0.2, Ln / 2 + 0.2); for (const s of [-1, 1]) b.gbox(G, 1.6, 0.1, 0.24, 2.4, s * Wd * 0.385, top + 0.6, -0.4); } else { b.cyl(0xfff6dc, 1.5, 1.6, 0.3, 14, 0, top + 1.05, -0.4); b.cyl(B, 1.1, 1.2, 0.3, 14, 0, top + 1.35, -0.4); b.ball(0xff5a6a, 0.3, 1, 0, top + 1.75, -0.4); }
      if (isBoss) {
        for (const s of [-1, 1]) {
          b.cbox(W ? D : B, 0.34, 0.68, Ln * 0.82, s * (Wd * 0.5 + 0.14), f + 0.42, 0.05, 0.05);
          b.tbox(W ? 0xffd020 : 0xfff6dc, 0.38, 0.48, 0.72, 0.5, 0.35, s * Wd * 0.34, f + 0.36, Ln / 2 + 1.35, 0, 0, 0, 0, -0.4);
        }
      }
    } else if (kind === 'relay') { b.cbox(D, 1.5, 0.5, 1.5, 0, f + Hh * 0.3 + 0.3, -1.2, 0.08); for (const s of [-1, 1]) b.gbox(G, 1.8, 0.08, 0.2, 2.0, s * (Wd / 2 + 0.02), f + Hh * 0.2, -1.0); }
    else if (kind === 'harvest') {
      if (W) { for (const s of [-1, 1]) { b.cyl(D, 0.2, 0.2, 1.6, 6, s * 1.3, top + 0.7, -Ln * 0.4); b.gbox(0xd0f040, 1.6, 0.1, 0.9, 0.5, s * (Wd / 2 + 0.03), f + Hh * 0.5, -0.8); } }
      else { b.box(0xfff6dc, Wd * 1.03, 0.5, Ln * 0.6, 0, f + Hh * 0.55, -0.9); for (let i = 0; i < 3; i++) b.cyl(0xfff6dc, 0.6 - i * 0.05, 0.6 - i * 0.05, 0.08, 10, -0.9 + i * 0.9, top + 0.06 + i * 0.09, -0.6); }
    } else if (kind === 'bike') {
      b.tbox(A, 0.58, 0.44, 0.52, 0.58, 0.78, 0, f + 0.58, 0.68, -0.18);
      b.cbox(B, 0.68, 0.54, 0.62, 0, f + 0.56, -0.7, 0.1);
      b.cyl(D, 0.045, 0.045, 0.86, 5, 0, f + 0.84, 0.58, 0.36);
      b.cyl(D, 0.035, 0.035, 0.84, 6, 0, f + 1.18, 0.74, 0, 0, H2);
      for (const s of [-1, 1]) {
        b.cyl(0x1a1c22, 0.048, 0.048, 0.16, 6, s * 0.38, f + 1.18, 0.74, 0, 0, H2);
        b.cyl(W ? M : 0x7a5a48, 0.055, 0.065, 0.56, 5, s * 0.24, f + 1.16, 0.36, 1.12, 0, s * -0.18);
      }
      b.gball(W ? 0xff5a2a : 0xffe9a8, 2.1, 0.11, 0, 0, f + 0.78, 0.94);
      b.cbox(W ? M : 0x7a5a48, 0.42, 0.58, 0.36, 0, f + 1.06, -0.08, 0.09, 0.2);
      b.ball(W ? D : 0xf2c9a0, 0.22, 1, 0, f + 1.55, 0.0);
      b.ball(W ? A : B, 0.24, 1, 0, f + 1.6, -0.03, 1, 0.76, 1.06);
      if (W) {
        b.gbox(G, 2.0, 0.28, 0.08, 0.08, 0, f + 1.56, 0.19);
        b.torus(0xffd020, 0.2, 0.035, 0, f + 0.92, -0.82, H2, 0, 0, 8);
      }
    } else if (kind === 'ram') {
      b.tbox(W ? D : 0xfff6dc, Wd * 1.22, 1.5, 1.0, 0.8, 0.3, 0, f + 0.6, Ln / 2 + 0.45, 0, 0, 0, 0, -0.35); b.box(W ? 0xffd020 : B, Wd * 1.24, 0.24, 0.3, 0, f, Ln / 2 + 0.95); // the plough
      for (const s of [-1, 1]) { b.cyl(D, 0.16, 0.2, 1.3, 6, s * 0.9, top + 0.5, -Ln * 0.3); b.gcyl(W ? 0xff6a20 : 0xfff0b0, 1.8, 0.12, 0.12, 0.1, 6, s * 0.9, top + 1.18, -Ln * 0.3); }
    } else { // van
      if (W) { for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.gcyl(0x8ad840, 1.6, 0.26, 0.26, 0.14, 8, s * (Wd / 2 + 0.02), f + 0.7 + (i % 2) * 0.6, -1.7 + i * 0.9, 0, 0, H2); b.cbox(D, 1.6, 0.5, 2.0, 0, top + 0.25, -0.9, 0.08); }
      else { b.cone(0xf2a65a, 0.5, 1.1, 8, 0, top + 0.55, -0.6, Math.PI); b.ball(0xff8ab0, 0.56, 1, 0, top + 1.2, -0.6); b.ball(0xfff6dc, 0.44, 1, 0.1, top + 1.75, -0.6); }
    }
    detail(kind, b, W, d, S, { A, B, M, D, L, G }); // the second and third reads (hvehicle-models.js)
  };
  const S = KSPEC[kind];
  const built = buildKit({ kind: 'h_' + kind, ...S, lamp: S.lamp && W, palette: [A, W ? M : kind === 'van' || kind === 'carrier' ? 0xfff2d8 : B], accents: [B, W ? G : 0xffd84a], mat, dress }, P, W);
  const d = built.dims, f = d.floor, top = f + d.H, parts = built.parts;
  if (kind === 'carrier') parts.ramp = part((q) => {
    q.cbox(W ? D : B, d.W * 0.88, 1.52, 0.14, 0, 0.76, 0, 0.04);
    for (const s of [-1, 1]) {
      q.cbox(W ? M : 0xfff6dc, 0.14, 1.54, 0.2, s * d.W * 0.41, 0.77, 0, 0.02);
      q.cyl(L, 0.045, 0.045, 1.38, 6, s * d.W * 0.36, 0.74, 0.09);
      q.cyl(D, 0.055, 0.055, 0.24, 6, s * d.W * 0.3, 0.04, 0, 0, 0, H2);
    }
    for (let k = 0; k < 5; k++) q.box(W ? (k % 2 ? 0xffd020 : 0x16181c) : L, d.W * 0.72, 0.065, 0.18, 0, 0.22 + k * 0.28, 0);
  }, 0, f + 0.05, -d.L / 2 - 0.12);
  if (kind === 'crawler') {
    parts.turret = part((q) => {
      if (W) {
        q.tbox(M, isBoss ? 2.15 : 1.85, isBoss ? 0.96 : 0.82, isBoss ? 2.35 : 2.1, 0.82, 0.86, 0, 0.44, -0.05);
        q.cbox(D, isBoss ? 1.18 : 0.86, 0.58, 0.64, 0, 0.48, 1.15, 0.08);
        if (isBoss) {
          for (const s of [-0.36, 0.36]) {
            q.cyl(D, 0.2, 0.26, 3.05, 10, s, 0.5, 2.22, H2);
            q.cbox(0xffd020, 0.38, 0.42, 0.48, s, 0.5, 3.68, 0.05);
          }
          q.cyl(D, 0.34, 0.4, 1.05, 10, 0, 1.12, -0.35, H2 - 0.72);
          q.gtorus(0x7ae8ff, 2.0, 0.34, 0.045, 0, 1.46, 0.0, 0.85, 0, 0, 10);
        } else {
          q.cyl(D, 0.23, 0.29, 2.85, 10, 0, 0.5, 2.15, H2);
          q.cbox(0xffd020, 0.58, 0.46, 0.52, 0, 0.5, 3.55, 0.06);
        }
        q.cyl(L, 0.11, 0.11, 1.5, 6, 0, 0.78, 1.75, H2);
        for (const s of [-1, 1]) {
          if (!isBoss) q.box(0x14161a, 0.08, 0.24, 0.22, s * 0.27, 0.5, 3.55);
          for (let k = 0; k < 2; k++) q.cyl(D, 0.07, 0.07, 0.34, 6, s * (isBoss ? 1.06 : 0.92), 0.56 + k * 0.16, 0.45, H2 - 0.35, s * 0.25, 0);
        }
        q.cyl(D, 0.38, 0.42, 0.2, 10, -0.42, 0.96, -0.25);
        q.gbox(G, 2.0, 0.34, 0.14, 0.26, 0.46, 0.96, 0.38);
        q.cbox(D, 1.4, 0.36, 0.42, 0, 0.52, -1.25, 0.04);
      } else {
        q.cyl(0xfff6dc, isBoss ? 1.02 : 0.84, isBoss ? 1.12 : 0.94, 0.62, 14, 0, 0.32, 0.28);
        q.torus(0xffd84a, isBoss ? 1.04 : 0.86, 0.06, 0, 0.6, 0.28, H2, 0, 0, 14);
        q.ball(0xffffff, isBoss ? 0.74 : 0.62, 1, 0, 0.8, 0.28, 1, 0.65, 1);
        q.ball(0xd8442f, 0.18, 1, 0, 1.24, 0.28);
        for (const s of [-1, 1]) {
          q.cyl(B, 0.24, 0.24, 0.52, 10, s * (isBoss ? 0.9 : 0.76), 0.44, 0.2, 0, 0, H2);
          q.cyl(0xffd84a, 0.07, 0.07, 1.2, 6, s * 0.46, 0.64, 1.28, H2);
        }
        if (isBoss) {
          for (const s of [-0.34, 0.34]) {
            q.cyl(0xffd84a, 0.19, 0.28, 2.7, 12, s, 0.5, 2.02, H2);
            q.cone(0xfff6dc, 0.32, 0.48, 10, s, 0.5, 3.5, H2);
          }
          q.cyl(0x9a6a34, 0.34, 0.4, 0.72, 12, 0, 1.18, -0.32, H2 - 0.78);
          q.torus(0xffd84a, 0.35, 0.05, 0, 1.44, -0.06, 0.78, 0, 0, 12);
        } else {
          q.cyl(0xffd84a, 0.24, 0.36, 2.55, 12, 0, 0.48, 1.95, H2);
          for (const z of [1.15, 1.75, 2.35]) q.torus(B, 0.31 - (z - 1.15) * 0.03, 0.045, 0, 0.48, z, 0, 0, 0, 10);
          q.cone(0xfff6dc, 0.4, 0.56, 10, 0, 0.48, 3.4, H2);
          q.torus(B, 0.36, 0.05, 0, 0.48, 3.16, 0, 0, 0, 10);
        }
      }
    }, 0, top + 0.9, 0.2);
    if (isBoss) {
      parts.governor = part((q) => {
        if (W) {
          q.cyl(D, 0.72, 0.86, 0.46, 10, 0, 0.23, 0);
          q.cbox(0xffd020, 0.95, 0.18, 0.95, 0, 0.5, 0, 0.04);
          q.gcyl(0x4affc8, 2.0, 0.46, 0.46, 0.16, 10, 0, 0.36, 0);
        } else {
          q.cyl(0xfff6dc, 0.85, 0.98, 0.36, 14, 0, 0.18, 0);
          q.cone(B, 0.92, 0.44, 14, 0, 0.56, 0);
          q.ball(0xffd84a, 0.18, 1, 0, 0.84, 0);
        }
      }, 0, top + 0.88, -1.65);
      parts.berserkGlow = part((q) => {
        const col = W ? 0xff3b1a : 0xff6a2a;
        q.gcyl(col, 2.8, 0.62, 0.72, 0.36, 10, 0, 0.18, -1.65);
        for (const s of [-1, 1]) {
          q.gbox(col, 2.6, 0.16, 0.36, 2.6, s * d.W * 0.39, 0.14, -0.45);
          q.gcyl(col, 2.6, 0.22, 0.26, 0.62, 8, s * 0.88, 0.32, -1.7, -0.25, 0, s * -0.22);
        }
      }, 0, top + 0.62, 0);
      parts.berserkGlow.visible = false;
    }
  }
  if (kind === 'relay') parts.mast = part((q) => {
    q.cyl(D, 0.15, 0.22, 3.4, 8, 0, 1.7, 0);
    for (const y of [1.0, 2.0, 2.9]) q.box(L, 0.52, 0.05, 0.05, 0, y, 0);
    q.cyl(L, 0.92, 0.22, 0.38, 12, 0, 3.5, 0);
    q.torus(D, 0.88, 0.04, 0, 3.68, 0, H2, 0, 0, 12);
    q.gball(G, 2.6, 0.2, 1, 0, 4.02, 0);
    for (const s of [-1, 1]) { q.box(D, 0.36, 0.05, 0.05, s * 0.2, 2.4, 0); q.gbox(G, 1.8, 0.07, 0.74, 0.14, s * 0.38, 2.4, 0); }
    if (!W) q.torus(0xffd84a, 0.62, 0.07, 0, 3.0, 0, 0.3);
  }, 0, f + d.H * 0.3 + 0.55, -1.2);
  if (kind === 'harvest') parts.scoop = part((q) => {
    q.cbox(W ? D : B, d.W * 1.06, 0.56, 0.34, 0, 0.02, 1.3, 0.05);
    q.axle(W ? 0x23262e : 0xffd84a, W ? 0.26 : 0.32, d.W * 0.96, 12, 0, -0.1, 1.46);
    for (const s of [-1, 1]) {
      q.cbox(M, 0.24, 0.38, 1.58, s * 1.54, 0.1, 0.62, 0.04);
      q.cyl(L, 0.06, 0.07, 1.15, 6, s * 1.32, 0.36, 0.65, H2 - 0.28);
      q.axle(L, 0.14, 0.18, 8, s * (d.W * 0.49), -0.1, 1.46);
    }
    if (W) {
      for (let i = 0; i < 6; i++) q.box(i % 2 ? 0x16181c : 0xffd020, d.W * 0.16, 0.14, 0.05, -d.W * 0.4 + i * d.W * 0.16, 0.2, 1.48);
      for (let i = 0; i < 7; i++) q.cone(L, 0.13, 0.54, 5, -1.44 + i * 0.48, -0.18, 1.6, H2 + 0.48);
    } else {
      for (let i = 0; i < 6; i++) q.torus(i % 2 ? 0xfff6dc : 0x9ad8ff, 0.32, 0.045, -1.25 + i * 0.5, -0.1, 1.46, 0, H2, 0, 10);
    }
  }, 0, f + 0.25, d.L / 2 - 0.2);
  if (kind === 'van') parts.hatch = part((q) => {
    q.cbox(W ? D : 0xfff6dc, d.W * 0.86, 1.52, 0.12, 0, -0.76, 0, 0.04);
    q.cbox(W ? M : B, d.W * 0.76, 1.34, 0.14, 0, -0.76, 0, 0.03);
    for (const s of [-1, 1]) {
      q.cyl(L, 0.035, 0.035, 0.92, 5, s * d.W * 0.36, -0.52, 0.08, 0.22);
      q.cbox(L, 0.12, 0.08, 0.16, s * d.W * 0.3, -0.03, 0, 0.02);
    }
    for (let k = 0; k < 4; k++) q.box(W ? (k % 2 ? 0x8ad840 : 0x16181c) : 0xfff6dc, d.W * 0.68, 0.06, 0.16, 0, -0.3 - k * 0.32, 0);
  }, 0, top - 0.1, -d.L / 2 - 0.1);
  for (const k of ['ramp', 'turret', 'governor', 'berserkGlow', 'mast', 'scoop', 'hatch']) if (parts[k]) { parts[k].traverse((o) => { if (o.isMesh) o.castShadow = true; }); built.body.add(parts[k]); }
  return built;
}

// ---------------------------------------------------------------------------------------------------------------
// a vehicle's model and its own material (one per vehicle: its hit flash and damage look)
function makeShell(g, type, look, def) {
  const isBoss = look === 'boss';
  const mat = toonMat(), pal = def.pal[Theme.idx]; { const U = mat.userData; if (U.rim) { U.rim.value = war() ? 1.5 : 0.42; if (war()) U.rimColor.value.set(CH); } if (U.char) U.char.value = 0.5; if (U.dmgColor) U.dmgColor.value.set(war() ? 0x100e12 : 0x6a3a22); }
  if (war()) warSurface(mat, true, 3 + ((Math.random() * 90) | 0), true); // the frames' painted plating, so the big planes read as armour
  const built = (!isBoss && look && buildLook(look, pal, g.world.pal, war(), mat)) || buildHostile(look === 'van' ? 'van' : def.vehicle, pal, g.world.pal, war(), mat, isBoss);
  if (isBoss) built.group.scale.setScalar(2);
  return { mat, built };
}

class HVeh {
  constructor(sys, type, x, z, opts = {}) {
    const g = sys.g, isBossLook = opts.look === 'boss', lk = !isBossLook && opts.look && LOOK_DEF[opts.look], def = lk ? { ...HVEH_DEFS[type], ...lk } : HVEH_DEFS[type]; // opts.look: a transport dressed as something else (van, boat, float, gondola, trolley: entries-veh.js), or 'boss' for the 2x super-crawler
    const sc = (this.bossScale = opts.bossScale || (isBossLook ? 2 : 1));
    this.look = isBossLook ? 'boss' : lk ? opts.look : null; this.way = opts.way || null; // way: it is bringing a group in (entries-veh.js drives it)
    this.game = g; this.sys = sys; this.def = def; this.type = type; this.rtype = type; this.kind = def.vehicle; this.team = 1; this.isVehicle = true;
    this.name = def.name[Theme.idx]; this.pal = def.pal[Theme.idx];
    this.x = x; this.z = z; this.y = 0; this.gy = 0; this.vx = 0; this.vz = 0; this.kx = 0; this.kz = 0; this.spd = 0;
    this.radius = def.radius * sc; this.navR = sc > 1 ? 2.65 : this.radius;
    this.berserk = false; this.spdK = 1; this.turnK = 1; this._dozeT = 0; this._trailOn = 0; this._trailT = 0; this._trailX = 1e9; this._trailZ = 1e9; this._spinT = 0; this._spinDur = 0; this._spinFrom = 0; this._spinDir = 1;
    const tk = opts.hpMul ? 1 : toughOf(type, def); // a tuned set-piece (the crawler boss) keeps its own numbers
    this.maxHp = this.hp = def.hp * tk * (1 + g.tier * 0.08) * (opts.hpMul || 1); this.dmgMul = (1 + g.tier * 0.045) * (opts.dmgMul || 1) * ((g.diff && g.diff.dmg) || 1) * (TOUGH.off ? 1 : tk > 1 ? 1.3 : 2.2);
    this.alive = true; this.isBoss = false; this.los = true; this.stunT = 0; this.slowT = 0; this.weakT = 0; this.shredT = 0; this.tellT = 0;
    const pl = g.player; this.heading = this.aim = Math.atan2((pl ? pl.x : 0) - x, (pl ? pl.z : 0) - z);
    this.t = rand(6); this.cd = rand(3, 5); this.cd2 = 0; this.st = 'go'; this.mv = /** @type {any} */ (null); this.M = /** @type {any} */ (null);
    this.pop = 0; this.stage = 0; this.smokeT = 0; this.lean = 0; this.spdT = 0; this.opts = opts;
    this.exposedT = 0; this.trackHp = 0; this.trackT = 0; this.trackSide = 1; this.nextMv = 0; this.mastHp = 0; this.mast = 0; this.eng = 0;
    this.hold = 0; this.life = 0; this.took = 0; this.orb = 0; this.dir = 1; this.upT = 0; this.pulse = 0; this.tgtT = 0;
    this.recoil = 0; this.jamT = 0; this._wkT = 0; this._revBeep = 0; this._tPitch = 0;
    this.sunk = false; this._dunked = false; this._dunkBank = /** @type {{ x: number, z: number } | null} */ (null); this.hulk = false; this.untargetable = false; this.centre = false; this._force = /** @type {any} */ (0);
    this.bk = /** @type {any} */ (undefined); this.bkWard = /** @type {any} */ (null); this.apT = 0; this.home = /** @type {any} */ (null);
    this.buffed = /** @type {Set<any>} */ (new Set()); this.tgt = /** @type {any} */ (null); this.tap = /** @type {any} */ (null); this.ob = /** @type {any} */ (null);
    this.cargo = /** @type {any[]} */ ([]); this.cargoOpts = /** @type {any} */ ({}); this.tAim = /** @type {number | undefined} */ (undefined);
    const sh = sys.shell(type, this.look); // a hull made behind the loading screen (prebuild), when there is one: building it here costs 5-7 ms
    if (sh) { this.shell = sh; this.mat = sh.mat; this.built = sh.built; sh.built.group.visible = true; } else { const s = makeShell(g, type, this.look, def); this.mat = s.mat; this.built = s.built; }
    this.root = this.built.group; this.P = this.built.parts; if (sc !== 1) this.root.scale.setScalar(sc);
    if (this.P.governor) this.P.governor.visible = true;
    if (this.P.berserkGlow) this.P.berserkGlow.visible = false;
    this.root.position.set(x, 0, z); this.root.rotation.y = this.heading; g.scene.add(this.root);
    if (this.kind === 'gunship') { this.y = 5.2; this.eng = 2; this.st = 'out'; this.cd = 1.2; }
    if (this.kind === 'crawler') { this.trackHp = this.maxHp * HVEH.crawler.track; this.trackT = 0; this.nextMv = 0; }
    if (this.kind === 'relay') { this.mastHp = this.maxHp * HVEH.relay.mast; this.mast = 0; this.P.mast.scale.y = 0.25; this.buffed = new Set(); }
    if (this.kind === 'harvest') { this.hold = 0; this.life = 0; this.took = 0; }
    if (this.kind === 'bike') { this.orb = pl ? Math.atan2(x - pl.x, z - pl.z) : rand(6.28); this.dir = Math.random() < 0.5 ? 1 : -1; this.cd = rand(...HVEH.bike.mine); this.cd2 = rand(...HVEH.bike.lasso); }
    if (this.kind === 'van') { this.cd = rand(3, 5); }
    if (this.kind === 'carrier') { this.cargo = opts.cargo || [['grunt', 3]]; this.cargoOpts = opts.cargoOpts || {}; this.life = 0; }
    // A solid hull, turned as the vehicle is: frames cannot walk or dash through it and it shoves what it drives into (vehkit.js Solid).
    // It lasts as long as the hull is there to see: alive, then as a wreck until it sinks or is wheeled away. Nothing that flies has one.
    if (!def.fly) { const fp = this.built.footprint, hl = HVEH.hull[this.kind] || {}, pick = (v, d) => (Array.isArray(v) ? v[Theme.idx] : v) ?? d, fr = pick(hl.front, 0), re = pick(hl.rear, 0);
      this.solid = new Solid(g, { kind: this.kind, owner: this, x, z, yaw: this.heading, hx: fp.hx * sc * pick(hl.side, 1), hz: (fp.hz + (fr + re) / 2) * sc, oz: ((fr - re) / 2) * sc, h: fp.h * sc, mass: sc > 1 ? 34 * sc * sc : undefined,
        live: () => !!this.root && !this.sunk && (this.alive || !!this.hulk), onNudge: (dx, dz) => { this.x += dx; this.z += dz; } }); }
  }
  goBerserk() {
    if (this.berserk) return;
    this.berserk = true;
    const g = this.game, fx = g.fx, sc = this.bossScale || 1, sx = Math.sin(this.heading), sz = Math.cos(this.heading);
    const gx = this.x - sx * 1.65 * sc, gz = this.z - sz * 1.65 * sc, gy = (this.gy || 0) + 2.5 * sc;
    if (this.P && this.P.governor) this.P.governor.visible = false;
    if (this.P && this.P.berserkGlow) this.P.berserkGlow.visible = true;
    const U = this.mat && this.mat.userData;
    if (U && U.rim) { U.rim.value = war() ? 2.15 : 0.78; if (U.rimColor) U.rimColor.value.set(war() ? 0xff3b1a : 0xff7a2a); }
    fx.explosion(gx, gy, gz, 2.2 * sc);
    fx.debris(gx, gy, gz, 16, [this.pal.A, this.pal.B, 0xff6a20], 11);
    fx.sparks(gx, gy, gz, 22, 0xffb040, 12);
    g.audio.play('vehHorn', { vol: 0.9, pitch: 0.72 });
    g.audio.play('explode', { size: 2.2, vol: 0.8 });
  }
  _bulldoze(dt) {
    if (!(this.bossScale > 1) || !this.alive) return;
    const moving = Math.abs(this.spd) > 0.35 || !!(this.bk && this.bk.mv) || this._spinT > 0;
    if (!moving) return;
    if ((this._dozeT -= dt) > 0) return;
    this._dozeT = 0.05;
    const g = this.game, W = g.world;
    if (!W || !W.forEachObInBox || !g.damageObstacle) return;
    const R = this.radius * 1.9;
    let crushed = 0;
    W.forEachObInBox(this.x - R, this.z - R, this.x + R, this.z + R, (o) => {
      if (crushed >= 2 || !o.alive || o.obb || o.nobreak || o.sturdy || o.trigger || !(o.hp > 0 && o.hp < 1e8)) return;
      if (!this._inHull(o.x, o.z, Math.max(o.hx || 0.5, o.hz || 0.5) * 0.65)) return;
      crushed++;
      g._bkWreck = true;
      try { g.damageObstacle(o, 9999); } finally { g._bkWreck = false; }
    });
  }
  _nose() { const s = this.solid; return s ? s.hz + s.oz : this.radius; } // how far ahead of its centre the hull reaches
  // is this point (with r to spare) inside the hull?
  _inHull(x, z, r = 1) { const s = this.solid; if (!s) return false; const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), dx = x - (s.x + fx * s.oz), dz = z - (s.z + fz * s.oz); return Math.abs(dx * fx + dz * fz) < s.hz + r && Math.abs(dx * fz - dz * fx) < s.hx + r; }
  dispose() { if (!this.root) return; if (this.shell) { if (this.tap) this.tap.ob.alive = false; this.sys.giveShell(this.shell); this.root = null; return; } this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.mat.dispose(); if (this.root.parent) this.root.parent.remove(this.root); if (this.tap) this.tap.ob.alive = false; this.root = null; }
  knock(vx, vz) { const k = this.kind === 'bike' ? 0.8 : this.kind === 'crawler' || this.kind === 'harvest' ? 0.04 : 0.25; const s = k * shoveK(this); this.kx += vx * s; this.kz += vz * s; }

  // ---- damage ----------------------------------------------------------------------------------------------
  takeDamage(d, info = {}) {
    if (!this.alive || this.untargetable) return 0;
    const g = this.game, fx = g.fx, sx = Math.sin(this.heading), sz = Math.cos(this.heading);
    if (this.shredT > 0) d *= 1.3;
    if (this.exposedT > 0) d *= HVEH.ram.exposed;
    if (this.kind === 'crawler' && info.dx !== undefined && !this.bk) { // (as a boss on the kit its plate, tracks and soft rear are parts and weak points: data/bosses.js `crawler`)
      const f = -(info.dx * sx + info.dz * sz), sLat = info.dx * sz - info.dz * sx, side = Math.abs(sLat); // f > 0: the shot came in through the front
      if (f > 0.45) { d *= this.apT > (g.time || 0) ? 0.8 : HVEH.crawler.front; this._note(['Thick crust!', 'FRONT ARMOUR'], 6); fx.sparks(info.x ?? this.x, 1.8, info.z ?? this.z, 2, 0xffffff, 6); }
      else if (f < -0.45) { d *= HVEH.crawler.rear; this._note(['Soft spot!', 'REAR HIT'], 4); }
      else if (side > 0.6 && this.trackT <= 0) {
        this.trackHp -= d;
        if (this.trackHp <= 0) {
          this.trackHp = this.maxHp * HVEH.crawler.track; this.trackT = HVEH.crawler.trackT;
          this.trackSide = info.x !== undefined ? (((info.x - this.x) * sz - (info.z - this.z) * sx) >= 0 ? 1 : -1) : (sLat >= 0 ? -1 : 1);
          g.floatText(this.x, 4, this.z, ['Wheel off!', 'TRACK THROWN'][Theme.idx], 'warn');
          fx.sparks(this.x + sz * this.trackSide * 1.9, 0.6, this.z - sx * this.trackSide * 1.9, 14, 0xffd27a, 10);
          fx.debris(this.x + sz * this.trackSide * 1.9, 0.8, this.z - sx * this.trackSide * 1.9, 6, [0x24272d, this.pal.B], 7);
          g.audio.play('clank', { vol: 0.6 });
        }
      }
    }
    if (this.kind === 'relay' && this.mast > 0.9 && this.mastHp > 0) { this.mastHp -= d; d *= 0.4; if (this.mastHp <= 0) this._mastDown(); }
    if (this.kind === 'van' && this.M && this.M.k === 'batch') { this.M.took += d; if (this.M.took > this.maxHp * HVEH.van.interrupt) { this.jamT = 0.85; this._end(); this.cd = 4; g.floatText(this.x, 3.6, this.z, ['Jammed!', 'DISPENSER JAMMED'][Theme.idx], 'warn'); fx.sparks(this.x - sx * 2.3, 2, this.z - sz * 2.3, 10, 0xffffff, 8); } }
    if (this.kind === 'gunship') {
      const e = this.hp - d < this.maxHp * 0.5 ? 1 : 2;
      if (e < this.eng && this.hp - d > 0) {
        this.eng = e; const p = this.P.eng0; if (p) p.rotation.x = 0.28;
        fx.explosion(this.x - sz * 2.7, this.y, this.z + sx * 2.7, 1.2);
        g.floatText(this.x, 4.4, this.z, ['One fan down!', 'ENGINE OUT'][Theme.idx], 'warn');
      }
    }
    this.hp -= d; this.pop = 0.3; this.lastHitK = info.kind || 'shot'; if (this.mat.emissive) this.mat.emissive.setScalar(0.7);
    { const U = this.mat.userData, h = this.hp / this.maxHp; if (U.damage) U.damage.value = h < 0.33 ? 1 : h < 0.66 ? 0.5 : 0; }
    if (info.dx !== undefined) this.knock(info.dx * Math.min(6, d * 0.05), info.dz * Math.min(6, d * 0.05));
    const hf = this.hp / this.maxHp, s = hf < 0.33 ? 2 : hf < 0.66 ? 1 : 0;
    if (s > this.stage) { this.stage = s; fx.debris(this.x, this.y + 1.4, this.z, 5, [this.pal.A, this.pal.M], 7); fx.sparks(this.x, this.y + 1.6, this.z, 8, 0xffd27a, 9); if (s === 2 && this.P.ramp && this.st !== 'unload') this.P.ramp.rotation.x = -0.3; }
    if (this.hp <= 0) this.die();
    return d;
  }
  _note(t, every) { const g = this.game; if (g.time < (this._nT || 0)) return; this._nT = g.time + every; g.floatText(this.x, 3.8, this.z, t[Theme.idx], 'warn'); }

  die(silent) {
    if (!this.alive) return;
    this.alive = false; this._end();
    const g = this.game, fx = g.fx, r = this.radius;
    if (this.kind === 'relay') this._mastDown(true);
    if (this.kind === 'gunship' && !silent && !this.left) { this.sys.crash(this); } // it comes down where it was heading
    else if (this.left) { this.dispose(); }
    else if (this._dunked) { g.audio.play('explode', { size: r * 0.8, vol: 0.55 }); this.dispose(); }
    else if (g.horror) { fx.explosion(this.x, this.y + 1.2, this.z, 1.2 + r, { debris: [this.pal.A, this.pal.M, this.pal.B] }); fx.wreck(this.x, this.z, r); g.audio.play('explode', { size: r, vol: silent ? 0.4 : 1 }); if (r > 1.6) g.hitstop(0.05); this.sys.wreck(this); }
    else { fx.smoke(this.x, 2, this.z, 8, 0.9, 0xffffff); if (fx._stars) fx._stars(this.x, 2.4, this.z, 5, 1.2); g.audio.play('death', { vol: 0.5, pitch: 0.8 }); if (!silent) g.floatText(this.x, 3.6, this.z, 'Out of puff', 'cozy'); this.sys.park(this); } // market: it rolls to a stop and is wheeled away
    if (this.left || silent) return;
    if (!this._dunked && this.kind === 'carrier' && this.st !== 'away' && this.st !== 'done') { g.floatText(this.x, 4.4, this.z, ['Nobody got out!', 'SQUAD LOST WITH CARRIER'][Theme.idx], 'warn'); if (g.remains) { try { g.remains.addHeap({ x: this.x - Math.sin(this.heading) * 3, z: this.z - Math.cos(this.heading) * 3, r: 1.5, wires: 4 }); g.remains.setPiece = false; } catch (e) { report('hvehicles:carrierHeap', e); /* the wreck alone will do */ } } }
    const sx = this._dunkBank ? this._dunkBank.x : this.x, sz = this._dunkBank ? this._dunkBank.z : this.z;
    if (this.kind === 'harvest') { if (g.horror && this.hold > 0) { g.stats.recovered = (g.stats.recovered || 0) + this.hold; g.floatText(sx, 4.4, sz, `${this.hold} RECOVERED FROM HARVESTER`, 'grim'); } else if (!g.horror) { for (let i = 0; i < HVEH.harvest.bonus; i++) g.dropScrap(sx + rand(-2, 2), sz + rand(-2, 2), this.def.scrap * 0.5); } }
    if (g.player && g.player.onKill) g.player.onKill(this);
    g.stats.kills++; g.dropScrap(sx, sz, this.def.scrap * (1 + g.tier * 0.06));
    g.onEnemyDeath(this);
  }
  // gone without being stopped (a carrier driving off, a harvester leaving with its load)
  leave() { this.left = true; this.die(true); }

  // ---- driving -----------------------------------------------------------------------------------------------
  _drive(dt, mx, mz, k = 1, turnK = 1) {
    const g = this.game, def = this.def, l = hyp(mx, mz);
    const sp = def.speed * k * (this.slowT > 0 ? slowMul(this, 0.5) : 1) * (this.trackT > 0 ? 0.3 : 1) * (this.kind === 'gunship' && this.eng < 2 ? 0.6 : 1);
    let tr = 0;
    if (l > 0.05) { const want = Math.atan2(mx, mz), dA = angDiff(this.heading, want), lim = def.turn * turnK * (this.trackT > 0 ? 0.25 : 1) * dt; tr = clamp(dA, -lim, lim); this.heading += tr; this.spdT = sp * Math.max(def.fly ? 0.6 : 0.15, Math.cos(dA)) * Math.min(1, l); } else this.spdT = 0;
    if (this.solid && this.solid.blocked) this.spdT = 0; // it has someone pinned against a wall: it stops rather than grind them in
    this.spd += (this.spdT - this.spd) * (1 - Math.exp(-(this.kind === 'bike' ? 5 : 2.4) * dt));
    this.vx = Math.sin(this.heading) * this.spd; this.vz = Math.cos(this.heading) * this.spd;
    const e = Math.exp(-5 * dt); this.kx *= e; this.kz *= e;
    const ox = this.x, oz = this.z;
    this.x += (this.vx + this.kx) * dt; this.z += (this.vz + this.kz) * dt;
    if (def.fly) { const lim = g.world.half + 24; this.x = clamp(this.x, -lim, lim); this.z = clamp(this.z, -lim, lim); }
    else {
      const nr = this.navR || this.radius;
      g.world.collide(this, nr);
      const W = g.world;
      if (W && !groundOk(W, this.x, this.z, Math.min(1.3, nr * 0.7)) && groundOk(W, ox, oz, 0.5)) { this.x = ox; this.z = oz; this.spd *= 0.2; }
    }
    this.lean += ((dt > 0 ? tr / dt : 0) * 0.06 * Math.min(1, this.spd / 6) - this.lean) * Math.min(1, dt * 6);
  }
  _hold(dt) { this._drive(dt, 0, 0); }
  _reverse(dt, k = 0.6) {
    const g = this.game, W = g.world, def = this.def;
    const sp = def.speed * k * (this.slowT > 0 ? slowMul(this, 0.5) : 1) * (this.trackT > 0 ? 0.3 : 1);
    const dA = angDiff(this.heading, this.aim), lim = def.turn * 0.75 * dt, tr = clamp(dA, -lim, lim);
    this.heading += tr;
    this.spdT = (this.solid && this.solid.blocked) ? 0 : -sp;
    this.spd += (this.spdT - this.spd) * (1 - Math.exp(-2.6 * dt));
    this.vx = Math.sin(this.heading) * this.spd; this.vz = Math.cos(this.heading) * this.spd;
    const e = Math.exp(-5 * dt); this.kx *= e; this.kz *= e;
    const ox = this.x, oz = this.z;
    this.x += (this.vx + this.kx) * dt; this.z += (this.vz + this.kz) * dt;
    const nr = this.navR || this.radius;
    g.world.collide(this, nr);
    if (W && !groundOk(W, this.x, this.z, Math.min(1.3, nr * 0.7)) && groundOk(W, ox, oz, 0.5)) { this.x = ox; this.z = oz; this.spd = 0; }
    this.lean += ((dt > 0 ? -tr / dt : 0) * 0.04 - this.lean) * Math.min(1, dt * 6);
    if (this.spd < -0.5 && (this._revBeep -= dt) <= 0) {
      this._revBeep = 0.78;
      if (g.audio && g.audio.playAt && g.player && hyp(g.player.x - this.x, g.player.z - this.z) < 28) g.audio.playAt('chime', this.x, this.z, { vol: 0.16, pitch: 1.9 });
    }
  }
  _to(tx, tz, out, flow) {
    const g = this.game, W = g.world, dx = tx - this.x, dz = tz - this.z, d = hyp(dx, dz) || 1;
    if (!this.def.fly && (d > 12 || !W.los(this.x, this.z, tx, tz) || wetBetween(W, this.x, this.z, tx, tz)) && flow && W.flowDir(flow, this.x, this.z, out)) return d;
    out.x = dx / d; out.z = dz / d; return d;
  }
  _dest(x, z) { const W = this.game.world, bm = bridgeMask(W); if (!this.flow) this.flow = W.makeFlow(); if (!this.dst || this._bm !== bm || hyp(this.dst.x - x, this.dst.z - z) > 3) { this.dst = { x, z }; this._bm = bm; W.computeFlow(this.flow, x, z); } return this.flow; }
  // the big-move budget (moves.js): a few marked moves in flight at most, never two starting on one beat
  _may() { const g = this.game; let busy = 0, n = 0; for (const o of g.enemies) if (o.alive) { n++; if (o.mv) busy++; } return busy < MOVE.budget + (n >= MOVE.crowd ? 1 : 0) && g.time >= (g._mvNext || 0); }
  _begin(k, o = {}) { const g = this.game; g._mvNext = g.time + MOVE.gap; this.M = /** @type {any} */ ({ k, t: 0, took: 0, ...o }); this.mv = this.M; this.bigMove = true; return this.M; }
  _end() { if (this.M && this.M.h && this.M.h.cancel) this.M.h.cancel(); if (this.M && this.M.hs) for (const h of this.M.hs) h.cancel(); this.M = null; this.mv = null; this.bigMove = false; this.tellT = 0; if (this.P && this.P.hatch && !(this.jamT > 0)) this.P.hatch.rotation.x = 0; }
  forceMove(key) { this._force = key || true; this.cd = 0; this.cd2 = 0; this.nextMv = key === 'ram' ? 1 : key === 'mortar' ? 2 : 0; return true; }

  // ---- per frame ---------------------------------------------------------------------------------------------
  update(dt) {
    if (!this.alive) return;
    const g = this.game, pl = g.player, fx = g.fx;
    this.t += dt; this.slowT -= dt; this.weakT -= dt; this.shredT -= dt; if (this.exposedT > 0) this.exposedT -= dt; if (this.trackT > 0) this.trackT -= dt;
    this.recoil = Math.max(0, this.recoil - dt * 0.85);
    if (this.jamT > 0) {
      this.jamT = Math.max(0, this.jamT - dt);
      if (this.P && this.P.hatch) this.P.hatch.rotation.x = this.jamT > 0 ? 0.32 * (this.jamT / 0.85) + Math.sin(this.t * 46) * 0.12 : 0;
    }
    const tx = pl.x, tz = pl.z, dist = hyp(tx - this.x, tz - this.z) || 1;
    this.aim = Math.atan2(tx - this.x, tz - this.z);
    if (this.stunT > 0) { this.stunT -= dt; if (this.M && this.kind !== 'ram') this._end(); this._hold(dt); if (Math.random() < dt * 6) fx.sparks(this.x, this.y + 1.8, this.z, 1, 0x9ae8ff, 4); }
    else if (g.state === 'play' || g.state === 'intro') this['_' + this.kind](dt, pl, dist);
    else this._hold(dt);
    if (this.M) { this.M.t += dt; this.tellT = this.M.t; }
    if (this._spinT > 0) {
      this._spinT = Math.max(0, this._spinT - dt);
      const u = 1 - this._spinT / Math.max(0.1, this._spinDur), ease = u * u * (3 - 2 * u);
      this.heading = this._spinFrom + this._spinDir * ease * Math.PI * 2;
      if (Math.random() < dt * 28) {
        const sc = this.bossScale || 1, sx = Math.sin(this.heading), sz = Math.cos(this.heading);
        for (const s of [-1, 1]) fx.dust(this.x + sz * s * 2.1 * sc, this.z - sx * s * 2.1 * sc, 2, 0.55, 1.4 * sc);
      }
    }
    if (this._trailOn > 0) {
      this._trailOn = Math.max(0, this._trailOn - dt);
      if ((this._trailT -= dt) <= 0) {
        this._trailT = 0.08;
        const sc = this.bossScale || 1, sx = Math.sin(this.heading), sz = Math.cos(this.heading);
        const zx = this.x - sx * 2.5 * sc, zz = this.z - sz * 2.5 * sc;
        if (hyp(zx - this._trailX, zz - this._trailZ) >= 4.2) {
          this._trailX = zx; this._trailZ = zz;
          if (g.zones) g.zones.add({ x: zx, z: zz, r: 3.6, t: 6.0, type: 'burn', dmg: 15, team: 1 });
        }
      }
    }
    this._bulldoze(dt);
    // weak-point & payload state reads
    if ((this._wkT -= dt) <= 0) {
      this._wkT = 0.22;
      const sc = this.bossScale || 1, sx = Math.sin(this.heading), sz = Math.cos(this.heading);
      if (this.kind === 'crawler' && this.trackT > 0) {
        const px = this.x + sz * this.trackSide * 1.9 * sc, pz = this.z - sx * this.trackSide * 1.9 * sc;
        fx.smoke(px, this.gy + 0.6 * sc, pz, 1, 0.45 * sc, g.horror ? 0x1e1e22 : 0xc8c0b8);
        if (Math.random() < 0.55) fx.sparks(px, this.gy + 0.5 * sc, pz, 2, 0xffd27a, 5 * sc);
      }
      if (this.kind === 'crawler' && this.berserk) {
        const bx = this.x - sx * 1.65 * sc, bz = this.z - sz * 1.65 * sc, by = this.gy + 2.4 * sc;
        fx.smoke(bx, by, bz, 2, 0.7 * sc, g.horror ? 0x261412 : 0xfff2e0);
        if (g.horror) fx.fire(bx, by, bz, 1, 0.55 * sc);
        else fx.sparks(bx, by, bz, 3, 0xff9a3a, 5 * sc);
      }
      if (this.kind === 'gunship' && this.eng < 2) {
        const px = this.x - sz * 2.7, pz = this.z + sx * 2.7;
        fx.smoke(px, this.y, pz, 1, 0.55, g.horror ? 0x18181c : 0xd8d0c8);
        if (Math.random() < 0.45) fx.sparks(px, this.y, pz, 2, 0xff8a30, 5);
      }
      if (this.kind === 'ram' && this.exposedT > 0) {
        fx.smoke(this.x + sx * 1.9, this.gy + 1.1, this.z + sz * 1.9, 1, 0.5, 0xe8eef4);
        if (Math.random() < 0.5) fx.sparks(this.x + sx * 1.9, this.gy + 1.0, this.z + sz * 1.9, 2, 0xffd27a, 5);
      }
      if (this.kind === 'harvest' && this.hold > 0 && Math.random() < 0.35) {
        fx.sparks(this.x - sx * 0.9, this.gy + 2.6, this.z - sz * 0.9, 2, g.horror ? 0xd0f040 : 0xffd84a, 4);
      }
    }
    // damage shows: smoke, then fire
    if (this.stage > 0 && (this.smokeT -= dt) <= 0) { const sc = this.bossScale || 1; this.smokeT = this.stage > 1 ? 0.12 : 0.3; fx.smoke(this.x - Math.sin(this.heading) * 0.6 * sc, this.y + 1.8 * sc, this.z - Math.cos(this.heading) * 0.6 * sc, 1, 0.5 * sc, g.horror ? 0x1a1a1e : 0xffffff); if (this.stage > 1 && g.horror && Math.random() < 0.4) fx.fire(this.x, this.y + 1.6 * sc, this.z, 1, 0.4 * sc); }
    this._pose(dt);
  }
  _pose(dt) {
    const r = this.root, W = this.game.world, sc = this.bossScale || 1; if (!r) return;
    let slp = 0;
    if (this.def.fly) this.gy = 0;
    else { const gs = groundSlope(W, this.x, this.z, Math.sin(this.heading), Math.cos(this.heading), (this.built.footprint ? this.built.footprint.hz : 2) * sc); this.gy = gs.y; this._slp = (this._slp || 0) + (gs.pitch - (this._slp || 0)) * Math.min(1, dt * 10); slp = this._slp; }
    if (this.solid) this.solid.set(this.x, this.z, this.heading, dt, this.gy);
    this.pop = Math.max(0, this.pop - dt * 2); if (this.mat.emissive && this.mat.emissive.r > 0) this.mat.emissive.setScalar(Math.max(0, this.mat.emissive.r - dt * 5));
    r.position.set(this.x, this.gy + this.y + (this.def.fly ? Math.sin(this.t * 1.7) * 0.25 : 0), this.z); r.rotation.y = this.heading; r.rotation.x = slp;
    const b = this.built.body;
    const wkList = (this.kind === 'crawler' && this.trackT > 0 ? this.trackSide * 0.09 : 0) + (this.kind === 'gunship' && this.eng < 2 ? 0.11 : 0);
    const wkPitch = this.kind === 'ram' && this.exposedT > 0 ? 0.07 : 0;
    b.rotation.z = -this.lean * (this.kind === 'bike' ? 5 : 1) + wkList;
    b.rotation.x = (this.spdT - this.spd) * -0.012 + (this.kind === 'gunship' ? 0.12 : 0) + wkPitch;
    b.position.y = Math.sin(this.t * 9) * 0.02 * Math.min(1, Math.abs(this.spd) / 3);
    const s = 1 + this.pop * 0.12; b.scale.set(s, 1 - this.pop * 0.08, s);
    for (const w of this.built.wheels) { const n = w.node || w; n.rotation.x += (this.spd / (w.r || 0.5)) * dt; if (w.steer) n.rotation.y = clamp(this.lean * 6, -0.5, 0.5); } // kit axles: { node, r, steer }
    const tl = this.built.lights && this.built.lights.tail;
    if (tl && tl[0]) {
      const revFlash = this.spd < -0.35 && Math.sin(this.t * 16) > -0.2;
      const expFlash = this.exposedT > 0 && Math.sin(this.t * 22) > 0;
      tl[0].visible = (this.spd >= 0 && this.spdT < this.spd - 0.4) || revFlash || expFlash;
    }
    if (this.kind === 'gunship') for (const k of ['eng0', 'eng1']) { const e = this.P[k]; if (e && e.visible) { if (k === 'eng0' && this.eng < 2) e.rotation.x = 0.28; else e.rotation.z += dt * (this.eng < 2 ? 44 : 30); } }
    if (this.P.turret) {
      const ty = angDiff(this.heading, this.tAim ?? this.aim);
      this.P.turret.rotation.y = ty;
      const wantPitch = this.M && this.M.k === 'mortar' ? -0.34 : 0;
      this._tPitch += (wantPitch - this._tPitch) * Math.min(1, dt * 8);
      this.P.turret.rotation.x = this._tPitch - this.recoil * 0.14;
      this.P.turret.position.x = -Math.sin(ty) * this.recoil;
      this.P.turret.position.z = 0.2 - Math.cos(ty) * this.recoil;
    }
  }

  // ---- 21 carrier: in from a gateway, stops short of the player, drops its ramp, lets the squad out, drives away ----
  _carrier(dt, pl, dist) {
    if (this.way) { wayDrive(this, dt); return; }
    const g = this.game, C = HVEH.carrier, P = this.P; this.life += dt;
    if (this.st === 'go') {
      this._to(pl.x, pl.z, O, g.flow); this._drive(dt, O.x, O.z);
      if ((dist < C.unloadAt && g.world.los(this.x, this.z, pl.x, pl.z)) || dist < 12 || this.life > C.giveUp || this._force) { this._force = 0; this.st = 'unload'; const bx = this.x - Math.sin(this.heading) * 4.6, bz = this.z - Math.cos(this.heading) * 4.6; const M = this._begin('ramp', { x: bx, z: bz }); M.h = tele(g).circle(bx, bz, 3.4, C.ramp, 'blast', this); g.audio.play('charge', { dur: C.ramp, vol: 0.3 }); K.say(g, this, 'All out!', 'UNLOADING'); }
    } else if (this.st === 'unload') {
      this._hold(dt); const M = this.M; if (!M) { this.st = 'away'; return; }
      P.ramp.rotation.x = -Math.min(1, M.t / C.ramp) * 1.75;
      if (M.t >= C.ramp) {
        K.land(g, { shape: 'c', x: M.x, z: M.z, r: 3.4, dmg: C.rampDmg, push: 7, src: this, shake: 0.2, sound: 'land' });
        let i = 0; const key = 'car' + ((g._carN = (g._carN || 0) + 1));
        for (const [type, n] of this.cargo) for (let k = 0; k < n; k++) {
          const D = g.director; if (D && D.room() - i < D.weight(type)) { D.hold(type, this.cargoOpts); continue; }
          let p = g.world.freePoint(M.x, M.z, 0.4, 2.6 + i * 0.5); for (let q = 0; q < 8 && this._inHull(p.x, p.z); q++) p = g.world.freePoint(M.x, M.z, 0.8, 3 + i * 0.5); /* out of the back, never inside the hull */ g.pending.push({ t: 0.15 + i * 0.3, type, x: p.x, z: p.z, opts: { squad: key, ...(this.cargoOpts.goal ? { goal: this.cargoOpts.goal } : {}) }, via: 'door', ex: M.x, ez: M.z }); i++;
        }
        this._end(); this.st = 'away'; this.life = 0; this.cargo = [];
      }
    } else { // away: back the way it came, then gone
      if (this.life > 1.2) { const h = this.home || { x: this.x - Math.sin(this.heading) * 60, z: this.z - Math.cos(this.heading) * 60 }; const d = this._to(h.x, h.z, O, this._dest(h.x, h.z)); this._drive(dt, O.x, O.z, 1.15); P.ramp.rotation.x *= 1 - Math.min(1, dt * 3); if (d < 5 || this.life > 16) { this.st = 'done'; this.leave(); } } else this._hold(dt);
    }
  }

  // ---- 22 crawler: three marked moves in turn; tracks and rear are the way in ----
  _crawler(dt, pl, dist) {
    const g = this.game, C = HVEH.crawler, M = this.M;
    if (!(this.centre && this.bk)) crawlerBay(this, dt); // (boss-fights) the centrepiece on the kit lets nobody out of its bays: their rifles were the fight's only unmarked fire; its helpers are the towing outriders
    if (this.centre) { // the centrepiece (vehmissions.js) is a boss on the kit: its attacks are data/bosses.js `crawler`, and this is only its driving
      stageOf(g); const r = bossRun(this, dt, 'crawler');
      // (boss-fights) its outriders tow a repair cart: while one rides, it mends 0.11% of its hull a second each (never past 80%)
      if (this.bk && this.bk.wards.length && this.hp > 0 && this.hp < this.maxHp * 0.8 && g.state === 'play') {
        this.hp = Math.min(this.maxHp * 0.8, this.hp + this.maxHp * 0.0011 * this.bk.wards.length * dt);
        this._mendT = (this._mendT || 0) - dt; if (this._mendT <= 0) { this._mendT = 1.4; g.floatText(this.x, 5.2 + (this.radius || 2), this.z, Theme.idx ? '+ FIELD REPAIR' : '+ Pit stop!', 'warn'); }
      }
      if (r !== undefined) {
        this.tAim = this.aim; if (this.M) this._end();
        if (r) { this._hold(dt); return; }
        const sk = this.spdK || 1, tk = this.turnK || sk, stopD = 8 + (this.radius || 2.5);
        this._to(pl.x, pl.z, O, g.flow); this._drive(dt, dist > stopD ? O.x : 0, dist > stopD ? O.z : 0, sk, tk);
        if (dist <= stopD) this.heading += clamp(angDiff(this.heading, this.aim), -this.def.turn * tk * dt, this.def.turn * tk * dt) * (this.trackT > 0 ? 0.25 : 1);
        return;
      }
    }
    if (!M) {
      this._to(pl.x, pl.z, O, g.flow); this._drive(dt, dist > 9 ? O.x : 0, dist > 9 ? O.z : 0); if (dist <= 9) this.heading += clamp(angDiff(this.heading, this.aim), -this.def.turn * dt, this.def.turn * dt) * (this.trackT > 0 ? 0.25 : 1);
      this.tAim = this.aim; this.cd -= dt;
      if (this.cd <= 0 && (this._may() || this._force) && this.trackT <= 0 && dist < 40) {
        const k = ['lane', 'ram', 'mortar'][this.nextMv % 3]; this.nextMv++; this._force = 0;
        if (k === 'lane') { const m = this._begin('lane', { a: this.aim, hs: [] }); for (const o of [-0.34, 0, 0.34]) m.hs.push(tele(g).lane(this.x, this.z, this.aim + o, 26, 2.2, 1.0, 'rush', this)); K.say(g, this, 'Serving three!', 'TRIPLE BARRAGE'); g.audio.play('charge', { dur: 1, vol: 0.4 }); }
        else if (k === 'ram') { const rl = Math.min(20, landRay(g.world, this.x, this.z, Math.sin(this.heading), Math.cos(this.heading), 20, this.radius + 0.8) + 0.5); if (Math.abs(angDiff(this.heading, this.aim)) > 0.5 || dist < 6 || rl < 6) { this.nextMv--; this.cd = 0.6; return; } const m = this._begin('ram', { a: this.heading, len: rl, d: 0, hit: new Set() }); m.h = tele(g).lane(this.x, this.z, m.a, m.len + 2.5, 5.2, 1.1, 'rush', this); K.say(g, this, 'Coming through!', 'RAMMING'); g.audio.play('charge', { dur: 1.1, vol: 0.45, pitch: 0.7 }); }
        else { this._begin('mortar', { n: 0, nt: 0.3 }); K.say(g, this, 'Dumplings away!', 'MORTARS'); }
        this.cd = rand(4.5, 6.5);
      }
      return;
    }
    if (M.k === 'lane') { this._hold(dt); this.tAim = M.a; if (M.t >= 1.0) { this.recoil = 0.48; for (const o of [-0.34, 0, 0.34]) K.land(g, { shape: 'l', x: this.x, z: this.z, a: M.a + o, len: 26, wid: 2.2, dmg: C.lane, push: 6, src: this, wreck: 220 }); g.fx.shake(0.3); g.audio.play('cannon', { vol: 0.7 }); this._end(); } }
    else if (M.k === 'ram') {
      if (M.t < 1.1) { this._hold(dt); return; }
      if (!M.go) { M.go = 1; M.h = tele(g).lane(this.x, this.z, M.a, M.len + 2.5, 5.2, M.len / 22 + 0.1, 'rush', this); M.h.full = true; } // the lane stays marked while it is being run
      const st = 22 * dt; M.d += st; this.x += Math.sin(M.a) * st; this.z += Math.cos(M.a) * st; g.world.collide(this); this.spd = 22; g.fx.dust(this.x, this.z, 2, 0.7, 2);
      K.strike(g, this, C.ram, K.inLane(this.x, this.z, M.a, this._nose() + 1.6, 5.2), 12, undefined, undefined, M.hit); /* the marked lane's width, from the hull to just past its nose: it lands as the glacis arrives, before the solid hull shoves them clear */ if (g.wreckArea) g.wreckArea(this.x + Math.sin(M.a) * 3, this.z + Math.cos(M.a) * 3, 2.6, 300, this);
      if (M.d >= M.len) { this.spd = 0; g.fx.shake(0.35); this._end(); this.cd = Math.max(this.cd, 2.5); }
    } else { // mortar: three rounds, each where you are; keep moving
      this._hold(dt); this.tAim = this.aim; M.nt -= dt;
      if (M.nt <= 0 && M.n < 3) { M.n++; M.nt = 0.55; this.recoil = 0.36; const p = g.world.freePoint(pl.x + (pl.vx || 0) * 0.5, pl.z + (pl.vz || 0) * 0.5, 0, 1); K.sched(g, { shape: 'c', x: p.x, z: p.z, r: 3.2, t: 1.25, dmg: C.mortar, src: this, boom: true, keep: true, shake: 0.2 }); g.audio.play('mortar', { vol: 0.5 }); g.fx.smoke(this.x, 4, this.z, 3, 0.6); }
      if (M.n >= 3 && M.t > 3) this._end();
    }
  }

  // ---- 23 relay: parks near the fight, mast up, everyone near it hits harder; shoot the mast off ----
  _relay(dt, pl, dist) {
    const g = this.game, R = HVEH.relay, P = this.P;
    if (this.st === 'go') {
      const far = dist > 22 || !g.world.los(this.x, this.z, pl.x, pl.z); this._to(pl.x, pl.z, O, g.flow); this._drive(dt, far ? O.x : 0, far ? O.z : 0);
      if ((!far && this.spd < 0.6) || this._force) { this._force = 0; this.st = 'up'; this.upT = 0; tele(g).circle(this.x, this.z, R.r, 1.2, 'wall', this); K.say(g, this, 'Turn it up!', 'RELAY DEPLOYING'); g.audio.play('charge', { dur: 1.2, vol: 0.3, pitch: 1.4 }); }
    } else if (this.st === 'up') {
      this._hold(dt); this.upT += dt; this.mast = Math.min(1, this.upT / 1.2); P.mast.scale.y = 0.25 + 0.75 * this.mast;
      if (this.mast >= 1) { this.st = 'on'; this.pulse = 0; const T = g.trunks; if (T && T.taps && g.horror) { this.tap = { x: this.x, z: this.z, ob: { alive: true }, n: 0 }; T.taps.push(this.tap); } }
    } else if (this.st === 'on') {
      this._hold(dt); P.mast.rotation.y += dt * 1.5; this.pulse -= dt;
      for (const e of g.enemies) { if (e === this || !e.alive || e.isVehicle || e.type === 'swarm' || e.isBoss) continue; const inR = hyp(e.x - this.x, e.z - this.z) < R.r; if (inR && !this.buffed.has(e)) { this.buffed.add(e); e.dmgMul = (e.dmgMul || 1) * R.buff; e._relay = this; } else if (!inR && this.buffed.has(e)) this._unbuff(e); }
      if (this.pulse <= 0) { this.pulse = 2.2; g.fx.ring(this.x, this.z, 1, R.r, 0.7, g.horror ? CH : 0xe0527a, 1.4); for (const e of this.buffed) if (e.alive) g.fx.sparks(e.x, 2.6, e.z, 2, g.horror ? CH : 0xffd84a, 3); }
      if (dist > 34) { this.st = 'go'; this._drop(false); } // the fight has moved on: pack up and follow
    } else { // mast gone: nothing left to do but run
      const h = this.home || { x: this.x * 1.6, z: this.z * 1.6 }; this._to(h.x, h.z, O, this._dest(h.x, h.z)); this._drive(dt, O.x, O.z, 1.2); this.runT = (this.runT || 0) + dt; if (this.runT > 14) this.leave();
    }
  }
  _unbuff(e) { if (!this.buffed.delete(e)) return; if (e._relay === this) { e.dmgMul = (e.dmgMul || 1) / HVEH.relay.buff; e._relay = null; } }
  _drop(stun) { const g = this.game; for (const e of [...this.buffed]) { this._unbuff(e); if (stun && e.alive) { control(e, 'stun', HVEH.relay.stun); g.fx.sparks(e.x, 2, e.z, 6, 0x9ae8ff, 7); } } if (this.tap) { this.tap.ob.alive = false; this.tap = null; } this.mast = 0; if (this.P.mast) this.P.mast.scale.y = 0.25; }
  _mastDown(quiet) {
    if (this.st === 'run') return; const g = this.game, n = this.buffed.size; this._drop(true); this.st = 'run'; this.mastHp = 0;
    if (this.P.mast) this.P.mast.visible = false; g.fx.debris(this.x, 4, this.z, 6, [0x24272d, this.pal.B], 8); g.fx.sparks(this.x, 4, this.z, 12, 0x9ae8ff, 9);
    if (!quiet) { g.floatText(this.x, 4.6, this.z, [n ? 'The music stopped!' : 'Mast down!', n ? 'SIGNAL LOST' : 'MAST DOWN'][Theme.idx], 'warn'); g.audio.play('glitch', { vol: 0.4 }); }
  }

  // ---- 24 harvester: war — takes what the fallen left and whoever is lying out; market — a tidy-up cart ----
  _harvest(dt, pl, dist) {
    const g = this.game, H = HVEH.harvest, R = g.remains, P = this.P; this.life += dt;
    P.scoop.rotation.x = Math.sin(this.t * 3) * 0.08 + (this.M ? -0.5 * Math.min(1, this.M.t / 0.5) : 0);
    if (this.M) {
      this._hold(dt); const M = this.M;
      if (M.t >= 1.3) {
        K.land(g, { shape: 'c', x: M.x, z: M.z, r: 3.2, dmg: H.scoop, push: 8, src: this, shake: 0.25, sound: 'land' });
        if (R) { for (const q of R.pilots || []) if (q.st === 3 && hyp(q.g.position.x - M.x, q.g.position.z - M.z) < 3.6 && claimSurvivor(g, { x: q.g.position.x, z: q.g.position.z }, this)) { releaseSurvivor(g, { x: q.g.position.x, z: q.g.position.z }, this); R._freePilot(q); this.hold++; this.took++; g.floatText(M.x, 3.4, M.z, 'SURVIVOR TAKEN', 'warn'); } for (const q of R.list || []) if (!q.sink && !q.boss && hyp(q.x - M.x, q.z - M.z) < 3.6) { q.sink = 1.4; this.took++; } }
        else { this.took++; if (g.fx._stars) g.fx._stars(M.x, 1, M.z, 4, 1.5); }
        this._end(); this.cd = 2.5; this.tgt = null;
      }
      return;
    }
    if (this.life > H.leave && !this._force) { const h = this.home || { x: this.x * 1.6, z: this.z * 1.6 }; const d = this._to(h.x, h.z, O, this._dest(h.x, h.z)); this._drive(dt, O.x, O.z); if (d < 5 || this.life > H.leave + 16) { if (g.horror && this.hold) g.floatText(pl.x, 4.6, pl.z, `HARVESTER AWAY WITH ${this.hold}`, 'warn'); this.leave(); } return; }
    this.cd -= dt;
    if (!this.tgt || (this.tgtT -= dt) <= 0) { // nearest thing worth taking: someone alive first, then remains; failing that it trundles after the fight
      let best = /** @type {any} */ (null), bd = 1e9; const near = (x, z, w) => { const d = hyp(x - this.x, z - this.z) * w; if (d < bd) { bd = d; best = { x, z }; } };
      if (this.tgt && this.tgt.surv) releaseSurvivor(g, this.tgt.surv, this);
      let sv = null; if (R) { for (const s of R.survivors()) { if (!claimSurvivor(g, s, this)) continue; const was = best; near(s.x, s.z, 0.5); if (best !== was) { if (sv) releaseSurvivor(g, sv, this); sv = s; best.surv = s; } else releaseSurvivor(g, s, this); } for (const q of R.list || []) if (!q.sink && !q.boss && !q.small) { const was = best; near(q.x, q.z, 1); if (best !== was && sv) { releaseSurvivor(g, sv, this); sv = null; } } }
      if (!best) { const p = g.world.freePoint(pl.x, pl.z, 8, 14); best = { x: p.x, z: p.z, idle: !R }; }
      this.tgt = best; this.tgtT = 4;
    }
    const d = this._to(this.tgt.x, this.tgt.z, O, this._dest(this.tgt.x, this.tgt.z)); this._drive(dt, d > 3.4 ? O.x : 0, d > 3.4 ? O.z : 0);
    if ((d <= 3.6 || this._force) && this.cd <= 0 && (this._may() || this._force)) { this._force = 0; const M = this._begin('scoop', { x: this.x + Math.sin(this.heading) * 3.2, z: this.z + Math.cos(this.heading) * 3.2 }); M.h = tele(g).circle(M.x, M.z, 3.2, 1.3, 'blast', this); g.audio.play('charge', { dur: 1.3, vol: 0.35, pitch: 0.8 }); K.say(g, this, 'Clearing up!', 'HARVESTING'); }
  }

  // ---- 25 outriders: circle the player; one in the pack drops timed charges, one throws a line ----
  _bike(dt, pl, dist) {
    if (this.way && riderTick(this, dt)) return;
    const g = this.game, B = HVEH.bike, M = this.M;
    // (boss-fights) an outrider carrying a boss's ward (bosskit spawn { ward: true }) is towing its repair cart: it rides at the
    // boss's rear quarter, line taut, and neither drops charges nor throws its line. Shoot it off and the mending stops.
    if (this.bkWard && this.bkWard.b && this.bkWard.b.alive) {
      if (M) this._end();
      const T = this.bkWard.b, ts = T.bossScale || 1, h = T.heading || 0, s = this.dir || 1, tx = T.x - Math.sin(h) * 6.5 * ts + Math.cos(h) * 3.2 * ts * s, tz = T.z - Math.cos(h) * 6.5 * ts - Math.sin(h) * 3.2 * ts * s;
      this._to(tx, tz, O, null); this._drive(dt, O.x, O.z); this.cd = Math.max(this.cd, 1); this.cd2 = Math.max(this.cd2, 1);
      if (this.spd > 2 && Math.random() < dt * 6) g.fx.dust(this.x, this.z, 1, 0.3, 0.5);
      return;
    }
    if (M) { // the line: a lane, then a pull
      this._hold(dt); if (M.t < 0.5) { M.a += clamp(angDiff(M.a, this.aim), -2.6 * dt, 2.6 * dt); M.h.a = M.a; } M.h.x = this.x; M.h.z = this.z; this.heading += clamp(angDiff(this.heading, M.a), -6 * dt, 6 * dt);
      if (M.t >= 0.8) { const sx = Math.sin(M.a), sz = Math.cos(M.a); g.fx.beam(this.x, 1.6, this.z, this.x + sx * 15, 1.4, this.z + sz * 15, g.horror ? 0xffd020 : 0xff8ab0, 0.14, 0.2, 2.4); g.audio.play('dash', { vol: 0.4, pitch: 1.5 });
        if (pl.alive && !(pl.dashT > 0) && K.inLane(this.x, this.z, M.a, 15, 1.8)(pl) && g.world.los(this.x, this.z, pl.x, pl.z)) { g.damage(pl, B.dmg * this.dmgMul, { x: pl.x, z: pl.z, y: 1.5, dx: -sx, dz: -sz, kind: 'ram' }); pl.vx -= sx * B.pull; pl.vz -= sz * B.pull; g.floatText(pl.x, 3.6, pl.z, ['Lassoed!', 'HOOKED'][Theme.idx], 'warn'); }
        this._end(); this.cd2 = rand(...B.lasso); }
      return;
    }
    this.orb += this.dir * dt * (this.def.speed / B.orbit) * 0.9;
    const ox = pl.x + Math.sin(this.orb) * B.orbit, oz = pl.z + Math.cos(this.orb) * B.orbit;
    if (!g.world.inside(ox, oz)) { this.dir = -this.dir; this.orb += this.dir * 0.4; }
    const far = dist > B.orbit * 2.2; this._to(far ? pl.x : ox, far ? pl.z : oz, O, far ? g.flow : null); this._drive(dt, O.x, O.z);
    if (this.spd > 6 && Math.random() < dt * 8) g.fx.dust(this.x, this.z, 1, 0.3, 0.5);
    this.cd -= dt; this.cd2 -= dt;
    if ((this.cd <= 0 || this._force === 'mine') && dist < B.orbit * 1.6) { this.cd = rand(...B.mine) + rand(4); if (this._force === 'mine') this._force = 0; g.pending.push({ t: 0.05, type: 'a_mine', x: this.x - Math.sin(this.heading) * 1.2, z: this.z - Math.cos(this.heading) * 1.2, opts: { noDrop: true, plain: true, dmgMul: 0.8 } }); K.say(g, this, 'Special delivery!', 'CHARGE DROPPED'); }
    else if ((this.cd2 <= 0 || this._force) && dist < 14 && g.world.los(this.x, this.z, pl.x, pl.z) && (this._may() || this._force)) { this._force = 0; const m = this._begin('lasso', { a: this.aim }); m.h = tele(g).lane(this.x, this.z, m.a, 15, 1.8, 0.8, 'wall', this); g.audio.play('charge', { dur: 0.7, vol: 0.3 }); }
  }

  // ---- 26 gunship: out past the edge, turn, cross the player's position along a marked lane ----
  _gunship(dt, pl, dist) {
    const g = this.game, G = HVEH.gunship, M = this.M;
    if (this.st === 'out') { // loiter away from the player until the next pass is due
      const a = this.aim + Math.PI + this.dirA(); this._drive(dt, dist < 30 ? Math.sin(a) : -Math.sin(a), dist < 30 ? Math.cos(a) : -Math.cos(a), 0.8);
      this.cd -= dt; if ((this.cd <= 0 && dist > 17 && dist < 44 && this._may()) || (this._force && dist > 8)) { this._force = 0; this.st = 'run'; const a2 = this.aim, m = this._begin('strafe', { a: a2, x: pl.x - Math.sin(a2) * G.lane * 0.45, z: pl.z - Math.cos(a2) * G.lane * 0.45, d: 0 }); m.h = tele(g).lane(m.x, m.z, a2, G.lane, G.wid, 1.3, 'rush', this); K.say(g, this, 'Look up!', 'STRAFING RUN'); g.audio.play('charge', { dur: 1.3, vol: 0.4, pitch: 1.2 }); }
      return;
    }
    if (!M) { this.st = 'out'; this.cd = 3; return; } // knocked out of its run
    // the run: fly the lane; the ground under it is hit as the ship passes over
    const sx = Math.sin(M.a), sz = Math.cos(M.a), u = (this.x - M.x) * sx + (this.z - M.z) * sz;
    this._drive(dt, sx + ((M.x + sx * u) - this.x) * 0.3, sz + ((M.z + sz * u) - this.z) * 0.3, M.t < 1.3 ? 0.5 : 1.5, 3);
    if (M.t >= 1.3) { while (M.d < Math.min(G.lane, u + 3) && M.d < G.lane) { const x = M.x + sx * (M.d + 2), z = M.z + sz * (M.d + 2); K.land(g, { shape: 'c', x, z, r: G.wid * 0.6, dmg: G.dmg, src: this, wreck: 140, quiet: true }); g.fx.beam(this.x, this.y, this.z, x, 0.3, z, g.horror ? 0xff4030 : 0xffd84a, 0.1, 0.1, 2); if ((M.d / 4 | 0) % 2 === 0) g.audio.play('eshot', { vol: 0.4, pitch: 0.7 }); M.d += 4; } }
    if (u > G.lane + 4 || M.t > 7) { this._end(); this.st = 'out'; this.cd = rand(...G.every) * (this.eng < 2 ? 1.4 : 1); }
  }
  dirA() { return Math.sin(this.t * 0.3) * 0.8; }

  // ---- 27 ram truck: marks a lane, runs it; a wall stops it cold ----
  _ram(dt, pl, dist) {
    const g = this.game, R = HVEH.ram, M = this.M;
    if (!M) {
      const clear = g.world.los(this.x, this.z, pl.x, pl.z) && !wetBetween(g.world, this.x, this.z, pl.x, pl.z);
      this._to(pl.x, pl.z, O, g.flow); const hold = clear && dist < 14 && dist > 7;
      if (clear && dist <= 7 && Math.abs(angDiff(this.heading, this.aim)) < 1.25) this._reverse(dt, 0.62);
      else this._drive(dt, hold ? 0 : dist < 7 && clear ? -O.x : O.x, hold ? 0 : dist < 7 && clear ? -O.z : O.z);
      if (hold) this.heading += clamp(angDiff(this.heading, this.aim), -this.def.turn * dt, this.def.turn * dt);
      this.cd -= dt;
      if ((this.cd <= 0 || this._force) && clear && dist > 5 && dist < 22 && Math.abs(angDiff(this.heading, this.aim)) < 0.5 && (this._may() || this._force)) {
        const rl = landRay(g.world, this.x, this.z, Math.sin(this.aim), Math.cos(this.aim), R.len + 1, this.radius + 0.8);
        if (rl < 6 && !this._force) { this.cd = 0.8; return; }
        this._force = 0; const m = this._begin('run', { a: this.aim, d: 0, maxD: Math.min(R.len, Math.max(4, rl - 0.5)), hit: new Set(), hitE: new Set() }); m.h = tele(g).lane(this.x, this.z, m.a, m.maxD, R.wid, 0.9, 'rush', this); K.say(g, this, 'No brakes!', 'RAM RUN'); g.audio.play('charge', { dur: 0.9, vol: 0.4, pitch: 0.8 });
      }
      return;
    }
    if (M.t < 0.9) { this._hold(dt); if (M.t < 0.5) { M.a += clamp(angDiff(M.a, this.aim), -1.8 * dt, 1.8 * dt); M.h.a = M.a; } M.h.x = this.x; M.h.z = this.z; this.heading += clamp(angDiff(this.heading, M.a), -5 * dt, 5 * dt); if (M.t + dt >= 0.9) { M.h.cancel(); M.wall = g.world.rayHit(this.x, this.z, Math.sin(M.a), Math.cos(M.a), R.len + 1); M.land = landRay(g.world, this.x, this.z, Math.sin(M.a), Math.cos(M.a), R.len + 1, this.radius + 0.8); M.maxD = Math.min(R.len, Math.max(2, M.land - 0.4)); M.h = tele(g).lane(this.x, this.z, M.a, M.maxD, R.wid, M.maxD / 27 + 0.1, 'rush', this); M.h.full = true; } return; }
    const sx = Math.sin(M.a), sz = Math.cos(M.a), st = 27 * dt, ox = this.x, oz = this.z; M.d += st; this.heading = M.a; this.spd = 27; this.x += sx * st; this.z += sz * st; g.world.collide(this);
    if (!groundOk(g.world, this.x, this.z, this.radius * 0.7)) { this.x = ox; this.z = oz; M.d = R.len; }
    g.fx.dust(this.x - sx, this.z - sz, 2, 0.5, 1.2);
    const nose = K.inLane(this.x, this.z, M.a, this._nose() + 1.6, R.wid), noseE = K.inLane(this.x, this.z, M.a, this._nose() + 1.6, 3.4); // from the hull to just past the plough: the hit lands as the plough arrives, before the solid hull shoves them clear
    K.strike(g, this, R.dmg, nose, 12, sx, sz, M.hit); // no wider than the lane that was marked
    for (const e of g.enemies) if (e !== this && e.alive && !M.hitE.has(e) && !e.isBoss && noseE(e)) { M.hitE.add(e); e.takeDamage(R.crush, { x: e.x, z: e.z, dx: sx, dz: sz, kind: 'ram' }); if (e.alive) control(e, 'stun', 0.8); }
    const wall = M.wall < R.len && M.wall <= (M.land ?? R.len) + 0.5 && M.d >= M.wall - this.radius - 0.4;
    if (wall || M.d >= (M.maxD ?? R.len)) {
      this.spd = 0; this._end(); this.cd = rand(4, 6);
      if (wall) { control(this, 'hold', R.stun); this.exposedT = R.stun + 0.6; g.fx.shake(0.4); g.fx.sparks(this.x + sx * 1.6, 1.2, this.z + sz * 1.6, 16, 0xffd27a, 11); g.fx.dust(this.x + sx * 1.6, this.z + sz * 1.6, 8, 0.8, 2); g.floatText(this.x, 3.8, this.z, ['Bonk!', 'STUNNED // EXPOSED'][Theme.idx], 'warn'); g.audio.play('clank', { vol: 0.8 }); if (g.wreckArea) g.wreckArea(this.x + sx * 2.2, this.z + sz * 2.2, 2, 500, this); }
    }
  }

  // ---- 28 van: keeps its distance and puts out swarm in batches, never past the swarm cap ----
  _van(dt, pl, dist) {
    const g = this.game, V = HVEH.van, M = this.M, P = this.P, S = g.swarm;
    if (M) {
      this._hold(dt); P.hatch.rotation.x = Math.min(1, M.t / V.charge) * 1.3; M.h.x = M.x; M.h.z = M.z; if (Math.random() < dt * 20) this.pop = Math.max(this.pop, 0.12);
      if (M.t >= V.charge) { const D = g.director, capN = D ? D.swarmCap - D.swarm() : V.batch, n = Math.max(0, Math.min(V.batch, capN)); const kinds = ['scuttler', 'hopper', 'swarm']; const kind = kinds[(this.batchN = (this.batchN || 0) + 1) % 3];
        for (let i = 0; i < n; i++) { const p = g.world.freePoint(M.x, M.z, 0, 2.2); if (S) S.add(kind, p.x, p.z, { noDrop: true }); }
        g.fx.dust(M.x, M.z, 8, 0.6, 2.4); g.audio.play('land', { vol: 0.4, pitch: 1.4 }); this._end(); this.cd = rand(...V.every); P.hatch.rotation.x = 0; }
      return;
    }
    const los = g.world.los(this.x, this.z, pl.x, pl.z); this._to(pl.x, pl.z, O, g.flow);
    if (los && dist < 15 && Math.abs(angDiff(this.heading, this.aim)) < 1.35) this._reverse(dt, 0.65);
    else { const k = dist > 24 || !los ? 1 : dist < 15 ? -1 : 0; this._drive(dt, O.x * k, O.z * k); }
    this.cd -= dt;
    if ((this.cd <= 0 || this._force) && S && Math.abs(this.spd) < 2.5 && (!g.director || g.director.swarm() < g.director.swarmCap || this._force)) { this._force = 0; const m = this._begin('batch', { x: this.x - Math.sin(this.heading) * 3.6, z: this.z - Math.cos(this.heading) * 3.6 }); m.h = tele(g).circle(m.x, m.z, 2.6, V.charge, 'wall', this); this.mv = null; g.audio.play('charge', { dur: V.charge, vol: 0.3, pitch: 1.3 }); K.say(g, this, 'Free samples!', 'DISPENSING'); } // not a damaging move: it does not take a slot in the big-move budget
    else if (this.cd <= 0) this.cd = 1.5;
  }
}

// ---------------------------------------------------------------------------------------------------------------
export class HostileVehicles {
  constructor(g) { this.g = g; this.list = []; this.wrecks = []; this.shells = new Map(); g.hveh = this; }
  is(type) { return !!HVEH_DEFS[type]; }
  // Hulls for vehicles that arrive during the fight (entries-veh.js transports), made behind the loading screen and kept in
  // the scene hidden (so the warm-up has drawn them). make() takes one when it can; dispose() puts it back as it was.
  prebuild(type, look, n) {
    const def0 = HVEH_DEFS[type]; if (!def0) return; const isBoss = look === 'boss', lk = !isBoss && look && LOOK_DEF[look], def = lk ? { ...def0, ...lk } : def0, key = type + '/' + (isBoss ? 'boss' : lk ? look : ''), L = this.shells.get(key) || [];
    this.shells.set(key, L);
    for (let i = L.length; i < n; i++) {
      const s = makeShell(this.g, type, isBoss ? 'boss' : lk ? look : null, def), root = s.built.group, snap = [];
      root.traverse((o) => snap.push([o, o.position.clone(), o.rotation.clone(), o.scale.clone(), o.visible]));
      s.key = key; s.snap = snap; root.visible = false; this.g.scene.add(root); L.push(s);
    }
  }
  shell(type, look) { const L = this.shells.get(type + '/' + (look === 'boss' ? 'boss' : (look && LOOK_DEF[look]) ? look : '')); return L && L.length ? L.pop() : null; }
  giveShell(s) {
    for (const [o, p, r, sc, vis] of s.snap) { o.position.copy(p); o.rotation.copy(r); o.scale.copy(sc); o.visible = vis; }
    const m = s.mat; if (m.emissive) m.emissive.setScalar(0); if (m.userData.damage) m.userData.damage.value = 0;
    s.built.group.visible = false; if (s.built.group.parent !== this.g.scene) this.g.scene.add(s.built.group);
    const L = this.shells.get(s.key); if (L && !L.includes(s)) L.push(s);
  }
  // battle.pending hands vehicle types here (battle.js); also the way to place one by hand
  make(type, x, z, opts = {}) {
    if (!HVEH_DEFS[type]) return null;
    const g = this.g, v = new HVeh(this, type, x, z, opts); v.home = opts.home || { x, z };
    this.list.push(v); g.enemies.push(v);
    if (g.state === 'play' && v.kind !== 'bike') { const big = v.kind === 'crawler' || v.kind === 'harvest'; if (big) { g.banner([`${v.name} rolling in!`, `${v.name.toUpperCase()} // INBOUND`], 'warn', 2.2); g.audio.play('vehHorn', { vol: 0.8 }); } if (g.pings) g.pings.push({ x, z, t: 0, T: big ? 7 : 4.5, big }); }
    return v;
  }
  // director.reinforce: now and then a group comes by carrier from a gateway instead of walking in. Returns true if it took the group.
  tryCarrier(counts, opts = {}, chance) {
    const g = this.g, C = HVEH.carrier, D = g.director; if (!D || !counts || !counts.length) return false;
    if (g.entries && g.ways) return false; // the entry registry picks the carrier (and the other transports) now: entries-veh.js
    let n = 0, sw = false; for (const [t, k] of counts) { n += k; if (D.weight(t) === 0 || HVEH_DEFS[t]) sw = true; }
    if (sw || n < C.min || g.tier < C.minTier || Math.random() >= (chance ?? C.chance) || D.room() < 1 + n || this.list.some((v) => v.alive && v.kind === 'carrier')) return false;
    const E = D.entry(); if (!E || E.kind === 'drop' || E.kind === 'door') return false;
    D.pings.push({ x: E.x, z: E.z, t: 0, T: 6, big: false }); D.stats.entry.carrier = (D.stats.entry.carrier || 0) + 1;
    g.floatText(g.player.x, 4.6, g.player.z, ['A lunch wagon is pulling up!', 'REINFORCEMENTS // CARRIER INBOUND'][Theme.idx], g.horror ? 'grim' : 'cozy');
    g.pending.push({ t: 0.6, type: 'v_carrier', x: E.x, z: E.z, opts: { cargo: counts.map((c) => [c[0], c[1]]), cargoOpts: { goal: opts.goalShare && g.convoy && Math.random() < opts.goalShare ? g.convoy : null }, home: { x: E.x, z: E.z } } });
    return true;
  }
  // war: the hull stays a while, burnt out and listing, then sinks (and can be blown clear as cover in the meantime)
  wreck(v) {
    if (!v.root) return;
    const sc = v.bossScale || 1;
    v.root.rotation.z = rand(-0.14, 0.14); v.root.rotation.x = rand(-0.08, 0.08); v.root.scale.set(sc, 0.82 * sc, sc);
    if (v.P.mast) v.P.mast.visible = false; if (v.P.turret) v.P.turret.rotation.x = 0.2;
    v.hulk = true;
    const g = this.g, fp = v.built && v.built.footprint;
    if (fp && g.world && g.world.addObstacle) {
      const c = Math.abs(Math.cos(v.heading)), s = Math.abs(Math.sin(v.heading));
      v.ob = g.world.addObstacle({ x: v.x, z: v.z, hx: (fp.hx * c + fp.hz * s) * sc, hz: (fp.hz * c + fp.hx * s) * sc, h: Math.max(1.3, fp.h * 0.85 * sc), alive: true, hp: v.centre ? 1600 : 420, kind: 'wreck', obb: true, nonav: true, moving: true, colors: [v.pal.A, v.pal.M], sparks: true });
    }
    this.wrecks.push({ v, t: 0, T: 26, smoke: 0 });
  }
  // market: it is wheeled off
  park(v) { if (!v.root) return; v.hulk = true; this.wrecks.push({ v, t: 0, T: 2.4, shrink: true }); }
  // a gunship without engines: it comes down ahead of itself onto a marked circle, and stays as cover where the level allows
  crash(v) {
    const g = this.g, W = g.world, G = HVEH.gunship; let x = v.x + Math.sin(v.heading) * 6, z = v.z + Math.cos(v.heading) * 6;
    if (!W.inside(x, z)) { const p = W.freePoint(v.x, v.z, 0, 6); x = p.x; z = p.z; }
    let spot = null; try { spot = W.plan && W.plan.findSpot ? W.plan.findSpot({ near: { x, z }, minD: 0, maxD: 7, r: 2.2, pad: 1.2, tries: 40 }) : null; } catch (e) { spot = null; }
    if (spot) { x = spot.x; z = spot.z; }
    const h = tele(g).circle(x, z, 3.4, 1.0, 'blast', null); g.floatText(v.x, 5, v.z, ['Coming down!', 'GOING DOWN'][Theme.idx], 'warn');
    this.wrecks.push({ v, t: 0, T: 1.0, fall: true, x0: v.x, z0: v.z, y0: v.y, x, z, spot: !!spot, h });
    g.fx.explosion(v.x, v.y, v.z, 1.6); g.audio.play('explode', { size: 1.2 });
    void G;
  }
  update(dt) {
    const g = this.g, fx = g.fx;
    for (let i = this.list.length - 1; i >= 0; i--) if (!this.list[i].alive) this.list.splice(i, 1);
    for (let i = this.wrecks.length - 1; i >= 0; i--) {
      const w = this.wrecks[i], v = w.v; w.t += dt; if (!v.root) { this.wrecks.splice(i, 1); continue; }
      if (w.fall) {
        const k = Math.min(1, w.t / w.T); v.root.position.set(w.x0 + (w.x - w.x0) * k, w.y0 * (1 - k * k) + 0.2, w.z0 + (w.z - w.z0) * k); v.root.rotation.z = k * 0.5; v.root.rotation.x = k * 0.3; if (Math.random() < dt * 30) fx.smoke(v.root.position.x, v.root.position.y, v.root.position.z, 1, 0.6, 0x1a1a1e);
        if (k >= 1) {
          g.explode(w.x, w.z, 3.4, HVEH.gunship.crash, -1, { top: true }); fx.shake(0.4); fx.wreck(w.x, w.z, 2);
          w.fall = false; w.t = 0; v.root.scale.y = 0.8; v.x = w.x; v.z = w.z;
          if (w.spot && g.horror) {
            try {
              const pooled = !!v.shell;
              v.ob = g.world.addObstacle({ x: w.x, z: w.z, hx: 1.6, hz: 1.6, h: 1.6, alive: true, hp: 500, kind: 'wreck', mesh: pooled ? null : v.root, colors: [v.pal.A, v.pal.M], sparks: true });
              if (!pooled) { v.root.userData.dyn = true; v.root = null; } else w.T = 26;
              if (g.world.navDirty) g.world.navDirty();
            } catch (e) { w.T = 26; }
          } else if (g.horror) w.T = 26; else { w.T = 2.4; w.shrink = true; }
        }
        continue;
      }
      if (v.ob && !v.ob.alive) { v.sunk = true; v.dispose(); this.wrecks.splice(i, 1); continue; }
      if ((w.shrink ? w.t > 1.2 : w.t > w.T - 3) && !v.sunk) { v.sunk = true; if (v.ob) { v.ob.alive = false; if (g.level && g.level.destruct) g.level.destruct._clearCracks(v.ob); } } // going: no longer in anyone's way
      if (w.shrink) { const k = Math.max(0, 1 - Math.max(0, w.t - 1.2) / 1.2) * (v.bossScale || 1); v.root.scale.setScalar(Math.max(0.01, k)); if (w.t < 1.2 && Math.random() < dt * 8) fx.smoke(v.x, 2.2 * (v.bossScale || 1), v.z, 1, 0.5, 0xffffff); }
      else { if ((w.smoke -= dt) <= 0 && w.t < 14) { w.smoke = 0.35; fx.smoke(v.x, 1.8, v.z, 1, 0.6, 0x1a1a1e); } if (w.t > w.T - 3) v.root.position.y -= dt * 0.9; }
      if (w.t >= w.T) { if (v.ob) { v.ob.alive = false; if (g.level && g.level.destruct) g.level.destruct._clearCracks(v.ob); } v.dispose(); this.wrecks.splice(i, 1); }
    }
  }
  dispose() { for (const v of this.list) v.dispose(); for (const w of this.wrecks) w.v.dispose(); this.list.length = 0; this.wrecks.length = 0;
    for (const L of this.shells.values()) for (const s of L) { const root = s.built.group; root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); s.mat.dispose(); if (root.parent) root.parent.remove(root); } this.shells.clear(); }
}
