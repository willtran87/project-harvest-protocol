// @ts-check
// Tactics: how hostiles work together and use the place they are in.
//   squads      hostiles that arrive together form a squad: a leader, a front line, ranged members behind, support at the back.
//               They keep formation on the way in, share the leader's target and take turns with their marked moves.
//   terrain     front-liners step behind solid cover between attacks, ranged members climb to a deck and hold it,
//               one member swings wide to flank, and a squad cut to a third falls back to regroup.
//   reactions   medics go to the worst hurt and stand behind them, bulwarks screen ranged members, swarms scatter when a leader
//               or an elite falls, raiders rally to a banner.
//   story       market: a freed sleeper wanders off waving or stops to help.  war: the wingmate marks targets and covers woken pilots.
//   formations  a squad that matches a template (data/squads.js) holds that formation through the fight: formations.js
//               (slots behind a moving anchor, the linked shield wall, the flagged leader, overwatch, guards, buff links).
//               A squad with sq.tpl set is driven from there; everything below still applies to loose groups and to a
//               formation whose leader has just fallen (sq.broken).
// Decisions are made on a timer (TACTICS.think), never per frame; steer() only blends a stored direction.
//
// API for other systems (battle.tactics):
//   form(list, opts?)          put these live hostiles in one squad (returns it). opts.leader picks the leader.
//   Enemy opts.squad = key     hostiles created with the same key (string or squad) join one squad; opts.noSquad opts out;
//                              opts.mod = 'fast'|'armoured'|'volatile'|'shielded'|'regen' forces a modifier, opts.noMod forbids one.
//   scatter                    { x, z, r, until } — anything swarm-like within r should run from (x, z) while time < until.
//   scatterAt(x, z, r?, T?)    raise that event yourself.
//   spawnMini(id?, x?, z?)     place this mission's mini-boss (done automatically beside the side objective).
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder, toonMat } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { rand } from '../core/util.js';
import { Modifiers } from './modifiers.js';
import { MINI, MINIBOSSES, makeMini, miniTick, miniWake, miniFallen, miniLine, callsTick } from './miniboss.js';
import { miniBounty } from '../data/economy.js';
import { villager } from './cozy.js';
import { fleeDir } from './bystanders.js';
import { control } from './control.js';
import { Formations } from './formations.js';
import { FORM, keepForm } from '../data/squads.js';
import { BossCover } from './bosscover.js';

// every number is a knob for the balance pass
export const TACTICS = {
  think: 0.4, squadThink: 0.5, squadMax: 8, joinGap: 0.5, joinDist: 26,
  slot: { gap: 2.9, back: 5.5, support: 8.5, w: 0.65, catchUp: 0.92, lag: 2.5, leaderWait: 0.6 },
  cover: { reach: 8, w: 0.8, hold: 0.85, minCd: 0.9 },
  high: { reach: 28, gain: 0.8, w: 0.8, every: 3, giveUp: 9, ban: 12 },
  flank: { side: 12, w: 0.85, T: 6, again: 12, near: 9, far: 34 },
  retreat: { share: 1 / 3, minSize: 3, T: 4.5, dist: 20 },
  medic: { reach: 45, hurt: 0.8, behind: 3, w: 0.95 },
  escort: { reach: 18, ahead: 3, w: 0.7, keep: 7 },
  rally: { reach: 24, stop: 4.5, w: 0.55, keep: 9, dismay: 0.7 },
  scatter: { r: 14, T: 1.6 },
  wing: { reach: 26, mark: 3, every: 6, guard: 22, line: 16 },
  wake: { help: 0.5, walk: 2.6 },
};
const ROLE = { grunt: 'front', flak: 'front', heavy: 'front', shield: 'front', flamer: 'front', charger: 'front', sniper: 'ranged', artillery: 'ranged', bomber: 'ranged', blinker: 'ranged', carrier: 'ranged', medic: 'support',
  // the archetypes: who stands in a line with the others. Left out on purpose (they work alone or have their own movement):
  // a_burrow (under the ground), a_stalk (unseen), a_lull (an emplacement), a_mine, and every swarm kind (ai 'swarm': it flocks).
  a_brawl: 'front', a_split: 'front', a_hook: 'front', a_wall: 'front', a_jump: 'front', a_laser: 'ranged', a_lobber: 'ranged', a_tether: 'ranged', a_spot: 'ranged', a_trapper: 'support', a_miner: 'support', a_hazard: 'support', a_conduct: 'support', a_relink: 'support', a_jam: 'support', a_decoy: 'support' }; // (a_jam / a_decoy: a back-row slot in nest / battery, data/squads.js; their trick is roles.js's)
const SCATTER = { swarm: 1, rusher: 1 };
const P = (pair) => pair[Theme.idx ? 1 : 0];
const hyp = Math.hypot;
const _n = { x: 0, z: 0 };

