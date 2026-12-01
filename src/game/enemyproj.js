// @ts-check
// Interactive hostile munitions, 3D weapon-matched shot/lob styling, counterplay hooks, and role ordnance synergies.
// Kept modular so combat.js, enemies.js, archetypes.js, melee.js, framefx.js, and player.js call small, allocation-free seams.
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { crackGuard, guardUp } from './armour.js';
import { control } from './control.js';
import { paintOn } from './roles.js';
import { applySmartBounce } from './rangedmech.js';

const war = () => Theme.idx === 1;
const hyp = Math.hypot;

/**
 * Rate-limited floating callout above a world point.
 * @param {any} g
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {[string, string]} pair
 * @param {'warn' | 'crit' | 'cozy' | 'grim' | 'info'} [cls]
 */
function sayAt(g, x, y, z, pair, cls = 'warn') {
  if (!g || !g.floatText) return;
  const ti = war() ? 1 : 0;
  const style = ti ? (cls === 'cozy' ? 'grim' : cls) : (cls === 'grim' ? 'cozy' : cls);
  g.floatText(x, y, z, pair[ti], style);
}

/**
 * Resolves the firing weapon part ID from a hostile's loadout and active hand (`side >= 0` = left `wl`, `side < 0` = right `wr`).
 * @param {any} e
 * @param {number} [side]
 * @returns {string | undefined}
 */
export function epHandStyle(e, side = 1) {
  const d = e && e.def;
  if (!d) return undefined;
  const lo = d.lo;
  if (lo) {
    const pick = side >= 0 ? lo.wl || lo.wr : lo.wr || lo.wl;
    if (pick) return pick;
  }
  if (d.ai === 'drone') return 'w_pop';
  if (d.ai === 'turret') return 'w_burst';
  return undefined;
}

/**
 * Resolves the lob munition `style` for a hostile mortar, grenadier, or saturation lobber so `lobPool` uses authentic 3D vessels.
 * @param {any} e
 * @param {number} [hand]
 * @returns {string}
 */
export function epLobStyle(e, hand = 0) {
  const d = e && e.def, lo = d && d.lo;
  if (lo && hand !== 0) {
    const w = hand > 0 ? lo.wl : lo.wr;
    if (w) return w;
  }
  if (d && (d.ai === 'warden' || (d.ai === 'artillery' && d.elite))) return 'b_arty';
  if (lo && lo.back === 'b_mortar') return 'b_mortar';
  if (lo && (lo.wl === 'w_egg' || lo.wr === 'w_egg')) return 'w_egg';
  return 'w_grenade';
}

/**
 * Enriches options passed to `g.proj.spawn` for hostile shots: attaches 3D `style`, hostile threat tint,
 * `ricochet`/`cluster` modifier ordnance rules, Spotter paint-guidance, and Glint starburst cues.
 * @param {any} e
 * @param {number} side
 * @param {Record<string, any>} o
 * @param {number} mx
 * @param {number} my
 * @param {number} mz
 * @returns {Record<string, any>}
 */
export function epShotOpts(e, side, o, mx, my, mz) {
  const g = e.game, w = war();
  const style = o.style !== undefined ? o.style : epHandStyle(e, side);
  const chorus = !!(o.chorus || (e.def && e.def.chorus));
  const leadGlint = !!(e.isLead && o.kind !== 'flame' && !o.epSub && ((e._ldGlN = (e._ldGlN || 0) + 1) % 3 === 1));
  const parryable = !!(o.parryable || leadGlint);
  let color = o.color ?? e.shotColor;
  if (chorus) color = w ? 0xff78dc : 0xff8ad8;
  else if (parryable) color = o.color ?? (w ? 0xffa838 : 0xff7452);

  /** @type {Record<string, any>} */
  const out = {
    ...o,
    style,
    color,
    owner: e,
    chorus,
    parryable,
  };

  const modK = e.mod && e.mod.k;
  if (modK === 'ricochet' && out.kind !== 'flame') {
    out.bounce = Math.max(out.bounce || 0, 1);
    out.epRicochet = true;
  } else if (modK === 'cluster' && out.kind !== 'flame' && !out.epSub) {
    out.epCluster = 3;
  }

  if (out.kind === 'missile' && paintOn(g) && g.player && g.player.alive) {
    out.turn = (out.turn || 1.8) + 1.25;
    out.target = g.player;
    out.epPaintTurn = true;
  }

  if (parryable && g && g.fx) {
    if (g.fx.hitFrame) g.fx.hitFrame(mx, my, mz, 0.72, 0xffffff, 'starburst', 0.09);
    g.fx.ring(mx, mz, 0.16, 0.95, 0.18, color, 2.1, my);
    if (g.audio && (g._glintSfxT || 0) < g.time) {
      g._glintSfxT = g.time + 0.16;
      g.audio.playAt('beep', mx, mz, { pitch: 1.85, vol: 0.26 });
    }
  }
  return out;
}

