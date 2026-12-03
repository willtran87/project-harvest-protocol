// @ts-check
// Boss arenas and staging (boss-fights). What a boss fight needs from the level besides the boss:
//   cover   tall things that stop a line-of-sight attack and can be burnt away (the Giraffe's pylons, the Chorus's stumps);
//           built behind the loading screen (battle.js calls bossArena at objective set-up), solid, never part of the
//           level's own wrecking: only a boss's attack removes one (stage.burn)
//   light   the level's sun and sky scaled per phase. Intensities only: the set of lights never changes (docs/PERFORMANCE.md)
//   music   the fight's intensity per phase
// A boss's data (src/data/bosses.js, which imports nothing) reaches all of it through `c.g.stage`.
import * as THREE from 'three';
import { Builder, toonMat } from '../gfx/build.js';
import { Theme } from '../core/theme.js';

// every number is a knob. R: how far from the arena's middle the cover stands; h: its height; r: half its width
export const STAGE = {
  giraffe: { n: 6, R: 14.5, a0: 0.52, h: 5.2, r: 1.25 },
  overmind: { n: 0 },
  light: [1, 0.86, 0.68],          // sky and sun, phase 1 / 2 / 3 (a boss's data may pass its own)
  music: ['skirmish', 'peak', 'surge'],
};

function pylon(g, mat, war, i) {
  const P = g.world.pal, b = new Builder(P);
  if (war) { // a projector pylon: a plated column, a lit band, an emitter on top
    b.cyl(P.metalD, 1.25, 1.45, 0.5, 8, 0, 0.25, 0); b.cyl(P.metal, 0.85, 1.05, 3.9, 8, 0, 2.4, 0); b.cyl(P.metalD, 1.05, 1.05, 0.22, 8, 0, 1.3, 0); b.cyl(P.metalD, 1.05, 1.05, 0.22, 8, 0, 3.5, 0);
    b.gcyl(0x4affc8, 2.2, 0.9, 0.9, 0.3, 8, 0, 2.4, 0); b.cyl(P.metalD, 1.15, 0.85, 0.5, 8, 0, 4.6, 0); b.gball(0x4affc8, 2.4, 0.42, 0, 0, 5.2, 0);
    for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.78; b.box(P.metalD, 0.26, 1.5, 0.26, Math.cos(a) * 1.25, 0.75, Math.sin(a) * 1.25); }
  } else { // a sundae glass taller than the frame: fluted glass, three scoops, a wafer
    const cols = [0xff8ab0, 0xfff4d8, 0x9ad8c8, 0xffd84a, 0xc48aff, 0xff9a5a];
    // tinted glass, not grey: the glass takes its scoop's colour, the layers inside show through it as bands, and the rim is lit
    const tint = [0xffb8cf, 0xbfe8f0, 0xa8e0d0, 0xffe48a, 0xd8b8ff, 0xffc09a][i % 6], syrup = [0xe8507a, 0x6ab8d8, 0x4ab8a0, 0xe8a82a, 0x9a6ae0, 0xf07a3a][i % 6];
    b.cyl(0xfaf3e4, 1.3, 1.45, 0.3, 12, 0, 0.15, 0); b.torus(syrup, 1.36, 0.05, 0, 0.3, 0); b.cyl(tint, 0.5, 0.9, 1.1, 10, 0, 0.85, 0);
    b.cyl(syrup, 0.78, 0.55, 0.8, 12, 0, 1.8, 0); b.cyl(0xfff6e8, 1.02, 0.78, 0.8, 12, 0, 2.6, 0); b.cyl(tint, 1.25, 1.02, 0.8, 12, 0, 3.4, 0);
    b.torus(0xffffff, 0.8, 0.045, 0, 2.2, 0); b.torus(0xffffff, 1.04, 0.045, 0, 3.0, 0); b.cyl(0xffffff, 1.32, 1.32, 0.12, 12, 0, 3.84, 0); b.gcyl(0xfff2c8, 1.4, 1.35, 1.35, 0.05, 12, 0, 3.8, 0);
    b.ball(cols[i % 6], 1.02, 1, 0, 4.2, 0, 1, 0.8, 1); b.ball(cols[(i + 2) % 6], 0.74, 1, 0.3, 4.9, 0.1, 1, 0.8, 1); b.ball(0xd8442f, 0.22, 0, 0.3, 5.5, 0.1);
    b.box(0xe8b060, 0.08, 1.3, 0.6, -0.5, 4.9, -0.2, 0, 0, 0.3);
  }
  const m = b.build(mat); m.rotation.y = i * 1.3; return m;
}

