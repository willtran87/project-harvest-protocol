// @ts-check
// Roles: what the back line is for.
//   siege       a mortar (and, more lightly, a grenadier) stops, sets up, and shells a marked area on a rhythm until you close in
//   suppression a siege frame or a sentry rakes a marked lane you cannot stand in for long, in place of its ordinary gunfire
//   lancer      an aim line that follows and tightens before the shot; it leaves for a new place when you get near
//   spotter     paints you (a mark on you, a line back to it): siege fire comes faster and closer until it is stopped
//   back line   ranged and support members walk behind their squad's front line when you get past it
//   jammer      hides a patch of the minimap (drawn by ui.js through game.jamMap); decoy: false marks that nothing follows
// Numbers: SIEGE, SUPPRESS, SNIPE and ROLE in moves.js. Marks go through telegraph.js; sounds are existing cues; everything
// drawn here is made once per battle behind the loading screen (warm.add at the foot) and reused.
// Enemy.update (enemies.js) calls roleTick before the kind's own attack code and roleSteer after tactics.steer;
// archetypes.js calls paintTick / jamTick / decoyTick for its three small kinds.
// Seams with tactics.js / formations.js (squads workstream): reads e.squad.members / m.role / sq.state only, and calls, when they
// exist, game.tactics.wallLen (a line stopped by a linked wall), mayAct (hold your turn), onSiege (an area has been marked) and
// backPoint (a formed squad's place behind its line). Sets e.deployed while a siege kind is planted.
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { warm } from '../core/warm.js';
import { report, DEBUG } from '../core/report.js';
import { Builder } from '../gfx/build.js';
import { tele, teleColor } from './telegraph.js';
import { registerMoves, mvKit as K, SIEGE, SUPPRESS, SNIPE, ROLE } from './moves.js';
import { epLobOpts } from './enemyproj.js';

// ?roles=off in the address plays as it did before these jobs existed, for before-and-after measurement on one build
export const ROLES_OFF = typeof window !== 'undefined' && !!window.location && /[?&]roles=off/.test(window.location.search);
if (DEBUG && typeof window !== 'undefined') /** @type {any} */ (window).__hpRoles = { get SIEGE() { return SIEGE; }, get SUPPRESS() { return SUPPRESS; }, get SNIPE() { return SNIPE; }, get ROLE() { return ROLE; } }; // on localhost or with ?debug: the knob tables, for tests and captures
const war = () => Theme.idx === 1;
const hyp = Math.hypot;
const _v = new THREE.Vector3(), _o = { x: 0, z: 0 };
const say = (g, e, pair, cls = 'warn') => g.floatText(e.x, 4.2 + (e.gy || 0), e.z, pair[war() ? 1 : 0], cls);

// ---------------------------------------------------------------------------------------------
// What is drawn: a set-up rig under a deployed siege kind, the dashed ring round the area it is shelling, and the paint mark.
const flat = (o) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true });
const DASH = (() => { // a ring of sixteen dashes, one geometry
  const parts = []; let n = 0;
  for (let i = 0; i < 16; i++) { const q = new THREE.RingGeometry(0.955, 1, 3, 1, (i / 16) * Math.PI * 2, 0.25).toNonIndexed(); parts.push(q.attributes.position.array); n += q.attributes.position.array.length; q.dispose(); }
  const all = new Float32Array(n); let at = 0; for (const a of parts) { all.set(a, at); at += a.length; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(all, 3)); geo.rotateX(-Math.PI / 2); return geo;
})();
const BAR = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5);

function rigParts(w) { // [legs, tube]: war = outriggers and a mortar tube; market = a trestle and a big ladle
  const l = new Builder(), t = new Builder();
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 1.047, sx = Math.sin(a), sz = Math.cos(a);
    if (w) { l.box(0x7c8694, 0.2, 0.14, 2.2, sx * 1.6, 0.34, sz * 1.6, 0.26, a, 0); l.gcyl(0xffb020, 1.8, 0.4, 0.44, 0.1, 8, sx * 2.7, 0.05, sz * 2.7); l.cyl(0x23252d, 0.09, 0.09, 0.6, 5, sx * 2.7, 0.34, sz * 2.7); }
    else { l.box(0x9a6a3c, 0.18, 0.14, 2.2, sx * 1.6, 0.34, sz * 1.6, 0.26, a, 0); l.ball(0xfff2d8, 0.3, 0, sx * 2.7, 0.16, sz * 2.7, 1, 0.6, 1); }
  }
  if (w) { l.torus(0x9aa3b2, 1.5, 0.07, 0, 0.08, 0, Math.PI / 2, 0, 0, 14); t.cyl(0x8690a0, 0.26, 0.34, 2.4, 8, 0, 1.2, 0); t.gcyl(0xffb020, 2.0, 0.36, 0.36, 0.16, 8, 0, 2.2, 0); t.cyl(0x23252d, 0.4, 0.46, 0.24, 8, 0, 0.12, 0); }
  else { l.cyl(0xff8ab8, 1.6, 1.6, 0.05, 16, 0, 0.06, 0); l.cyl(0xfff6e8, 1.1, 1.1, 0.06, 14, 0, 0.07, 0); t.cyl(0x9a6a3c, 0.09, 0.09, 2.1, 6, 0, 1.05, 0); t.ball(0xc0c4cc, 0.46, 1, 0, 2.25, 0, 1, 0.7, 1); t.torus(0xd8553a, 0.42, 0.06, 0, 2.36, 0, Math.PI / 2, 0, 0, 10); }
  return [l.build(), t.build()];
}

