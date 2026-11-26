// Projectiles, lobbed shells, and scrap pickups.
import * as THREE from 'three';
import { toonMat } from '../gfx/build.js';
import { rand, angDiff, clamp } from '../core/util.js';
import { wfx } from './weaponfx.js';

const _c = new THREE.Color();
const _c2 = new THREE.Color();

export class Projectiles {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.max = 800;
    const mat = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false });
    const mesh = (this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, this.max));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, _c.set(0xffffff));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.layers.set(1); mesh.count = 0;
    game.scene.add(mesh);
    // lobbed shells
    this.lobs = [];
    this.lobPool = [];
    const geo = new THREE.IcosahedronGeometry(0.34, 0);
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(geo, toonMat({ vertexColors: false, color: game.horror ? 0x2a2a30 : 0x9a5a34 }));
      m.visible = false; m.castShadow = true;
      game.scene.add(m);
      this.lobPool.push(m);
    }
  }

  spawn(o) {
    if (this.list.length >= this.max) return null;
    const p = {
      kind: 'bullet', team: 0, x: 0, y: 1.6, z: 0, ang: 0, speed: 40, life: 1, dmg: 10, r: 0.2, aoe: 0,
      color: 0xffd36b, k: 2.4, wid: 0.14, len: 0.9, pierce: false, target: null, turn: 0, crit: false, hitSet: null, trailT: 0, age: 0,
      ...o,
    };
    p.vx = Math.sin(p.ang) * p.speed; p.vz = Math.cos(p.ang) * p.speed;
    p.life0 = p.life;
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
      if (p.life <= 0) {
        if (!p.dead && p.aoe && p.kind !== 'flame') { if (p.style) wfx(p.style, 'impact', g, p); g.explode(p.x, p.z, p.aoe, p.dmg, p.team, { y: p.y, color: p.color, crit: p.crit }); }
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
      const od = world.rayHit(p.x, p.z, dx, dz, step);
      if (od < step) { hitT = od; hitOb = world.ray.ob; }
      const targets = p.team === 0 ? g.enemyTargets : g.allyTargets;
      const pr = p.kind === 'flame' ? 0.3 + (1 - p.life / p.life0) * 0.9 : p.r;
      for (let j = 0; j < targets.length; j++) {
        const t = targets[j];
        if (!t.alive || t.untargetable || (p.hitSet && p.hitSet.has(t))) continue;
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
          g.damage(hitTarget, p.dmg, { x: p.x, z: p.z, y: p.y, crit: p.crit, dx, dz, kind: p.kind });
          if (p.limited && --p.pierceLeft < 0) { list[i] = list[list.length - 1]; list.pop(); continue; }
          p.x += dx * (step - hitT); p.z += dz * (step - hitT);
        } else {
          this._impact(p, hitTarget, dx, dz);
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
        if (p.kind !== 'flame') this._impact(p, null, dx, dz);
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
        g.explode(L.x1, L.z1, L.aoe, L.dmg, L.team, { color: L.color, big: true });
        this.lobs.splice(i, 1);
      }
    }
    this._draw();
  }

  // Projectile trails: each layer has its own vocabulary.
  _trail(p, dx, dz, dt) {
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
        else p.trailT = 5;
    }
  }

  _impact(p, target, dx, dz) {
    const g = this.game;
    if (p.style) wfx(p.style, 'impact', g, p);
    if (p.aoe) g.explode(p.x, p.z, p.aoe, p.dmg, p.team, { y: p.y, color: p.color, crit: p.crit });
    else {
      if (target) g.damage(target, p.dmg, { x: p.x, z: p.z, y: p.y, crit: p.crit, dx, dz, kind: p.kind });
      g.fx.sparks(p.x, p.y, p.z, target ? 4 : 3, p.color, 7, -dx, -dz);
    }
  }

  _draw() {
    const m = this.mesh.instanceMatrix.array, col = this.mesh.instanceColor.array;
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
      const s = Math.sin(p.ang), c = Math.cos(p.ang);
      const o = i * 16;
      m[o] = c * w; m[o + 1] = 0; m[o + 2] = -s * w; m[o + 3] = 0;
      m[o + 4] = 0; m[o + 5] = h; m[o + 6] = 0; m[o + 7] = 0;
      m[o + 8] = s * l; m[o + 9] = 0; m[o + 10] = c * l; m[o + 11] = 0;
      m[o + 12] = p.x; m[o + 13] = p.y; m[o + 14] = p.z; m[o + 15] = 1;
      col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }

  clear() { this.list.length = 0; for (const L of this.lobs) L.mesh.visible = false; this.lobs.length = 0; this.mesh.count = 0; }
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
      this.list.push({ x, y: 1.2, z, vx: Math.cos(a) * sp, vy: rand(5, 10), vz: Math.sin(a) * sp, v, age: 0, ph: rand(6) });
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
        c.x += (dx / (d || 1)) * sp * dt; c.z += (dz / (d || 1)) * sp * dt; c.y += (1.3 - c.y) * Math.min(1, dt * 8);
        if (d < 1.3) {
          g.collectScrap(c.v, c.x, c.z);
          this.list[i] = this.list[this.list.length - 1]; this.list.pop();
          continue;
        }
      } else {
        c.vy -= 24 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        if (c.y < 0.3) { c.y = 0.3; c.vy = Math.abs(c.vy) * 0.4; c.vx *= 0.6; c.vz *= 0.6; }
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
