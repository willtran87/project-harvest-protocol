// @ts-check
// Armour on held frames: where a hit lands, what it was fired from, the guard that has to be broken first, what a hurt
// frame does about it, and what the player earns for solving a formation. Numbers: ARMOUR in src/data/tough.js (the cards
// and tests/balance-sim.mjs read the same table). Nothing here makes a hostile immune: the factors multiply and the product
// is never less than ARMOUR.floor. Bosses and guards (mini-bosses) keep their own rules and are passed through untouched.
//
//   armourIntake(e, d, info, raw) -> d    called by Enemy.takeDamage: facing, armour type against hit class, guard meter
//   armourTick(e, dt)                     called by Enemy.update: guard refill, low-hull reactions (on a timer)
//   armourBounty(e) -> factor             called by Enemy.die: the drop for a finishing hit in a plated back
//   giveGuard(e, leader)                  a guard meter for e (idempotent). e.gd = { v, max, hitAt, brokeAt, openUntil }
//   guardUp(e) / guardShare(e)            for the pips (hpbars.js), the squad marker and the wingmate
//   class Armour (battle.armour)          per-mission reward caps and the squad events
// Seams:
//   cmb-squads: a linked wall sets e.linkN (live linked neighbours); a squad leader is found through e.squad.leader (or
//     giveGuard(e, true)); tactics.onGuardBreak(e) is called when a guard empties; tactics.fallback(e) -> {x, z} is asked for
//     the point a hurt back-liner falls back to; tactics calls battle.armour.onLeaderDown(sq, e) / onWallBreak(sq, e).
//   damage info: info.dx/dz = the hit's travel direction, info.kind = weapon kind, info.wc = hit class when the caller knows it.
import { ARMOUR, armourOf, hitClass, hitMul, weaponClass } from '../data/tough.js';
import { control } from './control.js';
import { Theme } from '../core/theme.js';
import { DEBUG } from '../core/report.js';

const G = ARMOUR.guard, F = ARMOUR.facing, R = ARMOUR.react;
const exempt = (e) => e.isBoss || !e.def || e.def.boss || e.def.mini || e.def.holo;
const war = () => Theme.idx === 1;
const say = (e, pair, cls) => { const g = e.game; if (g.floatText) g.floatText(e.x, (e.gy || 0) + 3.3 + (e.radius || 1) * 0.7, e.z, pair[Theme.idx ? 1 : 0], Theme.idx ? cls || 'grim' : cls === 'warn' ? 'warn' : 'cozy'); }; // (market: the outlined face reads on pale ground; yellow does not)

function init(e) {
  e.arm = exempt(e) ? 'frame' : armourOf(e.type, e.def);
  e._born = (e.game && e.game.time) || 0;
  if (!ARMOUR.off && !exempt(e) && !e.def.swarm && G.kinds[e.type]) giveGuard(e, false);
}

export function giveGuard(e, leader) {
  if (!e || e.gd || ARMOUR.off || exempt(e) || e.def.swarm || !(e.maxHp > 0)) return;
  if (e.arm === undefined) { init(e); if (e.gd) return; }
  const share = G.kinds[e.type] ?? (leader ? G.leader : 0);
  if (!share) return;
  const t = e.game.time || 0, fresh = t - e._born < 3 && e.hp >= e.maxHp;
  // (a squad's first leader also arrives sturdier: formations.js applies TOUGH.lead.) One promoted in the field gets the
  // guard only, and it has to fill first.
  const base = e.maxHp * share * (e.def.elite ? G.elite : 1);
  e.gd = { v: leader && !fresh ? 0 : base, base, max: base, hitAt: leader && !fresh ? t - G.rest : -99, brokeAt: -99, openUntil: 0, paid: false, fill: false, lead: !!leader };
}
export const guardUp = (e) => !!(e.gd && e.gd.v > 0);
export const guardShare = (e) => (e.gd ? Math.max(0, e.gd.v / e.gd.max) : 0);

export function crackGuard(e, amt, info = {}) {
  const gd = e && e.gd;
  if (!gd || !(gd.v > 0)) return false;
  const t = (e.game && e.game.time) || 0;
  gd.v = Math.max(0, gd.v - amt);
  gd.hitAt = t; gd.fill = false;
  if (gd.v <= 0) { breakGuard(e, info); return true; }
  if (e.game && e.game.audio) e.game.audio.playAt('clank', e.x, e.z, { vol: 0.34, pitch: 1.2 });
  return false;
}

