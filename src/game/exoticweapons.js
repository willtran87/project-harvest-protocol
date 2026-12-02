// @ts-check
// Runtime mechanics for the 10 exotic spatial & physics-driven hand weapons:
//   1. w_clacker   (clacker)   Two-body tether clamp & collision slammer
//   2. w_onionring (onionring) Lobbed 6.2 m constricting corral hoop
//   3. w_yoyo      (yoyo)      Tethered spring-pendulum orbit saw & high-damage recall
//   4. w_snowball  (snowball)  Growing Katamari cryo-boulder (absorbs fire & scoops swarmers)
//   5. w_puck      (puck)      Self-batted slapshot disc (dash, melee, or off-hand shot rallies)
//   6. w_tripwire  (tripwire)  Multi-post taut clothesline fence & snap-whip
//   7. w_kettle    (kettle)    Living enemy-to-enemy whistling steam / shock relay net
//   8. w_ribbon    (ribbon)    Cursor-painted custom multi-segment vector slash
//   9. w_spool     (spool)     Strafe-angle cocoon weaver & sticky piñata pop
//  10. w_mole      (mole)      Subterranean cover-bypassing chaser & guard-flipping uppercut
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { clamp, lerp, rand, angDiff } from '../core/util.js';
import { control, shoveK } from './control.js';
import { inflict } from './status.js';
import { wfx } from './weaponfx.js';
import { teleColor } from './telegraph.js';
import { explosionProfile } from '../gfx/proj-shapes.js';
import { speciesFx } from './speciesfx.js';
import { seasonHitFactor, seasonMarkTick, seasonOnKill, seasonVent, fireEncoreBurst, seasonMuzzleFx, seasonImpactFx } from './seasonfx.js';

const _m = new THREE.Vector3();
const war = () => Theme.idx === 1;
const say = (g, x, y, z, cozy, horror, cls = 'crit') => {
  if (g.floatText) g.floatText(x, y, z, Theme.idx ? horror : cozy, Theme.idx ? cls : 'cozy');
};

/** Per-battle state stored on `g.proj._ew` so it resets automatically every mission/test. @param {any} g */
export function ewState(g) {
  const host = g.proj || g;
  if (!host._ew) {
    host._ew = {
      /** @type {any} */ clack: null,
      /** @type {any[]} */ slams: [],
      /** @type {any[]} */ hoops: [],
      /** @type {any[]} */ posts: [],
      /** @type {any[]} */ tags: [],
      /** @type {any[]} */ cocoons: [],
      /** @type {any[]} */ pucks: [],
    };
  }
  return host._ew;
}

/** Apply weapon + Seasoning riders/statuses/crunch/glaze to a direct exotic hit on `e`.
 * @param {any} g @param {any} src @param {any} e @param {number} rawDmg @param {boolean} crit @param {string} kind
 * @param {number} [dx] @param {number} [dz] @param {boolean} [apOverride] @param {number} [breachOverride] */
function dealExoticHit(g, src, e, rawDmg, crit, kind, dx = 0, dz = 0, apOverride = false, breachOverride = 0) {
  if (!e || !e.alive) return 0;
  const now = g.time || 0, modId = src.modId, rd = src.rider || src;
  if (apOverride || src.ap || rd.ap) e.apT = Math.max(e.apT || 0, now + 0.25);
  const sf = seasonHitFactor(g, modId, e);
  const isCrit = !!(crit || (sf.crit > 0 && Math.random() < sf.crit));
  const dmg = rawDmg * sf.dmg * (isCrit && !crit && g.player ? g.player.stats.critMul : 1);
  const dealt = g.damage(e, dmg, { x: e.x, z: e.z, y: 1.4 + (e.gy || 0), crit: isCrit, dx, dz, kind });
  if (rd.slow) control(e, 'slow', rd.slow);
  if (rd.stun) control(e, 'stun', rd.stun);
  if (rd.shred) e.shredT = Math.max(e.shredT || 0, rd.shred);
  if (rd.weak) e.weakT = Math.max(e.weakT || 0, rd.weak);
  if (rd.lock) e.jamT = Math.max(e.jamT || 0, rd.lock);
  if (rd.status) for (const k in rd.status) inflict(g, e, k, rd.status[k]);
  if (src.modMarkN && src.gun) seasonMarkTick(g, src.gun, src.modMarkN, e);
  const br = breachOverride || src.breach;
  if (br && g.proj && g.proj._breach) g.proj._breach(e, br);
  seasonImpactFx(g, modId, e.x, 1.4 + (e.gy || 0), e.z);
  if (!e.alive) seasonOnKill(g, modId, e);
  if (g.player) g.player.onHit(e, isCrit, !e.alive);
  return dealt;
}

/**Closest point parameter `u` in [0,1] from `(px,pz)` onto segment `(ax,az)->(bx,bz)`. */
function segU(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  if (l2 < 1e-5) return 0;
  return clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
}

// ============================================================================
// HAND / TRIGGER TICK (yoyo, ribbon, mole, snowball manual pop)
// ============================================================================
/** @param {any} P @param {any} gun @param {number} dt @param {boolean} held @param {boolean} can @param {boolean} fresh @returns {boolean} */
export function ewGunTick(P, gun, dt, held, can, fresh) {
  const d = gun.def, ex = d.exotic;
  if (!ex) return false;
  const g = P.game, fx = g.fx, S = P.stats, EXO = d.exo || {};

  // Manual shatter re-tap for active Gelato Boulder / SCRAP Roller on this hand
  if (ex === 'snowball' && fresh && g.proj) {
    for (const p of g.proj.list) {
      if (p.team === 0 && p.exoBall && p.gun === gun && !p.dead && p.age >= 0.16) {
        shatterSnowball(g, p, true);
        return true;
      }
    }
    return false;
  }

  // Subterranean Truffle Mole / SEISMIC Torpedo: release (or re-tap) erupts active mole from below!
  if (ex === 'mole') {
    const active = gun._moleP && !gun._moleP.dead ? gun._moleP : null;
    if (active) {
      P.mech.spin(gun.side, 28);
      if ((fresh && active.age >= 0.12) || (!held && active.exoMole.wasHeld && active.age >= 0.16)) {
        eruptMole(g, active, true);
        gun._moleP = null;
        return true;
      }
      if (held) active.exoMole.wasHeld = true;
      return true;
    }
    gun._moleP = null;
    return false;
  }

  // Yo-Yo Macaron / TETHER Saw: hold to orbit & whip on a taut spring-pendulum, release to recall!
  if (ex === 'yoyo') {
    const yp = gun._yoyoP && !gun._yoyoP.dead ? gun._yoyoP : null;
    if (yp) {
      P.mech.spin(gun.side, 38);
      const ys = yp.exoYoyo;
      if (ys.phase === 'out') {
        ys.holdT += dt;
        const spritz = !!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0));
        if (held && can && ys.holdT < (EXO.holdMax || 2.5)) {
          if (!spritz) P.addHeat(d.heat * 0.34 * dt * (gun.fxH || 1));
          P.afterShot = 0.25;
          return true;
        }
        startYoyoRecall(g, yp);
      }
      return true;
    }
    gun._yoyoP = null;
    if (held && can && gun.cd <= 0 && gun.aimed()) {
      launchYoyo(P, gun, d);
      return true;
    }
    return true;
  }

  // Pastry Ribbon / MONOWIRE Painter: hold & drag cursor to paint custom multi-segment slash path!
  if (ex === 'ribbon') {
    const drawMax = (EXO.drawT || 0.55) / ((S.chargeMul || 1) * (P.bk && P.bk.chronoT > 0 ? 1.35 : 1));
    const maxPts = EXO.maxPts || 6;
    const maxLen = (EXO.maxLen || 10.5) * (S.aoeMul || 1);
    const maxRange = d.range * (S.rangeMul || 1);
    if (held && can && gun.cd <= 0) {
      if (!gun._rbOn) {
        gun._rbOn = true;
        gun._rbT = 0;
        gun._rbLen = 0;
        gun._rbPrevT = 0;
        const pt = clampAim(P, maxRange);
        gun._rbPts = [pt];
        g.audio.play('charge', { dur: drawMax, vol: 0.32 });
      }
      gun._rbT += dt;
      P.afterShot = 0.25;
      const pts = gun._rbPts;
      const cur = clampAim(P, maxRange);
      const last = pts[pts.length - 1];
      const segD = Math.hypot(cur.x - last.x, cur.z - last.z);
      if (segD >= 1.25 && pts.length < maxPts && gun._rbLen < maxLen) {
        const take = Math.min(segD, maxLen - gun._rbLen);
        const nx = last.x + ((cur.x - last.x) / segD) * take;
        const nz = last.z + ((cur.z - last.z) / segD) * take;
        pts.push({ x: nx, z: nz });
        gun._rbLen += take;
        fx.ring(nx, nz, 0.15, 0.65, 0.22, teleColor('own'), 1.8, 0.22, false);
        g.audio.play('click', { pitch: 1.15 + pts.length * 0.12, vol: 0.28 });
      }
      // Live painted floor ribbon preview
      if ((gun._rbPrevT -= dt) <= 0) {
        gun._rbPrevT = 0.045;
        const col = war() ? 0xff9ad8 : 0xffe08a;
        for (let i = 0; i < pts.length - 1; i++) {
          fx.beam(pts[i].x, 0.26, pts[i].z, pts[i + 1].x, 0.26, pts[i + 1].z, col, 0.08, 0.06, 1.8);
        }
        if (pts.length >= 1) {
          fx.beam(last.x, 0.26, last.z, cur.x, 0.26, cur.z, 0xffffff, 0.05, 0.05, 1.6);
          fx.ring(cur.x, cur.z, 0.22, 0.42, 0.07, col, 1.6, 0.2, false);
        }
      }
      if (gun._rbT >= drawMax || gun._rbLen >= maxLen) {
        snapRibbon(P, gun, d, cur);
      }
      return true;
    }
    if (gun._rbOn && can && gun.cd <= 0) {
      snapRibbon(P, gun, d, clampAim(P, maxRange));
      return true;
    }
    gun._rbOn = false;
    gun._rbPts = null;
    return false;
  }

  return false;
}

function clampAim(P, maxR) {
  const dx = P.aimPoint.x - P.x, dz = P.aimPoint.z - P.z, d = Math.hypot(dx, dz) || 1;
  const k = Math.min(1, maxR / d);
  return { x: P.x + dx * k, z: P.z + dz * k };
}

/** HUD readiness bar `0..1` for exotic hold/active weapons. @param {any} gun @returns {number | null} */
export function ewReady(gun) {
  const d = gun.def, ex = d.exotic, EXO = d.exo || {};
  if (!ex) return null;
  if (ex === 'yoyo' && gun._yoyoP && !gun._yoyoP.dead) {
    const ys = gun._yoyoP.exoYoyo;
    return ys.phase === 'recall' ? 0.15 : clamp(1 - ys.holdT / (EXO.holdMax || 2.5), 0, 1);
  }
  if (ex === 'ribbon' && gun._rbOn) {
    const maxLen = (EXO.maxLen || 10.5) * ((gun.p.stats && gun.p.stats.aoeMul) || 1);
    return clamp(Math.max((gun._rbT || 0) / (EXO.drawT || 0.55), (gun._rbLen || 0) / maxLen), 0, 1);
  }
  if (ex === 'mole' && gun._moleP && !gun._moleP.dead) {
    const ms = gun._moleP.exoMole;
    return clamp(1 - ms.dist / Math.max(1, ms.maxR), 0, 1);
  }
  if (ex === 'clacker') {
    const g = gun.p && gun.p.game, ew = g && g.proj && g.proj._ew;
    if (ew && ew.clack && ew.clack.t > 0) return clamp(ew.clack.t / (EXO.win || 2.6), 0, 1);
  }
  return null;
}

