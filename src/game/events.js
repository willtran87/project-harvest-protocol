// @ts-check
// Things a level does to you: one-off events mid-mission, standing hazards with rules, and one mechanic unique to each mission.
// Every factory takes the Content helper (C) and returns { update(dt) -> false when finished, dispose?(), text?() }.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { rand, clamp } from '../core/util.js';
import { buildVehicle, buildCargo, Vehicle, Solid, SPECS, VEH, groundOk, groundSlope } from './vehkit.js';
import { control } from './control.js';

const H = Math.PI / 2, TAU = Math.PI * 2;

// ---------------------------------------------------------------------
// models
// ---------------------------------------------------------------------
// A parade float from the vehicle kit: a low bed, one big centrepiece that turns, and a skirt. Large, slow, breakable.
function floatBuilt(P, war, i) {
  const dark = war ? 0x16181c : 0x2c2623, chr = war ? 0x7c8490 : 0xdadce2;
  const B = buildVehicle({ ...SPECS.float(war), len: 4.8, wid: 3.0, hgt: 1.0, dress: (b, S, w, d) => {
    if (war) {
      b.tbox(P.metal, d.W * 0.94, 0.92, 0.56, 0.62, 0.85, 0, d.floor + 0.3, d.L / 2 + 0.34, H, 0, 0, 0, -0.1);
      for (let k = 0; k < 6; k++) b.box(k % 2 ? dark : 0xffd020, d.W * 0.14, 0.16, 0.05, -d.W * 0.35 + k * d.W * 0.14, d.floor + 0.14, d.L / 2 + 0.78);
      b.cbox(P.metal, d.W * 0.74, 0.48, d.L * 0.56, 0, d.floor + 0.56, -0.15, 0.08);
      b.gbox(P.glow2, 2.0, d.W * 0.76, 0.12, 0.06, 0, d.floor + 0.34, d.L / 2 + 0.04);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++) b.cbox(P.metalD, 0.12, 0.44, 1.18, s * (d.W / 2 + 0.06), d.floor + 0.22, -d.L * 0.32 + k * d.L * 0.32, 0.03);
        b.cyl(P.metalD, 0.1, 0.13, 1.15, 7, s * d.W * 0.36, d.floor + 0.88, -d.L * 0.36);
        b.gcyl(0xff6a20, 1.8, 0.08, 0.08, 0.07, 7, s * d.W * 0.36, d.floor + 1.48, -d.L * 0.36);
      }
    } else {
      const c = [P.cloth1, P.cloth2, P.cloth3, 0xffd84a, 0xff8ab0][i % 5];
      for (let k = 0; k < 8; k++) for (const s of [-1, 1]) b.ball(k % 2 ? c : 0xfff6dc, 0.26, 0, s * d.W / 2, d.floor + 0.14, -d.L / 2 + 0.3 + (k * (d.L - 0.6)) / 7, 0.32, 1.08, 1);
      for (let k = 0; k < 7; k++) b.cone([P.cloth1, P.cloth3, 0xffd84a][k % 3], 0.15, 0.32, 4, -d.W * 0.42 + k * d.W * 0.14, d.floor + 0.48, d.L / 2 + 0.03, Math.PI);
      for (const sx of [-1, 1]) {
        b.box(0xffd84a, 0.06, 0.06, d.L * 0.86, sx * d.W * 0.44, d.floor + 0.72, 0);
        for (const sz of [-1, 1]) {
          b.cyl(0xffd84a, 0.045, 0.055, 0.96, 6, sx * d.W * 0.44, d.floor + 0.78, sz * d.L * 0.42);
          b.gball(0xffe9a0, 2.0, 0.11, 0, sx * d.W * 0.44, d.floor + 1.32, sz * d.L * 0.42);
        }
      }
    }
  } }, P, war);
  const sb = new Builder(P);
  if (war) {
    sb.cyl(P.metalD, 0.68, 0.78, 0.28, 12, 0, 0.14, 0);
    sb.tbox(P.metal, 1.24, 0.56, 1.38, 0.82, 0.86, 0, 0.54, -0.05);
    sb.cbox(P.accent, 0.96, 0.42, 0.12, 0, 0.58, 0.68, 0.03, -0.2);
    for (const s of [-0.22, 0.22]) {
      sb.cyl(dark, 0.09, 0.11, 2.05, 8, s, 0.58, 1.48, H);
      sb.cyl(chr, 0.13, 0.13, 0.62, 8, s, 0.58, 1.02, H);
      sb.cyl(0xffd020, 0.13, 0.12, 0.2, 8, s, 0.58, 2.46, H);
    }
    sb.cyl(P.metal, 0.42, 0.16, 0.18, 10, 0, 1.02, -0.24, -0.35);
    sb.gbox(P.glow, 2.2, 0.52, 0.16, 0.1, 0, 0.88, 0.58);
    sb.gbox(P.glow2, 1.8, 0.56, 0.14, 0.08, 0, 0.56, -0.76);
  } else {
    sb.cyl(0xffd84a, 1.24, 1.3, 0.12, 14, 0, 0.06, 0);
    for (let k = 0; k < 3; k++) {
      sb.cyl(k % 2 ? 0xfff2c8 : 0xffffff, 1.08 - k * 0.28, 1.14 - k * 0.28, 0.58, 14, 0, 0.4 + k * 0.58, 0);
      sb.torus(k % 2 ? P.cloth1 : 0xff8ab0, 1.09 - k * 0.28, 0.048, 0, 0.68 + k * 0.58, 0, H, 0, 0, 14);
    }
    sb.ball([P.food1, P.food2, P.food3][i % 3], 0.34, 1, 0, 2.18, 0);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      sb.cyl(0xffd84a, 0.028, 0.028, 0.62, 5, Math.cos(a) * 0.98, 0.98, Math.sin(a) * 0.98);
      sb.ball(k % 2 ? 0xff8ab0 : 0x9ad8ff, 0.14, 0, Math.cos(a) * 0.98, 0.68, Math.sin(a) * 0.98);
    }
  }
  const spin = sb.build(); spin.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; }); spin.position.set(0, B.dims.floor + B.dims.H * 0.32, -0.2); B.body.add(spin); B.parts.spin = spin;
  B.group.userData.built = B; return B.group;
}
function carMesh(P, war) {
  // Derailed tram car: clerestory roof, bent pantograph, bogie frames with flanged wheels, doors, mullioned windows & cowcatcher
  const b = new Builder(P), dark = war ? 0x121418 : 0x282422, chr = war ? 0x7c8490 : 0xdadce2;
  const bodyC = war ? P.metalD : (P.cloth1 ?? 0xd8442f), cream = war ? P.metal : 0xfff6dc, trimC = war ? P.accent : (P.cloth3 ?? 0xffd84a);
  b.cbox(dark, 2.26, 0.24, 5.48, 0, 0.52, 0, 0.04);
  b.cbox(bodyC, 2.4, 1.08, 5.4, 0, 1.12, 0, 0.1);
  b.cbox(cream, 2.38, 0.94, 5.32, 0, 2.08, 0, 0.08);
  b.box(trimC, 2.46, 0.14, 5.44, 0, 1.62, 0);
  b.tbox(war ? 0x262a32 : bodyC, 2.48, 0.22, 5.5, 0.9, 0.94, 0, 2.62, 0);
  b.cbox(war ? P.metal : 0xfffbe8, 1.56, 0.2, 4.1, 0, 2.8, 0, 0.05);
  // Bent/collapsed pantograph + roof resistor boxes
  b.cbox(dark, 0.88, 0.16, 0.92, 0, 2.94, -1.25, 0.03);
  b.box(chr, 0.06, 0.78, 0.06, 0, 3.16, 0.85, 0.62, 0, 0.18);
  b.box(chr, 0.96, 0.05, 0.06, 0, 3.44, 1.28, 0, 0, 0.14);
  // Side windows with mullions & recessed double folding doors
  for (const s of [-1, 1]) {
    for (let w = 0; w < 4; w++) {
      const wz = -1.35 + w * 0.9;
      b.box(dark, 0.05, 0.56, 0.68, s * 1.18, 2.08, wz);
      if (war) b.gbox(P.glow, 1.7, 0.06, 0.26, 0.56, s * 1.19, 2.08, wz);
      else b.box(0x9ad8ff, 0.06, 0.48, 0.58, s * 1.19, 2.08, wz);
    }
    for (const dz of [-2.18, 2.18]) {
      b.cbox(war ? dark : 0xc88a48, 0.06, 1.56, 0.68, s * 1.18, 1.48, dz, 0.02);
      b.box(war ? P.glow2 : 0x9ad8ff, 0.07, 0.46, 0.48, s * 1.19, 1.88, dz);
    }
  }
  // Front & rear windscreens, destination board, headlamps, cowcatcher & couplers
  for (const ez of [-1, 1]) {
    b.box(war ? P.glow : 0x9ad8ff, 1.66, 0.52, 0.06, 0, 2.08, ez * 2.66);
    b.cbox(dark, 1.18, 0.2, 0.08, 0, 2.46, ez * 2.68, 0.02);
    b.gbox(war ? 0xff4a3a : 0xffe9a8, 2.0, 0.96, 0.11, 0.09, 0, 2.46, ez * 2.69);
    b.gball(ez > 0 ? 0xffe9a8 : 0xff3a2a, 2.2, 0.13, 0, 0, 1.18, ez * 2.72);
    b.cbox(dark, 0.32, 0.22, 0.34, 0, 0.48, ez * 2.86, 0.04);
    for (let k = -2; k <= 2; k++) b.box(war ? 0xffd020 : chr, 0.07, 0.34, 0.18, k * 0.42, 0.32, ez * 2.76, ez * 0.35, 0, 0);
  }
  // Twin bogie sideframes + 4 flanged wheels
  for (const bz of [-1.75, 1.75]) {
    for (const sx of [-1, 1]) {
      b.cbox(dark, 0.14, 0.28, 1.48, sx * 1.06, 0.4, bz, 0.03);
      for (const oz of [-0.46, 0.46]) {
        b.axle(0x1e2026, 0.36, 0.18, 10, sx * 0.98, 0.36, bz + oz);
        b.axle(chr, 0.2, 0.21, 8, sx * 0.98, 0.36, bz + oz);
      }
    }
  }
  const m = b.build(); m.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; }); return m;
}