// ---- what a hit sounds and looks like: a clang off plate, a splash into a soft spot (rate-limited per frame and per field)
function cue(e, info, k, blocked, cls) {
  const g = e.game, fx = g.fx, t = g.time || 0, A = g.armour || e;
  if (k <= 0.9) {
    e._plateT = t; // the damage number is drawn small and grey (battle.js)
    if (t - (e._clT ?? -9) < 0.28) return; e._clT = t;
    const x = info.x ?? e.x, z = info.z ?? e.z, y = info.y ?? 1.6;
    fx.sparks(x, y, z, blocked ? 5 : 3, war() ? 0xcfe6ff : 0xffffff, 8, -(info.dx || 0), -(info.dz || 0)); // sparks fly back the way the shot came
    if (t - (A._clG ?? -9) > 0.11) { A._clG = t; g.audio.play('clank', { vol: blocked ? 0.34 : 0.24, pitch: 1.5 + (e.radius || 1) * -0.2, x: e.x, z: e.z }); }
    if ((e._plN = (e._plN || 0) + 1) % 9 === 1) say(e, blocked ? ['Off the crust!', 'GUARD'] : ['Crusty side!', 'PLATING'], 'warn');
  } else if (k >= 1.15) {
    e._softT = t; // the damage number is drawn big (battle.js)
    if (t - (e._sfT ?? -9) < 0.35) return; e._sfT = t;
    const x = info.x ?? e.x, z = info.z ?? e.z, r = e.radius || 1;
    fx.sparks(x, 1.5 + r * 0.3, z, 7, war() ? 0xffb050 : 0xffe37a, 10, info.dx || 0, info.dz || 0); // the splash carries on through
    fx.ring(e.x, e.z, r * 0.4, r * 1.5, 0.18, war() ? 0xffc070 : 0xffffff, 1.6, 2);
    if ((e._sfN = (e._sfN || 0) + 1) % 7 === 1) say(e, cls === 'heavy' ? ['Cracked it!', 'PLATE CRACKED'] : ['Soft spot!', 'WEAK POINT'], 'crit');
  }
}

function breakGuard(e, info) {
  const g = e.game, fx = g.fx, gd = e.gd, t = g.time || 0, r = e.radius || 1, w = war();
  gd.v = 0; gd.brokeAt = t; gd.openUntil = t + G.open; gd.fill = false;
  e.guardDownT = t + G.down; // formations.js: a bearer whose guard is down drops its links in the wall
  e._mvBreak = true;
  if (e.def.speed > 0) control(e, 'open', G.stagger * (r > 1.25 ? 0.7 : 1));
  e.turtleT = 0; e.shownT = Math.max(e.shownT || 0, G.open + 0.5);
  if (e.mech) { e.mech.flash = 1; e.mech.sq = Math.min(0.26, (e.mech.sq || 0) + 0.14); }
  fx.ring(e.x, e.z, r * 0.6, r * 2.6, 0.3, w ? 0xcfe6ff : 0xffffff, 2, 2);
  fx.sparks(e.x, 1.6 + r * 0.4, e.z, 16, w ? 0xcfe6ff : 0xfff6c8, 12, info.dx || 0, info.dz || 0);
  fx.debris(e.x, 1.4 + r * 0.5, e.z, 9, w ? [0x8a96a8, 0xcfd8e4, 0x4a5160] : [0xfff2d8, 0xf2c48a, 0xffffff], 9);
  g.audio.play('break', { vol: 0.8, pitch: 0.8, x: e.x, z: e.z }); g.audio.play('clank', { vol: 0.5, pitch: 0.7, x: e.x, z: e.z });
  if (g.hitstop) g.hitstop(0.035);
  say(e, e.arm === 'shield' ? ['Lid is off!', 'SHIELD BROKEN'] : ['Crust cracked!', 'GUARD BROKEN'], 'crit');
  if (!gd.paid && g.armour) { gd.paid = true; g.armour.pay('guard', e); }
  if (g.tactics && g.tactics.onGuardBreak) { try { g.tactics.onGuardBreak(e); } catch (err) { /* the squad's reaction is optional */ } }
}

