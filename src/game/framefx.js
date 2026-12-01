// @ts-check
// What each slot does in a fight (the kinds, their text and their numbers are in mech/frame-data.js):
//   head optics (how you aim and see), core reactors (how you spend energy and heat), the arm sets that change how weapons
//   handle, the newer movement verbs, the weight perks, and the two active-defence packs (cover, mirror).
// player.js calls in at a few named points; everything here runs on timers or on events, never a whole-scene walk.
// Visuals are pooled fx (rings, beams, sprites) plus one cover mesh built with the player, so nothing is made mid-fight.
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { control } from './control.js';
import { inflict, statusOf } from './status.js';
import { FRAME_CUE, playCue } from './cues.js';
import { FX } from '../mech/frame-data.js';
import { DEFENCE } from '../mech/defence-data.js';
import { buildBarricade } from '../mech/builders.js';
import { toonMat } from '../gfx/build.js';
import { meleeParry } from './melee.js';

const war = () => Theme.idx === 1;
const hue = (cozy, horror) => (Theme.idx ? horror : cozy);
const say = (g, p, cozy, horror) => g.floatText(p.x, 3.8, p.z, Theme.idx ? horror : cozy, Theme.idx ? 'grim' : 'cozy');
// who to deal with first when the squad code has no opinion: menders and callers, then the back line, then the nearest
const ORDER = { medic: 0, a_relink: 0, a_conduct: 0, a_spot: 0, carrier: 0, a_tether: 0, a_trapper: 0, a_lull: 0, sniper: 1, a_laser: 1, a_lobber: 1, mortar: 1, bomber: 1, a_hazard: 1, a_miner: 1, blinker: 1 };
const RANGED = (d) => d && d.wk !== 'blade' && d.wk !== 'laser' && d.wk !== 'flame';
const DISCRETE = (d) => d && d.wk !== 'laser' && d.wk !== 'flame';
const PLAIN = (d) => RANGED(d) && !d.charge && !d.burst && !d.spin; // ranged weapons a burst arm set may re-time
const PLAIN_ANY = (d) => DISCRETE(d) && !d.charge && !d.burst && !d.spin; // discrete weapons (including blades) a charge or fan arm set may re-time

// one cue per kind, at most every 0.7 s; counted for tests (p.fxFired)
export function fcue(p, k, x = p.x, z = p.z) {
  const g = p.game, t = g.time || 0, C = p._fxCue || (p._fxCue = {});
  p.fxFired[k] = (p.fxFired[k] || 0) + 1;
  if (t - (C[k] ?? -9) < 0.7) return; C[k] = t;
  playCue(g.fx, FRAME_CUE[k], x, z, 1.6);
}
const edge = (p, k, on) => { const E = p.fx.edges; if (on && !E[k]) fcue(p, k); E[k] = on; };

export function fxInit(p) {
  const S = p.stats, P = S.parts, g = p.game;
  /** @type {any} */
  const A = (p.fx = { op: S.optic || null, hs: S.headSig || null, rx: S.reactor || null, wp: S.wperk || null, arm: (p.la && p.la.k) || null, edges: {}, t: 0, tick: 0, locks: [], lockI: 0, ping: 0, pingT: 2, weakT: 2, weakE: null, weakLeft: 0, focE: null, focT: 0, prio: null,
    threatAt: -9, reserveAt: -30, sinceShot: 9, shotN: [0, 0], rest: [0, 0], hot: [0, 0], fired: [9, 9], wind: [0, 0], cond: [0, 0], condAt: -9, cross: [0, 0], aegisAt: -9, bioAt: -9, idle: 9, comboN: 0, comboAt: -9, yankAt: -9, parryT: 0, parryCd: 0, plantT: 0, rooted: false, fleetAt: -9, both: false,
    coolSpreadT: 0, splitT: 0, lastHitE: null, lastHitAt: -9, paintE: null, paintT: 0, domeCd: 1.5, bashId: 0, nwOn: false, baseRadar: S.radar || 46,
    cover: null, covers: [null, null], mirrorT: 0, mirHits: 0, mirDmg: 210 });
  p.fxFired = {}; p.fxSpeed = 1; p.fxCrit = 0; p.fxDmgAll = 1; p.planted = false; p.guardUp = false; p.bodyK = 1; p.dashTurnK = p.dashTurnK || 1;
  const type = S.dash && S.dash.type;
  p.dashAim = type === 'skate' || type === 'strafe';
  if (A.wp === 'heavy') { p.shoveK = Math.min(p.shoveK ?? 1, FX.jugger.shove); p.bodyK = FX.jugger.hit; }
  // the barricades cover packs put down (one per equipped b_cover slot so dual b_cover places two independent walls!):
  // built here with the player and only shown when deployed (zero late shader compiles).
  if (g.scene) {
    for (let s = 0; s < 2; s++) {
      const bp = s === 0 ? P.bl : P.br;
      if (!bp || bp.bk !== 'cover') continue;
      const mat = toonMat(), grp = buildBarricade(p.mech.pal, mat).group;
      grp.traverse((/** @type {any} */ m) => { if (m.isMesh) m.castShadow = true; });
      grp.visible = false; g.scene.add(grp);
      A.covers[s] = { grp, mat, hp: 0, t: 0, x: 0, z: 0, nx: 0, nz: 1, on: false };
      if (!A.cover) A.cover = A.covers[s];
    }
  }
}

// start of the player's update: a shove from outside (a boss wave, a tram, a hook) is mostly shrugged off by a heavy frame or a ballast tail
export function fxPre(p) {
  const boss = p.bossShove; p.bossShove = false;
  if (p.shoveK === undefined || p._lvx === undefined || p.dashT > 0 || p.leap) return;
  const ex = p.vx - p._lvx, ez = p.vz - p._lvz;
  // a boss attack's push is part of its skill check: a build takes at most bossCut off it (mech/defence-data.js; agreed with boss-core2)
  const k = boss ? Math.max(p.shoveK, 1 - DEFENCE.bossCut) : p.shoveK;
  if (ex * ex + ez * ez > 16) { p.vx = p._lvx + ex * k; p.vz = p._lvz + ez * k; if (k < 1) fcue(p, p.fx.wp === 'heavy' ? 'jugger' : 'ballast'); }
}
export function fxPost(p) { p._lvx = p.vx; p._lvz = p.vz; }

