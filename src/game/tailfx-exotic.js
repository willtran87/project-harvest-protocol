// @ts-check
// Combat behaviours for the 20 expansion tails (mech/tailmantle-data.js).
// Pure zero-allocation runtime helpers invoked from game/tailfx.js, game/player.js, and game/battle.js.
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { control, shoveK } from './control.js';
import { inflict, has as hasStatus } from './status.js';
import { crackGuard } from './armour.js';
import { fcue } from './framefx.js';

const STATUS_LIST = ['burn', 'chill', 'shock', 'sticky', 'marked'];

const behind = (p, e) => {
  const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
  return (dx * Math.sin(p.aim) + dz * Math.cos(p.aim)) / d < -0.15;
};
const col = () => (Theme.idx ? 0xff9a4a : 0xffe9a0);

/** Point-to-segment distance squared in XZ. */
function segDist2(px, pz, x0, z0, x1, z1) {
  const vx = x1 - x0, vz = z1 - z0, l2 = vx * vx + vz * vz;
  if (l2 < 1e-5) return (px - x0) ** 2 + (pz - z0) ** 2;
  const u = clamp(((px - x0) * vx + (pz - z0) * vz) / l2, 0, 1);
  const qx = x0 + vx * u, qz = z0 + vz * u;
  return (px - qx) ** 2 + (pz - qz) ** 2;
}

/** Initialize state for expansion tail verbs on `p`. */
export function tmExoticInit(p, T) {
  const tm = p.tm, v = T.tv || {};
  tm.holdT = 0; tm.redT = 0; tm.wheelK = 0; tm.wasFast = false;
  tm.dx0 = p.x; tm.dz0 = p.z; tm.wire = null; tm.lobLand = null;
  tm.hopWinT = 0; tm.wasWard = false; tm.fleece = 0; tm.plK = 0;
  tm.killAcc = 0; tm.bossAcc = 0; tm.orbAlt = false;
  tm.forageT = 0; tm.skidBoostT = 0;
  tm.beatT = 0; tm.lastHand = 0; tm.tempoReady = false;
  tm.singleN = 0; tm.meleeN = 0;
  if (T.tl === 'pearlward') {
    p.tmWardAdd = v.ward || 26;
    p.wardDelayCut = v.delayCut || 0.8;
    tm.wasWard = true;
  }
}

