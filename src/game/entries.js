// @ts-check
// Entrances: how hostiles come into a fight. Nothing is ever just there.
//
// Every hostile that becomes active has come in by an ENTRY METHOD: a registered, announced, staged way on to the field
// (a pod from the sky, a dropship pass, a door that rolls up, a carrier that brakes and drops its ramp...). This file is the
// registry of methods, the chooser that picks one for a group by the place and the variety rules, the announcement, the
// runner that plays a method's staged sequence, and the guarantee: every hostile carries `e.entry = { id, t }`, and
// `stats.none` counts any that became active without one (tests/entries.browser.mjs fails on it).
//
// battle.spawnGroup(list, opts) hands every group here (launch). A unit waits as an ordinary record in battle.pending
// (so the frame budget, the frame pool and the objectives all count it, as they always did) with its clock stopped until its
// method releases it; then battle.js builds it from the frame pool exactly as before and calls arrived().
//
//   registerEntry({ id, kinds, near, staple, cost, leadK, text, sites, fits, plan, tick, busy, end })   see the notes below
//   game.entries.launch(list, opts)          a group: [[type, n], ...]; opts as for spawnGroup, plus entry (force a method id),
//                                            site ({ x, z, ... } for it), lead, on(e) (called as each hostile is built), form
//   game.entries.solo(type, opts, on)        one hostile through the same door (the director's newcomer)
//   game.entries.stamp(e, id)                for a hostile that is not built from battle.pending (a berth, a vehicle's crew)
//   game.entries.stats                       { by: { id: n }, launched, denied, fallback, none, noneTypes }
//
// A METHOD (registerEntry):
//   id        unique name ('pod', 'dropship', 'door', 'carrier', ...)
//   kinds     which kinds of unit it can bring: any of 'ground' (default), 'fly', 'holo', 'vehicle'
//   near      true if it can bring a group called to a spot (opts.near: a boss's summons, an escort); default false
//   staple    true for the plain default (the pod): the no-twice-running rule only leans on it instead of ruling it out
//   cost      rarity: its score is divided by this (default 1)
//   leadK     multiplier on the announcement time (default 1)
//   text      { say: [market, war], big: [market, war] } (data/entries.js ENTRY_TEXT[id] is used when this is left out)
//   sites(game, group, near)   -> [{ x, z, ... }] where it could happen now (doors, gateways, water's edge, a parked van), or
//             null/undefined for "anywhere": the chooser then offers points it has found by the rules. A site is where the
//             units become ACTIVE (where they step out), not where a vehicle starts from. Extra fields are yours.
//   fits(place, group, game)   -> 0..1, how well it suits. place: { x, z, dist (to the player), seen (on screen), sx, sy (where on the screen,
//             -1..1, up is +: something that hangs high over its site wants sy below about 0.2), open (0..1),
//             indoor (inside a building), under (below a deck), high (ground height), district, site }.
//             group: { kind, units, n, weight, threat (0..1), big, near, heavy, small, elite, roles: { front, ranged, support }, opts }
//   plan(group, site, ctx)     -> { steps: [{ at, run(ctx) }], marks: [{ x, z, r }], lead } (or just the steps array).
//             `at` is seconds from the start of the announcement. `lead` (optional) overrides the announcement time the
//             core worked out from the threat (ctx.lead). Nothing may appear before the lead: release() enforces it.
//             Return null to decline (the chooser falls back to the default drop).
//   tick(seq, dt, ctx)         optional, every frame while the sequence runs (animate a shutter, a craft, a ramp)
//   busy(seq)                  optional: true while props are still finishing after the last unit is out
//   end(seq, why, ctx)         optional: put props away. why: 'done' | 'over' (mission ended) | 'failed'
//
// ctx (one per running sequence; ctx.seq.data is the method's own scratch):
//   ctx.g, ctx.seq, ctx.war, ctx.lead, ctx.units (still waiting), ctx.stagger (seconds between units for this threat)
//   ctx.release(unit, x, z, o)  put a unit on the field. o.how: 'pod' (comes down in a pod and unfolds; o.fall, o.heavy, o.from,
//                               o.canopy), 'walk' (steps out from o.from = { x, z } in the pose o.via: 'door' | 'tram' | 'tunnel'),
//                               'place' (just stands there: the method stages it itself in o.on(e)). o.delay, o.exposed (seconds
//                               of arrival protection, arrival.js; default ENTRY.exposed), o.hurt (arrives with this share of its hull), o.stun.
//   ctx.deny(unit)              counterplay: this unit never arrives (its record leaves the fight; objectives stop waiting for it)
//   ctx.fail(why)               the source is gone: whoever is still waiting comes by the default drop instead
//   ctx.mark(x, z, r, T)        ground mark; ctx.ping(x, z, big) minimap ping; ctx.say(pair, x, z) float line; ctx.sound(name, x, z, o)
//   ctx.spot(x, z, r0, r1)      a standable point near (x, z), kept clear of the player; ctx.slots(units, x, z, facing) formation
//                               points, front first; ctx.target({ x, z, y, radius, hp, onDown }) something overhead that can be shot
import * as THREE from 'three';
import { ENEMY_DEFS } from './enemies.js';
import { ENTRY, ENTRY_TEXT, ENTRY_SIGNATURE } from '../data/entries.js';
import { report } from '../core/report.js';
import { tx, Theme } from '../core/theme.js';
import { clamp, lerp, rand } from '../core/util.js';
import { control } from './control.js';
import { STOW } from '../mech/stow.js';