// ============================================================================
// SHOT SPAWN HOOK (clacker, onionring, snowball, puck, tripwire, kettle, mole)
// ============================================================================
/** @param {any} P @param {any} gun @param {any} d @param {any} m @param {number} ang0 @param {number} dmg @param {boolean} crit @param {boolean} encore @param {number} spread @param {number} R @param {any} bo @param {boolean} split @returns {boolean} */
export function ewFire(P, gun, d, m, ang0, dmg, crit, encore, spread, R, bo, split) {
  const ex = d.exotic;
  if (!ex) return false;
  const g = P.game, S = P.stats, X = S.x || {}, EXO = d.exo || {};
  const aoeM = S.aoeMul || 1, splM = S.splashMul || 1;
  const base = /** @type {any} */ ({
    team: 0, x: m.x, y: m.y, z: m.z, color: d.color, crit, style: d.id,
    modId: d.modId, modMarkN: d.modMarkN, modKnock: d.modKnock, encore, gun,
    breach: d.breach, ap: !!(d.ap || (d.rider && d.rider.ap) || X.pierce),
    rider: d.rider, ...(d.rider || {}),
  });

  if (ex === 'clacker') {
    const fireProng = (a, dm) => {
      g.proj.spawn({
        ...base, ...(X.homing ? { turn: 2.6, target: g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 9) } : {}),
        bounce: (base.bounce || 0) + (X.bounce ? 1 : 0),
        kind: 'shell', ang: a, speed: d.speed, life: (d.range * R) / d.speed,
        dmg: dmg * dm, aoe: (d.aoe || 2.2) * aoeM, wid: 0.34, len: 0.55, r: 0.42,
        exoClack: EXO,
      });
    };
    fireProng(ang0 + rand(-spread, spread), 1);
    if (split) fireProng(ang0 + 0.16, 0.55);
    return true;
  }

  if (ex === 'onionring' || ex === 'tripwire') {
    const LB = d.lob || {}, range = d.range * R;
    const dx = P.aimPoint.x - P.x, dz = P.aimPoint.z - P.z, dist = Math.hypot(dx, dz) || 1;
    const reach = Math.min(dist, range), k = Math.min(1, range / dist);
    const tx = P.x + dx * k + rand(-spread, spread), tz = P.z + dz * k + rand(-spread, spread);
    const T = (0.28 + reach * 0.022) * (LB.tk || 0.52) * (gun.fxT || 1);
    const height = (LB.h || 3.2) + reach * (LB.hk || 0.09);
    const aoe = (d.aoe || 2.4) * aoeM * (gun.fxAoe || 1) * (X.pierce ? 1.12 : 1);
    const spawnExoLob = (lx, lz, dm, isSub) => {
      g.proj.lob({
        team: 0, own: true, sub: isSub, style: d.id, modId: d.modId, encore: encore && !isSub, crit,
        x0: m.x, y0: m.y, z0: m.z, x1: lx, z1: lz, T, dmg: dmg * splM * dm, aoe,
        height, color: d.color, rider: d.rider, ap: base.ap, breach: d.breach, gun,
        exoHoop: ex === 'onionring' ? { ...EXO, aoeM } : null,
        exoPost: ex === 'tripwire' ? { ...EXO, aoeM, rangeM: R } : null,
        size: ex === 'onionring' ? 0.92 : 0.62,
      });
    };
    spawnExoLob(tx, tz, 1, false);
    if (split) {
      const rx = (dz / dist) * 2.2, rz = -(dx / dist) * 2.2;
      spawnExoLob(tx + rx, tz + rz, 0.5, true);
    }
    return true;
  }

  if (ex === 'snowball') {
    const spawnBall = (a, dm) => {
      g.proj.spawn({
        ...base, noHit: true, kind: 'shell', ang: a, speed: d.speed,
        life: ((d.range * R) / d.speed) + 0.8,
        dmg: dmg * splM * dm, aoe: (d.aoe || 2.8) * aoeM,
        wid: 0.55, len: 0.55, r: 0.55, y: 0.48,
        bounce: (base.bounce || 0) + (X.bounce ? 1 : 0),
        exoBall: {
          scale: 1, dist: 0, maxR: d.range * R, eaten: 0,
          /** @type {any[]} */ scooped: [],
          turn: X.homing ? 2.4 : 0.95,
          maxScale: EXO.maxScale || 2.6, maxMul: EXO.maxMul || 2.4, rMul: EXO.rMul || 1.8,
        },
      });
    };
    spawnBall(ang0 + rand(-spread, spread), 1);
    if (split) spawnBall(ang0 + 0.2, 0.52);
    return true;
  }

  if (ex === 'puck') {
    const ew = ewState(g);
    const maxOut = (EXO.maxOut || 2) + (split ? 1 : 0);
    for (let i = ew.pucks.length - 1; i >= 0; i--) {
      if (ew.pucks[i].dead) ew.pucks.splice(i, 1);
    }
    while (ew.pucks.length >= maxOut) {
      const old = ew.pucks.shift();
      if (old && !old.dead) popPuck(g, old);
    }
    const spawnPuck = (a, dm) => {
      const pkProj = g.proj.spawn({
        ...base, noHit: true, kind: 'plasma', ang: a, speed: d.speed,
        life: EXO.hoverLife || 4.6,
        dmg: dmg * dm, aoe: (d.aoe || 1.6) * aoeM,
        wid: 0.72, len: 0.72, r: 0.62, y: 0.95, k: 2.4,
        exoPuck: {
          state: 'glide', glideD: 0, maxGlide: clamp(Math.hypot(P.aimPoint.x - m.x, P.aimPoint.z - m.z), 3.6, 8.5),
          rally: 0, maxRally: (EXO.maxRally || 3) + (X.bounce ? 1 : 0),
          rallyAdd: EXO.rallyAdd || 0.5, batSpd: EXO.batSpd || 56,
          baseDmg: dmg * dm, batCd: 0.1, hitSet: new Set(), ringT: 0,
        },
      });
      if (pkProj) ew.pucks.push(pkProj);
    };
    spawnPuck(ang0, 1);
    if (split) spawnPuck(ang0 + 0.28, 0.55);
    return true;
  }

  if (ex === 'kettle') {
    const count = (d.pellets || 1) + (split ? 1 : 0);
    const msLife = Math.max(2.2, (d.range * R) / (d.speed * 0.78));
    for (let i = 0; i < count; i++) {
      const fanA = count > 1 ? ((i / (count - 1)) - 0.5) * 0.36 : 0;
      const tg = g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 14);
      g.proj.spawn({
        ...base, kind: 'missile', ang: ang0 + fanA + rand(-spread, spread),
        speed: d.speed * 0.7, accel: 42, maxSpeed: d.speed * 1.45, life: msLife,
        dmg: dmg * (i > 0 && split ? 0.55 : 1), aoe: (d.aoe || 1.0) * aoeM,
        wid: 0.24, len: 0.62, r: 0.34, target: tg, turn: 5.8 * (S.lock || 1) * (X.homing ? 1.35 : 1),
        k: 1.5, exoKettle: { ...EXO, rangeM: R, aoeM },
      });
    }
    return true;
  }

  if (ex === 'mole') {
    const p = g.proj.spawn({
      ...base, noHit: true, kind: 'shell', ang: ang0, speed: d.speed,
      life: ((d.range * R) / d.speed) + 0.6,
      dmg: dmg * splM, aoe: (d.aoe || 3.5) * aoeM,
      wid: 0.42, len: 0.75, r: 0.5, y: 0.14,
      exoMole: {
        dist: 0, maxR: d.range * R, aimD: clamp(Math.hypot(P.aimPoint.x - m.x, P.aimPoint.z - m.z), 3.5, d.range * R),
        wasHeld: false, turn: (EXO.turn || 5.2) * (X.homing ? 1.35 : 1),
        wakeK: EXO.wakeK || 0.32, eruptK: EXO.eruptK || 1.25,
        hitWake: new Set(), dustT: 0,
      },
    });
    gun._moleP = p;
    g.fx.ring(m.x, m.z, 0.2, 1.6, 0.2, war() ? 0xffb060 : 0xc89658, 1.8, 0.16, false);
    if (split) {
      g.proj.spawn({
        ...base, noHit: true, kind: 'shell', ang: ang0 + 0.28, speed: d.speed * 0.95,
        life: ((d.range * R * 0.75) / d.speed) + 0.4,
        dmg: dmg * splM * 0.5, aoe: (d.aoe || 3.5) * aoeM * 0.8,
        wid: 0.34, len: 0.6, r: 0.42, y: 0.14,
        exoMole: {
          dist: 0, maxR: d.range * R * 0.75, aimD: clamp(Math.hypot(P.aimPoint.x - m.x, P.aimPoint.z - m.z), 3.5, d.range * R * 0.75),
          wasHeld: false, turn: EXO.turn || 5.2, wakeK: EXO.wakeK || 0.32, eruptK: EXO.eruptK || 1.25,
          hitWake: new Set(), dustT: 0, sub: true,
        },
      });
    }
    return true;
  }

  return false;
}

// ============================================================================
// 3. YO-YO MACARON / TETHER SAW HELPERS
// ============================================================================
function launchYoyo(P, gun, d) {
  const g = P.game, fx = g.fx, S = P.stats, X = S.x || {}, EXO = d.exo || {};
  const m = P.clearMuzzle(P.mech.muzzle(gun.side, _m));
  const ang0 = P.fireAngle(m);
  const spritz = !!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0));
  if (!spritz) P.addHeat(d.heat * (gun.fxH || 1));
  gun.shotN = (gun.shotN || 0) + 1;
  const encore = !!(d.modEcho && gun.shotN % 5 === 0);
  const crit = P.rollCrit(d.handCrit || 0);
  const dmg = d.dmg * (crit ? S.critMul : 1) * P.dmgMul() * (gun.fxD || 1) * (spritz ? 1.28 / 0.92 : 1) * (d.heatScale ? 1 + clamp(P.heat / P.heatCap, 0, 1) * d.heatScale : 1) * (encore ? 1.75 : 1);
  const maxR = d.range * (S.rangeMul || 1);
  const aoeM = S.aoeMul || 1;
  const p = g.proj.spawn({
    team: 0, noHit: true, kind: 'bullet', x: m.x, y: 1.25, z: m.z,
    ang: ang0, speed: d.speed, life: 20, dmg, aoe: (d.aoe || 1.1) * aoeM,
    wid: 0.82 * aoeM, len: 0.82 * aoeM, r: 0.78 * aoeM, color: d.color, style: d.id,
    crit, modId: d.modId, modMarkN: d.modMarkN, modKnock: d.modKnock, encore, gun,
    ap: !!(d.ap || (d.rider && d.rider.ap) || X.pierce), rider: d.rider,
    exoYoyo: {
      phase: 'out', holdT: 0, maxR, vx: Math.sin(ang0) * d.speed, vz: Math.cos(ang0) * d.speed,
      tickDt: EXO.tickDt || 0.18, tickK: EXO.tickK || 0.55, recallK: EXO.recallK || 1.85,
      hitAt: new Map(), recallSet: new Set(), hits: 0, arcT: 0,
    },
  });
  gun._yoyoP = p;
  fx.muzzle(m.x, m.y, m.z, ang0, d.color, 1.1);
  wfx(d.id, 'muzzle', g, m.x, m.y, m.z, ang0);
  if (d.modId) seasonMuzzleFx(g, d, m.x, m.y, m.z, ang0, encore);
  speciesFx(fx, P.species, m.x, m.y, m.z, Math.sin(ang0), Math.cos(ang0), 2);
  P.mech.kick(gun.side, 0.5);
  g.audio.play(d.snd, { wid: d.id, dmg: d.dmg });
}

