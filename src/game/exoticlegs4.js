// @ts-check
// Signature combat and movement mechanics for the fourth wave of exotic leg chassis (mech/legs-exotic4.js):
//   broadwake (legs_paddleboat) - Amphibious hull (crosses water & slow ground with zero flyer fragility) + twin 3.6 m broadside wakes on Dash
//   belltimer (legs_clockwork)  - Winds mainspring (3 s still / 6 s moving); Dash at >=75% triggers 2.6 s Rush Service (+25% ROF, +30% cool, +18% spd)
//   hotdrop   (legs_trolley)    - 3-slot rear chute (3.5 s refill); Dash drops a 3D Steamer Trap / Proximity Mine (78 blast dmg + stun + MARKED)
// Kept modular (<30 KB) with zero per-frame allocations (docs/PERFORMANCE.md).
import { Theme } from '../core/theme.js';
import { clamp, rand } from '../core/util.js';
import { control } from './control.js';
import { inflict } from './status.js';
import { crackGuard } from './armour.js';
import { guarded } from './arrival.js';
import { buildTrapItem } from '../mech/legs-exotic4.js';

const hue = (cozy, war) => (Theme.idx ? war : cozy);
/** Reusable scratch Set so overlapping port/starboard wake lobes never double-hit a centreline target. */
const _wakeHit = new Set();

/** Pre-allocate zero-alloc state & optional 4-slot 3D floor-trap pool when a Wave 4 chassis spawns. @param {any} p */
export function exo4Init(p) {
  const id = p.stats && p.stats.parts && p.stats.parts.legs && p.stats.parts.legs.id;
  if (id === 'legs_clockwork') {
    p._clockWind = 0;
    p._clockRushT = 0;
  } else if (id === 'legs_trolley') {
    p._trapCd = [0, 0, 0];
    p._trapMask = 7;
    const sc = p.game && p.game.scene;
    p._traps = [0, 1, 2, 3].map(() => {
      let mesh = null;
      if (sc && p.mech && p.mech.mat) {
        mesh = buildTrapItem(p.mech.pal, p.mech.mat);
        mesh.visible = false;
        sc.add(mesh);
      }
      return { live: false, x: 0, z: 0, gy: 0, arm: 0, t: 0, pulse: 0, mesh };
    });
  }
}

/** Clean up pre-allocated 3D trap meshes when the player disposes. @param {any} p */
export function exo4Dispose(p) {
  if (!p._traps) return;
  const sc = p.game && p.game.scene;
  for (let i = 0; i < p._traps.length; i++) {
    const m = p._traps[i].mesh;
    if (m) {
      if (m.geometry) m.geometry.dispose();
      if (sc) sc.remove(m);
      p._traps[i].mesh = null;
    }
    p._traps[i].live = false;
  }
}

/** Detonate one armed trolley trap in-place (zero allocations). @param {any} p @param {any} tr */
function detonateTrap(p, tr) {
  const g = p.game, fx = g.fx, aoe = 3.4;
  tr.live = false;
  if (tr.mesh) tr.mesh.visible = false;
  const dmg = (p.legK('hotdrop') || 78) * (p.bodyK || 1);
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    if (!(e.def && e.def.fly) && Math.abs((e.gy || 0) - tr.gy) > 2.2) continue;
    const dx = e.x - tr.x, dz = e.z - tr.z, d = Math.hypot(dx, dz) || 1;
    if (d <= aoe + (e.radius || 0.6)) {
      crackGuard(e, 75, { x: e.x, z: e.z, dx: dx / d, dz: dz / d });
      if (!e.isBoss && !e.static) control(e, 'stun', 0.6);
      inflict(g, e, 'marked', 4);
    }
  }
  g.explode(tr.x, tr.z, aoe, dmg, 0, { gy: tr.gy, heavy: true, color: hue(0xffe6c8, 0xff6a2a) });
  fx.ring(tr.x, tr.z, 0.45, aoe, 0.3, hue(0xffd84a, 0xff6a2a), 2.1, tr.gy + 0.2);
}