class RoleFx {
  constructor(g) {
    this.g = g; this.rigs = []; this.rings = []; this.t = 0;
    const sc = g.scene;
    for (let i = 0; i < 4; i++) { // each rig carries both layers' dress; the one in use is shown
      const grp = new THREE.Group(), R = { grp, v: /** @type {{ legs: THREE.Group, piv: THREE.Group }[]} */ ([]), e: /** @type {any} */ (null), k: 0 };
      for (const w of [0, 1]) { const [legs, tube] = rigParts(w), piv = new THREE.Group(); piv.position.set(0, 0.25, -1.6); piv.add(tube); legs.userData.dyn = tube.userData.dyn = true; grp.add(legs); grp.add(piv); R.v.push({ legs, piv }); }
      grp.visible = false; grp.userData.dyn = true; sc.add(grp); this.rigs.push(R);
    }
    for (let i = 0; i < 4; i++) {
      const grp = new THREE.Group(), ring = new THREE.Mesh(DASH, flat(0.8)), disc = new THREE.Mesh(DASH, flat(0.35));
      disc.scale.setScalar(0.5);
      for (const m of [ring, disc]) { m.layers.set(1); m.frustumCulled = false; m.renderOrder = 5; grp.add(m); }
      grp.visible = false; sc.add(grp); this.rings.push({ grp, ring, disc, e: null });
    }
    { const grp = new THREE.Group(), ring = new THREE.Mesh(DASH, flat(0.95)), line = new THREE.Mesh(BAR, flat(0.7));
      ring.layers.set(1); ring.frustumCulled = false; ring.renderOrder = 7; line.frustumCulled = false; line.renderOrder = 7;
      grp.add(ring); sc.add(grp); sc.add(line); grp.visible = line.visible = false; this.paint = { grp, ring, line }; }
  }
  rig(e) { const R = this.rigs.find((q) => !q.e); if (!R) return null; R.e = e; R.k = 0; const w = war() ? 1 : 0; R.v.forEach((v, i) => { v.legs.visible = v.piv.visible = i === w; }); R.grp.visible = true; return R; }
  ring(e) { const R = this.rings.find((q) => !q.e); if (!R) return null; R.e = e; R.grp.visible = true; return R; }
  free(R) { if (!R) return; R.e = null; R.grp.visible = false; }
  dispose() { for (const R of this.rings) { R.ring.material.dispose(); R.disc.material.dispose(); } this.paint.ring.material.dispose(); this.paint.line.material.dispose(); }
}
const fxOf = (g) => g.roleFx || (g.roleFx = new RoleFx(g));
const groundY = (g, x, z, gy) => (g.structs && g.structs.heightAt ? g.structs.heightAt(x, z, gy || 0) : 0) || 0;

