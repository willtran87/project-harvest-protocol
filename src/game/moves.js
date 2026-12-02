// @ts-check
// Signature moves. Every kind of hostile has one large attack that is drawn on the ground before it lands
// (see telegraph.js for the shapes), a wind-up pose and sound, and a punish window afterwards.
// Elites chain a second, larger move. Bosses run arena-scale attacks that reshape the level.
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { tele } from './telegraph.js';
import { impact } from './drops.js';
import { bossRun, kitTick } from './bosskit.js';
import { stageOf } from './bossstage.js';
import { ink } from './marks.js';
import { TOUGH, liftOf } from '../data/tough.js';

const war = () => Theme.idx === 1;
const say = (g, e, a, b, cls = 'warn') => g.floatText(e.x, 4.2, e.z, war() ? b : a, cls);
const cam = (g, k, t) => { if (g.camPull) g.camPull(k, t); };

// Break whatever stands in a circle. Uses the destruction system when it is there.
export function wreck(g, x, z, r, dmg = 400) {
  if (g.wreckArea) { g.wreckArea(x, z, r, dmg); return; } // (wreckArea itself ignores blasts that happen up on a deck)
  const obs = g.world && g.world.obstacles; if (!obs) return;
  for (const o of obs) if (o.alive && o.hp !== undefined && Math.abs(o.x - x) < o.hx + r && Math.abs(o.z - z) < o.hz + r) g.damageObstacle(o, dmg);
}

const inCircle = (x, z, r) => (t) => Math.hypot(t.x - x, t.z - z) < r + t.radius * 0.4;
const inLane = (x, z, a, len, wid) => { const sx = Math.sin(a), sz = Math.cos(a); return (t) => { const dx = t.x - x, dz = t.z - z, u = dx * sx + dz * sz, v = dx * sz - dz * sx; return u > -0.4 && u < len && Math.abs(v) < wid / 2 + t.radius * 0.4; }; };
const inCone = (x, z, a, r, half) => (t) => { const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz); return d < r + t.radius * 0.4 && (d < 1 || Math.abs(angDiff(a, Math.atan2(dx, dz))) < half + 0.06); };

// Hurt everything on the player's side that the test says is inside. Returns how many were hit.
function strike(g, src, dmg, test, push = 0, px, pz, skip) {
  let n = 0;
  const sy = src.gy !== undefined ? src.gy : g.levelAt ? g.levelAt(src.x, src.z) : 0;
  for (const t of g.allyTargets) {
    if (!t.alive || t.untargetable || (skip && skip.has(t)) || !test(t)) continue;
    if (!t.riding && Math.abs((t.gy || 0) - sy) > 2.2) continue; // up on a deck (or under one): out of reach. Someone riding a ferry, lift or truck is never out of reach: a ride is not cover
    let dx = px, dz = pz;
    if (dx === undefined) { dx = t.x - src.x; dz = t.z - src.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; }
    g.damage(t, dmg * (src.dmgMul || 1) * (src.weakT > 0 ? 0.6 : 1), { x: t.x, z: t.z, y: 1.5, dx, dz, kind: 'ram', from: src });
    if (push && t.isPlayer) { t.vx += dx * push; t.vz += dz * push; }
    if (skip) skip.add(t);
    n++;
  }
  return n;
}

// ---------------------------------------------------------------------------------------------
// Scheduled strikes: a marked shape that lands after its countdown, whoever is still around to see it.
function sched(g, o) { (g._strikes || (g._strikes = [])).push(o); const T = tele(g); o.h = o.shape === 'c' ? T.circle(o.x, o.z, o.r, o.t, o.kind || 'blast', o.keep ? null : o.src) : o.shape === 'l' ? T.lane(o.x, o.z, o.a, o.len, o.wid, o.t, o.kind || 'rush', o.keep ? null : o.src) : T.cone(o.x, o.z, o.a, o.r, o.half, o.t, o.kind || 'sweep', o.keep ? null : o.src); return o; }
function land(g, o) {
  const fx = g.fx, src = o.src || { x: o.x, z: o.z, dmgMul: o.mul || 1 }, c = war() ? 0xff4030 : 0xff8ab8;
  if (o.shape === 'c') {
    if (o.boom) g.explode(o.x, o.z, o.r, o.dmg * (src.dmgMul || 1), 1, { silent: o.quiet, top: true }); // it falls from above: it lands on a deck, not under it
    else { strike(g, { x: o.x, z: o.z, dmgMul: src.dmgMul, weakT: src.weakT }, o.dmg, inCircle(o.x, o.z, o.r), o.push || 0); fx.ring(o.x, o.z, o.r * 0.3, o.r, 0.3, c, 2); fx.dust(o.x, o.z, 8, 0.6, o.r); fx.splat(o.x, o.z, o.r * 0.4); }
    if (o.wreck) wreck(g, o.x, o.z, o.r, o.wreck);
    if (o.pit && g.level && g.level.crater) g.level.crater(o.x, o.z, o.r);
  } else if (o.shape === 'l') {
    const sx = Math.sin(o.a), sz = Math.cos(o.a);
    strike(g, src, o.dmg, inLane(o.x, o.z, o.a, o.len, o.wid), o.push || 0, sx, sz);
    for (let u = o.wid * 0.4; u < o.len; u += o.wid * 0.7) { const x = o.x + sx * u, z = o.z + sz * u; fx.dust(x, z, 3, 0.6, o.wid * 0.5); if (o.wreck) wreck(g, x, z, o.wid * 0.5, o.wreck); if (o.zone && Math.random() < 0.5) g.zones.add({ x, z, r: o.wid * 0.4, t: o.zone.t, type: o.zone.type, dmg: o.zone.dmg ? o.zone.dmg * (o.zone.scaled ? 1 : (src && src.dmgMul) || g.dmgMul || 1) : 0, team: 1 }); if (Math.random() < 0.6) fx.splat(x, z, o.wid * 0.25); }
    fx.beam(o.x, 0.8, o.z, o.x + sx * o.len, 0.8, o.z + sz * o.len, c, o.wid * 0.25, 0.25, 2.2);
  } else {
    strike(g, src, o.dmg, inCone(o.x, o.z, o.a, o.r, o.half), o.push || 0);
    for (let i = 0; i < 10; i++) { const a = o.a + rand(-o.half, o.half), d = rand(o.r * 0.2, o.r); const x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; fx.dust(x, z, 2, 0.5, 1.5); if (o.wreck && i % 2 === 0) wreck(g, x, z, 2.4, o.wreck); }
  }
  if (o.zone && o.shape !== 'l') g.zones.add({ x: o.x, z: o.z, r: o.zr || o.r * 0.75, t: o.zone.t, type: o.zone.type, dmg: o.zone.dmg ? o.zone.dmg * (o.zone.scaled ? 1 : (src && src.dmgMul) || g.dmgMul || 1) : 0, team: 1 });
  if (o.shake) fx.shake(o.shake);
  if (o.sound) g.audio.play(o.sound, { vol: 0.6 });
  if (o.then) o.then(o);
}
// Called once a frame by the battle.
export function sigTick(g, dt) {
  for (const f of TICKS) f(g, dt);
  tele(g).update(dt);
  const L = g._strikes; if (!L) return;
  for (let i = L.length - 1; i >= 0; i--) {
    const o = L[i];
    if (o.src && o.src.alive === false && !o.keep) { o.h.cancel(); L.splice(i, 1); continue; }
    o.t -= dt;
    if (o.t <= 0) { L.splice(i, 1); if (g.state === 'play') land(g, o); }
  }
}

// ---------------------------------------------------------------------------------------------
// Wind-up pose: frames crouch and flare, small machines swell.
function wind(e, k = 1) {
  if (e.mech) { e.mech.dip = Math.max(e.mech.dip, 0.32 * k); e.mech.flash = Math.max(e.mech.flash || 0, 0.3); if (!(e.mech.emoT > 0.2)) e.mech.emote('roar', 0.5); }
  else e.pop = Math.max(e.pop || 0, 0.18 * k);
  e.tellT = Math.max(e.tellT, 0.1);
}
const face = (e, a) => { e.aim = e.heading = a; };
const hold = (e, dt) => e._move(dt, 0, 0);
const aimAt = (e, t) => Math.atan2(t.x - e.x, t.z - e.z);
const ready = (e) => e.state === 'fight' && !e.beam && e.burst <= 0;