/** @param {any} p */
export function exo4DashStart(p) {
  const g = p.game, fx = g.fx;

  /* 1. Gravy Sidewheeler / IRONCLAD Paddle-Skiff: hurl twin broadside wake waves 3.6 m out from port & starboard wheels! */
  if (p.legK('broadwake')) {
    const rx = p.dashZ, rz = -p.dashX, dmg = p.legK('broadwake') * (p.bodyK || 1);
    p.cue('broadwake');
    g.audio.play('splash', { vol: 0.58, pitch: 0.92 });
    _wakeHit.clear();
    for (const s of [-1, 1]) {
      const wx = p.x + rx * s * 1.85, wz = p.z + rz * s * 1.85;
      fx.ring(wx, wz, 0.45, 2.1, 0.28, hue(0xd8924a, 0x7ad8ff), 1.9, (p.gy || 0) + 0.25);
      for (let k = 0; k < 7; k++) {
        const vx = rx * s * rand(4, 9) + p.dashX * rand(-2, 2), vz = rz * s * rand(4, 9) + p.dashZ * rand(-2, 2);
        if (Theme.idx) fx.glow.spawn(p.x + rx * s * 1.15, (p.gy || 0) + 0.45, p.z + rz * s * 1.15, vx, rand(1, 3), vz, 0.36, 0.16, 0.03, 0xffffff, 0x7ad8ff, -6, 0.4, 0, 1.9);
        else fx.lit.spawn(p.x + rx * s * 1.15, (p.gy || 0) + 0.45, p.z + rz * s * 1.15, vx, rand(1.4, 3.6), vz, 0.45, 0.17, 0.07, 0xc88240, 0x6e3818, 9, 0.5, 1);
      }
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable || _wakeHit.has(e)) continue;
        if (Math.hypot(e.x - wx, e.z - wz) <= 1.95 + (e.radius || 0.6)) {
          _wakeHit.add(e);
          g.damage(e, dmg, { x: e.x, z: e.z, y: 1.1, dx: rx * s, dz: rz * s, kind: 'splash' });
          if (e.knock) e.knock(rx * s * 11, rz * s * 11);
          inflict(g, e, 'sticky', 3.2);
        }
      }
    }
    _wakeHit.clear();
  }

  /* 2. Egg-Timer Windup / CHRONO Escapement: dashing at >= 75% wind-up rings the twin bells for 2.6 s of Rush Service! */
  if (p.legK('belltimer') && (p._clockWind || 0) >= 0.75) {
    p._clockWind = 0;
    p._clockRushT = 2.6;
    p.cue('belltimer');
    g.audio.play('chime', { vol: 0.65, pitch: 1.45 });
    fx.ring(p.x, p.z, 0.5, 3.4, 0.28, hue(0xffd84a, 0x6ff2ff), 2.2, (p.gy || 0) + 1.0);
    fx.sparks(p.x, (p.gy || 0) + 1.1, p.z, 10, hue(0xffd84a, 0x6ff2ff), 7);
    g.floatText(p.x, 3.8 + (p.gy || 0), p.z, Theme.idx ? 'CHRONO SURGE' : 'Order up!', 'good');
  }

  /* 3. Dim-Sum Tea Trolley / DISPENSER Minelayer: drop one armed 3D Steamer Trap / Proximity Mine off the rear chute! */
  if (p.legK('hotdrop')) {
    if (!p._trapCd) exo4Init(p);
    const cds = p._trapCd;
    let slot = -1;
    for (let i = 0; i < 3; i++) if (cds[i] <= 0) { slot = i; break; }
    if (slot >= 0 && p._traps) {
      cds[slot] = 3.5;
      let mask = 0;
      for (let i = 0; i < 3; i++) if (cds[i] <= 0) mask |= 1 << i;
      p._trapMask = mask;
      /* Pick a free floor-trap pool entry (or detonate the oldest live one if all 4 are active). */
      let tr = null, oldest = null;
      for (let i = 0; i < p._traps.length; i++) {
        const cand = p._traps[i];
        if (!cand.live) { tr = cand; break; }
        if (!oldest || cand.t < oldest.t) oldest = cand;
      }
      if (!tr && oldest) { detonateTrap(p, oldest); tr = oldest; }
      if (tr) {
        const tx = p.x - p.dashX * 0.85, tz = p.z - p.dashZ * 0.85, gy = p.gy || 0;
        tr.live = true; tr.x = tx; tr.z = tz; tr.gy = gy; tr.arm = 0.25; tr.t = 7.0; tr.pulse = 0.2;
        if (tr.mesh) {
          tr.mesh.position.set(tx, gy + 0.09, tz);
          tr.mesh.rotation.set(0, p.heading, 0);
          tr.mesh.scale.setScalar(1.18);
          tr.mesh.visible = true;
        }
        p.cue('hotdrop', tx, tz);
        g.audio.play('equip', { vol: 0.5, pitch: 1.25 });
        fx.ring(tx, tz, 2.0, 2.3, 0.35, hue(0xff9a5a, 0xff5a3a), 1.3, gy + 0.12);
      }
    }
  }
}

