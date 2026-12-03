// @ts-check
// The swarm tier: small hostiles that come in dozens.
// A unit is a plain object with the same surface as an Enemy (x, z, radius, alive, takeDamage, knock, def, team, ...), and it
// sits in battle.enemies, so shots, blasts, abilities, nearestEnemy, the minimap and the wave logic treat it as any other hostile.
// What differs is the cost: no rig, no pathfinding, no mesh of its own. All units of a kind are drawn as two instanced meshes
// (body and moving part), steered by flocking over a spatial hash and the level's flow field, and they never fire: each kind
// has one marked group action instead. This file also runs the surges (battle.horde), the nests, and the far level-of-detail of
// full frames (bake.js lodMech), because all three are about how many hostiles the field can carry.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder, toonMat } from '../gfx/build.js';
import { ENEMY_DEFS } from './enemies.js';
import { noteFallen } from './archetypes.js';
import { Theme } from '../core/theme.js';
import { rand, clamp } from '../core/util.js';
import { tele } from './telegraph.js';
import { lodMech, LOD } from '../mech/bake.js';
import { SWARM, HORDES, NESTS, NEST } from '../data/hordes.js';
import { ARMOUR, hitClass, hitMul, liftOf, payOf, dmgLiftOf } from '../data/tough.js';
const SWARM_DEF = { swarm: true }; // (how the second pass reads a swarm attack: dmgLiftOf)
import { ROLES_OFF } from './roles.js';
import { bossFight } from './bosskit.js';

// The kinds themselves are rows of the hostile table (enemies.js spreads SWARM_KINDS into ENEMY_DEFS with swarm: true), so
// spawnGroup, the director and mission data name them like any other type; battle.js hands such a spawn to make() below.

const MAXI = 64; // instances per kind
const ROOT = new THREE.Object3D(); // stands in for the scene node other code may expect a hostile to have
const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _o = { x: 0, z: 0 };
const TINT = [[1, 1, 1], [1, 0.86, 0.9], [0.88, 1, 0.92], [0.9, 0.92, 1], [1, 0.97, 0.82]];

// ---------------------------------------------------------------------------------------------------------------
// models: [body, moving part], built once per battle and layer
export function models(kind, war) { // (exported for the mission list's guest pictures)
  const b = new Builder(), l = new Builder();
  if (kind === 'floater') {
    if (war) { // a rotor ball with one red eye
      b.ball(0x8690a0, 0.3, 1).torus(0x23252d, 0.31, 0.05, 0, 0, 0, Math.PI / 2, 0, 0, 10).box(0xff4030, 0.2, 0.1, 0.06, 0, 0.02, 0.29).box(0x23252d, 0.3, 0.05, 0.08, 0, 0.1, 0.27);
      b.sym((s) => { b.cbox(0x6a707a, 0.12, 0.2, 0.3, s * 0.36, -0.04, -0.02, 0.03); b.cone(0x9aa3b2, 0.04, 0.2, 4, s * 0.2, -0.3, 0.14, Math.PI); });
      b.cyl(0x23252d, 0.04, 0.04, 0.2, 5, 0, 0.36, 0);
      l.box(0x9aa3b2, 1.0, 0.03, 0.1).box(0x9aa3b2, 0.1, 0.03, 1.0).cyl(0x23252d, 0.07, 0.07, 0.06, 6);
    } else { // a round sweet under a paper propeller
      b.ball(0xff9ac8, 0.31, 1, 0, 0, 0, 1, 0.92, 1);
      for (let i = 0; i < 7; i++) { const a = i * 0.9, y = 0.12 + (i % 3) * 0.07; b.box([0xffe37a, 0x7ad8e8, 0xffffff, 0x9ae06a][i % 4], 0.1, 0.035, 0.035, Math.sin(a) * 0.24, y, Math.cos(a) * 0.24, 0, a, 0.5); }
      b.sym((s) => { b.box(0x3a2a30, 0.06, 0.08, 0.04, s * 0.11, 0.03, 0.29); b.box(0xff6aa0, 0.08, 0.04, 0.03, s * 0.2, -0.05, 0.26); });
      b.box(0x3a2a30, 0.1, 0.025, 0.03, 0, -0.07, 0.3).cyl(0xfff2d8, 0.03, 0.03, 0.16, 5, 0, 0.34, 0);
      l.box(0xfff2d8, 0.9, 0.03, 0.14).box(0xffd0e0, 0.14, 0.03, 0.9).ball(0xff6aa0, 0.07, 0, 0, 0.03, 0);
    }
  } else if (kind === 'scuttler') {
    if (war) { // a low armoured tick on blade legs
      b.cbox(0x767f8c, 0.56, 0.2, 0.72, 0, 0.28, 0, 0.06).cbox(0x9aa3b2, 0.4, 0.1, 0.46, 0, 0.42, -0.06, 0.04).box(0xffb020, 0.5, 0.05, 0.1, 0, 0.36, -0.3).box(0xff4030, 0.3, 0.07, 0.05, 0, 0.3, 0.37);
      b.sym((s) => { b.cone(0x9aa3b2, 0.05, 0.24, 4, s * 0.16, 0.3, 0.46, Math.PI / 2); });
      l.sym((s) => { for (let i = 0; i < 3; i++) { l.box(0x9aa3b2, 0.36, 0.04, 0.06, s * 0.42, 0.24, 0.24 - i * 0.24, 0, s * (0.4 - i * 0.4), s * -0.5); l.box(0x23252d, 0.05, 0.26, 0.05, s * 0.6, 0.11, 0.3 - i * 0.3, 0, 0, s * 0.2); } });
    } else { // a cookie on six stubby legs
      b.cyl(0xd9a45c, 0.36, 0.38, 0.17, 10, 0, 0.3, 0).cyl(0xe8bd7a, 0.3, 0.36, 0.05, 10, 0, 0.41, 0);
      for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.3, r = 0.1 + (i % 3) * 0.08; b.ball(0x5a3320, 0.055, 0, Math.sin(a) * r, 0.44, Math.cos(a) * r - 0.04); }
      b.sym((s) => { b.box(0x3a2a20, 0.06, 0.08, 0.04, s * 0.1, 0.3, 0.37); b.box(0xff8a9a, 0.07, 0.035, 0.03, s * 0.2, 0.25, 0.35); });
      l.sym((s) => { for (let i = 0; i < 3; i++) l.cbox(0x8a5a2c, 0.1, 0.24, 0.1, s * 0.32, 0.12, 0.22 - i * 0.22, 0.03); });
    }
  } else { // hopper
    if (war) { // a spiked charge on a piston foot
      b.ball(0x8f9482, 0.33, 1, 0, 0.62, 0).torus(0x23252d, 0.33, 0.05, 0, 0.62, 0, Math.PI / 2, 0, 0, 10).box(0xffb020, 0.16, 0.16, 0.06, 0, 0.66, 0.31).box(0xff4030, 0.08, 0.08, 0.07, 0, 0.66, 0.32);
      for (let i = 0; i < 5; i++) { const a = i * 1.257; b.cone(0x9aa3b2, 0.07, 0.24, 4, Math.sin(a) * 0.36, 0.72, Math.cos(a) * 0.36, Math.PI / 2 - 0.5, a, 0); }
      b.cone(0x9aa3b2, 0.07, 0.24, 4, 0, 1.02, 0);
      l.cyl(0x9aa3b2, 0.06, 0.06, 0.4, 6, 0, 0.2, 0).cyl(0x23252d, 0.24, 0.28, 0.07, 8, 0, 0.035, 0).cyl(0x3c4148, 0.1, 0.1, 0.12, 6, 0, 0.3, 0);
    } else { // a jelly bean on a spring
      b.ball(0x8fe06a, 0.3, 1, 0, 0.66, 0, 1, 1.32, 0.95).ball(0xc8f5a8, 0.1, 0, -0.12, 0.86, 0.2, 1, 1.4, 0.5);
      b.sym((s) => { b.box(0x2a3a22, 0.06, 0.09, 0.04, s * 0.1, 0.7, 0.28); b.box(0xff8a9a, 0.07, 0.035, 0.03, s * 0.19, 0.62, 0.25); });
      b.box(0x2a3a22, 0.1, 0.025, 0.03, 0, 0.6, 0.28);
      l.torus(0xfff2d8, 0.13, 0.03, 0, 0.1, 0, Math.PI / 2, 0, 0, 8).torus(0xfff2d8, 0.13, 0.03, 0, 0.2, 0, Math.PI / 2, 0, 0, 8).torus(0xfff2d8, 0.13, 0.03, 0, 0.3, 0, Math.PI / 2, 0, 0, 8).cyl(0xffd0a0, 0.2, 0.22, 0.05, 8, 0, 0.025, 0);
    }
  }
  return [b, l];
}

