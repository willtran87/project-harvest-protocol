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

const _m = new THREE.Vector3();
const war = () => Theme.idx === 1;
const say = (g, x, y, z, cozy, horror, cls = 'crit') => {
  if (g.floatText) g.floatText(x, y, z, Theme.idx ? horror : cozy, Theme.idx ? cls : 'cozy');
};
const beep = (g, pitch, vol = 0.28) => g.audio.play('beep', { pitch, vol });

const PRISM_WAR = [0xff6a8a, 0xffd84a, 0x6ff2ff];
const PRISM_COZY = [0xff8ab8, 0xffe07a, 0x7ae8ff];

/** Hand/trigger update for ranged hold-charge, multi-lock, fan-hammer, and remote nova detonation.
 * @param {any} P @param {any} gun @param {number} dt @param {boolean} held @param {boolean} can @param {boolean} fresh */
export function rmTick(P, gun, dt, held, can, fresh) {
  const d = gun.def, g = P.game, S = P.stats, chgMul = S.chargeMul || 1;
  if (d.fanDash && (P.fanDashT > 0 || P.dashT > 0)) {
    gun.fxR = (gun.fxR || 1) * d.fanDash;
    if (held && can && !(gun._fanSay > g.time)) {
      gun._fanSay = g.time + 2.5;
      say(g, P.x, 3.8 + (P.gy || 0), P.z, 'Double-pull rush!', 'FAN THE HAMMER');
    }
  }
  if (fresh && d.rider && d.rider.novaCore && detonateNova(g, d.id)) {
    beep(g, 2.4, 0.34);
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
        if (!gun._scFull) { gun._scFull = true; beep(g, 2.0, 0.32); g.fx.ring(m.x, m.z, 1.1, 0.3, 0.16, d.color, 2, m.y); }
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
      gun.slT = Math.min(SL.t, (gun.slT || 0) + dt * chgMul);
      const k = clamp(gun.slT / SL.t, 0, 1), want = SL.min + Math.floor(k * (SL.max - SL.min));
      if (locks.length < want) {
        const near = g.enemiesNear(P.aimPoint.x, P.aimPoint.z, SL.r * (S.rangeMul || 1), SL.max);
        while (locks.length < want) {
          const tg = near.length ? near[locks.length % near.length] : g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, SL.r);
          locks.push(tg || null);
          if (tg) g.fx.ring(tg.x, tg.z, (tg.radius || 1) + 0.85, (tg.radius || 1) + 0.35, 0.28, teleColor('own'), 1.9, 1.5);
          beep(g, 1.55 + locks.length * 0.16, 0.22);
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
  P.addHeat(d.heat * (0.55 + 0.75 * k) * (gun.fxH || 1));
  const d0 = gun.fxD || 1;
  gun.fxD = d0 * (1 + (SC.mul - 1) * k);
  gun._sunK = k;
  gun.fireOne();
  gun.fxD = d0;
  gun._sunK = 0;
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
  P.addHeat(d.heat * (0.5 + 0.14 * n) * (gun.fxH || 1));
  gun._salvoN = n;
  gun.fireOne();
  gun._salvoN = 0;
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
  wmBeamIdle(gun, dt);
  if (on) {
    P.addHeat(d.heat * dt * (gun.fxH || 1));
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
    const BL = !g.horror && BEAM[d.id];
    if (!gun.beam) gun.beam = fx.holdBeam(BL ? BL.c : d.color, BL ? BL.k : 2.6);
    const bw = (BL ? BL.w * (1 + Math.sin(g.time * 23 + gun.side) * BL.wob) : 0.13 + Math.random() * 0.06) * wMul;
    gun.beam.set(m.x, m.y, m.z, ex, m.y, ez, bw);
    gun.tick += dt;
    if (gun.tick >= 0.1) {
      gun.tick -= 0.1;
      hitNovaByLine(g, m.x, m.z, ex, ez, d.id);
      const crit = P.rollCrit(), now = g.time || 0, sx = Math.sin(ang), sz = Math.cos(ang);
      const hits = pierce ? res.hits : res.hits.slice(0, 1);
      for (let i = 0; i < hits.length; i++) {
        const t = hits[i], fall = i === 0 || rd.pierce ? 1 : 0.72;
        if (rd.ap || X.pierce) t.apT = now + 0.15;
        const brit = d.brittle && t._st && t._st.frozenT > now ? 1 + d.brittle : 1;
        const bd = d.dmg * 0.1 * fall * brit * P.dmgMul() * (gun.fxD || 1) * (crit ? S.critMul : 1) * (i === 0 ? wmBeamK(gun, d, t) : 1);
        g.damage(t, bd, { x: t.x, z: t.z, y: m.y, crit, dx: sx, dz: sz, kind: 'laser' });
        if (rd.slow) control(t, 'slow', rd.slow);
        if (rd.status) for (const k in rd.status) inflict(g, t, k, rd.status[k]);
        if (i === 0) wmBeam(P, gun, d, t, bd, m, crit);
        if (d.sweepSear && (t._searAt || -9) <= now) {
          t._searAt = now + d.sweepSear.cd;
          const sd = d.sweepSear.dmg * P.dmgMul() * (gun.fxD || 1) * (crit ? S.critMul : 1);
          g.damage(t, sd, { x: t.x, z: t.z, y: m.y, crit, dx: sx, dz: sz, kind: 'laser' });
          if (d.sweepSear.burn) inflict(g, t, 'burn', d.sweepSear.burn);
          fx.ring(t.x, t.z, 0.25, 1.5, 0.18, war() ? 0xff9a3a : 0xffe08a, 2, m.y);
          fx.sparks(t.x, m.y, t.z, 5, d.color, 9);
          beep(g, 2.1, 0.18);
        }
        P.onHit(t, crit, false);
      }
      const t0 = res.hits[0];
      if (t0 && d.dripZone) {
        if (gun._dripE !== t0) { gun._dripE = t0; gun._dripT = 0; }
        gun._dripT = (gun._dripT || 0) + 0.1;
        if (gun._dripT >= 1.2) {
          gun._dripT = 0;
          g.zones.add({ x: t0.x, z: t0.z, r: 2.2 * (S.aoeMul || 1), t: 4, type: 'slow', style: d.id });
        }
      }
      if (t0 && d.refract) {
        const RF = d.refract, cols = war() ? PRISM_WAR : PRISM_COZY;
        const baseD = d.dmg * 0.1 * RF.k * P.dmgMul() * (gun.fxD || 1) * (crit ? S.critMul : 1);
        const rx0 = t0.x + sx * 0.35, rz0 = t0.z + sz * 0.35;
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
            if (rd.slow) control(rt, 'slow', rd.slow);
          }
        }
      }
      if (t0 && X.bounce) {
        let nb = null, bd2 = 6.2;
        for (const o of g.enemyTargets) {
          if (!o.alive || o.untargetable || o === t0) continue;
          const q = Math.hypot(o.x - t0.x, o.z - t0.z) - (o.radius || 1);
          if (q < bd2) { bd2 = q; nb = o; }
        }
        if (nb) {
          fx.beam(t0.x, m.y, t0.z, nb.x, m.y, nb.z, d.color, 0.08, 0.11, war() ? 2.2 : 1.4);
          g.damage(nb, d.dmg * 0.04 * P.dmgMul() * (gun.fxD || 1), { x: nb.x, z: nb.z, y: m.y, crit, kind: 'laser' });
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
          if ((P.barrier || 0) < cap) { P.barrier = Math.min(cap, Math.max(0, P.barrier || 0) + over * 0.55); P.jellyT = Math.max(P.jellyT || 0, 4); }
        }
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
  } else if (gun.beam) {
    gun.beam.release();
    gun.beam = null;
  }
  audio.loop('laser' + gun.name + ':' + d.id, on);
}

/** Instant rail trace with extension forks, end-wall / shield bank ricochets, sonic wake, guard-pop, execute reset, and gauss stakes.
 * @param {any} P @param {any} gun @param {any} d @param {any} m @param {number} ang0 @param {number} dmg @param {boolean} crit */
export function rmRail(P, gun, d, m, ang0, dmg, crit) {
  const g = P.game, fx = g.fx, S = P.stats, R = S.rangeMul, X = S.x || {}, rd = d.rider || {};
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
  const staked = d.stakeArc ? /** @type {any[]} */ ([]) : null;
  let execKilled = false;
  for (let i = 0; i < res.hits.length; i++) {
    const t = res.hits[i];
    const wasGd = !!(t.gd && t.gd.v > 0);
    const wasLow = !!(rd.execute && t.maxHp && t.hp / t.maxHp < rd.execute);
    if (X.pierce) t.apT = (g.time || 0) + 0.15;
    g.proj.railHit(d, t, dmg, crit, sx, sz, i, m.y);
    if (d.guardPop && wasGd && !(t.gd && t.gd.v > 0)) {
      g.explode(t.x, t.z, d.guardPop.r * (S.aoeMul || 1), dmg * d.guardPop.dmg * (S.splashMul || 1), 0, { y: m.y, color: d.color, crit });
      fx.ring(t.x, t.z, 0.3, d.guardPop.r * 1.2, 0.24, 0xffffff, 2.2, m.y);
    }
    if (d.execReset && wasLow && !t.alive) execKilled = true;
    if (gun.overK >= 0.95 && t.knock) t.knock(sx * 11, sz * 11);
    if (staked) staked.push({ e: t, x: t.x, z: t.z });
  }
  if (execKilled && d.execReset) {
    gun._cdMul = 1 - d.execReset;
    say(g, P.x, 3.8 + (P.gy || 0), P.z, 'Another slice!', 'COUP RESET');
  }
  if (d.lineCool && res.hits.length >= 2 && P.heat > 0) {
    P.heat = Math.max(0, P.heat - d.heat * d.lineCool);
    if (!(gun._lcCue > g.time)) { gun._lcCue = g.time + 2; say(g, P.x, 3.7 + (P.gy || 0), P.z, 'Crisp fizz!', 'LINE VENT'); }
  }
  if (d.pull && res.hits[0]) g.proj.reel(res.hits[0], sx, sz, d.pull, d.color);
  if (res.ob && res.ob.hp !== undefined && (!res.ob.vehicle || !res.hits.includes(res.ob.vehicle))) g.damageObstacle(res.ob, dmg);
  drawRailTrace(g, d, m.x, m.z, ex, ez, m.y, ang, res.dist, wMul, gun.overK >= 0.95);

  // Bank ricochets (w_pinball and/or x_bounce)
  const banks = (d.ricochet ? d.ricochet.n : 0) + (X.bounce ? 1 : 0);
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
      const br = g.hitscan(bx, bz, bang, searchR, 0, { pierce: !d.single, width: 0.48 });
      const bsx = Math.sin(bang), bsz = Math.cos(bang), bex = bx + bsx * br.dist, bez = bz + bsz * br.dist;
      fx.ring(bx, bz, 0.15, 1.15, 0.18, war() ? d.color : 0xffffff, 2, m.y);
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

  // Delayed conductive stake arc (w_gauss)
  if (staked && staked.length > 0 && fx.later) {
    if (staked.length === 1) staked.push({ e: null, x: ex, z: ez });
    const SA = d.stakeArc, arcD = dmg * SA.k * (1 + Math.min(3, staked.length - 1) * 0.2);
    for (const s of staked) fx.ring(s.x, s.z, 0.7, 0.25, SA.delay, d.color, 1.8, m.y);
    fx.later(SA.delay, () => {
      for (let i = 0; i < staked.length; i++) {
        const a = staked[i], ax = a.e && a.e.alive ? a.e.x : a.x, az = a.e && a.e.alive ? a.e.z : a.z;
        if (i + 1 < staked.length) {
          const b = staked[i + 1], bx2 = b.e && b.e.alive ? b.e.x : b.x, bz2 = b.e && b.e.alive ? b.e.z : b.z;
          fx.beam(ax, m.y, az, bx2, m.y, bz2, d.color, 0.16, 0.22, 2.6);
        }
        if (a.e && a.e.alive) {
          inflict(g, a.e, 'shock', 3);
          g.damage(a.e, arcD, { x: ax, z: az, y: m.y, crit, kind: 'rail' });
          fx.sparks(ax, m.y, az, 6, d.color, 9);
        }
      }
      beep(g, 2.3, 0.22);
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
  const fx = g.fx, RL = RAIL[d.id] || RAIL.w_rail, food = !g.horror, rc = food ? RL.fc : d.color;
  g.proj.ghost(d, { x: x0, y, z: z0 }, ang, dist);
  if (!food) fx.beam(x0, y, z0, x1, y, z1, 0xffffff, RL.core[0] * wMul, RL.core[1], 3);
  fx.beam(x0, y, z0, x1, y, z1, rc, RL.body[0] * wMul, RL.body[1], food ? 1.3 : 2);
  fx.ring(x0, z0, 0.3, RL.ring, 0.25, food ? 0xffffff : d.color, 2, y);
  if (sonic) {
    for (const u of [0.3, 0.65, 1.0]) fx.ring(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, 0.3, 2.4, 0.26, food ? 0xffffff : d.color, 2, y);
  }
  fx.sparks(x1, y, z1, Math.round(6 + RL.shake * 20), rc, 12);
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
  g.explode(p.x, p.z, r, dmg, 0, { y: p.y, color: p.color, big: true, heavy: true, wc: 'heavy', crit: p.crit });
  g.fx.ring(p.x, p.z, 0.4, r * 1.25, 0.34, 0xffffff, 2.4, 0.3, false);
  g.fx.shake(0.26);
  say(g, p.x, p.y + 1.6, p.z, 'Boba pop!', 'SUPERCRITICAL');
}

/** Per-frame flight behavior for specialized ranged projectiles. Returns true if projectile consumed itself.
 * @param {any} g @param {any} p @param {number} dt @returns {boolean} */
export function rmProjStep(g, p, dt) {
  const fx = g.fx, P = g.player;
  if (p.grindWait > 0) {
    p.grindWait -= dt;
    p.vx = Math.sin(p.ang) * p.speed * 0.22;
    p.vz = Math.cos(p.ang) * p.speed * 0.22;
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
      beep(g, 1.9, 0.18);
      if (!(P._catchSay > g.time)) { P._catchSay = g.time + 4; say(g, P.x, 3.7 + (P.gy || 0), P.z, 'Fresh catch!', 'GLAIVE CAUGHT'); }
      p.dead = true; p.life = -1;
      return true;
    }
  }
  // Live cursor wire-guidance (w_torpedo)
  if (p.wireGuide && P && P.aimPoint) {
    const want = Math.atan2(P.aimPoint.x - p.x, P.aimPoint.z - p.z);
    p.ang += clamp(angDiff(p.ang, want), -p.wireGuide * dt, p.wireGuide * dt);
    if (p.accel) p.speed = Math.min(p.maxSpeed || 36, p.speed + p.accel * dt);
    p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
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
    for (const q of g.proj.list) {
      if (q.team !== 1 || q.dead) continue;
      if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 <= (mr + (q.r || 0.25)) ** 2) {
        q.dead = true; q.life = -1;
        fx.sparks(q.x, q.y, q.z, 3, p.color, 6);
      }
    }
  }
  // Shoot-to-detonate Nova Core (w_taro)
  if (p.novaCore && p.team === 0) {
    p._zapT = (p._zapT || 0) - dt;
    if (p._zapT <= 0) {
      p._zapT = 0.26;
      const ne = g.nearestEnemy(p.x, p.z, p.novaCore.zapR);
      if (ne) {
        fx.beam(p.x, p.y, p.z, ne.x, 1.5, ne.z, p.color, 0.08, 0.12, 2.4);
        g.damage(ne, p.dmg * p.novaCore.zapD, { x: ne.x, z: ne.z, y: 1.5, crit: p.crit, kind: 'plasma' });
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
  // Twin tethered bolas orbs (w_taffy)
  if (p.tetherSide) {
    const u = clamp(p.age / (p.life0 || 1), 0, 1);
    const curve = p.tetherSide * (u < 0.42 ? 1.5 : -2.2) * dt;
    p.ang += curve; p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
    const mate = p.tetherMate;
    if (p.tetherSide > 0 && mate && !mate.dead && mate.life > 0) {
      fx.beam(p.x, p.y, p.z, mate.x, mate.y, mate.z, war() ? p.color : 0xff8ab8, 0.14, 0.04, war() ? 2.4 : 1.5);
      p._tethT = (p._tethT || 0) - dt;
      if (p._tethT <= 0) {
        p._tethT = 0.12;
        const bx = mate.x - p.x, bz = mate.z - p.z, bl2 = bx * bx + bz * bz;
        if (bl2 > 0.04 && bl2 < 64) {
          for (const e of g.enemyTargets) {
            if (!e.alive || e.untargetable) continue;
            const t = clamp(((e.x - p.x) * bx + (e.z - p.z) * bz) / bl2, 0, 1);
            const cx = p.x + bx * t - e.x, cz = p.z + bz * t - e.z, rr = (e.radius || 0.9) + 0.75;
            if (cx * cx + cz * cz <= rr * rr) {
              inflict(g, e, 'shock', 2.5);
              g.damage(e, p.dmg * p.tetherK, { x: e.x, z: e.z, y: p.y, crit: p.crit, kind: 'plasma' });
              fx.sparks(e.x, p.y, e.z, 3, p.color, 7);
            }
          }
        }
        if (u > 0.82 && Math.hypot(mate.x - p.x, mate.z - p.z) < 1.5) {
          const mx = (p.x + mate.x) * 0.5, mz = (p.z + mate.z) * 0.5;
          for (const e of g.enemyTargets) {
            if (!e.alive || e.untargetable || !e.knock || e.static) continue;
            const dx = mx - e.x, dz = mz - e.z, d = Math.hypot(dx, dz) || 1;
            if (d < 4.4) e.knock((dx / d) * 8.5, (dz / d) * 8.5);
          }
          fx.ring(mx, mz, 2.8, 0.35, 0.24, p.color, 2.2, p.y);
          mate.dead = true; mate.life = -1;
        }
      }
    }
  }
  return false;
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
  if (g.audio) g.audio.play('flak', { wid: p.style, vol: 0.55 });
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
  beep(g, 1.4, 0.24);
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
}
