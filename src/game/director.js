// @ts-check
// The encounter director: who is on the level, where they come from, and when.
// Levels are large now, so hostiles are spread over the districts instead of dropping beside the player:
//   - garrisons hold districts and objective spots and sleep until they notice you;
//   - patrols walk the district loop and can be ambushed or avoided;
//   - reinforcements arrive at entry points (tram ends, doorways, the perimeter, a drop-in) out of sight, announced and pinged;
//   - the pace alternates quiet travel, skirmish and a set-piece peak, with a rest after each peak.
// All counts are data (src/data/missions.js): director.cap is FULL FRAMES alive at once at the reference level area,
// director.swarmCap is the cheap bodies on top. The frame budget is what the renderer holds at 60 fps.
import { ENEMY_DEFS, Enemy } from './enemies.js';
import { report } from '../core/report.js';
import { tx } from '../core/theme.js';
import { clamp, lerp, rand } from '../core/util.js';
import { localThreat, ARCH_TABLE } from './archetypes.js';
import { dormantPose } from '../mech/stow.js';
import { vehicleLoad } from './vehkit.js';
import { TOUGH, fewer } from '../data/tough.js'; // (fewer: posts and patrols stand thinner since frames got sturdier)
import { SQUADS, FORM, ELITE_ANCHOR, SQUAD_TEACH, allowedFor, teachOf, fillTemplate, slotIndex, keepForm } from '../data/squads.js';
import { placeAt } from './formations.js';
import { bossFight } from './bosskit.js';
const missionNo = (id) => parseInt(String(id || 'm0').slice(1), 10) || 0;
const ARCH_FIRST = {}; for (const a of ARCH_TABLE) ARCH_FIRST[a.id] = missionNo(a.first);

export const BUDGET = {
  frames: 18,        // hard ceiling on full hostile frames engaged at once; set per battle from frames0 (below)
  frames0: 18,       // ceiling raised for denser combined-arms packs while holding 60 fps
  margin: 2,         // room() keeps this much free below the ceiling for arrivals it cannot hold back (with 1, forced stress still peaked at 16.5-17)
  floor: 8,          // the smallest cap a level is scaled down to
  areaRef: 30000,    // level area (square units) at which director.cap applies unscaled
  swarmCap: 15,      // default cheap bodies ('swarm') on top of the frame cap
  offscreen: 28,     // reinforcements never appear closer to the player than this
  entryMax: 78,      // nor further than this, or the walk in takes too long
  noticeNear: 11,    // noticed without line of sight
  notice: 27,        // noticed with line of sight (long-range types see further: 1.1x their gun range, up to noticeMax)
  noticeMax: 42,
  leash: 44,         // an alerted garrison turns back once it is this far beyond its district...
  giveUp: 52,        // ...and the player is this far from every member
  near: 85,          // garrisons further than this are not posed or drawn
};

// How much of the frame budget one hostile of this type costs: a full walking frame 1, a small machine half, swarm none.
export const weightOf = (type) => { const d = ENEMY_DEFS[type]; if (!d) return 1; if (d.weight !== undefined) return d.weight; if ((d.base || type) === 'swarm' || d.ai === 'swarm') return 0; return d.lo && !d.small ? 1 : 0.5; };
const isSwarm = (type) => { const d = ENEMY_DEFS[type]; return !!d && ((d.base || type) === 'swarm' || d.ai === 'swarm'); };

const ENTRY_TEXT = {
  tram: ['More of them on the tram!', 'REINFORCEMENTS // TRAM ARRIVAL'],
  door: ['Someone is at the door!', 'REINFORCEMENTS // DOORWAY'],
  tunnel: ['More coming up the lane!', 'REINFORCEMENTS // PERIMETER'],
  drop: ['Dropping in!', 'REINFORCEMENTS // DROP-IN'],
};
const PEAK_TEXT = {
  tram: ['A full tram is pulling in!', 'ASSAULT // TRAM ARRIVAL'],
  door: ['They are all coming out at once!', 'ASSAULT // FROM THE DOORWAYS'],
  tunnel: ['A crowd is coming up the lane!', 'ASSAULT // PERIMETER BREACH'],
  drop: ['A whole table is dropping in!', 'ASSAULT // MASS DROP-IN'],
};
const _o = { x: 0, z: 0 };

export class Director {
  /** @type {number} */ _lastK = 0;
  /** @type {number} */ _locals = 0;
  /** @type {any} */ _lastE = null;
  /** @type {boolean} */ _spawnQ = false;
  /** @type {number} */ overT = 0;
  /** @type {number} */ frameCap = 0;
  /** @type {any[]} */ introQ = [];

  constructor(game) {
    this.g = game; this.m = game.mission; this.cfg = (this.m.obj && this.m.obj.director) || null;
    const W = game.world;
    // level area from the walkable mask
    let cells = 0; const MG = W.maskGrid; if (MG) { const d = MG.data; for (let i = 0; i < d.length; i++) cells += d[i]; }
    this.area = cells || 4 * W.half * W.half;
    this.scale = clamp(Math.sqrt(this.area / BUDGET.areaRef), 0.7, 1.15);
    const base = (this.cfg && this.cfg.cap) || this.m.cap || 12;
    const dk = (game.diff && game.diff.count) || 1; // difficulty scales how many are kept awake; the renderer's ceiling still holds
    this.frameCap = Math.round(BUDGET.frames0 * (TOUGH.off || TOUGH.noLift ? 1 : TOUGH.ceilK));
    const fl = BUDGET.floor *(TOUGH.off || TOUGH.noLift ? 1 : TOUGH.floorK); // (the smallest cap, lowered with the second pass: each frame is far sturdier and hits harder, data/tough.js floorK)
    this.cap = clamp(Math.round(base * this.scale * dk * (TOUGH.off ? 1 : TOUGH.awake || 1)), Math.min(fl, Math.round(fl * dk)), this.frameCap);
    this.swarmCap = Math.round(((this.cfg && this.cfg.swarmCap) ?? this.m.swarmCap ?? BUDGET.swarmCap) * dk);
    this.squads = /** @type {any[]} */ ([]); this.entries = /** @type {any[]} */ ([]); this.pings = (game.pings = /** @type {any[]} */ ([])); this.queue = /** @type {any[]} */ ([]); this.qT = 0;
    this.phase = 'quiet'; this.phT = 7; this.spT = 3; this.peakN = 0; this.log = [{ t: 0, phase: 'quiet' }];
    /** @type {any} */ this.intro = null; this.introT = 0; this.peakLoad = 0; this.peakAll = 0; this.t = 0; this.sayT = 0;
    this.stats = /** @type {any} */ ({ garrisons: 0, patrols: 0, cleared: 0, reinforce: 0, peaks: 0, alerts: 0, returns: 0, held: 0, entry: {}, formed: 0, loose: 0, tpl: {}, lulls: 0 });
    // formations (data/squads.js): the ones this mission knows, the one it teaches, and the last one sent
    this.allowed = allowedFor(this.m.id); this.teach = teachOf(this.m.id); this.taught = !this.teach || !SQUAD_TEACH[this.m.id]; /** @type {any} */ this.lastSq = null; /** @type {string | null} */ this.lastTpl = null; this.lastAt = 0; this.lullAt = 0; /** @type {string | null} */ this.place = null; this.placeT = 0;
  }