// ---------------------------------------------------------------- movement verbs
// anchor: the dash key plants the frame or lets it go. Returns nothing; the caller clears the dash buffer.
export function fxAnchor(p, press, dt) {
  const A = p.fx, g = p.game, C = FX.anchor;
  if (press && p.dashCd <= 0) {
    p.planted = !p.planted; p.dashCd = 0.6; A.plantT = 0;
    g.audio.play(p.planted ? 'land' : 'dash', { vol: 0.5, pitch: p.planted ? 0.8 : 1.3 });
    g.fx.ring(p.x, p.z, p.planted ? 3 : 0.6, p.planted ? 0.8 : 3, 0.3, hue(0xffffff, 0xd8dce4), 1.8, 0.2); g.fx.dust(p.x, p.z, 8, 0.5, 3);
    if (p.planted) { fcue(p, 'anchor'); p.mech.sq = 0.16; }
  }
  if (p.leap) p.planted = false;
  const rooted = p.planted && (A.plantT += dt) >= C.plant;
  if (rooted !== A.rooted) { A.rooted = rooted; p.stats.rangeMul *= rooted ? C.range : 1 / C.range; }
  if (p.planted) { p.slowT = 0; if ((A.plantRing = (A.plantRing || 0) - dt) <= 0) { A.plantRing = 0.9; g.fx.ring(p.x, p.z, 1.9, 2.1, 0.9, hue(0xffe9a0, 0x9ab0c8), 0.9, 0.08); } }
}
// a dash just started (ix, iz = the stick, already in world axes)
export function fxDashStart(p, ix, iz) {
  const A = p.fx, g = p.game, dash = p.stats.dash, now = g.time || 0;
  p._kicked = false; p.kickK = 1;
  if (dash.type === 'strafe') {
    // across the aim: the side the stick leans to, or the other side from last time when it is centred
    const rx = Math.cos(p.aim), rz = -Math.sin(p.aim), lean = ix * rx + iz * rz;
    const s = Math.abs(lean) > 0.2 ? Math.sign(lean) : (A.strafeS = -(A.strafeS || -1));
    A.strafeS = s; p.dashX = rx * s; p.dashZ = rz * s; fcue(p, 'strafe');
  } else if (dash.type === 'hop') { p.invulnT = Math.max(p.invulnT || 0, FX.hop.safe); fcue(p, 'hop'); }
  else if (dash.type === 'skate') fcue(p, 'skate');
  if (A.rx === 'kinetic' && p.heat > 0) { const h0 = p.heat; p.heat = Math.max(0, p.heat - p.heatCap * FX.kinetic.dump); if (h0 > p.heatCap * 0.1) { fcue(p, 'kinetic'); g.fx.ring(p.x, p.z, 0.5, 2.6, 0.25, 0xffb060, 1.6, 1.2); } }
  if (A.hs && A.hs.k === 'browbash') A.bashId = (A.bashId || 0) + 1;
  if (A.wp === 'light' && now - A.fleetAt > FX.fleet.again) { A.fleetAt = now; p.dashCd = Math.min(p.dashCd, dash.time + 0.04); A.fleetOpen = now + dash.time + 0.6; }
  else if (A.wp === 'light' && A.fleetOpen && now < A.fleetOpen) { A.fleetOpen = 0; fcue(p, 'fleet'); g.fx.ring(p.x, p.z, 0.4, 2.2, 0.2, 0xdff6ff, 1.8, 0.6); }
}
// a wall-kick dash met something solid: spring back off it (bx0, bz0 = where it was before the wall pushed it out)
export function fxKick(p, bx0, bz0) {
  const g = p.game, C = FX.kick, dash = p.stats.dash;
  if (!(p.legK && p.legK('bounce'))) { let nx = p.x - bx0, nz = p.z - bz0; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const d = p.dashX * nx + p.dashZ * nz; if (d > -0.3) return; p.dashX -= 2 * d * nx; p.dashZ -= 2 * d * nz; } // a glancing brush along a wall is not a kick
  p._kicked = true; p.kickK = C.speed;
  p.dashT = Math.max(p.dashT, C.time); p.energy = Math.min(p.maxEnergy, p.energy + dash.cost * 0.5 * C.refund); p.invulnT = Math.max(p.invulnT || 0, C.safe);
  fcue(p, 'kick'); g.fx.ring(p.x, p.z, 0.4, 2.8, 0.22, hue(0xffffff, 0xffe08a), 2, 0.8); g.fx.dust(p.x, p.z, 6, 0.5, 3); g.audio.play('land', { vol: 0.45, pitch: 1.6 });
}

