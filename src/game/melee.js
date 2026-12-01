// @ts-check
// Broad-area close-quarters combat and blade hand mechanics (zero projectiles):
//   rush { len, maxLen, wid, spd }  enemy-style charger lane: hold marks a filling rush strip, release charges down it
//   slam { dist, r }                enemy-style circle slam: hold marks a filling blast disc ahead, release smashes it
//   combo { n, win, mul, arc, range, shove } alternating wide cone slashes ending in a massive cleave
//   dashRefund                      landing a dash-wedge cut refunds part of dash recovery and restores pep/energy
//   deflect                         360-degree whirlwind bats hostile fire aside, venting heat and surging damage
//   tip { from, mul, stun }         broad outer-arc sweet spot bonus and flinch
//   flank                           wide twin-arc slice dealing bonus damage from the side or rear
//   breach                          knocks front plates open and drops linked shield walls (formations.js)
//   line / laneWid                  broad rectangular column cleave with escalating queue damage
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { control } from './control.js';
import { inflict } from './status.js';
import { guardUp } from './armour.js';
import { impact } from './drops.js';
import { tele } from './telegraph.js';
import { wfx, SWING } from './weaponfx.js';
import { seasonHitFactor, seasonMarkTick, seasonOnKill, seasonVent, fireEncoreBurst, seasonMuzzleFx, seasonImpactFx } from './seasonfx.js';
import { ewBatByMelee } from './exoticweapons.js';
import { epReflect } from './enemyproj.js';

const _m = new THREE.Vector3();
const _imp = { x: 0, y: 1.5, z: 0, aoe: 0, color: 0xffffff };
const _hits = [];
const say = (g, P, cozy, horror, cls) => g.floatText(P.x, 3.8 + (P.gy || 0), P.z, Theme.idx ? horror : cozy, Theme.idx ? cls || 'grim' : 'cozy');

function clearTele(gun) {
  if (gun && gun._tele) { gun._tele.cancel(); gun._tele = null; }
}

// Once per frame on the player: timers for blade parry, projectile clash, split-echo cleaves, and dash-cut tracking.
export function meleePlayerTick(P, dt) {
  if (P.clashCd > 0) P.clashCd = Math.max(0, P.clashCd - dt);
  if (P.bladeParryCd > 0) P.bladeParryCd = Math.max(0, P.bladeParryCd - dt);
  if (P.bladeParryT > 0) {
    P.bladeParryT -= dt;
    if (P.bladeParryT <= 0) { P.bladeParryT = 0; P.bladeParryCd = Math.max(P.bladeParryCd || 0, 0.75); }
  }
  if (P._echo) {
    P._echo.t -= dt;
    if (P._echo.t <= 0) {
      const E = P._echo; P._echo = null;
      if (P.alive && E.gun) { E.gun._isEcho = true; runMelee(P, E.gun, E.dmg, E.crit); E.gun._isEcho = false; }
    }
  }
  if (!P.alive && P.guns) { clearTele(P.guns[0]); clearTele(P.guns[1]); P.meleeRush = null; }
  const dashing = P.dashT > 0;
  if (dashing && !P._wasDashM) P._dashId = (P._dashId || 0) + 1;
  P._wasDashM = dashing;
}

// Active movement step for a Skewer / PILE Bunker lane rush (called from Player.update movement block).
export function meleeRushStep(P, dt) {
  const R = P.meleeRush;
  if (!R) return;
  const g = P.game, fx = g.fx;
  if (!P.alive || P.dashT > 0 || P.leap) { P.meleeRush = null; return; }
  const step = Math.min(R.left, R.spd * dt);
  const ox = P.x, oz = P.z;
  P.x += R.sx * step; P.z += R.sz * step;
  P.vx = R.sx * R.spd; P.vz = R.sz * R.spd;
  P.heading = R.a; P.aim = R.a;
  R.left -= step;
  const arm = P.mech.arms[R.gun.side > 0 ? 0 : 1];
  if (arm) { arm.swing = Math.max(arm.swing, 0.52); arm.swStyle = 'thrust'; }

  for (let i = 0; i < g.world.obstacles.length; i++) {
    const o = g.world.obstacles[i];
    if (o.alive && o.hp !== undefined && !o.explosive && Math.abs(o.x - P.x) < o.hx + P.radius + 0.5 && Math.abs(o.z - P.z) < o.hz + P.radius + 0.5) {
      g.damageObstacle(o, 999);
    }
  }
  g.world.collide(P);
  const moved = Math.hypot(P.x - ox, P.z - oz);

  R.dustT -= dt;
  if (R.dustT <= 0) {
    R.dustT = 0.045;
    const rx = R.sz * 0.55, rz = -R.sx * 0.55;
    fx.skid(P.x + rx, P.z + rz, R.a, 0.26, 1.1);
    fx.skid(P.x - rx, P.z - rz, R.a, 0.26, 1.1);
    fx.dust(P.x, P.z, 2, 0.5, 2.4);
  }

  // Impale and bowl aside every hostile inside the wide charge lane as the frame rushes past.
  const hw = R.wid * 0.5, now = g.time || 0;
  for (let i = 0; i < g.enemyTargets.length; i++) {
    const t = g.enemyTargets[i];
    if (!t.alive || t.untargetable || R.hit.has(t)) continue;
    if (!(t.def && t.def.fly) && Math.abs((t.gy || 0) - (P.gy || 0)) > 2.2) continue;
    const dx = t.x - P.x, dz = t.z - P.z, tr = t.radius || 0.8;
    const u = dx * R.sx + dz * R.sz, perp = Math.abs(dx * R.sz - dz * R.sx);
    if (u < -1.1 || u > 2.4 + tr || perp > hw + tr * 0.65) continue;
    R.hit.add(t);
    strikeOne(P, R.gun, R.d, t, R.dmg, R.crit, R.sx, R.sz, 1, false, false, false, now);
    if (t.alive && t.knock) {
      const side = (dx * R.sz - dz * R.sx) >= 0 ? 1 : -1;
      t.knock(R.sx * 14 + R.sz * side * 8, R.sz * 14 - R.sx * side * 8);
    }
    P.meleeHit = (P.meleeHit || 0) + 1;
    if (R.gun.whiff) { R.gun.whiff = false; R.gun._whiffApplied = false; }
    else if (R.gun._whiffApplied && R.d.whiff) { R.gun._whiffApplied = false; R.gun.cd /= R.d.whiff; }
  }

  const stuck = step > 0.02 && moved < step * 0.35;
  if (stuck || R.left <= 0.01) {
    P.meleeRush = null;
    P.vx *= 0.45; P.vz *= 0.45;
    if (stuck) {
      fx.dust(P.x, P.z, 10, 0.65, 3.8);
      fx.shake(0.24);
      g.audio.play('land', { vol: 0.55, pitch: 0.9 });
    }
    if (P.mech.walker) P.mech.walker.reset(P.mech.root);
  }
}

