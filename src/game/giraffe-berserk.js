// @ts-check
// The Giraffe's Berserk (50% hull) and Meltdown (25%) states: the switch itself, the lit-up hull pulse, the overdriven lens
// sparks, and the 360-degree ring of holo projections it casts round the player. bosses.js (Giraffe) calls these through small
// hooks; data/bosses.js reaches goBerserk and spawnHoloRing through the Giraffe's methods of the same names.
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { clamp } from '../core/util.js';
import { HOLO_CAP, holoCount, holoCeiling, holoRoom, arriving } from './holos.js';
import { BUDGET } from './director.js'; // (frames: framepool.js builds HOLO_CAP + HOLO_SPARE holo frames for a Giraffe mission)

const _v = new THREE.Vector3();

/**
 * Enter Berserk (or Meltdown): new shot colour, a burst of rings and sparks, and the hull lights up.
 * @param {any} b the Giraffe
 * @param {boolean} [meltdown]
 */
export function goBerserk(b, meltdown = false) {
  const g = b.game, fx = g.fx, war = Theme.idx === 1;
  b.berserk = true;
  if (meltdown) b.meltdown = true;
  // the phase's `spd` (data/bosses.js) sets the speed as the phase begins (bosskit), lower or higher; only when the phase
  // under way gives none (a direct call) does Berserk take its own default
  const P = b.bk && b.bk.trans && b.bk.trans.P; // (b.bk is the boss's kit: bosskit.attachBoss)
  if (!(P && P.spd)) b.spdK = Math.max(b.spdK || 1, meltdown ? 1.45 : 1.35);
  b.shotColor = war ? (meltdown ? 0xff4ad8 : 0x2ee6ff) : (meltdown ? 0xff3d6e : 0xff44b8);
  const h = b.headPos(_v);
  g.audio.play('glitch', { vol: 0.85 });
  g.audio.play('warn3', { vol: 0.75, pitch: meltdown ? 1.18 : 0.92 });
  if (fx.flicker) fx.flicker(0.85, b.x, b.z);
  fx.ring(b.x, b.z, 1.0, 15.5, 0.55, b.shotColor, 2.5);
  fx.ring(b.x, b.z, 0.6, 10.5, 0.42, 0xffffff, 2.0);
  if (fx.shockDome) fx.shockDome(b.x, 0.2, b.z, 8.5, 0.36, b.shotColor, 2.1, false);
  fx.sparks(h.x, h.y + 0.5, h.z, 18, b.shotColor, 11);
  fx.shake(0.65);
  b.mat.emissive.setRGB(war ? 0.16 : 0.46, war ? 0.44 : 0.14, war ? 0.5 : 0.32);
}

/**
 * Per frame (Giraffe._pose): the hull's emissive pulses while Berserk, and fades back out otherwise.
 * @param {any} b the Giraffe
 * @param {number} dt
 */
export function berserkGlow(b, dt) {
  const e = b.mat.emissive;
  if (b.berserk) {
    const war = Theme.idx === 1, pulse = 0.5 + 0.5 * Math.sin(b.t * (b.meltdown ? 11 : 7.5));
    const tr = war ? 0.05 + 0.06 * pulse : 0.22 + 0.14 * pulse;
    const tg = war ? 0.18 + 0.14 * pulse : 0.05 + 0.05 * pulse;
    const tb = war ? 0.22 + 0.16 * pulse : 0.14 + 0.1 * pulse;
    e.setRGB(Math.max(tr, e.r - dt * 4), Math.max(tg, e.g - dt * 4), Math.max(tb, e.b - dt * 4));
  } else if (e.r > 0 || e.g > 0 || e.b > 0) {
    e.setScalar(Math.max(0, e.r - dt * 5));
  }
}

/**
 * Per frame (Giraffe.update): ambient sparks from the overdriven lens while Berserk, throttled to about 7 Hz.
 * @param {any} b the Giraffe
 * @param {number} dt
 */
export function berserkSparks(b, dt) {
  if (!b.berserk || (b.bskFxT -= dt) > 0) return;
  b.bskFxT = b.meltdown ? 0.11 : 0.15;
  const h = b.headPos(_v);
  b.game.fx.sparks(h.x, h.y + 0.55, h.z, 2, b.shotColor, 6);
}