// Something heavy crosses the level along a line, flattening what is in the way, and may stay where it stops.
function crosser(C, opt) {
  const g = C.g, fx = g.fx, war = C.war;
  let dir = opt.ang ?? C.rng() * TAU, tgt = opt.target; const len = opt.len, PL = C.W.plan, sdW = C.W.sdf;
  // The line keeps to the level. It used to run its full length either side of the target whatever was there: floats drove out over
  // open water (and stood as obstacles off the footprint), and a truck or tram car could come to rest across a route for good.
  // Now the run is cut to where the footprint ends, the direction is the one with the most floor along it, and anything that stays
  // where it stops does so clear of routes, the tram line, gates, the drop point and goals (the level plan, layout.js).
  const run = (x, z, ax, az) => { if (!sdW) return len; let t = 0; while (t < len && groundOk(C.W, x + ax * (t + 1), z + az * (t + 1), 1.4)) t++; return t; };
  if (opt.ang === undefined && sdW) { let best = -1; const a0 = dir; for (let k = 0; k < 8; k++) { const a = a0 + (k * Math.PI) / (opt.through ? 8 : 4), sx = Math.sin(a), sz = Math.cos(a), b0 = run(tgt.x, tgt.z, -sx, -sz), f0 = opt.through ? run(tgt.x, tgt.z, sx, sz) : 0, cc = C.W.center, al = cc ? (cc[0] - tgt.x) * sx + (cc[1] - tgt.z) * sz : 0, L = b0 + f0 - (cc && al > -b0 - 4 && al < f0 + 4 && Math.abs((cc[0] - tgt.x) * sz - (cc[1] - tgt.z) * sx) < 8.5 ? 80 : 0); /* (not through the centrepiece: nothing breaks that) */ if (L > best + 4) { best = L; dir = a; } } }
  const dx = Math.sin(dir), dz = Math.cos(dir);
  if (!opt.through && PL && PL.blocks && sdW) {
    const bad = (x, z) => { for (let i = 0; i < opt.n; i++) { const px = x - dx * i * opt.gap, pz = z - dz * i * opt.gap; if (sdW(px, pz) < 3.2 || PL.blocks(px, pz, 3.2, 31)) return true; } return false; };
    if (bad(tgt.x, tgt.z)) search: for (let r = 3; r <= 24; r += 3) for (let k = 0; k < 8; k++) { const a = k * 0.785 + r, x = tgt.x + Math.cos(a) * r, z = tgt.z + Math.sin(a) * r; if (!bad(x, z)) { tgt = { x, z }; break search; } }
  }
  const back = run(tgt.x, tgt.z, -dx, -dz), fwd = opt.through ? run(tgt.x, tgt.z, dx, dz) : 0;
  const x0 = tgt.x - dx * back, z0 = tgt.z - dz * back, x1 = tgt.x + dx * fwd, z1 = tgt.z + dz * fwd;
  const total = Math.hypot(x1 - x0, z1 - z0);
  const cars = [];
  for (let i = 0; i < opt.n; i++) {
    const m = opt.mesh(i);
    m.position.set(0, 0, 0); m.rotation.set(0, dir, 0); m.visible = false; m.userData.keepOutside = false;
    if (!m.parent) g.scene.add(m);
    cars.push({ m, off: i * opt.gap, done: false });
  }
  let warn = opt.warn, u = 0; const hitAt = new Map();
  for (let s = 0; s <= 1.001; s += 1 / Math.max(4, Math.round(total / 6))) fx.telegraph(x0 + (x1 - x0) * s, z0 + (z1 - z0) * s, opt.w, opt.warn, war ? 0xff4030 : 0xffb04a);
  g.audio.play('warn2', { vol: 0.7 });
  if (fx.icon) for (const k of [6, 11, 16]) fx.icon('warn', tgt.x - dx * k, 3.4, tgt.z - dz * k); // which way it is coming from: warning marks back along the line from where it will pass
  const ob = [];
  // Each car is solid (vehkit.js Solid): a hull the size of what is drawn, turned the way it is going, that shoves what it meets
  // aside. The cover it carries or leaves is the box round that hull, for shots and routes; frames collide with the hull itself.
  const hull = (c) => { const B = c.m.userData.built; return B && B.footprint ? B.footprint : { hx: opt.w * 0.8, hz: opt.L, h: 2.2 }; };
  const boxOf = (c, yaw, k = 1) => { const f = hull(c), cc = Math.abs(Math.cos(yaw)), ss = Math.abs(Math.sin(yaw)); return [(f.hx * cc + f.hz * ss) * k, (f.hz * cc + f.hx * ss) * k]; };
  return {
    update(dt) {
      if (warn > 0) { warn -= dt; if (warn > 0) return true; for (const c of cars) c.m.visible = true; g.audio.play('rumble'); }
      u += opt.speed * dt;
      let live = 0;
      for (const c of cars) {
        if (c.done) continue;
        const stop = opt.through ? total : Math.max(0, total - c.off); // what stays comes to rest in a line, one behind the other, not all on one spot
        const d = Math.min(u - c.off, stop); if (d < 0) { c.m.visible = false; live++; continue; }
        c.m.visible = true;
        const x = x0 + dx * d, z = z0 + dz * d, gs = groundSlope(C.W, x, z, dx, dz, 2.0);
        c.m.rotation.order = 'YXZ'; c.m.position.set(x, gs.y + Math.abs(Math.sin(d * 1.3)) * 0.07, z); c.m.rotation.x = gs.pitch;
        if (opt.cover) { // a float is cover that moves, and it can be broken
          if (!c.ob) { const [hx, hz] = boxOf(c, dir, 1 - 0.3 * Math.abs(Math.sin(2 * dir))); c.ob = C.W.addObstacle({ x, z, hx, hz, h: 2.2, alive: true, hp: opt.cover, sturdy: true, moving: true, obb: true, nonav: true /* it is passing through: hostiles go round its hull, the routes are not redrawn for it */, kind: 'float', mesh: c.m, colors: war ? [0x55555c, 0x8a8a92] : [0xfff2d8, 0xff8ab0] }); }
          else if (!c.ob.alive) { c.done = true; if (c.body) c.body.remove(); continue; } c.ob.x = x; c.ob.z = z; }
        { const B = c.m.userData.built; if (B && B.parts.spin) B.parts.spin.rotation.y += dt * 1.4; }
        { const B = c.m.userData.built; if (B) { for (const w of B.wheels) { w.spin += (opt.speed * dt) / w.r; w.node.rotation.x = w.spin; } const left = stop - d; // a kit vehicle: wheels turn, it sways, and it locks up and slews over the last stretch
            B.body.rotation.z = Math.sin(d * 0.9) * 0.03; if (opt.skid && left < opt.skid) { const k = 1 - left / opt.skid; c.m.rotation.y = dir + k * k * 0.5 * (c.slew || (c.slew = Math.random() < 0.5 ? 1 : -1)); for (const t of B.lights.tail) t.visible = true; if (fx.skid && Math.random() < dt * 40) for (const s of [-1, 1]) fx.skid(x - dx * 2 + dz * s, z - dz * 2 - dx * s, dir, 0.24, 1.3); } } }
        if (Math.random() < dt * 20) fx.dust(x, z, 2, 0.5, 2);
        { const own = c.ob && c.ob.alive; if (own) c.ob.alive = false; C.wreck(x, z, opt.w + 0.6, 999); if (own) c.ob.alive = true; } // it flattens what is in the road, not itself
        for (let ti = -1, tl = g.enemyTargets.length; ti < tl; ti++) {
          const t = ti < 0 ? g.player : g.enemyTargets[ti];
          if (!t || !t.alive || t.untargetable || t.isBoss || t.static) continue;
          { const rx = t.x - x, rz = t.z - z, rr = t.radius || 1; if (Math.abs(rx * dz - rz * dx) > opt.w + rr || Math.abs(rx * dx + rz * dz) > hull(c).hz + rr + 0.3) continue; } // the marked lane's width, the hull's length: it lands as the nose arrives, before the hull shoves them clear
          const last = hitAt.get(t) ?? -9; if (g.time - last < 0.9) continue; hitAt.set(t, g.time);
          C.hurt(t, t === g.player ? opt.dmg * 0.35 : opt.dmg, x, z); C.shove(t, -dz * (Math.random() < 0.5 ? 1 : -1) * 3 + dx * 2, dx * (Math.random() < 0.5 ? 1 : -1) * 3 + dz * 2);
        }
        if (!c.body) { const f = hull(c); c.body = new Solid(g, { kind: opt.kind || 'truck', x, z, y: 0, yaw: dir, hx: f.hx, hz: f.hz, h: Math.max(1.6, f.h), fixed: true }); }
        c.body.set(x, z, c.m.rotation.y, dt, 0);
        if (d >= stop) {
          c.done = true;
          if (opt.through) { if (c.ob) { c.ob.alive = false; c.ob.mesh = null; } c.body.remove(); g.scene.remove(c.m); C.drop(c.m); }
          else { // it stops here: a wreck to hide behind
            fx.shake(0.5); g.explode(x, z, opt.w + 2.4, opt.dmg, 0, { color: war ? 0xff7a2a : 0xffd84a }); if (Math.hypot(g.player.x - x, g.player.z - z) < opt.w + 2.4) C.hurt(g.player, opt.dmg * 0.3, x, z);
            if (opt.tip && c.m.userData.built) { const s = c.slew || 1; c.m.rotation.y = dir + s * 0.6; c.m.rotation.z = s * 1.42; c.m.position.y = 1.0; for (const t of c.m.userData.built.lights.tail) t.visible = false; if (c.m.userData.built.cargo) c.m.userData.built.cargo.visible = false; } // over on its side, load gone
            else { c.m.rotation.y = dir + rand(-0.5, 0.5); c.m.rotation.z = rand(-0.12, 0.12); }
            const [hx, hz] = boxOf(c, c.m.rotation.y); // as it came to rest, slewed or tipped
            const o = C.W.addObstacle({ x, z, hx, hz, h: 2.2, alive: true, hp: 420, kind: 'wreck', obb: true, mesh: c.m, colors: [0x55555c, 0x8a8a92] }); ob.push({ o, m: c.m });
            c.body.set(x, z, c.m.rotation.y, 0, 0); c.body.anchor = true; c.body.live = () => o.alive; // solid for as long as the wreck stands
            if (opt.spill) opt.spill(x, z);
          }
        } else live++;
      }
      return live > 0 || opt.keep;
    },
    dispose() { // cut short (the mission ended, or another event took over): a float still on its way goes, and so does the obstacle it carried
      let nav = false; const kept = new Set(ob.map((q) => q.m));
      for (const c of cars) { if (kept.has(c.m)) continue; if (c.body) c.body.remove(); if (c.ob && c.ob.alive && c.ob.mesh === c.m) { c.ob.alive = false; c.ob.mesh = null; nav = !c.ob.nonav; } if (c.m.parent) g.scene.remove(c.m); }
      if (nav && C.W.navDirty) C.W.navDirty(); else if (nav && C.W.rebuildNav) C.W.rebuildNav(); },
  };
}

