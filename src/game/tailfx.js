// @ts-check
// What a tail or a mantle does in a fight (the parts and their numbers are in mech/tailmantle-data.js).
// Plain stat changes ride on each part's `mod`; this file runs the ones that act: sweeps, slams, the tail gun, lures, wakes, snares, glide, rally, screens.
import { Theme } from '../core/theme.js';
import { report } from '../core/report.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { control, shoveK } from './control.js';
import { inflict } from './status.js';
import { fcue } from './framefx.js';
import { buildTail } from '../mech/tails.js';
import { tmExoticInit, tmExoticUpdate, tmShot, tmHit, tmSoften, tmProp, tmSpawnProvision } from './tailfx-exotic.js';

export { tmShot, tmHit, tmSoften, tmProp };

const behind = (p, e) => {
  const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
  return (dx * Math.sin(p.aim) + dz * Math.cos(p.aim)) / d < -0.15;
};
const col = () => (Theme.idx ? 0xff9a4a : 0xffe9a0);

// once, when the player's stats are known (runs before warm-up so any pooled mesh is compiled behind the loading screen)
export function tmInit(p) {
  const S = p.stats, T = S.parts.tail, M = S.parts.mantle;
  p.tm = {
    t: T && T.tl ? T : null,
    m: M && M.mt ? M : null,
    cd: 0, mcd: 0, gunT: 0, mendT: 0, orbCd: 0, wakeT: 0, dist: 0,
    px: p.x, pz: p.z,
    wasDash: false, wasAir: false, wasVent: false, wasOver: false,
    pingT: 0, surge: false,
    cut: new Set(), pvx: 0, pvz: 0, pvT: 0,
    snares: [], lure: null,
  };
  if (p.tm.t && T.tv && T.tv.dashCd) S.dash.cd *= T.tv.dashCd;
  if (p.tm.t && T.tl === 'trim') p.dashTurnK = T.tv.turn;
  if (p.tm.t && T.tl === 'ballast') p.shoveK = Math.min(p.shoveK ?? 1, T.tv.shove);
  if (p.tm.t && T.tl === 'autotomy' && p.game && p.game.scene && p.mech) {
    try {
      const L = buildTail('tl_gecko', p.mech.pal, p.mech.mat);
      if (L) {
        const mt = p.mech.tail;
        if (mt) L.root.scale.set((mt.kx || mt.k || 1.7) * 0.92, (mt.ky || mt.k || 1.7) * 0.92, (mt.kz || mt.k || 1.7) * 0.92);
        else L.root.scale.setScalar(1.56);
        L.root.visible = false;
        p.game.scene.add(L.root);
        p.tm.lure = L;
      }
    } catch (e) { report('tailfx:lure', e); }
  }
  if (p.tm.t) tmExoticInit(p, T);
  if (p.tm.m && M.mt === 'glide') S.dash.speed *= M.mv.dash;
  if (p.tm.m && M.mt === 'screen') { p.barrier = Math.max(p.barrier || 0, 0) + M.mv.amt; p.tm.scr = true; }
}