// ---------------------------------------------------------------- arms: how weapons handle
// Per-gun multipliers (gun.fxR rate, fxD damage, fxH heat, fxS spread), set once a frame before the guns update.
function arms(p, dt, ctl, input) {
  const A = p.fx, g = p.game, k = A.arm, G = p.guns, now = g.time || 0;
  const held = A.held || (A.held = [false, false]), fresh = A.fresh || (A.fresh = [false, false]); // reused: nothing is allocated per frame here
  held[0] = ctl && !!input.mb[0]; held[1] = ctl && !!input.mb[2]; fresh[0] = ctl && !!input.mPressed[0]; fresh[1] = ctl && !!input.mPressed[2];
  const any = held[0] || held[1]; A.idle = any ? 0 : A.idle + dt;
  let shot = false;
  for (let i = 0; i < 2; i++) { const n = G[i].shotN || 0; if (n !== A.shotN[i]) { A.shotN[i] = n; A.fired[i] = 0; shot = true; A.justFired = i; } else A.fired[i] += dt; G[i].fxR = 1; G[i].fxD = 1; G[i].fxH = 1; G[i].fxS = 1; G[i].fxRng = 1; G[i].fxT = 1; G[i].fxAoe = 1; }
  A.sinceShot = shot ? 0 : A.sinceShot + dt;
  if (A.rooted) for (const q of G) { q.fxS *= FX.anchor.spread; q.fxD *= 1 + FX.anchor.dmg; }
  if (A.focOn) for (const q of G) q.fxS *= FX.focus.spread;
  if (A.coolSpreadT > 0) { A.coolSpreadT -= dt; for (const q of G) q.fxS *= 0.5; }
  if (A.splitT > 0) { A.splitT -= dt; const r = 1 + (A.hs ? A.hs.v : 0.16); for (const q of G) { q.fxR *= r; q.fxS *= 0.75; } }
  if (!k) return;
  const both = held[0] && held[1] && DISCRETE(G[0].def) && DISCRETE(G[1].def);
  switch (k) {
    case 'frontguard': { // guard stance: the shields come up when neither trigger is held
      const up = ctl && A.idle > FX.guard.wait && !(p.dashT > 0);
      if (up && !p.guardUp) { fcue2(p, 'frontguard'); g.audio.play('shield', { vol: 0.35, pitch: 0.8 }); }
      p.guardUp = up;
      if (up && (A.guardRing = (A.guardRing || 0) - dt) <= 0) { A.guardRing = 0.5; g.fx.ring(p.x + Math.sin(p.aim) * 1.3, p.z + Math.cos(p.aim) * 1.3, 1.1, 1.3, 0.5, hue(0xffe08a, 0x9ae8ff), 1.2, 1.4); }
      break; }
    case 'dualfire': if (both) { for (const q of G) { q.fxD = FX.dualfire.dmg; q.fxH = FX.dualfire.heat; } if (shot && A.fired[0] < 0.05 && A.fired[1] < 0.05) fcue2(p, 'dualfire'); if (!A.both && G[1].cd > 0 && G[1].cd < G[0].cd + 0.2) G[1].cd = Math.max(G[0].cd, 0); } break;
    case 'alternate': if (both) { for (const q of G) { q.fxR = FX.alternate.rate; q.fxH = FX.alternate.heat; } if (!A.both) { G[1].cd = Math.max(G[1].cd, 0.5 / G[1].rate()); fcue2(p, 'alternate'); } } else for (const q of G) q.fxR = FX.alternate.one; break;
    case 'windup': for (let i = 0; i < 2; i++) { A.wind[i] = clamp(A.wind[i] + (held[i] && p.canFire ? dt / FX.windup.t : -dt), 0, 1); G[i].fxR = FX.windup.lo + (FX.windup.hi - FX.windup.lo) * A.wind[i]; G[i].fxS = 1 + FX.windup.spread * A.wind[i]; } if (Math.max(A.wind[0], A.wind[1]) >= 1 && !A.windFull) { A.windFull = true; fcue2(p, 'windup'); } else if (Math.max(A.wind[0], A.wind[1]) < 0.8) A.windFull = false; break;
    case 'twohand': if (held[0] !== held[1]) { const i = held[0] ? 0 : 1; G[i].fxD = FX.twohand.one; G[i].fxS = FX.twohand.spread; if (A.fired[i] === 0) fcue2(p, 'twohand'); } else if (held[0]) for (const q of G) q.fxD = FX.twohand.both; break;
    case 'swap': // a hand that rests while the other works banks that time (up to max); when it takes over it hits x dmg for as long as it rested
      for (let i = 0; i < 2; i++) { const o = 1 - i;
        if (A.hot[i] > 0) { A.hot[i] -= dt; if (held[i]) G[i].fxD = FX.swap.dmg; A.rest[i] = 0; continue; }
        if (!held[i] && A.fired[o] < 0.4) A.rest[i] = Math.min(FX.swap.max, A.rest[i] + dt); else if (!held[i] && A.fired[o] > 1.2) A.rest[i] = Math.max(0, A.rest[i] - dt * 2);
        if (A.rest[i] >= FX.swap.rest) { G[i].fxD = FX.swap.dmg; if (A.fired[i] === 0) { A.hot[i] = A.rest[i]; A.rest[i] = 0; fcue2(p, 'swap'); } }
        else if (held[i]) A.rest[i] = 0; }
      break;
    case 'fan': for (let i = 0; i < 2; i++) { if (!PLAIN_ANY(G[i].def)) continue; G[i].fxR = FX.fan.held; if (fresh[i] && G[i].cd > 0 && G[i].cd <= FX.fan.cut / G[i].rate()) { G[i].cd = 0; fcue2(p, 'fan'); } } break;
    case 'combo': for (let i = 0; i < 2; i++) { if (G[i].def.wk !== 'blade') continue; if (A.fired[i] === 0) { A.comboN = now - A.comboAt < FX.combo.win ? A.comboN + 1 : 1; A.comboAt = now; A.finish = A.comboN % FX.combo.n === 0 ? now : -9; if (A.finish > 0) fcue2(p, 'combo'); } const next = now - A.comboAt < FX.combo.win && (A.comboN + 1) % FX.combo.n === 0; if (next) G[i].fxD = FX.combo.dmg; } break;
    case 'parry': if (A.parryCd > 0) A.parryCd -= dt; if (A.parryT > 0) { A.parryT -= dt; if (A.parryT <= 0) A.parryCd = FX.parry.whiff; } else if ((fresh[0] || fresh[1]) && A.parryCd <= 0) { A.parryT = FX.parry.win; g.fx.ring(p.x + Math.sin(p.aim) * 1.2, p.z + Math.cos(p.aim) * 1.2, 1.5, 0.7, FX.parry.win, 0xffffff, 1.8, 1.5); } break;
    case 'autotrack': { if ((A.trackT = (A.trackT || 0) - dt) <= 0) { A.trackT = 0.08; A.trackB = nearCursor(g, p.aimPoint.x, p.aimPoint.z, FX.autotrack.near); } const best = A.trackB && A.trackB.alive ? A.trackB : null; if (best && !A.lead) { A.aim = A.aim || { x: 0, z: 0 }; A.aim.x = best.x; A.aim.z = best.z; p.fxAim = A.aim; if (best !== A.trackE) { A.trackE = best; fcue2(p, 'autotrack', best.x, best.z); } } else if (!A.lead) { p.fxAim = null; A.trackE = null; } break; }
    case 'lobber': for (let i = 0; i < 2; i++) { const wk = G[i].def.wk; if (wk === 'lob') { G[i].fxT = FX.lobber.tk; G[i].fxAoe = FX.lobber.aoe; } else if (wk !== 'blade') G[i].fxR = FX.lobber.plain; } break;
    case 'conduit':
      for (let i = 0; i < 2; i++) {
        const wk = G[i].def.wk; if (wk !== 'laser' && wk !== 'flame') continue;
        if (held[i] && p.canFire) {
          const prev = A.cond[i]; A.cond[i] += dt;
          if (A.cond[i] >= FX.conduit.hold) { G[i].fxD *= FX.conduit.dmg; G[i].fxRng = FX.conduit.range; if (prev < FX.conduit.hold) fcue2(p, 'conduit'); }
        } else {
          if (A.cond[i] >= FX.conduit.min && now - A.condAt > FX.conduit.cd && p.heat > 0) { A.condAt = now; p.heat = Math.max(0, p.heat - FX.conduit.vent); fcue2(p, 'conduit'); g.fx.ring(p.x, p.z, 0.4, 2.2, 0.25, hue(0xff8ab0, 0x9fe8ff), 1.6, 1.2); g.audio.play('vent', { vol: 0.35, pitch: 1.4 }); }
          A.cond[i] = 0;
        }
      }
      break;
    case 'crossfeed': for (let i = 0; i < 2; i++) if (A.cross[i] > 0) { A.cross[i] -= dt; G[i].fxD *= FX.crossfeed.dmg; G[i].fxH *= FX.crossfeed.heat; } break;
    case 'aegisaim': if ((p.ward || 0) > 0 || (p.barrier || 0) > 0) for (const q of G) q.fxS *= FX.aegisaim.spread; break;
    case 'biovent': if (p.moving && p.heat > 0 && !p.overheated) p.heat = Math.max(0, p.heat - p.stats.cooling * FX.biovent.cool * dt); break;
  }
  A.both = both;
}
// arm cues go through the player's own limb-cue path, so the arm set's shape is the one in LIMB_CUE
const fcue2 = (p, k, x, z) => p.cue(k, x, z);

// Called from Gun.update just before a plain trigger pull is handled. True = this arm set has dealt with the trigger.
export function fxGun(p, gun, dt, held, can) {
  const A = p.fx, d = gun.def, k = A.arm;
  if (k === 'charge' && PLAIN_ANY(d)) {
    const C = FX.charge, cap = C.max + 1 / gun.rate();
    if (held && can) {
      gun.chg = Math.min(cap, (gun.chg || 0) + dt);
      const m = p.mech.muzzle(gun.side, _m), full = gun.chg >= cap;
      if (Math.random() < dt * (full ? 60 : 30)) p.game.fx.glow.spawn(m.x + rand(-0.5, 0.5), m.y + rand(-0.5, 0.5), m.z + rand(-0.5, 0.5), 0, 0, 0, 0.12, full ? 0.2 : 0.12, 0.02, d.color, 0xffffff, 0, 0, 0, 2.2);
      if (full && !gun.chgFull) { gun.chgFull = true; p.cue('charge', m.x, m.z); p.game.audio.play('lock', { pitch: 1.35, vol: 0.32 }); }
      return true;
    }
    if (gun.chg > 0) {
      if (!can) { gun.chg = 0; gun.chgFull = false; return true; }
      if (gun.cd > 0) return true; // let go early: it goes the moment the weapon is ready
      const raw = gun.rate() * gun.chg, n = Math.max(1, raw), M = raw < 1.2 ? 1 : n * C.k; // a tap, or less than a shot and a bit held, is one plain shot: the bonus is for waiting
      gun.chg = 0; gun.chgFull = false;
      p.addHeat(d.heat * n * gun.fxH);
      const d0 = gun.fxD; gun.fxD = d0 * M; gun.fireOne(); gun.fxD = d0;
      if (M > 1.5) { const m = p.mech.muzzle(gun.side, _m); p.cue('charge', m.x, m.z); p.game.fx.ring(m.x, m.z, 0.3, 1.2 + Math.min(2.4, M * 0.25), 0.22, 0xffffff, 2.2, m.y); p.game.fx.shake(Math.min(0.3, 0.05 * M)); }
      gun.cd = 1 / gun.rate();
    }
    return true;
  }
  if (k === 'burst3' && PLAIN(d) && d.wk !== 'lob' && d.wk !== 'rail') {
    if (held && can && gun.cd <= 0) { const C = FX.burst3; p.addHeat(d.heat * C.n * gun.fxH); gun.burstLeft = C.n; gun.burstT = 0; gun.cd = C.n / (gun.rate() * C.rate); p.cue('burst3'); }
    return true;
  }
  return false;
}
const _m = new THREE.Vector3();