function parkPreMesh(C, m) {
  m.visible = false;
  m.position.set(0, -60, 0);
  m.userData.keepOutside = true;
  m.userData.dyn = true;
  C.g.scene.add(m);
  return m;
}

export function dropPreEvent(C) {
  const pre = C._preEvent;
  if (!pre) return;
  C._preEvent = null;
  for (const m of pre.all) {
    if (m && !m.userData._eventTaken) {
      if (m.parent) C.g.scene.remove(m);
      C.drop(m);
    }
  }
}

// Pre-build the chosen mid-mission event's meshes behind the loading screen so warm.js uploads and compiles them ahead of play.
export function prepEvent(C, kind) {
  dropPreEvent(C);
  if (!kind || !EVENTS[kind]) return;
  const all = [], push = (m) => { parkPreMesh(C, m); all.push(m); return m; };
  if (kind === 'truck') {
    const B = buildVehicle({ ...SPECS.truck(C.war), cargo: C.war ? 'barrels' : 'crates' }, C.P, C.war);
    B.group.userData.built = B;
    const truck = push(B.group);
    const crates = [0, 1, 2].map(() => push(buildCargo(C.war ? 'barrels' : 'crates', C.P, C.war, { W: 1.8, L: 1.1 })));
    C._preEvent = { kind, truck, crates, all };
  } else if (kind === 'parade') {
    const cars = [0, 1, 2, 3].map((i) => push(floatBuilt(C.P, C.war, i)));
    C._preEvent = { kind, cars, all };
  } else if (kind === 'derail') {
    const cars = [0, 1, 2].map(() => push(carMesh(C.P, C.war)));
    C._preEvent = { kind, cars, all };
  } else if (kind === 'flood') {
    const disc = push(new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-H), C.unlit(C.war ? 0x2ee6a0 : 0x6ab8ff, 0.0)));
    disc.layers.set(1);
    C._preEvent = { kind, disc, all };
  }
}

function takePre(C, kind) {
  const pre = C._preEvent;
  if (!pre || pre.kind !== kind) return null;
  C._preEvent = null;
  return pre;
}

