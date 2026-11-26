// Mission structures and the two set-piece bosses.
import * as THREE from 'three';
import { Walker } from '../mech/mech.js';
import { Builder, toonMat } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand, damp } from '../core/util.js';

const _v = new THREE.Vector3();
const _inv = new THREE.Matrix4();

// ---------------------------------------------------------------------
// Structures: relays (hostile objectives), convoy (friendly), nodes (Overmind pylons)
// ---------------------------------------------------------------------
export class Structure {
  constructor(game, kind, x, z, opts = {}) {
    this.game = game; this.kind = kind; this.x = x; this.z = z; this.y = 0;
    const horror = Theme.idx === 1;
    this.team = kind === 'convoy' ? 0 : 1;
    this.radius = kind === 'convoy' ? 2.6 : kind === 'node' ? 1.5 : 1.7;
    this.maxHp = this.hp = opts.hp || 400;
    this.alive = true; this.untargetable = false; this.static = true;
    this.name = { relay: ['Spoiled Stockpot', 'Command Relay'], convoy: ['Buffet Table', 'Nursery Convoy'], node: ['Garnish Pylon', 'Brainstem Node'] }[kind];
    this.mat = toonMat();
    const P = game.world.pal;
    const b = new Builder(P);
    if (kind === 'relay') {
      if (horror) {
        b.cyl(P.metalD, 1.6, 1.9, 0.6, 8, 0, 0.3, 0); b.cyl(P.metal, 1.0, 1.3, 2.4, 8, 0, 1.8, 0); b.cyl(P.metalD, 1.2, 1.2, 0.2, 8, 0, 1.2, 0);
        b.gcyl(P.glow, 2.4, 1.05, 1.05, 0.4, 8, 0, 2.2, 0); b.cyl(P.metalD, 0.1, 0.14, 3.6, 5, 0, 4.8, 0);
        b.cyl(P.accent, 0.9, 0.3, 0.14, 8, 0.4, 4.6, 0, 0, 0, 0.8); b.gball(P.glow, 2.8, 0.2, 0, 0, 6.7, 0);
        for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; b.box(P.metalD, 0.3, 1.6, 0.3, Math.cos(a) * 1.5, 0.8, Math.sin(a) * 1.5, 0, 0, 0); }
      } else {
        b.cyl(0x6a6a72, 1.7, 1.5, 1.9, 12, 0, 1.25, 0); b.cyl(0x55555c, 1.8, 1.8, 0.2, 12, 0, 2.1, 0);
        b.gcyl(0x9ad85a, 1.5, 1.6, 1.6, 0.1, 12, 0, 2.24, 0);
        for (let i = 0; i < 4; i++) { const a = i * 1.57; b.box(0x55555c, 0.4, 0.3, 0.4, Math.cos(a) * 1.5, 0.15, Math.sin(a) * 1.5); }
        b.box(0x55555c, 0.4, 0.2, 0.7, 1.9, 1.7, 0); b.box(0x55555c, 0.4, 0.2, 0.7, -1.9, 1.7, 0);
        b.gball(0xc8f07a, 1.6, 0.3, 0, 0.5, 2.5, 0.3); b.gball(0xc8f07a, 1.6, 0.2, 0, -0.6, 2.45, -0.4);
        b.cyl(P.wood, 0.08, 0.08, 2.4, 6, 0.6, 3.0, 0.2, 0.3, 0, 0.5);
      }
    } else if (kind === 'convoy') {
      if (horror) {
        b.box(P.metal, 4.4, 1.8, 2.6, 0, 1.3, 0); b.box(P.metalD, 4.6, 0.3, 2.8, 0, 0.35, 0); b.tbox(P.metalD, 4.4, 0.5, 2.6, 0.9, 0.8, 0, 2.45, 0);
        for (const x of [-1.5, 0, 1.5]) { b.gbox(0x7affc8, 1.9, 0.8, 0.7, 0.08, x, 1.4, 1.31); b.gbox(0x7affc8, 1.9, 0.8, 0.7, 0.08, x, 1.4, -1.31); }
        for (const x of [-1.6, 1.6]) for (const z of [-1, 1]) b.axle(0x1a1a1e, 0.5, 0.4, 10, x, 0.5, z * 1.3);
        b.gbox(0x7affc8, 2.2, 0.3, 0.14, 0.3, 0, 2.8, 0);
        b.box(P.cloth1, 1.4, 0.06, 2.7, -1.0, 2.24, 0); // tattered cloth draped over the roof
      } else {
        b.box(P.wood, 4.6, 0.2, 2.4, 0, 1.3, 0); for (const x of [-2, 2]) for (const z of [-1, 1]) b.box(P.woodD, 0.24, 1.2, 0.24, x, 0.6, z);
        b.box(P.cloth2, 4.8, 0.08, 2.6, 0, 1.44, 0); for (let i = 0; i < 6; i++) b.box(P.cloth1, 0.4, 0.09, 2.62, -2 + i * 0.8, 1.45, 0);
        b.cyl(0xffffff, 0.9, 1.0, 0.5, 12, -1.2, 1.74, 0); b.cyl(P.food1, 0.92, 0.92, 0.12, 12, -1.2, 2.04, 0); b.cyl(0xffffff, 0.6, 0.66, 0.4, 12, -1.2, 2.3, 0); b.ball(0xd8442f, 0.16, 0, -1.2, 2.6, 0);
        for (let i = 0; i < 5; i++) b.ball([P.food1, P.food2, P.food3][i % 3], 0.24, 0, 0.3 + (i % 3) * 0.5, 1.7, -0.5 + (i % 2) * 0.9);
        b.cyl(P.metal, 0.5, 0.4, 0.5, 10, 1.7, 1.74, 0.3); b.gcyl(P.food2, 1.2, 0.44, 0.44, 0.05, 10, 1.7, 2.0, 0.3);
      }
    } else {
      b.cyl(horror ? P.metalD : P.stoneD, 1.3, 1.6, 0.5, 8, 0, 0.25, 0); b.cyl(horror ? P.metal : P.stone, 0.6, 0.9, 3.4, 8, 0, 2.2, 0);
      b.gball(horror ? 0xff4a9a : 0xff8ad0, 2.6, 0.9, 1, 0, 4.4, 0); b.torus(horror ? P.metalD : P.cloth1, 1.1, 0.1, 0, 4.4, 0);
      for (let i = 0; i < 3; i++) b.gcyl(horror ? 0xff4a9a : 0xff8ad0, 2.0, 0.7 + i * 0.1, 0.72 + i * 0.1, 0.1, 8, 0, 1.2 + i * 0.9, 0);
    }
    this.root = b.build(this.mat);
    this.root.position.set(x, 0, z);
    game.scene.add(this.root);
    this.ob = game.world.addObstacle({ x, z, hx: this.radius * 0.75, hz: this.radius * 0.75, h: 1.0, alive: true });
    this.cd = rand(1, 3); this.smokeT = 0; this.t = rand(6);
  }
  takeDamage(d) {
    if (!this.alive) return 0;
    this.hp -= d;
    this.mat.emissive.setScalar(0.7);
    { const hf = this.hp / this.maxHp; this.mat.userData.damage.value = hf < 0.3 ? 1 : hf < 0.6 ? 0.5 : 0; }
    if (this.team === 0) this.game.onConvoyHit(this);
    if (this.hp <= 0) this.die();
    return d;
  }
  die() {
    const g = this.game;
    this.alive = false;
    g.fx.explosion(this.x, 1.5, this.z, 4.5); g.fx.explosion(this.x + 1, 3, this.z - 0.5, 3);
    g.fx.debris(this.x, 2, this.z, 18, [0x4a5160, 0x9aa3b2], 12);
    g.audio.play('explode', { size: 3 });
    g.hitstop(0.08);
    if (this.team === 1) g.dropScrap(this.x, this.z, 40);
    this.root.traverse((o) => o.geometry && o.geometry.dispose());
    g.scene.remove(this.root);
    g.world.removeObstacle(this.ob);
    g.onStructureDeath(this);
  }
  update(dt) {
    if (!this.alive) return;
    const g = this.game;
    this.t += dt;
    const e = this.mat.emissive;
    if (e.r > 0) e.setScalar(Math.max(0, e.r - dt * 5));
    const f = this.hp / this.maxHp;
    if (f < 0.6) { this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = f < 0.3 ? 0.12 : 0.3; g.fx.smoke(this.x + rand(-0.8, 0.8), 2.4, this.z + rand(-0.8, 0.8), 1, 0.6); } }
    if (this.kind === 'node' && g.state === 'play') {
      this.cd -= dt;
      const pl = g.player;
      if (this.cd <= 0 && pl.alive) {
        this.cd = rand(2.2, 3.0);
        const a = Math.atan2(pl.x - this.x, pl.z - this.z);
        for (let i = -1; i <= 1; i++) g.proj.spawn({ team: 1, kind: 'bullet', x: this.x, y: 1.7, z: this.z, ang: a + i * 0.18, speed: 13, life: 3, dmg: 9 * g.dmgMul, color: g.shotColor, wid: 0.36, len: 0.5, r: 0.28, k: 2.2 });
        g.audio.play('eshot', { vol: 0.5, pitch: 0.7 });
      }
    }
  }
  dispose() { if (this.root.parent) { this.root.traverse((o) => o.geometry && o.geometry.dispose()); this.game.scene.remove(this.root); } this.mat.dispose(); }
}