// ---------------------------------------------------------------------------------------------
// Siege.
const SG_MOVE = 0, SG_DEPLOY = 1, SG_FIRE = 2, SG_PACK = 3;
function sgEnd(e, S) { const F = e.game.roleFx; if (F) { F.free(S.rig); F.free(S.ring); } S.rig = S.ring = null; e.deployed = false; }
function siege(e, g, dt, tgt, dist, active) {
  const C = SIEGE[e.def.ai], S = e.sg || (e.sg = { st: SG_MOVE, t: 0, n: 0, cd: rand(0.6, 2.2), ck: 0, ok: false, x: 0, z: 0, rig: null, ring: null });
  e.cd = Math.max(e.cd, 1); // its unmarked lobs are replaced by the salvo
  if (C.stay && e.mcd !== undefined) e.mcd = Math.max(e.mcd, 1); // and a kind that stays put shells instead of its old walking barrage
  const painted = paintOn(g), pull = (e.squad && e.squad.state === 'retreat') || !active || e._bkOn; // (its squad is falling back, or the player is past its front line: it packs up)
  if (S.st === SG_MOVE) {
    S.cd -= dt;
    if ((S.ck -= dt) <= 0) { S.ck = 0.5; S.ok = !!g.proj && dist > C.min && dist < C.range && g.proj.lobClear(e.x, e.z, tgt.x, tgt.z, C.over); }
    if (pull || S.cd > 0 || !S.ok || e.exposeT > 0) return false;
    S.st = SG_DEPLOY; S.t = 0; S.rig = fxOf(g).rig(e); e.deployed = true;
    say(g, e, ['Setting the table!', 'DEPLOYING']); g.audio.playAt('clank', e.x, e.z, { vol: 0.5 }); g.fx.ring(e.x, e.z, 0.6, 3, C.deploy, teleColor('wall'), 1.6, 0.1); g.fx.dust(e.x, e.z, 6, 0.5, 2.5);
    return true;
  }
  K.hold(e, dt);
  if (e.mech) e.mech.dip = Math.max(e.mech.dip, 0.22); // planted
  if (S.rig) { const R = S.rig, v = R.v[war() ? 1 : 0]; R.grp.position.set(e.x, (e.gy || 0) + 0.02, e.z); R.grp.rotation.y = e.aim; v.legs.scale.set(0.25 + 0.75 * R.k, 1, 0.25 + 0.75 * R.k); v.piv.rotation.x = (1 - R.k) * 1.3 + 0.22; }
  if (S.st === SG_DEPLOY) {
    S.t += dt; if (S.rig) S.rig.k = Math.min(1, S.t / C.deploy);
    e.aim += clamp(angDiff(e.aim, K.aimAt(e, tgt)), -3 * dt, 3 * dt); e.heading = e.aim;
    if (pull || dist < C.close) { S.st = SG_PACK; S.t = 0; return true; }
    if (S.t >= C.deploy) { S.st = SG_FIRE; S.n = 0; S.t = 0.35; S.x = tgt.x; S.z = tgt.z; S.a0 = Math.atan2(tgt.x - e.x, tgt.z - e.z) + (e.strafe || 1) * 1.15; S.ring = fxOf(g).ring(e); g.audio.playAt('beep', e.x, e.z, { pitch: 0.9, vol: 0.3 }); if (g.tactics && g.tactics.onSiege) g.tactics.onSiege(e, S.x, S.z, C.area); }
    return true;
  }
  if (S.st === SG_FIRE) {
    const direct = !!(e.def.elite || painted), ringR = direct ? C.area : Math.max(C.area, C.r + 2.3);
    e.aim += clamp(angDiff(e.aim, Math.atan2(S.x - e.x, S.z - e.z)), -3 * dt, 3 * dt); e.heading = e.aim;
    if (S.ring) { const R = S.ring, c = teleColor('blast'), y = groundY(g, S.x, S.z, tgt.gy) + 0.09; R.grp.position.set(S.x, y, S.z); R.grp.rotation.y += dt * 0.5; R.ring.scale.setScalar(ringR + C.r * 0.6); R.disc.scale.setScalar(0.6); R.ring.material.color.set(c); R.disc.material.color.set(c); R.ring.material.opacity = 0.55 + 0.25 * Math.sin(g.time * 5); }
    if (pull || dist < C.close) { S.st = SG_PACK; S.t = 0; say(g, e, ['Packing up!', 'RELOCATING']); return true; }
    if ((S.t -= dt) > 0) return true;
    if (S.n >= C.n) {
      if (!C.stay || dist > C.range || !g.proj.lobClear(e.x, e.z, tgt.x, tgt.z, C.over)) { S.st = SG_PACK; S.t = 0; return true; }
      S.n = 0; S.t = C.rest * (painted ? ROLE.spot.beat : 1); S.x = tgt.x; S.z = tgt.z; S.a0 = (S.a0 || 0) + (e.strafe || 1) * 1.1; return true;
    }
    const acc = painted ? ROLE.spot.acc : 1;
    let x = S.x, z = S.z;
    if (direct) {
      const first = S.n === 0 || painted;
      if (first) { x = tgt.x + (tgt.vx || 0) * C.lead * (painted ? 1 : 0.5); z = tgt.z + (tgt.vz || 0) * C.lead * (painted ? 1 : 0.5); const dx = x - S.x, dz = z - S.z, d = hyp(dx, dz); if (d > C.area) { x = S.x + (dx / d) * C.area; z = S.z + (dz / d) * C.area; } }
      if (S.n > 0) { const a = rand(6.283), r = Math.sqrt(Math.random()) * C.area * acc; x += Math.sin(a) * r * (first ? 0.4 : 1); z += Math.cos(a) * r * (first ? 0.4 : 1); }
    } else {
      /* non-elite siege brackets escape lanes around the target rather than shelling dead-centre */
      const a0 = (S.a0 || 0) + S.n * (e.strafe || 1) * 1.95 + rand(-0.22, 0.22), r = C.r + 1.7 + rand(0, 0.8);
      x = tgt.x + Math.sin(a0) * r; z = tgt.z + Math.cos(a0) * r;
      for (const k of [0, 0.6, -0.6, 1.2, -1.2, 2.2]) { const cx = tgt.x + Math.sin(a0 + k) * r, cz = tgt.z + Math.cos(a0 + k) * r; if (g.world.inside(cx, cz)) { x = cx; z = cz; break; } }
    }
    const p = e.mech ? e.mech.backPort(0, _v) : _v.set(e.x, 2, e.z), h = tele(g).circle(x, z, C.r, C.warn, 'blast', null);
    const L = g.proj.lob(epLobOpts(e, { team: 1, x0: p.x, y0: p.y, z0: p.z, x1: x, z1: z, T: C.warn, dmg: C.dmg * (e.dmgMul || 1) * (e.weakT > 0 ? 0.6 : 1), aoe: C.r, hitR: Math.max(0.9, C.r - 1.1), height: C.h, over: C.over, mark: h }));
    if (!L) h.cancel();
    g.audio.playAt('mortar', e.x, e.z, { vol: 0.5 }); g.fx.smoke(p.x, p.y, p.z, 2, 0.4); if (e.mech) e.mech.backFire(0.9); e.tellT = Math.max(e.tellT, 0.25);
    S.n++; S.t = C.beat * (painted ? ROLE.spot.beat : 1);
    return true;
  }
  // packing up
  S.t += dt; if (S.rig) S.rig.k = Math.max(0, 1 - S.t / C.pack); if (S.ring) { fxOf(g).free(S.ring); S.ring = null; }
  if (S.t >= C.pack) { sgEnd(e, S); S.st = SG_MOVE; S.cd = C.again; S.ck = 0; relocate(e, g, tgt, C.close + 8, 3); }
  return true;
}

