// @ts-check
// Active in-fight behaviours for shoulder mounts (numbers and stat trade-offs live in mech/extras-data.js;
// 3D models live in mech/shoulders.js). Uses only pooled particles, beams, rings, zones and projectiles:
// zero runtime mesh or material allocations.
import { Theme } from '../core/theme.js';
import { bossFloor } from '../mech/defence-data.js';
import { shoveK } from './control.js';
import { inflict, has } from './status.js';

const L = (a, b) => (Theme.idx ? b : a);
const AUTO = new Set(['lamp', 'egg', 'syrup', 'frost', 'skillet', 'spark']);

/** @param {any} p @param {number} side */
const shPos = (p, side, out) => {
  const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
  out.x = p.x + ca * side * 0.9;
  out.y = 2.4 + (p.gy || 0);
  out.z = p.z - sa * side * 0.9;
  return out;
};
const _o = { x: 0, y: 0, z: 0 };

/** @param {any} p */
export function shInit(p) {
  const Q = p.stats && p.stats.parts;
  if (!Q) { p.sh = null; return; }
  /** @type {Array<{ side: 1|-1, k: string }>} */
  const raw = [];
  if (Q.sl && Q.sl.sh) raw.push({ side: 1, k: Q.sl.sh });
  if (Q.sr && Q.sr.sh) raw.push({ side: -1, k: Q.sr.sh });
  if (!raw.length) { p.sh = null; p.shSteady = 0; return; }
  const slots = raw.map((r, i) => ({
    side: r.side,
    k: r.k,
    cd: AUTO.has(r.k) ? 0.8 + i * 0.75 : 0,
    cut: r.k === 'spike' ? new Set() : null,
  }));
  const count = (k) => slots.filter((s) => s.k === k).length;
  p.shSteady = count('stack');
  p.sh = {
    slots,
    fanN: count('fan'),
    bellN: count('bell'),
    stackN: p.shSteady,
    stackCd: 0,
    wasDash: false,
    kills: 0,
    cueAt: -9,
  };
}

/** @param {any} g @param {number} x @param {number} z @param {number} range @param {string} [avoidStatus] */
function pickNear(g, x, z, range, avoidStatus) {
  const now = g.time || 0;
  let best = null, bestScore = 1e9;
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d > range + (e.radius || 1)) continue;
    const pen = avoidStatus && has(e, avoidStatus, now) ? 4.5 : 0;
    if (d + pen < bestScore) { bestScore = d + pen; best = e; }
  }
  return best;
}

