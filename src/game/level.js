// @ts-check
// What lives in a level beyond its walls: set pieces to trigger, the mess a fight leaves behind,
// vendors and passers-by, objective beacons and the runaway target for chase missions.
import * as THREE from 'three';
import { Builder, toonMat } from '../gfx/build.js';
import { rand, clamp } from '../core/util.js';
import { buildCourier, courierTick, groundOk, groundSlope } from './vehkit.js';
import { Destruct } from './destruct.js';
import { control } from './control.js';

const H = Math.PI / 2;
const UNLIT = (color, opacity = 1, add = false) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1 || add, opacity, depthWrite: false, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });

// ---------------------------------------------------------------------
// Set pieces
// ---------------------------------------------------------------------
const PIECES = {
  // A bell on a post. Ring it and everything hostile nearby is stunned.
  ibell(P, horror) {
    const post = new Builder(P), bell = new Builder(P);
    post.cyl(horror ? P.metalD : P.woodD, 0.14, 0.18, 3.2, 7, 0, 1.6, 0); post.cyl(horror ? P.metal : P.stoneD, 0.5, 0.6, 0.3, 8, 0, 0.15, 0);
    post.box(horror ? P.metalD : P.woodD, 1.5, 0.14, 0.14, 0.5, 3.2, 0); post.box(horror ? P.metalD : P.woodD, 0.1, 0.5, 0.1, 0.36, 2.94, 0, 0, 0, -0.7);
    if (horror) { bell.cbox(P.metal, 0.7, 0.6, 0.5, 0, -0.5, 0, 0.05); bell.lathe(P.metalD, [[0.12, 0], [0.3, 0.1], [0.44, 0.4], [0.5, 0.44]], 8, 0, -0.5, 0.26, H); bell.gbox(P.glow2, 2.2, 0.16, 0.16, 0.06, 0, -0.26, 0.26); bell.cyl(0x101114, 0.02, 0.02, 0.3, 4, 0, -0.1, 0); }
    else { bell.lathe(0xffd84a, [[0.5, 0], [0.46, 0.1], [0.36, 0.5], [0.16, 0.74], [0, 0.78]], 10, 0, -0.9, 0); bell.torus(0xe6ac2a, 0.5, 0.05, 0, -0.9, 0, H, 0, 0, 10); bell.ball(P.cloth1, 0.13, 0, 0, -0.96, 0); bell.torus(P.woodD, 0.1, 0.03, 0, -0.08, 0, 0, 0, 0, 6); bell.cone(P.cloth1, 0.16, 0.3, 3, 0.2, -0.3, 0.3, Math.PI); }
    return { fixed: post, moving: bell, pivot: /** @type {[number, number, number]} */ ([1.05, 3.14, 0]), fp: { hx: 0.42, hz: 0.42, h: 3.2 } };
  },
  // A big sign on one leg. Knock it and it comes down on whatever stands in front, then lies there as cover.
  isign(P, horror) {
    const base = new Builder(P), top = new Builder(P);
    base.cyl(horror ? P.metalD : P.stoneD, 0.6, 0.7, 0.36, 8, 0, 0.18, 0);
    top.cyl(horror ? P.metalD : P.woodD, 0.16, 0.2, 4.4, 7, 0, 2.2, 0);
    if (horror) { top.cbox(P.metalD, 3.4, 1.7, 0.24, 0, 4.9, 0, 0.05); top.box(0x101114, 3.0, 1.3, 0.26, 0, 4.9, 0.01); for (let i = 0; i < 3; i++) top.gbox(i === 1 ? P.glow : P.glow2, 2.2, 2.4 - i * 0.6, 0.12, 0.04, 0, 5.3 - i * 0.36, 0.15); top.box(P.accent, 3.4, 0.12, 0.28, 0, 4.0, 0); }
    else { top.cbox(P.cloth1, 3.4, 1.7, 0.24, 0, 4.9, 0, 0.1); top.cbox(P.cloth2, 3.0, 1.3, 0.28, 0, 4.9, 0, 0.08); top.torus(0xf2a65a, 0.42, 0.18, -0.8, 4.9, 0.18, 0, 0, 0, 10); top.torus(0xff8ab0, 0.42, 0.1, -0.8, 4.94, 0.24, 0, 0, 0, 10); for (let i = 0; i < 3; i++) top.box(P.cloth1, 1.3 - i * 0.3, 0.12, 0.04, 0.7, 5.2 - i * 0.3, 0.16); for (let i = -3; i <= 3; i++) top.gball(0xffe6a0, 1.6, 0.08, 0, i * 0.5, 5.86, 0.1); }
    return { fixed: base, moving: top, pivot: /** @type {[number, number, number]} */ ([0, 0.3, 0]), fp: { hx: 0.6, hz: 0.6, h: 5 } };
  },
  // A loaded cart. Tip it over and it becomes a wall, with its load across the floor.
  icart(P, horror) {
    const base = new Builder(P), cart = new Builder(P);
    base.box(horror ? P.accent : P.cloth3, 2.8, 0.02, 1.5, 0, 0.012, 0); // a painted bay marks it out
    cart.cbox(horror ? P.metalD : P.wood, 2.6, 0.8, 1.3, 0, 1.0, 0, 0.05); cart.box(horror ? P.metal : P.woodD, 2.7, 0.12, 1.4, 0, 1.44, 0); cart.box(horror ? P.metal : P.woodD, 2.5, 0.1, 1.2, 0, 0.56, 0);
    for (const x of [-0.9, 0.9]) for (const z of [-0.72, 0.72]) cart.axle(horror ? 0x121316 : P.woodD, 0.48, 0.12, 10, x, 0.48, z);
    cart.box(horror ? P.metal : P.woodD, 0.1, 0.1, 1.5, 1.6, 1.0, 0); for (const z of [0.66, -0.66]) cart.box(horror ? P.metal : P.woodD, 0.5, 0.08, 0.08, 1.44, 1.0, z);
    if (horror) { for (let i = 0; i < 5; i++) cart.cyl(i % 2 ? P.metal : 0x3c4148, 0.26, 0.26, 0.7, 7, -0.9 + i * 0.45, 1.84, (i % 2) * 0.3 - 0.15); cart.gbox(P.glow, 2, 0.8, 0.14, 0.04, 0, 1.0, 0.67); cart.box(P.accent, 0.5, 0.3, 0.03, -0.7, 1.0, 0.67, 0, 0, 0.2); }
    else { for (let i = 0; i < 14; i++) cart.ball([P.food1, P.food2, P.food3, 0x8dc24a][i % 4], 0.26, 0, -1.0 + (i % 5) * 0.5, 1.66 + Math.floor(i / 5) * 0.24, -0.36 + (i % 3) * 0.36); cart.box(P.cloth2, 1.4, 0.5, 0.04, 0, 1.0, 0.67); cart.box(P.cloth1, 1.0, 0.1, 0.05, 0, 1.06, 0.67); }
    return { fixed: base, moving: cart, pivot: /** @type {[number, number, number]} */ ([0, 0, -0.7]), fp: { hx: 1.36, hz: 0.72, h: 1.1 } };
  },
};

