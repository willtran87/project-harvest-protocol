// @ts-check
// Specialized ranged weapon mechanics, trigger states, beam/rail extensions, and in-flight projectile behaviors.
// Kept modular so player.js, weaponmech.js, and combat.js stay concise while all 7 ranged categories get deep mechanics.
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { clamp, rand, angDiff } from '../core/util.js';
import { control } from './control.js';
import { inflict } from './status.js';
import { wfx, BEAM, RAIL } from './weaponfx.js';
import { wmBeamK, wmBeam, wmBeamIdle } from './weaponmech.js';
import { tele, teleColor } from './telegraph.js';
import { seasonHitFactor, seasonMarkTick, seasonOnKill, seasonVent, fireEncoreBurst, seasonMuzzleFx, seasonImpactFx } from './seasonfx.js';
import { ewProjStep, ewSpoolBeam, ewBatByLine } from './exoticweapons.js';
import { epHitByPlayerLine } from './enemyproj.js';

const _m = new THREE.Vector3();
const war = () => Theme.idx === 1;
const say = (g, x, y, z, cozy, horror, cls = 'crit') => {
  if (g.floatText) g.floatText(x, y, z, Theme.idx ? horror : cozy, Theme.idx ? cls : 'cozy');
};

const PRISM_WAR = [0xff6a8a, 0xffd84a, 0x6ff2ff];
const PRISM_COZY = [0xff8ab8, 0xffe07a, 0x7ae8ff];

/** Hand/trigger update for ranged hold-charge, multi-lock, fan-hammer, and remote nova detonation.
 * @param {any} P @param {any} gun @param {number} dt @param {boolean} held @param {boolean} can @param {boolean} fresh */
export function rmTick(P, gun, dt, held, can, fresh) {
  const d = gun.def, g = P.game, S = P.stats, chgMul = S.chargeMul || 1;
  if (d.fanDash && (P.fanDashT > 0 || P.afterDashT > 0 || P.dashT > 0) && held && can && !(gun._fanSay > g.time)) {
    gun._fanSay = g.time + 2.5;
    say(g, P.x, 3.8 + (P.gy || 0), P.z, 'Double-pull rush!', 'FAN THE HAMMER');
  }
  if (fresh && d.rider && d.rider.novaCore && detonateNova(g, d.id)) {
    g.audio.play('lock', { pitch: 1.45, vol: 0.36 });
    return true;
  }
  if (d.sunCharge) {
    const SC = d.sunCharge;
    if (held && can && gun.cd <= 0) {
      if (!gun._scOn) { gun._scOn = true; gun.sunChg = 0; gun.sunHold = 0; g.audio.play('charge', { dur: SC.t / chgMul, vol: 0.35 }); }
      gun.sunChg = Math.min(SC.t, (gun.sunChg || 0) + dt * chgMul);
      const k = clamp(gun.sunChg / SC.t, 0, 1), m = P.mech.muzzle(gun.side, _m);
      const r = 0.14 + k * 0.36;
      if (Math.random() < dt * (34 + k * 55)) {
        g.fx.glow.spawn(m.x + rand(-0.25, 0.25), m.y + rand(-0.25, 0.25), m.z + rand(-0.25, 0.25), 0, rand(0.1, 0.7), 0, 0.12, r, 0.04, 0xffffff, d.color, 0, 0, 0, 2.2);
      }
      if (k >= 1) {
        if (!gun._scFull) { gun._scFull = true; g.audio.play('lock', { pitch: 1.35, vol: 0.34 }); g.fx.ring(m.x, m.z, 1.1, 0.3, 0.16, d.color, 2, m.y); }
        gun.sunHold = (gun.sunHold || 0) + dt;
        if (gun.sunHold >= 0.36 && gun.aimed()) releaseSun(P, gun, 1);
      }
      return true;
    }
    if (gun._scOn && can && gun.cd <= 0) {
      releaseSun(P, gun, (gun.sunChg || 0) < 0.14 ? 0 : clamp((gun.sunChg || 0) / SC.t, 0, 1));
      return true;
    }
    gun._scOn = false; gun._scFull = false; gun.sunChg = 0; gun.sunHold = 0;
    return false;
  }
  if (d.salvoLock) {
    const SL = d.salvoLock, locks = gun.slLocks || (gun.slLocks = []);
    if (held && can && gun.cd <= 0) {
      if (!gun._slOn) { gun._slOn = true; gun.slT = 0; gun.slHold = 0; locks.length = 0; }
      gun.slT = Math.min(SL.t, (gun.slT || 0) + dt * chgMul * clamp(S.lock || 1, 0.75, 2.4));
      const k = clamp(gun.slT / SL.t, 0, 1), want = SL.min + Math.floor(k * (SL.max - SL.min));
      if (locks.length < want) {
        const near = g.enemiesNear(P.aimPoint.x, P.aimPoint.z, SL.r * (S.rangeMul || 1), SL.max);
        while (locks.length < want) {
          const tg = near.length ? near[locks.length % near.length] : g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, SL.r);
          locks.push(tg || null);
          if (tg) g.fx.ring(tg.x, tg.z, (tg.radius || 1) + 0.85, (tg.radius || 1) + 0.35, 0.28, teleColor('own'), 1.9, 1.5);
          g.audio.play('lock', { pitch: 0.92 + locks.length * 0.11, vol: 0.3 });
        }
      }
      if (k >= 1) {
        gun.slHold = (gun.slHold || 0) + dt;
        if (gun.slHold >= 0.34 && gun.aimed()) releaseSalvo(P, gun);
      }
      return true;
    }
    if (gun._slOn && can && gun.cd <= 0) {
      releaseSalvo(P, gun);
      return true;
    }
    gun._slOn = false; gun.slT = 0; gun.slHold = 0; locks.length = 0;
    return false;
  }
  return false;
}

function releaseSun(P, gun, k) {
  const d = gun.def, SC = d.sunCharge, g = P.game;
  if (!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0))) P.addHeat(d.heat * (0.55 + 0.75 * k) * (gun.fxH || 1));
  const d0 = gun.fxD || 1;
  gun.fxD = d0 * (1 + (SC.mul - 1) * k);
  gun._sunK = k;
  gun.fireOne();
  gun.fxD = d0;
  gun._sunK = 0;
  seasonVent(P, d);
  if (k >= 0.88 && !(gun._scSay > g.time)) {
    gun._scSay = g.time + 3.5;
    say(g, P.x, 3.8 + (P.gy || 0), P.z, 'Sunny custard!', 'SOLAR FLARE');
    g.fx.shake(0.2);
  }
  gun._scOn = false; gun._scFull = false; gun.sunChg = 0; gun.sunHold = 0;
  gun.cd = (k < 0.1 ? 0.58 : 1) / gun.rate();
}

function releaseSalvo(P, gun) {
  const d = gun.def, SL = d.salvoLock, g = P.game, locks = gun.slLocks || [];
  const quick = (gun.slT || 0) < 0.12;
  const n = quick ? SL.min : Math.max(SL.min, locks.length || SL.min);
  if (!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0))) P.addHeat(d.heat * (0.5 + 0.14 * n) * (gun.fxH || 1));
  gun._salvoN = n;
  gun.fireOne();
  gun._salvoN = 0;
  seasonVent(P, d);
  if (n >= SL.max && !(gun._slSay > g.time)) {
    gun._slSay = g.time + 3.2;
    say(g, P.x, 3.8 + (P.gy || 0), P.z, 'Full box!', 'FULL SALVO');
  }
  gun._slOn = false; gun.slT = 0; gun.slHold = 0; locks.length = 0;
  gun.cd = (quick ? 0.56 : 1) / gun.rate();
}

/** HUD meter readiness for sunCharge / salvoLock. @param {any} gun @returns {number | null} */
export function rmReady(gun) {
  const d = gun.def;
  if (d.sunCharge && gun._scOn) return clamp((gun.sunChg || 0) / d.sunCharge.t, 0, 1);
  if (d.salvoLock && gun._slOn) return clamp((gun.slT || 0) / d.salvoLock.t, 0, 1);
  return null;
}

/** Continuous laser update with full weapon-mod, extension, refraction, sweep-sear, brittle, and overfill support.
 * @param {any} P @param {any} gun @param {number} dt @param {boolean} held @param {boolean} can */
