// @ts-check
// Combat behaviours for all 29 dorsal Toppers / Mantles (mech/tailmantle-data.js).
// Pure zero-allocation runtime helpers invoked from game/tailfx.js.
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { control, shoveK } from './control.js';
import { inflict, has as hasStatus } from './status.js';
import { crackGuard } from './armour.js';
import { fcue } from './framefx.js';

const STATUS_KEYS = ['burn', 'chill', 'shock', 'sticky', 'marked'];
const mcol = () => (Theme.idx ? 0x6ff2ff : 0xffe29a);
const mcue = (p, k, x = p.x, z = p.z) => fcue(p, 'mt_' + k, x, z);

/** Initialize dorsal mantle runtime state on `p.tm`. */
export function mtInit(p, M) {
  const tm = p.tm, S = p.stats, v = (M && M.mv) || {};
  tm.mcd = 0;
  tm.pingT = 0;
  tm.surge = false;
  tm.zapT = 0;
  tm.plumeBoostT = 0;
  tm.spinK = 0;
  tm.turbT = 0;
  tm.sirenT = 0;
  tm.drumT = 0;
  tm.drumReady = false;
  tm.prismN = 0;
  tm.candleLit = true;
  tm.scrapSeen = (p.game && p.game.stats && p.game.stats.scrap) || 0;
  tm.scrapAcc = 0;
  tm.prevSpecCd = 0;
  tm.mtLob = null;
  if (!M) return;
  if (M.mt === 'glide' || M.mt === 'updraft') {
    S.dash.speed *= v.dash || 1.18;
  }
  if (M.mt === 'screen') {
    p.barrier = Math.max(p.barrier || 0, 0) + (v.amt || 80);
    tm.scr = true;
  }
  if (M.mt === 'candle') {
    S.critMul = (S.critMul || 2) + (v.critBonus || 0.18);
  }
}

function triggerUpdraft(p, g, v, mm) {
  const fx = g.fx;
  p.tm.mcd = v.cd || 3.5;
  if (mm) mm.flareT = 1.1;
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable || e.isBoss || e.static) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d <= v.r + (e.radius || 1) && e.knock) {
      const k = ((v.push || 9) / (d || 1)) * shoveK(e);
      e.knock((e.x - p.x) * k, (e.z - p.z) * k);
    }
  }
  if (g.zones && g.zones.list) {
    for (let i = g.zones.list.length - 1; i >= 0; i--) {
      const z = g.zones.list[i];
      if ((z.type === 'burn' || z.type === 'slow') && z.team === 1 && Math.hypot(z.x - p.x, z.z - p.z) <= v.r + (z.r || 2)) {
        z.t = Math.min(z.t, 0.05);
      }
    }
  }
  mcue(p, 'updraft');
  fx.ring(p.x, p.z, 0.4, v.r, 0.28, Theme.idx ? 0x9ae8ff : 0xc8f4a0, 2);
  fx.dust(p.x, p.z, 7, 0.45, 3);
  g.audio.play('dash', { vol: 0.35, pitch: 1.35 });
}

function triggerSiren(p, g, v, mm) {
  const fx = g.fx;
  p.tm.sirenT = v.dur || 3.2;
  if (mm) mm.flareT = 1.25;
  if (p.backCds) {
    for (let i = 0; i < p.backCds.length; i++) {
      if (p.backCds[i] > 0) p.backCds[i] = Math.max(0, p.backCds[i] - (v.backCut || 1.5));
    }
  }
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d > v.r + (e.radius || 1)) continue;
    e.weakT = Math.max(e.weakT || 0, 3.5);
    if (!e.isBoss && !e.static && e.knock) {
      const k = ((v.push || 11) / (d || 1)) * shoveK(e);
      e.knock((e.x - p.x) * k, (e.z - p.z) * k);
    }
  }
  mcue(p, 'siren');
  fx.ring(p.x, p.z, 0.5, v.r, 0.36, Theme.idx ? 0xff7a4a : 0xffe08a, 2.4);
  fx.shake(0.16);
  g.audio.play('vent', { vol: 0.5, pitch: 1.55 });
}

function fireQuills(p, g, v, mm) {
  p.tm.mcd = v.cd || 4.2;
  if (mm) mm.flareT = 1.1;
  const n = v.n || 6, life = (v.range || 12) / 34;
  for (let i = 0; i < n; i++) {
    const a = p.aim + (i / n) * Math.PI * 2;
    g.proj.spawn({
      team: 0, kind: 'bullet', ap: true,
      x: p.x + Math.sin(a) * 0.7, y: 1.85 + (p.gy || 0), z: p.z + Math.cos(a) * 0.7,
      ang: a, speed: 34, life, dmg: v.dmg * p.dmgMul(),
      wid: 0.16, len: 0.55, r: 0.24, color: Theme.idx ? 0xffd27a : 0xfff0a0,
      status: { burn: 14 },
    });
  }
  mcue(p, 'quills');
  g.fx.ring(p.x, p.z, 0.35, 2.5, 0.22, 0xffe08a, 2);
  g.audio.play('auto', { vol: 0.42, pitch: 1.4 });
}