export function armourIntake(e, d, info, raw) {
  if (e.arm === undefined) init(e);
  const dir = info.dx !== undefined && e.aim !== undefined;
  const fc = dir ? -(info.dx * Math.sin(e.aim) + info.dz * Math.cos(e.aim)) : 0; // 1 = square on its front, -1 = square in its back
  if (ARMOUR.off || exempt(e)) { // the rules before this table: a third more in any held frame's back, and the bulwark's front plate
    if (dir && e.mech && !e.isBoss && fc < -0.55) d *= ARMOUR.backAny;
    if (e.def.ai === 'shield' && dir && fc > 0.25 && !exempt(e)) d *= 0.2;
    return d;
  }
  const g = e.game, t = g.time || 0, plated = e.arm === 'plate' || e.arm === 'shield';
  const cls = info.wc !== undefined ? info.wc : hitClass(info.kind, raw);
  let k = hitMul(e.arm, cls, info.hv ? ARMOUR.heavyHit : raw), side = 0; // (info.hv: a caller that deals a big hit as a steady stream, the test player)
  const bare = e.plateOffT > t; // formations.js: its front plate is off for the moment (knocked out of line, opened for a volley)
  if (dir) {
    if (plated) { if (fc > F.frontCos) { side = 1; if (!bare) k *= Math.min(1, F.front + F.shed * (e._mark || 0)); } else if (fc < F.backCos) { side = -1; k *= F.back; } }
    else if (e.mech && fc < -0.55) { side = -1; k *= ARMOUR.backAny; }
  }
  if (e.turtleT > t) k *= side < 0 ? R.turtle.back : side > 0 || !dir ? R.turtle.front : 1; // braced: the front takes less, the back more
  const gd = e.gd; let blocked = false, broke = false;
  if (gd && gd.v > 0) {
    const frontal = e.arm === 'shield';
    if (frontal ? side > 0 && (cls !== 'area' || info.kind === 'flame') && !bare : true) { // a shield's guard is its front, and blasts and lobs go round it (a jet of flame does not); any other guard is all round
      k *= frontal ? G.block : side < 0 ? G.backThrough : G.through; blocked = side >= 0;
      const farCut = e._farHitT > t && cls === 'rapid' ? 0.5 : 1;
      gd.v -= raw * (G.drain[cls] || 1) * farCut * (e.apT > t ? 2 : 1) * (e._crunchT > t ? 1.6 : 1); gd.hitAt = t; gd.fill = false; broke = gd.v <= 0;
    }
  } else if (gd) gd.hitAt = t;
  if (e.apT > t && k < 0.85) k = 0.85; // armour-piercing shots (combat._status sets apT) mostly ignore plate and guard
  if (k < ARMOUR.floor) k = ARMOUR.floor;
  if (gd && gd.openUntil > t) k *= G.openMul;
  e._side = side;
  cue(e, info, k, blocked, cls);
  if (broke) breakGuard(e, info);
  // a light frame that is badly hurt ducks sideways out of the next shot (announced by the dust and the hop; a few times at most)
  if (e.arm === 'frame' && e.mech && dir && e.def.speed > 0 && e.role !== 'support' && !e.def.elite && e.hp - d * k > 0 && e.hp < e.maxHp * R.step.at && t > (e._stepAt || 0) && (e._stepN || 0) < R.step.max && !(e.stunT > 0) && !e.mv) {
    e._stepAt = t + R.step.gap; e._stepN = (e._stepN || 0) + 1;
    const s = (e.strafe || 1) * R.step.push; e.kx += -info.dz * s; e.kz += info.dx * s;
    g.fx.dust(e.x, e.z, 5, 0.4, 2.5); if (e.mech) e.mech.sq = Math.max(e.mech.sq || 0, 0.14);
    if (e._stepN === 1) say(e, ['Whoops, sidesteps!', 'EVASIVE']);
  }
  return d * k;
}

// The finishing hit landed in a plated back: its drop is worth half as much again (capped per mission).
export function armourBounty(e) {
  const g = e.game;
  if (ARMOUR.off || !g.armour || e._side !== -1 || !(e.arm === 'plate' || e.arm === 'shield')) return 1;
  if (!g.armour.pay('flank', e, true)) return 1;
  say(e, ['Round the back!', 'FLANK KILL'], 'crit');
  return 1 + ARMOUR.reward.flank.scrapMul;
}