// Furnace Hull's overhead stock pipes: a run of pipe on two posts with a valve that steams. Shot through while the Hull stands
// under it, it dumps cold stock on the Hull: a full stagger. Built hidden behind the loading screen (bossPipes), stood up
// round the Hull when its last phase begins (stage.pipes), shootable through a light stand-in on g.structures.
export const PIPES = { n: 3, R: 8.5, h: 5.6, len: 7, hp: 260, reach: 8.5 };
function pipeMesh(g, mat, war) {
  const P = g.world.pal, b = new Builder(P), L = PIPES.len, H = PIPES.h;
  for (const s of [1, -1]) { b.cyl(war ? P.metalD : P.woodD, 0.16, 0.2, H, 6, s * L / 2, H / 2, 0); b.box(war ? P.metalD : P.woodD, 0.5, 0.14, 0.5, s * L / 2, 0.07, 0); }
  b.cyl(war ? P.metal : 0xc0c4cc, 0.42, 0.42, L, 10, 0, H, 0, 0, 0, Math.PI / 2);
  b.cyl(war ? P.metalD : 0xa0a4ac, 0.5, 0.5, 0.3, 10, 0, H, 0, 0, 0, Math.PI / 2);
  b.torus(war ? 0xff6a2a : 0xd8442f, 0.36, 0.07, 0, H + 0.6, 0, 0, 0, 0, 10); b.cyl(war ? P.metalD : 0x8a8a92, 0.06, 0.06, 0.5, 5, 0, H + 0.35, 0);
  if (war) { b.gbox(0xff6a2a, 2.2, 0.5, 0.12, 0.5, 0, H - 0.45, 0); b.gbox(0x9ae8ff, 2.0, L * 0.9, 0.1, 0.12, 0, H + 0.43, 0); } // a hot gauge and a lit coolant stripe the length of it: readable on a dark floor else b.ball(0xfff4d8, 0.2, 1, 0, H - 0.5, 0, 1, 1.4, 1); // a hot gauge / a drip of stock
  return b.build(mat);
}
export function bossPipes(g) {
  if (g.arenaPipes) return; const war = Theme.idx === 1, mat = toonMat(), list = /** @type {any} */ (g.arenaPipes = []); list.mat = mat;
  for (let i = 0; i < PIPES.n; i++) { const m = pipeMesh(g, mat, war); m.visible = false; m.position.set(0, -50, 0); g.scene.add(m); list.push({ mesh: m, up: false }); }
}
class PipeTarget { // the shootable stand-in for one pipe (like entries.js SkyTarget): no mesh of its own
  constructor(g, P, onDown) { this.game = g; this.P = P; this.onDown = onDown; this.team = 1; this.kind = 'pipe'; this.static = true; this.alive = true; this.untargetable = false; this.x = P.x; this.z = P.z; this.y = PIPES.h; this.radius = 1.3; this.hp = this.maxHp = PIPES.hp; this.name = ['Stock pipe', 'COOLANT MAIN']; }
  takeDamage(d) { if (!this.alive) return 0; d = Math.min(d, this.hp); this.hp -= d; if (d > 0 && Math.random() < 0.3) this.game.fx.sparks(this.x, PIPES.h, this.z, 3, 0xd8f0ff, 5); if (this.hp <= 0) this.die(); return d; }
  die() { if (!this.alive) return; this.alive = false; try { this.onDown(this); } catch (e) { /* dressing */ } }
  update() {}
  dispose() { this.alive = false; }
}

// Called once at objective set-up (behind the loading screen).
export function bossArena(g, kind) {
  const S = STAGE[kind]; if (!S || !S.n || g.arenaCover) return;
  const war = Theme.idx === 1, mat = toonMat(), list = /** @type {any} */ (g.arenaCover = []);
  list.mat = mat;
  for (let i = 0; i < S.n; i++) {
    const a = S.a0 + (i / S.n) * 6.2832, x = Math.sin(a) * S.R, z = Math.cos(a) * S.R;
    const mesh = pylon(g, mat, war, i); mesh.position.set(x, 0, z); g.scene.add(mesh);
    const ob = g.world.addObstacle({ x, z, hx: S.r, hz: S.r, h: S.h, alive: true, nobreak: true });
    list.push({ x, z, r: S.r, mesh, ob, alive: true });
  }
}

