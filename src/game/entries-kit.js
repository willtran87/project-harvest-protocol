// @ts-check
// Entrances by vehicle, by the level and by each layer's own means: the shared machinery (ent-ways). The registry, the
// chooser, the announcement and the "nothing just exists" guarantee are src/game/entries.js; entries-ways.js registers
// every method made here with it.
//
//   game.ways               one per battle, made behind the loading screen (entries-ways.js `setup`), before the warm-up
//   ways.add(spec)          a method: where it can happen, its prop, how each hostile comes out of it (METHOD below)
//   ways.run(m, pt, group, ctx)   the staged sequence for one group (entries.js calls plan(); the result's tick drives it)
//   ways.act(e, pl, run)    a hostile on its way out: moved by the method until it is all the way out
//
// A run is tell -> open -> out -> close. The group's records wait in battle.pending (entries.js holds them) until the
// method lets each out with ctx.release(..., { how: 'place' }); the battle then builds it from the frame pool and, as it
// first shows, the method moves it out: folded, held, and protected (unfoldMul > 0: src/game/arrival.js) until it has straightened up. Nothing is
// hittable before it can be seen. Props are pooled and built with the level (so the warm-up has compiled and drawn
// them); fixtures (a cake, a fabricator, a boarded gap in the border) stand in the level from the start.
//
// METHOD: { id, layer: 'both' | 'cozy' | 'war', weight (0..1.5: how well it suits where it can happen at all), fit(P, group)
//   (optional: a multiplier from the place), max (most frames in one run), maxR (widest frame), batch, boss, near,
//   T: { tell, open, close, gap }, markR,
//   setup(W), points(W, pl, group) -> [{ x, z, nx, nz, mx, mz (where the mark goes), rx, rz (a standable point by it) }],
//   ok(W, pt, group), begin(run), tell(run, k, dt), opening(run), open(run, k, dt), during(run, dt), released(run),
//   place(run, i, unit) -> { sx, sy, sz, x, z, T, arc, pose, safeK, push, stun, path(k, out, act) }, landed(run, e, i),
//   close(run, k, dt), end(run), blocked(run) -> a WAY_DENY key or null (counterplay: held shut), blockWait,
//   broken(run) -> true when its source has been destroyed, deny: 'lose' | 'spill' | 'fail', denyWhy }
import { report } from '../core/report.js';
import { Theme } from '../core/theme.js';
import { clamp, makeRng } from '../core/util.js';
import { control } from './control.js';
import { stowState } from '../mech/stow.js';
import { solidsOf } from './vehkit.js';
import { tele } from './telegraph.js';
import { WAYS, WAY_DENY } from '../data/entryways.js';

export const ease = (k) => k * k * (3 - 2 * k);
const OUT = { x: 0, y: 0, z: 0 };

// how a frame holds itself while it comes out (mech/stow.js channels: 0 = out, 1 = folded away)
const POSES = {
  duck(S) { S.legs = 0.3; S.head = 0.5; S.arms[0] = S.arms[1] = 0.6; S.weap[0] = S.weap[1] = 1; S.back = 1; },   // through a doorway, shoulders in
  crawl(S) { S.legs = 1; S.arms[0] = S.arms[1] = 0.55; S.head = 0.8; S.weap[0] = S.weap[1] = 1; },                // hauling itself up out of a hole
  step(S) { S.legs = 0.45; S.head = 0.6; S.arms[0] = S.arms[1] = 0.25; S.weap[0] = S.weap[1] = 1; },              // stepping down, marching
  ride(S) { S.legs = 0.7; S.head = 0.3; S.arms[0] = S.arms[1] = 0.15; S.weap[0] = S.weap[1] = 1; S.back = 0.5; }, // hanging on / standing on a platform
  packed(S) { S.legs = 1; S.head = 1; S.arms[0] = S.arms[1] = 1; S.weap[0] = S.weap[1] = 1; S.back = 1; S.tail = 1; }, // folded right down
};
export function pose(e, name) {
  const m = e && e.mech; if (!m || (e.def && e.def.fly)) return;
  try { const S = stowState(m, 0); S.dorm = false; (POSES[name] || POSES.duck)(S); m.stwRelax = 0; } catch (err) { report('ways:pose', err); }
}
export function unpose(e) { const m = e && e.mech; if (m && m.stw) m.stwRelax = 1; }