// ---------------------------------------------------------------------
// Boss 1: Banana Split Giraffe / Holograph Projector Giraffe
// ---------------------------------------------------------------------
export class Giraffe {
  constructor(game, x, z) {
    this.game = game; this.team = 1; this.isBoss = true;
    this.name = ['Banana Split Giraffe', 'HOLOGRAPH PROJECTOR GIRAFFE'];
    this.x = x; this.z = z; this.y = 0; this.vx = 0; this.vz = 0;
    this.radius = 2.5;
    this.maxHp = this.hp = 5200 * (1 + game.tier * 0.04);
    this.alive = true; this.untargetable = false;
    this.heading = Math.PI; this.aim = Math.PI;
    this.state = 'intro'; this.t = 0; this.st = 2.2; this.next = 0; this.phase = 0;
    this.def = { fly: false, speed: 3.2 };
    const horror = Theme.idx === 1;
    const pal = (this.pal = horror
      ? { A: 0x3c4148, B: 0xe9b22a, M: 0x23262b, L: 0x6a707a, K: 0x121316, G: 0x4affc8, S: 0x8a2f25 }
      : { A: 0xf7d85a, B: 0x7a4a2a, M: 0xc89a3a, L: 0xfff4d8, K: 0x5a3a22, G: 0xff5a7a, S: 0xfff4d8 });
    this.shotColor = horror ? 0x4affc8 : 0xff7ab0;
    this.mat = toonMat();
    const root = (this.root = new THREE.Group());
    const legsG = new THREE.Group(); root.add(legsG);
    const hipY = 3.3, L1 = 1.75, L2 = 1.75;
    const mk = (fn) => { const b = new Builder(pal); fn(b); const o = new THREE.Object3D(); o.add(b.build(this.mat)); legsG.add(o); return o; };
    const legs = [];
    for (const sz of [1, -1]) for (const sx of [1, -1]) {
      legs.push({
        hip: [sx * 0.8, hipY, sz * 1.5], home: [sx * 1.25, 0.25, sz * 1.7], L1, L2, bend: [0, 0, sz],
        upper: mk((b) => b.lathe('A', [[0.22, 0], [0.38, L1 * 0.15], [0.33, L1 * 0.55], [0.2, L1 * 0.92], [0, L1]], 10, 0, 0, 0, Math.PI).box('B', 0.58, 0.3, 0.4, 0, -L1 * 0.6, 0.1).axle('K', 0.26, 0.7, 8, 0, -L1, 0)),
        lower: mk((b) => b.lathe('A', [[0.2, 0], [0.17, L2 * 0.4], [0.26, L2 * 0.85], [0.24, L2], [0, L2 * 1.01]], 10, 0, 0, 0, Math.PI).box('B', 0.42, 0.2, 0.3, 0, -L2 * 0.3, 0.1)),
        foot: mk((b) => b.cyl('B', 0.4, 0.56, 0.4, 8, 0, -0.05, 0).cyl('K', 0.3, 0.3, 0.2, 8, 0, 0.2, 0)),
      });
    }
    this.mat.userData.char.value = 0.5; this.mat.userData.dmgColor.value.set(horror ? 0x100e12 : 0x6a3a22);
    this.walker = new Walker({ legs, stepLen: 1.1, stepHeight: 0.8, stepTime: 0.34, gait: [[0, 3], [1, 2]] });
    // body
    const body = (this.body = new THREE.Object3D()); root.add(body);
    const b = new Builder(pal);
    b.lathe('A', [[0, -2.3], [0.7, -2.15], [1.0, -1.4], [1.08, 0], [1.0, 1.3], [0.75, 2.1], [0, 2.3]], 14, 0, hipY + 0.35, 0, Math.PI / 2, 0, 0, 1, 0.92);
    b.flex(0.4); for (let i = 0; i < 4; i++) b.lathe(i % 2 ? 'B' : 'A', [[0.14 - i * 0.02, 0], [0.12 - i * 0.02, 0.5], [0, 0.52]], 7, 0, hipY + 0.5 - i * 0.44, -2.2 - i * 0.14, Math.PI * 0.92); b.ball('B', 0.26, 0, 0, hipY - 1.4, -2.8, 1, 1.4, 1); b.flex(0);
    for (const [x, y, z, s] of [[1.01, 0.4, 1, 0.7], [1.01, 0, -0.6, 0.9], [1.01, 0.5, -1.6, 0.5], [-1.01, 0.3, 0.4, 0.9], [-1.01, 0.5, -1.2, 0.6], [-1.01, -0.1, 1.5, 0.5]]) b.ball('B', s * 0.55, 0, x * 0.95, hipY + 0.35 + y, z, 0.3, 1, 1.1);
    b.box('B', 1.0, 0.07, 1.2, 0.2, hipY + 1.46, -0.6); b.box('B', 0.7, 0.07, 0.8, -0.4, hipY + 1.46, 0.9);
    b.box('M', 1.6, 0.5, 0.5, 0, hipY - 0.3, 2.0); b.gbox('G', 2.2, 1.0, 0.16, 0.06, 0, hipY - 0.3, 2.26);
    b.cyl('K', 0.14, 0.1, 1.6, 6, 0, hipY + 0.5, -2.8, -0.9); b.ball('B', 0.3, 0, 0, hipY + 0.0, -3.4);
    if (horror) for (let i = 0; i < 4; i++) b.gbox('S', 2.0, 0.1, 0.2, 0.5, 1.04, hipY + 0.9, -1.5 + i);
    else { b.ball(0xffffff, 0.7, 1, 0, hipY + 1.7, -0.9, 1, 0.7, 1); b.ball(0xff8ab0, 0.6, 1, 0.3, hipY + 1.7, 0.3, 1, 0.7, 1); b.ball(0xd8442f, 0.2, 0, 0, hipY + 2.3, -0.9); }
    body.add(b.build(this.mat));
    // neck + head
    const neck = (this.neck = new THREE.Object3D());
    neck.position.set(0, hipY + 1.2, 1.7);
    body.add(neck);
    const nb = new Builder(pal);
    for (let i = 0; i < 5; i++) { nb.lathe(i % 2 ? 'B' : 'A', [[0.44 - i * 0.03, 0], [0.5 - i * 0.03, 0.45], [0.42 - i * 0.03, 0.95], [0, 0.96]], 10, 0, 0.02 + i * 0.95, i * 0.16); nb.box('K', 0.5, 0.2, 0.5, 0, 0.98 + i * 0.95, i * 0.16 + 0.05); }
    neck.add(nb.build(this.mat));
    const head = (this.head = new THREE.Object3D());
    head.position.set(0, 5.2, 0.9);
    neck.add(head);
    const hb = new Builder(pal);
    hb.lathe('A', [[0, -0.5], [0.5, -0.3], [0.62, 0.3], [0.5, 0.9], [0.4, 1.4], [0, 1.5]], 12, 0, 0, 0, Math.PI / 2, 0, 0, 1, 0.85);
    hb.sym((s) => { hb.ball(horror ? 'K' : 0xffffff, 0.17, 0, s * 0.5, 0.2, 0.62); hb.ball(horror ? 'G' : 'K', 0.1, 0, s * 0.58, 0.2, 0.7); hb.flex(0.3); hb.lathe('A', [[0, 0], [0.2, 0.1], [0.24, 0.34], [0.1, 0.62], [0, 0.66]], 8, s * 0.56, 0.42, -0.2, 0.1, 0, s * -1.0, 1, 0.36); hb.flex(0); }); hb.box('B', 1.0, 0.2, 0.8, 0, 0.56, -0.1);
    hb.tube('M', 0.5, 0.6, 10, 0, -0.05, 1.7); hb.gtube('G', 3.0, 0.38, 0.1, 10, 0, -0.05, 2.02);
    hb.sym((s) => { hb.cyl('B', 0.1, 0.1, 0.7, 6, s * 0.4, 0.85, -0.3); hb.ball('B', 0.18, 0, s * 0.4, 1.25, -0.3); hb.box('A', 0.5, 0.1, 0.3, s * 0.8, 0.4, -0.4, 0, 0, s * 0.4); hb.gbox('G', 2.6, 0.06, 0.2, 0.3, s * 0.61, 0.15, 0.9); });
    head.add(hb.build(this.mat));
    game.scene.add(root);
    this.y = 22;
    this._pose(0);
    this.walker.reset(root);
    this.decoyAt = [0.66, 0.36];
    this.cycle = 0;
  }

