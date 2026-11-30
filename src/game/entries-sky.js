// @ts-check
// Entrances from above (entries.js is the registry; the numbers are in data/entries.js).
//   pod       the default: a packed frame comes down in a pod, lands with dust and a thud and unfolds, like the player's own
//             drop. By weight: small machines in fast single pods, frames in the standard pod, heavies and elites in a slow,
//             twice-ringed pod that craters. A group lands in formation, front row first.
//   dropship  a craft crosses the view with its shadow under it and lets its pods go along its path. It can be shot down:
//             what it still carries is scattered and arrives hurt and dazed.
//   rappel    a craft hovers and its load slides down lines, one after another. Shot down, the lines go with it.
//   chute     a slow descent: hampers under balloons in the market, grav-chutes in the war. Each can be popped in the air.
//   shell     small machines are lobbed in inside a shell that cracks open where it lands (or from whoever called them).
//   swoop     flyers come in from the edge on a banking pass.
// The craft, their lines and the canopies are made once per mission behind the loading screen (setup) and reused.
import * as THREE from 'three';
import { registerEntry, tierOf } from './entries.js';
import { ENTRY, ENTRY_TEXT } from '../data/entries.js';
import { Builder } from '../gfx/build.js';
import { report } from '../core/report.js';
import { rand, smooth, clamp } from '../core/util.js';
import { control } from './control.js';
import { impact } from './drops.js';

const hyp = Math.hypot, H2 = Math.PI / 2;
const SHADOW_GEO = new THREE.CircleGeometry(1, 20).rotateX(-H2), SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
const LINE_GEO = new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, -0.5, 0), LINE_MAT = [new THREE.MeshBasicMaterial({ color: 0xff6f91, toneMapped: false }), new THREE.MeshBasicMaterial({ color: 0xff78dc, toneMapped: false })];
const ORDER = { front: 0, ranged: 1, swarm: 1, support: 2 };
const frontFirst = (units) => units.slice().sort((a, b) => (ORDER[a.role] ?? 1) - (ORDER[b.role] ?? 1));