/** Per-frame update for the equipped dorsal Topper / Mantle. */
export function mtUpdate(p, dt, g, ctl) {
  const tm = p.tm, M = tm && tm.m;
  if (!M || !p.alive) return;
  const v = M.mv || {}, fx = g.fx, mm = p.mech && p.mech.mantle, now = g.time || 0;
  const dashing = p.dashT > 0, air = !!p.leap || (p.y || 0) > 0.35;
  const venting = (p.ventT || 0) > 0, ventEdge = venting && !tm.wasVent;
  const overEdge = !!p.overheated && !tm.wasOver;
  const sp = Math.hypot(p.vx || 0, p.vz || 0), fast = sp > (p.stats.speed || 9) * (v.thr || 0.65);

  if (tm.plumeBoostT > 0) tm.plumeBoostT -= dt;
  if (tm.turbT > 0) tm.turbT -= dt;
  if (tm.sirenT > 0) { tm.sirenT -= dt; p.tmSpeed = (p.tmSpeed || 1) * (v.spd || 1.16); }
  if (tm.zapT > 0) tm.zapT -= dt;

  /* Delayed sundae cryo-cherry splash */
  if (tm.mtLob) {
    tm.mtLob.t -= dt;
    if (tm.mtLob.t <= 0) {
      const L = tm.mtLob; tm.mtLob = null;
      if (!L.usedLob) g.explode(L.x, L.z, L.r, L.dmg, 0, { color: 0xff8ab0 });
      for (const e of g.enemyTargets) {
        if (e.alive && !e.untargetable && Math.hypot(e.x - L.x, e.z - L.z) <= L.r + (e.radius || 1)) {
          inflict(g, e, 'chill', L.chill);
        }
      }
      if (g.zones) g.zones.add({ x: L.x, z: L.z, r: 2.3, t: 3.4, type: 'cool' });
      fx.ring(L.x, L.z, 0.3, L.r, 0.26, 0xbfefff, 2);
    }
  }

  switch (M.mt) {
    case 'glide':
      if (dashing || air) {
        p.tmSpread = (p.tmSpread || 1) * (v.spread || 0.72);
        if (mm) mm.flareT = Math.max(mm.flareT || 0, 0.6);
        if (Math.random() < dt * 18) {
          fx.glow.spawn(p.x + rand(-0.5, 0.5), 1.9 + (p.y || 0), p.z + rand(-0.5, 0.5), 0, rand(0.2, 0.9), 0, 0.38, 0.14, 0.03, 0xffffff, Theme.idx ? 0x9ae8ff : 0xf48ab0, 0, 0, 0, 1.8);
        }
      }
      if (dashing && !tm.wasDash) mcue(p, 'glide');
      break;

    case 'updraft':
      if (dashing || air) { if (mm) mm.flareT = Math.max(mm.flareT || 0, 0.65); }
      if (tm.mcd <= 0 && ((dashing && !tm.wasDash) || (tm.wasAir && !air))) {
        triggerUpdraft(p, g, v, mm);
      }
      break;

    case 'rally': {
      p.tmSpeed = (p.tmSpeed || 1) * (tm.plumeBoostT > 0 ? 1.14 : (v.selfSpd || 1.06));
      const L = (g.allies && g.allies.list) || [];
      for (const a of L) {
        if (a._tmBase === undefined) a._tmBase = a.dmg;
        const near = a.alive && Math.hypot(a.x - p.x, a.z - p.z) < (v.r || 16);
        a.dmg = a._tmBase * (near ? v.ally : 1);
      }
      break;
    }

    case 'standard': {
      const L = (g.allies && g.allies.list) || [];
      for (const a of L) {
        if (a._tmBase === undefined) a._tmBase = a.dmg;
        const near = a.alive && Math.hypot(a.x - p.x, a.z - p.z) < (v.r || 15);
        a.dmg = a._tmBase * (near ? v.ally : 1);
      }
      if (ctl && tm.mcd <= 0) {
        let best = null, bs = -1;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable || !e.def) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d > (v.markR || 18)) continue;
          const prio = (e.isBoss || e.def.boss ? 5 : e.def.elite || e.isLead ? 3 : 1) - d * 0.04;
          if (prio > bs) { bs = prio; best = e; }
        }
        if (best) {
          tm.mcd = v.cd || 5.5;
          inflict(g, best, 'marked', 4.5);
          if (mm) mm.flareT = 0.95;
          mcue(p, 'standard', best.x, best.z);
          fx.beam(p.x, 2.4 + (p.gy || 0), p.z, best.x, 1.7 + (best.gy || 0), best.z, Theme.idx ? 0xffc830 : 0xff8a6a, 0.09, 0.24, 2);
          g.audio.play('optic', { vol: 0.32, pitch: 1.25 });
        } else tm.mcd = 0.4;
      }
      break;
    }

    case 'slipstream':
      if (fast || dashing) {
        p.tmSpeed = (p.tmSpeed || 1) * (v.spd || 1.1);
        p.heat = Math.max(0, p.heat - (p.stats.cooling || 12) * ((v.cool || 1.2) - 1) * dt);
        if (mm) mm.flareT = Math.max(mm.flareT || 0, 0.55);
        if (g.proj && g.proj.list) {
          for (const pr of g.proj.list) {
            if (pr.team === 1 && pr.target === p && Math.hypot(pr.x - p.x, pr.z - p.z) < 4.2) pr.target = null;
          }
        }
        if (!tm.wasSlip) { tm.wasSlip = true; mcue(p, 'slipstream'); }
      } else tm.wasSlip = false;
      break;

    case 'startle':
      if (tm.mcd <= 0 && ctl) {
        let trig = false;
        for (const e of g.enemies) {
          if (e.alive && !e.untargetable && Math.hypot(e.x - p.x, e.z - p.z) < v.near + (e.radius || 1)) { trig = true; break; }
        }
        if (trig) {
          tm.mcd = v.cd;
          if (mm) mm.flareT = 1.15;
          let marked = false;
          for (const e of g.enemies) {
            if (!e.alive || e.untargetable) continue;
            if (Math.hypot(e.x - p.x, e.z - p.z) < v.r + (e.radius || 1)) {
              if (!e.isBoss && !(e.def && e.def.boss)) {
                control(e, 'stun', v.stun || 1.1);
                control(e, 'slow', v.slow || 2.4);
              }
              if (!marked) { marked = true; inflict(g, e, 'marked', v.mark || 3); }
            }
          }
          mcue(p, 'startle');
          fx.ring(p.x, p.z, 0.5, v.r, 0.35, Theme.idx ? 0xffd84a : 0xbfe58a, 2.2);
          g.audio.play('shield', { vol: 0.5, pitch: 1.4 });
        }
      }
      break;

    case 'surge': {
      const hot = p.heatCap > 0 && p.heat / p.heatCap >= (v.heat || 0.65);
      const on = p.hp < p.maxHp * (v.hp || 0.5) || hot;
      if (on !== tm.surge) {
        tm.surge = on;
        const k = on ? 1 : -1;
        p.stats.cooling *= Math.pow(v.cool || 1.2, k);
        if (on) { if (mm) mm.flareT = 1.1; mcue(p, 'surge'); }
      }
      if (on) {
        p.tmSpeed = (p.tmSpeed || 1) * (v.speed || 1.12);
        if (mm) mm.flareT = Math.max(mm.flareT || 0, 0.6);
        if (ctl && tm.zapT <= 0) {
          let best = null, bd = v.r || 5.2;
          for (const e of g.enemyTargets) {
            if (!e.alive || e.untargetable) continue;
            const d = Math.hypot(e.x - p.x, e.z - p.z);
            if (d < bd) { bd = d; best = e; }
          }
          if (best) {
            tm.zapT = v.zapCd || 3.5;
            g.damage(best, (v.dmg || 42) * p.dmgMul(), { x: best.x, z: best.z, y: 1.5, kind: 'arc' });
            inflict(g, best, 'shock', 2.5);
            fx.beam(p.x, 2.2 + (p.gy || 0), p.z, best.x, 1.5 + (best.gy || 0), best.z, 0xffe066, 0.1, 0.22, 2.4);
            g.audio.play('shield', { vol: 0.38, pitch: 1.6 });
          } else tm.zapT = 0.25;
        }
      }
      break;
    }

    case 'steamsnap':
      if (ventEdge && tm.mcd <= 0) {
        tm.mcd = v.cd || 6;
        p.slowT = 0; p.burnT = 0; p.snareT = 0;
        if (mm) mm.flareT = 1.15;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable || e.isBoss || e.static) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d <= v.r + (e.radius || 1) && e.knock) {
            const k = ((v.push || 9) / (d || 1)) * shoveK(e);
            e.knock((e.x - p.x) * k, (e.z - p.z) * k);
          }
        }
        mcue(p, 'steamsnap');
        fx.ring(p.x, p.z, 0.4, v.r, 0.28, 0xffffff, 2);
        fx.smoke(p.x, 2.0 + (p.gy || 0), p.z, 5, 0.55, 0xfffaf0);
        g.audio.play('vent', { vol: 0.45, pitch: 1.35 });
      }
      break;

    case 'sense':
      tm.pingT -= dt;
      if (tm.pingT <= 0) {
        tm.pingT = 1.2;
        let saw = false;
        for (const e of g.enemies) {
          if (!e.alive) continue;
          const hid = e.cloaked || (e.post && e.post.asleep) || e.dormant;
          if (hid && Math.hypot(e.x - p.x, e.z - p.z) < v.r) {
            e.cloaked = false;
            fx.ring(e.x, e.z, 0.3, (e.radius || 1) + 0.6, 0.6, Theme.idx ? 0x7ad8ff : 0xfff0a8, 1.4);
            saw = true;
          }
        }
        if (saw) mcue(p, 'sense');
      }
      break;

    case 'screen':
      if ((p.barrier || 0) <= 0) {
        if (tm.scr) {
          tm.scr = false;
          tm.mcd = v.cd || 8.5;
          if (mm) { mm.down = true; mm.flareT = 1.0; }
          const br = v.blindR || 4.8;
          for (const e of g.enemyTargets) {
            if (!e.alive || e.untargetable) continue;
            if (Math.hypot(e.x - p.x, e.z - p.z) <= br + (e.radius || 1)) {
              e.weakT = Math.max(e.weakT || 0, 3);
              if (!e.isBoss && !e.static) control(e, 'stun', v.blindT || 1.2);
            }
          }
          mcue(p, 'screen');
          fx.ring(p.x, p.z, 0.5, br, 0.3, 0xffb8dc, 2.2);
          g.audio.play('shield', { vol: 0.45, pitch: 1.45 });
        } else if (tm.mcd <= 0) {
          tm.scr = true;
          p.barrier = v.amt || 80;
          if (mm) { mm.down = false; mm.flareT = 0.8; }
          g.audio.play('shield', { vol: 0.4 });
        }
      }
      break;

    case 'cloche':
      if (ctl && tm.mcd <= 0 && (p.afterShot || 0) > 0) {
        let count = 0;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= v.r + (e.radius || 1)) {
            g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.5, kind: 'sonar' });
            inflict(g, e, 'marked', v.mark || 4);
            if (!e.isBoss && !e.static) control(e, 'stun', v.stun || 0.8);
            if (++count >= 4) break;
          }
        }
        if (count > 0) {
          tm.mcd = v.cd || 8.5;
          if (mm) mm.flareT = 1.25;
          mcue(p, 'cloche');
          fx.ring(p.x, p.z, 0.4, v.r, 0.32, 0xffe69a, 2.4);
          fx.smoke(p.x, 2.2 + (p.gy || 0), p.z, 4, 0.45, 0xfff8e8);
          g.audio.play('equip', { vol: 0.48, pitch: 1.3 });
        }
      }
      break;

    case 'boiler': {
      const hr = p.heatCap > 0 ? p.heat / p.heatCap : 0;
      if (!p.overheated && hr >= (v.thr || 0.6)) {
        p.tmRof = (p.tmRof || 1) * (v.rof || 1.16);
        p.tmSpeed = (p.tmSpeed || 1) * (v.spd || 1.08);
        if (mm) mm.flareT = Math.max(mm.flareT || 0, 0.55);
      }
      if (overEdge && tm.mcd <= 0) {
        tm.mcd = v.cd || 14;
        p.overheated = false;
        p.heat = p.heatCap * 0.42;
        if (mm) mm.flareT = 1.3;
        g.explode(p.x, p.z, v.r || 4.2, (v.dmg || 58) * p.dmgMul(), 0, { color: 0xff6a2a });
        for (const e of g.enemyTargets) {
          if (e.alive && !e.untargetable && Math.hypot(e.x - p.x, e.z - p.z) <= (v.r || 4.2) + (e.radius || 1)) {
            inflict(g, e, 'burn', 22);
          }
        }
        mcue(p, 'boiler');
        fx.ring(p.x, p.z, 0.5, v.r || 4.2, 0.32, 0xff7a2a, 2.5);
        g.audio.play('vent', { vol: 0.55, pitch: 1.2 });
      }
      break;
    }

    case 'candle':
      if (!tm.candleLit && tm.mcd <= 0) {
        tm.candleLit = true;
        p.stats.critMul = (p.stats.critMul || 2) + (v.critBonus || 0.18);
        if (mm) { mm.down = false; mm.flareT = 0.9; }
        mcue(p, 'candle');
        g.audio.play('buy', { vol: 0.35, pitch: 1.5 });
      }
      break;

    case 'sundae':
      if (ctl && tm.mcd <= 0 && (p.afterShot || 0) > 0) {
        let best = null, bd = v.maxR || 17;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d >= 3.2 && d < bd && Math.cos(angDiff(p.aim, Math.atan2(e.x - p.x, e.z - p.z))) > 0.25) {
            bd = d; best = e;
          }
        }
        if (best) {
          tm.mcd = v.cd || 4.5;
          if (mm) mm.flareT = 1.05;
          const dmg = (v.dmg || 38) * p.dmgMul(), hasLob = !!(g.proj && g.proj.lob);
          if (hasLob) {
            g.proj.lob({ team: 0, x0: p.x, y0: 2.5 + (p.gy || 0), z0: p.z, x1: best.x, z1: best.z, T: 0.52, dmg, aoe: v.aoe || 2.5, height: 4.5 });
          }
          tm.mtLob = { x: best.x, z: best.z, t: hasLob ? 0.52 : 0.01, r: v.aoe || 2.5, dmg, chill: v.chill || 0.48, usedLob: hasLob };
          mcue(p, 'sundae', p.x, p.z);
          g.audio.play('plasma', { vol: 0.36, pitch: 1.45 });
        }
      }
      break;

    case 'turbine':
      tm.spinK = clamp((tm.spinK || 0) + (p.moving || dashing ? dt / (v.chargeT || 2.2) : -dt * 0.45), 0, 1);
      if (mm) mm.spinK = tm.spinK;
      if ((p.afterShot || 0) > 0 && tm.spinK >= 0.65 && tm.turbT <= 0) {
        tm.turbT = (v.dur || 2.2) * tm.spinK;
        tm.spinK = 0;
        if (mm) mm.flareT = 1.0;
        mcue(p, 'turbine');
        g.audio.play('charge', { vol: 0.34, dur: 0.25 });
      }
      if (tm.turbT > 0) {
        p.tmRof = (p.tmRof || 1) * (v.rof || 1.26);
        p.tmHeat = (p.tmHeat || 1) * 0.85;
      }
      break;

    case 'lantern': {
      let nearN = 0;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= (v.r || 7) + (e.radius || 1)) {
          e.cloaked = false;
          nearN++;
        }
      }
      if (nearN >= 2 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (v.mend || 0.004) * dt);
      }
      if (nearN > 0 && tm.mcd <= 0 && ctl) {
        tm.mcd = v.cd || 2.5;
        if (mm) mm.flareT = 0.7;
        for (const e of g.enemyTargets) {
          if (e.alive && !e.untargetable && Math.hypot(e.x - p.x, e.z - p.z) <= (v.r || 7) + (e.radius || 1)) {
            inflict(g, e, 'burn', v.burn || 14);
          }
        }
        mcue(p, 'lantern');
        fx.ring(p.x, p.z, 0.6, v.r || 7, 0.35, 0xffb060, 1.4, 0.16);
      }
      break;
    }

    case 'gills': {
      let wet = !!(g.world && g.world.waterAt && g.world.waterAt(p.x, p.z));
      if (!wet && g.zones && g.zones.list) {
        for (const z of g.zones.list) {
          if (Math.hypot(p.x - z.x, p.z - z.z) <= (z.r || 2) + 0.6) { wet = true; break; }
        }
      }
      if (wet) {
        p.heat = Math.max(0, p.heat - (p.stats.cooling || 12) * ((v.cool || 1.35) - 1) * dt);
        p.energy = Math.min(p.maxEnergy, p.energy + (p.stats.regen || 18) * ((v.regen || 1.28) - 1) * dt);
        if (mm) mm.flareT = Math.max(mm.flareT || 0, 0.6);
        if (!tm.wasWet) { tm.wasWet = true; mcue(p, 'gills'); }
      } else tm.wasWet = false;
      break;
    }

    case 'flywheel':
      tm.spinK = clamp((tm.spinK || 0) + (fast || dashing ? dt / (v.chargeT || 2.0) : -dt * 0.5), 0, 1);
      if (mm) mm.spinK = tm.spinK;
      if (tm.spinK > 0.35) p.tmSpeed = (p.tmSpeed || 1) * (1 + 0.08 * tm.spinK);
      break;

    case 'hive':
      if (ctl && tm.mcd <= 0) {
        let best = null, bd = v.r || 16;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          tm.mcd = v.cd || 4.8;
          if (mm) mm.flareT = 0.95;
          const a = Math.atan2(best.x - p.x, best.z - p.z);
          g.proj.spawn({
            team: 0, kind: 'missile', x: p.x, y: 2.6 + (p.gy || 0), z: p.z,
            ang: a + rand(-0.35, 0.35), speed: 12, accel: 38, maxSpeed: 28, life: 2.4,
            dmg: (v.dmg || 34) * p.dmgMul(), aoe: 1.5, wid: 0.18, len: 0.48, r: 0.26,
            target: best, turn: 7, color: 0xffd84a, k: 1.35, style: 'w_micro',
            status: { sticky: v.sticky || 3 },
          });
          mcue(p, 'hive');
          g.audio.play('missile', { vol: 0.34, pitch: 1.45 });
        } else tm.mcd = 0.3;
      }
      break;

    case 'tractor': {
      const curScrap = (g.stats && g.stats.scrap) || 0;
      if (curScrap > tm.scrapSeen) {
        tm.scrapAcc += (curScrap - tm.scrapSeen) / Math.max(0.5, p.stats.scrapMul || 1);
        tm.scrapSeen = curScrap;
      }
      if (tm.scrapAcc >= (v.every || 5) && tm.mcd <= 0 && ctl) {
        tm.scrapAcc = 0;
        tm.mcd = v.cd || 2.0;
        p.heat = Math.max(0, p.heat - (v.cool || 6));
        if (mm) mm.flareT = 0.9;
        let best = null, bd = v.r || 11;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          g.damage(best, (v.dmg || 34) * p.dmgMul(), { x: best.x, z: best.z, y: 1.4, kind: 'arc' });
          inflict(g, best, 'shock', 2.5);
          fx.beam(p.x, 2.3 + (p.gy || 0), p.z, best.x, 1.4 + (best.gy || 0), best.z, 0xff8ad8, 0.1, 0.22, 2.3);
          g.audio.play('shield', { vol: 0.36, pitch: 1.55 });
        }
        mcue(p, 'tractor');
      }
      break;
    }

    case 'censer':
      if (ctl && tm.mcd <= 0) {
        let hit = 0;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) > (v.r || 7.5) + (e.radius || 1)) continue;
          let refreshed = false;
          for (const k of STATUS_KEYS) {
            if (hasStatus(e, k, now)) {
              inflict(g, e, k, k === 'chill' ? 0.35 : k === 'burn' ? 16 : 3.2);
              refreshed = true;
            }
          }
          if (refreshed) {
            g.damage(e, (v.dmg || 20) * p.dmgMul(), { x: e.x, z: e.z, y: 1.4, kind: 'flame' });
            hit++;
          }
        }
        if (hit > 0) {
          tm.mcd = v.cd || 4.6;
          if (mm) mm.flareT = 1.05;
          mcue(p, 'censer');
          fx.ring(p.x, p.z, 0.5, v.r || 7.5, 0.35, 0x9fd870, 1.9);
          fx.smoke(p.x, 2.3 + (p.gy || 0), p.z, 4, 0.5, 0xc8f0b0);
          g.audio.play('vent', { vol: 0.36, pitch: 1.4 });
        } else tm.mcd = 0.35;
      }
      break;

    case 'drum':
      if (ctl) {
        tm.drumT = (tm.drumT || 0) + dt;
        if (mm) mm.beatT = tm.drumT;
        if (tm.drumT >= (v.period || 3.6)) {
          tm.drumT = 0;
          tm.drumReady = true;
          if (mm) mm.flareT = 1.0;
          let hitAny = false;
          for (const e of g.enemyTargets) {
            if (!e.alive || e.untargetable) continue;
            const d = Math.hypot(e.x - p.x, e.z - p.z);
            if (d <= (v.r || 5.2) + (e.radius || 1)) {
              hitAny = true;
              g.damage(e, (v.dmg || 28) * p.dmgMul(), { x: e.x, z: e.z, y: 1.2, kind: 'sonar' });
              if (!e.isBoss && !e.static && e.knock) {
                const k = (7 / (d || 1)) * shoveK(e);
                e.knock((e.x - p.x) * k, (e.z - p.z) * k);
              }
            }
          }
          if (hitAny || (p.afterShot || 0) > 0) {
            mcue(p, 'drum');
            fx.ring(p.x, p.z, 0.4, v.r || 5.2, 0.28, 0xffc0dc, 2.1);
            g.audio.play('land', { vol: 0.38, pitch: 1.15 });
          }
        }
      }
      break;

    case 'potlid':
      if (ctl && tm.mcd <= 0 && g.proj && g.proj.list) {
        let hitProj = false;
        for (const pr of g.proj.list) {
          if (pr.team === 1 && !pr.dead && Math.hypot(pr.x - p.x, pr.z - p.z) <= (v.r || 4.2)) {
            pr.dead = true;
            fx.sparks(pr.x, pr.y || 1.6, pr.z, 5, 0xffd84a, 6);
            hitProj = true;
            break;
          }
        }
        if (hitProj) {
          tm.mcd = v.cd || 5.5;
          if (mm) mm.flareT = 1.1;
          mcue(p, 'potlid');
          fx.ring(p.x, p.z, 0.4, 2.6, 0.22, 0xd89a5a, 2);
          g.audio.play('shield', { vol: 0.48, pitch: 1.3 });
        }
      }
      break;

    case 'siren': {
      const specFired = (p.specCd || 0) > (tm.prevSpecCd || 0) + 2;
      const hotVent = ventEdge && tm.mcd <= 0 && p.heatCap > 0 && p.heat / p.heatCap >= 0.45;
      if (specFired || hotVent) {
        if (hotVent) tm.mcd = 9;
        triggerSiren(p, g, v, mm);
      }
      break;
    }

    default:
      break;
  }
  tm.prevSpecCd = p.specCd || 0;
}

