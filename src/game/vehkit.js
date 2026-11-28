// The vehicle kit: one way to build a vehicle and one way to run it, shared by every wheeled, tracked, hovering or floating
// thing in a level (tram cars, the convoy, trucks, trolleys, couriers, floats, parked vans, and whatever other files add).
//
//   const built = buildVehicle(spec, P, war);            // model: at most two merged meshes plus the few parts that move
//   const v = new Vehicle(game, built, { x, z, yaw, hp, cost, ... });
//   v.setPath(points, { loop, speed }); v.update(dt); v.damage(40); v.warn(); v.dispose();
//
// spec: { kind, len, wid, hgt, wheels: n | 'tracks' | 'hover' | 'hull', cab, driver, cargo, palette: [body, trim], accents: [a, b],
//         style: 'box' | 'flat' | 'round' | 'pod', doors: n, roofRack, lamp, dress(b, spec, war, dims) }
// A vehicle that is active counts against the director's frame budget (VEH.budget), through vehicleLoad(game).
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { tele } from './telegraph.js';
import { impact } from './drops.js';
import { rand, clamp } from '../core/util.js';

const H = Math.PI / 2, TAU = Math.PI * 2;

export const VEH = {
  budget: { cost: 0.5, big: 1 },            // share of a full frame each active vehicle takes from the director's room()
  stages: [0.66, 0.33, 0.0001],             // hp share at which it goes dented, smoking, burning; at 0 it is a wreck
  slowAt: [1, 0.9, 0.7, 0.45],              // top speed by stage
  crush: 60, crushPlayer: 0.35, crushGap: 0.9, // damage to what is under the wheels, the player's share of it, seconds between hits on one target
  warnT: 1.4, warnMinSpeed: 9,              // a marked lane is laid this long before anything this fast reaches the player
  accel: 9, brake: 16, turn: 2.4,           // units/s², units/s², rad/s at speed
  repair: { rate: 55, reach: 3.4 },         // hull a second while the player stands beside a damaged friendly vehicle
  push: { kick: 13, drag: 2.6, hit: 55 },   // a kicked cart: launch speed, slow-down, what it does to a hostile it reaches
  alarm: { reach: 34, t: 6 },               // a parked vehicle's alarm: how far it carries, how long it sounds
  wreckHp: 420,
  // How heavy each kind is, in tonnes near enough (a frame, the player's or a hostile's, counts as body.frame). A kind is looked up
  // without its owner's prefix ('parked-van' and 'chorus-van' are both 'van'). Anything under body.light that is free to roll
  // can be nudged along by walking into it; everything else stands where it is and shoves what it drives into.
  mass: {
    tram: 40, crawler: 34, harvest: 22, float: 16, carrier: 14, truck: 12, guntruck: 12, lead: 11, guard: 10, wreck: 10, relay: 9, ram: 9,
    foodtruck: 8, icevan: 8, hauler: 8, van: 8, wagon: 7,
    sled: 2.8, milkfloat: 2.6, trike: 2.4, cart: 2.2, tow: 2.0, trolley: 1.8, bike: 1.4, hoverpod: 1.2, board: 1.0, scooter: 0.9, courier: 0.9,
  },
  body: {
    frame: 4, light: 3,                     // a frame's weight; below `light` a vehicle is a light one
    trim: [0.06, 0.11],                     // a kit vehicle's hull past its footprint: the tyres at the sides, the bumpers at the ends
    shoveMin: 1.2,                          // units/s: slower than this a vehicle only eases things out of its way
    knock: [3.5, 11], knockK: 0.55, carry: 0.25, // sideways speed given to what a heavy vehicle shoves (floor, ceiling, share of its own speed), and the share carried forward
    thudGap: 0.6,                           // seconds between thuds on one body
    bonk: 6, bounce: 3.5,                   // closing speed at which a dash into a heavy vehicle stops dead, and the speed it rebounds at
    share: [0.62, 0.12, 0.2, 0.55], slideV: 7, slideDrag: 4.5, // a light vehicle's share of a push (base, less this per tonne, floor, ceiling: you walk at that share of your pace while you lean on it), the speed a dash sends it off at, and how fast it slows
    steer: 0.9, charge: 12,                 // hostiles slide along a hull at this share of their pace; faster than `charge` they hit it instead
    step: 0.45, ring: [1.2, 2.2, 3.4, 5, 7], // a shove is applied in steps this long (never through a wall); where free ground is looked for when something is pinned
  },
};

const fleets = new WeakMap();
const fleet = (game) => { let s = fleets.get(game); if (!s) fleets.set(game, (s = new Set())); return s; };
// What the vehicles in play cost the frame budget right now (director.js room()).
export function vehicleLoad(game) { const s = fleets.get(game); if (!s) return 0; let n = 0; for (const v of s) if (v.alive && v.active) n += v.cost; return n; }
export function vehiclesOf(game) { return fleet(game); }
// A blast reaches the things on the fleet that are not ordinary obstacles (rail-bound vehicles register a blast(x, z, r, dmg)).
export function blastVehicles(game, x, z, r, dmg) { const s = fleets.get(game); if (s) for (const v of s) if (v.blast) v.blast(x, z, r, dmg); }

const shade = (m) => { m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return m; };

// ---------------------------------------------------------------------
// solid bodies
// ---------------------------------------------------------------------
// Every vehicle that stands on the ground has a Solid: an oriented box (half-width hx, half-length hz, turned to `yaw`, its centre
// `oz` ahead of the owner's position) that frames cannot walk, dash or charge through.
//
//   const body = new Solid(game, { kind, hx, hz, h, owner, ... });   body.set(x, z, yaw, dt);   body.remove();
//
// Two halves do the work. Whoever calls world.collide() (the player, hostiles, allies, hostile vehicles, the tow cart) is put
// outside every body after the level's own obstacles: the first Solid of a battle wraps world.collide once. And a body that moves
// (set() with a dt) pushes whatever it now overlaps: a heavy one shoves it out to the side with a knock and a thud, a light or
// gentle one only eases it clear. A push is applied in short steps with the level's own collision after each, so nothing is ever
// pushed through a wall, off the level or into the water; if that leaves a frame pinned, the body reports `blocked` (drivers
// brake on it) and the frame is put on the nearest free ground it can walk back from.
// The level's obstacle for a kit vehicle (cover, shots, blasts) is marked `obb`, so world.collide leaves it to the body, and
// `nonav` while it drives, so the flow fields are not rebuilt round something that will be gone in a second: hostiles slide
// along a moving hull instead (body.steer).
const regs = new WeakMap();
function reg(game) {
  let R = regs.get(game); if (!R) { regs.set(game, (R = { list: [], dt: 1 / 60, safe: null, probe: { x: 0, z: 0, radius: 1 }, n: { shove: 0, bonk: 0, unstick: 0, stuck: 0 } })); game.solids = R; } // game.solids: the bodies and what they have done, for tests and the tuning console
  const W = game.world;
  if (W && W.collide && !W.collide.base) { const base = W.collide, f = (e, r = e.radius) => resolve(game, R, base, e, r); f.base = base; W.collide = f; }
  return R;
}
export function solidsOf(game) { const R = regs.get(game); return R ? R.list : []; }
export function massOf(kind, hx = 1, hz = 2) { const k = String(kind || '').toLowerCase().replace(/^(parked|convoy|chorus|h)[-_]/, ''); return VEH.mass[k] ?? Math.max(1, hx * hz * 3.4); }