export function rmLaser(P, gun, dt, held, can) {
  const d = gun.def, g = P.game, fx = g.fx, audio = g.audio, S = P.stats, X = S.x || {}, rd = d.rider || {};
  const on = held && can;
  const spritz = !!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0));
  wmBeamIdle(gun, dt);
  if (on) {
    gun._lsHeldT = (gun._lsHeldT || 0) + dt;
    if (!spritz) P.addHeat(d.heat * dt * (gun.fxH || 1));
    P.afterShot = 0.35;
    const m = P.clearMuzzle(P.mech.muzzle(gun.side, _m));
    let ang = P.fireAngle(m);
    if (X.homing) {
      const ht = g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 3.2);
      if (ht) ang += clamp(angDiff(ang, Math.atan2(ht.x - m.x, ht.z - m.z)), -0.09, 0.09);
    }
    const rng = d.range * S.rangeMul * (S.beamMul || 1) * (gun.fxRng || 1);
    const pierce = !!(rd.pierce || X.pierce);
    const wMul = (d.wideBeam || 1) * (d.ramp ? 1 + (gun.ramp || 0) * 0.65 : 1);
    const res = g.hitscan(m.x, m.z, ang, rng, 0, { pierce, width: 0.3 * wMul });
    const ex = m.x + Math.sin(ang) * res.dist, ez = m.z + Math.cos(ang) * res.dist;
    const sx0 = Math.sin(ang), sz0 = Math.cos(ang), tNow = g.time || 0;
    const BL = !g.horror && BEAM[d.id];
    if (!gun.beam) gun.beam = fx.holdBeam(BL ? BL.c : d.color, BL ? BL.k : 2.6);
    const bw = (BL ? BL.w * (1 + Math.sin(tNow * 23 + gun.side) * BL.wob) : 0.13 + Math.random() * 0.06) * wMul;
    // Distinct per-weapon continuous beam geometry & flow
    if (d.id === 'w_tesla') {
      gun.beam.mesh.visible = false;
      const tc = g.horror ? 0x9dff5a : 0x52c428, segN = 5, px = -sz0, pz = sx0;
      for (let b = 0; b < 2; b++) {
        let ax = m.x, ay = m.y, az = m.z;
        for (let s = 1; s <= segN; s++) {
          const u = s / segN, jit = s < segN ? (Math.sin(tNow * 44 + s * 3.7 + b * 2.1) * 0.48 + rand(-0.34, 0.34)) * wMul : 0;
          const bx = m.x + (ex - m.x) * u + px * jit, bz = m.z + (ez - m.z) * u + pz * jit;
          const by = m.y + (s < segN ? rand(-0.24, 0.28) : 0);
          fx.beam(ax, ay, az, bx, by, bz, b === 0 ? tc : 0xffffff, (b === 0 ? 0.095 : 0.042) * wMul, 0.034, g.horror ? 2.9 : 2.0);
          if (b === 0 && s < segN && fx.sp && fx.sp.pix) fx.sp.still('diamond', bx, by, bz, 0.16, 0xffffff, 1, 0.08);
          if (b === 0 && s === 3 && Math.random() < dt * 28) {
            const side = Math.random() < 0.5 ? 1 : -1;
            fx.beam(bx, by, bz, bx + px * side * rand(0.9, 1.9), 0.18, bz + pz * side * rand(0.9, 1.9), tc, 0.05, 0.05, 2.4);
          }
          ax = bx; ay = by; az = bz;
        }
      }
    } else if (d.id === 'w_honey') {
      if (!g.horror) {
        gun.beam.mesh.visible = false;
        const segN = 6, px = -sz0, pz = sx0;
        let ax = m.x, ay = m.y, az = m.z, ax2 = m.x, ay2 = m.y, az2 = m.z;
        for (let s = 1; s <= segN; s++) {
          const u = s / segN, sag = Math.sin(u * Math.PI) * 0.3, ph = u * 9 - tNow * 16 + gun.side;
          const wob = Math.sin(ph) * 0.11, wob2 = -Math.sin(ph) * 0.08;
          const bx = m.x + (ex - m.x) * u + px * wob, bz = m.z + (ez - m.z) * u + pz * wob, by = m.y - sag + Math.cos(ph) * 0.05;
          const bx2 = m.x + (ex - m.x) * u + px * wob2, bz2 = m.z + (ez - m.z) * u + pz * wob2, by2 = m.y - sag - Math.cos(ph) * 0.05;
          fx.beam(ax, ay, az, bx, by, bz, s % 2 ? 0xf5a81c : 0xffcf48, bw * (1.08 - u * 0.2), 0.036, 1.5);
          fx.beam(ax2, ay2, az2, bx2, by2, bz2, 0xfff4b8, bw * 0.42, 0.034, 1.65);
          ax = bx; ay = by; az = bz; ax2 = bx2; ay2 = by2; az2 = bz2;
        }
        const ub = (tNow * 2.8 + gun.side * 0.35) % 1;
        fx.ball(m.x + (ex - m.x) * ub, m.y - Math.sin(ub * Math.PI) * 0.3, m.z + (ez - m.z) * ub, 0.18 * wMul, 0.036, 0xfff2a8, 0xf2a010, 1.45);
      } else {
        gun.beam.set(m.x, m.y, m.z, ex, m.y, ez, bw);
      }
      if (fx.crown && ((gun._hnCr = (gun._hnCr || 0) - dt) <= 0)) {
        gun._hnCr = 0.14;
        fx.crown(ex, Math.max(0.1, m.y - 0.35), ez, 0.58 * wMul, 0.48, 0.18, 0xffffff, g.horror ? d.color : 0xf5a81c, g.horror ? 2.3 : 1.55);
      }
    } else if (d.id === 'w_snow') {
      gun.beam.set(m.x, m.y, m.z, ex, m.y, ez, bw * 0.55);
      if (fx.spr && Math.random() < dt * 65) {
        const u = Math.random(), cone = (0.14 + u * 0.92) * wMul, th = u * 14 - tNow * 18;
        const px = -sz0 * Math.cos(th) * cone, pz = sx0 * Math.cos(th) * cone, py = Math.sin(th) * cone * 0.45;
        fx.spr(Math.random() < 0.45 ? 'flake' : Math.random() < 0.5 ? 'diamond' : 'puff', m.x + (ex - m.x) * u + px, m.y + py, m.z + (ez - m.z) * u + pz, sx0 * rand(6, 12), rand(-0.6, 0.6), sz0 * rand(6, 12), 0.28, 0.17 + u * 0.15, 0.06, 0xffffff, 0xbfefff, 1, 2, { keep: 1, k: g.horror ? 2.2 : 1.55 });
      }
    } else if (d.id === 'w_straw') {
      gun.beam.set(m.x, m.y, m.z, ex, m.y, ez, bw * 0.72);
      if (fx.sp && fx.sp.pix) fx.sp.still('spiral', ex, m.y, ez, 0.34 * wMul, g.horror ? 0x8dff6a : 0xff8ab8, (Math.floor(tNow * 16) & 1) + 1, 0.12);
      if (fx.spr && Math.random() < dt * 55) {
        const u = Math.random(), pearl = !g.horror && Math.random() < 0.38;
        const sc = g.horror ? 0x8dff6a : (pearl ? 0x382438 : 0xff6a9a);
        fx.spr(g.horror ? 'sliver' : (pearl ? 'drop' : 'bubble'), m.x + (ex - m.x) * u, m.y + Math.sin(u * 12 + tNow * 18) * 0.1, m.z + (ez - m.z) * u, (m.x - ex) * 2.8, rand(-0.2, 0.3), (m.z - ez) * 2.8, 0.22, pearl ? 0.18 : 0.16, pearl ? 0.14 : 0.07, pearl ? 0x5c3c58 : 0xffffff, sc, 0, 0.5, { spin: 0, keep: 1, along: g.horror ? 1 : 0, k: g.horror ? 2.4 : (pearl ? 1.05 : 1.55) });
      }
    } else if (d.id === 'w_brule') {
      gun.beam.set(m.x, m.y, m.z, ex, m.y, ez, bw);
      const nl = Math.min(res.dist, 2.1);
      fx.beam(m.x, m.y, m.z, m.x + sx0 * nl, m.y, m.z + sz0 * nl, 0x6fe8ff, bw * 1.22, 0.034, g.horror ? 2.9 : 1.95);
      if (fx.sp && fx.sp.pix) {
        for (const md of [0.45, 0.95, 1.45]) {
          if (md < res.dist) fx.sp.still('diamond', m.x + sx0 * md, m.y, m.z + sz0 * md, (0.24 - md * 0.07) * wMul, 0xdffaff, 1, 0.08);
        }
      }
      if (fx.spr && Math.random() < dt * 45) fx.spr('flame_lick', ex + rand(-0.22, 0.22), m.y, ez + rand(-0.22, 0.22), rand(-2, 2), rand(1.5, 4), rand(-2, 2), 0.24, 0.2, 0.06, 0xffffff, g.horror ? 0xff7a2a : 0xffb838, -1, 1.2, { keep: 1, k: g.horror ? 2.4 : 1.55 });
    } else if (d.id === 'w_prism') {
      const pCols = g.horror ? PRISM_WAR : PRISM_COZY, pc = pCols[(Math.floor(tNow * 14) + gun.side) % pCols.length];
      gun.beam.mesh.material.color.set(pc).multiplyScalar(BL ? BL.k : 2.5);
      gun.beam.set(m.x, m.y, m.z, ex, m.y, ez, bw);
      if (fx.sp && fx.sp.pix) {
        fx.sp.still('diamond', m.x + sx0 * 0.2, m.y, m.z + sz0 * 0.2, 0.26 * wMul, 0xffffff, 1, 0.1);
        fx.sp.still('diamond', ex, m.y, ez, 0.3 * wMul, pc, 2, 0.12);
      }
    } else if (d.exotic === 'spool') {
      ewSpoolBeam(P, gun, d, m, ex, ez, res.hits[0], dt, false);
    } else {
      gun.beam.set(m.x, m.y, m.z, ex, m.y, ez, bw);
    }
    gun.tick += dt;
    const tickInt = 0.1 / (d.beamRate || 1);
    if (gun.tick >= tickInt) {
      gun.tick -= tickInt;
      hitNovaByLine(g, m.x, m.z, ex, ez, d.id);
      ewBatByLine(g, m.x, m.z, ex, ez, d.id);
      epHitByPlayerLine(g, m.x, m.z, ex, ez, 0.35 * wMul, d.dmg * 0.14);
      const now = g.time || 0, sx = Math.sin(ang), sz = Math.cos(ang);
      let encore = false;
      if (d.modEcho) {
        gun._lsEcho = (gun._lsEcho || 0) + tickInt;
        if (gun._lsEcho >= 1.1) { gun._lsEcho -= 1.1; encore = true; }
      }
      const heatK = d.heatScale ? 1 + clamp(P.heat / P.heatCap, 0, 1) * d.heatScale : 1;
      const spritzK = spritz ? 1.28 / 0.92 : 1;
      const hits = pierce ? res.hits : res.hits.slice(0, 1);
      let crit0 = P.rollCrit(d.handCrit || 0);
      for (let i = 0; i < hits.length; i++) {
        const t = hits[i], fall = i === 0 || rd.pierce ? 1 : 0.72;
        if (rd.ap || X.pierce) t.apT = now + 0.15;
        const sf = seasonHitFactor(g, d.modId, t);
        const crit = crit0 || (sf.crit > 0 && Math.random() < sf.crit);
        if (i === 0) crit0 = crit;
        const brit = d.brittle && t._st && t._st.frozenT > now ? 1 + d.brittle : 1;
        const bd = d.dmg * 0.1 * fall * brit * sf.dmg * heatK * spritzK * (encore ? 1.75 : 1) * P.dmgMul() * (gun.fxD || 1) * (crit ? S.critMul : 1) * (i === 0 ? wmBeamK(gun, d, t) : 1);
        g.damage(t, bd, { x: t.x, z: t.z, y: m.y, crit, dx: sx, dz: sz, kind: 'laser' });
        if (d.modKnock && d.modKnock > 1 && t.knock && i === 0) t.knock(sx * 1.4, sz * 1.4);
        if (rd.slow) control(t, 'slow', rd.slow);
        if (rd.status) for (const k in rd.status) inflict(g, t, k, rd.status[k]);
        if (d.modMarkN) seasonMarkTick(g, gun, d.modMarkN, t);
        if (i === 0) wmBeam(P, gun, d, t, bd, m, crit);
        if (d.sweepSear && (t._searAt || -9) <= now) {
          t._searAt = now + d.sweepSear.cd;
          const sd = d.sweepSear.dmg * sf.dmg * P.dmgMul() * (gun.fxD || 1) * (crit ? S.critMul : 1);
          g.damage(t, sd, { x: t.x, z: t.z, y: m.y, crit, dx: sx, dz: sz, kind: 'laser' });
          if (d.sweepSear.burn) inflict(g, t, 'burn', d.sweepSear.burn);
          fx.ring(t.x, t.z, 0.25, 1.5, 0.18, war() ? 0xff9a3a : 0xffe08a, 2, m.y);
          fx.sparks(t.x, m.y, t.z, 5, d.color, 9);
          g.audio.playAt('sizzle', t.x, t.z, { pitch: 1.25, vol: 0.35 });
        }
        if (!t.alive) seasonOnKill(g, d.modId, t);
        seasonImpactFx(g, d.modId, t.x, m.y, t.z);
        P.onHit(t, crit, false);
      }
      const crit = crit0;
      if (encore) fireEncoreBurst(g, ex, m.y, ez, d.dmg * 0.42 * P.dmgMul() * (gun.fxD || 1), crit);
      if (d.modId && Math.random() < 0.45) seasonMuzzleFx(g, d, m.x, m.y, m.z, ang, encore);
      const t0 = res.hits[0];
      if (t0 && d.modBlast) {
        gun._lsBl = (gun._lsBl || 0) + tickInt;
        if (gun._lsBl >= 0.5) {
          gun._lsBl = 0;
          const br = d.modBlast * (S.aoeMul || 1);
          g.explode(t0.x, t0.z, br, d.dmg * 0.36 * P.dmgMul() * (gun.fxD || 1), 0, { y: m.y, color: d.color, crit, silent: true });
          fx.ring(t0.x, t0.z, 0.25, br, 0.18, 0xffffff, 1.9, m.y);
        }
      }
      if (t0 && d.dripZone) {
        if (gun._dripE !== t0) { gun._dripE = t0; gun._dripT = 0; }
        gun._dripT = (gun._dripT || 0) + tickInt;
        if (gun._dripT >= 1.2) {
          gun._dripT = 0;
          g.zones.add({ x: t0.x, z: t0.z, r: 2.2 * (S.aoeMul || 1), t: 4, type: 'slow', style: d.id });
        }
      }
      if (t0 && d.refract) {
        const RF = d.refract, cols = war() ? PRISM_WAR : PRISM_COZY;
        const baseD = d.dmg * 0.1 * RF.k * heatK * spritzK * P.dmgMul() * (gun.fxD || 1) * (crit ? S.critMul : 1);
        const rx0 = t0.x + sx * 0.35, rz0 = t0.z + sz * 0.35;
        fx.ring(rx0, rz0, 0.18, 0.88, 0.12, 0xffffff, 1.9, m.y);
        if (fx.burst) fx.burst(war() ? 'shard' : 'star', rx0, m.y, rz0, 3, cols, { speed: 4, up: 2, life: 0.25, size: 0.16, grav: 2, keep: 1, k: war() ? 2.3 : 1.5 });
        for (let j = 0; j < RF.n; j++) {
          const ra = ang + (j - (RF.n - 1) / 2) * RF.ang, rsx = Math.sin(ra), rsz = Math.cos(ra);
          const rr = g.hitscan(rx0, rz0, ra, RF.r * S.rangeMul, 0, { pierce: true, width: 0.28 });
          const rex = rx0 + rsx * rr.dist, rez = rz0 + rsz * rr.dist;
          fx.beam(rx0, m.y, rz0, rex, m.y, rez, cols[j % cols.length], 0.11, 0.11, war() ? 2.4 : 1.5);
          for (const rt of rr.hits) {
            if (rt === t0) continue;
            if (rd.ap || X.pierce) rt.apT = now + 0.15;
            g.damage(rt, baseD, { x: rt.x, z: rt.z, y: m.y, crit, dx: rsx, dz: rsz, kind: 'laser' });
            if (d.status) for (const k in d.status) inflict(g, rt, k, d.status[k]);
            if (rd.status) for (const k in rd.status) inflict(g, rt, k, rd.status[k]);
            if (rd.slow) control(rt, 'slow', rd.slow);
            if (!rt.alive) seasonOnKill(g, d.modId, rt);
          }
        }
      }
      if (t0 && (X.bounce || d.modRicochet)) {
        const jumps = (X.bounce ? 1 : 0) + (d.modRicochet ? 1 : 0);
        const hitB = [t0];
        let src = t0;
        for (let jb = 0; jb < jumps; jb++) {
          let nb = null, bd2 = 6.5;
          for (const o of g.enemyTargets) {
            if (!o.alive || o.untargetable || hitB.includes(o)) continue;
            const q = Math.hypot(o.x - src.x, o.z - src.z) - (o.radius || 1);
            if (q < bd2) { bd2 = q; nb = o; }
          }
          if (!nb) break;
          hitB.push(nb);
          fx.beam(src.x, m.y, src.z, nb.x, m.y, nb.z, d.color, 0.08, 0.11, war() ? 2.2 : 1.4);
          g.damage(nb, d.dmg * 0.045 * P.dmgMul() * (gun.fxD || 1), { x: nb.x, z: nb.z, y: m.y, crit, kind: 'laser' });
          if (rd.status) for (const k in rd.status) inflict(g, nb, k, rd.status[k]);
          if (!nb.alive) seasonOnKill(g, d.modId, nb);
          src = nb;
        }
      }
      if (X.split) {
        const sr = rng * 0.65, sdmg = d.dmg * 0.035 * P.dmgMul() * (gun.fxD || 1);
        for (const da of [-0.18, 0.18]) {
          const sa = ang + da, sr2 = g.hitscan(m.x, m.z, sa, sr, 0, { pierce, width: 0.22 });
          fx.beam(m.x, m.y, m.z, m.x + Math.sin(sa) * sr2.dist, m.y, m.z + Math.cos(sa) * sr2.dist, BL ? BL.c : d.color, 0.07, 0.11, war() ? 2 : 1.3);
          if (sr2.hits[0]) g.damage(sr2.hits[0], sdmg, { x: sr2.hits[0].x, z: sr2.hits[0].z, y: m.y, crit, kind: 'laser' });
        }
      }
      if (res.ob && res.ob.hp !== undefined) g.damageObstacle(res.ob, d.dmg * 0.1);
      if (d.leech && t0) {
        const rawHeal = d.dmg * 0.1 * d.leech * P.dmgMul();
        const missing = Math.max(0, P.maxHp - P.hp), used = Math.min(missing, rawHeal), over = rawHeal - used;
        P.hp = Math.min(P.maxHp, P.hp + used);
        if (over > 0.05) {
          const cap = Math.max(P.barrierMax || 0, 85);
          if ((P.barrier || 0) < cap) {
            P.barrier = Math.min(cap, Math.max(0, P.barrier || 0) + over * 0.55); P.jellyT = Math.max(P.jellyT || 0, 4);
            fx.ring(P.x, P.z, 0.9, 1.35, 0.14, g.horror ? 0x8dff6a : 0xff9ec4, 1.6, 1.4);
          }
        }
        fx.ring(ex, ez, 0.85, 0.18, 0.14, g.horror ? 0x8dff6a : 0xff8ab0, 1.8, m.y);
        for (let i = 0; i < 2; i++) {
          const k = Math.random();
          fx.glow.spawn(ex + (m.x - ex) * k, m.y + rand(-0.2, 0.2), ez + (m.z - ez) * k, (m.x - ex) * 2.5, rand(-0.5, 0.5), (m.z - ez) * 2.5, 0.3, 0.14, 0.03, 0xffffff, g.horror ? 0x8dff6a : 0xff6a8a, 0, 0, 0, 2);
        }
      }
      fx.sparks(ex, m.y, ez, 3, d.color, 6);
      fx.light(ex, m.y + 0.5, ez, d.color, 4, 0.12);
      wfx(d.id, 'beam', g, m, ex, ez);
    }
    P.mech.kick(gun.side, 0.04);
  } else {
    if ((gun._lsHeldT || 0) >= 0.9) seasonVent(P, d);
    gun._lsHeldT = 0;
    if (gun.beam) {
      gun.beam.release();
      gun.beam = null;
    }
  }
  audio.loop('laser' + gun.name + ':' + d.id, on);
}