// ---------------------------------------------------------------------------------------------------------------
class Run {
  constructor(W, m, pt, group, ctx) {
    this.W = W; this.g = W.g; this.m = m; this.pt = pt; this.group = group; this.ctx = ctx;
    this.q = group.units.slice().sort((a, b) => (a.swarm ? 1 : 0) - (b.swarm ? 1 : 0)); // frames first: the small ones pour out behind them
    this.form = null; const F = group.opts && group.opts.form; // a planned squad (cmb-squads2, formations.js dropForm): it steps out into its own shape, front row first
    // (not from something that moves: they leave by its own exit)
    if (typeof F === 'function' && pt && !m.vehicle && m.id !== 'crawler' && m.id !== 'tram') { try { const d = WAYS.formOut, cx = pt.x + (pt.nx || 0) * d, cz = pt.z + (pt.nx === undefined ? 1 : pt.nz) * d, L = F(group.units, cx, cz); if (L && L.length) { this.form = new Map(); for (const s of L) this.form.set(s.u, s); const ord = new Map(L.map((s, i) => [s.u, i])); this.q.sort((a, b) => (a.swarm ? 1 : 0) - (b.swarm ? 1 : 0) || (ord.get(a) ?? 99) - (ord.get(b) ?? 99)); } } catch (err) { report('ways:form', err); this.form = null; } }
    this.n = this.q.length; this.stage = 'tell'; this.t = 0; this.k = 0; this.gapT = 0; this.live = 0; this.out = 0; this.done = false; this.props = {}; this.outs = [];
    this.big = !!group.big || group.elite > 0; this.boss = group.units.some((u) => u.def && u.def.boss);
    const T = m.T || {}, open = T.open ?? 0.6;
    this.T = { tell: Math.max(T.tell || 0, (ctx.lead || WAYS.tell.base) - open, WAYS.tell.min), open, gap: T.gap ?? Math.max(WAYS.gap, ctx.stagger || 0), close: T.close ?? 0.5 };
    this.lead = this.T.tell + this.T.open;
  }
  waiting() { let n = 0; for (const u of this.q) if (u.state === 'wait') n++; return n; }
  _next() { while (this.q.length) { const u = this.q.shift(); if (u.state === 'wait') return u; } return null; }
  _release(u) {
    const W = this.W, g = this.g, m = this.m, k = this.k++;
    if (m.release) { if (m.release(this, u, k)) this.out++; return; } // the method hands it on by other means (a signaller's flare brings a pod down)
    const slot = this.form && this.form.get(u), pt = this.pt; pt._slot = slot && W.stepOk(pt, slot.x, slot.z) ? slot : null; // (W.spot hands this out to the method's place(), paths included)
    let pl; try { pl = m.place(this, k, u); } finally { pt._slot = null; }
    if (this.form && (!pl || !pl.path)) { const s = this.form.get(u); if (s && W.stepOk(this.pt, s.x, s.z)) { if (pl) { pl.x = s.x; pl.z = s.z; } else if (u.swarm) { if (this.ctx.release(u, s.x, s.z, { how: 'place', delay: 0.03, on: (e) => g.fx.dust(e.x, e.z, 2, 0.3, 1) })) this.out++; return; } } } // (a path-moved exit keeps its own landing)
    if (u.swarm || !pl) { const p = pl || W.spot(this.pt, k); if (this.ctx.release(u, p.x, p.z, { how: 'place', delay: 0.03, on: (e) => g.fx.dust(e.x, e.z, 2, 0.3, 1) })) this.out++; return; }
    if (this.send(u, pl, k)) this.out++;
  }
  // let one hostile out: the battle builds it at the mouth, and the method moves it from there (pl: see METHOD place())
  send(u, pl, k) {
    const W = this.W, o = { u, t: 0 };
    const rec = this.ctx.release(u, pl.sx, pl.sz, { how: 'place', delay: 0.03, exposed: 0, on: (e) => { o.in = true; W.act(e, pl, this, k); } });
    if (rec) { this.live++; this.outs.push(o); W.stats.out++; }
    return !!rec;
  }
  // everything not yet out, according to what stopped the method
  deny(how, why) {
    if (this.stage === 'close' || this.done) return;
    const g = this.g, W = this.W, pt = this.pt; let n = 0;
    if (how === 'spill') {
      for (let u = this._next(); u; u = this._next()) { const p = g.world.freePoint(pt.mx ?? pt.x, pt.mz ?? pt.z, 0.8, 3.4), k = this.k++, pl = { sx: pt.x, sy: 0.6, sz: pt.z, x: p.x, z: p.z, T: 0.4, arc: 1, pose: 'packed', spill: true }, o = { u, t: 0 };
        if (this.ctx.release(u, u.swarm ? p.x : pt.x, u.swarm ? p.z : pt.z, { how: 'place', delay: 0.03 + n * 0.02, exposed: 0, hurt: 1 - WAYS.deny.hull, stun: WAYS.deny.stun, on: u.swarm ? undefined : (e) => { o.in = true; W.act(e, pl, this, k); } })) { if (!u.swarm) { this.live++; this.outs.push(o); } n++; } }
      W.stats.spilled += n;
    } else if (how === 'fail') { n = this.waiting(); this.q.length = 0; if (n) this.ctx.fail(why || 'blocked'); W.stats.failed += n; }
    else { for (let u = this._next(); u; u = this._next()) { this.ctx.deny(u); n++; } W.stats.denied += n; }
    const txt = WAY_DENY[why || (how === 'spill' ? 'spill' : 'broken')]; if (txt && txt[Theme.idx] && n) g.floatText(pt.mx ?? pt.x, 4.2, pt.mz ?? pt.z, txt[Theme.idx], how === 'fail' ? 'warn' : 'good');
    this.denied = how; this.stage = 'close'; this.t = 0;
  }
  update(dt) {
    const g = this.g, m = this.m, W = this.W;
    if (this.done) return;
    this.t += dt;
    for (let i = this.outs.length - 1; i >= 0; i--) { const o = this.outs[i]; if (o.in) { this.outs.splice(i, 1); continue; } o.t += dt; if (o.t > 0.4 && !g.pending.includes(o.u.rec)) { this.live--; this.outs.splice(i, 1); } } // let out, but the battle never made it (the mission ended, or the frame budget sent it to the queue)
    if (this.stage !== 'close') {
      const left = this.waiting();
      if (!left && !this.live && this.stage !== 'out') { this.stage = 'close'; this.t = 0; }       // nobody left to bring in
      else if (left && m.broken && m.broken(this)) this.deny(m.deny || 'lose', m.denyWhy);
    }
    if (this.stage === 'tell') {
      const k = Math.min(1, this.t / this.T.tell); if (m.tell) m.tell(this, k, dt);
      if (k >= 1 && !(m.waitFor && !m.waitFor(this, dt))) { // waitFor: the tell also lasts until its vehicle has pulled up
        const why = m.blocked && m.blocked(this);
        if (why) { // counterplay: the way out is blocked or held shut. It waits a little, then the group comes another way.
          if (this.blockT === undefined) { this.blockT = 0; g.floatText(this.pt.mx ?? this.pt.x, 4.2, this.pt.mz ?? this.pt.z, WAY_DENY[why][Theme.idx], 'good'); g.audio.play('error', { vol: 0.5 }); }
          if ((this.blockT += dt) > (m.blockWait || 4)) { W.stats.blocked++; this.deny('fail', why); }
          return;
        }
        this.stage = 'open'; this.t = 0; if (m.opening) m.opening(this);
      }
    } else if (this.stage === 'open') {
      const k = Math.min(1, this.t / this.T.open); if (m.open) m.open(this, k, dt);
      if (k >= 1) { this.stage = 'out'; this.t = 0; this.gapT = 0; }
    } else if (this.stage === 'out') {
      if (m.during) m.during(this, dt);
      this.gapT -= dt;
      if (this.waiting()) {
        if (this.gapT <= 0 && (!m.batch || !this.live)) { for (let n = m.batch || 1; n > 0; n--) { const u = this._next(); if (!u) break; this._release(u); } this.gapT = this.T.gap; if (m.released) m.released(this); }
      } else if (!this.live) { this.stage = 'close'; this.t = 0; }
    } else {
      const k = Math.min(1, this.t / this.T.close); if (m.close) m.close(this, k, dt);
      if (k >= 1 && !this.live) this.finish();
    }
  }
  // props away. hard: the mission ended or the sequence was cut short, so nothing waits to be animated shut
  finish(hard) {
    if (this.done) return; this.done = true;
    const W = this.W, m = this.m;
    if (hard) { for (let i = W.acts.length - 1; i >= 0; i--) if (W.acts[i].run === this) { W.acts[i].t = W.acts[i].T; W._settle(W.acts[i]); W.acts.splice(i, 1); } try { if (m.close) m.close(this, 1, 0); } catch (err) { report('ways:close:' + m.id, err); } }
    try { if (m.end) m.end(this, hard); } catch (err) { report('ways:end:' + m.id, err); }
    for (const key in this.props) W.give(this.props[key]); this.props = {};
    this.pt.busy = false; const i = W.runs.indexOf(this); if (i >= 0) W.runs.splice(i, 1);
  }
}