const METHODS = new Map();
export function registerEntry(m) {
  if (!m || !m.id || typeof m.plan !== 'function') throw new Error('registerEntry: a method needs an id and a plan()');
  m.kinds = m.kinds || ['ground']; m.cost = m.cost || 1; m.leadK = m.leadK || 1;
  if (!m.fits) m.fits = () => 1;
  METHODS.set(m.id, m); return m;
}
export const entryMethod = (id) => METHODS.get(id) || null;
export const entryMethods = () => [...METHODS.values()];

const hyp = Math.hypot;
const FRONT = /^(grunt|flak|heavy|shield|flamer|charger|bulwark|brute|ram)/, SUPPORT = /^(medic|carrier|banner|jammer|spotter|handler|relay)/;
export const kindOf = (def) => (def.vehicle ? 'vehicle' : def.holo ? 'holo' : def.fly ? 'fly' : 'ground');
export const roleOf = (def) => { const a = String(def.ai || ''); return FRONT.test(a) ? 'front' : SUPPORT.test(a) ? 'support' : a === 'swarm' || def.swarm ? 'swarm' : /sniper|artillery|mortar|bomber|siege|lob/.test(a) ? 'ranged' : 'front'; };
export const isSmall = (type, def) => !!def.swarm || (def.radius || 1) < 0.75 || /^(drone|roller|turret|a_spot|a_lull|a_mine)$/.test(type);
export const rankOf = (type, def) => (def.swarm ? 'swarm' : def.boss ? 'boss' : /^x_|^elite$|^warden$/.test(type) ? 'elite' : 'frame');
export const tierOf = (type, def) => (isSmall(type, def) ? 'light' : (def.radius || 1) >= ENTRY.pod.heavyAt || def.boss || /^x_|^elite$|^warden$/.test(type) ? 'heavy' : 'frame');
const _v = new THREE.Vector3();

// One hostile of a group on its way in. `type` reads the record, as the frame pool may roll it into its elite variant while it
// waits. (A class getter, not a per-unit defineProperty: V8 keeps a per-object accessor in the shared hidden class, and that
// held the first unit, its hostile and so the whole first battle for as long as the page lived.)
class Unit {
  constructor(rec, def, kind, role, small) { this.rec = rec; this.def = def; this.kind = kind; this.role = role; this.small = small; this.swarm = !!def.swarm; this.state = 'wait'; this.e = null; }
  get type() { return this.rec.type; }
}

// Something overhead that can be shot (a dropship, a hamper on a balloon): it stands in battle.structures as a hostile target.
class SkyTarget {
  constructor(game, o) { this.game = game; this.team = 1; this.kind = 'entry'; this.alive = true; this.untargetable = false; /** @type {any} */ this.seq = null; this.x = o.x; this.z = o.z; this.y = o.y || 0; this.radius = o.radius || 2; this.hp = this.maxHp = o.hp || 100; this.onDown = o.onDown; this.flash = 0; this.sky = true; }
  takeDamage(d, info = {}) { if (!this.alive || this.untargetable) return 0; d = Math.min(d, this.hp); this.hp -= d; this.flash = 1; const fx = this.game.fx; if (d > 0 && fx) { if (this.game.horror) fx.sparks(this.x, this.y + 0.5, this.z, 2, 0xffd27a, 6); else fx._confetti(this.x, this.y + 0.5, this.z, 2, 4); } if (this.hp <= 0) this.die(false); return d; }
  die(silent) { if (!this.alive) return; this.alive = false; if (!silent && this.onDown) { try { this.onDown(this); } catch (e) { report('entries:targetDown', e); } } }
  update() { /* moved by whoever owns it */ }
  dispose() { this.alive = false; }
}

export class Entries {
  constructor(game) {
    this.g = game; /** @type {any[]} */ this.jobs = []; this._open = new Map(); /** @type {any[]} */ this.seqs = []; /** @type {string[]} */ this.hist = []; this.n = 0; /** @type {any[]} */ this.exp = []; /** @type {any[]} */ this.targets = []; /** @type {any[]} */ this.parked = []; this.scanT = 0.3; this.sayT = 0;
    /** @type {any} */
    this.stats = { by: {}, launched: 0, denied: 0, fallback: 0, none: 0, noneTypes: [], seen: 0, sited: 0, shot: 0, lz: 0, woke: 0 };
    this.sig = (game.mission && ENTRY_SIGNATURE[game.mission.id]) || [];
    for (const m of METHODS.values()) if (m.setup) { try { m.setup(game, this); } catch (e) { report('entries:setup:' + m.id, e); } } // props made behind the loading screen (they are in the scene when the warm-up runs)
    this._park();
  }
  get war() { return Theme.idx === 1; }

  // ------------------------------------------------------------------ the guarantee
  stamp(e, id, seq) { if (!e) return; const first = !e.entry; e.entry = { id, t: this.g.time || 0, n: seq ? seq.n : 0 }; if (first) this.stats.by[id] = (this.stats.by[id] || 0) + 1; }
  // battle.js, as a pending record becomes a hostile (e: the Enemy, a swarm body or a vehicle)
  arrived(e, rec) {
    if (!e) return;
    let id = rec.entry;
    if (!id) id = rec.pod ? 'pod' : rec.via ? rec.via : rec.opts && rec.opts.range ? 'range' : rec.opts && rec.opts.handler ? 'shell' : rec.opts && rec.opts.born ? rec.opts.born : null;
    if (!id) { this._none(e, rec.type); return; }
    this.stamp(e, id, rec.seq);
    const u = rec.unit; if (u) { u.e = e; u.state = 'in'; }
    if (rec.hurt && e.hp) e.hp = Math.max(1, e.hp * rec.hurt);
    if (rec.stun) { try { control(e, 'stun', rec.stun); } catch (err) { report('entries:stun', err); } }
    if (rec.exposed > 0 && !rec.pod) { e.unfoldMul = STOW.vulnerable; this.exp.push({ e, t: rec.exposed }); }
    if (rec.on) { try { rec.on(e, rec); } catch (err) { report('entries:on', err); } }
    const px = this.g.px; if (px && px.camera) { _v.set(e.x, 1, e.z).project(px.camera); this.stats.sited++; if (Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1) this.stats.seen++; }
  }
  _none(e, type) { if (e.entry) return; e.entry = { id: 'none', t: this.g.time || 0, n: 0 }; this.stats.none++; if (this.stats.noneTypes.length < 24) this.stats.noneTypes.push(type || e.rtype || e.type || '?'); this.stats.by.none = (this.stats.by.none || 0) + 1; }