// ---------------------------------------------------------------- head optics
function optics(p, dt, g, ctl) {
  const A = p.fx, op = A.op, hs = A.hs, fx = g.fx, now = g.time || 0;
  A.lead = false; A.focOn = false; p.fxCrit = 0;
  if (hs) {
    const hf = clamp(p.heat / p.heatCap, 0, 1);
    if (hs.k === 'coolhead' && hf < 0.5 && p.heat > 0) p.heat = Math.max(0, p.heat - p.stats.cooling * hs.v * dt);
    if (hs.k === 'steamhowl' && hf > 0.5) p.fxCrit += hs.v * (hf - 0.5) * 2;
    if (hs.k === 'nightwatch') {
      const stillOn = (!p.moving || p.flying) && p.stillT > 0.5;
      if (stillOn !== A.nwOn) { A.nwOn = stillOn; p.stats.radar = Math.round(A.baseRadar * (stillOn ? 1.25 : 1)); if (stillOn) fcue(p, 'nightwatch'); }
    }
    if (hs.k === 'browbash' && p.dashT > 0) {
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable || e._bashId === A.bashId) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= 3.1 + (e.radius || 0.9)) {
          e._bashId = A.bashId; e.markT = Math.max(e.markT || 0, 3.5);
          const sa = Math.sin(p.aim), ca = Math.cos(p.aim);
          g.explode(p.x + sa * 2.2, p.z + ca * 2.2, 2.8, hs.v, 0, { noFx: true });
          fx.ring(p.x + sa * 1.8, p.z + ca * 1.8, 0.4, 2.8, 0.22, hue(0xffe08a, 0xff8a3a), 1.9, 1.3);
          fcue(p, 'browbash', e.x, e.z);
        }
      }
    }
    if (hs.k === 'domeward') {
      A.domeCd -= dt;
      if (A.domeCd <= 0) {
        for (const q of g.proj.list) {
          if (q.team !== 1 || q.dead) continue;
          const dx = q.x - p.x, dz = q.z - p.z;
          if (dx * dx + dz * dz <= 17.64) {
            q.dead = true; q.life = -1; A.domeCd = hs.v;
            fx.beam(p.x, 2.1, p.z, q.x, q.y || 1.5, q.z, hue(0xfff0a0, 0x6ff2ff), 0.14, 0.2, 2);
            fx.sparks(q.x, q.y || 1.5, q.z, 4, 0xffffff, 6);
            fcue(p, 'domeward', q.x, q.z); g.audio.play('optic', { pitch: 1.55, vol: 0.32 });
            break;
          }
        }
      }
    }
  }
  if (!op || !ctl) { if (A.arm !== 'autotrack') p.fxAim = null; return; }
  const ax = p.aimPoint.x, az = p.aimPoint.z;
  const radarK = clamp((p.stats.radar || 46) / 46, 0.72, 1.65), lockK = clamp(p.stats.lock || 1, 0.75, 2.4);
  const tick = (A.tick -= dt) <= 0; if (tick) A.tick = 0.12;
  if (tick && hs && hs.k === 'paintbeam') {
    const pe = nearCursor(g, ax, az, 4.2 * radarK);
    if (pe && pe === A.paintE) {
      A.paintT += 0.12 * lockK;
      if (A.paintT >= 0.6) {
        pe._paintT = now + 0.5;
        fx.beam(p.x, 2.0, p.z, pe.x, 1.4, pe.z, hue(0xffb43a, 0xff4a5a), 0.08, 0.16, 1.8);
        fcue(p, 'paintbeam', pe.x, pe.z);
      }
    } else { A.paintE = pe; A.paintT = 0; }
  }
  if (op === 'lead') {
    if (tick) {
      const e = nearCursor(g, ax, az, FX.lead.near * radarK); A.leadE = e;
      if (e) { const vx = e._lx === undefined ? 0 : (e.x - e._lx) / Math.max(0.05, now - e._lt), vz = e._lx === undefined ? 0 : (e.z - e._lz) / Math.max(0.05, now - e._lt); e._lx = e.x; e._lz = e.z; e._lt = now;
        const w = RANGED(p.guns[0].def) ? p.guns[0].def : p.guns[1].def, sp = (w && w.speed) || 0, moving = vx * vx + vz * vz > 2.2;
        const dist = Math.hypot(e.x - p.x, e.z - p.z), lobT = w && w.wk === 'lob' ? (0.28 + Math.min(dist, w.range || 24) * 0.022) * ((w.lob && w.lob.tk) || 1) : 0;
        if ((sp > 0 || lobT > 0) && moving) { const t = Math.min(1.2, sp > 0 ? dist / sp : lobT); A.aim = A.aim || { x: 0, z: 0 }; A.aim.x = e.x + vx * t; A.aim.z = e.z + vz * t; A.leadOn = true; fx.ring(A.aim.x, A.aim.z, 0.55, 0.45, 0.16, hue(0xff8a3a, 0xfff0a0), 1.8, 1.4); edge(p, 'lead', true); }
        else A.leadOn = false; } else { A.leadOn = false; edge(p, 'lead', false); }
    }
    if (A.leadOn && A.leadE && A.leadE.alive) { A.lead = true; p.fxAim = A.aim; } else if (A.arm !== 'autotrack') p.fxAim = null;
  } else if (op === 'multi') {
    if (tick && (A.multiT = (A.multiT || 0) - 0.12 * (0.7 + 0.3 * lockK)) <= 0) { A.multiT = 0.3; const L = A.locks, maxN = FX.multi.n + (lockK >= 1.55 ? 1 : 0), mr = FX.multi.r * radarK; L.length = 0;
      for (const e of g.enemyTargets) { if (!e.alive || e.untargetable) continue; const d = Math.hypot(e.x - ax, e.z - az); if (d > mr) continue; e._md = d; let i = L.length; if (i < maxN) L.push(e); else if (d < L[i - 1]._md) L[i - 1] = e; else continue; for (i = L.length - 1; i > 0 && L[i]._md < L[i - 1]._md; i--) { const q = L[i]; L[i] = L[i - 1]; L[i - 1] = q; } }
      for (const e of L) fx.ring(e.x, e.z, (e.radius || 1) + 0.7, (e.radius || 1) + 0.45, 0.32, hue(0x1e8fd8, 0x6ff2ff), 1.6, 0.25);
      edge(p, 'multi', L.length > 1); }
  } else if (op === 'weak') {
    A.weakT -= dt * (0.65 + 0.35 * lockK);
    if (A.weakLeft > 0) { A.weakLeft -= dt; const e = A.weakE; if (!e || !e.alive) A.weakLeft = 0; else if (tick) { e.shredT = Math.max(e.shredT || 0, 0.3); if ((A.weakRing = (A.weakRing || 0) - 0.12) <= 0) { A.weakRing = 0.36; fx.ring(e.x, e.z, 1.5, 0.35, 0.34, 0xffd84a, 2.2, 1.7); } } }
    else if (A.weakT <= 0 && tick) { const e = nearCursor(g, ax, az, FX.weak.near * radarK); if (e && e.def) { A.weakE = e; A.weakLeft = FX.weak.dur; A.weakT = FX.weak.every; fcue(p, 'weak', e.x, e.z); g.audio.play('optic', { pitch: 1.25, vol: 0.28 }); if (hs && hs.k === 'frostgaze' && now - (e._fgAt ?? -9) > 3) { e._fgAt = now; inflict(g, e, 'chill', hs.v); fcue(p, 'frostgaze', e.x, e.z); } } }
  } else if (op === 'threat') {
    if ((A.thrT = (A.thrT || 0) - dt) <= 0) { A.thrT = 1.0; let any = false; const sa = Math.sin(p.aim), ca = Math.cos(p.aim), tr = FX.threat.r * radarK;
      for (const e of g.enemyTargets) { if (!e.alive || e.untargetable || !e.def) continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > tr || (dx * sa + dz * ca) / d > -0.17) continue; any = true; fx.ring(e.x, e.z, (e.radius || 1) + 1.1, (e.radius || 1) + 0.3, 0.5, hue(0xff6a4a, 0xff3b2a), 1.8, 0.3); }
      if (any) { fcue(p, 'threat', p.x - sa * 1.4, p.z - ca * 1.4); } }
  } else if (op === 'squad') {
    if ((A.sqT = (A.sqT || 0) - dt) <= 0) { A.sqT = 0.5; const e = priority(p, g, radarK);
      if (e !== A.prio) { A.prio = e; if (e) { fcue(p, 'squad', e.x, e.z); g.audio.play('optic', { pitch: 1.05, vol: 0.26 }); } }
      if (e) { e.markT = Math.max(e.markT || 0, 0.7); fx.ring(e.x, e.z, (e.radius || 1) + 0.9, (e.radius || 1) + 0.9, 0.5, 0xffd84a, 2, 0.2); fx.ring(e.x, e.z, (e.radius || 1) + 1.3, (e.radius || 1) + 0.5, 0.5, 0xffffff, 1.4, 0.2); if (hs && hs.k === 'frostgaze' && now - (e._fgAt ?? -9) > 3) { e._fgAt = now; inflict(g, e, 'chill', hs.v); fcue(p, 'frostgaze', e.x, e.z); } } }
  } else if (op === 'ping') {
    A.pingT -= dt;
    if (A.pingT <= 0) { A.pingT = FX.ping.every; A.ping = FX.ping.dur; A.pingR = Math.min(FX.ping.max, p.stats.radar || 40); A.pingN = 0; fcue(p, 'ping'); fx.ring(p.x, p.z, 1, A.pingR, 0.7, hue(0x1e8fd8, 0x6ff2ff), 1.4, 0.3); g.audio.play('optic', { pitch: 1.4, vol: 0.3 }); }
    if (A.ping > 0) { A.ping -= dt; if ((A.pingN -= dt) <= 0) { A.pingN = 0.8;
      for (const e of g.enemies) { if (!e.alive) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d > A.pingR) continue; const hid = e.cloaked || (e.post && e.post.asleep) || e.dormant, r = (e.radius || 1) + 0.5;
        fx.ring(e.x, e.z, r, r, 0.8, hid ? 0xffffff : hue(0x1e8fd8, 0x6ff2ff), hid ? 2.2 : 1.2, 0.25);
        if (e.aim !== undefined && e.def && !e.static) fx.beam(e.x, 0.4, e.z, e.x + Math.sin(e.aim) * (r + 1.2), 0.4, e.z + Math.cos(e.aim) * (r + 1.2), hue(0x1e8fd8, 0x6ff2ff), 0.14, 0.8, 1.4); } } }
  } else if (op === 'focus') {
    if (tick) { const e = nearCursor(g, ax, az, FX.focus.near * radarK);
      if (e && e === A.focE) { A.focT += 0.12 * lockK; if (A.focT >= FX.focus.t) { if (!A.focHeld) { A.focHeld = true; fcue(p, 'focus', e.x, e.z); g.audio.play('optic', { pitch: 1.32, vol: 0.28 }); } if ((A.focRing = (A.focRing || 0) - 0.12) <= 0) { A.focRing = 0.36; fx.ring(e.x, e.z, (e.radius || 1) + 0.5, (e.radius || 1) + 0.4, 0.38, 0xffffff, 2, 1.6); } } else fx.ring(e.x, e.z, (e.radius || 1) + 2.2 * (1 - A.focT / FX.focus.t) + 0.5, (e.radius || 1) + 0.5, 0.14, 0xffffff, 1.2, 1.6); }
      else { A.focE = e; A.focT = 0; A.focHeld = false; } }
    if (A.focHeld && A.focE && A.focE.alive) { A.focOn = true; p.fxCrit += FX.focus.crit; }
  }
}
// the hostile nearest a point (edge to point), within R
function nearCursor(g, ax, az, R) { let best = null, bd = R; for (const e of g.enemyTargets) { if (!e.alive || e.untargetable) continue; const d = Math.hypot(e.x - ax, e.z - az) - (e.radius || 0.8); if (d < bd) { bd = d; best = e; } } return best; }
function priority(p, g, radarK = 1) {
  const T = g.tactics, sr = FX.squad.r * radarK; let t = null;
  try { t = T && typeof T.priority === 'function' ? T.priority(p) : null; } catch (e) { t = null; }
  if (Array.isArray(t)) t = t[0];
  if (t && t.alive && !t.untargetable && Math.hypot(t.x - p.x, t.z - p.z) < sr) return t;
  let best = null, bs = 1e9;
  for (const e of g.enemyTargets) { if (!e.alive || e.untargetable || !e.def) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d > sr) continue; const s = (ORDER[e.type] ?? 2) * 100 + d; if (s < bs) { bs = s; best = e; } }
  return best;
}
// multi-lock: the next hostile a homing shot should take (null = let the weapon choose)
export function fxLock(p) {
  const L = p.fx.locks; if (p.fx.op !== 'multi' || !L.length) return null;
  for (let i = 0; i < L.length; i++) { const e = L[(p.fx.lockI = (p.fx.lockI + 1) % L.length)]; if (e && e.alive) { fcue(p, 'multi', e.x, e.z); return e; } }
  return null;
}