/**
 * Enriches options passed to `g.proj.lob` for hostile lobs: 3D vessel `style`, `ricochet`/`cluster` modifiers,
 * and Spotter-painted gentle tracking (`seek`) that drops the instant LoS paint ends.
 * @param {any} e
 * @param {Record<string, any>} o
 * @param {number} [hand]
 * @returns {Record<string, any>}
 */
export function epLobOpts(e, o, hand = 0) {
  const g = e && e.game;
  /** @type {Record<string, any>} */
  const out = {
    style: o.style || epLobStyle(e, hand),
    owner: e,
    ...o,
  };
  if (e && e.mod && !out.sub) {
    if (e.mod.k === 'cluster') out.cluster = Math.max(out.cluster || 0, 3);
    else if (e.mod.k === 'ricochet') {
      out.skip = Math.max(out.skip || 0, 1);
      out.skipK = out.skipK || 0.62;
    }
  }
  if (g && paintOn(g) && g.player && g.player.alive && !out.sub) {
    out.tg = g.player;
    out.seek = Math.max(out.seek || 0, 2.6);
    out.epPainted = true;
  }
  return out;
}

/**
 * Spawns a Shoot-to-Detonate Simmer Orb (`orb_core`) that drifts forward and can be popped mid-air by player fire
 * to blast and stagger nearby hostiles.
 * @param {any} e
 * @param {number} mx
 * @param {number} my
 * @param {number} mz
 * @param {number} ang
 * @param {number} dmg
 */
export function epSpawnSimmerOrb(e, mx, my, mz, ang, dmg) {
  const g = e.game;
  if (!g || !g.proj) return null;
  const w = war(), col = w ? 0xff6828 : 0xff7458;
  const o = epShotOpts(e, 1, {
    kind: 'plasma',
    style: 'w_custard',
    x: mx,
    y: Math.max(1.55, my),
    z: mz,
    ang,
    speed: 7.4,
    life: 3.1,
    dmg,
    aoe: 3.1,
    wid: 0.72,
    len: 0.72,
    r: 0.56,
    color: col,
    k: w ? 2.2 : 1.35,
    orbHp: 20,
    orbMaxHp: 20,
    orbR: 1.05,
  }, mx, my, mz);
  const p = g.proj.spawn({ team: 1, ...o });
  if (p) {
    g.fx.ring(mx, mz, 0.25, 1.35, 0.24, col, 2.0, my);
    if ((e._orbSayT || 0) < g.time) {
      e._orbSayT = g.time + 7;
      sayAt(g, e.x, 4.1 + (e.gy || 0), e.z, ['Simmer pot out!', 'VOLATILE CORE']);
    }
  }
  return p;
}

/**
 * Detonates a Simmer Orb mid-air on `team = 0` so its blast damages and staggers nearby hostiles (never the player)
 * and awards the capped `airpop` counterplay bounty.
 * @param {any} g
 * @param {any} p
 */
export function epDetonateOrb(g, p) {
  if (!p || p.dead) return false;
  p.dead = true;
  p.life = -1;
  const fx = g.fx, w = war(), col = w ? 0xff9a38 : 0xffe078;
  const blastR = 4.4, plMul = g.player && g.player.dmgMul ? g.player.dmgMul() : 1;
  let hitEnemy = null;
  for (let i = 0; i < g.enemyTargets.length; i++) {
    const e = g.enemyTargets[i];
    if (!e.alive || e.untargetable) continue;
    const d = hyp(e.x - p.x, e.z - p.z) - (e.radius || 0.9);
    if (d <= blastR) {
      if (!hitEnemy) hitEnemy = e;
      if (e.def && !e.isBoss && !e.static) control(e, 'stagger', 0.85);
    }
  }
  g.explode(p.x, p.z, blastR, 82 * plMul, 0, { y: p.y || 1.5, color: col, big: true, crit: true, wc: 'area' });
  fx.ring(p.x, p.z, 0.35, blastR * 1.1, 0.28, 0xffffff, 2.3, p.y || 1.4);
  if (fx.hitFrame) fx.hitFrame(p.x, p.y || 1.5, p.z, 1.35, 0xffffff, 'starburst', 0.1);
  if (g.audio) g.audio.playAt('break', p.x, p.z, { pitch: 1.25, vol: 0.65 });
  const paid = hitEnemy && g.armour && g.armour.pay ? g.armour.pay('airpop', hitEnemy) : false;
  if (paid || (g._orbPopSayT || 0) < g.time) {
    g._orbPopSayT = (g.time || 0) + 2.4;
    sayAt(g, p.x, (p.y || 1.5) + 1.4, p.z, ['Popped the pot!', 'CORE DETONATED'], 'crit');
  }
  return true;
}

