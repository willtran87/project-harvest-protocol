// @ts-check
// Signature combat and movement mechanics for the three exotic leg chassis (mech/legs-exotic.js):
//   auger     (legs_screw)     - Omni-strafe crab-slide (+22% lateral speed, spill-proof) + Guard-Cracking Corkscrew Breach on Burrow
//   whirltop  (legs_lazysusan) - Whirling Platter RPM (rim sweep, -20% shot deflection at speed, Pinball Ricochet off walls & heavy hostiles)
//   steamroll (legs_roller)    - Front Drum Shield (-28% front damage), Hazard Sweeper (irons hostile floor patches & vents heat), Snowball Ram
// Kept modular with zero per-frame allocations (docs/PERFORMANCE.md).
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { control } from './control.js';
import { fxKick } from './framefx.js';
import { crackGuard } from './armour.js';
import { exo2DashStart, exo2DashStep, exo2Tick, exo2SpeedMul } from './exoticlegs2.js';
import { exo3DashStart, exo3DashStep, exo3DashEnd, exo3Tick, exo3SpeedMul } from './exoticlegs3.js';
import { exo4Init, exo4Dispose, exo4DashStart, exo4Tick, exo4SpeedMul } from './exoticlegs4.js';

export { exo4Init as exoInit, exo4Dispose as exoDispose };

const hue = (cozy, war) => (Theme.idx ? war : cozy);

/** @param {any} p */
export function exoDashStart(p) {
  p._exoRamExt = 0;
  p.exoRamK = 1;
  p._rollHitT = 0;
  if (p._exoSnow) p._exoSnow.clear();
  exo2DashStart(p);
  exo3DashStart(p);
  exo4DashStart(p);
}

/** @param {any} p @param {number} dt */
export function exoDashStep(p, dt) {
  const g = p.game, fx = g.fx, dash = p.stats.dash;
  /* Pinball Ricochet (whirltop + kick dash): colliding with a medium/heavy/shielded hostile rebounds just like hitting a wall! */
  if (p.legK('whirltop') && dash.type === 'kick' && !p._kicked) {
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable || (e.radius || 0.6) < 0.95) continue;
      const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), rr = p.radius + (e.radius || 1) + 0.35;
      if (d < rr && d > 0.01) {
        const nx = dx / d, nz = dz / d;
        p.x = e.x + nx * rr; p.z = e.z + nz * rr;
        fxKick(p, e.x, e.z);
        exoTopBurst(p, 58, 3.8);
        if (e.knock) e.knock(-nx * 12, -nz * 12);
        break;
      }
    }
  }
  /* Snowball Steamroller: flattening props or swarmers during a Ram dash extends the run and stacks impact force. */
  if (p.legK('steamroll') && dash.type === 'ram') {
    exoSweepFloor(p, dt, true);
  }
  exo2DashStep(p, dt);
  exo3DashStep(p, dt);
}

/** @param {any} p @param {number} bx0 @param {number} bz0 */
export function exoAfterWallKick(p, bx0, bz0) {
  if (p.legK('whirltop') && p._kicked && !p._exoWallPop) {
    p._exoWallPop = true;
    exoTopBurst(p, 58, 3.8);
  }
  if (!p._kicked) p._exoWallPop = false;
}

/** @param {any} p @param {number} dmg @param {number} r */
function exoTopBurst(p, dmg, r) {
  const g = p.game, fx = g.fx;
  p.spin = 1;
  p.cue('whirltop');
  g.audio.play('whirl', { vol: 0.65 });
  g.explode(p.x, p.z, r, dmg * (p.bodyK || 1), 0, { noFx: true, silent: true });
  for (const e of g.enemyTargets) {
    if (!e.alive || e.isBoss) continue;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (d < r + (e.radius || 0.6)) {
      if (e.knock) e.knock((dx / d) * 11 - (dz / d) * 5, (dz / d) * 11 + (dx / d) * 5);
      crackGuard(e, 45, { x: e.x, z: e.z, dx: dx / d, dz: dz / d });
    }
  }
  fx.ring(p.x, p.z, 0.7, r, 0.28, hue(0xffd84a, 0x6ff2ff), 2.2, 0.9);
  fx.sparks(p.x, 0.9, p.z, 8, hue(0xfff0be, 0x9ae8ff), 7);
  fx.shake(0.16);
}