export const hasBlade = (P) => !!(P && P.guns && ((P.guns[0] && P.guns[0].def.wk === 'blade') || (P.guns[1] && P.guns[1].def.wk === 'blade')));

export function meleeReady(gun) {
  const d = gun.def;
  if (d.wk === 'blade' && d.charge && d.hold && gun.charge > 0) return clamp(gun.charge / d.charge, 0, 1);
  return null;
}

// Per-frame hand logic before Gun.update's standard trigger path. True = handled here.
export function meleeTick(P, gun, dt, held, can) {
  const d = gun.def;
  if (d.wk !== 'blade') return false;
  if (gun.sawHotT > 0) gun.sawHotT = Math.max(0, gun.sawHotT - dt);
  const fresh = !!(held && !gun._mHeld);
  gun._mHeld = !!held;
  gun._mFresh = fresh;
  if (gun._quick && gun.cd > 0) { gun._quick = false; gun.cd *= 0.88; }
  if (!d.charge || !d.hold) return false;

  const g = P.game, H = d.hold, style = d.slam ? 'slam' : d.style || 'thrust', chgMul = (P.stats && P.stats.chargeMul) || 1;
  const rangeK = P.stats.rangeMul * (gun.fxRng || 1), splitK = P.ext && P.ext.split ? 1.25 : 1;

  if (held && can && gun.cd <= 0) {
    if (gun.charge === 0) g.audio.play('charge', { dur: d.charge / chgMul });
    gun.charge += dt * chgMul;
    const ck = clamp(gun.charge / d.charge, 0, 1), k = clamp((gun.charge - d.charge) / Math.max(0.05, H - d.charge), 0, 1);
    if (P.mech.cock) P.mech.cock(gun.side, style, ck);
    if (d.rush && P.mech) P.mech.dip = Math.max(P.mech.dip || 0, 0.22 * ck);

    // Live ground telegraph (enemy-style rush lane for Skewer, blast circle for Meat Mallet).
    if (d.rush) {
      const len = (d.rush.len + (d.rush.maxLen - d.rush.len) * k) * rangeK, wid = d.rush.wid * splitK;
      if (!gun._tele || gun._tele.dead) gun._tele = tele(g).lane(P.x, P.z, P.aim, len, wid, H, 'own', P);
      gun._tele.x = P.x; gun._tele.z = P.z; gun._tele.a = P.aim; gun._tele.len = len; gun._tele.wid = wid; gun._tele.t = Math.min(H * 0.96, gun.charge);
    } else if (d.slam) {
      const dist = d.slam.dist * rangeK, sr = d.slam.r * (1 + 0.16 * k) * (gun.fxAoe || 1) * ((P.stats && P.stats.aoeMul) || 1) * splitK;
      const sx = P.x + Math.sin(P.aim) * dist, sz = P.z + Math.cos(P.aim) * dist;
      if (!gun._tele || gun._tele.dead) gun._tele = tele(g).circle(sx, sz, sr, H, 'own', P);
      gun._tele.x = sx; gun._tele.z = sz; gun._tele.r = sr; gun._tele.t = Math.min(H * 0.96, gun.charge);
    }

    const m = P.mech.muzzle(gun.side, _m);
    if (Math.random() < dt * (32 + k * 48)) g.fx.glow.spawn(m.x + rand(-0.45, 0.45), m.y + rand(-0.45, 0.45), m.z + rand(-0.45, 0.45), 0, rand(0.2, 1.1), 0, 0.16, 0.12 + k * 0.08, 0.02, d.color, k > 0.5 ? 0xffffff : d.color, 0, 0, 0, 2.1);
    if (gun.charge >= d.charge && !gun.rdy) {
      gun.rdy = true;
      g.audio.play('beep', { pitch: 1.7, vol: 0.28 });
      g.fx.ring(m.x, m.z, 0.9, 0.28, 0.16, d.color, 1.9, m.y);
    }
    if (gun.charge >= H) releaseHold(P, gun, 1, style);
    return true;
  }
  if (gun.charge >= d.charge && can && gun.cd <= 0) {
    releaseHold(P, gun, clamp((gun.charge - d.charge) / Math.max(0.05, H - d.charge), 0, 1), style);
    return true;
  }
  clearTele(gun);
  if (gun.charge > 0 && P.mech.cock) P.mech.cock(gun.side, style, 0);
  gun.charge = 0;
  gun.rdy = false;
  return true;
}

function releaseHold(P, gun, k, style) {
  const d = gun.def, g = P.game;
  clearTele(gun);
  if (P.mech.cock) P.mech.cock(gun.side, style, 0);
  if (!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0))) P.addHeat(d.heat * (1 + 0.25 * k) * (gun.fxH || 1));
  const d0 = gun.fxD || 1;
  gun.fxD = d0 * (1 + 0.28 * k);
  gun._holdRel = true;
  gun._holdK = k;
  gun._fullHold = k >= 0.92;
  gun.fireOne();
  gun.fxD = d0;
  gun._holdRel = false;
  gun._fullHold = false;
  gun._holdK = 0;
  seasonVent(P, d);
  if (k >= 0.92 && !(gun._holdSay > g.time)) {
    gun._holdSay = g.time + 3.2;
    if (d.slam) say(g, P, 'Tenderised!', 'HEAVY SLAM', 'crit');
    else say(g, P, 'Coming through!', 'FULL CHARGE', 'crit');
  }
  gun.charge = 0;
  gun.rdy = false;
  gun.cd = 1 / gun.rate();
  gun._whiffApplied = !!gun.whiff;
}

// Timed blade parry check inside fxDamage (framefx.js). Pure close shockwave — spawns zero projectiles.
export function meleeParry(P, d, info, front) {
  if (!(P.bladeParryT > 0) || !front || (info.atk !== undefined && !info.parry)) return false;
  const g = P.game, fx = g.fx, sa = Math.sin(P.aim), ca = Math.cos(P.aim);
  P.bladeParryT = 0;
  P.bladeParryCd = 0.45;
  P.dashCd = 0;
  P.heat = Math.max(0, P.heat - 12);
  const px = P.x + sa * 1.3, pz = P.z + ca * 1.3;
  if (info.parry) {
    info.parried = true;
    info.reflect = Math.min(120, d * 1.6) * P.dmgMul();
  } else {
    const h = tele(g).cone(P.x, P.z, P.aim, 6.0, 0.95, 0.16, 'own', P);
    h.full = true;
    const retDmg = Math.min(110, d * 1.4) * P.dmgMul();
    for (let i = 0; i < g.enemyTargets.length; i++) {
      const t = g.enemyTargets[i];
      if (!t.alive || t.untargetable) continue;
      const dx = t.x - P.x, dz = t.z - P.z, dist = Math.hypot(dx, dz);
      if (dist > 6.0 + (t.radius || 0.8) || (dist > 1.2 && Math.abs(angDiff(P.aim, Math.atan2(dx, dz))) > 0.95)) continue;
      g.damage(t, retDmg, { x: t.x, z: t.z, y: 1.6, crit: true, dx: sa, dz: ca, kind: 'blade', wc: 'area' });
      if (t.alive && t.knock) t.knock(sa * 10, ca * 10);
    }
  }
  fx.ring(px, pz, 0.35, 3.2, 0.22, 0xffffff, 2.4, 1.5);
  fx.sparks(px, 1.6, pz, 10, 0xffe08a, 9);
  g.audio.play('clank', { vol: 0.55, pitch: 1.7 });
  g.audio.play('shield', { vol: 0.5, pitch: 1.6 });
  g.hitstop(0.045);
  say(g, P, 'Turned aside!', 'BLADE PARRY', 'crit');
  if (fx.feedback) fx.feedback('dodge', P, info, g);
  return true;
}

