// @ts-check
// Vehicle set-pieces on missions. Each is optional: the mission's own objective is untouched.
//   41 centrepiece  a Siege Crawler rolls in mid-mission as a named boss: name card, the main bar, two phase shifts,
//                   reinforcements held while it is up (director: a live boss pauses them), and a wreck that stays.
//   40 ambush       a Chorus convoy (lead, wagon, rear guard: the escort's vehicles, hostile) runs a route with
//                   outriders. Stop each vehicle before it reaches the far end.
//   39 express run  ride the tram roof on a long line: the tram slows, outriders pace it and a gunship strafes the
//                   line. Stay on to the end for the bounty.
// The camera is never zoomed. Everything here is data in VEHM.
import { Theme, tx } from '../core/theme.js';
import { report } from '../core/report.js';
import { rand } from '../core/util.js';
import { buildVehicle, Vehicle, SPECS } from './vehkit.js';
import { tele } from './telegraph.js';
import { Enemy } from './enemies.js';
import { mvKit as K } from './moves.js';
import { control } from './control.js';

/** @type {any} */
export const VEHM = {
  crawler: {
    mission: 'm9', at: 105, minFrom: 34,                // seconds into the mission; how far from the player it enters. Not m4/m6/m8: their objectives use the boss slot
    name: ['The Banquet Roller', 'SIEGE CRAWLER // Road Warden'],
    hpMul: 0.42, dmgMul: 0.6, hamper: 'mend',           // against the roster crawler (hvehicles.js HVEH_DEFS.v_crawler); an orb from Tabs as it arrives
    phases: [0.66, 0.33], cdCap: [4.2, 3.2],            // hull shares that shift phase; move cooldown ceiling in phase 1 and 2
    escorts: [[['v_bike', 2]], [['v_bike', 2]]],
    bounty: 240, orbs: ['mend', 'rapid'],
  },
  ambush: {
    mission: 'm4', missions: ['m4', 'm6'], at: 70, minLen: 46, // seconds in; shortest route worth running
    speed: 3.0, gap: 2.6,                               // units per second; seconds between vehicles setting off
    cars: [['lead', 620], ['wagon', 460], ['guard', 560]],
    escorts: [['v_bike', 2]],
    each: 60, all: 150, orb: 'mend',                    // coins per vehicle stopped, and for stopping all three
    guard: { every: [5, 7], range: 20, T: 0.95, r: 2.6, dmg: 14 },            // the rear guard lobs one marked shell at where you stand
    lead: { every: [7, 9], range: 15, T: 0.9, len: 14, wid: 2.8, dmg: 16 },   // the lead marks the road ahead of it and shunts down it
  },
  chase: {
    missions: ['m8', 'm3', 'm1', 'm6'], slow: 0.32,     // tram speed while the run is on (share of cruise)
    bikes: 3, gunshipAfter: 3.5, minRide: 6,            // seconds on the roof that count as a run
    endAt: 12,                                          // this close to the end of the line counts as riding it out: the rider is set down 11 short of the doorway (structures.js), so the old 8 could never be met and every run read as lost
    bounty: 170, orb: 'rapid',
    board: { first: 5, every: [7, 10], max: 2, type: 'grunt', roofY: 2.7, halfWid: 1.3 }, // an outrider's passenger jumps aboard and fights on the roof
  },
  barge: {
    missions: ['m2', 'm7'], at: 64, minLen: 36,
    speed: 3.1, gap: 3.0,
    boats: [[['spice', 'ammo'], 380], [['crates', 'crates'], 340], [['catering', 'barrels'], 360]],
    each: 55, all: 135, orb: 'rapid',
  },
};

const war = () => Theme.idx === 1;

export class VehMissions {
  /** @type {any} */ centre = null;
  /** @type {any} */ amb = null;
  /** @type {any} */ run = null;
  /** @type {any} */ brg = null;
  /** @type {any[]} */ _bargePool = [];
  /** @type {any} */ _w1;
  /** @type {any} */ _w2;
  /** @type {any} */ _w3;
  /** @type {any} */ _w4;
  /** @type {any} */ _w5;
  /** @type {boolean} */ ownBoss = false;

