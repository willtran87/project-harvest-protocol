// @ts-check
// Entrances by vehicle (ent-ways, group C). A group rides in aboard something and gets out where it stops: the troop
// carrier (ramp), a van that backs up and opens (market: delivery van), a boat that runs its bow up the shore, a parade
// float (war: column car), a gondola lowered on its cable, serving trolleys, scooters that skid in and dismount, one of
// a passing convoy peeling off, the tram's passengers and roof riders, and the crawler's side bays.
//
// The transports are hvehicles.js vehicles (so they have hull, a pip bar, a solid body and the usual counterplay: stop
// one before it opens and its passengers never arrive; open it badly damaged and they come out shaken). This file gives
// them their looks (buildLook), drives them for a run (wayDrive, riderTick: called from HVeh), and registers the methods.
import { report } from '../core/report.js';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { tele } from './telegraph.js';
import { mvKit as K } from './moves.js';
import { WAYS, WAY_DENY } from '../data/entryways.js';
import { ease } from './entries-kit.js';
import { snd, openPoints } from './entries-level.js';

const H = Math.PI / 2, hyp = Math.hypot, O = { x: 0, z: 0 };
const V = WAYS.veh;

// what a look changes on the vehicle's row (HVEH_DEFS.v_carrier / v_bike is the base)
export const LOOK_DEF = {
  van: { name: ['Delivery Van', 'Transport'], hp: V.truck.hp, speed: V.truck.speed },
  boat: { name: ['Picnic Boat', 'Landing Craft'], hp: V.boat.hp, speed: V.boat.speed, fly: true, turn: 1.4, radius: 2.1 },
  float: { name: ['Parade Float', 'Column Car'], hp: V.float.hp, speed: V.float.speed, turn: 1.1, radius: 2.4 },
  gondola: { name: ['Gondola', 'Cable Car'], hp: V.gondola.hp, speed: V.gondola.speed, fly: true, turn: 1.6, radius: 1.7 },
  trolley: { name: ['Serving Trolley', 'Munitions Cart'], hp: V.trolley.hp, speed: V.trolley.speed, turn: 2.6, radius: 1.0, weight: 0.5, small: true },
};

