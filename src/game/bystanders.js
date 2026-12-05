// @ts-check
import { Builder } from '../gfx/build.js';
// Bystanders get out of a fight. The market's small lives (the folk in little groups and queues, the child chasing pigeons, the
// pigeons, cats and the dog: cozy.js) and their war-layer counterparts notice when trouble starts near them (a hostile awake or
// arriving close by, a shot or a blast landing near, a marked attack over them), startle, and run to safety: in at the nearest
// doorway, out by a gateway, or behind solid cover on the far side from the fight, along a line that is clear of walls and keeps
// away from every hostile. Pigeons take off, the cat bolts under something. After a calm spell they peek out and wander home.
// They never collide and nothing can hit them, so they block no shot and no route and count for nothing.
// Cost: one decision pass a few times a second (staggered over the bystanders), straight-line runs, the meshes cozy.js already
// built; nothing is made during play. Market: comic, friendly panic. War: the villagers are pods, which stay put and react in
// place (below); the war layer's scrap critters scatter like the market's animals.

/** Tunables (seconds, metres, metres a second). */
export const RUN = {
  tick: 0.25,      // seconds between decision passes
  foeR: 25,        // an awake (or arriving) hostile this close starts them off
  noiseR: 12,      // a shot in flight or a blast landing this close
  teleR: 1.5,      // past the edge of a marked attack (one that covers them)
  clear: 10,       // a run never passes closer than this to a hostile (or a blast)
  plR: 3.5,        // ...nor this close to the player's frame
  far: 34,         // the farthest doorway or gateway looked at
  coverR: 24,      // the farthest piece of cover looked at
  startle: 0.45,   // the jump before they run
  calm: 8,         // seconds with nothing near before they peek out
  calmR: 30,       // "nothing near": no hostile within this of where they hid or of home
  peek: 1.8,       // seconds peeking before they wander back
  back: 2.4,       // walking pace home
  bolt: 13.5,      // a hostile this close to someone cowering (or running) sends them off again, quicker
  speed: { folk: 6, kid: 6.4, dog: 9.5, cat: 10, bird: 11 },
  runMax: 14,      // seconds running before they give up and cower where they are
  maxDanger: 160,  // danger points kept per pass (shots are sampled past this)
  lines: 14,       // straight lines checked per pass at most (each is a walk over the level's obstacles); the rest wait a pass
  passMs: 1,       // ...and no new decision once a pass has taken this long (milliseconds)
  keep: 14,        // a refuge is never closer than this to a hostile
  lane: 9,         // ...nor this close to the line from a hostile to the player's frame
};

const H = Math.PI / 2;
const OFFS = [0, 0.8, -0.8, 1.5, -1.5, 2.3, -2.3]; // turns off "straight away from it" tried when no refuge will do (radians)
const FACE = { folk: 0, kid: 0, dog: -H, cat: -H, bird: -H }; // which way each model's nose points
const YELP = ['Eek!', 'Oh my!', 'Yikes!', 'Eep!', 'Oh no!', 'Mind out!', '!'];
const ANIMAL = { dog: 'Yip yip!', cat: 'Mrrow!', bird: 'Coo!' };
const PHEW = ['Is it over?', 'Phew!', 'All quiet now?', 'Back to it, then.'];
// War layer: the villagers' counterparts are the sleepers' pods (cozy.js `villager`), and the sleepers never wake or move.
// When a fight comes near, a pod reacts where it stands: a shudder, the cyan strip in its glass flickering, then an amber
// status light while the trouble stays near, back to cyan when it has gone. The amber strip is one built mesh (shared glow
// material, vertex colour), copied onto every pod at load and hidden; nothing new is made during play.
const AMBER = 0xffb02e;
function podLamp() { const b = new Builder(); b.gbox(AMBER, 2.0, 0.33, 0.14, 0.05, 0, 1.1, 0.262); const m = b.build(undefined, { shadow: false }); m.userData.dyn = true; m.visible = false; return m; }

// scratch for the danger list (reused every pass)
const DX = new Float32Array(RUN.maxDanger), DZ = new Float32Array(RUN.maxDanger), DR = new Float32Array(RUN.maxDanger), DF = new Uint8Array(RUN.maxDanger);