  takeDamage(d) {
    if (!this.alive || this.untargetable) return 0;
    this.hp -= d;
    this.mat.emissive.setScalar(0.6);
    { const hf = this.hp / this.maxHp; this.mat.userData.damage.value = hf < 0.3 ? 1 : hf < 0.6 ? 0.5 : 0; }
    if (this.hp <= 0) this.die();
    return d;
  }
  die() {
    const g = this.game;
    this.alive = false;
    if (this.beam) { this.beam.release(); this.beam = null; }
    g.audio.loop('laserBoss', false);
    g.onBossDeath(this);
  }
  finish() {
    const g = this.game;
    this.gone = true;
    g.fx.explosion(this.x, 4, this.z, 8); g.fx.debris(this.x, 4, this.z, 40, [this.pal.A, this.pal.B, this.pal.M], 16);
    g.dropScrap(this.x, this.z, 420);
    this.root.traverse((o) => o.geometry && o.geometry.dispose());
    g.scene.remove(this.root);
  }
  headPos(out) { return this.head.localToWorld(out.set(0, -0.05, 2.1)); }

  _pose(dt) {
    const root = this.root;
    root.position.set(this.x, this.y, this.z);
    root.rotation.y = this.heading;
    root.updateMatrixWorld(true);
    _inv.copy(root.matrixWorld).invert();
    const sh = Math.sin(this.heading), ch = Math.cos(this.heading);
    const vlx = this.vx * ch - this.vz * sh, vlz = this.vx * sh + this.vz * ch;
    const g = this.game;
    const bob = this.walker.update(dt, root, _inv, vlx, vlz, Math.hypot(vlx, vlz), this.y > 0.1, (pos) => { g.fx.dust(pos.x, pos.z, 5, 0.6, 3); g.fx.shake(0.12); g.audio.play('step', { pitch: 0.5, vol: 1 }); });
    this.body.position.y = bob + Math.sin(this.t * 1.7) * 0.06;
    this.neck.rotation.y = clamp(angDiff(this.heading, this.aim), -1.2, 1.2);
    const e = this.mat.emissive;
    if (e.r > 0) e.setScalar(Math.max(0, e.r - dt * 5));
    root.updateMatrixWorld(true);
  }