// A short motif per kind of hostile, so each can be told by ear: [wave, [f0, f1, dur, gain, at] ...]. spawn = as it lands, attack = as it winds up.
const CUES = {
  grunt: { spawn: ['square', [330, 330, 0.05, 0.04, 0], [440, 440, 0.05, 0.04, 0.07]], attack: ['square', [520, 620, 0.09, 0.05, 0]] },
  flak: { spawn: ['sawtooth', [150, 110, 0.12, 0.05, 0]], attack: ['sawtooth', [180, 90, 0.16, 0.06, 0]] },
  rusher: { spawn: ['triangle', [900, 1300, 0.06, 0.04, 0], [900, 1300, 0.06, 0.04, 0.08], [900, 1300, 0.06, 0.04, 0.16]], attack: ['triangle', [1300, 1700, 0.05, 0.04, 0]] },
  sniper: { spawn: ['sine', [1500, 1500, 0.2, 0.035, 0]], attack: ['sine', [900, 2200, 0.3, 0.04, 0]] },
  heavy: { spawn: ['sawtooth', [70, 55, 0.3, 0.07, 0], [70, 55, 0.3, 0.07, 0.34]], attack: ['sawtooth', [60, 120, 0.4, 0.07, 0]] },
  artillery: { spawn: ['triangle', [220, 160, 0.14, 0.05, 0], [160, 110, 0.18, 0.05, 0.16]], attack: ['triangle', [300, 120, 0.3, 0.05, 0]] },
  bomber: { spawn: ['square', [260, 390, 0.08, 0.035, 0], [390, 260, 0.08, 0.035, 0.1]], attack: ['square', [200, 400, 0.14, 0.04, 0]] },
  drone: { spawn: ['sine', [1100, 1400, 0.07, 0.03, 0]], attack: ['sine', [1400, 1000, 0.08, 0.035, 0]] },
  swarm: { spawn: ['sine', [2000, 2400, 0.04, 0.02, 0]], attack: ['sine', [2400, 1900, 0.05, 0.02, 0]] },
  turret: { spawn: ['square', [660, 660, 0.04, 0.035, 0], [660, 660, 0.04, 0.035, 0.12], [990, 990, 0.08, 0.035, 0.24]], attack: ['square', [990, 990, 0.05, 0.04, 0]] },
  shield: { spawn: ['triangle', [196, 196, 0.16, 0.06, 0], [147, 147, 0.22, 0.06, 0.18]], attack: ['triangle', [147, 220, 0.2, 0.06, 0]] },
  flamer: { spawn: ['sawtooth', [240, 480, 0.25, 0.035, 0]], attack: ['sawtooth', [300, 700, 0.22, 0.04, 0]] },
  medic: { spawn: ['sine', [784, 784, 0.09, 0.04, 0], [988, 988, 0.09, 0.04, 0.1], [1175, 1175, 0.14, 0.04, 0.2]], attack: ['sine', [988, 1319, 0.12, 0.04, 0]] },
  charger: { spawn: ['sawtooth', [110, 220, 0.2, 0.06, 0]], attack: ['sawtooth', [140, 420, 0.3, 0.06, 0]] },
  blinker: { spawn: ['sine', [1800, 600, 0.12, 0.035, 0], [600, 1800, 0.12, 0.035, 0.13]], attack: ['sine', [1200, 2400, 0.08, 0.035, 0]] },
  carrier: { spawn: ['triangle', [330, 330, 0.12, 0.05, 0], [415, 415, 0.12, 0.05, 0.14], [494, 494, 0.2, 0.05, 0.28]], attack: ['triangle', [494, 330, 0.2, 0.05, 0]] },
  elite: { spawn: ['square', [220, 220, 0.14, 0.06, 0], [330, 330, 0.14, 0.06, 0.16], [440, 440, 0.26, 0.06, 0.32]], attack: ['square', [440, 660, 0.16, 0.05, 0]] },
  warden: { spawn: ['sawtooth', [82, 82, 0.4, 0.08, 0], [62, 62, 0.6, 0.08, 0.42]], attack: ['sawtooth', [62, 124, 0.4, 0.07, 0]] },
};

class Squad {
  /** @type {number} */ born = 0;
  /** @type {any} */ tpl = null;
  /** @type {number} */ keep = 0;
  /** @type {boolean} */ round = false;
  /** @type {boolean} */ broken = false;
  /** @type {any} */ pin = null;
  /** @type {number} */ pinUntil = 0;
  /** @type {boolean} */ fitDone = false;
  /** @type {any} */ joinTo = null;
  /** @type {number} */ regrouped = 0;
  /** @type {number} */ flanks = 0;
  /** @type {number} */ lagAt = 0;

  constructor(id) { this.id = id; /** @type {any[]} */ this.members = []; /** @type {any} */ this.leader = null; this.n0 = 0; this.state = 'advance'; /** @type {any} */ this.target = null; /** @type {any} */ this.rally = null; this.t = 0; this.retreated = false; /** @type {any} */ this.flanker = null; /** @type {any} */ this.flankWp = null; this.flankT = 0; this.flankNext = 0; this.cx = 0; this.cz = 0; }
}

export class Tactics {
  /** @type {boolean} */ _skip = false;
  /** @type {number} */ woke = 0;
  /** @type {number} */ helped = 0;

  constructor(game) {
    this.g = game; /** @type {Squad[]} */ this.all = []; this.nid = 1; /** @type {any} */ this.auto = null; this.keyed = new Map(); // all: every live squad (the readout is squads())
    this.mat = toonMat(); this.mods = new Modifiers(game, this.mat);
    this.cover = new BossCover(this.g);
    this.forms = new Formations(this); // templates, slots, the linked wall, leaders, synergy (formations.js)
    this.scatter = { x: 0, z: 0, r: 0, until: -1 };
    /** @type {any[]} */ this.minis = []; this.miniT = 0.3; this.miniMade = false; /** @type {any[]} */ this.acts = [];
    this.wing = /** @type {any} */ ({ mark: null, t: 1.5, sayT: 6, guard: null, guardSay: 0 });
    this.sqT = 0.3; /** @type {Record<string, number>} */ this.cueAt = {}; this._o = { x: 0, z: 0 };
    this.perf = /** @type {any} */ ({ ms: 0, frames: 0, max: 0, avg: 0 }); this._acc = 0;
    this.on = true;
  }