// Target-aware step: closes gaps smoothly and brakes when already in contact range so swings never skate through targets.
function stepToTarget(P, d, R, HA) {
  if (P.planted || P.leap || d.rush) return;
  const g = P.game, X = P.ext || {}, seek = !!X.homing;
  const scanR = R + 2.4 + (seek ? 1.8 : 0), scanA = Math.max(0.5, HA) + (seek ? 0.42 : 0.22);
  let best = null, bestD = scanR;
  for (let i = 0; i < g.enemyTargets.length; i++) {
    const t = g.enemyTargets[i];
    if (!t.alive || t.untargetable) continue;
    if (!(t.def && t.def.fly) && Math.abs((t.gy || 0) - (P.gy || 0)) > 2.2) continue;
    const dx = t.x - P.x, dz = t.z - P.z, dist = Math.hypot(dx, dz);
    if (dist > bestD) continue;
    if (dist > 1.2 && Math.abs(angDiff(P.aim, Math.atan2(dx, dz))) > scanA) continue;
    bestD = dist;
    best = t;
  }
  if (seek && best && bestD > 0.4) {
    const want = Math.atan2(best.x - P.x, best.z - P.z);
    P.aim += clamp(angDiff(P.aim, want), -0.26, 0.26);
  }
  const sa = Math.sin(P.aim), ca = Math.cos(P.aim);
  const spritzLunge = d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0) ? 1.25 : 1;
  const base = ((d.step !== undefined ? d.step : d.deflect ? 3.0 : d.line ? 4.8 : 9.5) + (d.lunge || 0)) * spritzLunge;
  if (best) {
    const stopD = d.tip ? d.tip.from + 0.6 : P.radius + (best.radius || 0.9) + 0.6;
    const gap = bestD - stopD;
    if (gap <= 0.25) {
      if (P.dashT <= 0) {
        const fwd = P.vx * sa + P.vz * ca;
        if (fwd > 1.5) { P.vx -= sa * fwd * 0.7; P.vz -= ca * fwd * 0.7; }
        P.vx += sa * 1.0; P.vz += ca * 1.0;
      }
      return;
    }
    const push = clamp(gap * 4.2, 2.0, base * (seek ? 1.2 : 1));
    P.vx += sa * push; P.vz += ca * push;
    if (d.lunge) g.fx.dust(P.x, P.z, 4, 0.4, 3);
    return;
  }
  const openPush = Math.min(base, d.lunge ? 8.5 + d.lunge * 0.5 : d.deflect ? 2.6 : d.line ? 4.0 : 6.5);
  P.vx += sa * openPush; P.vz += ca * openPush;
  if (d.lunge) g.fx.dust(P.x, P.z, 4, 0.4, 3);
}

// Shared per-target melee damage, riders, armour breach, status, and contact VFX.
function strikeOne(P, gun, d, t, baseDmg, crit, sa, ca, queueMul, fin, tipHit, flankHit, now) {
  const g = P.game, fx = g.fx, X = P.ext || {}, rd = d.rider || {}, sg = P.sg || {}, food = !g.horror;
  const C = d.combo, tr = t.radius || 0.8;
  let tdmg = baseDmg * queueMul;
  if (tipHit) tdmg *= d.tip.mul;
  if (flankHit) {
    tdmg *= d.flank || rd.flank;
    if (!(t._flkT > now)) { t._flkT = now + 0.45; fx.ring(t.x, t.z, 0.3, 1.4, 0.16, 0xffe08a, 1.8, 1.8); }
  }
  const mh = t.maxHp || (t.def && t.def.hp) || 0;
  if (sg.execute && mh && t.hp / mh < 0.3) { tdmg *= 1 + 0.25 * sg.execute; P.sigFire('execute', t.x, t.z, 0xff8a6a); }
  if (sg.shield_breaker && (t.isBoss || (t.def && (t.def.elite || t.def.boss)) || mh >= 350)) { tdmg *= 1 + 0.15 * sg.shield_breaker; P.sigFire('shield_breaker', t.x, t.z, 0xffd84a); }
  if (sg.armor_break && (crit || tipHit)) { t.shredT = Math.max(t.shredT || 0, 2 + sg.armor_break); P.sigFire('armor_break', t.x, t.z, 0xd8dce4); }
  if (sg.slow && Math.random() < 0.1 * sg.slow) { control(t, 'slow', 1.5); P.sigFire('slow', t.x, t.z, 0x7ad8ff); }
  if (sg.shakshuka_burn && now - (P._shakAt ?? -9) > 1.2 && Math.random() < 0.1 * sg.shakshuka_burn) { P._shakAt = now; g.zones.add({ x: t.x, z: t.z, r: 1.8, t: 3, type: 'burn', dmg: 18 }); P.sigFire('shakshuka_burn', t.x, t.z, 0xff7a2a); }
  if (sg.pearl_stun) { P.pearlN = (P.pearlN || 0) + 1; if (P.pearlN >= 12 - sg.pearl_stun * 2 && t.def && !t.static && now - (t._pearlAt ?? -9) > 3) { P.pearlN = 0; t._pearlAt = now; control(t, 'stun', 0.8); P.sigFire('pearl_stun', t.x, t.z, 0xffffff); } }
  if (rd.execute && mh && t.hp / mh < rd.execute) tdmg *= 2.5;
  const sf = seasonHitFactor(g, d.modId, t);
  tdmg *= sf.dmg;
  const crHit = crit || tipHit || (sf.crit > 0 && Math.random() < sf.crit);
  if (d.ap || rd.ap || X.pierce) t.apT = now + 0.18;

  const brSec = (d.breach || 0) + (gun._fullHold ? 2.2 : 0);
  if (brSec > 0 && g.tactics && g.tactics.breach && (t.arm === 'shield' || t.arm === 'plate' || (t.linkN || 0) > 0)) {
    g.tactics.breach(t, brSec);
  }

  const wasGuard = guardUp(t), wasAlive = t.alive;
  const wc = d.slam || d.rush ? 'heavy' : d.wc || 'area';
  g.damage(t, tdmg * P.stats.melee, { x: t.x, z: t.z, y: 1.6, crit: crHit, dx: sa, dz: ca, kind: 'blade', wc });

  if (fin && t.alive && t.burnT > 0) {
    g.damage(t, 36 * P.dmgMul(), { x: t.x, z: t.z, y: 1.6, dx: sa, dz: ca, kind: 'flame', wc: 'area' });
    fx.sparks(t.x, 1.6, t.z, 6, 0xff7a2a, 9);
  }

  if (d.status && t.alive) for (const k in d.status) inflict(g, t, k, d.status[k]);
  if (rd.status && t.alive) for (const k in rd.status) inflict(g, t, k, rd.status[k]);
  if (d.modMarkN && t.alive) seasonMarkTick(g, gun, d.modMarkN, t);
  if (rd.slow && t.alive) control(t, 'slow', rd.slow);
  if (rd.shred && t.alive) t.shredT = Math.max(t.shredT || 0, rd.shred);
  if (rd.weak && t.alive) t.weakT = Math.max(t.weakT || 0, rd.weak);

  const stunT = Math.max(d.stun || 0, rd.stun || 0, tipHit && d.tip.stun ? d.tip.stun : 0);
  if (stunT > 0 && t.alive && t.def && !t.static) control(t, 'stun', stunT);

  const shv = Math.max(d.shove || 0, fin && C && C.shove ? C.shove : 0, d.modKnock && d.modKnock > 1 ? 6 * (d.modKnock - 1) : 0);
  if (shv > 0 && !d.rush && t.alive && t.knock) t.knock(sa * shv, ca * shv);

  const wgt = clamp((tdmg * P.stats.melee) / 180, 0.15, 1.2);
  const hx = t.x - sa * Math.min(0.9, tr * 0.45), hz = t.z - ca * Math.min(0.9, tr * 0.45);
  if (fx.scar) fx.scar(t, hx, 1.5, hz);
  if (fx.hitFrame) fx.hitFrame(hx, 1.55, hz, 0.45 + wgt * 0.4, crHit || flankHit ? 0xfff0a0 : food ? 0xffffff : d.color, crHit || d.slam || d.rush ? 'burst' : food ? 'splat' : 'slash', crHit ? 0.1 : 0.08);
  fx.sparks(hx, 1.55, hz, 4 + Math.round(wgt * 4), tipHit || flankHit ? 0xffe08a : d.color, 7 + wgt * 4, sa, ca);
  if (wasAlive && !t.alive) seasonOnKill(g, d.modId, t);
  seasonImpactFx(g, d.modId, hx, 1.55, hz);
  P.onHit(t, crHit, true);
  return (wasGuard && !guardUp(t)) || (wasAlive && !t.alive);
}