const Q = { nx: 0, nz: 0, pen: 0, al: 0, la: 0, nl: 0, na: 0 };
// Circle (ex, ez, R) against a body's box. Fills Q with the way out (world normal nx, nz and depth pen) and where the circle is
// in the body's own frame (al along, la across; nl, na the normal there).
function sep(b, ex, ez, R) {
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), dx = ex - (b.x + fx * b.oz), dz = ez - (b.z + fz * b.oz);
  const al = dx * fx + dz * fz, la = dx * fz - dz * fx, ax = Math.abs(la) - b.hx, az = Math.abs(al) - b.hz;
  if (ax >= R || az >= R) return false;
  const sl = la >= 0 ? 1 : -1, sa = al >= 0 ? 1 : -1; let nl, na, pen;
  if (ax <= 0 && az <= 0) { if (ax > az) { nl = sl; na = 0; pen = R - ax; } else { nl = 0; na = sa; pen = R - az; } }
  else if (ax > 0 && az > 0) { const d = Math.hypot(ax, az); if (d >= R) return false; nl = (sl * ax) / d; na = (sa * az) / d; pen = R - d; }
  else if (ax > 0) { nl = sl; na = 0; pen = R - ax; } else { nl = 0; na = sa; pen = R - az; }
  Q.nx = nl * fz + na * fx; Q.nz = -nl * fx + na * fz; Q.pen = pen; Q.al = al; Q.la = la; Q.nl = nl; Q.na = na;
  return true;
}
const offGround = (e) => (e.y || 0) >= 1.2 || (e.y || 0) < -0.3 || !!(e.def && e.def.fly);
const clearOf = (e, b) => { const dy = (e.gy || 0) + Math.max(0, e.y || 0) - (b.y || 0); return dy > b.h + 0.3 || dy < -2.2; }; // on a bridge over it, or down below the deck it stands on (a terrace beside it is not clear of it: stepping down onto a roof is no way in. Whoever rides one is passed over by its skip())
const weigh = (g, e) => (e.solid ? e.solid.mass : e.isBoss ? 60 : (e.radius || 1) < 0.6 && e !== g.player ? 0.5 : VEH.body.frame);
// Move a frame by (dx, dz) in short steps, the level's own collision after each: it stops at a wall rather than passing it.
function shift(base, e, r, dx, dz) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / VEH.body.step)); for (let i = 0; i < n; i++) { e.x += dx / n; e.z += dz / n; base(e, r); } }
function freeAt(g, R, base, e, r, x, z) {
  const W = g.world, P = R.probe; if (W.inside && !W.inside(x, z)) return false;
  P.x = x; P.z = z; P.radius = r; base(P, r); if (Math.abs(P.x - x) + Math.abs(P.z - z) > 0.04) return false;
  for (const o of R.list) if (o.on && o.owner !== e && sep(o, x, z, r) && Q.pen > 0.02) return false;
  return true;
}
// Pinned between a body and something else: the body's driver is told (blocked), and the frame goes to the nearest free ground
// it can walk back from (the player: from where it last stood clear; a hostile: from the player).
function unstick(g, R, base, e, r, b) {
  b.blockT = g.time || 0;
  const W = g.world, ref = e === g.player ? R.safe : g.player; let best = null;
  for (const rr of VEH.body.ring) {
    let bd = -1;
    for (let k = 0; k < 12; k++) {
      const a = k * 0.5236 + rr, x = e.x + Math.cos(a) * rr, z = e.z + Math.sin(a) * rr; if (!freeAt(g, R, base, e, r, x, z)) continue;
      if (ref && W.reachable && !W.reachable(ref.x, ref.z, x, z)) continue;
      const d = Math.hypot(x - b.x, z - b.z); if (d > bd) { bd = d; best = { x, z }; } // of the spots this near, the one most out of its way
    }
    if (best) break;
  }
  if (!best && e === g.player && R.safe && freeAt(g, R, base, e, r, R.safe.x, R.safe.z)) best = R.safe;
  if (!best) { R.n.stuck++; return false; }
  e.x = best.x; e.z = best.z; R.n.unstick++; if (g.fx && g.fx.dust) g.fx.dust(e.x, e.z, 4, 0.4, 1.4);
  return true;
}
function thud(g, b, x, z, k = 1) {
  const t = g.time || 0; if (t - b._thud < VEH.body.thudGap) return; b._thud = t; b.hitT = t;
  const pl = g.player, near = pl && Math.hypot(pl.x - x, pl.z - z) < 12;
  try { impact(g, x, z, 0.3 + 0.45 * k, { noScorch: true, heavy: false, noShake: !near }); } catch (e) { /* no effects layer (a bare test world) */ }
}
// A dash that ends on a hull: the frame stops dead and rebounds a step, with the dust and the thump of anything heavy landing.
function bonk(g, e, b, nx, nz) {
  e.dashT = 0; e.afterDashT = Math.max(e.afterDashT || 0, 0.7); if (e.ramHit && e.ramHit.clear) e.ramHit.clear();
  e.vx = nx * VEH.body.bounce; e.vz = nz * VEH.body.bounce; e.dashCd = Math.max(e.dashCd || 0, 0.35);
  b._thud = -9; thud(g, b, e.x - nx * (e.radius || 1), e.z - nz * (e.radius || 1), 1.1); if (g.solids) g.solids.n.bonk++;
}
// world.collide, with the bodies added.
function resolve(g, R, base, e, r) {
  let hit = base(e, r); const L = R.list;
  if (!L.length || e === R.probe || !e || offGround(e)) return hit;
  const pl = g.player; let touched = false;
  for (let i = L.length - 1; i >= 0; i--) {
    const b = L[i]; if (!b || !b.on || b.owner === e) continue;
    const qx = e.x - b.x, qz = e.z - b.z, rr = b.rad + r; if (qx * qx + qz * qz > rr * rr) continue;
    if (b.live && !b.live()) { b.remove(); continue; }
    if (clearOf(e, b) || (b.skip && b.skip(e)) || !sep(b, e.x, e.z, r) || Q.pen < 1e-4) continue;
    if (e.solid && !b.anchor && b.mass < e.solid.mass * 0.6) continue; // a heavy vehicle is not held up by a much lighter one: that one is moved out of its way instead
    touched = true; hit = true;
    const nx = Q.nx, nz = Q.nz, al = Q.al, la = Q.la, nl = Q.nl, na = Q.na; let pen = Q.pen;
    const vx = e.vx || 0, vz = e.vz || 0, closing = -(vx * nx + vz * nz);
    if (e === pl && e.dashT > 0 && closing > VEH.body.bonk) {
      const type = e.stats && e.stats.dash && e.stats.dash.type;
      if (b.onDash && b.onDash(e, b)) { /* its owner had a use for the dash (a trolley is kicked off, the tram is boarded) */ }
      else if (b.light) { const l = Math.hypot(e.dashX || 0, e.dashZ || 0) || 1; b.sx = ((e.dashX || -nx) / l) * VEH.body.slideV; b.sz = ((e.dashZ || -nz) / l) * VEH.body.slideV; thud(g, b, b.x, b.z, 0.5); }
      else if (b.mass >= VEH.body.light && type !== 'jump' && type !== 'glide' && type !== 'burrow' && !(e.legK && e.legK('bounce'))) bonk(g, e, b, nx, nz);
    }
    if (b.light && weigh(g, e) >= VEH.body.frame) { const S = VEH.body.share, k = clamp(S[0] - b.mass * S[1], S[2], S[3]); if (b.nudge(-nx * pen * k, -nz * pen * k)) pen *= 1 - k; } // it rolls ahead of whoever leans on it
    shift(base, e, r, nx * pen, nz * pen);
    if (e !== pl && closing > 0.4 && closing < VEH.body.charge) { // a hostile walking into a hull goes round it: along the face, the way it was heading or to the nearer end
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), tl = -na, ta = nl, tx = tl * fz + ta * fx, tz = -tl * fx + ta * fz;
      let vt = vx * tx + vz * tz; if (Math.abs(vt) < 0.3 * Math.hypot(vx, vz)) vt = la * tl + al * ta >= 0 ? 1 : -1;
      const st = Math.min(closing, 6) * VEH.body.steer * R.dt * (vt >= 0 ? 1 : -1); shift(base, e, r, tx * st, tz * st);
    }
    if (sep(b, e.x, e.z, r) && Q.pen > 0.06) unstick(g, R, base, e, r, b);
  }
  if (e === pl && !touched) { const s = R.safe || (R.safe = { x: 0, z: 0 }); s.x = e.x; s.z = e.z; }
  return hit;
}
// A body has moved: whatever it now overlaps is pushed.
function sweep(b, R) {
  const g = b.game, W = g.world, base = W && W.collide && W.collide.base; if (!base) return;
  const sp = Math.hypot(b.vx, b.vz); if (sp < 0.05) return; // standing still: whoever walks into it is put outside by its own collision
  const pl = g.player, heavy = !b.gentle && sp >= VEH.body.shoveMin && b.mass >= VEH.body.light, t = g.time || 0;
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), cx = b.x + fx * b.oz, cz = b.z + fz * b.oz, ux = b.vx / sp, uz = b.vz / sp;
  const each = (e) => {
    if (!e || e === b.owner || e.alive === false || e.static || e.isBoss || e.state === 'drop' || offGround(e)) return;
    const r = e.radius || 1, qx = e.x - b.x, qz = e.z - b.z, rr = b.rad + r; if (qx * qx + qz * qz > rr * rr) return;
    if (clearOf(e, b) || (b.skip && b.skip(e)) || !sep(b, e.x, e.z, r) || Q.pen < 1e-3) return;
    if (e.solid && e.solid.mass >= b.mass * 0.6) return; // another vehicle of its own weight: neither gives
    const nx = Q.nx, nz = Q.nz, pen = Q.pen;
    if (!heavy) { if (!(b.light && b.nudge(-nx * pen, -nz * pen))) shift(base, e, r, nx * pen, nz * pen); } // a light thing gives way itself where it can
    else {
      let kx = nx, kz = nz;
      if (nx * ux + nz * uz > 0.55) { // it is being run down: out to the side, not carried along in front
        const lx = uz, lz = -ux, off = (e.x - cx) * lx + (e.z - cz) * lz, a = Math.abs(ux * fx + uz * fz), half = a > 0.7 ? b.hx : a < 0.3 ? b.hz : b.rad;
        let s = e._vsB === b && t - (e._vsT || -9) < 1.5 ? e._vs : off >= 0 ? 1 : -1;
        for (let n = 0; n < 2; n++) {
          const need = half + r + 0.05 - off * s, step = sp >= 8 ? need : Math.min(need, sp * R.dt * 1.5 + 0.01), x0 = e.x, z0 = e.z;
          shift(base, e, r, lx * s * step, lz * s * step);
          if (((e.x - x0) * lx + (e.z - z0) * lz) * s > step * 0.3) break; // it went
          e.x = x0; e.z = z0; s = -s; // a wall on that side: the other
        }
        e._vsB = b; e._vs = s; e._vsT = t; kx = lx * s; kz = lz * s;
        if (sep(b, e.x, e.z, r) && Q.pen > 1e-3) shift(base, e, r, Q.nx * Q.pen, Q.nz * Q.pen);
      } else shift(base, e, r, nx * pen, nz * pen);
      if (t - (e._vkT ?? -9) > 0.35) { // the knock and the thud
        e._vkT = t; R.n.shove++; const kv = clamp(sp * VEH.body.knockK, VEH.body.knock[0], VEH.body.knock[1]), c = sp * VEH.body.carry, jx = kx * kv + ux * c, jz = kz * kv + uz * c;
        if (e === pl) { pl.vx = (pl.vx || 0) + jx; pl.vz = (pl.vz || 0) + jz; } else if (e.knock) e.knock(jx, jz);
        thud(g, b, e.x - kx * r, e.z - kz * r, clamp(sp / 10, 0.4, 1.3));
      }
    }
    if (sep(b, e.x, e.z, r) && Q.pen > 0.06) unstick(g, R, base, e, r, b);
  };
  each(pl); for (const e of g.enemies || []) each(e); for (const e of g.allyTargets || []) if (e !== pl) each(e);
  if (heavy) for (const o of R.list) if (o !== b && o.on && o.light && sep(b, o.x, o.z, Math.min(o.hx, o.hz))) o.nudge(Q.nx * Q.pen, Q.nz * Q.pen); // carts in its road roll aside
}

