// Mission structures and the two set-piece bosses.
import * as THREE from 'three';
import { Walker } from '../mech/mech.js';
import { Builder, toonMat } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand, damp } from '../core/util.js';
import { bossPhase } from './bossphase.js';
import { bossMoves } from './moves.js';

const _v = new THREE.Vector3();
const _inv = new THREE.Matrix4();

// ---------------------------------------------------------------------
// Structures: relays (hostile objectives), convoy (friendly), nodes (the Chorus's place settings / choir nodes)
// ---------------------------------------------------------------------
export class Structure {
  constructor(game, kind, x, z, opts = {}) {
    this.game = game; this.kind = kind; this.x = x; this.z = z; this.y = 0;
    const horror = Theme.idx === 1;
    this.team = kind === 'convoy' ? 0 : 1;
    this.radius = kind === 'convoy' ? 2.6 : kind === 'node' ? 1.5 : 1.7;
    this.maxHp = this.hp = opts.hp || 400;
    this.alive = true; this.untargetable = false; this.static = true;
    this.name = { relay: ['Lullaby Pot', 'Dream Relay'], convoy: ['Buffet Table', 'Nursery Convoy'], node: ['Place Setting', 'Choir Node'] }[kind];
    this.mat = toonMat();
    if (horror && this.team === 1) { this.mat.userData.rim.value = 1.1; this.mat.userData.rimColor.value.set(0xffa070); } // a hot rim: the war relay was a dark lump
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
    // ---- second layer: what each of these is made of, and one part that keeps moving ----
    const TAU = 6.2832, sp = new Builder(P); let spinY = 0, spinRate = 1;
    if (kind === 'relay') {
      if (horror) {
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.ball(P.metal, 0.07, 0, Math.cos(a) * 1.72, 0.62, Math.sin(a) * 1.72); b.box(i % 2 ? P.accent : P.metalD, 0.5, 0.16, 0.04, Math.cos(a) * 1.12, 1.2, Math.sin(a) * 1.12, 0, -a + 1.5708, 0); }
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; b.cyl(0x1a1a1e, 0.06, 0.06, 2.6, 5, Math.cos(a) * 1.16, 1.9, Math.sin(a) * 1.16, 0, 0, 0); for (const y of [1.0, 1.9, 2.8]) b.box(P.metalD, 0.18, 0.06, 0.18, Math.cos(a) * 1.16, y, Math.sin(a) * 1.16); }
        for (let i = 0; i < 6; i++) b.box(P.metalD, 0.4, 0.04, 0.08, 0, 1.4 + i * 0.3, 1.22 - i * 0.045);                                 // rungs up the mast
        b.cbox(P.metalD, 0.7, 0.9, 0.4, -1.5, 1.0, 0.6, 0.04, 0, 0.5, 0); b.gbox(P.glow, 2.0, 0.4, 0.3, 0.03, -1.4, 1.14, 0.8, 0, 0.5, 0); for (let i = 0; i < 3; i++) b.box(P.metal, 0.5, 0.03, 0.03, -1.4, 0.72 + i * 0.07, 0.8, 0, 0.5, 0);
        for (const y of [3.6, 4.6, 5.6]) { b.torus(P.metal, 0.14, 0.03, 0, y, 0); b.box(P.metalD, 0.6, 0.04, 0.04, 0, y, 0); }
        sp.box(P.metalD, 2.0, 0.08, 0.14, 0, 0, 0); for (const s of [1, -1]) { sp.cyl(P.metal, 0.26, 0.1, 0.12, 8, s * 0.95, 0.1, 0, 0, 0, s * -0.6); sp.gball(P.glow, 2.6, 0.06, 0, s * 1.04, 0.2, 0); } sp.cyl(P.metalD, 0.1, 0.1, 0.2, 6, 0, 0, 0);
        spinY = 6.2; spinRate = 1.6;
      } else {
        for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.ball(0x8a8a92, 0.06, 0, Math.cos(a) * 1.82, 2.1, Math.sin(a) * 1.82); }
        b.torus(0x55555c, 1.62, 0.05, 0, 0.9, 0); b.torus(0x55555c, 1.68, 0.05, 0, 1.6, 0);
        for (const [a, y, s] of [[0.5, 1.9, 0.26], [2.2, 1.7, 0.2], [3.9, 1.95, 0.3], [5.2, 1.6, 0.18]]) { b.gball(0x9ad85a, 1.3, s, 0, Math.cos(a) * 1.72, y, Math.sin(a) * 1.72, 0.7, 1.6, 0.4); b.gball(0x9ad85a, 1.3, s * 0.5, 0, Math.cos(a) * 1.7, y - s * 2.2, Math.sin(a) * 1.7); } // it has boiled over
        b.cyl(0x8a8a92, 1.5, 1.5, 0.08, 12, -1.9, 0.9, 1.0, 1.2, 0, 0.5); b.ball(0x3a2a22, 0.14, 0, -2.24, 1.02, 1.22);                         // the lid, set against the side
        b.rbox(0xfff4e0, 0.8, 0.5, 0.04, 0, 1.2, 1.64, 0.04); b.box(0xd8442f, 0.5, 0.06, 0.05, 0, 1.3, 1.65); b.box(0xd8442f, 0.3, 0.06, 0.05, 0, 1.14, 1.65);   // a label nobody has read
        for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; sp.gball(0xc8f07a, 1.5, 0.14 + i * 0.05, 0, Math.cos(a) * 0.8, 0.1 + i * 0.12, Math.sin(a) * 0.8); sp.ball(0x2a2a2e, 0.05, 0, Math.cos(a + 1) * 1.3, 0.7 + i * 0.3, Math.sin(a + 1) * 1.3); sp.box(0xe8e8f0, 0.12, 0.01, 0.05, Math.cos(a + 1) * 1.3, 0.74 + i * 0.3, Math.sin(a + 1) * 1.3); }
        spinY = 2.4; spinRate = 1.1;
      }
    } else if (kind === 'convoy') {
      if (horror) {
        for (const s of [1, -1]) { for (let i = 0; i < 5; i++) b.box(P.metalD, 0.04, 1.7, 0.03, -1.9 + i * 0.95, 1.3, s * 1.31); for (let i = 0; i < 8; i++) b.box(i % 2 ? P.accent : 0x1a1a1e, 0.56, 0.2, 0.03, -1.96 + i * 0.56, 0.6, s * 1.42); b.box(P.metalD, 4.2, 0.06, 0.06, 0, 2.5, s * 1.2); }
        b.gbox(0xfff0c0, 2.2, 0.3, 0.2, 0.04, 2.21, 0.9, 0.8); b.gbox(0xfff0c0, 2.2, 0.3, 0.2, 0.04, 2.21, 0.9, -0.8); b.box(0x1a1a1e, 0.04, 0.4, 1.8, 2.21, 1.7, 0); b.cbox(P.metalD, 0.3, 0.3, 2.7, 2.3, 0.4, 0, 0.05);
        b.axle(0x1a1a1e, 0.46, 0.3, 10, -2.36, 1.3, 0); b.ball(P.metal, 0.14, 0, -2.52, 1.3, 0); for (const xx of [-2.1, -0.7, 0.7, 2.1]) for (const s of [1, -1]) b.ball(P.metal, 0.05, 0, xx, 2.1, s * 1.31);
        sp.cyl(P.metalD, 0.05, 0.05, 0.4, 5, 0, 0.2, 0); sp.box(P.metal, 0.9, 0.3, 0.06, 0, 0.5, 0); sp.gball(0x7affc8, 2.4, 0.06, 0, 0, 0.72, 0);
        spinY = 2.9; spinRate = 0.9;
      } else {
        for (let i = 0; i < 12; i++) for (const s of [1, -1]) b.ball(i % 2 ? P.cloth1 : P.cloth2, 0.22, 0, -2.2 + i * 0.4, 1.34, s * 1.3, 1, 1.1, 0.3);     // a scalloped hem
        for (const s of [1, -1]) b.box(P.cloth2, 0.06, 0.5, 2.5, s * 2.4, 1.2, 0);
        for (const xx of [-2.25, 2.25]) b.cyl(P.woodD, 0.05, 0.05, 2.2, 5, xx, 2.5, -1.15);
        b.flex(0.5, true); for (let i = 0; i < 9; i++) b.cone([P.food1, P.food2, P.food3][i % 3], 0.2, 0.36, 3, -2.0 + i * 0.5, 3.36 - Math.sin((i / 8) * 3.1416) * 0.3, -1.15, 3.1416, 0.5, 0); b.flex(0);
        for (const [xx, zz] of [[0.2, 0.75], [1.0, -0.7], [2.0, -0.6]]) { b.cyl(0xffffff, 0.3, 0.22, 0.04, 10, xx, 1.5, zz); b.cyl(P.cloth1, 0.2, 0.2, 0.02, 8, xx, 1.53, zz); b.box(0xc0c4cc, 0.03, 0.01, 0.4, xx + 0.4, 1.5, zz); b.box(0xc0c4cc, 0.03, 0.01, 0.4, xx - 0.4, 1.5, zz); }
        b.ball(0xfff4e0, 0.3, 1, 0.4, 1.8, -0.5, 1, 0.85, 1); b.cyl(0xfff4e0, 0.06, 0.04, 0.3, 6, 0.74, 1.86, -0.5, 0, 0, -1.0); b.torus(0xfff4e0, 0.14, 0.035, 0.08, 1.8, -0.5, 0, 0, 0, 8); b.ball(P.cloth1, 0.07, 0, 0.4, 2.1, -0.5);  // the teapot
        for (let i = 0; i < 4; i++) b.cyl(0xffffff, 0.24, 0.24, 0.03, 10, -0.2, 1.5 + i * 0.035, -0.75);
        sp.cyl(0xff8ab0, 0.5, 0.56, 0.36, 10, 0, 0.18, 0); sp.ball(0xff8ab0, 0.5, 1, 0, 0.36, 0, 1, 0.5, 1); for (let i = 0; i < 6; i++) sp.ball(0xffffff, 0.07, 0, Math.cos(i * 1.05) * 0.42, 0.42, Math.sin(i * 1.05) * 0.42); sp.ball(0xd8442f, 0.09, 0, 0, 0.66, 0); // a jelly that will not keep still
        spinY = 1.5; spinRate = 0.5; sp._at = [2.0, -0.6];
      }
    } else {
      const c1 = horror ? P.metalD : P.stoneD, c2 = horror ? P.metal : P.stone, gl = horror ? 0xff4a9a : 0xff8ad0;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.ball(c2, 0.07, 0, Math.cos(a) * 1.44, 0.52, Math.sin(a) * 1.44); }
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; b.cyl(horror ? 0x1a1a1e : P.cloth1, 0.05, 0.05, 3.0, 5, Math.cos(a) * 0.8, 2.0, Math.sin(a) * 0.8, 0, 0, 0); b.cone(c1, 0.16, 0.9, 4, Math.cos(a) * 0.86, 3.9, Math.sin(a) * 0.86, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); b.box(c1, 0.3, 0.3, 0.3, Math.cos(a) * 0.74, 3.5, Math.sin(a) * 0.74, 0, -a, 0); } // the claw that holds it
      if (horror) { for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; b.cbox(P.accent, 0.5, 0.3, 0.05, Math.cos(a) * 1.4, 0.3, Math.sin(a) * 1.4, 0.02, 0, -a + 1.5708, 0.0); b.cone(c1, 0.12, 0.5, 4, Math.cos(a + 0.78) * 1.5, 0.7, Math.sin(a + 0.78) * 1.5, Math.sin(a + 0.78) * 0.8, 0, -Math.cos(a + 0.78) * 0.8); } }
      else { // a place laid at its foot: plate, napkin, knife and fork, and a ribbon on the post
        b.cyl(0xffffff, 0.5, 0.4, 0.05, 12, 0, 0.53, 1.0); b.cyl(P.cloth1, 0.34, 0.34, 0.02, 10, 0, 0.56, 1.0); b.cone(0xfff4e0, 0.16, 0.3, 4, 0, 0.72, 1.0); b.box(0xc0c4cc, 0.04, 0.02, 0.5, 0.62, 0.52, 1.0); b.box(0xc0c4cc, 0.04, 0.02, 0.5, -0.62, 0.52, 1.0);
        for (const s of [1, -1]) { b.ball(P.cloth2, 0.22, 0, s * 0.3, 3.0, 0.72, 1.3, 0.8, 0.4); b.box(P.cloth2, 0.12, 0.5, 0.04, s * 0.14, 2.66, 0.76, 0, 0, s * 0.2); } b.ball(0xffffff, 0.1, 0, 0, 3.0, 0.78);
      }
      sp.torus(horror ? P.metal : 0xffd84a, 1.3, 0.045, 0, 0, 0, 1.5708 + 0.35, 0, 0, 16); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; sp.gball(gl, 2.4, 0.11, 0, Math.cos(a) * 1.3, Math.sin(a) * 0.45, Math.sin(a) * 1.22); }
      spinY = 4.4; spinRate = 1.8;
    }
    this.root = b.build(this.mat);
    if (sp.solid.length || sp.glow.length) { const sm = (this.spin = sp.build(this.mat)); sm.position.set(sp._at ? sp._at[0] : 0, spinY, sp._at ? sp._at[1] : 0); this.spinRate = spinRate; this.root.add(sm); }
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
    if (this.spin) { this.spin.rotation.y += dt * this.spinRate * (f < 0.3 ? 2.2 : 1); if (this.kind === 'convoy' && !g.horror) { const w = Math.sin(this.t * 6) * 0.06; this.spin.scale.set(1 + w, 1 - w, 1 + w); } else if (this.kind === 'node') this.spin.rotation.z = Math.sin(this.t * 1.3) * 0.2; }
    if (f < 0.6) { this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = f < 0.3 ? 0.12 : 0.3; g.fx.smoke(this.x + rand(-0.8, 0.8), 2.4, this.z + rand(-0.8, 0.8), 1, 0.6); } }
    if (this.kind === 'node' && g.state === 'play') {
      this.cd -= dt;
      const pl = g.player;
      if (this.cd <= 0 && pl.alive) {
        this.cd = rand(3.2, 4.2);
        const a = Math.atan2(pl.x - this.x, pl.z - this.z);
        for (let i = -1; i <= 1; i += 2) g.proj.spawn({ team: 1, kind: 'bullet', x: this.x, y: 1.7, z: this.z, ang: a + i * 0.12, speed: 13, life: 3, dmg: 15 * g.dmgMul, color: g.shotColor, wid: 0.48, len: 0.6, r: 0.34, k: 2.2 });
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
    this.name = ['Banana Split Giraffe', 'DREAM BROADCASTER GIRAFFE'];
    this.x = x; this.z = z; this.y = 0; this.vx = 0; this.vz = 0;
    this.radius = 2.5;
    this.maxHp = this.hp = 11500 * (1 + game.tier * 0.04);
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
        upper: mk((b) => b.lathe('A', [[0.22, 0], [0.38, L1 * 0.15], [0.33, L1 * 0.55], [0.2, L1 * 0.92], [0, L1]], 10, 0, 0, 0, Math.PI).box('B', 0.58, 0.3, 0.4, 0, -L1 * 0.6, 0.1).axle('K', 0.26, 0.7, 8, 0, -L1, 0)
          .torus('K', 0.36, 0.05, 0, -L1 * 0.12, 0).torus(horror ? 'L' : 'B', 0.3, 0.035, 0, -L1 * 0.82, 0).ball('L', 0.06, 0, 0.36, -L1, 0).ball('L', 0.06, 0, -0.36, -L1, 0)
          .cbox(horror ? 'M' : 'L', 0.3, L1 * 0.44, 0.1, 0, -L1 * 0.36, sz * 0.3, 0.03).box(horror ? 'B' : 'B', 0.2, 0.05, 0.11, 0, -L1 * 0.26, sz * 0.31).box(horror ? 'B' : 'B', 0.2, 0.05, 0.11, 0, -L1 * 0.4, sz * 0.31)),
        lower: mk((b) => b.lathe('A', [[0.2, 0], [0.17, L2 * 0.4], [0.26, L2 * 0.85], [0.24, L2], [0, L2 * 1.01]], 10, 0, 0, 0, Math.PI).box('B', 0.42, 0.2, 0.3, 0, -L2 * 0.3, 0.1)
          .torus('K', 0.2, 0.035, 0, -L2 * 0.5, 0).torus('K', 0.25, 0.04, 0, -L2 * 0.9, 0).box('B', 0.3, 0.14, 0.24, 0, -L2 * 0.66, 0.08).cyl('K', 0.03, 0.03, L2 * 0.6, 4, 0.16, -L2 * 0.5, -0.12)),
        foot: mk((b) => { b.cyl('B', 0.4, 0.56, 0.4, 8, 0, -0.05, 0).cyl('K', 0.3, 0.3, 0.2, 8, 0, 0.2, 0).torus('K', 0.52, 0.05, 0, -0.2, 0); for (let i = -1; i <= 1; i++) b.ball(horror ? 'M' : 'K', 0.11, 1, i * 0.24, -0.14, sz * 0.5, 1, 0.9, 1.1); return b; }),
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
    else { b.ball(0xffffff, 0.7, 1, 0, hipY + 1.7, -0.9, 1, 0.7, 1); b.ball(0xff8ab0, 0.6, 1, 0.3, hipY + 1.7, 0.3, 1, 0.7, 1); b.ball(0xd8442f, 0.2, 0, 0, hipY + 2.3, -0.9);
      const cols = [0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff];
      for (let i = 0; i < 9; i++) { const z = -1.8 + i * 0.45; for (const sx of [1, -1]) b.box(cols[(i + (sx > 0 ? 0 : 2)) % 5], 0.04, 0.3, 0.26, sx * 1.1, hipY + 0.9 - Math.sin((i / 8) * Math.PI) * 0.3, z, 0, 0, 0); }
      b.flex(0.5, true); for (let i = 0; i < 6; i++) { const x = (i % 2 ? 1 : -1) * (0.5 + (i % 3) * 0.2), z = -1.4 + i * 0.5, top = hipY + 3.0 + (i % 3) * 0.5; b.cyl(0xfffbe8, 0.012, 0.012, top - hipY - 1.2, 3, x, (top + hipY + 1.2) / 2, z); b.ball(cols[i % 5], 0.34, 1, x, top, z, 1, 1.2, 1); } b.flex(0);
      b.box(0xfffbe8, 2.3, 0.5, 0.05, 0, hipY - 0.5, 2.3); b.box(0xd8442f, 2.1, 0.12, 0.06, 0, hipY - 0.5, 2.33); }
    { // second layer on the hull
      const cy = hipY + 0.35;
      if (horror) {
        for (const z of [-1.3, -0.1, 1.1]) b.torus('K', 1.09, 0.06, 0, cy, z, 0, 0, 0, 14);                                                     // hoops that hold the plating on
        for (let i = 0; i < 7; i++) b.cbox(i % 2 ? 'M' : 'K', 0.5, 0.2 + (i % 2) * 0.1, 0.5, 0, cy + 1.04, -1.7 + i * 0.56, 0.05);                // a spine of plates
        for (const sx of [1, -1]) { for (let i = 0; i < 4; i++) b.box('K', 0.06, 0.1, 0.44, sx * 1.06, cy - 0.2 - i * 0.16, 0.5); for (let i = 0; i < 8; i++) b.ball('L', 0.045, 0, sx * 1.0, cy + 0.42, -1.7 + i * 0.5); b.cyl('K', 0.07, 0.07, 2.6, 5, sx * 0.7, cy + 0.86, 0.3, 1.5708, 0, 0); b.cbox('B', 0.05, 0.3, 0.5, sx * 1.08, cy - 0.5, -1.4, 0.02); }
        for (let i = 0; i < 3; i++) b.box(i % 2 ? 'K' : 'B', 0.5, 0.12, 0.05, (i - 1) * 0.5, hipY - 0.66, 2.24, 0, 0, 0.5);                       // hazard marks under the emitter
        b.cyl('K', 0.2, 0.26, 0.5, 8, 0.5, cy + 1.3, -1.6); b.gcyl('S', 2.0, 0.15, 0.15, 0.04, 8, 0.5, cy + 1.56, -1.6); b.cyl('K', 0.2, 0.26, 0.5, 8, -0.5, cy + 1.3, -1.6); b.gcyl('S', 2.0, 0.15, 0.15, 0.04, 8, -0.5, cy + 1.56, -1.6);
      } else {
        for (let i = 0; i < 5; i++) b.torus(0x5a3220, 1.1, 0.045, 0, cy + 0.03, -1.6 + i * 0.8, 0, 0.5, 0, 14);                                    // chocolate sauce, poured crosswise
        for (let i = 0; i < 26; i++) { const a = (i * 2.4) % 3.1416, z = -1.9 + ((i * 0.37) % 1) * 3.8; b.box([0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xffffff][i % 5], 0.1, 0.035, 0.035, Math.cos(a) * 1.08, cy + Math.sin(a) * 1.02, z, 0, i, a); } // sprinkles
        for (const sx of [1, -1]) for (let i = 0; i < 3; i++) { b.cyl(0xfff0b0, 0.3, 0.3, 0.06, 10, sx * 1.06, cy - 0.5, -1.3 + i * 1.2, 0, 0, 1.5708); b.cyl(0xf0d880, 0.12, 0.12, 0.07, 6, sx * 1.07, cy - 0.5, -1.3 + i * 1.2, 0, 0, 1.5708); } // banana slices
        for (const sx of [1, -1]) b.cbox(0xe8b060, 0.08, 1.3, 0.5, sx * 0.4, cy + 1.7, -1.7, 0.02, -0.3, 0, sx * -0.2);                            // wafers stuck in the back
        for (const sx of [1, -1]) b.ball(0xd8442f, 0.3, 0, sx * 0.34, hipY - 0.5, 2.36, 1.2, 0.8, 0.4); b.ball(0xfffbe8, 0.14, 0, 0, hipY - 0.5, 2.42); // a bow on the ribbon
      }
    }
    body.add(b.build(this.mat));
    // neck + head
    const neck = (this.neck = new THREE.Object3D());
    neck.position.set(0, hipY + 1.2, 1.7);
    body.add(neck);
    const nb = new Builder(pal);
    for (let i = 0; i < 5; i++) { nb.lathe(i % 2 ? 'B' : 'A', [[0.44 - i * 0.03, 0], [0.5 - i * 0.03, 0.45], [0.42 - i * 0.03, 0.95], [0, 0.96]], 10, 0, 0.02 + i * 0.95, i * 0.16); nb.box('K', 0.5, 0.2, 0.5, 0, 0.98 + i * 0.95, i * 0.16 + 0.05); }
    for (let i = 0; i < 5; i++) { // collars, and something running up the back of the neck
      const y = 0.5 + i * 0.95, z = i * 0.16, r = 0.5 - i * 0.03;
      if (horror) { nb.torus('L', r + 0.02, 0.03, 0, y, z); for (let k = 0; k < 6; k++) nb.ball('L', 0.035, 0, Math.cos(k * 1.047) * (r + 0.03), y + 0.3, z + Math.sin(k * 1.047) * (r + 0.03)); nb.cyl(0x1a1a1e, 0.06, 0.06, 0.96, 5, 0.14, y, z - r + 0.02, 0.17); nb.cyl(0x1a1a1e, 0.045, 0.045, 0.96, 5, -0.12, y, z - r + 0.02, 0.17); nb.gbox('G', 2.0, 0.08, 0.3, 0.03, 0, y, z + r - 0.02); }
      else { nb.torus(0x5a3220, r + 0.01, 0.035, 0, y - 0.2, z); nb.ball([0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff][i], 0.09, 0, 0, y + 0.1, z + r + 0.02); nb.ball(0xfffbe8, 0.2, 0, 0, y + 0.44, z - r + 0.05, 1, 0.6, 0.6); }
    }
    if (!horror) { for (const s of [1, -1]) nb.ball(0x3f7fb5, 0.34, 0, s * 0.36, 0.3, 0.5, 1.2, 0.8, 0.4); nb.ball(0xfffbe8, 0.16, 0, 0, 0.3, 0.56); } // a bow tie where the neck begins
    else { nb.torus('K', 0.6, 0.09, 0, 0.1, 0); for (let k = 0; k < 8; k++) nb.box(k % 2 ? 'B' : 'K', 0.24, 0.12, 0.04, Math.cos(k * 0.785) * 0.64, 0.1, Math.sin(k * 0.785) * 0.64, 0, -k * 0.785 + 1.5708, 0); }
    neck.add(nb.build(this.mat));
    const head = (this.head = new THREE.Object3D());
    head.position.set(0, 5.2, 0.9);
    neck.add(head);
    const hb = new Builder(pal);
    hb.lathe('A', [[0, -0.5], [0.5, -0.3], [0.62, 0.3], [0.5, 0.9], [0.4, 1.4], [0, 1.5]], 12, 0, 0, 0, Math.PI / 2, 0, 0, 1, 0.85);
    hb.sym((s) => { hb.ball(horror ? 'K' : 0xffffff, 0.17, 0, s * 0.5, 0.2, 0.62); hb.ball(horror ? 'G' : 'K', 0.1, 0, s * 0.58, 0.2, 0.7); hb.flex(0.3); hb.lathe('A', [[0, 0], [0.2, 0.1], [0.24, 0.34], [0.1, 0.62], [0, 0.66]], 8, s * 0.56, 0.42, -0.2, 0.1, 0, s * -1.0, 1, 0.36); hb.flex(0); }); hb.box('B', 1.0, 0.2, 0.8, 0, 0.56, -0.1);
    hb.tube('M', 0.5, 0.6, 10, 0, -0.05, 1.7); hb.gtube('G', 3.0, 0.38, 0.1, 10, 0, -0.05, 2.02);
    hb.sym((s) => { hb.cyl('B', 0.1, 0.1, 0.7, 6, s * 0.4, 0.85, -0.3); hb.ball('B', 0.18, 0, s * 0.4, 1.25, -0.3); hb.box('A', 0.5, 0.1, 0.3, s * 0.8, 0.4, -0.4, 0, 0, s * 0.4); hb.gbox('G', 2.6, 0.06, 0.2, 0.3, s * 0.61, 0.15, 0.9); });
    hb.sym((s) => { hb.ball('K', 0.05, 0, s * 0.16, 0.08, 1.96); hb.box('K', 0.05, 0.03, 0.5, s * 0.5, -0.22, 1.2); }); // nostrils, the line of the jaw
    if (horror) { hb.sym((s) => { for (let i = 0; i < 4; i++) hb.ball('L', 0.04, 0, s * 0.56, 0.36, -0.2 + i * 0.36); hb.cbox('M', 0.12, 0.4, 0.7, s * 0.6, 0.0, 0.3, 0.03); hb.cyl(0x1a1a1e, 0.05, 0.05, 0.9, 5, s * 0.3, -0.36, 0.9, 1.5708); }); hb.cbox('K', 0.7, 0.12, 0.5, 0, 0.62, 0.9, 0.04); for (let i = 0; i < 3; i++) hb.torus('L', 0.52 + i * 0.01, 0.025, 0, -0.05, 1.5 + i * 0.14, 0, 0, 0, 10); }
    else { hb.sym((s) => { for (let i = 0; i < 3; i++) hb.box('K', 0.03, 0.14, 0.03, s * (0.56 + i * 0.02), 0.38, 0.56 + i * 0.07, 0, 0, s * -0.6); hb.ball(0xff9ab0, 0.14, 0, s * 0.52, -0.06, 0.9, 0.4, 0.8, 1); }); hb.box('K', 0.5, 0.04, 0.05, 0, -0.26, 1.86); hb.ball(0xffffff, 0.3, 1, 0, 0.7, 0.3, 1, 0.6, 1); hb.ball(0xd8442f, 0.13, 0, 0, 0.92, 0.3); hb.cyl(0x2a6a2a, 0.012, 0.012, 0.2, 3, 0.03, 1.06, 0.3, 0, 0, -0.3); }
    head.add(hb.build(this.mat));
    { // the part that never stops: the broadcast array (war) / a paper parasol (market)
      const db = new Builder(pal);
      if (horror) { db.cyl('K', 0.05, 0.07, 0.7, 5, 0, 0.35, 0); for (const s of [1, -1]) { db.cyl('M', 0.34, 0.1, 0.16, 10, s * 0.4, 0.74, 0, 0, 0, s * -1.2); db.gball('G', 2.6, 0.06, 0, s * 0.56, 0.8, 0); db.box('K', 0.4, 0.04, 0.04, s * 0.2, 0.66, 0); } db.gball('G', 2.2, 0.07, 0, 0, 0.98, 0); db.cyl('L', 0.012, 0.012, 0.5, 3, 0, 0.9, 0); }
      else { db.cyl(0xe8c890, 0.02, 0.02, 0.9, 4, 0, 0.45, 0); const cols = [0xff5a7a, 0xfffbe8, 0x6fd0ff, 0xfffbe8, 0xffd84a, 0xfffbe8]; db.cone(cols[0], 0.66, 0.24, 12, 0, 0.86, 0); for (let i = 0; i < 6; i++) { const a = i * 1.047; db.box(cols[1 + (i % 2) * 3 - (i % 2)], 0.6, 0.02, 0.14, Math.cos(a) * 0.32, 0.87, Math.sin(a) * 0.32, 0, -a, -0.35); db.ball(cols[2 + (i % 2) * 2], 0.05, 0, Math.cos(a + 0.52) * 0.66, 0.74, Math.sin(a + 0.52) * 0.66); } db.ball(0xd8442f, 0.05, 0, 0, 1.0, 0); }
      const dish = (this.dish = db.build(this.mat)); dish.position.set(0, horror ? 0.6 : 0.6, horror ? -0.3 : -0.9); if (!horror) dish.rotation.x = -0.3; head.add(dish);
    }
    game.scene.add(root);
    this.y = 22;
    this._pose(0);
    this.walker.reset(root);
    this.decoyAt = [0.66, 0.36];
    this.cycle = 0;
  }

  takeDamage(d) {
    if (!this.alive || this.untargetable) return 0;
    if (this.openUntil > (this.game.time || 0)) d *= 1.6; // a cut trunk line leaves it wide open for a few seconds
    this.hp -= d;
    this.mat.emissive.setScalar(0.6);
    { const hf = this.hp / this.maxHp; this.mat.userData.damage.value = hf < 0.3 ? 1 : hf < 0.6 ? 0.5 : 0; }
    bossPhase(this, this.game);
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
    if (g.remains) { g.fx.explosion(this.x, 8, this.z, 4.5); g.fx.debris(this.x, 6, this.z, 16, [this.pal.A, this.pal.B, this.pal.M], 16); } // war layer: kept high and small, the fall is the show
    else { g.fx.explosion(this.x, 4, this.z, 8); g.fx.debris(this.x, 4, this.z, 40, [this.pal.A, this.pal.B, this.pal.M], 16); }
    if (g.remains) { // war layer: the Broadcaster is felled and what it was built round pours out
      const rp = g.remains.plan({ x: this.x, z: this.z, radius: 3.2 }); g.dropScrap(rp.dx, rp.dz, 420);
      g.remains.addSimple(this.root, this.mat, { x: this.x, y: 0, z: this.z, r: 3.2, aim: this.aim || this.root.rotation.y || 0, boss: true, tall: true, recipe: 'giraffe', pal: this.pal, plan: rp, pilots: 1, head: 'head_giraffe', wires: 12, pileR: 2.4 });
      this._husked = true; return;
    }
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
    { const sp = Math.hypot(vlx, vlz); this.neck.rotation.z = Math.sin(this.t * 0.8) * 0.025 + bob * 0.1; this.head.rotation.x = Math.sin(this.t * 1.1 + 0.9) * 0.05 - Math.min(0.08, sp * 0.025); if (this.dish) this.dish.rotation.y += dt * (this.state === 'intro' ? 1 : 2.4 + (1 - this.hp / this.maxHp) * 4); } // the neck carries the walk; the array turns faster as it is hurt
    const e = this.mat.emissive;
    if (e.r > 0) e.setScalar(Math.max(0, e.r - dt * 5));
    root.updateMatrixWorld(true);
  }

  update(dt) {
    const g = this.game, fx = g.fx, pl = g.player;
    if (this.gone) return;
    if (!this.alive) { this.t += dt; this.neck.rotation.x = damp(this.neck.rotation.x, 1.1, 2, dt); this.body.position.y -= dt * 0.5; if (Math.random() < dt * 9) { fx.explosion(this.x + rand(-2.5, 2.5), rand(1, 7), this.z + rand(-2.5, 2.5), rand(1.5, 3)); g.audio.play('explode', { size: 1.5, vol: 0.7 }); } return; }
    this.t += dt; this.st -= dt;
    bossMoves(this, dt, 'Giraffe'); // arena-scale attacks, marked on the ground (moves.js)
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
        if (this.decoyAt.length && frac < this.decoyAt[0]) { this.decoyAt.shift(); this.state = 'holo'; this.st = 1.4; g.banner(['It is... multiplying?', 'DREAM PROJECTION ACTIVE'], 'warn', 2); g.audio.play('glitch'); }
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
        this.subT = 0.85;
        const n = rage ? 13 : 10, h = this.headPos(_v);
        for (let i = 0; i < n; i++) g.proj.spawn({ team: 1, kind: 'bullet', x: this.x, y: 1.6, z: this.z, ang: (i / n) * 6.283 + this.sub * 0.17, speed: 8.5 + this.sub * 0.8, life: 4.5, dmg: 16 * g.dmgMul, color: [0xff7ab0, 0xfff09a, 0x8ad4d8][this.sub % 3], wid: 0.52, len: 0.52, r: 0.36, k: 2.3, ...(Theme.idx ? { color: this.shotColor } : {}) });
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
// Boss 2: the Chorus (class name kept from the first game)
// ---------------------------------------------------------------------
export class Overmind {
  constructor(game) {
    this.game = game; this.team = 1; this.isBoss = true; this.static = true;
    this.name = ['The Maître d’', 'THE CHORUS'];
    this.x = 0; this.z = 0; this.y = 0; this.radius = 4.9; // the drawn table / plinth is 4.8-4.9 across: frames stop at its edge and shots land on it
    this.maxHp = this.hp = 5600; // 9000 at first, then 6400: the dodging bot still lost one run in three and spent 163-261% of its hull on the wins
    this.alive = true; this.untargetable = false;
    this.def = { fly: false, speed: 0 };
    this.shielded = true; this.nodes = []; this.links = [];
    this.t = 0; this.spiral = 0; this.spT = 0; this.st = 4; this.state = 'idle'; this.sub = 0; this.subT = 0; this.cycle = 0;
    this.summonT = 8; this.regrown = false; this.beams = []; this.beamAng = 0;
    const P = game.world.pal;
    this.mat = toonMat();
    const root = (this.root = new THREE.Group());
    const horror = Theme.idx === 1, H = Math.PI / 2, TAU = 6.2832;
    const b = new Builder(P), bb = new Builder(P), hb = new Builder(P);
    if (horror) {
      // THE CHORUS: a plinth of trunk lines, eight choir stacks that carry the voice, and the thing they sing for
      b.cyl(P.metalD, 4.2, 4.8, 0.8, 12, 0, 0.4, 0); b.cyl(P.metal, 3.2, 3.8, 0.9, 12, 0, 1.2, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
        b.box(P.metalD, 0.7, 2.6, 0.7, c * 3.3, 2.2, s * 3.3, 0, -a, 0.2);
        b.gbox(0xff3b2a, 2.4, 0.2, 0.5, 0.1, c * 3.7, 2.0, s * 3.7, 0, -a + H, 0);
        b.cyl(0x1a1a1e, 0.16, 0.16, 5, 6, c * 5.6, 0.3, s * 5.6, H, 0, -a + H);
        for (const d of [4.2, 5.6, 7.0]) b.cbox(P.metalD, 0.5, 0.3, 0.3, c * d, 0.3, s * d, 0.04, 0, -a, 0);                         // clamps along each trunk
        b.cyl(0x1a1a1e, 0.1, 0.1, 5, 5, c * 5.6 - s * 0.3, 0.2, s * 5.6 + c * 0.3, H, 0, -a + H);
        b.cone(P.metal, 0.5, 0.8, 8, c * 3.75, 3.5, s * 3.75, s * H, 0, -c * H); b.gcyl(0xff3b2a, 2.2, 0.26, 0.26, 0.06, 8, c * 4.1, 3.5, s * 4.1, s * H, 0, -c * H); // the horn it sings through
        b.cbox(P.metal, 0.9, 0.3, 0.9, c * 3.3, 3.6, s * 3.3, 0.06, 0, -a, 0); for (const y of [1.3, 2.2, 3.1]) b.ball(P.metal, 0.07, 0, c * 3.68, y, s * 3.68);
        b.box(i % 2 ? P.accent : 0x1a1a1e, 1.5, 0.22, 0.05, Math.cos(a + 0.39) * 3.66, 1.2, Math.sin(a + 0.39) * 3.66, 0, -(a + 0.39) + H, 0);  // hazard band round the drum
        b.box(P.metalD, 2.2, 0.06, 0.24, Math.cos(a + 0.39) * 5.6, 0.04, Math.sin(a + 0.39) * 5.6, 0, -(a + 0.39), 0);                    // floor grating
      }
      b.torus(P.metalD, 2.9, 0.22, 0, 2.9, 0, H, 0, 0, 16); b.torus(P.metal, 3.9, 0.08, 0, 0.82, 0, H, 0, 0, 16);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.39; b.cone(P.metalD, 0.3, 1.6, 5, Math.cos(a) * 2.2, 2.6, Math.sin(a) * 2.2, -Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5); b.cbox(P.metal, 0.6, 0.5, 0.6, Math.cos(a) * 2.4, 1.8, Math.sin(a) * 2.4, 0.08, 0, -a, 0); } // the cradle
      b.cyl(0x1a1a1e, 0.5, 0.8, 1.2, 8, 0, 2.2, 0);
      bb.gball(0xff6aa0, 1.25, 2.3, 2, 0, 0, 0, 1, 0.82, 1.1);
      for (let i = -2; i <= 2; i++) bb.gball(0xffa0c4, 1.9, 0.45, 1, i * 0.8, 1.4 - Math.abs(i) * 0.25, 0.3, 1, 0.6, 2.6);
      bb.gbox(0x7a1a3a, 0.6, 0.12, 2.4, 4.2, 0, 0.6, 0);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, y = -0.3 + (i % 3) * 0.5, r = 2.3 * Math.sqrt(Math.max(0.1, 1 - (y / 1.9) ** 2)); bb.cyl(0xc0c4cc, 0.02, 0.03, 0.7, 4, Math.cos(a) * (r + 0.2), y, Math.sin(a) * (r + 0.2) * 1.1, Math.sin(a) * H, 0, -Math.cos(a) * H); bb.gball(0x4ad8ff, 2.4, 0.07, 0, Math.cos(a) * (r + 0.55), y, Math.sin(a) * (r + 0.55) * 1.1); } // electrodes
      hb.torus(P.metalD, 3.0, 0.07, 0, 0, 0, H, 0, 0, 20); hb.torus(P.metal, 2.4, 0.04, 0, 0.3, 0, H, 0, 0, 16);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a); hb.cbox(P.metalD, 0.3, 0.4, 0.3, c * 3.0, 0, s * 3.0, 0.04, 0, -a, 0); hb.gball(i % 2 ? 0xff3b2a : 0x4ad8ff, 2.6, 0.12, 0, c * 3.0, -0.3, s * 3.0); hb.box(P.metal, 0.62, 0.03, 0.05, c * 2.7, 0.15, s * 2.7, 0, -a, 0.5); }
    } else {
      // The Maitre d': the Long Table itself, laid for eight, with the pudding everybody has been kept for in the middle
      b.cyl(0xfff4e0, 4.7, 4.9, 0.9, 20, 0, 0.45, 0); b.cyl(0xf2e2c8, 4.8, 4.8, 0.1, 20, 0, 0.95, 0); b.torus(0xffd84a, 4.8, 0.06, 0, 1.0, 0, H, 0, 0, 24);
      for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; b.ball(i % 2 ? 0xffb0c8 : 0xfff4e0, 0.4, 0, Math.cos(a) * 4.88, 0.12, Math.sin(a) * 4.88, 1, 1, 0.5); b.box(0xffb0c8, 0.06, 0.7, 0.03, Math.cos(a) * 4.86, 0.6, Math.sin(a) * 4.86, 0, -a + H, 0); } // scalloped hem, pinstripes
      b.cyl(0xc0c4cc, 1.7, 2.6, 0.9, 14, 0, 1.45, 0); b.torus(0xe8e8f0, 2.6, 0.07, 0, 1.04, 0, H, 0, 0, 16); b.cyl(0xe8e8f0, 2.9, 2.7, 0.12, 16, 0, 1.96, 0);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.ball(0xfff4e0, 0.26, 0, Math.cos(a) * 2.9, 2.0, Math.sin(a) * 2.9, 1, 0.3, 1); }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
        b.cyl(0xffffff, 0.5, 0.36, 0.06, 12, c * 3.8, 1.04, s * 3.8); b.cyl(0xffd84a, 0.52, 0.52, 0.015, 12, c * 3.8, 1.05, s * 3.8); b.cyl(0xffffff, 0.34, 0.34, 0.03, 10, c * 3.8, 1.08, s * 3.8);       // a place laid
        b.gbox(0xff8ab8, 1.4, 0.2, 0.3, 0.2, c * 3.8, 1.2, s * 3.8, 0, -a, 0.0); b.cone(0xff8ab8, 0.16, 0.34, 4, c * 3.8, 1.3, s * 3.8);                                                               // a napkin, folded to a peak
        b.box(0xc0c4cc, 0.04, 0.015, 0.5, c * 3.8 - s * 0.62, 1.02, s * 3.8 + c * 0.62, 0, -a + H, 0); b.box(0xc0c4cc, 0.04, 0.015, 0.5, c * 3.8 + s * 0.62, 1.02, s * 3.8 - c * 0.62, 0, -a + H, 0);
        b.cyl(0xd8f0ff, 0.1, 0.07, 0.24, 8, c * 3.2 - s * 0.5, 1.22, s * 3.2 + c * 0.5); b.cyl(0xd8f0ff, 0.09, 0.09, 0.02, 8, c * 3.2 - s * 0.5, 1.03, s * 3.2 + c * 0.5);
        b.box(0xfffbe8, 0.5, 0.3, 0.02, c * 4.45, 1.2, s * 4.45, -0.2, -a + H, 0); b.box(0xd8442f, 0.3, 0.04, 0.03, c * 4.46, 1.24, s * 4.46, -0.2, -a + H, 0);                                         // a place card
        // the chair that is being kept: tall back, heart cut in it, a cushion
        b.rbox(0x9a6a3c, 1.1, 2.6, 0.16, c * 5.6, 1.9, s * 5.6, 0.08, 0, -a + H, 0); b.rbox(0x7a4e2a, 1.2, 0.2, 0.2, c * 5.6, 3.2, s * 5.6, 0.06, 0, -a + H, 0); b.ball(0xfff4e0, 0.24, 0, c * 5.54, 2.5, s * 5.54, 1, 1, 0.5);
        b.rbox(0x9a6a3c, 1.1, 0.14, 1.0, c * 5.2, 0.9, s * 5.2, 0.06, 0, -a + H, 0); b.rbox(0xffb0c8, 0.9, 0.16, 0.8, c * 5.2, 1.02, s * 5.2, 0.08, 0, -a + H, 0);
        for (const k of [1, -1]) b.cyl(0x7a4e2a, 0.06, 0.06, 0.9, 5, c * 4.95 - s * 0.45 * k, 0.45, s * 4.95 + c * 0.45 * k);
        // a lamp post between places, strung with bunting
        const a2 = a + 0.39, c2 = Math.cos(a2), s2 = Math.sin(a2);
        b.cyl(0xffd84a, 0.07, 0.1, 2.9, 6, c2 * 3.3, 2.4, s2 * 3.3); b.gball(0xfff0c0, 1.5, 0.3, 1, c2 * 3.3, 4.0, s2 * 3.3); b.cyl(0xffd84a, 0.2, 0.3, 0.12, 8, c2 * 3.3, 3.74, s2 * 3.3); b.ball(0xffd84a, 0.09, 0, c2 * 3.3, 4.34, s2 * 3.3);
        for (let k = 0; k < 4; k++) { const a3 = a2 + (k + 0.5) * 0.196, sag = 3.7 - Math.sin(((k + 0.5) / 4) * Math.PI) * 0.4; b.cone([0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a][(i + k) % 4], 0.2, 0.36, 3, Math.cos(a3) * 3.3, sag, Math.sin(a3) * 3.3, Math.PI, -a3, 0); }
        b.box(0xffb0c8, 2.6, 0.02, 0.5, c * 7.0, 0.02, s * 7.0, 0, -a, 0);                                                                                                                              // ribbon runners where the trunks would be
      }
      b.torus(0xfff4e0, 3.3, 0.03, 0, 3.72, 0, H, 0, 0, 16);
      // the pudding: a blancmange that wobbles, cream piped round it, fruit set inside, a cherry, all on a cake plate
      bb.gball(0xff9ac0, 1.15, 2.3, 2, 0, 0, 0, 1, 0.82, 1.1);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; bb.ball(0xfffbe8, 0.42, 1, Math.cos(a) * 2.2, -1.62, Math.sin(a) * 2.42, 1, 0.8, 1); bb.cone(0xfffbe8, 0.2, 0.36, 5, Math.cos(a) * 2.2, -1.22, Math.sin(a) * 2.42); bb.gball(0xffd0e0, 1.7, 0.36, 1, Math.cos(a) * 1.7, 0.5, Math.sin(a) * 1.87, 1, 1.7, 0.6); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; bb.gball([0xffe066, 0xff6a6a, 0x9ae06a][i % 3], 1.5, 0.3, 0, Math.cos(a) * 1.5, -0.7, Math.sin(a) * 1.65, 1, 0.5, 1); }
      bb.ball(0xfffbe8, 0.7, 1, 0, 1.84, 0, 1, 0.6, 1); bb.cone(0xfffbe8, 0.34, 0.5, 6, 0, 2.3, 0); bb.ball(0xd8442f, 0.3, 1, 0, 2.62, 0); bb.cyl(0x2a6a2a, 0.025, 0.025, 0.44, 4, 0.1, 2.98, 0, 0, 0, -0.4);
      bb.cyl(0xe8e8f0, 2.9, 2.6, 0.1, 16, 0, -1.93, 0);
      // going round overhead: eight covered dishes on their way to the table
      hb.torus(0xffd84a, 3.0, 0.035, 0, 0, 0, H, 0, 0, 20);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a); hb.cyl(0xffffff, 0.46, 0.34, 0.05, 10, c * 3.0, -0.3, s * 3.0); hb.ball(0xc0c4cc, 0.36, 1, c * 3.0, -0.26, s * 3.0, 1, 0.8, 1); hb.ball(0xffd84a, 0.07, 0, c * 3.0, 0.06, s * 3.0); hb.cyl(0xffd84a, 0.012, 0.012, 0.3, 3, c * 3.0, -0.14, s * 3.0); hb.gball(0xff8ab8, 1.6, 0.06, 0, Math.cos(a + 0.39) * 3.0, 0, Math.sin(a + 0.39) * 3.0); }
    }
    root.add(b.build(this.mat));
    // the heart of it (a brain in the war layer, a pudding in the market): turns slowly and pulses
    this.brain = bb.build(this.mat);
    this.brain.position.y = Theme.idx ? 4.4 : 3.5; // market: the pudding sits on the table, a centrepiece and not a dome over it
    root.add(this.brain);
    this.halo = hb.build(this.mat); this.halo.position.y = 7.1; root.add(this.halo);
    // the shield: a wire lattice in the war layer; in the market a glass cloche set down over the table (it read as a cage)
    const sm = Theme.idx ? new THREE.Mesh(new THREE.IcosahedronGeometry(4.6, 1), new THREE.MeshBasicMaterial({ wireframe: true, toneMapped: false, transparent: true, depthWrite: false, color: 0x4ad8ff }))
      : new THREE.Mesh(new THREE.SphereGeometry(5.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.16, depthWrite: false, color: 0xeaf6ff, side: THREE.DoubleSide }));
    if (Theme.idx) sm.material.color.multiplyScalar(1.5); sm.layers.set(1); sm.position.y = Theme.idx ? 3.2 : 0.95;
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
    if (this.openUntil > (this.game.time || 0)) d *= 1.6; // a cut trunk line leaves it wide open for a few seconds
    this.hp -= d;
    this.mat.emissive.setScalar(0.5);
    bossPhase(this, this.game);
    if (this.hp <= 0) { this.alive = false; this._stopBeams(); this.game.onBossDeath(this); }
    return d;
  }
  _stopBeams() { for (const b of this.beams) b.release(); this.beams = []; this.game.audio.loop('laserBoss', false); for (const l of this.links) l.beam.release(); this.links = []; }
  finish() {
    const g = this.game;
    this.gone = true;
    if (g.remains) { g.fx.explosion(0, 8, 0, 5.5); g.fx.debris(0, 6, 0, 20, [0xff6aa0, 0x4a5160, 0x9aa3b2], 18); } // war layer: the heap and who wakes in it must not be buried under the blast
    else { g.fx.explosion(0, 4, 0, 11); g.fx.debris(0, 4, 0, 50, [0xff6aa0, 0x4a5160, 0x9aa3b2], 18); }
    this.brain.visible = false; this.shieldMesh.visible = false;
    if (g.remains) g.remains.addHeap({ x: 0, y: 0, z: 0, r: 4.2, recipe: 'chorus', pal: { A: 0xf6a8c4, B: 0xff6aa0 }, H: 2.4, pileR: 3.0, wires: 16, anchorR: 3.4, anchorY: 3.2, heads: ['head_capybara', 'head_axolotl', 'head_beaver', 'head_cheetah', 'head_badger'] }); // the Chorus comes apart; the hatchlings it began with wake
    g.dropScrap(0, 0, 600);
  }

  update(dt) {
    const g = this.game, fx = g.fx, pl = g.player;
    if (this.gone) return;
    this.t += dt;
    if (this.alive) bossMoves(this, dt, 'Overmind');
    const e = this.mat.emissive;
    if (e.r > 0) e.setScalar(Math.max(0, e.r - dt * 5));
    this.brain.rotation.y += dt * 0.4;
    this.brain.scale.setScalar((Theme.idx ? 1 : 0.68) * (1 + Math.sin(this.t * 3.2) * 0.04));
    if (this.halo) { const hurt = 1 - this.hp / this.maxHp; this.halo.rotation.y -= dt * (0.5 + hurt * 1.6); this.halo.rotation.x = Math.sin(this.t * 0.7) * (0.04 + hurt * 0.08); this.halo.position.y = (this.alive ? 7.1 : Math.max(1.5, this.halo.position.y - dt * 2.5)) + (this.alive ? Math.sin(this.t * 1.4) * 0.12 : 0); if (!Theme.idx) { const w = Math.sin(this.t * 5.2) * 0.025; this.brain.scale.set(1 + w, 1 - w * 1.4, 1 + w); } } // the ring quickens as it is hurt; the pudding wobbles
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
    if (was && !this.shielded) { try { const pl = g.player, c = g.world.freePoint(pl.x, pl.z, 4, 8); g.zones.orb(c.x, c.z, 'mend'); } catch (e) { /* no orb */ } // clearing the nodes earns something to mend with: the arena has no posts to clear for one
      g.banner(['The table is cleared!', 'CHOIR SHIELD DOWN'], 'good', 2.2); fx.ring(0, 0, 2, 10, 0.5, 0x4ad8ff, 2); g.audio.play('glitch'); fx.shake(0.5); }
    const frac = this.hp / this.maxHp;
    const active = pl.alive && g.state === 'play';
    if (!active) return;
    if (!this.regrown && frac < 0.5 && !this.shielded) { this.regrown = true; this.spawnNodes(3); g.banner(['It is laying new places!', 'CHOIR NODES REGROWN'], 'warn', 2.2); g.audio.play('warn2'); this._endAttack(); }
    const rage = frac < 0.5;
    // constant spiral
    this.spT -= dt;
    if (this.spT <= 0) {
      this.spT = rage ? 0.3 : 0.42;
      this.spiral += rage ? 0.46 : 0.38;
      const arms = this.shielded ? 2 : rage ? 4 : 3;
      for (let i = 0; i < arms; i++) g.proj.spawn({ team: 1, kind: 'bullet', x: 0, y: 1.6, z: 0, ang: this.spiral + (i / arms) * 6.283, speed: 7.5, life: 5.5, dmg: 16 * g.dmgMul, color: g.shotColor, wid: 0.5, len: 0.5, r: 0.36, k: 2.2 });
    }
    this.summonT -= dt;
    if (this.summonT <= 0) { this.summonT = rage ? 12.5 : 15; if (g.enemies.filter((q) => q.alive).length < 8) g.spawnGroup(rage ? [['roller', 3], ['grunt', 2]] : [['drone', 3], ['grunt', 1]], {}); }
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
        this.subT = 0.8;
        const n = rage ? 16 : 12;
        for (let i = 0; i < n; i++) g.proj.spawn({ team: 1, kind: 'bullet', x: 0, y: 1.6, z: 0, ang: (i / n) * 6.283 + this.sub * 0.1, speed: 10 + (this.sub % 2) * 2, life: 4.5, dmg: 16 * g.dmgMul, color: 0xff4a9a, wid: 0.54, len: 0.54, r: 0.38, k: 2.3 });
        this.sub++; fx.ring(0, 0, 2, 7, 0.3, 0xff4a9a, 2); g.audio.play('plasma', { vol: 0.8 });
      }
      if (this.st <= 0) this._endAttack();
    }
  }
  _endAttack() { for (const b of this.beams) b.release(); this.beams = []; this.game.audio.loop('laserBoss', false); this.state = 'idle'; this.st = this.hp < this.maxHp * 0.5 ? 1.2 : 2.0; }
  dispose() { this._stopBeams(); if (this.root.parent) { this.root.traverse((o) => o.geometry && o.geometry.dispose()); this.game.scene.remove(this.root); } this.mat.dispose(); }
}