/** Shot multiplier & charge builder for `drum` and `prism`. */
export function mtShot(p, mount) {
  const tm = p.tm, M = tm && tm.m;
  if (!M || !p.alive) return 1;
  const v = M.mv || {}, g = p.game, mm = p.mech && p.mech.mantle;
  let mul = 1;
  if (M.mt === 'drum' && tm.drumReady) {
    tm.drumReady = false;
    mul *= v.mul || 1.22;
  } else if (M.mt === 'prism' && tm.mcd <= 0) {
    const wk = mount && mount.def && mount.def.wk;
    tm.prismN = (tm.prismN || 0) + (wk === 'laser' || wk === 'rail' ? 2 : 1);
    if (tm.prismN >= (v.shots || 5)) {
      tm.prismN = 0;
      let best = null, bd = v.r || 13;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) {
        tm.mcd = v.cd || 2.8;
        if (mm) mm.flareT = 1.05;
        g.damage(best, (v.dmg || 46) * p.dmgMul(), { x: best.x, z: best.z, y: 1.5, kind: 'beam', ap: true });
        mcue(p, 'prism', best.x, best.z);
        g.fx.beam(p.x, 2.4 + (p.gy || 0), p.z, best.x, 1.5 + (best.gy || 0), best.z, 0x9af8ff, 0.14, 0.26, 2.6);
        g.audio.play('crit', { vol: 0.36, pitch: 1.45 });
      }
    }
  }
  return mul;
}