function startYoyoRecall(g, p) {
  const ys = p.exoYoyo;
  if (!ys || ys.phase === 'recall') return;
  ys.phase = 'recall';
  p.life = 2.5;
  g.fx.ring(p.x, p.z, 0.25, 1.6, 0.18, war() ? 0xff6ad5 : 0xffffff, 2.0, p.y);
  g.audio.play('tether', { pitch: 1.45, vol: 0.38 });
}

// ============================================================================
// 8. PASTRY RIBBON / MONOWIRE PAINTER SNAP
// ============================================================================
function snapRibbon(P, gun, d, endPt) {
  const g = P.game, fx = g.fx, S = P.stats, X = S.x || {}, EXO = d.exo || {};
  const m = P.clearMuzzle(P.mech.muzzle(gun.side, _m));
  const spritz = !!(d.modSpritz && (P.dashT > 0 || (P.spritzT || 0) > 0));
  if (!spritz) P.addHeat(d.heat * (gun.fxH || 1));
  gun.shotN = (gun.shotN || 0) + 1;
  const encore = !!(d.modEcho && gun.shotN % 5 === 0);
  const crit = P.rollCrit(d.handCrit || 0);
  const dmg = d.dmg * (crit ? S.critMul : 1) * P.dmgMul() * (gun.fxD || 1) * (spritz ? 1.28 / 0.92 : 1) * (d.heatScale ? 1 + clamp(P.heat / P.heatCap, 0, 1) * d.heatScale : 1) * (encore ? 1.75 : 1);

  let pts = gun._rbPts || [endPt];
  const last = pts[pts.length - 1];
  if (Math.hypot(endPt.x - last.x, endPt.z - last.z) >= 0.6) pts.push(endPt);

  // Quick-tap fallback: crisp cross-slash centered at cursor perpendicular to player line of sight
  if (pts.length < 2) {
    const c = pts[0] || endPt;
    const ang = Math.atan2(c.x - P.x, c.z - P.z);
    const px = -Math.cos(ang), pz = Math.sin(ang);
    const hl = ((EXO.quickLen || 6.2) * (S.aoeMul || 1)) * 0.5;
    pts = [
      { x: c.x - px * hl, z: c.z - pz * hl },
      { x: c.x, z: c.z },
      { x: c.x + px * hl, z: c.z + pz * hl },
    ];
  }

  const wid = (EXO.wid || 1.15) * (d.wideBeam || 1) * (S.aoeMul || 1);
  const col = war() ? 0xff9ad8 : 0xf5d08a;
  const offsets = d.modTwinRail ? [-0.55, 0.55] : (X.split ? [-0.45, 0, 0.45] : [0]);

  // Anchor thread from muzzle to start of painted ribbon
  fx.beam(m.x, m.y, m.z, pts[0].x, 1.15, pts[0].z, col, 0.05, 0.18, 1.8);

  for (let oi = 0; oi < offsets.length; oi++) {
    const off = offsets[oi], dmK = offsets.length === 3 && oi !== 1 ? 0.45 : 1;
    /** @type {Map<any, number>} */
    const hitCount = new Map();
    for (let i = 0; i < pts.length - 1; i++) {
      const a0 = pts[i], b0 = pts[i + 1];
      const sdx = b0.x - a0.x, sdz = b0.z - a0.z, sl = Math.hypot(sdx, sdz) || 1;
      const nx = (-sdz / sl) * off, nz = (sdx / sl) * off;
      const ax = a0.x + nx, az = a0.z + nz, bx = b0.x + nx, bz = b0.z + nz;
      fx.beam(ax, 1.15, az, bx, 1.15, bz, col, 0.22, 0.34, war() ? 2.6 : 1.75);
      fx.beam(ax, 1.15, az, bx, 1.15, bz, 0xffffff, 0.08, 0.22, 2.5);
      fx.beam(ax, 0.35, az, bx, 0.35, bz, col, 0.12, 0.28, 1.7);
      wfx(d.id, 'scar', g, ax, az, bx, bz, 1.15);
      if (fx.slashArc) fx.slashArc((ax + bx) * 0.5, 1.15, (az + bz) * 0.5, Math.atan2(sdx, sdz), Math.max(1.4, sl * 0.55), { c0: 0xffffff, color: col, T: 0.2 });

      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const u = segU(e.x, e.z, ax, az, bx, bz);
        const cx = ax + (bx - ax) * u, cz = az + (bz - az) * u;
        if (Math.hypot(e.x - cx, e.z - cz) <= wid + (e.radius || 0.9)) {
          const prev = hitCount.get(e) || 0;
          if (prev >= 2) continue;
          hitCount.set(e, prev + 1);
          const mul = prev === 0 ? 1 : 0.35; // crossing an X-loop over a heavy rewards +35% bonus slice!
          dealExoticHit(g, { ap: true, breach: 1.6, modId: d.modId, modMarkN: d.modMarkN, gun, rider: d.rider }, e, dmg * dmK * mul, crit, 'rail', sdx / sl, sdz / sl);
          fx.sparks(e.x, 1.3, e.z, 6, col, 10);
          if (d.modBlast && prev === 0) {
            g.explode(e.x, e.z, d.modBlast * (S.aoeMul || 1), dmg * 0.35, 0, { y: 1.2, color: d.color, crit, silent: true });
          }
        }
      }
    }
  }

  const mid = pts[pts.length >> 1];
  if (encore && mid) fireEncoreBurst(g, mid.x, 1.2, mid.z, dmg * 0.45, crit);
  fx.muzzle(m.x, m.y, m.z, P.aim, d.color, 1.25);
  if (d.modId) seasonMuzzleFx(g, d, m.x, m.y, m.z, P.aim, encore);
  seasonVent(P, d);
  fx.shake(0.18);
  P.mech.kick(gun.side, d.kick || 1.0);
  g.audio.play(d.snd, { wid: d.id, dmg: d.dmg });
  if (pts.length >= 4 && !(gun._rbSay > g.time)) {
    gun._rbSay = g.time + 3.5;
    say(g, mid.x, 2.2, mid.z, 'Fluted cut!', 'MONOWIRE SNAP');
  }
  gun._rbOn = false;
  gun._rbPts = null;
  gun.cd = 1 / gun.rate();
}

