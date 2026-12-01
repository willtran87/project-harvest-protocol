// @ts-check
// Weapon mechanics that live in the hand rather than in the shot: how a trigger is timed and what a pull does. Each is
// switched on by a field of the weapon's entry in mech/parts.js (so the card, the sim and the fight read the same numbers):
//   tracer { n, mul }               every n-th round is a heavier one
//   mag { n, reload, win:[a,b], bonus }  a magazine; pull the trigger again inside the window of the reload (shares a..b of
//                                   it) and it finishes at once and the next magazine hits `bonus` times as hard
//   over { t, mul, heat }           a charged weapon may be held past its charge, up to t seconds, for up to `mul` damage
//   pins (a rider)                  needles stay in the target; letting go of the trigger sets them all off (combat.popPins)
//   focus                           a lobbed ring: the first toss of a pull is the ring, tosses while the trigger stays held all land on one spot
//   still { t, dmg, aoe }           standing still for t seconds grows the shell's damage and blast
//   dashMul                         fired during or just after a dash: that much damage
//   pin                             a spun-up rotary slows what it hits
//   ramp { per, max, burn }         a beam held on one target grows by `per` a second up to +max; at the top it sets it alight
//   fork { n, r, k }                a beam jumps to n more hostiles within r of the first for share k each
//   status { ... }                  what a beam's touch applies (status.js)
//   vent { t, dmg, aoe, burn }      pressure: t seconds of steady fire, then letting go sends a fused fireball to the cursor
// A straight shot never leaves while the arms are still swinging onto the aim point (Gun.aimed, player.js): it waits.
// Arm sets (framefx.js) re-time only plain triggers (no charge, burst or spin): a weapon with a magazine or a hold of its own
// here is still plain to them, and both apply (a charge arm banks shots out of the magazine; a fan arm cuts its recovery).
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { clamp, rand } from '../core/util.js';
import { inflict } from './status.js';
import { rmTick, rmReady } from './rangedmech.js';
import { seasonVent } from './seasonfx.js';
import { ewGunTick, ewReady } from './exoticweapons.js';

const war = () => Theme.idx === 1;
const say = (g, P, cozy, horror, cls) => g.floatText(P.x, 3.8 + (P.gy || 0), P.z, Theme.idx ? horror : cozy, Theme.idx ? cls || 'grim' : 'cozy');

