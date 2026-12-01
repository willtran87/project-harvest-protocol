// @ts-check
// Status effects on hostiles, in one place: burn, chill, shock, sticky, marked. Weapons, zones and parts call inflict();
// Battle calls statusTick() once per target per frame and statusHit() after every hit that dealt damage. Anything that
// stops or slows a hostile still goes through control.js, so elites and bosses keep their diminishing returns.
//
// The rules, the same for every status:
//   - a status is a timer on the target. Applying it again refreshes the timer; it never stacks past its strongest source.
//   - elites keep 75% of a duration, guards and bosses 50% (STATUS.rank). Hard control is control.js's business.
//   - burn    damage over time that follows the target (4 ticks a second, an 'area' hit: the swarm takes half again).
//   - chill   slows; chill piles up (0..1) while it keeps being applied and at 1 the target freezes (control 'freeze').
//   - shock   while shocked, every hit on it arcs a share of itself to one other hostile nearby.
//   - sticky  slowed and primed: sticky is what the two finishers below use up.
//   - marked  takes 30% more from everything (Battle.damage), the wingmate turns on it, mark-seeking shots prefer it;
//             a marked target that falls passes what is left of its mark to the nearest hostile.
// Combos (two different statuses on one target; each fires once, uses up what it says, then that target cannot combo
// again for STATUS.combo.lock seconds, longer on elites and bosses):
//   burn + chill    THERMAL CRACK  both end; the target is softened (takes 30% more) for 4 s
//   frozen + heavy  SHATTER        a heavy hit (60 or more, or a blade) on a frozen target lands 60% harder; the ice goes
//   sticky + burn   FLARE-UP       the coat goes up: a blast around the target; sticky ends, the burn stays
//   sticky + shock  CONDUCT        the charge runs through the coat: the target is stunned (control.js) and everything
//                                  within reach is shocked and stung; sticky ends
import { control, rankOf } from './control.js';
import { Theme } from '../core/theme.js';
import { rand } from '../core/util.js';
import { DEBUG } from '../core/report.js';

export const STATUS = {
  rank: { elite: 0.75, mini: 0.5, boss: 0.5 },
  burn: { t: 3, cap: 70 },                       // seconds per application; the most a burn may tick for per second
  chill: { slow: 0.7, hold: 1.5, decay: 0.35, freeze: 1.8 }, // slow per application; seconds it counts as chilled; pile-up lost per second once it lapses; the freeze
  shock: { t: 3, arc: 0.3, r: 6, gap: 0.25, min: 6 }, // share of a hit that jumps, how far, the least time between jumps from one target, the smallest hit that jumps
  sticky: { t: 4, slow: 0.6 },
  marked: { t: 4, pass: 8 },                     // (the +30% is Battle.damage's; pass: how far a fallen target's mark jumps)
  combo: { lock: 4, crack: 4, shatter: 0.6, heavy: 60, flare: { dmg: 60, r: 2.6 }, conduct: { dmg: 40, r: 5, stun: 1.2 } },
};
const WORDS = {
  crack: ['Hot and cold: cracked!', 'THERMAL CRACK'], shatter: ['Brain freeze: snapped!', 'SHATTER'], flare: ['Caramelised!', 'FLARE-UP'], conduct: ['Zing! All round the table', 'CONDUCT'],
  frozen: ['Brain freeze!', 'FROZEN'], marked: ['Next, please!', 'MARKED'],
};
const COL = { burn: 0xff7a2a, chill: 0xbfefff, shock: 0x9ae8ff, sticky: 0xffc84a, marked: 0xc89aff };
const now = (g) => g.time || 0;
const war = () => Theme.idx === 1;
const rk = (e) => { const r = rankOf(e); return r ? STATUS.rank[r] : 1; };
const say = (g, e, k, cls) => { if (g.floatText) g.floatText(e.x, (e.gy || 0) + 3.6 + (e.radius || 1) * 0.6, e.z, WORDS[k][Theme.idx ? 1 : 0], Theme.idx ? cls || 'grim' : 'cozy'); };
const st = (e) => e._st || (e._st = { chillT: 0, shockT: 0, stickyT: 0, frozenT: 0, lock: 0, arcAt: -9, fxT: 0, slowT: 0 });

