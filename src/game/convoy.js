// @ts-check
// The escort convoy as a column: a lead vehicle out in front, the float (the Structure the mission is about), a cargo wagon and
// a rear guard, all following the route. The column brakes when the float halts, limps when it is badly hurt (a smoking wheel),
// can be mended by standing beside the float, and the rear guard has a seat on its roof with a turret (market: a serving hatch).
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { buildVehicle, buildCargo, Vehicle, Solid, SPECS, VEH } from './vehkit.js';
import { rand, clamp } from '../core/util.js';

export const CONVOY = {
  gaps: { lead: 6.4, wagon: -5.8, guard: -10.8 },  // places in the column, along the route from the float
  limpAt: 0.5, limp: 0.85,                        // below this share of hull a wheel smokes and the column slows to this
  mend: { rate: 38, reach: 4.4, cap: 0.8 },        // hull a second while the player stands by the float with no hostile near, up to this share
  mount: { reach: 3.6, y: 2.1 },                   // getting on the rear guard's roof
  turret: { every: 0.24, dmg: 9, speed: 34, range: 26 },
  float: { hx: 1.5, hz: 2.3, h: 2.2 },             // the float's hull (weights: VEH.mass float, lead, wagon, guard)
};

export class EscortTrain {
  constructor(game, cv, along, total) {
    this.g = game; this.cv = cv; this.along = along; this.total = total; this.speedK = 1; this.rider = false; this.fireT = 0; this.promptT = 0; this.smokeT = 0;
    const war = game.horror, P = game.world.pal; this.cars = {};
    const mk = (key, spec) => { const B = buildVehicle(spec, P, war); const v = new Vehicle(game, B, { obstacle: false, fixed: true, skip: key === 'guard' ? (e) => this.rider && e === game.player : undefined /* solid: frames walk round the column and it shoves what stands in its road, harmlessly (no cover of its own: shots pass, as before). Whoever is in the seat is not in its way */, crush: false, team: 0, cost: VEH.budget.cost, sound: key === 'lead' ? 'engine' : null, noTracks: key !== 'lead', kind: 'convoy-' + key }); v.gap = CONVOY.gaps[key]; this.cars[key] = v; return v; };
    mk('lead', { ...SPECS.lead(war), dress: (b, S, w, d) => { // a plough (war) or a bandstand front with a bell (market): the one that clears the way
      if (war) { b.cbox(0xe9b22a, d.W * 1.1, 0.5, 0.2, 0, d.floor + 0.2, d.L / 2 + 0.22, 0.04, 0.4); b.cyl(P.metal, 0.07, 0.07, 1.2, 6, d.W * 0.36, d.floor + d.H + 0.6, -d.L * 0.2); }
      else { b.cyl(0xffd84a, 0.2, 0.26, 0.26, 10, 0, d.floor + d.H + 0.44, d.L * 0.2); for (let i = 0; i < 5; i++) b.cone([P.cloth1, P.cloth3, 0xffd84a][i % 3], 0.12, 0.26, 3, -d.W * 0.4 + i * d.W * 0.2, d.floor + d.H * 0.9, d.L / 2 - d.L * 0.28 - 0.02, Math.PI); } } });
    mk('wagon', { ...SPECS.wagon(war) });
    mk('guard', { ...SPECS.guard(war), dress: (b, S, w, d) => { b.cyl(war ? P.metalD : 0xfff2d8, 0.5, 0.56, 0.24, 10, 0, d.floor + d.H + 0.12, -d.L * 0.12); for (const s of [-1, 1]) b.box(war ? P.metal : P.cloth2, 0.06, 0.4, d.L * 0.5, s * d.W * 0.44, d.floor + d.H + 0.2, -d.L * 0.1); } });
    // the turret on the rear guard: a node of its own so it can turn to the aim
    { const tb = new Builder(P), g = this.cars.guard.built; if (war) { tb.cbox(P.metal, 0.5, 0.3, 0.6, 0, 0.15, 0, 0.05); tb.cyl(P.metalD, 0.07, 0.07, 1.0, 6, 0, 0.2, 0.6, Math.PI / 2); tb.gbox(P.glow, 1.8, 0.3, 0.06, 0.06, 0, 0.32, -0.2); } else { tb.cbox(0xfff2d8, 0.6, 0.3, 0.5, 0, 0.15, 0, 0.08); tb.cyl(0xc8ccd4, 0.09, 0.12, 0.8, 8, 0, 0.22, 0.5, Math.PI / 2); tb.ball(P.food1 ?? 0xd8442f, 0.14, 1, 0, 0.4, 0); }
      this.turret = tb.build(); this.turret.position.set(0, g.dims.floor + g.dims.H + 0.24, -g.dims.L * 0.12); g.body.add(this.turret); }
    this.place(0, true);
    // the float itself: its obstacle stays for cover and shots, but frames collide with the hull as it is turned on the route
    if (cv.ob) { cv.ob.obb = true; this.floatBody = new Solid(game, { kind: 'float', x: cv.x, z: cv.z, yaw: this._floatYaw(), ...CONVOY.float, fixed: true, live: () => cv.alive && cv.ob.alive !== false }); }
  }
  _floatYaw() { const r = this.cv.root; return (r ? r.rotation.y : Math.PI / 2) + Math.PI / 2; } // the float's model lies along its x axis
  place(d, snap) {
    for (const k in this.cars) { const v = this.cars[k], q = this.along(clamp(d + v.gap, 0, this.total)), pre = d + v.gap < 0 ? -(d + v.gap) : 0; // before the start the column is drawn up behind the float
      const tx_ = q.x - q.dx * pre, tz_ = q.z - q.dz * pre, yaw = Math.atan2(q.dx, q.dz);
      if (snap) { v.x = tx_; v.z = tz_; v.yaw = yaw; v._place(0); } else v._tx = tx_, v._tz = tz_, v._tyaw = yaw; }
  }
  // d: distance the float has covered; go: whether the column is rolling this frame
  update(dt, d, go, foe) {
    const g = this.g, cv = this.cv, pl = g.player, fx = g.fx, war = g.horror; if (!cv.alive) { this.dismount(); return; }
    const k = cv.hp / (cv.maxHp || cv.hp || 1); this.speedK = k < CONVOY.limpAt ? CONVOY.limp : 1;
    this.place(d, false);
    if (this.floatBody) this.floatBody.set(cv.x, cv.z, this._floatYaw(), dt, cv.y || 0);
    for (const key in this.cars) { const v = this.cars[key], dx = v._tx - v.x, dz = v._tz - v.z, dist = Math.hypot(dx, dz), was = v.speed;
      let da = v._tyaw - v.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); const turn = clamp(da, -2.2 * dt, 2.2 * dt); v.yaw += turn;
      v.x += dx * Math.min(1, dt * 6); v.z += dz * Math.min(1, dt * 6); v.speed = go ? dist / Math.max(dt, 1e-3) * Math.min(1, dt * 6) : 0; if (v.speed > 6) v.speed = 6;
      const acc = (v.speed - was) / Math.max(dt, 1e-3); v.t += dt;
      v.steer += (clamp(dt > 0 ? (turn / dt) * 0.3 : 0, -0.5, 0.5) - v.steer) * Math.min(1, dt * 8); v.roll += (clamp(-v.steer * 0.05, -0.05, 0.05) - v.roll) * Math.min(1, dt * 4);
      v.pitch += (clamp(-acc * 0.004, -0.05, 0.05) - v.pitch) * Math.min(1, dt * 5); v.rock = go ? Math.sin(v.t * 7 + v.gap) * 0.014 : 0;
      for (const w of v.built.wheels) { w.spin += (v.speed * dt) / w.r; w.node.rotation.x = w.spin; if (w.steer) w.node.rotation.y = v.steer * 1.2; }
      for (const t of v.built.lights.tail) t.visible = !go; // halted: brake lights
      v._place(dt); v._sound(dt); if (v.built.cargo) v.built.cargo.rotation.z = v.rock * 2;
    }
    // --- a smoking wheel when badly hurt
    if (k < CONVOY.limpAt) { this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = 0.3; fx.smoke(cv.x + rand(-1.4, 1.4), 0.8, cv.z + rand(-1.4, 1.4), 1, 0.6, war ? 0x202024 : 0x9a948c); if (Math.random() < 0.3) fx.sparks(cv.x, 0.4, cv.z, 2, 0xffb060, 5); } }
    // --- mend it by standing beside it while nothing hostile is near
    const near = pl.alive && Math.hypot(pl.x - cv.x, pl.z - cv.z) < CONVOY.mend.reach + (cv.radius || 2);
    this.mending = near && !foe && k < CONVOY.mend.cap;
    if (this.mending) { cv.hp = Math.min((cv.maxHp || cv.hp) * CONVOY.mend.cap, cv.hp + CONVOY.mend.rate * dt); if (Math.random() < dt * 5) fx.sparks(cv.x + rand(-1.5, 1.5), 1.4, cv.z + rand(-1.5, 1.5), 2, war ? 0x2ee6ff : 0xffd84a, 3); this.promptT -= dt; if (this.promptT <= 0) { this.promptT = 2.6; g.floatText(cv.x, 4.6, cv.z, war ? 'FIELD REPAIR' : 'Patching it up', war ? 'grim' : 'cozy'); } }
    // --- the seat on the rear guard
    const gv = this.cars.guard, inp = g.input || (g.app && g.app.input), dG = Math.hypot(pl.x - gv.x, pl.z - gv.z);
    this.recoil = Math.max(0, (this.recoil || 0) - dt * 3.0);
    if (!this.rider && pl.alive && dG < CONVOY.mount.reach + 1.2 && !pl.onTram && !pl.zip) {
      this.mT = (this.mT || 0) - dt; if (this.mT <= 0) { this.mT = 2.6; g.floatText(gv.x, 3.8, gv.z, war ? '[G] MAN THE TURRET' : '[G] Hop on the hatch', war ? 'grim' : 'cozy'); }
      if (inp && inp.hit && inp.hit('KeyG')) { this.rider = true; g.audio.play('chime', { pitch: 1.5 }); }
    } else if (this.rider) {
      if (!pl.alive || (inp && inp.hit && (inp.hit('KeyG') || inp.hit('Space')))) this.dismount();
      else {
        pl.x = gv.x; pl.z = gv.z; pl.vx = 0; if (pl.vz !== undefined) pl.vz = 0; pl.gyHold = (gv.y || 0) + CONVOY.mount.y;
        const ap = pl.aimPoint, T = CONVOY.turret;
        if (ap) {
          const ang = Math.atan2(ap.x - gv.x, ap.z - gv.z), loc = ang - gv.yaw;
          this.fireT -= dt;
          const trig = !!(inp && inp.mb && inp.mb[0]);
          let tgt = trig;
          if (!tgt) for (const e of g.enemies) if (e.alive && Math.hypot(e.x - gv.x, e.z - gv.z) < T.range) { tgt = true; break; }
          if (tgt && this.fireT <= 0 && g.proj && g.proj.spawn) {
            this.fireT = trig ? T.every * 0.62 : T.every;
            this.recoil = 0.2;
            const mx = gv.x + Math.sin(ang) * 1.2, my = (gv.y || 0) + 2.6, mz = gv.z + Math.cos(ang) * 1.2;
            g.proj.spawn({ team: 0, x: mx, y: my, z: mz, ang: ang + rand(-0.03, 0.03), speed: T.speed, dmg: T.dmg, color: war ? 0x2ee6ff : 0xffd84a });
            fx.sparks(mx, my, mz, 2, war ? 0x2ee6ff : 0xffd84a, 5);
            g.audio.play(war ? 'auto' : 'shot', { vol: 0.25, pitch: 1.3 });
          }
          const rc = this.recoil;
          this.turret.rotation.y = loc;
          this.turret.rotation.x = -rc * 0.2;
          this.turret.position.x = -Math.sin(loc) * rc;
          this.turret.position.z = -gv.built.dims.L * 0.12 - Math.cos(loc) * rc;
        }
      }
    } else if (this.recoil > 0) {
      const loc = this.turret.rotation.y, rc = this.recoil;
      this.turret.rotation.x = -rc * 0.2;
      this.turret.position.x = -Math.sin(loc) * rc;
      this.turret.position.z = -gv.built.dims.L * 0.12 - Math.cos(loc) * rc;
    }
  }
  dismount() { if (!this.rider) return; this.rider = false; const pl = this.g.player, gv = this.cars.guard; if (pl) { pl.x = gv.x + Math.cos(gv.yaw) * 2.6; pl.z = gv.z - Math.sin(gv.yaw) * 2.6; } }
  dispose() { this.dismount(); if (this.floatBody) this.floatBody.remove(); for (const k in this.cars) this.cars[k].dispose(); }
}
