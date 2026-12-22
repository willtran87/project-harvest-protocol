// @ts-check
// The held-frame pool: hostile frames are built ahead of need and used again after a defeat (docs/PERFORMANCE.md, rule 4).
//
// Building one frame is tens of milliseconds (the model, its detail, its wiring, then the merge and the skinned copy a few
// updates later), so a frame built on the frame it arrives freezes the game. Here every frame a mission is likely to need is
// made behind the loading screen, and whatever is asked for later is made a stage per rendered frame while its arrival is
// still being announced. A defeated frame comes back to the pool: its pose, damage, stripped pieces, wires and material are
// put back exactly as they were when it was first made ready (a snapshot of the whole rig, not a list of fields to remember),
// so a recycled frame cannot be told from a new one.
//
//   game.frames.take(enemy, def)   Enemy asks for its frame: a ready one, or null (the caller builds one itself, and it is counted as late)
//   game.frames.ready(type)        is a frame of this type ready now? battle.js holds an arrival back until it is
//   game.frames.want(type, n)      make sure n are ready or on the way
//   game.frames.prebuild()         behind the loading screen: everything the mission's opening and first groups need
//   game.frames.tick()             once per frame of play: build slices, and frames coming back
//   game.frames.sample(type)       a ready frame of this type to look at (not taken), or null
//   mech.dispose()                 on a pooled frame hands it back instead of freeing it; the pool frees it when the mission ends
import * as THREE from 'three';
import { Mech } from '../mech/mech.js';
import { ENEMY_DEFS, enemyPal, frameSteps, eliteRoll, holoMat } from './enemies.js';
import { HOLO_CAP, HOLO_SPARE } from './holos.js';
import { Theme } from '../core/theme.js';
import { report, DEBUG } from '../core/report.js';
import { slices } from '../core/slices.js';
import { toonMat } from '../gfx/build.js';
import { skinSteps, unskinMech, planAhead, unstrip, lodMech, copyStripPlan } from '../mech/bake.js';
import { dressArch } from './archetype-models.js';
import { wireFrame, wireTick } from '../mech/wires.js';
import { dressMiniFrame } from './miniboss.js';
import { MINI_CALLS } from '../data/minicalls.js';
import { BOSSES } from '../data/bosses.js';

export const FRAMES = { on: true, perType: 24, total: 112, spare: 0, wait: 12, rush: 1.5 }; // perType / total: most frames held; spare: extra of each kind made at load; wait: seconds an arrival is held for its frame before one is built on the spot; rush: ms a frame given, over the shared allowance, to a frame an arrival is being held for (still in small steps)
if (DEBUG && typeof window !== 'undefined') window.__hpFrames = FRAMES;

const REST = { x: 0, z: 0, y: 0, heading: 0, aim: 0, vx: 0, vz: 0, alert: false, aimDist: 12 };
// never walked into and never put back: the pool, the scene, and what is rebuilt by hand below
const SKIP = new Set(['game', 'fx', 'world', 'scene', 'app', 'px', 'audio', 'battle', 'owner', 'mat', 'pal', 'stats', 'loadout', 'paint', 'root', '_skin', 'wires', 'chorusWires', '_pool', 'dispose', '_wseed', '_lodS', '_lodW']);
const isMath = (v) => v.isVector3 || v.isVector2 || v.isVector4 || v.isQuaternion || v.isEuler || v.isColor || v.isMatrix4 || v.isMatrix3;
const opaque = (v) => v.isObject3D || v.isMaterial || v.isBufferGeometry || v.isTexture || v.isBufferAttribute || v.isSkeleton || v instanceof Map || v instanceof Set || v instanceof WeakMap || v instanceof WeakRef;

