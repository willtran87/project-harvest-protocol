// @ts-check
// Mini-bosses: one named, larger hostile per mission, standing guard over the side objective.
// Each is an existing frame at a bigger scale with one bold silhouette piece and two or three marked moves from the
// ordinary move set (moves.js). It waits at its post, wakes when you come near, and walks back if you leave.
// Some bring company (data/minicalls.js): an escort that lands with it, and recruits it keeps calling until it falls.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { rand } from '../core/util.js';
import { ENEMY_DEFS, Enemy } from './enemies.js';
import { forceMove, MOVE } from './moves.js';
import { CALLS, MINI_CALLS } from '../data/minicalls.js';
import { SWARM } from '../data/hordes.js';
import { control } from './control.js';
import { attachBoss } from './bosskit.js';
import { MINI_BOSSES, MID_BOSS } from '../data/minibosses.js';

// The signature fight (data/minibosses.js) goes on when it first wakes: one marked signature attack, a stagger meter, parts
// where it has them. Its frame's own guns and marked move carry on between (moves.js sigMove runs the kit first).
function kitOn(e) { if (e.bk !== undefined) return; const def = MINI_BOSSES[e.mini.id]; if (def) { try { attachBoss(e, null, def); } catch (err) { report('miniboss:kit', err); e.bk = null; } } }
// The mid-boss tier (seam for cmb-squads): call for an elite that anchors a squad. Two phases and a stagger meter.
export function attachMid(e) { if (!e || e.bk !== undefined || e.isBoss || e.mini || !(e.def && e.def.elite)) return null; try { return attachBoss(e, null, MID_BOSS); } catch (err) { report('miniboss:mid', err); e.bk = null; return null; } }

// knobs for the balance pass. hp is a multiple of the base frame's hull; threat feeds tests/balance-sim.mjs.
export const MINI = { hp: 36, minHp: 7800, maxHp: 16000, scale: 1.42, radius: 1.32, wake: 21, bossWake: 0.35 /* while a boss is up it only joins if you walk right up to it */, leash: 46, leashT: 5, moveEvery: [5, 7], reward: 110, rewardTier: 26, threat: 3.2 };

// base: the frame it is built from.  moves: keys into moves.js, used in turn on top of the frame's own.  piece: its silhouette.
// tint: [market, war] colour of its piece's trim and glow, its own (boss-fights): no two read alike across a campaign.
/** @type {Record<string, { base: string, name: HP.Pair, piece: string, moves: string[], tint: [number, number], escort?: any, every?: number, group?: any[], cap?: number }>} */
export const MINIBOSSES = {
  m1: { base: 'grunt', name: ['The Greeter', 'DOORMAN // Raider Ward'], piece: 'tall', moves: ['grunt', 'flak'], tint: [0xffd84a, 0xf2bc30] },
  m2: { base: 'flak', name: ['Mister Poppins', 'BREACH // Gatecrasher'], piece: 'horns', moves: ['flak', 'grunt'], tint: [0xff7ab8, 0xff3a7a] },
  m3: { base: 'sniper', name: ['The Sommelier', 'OVERWATCH // Long Lance'], piece: 'sail', moves: ['sniper', 'grunt'], tint: [0xb03a5a, 0x9a6aff] },
  m4: { base: 'charger', name: ['Trolley Boss', 'RAM // Road Captain'], piece: 'plow', moves: ['charger', 'flak'], tint: [0x3ad0c0, 0x30e0ff] },
  m5: { base: 'shield', name: ['The Cloche', 'BULWARK // Gatekeeper'], piece: 'dome', moves: ['shield', 'heavy'], tint: [0xe8eef8, 0x9ad0ff] },
  m6: { base: 'bomber', name: ['Egg Baron', 'GRENADIER // Rainmaker'], piece: 'rack', moves: ['bomber', 'flak'], tint: [0xffc020, 0xffa020] },
  m7: { base: 'flamer', name: ['Auntie Chili', 'PURIFIER // Cinder Saint'], piece: 'stacks', moves: ['flamer', 'flak', 'grunt'], tint: [0xff4a2a, 0xff5a1a] },
  m8: { base: 'heavy', name: ['Casserole King', 'SIEGE // Wallbreaker'], piece: 'crown', moves: ['heavy', 'grunt'], tint: [0xd08a40, 0xffb040] },
  m9: { base: 'mortar', name: ['Grand Ladle', 'MORTAR // Thunder Choir'], piece: 'pipes', moves: ['artillery', 'bomber', 'grunt'], tint: [0x8ad060, 0x9aff50] },
  m10: { base: 'carrier', name: ['Matron Hen', 'CARRIER // Choir Usher'], piece: 'halo', moves: ['carrier', 'grunt', 'flak'], tint: [0xffe0a0, 0x2ee6ff] },
};
// each one's hull after the rule above, so its fight runs 60-90 s against the reading test player (tests/bot/mini.mjs);
// m1 is lighter: the first mission's guard keeps calling recruits for as long as it stands, so a longer fight is more recruits
export const MINI_HK = { m1: 0.6, m3: 0.65, m4: 1.35, m6: 1.35, m7: 0.65, m8: 0.55, m9: 0.8, m10: 0.75 };
// its company (data/minicalls.js): escort = who lands with it, every / group / cap = who it keeps sending for while it stands
for (const [id, d] of Object.entries(MINIBOSSES)) {
  Object.assign(d, MINI_CALLS[id] || null);
  const b = ENEMY_DEFS[d.base]; if (!b) continue;
  ENEMY_DEFS['mb_' + id] = { ...b, name: d.name, hp: Math.round(Math.min(MINI.maxHp, Math.max(MINI.minHp, b.hp * MINI.hp)) * (MINI_HK[id] || 1)), scrap: 0, cost: b.cost * 4, scale: (b.scale || 1) * MINI.scale, radius: b.radius * MINI.radius, elite: true, mini: id, base: d.base };
}

