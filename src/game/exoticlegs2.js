// @ts-check
// Signature combat and movement mechanics for the second wave of exotic leg chassis (mech/legs-exotic2.js):
//   sizzledrift (legs_skillet) - Sizzling Drift: sharp drift turns & Slide dashes paint burning wakes + STICKY glaze & surge exit speed
//   orbitpots   (legs_hotpot)  - Orbiting Pots: 3 physical orbiting pots intercept directional shots, bump swarmers, & fling out on Dash
//   jawclamp    (legs_waffle)  - Waffle Clamp: Dash lunges jaws-wide, snapping shut to sear, root (1.4 s), & break/pin front guards open
// Kept modular (<30 KB) with zero per-frame allocations (docs/PERFORMANCE.md).
import { Theme } from '../core/theme.js';
import { angDiff, rand } from '../core/util.js';
import { control } from './control.js';
import { inflict } from './status.js';
import { crackGuard, guardUp } from './armour.js';

const TAU = Math.PI * 2;
const hue = (cozy, war) => (Theme.idx ? war : cozy);

/** @param {any} p */
function ensurePods(p) {
  if (!p._podCd) {
    p._podCd = [0, 0, 0];
    p._orbitYaw = 0;
    p._podMask = 7;
  }
}

/** @param {any} p */
export function exo2DashStart(p) {
  const g = p.game, fx = g.fx;
  /* Skillet Slide: immediately drop the first sizzling glaze patch at turn-in! */
  if (p.legK('sizzledrift')) {
    p._skilletWakeT = 0;
    p._skilletBoost = 0.75;
  }
  /* Conveyor Hotpot Flung-Orbit: refresh 1 depleted pot and fling the ring out to 3.8 m! */
  if (p.legK('orbitpots')) {
    ensurePods(p);
    let bestI = -1, bestCd = 999;
    for (let i = 0; i < 3; i++) {
      if (p._podCd[i] > 0 && p._podCd[i] < bestCd) { bestCd = p._podCd[i]; bestI = i; }
    }
    if (bestI >= 0) p._podCd[bestI] = 0;
    p._orbitOut = 1.25;
    const rr = 3.8, dmg = p.legK('orbitpots') * (p.bodyK || 1);
    p.cue('orbitpots');
    g.audio.play('whirl', { vol: 0.55, pitch: 1.15 });
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable) continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d < rr + (e.radius || 0.6)) {
        g.damage(e, dmg, { x: e.x, z: e.z, y: 1.0, dx: dx / d, dz: dz / d, kind: 'flame' });
        if (e.knock && !e.isBoss && (e.radius || 0.6) < 1.35 && d > 1.5) {
          e.knock((-dx / d) * 7.5, (-dz / d) * 7.5);
        }
      }
    }
    fx.ring(p.x, p.z, 1.3, rr, 0.3, hue(0xff9a3c, 0x6ff2ff), 2.0, 0.55);
  }
  /* Waffle Iron Lunge: open jaws wide ready to snap shut on the first solid target! */
  if (p.legK('jawclamp')) {
    p._jawUsed = false;
  }
}

/** @param {any} p @param {number} dt */
export function exo2DashStep(p, dt) {
  const g = p.game, fx = g.fx;
  if (p.legK('sizzledrift') && (p._skilletWakeT = (p._skilletWakeT || 0) - dt) <= 0) {
    p._skilletWakeT = 0.2;
    dropSkilletWake(p, p.x - p.dashX * 0.75, p.z - p.dashZ * 0.75);
  }
  if (p.legK('jawclamp') && !p._jawUsed) {
    const jx = p.x + p.dashX * 0.95, jz = p.z + p.dashZ * 0.95;
    let best = null, bestScore = -1;
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable) continue;
      const d = Math.hypot(e.x - jx, e.z - jz);
      if (d > p.radius + (e.radius || 0.6) + 0.85) continue;
      const prio = (guardUp(e) ? 4 : 0) + (e.arm === 'shield' || e.arm === 'plate' ? 2 : 0) + ((e.radius || 0.6) >= 0.9 ? 2 : 0) - d * 0.25;
      if (prio > bestScore) { bestScore = prio; best = e; }
    }
    if (best) {
      p._jawUsed = true;
      p._jawClampT = 1.4;
      p._jawTarget = best;
      p._jawPinX = best.x;
      p._jawPinZ = best.z;
      const dx = best.x - p.x, dz = best.z - p.z, dl = Math.hypot(dx, dz) || 1;
      const dmg = p.legK('jawclamp') * (p.bodyK || 1);
      p.cue('jawclamp', best.x, best.z);
      crackGuard(best, 9999, { x: best.x, z: best.z, dx: dx / dl, dz: dz / dl });
      best.plateOffT = Math.max(best.plateOffT || 0, (g.time || 0) + 2.8);
      if (!best.isBoss && !best.static) control(best, 'open', 1.4);
      inflict(g, best, 'burn', 18);
      g.damage(best, dmg, { x: best.x, z: best.z, y: 1.0, dx: dx / dl, dz: dz / dl, kind: 'flame' });
      /* End lunge right at point-blank firing range with a crisp metallic snap! */
      p.dashT = Math.min(p.dashT, 0.04);
      p.vx *= 0.25; p.vz *= 0.25;
      g.audio.play('clank', { vol: 0.7, pitch: 0.78 });
      g.audio.playAt('sizzle', best.x, best.z, { vol: 0.6, pitch: 1.05 });
      fx.ring(best.x, best.z, (best.radius || 0.8) + 1.1, 0.35, 0.26, hue(0xffd84a, 0xff7a2a), 2.3, 0.7);
      fx.sparks(best.x, 0.9, best.z, 10, hue(0xffe07a, 0xff9a3c), 8);
      fx.shake(0.22);
      g.hitstop(0.05);
    }
  }
}