  // ---------------------------------------------------------------- counting
  load() { // frame budget in use: everything awake (or arriving), bosses apart
    const g = this.g; let n = 0;
    for (const e of g.enemies) if (e.alive && !e.isBoss && !(e.post && e.post.asleep)) n += weightOf(e.rtype || e.type);
    for (const s of g.pending) if (!s.boss) n += weightOf(s.type);
    // frames that are drawn but are not on the roster count too: a mini-boss that has left its post, and the wingmate
    // (a mini-boss that has joined is pushed onto the roster by tactics.js and was being counted twice: once above, once here)
    const T = g.tactics; if (T && T.minis) for (const e of T.minis) if (e.alive && e.mini && e.mini.state === 'fight' && (e.isBoss || !g.enemies.includes(e))) n += 1;
    if (g.allies && g.allies.count) n += g.allies.count;
    return n;
  }
  swarm() { const g = this.g; let n = 0; for (const e of g.enemies) if (e.alive && isSwarm(e.rtype || e.type)) n++; for (const s of g.pending) if (isSwarm(s.type)) n++; return n; }
  // (whoever a mini-boss has called is left out: they are its company, not something the mission's objective waits for; miniboss.js)
  awake() { let n = 0; for (const e of this.g.enemies) if (e.alive && !e.called && !(e.post && e.post.asleep)) n++; for (const s of this.g.pending) if (!(s.opts && s.opts.called)) n++; for (const q of this.queue) if (!(q.opts && q.opts.called)) n++; return n; }
  // The hard frame budget. A group that does not fit is held back and follows on as room frees up.
  // Kinds that put more bodies on the field after they arrive (a splitter's halves, a carrier's drones) hold a frame of room each
  // in reserve, and so does a mini-boss that has joined: the ceiling is on what is drawn, however it got there.
  room() {
    let res = 0; for (const e of this.g.enemies) if (e.alive && !(e.post && e.post.asleep)) { const b = (e.def && e.def.base) || e.rtype || e.type; if (b === 'a_split' || b === 'carrier') res += 1; }
    // posts asleep close to the player are about to wake and cannot be held back: their frames are spoken for as well
    const pl = this.g.player; if (pl) for (const S of this.squads) if (!S.cleared && S.asleep) for (const e of S.members) if (e.alive && Math.hypot(e.x - pl.x, e.z - pl.z) < 46) res += weightOf(e.rtype || e.type);
    // a mini-boss waiting at its post near the player will join without asking, and so will the next newcomer
    const T = this.g.tactics; if (T && T.minis && pl) for (const e of T.minis) if (e.alive && e.mini && e.mini.state !== 'fight' && Math.hypot(e.x - pl.x, e.z - pl.z) < 46) res += 1;
    if (this.intro && this.intro.state === 0 && this.introT < 6) res += 1;
    // one frame of margin for arrivals nothing here can hold back (a newcomer's first appearance, a boss's own summons, a post woken by a hit)
    return this.frameCap - BUDGET.margin - this.load() - res - vehicleLoad(this.g); // vehicles in play are drawn too (vehkit.js)
  }
  weight(type) { return weightOf(type); }
  hold(type, opts) { if (this.queue.length < 40) this.queue.push({ type, opts: { ...opts, big: false, delay: 0.9 } }); this.stats.held++; }
  // true while anything awake is still up: wave missions wait on this, not on sleeping garrisons
  busy() { return this.awake() > 0; }