// ============================================================================
// PROJECTILE STEP (yoyo, snowball, puck, mole, off-hand puck batting)
// ============================================================================
/** @param {any} g @param {any} p @param {number} dt @returns {boolean} */
export function ewProjStep(g, p, dt) {
  const fx = g.fx, P = g.player;

  // Off-hand player projectiles can slap-shot hovering Biscuit Pucks! (O(pucks) instead of O(proj.list))
  const ew0 = g.proj && g.proj._ew;
  if (ew0 && ew0.pucks.length && !p.exoPuck && !p.ghost && p.kind !== 'flame') {
    for (let pi = ew0.pucks.length - 1; pi >= 0; pi--) {
      const q = ew0.pucks[pi];
      if (!q || q.dead) { ew0.pucks.splice(pi, 1); continue; }
      if (q === p || q.exoPuck.batCd > 0) continue;
      if (p.gun && q.gun === p.gun) continue; // off-hand synergy!
      if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 <= 2.9) {
        if (!p.pierce && !(p.pierceLeft > 0)) { p.dead = true; p.life = -1; }
        slapshotPuck(g, q, Math.atan2(P.aimPoint.x - q.x, P.aimPoint.z - q.z));
        if (p.dead) return true;
      }
    }
  }

  // 3. Yo-Yo Macaron / TETHER Saw physics step
  if (p.exoYoyo) {
    const ys = p.exoYoyo;
    if (!P || !P.alive) { p.dead = true; p.life = -1; return true; }
    const m = P.mech.muzzle(p.gun.side, _m);
    const now = g.time || 0;
    if (ys.phase === 'out') {
      const aimDx = P.aimPoint.x - m.x, aimDz = P.aimPoint.z - m.z;
      const aimD = clamp(Math.hypot(aimDx, aimDz), 3.6, ys.maxR);
      const aimA = Math.atan2(aimDx, aimDz);
      const tx = m.x + Math.sin(aimA) * aimD, tz = m.z + Math.cos(aimA) * aimD;
      // Spring toward cursor target + tangential pendulum whip from player motion!
      const rx = p.x - m.x, rz = p.z - m.z, rd = Math.hypot(rx, rz) || 1;
      const px = -rz / rd, pz = rx / rd;
      const pVelAlong = (P.vx || 0) * px + (P.vz || 0) * pz;
      const dashBoost = P.dashT > 0 ? 1.85 : 1.15;
      ys.vx += ((tx - p.x) * 18 - px * pVelAlong * 2.9 * dashBoost - ys.vx * 4.2) * dt;
      ys.vz += ((tz - p.z) * 18 - pz * pVelAlong * 2.9 * dashBoost - ys.vz * 4.2) * dt;
      // Enforce max tether length
      const nx = p.x + ys.vx * dt, nz = p.z + ys.vz * dt;
      const md = Math.hypot(nx - m.x, nz - m.z);
      if (md > ys.maxR * 1.12) {
        const ux = (nx - m.x) / md, uz = (nz - m.z) / md;
        p.x = m.x + ux * ys.maxR * 1.12;
        p.z = m.z + uz * ys.maxR * 1.12;
        const radV = ys.vx * ux + ys.vz * uz;
        if (radV > 0) { ys.vx -= ux * radV; ys.vz -= uz * radV; }
      } else {
        p.x = nx; p.z = nz;
      }
      // Bounce softly off arena obstacles so swinging round cover feels physical
      if (g.world && g.world.rayHit) {
        const sp = Math.hypot(ys.vx, ys.vz) || 1;
        const hit = g.world.rayHit(p.x, p.z, ys.vx / sp, ys.vz / sp, 0.55);
        if (hit < 0.55) { ys.vx = -ys.vx * 0.65; ys.vz = -ys.vz * 0.65; fx.sparks(p.x, p.y, p.z, 3, p.color, 7); }
      }
      p.vx = ys.vx; p.vz = ys.vz;
      p.ang += dt * 22;
      // Taut ribbon/cable from hand muzzle to spinning yo-yo
      const midX = (m.x + p.x) * 0.5, midZ = (m.z + p.z) * 0.5, sag = Math.min(0.32, md * 0.018);
      const tc = war() ? 0xff6ad5 : 0xff94c8;
      fx.beam(m.x, m.y, m.z, midX, (m.y + p.y) * 0.5 - sag, midZ, tc, 0.055, 0.036, 1.9);
      fx.beam(midX, (m.y + p.y) * 0.5 - sag, midZ, p.x, p.y, p.z, 0xffffff, 0.045, 0.036, 2.1);
      if ((ys.arcT -= dt) <= 0) {
        ys.arcT = 0.09;
        if (fx.slashArc) fx.slashArc(p.x, p.y, p.z, p.ang, p.r * 1.25, { spin: 3.2, c0: 0xffffff, color: tc, T: 0.1 });
      }
      // Orbit slice contact damage
      const sp = Math.hypot(ys.vx, ys.vz);
      const whipBonus = clamp(1 + (sp - 16) * 0.018, 1, 1.45);
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= p.r + (e.radius || 0.9)) {
          const nextAt = ys.hitAt.get(e) || -9;
          if (now < nextAt) continue;
          ys.hitAt.set(e, now + ys.tickDt);
          ys.hits++;
          dealExoticHit(g, p, e, p.dmg * ys.tickK * whipBonus, p.crit, 'blade', ys.vx / (sp || 1), ys.vz / (sp || 1), true);
          fx.sparks(e.x, p.y, e.z, 4, p.color, 8);
        }
      }
      return false;
    }
    // Recall phase: zips straight back to player's hand at 52 m/s, backstabbing everything along the line!
    const dx = m.x - p.x, dz = m.z - p.z, dist = Math.hypot(dx, dz) || 0.01;
    const rSpd = 52, step = rSpd * dt;
    const ux = dx / dist, uz = dz / dist;
    fx.beam(m.x, m.y, m.z, p.x, p.y, p.z, 0xffffff, 0.075, 0.05, 2.4);
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable || ys.recallSet.has(e)) continue;
      const u = segU(e.x, e.z, p.x, p.z, p.x + ux * Math.min(dist, step), p.z + uz * Math.min(dist, step));
      const cx = p.x + ux * Math.min(dist, step) * u, cz = p.z + uz * Math.min(dist, step) * u;
      if (Math.hypot(e.x - cx, e.z - cz) <= p.r * 1.15 + (e.radius || 0.9)) {
        ys.recallSet.add(e);
        ys.hits++;
        dealExoticHit(g, p, e, p.dmg * ys.recallK, p.crit, 'blade', ux, uz, true, 1.8);
        fx.ring(e.x, e.z, 0.2, 1.5, 0.18, 0xffffff, 2.1, p.y);
        fx.sparks(e.x, p.y, e.z, 7, p.color, 11, ux, uz);
        if (p.encore && !p._encDone) { p._encDone = true; fireEncoreBurst(g, e.x, p.y, e.z, p.dmg * 0.6, p.crit); }
      }
    }
    if (dist <= step + 0.75) {
      seasonVent(P, p.gun.def);
      const refund = ys.hits >= 2 ? 0.42 : 0.62;
      p.gun.cd = refund / p.gun.rate();
      p.gun._yoyoP = null;
      fx.ring(m.x, m.z, 0.95, 0.25, 0.16, war() ? 0xff6ad5 : 0xff94c8, 1.9, m.y);
      g.audio.play('reloadOk', { pitch: 1.25, vol: 0.36 });
      if (ys.recallSet.size > 0 && !(p.gun._yySay > now)) {
        p.gun._yySay = now + 3.5;
        say(g, P.x, 3.7 + (P.gy || 0), P.z, 'Zip back!', 'RECALL SLICE');
      }
      p.dead = true; p.life = -1;
      return true;
    }
    p.x += ux * step; p.z += uz * step;
    p.vx = ux * rSpd; p.vz = uz * rSpd;
    p.ang += dt * 32;
    return false;
  }

  // 4. Gelato Boulder / SCRAP Roller step
  if (p.exoBall) {
    const bs = p.exoBall;
    if (P && P.aimPoint) {
      const want = Math.atan2(P.aimPoint.x - p.x, P.aimPoint.z - p.z);
      p.ang += clamp(angDiff(p.ang, want), -bs.turn * dt, bs.turn * dt);
    }
    const dx = Math.sin(p.ang), dz = Math.cos(p.ang), step = p.speed * dt;
    // Check obstacle collision
    if (g.world && g.world.rayHit) {
      const od = g.world.rayHit(p.x, p.z, dx, dz, step + p.r * 0.45);
      if (od < step + p.r * 0.45) {
        if (p.bounce > 0) {
          p.bounce--;
          p.ang += Math.PI * 0.78;
          fx.sparks(p.x, p.y, p.z, 6, p.color, 9);
        } else {
          shatterSnowball(g, p, false);
          return true;
        }
      }
    }
    p.vx = Math.sin(p.ang) * p.speed;
    p.vz = Math.cos(p.ang) * p.speed;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    bs.dist += step;

    // Eat incoming enemy projectiles!
    for (const q of g.proj.list) {
      if (q.team !== 1 || q.dead) continue;
      if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 <= (p.r + 0.45) ** 2) {
        q.dead = true; q.life = -1;
        bs.eaten++;
        fx.sparks(q.x, q.y, q.z, 3, 0xbfefff, 6);
      }
    }

    // Grow scale from distance + eaten fire + scooped swarmers!
    const targetScale = clamp(1 + bs.dist * 0.042 + bs.eaten * 0.13 + bs.scooped.length * 0.2, 1, bs.maxScale);
    bs.scale = lerp(bs.scale, targetScale, Math.min(1, dt * 10));
    p.wid = 0.55 * bs.scale;
    p.len = 0.55 * bs.scale;
    p.r = 0.55 * bs.scale;
    p.y = 0.42 * bs.scale;

    // Tumble scooped swarmers along with the boulder!
    for (let s = bs.scooped.length - 1; s >= 0; s--) {
      const sw = bs.scooped[s];
      if (!sw.alive) { bs.scooped.splice(s, 1); continue; }
      const th = p.age * 9 + s * 1.4;
      sw.x = p.x + Math.cos(th) * (p.r * 0.65);
      sw.z = p.z + Math.sin(th) * (p.r * 0.65);
      control(sw, 'stun', 0.15);
    }

    if (Math.random() < dt * 26) {
      fx.dust(p.x, p.z, 1, 0.3 * bs.scale, p.r);
      fx.ring(p.x, p.z, p.r * 0.6, p.r * 0.95, 0.14, 0xbfefff, 1.5, 0.12, false);
    }

    // Enemy contact: scoop light swarmers, or shatter in an avalanche on medium/heavy enemies!
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable || bs.scooped.includes(e)) continue;
      if (Math.hypot(e.x - p.x, e.z - p.z) <= p.r + (e.radius || 0.85)) {
        const isLight = !e.isBoss && (e.type === 'swarm' || e.type === 'roller' || e.arm === 'swarm' || (e.def && e.def.swarm) || (e.radius || 1) <= 0.72);
        if (isLight && bs.scooped.length < 6) {
          bs.scooped.push(e);
          dealExoticHit(g, p, e, p.dmg * 0.45, p.crit, 'ram', dx, dz);
          fx.sparks(e.x, p.y, e.z, 4, 0xffffff, 7);
          continue;
        }
        shatterSnowball(g, p, false);
        return true;
      }
    }

    if (bs.dist >= bs.maxR) {
      shatterSnowball(g, p, false);
      return true;
    }
    return false;
  }

  // 5. Biscuit Puck / KINETIC Disc step
  if (p.exoPuck) {
    const pk = p.exoPuck;
    if (pk.batCd > 0) pk.batCd = Math.max(0, pk.batCd - dt);
    if (pk.state === 'glide' || pk.state === 'hover') {
      if (pk.state === 'glide') {
        const step = p.speed * dt;
        const dx = Math.sin(p.ang), dz = Math.cos(p.ang);
        if (g.world && g.world.rayHit && g.world.rayHit(p.x, p.z, dx, dz, step + 0.5) < step + 0.5) {
          pk.state = 'hover';
        } else {
          p.x += dx * step; p.z += dz * step;
          pk.glideD += step;
          p.speed = Math.max(0.6, p.speed * (1 - dt * 2.2));
          if (pk.glideD >= pk.maxGlide || p.speed <= 1.1) pk.state = 'hover';
        }
      }
      if (pk.state === 'hover') {
        p.vx = 0; p.vz = 0; p.speed = 0;
        p.y = 0.95 + Math.sin(p.age * 6) * 0.08;
      } else {
        p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
      }
      // Bright "BAT ME!" ring around hovering puck
      if ((pk.ringT -= dt) <= 0) {
        pk.ringT = 0.22;
        const rc = pk.rally > 0 ? 0xffffff : teleColor('own');
        fx.ring(p.x, p.z, 1.35, 0.55, 0.22, rc, 1.95, 0.18, false);
      }
      // Enemy walking into hovering puck still takes 1.0x pop so it's never wasted
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= p.r + (e.radius || 0.85)) {
          popPuck(g, p);
          return true;
        }
      }
      return false;
    }

    // 'shot' state: screaming 56 m/s slapshot!
    const dx = Math.sin(p.ang), dz = Math.cos(p.ang), step = p.speed * dt;
    let bounced = false;
    if (g.world && g.world.rayHit) {
      const od = g.world.rayHit(p.x, p.z, dx, dz, step);
      if (od < step) {
        p.x += dx * Math.max(0, od - 0.15);
        p.z += dz * Math.max(0, od - 0.15);
        bounced = true;
      }
    }
    if (!bounced) {
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable || pk.hitSet.has(e)) continue;
        const u = segU(e.x, e.z, p.x, p.z, p.x + dx * step, p.z + dz * step);
        const cx = p.x + dx * step * u, cz = p.z + dz * step * u;
        if (Math.hypot(e.x - cx, e.z - cz) <= p.r + (e.radius || 0.9)) {
          pk.hitSet.add(e);
          const mul = 1 + pk.rally * pk.rallyAdd;
          dealExoticHit(g, p, e, pk.baseDmg * mul, p.crit, 'plasma', dx, dz, true, 2.2);
          if (e.knock) e.knock(dx * 10, dz * 10);
          fx.ring(e.x, e.z, 0.25, 1.8, 0.2, 0xffffff, 2.2, p.y);
          fx.sparks(e.x, p.y, e.z, 8, p.color, 13, dx, dz);
          if (p.encore && !p._encDone) { p._encDone = true; fireEncoreBurst(g, e.x, p.y, e.z, pk.baseDmg * mul * 0.45, p.crit); }
          if (pk.rally >= pk.maxRally) {
            popPuck(g, p);
            return true;
          }
          // Rebound back toward an open spot near the player for another rally!
          bounced = true;
          break;
        }
      }
    }
    if (!bounced) {
      p.x += dx * step; p.z += dz * step;
      p.vx = dx * p.speed; p.vz = dz * p.speed;
      fx.beam(p.x - dx * 1.8, p.y, p.z - dz * 1.8, p.x, p.y, p.z, 0xffffff, 0.11, 0.08, 2.4);
      pk.glideD += step;
      if (pk.glideD >= 24) bounced = true;
    }
    if (bounced) {
      if (pk.rally >= pk.maxRally || !P || !P.alive) {
        popPuck(g, p);
        return true;
      }
      // Bank back toward player's flank so they can dash/shoot it again!
      const backA = Math.atan2(P.x - p.x, P.z - p.z) + rand(-0.35, 0.35);
      p.ang = backA;
      p.speed = 15;
      pk.state = 'glide';
      pk.glideD = 0;
      pk.maxGlide = clamp(Math.hypot(P.x - p.x, P.z - p.z) - 3.8, 2.5, 11);
      p.life = Math.max(p.life, 3.8);
      fx.sparks(p.x, p.y, p.z, 6, 0xffffff, 9);
      g.audio.playAt('click', p.x, p.z, { pitch: 1.4, vol: 0.35 });
    }
    return false;
  }

  // 10. Truffle Mole / SEISMIC Torpedo subterranean step
  if (p.exoMole) {
    const ms = p.exoMole;
    if (P && P.aimPoint && !ms.sub) {
      const want = Math.atan2(P.aimPoint.x - p.x, P.aimPoint.z - p.z);
      p.ang += clamp(angDiff(p.ang, want), -ms.turn * dt, ms.turn * dt);
    }
    const dx = Math.sin(p.ang), dz = Math.cos(p.ang), step = p.speed * dt;
    p.x += dx * step; p.z += dz * step;
    p.vx = dx * p.speed; p.vz = dz * p.speed;
    p.y = 0.14;
    ms.dist += step;

    // Raised rumbling subterranean wake (ignores walls & shield lines completely!)
    if ((ms.dustT -= dt) <= 0) {
      ms.dustT = 0.045;
      fx.skid(p.x, p.z, p.ang);
      fx.dust(p.x, p.z, 2, 0.52, 2.2);
      fx.ring(p.x, p.z, 0.2, 1.05, 0.16, war() ? 0xffb060 : 0xc89658, 1.6, 0.1, false);
    }

    // Pop light swarmers along the tunnel
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable || ms.hitWake.has(e)) continue;
      if (Math.hypot(e.x - p.x, e.z - p.z) <= 1.35 + (e.radius || 0.8)) {
        const isHeavy = e.isBoss || (e.radius || 1) >= 1.25 || e.arm === 'plate' || e.arm === 'shield';
        if (!isHeavy) {
          ms.hitWake.add(e);
          dealExoticHit(g, p, e, p.dmg * ms.wakeK, p.crit, 'ram', dx, dz);
          if (e.knock) e.knock(-dz * 7, dx * 7);
          fx.dust(e.x, e.z, 4, 0.5, 2.5);
        }
      }
    }

    // Auto-erupt at cursor (if tap-fired) or at max tunnel reach / arena edge
    const nearAim = !ms.wasHeld && P && P.aimPoint && ms.dist >= ms.aimD - 0.5;
    const outBounds = g.world && (Math.abs(p.x) > g.world.half - 1 || Math.abs(p.z) > g.world.half - 1);
    if (nearAim || ms.dist >= ms.maxR || outBounds) {
      eruptMole(g, p, false);
      return true;
    }
    return false;
  }

  return false;
}