/**
 * What the director's hard frame budget (director.js, docs/PERFORMANCE.md) leaves for holos right now, less `margin`: each
 * holo weighs a full frame. A ring is sized to it, so the field stays within the budget when the ring lands. An ordinary ring
 * keeps the director's margin (BUDGET.margin) free for what can join during its flight without asking (a summoned ally, a
 * mini-boss waking). With no director there is no budget.
 * @param {any} g battle
 * @param {number} margin
 * @returns {number}
 */
const budget = (g, margin) => (g.director && g.director.load ? Math.max(0, Math.floor(g.director.frameCap - margin - g.director.load() + 1e-6)) : Infinity);

/** Take a hostile off the field for a set piece: recalled, not defeated (Enemy.die gives no reward for it). @param {any} e */
function recall(e) { e.recalled = true; if (e.die) e.die(true); else e.alive = false; }

/**
 * Make room for a set-piece ring of `count`. Every older projection collapses: the holos on the field are recycled, and those
 * still on their way in (in the pending queue, or sent back to the director's queue by its budget) are dropped, so the ring
 * has the holo ceiling (holos.js) to itself and none of them comes back in the middle of it. Then the director is asked to
 * clear its frame budget for the ring (it sends other queued arrivals back to its queue and stands down far-off posts:
 * director.makeRoom). The set pieces call this at their flash, half a second and more before the ring is cast, so the
 * recycled frames are refitted by the time the ring lands (the pool's spares cover only a few). `cap` is kept for callers
 * that pass it; the ring itself is sized under it. Returns how many holos it recycled or dropped.
 * @param {any} b the Giraffe
 * @param {number} count
 * @param {number} [cap]
 * @returns {number}
 */
export function makeRoomForRing(b, count, cap = HOLO_CAP) {
  const g = b.game;
  if (!g || !g.player) return 0;
  let n = 0;
  for (const e of g.enemies) if (e.alive && e.def && e.def.holo) { recall(e); n++; }
  const comes = arriving(g);
  for (let i = g.pending.length - 1; i >= 0; i--) { const s = g.pending[i]; if (s.type === 'holo' && comes(s)) { g.pending.splice(i, 1); n++; } } // (entries.js lets a record leave the queue, as the director's budget does; those a boss fight holds back hold no place and are left alone)
  const Q = g.director && g.director.queue;
  if (Q) for (let i = Q.length - 1; i >= 0; i--) if (Q[i].type === 'holo') { Q.splice(i, 1); n++; }
  if (g.director && g.director.makeRoom) { try { g.director.makeRoom(count + BUDGET.margin); } catch (e) { /* the budget is the director's own; a failure leaves the ring sized to what is left */ } }
  n += recallHelpers(b, count + BUDGET.margin);
  return n;
}

/**
 * Still short of budget for the whole ring (the Giraffe's helpers fill most of it): the helper frames furthest from the player
 * are recalled, quietly (no reward: recall), until `count` frames of budget are free (the caller adds the director's margin). Only awake, ordinary hostiles go: never the boss, a mini-boss, a vehicle, a
 * sleeping post (it holds no budget) or the swarm (it weighs nothing). Returns how many it recalled.
 * @param {any} b the Giraffe
 * @param {number} count
 * @returns {number}
 */
function recallHelpers(b, count) {
  const g = b.game, D = g.director, pl = g.player;
  if (!D || !D.load || !D.weight) return 0;
  let short = count - (D.frameCap - D.load());
  if (short <= 0) return 0;
  const cand = [];
  for (const e of g.enemies) {
    if (!e.alive || e === b || e.isBoss || e.mini || e.isVehicle || (e.def && (e.def.holo || e.def.boss)) || (e.post && e.post.asleep)) continue;
    const w = D.weight(e.rtype || e.type); if (w > 0) cand.push({ e, w, d: Math.hypot(e.x - pl.x, e.z - pl.z) });
  }
  cand.sort((p, q) => q.d - p.d);
  let n = 0;
  for (const c of cand) { if (short <= 0) break; recall(c.e); short -= c.w; n++; }
  return n;
}

/**
 * How many more holos a Giraffe call may bring: under its own `limit` and under the field's ceiling (holos.js).
 * @param {any} b the Giraffe
 * @param {number} [limit]
 * @returns {number}
 */
export function holoSlots(b, limit = HOLO_CAP) {
  const g = b.game; if (!g) return 0;
  return Math.max(0, Math.min(limit - holoCount(g), holoRoom(g)));
}