export const EVENTS = {
  // A delivery truck loses it and ploughs in. It leaves cover and a spilled load.
  truck(C) {
    const g = C.g, tgt = C.spot(7, 13, g.player), pre = takePre(C, 'truck');
    g.banner(['Runaway delivery truck!', 'UNCONTROLLED VEHICLE // INBOUND'], 'warn', 2.2);
    return crosser(C, { target: tgt, len: 46, n: 1, gap: 0, speed: 34, warn: 1.8, w: 1.4, L: 2.4, dmg: 170, skid: 16, tip: true, keep: false,
      mesh: () => {
        if (pre && pre.truck) { pre.truck.userData._eventTaken = true; return pre.truck; }
        const B = buildVehicle({ ...SPECS.truck(C.war), cargo: C.war ? 'barrels' : 'crates' }, C.P, C.war); B.group.userData.built = B; return B.group;
      },
      spill(x, z) {
        for (let i = 0; i < 3; i++) {
          let a = C.rng() * TAU, r = 2.6 + i * 1.3, cx = x + Math.sin(a) * r, cz = z + Math.cos(a) * r;
          const PL = C.W.plan, off = (px, pz) => (C.W.inside && !C.W.inside(px, pz)) || !!(PL && PL.blocks && PL.blocks(px, pz, 2.2, 31));
          for (let k = 0; k < 7 && off(cx, cz); k++) { a += 0.9; cx = x + Math.sin(a) * r; cz = z + Math.cos(a) * r; }
          if (off(cx, cz)) {
            if (pre && pre.crates && pre.crates[i]) { const cm = pre.crates[i]; if (cm.parent) g.scene.remove(cm); C.drop(cm); }
            continue;
          }
          const m = (pre && pre.crates && pre.crates[i]) || buildCargo(C.war ? 'barrels' : 'crates', C.P, C.war, { W: 1.8, L: 1.1 });
          m.userData._eventTaken = true; m.userData.keepOutside = false; m.visible = true; m.position.set(cx, 0, cz); m.rotation.y = a;
          if (!m.parent) g.scene.add(m);
          C.W.addObstacle({ x: cx, z: cz, hx: 0.9, hz: 0.6, h: 1.0, alive: true, hp: 160, kind: 'crate', mesh: m, colors: [0x8a6a4a, 0xc8a070] });
          if (i < 2) g.dropScrap(cx, cz, 12);
        }
        g.dropScrap(x, z, 21); g.zones.orb(x + 2, z + 1, 'mend'); g.zones.add({ x, z, r: 4.2, t: 9, type: C.war ? 'burn' : 'slow', dmg: 22 }); if (!C.war && g.fx._confetti) g.fx._confetti(x, 2, z, 30, 9); C.say(['Free samples!', 'CARGO SPILLED']); } });
  },
  // The parade (or an armoured column) crosses the whole level and stops for nobody.
  parade(C) {
    const g = C.g, tgt = C.spot(4, 9, g.player), pre = takePre(C, 'parade');
    g.banner(['Make way for the parade!', 'ARMOURED COLUMN CROSSING'], 'warn', 2.6);
    if (!C.war && g.fx._confetti) g.fx._confetti(tgt.x, 4, tgt.z, 40, 10);
    return crosser(C, { kind: 'float', target: tgt, len: 52, n: 4, gap: 9, speed: 6.5, warn: 2.6, w: 1.7, L: 2.4, dmg: 60, through: true, cover: 380,
      mesh: (i) => { if (pre && pre.cars && pre.cars[i]) { pre.cars[i].userData._eventTaken = true; return pre.cars[i]; } return floatBuilt(C.P, C.war, i); } });
  },
  // The tram jumps its rails. Three cars end up strewn across the level.
  derail(C) {
    const g = C.g, TL = g.world.tramLine, pre = takePre(C, 'derail');
    let tgt = C.spot(8, 14, g.player);
    if (TL) { const u = Math.max(12, Math.min(TL.len - 12, (g.player.x - TL.ax) * TL.dx + (g.player.z - TL.az) * TL.dz)), side = ((g.player.x - TL.ax) * TL.dz - (g.player.z - TL.az) * TL.dx) >= 0 ? 1 : -1; const q = { x: TL.ax + TL.dx * u + TL.dz * side * 7, z: TL.az + TL.dz * u - TL.dx * side * 7 }; if (g.world.inside(q.x, q.z)) tgt = q; }
    g.banner(['The tram has jumped the rails!', 'TRANSIT DERAILMENT // BRACE'], 'warn', 2.4);
    let n = 0;
    return crosser(C, { kind: 'tram', target: tgt, len: 50, n: 3, gap: 6.4, speed: 40, warn: 2.0, w: 1.5, L: 2.8, dmg: 220,
      mesh: (i) => { if (pre && pre.cars && pre.cars[i]) { pre.cars[i].userData._eventTaken = true; return pre.cars[i]; } return carMesh(C.P, C.war); },
      spill(x, z) { n++; if (C.war) g.zones.add({ x, z, r: 3.4, t: 7, type: 'burn', dmg: 26 }); else g.dropScrap(x, z, 16); if (n === 3) g.zones.orb(x, z + 2.5); } });
  },
  // A downpour (or a coolant main) floods one district: slow going for everyone, but it cools hot frames and puts out fires.
  flood(C) {
    const g = C.g, d = C.district(g.player.x, g.player.z), cx = d ? d.x : g.player.x, cz = d ? d.z : g.player.z, R = d ? clamp(d.r, 11, 18) : 15, pre = takePre(C, 'flood');
    g.banner(d ? [`Cloudburst over ${d.name}!`, `COOLANT MAIN BREACH // ${d.nameWar || d.name}`] : ['Cloudburst!', 'COOLANT MAIN BREACH'], 'warn', 2.4);
    const m = (pre && pre.disc) || new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-H), C.unlit(C.war ? 0x2ee6a0 : 0x6ab8ff, 0.0));
    m.userData._eventTaken = true; m.userData.keepOutside = false; m.visible = true; m.position.set(cx, 0.07, cz); m.layers.set(1);
    if (!m.parent) g.scene.add(m);
    let t = 24, zap = 3;
    return {
      update(dt) {
        t -= dt; const k = clamp(Math.min((24 - t) / 3, t / 3), 0, 1); m.scale.setScalar(R * (0.4 + 0.6 * k)); m.material.opacity = 0.26 * k;
        const r = R * (0.4 + 0.6 * k), pl = g.player;
        if (Math.random() < dt * 14) { const a = rand(TAU), q = Math.sqrt(Math.random()) * r; g.fx.ring(cx + Math.cos(a) * q, cz + Math.sin(a) * q, 0.1, 0.9, 0.5, C.war ? 0x8dffc8 : 0xffffff, 1, 0.09); }
        if (pl.alive && !pl.flying && Math.hypot(pl.x - cx, pl.z - cz) < r) { pl.slowT = Math.max(pl.slowT || 0, 0.25); pl.heat = Math.max(0, pl.heat - 22 * dt); }
        for (const e of g.enemies) if (e.alive && Math.hypot(e.x - cx, e.z - cz) < r) { control(e, 'slow', 0.3); if (e.burnT > 0) e.burnT = 0; }
        if (C.war) { zap -= dt; if (zap <= 0) { zap = 3.5; g.fx.ring(cx, cz, 0.5, r, 0.4, 0x8dffc8, 2.4, 0.2); g.audio.play('glitch', { vol: 0.3 }); for (const e of g.enemies) if (e.alive && !e.isBoss && !e.static && Math.hypot(e.x - cx, e.z - cz) < r) control(e, 'stun', 0.5); if (pl.alive && Math.hypot(pl.x - cx, pl.z - cz) < r) C.hurt(pl, 14, cx, cz); } }
        if (t <= 0) { g.scene.remove(m); C.drop(m); return false; }
        return true;
      },
      dispose() { if (m.parent) g.scene.remove(m); },
    };
  },
  // The lights go out. Nobody can see far, and hostiles lose track of you at range.
  lightsout(C) {
    const g = C.g; let t = 17;
    g.banner(['A fuse has blown! Lanterns only.', 'GRID DOWN // VISUAL RANGE ONLY'], 'warn', 2.6); g.audio.play('glitch', { vol: 0.5 });
    return {
      update(dt) {
        t -= dt; const k = clamp(Math.min((17 - t) / 1.2, t / 1.5), 0, 1);
        g.env.dark = 1 - 0.74 * k; g.env.sight = k > 0.3 ? 13 : 0;
        if (Math.random() < dt * 0.6) g.px.fx.flash = Math.max(g.px.fx.flash, 0.1);
        if (t <= 0) { g.env.dark = 1; g.env.sight = 0; g.banner(['Lights are back!', 'GRID RESTORED'], 'good', 1.6); return false; }
        return true;
      },
      dispose() { g.env.dark = 1; g.env.sight = 0; },
    };
  },
};