// one large piece that changes the outline; merged into the body mesh by the frame's own bake
function dress(m, piece, war, tint) {
  m.root.updateMatrixWorld(true);
  const tg = m.torso, cb = new THREE.Box3().setFromObject(m.core.group).applyMatrix4(tg.matrixWorld.clone().invert());
  const cw = (cb.max.x - cb.min.x) / 2, top = cb.max.y, bz = cb.min.z, fz = cb.max.z, cz = (bz + fz) / 2, cy = (cb.min.y + cb.max.y) / 2;
  const b = new Builder(m.pal), G = (tint && tint[war ? 1 : 0]) || (war ? 0xf2bc30 : 0xffd84a), K = war ? 'K' : 0x8a5a3a, A = war ? 'M' : 0xfff6e8;
  const glow = (c, k, w, h, d, x, y, z) => (war ? b.gbox(c, k, w, h, d, x, y, z) : b.box(c, w, h, d, x, y, z));
  switch (piece) {
    case 'tall': b.cyl(K, cw * 0.5, cw * 0.56, 1.5, 10, 0, top + 0.75, cz); b.cyl(K, cw * 0.86, cw * 0.86, 0.1, 12, 0, top + 0.05, cz); glow(G, 2, cw * 1.04, 0.2, cw * 1.04, 0, top + 0.3, cz); break; // a top hat / a mast housing
    case 'horns': for (const s of [1, -1]) { b.cone(A, 0.26, 1.7, 6, s * (cw + 0.3), top + 0.4, cz, 0, 0, s * -0.75); b.cone(G, 0.12, 0.5, 5, s * (cw + 1.0), top + 1.02, cz, 0, 0, s * -0.75); } break;
    case 'sail': b.box(K, 0.1, 2.6, 0.1, 0, top + 1.3, bz); b.cbox(A, 0.06, 1.9, 1.6, 0, top + 1.5, bz - 0.85, 0.02); glow(G, 2, 0.08, 0.3, 1.6, 0, top + 0.72, bz - 0.85); break; // a tall back sail
    case 'plow': b.cbox(K, cw * 2.9, 0.9, 0.2, 0, cb.min.y + 0.35, fz + 0.75, 0.05, -0.35); for (let i = -2; i <= 2; i++) b.cone(A, 0.14, 0.6, 4, i * cw * 0.6, cb.min.y + 0.1, fz + 1.05, Math.PI / 2); glow(G, 2, cw * 2.9, 0.1, 0.22, 0, cb.min.y + 0.84, fz + 0.62); break;
    case 'dome': b.ball(A, cw * 1.25, 1, 0, top - 0.1, cz, 1, 0.8, 1); b.ball(G, 0.24, 1, 0, top + cw * 0.95, cz); b.torus(K, cw * 1.25, 0.08, 0, top - 0.08, cz, Math.PI / 2, 0, 0, 14); break; // a great cloche
    case 'rack': for (let i = -1; i <= 1; i++) { b.cyl(K, 0.2, 0.2, 1.7, 8, i * cw * 0.7, top + 0.75, bz - 0.1, -0.3); b.ball(i ? A : G, 0.26, 1, i * cw * 0.7, top + 1.62, bz - 0.38); } b.box(K, cw * 2.0, 0.14, 0.2, 0, top + 0.5, bz - 0.02); break; // three launch tubes
    case 'stacks': for (const s of [1, -1]) { b.cyl(K, 0.24, 0.32, 2.2, 8, s * cw * 0.7, top + 1.0, bz + 0.1); b.torus(A, 0.3, 0.05, s * cw * 0.7, top + 2.05, bz + 0.1, Math.PI / 2, 0, 0, 8); if (war) b.gcyl(0xff7a2a, 2.4, 0.2, 0.2, 0.06, 8, s * cw * 0.7, top + 2.13, bz + 0.1); else b.ball(0xe2573d, 0.26, 1, s * cw * 0.7, top + 2.25, bz + 0.1); } break;
    case 'crown': for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.cone(G, 0.2, 0.9, 4, Math.sin(a) * cw * 0.8, top + 0.55, cz + Math.cos(a) * cw * 0.8); } b.torus(G, cw * 0.8, 0.1, 0, top + 0.14, cz, Math.PI / 2, 0, 0, 12); break;
    case 'pipes': for (let i = -2; i <= 2; i++) b.cyl(i % 2 ? A : K, 0.15, 0.15, 2.3 - Math.abs(i) * 0.45, 6, i * cw * 0.42, top + (2.3 - Math.abs(i) * 0.45) / 2, bz); glow(G, 2, cw * 2.2, 0.16, 0.36, 0, top + 0.12, bz); break; // organ pipes
    case 'halo': b.torus(G, cw * 1.5, 0.09, 0, top + 1.15, cz, Math.PI / 2, 0, 0, 16); for (const s of [1, -1]) b.box(K, 0.07, 1.2, 0.07, s * cw * 0.9, top + 0.56, cz, 0, 0, s * 0.5); break;
  }
  void cy;
  if (b.solid.length || b.glow.length) tg.add(b.build(m.mat));
}