  // ---------------------------------------------------------------- squads
  _new() { const sq = new Squad(this.nid++); sq.born = this.g.time || 0; this.all.push(sq); return sq; }
  _leave(e) { const sq = e.squad; if (!sq) return; const i = sq.members.indexOf(e); if (i >= 0) sq.members.splice(i, 1); e.squad = null; if (sq.leader === e) sq.leader = null; if (sq.flanker === e) sq.flanker = null; if (e.slot) this.forms._free(e); e.isLead = false; }
  _join(sq, e) {
    if (e.squad === sq) return; this._leave(e); sq.members.push(e); e.squad = sq; if (sq.round) e.round = true; /* round: came in a scripted round, battle.leanOrb */ if (sq.members.length > sq.n0) sq.n0 = sq.members.length;
    if (!this.all.includes(sq)) this.all.push(sq); // a planned squad whose first member was held back by the frame budget
    sq.keep = 0; // (it has someone now: once it is empty again it goes like any other)
    if (sq.tpl) { this._slots(sq); this._lead(sq); } else { this._lead(sq); this._slots(sq); }
  }
  _lead(sq, want) {
    let best = want && want.alive ? want : null, bs = -1;
    if (!best && sq.tpl) best = this.forms.pickLead(sq); // a formation's flag goes to the slot its template names
    if (!best) for (const m of sq.members) { if (!m.alive) continue; const s = (m.def.elite ? 100 : 0) + (m.role === 'front' ? 50 : 0) + (m.def.cost || 1); if (s > bs) { bs = s; best = m; } }
    sq.leader = best; for (const m of sq.members) m.isLead = m === best;
  }
  _slots(sq) {
    if (sq.tpl) return this.forms.assign(sq);
    const S = TACTICS.slot; let f = 0, r = 0, s = 0;
    for (const m of sq.members) {
      if (m === sq.leader) { m._slot = null; continue; }
      if (m.role === 'front') { f++; m._slot = { lat: (f % 2 ? 1 : -1) * Math.ceil(f / 2) * S.gap, back: 0 }; }
      else if (m.role === 'ranged') { r++; m._slot = { lat: (r % 2 ? 1 : -1) * (Math.ceil(r / 2) - 0.5) * S.gap, back: S.back }; }
      else { m._slot = { lat: (s % 2 ? 1 : -1) * Math.ceil(s / 2) * S.gap, back: S.support }; s++; }
    }
  }
  form(list, opts = {}) { const sq = this._new(); for (const e of list) if (e && e.alive) { if (!e.role) e.role = ROLE[e.def.ai] || 'front'; this._join(sq, e); } if (opts.leader) { this._lead(sq, opts.leader); this._slots(sq); } return sq; }
  // ---- formations (formations.js): the small stable surface other systems use
  plan(tpl, opts) { return this.forms.plan(tpl, opts); }                 // an empty squad of this template: pass it as spawn option `squad`
  squads() { return this.forms.squads(); }                               // [{ id, tpl, name, job, counter, state, alive, n0, leader, members, x, z, asleep }] (rows are reused: read, do not keep)
  readout() { return this.forms.readout(); }                             // the same as text, one squad a line (debug)
  wallHit(x, z, dx, dz, maxT) { return this.forms.wallHit(x, z, dx, dz, maxT); } // a straight shot against a linked wall: null or { t, e }
  intake(e, d, info) { return this.forms.intake(e, d); }                 // (info: Enemy.takeDamage's hit, unused here) damage a squad member takes (a ward link lowers it; the wall's facing is wallHit's job, not this)
  quiet(e, ang, o) { return this.cover.quiet(e, ang, o); }               // Enemy.shoot asks first: true = no unmarked bullet now (a boss fight is on; bosscover.js)
  keepForm(orig, cut) { return keepForm(orig, cut, this.forms.allowed); }   // a thinned scripted group keeps the least its formation needs (data/squads.js)
  waveOpts(list, o) { return this.forms.waveOpts(list, o); }             // spawn options for a scripted round: a planned formation + its drop shape when the list makes one
  breach(e, sec) { return this.forms.breach(e, sec); }                   // a weapon knocks e's plate off for sec seconds (combat.js, prt-weapons): its wall links drop, counted as a wall break
  post(e, out) { return this.forms.post(e, out); }                       // where the formation wants e to stand
  behindWall(e, out) { return this.forms.behindWall(e, out); }           // a point behind its squad's front line
  backPoint(e, out) { return this.forms.behindWall(e, out); }            // (the same, under the name roles.js asks for)
  wallLen(x, z, dx, dz, max) { return this.forms.wallLen(x, z, dx, dz, max); } // how far a line gets before a linked wall's front stops it
  onGuardBreak(e) { return this.forms.onGuardBreak(e); }                 // armour.js: a guard has broken (a bearer's links drop)
  fallback(e) { return this.forms.fallback(e); }                         // armour.js: where a hurt back-liner falls back to, or null
  mayAct(e) { return this.forms.mayAct(e); }                             // false while the squad wants this member to hold its turn
  onSiege(e, x, z, r, T) { return this.forms.onSiege(e, x, z, r, T); }   // a siege mark: a squad-mate lays a slow field under it
  screenPoint(e, out) { return this.forms.screenPoint(e, out); }         // where a swarm screen for e's pack should gather
  scatterAt(x, z, r = TACTICS.scatter.r, T = TACTICS.scatter.T) { const S = this.scatter; S.x = x; S.z = z; S.r = r; S.until = this.g.time + T; }

  onSpawn(e, opts = {}) {
    if (!this.on || !e || e.def.holo || e.def.mini) return;
    if (!e.isBoss && !opts.noMod) { try { this.mods.roll(e, opts.mod); } catch (err) { report('tactics:modRoll', err); /* a marker is decoration */ } }
    const role = ROLE[e.def.ai]; if (!role || e.isBoss) return;
    e.role = role; if (opts.noSquad) return; // raiders with a goal join too: they take turns and fall back with the rest, but keep their own target // it still uses the ground like its role, just not in a squad
    const g = this.g, key = opts.squad; let sq = null;
    if (key) { sq = typeof key === 'object' ? key : this.keyed.get(key); if (!sq) { sq = this._new(); this.keyed.set(key, sq); } }
    else {
      // arrivals close together in time and place are one squad
      let bd = TACTICS.joinDist; for (const o of this.all) { if (g.time - o.born > TACTICS.joinGap * 3 || o.members.length >= TACTICS.squadMax || o.state !== 'advance' || !o.members.length) continue; const d = hyp(e.x - o.members[0].x, e.z - o.members[0].z); if (d < bd) { bd = d; sq = o; } }
      if (!sq) { sq = this._new(); sq.born = g.time; }
    }
    this._join(sq, e);
  }

  // the squad fights what its leader fights
  target(e, tgt) {
    const sq = e.squad;
    if (sq.pin && sq.pin.alive && sq.pinUntil > this.g.time && !e.goal) return (sq.target = sq.pin); // seam (cmb-armour, allies.js orders): the wingmate holds this squad's eye for a few seconds so its back is the player's
    if (sq.leader === e || !sq.leader) { sq.target = tgt; return tgt; }
    const t = sq.target; return t && t.alive !== false && !e.goal ? t : tgt;
  }