  // ---------------------------------------------------------------- set-up (objective is in place, level is standing)
  setup() {
    const g = this.g, W = g.world, m = this.m, pl = g.player, sx = pl.x, sz = pl.z;
    this._entries();
    const O = g.obj || {};
    if (O.type === 'giraffe' || O.type === 'overmind') return; // boss arenas bring their own company
    // where squads stand: objective spots first, then districts from the far end inward
    const anchors = [];
    for (const it of O.items || []) anchors.push({ x: it.x, z: it.z, r: 9, name: null });
    for (const p of O.pts || []) anchors.push({ x: p.x, z: p.z, r: 9 });
    const ds = (W.districts || []).slice().sort((a, b) => Math.hypot(b.x - sx, b.z - sz) - Math.hypot(a.x - sx, a.z - sz));
    for (const d of ds) if (!anchors.some((a) => Math.hypot(a.x - d.x, a.z - d.z) < 16)) anchors.push({ x: d.x, z: d.z, r: Math.min(14, d.r * 0.5), d });
    const s0 = W.snap ? W.snap(sx, sz) : { x: sx, z: sz };
    const reach = (x, z) => { if (!W.reachable) return true; const q = W.snap ? W.snap(x, z) : { x, z }; return W.reachable(q.x, q.z, s0.x, s0.z); };
    const far = anchors.filter((a) => Math.hypot(a.x - sx, a.z - sz) > 42 && reach(a.x, a.z));
    const list = m.garrison || [];
    // the formation this mission teaches stands as the post nearest the start, asleep until noticed: a quiet first meeting (data/squads.js)
    let tk = -1; const tcomp = this.teach && SQUAD_TEACH[m.id];
    if (tcomp && far.length && list.length) { let bd = 1e9; for (let i = 0; i < far.length; i++) { const d = Math.hypot(far[i].x - sx, far[i].z - sz); if (d < bd) { bd = d; tk = i; } } if (tk >= list.length) { far.unshift(far.splice(tk, 1)[0]); tk = 0; } }
    for (let i = 0; i < list.length && far.length; i++) {
      const a = far[i % far.length], lap = (i / far.length) | 0;
      const dist = a.d || (W.districtAt && W.districtAt(a.x, a.z));
      let comp = i === tk ? tcomp : list[i];
      // the district's own threat stands with up to two garrisons, once that archetype has been met in an earlier mission
      if (i !== tk && dist && (this._locals || 0) < (m.locals ?? 2)) {
        const lt = localThreat(dist), mn = missionNo(m.id);
        if (lt && ENEMY_DEFS[lt.id] && mn > (ARCH_FIRST[lt.id] || 99) && !comp.some((q) => q[0] === lt.id)) { comp = comp.concat([[lt.id, lt.count || 1]]); this._locals = (this._locals || 0) + 1; this.stats.locals = (this.stats.locals || 0) + 1; }
      }
      this._squad('garrison', i === tk ? comp : keepForm(comp, fewer(comp, ENEMY_DEFS), this.allowed), a.x, a.z, 3 + lap * 7, Math.max(6, a.r) + lap * 7, dist, 'post' + i, i === tk ? this.teach : null);
    }
    // patrols walk the district loop (in order round the centre), starting well away from the player
    const loop = (W.districts || []).filter((d) => reach(d.x, d.z));
    if (loop.length >= 2) {
      const c = W.center || [0, 0]; loop.sort((a, b) => Math.atan2(a.z - c[1], a.x - c[0]) - Math.atan2(b.z - c[1], b.x - c[0]));
      const pat = m.patrol || [];
      for (let i = 0; i < pat.length; i++) {
        let k = 0, bd = -1; for (let j = 0; j < loop.length; j++) { const d = Math.hypot(loop[j].x - sx, loop[j].z - sz) - (i ? Math.abs(j - this._lastK) < 1 ? 60 : 0 : 0); if (d > bd) { bd = d; k = j; } }
        this._lastK = k;
        if (bd < 38) continue;
        const S = this._squad('patrol', keepForm(pat[i], fewer(pat[i], ENEMY_DEFS), this.allowed), loop[k].x, loop[k].z, 2, 7, loop[k], 'beat' + i);
        if (S) { S.loop = loop; S.k = k; S.dir = i % 2 ? -1 : 1; S.flow = W.makeFlow(); this._nextWp(S); }
      }
    }
    // travel tools on purpose: a bounce pad at the near end of each long leg from the start to a far objective spot
    try {
      const legs = far.slice(0, 4).map((a) => ({ a, L: Math.hypot(a.x - sx, a.z - sz) })).filter((q) => q.L > 60).sort((p, q) => q.L - p.L).slice(0, 3);
      const pts = legs.map(({ a, L }) => [sx + (a.x - sx) / L * 16, sz + (a.z - sz) / L * 16]);
      if (pts.length && g.structs && g.structs._pads) g.structs._pads(pts);
    } catch (e) { report('director:pads', e); }
    // one new face per mission, met alone first
    // m.newcomers: further types met the same way, one at a time, each `wait` seconds after the last was dealt with
    this.introQ = [m.intro].concat(m.newcomers || []).filter((q) => q && ENEMY_DEFS[q.type]).map((q) => /** @type {any} */ ({ type: q.type, say: q.say, wait: q.wait ?? 28, e: null, state: 0, due: false, t: 0 }));
    if (this.introQ.length) { this.intro = this.introQ.shift(); this.introT = 3.5; }
  }

  // key: each post and each beat is its own squad (tactics.js); tpl: the formation it was put there as, if any (otherwise
  // tactics matches what stands there to a formation the mission knows)
  _squad(kind, comp, cx, cz, r0, r1, district, key, tpl) {
    const g = this.g, W = g.world, members = [];
    let sqd = key; if (tpl && g.tactics && g.tactics.plan) { try { sqd = g.tactics.plan(tpl, { keep: 1e9, teach: true }); this.stats.formed++; this.stats.tpl[tpl] = (this.stats.tpl[tpl] || 0) + 1; } catch (err) { report('director:plan', err); } }
    const S = { kind, members, home: { x: cx, z: cz, r: Math.max(10, (district && district.r) || 14) }, district, asleep: true, returning: false, alertT: 0, farT: 0, losT: rand(0.3), n: 0, cleared: false };
    const s0 = W.snap ? W.snap(g.player.x, g.player.z) : { x: g.player.x, z: g.player.z };
    const c0 = tpl && W.snap ? W.snap(cx, cz) : { x: cx, z: cz };
    for (const [type, count] of comp) {
      if (!ENEMY_DEFS[type]) continue;
      for (let k = 0; k < count; k++) {
        let p = null;
        for (let t = 0; t < 12; t++) {
          const q = W.freePoint(c0.x, c0.z, tpl ? 1.5 : (t < 6 ? r0 : 0), tpl ? 5.5 : (t < 6 ? r1 : 5));
          if (W.reachable && !W.reachable(q.x, q.z, s0.x, s0.z) && !ENEMY_DEFS[type].fly) continue;
          p = q; if (!tpl || !W.los || W.los(q.x, q.z, c0.x, c0.z)) break;
        }
        if (!p) continue;
        // plain: the taught formation is met as written, no elite variants in it
        let e; try { e = new Enemy(g, type, p.x, p.z, sqd ? { noDrop: true, squad: sqd, plain: !!tpl } : { noDrop: true }); } catch (err) { report('director:spawn:' + type, err); continue; }
        e.post = S; e.rtype = type; e.heading = e.aim = rand(6.283); e.px0 = p.x; e.pz0 = p.z;
        g.enemies.push(e); members.push(e);
      }
    }
    if (!members.length) return null;
    S.n = members.length; this.squads.push(S); this.stats[kind === 'patrol' ? 'patrols' : 'garrisons']++;
    return S;
  }
  _nextWp(S) { const L = S.loop; S.k = (S.k + S.dir + L.length) % L.length; const d = L[S.k]; S.wp = this.g.world.freePoint(d.x, d.z, 0, 5); this.g.world.computeFlow(S.flow, S.wp.x, S.wp.z); S.home.x = S.wp.x; S.home.z = S.wp.z; S.home.r = Math.max(10, d.r); }

