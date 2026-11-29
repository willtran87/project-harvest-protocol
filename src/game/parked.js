// @ts-check
// Parked vehicles: vans, food trucks and carts left about the level, off the routes. They are cover with the full set of
// damage stages, their doors slide open when you come close, and the first knock sets off an alarm that wakes nearby posts.
import { buildVehicle, Vehicle, SPECS, VEH } from './vehkit.js';
import { rand } from '../core/util.js';

export const PARKED = { count: [2, 3], skip: ['giraffe', 'overmind'], kinds: ['van', 'foodTruck', 'cart', 'van'], hp: { van: 520, foodTruck: 600, cart: 260 }, doorReach: 5.5, minFromStart: 13 };

export class Parked {
  constructor(game) {
    this.g = game; this.list = [];
    const W = game.world, war = game.horror, P = W.pal, obj = game.mission && game.mission.obj, type = obj && obj.type;
    if (PARKED.skip.includes(type) || !W.randomSpot) return;
    const n = PARKED.count[0] + (Math.random() < 0.5 ? 1 : 0), pl = game.player, sx = pl ? pl.x : 0, sz = pl ? pl.z : 0;
    for (let i = 0, tries = 0; i < n && tries < 60; tries++) {
      const s = W.randomSpot({}); if (!s) break;
      const key = PARKED.kinds[(i + tries) % PARKED.kinds.length], spec = SPECS[key](war), yaw = Math.floor(rand(4)) * (Math.PI / 2) + rand(-0.12, 0.12), side = Math.abs(Math.sin(yaw)) > 0.7;
      const hx = (side ? spec.len : spec.wid) / 2, hz = (side ? spec.wid : spec.len) / 2;
      if (Math.hypot(s.x - sx, s.z - sz) < PARKED.minFromStart) continue;
      if (W.sdf && W.sdf(s.x, s.z) < Math.max(hx, hz) + 2.5) continue;                                   // well inside the level
      try { if (W.plan && W.plan.hit && W.plan.hit({ x: s.x, z: s.z, hx: hx + 0.6, hz: hz + 0.6 }, 1)) continue; } catch (e) { continue; } // off routes, the tram line, gates and goals
      let clash = false; for (const o of W.obstacles) if (o.alive && Math.abs(o.x - s.x) < o.hx + hx + 1.6 && Math.abs(o.z - s.z) < o.hz + hz + 1.6) { clash = true; break; } if (clash) continue;
      if (W.heightAt && Math.abs(W.heightAt(s.x, s.z) || 0) > 0.2) continue;                              // on the flat
      const cargo = key === 'cart' ? (war ? (i % 2 ? 'ammo' : 'barrels') : ['cake', 'crates', 'spice'][i % 3]) : null;
      const payoff = cargo || (key === 'foodTruck' ? 'catering' : war && i % 2 ? 'ammo' : 'parcels');
      const B = buildVehicle({ ...spec, cargo, driver: false, palette: war ? undefined : [[0xfff2d8, 0x9ad8ff, 0xffd0a8][i % 3], 0xfffbe8], accents: war ? undefined : [[0xd8442f, 0x3aa85a, 0xff8ab0][i % 3], 0xffd84a],
        dress: key === 'foodTruck' ? (b, S, w, d) => {
          const ac = war ? P.accent : [0xd8442f, 0x3aa85a, 0xff8ab0][i % 3], sx = d.W / 2, sz = -d.L * 0.12;
          b.box(war ? 0x16181c : 0x9ad8ff, 0.06, d.H * 0.36, d.L * 0.42, sx + 0.02, d.floor + d.H * 0.62, sz);
          b.cbox(war ? P.metal : 0xfffbe8, 0.34, 0.07, d.L * 0.46, sx + 0.16, d.floor + d.H * 0.42, sz, 0.02);
          for (let k = 0; k < 4; k++) b.box(k % 2 ? 0xfffbe8 : ac, 0.56, 0.06, (d.L * 0.48) / 4, sx + 0.26, d.floor + d.H * 0.86, sz - d.L * 0.18 + (k * d.L * 0.48) / 4, 0, 0, -0.32);
          if (!war) {
            b.cyl(0xd8442f, 0.05, 0.05, 0.16, 6, sx + 0.2, d.floor + d.H * 0.52, sz - 0.32);
            b.cyl(0xffd84a, 0.05, 0.05, 0.16, 6, sx + 0.2, d.floor + d.H * 0.52, sz - 0.18);
            b.cbox(0x3a2a22, 0.1, 0.46, 0.9, 0, d.floor + d.H + 0.26, sz, 0.02);
            b.gbox(0xffe9a8, 1.5, 0.12, 0.28, 0.72, 0, d.floor + d.H + 0.26, sz);
          } else {
            b.cyl(P.metalD, 0.14, 0.16, 0.55, 8, -sx * 0.5, d.floor + d.H + 0.28, sz - 0.4);
          }
        } : undefined }, P, war);
      const v = new Vehicle(game, B, { x: s.x, z: s.z, yaw, hp: PARKED.hp[key] || 400, team: -1, crush: false, cost: 0.25, kind: 'parked-' + key, payoff, noTracks: true, onStage: (st, vv) => { if (st === 1) this._alarm(vv); } });
      v.door = 0; v.alarmT = 0; v.blink = 0; this.list.push(v); i++;
    }
  }
  _alarm(v) {
    const g = this.g, D = g.director; v.alarmT = VEH.alarm.t;
    g.floatText(v.x, 3.4, v.z, g.horror ? 'ALARM TRIPPED' : 'Beep! Beep! Beep!', g.horror ? 'grim' : 'cozy');
    if (D && D.squads && D.alert) for (const S of D.squads) if (!S.cleared && S.asleep && S.home && Math.hypot(S.home.x - v.x, S.home.z - v.z) < VEH.alarm.reach) D.alert(S, false); // it carries: nearby posts come to look
  }
  update(dt) {
    const g = this.g, pl = g.player;
    for (const v of this.list) {
      if (!v.alive) continue;
      v.update(dt);
      const near = pl && pl.alive && Math.hypot(pl.x - v.x, pl.z - v.z) < PARKED.doorReach, want = near && v.stage < 3 ? 1 : 0;
      if (v.door !== want) { v.door += Math.sign(want - v.door) * Math.min(Math.abs(want - v.door), dt * 3); v.doors(v.door); }
      if (v.alarmT > 0) { v.alarmT -= dt; v.blink -= dt; const on = Math.sin(v.alarmT * 14) > 0; for (const t of v.built.lights.tail) t.visible = on;
        if (v.blink <= 0) { v.blink = 0.7; g.fx.ring(v.x, v.z, 0.5, 5, 0.5, g.horror ? 0xff4030 : 0xffb04a, 1.4, 0.2); const d = pl ? Math.hypot(pl.x - v.x, pl.z - v.z) : 99; if (d < 40) g.audio.play('alarm', { vol: 0.35 * (1 - d / 40), pitch: 1.3 }); }
        if (v.alarmT <= 0) for (const t of v.built.lights.tail) t.visible = false; }
    }
  }
  dispose() { for (const v of this.list) v.dispose(); this.list.length = 0; }
}