  _squadThink(sq) {
    const g = this.g, T = TACTICS, ms = sq.members;
    for (let i = ms.length - 1; i >= 0; i--) if (!ms[i].alive) { ms[i].squad = null; ms.splice(i, 1); }
    if (!ms.length) return sq.keep > g.time; // a planned formation waits a while for members the frame budget held back
    if ((!sq.leader || !sq.leader.alive) && !sq.broken) { this._lead(sq); this._slots(sq); }
    let cx = 0, cz = 0, moving = false; for (const m of ms) { cx += m.x; cz += m.z; if (m.mv) moving = true; }
    sq.cx = cx /= ms.length; sq.cz = cz /= ms.length;
    if (!sq.tpl && !sq.fitDone && g.time - (sq.born || 0) > FORM.fitAfter) this.forms.fit(sq); // a group that arrived together may be one of the formations (data/squads.js)
    if (sq.tpl && ms.length === 1 && !sq.broken && g.time - (sq.born || 0) > 3 && !this.forms.waiting(sq)) this.forms.unmake(sq); // one left: no formation (not while the rest of a planned one are still on their way in)
    // nobody fights alone: a squad of one joins the nearest squad with room
    if (ms.length === 1 && !sq.tpl && sq.state === 'advance' && g.time - (sq.born || 0) > 2) { let to = null, bd = 34; for (const o of this.all) { if (o === sq || o.state !== 'advance' || !o.members.length || o.members.length >= T.squadMax) continue; const d = hyp(o.cx - cx, o.cz - cz); if (d < bd) { bd = d; to = o; } } if (to) { this._join(to, ms[0]); return false; } }
    // taking turns: while one member's marked move is in flight, the others hold theirs back a moment
    if (moving && !sq.broken) for (const m of ms) if (!m.mv && m.mcd !== undefined && m.mcd < 0.9) m.mcd = 0.9 + rand(0.5); // (a squad that has lost its leader has lost its turn-taking too)
    const tg = sq.target && sq.target.alive !== false ? sq.target : g.player, L = sq.leader;
    // cut to a third: fall back toward friends (or just away), then come again
    if (sq.state === 'advance' && !sq.retreated && sq.n0 >= T.retreat.minSize && ms.length <= Math.max(1, Math.floor(sq.n0 * T.retreat.share + 1e-6))) {
      let to = null, bd = 70; for (const o of this.all) { if (o === sq || o.state !== 'advance' || o.members.length < 2) continue; const d = hyp(o.cx - cx, o.cz - cz); if (d < bd && d > 6) { bd = d; to = o; } }
      let rx, rz;
      if (to) { rx = to.cx; rz = to.cz; sq.joinTo = to; }
      else { const dx = cx - tg.x, dz = cz - tg.z, d = hyp(dx, dz) || 1; rx = cx; rz = cz; for (const k of [1, 0.6, 0.3]) { const x = cx + (dx / d) * T.retreat.dist * k, z = cz + (dz / d) * T.retreat.dist * k; if (g.world.inside(x, z)) { rx = x; rz = z; break; } } sq.joinTo = null; }
      sq.state = 'retreat'; sq.retreated = true; sq.t = T.retreat.T; sq.rally = { x: rx, z: rz };
      if (L) g.floatText(L.x, 3.9, L.z, P(['Back to the queue!', 'FALL BACK']), 'warn');
    } else if (sq.state === 'retreat') {
      sq.t -= T.squadThink; let far = false; for (const m of ms) if (hyp(m.x - sq.rally.x, m.z - sq.rally.z) > 4.5) far = true;
      if (sq.t <= 0 || !far) {
        sq.state = 'advance'; sq.regrouped = (sq.regrouped || 0) + 1;
        if (L) g.floatText(L.x, 3.9, L.z, P(['Round two!', 'REGROUPED']), 'warn');
        const to = sq.joinTo; if (to && this.all.includes(to) && to.members.length && to.members.length + ms.length <= T.squadMax + 2) { for (const m of ms.slice()) this._join(to, m); return false; }
        sq.n0 = ms.length;
      }
    }
    // one front-liner swings wide to come in from the side
    if (sq.tpl && sq.state === 'advance' && tg) this.forms.think(sq, tg, T.squadThink); // a formation moves, locks, pushes and re-forms as one (formations.js)
    if (sq.state === 'advance' && L && tg && !sq.tpl) {
      const dl = hyp(tg.x - L.x, tg.z - L.z);
      if (sq.flankWp) { sq.flankT -= T.squadThink; const f = sq.flanker; if (!f || !f.alive || sq.flankT <= 0 || hyp(f.x - sq.flankWp.x, f.z - sq.flankWp.z) < 3) { sq.flankWp = null; sq.flankNext = g.time + T.flank.again; sq.flanks = (sq.flanks || 0) + (f && f.alive ? 1 : 0); } }
      else if (g.time > sq.flankNext && dl > T.flank.near && dl < T.flank.far) {
        let f = null, fs = 0; for (const m of ms) if (m !== L && m.role === 'front' && m.def.speed > fs && m.def.ai !== 'shield') { fs = m.def.speed; f = m; }
        if (f && ms.length >= 3) {
          const ux = (tg.x - L.x) / dl, uz = (tg.z - L.z) / dl;
          for (const s of Math.random() < 0.5 ? [1, -1] : [-1, 1]) { const x = tg.x - ux * 3 - uz * s * T.flank.side, z = tg.z - uz * 3 + ux * s * T.flank.side; if (g.world.inside(x, z) && (!g.world.reachable || g.world.reachable(f.x, f.z, x, z))) { sq.flanker = f; sq.flankWp = { x, z }; sq.flankT = T.flank.T; break; } }
          if (!sq.flankWp) sq.flankNext = g.time + 4;
        }
      }
    }
    return true;
  }