  update(dt) {
    const g = this.game, fx = g.fx, pl = g.player;
    if (this.gone) return;
    if (!this.alive) { this.t += dt; this.neck.rotation.x = damp(this.neck.rotation.x, 1.1, 2, dt); this.body.position.y -= dt * 0.5; if (Math.random() < dt * 9) { fx.explosion(this.x + rand(-2.5, 2.5), rand(1, 7), this.z + rand(-2.5, 2.5), rand(1.5, 3)); g.audio.play('explode', { size: 1.5, vol: 0.7 }); } return; }
    this.t += dt; this.st -= dt;
    const dx = pl.x - this.x, dz = pl.z - this.z, dist = Math.hypot(dx, dz) || 1;
    const toAng = Math.atan2(dx, dz);
    const rage = this.hp < this.maxHp * 0.4;
    let mx = 0, mz = 0, aimRate = 2.2, neckPitch = 0.15;
    const active = pl.alive && g.state === 'play';

    if (this.state === 'intro') {
      this.y = Math.max(0, this.y - dt * 26);
      if (this.y <= 0 && !this.landed) { this.landed = true; fx.ring(this.x, this.z, 1, 12, 0.6, 0xffffff, 1.8); fx.dust(this.x, this.z, 30, 0.9, 9); fx.shake(0.8); g.audio.play('land'); g.audio.play('explode', { size: 2 }); this.walker.reset(this.root); }
      if (this.st <= 0) { this.state = 'walk'; this.st = 1.6; }
    } else if (this.state === 'walk') {
      if (dist > 9) { mx = dx / dist; mz = dz / dist; }
      if (this.st <= 0 && active) {
        const frac = this.hp / this.maxHp;
        if (this.decoyAt.length && frac < this.decoyAt[0]) { this.decoyAt.shift(); this.state = 'holo'; this.st = 1.4; g.banner(['It is... multiplying?', 'HOLOGRAPH PROJECTION ACTIVE'], 'warn', 2); g.audio.play('glitch'); }
        else if (dist < 7.5) { this.state = 'stompTell'; this.st = 0.85; fx.telegraph(this.x, this.z, 8.5, 0.85); }
        else {
          const opts = ['rings', 'beamTell', 'scoops'];
          this.state = opts[this.cycle++ % 3];
          this.st = this.state === 'rings' ? (rage ? 2.6 : 2.0) : this.state === 'beamTell' ? 1.0 : 1.3;
          this.sub = 0; this.subT = 0;
          if (this.state === 'beamTell') { this.sweepDir = Math.random() < 0.5 ? 1 : -1; this.beamAng = toAng - this.sweepDir * 1.1; g.audio.play('charge', { dur: 1.0 }); }
        }
      }
    } else if (this.state === 'rings') {
      this.subT -= dt;
      if (this.subT <= 0) {
        this.subT = 0.55;
        const n = rage ? 24 : 18, h = this.headPos(_v);
        for (let i = 0; i < n; i++) g.proj.spawn({ team: 1, kind: 'bullet', x: this.x, y: 1.6, z: this.z, ang: (i / n) * 6.283 + this.sub * 0.17, speed: 8.5 + this.sub * 0.8, life: 4.5, dmg: 10 * g.dmgMul, color: [0xff7ab0, 0xfff09a, 0x8ad4d8][this.sub % 3], wid: 0.36, len: 0.36, r: 0.28, k: 2.3, ...(Theme.idx ? { color: this.shotColor } : {}) });
        fx.ring(this.x, this.z, 1, 5, 0.3, this.shotColor, 2); g.audio.play('plasma', { vol: 0.7 });
        this.sub++; fx.light(h.x, h.y, h.z, this.shotColor, 10, 0.2);
      }
      if (this.st <= 0) { this.state = 'walk'; this.st = rage ? 0.9 : 1.5; }
    } else if (this.state === 'beamTell' || this.state === 'beam') {
      aimRate = 0; neckPitch = 0.75;
      const h = this.headPos(_v);
      if (this.state === 'beam') this.beamAng += this.sweepDir * (rage ? 0.95 : 0.78) * dt;
      this.aim = this.beamAng;
      const sx = Math.sin(this.beamAng), sz = Math.cos(this.beamAng);
      const d2 = g.world.rayHit(this.x + sx * 3, this.z + sz * 3, sx, sz, 40);
      if (!this.beam) this.beam = fx.holdBeam(this.shotColor, 2.8);
      const ex = this.x + sx * (3 + d2), ez = this.z + sz * (3 + d2);
      this.beam.set(h.x, h.y, h.z, ex, 1.0, ez, this.state === 'beam' ? 0.7 + Math.random() * 0.3 : 0.08);
      if (this.state === 'beam') {
        if (Math.random() < dt * 40) { const k = rand(3, 3 + d2); fx.fire(this.x + sx * k, 0.3, this.z + sz * k, 1, 0.5); }
        fx.sparks(ex, 1, ez, 1, this.shotColor, 7);
        // damage: distance from player to beam segment
        const px = pl.x - this.x, pz = pl.z - this.z;
        const u = clamp(px * sx + pz * sz, 3, 3 + d2);
        const cx = px - sx * u, cz = pz - sz * u;
        if (pl.alive && !pl.untargetable && cx * cx + cz * cz < (pl.radius + 0.5) ** 2) { this.tick = (this.tick || 0) - dt; if (this.tick <= 0) { this.tick = 0.1; g.damage(pl, 5 * g.dmgMul, { x: pl.x, z: pl.z }); } }
      }
      if (this.st <= 0) {
        if (this.state === 'beamTell') { this.state = 'beam'; this.st = 2.8; g.audio.loop('laserBoss', true); fx.shake(0.3); }
        else { this.state = 'walk'; this.st = 1.2; this.beam.release(); this.beam = null; g.audio.loop('laserBoss', false); }
      }
    } else if (this.state === 'scoops') {
      this.subT -= dt;
      if (this.subT <= 0 && this.sub < (rage ? 10 : 7)) {
        this.subT = 0.13; this.sub++;
        const h = this.headPos(_v);
        g.proj.lob({ team: 1, x0: h.x, y0: h.y, z0: h.z, x1: pl.x + rand(-7.5, 7.5) + pl.vx * 0.6, z1: pl.z + rand(-7.5, 7.5) + pl.vz * 0.6, T: 1.5, dmg: 34 * g.dmgMul, aoe: 3.1, height: 8 });
        g.audio.play('mortar', { vol: 0.6 });
      }
      if (this.st <= 0) { this.state = 'walk'; this.st = 1.4; }
    } else if (this.state === 'stompTell') {
      this.body.position.y += 0.4;
      if (this.st <= 0) {
        this.state = 'walk'; this.st = 1.3;
        g.explode(this.x, this.z, 8.5, 42 * g.dmgMul, 1, { big: true });
        fx.ring(this.x, this.z, 1, 9, 0.4, 0xffffff, 2); fx.dust(this.x, this.z, 30, 0.8, 9); fx.shake(0.6); g.audio.play('land');
        if (pl.alive && Math.hypot(pl.x - this.x, pl.z - this.z) < 9) { pl.vx += dx / dist * 22; pl.vz += dz / dist * 22; }
      }
    } else if (this.state === 'holo') {
      if (this.st <= 0) {
        this.state = 'walk'; this.st = 1.0;
        g.spawnGroup([['holo', rage ? 5 : 4], ['drone', 3]], { near: this, delay: 0.3 });
      }
    }

    const sp = this.def.speed * (rage ? 1.3 : 1);
    const k = 1 - Math.exp(-3 * dt);
    this.vx += (mx * sp - this.vx) * k; this.vz += (mz * sp - this.vz) * k;
    this.x += this.vx * dt; this.z += this.vz * dt;
    const lim = g.world.half - 3; this.x = clamp(this.x, -lim, lim); this.z = clamp(this.z, -lim, lim);
    if (Math.hypot(mx, mz) > 0.1) this.heading += clamp(angDiff(this.heading, Math.atan2(mx, mz)), -1.2 * dt, 1.2 * dt);
    else this.heading += clamp(angDiff(this.heading, this.aim), -0.7 * dt, 0.7 * dt);
    if (aimRate) this.aim += clamp(angDiff(this.aim, toAng), -aimRate * dt, aimRate * dt);
    this.neck.rotation.x = damp(this.neck.rotation.x, neckPitch, 4, dt);
    // crush obstacles underfoot
    for (const o of g.world.obstacles) if (o.alive && o.hp !== undefined && Math.hypot(o.x - this.x, o.z - this.z) < 3) g.damageObstacle(o, 999);
    this._pose(dt);
  }
  dispose() { if (this.beam) this.beam.release(); this.game.audio.loop('laserBoss', false); if (this.root.parent) { this.root.traverse((o) => o.geometry && o.geometry.dispose()); this.game.scene.remove(this.root); } this.mat.dispose(); }
}