function figure(P, horror, rng) {
  const b = new Builder(P);
  if (horror) { // a squat servitor
    b.cbox(P.metalD, 0.7, 0.8, 0.6, 0, 0.6, 0, 0.08); b.cbox(P.metal, 0.5, 0.36, 0.46, 0, 1.2, 0.02, 0.06); b.gbox(P.glow2, 2, 0.3, 0.08, 0.04, 0, 1.22, 0.25);
    for (const s of [1, -1]) { b.cyl(0x121316, 0.16, 0.16, 0.12, 7, s * 0.36, 0.16, 0, 0, 0, H); b.box(P.metalD, 0.1, 0.5, 0.1, s * 0.44, 0.7, 0.1, 0.4); }
    b.cyl(P.metalD, 0.02, 0.02, 0.5, 4, 0.16, 1.6, -0.1);
  } else { // a round little shopkeeper
    const c = [0xe8b06a, 0xf2d6a0, 0xc88a5a, 0xf7b0b8, 0xbfe0a0, 0xd8c0f0][(rng() * 6) | 0], ap = [P.cloth1, P.cloth3, P.cloth2][(rng() * 3) | 0];
    b.ball(c, 0.42, 1, 0, 0.46, 0, 1, 1.1, 0.9); b.ball(c, 0.34, 1, 0, 1.06, 0.05); b.box(ap, 0.56, 0.36, 0.08, 0, 0.5, 0.36); b.box(0xfffbe8, 0.5, 0.06, 0.5, 0, 0.78, 0);
    for (const s of [1, -1]) { b.ball(c, 0.13, 0, s * 0.24, 1.36, 0); b.box(0x2a2224, 0.06, 0.08, 0.04, s * 0.12, 1.1, 0.36); b.ball(c, 0.12, 0, s * 0.46, 0.66, 0.1); }
    b.cyl(0xfffbe8, 0.2, 0.24, 0.26, 8, 0, 1.5, 0); b.ball(0xfffbe8, 0.26, 0, 0, 1.66, 0, 1, 0.7, 1);
  }
  return b.build();
}

// What gets said as the mess mounts: [mess points, [market line, war line]].
/** @type {[number, [string, string]][]} */
const MESS_LINES = [
  [16, ['Tabs: "A little spill. It is their home in there, so do mind it."', 'T.A.B.S.: COLLATERAL NOTED. PILOTS LIVE HERE.']],
  [40, ['Tabs: "That is rather a lot of mess. They will wake up to this, you know."', 'T.A.B.S.: COLLATERAL EXCEEDS ALLOWANCE']],
  [80, ['Tabs: "Is there any market left for them to miss?"', 'T.A.B.S.: SECTOR WRITTEN OFF. I WILL EXPLAIN IT TO THEM.']],
];