// ---------------------------------------------------------------------------------------------------- props, made at set-up
function shipModel(war) {
  const b = new Builder();
  if (war) {
    // VTOL assault dropship: chined armoured hull, stepped flight deck, gull-wing tilt-nacelles, V-tail, chin FLIR & belly bay
    const hull = 0x565d6a, mid = 0x3d424c, dark = 0x1b1e24, chr = 0x8a92a0, pink = 0xff78dc, haz = 0xffd020;
    b.cbox(hull, 2.56, 1.08, 4.9, 0, 0, -0.1, 0.14);
    b.tbox(hull, 2.42, 1.45, 0.96, 0.48, 0.72, 0, -0.04, 3.0, H2, 0, 0, 0, -0.16);
    b.tbox(mid, 1.92, 0.58, 2.15, 0.76, 0.78, 0, 0.74, 0.95, 0, 0, 0, 0, -0.14);
    b.gbox(0xff5a36, 2.1, 1.24, 0.18, 0.08, 0, 0.76, 1.98, -0.22);
    b.box(dark, 0.08, 0.22, 0.1, 0, 0.76, 2.0, -0.22);
    b.tbox(mid, 1.64, 1.25, 0.88, 0.62, 0.76, 0, 0.1, -3.05, -H2, 0, 0, 0, 0.14);
    b.ball(dark, 0.28, 1, 0, -0.52, 2.85);
    b.gball(0xff4030, 2.4, 0.11, 0, 0, -0.56, 3.08);
    b.gbox(pink, 1.7, 0.14, 0.08, 3.4, 0, 0.58, -0.8);
    b.cyl(chr, 0.035, 0.05, 1.15, 5, -0.55, 1.28, -0.35);
    b.gball(pink, 2.4, 0.09, 0, -0.55, 1.88, -0.35);
    for (const s of [-1, 1]) {
      // Gull-wing stub + tilt turbofan nacelle + intake ring + afterburner
      b.cbox(hull, 1.56, 0.2, 1.42, s * 1.88, 0.24, -0.38, 0.04, 0, 0, s * -0.08);
      b.cbox(mid, 0.78, 0.74, 2.36, s * 2.68, 0.16, -0.42, 0.1);
      b.cyl(dark, 0.52, 0.58, 2.44, 10, s * 2.68, 0.16, -0.42, H2);
      b.torus(chr, 0.54, 0.045, s * 2.68, 0.16, 0.78, 0, 0, 0, 10);
      b.cone(mid, 0.2, 0.34, 8, s * 2.68, 0.16, 0.92, H2);
      b.gcyl(pink, 2.0, 0.42, 0.42, 0.12, 10, s * 2.68, 0.16, -1.68, H2);
      b.gball(s < 0 ? 0xff4030 : 0x4ae88a, 2.2, 0.09, 0, s * 3.12, 0.22, -0.42);
      // Canted V-tail stabilizer + side troop bay door & hazard stripe
      b.tbox(mid, 0.14, 1.32, 1.18, 0.6, 0.58, s * 0.78, 0.86, -3.12, 0, 0, s * -0.34, 0, -0.2);
      b.cbox(mid, 0.08, 0.68, 1.65, s * 1.3, -0.04, -0.25, 0.02);
      b.gbox(haz, 1.5, 0.08, 0.1, 1.35, s * 1.32, 0.34, 1.15);
      for (let k = 0; k < 4; k++) b.box(k % 2 ? dark : haz, 0.07, 0.14, 0.24, s * 1.31, -0.42, -0.8 + k * 0.36);
    }
    // Recessed glowing drop-bay & hydraulic clamps underneath
    b.cbox(dark, 1.74, 0.16, 3.24, 0, -0.54, -0.2, 0.03);
    b.gbox(0xff4030, 1.9, 1.44, 0.06, 2.88, 0, -0.61, -0.2);
    for (const z of [-1.35, 0, 1.05]) b.box(mid, 1.68, 0.08, 0.12, 0, -0.62, z);
  } else {
    // Festive delivery dirigible: gored envelope, mooring cone, cruciform fins, twin outrigger props & mahogany gondola
    const envA = 0xff8ab0, envB = 0xfff4e0, gold = 0xffd84a, wood = 0xb87c44, woodD = 0x7e4e28, red = 0xd8442f;
    b.ball(envA, 1.72, 2, 0, 2.02, 0, 1.02, 0.84, 1.82);
    for (let i = 0; i < 5; i++) b.torus(i % 2 ? envB : gold, 1.54 - Math.abs(i - 2) * 0.22, 0.065, 0, 2.02, -1.9 + i * 0.95, 0, 0, 0, 14);
    b.cone(gold, 0.48, 0.72, 10, 0, 2.02, 3.28, H2);
    b.cyl(woodD, 0.04, 0.05, 0.7, 6, 0, 2.02, 3.72, H2);
    for (let i = 0; i < 4; i++) {
      const a = i * H2 + 0.785;
      b.tbox(i % 2 ? red : gold, 0.1, 1.18, 1.24, 1, 0.36, Math.cos(a) * 0.78, 2.02 + Math.sin(a) * 0.78, -2.85, 0, 0, a - H2, 0, -0.32);
    }
    // Boat-tailed gondola cabin, windows, awning, rigging cables & outrigger prop pods
    b.cbox(wood, 1.64, 0.82, 2.64, 0, -0.34, 0, 0.12);
    b.tbox(wood, 1.54, 0.66, 0.76, 0.42, 0.78, 0, -0.32, 1.62, H2, 0, 0, 0, -0.08);
    b.cbox(envB, 1.78, 0.14, 2.78, 0, 0.1, 0, 0.04);
    b.box(0x9ad8ff, 1.32, 0.32, 0.06, 0, -0.14, 1.82, -0.18);
    for (const s of [-1, 1]) {
      for (const z of [-0.75, 0, 0.75]) b.torus(gold, 0.16, 0.035, s * 0.83, -0.26, z, 0, H2, 0, 8);
      for (const q of [-1.05, 0, 1.05]) b.cyl(woodD, 0.035, 0.035, 1.38, 5, s * 0.72, 0.76, q);
      b.box(woodD, 0.72, 0.08, 0.12, s * 1.14, -0.18, -0.35);
      b.cyl(envB, 0.24, 0.2, 0.74, 10, s * 1.52, -0.18, -0.35, H2);
      b.cone(red, 0.14, 0.22, 8, s * 1.52, -0.18, 0.12, H2);
      for (let rb = 0; rb < 3; rb++) b.box(woodD, 0.78, 0.04, 0.09, s * 1.52, -0.18, 0.16, 0, 0, rb * 1.05);
      for (let k = 0; k < 5; k++) b.cone([envA, gold, 0x9ad8ff][k % 3], 0.14, 0.28, 4, s * 0.86, 0.02, -0.96 + k * 0.48, Math.PI);
    }
    b.gbox(0xffe9a0, 1.5, 1.24, 0.07, 1.96, 0, -0.78, 0);
  }
  const o = b.build(); o.traverse((/** @type {any} */ m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; } });
  return o;
}
function canopyModel(war) {
  const b = new Builder();
  if (war) {
    // Grav-chute rig: armored repulsor ring, 4 radial thruster nozzles, central telemetry core & 4 angled suspension struts
    b.torus(0x474c56, 1.26, 0.11, 0, 1.62, 0, H2, 0, 0, 14);
    b.torus(0x23262e, 0.72, 0.06, 0, 1.66, 0, H2, 0, 0, 10);
    b.gcyl(0xff78dc, 1.7, 1.06, 1.06, 0.055, 12, 0, 1.6, 0);
    b.cyl(0x3a3e46, 0.34, 0.4, 0.24, 8, 0, 1.74, 0);
    b.gball(0xffd020, 2.0, 0.16, 1, 0, 1.94, 0);
    for (let i = 0; i < 4; i++) {
      const a = i * H2 + 0.4, cx = Math.cos(a), cz = Math.sin(a);
      b.cbox(0x3a3e46, 0.28, 0.24, 0.36, cx * 1.28, 1.64, cz * 1.28, 0.04, 0, -a, 0);
      b.gcyl(0x4ad8ff, 2.0, 0.11, 0.11, 0.06, 8, cx * 1.28, 1.49, cz * 1.28);
      b.box(0x8a92a0, 0.92, 0.05, 0.06, cx * 0.82, 1.65, cz * 0.82, 0, -a, 0);
      b.cyl(0x9aa2b0, 0.028, 0.028, 1.75, 4, cx * 0.56, 0.82, cz * 0.56, cz * -0.18, 0, cx * 0.18);
    }
  } else {
    // Festive balloon cluster: gored main balloon with equatorial band, 2 accent balloons, wicker collar & 4 cords
    b.ball(0xff8ab0, 1.14, 2, 0, 2.74, 0, 1, 1.14, 1);
    b.torus(0xffd84a, 1.12, 0.05, 0, 2.74, 0, H2, 0, 0, 14);
    for (let i = 0; i < 3; i++) b.torus(0xfff4e0, 1.14, 0.032, 0, 2.74, 0, 0, (i / 3) * Math.PI, 0, 14);
    b.cone(0xd8442f, 0.22, 0.28, 8, 0, 1.48, 0, Math.PI);
    b.ball(0x9ad8ff, 0.46, 1, 0.92, 2.25, 0.32, 1, 1.15, 1);
    b.ball(0xffd84a, 0.42, 1, -0.88, 2.32, -0.28, 1, 1.15, 1);
    b.torus(0xc48a52, 0.42, 0.04, 0, 1.38, 0, H2, 0, 0, 10);
    for (let i = 0; i < 4; i++) {
      const a = i * H2 + 0.4;
      b.cyl(0xfff6dc, 0.024, 0.024, 1.46, 4, Math.cos(a) * 0.4, 0.72, Math.sin(a) * 0.4);
    }
  }
  const o = b.build(); o.traverse((/** @type {any} */ m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; } });
  return o;
}
function buildSky(game) {
  if (game._sky) return;
  const war = !!game.horror, sc = game.scene, K = { ships: /** @type {any[]} */ ([]), canopies: /** @type {any[]} */ ([]), war };
  for (let i = 0; i < 2; i++) {
    const root = new THREE.Group(); root.add(shipModel(war)); root.visible = false; sc.add(root);
    const shadow = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT); shadow.visible = false; shadow.layers.set(1); sc.add(shadow);
    const lines = []; for (let k = 0; k < ENTRY.rappel.lines; k++) { const l = new THREE.Mesh(LINE_GEO, LINE_MAT[war ? 1 : 0]); l.visible = false; l.castShadow = false; l.frustumCulled = false; sc.add(l); lines.push(l); }
    K.ships.push({ root, shadow, lines, busy: false, x: 0, y: 0, z: 0 });
    // craft in passing, not part of the level: nothing stands on them and they hold nothing up (tests/supports.browser.mjs and destruct.js skip these)
    for (const o of [root, shadow, ...lines]) { o.userData.keepOutside = true; o.userData.dyn = true; }
  }
  for (let i = 0; i < 6; i++) { const o = canopyModel(war); o.visible = false; o.userData.keepOutside = true; o.userData.dyn = true; sc.add(o); K.canopies.push({ o, busy: false }); }
  game._sky = K;
}
function freeSky(game) {
  const K = game._sky; if (!K) return; const sc = game.scene;
  const drop = (o) => { sc.remove(o); o.traverse((m) => { if (m.isMesh && m.geometry && m.geometry !== LINE_GEO && m.geometry !== SHADOW_GEO) m.geometry.dispose(); }); };
  for (const s of K.ships) { drop(s.root); sc.remove(s.shadow); for (const l of s.lines) sc.remove(l); }
  for (const c of K.canopies) drop(c.o);
  game._sky = null;
}
const takeShip = (g) => { const K = g._sky, s = K && K.ships.find((q) => !q.busy); if (s) { s.busy = true; s.root.rotation.set(0, 0, 0); } return s || null; };
const hasShip = (g) => !!(g._sky && g._sky.ships.some((q) => !q.busy));
function putShip(s) { s.busy = false; s.root.visible = false; s.shadow.visible = false; for (const l of s.lines) l.visible = false; }
function poseShip(g, s, x, y, z, yaw, gy) { s.x = x; s.y = y; s.z = z; s.root.position.set(x, gy + y, z); s.root.rotation.y = yaw; s.root.visible = true; const k = ENTRY.ship.shadow * clamp(1.25 - y / 40, 0.6, 1.2); s.shadow.position.set(x, gy + 0.07, z); s.shadow.scale.set(k * 0.8, 1, k * 1.5); s.shadow.rotation.y = yaw; s.shadow.visible = true; }
const groundAt = (g, x, z) => { const w = g.world; return (w && w.heightAt ? w.heightAt(x, z) || 0 : 0); };
const craftSeen = (P) => (P.seen ? (P.sy < 0.2 ? 1 : 0.3) : 0.5); // a craft hangs high over its site: on this camera that is up the screen, so a site in the lower two thirds keeps it in the picture
// a craft that has been shot comes down where it is; true once it has hit
function crash(g, D, dt) {
  const s = D.ship; D.vy = (D.vy || 0) - 24 * dt; s.y += D.vy * dt; s.x += D.dx * D.speed * 0.45 * dt; s.z += D.dz * D.speed * 0.45 * dt;
  s.root.rotation.z += dt * 2.2; s.root.rotation.x += dt * 0.7; s.root.position.set(s.x, D.gy + Math.max(0.4, s.y), s.z); s.shadow.position.set(s.x, D.gy + 0.07, s.z);
  D.puff = (D.puff || 0) - dt; if (D.puff <= 0) { D.puff = 0.07; if (g.horror) { g.fx.smoke(s.x, D.gy + s.y, s.z, 1, 0.7); g.fx.sparks(s.x, D.gy + s.y, s.z, 2, 0xffb060, 6); } else g.fx._confetti(s.x, D.gy + s.y, s.z, 3, 5); }
  if (s.y > 0.5) return false;
  impact(g, s.x, s.z, 1.9, { heavy: true, wreck: 80 }); if (g.horror) g.fx.sparks(s.x, D.gy + 1, s.z, 16, 0xffd27a, 11); else g.fx._confetti(s.x, D.gy + 1.4, s.z, 18, 8);
  g.audio.playAt('podLand', s.x, s.z, { vol: 0.9, pitch: 0.7 });
  return true;
}
// what a downed craft still carried: scattered round where it was, hurt and dazed
function scatter(seq, ctx, D, list) {
  const S = ENTRY.ship, g = ctx.g, s = D.ship; let i = 0;
  ctx.say(ENTRY_TEXT.shot.say, s.x, s.z); g.entries.stats.shot++;
  for (const q of list) {
    const u = q.u || q; if (u.state !== 'wait') continue;
    const a = rand(6.283), r = rand(S.scatter[0], S.scatter[1]), p = ctx.spot(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, 0, 2);
    ctx.release(u, p.x, p.z, { how: 'pod', from: { x: s.x, z: s.z, y: Math.max(3, s.y) }, fall: 0.85, delay: 0.9 + (i++) * 0.12, hurt: S.hurt, stun: S.stun, tier: u.small ? 'light' : 'frame' });
  }
}