// Every frame, before the trigger is read. True = the hand is busy (reloading): no shot this frame.
export function wmTick(P, gun, dt, held, can) {
  const d = gun.def, g = P.game;
  const fresh = held && !gun.wmHeld; gun.wmHeld = held;
  if (!held) gun.heldN = 0;
  if (d.rider && d.rider.pins) { // let go: the needles go off
    gun.idleT = held && can ? 0 : (gun.idleT || 0) + dt;
    if (gun.idleT >= d.rider.pins.release && !gun.popped) { gun.popped = true; g.proj.popPins(); }
    if (held && can) gun.popped = false;
  }
  if (d.vent) { // pressure: steady fire builds it; let go once it is up and a fireball goes to the cursor
    const V = d.vent;
    if (held && can) { gun.press = (gun.press || 0) + dt; if (gun.press >= V.t && !gun.pressCue) { gun.pressCue = true; g.audio.play('lock', { pitch: 1.35, vol: 0.3 }); const m = P.mech.muzzle(gun.side, _m); g.fx.ring(m.x, m.z, 1.4, 0.3, 0.2, d.color, 2, m.y); } }
    else { if (gun.press >= V.t && can) vent(P, gun, d, V); gun.press = 0; gun.pressCue = false; }
  }
  if (fresh && d.lob && d.lob.detonate && g.proj && g.proj.detonateLob && g.proj.detonateLob(d.id)) {
    g.audio.play('lock', { pitch: 1.5, vol: 0.36 });
    return true;
  }
  if (ewGunTick(P, gun, dt, held, can, fresh)) return true;
  if (rmTick(P, gun, dt, held, can, fresh)) return true;
  if (d.lobCharge) {
    const LC = d.lobCharge, chgMul = (P.stats && P.stats.chargeMul) || 1;
    if (held && can && gun.cd <= 0) {
      if (!gun._lcOn) { gun._lcOn = true; gun.lobChg = 0; gun.lobHold = 0; g.audio.play('charge', { dur: LC.t / chgMul, vol: 0.35 }); }
      gun.lobChg = Math.min(LC.t, (gun.lobChg || 0) + dt * chgMul);
      const k = clamp(gun.lobChg / LC.t, 0, 1), m = P.mech.muzzle(gun.side, _m);
      if (P.mech.cock) P.mech.cock(gun.side, 'slam', k * 0.72);
      if (Math.random() < dt * (28 + k * 48)) g.fx.glow.spawn(m.x + rand(-0.45, 0.45), m.y + rand(-0.45, 0.45), m.z + rand(-0.45, 0.45), 0, rand(0.2, 1), 0, 0.14, 0.12 + k * 0.08, 0.02, d.color, k > 0.5 ? 0xffffff : d.color, 0, 0, 0, 2);
      if (k >= 1) {
        if (!gun._lcFull) { gun._lcFull = true; g.audio.play('lock', { pitch: 1.3, vol: 0.32 }); g.fx.ring(m.x, m.z, 0.9, 0.3, 0.16, d.color, 1.9, m.y); }
        gun.lobHold = (gun.lobHold || 0) + dt;
        if (gun.lobHold >= 0.35 && gun.aimed()) releaseLob(P, gun, 1);
      }
      return true;
    }
    if (gun._lcOn && can && gun.cd <= 0) {
      releaseLob(P, gun, gun.lobChg < 0.14 ? 0 : clamp((gun.lobChg || 0) / LC.t, 0, 1));
      return true;
    }
    if (gun._lcOn && P.mech.cock) P.mech.cock(gun.side, 'slam', 0);
    gun._lcOn = false; gun._lcFull = false; gun.lobChg = 0; gun.lobHold = 0;
    return true;
  }
  const M = d.mag; if (!M) return false;
  if (gun.mag === undefined) gun.mag = M.n;
  if (gun.reloadT > 0) {
    const k = 1 - gun.reloadT / M.reload, inWin = k >= M.win[0] && k <= M.win[1];
    if (inWin && !gun.winCue) { gun.winCue = true; g.audio.play('reloadWin', { vol: 0.38 }); const m = P.mech.muzzle(gun.side, _m); g.fx.ring(m.x, m.z, 1.3, 0.3, M.reload * (M.win[1] - M.win[0]), war() ? d.color : 0xffffff, 2, m.y); }
    if (fresh && !gun.tried) {
      gun.tried = true;
      if (inWin) { gun.reloadT = 0; gun.magK = M.bonus; seasonVent(P, d); say(g, P, 'Topped up just right!', 'PERFECT RELOAD', 'crit'); g.audio.play('reloadOk', { vol: 0.5 }); const m = P.mech.muzzle(gun.side, _m); g.fx.ring(m.x, m.z, 0.2, 2, 0.25, 0xffffff, 2.2, m.y); g.fx.sparks(m.x, m.y, m.z, 8, d.color, 8); }
      else { gun.reloadT += M.fumble || 0.3; say(g, P, 'Fumbled it', 'FUMBLED'); g.audio.play('fumble', { vol: 0.45 }); }
    }
    if (gun.reloadT > 0) { gun.reloadT -= dt * (P.bk && P.bk.chronoT > 0 ? 1.4 : 1); if (gun.reloadT > 0) return true; }
    gun.mag = M.n; gun.reloadT = 0; gun.cd = Math.min(gun.cd, 0);
    seasonVent(P, d);
    g.audio.play('click', { vol: 0.4, pitch: 1.2 });
  }
  return false;
}
const _m = new THREE.Vector3();

// The built-up pressure goes as one fused fireball to the cursor: a wide blast that sets everything in it alight.
function vent(P, gun, d, V) {
  const g = P.game, S = P.stats, m = P.clearMuzzle(P.mech.muzzle(gun.side, _m)), ang = P.fireAngle(m), sp = 24;
  const dist = clamp(Math.hypot(P.aimPoint.x - m.x, P.aimPoint.z - m.z), 4, d.range * S.rangeMul * (S.beamMul || 1));
  g.proj.spawn({ team: 0, kind: 'shell', x: m.x, y: m.y, z: m.z, ang, speed: sp, life: dist / sp, dmg: V.dmg * P.dmgMul() * (S.splashMul || 1), aoe: V.aoe * (S.aoeMul || 1), wid: 0.55, len: 0.7, r: 0.45, color: war() ? 0xff7a2a : d.color, style: d.id, heavy: true, status: { burn: V.burn } }); // a red chili (market) / an orange fireball (war): combat.js FOOD / WAR / TRAILS w_chili
  P.addHeat(d.heat * 6 * (gun.fxH || 1));
  g.fx.muzzle(m.x, m.y, m.z, ang, d.color, 2); g.fx.ring(m.x, m.z, 0.3, 2.2, 0.22, d.color, 2, m.y); P.mech.kick(gun.side, 1.4);
  g.audio.play('cannon', { wid: d.id, dmg: V.dmg });
  if (!(gun.ventSay > g.time)) { gun.ventSay = g.time + 5; say(g, P, 'Hot hiccup!', 'VENT', 'crit'); }
}