class Stage {
  constructor(g) { this.g = g; this.k = 1; }
  get cover() { return this.g.arenaCover || []; }
  left() { let n = 0; for (const c of this.cover) if (c.alive) n++; return n; }
  // an attack burns away the n standing pieces of cover nearest (x, z)
  burn(x, z, n = 1) {
    const g = this.g, L = this.cover.filter((c) => c.alive).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z));
    for (let i = 0; i < Math.min(n, L.length); i++) {
      const c = L[i]; c.alive = false; c.mesh.visible = false; g.world.removeObstacle(c.ob);
      g.fx.explosion(c.x, 2.4, c.z, 3.2); g.fx.debris(c.x, 2.5, c.z, 10, Theme.idx ? [0x4a5160, 0x4affc8] : [0xd8f0ff, 0xff8ab0, 0xfff4d8], 10); g.fx.dust(c.x, c.z, 10, 0.7, 3);
      g.floatText(c.x, 5, c.z, Theme.idx ? 'COVER LOST' : 'All melted!', 'warn');
    }
    if (L.length) g.audio.play('explode', { size: 2, vol: 0.6 });
  }
  // sky and sun to k of their mission values (1 = as the mission set them)
  light(k) {
    const W = this.g.world, L = W && W.lights; if (!L) return;
    for (const l of [L.sun, L.hemi]) {
      if (!l) continue; const u = l.userData;
      if (u.bossBase === undefined) u.bossBase = u.base !== undefined ? u.base : l.intensity;
      if (u.base !== undefined) u.base = u.bossBase * k; else l.intensity = u.bossBase * k;
    }
    this.k = k;
  }
  music(i) { this.g.bossInten = STAGE.music[Math.max(0, Math.min(2, i))]; } // core/music.js followBattle reads it while the boss stands
  // stand the prebuilt pipes up round boss b (Furnace Hull's last phase); burst one with b under it and douse() runs
  pipes(b, douse) {
    const g = this.g, L = g.arenaPipes; if (!L || !b) return 0; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const P = L[i]; if (P.up) continue;
      let a = 0, x = 0, z = 0, found = false;
      for (let t = 0; t < 12 && !found; t++) { a = (b.aim ?? b.heading ?? 0) + 1.2 + (i / L.length) * 6.2832 + t * 0.5; x = b.x + Math.sin(a) * PIPES.R; z = b.z + Math.cos(a) * PIPES.R; found = !g.world.inside || g.world.inside(x, z); }
      if (!found) continue;
      P.up = true; P.x = x; P.z = z; P.mesh.position.set(x, 0, z); P.mesh.rotation.y = a; P.mesh.visible = true; n++;
      g.fx.dust(x, z, 10, 0.6, 3);
      const t = new PipeTarget(g, P, () => {
        P.mesh.visible = false; const war = Theme.idx === 1;
        g.fx.smoke(x, PIPES.h, z, 14, 1.4); g.fx.ring(x, z, 1, PIPES.reach, 0.6, war ? 0x9ae8ff : 0xfff4d8, 2.4); g.audio.play('vent', { vol: 0.8 }); g.fx.shake(0.3);
        const hit = b.alive && Math.hypot(b.x - x, b.z - z) < PIPES.reach;
        g.floatText(x, PIPES.h + 1, z, hit ? (war ? 'COOLANT DUMP // HULL QUENCHED' : 'Cold stock all over it!') : (war ? 'COOLANT DUMP // MISSED' : 'Splosh! It was not underneath'), hit ? 'good' : 'warn');
        if (hit && douse) douse();
      });
      g.structures.push(t); if (g.refreshTargets) g.refreshTargets();
    }
    return n;
  }
  // the usual shift for phase i (0-2)
  phase(i) { this.light(STAGE.light[Math.max(0, Math.min(2, i))]); this.music(i); }
  dispose() { const Q = this.g.arenaPipes; if (Q) { for (const P of Q) { if (P.mesh.parent) P.mesh.parent.remove(P.mesh); P.mesh.geometry && P.mesh.geometry.dispose(); } if (Q.mat) Q.mat.dispose(); this.g.arenaPipes = null; }
    const L = this.g.arenaCover; if (!L) return; for (const c of L) { if (c.mesh.parent) c.mesh.parent.remove(c.mesh); if (c.mesh.geometry) c.mesh.geometry.dispose(); } if (L.mat) L.mat.dispose(); this.g.arenaCover = null; }
}
export const stageOf = (g) => g.stage || (g.stage = new Stage(g));