// ---------------------------------------------------------------------------------------------------- the pod (default)
registerEntry({
  id: 'pod', near: true, staple: true,
  fits: (P) => (P.indoor || P.under ? 0.12 : 0.35 + 0.65 * P.open), // the sky wants open ground
  plan(group, site, ctx) {
    const P = ENTRY.pod, form = group.opts.form;
    let slots = null; if (form) { try { slots = form(group.units, site.x, site.z); } catch (e) { report('entries:form', e); } }
    if (!slots || !slots.length) slots = ctx.slots(group.units, site.x, site.z);
    const heavy = group.heavy > 0, light = group.small === group.n, lead = ctx.lead * (heavy ? P.heavy.lead : light ? P.light.lead : 1);
    const steps = []; let i = 0, row = 0;
    for (const q of slots) {
      if ((q.row || 0) !== row) { row = q.row || 0; i += 1.5; } // a beat between the rows: the front lands, then what stands behind it
      const at = lead + i * ctx.stagger * (q.shared ? 0.25 : 1); i += q.shared ? 0.25 : 1;
      steps.push({ at: 0, run: (c) => c.release(q.u, q.x, q.z, { how: 'pod', delay: at, shared: q.shared }) });
    }
    return { steps, marks: [], lead, text: heavy && !group.near ? ENTRY_TEXT.heavy : null };
  },
});