// A shot has just left a magazine weapon.
export function wmSpent(P, gun) {
  if (P.bk && P.bk.autoloadT > 0) return; // Belted Overdrive (Sushi Conveyor): shots consume zero magazine ammo!
  const M = gun.def.mag; if (!M) return;
  if (gun.mag === undefined) gun.mag = M.n;
  if (--gun.mag <= 0) { gun.reloadT = M.reload; gun.tried = false; gun.winCue = false; gun.magK = 1; P.game.audio.play('click', { vol: 0.5, pitch: 0.7 }); }
}

// Damage factor for the shot about to be fired, and its cue. surge: the frame has just come out of a dash.
export function wmShot(P, gun, d, m, surge) {
  const g = P.game; let k = 1;
  if (d.tracer && gun.shotN % d.tracer.n === 0) { k *= d.tracer.mul; gun.heavyShot = true; g.fx.ring(m.x, m.z, 0.15, 0.9, 0.12, war() ? 0xffffff : 0xffe08a, 1.8, m.y); } else gun.heavyShot = false;
  if (d.mag && gun.magK > 1) k *= gun.magK;
  if (d.dashMul && (surge || P.dashT > 0)) { k *= d.dashMul / (surge ? 1.35 : 1); g.fx.ring(m.x, m.z, 0.3, 2.2, 0.2, d.color, 2.2, m.y); if (!(gun.dashSay > g.time)) { gun.dashSay = g.time + 3; say(g, P, 'Running start!', 'RUNNING CUT', 'crit'); } }
  if (d.still) { const s = clamp((P.stillT || 0) / d.still.t, 0, 1); k *= 1 + d.still.dmg * s; gun.stillK = s; if (s >= 1 && !(gun.stillSay > g.time)) { gun.stillSay = g.time + 6; say(g, P, 'Dug in: bigger helpings', 'EMPLACED: FULL CHARGE'); } }
  return k;
}

// A charged weapon that can be held past its charge (the rail). True = handled here.
export function wmCharge(P, gun, dt, held, can) {
  const d = gun.def, O = d.over, g = P.game, chgMul = (P.stats && P.stats.chargeMul) || 1;
  if (!O) return false;
  if (held && can && gun.cd <= 0) {
    if (gun.charge === 0) g.audio.play('charge', { dur: O.t / chgMul });
    gun.charge += dt * chgMul;
    const m = P.mech.muzzle(gun.side, _m), k = clamp((gun.charge - d.charge) / (O.t - d.charge), 0, 1);
    if (Math.random() < dt * (40 + k * 60)) g.fx.glow.spawn(m.x + rand(-0.6, 0.6), m.y + rand(-0.6, 0.6), m.z + rand(-0.6, 0.6), 0, 0, 0, 0.12, 0.12 + k * 0.1, 0.02, d.color, k > 0.5 ? 0xffffff : d.color, 0, 0, 0, 2.2);
    if ((gun._aimLineT = (gun._aimLineT || 0) - dt) <= 0) {
      gun._aimLineT = 0.05;
      const ang = P.fireAngle(m), len = d.range * ((P.stats && P.stats.rangeMul) || 1);
      const dist = g.world.rayHit(m.x, m.z, Math.sin(ang), Math.cos(ang), len);
      g.fx.beam(m.x, 0.22 + (P.gy || 0), m.z, m.x + Math.sin(ang) * dist, 0.22 + (P.gy || 0), m.z + Math.cos(ang) * dist, war() ? d.color : 0xffffff, 0.03 + k * 0.045, 0.06, 1.3);
    }
    if (gun.charge >= d.charge && !gun.rdy) { gun.rdy = true; g.audio.play('lock', { pitch: 1.2, vol: 0.3 }); g.fx.ring(m.x, m.z, 0.9, 0.3, 0.15, d.color, 1.8, m.y); }
    if (gun.charge >= O.t && gun.aimed()) release(P, gun, 1);
  } else if (gun.charge >= d.charge && can && gun.cd <= 0) { if (gun.aimed()) release(P, gun, clamp((gun.charge - d.charge) / (O.t - d.charge), 0, 1)); } // (a let-go while the arms swing fires once they are round)
  else { gun.charge = 0; gun.rdy = false; }
  return true;
}
function release(P, gun, k) {
  const d = gun.def, O = d.over, g = P.game;
  if (!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0))) P.addHeat(d.heat * (1 + (O.heat - 1) * k) * (gun.fxH || 1));
  const d0 = gun.fxD || 1; gun.fxD = d0 * (1 + (O.mul - 1) * k); gun.overK = k; gun.fireOne(); gun.fxD = d0; gun.overK = 0;
  seasonVent(P, d);
  if (k >= 0.99) { say(g, P, 'Extra strong!', 'OVERCHARGED', 'crit'); g.fx.shake(0.2); }
  gun.charge = 0; gun.rdy = false; gun.cd = 1 / gun.rate();
}