  // ---------------------------------------------------------------- entry points
  _entries() {
    const g = this.g, W = g.world, E = this.entries, pl = g.player;
    const ok = (x, z) => W.inside(x, z) && (!W.reachable || W.reachable(x, z, pl.x, pl.z));
    const TL = W.tramLine;
    if (TL) for (const [x, z, sx, sz] of [[TL.ax, TL.az, TL.dx, TL.dz], [TL.bx, TL.bz, -TL.dx, -TL.dz]]) { const q = W.freePoint(x + sx * 9 - sz * 4, z + sz * 9 + sx * 4, 0, 5); if (ok(q.x, q.z)) E.push({ x: q.x, z: q.z, kind: 'tram' }); }
    for (const B of (g.structs && g.structs.buildings) || []) for (const d of (B.doors || []).slice(0, 1)) { const x = d.x + d.nx * 3.2, z = d.z + d.nz * 3.2; if (ok(x, z)) E.push({ x, z, kind: 'door' }); }
    for (const d of W.districts || []) { const q = W.edgePoint(d.x, d.z, 6); if (q && ok(q.x, q.z)) E.push({ x: q.x, z: q.z, kind: 'tunnel' }); }
    // the gateways dressed into the border (docks, gates, loading bays, tunnel mouths): reinforcements come in by a place
    for (const gw of W.gateways || []) { if (gw.kind === 'rail') continue; const q = W.freePoint(gw.x - gw.nx * 4, gw.z - gw.nz * 4, 0, 5); if (q && ok(q.x, q.z)) E.push({ x: q.x, z: q.z, kind: 'tunnel', gate: gw.kind }); }
  }
  // Where the next group comes in: out of sight, reachable, ahead of the player when there is somewhere to be.
  entry(close) {
    const g = this.g, W = g.world, pl = g.player, goal = this._goal();
    let best = null, bs = -1e9;
    for (const e of this.entries) {
      const d = Math.hypot(e.x - pl.x, e.z - pl.z); if (d < BUDGET.offscreen || d > BUDGET.entryMax) continue;
      let s = -Math.abs(d - 38) * (close ? 2 : 0.8) + (close ? 0 : rand(12)); if (goal && !close) s -= Math.hypot(e.x - goal.x, e.z - goal.z) * 0.2; if (e === this._lastE) s -= 10;
      if (s > bs) { bs = s; best = e; }
    }
    if (!best) { const p = W.spawnPoint(pl.x, pl.z, BUDGET.offscreen + 2, BUDGET.offscreen + 18); if (Math.hypot(p.x - pl.x, p.z - pl.z) < BUDGET.offscreen - 6) { const q = W.randomSpot({ from: pl, minDist: BUDGET.offscreen, reach: pl }); p.x = q.x; p.z = q.z; } best = { x: p.x, z: p.z, kind: 'drop' }; }
    this._lastE = best;
    return best;
  }
  announce(E, big) {
    const g = this.g, pl = g.player;
    this.pings.push({ x: E.x, z: E.z, t: 0, T: big ? 7 : 4.5, big: !!big }); this.stats.entry[E.kind] = (this.stats.entry[E.kind] || 0) + 1;
    if (big) { g.banner((PEAK_TEXT[E.kind] || PEAK_TEXT.drop), 'warn', 2.4); g.audio.play('warn2', { vol: 0.7 }); }
    else if (this.sayT <= 0) { this.sayT = 5; g.floatText(pl.x, 4.6, pl.z, tx(ENTRY_TEXT[E.kind] || ENTRY_TEXT.drop), g.horror ? 'grim' : 'cozy'); }
  }
  _goal() { const g = this.g; this._spawnQ = true; try { return (g.goalPoint && g.goalPoint()) || (g.structs && g.structs.goal && g.structs.goal()) || null; } catch (e) { return null; } finally { this._spawnQ = false; } } // (_spawnQ: arrivals keep the old answer, the compass gets the round in play)
  // Far end of the level for a hunted boss: the furthest reachable district from the player.
  bossSpot() {
    const g = this.g, W = g.world, pl = g.player; let best = null, bd = 30;
    for (const d of W.districts || []) { const q = Math.hypot(d.x - pl.x, d.z - pl.z); if (q > bd && (!W.reachable || W.reachable(d.x, d.z, pl.x, pl.z))) { bd = q; best = d; } }
    const p = best ? W.freePoint(best.x, best.z, 0, 6) : W.spawnPoint(pl.x, pl.z, 30, 44);
    this.pings.push({ x: p.x, z: p.z, t: 0, T: 9, big: true });
    return p;
  }
  // Compass target on clear-them-all missions: the nearest group still up (the round in play, else a squad at its post), else where
  // the hunt's quarry lands (guide-fix: the compass used to go blank for whole rounds). A boss on the field is found by structs.goal.
  goal() {
    const g = this.g, O = g.obj || {}; if (O.type !== 'exterminate' && O.type !== 'hunt' && O.type !== 'rush') return null; // (rush: the nearest group in a rush, the stragglers after)
    if ((g.boss && g.boss.alive) || (this._spawnQ && (this.busy() || O.type === 'rush'))) return null;
    const pl = g.player; let best = null, bd = 1e9;
    if (this.busy()) for (const e of g.enemies) { if (!e.alive || e.isBoss || e.untargetable || (e.post && e.post.asleep) || (e.mini && e.mini.state !== 'fight') || (e.def && e.def.swarm)) continue; const d = (e.x - pl.x) ** 2 + (e.z - pl.z) ** 2; if (d < bd) { bd = d; best = e; } }
    if (!best && O.type !== 'rush') for (const S of this.squads) { if (S.cleared) continue; for (const e of S.members) if (e.alive) { const d = (e.x - pl.x) ** 2 + (e.z - pl.z) ** 2; if (d < bd) { bd = d; best = e; } } }
    if (!best && O.type === 'rush' && O.from && !this._spawnQ) best = O.from;
    if (!best && O.bossAt && !this._spawnQ) best = O.bossAt;
    return best ? { x: best.x, z: best.z } : null;
  }
  // groups still to clear on a clear-them-all mission, for the panel: squads at their posts or out, plus the round in play as one
  groupsLeft() {
    const g = this.g, inSq = new Set(); let n = 0;
    for (const S of this.squads) { if (S.cleared) continue; let up = false; for (const e of S.members) if (e.alive) { up = true; inSq.add(e); } if (up) n++; }
    for (const e of g.enemies) if (e.alive && !e.isBoss && !inSq.has(e) && !(e.post && e.post.asleep) && !(e.def && (e.def.swarm || e.def.mini))) { n++; break; }
    return n;
  }