// ---------------------------------------------------------------- core reactors
function reactor(p, dt, g, ctl) {
  const A = p.fx, rx = A.rx, fx = g.fx, now = g.time || 0, hf = clamp(p.heat / p.heatCap, 0, 1);
  p.fxDmgAll = 1;
  if (!rx) return;
  switch (rx) {
    case 'reserve': if (ctl && p.energy < 4 && now - A.reserveAt > FX.reserve.cd) { A.reserveAt = now; p.energy = Math.min(p.maxEnergy, p.energy + FX.reserve.amt); fcue(p, 'reserve'); fx.ring(p.x, p.z, 0.5, 3, 0.3, 0x8dff6a, 2, 1); g.audio.play('repair', { vol: 0.4, pitch: 1.5 }); say(g, p, 'Spare sandwich!', 'RESERVE CELL'); } break;
    case 'furnace': p.fxDmgAll = 1 + FX.furnace.dmg * hf; edge(p, 'furnace', hf > 0.6); if (hf > 0.6 && Math.random() < dt * 14) fx.glow.spawn(p.x + rand(-0.8, 0.8), rand(0.5, 2.6), p.z + rand(-0.8, 0.8), 0, rand(1, 2.5), 0, 0.4, 0.12, 0.02, 0xffffff, 0xff5a1a, 0, 0, 0, 2); break;
    case 'burst': if (p.overheated) p.heat = Math.max(0, p.heat - p.stats.cooling * 1.8 * FX.burst.cool * dt); break;
    case 'deep': edge(p, 'deep', p.energy < p.maxEnergy * 0.5); break;
    case 'overflow': { const on = ctl && p.energy > p.maxEnergy * FX.overflow.min; if (on) { p.fxDmgAll = 1 + FX.overflow.dmg; if (A.sinceShot < 0.25) { p.energy -= FX.overflow.drain * dt; p.regenDelay = Math.max(p.regenDelay, 0.15); } } edge(p, 'overflow', on && A.sinceShot < 0.25); break; }
    case 'coldsnap': { const idle = A.sinceShot > FX.coldsnap.idle; if (idle) p.heat = Math.max(0, p.heat - p.stats.cooling * FX.coldsnap.fast * dt); else if (A.sinceShot < 0.3 && !p.overheated && p.ventT <= 0) p.heat = Math.min(p.heatCap * 0.999, p.heat + p.stats.cooling * FX.coldsnap.slow * dt); edge(p, 'coldsnap', idle && hf > 0.12); if (idle && hf > 0.12 && Math.random() < dt * 16) fx.glow.spawn(p.x + rand(-0.8, 0.8), rand(0.5, 2.6), p.z + rand(-0.8, 0.8), 0, rand(0.4, 1.2), 0, 0.5, 0.12, 0.02, 0xffffff, 0xbfefff, 0, 0, 0, 1.8); break; }
    case 'shield': if (p.energy >= p.maxEnergy * FX.shield.min && (A.shRing = (A.shRing || 0) - dt) <= 0) { A.shRing = 1.1; fx.ring(p.x, p.z, 1.7, 1.75, 1.1, 0x6ff2ff, 0.7, 1.2); } break;
  }
}
// the core's part in an overheat (player.addHeat) and in a manual vent
export function fxOverheat(p) {
  if (p.fx.rx !== 'burst') return;
  const g = p.game, C = FX.burst;
  g.explode(p.x, p.z, C.r, C.dmg + C.k * p.heatCap, 0, { big: true, color: 0xff9a3c });
  for (const e of g.enemyTargets) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1; if (e.alive && e.knock && d < C.r + (e.radius || 1)) e.knock((dx / d) * 10, (dz / d) * 10); }
  g.fx.ring(p.x, p.z, 0.8, C.r, 0.35, 0xff9a3c, 2.4, 0.8); fcue(p, 'burst');
}
export function fxVent(p) {
  const hs = p.fx && p.fx.hs;
  if (hs && hs.k === 'coolhead') { p.fx.coolSpreadT = 3; fcue(p, 'coolhead'); }
  if (hs && hs.k === 'steamhowl' && p.heat >= 10) {
    const g = p.game, sa = Math.sin(p.aim), ca = Math.cos(p.aim);
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable) continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d <= 6.2 && (dx * sa + dz * ca) / d > 0.35) {
        g.damage(e, 55, { x: e.x, z: e.z, y: 1.5, kind: 'sonar' });
        if (!e.static) control(e, 'stun', 0.8);
      }
    }
    g.fx.ring(p.x + sa * 2.4, p.z + ca * 2.4, 0.5, 3.2, 0.28, hue(0xffe08a, 0xff6a3a), 2.1, 1.5);
    fcue(p, 'steamhowl', p.x + sa * 2, p.z + ca * 2);
  }
  if (p.fx.arm === 'biovent' && (p.game.time || 0) - p.fx.bioAt > FX.biovent.cd) {
    p.fx.bioAt = p.game.time || 0;
    if (p.wardMax > 0) p.ward = Math.min(p.wardMax, (p.ward || 0) + FX.biovent.ward);
    else p.barrier = Math.min(80, (p.barrier || 0) + FX.biovent.ward);
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * FX.biovent.mend);
    p.cue('biovent'); p.game.fx.ring(p.x, p.z, 0.5, 2.8, 0.3, hue(0xff9ec4, 0x8dff6a), 1.8, 0.9);
  }
  if (p.fx.rx !== 'ventscald' || p.heat < 12) return;
  const g = p.game, C = FX.ventscald, dmg = p.heat * C.k;
  g.explode(p.x, p.z, C.r, dmg, 0, { noFx: true });
  for (const e of g.enemyTargets) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1; if (e.alive && e.knock && d < C.r + (e.radius || 1)) e.knock((dx / d) * 9, (dz / d) * 9); }
  g.fx.ring(p.x, p.z, 0.8, C.r, 0.4, 0xffffff, 2.2, 0.9); g.fx.ring(p.x, p.z, 0.4, C.r * 0.7, 0.5, hue(0xfff0e0, 0xd0d0d4), 1.4, 1.6);
  for (let i = 0; i < 16; i++) { const a = rand(6.28); g.fx.lit.spawn(p.x + Math.cos(a), 1.2, p.z + Math.sin(a), Math.cos(a) * rand(4, 8), rand(1, 3), Math.sin(a) * rand(4, 8), rand(0.5, 1), 0.3, 0.8, 0xf4f4f4, 0xd0d0d4, -0.4, 2); }
  fcue(p, 'ventscald');
}