export function tmUpdate(p, dt, g, ctl) {
  const tm = p.tm; if (!tm || (!tm.t && !tm.m) || !p.alive) return;
  const fx = g.fx, mech = p.mech, T = tm.t, M = tm.m, mt = mech.tail;
  const wasCd = tm.cd > 0;
  tm.cd -= dt; tm.mcd -= dt; tm.orbCd -= dt;
  if (mt) {
    mt.cdK = tm.cd > 0 ? 1 : 0;
    if (wasCd && tm.cd <= 0) mt.readyT = 1;
  }
  const dashing = p.dashT > 0, air = !!p.leap || (p.y || 0) > 0.4;
  const venting = (p.ventT || 0) > 0, ventEdge = venting && !tm.wasVent;
  const overEdge = !!p.overheated && !tm.wasOver;
  const stepD = Math.min(2.5, Math.hypot(p.x - tm.px, p.z - tm.pz));
  tm.px = p.x; tm.pz = p.z;

  if (T) {
    const v = T.tv || {};
    if (T.tl === 'sweep') {
      if (mt && v.stun) {
        for (const e of g.enemies) {
          if (e.alive && !e.untargetable && Math.hypot(e.x - p.x, e.z - p.z) < v.r + 3.2 && behind(p, e)) { mt.near = 1; break; }
        }
      }
      if (tm.cd <= 0 && ctl) {
        let any = false;
        for (const e of g.enemies) {
          if (!e.alive || e.untargetable || (e.def && e.def.fly)) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d > v.r + (e.radius || 1) || !behind(p, e)) continue;
          any = true;
          g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.2, kind: 'tail' });
          if (!e.isBoss && !(e.def && e.def.boss)) {
            const k = (v.push / (d || 1)) * shoveK(e);
            e.vx = (e.vx || 0) + (e.x - p.x) * k; e.vz = (e.vz || 0) + (e.z - p.z) * k;
            if (v.stun) control(e, 'stun', v.stun);
          }
        }
        /* paddle deflection also triggers when swatting an incoming rear shot */
        if (!any && v.deflect && g.proj) {
          for (const pr of g.proj.list) {
            if (pr.team === 1 && !pr.dead && Math.hypot(pr.x - p.x, pr.z - p.z) < v.r + 0.8 && behind(p, pr)) { any = true; break; }
          }
        }
        if (any) {
          tm.cd = v.cd;
          if (mt) mt.sweepT = 1;
          if (v.deflect && g.proj && g.proj.clearArc) g.proj.clearArc(p.x, p.z, p.aim + Math.PI, v.r + 1.1, 1.5);
          fx.ring(p.x - Math.sin(p.aim) * 1.6, p.z - Math.cos(p.aim) * 1.6, 0.4, v.r, 0.25, col(), 2);
          fx.shake(0.12); g.audio.play('land', { vol: 0.5, pitch: 1.3 });
        }
      }
    } else if (T.tl === 'kick' && tm.cd <= 0 && p.sinceHit < 0.06) {
      tm.cd = v.cd;
      if (mt) { mt.sweepT = 0.7; mt.actT = 1; }
      for (const e of g.enemies) {
        if (!e.alive || e.untargetable) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d > v.r + (e.radius || 1)) continue;
        g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.2, kind: 'tail' });
        if (!e.isBoss && !(e.def && e.def.boss)) { const k = (v.push / (d || 1)) * shoveK(e); e.vx = (e.vx || 0) + (e.x - p.x) * k; e.vz = (e.vz || 0) + (e.z - p.z) * k; }
      }
      fx.ring(p.x, p.z, 0.5, v.r, 0.3, col(), 3); fx.shake(0.18); g.audio.play('shield', { vol: 0.6 });
    } else if (T.tl === 'slam' && tm.cd <= 0 && ((tm.wasDash && !dashing) || (tm.wasAir && !air))) {
      tm.cd = v.cd;
      if (mt) mt.actT = 1;
      try { g.explode(p.x, p.z, v.r, v.dmg * p.dmgMul(), 0, { noFx: true }); } catch (e) { report('tailfx:blast', e); }
      fx.ring(p.x, p.z, 0.4, v.r, 0.28, col(), 3); fx.dust(p.x, p.z, 8, 0.5, 3); g.audio.play('land', { vol: 0.6 });
    } else if (T.tl === 'veil' && dashing && !tm.wasDash) {
      if (mt) mt.actT = 0.8;
      g.zones.add({ x: p.x, z: p.z, r: v.r, t: v.slow + 0.8, type: 'slow' }); fx.smoke(p.x, 1, p.z, 5, 0.9);
    } else if (T.tl === 'mend' && p.sinceHit > v.quiet && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * v.rate * dt);
      tm.mendT -= dt;
      if (tm.mendT <= 0) {
        tm.mendT = 2.2;
        if (mt) mt.actT = 0.65;
        fcue(p, 'mend');
      }
    } else if (T.tl === 'gun' && ctl) {
      tm.gunT -= dt;
      let best = null, bd = v.range;
      for (const e of g.enemies) {
        if (!e.alive || e.untargetable) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d < bd && behind(p, e)) { bd = d; best = e; }
      }
      if (mt) {
        mt.aimActive = !!best;
        if (best) mt.aimYaw = angDiff(p.heading + Math.PI, Math.atan2(best.x - p.x, best.z - p.z));
      }
      if (tm.gunT <= 0) {
        if (best) {
          tm.gunT = 1 / v.rate;
          const a = Math.atan2(best.x - p.x, best.z - p.z), ox = p.x - Math.sin(p.aim) * 1.4, oz = p.z - Math.cos(p.aim) * 1.4;
          g.proj.spawn({
            team: 0, kind: 'bullet', x: ox, y: 1.55 + (p.gy || 0), z: oz, ang: a, speed: 38, life: 0.55,
            dmg: v.dmg * p.dmgMul(), wid: 0.14, len: 0.5, r: 0.2, color: col(),
            status: v.chill ? { chill: v.chill } : undefined,
          });
          if (mt) mt.recoilT = 1;
          g.audio.play('auto', { vol: 0.26, pitch: 1.48 });
        } else tm.gunT = 0.16;
      }
    } else if (T.tl === 'carve' && dashing) {
      if (!tm.wasDash) tm.cut.clear();
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable || tm.cut.has(e)) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) > v.r + (e.radius || 1)) continue;
        tm.cut.add(e);
        g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.2, kind: 'tail' });
        fcue(p, 'carve', e.x, e.z);
        fx.beam(p.x, 1.2, p.z, e.x, 1.2, e.z, Theme.idx ? 0x7ad8ff : 0xffffff, 0.3, 0.14, 2.4);
        if (mt) mt.sweepT = 1;
      }
    } else if (T.tl === 'cutback') {
      const sp = Math.hypot(p.vx, p.vz);
      if ((tm.pvT -= dt) <= 0) {
        tm.pvT = 0.16;
        if (tm.cd <= 0 && p.moving && !dashing && sp > 2 && Math.hypot(tm.pvx, tm.pvz) > p.stats.speed * 0.6 && (p.vx * tm.pvx + p.vz * tm.pvz) < 0) {
          tm.cd = v.cd; p.tailSpeedT = v.t; fcue(p, 'cutback');
          fx.ring(p.x, p.z, 0.4, 2.4, 0.22, col(), 1.8, 0.4);
          if (mt) { mt.sweepT = 1; mt.actT = 0.9; }
          g.audio.play('dash', { vol: 0.3, pitch: 1.5 });
        }
        tm.pvx = p.vx; tm.pvz = p.vz;
      }
    } else if (T.tl === 'tether' && dashing && !tm.wasDash && tm.cd <= 0) {
      let best = null, bd = v.r;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable || !e.knock || !e.def || e.isBoss || e.static) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) {
        tm.cd = v.cd;
        const k = shoveK(best);
        best.knock(p.dashX * v.pull * k, p.dashZ * v.pull * k);
        control(best, 'slow', 0.8);
        fcue(p, 'tether', best.x, best.z);
        fx.beam(p.x, 1.2, p.z, best.x, 1.3, best.z, col(), 0.14, 0.3, 2);
        if (mt) { mt.actT = 1; mt.aimYaw = angDiff(p.heading + Math.PI, Math.atan2(best.x - p.x, best.z - p.z)); }
      }
    } else if (T.tl === 'trim' && dashing && !tm.wasDash && p.moving) {
      fcue(p, 'trim');
    } else if (T.tl === 'autotomy') {
      if (mt) mt.severed = tm.cd > 0 ? clamp((tm.cd - 0.4) / 3.0, 0, 1) : 0;
      if (g.decoy && g.decoy.isTailLure && tm.lure) {
        const L = tm.lure, t = g.time || 0;
        L.root.rotation.y += dt * 3.4;
        for (let i = 0; i < L.segs.length; i++) L.segs[i].rotation.y = Math.sin(t * 18 - i * 1.1) * 0.44;
      }
    } else if (T.tl === 'coolwake') {
      const fast = dashing || Math.hypot(p.vx, p.vz) > p.stats.speed * 0.55;
      if (fast && (tm.wakeT -= dt) <= 0) {
        tm.wakeT = 0.28;
        const rx = p.x - Math.sin(p.heading) * 1.8, rz = p.z - Math.cos(p.heading) * 1.8;
        fx.glow.spawn(rx + rand(-0.6, 0.6), 0.7 + (p.gy || 0), rz + rand(-0.6, 0.6), 0, rand(0.3, 1.1), 0, 0.55, 0.16, 0.03, 0xffffff, 0xbfefff, 0, 0, 0, 1.8);
        let hitAny = false;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          if (Math.hypot(e.x - rx, e.z - rz) <= v.r + (e.radius || 1)) {
            if (inflict(g, e, 'chill', v.chill * 0.28)) hitAny = true;
          }
        }
        if (hitAny && tm.cd <= 0) { tm.cd = 1.2; fcue(p, 'coolwake', rx, rz); }
      }
    } else if (T.tl === 'primer' && ctl && tm.cd <= 0 && (p.afterShot || 0) > 0) {
      let best = null, bd = v.r;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d >= bd) continue;
        const a = Math.atan2(e.x - p.x, e.z - p.z);
        if (Math.cos(angDiff(p.aim, a)) > 0.45) { bd = d; best = e; }
      }
      if (best) {
        tm.cd = v.cd;
        g.damage(best, v.dmg * p.dmgMul(), { x: best.x, z: best.z, y: 1.4, kind: 'tail' });
        inflict(g, best, 'sticky', v.sticky);
        best.shredT = Math.max(best.shredT || 0, v.shred);
        const c = Theme.idx ? 0x8dff6a : 0xdff06a;
        fx.beam(p.x, 1.6 + (p.gy || 0), p.z, best.x, 1.4 + (best.gy || 0), best.z, c, 0.12, 0.24, 2.2);
        fcue(p, 'primer', best.x, best.z);
        if (mt) { mt.actT = 1; mt.aimYaw = angDiff(p.heading, Math.atan2(best.x - p.x, best.z - p.z)); }
        g.audio.play('dash', { vol: 0.32, pitch: 1.65 });
      }
    } else if (T.tl === 'snap' && ventEdge && tm.cd <= 0) {
      tm.cd = v.cd;
      p.vx += Math.sin(p.heading) * v.push;
      p.vz += Math.cos(p.heading) * v.push;
      if (mt) mt.actT = 1;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d > v.r + (e.radius || 1) || !behind(p, e)) continue;
        g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.2, kind: 'tail' });
        if (e.knock) e.knock((e.x - p.x) / (d || 1) * 10 * shoveK(e), (e.z - p.z) / (d || 1) * 10 * shoveK(e));
      }
      fcue(p, 'snap');
      fx.ring(p.x - Math.sin(p.heading) * 1.4, p.z - Math.cos(p.heading) * 1.4, 0.4, v.r, 0.28, 0xff7a5a, 2.4);
      fx.shake(0.14); g.audio.play('dash', { vol: 0.55, pitch: 1.25 });
    } else if (T.tl === 'static') {
      tm.dist = Math.min(v.dist * 1.2, tm.dist + stepD);
      if (mt) mt.chargeK = clamp(tm.dist / v.dist, 0, 1);
      if (tm.dist >= v.dist && ctl) {
        let count = 0;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) > v.r + (e.radius || 1)) continue;
          g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.5, kind: 'arc' });
          inflict(g, e, 'shock', 3);
          fx.beam(p.x, 1.3 + (p.gy || 0), p.z, e.x, 1.5 + (e.gy || 0), e.z, 0x9ae8ff, 0.09, 0.2, 2.8);
          if (++count >= 3) break;
        }
        if (count > 0) {
          tm.dist = 0;
          p.energy = Math.min(p.maxEnergy, p.energy + v.energy);
          if (mt) { mt.actT = 1; mt.chargeK = 0; }
          fcue(p, 'static');
          g.audio.play('shield', { vol: 0.42, pitch: 1.6 });
        }
      }
    } else if (T.tl === 'flail' && tm.cd <= 0 && ctl) {
      const tr = mech._tmTurn || 0;
      if (Math.abs(tr) >= v.turnMin) {
        let any = false;
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable || (e.def && e.def.fly)) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d > v.r + (e.radius || 1)) continue;
          any = true;
          g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.3, kind: 'tail' });
          if (e.knock) { const k = (v.push / (d || 1)) * shoveK(e); e.knock((e.x - p.x) * k, (e.z - p.z) * k); }
        }
        if (any) {
          tm.cd = v.cd;
          if (mt) { mt.flailDir = tr > 0 ? -1 : 1; mt.actT = 1; }
          fcue(p, 'flail');
          fx.ring(p.x, p.z, 0.5, v.r, 0.28, col(), 2.4);
          fx.shake(0.18); g.audio.play('land', { vol: 0.65, pitch: 0.95 });
        }
      }
    } else if (T.tl === 'bristle' && (ventEdge || overEdge) && tm.cd <= 0) {
      tm.cd = v.cd;
      if (mt) mt.actT = 1;
      const n = v.n || 5, baseA = p.aim + Math.PI, ox = p.x - Math.sin(p.aim) * 1.4, oz = p.z - Math.cos(p.aim) * 1.4;
      for (let i = 0; i < n; i++) {
        const a = baseA + (i - (n - 1) / 2) * 0.24;
        g.proj.spawn({
          team: 0, kind: 'bullet', x: ox, y: 1.45 + (p.gy || 0), z: oz, ang: a, speed: 34, life: v.range / 34,
          dmg: v.dmg * p.dmgMul(), wid: 0.16, len: 0.55, r: 0.22, color: Theme.idx ? 0xffd27a : 0xfff0a0,
        });
      }
      fcue(p, 'bristle');
      g.audio.play('auto', { vol: 0.45, pitch: 1.35 });
    } else if (T.tl === 'caltrop') {
      tm.dist += stepD;
      if (tm.dist >= v.dist && tm.cd <= 0 && ctl) {
        tm.dist = 0; tm.cd = v.cd;
        const sx = p.x - Math.sin(p.heading) * 1.6, sz = p.z - Math.cos(p.heading) * 1.6;
        const rc = Theme.idx ? 0xff9a3a : 0xf48ab0;
        if (tm.snares.length >= 4) {
          const old = tm.snares.shift();
          for (const r of [old.r1, old.r2]) if (r) { r.live = false; if (r.mesh) r.mesh.visible = false; }
        }
        tm.snares.push({
          x: sx, z: sz, t: 14, arm: 0.35, r: v.r, dmg: v.dmg * p.dmgMul(), sticky: v.sticky,
          r1: fx.ring(sx, sz, 0.32, 0.32, 14, rc, 2, 0.1, false),
          r2: fx.ring(sx, sz, 0.85, 0.85, 14, 0xffffff, 1.2, 0.08, false),
        });
        if (mt) mt.actT = 1;
        fcue(p, 'caltrop', sx, sz);
        g.audio.play('equip', { vol: 0.4, pitch: 1.3 });
      }
    } else tmExoticUpdate(p, dt, g, ctl, T, mt);
  }

  /* tick active caltrop/frosting snares */
  if (tm.snares.length) {
    for (let i = tm.snares.length - 1; i >= 0; i--) {
      const sn = tm.snares[i];
      sn.t -= dt; sn.arm -= dt;
      let trig = sn.t <= 0;
      if (!trig && sn.arm <= 0) {
        for (const e of g.enemyTargets) {
          if (e.alive && !e.untargetable && !(e.def && e.def.fly) && Math.hypot(e.x - sn.x, e.z - sn.z) < (e.radius || 1) + 1.8) { trig = true; break; }
        }
      }
      if (trig) {
        tm.snares.splice(i, 1);
        for (const r of [sn.r1, sn.r2]) if (r) { r.live = false; if (r.mesh) r.mesh.visible = false; }
        g.explode(sn.x, sn.z, sn.r, sn.dmg, 0, { color: Theme.idx ? 0xff9a3a : 0xf48ab0 });
        for (const e of g.enemyTargets) {
          if (e.alive && !e.untargetable && Math.hypot(e.x - sn.x, e.z - sn.z) <= sn.r + (e.radius || 1)) inflict(g, e, 'sticky', sn.sticky);
        }
      }
    }
  }

  if (M) {
    const v = M.mv || {};
    if (M.mt === 'rally') { const L = (g.allies && g.allies.list) || []; for (const a of L) { if (a._tmBase === undefined) a._tmBase = a.dmg; const near = a.alive && Math.hypot(a.x - p.x, a.z - p.z) < v.r; a.dmg = a._tmBase * (near ? v.ally : 1); } }
    else if (M.mt === 'startle' && tm.mcd <= 0) { let trig = false; for (const e of g.enemies) if (e.alive && !e.untargetable && Math.hypot(e.x - p.x, e.z - p.z) < v.near + (e.radius || 1)) { trig = true; break; }
      if (trig) { tm.mcd = v.cd; if (mech.mantle) mech.mantle.flareT = 1; for (const e of g.enemies) if (e.alive && !e.isBoss && !(e.def && e.def.boss) && Math.hypot(e.x - p.x, e.z - p.z) < v.r + (e.radius || 1)) control(e, 'slow', v.slow); fx.ring(p.x, p.z, 0.5, v.r, 0.35, Theme.idx ? 0xffd84a : 0xbfe58a, 2); g.audio.play('shield', { vol: 0.5, pitch: 1.4 }); } }
    else if (M.mt === 'surge') { const on = p.hp < p.maxHp * v.hp; if (on !== tm.surge) { tm.surge = on; const k = on ? 1 : -1; p.stats.speed *= Math.pow(v.speed, k); p.stats.cooling *= Math.pow(v.cool, k); if (on && mech.mantle) mech.mantle.flareT = 1; } if (on && mech.mantle) mech.mantle.flareT = Math.max(mech.mantle.flareT || 0, 0.5); }
    else if (M.mt === 'screen') { if ((p.barrier || 0) <= 0) { if (tm.scr) { tm.scr = false; tm.mcd = v.cd; if (mech.mantle) mech.mantle.down = true; } else if (tm.mcd <= 0) { tm.scr = true; p.barrier = v.amt; if (mech.mantle) mech.mantle.down = false; g.audio.play('shield', { vol: 0.4 }); } } }
    else if (M.mt === 'sense') { tm.pingT -= dt; if (tm.pingT <= 0) { tm.pingT = 1.2; for (const e of g.enemies) { if (!e.alive) continue; const hid = e.cloaked || (e.post && e.post.asleep) || e.dormant; if (hid && Math.hypot(e.x - p.x, e.z - p.z) < v.r) fx.ring(e.x, e.z, 0.3, (e.radius || 1) + 0.6, 0.6, Theme.idx ? 0x7ad8ff : 0xfff0a8, 1); } } }
    else if (M.mt === 'glide' && mech.mantle && (dashing || air)) mech.mantle.flareT = Math.max(mech.mantle.flareT || 0, 0.6);
  }
  tm.wasDash = dashing; tm.wasAir = air; tm.wasVent = venting; tm.wasOver = !!p.overheated;
}