  // ---------------------------------------------------------------- reinforcements and pace (called by the objective with its progress 0..1)
  reinforce(dt, p, cfg) {
    const D = this.cfg; if (!D) return;
    const g = this.g, steady = D.pace === 'steady';
    const ld = this.load();
    if (!steady) {
      this.phT -= dt;
      const P = D.pace || {}, q = P.quiet || [13, 8], s = P.skirmish || [26, 34];
      if (this.phase === 'quiet' && this.phT <= 0) this._phase('skirmish', lerp(s[0], s[1], p));
      else if (this.phase === 'skirmish' && this.phT <= 0) { this._phase('peak', 34); this.peakN = 0; this.spT = 0; this.stats.peaks++; }
      else if (this.phase === 'peak' && ((this.peakN >= 2 && ld <= 3) || this.phT <= 0)) {
        this._phase('quiet', lerp(q[0], q[1], p));
        const pl = g.player, c = g.world.freePoint(pl.x, pl.z, 5, 9); g.zones.orb(c.x, c.z, (g.leanOrb && g.leanOrb()) || 'mend'); // a breather, and something to mend with (not mend in a boss's lead-in: battle.leanMend)
        if (this.sayT <= 0) { this.sayT = 4; g.floatText(pl.x, 4.6, pl.z, g.horror ? 'LULL // REARM' : 'A quiet moment', g.horror ? 'grim' : 'cozy'); }
      }
      if (this.phase === 'quiet') return;
    }
    this.spT -= dt; if (this.spT > 0) return;
    const ev = D.every, sz = D.size, peak = this.phase === 'peak' && !steady;
    this.spT = (peak ? 7 : lerp(ev[0], ev[1], p)) * TOUGH.pace; // sturdier frames stay longer, so the next group comes later (data/tough.js)
    let lim = steady || peak ? this.cap : Math.max(5, Math.round(this.cap * 0.78));
    { // squads asleep close by are about to wake: leave room for them inside the frame budget
      const pl = g.player; let risk = 0; for (const S of this.squads) if (!S.cleared && S.asleep) for (const e of S.members) if (e.alive && Math.hypot(e.x - pl.x, e.z - pl.z) < 48) risk += weightOf(e.rtype || e.type);
      lim = Math.max(3, Math.min(lim, this.frameCap - risk));
    }
    if (ld >= lim) return;
    if (peak && this.peakN >= 2) return;
    if (!peak && this._held()) { this.spT = 0.6; return; } // the last formation is still being dealt with: each one is its own problem (a set-piece peak mixes them)
    const fk = TOUGH.off || TOUGH.noLift ? 1 : TOUGH.fewDir; // fewer, sturdier frames per group (data/tough.js, the second pass)
    const want = peak ? Math.min(lim - ld, Math.max(3, Math.round(8 * fk))) : Math.min(lim - ld, Math.max(2, Math.round(lerp(sz[0], sz[1], p) * fk)));
    // a formation chosen on purpose (data/squads.js); a raw mixed group only when the pool has nothing that makes one
    const first = !this.taught && !peak, intro = this.intro; if (first && intro && intro.state < 2 && SQUAD_TEACH[this.m.id].some((q) => q[0] === intro.type)) { this.spT = 1; return; } // the taught formation waits for its newcomer to be met alone
    let plan = null; try { plan = first ? this._teachPlan(want) : this.compose(p, Math.min(lim - ld, Math.max(want, FORM.dirMin))); } catch (err) { report('director:compose', err); } // (a formation may ask for up to FORM.dirMin frames even when the thinned group size is less, inside the frame budget: two plates and a gun are the least a wall is)
    const counts = plan ? plan.counts : this.pick(p, want);
    if (!counts.length) return;
    if (peak) this.peakN++;
    this.stats.reinforce++;
    const o = /** @type {any} */ ({ goalShare: cfg && cfg.goalShare, big: peak && this.peakN === 1 });
    if (plan && g.tactics && g.tactics.plan) {
      o.squad = g.tactics.plan(plan.tpl, { teach: first }); o.form = g.tactics.forms && g.tactics.forms.dropForm(plan.tpl); this.lastSq = o.squad; /* form: it lands in its template's shape, entries.js */ this.lastTpl = plan.tpl; this.lastAt = g.time; this.lullAt = 0;
      this.stats.formed++; this.stats.tpl[plan.tpl] = (this.stats.tpl[plan.tpl] || 0) + 1;
      if (g.frames && g.frames.want) for (const [t, n] of counts) g.frames.want(t, n); // their frames are asked for now, while they are still being announced (framepool.js)
    } else this.stats.loose++;
    if (first) { this.taught = true; o.close = true; this.spT = Math.max(this.spT, FORM.teach.quiet); } // met alone: nothing else arrives for a while
    if (!peak && !first && g.hveh && g.hveh.tryCarrier(counts, o, D.carrier)) return; // entry type 'carrier': the group is driven in from a gateway and let out (hvehicles.js; D.carrier = chance, default HVEH.carrier.chance)
    g.spawnGroup(counts, o);
    // frames the formation did not use come with it as a loose group, so the mission keeps its strength and its own mix
    if (plan && !first && want - plan.frames >= 1) { const rest = this.pick(p, want - plan.frames); if (rest.length) g.spawnGroup(rest, { goalShare: cfg && cfg.goalShare }); }
  }
  // True while the last formation sent is still on its feet (bounded by FORM.hold); once it is down to its last member the
  // next group waits FORM.lull more.
  _held() {
    const sq = this.lastSq; if (!sq) return false;
    const g = this.g; let n = 0; for (const m of sq.members) if (m.alive) n++;
    if (g.time - this.lastAt > FORM.hold || (sq.n0 === 0 && g.time - this.lastAt > 6)) { this.lastSq = null; return false; } // (nobody of it ever landed: the budget held them all back)
    if (sq.n0 > 0 && n <= (sq.n0 >= 3 ? 1 : 0)) { if (!this.lullAt) { this.lullAt = g.time + FORM.lull; this.stats.lulls++; } if (g.time >= this.lullAt) { this.lastSq = null; this.lullAt = 0; return false; } }
    return true;
  }
  _teachPlan(want) { const counts = SQUAD_TEACH[this.m.id]; let frames = 0; for (const [t, n] of counts) frames += weightOf(t) * n; return frames <= Math.max(want, FORM.teach.frames) + 0.5 ? { tpl: this.teach, counts, frames } : null; }
  // What the mission can send at this progress: kind -> weight (its pool and archetype slots; an unmet newcomer is held out).
  _avail(p) {
    const D = this.cfg, slots = (this.m.roster && this.m.roster.slots) || [], A = new Map();
    const held = []; if (this.intro && this.intro.state < 2) held.push(this.intro.type); for (const q of this.introQ || []) held.push(q.type);
    for (const q of D.pool.concat(slots)) if (ENEMY_DEFS[q[0]] && !ENEMY_DEFS[q[0]].vehicle && (q[2] || 0) <= p && !held.includes(q[0]) && !held.includes(ENEMY_DEFS[q[0]].base || q[0])) A.set(q[0], (A.get(q[0]) || 0) + q[1]);
    return A;
  }
  // A formation on purpose: one this mission knows, that its pool can fill at this stage, weighted by how well it suits the
  // place the player is standing in. An elite in the pool anchors the formation built round what it does.
  // Returns { tpl, counts: [[type, n]], frames } or null (then the old weighted draw is used).
  compose(p, want) {
    const g = this.g, pl = g.player, A = this._avail(p); if (!A.size || want < 1) return null;
    const av = (k) => A.get(k) || 0, sw = Math.max(0, this.swarmCap - this.swarm());
    if (g.time >= this.placeT) { this.placeT = g.time + 4; this.place = placeAt(g, pl.x, pl.z); }
    let total = 0, elite = null, ew = 0; for (const [k, w] of A) { total += w; if (/^x_/.test(k)) { ew += w; if (!elite || Math.random() < w / ew) elite = k; } }
    if (!(elite && Math.random() < Math.min(0.5, (3 * ew) / total))) elite = null;
    const cand = [];
    for (const id of this.allowed) {
      const T = SQUADS[id]; let kw = 0; for (const s of T.slots) for (const k of s.kinds) kw += av(k);
      if (!(kw > 0)) continue;
      if (elite && slotIndex(id, elite, []) < 0) continue;
      let w = T.weight * (T.terrain[this.place || ''] || 1) * Math.min(1, 0.25 + kw / total) * (id === this.lastTpl ? 0.3 : 1);
      if (elite && ELITE_ANCHOR[elite.slice(2)] === id) w *= 6;
      cand.push([id, w]);
    }
    // some groups stay loose: the share of the pool no formation speaks for (flyers, mines, emplacements) still has to come
    if (!elite) { let covered = 0; for (const [k, w] of A) if (this.allowed.some((id) => slotIndex(id, k, []) >= 0)) covered += w; if (Math.random() > clamp(covered / total, FORM.share[0], FORM.share[1])) return null; }
    for (let tries = 0; tries < 3 && cand.length; tries++) {
      let tot = 0; for (const c of cand) tot += c[1]; let r = Math.random() * tot, k = 0; for (; k < cand.length - 1; k++) { r -= cand[k][1]; if (r <= 0) break; }
      const id = cand[k][0], f = fillTemplate(id, av, weightOf, want, sw, elite);
      if (f && f.counts.length) return { tpl: id, counts: f.counts, frames: f.frames };
      cand.splice(k, 1);
    }
    return null;
  }
  _phase(name, T) { this.phase = name; this.phT = T; this.log.push({ t: +this.g.time.toFixed(1), phase: name }); }
  // A group worth `want` frames from the mission's pool (and its archetype slots), honouring the swarm cap and the unmet newcomer.
  pick(p, want) {
    const D = this.cfg, slots = (this.m.roster && this.m.roster.slots) || [];
    const held = []; if (this.intro && this.intro.state < 2) held.push(this.intro.type); for (const q of this.introQ || []) held.push(q.type);
    const pool = D.pool.concat(slots).filter((q) => ENEMY_DEFS[q[0]] && (q[2] || 0) <= p && !held.includes(q[0]) && !held.includes(ENEMY_DEFS[q[0]].base || q[0]));
    if (!pool.length) return [];
    let total = 0; for (const q of pool) total += q[1];
    const counts = {}; let budget = want, sw = this.swarmCap - this.swarm(), guard = 40;
    while (budget > 0.01 && guard-- > 0) {
      let r = Math.random() * total, pk = pool[0];
      for (const q of pool) { r -= q[1]; if (r <= 0) { pk = q; break; } }
      const t = pk[0];
      if (isSwarm(t)) { const n = Math.min(4, sw); if (n <= 0) continue; counts[t] = (counts[t] || 0) + n; sw -= n; budget -= 0.5; continue; }
      const w = weightOf(t); if (w > budget + 0.5 && Object.keys(counts).length) { budget -= 0.5; continue; }
      counts[t] = (counts[t] || 0) + 1; budget -= w;
    }
    return Object.entries(counts);
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.g, pl = g.player, W = g.world; this.t += dt; if (this.sayT > 0) this.sayT -= dt;
    for (let i = this.pings.length - 1; i >= 0; i--) { const p = this.pings[i]; p.t += dt; if (p.t > p.T) this.pings.splice(i, 1); }
    if (g.state !== 'play') return;
    { const ld = this.load(); if (ld > this.peakLoad) this.peakLoad = ld; const a = this.awake(); if (a > this.peakAll) this.peakAll = a; }
    // whoever was held back by the frame budget follows on, a few at a time
    if (this.queue.length) {
      this.qT -= dt;
      if (this.qT <= 0) {
        this.qT = 1.2; let room = this.room() - 1; const first = this.queue[0], take = {};
        for (let i = 0; i < this.queue.length && room > 0;) { const q = this.queue[i]; if (q.opts.near !== first.opts.near) { i++; continue; } const w = weightOf(q.type); if (w > room) break; room -= w; take[q.type] = (take[q.type] || 0) + 1; this.queue.splice(i, 1); }
        const list = Object.entries(take); if (list.length) g.spawnGroup(list, first.opts);
      }
    }
    // the newcomer: one of them, alone, with a word from Tabs; the type is held back until it has been met
    const I = this.intro;
    if (I && I.state === 0) {
      this.introT -= dt;
      if (this.introT <= 0 && !bossFight(g)) { // (not into a boss fight: the newcomer waits until it is over. seam, ent-ways2: bosskit.js)
        const E = this.entry(true), p = W.freePoint(E.x, E.z, 0.5, 4);
        // seam with entries.js (ent-core): the newcomer comes in by an entry method like everyone else, announced and pinged there; I.due until it is on the field
        if (g.entries) { I.due = true; g.entries.solo(I.type, {}, (e) => { e.rtype = I.type; I.e = e; I.due = false; const hx = g.app && g.app.ui && g.app.ui.hudx; if (hx && hx.newcomer) hx.newcomer(I); }); }
        else { try { const e = new Enemy(g, I.type, p.x, p.z, {}); e.rtype = I.type; g.enemies.push(e); I.e = e; } catch (err) { report('director:intro', err); } }
        I.state = 1; I.t = 0; if (!I.due) this.pings.push({ x: p.x, z: p.z, t: 0, T: 8, big: true });
        if (I.say) g.banner(I.say, 'info', 4.2);
        if (!I.due) { const hx = g.app && g.app.ui && g.app.ui.hudx; if (hx && hx.newcomer) hx.newcomer(I); } // how to beat it, and a marker over the first one (ui/hudx.js)
      }
    } else if (I && I.state === 1) { I.t += dt; if ((!I.due && (!I.e || !I.e.alive)) || I.t > 32) I.state = 2; }
    else if (I && I.state === 2 && this.introQ && this.introQ.length && !(g.boss && g.boss.alive && g.boss.isBoss !== false && g.obj && (g.obj.type === 'giraffe' || g.obj.type === 'overmind'))) { const next = this.introQ.shift(); if (next) { this.intro = next; this.introT = next.wait; } }
    // squads: notice, give up the chase, go home, and what clearing one is worth
    for (const S of this.squads) {
      if (S.cleared) continue;
      let alive = 0, near = 1e9, hurt = false, cx = 0, cz = 0, hp = 0;
      for (const e of S.members) if (e.alive) { alive++; cx += e.x; cz += e.z; hp += e.hp; const d = Math.hypot(e.x - pl.x, e.z - pl.z); if (d < near) near = d; }
      if (S.hp !== undefined && (hp < S.hp - 0.5 || alive < S.aliveN)) hurt = true; // somebody has just been hit (or lost)
      S.hp = hp; S.aliveN = alive;
      if (!alive) {
        S.cleared = true; this.stats.cleared++;
        if (S.kind === 'garrison') { const lx = S.lx ?? S.home.x, lz = S.lz ?? S.home.z; const give = () => { g.zones.orb(lx, lz, (g.leanNear && g.leanNear(lx, lz) && g.leanOrb && g.leanOrb({ squad: { round: true } })) || (g.leanOrb && g.leanOrb()) || 'mend'); g.dropScrap(lx, lz, 10 + S.n * 5); }; if (g.drops) g.drops.supply(lx, lz, give); else give(); /* Tabs sends the reward down in a supply pod */ g.floatText(lx, 3.6, lz, g.horror ? 'POST CLEARED' : 'All sent home!', g.horror ? 'grim' : 'cozy'); }
        continue;
      }
      S.lx = cx / alive; S.lz = cz / alive; S.nearP = near;
      if (S.asleep || S.returning) {
        S.losT -= dt;
        let see = hurt || near < BUDGET.noticeNear || (S.wantWake && near < BUDGET.noticeMax); // a post held down by the budget keeps trying while the player is about
        if (S.calmT > 0) S.calmT -= dt; // just gave up a chase: only a shot or a near miss turns it round again
        if (!see && S.losT <= 0 && pl.alive && !(S.calmT > 0)) {
          S.losT = 0.3;
          for (const e of S.members) { if (!e.alive) continue; const d = Math.hypot(e.x - pl.x, e.z - pl.z), R = clamp((e.def.range || 0) * 1.1, BUDGET.notice, BUDGET.noticeMax) * (S.returning ? 0.7 : 1); if (d < R && (e.def.fly || W.los(e.x, e.z, pl.x, pl.z))) { see = true; break; } }
        }
        if (see && pl.alive) {
          // a post that has only caught sight of the player stays put while the field is full: it wakes when hit, when the player is on top of it, or when there is room
          let w = 0; for (const e of S.members) if (e.alive) w += weightOf(e.rtype || e.type);
          if (!hurt && near >= BUDGET.noticeNear && this.load() + w > this.frameCap) S.losT = 0.6; else this.alert(S);
        }
      } else {
        // awake: has the player left them behind, and are they off their patch?
        const off = Math.hypot(S.lx - S.home.x, S.lz - S.home.z) > S.home.r + BUDGET.leash;
        if (near > BUDGET.giveUp || (off && near > BUDGET.offscreen + 8)) S.farT += dt; else S.farT = 0;
        if (S.farT > 3.5) { this.stats.returns++; S.calmT = 9; S.returning = true; S.asleep = true; S.farT = 0; if (S.kind !== 'patrol') { S.flow = S.flow || W.makeFlow(); W.computeFlow(S.flow, S.home.x, S.home.z); } else W.computeFlow(S.flow, S.wp.x, S.wp.z); }
      }
      if (S.kind === 'patrol' && S.asleep && !S.returning) { if (Math.hypot(S.lx - S.wp.x, S.lz - S.wp.z) < 7) { S.restT = (S.restT || 0) + dt; if (S.restT > 5) { S.restT = 0; this._nextWp(S); } } }
      if (S.returning && Math.hypot(S.lx - S.home.x, S.lz - S.home.z) < 7) S.returning = false;
    }
    // The budget is a hard limit. Arrivals that came in round room() (a splitter's halves, a carrier, a set-piece's escorts, a surge's
    // companions) and have not started coming in yet (no pod falling, not built) go back to the queue and follow on as room frees.
    { let over = this.load() - this.frameCap;
      if (over > 0) for (let i = g.pending.length - 1; i >= 0 && over > 0; i--) { const s = g.pending[i]; if (s.boss || s.pod || s.pre || s.marked) continue; /* (s.marked: already announced at its own mark on the ground, like a pod: a set-piece ring, giraffe-berserk.js) */ const w = weightOf(s.type); if (!(w > 0)) continue; g.pending.splice(i, 1); this.hold(s.type, s.opts || {}); this.stats.deferred = (this.stats.deferred || 0) + 1; over -= w; } }
    // still over (posts woken by a hit, something already on its way in): the awake post furthest from the player stands down
    this.overT = (this.overT || 0) - dt;
    if (this.overT <= 0) {
      this.overT = 0.25;
      let over = this.load() - this.frameCap;
      for (let guard = 0; over > 0 && guard < 8; guard++) {
        let pick = null;
        for (const S of this.squads) if (!S.cleared && !S.asleep && !S.returning && (S.nearP || 0) > 14 && g.time - (S.alertT || 0) > 0.6 && (!pick || S.nearP > pick.nearP)) pick = S;
        if (!pick) for (const S of this.squads) if (!S.cleared && !S.asleep && !S.returning && (S.nearP || 0) > 7 && g.time - (S.alertT || 0) > 0.6 && (!pick || S.nearP > pick.nearP)) pick = S; // nothing further off: the hard limit still holds, so the furthest post that is not in the player's face goes
        if (!pick) break;
        this.stats.returns++; pick.calmT = 6; pick.returning = true; pick.asleep = true; pick.farT = 0;
        for (const e of pick.members) if (e.alive) over -= weightOf(e.rtype || e.type);
        if (pick.kind !== 'patrol') { pick.flow = pick.flow || W.makeFlow(); W.computeFlow(pick.flow, pick.home.x, pick.home.z); } else W.computeFlow(pick.flow, pick.wp.x, pick.wp.z);
      }
    }
  }
  // Called just before something that cannot be held back joins the fight (a mini-boss leaving its post): its room is made at once,
  // not a quarter of a second later, so the frame budget is never exceeded even for a frame.
  makeRoom(w = 1) {
    const g = this.g, W = g.world; let over = this.load() + w - this.frameCap; if (over <= 0) return;
    for (let i = g.pending.length - 1; i >= 0 && over > 0; i--) { const s = g.pending[i]; if (s.boss || s.pod || s.pre || s.marked) continue; const sw = weightOf(s.type); if (!(sw > 0)) continue; g.pending.splice(i, 1); this.hold(s.type, s.opts || {}); this.stats.deferred = (this.stats.deferred || 0) + 1; over -= sw; }
    for (let guard = 0; over > 0 && guard < 8; guard++) {
      let pick = null;
      for (const S of this.squads) if (!S.cleared && !S.asleep && !S.returning && (S.nearP || 0) > 14 && (!pick || S.nearP > pick.nearP)) pick = S;
      if (!pick) for (const S of this.squads) if (!S.cleared && !S.asleep && !S.returning && (S.nearP || 0) > 7 && (!pick || S.nearP > pick.nearP)) pick = S;
      if (!pick) break;
      this.stats.returns++; pick.calmT = 6; pick.returning = true; pick.asleep = true; pick.farT = 0;
      for (const e of pick.members) if (e.alive) over -= weightOf(e.rtype || e.type);
      if (pick.kind !== 'patrol') { pick.flow = pick.flow || W.makeFlow(); W.computeFlow(pick.flow, pick.home.x, pick.home.z); } else W.computeFlow(pick.flow, pick.wp.x, pick.wp.z);
    }
  }
  alert(S, quiet) {
    if (!S.asleep && !S.returning) return;
    const g = this.g;
    // the frame budget is a hard limit: a post that would push the field over it stays down, powering up, until there is room
    // (a hit, the player on top of it, a car alarm and alertAll() all come through here)
    { let w = 0; for (const e of S.members) if (e.alive) w += weightOf(e.rtype || e.type);
      if (this.load() + w > this.frameCap) {
        if (!S.powerT || g.time - S.powerT > 4) { S.powerT = g.time; this.stats.powering = (this.stats.powering || 0) + 1; const e = S.members.find((q) => q.alive); if (e && !quiet) { g.fx.icon && g.fx.icon('warn', e.x, 3.4, e.z); g.floatText(e.x, 4, e.z, g.horror ? 'POWERING UP' : 'Stirring…', g.horror ? 'grim' : 'cozy'); } }
        S.losT = 0.4; S.wantWake = true; return;
      } }
    S.wantWake = false;
    S.asleep = false; S.returning = false; S.farT = 0; S.alertT = this.g.time; this.stats.alerts++;
    for (const e of S.members) if (e.alive) { if (e.mech) dormantPose(e.mech, false); e.cd = Math.max(e.cd, rand(0.5, 1.1)); if (!quiet) g.fx.icon && g.fx.icon('warn', e.x, 3.4, e.z); }
    if (!quiet) { g.audio.play('spawn', { vol: 0.5 }); const e = S.members.find((q) => q.alive); if (e) g.floatText(e.x, 4, e.z, g.horror ? 'CONTACT' : 'Oh! Company!', g.horror ? 'grim' : 'cozy'); }
  }
  alertAll() { for (const S of this.squads) if (!S.cleared) this.alert(S, true); }