// ---- the snapshot: every node under the root, and every number the rig keeps -----------------------------------------
function snapNodes(m) {
  const list = []; m.root.traverse((o) => list.push(o));
  const n = list.length, num = new Float64Array(n * 10), flag = new Uint8Array(n), mask = new Uint32Array(n), par = new Array(n);
  for (let i = 0; i < n; i++) { const o = list[i], p = o.position, q = o.quaternion, s = o.scale, k = i * 10;
    num[k] = p.x; num[k + 1] = p.y; num[k + 2] = p.z; num[k + 3] = q._x; num[k + 4] = q._y; num[k + 5] = q._z; num[k + 6] = q._w; num[k + 7] = s.x; num[k + 8] = s.y; num[k + 9] = s.z;
    flag[i] = (o.visible ? 1 : 0) | (o.castShadow ? 2 : 0); mask[i] = o.layers.mask; par[i] = o.parent; }
  return { list, num, flag, mask, par, set: new Set(list) };
}
function* snapStateSteps(m, slice) {
  const recs = [], seen = new Set(); let budget = 30000, since = 0;
  // only the rig's own records are gone into: lists, plain records, and the frame, its walk and its animation state. Anything
  // else a field points at (a part's shared definition, something of the game's) is put back as the same reference, untouched.
  const own = new Set([m.constructor, m.anim && m.anim.constructor, m.walker && m.walker.constructor]);
  const mine = (v) => { if (Array.isArray(v)) return true; const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null || own.has(v.constructor); };
  const stack = /** @type {Array<[any, number]>} */ ([[m, 0]]);
  while (stack.length) {
    const item = /** @type {[any, number]} */ (stack.pop()), X = item[0], depth = item[1];
    if (seen.has(X) || budget-- <= 0) continue; seen.add(X);
    if (slice && ++since > 45) { since = 0; yield; }
    const arr = Array.isArray(X), keys = arr ? [] : Object.keys(X), n = arr ? X.length : keys.length, vals = new Array(n), kind = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const k = arr ? i : keys[i], ks = String(k); if (!arr && depth === 0 && SKIP.has(ks)) { kind[i] = 9; continue; }
      let v; try { v = X[k]; } catch (e) { kind[i] = 9; continue; }
      if (v === null || typeof v !== 'object') { vals[i] = v; continue; }                 // a number, a flag, a function: put back as it is
      if (isMath(v)) { vals[i] = v; kind[i] = 1; recs.push({ math: v, copy: v.clone() }); continue; }
      if (ArrayBuffer.isView(v)) { const tv = /** @type {any} */ (v); vals[i] = v; if (tv.length <= 4096) recs.push({ view: tv, copy: tv.slice() }); continue; }
      vals[i] = v; if (!opaque(v) && mine(v) && depth < 9 && !SKIP.has(ks) && k !== 'def') stack.push([v, depth + 1]);
    }
    recs.push({ X, arr, keys, vals, kind });
  }
  return recs;
}
function snapMat(mat) {
  const U = mat.userData || {}, out = { color: mat.color ? mat.color.clone() : null, emissive: mat.emissive ? mat.emissive.clone() : null, side: mat.side, u: {} };
  for (const k in U) { const v = U[k] && U[k].value; if (typeof v === 'number') out.u[k] = v; else if (v && v.clone && v.copy) out.u[k] = v.clone(); }
  return out;
}
function putMat(S, mat) {
  if (S.color && mat.color) mat.color.copy(S.color); if (S.emissive && mat.emissive) mat.emissive.copy(S.emissive);
  const U = mat.userData || {}; for (const k in S.u) { if (!U[k]) continue; if (typeof S.u[k] === 'number') U[k].value = S.u[k]; else U[k].value.copy(S.u[k]); }
}
function* snapshotSteps(F, slice) {
  const m = F.mech, S = m._skin;
  const nodes = snapNodes(m);
  if (slice) yield;
  const state = yield* snapStateSteps(m, slice);
  F.snap = { nodes, state, mat: snapMat(m.mat), dark: m.chorusWires ? m.chorusWires.dark : 0 };
  F.skinned = !!S; if (S) { F.bones = S.bones; F.geos = S.geos; }
}
// put it all back. skin / wires false: those meshes are gone (the frame was unskinned, its harness released) and are made again afterwards
function restore(F, skin, wires) {
  const m = F.mech, root = m.root, N = F.snap.nodes, list = N.list, num = N.num;
  // whatever was hung on the frame since (a modifier's dress, landing gear, a marker) comes off
  const extra = []; root.traverse((o) => { if (!N.set.has(o)) extra.push(o); });
  for (const o of extra) { if (o.parent) o.parent.remove(o); if (o.geometry) o.geometry.dispose(); } // (a shared geometry freed here is simply uploaded again when next drawn)
  for (let i = 0; i < list.length; i++) {
    const o = list[i], k = i * 10, U = o.userData;
    if ((!skin && U.hpSkin) || (!wires && U.hpWires)) { if (o.parent) o.parent.remove(o); continue; }
    if (o !== root && o.parent !== N.par[i] && N.par[i]) N.par[i].add(o);
    o.position.set(num[k], num[k + 1], num[k + 2]); o.quaternion.set(num[k + 3], num[k + 4], num[k + 5], num[k + 6]); o.scale.set(num[k + 7], num[k + 8], num[k + 9]);
    o.visible = !!(N.flag[i] & 1); o.castShadow = !!(N.flag[i] & 2); if (skin) o.layers.mask = N.mask[i];
    o.matrixWorldNeedsUpdate = true; o._hpHold = undefined;
  }
  for (const R of F.snap.state) {
    if (R.math) { R.math.copy(R.copy); continue; }
    if (R.view) { R.view.set(R.copy); continue; }
    const X = R.X;
    if (R.arr) { X.length = R.vals.length; for (let i = 0; i < R.vals.length; i++) if (R.kind[i] !== 9) X[i] = R.vals[i]; continue; }
    const keep = R.keys; for (const k of Object.keys(X)) if (!keep.includes(k) && !(X === m && SKIP.has(k))) delete X[k];
    for (let i = 0; i < keep.length; i++) if (R.kind[i] !== 9) { try { X[keep[i]] = R.vals[i]; } catch (e) { /* a read-only field: it cannot have changed */ } }
  }
  putMat(F.snap.mat, m.mat);
  delete m._lodS; m.lod = 0;
}