// Each move: can(e, tgt, dist) -> may start; start(e, g, tgt, M); run(e, g, dt, tgt, M) -> true when finished.
// `cd` is the pause before the next one, `expose` the punish window after it.
const MOVES = {
  // Raider: crouches for a telegraphed lunge down a marked lane, then cleaves hard up close.
  grunt: {
    cd: [5.5, 8], expose: 1.05, can: (e, t, d) => e.los && d > 2.4 && d < 16,
    start(e, g, t, M) { M.a = Math.atan2(t.x + (t.vx || 0) * 0.35 - e.x, t.z + (t.vz || 0) * 0.35 - e.z); M.len = Math.min(13.5, Math.max(7.5, Math.hypot(t.x - e.x, t.z - e.z) + 2.8)); M.h = tele(g).lane(e.x, e.z, M.a, M.len, 2.8, 0.85, 'rush', e); g.audio.playAt('charge', e.x, e.z, { dur: 0.75, vol: 0.35 }); },
    run(e, g, dt, t, M) {
      face(e, M.a);
      if (M.t < 0.85) {
        wind(e, 1.15); hold(e, dt);
        if (M.t < 0.48) { const la = Math.atan2(t.x + (t.vx || 0) * 0.35 - e.x, t.z + (t.vz || 0) * 0.35 - e.z); M.a += clamp(angDiff(M.a, la), -2.4 * dt, 2.4 * dt); M.h.a = M.a; }
        M.h.x = e.x; M.h.z = e.z; return false;
      }
      if (!M.hit) { M.hit = new Set(); g.audio.playAt('dash', e.x, e.z, { vol: 0.55, pitch: 1.15 }); if (e.mech) { e.mech.swing(1); e.mech.swing(-1); } }
      const sx = Math.sin(M.a), sz = Math.cos(M.a);
      e.vx = sx * 27; e.vz = sz * 27; e.x += sx * 27 * dt; e.z += sz * 27 * dt; g.world.collide(e);
      M.go = (M.go || 0) + 27 * dt;
      if (Math.random() < dt * 35) g.fx.dust(e.x, e.z, 2, 0.5, 1.6);
      strike(g, e, 36, inCircle(e.x + sx * 0.9, e.z + sz * 0.9, e.radius + 1.5), 14, sx, sz, M.hit);
      if (M.go >= M.len) {
        e.vx = e.vz = 0;
        land(g, { shape: 'k', x: e.x, z: e.z, a: M.a, r: 4.2, half: 0.78, dmg: 28, push: 12, src: e, wreck: 110, shake: 0.18, sound: 'flak' });
        return true;
      }
      return false;
    },
  },
  // Breacher: lunges forward and sweeps a wide blast cone that shoves.
  flak: {
    cd: [6, 8.5], expose: 1.0, can: (e, t, d) => e.los && d < 12.5,
    start(e, g, t, M) { M.a = Math.atan2(t.x + (t.vx || 0) * 0.25 - e.x, t.z + (t.vz || 0) * 0.25 - e.z); M.h = tele(g).cone(e.x, e.z, M.a, 11.5, 0.72, 0.85, 'sweep', e); g.audio.playAt('charge', e.x, e.z, { dur: 0.75, vol: 0.38 }); },
    run(e, g, dt, t, M) {
      face(e, M.a);
      if (M.t < 0.85) {
        wind(e, 1.2);
        if (M.t < 0.42) { M.a += clamp(angDiff(M.a, aimAt(e, t)), -2.0 * dt, 2.0 * dt); M.h.a = M.a; }
        else e._move(dt, Math.sin(M.a), Math.cos(M.a), 1.35);
        M.h.x = e.x; M.h.z = e.z; return false;
      }
      land(g, { shape: 'k', x: e.x, z: e.z, a: M.a, r: 11.5, half: 0.72, dmg: 38, push: 14, src: e, wreck: 140, shake: 0.24, sound: 'flak' });
      if (e.mech) { e.mech.kick(1, 1.2); e.mech.kick(-1, 1.2); }
      e.kx -= Math.sin(M.a) * 6; e.kz -= Math.cos(M.a) * 6;
      return true;
    },
  },
  // Rolling mine: marks a short lane and sprints it; pops on contact, sits dizzy if it misses.
  rusher: {
    cd: [5, 7], expose: 1.4, can: (e, t, d) => e.los && d > 5 && d < 15,
    start(e, g, t, M) { M.a = aimAt(e, t); M.len = 15; M.h = tele(g).lane(e.x, e.z, M.a, M.len, 2.2, 0.7, 'rush', e); g.audio.play('beep', { pitch: 2.6, vol: 0.3 }); },
    run(e, g, dt, t, M) {
      face(e, M.a);
      if (M.t < 0.7) { wind(e); hold(e, dt); return false; }
      const sx = Math.sin(M.a), sz = Math.cos(M.a); e.vx = sx * 30; e.vz = sz * 30; e.x += sx * 30 * dt; e.z += sz * 30 * dt; g.world.collide(e);
      M.go = (M.go || 0) + 30 * dt;
      for (const p of g.allyTargets) if (p.alive && !p.untargetable && Math.hypot(p.x - e.x, p.z - e.z) < e.radius + p.radius + 0.3) { g.explode(e.x, e.z, 3.2, 26 * e.dmgMul, 1); e.hp = 0; e.die(true); return true; }
      if (M.go >= M.len) { e.vx = e.vz = 0; return true; }
      return false;
    },
  },
  // Lancer: an aim line that follows you and tightens, locks, then fires (elites and banner leaders project a tri-beam fan).
  sniper: {
    cd: [6.5, 9], expose: 1.4, can: (e, t, d) => e.los && d > 9,
    start(e, g, t, M) {
      M.a = aimAt(e, t); M.tri = !!(e.def.elite || e.isLead);
      M.h = tele(g).lane(e.x, e.z, M.a, 42, 3, 1.25, 'rush', e);
      if (M.tri) { M.hL = tele(g).lane(e.x, e.z, M.a - 0.25, 42, 2.2, 1.25, 'sweep', e); M.hR = tele(g).lane(e.x, e.z, M.a + 0.25, 42, 2.2, 1.25, 'sweep', e); }
      g.audio.playAt('charge', e.x, e.z, { dur: 1.15, vol: 0.45 });
      let best = null, bd = 18; for (const o of g.enemies) if (o.alive && o.def.ai === 'shield' && !o.mv) { const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < bd) { bd = d; best = o; } }
      if (best) { best.escort = e; best.escortT = 3.2; e.guard = best; e.guardT = 3.2; say(g, best, 'Covering!', 'SCREENING'); }
    },
    run(e, g, dt, t, M) {
      hold(e, dt);
      if (M.t < 1.25) {
        wind(e, 0.6);
        if (M.t < 0.9) M.a += clamp(angDiff(M.a, aimAt(e, t)), -2.6 * dt, 2.6 * dt);
        face(e, M.a);
        const w = 3 - 2.35 * Math.min(1, M.t / 0.9);
        M.h.x = e.x; M.h.z = e.z; M.h.a = M.a; M.h.wid = w;
        if (M.hL) { M.hL.x = e.x; M.hL.z = e.z; M.hL.a = M.a - 0.25; M.hL.wid = w * 0.75; }
        if (M.hR) { M.hR.x = e.x; M.hR.z = e.z; M.hR.a = M.a + 0.25; M.hR.wid = w * 0.75; }
        return false;
      }
      const angles = M.tri ? [M.a, M.a - 0.25, M.a + 0.25] : [M.a];
      for (let i = 0; i < angles.length; i++) {
        const a = angles[i], sx = Math.sin(a), sz = Math.cos(a);
        let len = Math.min(42, g.world.rayHit(e.x, e.z, sx, sz, 42));
        if (g.tactics && g.tactics.wallLen) len = g.tactics.wallLen(e.x, e.z, sx, sz, len);
        g.fx.beam(e.x, 1.6, e.z, e.x + sx * len, 1.6, e.z + sz * len, 0xffffff, i ? 0.2 : 0.3, 0.24, 3);
        g.fx.beam(e.x, 1.6, e.z, e.x + sx * len, 1.6, e.z + sz * len, war() ? 0xff4028 : 0xff7ab8, i ? 0.42 : 0.58, 0.32, 2.4);
        strike(g, e, i ? 34 : 44, inLane(e.x, e.z, a, len, i ? 0.95 : 1.1), 6, sx, sz);
        wreck(g, e.x + sx * len, e.z + sz * len, 1.2, 160);
      }
      g.audio.play('rail', { vol: 0.72 }); g.fx.shake(0.16); if (e.mech) { e.mech.kick(1, 1.5); e.mech.kick(-1, 1.5); }
      return true;
    },
  },
  // Siege frame: leaps onto a marked circle; the landing throws out a ring you have to dash through.
  heavy: {
    cd: [7.5, 10], expose: 1.6, can: (e, t, d) => d > 4.5 && d < 21,
    start(e, g, t, M) {
      const lx = t.x + (t.vx || 0) * 0.45, lz = t.z + (t.vz || 0) * 0.45;
      const d = Math.hypot(lx - e.x, lz - e.z) || 1, k = Math.min(1, 15.5 / d);
      M.x0 = e.x; M.z0 = e.z; M.tx = e.x + (lx - e.x) * k; M.tz = e.z + (lz - e.z) * k;
      M.h = tele(g).circle(M.tx, M.tz, 5.6, 1.05, 'blast', e); g.audio.playAt('charge', e.x, e.z, { dur: 0.4, vol: 0.4 }); cam(g, 0.25, 2.2);
    },
    run(e, g, dt, t, M) {
      const fx = g.fx;
      if (M.t < 0.4) { wind(e, 1.4); hold(e, dt); face(e, Math.atan2(M.tx - e.x, M.tz - e.z)); return false; }
      if (!M.up) { M.up = true; g.audio.play('jump', { vol: 0.7 }); fx.dust(e.x, e.z, 10, 0.6, 3); }
      if (M.t < 1.05) { const u = (M.t - 0.4) / 0.65; e.x = M.x0 + (M.tx - M.x0) * u; e.z = M.z0 + (M.tz - M.z0) * u; e.y = Math.sin(Math.PI * u) * 5.5; e.vx = e.vz = 0; return false; }
      if (!M.down) {
        M.down = true; e.y = 0; g.world.collide(e);
        g.explode(e.x, e.z, 5.5, 46 * e.dmgMul, 1, { noFx: true }); wreck(g, e.x, e.z, 5.5, 500);
        impact(g, e.x, e.z, (e.radius || 1) * 1.5, { noShake: true, quiet: true }); // the shared landing: ring, dust and scorch (drops.js)
        fx.ring(e.x, e.z, 0.6, 5.5, 0.3, war() ? 0xff4030 : 0xff8ab8, 2.4); fx.ring(e.x, e.z, 5.5, 11.5, 0.55, war() ? 0xffb02a : 0xffffff, 2); fx.dust(e.x, e.z, 16, 0.7, 6); fx.shake(0.45); fx.splat(e.x, e.z, 2);
        g.audio.play('land'); g.audio.play('rumble', { vol: 0.5 }); if (g.level && g.level.crater) g.level.crater(e.x, e.z, 4);
        if (e.mech && e.mech.walker) e.mech.walker.reset(e.mech.root);
        M.wave = 0; M.hit = new Set();
      }
      // the shock ring travels outward; being mid-dash carries you through it
      M.wave += dt; const r = 5.5 + (M.wave / 0.55) * 6; hold(e, dt);
      strike(g, e, 18, (p) => Math.abs(Math.hypot(p.x - e.x, p.z - e.z) - r) < 1 && !(p.dashT > 0), 9, undefined, undefined, M.hit);
      return M.wave >= 0.55;
    },
  },
  // Mortar frame: elites walk a line through you; non-elites bracket twin flanking corridors around you.
  artillery: {
    cd: [7.5, 10], expose: 1.2, can: (e, t, d) => d > 9,
    start(e, g, t, M) {
      const a = aimAt(e, t), d = Math.hypot(t.x - e.x, t.z - e.z), sx = Math.sin(a), sz = Math.cos(a), rx = sz, rz = -sx;
      if (e.def.elite) {
        for (let i = 0; i < 6; i++) { const u = d - 9 + i * 4.2; sched(g, { shape: 'c', x: e.x + sx * u, z: e.z + sz * u, r: 3.4, t: 0.92 + i * 0.2, dmg: 31, boom: true, wreck: 200, src: e, keep: true }); }
        for (const s of [-1, 1]) sched(g, { shape: 'c', x: t.x + (t.vx || 0) * 0.5 + rx * s * 4.2, z: t.z + (t.vz || 0) * 0.5 + rz * s * 4.2, r: 3.1, t: 1.15, dmg: 28, boom: true, wreck: 160, src: e, keep: true });
      } else {
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
          const u = d - 4.2 + i * 4.3;
          sched(g, { shape: 'c', x: e.x + sx * u + rx * s * 4.6, z: e.z + sz * u + rz * s * 4.6, r: 3.1, t: 0.94 + i * 0.18 + (s > 0 ? 0.06 : 0), dmg: 29, boom: true, wreck: 180, src: e, keep: true });
        }
        sched(g, { shape: 'c', x: e.x + sx * (d + 5.2), z: e.z + sz * (d + 5.2), r: 3.2, t: 1.32, dmg: 30, boom: true, wreck: 180, src: e, keep: true });
      }
      g.audio.play('mortar'); if (e.mech) e.mech.backFire(1.2);
    },
    run(e, g, dt, t, M) { hold(e, dt); if (M.t < 0.5) wind(e); return M.t > 1.2; },
  },
  // Grenadier: elites punish your track and ring-centre; non-elites herd your flanks or encircle around you with an open middle.
  bomber: {
    cd: [6.5, 9], expose: 1.15, can: (e, t, d) => d < 26,
    start(e, g, t, M) {
      e._bMode = !e._bMode;
      const sp = Math.hypot(t.vx || 0, t.vz || 0), el = !!e.def.elite, zed = el ? { type: 'slow', t: 4.5 } : null;
      if (e._bMode && sp > 1.2) {
        const ux = (t.vx || 0) / sp, uz = (t.vz || 0) / sp, rx = -uz, rz = ux;
        if (el) {
          for (let i = 0; i < 7; i++) {
            const lat = (i % 2 ? 1 : -1) * 1.4, u = -1.5 + i * 3.3;
            sched(g, { shape: 'c', x: t.x + ux * u + rx * lat, z: t.z + uz * u + rz * lat, r: 3.0, t: 0.92 + i * 0.13, dmg: 27, boom: true, wreck: 160, src: e, keep: true, zone: zed });
          }
        } else {
          for (let i = 0; i < 4; i++) {
            const lat = (i % 2 ? 1 : -1) * 4.1, u = 0.6 + (i >> 1) * 4.4;
            sched(g, { shape: 'c', x: t.x + ux * u + rx * lat, z: t.z + uz * u + rz * lat, r: 2.8, t: 0.94 + i * 0.11, dmg: 26, boom: true, wreck: 150, src: e, keep: true });
          }
          sched(g, { shape: 'c', x: t.x + ux * 8.6, z: t.z + uz * 8.6, r: 2.9, t: 1.28, dmg: 27, boom: true, wreck: 150, src: e, keep: true });
        }
      } else {
        const cx = el ? t.x + (t.vx || 0) * 0.45 : t.x, cz = el ? t.z + (t.vz || 0) * 0.45 : t.z, n = el ? 8 : 6, gap = (Math.random() * n) | 0, r0 = el ? 4.5 : 4.6;
        for (let i = 0; i < n; i++) {
          if (i === gap) continue;
          const a = (i / n) * 6.283;
          sched(g, { shape: 'c', x: cx + Math.cos(a) * r0, z: cz + Math.sin(a) * r0, r: 2.9, t: 0.95 + i * 0.06, dmg: 26, boom: true, wreck: 150, src: e, keep: true, zone: zed });
        }
        if (el) sched(g, { shape: 'c', x: cx, z: cz, r: 3.2, t: 1.28, dmg: 29, boom: true, wreck: 180, src: e, keep: true, zone: zed });
      }
      g.audio.play('mortar', { pitch: 1.3 }); if (e.mech) { e.mech.swing(1); e.mech.swing(-1); }
    },
    run(e, g, dt, t, M) { hold(e, dt); if (M.t < 0.5) wind(e); return M.t > 1.1; },
  },
  // Scout drone: marks a strafing run, then flies it with guns down.
  drone: {
    cd: [7, 10], expose: 0.8, can: (e, t, d) => d > 6 && d < 16,
    start(e, g, t, M) { M.a = aimAt(e, t); M.len = 18; M.h = tele(g).lane(e.x, e.z, M.a, M.len, 3.0, 0.75, 'rush', e); g.audio.play('beep', { pitch: 2, vol: 0.25 }); },
    run(e, g, dt, t, M) {
      face(e, M.a);
      if (M.t < 0.75) { wind(e); hold(e, dt); return false; }
      const sx = Math.sin(M.a), sz = Math.cos(M.a); e.vx = sx * 24; e.vz = sz * 24; e.x += sx * 24 * dt; e.z += sz * 24 * dt; M.go = (M.go || 0) + 24 * dt;
      M.st = (M.st || 0) - dt;
      if (M.st <= 0) { M.st = 0.09; strike(g, e, 9, inCircle(e.x, e.z, 1.6), 0); g.fx.dust(e.x, e.z, 1, 0.4, 1); g.fx.sparks(e.x, 0.4, e.z, 2, e.shotColor, 5); if ((M.sn = (M.sn || 0) + 1) % 3 === 0) g.audio.play('eshot', { vol: 0.3, pitch: 1.6 }); }
      return M.go >= M.len;
    },
  },
  // Swarmer: marks a spot and dives on it.
  swarm: {
    cd: [4, 7], expose: 0, can: (e, t, d) => d < 8 && d > 2,
    start(e, g, t, M) { M.x0 = e.x; M.z0 = e.z; M.tx = t.x; M.tz = t.z; M.h = tele(g).circle(M.tx, M.tz, 1.7, 0.6, 'blast', e); },
    run(e, g, dt, t, M) {
      if (M.t < 0.25) { wind(e); hold(e, dt); return false; }
      if (M.t < 0.6) { const u = (M.t - 0.25) / 0.35; e.x = M.x0 + (M.tx - M.x0) * u; e.z = M.z0 + (M.tz - M.z0) * u; return false; }
      g.explode(e.x, e.z, 1.7, 9 * e.dmgMul, 1, { silent: true }); e.hp = 0; e.die(true); return true;
    },
  },
  // Sentry turret: shows the arc, then drags a beam across it.
  turret: {
    cd: [7, 9.5], expose: 1.5, can: (e, t, d) => e.los && d < 24,
    start(e, g, t, M) { M.c = aimAt(e, t); M.dir = e.strafe; M.h = tele(g).cone(e.x, e.z, M.c, 22, 0.7, 0.9, 'sweep', e); g.audio.playAt('charge', e.x, e.z, { dur: 0.9, vol: 0.4 }); },
    run(e, g, dt, t, M) {
      if (M.t < 0.9) { wind(e); e.aim = M.c - M.dir * 0.7; return false; }
      const u = (M.t - 0.9) / 1.5, a = M.c + M.dir * (-0.7 + 1.4 * u), sx = Math.sin(a), sz = Math.cos(a); e.aim = a;
      const len = Math.min(22, g.world.rayHit(e.x, e.z, sx, sz, 22));
      g.fx.beam(e.x, 1.5, e.z, e.x + sx * len, 1.5, e.z + sz * len, war() ? 0xff3020 : 0xff8ab8, 0.16, 0.06, 3);
      M.st = (M.st || 0) - dt;
      if (M.st <= 0) { M.st = 0.12; strike(g, e, 9, inLane(e.x, e.z, a, len, 1.1), 0, sx, sz); g.fx.sparks(e.x + sx * len, 1, e.z + sz * len, 2, 0xffd27a, 5); }
      return u >= 1;
    },
  },
  // Bulwark: a wall-wide front is marked, then the tray charges across it, shoving and slowing on impact.
  shield: {
    cd: [6.5, 9], expose: 1.35, can: (e, t, d) => e.los && d > 2.8 && d < 15.5 && !(e.slot && e.squad && !e.squad.broken && (e.slot.role === 'wall' || e.slot.role === 'guard')),
    start(e, g, t, M) { M.a = Math.atan2(t.x + (t.vx || 0) * 0.3 - e.x, t.z + (t.vz || 0) * 0.3 - e.z); M.h = tele(g).wall(e.x, e.z, M.a, 15, 7.2, 0.9, e); g.audio.play('shield', { vol: 0.6 }); g.audio.playAt('charge', e.x, e.z, { dur: 0.8, vol: 0.3 }); },
    run(e, g, dt, t, M) {
      face(e, M.a);
      if (M.t < 0.9) {
        wind(e, 1.25); hold(e, dt);
        if (M.t < 0.42) { M.a += clamp(angDiff(M.a, aimAt(e, t)), -1.8 * dt, 1.8 * dt); M.h.a = M.a; }
        M.h.x = e.x; M.h.z = e.z; return false;
      }
      if (!M.hit) { M.hit = new Set(); M.front = tele(g).wall(e.x, e.z, M.a, 2.6, 7.2, 1.0, e); M.front.full = true; g.audio.play('dash', { vol: 0.65, pitch: 0.7 }); }
      const sx = Math.sin(M.a), sz = Math.cos(M.a); e.vx = sx * 16.5; e.vz = sz * 16.5; e.x += sx * 16.5 * dt; e.z += sz * 16.5 * dt; g.world.collide(e);
      M.front.x = e.x; M.front.z = e.z;
      if (strike(g, e, 36, inLane(e.x, e.z, M.a, 2.6, 7.2), 18, sx, sz, M.hit) > 0 && g.player && M.hit.has(g.player)) g.player.slowT = Math.max(g.player.slowT || 0, 1.8);
      M.st = (M.st || 0) - dt; if (M.st <= 0) { M.st = 0.1; wreck(g, e.x + sx * 1.5, e.z + sz * 1.5, 3.4, 220); g.fx.dust(e.x - sz * rand(-3, 3), e.z + sx * rand(-3, 3), 2, 0.5, 2); }
      if (M.t > 1.85) { M.front.cancel(); e.vx = e.vz = 0; return true; }
      return false;
    },
  },
  // Purifier: a cone that rotates across you.
  flamer: {
    cd: [8, 11], expose: 1.3, can: (e, t, d) => d < 12 && e.los,
    start(e, g, t, M) { M.dir = e.strafe; M.sw = e.def.elite ? 3.1 : 0.95; M.c = aimAt(e, t); M.a = M.c - M.dir * M.sw; M.h = tele(g).cone(e.x, e.z, M.a, 10.5, 0.4, 0.85, 'sweep', e); M.arc = tele(g).cone(e.x, e.z, M.c, 10.5, Math.min(3.1, M.sw + 0.4), 0.85, 'sweep', e); g.audio.play('vent', { vol: 0.4, pitch: 1.4 }); },
    run(e, g, dt, t, M) {
      hold(e, dt);
      if (M.t < 0.85) { wind(e); face(e, M.a); M.h.x = M.arc.x = e.x; M.h.z = M.arc.z = e.z; return false; }
      if (!M.front) { M.front = tele(g).cone(e.x, e.z, M.a, 10.5, 0.4, 1.6, 'sweep', e); M.front.full = true; g.audio.play('flame', { vol: 0.5 }); }
      const u = (M.t - 0.85) / 1.6, a = M.c + M.dir * M.sw * (-1 + 2 * u); face(e, a); M.front.a = a; M.front.x = e.x; M.front.z = e.z;
      M.st = (M.st || 0) - dt; if (M.st <= 0) { M.st = 0.13; e.shoot(a + rand(-0.3, 0.3), { kind: 'flame', dmg: 12, speed: 15, life: 0.7, r: 0.6, color: war() ? 0xff7a2a : 0xffc2dc }); }
      if (u >= 1) { M.front.cancel(); return true; }
      return false;
    },
  },
  // Fabricator: a mending circle. Break the channel (hurt it enough, or stun it) or drag its friends out.
  medic: {
    cd: [10, 13], expose: 1.0, can: (e, t, d, g) => { let n = 0; for (const o of g.enemies) if (o !== e && o.alive && !o.def.fly && Math.hypot(o.x - e.x, o.z - e.z) < 12) n++; return n >= 1; },
    start(e, g, t, M) {
      M.h = tele(g).circle(e.x, e.z, 6.5, 5, 'heal', e); M.hp0 = e.hp; say(g, e, 'Tea time!', 'REPAIR FIELD', war() ? 'grim' : 'cozy'); g.audio.play('chime', { vol: 0.5 });
      for (const o of g.enemies) if (o.alive && o.def.ai === 'heavy' && Math.hypot(o.x - e.x, o.z - e.z) < 18) { o.chainT = 5.2; o.chain = e; }
    },
    run(e, g, dt, t, M) {
      hold(e, dt); M.h.x = e.x; M.h.z = e.z;
      if (e.hp < M.hp0 - e.maxHp * 0.22) { // channel broken
        M.h.cancel(); e.exposeBonus = 1.6; say(g, e, 'Spilled!', 'LINK SEVERED'); g.fx.ring(e.x, e.z, 6.5, 0.5, 0.3, 0xffffff, 2); g.audio.play('crit', { vol: 0.6 });
        for (const o of g.enemies) if (o.chain === e) { o.chainT = 0; o.chain = null; o.markT = Math.max(o.markT || 0, 3); }
        return true;
      }
      M.st = (M.st || 0) - dt;
      if (M.st <= 0) {
        M.st = 0.5;
        for (const o of g.enemies) {
          if (!o.alive || o === e) continue; const d = Math.hypot(o.x - e.x, o.z - e.z);
          if (d < 6.5 + o.radius * 0.4) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * (o.isBoss ? 0.008 : 0.035)); g.fx.glow.spawn(o.x, 2.4, o.z, 0, 1.4, 0, 0.6, 0.2, 0.04, 0xffffff, war() ? 0x3aff8a : 0x9ae8b0, 0, 0, 0, 2); if (e.def.elite) o.chainT = Math.max(o.chainT || 0, 1); }
          if (o.chain === e) g.fx.beam(e.x, 2, e.z, o.x, 2.4, o.z, war() ? 0x3aff8a : 0x9ae8b0, 0.08, 0.5, 2);
        }
      }
      return M.t > 5;
    },
  },
  // Ram frame: a long lane, then it goes down it through everything. Hitting a wall leaves it stunned.
  charger: {
    cd: [5, 7.5], expose: 1.3, can: (e, t, d) => e.los && d > 5.5 && d < 30,
    start(e, g, t, M) {
      M.a = Math.atan2(t.x + (t.vx || 0) * 0.38 - e.x, t.z + (t.vz || 0) * 0.38 - e.z); M.len = 28; M.h = tele(g).lane(e.x, e.z, M.a, M.len, 4.0, 0.95, 'rush', e); g.audio.playAt('charge', e.x, e.z, { dur: 0.9, vol: 0.5 }); cam(g, 0.2, 2);
      if (!M.partner) for (const o of g.enemies) if (o !== e && o.alive && o.def.ai === 'charger' && !o.mv && !(o.exposeT > 0) && ready(o) && Math.hypot(o.x - e.x, o.z - e.z) < 32) { begin(o, g, t, 'charger', { partner: true }); say(g, o, 'Together!', 'PINCER'); break; } // two chargers cross
    },
    run(e, g, dt, t, M) {
      face(e, M.a);
      if (M.t < 0.95) { wind(e, 1.3); hold(e, dt); if (M.t < 0.62) { const la = Math.atan2(t.x + (t.vx || 0) * 0.35 - e.x, t.z + (t.vz || 0) * 0.35 - e.z); M.a += clamp(angDiff(M.a, la), -1.6 * dt, 1.6 * dt); M.h.a = M.a; } M.h.x = e.x; M.h.z = e.z; return false; }
      if (!M.hit) { M.hit = new Set(); g.audio.play('dash', { vol: 0.8 }); }
      const sx = Math.sin(M.a), sz = Math.cos(M.a), ox = e.x, oz = e.z;
      wreck(g, e.x + sx * 1.2, e.z + sz * 1.2, e.radius + 1.3, 900);
      e.x += sx * 34 * dt; e.z += sz * 34 * dt; e.vx = sx * 34; e.vz = sz * 34; const hit = g.world.collide(e); M.go = (M.go || 0) + 34 * dt;
      if (Math.random() < dt * 40) { g.fx.dust(e.x, e.z, 2, 0.6, 2); g.fx.skid(e.x, e.z, M.a, 0.3, 1.2); }
      strike(g, e, 48, inCircle(e.x, e.z, e.radius + 1.35), 22, sx, sz, M.hit);
      if (hit && Math.hypot(e.x - ox, e.z - oz) < 32 * dt * 0.45) { e.exposeBonus = 1.2; g.fx.dust(e.x, e.z, 12, 0.7, 4); g.fx.shake(0.3); g.audio.play('land', { vol: 0.6 }); say(g, e, 'Bonk!', 'IMPACT'); e.vx = e.vz = 0; return true; }
      if (M.go >= M.len) { e.vx = e.vz = 0; return true; }
      return false;
    },
  },
  // Phantom: three marked spots; it blinks to each and pops.
  blinker: {
    cd: [8, 11], expose: 1.5, can: (e, t, d) => d < 20,
    start(e, g, t, M) { M.pts = []; const a0 = rand(6.283); for (let i = 0; i < 3; i++) { const a = a0 + i * 2.1, p = { x: t.x + Math.cos(a) * 4, z: t.z + Math.sin(a) * 4, t: 0.75 + i * 0.45 }; M.pts.push(p); tele(g).circle(p.x, p.z, 3.7, p.t, 'blast', e); } M.i = 0; g.audio.play('beep', { pitch: 1.8, vol: 0.3 }); },
    run(e, g, dt, t, M) {
      hold(e, dt); wind(e, 0.5);
      const p = M.pts[M.i];
      if (M.t >= p.t) { g.fx.sparks(e.x, 1.5, e.z, 8, e.shotColor, 8); e.x = p.x; e.z = p.z; g.world.collide(e); g.explode(e.x, e.z, 3.7, 23 * e.dmgMul, 1); if (e.mech && e.mech.walker) e.mech.walker.reset(e.mech.root); M.i++; }
      return M.i >= 3;
    },
  },
  // Carrier: marks drop zones; a swarmer lands hard in each.
  carrier: {
    cd: [10, 13], expose: 1.0, can: (e, t, d) => d < 26,
    start(e, g, t, M) {
      const n = e.def.elite ? 7 : 4, a0 = rand(6.283);
      for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.283, r = i % 2 ? 5.5 : 3.5; sched(g, { shape: 'c', x: t.x + Math.cos(a) * r, z: t.z + Math.sin(a) * r, r: 2.6, t: 1.2 + i * 0.15, dmg: 18, src: e, sound: 'land', then: (o) => g.pending.push({ t: 0.01, type: 'swarm', x: o.x, z: o.z, opts: { noDrop: true, handler: e } }) }); }
      say(g, e, 'Chicks, go!', 'LAUNCHING'); g.audio.play('spawn'); if (e.mech) e.mech.backFire(1.2);
    },
    run(e, g, dt, t, M) { hold(e, dt); if (M.t < 0.6) wind(e); return M.t > 1.0; },
  },
};