/**
 * Checks player hitscan beams/rails (`(x0, z0) -> (x1, z1)`) against live hostile Simmer Orbs so lasers and rails pop them cleanly.
 * @param {any} g
 * @param {number} x0
 * @param {number} z0
 * @param {number} x1
 * @param {number} z1
 * @param {number} width
 * @param {number} dmg
 * @returns {number}
 */
export function epHitByPlayerLine(g, x0, z0, x1, z1, width, dmg) {
  if (!g || !g.proj) return 0;
  const list = g.proj.list;
  const lx = x1 - x0, lz = z1 - z0, lenSq = lx * lx + lz * lz;
  if (lenSq < 1e-4) return 0;
  let popped = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.team !== 1 || p.dead || !(p.orbHp > 0)) continue;
    const t = clamp(((p.x - x0) * lx + (p.z - z0) * lz) / lenSq, 0, 1);
    const cx = x0 + lx * t - p.x, cz = z0 + lz * t - p.z;
    const rr = (p.orbR || 1.0) + width;
    if (cx * cx + cz * cz <= rr * rr) {
      p.orbHp -= Math.max(4, dmg);
      g.fx.sparks(p.x, p.y || 1.5, p.z, 3, 0xffffff, 6);
      if (p.orbHp <= 0 && epDetonateOrb(g, p)) popped++;
    }
  }
  return popped;
}

/**
 * Spawns an Apex-Hover Cutter Wheel (`disc_saw`) that flies out, hovers whirring in place for `0.62s`, then boomerangs back
 * toward its thrower (shattering harmlessly if cover blocks the return line).
 * @param {any} e
 * @param {number} mx
 * @param {number} my
 * @param {number} mz
 * @param {number} ang
 * @param {number} dmg
 */
export function epSpawnCutterWheel(e, mx, my, mz, ang, dmg) {
  const g = e.game;
  if (!g || !g.proj) return null;
  const w = war(), col = w ? 0xff7830 : 0xff6e54;
  const o = epShotOpts(e, e.side || 1, {
    kind: 'plasma',
    style: 'w_grater',
    x: mx,
    y: Math.max(1.45, my),
    z: mz,
    ang,
    speed: 14.5,
    life: 2.55,
    dmg,
    wid: 0.62,
    len: 0.62,
    r: 0.46,
    color: col,
    k: w ? 2.0 : 1.25,
    cutterPhase: 0,
    cutterT: 0.68,
  }, mx, my, mz);
  const p = g.proj.spawn({ team: 1, ...o });
  if (p && g.audio) g.audio.playAt('flak', mx, mz, { pitch: 1.45, vol: 0.42 });
  return p;
}

/**
 * Spawns a Timed Air-Split Canister Shell (`puff_cluster`) that flies `~6.4m` as one slug before bursting into a 5-pellet wide fan.
 * @param {any} e
 * @param {number} mx
 * @param {number} my
 * @param {number} mz
 * @param {number} ang
 * @param {number} dmg
 */
export function epSpawnCanister(e, mx, my, mz, ang, dmg) {
  const g = e.game;
  if (!g || !g.proj) return null;
  const w = war(), col = w ? 0xff7428 : 0xff7a52;
  const o = epShotOpts(e, e.side || 1, {
    kind: 'shell',
    style: 'w_flak',
    x: mx,
    y: Math.max(1.45, my),
    z: mz,
    ang,
    speed: 13.5,
    life: 1.35,
    dmg: dmg * 1.15,
    wid: 0.52,
    len: 0.62,
    r: 0.36,
    color: col,
    airSplitDist: 6.4,
    airSplitN: 5,
  }, mx, my, mz);
  return g.proj.spawn({ team: 1, ...o });
}

function burstAirSplit(g, p) {
  p.dead = true;
  p.life = -1;
  const n = p.airSplitN || 5, fx = g.fx, w = war();
  fx.ring(p.x, p.z, 0.22, 1.75, 0.2, p.color, 2.0, p.y);
  fx.sparks(p.x, p.y, p.z, 6, 0xffffff, 7);
  if (g.audio) g.audio.playAt('flak', p.x, p.z, { pitch: 1.35, vol: 0.42 });
  for (let i = 0; i < n; i++) {
    const da = (i - (n - 1) * 0.5) * 0.19;
    g.proj.spawn({
      team: 1,
      kind: 'bullet',
      style: 'w_pop',
      owner: p.owner,
      epSub: true,
      x: p.x,
      y: p.y,
      z: p.z,
      ang: p.ang + da,
      speed: 17.5,
      life: 0.48,
      dmg: p.dmg * 0.46,
      wid: 0.34,
      len: 0.42,
      r: 0.25,
      color: w ? 0xff8c3a : 0xff7e62,
      k: w ? 1.9 : 1.15,
    });
  }
}