// ---------------------------------------------------------------------
// Boss 2: the Neural Overmind
// ---------------------------------------------------------------------
export class Overmind {
  constructor(game) {
    this.game = game; this.team = 1; this.isBoss = true; this.static = true;
    this.name = ['The Overmind', 'NEURAL OVERMIND'];
    this.x = 0; this.z = 0; this.y = 0; this.radius = 3.4;
    this.maxHp = this.hp = 9000;
    this.alive = true; this.untargetable = false;
    this.def = { fly: false, speed: 0 };
    this.shielded = true; this.nodes = []; this.links = [];
    this.t = 0; this.spiral = 0; this.spT = 0; this.st = 4; this.state = 'idle'; this.sub = 0; this.subT = 0; this.cycle = 0;
    this.summonT = 8; this.regrown = false; this.beams = []; this.beamAng = 0;
    const P = game.world.pal;
    this.mat = toonMat();
    const root = (this.root = new THREE.Group());
    const b = new Builder(P);
    b.cyl(P.metalD, 4.2, 4.8, 0.8, 12, 0, 0.4, 0); b.cyl(P.metal, 3.2, 3.8, 0.9, 12, 0, 1.2, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      b.box(P.metalD, 0.7, 2.6, 0.7, Math.cos(a) * 3.3, 2.2, Math.sin(a) * 3.3, 0, -a, 0.2);
      b.gbox(0xff3b2a, 2.4, 0.2, 0.5, 0.1, Math.cos(a) * 3.7, 2.0, Math.sin(a) * 3.7, 0, -a + Math.PI / 2, 0);
      b.cyl(0x1a1a1e, 0.16, 0.16, 5, 6, Math.cos(a) * 5.6, 0.3, Math.sin(a) * 5.6, Math.PI / 2, 0, -a + Math.PI / 2);
    }
    b.torus(P.metalD, 2.9, 0.22, 0, 2.9, 0, Math.PI / 2, 0, 0, 16);
    root.add(b.build(this.mat));
    // the brain
    const bb = new Builder(P);
    bb.gball(0xff6aa0, 1.25, 2.3, 2, 0, 0, 0, 1, 0.82, 1.1);
    for (let i = -2; i <= 2; i++) bb.gball(0xffa0c4, 1.9, 0.45, 1, i * 0.8, 1.4 - Math.abs(i) * 0.25, 0.3, 1, 0.6, 2.6);
    bb.gbox(0x7a1a3a, 0.6, 0.12, 2.4, 4.2, 0, 0.6, 0);
    this.brain = bb.build(this.mat);
    this.brain.position.y = 4.4;
    root.add(this.brain);
    const sm = new THREE.Mesh(new THREE.IcosahedronGeometry(4.6, 1), new THREE.MeshBasicMaterial({ wireframe: true, toneMapped: false, transparent: true, depthWrite: false, color: 0x4ad8ff }));
    sm.material.color.multiplyScalar(1.5); sm.layers.set(1); sm.position.y = 3.2;
    root.add(sm);
    this.shieldMesh = sm;
    game.scene.add(root);
    this.ob = game.world.addObstacle({ x: 0, z: 0, hx: 3.2, hz: 3.2, h: 1.0, alive: true });
    this.spawnNodes(4);
  }