// ---------------------------------------------------------------- damage in
// After the facing is known and before anything else is taken off. Returns what is left (0 = nothing gets through).
export function fxDamage(p, d, info, front) {
  const A = p.fx, g = p.game, now = g.time || 0;
  if (!A || d <= 0) return d;
  // Boss attacks (game/bosskit.js seam): one declared parryable arrives with info.parry; any other kit attack (info.atk set, no
  // info.parry) is a skill check meant to be dodged and is never parried here, only mitigated like ordinary damage.
  if (A.parryT > 0 && front && !(info.atk !== undefined && !info.parry)) { // a fresh trigger pull, timed to the hit: turned aside and sent back
    A.parryT = 0; A.parryCd = FX.parry.cd;
    const ang = Math.atan2(-info.dx, -info.dz);
    if (info.parry) { info.parried = true; info.reflect = Math.min(140, d * FX.parry.back) * p.dmgMul(); } // the kit staggers the boss and deals the return itself
    else {
      if (info.from && info.from.team === 1 && !info.from.isBoss && info.from.alive) { info.from._mvBreak = true; control(info.from, 'open', 1.1); }
      const retTg = info.from && info.from.alive ? info.from : null;
      g.proj.spawn({ team: 0, kind: 'bullet', x: p.x + Math.sin(ang) * 1.4, y: 1.6, z: p.z + Math.cos(ang) * 1.4, ang, speed: 46, life: 0.9, dmg: Math.min(140, d * FX.parry.back) * p.dmgMul(), color: 0xffffff, wid: 0.22, len: 0.9, crit: true, ap: !!info.parryable, target: info.parryable ? retTg : null, turn: info.parryable && retTg ? 3.2 : 0, epReflected: !!info.parryable });
    }
    p.cue('parry', p.x + Math.sin(p.aim) * 1.2, p.z + Math.cos(p.aim) * 1.2); g.fx.ring(p.x + Math.sin(p.aim) * 1.2, p.z + Math.cos(p.aim) * 1.2, 0.4, 2.2, 0.2, 0xffffff, 2.4, 1.5); g.fx.sparks(p.x + Math.sin(p.aim) * 1.2, 1.6, p.z + Math.cos(p.aim) * 1.2, 8, 0xffffff, 8);
    g.audio.play('shield', { vol: 0.6, pitch: 1.8 }); g.hitstop(0.04); say(g, p, 'Sent back!', 'PARRY');
    if (g.fx.feedback) g.fx.feedback('dodge', p, info, g);
    return 0;
  }
  if (meleeParry(p, d, info, front)) return 0;
  if (p.guardUp && front) { d *= 1 - (p.armK('frontguard') || 0); p.cue('frontguard', p.x + Math.sin(p.aim) * 1.2, p.z + Math.cos(p.aim) * 1.2); g.fx.sparks(p.x + Math.sin(p.aim) * 1.2, 1.6, p.z + Math.cos(p.aim) * 1.2, 3, 0xffe08a, 6); }
  if (A.rooted && front) d *= 1 - FX.anchor.front;
  if (A.hs && A.hs.k === 'glare' && front && info.dx !== undefined && info.kind !== 'melee') { d *= 1 - A.hs.v; fcue(p, 'glare', p.x + Math.sin(p.aim) * 1.1, p.z + Math.cos(p.aim) * 1.1); }
  if (A.op === 'threat' && info.dx !== undefined && !front && now - A.threatAt > FX.threat.cd && (info.dx * Math.sin(p.aim) + info.dz * Math.cos(p.aim)) > 0.3) { A.threatAt = now; d *= 1 - FX.threat.soft; fcue(p, 'threat', p.x - Math.sin(p.aim) * 1.3, p.z - Math.cos(p.aim) * 1.3); g.fx.ring(p.x - Math.sin(p.aim) * 1.3, p.z - Math.cos(p.aim) * 1.3, 1.6, 0.5, 0.25, hue(0xff6a4a, 0xff3b2a), 2, 1.5); }
  if (A.wp === 'heavy' && info.kind === 'blast') d *= FX.jugger.blast;
  if (A.rx === 'heatplate') { const hf = clamp(p.heat / p.heatCap, 0, 1); if (p.overheated) d *= FX.heatplate.over; else if (hf > 0.05) { d *= 1 - FX.heatplate.cut * hf; if (hf > 0.45) fcue(p, 'heatplate'); } }
  if (A.rx === 'shield' && !(p.shellT > 0 || p.invulnT > 0) && p.energy >= p.maxEnergy * FX.shield.min) {
    const C = FX.shield, take = Math.min(d * C.share, (p.energy - p.maxEnergy * 0.15) * C.per);
    if (take > 0) { p.energy -= take / C.per; p.regenDelay = Math.max(p.regenDelay, 1); d -= take; fcue(p, 'shield'); g.fx.ring(p.x, p.z, 1.9, 1.5, 0.2, 0x6ff2ff, 2, 1.4); g.fx.sparks(info.x ?? p.x, 1.8, info.z ?? p.z, 3, 0x6ff2ff, 6); }
  }
  return d;
}