export class Solid {
  // o: { kind, x, z, yaw, hx, hz, h, oz, mass (default: VEH.mass by kind), owner (never collides with its own body),
  //      fixed (on rails or guided: never nudged), gentle (never shoves), anchor (parked: holds even a heavier vehicle),
  //      live() -> false once it is gone, skip(e) -> true for whoever is riding it,
  //      onNudge(dx, dz) (it may be rolled this far: move the owner), onDash(e, body) -> true when the owner used the dash }
  constructor(game, o = {}) {
    this.game = game; this.kind = o.kind || 'vehicle'; this.owner = o.owner || null;
    this.x = o.x || 0; this.z = o.z || 0; this.yaw = o.yaw || 0; this.y = o.y || 0;
    this.hx = o.hx ?? 1; this.hz = o.hz ?? 2; this.h = o.h ?? 2; this.oz = o.oz || 0; this.rad = Math.hypot(this.hx, this.hz) + Math.abs(this.oz);
    this.mass = o.mass ?? massOf(this.kind, this.hx, this.hz);
    this.fixed = !!o.fixed; this.gentle = !!o.gentle; this.anchor = !!o.anchor; this.live = o.live || null; this.skip = o.skip || null;
    this.onNudge = o.onNudge || null; this.onDash = o.onDash || null;
    this.on = o.on !== false; this.alive = true; this.vx = 0; this.vz = 0; this.sx = 0; this.sz = 0; this.blockT = -9; this._thud = -9; this.hitT = -9;
    if (o.y === undefined) this._ground();
    reg(game).list.push(this);
  }
  get light() { return !!this.onNudge && !this.fixed && this.mass < VEH.body.light; }
  get blocked() { return (this.game.time || 0) - this.blockT < 0.3; } // it has someone pinned: stop
  get speed() { return Math.hypot(this.vx, this.vz); }
  // Where it is now. With a dt it has driven there (what it overlaps is pushed); without, it has been put there.
  set(x, z, yaw, dt = 0, y) {
    if (!this.alive) return;
    if (this.live && !this.live()) { this.remove(); return; }
    const R = reg(this.game), ox = this.x, oz = this.z;
    this.x = x; this.z = z; if (yaw !== undefined) this.yaw = yaw;
    if (y !== undefined) this.y = y; else this._ground(); // the height of the ground it stands on: what is up on a deck above it, or down below its terrace, is not in its way
    if (!(dt > 0)) { this.vx = this.vz = 0; return; }
    R.dt = dt; const vx = (x - ox) / dt, vz = (z - oz) / dt; if (Math.hypot(vx, vz) < 70) { this.vx = vx; this.vz = vz; } else this.vx = this.vz = 0; // further than anything drives in a frame: it was placed
    if (this.sx || this.sz) { if (Math.hypot(this.sx, this.sz) < 0.4 || !this.nudge(this.sx * dt, this.sz * dt)) this.sx = this.sz = 0; else { const k = Math.exp(-VEH.body.slideDrag * dt); this.sx *= k; this.sz *= k; } } // sent rolling by a dash
    if (this.on) sweep(this, R);
  }
  _ground() { const W = this.game.world; if (!W || !W.heightAt || (this._gx !== undefined && Math.abs(this.x - this._gx) + Math.abs(this.z - this._gz) < 0.5)) return; this._gx = this.x; this._gz = this.z; this.y = W.heightAt(this.x, this.z) || 0; }
  // Roll it (dx, dz) if there is room: inside the level, clear of cover and of other vehicles.
  nudge(dx, dz) {
    if (!this.onNudge || this.fixed || !this.alive) return false;
    const g = this.game, R = reg(g), W = g.world, base = W.collide.base || W.collide, x = this.x + dx, z = this.z + dz, r = Math.max(0.5, Math.min(this.hx, this.hz)), P = R.probe;
    if (W.inside && !W.inside(x, z)) return false;
    P.x = x; P.z = z; P.radius = r; base(P, r); if (Math.abs(P.x - x) + Math.abs(P.z - z) > 0.04) return false;
    const n = Q.nx, m = Q.nz, p = Q.pen; let ok = true; for (const o of R.list) if (o !== this && o.on && sep(o, x, z, r) && Q.pen > 0.05) { ok = false; break; } Q.nx = n; Q.nz = m; Q.pen = p;
    if (!ok) return false;
    this.onNudge(dx, dz); this.x = x; this.z = z; return true;
  }
  remove() { if (!this.alive) return; this.alive = false; this.on = false; const L = reg(this.game).list, i = L.indexOf(this); if (i >= 0) L.splice(i, 1); }
}

