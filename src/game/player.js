// @ts-check
// Player war-frame: momentum movement, independent torso traverse, dash variants,
// heat + energy management, arm weapons and back units.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Mech } from '../mech/mech.js';
import { clamp, lerp, angDiff, rand } from '../core/util.js';
import { applyMods } from '../mech/mods.js';
import { wfx } from './weaponfx.js';
import { modWeapon } from '../mech/extras-data.js';
import { Theme } from '../core/theme.js';
import { limbSig } from '../mech/limb-sigs.js';
import { weaponIdle, abilityFlare } from '../mech/stow.js';
import { impact } from './drops.js';
import { speciesFx, speciesOf } from './speciesfx.js';
import { Allies } from './allies.js';
import { TUNE } from '../core/tune.js';
import { SIG_CUE, LIMB_CUE, playCue } from './cues.js';
import { legFamily } from '../gfx/fx.js';
import { tmInit, tmUpdate, tmKill, tmHurt, tmShot, tmHit, tmSoften } from './tailfx.js';
import { shInit, shUpdate, shDamage, shVent, shKill } from './shoulderfx.js';
import { munitionFor } from './munitions.js';
import { applyToppings, topTick, cleanPick } from '../data/toppings.js';
import { control } from './control.js';
import { wmTick, wmSpent, wmShot, wmCharge, wmReady } from './weaponmech.js';
import { rmLaser, rmRail } from './rangedmech.js';
import { meleePlayerTick, meleeRushStep, meleeTick, meleeReady, runMelee } from './melee.js';
import { defInit, defSoften, defWard, defDash, defTick } from './defencefx.js';
import { fxInit, fxPre, fxPost, fxUpdate, fxGun, fxDamage, fxHit, fxKill, fxAnchor, fxDashStart, fxKick, fxLock, fxOverheat, fxVent, fxCoverAmp, fxDispose } from './framefx.js';
import { bkInit, bkDispose, bkUse, bkSalvoTick, bkUpdate, bkMoveStep, bkMinesTick, bkInRing, bkOnPicnic, bkOnHit, bkOnKill, bkDamage } from './backmech.js';
import { exoInit, exoDispose, exoDashStart, exoDashStep, exoAfterWallKick, exoDashEnd, exoSpeedMul, exoTick, exoDamage } from './exoticlegs.js';
import { seasonVent, seasonDash, fireEncoreBurst, seasonMuzzleFx } from './seasonfx.js';
import { ewFire, ewDashTick } from './exoticweapons.js';
import { epPlayerTick, epShedPips } from './enemyproj.js';

const _v = new THREE.Vector3(), _m = new THREE.Vector3();

class Gun {
  /** @type {number | undefined} */ fxR;
  /** @type {number | undefined} */ fxH;
  /** @type {number | undefined} */ fxRng;
  /** @type {number | undefined} */ fxD;
  /** @type {number | undefined} */ fxS;
  /** @type {number | undefined} */ fxT;
  /** @type {number | undefined} */ fxAoe;
  /** @type {boolean | undefined} */ heavyShot;
  /** @type {number | undefined} */ _lcK;
  /** @type {number | undefined} */ _sunK;
  /** @type {number | undefined} */ _salvoN;
  /** @type {number | undefined} */ _cdMul;
  /** @type {any[] | undefined} */ slLocks;
  /** @type {number | undefined} */ stillK;
  /** @type {boolean | undefined} */ whiff;
  /** @type {number | undefined} */ whiffSay;
  /** @type {number | undefined} */ bid;
  /** @type {number | undefined} */ heldN;
  /** @type {number | undefined} */ shotN;
  /** @type {number | undefined} */ flN;
  /** @type {boolean | undefined} */ _surgeCut;
  /** @type {number | undefined} */ swN;
  /** @type {number | undefined} */ spT;
  /** @type {number | undefined} */ _echoFlT;
  /** @type {boolean | undefined} */ _encoreShot;
  /** @type {any} */ _moleP;
  /** @type {any} */ _yoyoP;
  /** @type {boolean | undefined} */ _rbOn;
  /** @type {number | undefined} */ _rbT;
  /** @type {number | undefined} */ _rbLen;
  /** @type {number | undefined} */ _rbPrevT;
  /** @type {any[] | null | undefined} */ _rbPts;
  /** @type {number | undefined} */ _rbSay;
  /** @type {number | undefined} */ _yySay;
  /** @type {number | undefined} */ _spRingT;

  constructor(player, side, def) {
    this.p = player; this.side = side; this.def = def;
    this.cd = 0; this.spinV = 0; this.charge = 0; /** @type {any} */ this.beam = null; this.tick = 0; this.burstLeft = 0; this.burstT = 0;
    this.name = (side > 0 ? 'L' : 'R');
  }

  get ready() { const m = meleeReady(this); if (m !== null) return m; const w = wmReady(this); if (w !== null) return w; return this.def.charge ? this.charge / this.def.charge : this.cd <= 0 ? 1 : 1 - clamp(this.cd * this.rate(), 0, 1); }
  // A straight shot leaves within fireAngle's +-0.3 of where the arms point. Fired while the arms are still swinging onto a
  // fresh aim point, it would go wide (the stray first shot of a flick); the trigger waits the few frames instead. Lobs
  // (thrown at the aim point) and blades (swung along the arms) never wait.
  aimed() {
    const P = this.p, d = this.def; if (d.wk === 'lob' || d.wk === 'blade') return true;
    const m = P.mech.muzzle(this.side, _m), A = P.fxAim || P.aimPoint, dx = A.x - m.x, dz = A.z - m.z;
    const tol = 0.28 * clamp(0.86 + (P.stats.lock || 1) * 0.14, 0.9, 1.24);
    return dx * dx + dz * dz < 20 || Math.abs(angDiff(P.aim, Math.atan2(dx, dz))) <= tol;
  }
  rate() { const d = this.def, S = this.p.stats, fan = d.fanDash && (this.p.fanDashT > 0 || this.p.afterDashT > 0 || this.p.dashT > 0) ? d.fanDash : 1; return Math.max(0.1, d.rate * (d.wk === 'blade' ? 1 : S.rof) * this.p.rateMul() * (this.fxR || 1) * fan); } // fxR/fxD/fxH/fxS: this hand's rate, damage, heat and spread as the arm set handles it (framefx.js)