// ---------------------------------------------------------------------
// Hazards: fixtures with a rule you can learn and use
// ---------------------------------------------------------------------
export const HAZARDS = {
  // Belts that carry whatever stands on them.
  conveyor(C) {
    const g = C.g, belts = [];
    for (let i = 0; i < 2; i++) {
      const p = C.spot(12, 30, g.player), ax = C.rng() < 0.5, s = C.rng() < 0.5 ? 1 : -1, L = 11, Wd = 2.2;
      const grp = new THREE.Group(); grp.position.set(p.x, 0.06, p.z); grp.rotation.y = ax ? H * s : s > 0 ? 0 : Math.PI;
      const base = new THREE.Mesh(new THREE.PlaneGeometry(Wd * 2, L * 2).rotateX(-H), C.unlit(C.war ? 0x15181c : 0x5a4636, 0.8)); grp.add(base);
      const ch = [];
      for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(Wd * 1.4, 0.5).rotateX(-H), C.unlit(C.war ? 0xffb020 : 0xffe9a8, 0.7)); c.position.y = 0.01; grp.add(c); ch.push(c); }
      grp.traverse((o) => o.layers.set(1)); g.scene.add(grp);
      belts.push({ x: p.x, z: p.z, dx: ax ? s : 0, dz: ax ? 0 : s, hx: ax ? L : Wd, hz: ax ? Wd : L, L, grp, ch, t: 0 });
    }
    const on = (b, t) => Math.abs(t.x - b.x) < b.hx && Math.abs(t.z - b.z) < b.hz;
    return {
      update(dt) {
        for (const b of belts) {
          b.t += dt; for (let k = 0; k < 6; k++) b.ch[k].position.z = ((b.t * 5 + k * (b.L * 2) / 6) % (b.L * 2)) - b.L;
          const pl = g.player; if (pl.alive && !(pl.y > 0.5) && on(b, pl)) C.carry(pl, b.dx * 5.5 * dt, b.dz * 5.5 * dt);
          for (const e of g.enemies) if (e.alive && !e.static && !e.isBoss && !(e.def && e.def.fly) && on(b, e)) C.carry(e, b.dx * 5.5 * dt, b.dz * 5.5 * dt);
        }
        return true;
      },
      dispose() { for (const b of belts) { g.scene.remove(b.grp); C.drop(b.grp); } },
    };
  },
  // Oven vents: a jet that sweeps round, on for four seconds and off for three.
  vents(C) {
    const g = C.g, hubs = [];
    for (let i = 0; i < 2; i++) {
      const p = C.spot(13, 32, g.player), b = new Builder(C.P);
      if (C.war) { b.cyl(C.P.metalD, 0.9, 1.1, 1.0, 8, 0, 0.5, 0); b.gcyl(C.P.glow, 2.2, 0.6, 0.6, 0.3, 8, 0, 1.1, 0); } else { b.cyl(0xb8b8c0, 0.9, 1.1, 1.0, 10, 0, 0.5, 0); b.cyl(0x55555c, 0.7, 0.7, 0.2, 10, 0, 1.1, 0); b.ball(0xfff2c8, 0.3, 0, 0, 1.4, 0); }
      const m = b.build(); m.position.set(p.x, 0, p.z); g.scene.add(m);
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 9).rotateX(-H).translate(0, 0, 5.4), C.unlit(C.war ? 0xff5a1f : 0xffffff, 0.2)); bar.position.set(p.x, 0.08, p.z); bar.layers.set(1); g.scene.add(bar);
      const o = C.W.addObstacle({ x: p.x, z: p.z, hx: 0.9, hz: 0.9, h: 1.3, alive: true, hp: 280, sturdy: true, kind: 'vent', mesh: m, sparks: C.war, leaves: C.war ? 'burn' : 'cloud', colors: C.war ? [C.P.metalD, C.P.glow] : [0xb8b8c0, 0xfff2c8], scrap: 6 });
      hubs.push({ x: p.x, z: p.z, a: C.rng() * TAU, t: i * 2, m, bar, o, sp: (i ? -1 : 1) * 0.75, dead: false });
    }
    return {
      update(dt) {
        for (const h of hubs) {
          if (h.dead) continue;
          if (!h.o.alive) { h.dead = true; h.bar.visible = false; g.floatText(h.x, 2.8, h.z, C.tx(['Pot tipped!', 'VENT SHUT DOWN']), 'good'); continue; }
          h.t += dt; h.a += h.sp * dt; const cyc = h.t % 7, onK = cyc < 4, warn = cyc > 6;
          h.bar.rotation.y = h.a; h.bar.material.opacity = onK ? 0.34 : warn ? 0.18 + 0.12 * Math.sin(h.t * 30) : 0.05;
          if (!onK) continue;
          const dx = Math.sin(h.a), dz = Math.cos(h.a);
          if (Math.random() < dt * 40) { const q = rand(1, 9.8); if (C.war) g.fx.fire(h.x + dx * q, 0.8, h.z + dz * q, 1, 0.5); else g.fx.smoke(h.x + dx * q, 0.8, h.z + dz * q, 1, 0.6, 0xffffff); }
          for (let ti = -1, tl = g.enemies.length; ti < tl; ti++) {
            const t = ti < 0 ? g.player : g.enemies[ti];
            if (!t || !t.alive || t.isBoss) continue; const rx = t.x - h.x, rz = t.z - h.z, u = rx * dx + rz * dz; if (u < 0.8 || u > 10) continue;
            if (Math.abs(rx * dz - rz * dx) < 0.8 + (t.radius || 1) * 0.5) { if (t === g.player) { C.hurt(t, 34 * dt, h.x, h.z); t.heat = Math.min(t.heatCap, t.heat + 26 * dt); } else { t.takeDamage(60 * dt, { kind: 'burn' }); t._acc = (t._acc || 0) + 60 * dt; } }
          }
        }
        return true;
      },
      dispose() { for (const h of hubs) { if (h.m.parent === g.scene) { g.scene.remove(h.m); C.drop(h.m); } g.scene.remove(h.bar); C.drop(h.bar); } },
    };
  },
  // The tide: a sheet of water that comes in and goes out on a 26 second cycle. Slow and slippery while it is in.
  tide(C) {
    const g = C.g, b = C.bounds(), ang = C.rng() * TAU, R0 = Math.min(b.hx, b.hz);
    const cx = b.cx + Math.sin(ang) * R0 * 0.95, cz = b.cz + Math.cos(ang) * R0 * 0.95;
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-H), C.unlit(C.war ? 0x1a3a3a : 0x7ac8f0, 0.3)); m.position.set(cx, 0.065, cz); m.layers.set(1); g.scene.add(m);
    // the tide lies on the land only: out over the lowered water there is nothing for it to sit on
    if (g.world.waterU && g.world.waterY != null) { const U = g.world.waterU, mt = m.material = m.material.clone(), prev = mt.onBeforeCompile, pk = mt.customProgramCacheKey; mt.customProgramCacheKey = function () { return (pk ? pk.call(this) : '') + 'tide-land'; }; mt.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r); sh.uniforms.uMask = U.uMask; sh.uniforms.uExt = U.uExt; sh.vertexShader = 'varying vec3 vTideW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTideW = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = 'uniform sampler2D uMask; uniform float uExt; varying vec3 vTideW;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  { vec2 tuv = vTideW.xz / (2.0 * uExt) + 0.5; if (tuv.x < 0.0 || tuv.x > 1.0 || tuv.y < 0.0 || tuv.y > 1.0 || texture2D(uMask, tuv).g < 0.5) discard; }'); }; }
    let t = 6, said = -1;
    return {
      text() { const ph = (t % 26) / 26; return C.tx(ph < 0.5 ? ['Tide coming in', 'RUNOFF RISING'] : ['Tide going out', 'RUNOFF FALLING']); },
      update(dt) {
        t += dt; const k = 0.5 - 0.5 * Math.cos((t / 26) * TAU), r = R0 * (0.35 + 0.75 * k); m.scale.setScalar(r);
        const ph = Math.floor(t / 13); if (ph !== said && k > 0.1) { said = ph; }
        const pl = g.player; g.env.tideGrip = 1;
        if (pl.alive && !pl.flying && Math.hypot(pl.x - cx, pl.z - cz) < r) { pl.slowT = Math.max(pl.slowT || 0, 0.2); g.env.tideGrip = 0.4; pl.heat = Math.max(0, pl.heat - 8 * dt); }
        for (const e of g.enemies) if (e.alive && !(e.def && e.def.fly) && Math.hypot(e.x - cx, e.z - cz) < r) control(e, 'slow', 0.3);
        if (Math.random() < dt * 6) { const a = rand(TAU); g.fx.ring(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.2, 1.2, 0.6, 0xffffff, 0.8, 0.09); }
        return true;
      },
      dispose() { g.scene.remove(m); C.drop(m); g.env.tideGrip = 1; },
    };
  },
  // The tram keeps to a timetable you can read and plan around.
  tram(C) {
    const g = C.g, Z = g.zones; let next = 20, warned = false;
    if (!Z || Z.tramT > 1e6 || !g.world.tramLine) return null;
    return {
      text() { return Z.tram ? C.tx(['Tram passing!', 'TRANSIT ON LINE']) : C.tx(['Next tram ', 'NEXT TRANSIT ']) + Math.max(0, Math.ceil(next)) + 's'; },
      update(dt) {
        if (Z.tram) { next = 24; warned = false; return true; }
        next -= dt; Z.tramT = Math.max(0.01, next);
        if (next < 3 && !warned) { warned = true; g.banner(['Tram in three... mind the rails!', 'TRANSIT IN 3 // CLEAR THE LINE'], 'warn', 1.6, 'safe'); g.audio.play('tramBell', { vol: 0.8 }); }
        return true;
      },
    };
  },
};