/** Per-frame update for the 20 expansion tail verbs. */
export function tmExoticUpdate(p, dt, g, ctl, T, mt) {
  const tm = p.tm, v = T.tv || {}, fx = g.fx, now = g.time || 0;
  const dashing = p.dashT > 0, air = !!p.leap || (p.y || 0) > 0.4;
  const venting = (p.ventT || 0) > 0, ventEdge = venting && !tm.wasVent;
  const sp = Math.hypot(p.vx || 0, p.vz || 0), fast = sp > (p.stats.speed || 9) * 0.62;

  /* reset per-frame dynamic multipliers unless sustained below */
  p.tmSpeed = 1;
  p.tmRof = 1;
  p.tmDmg = 1;
  p.tmSpread = 1;
  p.tmHeat = 1;

  if (tm.hopWinT > 0) tm.hopWinT -= dt;
  if (tm.forageT > 0) { tm.forageT -= dt; p.tmDmg = v.dmgMul || 1.18; }
  if (tm.skidBoostT > 0) { tm.skidBoostT -= dt; p.tmSpeed = v.spd || 1.28; }

  /* delayed mortar sticky splash for tl_mantis */
  if (tm.lobLand) {
    tm.lobLand.t -= dt;
    if (tm.lobLand.t <= 0) {
      const L = tm.lobLand; tm.lobLand = null;
      if (!L.usedLob) g.explode(L.x, L.z, L.r, L.dmg, 0, { color: 0xff9a5a });
      for (const e of g.enemyTargets) {
        if (e.alive && !e.untargetable && Math.hypot(e.x - L.x, e.z - L.z) <= L.r + (e.radius || 1)) {
          inflict(g, e, 'sticky', L.sticky);
        }
      }
      fx.ring(L.x, L.z, 0.3, L.r, 0.25, Theme.idx ? 0x8dff6a : 0xffb060, 2);
    }
  }

  /* active tripwire check for tl_python */
  if (tm.wire) {
    const W = tm.wire;
    W.t -= dt;
    if ((W.visT = (W.visT || 0) - dt) <= 0) {
      W.visT = 0.22;
      fx.beam(W.x0, 0.65, W.z0, W.x1, 0.65, W.z1, Theme.idx ? 0xffb42a : 0xe6ac62, 0.06, 0.22, 1.5);
    }
    let hit = null;
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable || (e.def && e.def.fly)) continue;
      const rr = (e.radius || 0.9) + 0.65;
      if (segDist2(e.x, e.z, W.x0, W.z0, W.x1, W.z1) <= rr * rr) { hit = e; break; }
    }
    if (hit) {
      tm.wire = null;
      g.damage(hit, W.dmg, { x: hit.x, z: hit.z, y: 1.1, kind: 'tail' });
      if (!hit.static) control(hit, 'stun', W.stun);
      inflict(g, hit, 'sticky', W.sticky);
      fcue(p, 'tripwire', hit.x, hit.z);
      fx.ring(hit.x, hit.z, 0.3, 2.4, 0.28, 0xffd84a, 2.2);
      g.audio.play('land', { vol: 0.45, pitch: 1.45 });
    } else if (W.t <= 0) tm.wire = null;
  }

  switch (T.tl) {
    case 'emberwake':
      if (dashing && !tm.wasDash && tm.cd <= 0) {
        tm.cd = v.cd;
        if (mt) mt.actT = 1;
        g.zones.add({ x: p.x, z: p.z, r: v.r, t: v.dur, type: 'burn', dmg: v.dmg * p.dmgMul() });
        for (const e of g.enemyTargets) {
          if (e.alive && !e.untargetable && Math.hypot(e.x - p.x, e.z - p.z) <= v.r + (e.radius || 1) + 0.8) {
            inflict(g, e, 'burn', v.dmg);
          }
        }
        fcue(p, 'emberwake');
        fx.ring(p.x, p.z, 0.35, v.r, 0.26, 0xff6a2a, 2);
        g.audio.play('vent', { vol: 0.38, pitch: 1.3 });
      }
      break;

    case 'redline': {
      const hot = !p.overheated && p.heatCap > 0 && p.heat / p.heatCap >= v.thr;
      if (hot) {
        p.tmSpeed = v.spd;
        if ((tm.redT -= dt) <= 0) {
          tm.redT = 0.28;
          const rx = p.x - Math.sin(p.heading) * 1.5, rz = p.z - Math.cos(p.heading) * 1.5;
          fx.glow.spawn(rx + rand(-0.4, 0.4), 1.1 + (p.gy || 0), rz + rand(-0.4, 0.4), 0, rand(1, 2.6), 0, 0.32, 0.18, 0.04, 0xffe08a, 0xff5a1a, 0, 0, 0, 2);
          let hitAny = false;
          for (const e of g.enemyTargets) {
            if (!e.alive || e.untargetable) continue;
            if (Math.hypot(e.x - p.x, e.z - p.z) <= v.r + (e.radius || 1) && behind(p, e)) {
              g.damage(e, v.dps * 0.28 * p.dmgMul(), { x: e.x, z: e.z, y: 1.2, kind: 'flame' });
              inflict(g, e, 'burn', v.dps * 0.5);
              hitAny = true;
            }
          }
          if (hitAny && tm.cd <= 0) { tm.cd = 1.4; if (mt) mt.actT = 0.7; fcue(p, 'redline', rx, rz); }
        }
      }
      break;
    }

    case 'coolpool':
      tm.holdT = !p.moving && !dashing ? tm.holdT + dt : 0;
      if ((ventEdge || tm.holdT >= v.hold) && tm.cd <= 0 && ctl) {
        tm.cd = v.cd; tm.holdT = 0;
        if (mt) mt.actT = 1;
        g.zones.add({ x: p.x, z: p.z, r: v.r, t: v.dur, type: 'cool' });
        for (const e of g.enemyTargets) {
          if (e.alive && !e.untargetable && Math.hypot(e.x - p.x, e.z - p.z) <= v.r + (e.radius || 1)) {
            inflict(g, e, 'chill', v.chill);
          }
        }
        fcue(p, 'coolpool');
        fx.ring(p.x, p.z, 0.4, v.r, 0.3, 0x9ae8ff, 2);
        g.audio.play('vent', { vol: 0.42, pitch: 1.45 });
      }
      break;

    case 'catalyst': {
      let src = null, srcKind = '', sd = v.r;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d > v.r + 2) continue;
        for (const k of STATUS_LIST) {
          if (hasStatus(e, k, now)) {
            if (mt) mt.near = 1;
            if (d < sd) { sd = d; src = e; srcKind = k; }
            break;
          }
        }
      }
      if (src && tm.cd <= 0 && ctl) {
        let spread = 0;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable || e === src) continue;
          if (Math.hypot(e.x - src.x, e.z - src.z) <= v.r) {
            inflict(g, e, srcKind, srcKind === 'chill' ? 0.35 : srcKind === 'burn' ? 16 : 3.5);
            fx.beam(src.x, 1.4, src.z, e.x, 1.4, e.z, 0x8fd05a, 0.08, 0.22, 2);
            if (++spread >= v.max) break;
          }
        }
        if (spread > 0) {
          tm.cd = v.cd;
          g.damage(src, v.dmg * p.dmgMul(), { x: src.x, z: src.z, y: 1.4, kind: 'tail' });
          if (mt) mt.actT = 1;
          fcue(p, 'catalyst', src.x, src.z);
          g.audio.play('shield', { vol: 0.36, pitch: 1.5 });
        }
      }
      break;
    }

    case 'catapult':
      if (ctl && tm.cd <= 0 && (p.afterShot || 0) > 0) {
        let best = null, bd = v.maxR;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d < v.minR || d > bd) continue;
          if (Math.cos(angDiff(p.aim, Math.atan2(e.x - p.x, e.z - p.z))) > 0.2) { bd = d; best = e; }
        }
        if (best) {
          tm.cd = v.cd;
          if (mt) mt.actT = 1;
          const dmg = v.dmg * p.dmgMul(), hasLob = !!(g.proj && g.proj.lob);
          if (hasLob) {
            g.proj.lob({ team: 0, x0: p.x, y0: 2.3 + (p.gy || 0), z0: p.z, x1: best.x, z1: best.z, T: 0.6, dmg, aoe: v.aoe, height: 5.2 });
          }
          tm.lobLand = { x: best.x, z: best.z, t: hasLob ? 0.6 : 0.01, r: v.aoe, dmg, sticky: v.sticky, usedLob: hasLob };
          fcue(p, 'catapult', p.x, p.z);
          g.audio.play('mortar', { vol: 0.42, pitch: 1.25 });
        }
      }
      break;

    case 'vortex':
      if (tm.cd <= 0 && ctl) {
        let n = 0, cx = 0, cz = 0;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= v.near + (e.radius || 1)) { n++; cx += e.x; cz += e.z; }
        }
        if (n >= 2) {
          cx /= n; cz /= n; tm.cd = v.cd;
          if (mt) mt.actT = 1;
          g.zones.add({ x: cx, z: cz, r: v.r, t: v.dur, type: 'pull', dmg: 12 });
          for (const e of g.enemyTargets) {
            if (e.alive && !e.untargetable && Math.hypot(e.x - cx, e.z - cz) <= v.r + (e.radius || 1)) {
              g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.3, kind: 'tail' });
            }
          }
          fcue(p, 'vortex', cx, cz);
          fx.ring(cx, cz, v.r, 0.5, 0.35, 0xc48aff, 2.2);
          g.audio.play('glitch', { vol: 0.42 });
        }
      }
      break;

    case 'skid':
      p.slowT = 0; p.snareT = 0;
      if (g.zones && g.zones.list) {
        for (const z of g.zones.list) {
          if (Math.hypot(p.x - z.x, p.z - z.z) <= (z.r || 2) + 0.6) {
            if (tm.skidBoostT <= 0.2 && tm.cd <= 0) {
              tm.cd = v.cd;
              if (mt) mt.actT = 0.8;
              fcue(p, 'skid');
              g.audio.play('skate', { vol: 0.35, pitch: 1.3 });
            }
            tm.skidBoostT = v.dur;
            p.tmSpeed = v.spd;
            break;
          }
        }
      }
      break;

    case 'furrow': {
      tm.wheelK = clamp(tm.wheelK + (fast || dashing ? dt / v.chargeT : -dt * 0.65), 0, 1);
      if (mt) mt.chargeK = tm.wheelK;
      const launch = tm.wheelK >= 0.72 && tm.cd <= 0 && ((dashing && !tm.wasDash) || (tm.wasFast && !fast && ctl));
      if (launch) {
        tm.cd = v.cd; tm.wheelK = 0;
        if (mt) mt.actT = 1;
        g.proj.spawn({
          team: 0, kind: 'bullet', pierceLeft: 6, ap: true,
          x: p.x + Math.sin(p.aim) * 1.1, y: 1.05 + (p.gy || 0), z: p.z + Math.cos(p.aim) * 1.1,
          ang: p.aim, speed: 28, life: v.range / 28, dmg: v.dmg * p.dmgMul(),
          wid: 0.62, len: 0.75, r: 0.62, color: col(),
        });
        fcue(p, 'furrow');
        fx.ring(p.x, p.z, 0.4, 2.2, 0.22, col(), 2);
        g.audio.play('dash', { vol: 0.45, pitch: 1.35 });
      }
      break;
    }

    case 'tripwire':
      if (dashing && !tm.wasDash) { tm.dx0 = p.x; tm.dz0 = p.z; }
      else if (tm.wasDash && !dashing && tm.cd <= 0 && Math.hypot(p.x - tm.dx0, p.z - tm.dz0) >= 1.6) {
        tm.cd = v.cd;
        if (mt) mt.actT = 1;
        tm.wire = { x0: tm.dx0, z0: tm.dz0, x1: p.x, z1: p.z, t: v.dur, visT: 0, dmg: v.dmg * p.dmgMul(), stun: v.stun, sticky: v.sticky };
        fcue(p, 'tripwire');
        g.audio.play('equip', { vol: 0.38, pitch: 1.4 });
      }
      break;

    case 'doublehop':
      if (tm.wasAir && !air) tm.hopWinT = v.win;
      if (dashing && !tm.wasDash && tm.hopWinT > 0 && tm.cd <= 0) {
        tm.cd = v.cd; tm.hopWinT = 0;
        if (mt) mt.actT = 1;
        p.energy = Math.min(p.maxEnergy, p.energy + (p.stats.dash?.cost || 26) * 0.5 * v.refund);
        if (p.dashCd > 0) p.dashCd *= v.cdCut;
        fcue(p, 'doublehop');
        fx.ring(p.x, p.z, 0.3, 2.2, 0.22, 0xffffff, 2);
        g.audio.play('hop', { vol: 0.45, pitch: 1.35 });
      }
      break;

    case 'pearlward': {
      const hasWard = (p.ward || 0) > 0;
      if (mt) mt.wardUp = hasWard;
      if (tm.wasWard && !hasWard && tm.cd <= 0) {
        tm.cd = v.cd;
        if (mt) mt.actT = 1;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d <= v.r + (e.radius || 1)) {
            g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.3, kind: 'tail' });
            inflict(g, e, 'chill', v.chill);
            if (e.knock) e.knock(((e.x - p.x) / (d || 1)) * 8 * shoveK(e), ((e.z - p.z) / (d || 1)) * 8 * shoveK(e));
          }
        }
        fcue(p, 'pearlward');
        fx.ring(p.x, p.z, 0.5, v.r, 0.32, 0xdff6ff, 2.4);
        g.audio.play('shield', { vol: 0.55, pitch: 1.5 });
      }
      tm.wasWard = hasWard;
      break;
    }

    case 'outrigger': {
      const planted = !p.moving && !dashing && (p.stillT || 0) >= v.delay;
      tm.plK = clamp((tm.plK || 0) + (planted ? dt * 6 : -dt * 8), 0, 1);
      if (mt) mt.plantedK = tm.plK;
      if (planted) {
        p.tmSpread = v.spread;
        p.tmHeat = v.heat;
        if (!tm.wasPlanted) { fcue(p, 'outrigger'); g.audio.play('land', { vol: 0.3, pitch: 1.4 }); }
      }
      tm.wasPlanted = planted;
      break;
    }

    case 'backplate':
      if (mt) {
        let best = null, bd = 18;
        for (const e of g.enemyTargets) {
          if (e.alive && !e.untargetable && behind(p, e)) {
            const d = Math.hypot(e.x - p.x, e.z - p.z);
            if (d < bd) { bd = d; best = e; }
          }
        }
        mt.aimYaw = best ? angDiff(p.heading + Math.PI, Math.atan2(best.x - p.x, best.z - p.z)) : 0;
      }
      break;

    case 'fleece':
      if (p.moving || dashing) tm.fleece = Math.min(v.max, (tm.fleece || 0) + v.rate * dt);
      if (mt) mt.chargeK = clamp((tm.fleece || 0) / v.max, 0, 1);
      break;

    case 'symbiont': {
      let ally = null, ad = v.r;
      const allies = (g.allies && g.allies.list) || [];
      for (const a of allies) {
        if (!a.alive) continue;
        const d = Math.hypot(a.x - p.x, a.z - p.z);
        if (d < ad) { ad = d; ally = a; }
      }
      const sentries = (g.zones && g.zones.sentries) || [];
      for (const s of sentries) {
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < ad) { ad = d; ally = s; }
      }
      if (mt) {
        mt.aimActive = !!ally;
        if (ally) mt.aimYaw = angDiff(p.heading + Math.PI, Math.atan2(ally.x - p.x, ally.z - p.z));
      }
      if (ally) {
        p.tmRof = v.rof;
        if (dashing && !tm.wasDash && tm.cd <= 0) {
          tm.cd = v.cd;
          if (mt) mt.actT = 1;
          for (const e of g.enemyTargets) {
            if (e.alive && !e.untargetable && Math.hypot(e.x - ally.x, e.z - ally.z) <= v.blastR + (e.radius || 1)) {
              g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.3, kind: 'arc' });
            }
          }
          fcue(p, 'symbiont', ally.x, ally.z);
          fx.beam(p.x, 1.5, p.z, ally.x, 1.5, ally.z, 0x8dff6a, 0.1, 0.25, 2);
          fx.ring(ally.x, ally.z, 0.4, v.blastR, 0.28, 0x8dff6a, 2.2);
          g.audio.play('shield', { vol: 0.4, pitch: 1.45 });
        }
      }
      break;
    }

    case 'tempo': {
      tm.beatT = (tm.beatT || 0) + dt;
      if (mt) mt.beatT = tm.beatT;
      if (dashing && !tm.wasDash) tmTryTempo(p, T, mt);
      break;
    }
  }
  tm.wasFast = fast;
}