/** @param {any} p */
export function exoDashEnd(p) {
  p._exoWallPop = false;
  const g = p.game, fx = g.fx, dash = p.stats.dash;
  /* Corkscrew Breach: emerging from a Burrow with Auger-Drive widens the breach, shoves, and cracks front guards/shields. */
  if (p.legK('auger') && dash.type === 'burrow') {
    const rr = 4.4;
    p.cue('auger');
    g.audio.play('auger', { vol: 0.7 });
    g.explode(p.x, p.z, rr, 35, 0, { noFx: true, silent: true });
    for (const e of g.enemyTargets) {
      if (!e.alive) continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d < rr + (e.radius || 0.6)) {
        if (e.knock) e.knock((dx / d) * 12, (dz / d) * 12);
        if (!e.isBoss && !e.static) control(e, 'stun', 0.65);
        crackGuard(e, 9999, { x: e.x, z: e.z, dx: dx / d, dz: dz / d });
        if (!e.isBoss) control(e, 'open', 2.5);
      }
    }
    fx.ring(p.x, p.z, 0.8, rr, 0.34, hue(0xf2be42, 0xffb060), 2.2, 0.8);
  }
  exo3DashEnd(p);
  p.exoRamK = 1;
}

/** @param {any} p @param {number} ix @param {number} iz @returns {number} */
export function exoSpeedMul(p, ix, iz) {
  if (p.legK('auger') && p.moving && Math.abs(ix * Math.sin(p.aim) + iz * Math.cos(p.aim)) < 0.55) {
    return 1 + p.legK('auger');
  }
  if (p.legK('whirltop') && p.spin > 0.2) {
    return 1 + 0.16 * p.spin;
  }
  return exo2SpeedMul(p) * exo3SpeedMul(p) * exo4SpeedMul(p);
}

/** @param {any} p @param {number} dt @param {boolean} [inRam] */
function exoSweepFloor(p, dt, inRam = false) {
  const g = p.game, fx = g.fx;
  const fxX = p.x + Math.sin(p.heading) * 1.05, fxZ = p.z + Math.cos(p.heading) * 1.05;
  /* Crush props in the wide front drum's path; during a Ram dash each prop feeds snowball momentum. */
  for (const o of g.world.obstacles) {
    if (o.alive && o.hp !== undefined && !o.explosive && Math.abs(o.x - fxX) < o.hx + 1.35 && Math.abs(o.z - fxZ) < o.hz + 1.15) {
      g.damageObstacle(o, 999);
      exoSnowball(p, inRam);
    }
  }
  /* Iron hostile/neutral burning & slowing ground patches flat and vent 5 heat per hazard steamed away! */
  if (g.zones && g.zones.list) {
    for (let i = g.zones.list.length - 1; i >= 0; i--) {
      const z = g.zones.list[i];
      if (z.t <= 0 || (z.team !== 1 && z.team !== 2) || (z.type !== 'burn' && z.type !== 'slow')) continue;
      if (Math.hypot(z.x - fxX, z.z - fxZ) < 2.1 + z.r * 0.45) {
        z.t = 0;
        p.heat = Math.max(0, p.heat - 5);
        p.cue('steamroll', z.x, z.z);
        g.audio.playAt('sizzle', z.x, z.z, { vol: 0.45, pitch: 1.15 });
        fx.ring(z.x, z.z, z.r * 0.8, 0.3, 0.25, hue(0xfff6e6, 0x9ae8ff), 1.6, 0.5);
        fx.dust(z.x, z.z, 5, 0.45, 2.5);
      }
    }
  }
  /* Flatten light swarmers under the front roller; during a Ram dash, each swarmer feeds Snowball immediately on contact. */
  if (inRam) {
    const seen = p._exoSnow || (p._exoSnow = new Set());
    for (const e of g.enemyTargets) {
      if (!e.alive || seen.has(e) || !e.def || e.def.fly || (e.radius || 1) >= 1.05) continue;
      if (Math.hypot(e.x - fxX, e.z - fxZ) < 1.55 + (e.radius || 0.5)) {
        seen.add(e);
        exoSnowball(p, true);
      }
    }
  } else if ((p._rollHitT = (p._rollHitT || 0) - dt) <= 0) {
    p._rollHitT = 0.36;
    for (const e of g.enemyTargets) {
      if (!e.alive || !e.def || e.def.fly || (e.radius || 1) >= 1.05) continue;
      if (Math.hypot(e.x - fxX, e.z - fxZ) < 1.45 + (e.radius || 0.5)) {
        g.damage(e, 24, { x: e.x, z: e.z, y: 0.9, dx: Math.sin(p.heading), dz: Math.cos(p.heading), kind: 'ram' });
      }
    }
  }
}