/** Melee & ram impact hooks for `flywheel`, `siegebrow`, and `quills`. */
export function mtHit(p, target, melee, isRam = false) {
  const tm = p.tm, M = tm && tm.m;
  if (!M || !target || !p.alive) return;
  const v = M.mv || {}, g = p.game, mm = p.mech && p.mech.mantle;

  if (M.mt === 'flywheel' && (melee || isRam) && (tm.spinK || 0) > 0.35) {
    const bonus = ((v.meleeMul || 1.32) - 1) * tm.spinK;
    g.damage(target, 38 * bonus * p.dmgMul(), { x: target.x, z: target.z, y: 1.4, kind: 'ram' });
    if (mm) mm.flareT = 0.85;
    mcue(p, 'flywheel', target.x, target.z);
  } else if (M.mt === 'siegebrow' && (isRam || melee) && tm.mcd <= 0) {
    tm.mcd = v.cd || 4.8;
    if (mm) mm.flareT = 1.2;
    if (target.gd && target.game) crackGuard(target, (v.dmg || 64) * 1.8, { x: target.x, z: target.z, kind: 'rail' });
    target.plateOffT = (g.time || 0) + 3.5;
    g.damage(target, (v.dmg || 64) * p.dmgMul(), { x: target.x, z: target.z, y: 1.4, kind: 'ram', ap: true });
    p.barrier = Math.min(180, Math.max(p.barrier || 0, 0) + (v.barrier || 50));
    mcue(p, 'siegebrow', target.x, target.z);
    g.fx.ring(target.x, target.z, 0.35, 2.6, 0.25, 0xffe08a, 2.4);
    g.fx.shake(0.18);
    g.audio.play('land', { vol: 0.55, pitch: 0.9 });
  } else if (M.mt === 'quills' && isRam && tm.mcd <= 0) {
    fireQuills(p, g, v, mm);
  }
}