// ---------------------------------------------------------------------------------------------------------------
class Unit {
  /** @type {any} */ called;
  /** @type {number} */ leap = 0;
  /** @type {number} */ hs = 0;
  /** @type {number} */ ox = 0;
  /** @type {number} */ oz = 0;
  /** @type {boolean} */ quit = false;
  /** @type {any} */ sp = false;
  /** @type {number} */ sx = 0;
  /** @type {number} */ sz = 0;
  /** @type {boolean} */ eng = false;
  /** @type {boolean} */ mobOn = false;

  /** @type {boolean} */ isSwarm = true;

  constructor(sw, type, x, z, opts = {}) {
    const g = sw.g, def = ENEMY_DEFS[type];
    this.game = g; this.sw = sw; this.def = def; this.kind = def.kind; this.type = 'swarm'; this.swarmType = type; this.team = 1; this.name = def.name; this.isSwarm = true;
    this.x = x; this.z = z; this.y = 0; this.gy = 0; this.vx = 0; this.vz = 0; this.kx = 0; this.kz = 0;
    this.radius = def.radius; this.maxHp = this.hp = def.hp * (1 + g.tier * 0.09) * (opts.hpMul || 1) * (opts.soft ? 1 : liftOf(type, def)); // (the second toughness pass: data/tough.js liftSwarm)
    this.alive = true; this.isBoss = false; this.root = ROOT; this.pal = sw.pal;
    this.heading = this.aim = Math.atan2(-x, -z); this.t = rand(10); this.flash = 0; this.pop = 0;
    this.orb = rand(6.283); this.orbR = this.kind === 'floater' ? rand(3.4, 6.2) : rand(2.6, 4.4); this.spin = Math.random() < 0.5 ? 1 : -1;
    this.tint = sw.war ? 0 : (Math.random() * TINT.length) | 0; this.hop = rand(0.2, 0.7); this.air = 0; this.hx = 0; this.hz = 0;
    this.stunT = 0; this.slowT = 0; /** @type {any} */ this.act = null; this.h = opts.horde || null; this.nest = opts.nest || null; this.hN = (Math.random() * 6) | 0;
    this.state = opts.noDrop ? 'fight' : 'drop'; this.dropT = opts.noDrop ? 0 : 0.35; this.untargetable = !opts.noDrop; this.grow = opts.noDrop ? 0 : 1;
    this.hd = opts.handler || null; this.sqd = opts.squad && typeof opts.squad === 'object' ? opts.squad : null; /** @type {any} */ this.mode = null; this.modeF = null; this.lat = rand(-1, 1); this.fleeT = 0; this.ax = x; this.az = z; // its handler and the job that gives it (Swarm._orders)
  }
  update() {} // the swarm steers all its units in one pass (Swarm.update)
  dispose() {}
  knock(vx, vz) { this.kx += vx; this.kz += vz; const l = Math.hypot(this.kx, this.kz); if (l > 16) { this.kx *= 16 / l; this.kz *= 16 / l; } }
  takeDamage(d, info = {}) {
    if (!this.alive || this.untargetable) return 0;
    if (!ARMOUR.off) d *= hitMul('swarm', info.wc !== undefined ? info.wc : hitClass(info.kind, d), d); // the swarm is weak to area hits (data/tough.js ARMOUR; cmb-armour)
    this.hp -= d; this.flash = 0.16; this.pop = 0.3;
    if (info.dx !== undefined) this.knock(info.dx * Math.min(7, 2 + d * 0.12), info.dz * Math.min(7, 2 + d * 0.12));
    if (this.hp <= 0) this.die();
    return d;
  }
  // A small one goes with a puff (market) or a splat (war): never a wreck, never remains.
  die(silent) {
    if (!this.alive) return;
    this.alive = false;
    const g = this.game, fx = g.fx, sw = this.sw, y = this.y + (this.kind === 'floater' ? 0 : 0.4);
    if (sw.war) { fx.sparks(this.x, y, this.z, 4, 0xffa060, 6); if (fx.splat && Math.random() < 0.6) fx.splat(this.x, this.z, 0.5); }
    else { fx.dust(this.x, this.z, 3, 0.35, 0.6); if (fx._stars) fx._stars(this.x, y + 0.2, this.z, 2, 0.5); }
    if (silent) return;
    noteFallen(g, this.swarmType, this.x, this.z); // a Relink Frame nearby can set it back out (archetypes.js)
    if (g.audio && (sw.sndT || 0) <= 0) { sw.sndT = 0.06; g.audio.play('ehit', { vol: 0.35, pitch: 1.5 + Math.random() * 0.4 }); }
    if (g.player && g.player.onKill) g.player.onKill(this);
    g.stats.swarm = (g.stats.swarm || 0) + 1;
    if (Math.random() < SWARM.scrapChance) g.dropScrap(this.x, this.z, this.def.scrap * (1 + g.tier * 0.06) * payOf(this.swarmType, this.def));
    sw.killAcc += SWARM.killRate;
    if (sw.killAcc >= 1) { sw.killAcc -= 1; g.stats.kills++; g.onEnemyDeath(this); } // one in a few counts in full: tally, combo, pickups, a cheer
  }
}