// build one at (x, z): asleep at its post, not yet on the battle's roster
// A mini-boss's own piece goes on its frame once. The held-frame pool (framepool.js) builds the frame behind the loading screen
// and dresses it then, before its loose pieces are merged; makeMini below finds it already dressed and adds nothing.
export function dressMiniFrame(m, key) {
  const D = typeof key === 'string' && key.startsWith('mb_') ? MINIBOSSES[key.slice(3)] : null; if (!D || !m || m._mbDressed) return;
  m._mbDressed = true; dress(m, D.piece, Theme.idx === 1, D.tint);
}
export function makeMini(game, id, x, z) {
  const D = MINIBOSSES[id]; if (!D || !ENEMY_DEFS['mb_' + id]) return null;
  const e = new Enemy(game, 'mb_' + id, x, z, { noDrop: true, plain: true, noSquad: true });
  try { dressMiniFrame(e.mech, 'mb_' + id); } catch (err) { report('miniboss:dress', err); /* decoration only */ }
  e.mini = { id, D, post: { x, z }, state: 'post', awayT: 0, mi: 1, cd: rand(2.5, 4), seen: false }; // the first extra move is one the base frame does not have
  e.untargetable = true; e.mcd = 3;
  if (D.escort) ahead(game, scaled(game, D.escort)); // its escort's frames are made now, a slice per frame, long before it wakes (framepool.js)
  return e;
}