function shatterSnowball(g, p, manual) {
  if (p.dead) return;
  p.dead = true; p.life = -1;
  const fx = g.fx, bs = p.exoBall;
  const k = clamp((bs.scale - 1) / Math.max(0.2, bs.maxScale - 1), 0, 1);
  const dmg = p.dmg * lerp(1, bs.maxMul, k);
  const r = p.aoe * lerp(1, bs.rMul, k);
  const chillAmt = lerp(0.55, 1.08, k); // full boulder flash-freezes the pack!

  wfx(p.style, 'impact', g, { ...p, aoe: r, dmg });
  const pre = p.modId === 'm_glaze' ? g.enemyTargets.filter((e) => e.alive && Math.hypot(e.x - p.x, e.z - p.z) <= r + (e.radius || 1)) : null;
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    if (Math.hypot(e.x - p.x, e.z - p.z) <= r + (e.radius || 0.9)) {
      inflict(g, e, 'chill', chillAmt);
      if (p.rider && p.rider.status) {
        for (const sk in p.rider.status) if (sk !== 'chill') inflict(g, e, sk, p.rider.status[sk]);
      }
      if (p.modId) {
        const sf = seasonHitFactor(g, p.modId, e);
        if (sf.dmg > 1) g.damage(e, dmg * (sf.dmg - 1), { x: e.x, z: e.z, y: 1.2, crit: p.crit, kind: 'blast' });
      }
    }
  }
  g.explode(p.x, p.z, r, dmg, 0, { y: p.y, color: p.color, profile: 'cryo', big: true, heavy: k > 0.45, crit: p.crit });
  if (pre) for (const e of pre) if (!e.alive) seasonOnKill(g, p.modId, e);
  if (p.encore) fireEncoreBurst(g, p.x, p.y, p.z, dmg * 0.42, p.crit);
  fx.ring(p.x, p.z, 0.4, r * 1.2, 0.32, 0xffffff, 2.2, 0.25, false);
  if (fx.crown) fx.crown(p.x, 0.1, p.z, r * 0.65, 0.95 + k * 0.8, 0.28, 0xffffff, 0x9ae8ff, 2.0);
  fx.shake(0.16 + k * 0.22);
  if ((k >= 0.55 || manual) && bs.scooped.length > 0) {
    say(g, p.x, p.y + 1.5, p.z, 'Gelato Avalanche!', 'CRYO AVALANCHE');
  }
}

function eruptMole(g, p, manual) {
  if (p.dead) return;
  p.dead = true; p.life = -1;
  if (p.gun && p.gun._moleP === p) p.gun._moleP = null;
  const fx = g.fx, ms = p.exoMole, now = g.time || 0;
  const r = p.aoe, dmg = p.dmg * ms.eruptK * (manual ? 1.12 : 1);
  const col = war() ? 0xffb060 : 0xc89658;

  wfx(p.style, 'impact', g, { ...p, y: 0.8, aoe: r, dmg });
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
    if (d <= r + (e.radius || 0.95)) {
      e.apT = Math.max(e.apT || 0, now + 0.4); // underside eruption ignores front shields!
      if (g.proj && g.proj._breach) g.proj._breach(e, 2.6);
      control(e, 'stun', 0.48);
      if (e.knock && d > 0.05) e.knock((dx / d) * 9, (dz / d) * 9);
      if (p.rider && p.rider.status) for (const sk in p.rider.status) inflict(g, e, sk, p.rider.status[sk]);
      if (p.modId) {
        const sf = seasonHitFactor(g, p.modId, e);
        if (sf.dmg > 1) g.damage(e, dmg * (sf.dmg - 1), { x: e.x, z: e.z, y: 1.2, crit: p.crit, kind: 'blast' });
      }
    }
  }
  const pre = p.modId === 'm_glaze' ? g.enemyTargets.filter((e) => e.alive && Math.hypot(e.x - p.x, e.z - p.z) <= r + (e.radius || 1)) : null;
  g.explode(p.x, p.z, r, dmg, 0, { y: 0.7, color: col, profile: explosionProfile(p.style, g.horror), big: true, heavy: true, wc: 'heavy', crit: p.crit });
  if (pre) for (const e of pre) if (!e.alive) seasonOnKill(g, p.modId, e);
  if (p.encore) fireEncoreBurst(g, p.x, 1.0, p.z, dmg * 0.42, p.crit);
  if (p.gun && p.gun.def) seasonVent(g.player, p.gun.def);

  // Vertical geyser column + shock dome
  fx.beam(p.x, 0.1, p.z, p.x, 3.8, p.z, col, 0.55, 0.28, 2.2);
  fx.beam(p.x, 0.1, p.z, p.x, 4.2, p.z, 0xffffff, 0.22, 0.2, 2.5);
  if (fx.crown) fx.crown(p.x, 0.1, p.z, r * 0.72, 1.45, 0.3, 0xffffff, col, 2.1);
  if (fx.shockDome) fx.shockDome(p.x, 0.15, p.z, r * 0.95, 0.26, col, 2.0, false);
  fx.ring(p.x, p.z, 0.4, r * 1.25, 0.34, 0xffffff, 2.2, 0.2, false);
  fx.shake(0.28);
  g.audio.playAt('land', p.x, p.z, { pitch: 0.85, vol: 0.55 });
  if (!ms.sub && !(p._mSay > now)) {
    p._mSay = now + 3;
    say(g, p.x, 2.6, p.z, 'Up from under!', 'SEISMIC UPPERCUT');
  }
}

// ============================================================================
// 5. BISCUIT PUCK SLAPSHOT BATTING HOOKS (dash, melee, beam/rail, pop)
// ============================================================================
function slapshotPuck(g, p, aimAng) {
  const pk = p.exoPuck, fx = g.fx, P = g.player;
  if (!pk || p.dead) return;
  pk.rally = Math.min(pk.maxRally, pk.rally + 1);
  pk.state = 'shot';
  pk.batCd = 0.18;
  pk.glideD = 0;
  pk.hitSet.clear();
  // Subtle aim-assist toward nearest enemy along cursor ray so slapshots feel crisp and rewarding!
  let a = aimAng;
  if (P && P.aimPoint) {
    const ne = g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 6.5);
    if (ne) {
      const want = Math.atan2(ne.x - p.x, ne.z - p.z);
      if (Math.abs(angDiff(a, want)) < 0.42) a = want;
    }
  }
  p.ang = a;
  p.speed = pk.batSpd;
  p.vx = Math.sin(a) * p.speed;
  p.vz = Math.cos(a) * p.speed;
  p.life = Math.max(p.life, 3.2);
  if (fx.hitFrame) fx.hitFrame(p.x, p.y, p.z, 1.15, 0xffffff, 'starburst', 0.09);
  fx.ring(p.x, p.z, 0.2, 2.2, 0.22, 0xffffff, 2.4, p.y);
  fx.sparks(p.x, p.y, p.z, 10, 0xffffff, 14, Math.sin(a), Math.cos(a));
  fx.shake(0.18);
  if (g.hitstop) g.hitstop(0.03);
  g.audio.playAt('rail', p.x, p.z, { pitch: 1.15 + pk.rally * 0.15, vol: 0.48 });
  say(g, p.x, p.y + 1.4, p.z, `Slapshot! x${1 + pk.rally * 0.5}`, `SLAPSHOT x${(1 + pk.rally * 0.5).toFixed(1)}`);
}

function popPuck(g, p) {
  if (p.dead) return;
  p.dead = true; p.life = -1;
  const pk = p.exoPuck;
  const mul = 1 + (pk ? pk.rally * pk.rallyAdd : 0);
  const dmg = (pk ? pk.baseDmg : p.dmg) * mul;
  const r = p.aoe * (1 + (pk ? pk.rally * 0.22 : 0));
  wfx(p.style, 'impact', g, { ...p, aoe: r, dmg });
  if (g.proj && p.rider) g.proj._aoeStatus({ ...p, aoe: r, dmg });
  g.explode(p.x, p.z, r, dmg, 0, { y: p.y, color: p.color, profile: explosionProfile(p.style, g.horror), big: pk && pk.rally > 0, heavy: pk && pk.rally > 0, crit: p.crit });
  g.fx.ring(p.x, p.z, 0.3, r * 1.2, 0.26, 0xffffff, 2.1, 0.3, false);
}