/** Incoming hit & hurt hooks for `candle` and `quills`. */
export function mtHurt(p, d) {
  const tm = p.tm, M = tm && tm.m;
  if (!M || !p.alive || !(d > 0)) return;
  const v = M.mv || {}, g = p.game, mm = p.mech && p.mech.mantle;

  if (M.mt === 'candle' && tm.candleLit && d >= Math.max(16, p.maxHp * 0.07)) {
    tm.candleLit = false;
    tm.mcd = v.cd || 11;
    p.stats.critMul = Math.max(1.5, (p.stats.critMul || 2.18) - (v.critBonus || 0.18));
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (v.heal || 0.08));
    p.slowT = 0; p.burnT = 0;
    if (mm) { mm.down = true; mm.flareT = 1.15; }
    for (const e of g.enemyTargets) {
      if (e.alive && !e.untargetable && !e.isBoss && !e.static && Math.hypot(e.x - p.x, e.z - p.z) <= (v.r || 4.2) + (e.radius || 1)) {
        control(e, 'slow', 1.6);
      }
    }
    mcue(p, 'candle');
    g.fx.ring(p.x, p.z, 0.4, v.r || 4.2, 0.32, 0xffd89a, 2.2);
    g.fx.smoke(p.x, 2.3 + (p.gy || 0), p.z, 4, 0.45, 0xfff6e0);
    g.audio.play('repair', { vol: 0.45, pitch: 1.25 });
  } else if (M.mt === 'quills' && tm.mcd <= 0 && d >= 8) {
    fireQuills(p, g, v, mm);
  }
}