/** Instant rail trace with extension forks, end-wall / shield bank ricochets, sonic wake, guard-pop, execute reset, and gauss stakes.
 * @param {any} P @param {any} gun @param {any} d @param {any} m @param {number} ang0 @param {number} dmg @param {boolean} crit */
export function rmRail(P, gun, d, m, ang0, dmg, crit) {
  const g = P.game, fx = g.fx, S = P.stats, R = S.rangeMul, X = S.x || {}, rd = d.rider || {};
  if (d.modTwinRail && !gun._inTwin) {
    gun._inTwin = true;
    const px = -Math.cos(ang0), pz = Math.sin(ang0);
    for (const sgn of [-1, 1]) {
      rmRail(P, gun, d, { x: m.x + px * 0.34 * sgn, y: m.y, z: m.z + pz * 0.34 * sgn }, ang0 + sgn * 0.022, dmg, crit);
    }
    gun._inTwin = false;
    return;
  }
  let ang = ang0;
  if (X.homing) {
    const ht = g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 3.6);
    if (ht) ang += clamp(angDiff(ang, Math.atan2(ht.x - m.x, ht.z - m.z)), -0.075, 0.075);
  }
  const pierce = !d.single || !!(rd.pierce || X.pierce);
  const wMul = d.wideBeam || 1;
  const res = g.hitscan(m.x, m.z, ang, d.range * R, 0, { pierce, width: 0.5 * wMul });
  const sx = Math.sin(ang), sz = Math.cos(ang);
  const ex = m.x + sx * res.dist, ez = m.z + sz * res.dist;
  hitNovaByLine(g, m.x, m.z, ex, ez, d.id);
  epHitByPlayerLine(g, m.x, m.z, ex, ez, 0.5 * wMul, dmg);
  const staked = d.stakeArc ? /** @type {any[]} */ ([]) : null;
  let execKilled = false;
  for (let i = 0; i < res.hits.length; i++) {
    const t = res.hits[i];
    const wasGd = !!(t.gd && t.gd.v > 0);
    const wasLow = !!(rd.execute && t.maxHp && t.hp / t.maxHp < rd.execute);
    if (X.pierce) t.apT = (g.time || 0) + 0.15;
    const amp = d.modLineAmp && wasGd ? 1.22 : 1;
    g.proj.railHit(d, t, dmg * amp, crit, sx, sz, i, m.y);
    if (d.modKnock && d.modKnock > 1 && t.knock) t.knock(sx * 6 * (d.modKnock - 1), sz * 6 * (d.modKnock - 1));
    if (d.modBlast) {
      const br = d.modBlast * (S.aoeMul || 1);
      g.explode(t.x, t.z, br, dmg * 0.35 * (S.splashMul || 1), 0, { y: m.y, color: d.color, crit, silent: true });
      fx.ring(t.x, t.z, 0.25, br, 0.18, 0xffffff, 1.9, m.y);
    }
    if (d.guardPop && wasGd && !(t.gd && t.gd.v > 0)) {
      g.explode(t.x, t.z, d.guardPop.r * (S.aoeMul || 1), dmg * d.guardPop.dmg * (S.splashMul || 1), 0, { y: m.y, color: d.color, crit });
      fx.ring(t.x, t.z, 0.3, d.guardPop.r * 1.2, 0.24, 0xffffff, 2.2, m.y);
    }
    if (d.execReset && wasLow && !t.alive) execKilled = true;
    if (gun.overK >= 0.95 && t.knock) t.knock(sx * 11, sz * 11);
    if (staked) staked.push({ e: t, x: t.x, z: t.z });
  }
  if (gun._encoreShot) fireEncoreBurst(g, ex, m.y, ez, dmg * 0.45, crit);
  if (execKilled && d.execReset) {
    gun._cdMul = 1 - d.execReset;
    g.audio.play('reloadOk', { pitch: 1.25, vol: 0.45 });
    say(g, P.x, 3.8 + (P.gy || 0), P.z, 'Another slice!', 'COUP RESET');
  }
  if (d.lineCool && res.hits.length >= 2 && P.heat > 0) {
    P.heat = Math.max(0, P.heat - d.heat * d.lineCool);
    g.audio.play('vent', { pitch: 1.5, vol: 0.35 });
    if (!(gun._lcCue > g.time)) { gun._lcCue = g.time + 2; say(g, P.x, 3.7 + (P.gy || 0), P.z, 'Crisp fizz!', 'LINE VENT'); }
  }
  if (d.pull && res.hits[0]) g.proj.reel(res.hits[0], sx, sz, d.pull, d.color);
  if (res.ob && res.ob.hp !== undefined && (!res.ob.vehicle || !res.hits.includes(res.ob.vehicle))) g.damageObstacle(res.ob, dmg);
  drawRailTrace(g, d, m.x, m.z, ex, ez, m.y, ang, res.dist, wMul, gun.overK >= 0.95);

  // Bank ricochets (w_pinball, m_ricochet, and/or x_bounce)
  const banks = (d.ricochet ? d.ricochet.n : 0) + (X.bounce ? 1 : 0) + (d.modRicochet ? 1 : 0);
  if (banks > 0) {
    const used = new Set(res.hits);
    let bx = ex, bz = ez, bang = ang, curD = dmg, hitSurface = !!(res.ob || res.dist < d.range * R - 0.15 || (res.hits[0] && (res.hits[0].arm === 'shield' || res.hits[0].arm === 'plate')));
    if (res.ob) {
      if (Math.abs(bx - res.ob.x) / (res.ob.hx || 1) > Math.abs(bz - res.ob.z) / (res.ob.hz || 1)) bang = Math.atan2(-Math.sin(bang), Math.cos(bang));
      else bang = Math.atan2(Math.sin(bang), -Math.cos(bang));
    } else bang += Math.PI;
    const searchR = (d.ricochet ? d.ricochet.r : 11) * R, stepMul = d.ricochet ? 1 + d.ricochet.mul : 0.55;
    for (let b = 0; b < banks && hitSurface; b++) {
      curD *= stepMul;
      bx += Math.sin(bang) * 0.22; bz += Math.cos(bang) * 0.22;
      let best = null, bd = searchR;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable || used.has(e)) continue;
        const q = Math.hypot(e.x - bx, e.z - bz);
        if (q < bd && g.world.rayHit(bx, bz, (e.x - bx) / (q || 1), (e.z - bz) / (q || 1), q) >= q - (e.radius || 1) - 0.35) { bd = q; best = e; }
      }
      if (!best && d.ricochet && res.hits[0] && b === 0 && used.size === 1) {
        // If only one shielded target was hit, allow banking off a wall into a fresh target; otherwise reflect cleanly along bang
      }
      if (best) bang = Math.atan2(best.x - bx, best.z - bz);
      else if (!d.ricochet) break;
      const uArr = [...used];
      for (const u of uArr) { u._un0 = u.untargetable; u.untargetable = true; }
      const br = g.hitscan(bx, bz, bang, searchR, 0, { pierce: !d.single, width: 0.48 });
      for (const u of uArr) u.untargetable = u._un0;
      const bsx = Math.sin(bang), bsz = Math.cos(bang), bex = bx + bsx * br.dist, bez = bz + bsz * br.dist;
      fx.ring(bx, bz, 0.15, 1.15, 0.18, war() ? d.color : 0xffffff, 2, m.y);
      g.audio.playAt('ricochet', bx, bz, { pitch: 1 + b * 0.18, vol: 0.65 });
      drawRailTrace(g, d, bx, bz, bex, bez, m.y, bang, br.dist, wMul * 0.85, false);
      for (let k = 0; k < br.hits.length; k++) {
        const ht = br.hits[k];
        if (used.has(ht) && b === 0 && ht === res.hits[0]) continue;
        used.add(ht);
        g.proj.railHit(d, ht, curD, crit, bsx, bsz, k, m.y);
      }
      if (b === 0 && br.hits.length && d.ricochet && !(gun._pbSay > g.time)) {
        gun._pbSay = g.time + 3;
        say(g, bex, 3.2, bez, 'Banked it!', 'BANK SHOT');
      }
      bx = bex; bz = bez;
      hitSurface = !!(br.ob || br.hits.length);
      if (br.ob) {
        if (Math.abs(bx - br.ob.x) / (br.ob.hx || 1) > Math.abs(bz - br.ob.z) / (br.ob.hz || 1)) bang = Math.atan2(-bsx, bsz);
        else bang = Math.atan2(bsx, -bsz);
      }
    }
  }

  // Delayed conductive stake arc (w_gauss): impaled rods visibly protrude and crackle until detonation
  if (staked && staked.length > 0 && fx.later) {
    if (staked.length === 1) staked.push({ e: null, x: ex, z: ez });
    const SA = d.stakeArc, arcD = dmg * SA.k * (1 + Math.min(3, staked.length - 1) * 0.2), rodCol = war() ? d.color : 0xc87838;
    for (const s of staked) {
      fx.ring(s.x, s.z, 0.7, 0.25, SA.delay, d.color, 1.8, m.y);
      fx.beam(s.x + sx * 0.25, m.y - 0.15, s.z + sz * 0.25, s.x - sx * 1.1, m.y + 0.55, s.z - sz * 1.1, rodCol, 0.11, SA.delay, war() ? 2.4 : 1.5);
    }
    fx.later(SA.delay * 0.5, () => {
      for (const s of staked) {
        const ax = s.e && s.e.alive ? s.e.x : s.x, az = s.e && s.e.alive ? s.e.z : s.z;
        if (fx.spr) fx.spr('zap', ax + rand(-0.2, 0.2), m.y + 0.25, az + rand(-0.2, 0.2), rand(-1, 1), rand(0.5, 2), rand(-1, 1), 0.22, 0.2, 0.05, 0xffffff, d.color, 0, 1, { keep: 1, k: 2.2 });
      }
    });
    fx.later(SA.delay, () => {
      for (let i = 0; i < staked.length; i++) {
        const a = staked[i], ax = a.e && a.e.alive ? a.e.x : a.x, az = a.e && a.e.alive ? a.e.z : a.z;
        if (i + 1 < staked.length) {
          const b = staked[i + 1], bx2 = b.e && b.e.alive ? b.e.x : b.x, bz2 = b.e && b.e.alive ? b.e.z : b.z;
          const mx = (ax + bx2) * 0.5 + rand(-0.6, 0.6), mz = (az + bz2) * 0.5 + rand(-0.6, 0.6);
          fx.beam(ax, m.y, az, mx, m.y + 0.35, mz, d.color, 0.16, 0.22, 2.7);
          fx.beam(mx, m.y + 0.35, mz, bx2, m.y, bz2, d.color, 0.16, 0.22, 2.7);
        }
        if (a.e && a.e.alive) {
          inflict(g, a.e, 'shock', 3);
          g.damage(a.e, arcD, { x: ax, z: az, y: m.y, crit, kind: 'rail' });
          fx.sparks(ax, m.y, az, 6, d.color, 9);
        }
      }
      g.audio.playAt('tether', staked[0].x, staked[0].z, { pitch: 1.15, vol: 0.55 });
    });
  }

  if (X.split) {
    for (const da of [-0.12, 0.12]) {
      const sa = ang + da, sr = g.hitscan(m.x, m.z, sa, d.range * R * 0.78, 0, { pierce, width: 0.36 });
      const ssx = Math.sin(sa), ssz = Math.cos(sa);
      drawRailTrace(g, d, m.x, m.z, m.x + ssx * sr.dist, m.z + ssz * sr.dist, m.y, sa, sr.dist, 0.65, false);
      for (let i = 0; i < sr.hits.length; i++) g.proj.railHit(d, sr.hits[i], dmg * 0.4, crit, ssx, ssz, i, m.y);
    }
  }
  const RL = RAIL[d.id] || RAIL.w_rail;
  fx.shake(RL.shake * (gun.overK >= 0.95 ? 1.35 : 1));
  g.hitstop(RL.shake > 0.2 ? 0.04 : 0.02);
  P.vx -= sx * (gun.overK >= 0.95 ? 8 : 5);
  P.vz -= sz * (gun.overK >= 0.95 ? 8 : 5);
}