// ---- models: forward is +z; one body, and `ramp` the part that opens. Same shape of result as the kit's (hvehicles.js buildHostile).
export function buildLook(look, pal, P, war, mat) {
  if (!LOOK_DEF[look] || look === 'van') return null;
  const A = pal.A, B = pal.B, M = pal.M, D = war ? 0x3a3e46 : 0x6a5a55, G = war ? 0xff78dc : 0xffe9a0;
  const part = (fn, x = 0, y = 0, z = 0) => { const b = new Builder(P); fn(b); const m = b.build(mat); m.position.set(x, y, z); return m; };
  const group = part(() => {}); group.rotation.order = 'YXZ'; const body = part((b) => {
    if (look === 'boat') {
      b.cbox(war ? D : 0xfff2d8, 2.94, 0.9, 5.2, 0, 0.35, -0.35, 0.08);
      b.cbox(war ? A : B, 3.14, 0.24, 5.4, 0, 0.86, -0.35, 0.04);
      for (const s of [-1, 1]) {
        b.cbox(war ? A : 0xfff2d8, 0.22, 0.82, 5.2, s * 1.45, 1.3, -0.35, 0.04);
        b.tbox(war ? M : B, 0.52, 0.52, 1.24, 0.6, 0.8, s * 1.02, 0.22, 2.85, 0, s * 0.48, 0);
        for (const z of [-1.8, 0.4]) b.torus(war ? 0x1a1c22 : 0xd8442f, 0.24, 0.06, s * 1.6, 0.96, z, 0, H, 0, 10);
      }
      b.tbox(war ? M : 0x9ad8ff, 2.24, 1.32, 1.36, 0.88, 0.85, 0, 1.6, -2.48);
      b.cbox(war ? D : B, 2.54, 0.16, 1.64, 0, 2.32, -2.48, 0.04);
      b.cyl(D, 0.04, 0.05, 0.95, 5, 0, 2.84, -2.6);
      if (war) { b.gbox(G, 1.9, 1.64, 0.15, 0.1, 0, 1.72, -1.8); b.gball(G, 2.4, 0.1, 0, 0, 3.34, -2.6); }
      else for (let i = 0; i < 5; i++) b.cone([0xff8ab0, 0xffd84a, 0x9ad8ff][i % 3], 0.18, 0.36, 3, -1.2 + i * 0.6, 2.2, -1.72, Math.PI);
    } else if (look === 'float') {
      b.cbox(war ? D : 0xfff2d8, 3.32, 0.9, 6.8, 0, 0.55, 0, 0.08);
      b.cbox(war ? 0x16171a : B, 3.44, 0.48, 6.92, 0, 0.25, 0, 0.05);
      for (const s of [-1, 1]) for (const z of [-2.2, 0, 2.2]) b.axle(0x1a1c22, 0.44, 0.28, 10, s * 1.62, 0.44, z);
      b.cbox(war ? A : 0xff8ab0, 3.04, 1.5, 4.6, 0, 1.75, 0.6, 0.08);
      if (war) {
        b.cbox(M, 3.24, 0.22, 5.0, 0, 2.6, 0.6, 0.04);
        for (const s of [-1, 1]) b.gbox(G, 1.6, 0.1, 0.3, 3.6, s * 1.54, 1.8, 0.6);
        b.cyl(D, 0.1, 0.1, 2.6, 6, 0, 3.9, 2.4); b.box(0xd8a020, 0.06, 0.9, 1.3, 0, 4.6, 1.7);
      } else {
        b.cyl(0xfff2d8, 1.32, 1.52, 0.8, 14, 0, 2.9, 0.8); b.torus(0xff8ab0, 1.32, 0.06, 0, 3.3, 0.8, H, 0, 0, 14);
        b.cyl(0xff8ab0, 0.92, 1.02, 0.6, 12, 0, 3.6, 0.8); b.ball(0xd8442f, 0.3, 1, 0, 4.12, 0.8);
        for (let i = 0; i < 4; i++) { const a = i * H + 0.7; b.cyl(0x8a5a36, 0.03, 0.03, 1.6, 4, Math.cos(a) * 1.3, 3.3, 0.8 + Math.sin(a) * 2.0); b.ball([0xff8ab0, 0xffd84a, 0x9ad8ff, 0x8fc9a8][i], 0.36, 1, Math.cos(a) * 1.3, 4.3, 0.8 + Math.sin(a) * 2.0); }
      }
    } else if (look === 'gondola') {
      b.cbox(war ? D : 0xfff2d8, 2.34, 0.22, 3.04, 0, 0.1, 0, 0.04);
      b.cbox(war ? A : B, 2.32, 0.9, 3.02, 0, 0.65, 0, 0.06);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(war ? M : 0xfff2d8, 0.14, 1.12, 0.14, sx * 1.08, 1.6, sz * 1.42);
      for (const s of [-1, 1]) b.box(war ? 0x16181c : 0x9ad8ff, 0.04, 0.56, 2.5, s * 1.14, 1.56, 0);
      b.tbox(war ? M : 0xd8442f, 2.54, 0.26, 3.24, 0.86, 0.86, 0, 2.26, 0);
      b.box(D, 0.16, 2.2, 0.16, 0, 3.4, 0); b.cyl(D, 0.36, 0.36, 0.22, 10, 0, 4.5, 0, 0, 0, H); b.box(0x1a1c22, 0.08, 0.08, 46, 0, 4.86, 0);
      if (war) b.gbox(G, 2, 2.36, 0.12, 0.1, 0, 1.4, 1.52);
    } else { // trolley
      b.cbox(war ? D : 0xfff2d8, 1.34, 0.14, 2.04, 0, 0.66, 0, 0.03);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.cyl(war ? M : 0xb06a2a, 0.045, 0.045, 0.62, 5, sx * 0.58, 0.36, sz * 0.9); b.cyl(0x1a1c22, 0.17, 0.17, 0.11, 10, sx * 0.6, 0.17, sz * 0.9, 0, 0, H); }
      b.cbox(war ? A : B, 1.36, 0.18, 2.06, 0, 0.3, 0, 0.03);
      b.cyl(war ? M : 0xb06a2a, 0.04, 0.04, 1.2, 6, 0, 1.25, -1.05, 0, 0, H);
      for (const s of [-1, 1]) b.cyl(war ? M : 0xb06a2a, 0.038, 0.038, 0.62, 5, s * 0.56, 0.98, -1.05);
    }
  });
  group.add(body);
  const parts = {};
  if (look === 'boat') parts.ramp = part((b) => { b.cbox(war ? D : B, 2.5, 1.5, 0.16, 0, 0.75, 0, 0.03); for (let k = 0; k < 4; k++) b.box(war ? 0xffd020 : 0xfff2d8, 2.2, 0.07, 0.19, 0, 0.3 + k * 0.34, 0); }, 0, 0.82, 2.45);
  else if (look === 'float') parts.ramp = part((b) => { b.cbox(war ? D : 0xff8ab0, 2.9, 1.5, 0.14, 0, 0.75, 0, 0.03); for (let k = 0; k < 3; k++) b.box(war ? M : 0xfff2d8, 2.5, 0.06, 0.16, 0, 0.35 + k * 0.42, 0); }, 0, 1.0, -1.75);
  else if (look === 'gondola') parts.ramp = part((b) => { b.cbox(war ? D : 0xd8442f, 2.1, 1.3, 0.1, 0, 0.65, 0, 0.02); b.box(war ? 0x2ee6ff : 0x9ad8ff, 1.5, 0.5, 0.12, 0, 0.9, 0); }, 0, 1.1, -1.5);
  else parts.ramp = part((b) => { b.ball(war ? M : 0xd0d4dc, 0.92, 1, 0, 0, 0, 0.7, 0.75, 1.0); b.torus(war ? D : 0xb8bcc6, 0.64, 0.03, 0, -0.02, 0, H, 0, 0, 12); b.ball(war ? 0xffd020 : 0xffd84a, 0.12, 1, 0, 0.72, 0); }, 0, 0.75, 0.1);
  body.add(parts.ramp);
  group.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = look !== 'gondola'; });
  const fp = { boat: { hx: 1.5, hz: 3.0, h: 1.8 }, float: { hx: 1.7, hz: 3.45, h: 2.7 }, gondola: { hx: 1.2, hz: 1.6, h: 2.3 }, trolley: { hx: 0.7, hz: 1.05, h: 1.5 } }[look];
  return { group, body, wheels: [], lights: [], driver: null, cargo: null, parts, footprint: fp, dims: { L: fp.hz * 2, W: fp.hx * 2, H: fp.h, floor: 0.3 } };
}
// how each look's opening part moves (radians at fully open), and which end the passengers leave by (+1: over the bow)
const OPEN = { boat: { a: 1.5, end: 1, axis: 'x' }, float: { a: -1.75, end: -1, axis: 'x' }, gondola: { a: -1.7, end: -1, axis: 'x' }, trolley: { a: -1.9, end: -1, axis: 'x' }, van: { a: 1.3, end: -1, axis: 'x' }, carrier: { a: -1.75, end: -1, axis: 'x' } };