// ---------------------------------------------------------------------------------------------
// A line cut short by the first solid thing, or by a standing shield wall (tactics.js owns the wall; the fall-back here is
// any bulwark or linked pair standing square across the line, unless the shooter is a level above it).
function lineLen(g, e, sx, sz, max) {
  let len = Math.min(max, g.world.rayHit(e.x, e.z, sx, sz, max));
  const T = g.tactics;
  if (T && T.wallLen) return T.wallLen(e.x, e.z, sx, sz, len); // seam (cmb-squads, formations.js): how far a line gets before a linked wall's front stops it
  for (const o of g.enemies) {
    if (o === e || !o.alive || (o.def.ai !== 'shield' && o.def.ai !== 'a_wall') || o.stunT > 0 || Math.abs((o.gy || 0) - (e.gy || 0)) > 2.2) continue;
    const dx = o.x - e.x, dz = o.z - e.z, u = dx * sx + dz * sz; if (u < 2 || u > len) continue;
    if (Math.abs(dx * sz - dz * sx) < o.radius + 0.3 && Math.abs(Math.sin(o.aim) * sx + Math.cos(o.aim) * sz) > 0.5) len = u;
  }
  return len;
}
// Leave for somewhere else: a point about `d` from the target, off to one side of the line back from it. roleSteer walks it there.
function relocate(e, g, tgt, d, T) {
  const dx = e.x - tgt.x, dz = e.z - tgt.z, l = hyp(dx, dz) || 1, a0 = Math.atan2(dx, dz), W = g.world;
  let x = e.x, z = e.z;
  for (const s of Math.random() < 0.5 ? [1, -1, 0.3] : [-1, 1, -0.3]) { const a = a0 + s * rand(0.6, 1.1); x = tgt.x + Math.sin(a) * Math.max(d, l); z = tgt.z + Math.cos(a) * Math.max(d, l); if (!W.inside || W.inside(x, z)) break; }
  const R = e._rel || (e._rel = { x: 0, z: 0, t: 0 }); R.x = x; R.z = z; R.t = T;
}