function tmTryTempo(p, T, mt) {
  const tm = p.tm, v = T.tv || {}, g = p.game;
  if (tm.cd > 0) return;
  const rem = tm.beatT % v.period;
  const distToBeat = Math.min(rem, v.period - rem);
  if (distToBeat <= v.win * 0.5) {
    tm.cd = v.cd;
    tm.tempoReady = true;
    p.heat = Math.max(0, p.heat - v.cool);
    if (mt) mt.actT = 1;
    fcue(p, 'tempo');
    g.fx.ring(p.x, p.z, 0.3, 1.9, 0.2, 0xff9ad0, 2);
    g.audio.play('equip', { vol: 0.36, pitch: 1.6 });
  }
}

/** Called when a weapon mount fires a shot: returns damage multiplier from tail tempo/cadence. */
export function tmShot(p, mount) {
  const tm = p.tm, T = tm && tm.t; if (!T || !p.alive) return 1;
  const g = p.game, v = T.tv || {}, mt = p.mech && p.mech.tail;
  let mul = 1;

  if (T.tl === 'tempo') {
    if (tm.tempoReady) { tm.tempoReady = false; mul *= v.mul || 1.35; }
    if (mount && tm.lastHand && mount.side !== tm.lastHand) tmTryTempo(p, T, mt);
    if (mount) tm.lastHand = mount.side;
  } else if (T.tl === 'cadence' && mount && mount.def) {
    const d = mount.def;
    if (d.wk !== 'blade' && d.wk !== 'flame' && d.wk !== 'laser' && (d.pellets || 1) <= 1 && d.rate <= 5.5) {
      tm.singleN = (tm.singleN || 0) + 1;
      if (tm.singleN % 4 === 0 && tm.cd <= 0) tmFireCadence(p, v, mt, g);
    }
  }
  return mul;
}