// ---------------------------------------------------------------------
// model
// ---------------------------------------------------------------------
export function buildVehicle(spec, P, war) {
  const S = { kind: 'van', len: 4.2, wid: 2.1, hgt: 1.7, wheels: 4, cab: true, driver: true, cargo: null, style: 'box', doors: 0, ...spec };
  const L = S.len, W = S.wid, Hh = S.hgt, hull = S.wheels === 'hull', hover = S.wheels === 'hover', tracks = S.wheels === 'tracks';
  const wr = S.wheelR ?? clamp(Hh * 0.24, 0.26, 0.5), floor = hull ? 0.1 : hover ? 0.55 : wr * 1.15;
  const pal = S.palette || (war ? [P.metalD, P.metal] : [P.cloth1, 0xfff2d8]);
  const acc = S.accents || (war ? [P.accent, P.glow] : [P.cloth2, 0xffd84a]);
  const [cBody, cTrim] = pal, [cA, cB] = acc, dark = war ? 0x121316 : 0x2a2622, glass = war ? P.glow2 ?? 0x2ee6ff : 0x9ad8ff;
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const b = new Builder(P), parts = {}, heads = [], dims = { L, W, H: Hh, floor, wr };
  const cabL = S.cab ? clamp(L * 0.28, 0.9, 1.7) : 0, boxL = L - cabL, bz = -cabL / 2, cz = L / 2 - cabL / 2, bev = war ? 0.07 : 0.14;

  // --- primary form: one or two large volumes
  if (hull) {
    b.cbox(cBody, W, Hh * 0.5, L * 0.82, 0, Hh * 0.2, -L * 0.04, bev); b.cbox(cBody, W * 0.66, Hh * 0.46, L * 0.2, 0, Hh * 0.2, L * 0.44, bev);
    b.box(cTrim, W * 1.04, 0.1, L * 0.86, 0, Hh * 0.46, -L * 0.04); b.box(dark, W * 0.9, 0.12, L * 0.8, 0, -0.02, -L * 0.04);
    if (S.cab) { b.cbox(cTrim, W * 0.6, Hh * 0.6, cabL, 0, Hh * 0.78, -L * 0.2, bev); b.box(glass, W * 0.62, Hh * 0.22, cabL * 0.7, 0, Hh * 0.86, -L * 0.2); b.box(cA, W * 0.7, 0.1, cabL * 1.1, 0, Hh * 1.1, -L * 0.2); }
  } else if (S.style === 'flat') {
    b.cbox(cBody, W, Hh * 0.28, L, 0, floor + Hh * 0.14, 0, bev * 0.7); b.box(cTrim, W * 1.03, 0.1, L * 1.01, 0, floor + Hh * 0.3, 0);
    if (S.cab) { b.cbox(cBody, W * 0.94, Hh * 0.7, cabL, 0, floor + Hh * 0.62, cz, bev); b.box(glass, W * 0.8, Hh * 0.28, 0.06, 0, floor + Hh * 0.72, L / 2 + 0.01); }
  } else if (S.style === 'round') {
    b.rbox ? b.rbox(cBody, W, Hh * 0.72, L, 0, floor + Hh * 0.36, 0, Math.min(W, Hh) * 0.28) : b.cbox(cBody, W, Hh * 0.72, L, 0, floor + Hh * 0.36, 0, bev);
    b.box(glass, W * 1.01, Hh * 0.2, L * 0.6, 0, floor + Hh * 0.52, 0); b.box(cTrim, W * 0.9, 0.12, L * 0.9, 0, floor + Hh * 0.75, 0);
  } else if (S.style === 'pod') {
    b.ball(cBody, 0.5, 1, 0, floor + Hh * 0.45, 0, W, Hh * 0.9, L); b.box(glass, W * 0.6, Hh * 0.2, 0.08, 0, floor + Hh * 0.55, L * 0.44); b.box(cA, W * 1.02, 0.1, L * 0.5, 0, floor + Hh * 0.3, 0);
  } else {
    b.cbox(cBody, W, Hh, boxL, 0, floor + Hh / 2, bz, bev);
    if (S.cab) { b.cbox(cTrim, W * 0.94, Hh * 0.74, cabL, 0, floor + Hh * 0.37, cz, bev); b.box(glass, W * 0.8, Hh * 0.26, 0.06, 0, floor + Hh * 0.5, L / 2 + 0.01); for (const s of [-1, 1]) b.box(glass, 0.05, Hh * 0.22, cabL * 0.5, s * W * 0.475, floor + Hh * 0.5, cz); }
    b.box(cA, W * 1.02, war ? 0.16 : 0.26, boxL * 1.0, 0, floor + Hh * (war ? 0.86 : 0.3), bz); // the one bold band
  }
  // --- chassis and bumpers
  if (!hull) { b.box(dark, W * 0.86, 0.16, L * 0.94, 0, floor - 0.06, 0); b.cbox(war ? cB : cTrim, W * 1.0, 0.16, 0.14, 0, floor + 0.08, L / 2 + 0.05, 0.03); b.cbox(dark, W * 1.0, 0.16, 0.14, 0, floor + 0.08, -L / 2 - 0.05, 0.03); }
  // --- headlights (always lit) and a roof lamp
  if (!hull || S.cab) for (const s of [-1, 1]) { const hx = s * W * 0.32, hy = hull ? Hh * 0.6 : floor + Hh * (S.style === 'flat' ? 0.5 : 0.24), hz = hull ? L * 0.34 : L / 2 + 0.03; b.gbox(war ? cB : 0xffe9a8, war ? 2.2 : 1.6, W * 0.16, 0.14, 0.06, hx, hy, hz); heads.push({ x: hx, y: hy, z: hz }); }
  if (S.lamp) b.gball(war ? 0xff5a2a : 0xffd84a, 2.2, 0.14, 0, 0, floor + Hh + 0.16, cz || 0);
  if (S.roofRack) { b.box(dark, W * 0.8, 0.06, boxL * 0.7, 0, floor + Hh + 0.1, bz); for (const s of [-1, 1]) b.box(dark, 0.06, 0.12, boxL * 0.7, s * W * 0.38, floor + Hh + 0.06, bz); }
  // --- driver: a head and shoulders in the cab (market: a hat; war: a helmet)
  let driver = null;
  if (S.driver && S.cab && !hull) { driver = { x: -W * 0.2, y: floor + Hh * 0.52, z: cz - 0.1 }; b.ball(war ? 0x3c4148 : 0xf2c9a0, 0.2, 1, driver.x, driver.y, driver.z); b.cbox(war ? P.metal : cA, 0.36, 0.26, 0.24, driver.x, driver.y - 0.26, driver.z, 0.05); if (!war) b.cyl(cB, 0.22, 0.24, 0.07, 8, driver.x, driver.y + 0.19, driver.z); }
  // --- static running gear for tracks and hover (the moving wheels come after)
  if (tracks) for (const s of [-1, 1]) { b.cbox(dark, 0.44, wr * 1.9, L * 0.96, s * (W / 2 - 0.12), wr * 0.95, 0, 0.1); b.box(war ? P.metal : cTrim, 0.46, 0.1, L * 0.8, s * (W / 2 - 0.12), wr * 1.9, 0); }
  if (hover) for (const s of [-1, 1]) for (const z of [-L * 0.3, L * 0.3]) { b.cyl(dark, W * 0.2, W * 0.24, 0.16, 10, s * W * 0.3, floor - 0.14, z); b.gcyl(war ? cB : 0x9ae8ff, 1.8, W * 0.16, W * 0.16, 0.04, 10, s * W * 0.3, floor - 0.24, z); }
  if (S.dress) S.dress(b, S, war, dims);
  body.add(shade(b.build(S.mat))); // spec.mat: a material of the owner's own (for a hit flash); the shared toon material otherwise

  // --- wheels: one node per axle (both wheels merged), so an axle spins and the front one steers
  const wheels = [];
  if (typeof S.wheels === 'number' || tracks) {
    const n = tracks ? 2 : S.inline ? S.wheels : Math.max(1, Math.round(S.wheels / 2)), single = S.wheels === 1 || S.wheels === 3; // inline: one wheel per axle, as on a scooter
    for (let i = 0; i < n; i++) {
      const z = n === 1 ? 0 : L * 0.36 - (i / (n - 1)) * L * 0.72, wb = new Builder(P), one = S.inline || (single && i === 0), r = tracks ? wr * 0.8 : wr;
      if (one) { wb.axle(dark, r, 0.2, 10, 0, 0, 0); wb.axle(war ? P.metal : cTrim, r * 0.45, 0.22, 6, 0, 0, 0); }
      else for (const s of [-1, 1]) { const x = s * (W / 2 - (tracks ? 0.12 : 0.06)); wb.axle(dark, r, tracks ? 0.3 : 0.24, 10, x, 0, 0); wb.axle(war ? P.metal : cTrim, r * 0.45, tracks ? 0.32 : 0.26, 6, x, 0, 0); wb.box(war ? P.metal : cTrim, 0.05, r * 1.5, 0.08, x + s * 0.13, 0, 0); }
      const node = shade(wb.build(S.mat)); node.position.set(0, r, z); group.add(node);
      wheels.push({ node, r, z, steer: i === 0 && !tracks && n > 1, spin: 0 });
    }
  }
  // --- brake/tail lights: their own small mesh so they can come on
  const tb = new Builder(P); for (const s of [-1, 1]) tb.gbox(0xff3a2a, 2.4, W * 0.14, 0.12, 0.05, s * W * 0.34, hull ? Hh * 0.5 : floor + Hh * 0.22, -(hull ? L * 0.44 : L / 2 + 0.03));
  const tail = tb.build(undefined, { shadow: false }); tail.visible = false; body.add(tail);
  // --- doors: thin leaves on the side that slide open (doors: n per side)
  if (S.doors) { parts.doors = []; for (let i = 0; i < S.doors; i++) for (const s of [-1, 1]) { const db = new Builder(P), z = bz + (S.doors === 1 ? 0 : -boxL * 0.3 + (i / (S.doors - 1)) * boxL * 0.6); db.cbox(cTrim, 0.07, Hh * 0.7, boxL * 0.16, 0, 0, 0, 0.02); db.box(glass, 0.08, Hh * 0.24, boxL * 0.11, 0, Hh * 0.16, 0); const d = db.build(undefined, { shadow: false }); d.position.set(s * (W / 2 + 0.02), floor + Hh * 0.4, z); d.userData.z0 = z; d.userData.slide = boxL * 0.15; body.add(d); parts.doors.push(d); } }
  // --- cargo: its own node, so it can rock, spill or be taken
  let cargo = null;
  if (S.cargo) { cargo = buildCargo(S.cargo, P, war, { W, L: S.style === 'flat' ? L - cabL : boxL * 0.8, H: Hh }, S.mat); cargo.position.set(0, S.style === 'flat' ? floor + Hh * 0.32 : floor + Hh + 0.02, S.style === 'flat' ? -cabL / 2 : bz); body.add(cargo); }

  return { group, body, wheels, lights: { head: heads, tail: [tail] }, driver, cargo, parts, spec: S, dims, footprint: { hx: W / 2, hz: L / 2, h: floor + Hh } };
}