// while it is in the fight: use the extra moves in turn, inside the same big-move budget as everyone else
export function miniTick(e, dt) {
  if (e.alive && e.mini.D.every) { try { callTick(e, dt); } catch (err) { report('miniboss:call', err); e.mini.rT = 5; e.mini.call = null; } }
  const g = e.game, S = e.mini; if (!e.alive || e.mv || e.exposeT > 0 || e.stunT > 0) return;
  if (e.bk && e.bk.state !== 'idle') { S.cd = Math.max(S.cd, 1.2); return; } // its signature attack is in hand (bosskit.js): no borrowed move on top of it
  S.cd -= dt; if (S.cd > 0) return;
  let busy = 0; for (const o of g.enemies) if (o.alive && o.mv) busy++;
  if (busy >= MOVE.budget || g.time < (g._mvNext || 0) || !g.player.alive || !e.los) { S.cd = 0.6; return; }
  const k = S.D.moves[S.mi++ % S.D.moves.length];
  g._mvNext = g.time + MOVE.gap;
  if (forceMove(e, k)) S.cd = rand(MINI.moveEvery[0], MINI.moveEvery[1]); else S.cd = 1;
}

// ---------------------------------------------------------------- its company (data/minicalls.js)
// The escort lands round it as it wakes; while it stands it keeps sending for a small group, with a ring and a horn first, and
// when it falls the calls stop and everyone it called loses heart. Everyone called carries `called` ('escort' | 'recruits'):
// they are soft (data/tough.js), pay less, and are never something a mission's objective waits for (director.awake, battle.js).
const pair = (p) => p[Theme.idx ? 1 : 0];
const diffRow = (g) => CALLS.diff[(g.diff && g.diff.index) ?? 1] || CALLS.diff[1];
const scaled = (g, list) => { const k = diffRow(g).n; return list.filter((q) => ENEMY_DEFS[q[0]]).map(([t, n]) => [t, Math.max(1, Math.round(n * k))]); };
const small = (t) => !!(ENEMY_DEFS[t] && ENEMY_DEFS[t].swarm);
// frames for a group about to be sent for are made while it is being announced, not on the frame it arrives (framepool.js want)
function ahead(g, list) { if (!g.frames || !g.frames.want) return; for (const [t, n] of list) if (!small(t)) { try { g.frames.want(t, n); } catch (err) { report('miniboss:ahead', err); } } }
// counts for the test bot and the balance pass (plain numbers), and the working lists apart
const tally = (g) => { const T = g.tactics; if (!T.calls) { T.calls = { escort: 0, recruits: 0, calls: 0, waits: 0, paid: 0 }; T._called = { live: [] }; } return T.calls; };
// the squad it leads: whoever it calls joins this one. It never falls back with a thinned squad: it is the banner.
function squadOf(e) {
  const T = e.game.tactics; let sq = e.squad;
  if (!sq) sq = T.form([e], { leader: e }); else if (sq.leader !== e) { T._lead(sq, e); T._slots(sq); }
  sq.retreated = true;
  return sq;
}
// the second line of its name card
export const miniLine = (e) => (e.mini.D.escort || e.mini.D.every ? ['and company are minding this corner', 'SECTOR GUARD // WITH ESCORT'] : ['is minding this corner', 'SECTOR GUARD']);

// it has just joined the fight (first: the first time this mission)
export function miniWake(e, first) {
  const g = e.game, S = e.mini, D = S.D;
  if (g.entries && !e.entry) g.entries.stamp(e, 'berth'); // it came in packed in its berth (drops.js unberth), placed by tactics.js rather than from battle.pending
  kitOn(e);
  S.call = null; S.rT = first ? CALLS.first : Math.max(S.rT || 0, CALLS.first * 0.5);
  if (!first || !D.escort || S.escorted) return;
  S.escorted = true; tally(g);
  const list = scaled(g, D.escort), dir = g.director;
  let w = 0; if (dir) for (const [t, n] of list) w += dir.weight(t) * n;
  ahead(g, list);
  if (dir && dir.makeRoom) dir.makeRoom(w + 2); // the frame budget is a hard limit: far posts stand down first (down to the margin room() keeps), and whoever still does not fit follows on
  g.spawnGroup(list, { near: { x: e.x, z: e.z, radius: e.radius + 1.5 }, delay: 1.2, squad: squadOf(e), soft: !!CALLS.soft.escort, called: 'escort' });
  if (dir) dir.pings.push({ x: e.x, z: e.z, t: 0, T: 7, big: true });
  g.banner([`${e.name[0]} has brought the whole queue!`, `${e.name[1]} // ESCORT DEPLOYING`], 'warn', 2.6);
}