/** Damage reduction hooks for `carapace`, `sense`, `gills`, and `potlid`. */
export function mtSoften(p, d, info = {}) {
  const tm = p.tm, M = tm && tm.m;
  if (!M || !p.alive || !(d > 0)) return d;
  const v = M.mv || {}, mm = p.mech && p.mech.mantle;

  if (M.mt === 'carapace') {
    if (info.from === 'siege' || info.kind === 'blast' || info.atk !== undefined) {
      d *= 1 - (v.siegeCut || 0.28);
      if (mm) mm.flareT = Math.max(mm.flareT || 0, 0.7);
      mcue(p, 'carapace');
    }
  } else if (M.mt === 'sense' && info.x !== undefined && info.z !== undefined) {
    if (Math.hypot(info.x - p.x, info.z - p.z) >= (v.farD || 18)) {
      d *= 1 - (v.farCut || 0.15);
    }
  } else if (M.mt === 'gills' && (info.from === 'burn' || info.kind === 'flame')) {
    d *= 1 - (v.cut || 0.5);
  } else if (M.mt === 'potlid' && (info.from === 'siege' || info.kind === 'blast')) {
    d *= 1 - (v.splashCut || 0.25);
  }
  return d;
}

/** Kill hooks for `rally` and `bell`. */
export function mtKill(p, e) {
  const tm = p.tm, M = tm && tm.m;
  if (!M || !e || !p.alive) return;
  const v = M.mv || {}, mm = p.mech && p.mech.mantle;

  if (M.mt === 'rally') {
    tm.plumeBoostT = v.killT || 3;
    if (mm) mm.flareT = 0.85;
    mcue(p, 'rally');
  } else if (M.mt === 'bell' && (e.isBoss || (e.def && (e.def.elite || e.def.boss)) || e.isLead) && tm.mcd <= 0) {
    mtRingBell(p, v, mm);
  }
}

/** Guard-break & prop-smash hook for `bell`. */
export function mtProp(p) {
  const tm = p && p.tm, M = tm && tm.m;
  if (!M || M.mt !== 'bell' || !p.alive || tm.mcd > 0) return;
  mtRingBell(p, M.mv || {}, p.mech && p.mech.mantle);
}

function mtRingBell(p, v, mm) {
  const g = p.game, fx = g.fx;
  p.tm.mcd = v.cd || 3.8;
  if (p.dashCd > 0) p.dashCd *= (1 - (v.dashCut || 0.4));
  if (mm) mm.flareT = 1.2;
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    if (Math.hypot(e.x - p.x, e.z - p.z) <= (v.r || 8.5) + (e.radius || 1)) {
      g.damage(e, (v.dmg || 38) * p.dmgMul(), { x: e.x, z: e.z, y: 1.4, kind: 'sonar' });
      if (!e.isBoss && !e.static) control(e, 'stun', v.stun || 0.85);
    }
  }
  mcue(p, 'bell');
  fx.ring(p.x, p.z, 0.4, v.r || 8.5, 0.32, mcol(), 2.4);
  g.audio.play('buy', { vol: 0.48, pitch: 1.55 });
}