// ---------------------------------------------------------------------------------------------
// Suppression.
function supEnd(e, cut) { const S = e.sup; if (!S) return; if (S.h) S.h.cancel(); e.sup = null; e.supCd = rand(SUPPRESS.cd[0], SUPPRESS.cd[1]) * (cut ? 0.5 : 1); e.cd = Math.max(e.cd, rand(1.6, 2.4)); if (e.cd2 !== undefined) e.cd2 = Math.max(e.cd2, 2); }
function suppress(e, g, dt, tgt, dist, active) {
  const C = SUPPRESS, S = e.sup;
  if (!S) {
    if (e.supCd === undefined) e.supCd = rand(C.first[0], C.first[1]);
    e.supCd -= dt;
    if (!active || e.supCd > 0 || !e.los || dist < C.min || dist > C.len - 2 || e.burst > 0 || e.tellT > 0 || e.lockT > 0 || e.exposeT > 0) return false;
    if (!e._fireTurn(C.wind + C.hold)) { e.supCd = rand(0.5, 1.2); return false; } // no fire turn free: the lane is paid for out of ordinary gunfire, never added to it
    const a = K.aimAt(e, tgt);
    e.sup = { t: 0, a, last: g.time, tk: 0, live: false, h: tele(g).lane(e.x, e.z, a, C.len, C.wid, C.wind, 'sweep', e) };
    g.audio.playAt('charge', e.x, e.z, { dur: C.wind, vol: 0.35 }); say(g, e, ['Mind the path!', 'SUPPRESSING']);
    return true;
  }
  if (g.time - S.last > 0.35 || !active) { supEnd(e, true); return false; } // interrupted
  S.last = g.time; S.t += dt;
  if (e.def.speed > 0) K.hold(e, dt);
  // the lane follows slowly: quick enough to push, never quick enough to keep up with a walk across it
  S.a += clamp(angDiff(S.a, K.aimAt(e, tgt)), -1, 1) * (S.live ? C.turn : 1.6) * dt; K.face(e, S.a);
  const sx = Math.sin(S.a), sz = Math.cos(S.a), len = lineLen(g, e, sx, sz, C.len), h = S.h;
  h.x = e.x; h.z = e.z; h.a = S.a; h.len = len;
  if (S.t < C.wind) { K.wind(e, 0.7); return true; }
  if (!S.live) { S.live = true; h.cancel(); S.h = tele(g).lane(e.x, e.z, S.a, len, C.wid, C.hold, 'sweep', e); S.h.full = true; }
  if (S.t >= C.wind + C.hold) { supEnd(e, false); return true; }
  e.tellT = Math.max(e.tellT, 0.1);
  if ((S.tk -= dt) <= 0) {
    S.tk = C.tick;
    const m = e.mech ? e.mech.muzzle((S.sd = -(S.sd || 1)), _v) : _v.set(e.x + sx * e.radius, 1.5, e.z + sz * e.radius), off = rand(-C.wid * 0.4, C.wid * 0.4);
    const ex = e.x + sx * len + sz * off, ez = e.z + sz * len - sx * off;
    g.fx.beam(m.x, m.y, m.z, ex, 1.1, ez, e.shotColor, 0.06, 0.07, 2.4); g.fx.sparks(ex, 0.6, ez, 1, e.shotColor, 4);
    if (e.mech) { e.mech.kick(S.sd, 0.5); e.mech.spin(-1, 30); }
    if ((S.sn = (S.sn || 0) + 1) % 2 === 0) g.audio.playAt('eshot', e.x, e.z, { pitch: 1.25, vol: 0.4 });
    const test = K.inLane(e.x, e.z, S.a, len, C.wid), ey = e.gy || 0;
    for (const t of g.allyTargets) {
      const inside = t.alive && !t.untargetable && test(t) && (t.riding || Math.abs((t.gy || 0) - ey) <= 2.2);
      if (!inside) continue;
      const out = g.time - (t._supAt || 0) - C.tick * 1.5; // time spent out of every lane since the last tick that caught it: the ramp cools
      t._supIn = Math.min(C.ramp, Math.max(0, (t._supIn || 0) - (out > 0 ? out * C.cool : 0)) + C.tick); t._supAt = g.time;
      g.damage(t, (C.d0 + (C.d1 - C.d0) * (t._supIn / C.ramp)) * (e.dmgMul || 1) * (e.weakT > 0 ? 0.6 : 1), { x: t.x, z: t.z, y: 1.5, dx: sx, dz: sz, kind: 'bullet', from: 'suppress' });
    }
  }
  return true;
}