export class Bystanders {
  /** @param {any} cozy the Cozy instance whose small lives these are */
  constructor(cozy) {
    this.cozy = cozy; this.g = cozy.game; this.war = !!cozy.war; this.W = cozy.world;
    /** @type {any[]} */ this.list = []; this.t = 0; this.tickT = 0; this.nd = 0; this.nf = 0; this.sayT = 0;
    /** @type {{x: number, z: number, r: number, t: number}[]} */ this.noises = [];
    /** @type {any[]} */ this.doors = []; /** @type {any[]} */ this.gates = []; /** @type {any[]} */ this.cover = [];
    this.stats = { startled: 0, hid: 0, back: 0, ms: 0, passes: 0, worst: 0 };
    this.ax = 0; this.az = 0; this._w = 0; this.passes = 0; this.budget = RUN.lines; this.t0 = 0; // the trouble's middle, as last worked out (_threat)
    for (const it of cozy.items) {
      const s = it.s;
      if (s.kind === 'folk') for (const p of s.people) this._add(p, it, 'folk');
      else if (s.kind === 'flock') { this._add(s.kid, it, 'kid'); for (const b of s.birds) this._add(b, it, 'bird'); }
      else if (s.kind === 'cat' || s.kind === 'dog') this._add(it.m, it, s.kind, true);
    }
    if (this.list.length) this._refuges();
  }

  _add(o, it, kind, self = false) {
    const s = it.s, a = { o, it, kind, self, st: 'home', t: 0, dec: Math.random() * RUN.tick, x: 0, z: 0, y: 0, yaw: 0, hx: 0, hz: 0, lx: o.position.x, lz: o.position.z, ly: o.position.y, lry: o.rotation.y, sc: o.scale.x,
      tx: 0, tz: 0, ix: 0, iz: 0, hide: '', calm: 0, said: false, ph: Math.random() * 6.28, sp: RUN.speed[kind] * (0.9 + Math.random() * 0.2) };
    if (self) { a.hx = s.x; a.hz = s.z; } else { const c = Math.cos(s.ry), n = Math.sin(s.ry); a.hx = s.x + a.lx * c + a.lz * n; a.hz = s.z - a.lx * n + a.lz * c; }
    a.x = a.hx; a.z = a.hz; o.rotation.order = 'YXZ'; this.list.push(a); // (turn first, then lean and wobble about its own axes)
    if (this.war && (kind === 'folk' || kind === 'kid')) { // a pod: it stays where it is; an amber strip ready over its cyan one
      const L = (this._lamp || (this._lamp = podLamp())).clone(); o.add(L); Object.assign(a, { pod: true, lamp: L, glass: o.userData.glow || null });
    }
  }