// ---------------------------------------------------------------------------------------------------------------
export class Swarm {
  /** @type {number} */ ordT = 0;
  /** @type {number} */ stillT = 0;
  /** @type {number} */ mobK = 1;

  constructor(g) {
    this.g = g; this.war = Theme.idx === 1; /** @type {Unit[]} */ this.units = []; /** @type {Record<string, any>} */ this.sets = {}; this.killAcc = 0; /** @type {any[]} */ this.acts = []; /** @type {Record<string, number>} */ this.actT = { floater: rand(3, 5), scuttler: rand(2.5, 4), hopper: rand(3, 5) };
    this.pal = this.war ? { A: 0x4a5160, B: 0xff4030, M: 0x3c4148 } : { A: 0xff9ac8, B: 0xd9a45c, M: 0x8fe06a };
    this.mat = toonMat();
    if (this.war) { this.mat.userData.rim.value = 1.6; this.mat.userData.rimColor.value.set(0xffa070); }
    this.mat.userData.char.value = 0.5;
    this.grid = new Map(); /** @type {Unit[][]} */ this._bPool = []; this.frame = 0; this.sndT = 0; this.lodT = 0;
    /** @type {any} */ this.horde_ = null; this.fired = new Set(); this.plan = HORDES[g.mission && g.mission.id] || [];
    /** @type {any[]} */ this.nests = [];
    g.horde = (spec) => this.horde(spec);
    for (const k of ['floater', 'scuttler', 'hopper']) this._set(k);
    try { this._nests(); } catch (e) { report('swarm:nests', e); }
  }
  is(type) { const d = ENEMY_DEFS[type]; return !!(d && d.swarm); }
  count(kind) { let n = 0; for (const u of this.units) if (u.alive && (!kind || u.kind === kind)) n++; return n; }

  // one unit, now. Returns null when the field is full.
  make(type, x, z, opts = {}) {
    if (this.units.length >= SWARM.cap + 8 || this.count(ENEMY_DEFS[type].kind) >= MAXI) return null;
    const u = new Unit(this, type, x, z, opts);
    this.units.push(u);
    return u;
  }
  add(type, x, z, opts) { const u = this.make(type, x, z, opts); if (u) { this.g.enemies.push(u); if (this.g.entries) this.g.entries.stamp(u, opts && opts.handler ? 'brood' : opts && opts.nest ? 'nest' : opts && opts.horde ? 'horde' : 'swarm'); } return u; } // seam (entries.js): every hostile carries the way it came in

  // ------------------------------------------------------------------ swarms with a job (numbers: SWARM.handler / screen / harass / mob)
  // A handler lets some out. They work for its squad (_post) and scatter when it is defeated. Returns how many came out.
  release(hd, n = SWARM.handler.batch) {
    const H = SWARM.handler; let own = 0, made = 0;
    if (ROLES_OFF) return -1; // (the caller then lets them out the old way)
    for (const u of this.units) if (u.alive && u.hd === hd) own++;
    n = Math.min(n, H.live - own, SWARM.cap - this.count());
    for (let i = 0; i < n; i++) {
      const a = rand(6.283), u = this.add(hd.def.brood || 'swarm', hd.x + Math.sin(a) * (hd.radius + 0.6), hd.z + Math.cos(a) * (hd.radius + 0.6), { noDrop: true, handler: hd });
      if (!u) break; u.grow = 1; u.knock(Math.sin(a) * 5, Math.cos(a) * 5); made++;
    }
    if (made) this.g.audio.play('spawn', { vol: 0.4 });
    return made;
  }
  // For a squad template: put the free small ones within r of `anchor` (a hostile; its squad's order applies, or `mode`) to work.
  order(mode, anchor, r = 30) { let n = 0; for (const u of this.units) if (u.alive && !u.hd && Math.hypot(u.x - anchor.x, u.z - anchor.z) < r) { u.hd = anchor; u.modeF = mode || null; n++; } return n; }
  // On a timer: each handled unit's order, and what it needs to carry it out (where the squad's front is, whether the player is pinned).
  _orders(dt) {
    if (ROLES_OFF || (this.ordT = (this.ordT || 0) - dt) > 0) return; this.ordT = 0.4;
    const g = this.g, pl = g.player, H = SWARM.handler, M = SWARM.mob, HR = SWARM.harass;
    this.stillT = Math.hypot(pl.vx || 0, pl.vz || 0) < M.slow ? (this.stillT || 0) + 0.4 : 0;
    let mob = false;
    for (const u of this.units) {
      const hd = u.hd; if (!u.alive || (!hd && !u.sqd)) continue;
      if (hd && !hd.alive) { // its handler is gone: run, and some stop for good
        u.hd = null; u.mode = null; u.modeF = null; u.fleeT = rand(H.flee[0], H.flee[1]); u.ax = hd.x; u.az = hd.z; u.quit = Math.random() < H.quit;
        if (!hd._gone) { hd._gone = true; g.floatText(hd.x, 3.6, hd.z, this.war ? 'HANDLER DOWN // SWARM SCATTERS' : 'The chicks scatter!', this.war ? 'grim' : 'cozy'); g.audio.play('glitch', { vol: 0.25 }); }
        continue;
      }
      const sq = hd ? hd.squad : u.sqd; // (a template's own screen arrives with its squad as the spawn option, and has no handler)
      if (!hd && !(sq.members && sq.members.length)) { u.sqd = null; u.mode = null; continue; } // that squad is gone: the plain flock again
      u.mode = u.modeF || (sq && (sq.swarm || H.tpl[sq.tpl])) || H.mode;
      let fx = 0, fz = 0, n = 0, seen = !!(hd && hd.los), eng = false;
      if (sq) for (const m of sq.members) { if (!m.alive) continue; if (m.los) seen = true; if (m.role === 'front') { fx += m.x; fz += m.z; n++; if (Math.hypot(m.x - pl.x, m.z - pl.z) < HR.engage) eng = true; } }
      const ld = hd || (sq && sq.leader) || (sq && sq.members[0]);
      if (n) { u.ax = fx / n; u.az = fz / n; } else if (ld) { u.ax = ld.x; u.az = ld.z; }
      u.sp = u.mode === 'screen' && !!sq && !!g.tactics && !!g.tactics.screenPoint && g.tactics.screenPoint(sq, _o); if (u.sp) { u.sx = _o.x; u.sz = _o.z; } // seam (cmb-squads): where a formed pack wants its screen
      u.eng = eng; u.mobOn = this.stillT >= M.still || !seen; if (u.mode === 'mob' && u.mobOn) mob = true;
    }
    this.mobK = mob ? M.haste : 1;
  }
  // Where a unit with a job wants to be (false: no job just now, its usual ring round the player).
  _post(u, pl, o) {
    const m = u.mode;
    if (m === 'screen') { const S = SWARM.screen, dx = pl.x - u.ax, dz = pl.z - u.az, d = Math.hypot(dx, dz) || 1; if (d < S.min) return false; const ux = dx / d, uz = dz / d, lat = u.lat * S.wid + Math.sin(u.t * 1.3 + u.orb) * S.sway, a = Math.min(S.ahead, d * 0.5); o.x = (u.sp ? u.sx : u.ax + ux * a) + uz * lat; o.z = (u.sp ? u.sz : u.az + uz * a) - ux * lat; return true; }
    if (m === 'harass') { if (!u.eng) return false; const H = SWARM.harass, a = (pl.aim || 0) + Math.PI + u.lat * H.arc; o.x = pl.x + Math.sin(a) * H.r; o.z = pl.z + Math.cos(a) * H.r; return true; }
    if (m === 'mob') { const M = SWARM.mob, r = u.mobOn ? M.r : u.orbR * M.wait; o.x = pl.x + Math.sin(u.orb) * r; o.z = pl.z + Math.cos(u.orb) * r; return true; }
    return false;
  }