/** @param {any} p @param {number} dt @param {any} g @param {boolean} ctl */
export function shUpdate(p, dt, g, ctl) {
  const sh = p.sh;
  if (!sh || !p.alive) return;
  const fx = g.fx, dashing = p.dashT > 0;
  if (sh.stackCd > 0) sh.stackCd -= dt;

  // Gyro Ballast / Pancake Stack: thump nearby swarmers when a dash ends
  if (sh.stackN > 0 && sh.wasDash && !dashing && sh.stackCd <= 0) {
    let hit = false;
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable) continue;
      if (Math.hypot(e.x - p.x, e.z - p.z) > 2.8 + (e.radius || 1)) continue;
      hit = true;
      g.damage(e, 18 * sh.stackN * p.dmgMul(), { x: e.x, z: e.z, y: 0.8, kind: 'blast' });
    }
    if (hit) {
      sh.stackCd = 3;
      fx.ring(p.x, p.z, 0.4, 2.8, 0.25, Theme.idx ? 0xd8dce4 : 0xffd27a, 2.2, 0.3);
      fx.dust(p.x, p.z, 6, 0.4, 2.4);
      g.audio.play('land', { vol: 0.5, pitch: 0.9 });
    }
  }

  const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
  for (let i = 0; i < sh.slots.length; i++) {
    const s = sh.slots[i];
    if (s.cd > 0) s.cd -= dt;
    const O = shPos(p, s.side, _o);

    if (s.k === 'spike') {
      if (dashing) {
        if (!sh.wasDash && s.cut) s.cut.clear();
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable || (s.cut && s.cut.has(e))) continue;
          const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
          if (d > 2.3 + (e.radius || 1)) continue;
          const lat = ((dx * ca - dz * sa) / (d || 1)) * s.side;
          if (lat < -0.25) continue;
          if (s.cut) s.cut.add(e);
          g.damage(e, 26 * p.dmgMul(), { x: e.x, z: e.z, y: 1.3, kind: 'melee' });
          if (!e.isBoss && !(e.def && e.def.boss)) {
            const k = (7 / (d || 1)) * shoveK(e);
            e.vx = (e.vx || 0) + dx * k;
            e.vz = (e.vz || 0) + dz * k;
          }
          fx.sparks(e.x, 1.3, e.z, 4, Theme.idx ? 0xff9a4a : 0xe84830, 6);
          if (p.mech && p.mech.kick) p.mech.kick(s.side, 0.1);
        }
      }
      continue;
    }

    if (s.k === 'battery') {
      if (s.cd <= 0 && ctl && p.energy < p.maxEnergy * 0.15) {
        s.cd = 18;
        p.energy = Math.min(p.maxEnergy, p.energy + 22);
        fx.ring(O.x, O.z, 0.25, 1.8, 0.25, 0x8dff6a, 1.8, 1.4);
        fx.sparks(O.x, O.y, O.z, 5, 0x8dff6a, 5);
        g.audio.play('buy', { vol: 0.4, pitch: 1.35 });
        if (g.floatText) g.floatText(p.x, 3.9, p.z, L('Quick sip!', 'AUX SURGE'), Theme.idx ? 'grim' : 'cozy');
      }
      continue;
    }

    if (s.k === 'fluff') {
      if (s.cd <= 0 && g.proj && g.proj.list) {
        for (const pr of g.proj.list) {
          if (pr.team !== 1 || pr.dead || pr.boss || pr.share) continue;
          if (Math.hypot(pr.x - p.x, pr.z - p.z) > 3.2) continue;
          s.cd = 4.5;
          pr.dead = true;
          pr.life = -1;
          const c = Theme.idx ? 0x9ae8ff : 0xffb3d9;
          fx.beam(O.x, O.y, O.z, pr.x, pr.y, pr.z, c, 0.13, 0.2, 2.4);
          fx.sparks(pr.x, pr.y, pr.z, 5, c, 7);
          g.audio.play('shield', { vol: 0.45, pitch: 1.35 });
          if (p.mech && p.mech.kick) p.mech.kick(s.side, 0.07);
          break;
        }
      }
      continue;
    }

    if (!ctl || s.cd > 0) continue;

    if (s.k === 'lamp') {
      let best = null, bd = 16, pinged = false;
      for (const e of g.enemies) {
        if (!e.alive) continue;
        const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
        if (d > 16 || (dx * sa + dz * ca) / d < 0.35) continue;
        const hid = e.cloaked || (e.post && e.post.asleep) || e.dormant;
        if (hid) { fx.ring(e.x, e.z, 0.3, (e.radius || 1) + 0.6, 0.65, 0xffe48a, 1.5); pinged = true; }
        if (!e.untargetable && d < bd) { bd = d; best = e; }
      }
      if (best || pinged) {
        s.cd = 6;
        if (best) {
          best.shredT = Math.max(best.shredT || 0, 2.5);
          fx.beam(O.x, O.y, O.z, best.x, 1.5 + (best.gy || 0), best.z, 0xffe48a, 0.14, 0.24, 1.8);
          fx.ring(best.x, best.z, (best.radius || 1) + 0.8, 0.35, 0.25, 0xffe48a, 1.8, 1.8);
        }
        g.audio.play('beep', { vol: 0.24, pitch: 1.45 });
      } else s.cd = 0.45;
    } else if (s.k === 'egg') {
      const ax = p.aimPoint ? p.aimPoint.x : p.x + sa * 8, az = p.aimPoint ? p.aimPoint.z : p.z + ca * 8;
      let best = null, bs = -1e9;
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const da = Math.hypot(e.x - ax, e.z - az), dp = Math.hypot(e.x - p.x, e.z - p.z);
        if (da > 10 && dp > 20) continue;
        const pri = (da <= 10 ? 30 - da : 8 - dp * 0.4) + (e.isBoss || e.mini || (e.def && e.def.elite) ? 12 : 0) + (e.markT > 0 ? -10 : 0) + Math.min(8, (e.maxHp || 100) / 120);
        if (pri > bs) { bs = pri; best = e; }
      }
      if (best) {
        s.cd = 5.5;
        inflict(g, best, 'marked', 5);
        const c = Theme.idx ? 0xff5a4a : 0xffd84a;
        fx.beam(O.x, O.y, O.z, best.x, 1.6 + (best.gy || 0), best.z, c, 0.1, 0.26, 2);
        g.audio.play('beep', { vol: 0.28, pitch: 1.7 });
        if (p.mech && p.mech.kick) p.mech.kick(s.side, 0.05);
      } else s.cd = 0.4;
    } else if (s.k === 'syrup') {
      const best = pickNear(g, O.x, O.z, 16, 'sticky');
      if (best) {
        s.cd = 4.5;
        const a = Math.atan2(best.x - O.x, best.z - O.z);
        g.proj.spawn({ team: 0, kind: 'plasma', x: O.x, y: O.y, z: O.z, ang: a, speed: 22, life: 0.78, dmg: 18 * p.dmgMul(), aoe: 1.8, wid: 0.24, len: 0.55, r: 0.28, color: 0xffc84a, status: { sticky: 4 } });
        fx.sparks(O.x, O.y, O.z, 3, 0xffc84a, 4);
        g.audio.play('mortar', { vol: 0.28, pitch: 1.45 });
        if (p.mech && p.mech.kick) p.mech.kick(s.side, 0.09);
      } else s.cd = 0.35;
    } else if (s.k === 'frost') {
      const best = pickNear(g, O.x, O.z, 12, 'frozen');
      if (best) {
        s.cd = 3.2;
        const a = Math.atan2(best.x - O.x, best.z - O.z);
        g.proj.spawn({ team: 0, kind: 'bullet', x: O.x, y: O.y, z: O.z, ang: a, speed: 36, life: 0.38, dmg: 14 * p.dmgMul(), wid: 0.16, len: 0.75, r: 0.24, color: 0xbfefff, status: { chill: 0.45 } });
        fx.sparks(O.x, O.y, O.z, 4, 0xbfefff, 5);
        g.audio.play('vent', { vol: 0.25, pitch: 1.7 });
        if (p.mech && p.mech.kick) p.mech.kick(s.side, 0.06);
      } else s.cd = 0.3;
    } else if (s.k === 'skillet') {
      const best = pickNear(g, O.x, O.z, 13, 'burn');
      if (best) {
        s.cd = 4.0;
        const a = Math.atan2(best.x - O.x, best.z - O.z);
        g.proj.spawn({ team: 0, kind: 'shell', x: O.x, y: O.y, z: O.z, ang: a, speed: 26, life: 0.54, dmg: 16 * p.dmgMul(), aoe: 1.5, wid: 0.2, len: 0.6, r: 0.26, color: 0xff7a2a, status: { burn: 14 } });
        fx.sparks(O.x, O.y, O.z, 4, 0xff7a2a, 5);
        g.audio.play('mortar', { vol: 0.26, pitch: 1.6 });
        if (p.mech && p.mech.kick) p.mech.kick(s.side, 0.08);
      } else s.cd = 0.35;
    } else if (s.k === 'spark') {
      const best = pickNear(g, O.x, O.z, 9.5, 'shock');
      if (best) {
        s.cd = 3.5;
        fx.beam(O.x, O.y, O.z, best.x, 1.5 + (best.gy || 0), best.z, 0x9ae8ff, 0.12, 0.2, 2.6);
        fx.sparks(best.x, 1.5 + (best.gy || 0), best.z, 5, 0x9ae8ff, 7);
        g.damage(best, 20 * p.dmgMul(), { x: best.x, z: best.z, y: 1.5, kind: 'arc' });
        inflict(g, best, 'shock', 0);
        g.audio.play('crit', { vol: 0.28, pitch: 1.55 });
        if (p.mech && p.mech.kick) p.mech.kick(s.side, 0.06);
      } else s.cd = 0.25;
    }
  }
  sh.wasDash = dashing;
}

