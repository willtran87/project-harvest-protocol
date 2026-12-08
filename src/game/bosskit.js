// @ts-check
// Boss fights: the shared machinery. A boss is data (src/data/bosses.js: the rules are stated at the top of that file);
// this file runs it. What lives here:
//   the attack runner   bossRun(b, dt, key)   one attack at a time, chosen for where the player is; wind-up, landing,
//                                              recovery (the punish window), combo links, feints, held variants, channels
//   marks and strikes   the kit's own list: every hit is a share of the player's hull, carries its attack's name
//                       (info.atk), and goes through the damage and grace rules in one place (hurt)
//   earned kills        intake(): armoured stretches, parts and weak points by where a hit lands, the stagger meter, wards
//   phases              hull cannot skip a phase; each change is a set piece that clears every mark and shields the player
//   enrage, statistics (g.bk.stats), the boss bar (ui/bossbar.js), retry at the boss with a tip (startAtBoss, bossTip)
// Seams (named where they are):
//   moves.js bossMoves()      calls bossRun first; a boss with no entry in BOSSES runs the old fixed-order timer unchanged
//   moves.js sigTick          calls kitTick once a frame through registerMoves' tick list (strikes, rings, timers, the bar)
//   bossphase.js bossPhase()  stands down for a boss on the kit (b.bk)
//   the boss's takeDamage     wrapped on the INSTANCE when the kit attaches, so Enemy bosses, the Giraffe, the Chorus and
//                             a vehicle all go through intake() first and their own code after, untouched
//   player parts              a mark with parry: true reaches Player.takeDamage with info.parry; a part that turns it sets
//                             info.parried (and info.reflect); the kit does the boss's side (onParry)
import { Theme } from '../core/theme.js';
import { report } from '../core/report.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { tele } from './telegraph.js';
import { control } from './control.js';
import { BOSSKIT, BOSSES, minWind } from '../data/bosses.js';
import { bossHud } from '../ui/bossbar.js';
import { hasBlade } from './melee.js';

const war = () => Theme.idx === 1;
const tx2 = (p) => (Array.isArray(p) ? p[war() ? 1 : 0] : p);
const hyp = Math.hypot;
const COL = () => (war() ? 0xff4030 : 0xff8ab8);

// One per battle: every boss on the kit, the live strikes and rings, and the statistics the test players read.
export function kitOf(g) {
  if (g.bk) return g.bk;
  const G = (g.bk = /** @type {any} */ ({
    list: [], strikes: [], rings: [], wq: [], hitGapT: 0, hudT: 0, boss: null,
    stats: { atk: {}, staggers: 0, parts: 0, enrage: 0, phases: 0, grace: 0, parry: 0, feints: 0, breaks: 0, downT: 0, fightT: 0, minGap: 99, lastHitAt: -99 },
    // a travelling ring that will reach (x, z): { eta, dx, dz } with (dx, dz) the way THROUGH it (toward where it came from)
    ringAt(x, z) {
      /** @type {any} */ let best = null;
      const see = (ox, oz, r, speed, r1, wait) => { const d = hyp(x - ox, z - oz); if (d < r || d > r1 + 0.5) return; const eta = wait + (d - r) / speed; if (!best || eta < best.eta) best = { eta, reach: r1 + 0.5 - d, dx: (ox - x) / (d || 1), dz: (oz - z) / (d || 1) }; }; // reach: how far to back off to be out of it altogether
      for (const r of G.rings) see(r.x, r.z, r.r, r.speed, r.r1, 0);
      for (const o of G.strikes) if (o.shape === 'ring') see(o.x, o.z, o.r0, o.speed, o.r1, Math.max(0, o.t));
      return best;
    },
    // the next strike a frame with a parry could turn, if the player stays where they are
    nextParry() {
      const pl = g.player; /** @type {any} */ let best = null;
      for (const o of G.strikes) if (o.parry && o.t > 0 && within(o, pl, 0) && (!best || o.t < best.t)) best = { t: o.t, x: o.x, z: o.z, shape: o.shape, atk: o.use.id };
      return best;
    },
  }));
  return G;
}
const diffRow = (g) => BOSSKIT.diff[clamp((g.diff && g.diff.index) ?? 1, 0, 2)] || BOSSKIT.diff[1];
const lockK = (g) => { const L = BOSSKIT.lock, s = g.player && g.player.stats && +g.player.stats.speed; return s > 0 ? clamp(L.ref / s, L.min, L.max) : 1; };

// ---------------------------------------------------------------------------------------------------------------------
// Shapes
const inArc = (brg, arc) => Math.abs(angDiff(arc[0], brg)) <= arc[1];
// is target t inside strike o (grown by m)?
function within(o, t, m = 0) {
  const dx = t.x - o.x, dz = t.z - o.z, rr = (t.radius || 1) * 0.4 + m;
  if (o.shape === 'c') { const d = hyp(dx, dz); if (d >= o.r + rr) return false; if (o.holes) for (const h of o.holes) if (hyp(t.x - h.x, t.z - h.z) < h.r - rr * 0.5) return false; return true; }
  if (o.shape === 'l') { const sx = Math.sin(o.a), sz = Math.cos(o.a), u = dx * sx + dz * sz, v = dx * sz - dz * sx; return u > -0.4 && u < o.len && Math.abs(v) < o.wid / 2 + rr; }
  if (o.shape === 'k') { const d = hyp(dx, dz); return d < o.r + rr && (d < 1 || Math.abs(angDiff(o.a, Math.atan2(dx, dz))) < o.half + 0.06); }
  return hyp(dx, dz) < o.r0 + rr; // a ring's slam: the disc it starts from
}