// ---------------------------------------------------------------------------------------------------- dropship pass
registerEntry({
  id: 'dropship', cost: 1.2,
  setup(game) { buildSky(game); }, dispose(game) { freeSky(game); },
  fits(P, group, g) { const n = group.n - group.roles.swarm; if (P.indoor || P.under || P.open < 0.55 || n < 2 || !hasShip(g)) return 0; return (0.5 + 0.5 * P.open) * (n >= 3 ? 1 : 0.55) * craftSeen(P); },
  plan(group, site, ctx) {
    const g = ctx.g, S = ENTRY.ship, ship = takeShip(g); if (!ship) return null;
    const pl = g.player, gap = ENTRY.pod.gap, a = Math.atan2(pl.x - site.x, pl.z - site.z) + H2 * (Math.random() < 0.5 ? 1 : -1) + rand(-0.3, 0.3), dx = Math.sin(a), dz = Math.cos(a); // it crosses the view, it does not come at the player
    const units = frontFirst(group.units); let nP = 0, cn = 0; for (const u of units) { if (u.swarm) { if (cn % ENTRY.pod.swarmPer === 0) nP++; cn++; } else nP++; }
    const x0 = site.x - dx * (nP - 1) / 2 * gap, z0 = site.z - dz * (nP - 1) / 2 * gap, pts = [], marks = []; let k = 0, cl = null; cn = 0;
    for (const u of units) {
      if (u.swarm && cl && cn < ENTRY.pod.swarmPer) { pts.push({ u, c: cl, k: cl.k, shared: true, ox: rand(-0.7, 0.7), oz: rand(-0.7, 0.7) }); cn++; continue; }
      const p = ctx.spot(x0 + dx * k * gap, z0 + dz * k * gap, 0, 1.2), q = { u, x: p.x, z: p.z, k, shared: false }; pts.push(q); if (u.swarm) { cl = q; cn = 1; } else cl = null;
      marks.push({ x: p.x, z: p.z, r: (u.def.radius || 1) + 0.5, after: k * S.every + S.podFall }); k++;
    }
    pts.sort((p, q) => p.k - q.k);
    ctx.seq.data = { ship, a, dx, dz, pts, speed: gap / S.every, gap, x0, z0, i: 0, kMax: nP - 1, state: 'in', gy: groundAt(g, site.x, site.z), lz: 0 };
    return { steps: [], marks };
  },
  tick(seq, dt, ctx) {
    const D = seq.data, S = ENTRY.ship, g = ctx.g, ship = D.ship; if (!ship || D.state === 'gone') return;
    if (D.state === 'down') { if (crash(g, D, dt)) { putShip(ship); D.state = 'gone'; } return; }
    const along = (seq.t - seq.lead) * D.speed; // 0 as it passes over the first mark
    if (along < -S.run / 2) return;
    if (D.state === 'in') { D.state = 'pass'; g.audio.play('rumble', { vol: 0.55, pitch: ctx.war ? 0.8 : 1.3 }); g.audio.play('vent', { vol: 0.4, pitch: 0.5 }); D.tg = ctx.target({ x: 0, z: 0, y: S.height, radius: S.radius, hp: S.hp, onDown: () => { D.state = 'down'; D.vy = 0; scatter(seq, ctx, D, D.pts.slice(D.i)); D.i = D.pts.length; } }); }
    const x = D.x0 + D.dx * along, z = D.z0 + D.dz * along;
    poseShip(g, ship, x, S.height + Math.sin(seq.t * 2.1) * 0.25, z, D.a, D.gy); ship.root.rotation.z = Math.sin(seq.t * 1.3) * 0.05;
    if (D.tg) { D.tg.x = x; D.tg.z = z; D.tg.y = D.gy + S.height; }
    const pl = g.player;
    while (D.i < D.pts.length && along >= D.pts[D.i].k * D.gap) {
      const q = D.pts[D.i++]; if (q.u.state !== 'wait') continue;
      if (!q.shared && D.lz < 3 && hyp(pl.x - q.x, pl.z - q.z) < ENTRY.lz.hold) { // the player is holding this landing zone: the pod is carried on past the end of the line and lands off balance
        D.lz++; D.kMax++; q.k = D.kMax; const p = ctx.spot(D.x0 + D.dx * q.k * D.gap, D.z0 + D.dz * q.k * D.gap, 0, 1.5); q.x = p.x; q.z = p.z; q.stun = ENTRY.lz.stun;
        ctx.mark(q.x, q.z, (q.u.def.radius || 1) + 0.5, Math.max(0.8, (q.k * D.gap - along) / D.speed + S.podFall)); if (D.lz === 1) ctx.say(ENTRY_TEXT.lz.say); g.entries.stats.lz++;
        const fol = D.pts.filter((o) => o.c === q); D.pts = D.pts.filter((o) => o.c !== q); D.pts.push(q); for (const o of fol) { o.k = q.k; D.pts.push(o); } continue; // (the small bots that share its pod go with it)
      }
      const c = q.c || q;
      ctx.release(q.u, c.x + (q.ox || 0), c.z + (q.oz || 0), { how: 'pod', from: { x, z, y: S.height - 1 }, fall: S.podFall, delay: S.podFall + 0.06, shared: q.shared, quiet: true, stun: c.stun });
      if (!q.shared) { g.audio.playAt('podClamp', x, z, { vol: 0.5, pitch: 1.2 }); if (ctx.war) g.fx.sparks(x, D.gy + S.height - 1, z, 4, 0xffd27a, 5); else g.fx._confetti(x, D.gy + S.height - 1, z, 4, 4); }
    }
    if (along > D.kMax * D.gap + S.run / 2) { putShip(ship); D.state = 'gone'; }
  },
  busy: (seq) => seq.data.state !== 'gone',
  end(seq) { const D = seq.data; if (D.ship && D.state !== 'gone') { putShip(D.ship); D.state = 'gone'; } },
});

