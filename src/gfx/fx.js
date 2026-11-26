import { TUNE } from '../core/tune.js';
// Effects: instanced cube particles (lit + emissive), fireballs, ground rings,
// beams, pooled point lights, scorch decals, screen shake.
import * as THREE from 'three';
import { toonMat } from './build.js';
import { rand, clamp } from '../core/util.js';

const _c = new THREE.Color();
const _v = new THREE.Vector3();
const CONFETTI = [0xe0527a, 0xf2c14e, 0x4fb3bf, 0x8fc9a8, 0xfaf3e4, 0xf48ab0, 0x9a6ad0];
const SPLATS = [0xd8442f, 0xf2c14e, 0xfff4dc, 0x8a48b0, 0xf48ab0, 0x7fc24a];

class PSys {
  constructor(scene, max, glow) {
    this.max = max; this.n = 0; this.glow = glow;
    const f = (k = 1) => new Float32Array(max * k);
    this.p = f(3); this.v = f(3); this.life = f(); this.maxLife = f();
    this.s0 = f(); this.s1 = f(); this.c0 = f(3); this.c1 = f(3);
    this.grav = f(); this.drag = f(); this.rot = f(); this.rotV = f(); this.bounce = new Uint8Array(max);
    const mat = glow
      ? new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false })
      : toonMat({ vertexColors: false });
    const mesh = (this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, max));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, _c.set(0xffffff));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    if (glow) mesh.layers.set(1);
    else { mesh.castShadow = false; mesh.receiveShadow = false; }
    scene.add(mesh);
  }

  spawn(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, grav = 0, drag = 0, bounce = 0, k = 1) {
    if (this.n >= this.max) return;
    const i = this.n++;
    const i3 = i * 3;
    this.p[i3] = x; this.p[i3 + 1] = y; this.p[i3 + 2] = z;
    this.v[i3] = vx; this.v[i3 + 1] = vy; this.v[i3 + 2] = vz;
    this.life[i] = life; this.maxLife[i] = life; this.s0[i] = s0; this.s1[i] = s1;
    _c.set(c0); this.c0[i3] = _c.r * k; this.c0[i3 + 1] = _c.g * k; this.c0[i3 + 2] = _c.b * k;
    _c.set(c1 ?? c0); this.c1[i3] = _c.r * k; this.c1[i3 + 1] = _c.g * k; this.c1[i3 + 2] = _c.b * k;
    this.grav[i] = grav; this.drag[i] = drag; this.bounce[i] = bounce;
    this.rot[i] = Math.random() * 6.28; this.rotV[i] = (Math.random() - 0.5) * 8;
  }

  update(dt) {
    const { p, v, life, maxLife, s0, s1, c0, c1, grav, drag, rot, rotV, bounce } = this;
    const m = this.mesh.instanceMatrix.array, col = this.mesh.instanceColor.array;
    let i = 0;
    while (i < this.n) {
      life[i] -= dt;
      if (life[i] <= 0) {
        const j = --this.n;
        if (i !== j) {
          const i3 = i * 3, j3 = j * 3;
          for (let k = 0; k < 3; k++) { p[i3 + k] = p[j3 + k]; v[i3 + k] = v[j3 + k]; c0[i3 + k] = c0[j3 + k]; c1[i3 + k] = c1[j3 + k]; }
          life[i] = life[j]; maxLife[i] = maxLife[j]; s0[i] = s0[j]; s1[i] = s1[j];
          grav[i] = grav[j]; drag[i] = drag[j]; rot[i] = rot[j]; rotV[i] = rotV[j]; bounce[i] = bounce[j];
        }
        continue;
      }
      const i3 = i * 3;
      v[i3 + 1] -= grav[i] * dt;
      if (drag[i]) { const d = Math.max(0, 1 - drag[i] * dt); v[i3] *= d; v[i3 + 1] *= d; v[i3 + 2] *= d; }
      p[i3] += v[i3] * dt; p[i3 + 1] += v[i3 + 1] * dt; p[i3 + 2] += v[i3 + 2] * dt;
      if (bounce[i] && p[i3 + 1] < 0.08) {
        p[i3 + 1] = 0.08; v[i3 + 1] = Math.abs(v[i3 + 1]) * 0.35; v[i3] *= 0.6; v[i3 + 2] *= 0.6; rotV[i] *= 0.5;
      }
      rot[i] += rotV[i] * dt;
      const t = 1 - life[i] / maxLife[i];
      const s = (s0[i] + (s1[i] - s0[i]) * t) * Math.min(1, (1 - t) * 4);
      const cs = Math.cos(rot[i]) * s, sn = Math.sin(rot[i]) * s;
      const o = i * 16;
      m[o] = cs; m[o + 1] = 0; m[o + 2] = -sn; m[o + 3] = 0;
      m[o + 4] = 0; m[o + 5] = s; m[o + 6] = 0; m[o + 7] = 0;
      m[o + 8] = sn; m[o + 9] = 0; m[o + 10] = cs; m[o + 11] = 0;
      m[o + 12] = p[i3]; m[o + 13] = p[i3 + 1]; m[o + 14] = p[i3 + 2]; m[o + 15] = 1;
      col[i3] = c0[i3] + (c1[i3] - c0[i3]) * t;
      col[i3 + 1] = c0[i3 + 1] + (c1[i3 + 1] - c0[i3 + 1]) * t;
      col[i3 + 2] = c0[i3 + 2] + (c1[i3 + 2] - c0[i3 + 2]) * t;
      i++;
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
  clear() { this.n = 0; this.mesh.count = 0; }
}

const glowMat = (color, k = 1) => {
  const m = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false });
  m.color.set(color).multiplyScalar(k);
  return m;
};