// true while one of the mission's own groups is on its way in: a call waits for it, so the two never land together
function arriving(g) {
  const O = g.obj || {}, dir = g.director;
  if (O.lastWaveAt !== undefined && g.time - O.lastWaveAt < CALLS.waveGap) return true;
  for (const s of g.pending) if (!(s.opts && s.opts.called)) return true;
  if (dir) { if (dir.cfg && dir.cfg.pace !== 'steady' && dir.phase === 'peak') return true; for (const q of dir.queue) if (!(q.opts && q.opts.called)) return true; }
  if (g.swarm && g.swarm.horde_) return true;
  return false;
}
function horn(g) {
  const a = g.audio; if (!a || !a.ctx || !(a.vol > 0) || !a.tone) return;
  if (Theme.idx) { a.tone('sawtooth', 98, 92, 0.5, 0.07); a.tone('sawtooth', 147, 138, 0.5, 0.05, { t: 0.04 }); a.tone('sawtooth', 98, 92, 0.6, 0.07, { t: 0.7 }); a.tone('sawtooth', 147, 138, 0.6, 0.05, { t: 0.74 }); } // two long notes on a horn
  else for (let i = 0; i < 4; i++) { a.tone('sine', 1568, 1568, 0.24, 0.05, { t: i * 0.32 }); a.tone('triangle', 2093, 2093, 0.12, 0.03, { t: i * 0.32 }); } // a counter bell: ding ding ding ding
}
// while it is in the fight: every so often it stops to call, and a group sets out from the nearest way in
function callTick(e, dt) {
  const g = e.game, S = e.mini, D = S.D, C = CALLS, st = tally(g), dir = g.director;
  if (S.call) {
    const c = S.call; c.t -= dt;
    // the cue on the leader itself, in the colour arrivals are marked in: a mark over its head for as long as it calls, and pulses going out from it
    if (g.fx.icon) g.fx.icon('warn', e.x, (e.gy || 0) + 5.6, e.z, 1.7);
    if ((c.p -= dt) <= 0) { c.p = 0.36; const col = Theme.idx ? 0xff4030 : 0xff8ab8; g.fx.ring(e.x, e.z, e.radius + 0.3, e.radius + 7, 0.6, col, 2.6, 0.09, false); g.fx.ring(e.x, e.z, e.radius, e.radius + 6.6, 0.6, col, 2.2, 0.09, false); }
    if (S.cd < 0.4) S.cd = 0.4; // no marked move while it is calling
    if (c.t <= 0) {
      S.call = null; S.rT = D.every * diffRow(g).every;
      g.spawnGroup(c.list, { close: true, delay: 1, squad: squadOf(e), soft: !!CALLS.soft.recruits, called: 'recruits', ...((g.ways && g.ways.doorNear && g.ways.doorNear(e)) || {}) }); // they file out of the nearest door, which it is seen to open (entries-kit.js doorNear); no door near: they come as any group does
    }
    return;
  }
  if ((S.rT -= dt) > 0) { if (S.rT < 4 && D.group && D.group.length && S.aheadGi !== (S.gi || 0)) { S.aheadGi = S.gi || 0; ahead(g, scaled(g, D.group[S.aheadGi % D.group.length])); } return; } // the next group's frames, a few seconds early
  const wait = () => { S.rT = C.retry; st.waits++; };
  if (!g.player.alive || g.state !== 'play' || !D.group || !D.group.length) return wait();
  const why = st.why || (st.why = { arriving: 0, swarm: 0, cap: 0, room: 0 }); // (why calls waited: for the test bot and the balance pass)
  if (arriving(g)) { why.arriving++; return wait(); } // one of the mission's own groups is coming in: not on top of it
  let live = 0; for (const o of g.tactics._called.live) if (o.alive && o.called === 'recruits' && !o.def.swarm) live++;
  for (const s of g.pending) if (s.opts && s.opts.called === 'recruits' && !small(s.type)) live++;
  if (dir) for (const q of dir.queue) if (q.opts && q.opts.called === 'recruits' && !small(q.type)) live++;
  const capN = Math.round((D.cap || 4) * diffRow(g).n);
  const fits = (L) => {
    let w = 0, heads = 0, bodies = 0; for (const [t, n] of L) { w += dir ? dir.weight(t) * n : 0; if (small(t)) bodies += n; else heads += n; }
    if (bodies && dir && dir.swarm() + bodies > dir.swarmCap) return 'swarm'; // the swarm cap is full
    if (heads && live + heads > capN) return 'cap'; // enough of its frames out already
    if (dir && dir.room() < w) return 'room'; // the frame budget is a hard limit
    return null;
  };
  // the group whose turn it is; when that one does not fit, the next in the list that does (a full frame budget is met with
  // swarm, which costs none of it, rather than with silence). None fits: it looks again shortly.
  const N = D.group.length, i0 = S.gi || 0; let list = null, k = 0, first = null;
  for (; k < N; k++) { const L = scaled(g, D.group[(i0 + k) % N]), r = fits(L); if (!r) { list = L; break; } if (!first) first = r; }
  if (!list) { if (first) why[first]++; return wait(); }
  S.gi = i0 + k + 1; S.call = { t: C.tell, p: 0, list }; st.calls++; ahead(g, list);
  if (e.mech && e.mech.emote) e.mech.emote('roar', C.tell);
  if (g.fx.beam) g.fx.beam(e.x, (e.gy || 0) + 4.4, e.z, e.x, (e.gy || 0) + 22, e.z, Theme.idx ? 0xff4030 : 0xff8ab8, 0.28, C.tell, 2.6); // a signal going up from it
  g.floatText(e.x, 5, e.z, pair(['More this way, please!', 'CALLING REINFORCEMENTS']), 'warn');
  horn(g);
  if (!S.told) { S.told = true; g.banner([`Tabs: "${e.name[0]} keeps ringing for more. Send it home and they stop coming."`, `T.A.B.S.: ${String(e.name[1]).toUpperCase()} IS CALLING REINFORCEMENTS. DROP IT AND THEY STOP.`], 'info', 3.8); }
}