/** Dash-through batting hook (called from Player.update while dashing). @param {any} P */
export function ewDashTick(P) {
  const g = P.game, ew = g && g.proj && g.proj._ew;
  if (!ew || !ew.pucks.length) return;
  for (let i = ew.pucks.length - 1; i >= 0; i--) {
    const p = ew.pucks[i];
    if (!p || p.dead) { ew.pucks.splice(i, 1); continue; }
    if (!p.exoPuck || p.exoPuck.batCd > 0) continue;
    if (Math.hypot(p.x - P.x, p.z - P.z) <= (P.radius || 1.1) + 1.75) {
      slapshotPuck(g, p, Math.atan2(P.aimPoint.x - p.x, P.aimPoint.z - p.z));
    }
  }
}

/** Melee swing batting hook (called from runMelee). @param {any} P @param {number} ang @param {number} range @param {number} arc */
export function ewBatByMelee(P, ang, range, arc) {
  const g = P.game, ew = g && g.proj && g.proj._ew;
  if (!ew || !ew.pucks.length) return;
  for (let i = ew.pucks.length - 1; i >= 0; i--) {
    const p = ew.pucks[i];
    if (!p || p.dead) { ew.pucks.splice(i, 1); continue; }
    if (!p.exoPuck || p.exoPuck.batCd > 0) continue;
    const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz);
    if (d <= range + 1.2 && Math.abs(angDiff(ang, Math.atan2(dx, dz))) <= arc * 0.65 + 0.45) {
      slapshotPuck(g, p, Math.atan2(P.aimPoint.x - p.x, P.aimPoint.z - p.z));
    }
  }
}

/** Beam / Rail line batting hook (called from rmLaser / rmRail). @param {any} g @param {number} x0 @param {number} z0 @param {number} x1 @param {number} z1 @param {string} srcId */
export function ewBatByLine(g, x0, z0, x1, z1, srcId) {
  const ew = g && g.proj && g.proj._ew;
  if (!ew || !ew.pucks.length) return;
  const P = g.player;
  for (let i = ew.pucks.length - 1; i >= 0; i--) {
    const p = ew.pucks[i];
    if (!p || p.dead) { ew.pucks.splice(i, 1); continue; }
    if (!p.exoPuck || p.exoPuck.batCd > 0 || p.style === srcId) continue;
    const u = segU(p.x, p.z, x0, z0, x1, z1);
    const cx = x0 + (x1 - x0) * u, cz = z0 + (z1 - z0) * u;
    if ((p.x - cx) ** 2 + (p.z - cz) ** 2 <= 2.6) {
      const a = P && P.aimPoint ? Math.atan2(P.aimPoint.x - p.x, P.aimPoint.z - p.z) : Math.atan2(x1 - x0, z1 - z0);
      slapshotPuck(g, p, a);
    }
  }
}

// ============================================================================
// DIRECT HIT HOOKS (1. Clacker Two-Body Slam & 7. Whistling Kettle Relay Tag)
// ============================================================================
/** @param {any} g @param {any} p @param {any} hitTarget @param {number} dx @param {number} dz @returns {boolean} */
export function ewOnProjHit(g, p, hitTarget, dx, dz) {
  if (!hitTarget) return false;
  const ew = ewState(g), fx = g.fx, now = g.time || 0;

  // 1. Spaghetti Forks / MAG-CLAMP Winch
  if (p.exoClack) {
    const EXO = p.exoClack;
    dealExoticHit(g, p, hitTarget, p.dmg * 0.65, p.crit, 'shell', dx, dz);
    wfx(p.style, 'impact', g, { ...p, x: hitTarget.x, z: hitTarget.z });

    const cur = ew.clack && ew.clack.t > 0 && ew.clack.a && ew.clack.a.alive ? ew.clack : null;
    if (!cur) {
      ew.clack = {
        a: hitTarget, t: EXO.win || 2.6, dmg: p.dmg, aoe: p.aoe, color: p.color,
        modId: p.modId, modMarkN: p.modMarkN, gun: p.gun, crit: p.crit, encore: p.encore,
        rider: p.rider, exo: EXO, ringT: 0,
      };
      control(hitTarget, 'slow', 0.45);
      fx.ring(hitTarget.x, hitTarget.z, (hitTarget.radius || 1) + 0.9, (hitTarget.radius || 1) + 0.35, 0.25, teleColor('own'), 2.0, 1.4);
      g.audio.playAt('tether', hitTarget.x, hitTarget.z, { pitch: 1.15, vol: 0.4 });
      return true;
    }

    // Second shot! Find partner B (either hitTarget if !== A, or A's nearest squadmate within snapR, or nearest obstacle/anvil!)
    const A = cur.a;
    ew.clack = null;
    let B = hitTarget !== A ? hitTarget : null;
    if (!B) {
      let bestD = EXO.snapR || 9.5;
      for (const o of g.enemyTargets) {
        if (!o.alive || o.untargetable || o === A) continue;
        const d = Math.hypot(o.x - A.x, o.z - A.z);
        if (d < bestD) { bestD = d; B = o; }
      }
    }

    if (B) {
      // Queue a visible 0.16 s high-tension two-body yank into midpoint collision!
      const mx = (A.x + B.x) * 0.5, mz = (A.z + B.z) * 0.5;
      ew.slams.push({
        a: A, b: B, ax0: A.x, az0: A.z, bx0: B.x, bz0: B.z, mx, mz,
        t: 0, T: 0.16, dmg: Math.max(cur.dmg, p.dmg), aoe: Math.max(cur.aoe, p.aoe),
        color: p.color, crit: !!(cur.crit || p.crit), encore: !!(cur.encore || p.encore),
        modId: p.modId, modMarkN: p.modMarkN, gun: p.gun, rider: p.rider, exo: EXO,
      });
      g.audio.playAt('tether', mx, mz, { pitch: 1.5, vol: 0.45 });
      return true;
    }

    // Solo fallback: yank A into nearest cover wall within 8.5 m (or anvil-slam in place)!
    let wx = A.x, wz = A.z, foundOb = false;
    if (g.world && g.world.obstacles) {
      let bd = 8.5;
      for (const ob of g.world.obstacles) {
        if (!ob.alive) continue;
        const cx = clamp(A.x, ob.x - ob.hx, ob.x + ob.hx), cz = clamp(A.z, ob.z - ob.hz, ob.z + ob.hz);
        const d = Math.hypot(A.x - cx, A.z - cz);
        if (d < bd) { bd = d; wx = cx; wz = cz; foundOb = true; }
      }
    }
    ew.slams.push({
      a: A, b: null, ax0: A.x, az0: A.z, bx0: wx, bz0: wz,
      mx: foundOb ? A.x + (wx - A.x) * 0.65 : A.x, mz: foundOb ? A.z + (wz - A.z) * 0.65 : A.z,
      t: 0, T: 0.14, dmg: Math.max(cur.dmg, p.dmg) * 0.85, aoe: Math.max(cur.aoe, p.aoe),
      color: p.color, crit: !!(cur.crit || p.crit), encore: !!(cur.encore || p.encore),
      modId: p.modId, modMarkN: p.modMarkN, gun: p.gun, rider: p.rider, exo: EXO,
    });
    return true;
  }

  // 7. Whistling Kettles / CONDUIT Darts
  if (p.exoKettle) {
    const EXO = p.exoKettle;
    dealExoticHit(g, p, hitTarget, p.dmg, p.crit, 'missile', dx, dz);
    wfx(p.style, 'impact', g, { ...p, x: hitTarget.x, z: hitTarget.z });
    const existing = ew.tags.find((tg) => tg.e === hitTarget);
    if (existing) {
      existing.t = EXO.tagLife || 5.0;
      existing.dmg = Math.max(existing.dmg, EXO.beamDps || 68);
    } else {
      while (ew.tags.length >= (EXO.maxTags || 4)) ew.tags.shift();
      ew.tags.push({
        e: hitTarget, t: EXO.tagLife || 5.0, dmg: (EXO.beamDps || 68) * (g.player ? g.player.dmgMul() : 1),
        linkR: (EXO.linkR || 11.5) * (EXO.rangeM || 1), color: p.color,
        modId: p.modId, modMarkN: p.modMarkN, gun: p.gun, crit: p.crit, rider: p.rider, puffT: 0,
      });
    }
    fx.ring(hitTarget.x, hitTarget.z, 0.25, 1.35, 0.2, war() ? 0x6fe8ff : 0xffe0a8, 2.0, 1.6);
    g.audio.playAt('lock', hitTarget.x, hitTarget.z, { pitch: 1.55, vol: 0.36 });
    if (p.encore) fireEncoreBurst(g, hitTarget.x, 1.4, hitTarget.z, p.dmg * 0.7, p.crit);
    return true;
  }

  return false;
}

// ============================================================================
// LOB LANDING HOOKS (2. Onion Ring Toss & 6. Fondue Posts)
// ============================================================================
/** @param {any} g @param {any} L @param {number} x @param {number} z @returns {boolean} */
export function ewLobLand(g, L, x, z) {
  const ew = ewState(g), fx = g.fx;

  // 2. Onion Ring Toss / STASIS Halo
  if (L.exoHoop) {
    const EXO = L.exoHoop, aoeM = EXO.aoeM || 1;
    const r0 = (EXO.hoopR || 6.2) * aoeM * (L.sub ? 0.72 : 1);
    const r1 = (EXO.snapR || 2.4) * aoeM * (L.sub ? 0.78 : 1);
    ew.hoops.push({
      x, z, r0, r1, r: r0, t: 0, T: EXO.shrinkT || 0.85,
      dmg: L.dmg, color: L.color, crit: L.crit, encore: L.encore,
      modId: L.modId, rider: L.rider, gun: L.gun, style: L.style,
    });
    fx.ring(x, z, r0 * 0.92, r0, 0.25, war() ? 0x7ae8ff : 0xf2b238, 2.1, 0.35, false);
    g.audio.playAt('tether', x, z, { pitch: 0.95, vol: 0.42 });
    return true;
  }

  // 6. Fondue Posts / TRIPWIRE Launcher
  if (L.exoPost) {
    const EXO = L.exoPost;
    // Small splash on pot placement
    wfx(L.style, 'impact', g, { x, y: 0.5, z, aoe: L.aoe, dmg: L.dmg * 0.6 });
    g.explode(x, z, L.aoe, L.dmg * 0.6, 0, { color: L.color, profile: 'honey', crit: L.crit });
    const maxP = EXO.maxPosts || 3;
    while (ew.posts.length >= maxP) {
      const old = ew.posts.shift();
      if (old) fx.ring(old.x, old.z, 0.2, 1.4, 0.2, old.color, 1.8, 0.4, false);
    }
    ew.posts.push({
      id: (g._ewPostSeq = (g._ewPostSeq || 0) + 1),
      x, z, t: EXO.life || 6.5, dmg: L.dmg, aoe: L.aoe,
      linkR: (EXO.linkR || 14) * (EXO.rangeM || 1),
      maxTrips: EXO.trips || 3, snapK: EXO.snapK || 1.45,
      color: L.color, crit: L.crit, encore: L.encore, modId: L.modId, rider: L.rider, gun: L.gun,
      trips: 0, hitCd: new Map(), drawT: 0,
    });
    fx.ring(x, z, 0.25, 1.8, 0.24, war() ? 0xff9a3c : 0xffbe30, 2.0, 0.25, false);
    g.audio.playAt('click', x, z, { pitch: 0.9, vol: 0.42 });
    return true;
  }

  return false;
}