export function armourTick(e, dt) {
  if (ARMOUR.off) return;
  if (e.arm === undefined) init(e);
  const g = e.game, t = g.time || 0, gd = e.gd;
  if (gd && gd.v < gd.max && t - gd.hitAt > G.rest && t - gd.brokeAt > G.down) { // left alone: the guard comes back, visibly
    if (!gd.fill) { gd.fill = true; e.shownT = Math.max(e.shownT || 0, G.refill + 1); g.fx.ring(e.x, e.z, (e.radius || 1) * 2.2, (e.radius || 1) * 0.8, 0.5, war() ? 0xcfe6ff : 0xffffff, 1.6, 1.2); say(e, e.arm === 'shield' ? ['Lid back on', 'SHIELD RESTORING'] : ['Crust firming up', 'GUARD RESTORING'], 'warn'); }
    gd.v = Math.min(gd.max, gd.v + (gd.max / G.refill) * dt); if (gd.v >= gd.max) gd.fill = false;
  }
  if (e.retT > t) { // falling back: a steady pull toward the point, as a mender keeps its distance
    const dx = e.retX - e.x, dz = e.retZ - e.z, l = Math.hypot(dx, dz);
    if (l > 1.5) { e.kx += (dx / l) * R.retreat.speed * 3 * dt; e.kz += (dz / l) * R.retreat.speed * 3 * dt; } else e.retT = 0;
  }
  if ((e._arT = (e._arT || 0) - dt) > 0) return;
  e._arT = 0.3 + Math.random() * 0.1;
  if (exempt(e) || e.def.swarm || e.state !== 'fight' || e.untargetable) return;
  const leads = !!(e.isLead || (e.squad && e.squad.leader === e));
  if (!gd && leads) { if ((e._ldN = (e._ldN || 0) + 1) >= 3) giveGuard(e, true); } // a squad's leader has a guard (once it has held the flag for a second: the first pick is often changed as the squad forms)
  else if (gd && leads && !gd.lead && !gd.leadBoost && (e._ldN = (e._ldN || 0) + 1) >= 3) { const km = G.leadMul || 1.25; gd.base *= km; gd.max *= km; gd.v *= km; gd.leadBoost = true; } // an already-guarded front-liner that leads a formation carries a heavier command guard
  else if (!leads) { e._ldN = 0; if (gd && gd.lead && !(gd.openUntil > t)) { e.gd = null; return; } if (gd && gd.leadBoost) { const km = 1 / (G.leadMul || 1.25); gd.base *= km; gd.max *= km; if (gd.v > gd.max) gd.v = gd.max; gd.leadBoost = false; } } // the flag has passed on: so has the guard that came with it
  if (gd && e.linkN !== undefined) { const m = gd.base * (1 + G.link * (e.linkN || 0)); if (m !== gd.max) { gd.max = m; if (gd.v > m) gd.v = m; } } // a linked wall stands behind a bigger guard
  const hf = e.hp / e.maxHp, plated = e.arm === 'plate' || e.arm === 'shield';
  if (plated) {
    const T = R.turtle;
    if (hf < T.at && t > (e._turAt || 0) && !(e.stunT > 0) && !e.mv && !(e.tellT > 0) && e.def.speed > 0) {
      e._turAt = t + T.again; e.turtleT = t + T.t; control(e, 'slow', T.t); e.shownT = Math.max(e.shownT || 0, T.t);
      g.fx.ring(e.x, e.z, (e.radius || 1) * 2, (e.radius || 1) * 1.1, 0.35, war() ? 0x9ab4cc : 0xfff2c8, 1.6, 1.4);
      g.audio.play('clank', { vol: 0.4, pitch: 0.9, x: e.x, z: e.z });
      say(e, ['Tucks in! Go round', 'BRACING: FLANK IT'], 'warn');
    }
  } else if (!e._ret && hf < R.retreat.at && e.def.speed > 0 && (e.role === 'ranged' || e.role === 'support') && !(e.stunT > 0) && !e.mv) {
    e._ret = true; // once: back behind the line or to its mender (no mending of its own)
    let p = null;
    if (g.tactics && g.tactics.fallback) { try { p = g.tactics.fallback(e); } catch (err) { p = null; } }
    if (!p && e.squad) { let best = null; for (const m of e.squad.members) if (m !== e && m.alive && (m.def.ai === 'medic' || m.role === 'front')) { if (!best || m.def.ai === 'medic') best = m; } if (best) { const pl = g.player, dx = best.x - pl.x, dz = best.z - pl.z, l = Math.hypot(dx, dz) || 1; p = { x: best.x + (dx / l) * 3.5, z: best.z + (dz / l) * 3.5 }; } }
    if (!p) { const pl = g.player, dx = e.x - pl.x, dz = e.z - pl.z, l = Math.hypot(dx, dz) || 1; p = { x: e.x + (dx / l) * 9, z: e.z + (dz / l) * 9 }; }
    e.retX = p.x; e.retZ = p.z; e.retT = t + R.retreat.t;
    g.fx.dust(e.x, e.z, 5, 0.4, 2.5);
    say(e, ['Off for a breather', 'FALLING BACK'], 'warn');
  }
}