  // ---------------------------------------------------------------- one hostile's decision (on a timer)
  _think(e) {
    const g = this.g, W = g.world, T = TACTICS, c = e._tc || (e._tc = { mode: null, w: 0, x: 0, z: 0, stop: 1, hold: 0 });
    const set = (mode, x, z, w, stop = 1.2, hold = 0) => { if (c.mode !== mode) { c.t0 = g.time; c.at = false; } c.mode = mode; c.x = x; c.z = z; c.w = w; c.stop = stop; c.hold = hold; if (mode !== 'high') c.path = null; };
    const clear = () => { c.mode = null; c.w = 0; c.hold = 0; c.path = null; c.blocked = false; };
    if (e.isBoss || e.def.holo || !(e.def.speed > 0) || e.def.fly || (e.mini && e.mini.state !== 'fight')) return clear();
    const sq = e.squad, tgt = e._tgt && e._tgt.alive !== false ? e._tgt : g.player, dist = hyp(tgt.x - e.x, tgt.z - e.z) || 0.01, range = e.def.range || 18, ai = e.def.ai;
    this.forms.each(e);
    decide: {
      if (e.yieldPt) { set('retreat', e.yieldPt.x, e.yieldPt.z, 1, 3); break decide; } // a boss fight is on: off to the boss's flank (bosscover.js)
      if (sq && sq.state === 'retreat') { set('retreat', sq.rally.x, sq.rally.z, 1, 2.5); break decide; }
      if (e.goal) { clear(); break decide; } // a raider heads for its goal: no cover, flank or formation, only the retreat above
      if (sq && sq.tpl && !sq.broken && this.forms.decide(e, sq, set, tgt, dist, false)) break decide; // its place in the formation comes first
      if (ai === 'medic') { // the worst hurt, wherever they are; then stand on the far side of them
        let pt = e.patient && e.patient.alive && e.patient.hp < e.patient.maxHp ? e.patient : null;
        if (!pt) { let bf = T.medic.hurt; for (const o of g.enemies) { if (o === e || !o.alive || o.def.ai === 'medic' || o.def.ai === 'swarm' || o.state === 'drop') continue; const f = o.hp / o.maxHp; if (f < bf && hyp(o.x - e.x, o.z - e.z) < T.medic.reach) { bf = f; pt = o; } } }
        if (pt) { const dx = pt.x - tgt.x, dz = pt.z - tgt.z, d = hyp(dx, dz) || 1; e.tacPatient = pt; set('heal', pt.x + (dx / d) * (T.medic.behind + pt.radius), pt.z + (dz / d) * (T.medic.behind + pt.radius), T.medic.w, 1.4, 0.5); break decide; }
      }
      if (ai === 'shield' && dist > T.escort.keep) { // screen the nearest ranged friend
        let best = null, bd = T.escort.reach; for (const o of sq ? sq.members : g.enemies) { if (!o.alive || o.role !== 'ranged') continue; const d = hyp(o.x - e.x, o.z - e.z); if (d < bd) { bd = d; best = o; } }
        if (best) { const dx = tgt.x - best.x, dz = tgt.z - best.z, d = hyp(dx, dz) || 1; e.tacWard = best; set('escort', best.x + (dx / d) * (T.escort.ahead + best.radius), best.z + (dz / d) * (T.escort.ahead + best.radius), T.escort.w, 1.2, 0.6); break decide; }
      }
      if (ai === 'grunt' && !e.def.elite && dist > T.rally.keep) { // gather round a banner
        let best = null, bd = T.rally.reach; for (const o of g.enemies) { if (!o.alive || o === e || !o.mech || !(o.def.elite || o.isBoss)) continue; const d = hyp(o.x - e.x, o.z - e.z); if (d < bd) { bd = d; best = o; } }
        e.rallyTo = best; if (best && bd > T.rally.stop + 1.5) { set('rally', best.x, best.z, T.rally.w, T.rally.stop); break decide; }
      } else e.rallyTo = null;
      if (e.role === 'ranged' && g.structs) { // high ground: hold it if you have it, climb to it if it is near
        const gy = e.gy || 0, ty = tgt.gy || 0;
        if (gy > ty + T.high.gain && e.los && dist < range) { set('high', e.x, e.z, 0, 99, 0.92); e.onHigh = true; break decide; }
        e.onHigh = false;
        if (c.mode === 'high' && c.path) { if (g.time - c.t0 > T.high.giveUp) { e._hiBan = g.time + T.high.ban; clear(); } else break decide; }
        if (!(e._hiBan > g.time) && !(e._hiNext > g.time) && ai !== 'blinker') {
          e._hiNext = g.time + T.high.every;
          let bd = T.high.reach, pick = null, pr = null;
          for (const d of g.structs.decks) {
            if (d.dead || !d.ramps || !d.ramps.length || d.y < gy + T.high.gain || hyp(d.x - tgt.x, d.z - tgt.z) > range * 1.05) continue;
            for (const r of d.ramps) { const fx = r.x - r.dir[0] * (r.hx + 0.9), fz = r.z - r.dir[1] * (r.hz + 0.9), dd = hyp(fx - e.x, fz - e.z); if (dd < bd && W.inside(fx, fz)) { bd = dd; pick = d; pr = r; } }
          }
          if (pick) {
            const cl = (v, a, b) => (b < a ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
            const path = [{ x: pr.x - pr.dir[0] * (pr.hx + 0.9), z: pr.z - pr.dir[1] * (pr.hz + 0.9) }, { x: pr.x + pr.dir[0] * (pr.hx + 0.6), z: pr.z + pr.dir[1] * (pr.hz + 0.6) }, { x: cl(tgt.x, pick.x - pick.hx + 1.2, pick.x + pick.hx - 1.2), z: cl(tgt.z, pick.z - pick.hz + 1.2, pick.z + pick.hz - 1.2) }];
            set('high', path[2].x, path[2].z, T.high.w, 1.3, 0.9); c.path = path; c.pi = 0; break decide;
          }
        }
      }
      if (e.role === 'front' && ai !== 'charger' && !e.mv && e.cd > T.cover.minCd && dist < range * 1.25 && dist > 5) { // between attacks: put something solid in the way
        if (c.mode === 'cover') break decide;
        let best = /** @type {{ x: number, z: number } | null} */ (null), bs = 1e9; const R = T.cover.reach;
        const scanCover = (/** @type {any} */ o) => {
          if (!o.alive || (o.h || 2) < 1.3 || o.explosive) return;
          const ex = o.x - e.x, ez = o.z - e.z; if (ex > R || ex < -R || ez > R || ez < -R) return;
          const ux = o.x - tgt.x, uz = o.z - tgt.z, l = hyp(ux, uz); if (l < 4) return;
          const hf = Math.max(o.hx || 0.5, o.hz || 0.5) + e.radius + 0.5, x = o.x + (ux / l) * hf, z = o.z + (uz / l) * hf, s = hyp(x - e.x, z - e.z); if (s < bs && s < R) { bs = s; best = { x, z }; }
        };
        if (W.forEachObInBox) W.forEachObInBox(e.x - R, e.z - R, e.x + R, e.z + R, scanCover);
        else for (let i = 0; i < W.obstacles.length; i++) scanCover(W.obstacles[i]);
        if (best && W.inside(best.x, best.z) && !W.los(best.x, best.z, tgt.x, tgt.z)) { set('cover', best.x, best.z, T.cover.w, 0.9, T.cover.hold); e.covers = (e.covers || 0) + 1; break decide; }
      }
      if (sq && sq.flanker === e && sq.flankWp) { set('flank', sq.flankWp.x, sq.flankWp.z, T.flank.w, 2.5); break decide; }
      if (sq && sq.leader && sq.leader !== e && e._slot && (dist > range * 0.85 || !e.los)) { // on the way in: keep the line
        const L = sq.leader, tg = sq.target && sq.target.alive !== false ? sq.target : g.player, dx = tg.x - L.x, dz = tg.z - L.z, d = hyp(dx, dz) || 1, ux = dx / d, uz = dz / d;
        const sx = L.x + uz * e._slot.lat - ux * e._slot.back, sz = L.z - ux * e._slot.lat - uz * e._slot.back, off = hyp(sx - e.x, sz - e.z);
        if (off > T.slot.lag && e.role === 'front') sq.lagAt = g.time; // the leader waits for the line
        set('slot', sx, sz, off > T.slot.lag ? T.slot.catchUp : T.slot.w, 1.3); break decide;
      }
      if (sq && sq.tpl && !sq.broken && this.forms.decide(e, sq, set, tgt, dist, true)) break decide; // (a nest's guns: only once no deck is in reach)
      clear();
    }
    // a point behind a wall is not worth a path search: until it is in sight the hostile moves its own way (retreats excepted, which slide along walls)
    c.blocked = c.w > 0 && c.mode !== 'high' && c.mode !== 'retreat' && c.mode !== 'cover' && c.mode !== 'heal' && hyp(c.x - e.x, c.z - e.z) > 3 && !W.los(e.x, e.z, c.x, c.z);
    if (c.blocked && c.mode === 'form') c.hold = 0; // its slot is behind something: it walks its own way there, at full pace
  }

  // per frame, from Enemy.update: blend the hostile's own movement with where its decision wants it
  steer(e, dt, mx, mz) {
    const o = this._o; o.x = mx; o.z = mz;
    if (!this.on) return o;
    const t0 = performance.now(), g = this.g, S = this.scatter;
    if (S.until > g.time && SCATTER[e.def.ai]) { const dx = e.x - S.x, dz = e.z - S.z, d = hyp(dx, dz) || 1; if (d < S.r) { o.x = dx / d + Math.sin(e.t * 9) * 0.4; o.z = dz / d + Math.cos(e.t * 9) * 0.4; e.scattered = g.time; } }
    else {
      const c = e._tc, sq = e.squad;
      if (sq && sq.leader === e && g.time - sq.lagAt < 0.6 && !e.los) { o.x = mx * TACTICS.slot.leaderWait; o.z = mz * TACTICS.slot.leaderWait; }
      if (c && c.w + c.hold > 0 && !c.blocked && !(c.mode === 'cover' && e.cd <= 0.25)) {
        let x = c.x, z = c.z;
        if (c.path) { const p = c.path[c.pi]; x = p.x; z = p.z; if (hyp(x - e.x, z - e.z) < 1.3 && c.pi < c.path.length - 1) { c.pi++; x = c.path[c.pi].x; z = c.path[c.pi].z; } }
        const dx = x - e.x, dz = z - e.z, d = hyp(dx, dz);
        if (d <= c.stop && (!c.path || c.pi === c.path.length - 1)) { const k = 1 - c.hold; o.x = mx * k; o.z = mz * k; c.at = true; }
        else if (c.w > 0 && d > 0.001) { const w = c.w; o.x = mx * (1 - w) + (dx / d) * w; o.z = mz * (1 - w) + (dz / d) * w; }
      }
    }
    this._acc += performance.now() - t0;
    return o;
  }

  // ---------------------------------------------------------------- deaths
  _fall(e) { // a leader, an elite or a boss has gone: swarms scatter, the raiders that rallied to it lose heart
    const g = this.g; this.scatterAt(e.x, e.z);
    let n = 0; for (const o of g.enemies) if (o.alive && o.rallyTo === e) { o.rallyTo = null; control(o, 'stun', TACTICS.rally.dismay); n++; }
    if (n) g.floatText(e.x, 4.6, e.z, P(['Oh no, Chef!', 'COMMAND LOST']), 'warn');
  }
  onDeath(e) {
    if (!this.on) return;
    try { if (e.recalled) this.mods.drop(e); else this.mods.onDeath(e); } catch (err) { report('tactics:modDeath', err); /* decoration */ } // (recalled, not defeated: no cook-off)
    const sq = e.squad, led = sq && sq.leader === e;
    if (sq) { const tpl = !!sq.tpl; this._leave(e); if (tpl) { try { this.forms.fallen(sq, e, led); } catch (err) { report('tactics:fallen', err); } } if (sq.members.length && !sq.broken) { this._lead(sq); this._slots(sq); } } // a formation that loses its leader is broken for a while: nobody carries the flag
    if (!e.recalled && (led || e.def.elite || e.isBoss)) this._fall(e);
    if (this.wing.mark === e) this.wing.mark = null;
    if (e.mini) this._miniDown(e);
  }

  // ---------------------------------------------------------------- mini-boss
  spawnMini(id, x, z) {
    const g = this.g; id = id || (g.mission && g.mission.id); if (!MINIBOSSES[id]) return null;
    if (x === undefined) {
      // beside the side objective if that is far enough from the player to be a surprise, otherwise further out past it
      const side = g.content && g.content.side, sp = side && side.pos, pl = g.player, c = sp || pl, far = MINI.wake + 5; let p = null;
      for (let i = 0; i < 28 && !p; i++) { const r0 = (sp ? 4.5 : far + 3) + i * 2, q = g.world.freePoint(c.x, c.z, r0, r0 + 5); if (q && g.world.inside(q.x, q.z) && hyp(q.x - pl.x, q.z - pl.z) >= far && (!g.world.reachable || g.world.reachable(pl.x, pl.z, q.x, q.z))) p = q; }
      if (!p) return null;
      x = p.x; z = p.z;
    }
    const e = makeMini(g, id, x, z); if (!e) return null;
    e.gy = g.structs ? g.structs.heightAt(x, z, 0) : 0; e.heading = e.aim = Math.atan2(g.player.x - x, g.player.z - z);
    if (g.drops) { try { g.drops.berth(e, 'boss'); } catch (err) { report('tactics:berth', err); } } // it waits packed in a carrier and unfolds when it wakes (drops.js)
    this.minis.push(e); return e;
  }
  _miniDown(e) {
    const g = this.g, v = miniBounty(g), rp = e._rm; // a bounty worth walking over for, paid in full (data/economy.js)
    const x = rp ? rp.dx : e.x, z = rp ? rp.dz : e.z;
    if (g.stats) g.stats.miniDown = true;
    g.dropScrap(x, z, v, true); if (g.zones && g.zones.orb) { g.zones.orb(x + 1.2, z, 'mend'); g.zones.orb(x - 1.2, z); }
    let gone = null; try { gone = miniFallen(e); } catch (err) { report('tactics:miniFallen', err); } // its calls stop and whoever it called loses heart (miniboss.js)
    g.banner(gone || [`${e.name[0]} is off home! A big tip for you.`, `${e.name[1]} DOWN // BOUNTY PAID`], 'good', gone ? 3.6 : 2.6);
    g.audio.play('win', { vol: 0.35 }); if (g.miniBoss === e) g.miniBoss = null; e.mini.state = 'down';
  }
  barTarget() { const m = this.g.miniBoss; return m && m.alive ? m : null; }
  _minis(dt) {
    const g = this.g, pl = g.player;
    // built in the first moments (during the opening pass), so the cost of building its frame is not felt mid-fight
    try { callsTick(g); } catch (err) { report('tactics:callsTick', err); } // whoever a mini-boss has called: their pay and its cap (miniboss.js)
    if (!this.miniMade && (this.miniT -= dt) <= 0) { this.miniMade = true; const t0 = performance.now(); try { this.spawnMini(); } catch (err) { report('tactics:spawnMini', err); } this.perf.build = performance.now() - t0; this._skip = true; }
    for (let i = this.minis.length - 1; i >= 0; i--) {
      const e = this.minis[i], S = e.mini;
      if (!e.alive) { this.minis.splice(i, 1); continue; }
      const d = hyp(pl.x - e.x, pl.z - e.z), dp = hyp(pl.x - S.post.x, pl.z - S.post.z);
      if (S.state === 'post' || S.state === 'back') {
        // not on the roster: it stands (or walks home) and is posed here
        if (S.state === 'back') { const dx = S.post.x - e.x, dz = S.post.z - e.z, l = hyp(dx, dz); e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.1 * dt); if (l > 1) { if ((S.navT = (S.navT || 0) - dt) <= 0) { S.navT = 0.4; S.nav = g.world.navDir && !g.world.los(e.x, e.z, S.post.x, S.post.z) && g.world.navDir(e.x, e.z, S.post.x, S.post.z, _n) && (_n.x || _n.z) ? { x: _n.x, z: _n.z } : null; } if (S.nav) e._move(dt, S.nav.x, S.nav.z); else e._move(dt, dx / l, dz / l); } else { S.state = 'post'; e._move(dt, 0, 0); } if (g.structs) e.gy = g.structs.heightAt(e.x, e.z, e.gy || 0); }
        else { e.vx = e.vz = 0; e.aim += Math.max(-dt, Math.min(dt, Math.atan2(Math.sin(Math.atan2(pl.x - e.x, pl.z - e.z) - e.aim), Math.cos(Math.atan2(pl.x - e.x, pl.z - e.z) - e.aim)))); }
        e.t += dt; e._pose(dt);
        if (pl.alive && g.state === 'play' && d < MINI.wake * (g.boss && g.boss.alive && g.boss.isBoss !== false ? MINI.bossWake : 1) && (d < MINI.wake * 0.6 * (g.boss && g.boss.alive && g.boss.isBoss !== false ? MINI.bossWake : 1) || g.world.los(e.x, e.z, pl.x, pl.z))) {
          if (g.director && g.director.makeRoom) g.director.makeRoom(1); // the frame budget is a hard limit: its room is made before it joins
          S.state = 'fight'; S.awayT = 0; e.untargetable = false; e.state = 'fight'; g.enemies.push(e); g.miniBoss = e;
          if (!S.seen && g.drops) { try { g.drops.unberth(e); } catch (err) { report('tactics:unberth', err); } }
          try { miniWake(e, !S.seen); } catch (err) { report('tactics:miniWake', err); } // its escort lands with it, and its calls start (miniboss.js)
          if (!S.seen) { S.seen = true; g.app.ui.nameCard(P(e.name), P(miniLine(e)), 1.7, 'boss inset') /* a strip at the lower left: full size, the name lay across the frame while it unfolded out of its carrier */; g.audio.play('warn3', { vol: 0.7 }); this.cue(e, 'spawn', true); }
        }
      } else if (S.state === 'fight') {
        miniTick(e, dt);
        if (!g.miniBoss || !g.miniBoss.alive) g.miniBoss = e;
        if (dp > MINI.leash && d > MINI.leash * 0.6) { S.awayT += dt; if (S.awayT > MINI.leashT && !e.mv) { S.state = 'back'; e.untargetable = true; const k = g.enemies.indexOf(e); if (k >= 0) g.enemies.splice(k, 1); if (g.miniBoss === e) g.miniBoss = null; if (e.beam) { e.beam.release(); e.beam = null; } g.floatText(e.x, 4.4, e.z, P(['Back to my corner.', 'RETURNING TO POST']), 'warn'); } }
        else S.awayT = 0;
      }
    }
  }