export const has = (e, kind, t) => {
  const S = e._st;
  switch (kind) {
    case 'burn': return e.burnT > 0;
    case 'marked': return e.markT > 0;
    case 'chill': return !!S && S.chillT > t;
    case 'frozen': return !!S && S.frozenT > t;
    case 'shock': return !!S && S.shockT > t;
    case 'sticky': return !!S && S.stickyT > t;
  }
  return false;
};

// Apply a status. v: burn = damage a second; chill = pile-up added (1 = a freeze); shock, sticky, marked = seconds (0 = the usual).
// Returns true when it took. Only hostiles carry these (team 1); anything else is left alone.
export function inflict(g, e, kind, v = 0) {
  if (!e || !e.alive || e.team !== 1 || e.untargetable) return false;
  const t = now(g), S = st(e), k = rk(e);
  switch (kind) {
    case 'burn': e.burnT = Math.max(e.burnT || 0, STATUS.burn.t * k); e.burnDps = Math.min(STATUS.burn.cap, Math.max(e.burnDps || 0, v || 12)); break;
    case 'chill': {
      control(e, 'slow', STATUS.chill.slow); S.chillT = t + STATUS.chill.hold;
      if (e.def && !e.static) {
        e.chill = (e.chill || 0) + (v || 0.1);
        if (e.chill >= 1) { const f = control(e, 'freeze', STATUS.chill.freeze); if (f > 0) { e.chill = 0; S.frozenT = t + f; S.frozeAt = t; frozenFx(g, e); } else e.chill = 0.45; }
      }
      break; }
    case 'shock': S.shockT = Math.max(S.shockT, t + (v || STATUS.shock.t) * k); break;
    case 'sticky': S.stickyT = Math.max(S.stickyT, t + (v || STATUS.sticky.t) * k); control(e, 'slow', STATUS.sticky.slow); break;
    case 'marked': if (!(e.markT > 0)) { g.fx.ring(e.x, e.z, (e.radius || 1) + 1.2, (e.radius || 1) + 0.4, 0.3, COL.marked, 2, 2.2); if (t - (S.saidM ?? -9) > 6) { S.saidM = t; say(g, e, 'marked'); } } e.markT = Math.max(e.markT || 0, (v || STATUS.marked.t) * k); break;
    default: return false;
  }
  combo(g, e, t, S);
  return true;
}

function frozenFx(g, e) {
  const fx = g.fx;
  fx.ring(e.x, e.z, 0.3, 2.6, 0.3, 0xdff6ff, 2.4, 1.2); fx.light(e.x, 2, e.z, 0xbfefff, 12, 0.3);
  for (let i = 0; i < 12; i++) fx.lit.spawn(e.x + rand(-0.8, 0.8), rand(0.4, 2.6), e.z + rand(-0.8, 0.8), rand(-2, 2), rand(1, 4), rand(-2, 2), rand(0.8, 1.6), 0.16, 0.1, 0xffffff, 0xbfefff, 10, 0.3, 1);
  say(g, e, 'frozen'); g.audio.play('shield', { vol: 0.6, pitch: 1.6 });
}

function comboFx(g, e, k, col) {
  const fx = g.fx, r = e.radius || 1;
  fx.ring(e.x, e.z, r * 0.4, r * 2.4, 0.3, col, 2.2, 1.6); fx.ring(e.x, e.z, r * 2.2, r * 0.6, 0.25, 0xffffff, 1.6, 2.2);
  fx.sparks(e.x, 1.6 + r * 0.4, e.z, 12, col, 11);
  g.audio.play('crit', { vol: 0.7, pitch: k === 'crack' ? 0.7 : k === 'flare' ? 0.9 : 1.4, x: e.x, z: e.z });
  say(g, e, k, 'crit');
}