function drawRailTrace(g, d, x0, z0, x1, z1, y, ang, dist, wMul, sonic) {
  ewBatByLine(g, x0, z0, x1, z1, d.id);
  const fx = g.fx, RL = RAIL[d.id] || RAIL.w_rail, food = !g.horror, rc = food ? RL.fc : d.color;
  g.proj.ghost(d, { x: x0, y, z: z0 }, ang, dist);
  if (!food) fx.beam(x0, y, z0, x1, y, z1, 0xffffff, RL.core[0] * wMul, RL.core[1], 3);
  fx.beam(x0, y, z0, x1, y, z1, rc, RL.body[0] * wMul, RL.body[1], food ? 1.45 : 2.2);
  // Corkscrewing 3D slipstream helix wrapping around the rail trace
  const segs = Math.min(8, Math.max(4, Math.round(dist * 0.35))), px = -Math.cos(ang), pz = Math.sin(ang);
  const hr = (0.16 + RL.body[0] * 0.55) * wMul, ph0 = (g.time || 0) * 19;
  let ax = x0, ay = y, az = z0;
  for (let i = 1; i <= segs; i++) {
    const u = i / segs, env = Math.sin(u * Math.PI), th = ph0 + u * 11;
    const bx = x0 + (x1 - x0) * u + px * Math.cos(th) * hr * env, bz = z0 + (z1 - z0) * u + pz * Math.cos(th) * hr * env;
    const by = y + Math.sin(th) * hr * env * 0.85;
    fx.beam(ax, ay, az, bx, by, bz, i % 2 ? 0xffffff : rc, 0.055 * wMul, RL.body[1] * 1.15, food ? 1.65 : 2.6);
    ax = bx; ay = by; az = bz;
  }
  fx.ring(x0, z0, 0.3, RL.ring, 0.25, food ? 0xffffff : d.color, 2.2, y);
  if (fx.hitFrame) {
    fx.hitFrame(x0 + Math.sin(ang) * 0.35, y, z0 + Math.cos(ang) * 0.35, 0.65 * wMul, 0xffffff, 'nova', 0.07);
    fx.hitFrame(x1, y, z1, 0.85 * wMul, food ? 0xffffff : rc, sonic ? 'starburst' : 'nova', 0.09);
  }
  if (sonic || RL.shake >= 0.16) {
    const steps = sonic ? [0.24, 0.52, 0.78, 1.0] : [0.45, 0.95];
    for (const u of steps) fx.ring(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, 0.25, sonic ? 2.5 : 1.55, 0.26, food ? 0xffffff : d.color, 2.1, y);
  }
  fx.sparks(x1, y, z1, Math.round(8 + RL.shake * 24), rc, 13, -Math.sin(ang), -Math.cos(ang));
  wfx(d.id, 'scar', g, x0, z0, x1, z1, y);
}