// ---------------------------------------------------------------------------------------------
// Lobbed answers to cover. A hostile that has had no line to its target for `wait` seconds throws something over whatever is
// in the way, so nothing low is a place to stand for ever. Always marked first: the landing circle is drawn when the wind-up
// begins and fills for wind + T seconds (never less than 1.2), it does not follow you, and one step takes you out of it.
// A toss is a marked move like any other: it takes a place in the big-move budget and starts on its own beat.
// What stops one (combat.js lobPath): anything taller than `over` on the line, and every roof. So a tall building is still
// cover, indoors is still cover, and so is the underside of a bridge deck (the shell lands on the deck).
// n = shells in a row across your line (elites throw one more), r = each circle's radius, dmg = at tier 0 at the centre.
// The blast itself is 1.1 short of the circle (a blast reaches the edge of a frame; a mark is read from the middle of it),
// so a frame whose centre is outside the circle when it fills takes nothing.
// Measured (two of a kind behind a low wall, 40 s, tier 0): standing still costs 0.6 to 2.3 hull a second per thrower;
// stepping out of every mark costs nothing. Their ordinary gunfire was trimmed by 1 to 2% to pay for it (enemies.js).
export const TOSS = {
  grunt: { wait: 3, min: 4, max: 19, n: 1, r: 2.3, wind: 0.45, T: 0.8, dmg: 15, h: 5, over: 3.7, cd: [4.5, 6.5] }, // a small charge over the wall
  flak: { wait: 3.5, min: 4, max: 15, n: 3, gap: 2.6, r: 1.8, wind: 0.5, T: 0.75, dmg: 10, h: 4, over: 3.7, cd: [5.5, 7.5] }, // its burst, arced: three small ones in a row
  heavy: { wait: 4, min: 7, max: 26, n: 1, r: 4.2, wind: 0.7, T: 1.25, dmg: 34, h: 7, over: 8, cd: [7, 9], shake: 0.25 }, // one slow, big shell that clears all but towers
  shield: { wait: 4.0, min: 4, max: 15, n: 1, r: 2.7, wind: 0.5, T: 0.8, dmg: 12, h: 4.5, over: 3.7, cd: [5.5, 7.5], zone: { type: 'snare', t: 3.2 } }, // a sticky pot: snares where it lands
  flamer: { wait: 3.5, min: 4, max: 15, n: 1, r: 2.7, wind: 0.5, T: 0.85, dmg: 9, h: 5, over: 3.7, cd: [6, 8], zone: { type: 'burn', t: 3, dmg: 12 } }, // a bottle of what it sprays: burns where it lands
  turret: { wait: 4, min: 6, max: 24, n: 1, r: 2.6, wind: 0.6, T: 1.1, dmg: 16, h: 6.5, over: 8, cd: [5, 7] }, // it cannot walk round: it has a mortar tube instead
  a_wall: { wait: 4.5, min: 4, max: 14, n: 2, gap: 3.4, r: 2.2, wind: 0.5, T: 0.8, dmg: 12, h: 4.5, over: 3.7, cd: [6, 8] }, // the pair throw one each
  a_hook: { wait: 4, min: 5, max: 18, n: 1, r: 2.8, wind: 0.6, T: 0.9, dmg: 16, h: 5.5, over: 3.7, cd: [6, 8] },
  a_tether: { wait: 3.5, min: 4, max: 17, n: 1, r: 2.6, wind: 0.5, T: 0.85, dmg: 10, h: 5, over: 3.7, cd: [5.5, 7.5], zone: { type: 'snare', t: 4 } },
};
const tossClear = (e, g, t, TS) => !t.covered && !t.riding && !!g.proj && g.proj.lobClear(e.x, e.z, t.x, t.z, TS.over);
MOVES.toss = {
  cd: [5, 7], expose: 0,
  start(e, g, t, M) {
    const TS = (M.ts = TOSS[e.def.ai]), el = !!e.def.elite, n = TS.n + (el ? 1 : 0), r = TS.r * (el ? 1.15 : 1), gap = TS.gap || r * 1.7;
    M.a = aimAt(e, t); M.pts = [];
    const sx = Math.sin(M.a), sz = Math.cos(M.a), px = Math.cos(M.a), pz = -Math.sin(M.a), s0 = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      let x, z;
      if (el) {
        const off = (n % 2 ? Math.ceil(i / 2) * (i % 2 ? 1 : -1) : i - (n - 1) / 2) * gap * s0;
        x = t.x + px * off; z = t.z + pz * off;
      } else if (n === 1) {
        const fl = r + 1.55;
        let cx = t.x + px * s0 * fl, cz = t.z + pz * s0 * fl;
        if (!g.world.inside(cx, cz) || !g.proj.lobClear(e.x, e.z, cx, cz, TS.over)) { cx = t.x - px * s0 * fl; cz = t.z - pz * s0 * fl; }
        if (!g.world.inside(cx, cz)) { cx = t.x + sx * fl; cz = t.z + sz * fl; }
        x = cx; z = cz;
      } else {
        const side = i === 0 ? -1 : i === 1 ? 1 : 0, fl = r + 1.55;
        let cx = t.x + px * side * fl * s0 + (side === 0 ? sx * (r + 1.7) : 0);
        let cz = t.z + pz * side * fl * s0 + (side === 0 ? sz * (r + 1.7) : 0);
        if (!g.world.inside(cx, cz)) { cx = t.x - sx * fl; cz = t.z - sz * fl; }
        x = cx; z = cz;
      }
      const T = TS.T + i * 0.12;
      M.pts.push({ x, z, r, T, h: tele(g).circle(x, z, r, TS.wind + T, 'blast', e) });
    }
    g.audio.playAt('charge', e.x, e.z, { dur: TS.wind, vol: 0.3 });
  },
  run(e, g, dt, t, M) {
    const TS = M.ts; face(e, M.a); hold(e, dt);
    if (M.t < TS.wind) { wind(e, 0.8); return false; }
    if (!M.thrown) {
      M.thrown = true;
      const x = e.x + Math.sin(M.a) * e.radius * 0.6, y = (e.mech ? 2.3 : 1.7) * (e.def.scale || 1) + (e.gy || 0), z = e.z + Math.cos(M.a) * e.radius * 0.6; // from the shoulder, over its own cover
      if (e.mech) e.mech.kick(1, 1);
      const dmg = TS.dmg * (e.dmgMul || 1) * (e.weakT > 0 ? 0.6 : 1);
      for (const p of M.pts) {
        p.h.owner = null; // in the air: it lands whatever becomes of the thrower
        const L = g.proj.lob({ team: 1, x0: x, y0: y, z0: z, x1: p.x, z1: p.z, T: p.T, dmg, aoe: p.r, hitR: Math.max(0.9, p.r - 1.1), height: TS.h, over: TS.over, mark: p.h, size: clamp(0.3 + p.r * 0.1, 0.4, 0.8), zone: TS.zone ? { ...TS.zone, dmg: TS.zone.dmg ? TS.zone.dmg * (e.dmgMul || 1) : undefined, r: p.r * 0.8, team: 1 } : null });
        if (!L) p.h.cancel(); p.h = null;
      }
      g.audio.playAt('mortar', e.x, e.z, { vol: 0.45 }); g.fx.smoke(x, y, z, 2, 0.4);
      if (TS.shake) g.fx.shake(TS.shake * 0.4);
    }
    return M.t > TS.wind + 0.25;
  },
};
// Budget and beat shared by every marked move: a few in flight round the player at most, never two starting together.
function mayStart(g) { let busy = 0, n = 0; for (const o of g.enemies) if (o.alive) { n++; if (o.mv) busy++; } return busy < MOVE.budget + (n >= MOVE.crowd ? 1 : 0) && g.time >= (g._mvNext || 0); }
// Called from sigMove each frame for a kind that can toss. True when it has just begun one.
function tossTick(e, g, dt, tgt, dist, active) {
  const TS = TOSS[e.def.ai];
  if (g.noToss) return false; // for tests: a battle with this set plays as it did before hostiles answered cover (tests/bot NOTOSS=1)
  if (e.tossCd > 0) e.tossCd -= dt;
  if (e.los || !active || e.blindT > 0) { if (e.los) e.noLosT = 0; return false; }
  if (dist > TS.min && dist < TS.max) e.noLosT = (e.noLosT || 0) + dt;
  if (!(e.noLosT >= TS.wait) || e.tossCd > 0 || !ready(e) || e.lockT > 0 || dist <= TS.min || dist >= TS.max) return false;
  if (!mayStart(g) || !tossClear(e, g, tgt, TS)) { e.noLosT = TS.wait - rand(0.4, 0.9); return false; } // no room in the budget, or something tall (or a roof) in the way: look again shortly
  g._mvNext = g.time + MOVE.gap;
  begin(e, g, tgt, 'toss');
  return true;
}

