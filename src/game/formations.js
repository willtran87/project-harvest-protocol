// @ts-check
// Formations: what a squad built from a template (src/data/squads.js) does once it is on the field.
//   shape       every member has a slot behind a moving anchor that faces the squad's target. The anchor walks in at the
//               formation's own pace, stops at its range, gives ground when pressed and waits for stragglers, so the line
//               re-forms after a charge, closes up when a member falls and turns as one.
//   wall        adjacent plate-bearers link: a straight shot from the front stops on the line between them (wallHit, asked
//               by combat.js and Battle.hitscan). A locked wall is braced (a dash stops on it); on the move, turning, opening
//               for a volley or just after a bash it is not, and a dash knocks a bearer out of line.
//   leader      flagged. When it falls the squad is `broken` for a while: no slots, no turn-taking, everyone staggers.
//   synergy     a support's beam to what it helps (cut by line of sight), a member on overwatch that answers a dash or a
//               special, guards that stand in the line of fire, a slow field laid under a squad-mate's siege mark.
//   chargers    one lane at a time across the whole field (a formed pack runs them in order).
// Everything is decided on the squad timer (tactics.js) or a slower one; per frame it only places a few pooled meshes
// and, while the player is dashing, checks contact with plate-bearers. Nothing is built after set-up.
//
// Seams with the other combat workstreams:
//   cmb-armour  reads e.braced, e.linkN, e.isLead; sets e.guardDownT (a broken guard drops that bearer's links) and honours
//               e.plateOffT (front plate off until that time) and tactics.intake(e, d, info) in Enemy.takeDamage.
//   cmb-roles   reads e.slot.role / e.squad.tpl, calls tactics.post / behindWall / mayAct / onSiege / screenPoint; sets
//               e.deployed while a siege unit is planted (it is then left where it stands).
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { DEBUG } from '../core/report.js';
import { angDiff, clamp, rand } from '../core/util.js';
import { control } from './control.js';
import { mvKit } from './moves.js';
import { TOUGH, ARMOUR } from '../data/tough.js';
import { attachMid } from './miniboss.js';
import { bossFight } from './bosskit.js';
import { SQUADS, FORM, slotIndex, fitKinds, bestFit, allowedFor, teachOf } from '../data/squads.js';

const hyp = Math.hypot, P = (pair) => pair[Theme.idx ? 1 : 0];
const _p = { x: 0, z: 0 }, _q = { x: 0, z: 0 }, _v = new THREE.Vector3();
const SEEN = new Set(); // formations already explained this session (the mission that teaches one always explains it)
const BY_LAT = (a, b) => a.slot.lat - b.slot.lat;
const typeOf = (m) => (m.def.elite ? 'x_' : '') + m.type;
const up = (m) => m.alive && m.state === 'fight' && !(m.stunT > 0);

// What kind of place this is, for choosing a formation: 'interior' | 'corridor' | 'high' | 'open' | 'mixed'. Not for per-frame use.
export function placeAt(g, x, z) {
  const W = g.world, S = g.structs;
  try { if (S && S.buildingAt && S.buildingAt(x, z, 0)) return 'interior'; } catch (e) { /* no buildings here */ }
  const run = (sx, sz) => { let d = W.rayHit(x, z, sx, sz, 16); for (let u = 2; u < d; u += 2) if (!W.inside(x + sx * u, z + sz * u)) { d = u; break; } return d; };
  let lo = 1e9, hi = 0;
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, sx = Math.sin(a), sz = Math.cos(a), len = run(sx, sz) + run(-sx, -sz); if (len < lo) lo = len; if (len > hi) hi = len; }
  if (lo < 11 && hi > 19) return 'corridor';
  if (S && S.decks) for (const d of S.decks) if (!d.dead && d.ramps && d.ramps.length && d.y > 0.8 && hyp(d.x - x, d.z - z) < 22) return 'high';
  return lo > 17 ? 'open' : 'mixed';
}

export class Formations {
  /** @type {any} */ mats;
  /** @type {any} */ geo;
  /** @type {any} */ bars;
  /** @type {THREE.Group[]} */ flags;
  /** @type {number} */ flagCol;
  /** @type {any} */ dbg;
  /** @type {number} */ dbgT;
  constructor(tactics) {
    this.T = tactics; this.g = tactics.g;
    this.allowed = allowedFor(this.g.mission && this.g.mission.id); this.teach = teachOf(this.g.mission && this.g.mission.id);
    this.hit = { t: 0, e: null }; this.rows = []; this.rowN = 0;
    this.chT = 0.3; this.chNext = 0; this.chPick = null; this.chAt = 0; this.dashWas = false; this.specWas = 0; this.sayAt = {};
    this.stats = { met: {}, locks: 0, pushes: 0, opens: 0, broken: 0, reformed: 0, blocked: 0, dashOut: 0, braceStop: 0, bash: 0, watch: 0, combo: 0, linkCut: 0, hops: 0, charges: 0 };
    this._front = []; this._ranged = []; this._siege = []; this._support = []; this._row = [];
    this._build();
  }