// what a mission is likely to put on the field: [type, count] pairs anywhere in its data, the boss, the mini-boss
function missionNeeds(g) {
  const need = new Map(), add = (t, n) => { const d = ENEMY_DEFS[t]; if (d && d.lo) need.set(t, Math.max(need.get(t) || 0, n)); };
  const seen = new Set(); let budget = 4000;
  // (in a wave, an ambush or an escort the number beside a type is how many come at once; in a director's pool it is a weight)
  const walk = (v, depth, counted) => {
    if (!v || typeof v !== 'object' || seen.has(v) || budget-- <= 0 || depth > 7) return; seen.add(v);
    if (Array.isArray(v)) { if (typeof v[0] === 'string' && ENEMY_DEFS[v[0]] && (v.length < 2 || typeof v[1] === 'number')) { add(v[0], counted && v.length === 2 ? Math.min(6, Math.max(1, v[1] | 0)) : 1); return; } for (const x of v) walk(x, depth + 1, counted); return; }
    for (const k in v) { const x = v[k]; if (typeof x === 'string' && (k === 'boss' || k === 'type') && ENEMY_DEFS[x]) add(x, 1); else walk(x, depth + 1, k === 'waves' || k === 'ambush' || k === 'escorts'); }
  };
  const m = g.mission || {}; walk(m.obj, 0); walk(m.director, 0); walk(m.roster, 0); walk(m.intro, 0); walk(m.newcomers, 0); walk(m.garrison, 0); walk(m.patrol, 0);
  for (const t of g.roster || []) add(t, 1);
  if (MINI_CALLS[m.id]) walk(MINI_CALLS[m.id], 0, true);
  const bossKey = m.obj && (m.obj.boss || (m.obj.type === 'giraffe' ? 'Giraffe' : m.obj.type === 'overmind' ? 'Overmind' : null));
  if (bossKey && BOSSES[bossKey] && BOSSES[bossKey].helpers) walk(BOSSES[bossKey].helpers, 0, true);
  if (m.obj && m.obj.type === 'giraffe') add('holo', HOLO_CAP + HOLO_SPARE); // every holo arrival is held under HOLO_CAP (holos.js); the spares cover the Berserk ring arriving while the holos it recycled are still being refitted
  // a director keeps about `cap` frames on the field, drawn from its pool by weight: each type's likely share of that, less one
  // in four (garrison frames come back to the pool as they fall, and a type is rarely at its full share at once)
  const D = g.director && g.director.cfg;
  if (D && Array.isArray(D.pool)) {
    let tot = 0; for (const q of D.pool) if (ENEMY_DEFS[q[0]] && (q[2] || 0) <= 0.5) tot += q[1] || 1;
    const cap = (g.director.cap || D.cap || 10), rushBonus = m.obj && m.obj.type === 'rush' ? 1 : 0;
    for (const q of D.pool) { const d = ENEMY_DEFS[q[0]]; if (!d || !d.lo) continue; add(q[0], (q[2] || 0) > 0.5 || !tot ? 1 + rushBonus : Math.min(5, Math.max(1 + rushBonus, Math.ceil(cap * 0.75 * (q[1] || 1) / tot)))); }
  }
  if (ENEMY_DEFS['mb_' + m.id]) add('mb_' + m.id, 1);
  if (need.has('a_wall')) need.set('a_wall', Math.max(2, (need.get('a_wall') || 1) * 2));
  if (need.has('a_split')) add('a_split_s', Math.max(4, (need.get('a_split') || 1) * 2));
  if (need.has('a_decoy')) add('holo', 2);
  if (need.has('shield')) add('shield', 4); // wall, cell and nest formations
  if (need.has('sniper')) add('sniper', 3); // wall and nest formations
  if (need.has('medic')) add('medic', 2);
  if (need.has('bomber')) add('bomber', 2);
  if (need.has('charger')) add('charger', 2); // pack formations take 2+ chargers
  if (need.has('flak')) add('flak', 3); // mini-boss escorts and breach pairs
  if (need.has('a_trapper')) add('a_trapper', 2);
  if (need.has('grunt')) add('grunt', 16); // line formations, dropships and level ways
  for (const t of g.roster || []) if (t.startsWith('x_') && ENEMY_DEFS[t]) add(t, 1);
  add((g.tier || 0) >= 6 ? 'x_heavy' : 'x_grunt', 2); // level machines (machines.js) and finales (finales.js) expect one from mission 1 on
  if ((g.tier || 0) >= 1) for (const t of [...need.keys()]) if (!t.startsWith('x_') && ENEMY_DEFS['x_' + t]) add('x_' + t, 1); // eliteRoll upgrades base types on tier >= 1
  return need;
}