// Elites follow their move with something larger.
const NOVA = {
  start(e, g, t, M) { M.h = tele(g).circle(e.x, e.z, 8.5, 1.1, 'blast', e); g.audio.playAt('charge', e.x, e.z, { dur: 1.0, vol: 0.5 }); cam(g, 0.25, 2); },
  run(e, g, dt, t, M) {
    hold(e, dt); M.h.x = e.x; M.h.z = e.z;
    if (M.t < 1.1) { wind(e, 1.5); return false; }
    land(g, { shape: 'c', x: e.x, z: e.z, r: 8.5, dmg: 38, push: 14, src: e, wreck: 400, shake: 0.4, sound: 'explode' });
    g.fx.ring(e.x, e.z, 1, 8.5, 0.35, war() ? 0xffb02a : 0xffffff, 2.4);
    return true;
  },
};
const SECOND = { charger: 'again', heavy: 'again', sniper: 'again', drone: 'again', rusher: null, swarm: null, turret: null, bomber: 'again', artillery: 'again', carrier: 'again' };

function begin(e, g, tgt, key, extra) {
  const def = key === 'nova' ? NOVA : MOVES[key];
  const M = (e.mv = { key, def, t: 0, last: g.time, ...extra });
  def.start(e, g, tgt, M);
  if (e.beam) { e.beam.release(); e.beam = null; }
  e.state = 'fight'; e.burst = 0;
}
function finish(e, g, M, cut) {
  if (M.h && M.h.cancel && cut) M.h.cancel();
  if (M.front) M.front.cancel(); if (M.arc) M.arc.cancel();
  if (M.hL) M.hL.cancel(); if (M.hR) M.hR.cancel();
  if (M.h2) M.h2.cancel(); if (M.l1) M.l1.cancel(); if (M.l2) M.l2.cancel();
  e.mv = null; e.y = 0; e._mvBreak = false;
  if (M.key === 'toss') { // a toss is the answer to cover, not the kind's signature: no follow-up, no punish window, and its own pause
    if (cut && M.pts) for (const p of M.pts) if (p.h) p.h.cancel();
    e.tossCd = rand(M.ts.cd[0], M.ts.cd[1]) * (e.def.elite ? 0.8 : 1); e.noLosT = 0; return;
  }
  const base = MOVES[e.def.ai];
  if (!cut && e.alive && e.def.elite && !M.second && SECOND[e.def.ai] !== null) { // the larger follow-up
    const k = SECOND[e.def.ai] === 'again' ? e.def.ai : 'nova';
    e.chainN = (e.chainN || 0) + 1;
    if (k === 'nova' || e.chainN < (e.def.ai === 'heavy' ? 3 : 2)) { const tg = e._tgt; if (tg && tg.alive) { begin(e, g, tg, k, { second: k === 'nova' || e.chainN >= (e.def.ai === 'heavy' ? 2 : 1), partner: true }); return; } }
  }
  e.chainN = 0;
  e.mcd = (rand(base.cd[0], base.cd[1]) * MOVE.cd * (e.def.elite ? 0.8 : 1) * (e.isBoss || !(liftOf(e.rtype || e.type, e.def) > 1) ? 1 : TOUGH.moveGap)) / (e._leadRate || 1);
  const ex = cut ? 0 : base.expose + (e.exposeBonus || 0); e.exposeBonus = 0;
  if (ex > 0 && e.alive) { e.exposeT = ex; e.markT = Math.max(e.markT || 0, ex); if (e.mech) e.mech.slump(0.45); if (ex > 1.1) say(g, e, 'Open!', 'EXPOSED', war() ? 'grim' : 'cozy'); }
}