/**
 * Spawns radial sub-pellets for a `cluster`-modified hostile shot on impact or expiry (`skip` avoids shotgunning the struck target).
 * @param {any} g
 * @param {any} p
 * @param {any} skipTarget
 */
export function epClusterPop(g, p, skipTarget) {
  const n = p.epCluster || 0;
  if (n <= 0 || p._epClustDone) return;
  p._epClustDone = true;
  const a0 = p.ang + 0.52;
  g.fx.ring(p.x, p.z, 0.2, 1.8, 0.2, p.color, 1.8, p.y || 1.4);
  for (let i = 0; i < n; i++) {
    g.proj.spawn({
      team: 1,
      kind: 'bullet',
      style: 'w_pop',
      epSub: true,
      skip: skipTarget || null,
      owner: p.owner,
      x: p.x,
      y: Math.max(1.1, p.y || 1.4),
      z: p.z,
      ang: a0 + (i / n) * 6.28318,
      speed: 16,
      life: 0.34,
      dmg: p.dmg * 0.32,
      wid: 0.28,
      len: 0.38,
      r: 0.22,
      color: p.color,
    });
  }
}

/**
 * Reflects a hostile projectile back at its shooter (or nearest enemy) as a high-speed guard-cracking `team = 0` return round.
 * @param {any} g
 * @param {any} p
 * @param {any} P
 * @returns {any}
 */
export function epReflect(g, p, P) {
  if (!g || !g.proj || !p || p.dead) return null;
  p.dead = true;
  p.life = -1;
  const owner = p.owner && p.owner.alive && !p.owner.untargetable ? p.owner : g.nearestEnemy(p.x, p.z, 28);
  let ang = (p.ang || 0) + Math.PI;
  if (owner) {
    const d = hyp(owner.x - p.x, owner.z - p.z), lead = Math.min(0.45, d / 50);
    ang = Math.atan2(owner.x + (owner.vx || 0) * lead - p.x, owner.z + (owner.vz || 0) * lead - p.z);
  }
  const mul = P && P.dmgMul ? P.dmgMul() : 1;
  const retDmg = Math.max(78, (p.dmg || 22) * 3.1) * mul;
  const shot = g.proj.spawn({
    team: 0,
    kind: 'bullet',
    style: p.style || 'w_rail',
    x: p.x,
    y: p.y || 1.55,
    z: p.z,
    ang,
    speed: 48,
    life: 1.05,
    dmg: retDmg,
    color: 0xffffff,
    wid: 0.26,
    len: 1.0,
    r: 0.32,
    crit: true,
    ap: true,
    wc: 'heavy',
    target: owner || null,
    turn: owner ? 3.2 : 0,
    epReflected: true,
  });
  g.fx.ring(p.x, p.z, 0.25, 1.85, 0.2, 0xffffff, 2.4, p.y || 1.5);
  g.fx.sparks(p.x, p.y || 1.5, p.z, 8, 0xffe08a, 9);
  if (g.fx.hitFrame) g.fx.hitFrame(p.x, p.y || 1.5, p.z, 0.95, 0xffffff, 'starburst', 0.09);
  if (g.audio) g.audio.play('shield', { vol: 0.58, pitch: 1.75 });
  if (g.hitstop) g.hitstop(0.035);
  return shot;
}

/**
 * Triggered when an `epReflected` round strikes a hostile: cracks its guard heavily, staggers non-bosses, and pays the `reflect` bounty.
 * @param {any} g
 * @param {any} target
 * @param {number} dmg
 */
export function epOnReflectedHit(g, target, dmg) {
  if (!target || !target.alive) return;
  crackGuard(target, Math.max(85, dmg * 1.4), { x: target.x, z: target.z, y: 1.6 });
  if (target.def && !target.isBoss && !target.static) control(target, 'stagger', 0.8);
  const paid = g.armour && g.armour.pay ? g.armour.pay('reflect', target) : false;
  if (paid || (target._refSayT || 0) < g.time) {
    target._refSayT = (g.time || 0) + 2.5;
    sayAt(g, target.x, 3.8 + (target.gy || 0), target.z, ['Back to the counter!', 'RETURN TO SENDER'], 'crit');
  }
}

/**
 * Sticks a delayed-pop flechette/pip onto the player instead of dealing full upfront hit damage.
 * Dashing or venting heat sheds all stuck pips onto the ground harmlessly.
 * @param {any} g
 * @param {any} pl
 * @param {any} p
 * @returns {boolean}
 */