/** @param {any} p @param {boolean} inRam */
function exoSnowball(p, inRam) {
  if (!inRam || (p._exoRamExt || 0) >= 0.6) return;
  p._exoRamExt = Math.min(0.6, (p._exoRamExt || 0) + 0.12);
  p.dashT += 0.12;
  p.exoRamK = Math.min(1.9, (p.exoRamK || 1) + 0.18);
  p.cue('steamroll');
  p.game.audio.play('thump', { vol: 0.42, pitch: 0.85 + p._exoRamExt * 0.9 });
}

/** @param {any} p @param {number} dt */
export function exoTick(p, dt) {
  const g = p.game, fx = g.fx;
  if (p.legK('auger')) {
    p.slowT = 0;
    const strafing = p.moving && Math.abs(Math.sin(angDiff(p.heading, p.aim))) > 0.82;
    p._edge('auger', strafing);
    if (strafing && Math.random() < dt * 22) {
      fx.dust(p.x + rand(-0.9, 0.9), p.z + rand(-0.9, 0.9), 1, 0.35, 1.8);
    }
  }
  if (p.legK('whirltop')) {
    const sp0 = p.spin, going = p.moving || p.dashT > 0;
    p.spin = clamp(p.spin + (p.dashT > 0 ? dt * 1.1 : going ? dt * 0.68 : -dt * 1.05), 0, 1);
    if (sp0 < 0.85 && p.spin >= 0.85) p.cue('whirltop');
    if (p.spin >= 0.6 && p.dashT <= 0) {
      const now = g.time || 0;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.isBoss || (e.def && e.def.fly) || (e.radius || 0.6) > 1.35) continue;
        if (now - (p.wheelHit.get(e) ?? -9) < 0.68) continue;
        const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
        if (d < p.radius + (e.radius || 0.6) + 0.62 && d > 0.01) {
          p.wheelHit.set(e, now);
          const nx = dx / d, nz = dz / d;
          g.damage(e, 28, { x: e.x, z: e.z, y: 1.1, dx: nx, dz: nz, kind: 'ram' });
          if (e.knock) e.knock(nx * 8 - nz * 6, nz * 8 + nx * 6);
          p.cue('whirltop', e.x, e.z);
          g.audio.playAt('whirl', e.x, e.z, { vol: 0.42, pitch: 1.2 });
          fx.sparks(e.x, 0.9, e.z, 3, hue(0xfff0be, 0x9ae8ff), 5);
        }
      }
      if (p.wheelHit.size > 40) p.wheelHit.clear();
    }
  }
  if (p.legK('steamroll') && p.moving && p.dashT <= 0) {
    exoSweepFloor(p, dt, false);
  }
  exo2Tick(p, dt);
  exo3Tick(p, dt);
  exo4Tick(p, dt);
}

/** @param {any} p @param {number} d @param {any} info @param {boolean} front @returns {number} */
export function exoDamage(p, d, info, front) {
  if (p.legK('steamroll') && front && (p.moving || p.dashT > 0)) {
    p.cue('steamroll', p.x + Math.sin(p.aim) * 1.2, p.z + Math.cos(p.aim) * 1.2);
    d *= 1 - p.legK('steamroll');
  }
  if (p.legK('whirltop') && p.spin >= 0.6 && info.kind !== 'blast' && info.dx !== undefined) {
    p.cue('whirltop');
    d *= 0.8;
  }
  return d;
}
