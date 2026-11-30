// @ts-check
// Signature combat and movement mechanics for the third wave of exotic leg chassis (mech/legs-exotic3.js):
//   cryorink    (legs_zamboni) - Fresh Ice: Slide dashes lay chilling/heat-venting ice lanes (+22% skate speed on cool zones, freezes pursuers)
//   teslawhisk  (legs_tesla)   - Static Whisk: rolling winds a Dynamo Capacitor (0..100%); dashing at full charge fires a 5.2 m SHOCK chain-nova
//   pestlethump (legs_mortar)  - Pestle Thump: Hop landings slam a 62-dmg heavy shockwave (triggers SHATTER on frozen targets; 2nd chain-hop widens to 4.8 m)
// Kept modular (<30 KB) with zero per-frame allocations (docs/PERFORMANCE.md).
import { Theme } from '../core/theme.js';
import { clamp, rand } from '../core/util.js';
import { control } from './control.js';
import { inflict } from './status.js';
import { crackGuard } from './armour.js';

const hue = (cozy, war) => (Theme.idx ? war : cozy);
/** Reusable 4-slot scratch buffer for Dynamo chain targets (zero per-frame allocations). @type {any[]} */
const _chain = [null, null, null, null];
const _chainD = [0, 0, 0, 0];

/** @param {any} p @param {number} wx @param {number} wz */
function dropCryoLane(p, wx, wz) {
  const g = p.game, fx = g.fx;
  if (!g.zones) return;
  const z = g.zones.add({ x: wx, z: wz, r: 1.85, t: 4.2, type: 'cool', dmg: 18, style: 'w_gelato' });
  if (z) z._zamboni = true;
  p.cue('cryorink', wx, wz);
  g.audio.playAt('vent', wx, wz, { vol: 0.3, pitch: 1.45 });
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable || (e.def && e.def.fly)) continue;
    if (Math.hypot(e.x - wx, e.z - wz) < 2.2 + (e.radius || 0.6)) {
      inflict(g, e, 'chill', 0.36);
    }
  }
  if (Math.random() < 0.75) {
    fx.glow.spawn(wx + rand(-0.6, 0.6), 0.25, wz + rand(-0.6, 0.6), rand(-1, 1), rand(0.6, 1.8), rand(-1, 1), 0.5, 0.15, 0.03, 0xffffff, 0xbfefff, 0, 0, 0, 1.8);
  }
}

/** @param {any} p */
export function exo3DashStart(p) {
  const g = p.game, fx = g.fx;
  /* 1. Gelato Resurfacer / Cryo-Sled: drop the opening ice sheet right as the squeegee sets down! */
  if (p.legK('cryorink')) {
    p._zamboniWakeT = 0;
  }
  /* 2. Eggbeater Dynamo / Tesla-Coil Skates: at 100% Dynamo charge, dashing discharges a 5.2 m chain-SHOCK nova! */
  if (p.legK('teslawhisk') && (p._dynamo || 0) >= 0.99) {
    p._dynamo = 0;
    p.energy = Math.min(p.maxEnergy, p.energy + 18);
    const rr = 5.2, dmg = p.legK('teslawhisk') * (p.bodyK || 1);
    p.cue('teslawhisk');
    g.audio.play('crit', { vol: 0.65, pitch: 1.35 });
    fx.ring(p.x, p.z, 0.6, rr, 0.28, hue(0x8aefff, 0x9ae8ff), 2.3, 0.9);
    fx.sparks(p.x, 1.0, p.z, 12, 0x9ae8ff, 9);

    /* Find up to 4 nearest living hostiles within 5.2 m without allocating arrays. */
    let count = 0;
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z) - (e.radius || 0.6);
      if (d > rr) continue;
      let pos = count;
      if (count < 4) count++;
      else if (d >= _chainD[3]) continue;
      else pos = 3;
      while (pos > 0 && d < _chainD[pos - 1]) {
        _chain[pos] = _chain[pos - 1];
        _chainD[pos] = _chainD[pos - 1];
        pos--;
      }
      _chain[pos] = e;
      _chainD[pos] = d;
    }
    let lx = p.x, lz = p.z;
    for (let i = 0; i < count; i++) {
      const t = _chain[i];
      fx.beam(lx, 1.2, lz, t.x, 1.3, t.z, 0x9ae8ff, 0.09, 0.18, 3);
      inflict(g, t, 'shock', 3.5);
      g.damage(t, dmg, { x: t.x, z: t.z, y: 1.3, kind: 'arc' });
      lx = t.x; lz = t.z;
      _chain[i] = null;
    }
  }
}

/** @param {any} p @param {number} dt */
export function exo3DashStep(p, dt) {
  if (p.legK('cryorink') && (p._zamboniWakeT = (p._zamboniWakeT || 0) - dt) <= 0) {
    p._zamboniWakeT = 0.22;
    dropCryoLane(p, p.x - p.dashX * 0.95, p.z - p.dashZ * 0.95);
  }
}