export function epStickPip(g, pl, p) {
  if (!pl || !pl.isPlayer || !pl.alive || pl.untargetable || pl.shellT > 0 || pl.invulnT > 0) return false;
  const pips = pl._ePips || (pl._ePips = []);
  g.damage(pl, p.dmg * 0.35, { x: p.x, z: p.z, y: p.y || 1.5, dx: Math.sin(p.ang), dz: Math.cos(p.ang), kind: 'bullet' });
  if (!pl.alive) return true;
  if (pips.length < 4) {
    pips.push({
      a: Math.atan2(p.x - pl.x, p.z - pl.z) + rand(-0.25, 0.25),
      h: clamp((p.y || 1.5) - (pl.gy || 0), 0.9, 2.1),
      t: 1.15,
      dmg: p.dmg * 0.72,
      bt: 0.22,
    });
  } else {
    pips[0].t = Math.min(pips[0].t, 0.35);
  }
  g.fx.sparks(p.x, p.y || 1.5, p.z, 4, war() ? 0xff8a48 : 0xffe098, 6);
  if ((pl._pipWarnT || 0) < g.time) {
    pl._pipWarnT = g.time + 4.5;
    sayAt(g, pl.x, 3.9 + (pl.gy || 0), pl.z, ['Pinned! Hop to brush off', 'FLECHETTE // DASH TO SHED']);
  }
  return true;
}

/**
 * Sheds all stuck enemy pips from the player when dashing or venting heat.
 * @param {any} pl
 */
export function epShedPips(pl) {
  const pips = pl && pl._ePips;
  if (!pips || !pips.length) return 0;
  const n = pips.length, g = pl.game, fx = g.fx, w = war();
  pips.length = 0;
  const col = w ? 0xffa858 : 0xffe29a;
  fx.ring(pl.x, pl.z, 0.35, 2.2, 0.22, 0xffffff, 1.9, 1.3 + (pl.gy || 0));
  if (fx.burst) {
    fx.burst('pin', pl.x, 1.4 + (pl.gy || 0), pl.z, Math.min(10, 3 + n * 2), [0xffffff, col], {
      speed: 6.5, up: 3.8, life: 0.5, size: 0.22, grav: 13, bounce: 1, along: 1, keep: 1, k: w ? 2.2 : 1.45,
    });
  } else {
    fx.sparks(pl.x, 1.4 + (pl.gy || 0), pl.z, 6, col, 8);
  }
  if (g.audio) g.audio.play('clank', { pitch: 1.9, vol: 0.35 });
  if ((pl._shedSayT || 0) < g.time) {
    pl._shedSayT = g.time + 1.8;
    sayAt(g, pl.x, 3.8 + (pl.gy || 0), pl.z, ['Brushed right off!', 'FLECHETTES SHED'], 'cozy');
  }
  return n;
}

/**
 * Ticks stuck enemy pips on the player: renders protruding glowing needles, chirps as fuse nears zero, and pops if not shed.
 * @param {any} pl
 * @param {number} dt
 */
export function epPlayerTick(pl, dt) {
  const pips = pl._ePips;
  if (!pips || !pips.length) return;
  if (!pl.alive || pl.dashT > 0 || pl.ventT > 0) {
    if (pl.alive && (pl.dashT > 0 || pl.ventT > 0)) epShedPips(pl);
    else pips.length = 0;
    return;
  }
  const g = pl.game, fx = g.fx, w = war(), col = w ? 0xff5838 : 0xff7868;
  const r = (pl.radius || 0.9) * 0.82, baseY = (pl.gy || 0) + (pl.y || 0);
  for (let i = pips.length - 1; i >= 0; i--) {
    const P = pips[i];
    P.t -= dt;
    P.bt -= dt;
    const sa = Math.sin(P.a), ca = Math.cos(P.a);
    const px = pl.x + sa * r, py = baseY + P.h, pz = pl.z + ca * r;
    fx.beam(px, py, pz, px + sa * 0.52, py + 0.14, pz + ca * 0.52, P.t < 0.35 ? 0xffffff : col, 0.065, 0.04, 2.3);
    if (P.bt <= 0) {
      P.bt = Math.max(0.08, P.t * 0.26);
      fx.ring(px + sa * 0.35, pz + ca * 0.35, 0.08, 0.38, 0.12, col, 1.8, py);
      if (g.audio) g.audio.play('beep', { pitch: 1.6 + (1.15 - P.t) * 0.7, vol: 0.16 });
    }
    if (P.t <= 0) {
      pips.splice(i, 1);
      fx.ring(px, pz, 0.18, 1.35, 0.2, col, 2.1, py);
      fx.sparks(px, py, pz, 6, col, 8);
      pl.slowT = Math.max(pl.slowT || 0, 0.55);
      g.damage(pl, P.dmg, { x: px, z: pz, y: py, dx: -sa, dz: -ca, kind: 'bullet' });
      if ((pl._pipPopSayT || 0) < g.time) {
        pl._pipPopSayT = g.time + 2.2;
        sayAt(g, pl.x, 3.8 + baseY, pl.z, ['Prickly!', 'PIPS BURST']);
      }
    }
  }
}