function* stockSteps(def) { const m = new Mech(def.lo, def.pal, { ...def.opts, defer: true }); yield* m.buildSteps(); return m; }

let ID = 1;
export class FramePool {
  constructor(game) {
    this.g = game; this.by = new Map(); this.all = []; this.jobs = []; this.dead = false; this.loading = true; this._primed = new Set(); this._stock = new Map(); this._expect = new Map();
    this.stats = { built: 0, taken: 0, late: 0, recycled: 0, lost: 0, held: 0, worstMs: 0 };
    // Frames made behind the loading screen wait under this hidden node, in the scene, so the warm-up (core/warm.js) compiles,
    // uploads and draws each of them once with everything else. It leaves the scene when play starts: a waiting frame then
    // costs nothing per frame.
    this.park = new THREE.Group(); this.park.name = 'framePool'; this.park.visible = false; this.park.userData.dyn = true;
    if (game.scene) game.scene.add(this.park);
  }
  _def(t) { return typeof t === 'string' ? ENEMY_DEFS[t] : t; }
  ok(def) { return !!def && !!def.lo && FRAMES.on && !this.dead; }
  _list(def) { let L = this.by.get(def); if (!L) this.by.set(def, (L = [])); return L; }
  _count(def, ...states) { let n = 0; for (const F of this._list(def)) if (F.theme === Theme.idx && states.includes(F.state)) n++; return n; }
  ready(t) { const def = this._def(t); return !this.ok(def) || this._count(def, 'free') > 0; }
  keep(t) { const def = this._def(t); if (def) (this._keep || (this._keep = new Set())).add(def); } // a kind whose idle frames are never evicted for another kind's (holos.js: the Giraffe's holo ceiling counts on them)
  keeps(t) { const def = this._def(t); return !!(def && this._keep && this._keep.has(def)); }
  held(t) { const def = this._def(t); return def ? this._count(def, 'free', 'out', 'build', 'fix') : 0; } // frames of a kind kept for this layer, whatever they are doing (holos.js sizes its ceiling by it)
  sample(t) { const def = this._def(t); if (!def) return null; const F = this._list(def).find((q) => q.state === 'free' && q.theme === Theme.idx); return F ? F.mech : null; }
  _evictIdle(keepDef) {
    let best = null, bestN = 1;
    for (const [d, L] of this.by) {
      if (d === keepDef || this._expect.has(d) || (this._urgent && this._urgent.has(d)) || (this._keep && this._keep.has(d))) continue;
      let free = 0, cand = null;
      for (const F of L) if (F.state === 'free' && F.theme === Theme.idx) { free++; if (!cand) cand = F; }
      if (free > bestN && cand) { bestN = free; best = cand; }
    }
    if (!best) return false;
    this._free(best);
    return true;
  }
  // the type an arrival record will really ask for is its own; the elite roll in Enemy is covered by keeping one of each elite ready
  want(t, n = 1) {
    const def = this._def(t); if (!this.ok(def)) return;
    let have = this._count(def, 'free', 'build', 'fix'), tot = this._list(def).length;
    while (have < n && tot < FRAMES.perType && (this.all.length < FRAMES.total || (!this.loading && this._evictIdle(def)))) { this._start(def); have++; tot++; }
  }
  // Other frames made ahead and used again by the same means: the wingmate and called-in allies (allies.js). `name` is what
  // takeStock asks for; such a frame comes back to the pool when whoever holds it calls mech.dispose().
  stock(name, loadout, pal, opts = {}, n = 1) {
    let def = this._stock.get(name); if (!def) this._stock.set(name, (def = { lo: loadout, stock: name, pal, opts, radius: 0.8 }));
    this.want(def, n);
  }
  takeStock(name) { const def = this._stock.get(name); return def ? this.take(null, def) : null; }
  // A hostile that turns up unannounced (a level machine's rival, boarders off a bike): `expect` it as soon as its type is known,
  // and a frame is kept ready for it over and above every announced arrival (they wait rather than take it); `unexpect` just before
  // it is made, and it takes that frame.
  expect(t, n = 1) { const def = this._def(t); if (!this.ok(def)) return; this._expect.set(def, (this._expect.get(def) || 0) + n); this.want(def, this._expect.get(def)); }
  unexpect(t, n = 1) { const def = this._def(t); const v = (this._expect.get(def) || 0) - n; if (v > 0) this._expect.set(def, v); else this._expect.delete(def); }
  _start(def) {
    const key = def.stock || Object.keys(ENEMY_DEFS).find((k) => ENEMY_DEFS[k] === def);
    /** @type {any} */
    const F = { id: ID++, def, key, theme: Theme.idx, mech: null, state: 'build', e: null, snap: null, skinned: false, bones: null, geos: null, job: null };
    F.job = this._make(F); this._list(def).push(F); this.all.push(F); this._queue(F, 3);
    return F;
  }
  // a frame's build or refit joins the work spread over frames (core/slices.js); behind the loading screen it is run through instead
  _queue(F, priority) {
    this.jobs.push(F);
    if (this.loading) return;
    const pool = this, job = F.job;
    slices.add(function* () {
      while (F.job === job && pool._step(F)) yield;
      if (!F.job) { const i = pool.jobs.indexOf(F); if (i >= 0) pool.jobs.splice(i, 1); } // (finished or dropped; a frame queued again since keeps its place)
    }, { label: 'frame:' + F.state + ':' + F.key, owner: this.g, priority });
  }
  *_make(F) {
    const def = F.def, horror = Theme.idx === 1, it = def.stock ? stockSteps(def) : frameSteps(def, enemyPal(F.key, horror), def.base || F.key, horror);
    let r; for (;;) { r = it.next(); if (r.done) break; yield; }
    const m = (F.mech = r.value);
    if (!def.stock && !def.holo) {
      try { dressMiniFrame(m, F.key); } catch (e) { report('framepool:dress', e); } if (String(F.key).startsWith('mb_')) yield; // the mini-boss's own piece (miniboss.js), on before the loose pieces are merged
      if (def.arch) { try { dressArch({ def, mech: m }, horror); } catch (e) { report('framepool:arch', e); } yield; }
      // what Enemy does to a frame on its first pose: the rear arc and, in the market, the stack of plates
      try { m.addRearArc(); } catch (e) { report('framepool:arc', e); }
      yield;
      if (!Theme.idx) { try { m.addFullness(); } catch (e) { report('framepool:arc', e); } yield; }
    }
    m.place(0, 0, 0);
    yield;
    // the rig runs at rest until it has merged its loose pieces and made its skinned copy; then the plan for its staged damage
    for (let i = 0; i < 14 && !m._skin && !(m._skinWait > 100) && !m._skinOff; i++) { yield* m.preUpdateSteps(); yield; m.update(1 / 60, REST); yield; } // (the merge and the skinned copy a mesh at a time, just before the update that would make them whole)
    if (!def.holo && !def.stock) {
      // Keep up to 2 distinct random wound plans per frame type for variety; reuse them across extra duplicates to avoid redundant 40-60 ms planStrip work.
      if (m._skin && !m._plan) {
        const planned = [];
        for (const q of this._list(def)) {
          if (q !== F && q.theme === F.theme && q.mech && q.mech._plan && q.mech._skin) planned.push(q.mech);
          if (planned.length >= 2) break;
        }
        if (planned.length >= 2) copyStripPlan(m, planned[F.id % planned.length]);
      }
      for (let i = 0; i < 400 && !planAhead(m, this.loading ? 8 : 0.35); i++) yield;
    }
    if (!this.loading) yield;
    m.update(1 / 60, REST);
    if (!this.loading) yield;
    (/** @type {any} */ (m))._pool = F; m.dispose = () => this.give(m);
    yield* snapshotSteps(F, !this.loading); F.state = 'free'; this.stats.built++;
    if (this.loading) { this._prime(F); if (this.park.parent) this.park.add(m.root); }
  }
  // behind the loading screen, once per kind: the pod this kind comes down in, and what is seen packed inside it (drops.js)
  _prime(F) {
    const D = this.g.drops, Z = this.g.zones, def = F.def, key = F.key; if (def.holo || def.stock === 'decoy' || this._primed.has(key)) return; this._primed.add(key);
    try { if (!Theme.idx && !def.stock && Z && Z.primeDish) Z.primeDish(F.mech.loadout.core, F.mech.pal); } catch (e) { report('framepool:primeDish', e); } // market: the plate a guest of this kind leaves (zones.js)
    try { const R = this.g.remains; if (R && R.want && !def.stock) R.want({ type: def.base || key, def, mech: F.mech, pal: enemyPal(key, Theme.idx === 1), radius: def.radius || 1, x: 0, z: 0, alive: true, root: F.mech.root }); } catch (e) { report('framepool:remainsWant', e); } // war: what this kind leaves behind is measured from this frame now (remains.js), not from the first one to fall
    if (!D || !D.primeIn) return;
    try {
      if (def.stock) { D.primeAlly(F.mech, def.radius); return; }
      D.primeIn(def.radius || 1, def.boss ? 'boss' : /^x_|^elite$|^warden$/.test(key) ? 'elite' : 'frame', (def.radius || 1) < 0.75);
      if (def.mini) D.primeBerth(F.mech, def.radius);
      D.primePacked(key, F.mech, REST); restore(F, true, true); // (packed to be looked at, then stood up again exactly as it was)
    } catch (e) { report('framepool:prime', e); }
  }
  // a frame back from the field
  *_refit(F) {
    const m = F.mech, root = m.root; if (root.parent) root.parent.remove(root);
    if (m._skin && m._skin.bones !== F.bones) unskinMech(m); // re-skinned on the field after a rig change: that copy is not the one in the snapshot
    const W = m.wires, deadW = !!W && (W.dead || !W.mesh), lostSkin = F.skinned && !m._skin, husk = !!m._skinOff && !!this.g.remains; // husk: remains.js took it apart for what it leaves behind, and kept its material
    try { if (!deadW && m.chorusWires) m.chorusWires.dim(F.snap.dark); } catch (e) { /* no wires */ }
    restore(F, !lostSkin, !deadW);
    // the real meshes were cut where it had been stripped, and may have been freed: their own geometry goes back on
    if (lostSkin) for (let i = 0; i < F.bones.length; i++) { const b = F.bones[i], g = b.geometry; if (g !== F.geos[i]) { b.geometry = F.geos[i]; if (g) g.dispose(); } }
    if (husk) { // the husk kept the material: this frame gets one of its own, set as the old one was when new
      const old = m.mat, nm = toonMat(); putMat(F.snap.mat, nm); nm.side = F.snap.mat.side;
      root.traverse((o) => { if (o.material === old) o.material = nm; }); m.mat = nm;
    }
    yield;
    if (deadW) { m.wires = null; m.chorusWires = null; try { wireFrame(m, m.pal, m.mat); } catch (e) { report('framepool:wires', e); } yield; }
    else if (W) { W.sparkT = 1; W.hitCd = 0; W.lastFlash = 0; delete W.exT; try { wireTick(m, 0); } catch (e) { /* cosmetic */ } }
    if (lostSkin) {
      m._skinOff = false; root.updateMatrixWorld(true);
      try { yield* skinSteps(m); } catch (e) { report('framepool:skin', e); }
      yield;
      for (let i = 0; i < 400 && !planAhead(m, 0.45); i++) yield;
    } else unstrip(m);
    if (deadW || lostSkin) yield* snapshotSteps(F, !this.loading);
    F.e = null; F.state = 'free'; this.stats.recycled++;
  }
  _whole(F) { // still in one piece? (a frame broken up for wreckage, Mech.shatter, is not put back together)
    const m = F.mech; try { return m.torso.parent === m.root && m.legs.group.parent === m.root && m.arms[0].pivot.parent === m.torso && m.core.group.parent && m.head.group.parent; } catch (e) { return false; }
  }
  // hard: free what it holds. Not hard: only forget it (it has been broken up, and whoever holds the pieces frees them)
  _free(F, hard = true) {
    const m = F.mech; F.state = 'gone';
    let i = this.all.indexOf(F); if (i >= 0) this.all.splice(i, 1); const L = this._list(F.def); i = L.indexOf(F); if (i >= 0) L.splice(i, 1); i = this.jobs.indexOf(F); if (i >= 0) this.jobs.splice(i, 1);
    if (!m) return;
    delete m.dispose; m._pool = null; if (!hard) return;
    try { if (F.snap) for (const o of F.snap.nodes.list) { if (o.geometry && o !== m.blob && !(m.footBlobs || []).includes(o)) o.geometry.dispose(); if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); } if (F.geos) for (const g of F.geos) g.dispose(); m.dispose(); } catch (e) { report('framepool:free', e); }
  }
  take(e, def) {
    if (!this.ok(def)) return null;
    let F = this._list(def).find((q) => q.state === 'free' && q.theme === Theme.idx);
    if (!F && this.loading && this.all.length < FRAMES.total) { F = this._start(def); this._finish(F); if (F.state !== 'free') F = null; } // behind the loading screen: made whole, now
    if (!F) { this.stats.late++; if (!this.loading) this.want(def, 1); return null; }
    const m = F.mech; F.state = 'out'; F.e = e; this.stats.taken++;
    if (m.root.parent) m.root.parent.remove(m.root);
    if (e) { if (m.arc) e._arc = true; if (m.fullG) e._full = true; } // Enemy._pose adds these to a new frame; this one has them
    m.off = false; m._fbOff = false; m._lodS = null; m._lodW = null; lodMech(m, 0); m._lodN = this.stats.taken % 6; m.time = Math.random() * 10; m.root.visible = true;
    return m;
  }
  give(m) {
    const F = m && m._pool; if (!F) return;
    if (F.state !== 'out') { if (this.dead || F.state === 'gone') return; if (m.root.parent) m.root.parent.remove(m.root); return; }
    if (!this._whole(F)) { this._free(F, false); this.stats.lost++; Mech.prototype.dispose.call(m); return; } // broken up: freed as it always was
    if (this.dead || F.theme !== Theme.idx || !F.snap) { this._free(F); this.stats.lost++; return; }
    F.state = 'fix'; F.job = this._refit(F); this._queue(F, 4);
    if (m.root.parent) m.root.parent.remove(m.root);
  }
  // battle.js, for each arrival still counting down (s: its record): if no frame is ready for it, its clock stops just before the
  // arrival would be seen (above where its pod first appears, or just short of stepping in) until one is. Arrivals already let
  // through each have a frame spoken for. After FRAMES.wait seconds it goes anyway, and its frame is built on the spot (counted late).
  hold(s, dt) {
    if (s.go) return;
    // the roll for an elite variant is made now, while the arrival is still being announced, instead of as the hostile is built:
    // the frame it will really need can then be made ready in time. Same odds, same result (enemies.js eliteRoll).
    if (!s.rolled) { s.rolled = true; const o = s.opts || (s.opts = {}); if (ENEMY_DEFS[s.type] && ENEMY_DEFS[s.type].lo && !s.boss) { if (eliteRoll(this.g, s.type, o)) s.type = 'x_' + s.type; o.plain = true; } }
    const def = ENEMY_DEFS[s.type]; if (!this.ok(def)) { s.go = true; return; }
    const D = this.g.drops && this.g.drops.cfg, at = s.pod ? Math.max(0.72, ((D && D.fall) || 0.7) + 0.03) : 0.03;
    if (s.t > at) return;
    let ahead = this._expect.get(def) || 0; for (const q of this.g.pending) if (q !== s && q.go && !q.pre && ENEMY_DEFS[q.type] === def) ahead++; // (frames kept for an expected hostile are spoken for)
    if (this._count(def, 'free') > ahead || (s.w = (s.w || 0) + dt) > FRAMES.wait) { s.go = true; return; }
    s.t = at; if (!s.w0) { s.w0 = true; this.stats.held++; } this.want(def, ahead + 1); (this._urgent || (this._urgent = new Set())).add(def);
  }
  // how many frames are held, by state (for tests and the memory check)
  count() { const o = { free: 0, out: 0, build: 0, fix: 0 }; for (const F of this.all) o[F.state] = (o[F.state] || 0) + 1; return o; }
  _step(F) { // one stage of a frame's build or refit; false when it is finished (or has failed)
    if (!F.job) return false; // finished (or dropped) already: a stale slice job asking again
    const t0 = performance.now();
    let done = true; try { done = F.job.next().done; } catch (e) { report('framepool:' + F.state + ':' + F.key, e); this._free(F); return false; }
    if (!this.loading) { const d = performance.now() - t0; if (d > this.stats.worstMs) this.stats.worstMs = +d.toFixed(1); }
    if (done) F.job = null; return !done;
  }
  _finish(F) { while (F.job && this._step(F)) { /* all of it */ } const i = this.jobs.indexOf(F); if (i >= 0) this.jobs.splice(i, 1); }
  // Behind the loading screen. A generator, so a loader that yields to the browser can run it a frame at a time; run() does it all.
  *prebuildSteps() {
    const g = this.g, tier = g.tier || 0;
    const need = missionNeeds(g);
    if (g.roster) for (const t of g.roster) { const d = ENEMY_DEFS[t]; if (d && d.lo && !need.has(t)) need.set(t, 1); } // every kind the mission can bring on has one made (and so warmed) before play
    for (const [t, n] of need) { const d = ENEMY_DEFS[t]; if ((d.boss || d.mini) && this._count(d, 'out') > 0) continue; /* there is one of it, and it is already standing at its post */ this.want(t, Math.min(FRAMES.perType, n + (d.boss || d.mini ? 0 : FRAMES.spare))); }
    { const mo = g.mission && g.mission.obj; if (mo && mo.type === 'giraffe') this.keep('holo'); } // its holo frames stay for the whole fight (holos.js)
    if (g.allies && g.allies.stock) { try { g.allies.stock(this); } catch (e) { report('framepool:allies', e); } } // the wingmate and called-in allies
    { const pl = g.player, hasDecoy = pl && ((pl.hasBk && pl.hasBk('decoy')) || (pl.pilot && (pl.pilot.id === 'p_giraffe' || pl.pilot.sk === 'decoy')));
      if (hasDecoy && g.app && g.app.save) { try { this.stock('decoy', g.app.save.loadout, { A: 0x2ee6ff, B: 0x9af4ff, M: 0x2aa8c8, L: 0x9af4ff, K: 0x1a8aa8, G: 0xffffff }, { mat: holoMat(1.5), noWires: true, noShadow: true }, 1); } catch (e) { report('framepool:decoy', e); } } }
    const totalJobs = Math.max(1, this.jobs.length);
    let doneJobs = 0;
    while (this.jobs.length) {
      const F = this.jobs[0];
      while (F.job && this._step(F)) yield doneJobs / totalJobs;
      const i = this.jobs.indexOf(F);
      if (i >= 0) this.jobs.splice(i, 1);
      doneJobs++;
      yield doneJobs / totalJobs;
    }
    // pods for the small machines that are not frames (they are not pooled: building one is a few milliseconds), and the supply pod
    const D = g.drops;
    if (D && D.primeIn) { for (const t of g.roster || []) { const d = ENEMY_DEFS[t]; if (!d || d.lo || d.fly || d.holo || d.vehicle || d.swarm) continue; D.primeIn(d.radius || 1, 'frame', true); } D.prime(0.8, 1.1, 'supply', 4); }
  }
  prebuild() { const t0 = performance.now(); for (const k of this.prebuildSteps()) { /* all of it */ } this.stats.prebuildMs = Math.round(performance.now() - t0); }
  tick() {
    if (this.dead) return;
    const g = this.g;
    if (this.loading) { this.loading = false; if (this.park.parent) this.park.parent.remove(this.park); for (const F of this.jobs.slice()) { const i = this.jobs.indexOf(F); this.jobs.splice(i, 1); this._queue(F, 3); } } // play has begun: whatever was still being made carries on a slice per frame
    if (g.state === 'won' || g.state === 'lost') return;
    // arrivals that are announced but not yet here: their frames are made while the announcement runs
    const waysRuns = g.ways && g.ways.runs;
    if (g.pending.length || (g.director && g.director.queue.length) || (waysRuns && waysRuns.length) || this._expect.size) {
      const n = this._need || (this._need = new Map()); n.clear();
      for (const [d, c] of this._expect) n.set(d, c);
      for (const s of g.pending) if (!s.pre) { const d = ENEMY_DEFS[s.type]; if (d && d.lo) n.set(d, (n.get(d) || 0) + 1); }
      if (g.director) for (const q of g.director.queue) { const d = ENEMY_DEFS[q.type]; if (d && d.lo) n.set(d, (n.get(d) || 0) + 1); }
      if (waysRuns) for (const r of waysRuns) for (const u of r.q) if (u.state === 'wait' && !u.swarm) { const d = u.def || ENEMY_DEFS[u.type]; if (d && d.lo) n.set(d, (n.get(d) || 0) + 1); }
      for (const [d, c] of n) this.want(d, c);
    }
    // an arrival is being held for its frame (hold, below): the frames of its kind still being made get a little more of this frame
    // than the shared allowance, in the same small steps, so the arrival is not held longer than it must be
    if (this._urgent && this._urgent.size) {
      const t0 = performance.now();
      for (const F of this.jobs) { if ((F.state !== 'build' && F.state !== 'fix') || !this._urgent.has(F.def)) continue; while (F.job && performance.now() - t0 < FRAMES.rush && this._step(F)) { /* a step at a time */ } if (performance.now() - t0 >= FRAMES.rush) break; }
      this._urgent.clear();
    }
    // frames whose hostile is gone but which were never handed back (the war layer's remains take what they need and let go)
    if (((this._pollN = (this._pollN || 0) + 1) & 15) === 0) for (const F of this.all) {
      if (F.state !== 'out' || !F.e || F.e.alive || F.mech.root.parent) continue;
      if (F.theme !== Theme.idx || !this._whole(F)) { this._free(F, false); this.stats.lost++; break; }
      F.state = 'fix'; F.job = this._refit(F); this._queue(F, 4);
    }
  }
  dispose() {
    this.dead = true;
    for (const F of this.all.slice()) { if (F.state === 'out') { const m = F.mech; delete m.dispose; m._pool = null; F.state = 'gone'; if (F.geos) for (const g of F.geos) g.dispose(); continue; } this._free(F); } // (frames on the field are freed by their hostiles, as before)
    this.all.length = 0; this.by.clear(); this.jobs.length = 0;
    if (this.park.parent) this.park.parent.remove(this.park);
  }
}
