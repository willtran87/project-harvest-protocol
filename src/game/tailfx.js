// What a tail or a mantle does in a fight (the parts and their numbers are in mech/tailmantle-data.js).
// Plain stat changes ride on each part's `mod`; this file runs the ones that act: sweeps, slams, the tail gun, glide, rally, screens.
import { Theme } from '../core/theme.js';
import { report } from '../core/report.js';
import { control, shoveK } from './control.js';

const behind = (p, e) => { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1; return (dx * Math.sin(p.aim) + dz * Math.cos(p.aim)) / d < -0.15; };
const col = () => (Theme.idx ? 0xff9a4a : 0xffe9a0);

// once, when the player's stats are known
export function tmInit(p) {
  const S = p.stats, T = S.parts.tail, M = S.parts.mantle;
  p.tm = { t: T && T.tl ? T : null, m: M && M.mt ? M : null, cd: 0, mcd: 0, gunT: 0, wasDash: false, wasAir: false, pingT: 0, surge: false };
  if (p.tm.t && T.tv && T.tv.dashCd) S.dash.cd *= T.tv.dashCd;
  if (p.tm.m && M.mt === 'glide') S.dash.speed *= M.mv.dash;
  if (p.tm.m && M.mt === 'screen') { p.barrier = Math.max(p.barrier || 0, 0) + M.mv.amt; p.tm.scr = true; }
}

export function tmUpdate(p, dt, g, ctl) {
  const tm = p.tm; if (!tm || (!tm.t && !tm.m) || !p.alive) return;
  const fx = g.fx, mech = p.mech, T = tm.t, M = tm.m;
  tm.cd -= dt; tm.mcd -= dt;
  const dashing = p.dashT > 0, air = !!p.leap || (p.y || 0) > 0.4;
  if (T) {
    const v = T.tv || {};
    if (T.tl === 'sweep' && tm.cd <= 0 && ctl) {
      let any = false;
      for (const e of g.enemies) { if (!e.alive || e.untargetable || (e.def && e.def.fly)) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d > v.r + (e.radius || 1) || !behind(p, e)) continue;
        any = true; g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.2, kind: 'tail' }); if (!e.isBoss && !(e.def && e.def.boss)) { const k = (v.push / (d || 1)) * shoveK(e); e.vx = (e.vx || 0) + (e.x - p.x) * k; e.vz = (e.vz || 0) + (e.z - p.z) * k; if (v.stun) control(e, 'stun', v.stun); } }
      if (any) { tm.cd = v.cd; if (mech.tail) mech.tail.sweepT = 1; fx.ring(p.x - Math.sin(p.aim) * 1.6, p.z - Math.cos(p.aim) * 1.6, 0.4, v.r, 0.25, col(), 2); fx.shake(0.12); g.audio.play('land', { vol: 0.5, pitch: 1.3 }); }
    } else if (T.tl === 'kick' && tm.cd <= 0 && p.sinceHit < 0.06) {
      tm.cd = v.cd; if (mech.tail) mech.tail.sweepT = 1;
      for (const e of g.enemies) { if (!e.alive || e.untargetable) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d > v.r + (e.radius || 1)) continue; g.damage(e, v.dmg * p.dmgMul(), { x: e.x, z: e.z, y: 1.2, kind: 'tail' }); if (!e.isBoss && !(e.def && e.def.boss)) { const k = v.push / (d || 1); e.vx = (e.vx || 0) + (e.x - p.x) * k; e.vz = (e.vz || 0) + (e.z - p.z) * k; } }
      fx.ring(p.x, p.z, 0.5, v.r, 0.3, col(), 3); fx.shake(0.18); g.audio.play('shield', { vol: 0.6 });
    } else if (T.tl === 'slam' && tm.cd <= 0 && ((tm.wasDash && !dashing) || (tm.wasAir && !air))) {
      tm.cd = v.cd; if (mech.tail) mech.tail.sweepT = 1;
      try { g.explode(p.x, p.z, v.r, v.dmg * p.dmgMul(), 0, { noFx: true }); } catch (e) { report('tailfx:blast', e); /* nobody near */ }
      fx.ring(p.x, p.z, 0.4, v.r, 0.28, col(), 3); fx.dust(p.x, p.z, 8, 0.5, 3); g.audio.play('land', { vol: 0.6 });
    } else if (T.tl === 'veil' && dashing && !tm.wasDash) {
      g.zones.add({ x: p.x, z: p.z, r: v.r, t: v.slow + 0.8, type: 'slow' }); fx.smoke(p.x, 1, p.z, 5, 0.9);
    } else if (T.tl === 'mend' && p.sinceHit > v.quiet && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * v.rate * dt);
    } else if (T.tl === 'gun' && ctl) {
      tm.gunT -= dt;
      if (tm.gunT <= 0) { let best = null, bd = v.range; for (const e of g.enemies) { if (!e.alive || e.untargetable) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd && behind(p, e)) { bd = d; best = e; } }
        if (best) { tm.gunT = 1 / v.rate; const a = Math.atan2(best.x - p.x, best.z - p.z), ox = p.x - Math.sin(p.aim) * 1.4, oz = p.z - Math.cos(p.aim) * 1.4;
          g.proj.spawn({ team: 0, kind: 'bullet', x: ox, y: 1.5 + (p.gy || 0), z: oz, ang: a, speed: 38, life: 0.55, dmg: v.dmg * p.dmgMul(), wid: 0.14, len: 0.5, r: 0.2, color: col() }); if (mech.tail) mech.tail.sweepT = Math.max(mech.tail.sweepT || 0, 0.15); g.audio.play('auto', { vol: 0.25, pitch: 1.5 }); }
        else tm.gunT = 0.2; }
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
  tm.wasDash = dashing; tm.wasAir = air;
}