// the player was hit: sensor tails mark attackers, regrowth tails shed a mend orb, and gecko tails drop a wriggling lure
export function tmHurt(p, d, info) {
  const tm = p.tm, T = tm && tm.t; if (!T || !p.alive) return;
  const g = p.game, v = T.tv || {}, now = g.time || 0, mt = p.mech && p.mech.tail;

  if (T.tl === 'spotter') {
    let best = null, bs = -1;
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable || !e.def) continue;
      const dx = e.x - p.x, dz = e.z - p.z, dd = Math.hypot(dx, dz) || 1;
      if (dd > 40) continue;
      const s = info.dx !== undefined ? -(dx * info.dx + dz * info.dz) / dd - dd * 0.004 : 1 - dd / 40;
      if (s > bs) { bs = s; best = e; }
    }
    if (!best || (info.dx !== undefined && bs < 0.8) || now - (best._spotAt ?? -99) < v.cd) return;
    best._spotAt = now;
    inflict(g, best, 'marked', v.dur);
    if (mt) mt.actT = 1;
    fcue(p, 'spotter', best.x, best.z);
    g.fx.beam(p.x, 2.2, p.z, best.x, 2, best.z, Theme.idx ? 0xff5a4a : 0xff8a6a, 0.08, 0.3, 1.6);
  } else if (T.tl === 'mend' && v.orbCd && tm.orbCd <= 0 && d >= Math.max(24, p.maxHp * 0.07)) {
    tm.orbCd = v.orbCd;
    if (g.zones && g.zones.orb) g.zones.orb(p.x - Math.sin(p.aim) * 2.2, p.z - Math.cos(p.aim) * 2.2, 'mend');
    if (mt) mt.actT = 1;
    fcue(p, 'mend');
  } else if (T.tl === 'autotomy' && tm.cd <= 0 && tm.lure && !g.decoy && d >= Math.max(16, p.maxHp * 0.045)) {
    tm.cd = v.cd;
    const gx = p.x - Math.sin(p.heading) * 1.9, gz = p.z - Math.cos(p.heading) * 1.9, gy = p.gy || 0;
    const L = tm.lure;
    L.root.position.set(gx, gy + 0.36, gz);
    L.root.rotation.y = p.heading;
    L.root.visible = true;
    if (mt) { mt.severed = 1; mt.actT = 0.8; }
    g.decoy = {
      x: gx, z: gz, y: gy, radius: 0.95, alive: true, team: 0, hp: Math.round(p.maxHp * 0.35), t: v.dur, vx: 0, vz: 0,
      isTailLure: true,
      mech: {
        root: L.root,
        dispose: () => {
          L.root.visible = false;
          if (g.state === 'play' && g.zones) {
            g.zones.add({ x: gx, z: gz, r: v.r, t: v.slow + 1.2, type: 'slow' });
            fcue(p, 'autotomy', gx, gz);
          }
        },
      },
      takeDamage: (dmg) => {
        if (!g.decoy) return dmg;
        g.decoy.hp -= dmg;
        g.fx.sparks(gx, gy + 0.8, gz, 2, col(), 5);
        if (g.decoy.hp <= 0) g._endDecoy();
        return dmg;
      },
    };
    fcue(p, 'autotomy', gx, gz);
    g.fx.ring(gx, gz, 0.3, 2.2, 0.25, col(), 2);
    g.audio.play('dash', { vol: 0.45, pitch: 1.4 });
  } else if (T.tl === 'doublehop') {
    tm.hopWinT = v.win;
  }
}

// a hostile went down: a tow hook pulls a little more out of anything that falls close by; seal provisions drop treats
export function tmKill(p, e) {
  const tm = p.tm, T = tm && tm.t; if (!T || !e || !p.alive) return;
  const g = p.game, v = T.tv || {};
  if (T.tl === 'salvage') {
    if (Math.hypot(e.x - p.x, e.z - p.z) > v.r) return;
    if (g.dropScrap) g.dropScrap(e.x, e.z, v.scrap);
    p.energy = Math.min(p.maxEnergy, p.energy + v.energy);
    fcue(p, 'salvage', e.x, e.z);
    g.fx.beam(p.x, 1.2, p.z, e.x, 1, e.z, col(), 0.1, 0.25, 1.6);
    if (p.mech.tail) { p.mech.tail.sweepT = 0.8; p.mech.tail.actT = 1; }
  } else if (T.tl === 'provision' && tm.cd <= 0) {
    tm.killAcc = (tm.killAcc || 0) + 1;
    if (tm.killAcc >= v.kills) {
      tm.killAcc = 0;
      tmSpawnProvision(p, v, p.mech && p.mech.tail, g);
    }
  }
}