// What a vehicle carries. kind: 'crates' | 'catering' | 'pods' | 'barrels' | 'cake' | 'urn' | 'ammo' | 'parcels' | 'cage'
export function buildCargo(kind, P, war, { W = 2, L = 3, H = 1.6 } = {}, mat) {
  const b = new Builder(P), n = Math.max(1, Math.round(L / 1.1));
  for (let i = 0; i < n; i++) {
    const z = n === 1 ? 0 : -L / 2 + 0.5 + (i / (n - 1)) * (L - 1);
    if (kind === 'pods') { b.cyl(war ? P.metal : 0xfff2d8, W * 0.2, W * 0.2, W * 0.8, 10, 0, 0.34, z, 0, 0, H); b.gbox(war ? 0xff78dc : 0x9ae8ff, 1.8, W * 0.5, 0.16, 0.3, 0, 0.5, z); b.box(war ? P.metalD : P.woodD ?? 0x8a6a4a, W * 0.9, 0.1, 0.5, 0, 0.06, z); }
    else if (kind === 'catering') { b.cbox(0xfffbe8, W * 0.8, 0.5, 0.8, 0, 0.25, z, 0.06); b.cyl(i % 2 ? 0xff8ab0 : 0xffe08a, 0.3, 0.34, 0.3, 10, -W * 0.18, 0.65, z); b.ball([P.food1, P.food2, P.food3][i % 3], 0.2, 1, W * 0.2, 0.68, z); b.cyl(0xd8d8e0, 0.26, 0.3, 0.2, 10, W * 0.2, 0.56, z); }
    else if (kind === 'barrels') { for (const s of [-1, 1]) b.cyl(war ? 0x8a3a2a : P.wood ?? 0x8a6a4a, 0.3, 0.3, 0.7, 8, s * W * 0.22, 0.35, z); }
    else if (kind === 'cake') { b.cyl(0xfff2c8, W * 0.34, W * 0.36, 0.4, 12, 0, 0.2, z); b.cyl(0xff8ab0, W * 0.24, W * 0.26, 0.36, 12, 0, 0.58, z); b.ball(P.food1 ?? 0xd8442f, 0.14, 1, 0, 0.86, z); }
    else if (kind === 'urn') { b.cyl(0xc8ccd4, 0.32, 0.36, 0.8, 10, 0, 0.4, z); b.cyl(0x8a8a92, 0.1, 0.1, 0.2, 6, 0, 0.9, z); b.box(0x8a8a92, 0.1, 0.06, 0.3, 0, 0.3, z + 0.4); }
    else if (kind === 'ammo') { b.cbox(war ? 0x4a5a3a : 0xd8442f, W * 0.7, 0.4, 0.7, 0, 0.2, z, 0.04); b.gbox(war ? 0xffb02a : 0xffd84a, 1.6, W * 0.5, 0.08, 0.72, 0, 0.3, z); }
    else if (kind === 'parcels') { b.cbox(0xc8a070, 0.6, 0.5, 0.6, -W * 0.16, 0.25, z, 0.03); b.cbox(0xe0b888, 0.5, 0.4, 0.5, W * 0.2, 0.2, z, 0.03); b.box(war ? P.accent : 0xd8442f, 0.62, 0.06, 0.1, -W * 0.16, 0.5, z); }
    else if (kind === 'cage') { b.box(P.metalD ?? 0x3c4148, W * 0.8, 0.08, 0.9, 0, 0.04, z); for (const s of [-1, 1]) for (const q of [-0.4, 0.4]) b.cyl(P.metal ?? 0x8a8a92, 0.03, 0.03, 0.9, 5, s * W * 0.38, 0.5, z + q); b.box(P.metalD ?? 0x3c4148, W * 0.8, 0.06, 0.9, 0, 0.96, z); }
    else { b.cbox(war ? P.metalD : P.wood ?? 0x8a6a4a, W * 0.36, 0.6, 0.8, -W * 0.2, 0.3, z, 0.04); b.cbox(war ? P.metal : P.woodD ?? 0x6a4a2a, W * 0.34, 0.44, 0.7, W * 0.2, 0.22, z, 0.04); }
  }
  return shade(b.build(mat));
}

// The couriers of a chase: three small vehicles that get away in three different ways.
//   0 scooter  — weaves from side to side          1 three-wheeler — sheds its load behind it          2 hover-pod — hops ahead in bursts
export const COURIER = { weave: 0.9, weaveHz: 2.6, slickEvery: [2.6, 1.5, 3.2], hopEvery: 4.2, hopT: 0.55, hopBoost: 7, crumbEvery: 2.6, crumb: 1 };
export function buildCourier(P, war, idx, mat) {
  const k = idx % 3, spec = k === 0 ? SPECS.scooter(war) : k === 1 ? SPECS.trike(war) : SPECS.hoverPod(war);
  const B = buildVehicle({ ...spec, mat, palette: war ? [P.metalD, P.metal] : [[0xff8ab0, 0x9ad8ff, 0xfff2d8][k], 0xfffbe8], accents: war ? [P.accent, P.glow] : [[0xd8442f, 0xffd84a, 0xff8ab0][k], 0xffd84a],
    dress: (b, S, w, d) => {
      if (k === 0) { b.cyl(war ? P.metalD : 0x2a2622, 0.04, 0.04, 0.8, 5, 0, d.floor + d.H + 0.2, d.L * 0.3); b.box(war ? P.metal : 0x2a2622, 0.7, 0.05, 0.05, 0, d.floor + d.H + 0.6, d.L * 0.3); b.ball(war ? 0x3c4148 : 0xf2c9a0, 0.2, 1, 0, d.floor + d.H + 0.5, -0.05); b.cbox(war ? P.metal : 0xd8442f, 0.4, 0.5, 0.3, 0, d.floor + d.H + 0.1, -0.05, 0.06); b.cbox(0xc8a070, 0.5, 0.4, 0.4, 0, d.floor + d.H + 0.1, -d.L * 0.36, 0.03); if (war) b.gball(P.glow2, 2.4, 0.1, 0, 0, d.floor + d.H + 0.5, -d.L * 0.36); }
      else if (k === 2) { b.gbox(war ? P.glow2 : 0x9ae8ff, 1.8, d.W * 0.5, 0.06, d.L * 0.4, 0, d.floor + d.H * 0.92, 0); b.cbox(0xc8a070, 0.5, 0.36, 0.5, 0, d.floor + d.H * 0.98, -d.L * 0.1, 0.03); b.cyl(war ? P.metalD : 0xfffbe8, 0.04, 0.04, 0.9, 4, 0.3, d.floor + d.H + 0.3, -d.L * 0.3); b.gball(war ? P.glow : 0xffd84a, 2.2, 0.1, 0, 0.3, d.floor + d.H + 0.8, -d.L * 0.3); }
      else { b.cyl(war ? P.metalD : 0x8a8a92, 0.07, 0.09, 0.5, 6, d.W * 0.4, d.floor + 0.2, -d.L / 2 - 0.1, H); }
    } }, P, war);
  B.kindIdx = k; return B;
}
// Called from the courier's own update once it has moved: turns the wheels, leans it, and runs its way of getting away.
export function courierTick(r, dt, sp, near) {
  const B = r.kit, g = r.game, k = B.kindIdx, fx = g.fx, lp = r._lp, px = lp.dz * r.dir, pz = -lp.dx * r.dir;
  for (const w of B.wheels) { w.spin += (sp * dt) / w.r; w.node.rotation.x = w.spin; }
  let lean = Math.sin(r.t * 8) * 0.03, lift = Math.abs(Math.sin(r.t * 11)) * 0.05;
  if (k === 0) { const o = Math.sin(r.t * COURIER.weaveHz) * COURIER.weave; r.x += px * o; r.z += pz * o; lean = -Math.cos(r.t * COURIER.weaveHz) * 0.32; }
  else if (k === 2) { r._hop = (r._hop ?? COURIER.hopEvery) - dt; if (r._hop <= 0) { r._hop = COURIER.hopEvery; r._hopT = COURIER.hopT; if (fx) fx.ring(r.x, r.z, 0.3, 2.4, 0.3, g.horror ? 0x2ee6ff : 0xffffff, 1.6, 0.1); } if (r._hopT > 0) { r._hopT -= dt; r.u += r.dir * COURIER.hopBoost * dt; lift = Math.sin((1 - r._hopT / COURIER.hopT) * Math.PI) * 1.4; } else lift = 0.12 + Math.sin(r.t * 3) * 0.06; }
  r.root.position.set(r.x, lift, r.z); r.root.rotation.z = lean; B.body.rotation.x = -0.04;
  // it is solid: on its own line, so it is never pushed off it, and too light to shove anyone (the hover-pod is clear of the ground in a hop)
  if (!r._solid && g.world) r._solid = new Solid(g, { kind: B.spec.kind, hx: B.footprint.hx, hz: B.footprint.hz, h: B.footprint.h + 0.9, owner: r, fixed: true, live: () => r.alive });
  if (r._solid) { r._solid.on = !(r._hopT > 0); r._solid.set(r.x, r.z, r.root.rotation.y, dt, r.gy || 0); }
  // exhaust, and a trail of what it is dropping
  r._ex = (r._ex || 0) - dt; if (r._ex <= 0 && fx) { r._ex = 0.14; if (k === 2) fx.sparks(r.x, 0.3, r.z, 1, g.horror ? 0x2ee6ff : 0x9ae8ff, 3); else fx.smoke(r.x - lp.dx * r.dir * 1.1, 0.5, r.z - lp.dz * r.dir * 1.1, 1, 0.3, g.horror ? 0x3a3a40 : 0xe8e0d4); }
  r._cr = (r._cr ?? 1.5) - dt; if (r._cr <= 0 && near < 30) { r._cr = COURIER.crumbEvery * (k === 1 ? 0.6 : 1); if (g.dropScrap) g.dropScrap(r.x - lp.dx * r.dir * 1.5, r.z - lp.dz * r.dir * 1.5, COURIER.crumb); }
  if (r.dropT > COURIER.slickEvery[k]) r.dropT = COURIER.slickEvery[k];
}