// How often marked moves come: `cd` scales every pause between them, `budget` is how many may be in flight at once,
// (one more once `crowd` hostiles are on the field), `gap` the least time between two starting.
export const MOVE = { cd: 0.44, budget: 6, crowd: 7, gap: 0.34 };

// ---------------------------------------------------------------------------------------------
// The back line's jobs (roles.js reads these; every number is a knob). Distances in metres, times in seconds, damage at tier 0
// before the kind's own multiplier (data/tough.js eases it like any other hit).
// Siege: the kind stops, takes `deploy` to set up (legs out, tube raised), then drops `n` shells a salvo on a marked area, one
// every `beat`; each shell has its own landing circle that fills for `warn` (never under 0.7). The first shell of a salvo is on
// where you stand, the rest fall anywhere within `area` of it: walk out of the ring and it is harmless. It packs up (`pack`) and
// moves when you come within `close`, and waits `again` before setting up somewhere else. `stay`: keeps shelling salvo after
// salvo (re-marking the area on you after `rest`) instead of moving after one. `over`: what its arc clears (roofs always stop it).
export const SIEGE = {
  artillery: { deploy: 1.2, pack: 0.85, close: 12, min: 13.5, range: 36, n: 5, beat: 0.85, rest: 1.7, warn: 1.0, r: 2.85, area: 4.2, dmg: 34, h: 9, over: 8, again: 2.2, stay: true, lead: 0.55 },
  bomber: { deploy: 0.6, pack: 0.45, close: 8.5, min: 9.5, range: 25, n: 5, beat: 0.52, rest: 0, warn: 0.92, r: 2.55, area: 3.1, dmg: 26, h: 6, over: 3.7, again: 1.2, stay: false, lead: 0.48 },
};
// Suppression: a gunner holding one of the FIRE turns (enemies.js FIRE.slots: total gunfire does not rise) rakes a lane instead of
// firing its ordinary shots. The lane is marked for `wind`, then live for `hold`; it turns after you at `turn` rad/s and stops
// at the first solid thing. Standing in it costs `d0` a tick at first, rising to `d1` after `ramp` seconds inside (it cools at
// `cool` times that rate once you are out). No shove, no slow, no stun. `cd`: pause before the same gunner does it again.
export const SUPPRESS = { kinds: { heavy: 1, turret: 1 }, wind: 0.8, hold: 3.3, len: 25, wid: 3.2, turn: 0.46, tick: 0.2, d0: 2.5, d1: 8.5, ramp: 2.2, cool: 1.5, min: 6.5, cd: [6.5, 9], first: [1.2, 3.8] };
// Lancer: the aim line starts `wid0` wide, follows you at `turn` rad/s and tightens to `wid1` over `aim` seconds; it stops
// following `lock` before the shot. Anything solid cuts the line (and the shot); out of sight for `lose` and the shot is
// given up. When you come within `close` it leaves for a new place about `relDist` away (not again within `relAgain`).
export const SNIPE = { aim: 1.1, lock: 0.3, wid0: 2.6, wid1: 0.7, turn: 2.5, len: 46, dmg: 42, hitW: 0.4, cd: [1.8, 2.6], range: 40, close: 11.5, lose: 0.45, relDist: 15, relT: 3.0, relAgain: 6.5 };
// spot: a spotter that has had you in sight for `lock` has you painted (a mark on you and a line back to it) until it is stopped,
//   stunned or loses sight for `hold`: siege salvos then come at `beat` times their usual interval and scatter `acc` as wide.
// jam: a jammer hides a patch of the minimap `r` across; the patch sits within `off` of the jammer, so it shows roughly where to look.
// decoy: every `every` it draws `n` false marks (radius `r`, lasting `T`) near you; they are drawn hollow and flickering, and nothing lands.
// back: a ranged or support member with you within `near` and not at least `clear` behind its squad's front line walks to
//   `behind` the line (decided every `think`, blended into its movement at weight `w`).
export const ROLE = {
  spot: { lock: 1.2, hold: 0.4, range: 28, beat: 0.7, acc: 0.3 },
  jam: { r: 15, off: 4.5, pulse: 1.4 },
  decoy: { every: [3.6, 5.2], n: 2, r: 2.6, T: 1.3, near: 4.5, range: 24 },
  back: { near: 10.5, clear: 2, behind: 6, think: 0.4, w: 0.85, say: 9 },
};