// ---------------------------------------------------------------------------------------------
// Lancer.
function snipeEnd(e, S, cd) { if (S.h) { S.h.cancel(); S.h = null; } S.cd = cd; }
function snipe(e, g, dt, tgt, dist, active) {
  const C = SNIPE, S = e.snp || (e.snp = { cd: rand(1.2, 2.6), h: null, t: 0, a: 0, last: 0, dark: 0, relAt: -99 });
  e.cd = Math.max(e.cd, 1); // the old unmarked aim is replaced
  if (S.h) {
    if (g.time - S.last > 0.35 || !active) { snipeEnd(e, S, rand(1, 2)); return false; }
    S.last = g.time; S.t += dt; K.hold(e, dt);
    const follow = S.t < C.aim - C.lock, k = Math.min(1, S.t / (C.aim - C.lock));
    if (follow) { S.a += clamp(angDiff(S.a, K.aimAt(e, tgt)), -C.turn * dt, C.turn * dt); S.dark = e.los ? 0 : S.dark + dt; }
    K.face(e, S.a); K.wind(e, 0.5);
    const sx = Math.sin(S.a), sz = Math.cos(S.a), len = lineLen(g, e, sx, sz, C.len), h = S.h;
    h.x = e.x; h.z = e.z; h.a = S.a; h.len = len; h.wid = C.wid0 + (C.wid1 - C.wid0) * k;
    if (follow && (S.dark > C.lose || dist < C.close * 0.7)) { // lost you behind something, or you are on top of it: no shot
      snipeEnd(e, S, rand(1.2, 2)); if (S.dark > C.lose) say(g, e, ['Where did you go?', 'NO LINE'], war() ? 'grim' : 'cozy');
      return false;
    }
    if (S.t < C.aim) return true;
    const m = e.mech ? e.mech.muzzle(1, _v) : _v.set(e.x, 1.6, e.z), y = m.y, res = g.hitscan(e.x, e.z, S.a, len, 1, { width: C.hitW });
    const ex = e.x + sx * res.dist, ez = e.z + sz * res.dist;
    for (const t of res.hits) g.damage(t, C.dmg * (e.dmgMul || 1) * (e.weakT > 0 ? 0.6 : 1), { x: t.x, z: t.z, y, dx: sx, dz: sz, kind: 'rail' });
    g.fx.beam(m.x, y, m.z, ex, y, ez, 0xffffff, 0.3, 0.18, 3); g.fx.beam(m.x, y, m.z, ex, y, ez, war() ? 0xff3020 : 0xff8ab8, 0.6, 0.3, 2); g.fx.sparks(ex, y, ez, 8, 0xff8060, 10);
    g.audio.playAt('rail', e.x, e.z, { vol: 0.6 }); if (e.mech) { e.mech.kick(1, 1.5); e.mech.kick(-1, 1.5); }
    snipeEnd(e, S, rand(C.cd[0], C.cd[1]));
    return true;
  }
  S.cd -= dt;
  if (!active) return false;
  if (dist < C.close && !e.onHigh && g.time - S.relAt > C.relAgain && !(e._rel && e._rel.t > 0)) { // pressed: off to a new place (one holding a deck above you stays on it: tactics.js high ground)
    S.relAt = g.time; relocate(e, g, tgt, C.relDist, C.relT);
    const ux = (e.x - tgt.x) / dist, uz = (e.z - tgt.z) / dist; e.kx += ux * 11; e.kz += uz * 11; g.fx.dust(e.x, e.z, 6, 0.5, 3); g.audio.playAt('dash', e.x, e.z, { vol: 0.4, pitch: 1.3 });
    say(g, e, ['Finding a better seat!', 'RELOCATING']);
    return false;
  }
  if ((e._rel && e._rel.t > 0) || e._bkOn) return false; // on its way somewhere: no shot
  if (e.los && S.cd <= 0 && dist < C.range && dist > C.close * 0.7 && !(e.lockT > 0) && !(e.exposeT > 0)) {
    S.a = K.aimAt(e, tgt); S.t = 0; S.last = g.time; S.dark = 0;
    S.h = tele(g).lane(e.x, e.z, S.a, C.len, C.wid0, C.aim, 'rush', e);
    g.audio.playAt('charge', e.x, e.z, { dur: C.aim, vol: 0.45 });
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
// Called from Enemy.update before the kind's own attack code. True while a role has control of the hostile this frame.
export function roleTick(e, dt, tgt, dist, active) {
  if (ROLES_OFF || !tgt.isPlayer || e.def.holo || e.isBoss) return false; // against a structure or a wingmate it fights as it always did
  const g = e.game, ai = e.def.ai;
  e._bkOn = backCheck(e, g, dt);
  { const T = g.tactics; if (active && T && T.mayAct && !T.mayAct(e) && !e.sup && !(e.snp && e.snp.h) && !(e.sg && e.sg.st !== SG_MOVE)) active = false; } // seam (cmb-squads): its squad wants it to hold its turn (nothing new starts; what is under way finishes)
  if (e.mv) { if (e.sup) supEnd(e, true); if (e.snp && e.snp.h) snipeEnd(e, e.snp, 1.5); if (e.sg && e.sg.st !== SG_MOVE) { sgEnd(e, e.sg); e.sg.st = SG_MOVE; e.sg.cd = 2; } return false; } // a marked move has it
  if (SIEGE[ai]) return siege(e, g, dt, tgt, dist, active);
  if (SUPPRESS.kinds[ai]) return suppress(e, g, dt, tgt, dist, active);
  if (ai === 'sniper') return snipe(e, g, dt, tgt, dist, active);
  return false;
}

// Called from Enemy.update after tactics.steer with the direction it is about to walk in (o.x, o.z): changed in place.
export function roleSteer(e, dt, o) {
  const g = e.game, R = e._rel;
  if (ROLES_OFF) return;
  if (R && R.t > 0) { // leaving for a new place
    R.t -= dt; const dx = R.x - e.x, dz = R.z - e.z, d = hyp(dx, dz);
    if (d < 1.6) R.t = 0; else { o.x = o.x * 0.15 + (dx / d) * 0.85; o.z = o.z * 0.15 + (dz / d) * 0.85; }
    return;
  }
  const B = ROLE.back, b = e._bk;
  if (!b || !b.on || g.time - b.at > B.think * 3) return;
  const dx = b.x - e.x, dz = b.z - e.z, d = hyp(dx, dz);
  if (d > 1.2) { o.x = o.x * (1 - B.w) + (dx / d) * B.w; o.z = o.z * (1 - B.w) + (dz / d) * B.w; }
}
// Has the player got past this back-liner's front line? Decided on a timer from roleTick, so a deployed mortar hears of it too.
function backCheck(e, g, dt) {
  if ((e.role !== 'ranged' && e.role !== 'support') || !e.squad || e.def.fly || e.goal) return false;
  const B = ROLE.back, b = e._bk || (e._bk = { on: false, x: 0, z: 0, t: rand(B.think), at: 0 });
  if ((b.t -= dt) <= 0) { b.t = B.think; b.at = g.time; try { backThink(e, g, B, b); } catch (err) { b.on = false; report('roles:back', err); } }
  return b.on;
}
function backThink(e, g, B, b) {
  const pl = g.player, sq = e.squad, T = g.tactics;
  b.on = false;
  if (!pl || !pl.alive || sq.state === 'retreat') return;
  const dp = hyp(pl.x - e.x, pl.z - e.z); if (dp > B.near) return;
  let fx = 0, fz = 0, n = 0; for (const m of sq.members) if (m.alive && m.role === 'front' && m !== e) { fx += m.x; fz += m.z; n++; }
  if (!n) return; fx /= n; fz /= n;
  const ux = fx - pl.x, uz = fz - pl.z, d = hyp(ux, uz); if (d < 0.5) return;
  const along = ((e.x - fx) * ux + (e.z - fz) * uz) / d; // how far behind the line it stands, seen from the player
  if (along >= B.clear) return;
  const lat = e._slot ? e._slot.lat * 0.6 : 0;
  b.x = fx + (ux / d) * B.behind + (uz / d) * lat; b.z = fz + (uz / d) * B.behind - (ux / d) * lat;
  if (T && T.backPoint && T.backPoint(e, _o) && hyp(_o.x - pl.x, _o.z - pl.z) > dp) { b.x = _o.x; b.z = _o.z; } // seam (cmb-squads): a formed squad's own place behind its line, when that is further from the player than here
  if (g.world.inside && !g.world.inside(b.x, b.z)) return;
  b.on = true;
  if (!(sq._bkSay > g.time)) { sq._bkSay = g.time + B.say; say(g, e, ['Behind the trays!', 'BACK LINE: FALL BACK']); }
}

// ---------------------------------------------------------------------------------------------
// Spotter (archetypes.js, kind a_spot): called every frame it is up and acting.
export const paintOn = (g) => !!(g.paint && g.paint.on);
export function paintTick(e, dt, tgt, dist) {
  const g = e.game, C = ROLE.spot, P = g.paint || (g.paint = { by: null, k: 0, on: false, seen: -9 });
  if (ROLES_OFF || (P.by && P.by !== e && P.by.alive && g.time - P.seen < C.hold)) return; // one painter at a time
  if ((e._plT = (e._plT || 0) - dt) <= 0) { e._plT = 0.25; e._pl = g.world.los(e.x, e.z, tgt.x, tgt.z) && !(e.blindT > 0); } // its own look: a flyer is never "out of sight" for its guns, but it cannot paint through a wall
  if (!tgt.isPlayer || !e._pl || dist > C.range || g.state !== 'play') return;
  if (P.by !== e) { P.by = e; P.k = 0; P.on = false; }
  P.seen = g.time; P.k = Math.min(1, P.k + dt / C.lock);
  if (!P.on && P.k >= 1) { P.on = true; g.floatText(tgt.x, 3.8 + (tgt.gy || 0), tgt.z, war() ? 'PAINTED' : 'Table found!', 'warn'); g.audio.play('warn1', { vol: 0.4 }); }
}
// Jammer (kind a_jam).
export function jamTick(e, dt) {
  const g = e.game, C = ROLE.jam;
  e.jamAt = g.time;
  if (!g.jamMap) g.jamMap = (c2, P, k, S, ti) => drawJam(g, c2, P, k, S, ti);
  if (!e._jamSaid && g.state === 'play') { e._jamSaid = true; if (!(g._jamBan > g.time)) { g._jamBan = g.time + 25; g.banner(['Steam on the little map! Find the kettle.', 'MINIMAP JAMMED // FIND THE EMITTER'], 'warn', 2.6); g.audio.play('glitch', { vol: 0.3 }); } }
  if ((e.jp = (e.jp || 0) - dt) <= 0) { e.jp = C.pulse; const c = war() ? 0x9ae8ff : 0xffffff; g.fx.ring(e.x, e.z, 0.6, 4.5, 0.9, c, 1.4, 0.12); g.fx.ring(e.x, e.z, 0.4, 2.6, 0.7, c, 1.2, 2.2); }
}
function drawJam(g, c2, P, k, S, ti) {
  const C = ROLE.jam, t = g.time;
  for (const e of g.enemies) {
    if (!e.alive || !e.def || e.def.arch !== 'jam' || !(t - e.jamAt < 0.5)) continue;
    // the patch sits near the jammer, not on it, and drifts: it says "about here"
    const ph = (e.t || 0) * 0.23, [a, b] = P(e.x + Math.sin(ph) * C.off, e.z + Math.cos(ph * 1.7) * C.off), r = C.r * 0.5 * k;
    if (a < -r || b < -r || a > S + r || b > S + r) continue;
    c2.save(); c2.beginPath(); c2.arc(a, b, r, 0, 6.283); c2.clip();
    c2.fillStyle = ti ? '#0a1210' : '#efe6d6'; c2.fillRect(a - r, b - r, r * 2, r * 2);
    for (let i = 0; i < 26; i++) { const x = a + (Math.random() * 2 - 1) * r, y = b + (Math.random() * 2 - 1) * r, w = ti ? 1 + Math.random() * 5 : 2 + Math.random() * 3; c2.globalAlpha = 0.25 + Math.random() * 0.5; c2.fillStyle = ti ? (i % 3 ? '#3a6a58' : '#9ae8ff') : (i % 3 ? '#ffffff' : '#f6c9d4'); if (ti) c2.fillRect(x, y, w, 1); else { c2.beginPath(); c2.arc(x, y, w, 0, 6.283); c2.fill(); } }
    c2.restore(); c2.globalAlpha = 0.6 + 0.3 * Math.sin(t * 6); c2.strokeStyle = ti ? '#ffb02e' : '#d8442f'; c2.lineWidth = 1; c2.setLineDash([3, 2]); c2.beginPath(); c2.arc(a, b, r - 0.5, 0, 6.283); c2.stroke(); c2.setLineDash([]); c2.globalAlpha = 1;
  }
}
// Decoy (kind a_decoy): false marks near the player. Each is the decoy's own (it goes when the decoy does) and a faint line
// shows where it came from.
export function decoyTick(e, dt, tgt, dist, active) {
  const g = e.game, C = ROLE.decoy;
  const F = e.fakes || (e.fakes = []);
  for (let i = F.length - 1; i >= 0; i--) { const h = F[i]; if (h.dead || h.t >= h.T) { if (!h.dead) { g.fx.dust(h.x, h.z, 3, 0.3, 1); if (!(g._fakeSay > g.time)) { g._fakeSay = g.time + 14; g.floatText(h.x, 2.4, h.z, war() ? 'FALSE ECHO' : 'Only pretend!', war() ? 'grim' : 'cozy'); } } F.splice(i, 1); } }
  if (e.dcd === undefined) e.dcd = rand(1.5, 3);
  if ((e.dcd -= dt) > 0 || !active || !tgt.isPlayer || !e.los || dist > C.range) return;
  e.dcd = rand(C.every[0], C.every[1]);
  const a0 = rand(6.283), c = teleColor('fake');
  for (let i = 0; i < C.n; i++) {
    const a = a0 + i * (6.283 / C.n) + rand(-0.5, 0.5), r = rand(1.2, C.near), x = tgt.x + Math.sin(a) * r, z = tgt.z + Math.cos(a) * r;
    F.push(tele(g).circle(x, z, C.r, C.T + i * 0.15, 'fake', e));
    g.fx.beam(e.x, 2.3, e.z, x, 0.3, z, c, 0.04, 0.25, 1.2);
  }
  e.tellT = Math.max(e.tellT, 0.3); g.audio.playAt('beep', e.x, e.z, { pitch: 2.6, vol: 0.16 });
}

// ---------------------------------------------------------------------------------------------
// Once a frame (through moves.js): give back what the fallen were using, and draw the paint mark.
function tick(g, dt) {
  const F = g.roleFx;
  if (F) {
    for (const R of F.rigs) if (R.e && (!R.e.alive || !R.e.sg || R.e.sg.rig !== R)) F.free(R);
    for (const R of F.rings) if (R.e && (!R.e.alive || !R.e.sg || R.e.sg.ring !== R)) F.free(R);
  }
  const P = g.paint; if (!P || !P.by) return;
  const e = P.by, pl = g.player, C = ROLE.spot, V = fxOf(g).paint;
  if (!e.alive || g.time - P.seen > C.hold || !pl || !pl.alive) {
    if (P.on && pl && pl.alive && g.state === 'play') g.floatText(pl.x, 3.8 + (pl.gy || 0), pl.z, war() ? 'PAINT LOST' : 'Lost the table!', war() ? 'grim' : 'cozy');
    P.by = null; P.on = false; P.k = 0; V.grp.visible = V.line.visible = false; return;
  }
  const c = teleColor('sweep'), y = (pl.gy || 0) + (pl.y || 0), on = P.on, fl = on ? 1 : (Math.sin(g.time * 26) > 0 ? 0.7 : 0.25);
  V.grp.visible = V.line.visible = true;
  V.grp.position.set(pl.x, (pl.gy || 0) + 0.14, pl.z); V.grp.rotation.y = g.time * (on ? 2.4 : 1); V.ring.scale.setScalar(on ? 2.1 + 0.15 * Math.sin(g.time * 8) : 3.6 - 1.5 * P.k);
  V.ring.material.color.set(c); V.ring.material.opacity = 0.95 * fl;
  const ax = e.x, ay = (e.gy || 0) + 2.3 + (e.y || 0), az = e.z, bx = pl.x, by = y + 1.5, bz = pl.z, w = on ? 0.07 : 0.035;
  V.line.position.set(ax, ay, az); V.line.lookAt(_v.set(bx, by, bz)); V.line.scale.set(w, w, Math.max(0.01, hyp(bx - ax, by - ay, bz - az)));
  V.line.material.color.set(c); V.line.material.opacity = (on ? 0.75 : 0.4) * fl;
}
registerMoves({}, tick);

// everything this file draws exists, hidden, before the loading screen closes (docs/PERFORMANCE.md, rule 1)
warm.add('roles', (ctx) => { try { fxOf(ctx.battle); } catch (e) { report('roles:warm', e); } });