  _set(kind) {
    let S = this.sets[kind]; if (S) return S;
    const [b, l] = models(kind, this.war), mk = (bd, shadow) => {
      const grp = bd.build(this.mat), src = grp.userData.solid, im = new THREE.InstancedMesh(src.geometry, this.mat, MAXI);
      im.count = 0; im.castShadow = shadow; im.receiveShadow = false; im.frustumCulled = false; im.userData.dyn = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, _c.setRGB(1, 1, 1)); if (im.instanceColor) im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.g.scene.add(im); return im;
    };
    S = this.sets[kind] = { body: mk(b, true), limb: mk(l, false) };
    return S;
  }

  // ------------------------------------------------------------------ steering
  update(dt) {
    const g = this.g, pl = g.player, W = g.world;
    this.frame++; this.sndT -= dt;
    /** @type {any} */ (THREE.Object3D)._hpFrame = (/** @type {any} */ (THREE.Object3D)._hpFrame || 0) + 1; // far frames resting this frame stamped their root with this number (Mech.update); see pixel.js
    if (g.state === 'play') { this._hordeTick(dt); this._nestTick(dt); }
    this._lod(dt);
    const U = this.units;
    if (!U.length) { for (const k in this.sets) { this.sets[k].body.count = 0; this.sets[k].limb.count = 0; } return; }
    // drop the fallen, hash the rest
    let w = 0; for (let i = 0; i < U.length; i++) if (U[i].alive) U[w++] = U[i]; U.length = w;
    const G = this.grid, bp = this._bPool;
    for (const c of G.values()) { c.length = 0; bp.push(c); }
    G.clear();
    for (const u of U) { const k = ((u.x * 0.6) | 0) * 4099 + ((u.z * 0.6) | 0); let c = G.get(k); if (c) c.push(u); else { c = bp.pop() || []; c.push(u); G.set(k, c); } }
    this._acts(dt);
    const px = pl.x, pz = pl.z, live = pl.alive && g.state === 'play', lim = W.half - 1;
    if (live) this._orders(dt);
    const SC = g.tactics && g.tactics.scatter, scOn = !!SC && SC.until > g.time && !ROLES_OFF; // a leader or an elite has just fallen near them (tactics.js scatterAt)
    for (const u of U) {
      u.t += dt; if (u.flash > 0) u.flash -= dt; if (u.pop > 0) u.pop = Math.max(0, u.pop - dt * 2.4); if (u.grow > 0) u.grow = Math.max(0, u.grow - dt * 3.5);
      if (u.state === 'drop') { u.dropT -= dt; u.y = 9 * Math.max(0, u.dropT / 0.35) + (u.kind === 'floater' ? 1.6 : 0); if (u.dropT <= 0) { u.state = 'fight'; u.untargetable = false; u.pop = 0.4; } continue; }
      if (u.stunT > 0) { u.stunT -= dt; u.vx *= 0.8; u.vz *= 0.8; }
      if (u.slowT > 0) u.slowT -= dt;
      const def = u.def, fly = def.fly; let mx = 0, mz = 0, sp = def.speed * (u.slowT > 0 ? 0.45 : 1);
      const dx = px - u.x, dz = pz - u.z, d = Math.hypot(dx, dz) || 1, A = u.act;
      if (u.stunT > 0) sp = 0;
      else if (A && A.alive) { // gather for the group action, then carry it out
        const tx_ = A.gx + u.ox, tz_ = A.gz + u.oz, qx = tx_ - u.x, qz = tz_ - u.z, q = Math.hypot(qx, qz);
        if (A.kind === 'stomp') { if (A.leapt) { mx = u.hx; mz = u.hz; sp = u.air > 0 ? u.hs || 0 : 0; } else sp = 0; } // hoppers hold still, then leap as one
        else if (A.go) { mx = A.dx; mz = A.dz; sp = A.speed; } else if (q > 0.3) { mx = qx / q; mz = qz / q; sp *= q > 3 ? 1.5 : 1; } else sp = 0;
      } else if (!live) { mx = -dx / d; mz = -dz / d; sp *= 0.4; }
      else if (u.fleeT > 0 || (scOn && Math.hypot(u.x - SC.x, u.z - SC.z) < SC.r)) { // scattering: from where its handler fell, or from a fallen leader
        const fx_ = u.fleeT > 0 ? u.ax : SC.x, fz_ = u.fleeT > 0 ? u.az : SC.z, ex = u.x - fx_, ez = u.z - fz_, el = Math.hypot(ex, ez) || 1;
        mx = ex / el + Math.sin(u.t * 9) * 0.4; mz = ez / el + Math.cos(u.t * 9) * 0.4; sp *= 1.25;
        if (u.fleeT > 0 && (u.fleeT -= dt) <= 0 && u.quit) { u.die(true); continue; }
      }
      else if (u.kind === 'hopper') { // rest, then a hop toward a spot around the player
        if (u.air > 0) { mx = u.hx; mz = u.hz; sp = 7.4; }
        else if ((u.hop -= dt) <= 0) {
          u.hop = rand(0.35, 0.65); u.air = 0.42; u.orb += u.spin * 0.5;
          const job = u.mode && this._post(u, pl, _o), tx_ = job ? _o.x : px + Math.sin(u.orb) * u.orbR, tz_ = job ? _o.z : pz + Math.cos(u.orb) * u.orbR;
          if (d > 12 && g.flow && W.flowDir && W.flowDir(g.flow, u.x, u.z, _o)) { u.hx = _o.x; u.hz = _o.z; } else { const qx = tx_ - u.x, qz = tz_ - u.z, q = Math.hypot(qx, qz) || 1; u.hx = qx / q; u.hz = qz / q; }
          sp = 0;
        } else sp = 0;
      } else { // floaters drift round the player in a loose cloud; scuttlers circle close in a pack
        u.orb += u.spin * dt * (u.kind === 'floater' ? 0.5 : 1.3);
        const job = u.mode && this._post(u, pl, _o), tx_ = job ? _o.x : px + Math.sin(u.orb) * u.orbR, tz_ = job ? _o.z : pz + Math.cos(u.orb) * u.orbR;
        if (!fly && !job && d > 12 && g.flow && W.flowDir && W.flowDir(g.flow, u.x, u.z, _o)) { mx = _o.x; mz = _o.z; }
        else { const qx = tx_ - u.x, qz = tz_ - u.z, q = Math.hypot(qx, qz) || 1; mx = qx / q; mz = qz / q; if (q < 1) sp *= q; }
      }
      // keep apart: neighbours in this cell and the eight round it, plus heavy frames so swarmers part around ankles
      let sx = 0, sz = 0; const cx = (u.x * 0.6) | 0, cz = (u.z * 0.6) | 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = G.get((cx + i) * 4099 + cz + j); if (!c) continue; for (const o of c) { if (o === u || o.def.fly !== fly) continue; const ex = u.x - o.x, ez = u.z - o.z, e2 = ex * ex + ez * ez; if (e2 < 0.9 && e2 > 1e-6) { const e = Math.sqrt(e2), k = (0.95 - e) / e; sx += ex * k; sz += ez * k; } } }
      if (!fly && g.frameEnemies) {
        const frames = g.frameEnemies;
        for (let fi = 0; fi < frames.length; fi++) {
          const f = frames[fi];
          if (!f.alive || (f.def && f.def.fly)) continue;
          const ex = u.x - f.x, ez = u.z - f.z, rr = f.radius + u.radius + 0.25;
          if (Math.abs(ex) >= rr || Math.abs(ez) >= rr) continue;
          const e2 = ex * ex + ez * ez;
          if (e2 < rr * rr && e2 > 1e-6) { const e = Math.sqrt(e2), fk = ((rr - e) / e) * 1.4; sx += ex * fk; sz += ez * fk; }
        }
      }
      const k = 1 - Math.exp(-(fly ? 4 : 9) * dt);
      u.vx += (mx * sp + sx * 5 - u.vx) * k; u.vz += (mz * sp + sz * 5 - u.vz) * k;
      u.kx *= Math.exp(-5 * dt); u.kz *= Math.exp(-5 * dt);
      u.x += (u.vx + u.kx) * dt; u.z += (u.vz + u.kz) * dt;
      if (fly) { u.x = clamp(u.x, -lim, lim); u.z = clamp(u.z, -lim, lim); } else W.collide(u);
      const v = Math.hypot(u.vx, u.vz); if (v > 0.6) { let da = Math.atan2(u.vx, u.vz) - u.heading; da = Math.atan2(Math.sin(da), Math.cos(da)); u.heading += clamp(da, -12 * dt, 12 * dt); } u.aim = u.heading;
      if (!fly && (this.frame + u.hN) % 6 === 0 && W.heightAt) u.gy = W.heightAt(u.x, u.z) || 0;
      if (fly) u.y = 1.6 + Math.sin(u.t * 2.3) * 0.22 + (A && A.alive && A.kind === 'pop' ? -0.5 * A.k : 0);
      else if (u.air > 0) { u.air -= dt; const a = clamp(1 - u.air / 0.42, 0, 1); u.y = u.gy + Math.sin(a * Math.PI) * (u.leap || 1.2); if (u.air <= 0) { u.pop = 0.35; u.leap = 0; if (Math.random() < 0.3) g.fx.dust(u.x, u.z, 1, 0.25, 0.3); } }
      else u.y = u.gy;
    }
    this._draw();
  }

  _draw() {
    const n = {}; for (const k in this.sets) n[k] = 0;
    for (const u of this.units) {
      if (!u.alive) continue;
      const S = this._set(u.kind), i = n[u.kind] = (n[u.kind] || 0); if (i >= MAXI) continue; n[u.kind] = i + 1;
      const v = Math.hypot(u.vx, u.vz), sq = u.pop * 0.5, g0 = 1 - u.grow, sc = (u.kind === 'floater' ? 1 : 1.05) * g0;
      let pitch = 0, roll = 0;
      if (u.kind === 'floater') { pitch = clamp(v * 0.05, 0, 0.4); roll = Math.sin(u.t * 3.1) * 0.12; } else if (u.kind === 'scuttler') roll = Math.sin(u.t * 24) * 0.07 * Math.min(1, v * 0.3);
      else pitch = u.air > 0 ? -0.25 : 0;
      _e.set(pitch, u.heading, roll); _q.setFromEuler(_e);
      _m.compose(_p.set(u.x, u.y, u.z), _q, _s.set(sc * (1 + sq), sc * (1 - sq * 0.8), sc * (1 + sq)));
      S.body.setMatrixAt(i, _m);
      // the moving part: a rotor spins, legs rock, a spring stretches in the air
      if (u.kind === 'floater') { _e.set(0, u.t * (this.war ? 34 : 22), 0); _q.setFromEuler(_e); _l.compose(_p.set(0, 0.46, 0), _q, _s.set(1, 1, 1)); }
      else if (u.kind === 'scuttler') { _e.set(Math.sin(u.t * 26) * 0.3 * Math.min(1, v * 0.25), 0, Math.cos(u.t * 26) * 0.2 * Math.min(1, v * 0.25)); _q.setFromEuler(_e); _l.compose(_p.set(0, 0, 0), _q, _s.set(1, 1, 1)); }
      else { const st = u.air > 0 ? 1.5 : 1 - u.pop * 1.4; _l.compose(_p.set(0, u.air > 0 ? -0.18 : 0, 0), _q.identity(), _s.set(1, Math.max(0.35, st), 1)); }
      _m.multiply(_l); S.limb.setMatrixAt(i, _m);
      const T = TINT[u.tint], f = u.flash > 0 ? 2.6 : 1, tl = u.act && u.act.alive && !u.act.go ? 1 + 0.5 * (0.5 + 0.5 * Math.sin(u.t * 30)) : 1;
      _c.setRGB(T[0] * f * tl, T[1] * f * tl, T[2] * f * tl); S.body.setColorAt(i, _c); S.limb.setColorAt(i, _c);
    }
    for (const k in this.sets) { const S = this.sets[k], c = n[k] || 0; for (const im of [S.body, S.limb]) { im.count = c; if (c) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, c * 16); im.instanceMatrix.needsUpdate = true; im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, c * 3); im.instanceColor.needsUpdate = true; } im.visible = c > 0; } }
  }

  // ------------------------------------------------------------------ group actions: the swarm's only attack, always marked first
  _acts(dt) {
    const g = this.g, pl = g.player, T = tele(g), mul = 1 + g.tier * 0.06, live = pl.alive && g.state === 'play';
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const A = this.acts[i]; A.t += dt; A.k = clamp(A.t / A.T, 0, 1);
      let n = 0; for (const u of A.us) if (u.alive && u.stunT <= 0) n++;
      if (!n || !live) { A.alive = false; if (A.h) A.h.cancel(); for (const u of A.us) u.act = null; this.acts.splice(i, 1); continue; }
      if (A.kind === 'stomp' && !A.leapt && A.t >= A.T - 0.42) { A.leapt = true; for (const u of A.us) if (u.alive) { u.air = 0.42; u.leap = 2.4; const qx = A.gx + u.ox - u.x, qz = A.gz + u.oz - u.z, q = Math.hypot(qx, qz) || 1; u.hx = qx / q; u.hz = qz / q; u.hs = q / 0.42; u.vx = u.hx * u.hs; u.vz = u.hz * u.hs; } }
      if (!A.hit && A.t >= A.T) { // it lands
        A.hit = true; const fx = g.fx, c = this.war ? 0xff4030 : 0xff8ab8; let inside = false;
        if (A.kind === 'rush') { const ex = pl.x - A.gx, ez = pl.z - A.gz, al = ex * A.dx + ez * A.dz, ac = ex * A.dz - ez * A.dx; inside = al > -0.5 && al < A.len && Math.abs(ac) < A.wid / 2 + 0.3; A.go = true; A.speed = A.len / 0.5; fx.dust(A.gx, A.gz, 5, 0.5, 1.5); }
        else { inside = Math.hypot(pl.x - A.gx, pl.z - A.gz) < A.r + 0.3; fx.ring(A.gx, A.gz, A.r * 0.3, A.r, 0.3, c, 2); fx.dust(A.gx, A.gz, 6, 0.5, A.r); if (A.kind === 'stomp') fx.shake(0.12); }
        if (inside && !(pl.gy > 2.2)) g.damage(pl, A.dmg * mul * dmgLiftOf('swarm', SWARM_DEF), { x: A.gx, z: A.gz, y: 1.2, kind: 'blast', from: 'swarm' }); // (dmgLiftOf: the second pass, data/tough.js liftDmgSwarm)
        if (A.kind === 'pop') { let k = 0; for (const u of [...A.us].sort((a, b) => Math.hypot(a.x - A.gx, a.z - A.gz) - Math.hypot(b.x - A.gx, b.z - A.gz))) if (u.alive && k++ < 2) u.die(true); g.audio.play('ehit', { vol: 0.5, pitch: 0.8 }); }
      }
      if (A.t >= A.T + (A.kind === 'rush' ? 0.5 : 0.15)) { A.alive = false; for (const u of A.us) u.act = null; this.acts.splice(i, 1); }
    }
    if (!live) return;
    for (const kind of ['scuttler', 'floater', 'hopper']) {
      if ((this.actT[kind] -= dt * (this.mobK || 1)) > 0 || this.acts.length >= SWARM.actions) continue; // (mobbing a pinned player: sooner, SWARM.mob.haste)
      const P = kind === 'floater' ? SWARM.pop : kind === 'scuttler' ? SWARM.rush : SWARM.stomp;
      const near = this.units.filter((u) => u.alive && u.kind === kind && !u.act && u.state === 'fight' && u.stunT <= 0 && Math.hypot(u.x - pl.x, u.z - pl.z) < 11).sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z)).slice(0, P.n);
      if (near.length < 3) { this.actT[kind] = 0.6; continue; }
      this.actT[kind] = rand(SWARM.actEvery[0], SWARM.actEvery[1]);
      const A = { kind: kind === 'floater' ? 'pop' : kind === 'scuttler' ? 'rush' : 'stomp', us: near, t: 0, T: P.t, k: 0, alive: true, dmg: P.dmg, go: false, dx: 0, dz: 0, speed: 0 };
      if (A.kind === 'rush') {
        let cx = 0, cz = 0; for (const u of near) { cx += u.x; cz += u.z; } cx /= near.length; cz /= near.length;
        const ex = pl.x - cx, ez = pl.z - cz, e = Math.hypot(ex, ez) || 1; A.dx = ex / e; A.dz = ez / e; A.gx = cx; A.gz = cz; A.len = P.len; A.wid = P.wid;
        near.forEach((u, i) => { const r = i % 2 ? 1 : -1, row = (i / 2) | 0; u.ox = A.dz * r * 0.5 * (1 + (row % 2)) - A.dx * row * 0.45; u.oz = -A.dx * r * 0.5 * (1 + (row % 2)) - A.dz * row * 0.45; });
        A.h = T.lane(cx, cz, Math.atan2(A.dx, A.dz), P.len, P.wid, P.t, 'rush', A);
      } else {
        A.gx = pl.x; A.gz = pl.z; A.r = P.r;
        near.forEach((u, i) => { const a = (i / near.length) * 6.283, r = A.kind === 'pop' ? P.r * 0.45 : P.r * 0.55; u.ox = Math.sin(a) * r; u.oz = Math.cos(a) * r; });
        A.h = T.circle(A.gx, A.gz, P.r, P.t, 'blast', A);
      }
      for (const u of near) u.act = A;
      this.acts.push(A);
      g.audio.play('charge', { dur: P.t, vol: 0.18 });
    }
  }

  // ------------------------------------------------------------------ surges
  // spec: { waves: [{ list: [[kind, n], ...], entries: 2, with: [[type, n], ...] }, ...] }. Returns false while another surge is running.
  horde(spec) {
    if (this.horde_ || !spec || !spec.waves || !spec.waves.length) return false;
    this.horde_ = { spec, wave: -1, q: /** @type {any[]} */ ([]), left: 0, gap: 0, told: 99, id: {} };
    this._wave();
    return true;
  }
  _wave() {
    const g = this.g, H = this.horde_, pl = g.player, W = g.world; if (!H) return; H.wave++;
    const wv = H.spec.waves[H.wave], n = H.spec.waves.length, c = this.war ? 0xff4030 : 0xff8ab8;
    const pts = [];
    for (let i = 0, tries = 0; i < (wv.entries || 2) && tries < 40; tries++) { const p = W.spawnPoint(pl.x, pl.z); if (pts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 9)) continue; pts.push(p); i++; }
    if (!pts.length) pts.push(W.spawnPoint(pl.x, pl.z));
    let total = 0; for (const [, k] of wv.list) total += k;
    g.banner(n > 1 ? [`A crowd is coming!  ${H.wave + 1} of ${n}`, `HORDE INBOUND // WAVE ${H.wave + 1}/${n}`] : ['A crowd is coming!', 'HORDE INBOUND'], 'warn', 2.6, 'obj:horde-in');
    g.audio.play('spawn'); if (g.fx.shake) g.fx.shake(0.15);
    for (const p of pts) { g.fx.telegraph(p.x, p.z, 3.2, 2.4, c); g.fx.telegraph(p.x, p.z, 1.6, 2.4, c); g.floatText(p.x, 4.2, p.z, this.war ? 'BREACH' : 'Here they come!', 'warn'); }
    // they pour in over a few seconds, a couple at a time from each point
    let i = 0; for (const [type, k] of wv.list) for (let j = 0; j < k; j++) { const p = pts[i % pts.length]; H.q.push({ t: 2.4 + (i / total) * 4.2, type, x: p.x, z: p.z }); i++; }
    H.q.sort((a, b) => a.t - b.t); H.left = total; H.total = total; H.told = total; H.gap = 0; H.pts = pts; H.beamT = 0;
    if (wv.with) pts.forEach((p, k) => { const share = wv.with.map(([t, c2]) => [t, Math.floor(c2 / pts.length) + (k < c2 % pts.length ? 1 : 0)]).filter((x) => x[1] > 0); if (share.length) g.spawnGroup(share, { near: { x: p.x, z: p.z, radius: 2 }, delay: 3 }); });
  }
  _hordeTick(dt) {
    const g = this.g, H = this.horde_;
    if (!H) { // is one due?
      if (!this.plan.length || g.state !== 'play' || bossFight(g)) return; // (seam, bosskit.js: no surge starts during such a fight either)
      for (const h of this.plan) { if (this.fired.has(h) || g.time < h.at) continue; if (g.dyingBoss) return; let full = 0; for (const e of g.enemies) if (e.alive && e.type !== 'swarm' && !e.isBoss) full++; if (full > 13) return; this.fired.add(h); this.horde(h); return; }
      return;
    }
    for (const s of H.q) s.t -= dt;
    while (H.q.length && H.q[0].t <= 0) {
      if (this.count() >= SWARM.cap) break; // the field is full: the rest wait at the gate
      const s = H.q.shift(); if (!s) break; const u = this.add(s.type, s.x + rand(-1.2, 1.2), s.z + rand(-1.2, 1.2), { noDrop: true, horde: H });
      if (!u) { H.left--; continue; }
      u.grow = 1; if ((H.beamT -= 1) <= 0) { H.beamT = 3; g.fx.spawnBeam(s.x, s.z, this.war ? 0xff4030 : 0xffc0d8); }
    }
    let left = H.q.length; for (const u of this.units) if (u.alive && u.h === H) left++;
    H.left = left;
    for (const mark of [10, 5]) if (left <= mark && H.told > mark && H.total > mark + 3) { H.told = mark; g.banner([`${left} left in the crowd`, `HORDE // ${left} LEFT`], 'info', 1.2, 'obj:horde'); }
    H.gap += dt;
    const more = H.wave + 1 < H.spec.waves.length;
    if (more && !H.q.length && (left <= Math.ceil(H.total * 0.25) || H.gap > 20)) { for (const u of this.units) if (u.h === H) u.h = null; this._wave(); return; }
    if (!more && left === 0) {
      this.horde_ = null;
      g.banner(['Crowd cleared!', 'HORDE BROKEN'], 'good', 2.2, 'obj:horde');
      const pl = g.player; g.dropScrap(pl.x, pl.z, 10 + g.tier * 2); if (g.zones && g.zones.orb) g.zones.orb(pl.x + rand(-2, 2), pl.z + rand(-2, 2));
    }
  }

  // ------------------------------------------------------------------ nests
  _nests() {
    const g = this.g, W = g.world, PL = W.plan, cfg = NESTS[g.mission && g.mission.id];
    if (!cfg || !PL || !PL.findSpot || !W.addObstacle) return;
    const sp = g.spawnAt || [0, 0];
    const ds = [...(W.districts || [])].sort((a, b) => Math.hypot(b.x - sp[0], b.z - sp[1]) - Math.hypot(a.x - sp[0], a.z - sp[1]));
    for (let pass = 0; pass < 2 && this.nests.length < cfg.n; pass++) for (const d of ds) {
      if (this.nests.length >= cfg.n) break;
      const p = PL.findSpot({ near: { x: d.x, z: d.z }, minD: pass ? 6 : 3, maxD: Math.max(10, d.r * (pass ? 0.95 : 0.7)), r: 1.8, pad: 1.6, tries: 60 });
      if (!p || Math.hypot(p.x - sp[0], p.z - sp[1]) < 22) continue;
      if (this.nests.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < 24)) continue;
      const b = new Builder();
      if (this.war) { // a squat dispenser: hatch, hazard band, feed hoses, lamps
        b.cyl(0x2a2c32, 1.0, 1.15, 0.4, 8, 0, 0.2, 0).cyl(0x69727e, 0.85, 0.95, 1.1, 8, 0, 0.95, 0).cyl(0xffb020, 0.9, 0.9, 0.2, 8, 0, 1.1, 0).cyl(0x23252d, 0.6, 0.85, 0.3, 8, 0, 1.65, 0).cyl(0x6a707a, 0.4, 0.4, 0.14, 8, 0, 1.86, 0);
        for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; b.cyl(0x8a3a30, 0.09, 0.09, 1.0, 5, Math.sin(a) * 0.98, 0.7, Math.cos(a) * 0.98, 0.25 * Math.cos(a), 0, -0.25 * Math.sin(a)); b.box(0xff4030, 0.14, 0.14, 0.06, Math.sin(a + 0.78) * 0.9, 1.35, Math.cos(a + 0.78) * 0.9, 0, a + 0.78, 0); }
        b.box(0x16181c, 0.7, 0.6, 0.12, 0, 0.6, 0.9);
      } else { // a big biscuit jar with a red lid
        b.cyl(0xe8dcc0, 1.0, 1.1, 0.2, 10, 0, 0.1, 0).cyl(0xbfe8f0, 0.95, 0.95, 1.3, 10, 0, 0.85, 0).cyl(0xd9a45c, 0.8, 0.8, 0.7, 10, 0, 0.6, 0).cyl(0xd8553a, 1.02, 1.02, 0.22, 10, 0, 1.6, 0).ball(0xd8553a, 0.22, 0, 0, 1.82, 0);
        b.box(0xfff2d8, 0.9, 0.5, 0.06, 0, 0.95, 0.95).box(0xd8553a, 0.6, 0.08, 0.07, 0, 1.0, 0.96);
        for (let i = 0; i < 5; i++) { const a = i * 1.3; b.ball(0x5a3320, 0.09, 0, Math.sin(a) * 0.5, 0.98, Math.cos(a) * 0.5); }
      }
      const mesh = b.build(); mesh.position.set(p.x, (W.heightAt ? W.heightAt(p.x, p.z) || 0 : 0), p.z); mesh.rotation.y = Math.atan2(sp[0] - p.x, sp[1] - p.z); mesh.userData.dyn = true; g.scene.add(mesh);
      const ob = W.addObstacle({ x: p.x, z: p.z, hx: 0.9, hz: 0.9, h: 1.9, alive: true, hp: NEST.hp * (1 + g.tier * 0.05), kind: 'nest', mesh, colors: this.war ? [0x3c4148, 0xffb020] : [0xbfe8f0, 0xd8553a], sparks: this.war });
      this.nests.push({ x: p.x, z: p.z, ob, mesh, cfg, t: rand(3, 6), ch: 0, a: mesh.rotation.y, dead: false });
    }
  }
  _nestTick(dt) {
    const g = this.g, pl = g.player;
    for (const N of this.nests) {
      if (N.dead) continue;
      if (!N.ob.alive) { // broken: it stops for good
        N.dead = true; g.floatText(N.x, 3.4, N.z, this.war ? 'DISPENSER DOWN' : 'Jar emptied!', this.war ? 'grim' : 'cozy'); g.dropScrap(N.x, N.z, 12 + g.tier * 2);
        const left = this.nests.filter((q) => !q.dead).length; if (!left && this.nests.length > 1) g.banner(['Every jar is empty', 'ALL DISPENSERS DOWN'], 'good', 2);
        continue;
      }
      const mx = N.x + Math.sin(N.a) * 1.9, mz = N.z + Math.cos(N.a) * 1.9;
      if (N.ch > 0) { // charging: it shudders and a ring closes on its mouth, then the batch comes out
        N.ch -= dt; const k = 1 - N.ch / NEST.charge, s = 1 + Math.sin(k * 40) * 0.035 * k; if (N.mesh.parent) N.mesh.scale.set(s, 1 + k * 0.06, s);
        if (N.ch <= 0) {
          if (N.mesh.parent) N.mesh.scale.set(1, 1, 1);
          for (let i = 0; i < N.cfg.batch; i++) { const u = this.add(N.cfg.kind, mx + rand(-0.7, 0.7), mz + rand(-0.7, 0.7), { noDrop: true, nest: N }); if (u) { u.grow = 1; u.knock(Math.sin(N.a) * 5, Math.cos(N.a) * 5); } }
          g.fx.dust(mx, mz, 5, 0.5, 1); g.audio.play('spawn', { vol: 0.5 });
        }
        continue;
      }
      if (bossFight(g) || (N.t -= dt) > 0) continue; // seam (bosskit.js): a nest's timer does not run while a boss on the kit is fighting
      let own = 0; for (const u of this.units) if (u.alive && u.nest === N) own++;
      if (Math.hypot(pl.x - N.x, pl.z - N.z) > NEST.reach || own + N.cfg.batch > N.cfg.live || this.count() + N.cfg.batch > SWARM.cap) { N.t = 1; continue; }
      N.t = N.cfg.every; N.ch = NEST.charge;
      g.fx.telegraph(mx, mz, 1.5, NEST.charge, this.war ? 0xffb020 : 0xff8ab8); g.audio.play('charge', { dur: NEST.charge, vol: 0.2 });
    }
  }

  // ------------------------------------------------------------------ far level of detail for full frames
  // The nearest LOD.near frames stay whole. With more than LOD.full on the field, the rest give up their own shadow and their
  // cable layer and animate on alternate frames (see bake.js lodMech and Mech.update).
  _lod(dt) {
    if ((this.lodT -= dt) > 0) return; this.lodT = 0.15;
    const g = this.g, pl = g.player, L = [];
    for (const e of g.enemies) {
      if (!e.alive || !e.mech || e.isBoss) continue;
      if (e.mech.off) { lodMech(e.mech, 2); continue; }
      L.push(e);
    }
    const near = this.war && LOD.near === 8 ? 2 : LOD.near, full = this.war && LOD.full === 10 ? 1 : LOD.full, mid = this.war && LOD.mid === 16 ? 4 : LOD.mid;
    if (!LOD.on || L.length <= full) { for (const e of L) lodMech(e.mech, 0); return; }
    for (const e of L) e._ld = (e.x - pl.x) * (e.x - pl.x) + (e.z - pl.z) * (e.z - pl.z) - (e.mech.lod ? 0 : 9); // a little stickiness, so two frames at the same range do not swap every pass
    L.sort((a, b) => a._ld - b._ld);
    for (let i = 0; i < L.length; i++) lodMech(L[i].mech, i < near ? 0 : i < mid ? 1 : 2);
  }

  dispose() {
    for (const k in this.sets) for (const im of [this.sets[k].body, this.sets[k].limb]) { if (im.parent) im.parent.remove(im); im.geometry.dispose(); im.dispose(); }
    this.sets = {}; this.mat.dispose(); this.units.length = 0; this.acts.length = 0; this.horde_ = null;
    for (const N of this.nests) { if (N.mesh.parent) N.mesh.parent.remove(N.mesh); N.mesh.traverse((/** @type {any} */ o) => o.geometry && o.geometry.dispose()); }
    this.nests.length = 0; if (this.g.horde) this.g.horde = null;
  }
}