  // ------------------------------------------------------------------ groups
  solo(type, opts = {}, on) { return this.launch([[type, 1]], { close: true, ...opts, on }); }
  launch(list, opts = {}) {
    const g = this.g, D = g.director;
    let room = D ? D.room() : 1e9; const by = {};
    for (const [type, count] of list) {
      const def = ENEMY_DEFS[type]; if (!def) continue;
      for (let k = 0; k < count; k++) {
        if (D) { const w = D.weight(type); if (w > 0 && room < w) { D.hold(type, opts); continue; } room -= w; } // the renderer's frame budget: whoever does not fit follows on
        const u = this._unit(type, def, opts); (by[u.kind] || (by[u.kind] = [])).push(u);
      }
    }
    // Choosing the way in (every method's sites, each place's sight lines) cost 18-42 ms when done here in one go. The units
    // are in battle.pending already, so everything counts them; the choice itself is a job done a slice per frame (_work),
    // and the entrance is announced a few frames later. Their frames are asked for now (framepool.js).
    for (const kind in by) this.jobs.push({ kind, units: by[kind], opts, it: null });
    if (g.frames && g.frames.want) { const n = {}; for (const kind in by) for (const u of by[kind]) if (u.def.lo && !u.def.holo) n[u.type] = (n[u.type] || 0) + 1; for (const t in n) { try { g.frames.want(t, n[t]); } catch (e) { report('entries:want', e); } } }
    return true;
  }
  // the chooser's share of a frame (ENTRY.choose.ms): one job at a time, a site at a time
  _work() {
    const t0 = performance.now(), ms = ENTRY.choose.ms;
    while (this.jobs.length) {
      const J = this.jobs[0]; if (!J.it) J.it = this._startGen(J.kind, J.units, J.opts);
      let done = false; try { for (;;) { if (J.it.next().done) { done = true; break; } if (performance.now() - t0 > ms) break; } } catch (e) { report('entries:start', e); this._loose(J.units); done = true; }
      if (!done) return; this.jobs.shift();
      if (performance.now() - t0 > ms) return;
    }
  }
  // (for a caller that must have the entrance running before it returns: a test, a scripted set-piece behind a cut)
  flush() { const ms = ENTRY.choose.ms; ENTRY.choose.ms = 1e9; try { this._work(); } finally { ENTRY.choose.ms = ms; } }
  _unit(type, def, opts) {
    const g = this.g, o = {};
    if (opts.squad !== undefined) o.squad = opts.squad; if (opts.noSquad) o.noSquad = true; if (opts.mod) o.mod = opts.mod; if (opts.noMod) o.noMod = true; if (opts.soft) o.soft = true; if (opts.called) o.called = opts.called; // tactics.js / modifiers.js / miniboss.js read these
    if (opts.goalShare && g.convoy && !def.fly && Math.random() < opts.goalShare) { o.goal = g.convoy; o.soft = true; }
    if (opts.unit) Object.assign(o, opts.unit);
    const rec = { t: 1e6, type, x: g.player.x, z: g.player.z, opts: o, staged: true };
    const u = new Unit(rec, def, kindOf(def), roleOf(def), isSmall(type, def));
    rec.unit = u; if (opts.on) rec.on = opts.on;
    g.pending.push(rec);
    return u;
  }
  _group(kind, units, opts) {
    let weight = 0, heavy = 0, small = 0, elite = 0; const roles = { front: 0, ranged: 0, support: 0, swarm: 0 }, D = this.g.director;
    for (const u of units) { weight += D ? D.weight(u.type) : 1; if (u.small) small++; else if (tierOf(u.type, u.def) === 'heavy') heavy++; if (/^x_|^elite$|^warden$/.test(u.type) || u.def.elite) elite++; roles[u.role] = (roles[u.role] || 0) + 1; }
    const T = ENTRY.threat, threat = clamp(weight / T.weight + elite * T.elite + (opts.big ? T.big : 0), 0, 1);
    return { kind, units, n: units.length, weight, threat, big: !!opts.big, near: opts.near || null, heavy, small, elite, roles, opts };
  }