// ---------------------------------------------------------------------------------------------------------------------
// Attaching. Returns the boss's kit state, or null when this boss has no entry in BOSSES (it keeps the old timer).
export function attachBoss(b, key, over) {
  if (b.bk !== undefined) return b.bk;
  const def = over || BOSSES[key || (b.def && b.def.ai)];
  if (!def || BOSSKIT.off) { b.bk = null; return null; }
  const g = b.game, G = kitOf(g), S = BOSSKIT.stagger;
  if (def.hull) { const f = b.maxHp > 0 ? b.hp / b.maxHp : 1; b.maxHp = def.hull * ((g.diff && g.diff.hp) || 1); b.hp = b.maxHp * f; if (b.hp0) b.hp0 = b.maxHp; }
  const K = (b.bk = /** @type {any} */ ({
    b, g, G, def, key: key || (b.def && b.def.ai), D: diffRow(g), state: 'idle', t: 0, gapT: def.first ?? 2.5, phase: 0, cur: null, cds: {}, last: null, force: null, used: {},
    stag: 0, need: S.need * b.maxHp * ((def.stagger && def.stagger.need) || 1), stagAt: -99, down: 0, lockT: 0, trans: null, fightT: 0, enraged: 0, coverT: 0, mv: null,
    parts: (def.parts || []).map((p) => ({ ...p, def: p, max: p.hp * b.maxHp, hp: p.hp * b.maxHp, alive: true, flashT: 0 })), wards: [], wardWatch: null, gone: {}, callT: 0, call: null,
  }));
  b.phase = 0; K.main = g.boss === b && !over; // the mission's boss (the bar's second storey, the hold on reinforcements); a mini- or mid-boss given a def of its own, or a boss kind brought in some other way, is not
  // the one seam on the boss itself: its own takeDamage, whatever class it is, runs after the kit's intake
  const base = b.takeDamage;
  b.takeDamage = function (d, info) {
    info = info && typeof info === 'object' ? info : {};
    const d2 = intake(K, d, info);
    const r = d2 > 0 ? base.call(b, d2, info) : 0;
    after(K);
    return r;
  };
  G.list.push(K);
  if (K.main) {
    G.boss = K;
    G.stats = { atk: {}, staggers: 0, parts: 0, enrage: 0, phases: 0, grace: 0, parry: 0, feints: 0, breaks: 0, downT: 0, fightT: 0, minGap: 99, lastHitAt: -99 };
  } else if (!G.boss) G.boss = K;
  // the helpers it will call are asked of the frame pool now, a phase ahead, so none is built at the moment it arrives (docs/PERFORMANCE.md, rule 4)
  if (def.helpers && g.frames && g.frames.want) for (const q of def.helpers) { try { g.frames.want(q[0], q[1] || 1); } catch (e) { report('bosskit:want', e); } }
  if (def.phases && def.phases[0] && def.phases[0].enter) { try { def.phases[0].enter(ctx(K), api(K)); } catch (e) { /* a phase's dressing must not stop the fight */ } }
  return K;
}
export const bossDown = (b) => !!(b && b.bk && b.bk.down > 0);
// True while a boss on the kit is alive and has begun acting. The director holds its reinforcements and the nests stop
// dispensing for as long (director.js, swarm.js): a boss fight is the boss and the helpers it calls itself.
export function bossFight(g) { const G = g && g.bk; if (!G) return false; for (const K of G.list) if (K.main && K.def.hold !== false && K.b.alive && K.b.hp > 0 && K.fightT > 0) return true; return false; } // (a boss whose data says `hold: false` shares the field: the m9 crawler rolls in mid-rush)

// ---------------------------------------------------------------------------------------------------------------------
// Which way the boss's body points: its gun's aim, or (def `facing: 'heading'`, e.g. the crawler, whose turret turns on its
// own) the hull's heading. Part arcs, weak points and c.behind are all measured from this.
const faceOf = (K) => { const b = K && K.b; if (!b) return undefined; return K.def && K.def.facing === 'heading' ? (b.heading ?? b.aim) : (b.aim ?? b.heading); };
// What the boss knows about the player when it chooses and draws an attack.
function ctx(K) {
  const b = K.b, g = K.g, pl = g.player, dx = pl.x - b.x, dz = pl.z - b.z, dist = hyp(dx, dz) || 0.01, ang = Math.atan2(dx, dz), ux = dx / dist, uz = dz / dist;
  const facing = faceOf(K) ?? ang;
  return {
    g, b, pl, K, dist, ang, ux, uz, nx: uz, nz: -ux, close: dist < 7.5 + (b.radius || 1), far: dist > 18 + Math.max(0, (b.radius || 1) - 2), behind: Math.abs(angDiff(facing, ang)) > 2.1,
    cover: K.coverT > 1.5, still: (pl.stillT || 0) > 1.2, phase: K.phase, hpF: b.hp / b.maxHp, diff: (g.diff && g.diff.index) ?? 1, mix: K.D.mix, enraged: K.enraged > 0, last: K.last, rand,
  };
}
const eshare = (K) => (BOSSKIT.mul || 1) * K.D.share * (K.enraged > 0 ? BOSSKIT.enrage.share + (K.enraged - 1) * BOSSKIT.enrage.more : 1);