// ---------------------------------------------------------------------------------------------------- rappel
registerEntry({
  id: 'rappel', cost: 1.2,
  // high ground first when the group is mostly a back line: the tops of decks and bridges near the fight
  sites(g, group) {
    if (group.roles.ranged * 2 < group.n || !g.structs || !g.structs.decks) return null;
    const pl = g.player, out = [];
    for (const d of g.structs.decks) { if (d.dead || !(d.y > 1.5)) continue; const q = hyp(d.x - pl.x, d.z - pl.z); if (q > ENTRY.minDist && q < ENTRY.maxDist && out.length < 4) out.push({ x: d.x, z: d.z, deck: d }); }
    return out.length ? out : null;
  },
  fits(P, group, g) { if (group.heavy || group.roles.swarm || group.n > ENTRY.rappel.lines * 2 || P.indoor || P.under || !hasShip(g)) return 0; return (P.open > 0.4 ? 0.75 : 0.3) * (P.high > 1.5 ? 1.5 : 1) * (group.roles.ranged ? 1.15 : 1) * craftSeen(P); },
  plan(group, site, ctx) {
    const g = ctx.g, R = ENTRY.rappel, ship = takeShip(g); if (!ship) return null;
    const pl = g.player, a = Math.atan2(site.x - pl.x, site.z - pl.z) + rand(-0.9, 0.9), dx = Math.sin(a), dz = Math.cos(a), marks = [];
    const D = /** @type {any} */ (ctx.seq.data = { ship, a, dx, dz, speed: 14, cx: site.x, cz: site.z, gy: groundAt(g, site.x, site.z), pts: [], sl: [], i: 0, state: 'in', shift: 0, lines: 0 });
    const lay = () => { D.pts.length = 0; const us = frontFirst(group.units).filter((u) => u.state === 'wait'); us.forEach((u, i) => { const n = Math.min(us.length, R.lines), ang = D.a + (i % R.lines) / n * 6.283 + 0.6, r = R.ring + (i >= R.lines ? 1.8 : 0), p = ctx.spot(D.cx + Math.sin(ang) * r, D.cz + Math.cos(ang) * r, 0, 1.2); D.pts.push({ u, x: p.x, z: p.z, line: i % R.lines }); }); D.lineP = []; for (const q of D.pts) if (!D.lineP[q.line]) D.lineP[q.line] = q; };
    D.lay = lay; lay();
    for (const q of D.pts) marks.push({ x: q.x, z: q.z, r: (q.u.def.radius || 1) + 0.4, after: q.line * R.every + R.slide });
    return { steps: [], marks };
  },
  tick(seq, dt, ctx) {
    const D = seq.data, R = ENTRY.rappel, g = ctx.g, ship = D.ship, pl = g.player; if (!ship || D.state === 'gone') return;
    // whoever is on a line comes down it (and falls the rest of the way if the craft has gone)
    for (let i = D.sl.length - 1; i >= 0; i--) {
      const s = D.sl[i], e = s.e; s.t += dt * (D.state === 'down' ? 2.4 : 1);
      const u = Math.min(1, s.t / R.slide); if (e.alive) e.y = R.hover * (1 - smooth(u)) * 0.92;
      if (u >= 1 || !e.alive) { if (e.alive) { e.y = 0; impact(g, e.x, e.z, (e.radius || 1) * 0.7, { noScorch: true, heavy: false }); if (e.mech && e.mech.walker) e.mech.walker.reset(e.mech.root); if (D.state === 'down') { try { control(e, 'stun', ENTRY.ship.stun); e.hp = Math.max(1, e.hp * ENTRY.ship.hurt); } catch (err) { report('entries:rappelFall', err); } } } D.sl.splice(i, 1); }
    }
    if (D.state === 'down') { if (crash(g, D, dt)) { putShip(ship); D.state = D.sl.length ? 'wreck' : 'gone'; } return; }
    if (D.state === 'wreck') { if (!D.sl.length) D.state = 'gone'; return; }
    const t0 = seq.lead + D.shift, tin = seq.t - (t0 - 2.2); // it comes in over the last 2.2 s of the announcement
    if (tin < 0) return;
    if (D.state === 'in') { D.state = 'come'; g.audio.play('rumble', { vol: 0.5, pitch: ctx.war ? 0.9 : 1.4 }); D.tg = ctx.target({ x: D.cx, z: D.cz, y: R.hover, radius: ENTRY.ship.radius, hp: R.hp, onDown: () => { D.state = 'down'; D.vy = 0; D.speed = 3; for (const l of ship.lines) l.visible = false; scatter(seq, ctx, D, D.pts.slice(D.i)); D.i = D.pts.length; } }); }
    // holding the landing zone: once, the craft will not unload over the player; it moves off and its load lands off balance
    if (D.state === 'come' && !D.moved && seq.t > t0 - 0.5 && hyp(pl.x - D.cx, pl.z - D.cz) < ENTRY.lz.hold) {
      D.moved = true; D.shift += ENTRY.lz.delay; const p = ctx.spot(D.cx + D.dx * 9, D.cz + D.dz * 9, 0, 3); D.cx = p.x; D.cz = p.z; D.gy = groundAt(g, p.x, p.z); D.lay(); D.stun = ENTRY.lz.stun;
      for (const q of D.pts) ctx.mark(q.x, q.z, (q.u.def.radius || 1) + 0.4, ENTRY.lz.delay + 0.5 + q.line * R.every + R.slide); ctx.say(ENTRY_TEXT.lz.say); g.entries.stats.lz++; return;
    }
    let x = D.cx, z = D.cz, y = R.hover;
    if (D.state === 'come') { const k = clamp((t0 - seq.t) / 2.2, 0, 1), e = k * k; x -= D.dx * 34 * e; z -= D.dz * 34 * e; y += e * 5; if (seq.t >= t0) { D.state = 'hover'; D.ht = 0; } }
    else if (D.state === 'hover') {
      D.ht += dt; D.lines = Math.min(1, D.lines + dt * 3.5);
      while (D.i < D.pts.length && D.ht >= 0.3 + D.i * R.every) {
        const q = D.pts[D.i++]; if (q.u.state !== 'wait') continue;
        ctx.release(q.u, q.x, q.z, { how: 'place', delay: 0.02, exposed: R.slide + ENTRY.exposed, stun: D.stun, on: (e) => { e.y = R.hover * 0.92; try { control(e, 'hold', R.slide + R.hold); } catch (err) { report('entries:rappelHold', err); } D.sl.push({ e, t: 0 }); g.audio.playAt('vent', e.x, e.z, { vol: 0.4, pitch: 1.5 }); } });
      }
      if (D.i >= D.pts.length && !D.sl.length && D.ht > 0.3 + D.pts.length * R.every + 0.5) { D.state = 'leave'; D.lt = 0; }
    } else if (D.state === 'leave') { D.lt += dt; D.lines = Math.max(0, D.lines - dt * 4); const e = D.lt * D.lt; x += D.dx * 9 * e; z += D.dz * 9 * e; y += e * 2; if (D.lt > 2.2) { putShip(ship); D.state = 'gone'; return; } }
    poseShip(g, ship, x, y + Math.sin(seq.t * 2.3) * 0.2, z, D.a, D.gy);
    if (D.tg) { D.tg.x = x; D.tg.z = z; D.tg.y = D.gy + y; }
    for (let i = 0; i < ship.lines.length; i++) { const l = ship.lines[i], q = D.lineP[i]; if (!q || D.lines <= 0 || D.state === 'come') { l.visible = false; continue; } l.visible = true; l.position.set(q.x, D.gy + y - 0.4, q.z); l.scale.y = Math.max(0.01, (y - 0.5) * D.lines); }
  },
  busy: (seq) => seq.data.state !== 'gone',
  end(seq) { const D = seq.data; for (const s of D.sl || []) if (s.e.alive) s.e.y = 0; if (D.ship && D.state !== 'gone') { putShip(D.ship); D.state = 'gone'; } },
});

