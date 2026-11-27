// Things a level does to you: one-off events mid-mission, standing hazards with rules, and one mechanic unique to each mission.
// Every factory takes the Content helper (C) and returns { update(dt) -> false when finished, dispose?(), text?() }.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { rand, clamp } from '../core/util.js';

const H = Math.PI / 2, TAU = Math.PI * 2;

// ---------------------------------------------------------------------
// models
// ---------------------------------------------------------------------
function truckMesh(P, war) {
  const b = new Builder(P);
  if (war) { b.cbox(P.metalD, 2.2, 1.6, 4.2, 0, 1.3, -0.4, 0.08); b.cbox(P.metal, 2.0, 1.2, 1.4, 0, 1.2, 2.3, 0.08); b.gbox(P.glow, 2, 1.6, 0.3, 0.05, 0, 1.4, 3.02); b.box(P.accent, 2.24, 0.16, 4.2, 0, 2.0, -0.4); for (let i = 0; i < 3; i++) b.cyl(P.metal, 0.3, 0.3, 0.8, 7, -0.6 + i * 0.6, 2.5, -1); }
  else { b.cbox(0xfff2d8, 2.2, 1.7, 4.2, 0, 1.35, -0.4, 0.1); b.cbox(P.cloth1, 2.0, 1.2, 1.4, 0, 1.15, 2.3, 0.12); b.box(0x9ad8ff, 1.7, 0.5, 0.06, 0, 1.4, 3.02); b.box(P.cloth2, 2.24, 0.3, 4.2, 0, 1.0, -0.4); b.torus(0xf2a65a, 0.5, 0.2, 1.13, 1.5, -0.4, 0, H, 0, 10); b.torus(0xff8ab0, 0.5, 0.12, 1.16, 1.5, -0.4, 0, H, 0, 10); }
  for (const x of [-1.05, 1.05]) for (const z of [-1.7, 0.1, 2.2]) b.axle(0x1a1a1e, 0.44, 0.26, 10, x, 0.44, z);
  const m = b.build(); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return m;
}
function floatMesh(P, war, i) {
  const b = new Builder(P);
  if (war) { b.cbox(P.metalD, 2.4, 1.2, 3.6, 0, 0.9, 0, 0.1); b.cbox(P.metal, 1.6, 0.7, 1.6, 0, 1.8, -0.2, 0.08); b.cyl(P.metalD, 0.14, 0.18, 2.2, 6, 0, 2.0, 1.4, H * 0.9); b.gbox(P.glow2, 2, 2.0, 0.14, 0.05, 0, 1.0, 1.82); for (const x of [-1.2, 1.2]) b.box(0x121316, 0.4, 0.7, 3.8, x, 0.36, 0); }
  else { const c = [P.cloth1, P.cloth2, P.cloth3, 0xffd84a, 0xff8ab0][i % 5]; b.cbox(c, 2.4, 0.8, 3.6, 0, 0.7, 0, 0.14); b.box(0xfff6dc, 2.5, 0.12, 3.7, 0, 1.14, 0); for (let k = 0; k < 3; k++) b.cyl(k % 2 ? 0xfff2c8 : 0xffffff, 1.0 - k * 0.26, 1.04 - k * 0.26, 0.6, 12, 0, 1.5 + k * 0.6, 0); b.ball([P.food1, P.food2, P.food3][i % 3], 0.34, 1, 0, 3.4, 0); for (const x of [-1.1, 1.1]) for (const z of [-1.3, 1.3]) b.axle(P.woodD, 0.34, 0.16, 10, x, 0.34, z); for (let k = 0; k < 6; k++) b.cone([P.cloth1, P.cloth3, 0xffd84a][k % 3], 0.12, 0.26, 3, -1.2 + k * 0.48, 1.3, 1.82, Math.PI); }
  const m = b.build(); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return m;
}
function carMesh(P, war) {
  const b = new Builder(P);
  if (war) { b.cbox(P.metalD, 2.4, 2.0, 5.4, 0, 1.5, 0, 0.1); b.gbox(P.glow, 1.8, 0.1, 0.5, 4.6, 1.22, 1.9, 0); b.gbox(P.glow, 1.8, 0.1, 0.5, 4.6, -1.22, 1.9, 0); b.box(P.accent, 2.44, 0.2, 5.4, 0, 0.7, 0); }
  else { b.cbox(P.cloth1, 2.4, 2.0, 5.4, 0, 1.5, 0, 0.16); b.box(0xfff6dc, 2.44, 0.7, 4.8, 0, 1.9, 0); b.box(0x9ad8ff, 2.46, 0.5, 4.2, 0, 1.94, 0); b.box(P.cloth3, 2.5, 0.16, 5.5, 0, 2.56, 0); }
  for (const x of [-1.0, 1.0]) for (const z of [-1.9, 1.9]) b.axle(0x1a1a1e, 0.4, 0.22, 10, x, 0.4, z);
  const m = b.build(); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return m;
}