/**
 * Surface Ignition Combo: when a hostile flame jet or prism beam sweeps across a hostile `snare` ground patch
 * (or armed `a_snare` trap), it flash-ignites into a brief burning ring!
 * @param {any} g
 * @param {number} x0
 * @param {number} z0
 * @param {number} x1
 * @param {number} z1
 * @param {number} rad
 */
export function epIgniteSnares(g, x0, z0, x1, z1, rad) {
  if (!g || !g.zones) return 0;
  const Zs = g.zones.list, lx = x1 - x0, lz = z1 - z0, lenSq = lx * lx + lz * lz;
  let lit = 0;
  for (let i = Zs.length - 1; i >= 0; i--) {
    const z = Zs[i];
    if (z.team !== 1 || z.type !== 'snare' || z._ignited) continue;
    let dSq = 0;
    if (lenSq < 1e-4) {
      const dx = z.x - x0, dz = z.z - z0;
      dSq = dx * dx + dz * dz;
    } else {
      const t = clamp(((z.x - x0) * lx + (z.z - z0) * lz) / lenSq, 0, 1);
      const cx = x0 + lx * t - z.x, cz = z0 + lz * t - z.z;
      dSq = cx * cx + cz * cz;
    }
    const rr = (z.r || 2.4) + rad;
    if (dSq > rr * rr) continue;
    z._ignited = true;
    g.zones._end(z);
    Zs.splice(i, 1);
    const br = Math.max(2.2, (z.r || 2.5) * 1.06);
    g.zones.add({ x: z.x, z: z.z, r: br, t: 3.4, type: 'burn', dmg: 7.5 * (1 + (g.tier || 0) * 0.06), team: 1 });
    g.fx.ring(z.x, z.z, 0.35, br * 1.15, 0.3, war() ? 0xff6a1a : 0xffb838, 2.3, 0.16);
    if (g.fx.crown) g.fx.crown(z.x, 0.1, z.z, br * 0.65, 0.65, 0.24, 0xffffff, war() ? 0xff5a1a : 0xffa828);
    if (g.audio) g.audio.playAt('flame', z.x, z.z, { pitch: 1.25, vol: 0.45 });
    if ((g._igSayT || 0) < g.time) {
      g._igSayT = g.time + 3.0;
      sayAt(g, z.x, 2.4 + (z.gy || 0), z.z, ['Caramelised!', 'FLASH IGNITION']);
    }
    lit++;
  }
  return lit;
}

/**
 * Per-frame step for special hostile projectiles (`team === 1`), called from `Projectiles.update`.
 * Returns `true` when the projectile consumed itself and should be removed from `Projectiles.list`.
 * @param {any} g
 * @param {any} p
 * @param {number} dt
 * @returns {boolean}
 */
export function epStep(g, p, dt) {
  if (p.dead) return true;

  // Spotter-guided missile loses extra tracking immediately if Spotter paint drops
  if (p.epPaintTurn && !paintOn(g)) {
    p.epPaintTurn = false;
    p.turn = Math.max(0, (p.turn || 0) - 1.25);
  }

  // Hostile flame jets ignite hostile snare zones they cross
  if (p.kind === 'flame' && ((p._igN = (p._igN || 0) + 1) & 3) === 1) {
    epIgniteSnares(g, p.x, p.z, p.x, p.z, p.r || 0.6);
  }

  // 1. Shoot-to-Detonate Simmer Orb
  if (p.orbHp > 0) {
    if ((p._orbRingT = (p._orbRingT || 0) - dt) <= 0) {
      p._orbRingT = 0.26;
      const gy = g.world && g.world.heightAt ? g.world.heightAt(p.x, p.z, p.gy || 0) : 0;
      g.fx.ring(p.x, p.z, 0.85, 1.05, 0.26, p.color, 1.5, 0.08 + gy, false);
    }
    const list = g.proj.list, orR = p.orbR || 1.05;
    for (let j = 0; j < list.length; j++) {
      const q = list[j];
      if (q.team !== 0 || q.dead || q.ghost) continue;
      const dx = q.x - p.x, dz = q.z - p.z, rr = orR + (q.r || 0.25);
      if (dx * dx + dz * dz <= rr * rr) {
        p.orbHp -= Math.max(5, q.dmg || 10);
        if (!q.pierce && !(q.pierceLeft > 0)) { q.dead = true; q.life = -1; }
        g.fx.sparks(p.x, p.y, p.z, 4, 0xffffff, 7);
        if (p.orbHp <= 0) return epDetonateOrb(g, p);
      }
    }
  }

  // 2. Timed Air-Split Canister
  if (p.airSplitDist > 0) {
    const trv = hyp(p.x - p.x0, p.z - p.z0);
    if (trv >= p.airSplitDist) {
      burstAirSplit(g, p);
      return true;
    }
  }

  // 3. Apex-Hover Cutter Wheel
  if (p.cutterPhase !== undefined) {
    p.cutterT -= dt;
    if (p.cutterPhase === 0 && p.cutterT <= 0) {
      p.cutterPhase = 1;
      p.cutterT = 0.62;
      p.vx = 0;
      p.vz = 0;
      p.speed = 0.1;
      p.grindWait = 0.62;
      g.fx.ring(p.x, p.z, 0.35, 1.45, 0.55, p.color, 1.9, p.y);
      if ((g._cutSayT || 0) < g.time) {
        g._cutSayT = g.time + 4.5;
        sayAt(g, p.x, p.y + 1.2, p.z, ['Spinning cutter!', 'APEX BLADE']);
      }
    } else if (p.cutterPhase === 1) {
      p.vx = 0;
      p.vz = 0;
      if ((p._whirT = (p._whirT || 0) - dt) <= 0) {
        p._whirT = 0.16;
        g.fx.ring(p.x, p.z, 0.95, 0.35, 0.16, 0xffffff, 1.6, p.y);
      }
      if (p.cutterT <= 0) {
        p.cutterPhase = 2;
        const own = p.owner && p.owner.alive ? p.owner : null;
        p.ang = own ? Math.atan2(own.x - p.x, own.z - p.z) : p.ang + Math.PI;
        p.speed = 16.5;
        p.vx = Math.sin(p.ang) * p.speed;
        p.vz = Math.cos(p.ang) * p.speed;
        p.life = Math.max(p.life, 1.15);
      }
    } else if (p.cutterPhase === 2) {
      const own = p.owner && p.owner.alive ? p.owner : null;
      if (own && hyp(own.x - p.x, own.z - p.z) < (own.radius || 1.0) + 0.55) {
        g.fx.sparks(p.x, p.y, p.z, 3, p.color, 5);
        p.dead = true;
        return true;
      }
    }
  }
  return false;
}