// every frame (tactics.js): notice the called as they arrive, set their pay, and keep the coin cap
export function callsTick(g) {
  const st = g.tactics.calls; if (!st) return;
  const X = g.tactics._called, cap = CALLS.payCap * ((g.mission && g.mission.reward) || 0);
  for (const o of g.enemies) if (o.called && !o._cl) {
    o._cl = true; st[o.called === 'escort' ? 'escort' : 'recruits']++;
    o._pay = (o.def.scrap || 0) * CALLS.pay; o.def = { ...o.def, scrap: Math.min(o._pay, Math.max(0, cap - st.paid)) }; // its own copy of the row, with the coins cut
    X.live.push(o);
  }
  let fell = false;
  for (let i = X.live.length - 1; i >= 0; i--) { const o = X.live[i]; if (o.alive) continue; X.live.splice(i, 1); st.paid += (o.def.scrap || 0) * (o.def.swarm ? SWARM.scrapChance : 1); fell = true; }
  // the cap: nobody still standing is worth more than what is left of it, so finishing the mission always pays better than waiting for more of them
  if (fell) { const left = Math.max(0, cap - st.paid); for (const o of X.live) if (o.def.scrap > left) o.def.scrap = left; }
}

// it has fallen: nobody else sets out, whoever it called staggers, and the banner says so. Returns the banner text (null when it had no company).
export function miniFallen(e) {
  const g = e.game, S = e.mini, D = S.D; if (!(D.escort || D.every) || !g.tactics.calls) return null;
  S.call = null;
  for (let i = g.pending.length - 1; i >= 0; i--) { const s = g.pending[i]; if (s.opts && s.opts.called && !s.pod && !s.pre) g.pending.splice(i, 1); } // not yet on their way in: they never come (a pod already falling lands)
  if (g.director) { const q = g.director.queue; for (let i = q.length - 1; i >= 0; i--) if (q[i].opts && q[i].opts.called) q.splice(i, 1); }
  let n = 0;
  for (const o of g.enemies) if (o.alive && o.called) {
    control(o, 'stun', CALLS.dismay); o.rallyTo = null;
    if (n++ < 4 && !o.def.swarm) g.floatText(o.x, 3.6, o.z, pair(['Oh. Is it home time?', 'COMMAND LOST']), 'warn');
  }
  g.fx.ring(e.x, e.z, 1, 16, 0.7, Theme.idx ? 0x2ee6ff : 0xffffff, 2.2);
  g.floatText(e.x, 5.4, e.z, pair(['No more are coming!', 'NO MORE INBOUND']), 'good'); // said over where it stood as well: another banner may take the strip
  return [`${e.name[0]} is off home. No more are coming! A big tip for you.`, `${e.name[1]} DOWN // NO MORE INBOUND // BOUNTY PAID`];
}