// Called from Enemy.update. Returns true while a move (or its recovery) has control of the hostile.
export function sigMove(e, dt, tgt, dist, active) {
  const g = e.game;
  if (e.isBoss) return bossMoves(e, dt) === true; // seam (bosskit.js): true while a boss on the kit is winding up, recovering or down, so its own walking and guns wait
  if (e.bk && bossRun(e, dt) === true) return true; // (boss-fights) a mini-boss or mid-boss with a kit def (miniboss.js): its signature attack has the body (a move of its own in hand is dropped below as interrupted); otherwise its own move carries on
  const def = MOVES[e.def.ai];
  if (!def || e.def.holo) return false;
  e._tgt = tgt;
  if (e.chainT > 0) e.chainT -= dt;
  if (e.guardT > 0) { e.guardT -= dt; if (e.guardT <= 0) e.guard = null; }
  if (e.def.elite && (e.auraT = (e.auraT || 0) - dt) <= 0) { e.auraT = 0.6; g.fx.ring(e.x, e.z, e.radius + 0.5, e.radius + 0.9, 0.6, ink('threat'), 1.6, 0.1); } // (an elite's aura is a hostile's ring: the threat colour, marks.js)
  const M = e.mv;
  if (M) {
    if (e._mvBreak || g.time - M.last > 0.35) { finish(e, g, M, true); return false; } // interrupted (guard broken or parried): the move is lost
    M.last = g.time; M.t += dt;
    if (M.def.run(e, g, dt, tgt, M)) finish(e, g, M, false);
    return true;
  }
  if (e.exposeT > 0) { // recovering: stands open
    e.exposeT -= dt; e._move(dt, 0, 0);
    if (e.exposeT <= 0 && e.mech) e.mech.powerTo = 1;
    return true;
  }
  if (e.escortT > 0 && e.escort && e.escort.alive) { // bulwark screening a lancer: get between it and the target
    e.escortT -= dt; const s = e.escort, d = Math.hypot(tgt.x - s.x, tgt.z - s.z) || 1, px = s.x + ((tgt.x - s.x) / d) * 3.2, pz = s.z + ((tgt.z - s.z) / d) * 3.2;
    const dx = px - e.x, dz = pz - e.z, l = Math.hypot(dx, dz);
    if (l > 0.6) { e._move(dt, dx / l, dz / l, 1.9); e.aim += clamp(angDiff(e.aim, Math.atan2(tgt.x - e.x, tgt.z - e.z)), -6 * dt, 6 * dt); return true; }
  }
  if (TOSS[e.def.ai] && tossTick(e, g, dt, tgt, dist, active)) return true; // no line to the target for a while: something comes over the top
  if (e.def.ai === 'charger') e.cd = Math.max(e.cd, 1); // the marked rush replaces the old unmarked one
  if (e.mcd === undefined) e.mcd = rand(0.9, 2.5) * (g.tier > 3 ? 0.8 : 1);
  e.mcd -= dt;
  if (active && e.mcd <= 0 && ready(e) && !(e.lockT > 0) && !(g.tactics && g.tactics.mayAct && !g.tactics.mayAct(e)) && def.can(e, tgt, dist, g)) {
    // the big-move budget: a few in flight around the player at most, and never two starting on the same beat
    let busy = 0, n = 0; for (const o of g.enemies) if (o.alive) { n++; if (o.mv) busy++; }
    if (busy >= MOVE.budget + (n >= MOVE.crowd ? 1 : 0) || g.time < (g._mvNext || 0)) { e.mcd = rand(0.3, 0.9); return false; }
    g._mvNext = g.time + MOVE.gap;
    begin(e, g, tgt, e.def.ai);
    return true;
  }
  return false;
}