function combo(g, e, t, S) {
  if (t < S.lock || !e.alive) return;
  const pl = g.player, bin = !!(pl && pl.stats && pl.stats.pairing && pl.stats.pairing.id === 'binary');
  const dmK = bin ? 1.25 : 1, rK = bin ? 1.2 : 1;
  const C = STATUS.combo, lock = () => {
    S.lock = t + C.lock / rk(e);
    if (bin && pl && pl.heat > 0) pl.heat = Math.max(0, pl.heat - 10);
  };
  if (e.burnT > 0 && S.chillT > t) { // thermal crack
    lock(); e.burnT = 0; e.burnDps = 0; S.chillT = 0; e.chill = 0; S.frozenT = 0;
    e.shredT = Math.max(e.shredT || 0, C.crack * dmK * rk(e)); comboFx(g, e, 'crack', war() ? 0xd8dce4 : 0xffffff);
    return;
  }
  if (S.stickyT > t && e.burnT > 0) { // flare-up
    lock(); S.stickyT = 0; comboFx(g, e, 'flare', COL.burn);
    g.explode(e.x, e.z, C.flare.r * rK, C.flare.dmg * dmK, 0, { color: COL.burn, silent: true, gy: e.gy });
    return;
  }
  if (S.stickyT > t && S.shockT > t) { // conduct
    lock(); S.stickyT = 0; comboFx(g, e, 'conduct', COL.shock);
    if (e.def && !e.static) control(e, 'stun', C.conduct.stun);
    const L = g.enemyTargets;
    for (let i = 0; i < L.length; i++) { const o = L[i]; if (o === e || !o.alive || o.untargetable) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d > C.conduct.r * rK + (o.radius || 1)) continue;
      g.fx.beam(e.x, 1.7, e.z, o.x, 1.7, o.z, COL.shock, 0.1, 0.16, 3); st(o).shockT = Math.max(st(o).shockT, t + STATUS.shock.t * rk(o)); g.damage(o, C.conduct.dmg * dmK, { x: o.x, z: o.z, y: 1.6, kind: 'arc' }); }
    g.damage(e, C.conduct.dmg * dmK, { x: e.x, z: e.z, y: 1.6, kind: 'arc' });
  }
}

// After a hit on a hostile has dealt `dealt` (Battle.damage). raw: the hit as it was fired.
export function statusHit(g, e, dealt, raw, info) {
  const S = e._st, t = now(g);
  if (!e.alive) { // a marked target has fallen: what is left of the mark moves on
    if (e.markT > 0.5 && !e._markPassed) { e._markPassed = true; let best = null, bd = STATUS.marked.pass; const L = g.enemyTargets; for (let i = 0; i < L.length; i++) { const o = L[i]; if (o === e || !o.alive || o.untargetable || o.markT > 0) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < bd) { bd = d; best = o; } }
      if (best) { best.markT = e.markT; g.fx.beam(e.x, 2.4, e.z, best.x, 2.4, best.z, COL.marked, 0.08, 0.3, 2); g.fx.ring(best.x, best.z, (best.radius || 1) + 1.2, (best.radius || 1) + 0.4, 0.3, COL.marked, 2, 2.2); } }
    return;
  }
  if (!S) return;
  const kind = info.kind;
  if (kind === 'arc' || kind === 'burn') return;
  if (S.frozenT > t && t > (S.frozeAt ?? -9) && t >= S.lock && (kind === 'blade' || raw >= STATUS.combo.heavy)) { // shatter
    const pl = g.player, bin = !!(pl && pl.stats && pl.stats.pairing && pl.stats.pairing.id === 'binary');
    S.lock = t + STATUS.combo.lock / rk(e); S.frozenT = 0; S.chillT = 0; e.chill = 0;
    if (bin && pl && pl.heat > 0) pl.heat = Math.max(0, pl.heat - 10);
    comboFx(g, e, 'shatter', COL.chill);
    g.damage(e, dealt * STATUS.combo.shatter * (bin ? 1.25 : 1), { x: e.x, z: e.z, y: 1.6, kind: 'arc' });
    if (!e.alive) return;
  }
  if (S.shockT > t && raw >= STATUS.shock.min && t - S.arcAt > STATUS.shock.gap) { // the arc
    let best = null, bd = STATUS.shock.r, marked = false; const L = g.enemyTargets;
    for (let i = 0; i < L.length; i++) { const o = L[i]; if (o === e || !o.alive || o.untargetable) continue; const d = Math.hypot(o.x - e.x, o.z - e.z) - (o.radius || 1); if (d > STATUS.shock.r) continue; const m = o.markT > 0; if ((m && !marked) || (m === marked && d < bd)) { bd = d; best = o; marked = m; } } // (an arc goes for a marked hostile first)
    if (best) { S.arcAt = t; g.fx.beam(e.x, 1.8, e.z, best.x, 1.8, best.z, COL.shock, 0.07, 0.12, 3); g.fx.sparks(best.x, 1.8, best.z, 3, COL.shock, 7); g.damage(best, dealt * STATUS.shock.arc, { x: best.x, z: best.z, y: 1.8, kind: 'arc' }); }
  }
}

