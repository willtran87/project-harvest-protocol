// @ts-check
// The tram service: an articulated two-car tram on the level's line. It keeps a timetable (shown on the minimap), stops at a
// halt mid-line with its doors open, can be called from either end, crushes what stands on the rails after a marked warning,
// and wears damage in stages until it leaves the rails. The player rides the roof (structures.js reads `tram`).
import * as THREE from 'three';
import { buildVehicle, SPECS, VEH, vehiclesOf, Solid } from './vehkit.js';
import { tele } from './telegraph.js';
import { tx } from '../core/theme.js';
import { rand, clamp } from '../core/util.js';

export const TRAM = {
  speed: 17, accel: 14, first: [18, 28], every: [32, 46], // cruise speed, and seconds to the first and between later trams
  stop: 2.4, stopChance: 0.7,                            // seconds at the halt, and how often it stops there at all
  warn: 1.6, hull: 900, blast: 1,                        // warning before it enters; hull and share of blast damage taken
  crush: 70, crushPlayer: 22, callT: 2.2, callReach: 7,  // what it does on the rails; a called tram arrives in callT
  board: { chance: 0.35, group: [['grunt', 2]], from: 2 }, // hostiles stepping off at the halt: chance per stop, who, from which tram on
  body: { hx: 1.2, hz: 6.4, h: 2.7 },                    // the two cars as one solid hull along the line (its weight: VEH.mass.tram); the roof is ridden, not walked through
};
const H = Math.PI / 2;

function dressCar(war, lead) {
  return (b, S, w, d) => {
    const { L, W, H: Hh, floor } = d, glass = war ? 0xff9a3a : 0xfff0b8, trim = war ? 0x8a8f98 : 0xfffbe8;
    // Framed lit window band, clerestory roof monitor, detailed bogie side-frames + coil springs, accordion bellows and pantograph
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) {
      const wz = i * L * 0.17, wy = floor + Hh * 0.62;
      b.box(war ? 0x16181c : 0x6a4228, 0.045, Hh * 0.31, L * 0.145, s * (W / 2 + 0.005), wy, wz);
      b.gbox(glass, war ? 1.2 : 1.05, 0.055, Hh * 0.25, L * 0.125, s * (W / 2 + 0.012), wy, wz);
    }
    b.cbox(war ? 0x23262b : 0xd8442f, W * 1.06, 0.14, L * 1.02, 0, floor + Hh + 0.02, 0, 0.05);
    b.cbox(trim, W * 0.56, 0.16, L * 0.78, 0, floor + Hh + 0.14, 0, 0.04);
    for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) b.gbox(glass, 0.9, 0.04, 0.08, 0.24, s * W * 0.285, floor + Hh + 0.14, k * L * 0.14);
    for (const z of [-L * 0.3, L * 0.3]) {
      b.cbox(0x1a1a1e, W * 0.9, 0.3, L * 0.26, 0, floor - 0.12, z, 0.05);
      for (const s of [-1, 1]) {
        b.box(war ? 0x8a8a92 : 0x5a3a22, 0.08, 0.16, L * 0.32, s * W * 0.46, floor - 0.1, z);
        for (const oz of [-0.28, 0.28]) b.cyl(0x4a4e58, 0.055, 0.055, 0.16, 6, s * W * 0.46, floor - 0.02, z + oz);
      }
    }
    // Articulated accordion coupling at the inner end
    b.cbox(0x1e2026, W * 0.78, Hh * 0.82, 0.34, 0, floor + Hh * 0.46, -L / 2 - 0.16, 0.04);
    for (let k = 0; k < 3; k++) b.box(0x323640, W * 0.82, Hh * 0.85, 0.04, 0, floor + Hh * 0.46, -L / 2 - 0.06 - k * 0.1);
    if (lead) {
      b.cbox(war ? 0xe9b22a : 0xfffbe8, W * 0.96, Hh * 0.44, 0.18, 0, floor + Hh * 0.26, L / 2 + 0.04, 0.04);
      b.box(war ? 0x16181c : 0x5a3a22, W * 0.84, Hh * 0.31, 0.05, 0, floor + Hh * 0.64, L / 2 + 0.025);
      b.gbox(war ? 0xff9a3a : 0x9ad8ff, war ? 1.25 : 1.0, W * 0.76, Hh * 0.25, 0.06, 0, floor + Hh * 0.64, L / 2 + 0.035);
      b.box(war ? 0x16181c : 0x5a3a22, 0.045, Hh * 0.27, 0.07, 0, floor + Hh * 0.64, L / 2 + 0.04);
      b.cbox(0x1a1c22, W * 0.56, 0.2, 0.09, 0, floor + Hh * 0.89, L / 2 + 0.035, 0.02);
      b.gbox(war ? 0xff5a1a : 0xffe08a, 1.9, W * 0.48, 0.13, 0.06, 0, floor + Hh * 0.89, L / 2 + 0.065);
      // Cowcatcher rail guard under the nose + diamond pantograph on insulators
      for (let k = -3; k <= 3; k++) b.box(war ? 0xe9b22a : 0x5a3a22, 0.06, 0.26, 0.18, k * W * 0.12, floor - 0.12, L / 2 + 0.12, 0.35);
      for (const s of [-1, 1]) {
        b.cyl(0x8a8f98, 0.06, 0.07, 0.12, 6, s * 0.34, floor + Hh + 0.24, 0);
        b.box(0x23262b, 0.045, 0.52, 0.045, s * 0.32, floor + Hh + 0.48, 0, 0, 0, s * -0.45);
        b.box(0x23262b, 0.045, 0.52, 0.045, s * 0.32, floor + Hh + 0.84, 0, 0, 0, s * 0.45);
      }
      b.box(0xc8ccd4, 1.16, 0.045, 0.08, 0, floor + Hh + 1.06, 0);
      if (!war) { b.cyl(0xd8a84a, 0.15, 0.18, 0.12, 8, 0, floor + Hh + 0.24, L * 0.36); b.ball(0xffd84a, 0.14, 0, 0, floor + Hh + 0.32, L * 0.36); }
    }
    if (!war) for (let i = -2; i <= 2; i++) b.ball([0xf2c9a0, 0xc89a70, 0xffe0c0][(i + 2) % 3], 0.16, 0, (i % 2 ? 0.6 : -0.6), floor + Hh * 0.62, i * L * 0.17);
    else for (const z of [-L * 0.2, L * 0.2]) { b.cyl(0x4a5058, 0.28, 0.28, 1.18, 8, 0, floor + Hh + 0.36, z, 0, 0, H); b.gbox(0xff78dc, 1.6, 0.48, 0.1, 0.22, 0, floor + Hh + 0.5, z); }
  };
}