function tmFireCadence(p, v, mt, g) {
  let best = null, bd = v.r;
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d < bd) { bd = d; best = e; }
  }
  if (!best) return;
  p.tm.cd = v.cd;
  if (mt) mt.actT = 1;
  g.damage(best, v.dmg * p.dmgMul(), { x: best.x, z: best.z, y: 1.4, kind: 'tail' });
  inflict(g, best, 'shock', v.shock);
  fcue(p, 'cadence', best.x, best.z);
  g.fx.beam(p.x, 1.4, p.z, best.x, 1.4, best.z, 0xffe08a, 0.11, 0.22, 2.2);
  g.audio.play('dash', { vol: 0.36, pitch: 1.65 });
}

/** Called when the player lands a melee hit, weapon hit, ram impact, or boss damage. */
export function tmHit(p, target, melee, isRam = false, dealtDmg = 0) {
  const tm = p.tm, T = tm && tm.t; if (!T || !target || !p.alive) return;
  const g = p.game, v = T.tv || {}, mt = p.mech && p.mech.tail;

  if (T.tl === 'bunker' && (melee || isRam) && tm.cd <= 0) {
    tm.cd = v.cd;
    if (mt) mt.actT = 1;
    if (target.gd && target.game) crackGuard(target, v.dmg * 1.6, { x: target.x, z: target.z, kind: 'rail' });
    target.shredT = Math.max(target.shredT || 0, 2.5);
    g.damage(target, v.dmg * p.dmgMul(), { x: target.x, z: target.z, y: 1.4, kind: 'rail', ap: true });
    if (target.knock) {
      const dx = target.x - p.x, dz = target.z - p.z, d = Math.hypot(dx, dz) || 1;
      target.knock((dx / d) * 11 * shoveK(target), (dz / d) * 11 * shoveK(target));
    }
    fcue(p, 'bunker', target.x, target.z);
    g.fx.ring(target.x, target.z, 0.3, 2.4, 0.25, 0xffd84a, 2.4);
    g.fx.shake(0.16);
    g.audio.play('land', { vol: 0.55, pitch: 0.85 });
  } else if (T.tl === 'cadence' && melee) {
    tm.meleeN = (tm.meleeN || 0) + 1;
    if (tm.meleeN % 3 === 0 && tm.cd <= 0) tmFireCadence(p, v, mt, g);
  } else if (T.tl === 'provision' && (target.isBoss || (target.def && target.def.boss)) && dealtDmg > 0 && tm.cd <= 0) {
    tm.bossAcc = (tm.bossAcc || 0) + dealtDmg;
    if (tm.bossAcc >= v.bossDmg) {
      tm.bossAcc = 0;
      tmSpawnProvision(p, v, mt, g);
    }
  }
}