  // ---------------------------------------------------------------- pooled visuals (made here, so the warm-up compiles them)
  _build() {
    const war = Theme.idx === 1, sc = this.g.scene;
    const mk = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
    // market colours are deep and saturated (the ground there is pale); war colours are bright against the dark
    this.flagCol = war ? 0xff3ad0 : 0xd8342f;
    this.mats = { link: mk(war ? 0xff3ad0 : 0x7a3ad8, war ? 0.85 : 0.95), heal: mk(war ? 0x3aff8a : 0x1f9a5a, 0.85), haste: mk(war ? 0x2ee6ff : 0xe07a10, 0.85), ward: mk(war ? 0xffb04a : 0xc8307a, 0.85), watch: mk(war ? 0xffffff : 0x5a4a3a, war ? 0.5 : 0.6), flag: new THREE.MeshBasicMaterial({ color: this.flagCol, side: THREE.DoubleSide, toneMapped: false }), pole: new THREE.MeshBasicMaterial({ color: war ? 0x8a8494 : 0x6a4a2a, toneMapped: false }) };
    this.geo = { bar: new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), pole: new THREE.CylinderGeometry(0.08, 0.08, 2.5, 5).translate(0, 1.25, 0), flag: new THREE.BufferGeometry() };
    // the leader's standard: a tall banner on a pole, two cloths at right angles so one is always broadside on to the fixed camera
    // (a swallow-tailed oblong, not a pennant: the market is hung with bunting and a small triangle is lost in it)
    { const q = (ax, az) => [0, 2.45, 0, 0, 1.25, 0, ax * 1.05, 1.25, az * 1.05, 0, 2.45, 0, ax * 1.05, 1.25, az * 1.05, ax * 1.05, 2.45, az * 1.05, 0, 1.25, 0, ax * 0.52, 0.85, az * 0.52, ax * 1.05, 1.25, az * 1.05];
      const pos = q(1, 0).concat(q(0, 1)), nor = []; for (let i = 0; i < pos.length; i += 3) nor.push(0, 1, 0);
      this.geo.flag.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.geo.flag.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); }
    const bars = (mat, n) => { const out = /** @type {any} */ ([]); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(this.geo.bar, mat); m.visible = false; m.frustumCulled = false; m.userData.dyn = true; sc.add(m); out.push(m); } out.n = 0; return out; };
    this.mats.row = mk(war ? 0xff5ae0 : 0xe8202a, 0.9); // brighter than the flag: it has to read through the frames standing on it
    this.bars = { row: bars(this.mats.row, 12), link: bars(this.mats.link, 8), heal: bars(this.mats.heal, 3), haste: bars(this.mats.haste, 3), ward: bars(this.mats.ward, 3), watch: bars(this.mats.watch, 2) };
    for (const m of this.bars.row) m.renderOrder = 6; // over the floor's decals and splats
    this.flags = [];
    for (let i = 0; i < 6; i++) { const grp = new THREE.Group(); grp.add(new THREE.Mesh(this.geo.pole, this.mats.pole), new THREE.Mesh(this.geo.flag, this.mats.flag)); grp.visible = false; grp.traverse((o) => { o.frustumCulled = false; o.userData.dyn = true; }); sc.add(grp); this.flags.push(grp); }
  }
  _bar(kind, ax, ay, az, bx, by, bz, w) {
    const B = this.bars[kind]; if (B.n >= B.length) return; const m = B[B.n++];
    m.visible = true; m.position.set(ax, ay, az); _v.set(bx, by, bz); m.lookAt(_v); m.scale.set(w, w, Math.max(0.01, hyp(bx - ax, by - ay, bz - az)));
  }
  _draw() {
    const T = this.T, g = this.g, now = g.time, pulse = 0.75 + 0.25 * Math.sin(now * 7);
    for (const k in this.bars) this.bars[k].n = 0;
    let f = 0;
    for (const sq of T.all) {
      if (!sq.tpl || sq.ax === undefined) continue;
      const L = sq.leader;
      if (L && L.alive && !sq.broken && f < this.flags.length) { // the flag over whoever leads
        const F = this.flags[f++], top = (L.mech ? (L.mech.height || 2.6) * (L.def.scale || 1) : 1.8) + 0.5 + (L.gy || 0) + (L.y || 0);
        F.visible = true; F.position.set(L.x, top - 0.9 + Math.sin(now * 3 + L.x) * 0.06, L.z); F.rotation.y = Math.sin(now * 2.2) * 0.2; { const s = (1 + (L.def.elite ? 0.3 : 0)) * FORM.flag.k * (sq.raisedT > now ? FORM.flag.raised : 1); F.scale.set(s, s * FORM.flag.tall, s); } // (taller than wide: it stands above a crowd; raised higher for a moment when a wall locks)
        if (now >= (sq.ringAt || 0)) { sq.ringAt = now + 0.9; g.fx.ring(L.x, L.z, L.radius + 0.5, L.radius + 1.3, 0.9, this.flagCol, 1.8, 0.1); } // and a slow ring on the ground under it
      }
      if (!sq.broken && sq.def && sq.def.shape !== 'hunt') { // the formation line: a cord along the ground through its front row, in the flag's colour, so a line reads as a line
        const R = this._row; R.length = 0; for (const m of sq.members) if (m.alive && m.slot && m.slot.sq === sq && (m.slot.role === 'front' || m.slot.role === 'wall') && !m.mv) R.push(m);
        if (R.length >= 2) { R.sort(BY_LAT); for (let i = 0; i + 1 < R.length; i++) { const a = R[i], b = R[i + 1]; if (hyp(a.x - b.x, a.z - b.z) < FORM.rowShow) this._bar('row', a.x, FORM.rowY + (a.gy || 0), a.z, b.x, FORM.rowY + (b.gy || 0), b.z, FORM.rowW * pulse); } }
      }
      const K = sq.links;
      for (let i = 0; i < K.length; i += 2) { const a = K[i], b = K[i + 1]; if (!this._linked(a, b, now)) continue; const w = a.braced && b.braced ? 0.4 : 0.22; this._bar('link', a.x, 1.25 + (a.gy || 0), a.z, b.x, 1.25 + (b.gy || 0), b.z, w * pulse); this._bar('link', a.x, 2.05 + (a.gy || 0), a.z, b.x, 2.05 + (b.gy || 0), b.z, w * 0.6 * pulse); }
      for (const m of sq.members) {
        if (m.buffTo && m.buffTo.alive && m.alive) this._bar(m.buffKind, m.x, 2.3 + (m.gy || 0), m.z, m.buffTo.x, 1.9 + (m.buffTo.gy || 0), m.buffTo.z, 0.13 * pulse);
        if (m.watching && m.alive) { const pl = g.player; this._bar('watch', m.x, 1.9 + (m.gy || 0), m.z, pl.x, 1.2 + (pl.gy || 0), pl.z, 0.05); }
      }
    }
    for (; f < this.flags.length; f++) this.flags[f].visible = false;
    for (const k in this.bars) { const B = this.bars[k]; for (let i = B.n; i < B.length; i++) B[i].visible = false; }
  }

  // ---------------------------------------------------------------- words and horns
  _say(sq, x, z, pair, key, gap = 2.5, cls = 'warn') { const now = this.g.time, k = (sq ? sq.id : 0) + ':' + key; if (now < (this.sayAt[k] || 0)) return false; this.sayAt[k] = now + gap; this.g.floatText(x, 4.6, z, P(pair), cls); return true; }
  _horn(kind) {
    const a = this.g.audio; if (!a || !a.ctx || !(a.vol > 0) || !a.tone) return;
    const N = { form: [[196, 196, 0.16, 0], [262, 262, 0.22, 0.17]], lock: [[131, 131, 0.3, 0], [131, 131, 0.3, 0.34]], push: [[147, 220, 0.5, 0]], broke: [[330, 110, 0.6, 0]], open: [[392, 294, 0.2, 0]], pincer: [[523, 523, 0.08, 0], [659, 659, 0.12, 0.1]] }[kind] || [];
    for (const n of N) a.tone(kind === 'broke' ? 'triangle' : 'sawtooth', n[0], n[1], n[2], 0.05, { t: n[3] });
  }

  // ---------------------------------------------------------------- making and matching
  // spawn options for a scripted group (a hunt's round, a rush's burst): when the list makes one of this mission's formations,
  // it comes as that formation on purpose (planned squad + its drop shape); otherwise just `o`. Swarm kinds are its screen.
  waveOpts(list, o = {}) {
    const types = []; for (const [t, n] of list) if (!/^(swarm|scuttler|hopper)$/.test(t)) for (let k = 0; k < n; k++) types.push(t);
    const pl = this.g.player, id = types.length >= 2 ? bestFit(types, this.allowed, placeAt(this.g, pl.x, pl.z)) : null; if (!id) return o;
    this.stats.waves = (this.stats.waves || 0) + 1; const sq = this.plan(id); sq.round = true; return { ...o, squad: sq, form: this.dropForm(id) }; // (round: a scripted round's kills drop no repair orb in a boss's lead-in, battle.leanOrb)
  }
  // (an unknown template id gives a plain squad, matched to a formation later like any loose group)
  plan(id, o = {}) { const sq = this.T._new(); if (SQUADS[id]) this.make(sq, id); else sq.fitDone = false; sq.keep = this.g.time + (o.keep || 14); sq.planned = true; if (o.teach) sq.teach = true; return sq; }
  // seam (ent-core: spawn option `form`, entries.js): where each of a planned squad's units lands, in the template's own shape —
  // plates shoulder to shoulder in front, screen ahead of them, guns staggered behind, siege and support further back; flankers
  // wide on both sides. (units, x, z) -> [{ u, x, z, row, shared }], front row first, facing the player.
  dropForm(id) {
    const D = SQUADS[id]; if (!D) return null;
    return (units, x, z) => {
      const g = this.g, E = g.entries, pl = g.player, G = FORM.gap, R = FORM.rows, f = Math.atan2(pl.x - x, pl.z - z), fx = Math.sin(f), fz = Math.cos(f), rx = fz, rz = -fx;
      /** @type {Record<string, any[]>} */
      const rows = { screen: [], front: [], ranged: [], siege: [], support: [], flank: [] };
      const taken = [];
      for (const u of units) { const i = slotIndex(id, u.type, taken); let role = 'front'; if (i >= 0) { taken[i] = (taken[i] || 0) + 1; role = D.slots[i].role; } else if (u.role === 'ranged' || u.role === 'support') role = u.role; if (u.swarm) role = 'screen';
        const sd = D.slots.find((s) => s.role === role), k = role === 'wall' ? 'front' : role === 'overwatch' || role === 'guard' ? ((sd && sd.ward === 'siege') || role === 'overwatch' ? 'ranged' : 'front') : rows[role] ? role : 'front'; (u._wall = role === 'wall'); rows[k].push(u); }
      // (a guard drops just in front of its ward's row: ward 'ranged'/'support' guards stand with the front row, 'siege' guards one row up)
      const out = [], at = (lat, back, r) => { const px = x + rx * lat - fx * back, pz = z + rz * lat - fz * back; return E && E.spot ? E.spot(px, pz, 0, r) : { x: px, z: pz }; };
      const line = (L, back, row, gap) => { let w = 0; const lat = []; for (let i = 0; i < L.length; i++) { if (i) w += L[i]._wall && L[i - 1]._wall ? ((L[i].def.radius || 1) + (L[i - 1].def.radius || 1) + G.wall) : Math.max(gap, (L[i].def.radius || 1) + (L[i - 1].def.radius || 1) + 0.6); lat.push(w); }
        for (let i = 0; i < L.length; i++) { const p = at(lat[i] - w / 2, back + (row && i % 2 ? G.stagger : 0), 1.2); out.push({ u: L[i], x: p.x, z: p.z, row, shared: false }); } };
      { const F = rows.front, W = F.filter((u) => u._wall), O = F.filter((u) => !u._wall), half = O.length >> 1; rows.front = O.slice(0, half).concat(W, O.slice(half)); } // plates in the middle, the rest on the wings
      if (rows.screen.length) { let c = { x, z }; for (let i = 0; i < rows.screen.length; i++) { if (i % 3 === 0) c = at(((i / 3) % 2 ? 1 : -1) * Math.ceil(i / 6) * 3, -4.5, 1.6); out.push({ u: rows.screen[i], x: c.x + rand(-0.7, 0.7), z: c.z + rand(-0.7, 0.7), row: 0, shared: i % 3 > 0 }); } }
      const base = rows.front.length ? 0 : R.ranged;
      line(rows.front, 0, 0, D.gap || G.front);
      line(rows.ranged, R.ranged - base, 1, G.ranged);
      line(rows.siege, Math.max(0, R.siege - base), 2, G.ranged);
      line(rows.support, Math.max(0, R.support - base), 2, G.support);
      for (let i = 0; i < rows.flank.length; i++) { const p = at((i % 2 ? 1 : -1) * FORM.hunt.side * 0.6, 1, 1.4); out.push({ u: rows.flank[i], x: p.x, z: p.z, row: 0, shared: false }); }
      for (const u of units) delete u._wall;
      out.sort((a, b) => a.row - b.row);
      return out;
    };
  }
  // true while some of a planned squad are still on their way in (battery.pending: an entrance not yet done, or held back by the
  // frame budget), for at most FORM.waitIn seconds after it was planned. On the squad timer only.
  waiting(sq) { const g = this.g; if (!sq.planned || g.time - (sq.born || 0) > FORM.waitIn) return false; for (const r of g.pending) if (r.opts && r.opts.squad === sq) return true; return false; }
  make(sq, id) { sq.tpl = id; sq.def = SQUADS[id]; sq.fstate = 'march'; sq.stT = 0; sq.ax = undefined; sq.fa = 0; sq.links = sq.links || []; sq.links.length = 0; sq.wallRow = sq.wallRow || []; sq.broken = false; sq.fitDone = true; sq.openUntil = 0; sq.nextOpen = 0; sq.hunt = null; this.assign(sq); }
  unmake(sq) { sq.tpl = null; sq.def = null; sq.ax = undefined; sq.fstate = null; sq.broken = false; if (sq.links) sq.links.length = 0; if (sq.wallRow) sq.wallRow.length = 0; for (const m of sq.members) this._free(m); this.T._slots(sq); }
  _free(m) { m.slot = null; m.braced = false; m.linkN = 0; m.watching = false; this._unbuff(m); }
  // a loose group that arrived together: is it one of the formations this mission knows?
  fit(sq) {
    sq.fitDone = true; const ms = sq.members; if (ms.length < 2) return;
    for (const m of ms) if (m.mini || m.def.mini || m.isBoss || m.goal || m.def.holo) return;
    const id = bestFit(ms.map(typeOf), this.allowed, placeAt(this.g, sq.cx, sq.cz));
    if (id) { this.make(sq, id); this.T._lead(sq); }
  }
  // who stands where: slots by kind, then the geometry of each row
  assign(sq) {
    const D = sq.def; if (!D) return;
    const taken = [], G = FORM.gap, R = FORM.rows, fr = this._front, rg = this._ranged, sg = this._siege, sp = this._support; fr.length = rg.length = sg.length = sp.length = 0;
    const walls = sq.wallRow; walls.length = 0; let guards = 0, flank = 0;
    for (const m of sq.members) {
      if (!m.alive) continue;
      if (m.goal) { m.slot = null; continue; } // a raider with a goal of its own keeps no place in the line
      const i = slotIndex(sq.tpl, m.type, taken); let role, ward = null, lead = 0;
      if (i >= 0) { taken[i] = (taken[i] || 0) + 1; role = D.slots[i].role; ward = D.slots[i].ward || null; lead = D.slots[i].lead || 0; }
      else role = m.role === 'ranged' ? 'ranged' : m.role === 'support' ? 'support' : 'front'; // came along: it stands with its own kind
      const s = m.slot && m.slot.sq === sq ? m.slot : (m.slot = { sq, role, lat: 0, back: 0, ward: null, n: 0, lead: 0 });
      s.role = role; s.ward = ward; s.lead = lead;
      if (role === 'guard') s.n = guards++; else if (role === 'flank') s.n = flank++;
      else if (role === 'wall') walls.push(m); else if (role === 'front') fr.push(m); else if (role === 'siege') sg.push(m); else if (role === 'support') sp.push(m); else if (role !== 'screen') rg.push(m);
    }
    // each row is filled left to right by where its members already stand, so nobody has to cross a neighbour to reach its place
    { let fa = sq.fa || 0, cx = sq.ax, cz = sq.az;
      if (cx === undefined) { const tg = sq.target && sq.target.alive !== false ? sq.target : this.g.player; cx = 0; cz = 0; let n = 0; for (const m of sq.members) if (m.alive) { cx += m.x; cz += m.z; n++; } if (n) { cx /= n; cz /= n; } fa = Math.atan2(tg.x - cx, tg.z - cz); }
      const rx = Math.cos(fa), rz = -Math.sin(fa); for (const m of sq.members) m._lat = (m.x - cx) * rx + (m.z - cz) * rz;
      const by = (a, b) => a._lat - b._lat; walls.sort(by); fr.sort(by); rg.sort(by); sg.sort(by); sp.sort(by); }
    // the front row: plates shoulder to shoulder in the middle, everyone else on the wings
    const row = walls.slice(), half = fr.length >> 1; for (let i = half - 1; i >= 0; i--) row.unshift(fr[i]); for (let i = half; i < fr.length; i++) row.push(fr[i]);
    walls.length = 0; let x = 0; const spread = sq.openUntil > this.g.time ? FORM.wall.openSpread : 1;
    for (let i = 0; i < row.length; i++) {
      const m = row[i], pm = row[i - 1];
      if (pm) x += m.slot.role === 'wall' && pm.slot.role === 'wall' ? (m.radius + pm.radius + G.wall) * spread : Math.max(D.gap || G.front, m.radius + pm.radius + 0.6);
      m.slot.lat = x; m.slot.back = 0; if (m.slot.role === 'wall') walls.push(m);
    }
    for (const m of row) m.slot.lat -= x / 2;
    const base = row.length ? 0 : rg.length ? R.ranged : sg.length ? R.siege : R.support;
    for (let i = 0; i < rg.length; i++) { rg[i].slot.lat = (i - (rg.length - 1) / 2) * G.ranged; rg[i].slot.back = R.ranged - base + (rg[i].slot.role === 'overwatch' ? -G.stagger : i % 2 ? G.stagger : 0); } // (staggered in depth so one blast does not catch two; whoever is on overwatch stands a step forward of the others)
    for (let i = 0; i < sg.length; i++) { sg[i].slot.lat = (i - (sg.length - 1) / 2) * G.ranged + (rg.length % 2 ? G.ranged / 2 : 0); sg[i].slot.back = Math.max(0, R.siege - base); }
    for (let i = 0; i < sp.length; i++) { sp[i].slot.lat = (i - (sp.length - 1) / 2) * G.support + (sg.length || rg.length ? G.support * (sg.length ? -1 : 1) : 0); sp[i].slot.back = Math.max(0, R.support - base); }
  }
  pickLead(sq) { let best = null, bs = -1e9; for (const m of sq.members) { if (!m.alive) continue; const s = (m.goal ? -500 : 0) + (m.def.elite ? 100 : 0) + (m.slot && m.slot.sq === sq ? m.slot.lead : 0) * 10 + (m.def.cost || 1) * 0.1; if (s > bs) { bs = s; best = m; } } return best; }

  // ---------------------------------------------------------------- where a member belongs right now
  post(e, out) {
    const sq = e.squad, s = e.slot; if (!sq || !sq.tpl || sq.broken || !s || s.sq !== sq || sq.ax === undefined) return false;
    if (s.role === 'flank') { if (s.wx === undefined) return false; out.x = s.wx; out.z = s.wz; return true; }
    if (s.role === 'guard') return this._guardPt(e, sq, out);
    const fx = Math.sin(sq.fa), fz = Math.cos(sq.fa), lat = s.lat + (s.shift || 0); out.x = sq.ax + fz * lat - fx * s.back; out.z = sq.az - fx * lat - fz * s.back; return true; // (shift: a gun's step along its row to a place it can see from)
  }
  _guardPt(e, sq, out) {
    const s = e.slot, tg = sq.target && sq.target.alive !== false ? sq.target : this.g.player; let w = null;
    for (const m of sq.members) if (m !== e && m.alive && m.slot && m.slot.role === s.ward) { w = m; break; }
    if (!w && sq.leader && sq.leader !== e) w = sq.leader; if (!w) return false;
    const dx = tg.x - w.x, dz = tg.z - w.z, d = hyp(dx, dz) || 1, k = w.radius + FORM.guard.ahead, side = s.n ? (s.n % 2 ? 1 : -1) * FORM.guard.side : 0;
    out.x = w.x + (dx / d) * k - (dz / d) * side; out.z = w.z + (dz / d) * k + (dx / d) * side; e.tacWard = w; return true;
  }
  behindWall(e, out) { const sq = e.squad; if (!sq || !sq.tpl || sq.broken || sq.ax === undefined || !(sq.wallRow.length || this._hasFront(sq))) return false; out.x = sq.ax - Math.sin(sq.fa) * FORM.rows.ranged; out.z = sq.az - Math.cos(sq.fa) * FORM.rows.ranged; return true; }
  _hasFront(sq) { for (const m of sq.members) if (m.alive && m.slot && m.slot.role === 'front') return true; return false; }
  screenPoint(e, out) { const sq = e && (e.tpl !== undefined ? e : e.squad); if (!sq || sq.tpl !== 'pack' || sq.broken || sq.ax === undefined) return false; out.x = sq.ax + Math.sin(sq.fa) * 6; out.z = sq.az + Math.cos(sq.fa) * 6; return true; }
  mayAct(e) { return !(e.watching || e.holdFire > this.g.time); }

  // One member's decision (tactics._think, on its timer). late: the second ask, after the ground rules (high ground, cover) passed.
  decide(e, sq, set, tgt, dist, late) {
    const s = e.slot, D = sq.def, g = this.g; if (!s || s.sq !== sq || sq.ax === undefined || e.deployed || s.role === 'screen') return false;
    if (s.role === 'flank') { const H = sq.hunt; if (!H || H.phase !== 'split' || s.wx === undefined) return false; set('flank', s.wx, s.wz, 0.9, 2.2); return true; }
    if (D.shape === 'hunt') return false;
    if (D.high && !late && (s.role === 'ranged' || s.role === 'overwatch')) return false; // a nest takes a deck if one is in reach (tactics: high ground)
    if (!this.post(e, _p)) return false;
    let x = _p.x, z = _p.z; const W = g.world, now = g.time;
    if (s.role === 'guard') { // into the line of fire when its ward is being aimed at
      const pl = g.player, w = e.tacWard;
      if (tgt === pl && w && now > (e._hopAt || 0) && Math.abs(angDiff(pl.aim, Math.atan2(w.x - pl.x, w.z - pl.z))) < 0.12) { const ox = x - e.x, oz = z - e.z, o = hyp(ox, oz); if (o > 1.3) { e._hopAt = now + 2.5; e.kx += (ox / o) * FORM.guard.hop; e.kz += (oz / o) * FORM.guard.hop; this.stats.hops++; this._say(sq, e.x, e.z, ['Mind the chef!', 'COVERING'], 'hop', 5); } }
      set('guard', x, z, FORM.guard.w, 0.9, 0.6); return true;
    }
    if (s.role === 'support' && W.los(x, z, tgt.x, tgt.z)) { // out of sight where it can be: right behind the biggest friend in front of it
      let best = null, br = 0; for (const m of sq.members) if (m !== e && m.alive && m.slot && (m.slot.role === 'wall' || m.slot.role === 'front' || m.slot.role === 'guard') && m.radius > br) { br = m.radius; best = m; }
      if (best) { const dx = best.x - tgt.x, dz = best.z - tgt.z, d = hyp(dx, dz) || 1, hx = best.x + (dx / d) * (best.radius + e.radius + 1.6), hz = best.z + (dz / d) * (best.radius + e.radius + 1.6); if (hyp(hx - x, hz - z) < 5) { x = hx; z = hz; } } // (only a friend that is standing near its place: it does not follow one that has run forward)
    }
    // a straight-shooter whose place has no line to the target takes a step along its row to one that has (looked for now and then, not every time)
    if ((s.role === 'ranged' || s.role === 'overwatch') && sq.fstate !== 'march' && now >= (s.shiftT || 0)) {
      s.shiftT = now + 1.6; const rx = Math.cos(sq.fa), rz = -Math.sin(sq.fa), bx = x - rx * (s.shift || 0), bz = z - rz * (s.shift || 0); let pick = 0;
      for (const k of FORM.sight) { const cx = bx + rx * k, cz = bz + rz * k; if (W.inside(cx, cz) && W.los(cx, cz, tgt.x, tgt.z)) { pick = k; break; } }
      if (pick !== (s.shift || 0)) { s.shift = pick; x = bx + rx * pick; z = bz + rz * pick; }
    }
    const off = hyp(x - e.x, z - e.z), F = FORM.w, march = sq.fstate === 'march';
    // walking at its slot and getting no nearer (something solid in the way that a straight line does not see): it goes its own way a moment
    if (now < (e._freeT || 0)) { set('free', e.x, e.z, 0, 99, 0); return true; }
    if (off > 2.4 && hyp(e.x - (e._fx ?? 1e9), e.z - (e._fz ?? 1e9)) < 0.45 && !e.mv && !(e.stunT > 0) && !(e.slowT > 0)) { if ((e._fn = (e._fn || 0) + 1) >= 3) { e._fn = 0; e._freeT = now + 1.4; const s2 = e.strafe || 1; e.kx += Math.cos(sq.fa) * s2 * 7; e.kz -= Math.sin(sq.fa) * s2 * 7; set('free', e.x, e.z, 0, 99, 0); return true; } } else e._fn = 0;
    e._fx = e.x; e._fz = e.z;
    set('form', x, z, march ? (off > FORM.lag ? F.catchUp : F.march) : F.hold, 0.55, march ? 0 : F.stay);
    return true;
  }
  // every hostile, on its think timer: a plate-bearer that swings its plate has opened itself
  each(e) {
    if (e.def.ai === 'shield' && e.qKind === 'bash' && e.qcd > 3.7 && !(e._bashAt > this.g.time - 3)) { const now = this.g.time; e._bashAt = now; e.plateOffT = now + FORM.bash.open; this.stats.bash++; this._say(e.squad, e.x, e.z, ['Tray down!', 'PLATE OPEN'], 'bash' + (e.squad ? '' : e.t), 3); }
  }

  // ---------------------------------------------------------------- the squad's own timer
  _seat(sq, tg) {
    let cx = 0, cz = 0, n = 0, ax = 0, az = 0, an = 0;
    for (const m of sq.members) { if (!m.alive) continue; cx += m.x; cz += m.z; n++; const s = m.slot; if (s && s.back < 0.5 && s.role !== 'guard' && s.role !== 'flank') { ax += m.x; az += m.z; an++; } }
    if (!n) return; if (an) { sq.ax = ax / an; sq.az = az / an; } else { sq.ax = cx / n; sq.az = cz / n; }
    sq.fa = Math.atan2(tg.x - sq.ax, tg.z - sq.az);
  }
  _state(sq, st) { sq.fstate = st; sq.stT = 0; if (st === 'hold' && !sq.pulsed) { sq.pulsed = true; this._pulse(sq); } }
  // a short "formed" pulse: a ring under each member in the flag's colour and one round the whole formation
  _pulse(sq) {
    const g = this.g, c = this.flagCol; let n = 0;
    for (const m of sq.members) if (m.alive && n++ < 8) g.fx.ring(m.x, m.z, m.radius + 0.2, m.radius + 1.4, 0.55, c, 2.2, 0.12);
    if (sq.ax !== undefined) g.fx.ring(sq.ax, sq.az, 1.5, 7.5, 0.7, c, 1.6, 0.12);
    this._horn('form');
  }
  _lock(sq, d) {
    const g = this.g, WL = FORM.wall; this._state(sq, 'locked'); this.stats.locks++;
    if (d > WL.nearD) this.stats.lockFar = (this.stats.lockFar || 0) + 1; else this.stats.lockNear = (this.stats.lockNear || 0) + 1;
    sq.raisedT = g.time + WL.raiseT; sq.pulsed = true; this._horn('lock'); if (g.audio && g.audio.playAt) { try { g.audio.playAt('clank', sq.ax, sq.az, { vol: 0.5 }); } catch (e) { /* no clank sound */ } }
    this._say(sq, sq.ax, sq.az, ['Trays together!', 'WALL LOCKED'], 'lock', 4);
    for (const m of sq.wallRow) if (m.alive) g.fx.ring(m.x, m.z, m.radius + 1.6, m.radius + 0.3, 0.4, Theme.idx ? 0xff3ad0 : 0xc9a8ff, 2);
    this._pulse(sq);
  }
  _meet(sq, tg) {
    const g = this.g, pl = g.player, d = hyp(sq.cx - pl.x, sq.cz - pl.z); if (d > 40 || (d > 22 && !g.world.los(sq.cx, sq.cz, pl.x, pl.z))) return;
    sq.met = true; const id = sq.tpl, D = sq.def, first = !this.stats.met[id]; this.stats.met[id] = (this.stats.met[id] || 0) + 1;
    const L = sq.leader || sq.members[0]; if (L) g.floatText(L.x, 5.2, L.z, P(D.name), 'warn');
    if (first && (id === this.teach || !SEEN.has(id))) { SEEN.add(id); g.banner(D.hint, 'info', 5.5, 'safe'); this.stats.hints = (this.stats.hints || 0) + 1; }
    this._horn('form');
  }
  think(sq, tg, dt) {
    const g = this.g, W = g.world, D = sq.def, ms = sq.members, now = g.time;
    if (sq.broken) { if (now >= sq.brokenUntil) this._reform(sq, tg); return; }
    const m0 = ms[0]; if (m0.post && (m0.post.asleep || m0.post.returning)) { sq.ax = undefined; this._rest(sq); return; }
    if (!sq.led && now - (sq.born || 0) > 1.2 && sq.leader && sq.leader.state === 'fight' && !this.waiting(sq)) { // the first leader is the sturdy one (the number is cmb-armour's: data/tough.js `lead`); a planned squad waits until its entrance has let everyone out, so the flag (and an elite's kit) goes to who it was meant for
      sq.led = true; const L = sq.leader, k0 = TOUGH.off ? 1 : TOUGH.lead ?? FORM.leader.hull, k = Math.max(1, k0 / ((!ARMOUR.off && ARMOUR.hull[String(L.type).replace(/^x_/, '')]) || 1)); if (!L.def.elite && !L.def.mini && !L.isBoss && k > 1.001) { L.maxHp *= k; L.hp *= k; } // (no stacking: a kind armour.js already raised ends at the larger of the two raises, not their product)
      if (L.def.elite && !L.mini && !L.isBoss && FORM.leader.mid && !bossFight(g) && !(g.leanMend && g.leanMend())) { /* (never while a boss fight is on, nor in the last stretch before one: a mid-boss does not stack on a boss) */ this.stats.mid = (this.stats.mid || 0) + (attachMid(L) ? 1 : 0); } // seam (boss-fights): an elite anchoring a formation fights as a mid-boss (miniboss.js attachMid: two phases, a stagger meter)
    }
    if (sq.ax === undefined) { this._seat(sq, tg); if (sq.ax === undefined) return; }
    if (!sq.met) this._meet(sq, tg);
    sq.stT += dt;
    if (D.shape === 'hunt') { this._hunt(sq, tg, dt); this._buffs(sq); return; }
    const dx = tg.x - sq.ax, dz = tg.z - sq.az, d = hyp(dx, dz) || 1, st = sq.fstate;
    const da = angDiff(sq.fa, Math.atan2(dx, dz)), rate = (D.shape === 'wall' ? FORM.turn.wall : FORM.turn.other) * dt;
    sq.fa += clamp(da, -rate, rate); sq.off = Math.abs(da);
    let lag = 0, cx = 0, cz = 0, n = 0;
    for (const m of ms) { const s = m.slot; if (!s || s.role === 'guard' || s.role === 'flank' || !m.alive) continue; cx += m.x; cz += m.z; n++; if (s.back < 0.5 && !m.mv && !(m.stunT > 0) && !(m.exposeT > 0) && this.post(m, _p)) { const o = hyp(_p.x - m.x, _p.z - m.z); if (o > lag) lag = o; } }
    if (n && hyp(cx / n - sq.ax, cz / n - sq.az) > FORM.reseat) { this._seat(sq, tg); this._state(sq, 'march'); return; }
    sq.lag = lag;
    const los = W.los(sq.ax, sq.az, tg.x, tg.z);
    let sp = 0;
    if (st === 'push') sp = d > 3.5 ? FORM.wall.pushSpeed : 0;
    else if (st === 'tell') sp = 0;
    else if (st === 'locked') sp = los && d > D.range + 1.2 ? D.speed * FORM.wall.lockAdv : 0; // a locked wall walks in locked, slowly, until it is at its range
    else if (!los || d > D.range + 1.2) sp = D.speed;
    else if (d < D.near) sp = -D.speed * 0.8;
    if (sp > 0 && lag > FORM.lag && st !== 'push') sp *= 0.2; // the formation waits for its line
    if (sp) {
      let ux = (dx / d) * Math.sign(sp), uz = (dz / d) * Math.sign(sp); const step = Math.abs(sp) * dt;
      if (!los && sp > 0 && tg === g.player && g.flow && W.flowDir(g.flow, sq.ax, sq.az, _p)) { ux = _p.x; uz = _p.z; }
      const nx = sq.ax + ux * step, nz = sq.az + uz * step;
      if (W.inside(nx, nz) && W.rayHit(sq.ax, sq.az, ux, uz, step + 1.2) >= step + 1.1) { sq.ax = nx; sq.az = nz; }
      else if (sp > 0 && !los) { this._seat(sq, tg); } // its way is shut: the anchor goes back to its members, who find their own way round
    }
    const inRange = los && d <= D.range + 1.8, WL = FORM.wall;
    // a wall that first sees its target inside WL.lockAt stops, faces and locks there, before contact: the player meets a locked
    // wall, not one still forming (lock at range: stats.lockFar; a lock in the player's face: stats.lockNear)
    if (D.shape === 'wall' && (st === 'march' || st === 'hold') && los && d <= WL.lockAt && sq.wallRow.length >= 2 && sq.off < WL.lockOff && lag < FORM.lag + WL.lockLag + WL.lockSlack) { this._lock(sq, d); return; }
    if (st === 'march') { if (inRange) sq.inT = (sq.inT || 0) + dt; else sq.inT = 0; if (inRange && (lag < FORM.lag + 2 || sq.inT > FORM.holdAnyway)) { sq.inT = 0; this._state(sq, 'hold'); const L = sq.leader || m0; this._say(sq, L.x, L.z, D.name, 'name', 12); } }
    else if (st === 'hold') {
      if (!los || d > D.range + 7) this._state(sq, 'march');
      else if (D.shape === 'wall' && sq.stT > WL.lockIn && sq.off < WL.lockOff && lag < FORM.lag + WL.lockLag && sq.wallRow.length >= 2) this._lock(sq, d);
    } else if (st === 'locked') {
      if (sq.off > WL.turnBreak || !los || d > Math.max(D.range + 9, WL.lockAt + 4) || sq.wallRow.length < 2) { this._state(sq, 'hold'); if (sq.off > WL.turnBreak) this._say(sq, sq.ax, sq.az, ['Turn about!', 'FLANKED // TURNING'], 'turn', 4); }
      else if (sq.stT > WL.lockT && d > 4 && !(sq.openUntil > now)) this._pushTell(sq);
    } else if (st === 'tell') { if (sq.stT >= WL.pushTell) { this._state(sq, 'push'); this.stats.pushes++; } }
    else if (st === 'push') { if (sq.stT > WL.pushT || !los) this._state(sq, 'hold'); }
    if (D.shape === 'wall') this._wall(sq, now);
    for (const m of ms) if (m.def.ai === 'shield' && m.slot && m.slot.role === 'guard' && m.mcd !== undefined && m.mcd < 1.2) m.mcd = 1.2; // a bulwark on guard stays in front of its ward: no solo rush
    this._buffs(sq); this._watch(sq); this._combo(sq);
  }
  _rest(sq) { if (sq.links) sq.links.length = 0; for (const m of sq.members) { m.braced = false; m.linkN = 0; m.watching = false; this._unbuff(m); } }
  // the push: a marked strip in front of the wall, a shove on whoever is still in it, then the wall walks forward unbraced
  _pushTell(sq) {
    const g = this.g, WL = FORM.wall, row = sq.wallRow, src = row[(row.length / 2) | 0] || sq.leader; if (!src) return;
    const wid = Math.abs(row[row.length - 1].slot.lat - row[0].slot.lat) + 3.2, fx = Math.sin(sq.fa), fz = Math.cos(sq.fa);
    mvKit.sched(g, { shape: 'l', x: sq.ax + fx * 0.6, z: sq.az + fz * 0.6, a: sq.fa, len: WL.pushReach, wid, t: WL.pushTell, dmg: WL.pushDmg, push: WL.pushShove, src, kind: 'wall', sound: 'dash' });
    this._state(sq, 'tell'); this._horn('push'); this._say(sq, sq.ax, sq.az, ['Forward, all together!', 'WALL ADVANCING'], 'push', 3);
  }
  _linked(a, b, now) { return up(a) && up(b) && !(a.plateOffT > now) && !(b.plateOffT > now) && !(a.guardDownT > now) && !(b.guardDownT > now) && !(a.exposeT > 0) && !(b.exposeT > 0) && hyp(a.x - b.x, a.z - b.z) <= FORM.wall.link; }
  _wall(sq, now) {
    const WL = FORM.wall, row = sq.wallRow, K = sq.links, st = sq.fstate; K.length = 0;
    const tg = sq.target && sq.target.alive !== false ? sq.target : this.g.player;
    for (const m of row) { m.linkN = 0; m.braced = false; if (m.mcd !== undefined && m.mcd < 1.2) m.mcd = 1.2; if ((st === 'locked' || st === 'tell') && m.qcd !== undefined && m.qcd < 0.8 && hyp(tg.x - m.x, tg.z - m.z) > WL.bashIn + m.radius) m.qcd = 0.8; } // (in a wall the bearers keep their place: the wall's own push stands in for each one's solo rush; a locked wall only swings a plate at someone in its face, so it stays closed against fire from range)
    const open = sq.openUntil > now;
    if (!open) for (let i = 0; i + 1 < row.length; i++) { const a = row[i], b = row[i + 1]; if (this._linked(a, b, now)) { K.push(a, b); a.linkN++; b.linkN++; } }
    if (st === 'locked' || st === 'tell') for (const m of row) m.braced = up(m) && !(m.plateOffT > now) && !open;
    // the straight-shooters behind a closed wall wait; now and then the wall opens for their volley and closes again
    let shooters = 0; for (const m of sq.members) if (m.alive && m.slot && (m.slot.role === 'ranged' || m.slot.role === 'overwatch') && !m.watching) { shooters++; if (!open && K.length) { m.holdFire = now + 0.7; if (m.cd < 0.7) m.cd = 0.7; } }
    if (sq.wasOpen && !open) { sq.wasOpen = false; this.assign(sq); }
    if (st === 'locked' && shooters && K.length && !open) {
      if (!sq.nextOpen) sq.nextOpen = now + WL.openEvery * 0.5;
      else if (now >= sq.nextOpen) {
        sq.nextOpen = now + WL.openEvery; sq.openUntil = now + WL.openT; sq.wasOpen = true; K.length = 0; this.stats.opens++; this.assign(sq);
        for (const m of row) { m.braced = false; m.linkN = 0; }
        let i = 0; for (const m of sq.members) if (m.alive && m.slot && (m.slot.role === 'ranged' || m.slot.role === 'overwatch') && !m.watching) { m.holdFire = 0; m.cd = Math.min(m.cd, 0.3 + 0.25 * i++); }
        this._horn('open'); this._say(sq, sq.ax, sq.az, ['Trays apart!', 'WALL OPEN // VOLLEY'], 'open', 3);
      }
    }
  }
  // a pair that splits to both sides of its target, closes together, then swaps sides
  _hunt(sq, tg, dt) {
    const F = FORM.hunt, W = this.g.world, H = sq.hunt || (sq.hunt = { phase: 'split', t: 0, swap: 1, ux: undefined, uz: 0 }); H.t += dt;
    if (H.phase === 'split') {
      if (H.ux === undefined) { const dx = tg.x - sq.cx, dz = tg.z - sq.cz, d = hyp(dx, dz) || 1; H.ux = dx / d; H.uz = dz / d; }
      let there = 0, n = 0;
      for (const m of sq.members) {
        const s = m.slot; if (!s || s.role !== 'flank' || !m.alive) continue; n++;
        const side = (s.n % 2 ? -1 : 1) * H.swap; let x = tg.x, z = tg.z, got = false;
        for (let k = F.side; k >= 4; k -= 2) {
          const px = tg.x - H.uz * side * k, pz = tg.z + H.ux * side * k;
          if (!W.inside(px, pz)) continue;
          if (!got) { x = px; z = pz; got = true; }
          if (W.los(tg.x, tg.z, px, pz) && W.los(m.x, m.z, px, pz)) { x = px; z = pz; break; }
        }
        s.wx = x; s.wz = z; if (hyp(m.x - x, m.z - z) < F.near) there++;
      }
      if ((n && there === n) || H.t > F.T) { H.phase = 'strike'; H.t = 0; this._horn('pincer'); const L = sq.leader || sq.members[0]; if (L) this._say(sq, L.x, L.z, ['Now, both of us!', 'PINCER'], 'pincer', 3); for (const m of sq.members) if (m.alive && m.mech) m.mech.flash = 0.6; }
      sq.fstate = 'march';
    } else { sq.fstate = 'push'; if (H.t > F.strike) { H.phase = 'split'; H.t = 0; H.swap = -H.swap; H.ux = undefined; } }
    sq.ax = sq.cx; sq.az = sq.cz; sq.fa = Math.atan2(tg.x - sq.cx, tg.z - sq.cz);
  }

  // ---------------------------------------------------------------- synergy
  _unbuff(m) { if (m.buffTo) { const t = m.buffTo; if (t.buffBy === m) { t.buffBy = null; t.wardK = 1; if (t.hasteBy === m) { t.spdK = 1; t.hasteBy = null; } } m.buffTo = null; } }
  // a support's link: one beam to the squad-mate that needs it most, while it can see it
  _buffs(sq) {
    const B = FORM.buff, W = this.g.world, dt = 0.5;
    for (const m of sq.members) {
      const s = m.slot; if (!s || s.role !== 'support' || m.def.ai === 'medic' || m.def.ai === 'a_jam' || m.def.ai === 'a_decoy') continue; // a mender already shows its own beam (enemies.js); a jammer / decoy in the back row does its own trick (roles.js), no beam
      if (!up(m)) { this._unbuff(m); continue; }
      const kind = m.type === 'a_conduct' ? 'haste' : m.type === 'a_relink' || m.type === 'a_miner' ? 'ward' : 'heal';
      let t = m.buffTo;
      if (t && (!t.alive || hyp(t.x - m.x, t.z - m.z) > B.reach || !W.los(m.x, m.z, t.x, t.z))) { if (t.alive) { this.stats.linkCut++; this._say(sq, t.x, t.z, ['Ribbon snapped!', 'LINK BROKEN'], 'cut', 3); } this._unbuff(m); t = null; }
      if (!t) { let bs = -1; for (const o of sq.members) { if (o === m || !o.alive || o.buffBy || hyp(o.x - m.x, o.z - m.z) > B.reach || !W.los(m.x, m.z, o.x, o.z)) continue; const sc = (o === sq.leader ? 2 : 0) + (o.slot && (o.slot.role === 'wall' || o.slot.role === 'front' || o.slot.role === 'guard') ? 1 : 0) + (1 - o.hp / o.maxHp); if (sc > bs) { bs = sc; t = o; } } if (t) { m.buffTo = t; m.buffKind = kind; t.buffBy = m; } }
      if (!t) continue;
      if (kind === 'haste') { t.spdK = B.haste; t.hasteBy = m; if (t.cd > 0.2) t.cd -= dt * (B.hasteCd - 1); }
      else if (kind === 'ward') t.wardK = B.ward;
      else if (t.hp < t.maxHp) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * B.heal * dt);
    }
  }
  // damage taken by a squad member (Enemy.takeDamage asks: cmb-armour's seam)
  intake(e, d) { return e.wardK && e.wardK !== 1 && e.buffBy && e.buffBy.alive ? d * e.wardK : d; }
  // overwatch: one member holds its turn while the player is in reach and in sight
  _watch(sq) {
    const g = this.g, pl = g.player, Wt = FORM.watch, now = g.time;
    for (const m of sq.members) {
      const s = m.slot; if (!s || s.role !== 'overwatch') continue;
      const on = up(m) && m.los && pl.alive && now >= (m._owCd || 0) && hyp(pl.x - m.x, pl.z - m.z) < Wt.r && !m.mv;
      if (on && !m.watching) this._say(sq, m.x, m.z, ['Watching you…', 'OVERWATCH SET'], 'watch' + s.n, 8);
      m.watching = on; if (on) { if (m.cd < 1) m.cd = 1; if (m.mcd !== undefined && m.mcd < 1) m.mcd = 1; }
    }
  }
  _punish(why) {
    const g = this.g, pl = g.player, Wt = FORM.watch, now = g.time; let best = null, bd = 1e9;
    for (const sq of this.T.all) { if (!sq.tpl || sq.broken) continue; for (const m of sq.members) if (m.watching && m.alive) { const d = hyp(pl.x - m.x, pl.z - m.z); if (d < bd) { bd = d; best = m; } } }
    if (!best || now < (this.owNext || 0)) return;
    this.owNext = now + 1.2; best._owCd = now + Wt.cd; best.watching = false; this.stats.watch++;
    const dash = pl.stats && pl.stats.dash, lead = why === 'dash' && dash ? dash.speed * Math.max(0, pl.dashT) * 0.7 : 0;
    const a = Math.atan2(pl.x + (pl.dashX || 0) * lead - best.x, pl.z + (pl.dashZ || 0) * lead - best.z);
    mvKit.sched(g, { shape: 'l', x: best.x, z: best.z, a, len: Wt.len, wid: Wt.wid, t: Wt.wind, dmg: Wt.dmg, push: Wt.shove, src: best, kind: 'rush', sound: 'eshot' });
    best.aim = best.heading = a; best.tellT = Math.max(best.tellT || 0, Wt.wind); if (best.mech) best.mech.flash = 0.7;
    this._say(best.squad, best.x, best.z, ['Caught you hurrying!', 'OVERWATCH'], 'ow', 1.5);
  }
  // a squad-mate's siege mark gets a slow field laid under it
  // a bearer's plate knocked off for sec seconds (a dash here; a Ram shell or a harpoon via tactics.breach): its links drop at once
  breach(e, sec) { if (!e || !e.alive) return false; const now = this.g.time; e.plateOffT = Math.max(e.plateOffT || 0, now + sec); const sq = e.squad; if (sq && e.linkN > 0) this._wallBreak(sq, e); this.stats.breach = (this.stats.breach || 0) + 1; return true; }
  onSiege(e, x, z, r, T) { // T: seconds until the strike lands (roles.js); the field lasts at least that long and a second past it
    const sq = e && e.squad, g = this.g, C = FORM.combo, now = g.time; if (!sq || !sq.tpl || sq.broken || now < (sq.comboAt || 0) || !g.zones) return false;
    let h = null; for (const m of sq.members) if (m !== e && up(m) && m.slot && (m.slot.role === 'support' || m.slot.role === 'guard' || m.slot.role === 'wall')) { h = m; if (m.slot.role === 'support') break; }
    if (!h) return false;
    sq.comboAt = now + C.every; this.stats.combo++;
    g.zones.add({ x, z, r: Math.min(C.slowR, (r || C.slowR) + 0.6), t: T > 0 ? Math.max(C.slowT, T + 1) : C.slowT, type: 'slow', team: 1 });
    g.fx.beam(h.x, 2.2, h.z, x, 0.3, z, Theme.idx ? 0x2ee6ff : 0xffc83a, 0.1, 0.35, 2); this._say(sq, x, z, ['Sticky floor!', 'SLOW FIELD'], 'combo', 4);
    return true;
  }
  _combo(sq) { const L = this.g._strikes; if (!L || !L.length) return; for (const o of L) if (o.shape === 'c' && !o._sq && o.t > 0.6 && o.src && o.src.squad === sq) { o._sq = 1; this.onSiege(o.src, o.x, o.z, o.r); } }

  // ---------------------------------------------------------------- the leader falls; a member falls
  fallen(sq, e, led) {
    const ms = sq.members; if (!ms.length) return;
    this._unbuff(e); for (const m of ms) if (m.buffTo === e) this._unbuff(m);
    if (sq.broken) return;
    if (led) return this._break(sq, e);
    if (!fitKinds(sq.tpl, ms.map(typeOf)).ok) { this.unmake(sq); sq.fitDone = false; sq.born = Math.min(sq.born || 0, this.g.time - FORM.fitAfter); return; } // no longer this formation: it may still be another
    this.assign(sq); this._say(sq, e.x, e.z, ['Close up!', 'CLOSE RANKS'], 'close', 4);
  }
  _break(sq, at) {
    const g = this.g, L = FORM.leader; sq.broken = true; sq.brokenUntil = g.time + L.brokenT; sq.fstate = 'broken'; sq.links.length = 0; sq.leader = null; sq.openUntil = 0; this.stats.broken++;
    for (const m of sq.members) { m.braced = false; m.linkN = 0; m.watching = false; m.isLead = false; m.holdFire = 0; this._unbuff(m); if (m.alive) { control(m, 'stun', L.stagger * rand(0.8, 1.25)); if (m.mech) m.mech.flash = 0.9; g.fx.icon && g.fx.icon('stun', m.x, 3.6, m.z); } }
    if (g.armour && g.armour.onLeaderDown) { try { g.armour.onLeaderDown(sq, at); } catch (err) { /* the reward is cmb-armour's */ } }
    g.floatText(at.x, 5, at.z, P(['Oh no! Who is in charge?', 'FORMATION BROKEN']), 'warn'); g.fx.ring(at.x, at.z, 0.8, 10, 0.55, Theme.idx ? 0xff3ad0 : 0xffc83a, 2.2); this._horn('broke');
  }
  _reform(sq, tg) {
    sq.broken = false; const ms = sq.members;
    if (ms.length >= 2 && fitKinds(sq.tpl, ms.map(typeOf)).ok) { this.assign(sq); this.T._lead(sq); this._seat(sq, tg); this._state(sq, 'march'); this.stats.reformed++; const L = sq.leader || ms[0]; this._say(sq, L.x, L.z, ['Back in step!', 'REFORMED'], 'reform', 3); this._horn('form'); }
    else { this.unmake(sq); sq.fitDone = false; this.T._lead(sq); }
  }

  // ---------------------------------------------------------------- straight shots and the wall (combat.js, Battle.hitscan)
  // Where a shot from (x, z) along (dx, dz) meets a linked wall from its front, within maxT. Returns the shared { t, e } or null.
  wallHit(x, z, dx, dz, maxT) {
    const all = this.T.all, now = this.g.time; let best = null, bt = maxT;
    for (let k = 0; k < all.length; k++) {
      const sq = all[k], K = sq.links; if (!K || !K.length || sq.broken) continue;
      if (dx * Math.sin(sq.fa) + dz * Math.cos(sq.fa) > -0.15) continue; // only from the front
      for (let i = 0; i < K.length; i += 2) {
        const a = K[i], b = K[i + 1]; if (!this._linked(a, b, now)) continue;
        const sx = b.x - a.x, sz = b.z - a.z, den = dx * sz - dz * sx; if (den > -1e-6 && den < 1e-6) continue;
        const t = ((a.x - x) * sz - (a.z - z) * sx) / den, u = ((a.x - x) * dz - (a.z - z) * dx) / den;
        if (t >= 0 && t < bt && u >= 0 && u <= 1) { bt = t; best = u < 0.5 ? a : b; }
      }
    }
    if (!best) return null;
    this.stats.blocked++; this.hit.t = bt; this.hit.e = best; return this.hit;
  }
  // the same as a length (cmb-roles: aim lines and lanes cut short by a wall)
  wallLen(x, z, dx, dz, max) { const h = this.wallHit(x, z, dx, dz, max); if (!h) return max; this.stats.blocked--; return h.t; }
  // cmb-armour: a bearer's guard has just broken. Its links go at once and the wall has a gap until the guard is raised again.
  onGuardBreak(e) {
    const sq = e.squad; if (!sq || !sq.tpl || !sq.links) return; const had = e.linkN > 0; e.linkN = 0; e.braced = false;
    for (let i = sq.links.length - 2; i >= 0; i -= 2) if (sq.links[i] === e || sq.links[i + 1] === e) sq.links.splice(i, 2);
    if (had) this._wallBreak(sq, e);
  }
  _wallBreak(sq, e) { this.stats.wallBreaks = (this.stats.wallBreaks || 0) + 1; const A = this.g.armour; if (A && A.onWallBreak) { try { A.onWallBreak(sq, e); } catch (err) { /* the reward is cmb-armour's */ } } }
  // cmb-armour: where a hurt back-liner falls back to
  fallback(e) { return this.behindWall(e, _q) ? { x: _q.x, z: _q.z } : null; }

  // ---------------------------------------------------------------- chargers, one lane at a time
  _chargers() {
    const g = this.g, es = g.enemies, now = g.time, C = FORM.charge, pl = g.player; let act = 0;
    for (let i = 0; i < es.length; i++) { const e = es[i]; if (e.alive && e.def.ai === 'charger' && (e.mv || e.state === 'wind' || e.state === 'charge')) act++; }
    if (act) { this.chNext = now + C.gap; if (this.chPick) { this.stats.charges++; this.chPick = null; } }
    const go = !act && now >= this.chNext; let next = null, bs = 1e9;
    if (go && this.chPick && this.chPick.alive && now - this.chAt < 1.6) next = this.chPick;
    for (let i = 0; i < es.length; i++) {
      const e = es[i]; if (!e.alive || e.def.ai !== 'charger' || e.mv || e.mcd === undefined || e.state !== 'fight') continue;
      const sq = e.squad; if (sq && sq.broken && act < 2) continue; // a broken squad has lost its turn-taking (the cap still holds)
      if (go && !next && !(e.exposeT > 0) && !(e.stunT > 0) && e.los) { const d = hyp(pl.x - e.x, pl.z - e.z); if (d > 7 && d < 30) { const s = e.mcd + (sq && sq.tpl === 'pack' && e.slot ? (e.slot.lat - (sq.chLat ?? -99) > 0.1 ? -20 : 0) : 0); if (s < bs) { bs = s; this._cand = e; } } }
      if (e !== next && e.mcd < C.hold) e.mcd = C.hold + rand(0.15);
    }
    if (go && !next && bs < 1e9) { next = this._cand; this.chPick = next; this.chAt = now; const sq = next.squad; if (sq && sq.tpl === 'pack' && next.slot) { let last = true; for (const m of sq.members) if (m !== next && m.alive && m.def.ai === 'charger' && m.slot && m.slot.lat > next.slot.lat + 0.1) last = false; sq.chLat = last ? -99 : next.slot.lat; } }
    if (next && next.mcd > 0.02) next.mcd = 0.02;
    this._cand = null;
  }

  // ---------------------------------------------------------------- a dash meets a plate-bearer
  _dash(pl, now) {
    const dash = pl.stats && pl.stats.dash; if (!dash || pl.y > 1 || dash.type === 'jump' || dash.type === 'glide' || dash.type === 'burrow') return;
    const WL = FORM.wall, g = this.g;
    for (const sq of this.T.all) {
      const row = sq.wallRow; if (!sq.tpl || sq.broken || !row || !row.length) continue;
      for (const m of row) {
        if (!m.alive || m.state !== 'fight') continue;
        const dx = m.x - pl.x, dz = m.z - pl.z, d = hyp(dx, dz), rr = m.radius + pl.radius + 0.55; if (d > rr || dx * pl.dashX + dz * pl.dashZ <= 0) continue;
        if (m.braced) { // planted: the dash stops here
          const k = d > 0.01 ? (rr - 0.3) / d : 1; pl.x = m.x - dx * k; pl.z = m.z - dz * k; pl.vx = -pl.dashX * 5; pl.vz = -pl.dashZ * 5; pl.dashT = Math.min(pl.dashT, 0.01); m.kx = 0; m.kz = 0;
          if (this.post(m, _p) && hyp(_p.x - m.x, _p.z - m.z) < 2) { m.x += (_p.x - m.x) * 0.6; m.z += (_p.z - m.z) * 0.6; } // (and it is not shouldered off its place by the contact)
          if (!(m._dashAt > now - 0.8)) { m._dashAt = now; this.stats.braceStop++; g.fx.ring(m.x, m.z, m.radius + 0.4, m.radius + 2, 0.25, 0xffffff, 2); g.fx.shake && g.fx.shake(0.2); g.audio.play('land', { vol: 0.5 }); this._say(sq, m.x, m.z, ['Feet planted!', 'BRACED'], 'brace', 1.5); }
        } else if (!(m._dashAt > now - 1.2)) { // on the move, turning or open: it goes flying out of the line
          m._dashAt = now; this.breach(m, WL.outT); if (m.knock) m.knock(pl.dashX * WL.dashKnock, pl.dashZ * WL.dashKnock); control(m, 'stun', WL.dashStun); this.stats.dashOut++;
          g.fx.sparks && g.fx.sparks(m.x, 1.6, m.z, 6, 0xffffff, 8); this._say(sq, m.x, m.z, ['Bumped out of line!', 'OUT OF LINE'], 'out', 1.5);
        }
      }
    }
  }

  // ---------------------------------------------------------------- frame
  update(dt) {
    const g = this.g, pl = g.player, now = g.time;
    if ((this.chT -= dt) <= 0) { this.chT = 0.2; this._chargers(); }
    if (pl && pl.alive) {
      const dashing = pl.dashT > 0;
      if (dashing) this._dash(pl, now);
      if (dashing && !this.dashWas) this._punish('dash');
      if (pl.specCd > this.specWas + 0.5) this._punish('special');
      this.dashWas = dashing; this.specWas = pl.specCd || 0;
    }
    // a braced bearer does not give to a shove
    for (const sq of this.T.all) if (sq.fstate === 'locked' && sq.wallRow) for (const m of sq.wallRow) if (m.braced) { m.kx *= 0.2; m.kz *= 0.2; }
    // a holding formation's members turn together to face where it faces (a hostile only turns while it walks: standing in a
    // slot it kept whatever way its last step took it, so a held line looked like a crowd)
    { const r = FORM.face * dt;
      for (const sq of this.T.all) { const st = sq.fstate; if (!sq.tpl || sq.broken || sq.ax === undefined || (st !== 'hold' && st !== 'locked' && st !== 'tell')) continue;
        for (const m of sq.members) { if (!m.alive || !m.slot || m.slot.sq !== sq || m.slot.role === 'flank' || m.mv || m.stunT > 0 || hyp(m.vx || 0, m.vz || 0) > 1.5) continue; m.heading += clamp(angDiff(m.heading, sq.fa), -r, r); } } }
    this._draw();
    if (this.dbg && (this.dbgT = (this.dbgT || 0) - dt) <= 0) { this.dbgT = 0.4; this.dbg.textContent = this.readout(); }
  }

  // ---------------------------------------------------------------- readout (stable: the squad marker and the debug list read this)
  squads() {
    const out = this.rows; let n = 0;
    for (const sq of this.T.all) {
      let alive = 0; for (const m of sq.members) if (m.alive) alive++; if (!alive) continue;
      const r = out[n] || (out[n] = {}), D = sq.def; n++;
      r.id = sq.id; r.tpl = sq.tpl || null; r.name = D ? D.name : null; r.job = D ? D.job : null; r.counter = D ? D.counter : null;
      r.state = sq.state === 'retreat' ? 'retreat' : sq.tpl ? sq.fstate : 'loose'; r.alive = alive; r.n0 = sq.n0; r.leader = sq.leader && sq.leader.alive ? sq.leader : null; r.members = sq.members; r.x = sq.cx; r.z = sq.cz; r.asleep = !!(sq.members[0].post && sq.members[0].post.asleep);
    }
    out.length = n; return out;
  }
  readout() {
    const L = [];
    for (const r of this.squads()) L.push(`#${r.id} ${r.tpl || 'loose'} ${r.state}${r.asleep ? ' (asleep)' : ''} ${r.alive}/${r.n0} lead:${r.leader ? r.leader.type : '-'} [${r.members.map((m) => m.type + (m.slot ? ':' + m.slot.role : '') + (m.braced ? '*' : '') + (m.linkN ? '+' + m.linkN : '')).join(' ')}] @${r.x.toFixed(0)},${r.z.toFixed(0)}`);
    return L.join('\n') || '(no squads)';
  }
  // on-screen list, debug builds only (__hp.squads(true))
  show(on) {
    if (!DEBUG || typeof document === 'undefined') return;
    if (on && !this.dbg) { const el = (this.dbg = document.createElement('pre')); el.style.cssText = 'position:fixed;left:8px;top:120px;z-index:99;margin:0;padding:6px 8px;font:11px/1.35 monospace;color:#cfe;background:rgba(0,0,0,.55);pointer-events:none;white-space:pre'; document.body.appendChild(el); }
    else if (!on && this.dbg) { this.dbg.remove(); this.dbg = null; }
  }

  dispose() {
    this.show(false); const sc = this.g.scene;
    for (const k in this.bars) for (const m of this.bars[k]) sc.remove(m);
    for (const f of this.flags) sc.remove(f);
    for (const k in this.geo) this.geo[k].dispose(); for (const k in this.mats) this.mats[k].dispose();
  }
}