export class Fx {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.horror = !!opts.horror;
    this.fires = [];
    this.lit = new PSys(scene, opts.maxLit || 1900, false);
    this.glow = new PSys(scene, opts.maxGlow || 1500, true);
    this.trauma = 0;
    this.shakeX = 0; this.shakeY = 0;
    this.smokeColor = 0x6a6570; this.dustColor = 0xb8a890;
    this.fireColors = [0xfff3b0, 0xffb347, 0xff5a1f];

    // fireballs
    this.balls = [];
    const ballGeo = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(ballGeo, glowMat(0xffffff));
      mesh.visible = false; mesh.layers.set(1); mesh.frustumCulled = false;
      scene.add(mesh);
      this.balls.push({ mesh, t: 0, T: 0, r: 1, c0: new THREE.Color(), c1: new THREE.Color(), k: 1 });
    }
    // rings
    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.9, 1, 36);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 40; i++) {
      const mesh = new THREE.Mesh(ringGeo, glowMat(0xffffff));
      mesh.visible = false; mesh.layers.set(1); mesh.frustumCulled = false;
      scene.add(mesh);
      this.rings.push({ mesh, t: 0, T: 0, r0: 0, r1: 1, k: 1, color: new THREE.Color(), fade: true, live: false });
    }
    // beams
    this.beams = [];
    const beamGeo = new THREE.BoxGeometry(1, 1, 1);
    beamGeo.translate(0, 0, 0.5);
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(beamGeo, glowMat(0xffffff));
      mesh.visible = false; mesh.layers.set(1); mesh.frustumCulled = false;
      scene.add(mesh);
      this.beams.push({ mesh, t: 0, T: 0, w: 0.1, held: false, live: false });
    }
    // lights
    this.lights = [];
    for (let i = 0; i < 5; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 20, 1.6);
      scene.add(l);
      this.lights.push({ l, t: 0, T: 0, i0: 0 });
    }
    // two lights that sit on whatever is burning and flicker
    this.fireLights = [0, 1].map(() => { const l = new THREE.PointLight(0xff7a2a, 0, 16, 1.6); scene.add(l); return l; });
    // scorch decals
    const dgeo = new THREE.CircleGeometry(1, 10);
    dgeo.rotateX(-Math.PI / 2);
    const dmat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false });
    this.decals = new THREE.InstancedMesh(dgeo, dmat, 70);
    this.decals.layers.set(1); this.decals.frustumCulled = false; this.decals.count = 0;
    this.decalI = 0;
    this.decals.setColorAt(0, _c.set(0x08060a));
    scene.add(this.decals);
    this._dm = new THREE.Matrix4();
  }

  // ---------- primitives ----------
  ball(x, y, z, r, T, c0 = 0xfff3b0, c1 = 0xff5a1f, k = 2.2) {
    const b = this.balls.find((q) => !q.mesh.visible) || this.balls[0];
    b.mesh.visible = true; b.mesh.position.set(x, y, z); b.t = 0; b.T = T; b.r = r; b.c0.set(c0); b.c1.set(c1); b.k = k;
    b.mesh.rotation.set(rand(6), rand(6), 0);
  }
  ring(x, z, r0, r1, T, color = 0xffffff, k = 1.6, y = 0.07, fade = true) {
    const g = this.rings.find((q) => !q.live) || this.rings[0];
    g.live = true; g.mesh.visible = true; g.mesh.position.set(x, y, z); g.t = 0; g.T = T; g.r0 = r0; g.r1 = r1; g.k = k; g.color.set(color); g.fade = fade;
    g.mesh.scale.setScalar(Math.max(0.01, r0));
    return g;
  }
  // Danger marker: static outer ring + closing inner ring.
  telegraph(x, z, r, T, color = 0xff4030) {
    this.ring(x, z, r, r, T, color, 1.5, 0.08, false);
    this.ring(x, z, 0.05, r, T, color, 2.2, 0.09, false);
  }
  beam(ax, ay, az, bx, by, bz, color, w = 0.12, T = 0.12, k = 2.6) {
    const b = this.beams.find((q) => !q.live) || this.beams[0];
    b.live = true; b.held = false; b.t = 0; b.T = T; b.w = w;
    b.mesh.material.color.set(color).multiplyScalar(k);
    this._setBeam(b, ax, ay, az, bx, by, bz, w);
    return b;
  }
  holdBeam(color, k = 2.6) {
    const b = this.beams.find((q) => !q.live) || this.beams[0];
    b.live = true; b.held = true; b.mesh.material.color.set(color).multiplyScalar(k);
    b.mesh.visible = false;
    b.set = (ax, ay, az, bx, by, bz, w) => this._setBeam(b, ax, ay, az, bx, by, bz, w);
    b.release = () => { b.live = false; b.held = false; b.mesh.visible = false; };
    return b;
  }
  _setBeam(b, ax, ay, az, bx, by, bz, w) {
    const m = b.mesh;
    m.visible = true;
    m.position.set(ax, ay, az);
    _v.set(bx, by, bz);
    m.lookAt(_v);
    m.scale.set(w, w, Math.max(0.01, Math.hypot(bx - ax, by - ay, bz - az)));
  }
  light(x, y, z, color, intensity = 30, T = 0.12) {
    let s = this.lights[0];
    for (const q of this.lights) { if (q.t >= q.T) { s = q; break; } if (q.T - q.t < s.T - s.t) s = q; }
    s.l.position.set(x, y, z); s.l.color.set(color); s.l.intensity = intensity; s.i0 = intensity; s.t = 0; s.T = T;
  }
  decal(x, z, r, color) {
    const i = this.decalI++ % 70;
    this.decals.setColorAt(i, _c.set(color ?? (this.horror ? 0x08060a : SPLATS[i % SPLATS.length])));
    this.decals.instanceColor.needsUpdate = true;
    this._dm.makeScale(r, 1, r).setPosition(x, 0.035 + (i % 7) * 0.002, z);
    this.decals.setMatrixAt(i, this._dm);
    this.decals.count = Math.min(70, Math.max(this.decals.count, i + 1));
    this.decals.instanceMatrix.needsUpdate = true;
  }
  shake(a) { this.trauma = Math.min(1, this.trauma + a * TUNE.shake); }

  // ---------- composite effects (two vocabularies: cozy / horror) ----------
  muzzle(x, y, z, ang, color, size = 1) {
    const dx = Math.sin(ang), dz = Math.cos(ang);
    if (this.horror) {
      for (let i = 0; i < 6; i++) {
        const sp = rand(6, 18) * size;
        this.glow.spawn(x + dx * 0.15, y, z + dz * 0.15, dx * sp + rand(-2.5, 2.5), rand(-1, 2), dz * sp + rand(-2.5, 2.5), rand(0.03, 0.08), 0.4 * size, 0.06, 0xffffff, 0xff7a1a, 0, 0, 0, 2.8);
      }
      this.lit.spawn(x + dx * 0.4, y, z + dz * 0.4, dx * 2 + rand(-0.5, 0.5), rand(0.6, 1.4), dz * 2 + rand(-0.5, 0.5), rand(0.3, 0.5), 0.14 * size, 0.4 * size, 0x2a282e, 0x18161a, -0.3, 1.5);
      this.light(x + dx * 0.5, y + 0.3, z + dz * 0.5, 0xffb060, 7 * size, 0.06);
    } else {
      for (let i = 0; i < 3; i++) {
        const sp = rand(3, 8) * size;
        this.glow.spawn(x + dx * 0.15, y, z + dz * 0.15, dx * sp + rand(-1.5, 1.5), rand(-0.5, 1.5), dz * sp + rand(-1.5, 1.5), rand(0.06, 0.12), 0.32 * size, 0.1, 0xffffff, color, 0, 0, 0, 1.9);
      }
      this.lit.spawn(x + dx * 0.3, y, z + dz * 0.3, dx * 1.5, rand(0.4, 1), dz * 1.5, rand(0.2, 0.35), 0.16 * size, 0.34 * size, 0xfffaf0, 0xfff0dc, -0.2, 2);
      if (Math.random() < 0.6) this._confetti(x + dx * 0.3, y, z + dz * 0.3, 1, 3, dx * 3, dz * 3);
      this.light(x + dx * 0.5, y + 0.3, z + dz * 0.5, color, 3.5 * size, 0.08);
    }
  }
  casing(x, y, z, ang) {
    const dx = Math.cos(ang), dz = -Math.sin(ang);
    const c = this.horror ? 0xb8862a : 0x6a4a34;
    this.lit.spawn(x, y, z, dx * rand(2, 4), rand(3, 5), dz * rand(2, 4), 0.9, 0.09, 0.09, c, c, 18, 0, 1);
  }
  _confetti(x, y, z, n, speed = 6, bx = 0, bz = 0) {
    for (let i = 0; i < n; i++) {
      const a = rand(6.28), sp = rand(0.2, 1) * speed;
      const c = CONFETTI[(Math.random() * CONFETTI.length) | 0];
      this.lit.spawn(x, y, z, Math.cos(a) * sp + bx, rand(3, 8), Math.sin(a) * sp + bz, rand(1.6, 3.2), rand(0.08, 0.14), 0.08, c, c, 12, 1.2, 1);
    }
  }
  _stars(x, y, z, n, spread = 1.2) {
    for (let i = 0; i < n; i++) this.glow.spawn(x + rand(-spread, spread), y + rand(-0.3, spread), z + rand(-spread, spread), rand(-0.6, 0.6), rand(0.6, 1.8), rand(-0.6, 0.6), rand(0.35, 0.8), rand(0.1, 0.18), 0.02, 0xffffff, [0xffe37a, 0xff9ad0, 0x9ae8ff][i % 3], -0.3, 0.6, 0, 1.9);
  }
  sparks(x, y, z, n = 6, color = 0xffd27a, speed = 9, dirx = 0, dirz = 0) {
    if (this.horror) {
      for (let i = 0; i < n + 2; i++) {
        this.glow.spawn(x, y, z, dirx * speed * 0.5 + rand(-1, 1) * speed, rand(0.2, 1) * speed * 0.8, dirz * speed * 0.5 + rand(-1, 1) * speed,
          rand(0.2, 0.5), rand(0.06, 0.12), 0.02, 0xffffff, i % 3 ? 0xff7a1a : color, 20, 1.2, 1, 2.6);
      }
      if (Math.random() < 0.5) this.lit.spawn(x, y, z, rand(-4, 4), rand(2, 6), rand(-4, 4), rand(0.6, 1.1), 0.1, 0.08, 0x1c1c20, 0x1c1c20, 22, 0.2, 1);
    } else {
      for (let i = 0; i < n; i++) {
        this.glow.spawn(x, y, z, dirx * speed * 0.3 + rand(-1, 1) * speed * 0.5, rand(0.3, 1) * speed * 0.5, dirz * speed * 0.3 + rand(-1, 1) * speed * 0.5,
          rand(0.25, 0.55), rand(0.08, 0.14), 0.03, 0xffffff, i % 2 ? color : 0xffc0e0, 4, 2.5, 0, 1.8);
      }
      if (Math.random() < 0.35) this._confetti(x, y, z, 1, 4);
    }
  }
  smoke(x, y, z, n = 4, size = 0.6, color) {
    if (this.horror) {
      for (let i = 0; i < n; i++) {
        const c = color ?? (Math.random() < 0.6 ? 0x1e1c22 : this.smokeColor);
        this.lit.spawn(x + rand(-0.3, 0.3) * size, y + rand(0.3) * size, z + rand(-0.3, 0.3) * size, rand(-1.2, 0.4), rand(1.2, 3), rand(-0.8, 0.8),
          rand(0.9, 1.7), size * rand(0.3, 0.5), size * rand(0.7, 1.15), c, 0x0c0b0e, -0.5, 1.2);
      }
    } else {
      for (let i = 0; i < n; i++) {
        const c = color ?? 0xfffaf2;
        this.lit.spawn(x + rand(-0.3, 0.3) * size, y + rand(0.3) * size, z + rand(-0.3, 0.3) * size, rand(-0.6, 0.6), rand(1.4, 2.6), rand(-0.6, 0.6),
          rand(0.4, 0.8), size * rand(0.3, 0.5), size * rand(0.7, 1.1), c, 0xffe8f0, -0.8, 2.2);
      }
    }
  }
  dust(x, z, n = 4, size = 0.4, spread = 2.2) {
    for (let i = 0; i < n; i++) {
      const a = rand(6.28);
      this.lit.spawn(x, 0.12, z, Math.cos(a) * rand(0.5, spread), rand(0.4, 1.3), Math.sin(a) * rand(0.5, spread),
        rand(0.3, 0.6), size * rand(0.4, 0.7), size * rand(0.8, 1.3), this.dustColor, this.dustColor, 0, 3);
    }
    if (!this.horror && n > 6) this._stars(x, 0.4, z, 3, spread * 0.5);
  }
  debris(x, y, z, n = 8, colors = [0x4a5160, 0x9aa3b2], speed = 9) {
    for (let i = 0; i < n; i++) {
      const a = rand(6.28), sp = rand(0.3, 1) * speed;
      const c = colors[(Math.random() * colors.length) | 0];
      this.lit.spawn(x, y, z, Math.cos(a) * sp, rand(4, 11), Math.sin(a) * sp, this.horror ? rand(2.5, 5) : rand(0.9, 1.6), rand(0.12, 0.3), rand(0.1, 0.24), c, this.horror ? 0x141416 : c, 22, 0.2, 1);
    }
    if (this.horror) for (let i = 0; i < n * 0.6; i++) { const a = rand(6.28), sp = rand(0.3, 1) * speed; this.glow.spawn(x, y, z, Math.cos(a) * sp, rand(4, 10), Math.sin(a) * sp, rand(0.8, 1.8), 0.1, 0.03, 0xffc060, 0xff3a10, 18, 0.3, 1, 2.2); }
    else this._confetti(x, y, z, Math.round(n * 0.8), speed * 0.7);
  }
  fire(x, y, z, n = 3, size = 0.5) {
    const [c0, c1, c2] = this.fireColors;
    for (let i = 0; i < n; i++) {
      this.glow.spawn(x + rand(-0.2, 0.2), y, z + rand(-0.2, 0.2), rand(-0.6, 0.6), rand(1.5, 3.5), rand(-0.6, 0.6), rand(0.25, 0.5), size * rand(0.5, 1), 0.05, c1, c2, 0, 1, 0, 1.9);
    }
    if (this.horror && Math.random() < 0.3) this.glow.spawn(x, y + 0.3, z, rand(-1.5, 1.5), rand(2, 5), rand(-1.5, 1.5), rand(0.8, 1.6), 0.07, 0.02, c0, c2, -0.5, 0.4, 0, 2.2);
  }
  explosion(x, y, z, r = 2, opts = {}) {
    const [c0, c1, c2] = opts.colors || this.fireColors;
    if (this.horror) {
      this.ball(x, y, z, r * 0.66, 0.2, 0xffffff, c1, 2.8);
      this.ball(x + rand(-0.3, 0.3) * r, y + rand(0.2, 0.5) * r, z + rand(-0.3, 0.3) * r, r * 0.46, 0.34, c0, c2, 2.4);
      this.ball(x + rand(-0.4, 0.4) * r, y + rand(0.5, 0.9) * r, z + rand(-0.4, 0.4) * r, r * 0.34, 0.5, c1, 0x3a0a04, 1.8);
      this.ring(x, z, r * 0.3, r * 1.5, 0.28, c0, 2.2);
      this.ring(x, z, r * 0.2, r * 1.0, 0.45, 0x2a1a14, 1.0, 0.05);
      const n = Math.min(34, Math.round(10 + r * 7));
      for (let i = 0; i < n; i++) {
        const a = rand(6.28), sp = rand(2, 8) * r;
        this.glow.spawn(x, y + 0.2, z, Math.cos(a) * sp, rand(1, 7) * Math.sqrt(r), Math.sin(a) * sp, rand(0.25, 0.7), rand(0.14, 0.3) * Math.sqrt(r), 0.03, c0, c2, 12, 2.2, 1, 2.4);
      }
      for (let i = 0; i < r * 3; i++) this.glow.spawn(x + rand(-r, r) * 0.6, y + rand(1, 2.5), z + rand(-r, r) * 0.6, rand(-1, 1), rand(0.5, 2), rand(-1, 1), rand(1.2, 2.6), 0.08, 0.02, 0xffb040, 0xff2a08, 1.2, 0.3, 0, 2);
      if (!opts.noSmoke) this.smoke(x, y + 0.3, z, Math.round(4 + r * 2.5), 0.55 + r * 0.26);
      if (!opts.noDebris) this.debris(x, y + 0.3, z, Math.round(3 + r * 3), opts.debris, 5 + r * 2.5);
      this.light(x, y + 1.2, z, c1, 26 + r * 15, 0.4);
      if (!opts.noDecal) { this.decal(x, z, r * rand(0.6, 0.9)); if (r > 1.6) this.decal(x + rand(-r, r) * 0.5, z + rand(-r, r) * 0.5, r * rand(0.25, 0.45), 0x1a0808); }
      if (r >= 1.7 && !opts.noSmoke) this.burn(x, y - 0.3, z, r * 0.4, rand(1.5, 3));
      this.shake(clamp(r * 0.13, 0.06, 0.7) * (opts.shake ?? 1));
    } else {
      this.ball(x, y, z, r * 0.6, 0.24, 0xffffff, 0xffd0e4, 1.5);
      this.ball(x + rand(-0.3, 0.3) * r, y + rand(0.2, 0.5) * r, z + rand(-0.3, 0.3) * r, r * 0.38, 0.32, 0xfffbe0, c1, 1.5);
      this.ring(x, z, r * 0.3, r * 1.3, 0.34, 0xffc0dc, 1.7);
      this.ring(x, z, r * 0.2, r * 0.9, 0.44, 0xfff0a0, 1.5, 0.09);
      // whipped-cream puffs
      for (let i = 0; i < 4 + r * 2; i++) { const a = rand(6.28), d = rand(0.2, 0.8) * r; this.lit.spawn(x + Math.cos(a) * d, y + rand(0, 0.6), z + Math.sin(a) * d, Math.cos(a) * rand(1, 3), rand(0.8, 2.2), Math.sin(a) * rand(1, 3), rand(0.45, 0.9), 0.3 + r * 0.12, 0.6 + r * 0.22, 0xffffff, 0xffe6f0, -0.4, 2.4); }
      this._confetti(x, y + 0.3, z, Math.round(8 + r * 6), 4 + r * 2);
      this._stars(x, y + 0.4, z, Math.round(4 + r * 2), r * 0.8);
      const n = Math.round(4 + r * 3);
      for (let i = 0; i < n; i++) { const a = rand(6.28), sp = rand(2, 6) * r; this.glow.spawn(x, y + 0.2, z, Math.cos(a) * sp, rand(2, 6), Math.sin(a) * sp, rand(0.25, 0.5), 0.14, 0.03, 0xffffff, [0xff9ad0, 0xffe37a, 0x9ae8ff][i % 3], 8, 2.5, 0, 1.8); }
      if (!opts.noDebris && opts.debris) for (let i = 0; i < 2 + r * 2; i++) { const a = rand(6.28), sp = rand(2, 7); const c = opts.debris[(Math.random() * opts.debris.length) | 0]; this.lit.spawn(x, y + 0.3, z, Math.cos(a) * sp, rand(4, 9), Math.sin(a) * sp, rand(0.9, 1.5), rand(0.14, 0.28), 0.12, c, c, 20, 0.3, 1); }
      this.light(x, y + 1.2, z, 0xffd0a0, 13 + r * 7, 0.34);
      if (!opts.noDecal) { this.decal(x, z, r * rand(0.4, 0.62)); for (let i = 0; i < 3; i++) { const a = rand(6.28), d = r * rand(0.7, 1.3); this.decal(x + Math.cos(a) * d, z + Math.sin(a) * d, r * rand(0.1, 0.22)); } }
      this.shake(clamp(r * 0.08, 0.04, 0.45) * (opts.shake ?? 1));
    }
  }
  // Lingering fire (horror) or a column of happy bubbles (cozy).
  burn(x, y, z, r, T) { if (this.fires.length < 14) this.fires.push({ x, y: Math.max(0.2, y), z, r, t: T, acc: 0 }); }
  // What is left where a frame went down.
  wreck(x, z, r) {
    if (this.horror) {
      this.burn(x, 0.3, z, r * 0.7, rand(4, 7));
      this.decal(x + rand(-1, 1), z + rand(-1, 1), r * rand(0.8, 1.2), 0x160606);
      for (let i = 0; i < 3 + r * 2; i++) { const a = rand(6.28), sp = rand(1, 4); this.lit.spawn(x, 0.8, z, Math.cos(a) * sp, rand(3, 7), Math.sin(a) * sp, rand(5, 8), rand(0.3, 0.55) * Math.sqrt(r), 0.3, 0x2a2c30, 0x0e0e10, 24, 0.1, 1); }
    } else {
      this.burn(x, 0.3, z, r * 0.6, 1.2);
      this._stars(x, 1.2, z, 6, r);
    }
  }
  // Something heavy arriving.
  land(x, z, r = 1) {
    if (this.horror) {
      this.ring(x, z, 0.4, 2.4 + r * 1.4, 0.26, 0xff7a2a, 2);
      this.ring(x, z, 0.3, 1.6 + r, 0.4, 0x2a1a14, 1, 0.05);
      this.sparks(x, 0.3, z, 8, 0xffb060, 9);
      this.smoke(x, 0.3, z, 3, 0.6); this.dust(x, z, 8, 0.5, 4);
      this.decal(x, z, 0.8 + r * 0.6);
      for (let i = 0; i < 4; i++) this.fire(x + rand(-r, r), 0.2, z + rand(-r, r), 1, 0.5);
    } else {
      this.ring(x, z, 0.4, 2.2 + r * 1.2, 0.3, 0xffc0dc, 1.6);
      for (let i = 0; i < 6; i++) { const a = rand(6.28); this.lit.spawn(x + Math.cos(a) * 0.5, 0.3, z + Math.sin(a) * 0.5, Math.cos(a) * rand(1.5, 3.5), rand(0.6, 1.6), Math.sin(a) * rand(1.5, 3.5), rand(0.4, 0.8), 0.3, 0.7, 0xffffff, 0xffe6f0, -0.3, 2.4); }
      this._stars(x, 0.6, z, 5, 1.2 + r * 0.5);
      this._confetti(x, 0.5, z, 5, 4);
    }
  }
  spawnBeam(x, z, color = 0xffffff) {
    this.beam(x, 0, z, x, 26, z, color, this.horror ? 0.7 : 0.5, 0.35, 2.2);
    this.ring(x, z, 0.2, 2.2, 0.35, color, 2.2);
    if (this.horror) { this.beam(x, 0, z, x, 26, z, 0xffffff, 0.2, 0.2, 3); this.sparks(x, 0.3, z, 8, color, 8); this.smoke(x, 0.2, z, 3, 0.6); this.decal(x, z, 1.0); }
    else { this._stars(x, 0.8, z, 6, 1.2); this._confetti(x, 2, z, 6, 4); }
  }

  update(dt) {
    this.lit.update(dt);
    this.glow.update(dt);
    for (const b of this.balls) {
      if (!b.mesh.visible) continue;
      b.t += dt;
      const t = b.t / b.T;
      if (t >= 1) { b.mesh.visible = false; continue; }
      const s = b.r * (t < 0.3 ? 0.4 + (t / 0.3) * 0.6 : 1 - (t - 0.3) / 0.7 * 0.75);
      b.mesh.scale.setScalar(s);
      b.mesh.material.color.copy(b.c0).lerp(b.c1, t).multiplyScalar(b.k);
    }
    for (const g of this.rings) {
      if (!g.live) continue;
      g.t += dt;
      const t = g.t / g.T;
      if (t >= 1) { g.live = false; g.mesh.visible = false; continue; }
      const e = g.fade ? 1 - (1 - t) * (1 - t) : t;
      g.mesh.scale.setScalar(Math.max(0.01, g.r0 + (g.r1 - g.r0) * e));
      g.mesh.material.color.copy(g.color).multiplyScalar(g.k * (g.fade ? 1 - t * 0.7 : 0.75 + 0.25 * Math.sin(g.t * 30)));
    }
    for (const b of this.beams) {
      if (!b.live || b.held) continue;
      b.t += dt;
      const t = b.t / b.T;
      if (t >= 1) { b.live = false; b.mesh.visible = false; continue; }
      const w = b.w * (1 - t);
      b.mesh.scale.x = w; b.mesh.scale.y = w;
    }
    for (const s of this.lights) {
      if (s.t >= s.T) { s.l.intensity = 0; continue; }
      s.t += dt;
      s.l.intensity = s.i0 * Math.max(0, 1 - s.t / s.T);
    }
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.t -= dt;
      if (f.t <= 0) { this.fires.splice(i, 1); continue; }
      f.acc += dt * (this.horror ? 16 : 10);
      while (f.acc > 1) {
        f.acc -= 1;
        const px = f.x + rand(-f.r, f.r), pz = f.z + rand(-f.r, f.r);
        if (this.horror) {
          this.fire(px, f.y, pz, 1, 0.4 + f.r * 0.25);
          if (Math.random() < 0.4) this.smoke(f.x, f.y + 0.9, f.z, 1, 0.6 + f.r * 0.3);
          if (Math.random() < 0.07) { this.beam(px, f.y + rand(0.2, 1), pz, f.x + rand(-f.r, f.r) * 1.6, f.y + rand(0.2, 1.4), f.z + rand(-f.r, f.r) * 1.6, 0x9ae8ff, 0.07, 0.07, 3); this.light(px, 1, pz, 0x9ae8ff, 5, 0.06); }
        } else this.glow.spawn(px, f.y, pz, rand(-0.3, 0.3), rand(1.5, 3), rand(-0.3, 0.3), rand(0.5, 1), rand(0.12, 0.22), 0.04, 0xffffff, [0xff9ad0, 0x9ae8ff, 0xffe37a][(Math.random() * 3) | 0], -0.4, 0.5, 0, 1.6);
      }
    }
    for (let i = 0; i < this.fireLights.length; i++) { const l = this.fireLights[i], f = this.horror ? this.fires[i] : null; if (f) { l.position.set(f.x, 1.5, f.z); l.intensity = (10 + f.r * 6) * (0.65 + Math.random() * 0.6) * Math.min(1, f.t); } else l.intensity = 0; }
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const sh = this.trauma * this.trauma;
    this.shakeX = (Math.random() * 2 - 1) * sh * 0.9;
    this.shakeY = (Math.random() * 2 - 1) * sh * 0.9;
  }

  clear() {
    this.lit.clear(); this.glow.clear();
    for (const b of this.balls) b.mesh.visible = false;
    for (const g of this.rings) { g.live = false; g.mesh.visible = false; }
    for (const b of this.beams) { b.live = false; b.held = false; b.mesh.visible = false; }
    for (const s of this.lights) { s.t = s.T; s.l.intensity = 0; }
    this.decals.count = 0; this.decalI = 0; this.trauma = 0; this.fires.length = 0;
  }
}
