// Projectiles, lobbed shells, and scrap pickups.
import * as THREE from 'three';
import { toonMat } from '../gfx/build.js';
import { rand, angDiff, clamp } from '../core/util.js';
import { wfx } from './weaponfx.js';
import { speciesFx } from './speciesfx.js';
import { MUN } from './munitions.js';

const _c = new THREE.Color();
const _c2 = new THREE.Color();

// What each utensil throws in the market: [colour or colours, size, stretch along travel (1 = round, tumbling)].
const FOOD = {
  w_auto: [0x3a2a22, 0.8], w_needle: [0xe8c890, 0.7, 3.2], w_burst: [0xffffff, 0.75], w_flak: [[0xfffbe8, 0xfff0c0], 1.25], w_chain: [0xfff6c8, 0.9],
  w_cannon: [0xe6ac62, 1.5], w_grenade: [0xfbf4e6, 1.2], w_egg: [0xfffdf4, 1.3, 1.3], w_plasma: [0xf2a81e, 1], w_grater: [[0xf5b82e, 0xffe08a], 0.9],
  w_micro: [[0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a], 0.9, 1.8], w_hive: [[0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff], 0.8, 1.6], w_rocket: [0xd89a4a, 1.3, 2.6],
  w_pea: [0x8fd05a, 1], w_gravy: [0x8a5a2a, 1], w_boomer: [0xe6ac62, 1.6, 1.7], w_skewer: [0xe8c890, 0.9, 4], w_fizz: [0xbfefff, 0.85], w_fondue: [0xffc21a, 1.4],
  w_gumball: [[0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff], 1.2], w_vortex: [0xc48aff, 1], w_popcandy: [[0xff9ad0, 0x6fd0ff, 0xffd84a], 1.2], w_wok: [[0x8fd05a, 0xd8442f, 0xffb060], 0.9],
  w_fortune: [0xe6c070, 0.9, 1.4], w_curry: [0xe8a020, 1], w_cracker: [0xd89a4a, 1.1], w_kernel: [0xffe08a, 0.85], w_syrup: [0x8a4a1c, 1], w_kimchi: [0xd8442f, 1.3],
  w_sour: [0xfffbe8, 1.1], w_iceberg: [0xbfe8f4, 0.9, 1.6], w_omakase: [0xff8a6a, 1, 1.8],
};
const THROWN = [[0xd8442f, 0x8a4ab0, 0xf2902a], 1.1]; // what rival caterers throw back: tomatoes, berries, oranges
// War-layer shot shapes, so each weapon's fire can be told apart in flight: [width, length, height ratio, tumble speed].
const WAR = {
  w_auto: [1, 1], w_needle: [0.55, 2.2], w_burst: [0.8, 1.3], w_flak: [1.5, 0.5, 1, 14], w_chain: [0.7, 1.6], w_cannon: [1.6, 1.1], w_grenade: [1.5, 0.7, 1, 10], w_egg: [1.4, 0.8, 1, 8],
  w_grater: [1.3, 0.3, 1.6, 16], w_pea: [1.1, 0.6], w_gravy: [1.3, 0.9], w_boomer: [2.2, 0.5, 0.3, 18], w_skewer: [0.45, 3], w_fizz: [0.9, 0.5, 1, 12], w_fondue: [1.5, 1], w_gumball: [1.3, 0.6, 1, 10],
  w_vortex: [1.4, 0.6, 1, 20], w_popcandy: [1.2, 0.6, 1, 12], w_wok: [1.1, 0.7, 1, 9], w_fortune: [1.2, 0.8, 0.5, 12], w_curry: [1.2, 1], w_cracker: [1.4, 0.6, 0.4, 10], w_kernel: [0.9, 0.5, 1, 15],
  w_syrup: [1.1, 1.4], w_kimchi: [1.4, 0.8], w_sour: [1.2, 0.8], w_iceberg: [0.8, 1.8], w_omakase: [0.9, 1.6], w_micro: [0.8, 1.4], w_hive: [0.7, 1.2], w_rocket: [1.2, 1.8],
};
// What each weapon's shots leave behind them: [kind, seconds between bits].
const TRAILS = {
  w_auto: ['tracer', 0.06], w_needle: ['line', 0.03], w_burst: ['tracer', 0.05], w_flak: ['smoke', 0.09], w_chain: ['spark', 0.07], w_pea: ['drip', 0.08], w_gravy: ['drip', 0.05], w_skewer: ['line', 0.03],
  w_fizz: ['fizz', 0.05], w_kernel: ['spark', 0.06], w_syrup: ['drip', 0.04], w_iceberg: ['ice', 0.04], w_curry: ['ember', 0.05], w_wok: ['ember', 0.07], w_kimchi: ['ember', 0.06], w_sour: ['fizz', 0.06],
  w_gumball: ['sprinkle', 0.07], w_popcandy: ['sprinkle', 0.05], w_fortune: ['crumb', 0.07], w_cracker: ['crumb', 0.06], w_boomer: ['line', 0.03], w_grater: ['crumb', 0.08], w_omakase: ['line', 0.04],
  w_vortex: ['fizz', 0.04], w_grenade: ['smoke', 0.07], w_egg: ['crumb', 0.09],
};
const SPRINK = [0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff];
function trailBit(fx, kind, p, dx, dz, hz, col) {
  const x = p.x - dx * 0.3, z = p.z - dz * 0.3, y = p.y;
  switch (kind) {
    case 'tracer': if (hz) fx.glow.spawn(x, y, z, 0, 0, 0, 0.09, 0.12, 0.02, 0xffffff, p.color, 0, 0, 0, 2.2); else fx.lit.spawn(x, y, z, rand(-0.3, 0.3), rand(0.1, 0.5), rand(-0.3, 0.3), 0.3, 0.07, 0.05, col, col, 6, 1, 1); break;
    case 'line': fx.glow.spawn(x, y, z, 0, 0, 0, 0.16, hz ? 0.1 : 0.12, 0.01, 0xffffff, hz ? p.color : col, 0, 0, 0, hz ? 2.6 : 1.6); break;
    case 'smoke': if (hz) fx.lit.spawn(x, y, z, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.4, 0.1, 0.26, 0x2a282e, 0x121114, 0, 1); else fx.lit.spawn(x, y, z, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.35, 0.1, 0.22, 0xffffff, 0xfff0dc, 0, 2); break;
    case 'spark': fx.glow.spawn(x, y, z, rand(-1.5, 1.5), rand(0, 1.5), rand(-1.5, 1.5), 0.18, 0.08, 0.02, 0xffffff, hz ? 0xff7a1a : col, 8, 1, 0, hz ? 2.4 : 1.7); break;
    case 'drip': fx.lit.spawn(x, y - 0.1, z, 0, -0.4, 0, 0.5, 0.1, 0.04, hz ? 0x1a8a6a : col, hz ? 0x0a3a2a : col, 14, 0, 1); break;
    case 'fizz': fx.glow.spawn(x + rand(-0.15, 0.15), y, z + rand(-0.15, 0.15), 0, rand(0.6, 1.4), 0, 0.3, 0.07, 0.12, 0xffffff, hz ? p.color : col, -0.4, 1, 0, hz ? 2.2 : 1.6); break;
    case 'ice': fx.glow.spawn(x, y, z, rand(-0.4, 0.4), rand(-0.2, 0.4), rand(-0.4, 0.4), 0.35, 0.1, 0.02, 0xffffff, 0xbfefff, 2, 0.5, 0, 1.8); break;
    case 'ember': if (hz) fx.glow.spawn(x, y, z, rand(-0.6, 0.6), rand(0.2, 1), rand(-0.6, 0.6), 0.4, 0.08, 0.02, 0xffe0a0, 0xff3a10, 4, 0.5, 0, 2.2); else fx.lit.spawn(x, y, z, rand(-0.6, 0.6), rand(0.4, 1.2), rand(-0.6, 0.6), 0.6, 0.06, 0.05, col, col, 9, 0.5, 1); break;
    case 'sprinkle': { const c = SPRINK[(Math.random() * 5) | 0]; if (hz) fx.glow.spawn(x, y, z, rand(-1, 1), rand(0, 1), rand(-1, 1), 0.25, 0.08, 0.02, 0xffffff, c, 6, 1, 0, 2.2); else fx.lit.spawn(x, y, z, rand(-0.8, 0.8), rand(0.5, 1.5), rand(-0.8, 0.8), 0.9, 0.06, 0.06, c, c, 10, 1, 1); break; }
    default: fx.lit.spawn(x, y, z, rand(-0.5, 0.5), rand(0.3, 1), rand(-0.5, 0.5), 0.6, 0.07, 0.05, hz ? 0x6a707a : col, hz ? 0x2a2d33 : col, 14, 0.3, 1);
  }
}