// Execute a broad-area blade strike (or launch a Skewer charger rush).
export function runMelee(P, gun, dmg, crit) {
  const g = P.game, fx = g.fx, d = gun.def, now = g.time || 0;
  const X = P.ext || {}, rd = d.rider || {}, food = !g.horror, echo = !!gun._isEcho;
  const surgeCut = !!(gun._surgeCut || P.dashT > 0);
  gun._surgeCut = false;

  const G0 = P.guns[0], G1 = P.guns[1];
  if (!echo && gun === G0 && G1 && G1.def.wk === 'blade' && !G1.def.charge && G1.cd <= 0 && G1._mHeld && (!P.fx || P.fx.arm !== 'dualfire')) {
    G1.cd = 0.48 / G1.rate();
  }

  if (!echo && (gun._mFresh || gun._holdRel) && (P.bladeParryCd || 0) <= 0) P.bladeParryT = 0.18;

  const C = d.combo;
  let fin = false, encore = false;
  if (!echo && d.modEcho && ((gun._echoSw = (gun._echoSw || 0) + 1) % 3 === 0)) {
    encore = true;
    dmg *= 1.75;
  }
  if (C && !echo) {
    gun.cbN = now - (gun.cbAt ?? -9) <= C.win ? (gun.cbN || 0) + 1 : 1;
    gun.cbAt = now;
    fin = gun.cbN % C.n === 0;
    if (fin) dmg *= C.mul;
    else if (gun.cbN % C.n === 2) gun._quick = true;
  }
  if (gun.sawHotT > 0) dmg *= 1.25;

  const style = d.slam ? 'slam' : d.style || 'slash';
  gun.swDir = style === 'slash' ? (fin ? 1 : -(gun.swDir || -1)) : 1;
  P.mech.swing(gun.side, style, gun.swDir);
  if (d.deflect && P.mech.spin) P.mech.spin(gun.side, 32 * gun.swDir);

  const splitK = X.split ? 1.25 : 1;
  const rangeK = P.stats.rangeMul * (gun.fxRng || 1) * (fin && C && C.range ? C.range : 1) * splitK;
  const R = (d.range + (X.pierce ? 0.85 : 0)) * rangeK + 0.6 + P.armK('reach');
  const HA = Math.min(3.15, (d.arc || 1.25) * (fin && C && C.arc ? C.arc : 1) * (X.split ? 1.18 : 1));
  const laneWid = (d.laneWid || 3.0) * splitK;

  if (!echo) stepToTarget(P, d, R, HA);
  const sa = Math.sin(P.aim), ca = Math.cos(P.aim);

  // Tongs slap reverses hostile shots already in the sweep without creating extra bullets.
  if (P.armK('slap')) {
    for (let i = 0; i < g.proj.list.length; i++) {
      const p = g.proj.list[i];
      if (p.team !== 1 || p.dead) continue;
      const qx = p.x - P.x, qz = p.z - P.z;
      if (Math.hypot(qx, qz) < R + 1 && Math.abs(angDiff(P.aim, Math.atan2(qx, qz))) < HA + 0.2) {
        if (p.parryable) epReflect(g, p, P);
        else { p.team = 0; p.ang += Math.PI; p.vx = -p.vx * 1.4; p.vz = -p.vz * 1.4; p.speed = (p.speed || 16) * 1.4; p.life = Math.max(p.life, 0.9); p.dmg *= 1.5; }
      }
    }
  }
  if (P.armK('grab')) {
    for (let i = 0; i < g.enemyTargets.length; i++) {
      const t = g.enemyTargets[i];
      if (!t.alive || !t.knock) continue;
      const qx = t.x - P.x, qz = t.z - P.z, q = Math.hypot(qx, qz) || 1;
      if (q > R && q < R + 4.5 && Math.abs(angDiff(P.aim, Math.atan2(qx, qz))) < HA) {
        t.knock((-qx / q) * P.armK('grab') * 2, (-qz / q) * P.armK('grab') * 2);
        fx.beam(P.x, 1.5, P.z, t.x, 1.5, t.z, d.color, 0.08, 0.15, 2);
      }
    }
  }

  // Whirlwind deflect vs. timed clash across the broad sweep.
  if (d.deflect) {
    const clr = g.proj.clearArc(P.x, P.z, P.aim, R + 0.8, HA + 0.2);
    if (clr > 0) {
      P.heat = Math.max(0, P.heat - clr * 1.8);
      gun.sawHotT = 1.6;
      if (!(gun._sawSay > now)) { gun._sawSay = now + 3.2; say(g, P, 'Whipped clean!', 'DEFLECT SURGE', 'crit'); }
    }
  } else if (!echo && (gun._mFresh || gun._holdRel) && (P.clashCd || 0) <= 0) {
    let clashed = 0, reflected = 0;
    const cR = Math.min(R + 0.4, 6.2), cA = Math.max(0.65, HA);
    for (let i = 0; i < g.proj.list.length && clashed < 3; i++) {
      const p = g.proj.list[i];
      if (p.team !== 1 || p.dead) continue;
      const qx = p.x - P.x, qz = p.z - P.z, qd = Math.hypot(qx, qz);
      if (qd > cR || Math.abs(angDiff(P.aim, Math.atan2(qx, qz))) > cA) continue;
      clashed++;
      if (p.parryable && epReflect(g, p, P)) reflected++;
      else {
        p.dead = true; p.life = -1;
        fx.sparks(p.x, p.y, p.z, 6, 0xffe08a, 8);
        fx.ring(p.x, p.z, 0.2, 1.2, 0.16, 0xffffff, 2, p.y);
      }
    }
    if (clashed > 0) {
      P.clashCd = 0.55;
      P.dashCd = Math.max(0, P.dashCd - 0.25);
      g.audio.play('clank', { vol: 0.45, pitch: 1.65 });
      if (!(P._clSay > now)) { P._clSay = now + 2.6; say(g, P, reflected ? 'Back to the counter!' : 'Turned aside!', reflected ? 'RETURN TO SENDER' : 'CLASH', reflected ? 'crit' : undefined); }
    }
  }

  // Double Serving / Splitter Chamber echoes a second broad area slash instead of spawning projectiles.
  if (X.split && !echo && !d.rush && !P._echo) {
    P._echo = { t: 0.12, gun, dmg: dmg * 0.45, crit };
  }

  // Enemy-style Charger Rush (Skewer / PILE Bunker): marks the ground lane and charges the frame down it.
  if (d.rush) {
    const hk = gun._holdK || 0;
    const rushLen = (d.rush.len + (d.rush.maxLen - d.rush.len) * hk) * P.stats.rangeMul * (gun.fxRng || 1) * splitK;
    const rushWid = d.rush.wid * splitK, hw = rushWid * 0.5;
    const h = tele(g).lane(P.x, P.z, P.aim, rushLen, rushWid, 0.22, 'own', P);
    h.full = true;
    g.audio.play('dash', { vol: 0.75, pitch: 0.88 });
    fx.dust(P.x, P.z, 10, 0.6, 3.5);
    const hitSet = P._rushHit || (P._rushHit = new Set());
    hitSet.clear();
    let hit = 0, anyInLane = false, rewarded = false;
    for (let i = 0; i < g.enemyTargets.length; i++) {
      const t = g.enemyTargets[i];
      if (!t.alive || t.untargetable) continue;
      if (!(t.def && t.def.fly) && Math.abs((t.gy || 0) - (P.gy || 0)) > 2.2) continue;
      const dx = t.x - P.x, dz = t.z - P.z, tr = t.radius || 0.8;
      const u = dx * sa + dz * ca, perp = Math.abs(dx * ca - dz * sa);
      if (u >= -0.6 && u <= rushLen + tr && perp <= hw + tr * 0.65) anyInLane = true;
      if (u < -0.6 || u > R + tr || perp > hw + tr * 0.65) continue;
      hitSet.add(t);
      const brokeOrFell = strikeOne(P, gun, d, t, dmg, crit, sa, ca, 1, false, false, false, now);
      if (t.alive && t.knock) {
        const side = (dx * ca - dz * sa) >= 0 ? 1 : -1;
        t.knock(sa * 14 + ca * side * 7, ca * 14 - sa * side * 7);
      }
      if (!rewarded && brokeOrFell) { rewarded = true; P.dashCd = Math.max(0, P.dashCd - 0.35); P.energy = Math.min(P.maxEnergy, P.energy + 6); }
      hit++;
    }
    P.meleeHit = hit || (anyInLane ? 1 : 0);
    if (!P.planted && !P.leap) {
      P.meleeRush = { a: P.aim, sx: sa, sz: ca, spd: d.rush.spd || 32, left: rushLen, wid: rushWid, dmg, crit, gun, d, hit: hitSet, dustT: 0 };
    }
    const ex = P.x + sa * rushLen, ez = P.z + ca * rushLen;
    fx.beam(P.x + sa * 0.8, 1.4, P.z + ca * 0.8, ex, 1.4, ez, food ? 0xffd27a : d.color, rushWid * 0.24, 0.2, 2.2);
    fx.ring(P.x + sa * 1.4, P.z + ca * 1.4, 0.4, rushWid * 0.7, 0.2, 0xffffff, 2, 1.3);
    if (hit > 0) { g.hitstop(0.055); fx.shake(0.26); }
    return;
  }

  const hk = gun._holdK || 0;
  const slamDist = d.slam ? d.slam.dist * P.stats.rangeMul * (gun.fxRng || 1) : 0;
  const slamX = d.slam ? P.x + sa * slamDist : 0;
  const slamZ = d.slam ? P.z + ca * slamDist : 0;
  const slamR = d.slam ? d.slam.r * (1 + 0.16 * hk) * (gun.fxAoe || 1) * splitK : 0;
  const wgt = clamp((dmg * P.stats.melee) / 180, 0.15, 1.2);

  // Broad ground area flash (enemy-style circle, rectangular lane, or sweeping cone).
  if (d.slam) {
    const h = tele(g).circle(slamX, slamZ, slamR, 0.2, 'own', P);
    h.full = true;
  } else if (d.deflect || HA >= 2.9) {
    fx.ring(P.x, P.z, 0.55, R * 0.42, 0.14, food ? 0xffe058 : 0xffd84a, food ? 1.25 : 1.7, 1.15);
  } else if (d.line) {
    const h = tele(g).lane(P.x, P.z, P.aim, R, laneWid, 0.17, 'own', P);
    h.full = true;
  } else {
    const h = tele(g).cone(P.x, P.z, P.aim, R, HA, fin ? 0.2 : 0.15, 'own', P);
    h.full = true;
  }

  let hit = 0, firstHit = null, rewarded = false, anyTip = false, anyFlank = false;
  ewBatByMelee(P, P.aim, R, HA);
  _hits.length = 0;
  const halfLane = laneWid * 0.5;
  for (let i = 0; i < g.enemyTargets.length; i++) {
    const t = g.enemyTargets[i];
    if (!t.alive || t.untargetable) continue;
    if (!(t.def && t.def.fly) && Math.abs((t.gy || 0) - (P.gy || 0)) > 2.2) continue;
    const dx = t.x - P.x, dz = t.z - P.z, dist = Math.hypot(dx, dz), tr = t.radius || 0.8;
    const inSlam = !!(d.slam && Math.hypot(t.x - slamX, t.z - slamZ) <= slamR + tr * 0.65);
    const u = dx * sa + dz * ca, perp = Math.abs(dx * ca - dz * sa);
    const inLine = !!(d.line && u >= -0.5 && u <= R + tr && perp <= halfLane + tr * 0.5);
    const inArc = !d.line && !d.slam && dist <= R + tr * 0.65 && (dist <= 1.5 || Math.abs(angDiff(P.aim, Math.atan2(dx, dz))) <= HA + 0.06);
    if (!inSlam && !inLine && !inArc) continue;
    t._mu = u; t._md = dist;
    _hits.push(t);
  }
  if (d.line && _hits.length > 1) _hits.sort((a, b) => a._mu - b._mu);

  for (let i = 0; i < _hits.length; i++) {
    const t = _hits[i], dx = t.x - P.x, dz = t.z - P.z, dist = t._md;
    const qMul = d.line ? 1 + d.line * i : 1;
    if (d.line && i > 0) fx.ring(t.x, t.z, 0.25, 1.2 + i * 0.5, 0.2, d.color, 2, 1.5);
    const tipHit = !!(d.tip && dist >= d.tip.from * P.stats.rangeMul * (gun.fxRng || 1));
    if (tipHit) anyTip = true;
    const flk = d.flank || rd.flank;
    const fa = t.heading !== undefined ? t.heading : t.aim;
    const flankHit = !!(flk && fa !== undefined && dist > 0.01 && (-dx * Math.sin(fa) - dz * Math.cos(fa)) / dist < 0.3);
    if (flankHit) anyFlank = true;

    const brokeOrFell = strikeOne(P, gun, d, t, dmg, crit, sa, ca, qMul, fin, tipHit, flankHit, now);
    if (hit === 0) {
      _imp.x = t.x; _imp.y = 1.5; _imp.z = t.z; _imp.aoe = d.slam ? slamR : R * 0.45; _imp.color = d.color;
      wfx(d.id, 'impact', g, _imp);
    }
    if (!rewarded && brokeOrFell) {
      rewarded = true;
      P.dashCd = Math.max(0, P.dashCd - 0.35);
      P.energy = Math.min(P.maxEnergy, P.energy + 6);
    }
    if (!firstHit) firstHit = t;
    hit++;
  }
  P.meleeHit = hit;

  // Bouncy Peas / Ricochet extension chains an arc lash across nearby targets.
  if (X.bounce && firstHit) {
    let near = null, bd = 6.2;
    for (let i = 0; i < g.enemyTargets.length; i++) {
      const o = g.enemyTargets[i];
      if (o === firstHit || !o.alive || o.untargetable) continue;
      const q = Math.hypot(o.x - firstHit.x, o.z - firstHit.z) - (o.radius || 0.8);
      if (q < bd) { bd = q; near = o; }
    }
    if (near) {
      fx.beam(firstHit.x, 1.55, firstHit.z, near.x, 1.55, near.z, food ? 0xffe08a : d.color, 0.14, 0.18, 2.4);
      fx.sparks(near.x, 1.55, near.z, 4, d.color, 7);
      g.damage(near, dmg * P.stats.melee * 0.5, { x: near.x, z: near.z, y: 1.55, crit, dx: sa, dz: ca, kind: 'blade', wc: 'area' });
      P.onHit(near, crit, true);
    }
  }
  if (!echo && d.modBlast && !d.slam) {
    const bx = P.x + sa * Math.min(R * 0.7, 3.8), bz = P.z + ca * Math.min(R * 0.7, 3.8), br = d.modBlast * ((P.stats && P.stats.aoeMul) || 1);
    g.explode(bx, bz, br, dmg * P.stats.melee * 0.32, 0, { y: 1.3, color: d.color, crit, silent: true });
    fx.ring(bx, bz, 0.3, br, 0.2, 0xffffff, 1.9, 1.1);
  }
  if (!echo && d.modRicochet) {
    g.proj.spawn({ team: 0, kind: 'bullet', x: P.x + sa * 1.1, y: 1.45, z: P.z + ca * 1.1, ang: P.aim, speed: 30, life: 11 / 30, dmg: dmg * P.stats.melee * 0.48, bounce: 1, chain: 1, wid: 0.18, len: 0.9, color: d.color, crit, style: d.id, modId: d.modId });
  }
  if (!echo && encore) {
    const ex0 = d.slam ? slamX : P.x + sa * Math.min(R * 0.65, 3.6), ez0 = d.slam ? slamZ : P.z + ca * Math.min(R * 0.65, 3.6);
    fireEncoreBurst(g, ex0, 1.4, ez0, dmg * P.stats.melee * 0.35, crit);
  }
  if (!echo && d.modId) seasonMuzzleFx(g, d, P.x + sa * 1.6, 1.5, P.z + ca * 1.6, P.aim, encore);

  if (hit > 0 && d.dashRefund && surgeCut && P._pokeDash !== (P._dashId || 0)) {
    P._pokeDash = P._dashId || 0;
    P.dashCd = Math.max(0, P.dashCd * (1 - d.dashRefund));
    P.energy = Math.min(P.maxEnergy, P.energy + 10);
    fx.ring(P.x, P.z, 0.35, 2.4, 0.2, 0xffffff, 2, 0.9);
    if (!(gun._rfSay > now)) { gun._rfSay = now + 2.4; say(g, P, 'Quick step!', 'LUNGE RESET', 'crit'); }
  }

  if (fin && hit > 0 && !(gun._cbSay > now)) { gun._cbSay = now + 2.0; say(g, P, 'Wide slice!', 'WIDE CLEAVE', 'crit'); }
  else if (anyTip && !(gun._tipSay > now)) { gun._tipSay = now + 1.8; g.audio.play('crit', { vol: 0.55, pitch: 1.45 }); say(g, P, 'Right on the tip!', 'SWEET SPOT', 'crit'); }
  else if (anyFlank && !(gun._flkSay > now)) { gun._flkSay = now + 2.2; g.audio.play('crit', { vol: 0.5, pitch: 1.25 }); say(g, P, 'Round the side!', 'BACKSTAB', 'crit'); }

  if (d.slam && g.wreckArea) g.wreckArea(slamX, slamZ, slamR, 260, P);
  else {
    for (let i = 0; i < g.world.obstacles.length; i++) {
      const o = g.world.obstacles[i];
      if (!o.alive || o.hp === undefined || (o.vehicle && o.vehicle._asTarget)) continue;
      if (Math.hypot(Math.max(0, Math.abs(o.x - P.x) - o.hx), Math.max(0, Math.abs(o.z - P.z) - o.hz)) >= R) continue;
      if (!d.deflect && Math.abs(angDiff(P.aim, Math.atan2(o.x - P.x, o.z - P.z))) > HA + 0.25) continue;
      g.damageObstacle(o, dmg);
    }
  }

  // Broad area VFX: ground slam shockwaves, rectangular column cleaves, lances, whips, and curved crescent blade smears.
  const SW = SWING[d.id], mk = SW && food;
  const col = fin ? 0xffe89a : mk ? SW.c : d.color;
  const dir = (gun.swDir || 1) * (gun.side || 1);
  if (d.slam) {
    fx.ring(slamX, slamZ, 0.5, slamR, 0.3, food ? 0xffe08a : d.color, 2.2, 0.2);
    fx.ring(slamX, slamZ, slamR * 0.4, slamR * 1.15, 0.36, 0xffffff, 1.6, 0.45);
    if (fx.shockDome) fx.shockDome(slamX, 0.08 + (P.gy || 0), slamZ, slamR * 1.04, 0.28, food ? 0xffe08a : d.color, food ? 1.55 : 2.2, false);
    if (fx.crown) fx.crown(slamX, 0.08 + (P.gy || 0), slamZ, slamR * 0.72, 0.85, 0.3, 0xffffff, col, food ? 1.6 : 2.4);
    if (fx.hitFrame) fx.hitFrame(slamX, 0.8 + (P.gy || 0), slamZ, 1.05 + slamR * 0.32, 0xffffff, 'starburst', 0.09);
    for (let k = 0; k < 6; k++) {
      const ka = P.aim + (k / 6) * Math.PI * 2 + 0.26;
      fx.beam(slamX, 0.14 + (P.gy || 0), slamZ, slamX + Math.sin(ka) * slamR * 0.95, 0.14 + (P.gy || 0), slamZ + Math.cos(ka) * slamR * 0.95, k % 2 ? 0xffffff : col, 0.09, 0.2, food ? 1.55 : 2.3);
    }
    if (fx.slashArc) fx.slashArc(P.x, 0.55, P.z, P.aim, slamR * 0.95, { wide: 1.08, reach: 0.98, spin: 0, tilt: 0, T: 0.18, color: col, k: food ? 1.55 : 2.4 });
    if (fx.burst) fx.burst(food ? 'crumb' : 'shard', slamX, 0.4, slamZ, 10, food ? [0xf5c86a, 0xfff8ec] : [d.color, 0xffffff], { speed: 7, up: 6, life: 0.68, size: 0.24, grav: 15, bounce: 1 });
    impact(g, slamX, slamZ, slamR * 0.6, { heavy: true });
    fx.dust(slamX, slamZ, 10, 0.48, slamR * 0.8);
    g.audio.play('land', { vol: 0.55, pitch: 0.85 });
    g.audio.play('thump', { vol: 0.5, pitch: 0.9 });
  } else if (d.line) {
    const rx = ca * halfLane * 0.82, rz = -sa * halfLane * 0.82;
    const ex = P.x + sa * R, ez = P.z + ca * R;
    if (fx.slashArc) {
      fx.slashArc(P.x + sa * (R * 0.35), 1.4, P.z + ca * (R * 0.35), P.aim, R * 0.68, { wide: (laneWid / Math.max(1, R)) * 1.28, reach: 1.02, spin: 0, tilt: 0, T: 0.16, color: col, k: mk ? SW.k * 1.2 : 2.3 });
      fx.slashArc(P.x + sa * (R * 0.25), 1.55, P.z + ca * (R * 0.25), P.aim, R * 0.78, { wide: 0.55, reach: 1.05, spin: 0.35, tilt: 1.48, T: 0.15, c0: 0xffffff, color: col, k: mk ? 1.65 : 2.5 });
    }
    fx.beam(P.x + sa * 0.9, 1.4, P.z + ca * 0.9, ex, 1.4, ez, col, laneWid * 0.16, 0.16, mk ? SW.k : 1.8);
    fx.beam(P.x + rx, 1.32, P.z + rz, ex + rx, 1.32, ez + rz, 0xffffff, 0.11, 0.14, 1.7);
    fx.beam(P.x - rx, 1.32, P.z - rz, ex - rx, 1.32, ez - rz, 0xffffff, 0.11, 0.14, 1.7);
    if (fx.hitFrame) fx.hitFrame(ex, 1.4, ez, 0.85, 0xffffff, 'nova', 0.07);
    if (fx.burst) fx.burst(food ? 'seed' : 'sliver', P.x + sa * (R * 0.6), 1.4, P.z + ca * (R * 0.6), 7, food ? [0xd8442f, 0x8fd05a, 0xffe08a] : [0xffffff, d.color], { speed: 6, up: 3.2, life: 0.48, size: 0.2, grav: 11, dirx: sa, dirz: ca, along: food ? 0 : 1 });
    for (let u = 2.2; u < R; u += 2.6) fx.dust(P.x + sa * u, P.z + ca * u, 2, 0.35, halfLane * 0.65);
  } else if (d.id === 'w_lash') {
    const segN = 7, px = -ca, pz = sa;
    let ax = P.x + sa * 0.9, az = P.z + ca * 0.9;
    for (let i = 1; i <= segN; i++) {
      const u = i / segN, wv = Math.sin(u * Math.PI * 2.4) * (1 - u * 0.5) * 0.82 * dir;
      const bx = P.x + sa * (0.9 + (R - 0.9) * u) + px * wv, bz = P.z + ca * (0.9 + (R - 0.9) * u) + pz * wv;
      fx.beam(ax, 1.42, az, bx, 1.42, bz, i === segN ? 0xffffff : col, 0.19 * (1.18 - u * 0.55), 0.16, g.horror ? 2.6 : 1.65);
      ax = bx; az = bz;
    }
    if (fx.slashArc) fx.slashArc(P.x + sa * (R * 0.38), 1.42, P.z + ca * (R * 0.38), P.aim, R * 0.64, { wide: 0.52, reach: 1.05, spin: dir * 1.25, tilt: 0.18 * dir, T: 0.15, color: col });
    const tx = P.x + sa * R, tz = P.z + ca * R;
    if (fx.hitFrame) fx.hitFrame(tx, 1.42, tz, anyTip ? 1.15 : 0.78, anyTip ? 0xffe08a : 0xffffff, anyTip ? 'starburst' : 'nova', 0.08);
    fx.ring(tx, tz, 0.18, anyTip ? 1.65 : 1.05, 0.16, anyTip ? 0xffe08a : 0xffffff, 2.2, 1.42);
  } else if (d.id === 'w_poke' || d.id === 'w_lance') {
    const isLance = d.id === 'w_lance', px = -ca, pz = sa;
    for (const sgn of isLance ? [0] : [-0.28, 0.28]) {
      const ox = P.x + px * sgn, oz = P.z + pz * sgn;
      if (fx.streak) fx.streak(ox + sa * R * 0.96, 1.45, oz + ca * R * 0.96, P.aim + Math.PI, R * 0.95, isLance ? 0.52 : 0.26, col, g.horror ? 2.5 : 1.65);
    }
    for (const mu of isLance ? [0.42, 0.76] : [0.62]) {
      fx.ring(P.x + sa * R * mu, P.z + ca * R * mu, 0.15, isLance ? 1.2 : 0.85, 0.14, 0xffffff, 1.85, 1.45);
    }
    if (fx.hitFrame) fx.hitFrame(P.x + sa * R, 1.45, P.z + ca * R, isLance ? 0.9 : 0.68, 0xffffff, 'nova', 0.07);
    if (fx.slashArc) fx.slashArc(P.x, 1.44, P.z, P.aim, R * 0.96, { wide: isLance ? 0.54 : 0.4, reach: 1.06, spin: 0, tilt: 0, T: 0.12, color: col });
  } else if (HA > 2) {
    // 360° outward yellow slash fan (w_whisk)
    const nS = 6, stepA = (Math.PI * 2) / nS;
    gun._whkA = ((gun._whkA || 0) + 0.52) % 6.283;
    const c0 = food ? 0xfff066 : 0xfff48a, c1 = food ? 0xffb818 : 0xffc824;
    for (let i = 0; i < nS; i++) {
      const a = P.aim + i * stepA + (i ? gun._whkA * 0.45 : 0), sx = Math.sin(a), cz = Math.cos(a);
      const y = 1.18 + (i % 2) * 0.16;
      if (fx.slashArc) {
        fx.slashArc(P.x + sx * 0.5, y, P.z + cz * 0.5, a, R * 0.42, { wide: 0.44, reach: 0.86, r0: 0.48, vx: sx * R * 2.95, vz: cz * R * 2.95, spin: dir * 0.28, tilt: dir * 0.08 * (i % 2 ? 1 : -1), T: 0.22, c0, color: c1, k: food ? 1.18 : 1.75 });
      }
      if (fx.spr) {
        fx.spr('crescent', P.x + sx * 1.1, y + 0.05, P.z + cz * 1.1, sx * R * 3.35, 0.2, cz * R * 3.35, 0.22, 0.44, 0.26, 0xfff066, 0xffb418, 0, 0.9, { along: 1, keep: 1, k: food ? 1.28 : 1.95 });
        const a2 = a + stepA * 0.5, s2 = Math.sin(a2), c2 = Math.cos(a2);
        fx.spr('sliver', P.x + s2 * 1.0, y, P.z + c2 * 1.0, s2 * R * 3.5, rand(-0.15, 0.5), c2 * R * 3.5, 0.2, 0.38, 0.16, 0xfff48a, 0xffbe1e, 0, 1.0, { along: 1, keep: 1, k: food ? 1.32 : 2.1 });
      }
    }
  } else {
    // Sweeping curved crescent blade smears (w_blade, w_slicer, etc.) with triple-wave finisher & echo
    const isSlicer = d.id === 'w_slicer';
    const tilt = isSlicer ? dir * 0.38 : dir * 0.14;
    if (fx.slashArc) {
      fx.slashArc(P.x, 1.44, P.z, P.aim, R * (fin ? 1.1 : 1.0), { wide: clamp(HA * 0.96, 0.58, 1.32) * (fin ? 1.22 : 1), reach: fin ? 1.1 : 1.0, spin: dir * (isSlicer ? 1.7 : 1.4), tilt, T: fin ? 0.21 : 0.15, color: col, k: mk ? SW.k * 1.22 : 2.6 });
      fx.slashArc(P.x, 1.4, P.z, P.aim - dir * 0.16, R * 0.82, { wide: clamp(HA * 0.84, 0.48, 1.12), reach: 0.85, spin: dir * 1.25, tilt: isSlicer ? -tilt : tilt * 0.5, T: 0.13, color: 0xffffff, k: 1.65 });
      if (fx.later) {
        const px0 = P.x, pz0 = P.z, a0 = P.aim;
        fx.later(0.042, () => fx.slashArc(px0, 1.48, pz0, a0 + dir * 0.22, R * (fin ? 1.14 : 0.92), { wide: clamp(HA * 0.9, 0.5, 1.2), reach: 0.95, spin: dir * 1.1, tilt, T: 0.12, c0: col, color: col, k: mk ? 1.25 : 1.9 }));
      }
    }
    if (fin) {
      if (fx.shockDome) fx.shockDome(P.x + sa * (R * 0.35), 0.12 + (P.gy || 0), P.z + ca * (R * 0.35), R * 0.82, 0.22, col, food ? 1.45 : 2.1, false);
      if (fx.hitFrame) fx.hitFrame(P.x + sa * (R * 0.65), 1.45, P.z + ca * (R * 0.65), 1.05, 0xffffff, 'starburst', 0.09);
      if (fx.burst) fx.burst(food ? 'honey_drip' : 'flame_lick', P.x + sa * (R * 0.65), 1.42, P.z + ca * (R * 0.65), 9, [0xffffff, col], { speed: 7.5, up: 3.8, life: 0.52, size: 0.24, grav: 11, dirx: sa, dirz: ca, along: 1, bounce: 1 });
    } else if (isSlicer && fx.burst) {
      fx.burst('crescent', P.x + sa * (R * 0.65), 1.42, P.z + ca * (R * 0.65), 5, [0xffffff, col], { speed: 6, up: 2.4, life: 0.4, size: 0.22, grav: 6, dirx: sa, dirz: ca, keep: 1 });
    }
    if (d.rate <= 2.4 || fin) {
      for (let i = 0; i < 3; i++) {
        const a = P.aim + rand(-HA, HA), r = rand(R * 0.35, R * 0.92);
        fx.dust(P.x + Math.sin(a) * r, P.z + Math.cos(a) * r, 1, 0.35, 1.1);
      }
    }
  }
  if (g.horror || !SW) fx.light(P.x + sa * 2.4, 2, P.z + ca * 2.4, d.color, 3.5, 0.12);
  if (hit > 0) {
    if (hit > 1 || wgt > 0.65 || fin) g.audio.play('hit', { vol: clamp(0.35 + wgt * 0.35, 0.35, 0.8), pitch: fin || d.slam ? 0.8 : 1.15 });
    g.hitstop(clamp(0.032 + wgt * 0.035 + (fin || d.slam ? 0.018 : 0), 0.03, 0.085));
    fx.shake(clamp(0.14 + wgt * 0.16 + (fin || d.slam ? 0.1 : 0), 0.14, 0.38));
  } else if (d.slam) {
    fx.shake(0.24);
  }
}