/** @param {any} p @param {number} wx @param {number} wz */
function dropSkilletWake(p, wx, wz) {
  const g = p.game, fx = g.fx;
  if (!g.zones) return;
  g.zones.add({ x: wx, z: wz, r: 1.65, t: 2.8, type: 'burn', dmg: 18, style: 'w_fondue' });
  p.cue('sizzledrift', wx, wz);
  g.audio.playAt('sizzle', wx, wz, { vol: 0.34, pitch: rand(0.95, 1.2) });
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    if (Math.hypot(e.x - wx, e.z - wz) < 2.3 + (e.radius || 0.6)) {
      inflict(g, e, 'sticky', 3);
    }
  }
  if (!Theme.idx && Math.random() < 0.7) {
    fx.lit.spawn(wx + rand(-0.4, 0.4), 0.25, wz + rand(-0.4, 0.4), rand(-1.5, 1.5), rand(1.4, 3.0), rand(-1.5, 1.5), 0.55, 0.16, 0.05, 0xffe270, 0xe89a1e, 5, 0.4, 1);
  }
}

/** @param {any} p @param {number} dt */
export function exo2Tick(p, dt) {
  const g = p.game, fx = g.fx;
  /* 1. Sizzling Skillet: sharp turns at speed kick out the tail, drop sizzling glaze wakes, and feed drift-exit boost! */
  if (p.legK('sizzledrift')) {
    const spd = Math.hypot(p.vx, p.vz);
    const hr = p._exoPrevHd === undefined ? 0 : Math.abs(angDiff(p._exoPrevHd, p.heading)) / Math.max(dt, 1e-4);
    p._exoPrevHd = p.heading;
    const drifting = p.dashT <= 0 && spd > 5.4 && hr > 1.75;
    if (drifting) {
      p._skilletBoost = 0.75;
      if ((p._skilletWakeT = (p._skilletWakeT || 0) - dt) <= 0) {
        p._skilletWakeT = 0.24;
        dropSkilletWake(p, p.x - Math.sin(p.heading) * 0.9, p.z - Math.cos(p.heading) * 0.9);
      }
    } else if ((p._skilletBoost || 0) > 0) {
      p._skilletBoost = Math.max(0, p._skilletBoost - dt);
    }
  }

  /* 2. Conveyor Hotpot: orbit 3 physical pods, intercept enemy shots along pod angles, bump close swarmers, & reel loot on flung dash! */
  if (p.legK('orbitpots')) {
    ensurePods(p);
    if ((p._orbitOut || 0) > 0) p._orbitOut = Math.max(0, p._orbitOut - dt);
    const out = (p._orbitOut || 0) > 0;
    p._orbitYaw = ((p._orbitYaw || 0) + dt * (out ? 6.2 : 2.8)) % TAU;
    const rRing = out ? 2.65 : 1.55;
    let mask = 0;
    for (let i = 0; i < 3; i++) {
      if (p._podCd[i] > 0) {
        p._podCd[i] = Math.max(0, p._podCd[i] - dt);
        if (p._podCd[i] <= 0) {
          const a = p._orbitYaw + (i / 3) * TAU;
          fx.ring(p.x + Math.sin(a) * rRing, p.z + Math.cos(a) * rRing, 0.15, 0.65, 0.2, hue(0xffd84a, 0x6ff2ff), 1.8, 0.6);
        }
      }
      if (p._podCd[i] <= 0) mask |= 1 << i;
    }
    p._podMask = mask;

    /* Directional projectile interception by live orbiting pods! */
    if (mask && g.proj && g.proj.list) {
      for (let j = 0; j < g.proj.list.length; j++) {
        const pr = g.proj.list[j];
        if (pr.team !== 1 || pr.dead) continue;
        const dx = pr.x - p.x, dz = pr.z - p.z, d = Math.hypot(dx, dz);
        if (d > rRing + 0.8 || d < 0.35) continue;
        const pa = Math.atan2(dx, dz);
        for (let i = 0; i < 3; i++) {
          if (p._podCd[i] > 0) continue;
          const a = p._orbitYaw + (i / 3) * TAU;
          if (Math.abs(angDiff(pa, a)) < 0.72) {
            pr.dead = true; pr.life = -1;
            p._podCd[i] = 4.0;
            p._podMask &= ~(1 << i);
            const px = p.x + Math.sin(a) * rRing, pz = p.z + Math.cos(a) * rRing;
            p.cue('orbitpots', px, pz);
            g.audio.playAt(Theme.idx ? 'shield' : 'chime', px, pz, { vol: 0.5, pitch: 1.3 });
            fx.sparks(px, 0.75, pz, 6, hue(0xffd84a, 0x6ff2ff), 7);
            fx.ring(px, pz, 0.2, 0.95, 0.22, hue(0xfff0be, 0x6ff2ff), 2.0, 0.65);
            break;
          }
        }
        if (!p._podMask) break;
      }
    }

    /* Shin-ring contact bump on close ground hostiles. */
    if (p._podMask) {
      const now = g.time || 0;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.isBoss || (e.def && e.def.fly)) continue;
        if (now - (p.wheelHit.get(e) ?? -9) < 0.65) continue;
        const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
        if (d > rRing + (e.radius || 0.6) + 0.35 || d < 0.05) continue;
        const ea = Math.atan2(dx, dz);
        for (let i = 0; i < 3; i++) {
          if (p._podCd[i] > 0) continue;
          if (Math.abs(angDiff(ea, p._orbitYaw + (i / 3) * TAU)) < 0.78) {
            p.wheelHit.set(e, now);
            const nx = dx / d, nz = dz / d;
            g.damage(e, 22, { x: e.x, z: e.z, y: 0.85, dx: nx, dz: nz, kind: 'ram' });
            if (e.knock) e.knock(nx * 6 - nz * 5, nz * 6 + nx * 5);
            fx.sparks(e.x, 0.8, e.z, 3, hue(0xffb44a, 0x6ff2ff), 5);
            break;
          }
        }
      }
      if (p.wheelHit.size > 40) p.wheelHit.clear();
    }

    /* While flung wide after a dash, reel in nearby coins/scrap and served Market dishes! */
    if (out) {
      if (g.pickups && g.pickups.list) {
        for (let i = 0; i < g.pickups.list.length; i++) {
          const c = g.pickups.list[i];
          const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
          if (d > 0.4 && d < 10.5) {
            c.vx *= 0.8; c.vz *= 0.8;
            const pull = Math.min(d, 34 * dt);
            c.x += (dx / d) * pull; c.z += (dz / d) * pull;
          }
        }
      }
      if (g.zones && g.zones.dishes) {
        for (let i = 0; i < g.zones.dishes.length; i++) {
          const dsh = g.zones.dishes[i];
          if (dsh.eaten || dsh.keep) continue;
          const dx = p.x - dsh.x, dz = p.z - dsh.z, d = Math.hypot(dx, dz);
          if (d > 0.6 && d < 8.0) {
            const pull = Math.min(d, 13 * dt);
            dsh.x += (dx / d) * pull; dsh.z += (dz / d) * pull;
            if (dsh.grp) { dsh.grp.position.x = dsh.x; dsh.grp.position.z = dsh.z; }
          }
        }
      }
    }
  }

  /* 3. Waffle Iron: hold clamped non-boss target pinned in the sizzling jaws while _jawClampT counts down! */
  if ((p._jawClampT || 0) > 0) {
    p._jawClampT = Math.max(0, p._jawClampT - dt);
    const t = p._jawTarget;
    if (t && t.alive && !t.isBoss && !t.static) {
      t.x = p._jawPinX; t.z = p._jawPinZ;
      if (t.vx !== undefined) { t.vx = 0; t.vz = 0; }
      if (Math.random() < dt * 16) {
        fx.sparks(t.x + rand(-0.4, 0.4), 0.75, t.z + rand(-0.4, 0.4), 1, hue(0xffd84a, 0xff7a2a), 4);
      }
    } else {
      p._jawClampT = 0;
    }
  }
}

/** @param {any} p @returns {number} */
export function exo2SpeedMul(p) {
  if (p.legK('sizzledrift') && (p._skilletBoost || 0) > 0) {
    return 1 + p.legK('sizzledrift');
  }
  return 1;
}