// ---------------------------------------------------------------------------------------------------------------
export class Ways {
  constructor(g) {
    this.g = g; g.ways = this; this.war = Theme.idx === 1; this.P = (g.world && g.world.pal) || {};
    this.methods = new Map(); this.runs = []; this.acts = []; this.pools = new Map(); this.fixtures = []; this.ticks = [];
    this.at = -1; this.t = 0; this.ready = false; this.world0 = g.world; // (mission 5 swaps the whole world part-way: the props and fixtures here belong to the first one, so the methods stand down after it)
    this.rng = makeRng((((g.mission && g.mission.seed) || 7) * 131 + 17) | 0);
    this.stats = { runs: {}, out: 0, denied: 0, spilled: 0, failed: 0, blocked: 0, skipped: {} };
  }
  add(spec) { if (spec.layer === 'cozy' && this.war) return; if (spec.layer === 'war' && !this.war) return; this.methods.set(spec.id, spec); }
  // built with the level: every prop and fixture a method can show. A method with nowhere to happen on this level drops out here.
  setup() {
    if (this.ready) return; this.ready = true;
    for (const m of [...this.methods.values()]) { try { if (m.setup) m.setup(this); } catch (err) { this.stats.skipped[m.id] = err instanceof Error ? err.message : String(err); this.methods.delete(m.id); } }
  }
  // ---- pooled props ----
  // (pooled props are marked keepOutside/dyn: props in passing, not part of the level; tests/supports.browser.mjs and destruct.js skip them)
  pool(name, n, build) {
    if (this.pools.has(name)) return; const L = [];
    for (let i = 0; i < n; i++) { const o = build(this.war, this.P, i); o.visible = false; o.userData.pool = name; o.userData.keepOutside = true; o.userData.dyn = true; o.traverse((q) => { if (q.isMesh) { q.castShadow = false; q.frustumCulled = false; } }); this.g.scene.add(o); L.push(o); }
    this.pools.set(name, { free: L, all: L.slice() });
  }
  take(name) { const p = this.pools.get(name); if (!p || !p.free.length) return null; const o = p.free.pop(); o.visible = true; o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0); return o; }
  give(o) { if (!o || !o.userData.pool) return; const p = this.pools.get(o.userData.pool); o.visible = false; if (p && p.all.includes(o) && !p.free.includes(o)) p.free.push(o); }
  free(name) { const p = this.pools.get(name); return p ? p.free.length : 0; }
  // ---- what entries.js asks (through entries-ways.js) ----
  // where the method could happen now: each site is a standable point by the mouth, carrying the method's own place
  sites(id, group, near) {
    const m = this.methods.get(id); if (!m || !this.ready || !m.points || this.g.world !== this.world0) return [];
    if (near && !m.near) return [];
    let pts; try { pts = m.points(this, near || this.g.player, group); } catch (err) { report('ways:points:' + id, err); return []; }
    const out = [];
    for (const pt of pts || []) { if (!pt || pt.busy || (m.ok && !m.ok(this, pt, group))) continue; const x = pt.rx ?? pt.mx ?? pt.x, z = pt.rz ?? pt.mz ?? pt.z; if (near && Math.hypot(x - near.x, z - near.z) > WAYS.nearReach) continue; out.push({ x, z, pt }); }
    return out;
  }
  fit(id, P, group) {
    const m = this.methods.get(id); if (!m || !this.ready) return 0;
    let frames = 0, wide = 0, boss = false, elite = null;
    for (const u of group.units) { const d = u.def; if (d.boss) boss = true; if (!u.swarm) { frames++; wide = Math.max(wide, d.radius || 1); } if (d.elite && !elite) elite = d.base || u.type; }
    if (boss && !m.boss) return 0;
    if (!frames && !m.swarm) return 0;               // nothing but small bots: they pour in where they like
    if (m.max && frames > m.max) return 0;
    if (m.maxR && wide > m.maxR && !boss) return 0;
    let f = clamp((m.weight || 1) * WAYS.fitK, 0.1, 1.6);
    if (m.fit) f *= m.fit(P, group, this);
    // a squad's own way in, an elite's signature entrance, a boss's use of the level (data/entryways.js)
    const tpl = group.opts && (group.opts.tpl || (group.opts.squad && group.opts.squad.tpl)), pref = tpl && WAYS.squad[tpl]; // (director.js passes the planned squad as opts.squad; formations.js names its template in .tpl)
    if (pref && pref.includes(id)) f *= 2.2 - pref.indexOf(id) * 0.3;
    if (elite && (WAYS.elite[elite] || WAYS.elite.other) === id) f *= 2.4;
    if (boss) f *= 3;
    if (P.site && P.site.pt && P.site.pt.bonus) f *= 1 + P.site.pt.bonus;
    return f;
  }
  // the staged sequence for one group. Returns what entries.js plan() wants, or null to decline.
  run(id, group, site, ctx) {
    const m = this.methods.get(id); let pt = site && site.pt; if (!m) return null;
    if (!pt && site) { let bd = 30; for (const s of this.sites(id, group, null)) { const d = Math.hypot(s.x - site.x, s.z - site.z); if (d < bd) { bd = d; pt = s.pt; } } } // asked for by name at a bare point: the nearest place of its own
    if (!pt || pt.busy) return null;
    if (m.ok && !m.ok(this, pt, group)) return null;
    const run = new Run(this, m, pt, group, ctx);
    pt.busy = true; this.runs.push(run); ctx.seq.data.run = run;
    this.stats.runs[id] = (this.stats.runs[id] || 0) + 1; this.last = id;
    try { if (m.begin) m.begin(run); } catch (err) { report('ways:begin:' + id, err); }
    return { steps: [], lead: run.lead, marks: [{ x: pt.mx ?? pt.x, z: pt.mz ?? pt.z, r: m.markR || 2.2, T: run.lead + (pt.eta || 0) }] }; // (eta: a transport still has to drive there)
  }
  // A boss that uses the level: through the border by a breach or a gate near where it was due, or up on the big lift.
  // battle.js asks before it sends the big pod; false means "no such place here: use the pod".
  bossIn(type, p, opts) { try { return this._bossIn(type, p, opts); } catch (err) { report('ways:bossIn', err); return false; } }
  _bossIn(type, p, opts) {
    const g = this.g, E = g.entries, D = g.director; if (!E || !this.ready || g.world !== this.world0) return false;
    const fake = { units: [{ def: { boss: true, radius: 2 }, swarm: false, type }], n: 1, roles: { swarm: 0 }, opts: {} };
    let pick = null;
    for (const id of WAYS.boss) {
      const m = this.methods.get(id); if (!m || !m.boss || !m.points) continue;
      let bd = WAYS.bossReach; try { for (const pt of m.points(this, p, fake) || []) { if (!pt || pt.busy || (m.ok && !m.ok(this, pt, fake))) continue; const x = pt.rx ?? pt.mx ?? pt.x, z = pt.rz ?? pt.mz ?? pt.z, d = Math.hypot(x - p.x, z - p.z), dp = Math.hypot(x - g.player.x, z - g.player.z); if (d < bd && dp > 12) { bd = d; pick = { id, x, z, pt }; } } } catch (err) { report('ways:bossPoints:' + id, err); }
      if (pick) break;
    }
    if (!pick) return false;
    if (D && D.makeRoom) { try { D.makeRoom(D.weight(type) + 1); } catch (err) { report('ways:bossRoom', err); } }
    if (D && D.room() < D.weight(type)) return false;
    try { E.launch([[type, 1]], { entry: pick.id, site: { x: pick.x, z: pick.z, pt: pick.pt }, unit: { ...(opts || {}) }, big: true }); } catch (err) { report('ways:bossLaunch', err); }
    const rec = g.pending.find((r) => r.type === type && r.unit && r.unit.state === 'wait' && !r.boss);
    if (!rec) { if (D) for (let i = D.queue.length - 1; i >= 0; i--) if (D.queue[i].type === type) D.queue.splice(i, 1); return false; }
    rec.boss = true; this.stats.boss = pick.id; // (battle.js makes it the mission's boss as it is built, exactly as for the pod)
    return true;
  }
  // The nearest doorway to a hostile that is calling for company (the Greeter): its recruits file out of that door. Spread into spawnGroup's options.
  doorNear(e, reach = WAYS.door.callReach) {
    const m = this.methods.get('door'), g = this.g; if (!m || !m.pts || !this.ready || g.world !== this.world0 || !this.free('shutter')) return null;
    let best = null, bd = reach;
    for (const pt of m.pts) { if (pt.busy || (m.ok && !m.ok(this, pt))) continue; const d = Math.hypot(pt.x - e.x, pt.z - e.z), dp = Math.hypot(pt.mx - g.player.x, pt.mz - g.player.z); if (d < bd && dp > 7) { bd = d; best = pt; } }
    if (!best) return null;
    best.opener = e;
    return { entry: 'door', site: { x: best.rx, z: best.rz, pt: best } };
  }
  // ---- a hostile on its way out ----
  act(e, pl, run, k) {
    const T = Math.max(0.05, pl.T || 0.5), a = { e, pl, run, k, t: 0, T };
    this.acts.push(a);
    if (e.def && e.def.elite && !e.def.mini && !e.def.boss && e.name) { const g = this.g, nm = Array.isArray(e.name) ? e.name[Theme.idx] : e.name; g.floatText(e.x, 5, e.z, nm + '!', 'warn'); g.fx.ring(e.x, e.z, 0.6, 5.5, 0.5, g.horror ? 0xff4030 : 0xffd84a, 2.2); if (e.mech && e.mech.emote) e.mech.emote('roar', T + 0.6); } // a head of its kind is announced by name as it shows
    e.wayT = T; e.untargetable = pl.safeK > 0; e.unfoldMul = WAYS.vulnerable; if (pl.card) e.dropping = true;
    control(e, 'hold', T + 0.12); pose(e, pl.pose || 'duck');
    this._put(a);
    return a;
  }
  _put(a) {
    const e = a.e, pl = a.pl, k = Math.min(1, a.t / a.T), g = this.g;
    let x, y, z;
    if (pl.path) { pl.path(k, OUT, a); x = OUT.x; y = OUT.y; z = OUT.z; }
    else { const q = pl.lin ? k : ease(k); x = pl.sx + (pl.x - pl.sx) * q; z = pl.sz + (pl.z - pl.sz) * q; y = (pl.sy || 0) * (1 - q) + (pl.arc || 0) * Math.sin(Math.PI * k); }
    const dx = x - e.x, dz = z - e.z; if (dx * dx + dz * dz > 1e-5) e.heading = e.aim = Math.atan2(dx, dz); else if (a.t === 0) { const fx = pl.x - pl.sx, fz = pl.z - pl.sz; if (fx * fx + fz * fz > 0.01) e.heading = e.aim = Math.atan2(fx, fz); else if (a.run && a.run.pt.nx !== undefined) e.heading = e.aim = Math.atan2(a.run.pt.nx, a.run.pt.nz); }
    e.x = x; e.z = z; e.vx = e.vz = 0; e.kx = e.kz = 0;
    const gy = g.world.heightAt ? g.world.heightAt(pl.x, pl.z) || 0 : 0; e.y = y; e.gy = gy;
    const root = e.mech ? e.mech.root : e.root; if (root) { root.position.set(x, y + gy, z); root.rotation.y = e.heading; }
    if (pl.safeK > 0) e.untargetable = k < pl.safeK;
  }
  _settle(a) {
    const g = this.g, e = a.e, pl = a.pl; if (!e.alive) return;
    this._put(a); e.y = 0; e.untargetable = false; e.unfoldMul = 0; if (pl.card) e.dropping = false; e.wayT = 0; unpose(e);
    if (pl.arc > 0.5 || pl.sy > 1) { g.fx.dust(e.x, e.z, 4, 0.4, 1.6); if (e.radius > 1.2) { g.fx.shake(0.12); if (g.audio.playAt) g.audio.playAt('land', e.x, e.z, { vol: 0.5 }); } }
    if (e.mech && e.mech.walker && e.mech.walker.reset) { try { e.mech.walker.reset(e.mech.root); } catch (err) { /* pose only */ } }
    if (pl.push) { e.kx = Math.sin(e.heading) * pl.push; e.kz = Math.cos(e.heading) * pl.push; }
    if (pl.stun) control(e, 'stun', pl.stun);
  }
  // once a frame, whoever asks first (each running method's tick asks)
  pump(dt) {
    const g = this.g; if (this.at === g._upN) return; this.at = g._upN; this.t += dt;
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const a = this.acts[i], e = a.e;
      if (!e.alive) { if (a.run) a.run.live--; this.acts.splice(i, 1); continue; }
      a.t += dt; this._put(a);
      if (e.stunT < 0.1) e.stunT = 0.1;
      if (a.t >= a.T) {
        this._settle(a); this.acts.splice(i, 1);
        if (a.run) { a.run.live--; try { if (a.run.m.landed) a.run.m.landed(a.run, e, a.k); } catch (err) { report('ways:landed', err); } }
      }
    }
  }
  // ---- helpers the methods share ----
  // where hostile i of a run ends up: fanned out in front of the mouth, never on the player
  spot(pt, i, d0 = 3.2) {
    if (pt._slot) return { x: pt._slot.x, z: pt._slot.z }; // a planned squad's own place in its formation (Run._release)
    const g = this.g, W = g.world, nx = pt.nx || 0, nz = pt.nx === undefined ? 1 : pt.nz, row = Math.floor(i / 3), col = (i % 3) - 1;
    let x = pt.x + nx * (d0 + row * 2.1) - nz * col * 2, z = pt.z + nz * (d0 + row * 2.1) + nx * col * 2;
    const ox = pt.x + nx * 1.2, oz = pt.z + nz * 1.2, L = Math.hypot(x - ox, z - oz) || 1;
    if (!W.inside(x, z) || (W.sdf && W.sdf(x, z) < 1.2) || (W.rayHit && W.inside(ox, oz) && W.rayHit(ox, oz, (x - ox) / L, (z - oz) / L, L) < L - 0.05)) { const p = W.freePoint(pt.x + nx * d0, pt.z + nz * d0, 0.3, 2.4 + row); x = p.x; z = p.z; }
    const pl = g.player; if (pl && Math.hypot(pl.x - x, pl.z - z) < 2.6) { const p = W.freePoint(x + nx * 2.6 - nz * 2.4, z + nz * 2.6 + nx * 2.4, 0, 1.5); x = p.x; z = p.z; }
    return { x, z };
  }
  // may a hostile walk out of this mouth to (x, z)? inside, clear of walls, in sight of the mouth, not on the player
  stepOk(pt, x, z) {
    const g = this.g, W = g.world, ox = pt.x + (pt.nx || 0) * 1.2, oz = pt.z + (pt.nx === undefined ? 1 : pt.nz) * 1.2, L = Math.hypot(x - ox, z - oz) || 1;
    if (!W.inside(x, z) || (W.sdf && W.sdf(x, z) < 1.2)) return false;
    if (L > WAYS.formOut + 9) return false;
    if (W.rayHit && W.inside(ox, oz) && W.rayHit(ox, oz, (x - ox) / L, (z - oz) / L, L) < L - 0.05) return false;
    const pl = g.player; return !(pl && Math.hypot(pl.x - x, pl.z - z) < 2.6);
  }
  // is the ground just here taken by a parked hull (or, with `player`, by the player)?
  hullAt(x, z, r, player) {
    const g = this.g;
    for (const s of solidsOf(g)) { if (!s || s.alive === false || s.on === false) continue; if (Math.hypot(s.x - x, s.z - z) < r + Math.max(s.hx || 1, s.hz || 1) * 0.8) return true; }
    if (player && g.player && g.player.alive && Math.hypot(g.player.x - x, g.player.z - z) < r) return true;
    return false;
  }
  // a marked lane (something will come down it: step out), drawn for T seconds
  lane(x, z, a, len, wid, T) { try { return tele(this.g).lane(x, z, a, len, wid, T, 'rush', null); } catch (err) { report('ways:lane', err); return null; } }
  // an inward normal at a point near the level's edge (from the footprint's distance field)
  inward(x, z) { const s = this.g.world.sdf; if (!s) return { nx: 0, nz: 1 }; const dx = s(x + 0.8, z) - s(x - 0.8, z), dz = s(x, z + 0.8) - s(x, z - 0.8), l = Math.hypot(dx, dz) || 1; return { nx: dx / l, nz: dz / l }; }
  busy() { return this.runs.length > 0 || this.acts.length > 0; }
  dispose() {
    for (const r of [...this.runs]) { try { r.finish(true); } catch (err) { report('ways:dispose', err); } }
    for (const p of this.pools.values()) for (const o of p.all) { if (o.parent) o.parent.remove(o); o.traverse((q) => { if (q.geometry) q.geometry.dispose(); }); }
    for (const f of this.fixtures) if (f.group && f.group.parent && !f.ob) { f.group.parent.remove(f.group); f.group.traverse((q) => { if (q.geometry) q.geometry.dispose(); }); }
    this.runs.length = 0; this.acts.length = 0; this.pools.clear(); this.fixtures.length = 0; this.ticks.length = 0; if (this.g.ways === this) this.g.ways = null;
  }
}