// ============================================================================
// 9. COTTON-CANDY SPOOL / SILK WEAVER BEAM HOOK
// ============================================================================
/** @param {any} P @param {any} gun @param {any} d @param {any} m @param {number} ex @param {number} ez @param {any} t0 @param {number} dt @param {boolean} crit */
export function ewSpoolBeam(P, gun, d, m, ex, ez, t0, dt, crit) {
  const g = P.game, fx = g.fx, EXO = d.exo || {}, now = g.time || 0;
  // Fluffy double-ribbon spiral beam visual
  if (gun.beam && gun.beam.mesh) gun.beam.mesh.visible = false;
  const dx = ex - m.x, dz = ez - m.z, dist = Math.hypot(dx, dz) || 1;
  const px = -dz / dist, pz = dx / dist;
  const segN = 6, cA = war() ? 0x8dffea : 0xff8ad8, cB = war() ? 0xffffff : 0x9ae8ff;
  let ax1 = m.x, ay1 = m.y, az1 = m.z, ax2 = m.x, ay2 = m.y, az2 = m.z;
  for (let s = 1; s <= segN; s++) {
    const u = s / segN, env = Math.sin(u * Math.PI) * 0.24, ph = u * 10 - now * 18 + gun.side;
    const w1 = Math.sin(ph) * env, w2 = -w1;
    const bx1 = m.x + dx * u + px * w1, bz1 = m.z + dz * u + pz * w1, by1 = m.y + Math.cos(ph) * env * 0.6;
    const bx2 = m.x + dx * u + px * w2, bz2 = m.z + dz * u + pz * w2, by2 = m.y - Math.cos(ph) * env * 0.6;
    fx.beam(ax1, ay1, az1, bx1, by1, bz1, cA, 0.12 * (d.wideBeam || 1), 0.036, war() ? 2.3 : 1.55);
    fx.beam(ax2, ay2, az2, bx2, by2, bz2, cB, 0.075 * (d.wideBeam || 1), 0.036, war() ? 2.4 : 1.65);
    ax1 = bx1; ay1 = by1; az1 = bz1; ax2 = bx2; ay2 = by2; az2 = bz2;
  }

  if (!t0 || !t0.alive) return;
  const ew = ewState(g);
  if (ew.cocoons.some((c) => c.e === t0)) return; // already cocooned!

  const ang = Math.atan2(P.z - t0.z, P.x - t0.x);
  if (t0._spoolAt && now - t0._spoolAt < 1.35 && t0._spoolPrev !== undefined) {
    const dAng = Math.abs(angDiff(ang, t0._spoolPrev));
    // Reward circling / strafing / dashing around target (plus gentle steady baseline so turrets/corners still wrap slowly)
    t0._spoolAng = (t0._spoolAng || 0) + dAng * (P.dashT > 0 ? 1.45 : 1.1) + dt * 0.22;
  } else {
    t0._spoolAng = dt * 0.22;
  }
  t0._spoolPrev = ang;
  t0._spoolAt = now;

  const need = EXO.needAng || 1.9;
  const prog = clamp((t0._spoolAng || 0) / need, 0, 1);
  if ((gun._spRingT = (gun._spRingT || 0) - dt) <= 0) {
    gun._spRingT = 0.09;
    const r = (t0.radius || 1) + 0.35 * (1 - prog * 0.45);
    fx.ring(t0.x, t0.z, r, r * 0.9, 0.14, prog > 0.6 ? cB : cA, 1.9, 0.6 + prog * 1.3, false);
  }

  if (prog >= 1) {
    t0._spoolAng = 0;
    const S = P.stats;
    const popDmg = (EXO.popDmg || 125) * P.dmgMul() * (gun.fxD || 1) * (crit ? S.critMul : 1);
    const popR = (EXO.popR || 3.8) * (S.aoeMul || 1);
    control(t0, 'stun', 1.45);
    inflict(g, t0, 'sticky', 4.5);
    if (g.proj && g.proj._breach) g.proj._breach(t0, (EXO.cocoonT || 2.2) + 0.8);
    ew.cocoons.push({
      e: t0, t: EXO.cocoonT || 2.2, popDmg, popR, color: cA, c2: cB,
      modId: d.modId, rider: d.rider, crit, drawT: 0,
    });
    fx.ring(t0.x, t0.z, 0.3, 2.4, 0.26, 0xffffff, 2.3, 1.3);
    fx.sparks(t0.x, 1.4, t0.z, 10, cA, 10);
    g.audio.playAt('tether', t0.x, t0.z, { pitch: 1.35, vol: 0.45 });
    say(g, t0.x, 3.2 + (t0.gy || 0), t0.z, 'Sugar Cocoon!', 'SILK COCOON');
  }
}