// ---- a transport on a run: v.way = { id, dest: { x, z }, mode, open, done, exit: { x, z, nx, nz } } --------------------------
// (HVeh._carrier calls this instead of its own approach when the vehicle belongs to a run.)
export function wayDrive(v, dt) {
  const g = v.game, R = v.way, fly = !!v.def.fly, look = v.look || 'carrier', Op = OPEN[look] || OPEN.carrier, part = v.P.ramp || v.P.hatch;
  v.life += dt;
  const go = (t, k = 1) => { const d = v._to(t.x, t.z, O, fly ? null : v._dest(t.x, t.z)); v._drive(dt, O.x, O.z, k); return d; };
  const exitAt = () => { const sx = Math.sin(v.heading) * Op.end, sz = Math.cos(v.heading) * Op.end, r = (v.solid ? v._nose() : v.built.footprint.hz) + 1.5; R.exit = { x: v.x + sx * r, z: v.z + sz * r, nx: sx, nz: sz }; if (look === 'boat' && R.land) { R.exit.x = R.land.x; R.exit.z = R.land.z; } return R.exit; };
  const ramp = () => { v.st = 'ramp'; const E = exitAt(), M = v._begin('ramp', { x: E.x, z: E.z }); M.h = tele(g).circle(E.x, E.z, look === 'trolley' ? 1.8 : 3.2, 1.0, 'blast', v); v.mv = null; v.bigMove = false; g.audio.play('charge', { dur: 1, vol: 0.3 }); snd(g, 'vehBrake', v.x, v.z, { vol: 0.8 }); snd(g, 'vehDoor', v.x, v.z, { vol: 0.8 }); for (let i = 0; i < 3; i++) g.fx.skid(v.x - Math.sin(v.heading) * (1 + i), v.z - Math.cos(v.heading) * (1 + i), v.heading, 0.3, 1.2); K.say(g, v, 'All out!', 'UNLOADING'); };
  if (fly && look === 'gondola') v.y = v.st === 'go' ? V.gondola.y : v.y;
  if (look === 'boat') v.y = (g.world.waterY ?? 0) + 0.1;
  if (v.st === 'go') {
    if (R.hold > 0) { R.hold -= dt; v._hold(dt); return; }
    const t = R.via && !R.viaDone ? R.via : R.mode === 'backup' ? R.short : R.dest, d = go(t, R.pass ? 1.1 : 1);
    if (R.via && !R.viaDone) { if (d < 4 || v.life > 6) R.viaDone = true; return; }
    if (R.pass) { if (d < 5 || v.life > 15) { v.st = 'done'; v.leave(); } return; }
    if (d < (R.stopR || 3) || v.life > (R.giveUp || V.giveUp)) { if (R.mode === 'backup') { v.st = 'turn'; R.bt = 0; } else if (look === 'gondola') { v.st = 'lower'; R.lt = 0; snd(g, 'vent', v.x, v.z, { vol: 0.6, pitch: 0.8 }); } else ramp(); }
  } else if (v.st === 'turn') { // a van: it swings its tail to the place, then backs up to it
    v._hold(dt); R.bt += dt; const want = Math.atan2(v.x - R.dest.x, v.z - R.dest.z), dA = angDiff(v.heading, want); v.heading += clamp(dA, -2.2 * dt, 2.2 * dt);
    if (Math.abs(dA) < 0.12 || R.bt > 2.2) { v.st = 'back'; R.bt = 0; R.beep = 0; }
  } else if (v.st === 'back') {
    R.bt += dt; const sp = 2.6 * dt; v.x -= Math.sin(v.heading) * sp; v.z -= Math.cos(v.heading) * sp; g.world.collide(v); v.spd = -2.6; v.vx = v.vz = 0;
    if ((R.beep -= dt) <= 0) { R.beep = 0.45; snd(g, 'beep', v.x, v.z, { vol: 0.6, pitch: 0.8 }); }
    const r = v._nose() + 1.2, rx = v.x - Math.sin(v.heading) * r, rz = v.z - Math.cos(v.heading) * r;
    if (hyp(rx - R.dest.x, rz - R.dest.z) < 1.3 || R.bt > V.backup / 2.6 + 0.6 || (v.solid && v.solid.blocked)) { v.spd = 0; ramp(); }
  } else if (v.st === 'lower') {
    v._hold(dt); R.lt += dt; const k = Math.min(1, R.lt / V.gondola.lower); v.y = V.gondola.y * (1 - ease(k)) + 0.25; if (k >= 1) { g.fx.dust(v.x, v.z, 5, 0.5, 2); ramp(); }
  } else if (v.st === 'ramp') {
    v._hold(dt); const M = v.M; if (!M) { v.st = 'open'; R.open = true; return; }
    if (part) part.rotation[Op.axis] = Math.min(1, M.t / 1.0) * Op.a;
    if (M.t >= 1.0) { K.land(g, { shape: 'c', x: M.x, z: M.z, r: look === 'trolley' ? 1.8 : 3.2, dmg: look === 'trolley' ? 8 : 16, push: 7, src: v, shake: 0.2, sound: 'land' }); v._end(); v.st = 'open'; R.open = true; R.ot = 0; }
  } else if (v.st === 'open') {
    v._hold(dt); R.ot = (R.ot || 0) + dt; if (R.done || R.ot > 16) { v.st = 'away'; v.life = 0; }
  } else { // away: back the way it came, then gone
    if (part) part.rotation[Op.axis] *= 1 - Math.min(1, dt * 3);
    if (look === 'gondola') v.y = Math.min(V.gondola.y + 4, v.y + dt * 3.2);
    if (v.life > 0.8) { const h = v.home || { x: v.x - Math.sin(v.heading) * 60, z: v.z - Math.cos(v.heading) * 60 }, d = go(h, 1.15); if (d < 5 || v.life > 14) { v.st = 'done'; v.leave(); } } else v._hold(dt);
  }
}
// a scooter with a passenger: in fast, a skid, and the passenger is off; then it rides on as an outrider or leaves
export function riderTick(v, dt) {
  const g = v.game, R = v.way; if (!R) return false;
  v.life = (v.life || 0) + dt;
  if (R.done) { if (R.stay) { v.way = null; return false; } const h = v.home, d = v._to(h.x, h.z, O, v._dest(h.x, h.z)); v._drive(dt, O.x, O.z); if (d < 5 || (R.at = (R.at || 0) + dt) > 12) { v.st = 'done'; v.leave(); } return true; }
  if (R.open) { v._hold(dt); return true; }
  if (R.skid === undefined) {
    const d = v._to(R.dest.x, R.dest.z, O, v._dest(R.dest.x, R.dest.z)); v._drive(dt, O.x, O.z); if (v.spd > 6 && Math.random() < dt * 8) g.fx.dust(v.x, v.z, 1, 0.3, 0.5);
    if (d < 3.2 || v.life > 11) { R.skid = 0; R.dir = Math.random() < 0.5 ? 1 : -1; snd(g, 'vehBrake', v.x, v.z, { vol: 0.9, pitch: 1.3 }); }
    return true;
  }
  R.skid += dt; const k = Math.min(1, R.skid / V.rider.skid); v.heading += R.dir * (1 - k) * 7 * dt; v.x += Math.sin(v.heading - R.dir * 1.2) * (1 - k) * 7 * dt; v.z += Math.cos(v.heading - R.dir * 1.2) * (1 - k) * 7 * dt; g.world.collide(v); v.spd *= 0.9; v.lean = R.dir * (1 - k) * 0.12;
  g.fx.skid(v.x, v.z, v.heading, 0.22, 0.9); if (Math.random() < dt * 20) g.fx.dust(v.x, v.z, 1, 0.3, 0.6);
  if (k >= 1) { R.open = true; R.exit = { x: v.x, z: v.z, nx: Math.cos(v.heading) * R.dir, nz: -Math.sin(v.heading) * R.dir }; }
  return true;
}
// the crawler lets a few out of its side bays as it advances (HVeh._crawler calls this every frame)
export function crawlerBay(v, dt) {
  const g = v.game, B = V.bays; if (!g.entries || !g.ways || !g.ways.methods.has('crawler') || g.state !== 'play') return;
  if (v.bayT === undefined) v.bayT = B.first;
  if ((v.bayT -= dt) > 0) return; v.bayT = 2;
  if (v.M || v.trackT > 0 || v.stunT > 0 || v.bayRun) return;
  let out = 0; for (const e of g.enemies) if (e.alive && e.bay === v) out++;
  if (out >= B.cap || (g.director && g.director.room() < 2.5) || hyp(v.x - g.player.x, v.z - g.player.z) > 40) return;
  const pt = bayPoint(v); if (!pt) return;
  try { g.entries.launch(B.group, { entry: 'crawler', site: { x: pt.mx, z: pt.mz, pt, near: true }, near: { x: pt.mx, z: pt.mz, radius: 0 }, soft: true, lead: B.tell + 0.4, on: (e) => { e.bay = v; } }); v.bayT = B.every; } catch (e) { report('ways:bays', e); }
}
function bayPoint(v) {
  const g = v.game, pl = g.player, rx = Math.cos(v.heading), rz = -Math.sin(v.heading), side = (pl.x - v.x) * rx + (pl.z - v.z) * rz >= 0 ? 1 : -1, hx = (v.solid ? v.solid.hx : 2.2) + 0.3;
  const pt = { x: v.x + rx * side * hx, z: v.z + rz * side * hx, nx: rx * side, nz: rz * side, v, side }; pt.mx = pt.x + pt.nx * 2.6; pt.mz = pt.z + pt.nz * 2.6;
  return g.world.inside(pt.mx, pt.mz) ? pt : null;
}