// ---------------------------------------------------------------------
// One mechanic per mission
// ---------------------------------------------------------------------
export const MECHANICS = {
  // m1: lawn sprinklers pop up where the fight is. Stand in the spray to cool off.
  sprinklers(C) {
    const g = C.g; let t = 7;
    return { name: ['Sprinklers', 'Coolant Mist'], tip: ['Sprinklers pop up near the action: stand in the spray to cool off.', 'Coolant mist vents near contact: stand in it to shed heat.'],
      update(dt) { t -= dt; if (t <= 0) { t = 9; const p = C.spot(2, 7, g.player); g.zones.add({ x: p.x, z: p.z, r: 3.6, t: 6, type: 'cool' }); } return true; } };
  },
  // m2: wet decks. Frames slide; turning takes planning.
  slick(C) {
    const g = C.g; g.env.grip = 0.32; g.env.speed = 1.08;
    return { name: ['Wet Decks', 'Slick Plating'], tip: ['The decks are wet: you slide. Dash to change direction.', 'Plating is slick: frames slide. Dash to redirect.'], update() { return true; }, dispose() { g.env.grip = 1; g.env.speed = 1; } };
  },
  // m3: fog. You only see what is close; it thickens in waves.
  fog(C) {
    const g = C.g; let t = 0;
    return { name: ['Carnival Fog', 'Signal Smog'], tip: ['Fog hides anything far away, and it thickens in waves.', 'Smog hides distant contacts. It thickens in waves.'],
      update(dt) { t += dt; const thick = t % 26 > 18; g.env.fog = thick ? 11 : 19; if (thick && Math.random() < dt * 8) { const pl = g.player, a = rand(TAU); g.fx.smoke(pl.x + Math.cos(a) * rand(6, 13), 1.2, pl.z + Math.sin(a) * rand(6, 13), 1, 1.6, C.war ? 0x3a4a44 : 0xf2ece0); } return true; },
      dispose() { g.env.fog = 0; } };
  },
  // m4: serving trolleys roll back and forth. Moving cover that can be dashed into (it rolls off and bowls hostiles over)
  // and broken: the dessert cart leaves a sticky spill and a mend, the urn scalds, the ammunition cart goes up.
  trolleys(C) {
    const g = C.g, war = C.war, list = [], KINDS = [['cake', ['Dessert Cart', 'Ration Cart']], ['urn', ['Tea Urn', 'Coolant Cart']], ['ammo', ['Firework Cart', 'Ammunition Cart']]];
    const room = (x, z, ax) => { if (C.W.sdf) for (let d = 1; d <= 7; d += 0.5) if (C.W.sdf(x + (ax ? d : 0), z + (ax ? 0 : d)) < 2 || C.W.sdf(x - (ax ? d : 0), z - (ax ? 0 : d)) < 2) return d - 0.5; return 7; }; // how far it may shuttle either way from here
    const kickOff = (v, pl) => { if (!v.alive) return false; if (v.pushV > 0.2) return true; if (Math.hypot(pl.vx || 0, pl.vz || 0) <= 2) return false; v.kick(Math.atan2(pl.vx, pl.vz)); g.audio.play('hit', { vol: 0.5, pitch: 1.2 }); g.fx.dust(v.x, v.z, 4, 0.4, 2); g.floatText(v.x, 2.6, v.z, war ? 'CART AWAY' : 'Wheee!', war ? 'grim' : 'cozy'); return true; };
    for (let i = 0; i < 3; i++) {
      const p = C.spot(9, 24, g.player), ax = i % 2 === 0, [cargo, name] = KINDS[i % 3];
      const B = buildVehicle({ ...SPECS.cart(war), cargo, palette: war ? [C.P.metalD, C.P.metal] : [C.P.wood, C.P.cloth2], accents: war ? [cargo === 'ammo' ? 0xffb02a : C.P.accent, C.P.glow2] : [[0xff8ab0, 0x9ad8ff, 0xd8442f][i % 3], 0xffd84a] }, C.P, war);
      const q = { ax, ph: i * 2.1, amp: 7, x0: p.x, z0: p.z, cargo, name, t: 0 };
      q.v = new Vehicle(g, B, { x: p.x, z: p.z, yaw: ax ? H : 0, hp: 300, team: -1, crush: false, cost: 0.25, kind: 'trolley', noTracks: true,
        // solid and light: leaning on it rolls it (and where it shuttles from) along, a dash sends it off
        onNudge(dx, dz) { q.x0 += dx; q.z0 += dz; q.v.x += dx; q.v.z += dz; q.amp = Math.min(q.amp, room(q.x0, q.z0, ax)); },
        onDash(pl) { return kickOff(q.v, pl); },
        onWreck(v) { // what was on it decides what it leaves
          if (cargo === 'ammo') { g.explode(v.x, v.z, 4.6, 120, 0, { color: war ? 0xff7a2a : 0xffd84a }); if (!war && g.fx._confetti) g.fx._confetti(v.x, 2, v.z, 40, 10); }
          else if (cargo === 'urn') g.zones.add({ x: v.x, z: v.z, r: 3.6, t: 7, type: war ? 'burn' : 'slow', dmg: 16 });
          else { g.zones.add({ x: v.x, z: v.z, r: 3.2, t: 8, type: 'slow', dmg: 0 }); g.zones.orb(v.x + 1, v.z, 'mend'); }
          g.floatText(v.x, 3, v.z, war ? name[1].toUpperCase() + ' DESTROYED' : cargo === 'ammo' ? 'Whizz! Bang!' : cargo === 'urn' ? 'Mind the tea!' : 'Pudding everywhere!', war ? 'grim' : 'cozy');
        } });
      q.amp = room(p.x, p.z, ax); // never roll off the edge of the level
      list.push(q);
    }
    return { name: ['Serving Trolleys', 'Shuttle Carts'], tip: ['Trolleys roll back and forth. Dash into one to send it rolling.', 'Shuttle carts cycle: moving cover. Dash into one to launch it.'],
      update(dt) {
        const pl = g.player;
        for (const q of list) {
          const v = q.v; if (!v.alive) continue;
          if (v.pushV > 0.2) { v.update(dt); q.x0 = v.x; q.z0 = v.z; q.t = 0; q.ph = 0; q.amp = Math.min(q.amp, 3); if (v.pushV <= 0.2) { q.x0 = v.x; q.z0 = v.z; } continue; }
          q.t += dt; const d = Math.sin(q.t * 0.8 + q.ph) * q.amp, vel = Math.cos(q.t * 0.8 + q.ph) * q.amp * 0.8;
          v.x = q.x0 + (q.ax ? d : 0); v.z = q.z0 + (q.ax ? 0 : d); v.speed = vel; v.t += dt; v.rock = Math.sin(v.t * 6) * 0.01 * Math.min(1, Math.abs(vel) / 3);
          for (const w of v.built.wheels) { w.spin += (vel * dt) / w.r; w.node.rotation.x = w.spin; } if (v.built.cargo) v.built.cargo.rotation.z = -vel * 0.012;
          v._place(dt); v._smoke(dt);
          // a dash into it sends it rolling the way you were going
          if (pl.alive && pl.dashT > 0 && Math.hypot(pl.x - v.x, pl.z - v.z) < v.radius + 1.3) kickOff(v, pl); // (a dash that meets its hull squarely is handed here by the body: onDash)
        }
        return true;
      },
      dispose() { for (const q of list) q.v.dispose(); } };
  },
  // m5: stage spotlights drift around. Fight inside one and you fire faster.
  spotlights(C) {
    const g = C.g, b = C.bounds(), list = [], col = C.war ? 0x4ad8ff : 0xffe690;
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CircleGeometry(4, 32).rotateX(-H), C.unlit(col, 0.16, true)); disc.position.y = 0.07; disc.layers.set(1);
      const rim = new THREE.Mesh(new THREE.RingGeometry(3.8, 4.0, 32).rotateX(-H), C.unlit(col, 0.55)); rim.position.y = 0.075; rim.layers.set(1);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 3.85, 11, 20, 1, true), C.unlit(col, 0.09, true)); cone.position.y = 5.55; cone.layers.set(1);
      const sb = new Builder(C.P);
      if (C.war) {
        sb.cyl(0x28303a, 0.65, 0.72, 0.08, 6, 0, 0.04, 0);
        for (let k = 0; k < 4; k++) { const a = k * H; sb.gbox(col, 2.0, 0.14, 0.04, 0.95, Math.sin(a) * 1.15, 0.05, Math.cos(a) * 1.15, 0, a, 0); }
        sb.gball(col, 2.4, 0.16, 0, 0, 0.14, 0);
      } else {
        sb.cyl(0xfffbe8, 0.78, 0.84, 0.06, 12, 0, 0.03, 0);
        for (let k = 0; k < 5; k++) { const a = k * 1.2566; sb.box(0xffd84a, 0.34, 0.05, 1.15, Math.sin(a) * 0.45, 0.06, Math.cos(a) * 0.45, 0, a, 0); }
        sb.gball(0xffe9a0, 2.2, 0.16, 0, 0, 0.14, 0);
      }
      const star = sb.build(undefined, { shadow: false });
      grp.add(disc, rim, cone, star);
      g.scene.add(grp);
      const tag = C.addLabel ? C.addLabel(b.cx, b.cz, 4, 2.6, ['Spotlight · faster service', 'TARGETING BEAM · OVERCLOCK'], col) : null;
      list.push({ grp, star, tag, wasIn: false, ph: i * 2.1, R: 14 + i * 5 });
    }
    let t = 0;
    return { name: ['Spotlights', 'Targeting Beams'], tip: ['Stand in a spotlight and you serve faster.', 'Hold inside a targeting beam for faster fire.'],
      update(dt) {
        t += dt; const pl = g.player;
        for (const s of list) {
          const x = b.cx + Math.sin(t * 0.21 + s.ph) * s.R, z = b.cz + Math.cos(t * 0.17 + s.ph * 1.7) * s.R * 0.8;
          const gy = g.levelAt ? g.levelAt(x, z) : 0;
          s.grp.position.set(x, gy, z);
          if (s.tag) { s.tag.x = x; s.tag.z = z; }
          const inside = pl.alive && Math.hypot(pl.x - x, pl.z - z) < 4;
          s.star.rotation.y += dt * (inside ? 4.5 : 1.1);
          if (inside) {
            pl.overT = Math.max(pl.overT || 0, 0.3);
            if (!s.wasIn) g.floatText(pl.x, 3.8, pl.z, C.tx(['In the spotlight! Faster service', 'BEAM LOCK // OVERCLOCK']), 'good');
          }
          s.wasIn = inside;
        }
        return true;
      },
      dispose() { for (const s of list) { g.scene.remove(s.grp); C.drop(s.grp); if (s.tag) s.tag.live = false; } } };
  },
  // m6: updraft. Everything is light on its feet, and gusts shove the whole level about.
  updraft(C) {
    const g = C.g; g.env.speed = 1.18; g.env.grip = 0.55; let t = 11, gust = 0, gx = 0, gz = 0;
    return { name: ['Updraft', 'Thermal Shear'], tip: ['Light on your feet up here. Gusts push everyone the same way.', 'Thermal shear: low traction. Gusts displace all frames.'],
      text() { return gust > 0 ? C.tx(['Gust!', 'SHEAR']) : ''; },
      update(dt) {
        t -= dt;
        if (t <= 0 && gust <= 0) { t = 14; gust = 2.6; const a = rand(TAU); gx = Math.sin(a); gz = Math.cos(a); g.banner(['Hold on to your hat!', 'SHEAR FRONT // BRACE'], 'warn', 1.4); }
        if (gust > 0) { gust -= dt; const k = 4.5 * dt; C.carry(g.player, gx * k, gz * k); for (const e of g.enemies) if (e.alive && !e.static && !e.isBoss) C.carry(e, gx * k * 1.2, gz * k * 1.2); if (Math.random() < dt * 30) { const pl = g.player; g.fx.dust(pl.x + rand(-14, 14), pl.z + rand(-14, 14), 1, 0.4, 1); } }
        return true;
      },
      dispose() { g.env.speed = 1; g.env.grip = 1; } };
  },
  // m7: the crowd. Stay beside the float and the cheering mends you both.
  cheer(C) {
    const g = C.g; let c = 0;
    return { name: ['Cheering Crowd', 'Convoy Uplink'], tip: ['Stay beside the float: the cheering mends you both.', 'Hold near the convoy: its uplink repairs you both.'],
      text() { return C.tx(['Cheer ', 'UPLINK ']) + Math.round((c / 10) * 100) + '%'; },
      update(dt) {
        const cv = g.convoy, pl = g.player; if (!cv || !cv.alive || !pl.alive) return true;
        if (Math.hypot(pl.x - cv.x, pl.z - cv.z) < 13) c += dt; else c = Math.max(0, c - dt * 2);
        if (c >= 10) { c = 0; pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.06); cv.hp = Math.min(cv.maxHp, cv.hp + cv.maxHp * 0.05); g.fx.ring(cv.x, cv.z, 0.5, 9, 0.5, C.war ? 0x49ff8a : 0xffd84a, 2); if (!C.war && g.fx._confetti) g.fx._confetti(cv.x, 3, cv.z, 24, 8); g.audio.play('buy'); }
        return true;
      } };
  },
  // m8: hot kitchen. Heat creeps up on its own; three cold lockers let you dump it.
  ovens(C) {
    const g = C.g, spots = [0, 1, 2].map(() => C.spot(10, 28, g.player)), props = [], col = C.war ? 0x4ad8ff : 0x8fdcff;
    for (const p of spots) {
      const gy = g.levelAt ? g.levelAt(p.x, p.z) : 0, pb = new Builder(C.P), cb = new Builder(C.P), cz = p.z - 1.65;
      pb.cyl(C.war ? 0x262c34 : 0xdff6ff, 1.35, 1.45, 0.09, 12, 0, 0.045, 0);
      if (C.war) {
        cb.cbox(0x2e3540, 1.35, 2.05, 0.9, 0, 1.08, -0.1, 0.06);
        for (const sx of [-0.36, 0.36]) {
          cb.cyl(0x4a5564, 0.24, 0.24, 1.65, 10, sx, 1.08, 0.43);
          cb.gcyl(col, 2.2, 0.25, 0.25, 0.32, 10, sx, 1.15, 0.43);
        }
        cb.gbox(col, 2.0, 0.92, 0.14, 0.06, 0, 1.88, 0.37);
      } else {
        cb.cbox(0xfffbe8, 1.42, 2.15, 0.96, 0, 1.12, -0.1, 0.08);
        cb.cbox(0x9adcf0, 1.22, 1.78, 0.08, 0, 1.08, 0.4, 0.04);
        cb.box(0xc8ccd4, 0.08, 0.36, 0.1, 0.44, 1.1, 0.47);
        for (const hy of [0.55, 1.62]) cb.box(0xc8ccd4, 0.18, 0.06, 0.08, -0.54, hy, 0.45);
        cb.cyl(0x3a4a58, 0.16, 0.16, 0.08, 10, 0, 1.82, 0.45, H);
        cb.gbox(0xbfefff, 1.9, 0.88, 0.22, 0.22, 0, 0.22, 0.63);
      }
      const pad = pb.build(undefined, { shadow: false }), cm = cb.build();
      cm.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
      pad.position.set(p.x, gy, p.z); cm.position.set(p.x, gy, cz);
      g.scene.add(pad, cm);
      const ring = C.marker(p.x, p.z, 3.2, col, 0.38); ring.position.y = gy + 0.06;
      const tag = C.addLabel ? C.addLabel(p.x, p.z, 3.2, 2.75, ['Cold locker · step in to cool off', 'COOLANT BAY · VENT HEAT'], col) : null;
      const rec = { p, pad, cm, ring, tag, vented: false, dead: false };
      if (C.inside(p.x, cz)) {
        C.W.addObstacle({
          x: p.x, z: cz, hx: 0.74, hz: 0.52, h: 2.15, y0: gy, alive: true, hp: 280, sturdy: true, _adopted: true, kind: 'dlocker', mesh: cm, sparks: true,
          colors: C.war ? [0x2e3540, 0x4ad8ff] : [0xfffbe8, 0x9adcf0, 0xc8ccd4], scrap: 10,
          onHit: (d, o2) => {
            if (!rec.vented && o2.hp - d < 170) {
              rec.vented = true;
              g.zones.add({ x: p.x, z: p.z, r: 4.4, t: 7, type: 'cool' });
              g.fx.ring(p.x, p.z, 0.4, 4.4, 0.45, col, 2.2, gy + 0.2);
              g.fx.sparks(p.x, gy + 1.2, cz, 10, col, 7);
              g.floatText(p.x, gy + 2.8, cz, C.war ? 'COOLANT VENTED' : 'Frost burst!', C.war ? 'grim' : 'cozy');
            }
            return false;
          },
          onBreak: () => {
            rec.dead = true; ring.visible = false; if (tag) tag.live = false;
            g.zones.add({ x: p.x, z: p.z, r: 5.5, t: 9, type: 'cool' });
            g.fx.ring(p.x, p.z, 0.5, 5.5, 0.5, col, 2.4, gy + 0.2);
            g.floatText(p.x, gy + 3.0, cz, C.war ? 'CRYO TANK RUPTURED' : 'Freezer burst!', C.war ? 'grim' : 'cozy');
          },
        });
      }
      props.push(rec);
    }
    let t = 0.5;
    return { name: ['Hot Kitchen', 'Reactor Hall'], tip: ['It is hot in here: spice builds on its own. Cold lockers cool you off.', 'Ambient heat rises on its own. Coolant bays shed it.'],
      update(dt) { const pl = g.player; if (pl.alive && pl.heat < pl.heatCap * 0.85) pl.heat += 2.4 * dt; t -= dt; if (t <= 0) { t = 5.6; for (const q of props) if (!q.dead) g.zones.add({ x: q.p.x, z: q.p.z, r: 3.2, t: 6, type: 'cool' }); } return true; },
      dispose() { for (const q of props) { if (q.pad.parent) g.scene.remove(q.pad); if (q.cm.parent) g.scene.remove(q.cm); g.scene.remove(q.ring); C.drop(q.pad); if (q.cm.parent) C.drop(q.cm); C.drop(q.ring); if (q.tag) q.tag.live = false; } } };
  },
  // m9: last orders. Every so often the bell goes: you fire faster, and a few more turn up for it.
  lastorders(C) {
    const g = C.g; let t = 20;
    return { name: ['Last Orders', 'Overclock Window'], tip: ['When the bell rings you serve faster, but more guests rush in.', 'Overclock windows boost fire rate and draw reinforcements.'],
      text() { return C.tx(['Bell in ', 'OVERCLOCK IN ']) + Math.max(0, Math.ceil(t)) + 's'; },
      update(dt) {
        if (g.state !== 'play') return true;
        t -= dt;
        if (t <= 0) {
          t = 24; const pl = g.player; pl.overT = Math.max(pl.overT || 0, 5);
          g.fx.ring(pl.x, pl.z, 0.5, 8, 0.5, C.war ? 0xff7a2a : 0xffd84a, 2.2);
          g.audio.play('warn1', { vol: 0.7 });
          g.banner(['Last orders! Ding ding!', 'OVERCLOCK WINDOW OPEN'], 'good', 1.6, 'fluff');
          const cap = g.director ? g.director.swarmCap : 14, cur = g.director ? g.director.swarm() : 0, n = Math.min(4, Math.max(0, cap - cur));
          if (n > 0) g.spawnGroup([['swarm', n]], { delay: 1.2 });
        }
        return true;
      } };
  },
  // m10: gravity wells drift round the gate and drag in whatever strays near.
  wells(C) {
    const g = C.g, b = C.bounds(); let t = 5, k = 0;
    return { name: ['Garnish Whirls', 'Gravity Wells'], tip: ['Whirls drag in whatever strays near, friend or foe.', 'Gravity wells pull in all frames nearby.'],
      update(dt) { t -= dt; if (t <= 0) { t = 7.5; k++; const a = k * 2.4, R = 24 + (k % 3) * 5; const x = b.cx + Math.sin(a) * R, z = b.cz + Math.cos(a) * R; if (C.inside(x, z)) g.zones.add({ x, z, r: 5.5, t: 5, type: 'pull', dmg: 8, both: true }); } return true; } };
  },
};
