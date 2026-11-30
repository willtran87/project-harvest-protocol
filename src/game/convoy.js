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
    // Lead car: angled V-plough, hydraulic rams, lightbar & exhausts (war) or brass bandstand prow, bell arch & bunting (market)
    mk('lead', { ...SPECS.lead(war), dress: (b, S, w, d) => {
      const dark = war ? 0x16181c : 0x2c2623, chr = war ? 0x7a828e : 0xdadce2, top = d.floor + d.H, fz = d.L / 2;
      if (war) {
        for (const s of [-1, 1]) {
          b.cbox(0xe9b22a, d.W * 0.62, 0.56, 0.16, s * d.W * 0.27, d.floor + 0.24, fz + 0.28, 0.03, 0.28, s * -0.34, 0);
          b.box(dark, d.W * 0.58, 0.1, 0.19, s * d.W * 0.27, d.floor + 0.24, fz + 0.29, 0.28, s * -0.34, 0);
          b.cyl(chr, 0.055, 0.065, 0.42, 6, s * d.W * 0.3, d.floor + 0.18, fz + 0.08, Math.PI / 2);
          b.cyl(P.metalD, 0.08, 0.1, 1.15, 7, s * (d.W * 0.5 + 0.04), top - 0.12, d.L * 0.08);
          b.gcyl(0xff6a20, 1.8, 0.065, 0.065, 0.07, 6, s * (d.W * 0.5 + 0.04), top + 0.48, d.L * 0.08);
        }
        b.cbox(P.metalD, 0.22, 0.58, 0.22, 0, d.floor + 0.25, fz + 0.4, 0.03, 0.22);
        b.cbox(P.metal, d.W * 0.68, 0.14, 0.24, 0, top + 0.14, d.L * 0.22, 0.03);
        for (const s of [-1, 1]) b.gbox(s < 0 ? 0xff4a3a : 0x2ee6ff, 2.2, d.W * 0.22, 0.1, 0.2, s * d.W * 0.18, top + 0.15, d.L * 0.22);
        b.cyl(P.metal, 0.035, 0.05, 1.35, 5, d.W * 0.36, top + 0.68, -d.L * 0.28);
        b.gball(P.glow, 2.2, 0.09, 0, d.W * 0.36, top + 1.38, -d.L * 0.28);
        b.cyl(dark, 0.34, 0.34, 0.2, 10, 0, d.floor + d.H * 0.52, -fz - 0.14, Math.PI / 2);
        b.cyl(P.metal, 0.18, 0.18, 0.23, 8, 0, d.floor + d.H * 0.52, -fz - 0.14, Math.PI / 2);
      } else {
        b.cbox(0xffd84a, d.W * 0.96, 0.18, 0.18, 0, d.floor + 0.16, fz + 0.14, 0.04);
        for (const s of [-1, 1]) {
          b.cyl(0xffd84a, 0.04, 0.04, 0.52, 6, s * d.W * 0.28, top + 0.3, d.L * 0.18);
          b.cone(0xffd84a, 0.2, 0.46, 8, s * d.W * 0.34, top + 0.24, d.L * 0.3, -Math.PI / 2 + 0.18, s * 0.2, 0);
        }
        b.box(0xffd84a, d.W * 0.66, 0.07, 0.08, 0, top + 0.56, d.L * 0.18);
        b.cyl(0xffd84a, 0.16, 0.24, 0.26, 10, 0, top + 0.38, d.L * 0.18);
        b.gball(0xffe9a0, 2.0, 0.08, 0, 0, top + 0.24, d.L * 0.18);
        for (let i = 0; i < 6; i++) b.cone([P.cloth1, P.cloth3, 0xffd84a][i % 3], 0.13, 0.28, 4, -d.W * 0.42 + i * d.W * 0.168, d.floor + d.H * 0.9, fz - d.L * 0.28, Math.PI);
      }
    } });
    // Cargo wagon: arched canopy ribs / conduit hoops, side toolboxes, and wheel chock racks
    mk('wagon', { ...SPECS.wagon(war), dress: (b, S, w, d) => {
      const dark = war ? 0x16181c : 0x6a4a2e, ribC = war ? P.metal : 0xc89a62, bedY = d.floor + d.H * 0.3;
      for (const z of [-d.L * 0.34, 0, d.L * 0.34]) {
        for (const s of [-1, 1]) b.cyl(ribC, 0.038, 0.042, 0.92, 5, s * d.W * 0.46, bedY + 0.46, z);
        b.torus(ribC, d.W * 0.46, 0.035, 0, bedY + 0.9, z, 0, 0, 0, 12);
      }
      for (const s of [-1, 1]) {
        b.box(dark, 0.05, 0.06, d.L * 0.72, s * d.W * 0.46, bedY + 0.88, 0);
        b.cbox(war ? P.metalD : 0x8a5a32, 0.24, 0.24, 0.72, s * d.W * 0.38, d.floor - 0.04, 0, 0.03);
      }
    } });
    // Rear guard: raised turret ring, armoured parapet / serving counter, and rear boarding rungs
    mk('guard', { ...SPECS.guard(war), dress: (b, S, w, d) => {
      const top = d.floor + d.H, dark = war ? 0x16181c : 0x6a4a2e, chr = war ? 0x7a828e : 0xdadce2;
      b.cyl(war ? P.metalD : 0xfff2d8, 0.58, 0.66, 0.22, 12, 0, top + 0.11, -d.L * 0.12);
      b.torus(war ? P.accent : 0xffd84a, 0.56, 0.04, 0, top + 0.22, -d.L * 0.12, Math.PI / 2, 0, 0, 12);
      for (const s of [-1, 1]) {
        b.cbox(war ? P.metal : P.cloth2, 0.1, 0.42, d.L * 0.54, s * d.W * 0.44, top + 0.21, -d.L * 0.12, 0.02);
        b.cbox(war ? 0x5a6a3a : 0xc8824a, 0.28, 0.24, 0.44, s * d.W * 0.3, top + 0.12, -d.L * 0.34, 0.03);
        b.cyl(chr, 0.025, 0.025, d.H * 0.78, 5, s * 0.24, d.floor + d.H * 0.5, -d.L / 2 - 0.06);
      }
      for (let k = 0; k < 4; k++) b.box(dark, 0.48, 0.035, 0.04, 0, d.floor + d.H * (0.2 + k * 0.2), -d.L / 2 - 0.06);
    } });
    // Rear guard pintle turret: twin autocannon with gun shield, ammo drum & sight (war) or twin brass confection launcher (market)
    {
      const tb = new Builder(P), g = this.cars.guard.built, H2 = Math.PI / 2;
      if (war) {
        tb.cyl(P.metalD, 0.34, 0.4, 0.16, 10, 0, 0.08, 0);
        tb.cbox(P.metal, 0.56, 0.32, 0.68, 0, 0.28, -0.04, 0.05);
        tb.tbox(P.accent, 0.92, 0.56, 0.09, 0.82, 1.0, 0, 0.36, 0.32, -0.22);
        for (const s of [-0.14, 0.14]) {
          tb.cyl(0x16181c, 0.065, 0.075, 1.18, 7, s, 0.3, 0.64, H2);
          tb.cyl(P.metalD, 0.095, 0.095, 0.42, 7, s, 0.3, 0.44, H2);
          tb.cyl(P.accent, 0.085, 0.085, 0.16, 7, s, 0.3, 1.22, H2);
          tb.cyl(P.metal, 0.03, 0.03, 0.26, 5, s * 1.4, 0.36, -0.44, 0.3);
        }
        tb.cyl(0x4a5638, 0.18, 0.18, 0.28, 8, 0.38, 0.28, -0.06, 0, 0, H2);
        tb.cbox(0x16181c, 0.24, 0.14, 0.22, 0, 0.52, 0.06, 0.02);
        tb.gbox(0x2ee6ff, 2.2, 0.18, 0.08, 0.05, 0, 0.52, 0.18);
        tb.gbox(P.glow, 1.8, 0.34, 0.06, 0.06, 0, 0.38, -0.38);
      } else {
        tb.cyl(0xd8c8a8, 0.36, 0.42, 0.16, 10, 0, 0.08, 0);
        tb.cbox(0xfff2d8, 0.64, 0.34, 0.58, 0, 0.28, -0.04, 0.08);
        tb.tbox(P.cloth1 ?? 0xff8ab0, 0.88, 0.5, 0.08, 0.84, 1.0, 0, 0.34, 0.28, -0.18);
        for (const s of [-0.14, 0.14]) {
          tb.cyl(0xffd84a, 0.075, 0.095, 0.92, 8, s, 0.3, 0.52, H2);
          tb.torus(0xd8442f, 0.095, 0.025, s, 0.3, 0.96, 0, 0, 0, 8);
          tb.cyl(0x8a5a32, 0.03, 0.03, 0.24, 5, s * 1.4, 0.34, -0.38, 0.3);
        }
        tb.cyl(0x9ad8ff, 0.22, 0.2, 0.24, 10, 0, 0.54, -0.06);
        tb.ball(P.food1 ?? 0xd8442f, 0.16, 1, 0, 0.7, -0.06);
        tb.gball(0xffe9a0, 2.0, 0.08, 0, 0, 0.54, 0.28);
      }
      this.turret = tb.build(); this.turret.position.set(0, g.dims.floor + g.dims.H + 0.22, -g.dims.L * 0.12); g.body.add(this.turret);
    }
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