// ---------------------------------------------------------------------------------------------------------------
export function registerVeh(W) {
  const g = W.g, w = g.world, war = W.war, L = WAYS;
  const toward = (q, pl) => { const d = hyp(pl.x - q.x, pl.z - q.z) || 1; q.nx = (pl.x - q.x) / d; q.nz = (pl.z - q.z) / d; return q; };
  const ways = () => { let n = 0; for (const v of (g.hveh && g.hveh.list) || []) if (v.alive && v.way && !v.way.pass) n++; return n; };
  const tier = () => g.tier >= V.minTier;
  // a way in to the level for something on wheels: the nearest gateway / edge point within a drive of `far` metres of the place
  const startFor = (p, far, near = 16) => { let best = null, bd = 1e9; for (const E of (g.director && g.director.entries) || []) { if (E.kind !== 'tunnel') continue; const d = hyp(E.x - p.x, E.z - p.z); if (d < near || d > far || d > bd) continue; if (w.reachable && !w.reachable(E.x, E.z, p.x, p.z)) continue; bd = d; best = E; } return best; };
  const spawn = (type, at, R, opts = {}) => { const v = g.hveh.make(type, at.x, at.z, { ...opts, way: R, cargo: [], home: { x: at.x, z: at.z } }); if (v && g.entries) g.entries.stamp(v, R.id); return v; };
  // out of the open end, clear of the hull, fanned toward wherever there is room
  const outOf = (run, v, R, i) => { const E = R.exit || { x: v.x, z: v.z, nx: -Math.sin(v.heading), nz: -Math.cos(v.heading) }; let s = W.spot(E, i, 1.2); for (let q = 0; q < 6 && v._inHull && v._inHull(s.x, s.z, 0.6); q++) s = w.freePoint(E.x + E.nx * 2, E.z + E.nz * 2, 0.6, 3 + q * 0.5); const weak = v.alive && v.hp < v.maxHp * V.weak; if (weak && !run.said) { run.said = 1; g.floatText(E.x, 4, E.z, WAY_DENY.weak[Theme.idx], 'good'); } return { sx: E.x - E.nx * 1.6, sz: E.z - E.nz * 1.6, sy: run.m.outY || 0, x: s.x, z: s.z, T: 0.5, pose: 'duck', push: 3, stun: weak ? L.deny.stun : 0, arc: run.m.outY ? 0.5 : 0 }; };
  // one method per transport: where it can unload, what brings it, how far it may have to drive
  const transport = (id, o) => W.add({ id, layer: 'both', weight: o.weight || 1.2, max: o.max || 6, maxR: o.maxR || 1.6, vehicle: true, outY: o.outY || 0, T: { tell: 1.2, open: 0.15, close: 0.3, gap: V.file }, markR: 3, deny: 'lose', denyWhy: 'quiet', // (the vehicle says so itself as it goes: hvehicles.js die)
    setup() { if (!g.hveh) throw new Error('no vehicles'); if (o.need && !o.need()) throw new Error('no place for it'); if (g.hveh.prebuild) g.hveh.prebuild(o.type || 'v_carrier', o.look || null, o.shells || 2); }, // (its hulls made now: building one when it is called for costs 5-7 ms)
    fit(P, group) { if (!tier() || group.n - group.roles.swarm < (o.min || V.min)) return 0; return (P.indoor || P.under ? 0 : 0.6 + 0.4 * P.open) * V.chance * 2; },
    points(Wy, pl, group) {
      if (!tier() || ways() >= 2 || (g.hveh.list || []).some((v) => v.alive && v.way && v.way.id === id) || (g.director && g.director.room() < (o.room || 1))) return [];
      return o.points(pl, group);
    },
    begin(run) { const pt = run.pt; run.R = { id, dest: { x: pt.x, z: pt.z }, mode: o.mode, short: pt.short, land: pt.land, stopR: o.stopR, giveUp: o.giveUp || V.giveUp, open: false, done: false }; run.v = null; },
    tell(run) { if (run.started) return; run.started = true; const pt = run.pt, R = run.R; try { run.v = spawn(o.type || 'v_carrier', pt.start, R, o.look ? { look: o.look } : {}); if (o.begin) o.begin(run, R); } catch (e) { report('ways:veh:' + id, e); } if (!run.v) { run.gone = true; return; } snd(g, 'vehHorn', pt.start.x, pt.start.z, { vol: 0.8 }); if (g.pings) g.pings.push({ x: pt.start.x, z: pt.start.z, t: 0, T: 5, big: false }); },
    waitFor(run) { return !run.v || !run.v.alive || run.R.open; },
    broken(run) { return run.gone || (run.started && (!run.v || !run.v.alive)); },   // (the vehicle is made on the tell's first frame, not in plan(): the chooser's share of a frame stays small) stopped before everyone was out: whoever is still aboard never arrives
    place(run, i) { return outOf(run, run.v, run.R, i); },
    close(run) { if (run.R) run.R.done = true; },
    end(run) { if (run.R) run.R.done = true; },
  });
  const ground = (far) => (pl) => { const out = /** @type {any[]} */ ([]); for (const p0 of openPoints(W, pl, 7)) { const p = /** @type {any} */ (p0); const E = startFor(p, far); if (!E) continue; p.start = E; p.eta = hyp(E.x - p.x, E.z - p.z) / 5; p.mx = p.x; p.mz = p.z; out.push(p); } return out; };

  // 15 the troop carrier: in from a gateway, brakes, drops its ramp, and the squad files out behind the hull
  transport('carrier', { points: ground(L.veh.far), weight: 1.3, shells: 4 }); // (shared with the convoy's two wagons, and a war wreck keeps its hull a while)
  // 17 a van that backs up to the place and opens its doors (market: a delivery van)
  transport('van', { look: 'van', mode: 'backup', weight: 1.2, max: 5, points: (pl) => { const out = []; for (const p of ground(L.veh.far)(pl)) { const d = hyp(p.start.x - p.x, p.start.z - p.z) || 1; p.short = { x: p.x + (p.start.x - p.x) / d * V.backup, z: p.z + (p.start.z - p.z) / d * V.backup }; if (w.inside(p.short.x, p.short.z)) out.push(p); } return out; } });
  // 33 a parade float (war: a column car): slow, sturdy, and full
  transport('float', { look: 'float', weight: 1.1, max: V.float.cargo, min: 3, room: 1, giveUp: V.giveUp + 1, points: ground(V.float.speed * 7.5) });
  // 33 serving trolleys (war: munitions carts): quick and light, one or two under the cloche
  transport('trolley', { look: 'trolley', weight: 1, max: V.trolley.cargo, min: 1, maxR: 1.25, outY: 0.7, points: ground(L.veh.far) });
  // 20 a gondola lowered on its cable: it comes in over everything, sets down and opens
  transport('gondola', { look: 'gondola', weight: 1, max: 4, maxR: 1.3, giveUp: 9,
    points: (pl) => { const out = /** @type {any[]} */ ([]); for (const p0 of openPoints(W, pl, 6)) { const p = /** @type {any} */ (p0); const s = toward({ x: p.x, z: p.z }, pl); p.start = { x: p.x - s.nx * 30, z: p.z - s.nz * 30 }; p.eta = 30 / V.gondola.speed; p.mx = p.x; p.mz = p.z; out.push(p); } return out; } });
  // 18 a boat that runs its bow up the shore (only where there is water to come by)
  transport('boat', { look: 'boat', weight: 1.5, max: 6, stopR: 1.6, giveUp: 11, need: () => w.waterY != null && !!w.sdLand,
    points: (pl) => {
      const out = [], C = W.methods.get('climb'); if (!C || !C.pts) return out;
      for (const q of C.pts) { const d = hyp(q.x - pl.x, q.z - pl.z); if (d < L.minDist || d > L.maxDist || q.busy) continue; const sx = q.x - q.nx * V.boat.off, sz = q.z - q.nz * V.boat.off; let wet = true; for (let u = 3; u <= V.boat.off && wet; u += 3) if (w.sdLand(q.x - q.nx * u, q.z - q.nz * u) > -1.2) wet = false; if (!wet) continue;
        out.push({ x: q.x - q.nx * 3.4, z: q.z - q.nz * 3.4, nx: q.nx, nz: q.nz, start: { x: sx, z: sz }, land: { x: q.mx - q.nx * 0.6, z: q.mz - q.nz * 0.6 }, mx: q.mx, mz: q.mz, rx: q.mx, rz: q.mz, eta: V.boat.off / V.boat.speed }); if (out.length >= 8) break; }
      return out;
    } });
  // 21 a passing convoy: two wagons cross together, and the loaded one peels off to the place
  transport('peel', { weight: 1, room: 2, points: (pl) => { const out = []; for (const p of ground(L.veh.far)(pl)) { let far = null, fd = 0; for (const E of (g.director && g.director.entries) || []) { if (E.kind !== 'tunnel' || E === p.start) continue; const d = hyp(E.x - p.start.x, E.z - p.start.z); if (d > 26 && d > fd && (!w.reachable || w.reachable(E.x, E.z, p.start.x, p.start.z))) { fd = d; far = E; } } if (far) { p.far = far; out.push(p); } } return out; },
    begin(run, R) { const pt = run.pt; R.hold = V.peel.lead; try { run.escort = spawn('v_carrier', { x: pt.start.x, z: pt.start.z }, { id: 'peel', pass: true, dest: { x: pt.far.x, z: pt.far.z } }); } catch (e) { report('ways:peel', e); } } });

  // 19 scooters that skid in, and the passenger hops off; the scooter rides on as an outrider or goes home
  W.add({ id: 'rider', layer: 'both', weight: 1.1, max: 3, maxR: 1.2, vehicle: true, T: { tell: 1.2, open: 0.1, close: 0.3, gap: 0.15 }, markR: 3.4, batch: 3,
    setup() { if (!g.hveh) throw new Error('no vehicles'); if (g.hveh.prebuild) g.hveh.prebuild('v_bike', null, 4); },
    fit(P) { return tier() && !P.indoor && !P.under ? 0.5 + 0.5 * P.open : 0; },
    points(Wy, pl) { if (!tier() || ways() >= 3 || (g.director && g.director.room() < 2)) return []; return ground(L.veh.far)(pl); },
    begin(run) { run.bikes = []; },
    tell(run) { if (run.started) return; run.started = true; const pt = run.pt, n = Math.min(3, run.group.units.filter((u) => !u.swarm).length); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, R = { id: 'rider', dest: { x: pt.x + Math.cos(a) * 3, z: pt.z + Math.sin(a) * 3 }, open: false, done: false, stay: Math.random() < V.rider.stay }; try { const s = w.freePoint(pt.start.x, pt.start.z, 0.5, 2 + i * 1.5), v = spawn('v_bike', s, R); if (v) run.bikes.push({ v, R }); } catch (e) { report('ways:rider', e); } } if (!run.bikes.length) run.gone = true; else snd(g, 'vehHorn', pt.start.x, pt.start.z, { vol: 0.6, pitch: 1.5 }); },
    waitFor(run) { return run.bikes.every((q) => !q.v.alive || q.R.open); },
    broken(run) { return run.gone || (run.started && run.bikes.every((q) => !q.v.alive)); },
    deny: 'lose', denyWhy: 'lost',
    release(run, u, k) { const q = run.bikes[k % run.bikes.length]; if (!q || !q.v.alive) { run.ctx.deny(u); W.stats.denied++; return false; } const E = q.R.exit || { x: q.v.x, z: q.v.z, nx: 1, nz: 0 }, s = w.freePoint(E.x + E.nx * 2.2, E.z + E.nz * 2.2, 0, 1.2); return run.send(u, { sx: q.v.x, sz: q.v.z, sy: 0.7, x: s.x, z: s.z, T: 0.5, arc: 0.8, pose: 'ride' }, k); },
    close(run) { for (const q of run.bikes || []) q.R.done = true; },
    end(run) { for (const q of run.bikes || []) q.R.done = true; },
  });

  // 16 the tram: they step off the cars when it stops, and the first two come off the roof
  W.add({ id: 'tram', layer: 'both', weight: 1.5, max: 6, maxR: 1.4, near: true, T: { tell: 1.0, open: 0.2, close: 0.3, gap: 0.4 }, markR: 2.8, deny: 'spill',
    setup() { if (!w.tramLine) throw new Error('no tram'); },
    points() { const S = g.zones && g.zones.tramSvc, t = S && S.tram, TL = w.tramLine; if (!t || S.wrecked || !(t.stopT > 1.2)) return []; const pl = g.player, nx = TL.dz, nz = -TL.dx, side = (pl.x - t.x) * nx + (pl.z - t.z) * nz >= 0 ? 1 : -1; const pt = { x: t.x + nx * side * 1.5, z: t.z + nz * side * 1.5, nx: nx * side, nz: nz * side, t }; pt.mx = pt.x + pt.nx * 2.6; pt.mz = pt.z + pt.nz * 2.6; return w.inside(pt.mx, pt.mz) ? [pt] : []; },
    broken(run) { const S = g.zones && g.zones.tramSvc; return !S || (S.tram !== run.pt.t && (S.wrecked || !run.out)); }, // derailed with them still aboard: out they tumble
    tell(run, k, dt) { const pt = run.pt; g.fx.icon('warn', pt.x, V.tram.roofY + 2.2, pt.z, 1.4); if (((run.kn = (run.kn || 0.1) - dt)) <= 0) { run.kn = 0.4; snd(g, 'step', pt.x, pt.z, { vol: 0.8 }); } },
    place(run, i) { const pt = run.pt, TL = w.tramLine, along = ((i % 3) - 1) * 3.2, s = W.spot(pt, i, 3.2), x0 = pt.x + TL.dx * along, z0 = pt.z + TL.dz * along; if (i < V.tram.roof) { const rx = x0 - pt.nx * 1.6, rz = z0 - pt.nz * 1.6, Y = V.tram.roofY; return { sx: rx, sz: rz, x: s.x, z: s.z, T: 0.35 + V.tram.jump, pose: 'step', arc: 1, stun: 0.2, path(k, o) { const t = k * (0.35 + V.tram.jump), a = Math.min(1, t / 0.35), c = Math.max(0, (t - 0.35) / V.tram.jump); o.x = rx + (s.x - rx) * c; o.z = rz + (s.z - rz) * c; o.y = (Y - 1.2 + 1.2 * ease(a)) * (1 - c * c) + Math.sin(Math.PI * c) * 1.0; } }; } return { sx: x0 - pt.nx * 0.6, sz: z0 - pt.nz * 0.6, sy: 0.5, x: s.x, z: s.z, T: 0.5, pose: 'step', push: 4 }; },
  });

  // 22 the crawler's side bays: a few step out beside the hull as it advances (crawlerBay starts it; the chooser may also send a group this way)
  W.add({ id: 'crawler', layer: 'both', weight: 1.6, max: 3, maxR: 1.3, near: true, T: { tell: V.bays.tell, open: 0.3, close: 0.3, gap: 0.45 }, markR: 2.4, deny: 'lose', denyWhy: 'lost',
    setup() { if (!g.hveh) throw new Error('no vehicles'); },
    points(Wy, pl) { const out = []; for (const v of g.hveh.list) { if (!v.alive || v.kind !== 'crawler' || v.bayRun || v.M) continue; const pt = bayPoint(v); if (pt) out.push(pt); } return out; },
    begin(run) { run.pt.v.bayRun = run; },
    broken(run) { return !run.pt.v.alive; },
    _follow(run) { const p = bayPoint(run.pt.v); if (p) { run.pt.x = p.x; run.pt.z = p.z; run.pt.nx = p.nx; run.pt.nz = p.nz; run.pt.mx = p.mx; run.pt.mz = p.mz; } },
    tell(run, k, dt) { this._follow(run); const pt = run.pt; if (Math.random() < dt * 12) g.fx.sparks(pt.x, 1.2 + Math.random(), pt.z, 1, war ? 0xffd27a : 0xfff0b0, 4); if (((run.kn = (run.kn || 0) - dt)) <= 0) { run.kn = 0.5; snd(g, 'clank', pt.x, pt.z, { vol: 0.6, pitch: 0.7 }); g.fx.telegraph(pt.mx, pt.mz, 2.2, 0.5, g.horror ? 0xff4030 : 0xff8ab8); } },
    opening(run) { snd(g, 'vehDoor', run.pt.x, run.pt.z, { vol: 0.9 }); g.fx.dust(run.pt.x, run.pt.z, 4, 0.4, 1.6); },
    during(run) { this._follow(run); },
    place(run, i) { const pt = run.pt, s = W.spot(pt, i, 2.6); return { sx: pt.x - pt.nx * 0.8, sz: pt.z - pt.nz * 0.8, x: s.x, z: s.z, T: 0.5, pose: 'duck', push: 4 }; },
    end(run) { run.pt.v.bayRun = null; },
  });
}
void rand;