// ---------------------------------------------------------------- hits and kills
export function fxHit(p, t, crit, melee) {
  const A = p.fx, hs = A && A.hs, g = p.game, now = g.time || 0; if (!A) return;
  if (A.op === 'tag' && crit && t.def && now - (t._tagAt ?? -99) > FX.tag.cd) { t._tagAt = now; t.markT = Math.max(t.markT || 0, FX.tag.dur); fcue(p, 'tag', t.x, t.z); g.fx.ring(t.x, t.z, 2, 0.5, 0.3, hue(0xff9ad0, 0xff5ad0), 2.2, 2.2); }
  if (hs && hs.k === 'frostgaze' && crit && t.team === 1 && now - (t._fgAt ?? -9) > 3) { t._fgAt = now; inflict(g, t, 'chill', hs.v); fcue(p, 'frostgaze', t.x, t.z); }
  if (hs && hs.k === 'splittrack' && t.team === 1) {
    if (A.lastHitE && A.lastHitE !== t && now - A.lastHitAt <= 2.0) { A.splitT = 2.2; fcue(p, 'splittrack', t.x, t.z); }
    A.lastHitE = t; A.lastHitAt = now;
  }
  if (hs && hs.k === 'statusfocus' && (t.burnT > 0 || t.slowT > 0 || t.markT > 0 || !!(t._st && (t._st.chillT > now || t._st.frozenT > now || t._st.shockT > now || t._st.stickyT > now)))) p.fxCrit = Math.max(p.fxCrit || 0, 0.08);
  if (A.arm === 'yank' && now - A.yankAt > FX.yank.cd && t.knock && t.def && !t.isBoss && !t.static) {
    const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || 1;
    if (d > FX.yank.min) { A.yankAt = now; t.knock((dx / d) * FX.yank.pull, (dz / d) * FX.yank.pull); control(t, 'slow', FX.yank.slow); p.cue('yank', t.x, t.z); g.fx.beam(p.x, 1.6, p.z, t.x, 1.5, t.z, hue(0xff8ab0, 0xc8f08a), 0.16, 0.25, 2); g.audio.play('dash', { vol: 0.4, pitch: 0.7 }); }
  }
  if (A.arm === 'combo' && melee && now - A.finish < 0.2 && t.knock && !t.isBoss) t.knock(Math.sin(p.aim) * 11, Math.cos(p.aim) * 11);
  if (A.arm === 'crossfeed' && p.guns[0].def.wk !== p.guns[1].def.wk) {
    const i = melee ? (p.guns[0].def.wk === 'blade' ? 0 : 1) : (A.held && A.held[0] !== A.held[1] ? (A.held[0] ? 0 : 1) : (A.fired[0] <= A.fired[1] ? 0 : 1));
    if (A.cross[1 - i] <= 0.4) p.cue('crossfeed', t.x, t.z);
    A.cross[1 - i] = FX.crossfeed.dur;
  }
  if (A.arm === 'aegisaim' && now - A.aegisAt > FX.aegisaim.cd && t.team === 1) { A.aegisAt = now; inflict(g, t, 'chill', FX.aegisaim.chill); p.cue('aegisaim', t.x, t.z); }
}
export function fxKill(p, e) {
  const A = p.fx; if (!A) return;
  if (A.rx === 'kinetic' && p.alive) { p.energy = Math.min(p.maxEnergy, p.energy + FX.kinetic.kill); fcue(p, 'kinetic'); }
  if (A.arm === 'infuse' && e) {
    const g = p.game, st = statusOf(g, e), pick = st.find((x) => x !== 'frozen') || (st.length ? 'chill' : null);
    if (pick) {
      let best = null, bd = FX.infuse.r;
      for (const o of g.enemyTargets) { if (o === e || !o.alive || o.untargetable) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < bd) { bd = d; best = o; } }
      if (best) { inflict(g, best, pick, pick === 'chill' ? 0.4 : 0); p.cue('infuse', best.x, best.z); g.fx.beam(e.x, 1.5, e.z, best.x, 1.5, best.z, hue(0x8fd05a, 0xc8ff6a), 0.12, 0.24, 2); }
    }
  }
}