/** @param {any} p @param {number} dt */
export function exo4Tick(p, dt) {
  const g = p.game, fx = g.fx;

  /* 1. Gravy Sidewheeler / IRONCLAD Paddle-Skiff: immune to slowing ground + buoyant water-surface trim & paddle splashes! */
  if (p.legK('broadwake')) {
    p.slowT = 0;
    const W = g.world, wy = W && W.waterAt ? W.waterAt(p.x, p.z) : null;
    if (wy != null && !(W.bridges && W.bridges.at && W.bridges.at(p.x, p.z)) && (p.gy || 0) < 1.2) {
      p.gyHold = -0.35;
      if ((p.moving || p.dashT > 0) && W.splash && (p._paddleSplashT = (p._paddleSplashT || 0) - dt) <= 0) {
        p._paddleSplashT = 0.16;
        const ch = Math.cos(p.heading), sh = Math.sin(p.heading);
        W.splash(p.x + ch * 1.15, p.z - sh * 1.15, 0.45);
        W.splash(p.x - ch * 1.15, p.z + sh * 1.15, 0.45);
      }
    }
  }

  /* 2. Egg-Timer Windup / CHRONO Escapement: wind mainspring when not rushing; vent +30% extra heat during Rush Service! */
  if (p.legK('belltimer')) {
    if ((p._clockRushT || 0) > 0) {
      p._clockRushT = Math.max(0, p._clockRushT - dt);
      if (p.heat > 0) p.heat = Math.max(0, p.heat - p.stats.cooling * 0.3 * dt);
      if (Math.random() < dt * 16) {
        fx.glow.spawn(p.x + rand(-0.8, 0.8), (p.gy || 0) + rand(0.6, 2.2), p.z + rand(-0.8, 0.8), 0, rand(1, 2.4), 0, 0.35, 0.12, 0.02, 0xffffff, hue(0xffd84a, 0x6ff2ff), 0, 0, 0, 2);
      }
    } else {
      const prev = p._clockWind || 0;
      const rate = p.moving || p.dashT > 0 ? 0.17 : 0.34;
      const next = clamp(prev + rate * dt, 0, 1);
      p._clockWind = next;
      if (prev < 0.75 && next >= 0.75) {
        p.cue('belltimer');
        g.audio.play('optic', { vol: 0.32, pitch: 1.55 });
      }
    }
  }

  /* 3. Dim-Sum Tea Trolley / DISPENSER Minelayer: recharge 3 rear-chute slots & tick armed floor traps! */
  if (p.legK('hotdrop')) {
    if (!p._trapCd) exo4Init(p);
    let mask = 0;
    for (let i = 0; i < 3; i++) {
      if (p._trapCd[i] > 0) p._trapCd[i] = Math.max(0, p._trapCd[i] - dt);
      if (p._trapCd[i] <= 0) mask |= 1 << i;
    }
    p._trapMask = mask;
    if (p._traps) {
      for (let i = 0; i < p._traps.length; i++) {
        const tr = p._traps[i];
        if (!tr.live) continue;
        tr.t -= dt;
        if (tr.arm > 0) {
          tr.arm -= dt;
          continue;
        }
        if ((tr.pulse -= dt) <= 0) {
          tr.pulse = 0.48;
          if (Theme.idx) fx.ring(tr.x, tr.z, 0.25, 2.2, 0.35, 0xff5a3a, 0.9, tr.gy + 0.08);
          else fx.lit.spawn(tr.x + rand(-0.2, 0.2), tr.gy + 0.25, tr.z + rand(-0.2, 0.2), rand(-0.2, 0.2), rand(1.2, 2.2), rand(-0.2, 0.2), 0.7, 0.16, 0.42, 0xffffff, 0xf6efe4, -0.2, 0.6);
        }
        let trig = tr.t <= 0;
        if (!trig) {
          for (const e of g.enemyTargets) {
            if (!e.alive || e.untargetable || guarded(e)) continue;
            if (!(e.def && e.def.fly) && Math.abs((e.gy || 0) - tr.gy) > 2.2) continue;
            if (Math.hypot(e.x - tr.x, e.z - tr.z) <= 2.3 + (e.radius || 0.6)) { trig = true; break; }
          }
        }
        if (trig) detonateTrap(p, tr);
      }
    }
  }
}

/** @param {any} p @returns {number} */
export function exo4SpeedMul(p) {
  if (p.legK('belltimer') && (p._clockRushT || 0) > 0) return 1.18;
  return 1;
}
