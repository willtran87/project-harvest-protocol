// @ts-check
// Crowd control on hostiles goes through here, so the rule for elites, guards and bosses lives in one place (numbers:
// src/data/control.js). Ordinary hostiles take every effect at full value, exactly as before.
//   control(e, kind, seconds)  -> the seconds actually applied (0 = resisted)
//     hard  : 'stun', 'freeze', 'down'   stop it acting; diminished, then a short immunity once it ends
//     brief : 'stagger' (a damage-stage break), 'flinch' (one heavy hit): capped to a moment on elites and bosses;
//             a stagger counts toward the diminishing returns
//     soft  : 'slow'                      speed only; capped while the hostile is immune (slowMul)
//     'open': an intended opening (a boss venting, a cut trunk line): full length, then the immunity
//     'hold': not control at all (landing from a pod, steadying on a roof, running into a wall): full length, no bookkeeping
//   shoveK(e)  -> share of a knock-back's displacement to keep;  slowMul(e, base) -> speed factor while slowed
//   ccImmune(e) -> true while an elite or boss shrugs off hard control (the hull pips show it, hpbars.js)
import { CONTROL } from '../data/control.js';
import { Theme } from '../core/theme.js';
import { DEBUG } from '../core/report.js';
import { guarded } from './arrival.js';

const HARD = { stun: 1, freeze: 1, down: 1 };
const now = (e) => (e.game && e.game.time) || 0;
const cc = (e) => e._cc || (e._cc = { n: 0, last: -99, imm: -99, cue: -99 });

// 'boss' | 'mini' | 'elite' | null (ordinary)
/** @param {any} e  @returns {HP.ControlRank} */
export function rankOf(e) {
  if (!e) return null;
  const d = e.def;
  if (e.isBoss || (d && d.boss) || (e.isVehicle && e.game && e.game.boss === e)) return 'boss';
  if (d && d.mini) return 'mini';
  if ((d && d.elite) || e.kind === 'crawler') return 'elite';
  return null;
}

// mid-way through a marked move: hostiles see committed telegraphs through unless guard-broken (kind 'open')
const busy = (e) => !!(e.mv || e.M || (e._bm && e._bm.ch) || (rankOf(e) && e.tellT > 0));

function resist(e) {
  const c = cc(e), t = now(e), g = e.game;
  if (t - c.cue < CONTROL.resistGap || !g) return;
  c.cue = t;
  const war = Theme.idx === 1, r = e.radius || 1;
  if (g.floatText) g.floatText(e.x, (e.gy || 0) + 3.4 + r * 0.6, e.z, war ? 'RESIST' : 'Shrugged it off', war ? 'grim' : 'cozy');
  if (g.fx && g.fx.ring) g.fx.ring(e.x, e.z, r * 0.9, r * 1.7, 0.28, war ? 0x9ab4cc : 0xfff2c8, 1.6, 1.4);
}

/** @param {any} e a hostile, a vehicle or a boss (HP.Enemy and its like)  @param {HP.ControlKind} kind  @param {number} sec  @returns {number} seconds applied; 0 = resisted */
export function control(e, kind, sec) {
  if (!e || !(sec > 0)) return 0;
  if (kind !== 'hold' && e.unfoldMul > 0 && guarded(e)) return 0; // still arriving: nothing takes hold of it until it can act (arrival.js)
  const rank = CONTROL.off ? null : rankOf(e);
  if (kind === 'slow') { e.slowT = Math.max(e.slowT || 0, sec); return sec; }
  if (CONTROL.off || kind === 'hold') { e.stunT = Math.max(e.stunT || 0, sec); return sec; }
  const T = CONTROL.tier[rank || 'ordinary'], c = cc(e), t = now(e);
  if (kind === 'open') { e.stunT = Math.max(e.stunT || 0, sec); c.imm = Math.max(c.imm, t + sec + T.immune); return sec; }
  if (kind === 'flinch' || kind === 'stagger') {
    if (e.mv && !e._mvBreak) return 0; // committed wind-up poise: ordinary reels and flinches do not abort a marked move
    const d = Math.min(sec, T.flinch);
    if (kind === 'stagger' && t >= c.imm) { if (t - c.last > CONTROL.window) { c.n = 0; c.last = t; } c.n++; } // counts (it can open a window, not hold one open)
    e.stunT = Math.max(e.stunT || 0, d); return d;
  }
  if (!HARD[kind]) { e.stunT = Math.max(e.stunT || 0, sec); return sec; }
  // a boss frame that does not stop for stuns at all (the Giraffe, the Chorus), or any hostile seeing a marked move through (a full cryo freeze still halts ordinary units)
  if (e.static || (rank === 'boss' && !e.def) || ((kind !== 'freeze' || rank) && busy(e)) || t < c.imm) { resist(e); return 0; }
  if (t - c.last > CONTROL.window) c.n = 0;
  const f = CONTROL.dr[Math.min(c.n, CONTROL.dr.length - 1)];
  if (!(f > 0)) { resist(e); return 0; }
  const d = sec * T.hard * f;
  c.n++; c.last = t; c.imm = t + d + T.immune;
  e.stunT = Math.max(e.stunT || 0, d);
  return d;
}

export function shoveK(e) { if (CONTROL.off) return 1; const r = rankOf(e) || (e && e.mv ? 'elite' : 'ordinary'); return CONTROL.tier[r].shove; }

export function slowMul(e, base) {
  const c = e._cc, r = c && !CONTROL.off ? (rankOf(e) || 'ordinary') : null;
  return r && now(e) < c.imm ? Math.max(base, 1 - CONTROL.tier[r].slowCap) : base;
}

export function ccImmune(e) { const c = e._cc; return !!c && !CONTROL.off && now(e) < c.imm && !(e.stunT > 0); }

// ?control=off runs without the rule (everything takes control at full value), for before-and-after measurement; on localhost
// or with ?debug, tests reach the rule as window.__hpControl (tests/control-chain.browser.mjs)
if (typeof window !== 'undefined' && window.location) {
  if (/[?&]control=off/.test(window.location.search)) CONTROL.off = true;
}
if (DEBUG && typeof window !== 'undefined') window.__hpControl = { control, rankOf, ccImmune, CONTROL };