/** Detonate the earliest active w_taro Nova Core orb (manual re-tap). @param {any} g @param {string} styleId */
export function detonateNova(g, styleId) {
  const list = g.proj && g.proj.list;
  if (!list) return false;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.team === 0 && p.style === styleId && p.novaCore && !p.dead && p.age >= 0.2) {
      triggerNova(g, p);
      return true;
    }
  }
  return false;
}

/** Detonate any active Nova Core intersected by a player beam or rail line. */
export function hitNovaByLine(g, x0, z0, x1, z1, srcId) {
  const list = g.proj && g.proj.list;
  if (!list) return false;
  const dx = x1 - x0, dz = z1 - z0, len2 = dx * dx + dz * dz || 1;
  let hit = false;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.team !== 0 || !p.novaCore || p.dead || p.style === srcId) continue;
    const u = clamp(((p.x - x0) * dx + (p.z - z0) * dz) / len2, 0, 1);
    const cx = x0 + dx * u - p.x, cz = z0 + dz * u - p.z;
    if (cx * cx + cz * cz <= 2.25) { triggerNova(g, p); hit = true; }
  }
  return hit;
}

export function triggerNova(g, p) {
  if (p.dead) return;
  p.dead = true; p.life = -1;
  const NC = p.novaCore, S = g.player && g.player.stats, r = NC.r * ((S && S.aoeMul) || 1), dmg = p.dmg * NC.mul * ((S && S.splashMul) || 1);
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    if (Math.hypot(e.x - p.x, e.z - p.z) - (e.radius || 1) <= r) {
      inflict(g, e, 'shock', 3.5);
      g.fx.beam(p.x, p.y, p.z, e.x, 1.5, e.z, p.color, 0.14, 0.22, 2.6);
    }
  }
  g.explode(p.x, p.z, r, dmg, 0, { y: p.y, color: p.color, profile: 'void', big: true, heavy: true, wc: 'heavy', crit: p.crit });
  g.fx.ring(p.x, p.z, 0.4, r * 1.25, 0.34, 0xffffff, 2.4, 0.3, false);
  g.fx.shake(0.26);
  say(g, p.x, p.y + 1.6, p.z, 'Boba pop!', 'SUPERCRITICAL');
}