  // ------------------------------------------------------------------ the place, and the rules about where
  place(x, z, site) {
    if (site && site._P) return site._P;
    const g = this.g, W = g.world, pl = g.player, px = g.px, S = g.structs, O = ENTRY.open;
    // openness is the costly part (eight sight lines): kept per 2-unit cell for the mission, so a spot is measured once
    const key = Math.round(x / 2) * 4096 + Math.round(z / 2); let clear = this._open.get(key);
    if (clear === undefined) { clear = 0; for (let i = 0; i < O.rays; i++) { const a = i / O.rays * 6.283; if (W.los(x, z, x + Math.cos(a) * O.reach, z + Math.sin(a) * O.reach)) clear++; } this._open.set(key, clear); }
    let seen = false, sx = 0, sy = 0; if (px && px.camera) { _v.set(x, 1, z).project(px.camera); sx = _v.x; sy = _v.y; seen = Math.abs(sx) < 0.8 && sy > -0.6 && sy < 0.74; } // (the HUD covers the bottom edge)
    let indoor = false, under = false, high = 0;
    try { indoor = !!(S && S.buildingAt && S.buildingAt(x, z)); under = !!(S && S.under && S.under(x, z, 0)); high = (W.heightAt && W.heightAt(x, z)) || 0; } catch (e) { /* a level without structures */ }
    const P = { x, z, dist: hyp(x - pl.x, z - pl.z), seen, sx, sy, open: clear / O.rays, indoor, under, high, district: W.districtAt ? W.districtAt(x, z) : null, site: site || null };
    if (site) site._P = P;
    return P;
  }
  // may a hostile become active here? (never on top of the player, never in its dash path, never somewhere unreachable)
  ok(x, z, group, near) {
    const g = this.g, W = g.world, pl = g.player;
    if (!W.inside(x, z)) return false;
    const fly = group && group.kind === 'fly';
    if (!fly && W.reachable && !W.reachable(x, z, pl.x, pl.z)) return false;
    const d = hyp(x - pl.x, z - pl.z);
    if (d < (near ? ENTRY.clear + 1.5 : ENTRY.minDist) || (!near && d > ENTRY.maxDist)) return false;
    return !this.inDash(x, z, d);
  }
  inDash(x, z, d) {
    const pl = this.g.player, sp = hyp(pl.vx || 0, pl.vz || 0); if (sp < 2.5) return false;
    if (d === undefined) d = hyp(x - pl.x, z - pl.z);
    if (d > ENTRY.dash.reach) return false;
    return ((x - pl.x) * pl.vx + (z - pl.z) * pl.vz) / (d * sp || 1) > Math.cos(ENTRY.dash.half);
  }
  // points for a method that can happen anywhere: in the middle distance, reachable, on the screen when there is one
  _points(group, near) {
    const g = this.g, W = g.world, pl = g.player, out = [];
    if (near) { const r = near.radius || 0; for (let i = 0; i < 7; i++) { const p = W.freePoint(near.x, near.z, r + 2.5, r + 7); if (this.ok(p.x, p.z, group, true) || i === 6) out.push({ x: p.x, z: p.z }); } return out; }
    const goal = g.director && g.director._goal ? g.director._goal() : null, ga = goal ? Math.atan2(goal.z - pl.z, goal.x - pl.x) : rand(6.283);
    for (let i = 0; i < ENTRY.tries; i++) {
      const a = i < ENTRY.tries / 2 ? ga + rand(-1.2, 1.2) : rand(6.283), d = i % 3 === 2 ? rand(ENTRY.band[1], ENTRY.maxDist - 3) : rand(ENTRY.band[0], ENTRY.band[1]); // half of them ahead of the player, toward where it is going
      const p = W.freePoint(pl.x + Math.cos(a) * d, pl.z + Math.sin(a) * d, 0, 3);
      if (this.ok(p.x, p.z, group, false)) out.push({ x: p.x, z: p.z });
    }
    if (!out.length) { // a cramped spot: the old stand-by, somewhere reachable out past the minimum distance
      const p = W.spawnPoint(pl.x, pl.z, ENTRY.minDist + 2, ENTRY.band[1]); out.push({ x: p.x, z: p.z });
    }
    return out;
  }
  spot(x, z, r0 = 0, r1 = 2.5) {
    const g = this.g, W = g.world, pl = g.player; let p = W.freePoint(x, z, r0, r1);
    for (let i = 0; i < 5 && hyp(p.x - pl.x, p.z - pl.z) < ENTRY.clear; i++) { const d = hyp(x - pl.x, z - pl.z) || 1; p = W.freePoint(x + (x - pl.x) / d * (2 + i * 1.5), z + (z - pl.z) / d * (2 + i * 1.5), 0, 2 + i); }
    return p;
  }
  // Formation points round (x, z), facing `facing` (radians, atan2(dx, dz) toward the player by default): the front row
  // nearest the player, ranged behind, support last. Returns [{ u, x, z, row }] in arrival order: front first.
  slots(units, x, z, facing) {
    const g = this.g, pl = g.player, P = ENTRY.pod, f = facing ?? Math.atan2(pl.x - x, pl.z - z), fx = Math.sin(f), fz = Math.cos(f), rx = fz, rz = -fx;
    /** @type {any[][]} */
    const rows = [[], [], []]; for (const u of units) rows[u.role === 'front' ? 0 : u.role === 'support' ? 2 : 1].push(u);
    if (!rows[0].length && rows[1].length) { rows[0] = rows[1]; rows[1] = []; }
    const out = []; let cluster = null, cn = 0;
    for (let r = 0; r < 3; r++) {
      const R = rows[r]; let k = 0;
      for (const u of R) {
        if (u.swarm) { // the small bots share light pods: a few to a point
          if (!cluster || cn >= P.swarmPer) { const lat = ((k % 2 ? 1 : -1) * Math.ceil(k / 2)) * P.gap, p = this.spot(x + rx * lat - fx * r * P.back, z + rz * lat - fz * r * P.back, 0, 1.6); cluster = p; cn = 0; k++; }
          out.push({ u, x: cluster.x + rand(-0.7, 0.7), z: cluster.z + rand(-0.7, 0.7), row: r, shared: cn++ > 0 }); continue;
        }
        const lat = ((k % 2 ? 1 : -1) * Math.ceil(k / 2)) * P.gap + (R.length % 2 ? 0 : P.gap / 2), p = this.spot(x + rx * lat - fx * r * P.back, z + rz * lat - fz * r * P.back, 0, 1.4); k++;
        out.push({ u, x: p.x, z: p.z, row: r, shared: false });
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ the chooser
  _variety(m, near) {
    const V = ENTRY.variety; let k = 1;
    if (!near) { if (m.id === this.hist[0]) k *= m.staple ? Math.sqrt(V.recent) : V.again; else if (m.id === this.hist[1]) k *= m.staple ? 1 : V.recent; } // no method twice running (the plain drop is only leaned on)
    if (this.sig.includes(m.id)) k *= V.signature;
    return k;
  }
  choose(group, opts = {}) { const it = this._choose(group, opts); for (;;) { const r = it.next(); if (r.done) return r.value; } } // all at once (costly: see launch)
  *_choose(group, opts = {}) {
    const g = this.g, near = opts.near || null, V = ENTRY.variety;
    const forced = opts.entry && METHODS.get(opts.entry);
    let any = null, best = null, bs = 0;
    const offer = (m, s) => {
      if (!s) return;
      if (!s.fixed && !this.ok(s.x, s.z, group, !!near || !!s.near)) return;
      const P = this.place(s.x, s.z, s); let f = 0; try { f = m.fits(P, group, g); } catch (e) { report('entries:fits:' + m.id, e); }
      if (!(f > 0)) return;
      const band = P.dist >= ENTRY.band[0] && P.dist <= ENTRY.band[1] ? 1 : 0.6;
      const sc = f * (P.seen ? ENTRY.seenK : 1) * band * this._variety(m, near) / m.cost * (1 - V.jitter / 2 + rand(V.jitter));
      if (sc > bs) { bs = sc; best = { m, site: s }; }
    };
    for (const m of forced ? [forced] : METHODS.values()) {
      if (!m.kinds.includes(group.kind)) continue;
      if (near && !m.near && m !== forced) continue;
      let sites = null; try { sites = m.sites ? m.sites(g, group, near) : null; } catch (e) { report('entries:sites:' + m.id, e); continue; }
      if (forced && opts.site) sites = [{ fixed: true, ...opts.site }];
      yield;
      if (!sites) { sites = any || (any = this._points(group, near)); yield; }
      if (sites.length > ENTRY.sitesMax && !near) { // a method with many mouths on the level: only the few best placed for the player are weighed
        const pl = g.player, mid = (ENTRY.band[0] + ENTRY.band[1]) / 2; for (const s of sites) s._d = Math.abs(hyp(s.x - pl.x, s.z - pl.z) - mid);
        sites = sites.slice().sort((a, b) => a._d - b._d).slice(0, ENTRY.sitesMax); yield;
      }
      for (const s of sites) { offer(m, s); yield; }
    }
    if (!best && forced) return yield* this._choose(group, { ...opts, entry: null, site: null });
    if (!best) { // nothing fits anywhere by the rules: the default for this kind, at the least bad point there is
      const m = METHODS.get(group.kind === 'ground' ? 'pod' : group.kind === 'fly' ? 'swoop' : group.kind === 'holo' ? 'project' : 'drive') || METHODS.get('pod');
      const pts = any || this._points(group, near); best = { m, site: pts[0] };
    }
    return best;
  }

  *_startGen(kind, units, opts) {
    const g = this.g; units = units.filter((u) => u.state === 'wait' && g.pending.includes(u.rec)); if (!units.length) return; // (the fight ended, or the budget moved them on, before their turn)
    const group = this._group(kind, units, opts);
    /** @type {any} */ let seq = null;
    let pick = yield* this._choose(group, opts), plan = null;
    yield;
    for (let turn = 0; turn < 2 && !plan; turn++) {
      const m = pick.m;
      seq = { n: ++this.n, m, id: m.id, site: pick.site, group, units, t: 0, opts, big: group.big, data: {}, si: 0, steps: [], marks: null, state: 'run', text: m.text || ENTRY_TEXT[m.id] || ENTRY_TEXT.pod };
      seq.lead = opts.lead ?? lerp(ENTRY.lead[0], ENTRY.lead[1], group.threat) * m.leadK;
      seq.ctx = this._ctx(seq);
      try { plan = m.plan(group, pick.site, seq.ctx); } catch (e) { report('entries:plan:' + m.id, e); plan = null; }
      if (!plan) { const pod = METHODS.get('pod'); if (!pod || m === pod) break; pick = { m: pod, site: pick.site && this.ok(pick.site.x, pick.site.z, group, !!opts.near) ? pick.site : this._points(group, opts.near)[0] }; }
    }
    if (!plan || !seq) { this._loose(units); return; }
    seq.steps = (Array.isArray(plan) ? plan : plan.steps || []).slice().sort((a, b) => a.at - b.at);
    if (!Array.isArray(plan)) { if (plan.lead !== undefined) seq.lead = plan.lead; seq.marks = plan.marks || null; if (plan.text) seq.text = plan.text; }
    seq.ctx.lead = seq.lead;
    for (const u of units) { u.rec.seq = seq; u.rec.entry = seq.id; }
    if (!opts.near) { this.hist.unshift(seq.id); this.hist.length = Math.min(this.hist.length, 3); }
    this.stats.launched++;
    this._announce(seq);
    this.seqs.push(seq);
  }
  // announced before it happens: a ground mark where each will land or step out, a sound, a minimap ping, a line
  _announce(seq) {
    const g = this.g, s = seq.site, col = this.war ? 0xff4030 : 0xff8ab8;
    const marks = seq.marks || (s ? [{ x: s.x, z: s.z, r: 1.6 + Math.sqrt(seq.units.length) }] : []);
    for (const k of marks) g.fx.telegraph(k.x, k.z, k.r || 1.5, (k.T ?? seq.lead) + (k.after || 0), k.color || col);
    if (s && g.pings) g.pings.push({ x: s.x, z: s.z, t: 0, T: seq.lead + 2.5, big: seq.big });
    if (g.director && g.director.stats) g.director.stats.entry[seq.id] = (g.director.stats.entry[seq.id] || 0) + 1;
    const T = seq.text;
    if (seq.big) { if (T.big) g.banner(T.big, 'warn', 2.4); g.audio.play('warn2', { vol: 0.7 }); }
    else { g.audio.play(seq.group.threat > 0.5 ? 'warn1' : 'spawn', { vol: seq.group.threat > 0.5 ? 0.5 : 0.8 }); if (this.sayT <= 0 && T.say && !seq.opts.near) { this.sayT = ENTRY.sayEvery; const pl = g.player; g.floatText(pl.x, 4.6, pl.z, tx(T.say), g.horror ? 'grim' : 'cozy'); } }
  }

  _ctx(seq) {
    const E = this, g = this.g;
    return {
      g, seq, lead: seq.lead, get war() { return E.war; }, get units() { return seq.units.filter((u) => u.state === 'wait'); },
      stagger: lerp(ENTRY.stagger[0], ENTRY.stagger[1], seq.group.threat),
      release: (u, x, z, o) => E.release(seq, u, x, z, o), deny: (u) => E.deny(seq, u), fail: (why) => E.fail(seq, why),
      mark: (x, z, r = 1.5, T = 1, color) => g.fx.telegraph(x, z, r, T, color || (E.war ? 0xff4030 : 0xff8ab8)),
      ping: (x, z, big) => { if (g.pings) g.pings.push({ x, z, t: 0, T: 3.5, big: !!big }); },
      say: (pair, x, z) => g.floatText(x ?? g.player.x, 4.2, z ?? g.player.z, tx(pair), g.horror ? 'grim' : 'cozy'),
      sound: (name, x, z, o) => (x === undefined ? g.audio.play(name, o) : g.audio.playAt(name, x, z, o)),
      spot: (x, z, r0, r1) => E.spot(x, z, r0, r1), slots: (units, x, z, facing) => E.slots(units, x, z, facing),
      target: (o) => E.target(seq, o),
    };
  }
  target(seq, o) { const t = new SkyTarget(this.g, o); t.seq = seq; this.g.structures.push(t); this.targets.push(t); return t; }
  _untarget(t) { t.alive = false; let i = this.g.structures.indexOf(t); if (i >= 0) this.g.structures.splice(i, 1); i = this.targets.indexOf(t); if (i >= 0) this.targets.splice(i, 1); }

  // ------------------------------------------------------------------ on to the field
  release(seq, u, x, z, o = {}) {
    if (!u || u.state !== 'wait') return null;
    const g = this.g, rec = u.rec, pl = g.player, how = o.how || 'pod', def = ENEMY_DEFS[rec.type] || u.def;
    if (!g.pending.includes(rec)) { u.state = 'gone'; return null; } // the mission ended, or the frame budget sent it to the queue
    let t = Math.max(o.delay ?? 0.05, seq.lead - seq.t); // nothing appears before its announcement has run
    const flies = !!def.fly, pod = how === 'pod' && g.drops && !flies && !def.holo && !def.vehicle;
    if (!pod && !seq.opts.near && hyp(x - pl.x, z - pl.z) < ENTRY.clear) { const p = this.spot(x, z, 1, 3); x = p.x; z = p.z; } // never on top of the player (a pod's landing is marked: it stays where it was announced)
    rec.x = x; rec.z = z; rec.staged = false; rec.entry = o.id || seq.id;
    if (o.on) { const a = rec.on, b = o.on; rec.on = a ? (e, r) => { a(e, r); b(e, r); } : b; }
    if (o.hurt) rec.hurt = o.hurt; if (o.stun) rec.stun = o.stun;
    if (pod) {
      const tier = o.tier || tierOf(rec.type, def), P = ENTRY.pod[tier] || ENTRY.pod.frame, fall = o.fall ?? P.fall;
      t = Math.max(t, fall + 0.06);
      if (!o.shared) { try { rec.pod = !!g.drops.incoming(rec, def.radius || 1, rankOf(rec.type, def), u.small, { fall, heavy: tier === 'heavy' && !u.small, from: o.from, canopy: o.canopy, sway: o.sway, mark: (def.radius || 1) + P.mark }); } catch (e) { report('entries:pod', e); } }
      if (!o.quiet && !o.shared) { const col = this.war ? 0xff4030 : 0xff8ab8, r = (def.radius || 1) + P.mark; g.fx.telegraph(x, z, r, t, col); if (tier === 'heavy' && !u.small) g.fx.telegraph(x, z, r + 1.1, t, col); } // its own circle, for as long as it is on the way; a heavy pod gets a second ring
    } else {
      rec.opts.noDrop = true; // it stands where its method puts it (the half-second fall from nowhere was the old stand-in for an entrance)
      if (how === 'walk') { rec.via = o.via || 'door'; const f = o.from || seq.site || rec; rec.ex = f.x; rec.ez = f.z; }
      rec.exposed = o.exposed ?? ENTRY.exposed;
    }
    rec.t = t; u.state = 'out';
    return rec;
  }
  // A boss fight has begun (bosskit.js, the first moment its fight clock runs): every hostile still on its way in and not yet
  // on the field never comes. It covers waiting in a chooser's job, waiting on a sequence, and let out but still in the air
  // (its pod is taken down with a puff: drops.js drops a pod whose record has left battle.pending, and frees the frame built
  // for it). The boss's own helpers (soft) and the boss are kept. pred(rec, unit) -> true to cancel; the default is "not
  // soft, not the boss". Counted as denied, never as an arrival without an entrance. Returns how many were cancelled.
  standDown(pred) {
    const g = this.g, P = g.pending, cancel = pred || ((rec) => !(rec.opts && rec.opts.soft) && !rec.boss);
    let n = 0;
    const cut = (u) => {
      if (!u || (u.state !== 'wait' && u.state !== 'out')) return;
      const rec = u.rec, i = P.indexOf(rec); if (i < 0 || !cancel(rec, u)) return;
      if (u.state === 'out' && rec.pod && g.fx) { try { g.fx.smoke(rec.x, 6, rec.z, 4, 0.6, this.war ? 0x40444c : 0xffffff); } catch (e) { /* a puff only */ } }
      P.splice(i, 1); u.state = 'denied'; this.stats.denied++; n++;
    };
    for (const rec of P.slice()) if (rec.unit) cut(rec.unit); // (every unit of a launch is in battle.pending from the start until it is built: in a job, on a sequence, or let out and falling after its sequence has finished)
    this.stats.stoodDown = (this.stats.stoodDown || 0) + n;
    return n;
  }
  deny(seq, u) { if (!u || u.state !== 'wait') return; const P = this.g.pending, i = P.indexOf(u.rec); if (i >= 0) P.splice(i, 1); u.state = 'denied'; this.stats.denied++; }
  // the source is gone: whoever is still waiting comes down in plain pods near where they were due
  fail(seq, why) {
    const left = seq.units.filter((u) => u.state === 'wait'); if (!left.length) return;
    this.stats.fallback++; seq.failed = why || 'failed';
    const s = seq.site || this.g.player, c = this.ok(s.x, s.z, seq.group, !!seq.opts.near) ? s : this._points(seq.group, seq.opts.near)[0];
    let i = 0; for (const q of this.slots(left, c.x, c.z)) this.release(seq, q.u, q.x, q.z, { how: 'pod', delay: 1.1 + (i++) * 0.2, shared: q.shared, id: 'pod' });
  }
  _loose(units) { const s = this._points(null, null)[0]; let i = 0; for (const u of units) { if (u.state !== 'wait') continue; const p = this.spot(s.x, s.z, 0.5, 3 + i * 0.5), rec = u.rec; rec.x = p.x; rec.z = p.z; rec.t = 1.4 + i * 0.2; rec.entry = 'pod'; u.state = 'out'; try { if (this.g.drops && !u.def.fly && !u.def.holo && !u.def.vehicle) rec.pod = !!this.g.drops.incoming(rec, u.def.radius || 1, rankOf(rec.type, u.def), u.small); } catch (e) { report('entries:loose', e); } this.g.fx.telegraph(p.x, p.z, (u.def.radius || 1) + 0.5, rec.t, this.war ? 0xff4030 : 0xff8ab8); i++; } this.stats.fallback++; }

  // ------------------------------------------------------------------ sleeping garrisons: parked, packed, and a real power-up
  _park() {
    const g = this.g, D = g.director; if (!D) return;
    for (const S of D.squads) {
      if (S.kind !== 'garrison') { for (const e of S.members) this.stamp(e, 'patrol'); continue; } // a patrol is on the field from the start, walking its beat in the open
      const P = { S, awake: false, t: 0, list: /** @type {any[]} */ ([]) };
      for (const e of S.members) {
        this.stamp(e, 'dormant');
        if (e.mech && g.drops && g.drops.park && !e.def.fly) { try { if (g.drops.park(e)) { e.idleT = 1e9; P.list.push(e); } } catch (err) { report('entries:park', err); } } // (idleT: a packed frame does not shuffle about its post)
      }
      this.parked.push(P);
    }
  }
  _wake(dt) {
    const g = this.g, K = ENTRY.dormant;
    for (let i = this.parked.length - 1; i >= 0; i--) {
      const P = this.parked[i], S = P.S;
      if (S.cleared) { this.parked.splice(i, 1); continue; }
      if (!P.awake) { if (S.asleep && !S.returning) { if (S.wantWake !== P.want) { P.want = !!S.wantWake; for (const e of P.list) if (e.alive) g.drops.parkLamp(e, P.want ? K.lamp[1] : K.lamp[0]); } continue; } P.awake = true; P.t = 0; P.k = 0; this.stats.woke++; }
      // powering up: one after another, each held and exposed while it unfolds
      P.t += dt;
      while (P.k < P.list.length && P.t >= P.k * K.stagger) { const e = P.list[P.k++]; if (e.alive) { try { g.drops.unpark(e, K.wake); } catch (err) { report('entries:unpark', err); } e.idleT = 0; } }
      if (P.k >= P.list.length) this.parked.splice(i, 1);
    }
  }

  // ------------------------------------------------------------------ per frame
  update(dt) {
    const g = this.g; if (this.sayT > 0) this.sayT -= dt;
    if (this.jobs.length) this._work();
    for (let i = this.seqs.length - 1; i >= 0; i--) {
      const seq = this.seqs[i], m = seq.m; seq.t += dt;
      let waiting = 0;
      for (const u of seq.units) if (u.state === 'wait') { if (g.pending.includes(u.rec)) waiting++; else u.state = 'gone'; } // the mission ended, or the frame budget moved it to the queue
      if (g.state === 'play' || g.state === 'intro' || g.state === 'flyin') {
        while (seq.si < seq.steps.length && seq.steps[seq.si].at <= seq.t) { const st = seq.steps[seq.si++]; try { st.run(seq.ctx); } catch (e) { report('entries:step:' + seq.id, e); } }
      }
      if (m.tick) { try { m.tick(seq, dt, seq.ctx); } catch (e) { report('entries:tick:' + seq.id, e); seq.broken = (seq.broken || 0) + 1; } }
      const over = g.state === 'won' || g.state === 'lost' || g.state === 'win' || g.state === 'lose';
      if (waiting && !over && (seq.broken > 3 || seq.t > seq.lead + ENTRY.timeout)) { this.fail(seq, 'timeout'); waiting = 0; }
      let busy = false; if (!over && m.busy) { try { busy = !!m.busy(seq); } catch (e) { busy = false; } }
      if ((!waiting && seq.si >= seq.steps.length && !busy) || (over && !waiting) || seq.t > seq.lead + ENTRY.timeout * 3) { this._end(seq, over ? 'over' : seq.failed ? 'failed' : 'done'); this.seqs.splice(i, 1); }
    }
    for (let i = this.exp.length - 1; i >= 0; i--) { const x = this.exp[i]; x.t -= dt; if (x.t <= 0 || !x.e.alive) { if (x.e.alive && !(g.drops && g.drops.busy(x.e))) x.e.unfoldMul = 0; this.exp.splice(i, 1); } }
    if (this.parked.length) this._wake(dt);
    // the guarantee's safety net, twice a second: anything on the roster that never went through an entry method is counted
    this.scanT -= dt;
    if (this.scanT <= 0) { this.scanT = 0.5; for (const e of g.enemies) if (!e.entry && e.alive) { if (e.post && e.post.kind === 'garrison' && e.post.asleep) this.stamp(e, 'dormant'); else if (e.post && e.post.kind === 'patrol') this.stamp(e, 'patrol'); else this._none(e); } }
  }
  _end(seq, why) {
    if (seq.m.end) { try { seq.m.end(seq, why, seq.ctx); } catch (e) { report('entries:end:' + seq.id, e); } }
    for (let i = this.targets.length - 1; i >= 0; i--) if (this.targets[i].seq === seq) this._untarget(this.targets[i]);
    seq.state = 'done';
  }
  // what is on its way, for the HUD or a test
  active() { return this.seqs.map((s) => ({ id: s.id, n: s.n, t: +s.t.toFixed(2), lead: +s.lead.toFixed(2), x: s.site && s.site.x, z: s.site && s.site.z, waiting: s.units.filter((u) => u.state === 'wait').length, units: s.units.length })); }
  dispose() {
    for (const seq of this.seqs) this._end(seq, 'over');
    this.seqs.length = 0; this.jobs.length = 0; this.exp.length = 0; this.parked.length = 0;
    for (const m of METHODS.values()) if (m.dispose) { try { m.dispose(this.g, this); } catch (e) { report('entries:dispose:' + m.id, e); } }
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Two plain methods that belong to no family. A projection flickers on where it is cast (decoys are light, not frames);
// a vehicle drives in from the nearest way in to the level (entries-veh.js replaces this with the real vehicle entrances).
registerEntry({
  id: 'project', kinds: ['holo'], near: true, staple: true, text: { say: ['Who are all these?', 'PROJECTIONS // CAST'] },
  fits: () => 1,
  plan(group, site, ctx) {
    const steps = []; let i = 0;
    for (const u of group.units) { const k = i++; steps.push({ at: ctx.lead * 0.5 + k * 0.08, run: (c) => { const p = c.spot(site.x, site.z, 0.5, 3 + k * 0.4), r = c.release(u, p.x, p.z, { how: 'place', delay: 0.25, exposed: 0 }); if (r) c.g.fx.spawnBeam(r.x, r.z, c.war ? 0xff78dc : 0xffc0d8); } }); } // (the beam only for one that really comes: a holo recalled for a set piece, or sent back by the frame budget, is gone from the queue)
    return { steps, lead: Math.min(ctx.lead, 1.2) };
  },
});
registerEntry({
  id: 'drive', kinds: ['vehicle'], near: true, staple: true, text: { say: ['Something is driving up!', 'VEHICLE // INBOUND'] },
  sites(g, group, near) { if (near) return null; const D = g.director, pl = g.player, out = []; if (D) for (const e of D.entries) { const d = hyp(e.x - pl.x, e.z - pl.z); if (e.kind === 'tunnel' && d > 24 && d < 80) out.push({ x: e.x, z: e.z, fixed: true }); } return out.length ? out : null; }, // the gateways in the border: it comes up the road
  fits: (P) => (P.dist > 24 ? 1 : 0.4),
  plan(group, site, ctx) {
    const steps = []; let i = 0;
    for (const u of group.units) { const k = i++; steps.push({ at: Math.min(ctx.lead, 1) + k * 0.5, run: (c) => { const p = c.g.world.freePoint(site.x, site.z, 0.5, 4 + k * 2); c.release(u, p.x, p.z, { how: 'place', delay: 0.1, exposed: 0 }); } }); }
    return { steps, lead: Math.min(ctx.lead, 1) };
  },
});