  // ---------------------------------------------------------------- sounds: one short motif per kind of hostile
  cue(e, kind, force) {
    const a = this.g.audio; if (!a || !a.ctx || !(a.vol > 0) || !a.tone) return false;
    const key = e.isBoss && CUES[e.type] ? e.type : e.def.ai, C = CUES[key]; if (!C || !C[kind]) return false;
    const now = performance.now(); if (!force && now - (this.cueAt[kind] || 0) < (kind === 'spawn' ? 140 : 90)) return true;
    this.cueAt[kind] = now;
    const [wave, ...notes] = C[kind], k = e.def.elite ? 0.8 : 1; // the bigger version sings lower
    for (const n of notes) a.tone(wave, n[0] * k, n[1] * k, n[2], n[3] * (kind === 'spawn' ? 1 : 1.2), { t: n[4] || 0 });
    return true;
  }

  // ---------------------------------------------------------------- story reactions
  // market: the sleeper is awake. Half the time it stops to help; otherwise it wanders off home, waving.
  onWake(e, st) {
    const g = this.g; if (Theme.idx || !g.player || g.state !== 'play') return;
    const pl = g.player, kind = (Math.random() * 7) | 0, pool = this._villPool || (this._villPool = new Map());
    let list = pool.get(kind), m = list && list.length ? list.pop() : null;
    if (!m) {
      const b = new Builder(); villager(b, false, kind, 1);
      m = b.build(); m.traverse((/** @type {any} */ o) => { if (o.isMesh) { o.castShadow = true; o.userData.dyn = true; } });
    }
    const sc = 0.8 + e.radius * 0.25;
    m.scale.setScalar(sc); m.rotation.set(0, 0, 0); m.position.set(st.x, st.y || 0, st.z); g.scene.add(m);
    const help = Math.random() < TACTICS.wake.help, dx = st.x - pl.x, dz = st.z - pl.z, d = hyp(dx, dz) || 1;
    this.woke = (this.woke || 0) + 1; this.helped = (this.helped || 0) + (help ? 1 : 0);
    if (help) {
      g.floatText(st.x, 2.6, st.z, ['Here, take this!', 'Go on, you can do it!', 'Have a biscuit!'][(Math.random() * 3) | 0], 'cozy');
      if (g.zones && g.zones.orb) g.zones.orb(st.x - (dx / d) * 2.2, st.z - (dz / d) * 2.2, Math.random() < 0.5 ? 'mend' : undefined);
      if (g.fx._hearts) g.fx._hearts(st.x, 2, st.z, 3); if (pl.mech && pl.mech.emote) pl.mech.emote('cheer', 0.6);
    } else g.floatText(st.x, 2.6, st.z, ['Thank you!', 'Bye-bye!', 'Home time!', 'What a nap!'][(Math.random() * 4) | 0], 'cozy');
    const away = fleeDir(g, st.x, st.z); // home the way that keeps clear of whoever is still awake (bystanders.js)
    this.acts.push({ m, kind, sc, t: 0, T: TACTICS.wake.walk + (help ? 0.8 : 0), wait: help ? 0.8 : 0.2, ux: away ? away.x : dx / d, uz: away ? away.z : dz / d, y: st.y || 0 });
  }
  _acts(dt) {
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const a = this.acts[i]; a.t += dt; const m = a.m, w = a.t - a.wait;
      if (w > 0) { m.position.x += a.ux * 3.4 * dt; m.position.z += a.uz * 3.4 * dt; m.rotation.y = Math.atan2(a.ux, a.uz) + Math.sin(a.t * 3) * 0.5; }
      else m.rotation.y = Math.atan2(-a.ux, -a.uz);
      m.position.y = a.y + Math.abs(Math.sin(a.t * 9)) * 0.22; m.rotation.z = Math.sin(a.t * 11) * 0.12; // a hop and a wave
      if (a.t > a.T) { const k = Math.max(0, 1 - (a.t - a.T) / 0.3); m.scale.setScalar(k * (a.sc || 1)); if (k <= 0) { this._dropAct(a); this.acts.splice(i, 1); } }
    }
  }
  _dropAct(a) {
    if (a.m.parent) a.m.parent.remove(a.m);
    if (this._villPool && a.kind !== undefined) {
      let list = this._villPool.get(a.kind);
      if (!list) this._villPool.set(a.kind, (list = []));
      list.push(a.m);
    } else a.m.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); });
  }

  // war: the wingmate picks out what matters and stands over a pilot who has just woken
  _wing(dt) {
    const g = this.g, A = g.allies, Wg = this.wing, T = TACTICS.wing; if (!A || !A.count) { Wg.mark = null; Wg.guard = null; return; }
    Wg.t -= dt; Wg.sayT -= dt; if (Wg.t > 0) return; Wg.t = 1;
    const pl = g.player, war = Theme.idx === 1;
    let best = null, bs = 0;
    for (const e of g.enemies) { if (!e.alive || e.untargetable || e.def.holo) continue; const d = hyp(e.x - pl.x, e.z - pl.z); if (d > T.reach) continue; const s = (e.def.ai === 'medic' ? 5 : 0) + (e.mini ? 4 : 0) + (e.mod ? 3 : 0) + (e.def.elite ? 2 : 0) + (e.exposeT > 0 ? 2 : 0); if (s > bs) { bs = s; best = e; } }
    if (best && best !== Wg.mark && !(Wg.next > g.time)) {
      Wg.mark = best; Wg.next = g.time + T.every; Wg.calls = (Wg.calls || 0) + 1; best.markT = Math.max(best.markT || 0, T.mark);
      g.floatText(best.x, 4.4, best.z, P(['This one first!', 'WING // MARKED']), 'warn'); g.fx.ring(best.x, best.z, best.radius + 2.2, best.radius + 0.4, 0.45, war ? 0x2ee6ff : 0xffd84a, 2);
      if (Wg.sayT <= 0) { Wg.sayT = T.line; const nm = P(best.name || ['that one', 'CONTACT']); g.banner(war ? `T.A.B.S.: WING HAS ${String(nm).toUpperCase()} MARKED. HIT IT NOW.` : `Tabs: "Your friend is pointing at ${nm}."`, 'info', 2.2, 'fluff'); }
    } else if (Wg.mark && (!Wg.mark.alive || hyp(Wg.mark.x - pl.x, Wg.mark.z - pl.z) > T.reach + 6)) Wg.mark = null;
    // a pilot out in the open
    Wg.guard = null;
    if (war && g.remains && g.remains.pilots) {
      // a pilot who is out of the husk and has not yet got away (remains.js: st 1..4), nearest the player
      let bd = T.guard; for (const q of g.remains.pilots) { if (!(q.st >= 1 && q.st < 5) || !q.g) continue; const x = q.g.position.x, z = q.g.position.z, d = hyp(x - pl.x, z - pl.z); if (d < bd) { bd = d; Wg.guard = { x, z, r: 0.8 }; } }
      if (Wg.guard && g.time > Wg.guardSay) { Wg.guardSay = g.time + 20; Wg.guards = (Wg.guards || 0) + 1; g.floatText(Wg.guard.x, 4, Wg.guard.z, 'WING // COVERING PILOT', 'grim'); if (Wg.sayT <= 4) { Wg.sayT = T.line; g.banner('T.A.B.S.: WING IS STANDING OVER THE PILOT. THEY WALK OUT OF THIS.', 'good', 2.4); } }
    }
  }
  wingTarget(a) { const m = this.wing.mark; return m && m.alive && !m.untargetable && hyp(m.x - a.x, m.z - a.z) < 22 ? m : null; }
  // where a wingmate should stand, or null for its usual slot beside the player
  wingPost(a) {
    const rem = this.wing.guard; if (!rem || a.slot !== 0) return null;
    const near = this.g.nearestEnemy(rem.x, rem.z, 30), o = this._o;
    if (near) { const dx = near.x - rem.x, dz = near.z - rem.z, d = hyp(dx, dz) || 1; o.x = rem.x + (dx / d) * (rem.r + 1.6); o.z = rem.z + (dz / d) * (rem.r + 1.6); } else { o.x = rem.x + rem.r + 1.6; o.z = rem.z; }
    return o;
  }

  // ---------------------------------------------------------------- frame
  update(dt) {
    if (!this.on) return;
    const t0 = performance.now(), g = this.g, T = TACTICS;
    this.cover.update(dt); // no silent fire during a boss fight; leftovers fall back to the boss's flanks (bosscover.js)
    this.mods.update(dt);
    this._minis(dt);
    if ((this.sqT -= dt) <= 0) { this.sqT = T.squadThink; for (let i = this.all.length - 1; i >= 0; i--) { let keep = false; try { keep = this._squadThink(this.all[i]); } catch (err) { keep = true; } if (!keep) { for (const m of this.all[i].members) if (m.squad === this.all[i]) m.squad = null; this.all.splice(i, 1); } } }
    const es = g.enemies;
    for (let i = 0; i < es.length; i++) {
      const e = es[i]; if (!e.alive || e.state !== 'fight') continue;
      if (!e._cued) { e._cued = true; if (!e.mini) this.cue(e, 'spawn'); }
      if ((e._tk = (e._tk === undefined ? rand(T.think) : e._tk) - dt) <= 0) { e._tk = T.think + rand(0.08); try { this._think(e); } catch (err) { e._tc = null; } }
    }
    this._wing(dt);
    if (this.acts.length) this._acts(dt);
    try { this.forms.update(dt); } catch (err) { report('tactics:forms', err); }
    const ms = performance.now() - t0 + this._acc; this._acc = 0;
    if (this._skip) { this._skip = false; return; } // the one frame that built the mini-boss is reported apart (perf.build)
    const p = this.perf; p.ms += ms; p.frames++; if (ms > p.max) p.max = ms; p.avg = p.ms / p.frames;
  }

  lateDraw() { if (this.on && this.forms) { try { this.forms._draw(); } catch (err) { report('tactics:lateDraw', err); } } }

  dispose() {
    for (const e of this.minis) { if (e.alive && e.mini.state !== 'fight') { e.alive = false; try { e.dispose(); } catch (err) { report('tactics:miniDispose', err); /* already gone */ } } }
    this.minis.length = 0; this.mods.dispose(); this.forms.dispose(); for (const a of this.acts) this._dropAct(a); this.acts.length = 0;
    if (this._villPool) { for (const list of this._villPool.values()) for (const m of list) m.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); }); this._villPool.clear(); }
    this.all.length = 0; this.keyed.clear(); this.mat.dispose(); if (this.g.miniBoss) this.g.miniBoss = null;
  }
}
