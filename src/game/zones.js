// Things left on the battlefield: ground zones (sticky, burning, mending), deployed sentries, and power-up drops.
import * as THREE from 'three';
import { rand } from '../core/util.js';
import { toonMat } from '../gfx/build.js';
import { buildTurret, BUILDERS } from '../mech/builders.js';
import { PARTS } from '../mech/parts.js';
import { Builder } from '../gfx/build.js';

const LOOK = {
  // [market colour, war colour]
  slow: [0x9a6a34, 0x7ae8ff],
  cool: [0xbfefff, 0x4ad8ff], // a patch that cools the player's frame
  burn: [0xffc21a, 0xff5a1a],
  heal: [0x8dff6a, 0x4affc8],
  pull: [0xc48aff, 0xb9a2ff],
};
const ORBS = {
  rapid: { color: 0xffd84a, name: ['Snack time!', 'OVERCHARGE'] },
  cool: { color: 0x9ae8ff, name: ['Tea break!', 'COOLANT FLUSH'] },
  mend: { color: 0x8dff6a, name: ['A hug from the stall!', 'FIELD REPAIR'] },
};
const ORB_GEO = new THREE.OctahedronGeometry(0.62, 0);

export class Zones {
  constructor(game, horror) {
    this.game = game; this.horror = horror; this.ti = horror ? 1 : 0;
    this.list = []; this.sentries = []; this.orbs = [];
    this.dishes = []; this.pending = []; this.hot = null; this.hotT = 16; this.hazT = 9;
    this.pads = []; this.bits = []; this.got = 0; this.props = [];
    this.tram = null; this.tramT = rand(18, 28);
    const half = game.world.half;
    // bounce pads on the avenues: step on one to be thrown the way you are heading
    for (let i = 0; i < 6; i++) {
      let along = [-0.7, -0.3, 0.5, -0.5, 0.3, 0.72][i] * half + rand(-2.5, 2.5), off = rand(-2.6, 2.6), x = i < 3 ? along : off, z = i < 3 ? off : along; // spread out from the middle, then moved to open ground
      { const PL = game.world.plan; if (PL) { const q = PL.nearestFree(x, z, 1.8, { maxD: 70 }); if (!q || PL.hit({ x: q.x, z: q.z, r: 15 }, 0, 4)) continue; x = q.x; z = q.z; PL.claim('OBJ', { x, z, r: 1.8 }, 0, 'bounce pad'); } }
      const b = new Builder();
      if (horror) { b.cyl(0x3c4148, 1.3, 1.4, 0.14, 12, 0, 0.07, 0); b.gcyl(0x4affc8, 2, 1.0, 1.0, 0.03, 12, 0, 0.15, 0); b.torus(0x6a707a, 1.3, 0.07, 0, 0.14, 0); }
      else { b.cyl(0xfffbe8, 1.3, 1.4, 0.14, 14, 0, 0.07, 0); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; b.box(k % 2 ? 0xff5a7a : 0x6fd0ff, 0.5, 0.03, 0.9, Math.cos(a) * 0.7, 0.15, Math.sin(a) * 0.7, 0, -a + 1.57, 0); } b.torus(0xd8442f, 1.3, 0.08, 0, 0.14, 0); }
      const m = b.build(); m.position.set(x, 0, z); game.scene.add(m); this.props.push(m);
      this.pads.push({ x, z, m, cd: 0, sq: 0 });
    }
    // five ingredients tucked around the market: find them all to finish the recipe
    const cols = [0xd8442f, 0xffd84a, 0x8fd05a, 0xf7b0b8, 0xe6ac62];
    for (let i = 0; i < 5; i++) {
      let a = (i / 5) * 6.283 + rand(0.8), d = rand(half * 0.45, half * 0.8), x = Math.cos(a) * d, z = Math.sin(a) * d;
      { const PL = game.world.plan; if (PL) { const q = PL.place('OBJ', x, z, 1.4, { maxD: 90, tag: 'ingredient' }); x = q.x; z = q.z; } }
      const b = new Builder();
      if (horror) { b.cbox(0x3c4148, 0.5, 0.5, 0.5, 0, 0, 0, 0.06); b.gbox(0x4affc8, 2.2, 0.52, 0.1, 0.52, 0, 0, 0); }
      else { b.ball(cols[i], 0.34, 1, 0, 0, 0, 1, i % 2 ? 0.8 : 1.1, 1); b.ball(0x6fb04a, 0.12, 0, 0.06, 0.34, 0, 1.6, 0.4, 1); b.gball(0xffffff, 1.2, 0.1, 0, -0.14, 0.2, 0.22); }
      const m = b.build(); m.position.set(x, 1.2, z); game.scene.add(m); this.props.push(m);
      this.bits.push({ x, z, m, ph: rand(6) });
    }
  }

  // o: { x, z, r, t, type: 'slow' | 'burn' | 'heal', dmg?, team? (0 = hurts hostiles, 2 = hurts everyone) }
  add(o) {
    const fx = this.game.fx;
    const z = { r: 3, t: 5, dmg: 0, team: 0, tick: 0, ...o };
    if (z.gy === undefined) z.gy = this.game.levelAt ? this.game.levelAt(z.x, z.z) : 0; // the surface it lies on
    z.color = z.team === 1 ? (this.horror ? 0xff2a2a : 0xff5a7a) : (LOOK[z.type] || LOOK.slow)[this.ti]; // hostile zones are always red
    z.ring = fx.ring(z.x, z.z, z.r, z.r, z.t, z.color, 1.6, 0.07, false);
    z.ring2 = fx.ring(z.x, z.z, z.r * 0.55, z.r * 0.55, z.t, z.color, 0.9, 0.06, false);
    fx.decal(z.x, z.z, z.r * 0.95, z.type === 'burn' ? (this.horror ? 0x1a0e0a : 0xf2b632) : z.type === 'slow' ? (this.horror ? 0x16303a : 0x7a4c22) : z.type === 'pull' ? 0x2a1a44 : 0x2c5a30);
    fx.ring(z.x, z.z, 0.3, z.r, 0.3, z.color, 2.2, 0.1);
    if (this.list.length > 40) this._end(this.list.shift());
    this.list.push(z);
    return z;
  }
  _end(z) { for (const r of [z.ring, z.ring2]) if (r) { r.live = false; if (r.mesh) r.mesh.visible = false; } }

  // A stationary gun that covers a spot for a while.
  sentry(x, z, T, dmg, rate, pal) {
    const g = this.game;
    const mat = toonMat();
    if (mat.userData.char) mat.userData.char.value = 0.5;
    const built = buildTurret(pal, mat);
    built.group.scale.setScalar(0.62);
    built.group.position.set(x, 6, z);
    built.group.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    g.scene.add(built.group);
    this.sentries.push({ x, z, t: T, dmg, rate, cd: 0.6, built, mat, y: 6, vy: 0, ang: 0, kick: 0, color: pal.G });
    g.fx.ring(x, z, 0.3, 2.2, 0.3, pal.G, 2, 0.1);
  }

  orb(x, z, type) {
    const g = this.game;
    type = type || ['rapid', 'cool', 'mend'][(Math.random() * 3) | 0];
    const m = new THREE.Mesh(ORB_GEO, new THREE.MeshBasicMaterial({ color: ORBS[type].color, transparent: true, opacity: 0.95, toneMapped: false }));
    m.layers.set(1); m.position.set(x, 1.4, z);
    g.scene.add(m);
    this.orbs.push({ x, z, type, t: 14, m, ph: rand(6) });
    g.fx.ring(x, z, 0.2, 1.6, 0.3, ORBS[type].color, 2, 0.1);
  }

  // A defeated market frame pops into its dish. Walk over it to collect the coins and a small treat.
  dish(e, value) {
    const g = this.game, fx = g.fx, m = e.mech;
    const coreId = m && m.loadout ? m.loadout.core : 'core_std';
    const mat = toonMat(), grp = new THREE.Group();
    try {
      const pb = new Builder(m ? m.pal : undefined);
      pb.cyl(0xfffbe8, 1.25, 1.0, 0.1, 16, 0, 0.05, 0); pb.torus(0xe8dcc8, 1.22, 0.05, 0, 0.1, 0); pb.cyl(0xf4ece0, 0.9, 0.9, 0.03, 14, 0, 0.11, 0);
      grp.add(pb.build(mat));
      const food = BUILDERS[coreId](m.pal, mat).group;
      food.scale.setScalar(0.62); food.position.y = -0.3;
      grp.add(food);
    } catch (err) { /* a plate on its own is still a plate */ }
    const k = (e.def && e.def.scale ? e.def.scale : 1) * (e.isPlayer ? 1.5 : e.def && e.def.elite ? 1.7 : 1.25);
    grp.position.set(e.x, 0, e.z); grp.scale.setScalar(0.01);
    grp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.scene.add(grp);
    const part = PARTS[coreId] || {};
    this.dishes.push({ x: e.x, z: e.z, grp, mat, k, t: 0, value, trait: (part.traits || [])[0], keep: !!e.isPlayer });
    if (this.dishes.length > 34) this._dropDish(this.dishes.shift());
    if (g.tier >= 2) fx.decal(e.x, e.z, 1.5, 0x3a3230); // something under the plate that a dish should not leave
    // poof
    fx.ring(e.x, e.z, 0.4, 3, 0.3, 0xffffff, 1.8, 0.6);
    for (let i = 0; i < 18; i++) fx.lit.spawn(e.x + rand(-0.8, 0.8), rand(0.4, 2.6), e.z + rand(-0.8, 0.8), rand(-2.5, 2.5), rand(1, 4), rand(-2.5, 2.5), rand(0.6, 1.2), 0.4, 1.1, 0xffffff, 0xfff0e6, -0.3, 1.6);
    if (fx._confetti) fx._confetti(e.x, 2, e.z, 10, 6);
    if (fx._hearts) fx._hearts(e.x, 2.2, e.z, 4);
    g.audio.play('chime', { vol: 0.5 });
    if (g.audio.ctx && g.audio.vol > 0) { g.audio.tone('sine', 2200, 2600, 0.05, 0.05); g.audio.tone('sine', 2900, 3100, 0.05, 0.04, { t: 0.07 }); } // a plate set down
  }
  _dropDish(d) { this.game.scene.remove(d.grp); d.grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); d.mat.dispose(); }
  _eat(d) {
    const g = this.game, pl = g.player, fx = g.fx;
    if (d.value > 0) g.collectScrap(d.value, d.x, d.z);
    let word = 'Yum!';
    switch (d.trait) {
      case 'sweet': pl.energy = Math.min(pl.maxEnergy, pl.energy + 30); word = 'Sweet!'; break;
      case 'spicy': pl.overT = Math.max(pl.overT || 0, 2.5); word = 'Spicy!'; break;
      case 'ocean': case 'fresh': pl.heat = Math.max(0, pl.heat - 35); word = 'Refreshing!'; break;
      case 'street_food': case 'snack': pl.afterDashT = 1.5; pl.energy = Math.min(pl.maxEnergy, pl.energy + 15); word = 'Tasty!'; break;
      default: pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.04); word = 'Hearty!';
    }
    g.floatText(d.x, 2.6, d.z, word, 'cozy'); if (fx._hearts) fx._hearts(pl.x, 2.6, pl.z, 3);
    fx.ring(d.x, d.z, 0.3, 2.2, 0.25, 0xffd84a, 2, 0.4);
    for (let i = 0; i < 8; i++) fx.glow.spawn(d.x + rand(-0.6, 0.6), rand(0.4, 1.6), d.z + rand(-0.6, 0.6), 0, rand(1.5, 4), 0, 0.5, 0.14, 0.03, 0xffffff, 0xffd84a, 0, 0, 0, 2);
    g.audio.play('buy', { vol: 0.5 });
    if (g.audio.ctx && g.audio.vol > 0) { g.audio.tone('triangle', 420, 300, 0.08, 0.07); g.audio.tone('triangle', 380, 260, 0.08, 0.06, { t: 0.1 }); } // nom nom
  }

  _take(o) {
    const g = this.game, pl = g.player, fx = g.fx, c = ORBS[o.type].color;
    if (!pl || !pl.alive) return;
    if (o.type === 'rapid') { pl.overT = Math.max(pl.overT || 0, 6); pl.energy = pl.maxEnergy; g.audio.play('buy'); }
    else if (o.type === 'cool') { pl.heat = 0; pl.overheated = false; pl.ventT = 0; pl.coldT = Math.max(pl.coldT || 0, 6); g.audio.play('vent'); }
    else { pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.2); g.audio.play('repair'); }
    g.banner(ORBS[o.type].name, 'good', 1.1);
    if (!g.horror && fx.spr) { // what you were handed: a cup of tea, a biscuit, or a hug
      if (o.type === 'cool') { fx.pri(2, () => fx.spr('cup', pl.x, 3.2, pl.z, 0, 0.7, 0, 1.5, 0.5, 0.5, 0xffffff, 0xfff4e0, 0, 1, { spin: 0, rot: 0 })); fx.smoke(pl.x, 3.6, pl.z, 3, 0.4); }
      else if (o.type === 'mend') fx._hearts(pl.x, 2.4, pl.z, 7);
      else fx.burst('crumb', pl.x, 2.6, pl.z, 8, [0xe8b46a, 0x8a5a34, 0xfff0c0], { speed: 4, up: 5, life: 0.8, size: 0.2, grav: 9 });
    }
    fx.ring(pl.x, pl.z, 0.5, 4, 0.35, c, 2.4, 0.3); fx.light(pl.x, 2.4, pl.z, c, 14, 0.3);
    for (let i = 0; i < 16; i++) fx.glow.spawn(pl.x + rand(-1, 1), rand(0.5, 3), pl.z + rand(-1, 1), rand(-2, 2), rand(2, 5), rand(-2, 2), rand(0.4, 0.8), 0.16, 0.03, 0xffffff, c, 0, 0, 0, 2.2);
    pl.mech.emote('roar', 0.5);
  }

  update(dt) {
    const g = this.game, fx = g.fx, pl = g.player, hz = this.horror;
    // ---- the tram: every so often something comes down the rails, and it does not stop ----
    const TL = g.world.tramLine;
    if (g.state === 'play' && !g.convoy && !g.boss && TL) {
      const nx = TL.dz, nz = -TL.dx; // across the line
      if (!this.tram) {
        this.tramT -= dt;
        if (this.tramT <= 0) {
          const b = new Builder();
          if (hz) { b.cbox(0x3c4148, 2.2, 1.6, 5.4, 0, 1.1, 0, 0.1); b.cbox(0x23262b, 2.4, 0.4, 5.8, 0, 0.4, 0, 0.06); b.gbox(0xff5a1a, 2, 1.6, 0.2, 0.06, 0, 1.4, 2.72); for (const z of [-1.8, 0, 1.8]) for (const x of [-1, 1]) b.cyl(0x121316, 0.4, 0.4, 0.3, 8, x, 0.4, z, 0, 0, Math.PI / 2); b.cbox(0xe9b22a, 2.3, 0.3, 0.4, 0, 0.8, 2.7, 0.04); }
          else { b.rbox(0xd8442f, 2.0, 1.2, 5.2, 0, 1.0, 0, 0.2); b.rbox(0xfffbe8, 2.04, 0.7, 5.24, 0, 1.9, 0, 0.16); b.rbox(0xd8442f, 2.2, 0.16, 5.5, 0, 2.3, 0, 0.06); for (let i = -2; i <= 2; i++) for (const x of [-1.03, 1.03]) b.box(0x9fd8f0, 0.04, 0.44, 0.7, x, 1.9, i * 1.0); for (const z of [-1.7, 1.7]) for (const x of [-0.9, 0.9]) b.cyl(0x5a3a22, 0.36, 0.36, 0.24, 10, x, 0.36, z, 0, 0, Math.PI / 2); b.gbox(0xffe08a, 1.6, 0.3, 0.3, 0.06, 0, 1.2, 2.62); b.ball(0xffd84a, 0.16, 0, 0, 2.5, 2.2); }
          const m = b.build(); m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
          const dir = Math.random() < 0.5 ? 1 : -1;
          m.rotation.y = TL.yaw + (dir > 0 ? 0 : Math.PI); g.scene.add(m);
          const u0 = dir > 0 ? 1.6 : TL.len - 1.6;
          this.tram = { m, u: u0, x: TL.ax + TL.dx * u0, z: TL.az + TL.dz * u0, dir, hit: new Set(), ding: 0, line: TL };
          m.position.set(this.tram.x, 0, this.tram.z);
          g.banner(['Mind the tram!', 'CONVOY CROSSING'], 'warn', 1.6); g.audio.play('chime', { pitch: 1.4 }); g.audio.play('chime', { pitch: 1.1 });
          { const ut = dir > 0 ? 8 : TL.len - 8; fx.telegraph(TL.ax + TL.dx * ut, TL.az + TL.dz * ut, 3, 1.4, hz ? 0xff7a2a : 0xffd84a); }
        }
      } else {
        const t = this.tram; t.u += t.dir * 17 * dt; t.x = TL.ax + TL.dx * t.u; t.z = TL.az + TL.dz * t.u; t.m.position.set(t.x, 0, t.z); t.ding -= dt;
        const fwx = TL.dx * t.dir, fwz = TL.dz * t.dir;
        if (t.ding <= 0) { t.ding = 0.5; fx.ring(t.x + fwx * 5, t.z + fwz * 5, 0.4, 2.2, 0.3, hz ? 0xff7a2a : 0xffd84a, 1.6, 0.1); if (hz) fx.sparks(t.x + nx, 0.2, t.z + nz, 3, 0xffb060, 6); else fx.lit.spawn(t.x - fwx * 2.4, 2.8, t.z - fwz * 2.4, 0, 2, 0, 0.9, 0.3, 0.8, 0xffffff, 0xfff0f0, -0.3, 1.5); }
        const shove = (e, dmg) => { const rx = e.x - t.x, rz = e.z - t.z, la = rx * nx + rz * nz, al = rx * TL.dx + rz * TL.dz; if (t.hit.has(e) || Math.abs(la) > 1.6 + (e.radius || 1) || Math.abs(al) > 3.4 || (e.gy || 0) > 2.2) return false; t.hit.add(e); const s = la >= 0 ? 1 : -1; if (e.knock) e.knock(s * 15 * nx + fwx * 6, s * 15 * nz + fwz * 6); fx.ring(e.x, e.z, 0.3, 2.4, 0.25, 0xffffff, 1.8, 1); fx.shake(0.2); return s; };
        for (const e of g.enemyTargets) if (e.alive && !(e.def && e.def.fly) && shove(e, 0)) g.damage(e, 70, { x: e.x, z: e.z, y: 1.5, dx: fwx, dz: fwz, kind: 'ram' });
        if (pl.alive && pl.y < 1) { const s = shove(pl, 0); if (s) { pl.vx += s * 16 * nx; if (pl.vz !== undefined) pl.vz += s * 16 * nz; pl.x += s * 1.2 * nx; pl.z += s * 1.2 * nz; pl.takeDamage(22, { dx: s * nx, dz: s * nz }); if (!hz) g.floatText(pl.x, 3, pl.z, 'Ding ding!', 'cozy'); } }
        if (t.u > TL.len - 1.4 || t.u < 1.4) { g.scene.remove(t.m); t.m.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.tram = null; this.tramT = rand(32, 46); }
      }
    }
    // ---- market ambience: a murmuring crowd, and now and then a passing shower ----
    const snd = g.audio.ctx && g.audio.vol > 0;
    if (!hz && g.state === 'play') {
      this.murT = (this.murT ?? 1) - dt;
      if (this.murT <= 0) {
        this.murT = rand(1.6, 3.2);
        if (snd) { g.audio.noise(0.9, 0.045, { type: 'bandpass', f0: 500 + rand(500), f1: 300, q: 0.7 }); for (let i = 0; i < 2; i++) g.audio.tone('sine', 300 + rand(500), 250 + rand(400), 0.12, 0.018, { t: rand(0.6) }); }
      }
      this.rainT = (this.rainT ?? rand(40, 70)) - dt;
      const wet = g.world.theme && (g.world.theme.weather === 'rain' || g.world.theme.weather === 'snow');
      if (this.rainT <= 0 && !(this.rain > 0) && !wet) { this.rain = 9; this.rainT = rand(70, 110); g.banner('A passing shower!', 'good', 1.4); }
      if (this.rain > 0) {
        this.rain -= dt;
        for (let i = 0; i < 14; i++) fx.lit.spawn(pl.x + rand(-17, 17), rand(8, 13), pl.z + rand(-17, 17), -2, -24, 0.6, 0.5, 0.13, 0.1, 0xeaf8ff, 0xbfe6f8, 0, 0);
        if (Math.random() < dt * 30) fx.ring(pl.x + rand(-14, 14), pl.z + rand(-14, 14), 0.1, 0.9, 0.35, 0xeaf8ff, 1.5, 0.06);
        for (const z of this.list) if (z.type === 'burn') z.t = Math.min(z.t, 0.3); // rain puts out anything hot
        if (snd && Math.random() < dt * 3) g.audio.noise(0.5, 0.03, { type: 'highpass', f0: 3000, f1: 5000, q: 0.5 });
      }
    }
    // ---- bounce pads ----
    for (const p of this.pads) {
      p.cd -= dt; p.sq = Math.max(0, p.sq - dt * 4);
      p.m.scale.set(1 + p.sq * 0.2, 1 - p.sq * 0.6, 1 + p.sq * 0.2);
      if (p.cd <= 0 && pl.alive && !pl.leap && pl.y < 0.3 && pl.control && Math.hypot(pl.x - p.x, pl.z - p.z) < 1.5) {
        p.cd = 1.5; p.sq = 1;
        let dx = pl.vx, dz = pl.vz; const sp = Math.hypot(dx, dz);
        if (sp < 1) { dx = Math.sin(pl.heading); dz = Math.cos(pl.heading); } else { dx /= sp; dz /= sp; }
        const lim = g.world.half - 3, cl = (v) => Math.max(-lim, Math.min(lim, v));
        pl.leap = { x0: pl.x, z0: pl.z, x1: cl(pl.x + dx * 12), z1: cl(pl.z + dz * 12), t: 0, T: 0.6 };
        pl.dashT = 0;
        fx.ring(p.x, p.z, 0.4, 3, 0.3, hz ? 0x4affc8 : 0xffffff, 2, 0.3); fx.dust(p.x, p.z, 8, 0.5, 4); g.audio.play('jump');
        if (!hz) g.floatText(p.x, 2.4, p.z, 'Boing!', 'cozy');
      }
    }
    // ---- recipe ingredients ----
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]; b.ph += dt;
      b.m.position.y = 1.2 + Math.sin(b.ph * 2.4) * 0.2; b.m.rotation.y += dt * 1.6;
      if (Math.random() < dt * 4) fx.glow.spawn(b.x + rand(-0.3, 0.3), 0.6 + rand(0, 1), b.z + rand(-0.3, 0.3), 0, rand(0.5, 1.5), 0, 0.5, 0.1, 0.02, 0xffffff, hz ? 0x4affc8 : 0xffd84a, 0, 0, 0, 1.8);
      if (!pl.alive || Math.hypot(pl.x - b.x, pl.z - b.z) > 1.9) continue;
      g.scene.remove(b.m); this.bits.splice(i, 1); this.got++;
      fx.ring(b.x, b.z, 0.3, 2.4, 0.3, hz ? 0x4affc8 : 0xffd84a, 2.2, 0.5); g.audio.play('buy', { vol: 0.6 });
      if (this.got >= 5) { g.banner(['Recipe complete!', 'CACHE RECOVERED'], 'good', 1.6); g.pickups.drop(pl.x, pl.z, 70 + g.tier * 10); this._take({ type: 'mend' }); }
      else g.floatText(b.x, 2.6, b.z, hz ? 'DATA ' + this.got + '/5' : 'Ingredient ' + this.got + '/5', hz ? 'grim' : 'cozy');
    }
    // ---- market: a worn-out driver nods off instead of sounding alarms ----
    if (!hz && pl && pl.alive && pl.hp < pl.maxHp * 0.3 && fx.spr && (this._zzT = (this._zzT || 0) - dt) <= 0) { this._zzT = 2.4; fx.pri(2, () => fx.spr('zzz', pl.x + 0.7, 3.4 + (pl.gy || 0), pl.z, 0.2, 0.7, 0, 1.3, 0.3, 0.36, 0xffffff, 0xc9e8ff, -0.1, 0.5, { spin: 0, rot: 0 })); }
    // ---- a fireworks finale when the order is done (market only) ----
    if (g.state === 'won' && !hz && !g.flip && Math.random() < dt * 5) {
      const x = pl.x + rand(-13, 13), z = pl.z + rand(-13, 13), y = rand(6, 11), c = [0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff][(Math.random() * 5) | 0];
      for (let k = 0; k < 22; k++) { const a = rand(6.283), b2 = rand(-1, 1), sp = rand(5, 10); fx.glow.spawn(x, y, z, Math.cos(a) * sp * Math.sqrt(1 - b2 * b2), b2 * sp, Math.sin(a) * sp * Math.sqrt(1 - b2 * b2), rand(0.6, 1.1), 0.2, 0.03, 0xffffff, c, -6, 1.5, 0, 2.2); }
      fx.light(x, y, z, c, 16, 0.4); if (Math.random() < 0.5) g.audio.play('chime', { vol: 0.3, pitch: rand(0.8, 1.6) });
    }
    // ---- dishes ----
    for (let i = this.dishes.length - 1; i >= 0; i--) {
      const d = this.dishes[i];
      d.t += dt;
      const pop = d.t < 0.4 ? (d.t / 0.4) * (1.25 - 0.25 * (d.t / 0.4)) / 1.0 : 1;
      d.grp.scale.setScalar(d.k * Math.max(0.01, pop) * (d.eaten ? Math.max(0.01, 1 - (d.t - d.eaten) * 4) : 1));
      if (!d.eaten) d.grp.rotation.y += dt * 0.5;
      if (!d.eaten && !d.keep && d.t > 0.5 && pl.alive && Math.hypot(pl.x - d.x, pl.z - d.z) < 2.3) { d.eaten = d.t; this._eat(d); }
      if (d.eaten && d.t - d.eaten > 0.25) { this._dropDish(d); this.dishes.splice(i, 1); }
    }
    // ---- the hot table: an optional spot worth holding for a few seconds ----
    if (g.state === 'play' && pl.alive) {
      const c = hz ? 0x4affc8 : 0xffd84a;
      if (!this.hot) {
        this.hotT -= dt;
        if (this.hotT <= 0) {
          const lim = g.world.half - 8, a = rand(6.283), d = rand(13, 22);
          const x = Math.max(-lim, Math.min(lim, pl.x + Math.cos(a) * d)), z = Math.max(-lim, Math.min(lim, pl.z + Math.sin(a) * d));
          this.hot = { x, z, r: 3.4, p: 0, t: 26, pulse: 0, ring: fx.ring(x, z, 3.4, 3.4, 26, c, 1.8, 0.09, false) };
          fx.beam(x, 0, z, x, 26, z, c, 0.5, 1.2, 2);
          g.banner(['A hot table just opened!', 'UPLINK AVAILABLE'], 'good', 1.4); g.audio.play('chime');
        }
      } else {
        const h = this.hot; h.t -= dt; h.pulse -= dt;
        const inside = Math.hypot(pl.x - h.x, pl.z - h.z) < h.r;
        if (inside) h.p += dt; else h.p = Math.max(0, h.p - dt * 0.5);
        if (h.pulse <= 0) { h.pulse = inside ? 0.3 : 0.9; fx.ring(h.x, h.z, inside ? h.r * (1 - h.p / 3.5) + 0.3 : 0.4, inside ? 0.3 : h.r, 0.45, c, 2, 0.12); if (!inside) fx.beam(h.x, 0, h.z, h.x, 14, h.z, c, 0.2, 0.5, 1.4); }
        if (h.p >= 3.5 || h.t <= 0) {
          if (h.ring) { h.ring.live = false; if (h.ring.mesh) h.ring.mesh.visible = false; }
          if (h.p >= 3.5) { g.pickups.drop(h.x, h.z, 45 + g.tier * 6); this._take({ type: ['rapid', 'cool', 'mend'][(Math.random() * 3) | 0] }); fx.ring(h.x, h.z, 0.5, 7, 0.5, c, 2.4, 0.5); }
          this.hot = null; this.hotT = h.p >= 3.5 ? 22 : 14;
        }
      }
    }
    // ---- arena hazards: each market has its own way of getting underfoot ----
    if (g.state === 'play' && pl.alive) {
      this.hazT -= dt;
      const kind = { kitchen: 'steam', peak: 'ice', docks: 'spark', festival: 'firework', bazaar: 'steam' }[g.mission.arena];
      if (this.hazT <= 0 && kind) {
        this.hazT = rand(7, 11);
        const lim = g.world.half - 5, a = rand(6.283), d = rand(4, 13);
        const x = Math.max(-lim, Math.min(lim, pl.x + Math.cos(a) * d)), z = Math.max(-lim, Math.min(lim, pl.z + Math.sin(a) * d));
        fx.telegraph(x, z, 3, 1.3, kind === 'ice' ? 0x9ae8ff : 0xff9a3c);
        this.pending.push({ t: 1.3, x, z, kind });
      }
      for (let i = this.pending.length - 1; i >= 0; i--) {
        const p = this.pending[i]; p.t -= dt;
        if (p.t > 0) continue;
        this.pending.splice(i, 1);
        if (p.kind === 'firework') { g.explode(p.x, p.z, 3.2, 40, -1, { color: 0xff8ab0 }); if (fx._confetti) fx._confetti(p.x, 2, p.z, 16, 9); }
        else if (p.kind === 'ice') this.add({ x: p.x, z: p.z, r: 3, t: 6, type: 'slow', both: true });
        else { this.add({ x: p.x, z: p.z, r: 3, t: 3.5, type: 'burn', dmg: 30, team: 2 }); for (let k = 0; k < 14; k++) fx.lit.spawn(p.x + rand(-1.5, 1.5), 0.2, p.z + rand(-1.5, 1.5), rand(-0.5, 0.5), rand(4, 9), rand(-0.5, 0.5), rand(0.6, 1.2), 0.4, 1.2, 0xffffff, 0xf0f0f4, -0.4, 1.4); }
      }
    }
    // ---- ground zones ----
    for (let i = this.list.length - 1; i >= 0; i--) {
      const z = this.list[i];
      z.t -= dt; z.tick -= dt;
      if (z.t <= 0) { this._end(z); this.list.splice(i, 1); continue; }
      const n = dt * z.r * 5;
      if (Math.random() < n) {
        const a = rand(6.283), d = Math.sqrt(Math.random()) * z.r, x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d;
        if (z.type === 'burn') { if (hz) fx.fire(x, 0.2, zz, 1, 0.5); else { fx.lit.spawn(x, 0.2, zz, 0, rand(0.6, 1.4), 0, rand(0.5, 0.9), 0.2, 0.05, 0xffd84a, 0xffb41e, -0.2, 0.5, 1); if (Math.random() < 0.3) fx.glow.spawn(x, 0.3, zz, 0, rand(1, 2), 0, 0.4, 0.1, 0.02, 0xffffff, 0xffe08a, 0, 0, 0, 1.6); } }
        else if (z.type === 'slow') { if (hz) fx.glow.spawn(x, 0.2, zz, rand(-0.3, 0.3), rand(0.4, 1.2), rand(-0.3, 0.3), rand(0.5, 1), 0.12, 0.02, 0xffffff, 0x7ae8ff, 0, 0, 0, 1.6); else fx.lit.spawn(x, 0.1, zz, 0, rand(0.5, 1.1), 0, rand(0.4, 0.8), 0.16, 0.1, 0xb07a3a, 0x7a4c22, 4, 0.2, 1); }
        else if (z.type === 'pull') { const px = z.x + Math.cos(a) * z.r, pz = z.z + Math.sin(a) * z.r; fx.glow.spawn(px, rand(0.3, 1.6), pz, (z.x - px) * 2.2 - Math.sin(a) * 4, 0, (z.z - pz) * 2.2 + Math.cos(a) * 4, 0.42, 0.16, 0.03, 0xffffff, z.color, 0, 0, 0, 2.2); }
        else fx.glow.spawn(x, 0.2, zz, 0, rand(1, 2.4), 0, rand(0.4, 0.8), 0.12, 0.02, 0xffffff, z.color, 0, 0, 0, 2);
      }
      if (z.tick > 0) continue;
      z.tick = 0.25;
      if (z.team !== 1) for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable || (e.def && e.def.fly && z.type !== 'pull')) continue;
        if (Math.hypot(e.x - z.x, e.z - z.z) > z.r + (e.radius || 1)) continue;
        if (!(e.def && e.def.fly) && Math.abs((e.gy || 0) - z.gy) > 2.2) continue; // on the other level
        if (z.type === 'slow') e.slowT = 0.5;
        else if (z.type === 'burn') g.damage(e, z.dmg * 0.25, { x: e.x, z: e.z, y: 1, kind: 'flame' });
        else if (z.type === 'pull') { const dx = z.x - e.x, dz = z.z - e.z, d = Math.hypot(dx, dz) || 1; if (e.knock && d > 0.8) e.knock((dx / d) * 5.5, (dz / d) * 5.5); e.slowT = 0.4; g.damage(e, z.dmg * 0.25, { x: e.x, z: e.z, y: 1, kind: 'plasma' }); }
      }
      if (pl.alive && pl.y < 0.5 && Math.abs((pl.gy || 0) - z.gy) <= 2.2 && Math.hypot(pl.x - z.x, pl.z - z.z) < z.r) {
        if (z.type === 'cool') pl.heat = Math.max(0, pl.heat - (z.dmg || 14) * 0.25);
        if (z.type === 'heal') pl.hp = Math.min(pl.maxHp, pl.hp + (z.dmg || 12) * 0.25);
        else if (z.type === 'burn' && z.team === 2) pl.takeDamage(z.dmg * 0.08, {});
        else if (z.team === 1 && pl.immuneT > 0) { /* cleansed: hazards do nothing */ }
        else if (z.team === 1 && z.type === 'burn') pl.takeDamage(z.dmg * 0.25, {});
        else if ((z.team === 1 || z.both) && z.type === 'slow') pl.slowT = 0.5;
        else if (z.both && z.type === 'pull') { const dx = z.x - pl.x, dz = z.z - pl.z, d = Math.hypot(dx, dz) || 1; if (d > 0.8 && !(pl.dashT > 0)) { pl.x += (dx / d) * 1.1; pl.z += (dz / d) * 1.1; } pl.slowT = Math.max(pl.slowT || 0, 0.3); }
      }
    }
    // slowed hostiles drip
    for (const e of g.enemyTargets) if (e.alive && e.slowT > 0 && Math.random() < dt * 9) {
      if (hz) fx.glow.spawn(e.x + rand(-0.6, 0.6), rand(0.5, 2.2), e.z + rand(-0.6, 0.6), 0, -0.4, 0, 0.5, 0.1, 0.02, 0xffffff, 0x7ae8ff, 0, 0, 0, 1.6);
      else fx.lit.spawn(e.x + rand(-0.6, 0.6), rand(0.8, 2), e.z + rand(-0.6, 0.6), 0, -0.3, 0, 0.6, 0.12, 0.06, 0xb07a3a, 0x7a4c22, 9, 0, 1);
    }
    // ---- sentries ----
    for (let i = this.sentries.length - 1; i >= 0; i--) {
      const s = this.sentries[i], grp = s.built.group;
      if (s.y > 0) { s.vy -= 40 * dt; s.y = Math.max(0, s.y + s.vy * dt); if (s.y === 0) { fx.dust(s.x, s.z, 8, 0.6, 3); fx.shake(0.12); g.audio.play('land', { vol: 0.4 }); } grp.position.y = s.y; continue; }
      s.t -= dt; s.cd -= dt; s.kick = Math.max(0, s.kick - dt * 8);
      const t = g.nearestEnemy(s.x, s.z, 20);
      if (t) {
        const want = Math.atan2(t.x - s.x, t.z - s.z);
        let d = want - s.ang; d = Math.atan2(Math.sin(d), Math.cos(d));
        s.ang += d * Math.min(1, dt * 10);
        if (s.cd <= 0 && Math.abs(d) < 0.3) {
          s.cd = 1 / s.rate; s.kick = 1;
          const mx = s.x + Math.sin(s.ang) * 1.0, mz = s.z + Math.cos(s.ang) * 1.0;
          g.proj.spawn({ team: 0, kind: 'bullet', x: mx, y: 1.1, z: mz, ang: s.ang + rand(-0.04, 0.04), speed: 44, life: 0.5, dmg: s.dmg, color: s.color, wid: 0.13, len: 0.9 });
          fx.muzzle(mx, 1.1, mz, s.ang, s.color, 0.6);
          g.audio.play('auto', { vol: 0.35, pitch: 1.3 });
        }
      } else s.ang += dt * 0.8;
      s.built.head.rotation.y = s.ang;
      s.built.head.position.z = -s.kick * 0.12 * Math.cos(s.ang); s.built.head.position.x = -s.kick * 0.12 * Math.sin(s.ang);
      if (s.t < 2 && Math.random() < dt * 10) fx.sparks(s.x, 1, s.z, 2, s.color, 5);
      if (s.t <= 0) {
        fx.explosion(s.x, 0.8, s.z, 1.4, { shake: 0.2 });
        g.scene.remove(grp); grp.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); s.mat.dispose();
        this.sentries.splice(i, 1);
      }
    }
    // ---- power-up drops ----
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.t -= dt; o.ph += dt; o.rt = (o.rt || 0) - dt;
      if (o.rt <= 0) { o.rt = 0.9; fx.ring(o.x, o.z, 0.3, 1.5, 0.7, ORBS[o.type].color, 1.8, 0.08); }
      o.m.position.y = 1.4 + Math.sin(o.ph * 3) * 0.2; o.m.rotation.y += dt * 3;
      o.m.visible = o.t > 3 || Math.sin(o.ph * 20) > 0;
      const c = ORBS[o.type].color;
      if (Math.random() < dt * 8) fx.glow.spawn(o.x + rand(-0.4, 0.4), 1.2 + rand(0, 0.6), o.z + rand(-0.4, 0.4), 0, rand(0.5, 1.5), 0, 0.5, 0.1, 0.02, 0xffffff, c, 0, 0, 0, 2);
      const got = pl.alive && Math.hypot(pl.x - o.x, pl.z - o.z) < 1.9;
      if (got) this._take(o);
      if (got || o.t <= 0) { g.scene.remove(o.m); o.m.material.dispose(); this.orbs.splice(i, 1); }
    }
  }

  dispose() {
    const g = this.game;
    for (const z of this.list) this._end(z);
    for (const s of this.sentries) { g.scene.remove(s.built.group); s.built.group.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); s.mat.dispose(); }
    for (const o of this.orbs) { g.scene.remove(o.m); o.m.material.dispose(); }
    for (const m of this.props) { g.scene.remove(m); m.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    this.props.length = 0; this.pads.length = 0; this.bits.length = 0;
    if (this.tram) { g.scene.remove(this.tram.m); this.tram = null; }
    for (const d of this.dishes) this._dropDish(d);
    if (this.hot && this.hot.ring) { this.hot.ring.live = false; if (this.hot.ring.mesh) this.hot.ring.mesh.visible = false; }
    this.dishes.length = 0; this.pending.length = 0; this.hot = null;
    this.list.length = 0; this.sentries.length = 0; this.orbs.length = 0;
  }
}