/** Per-frame flight behavior for specialized ranged projectiles. Returns true if projectile consumed itself.
 * @param {any} g @param {any} p @param {number} dt @returns {boolean} */
export function rmProjStep(g, p, dt) {
  if (ewProjStep(g, p, dt)) return true;
  const fx = g.fx, P = g.player;
  if (p.grindWait > 0) {
    p.grindWait -= dt;
    p.vx = Math.sin(p.ang) * p.speed * 0.22;
    p.vz = Math.cos(p.ang) * p.speed * 0.22;
    if (fx.spr && Math.random() < dt * 48) {
      const gx = -Math.cos(p.ang) * (Math.random() < 0.5 ? 1 : -1), gz = Math.sin(p.ang) * (Math.random() < 0.5 ? 1 : -1);
      fx.spr(war() ? 'sliver' : (Math.random() < 0.4 ? 'honey_drip' : 'crumb'), p.x, p.y, p.z, gx * rand(3.5, 8), rand(2, 5.5), gz * rand(3.5, 8), 0.38, 0.18, 0.06, war() ? 0xffffff : 0xffe08a, war() ? 0xff6a3a : 0xd8442f, 14, 1, { bounce: 1, along: war() ? 1 : 0, k: war() ? 2.5 : 1.4 });
    }
  } else if (p._fullSpd && Math.hypot(p.vx, p.vz) < p._fullSpd * 0.5) {
    p.vx = Math.sin(p.ang) * p._fullSpd;
    p.vz = Math.cos(p.ang) * p._fullSpd;
  }
  // Live player-homing return + catch refund (w_boomer)
  if (p.liveReturn && p.back && P && P.alive) {
    if (!p._retBoost) { p._retBoost = true; p.dmg *= 1.3; p.life = Math.max(p.life, 1.35); }
    const want = Math.atan2(P.x - p.x, P.z - p.z);
    p.ang += clamp(angDiff(p.ang, want), -9.5 * dt, 9.5 * dt);
    p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
    if (p.age > p.life0 * 0.54 && Math.hypot(p.x - P.x, p.z - P.z) <= (P.radius || 1.1) + 0.95) {
      for (const gun of P.guns) if (gun.def && gun.def.id === p.style && gun.cd > 0) gun.cd *= 0.65;
      P.heat = Math.max(0, P.heat - 2);
      fx.ring(P.x, P.z, 1.3, 0.35, 0.18, war() ? 0x7ae8ff : 0xffe08a, 1.9, 1.5);
      g.audio.play('reloadOk', { pitch: 1.15, vol: 0.38 });
      if (!(P._catchSay > g.time)) { P._catchSay = g.time + 4; say(g, P.x, 3.7 + (P.gy || 0), P.z, 'Fresh catch!', 'GLAIVE CAUGHT'); }
      p.dead = true; p.life = -1;
      return true;
    }
  }
  // Live cursor wire-guidance (w_torpedo): glinting control thread trailing behind warhead
  if (p.wireGuide && P && P.aimPoint) {
    const want = Math.atan2(P.aimPoint.x - p.x, P.aimPoint.z - p.z);
    p.ang += clamp(angDiff(p.ang, want), -p.wireGuide * dt, p.wireGuide * dt);
    if (p.accel) p.speed = Math.min(p.maxSpeed || 36, p.speed + p.accel * dt);
    p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
    if (Math.hypot(P.x - p.x, P.z - p.z) < 28 && ((p._wgN = (p._wgN || 0) + 1) & 1) === 0) {
      const tx = p.x - Math.sin(p.ang) * 2.2, tz = p.z - Math.cos(p.ang) * 2.2;
      fx.beam(p.x, p.y, p.z, tx, p.y, tz, war() ? 0x9ae8ff : 0xfff4d0, 0.032, 0.04, 1.5);
    }
  }
  // Corkscrew blossom on micro-missiles before tight lock
  if (p.corkscrew && p.age < 0.36) {
    const sw = Math.cos(p.age * 26 + p.corkscrew) * 4.5 * dt;
    p.ang += sw; p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
  }
  // Canister timed air-rupture into shrapnel cone (w_canister)
  if (p.canister && p.age * p.speed >= p.canister.dist) {
    ruptureCanister(g, p, null);
    p.dead = true; p.life = -1;
    return true;
  }
  // Bullet-melting plasma sun (w_custard) & plasma cutter torch (w_torch)
  if ((p.absorbR > 0 || p.meltShots) && p.team === 0) {
    const mr = p.absorbR || 1.08;
    if (p.absorbR > 0 && ((p._corT = (p._corT || 0) - dt) <= 0)) {
      p._corT = 0.095;
      fx.ring(p.x, p.z, mr * 0.65, mr * 1.12, 0.14, war() ? 0xffb84a : 0xffe880, 1.95, p.y);
      if (fx.spr) {
        const fa = rand(6.28), fr = mr * 0.6;
        fx.spr(war() ? 'flame_lick' : 'petal', p.x + Math.cos(fa) * fr, p.y + rand(-0.15, 0.15), p.z + Math.sin(fa) * fr, Math.cos(fa) * 2.2, rand(0.8, 2.2), Math.sin(fa) * 2.2, 0.28, 0.22, 0.06, 0xffffff, war() ? 0xff8a2a : 0xffd24a, -0.5, 1.5, { keep: 1, k: war() ? 2.4 : 1.6 });
      }
    }
    for (const q of g.proj.list) {
      if (q.team !== 1 || q.dead) continue;
      if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 <= (mr + (q.r || 0.25)) ** 2) {
        q.dead = true; q.life = -1;
        fx.sparks(q.x, q.y, q.z, 4, p.color, 7);
        if (fx.hitFrame) fx.hitFrame(q.x, q.y, q.z, 0.48, 0xffffff, 'nova', 0.06);
        if (fx.spr) fx.spr('puff', q.x, q.y, q.z, 0, rand(1, 2.4), 0, 0.35, 0.18, 0.38, 0xffffff, 0xffe08a, -0.3, 2, { k: 1.35 });
        g.audio.playAt('sizzle', q.x, q.z, { pitch: 1.3, vol: 0.38 });
      }
    }
  }
  // Shoot-to-detonate Nova Core (w_taro): pulsing shoot-me target ring & boba/singularity motes
  if (p.novaCore && p.team === 0) {
    p._zapT = (p._zapT || 0) - dt;
    if (p._zapT <= 0) {
      p._zapT = 0.22;
      fx.ring(p.x, p.z, 1.25, 0.45, 0.22, 0xffffff, 1.95, p.y);
      if (fx.spr) {
        const va = rand(6.28);
        fx.spr('spiral', p.x + Math.cos(va) * 0.75, p.y + rand(-0.2, 0.2), p.z + Math.sin(va) * 0.75, -Math.cos(va) * 2.4, rand(0.1, 0.7), -Math.sin(va) * 2.4, 0.32, 0.22, 0.06, 0xffffff, p.color, 0, 1.2, { spin: 9, keep: 1, k: war() ? 2.4 : 1.6 });
      }
      const ne = g.nearestEnemy(p.x, p.z, p.novaCore.zapR);
      if (ne) {
        fx.beam(p.x, p.y, p.z, ne.x, 1.5, ne.z, p.color, 0.09, 0.12, 2.5);
        g.damage(ne, p.dmg * p.novaCore.zapD, { x: ne.x, z: ne.z, y: 1.5, crit: p.crit, kind: 'plasma' });
        g.audio.playAt('tether', p.x, p.z, { pitch: 1.35, vol: 0.3 });
      }
    }
    for (const q of g.proj.list) {
      if (q === p || q.team !== 0 || q.dead || q.ghost || q.style === p.style || q.kind === 'flame') continue;
      if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 <= 1.85) {
        if (!q.pierce && !(q.pierceLeft > 0)) { q.dead = true; q.life = -1; }
        triggerNova(g, p);
        return true;
      }
    }
  }
  // Twin tethered bolas orbs (w_taffy): ribbon catch -> tightening 360° wrap -> twin-ball explosion + stun/slow CC
  if (p.tetherSide) {
    const lead = p.tetherSide > 0 ? p : p.tetherMate;
    const mate = lead && lead.tetherMate;
    if (p.wrapState) {
      const ws = p.wrapState;
      if (!lead || !mate || lead.dead || mate.dead) { p.dead = true; p.life = -1; return true; }
      if (ws.stepAt !== g.time) {
        ws.stepAt = g.time;
        ws.t += dt;
        const k = clamp(ws.t / ws.T, 0, 1);
        if (ws.target && ws.target.alive) {
          ws.x = ws.target.x; ws.z = ws.target.z;
          control(ws.target, 'slow', 0.4);
        }
        const tr = (ws.target && ws.target.radius) || 0.85;
        ws.ang += dt * (20 + k * 14);
        const rad = ws.r0 + (Math.max(0.18, tr * 0.25) - ws.r0) * (k * k);
        const s = Math.sin(ws.ang), c = Math.cos(ws.ang), wy = 1.35 + Math.sin(k * Math.PI) * 0.22;
        lead.x = ws.x + s * rad; lead.z = ws.z + c * rad; lead.y = wy;
        mate.x = ws.x - s * rad; mate.z = ws.z - c * rad; mate.y = wy;
        lead.ang = ws.ang + Math.PI * 0.5; mate.ang = ws.ang - Math.PI * 0.5;
        const orbSpd = Math.max(14, rad * 24);
        lead.vx = Math.sin(lead.ang) * orbSpd; lead.vz = Math.cos(lead.ang) * orbSpd;
        mate.vx = Math.sin(mate.ang) * orbSpd; mate.vz = Math.cos(mate.ang) * orbSpd;
        lead.life = mate.life = 1.5;

        // Draw tightening taffy / plasma wrap coils around the caught target
        const coilR = Math.max(rad, tr * (0.95 - k * 0.18)), c1 = war() ? lead.color : 0xff8ab8, c2 = war() ? 0xffffff : 0x7ae8ff;
        const segN = 6;
        let ax = ws.x + Math.sin(ws.ang) * coilR, az = ws.z + Math.cos(ws.ang) * coilR;
        for (let i = 1; i <= segN; i++) {
          const a = ws.ang + (i / segN) * Math.PI * 2, bx = ws.x + Math.sin(a) * coilR, bz = ws.z + Math.cos(a) * coilR;
          const by = wy + Math.sin(a * 2 + ws.t * 24) * 0.14;
          fx.beam(ax, by, az, bx, by, bz, i % 2 ? c1 : c2, 0.095, 0.04, war() ? 2.4 : 1.6);
          ax = bx; az = bz;
        }
        fx.beam(lead.x, wy, lead.z, mate.x, wy, mate.z, c2, 0.08, 0.036, war() ? 2.3 : 1.55);
        if (fx.slashArc && ((ws.arcN = (ws.arcN || 0) + 1) & 1) === 0) {
          fx.slashArc(ws.x, wy, ws.z, ws.ang, coilR * 1.15, { spin: 2.8, tilt: 0.14, c0: 0xffffff, color: c1, T: 0.08, k: war() ? 2.2 : 1.5 });
        }

        // Pull nearby packmates inward into the tightening wrap
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable || e === ws.target || e.static || !e.knock) continue;
          const dx = ws.x - e.x, dz = ws.z - e.z, d = Math.hypot(dx, dz) || 1;
          if (d < ws.r0 + 1.15) e.knock((dx / d) * 16 * dt, (dz / d) * 16 * dt);
        }

        if (k >= 1) {
          detonateBolasPair(g, lead, mate, ws.x, ws.z, wy, 1.0, true);
          return true;
        }
      }
      return false;
    }

    // In-flight spinning bolas carrier: travels full true range along aim line while whirling both orbs across a wide catch span
    const bs = p.bolas;
    if (!bs || !lead || !mate || lead.dead || mate.dead) { p.dead = true; p.life = -1; return true; }
    if (bs.stepAt !== g.time) {
      bs.stepAt = g.time;
      if (bs.turn > 0) {
        if (!bs.target || !bs.target.alive) bs.target = g.nearestEnemy(bs.x + Math.sin(bs.ang) * 5, bs.z + Math.cos(bs.ang) * 5, 14);
        if (bs.target && bs.target.alive) bs.ang += clamp(angDiff(bs.ang, Math.atan2(bs.target.x - bs.x, bs.target.z - bs.z)), -bs.turn * dt, bs.turn * dt);
      }
      const ox = bs.x, oz = bs.z, sx = Math.sin(bs.ang), sz = Math.cos(bs.ang), step = bs.speed * dt;
      // Check centerline obstacle collision so outer spinning weights never snag side crates/stalls prematurely
      const od = lead.gy > 2.2 ? step : g.world.rayHit(ox, oz, sx, sz, step);
      let hitWall = false;
      if (od < step) {
        const ob = g.world.ray.ob;
        if (bs.bounce > 0 && ob) {
          bs.bounce--;
          if (Math.abs(ox + sx * od - ob.x) / (ob.hx || 1) > Math.abs(oz + sz * od - ob.z) / (ob.hz || 1)) bs.ang = Math.atan2(-sx, sz);
          else bs.ang = Math.atan2(sx, -sz);
          bs.x = ox + Math.sin(bs.ang) * 0.2; bs.z = oz + Math.cos(bs.ang) * 0.2;
          if (g.audio) g.audio.playAt('ricochet', bs.x, bs.z, { pitch: 1.15, vol: 0.4 });
        } else {
          bs.x = ox + sx * od; bs.z = oz + sz * od;
          if (ob && ob.hp !== undefined) g.damageObstacle(ob, (lead.dmg || 45) + (mate.dmg || 45));
          hitWall = true;
        }
      } else {
        bs.x = ox + sx * step; bs.z = oz + sz * step;
      }
      bs.dist += step;
      bs.spin += dt * 11.5;
      const span = bs.span * Math.min(1, 0.34 + bs.dist * 0.24);
      const rx = Math.cos(bs.spin) * span, rz = -Math.sin(bs.spin) * span, bob = Math.sin(bs.spin * 2) * 0.09;
      lead.x = bs.x + rx; lead.z = bs.z + rz; lead.y = bs.y + bob;
      mate.x = bs.x - rx; mate.z = bs.z - rz; mate.y = bs.y - bob;
      const tvx = sx * bs.speed - Math.sin(bs.spin) * span * 11.5, tvz = sz * bs.speed - Math.cos(bs.spin) * span * 11.5;
      const mvx = sx * bs.speed + Math.sin(bs.spin) * span * 11.5, mvz = sz * bs.speed + Math.cos(bs.spin) * span * 11.5;
      lead.vx = tvx; lead.vz = tvz; lead.ang = Math.atan2(tvx, tvz);
      mate.vx = mvx; mate.vz = mvz; mate.ang = Math.atan2(mvx, mvz);
      lead.life = mate.life = 1.2;

      // Braided stretchy taffy / plasma cord linking the whirling orbs
      const tw = Math.sin(bs.spin * 2.2) * 0.22;
      fx.beam(lead.x, lead.y, lead.z, bs.x, bs.y + tw, bs.z, war() ? lead.color : 0xff8ab8, 0.11, 0.04, war() ? 2.4 : 1.55);
      fx.beam(bs.x, bs.y + tw, bs.z, mate.x, mate.y, mate.z, war() ? 0xffffff : 0x7ae8ff, 0.11, 0.04, war() ? 2.4 : 1.55);
      fx.beam(lead.x, lead.y, lead.z, bs.x, bs.y - tw, bs.z, war() ? 0xffffff : 0x7ae8ff, 0.08, 0.04, war() ? 2.1 : 1.45);
      fx.beam(bs.x, bs.y - tw, bs.z, mate.x, mate.y, mate.z, war() ? lead.color : 0xff8ab8, 0.08, 0.04, war() ? 2.1 : 1.45);
      if (fx.sp && fx.sp.pix) fx.sp.still('star', bs.x, bs.y, bs.z, 0.22, 0xffffff, 1, 0.08);

      // Swept-corridor + live-cord catch check: works reliably at close, medium, and full 30 m range!
      const dxSeg = bs.x - ox, dzSeg = bs.z - oz, segL2 = dxSeg * dxSeg + dzSeg * dzSeg;
      const bx = mate.x - lead.x, bz = mate.z - lead.z, bl2 = bx * bx + bz * bz;
      let caught = null, bestD = 1e9;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        if (e.covered && lead.gy > 2.2) continue;
        const er = e.radius || 0.9;
        // 1) Swept spinning bolas disc along (ox,oz)->(bs.x,bs.z)
        const uS = segL2 > 1e-5 ? clamp(((e.x - ox) * dxSeg + (e.z - oz) * dzSeg) / segL2, 0, 1) : 1;
        const sxE = ox + dxSeg * uS - e.x, szE = oz + dzSeg * uS - e.z;
        let d2 = sxE * sxE + szE * szE, hitR = span + er * 0.85;
        let hit = d2 <= hitR * hitR;
        // 2) Instantaneous cord segment [lead -> mate]
        if (!hit && bl2 > 0.04) {
          const uC = clamp(((e.x - lead.x) * bx + (e.z - lead.z) * bz) / bl2, 0, 1);
          const cx = lead.x + bx * uC - e.x, cz = lead.z + bz * uC - e.z, cr = er + 0.65;
          const cd2 = cx * cx + cz * cz;
          if (cd2 <= cr * cr) { hit = true; d2 = cd2; }
        }
        if (hit && d2 < bestD) { bestD = d2; caught = e; }
      }
      if (caught) {
        startBolasWrap(g, lead, caught);
        return false;
      }
      if (hitWall || bs.dist >= bs.maxD || Math.abs(bs.x) > g.world.half + 1 || Math.abs(bs.z) > g.world.half + 1) {
        detonateBolasPair(g, lead, mate, bs.x, bs.z, bs.y, 0.9, false);
        return true;
      }
    }
  }
  return false;
}