  constructor(game) {
    this.g = game; this.id = game.mission && game.mission.id; this.t = 0;
    this.centre = null; this.centreDone = false; this.amb = null; this.ambDone = false; this.run = null; this.runDone = false;
    this.brg = null; this.brgDone = false; this._bargePool = []; this._ambPool = [];
  }

  // behind the loading screen (battle.js, once hveh exists): the centrepiece crawler's hull is made now and kept hidden, so
  // nothing is built when it rolls in (hvehicles.js prebuild; make() takes it)
  prepare() {
    const H = this.g.hveh; if (!H || !H.prebuild) return;
    if (this.id === VEHM.crawler.mission) { H.prebuild('v_crawler', null, 1); H.prebuild('v_bike', null, 4); }
    if ((VEHM.ambush.missions || [VEHM.ambush.mission]).includes(this.id)) {
      H.prebuild('v_bike', null, 2);
      const w = war(), P = this.g.world.pal;
      for (const [kind] of VEHM.ambush.cars) {
        const built = buildVehicle(SPECS[kind](w), P, w);
        built.group.visible = false;
        this.g.scene.add(built.group);
        this._ambPool.push(built);
      }
    }
    if (VEHM.chase.missions.includes(this.id)) { H.prebuild('v_bike', null, VEHM.chase.bikes); H.prebuild('v_gunship', null, 1); }
    if (VEHM.barge.missions.includes(this.id) && this.g.world && this.g.world.waterY != null) {
      const w = war(), P = this.g.world.pal;
      for (const [cg] of VEHM.barge.boats) {
        const built = buildVehicle({ ...SPECS.boat(w), cargo: cg[w ? 1 : 0] }, P, w);
        built.group.visible = false;
        this.g.scene.add(built.group);
        this._bargePool.push(built);
      }
    }
    for (const id of this.g.roster || []) if (H.is(id)) H.prebuild(id, null, 1);
  }
  targets(et) {
    const S = this.amb; if (S && !this.ambDone) for (const c of S.cars) if (c.alive && !c._gone && !c._out) et.push(c);
    const B = this.brg; if (B && !this.brgDone) for (const c of B.cars) if (c.alive && !c._gone && !c._out) et.push(c);
  }

  update(dt) {
    const g = this.g; if (g.state !== 'play' || !g.player || !g.player.alive) return; this.t += dt;
    try { this._centre(dt); } catch (e) { if (!this._w1) { this._w1 = 1; report('vehmissions:centre', e); } this.centreDone = true; }
    try { this._ambush(dt); } catch (e) { if (!this._w2) { this._w2 = 1; report('vehmissions:ambush', e); } this._endAmbush(true); }
    try { this._chase(dt); } catch (e) { if (!this._w3) { this._w3 = 1; report('vehmissions:chase', e); } this.runDone = true; }
    try { this._barge(dt); } catch (e) { if (!this._w5) { this._w5 = 1; report('vehmissions:barge', e); } this._endBarge(true); }
  }