// Something heavy crosses the level along a line, flattening what is in the way, and may stay where it stops.
function crosser(C, opt) {
  const g = C.g, fx = g.fx, war = C.war;
  const dir = opt.ang ?? C.rng() * TAU, dx = Math.sin(dir), dz = Math.cos(dir), tgt = opt.target, len = opt.len;
  const x0 = tgt.x - dx * len, z0 = tgt.z - dz * len, x1 = opt.through ? tgt.x + dx * len : tgt.x, z1 = opt.through ? tgt.z + dz * len : tgt.z;
  const total = Math.hypot(x1 - x0, z1 - z0);
  const cars = [];
  for (let i = 0; i < opt.n; i++) { const m = opt.mesh(i); m.rotation.y = dir; m.visible = false; g.scene.add(m); cars.push({ m, off: i * opt.gap, done: false }); }
  let warn = opt.warn, u = 0; const hitAt = new Map();
  for (let s = 0; s <= 1.001; s += 1 / Math.max(4, Math.round(total / 6))) fx.telegraph(x0 + (x1 - x0) * s, z0 + (z1 - z0) * s, opt.w, opt.warn, war ? 0xff4030 : 0xffb04a);
  g.audio.play('alarm', { vol: 0.5 });
  const ob = [];
  return {
    update(dt) {
      if (warn > 0) { warn -= dt; if (warn > 0) return true; for (const c of cars) c.m.visible = true; g.audio.play('rumble'); }
      u += opt.speed * dt;
      let live = 0;
      for (const c of cars) {
        if (c.done) continue;
        const d = Math.min(u - c.off, total); if (d < 0) { c.m.visible = false; live++; continue; }
        c.m.visible = true;
        const x = x0 + dx * d, z = z0 + dz * d; c.m.position.set(x, Math.abs(Math.sin(d * 1.3)) * 0.07, z);
        if (Math.random() < dt * 20) fx.dust(x, z, 2, 0.5, 2);
        C.wreck(x, z, opt.w + 0.6, 999);
        for (const t of [...g.enemyTargets, g.player]) {
          if (!t.alive || t.untargetable || t.isBoss || t.static) continue;
          if (Math.hypot(t.x - x, t.z - z) > opt.w + (t.radius || 1)) continue;
          const last = hitAt.get(t) ?? -9; if (g.time - last < 0.9) continue; hitAt.set(t, g.time);
          C.hurt(t, t === g.player ? opt.dmg * 0.35 : opt.dmg, x, z); C.shove(t, -dz * (Math.random() < 0.5 ? 1 : -1) * 3 + dx * 2, dx * (Math.random() < 0.5 ? 1 : -1) * 3 + dz * 2);
        }
        if (d >= total) {
          c.done = true;
          if (opt.through) { g.scene.remove(c.m); C.drop(c.m); }
          else { // it stops here: a wreck to hide behind
            fx.shake(0.5); g.explode(x, z, opt.w + 2.4, opt.dmg, 0, { color: war ? 0xff7a2a : 0xffd84a }); if (Math.hypot(g.player.x - x, g.player.z - z) < opt.w + 2.4) C.hurt(g.player, opt.dmg * 0.3, x, z);
            c.m.rotation.y = dir + rand(-0.5, 0.5); c.m.rotation.z = rand(-0.12, 0.12);
            const hx = Math.abs(dx) > 0.7 ? opt.L : opt.w, hz = Math.abs(dx) > 0.7 ? opt.w : opt.L;
            const o = C.W.addObstacle({ x, z, hx, hz, h: 2.2, alive: true, hp: 420, kind: 'wreck', mesh: c.m, colors: [0x55555c, 0x8a8a92] }); ob.push({ o, m: c.m });
            if (opt.spill) opt.spill(x, z);
          }
        } else live++;
      }
      return live > 0 || opt.keep;
    },
    dispose() { for (const c of cars) if (c.m.parent) g.scene.remove(c.m); },
  };
}