export class Projectiles {
  constructor(game) {
    this.food = !game.horror;
    this.game = game;
    this.list = [];
    this.max = 800;
    const mat = this.food ? toonMat({ vertexColors: false }) : new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false });
    const mesh = (this.mesh = new THREE.InstancedMesh(this.food ? new THREE.IcosahedronGeometry(0.5, 1) : new THREE.BoxGeometry(1, 1, 1), mat, this.max));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, _c.set(0xffffff));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; if (!this.food) mesh.layers.set(1); mesh.count = 0;
    game.scene.add(mesh);
    // a small shadow under every shot: it is what makes them read as things flying over the ground
    const sh = (this.shadow = new THREE.InstancedMesh(new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }), this.max));
    sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sh.frustumCulled = false; sh.layers.set(1); sh.count = 0;
    game.scene.add(sh);
    // lobbed shells
    this.lobs = [];
    this.lobPool = [];
    const geo = new THREE.IcosahedronGeometry(0.5, 0);
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(geo, toonMat({ vertexColors: false, color: game.horror ? 0x2a2a30 : 0x9a5a34 }));
      m.visible = false; m.castShadow = true;
      game.scene.add(m);
      this.lobPool.push(m);
    }
  }

  spawn(o) {
    // every shot is a bigger object than its raw numbers say
    if (o.kind !== 'flame') o = { ...o, wid: (o.wid || 0.2) * (o.team === 0 ? 1.4 : 1.2), len: (o.len || 0.6) * 1.15, r: (o.r || 0.2) * 1.12 };
    // hostile fire is slower and heavier so it can be read and dodged
    if (o.team === 1 && o.kind === 'bullet' && !o.turn) o = { ...o, speed: o.speed * 0.8, life: o.life * 1.25, wid: (o.wid || 0.3) * 1.25, r: (o.r || 0.26) * 1.15, dmg: o.dmg * 1.2, len: this.game.horror ? o.len : Math.min(o.len || 0.5, (o.wid || 0.3) * 1.7) };
    // market shots are round blobs of food, not tracers
    else if (o.team === 0 && o.kind === 'bullet' && !this.game.horror) o = { ...o, wid: (o.wid || 0.14) * 1.5, len: Math.min(o.len || 1, (o.wid || 0.14) * 2.4) };
    if (this.list.length >= this.max) return null;
    const p = {
      kind: 'bullet', team: 0, x: 0, y: 1.6, z: 0, ang: 0, speed: 40, life: 1, dmg: 10, r: 0.2, aoe: 0,
      color: 0xffd36b, k: 2.4, wid: 0.14, len: 0.9, pierce: false, target: null, turn: 0, crit: false, hitSet: null, trailT: 0, age: 0,
      ...o,
    };
    p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
    p.life0 = p.life;
    // signature munitions (looks only, munitions.js): the player's shots take their species' shape and colours
    if (p.team === 0 && p.style && p.sp === undefined) { const mu = this.game.player && this.game.player.mun; if (mu) p.sp = mu.all || (p.style === mu.wlId ? mu.wl : p.style === mu.wrId ? mu.wr : null) || null; }
    { const st = this.game.structs; p.gy = o.gy ?? (st ? st.heightAt(p.x, p.z, p.y - 0.6) : 0); } // the level the shot is travelling on
    if (p.kind === 'flame' || p.pierce) p.hitSet = new Set();
    this.list.push(p);
    return p;
  }

  lob(o) {
    const mesh = this.lobPool.find((m) => !m.visible);
    if (!mesh) return;
    mesh.visible = true;
    const L = { team: 1, x0: 0, y0: 2, z0: 0, x1: 0, z1: 0, T: 1.4, t: 0, dmg: 40, aoe: 3, color: 0xff4030, height: 9, mesh, ...o };
    this.lobs.push(L);
    this.game.fx.telegraph(L.x1, L.z1, L.aoe, L.T, L.team === 0 ? 0x6ff2ff : 0xff4030);
  }

  // Remove enemy shots inside a melee arc (blade deflect).
  clearArc(x, z, ang, range, halfAngle) {
    let n = 0;
    for (const p of this.list) {
      if (p.team !== 1) continue;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d > range) continue;
      if (Math.abs(angDiff(ang, Math.atan2(dx, dz))) > halfAngle) continue;
      p.life = -1; p.dead = true; n++;
      this.game.fx.sparks(p.x, p.y, p.z, 3, p.color, 6);
    }
    return n;
  }

  clearTeam(team) { for (const p of this.list) if (p.team === team) { p.dead = true; p.life = -1; this.game.fx.sparks(p.x, p.y, p.z, 2, p.color, 4); } }

  update(dt) {
    const g = this.game, fx = g.fx, world = g.world;
    const list = this.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt; p.age += dt;
      // thrown blades turn round at half range and come back through whatever they passed
      if (p.trail && (p.trailT = (p.trailT || 0) - dt) <= 0) { p.trailT = 0.22; g.zones.add({ x: p.x, z: p.z, r: 1.4, t: 3.5, type: p.trail }); }
      if (p.ret && !p.back && p.life < p.life0 * 0.5) { p.back = true; p.vx = -p.vx; p.vz = -p.vz; p.ang += Math.PI; if (p.hitSet) p.hitSet.clear(); }
      if (p.life <= 0) {
        if (!p.dead && !p.aoe && p.kind === 'bullet' && p.team === 0 && Math.random() < 0.3) { fx.splat(p.x, p.z, 0.22 + (p.wid || 0.2) * 0.6, this.food ? this._foodCol(p) : undefined); fx.dust(p.x, p.z, 1, 0.25, 1); }
        if (!p.dead && p.aoe && p.kind !== 'flame') { if (p.style) wfx(p.style, 'impact', g, p); if (p.zone) g.zones.add({ ...p.zone, x: p.x, z: p.z }); if (p.frag) this._frag(p); if (p.aoe && (p.weak || p.slow || p.shred || p.spread)) this._aoeStatus(p); g.explode(p.x, p.z, p.aoe, p.dmg, p.team, { y: p.y, color: p.color, crit: p.crit }); }
        list[i] = list[list.length - 1]; list.pop();
        continue;
      }
      if (p.turn) {
        if (!p.target || !p.target.alive) p.target = p.team === 0 ? g.nearestEnemy(p.x + p.vx * 0.3, p.z + p.vz * 0.3, 16) : g.player;
        const t = p.target;
        if (t && t.alive && p.age > 0.12) {
          const want = Math.atan2(t.x - p.x, t.z - p.z);
          p.ang += clamp(angDiff(p.ang, want), -p.turn * dt, p.turn * dt);
          if (p.accel) p.speed = Math.min(p.maxSpeed || 40, p.speed + p.accel * dt);
          p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
        }
      }
      const step = p.speed * dt;
      const dx = p.vx / (p.speed || 1), dz = p.vz / (p.speed || 1);
      let hitT = step, hitOb = null, hitTarget = null;
      const od = p.gy > 2.2 ? step : world.rayHit(p.x, p.z, dx, dz, step); // shots from up on a bridge clear what stands on the ground
      if (od < step) { hitT = od; hitOb = world.ray.ob; }
      const targets = p.team === 0 ? g.enemyTargets : g.allyTargets;
      const pr = p.kind === 'flame' ? 0.3 + (1 - p.life / p.life0) * 0.9 : p.r;
      for (let j = 0; j < targets.length; j++) {
        const t = targets[j];
        if (!t.alive || t.untargetable || t === p.skip || (p.hitSet && p.hitSet.has(t))) continue; // skip: the target a cluster shell burst on (its fragments fly outward)
        if (t.covered && p.gy > 2.2) continue; // under a bridge: cover from what is up on it
        const tx = t.x - p.x, tz = t.z - p.z;
        const u = clamp(tx * dx + tz * dz, 0, hitT);
        const cx = tx - dx * u, cz = tz - dz * u;
        const rr = t.radius + pr;
        if (cx * cx + cz * cz < rr * rr) { hitT = Math.max(0, u - 0.1); hitTarget = t; hitOb = null; }
      }
      p.x += dx * hitT; p.z += dz * hitT;
      if (hitTarget) {
        if (p.chain > 0) {
          p.chain = 0;
          let best = null, bd = 81;
          for (const t of targets) { if (t === hitTarget || !t.alive || t.untargetable) continue; const q = (t.x - p.x) ** 2 + (t.z - p.z) ** 2; if (q < bd) { bd = q; best = t; } }
          if (best) { this.spawn({ team: p.team, kind: 'bullet', x: p.x, y: p.y, z: p.z, ang: Math.atan2(best.x - p.x, best.z - p.z), speed: p.speed, life: 0.5, dmg: p.dmg * 0.6, color: 0xffffff, wid: 0.1, len: 0.8, crit: p.crit }); fx.sparks(p.x, p.y, p.z, 3, 0xffffff, 6); }
        }
        if (!p.hitSet && p.pierceLeft > 0) { p.hitSet = new Set(); p.limited = true; }
        if (p.hitSet) {
          p.hitSet.add(hitTarget);
          this._status(p, hitTarget); g.damage(hitTarget, p.dmg, { x: p.x, z: p.z, y: p.y, crit: p.crit, dx, dz, kind: p.kind });
          if (p.limited && --p.pierceLeft < 0) { list[i] = list[list.length - 1]; list.pop(); continue; }
          p.x += dx * (step - hitT); p.z += dz * (step - hitT);
        } else {
          fx.pri(p.team === 0 ? 1 : 0, () => this._impact(p, hitTarget, dx, dz)); // your hits keep their feedback when the particle budget is tight
          list[i] = list[list.length - 1]; list.pop();
          continue;
        }
      } else if (hitOb && p.bounce > 0 && p.kind === 'bullet') {
        p.bounce--;
        if (Math.abs(p.x - hitOb.x) / hitOb.hx > Math.abs(p.z - hitOb.z) / hitOb.hz) p.vx = -p.vx; else p.vz = -p.vz;
        p.ang = Math.atan2(p.vx, p.vz); p.x += (p.vx / p.speed) * 0.1; p.z += (p.vz / p.speed) * 0.1; p.life += 0.25; p.turn = 0;
        fx.sparks(p.x, p.y, p.z, 3, p.color, 6);
        if (hitOb.hp !== undefined) g.damageObstacle(hitOb, p.dmg);
      } else if (hitOb) {
        if (p.kind !== 'flame') fx.pri(p.team === 0 ? 1 : 0, () => this._impact(p, null, dx, dz, hitOb));
        if (hitOb.hp !== undefined) g.damageObstacle(hitOb, p.dmg);
        list[i] = list[list.length - 1]; list.pop();
        continue;
      }
      if (Math.abs(p.x) > world.half + 2 || Math.abs(p.z) > world.half + 2) { list[i] = list[list.length - 1]; list.pop(); continue; }
      this._trail(p, dx, dz, dt);
    }
    // lobs
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const L = this.lobs[i];
      L.t += dt;
      const k = Math.min(1, L.t / L.T);
      L.mesh.position.set(L.x0 + (L.x1 - L.x0) * k, L.y0 * (1 - k) + 4 * L.height * k * (1 - k), L.z0 + (L.z1 - L.z0) * k);
      L.mesh.rotation.x += dt * 9;
      if (Math.random() < dt * 30) { if (g.horror) fx.lit.spawn(L.mesh.position.x, L.mesh.position.y, L.mesh.position.z, 0, 0.2, 0, 0.6, 0.16, 0.4, 0x2a282e, 0x121114, 0, 1); else fx.glow.spawn(L.mesh.position.x, L.mesh.position.y, L.mesh.position.z, 0, 0.3, 0, 0.4, 0.14, 0.02, 0xffffff, 0xffc0e0, 0, 0, 0, 1.6); }
      if (k >= 1) {
        L.mesh.visible = false;
        g.explode(L.x1, L.z1, L.aoe, L.dmg, L.team, { color: L.color, big: true, top: true });
        if (L.zone) g.zones.add({ ...L.zone, x: L.x1, z: L.z1 }); // a sticky lob leaves its patch where it lands
        this.lobs.splice(i, 1);
        if (L.skip > 0) { // a skipping lob carries on along its line with a smaller blast each time
          const dx = L.x1 - L.x0, dz = L.z1 - L.z0, d = Math.hypot(dx, dz) || 1, hop = Math.min(7, Math.max(3.5, d * 0.45));
          this.lob({ team: L.team, x0: L.x1, y0: 0.4, z0: L.z1, x1: L.x1 + (dx / d) * hop, z1: L.z1 + (dz / d) * hop, T: Math.max(0.4, L.T * 0.55), dmg: L.dmg * 0.6, aoe: L.aoe * 0.85, color: L.color, height: Math.max(2, L.height * 0.5), zone: L.zone, skip: L.skip - 1 });
        }
      }
    }
    this._draw();
  }

  // Projectile trails: each layer has its own vocabulary.
  _trail(p, dx, dz, dt) {
    if (p.turn && p.kind !== 'flame' && (p.curlT = (p.curlT || 0) - dt) <= 0) { // a smoke trail that curls from side to side
      p.curlT = 0.045; const f = this.game.fx, h = this.game.horror, sw = Math.sin(p.age * 16 + (p.fs || 0)) * 2.4;
      f.lit.spawn(p.x - dx * 0.4, p.y, p.z - dz * 0.4, -dz * sw - dx, rand(0.2, 0.9), dx * sw - dz, h ? rand(0.6, 1.1) : rand(0.35, 0.6), 0.14, h ? 0.55 : 0.4, h ? 0x8a8690 : 0xffffff, h ? 0x1a181c : 0xffeef4, -0.3, 1.6);
    }
    if (p.style && p.team === 0 && p.kind !== 'flame') wfx(p.style, 'flight', this.game, p, dx, dz);
    p.trailT -= dt;
    if (p.trailT > 0) return;
    const fx = this.game.fx, hz = this.game.horror;
    switch (p.kind) {
      case 'missile':
        p.trailT = 0.035;
        if (hz) {
          fx.lit.spawn(p.x - dx * 0.4, p.y, p.z - dz * 0.4, rand(-0.5, 0.5), rand(0.2, 0.8), rand(-0.5, 0.5), 0.7, 0.16, 0.42, 0x3a383e, 0x121114, 0, 1);
          fx.glow.spawn(p.x - dx * 0.3, p.y, p.z - dz * 0.3, 0, 0, 0, 0.09, 0.26, 0.05, 0xffe0a0, 0xff5a1a, 0, 0, 0, 2.4);
        } else {
          const c = [0xff9ad0, 0xffe37a, 0x9ae8ff, 0xb8ff9a, 0xffffff][(Math.random() * 5) | 0];
          fx.glow.spawn(p.x - dx * 0.3, p.y, p.z - dz * 0.3, rand(-0.6, 0.6), rand(0, 0.8), rand(-0.6, 0.6), 0.4, 0.16, 0.03, 0xffffff, c, 0, 0, 0, 1.7);
          if (Math.random() < 0.4) fx.lit.spawn(p.x, p.y, p.z, rand(-1, 1), rand(1, 2), rand(-1, 1), 1.6, 0.08, 0.08, c, c, 10, 1, 1);
        }
        break;
      case 'shell':
        p.trailT = 0.05;
        if (hz) fx.lit.spawn(p.x - dx * 0.3, p.y, p.z - dz * 0.3, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.5, 0.12, 0.3, 0x2a282e, 0x121114, 0, 1);
        else fx.lit.spawn(p.x - dx * 0.3, p.y, p.z - dz * 0.3, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.35, 0.12, 0.26, 0xffffff, 0xfff0dc, 0, 2);
        break;
      case 'plasma':
        p.trailT = 0.04;
        if (hz) { fx.glow.spawn(p.x + rand(-0.2, 0.2), p.y + rand(-0.2, 0.2), p.z + rand(-0.2, 0.2), rand(-2, 2), rand(-1, 2), rand(-2, 2), 0.2, 0.2, 0.02, 0xffffff, p.color, 0, 0, 0, 2.2); }
        else { fx.glow.spawn(p.x + rand(-0.2, 0.2), p.y + rand(-0.2, 0.2), p.z + rand(-0.2, 0.2), 0, 0.4, 0, 0.22, 0.26, 0.03, p.color, p.color, 0, 0, 0, 1.6); if (Math.random() < 0.5) fx.lit.spawn(p.x, p.y - 0.2, p.z, 0, -0.5, 0, 0.8, 0.12, 0.06, 0xffc84a, 0xe89a1a, 9, 0, 1); }
        break;
      case 'flame':
        p.trailT = 0.1;
        if (hz) { if (Math.random() < 0.5) fx.lit.spawn(p.x, p.y + 0.3, p.z, rand(-0.5, 0.5), rand(1, 2.4), rand(-0.5, 0.5), 0.8, 0.2, 0.5, 0x1a181c, 0x0c0b0e, -0.4, 1); }
        else if (Math.random() < 0.4) fx.lit.spawn(p.x, p.y, p.z, rand(-1, 1), rand(0.5, 2), rand(-1, 1), 1.2, 0.07, 0.07, Math.random() < 0.5 ? 0xd8442f : 0x7fc24a, undefined, 10, 0.5, 1);
        break;
      default:
        if (p.team === 1 && !hz) { p.trailT = 0.09; fx.glow.spawn(p.x, p.y, p.z, rand(-0.4, 0.4), rand(0.2, 0.8), rand(-0.4, 0.4), 0.3, 0.12, 0.02, 0xffffff, p.color, 0, 0, 0, 1.6); }
        else if (hz && p.team === 1) { p.trailT = 0.07; fx.glow.spawn(p.x - dx * 0.3, p.y, p.z - dz * 0.3, 0, 0, 0, 0.12, 0.2, 0.04, p.color, 0x5a0a04, 0, 0, 0, 1.6); }
        else { const T = p.team === 0 && ((p.sp && MUN[p.sp] && [MUN[p.sp].t, 0.06]) || TRAILS[p.style]); if (T) { p.trailT = T[1]; trailBit(fx, T[0], p, dx, dz, hz, hz ? p.color : this._foodCol(p)); } else p.trailT = 5; }
    }
  }
  _foodCol(p) { const F = (p.sp && MUN[p.sp] && MUN[p.sp].f) || FOOD[p.style]; if (!F) return p.color; return Array.isArray(F[0]) ? F[0][(p.fs || 0) % F[0].length] : F[0]; }

  // cluster shells throw a ring of fragments where they burst
  _frag(p, on) {
    const n = p.frag, a0 = Math.random() * 6.283;
    // the fragments used to spawn inside whatever the shell hit and all eight struck it: 4.2x the listed damage on one target
    for (let i = 0; i < n; i++) this.spawn({ team: p.team, kind: 'bullet', skip: on || null, x: p.x, y: Math.max(1.1, p.y), z: p.z, ang: a0 + (i / n) * 6.283, speed: 24, life: 0.3, dmg: p.dmg * 0.4, color: p.color, wid: 0.14, len: 0.5, crit: p.crit, style: p.style });
    this.game.fx.ring(p.x, p.z, 0.4, 5.5, 0.3, p.color, 1.8, 0.4);
  }

  // splash weapons apply their riders to everything in the blast
  _aoeStatus(p) {
    const g = this.game;
    for (const e of g.enemyTargets) if (e.alive && e.def && Math.hypot(e.x - p.x, e.z - p.z) < p.aoe + (e.radius || 1)) { const d = p.dmg; this._status(p, e); p.dmg = d; }
  }
  _onKill(p, t) {
    const g = this.game;
    if (p.steal && g.player.alive) { const pl = g.player; pl.barrier = Math.max(pl.barrier || 0, 0) + p.steal; pl.jellyT = Math.max(pl.jellyT || 0, 6); g.fx.beam(t.x, 1.5, t.z, pl.x, 1.8, pl.z, 0xffd27a, 0.14, 0.25, 2); }
  }

  // status riders carried by a shot
  _status(p, t) {
    { // the player's species signatures, per hit
      const pl = this.game.player, sg = p.team === 0 && pl && pl.sg ? pl.sg : null;
      if (sg) {
        if (p.dmg0 === undefined) p.dmg0 = p.dmg;
        const mh = t.maxHp || (t.def && t.def.hp) || 0; let k = 1;
        const now = this.game.time || 0;
        if (sg.execute && mh && t.hp / mh < 0.3) { k *= 1 + 0.25 * sg.execute; pl.sigFire('execute', t.x, t.z, 0xff8a6a); }
        if (sg.back_row && Math.hypot(t.x - pl.x, t.z - pl.z) > 15) { k *= 1 + 0.12 * sg.back_row; pl.sigFire('back_row', t.x, t.z, 0x9ae8ff); }
        if (sg.shield_breaker && (t.isBoss || (t.def && (t.def.elite || t.def.boss)) || t.maxHp >= 350)) { k *= 1 + 0.15 * sg.shield_breaker; pl.sigFire('shield_breaker', t.x, t.z, 0xffd84a); }
        if (sg.armor_break && p.crit) { t.shredT = Math.max(t.shredT || 0, 2 + sg.armor_break); pl.sigFire('armor_break', t.x, t.z, 0xd8dce4); }
        if (sg.slow && Math.random() < 0.1 * sg.slow) { t.slowT = Math.max(t.slowT || 0, 1.5); pl.sigFire('slow', t.x, t.z, 0x7ad8ff); }
        if (sg.shakshuka_burn && now - (pl._shakAt ?? -9) > 1.2 && Math.random() < 0.1 * sg.shakshuka_burn) { pl._shakAt = now; this.game.zones.add({ x: t.x, z: t.z, r: 1.8, t: 3, type: 'burn', dmg: 18 }); pl.sigFire('shakshuka_burn', t.x, t.z, 0xff7a2a); }
        if (sg.pearl_stun) { pl.pearlN = (pl.pearlN || 0) + 1; if (pl.pearlN >= 12 - sg.pearl_stun * 2 && !t.isBoss && t.def && !t.static && now - (t._pearlAt ?? -9) > 3) { pl.pearlN = 0; t._pearlAt = now; t.stunT = Math.max(t.stunT || 0, 0.8); pl.sigFire('pearl_stun', t.x, t.z, 0xffffff); } }
        if (k !== 1) p.dmg = p.dmg0 * k;
      }
    }
    if (p.team === 0 && this.game.player && this.game.player.onHit) this.game.player.onHit(t, p.crit, false);
    if (p.slow) t.slowT = Math.max(t.slowT || 0, p.slow);
    if (p.shred) t.shredT = p.shred;
    if (p.weak) t.weakT = p.weak;
    if (p.lock && !t.isBoss) { t.lockT = p.lock; this.game.fx.ring(t.x, t.z, 1.4, 0.3, 0.25, 0xbfefff, 1.8, 2); }
    if (p.spread) t.sporeAt = this.game.time;
    if (p.dmg0 === undefined) p.dmg0 = p.dmg;
    if (p.combo) { if (this._comboT !== t) { if (this._comboT) this._comboT.comboN = 0; this._comboT = t; } t.comboN = Math.min(8, (t.comboN || 0) + 1); p.dmg = p.dmg0 * (1 + (t.comboN - 1) * 0.12); if (t.comboN >= 4) this.game.fx.sparks(t.x, 2, t.z, 2, 0xffe08a, 5 + t.comboN); }
    if (p.execute && t.maxHp && t.hp / t.maxHp < p.execute) { p.dmg = p.dmg0 * 2.5; this.game.fx.ring(t.x, t.z, 1.6, 0.2, 0.2, 0xff8a6a, 2, 1.6); }
    // role riders (damage only, no change to what a shot hits): ap = goes through plates, walls and screens; air = extra against flyers;
    // flank = extra from behind or the side; far = extra the further the target is from you
    if (p.ap) t.apT = (this.game.time || 0) + 0.15;
    if (p.air || p.flank || p.far) {
      const pl = this.game.player; let rk = 1;
      if (p.air && ((t.def && t.def.fly) || t.kind === 'gunship')) rk *= p.air;
      if (pl && (p.flank || p.far)) {
        const ddx = pl.x - t.x, ddz = pl.z - t.z, l = Math.hypot(ddx, ddz) || 1;
        if (p.far) rk *= 1 + Math.min(1, Math.max(0, (l - 14) / 16)) * (p.far - 1);
        if (p.flank) { const fa = t.heading !== undefined ? t.heading : t.aim; if (fa !== undefined && (Math.sin(fa) * ddx + Math.cos(fa) * ddz) / l < 0.3) { rk *= p.flank; if (!(t._flkT > this.game.time)) { t._flkT = (this.game.time || 0) + 0.5; this.game.fx.ring(t.x, t.z, 0.3, 1.3, 0.16, 0xffe08a, 1.6, 1.8); } } }
      }
      if (p._rkD !== undefined && p.dmg === p._rkD) p.dmg /= p._rk; // a piercing shot keeps its own damage between targets
      p.dmg *= rk; p._rk = rk; p._rkD = p.dmg;
    }
    if (p.stun && !t.isBoss && t.def && !t.static) { t.stunT = Math.max(t.stunT || 0, p.stun); this.game.fx.ring(t.x, t.z, 0.3, 1.6, 0.2, 0xffffff, 1.6, 1.4); }
  }

  _impact(p, target, dx, dz, ob) {
    const g = this.game;
    if (p.kind !== 'flame') { // what the shot hit decides the mess it makes
      const fx = g.fx, w0 = Math.min(1, (p.dmg || 10) / 90), mine = p.team === 0;
      if (target && fx.scar && (p.crit || (p.dmg || 0) >= (mine ? 18 : 12))) fx.scar(target, p.x, p.y, p.z); // the hit leaves a mark that stays
      if (target && fx.hitFrame && (w0 > 0.2 || (this._hfT || 0) < g.time)) { if (w0 <= 0.2) this._hfT = g.time + 0.07;
        fx.hitFrame(p.x, p.y + 0.1, p.z, 0.45 + w0 * 1.5, p.crit ? 0xfff0a0 : mine ? (this.food ? 0xffffff : p.color) : 0xff7a5a, p.crit ? 'burst' : this.food ? 'splat' : w0 > 0.3 ? 'burst' : 'slash', p.crit ? 0.11 : 0.08);
        if (mine && w0 > 0.55) fx.whiteFlash(0.05 + w0 * 0.07); if (w0 > 0.3) fx._L(p.x, p.y, p.z, this.food ? 0xfff0e0 : p.color, 0.5 + w0, 3 + w0 * 4, 0.12); }
      if (!target && !ob && g.world.splash && g.world.inside && !g.world.inside(p.x, p.z)) g.world.splash(p.x, p.z, 0.4 + w0);
      if (target) { if (mine || (this._spT || 0) < g.time) { if (!mine) this._spT = g.time + 0.15; speciesFx(fx, mine ? g.player.species : p.species, p.x, p.y, p.z, dx, dz, w0 > 0.3 ? 3 : 1, true); } }
      else if (ob) { if (mine && fx.feedback) fx.feedback('cover', ob, p, g); if (mine || Math.random() < 0.4) { fx.debris(p.x, p.y, p.z, 1 + Math.round(w0 * 3), ob.colors, 4); fx.dust(p.x, p.z, 1, 0.3, 1.4); } if (w0 > 0.25 || Math.random() < 0.25) fx.splat(p.x - dx * 0.4, p.z - dz * 0.4, 0.25 + w0 * 0.6, this.food ? this._foodCol(p) : undefined); }
      else if (mine || Math.random() < 0.4) { fx.splat(p.x, p.z, 0.25 + w0 * 0.7, this.food ? this._foodCol(p) : undefined); fx.dust(p.x, p.z, 1 + Math.round(w0 * 3), 0.3, 1.6); }
    }
    if (p.team === 0 && p.kind !== 'flame') { // shots land with weight: a ring for the heavy ones (light, fast fire only now and then), a shove, a jolt
      const wgt = Math.min(1, (p.dmg || 10) / 90);
      if (wgt > 0.24 || (this._ringT || 0) < g.time) { if (wgt <= 0.24) this._ringT = g.time + 0.22; g.fx.ring(p.x, p.z, 0.15, 0.7 + (p.wid || 0.2) * 2.2 + wgt, 0.2, this.food ? 0xffffff : p.color, wgt > 0.24 ? 1.6 : 1.1, Math.max(0.1, p.y - 0.4)); }
      if (target && target.knock) target.knock(dx * (0.8 + wgt * 4), dz * (0.8 + wgt * 4));
      if (wgt > 0.3) { g.fx.shake(0.04 + wgt * 0.1); g.fx.dust(p.x, p.z, 2 + Math.round(wgt * 4), 0.4, 2.5); }
      if (wgt > 0.45) g.hitstop(0.018 + wgt * 0.02);
    }
    if (this.food && g.audio.ctx && g.audio.vol > 0 && (this._sfxT || 0) < g.time) { this._sfxT = g.time + 0.08; g.audio.tone('sine', 300 + rand(220), 110, 0.07, 0.04); g.audio.noise(0.06, 0.03, { type: 'lowpass', f0: 900, f1: 300 }); } // a soft splat
    if (p.style) wfx(p.style, 'impact', g, p); if (p.zone) g.zones.add({ ...p.zone, x: p.x, z: p.z }); if (p.frag) this._frag(p, target); if (p.aoe && (p.weak || p.slow || p.shred || p.spread)) this._aoeStatus(p);
    if (p.aoe) g.explode(p.x, p.z, p.aoe, p.dmg, p.team, { y: p.y, color: p.color, crit: p.crit, gy: target && target.gy !== undefined ? target.gy : g.levelAt ? g.levelAt(p.x, p.z, false, { gy: p.gy || 0 }) : 0 });
    else {
      if (target) this._status(p, target);
      if (target) g.damage(target, p.dmg, { x: p.x, z: p.z, y: p.y, crit: p.crit, dx, dz, kind: p.kind });
      if (target && !target.alive) this._onKill(p, target);
      g.fx.sparks(p.x, p.y, p.z, target ? 4 : 3, p.color, 7, -dx, -dz);
    }
  }

  _draw() {
    const m = this.mesh.instanceMatrix.array, col = this.mesh.instanceColor.array, fx = this.game.fx;
    const list = this.list;
    const n = Math.min(list.length, this.max);
    for (let i = 0; i < n; i++) {
      const p = list[i];
      let w = p.wid, l = p.len, h = p.wid;
      _c.set(p.color);
      let k = p.k;
      if (p.kind === 'flame') {
        const t = 1 - p.life / p.life0;
        w = l = h = 0.3 + t * 1.1;
        _c.set(0xffe9a0).lerp(_c2.set(p.color), Math.min(1, t * 1.6));
        if (t > 0.6) _c.lerp(_c2.set(0x7a1a10), (t - 0.6) / 0.4);
        k = 2.2 - t * 1.2;
      } else if (p.kind === 'plasma') { const s = 1 + Math.sin(p.age * 30) * 0.15; w *= s; l *= s; h *= s; }
      let ang = p.ang;
      const MU = p.sp ? MUN[p.sp] : null; // a species munition overrides the weapon's own flight shape
      if (!this.food && MU && p.kind !== 'flame' && p.kind !== 'laser') { const W = MU.w; h = w * W[0] * (W[2] || 1); w *= W[0]; l *= W[1]; if (W[3]) ang = p.ang + p.age * W[3]; _c.lerp(_c2.set(MU.c), 0.55); }
      else if (!this.food && p.kind === 'bullet') { const W = WAR[p.style]; if (W) { h = w * W[0] * (W[2] || 1); w *= W[0]; l *= W[1]; if (W[3]) ang = p.ang + p.age * W[3]; } }
      if (this.food) {
        k = 1;
        if (p.kind !== 'flame') {
          const F = (MU && MU.f) || FOOD[p.style] || (p.team === 1 ? THROWN : null);
          if (p.fs === undefined) p.fs = (Math.random() * 8) | 0;
          const base = Math.max(0.24, p.wid * 1.3);
          if (F) { _c.set(Array.isArray(F[0]) ? F[0][p.fs % F[0].length] : F[0]); w = h = base * (F[1] || 1); l = w * (F[2] || 1); if (!F[2]) ang = p.ang + p.age * 9 + p.fs; }
          else { w = h = base; l = base * 1.2; }
          if (!F || !F[2]) h *= 0.9 + 0.1 * Math.sin(p.age * 14 + p.fs); // a little wobble
          if (p.kind === 'plasma') { const s2 = 1 + Math.sin(p.age * 12) * 0.12; w *= 1.5 * s2; h *= 1.5 / s2; l *= 1.5 * s2; }
        } else _c.lerp(_c2.set(0xff7a3a), 0.3);
      }
      if (p.kind !== 'flame' && !p.turn && p.speed > 24 && fx.streak) { // a tapered ribbon behind anything fast
        const grow = Math.min(1, p.age * 7), sl = Math.min(3.4, p.speed * 0.05) * grow, hy = p.y + (p.kind === 'bullet' ? 0.2 : 0.65) * Math.sin(Math.PI * Math.min(1, p.age / (p.life0 || 1))) * (this.food ? 1.5 : 1);
        if (this.food) fx.streak(p.x, hy - 0.02, p.z, p.ang, sl * 0.7, Math.max(0.16, p.wid * 1.5), 0xffffff, 1); // a ribbon of icing
        else { fx.streak(p.x, hy - 0.02, p.z, p.ang, sl * (p.kind === 'plasma' ? 0.8 : 1.15), Math.max(0.12, p.wid * (p.kind === 'plasma' ? 2.4 : 1.7)), p.color, 1.5); fx.streak(p.x, hy, p.z, p.ang, sl * 0.6, Math.max(0.05, p.wid * 0.7), 0xffffff, 2.2);
          if (p.speed > 58 && ((p.hzN = (p.hzN || 0) + 1) & 7) === 1) fx._haze(p.x, p.y, p.z, 0.2, 1.1, 0.22); }
      }
      const s = Math.sin(ang), c = Math.cos(ang);
      const o = i * 16;
      m[o] = c * w; m[o + 1] = 0; m[o + 2] = -s * w; m[o + 3] = 0;
      m[o + 4] = 0; m[o + 5] = h; m[o + 6] = 0; m[o + 7] = 0;
      m[o + 8] = s * l; m[o + 9] = 0; m[o + 10] = c * l; m[o + 11] = 0;
      // a shallow arc: thrown things rise and fall (visual only, hits are unchanged)
      const arc = p.kind === 'flame' ? 0 : Math.sin(Math.PI * Math.min(1, p.age / (p.life0 || 1))) * (p.kind === 'bullet' ? 0.2 : 0.65) * (this.food ? 1.5 : 1);
      m[o + 12] = p.x; m[o + 13] = p.y + arc; m[o + 14] = p.z; m[o + 15] = 1;
      { const sm = this.shadow.instanceMatrix.array, sw = p.kind === 'flame' ? 0.001 : Math.max(0.24, w * 1.25); sm.fill(0, o, o + 16); sm[o] = sw; sm[o + 5] = 1; sm[o + 10] = sw; sm[o + 12] = p.x; sm[o + 13] = 0.06 + (this.game.world.heightAt ? this.game.world.heightAt(p.x, p.z, p.gy || 0) : 0); sm[o + 14] = p.z; sm[o + 15] = 1; }
      col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k;
    }
    this.mesh.count = n;
    this.shadow.count = n; this.shadow.instanceMatrix.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }

  clear() { this.list.length = 0; for (const L of this.lobs) L.mesh.visible = false; this.lobs.length = 0; this.mesh.count = 0; this.shadow.count = 0; }
}