export class Level {
  constructor(game) {
    this.game = game; this.horror = game.horror;
    const w = (this.world = game.world), P = w.pal, scene = game.scene, horror = this.horror;
    this.t = 0; this.hot = []; this.pieces = []; this.beacons = []; /** @type {((at: number, mess: number) => void) | null} */ this.onMess = null;
    let seed = (game.mission.seed * 7919) >>> 0; const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    // ---- set pieces ----
    for (const s of w.spots.interactive) {
      const def = PIECES[s.kind](P, horror), yaw = s.yawI * H;
      const grp = new THREE.Group(), piv = new THREE.Group();
      grp.position.set(s.x, 0, s.z); grp.rotation.y = yaw;
      const fixed = def.fixed.build(), moving = def.moving.build();
      piv.position.set(def.pivot[0], def.pivot[1], def.pivot[2]); if (s.kind !== 'ibell') moving.position.set(-def.pivot[0], -def.pivot[1], -def.pivot[2]);
      piv.add(moving); grp.add(fixed, piv); grp.userData.dyn = true; scene.add(grp);
      grp.traverse((/** @type {any} */ o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      const sw = s.yawI % 2, fp = def.fp;
      const ob = w.addObstacle({ x: s.x, z: s.z, hx: sw ? fp.hz : fp.hx, hz: sw ? fp.hx : fp.hz, h: fp.h, alive: true, hp: 1e9, trigger: s.kind });
      const pc = { kind: s.kind, x: s.x, z: s.z, yaw, grp, piv, ob, cd: 0, used: false, anim: 0, fx: Math.sin(yaw), fz: Math.cos(yaw), swap: sw };
      ob.piece = pc; this.pieces.push(pc);
      // a marker so they read as things to use
      const m = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.7, 20).rotateX(-H), UNLIT(horror ? P.accent : 0xffffff, 0.5)); m.position.set(s.x, 0.04, s.z); m.layers.set(1); scene.add(m); pc.mark = m;
    }
    // ---- what a fight leaves behind ----
    this.total = 0; for (const o of w.obstacles) if (o.hp !== undefined && o.hp < 1e8) this.total++;
    this.broken = 0; this.mess = 0;
    const bitGeo = new THREE.BoxGeometry(1, 1, 1);
    this.bits = new THREE.InstancedMesh(bitGeo, new THREE.MeshLambertMaterial(), 640); this.bits.count = 0; this.bitN = 0; this.bits.frustumCulled = false; this.bits.receiveShadow = true;
    this.bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.bits);
    this.craters = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-H), UNLIT(0xffffff, horror ? 0.7 : 0.55), 56); this.craters.count = 0; this.craterN = 0; this.craters.frustumCulled = false; this.craters.layers.set(1);
    scene.add(this.craters);
    this.rubble = [];
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
    this.bits.setColorAt(0, this._c.setHex(0xffffff));
    this.craters.setColorAt(0, this._c.setHex(0xffffff));
    // ---- vendors behind their counters, and passers-by on the roads ----
    this.vendors = [];
    const vs = w.spots.vendors.slice().sort((a, b) => (a.x * 13 + a.z) % 7 - (b.x * 13 + b.z) % 7).slice(0, 30);
    for (const v of vs) { const m = figure(P, horror, rng); m.userData.dyn = true; m.position.set(v.x, 0, v.z); m.rotation.y = v.yaw; scene.add(m); this.vendors.push({ ...v, m, up: 1, calm: 0, ph: rng() * 6.28, gone: false }); }
    this.walkers = [];
    const R = w.hasRing ? w.RING : w.half - 3.4, loop = R * 8;
    for (let i = 0; i < (horror ? 8 : 12); i++) { const m = figure(P, horror, rng); m.userData.dyn = true; m.scale.setScalar(horror ? 0.7 : 0.85); scene.add(m); this.walkers.push({ m, u: rng() * loop, dir: rng() < 0.5 ? 1 : -1, sp: (horror ? 3.2 : 1.5) * (0.8 + rng() * 0.5), off: (rng() - 0.5) * 2.4, up: 1, calm: 0, ph: rng() * 6.28, R, loop }); }
    // ---- everything can be broken: hull, damage stages, collapses, cables, craters ----
    this.bits.userData.dyn = true;
    this.destruct = new Destruct(game, this);
  }

  // Position on a square loop of half-side R, u metres round from the (R,-R) corner.
  static loopPos(R, u, out) {
    const L = R * 2, t = ((u % (L * 4)) + L * 4) % (L * 4), k = Math.floor(t / L), d = t - k * L;
    if (k === 0) { out.x = R; out.z = -R + d; out.dx = 0; out.dz = 1; } else if (k === 1) { out.x = R - d; out.z = R; out.dx = -1; out.dz = 0; }
    else if (k === 2) { out.x = -R; out.z = R - d; out.dx = 0; out.dz = -1; } else { out.x = -R + d; out.z = -R; out.dx = 1; out.dz = 0; }
    return out;
  }

  // ------------------------------------------------------------------
  trigger(o) {
    const pc = o.piece, g = this.game, fx = g.fx, horror = this.horror;
    if (!pc || pc.used || pc.cd > 0 || g.state !== 'play') return;
    if (pc.kind === 'ibell') {
      pc.rings = (pc.rings || 0) + 1;
      const last = pc.rings >= 3, rad = last ? 17 : 14;
      pc.cd = 11; pc.anim = 1.6;
      let n = 0;
      for (const e of g.enemies) if (e.alive && !e.isBoss && Math.hypot(e.x - pc.x, e.z - pc.z) < rad) { control(e, 'stun', last ? 3.2 : 2.4); n++; fx.sparks(e.x, 2.4, e.z, 4, horror ? 0x9ae8ff : 0xffe08a, 5); }
      fx.ring(pc.x, pc.z, 0.6, rad, 0.5, horror ? 0x9ae8ff : 0xffe08a, 2.4, 0.3); fx.ring(pc.x, pc.z, 0.6, 9, 0.7, 0xffffff, 1.6, 0.3); fx.shake(last ? 0.28 : 0.15);
      g.audio.play('chime', { pitch: 0.6 }); g.audio.play('chime', { pitch: 0.9 });
      if (last) {
        pc.used = true; pc.mark.visible = false; o.trigger = null; o.hp = 0; o.mesh = pc.grp; o.sparks = horror;
        o.colors = horror ? [this.world.pal.metalD, this.world.pal.accent] : [this.world.pal.woodD, 0xf2b632];
        o.scrap = 8;
        g.floatText(pc.x, 4.4, pc.z, horror ? 'KLAXON OVERLOAD' : 'Clang! Bell cracked!', horror ? 'grim' : 'cozy');
        g.damageObstacle(o, 1);
      } else {
        g.floatText(pc.x, 4.4, pc.z, horror ? 'EMP KLAXON' : n ? 'Ding! ' + n + ' dazed' : 'Ding!', horror ? 'grim' : 'cozy');
      }
    } else if (pc.kind === 'isign') {
      pc.used = true; pc.anim = 0.001; pc.mark.visible = false;
      g.audio.play('break');
    } else { // cart
      pc.used = true; pc.anim = 0.001; pc.mark.visible = false;
      g.audio.play('break'); fx.dust(pc.x, pc.z, 8, 0.5, 3);
    }
  }
  _signLands(pc) {
    const g = this.game, fx = g.fx, w = this.world;
    const cx = pc.x + pc.fx * 3.1, cz = pc.z + pc.fz * 3.1;
    for (const e of g.enemies) {
      if (!e.alive) continue;
      const dx = e.x - pc.x, dz = e.z - pc.z, along = dx * pc.fx + dz * pc.fz, side = Math.abs(dx * pc.fz - dz * pc.fx);
      if (along > -0.5 && along < 6.6 + e.radius && side < 2.2 + e.radius) { g.damage(e, 170 * g.dmgMul, { x: e.x, z: e.z, y: 1.5, kind: 'blast' }); if (!e.isBoss) control(e, 'stun', 1.6); }
    }
    for (const o of w.obstacles) if (o.alive && o.hp !== undefined && o.hp < 1e8 && Math.hypot(o.x - cx, o.z - cz) < 3) g._chain.push(o);
    fx.dust(cx, cz, 18, 0.7, 5); fx.shake(0.4); fx.ring(cx, cz, 0.5, 4.5, 0.3, 0xffffff, 2); g.audio.play('land'); g.audio.play('explode', { size: 0.9, vol: 0.5 });
    g.floatText(cx, 2.6, cz, this.horror ? 'BILLBOARD DOWN' : 'Timber!', this.horror ? 'grim' : 'cozy');
    // it stays where it fell: a low wall across the road
    pc.ob.trigger = null; pc.ob.hp = pc.ob.hp0 = 160; pc.ob.sturdy = true; pc.ob._adopted = true; pc.ob.colors = this.horror ? [0x4a5160, 0x2a2e36] : [w.pal.wood, 0xfffbe8, w.pal.food1];
    const al = Math.abs(pc.fx) > 0.5; // lying along x?
    // landing across a bounce pad, an objective or a machine it breaks up instead, so the way to it stays open
    if (!this.clearOf(pc.x + pc.fx * 4.6, pc.z + pc.fz * 4.6, al ? 0.9 : 1.7, al ? 1.7 : 0.9)) { fx.debris(cx, 0.6, cz, 14, pc.ob.colors, 8); fx.dust(cx, cz, 10, 0.6, 3); pc.piv.visible = false; this._addMess(3); this.crater(cx, cz, 2.2); return; }
    w.addObstacle({ x: pc.x + pc.fx * 4.6, z: pc.z + pc.fz * 4.6, hx: al ? 0.9 : 1.7, hz: al ? 1.7 : 0.9, h: 1.3, alive: true, hp: 240, hp0: 240, sturdy: true, _adopted: true, mesh: pc.grp, rubble: true, kind: 'fallen', colors: pc.ob.colors, scrap: 4 });
    this._addMess(3); this.crater(cx, cz, 2.2);
  }
  _cartTips(pc) {
    const g = this.game, fx = g.fx, o = pc.ob, w = this.world;
    // on its side it is taller and blocks shots
    o.h = 1.7; o.trigger = null; o.hp = o.hp0 = 220; o.sturdy = true; o._adopted = true; o.mesh = pc.grp; o.rubble = true; o.kind = 'fallen'; o.scrap = 4; o.colors = this.horror ? [0x3c4148, 0x5a616c] : [w.pal.wood, w.pal.food1, w.pal.food2];
    const nx = pc.x - pc.fx * 0.7, nz = pc.z - pc.fz * 0.7;
    if (this.clearOf(nx, nz, o.hx, o.hz, 0.6)) { o.x = nx; o.z = nz; }
    // where it stood and where it lies: at once; the rest within 0.15 s
    if (w.navDirty) w.navDirty({ x: pc.x - pc.fx * 0.35, z: pc.z - pc.fz * 0.35, hx: o.hx + 0.8, hz: o.hz + 0.8 }); else w.rebuildNav();
    const sx = pc.x - pc.fx * 2.6, sz = pc.z - pc.fz * 2.6;
    g.zones.add({ x: sx, z: sz, r: 3.2, t: 9, type: 'slow' });
    fx.debris(sx, 0.8, sz, 16, this.horror ? [0x3c4148, 0x5a616c] : [w.pal.food1, w.pal.food2, w.pal.food3], 6); fx.dust(pc.x, pc.z, 10, 0.5, 4); fx.shake(0.2); g.audio.play('land');
    for (let i = 0; i < 10; i++) this._bit(sx + rand(-2.4, 2.4), sz + rand(-2.4, 2.4), rand(0.18, 0.3), this.horror ? 0x3c4148 : [w.pal.food1, w.pal.food2, w.pal.food3][i % 3]);
    g.floatText(pc.x, 2.8, pc.z, this.horror ? 'BARRICADE SET' : 'Whoops! Cover!', this.horror ? 'grim' : 'cozy');
    this._addMess(2);
  }

  // ------------------------------------------------------------------
  _bit(x, z, s, color) {
    const i = this.bitN % 640; this.bitN++;
    this._m.compose(this._v.set(x, s * 0.35, z), this._q.setFromEuler(this._e.set(rand(0, 1), rand(0, 6.28), rand(0, 1))), this._s.set(s * rand(0.8, 1.6), s * rand(0.5, 1), s * rand(0.8, 1.4)));
    this.bits.setMatrixAt(i, this._m); this.bits.setColorAt(i, this._c.set(color));
    this.bits.count = Math.min(640, this.bitN); this.bits.instanceMatrix.needsUpdate = true; if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true;
  }
  // Is this footprint clear of the points that must stay open (objectives, machines, bounce pads, zip towers: the same list
  // the layout check walks, layout.js)? For what a collapse leaves lying about: a fallen sign, a bridge's wreck.
  clearOf(x, z, hx, hz, pad = 1.2) {
    const g = this.game, w = this.world, PL = w && w.plan, O = g.obj || {}, C = g.content || {}, S = g.structs, pts = [];
    if (w && w.sdf && w.sdf(x, z) < 0.6) return false;
    if (PL && PL.routes) { const rx = hx + 3.05, rz = hz + 3.05; for (const r of PL.routes) for (const q of r.pts) if (Math.abs(q[0] - x) < rx && Math.abs(q[1] - z) < rz) return false; }
    if (PL && PL.hit && PL.hit({ x, z, hx: hx + 0.6, hz: hz + 0.6 }, 0, 2 | 4 | 8 | 16)) return false;
    const add = (q) => { if (!q || typeof q !== 'object') return; if (typeof q.x === 'number' && typeof q.z === 'number') pts.push(q.x, q.z); else if (q.grp && q.grp.position) pts.push(q.grp.position.x, q.grp.position.z); };
    for (const k of ['items', 'pts', 'drop', 'bc', 'end', 'goal', 'target', 'beacons']) { const v = O[k]; if (Array.isArray(v)) v.forEach(add); else add(v); }
    for (const L of [C.machines, C.bleeds, C.sidePts, g.zones && g.zones.pads]) if (L) L.forEach(add);
    if (S && S.zips) for (const zl of S.zips) { add(zl.a); add(zl.b); }
    for (let i = 0; i < pts.length; i += 2) if (Math.abs(pts[i] - x) < hx + pad && Math.abs(pts[i + 1] - z) < hz + pad) return false;
    return true;
  }
  crater(x, z, r) {
    const i = this.craterN % 56; this.craterN++;
    const c = this.horror ? 0x08080a : [0xffd0e0, 0xfff0b8, 0xd0f0ff, 0xe8d8ff][this.craterN % 4];
    this._m.compose(this._v.set(x, 0.026 + (i % 7) * 0.0006, z), this._q.identity(), this._s.set(r * rand(0.5, 0.62), 1, r * rand(0.5, 0.62)));
    this.craters.setMatrixAt(i, this._m); this.craters.setColorAt(i, this._c.set(c));
    this.craters.count = Math.min(56, this.craterN); this.craters.instanceMatrix.needsUpdate = true; if (this.craters.instanceColor) this.craters.instanceColor.needsUpdate = true;
    for (let k = 0; k < 6; k++) { const a = rand(0, 6.28); this._bit(x + Math.cos(a) * r * rand(0.5, 0.8), z + Math.sin(a) * r * rand(0.5, 0.8), rand(0.14, 0.26), this.horror ? 0x1d1b20 : 0xe8dcc8); }
    if (r >= 3.4 && this.destruct) this.destruct._pit(x, z, r * 0.5);
  }
  _addMess(n) {
    const was = this.mess; this.mess += n; const s = this.game.stats, g = this.game; s.mess = this.mess; s.tidy = this.total ? Math.round(100 * (1 - this.broken / this.total)) : 100;
    if (g.state !== 'play') return;
    for (const [at, line] of MESS_LINES) if (was < at && this.mess >= at) { g.banner(line, 'info', 2.2, 'fluff'); if (this.onMess) this.onMess(at, this.mess); }
  }
  // Called when a breakable goes: small things leave bits, big things leave a heap you have to go round (or clear).
  onBreak(o) {
    const g = this.game, w = this.world, cols = o.colors || [0x8a8a8a];
    if (!o.isRubble) { this.broken++; if (this.destruct) this.destruct.broke(o); }
    const big = !o.isRubble && !o.explosive && (o.rubble || o.hx >= 1.2 || o.hz >= 1.2);
    const n = o.isRubble ? 3 : big ? 9 : 4;
    for (let i = 0; i < n; i++) this._bit(o.x + rand(-1, 1) * (o.hx + 0.7), o.z + rand(-1, 1) * (o.hz + 0.7), rand(0.14, big ? 0.34 : 0.24), cols[i % cols.length]);
    this._addMess(o.isRubble ? 0 : big ? 3 : 1);
    if (!big) return;
    // No pile is left where it would stand in a route: things that move or arrive mid-mission (a parade float, a wreck, a cart)
    // can be broken anywhere, and their rubble used to stay across the way to the next quarter for the rest of the mission.
    { const PL = w.plan, rx = o.hx * 0.82 + 3.05, rz = o.hz * 0.82 + 3.05; if (PL && PL.routes) for (const r of PL.routes) for (const q of r.pts) if (Math.abs(q[0] - o.x) < rx && Math.abs(q[1] - o.z) < rz) return;
      // nor on the tram's track, in a gateway, on the drop point or on a goal, nor beyond the edge of the level (a tall thing that fell outwards)
      if (PL && PL.hit({ x: o.x, z: o.z, hx: o.hx * 0.82 + 0.6, hz: o.hz * 0.82 + 0.6 }, 0, 2 | 4 | 8 | 16)) return;
      if (w.sdf && w.sdf(o.x, o.z) < 0.6) return;
      if (!this.clearOf(o.x, o.z, o.hx * 0.82, o.hz * 0.82, 0.6)) return; } // (nor over an objective, a machine or a bounce pad)
    this.rubble = this.rubble.filter((r) => r.alive);
    if (this.rubble.length >= 40) { const old = this.rubble.shift(); w.removeObstacle(old); g.fx.dust(old.x, old.z, 3, 0.4, 2); }
    const b = new Builder(w.pal), hx = o.hx * 0.82, hz = o.hz * 0.82;
    for (let i = 0; i < 9; i++) b.cbox(cols[i % cols.length], rand(0.4, 0.9), rand(0.2, 0.5), rand(0.4, 0.9), rand(-1, 1) * hx * 0.8, rand(0.12, 0.5), rand(-1, 1) * hz * 0.8, 0.04, rand(-0.5, 0.5), rand(0, 3), rand(-0.5, 0.5));
    if (o.kind === 'dstall') for (const s of [1, -1]) { b.box(cols[1] || cols[0], 0.12, rand(0.7, 1.3), 0.12, s * hx * 0.9, 0.5, -hz * 0.6, 0, 0, s * rand(0.1, 0.4)); b.box(cols[2] || cols[0], 0.9, 0.05, 0.7, s * hx * 0.4, 0.56, hz * 0.3, rand(-0.3, 0.3), rand(0, 3), 0.2); }
    const mesh = b.build(); mesh.position.set(o.x, 0, o.z); mesh.traverse((/** @type {any} */ m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); g.scene.add(mesh);
    mesh.userData.dyn = true;
    this.rubble.push(w.addObstacle({ x: o.x, z: o.z, hx, hz, h: 0.7, alive: true, hp: 60, scrap: 1, colors: cols, mesh, isRubble: true, kind: 'rubble' }));
  }

  // ------------------------------------------------------------------
  beacon(x, z, color, r = 1.6) {
    const grp = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 16, 8, 1, true), UNLIT(color, 0.34, true)); beam.position.y = 8;
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.22, r, 32).rotateX(-H), UNLIT(color, 0.85));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(r - 0.22, 32).rotateX(-H), UNLIT(color, 0.12));
    ring.position.y = 0.05; fill.position.y = 0.045;
    grp.add(beam, ring, fill); grp.traverse((o) => o.layers.set(1)); grp.position.set(x, 0, z); this.game.scene.add(grp);
    const bc = { grp, beam, ring, fill, x, z, r, live: true };
    this.beacons.push(bc); return bc;
  }
  dropBeacon(bc) { if (!bc || !bc.live) return; bc.live = false; this.game.scene.remove(bc.grp); bc.grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  // A small crate/parcel mesh, used for things to fetch and carry.
  parcel(i) {
    const P = this.world.pal, b = new Builder(P);
    if (this.horror) { b.cbox(P.metalD, 0.9, 0.7, 0.7, 0, 0.35, 0, 0.05); b.gbox(P.glow2, 2, 0.5, 0.1, 0.04, 0, 0.4, 0.36); b.box(P.accent, 0.92, 0.1, 0.72, 0, 0.62, 0); b.cyl(P.metal, 0.04, 0.04, 0.5, 4, 0.3, 0.9, 0); }
    else { b.cbox(P.wood, 0.9, 0.6, 0.7, 0, 0.3, 0, 0.05); b.torus(P.woodD, 0.3, 0.04, 0, 0.7, 0, 0, 0, 0, 8); const c = [P.food1, P.food2, P.food3, 0x8dc24a][i % 4]; for (let k = 0; k < 4; k++) b.ball(c, 0.2, 0, -0.24 + (k % 2) * 0.48, 0.7, -0.14 + ((k / 2) | 0) * 0.28); b.cone(P.plant, 0.12, 0.3, 4, 0, 0.94, 0); }
    const m = b.build(); m.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; }); return m;
  }
  holdPost() {
    const P = this.world.pal, b = new Builder(P), fb = new Builder(P), grp = new THREE.Group();
    if (this.horror) {
      b.cyl(0x282d36, 0.72, 0.86, 0.22, 8, 0, 0.11, 0);
      b.cyl(P.metalD, 0.12, 0.16, 3.45, 6, 0, 1.85, 0);
      for (let k = 0; k < 3; k++) { const a = k * 2.094; b.box(P.metal, 0.1, 0.75, 0.28, Math.sin(a) * 0.38, 0.48, Math.cos(a) * 0.38, -0.28, a, 0); }
      b.gball(0xffd23a, 2.4, 0.18, 1, 0, 3.68, 0);
      fb.cyl(P.metal, 0.26, 0.26, 0.28, 8, 0, 0, 0);
      for (let k = 0; k < 3; k++) { const a = k * 2.094; fb.gbox(0xffd23a, 2.2, 0.12, 0.34, 0.42, Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34, 0, a, 0); }
    } else {
      b.cyl(P.woodD, 0.68, 0.8, 0.2, 12, 0, 0.1, 0);
      b.torus(0xffd84a, 0.68, 0.04, 0, 0.2, 0, H, 0, 0, 12);
      b.cyl(P.wood, 0.09, 0.12, 3.5, 8, 0, 1.85, 0);
      b.ball(0xffd84a, 0.18, 1, 0, 3.68, 0);
      fb.cyl(0xffd84a, 0.16, 0.16, 0.16, 8, 0, 0, 0);
      fb.box(P.woodD, 0.95, 0.07, 0.07, 0.48, 0.16, 0);
      fb.cbox(P.cloth1 || 0xe85a4a, 0.82, 0.56, 0.06, 0.52, -0.14, 0, 0.02);
      fb.box(0xffd84a, 0.84, 0.1, 0.07, 0.52, -0.38, 0);
      fb.gball(0xffe9a0, 2.2, 0.14, 0, 0.92, -0.04, 0);
    }
    const base = b.build(), flag = fb.build();
    base.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
    flag.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
    flag.position.y = 0.85;
    grp.add(base, flag); this.game.scene.add(grp);
    (this.objProps = this.objProps || []).push(grp);
    return { grp, flag, y0: 0.85, y1: 3.05 };
  }
  dropPot() {
    const P = this.world.pal, b = new Builder(P), sb = new Builder(P), grp = new THREE.Group();
    if (this.horror) {
      b.cyl(0x262b34, 1.35, 1.5, 0.22, 8, 0, 0.11, 0);
      b.gcyl(0xffd23a, 1.9, 1.42, 1.42, 0.05, 8, 0, 0.2, 0);
      b.cbox(P.metalD, 1.15, 1.35, 0.95, -0.35, 0.88, 0, 0.06);
      b.gbox(0x2ee6ff, 2.2, 0.72, 0.42, 0.06, -0.35, 1.12, 0.49);
      b.cyl(P.metal, 0.12, 0.16, 1.6, 8, 0.52, 0.95, 0);
      sb.torus(0xffd23a, 0.48, 0.045, 0, 0, 0, 0.6, 0, 0, 12);
      sb.gball(0x2ee6ff, 2.6, 0.22, 1, 0, 0, 0);
    } else {
      b.cyl(P.stoneD || 0x8a7a6a, 1.32, 1.45, 0.34, 14, 0, 0.17, 0);
      b.gcyl(0xff7a2a, 2.0, 1.05, 1.05, 0.08, 12, 0, 0.34, 0);
      b.cyl(0x5c3c2e, 1.18, 0.96, 1.05, 14, 0, 0.88, 0);
      b.torus(0xd89a48, 1.16, 0.075, 0, 1.38, 0, H, 0, 0, 14);
      for (const s of [-1, 1]) b.torus(0xd89a48, 0.22, 0.045, s * 1.2, 1.12, 0, 0, H, 0, 8);
      b.gcyl(0xffd86a, 1.7, 1.06, 1.06, 0.06, 14, 0, 1.32, 0);
      sb.cyl(P.wood, 0.055, 0.055, 1.35, 6, 0.28, 0.42, 0, 0, 0, -0.38);
      for (let k = 0; k < 3; k++) { const a = k * 2.094; sb.ball([0xe85a4a, 0x7ac25a, 0xfff6dc][k], 0.16, 0, Math.cos(a) * 0.48, 0.06, Math.sin(a) * 0.48); }
    }
    const base = b.build(), stir = sb.build();
    base.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
    stir.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
    stir.position.set(this.horror ? 0.52 : 0, this.horror ? 2.05 : 1.36, 0);
    grp.add(base, stir); this.game.scene.add(grp);
    (this.objProps = this.objProps || []).push(grp);
    return { grp, stir };
  }

  // ------------------------------------------------------------------
  update(dt, rawDt) {
    const g = this.game, pl = g.player, w = this.world, horror = this.horror;
    this.t += dt;
    this.destruct.update(dt);
    // where the trouble is, for anything that should flinch from it
    const hot = this.hot; hot.length = 0;
    for (const e of g.enemies) { if (e.alive && hot.length < 28) hot.push(e); }
    if (hot.length && pl.alive) hot.push(pl);
    // set pieces
    const cam = g.cam || pl;
    for (const pc of this.pieces) {
      if (pc.cd > 0) pc.cd -= dt;
      const nearCam = Math.abs(pc.x - cam.x) < 46 && Math.abs(pc.z - cam.z) < 46;
      if (pc.anim > 0 && pc.anim < 1) {
        if (!pc.grp.visible) { pc.grp.visible = true; pc.grp.userData.hp_culled = false; }
      } else if (pc.grp.visible !== nearCam) {
        pc.grp.visible = nearCam; pc.grp.userData.hp_culled = !nearCam;
      }
      if (pc.mark) {
        pc.mark.visible = !pc.used && nearCam;
        if (pc.mark.visible) pc.mark.material.opacity = pc.cd > 0 ? 0.12 : 0.35 + Math.sin(this.t * 4 + pc.x) * 0.2;
      }
      if (pc.kind === 'ibell') { if (pc.anim > 0) { pc.anim -= dt; pc.piv.rotation.z = Math.sin(pc.anim * 14) * 0.6 * clamp(pc.anim / 1.6, 0, 1); } }
      else if (pc.anim > 0 && pc.anim < 1) {
        const was = pc.anim; pc.anim = Math.min(1, pc.anim + dt / (pc.kind === 'isign' ? 0.55 : 0.4));
        const k = pc.anim * pc.anim;
        if (pc.kind === 'isign') pc.piv.rotation.x = k * (H - 0.06); else pc.piv.rotation.x = -k * (H - 0.12);
        if (pc.anim >= 1 && was < 1) { if (pc.kind === 'isign') this._signLands(pc); else this._cartTips(pc); }
      }
    }
    // vendors duck when the fight is close and pop back up when it has moved on
    for (const v of this.vendors) {
      if (v.gone) continue;
      if (v.ob && !v.ob.alive) { v.gone = true; v.m.visible = false; v.m.userData.hp_culled = false; if (!horror && g.fx._hearts) g.floatText(v.x, 2.4, v.z, 'Eep!', 'cozy'); g.fx.dust(v.x, v.z, 4, 0.4, 2); continue; }
      const vis = Math.abs(v.x - cam.x) < 45 && Math.abs(v.z - cam.z) < 45;
      if (v.m.visible !== vis) { v.m.visible = vis; v.m.userData.hp_culled = !vis; }
      if (!vis) continue;
      let near = false; for (const h of hot) if (Math.abs(h.x - v.x) < 11 && Math.abs(h.z - v.z) < 11) { near = true; break; }
      v.calm = near ? 0 : v.calm + dt;
      const want = near || v.calm < 2.5 ? 0 : 1;
      v.up += (want - v.up) * Math.min(1, dt * (want ? 4 : 12));
      const bob = want ? Math.abs(Math.sin(this.t * 2.2 + v.ph)) * (0.05 + (w.live.cheer || 0) * 0.3) : 0;
      v.m.position.y = bob - (1 - v.up) * (horror ? 0.5 : 1.0); v.m.scale.y = 0.45 + 0.55 * v.up;
      if (horror) v.m.rotation.y = v.yaw + (1 - v.up) * 0.6; else if (!want && v.up > 0.05) v.m.rotation.z = Math.sin(this.t * 30 + v.ph) * 0.05;
    }
    // passers-by keep to the roads and make themselves scarce when it kicks off
    const lp = this._lp || (this._lp = { x: 0, z: 0, dx: 0, dz: 0 });
    for (const k of this.walkers) {
      Level.loopPos(k.R, k.u, lp);
      const x = lp.x + lp.dz * k.off, z = lp.z - lp.dx * k.off;
      let near = false; for (const h of hot) if (Math.abs(h.x - x) < 10 && Math.abs(h.z - z) < 10) { near = true; break; }
      k.calm = near ? 0 : k.calm + dt;
      const want = near || k.calm < 3.5 ? 0 : 1;
      k.up += (want - k.up) * Math.min(1, dt * (want ? 2.5 : 9));
      if (k.up > 0.6) k.u += k.dir * k.sp * dt;
      else if (near) k.u += k.dir * k.sp * 2.6 * dt;
      const onView = Math.abs(x - cam.x) < 46 && Math.abs(z - cam.z) < 46;
      k.m.visible = onView && k.up > 0.04 && groundOk(w, x, z, 0.8);
      if (!k.m.visible) continue;
      k.m.position.set(x, (w.heightAt ? w.heightAt(x, z) || 0 : 0) + Math.abs(Math.sin(this.t * (horror ? 9 : 5) + k.ph)) * 0.09, z); k.m.rotation.y = Math.atan2(lp.dx * k.dir, lp.dz * k.dir);
      k.m.scale.setScalar((horror ? 0.7 : 0.85) * (0.2 + 0.8 * k.up));
    }
    // beacons breathe
    for (const bc of this.beacons) if (bc.live) { const s = 1 + Math.sin(this.t * 3) * 0.05; bc.ring.scale.set(s, 1, s); bc.beam.material.opacity = 0.26 + Math.sin(this.t * 2.2) * 0.1; }
    // dash lanes: dashing down a painted lane hands pep back
    if (pl.alive && pl.dashT > 0 && w.inLane(pl.x, pl.z)) {
      pl.energy = Math.min(pl.maxEnergy, pl.energy + 16 * dt);
      if (Math.random() < dt * 30) g.fx.glow.spawn(pl.x + rand(-0.6, 0.6), rand(0.3, 1.6), pl.z + rand(-0.6, 0.6), -pl.vx * 0.2, 0, -pl.vz * 0.2, 0.3, 0.2, 0.02, 0xffffff, horror ? w.pal.accent : 0xfff0a0, 0, 0, 0, 2);
    }
    return hot;
  }

  dispose() {
    const sc = this.game.scene;
    for (const bc of this.beacons) this.dropBeacon(bc);
    for (const gp of this.objProps || []) { sc.remove(gp); gp.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); }); }
    if (this.destruct) this.destruct.dispose();
    for (const pc of this.pieces) { sc.remove(pc.mark); pc.mark.geometry.dispose(); pc.mark.material.dispose(); }
    this.bits.material.dispose(); this.craters.material.dispose();
  }
}