/** Latch a Taffy Bolas / Tether Projector pair onto `anchor`: deals initial wrap damage, then coils both orbs around them. */
export function startBolasWrap(g, p, anchor) {
  const lead = p.tetherSide > 0 ? p : p.tetherMate;
  const mate = lead && lead.tetherMate;
  if (!lead || !mate || lead.dead || mate.dead || lead.wrapState || !anchor || !anchor.alive) return false;
  const fx = g.fx, pairDmg = (lead.dmg || 45) + (mate.dmg || 45), initDmg = pairDmg * (lead.tetherK || 0.55);
  lead.noHit = mate.noHit = true;
  lead.life = mate.life = 1.6;

  // 1. Initial ribbon-wrap damage + shock + slow on the caught target (and any adjacent enemy along the cord)
  inflict(g, anchor, 'shock', 2.5);
  control(anchor, 'slow', 0.95);
  g.damage(anchor, initDmg, { x: anchor.x, z: anchor.z, y: lead.y, crit: lead.crit, kind: 'plasma' });
  if (g.player && g.player.onHit) g.player.onHit(anchor, lead.crit, false);

  const bx = mate.x - lead.x, bz = mate.z - lead.z, bl2 = bx * bx + bz * bz;
  if (bl2 > 0.04) {
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable || e === anchor) continue;
      const t = clamp(((e.x - lead.x) * bx + (e.z - lead.z) * bz) / bl2, 0, 1);
      const cx = lead.x + bx * t - e.x, cz = lead.z + bz * t - e.z, rr = (e.radius || 0.9) + 0.75;
      if (cx * cx + cz * cz <= rr * rr) {
        inflict(g, e, 'shock', 2.5);
        g.damage(e, initDmg * 0.75, { x: e.x, z: e.z, y: lead.y, crit: lead.crit, kind: 'plasma' });
        if (e.knock && !e.static) {
          const dx = anchor.x - e.x, dz = anchor.z - e.z, d = Math.hypot(dx, dz) || 1;
          e.knock((dx / d) * 6.5, (dz / d) * 6.5);
        }
      }
    }
  }

  const r0 = clamp(Math.max(Math.hypot(lead.x - anchor.x, lead.z - anchor.z), (anchor.radius || 0.9) + 0.9), 1.35, 2.45);
  const ang0 = Math.atan2(lead.x - anchor.x, lead.z - anchor.z);
  const ws = { target: anchor, x: anchor.x, z: anchor.z, t: 0, T: 0.34, ang: ang0, r0, stepAt: -1, arcN: 0 };
  lead.wrapState = ws;
  mate.wrapState = ws;

  fx.ring(anchor.x, anchor.z, r0, (anchor.radius || 0.9) * 0.7, 0.26, war() ? lead.color : 0xff8ab8, 2.1, lead.y);
  if (fx.slashArc) fx.slashArc(anchor.x, lead.y, anchor.z, ang0, r0 * 0.9, { spin: 2.6, tilt: 0.16, c0: 0xffffff, color: lead.color, T: 0.18 });
  fx.sparks(anchor.x, lead.y, anchor.z, 6, lead.color, 8);
  g.audio.playAt('tether', anchor.x, anchor.z, { pitch: 1.22, vol: 0.52 });
  return true;
}