  update(dt, held) {
    const P = this.p, d = this.def, g = P.game, fx = g.fx, audio = g.audio;
    this.cd -= dt;
    const can = P.canFire;
    if (this.whiff) { this.whiff = false; if (this.cd > 0) this.cd *= d.whiff || 1; } // a blade that cut nothing takes longer to bring back (weapon data: whiff)
    if (meleeTick(P, this, dt, held, can)) return;
    if (wmTick(P, this, dt, held, can)) return; // weapon mechanics that own the hand: a reload, needles going off when the trigger is let go (weaponmech.js)
    if (d.wk === 'laser') { rmLaser(P, this, dt, held, can); return; }
    if (d.wk === 'flame') {
      const flOn = held && can;
      if (flOn) this._flHeldT = (this._flHeldT || 0) + dt;
      else { if ((this._flHeldT || 0) >= 0.9) seasonVent(P, d); this._flHeldT = 0; }
      audio.loop('flame' + this.name + ':' + d.id, flOn);
      if (flOn && (d.heatScale || d.redline)) {
        const hk = clamp(P.heat / P.heatCap, 0, 1);
        audio.loopMod('flame' + this.name + ':' + d.id, { pitch: 1 + hk * 0.25, filter: 1 + hk * 0.5, gain: 0.9 + hk * 0.25 });
      }
    }
    if (d.spin) {
      this.spinV = clamp(this.spinV + (held && can ? dt / d.spin : -dt * 1.4), 0, 1);
      P.mech.spin(this.side, this.spinV * 42);
      const spOn = (held && can) || this.spinV > 0.04;
      audio.loop('spin' + this.name, spOn);
      if (spOn) audio.loopMod('spin' + this.name, { pitch: 0.65 + this.spinV * 1.15, filter: 0.65 + this.spinV * 1.35, gain: 0.25 + this.spinV * 0.75 });
    }
    if (this.burstLeft > 0) {
      this.burstT -= dt;
      if (this.burstT <= 0) { this.fireOne(); this.burstLeft--; this.burstT = 0.075; }
    }
    if (d.charge) {
      if (wmCharge(P, this, dt, held, can)) return; // a charge that may be held past full for a heavier shot (weapon data: over)
      const chgMul = (P.stats.chargeMul || 1) * (P.bk && P.bk.chronoT > 0 ? 1.4 : 1) * ((P._clockRushT || 0) > 0 ? 1.25 : 1);
      if (held && can && this.cd <= 0) {
        if (this.charge === 0) audio.play('charge', { dur: d.charge / chgMul });
        this.charge += dt * chgMul;
        const m = P.mech.muzzle(this.side, _m);
        if (Math.random() < dt * 40) fx.glow.spawn(m.x + rand(-0.6, 0.6), m.y + rand(-0.6, 0.6), m.z + rand(-0.6, 0.6), 0, 0, 0, 0.12, 0.12, 0.02, d.color, d.color, 0, 0, 0, 2.2);
        if (this.charge >= d.charge && this.aimed()) { if (!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0))) P.addHeat(d.heat); this.fireOne(); seasonVent(P, d); this.charge = 0; this.cd = (this._cdMul || 1) / this.rate(); this._cdMul = undefined; }
      } else this.charge = 0;
      return;
    }
    if (P.fx && fxGun(P, this, dt, held, can)) return; // arm sets that re-time the trigger: charged shots, three-round bursts
    if (held && can && this.cd <= 0) {
      if (d.spin && this.spinV < 0.3) return;
      if (!this.aimed()) return; // the arms are still swinging round: wait for them rather than throw the shot wide
      if (!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0))) P.addHeat(d.heat * (this.fxH || 1));
      if (d.burst) { this.burstLeft = d.burst; this.burstT = 0; this.bid = (this.bid || 0) + 1; }
      else this.fireOne();
      this.heldN = (this.heldN || 0) + 1; // pulls since the trigger went down (a lobbed ring closes up while it is held: weapon data `focus`)
      this.cd = (this._cdMul || 1) / (this.rate() * (d.spin ? lerp(0.35, 1, this.spinV) : 1));
      this._cdMul = undefined;
    }
  }

  fireOne() {
    const P = this.p, d = this.def, g = P.game, fx = g.fx, S = P.stats;
    const m = P.clearMuzzle(P.mech.muzzle(this.side, _m));
    const ang0 = P.fireAngle(m);
    const still = !P.moving && P.dashT <= 0, hsK = P.fx && P.fx.hs ? P.fx.hs.k : '';
    const moveSpd = P.armK('movingaim') || hsK === 'periscope' || (P.dashAim && P.dashT > 0) ? 1 : P.dashT > 0 ? 1.7 : P.sprinting ? 1.38 : P.moving ? 1.15 : 1;
    const spritz = !!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0));
    const spread = d.spread * S.spread * (this.fxS || 1) * (P.tmSpread || 1) * moveSpd * (spritz ? 0.6 : 1) * (P.shSteady && (P.moving || P.dashT > 0) ? Math.pow(0.8, P.shSteady) : 1) * (still && P.armK('steady') ? 0.7 : 1) * (P.stillT > 1 && P.legK('deploy') ? 0.7 : 1);
    const surge = P.afterDashT > 0 && P.dashT <= 0; if (surge) { P.afterDashT = 0; fx.ring(m.x, m.z, 0.2, 1.6, 0.2, 0xffffff, 2, m.y); }
    const overCover = fxCoverAmp(P), belt = !!(P.bk && P.bk.autoloadT > 0);
    if (hsK === 'periscope' && (P.moving || P.dashT > 0 || overCover)) P.fxCrit = (P.fxCrit || 0) + P.fx.hs.v;
    const crit = P.rollCrit(d.handCrit || 0);
    let dmg = d.dmg * (crit ? S.critMul : 1) * P.dmgMul() * (this.fxD || 1) * (spritz ? 1.28 / 0.92 : 1) * (d.heatScale ? 1 + clamp(P.heat / P.heatCap, 0, 1) * d.heatScale : 1) * (surge ? 1.35 : 1) * (overCover ? 1.2 : 1);
    const X = S.x, R = S.rangeMul;
    this.shotN = (this.shotN || 0) + 1;
    let encore = false;
    if (d.modEcho && d.wk !== 'blade') {
      if (d.wk === 'flame') {
        this._echoFlT = (this._echoFlT || 0) + 1 / Math.max(1, this.rate());
        if (this._echoFlT >= 1.1) { this._echoFlT -= 1.1; encore = true; }
      } else if (this.shotN % 5 === 0) {
        encore = true;
      }
      if (encore) dmg *= 1.75;
    }
    dmg *= wmShot(P, this, d, m, surge);
    if (P.tm) dmg *= tmShot(P, this);
    if (P.sg.kernel_combo && this.shotN % (7 - P.sg.kernel_combo) === 0) { dmg *= 1.8; P.sigFire('kernel_combo', m.x, m.z, 0xffe08a); fx.ring(m.x, m.z, 0.2, 1.4, 0.18, 0xffe08a, 2, m.y); }
    const carry = P.sg.cleave && d.wk !== 'blade' && this.shotN % 5 === 0; if (carry) P.sigFire('cleave', m.x, m.z, d.color);
    const punch = P.sg.shield_breaker && this.shotN % (5 - P.sg.shield_breaker) === 0; if (punch) P.sigFire('shield_breaker', m.x, m.z, 0xffd84a);
    if (P.armK('quickdraw') && g.time - (P.lastShotT ?? -9) > 1.5) { dmg *= 1.4; P.cue('quickdraw', m.x, m.z); fx.ring(m.x, m.z, 0.2, 1.8, 0.2, 0xffffff, 2, m.y); }
    P.lastShotT = g.time; P.afterShot = 0.35;
    const twist = P.armK('twist') && this.shotN % 3 === 0; if (twist) P.cue('twist', m.x, m.z);
    const bo = { pierceLeft: (X.pierce ? 1 : 0) + (carry ? 1 : 0) + (belt ? 1 : 0), bounce: X.bounce ? 1 : 0, chain: X.bounce ? 1 : 0, ...(X.homing || twist ? { turn: 2.4, target: g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 7) } : {}) };
    const farAim = hsK === 'farlead' && Math.hypot(P.aimPoint.x - m.x, P.aimPoint.z - m.z) > 16;
    const spdK = (belt ? 1.2 : 1) * (overCover ? 1.25 : 1) * (farAim ? 1.2 : 1);
    let split = !!X.split;
    const spawn = (o) => {
      if (spdK !== 1 && o.speed) { o.speed *= spdK; o.life /= spdK; }
      o.life *= R;
      g.proj.spawn(o);
      if (P.armK('doubletap') && Math.random() < 0.1 && (P.cue('doubletap', m.x, m.z), true)) g.proj.spawn({ ...o, ang: o.ang + rand(-0.05, 0.05), dmg: o.dmg * 0.6, speed: o.speed * 0.9 });
      if (split) { split = false; for (const a of [0.17, -0.17]) g.proj.spawn({ ...o, ang: o.ang + a, dmg: o.dmg * 0.55 }); }
    };
    const base = /** @type {any} */ ({ team: 0, x: m.x, y: m.y, z: m.z, color: d.color, crit, style: d.id, modId: d.modId, modMarkN: d.modMarkN, modKnock: d.modKnock, encore, gun: this, ...(d.rider || {}) });
    if (punch) base.ap = true;
    if (d.burst && base.fullMark) base.bid = this.side * 1e6 + (this.bid || 0); // which burst this round belongs to (a whole burst on one target marks it)
    if (d.pin && this.spinV >= 0.95) base.slow = d.pin; // a rotary at full spin pins down what it hits
    if (this.heavyShot) { base.wid = 0.22; base.len = 1.5; base.color = 0xffffff; }
    const aimD = Math.hypot(P.aimPoint.x - m.x, P.aimPoint.z - m.z);
    const aoeM = S.aoeMul || 1, splM = S.splashMul || 1, bmM = S.beamMul || 1;
    if (d.exotic && ewFire(P, this, d, m, ang0, dmg, crit, encore, spread, R, bo, split)) {
      // exotic spatial shot spawned via ewFire
    } else switch (d.wk) {
      case 'bullet': {
        const n = d.pellets || 1;
        for (let i = 0; i < n; i++) {
          spawn({ ...bo, ...base, pierceLeft: (base.pierceLeft || 0) + bo.pierceLeft, bounce: (base.bounce || 0) + bo.bounce, kind: 'bullet', ang: ang0 + (Math.random() - 0.5) * 2 * spread, speed: d.speed * rand(0.94, 1.06), life: (d.range / d.speed) * rand(0.9, 1.05), dmg, aoe: (d.aoe || 0) * aoeM, wid: base.wid || (n > 1 ? 0.12 : this.heavyShot ? 0.22 : 0.14), len: base.len || (n > 1 ? 0.6 : this.heavyShot ? 1.5 : 1.0) });
        }
        if (!(d.rider && (d.rider.ret || d.rider.grind))) { fx.casing(m.x - Math.sin(ang0) * 0.8, m.y, m.z - Math.cos(ang0) * 0.8, ang0 + this.side * 0.4); if (Math.random() < 0.45) g.audio.play('casing', { vol: 0.35 }); } // (thrown blades and discs leave no brass)
        break;
      }
      case 'shell': {
        if (d.muzzleClear) g.proj.clearArc(m.x, m.z, ang0, d.muzzleClear, 0.85);
        if (d.recoilBack) { P.vx -= Math.sin(ang0) * d.recoilBack; P.vz -= Math.cos(ang0) * d.recoilBack; }
        const shAoe = (d.aoe || 0) * aoeM * (X.pierce ? 1.12 : 1);
        const shHome = X.homing || twist ? { turn: 1.8, target: g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 8) } : {};
        spawn({ ...base, ...shHome, ap: !!(base.ap || X.pierce), bounce: (base.bounce || 0) + (X.bounce ? 1 : 0), chain: X.bounce ? 1 : 0, kind: 'shell', ang: ang0 + (Math.random() - 0.5) * 2 * spread, speed: d.speed, life: (d.fuse ? clamp(aimD, 4, d.range) : d.range) / d.speed, dmg: dmg * (shAoe ? splM : 1), aoe: shAoe, wid: shAoe ? 0.32 : 0.25, len: shAoe ? 0.85 : 1.3, r: 0.32 });
        if (d.fuse) fx.ring(m.x + Math.sin(ang0) * clamp(aimD, 4, d.range * R), m.z + Math.cos(ang0) * clamp(aimD, 4, d.range * R), shAoe * 0.85, shAoe, 0.22, 0xffffff, 1.3, 0.12, false);
        fx.shake(d.recoilBack ? 0.24 : 0.14); fx.smoke(m.x, m.y, m.z, d.recoilBack ? 5 : 3, d.recoilBack ? 0.65 : 0.5);
        break;
      }
      case 'plasma': {
        const sunK = this._sunK || 0, sunS = 1 + sunK * 0.85;
        const plAoe = (d.aoe || 0) * aoeM * (d.sunCharge ? 1 + (d.sunCharge.aoe - 1) * sunK : 1) * (X.pierce ? 1.1 : 1);
        const plHome = X.homing || twist ? { turn: 1.8, target: g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 9) } : {};
        if (base.tetherPair) {
          const TP = base.tetherPair, maxD = d.range * R;
          const spawnBolas = (a, dm) => {
            const bs = { x: m.x, z: m.z, y: m.y, ang: a, speed: d.speed, dist: 0, maxD, span: (TP.sep || 3.2) * 0.5 * aoeM, spin: a, turn: X.homing || twist ? 2.2 : 0, target: X.homing || twist ? g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 12) : null, bounce: X.bounce ? 1 : 0, stepAt: -1 };
            const life = maxD / d.speed + 0.6;
            const pA = g.proj.spawn({ ...base, kind: 'plasma', noHit: true, bolas: bs, ang: a, speed: d.speed, life, dmg: dmg * 0.55 * dm, aoe: plAoe, wid: 0.52, len: 0.52, r: 0.42, k: 2.6, tetherSide: -1, tetherK: TP.dmgK });
            const pB = g.proj.spawn({ ...base, kind: 'plasma', noHit: true, bolas: bs, ang: a, speed: d.speed, life, dmg: dmg * 0.55 * dm, aoe: plAoe, wid: 0.52, len: 0.52, r: 0.42, k: 2.6, tetherSide: 1, tetherK: TP.dmgK, tetherMate: pA });
            if (pA && pB) pA.tetherMate = pB;
          };
          spawnBolas(ang0, 1);
          if (split) { split = false; spawnBolas(ang0 + 0.18, 0.55); }
        } else {
          spawn({ ...base, ...plHome, sunK, pierceLeft: (base.pierceLeft || 0) + (X.pierce ? 1 : 0) + (carry ? 1 : 0), ap: !!(base.ap || X.pierce), bounce: X.bounce ? 1 : 0, chain: X.bounce ? 1 : 0, absorbR: sunK >= 0.5 ? 0.65 + sunK * 0.65 : 0, kind: 'plasma', ang: ang0 + (Math.random() - 0.5) * 2 * spread, speed: d.speed * (1 - 0.18 * sunK), life: d.range / (d.speed * (1 - 0.18 * sunK)), dmg: dmg * (plAoe ? splM : 1), aoe: plAoe, wid: 0.6 * sunS, len: 0.6 * sunS, r: 0.45 * sunS, k: 2.6 });
        }
        break;
      }
      case 'missile': {
        const count = this._salvoN || d.pellets || 1, locks = this.slLocks;
        const msAoe = (d.aoe || 0) * aoeM, msLife = Math.max(2.2, d.range / (d.speed * 0.78));
        for (let i = 0; i < count; i++) {
          let t = (count > 1 && locks && locks[i]) || (P.fx && fxLock(P)) || g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 13), seek = X.homing ? 1.35 : 1;
          if (d.seekMark) { let bd = d.seekMark.r; for (const e of g.enemyTargets) { if (!e.alive || e.untargetable || !(e.markT > 0)) continue; const q = Math.hypot(e.x - P.x, e.z - P.z); if (q < bd) { bd = q; t = e; seek *= d.seekMark.turn; } } }
          const fanA = count > 1 ? ((i / (count - 1)) - 0.5) * 0.9 : 0;
          const cork = d.seekMark || count > 1 ? (i % 2 ? 1.4 : -1.4) + i * 0.7 : 0;
          spawn({ ...base, pierceLeft: (X.pierce ? 1 : 0) + (carry ? 1 : 0), ap: !!(base.ap || X.pierce), chain: X.bounce ? 1 : 0, corkscrew: cork, kind: 'missile', ang: ang0 + fanA + (Math.random() - 0.5) * 2 * spread, speed: d.speed * (base.wireGuide ? 0.75 : 0.6), accel: base.wireGuide ? 28 : 46, maxSpeed: d.speed * (base.wireGuide ? 1.25 : 1.55), life: msLife, dmg: dmg * (msAoe ? splM : 1), aoe: msAoe, wid: base.wireGuide ? 0.34 : 0.2, len: base.wireGuide ? 1.15 : 0.6, r: base.wireGuide ? 0.42 : 0.3, target: base.wireGuide ? null : t, turn: base.wireGuide ? 0 : 5.5 * S.lock * seek, color: d.color, k: 1.4 });
        }
        break;
      }
      case 'flame': { // d.fl shapes the flame: n tongues fanned out, their size, and a patch left sizzling at the end of the reach every so many ticks
        const F = d.fl || {}, n = F.n || 1, rngK = (this.fxRng || 1) * bmM, flLife = (d.range * R * rngK) / d.speed;
        const hotSear = !!(d.redline && P.heat / P.heatCap >= d.redline);
        const fBase = hotSear ? { ...base, status: { ...(base.status || {}), burn: 12 } } : base;
        const flHome = X.homing ? { turn: 1.6, target: g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 9) } : {};
        for (let i = 0; i < n; i++) g.proj.spawn({ ...fBase, ...flHome, ap: !!(fBase.ap || X.pierce), chain: X.bounce && Math.random() < 0.2 ? 1 : 0, wc: d.wc, kind: 'flame', ang: ang0 + (i - (n - 1) / 2) * (F.fan || 0) + (Math.random() - 0.5) * 2 * spread, speed: d.speed * rand(0.85, 1.1), life: flLife, dmg, r: F.r || 0.4 });
        if (X.split) {
          for (const sa of [-0.26, 0.26]) g.proj.spawn({ ...fBase, ap: !!(fBase.ap || X.pierce), wc: d.wc, kind: 'flame', ang: ang0 + sa + rand(-spread, spread), speed: d.speed * 0.92, life: flLife * 0.9, dmg: dmg * 0.4, r: (F.r || 0.4) * 0.85 });
        }
        if (F.zone && (this.flN = (this.flN || 0) + 1) % (F.every || 10) === 0) { const rr = d.range * R * rngK * 0.8; g.zones.add({ ...F.zone, r: (F.zone.r || 1.8) * aoeM, x: m.x + Math.sin(ang0) * rr, z: m.z + Math.cos(ang0) * rr, style: d.id }); }
        if (encore) fireEncoreBurst(g, m.x + Math.sin(ang0) * Math.min(5, d.range * R * 0.55), m.y, m.z + Math.cos(ang0) * Math.min(5, d.range * R * 0.55), dmg * 1.4, crit);
        break;
      }
      case 'rail':
        this._encoreShot = encore;
        rmRail(P, this, d, m, ang0, dmg, crit);
        this._encoreShot = false;
        break;
      case 'lob': {
        const lbArm = (this.fxT || 1) !== 1 || (this.fxAoe || 1) !== 1; if (lbArm) P.cue('lobber', m.x, m.z);
        const lcK = this._lcK || 0, lcAoe = d.lobCharge ? 1 + d.lobCharge.aoe * lcK : 1;
        g.proj.fireLob(P, d, m, dmg * splM, spread, ang0, crit, R, d.focus || d.still || d.lobCharge || lbArm || aoeM !== 1 || encore ? { focus: !!d.focus && (this.heldN || 0) > 0, aoeK: (d.still ? 1 + d.still.aoe * (this.stillK || 0) : 1) * lcAoe * (this.fxAoe || 1) * aoeM, tk: this.fxT || 1, lcK, encore } : null);
        break;
      }
      case 'blade':
        this._surgeCut = surge;
        P.melee(this, dmg * (P.armK('haymaker') ? 1.15 : 1), crit);
        if (!P.meleeHit && d.whiff) { this.whiff = true; if (!((this.whiffSay || 0) > g.time)) { this.whiffSay = g.time + 4; g.floatText(P.x, 3.6 + (P.gy || 0), P.z, Theme.idx ? 'WHIFF: SLOW RECOVERY' : 'Swish! Nothing there', Theme.idx ? 'grim' : 'cozy'); } }
        if (d.rate < 2.5 || (this.swN = (this.swN || 0) + 1) % 3 === 0) speciesFx(fx, P.species, P.x + Math.sin(P.aim) * 2.4, 1.6, P.z + Math.cos(P.aim) * 2.4, Math.sin(P.aim), Math.cos(P.aim), d.rate < 2.5 ? 5 : 3);
        if (P.sg.cleave) { P.sigFire('cleave', P.x, P.z, d.color); const cx = P.x + Math.sin(P.aim) * 3.6, cz = P.z + Math.cos(P.aim) * 3.6; g.explode(cx, cz, 2.2 + P.sg.cleave * 0.4, dmg * 0.4, 0, { noFx: true }); fx.ring(cx, cz, 0.3, 2.4, 0.2, d.color, 1.6, 1.2); }
        wfx(d.id, 'swing', g, P.x, 1.5, P.z, P.aim);
        break;
    }
    if (d.wk !== 'blade' && d.wk !== 'flame') fx.muzzle(m.x, m.y, m.z, ang0, d.color, d.kick ? 1 + d.kick * 0.25 : 1);
    if (d.wk !== 'blade') wfx(d.id, 'muzzle', g, m.x, m.y, m.z, ang0);
    if (d.wk !== 'blade' && d.modId) seasonMuzzleFx(g, d, m.x, m.y, m.z, ang0, encore);
    if (d.wk !== 'blade' && (this.spT = (this.spT || 0) + 1) % (d.rate > 5 ? 3 : 1) === 0) speciesFx(fx, P.species, m.x, m.y, m.z, Math.sin(ang0), Math.cos(ang0), d.rate > 5 ? 1 : 3);
    if (d.wk === 'flame') fx.light(m.x, m.y, m.z, d.color, 3, 0.08);
    P.mech.kick(this.side, d.kick ?? 0.6);
    if (d.wk !== 'flame') g.audio.play(d.snd, { wid: d.id, dmg: d.dmg });
    wmSpent(P, this); // a magazine counts down (weaponmech.js)
  }

  stop() { if (this.beam) { this.beam.release(); this.beam = null; } const id = this.def && this.def.id, a = this.p.game.audio; a.loop('laser' + this.name + ':' + id, false); a.loop('flame' + this.name + ':' + id, false); a.loop('spin' + this.name, false); }
}

export class Player {
  /** @type {any} */ fx;
  /** @type {any} */ bk;
  /** @type {any} */ fxAim;
  /** @type {number | undefined} */ fxCrit;
  /** @type {number | undefined} */ fxDmgAll;
  /** @type {number | undefined} */ fxSpeed;
  /** @type {any} */ tm;
  /** @type {number | undefined} */ tmWardAdd;
  /** @type {number | undefined} */ wardDelayCut;
  /** @type {number | undefined} */ tmSpeed;
  /** @type {number | undefined} */ tmRof;
  /** @type {number | undefined} */ tmDmg;
  /** @type {number | undefined} */ tmSpread;
  /** @type {number | undefined} */ tmHeat;
  /** @type {any} */ sh;
  /** @type {any} */ top;
  /** @type {string[] | null} */ _topIds = null;
  /** @type {number | undefined} */ topDmg;
  /** @type {number} */ burnT = 0;
  /** @type {number} */ slowT = 0;
  /** @type {number} */ overT = 0;
  /** @type {number} */ thornsT = 0;
  /** @type {number} */ jellyT = 0;
  /** @type {number} */ immuneT = 0;
  /** @type {number} */ tauntT = 0;
  /** @type {number} */ afterDashT = 0;
  /** @type {number} */ fanDashT = 0;
  /** @type {number} */ spritzT = 0;
  /** @type {number} */ draftT = 0;
  /** @type {number} */ gy = 0;
  /** @type {number | undefined} */ gyHold;
  /** @type {any} */ onTram;
  /** @type {boolean | undefined} */ riding;
  /** @type {any} */ meleeRush;
  /** @type {boolean | undefined} */ meleeHit;
  /** @type {number} */ ward = 0;
  /** @type {boolean | undefined} */ planted;
  /** @type {number | undefined} */ bodyK;
  /** @type {number | undefined} */ dashTurnK;
  /** @type {number | undefined} */ kickK;
  /** @type {boolean | undefined} */ _kicked;
  /** @type {boolean | undefined} */ dashAim;
  /** @type {number | undefined} */ shSteady;
  /** @type {number | undefined} */ lastShotT;
  /** @type {number} */ growK = 0;
  /** @type {number | undefined} */ sigDmg;
  /** @type {number | undefined} */ limbDmg;
  /** @type {any} */ _surf;
  /** @type {any} */ _fam;
  /** @type {number} */ _rollT = 0;
  /** @type {Record<string, number> | undefined} */ _limbCue;
  /** @type {Record<string, number> | undefined} */ limbFired;
  /** @type {Record<string, boolean> | undefined} */ _edges;
  /** @type {number | undefined} */ _flareT;
  /** @type {number | undefined} */ clampCd;
  /** @type {number | undefined} */ sweepCd;
  /** @type {number | undefined} */ _ssN;
  /** @type {any[] | undefined} */ strikes;
  /** @type {any[] | undefined} */ mines;
  /** @type {number | undefined} */ _iceAt;
  /** @type {boolean | undefined} */ _tea;
  /** @type {number | undefined} */ _luckN;
  /** @type {number | undefined} */ healK;
  /** @type {boolean | undefined} */ bossShove;
  /** @type {number} */ quillT = 0;
  /** @type {boolean} */ freeDash = false;
  /** @type {boolean | undefined} */ _boba;
  /** @type {number} */ dashBuf = 0;
  /** @type {number} */ dashHold = 0;
  /** @type {number} */ stickyT = 0;
  /** @type {number} */ skidT = 0;
  /** @type {number | undefined} */ _pepAt;
  /** @type {boolean} */ _emergeTold = false;
  /** @type {number} */ _rear = 0;
  /** @type {boolean} */ _straight = false;
  /** @type {number} */ strideT = 0;
  /** @type {number} */ _amb = 0;
  /** @type {boolean} */ _kitInit = false;
  /** @type {number} */ aliveT = 0;
  /** @type {number} */ _healT = 0;
  /** @type {number} */ sourT = 0;
  /** @type {number | undefined} */ rowT;
  /** @type {boolean} */ _syr = false;
  /** @type {boolean} */ _gd = false;
  /** @type {boolean} */ _fizz = false;
  /** @type {number} */ _bkT = 0;
  /** @type {boolean} */ _bkDash = false;
  /** @type {boolean} */ _bkSlab = false;
  /** @type {number} */ _dashHold = 0;
  /** @type {any} */ shieldMesh;
  /** @type {any} */ shellMesh;
  /** @type {any} */ drone;
  /** @type {any[] | null} */ bits = null;
  /** @type {any} */ leap = null;
  /** @type {any[]} */ salvo = [];
  /** @type {any} */ mun = null;
  /** @type {number | undefined} */ exoRamK;
  /** @type {number | undefined} */ _exoRamExt;
  /** @type {boolean | undefined} */ _exoWallPop;
  /** @type {number | undefined} */ _rollHitT;
  /** @type {Set<any> | undefined} */ _exoSnow;
  /** @type {number[] | undefined} */ _podCd;
  /** @type {number | undefined} */ _orbitYaw;
  /** @type {number | undefined} */ _podMask;
  /** @type {number | undefined} */ _orbitOut;
  /** @type {number | undefined} */ _jawClampT;
  /** @type {any} */ _jawTarget;
  /** @type {number | undefined} */ _jawPinX;
  /** @type {number | undefined} */ _jawPinZ;
  /** @type {boolean | undefined} */ _jawUsed;
  /** @type {number | undefined} */ _skilletWakeT;
  /** @type {number | undefined} */ _skilletBoost;
  /** @type {number | undefined} */ _exoPrevHd;
  /** @type {number | undefined} */ _dynamo;
  /** @type {number | undefined} */ _zamboniWakeT;
  /** @type {number | undefined} */ _zamboniTick;
  /** @type {boolean | undefined} */ _onCoolIce;
  /** @type {number | undefined} */ _mortarLastAt;
  /** @type {boolean} */ amphib = false;
  /** @type {number | undefined} */ _paddleSplashT;
  /** @type {number | undefined} */ _clockWind;
  /** @type {number | undefined} */ _clockRushT;
  /** @type {number[] | undefined} */ _trapCd;
  /** @type {number | undefined} */ _trapMask;
  /** @type {any[] | undefined} */ _traps;
  /** @type {boolean} */ sprinting = false;
  /** @type {number | undefined} */ _sprintFxT;
  /** @type {number | undefined} */ _sprintSay;
  /** @type {number | undefined} */ _sprintCueT;
  /** @type {number} */ rootT = 0;
  /** @type {number} */ snareT = 0;
  /** @type {number | undefined} */ _jamSay;
  /** @type {number | undefined} */ _punSay;