/**
 * Handles hostile obstacle bounce/shatter rules in `Projectiles.update`:
 * - Cutter wheel on return (`cutterPhase === 2`) shatters harmlessly against cover.
 * - `epRicochet` bounces once off cover toward the player with a distinct ring & spark cue.
 * @param {any} g
 * @param {any} p
 * @param {any} hitOb
 * @returns {'bounced' | 'shattered' | false}
 */
export function epObstacleHit(g, p, hitOb) {
  if (p.cutterPhase === 2) {
    g.fx.sparks(p.x, p.y, p.z, 7, 0xffe08a, 8);
    g.fx.ring(p.x, p.z, 0.2, 1.2, 0.18, 0xffffff, 1.9, p.y);
    if (g.audio) g.audio.playAt('clank', p.x, p.z, { pitch: 1.5, vol: 0.4 });
    if ((g._cutBrkT || 0) < g.time) {
      g._cutBrkT = g.time + 3.0;
      sayAt(g, p.x, p.y + 1.1, p.z, ['Clattered on the stall!', 'BLADE SHATTERED'], 'cozy');
    }
    return 'shattered';
  }
  if (p.bounce > 0 && (p.kind === 'bullet' || p.kind === 'shell' || p.kind === 'plasma')) {
    p.bounce--;
    applySmartBounce(g, p, hitOb);
    const pl = g.player;
    if (pl && pl.alive && hyp(pl.x - p.x, pl.z - p.z) < 15) {
      p.ang += clamp(angDiff(p.ang, Math.atan2(pl.x - p.x, pl.z - p.z)), -0.35, 0.35);
      p.vx = Math.sin(p.ang) * p.speed;
      p.vz = Math.cos(p.ang) * p.speed;
    }
    g.fx.ring(p.x, p.z, 0.16, 1.05, 0.16, p.color, 2.0, p.y);
    if (hitOb.hp !== undefined) g.damageObstacle(hitOb, p.dmg);
    if ((g._ricSayT || 0) < g.time) {
      g._ricSayT = g.time + 3.2;
      sayAt(g, p.x, p.y + 1.0, p.z, ['Bounced!', 'RICOCHET']);
    }
    return 'bounced';
  }
  return false;
}

/**
 * Per-frame check on hostile lobs in `Projectiles.update`: drops Spotter tracking immediately if `paintOn(g)` is lost.
 * @param {any} g
 * @param {any} L
 */
export function epLobStep(g, L) {
  if (L.epPainted && !paintOn(g)) {
    L.epPainted = false;
    L.seek = 0;
    L.tg = null;
  }
}

/**
 * Shield-Wall Prism Refraction: finds a braced/guarded allied `shield` or `a_wall` standing in front of `a_laser` along `ang`.
 * @param {any} g
 * @param {any} e
 * @param {number} ang
 * @returns {any}
 */