// ---------------------------------------------------------------------------------------------------- slow descent
const freeCanopies = (g) => (g._sky ? g._sky.canopies.filter((c) => !c.busy).length : 0);
registerEntry({
  id: 'chute', cost: 1.15,
  fits(P, group, g) { if (group.roles.swarm || P.indoor || P.under || P.open < 0.5 || group.n > freeCanopies(g)) return 0; return (0.45 + 0.4 * P.open) * craftSeen(P); },
  plan(group, site, ctx) {
    const g = ctx.g, C = ENTRY.chute, list = []; let i = 0;
    for (const q of ctx.slots(group.units, site.x, site.z)) { const c = g._sky.canopies.find((k) => !k.busy); if (!c) return null; c.busy = true; list.push({ ...q, c, at: Math.max(ctx.lead, C.fall + 0.1) + (i++) * ctx.stagger * 1.4 }); }
    ctx.seq.data = { list };
    return { marks: [], steps: [{ at: 0, run: (c) => { for (const q of list) q.rec = c.release(q.u, q.x, q.z, { how: 'pod', delay: q.at, fall: C.fall, canopy: true, sway: C.sway, tier: tierOf(q.u.type, q.u.def) === 'heavy' ? 'heavy' : 'frame' }); } }] };
  },
  tick(seq, dt, ctx) {
    const g = ctx.g, C = ENTRY.chute, D = seq.data;
    for (const q of D.list) {
      if (q.done) continue;
      const rec = q.rec, it = rec && rec.drop;
      if (!rec) { if (seq.si > 0) { q.c.busy = false; q.c.o.visible = false; q.done = true; } continue; }
      if (!it || it.landed || !g.pending.includes(rec)) { // down (or the fight ended first): the canopy lets go and drifts up
        if (q.tg) q.tg.alive = false; if (!q.cut && q.c.o.visible) { q.up = (q.up || 0) + dt; q.c.o.position.y += dt * (6 + q.up * 14); if (q.up < 1.3) continue; }
        q.c.o.visible = false; q.c.busy = false; q.done = true; continue;
      }
      const u = rec.t / it.fall; if (u >= 1 || !it.shell) continue; // not in sight yet
      const high = it.cy - it.gy;
      if (!q.cut) {
        q.c.o.visible = true; q.c.o.position.set(it.cx, it.cy + it.h + 0.2, it.cz); q.c.o.rotation.z = it.shell.g.rotation.z;
        if (!q.tg && high > 3) q.tg = ctx.target({ x: it.cx, z: it.cz, y: it.cy, radius: C.radius, hp: C.hp, onDown: () => { q.cut = true; rec.hurt = C.hurt; rec.stun = C.stun; q.c.o.visible = false; g.entries.stats.shot++; ctx.say(ENTRY_TEXT.shot.say, it.cx, it.cz); g.audio.playAt('break', it.cx, it.cz, { vol: 0.7, pitch: 1.5 }); if (ctx.war) g.fx.sparks(it.cx, it.cy + it.h + 1.5, it.cz, 12, 0xff78dc, 8); else g.fx._confetti(it.cx, it.cy + it.h + 2.5, it.cz, 16, 7); } });
        if (q.tg) { q.tg.x = it.cx; q.tg.z = it.cz; q.tg.y = it.cy; if (high < 2.2) { q.tg.untargetable = true; q.tg.alive = false; } } // too low to pop now: it is as good as down
      } else if (rec.t > C.cut) rec.t = Math.max(C.cut, rec.t - dt * 2.4); // its canopy is gone: it comes down fast and hard
    }
  },
  busy: (seq) => seq.data.list.some((q) => !q.done),
  end(seq) { for (const q of seq.data.list || []) { q.c.busy = false; q.c.o.visible = false; } },
});