// Damage rules that come from moves: exposed hostiles take more, screened and chained ones take less.
export function moveDamage(e, d, info) {
  if (e.exposeT > 0) {
    const g = e.game, pl = g && g.player, dist = pl ? Math.hypot(pl.x - e.x, pl.z - e.z) : 12;
    if (dist < 9.5) {
      d *= 1.45;
      const now = (g && g.time) || 0;
      if (pl && pl.alive && now - (e._punAt ?? -9) > 0.4) {
        e._punAt = now;
        pl.energy = Math.min(pl.maxEnergy, pl.energy + 7);
        pl.heat = Math.max(0, pl.heat - 4.5);
        g.fx.sparks(info.x ?? e.x, 1.8, info.z ?? e.z, 6, 0xffd84a, 9);
        if (now - (pl._punSay ?? -9) > 5) { pl._punSay = now; say(g, e, 'Right on the nose!', 'CLOSE PUNISH', 'crit'); }
      }
    } else d *= dist > 17 ? 1.12 : 1.25;
  }
  if (e.chainT > 0) d *= 0.5;
  if (e.guard && e.guard.alive && Math.hypot(e.guard.x - e.x, e.guard.z - e.z) < 6.5) { d *= 0.4; if (Math.random() < 0.3) e.game.fx.sparks(info.x ?? e.x, 1.6, info.z ?? e.z, 2, 0xffffff, 6); }
  return d;
}
// For tests: make this hostile start its signature move now. Returns false if it has none.
export function forceMove(e, key) {
  const g = e.game, k = key || e.def.ai; if (!MOVES[k] && k !== 'nova') return false;
  if (e.mv) finish(e, g, e.mv, true);
  e.exposeT = 0; begin(e, g, g.player, k); return true;
}