export class TramService {
  constructor(game) {
    this.g = game; this.tram = null; this.n = 0; this.wait = rand(TRAM.first[0], TRAM.first[1]); this.wrecked = false; this.callCd = 0; this.promptT = 0;
    const TL = game.world.tramLine; this.TL = TL; this.haltU = TL ? TL.len / 2 : 0;
    /** @type {{ grp: THREE.Group, cars: any[] } | null} */ this._pool = null;
    if (TL) { this._pool = this._build(); this._pool.grp.visible = false; game.scene.add(this._pool.grp); }
    // a small halt mid-line: a sign the timetable hangs off (drawn once, static)
    this.alive = true; this.cost = VEH.budget.big; vehiclesOf(game).add(this); // on the fleet: it counts against the frame budget while a tram is out, and blasts reach it
  }
  get active() { return !!this.tram; }
  blast(x, z, r, d) { this._blast(x, z, r, d); }
  eta() { return this.tram ? 0 : Math.max(0, this.wait); }
  _build() {
    const g = this.g, war = g.horror, P = g.world.pal, grp = new THREE.Group(), cars = [];
    for (let i = 0; i < 2; i++) { const spec = { ...SPECS.tramCar(war), hgt: 2.3, dress: dressCar(war, i === 0) }; const B = buildVehicle(spec, P, war); B.group.position.z = i === 0 ? 3.25 : -3.25; if (i) B.group.rotation.y = Math.PI; grp.add(B.group); cars.push(B); }
    return { grp, cars };
  }
  spawn(dir, quick) {
    const g = this.g, TL = this.TL, { grp, cars } = this._pool || (this._pool = this._build());
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]; c.body.rotation.set(0, 0, 0);
      if (c.parts.doors) for (const d of c.parts.doors) { d.rotation.x = 0; d.position.z = d.userData.z0; }
      for (const tl of c.lights.tail) tl.visible = false;
    }
    grp.visible = true;
    grp.rotation.y = TL.yaw + (dir > 0 ? 0 : Math.PI); if (!grp.parent) g.scene.add(grp);
    const u0 = dir > 0 ? 1.6 : TL.len - 1.6;
    const t = this.tram = { m: grp, cars, u: u0, x: TL.ax + TL.dx * u0, z: TL.az + TL.dz * u0, dir, hit: new Set(), ding: 0, line: TL, speed: 0, halfLen: 6.5, hp: TRAM.hull, maxHp: TRAM.hull, stage: 0, hold: quick ? 0.4 : TRAM.warn, stopT: 0, stopped: false, willStop: Math.random() < TRAM.stopChance && TL.len > 44, door: 0, sway: 0, t: 0 };
    grp.position.set(t.x, 0, t.z); this.n++;
    // solid from the moment it stands in the doorway. Whoever is on the roof is not in its way, and a dash at its side is how it is boarded (structures.js)
    t.body = new Solid(g, { kind: 'tram', x: t.x, z: t.z, y: 0, yaw: TL.yaw, ...TRAM.body, fixed: true, owner: t, skip: (e) => e.onTram === t || !!e.boarder, onDash: (e) => !t.hit.has(e) || t.speed < 3 });
    { const cc = Math.abs(Math.cos(TL.yaw)), ss = Math.abs(Math.sin(TL.yaw));
      t.ob = g.world.addObstacle({ x: t.x, z: t.z, hx: TRAM.body.hx * cc + TRAM.body.hz * ss, hz: TRAM.body.hz * cc + TRAM.body.hx * ss, h: TRAM.body.h, alive: true, hp: 1e9, kind: 'tram', obb: true, nonav: true, moving: true, roofSkip: true, vehicle: { team: -1, _skipBlast: true, damage: (d) => { if (!g.player || g.player.onTram !== t) this.damage(d); } } }); }
    g.banner(['Mind the tram!', 'TRAM CROSSING'], 'warn', 1.6, 'safe'); g.audio.play('tramBell');
    // the whole run is marked before it moves: nothing on the rails is hit without warning
    t.lane = tele(g).lane(dir > 0 ? TL.ax : TL.bx ?? TL.ax + TL.dx * TL.len, dir > 0 ? TL.az : TL.bz ?? TL.az + TL.dz * TL.len, TL.yaw + (dir > 0 ? 0 : Math.PI), TL.len, 3.4, t.hold + 0.6, 'rush', null);
    return t;
  }
  _blast(x, z, r, d) { const t = this.tram; if (!t || d <= 0) return; const TL = this.TL, rx = x - t.x, rz = z - t.z; if (Math.abs(rx * TL.dx + rz * TL.dz) > t.halfLen + r || Math.abs(rx * TL.dz - rz * TL.dx) > 1.4 + r) return; this.damage(d * TRAM.blast); }
  damage(d) {
    const t = this.tram, g = this.g; if (!t || d <= 0) return; t.hp = Math.max(0, t.hp - d);
    const k = t.hp / t.maxHp, st = t.hp <= 0 ? 4 : k <= VEH.stages[1] ? (k <= 0.15 ? 3 : 2) : k <= VEH.stages[0] ? 1 : 0;
    if (st <= t.stage) return; t.stage = st;
    g.fx.sparks(t.x, 2, t.z, 8 + st * 4, g.horror ? 0xffb060 : 0xffe9a8, 9); g.fx.shake(0.15 + st * 0.08); g.audio.play(st >= 3 ? 'break' : 'hit', { vol: 0.5, pitch: 0.7 });
    if (st >= 1) for (const c of t.cars) c.body.rotation.z = 0.035;                       // dented: it lists
    if (st >= 2) { for (const c of t.cars) if (c.parts.doors) for (const dd of c.parts.doors) dd.rotation.x = 0.14; g.fx.smoke(t.x, 2.6, t.z, 5, 0.8, g.horror ? 0x2a2a2e : 0xb8b0a8); if (g.fx._confetti && !g.horror) g.fx._confetti(t.x, 2, t.z, 14, 6); } // windows out
    if (st >= 4) this._derail();
  }
  // Off the rails: the cars skew across the line and stay as wrecks (the level's own derail event does the big version).
  _derail() {
    const t = this.tram, g = this.g, TL = this.TL, W = g.world; if (!t) return;
    g.banner(['The tram has jumped the rails!', 'TRAM DERAILED'], 'warn', 2.2); g.fx.shake(0.6); g.audio.play('setpiece', { vol: 0.9 }); g.audio.play('explode', { vol: 0.7, size: 1.8 });
    const side = Math.random() < 0.5 ? 1 : -1; t.m.updateMatrixWorld(true);
    for (let i = 0; i < t.cars.length; i++) {
      const c = t.cars[i], al = (i === 0 ? 3.25 : -3.25) * t.dir, off = 2.2 + i * 1.6;
      const x = t.x + TL.dx * al + TL.dz * side * off, z = t.z + TL.dz * al - TL.dx * side * off;
      if (W.inside && !W.inside(x, z)) continue;
      t.m.remove(c.group); c.group.position.set(x, 0, z); c.group.rotation.set(rand(-0.05, 0.05), TL.yaw + side * rand(0.3, 0.7) + (i ? Math.PI : 0), side * rand(0.1, 0.2)); g.scene.add(c.group);
      for (const tl of c.lights.tail) tl.visible = false;
      { const yw = c.group.rotation.y, cc = Math.abs(Math.cos(yw)), ss = Math.abs(Math.sin(yw)), hx = TRAM.body.hx, hz = 3.1; // one car, lying askew: the box round it for cover and routes, the car itself to walk into
        const o = W.addObstacle({ x, z, hx: hx * cc + hz * ss, hz: hz * cc + hx * ss, h: 2.4, alive: true, hp: VEH.wreckHp + 200, kind: 'wreck', obb: true, mesh: c.group, colors: [0x55555c, 0x8a8a92] });
        new Solid(g, { kind: 'wreck', x, z, y: 0, yaw: yw, hx, hz, h: 2.4, fixed: true, anchor: true, live: () => o.alive }); }
      g.fx.smoke(x, 2.4, z, 6, 1.1, g.horror ? 0x1c1c20 : 0x8a8480); if (g.wreckArea) g.wreckArea(x, z, 3, 200);
    }
    if (t.lane) t.lane.cancel(); if (t.body) t.body.remove(); if (t.ob) t.ob.alive = false; g.scene.remove(t.m); this._pool = null; this.tram = null; this.wrecked = true; this.wait = 70; // the line is shut for a good while
    if (g.player && g.player.onTram) g.player.onTram = null;
  }
  update(dt, running) {
    const g = this.g, TL = this.TL, fx = g.fx, pl = g.player, hz = g.horror; if (!TL) return;
    const nx = TL.dz, nz = -TL.dx; this.callCd -= dt;
    if (!this.tram) {
      if (!running) return;
      this.wait -= dt;
      // call it from either end: stand by the doorway and press G
      if (pl && pl.alive && this.wait > TRAM.callT && this.callCd <= 0) for (const [ex, ez, d] of [[TL.ax, TL.az, 1], [TL.bx ?? TL.ax + TL.dx * TL.len, TL.bz ?? TL.az + TL.dz * TL.len, -1]]) {
        if (Math.hypot(pl.x - ex, pl.z - ez) > TRAM.callReach + 6) continue;
        this.promptT -= dt; if (this.promptT <= 0) { this.promptT = 2.4; g.floatText(pl.x, 3.6, pl.z, hz ? '[G] CALL TRAM' : '[G] Ring for the tram', hz ? 'grim' : 'cozy'); }
        const inp = g.app && g.app.input; if (inp && inp.hit && inp.hit('KeyG')) { this.wait = TRAM.callT; this.callDir = d; this.callCd = 20; g.audio.play('chime', { pitch: 1.8 }); g.floatText(pl.x, 3.6, pl.z, hz ? 'TRAM INBOUND' : 'Ding! On its way', hz ? 'grim' : 'cozy'); }
      }
      if (this.wait <= 0) { this.spawn(this.callDir || (Math.random() < 0.5 ? 1 : -1)); this.callDir = 0; }
      return;
    }
    const t = this.tram; t.t += dt;
    if (t.hold > 0) { t.hold -= dt; return; }
    // --- speed: cruise, slow into the halt, wait with the doors open, pull away
    let want = TRAM.speed * (t.stage >= 3 ? 0.55 : t.stage >= 2 ? 0.8 : 1) * (t.chase || 1); // chase: the express run slows it (vehmissions.js)
    const toHalt = (this.haltU - t.u) * t.dir;
    if (t.willStop && !t.stopped) { if (toHalt < 0.6) { t.stopped = true; t.stopT = TRAM.stop; this._atHalt(t); } else if (toHalt < 12) want = Math.max(2.5, want * toHalt / 12); }
    if (t.stopT > 0) { t.stopT -= dt; want = 0; t.door = Math.min(1, t.door + dt * 3); if (t.stopT <= 0.5) t.door = Math.max(0, t.door - dt * 6); } else t.door = Math.max(0, t.door - dt * 4);
    const was = t.speed; t.speed += clamp(want - t.speed, -TRAM.accel * 1.4 * dt, TRAM.accel * dt);
    t.u += t.dir * t.speed * dt; t.x = TL.ax + TL.dx * t.u; t.z = TL.az + TL.dz * t.u; t.m.position.set(t.x, 0, t.z); t.ding -= dt;
    // --- body motion: braking lean, side sway at speed, wheels turning, doors, brake lights
    const acc = (t.speed - was) / Math.max(dt, 1e-4); t.sway = Math.sin(t.t * 5.2) * 0.012 * (t.speed / TRAM.speed);
    for (let i = 0; i < t.cars.length; i++) { const c = t.cars[i], s = i ? -1 : 1; c.body.rotation.x = clamp(-acc * 0.004, -0.05, 0.05) * s; c.body.rotation.z = (t.stage >= 1 ? 0.035 : 0) + t.sway * s + Math.sin(t.t * 3.1 + i) * 0.006; for (const w of c.wheels) { w.spin += (t.speed * dt * s) / w.r; w.node.rotation.x = w.spin; } if (c.parts.doors) for (const d of c.parts.doors) d.position.z = d.userData.z0 + d.userData.slide * t.door; for (const tl of c.lights.tail) tl.visible = i === 1 && acc < -2; }
    const fwx = TL.dx * t.dir, fwz = TL.dz * t.dir, hardBrake = acc < -3.5 && t.speed > 3;
    if (!t._brkSnd && acc < -5 && t.speed > 6) { t._brkSnd = true; if (g.audio && g.audio.playAt) g.audio.playAt('vehBrake', t.x, t.z, { vol: 0.45, pitch: 1.25 }); } else if (acc >= -1) t._brkSnd = false;
    if (hardBrake && Math.random() < dt * 16) {
      for (const s of [-1, 1]) fx.sparks(t.x + nx * s * 1.05 + fwx * 2.2, 0.22, t.z + nz * s * 1.05 + fwz * 2.2, 2, 0xffd27a, 6);
    }
    if (acc > 3.5 && Math.random() < dt * 12) fx.sparks(t.x + fwx * 3.25, 3.65, t.z + fwz * 3.25, 3, hz ? 0xff9a4a : 0xbfe8ff, 6);
    if (t.ding <= 0 && t.speed > 2) {
      t.ding = 0.5;
      fx.sparks(t.x + fwx * 3.25, 3.65, t.z + fwz * 3.25, t.stage >= 1 ? 4 : 2, hz ? 0xffb060 : 0xbfe8ff, 5);
      if (hz || t.stage >= 2) fx.sparks(t.x + nx, 0.22, t.z + nz, 3, 0xffb060, 6);
      if (t.stage >= 2) fx.smoke(t.x, 2.8, t.z, 1, 0.7, hz ? 0x202024 : 0x9a948c);
      if (t.stage >= 3 && fx.fire) fx.fire(t.x - fwx * 2, 2.4, t.z - fwz * 2, 1, 0.5);
    }
    // --- anything on the rails is shoved clear (it was warned)
    if (t.speed > 3) {
      const shove = (e) => { const rx = e.x - t.x, rz = e.z - t.z, la = rx * nx + rz * nz, al = rx * TL.dx + rz * TL.dz; if (t.hit.has(e) || Math.abs(la) > 1.6 + (e.radius || 1) || Math.abs(al) > t.halfLen + (e.radius || 1) || (e.gy || 0) > 2.2) return 0; t.hit.add(e); const s = la >= 0 ? 1 : -1; if (e.knock) e.knock(s * 15 * nx + fwx * 6, s * 15 * nz + fwz * 6); fx.ring(e.x, e.z, 0.3, 2.4, 0.25, 0xffffff, 1.8, 1); fx.shake(0.2); return s; };
      for (const e of g.enemyTargets) if (e.alive && !(e.def && e.def.fly) && shove(e)) g.damage(e, TRAM.crush, { x: e.x, z: e.z, y: 1.5, dx: fwx, dz: fwz, kind: 'ram' });
      if (pl.alive && pl.y < 1 && !pl.onTram) { const s = shove(pl); if (s) { pl.vx += s * 16 * nx; if (pl.vz !== undefined) pl.vz += s * 16 * nz; pl.x += s * 1.2 * nx; pl.z += s * 1.2 * nz; pl.takeDamage(TRAM.crushPlayer, { dx: s * nx, dz: s * nz }); if (!hz) g.floatText(pl.x, 3, pl.z, 'Ding ding!', 'cozy'); } }
    }
    t.body.set(t.x, t.z, TL.yaw, dt, 0); if (t.ob) { t.ob.x = t.x; t.ob.z = t.z; } // the hull follows, after the marked hit has landed: whatever is still on the rails is shoved off them (below crushing speed, that is all it does)
    if (t.u > TL.len - 1.4 || t.u < 1.4) { this._gone(); this.wait = rand(TRAM.every[0], TRAM.every[1]); }
  }
  // At the halt: doors open, and sometimes company steps off.
  _atHalt(t) {
    const g = this.g, hz = g.horror; g.audio.playAt('tramBell', t.x, t.z, { vol: 0.7 }); g.audio.playAt('vehDoor', t.x, t.z); g.fx.dust(t.x, t.z, 4, 0.4, 3);
    g.floatText(t.x, 4.2, t.z, hz ? 'TRAM HALT' : 'Mind the doors!', hz ? 'grim' : 'cozy');
    const B = TRAM.board, D = g.director;
    if (this.n >= B.from && Math.random() < B.chance && g.spawnGroup && (!D || !D.room || D.room() >= 2) && g.mission && g.mission.id !== 'm1' && !g.mission.bare) {
      const nx = this.TL.dz, nz = -this.TL.dx; g.spawnGroup(B.group, { near: { x: t.x + nx * 3.4, z: t.z + nz * 3.4 }, delay: 0.5, entry: 'tram' });
      g.banner(['Somebody is getting off the tram!', 'HOSTILES DISEMBARKING'], 'warn', 1.8);
    }
  }
  _gone() { const t = this.tram; if (!t) return; if (t.lane) t.lane.cancel(); if (t.body) t.body.remove(); if (t.ob) t.ob.alive = false; t.m.visible = false; this.tram = null; }
  dispose() { this._gone(); if (this._pool) { if (this._pool.grp.parent) this.g.scene.remove(this._pool.grp); this._pool.grp.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); }); this._pool = null; } this.alive = false; vehiclesOf(this.g).delete(this); }
}
export const tramLabel = (svc, war) => (svc && !svc.tram && !svc.wrecked ? tx(['Tram ', 'TRAM ']) + Math.ceil(svc.eta()) + 's' : '');