  // ---- 41: the crawler as a centrepiece --------------------------------------------------------------------
  _centre(dt) {
    const g = this.g, C = VEHM.crawler, H = g.hveh;
    if (this.centreDone || this.id !== C.mission || !H) return;
    let v = this.centre;
    if (!v) {
      if (this.t < C.at || (g.boss && g.boss.alive) || (g.director && g.director.room && g.director.room() < 2)) return;
      const p = g.player, W = g.world; let E = null;
      for (const e of (g.director && g.director.entries) || []) { const d = Math.hypot(e.x - p.x, e.z - p.z); if (d > C.minFrom && (!E || d < E.d)) E = { x: e.x, z: e.z, d }; }
      if (!E) { const q = W.freePoint(p.x, p.z, C.minFrom, C.minFrom + 20); E = { x: q.x, z: q.z }; }
      if (!W.inside(E.x, E.z)) { const q = W.freePoint(E.x, E.z, 0, 8); E = { x: q.x, z: q.z }; }
      v = this.centre = H.make('v_crawler', E.x, E.z, { hpMul: C.hpMul, dmgMul: C.dmgMul, home: { x: E.x, z: E.z } });
      if (!v) { this.centreDone = true; return; }
      if (g.entries) g.entries.stamp(v, 'drive'); // it rolls in from a gateway, announced by hvehicles.js make() (banner and ping): an entrance, for entries.js's guarantee
      v.name = tx(C.name); v.centre = true; v.phase = 0; v.noMod = true;
      if (C.hamper) { const q = W.freePoint(p.x, p.z, 4, 8); g.zones.orb(q.x, q.z, C.hamper); }
      if (!g.boss || !g.boss.alive) { g.boss = v; this.ownBoss = true; } // name card (cine.js) and the main bar; the director holds reinforcements while it is up
      return;
    }
    if (v.alive) {
      const k = v.hp / v.maxHp, ph = k <= C.phases[1] ? 2 : k <= C.phases[0] ? 1 : 0;
      if (ph > v.phase && !v.bk) { // phase shift: outriders join, and it works faster (not on the kit: its phases are data/bosses.js `crawler`)
        v.phase = ph; const list = C.escorts[ph - 1] || [];
        g.banner([ph === 1 ? 'The Roller calls its scooters!' : 'The Roller is boiling over!', ph === 1 ? 'CRAWLER // OUTRIDERS CALLED' : 'CRAWLER // OVERDRIVE'], 'warn', 2.4);
        if (list.length) g.spawnGroup(list.map((q) => [q[0], q[1]]), { delay: 0.8 });
        g.fx.shake(0.35); g.audio.play('warn2', { vol: 0.7 });
      }
      if (v.phase > 0 && !v.M) v.cd = Math.min(v.cd, C.cdCap[v.phase - 1]);
      return;
    }
    // down: the hull stays where it stopped, the road is clear, the bounty drops beside it
    this.centreDone = true; if (this.ownBoss && g.boss === v) g.boss = null;
    for (const w of H.wrecks) if (w.v === v) { w.T = 1e9; w.shrink = false; }
    const x = v.x, z = v.z, q = g.world.freePoint(x, z, 3.5, 6);
    g.banner(['The road is clear!', 'SIEGE CRAWLER DESTROYED // ROAD CLEAR'], 'good', 2.8, 'obj:crawler');
    if (g.cine && g.cine.defeat) { g.cine.finCd = 0; g.cine.finish(x, z, 1.1, true); g.cine.defeat(v); } // its last beat, like the other four (cine.js): the slow moment and its own line
    g.dropScrap(q.x, q.z, C.bounty); C.orbs.forEach((o, i) => g.zones.orb(q.x + (i ? 1.4 : -1.4), q.z, o));
    if (war() && g.remains && g.remains.addHeap) { try { g.remains.addHeap({ x: x - Math.sin(v.heading) * 3.4, z: z - Math.cos(v.heading) * 3.4, r: 2.4, wires: 8 }); } catch (e) { report('vehmissions:hullHeap', e); /* the hull alone will do */ } }
    else if (g.fx._confetti) g.fx._confetti(x, 3, z, 30);
  }