// ---------------------------------------------------------------------
// behaviour
// ---------------------------------------------------------------------
export class Vehicle {
  // opts: { x, z, yaw, hp, cost, team (0 friendly, 1 hostile, -1 neutral), solid (default true), crush (default true), kind,
  //         onStage(stage, v), onWreck(v), onArrive(v), sound: 'engine' | 'electric' | 'putter' | null, noTracks, friendly (repairable),
  //         obstacle (default true; false: a body frames run into, but no cover and nothing for shots to hit), static (parked for good),
  //         scale (drawn this much larger than built), mass, fixed, gentle, skip(e), onNudge(dx, dz), onDash(e, body) (see Solid),
  //         yield: true (brake for cover, vehicles and frames ahead) | 'bodies' (vehicles and frames only) }
  constructor(game, built, opts = {}) {
    this.game = game; this.built = built; this.group = built.group; this.opts = opts;
    this.x = opts.x || 0; this.z = opts.z || 0; this.yaw = opts.yaw || 0; this.speed = 0; this.want = 0; this.top = opts.speed || 8;
    this.maxHp = this.hp = opts.hp || 600; this.stage = 0; this.alive = true; this.active = true; this.team = opts.team ?? -1;
    this.cost = opts.cost ?? VEH.budget.cost; this.kind = opts.kind || built.spec.kind;
    this.path = null; this.pi = 0; this.loop = false; this.steer = 0; this.roll = 0; this.pitch = 0; this.rock = 0; this.braking = false; this.t = 0;
    this._hit = new Map(); this._lane = null; this._trk = 0; this._snd = 0; this._fxT = 0; this.vx = 0; this.vz = 0; this.pushV = 0; this.pushA = 0;
    const f = built.footprint, sc = opts.scale || 1; if (sc !== 1) { f.hx *= sc; f.hz *= sc; f.h *= sc; } // drawn larger than it was built (the gun truck): the footprint follows
    this.radius = Math.max(f.hx, f.hz);
    this.static = opts.static ?? /^parked|^guntruck/.test(this.kind || ''); // parked for good: part of the level's navigation. Anything that drives is steered round instead
    game.scene.add(this.group);
    if (opts.solid !== false && game.world) {
      // the level's obstacle is what shots, blasts and cover see; the body is what frames run into (obb), turned as the vehicle is drawn
      if (opts.obstacle !== false && game.world.addObstacle) { const c = Math.abs(Math.cos(this.yaw)), s = Math.abs(Math.sin(this.yaw)); this.ob = game.world.addObstacle({ x: this.x, z: this.z, hx: f.hx * c + f.hz * s, hz: f.hz * c + f.hx * s, h: f.h, alive: true, hp: 1e9, kind: 'vehicle', obb: true, nonav: !this.static, moving: !this.static /* the level plan's route check passes over things that drive (trolleys, convoys); parked ones are held to it */, vehicle: this, colors: [0x55555c, 0x8a8a92] }); }
      this.body = new Solid(game, { kind: this.kind, x: this.x, z: this.z, yaw: this.yaw, hx: f.hx + VEH.body.trim[0] * sc, hz: f.hz + VEH.body.trim[1] * sc, h: f.h, mass: opts.mass, fixed: opts.fixed, gentle: opts.gentle, owner: this, skip: opts.skip, onDash: opts.onDash,
        onNudge: opts.onNudge || ((dx, dz) => { this.x += dx; this.z += dz; this._moved = true; }) });
      this.body.anchor = this.static && !this.body.light;
    }
    fleet(game).add(this); this._place(0);
  }
  get moving() { return Math.abs(this.speed) > 0.2; }
  forward(out = {}) { out.x = Math.sin(this.yaw); out.z = Math.cos(this.yaw); return out; }

  setPath(points, { loop = false, speed } = {}) { this.path = points && points.length ? points : null; this.pi = 0; this.loop = loop; if (speed) this.top = speed; this.want = this.path ? this.top : 0; this.braking = false; return this; }
  steerTo(x, z) { this.path = [{ x, z }]; this.pi = 0; this.loop = false; this.want = this.top; this.braking = false; return this; }
  brake() { if (!this.braking && Math.abs(this.speed || 0) > 6 && this.game.audio && this.game.audio.playAt) this.game.audio.playAt('vehBrake', this.x, this.z, { vol: 0.7 }); this.want = 0; this.braking = true; return this; }
  go(speed) { if (speed) this.top = speed; this.want = this.top; this.braking = false; return this; }
  kick(ang, v = VEH.push.kick) { this.pushV = v; this.pushA = ang; return this; } // a cart sent rolling by a dash or a shove

  // A marked lane along the way ahead, laid before a fast vehicle reaches anyone. Crush damage only lands inside it.
  warn(len, T = VEH.warnT) {
    const f = this.built.footprint, L = len ?? Math.max(10, Math.abs(this.top) * T + f.hz * 2);
    const h = tele(this.game).lane(this.x, this.z, this.yaw, L, f.hx * 2 + 0.6, T, 'rush', this); this._lane = h; this._laneT = T;
    if (this.game.audio && this.game.audio.playAt) this.game.audio.playAt('vehHorn', this.x, this.z, { vol: 0.8 }); // every vehicle that is about to cross your path sounds its horn
    return h;
  }

  damage(amount, from) {
    if (!this.alive || amount <= 0) return 0;
    if (this.opts.armor) amount *= this.opts.armor;
    this.hp = Math.max(0, this.hp - amount);
    const g = this.game, fx = g.fx; if (fx && Math.random() < 0.5) fx.sparks(this.x + rand(-0.6, 0.6), this.built.footprint.h * 0.6, this.z + rand(-0.6, 0.6), 3, g.horror ? 0xffb060 : 0xffe9a8, 6);
    const k = this.hp / this.maxHp; let st = 0; for (let i = 0; i < VEH.stages.length; i++) if (k <= VEH.stages[i]) st = i + 1;
    if (this.hp <= 0) st = 4;
    if (st > this.stage) { this.stage = st; this._stage(st); }
    return amount;
  }
  repair(amount) { if (!this.alive) return; this.hp = Math.min(this.maxHp, this.hp + amount); const k = this.hp / this.maxHp; let st = 0; for (let i = 0; i < VEH.stages.length; i++) if (k <= VEH.stages[i]) st = i + 1; if (st < this.stage) { this.stage = st; this._dress(); } }

  _dress() { // what each stage looks like on the model
    const B = this.built, st = this.stage;
    B.body.rotation.z = st >= 1 ? 0.03 : 0; B.body.position.y = st >= 2 ? -0.05 : 0;
    if (B.parts.doors) for (const d of B.parts.doors) d.rotation.x = st >= 2 ? 0.12 : 0;
    if (B.wheels[0]) B.wheels[0].node.rotation.z = st >= 3 ? 0.2 : 0;
  }
  _stage(st) {
    const g = this.game, fx = g.fx, f = this.built.footprint;
    this._dress();
    if (fx) { fx.shake(st >= 3 ? 0.3 : 0.12); fx.sparks(this.x, f.h * 0.7, this.z, 6 + st * 3, g.horror ? 0xffb060 : 0xffe9a8, 8); if (st >= 2) fx.smoke(this.x, f.h, this.z, 4, 0.8, g.horror ? 0x2a2a2e : 0xb8b0a8); }
    g.audio.play(st >= 3 ? 'break' : 'hit', { vol: 0.5, pitch: 0.8 });
    if (this.opts.onStage) this.opts.onStage(st, this);
    if (st >= 4) this._wreck();
  }
  _wreck() {
    const g = this.game, fx = g.fx, f = this.built.footprint, B = this.built;
    this.alive = false; this.active = false; this.speed = this.want = 0; this.path = null;
    if (this._lane) { this._lane.cancel(); this._lane = null; }
    if (fx) { fx.shake(0.45); fx.smoke(this.x, f.h, this.z, 8, 1.1, g.horror ? 0x1c1c20 : 0x8a8480); fx.sparks(this.x, 1, this.z, 16, 0xffb060, 11); if (fx.decal) fx.decal(this.x, this.z, this.radius * 1.5, g.horror ? 0x08080a : 0x4a4038); }
    g.audio.playAt('explode', this.x, this.z, { vol: 0.6, pitch: 0.9 });
    // the wreck stays as cover: tipped, wheels off, blackened by a scale on the body rather than a new material
    this.group.rotation.z = rand(0.1, 0.22) * (Math.random() < 0.5 ? 1 : -1); this.group.rotation.x = rand(-0.06, 0.06);
    for (const w of B.wheels) if (Math.random() < 0.5) w.node.visible = false;
    for (const t of B.lights.tail) t.visible = false;
    if (B.cargo && this.opts.spill !== false) B.cargo.visible = false;
    if (this.ob) { const ob = this.ob, c = Math.abs(Math.cos(this.yaw)), s = Math.abs(Math.sin(this.yaw)); ob.kind = 'wreck'; ob.hp = VEH.wreckHp; ob.vehicle = null; ob.mesh = this.group; this.group = null; this._gave = true; // from here it is ordinary rubble the level owns
      ob.hx = f.hx * c + f.hz * s; ob.hz = f.hz * c + f.hx * s; if (ob.nonav) { ob.nonav = false; if (g.world.rebuildNav) g.world.rebuildNav(); } // it is not going anywhere now: hostiles path round it
      if (this.body) { this.body.vx = this.body.vz = 0; this.body.anchor = true; this.body.fixed = true; this.body.live = () => ob.alive; } } // and it stays as solid as it was until the rubble is cleared
    else if (this.body) { const b = this.body; b.vx = b.vz = 0; b.anchor = true; b.fixed = true; b.live = () => !!this.group && !!this.group.parent; }
    if (this.opts.onWreck) this.opts.onWreck(this);
  }