  // where to go: doorways, gateways, and solid cover near enough to anyone here (all found once, at load)
  _refuges() {
    const W = this.W, S = this.g.structs; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const a of this.list) { x0 = Math.min(x0, a.hx); x1 = Math.max(x1, a.hx); z0 = Math.min(z0, a.hz); z1 = Math.max(z1, a.hz); }
    const M = RUN.far;
    if (S && S.buildings) for (const B of S.buildings) for (const d of B.doors || []) this.doors.push({ B, x: d.x + d.nx * 1.2, z: d.z + d.nz * 1.2, ix: d.x - d.nx * 2.4, iz: d.z - d.nz * 2.4 });
    for (const q of (W && W.gateways) || []) this.gates.push({ x: q.x, z: q.z, ix: q.x + (q.nx || 0) * 4, iz: q.z + (q.nz || 0) * 4 });
    if (W && W.obstacles) for (const o of W.obstacles) {
      if (!o.alive || o.obb || o.gate || o.trigger || o.moving || o.edge || /^d(chair|table|lantern)$/.test(o.kind || '') || !(o.h >= 0.5) || Math.max(o.hx, o.hz) < 0.45 || Math.max(o.hx, o.hz) > 6) continue;
      if (o.x < x0 - M || o.x > x1 + M || o.z < z0 - M || o.z > z1 + M) continue;
      this.cover.push(o); if (this.cover.length >= 400) break;
    }
  }

  /** A blast (or anything loud) at (x, z) of radius r. */
  noise(x, z, r = 2) { const n = this.noises; if (n.length >= 16) n.shift(); n.push({ x, z, r: RUN.noiseR + r, t: this.t }); }

  // the danger points this pass: hostiles awake or arriving, blasts, shots, marked attacks (f=1 for a hostile, which the runs keep clear of)
  _dangers() {
    const g = this.g; let n = 0;
    const put = (x, z, r, f) => { if (n < RUN.maxDanger) { DX[n] = x; DZ[n] = z; DR[n] = r; DF[n] = f; n++; } };
    for (const e of g.enemies || []) if (e.alive && !(e.post && e.post.asleep) && !e.dormant) put(e.x, e.z, RUN.foeR, 1);
    for (const r of g.pending || []) if (r && r.t < 3 && typeof r.x === 'number') put(r.x, r.z, RUN.foeR, 1); // about to arrive
    const nf = n;
    for (const q of this.noises) if (this.t - q.t < 1.5) put(q.x, q.z, q.r, 2);
    const tl = (g.tele && g.tele.live) || [];
    // marked attacks (one that stays up for a long while is a standing hazard, not an attack coming); a lane is points along it
    for (const h of tl) {
      if (h.dead || h.kind === 'own' || h.T > 6) continue;
      if (h.k === 'r') { const L = h.len || 0, n = Math.min(10, Math.ceil(L / 6)); for (let k = 0; k <= n; k++) put(h.x + Math.sin(h.a) * L * k / Math.max(1, n), h.z + Math.cos(h.a) * L * k / Math.max(1, n), (h.wid || 2) / 2 + RUN.teleR + 1, 3); }
      else put(h.x, h.z, Math.max(h.r || 0, 2) + RUN.teleR, 3);
    }
    const P = g.proj;
    if (P) {
      for (const L of P.lobs || []) put(L.x1, L.z1, (L.aoe || 3) + RUN.noiseR, 2);
      const ls = P.list || [], room = RUN.maxDanger - n, step = ls.length > room ? Math.ceil(ls.length / Math.max(1, room)) : 1;
      for (let i = (this.passes || 0) % step; i < ls.length; i += step) { const p = ls[i]; if (p && p.life > 0 && typeof p.x === 'number') put(p.x, p.z, RUN.noiseR, 0); }
    }
    this.nd = n; this.nf = nf;
  }

  // the nearest danger that reaches (x, z), or -1; and the direction of the trouble as a whole (sets this.ax/this.az)
  _threat(x, z, need = 1) {
    let best = -1, bd = 1e9, sx = 0, sz = 0;
    for (let i = 0; i < this.nd; i++) { const dx = x - DX[i], dz = z - DZ[i], d = Math.hypot(dx, dz); if (d < DR[i] * need) { if (d < bd) { bd = d; best = i; } } if (d < 40) { const w = 1 / Math.max(2, d); sx += DX[i] * w; sz += DZ[i] * w; this._w = (this._w || 0) + w; } }
    const pl = this.g.player; // the player's frame is part of the fight too: hostiles come at it, so running towards it is no escape
    if (pl && this._w > 0) { const d = Math.hypot(x - pl.x, z - pl.z); if (d < 40) { const w = 0.8 / Math.max(2, d); sx += pl.x * w; sz += pl.z * w; this._w += w; } }
    const w = this._w || 0; this._w = 0;
    if (w > 0) { this.ax = sx / w; this.az = sz / w; } else if (best >= 0) { this.ax = DX[best]; this.az = DZ[best]; }
    return best;
  }
  // members of one group who startle together share one choice, a step apart (one search, not three)
  _pick(a) {
    const it = a.it, c = it._pick;
    if (a.kind !== 'bird' && c && c.pass === this.passes && Math.hypot(c.x0 - a.x, c.z0 - a.z) < 4) {
      const k = ++c.k, off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.8, tg = c.tg, px = -(tg.z - c.z0), pz = tg.x - c.x0, l = Math.hypot(px, pz) || 1;
      return { x: tg.x + (px / l) * off, z: tg.z + (pz / l) * off, ix: tg.ix + (px / l) * off * 0.5, iz: tg.iz + (pz / l) * off * 0.5, hide: tg.hide };
    }
    const tg = this._choose(a); if (!tg) return null; // (the pass ran out of time part way through the search: asked again next pass)
    it._pick = { pass: this.passes, x0: a.x, z0: a.z, tg, k: 0 }; return tg;
  }

  // is the straight line from a to b walkable, and clear of every hostile (and the player)?
  _clear(ax, az, bx, bz, self) {
    const W = this.W, L = Math.hypot(bx - ax, bz - az); if (L < 0.3) return true;
    const pl = this.g.player, ux = (bx - ax) / L, uz = (bz - az) / L;
    const seg = (px, pz) => { const t = Math.max(0, Math.min(L, (px - ax) * ux + (pz - az) * uz)); return Math.hypot(ax + ux * t - px, az + uz * t - pz); };
    for (let i = 0; i < this.nd; i++) { if (!DF[i]) continue; const now = Math.hypot(ax - DX[i], az - DZ[i]), need = Math.min(RUN.clear, now - 0.5); if (seg(DX[i], DZ[i]) < need) return false; }
    if (pl && !self) { const now = Math.hypot(ax - pl.x, az - pl.z); if (seg(pl.x, pl.z) < Math.min(RUN.plR, now - 0.3)) return false; }
    this.budget--; // (the dearer part: the level's edge, then its obstacles)
    if (W.sdf) { if (W.sdf(bx, bz) < 0.8) return false; for (let t = 0; t < L;) { const s = W.sdf(ax + ux * t, az + uz * t); if (s < 0.8) return false; t += Math.max(1, s - 0.6); } } // (stepping by the distance to the edge)
    return W.los ? W.los(ax, az, bx, bz) : true;
  }

  // choose where to run: the best refuge that takes them away from the trouble along a clear line
  _choose(a) {
    const DXa = this.ax, DZa = this.az, me = Math.hypot(a.x - DXa, a.z - DZa), top = this._top || (this._top = []); top.length = 0;
    const consider = (x, z, ix, iz, hide, bonus) => { // ranked on distances alone; only the best few have their line checked (below)
      const dM = Math.hypot(x - a.x, z - a.z); if (dM < 1) return;
      const dD = Math.hypot(x - DXa, z - DZa); if (hide !== 'cower' && hide !== 'under' && dD < Math.max(me + 3, 14)) return;
      if ((x - a.x) * (DXa - a.x) + (z - a.z) * (DZa - a.z) > 0.35 * dM * Math.max(me, 0.1)) return; // never toward the trouble
      if (this._lane(x, z)) return; // nor to somewhere a hostile already is, or will pass on its way to the player
      const sc = dD - 0.8 * dM + bonus; if (top.length >= 4 && sc <= top[top.length - 1].sc) return;
      let i = top.length; top.push({ x, z, ix, iz, hide, sc }); while (i > 0 && top[i - 1].sc < sc) { const q = top[i - 1]; top[i - 1] = top[i]; top[i] = q; i--; } if (top.length > 4) top.length = 4;
    };
    if (a.kind === 'bird') { const u = this._away(a); return { x: a.x + u.x * 26, z: a.z + u.z * 26, ix: 0, iz: 0, hide: 'up' }; }
    if (a.kind !== 'cat') for (const d of this.doors) { if (Math.abs(d.x - a.x) > RUN.far || Math.abs(d.z - a.z) > RUN.far) continue; if (!this._standing(d.B)) continue; consider(d.x, d.z, d.ix, d.iz, 'in', a.kind === 'dog' ? 2 : 8); }
    if (a.kind !== 'cat') for (const q of this.gates) { if (Math.abs(q.x - a.x) > RUN.far || Math.abs(q.z - a.z) > RUN.far) continue; consider(q.x, q.z, q.ix, q.iz, 'off', a.kind === 'dog' ? 6 : 2); }
    for (const o of this.cover) {
      if (this._busy()) break;
      if (!o.alive || Math.abs(o.x - a.x) > RUN.coverR || Math.abs(o.z - a.z) > RUN.coverR) continue;
      if (a.kind !== 'cat' && o.h < 1.1) continue; // people hide behind something they can crouch behind; the cat squeezes under anything
      const ux = o.x - DXa, uz = o.z - DZa, l = Math.hypot(ux, uz) || 1, e = Math.max(o.hx, o.hz) + 0.8, x = o.x + (ux / l) * e, z = o.z + (uz / l) * e;
      if (Math.hypot(x - DXa, z - DZa) < RUN.keep + 3) continue;
      consider(x, z, o.x, o.z, a.kind === 'cat' ? 'under' : 'cower', a.kind === 'cat' ? 10 : -2);
    }
    for (const q of top) if (this._clear(a.x, a.z, q.x, q.z, false)) return { x: q.x, z: q.z, ix: q.ix, iz: q.iz, hide: q.hide };
    const u = this._away(a); // nowhere good: straight away from it, a little to either side, as far as the line is clear
    // (out of time is not cornered: it used to answer "cower where they are", which swapped a good run for standing still a few
    // metres from a hostile whenever a pass was busy. No answer now, and whoever asked keeps going and asks again. The wider
    // turns are for someone standing between the hostiles and the player's frame, where "away" points at one or the other.)
    for (const lane of [true, false]) for (const D of [16, 8]) for (const off of OFFS) { // (first only where the fight is not headed)
      if (this._busy()) return null;
      const c = Math.cos(off), s = Math.sin(off), vx = u.x * c - u.z * s, vz = u.x * s + u.z * c, x = a.x + vx * D, z = a.z + vz * D;
      if (lane ? this._lane(x, z) : Math.abs(off) > 1) continue; if (this._clear(a.x, a.z, x, z, false)) return { x, z, ix: 0, iz: 0, hide: 'cower' };
    }
    return { x: a.x, z: a.z, ix: 0, iz: 0, hide: 'cower' }; // cornered: cower where they are
  }
  _foeAt(x, z) { let d = 1e9; for (let i = 0; i < this.nf; i++) d = Math.min(d, Math.hypot(x - DX[i], z - DZ[i])); return d; } // the nearest hostile
  // too near a hostile, or near the line between one and the player's frame (where the fight will be)?
  _lane(x, z) {
    const pl = this.g.player;
    for (let i = 0; i < this.nf; i++) {
      const fx = DX[i], fz = DZ[i]; if (Math.hypot(x - fx, z - fz) < RUN.keep) return true;
      if (!pl) continue; const lx = pl.x - fx, lz = pl.z - fz, L2 = lx * lx + lz * lz; if (L2 < 1 || L2 > 50 * 50) continue;
      const t = Math.max(0, Math.min(1, ((x - fx) * lx + (z - fz) * lz) / L2)); if (Math.hypot(fx + lx * t - x, fz + lz * t - z) < RUN.lane) return true;
    }
    return false;
  }
  _away(a) { const dx = a.x - this.ax, dz = a.z - this.az, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l }; }
  _standing(B) { if (!B.walls || !B.walls.length) return true; let up = 0; for (const w of B.walls) if (w.alive) up++; return up * 2 >= B.walls.length; }

  _place(a) {
    const o = a.o, s = a.it.s;
    if (a.self) { o.position.set(a.x, a.y, a.z); o.rotation.y = a.yaw + FACE[a.kind]; return; }
    const dx = a.x - s.x, dz = a.z - s.z, c = Math.cos(s.ry), n = Math.sin(s.ry);
    o.position.set(dx * c - dz * n, a.y, dx * n + dz * c); o.rotation.y = a.yaw + FACE[a.kind] - s.ry;
  }
  _say(a, text) { if (this.war || this.sayT > 0) return; this.sayT = 0.7; this.g.floatText(a.x, a.kind === 'folk' || a.kind === 'kid' ? 2.2 : 1.4, a.z, text, 'cozy'); }

  _startle(a) {
    const g = this.g, it = a.it, cz = this.cozy;
    a.st = 'startle'; a.t = RUN.startle; a.o.userData.away = true; it.m.userData.away = true; a.calm = 0; this.stats.startled++;
    if (!a.self) { /* where it is now: the idle animation moves it about */ const s = it.s, c = Math.cos(s.ry), n = Math.sin(s.ry), p = a.o.position; a.x = s.x + p.x * c + p.z * n; a.z = s.z - p.x * n + p.z * c; }
    a.y = 0; const tg = this._target(a); a.tx = tg.x; a.tz = tg.z; a.ix = tg.ix; a.iz = tg.iz; a.hide = tg.hide;
    a.yaw = Math.atan2(this.ax - a.x, this.az - a.z); // a look at the trouble first
    if (!it.told) { it.told = true; // once a group: a yelp, and what they were holding goes flying
      if (!this.war) { this._say(a, a.kind === 'folk' || a.kind === 'kid' ? YELP[(Math.random() * YELP.length) | 0] : ANIMAL[a.kind] || '!'); if (g.audio && g.audio.playAt) g.audio.playAt('jump', a.x, a.z, { vol: 0.25, pitch: 1.6 }); if (a.kind === 'folk' && cz.spill) cz.spill(a.x, a.z, 2); }
      else if (g.fx && g.fx.dust) g.fx.dust(a.x, a.z, 2, 0.3, 1);
    }
  }
  _run(a) { a.st = 'run'; a.t = 0; }
  _busy() { return this.budget <= 0 || performance.now() - this.t0 > RUN.passMs; }
  // where to go: the proper search if this pass has the time, else straight away from the trouble for now (looked at properly next pass)
  _target(a) {
    if (!this._busy()) { const tg = this._pick(a); if (tg) { a.quick = false; return tg; } }
    return this._awayNow(a);
  }
  // no time for the proper search: straight away from the trouble (a.quick makes the next pass look again properly)
  _awayNow(a) {
    a.quick = true; const u = this._away(a), W = this.W;
    for (const D of [10, 5]) { const x = a.x + u.x * D, z = a.z + u.z * D; if (!W.sdf || W.sdf(x, z) > 0.8) return { x, z, ix: 0, iz: 0, hide: 'cower' }; }
    return { x: a.x, z: a.z, ix: 0, iz: 0, hide: 'cower' };
  }
  _hidden(a) { return a.st === 'hid' && a.hide !== 'cower'; }

  update(dt) {
    const g = this.g, pl = g.player; if (!this.list.length || !pl) return;
    this.t += dt; this.sayT -= dt;
    this.tickT -= dt;
    if (this.tickT <= 0) { // the decision pass
      const t0 = (this.t0 = performance.now()); this.tickT = RUN.tick; this.passes = (this.passes || 0) + 1; this.stats.passes++;
      this._dangers(); this.budget = RUN.lines;
      for (const a of this.list) {
        if (a.st === 'home' && (Math.abs(a.x - pl.x) > 90 || Math.abs(a.z - pl.z) > 90)) continue; // (far off and at home: nothing to decide)
        a.dec -= RUN.tick; const st = a.st;
        if (a.pod) { this._podPass(a); continue; }
        if (st === 'home' || st === 'peek' || st === 'back') { const th = this._threat(a.x, a.z); if (th >= 0) { if (st === 'home') this._startle(a); else if (DF[th] === 3 && this._foeAt(a.x, a.z) > RUN.foeR) { if (st === 'back') { a.st = 'peek'; a.t = 1; } } /* on the way home, a mark (the tram coming) is waited out, not run from */ else { const tg = this._target(a); a.tx = tg.x; a.tz = tg.z; a.ix = tg.ix; a.iz = tg.iz; a.hide = tg.hide; a.y = 0; this._run(a); } } }
        else if (st === 'run') { // still a good way to go? (a hostile may have stepped across it)
          let close = 1e9; for (let i = 0; i < this.nf; i++) close = Math.min(close, Math.hypot(a.x - DX[i], a.z - DZ[i]));
          a.hurry = close < RUN.bolt ? 1.4 : 1; // a hostile right behind them: faster, and look again for somewhere else
          if (a.t > RUN.runMax || (close > RUN.calmR && !a.quick && a.t > 1)) { if (a.t > RUN.runMax) { a.st = 'hid'; a.hide = 'cower'; a.calm = 0; } continue; } // (nothing near now: just get there; never run for ever)
          if (!this._busy() && (a.quick || a.dec <= 0 || (close < RUN.bolt && a.dec <= 0.25))) { a.dec = 0.5; if (a.kind !== 'bird' && (a.quick || close < RUN.bolt || !this._clear(a.x, a.z, a.tx, a.tz, false))) { this._threat(a.x, a.z, 2); let tg = this._pick(a); if (tg) a.quick = false; else { tg = this._awayNow(a); if (Math.hypot(tg.x - a.x, tg.z - a.z) <= 2) tg = null; } /* (out of time: straight away now, looked at properly next pass; boxed in: keep going) */ if (tg) { a.tx = tg.x; a.tz = tg.z; a.ix = tg.ix; a.iz = tg.iz; a.hide = tg.hide; } } }
        } else if (st === 'hid') {
          let near = false;
          for (let i = 0; i < this.nd && !near; i++) { const rr = DF[i] === 1 ? RUN.calmR : DF[i] === 3 ? 0 : DR[i] - RUN.noiseR + 4; /* (a mark gets them out of it; it does not keep them hidden) */ if (Math.hypot(a.x - DX[i], a.z - DZ[i]) < rr || Math.hypot(a.hx - DX[i], a.hz - DZ[i]) < rr) near = true; }
          a.calm = near ? 0 : a.calm + RUN.tick;
          if (a.hide === 'cower' && near) { let close = false; for (let i = 0; i < this.nf; i++) if (Math.hypot(a.x - DX[i], a.z - DZ[i]) < RUN.bolt) close = true; if (close) { this._threat(a.x, a.z, 2); const tg = this._target(a); if (Math.hypot(tg.x - a.x, tg.z - a.z) > 2) { a.tx = tg.x; a.tz = tg.z; a.ix = tg.ix; a.iz = tg.iz; a.hide = tg.hide; this._run(a); } } }
          if (a.calm >= RUN.calm + (a.ph % 1) * 3) { a.st = 'peek'; a.t = RUN.peek; a.o.scale.setScalar(a.sc); a.y = 0; if (a.hide === 'in' || a.hide === 'off') { a.x = a.tx; a.z = a.tz; } a.yaw = Math.atan2(a.hx - a.x, a.hz - a.z); if (a.kind === 'folk' && Math.random() < 0.3) this._say(a, PHEW[(Math.random() * PHEW.length) | 0]); }
        }
      }
      const ms = performance.now() - t0; this.stats.ms += ms; if (ms > this.stats.worst) this.stats.worst = ms;
    }
    // movement and poses, every frame, for those not at home
    const T = this.t, war = this.war;
    for (const a of this.list) {
      if (a.st === 'home') continue;
      if (a.pod) { this._podFrame(a, dt); continue; }
      const o = a.o;
      if (a.st === 'startle') {
        a.t -= dt; const k = 1 - a.t / RUN.startle;
        if (a.kind === 'bird') a.y = k * 0.8;
        else if (war) { a.y = -0.05 * Math.sin(k * Math.PI); o.rotation.x = 0; }
        else { a.y = Math.sin(k * Math.PI) * (a.kind === 'cat' ? 0.9 : 0.7); o.scale.set(a.sc * (1 + 0.15 * Math.sin(k * 6.28)), a.sc * (1 - 0.15 * Math.sin(k * 6.28)), a.sc); }
        this._place(a); if (a.t <= 0) { o.scale.setScalar(a.sc); this._run(a); }
        continue;
      }
      if (a.st === 'run' || a.st === 'enter' || a.st === 'back') {
        const back = a.st === 'back', tx = a.st === 'enter' ? a.ix : back ? a.hx : a.tx, tz = a.st === 'enter' ? a.iz : back ? a.hz : a.tz;
        const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), v = (back ? RUN.back * (a.kind === 'bird' ? 4 : a.kind === 'dog' || a.kind === 'cat' ? 1.6 : 1) : a.sp * (a.hurry || 1)) * dt;
        a.t += dt;
        if (d > 0.05) { const m = Math.min(d, v); a.x += (dx / d) * m; a.z += (dz / d) * m; const want = Math.atan2(dx, dz); let dy = want - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * Math.min(1, dt * 14); }
        if (a.kind === 'bird') { a.y = back ? Math.max(0, Math.min(6, d * 0.4)) : Math.min(7, 0.8 + a.t * 4); o.rotation.z = Math.sin(T * 30 + a.ph) * 0.3; }
        else if (back) { a.y = Math.abs(Math.sin(T * 6 + a.ph)) * 0.06; o.rotation.z = 0; o.rotation.x = 0; }
        else if (war) { a.y = Math.abs(Math.sin(T * 11 + a.ph)) * 0.07; o.rotation.x = 0.12; } // the war layer's scrap critters: low and fast
        else { a.y = Math.abs(Math.sin(T * 15 + a.ph)) * (a.kind === 'dog' || a.kind === 'cat' ? 0.2 : 0.32); o.rotation.z = Math.sin(T * 19 + a.ph) * 0.28; o.rotation.x = 0.22; } // a comic little panic
        if (a.st === 'enter') { const k = Math.max(0, Math.min(1, d / 2.4)); o.scale.setScalar(a.sc * Math.max(0.001, k)); }
        if (a.kind === 'bird' && !back && d < 0.5) o.scale.setScalar(0.001);
        this._place(a);
        if (d <= 0.15 || (a.kind === 'bird' && !back && d < 0.5)) {
          if (back) { a.st = 'home'; o.position.set(a.lx, a.ly, a.lz); o.rotation.set(0, a.lry, 0); o.scale.setScalar(a.sc); if (a.self) o.position.set(a.hx, 0, a.hz); o.userData.away = false; this.stats.back++; itHome(a, this.list); }
          else if (a.st === 'run' && a.hide === 'in') { a.st = 'enter'; }
          else if (a.st === 'run' && a.hide === 'off') { a.st = 'enter'; a.ix = a.ix || a.x; a.iz = a.iz || a.z; }
          else { a.st = 'hid'; a.calm = 0; a.t = 0; this.stats.hid++; if (a.hide === 'under' || a.hide === 'in' || a.hide === 'off' || a.hide === 'up') o.scale.setScalar(0.001); if (a.hide === 'cower' || a.hide === 'under') a.yaw = Math.atan2(this.ax - a.x, this.az - a.z); }
        }
        continue;
      }
      if (a.st === 'hid') {
        if (a.hide === 'cower') { a.y = 0; o.rotation.x = 0; o.rotation.z = Math.sin(T * 40 + a.ph) * (war ? 0.02 : 0.06); if (!war) o.scale.set(a.sc * 1.1, a.sc * 0.72, a.sc * 1.1); this._place(a); }
        continue;
      }
      if (a.st === 'peek') {
        a.t -= dt; o.rotation.z = 0; o.rotation.x = 0;
        const look = Math.sin((RUN.peek - a.t) * 3.2) * 0.9; o.rotation.y = a.yaw + FACE[a.kind] + look - (a.self ? 0 : a.it.s.ry); // a look round
        if (a.kind === 'bird') a.y = 5;
        if (a.self) o.position.set(a.x, a.y, a.z); else { const s = a.it.s, dx = a.x - s.x, dz = a.z - s.z, c = Math.cos(s.ry), n = Math.sin(s.ry); o.position.set(dx * c - dz * n, a.y, dx * n + dz * c); }
        if (a.t <= 0) { a.st = 'back'; a.t = 0; }
      }
    }
  }

  /** For tests and the console: the danger points of the last pass ([x, z, reach, 1 hostile / 2 blast / 3 marked attack / 0 shot]). */
  dangers() { const out = []; for (let i = 0; i < this.nd; i++) out.push([+DX[i].toFixed(1), +DZ[i].toFixed(1), +DR[i].toFixed(1), DF[i]]); return out; }
  /** For tests and the console: where everyone is and what they are doing. */
  report() { return this.list.map((a) => ({ kind: a.kind, st: a.st, hide: a.hide, x: a.x, z: a.z, hx: a.hx, hz: a.hz, hidden: this._hidden(a) || a.st === 'enter', pod: !!a.pod, amber: !!(a.lamp && a.lamp.visible), lx: a.o.position.x, lz: a.o.position.z })); }

  // a pod's decision: alarmed when the trouble is near, calm again after a quiet spell
  _podPass(a) {
    if (a.st === 'home') { if (this._threat(a.x, a.z) >= 0) { a.st = 'hid'; a.hide = 'pod'; a.calm = 0; a.t = 0; this.stats.startled++; } return; }
    let near = false;
    for (let i = 0; i < this.nd && !near; i++) { const rr = DF[i] === 1 ? RUN.calmR : DF[i] === 3 ? 0 : DR[i] - RUN.noiseR + 4; if (Math.hypot(a.x - DX[i], a.z - DZ[i]) < rr) near = true; }
    a.calm = near ? 0 : a.calm + RUN.tick;
    if (a.calm >= RUN.calm + (a.ph % 1) * 3) { // settled: cyan again, still on its stand
      a.st = 'home'; a.hide = ''; const o = a.o; o.position.set(a.lx, a.ly, a.lz); o.rotation.set(0, a.lry, 0); if (a.lamp) a.lamp.visible = false; if (a.glass) a.glass.visible = true; this.stats.back++;
    }
  }
  // a pod, alarmed: a shudder that fades to a faint tremble, the glass flickering, then the amber strip (with the odd flicker)
  _podFrame(a, dt) {
    const o = a.o, T = this.t; a.t += dt;
    const amp = 0.035 * Math.max(0, 1 - a.t / 0.8) + 0.006;
    o.position.x = a.lx + Math.sin(T * 47 + a.ph) * amp; o.position.z = a.lz + Math.cos(T * 41 + a.ph) * amp; o.rotation.z = Math.sin(T * 33 + a.ph) * amp * 1.6;
    const early = a.t < 0.9, blink = early ? Math.sin(T * 38 + a.ph * 5) > 0 : Math.sin(T * 6.3 + a.ph) > 0.985;
    if (a.lamp) a.lamp.visible = !early && !blink; if (a.glass) a.glass.visible = early ? blink : false;
  }
}

/** Which way to walk to get away from the nearest awake hostile within `r` of (x, z) (a unit vector), or null if none is near.
 * For anyone walking off on their own: a freed sleeper heading home (tactics.js). @param {any} g @param {number} x @param {number} z */
export function fleeDir(g, x, z, r = RUN.foeR + 5) {
  let best = null, bd = r;
  for (const e of g.enemies || []) { if (!e.alive || (e.post && e.post.asleep)) continue; const d = Math.hypot(e.x - x, e.z - z); if (d < bd) { bd = d; best = e; } }
  if (!best) return null; const l = bd || 1; return { x: (x - best.x) / l, z: (z - best.z) / l };
}

// the group a bystander belongs to is "away" while any of its members is
function itHome(a, list) { const it = a.it; for (const q of list) if (q.it === it && q.st !== 'home') return; it.m.userData.away = false; it.told = false; }