/** @param {any} p @param {number} d @param {any} info */
export function shDamage(p, d, info) {
  const sh = p.sh;
  if (!sh || !(d > 0)) return d;
  const g = p.game, now = g.time || 0;
  // Spall Plate / Garlic Bread: shave 14% off hits arriving on an armoured shoulder's flank
  if (info && info.dx !== undefined) {
    const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
    for (let i = 0; i < sh.slots.length; i++) {
      const s = sh.slots[i];
      if (s.k !== 'plate') continue;
      const lat = -s.side * (info.dx * ca - info.dz * sa);
      if (lat > 0.25) {
        d *= 0.86;
        const bf = bossFloor(info, p.maxHp);
        if (bf && d < bf) d = bf;
        if (now - sh.cueAt > 0.35) {
          sh.cueAt = now;
          const O = shPos(p, s.side, _o);
          g.fx.sparks(O.x, O.y, O.z, 3, Theme.idx ? 0xd8dce4 : 0xf2cf7e, 5);
        }
        break;
      }
    }
  }
  // Smoke Discharger / Bao Steamer: graze screen + slowing cloud on a heavy knock or below 65% hull
  if (p.hp - d < p.maxHp * 0.65 || d >= p.maxHp * 0.08) {
    for (let i = 0; i < sh.slots.length; i++) {
      const s = sh.slots[i];
      if (s.k !== 'steam' || s.cd > 0) continue;
      s.cd = 11;
      p.slipT = Math.max(p.slipT || 0, 1.5);
      if (g.zones) g.zones.add({ x: p.x, z: p.z, r: 3.2, t: 2.5, type: 'slow' });
      g.fx.smoke(p.x, 1.6, p.z, 7, 1.1);
      g.fx.ring(p.x, p.z, 0.4, 3.2, 0.3, 0xffffff, 1.8, 0.8);
      g.audio.play('vent', { vol: 0.5, pitch: 1.2 });
      if (g.floatText) g.floatText(p.x, 4.0, p.z, L('Steam cloud!', 'SMOKE OUT'), Theme.idx ? 'grim' : 'cozy');
      break;
    }
  }
  return d;
}