  // ---- 40: the convoy ambush -------------------------------------------------------------------------------
  _ambush(dt) {
    const g = this.g, A = VEHM.ambush; if (this.ambDone || !(A.missions || [A.mission]).includes(this.id)) return;
    let S = this.amb;
    if (!S) {
      if (this.t < A.at || (g.boss && g.boss.alive)) return;
      const W = g.world, p = g.player, R = (W.plan && W.plan.routes) || []; let best = null, bl = 0;
      for (const r of R) { let L = 0; for (let i = 1; i < r.pts.length; i++) L += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]); if (L > bl) { bl = L; best = r; } }
      if (!best || bl < A.minLen) { this.ambDone = true; return; }
      let pts = best.pts.map((q) => ({ x: q[0], z: q[1] }));
      if (Math.hypot(pts[0].x - p.x, pts[0].z - p.z) < Math.hypot(pts[pts.length - 1].x - p.x, pts[pts.length - 1].z - p.z)) pts = pts.reverse(); // it sets off from the far end, towards you
      S = this.amb = { pts, cars: /** @type {Vehicle[]} */ ([]), next: 0, nextT: 0, stopped: 0, away: 0, len: bl };
      g.banner(['A Chorus caravan is passing through. Stop every cart!', 'CHORUS CONVOY ON THE ROAD // STOP ALL THREE VEHICLES'], 'warn', 3.2); g.audio.play('vehHorn', { vol: 0.8 });
      if (g.pings) { g.pings.push({ x: pts[0].x, z: pts[0].z, t: 0, T: 8, big: true }); g.pings.push({ x: pts[pts.length - 1].x, z: pts[pts.length - 1].z, t: 0, T: 8, big: false }); }
      if (A.escorts.length) g.spawnGroup(A.escorts.map((q) => [q[0], q[1]]), { delay: 1.2 });
    }
    S.nextT -= dt;
    if (S.next < A.cars.length && S.nextT <= 0) {
      const [kind, hp] = A.cars[S.next++]; S.nextT = A.gap;
      const pre = this._ambPool.shift(); if (pre) pre.group.visible = true;
      const a = S.pts[0], b = S.pts[1] || a, built = pre || buildVehicle(SPECS[kind](war()), g.world.pal, war());
      const car = new Vehicle(g, built, { x: a.x, z: a.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), hp: hp * (1 + (g.tier || 0) * 0.06), speed: A.speed, team: 1, crush: false, cost: 0.5, kind: 'chorus-' + kind,
        onWreck: (v) => { S.stopped++; const q = g.world.freePoint(v.x, v.z, 2.5, 5); g.dropScrap(q.x, q.z, A.each); g.floatText(v.x, 4, v.z, tx(['Cart stopped!', 'VEHICLE STOPPED']), 'good'); },
        onArrive: (v) => { if (!v.alive || v._gone) return; v._gone = true; S.away++; g.floatText(g.player.x, 4.6, g.player.z, tx(['One got through', 'ONE VEHICLE ESCAPED']), 'warn'); } });
      car.setPath(S.pts, { loop: false, speed: A.speed }); car._role = kind; car._asTarget = true; S.cars.push(car);
    }
    for (const c of S.cars) { if (c._gone && !c._out) { c._out = true; if (c._m && c._m.h) c._m.h.cancel(); try { c.dispose(); } catch (e) { report('vehmissions:carGone', e); } continue; } if (!c._out) { c.update(dt); this._carFight(c, dt); } }
    if (S.next >= A.cars.length && S.stopped + S.away >= A.cars.length) {
      if (S.away === 0) { const p = g.player, q = g.world.freePoint(p.x, p.z, 3, 6); g.dropScrap(q.x, q.z, A.all); g.zones.orb(q.x + 1.4, q.z, A.orb); g.banner(['Every cart stopped. The caravan is yours!', 'CONVOY STOPPED // CARGO RECOVERED'], 'good', 2.8); }
      else g.banner([`${S.stopped} of ${A.cars.length} carts stopped`, `CONVOY: ${S.stopped}/${A.cars.length} STOPPED`], S.stopped ? 'info' : 'warn', 2.6);
      this._endAmbush(false);
    }
  }
  // The convoy fights back, modestly, and always with a mark first: the rear guard lobs a shell at where you stand, and the
  // lead marks the road ahead of it and shunts down the mark. Neither fires without line of sight.
  _carFight(c, dt) {
    const g = this.g, F = VEHM.ambush[c._role], p = g.player; if (!F) return;
    const m = c._m;
    if (!c.alive || c._gone) { if (m && m.h) m.h.cancel(); c._m = null; return; }
    if (m) {
      m.t += dt; if (m.t < F.T) { if (c._role === 'lead') { m.h.x = c.x; m.h.z = c.z; m.x = c.x; m.z = c.z; } return; }
      c._m = null;
      if (c._role === 'guard') { K.strike(g, c, F.dmg, K.inCircle(m.x, m.z, F.r), 6); g.fx.explosion(m.x, 0.7 + (g.levelAt ? g.levelAt(m.x, m.z) : 0), m.z, F.r * 0.8); g.audio.play('explode', { vol: 0.5 }); }
      else { const sx = Math.sin(m.a), sz = Math.cos(m.a); K.strike(g, c, F.dmg, K.inLane(m.x, m.z, m.a, F.len, F.wid), 10, sx, sz); for (let i = 1; i < 5; i++) g.fx.dust(m.x + sx * i * 3, m.z + sz * i * 3, 3, 0.6, 1.6); g.fx.shake(0.2); g.audio.play('clank', { vol: 0.6 }); }
      return;
    }
    c._cd = (c._cd ?? rand(2.5, 4.5)) - dt; if (c._cd > 0) return;
    const d = Math.hypot(p.x - c.x, p.z - c.z); if (d > F.range || d < 0.5) return;
    { const fp = c.built.footprint || { hx: 1.3, hz: 2.6 }, o = Math.max(fp.hx, fp.hz) + 0.9; if (d > o + 0.5 && !g.world.los(c.x + ((p.x - c.x) / d) * o, c.z + ((p.z - c.z) / d) * o, p.x, p.z)) return; } // sight from outside its own solid footprint
    if (c._role === 'guard') { c._cd = rand(F.every[0], F.every[1]); c._m = { t: 0, x: p.x, z: p.z, h: tele(g).circle(p.x, p.z, F.r, F.T, 'blast', c) }; g.audio.play('charge', { dur: F.T, vol: 0.4 }); }
    else { const a = c.yaw, u = (p.x - c.x) * Math.sin(a) + (p.z - c.z) * Math.cos(a); if (u < 1) return; c._cd = rand(F.every[0], F.every[1]); c._m = { t: 0, x: c.x, z: c.z, a, h: tele(g).lane(c.x, c.z, a, F.len, F.wid, F.T, 'rush', c) }; g.audio.play('charge', { dur: F.T, vol: 0.4 }); }
  }
  _endAmbush(force) { const S = this.amb; this.ambDone = true; if (!S) return; if (force) for (const c of S.cars) { if (!c._out) { c._out = true; try { c.dispose(); } catch (e) { report('vehmissions:ambushEnd', e); } } } } // wrecks stay as cover; those are ordinary obstacles by then

  // ---- 39: the express run -----------------------------------------------------------------------------------
  _chase(dt) {
    const g = this.g, C = VEHM.chase, p = g.player; if (this.runDone || !C.missions.includes(this.id)) return;
    const tram = g.zones && g.zones.tram; let R = this.run;
    if (!R) {
      if (!tram || p.onTram !== tram || (tram.speed || 0) < 3 || (g.boss && g.boss.alive)) return;
      const TL = tram.line, left = tram.dir > 0 ? TL.len - tram.u : tram.u; if (left < 40) return; // not enough line left to make a run of it
      R = this.run = { tram, t: 0, gun: false, left };
      tram.chase = C.slow;
      g.banner(['Express run! Stay on the roof to the end of the line', 'EXPRESS RUN // HOLD THE ROOF TO THE END OF THE LINE'], 'warn', 3); g.audio.play('tramBell', { vol: 0.8 });
      for (let i = 0; i < C.bikes; i++) { const q = g.world.freePoint(p.x, p.z, 12, 20); g.pending.push({ t: 0.4 + i * 0.5, type: 'v_bike', x: q.x, z: q.z, opts: {} }); }
      return;
    }
    R.t += dt;
    this._boarders(R, dt);
    if (!R.gun && R.t > C.gunshipAfter) { R.gun = true; const q = g.world.freePoint(p.x, p.z, 26, 38); g.pending.push({ t: 0.2, type: 'v_gunship', x: q.x, z: q.z, opts: {} }); }
    const on = p.onTram === R.tram, gone = !g.zones.tram || g.zones.tram !== R.tram;
    if (on && !gone) return;
    if (R.tram) R.tram.chase = 1;
    this._boardersOff(R);
    this.runDone = true;
    const end = gone || (R.tram.dir > 0 ? R.tram.line.len - R.tram.u : R.tram.u) < C.endAt; // rode it to the end, or near enough
    if (end && R.t >= C.minRide) { const q = g.world.freePoint(p.x, p.z, 2.5, 5); g.dropScrap(q.x, q.z, C.bounty); g.zones.orb(q.x + 1.4, q.z, C.orb); g.banner(['End of the line. What a ride!', 'EXPRESS RUN COMPLETE'], 'good', 2.6); }
    else g.banner(['Off the roof. The tram rolls on', 'EXPRESS RUN LOST // OFF THE ROOF'], 'info', 2.2);
  }

  // Boarders: while the run is on and an outrider is pacing the tram, its passenger jumps aboard at the far end of the roof and
  // fights there. A boarder is an ordinary hostile; each frame it is carried with the tram, held at roof height and kept on the roof.
  _boarders(R, dt) {
    const g = this.g, B = VEHM.chase.board, tram = R.tram, TL = tram.line, p = g.player; if (!B || !TL) return;
    const list = R.boarders || (R.boarders = []), hl = (tram.halfLen || 4.2) - 0.7, nx = TL.dz, nz = -TL.dx, sp = (tram.speed ?? 17) * tram.dir;
    if (!R._fw && g.frames && g.frames.want) { R._fw = true; g.frames.want(B.type, B.max || 1); } // their frames are made ahead (framepool.js): a boarder jumps on unannounced
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i]; if (!e.alive) { list.splice(i, 1); continue; }
      e.x += TL.dx * sp * dt; e.z += TL.dz * sp * dt;
      const rx = e.x - tram.x, rz = e.z - tram.z, la = Math.max(-B.halfWid, Math.min(B.halfWid, rx * nx + rz * nz)), al = Math.max(-hl, Math.min(hl, rx * TL.dx + rz * TL.dz));
      e.x = tram.x + nx * la + TL.dx * al; e.z = tram.z + nz * la + TL.dz * al; e.gyHold = B.roofY; e.kx = 0; e.kz = 0;
    }
    R.boardT = (R.boardT ?? B.first) - dt; if (R.boardT > 0 || list.length >= B.max) return;
    R.boardT = rand(B.every[0], B.every[1]);
    let bike = null, bd = 16; for (const e of g.enemies) if (e.alive && e.type === 'v_bike') { const d = Math.hypot(e.x - tram.x, e.z - tram.z); if (d < bd) { bd = d; bike = e; } }
    if (!bike) return; // nobody alongside to jump from
    const prx = p.x - tram.x, prz = p.z - tram.z, pal = prx * TL.dx + prz * TL.dz, al = pal >= 0 ? -hl : hl; // the end of the roof away from the player
    let e; try { e = new Enemy(g, B.type, tram.x + TL.dx * al, tram.z + TL.dz * al, { noDrop: true, noSquad: true, noMod: true }); } catch (err) { if (!this._w4) { this._w4 = 1; report('vehmissions:boarder', err); } return; }
    e.rtype = B.type; e.boarder = true; e.noSquad = true; e.gy = B.roofY; e.gyHold = B.roofY; control(e, 'hold', 0.7); // lands, steadies, then fights
    g.enemies.push(e); list.push(e);
    g.fx.dust(bike.x, bike.z, 4, 0.5, 1.4); g.fx.sparks(e.x, B.roofY + 0.6, e.z, 8, 0xffd27a, 7); g.audio.play('land', { vol: 0.6, pitch: 1.2 });
    g.floatText(e.x, B.roofY + 3.2, e.z, tx(['Stowaway!', 'BOARDER ON THE ROOF']), 'warn');
  }
  // the run is over: anyone still on the roof steps off to the side and carries on as an ordinary hostile on the ground
  _boardersOff(R) {
    const list = R.boarders; if (!list || !R.tram || !R.tram.line) return; const TL = R.tram.line, nx = TL.dz, nz = -TL.dx, W = this.g.world;
    list.forEach((e, i) => { if (!e.alive) return; const s = i % 2 ? 1 : -1; let x = e.x + nx * s * 3.6, z = e.z + nz * s * 3.6; if (W.inside && !W.inside(x, z)) { x = e.x - nx * s * 3.6; z = e.z - nz * s * 3.6; } if (!W.inside || W.inside(x, z)) { e.x = x; e.z = z; } });
    list.length = 0;
  }

  // ---- 42: canal / harbor supply barge intercept -----------------------------------------------------------
  _barge(dt) {
    const g = this.g, B = VEHM.barge; if (this.brgDone || !B.missions.includes(this.id)) return;
    let S = this.brg;
    if (!S) {
      if (this.t < B.at || (g.boss && g.boss.alive)) return;
      const W = g.world, p = g.player, WLf = W && W.waterLife, lanes = (WLf && WLf.boats) || [];
      let best = null, bl = 0;
      for (const b of lanes) if (b.L && b.L.pts && b.L.pts.length >= 4 && b.len > bl) { bl = b.len; best = b.L.pts; }
      if (!best || bl < B.minLen) { this.brgDone = true; return; }
      let fi = 0, fd = -1;
      for (let i = 0; i < best.length; i++) { const d = Math.hypot(best[i][0] - p.x, best[i][1] - p.z); if (d > fd) { fd = d; fi = i; } }
      const nPts = Math.max(4, Math.ceil(best.length * 0.78)), pts = [];
      for (let k = 0; k < nPts; k++) { const q = best[(fi + k) % best.length]; pts.push({ x: q[0], z: q[1] }); }
      S = this.brg = { pts, cars: /** @type {Vehicle[]} */ ([]), next: 0, nextT: 0, stopped: 0, away: 0 };
      g.banner(['A pantry flotilla is crossing the canal. Tip every barge!', 'SUPPLY BARGES IN THE CHANNEL // SINK ALL THREE'], 'warn', 3.2);
      g.audio.play('vehHorn', { vol: 0.75, pitch: 0.72 });
      if (g.pings) { g.pings.push({ x: pts[0].x, z: pts[0].z, t: 0, T: 8, big: true }); g.pings.push({ x: pts[pts.length - 1].x, z: pts[pts.length - 1].z, t: 0, T: 8, big: false }); }
    }
    S.nextT -= dt;
    if (S.next < B.boats.length && S.nextT <= 0) {
      const [cg, hp] = B.boats[S.next++]; S.nextT = B.gap;
      const a = S.pts[0], b = S.pts[1] || a, w = war();
      let built = this._bargePool.pop();
      if (built) built.group.visible = true;
      else built = buildVehicle({ ...SPECS.boat(w), cargo: cg[w ? 1 : 0] }, g.world.pal, w);
      const boat = new Vehicle(g, built, { x: a.x, z: a.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), hp: hp * (1 + (g.tier || 0) * 0.06), speed: B.speed, team: 1, solid: false, obstacle: false, crush: false, cost: 0.35, kind: 'chorus-barge', payoff: cg[w ? 1 : 0],
        onWreck: (v) => { S.stopped++; const q = g.world.freePoint(v.x, v.z, 2.5, 9); g.dropScrap(q.x, q.z, B.each); g.floatText(v.x, (v.y || 0) + 3.6, v.z, tx(['Barge tipped!', 'BARGE SUNK']), 'good'); },
        onArrive: (v) => { if (!v.alive || v._gone) return; v._gone = true; S.away++; g.floatText(g.player.x, 4.6, g.player.z, tx(['One sailed through', 'ONE BARGE ESCAPED']), 'warn'); } });
      boat.setPath(S.pts, { loop: false, speed: B.speed }); boat._asTarget = true; S.cars.push(boat);
    }
    for (const c of S.cars) { if (c._gone && !c._out) { c._out = true; try { c.dispose(); } catch (e) { report('vehmissions:bargeGone', e); } continue; } if (!c._out) c.update(dt); }
    if (S.next >= B.boats.length && S.stopped + S.away >= B.boats.length) {
      if (S.away === 0) { const p = g.player, q = g.world.freePoint(p.x, p.z, 3, 6); g.dropScrap(q.x, q.z, B.all); g.zones.orb(q.x + 1.4, q.z, B.orb); g.banner(['Every barge tipped. The hampers are yours!', 'BARGES SUNK // CARGO RECOVERED'], 'good', 2.8); }
      else g.banner([`${S.stopped} of ${B.boats.length} barges tipped`, `BARGES: ${S.stopped}/${B.boats.length} SUNK`], S.stopped ? 'info' : 'warn', 2.6);
      this._endBarge(false);
    }
  }
  _endBarge(force) { const S = this.brg; this.brgDone = true; if (!S) return; if (force) for (const c of S.cars) { if (!c._out) { c._out = true; try { c.dispose(); } catch (e) { report('vehmissions:bargeEnd', e); } } } }

  dispose() {
    this._endAmbush(true); this._endBarge(true);
    if (this.amb) for (const c of this.amb.cars) { try { c.dispose(); } catch (e) { report('vehmissions:dispose', e); } }
    if (this.brg) for (const c of this.brg.cars) { try { c.dispose(); } catch (e) { report('vehmissions:disposeBarge', e); } }
    for (const b of this._bargePool) { b.group.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); }); if (b.group.parent) b.group.parent.remove(b.group); }
    for (const b of this._ambPool) { b.group.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); }); if (b.group.parent) b.group.parent.remove(b.group); }
    this._bargePool.length = 0; this._ambPool.length = 0; this.amb = null; this.brg = null; this.centre = null; this.run = null;
  }
}