// Coins (cozy) / scrap (horror) that fly out of wrecks and magnetise to the player.
export class Pickups {
  constructor(game, horror) {
    this.game = game; this.list = []; this.max = 260;
    const geo = horror ? new THREE.CylinderGeometry(0.24, 0.24, 0.12, 6) : new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10);
    geo.rotateX(Math.PI / 2);
    const mat = toonMat({ vertexColors: false, color: horror ? 0x9fb0a8 : 0xffd040, emissive: horror ? 0x103020 : 0x402800 });
    const mesh = (this.mesh = new THREE.InstancedMesh(geo, mat, this.max));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = true;
    game.scene.add(mesh);
    this.t = 0;
  }
  drop(x, z, value) {
    let left = Math.round(value);
    while (left > 0 && this.list.length < this.max) {
      const v = Math.min(left, left > 30 ? 10 : left > 12 ? 5 : 2);
      left -= v;
      const a = rand(6.283), sp = rand(2, 7);
      this.list.push({ x, y: 1.2 + (this.game.fx.groundY ? this.game.fx.groundY(x, z) : 0), z, vx: Math.cos(a) * sp, vy: rand(5, 10), vz: Math.sin(a) * sp, v, age: 0, ph: rand(6) });
    }
  }
  update(dt) {
    this.t += dt;
    const g = this.game, pl = g.player;
    const m = this.mesh.instanceMatrix.array;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      c.age += dt;
      const dx = pl.x - c.x, dz = pl.z - c.z, d = Math.hypot(dx, dz);
      if (c.age > 0.5 && pl.alive && (d < pl.stats.pickup || g.state === 'won')) {
        const sp = Math.min(34, 10 + c.age * 22);
        c.x += (dx / (d || 1)) * sp * dt; c.z += (dz / (d || 1)) * sp * dt; c.y += (1.3 + (pl.gy || 0) - c.y) * Math.min(1, dt * 8);
        if (d < 1.3) {
          g.collectScrap(c.v, c.x, c.z);
          this.list[i] = this.list[this.list.length - 1]; this.list.pop();
          continue;
        }
      } else {
        c.vy -= 24 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        { const fl = 0.3 + (g.world.heightAt ? g.world.heightAt(c.x, c.z, c.y) : 0); if (c.y < fl) { c.y = fl; c.vy = Math.abs(c.vy) * 0.4; c.vx *= 0.6; c.vz *= 0.6; } }
        const lim = g.world.half - 1;
        c.x = clamp(c.x, -lim, lim); c.z = clamp(c.z, -lim, lim);
      }
    }
    const n = this.list.length;
    for (let i = 0; i < n; i++) {
      const c = this.list[i];
      const a = this.t * 5 + c.ph, s = Math.sin(a), co = Math.cos(a);
      const o = i * 16;
      m[o] = co; m[o + 1] = 0; m[o + 2] = -s; m[o + 3] = 0;
      m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0;
      m[o + 8] = s; m[o + 9] = 0; m[o + 10] = co; m[o + 11] = 0;
      m[o + 12] = c.x; m[o + 13] = c.y + Math.sin(a * 0.7) * 0.06; m[o + 14] = c.z; m[o + 15] = 1;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