// The intended kill order for the formation nearest the player: whoever keeps the others going (menders, callers, anything in
// a support slot), then the flag (a squad without its leader breaks), then the back line, then the front; a plated frame whose
// guard is up comes last. tactics.priority() answers instead when cmb-squads provides one. For the wingmate's call-out
// (allies.js) and the test player (tests/bot BOT=smart). Not for per-frame use.
const FIRST = { medic: 1, a_relink: 1, a_conduct: 1, a_spot: 1, carrier: 1, a_tether: 1, a_lull: 1, a_jam: 1 };
export function priorityTarget(g, reach = 26) {
  const T = g.tactics, pl = g.player;
  if (!T || !pl) return null;
  if (T.priority) { try { const p = T.priority(); if (p && p.alive) return p; } catch (err) { /* fall through to the plain order */ } }
  let rows = null; if (typeof T.squads === 'function') { try { rows = T.squads(); } catch (err) { rows = null; } }
  let sq = null, bd = reach;
  if (rows) for (const r of rows) { if (r.asleep || r.alive < 2) continue; for (const m of r.members) { if (!m.alive || m.untargetable) continue; const d = Math.hypot(m.x - pl.x, m.z - pl.z); if (d < bd) { bd = d; sq = r; } } }
  if (!sq) return null;
  let best = null, bs = 1e9;
  for (const m of sq.members) {
    if (!m.alive || m.untargetable || (m.post && m.post.asleep)) continue;
    const role = m.slot && m.slot.role, plated = m.arm === 'plate' || m.arm === 'shield';
    let w = FIRST[m.type] || role === 'support' ? 0 : m === sq.leader || m.isLead ? 1 : role === 'siege' || role === 'ranged' || role === 'overwatch' || m.role === 'ranged' ? 2 : plated ? 4 : 3;
    if (plated && guardUp(m) && w < 4) w += 1.5; // a flag behind a standing guard is not the quick answer
    const s = w * 100 + Math.hypot(m.x - pl.x, m.z - pl.z);
    if (s < bs) { bs = s; best = m; }
  }
  return best && bs < 300 ? best : null; // only a target worth calling: support, a leader, or the back line (the front needs no call)
}

// Per-mission bookkeeping: reward caps (nothing here can be farmed) and the squad events raised by tactics.
export class Armour {
  constructor(game) { this.g = game; this.paid = { guard: 0, flank: 0, leader: 0, wall: 0, reflect: 0, airpop: 0 }; }
  // true when the reward was given. `own`: the caller pays it out itself (the drop of a flank kill)
  pay(kind, e, own) {
    const W = ARMOUR.reward[kind], g = this.g;
    if (!W || (this.paid[kind] || 0) >= W.cap) return false;
    this.paid[kind] = (this.paid[kind] || 0) + 1;
    if (!own && W.scrap && g.dropScrap) g.dropScrap(e.x, e.z, W.scrap * (1 + (g.tier || 0) * 0.06));
    return true;
  }
  // tactics: a squad's leader has fallen (the squad's stagger is tactics' own)
  onLeaderDown(sq, e) { if (!e || ARMOUR.off) return; if (this.pay('leader', e)) say(e, ['Head of the table has gone home!', 'LEADER DOWN'], 'crit'); }
  // tactics: a linked wall has been broken open
  onWallBreak(sq, e) { if (!e || ARMOUR.off) return; if (this.pay('wall', e)) say(e, ['The big tray is down!', 'WALL BROKEN'], 'crit'); }
}

if (DEBUG && typeof window !== 'undefined') window.__hpArmour = { ARMOUR, armourOf, hitClass, hitMul, weaponClass, giveGuard, guardUp, priorityTarget };