// A beam's tick on the target it is touching (ten a second). Returns the damage factor for this tick.
export function wmBeamK(gun, d, t) {
  const R = d.ramp; if (!R) return 1;
  if (gun.rampE !== t) { gun.rampE = t; gun.ramp = 0; }
  gun.rampAt = 0;
  return 1 + (gun.ramp || 0);
}
export function wmBeam(P, gun, d, t, dealt, m, crit) {
  const g = P.game, fx = g.fx;
  if (d.ramp) {
    const R = d.ramp, was = gun.ramp || 0; gun.ramp = Math.min(R.max, was + R.per * 0.1);
    const rk = clamp(gun.ramp / R.max, 0, 1);
    g.audio.loopMod('laser' + gun.name + ':' + d.id, { pitch: 1 + rk * 0.28, filter: 1 + rk * 0.45, gain: 1 + rk * 0.22 });
    if (gun.ramp >= R.max) { if (was < R.max) { fx.ring(t.x, t.z, 0.3, 1.8, 0.25, war() ? d.color : 0xffffff, 2.2, 1.6); g.audio.playAt('sizzle', t.x, t.z, { pitch: 1.3, vol: 0.4 }); } if (R.burn) inflict(g, t, 'burn', R.burn); }
    if (Math.random() < rk) fx.sparks(t.x, 1.6, t.z, 2, 0xffffff, 6 + gun.ramp * 8);
  }
  if (d.status) for (const k in d.status) inflict(g, t, k, d.status[k]);
  if (d.fork) { // the arc goes on to the nearest others
    const F = d.fork, L = g.enemyTargets; let n = 0, px = t.x, pz = t.z;
    const used = gun.forkSet || (gun.forkSet = []); used.length = 0; used.push(t);
    while (n < F.n) {
      let best = null, bd = F.r;
      for (let i = 0; i < L.length; i++) { const o = L[i]; if (!o.alive || o.untargetable || used.includes(o)) continue; const q = Math.hypot(o.x - px, o.z - pz) - (o.radius || 1); if (q < bd) { bd = q; best = o; } }
      if (!best) break;
      fx.beam(px, m.y, pz, best.x, m.y, best.z, d.color, 0.1, 0.11, 3);
      g.damage(best, dealt * F.k, { x: best.x, z: best.z, y: m.y, crit, kind: 'laser' });
      if (d.status) for (const k in d.status) inflict(g, best, k, d.status[k]);
      if (d.rider && d.rider.status) for (const k in d.rider.status) inflict(g, best, k, d.rider.status[k]);
      used.push(best); px = best.x; pz = best.z; n++;
    }
  }
}
// The beam is off its target (or off): a ramp drains quickly.
export function wmBeamIdle(gun, dt) {
  if (gun.ramp > 0 && (gun.rampAt = (gun.rampAt || 0) + dt) > 0.3) {
    gun.ramp = 0; gun.rampE = null;
    if (gun.p && gun.p.game && gun.def) gun.p.game.audio.loopMod('laser' + gun.name + ':' + gun.def.id, { pitch: 1, filter: 1, gain: 1 });
  }
}

function releaseLob(P, gun, k) {
  const d = gun.def, LC = d.lobCharge, g = P.game;
  if (P.mech.cock) P.mech.cock(gun.side, 'slam', 0);
  if (!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0))) P.addHeat(d.heat * (1 + 0.35 * k) * (gun.fxH || 1));
  const d0 = gun.fxD || 1;
  gun.fxD = d0 * (1 + (LC.mul - 1) * k);
  gun._lcK = k;
  gun.fireOne();
  gun.fxD = d0;
  gun._lcK = 0;
  seasonVent(P, d);
  if (k >= 0.9 && !(gun._lcSay > g.time)) {
    gun._lcSay = g.time + 3.5;
    say(g, P, 'Jumbo melon!', 'FULL DRAW', 'crit');
    g.fx.shake(0.22);
  }
  gun._lcOn = false; gun._lcFull = false; gun.lobChg = 0; gun.lobHold = 0;
  gun.cd = 1 / gun.rate();
}

// How full the hand's meter is on the HUD while a mechanic owns it (null = the usual rule).
export function wmReady(gun) {
  const ew = ewReady(gun);
  if (ew !== null) return ew;
  const rm = rmReady(gun);
  if (rm !== null) return rm;
  const d = gun.def;
  if (d.mag && gun.reloadT > 0) return 1 - gun.reloadT / d.mag.reload;
  if (d.over) return clamp(gun.charge / d.over.t, 0, 1);
  if (d.lobCharge && gun._lcOn) return clamp((gun.lobChg || 0) / d.lobCharge.t, 0, 1);
  return null;
}