export function epFindPrismWall(g, e, ang) {
  const sx = Math.sin(ang), sz = Math.cos(ang), now = g.time || 0;
  let best = null, bestU = 13.5;
  for (let i = 0; i < g.enemies.length; i++) {
    const o = g.enemies[i];
    if (o === e || !o.alive || o.stunT > 0 || o.exposeT > 0 || o.plateOffT > now) continue;
    const isShield = o.def && (o.def.ai === 'shield' || o.def.arch === 'wall');
    if (!isShield) continue;
    if (o.def.ai === 'shield' && o.gd && !(guardUp(o))) continue;
    if (Math.abs((o.gy || 0) - (e.gy || 0)) > 2.2) continue;
    const dx = o.x - e.x, dz = o.z - e.z;
    const u = dx * sx + dz * sz;
    if (u < 2.0 || u > bestU) continue;
    const perp = Math.abs(dx * sz - dz * sx);
    if (perp > (o.radius || 1.1) + 0.85) continue;
    if (Math.sin(o.aim) * sx + Math.cos(o.aim) * sz < 0.25) continue;
    bestU = u;
    best = o;
  }
  return best;
}

/**
 * Checks whether a previously locked prism wall ally is still valid to refract `a_laser`'s beam.
 * @param {any} g
 * @param {any} wall
 * @returns {boolean}
 */
export function epPrismWallValid(g, wall) {
  if (!wall || !wall.alive || wall.stunT > 0 || wall.exposeT > 0 || wall.plateOffT > (g.time || 0)) return false;
  if (wall.def && wall.def.ai === 'shield' && wall.gd && !guardUp(wall)) return false;
  return true;
}

/**
 * Conductor Downbeat Chord: cues up to 2 nearby ranged allies on `a_conduct`'s beat to fire synchronized Chorus-rimmed shots.
 * @param {any} g
 * @param {any} cond
 * @param {any} tgt
 */
export function epConductorBeat(g, cond, tgt) {
  if (!g || !cond || !tgt || !tgt.alive) return 0;
  const col = war() ? 0xff78dc : 0xff8ad8;
  let cued = 0;
  for (let i = 0; i < g.enemies.length && cued < 2; i++) {
    const o = g.enemies[i];
    if (o === cond || !o.alive || o.isBoss || o.stunT > 0 || o.mv || !o.los) continue;
    const ai = o.def && o.def.ai;
    if (ai !== 'grunt' && ai !== 'flak' && ai !== 'heavy' && ai !== 'carrier' && ai !== 'blinker' && ai !== 'drone') continue;
    if (hyp(o.x - cond.x, o.z - cond.z) > 10.5) continue;
    cued++;
    o._chordBy = cond;
    o._chordUntil = g.time + 0.45;
    o.tellT = Math.max(o.tellT || 0, 0.42);
    g.fx.beam(cond.x, 2.3 + (cond.gy || 0), cond.z, o.x, 1.8 + (o.gy || 0), o.z, col, 0.11, 0.38, 2.3);
    g.fx.ring(o.x, o.z, 0.3, (o.radius || 1) + 0.65, 0.38, col, 1.9, 0.2 + (o.gy || 0));
    if (g.fx.later) {
      g.fx.later(0.4, () => {
        if (g.state !== 'play' || !o.alive || o.stunT > 0 || !cond.alive || cond.stunT > 0 || o._chordBy !== cond) return;
        o._chordBy = null;
        const a = Math.atan2(tgt.x - o.x, tgt.z - o.z);
        o.aim = a;
        o.shoot(a, { dmg: 12.5, speed: 17.5, wid: 0.44, len: 0.65, r: 0.32, chorus: true, parryable: cued === 1 });
      });
    }
  }
  if (cued > 0) {
    cond._chordBeatAt = g.time;
    if ((cond._chordSayT || 0) < g.time) {
      cond._chordSayT = g.time + 6.5;
      sayAt(g, cond.x, 4.1 + (cond.gy || 0), cond.z, ['All together now!', 'CHORD VOLLEY']);
    }
  }
  return cued;
}

/**
 * Interrupts any pending Conductor chord shots if the Conductor is stunned or defeated mid-beat, causing cued gunners to flinch.
 * @param {any} g
 * @param {any} cond
 */
export function epConductorInterrupt(g, cond) {
  if (!g || !cond || (g.time || 0) - (cond._chordBeatAt ?? -9) > 0.85) return 0;
  cond._chordBeatAt = -9;
  let dropped = 0;
  for (let i = 0; i < g.enemies.length; i++) {
    const o = g.enemies[i];
    if (!o.alive || o._chordBy !== cond) continue;
    o._chordBy = null;
    o.cd = Math.max(o.cd || 0, 1.4);
    control(o, 'flinch', 0.5);
    dropped++;
  }
  if (dropped > 0) {
    sayAt(g, cond.x, 4.0 + (cond.gy || 0), cond.z, ['Off the beat!', 'VOLLEY DROPPED'], 'crit');
  }
  return dropped;
}