/**
 * Project a 360-degree encirclement ring of holos around the player, with overhead lens beams and a ~0.95 s materialization
 * tell. The ring never takes the field past the holo ceiling (holos.js) or the director's frame budget, so none of it is cut
 * after it is cast; `forceRing` (the Berserk and Meltdown set pieces) makes room first, if makeRoomForRing has not already.
 * However many it holds, its holos are spaced evenly round the whole circle. Returns how many it queued.
 * @param {any} b the Giraffe
 * @param {number} [count]
 * @param {number} [radius]
 * @param {{ baseDelay?: number, cap?: number, forceRing?: boolean, ambient?: boolean }} [opts]
 * @returns {number}
 */
export function spawnHoloRing(b, count = 12, radius = 12.5, opts = {}) {
  const g = b.game;
  if (!g || !g.player || !g.player.alive || !g.pending) return 0;
  const fx = g.fx, pl = g.player;
  const soloHold = !!(g.swarm && Array.isArray(g.swarm.plan) && g.swarm.plan.length === 0);
  if (opts.ambient && soloHold) return 0;
  const maxCap = Math.min(opts.cap ?? HOLO_CAP, holoCeiling(g));
  if (opts.forceRing) { if (b.makeRoomForRing) b.makeRoomForRing(count, maxCap); else makeRoomForRing(b, count, maxCap); } // (through the Giraffe's method, so whatever watches it sees the room made at the cast too)
  // A set piece (forceRing) takes the whole budget it has made room for, margin included: its holos are marked on the ground
  // at the cast (rec.marked), so the director never pulls them out in flight (what joins meanwhile makes a far post stand
  // down instead, as for a pod already falling). An ordinary ring keeps the margin free.
  const n = Math.min(count, Math.max(0, maxCap - holoCount(g)), budget(g, opts.forceRing ? 0 : BUDGET.margin));
  if (n <= 0) return 0;
  const lim = Math.max(8, (g.world && g.world.half ? g.world.half : 34) - 3.5);
  const cx = clamp(pl.x, -lim + 5, lim - 5), cz = clamp(pl.z, -lim + 5, lim - 5);
  const a0 = Math.atan2(b.z - cz, b.x - cx);
  const baseDelay = opts.baseDelay ?? 0.95;
  const hc = Theme.idx ? 0x2ee6ff : 0xff66b8;
  const h = b.headPos(_v), hx = h.x, hy = h.y + 0.65, hz = h.z;
  const ap = b.bk && b.bk.parts ? b.bk.parts.find((p) => p.id === 'array') : null;
  const arrayBroken = !!(ap && !ap.alive);
  const beamStep = n > 8 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2;
    const tx = clamp(cx + Math.cos(a) * radius, -lim, lim), tz = clamp(cz + Math.sin(a) * radius, -lim, lim);
    const p = g.world && g.world.freePoint ? g.world.freePoint(tx, tz, 0, 2.6) : { x: tx, z: tz };
    const delay = baseDelay + i * 0.045;
    fx.telegraph(p.x, p.z, 1.4, delay, hc);
    if (i % beamStep === 0) fx.beam(hx, hy, hz, p.x, 0.45, p.z, hc, 0.24, 0.42, 2.2);
    /** @type {any} */
    const rec = { t: delay, type: 'holo', x: p.x, z: p.z, marked: true, opts: { soft: true, plain: true, noMod: true, noSquad: true, hpMul: arrayBroken && i % 4 === 0 ? 0.58 : 1, ringIdx: i } };
    // entry 'project' (entries.js, the holo entrance): it is announced by the telegraph and lens beam above, and arrives in the
    // same spawn flash it always had (a record with an entry skips battle.js's generic flash, so `on`, which entries.arrived
    // calls, gives it back). With no entries (they failed to set up) the record goes plain and battle.js flashes it itself.
    if (g.entries) { rec.entry = 'project'; rec.on = ringArrived; }
    g.pending.push(rec);
  }
  fx.ring(cx, cz, radius * 0.9, radius * 1.04, baseDelay, hc, 2.1);
  fx.ball(hx, hy, hz, 0.9, 0.3, 0xffffff, hc, 2.6);
  g.audio.play('glitch', { vol: 0.72, pitch: 1.14 });
  g.audio.play('spawn', { vol: 0.75 });
  return n;
}

/** entries.arrived hook for a ring holo: the spawn flash battle.js gives an arrival with no entry method of its own. */
function ringArrived(e) {
  const g = e && e.game;
  if (g && g.fx && g.fx.spawnBeam) g.fx.spawnBeam(e.x, e.z, g.horror ? 0xff4030 : 0xffc0d8);
}