  update(dt) {
    if (!this.alive) return false;
    const g = this.game, W = g.world, B = this.built, f = B.footprint; this.t += dt;
    // --- a kicked cart rolls where it was sent
    if (this.pushV > 0.2) {
      const nx = this.x + Math.sin(this.pushA) * this.pushV * dt, nz = this.z + Math.cos(this.pushA) * this.pushV * dt;
      if (!W.inside || (W.inside(nx, nz) && (!W.sdf || W.sdf(nx, nz) > 1.2))) { this.x = nx; this.z = nz; } else this.pushV = 0;
      this.pushV = Math.max(0, this.pushV - VEH.push.drag * dt * (1 + this.pushV * 0.2));
      for (const e of g.enemyTargets || []) if (e.alive && !e.static && Math.hypot(e.x - this.x, e.z - this.z) < this.radius + (e.radius || 1)) { g.damage(e, VEH.push.hit, { x: e.x, z: e.z, y: 1.2, dx: Math.sin(this.pushA), dz: Math.cos(this.pushA), kind: 'ram' }); if (e.knock) e.knock(Math.sin(this.pushA) * 9, Math.cos(this.pushA) * 9); this.pushV *= 0.3; if (this.opts.onBump) this.opts.onBump(e, this); }
      for (const w of B.wheels) { w.spin += (this.pushV * dt) / w.r; w.node.rotation.x = w.spin; }
      this._place(dt); return true;
    }
    // --- follow the path
    let turn = 0;
    if (this.path) {
      const p = this.path[this.pi], dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz);
      if (d < Math.max(1.2, this.speed * 0.25)) {
        if (this.pi < this.path.length - 1) this.pi++; else if (this.loop) this.pi = 0; else { this.path = null; this.want = 0; this.braking = true; if (this.opts.onArrive) this.opts.onArrive(this); }
      } else {
        let da = Math.atan2(dx, dz) - this.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
        const rate = VEH.turn * clamp(Math.abs(this.speed) / 4, 0.25, 1.4); turn = clamp(da, -rate * dt, rate * dt); this.yaw += turn;
        // slow into corners, and brake for something solid in the way
        const corner = Math.abs(da) > 0.7 ? 0.45 : 1; let cap = this.top * corner;
        if (this.opts.yield === true) { const fx_ = Math.sin(this.yaw), fz_ = Math.cos(this.yaw); for (const o of W.obstacles || []) if (o.alive && o !== this.ob && !o.trigger) { const rx = o.x - this.x, rz = o.z - this.z, al = rx * fx_ + rz * fz_, la = Math.abs(rx * fz_ - rz * fx_); if (al > 0 && al < f.hz + 3 + this.speed * 0.5 && la < f.hx + Math.min(o.hx, o.hz) + 0.2) { cap = 0; break; } } }
        if (this.opts.yield && cap > 0 && this._ahead(dt)) cap = 0; // a frame or another vehicle in the road: wait for it
        if (this.body && this.body.blocked) cap = 0;                // it has someone pinned against something: stop
        this.want = this.braking ? 0 : cap;
      }
    }
    const lim = this.top * (VEH.slowAt[Math.min(this.stage, 3)] ?? 1), want = Math.min(this.want, lim), was = this.speed;
    this.speed += clamp(want - this.speed, -VEH.brake * dt, VEH.accel * dt);
    const acc = (this.speed - was) / Math.max(dt, 1e-4), fx_ = Math.sin(this.yaw), fz_ = Math.cos(this.yaw);
    this.vx = fx_ * this.speed; this.vz = fz_ * this.speed; this.x += this.vx * dt; this.z += this.vz * dt;
    // --- body motion: lean out of the turn, pitch with the throttle, rock over rough ground
    const steerT = clamp(dt > 0 ? (turn / dt) * 0.25 : 0, -0.5, 0.5); this.steer += (steerT - this.steer) * Math.min(1, dt * 8);
    this.roll += (clamp(-this.steer * this.speed * 0.012, -0.09, 0.09) - this.roll) * Math.min(1, dt * 5);
    this.pitch += (clamp(-acc * 0.006, -0.07, 0.07) - this.pitch) * Math.min(1, dt * 6);
    this.rock = Math.sin(this.t * 9 + this.x) * 0.012 * clamp(Math.abs(this.speed) / 8, 0, 1);
    for (const w of B.wheels) { w.spin += (this.speed * dt) / w.r; w.node.rotation.x = w.spin; if (w.steer) w.node.rotation.y = this.steer * 1.2; }
    const brakingNow = acc < -2 || (this.braking && this.speed > 0.3); for (const t of B.lights.tail) t.visible = brakingNow;
    this._crush(dt); this._place(dt); this._ground(dt, brakingNow); this._sound(dt); this._smoke(dt); // the marked hit first, then the hull shoves whatever is left in the road
    // --- repair by standing beside a friendly vehicle
    if (this.opts.friendly && this.hp < this.maxHp && g.player && g.player.alive && Math.hypot(g.player.x - this.x, g.player.z - this.z) < this.radius + VEH.repair.reach) { this.repair(VEH.repair.rate * dt); this.mending = true; if (g.fx && Math.random() < dt * 6) g.fx.sparks(this.x + rand(-1, 1), 1.2, this.z + rand(-1, 1), 2, g.horror ? 0x2ee6ff : 0xffd84a, 3); } else this.mending = false;
    return true;
  }
  _place(dt) {
    const W = this.game.world, B = this.built, hover = B.spec.wheels === 'hover', hull = B.spec.wheels === 'hull';
    let y = hull ? (W.waterY ?? -1.8) + 0.25 + Math.sin(this.t * 1.4 + this.x * 0.3) * 0.06 : W.heightAt ? W.heightAt(this.x, this.z) || 0 : 0;
    if (hover) y += Math.sin(this.t * 2.6) * 0.06;
    const G = this.group; if (!G) return;
    G.position.set(this.x, y, this.z); G.rotation.y = this.yaw; this.y = y;
    const hb = this.body, jt = hb ? (this.game.time || 0) - hb.hitT : 9, jolt = jt >= 0 && jt < 0.4 ? Math.sin(jt * 34) * 0.03 * (1 - jt / 0.4) * clamp(8 / hb.mass, 0.35, 2) : 0; // something ran into it: it rocks on its springs, a heavy one barely
    B.body.rotation.z = this.roll + this.rock + jolt + (this.stage >= 1 ? 0.03 : 0) + (hull ? Math.sin(this.t * 1.1) * 0.03 : 0); B.body.rotation.x = this.pitch;
    // the obstacle shots and blasts see: the box round the turned hull, drawn in a little on a diagonal so that it is not a square twice the size
    if (this.ob) { const c = Math.abs(Math.cos(this.yaw)), s = Math.abs(Math.sin(this.yaw)), f = B.footprint, k = this.static ? 1 : 1 - 0.3 * Math.abs(Math.sin(2 * this.yaw)); this.ob.x = this.x; this.ob.z = this.z; this.ob.hx = (f.hx * c + f.hz * s) * k; this.ob.hz = (f.hz * c + f.hx * s) * k; }
    if (hb) hb.set(this.x, this.z, this.yaw, dt || 0, y);
    if (this._moved && this.static && this.ob && W.rebuildNav) { this._nav = (this._nav || 0) - (dt || 0); if (this._nav <= 0) { this._nav = 1.2; this._moved = false; W.rebuildNav(); } } // a parked cart that has been rolled somewhere else: the routes round it follow, once it settles
  }
  // Is a frame or another vehicle in the road just ahead? (what a vehicle that yields brakes for)
  _ahead(dt) {
    const g = this.game, f = this.built.footprint, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), reach = f.hz + 2.6 + Math.abs(this.speed) * 0.6;
    const inRoad = (x, z, r) => { const rx = x - this.x, rz = z - this.z, al = rx * fx + rz * fz; return al > 0 && al < reach + r && Math.abs(rx * fz - rz * fx) < f.hx + r + 0.3; };
    const pl = g.player; if (pl && pl.alive && (pl.y || 0) < 1.2 && inRoad(pl.x, pl.z, pl.radius || 1)) return true;
    for (const e of g.enemies || []) if (e.alive && !(e.def && e.def.fly) && e.state !== 'drop' && inRoad(e.x, e.z, e.radius || 1)) return true;
    for (const e of g.allyTargets || []) if (e !== pl && e.alive !== false && (e.y || 0) < 1.2 && inRoad(e.x, e.z, e.radius || 1)) return true;
    // another vehicle: waited for, but not for ever (two that meet nose to nose would stand there all day)
    let veh = false; if (!(this._passT > 0)) for (const o of solidsOf(g)) if (o !== this.body && o.on && inRoad(o.x, o.z, Math.min(o.hx, o.hz))) { veh = true; break; }
    if (this._passT > 0) this._passT -= dt; this._waitT = veh ? (this._waitT || 0) + dt : 0; if (this._waitT > 4) { this._waitT = 0; this._passT = 3; }
    return veh;
  }
  _ground(dt, braking) {
    const g = this.game, fx = g.fx, B = this.built, sp = Math.abs(this.speed); if (!fx || sp < 1 || this.opts.noTracks) return;
    const hull = B.spec.wheels === 'hull', hover = B.spec.wheels === 'hover', fxx = Math.sin(this.yaw), fzz = Math.cos(this.yaw), f = B.footprint;
    this._trk -= sp * dt;
    if (this._trk <= 0) {
      this._trk = hull ? 2.2 : 1.1;
      if (hull) { if (fx.ring) fx.ring(this.x - fxx * f.hz, this.z - fzz * f.hz, 0.3, 1.6, 0.7, g.horror ? 0x3aff9a : 0xffffff, 1.2, (g.world.waterY ?? -1.8) + 0.04); }
      else if (!hover && fx.skid && (braking || Math.abs(this.steer) > 0.25 || this.stage >= 2)) for (const s of [-1, 1]) fx.skid(this.x - fxx * f.hz * 0.7 + fzz * s * f.hx * 0.8, this.z - fzz * f.hz * 0.7 - fxx * s * f.hx * 0.8, this.yaw, 0.2, 1.1);
      if (!hull && Math.random() < 0.6) fx.dust(this.x - fxx * f.hz, this.z - fzz * f.hz, hover ? 2 : 1, 0.3, 1.2);
    }
  }
  _crush(dt) {
    if (this.opts.crush === false) return; const sp = Math.abs(this.speed); if (sp < 3) return;
    const g = this.game, f = this.built.footprint, fxx = Math.sin(this.yaw), fzz = Math.cos(this.yaw), pl = g.player;
    // lay the warning before a fast vehicle reaches the player; until it has run its course the player is not hurt
    if (pl && pl.alive && sp >= VEH.warnMinSpeed && !this._lane) { const rx = pl.x - this.x, rz = pl.z - this.z, al = rx * fxx + rz * fzz, la = Math.abs(rx * fzz - rz * fxx); if (al > 0 && al < sp * VEH.warnT * 1.6 + 6 && la < f.hx + 6) this.warn(); }
    if (this._lane) { this._laneT -= dt; if (this._lane.dead || this._laneT < -2.5) this._lane = null; else { this._lane.x = this.x; this._lane.z = this.z; this._lane.a = this.yaw; } }
    const armed = sp < VEH.warnMinSpeed || (this._lane && this._laneT <= 0) || this.opts.warned;
    const hit = (t, mul) => {
      if (!t.alive || t.untargetable || t.static || (t.gy || 0) > f.h || (t.def && t.def.fly)) return;
      const rx = t.x - this.x, rz = t.z - this.z, al = rx * fxx + rz * fzz, la = rx * fzz - rz * fxx;
      const tr = t.radius || 1, fa = al * (this.speed < 0 ? -1 : 1); // fa: how far ahead of it, the way it is going
      if (fa > f.hz + tr + 0.3 || fa < -(f.hz + tr * 0.6) || Math.abs(la) > f.hx + tr * 0.6) return; // (a solid hull never lets anyone further in than its bumper: the hit lands there)
      const last = this._hit.get(t) ?? -9; if (g.time - last < VEH.crushGap) return; this._hit.set(t, g.time);
      const s = la >= 0 ? 1 : -1, d = (this.opts.crushDmg ?? VEH.crush) * clamp(sp / 12, 0.4, 2) * mul;
      if (t === pl) { pl.takeDamage(d, { dx: s * fzz, dz: -s * fxx }); pl.vx = (pl.vx || 0) + s * fzz * 12; if (pl.vz !== undefined) pl.vz += -s * fxx * 12; }
      else { g.damage(t, d, { x: t.x, z: t.z, y: 1.2, dx: fxx, dz: fzz, kind: 'ram' }); if (t.knock) t.knock(s * fzz * 12 + fxx * 5, -s * fxx * 12 + fzz * 5); }
      if (g.fx) { g.fx.ring(t.x, t.z, 0.3, 2.2, 0.25, 0xffffff, 1.8, 1); g.fx.shake(0.15); }
    };
    if (this.team !== 1 || this.opts.crushAll) for (const e of g.enemyTargets || []) hit(e, 1);
    if (pl && armed && this.team !== 0 && !this.opts.safe) hit(pl, VEH.crushPlayer);
  }
  _sound(dt) {
    const a = this.game.audio, kind = this.opts.sound; if (!a || !kind || !a.tone) return; const sp = Math.abs(this.speed); if (sp < 0.5) return;
    this._snd -= dt; if (this._snd > 0) return;
    const pl = this.game.player, d = pl ? Math.hypot(pl.x - this.x, pl.z - this.z) : 0, vol = clamp(1 - d / 40, 0, 1) * 0.035; if (vol <= 0.002) { this._snd = 0.4; return; }
    const rough = 1 + this.stage * 0.25;
    if (a.bump) a.bump(0); // engine notes are garnish: first to go when the mix is full
    if (kind === 'electric') { this._snd = 0.22; a.tone('sine', 180 + sp * 14, 200 + sp * 16, 0.2, vol); }
    else if (kind === 'putter') { this._snd = clamp(0.2 - sp * 0.008, 0.07, 0.2) * rough; a.tone('square', 90 + sp * 5, 60, 0.05, vol * 0.9); }
    else { this._snd = clamp(0.16 - sp * 0.005, 0.06, 0.16) * rough; a.tone('sawtooth', 52 + sp * 3.5, 40, 0.08, vol * 1.2, { lp: 500 }); }
  }
  _smoke(dt) {
    const fx = this.game.fx; if (!fx || this.stage < 2) return; this._fxT -= dt; if (this._fxT > 0) return; this._fxT = this.stage >= 3 ? 0.18 : 0.4;
    const h = this.built.footprint.h; fx.smoke(this.x + rand(-0.4, 0.4), h, this.z + rand(-0.4, 0.4), 1, this.stage >= 3 ? 0.9 : 0.6, this.game.horror ? 0x202024 : 0x9a948c);
    if (this.stage >= 3 && fx.fire) fx.fire(this.x + rand(-0.5, 0.5), h * 0.8, this.z + rand(-0.5, 0.5), 1, 0.5);
  }
  // doors: k 0 shut .. 1 open
  doors(k) { const D = this.built.parts.doors; if (D) for (const d of D) d.position.z = d.userData.z0 + d.userData.slide * k; }

  dispose() {
    const g = this.game; this.alive = false; this.active = false; fleet(g).delete(this);
    if (this._lane) { this._lane.cancel(); this._lane = null; }
    if (this.ob && !this._gave) { this.ob.alive = false; this.ob.vehicle = null; if (!this.ob.nonav && g.world.navDirty) g.world.navDirty(this.ob); else if (!this.ob.nonav && g.world.rebuildNav) g.world.rebuildNav(); }
    if (this.body && !this._gave) this.body.remove(); // (a wreck the level owns keeps its body until the rubble is cleared)
    if (this.group) { this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); if (this.group.parent) this.group.parent.remove(this.group); }
  }
}