// ---------------------------------------------------------------------------------------------------- shell delivery
registerEntry({
  id: 'shell', near: true, cost: 0.9,
  fits: (P, group) => (group.small === group.n ? (P.indoor ? 0.5 : 1) : 0), // small machines only; an arc clears a wall, so it suits a cramped place too
  plan(group, site, ctx) {
    const g = ctx.g, S = ENTRY.shell, pl = g.player, near = group.near; let i = 0;
    const d = hyp(site.x - pl.x, site.z - pl.z) || 1, fx = site.x + (site.x - pl.x) / d * S.from, fz = site.z + (site.z - pl.z) / d * S.from; // lobbed in from beyond the site, away from the player
    const steps = [];
    for (const q of ctx.slots(group.units, site.x, site.z)) {
      const at = ctx.lead * ENTRY.pod.light.lead + (i++) * 0.16;
      const from = near ? { x: near.x, z: near.z, y: 1.4, arc: 5 } : { x: fx + rand(-3, 3), z: fz + rand(-3, 3), y: 0, arc: S.arc };
      steps.push({ at: 0, run: (c) => c.release(q.u, q.x, q.z, { how: 'pod', delay: at, fall: near ? 0.8 : S.fall, from, shared: q.shared, tier: 'light' }) });
    }
    return { steps, marks: [], lead: ctx.lead * ENTRY.pod.light.lead };
  },
});