/** @param {any} p */
export function shVent(p) {
  const sh = p.sh;
  if (!sh || !sh.fanN) return;
  const g = p.game, fx = g.fx;
  for (let i = 0; i < sh.slots.length; i++) {
    const s = sh.slots[i];
    if (s.k !== 'fan') continue;
    const O = shPos(p, s.side, _o);
    fx.sparks(O.x, O.y, O.z, 6, 0xbfefff, 6);
  }
  fx.ring(p.x, p.z, 0.5, 5, 0.32, 0xbfefff, 2, 0.8);
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    if (Math.hypot(e.x - p.x, e.z - p.z) <= 5 + (e.radius || 1)) inflict(g, e, 'chill', 0.45 * sh.fanN);
  }
}

/** @param {any} p @param {any} e */
export function shKill(p, e) {
  const sh = p.sh;
  if (!sh || !sh.bellN || !e || !p.alive) return;
  sh.kills++;
  const big = e.isBoss || e.mini || (e.def && (e.def.elite || e.def.boss));
  if (!big && sh.kills % 10 !== 0) return;
  const g = p.game;
  if (g.dropScrap) g.dropScrap(e.x, e.z, 3 * sh.bellN);
  p.energy = Math.min(p.maxEnergy, p.energy + 8 * sh.bellN);
  g.fx.ring(e.x, e.z, 0.3, 2.2, 0.3, 0xffd84a, 2, 1.4);
  g.audio.play('buy', { vol: 0.45, pitch: 1.5 });
  if (g.floatText) g.floatText(e.x, 3.4, e.z, L('Ding!', 'BEACON PING'), Theme.idx ? 'grim' : 'cozy');
}