  // Called from Enemy.update for a squad member: true when the director has moved it this frame (asleep at its post, walking a beat, or heading home).
  idle(e, dt) {
    const S = e.post; if (!S || !(S.asleep || S.returning)) return false;
    if (e.mech && S.kind === 'garrison') dormantPose(e.mech, S.asleep && !S.returning); // a sleeping garrison stands powered down: head sunk, weapons drawn in, packs shut (stow.js)
    const g = this.g, W = g.world, pl = g.player;
    const far = Math.hypot(e.x - pl.x, e.z - pl.z) > BUDGET.near;
    let mx = 0, mz = 0, sp = 0;
    if (!e.def.static && e.def.speed > 0) {
      if (S.kind === 'patrol' || S.returning) {
        const tx_ = S.kind === 'patrol' ? S.wp.x : S.home.x, tz_ = S.kind === 'patrol' ? S.wp.z : S.home.z, d = Math.hypot(tx_ - e.x, tz_ - e.z);
        if (d > 4.5) {
          if (!e.def.fly && S.flow && W.flowDir(S.flow, e.x, e.z, _o)) { mx = _o.x; mz = _o.z; } else { mx = (tx_ - e.x) / d; mz = (tz_ - e.z) / d; }
          sp = Math.min(e.def.speed, S.returning ? 5.5 : 3.4);
        }
      } else { // at a post: shuffle about a little
        e.idleT = (e.idleT || rand(2, 6)) - dt;
        if (e.idleT <= 0) { e.idleT = rand(3, 8); const a = rand(6.283), r = rand(1, 3.5); e.ix = (e.px0 ?? e.x) + Math.cos(a) * r; e.iz = (e.pz0 ?? e.z) + Math.sin(a) * r; }
        if (e.ix !== undefined) { const d = Math.hypot(e.ix - e.x, e.iz - e.z); if (d > 0.5) { mx = (e.ix - e.x) / d; mz = (e.iz - e.z) / d; sp = Math.min(e.def.speed, 1.8); } }
      }
    }
    e.vx = mx * sp; e.vz = mz * sp;
    if (sp > 0) { e.x += e.vx * dt; e.z += e.vz * dt; if (!e.def.fly) W.collide(e); const a = Math.atan2(mx, mz); let da = a - e.heading; da = Math.atan2(Math.sin(da), Math.cos(da)); e.heading += da * Math.min(1, dt * 5); e.aim = e.heading; }
    e.burst = 0;
    if (far) { e._farT = (e._farT || 0) - dt; if (e._farT > 0) return true; e._farT = 0.5; e._pose(0.016); return true; }
    e._pose(dt);
    return true;
  }
}