export const EVENTS = {
  // A delivery truck loses it and ploughs in. It leaves cover and a spilled load.
  truck(C) {
    const g = C.g, tgt = C.spot(7, 13, g.player);
    g.banner(['Runaway delivery truck!', 'UNCONTROLLED VEHICLE // INBOUND'], 'warn', 2.2);
    return crosser(C, { target: tgt, len: 46, n: 1, gap: 0, speed: 34, warn: 1.8, w: 1.4, L: 2.4, dmg: 170, mesh: () => truckMesh(C.P, C.war), keep: false,
      spill(x, z) { g.dropScrap(x, z, 45); g.zones.orb(x + 2, z + 1, 'mend'); g.zones.add({ x, z, r: 4.2, t: 9, type: C.war ? 'burn' : 'slow', dmg: 22 }); if (!C.war && g.fx._confetti) g.fx._confetti(x, 2, z, 30, 9); C.say(['Free samples!', 'CARGO SPILLED']); } });
  },
  // The parade (or an armoured column) crosses the whole level and stops for nobody.
  parade(C) {
    const g = C.g, tgt = C.spot(4, 9, g.player);
    g.banner(['Make way for the parade!', 'ARMOURED COLUMN CROSSING'], 'warn', 2.6);
    if (!C.war && g.fx._confetti) g.fx._confetti(tgt.x, 4, tgt.z, 40, 10);
    return crosser(C, { target: tgt, len: 52, n: 5, gap: 7.5, speed: 10, warn: 2.6, w: 1.6, L: 2, dmg: 60, through: true, mesh: (i) => floatMesh(C.P, C.war, i) });
  },
  // The tram jumps its rails. Three cars end up strewn across the level.
  derail(C) {
    const g = C.g, TL = g.world.tramLine;
    let tgt = C.spot(8, 14, g.player);
    if (TL) { const u = Math.max(12, Math.min(TL.len - 12, (g.player.x - TL.ax) * TL.dx + (g.player.z - TL.az) * TL.dz)), side = ((g.player.x - TL.ax) * TL.dz - (g.player.z - TL.az) * TL.dx) >= 0 ? 1 : -1; const q = { x: TL.ax + TL.dx * u + TL.dz * side * 7, z: TL.az + TL.dz * u - TL.dx * side * 7 }; if (g.world.inside(q.x, q.z)) tgt = q; }
    g.banner(['The tram has jumped the rails!', 'TRANSIT DERAILMENT // BRACE'], 'warn', 2.4);
    let n = 0;
    return crosser(C, { target: tgt, len: 50, n: 3, gap: 6.4, speed: 40, warn: 2.0, w: 1.5, L: 2.8, dmg: 220, mesh: () => carMesh(C.P, C.war),
      spill(x, z) { n++; if (C.war) g.zones.add({ x, z, r: 3.4, t: 7, type: 'burn', dmg: 26 }); else g.dropScrap(x, z, 16); if (n === 3) g.zones.orb(x, z + 2.5); } });
  },
  // A downpour (or a coolant main) floods one district: slow going for everyone, but it cools hot frames and puts out fires.
  flood(C) {
    const g = C.g, d = C.district(g.player.x, g.player.z), cx = d ? d.x : g.player.x, cz = d ? d.z : g.player.z, R = d ? clamp(d.r, 11, 18) : 15;
    g.banner(d ? [`Cloudburst over ${d.name}!`, `COOLANT MAIN BREACH // ${d.nameWar || d.name}`] : ['Cloudburst!', 'COOLANT MAIN BREACH'], 'warn', 2.4);
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-H), C.unlit(C.war ? 0x2ee6a0 : 0x6ab8ff, 0.0)); m.position.set(cx, 0.07, cz); m.layers.set(1); g.scene.add(m);
    let t = 24, zap = 3;
    return {
      update(dt) {
        t -= dt; const k = clamp(Math.min((24 - t) / 3, t / 3), 0, 1); m.scale.setScalar(R * (0.4 + 0.6 * k)); m.material.opacity = 0.26 * k;
        const r = R * (0.4 + 0.6 * k), pl = g.player;
        if (Math.random() < dt * 14) { const a = rand(TAU), q = Math.sqrt(Math.random()) * r; g.fx.ring(cx + Math.cos(a) * q, cz + Math.sin(a) * q, 0.1, 0.9, 0.5, C.war ? 0x8dffc8 : 0xffffff, 1, 0.09); }
        if (pl.alive && Math.hypot(pl.x - cx, pl.z - cz) < r) { pl.slowT = Math.max(pl.slowT || 0, 0.25); pl.heat = Math.max(0, pl.heat - 22 * dt); }
        for (const e of g.enemies) if (e.alive && Math.hypot(e.x - cx, e.z - cz) < r) { e.slowT = Math.max(e.slowT || 0, 0.3); if (e.burnT > 0) e.burnT = 0; }
        if (C.war) { zap -= dt; if (zap <= 0) { zap = 3.5; g.fx.ring(cx, cz, 0.5, r, 0.4, 0x8dffc8, 2.4, 0.2); g.audio.play('glitch', { vol: 0.3 }); for (const e of g.enemies) if (e.alive && !e.isBoss && !e.static && Math.hypot(e.x - cx, e.z - cz) < r) e.stunT = Math.max(e.stunT || 0, 0.5); if (pl.alive && Math.hypot(pl.x - cx, pl.z - cz) < r) C.hurt(pl, 14, cx, cz); } }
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
      const o = C.W.addObstacle({ x: p.x, z: p.z, hx: 0.9, hz: 0.9, h: 1.2, alive: true });
      hubs.push({ x: p.x, z: p.z, a: C.rng() * TAU, t: i * 2, m, bar, o, sp: (i ? -1 : 1) * 0.75 });
    }
    return {
      update(dt) {
        for (const h of hubs) {
          h.t += dt; h.a += h.sp * dt; const cyc = h.t % 7, onK = cyc < 4, warn = cyc > 6;
          h.bar.rotation.y = h.a; h.bar.material.opacity = onK ? 0.34 : warn ? 0.18 + 0.12 * Math.sin(h.t * 30) : 0.05;
          if (!onK) continue;
          const dx = Math.sin(h.a), dz = Math.cos(h.a);
          if (Math.random() < dt * 40) { const q = rand(1, 9.8); if (C.war) g.fx.fire(h.x + dx * q, 0.8, h.z + dz * q, 1, 0.5); else g.fx.smoke(h.x + dx * q, 0.8, h.z + dz * q, 1, 0.6, 0xffffff); }
          for (const t of [g.player, ...g.enemies]) {
            if (!t.alive || t.isBoss) continue; const rx = t.x - h.x, rz = t.z - h.z, u = rx * dx + rz * dz; if (u < 0.8 || u > 10) continue;
            if (Math.abs(rx * dz - rz * dx) < 0.8 + (t.radius || 1) * 0.5) { if (t === g.player) { C.hurt(t, 34 * dt, h.x, h.z); t.heat = Math.min(t.heatCap, t.heat + 26 * dt); } else { t.takeDamage(60 * dt, { kind: 'burn' }); t._acc = (t._acc || 0) + 60 * dt; } }
          }
        }
        return true;
      },
      dispose() { for (const h of hubs) { g.scene.remove(h.m); g.scene.remove(h.bar); C.drop(h.m); C.drop(h.bar); } },
    };
  },
  // The tide: a sheet of water that comes in and goes out on a 26 second cycle. Slow and slippery while it is in.
  tide(C) {
    const g = C.g, b = C.bounds(), ang = C.rng() * TAU, R0 = Math.min(b.hx, b.hz);
    const cx = b.cx + Math.sin(ang) * R0 * 0.95, cz = b.cz + Math.cos(ang) * R0 * 0.95;
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-H), C.unlit(C.war ? 0x1a3a3a : 0x7ac8f0, 0.3)); m.position.set(cx, 0.065, cz); m.layers.set(1); g.scene.add(m);
    let t = 6, said = -1;
    return {
      text() { const ph = (t % 26) / 26; return C.tx(ph < 0.5 ? ['Tide coming in', 'RUNOFF RISING'] : ['Tide going out', 'RUNOFF FALLING']); },
      update(dt) {
        t += dt; const k = 0.5 - 0.5 * Math.cos((t / 26) * TAU), r = R0 * (0.35 + 0.75 * k); m.scale.setScalar(r);
        const ph = Math.floor(t / 13); if (ph !== said && k > 0.1) { said = ph; }
        const pl = g.player; g.env.tideGrip = 1;
        if (pl.alive && Math.hypot(pl.x - cx, pl.z - cz) < r) { pl.slowT = Math.max(pl.slowT || 0, 0.2); g.env.tideGrip = 0.4; pl.heat = Math.max(0, pl.heat - 8 * dt); }
        for (const e of g.enemies) if (e.alive && !(e.def && e.def.fly) && Math.hypot(e.x - cx, e.z - cz) < r) e.slowT = Math.max(e.slowT || 0, 0.3);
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
        if (next < 3 && !warned) { warned = true; g.banner(['Tram in three... mind the rails!', 'TRANSIT IN 3 // CLEAR THE LINE'], 'warn', 1.6); g.audio.play('alarm', { vol: 0.35 }); }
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
    return { name: ['Sprinklers', 'Coolant Mist'], tip: ['Sprinklers pop up near the fight: stand in the spray to cool off.', 'Coolant mist vents near contact: stand in it to shed heat.'],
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
  // m4: serving trolleys roll back and forth. Moving cover.
  trolleys(C) {
    const g = C.g, list = [];
    for (let i = 0; i < 3; i++) {
      const p = C.spot(9, 24, g.player), b = new Builder(C.P), ax = i % 2 === 0;
      if (C.war) { b.cbox(C.P.metalD, 3.2, 1.7, 1.2, 0, 1.0, 0, 0.08); b.gbox(C.P.glow2, 2, 2.4, 0.2, 0.05, 0, 1.2, 0.62); } else { b.cbox(C.P.wood, 3.2, 0.3, 1.2, 0, 0.7, 0, 0.06); b.cbox(C.P.cloth2, 3.3, 0.9, 1.3, 0, 1.3, 0, 0.08); for (let k = 0; k < 5; k++) b.ball([C.P.food1, C.P.food2, C.P.food3][k % 3], 0.3, 0, -1.2 + k * 0.6, 1.95, 0); }
      for (const x of [-1.2, 1.2]) for (const z of [-0.6, 0.6]) b.axle(0x1a1a1e, 0.34, 0.14, 8, x, 0.34, z);
      const m = b.build(); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); m.rotation.y = ax ? 0 : H; g.scene.add(m);
      const o = C.W.addObstacle({ x: p.x, z: p.z, hx: ax ? 1.65 : 0.65, hz: ax ? 0.65 : 1.65, h: 1.9, alive: true, hp: 500, kind: 'trolley', mesh: m, colors: [0x8a6a4a, 0xd8c8a8] });
      list.push({ o, m, x0: p.x, z0: p.z, ax, ph: i * 2.1 });
    }
    let t = 0, nav = 0;
    return { name: ['Serving Trolleys', 'Shuttle Carts'], tip: ['Trolleys roll back and forth: cover that moves.', 'Shuttle carts cycle: moving cover.'],
      update(dt) { t += dt; for (const q of list) { if (!q.o.alive) continue; const d = Math.sin(t * 0.8 + q.ph) * 7; q.o.x = q.x0 + (q.ax ? d : 0); q.o.z = q.z0 + (q.ax ? 0 : d); q.m.position.set(q.o.x, 0, q.o.z); } nav -= dt; if (nav <= 0 && C.W.rebuildNav) { nav = 0.5; C.W.rebuildNav(); } return true; },
      dispose() { for (const q of list) if (q.o.alive && q.m.parent) g.scene.remove(q.m); } };
  },
  // m5: stage spotlights drift around. Fight inside one and you fire faster.
  spotlights(C) {
    const g = C.g, b = C.bounds(), list = [];
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(4, 32).rotateX(-H), C.unlit(C.war ? 0xff4030 : 0xfff2b0, 0.2, true)); m.layers.set(1); g.scene.add(m); list.push({ m, ph: i * 2.1, R: 14 + i * 5 }); }
    let t = 0;
    return { name: ['Spotlights', 'Targeting Beams'], tip: ['Fight inside a spotlight and you serve faster.', 'Hold inside a targeting beam for faster fire.'],
      update(dt) { t += dt; const pl = g.player; for (const s of list) { const x = b.cx + Math.sin(t * 0.21 + s.ph) * s.R, z = b.cz + Math.cos(t * 0.17 + s.ph * 1.7) * s.R * 0.8; s.m.position.set(x, 0.07, z); if (pl.alive && Math.hypot(pl.x - x, pl.z - z) < 4) pl.overT = Math.max(pl.overT || 0, 0.3); } return true; },
      dispose() { for (const s of list) { g.scene.remove(s.m); C.drop(s.m); } } };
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
    const g = C.g, spots = [0, 1, 2].map(() => C.spot(10, 28, g.player)); let t = 0.5;
    return { name: ['Hot Kitchen', 'Reactor Hall'], tip: ['It is hot in here: spice builds on its own. Cold lockers cool you off.', 'Ambient heat rises on its own. Coolant bays shed it.'],
      update(dt) { const pl = g.player; if (pl.alive && pl.heat < pl.heatCap * 0.85) pl.heat += 2.4 * dt; t -= dt; if (t <= 0) { t = 5.6; for (const p of spots) g.zones.add({ x: p.x, z: p.z, r: 3.2, t: 6, type: 'cool' }); } return true; } };
  },
  // m9: last orders. Every so often the bell goes: you fire faster, and a few more turn up for it.
  lastorders(C) {
    const g = C.g; let t = 20;
    return { name: ['Last Orders', 'Overclock Window'], tip: ['When the bell rings you serve faster, but more guests rush in.', 'Overclock windows boost fire rate and draw reinforcements.'],
      text() { return C.tx(['Bell in ', 'OVERCLOCK IN ']) + Math.max(0, Math.ceil(t)) + 's'; },
      update(dt) { if (g.state !== 'play') return true; t -= dt; if (t <= 0) { t = 24; const pl = g.player; pl.overT = Math.max(pl.overT || 0, 5); g.fx.ring(pl.x, pl.z, 0.5, 8, 0.5, C.war ? 0xff7a2a : 0xffd84a, 2.2); g.audio.play('alarm', { vol: 0.4 }); g.banner(['Last orders! Ding ding!', 'OVERCLOCK WINDOW OPEN'], 'good', 1.6); g.spawnGroup([['swarm', 4]], { delay: 1.2 }); } return true; } };
  },
  // m10: gravity wells drift round the gate and drag in whatever strays near.
  wells(C) {
    const g = C.g, b = C.bounds(); let t = 5, k = 0;
    return { name: ['Garnish Whirls', 'Gravity Wells'], tip: ['Whirls drag in whatever strays near, friend or foe.', 'Gravity wells pull in all frames nearby.'],
      update(dt) { t -= dt; if (t <= 0) { t = 7.5; k++; const a = k * 2.4, R = 24 + (k % 3) * 5; const x = b.cx + Math.sin(a) * R, z = b.cz + Math.cos(a) * R; if (C.inside(x, z)) g.zones.add({ x, z, r: 5.5, t: 5, type: 'pull', dmg: 8, both: true }); } return true; } };
  },
};