// Once per hostile per frame (Battle.update): timers that need upkeep, and what each status looks like on its carrier.
export function statusTick(g, e, dt) {
  const S = e._st; if (!S || !e.alive) return;
  const t = now(g);
  if (!(S.chillT > t) && e.chill > 0) e.chill = Math.max(0, e.chill - STATUS.chill.decay * dt);
  const sticky = S.stickyT > t, shock = S.shockT > t, chill = S.chillT > t;
  if (!sticky && !shock && !chill) return;
  if (sticky && (S.slowT -= dt) <= 0) { S.slowT = 0.3; control(e, 'slow', STATUS.sticky.slow); }
  if ((S.fxT -= dt) > 0) return;
  S.fxT = 0.16 + Math.random() * 0.08;
  const fx = g.fx, r = e.radius || 1, y = (e.gy || 0);
  if (sticky) fx.lit.spawn(e.x + rand(-r, r) * 0.7, y + rand(0.8, 2), e.z + rand(-r, r) * 0.7, 0, -0.6, 0, 0.7, 0.12, 0.05, war() ? 0x8dff6a : 0xffc84a, war() ? 0x2a6a2a : 0xe89a1a, 6, 0, 1);
  if (shock) { const a = rand(6.283), b = a + rand(1, 2.4); fx.beam(e.x + Math.sin(a) * r, y + rand(0.8, 2.2), e.z + Math.cos(a) * r, e.x + Math.sin(b) * r, y + rand(0.8, 2.2), e.z + Math.cos(b) * r, COL.shock, 0.05, 0.1, 3); }
  if (chill) fx.glow.spawn(e.x + rand(-r, r) * 0.7, y + rand(0.5, 2.4), e.z + rand(-r, r) * 0.7, 0, rand(0.2, 0.8), 0, 0.5, 0.12, 0.02, 0xffffff, COL.chill, 0, 0, 0, 1.8);
}

// The nearest marked hostile to (x, z) within r, or null: the wingmate turns on what has been marked (allies.js)
export function markedNear(g, x, z, r) {
  let best = null, bd = r; const L = g.enemyTargets;
  for (let i = 0; i < L.length; i++) { const o = L[i]; if (!(o.markT > 0) || !o.alive || o.untargetable) continue; const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; best = o; } }
  return best;
}

// What a target is carrying, for a card, a test or the wingmate: ['burn', 'sticky', ...]
export function statusOf(g, e) { const t = now(g), out = []; for (const k of ['burn', 'chill', 'frozen', 'shock', 'sticky', 'marked']) if (has(e, k, t)) out.push(k); return out; }

if (DEBUG && typeof window !== 'undefined') /** @type {any} */ (window).__hpStatus = { STATUS, inflict, statusOf, has };