// ---------------------------------------------------------------------------------------------
// Boss attacks: arena-scale, slow to arrive, and they change the level where they land.
const B = {
  // a lane straight through where you stand, edge to edge
  lane(g, b, pl, a = rand(6.283), T = 1.45) { const sx = Math.sin(a), sz = Math.cos(a); sched(g, { shape: 'l', x: pl.x - sx * 24, z: pl.z - sz * 24, a, len: 48, wid: 8, t: T, dmg: 40, push: 14, src: b, wreck: 1200, zone: { type: 'burn', t: 6, dmg: 16 }, shake: 0.5, sound: 'explode' }); },
  cross(g, b, pl) { const a = rand(6.283); B.lane(g, b, pl, a, 1.45); B.lane(g, b, pl, a + Math.PI / 2, 1.9); },
  // a slam that leaves a pit of slowing ground
  pit(g, b, pl) { sched(g, { shape: 'c', x: pl.x, z: pl.z, r: 8, t: 1.35, dmg: 45, push: 12, src: b, wreck: 1500, pit: true, zone: { type: 'slow', t: 14 }, zr: 6.5, shake: 0.6, sound: 'land' }); },
  carpet(g, b, pl) { for (let i = 0; i < 11; i++) { const a = rand(6.283), r = i ? Math.sqrt(Math.random()) * 15 : 0; sched(g, { shape: 'c', x: pl.x + Math.cos(a) * r, z: pl.z + Math.sin(a) * r, r: 3.1, t: 1.1 + i * 0.13, dmg: 26, boom: true, wreck: 500, src: b }); } },
  // three wedges from the boss with gaps to stand in
  fan(g, b, pl) { const a = Math.atan2(pl.x - b.x, pl.z - b.z) + rand(-0.12, 0.12); for (let i = -1; i <= 1; i++) sched(g, { shape: 'k', x: b.x, z: b.z, a: a + i * 0.62, r: 30, half: 0.2, t: 1.25 + Math.abs(i) * 0.25, dmg: 34, push: 10, src: b, wreck: 700, shake: 0.3, sound: 'explode' }); },
  // a wall of lanes sweeping across a whole district
  sweep(g, b, pl) { const a = Math.atan2(pl.x - b.x, pl.z - b.z), nx = Math.cos(a), nz = -Math.sin(a); for (let i = -2; i <= 2; i++) sched(g, { shape: 'l', x: b.x + nx * i * 7.5, z: b.z + nz * i * 7.5, a, len: 44, wid: 6, t: 1.3 + (i + 2) * 0.32, dmg: 32, push: 10, src: b, wreck: 900, shake: 0.3, sound: 'explode' }); },
  // one attack each boss keeps to itself, so the four fights read differently at range
  // Giraffe: six spokes from its feet, landing one after another round the clock; stand in a gap and step back into a spent one
  spokes(g, b, pl) { const a0 = Math.atan2(pl.x - b.x, pl.z - b.z) + 0.26; for (let i = 0; i < 6; i++) sched(g, { shape: 'l', x: b.x, z: b.z, a: a0 + i * 1.047, len: 40, wid: 5, t: 1.25 + i * 0.34, dmg: 34, push: 9, src: b, wreck: 700, shake: 0.25, sound: 'explode' }); },
  // Furnace Hull: three craters walking from it to you; move off the line, not along it
  chase(g, b, pl) { const dx = pl.x - b.x, dz = pl.z - b.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; for (let i = 0; i < 3; i++) { const k = Math.min(d + 5, 8 + i * Math.max(6, (d - 4) / 2)); sched(g, { shape: 'c', x: b.x + ux * k, z: b.z + uz * k, r: 5.2, t: 1.15 + i * 0.5, dmg: 38, push: 10, src: b, wreck: 900, zone: { type: 'burn', t: 5, dmg: 14 }, zr: 3.6, shake: 0.35, sound: 'explode' }); } },
  // Lancer Prime: a pincer, two lanes closing from either side that leave only the strip you were standing on
  pincer(g, b, pl) { const a = Math.atan2(pl.x - b.x, pl.z - b.z), nx = Math.cos(a), nz = -Math.sin(a), sx = Math.sin(a), sz = Math.cos(a); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) sched(g, { shape: 'l', x: pl.x + nx * s * (9.5 - i * 5) - sx * 20, z: pl.z + nz * s * (9.5 - i * 5) - sz * 20, a, len: 40, wid: 5, t: 1.2 + i * 0.55, dmg: 30, push: 8, src: b, wreck: 600, shake: 0.25, sound: 'explode' }); },
  // the Chorus: breathe in, breathe out. A ring round you lands first (stay in the middle), then the middle (step out to the spent ring)
  inout(g, b, pl) { const x = pl.x, z = pl.z; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; sched(g, { shape: 'c', x: x + Math.cos(a) * 9, z: z + Math.sin(a) * 9, r: 3.6, t: 1.3, dmg: 28, src: b, wreck: 400, boom: true }); } sched(g, { shape: 'c', x, z, r: 5.6, t: 2.5, dmg: 42, push: 10, src: b, wreck: 900, zone: { type: 'slow', t: 8 }, zr: 4.5, shake: 0.4, sound: 'land' }); },
};
const SETS = { elite: ['pincer', 'fan', 'cross', 'carpet'], warden: ['chase', 'pit', 'fan', 'lane', 'carpet'], Giraffe: ['spokes', 'sweep', 'pit', 'carpet', 'fan'], Overmind: ['inout', 'fan', 'cross', 'carpet', 'pit'] };
const BNAMES = { lane: ['Clean sweep!', 'LANE STRIKE'], cross: ['Criss-cross!', 'CROSS STRIKE'], pit: ['Big stomp!', 'CRATER STRIKE'], carpet: ['Table for ten!', 'SATURATION'], fan: ['Fan of knives!', 'FAN BURST'], sweep: ['Tidy the whole floor!', 'DISTRICT SWEEP'], spokes: ['Round the clock!', 'SPOKE BARRAGE'], chase: ['Hot footsteps!', 'WALKING BARRAGE'], pincer: ['Mind the gap!', 'PINCER STRIKE'], inout: ['Breathe in... and out.', 'CHORUS BREATH'] };

export function bossMoves(b, dt, kind) {
  const g = b.game, pl = g.player;
  stageOf(g); // (boss-fights) g.stage: the arena's cover, light and music, which a boss's data reaches as c.g.stage (bossstage.js)
  { const r = bossRun(b, dt, kind); if (r !== undefined) return r; } // seam (bosskit.js): a boss with an entry in data/bosses.js runs on the kit; the rest of this function is the old fixed-order timer for those not yet moved over
  const S = b._bm || (b._bm = { cd: 6.5, i: 0, set: SETS[kind || (b.def && b.def.ai)] || SETS.warden });
  if (!pl || !pl.alive || g.state !== 'play' || !(b.hp > 0) || b.alive === false || b.state === 'intro' || b.state === 'drop') return;
  S.cd -= dt;
  if (S.cd > 0) return;
  const ph = b.phase || 0;
  // the marked attacks are the fight: they come often, and the field commanders (elite, warden) chain two
  const duo = S.set === SETS.elite || S.set === SETS.warden;
  if (duo && !S.ch) { S.ch = 1; S.cd = 2.5; } else { S.ch = 0; S.cd = 7.2 - ph * 1.2 + rand(0, 2); }
  const k = S.force || S.set[S.i++ % S.set.length]; S.force = null;
  B[k](g, b, pl);
  if (ph >= 2 && k !== 'carpet') B.carpet(g, b, pl); // the last phase doubles up
  g.floatText(b.x, 7, b.z, BNAMES[k][war() ? 1 : 0], 'warn');
  g.audio.playAt('charge', b.x, b.z, { dur: 1.2, vol: 0.6 }); g.audio.play('rumble', { vol: 0.4 });
  cam(g, 0.4, 3);
  if (b.mech) { b.mech.emote('roar', 1.2); b.mech.dip = 0.4; }
}
// For tests: make a boss use a named attack on its next update ('lane','cross','pit','carpet','fan','sweep').
export function forceBoss(b, key) { bossMoves(b, 0); if (b._bm) { b._bm.force = key && B[key] ? key : null; b._bm.cd = 0; } }

// Other modules (archetypes.js) add their own kinds' moves to the table, and a once-a-frame tick of their own.
// The same budget, gap, punish window and forceMove then apply to them. `mvKit` is the toolkit the moves above are written with.
/** @type {boolean} */ var _movesReady = false;
/** @type {any[] | null | undefined} */ var _regMoves;
/** @type {any[] | null | undefined} */ var _regTicks;
const TICKS = [kitTick]; // (bosskit.js: a boss's marks, strikes and meters, once a frame; costs nothing in a battle with no boss on the kit)
_movesReady = true;
if (_regMoves) { for (const m of _regMoves) Object.assign(MOVES, m); _regMoves = null; }
if (_regTicks) { for (const t of _regTicks) TICKS.push(t); _regTicks = null; }
export function registerMoves(m, tick) {
  if (_movesReady) { Object.assign(MOVES, m); if (tick) TICKS.push(tick); }
  else { (_regMoves || (_regMoves = [])).push(m); if (tick) (_regTicks || (_regTicks = [])).push(tick); }
}
export const mvKit = { strike, sched, land, wind, face, hold, aimAt, inCircle, inLane, inCone, say, cam, begin };