  constructor(game, save) {
    this.game = game;
    this.team = 0; this.isPlayer = true;
    if (game.proj) game.allies = new Allies(game); else game.allies = game.allies || new Allies(game);
    const mech = (this.mech = new Mech(save.loadout, save.paint));
    game.scene.add(mech.root);
    const S = (this.stats = applyMods(mech.stats, save.pilot, save.exts));
    this.ext = S.x; this.pilot = S.pilot;
    this.specCd = 0; this.shellT = 0; this.coldT = 0; this.crackT = 0; this.regrowT = 0; this.invulnT = 0; this.leap = null;
    this.sinceHit = 99; this.combo = 0; this.comboT = 0; this.barrierMax = S.x.barrier ? 70 : 0; this.barrier = this.barrierMax;
    this.lastStand = !!S.x.laststand; this.bits = null; this.bitT = 0; this.bitTick = 0;
    this.maxHp = S.armor; this.hp = S.armor;
    this.maxEnergy = S.energy; this.energy = S.energy;
    this.heat = 0; this.heatCap = S.heatCap; this.overheated = false; this.ventT = 0;
    this.x = 0; this.z = 0; this.y = 0; this.vx = 0; this.vz = 0;
    this.heading = Math.PI * 1.25; this.aim = this.heading;
    this.radius = ['legs_tread', 'legs_quad', 'legs_hex', 'legs_wheel', 'legs_tripod', 'legs_trot', 'legs_hotwheel', 'legs_subhull', 'legs_python', 'legs_armadillo', 'legs_cater', 'legs_screw', 'legs_lazysusan', 'legs_roller', 'legs_skillet', 'legs_hotpot', 'legs_waffle', 'legs_zamboni', 'legs_tesla', 'legs_mortar', 'legs_paddleboat', 'legs_clockwork', 'legs_trolley'].includes(S.parts.legs.id) ? 1.25 : 1.05;
    this.alive = true; this.untargetable = false;
    this.dashT = 0; this.dashCd = 0; this.dashX = 0; this.dashZ = 0; this.regenDelay = 0;
    this.ramHit = new Set();
    this.aimPoint = new THREE.Vector3(0, 0, -5);
    this.guns = [new Gun(this, 1, modWeapon(S.parts.wl, S.parts.ml)), new Gun(this, -1, modWeapon(S.parts.wr, S.parts.mr))];
    try { tmInit(this); } catch (e) { report('player:tailfx', e); } // tail and mantle effects (tailfx.js)
    try { shInit(this); } catch (e) { report('player:shoulderfx', e); } // shoulder mounts (shoulderfx.js)
    this._topIds = save ? cleanPick(save) : []; // applied on the first update, once hull and the supply drone exist
    try { const Q = S.parts; this.mun = { ...munitionFor({ head: Q.head.id, core: Q.core.id, wl: Q.wl.id, wr: Q.wr.id }), wlId: Q.wl.id, wrId: Q.wr.id }; } catch (e) { this.mun = null; } // signature munitions (looks only)
    this.pods = [S.parts.sl, S.parts.sr].filter((p) => p && p.auto === 'missile').length; this.podT = 2.5;
    this.sg = S.sigs || {}; // species signatures carried by the head and body
    this.sigFired = {}; this._sigCue = {};
    // arm and leg signatures
    this.la = limbSig(S.parts.arms.id) || {}; this.ll = limbSig(S.parts.legs.id) || {};
    // a leg signature may stand in for an older mechanic (`as`): it runs that code under its own name and shows its own cue
    this.armK = (k) => (this.la.k === k ? this.la.v : 0); this.legK = (k) => (this.ll.k === k || this.ll.as === k || (Array.isArray(this.ll.as) && this.ll.as.includes(k)) ? this.ll.v : 0); // `as` names an older mechanic (or several) this one also runs
    this.flying = !!S.parts.legs.fly; this.amphib = !!S.parts.legs.amphib; this.spin = 0; this.wheelHit = new Map(); // flyers ride above the floor; `spin` is the chip wheel's built-up momentum (0..1)
    this.species = speciesOf(S.parts);
    this.stillT = 0; this.moveT = 0; this.afterShot = 0; this.stepN = 0; this.catchCd = 0; this.pinchCd = 0; this.pluckCd = 0; this.flourT = 0; this.clingT = 0; this.bounceCd = 0; this.crushT = 0;
    if (this.armK('reach')) S.pickup *= 1.5;
    // (the Anchor legs' +10% hull is part of the stat sheet now)
    this.hasBk = (k) => S.parts.bl.bk === k || S.parts.br.bk === k;
    try { fxInit(this); } catch (e) { report('player:framefx', e); } // head optics, core reactors, arm handling, movement verbs, weight perks (framefx.js)
    defInit(this); // plating, the shield layer, the graze after a dash, resistances (defencefx.js; numbers in mech/defence-data.js)
    this.backs = [S.parts.bl, S.parts.br]; this.backCds = [0, 0]; this.chargesArr = this.backs.map((b) => b.charges || 0); this.backI = 0;
    this.back = this.backs[0]; this.backCd = 0; this.charges = this.chargesArr[0];
    this.hasBk = (k) => this.backs.some((b) => b.bk === k); this.bkOf = (k) => this.backs.find((b) => b.bk === k) || this.backs[0];
    this.healT = 0; this.shieldOn = false; this.shieldBreak = 0; this.salvo = []; this.moving = false;
    this.control = false; this.hurtFlash = 0; this.lowT = 0;
    const kind = S.parts.legs.id;
    this.align = kind === 'legs_tread' ? 1 : kind === 'legs_hotwheel' ? 0.95 : kind === 'legs_roller' || kind === 'legs_wheel' ? 0.85 : kind === 'legs_subhull' || kind === 'legs_dodojet' || kind === 'legs_zamboni' ? 0.7 : kind === 'legs_skillet' || kind === 'legs_paddleboat' || kind === 'legs_trolley' ? 0.45 : kind === 'legs_biped' || kind === 'legs_rj' ? 0.35 : kind === 'legs_trot' ? 0.25 : 0;
    this.aimRate = 14 - S.parts.arms.weight * 0.045;
    this.heavy = S.weight > 420;
    mech.onStep = (pos) => {
      this._stepFx(pos.x, pos.z);
      if (this.legK('quake') && ++this.stepN % 4 === 0 && this.control) { this.cue('quake', pos.x, pos.z); game.explode(pos.x, pos.z, 3.5, this.legK('quake'), 0, { noFx: true }); game.fx.ring(pos.x, pos.z, 0.4, 3.5, 0.25, Theme.idx ? 0xffb060 : 0xffffff, 1.6); game.fx.shake(0.06); }
      game.audio.play('step', { pitch: this.heavy ? 0.75 : 1, vol: 0.7 });
      if (this.heavy) game.fx.shake(0.035);
    };
    if (this.hasBk('shield')) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5, 1), new THREE.MeshBasicMaterial({ wireframe: true, toneMapped: false, transparent: true, depthWrite: false }));
      m.material.color.set(save.paint.G).multiplyScalar(1.7);
      m.layers.set(1); m.visible = false;
      game.scene.add(m);
      this.shieldMesh = m;
    }
    try { bkInit(this); } catch (e) { report('player:backmech', e); }
    try { exoInit(this); } catch (e) { report('player:exoticlegs', e); }
    if (this.pilot.id === 'p_tortoise') {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 1), new THREE.MeshBasicMaterial({ wireframe: true, toneMapped: false, transparent: true, depthWrite: false }));
      m.material.color.set(0xffd27a).multiplyScalar(1.8); m.layers.set(1); m.visible = false;
      game.scene.add(m);
      this.shellMesh = m;
    }
    if (S.x.orbit) {
      this.bits = [0, 1].map(() => {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false }));
        m.material.color.set(save.paint.G).multiplyScalar(2.2); m.layers.set(1);
        game.scene.add(m);
        return { m, cd: 0, x: 0, z: 0 };
      });
    }
    mech.place(0, 0, this.heading); mech.boot();
  }

  rollCrit(extra = 0) { return this.crackT > 0 || Math.random() < this.stats.crit + extra + (this.fxCrit || 0) + (this.bk && this.bk.chronoT > 0 ? 0.25 : 0) + (this.bk && this.bk.copyCritT > 0 ? 0.2 : 0); }
  dmgMul() { return (this.topDmg || 1) * (this.ext.overdrive ? 1 + 0.4 * clamp(this.heat / this.heatCap, 0, 1) : 1) * (1 + (this.growK || 0)) * (this.sigDmg || 1) * (this.limbDmg || 1) * (this.fxDmgAll || 1) * (this.tmDmg || 1) * (bkInRing(this) ? 1.15 : 1); }
  rateMul() { return (1 + this.combo * 0.06) * (this.coldT > 0 ? 1.25 : 1) * (this.overT > 0 ? 1.35 : 1) * (this.flourT > 0 ? 1.25 : 1) * ((this._clockRushT || 0) > 0 ? 1.25 : 1) * (this.tmRof || 1) * (bkOnPicnic(this) ? 1.15 : 1); }

  // A species signature fired: count it (for tests) and give a small cue, at most a few times a second per signature.
  // ---- what the ground is like under a point, and what the legs do to it ----
  _surface(x, z) {
    const w = this.game.world, S = this._surf || (this._surf = { leg: this.stats.parts.legs.id, heavy: this.heavy });
    const d = w.districtAt ? w.districtAt(x, z) : null; S.floor = d ? d.floor : 'plaza';
    S.wet = w.scenery && w.scenery.weather ? w.scenery.weather.wet || 0 : 0;
    S.edge = w.shape && w.shape.edge === 'water' && w.sdf ? w.sdf(x, z) : 9;
    return S;
  }
  _stepFx(x, z) { const g = this.game, S = this._surface(x, z); g.fx.step(x, z, this.heading, S); if ((this.gy || 0) < 0.25) { if (S.edge < 1.4 && g.world.splash) g.world.splash(x, z, 0.55); else if (S.wet > 0.45) g.audio.play('splash', { vol: 0.22, pitch: 1.25 }); } }
  // tracks, wheels, balls, tails and hover skirts leave their own marks and continuous drive hum while moving
  _moveFx(dt) {
    const fam = this._fam || (this._fam = legFamily(this.stats.parts.legs.id));
    if (fam !== 'track' && fam !== 'wheel' && fam !== 'ball' && fam !== 'tail' && fam !== 'hover') return;
    const sp = Math.hypot(this.vx, this.vz), onGnd = this.alive && this.control && sp >= 1.2 && this.y <= 0.5;
    const au = this.game.audio;
    au.loop('drive:' + fam, onGnd);
    if (!onGnd) return;
    const sk = clamp(sp / Math.max(6, this.stats.speed || 10), 0, 1.4);
    au.loopMod('drive:' + fam, { pitch: 0.8 + sk * 0.45, filter: 0.8 + sk * 0.5, gain: 0.45 + Math.min(0.65, sk * 0.55) });
    if ((this._rollT = (this._rollT || 0) - dt * Math.min(2, sp / 6)) > 0) return; this._rollT = 0.075;
    const S = this._surface(this.x, this.z); this.game.fx.roll(this.x, this.z, Math.atan2(this.vx, this.vz), S);
    if (S.edge < 1.4 && (this.gy || 0) < 0.25 && this.game.world.splash && Math.random() < 0.3) this.game.world.splash(this.x, this.z, 0.55);
  }
  // ---- limb signature cues: each arm and leg mechanic shows its own shape when it does something ----
  cue(k, x = this.x, z = this.z) {
    const t = this.game.time || 0, C = this._limbCue || (this._limbCue = {}); this.limbFired = this.limbFired || {}; this.limbFired[k] = (this.limbFired[k] || 0) + 1;
    if (this.ll && (this.ll.as === k || (Array.isArray(this.ll.as) && this.ll.as.includes(k))) && LIMB_CUE[this.ll.k]) k = this.ll.k; // a stand-in signature shows its own cue
    if (t - (C[k] ?? -9) < 0.7) return; C[k] = t; playCue(this.game.fx, LIMB_CUE[k], x, z, 1.5);
  }
  // passive signatures cue when they switch on
  _edge(k, on) { const E = this._edges || (this._edges = {}); if (on && !E[k]) this.cue(k); E[k] = on; }
  _passiveCues() {
    if (!this.control) return;
    const still = !this.moving && this.dashT <= 0;
    if (this.armK('steady')) this._edge('steady', still && this.stillT > 0.5);
    if (this.legK('planted')) this._edge('planted', this.stillT > 0.3);
    if (this.legK('deploy')) this._edge('deploy', this.stillT > 1);
    if (this.legK('momentum')) this._edge('momentum', this.moveT > 3);
    if (this.legK('sprint')) this._edge('sprint', this.moveT > 2);
    if (this.armK('bulwark')) this._edge('bulwark', this.stillT > 1.5);
    if (this.armK('brace')) this._edge('brace', this.slowT > 0);
    if (this.legK('surefoot')) this._edge('surefoot', this.game.env && (this.game.env.gripNow ?? 1) < 0.8);
    if (this.legK('scuttle')) this._edge('scuttle', this.moving && Math.abs(Math.sin(angDiff(this.heading, this.aim))) > 0.85);
    if (this.armK('movingaim')) this._edge('movingaim', this.dashT > 0 && this.afterShot > 0);
    if (this.legK('glide')) this._edge('glide', this.burnT > 0);
    if (this.legK('cling')) this._edge('cling', !!this.game.nearestEnemy(this.x, this.z, 4));
  }

  sigFire(key, x = this.x, z = this.z, color = 0xffffff, quiet = false) {
    this.sigFired[key] = (this.sigFired[key] || 0) + 1;
    const g = this.game, t = g.time || 0;
    if (quiet || t - (this._sigCue[key] ?? -9) < 0.6) return;
    this._sigCue[key] = t;
    if (!this.mech.flr && t - (this._flareT ?? -9) > 2.5) { this._flareT = t; abilityFlare(this.mech, key); } // the frame reconfigures for a moment: plates open, vents extend, back units flare (not on every tick of a passive)
    g.fx.ring(x, z, 0.3, 1.5, 0.2, color, 1.6, 1.4);
    playCue(g.fx, SIG_CUE[key], x, z, 1.6, this.sg[key] || 1); // each ability has its own shape and motion (see cues.js)
    g.audio.play('sig', { pitch: 0.95 + (key.length % 5) * 0.12, vol: 0.3 });
  }
  // The muzzle sits out past the hand; if a wall is between the frame and the muzzle, fire from the last clear point instead.
  clearMuzzle(m) {
    { // aiming at something as close as the barrel is long: the shot leaves from the centre line, short of the aim point, so it cannot pass beside it
      const ax = this.aimPoint.x - this.x, az = this.aimPoint.z - this.z, ad = Math.hypot(ax, az) || 1, d0 = Math.hypot(m.x - this.x, m.z - this.z), k = clamp((ad - d0) / 3, 0, 1);
      if (k < 1) { const f = Math.min(d0, Math.max(0.3, ad - 1.2)), cx = this.x + (ax / ad) * f, cz = this.z + (az / ad) * f; m.x = cx + (m.x - cx) * k; m.z = cz + (m.z - cz) * k; }
    }
    const dx = m.x - this.x, dz = m.z - this.z, d = Math.hypot(dx, dz);
    if (d < 0.5) return m;
    const hit = this.game.world.rayHit(this.x, this.z, dx / d, dz / d, d + 0.25);
    let lim = hit < d + 0.25 ? Math.max(0.3, hit - 0.3) : d;
    // a hostile standing inside the barrel's reach: start the shot in front of it, not past it
    for (const e of this.game.enemyTargets) { if (!e.alive || e.untargetable) continue; const ex = e.x - this.x, ez = e.z - this.z, u = (ex * dx + ez * dz) / d; if (u <= 0 || u > d + (e.radius || 1)) continue; const cx = ex - (dx / d) * u, cz = ez - (dz / d) * u, rr = (e.radius || 1) + 0.35; if (cx * cx + cz * cz < rr * rr) lim = Math.min(lim, Math.max(0.3, u - (e.radius || 1) - 0.3)); }
    if (lim < d) { const k = lim / d; m.x = this.x + dx * k; m.z = this.z + dz * k; }
    return m;
  }
  // Every hit the player lands passes through here (shots and swings).
  onHit(t, crit, melee) {
    const g = this.game, light = !t.isBoss && t.def && !t.static;
    if (this.fx) fxHit(this, t, crit, melee); // a tagging head, grapple arms, a combo's last swing
    if (this.tm) tmHit(this, t, melee, false, 0);
    bkOnHit(this, t); // coordinated Dim Sum / Funnel Pod cross-beams
    // pincers: nip the target's trigger hand, so it roots briefly and cannot fire for a while
    if (this.armK('pinch') && light && this.pinchCd <= 0 && Math.random() < this.armK('pinch')) { this.pinchCd = 3; this.cue('pinch', t.x, t.z); const held = control(t, 'stun', 0.6) > 0; if (held && t.cd !== undefined) t.cd = Math.max(t.cd || 0, 2.2); if (held && t.cd2 !== undefined) t.cd2 = Math.max(t.cd2 || 0, 2.2); if (held) t.burst = 0; g.fx.ring(t.x, t.z, 1.4, 0.3, 0.2, 0xffffff, 1.8, 1.2); }
    if (this.armK('pluck') && this.pluckCd <= 0 && t.def) { this.pluckCd = this.armK('pluck'); this.cue('pluck', t.x, t.z); g.dropScrap(t.x, t.z, 3); }
    if (melee) {
      if (this.armK('rend')) { this.cue('rend', t.x, t.z); t.shredT = Math.max(t.shredT || 0, this.armK('rend')); if (light && (this.clampCd || 0) <= g.time) { this.clampCd = g.time + 2.5; control(t, 'stun', 0.9); g.fx.ring(t.x, t.z, 1.2, 0.25, 0.2, 0xffffff, 1.6, 1.2); } } // the claw clamps shut on what it hits
      if (this.armK('grab') && light) { control(t, 'slow', 1.4); control(t, 'stun', 0.35); } // tentacles keep hold of what they touch
      if (this.armK('reap') && (this.sweepCd || 0) <= g.time) { this.sweepCd = g.time + 0.45; g.explode(t.x, t.z, 3.2, 20 + this.maxHp * 0.008, 0, { noFx: true }); g.fx.ring(t.x, t.z, 0.4, 3.2, 0.2, 0xffffff, 1.6, 1.2); } // the scythe carries on through everything beside the target
      if (this.armK('whip')) this.cue('whip', t.x, t.z), control(t, 'slow', 1.5);
      if (this.armK('haymaker') && t.knock) this.cue('haymaker', t.x, t.z), t.knock(Math.sin(this.aim) * 12, Math.cos(this.aim) * 12);
      if (this.armK('reap') && !t.alive) { this.cue('reap'); this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.armK('reap')); g.fx.sparks(this.x, 2, this.z, 4, 0x8dff6a, 4); }
    }
  }
  onKill(e) {
    if (this.armK('flourish')) this.cue('flourish'), this.flourT = 2; if (this.fx) fxKill(this, e); if (this.tm) tmKill(this, e); if (this.sh) shKill(this, e);
    bkOnKill(this, e); // Matcha Whisk / Resonance Mast status contagion
    if (this.sg.survive_scale) { const cap = 5 * (4 + 2 * this.sg.survive_scale); this._ssN = (this._ssN || 0) + 1; if (this._ssN % 5 === 0 && this._ssN <= cap) { this.sigFire('survive_scale', this.x, this.z, 0xffc0dc); this.game.floatText(this.x, 3.8, this.z, '+' + Math.round((this._ssN / 5) * 3) + '%', Theme.idx ? 'grim' : 'cozy'); } }
  }

  // Specials shared by the species pilots, one per kind.
  kindSpecial(k, v) {
    const g = this.game, fx = g.fx, col = this.mech.pal.G, x = this.x, z = this.z;
    const near = (R, fn) => { for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - x, e.z - z) <= R) fn(e); };
    fx.ring(x, z, 0.5, 3.6, 0.3, col, 2.2);
    const ax = this.aimPoint.x, az = this.aimPoint.z, sa = Math.sin(this.aim), ca = Math.cos(this.aim);
    // pilots that used to share a special each have their own take on it (species-data.js PKV)
    switch (v ? k + ':' + v : '') {
      case 'crit:b': { let best = null, bd = 1e9; for (const e of g.enemyTargets) if (e.alive) { const d = Math.hypot(e.x - ax, e.z - az); if (d < bd) { bd = d; best = e; } } if (best && bd < 12) { best.markT = 5; best.shredT = Math.max(best.shredT || 0, 5); fx.ring(best.x, best.z, 2.4, 0.4, 0.35, 0xffd84a, 2.4, 2.6); fx.beam(x, 2, z, best.x, 1.6, best.z, 0xffd84a, 0.12, 0.3, 2); } g.audio.play('crit'); return; }
      case 'haste:b': this.overT = 4; this.thornsT = 4; g.audio.play('buy'); return;
      case 'haste:c': this.overT = 3; this.dashCd = 0; this.invulnT = Math.max(this.invulnT || 0, 0.8); g.audio.play('dash', { pitch: 1.4 }); return;
      case 'barrier:b': this.barrier = Math.max(this.barrier || 0, 0) + 150; this.jellyT = 8; this.cleanse(4); g.audio.play('shield'); return;
      case 'slow:b': g.zones.add({ x: ax, z: az, r: 6.5, t: 6, type: 'slow' }); fx.ring(ax, az, 0.5, 6.5, 0.35, col, 2); g.audio.play('shield'); return;
      case 'slow:c': g.zones.add({ x, z, r: 5, t: 5, type: 'slow' }); this.regrowT = Math.max(this.regrowT || 0, 3); g.audio.play('repair'); return;
      case 'mark:b': near(10, (e) => { e.markT = 6; control(e, 'slow', 2.5); fx.ring(e.x, e.z, 1.6, 0.4, 0.3, 0x8dff6a, 2, 2.4); }); g.audio.play('optic', { pitch: 1.15 }); return;
      case 'stun:b': near(16, (e) => { const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 1; if ((dx * sa + dz * ca) / d < 0.86) return; if (!e.static) control(e, 'stun', 3); g.damage(e, 20, { x: e.x, z: e.z, y: 1.5, kind: 'sonar' }); fx.ring(e.x, e.z, 0.3, 1.6, 0.25, 0xd8dce4, 1.8, 2); }); fx.beam(x, 2, z, x + sa * 16, 2, z + ca * 16, 0xd8dce4, 0.5, 0.3, 2); g.audio.play('explode', { size: 1, vol: 0.4 }); return;
      case 'sentry:b': for (const s of [-1, 1]) g.zones.sentry(x + ca * s * 2.6, z - sa * s * 2.6, 10, 7 * this.dmgMul(), 5, this.mech.pal); g.audio.play('equip'); return;
      case 'gold:b': this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.08); this.energy = this.maxEnergy; this.dashCd = 0; fx.sparks(x, 2, z, 8, 0x8dff6a, 6); g.audio.play('repair'); return;
      case 'brake:b': g.slowT = Math.max(g.slowT || 0, 2); this.coldT = Math.max(this.coldT || 0, 4); g.audio.play('charge', { dur: 0.4 }); return;
      case 'burn:b': for (let i = 0; i < 6; i++) g.zones.add({ x: x + sa * (3.5 + i * 3.2), z: z + ca * (3.5 + i * 3.2), r: 2.4, t: 5, type: 'burn', dmg: 30 }); g.audio.play('vent'); fx.shake(0.2); return;
      case 'pull:b': g.zones.add({ x: ax, z: az, r: 8, t: 2.6, type: 'pull', dmg: 10 }); g.zones.add({ x: ax, z: az, r: 5, t: 6.5, type: 'slow' }); g.audio.play('glitch', { vol: 0.5 }); return;
      case 'cleanse:b': this.cleanse(4); this.crackT = Math.max(this.crackT || 0, 2); return;
      case 'strike:b': this.callStrikes(3, 112, 4.2); return;
      case 'strike:c': this.callStrikes(8, 46, 2.4); return;
      case 'thorns:b': this.thornsT = 4; this.barrier = Math.max(this.barrier || 0, 0) + 120; this.jellyT = Math.max(this.jellyT || 0, 6); g.audio.play('shield'); return;
    }
    switch (k) {
      case 'guard': this.invulnT = Math.max(this.invulnT || 0, 2.2); g.audio.play('shield'); fx.ring(x, z, 2.4, 2.4, 2.2, 0xffd27a, 1.6, 1.2); break;
      case 'heal': this.regrowT = 5; g.audio.play('repair'); break;
      case 'barrier': this.barrier = Math.max(this.barrier || 0, 0) + 220; this.jellyT = 8; g.audio.play('shield'); break;
      case 'slow': g.zones.add({ x, z, r: 7, t: 6, type: 'slow' }); g.audio.play('shield'); break;
      case 'burn': for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.zones.add({ x: x + Math.cos(a) * 5, z: z + Math.sin(a) * 5, r: 2.6, t: 5, type: 'burn', dmg: 30 }); } g.audio.play('vent'); fx.shake(0.2); break;
      case 'pull': g.zones.add({ x: this.aimPoint.x, z: this.aimPoint.z, r: 6, t: 3.5, type: 'pull', dmg: 16 }); g.audio.play('glitch', { vol: 0.5 }); break;
      case 'stun': near(11, (e) => { if (!e.static) control(e, 'stun', 2); g.damage(e, 30, { x: e.x, z: e.z, y: 1.5, kind: 'sonar' }); }); fx.ring(x, z, 1, 11, 0.4, 0xffffff, 2, 1); fx.shake(0.25); g.audio.play('explode', { size: 1, vol: 0.5 }); break;
      case 'haste': this.overT = 6; this.energy = this.maxEnergy; g.audio.play('buy'); break;
      case 'cool': this.heat = 0; this.overheated = false; this.ventT = 0; this.coldT = 5; g.audio.play('vent'); break;
      case 'crit': this.crackT = 4; g.audio.play('crit'); break;
      case 'thorns': this.thornsT = 6; g.audio.play('shield'); break;
      case 'cleanse': this.cleanse(6); break;
      case 'gold': this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.14); this.energy = this.maxEnergy; fx.sparks(x, 2, z, 8, 0x8dff6a, 6); g.audio.play('repair'); break; // a packed lunch: was a shower of coins, which only bought grind
      case 'mark': near(14, (e) => { e.markT = 6; fx.ring(e.x, e.z, 1.6, 0.4, 0.3, 0xffd84a, 2, 2.4); }); g.audio.play('optic', { pitch: 1.3 }); break;
      case 'strike': this.callStrikes(5, 80, 3.2); break;
      case 'sentry': { const sa = Math.sin(this.aim), ca = Math.cos(this.aim); g.zones.sentry(x + sa * 2.4, z + ca * 2.4, 12, 12 * this.dmgMul(), 5, this.mech.pal); g.audio.play('equip'); break; }
      case 'decoy': g.spawnDecoy(x, z, this.heading, 6); g.audio.play('glitch', { vol: 0.4 }); break;
      case 'finish': near(16, (e) => { if (!e.isBoss && e.maxHp && e.hp / e.maxHp < 0.25) { fx.beam(x, 2, z, e.x, 1.5, e.z, 0xffffff, 0.2, 0.25, 3); g.damage(e, e.hp + 10, { x: e.x, z: e.z, y: 1.5, crit: true, kind: 'rail' }); } }); g.audio.play('crit'); break;
      case 'brake': g.slowT = Math.max(g.slowT || 0, 3); g.audio.play('charge', { dur: 0.4 }); break;
    }
  }
  cleanse(T, healFrac = 0.08) {
    const g = this.game, fx = g.fx;
    this.slowT = 0; this.snareT = 0; this.rootT = 0; this.heat = 0; this.overheated = false; this.ventT = 0; this.immuneT = T;
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * healFrac);
    fx.ring(this.x, this.z, 0.4, 4, 0.4, 0xdff6ff, 2.2, 0.6);
    for (let i = 0; i < 14; i++) fx.lit.spawn(this.x + rand(-1, 1), rand(0.3, 1), this.z + rand(-1, 1), rand(-0.5, 0.5), rand(1.5, 4), rand(-0.5, 0.5), rand(0.5, 1), 0.2, 0.6, 0xffffff, 0xeaf6ff, -0.4, 1.5);
    g.audio.play('vent');
  }
  callStrikes(n, dmg, aoe) {
    const g = this.game, fx = g.fx;
    this.strikes = this.strikes || [];
    for (let i = 0; i < n; i++) {
      const a = rand(6.283), r = i ? Math.sqrt(Math.random()) * 5 : 0, sx = this.aimPoint.x + Math.cos(a) * r, sz = this.aimPoint.z + Math.sin(a) * r, t = 0.7 + i * 0.16;
      this.strikes.push({ x: sx, z: sz, t, dmg, aoe });
      fx.telegraph(sx, sz, aoe, t, Theme.idx ? 0xff7a2a : 0x6fd0ff);
    }
    g.audio.play('warn1', { vol: 0.7 });
  }

  // Pilot special (F).
  special() {
    this.mech.emote('roar');
    if (this.sg.pull_start) { this.game.zones.add({ x: this.x, z: this.z, r: 4.5 + this.sg.pull_start, t: 2.5, type: 'pull', dmg: 10 }); this.sigFire('pull_start', this.x, this.z, 0xc48aff); }
    const g = this.game, fx = g.fx, id = this.pilot.id;
    this.specCd = this.pilot.cd * (this.stats.kit ? 0.8 : 1) * ((this.top && this.top.special) || 1); // a matched head and body: the driver's special comes round a fifth sooner
    g.banner(this.pilot.special, 'good', 1.1);
    switch (id) {
      default: this.kindSpecial(this.pilot.sk, this.pilot.sv); break;
      case 'p_tortoise': this.shellT = 2.6; g.audio.play('shield'); g.audio.play('land', { vol: 0.5 }); fx.ring(this.x, this.z, 0.5, 3.4, 0.3, 0xffd27a, 2); break;
      case 'p_bat': {
        const R = 17;
        for (let i = 0; i < 3; i++) fx.ring(this.x, this.z, 0.5 + i * 1.5, R - i * 3, 0.5 + i * 0.12, i % 2 ? 0xffffff : 0xc89aff, 2, 1.0 + i * 0.4);
        for (const e of g.enemyTargets) {
          if (!e.alive || Math.hypot(e.x - this.x, e.z - this.z) > R) continue;
          if (!e.static) control(e, 'stun', 2.5); e.markT = 6;
          g.damage(e, 40, { x: e.x, z: e.z, y: 1.6, kind: 'sonar' });
        }
        g.audio.play('optic', { pitch: 1.45, vol: 0.65 }); g.audio.play('dash', { vol: 0.6 }); fx.shake(0.2);
        break;
      }
      case 'p_tiger': {
        let dx = this.aimPoint.x - this.x, dz = this.aimPoint.z - this.z; const d = Math.hypot(dx, dz) || 1, k = Math.min(1, 15 / d);
        const lim = g.world.half - 2;
        this.leap = { x0: this.x, z0: this.z, x1: clamp(this.x + dx * k, -lim, lim), z1: clamp(this.z + dz * k, -lim, lim), t: 0, T: 0.4 };
        this.dashT = 0; g.audio.play('jump'); fx.dust(this.x, this.z, 10, 0.5, 4);
        break;
      }
      case 'p_seal': this.heat = 0; this.overheated = false; this.ventT = 0; this.coldT = 5; epShedPips(this); g.audio.play('vent'); fx.ring(this.x, this.z, 0.5, 4, 0.4, 0x9ae8ff, 2); for (let i = 0; i < 14; i++) fx.lit.spawn(this.x + rand(-1, 1), rand(0.5, 2.5), this.z + rand(-1, 1), rand(-2, 2), rand(1, 3), rand(-2, 2), rand(0.5, 1), 0.2, 0.6, 0xe8faff, 0xbfefff, -0.3, 1.5); break;
      case 'p_newt': this.regrowT = 5; g.audio.play('repair'); break;
      case 'p_giraffe': g.spawnDecoy(this.x, this.z, this.heading, 6); g.audio.play('glitch', { vol: 0.4 }); break;
      case 'p_lobster': this.crackT = 5; g.audio.play('crit'); g.audio.play('equip'); fx.ring(this.x, this.z, 0.5, 3.4, 0.3, 0xffd84a, 2.2); break;
      case 'p_cheetah': g.slowT = 5; g.audio.play('charge', { dur: 0.4 }); fx.ring(this.x, this.z, 0.5, 9, 0.5, 0xffffff, 2); g.px.fx.flash = Math.max(g.px.fx.flash, 0.25); break;
    }
  }

  get canFire() { return this.alive && this.control && !this.overheated && this.ventT <= 0 && this.y < 0.3; }

  addHeat(h) {
    if (this.coldT > 0) return;
    if (this.bk && this.bk.overCoolT > 0) h *= 0.5;
    if (this.bk && this.bk.autoloadT > 0) h *= 0.5;
    if (this.tmHeat) h *= this.tmHeat;
    this.heat += h;
    if (this.heat >= this.heatCap && !this.overheated) {
      if (this.sg.iceberg_lock && (this._iceAt === undefined || this.game.time - this._iceAt > 36 - 6 * this.sg.iceberg_lock)) { this._iceAt = this.game.time; this.heat = this.heatCap * 0.3; this.sigFire('iceberg_lock', this.x, this.z, 0xbfefff); this.game.audio.play('vent'); this.game.floatText(this.x, 3.6, this.z, Theme.idx ? 'HEAT DUMP' : 'Chilled!', Theme.idx ? 'grim' : 'cozy'); return; }
      if (this.ext.tea && !this._tea) { this._tea = true; this.heat = 0; this.game.audio.play('vent'); this.game.banner(['Citrus Tea!', 'COOLANT CHARGE'], 'good', 1); return; }
      this.heat = this.heatCap; this.overheated = true;
      if (this.game.zones) { this.game.zones.add({ x: this.x, z: this.z, r: 3.4, t: 3, type: 'burn', dmg: 28 }); this.game.fx.ring(this.x, this.z, 0.5, 3.4, 0.3, Theme.idx ? 0xff5a1a : 0xffffff, 2.2, 0.8); }
      this.game.audio.play('overheat');
      if (this.fx) fxOverheat(this); // an overheat-burst core
      this.game.banner(['TOO SPICY!', 'OVERHEAT'], 'warn', 1.2);
      if (this.ext.overdrive) { this.game.explode(this.x, this.z, 6.5, 150, 0, { big: true }); this.game.fx.ring(this.x, this.z, 1, 7, 0.35, 0xff9a3c, 2.2); }
    }
  }

  fireAngle(m) {
    const A = this.fxAim || this.aimPoint, dx = A.x - m.x, dz = A.z - m.z; // fxAim: where a lead sight or tracking arms put the shot (framefx.js)
    if (dx * dx + dz * dz < 20) return dx * dx + dz * dz > 0.5 ? Math.atan2(dx, dz) : this.aim;
    return this.aim + clamp(angDiff(this.aim, Math.atan2(dx, dz)), -0.3, 0.3);
  }

  melee(gun, dmg, crit) {
    runMelee(this, gun, dmg, crit);
  }

  // i = 0 left pack, 1 right pack
  useBack(pressed, held, i = 0) {
    this.backI = i; this.back = this.backs[i]; this.backCd = this.backCds[i]; this.charges = this.chargesArr[i];
    const cd0 = this.backCd;
    bkUse(this, pressed, held, i);
    if (this.sg.copy_luck && cd0 <= 0 && this.backCds[i] > 1 && (this._luckN = (this._luckN || 0) + 1) % (4 - Math.min(2, this.sg.copy_luck)) === 0) {
      this.backCds[i] = 0.4;
      this.sigFire('copy_luck', this.x, this.z, 0xffe08a);
      this.game.floatText(this.x, 3.6, this.z, Theme.idx ? 'ECHO' : 'Lucky!', Theme.idx ? 'grim' : 'cozy');
    }
    this.backCd = this.backCds[i]; this.charges = this.chargesArr[i];
  }

  _salvo(dt) {
    bkSalvoTick(this, dt);
  }

  takeDamage(d, info = {}) {
    if (!this.alive || this.untargetable) return 0;
    const g = this.game;
    if (g.state === 'won' || g.state === 'bossdying') return 0; // nothing hurts once the mission is won (or its boss is falling)
    if (info.atk !== undefined && info.share > 0) this.bossShove = true; // a boss attack's push keeps at least 1 - bossCut of itself on any build (framefx.js fxPre; agreed with boss-core2)
    const front = info.dx !== undefined && -(info.dx * Math.sin(this.aim) + info.dz * Math.cos(this.aim)) > 0.3;
    if (this.top && this.top.brace < 1 && info.kind === 'ram') d *= this.top.brace; // Breadstick Guard: marked hits hurt a little less
    if (this.fx && !(this.shellT > 0 || this.invulnT > 0)) { d = fxDamage(this, d, info, front); if (d <= 0) return 0; } // parry, guard stance, planted stance, a warned hit from behind, energy screen, thermal plating (framefx.js)
    if (this.tm && d > 0) tmHurt(this, d, info); // a sensor tail marks whoever hit you
    if (this.tm && d > 0 && !(this.shellT > 0 || this.invulnT > 0)) { d = tmSoften(this, d, info); if (d <= 0) return 0; }
    if (this.sh && d > 0 && !(this.shellT > 0 || this.invulnT > 0)) d = shDamage(this, d, info);
    if (this.sg.formation_captain && d > 0 && g.allies && g.allies.nearest && g.allies.nearest(this.x, this.z, 12)) { d *= 1 - 0.12 * this.sg.formation_captain; this.sigFire('formation_captain', this.x, this.z, 0xffd84a); } // a friend at your side takes some of the heat
    if (this.sg.taunt_guard && front) { d *= 1 - (this.stillT > 0.5 ? 0.2 : 0.1) * this.sg.taunt_guard; this.sigFire('taunt_guard', this.x + Math.sin(this.aim) * 1.4, this.z + Math.cos(this.aim) * 1.4, 0xffd27a); }
    if (this.sg.thorns && d > 0) { const ne = g.nearestEnemy(this.x, this.z, 9); if (ne) { g.damage(ne, d * 0.2 * this.sg.thorns, { x: ne.x, z: ne.z, y: 1.5, kind: 'thorn' }); this.sigFire('thorns', ne.x, ne.z, 0x8fd05a); } }
    // arm and leg signatures
    if (this.armK('catch') && d > 0 && this.catchCd <= 0 && !(this.shellT > 0 || this.invulnT > 0)) { this.catchCd = this.armK('catch'); this.cue('catch'); g.fx.ring(this.x, this.z, 0.4, 2, 0.2, 0xffffff, 2, 1.6); g.audio.play('shield', { vol: 0.5, pitch: 1.4 }); g.floatText(this.x, 3.6, this.z, Theme.idx ? 'CAUGHT' : 'Got it!', Theme.idx ? 'grim' : 'cozy'); return 0; }
    if (this.armK('cushion') && info.kind === 'blast') this.cue('cushion'), d *= 1 - this.armK('cushion');
    if (this.legK('planted') && this.stillT > 0.3) d *= 1 - this.legK('planted');
    // the shark's bow wave and a cart's plough: on the move, what comes from in front lands softer
    if ((this.legK('breach') || this.legK('plough')) && front && this.moving) { const pk = this.legK('breach') || this.legK('plough'); this.cue(this.legK('breach') ? 'breach' : 'plough', this.x + Math.sin(this.aim) * 1.2, this.z + Math.cos(this.aim) * 1.2); d *= 1 - pk; }
    d = exoDamage(this, d, info, front);
    // a sidewinder going sideways is hard to tag with a shot
    if (this.legK('sidewind') && info.kind !== 'blast' && this.moving && Math.abs(Math.sin(angDiff(this.heading, this.aim))) > 0.8) d *= 0.75;
    // quills: whoever is close when it is hurt gets prickled
    if (this.legK('quills') && d > 0 && !(this.quillT > 0)) { this.quillT = 0.8; this.cue('quills'); g.explode(this.x, this.z, 3, this.legK('quills'), 0, { noFx: true, silent: true }); g.fx.ring(this.x, this.z, 0.4, 3, 0.2, 0xfff1d0, 1.4); }
    if (this.legK('glide') && info.kind === 'flame' && info.dx === undefined) d *= 0.5;
    // Anchor legs: measured, the old 25% cap never engaged (the biggest marked hit is about 5% of hull), so it neither helped nor broke telegraphs.
    // Now any single hit above 6% of hull has the part above that line halved: big marked hits still hurt (about a fifth less), small fire is untouched.
    if (this.legK('anchor') && d > this.maxHp * 0.06) { this.cue('anchor'); d = this.maxHp * 0.06 + (d - this.maxHp * 0.06) * 0.5; }
    if (this.legK('toboggan') && d > 0) this.cue('toboggan'), this.freeDash = true;
    if (!(this.shellT > 0 || this.invulnT > 0)) { d = bkDamage(this, d, info); if (d <= 0) return 0; }
    if (this.ext.boba && !this._boba && d > 40) { this._boba = true; g.slowT = Math.max(g.slowT || 0, 3); g.banner(['Boba Night Tea!', 'REFLEX BUFFER'], 'good', 1); }
    if (!(this.shellT > 0 || this.invulnT > 0)) d = defSoften(this, d, info); // a resistance to what threw it, a graze just after a dash, plating off every hit; a boss attack keeps its floor (defencefx.js)
    if (this.shellT > 0 || this.invulnT > 0) { g.fx.sparks(info.x ?? this.x, 1.8, info.z ?? this.z, 3, 0xffd27a, 6); g.audio.play('shield', { vol: 0.5 }); if (this.invulnT > 0 && !(this.shellT > 0) && g.fx.feedback) g.fx.feedback('dodge', this, info, g); return 0; }
    if (this.barrier > 0 && !this.shieldOn) {
      const a = Math.min(this.barrier, d);
      this.barrier -= a; d -= a; this.sinceHit = 0;
      g.fx.sparks(info.x ?? this.x, 1.8, info.z ?? this.z, 3, 0xffffff, 6);
      if (this.barrier <= 0) g.fx.ring(this.x, this.z, 0.8, 3, 0.25, 0xffffff, 1.6);
      if (d <= 0) { g.audio.play('shield', { vol: 0.6 }); return 0; }
    }
    if (this.shieldOn) {
      this.energy -= d * 0.24; this.regenDelay = 0.8;
      g.audio.play('shield');
      g.fx.sparks(info.x ?? this.x, 1.8, info.z ?? this.z, 4, this.mech.pal.G, 7);
      if (this.energy <= 0) { this.energy = 0; this.shieldOn = false; this.shieldBreak = 2.5; g.fx.ring(this.x, this.z, 1, 4, 0.3, this.mech.pal.G, 2); g.audio.play('overheat'); }
      return 0;
    }
    if (this.dashT > 0 && this.stats.dash.type === 'ram') d *= 0.4;
    if (this.dashT > 0 && this.stats.dash.type === 'roll') d *= 0.5;                    // tucked up: knocks land at half strength
    if (this.meleeRush) d *= 0.45;
    if (this.flying && info && info.kind) d *= 1.12;                                    // thin-skinned and out in the open
    if (this.legK('flywheel') && this.spin < 0.15 && this.dashT <= 0 && info && info.kind) d *= 1.12; // a wheel standing still is a sitting target
    if (this.ward > 0) { d = defWard(this, d, info); if (d <= 0) return 0; } // the shield layer soaks what it can first
    this.hp -= d; this.sinceHit = 0;
    g.stats.dmgTaken += d; g.stats.low = Math.min(g.stats.low ?? 1, Math.max(0, this.hp) / (this.maxHp || 1)); // lowest hull share seen: a challenge card reads it
    this.mech.flash = 0.45; this.hurtFlash = 1;
    if (info.dx !== undefined) this.mech.hit(info.dx, info.dz, d * 2); else this.mech.sq = Math.min(0.18, (this.mech.sq || 0) + 0.06);
    g.fx.shake(clamp(d / 120, 0.08, 0.4));
    g.onPlayerHurt(d);
    g.audio.play('hurt', { vol: clamp(0.4 + d / 60, 0.4, 1) });
    if (this.hp <= 0 && g.bare) {
      this.hp = 1;
    } else if (this.hp <= 0 && this.lastStand) {
      this.lastStand = false; this.hp = 1; this.invulnT = 3;
      g.explode(this.x, this.z, 8, 160, 0, { big: true }); g.proj.clearTeam(1);
      g.banner(['Doggy bag! Still standing!', 'EMERGENCY PROTOCOL'], 'warn', 2); g.hitstop(0.12); g.px.fx.flash = 0.5;
    } else if (this.hp <= 0) { this.hp = 0; this.die(); }
    return d;
  }

  die() {
    const g = this.game;
    this.alive = false;
    for (const gun of this.guns) gun.stop();
    if (this._fam) g.audio.loop('drive:' + this._fam, false);
    this.shieldOn = false;
    g.fx.explosion(this.x, 1.6, this.z, 4.5, { debris: [this.mech.pal.A, this.mech.pal.B, 0x4a5160] });
    g.fx.debris(this.x, 2, this.z, 26, [this.mech.pal.A, this.mech.pal.B, 0x4a5160], 13);
    g.audio.play('explode', { size: 3 });
    g.px.fx.flash = 0.7;
    if (!g.horror && g.zones) { g.zones.dish(this, 0); this.mech.root.visible = false; } else if (g.wrecks) this.mech.shatter(g); else this.mech.root.visible = false;
    if (this.shieldMesh) this.shieldMesh.visible = false;
    g.onPlayerDeath();
  }

  update(dt, input, px) {
    const g = this.game, fx = g.fx, S = this.stats, mech = this.mech;
    if (!this.alive) return;
    if (this.spritzT > 0) this.spritzT = Math.max(0, this.spritzT - dt);
    if (this.fx) fxPre(this);
    const ctl = this.control;
    // ---- aim ----
    if (ctl) px.screenToGround(input.mx, input.my, 1.5 + (this.gy || 0), this.aimPoint);
    const wantAim = Math.atan2(this.aimPoint.x - this.x, this.aimPoint.z - this.z);
    { // arms swing at their rate, ease into the last few degrees, and never crawl: heavy arms are slower, not unresponsive
      const df = angDiff(this.aim, wantAim), rate = Math.max(7, this.aimRate * (TUNE.aimSnap ?? 1.2)), ease = Math.min(1, Math.abs(df) / (TUNE.aimEase ?? 0.22));
      this.aim += clamp(df, -rate * dt * (0.35 + 0.65 * ease), rate * dt * (0.35 + 0.65 * ease)); }

    // ---- movement ----
    let ix = 0, iz = 0;
    if (ctl) {
      const [ax, ay] = input.axis();
      const rx = px.right.x, rz = px.right.z, rl = Math.hypot(rx, rz) || 1;
      const ux = -px.viewDir.x, uz = -px.viewDir.z, ul = Math.hypot(ux, uz) || 1;
      ix = (rx / rl) * ax + (ux / ul) * ay; iz = (rz / rl) * ax + (uz / ul) * ay;
      const l = Math.hypot(ix, iz);
      if (l > 0) { ix /= l; iz /= l; }
    }
    if (this.planted) { ix = 0; iz = 0; } // anchored: the frame stays where it is planted
    if (this.rootT > 0) { this.rootT -= dt; ix = 0; iz = 0; this.vx *= 0.72; this.vz *= 0.72; } // pinned briefly by a jaw snare
    if (this.snareT > 0) { this.snareT -= dt; if (Math.random() < dt * 16) fx.glow.spawn(this.x + rand(-0.7, 0.7), rand(0.2, 0.9), this.z + rand(-0.7, 0.7), 0, 0.4, 0, 0.35, 0.14, 0.03, 0xffffff, Theme.idx ? 0xe050ff : 0xf09020, 0, 0, 0, 1.8); }
    this.moving = ix !== 0 || iz !== 0;
    const dash = S.dash;
    this.dashCd -= dt;
    if (ctl && input.hit('Space')) this.dashBuf = TUNE.dashBuffer ?? 0.14; else this.dashBuf = (this.dashBuf || 0) - dt; // a dash pressed a moment early still fires
    const jammed = this.rootT > 0 || this.snareT > 0;
    if (jammed && ctl && this.dashBuf > 0) { this.dashBuf = 0; if ((g.time || 0) - (this._jamSay ?? -9) > 1.2) { this._jamSay = g.time || 0; g.audio.play('clank', { vol: 0.4, pitch: 1.6 }); g.floatText(this.x, 3.8, this.z, Theme.idx ? 'THRUSTERS JAMMED' : 'Too sticky to hop!', 'warn'); } }
    if (dash.type === 'anchor' && this.fx) { fxAnchor(this, ctl && !jammed && !this.leap && this.dashBuf > 0, dt); this.dashBuf = 0; } // the dash key plants the frame or lets it go
    if (ctl && !jammed && !this.leap && this.dashBuf > 0 && this.dashCd <= 0 && this.dashT <= 0 && this.energy >= dash.cost * 0.5) {
      if (this.ext.dashmine) { const mx = this.x, mz = this.z; g.fx.telegraph(mx, mz, 4.2, 0.35, 0x6ff2ff); this.mines = this.mines || []; this.mines.push({ x: mx, z: mz, t: 0.35 }); }
      this.energy -= this.freeDash ? 0 : dash.cost * 0.5; this.regenDelay = 0.5;
      if (this.freeDash) { this.freeDash = false; fx.ring(this.x, this.z, 0.3, 2, 0.2, 0x9ae8ff, 2, 0.8); }
      // the gap after a dash follows the legs' own recovery (dash.cd): a standard boost (0.9) keeps the old 0.25 s, a ram waits longer,
      // quick legs less. It was a flat 0.25 s, so leg recovery, the weight curve and anything that shortens it did nothing.
      this.dashT = dash.time; this.dashCd = dash.time + 0.25 * clamp((dash.cd || 0.9) / 0.9, 0.4, 2.6); this.dashHold = 0; this.stickyT = 0; this.skidT = 0; this.dashBuf = 0;
      if (this.sg.pepper_dash && g.time - (this._pepAt ?? -9) > 3) { this._pepAt = g.time; this.overT = Math.max(this.overT || 0, 0.5 + 0.25 * this.sg.pepper_dash); this.sigFire('pepper_dash', this.x, this.z, 0xff5a3a); }
      if (this.legK('slip')) this.cue('slip'), this.invulnT = Math.max(this.invulnT || 0, 0.2);
      defDash(this);
      if (this.armK('gust')) { this.cue('gust'); for (const e of g.enemyTargets) { const qx = e.x - this.x, qz = e.z - this.z, q = Math.hypot(qx, qz) || 1; if (e.alive && e.knock && q < 5) e.knock((qx / q) * this.armK('gust') * 1.6, (qz / q) * this.armK('gust') * 1.6); } fx.ring(this.x, this.z, 0.6, 5, 0.3, 0xffffff, 1.8, 1.2); }
      if (this.moving) { this.dashX = ix; this.dashZ = iz; } else { this.dashX = Math.sin(this.aim); this.dashZ = Math.cos(this.aim); }
      if (this.fx) fxDashStart(this, ix, iz); // a strafe goes across the aim; a hop is briefly untouchable; a light frame may go twice; a kinetic core dumps heat
      exoDashStart(this);
      seasonDash(this);
      this.ramHit.clear();
      if (dash.type === 'jump') g.audio.play('jump');
      else if (dash.type === 'skate') g.audio.play('skate');
      else if (dash.type === 'hop') g.audio.play('hop');
      else g.audio.play('dash', dash.type === 'strafe' ? { pitch: 1.25 } : undefined);
      fx.ring(this.x, this.z, 0.5, 2.6, 0.25, 0xffffff, 1.4);
      fx.dust(this.x, this.z, 8, 0.5, 4);
      if (dash.type === 'ram') this.heading = Math.atan2(this.dashX, this.dashZ);
    }
    if (this.dashT > 0) {
      this.sprinting = false;
      this.dashT -= dt; this.dashHold += dt;
      exoDashStep(this, dt);
      ewDashTick(this);
      if ((this.sg.sticky_lane || this.legK('wake')) && (this.stickyT = (this.stickyT || 0) - dt) <= 0) { this.stickyT = 0.25; if (this.legK('wake')) this.cue('wake'); g.zones.add({ x: this.x, z: this.z, r: 1.4 + 0.3 * (this.sg.sticky_lane || 1), t: 3, type: 'slow' }); if (this.sg.sticky_lane) this.sigFire('sticky_lane', this.x, this.z, 0xc8802a, true); }
      // skid marks behind a dashing frame
      if (dash.type !== 'jump' && dash.type !== 'glide' && dash.type !== 'burrow' && (this.skidT = (this.skidT || 0) - dt) <= 0) { this.skidT = 0.05; const a = Math.atan2(this.dashX, this.dashZ), ox = this.dashZ * 0.55, oz = -this.dashX * 0.55; fx.skid(this.x + ox, this.z + oz, a); fx.skid(this.x - ox, this.z - oz, a); }
      const trmp = this.legK('trample') || (this.legK('breach') ? 42 : 0); // the shark hull bowls guests over too
      if (trmp) for (const e of g.enemyTargets) { if (!e.alive || this.ramHit.has(e)) continue; if (Math.hypot(e.x - this.x, e.z - this.z) < this.radius + e.radius + 0.4) { this.ramHit.add(e); if (this.legK('trample')) this.cue('trample', e.x, e.z); if (e.knock) e.knock(this.dashX * 11, this.dashZ * 11); g.damage(e, trmp * (this.bodyK || 1), { x: e.x, z: e.z, y: 1.5, dx: this.dashX, dz: this.dashZ, kind: 'ram' }); fx.shake(0.1); } }
      // persistent dash: hold Space to keep going (it drains pep), and steer with the movement keys
      const sustain = dash.type === 'boost' || dash.type === 'roll' || dash.type === 'ram'; // the newer verbs (slide, hop, wall-kick, strafe) are one push each
      if (sustain && ctl && input.down('Space') && this.energy > 1 && this.dashT < 0.08) { this.dashT = 0.08; this.energy -= dash.cost * 0.85 * (1 - this.legK('belly')) * dt; this.regenDelay = 0.5; this.dashCd = 0.3; }
      if ((sustain || dash.type === 'skate') && this.moving) {
        const tk = S.turn * 0.55 * dt * (this.dashTurnK || 1) * (dash.type === 'skate' ? 1.6 : 1); // a rudder tail and a slide both steer harder
        const cur = Math.atan2(this.dashX, this.dashZ), na = cur + clamp(angDiff(cur, Math.atan2(ix, iz)), -tk, tk);
        this.dashX = Math.sin(na); this.dashZ = Math.cos(na);
        if (dash.type === 'ram') this.heading = na;
      }
      if (dash.type === 'ram' && this.dashHold % 0.7 < dt) this.ramHit.clear();
      // a shot that only just misses a dashing frame gives a little pep back
      for (const p of g.proj.list) if (p.team === 1 && !p.grazed && !p.dead && Math.hypot(p.x - this.x, p.z - this.z) < 2.1) { p.grazed = true; this.energy = Math.min(this.maxEnergy, this.energy + (this.legK('slip') ? 14 : 7)); fx.glow.spawn(this.x, 2.6, this.z, 0, 3, 0, 0.3, 0.2, 0.03, 0xffffff, mech.pal.G, 0, 0, 0, 2.4); if (fx.feedback) fx.feedback('graze', this, {}, g); }
      // shoulder light hostiles aside
      if (dash.type === 'boost' || dash.type === 'roll') for (const e of g.enemyTargets) { if (!e.alive || this.ramHit.has(e) || !e.knock) continue; if (Math.hypot(e.x - this.x, e.z - this.z) < this.radius + e.radius + 0.3) { this.ramHit.add(e); e.knock(this.dashX * 9, this.dashZ * 9); g.damage(e, 14 * (this.bodyK || 1), { x: e.x, z: e.z, y: 1.5, dx: this.dashX, dz: this.dashZ, kind: 'ram' }); if (this.tm) tmHit(this, e, false, true, 0); fx.shake(0.1); } }
      for (const o of g.world.obstacles) if (o.alive && o.hp !== undefined && !o.explosive && Math.abs(o.x - this.x) < o.hx + this.radius + 0.3 && Math.abs(o.z - this.z) < o.hz + this.radius + 0.3) g.damageObstacle(o, 999);
      const k = (dash.type === 'jump' || dash.type === 'glide' || dash.type === 'burrow' || dash.type === 'skate' || dash.type === 'hop' ? 1 : dash.type === 'ram' ? Math.min(1.3, 0.75 + this.dashHold * 0.22) : 0.62 + 0.38 * clamp(this.dashT / dash.time, 0, 1)) * (this.kickK || 1);
      this.vx = this.dashX * dash.speed * k; this.vz = this.dashZ * dash.speed * k;
      const t = 1 - this.dashT / dash.time;
      if (dash.type === 'jump') {
        this.y = Math.sin(Math.PI * clamp(t, 0, 1)) * 3.4;
        this.untargetable = this.y > 0.8;
      } else if (dash.type === 'hop') { this.y = this.dashT > 0 ? Math.sin(Math.PI * clamp(t, 0, 1)) * 0.9 : 0; // a quick skip: off the floor, still in plain sight
      } else if (dash.type === 'glide') {
        // a long low arc: over gaps, puddles and anything lying on the floor, but still in plain sight
        this.y = Math.sin(Math.PI * clamp(t, 0, 1)) * 1.9;
        // it clears a gap of about ten units; past the top of the arc it is held to ground it can land on, so it never sets down in the drink
        if (t > 0.55) { const gx = this.x, gz = this.z; g.world.collide(this); if (Math.hypot(this.x - gx, this.z - gz) > 0.05) { this.dashX *= 0.2; this.dashZ *= 0.2; } }
        if (Math.random() < dt * 30) fx.lit.spawn(this.x + rand(-0.8, 0.8), this.y + rand(0.6, 1.6), this.z + rand(-0.8, 0.8), -this.dashX * rand(2, 5), rand(-0.3, 0.3), -this.dashZ * rand(2, 5), rand(0.3, 0.6), 0.16, 0.3, 0xffffff, Theme.idx ? 0xa8c8e8 : 0xfff6e0, 0, 0.6);
      } else if (dash.type === 'burrow') {
        // under the floor: nothing can reach it, and a crack runs along above so everyone can see where it is going
        this.y = -0.5 - 3 * Math.sin(Math.PI * clamp(t, 0, 1)); this.untargetable = true;
        if ((this.crackT = (this.crackT || 0) - dt) <= 0) { this.crackT = 0.04; fx.skid(this.x, this.z, Math.atan2(this.dashX, this.dashZ)); fx.dust(this.x, this.z, 2, 0.5, 2.5); }
        if (this.dashT < 0.3 && !this._emergeTold) { this._emergeTold = true; fx.telegraph(this.x + this.dashX * dash.speed * this.dashT, this.z + this.dashZ * dash.speed * this.dashT, 3.5, Math.max(0.1, this.dashT), Theme.idx ? 0xffb060 : 0xfff0c0); }
      } else {
        // thruster wash (war layer) or a trail of flour and crumbs (market)
        if (!Theme.idx) { if (Math.random() < dt * 50) fx.lit.spawn(this.x - this.dashX * 0.8 + rand(-0.4, 0.4), rand(0.2, 0.9), this.z - this.dashZ * 0.8 + rand(-0.4, 0.4), -this.dashX * rand(1, 3), rand(0.5, 2), -this.dashZ * rand(1, 3), rand(0.4, 0.8), 0.2, 0.5, 0xffffff, 0xfff0e0, -0.3, 1.5); if (Math.random() < dt * 20) fx.lit.spawn(this.x + rand(-0.4, 0.4), 0.3, this.z + rand(-0.4, 0.4), rand(-1, 1), rand(2, 4), rand(-1, 1), 0.8, 0.08, 0.08, 0xe6ac62, 0xc88a42, 14, 0.4, 1); }
        else for (let i = 0; i < 2; i++) fx.glow.spawn(this.x - this.dashX * 1.0 + rand(-0.4, 0.4), rand(0.5, 1.6), this.z - this.dashZ * 1.0 + rand(-0.4, 0.4), -this.dashX * rand(4, 9), rand(0, 1), -this.dashZ * rand(4, 9), rand(0.1, 0.22), 0.4, 0.05, 0xffffff, mech.pal.G, 0, 0, 0, 2.2);
        if (Math.random() < dt * 40) fx.dust(this.x, this.z, 1, 0.4, 2);
      }
      if (dash.type === 'ram') {
        for (const e of g.enemyTargets) {
          if (!e.alive || this.ramHit.has(e)) continue;
          if (Math.hypot(e.x - this.x, e.z - this.z) < this.radius + e.radius + 0.5) {
            this.ramHit.add(e);
            g.damage(e, 90 * (this.bodyK || 1) * (this.exoRamK || 1) * Math.min(2.2, 1 + this.dashHold * 0.45) * (this.pilot.id === 'p_tiger' ? 1.2 : 1), { x: e.x, z: e.z, y: 1.5, dx: this.dashX, dz: this.dashZ, kind: 'ram' });
            if (e.knock) e.knock(this.dashX * 14, this.dashZ * 14);
            if (this.tm) tmHit(this, e, false, true, 0);
            fx.shake(0.3); g.hitstop(0.05);
          }
        }
      }
      if (this.dashT <= 0) {
        if (dash.type !== 'skate') { this.vx *= 0.75; this.vz *= 0.75; } // a slide comes out at full speed
        this.afterDashT = 0.7; this.fanDashT = 1.4; this.ramHit.clear(); this.kickK = 1;
        exoDashEnd(this);
        if (this.legK('springkick') || this.legK('pounce')) { // (a jump's landing counts: measured, these never fired on the three jumping legs that carry them)
          const pn = this.legK('pounce'), dm = pn || this.legK('springkick'), rr = pn ? 3 : 3.5; this.cue(pn ? 'pounce' : 'springkick');
          g.explode(this.x, this.z, rr, dm, 0, { noFx: true, silent: true });
          if (pn) for (const e of g.enemyTargets) if (e.alive && !e.isBoss && e.def && !e.static && Math.hypot(e.x - this.x, e.z - this.z) < rr + e.radius) control(e, 'stun', 0.5);
          fx.ring(this.x, this.z, 0.5, rr, 0.25, 0xffffff, 1.8); fx.dust(this.x, this.z, 8, 0.5, 4); fx.shake(0.14); g.audio.play('land', { vol: 0.5 }); fx.splat(this.x, this.z, 0.7);
        }
        // the cobra: reared up and still for a breath beforehand, the dash ends in a lunge
        if (this.legK('rearup') && this._rear > 0 && dash.type !== 'jump') {
          this._rear = 0; const rr = 3.2; this.cue('rearup');
          g.explode(this.x, this.z, rr, this.legK('rearup'), 0, { noFx: true, silent: true });
          for (const e of g.enemyTargets) if (e.alive && !e.isBoss && e.def && !e.static && Math.hypot(e.x - this.x, e.z - this.z) < rr + e.radius) control(e, 'stun', 0.6);
          fx.ring(this.x, this.z, 0.5, rr, 0.25, 0xffffff, 1.8); fx.dust(this.x, this.z, 8, 0.5, 4); fx.shake(0.14); g.audio.play('land', { vol: 0.5 });
        }
        if (dash.type === 'glide') {
          // set down with a gust: light hostiles are shoved back, nobody is hurt
          this.y = 0; g.world.collide(this);
          for (const e of g.enemyTargets) { const qx = e.x - this.x, qz = e.z - this.z, q = Math.hypot(qx, qz) || 1; if (e.alive && e.knock && !e.isBoss && q < 3.6 + (e.radius || 0)) e.knock((qx / q) * 8, (qz / q) * 8); }
          fx.ring(this.x, this.z, 0.5, 3.6, 0.3, 0xffffff, 1.2, 1.0); fx.dust(this.x, this.z, 6, 0.5, 3.5); g.audio.play('land', { vol: 0.35, pitch: 1.3 });
          if (mech.walker) mech.walker.reset(mech.root);
        }
        if (dash.type === 'burrow') {
          // up through the floor with a thump
          this.y = 0; this.untargetable = false; this._emergeTold = false; g.world.collide(this);
          g.explode(this.x, this.z, 3.5, 55, 0, { silent: true, noFx: true });
          fx.ring(this.x, this.z, 0.5, 3.5, 0.3, 0xffffff, 1.8); impact(g, this.x, this.z, 1.3, { heavy: false }); fx.dust(this.x, this.z, 12, 0.7, 5); fx.shake(0.16); g.audio.play('land', { vol: 0.5, pitch: 0.8 });
          if (mech.walker) mech.walker.reset(mech.root);
        }
        if (dash.type === 'jump') {
          this.y = 0; this.untargetable = false;
          fx.ring(this.x, this.z, 0.6, 4.6, 0.3, 0xffffff, 1.6); impact(g, this.x, this.z, 1.5, { heavy: false });
          g.explode(this.x, this.z, 4, 45, 0, { silent: true, noFx: true });
          if (mech.walker) mech.walker.reset(mech.root);
        }
      }
    } else {
      const wantSprint = ctl && !jammed && !this.leap && !this.meleeRush && !this.shieldOn && this.ventT <= 0 && this.moving && input.down('ShiftLeft', 'ShiftRight');
      const minEn = this.sprinting ? 0.5 : 8, wasSprint = this.sprinting;
      this.sprinting = wantSprint && (this.overT > 0 || this.energy > minEn);
      if (wantSprint && !this.sprinting && !wasSprint && (g.time || 0) - (this._sprintSay ?? -9) > 1.8) {
        this._sprintSay = g.time || 0;
        g.audio.play('clank', { vol: 0.3, pitch: 1.7 });
        g.floatText(this.x, 3.8 + (this.gy || 0), this.z, Theme.idx ? 'LOW ENERGY' : 'Out of pep!', 'warn');
      }
      if (this.sprinting) {
        if (!wasSprint) {
          fx.dust(this.x, this.z, 4, 0.38, 2.4);
          if ((g.time || 0) - (this._sprintCueT ?? -9) > 0.45) { this._sprintCueT = g.time || 0; g.audio.play('dash', { vol: 0.22, pitch: 1.48 }); }
        }
        if (!(this.overT > 0)) {
          this.energy = Math.max(0, this.energy - 14 * dt);
          this.regenDelay = Math.max(this.regenDelay, 0.35);
        }
        if ((this._sprintFxT = (this._sprintFxT || 0) - dt) <= 0) {
          this._sprintFxT = 0.06;
          const vlen = Math.hypot(this.vx, this.vz) || 1, bx = this.x - (this.vx / vlen) * 0.65, bz = this.z - (this.vz / vlen) * 0.65;
          if (!Theme.idx) fx.lit.spawn(bx + rand(-0.35, 0.35), (this.gy || 0) + rand(0.15, 0.65), bz + rand(-0.35, 0.35), -this.vx * 0.16 + rand(-0.6, 0.6), rand(0.4, 1.4), -this.vz * 0.16 + rand(-0.6, 0.6), 0.38, 0.16, 0.38, 0xffffff, 0xfff0dc, -0.2, 1.2);
          else fx.glow.spawn(bx + rand(-0.35, 0.35), (this.gy || 0) + rand(0.35, 1.2), bz + rand(-0.35, 0.35), -this.vx * 0.26 + rand(-0.8, 0.8), rand(0.1, 0.8), -this.vz * 0.26 + rand(-0.8, 0.8), 0.14, 0.22, 0.04, 0xffffff, mech.pal.G, 0, 0, 0, 1.9);
        }
      }
      const firing = ctl && this.canFire && !!(input.mb[0] || input.mb[2]);
      const fwdAim = firing && this.moving ? ix * Math.sin(this.aim) + iz * Math.cos(this.aim) : 0;
      const backK = fwdAim < -0.25 ? 1 - 0.24 * Math.min(1, (-fwdAim - 0.25) / 0.65) : 1; // backpedaling while firing is slower; strafing and advancing stay at full speed
      const snareK = this.snareT > 0 ? (this.legK('surefoot') || this.amphib ? 0.75 : 0.48) : this.slowT > 0 && !this.amphib ? 0.6 : 1;
      const speed = S.speed * (this.sprinting ? 1.38 : 1) * (this.fxSpeed || 1) * (this.tmSpeed || 1) * (this.draftT > 0 ? 1.25 : 1) * (this.bk && this.bk.medicT > 0 ? 1.15 : 1) * (this.game.env ? this.game.env.speed ?? 1 : 1) * snareK * backK * (this.ventT > 0 ? 0.6 : 1) * (this.shieldOn ? 0.75 : 1) * (this.shellT > 0 ? 0.55 : 1)
        * (this.legK('flywheel') ? 1 + this.legK('flywheel') * this.spin : 1) * (this.legK('flit') && this.afterDashT > 0 ? 1 + this.legK('flit') : 1)
        * (this.legK('sprint') ? 1 + this.legK('sprint') * Math.min(1, this.moveT / 2) : 1) * (this.legK('scuttle') && this.moving && Math.abs(ix * Math.sin(this.aim) + iz * Math.cos(this.aim)) < 0.5 ? 1 + this.legK('scuttle') : 1)
        * (this.legK('sidewind') && this.moving && Math.abs(ix * Math.sin(this.aim) + iz * Math.cos(this.aim)) < 0.5 ? 1 + this.legK('sidewind') : 1)
        * (this.legK('fullstride') ? 1 + this.legK('fullstride') * Math.min(1, (this.strideT || 0) / 2.5) : 1)
        * exoSpeedMul(this, ix, iz);
      let f = 1;
      if (this.moving) {
        const want = Math.atan2(ix, iz);
        const diff = angDiff(this.heading, want);
        const tk = this.legK('flywheel') ? 1 - 0.6 * this.spin : 1; // the wheel turns wide once it is up to speed
        this.heading += clamp(diff, -S.turn * tk * (TUNE.turnSnap ?? 1.15) * dt, S.turn * tk * (TUNE.turnSnap ?? 1.15) * dt);
        if (this.legK('flywheel')) this._straight = Math.abs(diff) < 0.28;
        if (this.legK('fullstride')) this.strideT = Math.abs(diff) < 0.5 ? (this.strideT || 0) + dt : 0; // a sharp turn and the stride starts again
        f = 1 - this.align * (1 - Math.max(0, Math.cos(diff)));
      }
      const tvx = ix * speed * f, tvz = iz * speed * f;
      const dvx = tvx - this.vx, dvz = tvz - this.vz, dl = Math.hypot(dvx, dvz), md = S.accel * (this.sprinting ? 1.25 : 1) * dt * (this.game.env ? this.game.env.gripNow ?? 1 : 1) * (this.moving ? (TUNE.moveSnap ?? 1.25) * (dvx * this.vx + dvz * this.vz < 0 ? TUNE.reverseGrip ?? 1.5 : 1) : TUNE.stopGrip ?? 1.7);
      if (dl > md) { this.vx += (dvx / dl) * md; this.vz += (dvz / dl) * md; } else { this.vx = tvx; this.vz = tvz; }
    }
    if (this.leap) {
      const L = this.leap;
      L.t += dt;
      const k = Math.min(1, L.t / L.T);
      this.x = L.x0 + (L.x1 - L.x0) * k; this.z = L.z0 + (L.z1 - L.z0) * k;
      this.y = Math.sin(Math.PI * k) * 4.6; this.untargetable = true;
      this.vx = (L.x1 - L.x0) / L.T; this.vz = (L.z1 - L.z0) / L.T;
      this.heading = Math.atan2(this.vx, this.vz);
      if (k >= 1) {
        this.leap = null; this.y = 0; this.untargetable = false; this.vx = 0; this.vz = 0; this.dashCd = 0;
        g.explode(this.x, this.z, 5.5, 150 * S.melee, 0, { big: true });
        fx.ring(this.x, this.z, 0.6, 6, 0.35, 0xffffff, 2); impact(g, this.x, this.z, 2.2, { heavy: true }); g.hitstop(0.06);
        g.world.collide(this);
        if (mech.walker) mech.walker.reset(mech.root);
      }
    } else if (bkMoveStep(this, dt)) { /* Slam Thrusters ballistic arc */ } else if (this.meleeRush) { meleeRushStep(this, dt); } else { this.x += this.vx * dt; this.z += this.vz * dt; }
    const bx0 = this.x, bz0 = this.z;
    if (this.y < 1.2) g.world.collide(this);
    // limb signatures that depend on how the frame is moving
    this.stillT = this.moving || this.dashT > 0 ? 0 : this.stillT + dt; this.moveT = this.moving ? this.moveT + dt : 0;
    if (this.afterShot > 0) this.afterShot -= dt; // set where a shot leaves (Gun.fireOne, a beam's tick)
    if (this.fanDashT > 0) this.fanDashT -= dt;
    if (this.legK('flywheel')) {
      // the chip wheel: momentum builds while it holds a line, bleeds off in a turn, and is gone when it stops
      const sp0 = this.spin, going = this.moving || this.dashT > 0;
      this.spin = clamp(this.spin + (going && (this._straight || this.dashT > 0) ? dt * 0.62 : going ? -dt * 0.55 : -dt * 1.7), 0, 1);
      if (sp0 < 0.9 && this.spin >= 0.9) this.cue('flywheel');
      // whatever it rolls into at speed gets run down (a ram dash does its own, harder hit)
      if (this.spin > 0.45 && !(this.dashT > 0 && this.stats.dash.type === 'ram')) {
        const sl = Math.hypot(this.vx, this.vz) || 1, t = g.time || 0;
        for (const e of g.enemyTargets) {
          if (!e.alive || t - (this.wheelHit.get(e) ?? -9) < 0.9 || Math.hypot(e.x - this.x, e.z - this.z) > this.radius + (e.radius || 0.6) + 0.45) continue;
          this.wheelHit.set(e, t);
          g.damage(e, 16 + 46 * this.spin, { x: e.x, z: e.z, y: 1.5, dx: this.vx / sl, dz: this.vz / sl, kind: 'ram' });
          if (e.knock) e.knock((this.vx / sl) * (6 + 8 * this.spin), (this.vz / sl) * (6 + 8 * this.spin));
          this.cue('flywheel', e.x, e.z); fx.shake(0.08 + 0.1 * this.spin); this.spin *= 0.82;
        }
        if (this.wheelHit.size > 40) this.wheelHit.clear();
      }
    }
    this.catchCd -= dt; this.pinchCd -= dt; this.pluckCd -= dt; this.flourT -= dt; this.bounceCd -= dt;
    if (this.legK('bounce') && this.dashT > 0 && this.bounceCd <= 0 && Math.hypot(this.x - bx0, this.z - bz0) > 0.12) { this.bounceCd = 0.6; this.cue('bounce'); g.explode(this.x, this.z, 3, this.legK('bounce'), 0, { noFx: true, silent: true }); fx.ring(this.x, this.z, 0.4, 3, 0.25, 0xffffff, 2); fx.shake(0.12); g.audio.play('land', { vol: 0.4, pitch: 1.5 }); this.dashX = -this.dashX; this.dashZ = -this.dashZ; }
    if (dash.type === 'kick' && this.dashT > 0 && !this._kicked && this.fx && Math.hypot(this.x - bx0, this.z - bz0) > 0.1) fxKick(this, bx0, bz0); // a wall-kick dash met a wall
    exoAfterWallKick(this, bx0, bz0);
    exoTick(this, dt);
    if (this.legK('crush') && (this.moving || this.dashT > 0)) {
      for (const o of g.world.obstacles) if (o.alive && o.hp !== undefined && !o.explosive && Math.abs(o.x - this.x) < o.hx + this.radius + 0.25 && Math.abs(o.z - this.z) < o.hz + this.radius + 0.25) g.damageObstacle(o, 999);
      if ((this.crushT -= dt) <= 0) { this.crushT = 0.4; for (const e of g.enemyTargets) if (e.alive && e.def && e.radius < 1 && !e.def.fly && Math.hypot(e.x - this.x, e.z - this.z) < this.radius + e.radius + 0.3) g.damage(e, 22, { x: e.x, z: e.z, y: 1, dx: Math.sin(this.heading), dz: Math.cos(this.heading), kind: 'ram' }); }
    }
    // kraken tentacles: close guests are slowed, and one that actually touches is held for a moment (not bosses or big frames; 4 s before it can be held again)
    if (this.legK('cling') && (this.clingT -= dt) <= 0) { this.clingT = 0.3; for (const e of g.enemyTargets) if (e.alive && e.def) { const dd = Math.hypot(e.x - this.x, e.z - this.z); if (dd < 3 + e.radius) control(e, 'slow', 0.5); if (dd < this.radius + e.radius + 0.5 && !e.isBoss && !e.static && !e.def.fly && e.radius < 1.6 && !(e._heldT > g.time)) { e._heldT = g.time + 4; control(e, 'stun', 0.7); this.cue('cling', e.x, e.z); } } }
    // python coils: the squeeze slows, hurts, and tightens the longer a guest stays inside it
    if (this.legK('constrict') && (this.clingT -= dt) <= 0) { this.clingT = 0.3; let any = false; for (const e of g.enemyTargets) if (e.alive && e.def) { if (Math.hypot(e.x - this.x, e.z - this.z) < 3 + e.radius) { any = true; control(e, 'slow', 0.5); e._sqz = Math.min(2, (e._sqz || 0) + 0.15); g.damage(e, this.legK('constrict') * (1 + e._sqz), { x: e.x, z: e.z, y: 1.2, kind: 'squeeze' }); } else e._sqz = 0; } this._edge('constrict', any); }
    if (this.legK('manyfeet')) { this.slowT = 0; if (this.moving) this.energy = Math.min(this.maxEnergy, this.energy + this.maxEnergy * this.legK('manyfeet') * dt); this._edge('manyfeet', this.moving); }
    if (this.legK('ambush')) { if (this.stillT > 1) this._amb = 1.5; else if (this._amb > 0) this._amb -= dt; this._edge('ambush', this._amb > 0 && this.stillT <= 1); }
    if (this.legK('rearup')) { if (this.stillT > 0.8) { if (!(this._rear > 0)) this.cue('rearup'); this._rear = 2; } else if (this._rear > 0 && this.dashT <= 0) this._rear -= dt; }
    if (this.legK('fullstride')) { if (!this.moving) this.strideT = 0; this._edge('fullstride', (this.strideT || 0) > 2.5); }
    if (this.legK('sidewind')) this._edge('sidewind', this.moving && Math.abs(Math.sin(angDiff(this.heading, this.aim))) > 0.85);
    if (this.quillT > 0) this.quillT -= dt;
    if (this.legK('surefoot')) this.slowT = 0;
    if (this.armK('brace') && this.slowT > 0) this.slowT -= dt;
    if (this.armK('bulwark') && this.stillT > 1.5 && (this.barrier || 0) < 60) this.barrier = Math.min(60, Math.max(this.barrier || 0, 0) + this.armK('bulwark') * dt);
    this._moveFx(dt); this._passiveCues();
    this.limbDmg = (this.legK('momentum') ? 1 + this.legK('momentum') * Math.min(1, this.moveT / 3) : 1) * (this.legK('deploy') && this.stillT > 1 ? 1 + this.legK('deploy') : 1)
      * (this.legK('ambush') && this._amb > 0 && this.stillT <= 1 ? 1 + this.legK('ambush') : 1);
    if (g.allies) g.allies.update(dt);
    else { const lim = g.world.half - this.radius; this.x = clamp(this.x, -lim, lim); this.z = clamp(this.z, -lim, lim); }
    for (const e of g.blockers) {
      if (!e.alive) continue;
      const dx = this.x - e.x, dz = this.z - e.z, d = Math.hypot(dx, dz), rr = this.radius + e.radius;
      if (d < rr && d > 0.001) { this.x = e.x + (dx / d) * rr; this.z = e.z + (dz / d) * rr; }
    }

    // ---- systems ----
    this.regenDelay -= dt;
    if (this.draftT > 0) { this.draftT -= dt; this.energy = Math.min(this.maxEnergy, this.energy + 9 * dt); this.heat = Math.max(0, this.heat - 7 * dt); }
    // ---- pilot + extensions ----
    if (this.slowT > 0) { this.slowT -= dt; if (Math.random() < dt * 12) fx.lit.spawn(this.x + rand(-0.7, 0.7), rand(0.3, 1.2), this.z + rand(-0.7, 0.7), 0, -0.3, 0, 0.5, 0.14, 0.06, Theme.idx ? 0xff2a2a : 0xff5a7a, Theme.idx ? 0x600000 : 0xc03a5a, 8, 0, 1); }
    // delayed strikes called by the Sprinkler
    if (this.strikes) for (let i = this.strikes.length - 1; i >= 0; i--) {
      const s = this.strikes[i]; s.t -= dt;
      if (s.t > 0) continue;
      this.strikes.splice(i, 1);
      fx.beam(s.x, 30, s.z, s.x, 0, s.z, 0xffffff, 0.5, 0.22, 3); fx.beam(s.x, 30, s.z, s.x, 0, s.z, Theme.idx ? 0xff5a1a : 0x6fd0ff, 1.1, 0.34, 2);
      g.explode(s.x, s.z, s.aoe, s.dmg, 0, { big: true, color: Theme.idx ? 0xff7a2a : 0x9ae8ff });
      if (!Theme.idx) for (let k = 0; k < 10; k++) fx.glow.spawn(s.x + rand(-1, 1), rand(0.5, 2), s.z + rand(-1, 1), rand(-4, 4), rand(3, 8), rand(-4, 4), rand(0.4, 0.9), 0.14, 0.03, 0xffffff, 0x9ae8ff, -12, 0.3, 0, 1.8);
    }
    if (this.jellyT > 0) { this.jellyT -= dt; if (this.jellyT <= 0 || this.barrier <= 0) { this.jellyT = 0; if (!this.barrierMax) this.barrier = 0; fx.ring(this.x, this.z, 2.2, 0.4, 0.3, 0xff8aa8, 1.8, 1.2); g.audio.play('overheat', { vol: 0.4 }); } else if (Math.random() < dt * 14) { const a = rand(6.283); fx.glow.spawn(this.x + Math.cos(a) * 1.7, rand(0.4, 3), this.z + Math.sin(a) * 1.7, 0, rand(0.4, 1.2), 0, 0.5, 0.16, 0.03, 0xffffff, Theme.idx ? 0x4affc8 : 0xff8aa8, 0, 0, 0, 2); } }
    // kit passives, drinks and timed states
    if (!this._kitInit) {
      this._kitInit = true;
      if (this.ext.brew) { this.overT = Math.max(this.overT || 0, 20); g.banner(['Bean Brew!', 'STIM INJECTOR'], 'good', 1); }
    }
    if (this.tm) tmUpdate(this, dt, g, ctl);
    if (this.sh) shUpdate(this, dt, g, ctl);
    if (this._topIds) { const ids = this._topIds; this._topIds = null; if (ids.length) { try { applyToppings(this, ids, g); } catch (e) { report('player:toppings', e); } } }
    if (this.top) topTick(this, dt, g); // toppings, drinks and sides picked for this mission (data/toppings.js)
    if (this.pods && ctl) { this.podT -= dt; if (this.podT <= 0) { const t = g.nearestEnemy(this.x, this.z, 22); if (t) { this.podT = 4.2 / this.pods; const a = Math.atan2(t.x - this.x, t.z - this.z); g.proj.spawn({ team: 0, kind: 'missile', x: this.x, y: 2.8, z: this.z, ang: a + rand(-0.6, 0.6), speed: 10, accel: 40, maxSpeed: 30, life: 2.6, dmg: 26 * this.dmgMul() * (1 + 0.3 * (this.sg.formation_captain || 0)), aoe: 1.6, wid: 0.18, len: 0.5, r: 0.26, target: t, turn: 6, color: 0xffffff, k: 1.4, style: 'w_micro' }); if (this.sg.formation_captain) this.sigFire('formation_captain', this.x, this.z, 0xffd84a, true); fx.smoke(this.x, 2.8, this.z, 1, 0.3); g.audio.play('missile', { vol: 0.4 }); } else this.podT = 0.4; } }
    { // signatures that tick
      const sg = this.sg; this.aliveT = (this.aliveT || 0) + dt;
      if (sg.heal && this.alive && this.sinceHit > 2 && this.hp < this.maxHp) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.005 * sg.heal * dt); if ((this._healT = (this._healT || 0) - dt) <= 0) { this._healT = 2; this.sigFire('heal', this.x, this.z, 0x8dff6a); } }
      if (sg.sour_aura) { this.sourT = (this.sourT || 0) - dt; if (this.sourT <= 0) { this.sourT = 0.5; let n = 0; for (const e of g.enemyTargets) if (e.alive && e.def && Math.hypot(e.x - this.x, e.z - this.z) < 5 + sg.sour_aura * 1.5) { e.weakT = Math.max(e.weakT || 0, 0.8); n++; } if (n) this.sigFire('sour_aura', this.x, this.z, 0xd8f06a, true); } }
      if (sg.row_shield) { this.rowT = (this.rowT ?? 12) - dt; if (this.rowT <= 0) { this.rowT = 20; this.barrier = Math.max(this.barrier || 0, 0) + 50 * sg.row_shield; this.jellyT = Math.max(this.jellyT || 0, 10); this.sigFire('row_shield', this.x, this.z, 0xffd84a); } }
      if (sg.syrup_start && !this._syr && ctl) { this._syr = true; this.barrier = Math.max(this.barrier || 0, 0) + 90 * sg.syrup_start; this.jellyT = Math.max(this.jellyT || 0, 30); this.sigFire('syrup_start', this.x, this.z, 0xc8802a); }
      if (sg.ginger_decoy && !this._gd && this.alive && this.hp < this.maxHp * 0.4) { this._gd = true; this.sigFire('ginger_decoy', this.x, this.z, 0xe6ac62); g.spawnDecoy(this.x, this.z, this.heading, 4 + sg.ginger_decoy * 2); g.banner(['A gingerbread double!', 'DECOY DEPLOYED'], 'good', 1.2); }
      this.sigDmg = sg.survive_scale ? 1 + 0.03 * Math.min(4 + 2 * sg.survive_scale, Math.floor((this._ssN || 0) / 5)) : 1; // warming up: +3% for every five hostiles down, to +18% (+24% with head and body); onKill counts and shows each step
    }
    this.thornsT = (this.thornsT || 0) - dt; this.tauntT = (this.tauntT || 0) - dt; this.immuneT = (this.immuneT || 0) - dt;
    if (this.tauntT > 0) this.slowT = 0;
    bkUpdate(this, dt);
    if (this.growK > 0.1 && Math.random() < dt * 20 * this.growK) fx.glow.spawn(this.x + rand(-0.8, 0.8), rand(0.4, 2.8), this.z + rand(-0.8, 0.8), 0, rand(1, 2.5), 0, 0.4, 0.12, 0.02, 0xffffff, 0xffc0dc, 0, 0, 0, 2);
    if (this.thornsT > 0 && Math.random() < dt * 14) { const a = rand(6.283); fx.lit.spawn(this.x + Math.cos(a) * 1.5, rand(0.5, 2.6), this.z + Math.sin(a) * 1.5, Math.cos(a) * 2, 0.5, Math.sin(a) * 2, 0.4, 0.14, 0.04, 0x8fd05a, 0x4f9a3a, 2, 0.3, 1); }
    if (this.tauntT > 0 && Math.random() < dt * 10) fx.ring(this.x, this.z, 2.2, 2.4, 0.3, 0xffd27a, 1.2, 0.2);
    if (this.ext.fizz && !this._fizz && this.alive && this.hp < this.maxHp * 0.35) { this._fizz = true; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.3); g.audio.play('repair'); g.banner(['Berry Fizz!', 'EMERGENCY NANITES'], 'good', 1); fx.ring(this.x, this.z, 0.5, 4, 0.4, 0x8dff6a, 2.2, 0.6); }
    this.afterDashT = (this.afterDashT || 0) - dt;
    if (this.overheated && !Theme.idx && Math.random() < dt * 22) fx.lit.spawn(this.x + rand(-0.6, 0.6), mech.height * 0.86, this.z + rand(-0.6, 0.6), rand(-1.5, 1.5), rand(2, 4), rand(-1.5, 1.5), 0.6, 0.2, 0.6, 0xffffff, 0xffd8d8, -0.3, 1.5); // too spicy: steam from the ears
    this.specCd -= dt; this.shellT -= dt; this.coldT -= dt; this.crackT -= dt; this.invulnT -= dt; this.sinceHit += dt;
    defTick(this, dt);
    epPlayerTick(this, dt);
    if (ctl && !this.leap && input.hit('KeyF') && this.specCd <= 0) this.special();
    if (this.regrowT > 0) { this.regrowT -= dt; this.hp = Math.min(this.maxHp, this.hp + (0.25 * this.maxHp / 5) * dt); if (Math.random() < dt * 20) fx.glow.spawn(this.x + rand(-1, 1), rand(0.4, 2.6), this.z + rand(-1, 1), 0, rand(1, 3), 0, 0.5, 0.14, 0.03, 0x8dff6a, 0x8dff6a, 0, 0, 0, 2); }
    if (this.pilot.id === 'p_newt' && this.sinceHit > 4 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.006 * dt);
    if (this.barrierMax && this.sinceHit > 5 && this.barrier < this.barrierMax) this.barrier = Math.min(this.barrierMax, this.barrier + 35 * dt);
    if (this.combo > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    if (this.coldT > 0 && Math.random() < dt * 14) fx.glow.spawn(this.x + rand(-1, 1), rand(0.4, 2.8), this.z + rand(-1, 1), 0, rand(0.5, 1.5), 0, 0.5, 0.12, 0.02, 0xffffff, 0x9ae8ff, 0, 0, 0, 1.8);
    if (this.crackT > 0 && Math.random() < dt * 14) fx.glow.spawn(this.x + rand(-1, 1), rand(0.4, 2.8), this.z + rand(-1, 1), 0, rand(1, 2), 0, 0.4, 0.12, 0.02, 0xffffff, 0xffd84a, 0, 0, 0, 2);
    if (g.slowT > 0 && Math.random() < dt * 30) fx.glow.spawn(this.x + rand(-0.6, 0.6), rand(0.4, 2.8), this.z + rand(-0.6, 0.6), 0, 0, 0, 0.25, 0.3, 0.05, mech.pal.G, mech.pal.G, 0, 0, 0, 1.5);
    bkMinesTick(this, dt);
    if (this.overT > 0) { this.overT -= dt; this.energy = this.maxEnergy; if (Math.random() < dt * 16) fx.glow.spawn(this.x + rand(-1, 1), rand(0.4, 2.8), this.z + rand(-1, 1), 0, rand(1, 2.5), 0, 0.4, 0.12, 0.02, 0xffffff, mech.pal.G, 0, 0, 0, 2); }
    if (this.shellMesh) { this.shellMesh.visible = this.shellT > 0; this.shellMesh.position.set(this.x, 1.6, this.z); this.shellMesh.rotation.y += dt * 2; }
    if (this.bits) {
      this.bitT += dt * 2.6; this.bitTick -= dt;
      const tick = this.bitTick <= 0; if (tick) this.bitTick = 0.15;
      this.bits.forEach((b, i) => {
        const a = this.bitT + i * Math.PI;
        b.x = this.x + Math.sin(a) * 2.7; b.z = this.z + Math.cos(a) * 2.7; b.cd -= dt;
        b.m.position.set(b.x, 1.7 + Math.sin(a * 2) * 0.2, b.z); b.m.rotation.y += dt * 6;
        if (b.cd <= 0) for (const p of g.proj.list) { if (p.team === 1 && !p.dead && Math.hypot(p.x - b.x, p.z - b.z) < 1.1) { p.dead = true; p.life = -1; b.cd = 0.25; fx.sparks(p.x, p.y, p.z, 4, mech.pal.G, 6); g.audio.play('shield', { vol: 0.4 }); break; } }
        if (tick) for (const e of g.enemyTargets) if (e.alive && !e.untargetable && Math.hypot(e.x - b.x, e.z - b.z) < e.radius + 0.6) g.damage(e, 9, { x: b.x, z: b.z, y: 1.7, kind: 'bit' });
      });
    }
    if (this.regenDelay <= 0 && !this.shieldOn) this.energy = Math.min(this.maxEnergy, this.energy + S.regen * dt);
    if (this.shieldOn) { this.energy -= 9 * dt; this.regenDelay = 0.4; if (this.energy <= 0) { this.energy = 0; this.shieldOn = false; this.shieldBreak = 2; } }
    this.shieldBreak -= dt;
    if (ctl && input.hit('KeyR') && this.ventT <= 0 && this.heat > 5) { this.ventT = 1.5; g.audio.play('vent'); if (this.fx) fxVent(this); if (this.sh) shVent(this); if (this.sg.cleanse) { this.slowT = 0; this.snareT = 0; this.rootT = 0; this.ventT = 1.0; this.immuneT = Math.max(this.immuneT || 0, 3); this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.05 * this.sg.cleanse); this.sigFire('cleanse', this.x, this.z, 0xdff6ff); fx.ring(this.x, this.z, 0.4, 3.4, 0.35, 0xdff6ff, 2, 0.6); } }
    const venting = this.ventT > 0;
    if (venting) this.ventT -= dt;
    this.heat = Math.max(0, this.heat - S.cooling * (venting ? 4.5 * S.ventMul : this.overheated ? 1.8 : this.sprinting ? 0.55 : 1) * dt);
    if (this.overheated && this.heat <= this.heatCap * 0.3) this.overheated = false;
    this._bkT = Math.max(0, (this._bkT || 0) - dt);
    if (this.hasBk('cool') && this._bkT <= 0 && !this.overheated && this.heat > this.heatCap * 0.75) {
      this._bkT = 14; this.heat -= this.heatCap * 0.25; epShedPips(this); fx.ring(this.x, this.z, 0.6, 6, 0.4, 0x9fe8ff, 2.2, 0.6); fx.sparks(this.x, 2.4, this.z, 10, 0xbfefff, 7); g.audio.play('vent', { pitch: 1.5, vol: 0.6 });
      for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - this.x, e.z - this.z) < 6 + (e.radius || 1)) control(e, 'slow', 2);
      g.floatText(this.x, 4.4, this.z, Theme.idx ? 'CRYO DUMP' : 'Ice bucket!', Theme.idx ? 'grim' : 'cozy');
    }
    if (this.hasBk('boost')) { if (this.dashT > 0 && !this._bkDash) { this._bkDash = true; this.overT = Math.max(this.overT || 0, 1.2); fx.ring(this.x, this.z, 0.5, 3.4, 0.25, 0xffd27a, 2, 1.6); } else if (this.dashT <= 0) this._bkDash = false; }
    if (venting || this.overheated) {
      if (Math.random() < dt * 30) { const p = mech.backPort(0, _v); fx.lit.spawn(p.x + rand(-0.5, 0.5), p.y + 0.4, p.z + rand(-0.5, 0.5), rand(-1, 1), rand(2, 4), rand(-1, 1), rand(0.4, 0.8), 0.25, 0.7, 0xf2f2f2, 0xcfcfd4, -0.5, 1.2); }
    }
    if (this.healT > 0) {
      this.healT -= dt;
      this.hp = Math.min(this.maxHp, this.hp + ((this.healK || 0.3) * this.maxHp / 4) * dt);
      if (Math.random() < dt * 20) fx.glow.spawn(this.x + rand(-1, 1), rand(0.4, 2.6), this.z + rand(-1, 1), 0, rand(1, 3), 0, 0.5, 0.14, 0.03, 0x8dff6a, 0x8dff6a, 0, 0, 0, 2);
    }
    // damage smoke
    const frac = this.hp / this.maxHp;
    if (frac < 0.4 && Math.random() < dt * (frac < 0.2 ? 16 : 7)) { fx.smoke(this.x + rand(-0.5, 0.5), 2.4, this.z + rand(-0.5, 0.5), 1, 0.5); if (frac < 0.2) fx.sparks(this.x, 2.2, this.z, 2, 0xffd27a, 5); }
    if (frac < 0.25) { this.lowT -= dt; if (this.lowT <= 0) { this.lowT = 1.1; g.audio.play('lowhp'); } }

    // ---- weapons ----
    meleePlayerTick(this, dt);
    if (this.fx) fxUpdate(this, dt, g, ctl, input); // sets how each hand handles this frame, runs the head's optic and the core's reactor
    this.backCds[0] -= dt; this.backCds[1] -= dt;
    if (ctl) {
      // weapons draw back in the hand when idle or on a long dash; a trigger takes that off before the shot is made (stow.js)
      this._dashHold = this.dashT > 0 ? (this._dashHold || 0) + dt : 0;
      weaponIdle(this.mech, dt, !!(input.mb[0] || input.mb[2]) || this.afterShot > 0, this._dashHold);
      this.guns[0].update(dt, input.mb[0]);
      this.guns[1].update(dt, input.mb[2]);
      // Q (or middle mouse) fires the left pack and E the right; with only one fitted, either key works
      const one = this.backs[0].bk === 'none' ? 1 : this.backs[1].bk === 'none' ? 0 : -1;
      const lp = input.hit('KeyQ') || input.mPressed[1], lh = input.down('KeyQ') || input.mb[1], rp = input.hit('KeyE'), rh = input.down('KeyE');
      if (one >= 0) this.useBack(lp || rp, lh || rh, one);
      else { this.useBack(lp, lh, 0); this.useBack(rp, rh, 1); }
    } else { this.guns[0].update(dt, false); this.guns[1].update(dt, false); }
    this._salvo(dt);

    mech.setDamage(this.hp / this.maxHp);
    const ne = this.alive ? g.nearestEnemy(this.x, this.z, 15) : null;
    mech.update(dt, { x: this.x, z: this.z, y: this.y + (this.gy || 0), gy: this.gy || 0, heading: this.heading, aim: this.aim, vx: this.vx, vz: this.vz, skate: this.dashT > 0 || !!this.meleeRush, sprint: this.sprinting,
      aimDist: this.aimPoint ? Math.hypot(this.aimPoint.x - this.x, this.aimPoint.z - this.z) : 0, alert: !!ne || (ctl && (input.mb[0] || input.mb[2])),
      look: ne ? Math.atan2(ne.x - this.x, ne.z - this.z) : undefined, heat: this.heat / this.heatCap, overheat: this.overheated, venting,
      air: this.flying ? (this.stillT > 1.6 && this.game.world.inside && this.game.world.inside(this.x, this.z) ? 0 : 1) : undefined, spin: this.spin,
      podMask: this._podMask, orbitYaw: this._orbitYaw, orbitOut: (this._orbitOut || 0) > 0, jawClamp: (this._jawClampT || 0) > 0, dynamo: this._dynamo,
      clockWind: this._clockWind, clockRush: (this._clockRushT || 0) > 0, trapMask: this._trapMask });
    if (mech.anim && mech.anim.fume) mech.anim.fume(this.game.fx, dt); // hot barrels fume

    if (this.shieldMesh) {
      this.shieldMesh.visible = this.shieldOn;
      this.shieldMesh.position.set(this.x, 1.7 + (this.gy || 0), this.z);
      this.shieldMesh.rotation.y += dt * 0.8; this.shieldMesh.rotation.x += dt * 0.3;
    }
    if (this.fx) fxPost(this);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);
  }

  dispose() {
    for (const gun of this.guns) gun.stop();
    if (this._fam) this.game.audio.loop('drive:' + this._fam, false);
    if (this.game.allies) this.game.allies.dispose();
    fxDispose(this);
    bkDispose(this);
    exoDispose(this);
    this.mech.dispose();
    if (this.shieldMesh) { this.shieldMesh.geometry.dispose(); this.game.scene.remove(this.shieldMesh); }
    if (this.shellMesh) { this.shellMesh.geometry.dispose(); this.game.scene.remove(this.shellMesh); }
    if (this.bits) for (const b of this.bits) { b.m.geometry.dispose(); this.game.scene.remove(b.m); }
  }
}