export function tmSpawnProvision(p, v, mt, g) {
  p.tm.cd = v.cd;
  p.tm.orbAlt = !p.tm.orbAlt;
  if (mt) mt.actT = 1;
  const ox = p.x - Math.sin(p.heading) * 2.1, oz = p.z - Math.cos(p.heading) * 2.1;
  if (g.zones && g.zones.orb) g.zones.orb(ox, oz, p.tm.orbAlt ? 'cool' : 'rapid');
  fcue(p, 'provision', ox, oz);
  g.audio.play('buy', { vol: 0.42, pitch: 1.25 });
}

/** Incoming hit softening & reactive counters for `skid`, `outrigger`, `backplate`, `fleece`, `doublehop`. */
export function tmSoften(p, d, info = {}) {
  const tm = p.tm, T = tm && tm.t; if (!T || !(d > 0) || !p.alive) return d;
  const g = p.game, v = T.tv || {}, mt = p.mech && p.mech.tail;

  if (T.tl === 'doublehop') tm.hopWinT = v.win;

  if (T.tl === 'skid' && (info.from === 'burn' || info.kind === 'flame')) {
    d *= 0.6;
  } else if (T.tl === 'outrigger' && tm.wasPlanted && (info.from === 'siege' || info.kind === 'blast')) {
    d *= 0.85;
  } else if (T.tl === 'backplate' && info.dx !== undefined) {
    const fromRear = (info.dx * Math.sin(p.aim) + info.dz * Math.cos(p.aim)) > 0.15;
    if (fromRear) {
      d *= 1 - v.cut;
      if (tm.cd <= 0 && g.proj) {
        tm.cd = v.cd;
        if (mt) mt.actT = 1;
        const ang = Math.atan2(-info.dx, -info.dz);
        g.proj.spawn({
          team: 0, kind: 'bullet', x: p.x - Math.sin(p.aim) * 1.3, y: 1.5 + (p.gy || 0), z: p.z - Math.cos(p.aim) * 1.3,
          ang, speed: 36, life: 0.6, dmg: v.dmg * p.dmgMul(), wid: 0.2, len: 0.7, r: 0.26, color: 0xff8a3a,
          status: { burn: 16 },
        });
        fcue(p, 'backplate');
        g.fx.sparks(p.x, 1.5, p.z, 5, 0xffd84a, 6);
        g.audio.play('shield', { vol: 0.5, pitch: 1.35 });
      }
    }
  } else if (T.tl === 'fleece' && (tm.fleece || 0) > 0) {
    const soak = Math.min(tm.fleece, d);
    tm.fleece -= soak; d -= soak;
    if (tm.cd <= 0) {
      tm.cd = v.cd;
      if (mt) mt.actT = 1;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const dist = Math.hypot(e.x - p.x, e.z - p.z);
        if (dist <= v.r + (e.radius || 1)) {
          g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.2, kind: 'arc' });
          inflict(g, e, 'shock', 2.5);
          if (e.knock) e.knock(((e.x - p.x) / (dist || 1)) * 9 * shoveK(e), ((e.z - p.z) / (dist || 1)) * 9 * shoveK(e));
        }
      }
      fcue(p, 'fleece');
      g.fx.ring(p.x, p.z, 0.4, v.r, 0.28, 0xfff8f0, 2);
      g.audio.play('shield', { vol: 0.45, pitch: 1.55 });
    }
  }
  return d;
}

/** Called when an arena prop/obstacle is smashed or an enemy guard breaks (`tl_goat`). */
export function tmProp(p) {
  const tm = p && p.tm, T = tm && tm.t; if (!T || T.tl !== 'forager' || !p.alive || tm.cd > 0) return;
  const v = T.tv || {}, g = p.game, mt = p.mech && p.mech.tail;
  tm.cd = v.cd;
  tm.forageT = v.dur;
  p.tmDmg = v.dmgMul;
  p.energy = Math.min(p.maxEnergy, p.energy + v.energy);
  p.heat = Math.max(0, p.heat - v.cool);
  if (mt) { mt.actT = 1; mt.near = 1; }
  fcue(p, 'forager');
  g.fx.ring(p.x, p.z, 0.3, 2.2, 0.24, 0xe6c070, 2);
  g.audio.play('buy', { vol: 0.38, pitch: 1.4 });
}