// ---------------------------------------------------------------------
// The thing you chase: it runs the ring road, turns away from you, and calls for help.
// ---------------------------------------------------------------------
export class Runner {
  constructor(game, idx, hp, speed) {
    this.game = game; this.team = 1; this.isRunner = true; this.radius = 1.3; this.y = 0;
    this.maxHp = this.hp = hp; this.alive = true; this.untargetable = false;
    this.name = [['Runaway Dessert Trolley', 'Signal Courier'], ['Runaway Tea Trolley', 'Signal Courier II'], ['Runaway Wedding Cake', 'Key Courier']][idx % 3];
    const w = game.world, P = w.pal, horror = game.horror;
    this.R = w.hasRing ? w.RING : w.half - 6; this.loop = game.chasePath ? game.chaseLen : this.R * 8;
    this.speed = speed; this.dir = 1; this.dirT = 0; this.slowT = 0; this.stunT = 0; this.stag = 0; this.callT = 9; this.dropT = 3; this.t = 0; this.kx = 0; this.kz = 0;
    this.mat = toonMat(); this.kit = buildCourier(P, horror, idx, this.mat); this.root = this.kit.group; // a scooter, a three-wheeler or a hover-pod from the vehicle kit
    this.name = [['Runaway Delivery Scooter', 'Signal Courier'], ['Runaway Parcel Trike', 'Signal Courier II'], ['Runaway Floating Tray', 'Key Courier']][idx % 3];
    game.scene.add(this.root);
    // start on the far side of the loop from the player
    const pl = game.player, lp = { x: 0, z: 0, dx: 0, dz: 0 }; let best = 0, bd = -1;
    for (let u = 0; u < this.loop; u += this.loop / 16) { this._pos(u, lp); const d = Math.hypot(lp.x - pl.x, lp.z - pl.z); if (d > bd) { bd = d; best = u; } }
    this.u = best; this._lp = lp; this._pos(this.u, lp); this.x = lp.x; this.z = lp.z; this.vx = 0; this.vz = 0;
    game.fx.spawnBeam(this.x, this.z, horror ? 0xff4030 : 0xffc0d8);
  }
  knock() {}
  _pos(u, out) { const g = this.game; return g.chasePath ? g.chasePath(u, out) : Level.loopPos(this.R, u, out); }
  takeDamage(d) {
    if (!this.alive) return 0;
    this.hp -= d; this.mat.emissive.setScalar(0.7); this.stag = Math.max(this.stag, Math.min(0.9, d / 120));
    { const hf = this.hp / this.maxHp; if (this.mat.userData.damage) this.mat.userData.damage.value = hf < 0.3 ? 1 : hf < 0.6 ? 0.5 : 0; }
    if (this.hp <= 0) this.die();
    return d;
  }
  die() {
    const g = this.game;
    this.alive = false;
    g.fx.explosion(this.x, 1.4, this.z, 3.4); g.fx.debris(this.x, 1.6, this.z, 16, g.horror ? [0x4a5160, 0x9aa3b2] : [0xffffff, 0xff8ab0, 0xfff2c8], 10);
    g.audio.play('explode', { size: 2 }); g.hitstop(0.06); g.dropScrap(this.x, this.z, 45);
    this.root.traverse((/** @type {any} */ o) => o.geometry && o.geometry.dispose()); g.scene.remove(this.root);
    g.onRunnerDeath(this);
  }
  update(dt) {
    if (!this.alive) return;
    const g = this.game, pl = g.player, lp = this._lp;
    this.t += dt;
    const e = this.mat.emissive; if (e.r > 0) e.setScalar(Math.max(0, e.r - dt * 5));
    if (this.stunT > 0) { this.stunT -= dt; return; }
    if (this.slowT > 0) this.slowT -= dt;
    this.stag = Math.max(0, this.stag - dt);
    // which way round is away from the player?
    this.dirT -= dt;
    if (this.dirT <= 0) {
      this.dirT = 0.7;
      this._pos(this.u + 9, lp); const fwd = Math.hypot(lp.x - pl.x, lp.z - pl.z);
      this._pos(this.u - 9, lp); const back = Math.hypot(lp.x - pl.x, lp.z - pl.z);
      if (Math.abs(fwd - back) > 2.5) this.dir = fwd > back ? 1 : -1;
    }
    const near = Math.hypot(pl.x - this.x, pl.z - this.z);
    const sp = this.speed * (near < 9 ? 1.2 : near > 30 ? 0.55 : 1) * (this.slowT > 0 ? 0.5 : 1) * (1 - this.stag * 0.7);
    const nu = this.u + this.dir * sp * dt;
    this._pos(nu, lp);
    if (!groundOk(g.world, lp.x, lp.z, 0.9)) { this.dir = -this.dir; this._pos(this.u + this.dir * sp * dt, lp); } else this.u = nu;
    this.vx = (lp.x - this.x) / Math.max(dt, 1e-3); this.vz = (lp.z - this.z) / Math.max(dt, 1e-3);
    this.x = lp.x; this.z = lp.z;
    const gs = groundSlope(g.world, this.x, this.z, lp.dx * this.dir, lp.dz * this.dir, 1.1); this.gy = gs.y;
    this.root.position.set(this.x, gs.y + Math.abs(Math.sin(this.t * 11)) * 0.06, this.z);
    this.root.rotation.y = Math.atan2(lp.dx * this.dir, lp.dz * this.dir); this.root.rotation.x = gs.pitch; this.root.rotation.z = Math.sin(this.t * 8) * 0.04;
    if (this.kit) courierTick(this, dt, sp, near); // wheels, lean, and this courier's own way of getting away
    // it flattens whatever is in the road
    for (const o of g.world.obstacles) if (o.alive && o.hp !== undefined && o.hp < 1e8 && !o.sturdy && Math.abs(o.x - this.x) < o.hx + 1.2 && Math.abs(o.z - this.z) < o.hz + 1.2) g.damageObstacle(o, 999);
    // it leaves a slick behind and whistles for help
    this.dropT -= dt;
    if (this.dropT <= 0 && near < 26) { this.dropT = 2.6; g.zones.add({ x: this.x, z: this.z, r: 2.4, t: 5, type: 'slow', team: 1 }); }
    this.callT -= dt;
    if (this.callT <= 0 && g.state === 'play') { this.callT = 13; g.onRunnerCall(this); }
    if (Math.random() < dt * 14) g.fx.dust(this.x, this.z, 1, 0.3, 1.2);
  }
  dispose() { if (this.root.parent) { this.root.traverse((/** @type {any} */ o) => o.geometry && o.geometry.dispose()); this.game.scene.remove(this.root); } this.mat.dispose(); }
}