// Ready-made specs for the vehicles a level already has. Other files may pass their own.
export const SPECS = {
  tramCar: (war) => ({ kind: 'tram', len: 6.2, wid: 2.3, hgt: 2.0, wheels: 4, wheelR: 0.34, cab: false, driver: false, style: 'box', doors: 2, palette: war ? [0x3c4148, 0x23262b] : [0xd8442f, 0xfffbe8], accents: war ? [0xe9b22a, 0xff5a1a] : [0xfffbe8, 0xffd84a] }),
  truck: (war) => ({ kind: 'truck', len: 5.6, wid: 2.2, hgt: 1.9, wheels: 6, cab: true, driver: true, style: 'box' }),
  van: (war) => ({ kind: 'van', len: 4.2, wid: 2.0, hgt: 1.7, wheels: 4, cab: true, driver: false, style: 'box', doors: 1 }),
  foodTruck: (war) => ({ kind: 'foodtruck', len: 4.8, wid: 2.2, hgt: 2.0, wheels: 4, cab: true, driver: false, style: 'box', lamp: true }),
  cart: (war) => ({ kind: 'cart', len: 3.2, wid: 1.3, hgt: 0.9, wheels: 4, wheelR: 0.3, cab: false, driver: false, style: 'flat' }),
  scooter: (war) => ({ kind: 'scooter', len: 1.9, wid: 0.7, hgt: 0.9, wheels: 2, inline: true, wheelR: 0.28, cab: false, driver: false, style: 'round' }),
  trike: (war) => ({ kind: 'trike', len: 2.6, wid: 1.4, hgt: 1.2, wheels: 3, wheelR: 0.34, cab: true, driver: true, style: 'flat', cargo: 'parcels' }),
  hoverPod: (war) => ({ kind: 'hoverpod', len: 2.2, wid: 1.5, hgt: 1.1, wheels: 'hover', cab: false, driver: false, style: 'pod' }),
  float: (war) => ({ kind: 'float', len: 4.4, wid: 2.6, hgt: 0.9, wheels: war ? 'tracks' : 4, cab: false, driver: false, style: 'flat' }),
  lead: (war) => ({ kind: 'lead', len: 4.6, wid: 2.3, hgt: 1.6, wheels: war ? 'tracks' : 4, cab: true, driver: true, style: 'box', lamp: true, roofRack: true }),
  wagon: (war) => ({ kind: 'wagon', len: 4.4, wid: 2.3, hgt: 1.0, wheels: 4, cab: false, driver: false, style: 'flat', cargo: war ? 'pods' : 'catering' }),
  guard: (war) => ({ kind: 'guard', len: 3.6, wid: 2.2, hgt: 1.4, wheels: war ? 'tracks' : 4, cab: true, driver: true, style: 'box', lamp: true }),
};