// ---------------------------------------------------------------- active-defence packs
// 'cover' and 'mirror' back units. True when the pack was one of these (used or not).
export function fxBack(p, b) {
  const A = p.fx, g = p.game;
  if (b.bk === 'cover') {
    const C = FX.cover, slot = p.backI || 0, c = (A.covers && A.covers[slot]) || A.cover; if (!c) return true;
    p.backCd = b.cd * (p.stats.backCdMul || 1); p.mech.backAct(slot);
    c.nx = Math.sin(p.aim); c.nz = Math.cos(p.aim); c.x = p.x + c.nx * C.ahead; c.z = p.z + c.nz * C.ahead;
    c.hp = Math.round((b.amount || C.hp) * (p.stats.backMul || 1)); c.t = b.dur || C.dur; c.on = true;
    c.grp.position.set(c.x, p.gy || 0, c.z); c.grp.rotation.y = p.aim; c.grp.visible = true; c.grp.scale.set(1, 0.05, 1);
    fcue(p, 'cover', c.x, c.z); g.fx.dust(c.x, c.z, 10, 0.6, 3); g.audio.play('land', { vol: 0.6, pitch: 0.9 }); g.banner(['Counter up!', 'BARRICADE DOWN'], 'good', 1);
    return true;
  }
  if (b.bk === 'mirror') {
    p.backCd = b.cd * (p.stats.backCdMul || 1); p.mech.backAct(p.backI);
    A.mirrorT = b.dur || 2.0; A.mirHits = 0; A.mirDmg = b.dmg || 210; fcue(p, 'mirror'); g.audio.play('shield', { pitch: 1.5 });
    return true;
  }
  return false;
}
/** True when player fires forward across one of their deployed Gingerbread Counters (+20% shot dmg & +25% speed). */
export function fxCoverAmp(p) {
  const A = p.fx; if (!A || !A.covers) return false;
  const hw = FX.cover.w * 0.5 + 0.6, sa = Math.sin(p.aim), ca = Math.cos(p.aim);
  for (const c of A.covers) {
    if (!c || !c.on) continue;
    const dx = p.x - c.x, dz = p.z - c.z, along = dx * c.nx + dz * c.nz, side = dx * c.nz - dz * c.nx;
    if (along <= 0.8 && along >= -4.8 && Math.abs(side) <= hw && (sa * c.nx + ca * c.nz) > 0.35) return true;
  }
  return false;
}
function packs(p, dt, g) {
  const A = p.fx, fx = g.fx, hw = FX.cover.w / 2;
  for (const c of A.covers || []) {
    if (!c || !c.on) continue;
    c.t -= dt; const s = c.grp.scale; if (s.y < 1) s.y = Math.min(1, s.y + dt * 6);
    for (const q of g.proj.list) {
      if (q.team !== 1 || q.dead) continue;
      const dx = q.x - c.x, dz = q.z - c.z, along = dx * c.nx + dz * c.nz, side = dx * c.nz - dz * c.nx;
      if (Math.abs(side) > hw || Math.abs(along) > Math.max(0.55, (q.speed || 16) * dt * 0.75) || (q.y || 1.5) > 2.4) continue;
      q.dead = true; q.life = -1; c.hp -= q.dmg || 8; fx.sparks(q.x, q.y || 1.5, q.z, 3, hue(0xe6ac62, 0x9ab8d8), 6); p.fxFired.coverBlock = (p.fxFired.coverBlock || 0) + 1;
    }
    if (c.hp <= 0 || c.t <= 0) { c.on = false; c.grp.visible = false; fx.dust(c.x, c.z, 10, 0.7, 4); fx.ring(c.x, c.z, 0.5, 3, 0.3, 0xffffff, 1.4, 0.6); g.audio.play('break', { vol: 0.4 }); }
  }
  if (A.mirrorT > 0) {
    A.mirrorT -= dt; const C = FX.mirror;
    if ((A.mirRing = (A.mirRing || 0) - dt) <= 0) { A.mirRing = 0.25; fx.ring(p.x + Math.sin(p.aim) * 1.6, p.z + Math.cos(p.aim) * 1.6, 1.8, 2.0, 0.25, hue(0xffffff, 0xdff6ff), 2, 1.6); }
    for (const q of g.proj.list) {
      if (q.team !== 1 || q.dead) continue;
      const dx = q.x - p.x, dz = q.z - p.z; if (dx * dx + dz * dz > C.r * C.r || Math.abs(angDiff(p.aim, Math.atan2(dx, dz))) > C.arc) continue;
      q.dead = true; q.life = -1; A.mirHits = (A.mirHits || 0) + 1;
      const ne = (q.owner && q.owner.alive ? q.owner : null) || g.nearestEnemy(q.x, q.z, 24), ang = ne ? Math.atan2(ne.x - q.x, ne.z - q.z) : (q.ang || 0) + Math.PI;
      g.proj.spawn({ team: 0, kind: 'bullet', x: q.x, y: q.y || 1.5, z: q.z, ang, speed: Math.max(36, (q.speed || 16) * 1.7), life: 1.3, dmg: Math.max(65, (q.dmg || 22) * 3.0) * (p.stats.backMul || 1), target: ne, turn: 5.5, color: 0xffffff, wid: 0.24, len: 0.85, heavy: true, epReflected: !!q.parryable });
      fx.sparks(q.x, q.y || 1.5, q.z, 4, 0xffffff, 7); fcue(p, 'mirror', q.x, q.z); p.fxFired.mirrorBack = (p.fxFired.mirrorBack || 0) + 1;
    }
    if (A.mirrorT <= 0 && A.mirHits > 0) {
      A.mirHits = 0;
      const ang = p.aim, rng = 28 * (p.stats.rangeMul || 1), res = g.hitscan(p.x, p.z, ang, rng, 0, { pierce: true, width: 0.5 });
      const bDmg = (A.mirDmg || 210) * p.dmgMul() * (p.stats.backMul || 1);
      for (const e of res.hits) g.damage(e, bDmg, { x: e.x, z: e.z, y: 1.5, kind: 'rail', ap: true });
      fx.beam(p.x, 1.7, p.z, p.x + Math.sin(ang) * res.dist, 1.5, p.z + Math.cos(ang) * res.dist, hue(0xfffbe8, 0xbfe8f4), 0.35, 0.28, 2);
      g.audio.play('rail', { pitch: 1.35, vol: 0.55 });
    }
  }
}

// ---------------------------------------------------------------- once a frame, before the guns
export function fxUpdate(p, dt, g, ctl, input) {
  const A = p.fx; if (!A) return;
  arms(p, dt, ctl, input);
  optics(p, dt, g, ctl);
  reactor(p, dt, g, ctl);
  if ((A.covers && (A.covers[0] || A.covers[1])) || A.mirrorT > 0) packs(p, dt, g);
  const dash = p.stats.dash;
  p.fxSpeed = (p.guardUp ? FX.guard.speed : 1) * (dash.type === 'skate' && p.dashT <= 0 && p.afterDashT > 0.7 - FX.skate.after ? FX.skate.speed : 1) * (p.tailSpeedT > 0 ? 1.3 : 1);
  if (p.tailSpeedT > 0) p.tailSpeedT -= dt;
}
export function fxDispose(p) {
  for (const c of (p.fx && p.fx.covers) || []) {
    if (!c) continue;
    c.grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    if (c.mat) c.mat.dispose();
    if (p.game.scene) p.game.scene.remove(c.grp);
  }
}