// ---------------------------------------------------------------------------------------------------- flyers swoop in
registerEntry({
  id: 'swoop', kinds: ['fly'], near: true, staple: true,
  fits: () => 1,
  plan(group, site, ctx) {
    const g = ctx.g, S = ENTRY.swoop, pl = g.player, near = group.near, marks = [], fl = []; let i = 0;
    const base = near ? Math.atan2(site.x - near.x, site.z - near.z) : Math.atan2(site.x - pl.x, site.z - pl.z);
    const steps = [];
    for (const u of group.units) {
      const k = i++, side = k % 2 ? 1 : -1, a = base + side * rand(0.3, 0.8), x1 = site.x + Math.sin(base + H2) * side * Math.ceil(k / 2) * 2.4, z1 = site.z + Math.cos(base + H2) * side * Math.ceil(k / 2) * 2.4;
      const x0 = near ? near.x : x1 + Math.sin(a) * S.from, z0 = near ? near.z : z1 + Math.cos(a) * S.from; // from past the edge of the view (or from whoever sent it up)
      const mx = (x0 + x1) / 2 + Math.sin(a + H2) * side * S.side, mz = (z0 + z1) / 2 + Math.cos(a + H2) * side * S.side; // the pass bends: it banks in
      marks.push({ x: x1, z: z1, r: 1.3, after: k * 0.22 + S.T });
      steps.push({ at: 0, run: (c) => c.release(u, x0, z0, { how: 'place', delay: c.lead + k * 0.22, exposed: S.T + ENTRY.exposed, on: (e) => { try { control(e, 'hold', S.T); } catch (err) { report('entries:swoopHold', err); } fl.push({ e, t: 0, x0, z0, mx, mz, x1, z1 }); if (k === 0) g.audio.playAt('vent', x1, z1, { vol: 0.6, pitch: 1.6 }); } }) });
    }
    ctx.seq.data = { fl };
    return { steps, marks };
  },
  tick(seq, dt, ctx) {
    const fl = seq.data.fl, S = ENTRY.swoop, g = ctx.g;
    for (let i = fl.length - 1; i >= 0; i--) {
      const f = fl[i], e = f.e; f.t += dt; if (!e.alive) { fl.splice(i, 1); continue; }
      const u = Math.min(1, f.t / S.T), k = 1 - (1 - u) * (1 - u), a = 1 - k, px = e.x, pz = e.z;
      e.x = a * a * f.x0 + 2 * a * k * f.mx + k * k * f.x1; e.z = a * a * f.z0 + 2 * a * k * f.mz + k * k * f.z1; e.y = S.height * (1 - k) * (1 - k);
      e.vx = (e.x - px) / Math.max(dt, 1e-3); e.vz = (e.z - pz) / Math.max(dt, 1e-3); if (u < 1) { e.heading = e.aim = Math.atan2(e.x - px, e.z - pz); }
      f.puff = (f.puff || 0) - dt; if (f.puff <= 0 && u < 1) { f.puff = 0.06; if (ctx.war) g.fx.sparks(e.x, 2.6 + e.y, e.z, 1, 0xff78dc, 3); else g.fx._confetti(e.x, 2.6 + e.y, e.z, 1, 2); }
      if (u >= 1) { e.y = 0; e.vx = e.vz = 0; fl.splice(i, 1); }
    }
  },
  busy: (seq) => seq.data.fl.length > 0,
  end(seq) { for (const f of seq.data.fl || []) if (f.e.alive) f.e.y = 0; },
});