// The helpers a boss's data is written with (marks while an attack is being drawn; the rest at any time).
function api(K, U) {
  const b = K.b, g = K.g;
  const add = (o) => {
    o.use = U; o.share = o.share ?? U.def.share; o.t = U.wind + (o.at || 0); o.T = o.t; o.parry = o.parry ?? !!U.def.parry;
    { const lk = lockK(g), at = o.at || 0, fit = (v) => (v > at ? at + (v - at) * lk : v * lk); if (o.track) o.track = { ...o.track, lock: fit(o.track.lock) }; if (o.chase) o.chase = { ...o.chase, lock: fit(o.chase.lock) }; } // the last window is sized to the player's frame (BOSSKIT.lock); marks of one attack that stop together still do
    const T = tele(g), own = o.lob ? null : b;
    if (o.shape === 'c') o.h = T.circle(o.x, o.z, o.r, o.t, o.kind || 'blast', own);
    else if (o.shape === 'l') o.h = T.lane(o.x, o.z, o.a, o.len, o.wid, o.t, o.kind || 'rush', own);
    else if (o.shape === 'k') o.h = T.cone(o.x, o.z, o.a, o.r, o.half, o.t, o.kind || 'sweep', own);
    else { o.h = T.circle(o.x, o.z, o.r0, o.t, 'blast', own); g.fx.ring(o.x, o.z, Math.min(o.r1, 14), o.r0, o.t, COL(), 2, 0.12, false); } // a ring: the slam's disc fills while a hoop closes in on it
    // what a reader of marks may know (the test player, a parry cue): its attack, a hollow middle, what blocks it
    o.h.atk = U.id; o.h.parry = o.parry; if (o.holes) { o.h.holes = o.holes; o.safeH = o.holes.map((q) => T.circle(q.x, q.z, q.r, o.t, 'own', own)); } if (o.los) o.h.los = { x: b.x, z: b.z }; if (o.shape === 'ring') { o.h.ring = true; }
    U.strikes.push(o); K.G.strikes.push(o);
    U.end = Math.max(U.end, o.t + (o.shape === 'ring' ? (o.r1 - o.r0) / o.speed : 0));
    return o;
  };
  return {
    g, b, K,
    lane: (o) => add({ shape: 'l', ...o }), circle: (o) => add({ shape: 'c', ...o }), cone: (o) => add({ shape: 'k', ...o }),
    ring: (o) => add({ shape: 'ring', speed: 15, wid: 1.6, ...o }),
    // a point `len` from the boss along bearing a, stopped short of walls and the edge of the level
    along(a, len, minTopY = 0) { const W = g.world, sx = Math.sin(a), sz = Math.cos(a), br = b.navR || b.radius || 1; let d = Math.min(len, (W.rayHit ? W.rayHit(b.x, b.z, sx, sz, len + 2, minTopY) : len) - br - 0.6); while (d > 1 && W.inside && !W.inside(b.x + sx * d, b.z + sz * d)) d -= 1.5; return { x: b.x + sx * Math.max(0, d), z: b.z + sz * Math.max(0, d) }; },
    leap(x, z, T = 0.7, h = 5) { K.mv = { x0: b.x, z0: b.z, x1: x, z1: z, t: 0, T, h }; },
    // jump clear of the player by about d (a phase change's opening move)
    leapAway(d = 14, T = 0.8, h = 5) { const c = ctx(K); let best = null, bs = -1e9; for (let i = -3; i <= 3; i++) { const p = this.along(c.ang + Math.PI + i * 0.45, d), s = hyp(p.x - c.pl.x, p.z - c.pl.z) - Math.abs(i) * 0.5; if (s > bs) { bs = s; best = p; } } if (best && hyp(best.x - b.x, best.z - b.z) > 2) this.leap(best.x, best.z, T, h); },
    say(pair, cls = 'warn') { g.floatText(b.x, 4.6 + (b.radius || 1), b.z, tx2(pair), cls); },
    banner(pair, dur = 2) { g.banner(pair, 'warn', dur, 'safe'); },
    zone(o) { g.zones.add({ team: 1, ...o, dmg: o.dmg ? o.dmg * (BOSSKIT.mul || 1) : o.dmg }); },
    force(id) { K.force = id; },
    // helpers with a purpose. { ward: true }: while one of these stands, the boss takes BOSSKIT.ward of every hit
    spawn(list, o = {}) {
      if (o.ward) { const seen = new Set(g.enemies); K.wardWatch = { types: list.map((q) => q[0]), seen, until: (g.time || 0) + 8, n: list.reduce((s, q) => s + q[1], 0) }; }
      g.spawnGroup(list, { near: b, soft: true, ...(o.opts || {}) });
    },
    stagger(share) { addStagger(K, share * K.need); },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// The runner. Called from the boss's own update (moves.js bossMoves). Returns true while the kit has the boss's body
// (winding up, recovering, down, mid-leap, in a set piece), false while it may walk as it likes, and undefined when this
// boss is not on the kit at all.
export function bossRun(b, dt, key) {
  let K = b.bk; if (K === undefined) K = attachBoss(b, key);
  if (!K) return undefined;
  const g = K.g, pl = g.player;
  if (!pl || !pl.alive || g.state !== 'play' || !(b.hp > 0) || b.alive === false || b.state === 'intro' || b.state === 'drop' || b.packK > 0 || b.unfoldMul > 0) return false;
  for (const k of K.def.pin || []) if (b[k] !== undefined) b[k] = Math.max(b[k], 0.8); // its unmarked guns stay shut
  if (g.cine && g.cine.boss) return true; // its name card is up: nothing starts, nothing lands (kitTick holds the strikes too)
  if (K.mv) moveTick(K, dt);
  if (K.trans) { transTick(K, dt); if (!K.mv) still(b, dt); return true; }
  if (K.down > 0) { still(b, dt); return true; }
  K.coverT = b.los === false ? K.coverT + dt : 0;
  for (const id in K.cds) if (K.cds[id] > 0) K.cds[id] -= dt;
  if (K.state === 'idle') {
    K.gapT -= dt;
    if (K.gapT <= 0 && !K.mv) {
      const id = K.force || pick(K); K.force = null;
      if (!id) K.gapT = 0.4;
      else { try { start(K, id); } catch (e) { report('bosskit:' + K.key + '.' + id, e); cancel(K); K.gone[id] = true; K.gapT = 1.5; } } // an attack whose data throws is dropped for the fight, not the boss with it
    }
    if (K.state === 'idle') return !!K.mv;
  }
  const U = K.cur, A = U.def; K.t += dt;
  if (K.state === 'wind') {
    if (U.feint && K.t >= U.feint.at) { const into = U.feint.into; cancel(K, false); K.G.stats.feints++; g.floatText(b.x, 5 + (b.radius || 1), b.z, war() ? 'FEINT' : 'Fooled you!', 'warn'); g.audio.play('beep', { pitch: 1.9, vol: 0.4 }); start(K, into, { noFeint: true }); return true; }
    if (K.t < U.wind) { windPose(b); if (A.face !== false) { const o = U.strikes[0], a = o && o.a !== undefined ? o.a : Math.atan2(pl.x - b.x, pl.z - b.z); turn(b, a, 5 * dt); } }
    if (A.moves) for (const m of A.moves) { const at = Math.max(0.15, (m.at === 'land' ? U.wind : m.at) - (m.lead || 0)); if (K.t >= at && !U.moved.has(m)) { U.moved.add(m); const p = m.to(ctx(K), U, api(K, U)); if (p) K.mv = { x0: b.x, z0: b.z, x1: p.x, z1: p.z, t: 0, T: m.T || 0.3, h: m.h || 0 }; } }
    if (A.tick) A.tick(U._tCtx || (U._tCtx = { g, b, pl, K }), U._tApi || (U._tApi = api(K, U)), dt);
    if (K.t >= U.end && !K.mv) {
      if (A.end) A.end(ctx(K), api(K, U));
      const th = A.then, c = th && K.D.mix >= (th.mix ?? 1) && K.phase >= (th.phase ?? 0) && usable(K, th.id, true) && (!th.when || th.when(ctx(K)));
      if (c) { K.state = 'link'; K.t = 0; U.linkT = th.gap ?? 0.35; }
      else { K.state = 'recover'; K.t = 0; if (U.rec > 0.2) { if (b.mech) b.mech.slump(0.45); if (U.rec > 1.1) g.floatText(b.x, 4.4 + (b.radius || 1), b.z, war() ? 'EXPOSED' : 'Open!', war() ? 'grim' : 'cozy'); } }
    }
  } else if (K.state === 'link') {
    if (K.t >= U.linkT) { const id = A.then.id; K.cur = null; start(K, id, { link: true }); }
  } else if (K.state === 'recover') {
    if (K.t >= U.rec) { if (b.mech) b.mech.powerTo = 1; K.cur = null; K.state = 'idle'; K.gapT = gapOf(K); return false; }
  }
  if (A.hold !== false || K.state !== 'wind') { if (!K.mv) still(b, dt); return true; }
  return !!K.mv;
}

const still = (b, dt) => { if (b._move) b._move(dt, 0, 0); else { b.vx = 0; b.vz = 0; } };
const turn = (b, a, max) => { if (b.aim === undefined) return; b.aim += clamp(angDiff(b.aim, a), -max, max); if (b.heading !== undefined && b._move) b.heading = b.aim; };
function windPose(b) { if (b.mech) { b.mech.dip = Math.max(b.mech.dip, 0.36); b.mech.flash = Math.max(b.mech.flash || 0, 0.3); if (!(b.mech.emoT > 0.2)) b.mech.emote('roar', 0.6); } if (b.tellT !== undefined) b.tellT = Math.max(b.tellT, 0.1); }
function moveTick(K, dt) {
  const b = K.b, m = K.mv, g = K.g; m.t += dt; const u = clamp(m.t / m.T, 0, 1), e = u * u * (3 - 2 * u);
  b.x = m.x0 + (m.x1 - m.x0) * e; b.z = m.z0 + (m.z1 - m.z0) * e; if (b.y !== undefined) b.y = Math.sin(Math.PI * u) * m.h; b.vx = b.vz = 0;
  if (!m.h && Math.random() < dt * 30) g.fx.dust(b.x, b.z, 2, 0.5, 1.6);
  if (u >= 1) { K.mv = null; if (b.y !== undefined) b.y = 0; if (g.world.collide) g.world.collide(b, b.navR || b.radius); if (m.h) { g.fx.dust(b.x, b.z, 10, 0.6, 3.5); g.fx.shake(0.25); g.audio.play('land', { vol: 0.6 }); } if (b.mech && b.mech.walker) b.mech.walker.reset(b.mech.root); }
}
const gapOf = (K) => { const P = K.def.phases && K.def.phases[K.phase]; return (BOSSKIT.gap[Math.min(K.phase, BOSSKIT.gap.length - 1)] || 2) * K.D.gap * (K.def.gapK || 1) * ((P && P.gapK) || 1) * (K.enraged > 0 ? BOSSKIT.enrage.gap : 1) * rand(0.85, 1.15); };

// May this attack start now? (parts it needs, its cooldown, its difficulty, once a phase, and its own condition)
function usable(K, id, linked) {
  const A = K.def.attacks[id]; if (!A || K.gone[id]) return false;
  if (!linked && K.cds[id] > 0) return false;
  if (A.once && K.used[id] === K.phase) return false;
  const di = (K.g.diff && K.g.diff.index) ?? 1;
  if ((A.minDiff !== undefined && di < A.minDiff) || (A.maxDiff !== undefined && di > A.maxDiff)) return false; // Gentle drops an attack, Spicy adds one
  return true;
}
function pick(K) {
  const P = K.def.phases[K.phase] || K.def.phases[0], c = ctx(K); let tot = 0; const C = [];
  for (const id of P.attacks) {
    if (!usable(K, id)) continue; const A = K.def.attacks[id];
    if (A.when && !A.when(c)) continue;
    let w = typeof A.weight === 'function' ? A.weight(c) : A.weight ?? 1; if (id === K.last) w *= 0.25;
    if (w > 0) { C.push([id, w]); tot += w; }
  }
  if (!C.length) return null;
  let r = Math.random() * tot; for (const q of C) { r -= q[1]; if (r <= 0) return q[0]; }
  return C[0][0];
}

function start(K, id, o = {}) {
  const b = K.b, g = K.g, A = K.def.attacks[id], c = ctx(K), G = K.G;
  const heldOn = !!A.held && K.D.mix >= (A.held.mix ?? 1) && K.phase >= (A.held.phase ?? 0) && Math.random() < (A.held.chance ?? 0.3);
  // the wind-up: the attack's own, stretched by difficulty and a held variant, never under what its damage demands
  const share = A.share * eshare(K), wind = Math.max(A.wind * K.D.wind * (heldOn ? A.held.mul : 1), minWind(Math.min(share, BOSSKIT.cap)), 0.7);
  const U = (K.cur = /** @type {any} */ ({ K, id, def: A, wind, end: wind, rec: (A.recover ?? 1.2), strikes: [], moved: new Set(), hitPl: false, broke: 0, held: heldOn, feint: null, link: !!o.link }));
  K.state = 'wind'; K.t = 0; K.cds[id] = A.cd ?? 6; K.last = id; K.used[id] = K.phase;
  A.marks(c, api(K, U));
  if (A.feint && !o.noFeint && !o.link && K.D.mix >= (A.feint.mix ?? 2) && K.phase >= (A.feint.phase ?? 0) && usable(K, A.feint.into, true) && Math.random() < (A.feint.chance ?? 0.3)) U.feint = { at: wind * (A.feint.at ?? 0.5), into: A.feint.into };
  if (!U.feint) { const S = G.stats.atk[id] || (G.stats.atk[id] = { uses: 0, hit: 0, dmg: 0, name: A.name[1] }); S.uses++; }
  // the call: its name over its head and on the bar, and its own sound for as long as the wind-up lasts
  const nm = tx2(A.name) + (heldOn ? (war() ? ' // HELD' : ' ...wait for it') : '');
  g.floatText(b.x, 5.4 + (b.radius || 1), b.z, nm, 'warn');
  K.call = { name: nm, shape: (U.strikes[0] && U.strikes[0].shape) || 'c', tier: A.tier || 'major', T: U.end, t: 0 };
  const cue = A.cue || ['charge', 1];
  if (cue[0] === 'charge') g.audio.playAt('charge', b.x, b.z, { dur: wind, vol: 0.65, pitch: cue[1] * (heldOn ? 0.8 : 1) }); else g.audio.play(cue[0], { vol: 0.7, pitch: (cue[1] || 1) * (heldOn ? 0.8 : 1) });
  if (A.tier !== 'minor') g.audio.play('rumble', { vol: A.tier === 'ultimate' ? 0.7 : 0.35 });
  if (A.tier === 'ultimate') { g.banner(A.name, 'warn', Math.min(2.4, wind), 'safe'); g.audio.play('warn3', { vol: 0.6 }); }
  if (b.mech) { b.mech.emote('roar', 1.2); b.mech.dip = 0.4; }
}

// Drop the attack in hand: its marks go, nothing of it lands. (stagger, a broken channel, a phase change, a feint)
function cancel(K, toIdle = true) {
  const U = K.cur; if (U) for (const o of U.strikes) kill(o);
  for (const r of K.G.rings) if (r.K === K) r.dead = true;
  K.cur = null; K.call = null; K.mv = K.mv && K.mv.h ? K.mv : null;
  if (toIdle) { K.state = 'idle'; K.gapT = Math.max(K.gapT, 0.6); }
  if (K.b.mech) K.b.mech.powerTo = 1;
}
const PARRY_LEAD = 0.5; // seconds before a parryable strike lands that its hoop starts closing on a frame that can parry it
function kill(o) { o.dead = true; if (o.h) o.h.cancel(); if (o.safeH) for (const h of o.safeH) h.cancel(); }

// ---------------------------------------------------------------------------------------------------------------------
// Once a frame for the whole battle (moves.js sigTick): strikes count down and land, rings travel, timers run, the bar updates.
export function kitTick(g, dt) {
  const G = g.bk; if (!G) return;
  const play = g.state === 'play', card = !!(g.cine && g.cine.boss), pl = g.player;
  if (G.hitGapT > 0) G.hitGapT -= dt;
  if (G.wq.length && play) wreckTick(g, G);
  // the parry cue: a frame with a parry (framefx.js, arms whose sig is 'parry') or a blade sees a white hoop close on it in time with a
  // parryable strike that will land where it stands: a soft tick as it starts, a higher one just before it shuts; pull the trigger on the second
  if (play && !card && pl && pl.alive && ((pl.fx && pl.fx.arm === 'parry') || hasBlade(pl))) {
    const q = G.nextParry();
    if (q && q.t <= PARRY_LEAD) {
      let o = null; for (const s of G.strikes) if (s.parry && s.t === q.t) { o = s; break; }
      if (o && !o.pcue) { o.pcue = 1; g.fx.ring(pl.x, pl.z, 3.2, 1.0, q.t, 0xffffff, 2.2, 0.1, false); g.audio.play('beep', { vol: 0.4, pitch: 1.2 }); }
      else if (o && o.pcue === 1 && q.t <= 0.14) { o.pcue = 2; g.audio.play('beep', { vol: 0.6, pitch: 1.6 }); } // "now": inside the 0.3 s window the trigger pull opens
    }
  }
  for (const K of G.list) {
    const b = K.b;
    if (!b.alive || b.hp <= 0) { if (K.cur || K.trans) { cancel(K); K.trans = null; } continue; }
    if (!play || card) continue;
    K.fightT += dt; const own = K === (G.statsFor || G.boss); if (own) G.stats.fightT = K.fightT; // the fight-wide figures (g.bk.stats) are the mission boss's: a mini- or mid-boss on the kit fighting alongside must not mix in
    // seam (entries.js, ent-ways2): the fight begins, so whatever ordinary group is still on its way in never comes. After the clock
    // has started, so bossFight() is already true for anything launched later in this same tick (it is held by spawnGroup).
    if (!K.stoodDown && K.main && K.def.hold !== false) { K.stoodDown = true; if (g.entries && g.entries.standDown) { try { g.entries.standDown(); } catch (e) { /* entrances only */ } } }
    if (K.call) { K.call.t += dt; if (K.call.t > K.call.T + 0.3) K.call = null; }
    if (K.down > 0) { K.down -= dt; if (own) G.stats.downT += dt; if (K.down <= 0) { K.down = 0; K.lockT = BOSSKIT.stagger.lock; K.state = 'idle'; K.gapT = 1.0; if (b.mech) b.mech.powerTo = 1; } }
    else if (K.lockT > 0) K.lockT -= dt;
    else if (K.stag > 0 && (g.time || 0) - K.stagAt > BOSSKIT.stagger.rest) K.stag = Math.max(0, K.stag - K.need * BOSSKIT.stagger.drain * dt);
    for (const p of K.parts) if (p.flashT > 0) p.flashT -= dt;
    wardTick(K, dt);
    // enrage: a soft timer
    const E = K.E || (K.E = { ...BOSSKIT.enrage, ...(K.def.enrage || {}) });
    const lvl = K.fightT >= E.at ? 1 + Math.floor((K.fightT - E.at) / E.step) : 0;
    if (lvl > K.enraged) { K.enraged = lvl; if (lvl === 1) { G.stats.enrage++; g.banner([tx2(b.name) + ' has run out of patience!', tx2(b.name) + ' // ENRAGED'], 'warn', 2.2); g.audio.play('warn3', { vol: 0.7 }); } g.fx.ring(b.x, b.z, 1, 9, 0.5, COL(), 2.2, 0.4); }
    K.enrageIn = E.at - K.fightT;
  }
  // strikes
  const L = G.strikes;
  for (let i = L.length - 1; i >= 0; i--) {
    const o = L[i], K = o.use.K;
    if (o.dead || !K.b.alive) { kill(o); L.splice(i, 1); continue; }
    if (!play || card) { if (o.h) o.h.t = Math.max(0, o.h.t - dt); if (o.safeH) for (const h of o.safeH) h.t = Math.max(0, h.t - dt); continue; } // held: the mark does not fill either
    if (o.follow && o.t > (o.track ? o.track.lock : 0.25)) { o.x = K.b.x; o.z = K.b.z; if (o.holes && o.holesFollow !== false) for (let q = 0; q < o.holes.length; q++) { o.holes[q].x = o.x; o.holes[q].z = o.z; if (o.safeH) { o.safeH[q].x = o.x; o.safeH[q].z = o.z; } } }
    if (o.track && o.t > o.track.lock && pl) { o.a += clamp(angDiff(o.a, Math.atan2(pl.x - o.x, pl.z - o.z)), -o.track.turn * dt, o.track.turn * dt); }
    if (o.chase && pl) { if (o.t > o.chase.lock && o._px !== undefined) { const k = o.chase.k ?? 1; o.x += (pl.x - o._px) * k; o.z += (pl.z - o._pz) * k; } o._px = pl.x; o._pz = pl.z; } // the mark slides with the player until it locks: leaving early does not help, leaving at the lock does
    if (o.h) { o.h.x = o.x; o.h.z = o.z; if (o.a !== undefined) o.h.a = o.a; if (o.h.los) { o.h.los.x = K.b.x; o.h.los.z = K.b.z; } }
    o.t -= dt;
    if (o.t <= 0) { L.splice(i, 1); land(g, G, o); }
  }
  // travelling rings: dash through, or be behind something
  for (let i = G.rings.length - 1; i >= 0; i--) {
    const r = G.rings[i]; if (r.dead || !play) { if (r.dead) G.rings.splice(i, 1); continue; }
    r.r += r.speed * dt;
    for (const t of g.allyTargets) {
      if (!t.alive || t.untargetable || r.hit.has(t)) continue;
      if (Math.abs(hyp(t.x - r.x, t.z - r.z) - r.r) > r.wid / 2 + (t.radius || 1) * 0.4) continue;
      r.hit.add(t);
      if (t.dashT > 0 || t.invulnT > 0) { if (t.isPlayer) { g.floatText(t.x, 3.4, t.z, war() ? 'THROUGH' : 'Whoosh!', war() ? 'grim' : 'cozy'); } continue; } // mid-dash carries you through it
      if (r.o.los && !sees(g, r, t)) continue;
      hurt(g, G, r.o, t, (t.x - r.x), (t.z - r.z));
    }
    if (r.r >= r.r1) G.rings.splice(i, 1);
  }
  G.hudT -= dt; if (G.hudT <= 0) { G.hudT = 0.1; bossHud.update(g, G); }
}
const sees = (g, from, t) => t.riding || !g.world.los || g.world.los(from.x, from.z, t.x, t.z);

function land(g, G, o) {
  const fx = g.fx, K = o.use.K, b = K.b, c = COL();
  if (o.safeH) for (const h of o.safeH) h.cancel();
  const sy = b.gy !== undefined ? b.gy : g.levelAt ? g.levelAt(b.x, b.z) : 0;
  if (o.shape === 'ring') G.rings.push({ x: o.x, z: o.z, r: o.r0, r1: o.r1, speed: o.speed, wid: o.wid, hit: new Set(), o, K }), fx.ring(o.x, o.z, o.r0, o.r1, (o.r1 - o.r0) / o.speed, c, 2.6, 0.3, false), fx.ring(o.x, o.z, o.r0 * 0.3, o.r0, 0.3, 0xffffff, 2);
  for (const t of g.allyTargets) {
    if (!t.alive || t.untargetable || !within(o, t)) continue;
    if (!o.lob && !t.riding && Math.abs((t.gy || 0) - sy) > 2.2) continue; // up on a deck (or under one): out of reach
    if (o.los && !sees(g, b, t)) { if (t.isPlayer) g.floatText(t.x, 3.4, t.z, war() ? 'IN COVER' : 'Tucked away!', war() ? 'grim' : 'cozy'); continue; }
    let dx, dz; if (o.shape === 'l') { dx = Math.sin(o.a); dz = Math.cos(o.a); } else { dx = t.x - o.x; dz = t.z - o.z; }
    hurt(g, G, o, t, dx, dz);
  }
  // what it does to the place
  if (o.shape === 'c') { if (o.boom) fx.explosion(o.x, 0.7 + sy, o.z, o.r * 0.8); fx.ring(o.x, o.z, o.r * 0.3, o.r, 0.3, c, 2); fx.dust(o.x, o.z, 8, 0.6, Math.min(o.r, 8)); if (o.r < 9) fx.splat(o.x, o.z, o.r * 0.4); if (o.wreck) wreckDisc(G, o); }
  else if (o.shape === 'l') { const sx = Math.sin(o.a), sz = Math.cos(o.a); for (let u = o.wid * 0.4; u < o.len; u += o.wid * 0.7) { const x = o.x + sx * u, z = o.z + sz * u; fx.dust(x, z, 3, 0.6, o.wid * 0.5); if (o.wreck) G.wq.push(x, z, o.wid * 0.5, o.wreck); } fx.beam(o.x, 0.8, o.z, o.x + sx * o.len, 0.8, o.z + sz * o.len, c, o.wid * 0.25, 0.25, 2.2); }
  else if (o.shape === 'k') { for (let i = 0; i < 10; i++) { const a = o.a + rand(-o.half, o.half), d = rand(o.r * 0.2, o.r), x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; fx.dust(x, z, 2, 0.5, 1.5); if (o.wreck && i % 2 === 0) G.wq.push(x, z, 2.4, o.wreck); } }
  else { fx.dust(o.x, o.z, 14, 0.7, o.r0 + 2); }
  if (o.zone) g.zones.add({ x: o.x, z: o.z, r: o.zr || (o.r || 4) * 0.75, team: 1, ...o.zone, dmg: o.zone.dmg ? o.zone.dmg * (BOSSKIT.mul || 1) : o.zone.dmg });
  if (o.shake) fx.shake(o.shake);
  if (o.sound) g.audio.play(o.sound, { vol: 0.65 });
  if (o.onLand) { try { o.onLand(ctx(K), o, api(K, o.use)); } catch (e) { /* dressing */ } }
  if (o.use.def.land && !o.use.landed) { o.use.landed = true; try { o.use.def.land(ctx(K), api(K, o.use)); } catch (e) { /* dressing */ } }
}

// What a strike breaks is queued and done two areas a frame (docs/PERFORMANCE.md, rule 5: many at once means a queue); the
// flash, dust and sound are immediate. A big disc is broken up as rings of small areas working outward, skipping its safe middle.
function wreckDisc(G, o) {
  if (o.r <= 7) { G.wq.push(o.x, o.z, o.r, o.wreck); return; }
  const R = Math.min(o.r, 22);
  for (let rr = 0; rr < R; rr += 7) { const n = rr ? Math.max(4, Math.round((6.283 * rr) / 9)) : 1; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rr, x = o.x + Math.sin(a) * rr, z = o.z + Math.cos(a) * rr; if (o.holes && o.holes.some((h) => hyp(x - h.x, z - h.z) < h.r + 3)) continue; G.wq.push(x, z, 4.6, o.wreck); } }
}
function wreckTick(g, G) { const q = G.wq; for (let n = 0; n < 2 && q.length; n++) { const d = q.pop(), r = q.pop(), z = q.pop(), x = q.pop(); if (g.wreckArea) { g._bkWreck = true; try { g.wreckArea(x, z, r, d); } finally { g._bkWreck = false; } } } } // (boss-fights) _bkWreck: a barrel its strike sets off does not hit the player (battle.js damageObstacle): unmarked damage

// The one place a boss attack hurts anyone. Every rule about damage and grace is here.
function hurt(g, G, o, t, dx, dz) {
  const U = o.use, K = U.K, b = K.b, id = U.id, R = BOSSKIT, l = hyp(dx, dz) || 1; dx /= l; dz /= l;
  const share = Math.min(o.share * eshare(K), R.cap);
  if (!t.isPlayer) { g.damage(t, share * R.ally, { x: t.x, z: t.z, y: 1.5, dx, dz, kind: 'ram', atk: id }); return; }
  if (U.hitPl && !o.multi) return;                    // one use, one hit
  if (G.hitGapT > 0) { G.stats.grace++; return; }     // never two boss hits on top of each other
  const info = { x: t.x, z: t.z, y: 1.5, dx, dz, kind: 'ram', atk: id, src: b, share, parry: !!o.parry };
  const before = t.hp, dealt = g.damage(t, share * t.maxHp, info), lost = Math.max(0, before - t.hp);
  if (info.parried) { onParry(K, o, info); return; }
  if (!(dealt > 0) && !(lost > 0)) return;            // shrugged off (a barrier, an invulnerable moment)
  U.hitPl = true; G.hitGapT = R.hitGap;
  const S = G.stats; const A = S.atk[id] || (S.atk[id] = { uses: 1, hit: 0, dmg: 0, name: U.def.name[1] });
  if (!U.counted) { U.counted = true; A.hit++; } A.dmg += lost;
  { const now = g.time || 0; if (now - S.lastHitAt < S.minGap) S.minGap = now - S.lastHitAt; S.lastHitAt = now; }
  if (o.push && t.alive) { t.vx += dx * o.push; t.vz += dz * o.push; }
  if (share >= R.graceShare && t.alive) t.invulnT = Math.max(t.invulnT || 0, R.grace); // a big hit buys a moment
  // why you were hit: the attack's name and its shape, on the bar and on the ground where it caught you
  bossHud.hit(g, { name: tx2(U.def.name), shape: o.shape, tip: tx2(U.def.tip), pct: Math.round((100 * lost) / t.maxHp) });
  const T = tele(g); let h = null;
  if (o.shape === 'c') h = T.circle(o.x, o.z, o.r, 0.5, o.kind || 'blast'); else if (o.shape === 'l') h = T.lane(o.x, o.z, o.a, o.len, o.wid, 0.5, o.kind || 'rush'); else if (o.shape === 'k') h = T.cone(o.x, o.z, o.a, o.r, o.half, 0.5, o.kind || 'sweep');
  if (h) { h.full = true; h.safe = true; h.t = 0.36; if (o.holes) h.holes = o.holes; } // an after-image, not a threat: it has landed
}
function onParry(K, o, info) {
  const g = K.g, b = K.b; K.G.stats.parry++;
  addStagger(K, BOSSKIT.stagger.parry * K.need);
  if (info.reflect > 0 && b.alive) g.damage(b, info.reflect, { x: b.x, z: b.z, y: 1.6, dx: -info.dx, dz: -info.dz, kind: 'ram', reflected: true });
  g.floatText(b.x, 5 + (b.radius || 1), b.z, war() ? 'PARRIED' : 'Sent back!', war() ? 'grim' : 'cozy'); g.audio.play('crit', { vol: 0.7 }); g.fx.ring(b.x, b.z, 0.5, 4, 0.3, 0xffffff, 2.2);
  o.use.hitPl = true;
}

// ---------------------------------------------------------------------------------------------------------------------
// Hurting the boss. Runs before its own takeDamage. Returns what gets through.
// where on it did the hit land? radians round the boss: 0 dead ahead, PI behind, + its left. null when the hit has no direction
function bearing(b, info) {
  let a = null;
  if (info.x !== undefined && info.z !== undefined && hyp(info.x - b.x, info.z - b.z) > (b.radius || 1) * 0.25) a = Math.atan2(info.x - b.x, info.z - b.z);
  else if (info.dx !== undefined) a = Math.atan2(-info.dx, -info.dz);
  if (a === null) return null;
  return angDiff(faceOf(b.bk) ?? 0, a);
}
const floorOf = (K) => { const P = K.def.phases[K.phase + 1]; return P ? P.at * K.b.maxHp : 0; };
function intake(K, d, info) {
  const b = K.b, g = K.g, A = BOSSKIT.armour, S = BOSSKIT.stagger;
  if (!(d > 0) || !b.alive || b.untargetable) return d;
  if (K.trans || (g.cine && g.cine.boss)) return 0; // mid set piece or name card: nothing gets through
  const st = K.down > 0 ? 'down' : K.state === 'link' ? 'wind' : K.state;
  let m = A[st] ?? A.idle, weak = false;
  if (K.enraged > 0 && K.E) m *= 1 + (K.E.soft || 0) * K.enraged; // enrage cuts both ways: its plating gives as its patience goes, so even a fight that never uses an opening ends
  const brg = bearing(b, info);
  if (brg !== null) {
    for (const p of K.parts) {
      if (!inArc(brg, p.arc)) continue;
      if (p.alive) { m *= p.armour ?? 1; p.hp -= d * m; p.flashT = 0.25; if (p.hp <= 0) breakPart(K, p); }
      else if (p.weak) { m *= p.weak; weak = p.weak > 1; }
      break;
    }
    for (const w of K.def.weak || []) if (inArc(brg, w.arc) && (!w.when || w.when(K))) { m *= w.mul; weak = true; }
  }
  if (K.wards.length) { m *= BOSSKIT.ward; if ((g.time || 0) - (K.wardSay || -9) > 2.5) { K.wardSay = g.time || 0; g.floatText(b.x, 4.4 + (b.radius || 1), b.z, war() ? 'WARDED' : 'Looked after!', 'warn'); } }
  let out = d * m;
  if (weak) b._softT = g.time; else if (m < 0.7) b._plateT = g.time; // the damage number's look (battle.js): soft spot / plate
  // a channel is broken by enough damage while it winds up
  const U = K.cur;
  if (U && U.def.channel && K.state === 'wind' && st !== 'down') { U.broke += out; if (U.broke >= U.def.channel.break * b.maxHp) { K.G.stats.breaks++; g.floatText(b.x, 5.2 + (b.radius || 1), b.z, war() ? 'CHANNEL BROKEN' : 'Lost its place!', war() ? 'grim' : 'cozy'); if (K.lockT > 0) cancel(K); else downBoss(K, U.def.channel.down); } } // just up from a down (lockT): a broken channel still stops the attack, but does not down it again
  if (st !== 'down' && K.lockT <= 0 && K.down <= 0) addStagger(K, out * (S[st] ?? S.idle) * (weak ? S.weak : 1));
  // a phase cannot be skipped: hull stops at the next phase's line and the set piece begins
  const fl = floorOf(K);
  if (fl > 0) {
    const mult = (b.shredT > 0 ? 1.3 : 1) * (b.openUntil > (g.time || 0) ? 1.6 : 1) * (b.unfoldMul || 1) * (b.exposeT > 0 ? 1.25 : 1), room = Math.max(0, b.hp - fl);
    if (out * mult >= room) { out = room / mult; K.cross = true; }
  }
  return out;
}
function after(K) {
  const b = K.b;
  if (!b.alive || b.hp <= 0) return;
  const fl = floorOf(K);
  if (fl > 0 && b.hp < fl) b.hp = fl;
  if (K.cross || (fl > 0 && b.hp <= fl + 0.5)) { K.cross = false; if (!K.trans) beginTrans(K, K.phase + 1); }
}
function addStagger(K, v) {
  if (!(v > 0) || K.down > 0 || K.lockT > 0 || K.trans) return;
  K.stag += v; K.stagAt = K.g.time || 0;
  if (K.stag >= K.need) downBoss(K);
}
// The meter is full (or its channel was broken): it drops what it was doing and is down, and everything lands harder.
function downBoss(K, T) {
  const b = K.b, g = K.g, S = BOSSKIT.stagger;
  if (K.down > 0 || K.trans) return;
  cancel(K, false); K.state = 'idle';
  K.down = K.down0 = T || S.down; K.stag = 0; K.need *= S.grow; if (K === (K.G.statsFor || K.G.boss)) K.G.stats.staggers++;
  if (b.def && b._move) control(b, 'open', K.down); // a frame: it cannot act (control.js gives it its immunity afterwards)
  if (b.mech) b.mech.slump(0.3);
  g.hitstop(0.08); g.fx.shake(0.4); g.fx.ring(b.x, b.z, 0.6, 7, 0.4, 0xffe08a, 2.4, 0.5); g.fx.sparks(b.x, 2.6, b.z, 14, 0xffe08a, 10);
  g.audio.play('crit', { vol: 0.8 }); g.audio.play('glitch', { vol: 0.5 });
  g.floatText(b.x, 5.6 + (b.radius || 1), b.z, war() ? 'STAGGERED // OPEN' : 'All in a dither!', war() ? 'grim' : 'cozy');
  bossHud.flash(g, 'down');
}
function breakPart(K, p) {
  const b = K.b, g = K.g, a = (b.aim ?? 0) + p.arc[0], x = b.x + Math.sin(a) * (b.radius || 1), z = b.z + Math.cos(a) * (b.radius || 1);
  p.alive = false; p.hp = 0; K.G.stats.parts++;
  for (const id of p.removes || []) { K.gone[id] = true; if (K.cur && K.cur.id === id) cancel(K); }
  g.fx.explosion(x, 2, z, 2.2); g.fx.debris(x, 2, z, 12, [0x4a5160, 0x9aa3b2], 10); g.fx.sparks(x, 2.2, z, 12, 0xffd27a, 9); g.fx.shake(0.35); g.hitstop(0.06);
  g.audio.play('break', { vol: 0.9 }); g.audio.play('crit', { vol: 0.6 });
  if (p.say) g.banner(p.say, 'good', 2.2);
  addStagger(K, BOSSKIT.stagger.part * K.need);
  if (p.onBreak) { try { p.onBreak(ctx(K), api(K)); } catch (e) { /* dressing */ } }
  bossHud.flash(g, 'part');
}
// helpers that ward the boss: found as they arrive, linked to it by a line, and worth a slice of stagger when they fall
function wardTick(K, dt) {
  const g = K.g, b = K.b, W = K.wardWatch;
  if (W) { if ((g.time || 0) > W.until || W.n <= 0) K.wardWatch = null; else for (const e of g.enemies) if (e.alive && !W.seen.has(e) && W.types.includes(e.rtype || e.type) && W.n > 0) { W.seen.add(e); W.n--; K.wards.push(e); e.bkWard = K; g.floatText(e.x, 4, e.z, war() ? 'WARD CARRIER' : 'Minding the chef!', 'warn'); } }
  if (!K.wards.length) return;
  for (let i = K.wards.length - 1; i >= 0; i--) if (!K.wards[i].alive) { K.wards.splice(i, 1); g.floatText(b.x, 5 + (b.radius || 1), b.z, war() ? 'WARD DOWN' : 'On its own now!', war() ? 'grim' : 'cozy'); addStagger(K, BOSSKIT.stagger.ward * K.need); }
  K.wardT = (K.wardT || 0) - dt;
  if (K.wardT <= 0) { K.wardT = 0.45; for (const e of K.wards) g.fx.beam(e.x, 2.2, e.z, b.x, 2.6, b.z, war() ? 0x6fd0ff : 0xc9a8ff, 0.1, 0.45, 2); }
}

// ---------------------------------------------------------------------------------------------------------------------
// Phases. A change is a set piece: the attack in hand is dropped, every mark goes, the player is shielded for its length,
// the boss cannot be hurt, and the next phase's own entrance runs.
function beginTrans(K, to) {
  const b = K.b, g = K.g, fx = g.fx, pl = g.player, P = K.def.phases[to]; if (!P) return;
  cancel(K, false); K.state = 'idle';
  for (const o of K.G.strikes) if (o.use.K === K) kill(o);
  K.phase = to; b.phase = to; if (K === (K.G.statsFor || K.G.boss)) K.G.stats.phases++; K.down = 0; if (b.stunT > 0) b.stunT = 0;
  const T = P.T ?? 2.4;
  K.lockT = Math.max(K.lockT, T + 1.5); // it comes out of the set piece on its feet: the meter cannot be filled again until it has had a chance to act
  K.trans = { t: 0, T, P, steps: (P.beat || []).map((s) => ({ at: s[0], fn: s[1] })) };
  if (pl && pl.alive) { pl.invulnT = Math.max(pl.invulnT || 0, T + 0.5); const dx = pl.x - b.x, dz = pl.z - b.z, d = hyp(dx, dz) || 1; if (d < 12 && !(pl.legK && pl.legK('anchor'))) { pl.vx += (dx / d) * 14; pl.vz += (dz / d) * 14; } }
  if (g.proj && g.proj.clearTeam) g.proj.clearTeam(1);
  g.banner(P.name, 'warn', Math.min(2.2, T), 'safe');
  g.hitstop(0.12); fx.shake(0.6); fx.flicker(0.9, b.x, b.z);
  if (g.px && g.px.fx) { g.px.fx.flash = Math.max(g.px.fx.flash || 0, 0.4); g.px.fx.glitch = 1; }
  g.audio.play('glitch', { vol: 0.7 }); g.audio.play('warn3', { vol: 0.7 });
  fx.ring(b.x, b.z, 1, 16, 0.5, war() ? 0xff5a1a : 0xffc0dc, 2.4, 0.5); fx.ring(b.x, b.z, 0.5, 11, 0.7, 0xffffff, 1.8, 1.2);
  if (P.spd) b.spdK = P.spd;
  if (P.turn) b.turnK = P.turn;
  if (P.enter) { try { P.enter(ctx(K), api(K)); } catch (e) { /* a phase's dressing must not stop the fight */ } }
  bossHud.flash(g, 'phase');
}
function transTick(K, dt) {
  const X = K.trans; X.t += dt;
  for (const s of X.steps) if (!s.done && X.t >= s.at) { s.done = true; try { s.fn(ctx(K), api(K)); } catch (e) { /* dressing */ } }
  if (X.t >= X.T && !K.mv) { K.trans = null; K.gapT = X.P.openGap ?? 0.7; if (X.P.open && usable(K, X.P.open, true)) K.force = X.P.open; }
}

// ---------------------------------------------------------------------------------------------------------------------
// Retry at the boss.
// What hit the player most in this fight, as a line for the result screen: null when no boss on the kit was being fought.
export function bossTip(g) {
  const G = g.bk; if (!G || !G.boss || !G.boss.main || !G.boss.b.alive || !(G.boss.fightT > 0)) return null;
  const K = G.boss, pl = g.player;
  let top = null; for (const id in K.def.attacks) { const A = G.stats.atk[id]; if (A && A.dmg > 0 && (!top || A.dmg > top.dmg)) top = { id, ...A }; }
  if (!top) return { boss: tx2(K.b.name), line: null };
  const A = K.def.attacks[top.id], pct = Math.round((100 * top.dmg) / (pl.maxHp || 1));
  return { boss: tx2(K.b.name), atk: tx2(A.name), hits: top.hit, pct, line: war() ? `${tx2(A.name)} took ${pct}% of your hull over ${top.hit} hit${top.hit === 1 ? '' : 's'}. ${tx2(A.tip)}` : `"${tx2(A.name)}" caught you ${top.hit} time${top.hit === 1 ? '' : 's'}. ${tx2(A.tip)}` };
}
// Called at the end of mission set-up when the player chose "retry at the boss" (main.js retry({ boss: true })): the mission
// begins at its boss. Hunts skip their rounds and set the player down within sight of the landing ground; the garrisons on
// the way are stood down. The Giraffe's and the Chorus's missions are their boss already.
export function startAtBoss(g) {
  const cfg = g.mission.obj, O = g.obj, pl = g.player, W = g.world;
  g.atBoss = true;
  if (cfg.type === 'hunt' && cfg.boss) {
    O.wave = cfg.waves.length - 1; O.waveT = 0.4; O.lastWaveAt = -99;
    const p = (O.bossAt = O.bossAt || (g.director ? g.director.bossSpot() : W.spawnPoint(pl.x, pl.z, 20, 28)));
    const q = W.freePoint ? W.freePoint(p.x, p.z, 17, 22) : null;
    if (q) { pl.x = q.x; pl.z = q.z; if (g.cam) { g.cam.x = q.x; g.cam.z = q.z; } }
    for (const e of g.enemies) if (e.alive && !e.isBoss && hyp(e.x - p.x, e.z - p.z) < 48) { e.alive = false; const r = e.mech ? e.mech.root : e.root; if (r) r.visible = false; } // behind the loading screen: no remains, no noise
  }
  if (g.vehMissions && g.mission.id === 'm9') {
    g.vehMissions.t = 103.5; g.time = 103.5;
    if (cfg.type === 'rush' && cfg.rushes) { O.k = cfg.rushes.length; O.ph = 'mop'; O.t = 0; O.timer = null; }
    if (g.director) { g.director.intro = null; g.director.introQ = []; }
    if (g.swarm && g.swarm.plan) for (const h of g.swarm.plan) g.swarm.fired.add(h);
  }
}

// ?bosskit=off: every boss runs the old fixed-order timer (for before-and-after measurement on one build)
if (typeof window !== 'undefined' && window.location && /[?&]bosskit=off/.test(window.location.search)) BOSSKIT.off = true;