/** Slam both bolas orbs together: deals additional twin-ball explosion damage and applies stun + slow crowd control. */
function detonateBolasPair(g, lead, mate, x, z, y, dmgScale, wrapped) {
  const fx = g.fx, S = g.player && g.player.stats;
  lead.dead = mate.dead = true;
  lead.life = mate.life = -1;
  const blastR = Math.max(2.5, (lead.aoe || 2.2) * (wrapped ? 1.28 : 1.05));
  const blastDmg = ((lead.dmg || 45) + (mate.dmg || 45)) * dmgScale * ((S && S.splashMul) || 1);

  // Pull nearby enemies inward & apply post-explosion crowd control (stun + lingering leg-tangle slow + shock)
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz) || 1, reach = blastR + (e.radius || 0.9);
    if (d <= reach + 1.1 && e.knock && !e.static && d > 0.3) e.knock((dx / d) * 8, (dz / d) * 8);
    if (d <= reach) {
      inflict(g, e, 'shock', 3.0);
      if (e.def && !e.static) control(e, 'stun', wrapped ? 1.25 : 0.85);
      control(e, 'slow', 2.8);
      if (g.tactics && g.tactics.breach && (e.arm === 'shield' || e.arm === 'plate')) g.tactics.breach(e, 2.4);
    }
  }

  g.explode(x, z, blastR, blastDmg, 0, {
    y,
    color: lead.color,
    profile: war() ? undefined : 'festive',
    colors: war() ? [0xffffff, lead.color, 0x7ae8ff] : undefined,
    big: wrapped,
    heavy: true,
    wc: 'heavy',
    crit: lead.crit,
  });
  fx.ring(x, z, blastR * 1.15, 0.35, 0.24, lead.color, 2.3, y);
  if (fx.shockDome) fx.shockDome(x, 0.15, z, blastR * 0.96, 0.24, war() ? lead.color : 0xff8ab8, war() ? 2.3 : 1.65, true);
  if (fx.hitFrame) fx.hitFrame(x, y, z, wrapped ? 1.35 : 1.05, 0xffffff, 'starburst', 0.1);
  g.audio.playAt('tether', x, z, { pitch: 0.78, vol: 0.68 });
  if (wrapped) say(g, x, y + 1.6, z, 'Wrapped up!', 'ENTANGLED');
}

/** Rupture canister shell into forward cone of high-velocity pellets. */
export function ruptureCanister(g, p, skipTarget) {
  const C = p.canister; if (!C || p._rup) return;
  p._rup = true;
  for (let i = 0; i < C.n; i++) {
    const a = p.ang + ((i / (C.n - 1)) - 0.5) * C.fan * 2 + rand(-0.04, 0.04);
    g.proj.spawn({
      team: p.team, kind: 'bullet', skip: skipTarget || null, x: p.x, y: p.y, z: p.z, ang: a,
      speed: 50 * rand(0.92, 1.08), life: 0.34, dmg: p.dmg * C.k, color: p.color,
      wid: 0.13, len: 0.65, crit: p.crit, style: p.style, ap: p.ap, slow: p.slow,
    });
  }
  g.fx.ring(p.x, p.z, 0.25, 2.1, 0.18, war() ? p.color : 0xffffff, 1.9, p.y);
  g.fx.sparks(p.x, p.y, p.z, 8, p.color, 11, Math.sin(p.ang), Math.cos(p.ang));
  if (g.audio) g.audio.playAt('flak', p.x, p.z, { wid: p.style, vol: 0.6 });
}

/** Embed delayed-fuse bunker-buster drill charge onto target or past cover. */
export function embedBunker(g, p, target) {
  const B = p.bunker, S = g.player && g.player.stats;
  const mul = target && (target.arm === 'plate' || target.arm === 'shield' || p.drilled) ? B.mul : 1.2;
  const L = g.proj.lob({
    team: 0, own: true, style: p.style, crit: p.crit,
    x0: p.x, y0: p.y, z0: p.z, x1: target ? target.x : p.x, z1: target ? target.z : p.z,
    T: 0.02, height: 0.2, over: 99, free: true,
    dmg: p.dmg * mul * ((S && S.splashMul) || 1), aoe: (p.aoe || 2.8) * ((S && S.aoeMul) || 1),
    color: p.color, heavy: true, breach: 2.6, shove: 8, ap: true,
  });
  if (L) {
    if (L.mark) L.mark.cancel();
    L.stuck = { t: B.delay, tg: target || null, bt: 0, gy: g.levelAt ? g.levelAt(p.x, p.z, true) : 0 };
    L.mark = tele(g).circle(L.x1, L.z1, L.aoe, B.delay, 'own');
  }
  g.fx.sparks(p.x, p.y, p.z, 7, p.color, 9);
  g.audio.playAt('lock', p.x, p.z, { pitch: 0.85, vol: 0.42 });
}

/** Smart wall-bounce assist (w_gumball and x_bounce). */
export function applySmartBounce(g, p, hitOb) {
  if (Math.abs(p.x - hitOb.x) / (hitOb.hx || 1) > Math.abs(p.z - hitOb.z) / (hitOb.hz || 1)) p.vx = -p.vx;
  else p.vz = -p.vz;
  p.ang = Math.atan2(p.vx, p.vz);
  const cone = p.smartBounce || 0.36;
  let best = null, bd = 15;
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d < bd && Math.abs(angDiff(p.ang, Math.atan2(e.x - p.x, e.z - p.z))) <= cone) { bd = d; best = e; }
  }
  if (best) p.ang = Math.atan2(best.x - p.x, best.z - p.z);
  p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
  p.x += (p.vx / p.speed) * 0.14; p.z += (p.vz / p.speed) * 0.14;
  p.life += 0.28; p.turn = 0;
  if (p.bounceMul) { p.dmg *= 1 + p.bounceMul; p.dmg0 = undefined; }
  g.fx.sparks(p.x, p.y, p.z, 4, p.color, 7);
  if (p.team === 0 && g.audio) g.audio.playAt('ricochet', p.x, p.z, { pitch: 1.15, vol: 0.42 });
}