  spawnNodes(n) {
    const g = this.game;
    const R = 13;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + (n === 4 ? 0.785 : this.t);
      const s = new Structure(g, 'node', Math.cos(a) * R, Math.sin(a) * R, { hp: 520 });
      g.structures.push(s); g.refreshTargets();
      this.nodes.push(s);
      this.links.push({ s, beam: g.fx.holdBeam(0x4ad8ff, 1.8) });
      g.fx.spawnBeam(s.x, s.z, 0x4ad8ff);
    }
    this.shielded = true;
  }

  takeDamage(d, info = {}) {
    if (!this.alive) return 0;
    if (this.shielded) {
      this.game.fx.sparks(info.x ?? this.x, 2, info.z ?? this.z, 2, 0x4ad8ff, 6);
      this.blockT = (this.blockT || 0);
      if (this.blockT <= 0) { this.blockT = 1.4; this.game.floatText(this.x, 6, this.z, Theme.idx ? 'SHIELDED' : 'Covered!', 'warn'); }
      return 0;
    }
    this.hp -= d;
    this.mat.emissive.setScalar(0.5);
    if (this.hp <= 0) { this.alive = false; this._stopBeams(); this.game.onBossDeath(this); }
    return d;
  }
  _stopBeams() { for (const b of this.beams) b.release(); this.beams = []; this.game.audio.loop('laserBoss', false); for (const l of this.links) l.beam.release(); this.links = []; }
  finish() {
    const g = this.game;
    this.gone = true;
    g.fx.explosion(0, 4, 0, 11); g.fx.debris(0, 4, 0, 50, [0xff6aa0, 0x4a5160, 0x9aa3b2], 18);
    this.brain.visible = false; this.shieldMesh.visible = false;
    g.dropScrap(0, 0, 600);
  }

  update(dt) {
    const g = this.game, fx = g.fx, pl = g.player;
    if (this.gone) return;
    this.t += dt;
    const e = this.mat.emissive;
    if (e.r > 0) e.setScalar(Math.max(0, e.r - dt * 5));
    this.brain.rotation.y += dt * 0.4;
    this.brain.scale.setScalar(1 + Math.sin(this.t * 3.2) * 0.04);
    if (!this.alive) { if (Math.random() < dt * 12) { fx.explosion(rand(-4, 4), rand(1, 7), rand(-4, 4), rand(1.5, 3.5)); g.audio.play('explode', { size: 1.5, vol: 0.7 }); } this.brain.position.y -= dt * 0.6; return; }
    this.blockT = (this.blockT || 0) - dt;
    // shield links
    for (let i = this.links.length - 1; i >= 0; i--) {
      const l = this.links[i];
      if (!l.s.alive) { l.beam.release(); this.links.splice(i, 1); continue; }
      l.beam.set(l.s.x, 4.4, l.s.z, 0, 4.4, 0, 0.1 + Math.sin(this.t * 14 + i) * 0.05);
    }
    const was = this.shielded;
    this.shielded = this.links.length > 0;
    this.shieldMesh.visible = this.shielded;
    this.shieldMesh.rotation.y -= dt * 0.5;
    if (was && !this.shielded) { g.banner(['The lid is off!', 'LATTICE SHIELD DOWN'], 'good', 2.2); fx.ring(0, 0, 2, 10, 0.5, 0x4ad8ff, 2); g.audio.play('glitch'); fx.shake(0.5); }
    const frac = this.hp / this.maxHp;
    const active = pl.alive && g.state === 'play';
    if (!active) return;
    if (!this.regrown && frac < 0.5 && !this.shielded) { this.regrown = true; this.spawnNodes(3); g.banner(['It is growing back!', 'BRAINSTEM NODES REGROWN'], 'warn', 2.2); g.audio.play('alarm'); this._endAttack(); }
    const rage = frac < 0.5;
    // constant spiral
    this.spT -= dt;
    if (this.spT <= 0) {
      this.spT = rage ? 0.13 : 0.19;
      this.spiral += rage ? 0.21 : 0.17;
      const arms = this.shielded ? 2 : rage ? 4 : 3;
      for (let i = 0; i < arms; i++) g.proj.spawn({ team: 1, kind: 'bullet', x: 0, y: 1.6, z: 0, ang: this.spiral + (i / arms) * 6.283, speed: 7.5, life: 5.5, dmg: 9 * g.dmgMul, color: g.shotColor, wid: 0.34, len: 0.34, r: 0.27, k: 2.2 });
    }
    this.summonT -= dt;
    if (this.summonT <= 0) { this.summonT = rage ? 9 : 12; if (g.enemies.filter((q) => q.alive).length < 9) g.spawnGroup(rage ? [['roller', 4], ['grunt', 2]] : [['drone', 4], ['grunt', 1]], {}); }
    if (this.shielded) return;
    // attack cycle (shield down)
    this.st -= dt;
    if (this.state === 'idle') {
      if (this.st <= 0) {
        this.state = ['beamTell', 'rain', 'burst'][this.cycle++ % 3];
        this.st = this.state === 'beamTell' ? 1.1 : this.state === 'rain' ? 2.2 : 1.8;
        this.sub = 0; this.subT = 0;
        if (this.state === 'beamTell') {
          this.beamAng = Math.atan2(pl.x, pl.z) + 0.9; this.beamDir = Math.random() < 0.5 ? 1 : -1;
          const n = rage ? 3 : 2;
          for (let i = 0; i < n; i++) this.beams.push(fx.holdBeam(0xff4a9a, 2.8));
          g.audio.play('charge', { dur: 1.1 });
        }
      }
    } else if (this.state === 'beamTell' || this.state === 'beam') {
      const live = this.state === 'beam';
      if (live) this.beamAng += this.beamDir * (rage ? 0.62 : 0.5) * dt;
      const n = this.beams.length;
      for (let i = 0; i < n; i++) {
        const a = this.beamAng + (i / n) * 6.283;
        const sx = Math.sin(a), sz = Math.cos(a);
        const d2 = g.world.rayHit(sx * 3.6, sz * 3.6, sx, sz, 44);
        this.beams[i].set(sx * 3, 3.6, sz * 3, sx * (3.6 + d2), 1.0, sz * (3.6 + d2), live ? 0.8 + Math.random() * 0.3 : 0.08);
        if (live) {
          if (Math.random() < dt * 30) { const k = rand(4, 3.6 + d2); fx.fire(sx * k, 0.3, sz * k, 1, 0.5); }
          const u = clamp(pl.x * sx + pl.z * sz, 3.6, 3.6 + d2);
          const cx = pl.x - sx * u, cz = pl.z - sz * u;
          if (!pl.untargetable && cx * cx + cz * cz < (pl.radius + 0.55) ** 2) { this.tick = (this.tick || 0) - dt; if (this.tick <= 0) { this.tick = 0.1; g.damage(pl, 5.5 * g.dmgMul, { x: pl.x, z: pl.z }); } }
        }
      }
      if (this.st <= 0) {
        if (!live) { this.state = 'beam'; this.st = rage ? 6 : 4.5; g.audio.loop('laserBoss', true); fx.shake(0.3); }
        else this._endAttack();
      }
    } else if (this.state === 'rain') {
      this.subT -= dt;
      if (this.subT <= 0 && this.sub < (rage ? 14 : 9)) {
        this.subT = 0.14; this.sub++;
        g.proj.lob({ team: 1, x0: rand(-1, 1), y0: 6, z0: rand(-1, 1), x1: pl.x + rand(-8, 8) + pl.vx * 0.7, z1: pl.z + rand(-8, 8) + pl.vz * 0.7, T: 1.5, dmg: 34 * g.dmgMul, aoe: 3.1, height: 9 });
        g.audio.play('mortar', { vol: 0.5 });
      }
      if (this.st <= 0) this._endAttack();
    } else if (this.state === 'burst') {
      this.subT -= dt;
      if (this.subT <= 0) {
        this.subT = 0.5;
        const n = rage ? 30 : 22;
        for (let i = 0; i < n; i++) g.proj.spawn({ team: 1, kind: 'bullet', x: 0, y: 1.6, z: 0, ang: (i / n) * 6.283 + this.sub * 0.1, speed: 10 + (this.sub % 2) * 2, life: 4.5, dmg: 10 * g.dmgMul, color: 0xff4a9a, wid: 0.4, len: 0.4, r: 0.3, k: 2.3 });
        this.sub++; fx.ring(0, 0, 2, 7, 0.3, 0xff4a9a, 2); g.audio.play('plasma', { vol: 0.8 });
      }
      if (this.st <= 0) this._endAttack();
    }
  }
  _endAttack() { for (const b of this.beams) b.release(); this.beams = []; this.game.audio.loop('laserBoss', false); this.state = 'idle'; this.st = this.hp < this.maxHp * 0.5 ? 1.2 : 2.0; }
  dispose() { this._stopBeams(); if (this.root.parent) { this.root.traverse((o) => o.geometry && o.geometry.dispose()); this.game.scene.remove(this.root); } this.mat.dispose(); }
}