// ============================================================================
// BATTLE-WIDE FRAME TICK (clacker slams, hoops, tripwires, kettle relays, cocoons)
// ============================================================================
/** @param {any} g @param {number} dt */
export function ewBattleTick(g, dt) {
  const ew = g.proj && g.proj._ew;
  if (!ew) return;
  const fx = g.fx, P = g.player, now = g.time || 0;

  // 1a. Active Clacker first-prong tether visual & countdown
  if (ew.clack) {
    const C = ew.clack;
    C.t -= dt;
    if (!C.a || !C.a.alive || C.t <= 0) {
      ew.clack = null;
    } else {
      control(C.a, 'slow', 0.22);
      if (P && P.alive) {
        const tc = war() ? 0xff6a4a : 0xf6dc96;
        fx.beam(P.x, 1.3, P.z, C.a.x, 1.3, C.a.z, tc, 0.048, 0.04, 1.75);
      }
      if ((C.ringT -= dt) <= 0) {
        C.ringT = 0.24;
        fx.ring(C.a.x, C.a.z, (C.a.radius || 1) + 0.55, (C.a.radius || 1) + 0.25, 0.22, teleColor('own'), 1.9, 1.3);
      }
    }
  }

  // 1b. Two-body Clacker collision slams
  for (let i = ew.slams.length - 1; i >= 0; i--) {
    const S = ew.slams[i];
    S.t += dt;
    const k = clamp(S.t / S.T, 0, 1), ease = k * k;
    const tc = war() ? 0xff6a4a : 0xf6dc96;
    if (S.a && S.a.alive && !S.a.static) {
      const skA = S.a.isBoss ? 0.35 : Math.max(0.45, shoveK(S.a));
      S.a.x = lerp(S.ax0, S.mx, ease * skA);
      S.a.z = lerp(S.az0, S.mz, ease * skA);
    }
    if (S.b && S.b.alive && !S.b.static) {
      const skB = S.b.isBoss ? 0.35 : Math.max(0.45, shoveK(S.b));
      S.b.x = lerp(S.bx0, S.mx, ease * skB);
      S.b.z = lerp(S.bz0, S.mz, ease * skB);
    }
    const ax = S.a && S.a.alive ? S.a.x : S.mx, az = S.a && S.a.alive ? S.a.z : S.mz;
    const bx = S.b ? (S.b.alive ? S.b.x : S.mx) : S.bx0, bz = S.b ? (S.b.alive ? S.b.z : S.mz) : S.bz0;
    fx.beam(ax, 1.3, az, bx, 1.3, bz, tc, 0.095, 0.05, 2.3);
    fx.beam(ax, 1.3, az, bx, 1.3, bz, 0xffffff, 0.04, 0.04, 2.5);
    if (k >= 1) {
      ew.slams.splice(i, 1);
      const EXO = S.exo || {};
      const massBonus = S.b ? clamp(1 + ((S.a.radius || 1) + (S.b.radius || 1) - 1.8) * 0.22, 1, 1.45) : 1;
      const slamDmg = S.dmg * (EXO.slamK || 1.85) * massBonus;
      const r = S.aoe * 1.35;
      for (const t of [S.a, S.b]) {
        if (!t || !t.alive) continue;
        t.apT = Math.max(t.apT || 0, now + 0.35);
        if (g.proj && g.proj._breach) g.proj._breach(t, 2.5);
        control(t, 'stun', EXO.stun || 0.55);
      }
      if (g.proj && S.rider) g.proj._aoeStatus({ team: 0, x: S.mx, z: S.mz, aoe: r, dmg: slamDmg, crit: S.crit, modId: S.modId, ...S.rider });
      const pre = S.modId === 'm_glaze' ? g.enemyTargets.filter((e) => e.alive && Math.hypot(e.x - S.mx, e.z - S.mz) <= r + (e.radius || 1)) : null;
      g.explode(S.mx, S.mz, r, slamDmg, 0, { y: 1.3, color: S.color, profile: 'sauce', big: true, heavy: true, wc: 'heavy', crit: S.crit });
      if (pre) for (const e of pre) if (!e.alive) seasonOnKill(g, S.modId, e);
      if (S.encore) fireEncoreBurst(g, S.mx, 1.3, S.mz, slamDmg * 0.4, S.crit);
      if (fx.hitFrame) fx.hitFrame(S.mx, 1.35, S.mz, 1.3, 0xffffff, 'starburst', 0.1);
      fx.ring(S.mx, S.mz, 0.3, r * 1.3, 0.3, 0xffffff, 2.3, 0.4, false);
      fx.shake(0.26);
      if (g.hitstop) g.hitstop(0.035);
      say(g, S.mx, 2.8, S.mz, S.b ? 'Mangia! Clack!' : 'Wall Slam!', S.b ? 'TWO-BODY SLAM' : 'ANVIL SLAM');
    }
  }

  // 2. Shrinking Onion Ring / STASIS Halo hoops
  for (let i = ew.hoops.length - 1; i >= 0; i--) {
    const H = ew.hoops[i];
    H.t += dt;
    const k = clamp(H.t / H.T, 0, 1);
    H.r = lerp(H.r0, H.r1 * 0.45, k * k);
    const col = war() ? 0x7ae8ff : 0xf2b238;
    // Draw 12-segment glowing 3D crispy ring on the arena floor
    const segs = 12, aOff = now * 3.5;
    for (let s = 0; s < segs; s++) {
      const a0 = aOff + (s / segs) * Math.PI * 2, a1 = aOff + ((s + 1) / segs) * Math.PI * 2;
      fx.beam(H.x + Math.cos(a0) * H.r, 0.48, H.z + Math.sin(a0) * H.r, H.x + Math.cos(a1) * H.r, 0.48, H.z + Math.sin(a1) * H.r, s % 2 ? col : 0xffe89a, 0.16, 0.045, war() ? 2.3 : 1.65);
    }
    // Corral every enemy inside the hoop inward as the rim constricts!
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable || e.static) continue;
      const dx = H.x - e.x, dz = H.z - e.z, d = Math.hypot(dx, dz) || 0.01;
      if (d <= H.r + (e.radius || 0.9) + 0.55) {
        control(e, 'slow', 0.25);
        inflict(g, e, 'marked', 3.5);
        if (d > H.r * 0.65) {
          const sk = e.isBoss ? 0.28 : Math.max(0.45, shoveK(e));
          const pull = Math.min(d - H.r * 0.55, 16 * dt) * sk;
          e.x += (dx / d) * pull;
          e.z += (dz / d) * pull;
          if (g.world && g.world.collide && !(e.def && e.def.fly)) g.world.collide(e);
        }
      }
    }
    if (k >= 1) {
      ew.hoops.splice(i, 1);
      const snapDmg = H.dmg * 1.25;
      wfx(H.style, 'impact', g, { x: H.x, y: 0.6, z: H.z, aoe: H.r1, dmg: snapDmg });
      for (const e of g.enemyTargets) {
        if (e.alive && !e.untargetable && Math.hypot(e.x - H.x, e.z - H.z) <= H.r1 + (e.radius || 1)) {
          control(e, 'stun', 0.38);
          if (H.rider && H.rider.status) for (const sk in H.rider.status) inflict(g, e, sk, H.rider.status[sk]);
        }
      }
      const pre = H.modId === 'm_glaze' ? g.enemyTargets.filter((e) => e.alive && Math.hypot(e.x - H.x, e.z - H.z) <= H.r1 + (e.radius || 1)) : null;
      g.explode(H.x, H.z, H.r1, snapDmg, 0, { y: 0.55, color: col, profile: 'flour', big: true, heavy: true, crit: H.crit });
      if (pre) for (const e of pre) if (!e.alive) seasonOnKill(g, H.modId, e);
      if (H.encore) fireEncoreBurst(g, H.x, 0.7, H.z, snapDmg * 0.42, H.crit);
      fx.ring(H.x, H.z, H.r1 * 1.3, 0.25, 0.24, 0xffffff, 2.3, 0.35, false);
      fx.shake(0.22);
      g.audio.playAt('cannon', H.x, H.z, { pitch: 1.2, vol: 0.45 });
    }
  }

  // 6. Fondue Posts / TRIPWIRE Launcher clothesline network
  for (let i = ew.posts.length - 1; i >= 0; i--) {
    const A = ew.posts[i];
    A.t -= dt;
    if (A.t <= 0) {
      ew.posts.splice(i, 1);
      fx.ring(A.x, A.z, 0.2, 1.6, 0.2, A.color, 1.8, 0.35, false);
      continue;
    }
    const pCol = war() ? 0xff9a3c : 0xffbe30;
    fx.beam(A.x, 0.08, A.z, A.x, 1.25, A.z, pCol, 0.18, 0.045, 1.9);
    fx.ball(A.x, 1.32, A.z, 0.22, 0.045, 0xffffff, pCol, 2.0);
  }
  // Check all linked post pairs (A, B) within linkR
  for (let i = 0; i < ew.posts.length; i++) {
    for (let j = i + 1; j < ew.posts.length; j++) {
      const A = ew.posts[i], B = ew.posts[j];
      const dist = Math.hypot(B.x - A.x, B.z - A.z);
      if (dist > Math.max(A.linkR, B.linkR) || dist < 0.4) continue;
      const wCol = war() ? 0xff9a3c : 0xffcf48;
      fx.beam(A.x, 1.05, A.z, B.x, 1.05, B.z, wCol, 0.085, 0.045, 2.1);
      fx.beam(A.x, 0.55, A.z, B.x, 0.55, B.z, 0xffffff, 0.04, 0.045, 2.2);

      const sdx = B.x - A.x, sdz = B.z - A.z, nx = -sdz / dist, nz = sdx / dist;
      let snapped = false;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const cdAt = A.hitCd.get(e) || -9;
        if (now < cdAt) continue;
        const u = segU(e.x, e.z, A.x, A.z, B.x, B.z);
        const cx = A.x + sdx * u, cz = A.z + sdz * u;
        if (Math.hypot(e.x - cx, e.z - cz) <= 0.55 + (e.radius || 0.85)) {
          A.hitCd.set(e, now + 0.6);
          B.hitCd.set(e, now + 0.6);
          A.trips++;
          const side = ((e.x - cx) * nx + (e.z - cz) * nz) >= 0 ? 1 : -1;
          dealExoticHit(g, A, e, A.dmg * 0.95, A.crit, 'plasma', nx * side, nz * side, true, 1.5);
          control(e, 'stun', 0.48);
          inflict(g, e, 'sticky', 3.5);
          if (e.knock) e.knock(nx * side * 9, nz * side * 9);
          fx.sparks(cx, 1.0, cz, 7, wCol, 10);
          g.audio.playAt('tether', cx, cz, { pitch: 1.3 + A.trips * 0.15, vol: 0.42 });
          if (A.trips >= A.maxTrips) { snapped = true; break; }
        }
      }
      if (snapped) {
        // Snap whip-slash along the entire wire!
        const snapD = A.dmg * A.snapK;
        fx.beam(A.x, 1.05, A.z, B.x, 1.05, B.z, 0xffffff, 0.34, 0.25, 2.8);
        if (fx.slashArc) fx.slashArc((A.x + B.x) * 0.5, 1.05, (A.z + B.z) * 0.5, Math.atan2(sdx, sdz), dist * 0.55, { c0: 0xffffff, color: wCol, T: 0.22 });
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          const u = segU(e.x, e.z, A.x, A.z, B.x, B.z);
          if (Math.hypot(e.x - (A.x + sdx * u), e.z - (A.z + sdz * u)) <= 1.65 + (e.radius || 0.9)) {
            dealExoticHit(g, A, e, snapD, A.crit, 'blade', 0, 0, true, 2.0);
          }
        }
        say(g, (A.x + B.x) * 0.5, 2.2, (A.z + B.z) * 0.5, 'Cheese Snap!', 'WIRE SNAP');
        A.t = -1;
        ew.posts.splice(i, 1);
        i--;
        break;
      }
    }
  }

  // 7. Whistling Kettles / CONDUIT Darts enemy-to-enemy relay net
  for (let i = ew.tags.length - 1; i >= 0; i--) {
    const T = ew.tags[i];
    T.t -= dt;
    if (!T.e || !T.e.alive || T.t <= 0) {
      if (T.e && !T.e.alive) {
        g.explode(T.e.x, T.e.z, 2.2, T.dmg * 0.55, 0, { y: 1.4, color: T.color, profile: 'cryo', silent: true });
        seasonOnKill(g, T.modId, T.e);
      }
      ew.tags.splice(i, 1);
      continue;
    }
    const ky = (T.e.gy || 0) + (T.e.radius || 1) * 1.35 + 1.05;
    fx.ball(T.e.x, ky, T.e.z, 0.2, 0.045, 0xffffff, war() ? 0x6fe8ff : 0xd88848, 2.0);
    if ((T.puffT -= dt) <= 0) {
      T.puffT = 0.22;
      if (fx.spr) fx.spr(war() ? 'zap' : 'note', T.e.x + rand(-0.2, 0.2), ky + 0.2, T.e.z + rand(-0.2, 0.2), rand(-0.5, 0.5), rand(1.2, 2.2), rand(-0.5, 0.5), 0.35, 0.18, 0.05, 0xffffff, war() ? 0x6fe8ff : 0xffe09a, 0, 1, { keep: 1, k: 1.8 });
    }
  }
  const doRelayTick = ((ew._ktTick = (ew._ktTick || 0) + dt) >= 0.2);
  if (doRelayTick) ew._ktTick -= 0.2;
  for (let i = 0; i < ew.tags.length; i++) {
    for (let j = i + 1; j < ew.tags.length; j++) {
      const A = ew.tags[i], B = ew.tags[j];
      const d = Math.hypot(B.e.x - A.e.x, B.e.z - A.e.z);
      if (d > Math.max(A.linkR, B.linkR)) continue;
      const bCol = war() ? 0x6fe8ff : 0xdff6ff;
      fx.beam(A.e.x, 1.35, A.e.z, B.e.x, 1.35, B.e.z, bCol, 0.11, 0.045, 2.4);
      fx.beam(A.e.x, 1.35, A.e.z, B.e.x, 1.35, B.e.z, 0xffffff, 0.045, 0.04, 2.6);
      if (doRelayTick) {
        const tickDmg = Math.max(A.dmg, B.dmg) * 0.2;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          const u = segU(e.x, e.z, A.e.x, A.e.z, B.e.x, B.e.z);
          const cx = A.e.x + (B.e.x - A.e.x) * u, cz = A.e.z + (B.e.z - A.e.z) * u;
          if (e === A.e || e === B.e || Math.hypot(e.x - cx, e.z - cz) <= 0.7 + (e.radius || 0.85)) {
            dealExoticHit(g, A, e, tickDmg, A.crit, 'laser', 0, 0, true);
            inflict(g, e, 'shock', 2.0);
          }
        }
      }
    }
  }

  // 9. Cotton-Candy Spool / SILK Weaver active cocoons
  for (let i = ew.cocoons.length - 1; i >= 0; i--) {
    const C = ew.cocoons[i];
    C.t -= dt;
    const dead = !C.e || !C.e.alive;
    if (!dead && C.t > 0) {
      control(C.e, 'slow', 0.92);
      if (!C.e.isBoss) control(C.e, 'stun', 0.15);
      const r = (C.e.radius || 1) + 0.22;
      if ((C.drawT -= dt) <= 0) {
        C.drawT = 0.08;
        fx.ring(C.e.x, C.e.z, r, r * 0.92, 0.12, C.color, 2.0, 0.7, false);
        fx.ring(C.e.x, C.e.z, r * 0.95, r * 0.88, 0.12, C.c2, 2.0, 1.45, false);
      }
      continue;
    }
    ew.cocoons.splice(i, 1);
    const px = C.e ? C.e.x : 0, pz = C.e ? C.e.z : 0;
    for (const o of g.enemyTargets) {
      if (!o.alive || o.untargetable) continue;
      if (Math.hypot(o.x - px, o.z - pz) <= C.popR + (o.radius || 0.9)) {
        inflict(g, o, 'sticky', 4.5);
        if (C.rider && C.rider.status) for (const sk in C.rider.status) inflict(g, o, sk, C.rider.status[sk]);
      }
    }
    const pre = C.modId === 'm_glaze' ? g.enemyTargets.filter((o) => o.alive && Math.hypot(o.x - px, o.z - pz) <= C.popR + (o.radius || 1)) : null;
    g.explode(px, pz, C.popR, C.popDmg, 0, { y: 1.3, color: C.color, profile: 'festive', big: true, crit: C.crit });
    if (pre) for (const o of pre) if (!o.alive) seasonOnKill(g, C.modId, o);
    if (dead) seasonOnKill(g, C.modId, C.e);
    fx.ring(px, pz, 0.3, C.popR * 1.2, 0.28, 0xffffff, 2.2, 0.4, false);
  }
}