/** @param {any} p */
export function exo3DashEnd(p) {
  const g = p.game, fx = g.fx, dash = p.stats.dash;
  /* 3. Granite Mortar & Pestle / Pile-Driver: Hop landing slams a >=60-dmg heavy ring (triggers SHATTER; 2nd hop in 1.25 s widens to 4.8 m)! */
  if (p.legK('pestlethump') && dash.type === 'hop') {
    const now = g.time || 0, chained = now - (p._mortarLastAt ?? -9) <= 1.25;
    p._mortarLastAt = chained ? -9 : now;
    const rr = chained ? 4.8 : 3.4;
    const rawDmg = (chained ? 78 : p.legK('pestlethump')) * (p.bodyK || 1);
    p.cue('pestlethump');
    if (p.mech && p.mech.legs && p.mech.legs.mortar) p.mech.legs.mortar.ry = -0.14;
    g.audio.play('land', { vol: chained ? 0.72 : 0.55, pitch: chained ? 0.72 : 0.9 });
    g.audio.play('thump', { vol: chained ? 0.65 : 0.45, pitch: chained ? 0.78 : 0.95 });
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable || (e.def && e.def.fly)) continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d < rr + (e.radius || 0.6)) {
        crackGuard(e, chained ? 110 : 65, { x: e.x, z: e.z, dx: dx / d, dz: dz / d });
        g.damage(e, rawDmg, { x: e.x, z: e.z, y: 0.9, dx: dx / d, dz: dz / d, kind: 'ram', wc: 'heavy' });
        if (e.knock) e.knock((dx / d) * (chained ? 11 : 7), (dz / d) * (chained ? 11 : 7));
        if (chained && !e.isBoss && !e.static) control(e, 'stagger', 0.55);
      }
    }
    fx.ring(p.x, p.z, 0.5, rr, chained ? 0.34 : 0.26, hue(chained ? 0xffe07a : 0xfff4d0, chained ? 0xffb060 : 0xd8dce4), 2.2, 0.35);
    fx.dust(p.x, p.z, chained ? 12 : 7, 0.55, chained ? 4.5 : 3.2);
    fx.shake(chained ? 0.22 : 0.12);
  }
}

/** @param {any} p @param {number} dt */
export function exo3Tick(p, dt) {
  const g = p.game, fx = g.fx;
  /* 1. Zamboni ice-rink upkeep: skate faster & cool faster on cool zones, and pulse CHILL onto hostiles crossing Zamboni lanes! */
  if (p.legK('cryorink') && g.zones && g.zones.list) {
    let onIce = false;
    const pulse = (p._zamboniTick = (p._zamboniTick || 0) - dt) <= 0;
    if (pulse) p._zamboniTick = 0.25;
    for (let i = 0; i < g.zones.list.length; i++) {
      const z = g.zones.list[i];
      if (z.t <= 0 || z.type !== 'cool') continue;
      if (Math.hypot(p.x - z.x, p.z - z.z) < z.r + 0.55) onIce = true;
      if (pulse && z._zamboni) {
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable || (e.def && e.def.fly)) continue;
          if (Math.hypot(e.x - z.x, e.z - z.z) < z.r + (e.radius || 0.6)) {
            inflict(g, e, 'chill', 0.36);
          }
        }
      }
    }
    p._onCoolIce = onIce;
    if (onIce && p.heat > 0) p.heat = Math.max(0, p.heat - 6 * dt);
  }

  /* 2. Eggbeater Dynamo: rolling winds up _dynamo (0..1 in ~13.5 m); stopping holds the charge ready! */
  if (p.legK('teslawhisk')) {
    const prev = p._dynamo || 0, spd = Math.hypot(p.vx, p.vz);
    if (spd > 0.4 && p.dashT <= 0) {
      p._dynamo = clamp(prev + (spd * dt) / 13.5, 0, 1);
      if (prev < 0.99 && p._dynamo >= 0.99) {
        p.cue('teslawhisk');
        g.audio.play('chime', { vol: 0.45, pitch: 1.5 });
      }
    }
    if ((p._dynamo || 0) >= 0.99 && Math.random() < dt * 14) {
      const s = Math.random() < 0.5 ? 1 : -1;
      fx.sparks(p.x + Math.cos(p.heading) * s * 1.1, 0.6, p.z - Math.sin(p.heading) * s * 1.1, 1, 0x9ae8ff, 4);
    }
  }
}

/** @param {any} p @returns {number} */
export function exo3SpeedMul(p) {
  if (p.legK('cryorink') && p._onCoolIce) {
    return 1 + p.legK('cryorink');
  }
  return 1;
}
