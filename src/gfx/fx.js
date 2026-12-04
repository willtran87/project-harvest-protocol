// @ts-check
import { TUNE } from '../core/tune.js';
// Effects: instanced cube particles (lit + emissive), fireballs, ground rings,
// beams, pooled point lights, scorch decals, screen shake.
import * as THREE from 'three';
import { toonMat } from './build.js';
import { rand, clamp } from '../core/util.js';
import { Sprites, cozyCol } from './sprites.js';

const _c = new THREE.Color();
const _v = new THREE.Vector3();
const CONFETTI = [0xe0527a, 0xf2c14e, 0x4fb3bf, 0x8fc9a8, 0xfaf3e4, 0xf48ab0, 0x9a6ad0];
const CB_OWN = new Set([0x6ff2ff, 0x6fd0ff, 0xff7a2a, 0xffd84a, 0xffe9a0, 0xffb040, 0xffb060, 0xfff0c0]); // the colours the player's own strikes, mines, machines and supply drops are marked in
const SPLATS = [0xd8442f, 0xf2c14e, 0xfff4dc, 0x8a48b0, 0xf48ab0, 0x7fc24a];
// what each kind of ground gives up underfoot: market shape + colours, war shape + colours, the colour of the print left behind
const FLOORS = {
  plaza: { shape: 'puff', kick: [0xd8c4a0, 0xe8dcc0], size: 0.13, war: 'puff', warC: [0x2a282e, 0x3a383e], print: 0xb89a78 },
  court: { shape: 'puff', kick: [0xf4ecdc, 0xffffff], size: 0.12, war: 'sliver', warC: [0xffb060, 0xffffff], print: 0xc8b8a0 },
  yard: { shape: 'crumb', kick: [0x9a8a78, 0x6a5a4a, 0xb8a890], size: 0.09, war: 'shard', warC: [0x2a2c30, 0x4a5160], print: 0x8a7a68 },
  garden: { shape: 'leaf', kick: [0x7fc24a, 0x5a9a3a, 0xffe37a], size: 0.12, war: 'crumb', warC: [0x1c2018, 0x2a3024], print: 0x4a7a3a },
  kitchen: { shape: 'spark', kick: [0xffffff, 0xdff6ff], size: 0.1, war: 'sliver', warC: [0x9ae8ff, 0xffffff], print: 0xa8b4bc },
  ice: { shape: 'flake', kick: [0xffffff, 0xdff6ff], size: 0.11, war: 'flake', warC: [0x9ae8ff, 0x4ad8ff], print: 0xdff6ff },
  dock: { shape: 'crumb', kick: [0x8a5a34, 0xb07a4a], size: 0.09, war: 'shard', warC: [0x241c18, 0x3a2c24], print: 0x6a4a34 },
  bazaar: { shape: 'puff', kick: [0xe8a020, 0xd8442f, 0xffd060], size: 0.12, war: 'ember', warC: [0xff7a2a, 0xffc060], print: 0xb06a2a },
};
// how each leg set meets the ground
const LEGFAM = { legs_biped: 'foot', legs_rj: 'foot', legs_trot: 'foot', legs_tripod: 'pad', legs_ostrich: 'claw', legs_hopper: 'claw', legs_waddle: 'flip', legs_flipper: 'flip', legs_paddle: 'flip',
  legs_quad: 'pad', legs_hex: 'pad', legs_crab: 'pad', legs_pillar: 'slab', legs_slab: 'slab', legs_tentacle: 'tent', legs_tread: 'track', legs_wheel: 'wheel', legs_ball: 'ball', legs_slither: 'tail', legs_hover: 'hover',
  legs_hotwheel: 'wheel', legs_armadillo: 'ball', legs_rotor: 'hover', legs_batwing: 'hover', legs_goosewing: 'hover', legs_dodojet: 'hover', legs_subhull: 'hover',
  legs_python: 'tail', legs_cobra: 'tail', legs_viper: 'tail', legs_cater: 'tail', legs_lynx: 'claw', legs_cheetah: 'claw',
  legs_screw: 'track', legs_lazysusan: 'hover', legs_roller: 'wheel',
  legs_skillet: 'hover', legs_hotpot: 'hover', legs_waffle: 'pad',
  legs_zamboni: 'wheel', legs_tesla: 'wheel', legs_mortar: 'slab',
  legs_paddleboat: 'wheel', legs_clockwork: 'slab', legs_trolley: 'wheel' };
export const legFamily = (id) => LEGFAM[id] || 'foot';

class PSys {
  constructor(scene, max, glow, soft = false) {
    this.max = max; this.n = 0; this.glow = glow; this.soft = soft; // soft = market layer: rounded blobs and twinkles that drift
    /** @type {(() => boolean) | null} */ this.gate = null;   // Fx sets it: drop new particles while the frame is thin
    /** @type {Function | null} */ this.pixTo = null;        // Fx sets it: hand a particle to the pixel sprite sheet instead
    const f = (k = 1) => new Float32Array(max * k);
    this.p = f(3); this.v = f(3); this.life = f(); this.maxLife = f();
    this.s0 = f(); this.s1 = f(); this.c0 = f(3); this.c1 = f(3);
    this.grav = f(); this.drag = f(); this.rot = f(); this.rotV = f(); this.bounce = new Uint8Array(max);
    const mat = glow
      ? new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false })
      : toonMat({ vertexColors: false });
    const mesh = (this.mesh = new THREE.InstancedMesh(soft ? (glow ? new THREE.OctahedronGeometry(0.66, 0) : new THREE.IcosahedronGeometry(0.62, 1)) : new THREE.BoxGeometry(1, 1, 1), mat, max));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, _c.set(0xffffff));
    /** @type {THREE.InstancedBufferAttribute} */ (mesh.instanceColor).setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    if (glow) mesh.layers.set(1);
    else { mesh.castShadow = false; mesh.receiveShadow = false; }
    scene.add(mesh);
  }

  spawn(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, grav = 0, drag = 0, bounce = 0, k = 1) {
    if (this.n >= this.max || (this.gate && this.gate())) return;
    if (this.soft) { c0 = cozyCol(c0); if (c1 !== undefined && c1 !== null) c1 = cozyCol(c1); vx *= 0.82; vz *= 0.82; if (vy > 6) vy = 6 + (vy - 6) * 0.5; if (grav > 10) grav *= 0.62; life *= 1.2; drag = Math.max(drag, 0.6); if (this.glow) k = Math.min(k, 1.7); }
    if (this.pixTo && this.pixTo(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, grav, drag, bounce, k)) return; // drawn as a pixel sprite instead of a cube or blob
    const i = this.n++;
    const i3 = i * 3;
    this.p[i3] = x; this.p[i3 + 1] = y; this.p[i3 + 2] = z;
    this.v[i3] = vx; this.v[i3 + 1] = vy; this.v[i3 + 2] = vz;
    this.life[i] = life; this.maxLife[i] = life; this.s0[i] = s0; this.s1[i] = s1;
    _c.set(c0); this.c0[i3] = _c.r * k; this.c0[i3 + 1] = _c.g * k; this.c0[i3 + 2] = _c.b * k;
    _c.set(c1 ?? c0); this.c1[i3] = _c.r * k; this.c1[i3 + 1] = _c.g * k; this.c1[i3 + 2] = _c.b * k;
    this.grav[i] = grav; this.drag[i] = drag; this.bounce[i] = bounce;
    this.rot[i] = Math.random() * 6.28; this.rotV[i] = (Math.random() - 0.5) * (this.soft ? 2.5 : 8);
  }

  update(dt) {
    const { p, v, life, maxLife, s0, s1, c0, c1, grav, drag, rot, rotV, bounce } = this;
    const m = this.mesh.instanceMatrix.array, col = /** @type {THREE.InstancedBufferAttribute} */ (this.mesh.instanceColor).array;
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
    if (this.n) {
      upInst(this.mesh.instanceMatrix, this.n * 16);
      upInst(/** @type {THREE.InstancedBufferAttribute} */ (this.mesh.instanceColor), this.n * 3);
    }
  }
  clear() { this.n = 0; this.mesh.count = 0; }
}

const upInst = (attr, count) => { attr.clearUpdateRanges(); attr.addUpdateRange(0, count); attr.needsUpdate = true; };

const glowMat = (color, k = 1) => {
  const m = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false });
  m.color.set(color).multiplyScalar(k);
  return m;
};

export class Fx {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.horror = !!opts.horror;
    /** @type {((x: number, z: number) => number) | null} */ this.groundY = null; // floor height under a mark (structures.js sets it)
    this._flickT = 0; this._fx = 0; this._fz = 0; this._hz0 = false; // flicker() state
    this.px = opts.px || null; // the pixel renderer, for screen-space lights, shockwaves and haze (optional)
    this.sched = [];
    { // volumetric 3D crossed-fin ribbons behind fast shots: bright hot spine + tinted outer wings
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([
        0, 0, 0.14,  -0.5, 0, -0.16,  0.5, 0, -0.16,  0, 0, -1,
        0, 0.42, -0.16,  0, -0.42, -0.16,
      ], 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute([
        1.45, 1.45, 1.45,  0.76, 0.76, 0.76,  0.76, 0.76, 0.76,  0.28, 0.28, 0.28,
        0.78, 0.78, 0.78,  0.78, 0.78, 0.78,
      ], 3));
      g.setIndex([0, 1, 2,  1, 3, 2,  0, 4, 5,  4, 3, 5]);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: this.horror ? 0.92 : 0.8 });
      const max = 520, m = new THREE.InstancedMesh(g, mat, max); m.layers.set(1); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); /** @type {THREE.InstancedBufferAttribute} */ (m.instanceColor).setUsage(THREE.DynamicDrawUsage);
      scene.add(m); this.st = { m, n: 0, max, u: new THREE.Vector3(), r: new THREE.Vector3(), f: new THREE.Vector3() };
    }
    const addBlend = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
    const slashBlend = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
    { // curved blade smears: tapered crescent ribbon in XZ facing +Z, whipped & tilted per swing
      const segs = 16, pos = [], col = [], idx = [];
      for (let i = 0; i <= segs; i++) {
        const u = (i / segs) * 2 - 1, th = u * 1.12, sn = Math.sin(th), cs = Math.cos(th), w = Math.max(0.015, (1 - u * u) * 0.36);
        const rOut = 1 + w * 0.34, rIn = Math.max(0.16, 1 - w * 0.82);
        pos.push(sn * rOut, 0, cs * rOut, sn * rIn, 0, cs * rIn);
        const edge = 0.96 + 0.24 * (1 - Math.abs(u));
        col.push(edge, edge, edge, edge * 0.86, edge * 0.86, edge * 0.86);
        if (i < segs) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      sg.setIndex(idx);
      const smat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: this.horror ? 0.94 : 0.9, ...slashBlend });
      const smax = 64, sm = new THREE.InstancedMesh(sg, smat, smax);
      sm.layers.set(1); sm.frustumCulled = false; sm.count = 0; sm.renderOrder = 6; sm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sm.setColorAt(0, new THREE.Color(1, 1, 1)); /** @type {THREE.InstancedBufferAttribute} */ (sm.instanceColor).setUsage(THREE.DynamicDrawUsage);
      const sit = []; for (let i = 0; i < smax; i++) sit.push({ x: 0, y: 0, z: 0, vx: 0, vz: 0, rx: 1, rz: 1, r0: -1, ang: 0, spin: 0, tilt: 0, t: 1, T: 0, c0: new THREE.Color(1, 1, 1), c1: new THREE.Color(1, 1, 1), k: 1 });
      scene.add(sm); this.sl = { m: sm, it: sit, i: 0, max: smax, live: false, e: new THREE.Euler(0, 0, 0, 'YXZ'), q: new THREE.Quaternion(), s: new THREE.Vector3(), mat: new THREE.Matrix4() };
    }
    { // 3D scalloped splash coronets (liquid/honey/sauce/acid eruptions) & 3D shockwave shells (blast domes & void implosions)
      const cSeg = 24, cPos = [], cCol = [], cIdx = [];
      for (let i = 0; i <= cSeg; i++) {
        const th = (i / cSeg) * Math.PI * 2, sn = Math.sin(th), cs = Math.cos(th);
        const spire = Math.pow(0.5 + 0.5 * Math.cos(th * 7), 1.5);
        const r0 = 0.42, r1 = 0.96 + spire * 0.24, h1 = 0.56 + spire * 0.44;
        cPos.push(sn * r0, 0, cs * r0, sn * r1, h1, cs * r1);
        const top = 0.85 + spire * 0.55;
        cCol.push(0.28, 0.28, 0.28, top, top, top);
        if (i < cSeg) { const b = i * 2; cIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
      cg.setAttribute('color', new THREE.Float32BufferAttribute(cCol, 3));
      cg.setIndex(cIdx);
      const cmat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: this.horror ? 0.84 : 0.74, ...addBlend });
      const cmax = 22, cm = new THREE.InstancedMesh(cg, cmat, cmax);
      cm.layers.set(1); cm.frustumCulled = false; cm.count = 0; cm.renderOrder = 5; cm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cm.setColorAt(0, new THREE.Color(1, 1, 1)); /** @type {THREE.InstancedBufferAttribute} */ (cm.instanceColor).setUsage(THREE.DynamicDrawUsage);
      const cit = []; for (let i = 0; i < cmax; i++) cit.push({ x: 0, y: 0, z: 0, r: 1, h: 1, ang: 0, t: 1, T: 0, c0: new THREE.Color(1, 1, 1), c1: new THREE.Color(1, 1, 1), k: 1 });
      scene.add(cm); this.crowns = { m: cm, it: cit, i: 0, max: cmax, live: false, q: new THREE.Quaternion(), s: new THREE.Vector3(), mat: new THREE.Matrix4(), yAxis: new THREE.Vector3(0, 1, 0) };

      const dRing = 5, dSeg = 20, dPos = [], dCol = [], dIdx = [];
      for (let r = 0; r <= dRing; r++) {
        const v = r / dRing, ph = v * Math.PI * 0.48, y = Math.sin(ph) * 0.78, rad = Math.cos(ph);
        const rim = Math.pow(1 - v, 1.65) * 1.1 + 0.04;
        for (let s = 0; s <= dSeg; s++) {
          const th = (s / dSeg) * Math.PI * 2;
          dPos.push(Math.sin(th) * rad, y, Math.cos(th) * rad);
          dCol.push(rim, rim, rim);
          if (r < dRing && s < dSeg) { const a = r * (dSeg + 1) + s, b = a + dSeg + 1; dIdx.push(a, b, a + 1, b, b + 1, a + 1); }
        }
      }
      const dg = new THREE.BufferGeometry();
      dg.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
      dg.setAttribute('color', new THREE.Float32BufferAttribute(dCol, 3));
      dg.setIndex(dIdx);
      const dmat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: this.horror ? 0.5 : 0.38, ...addBlend });
      const dmax = 20, dm = new THREE.InstancedMesh(dg, dmat, dmax);
      dm.layers.set(1); dm.frustumCulled = false; dm.count = 0; dm.renderOrder = 5; dm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dm.setColorAt(0, new THREE.Color(1, 1, 1)); /** @type {THREE.InstancedBufferAttribute} */ (dm.instanceColor).setUsage(THREE.DynamicDrawUsage);
      const dit = []; for (let i = 0; i < dmax; i++) dit.push({ x: 0, y: 0, z: 0, r: 1, t: 1, T: 0, col: new THREE.Color(1, 1, 1), k: 1, imp: false });
      scene.add(dm); this.domes = { m: dm, it: dit, i: 0, max: dmax, live: false, mat: new THREE.Matrix4() };
    }
    { // impact frames: flat shapes that face the camera for a few frames
      const shape = (pts) => { const sh = new THREE.Shape(); pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]))); sh.closePath(); return new THREE.ShapeGeometry(sh); };
      const star = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 0.34 : i % 4 ? 0.78 : 1; star.push([Math.cos(a) * r, Math.sin(a) * r]); }
      const blob = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, r = 0.72 + 0.28 * Math.cos(a * 6); blob.push([Math.cos(a) * r, Math.sin(a) * r]); }
      const sburst = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, r = i % 2 ? 0.22 : i % 5 === 0 ? 1.18 : 0.74; sburst.push([Math.cos(a) * r, Math.sin(a) * r]); }
      const nova = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 0.14 : 1.15; nova.push([Math.cos(a) * r, Math.sin(a) * r]); }
      const G = { burst: shape(star), splat: shape(blob), slash: shape([[-1.1, 0], [0, 0.16], [1.1, 0], [0, -0.16]]), starburst: shape(sburst), nova: shape(nova) };
      this.hf = {};
      for (const k in G) { const max = 16, m = new THREE.InstancedMesh(G[k], new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }), max);
        m.layers.set(1); m.frustumCulled = false; m.count = 0; m.renderOrder = 9; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); /** @type {THREE.InstancedBufferAttribute} */ (m.instanceColor).setUsage(THREE.DynamicDrawUsage);
        const it = []; for (let i = 0; i < max; i++) it.push({ x: 0, y: 0, z: 0, s: 0, t: 1, T: 0, rot: 0, r: 1, g: 1, b: 1 });
        scene.add(m); this.hf[k] = { m, it, i: 0, max, live: false }; }
      this._hq = new THREE.Quaternion(); this._hq2 = new THREE.Quaternion(); this._hs = new THREE.Vector3(); this._hm = new THREE.Matrix4(); this._zAxis = new THREE.Vector3(0, 0, 1);
    }
    this.fires = [];
    this.lit = new PSys(scene, opts.maxLit || 2200, false, !this.horror);
    this.glow = new PSys(scene, opts.maxGlow || 1800, true, !this.horror);
    // shaped particles (puffs, sparks, shards, drips...) and the budget every cosmetic particle draws from
    this.sp = new Sprites(scene, this.horror);
    this.bud = { cap: 1450, pri: 0, thinned: 0, peak: 0 };
    { const gate = () => this._thin(); this.lit.gate = gate; this.glow.gate = gate; }
    // Every older effect that asks the two pools for a cube or a blob gets a sprite from the pixel sheet instead, so all
    // particles sit on the same art-pixel grid. Solid bits become shards (crumbs in the market), growing ones puffs,
    // glowing ones embers or slivers (bubbles and stars in the market), big glows a flat halo. px.fxFlags.pixSprites = false
    // turns the sheet off and the pools draw their own meshes again.
    { const toPix = (glow) => (x, y, z, vx, vy, vz, life, s0, s1, c0, c1, grav, drag, bounce, k) => {
        const sp = this.sp; if (!sp || !sp.ok || !sp.pix || !sp.usePix) return false;
        const hz = this.horror, big = Math.max(s0, s1); let kind, /** @type {any} */ o;
        if (glow) { const fast = vx * vx + vy * vy + vz * vz > 30; kind = big > 0.62 ? 'halo' : fast ? (hz ? 'sliver' : 'spark') : 'ember'; o = { k: Math.max(k * (hz ? 1.28 : 1.06), hz ? 1.65 : 1.18), bounce, along: fast && hz && big <= 0.62 ? 1 : 0 }; if (kind === 'halo') { o.spin = 0; o.rot = 0; } }
        else { kind = s1 > s0 * 1.25 && grav <= 2 ? 'puff' : 'shard'; o = { bounce }; }
        return sp.spawn(kind, x, y, z, vx, vy, vz, life, Math.max(0.055, s0 * 0.82), s1 * 0.82, c0, c1, grav, drag, o);
      }; this.lit.pixTo = toPix(false); this.glow.pixTo = toPix(true); }
    this.trauma = 0;
    this.shakeX = 0; this.shakeY = 0;
    this.scars = []; // marks that stay on whatever was hit
    this.smokeColor = 0x6a6570; this.dustColor = 0xb8a890;
    this.fireColors = this.horror ? [0xfff3b0, 0xffb347, 0xff5a1f] : [0xfff6e0, 0xffc0dc, 0xff9ad0]; // market bursts are cream and pink, never flame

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
    for (let i = 0; i < 64; i++) {
      const mesh = new THREE.Mesh(ringGeo, glowMat(0xffffff));
      mesh.visible = false; mesh.layers.set(1); mesh.frustumCulled = false;
      scene.add(mesh);
      this.rings.push({ mesh, t: 0, T: 0, r0: 0, r1: 1, k: 1, color: new THREE.Color(), fade: true, live: false, own: /** @type {any} */ (null) });
    }
    // beams
    /** @type {any[]} beam pool: { mesh, halo, t, T, w, held, live } and the set()/release() a held beam gets */
    this.beams = [];
    const beamGeo = new THREE.BoxGeometry(1, 1, 1);
    beamGeo.translate(0, 0, 0.5);
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(beamGeo, glowMat(0xffffff));
      mesh.visible = false; mesh.layers.set(1); mesh.frustumCulled = false;
      scene.add(mesh);
      const core = new THREE.Mesh(beamGeo, glowMat(0xffffff, 3)); core.scale.set(0.4, 0.4, 1); core.layers.set(1); core.frustumCulled = false; mesh.add(core);
      const halo = new THREE.Mesh(beamGeo, glowMat(0xffffff)); halo.material.opacity = 0.2; halo.scale.set(2.8, 2.8, 1); halo.layers.set(1); halo.frustumCulled = false; mesh.add(halo);
      this.beams.push({ mesh, halo, t: 0, T: 0, w: 0.1, held: false, live: false });
    }
    // lights (disabled in the Hangar via opts.lights=false so NUM_POINT_LIGHTS matches title-diorama; flashes still use _L)
    this.lights = [];
    this.fireLights = [];
    if (opts.lights !== false) {
      for (let i = 0; i < 5; i++) {
        const l = new THREE.PointLight(0xffffff, 0, 20, 1.6);
        scene.add(l);
        this.lights.push({ l, t: 0, T: 0, i0: 0 });
      }
      // two lights that sit on whatever is burning and flicker
      this.fireLights = [0, 1].map(() => { const l = new THREE.PointLight(0xff7a2a, 0, 16, 1.6); scene.add(l); return l; });
    }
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

    // hit-feel budget: everything that shakes, freezes or shoves draws from these banks, so stacked systems cannot pile up
    this.feel = { shake: 1.1, stop: 0.3, knock: 90 };
    this.time = 0;

    // ground marks: splats, scorch, footprints and skid marks that fade away
    const MK = (this.markMax = 260);
    const mgeo = new THREE.CircleGeometry(1, 9); mgeo.rotateX(-Math.PI / 2);
    this.marks = new THREE.InstancedMesh(mgeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: this.horror ? 0.5 : 0.42, depthWrite: false }), MK);
    this.marks.layers.set(1); this.marks.frustumCulled = false; this.marks.count = 0;
    this.marks.setColorAt(0, _c.set(0x000000)); this.marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.marks);
    this.mk = { x: new Float32Array(MK), z: new Float32Array(MK), rx: new Float32Array(MK), rz: new Float32Array(MK), a: new Float32Array(MK), life: new Float32Array(MK), max: new Float32Array(MK), dirty: new Uint8Array(MK), i: 0, live: 0 };

    // status icons that float over heads: one small shape per status
    const IK = { slow: [new THREE.TorusGeometry(0.15, 0.06, 4, 8), 0x7ad8ff], burn: [new THREE.ConeGeometry(0.14, 0.36, 5), 0xff7a2a], stun: [new THREE.OctahedronGeometry(0.19, 0), 0xffe37a],
      shred: [new THREE.BoxGeometry(0.3, 0.3, 0.07), 0xd8dce4], weak: [new THREE.ConeGeometry(0.15, 0.32, 4).rotateX(Math.PI), 0xc48aff], lock: [new THREE.BoxGeometry(0.26, 0.2, 0.12), 0xbfefff],
      mark: [new THREE.RingGeometry(0.1, 0.2, 4), 0xffd84a], warn: [new THREE.BoxGeometry(0.11, 0.4, 0.11), 0xff4030] };
    this.icons = {};
    for (const k in IK) {
      const m = new THREE.InstancedMesh(IK[k][0], glowMat(IK[k][1], 1.9), 48);
      m.layers.set(1); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m); this.icons[k] = { m, n: 0 };
    }
  }

  // For a moment the effects speak the other layer's language (boss phase changes).
  flicker(T, x = 0, z = 0) { if (!(this._flickT > 0)) this._hz0 = this.horror; this._flickT = T; this._fx = x; this._fz = z; this.horror = !this._hz0; }

  // ---------- readability budget ----------
  // Cosmetic particles are thinned first as a fight fills the pool (priority 0), hit feedback only when it is nearly full (1),
  // and priority 2 never. Telegraphs, hostile shots, impact frames, rings and status icons are separate meshes: never thinned.
  _load() { return (this.lit.n + this.glow.n + this.sp.n) / (this.bud.cap * (0.5 + 0.5 * this.q()) * (TUNE.fxDensity || 1)); }
  _thin() {
    const p = this.bud.pri; if (p >= 2) return false;
    const l = this._load(), lo = p ? 0.9 : 0.45; if (l <= lo) return false;
    if (Math.random() < Math.max(p ? 0.4 : 0.12, 1 - (l - lo) * (p ? 3 : 1.6))) return false;
    this.bud.thinned++; return true;
  }
  pri(p, fn) { const o = this.bud.pri; this.bud.pri = p; try { fn(); } finally { this.bud.pri = o; } }
  get stats() { return { lit: this.lit.n, glow: this.glow.n, shaped: this.sp.n, load: +this._load().toFixed(2), thinned: this.bud.thinned, peak: +this.bud.peak.toFixed(2), rings: this.rings.filter((r) => r.live).length }; }
  // one shaped particle; see sprites.js for the kinds
  spr(kind, x, y, z, vx, vy, vz, life, s0, s1, c0, c1, grav = 0, drag = 0, o) { if (this._thin()) return; this.sp.spawn(kind, x, y, z, vx, vy, vz, life, s0, s1, c0, c1, grav, drag, o); }
  // a burst of one shape: o = { speed, up, life, size, end, grav, drag, spread, along, bounce, k, c1, dirx, dirz }
  burst(kind, x, y, z, n, color, o = {}) {
    const sp = o.speed ?? 4, up = o.up ?? 3, life = o.life ?? 0.7, size = o.size ?? 0.2, sr = o.spread ?? 0.2, dx = (o.dirx || 0) * sp, dz = (o.dirz || 0) * sp;
    for (let i = 0; i < n; i++) { const a = rand(6.283), q = rand(0.3, 1) * sp, c = Array.isArray(color) ? color[(Math.random() * color.length) | 0] : color;
      this.spr(kind, x + rand(-sr, sr), y + rand(-sr, sr) * 0.5, z + rand(-sr, sr), Math.cos(a) * q + dx, rand(0.3, 1) * up, Math.sin(a) * q + dz, life * rand(0.7, 1.25), size * rand(0.75, 1.25), o.end ?? size * 0.3, c, o.c1 ?? c, o.grav ?? 8, o.drag ?? 1, o); }
  }

  // ---------- hit-feel budget ----------
  stopBudget(t) { const u = Math.min(t, this.feel.stop); this.feel.stop -= u; return u; }
  // shoves are budgeted per target: each can take about 24 units of shove at once, refilling over a second
  knockBudget(v, o) { if (v <= 0 || !o) return 1; const t = this.time; o._kb = Math.min(24, (o._kb ?? 24) + (t - (o._kt ?? t)) * 30); o._kt = t; const u = Math.min(v, o._kb); o._kb -= u; return u / v; }

  // ---------- ground marks ----------
  // rx across, rz along the heading `a`; they shrink away over the last part of their life
  mark(x, z, rx, rz = rx, a = 0, color = 0x000000, life = 8) {
    const k = this.mk, i = k.i++ % this.markMax;
    k.x[i] = x; k.z[i] = z; k.rx[i] = rx; k.rz[i] = rz; k.a[i] = a; k.life[i] = life; k.max[i] = life; k.dirty[i] = 1; (k.gy || (k.gy = []))[i] = this.groundY ? this.groundY(x, z) : 0;
    this.marks.setColorAt(i, _c.set(color)); upInst(/** @type {THREE.InstancedBufferAttribute} */ (this.marks.instanceColor), Math.min(this.markMax, Math.max(this.marks.count, i + 1)) * 3);
    this.marks.count = Math.min(this.markMax, Math.max(this.marks.count, i + 1)); k.live = this.marks.count;
  }
  splat(x, z, r, color) { // a food splat (market) or a scorch (war)
    if (this.horror) { this.mark(x, z, r, r * rand(0.8, 1.2), rand(6.28), 0x0a080a, rand(9, 14)); return; }
    const c = color ?? SPLATS[(Math.random() * SPLATS.length) | 0];
    this.mark(x, z, r, r * rand(0.7, 1.1), rand(6.28), c, rand(7, 11));
    for (let i = 0; i < 2; i++) { const a = rand(6.28), d = r * rand(0.9, 1.5); this.mark(x + Math.cos(a) * d, z + Math.sin(a) * d, r * 0.25, r * 0.25, 0, c, rand(5, 8)); }
  }
  footprint(x, z, a, r = 0.3) { this.mark(x, z, r * 0.7, r, a, this.horror ? 0x0c0c10 : 0xb89a78, this.horror ? 7 : 5); }
  skid(x, z, a, w = 0.22, len = 0.9) { this.mark(x, z, w, len, a, this.horror ? 0x08080a : 0xfff6e6, this.horror ? 6 : 4); }

  // ---------- status icons ----------
  icon(kind, x, y, z, s = 1) {
    const I = this.icons[kind]; if (!I || I.n >= 48) return;
    const m = I.m.instanceMatrix.array, o = I.n++ * 16, t = this.time;
    const spin = kind === 'stun' ? t * 6 : kind === 'warn' ? 0 : Math.sin(t * 3 + x) * 0.5, c = Math.cos(spin) * s, sn = Math.sin(spin) * s;
    const bob = kind === 'warn' ? Math.abs(Math.sin(t * 14)) * 0.18 : Math.sin(t * 4 + z) * 0.06;
    m[o] = c; m[o + 1] = 0; m[o + 2] = -sn; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = s; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = sn; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y + bob; m[o + 14] = z; m[o + 15] = 1;
  }
  // every status a target carries, laid out in a row over its head
  statusIcons(t, y) {
    const ks = this._ks || (this._ks = []); ks.length = 0;
    if (t.stunT > 0) ks.push('stun'); if (t.slowT > 0) ks.push('slow'); if (t.burnT > 0) ks.push('burn'); if (t.shredT > 0) ks.push('shred');
    if (t.weakT > 0) ks.push('weak'); if (t.lockT > 0) ks.push('lock'); if (t.markT > 0) ks.push('mark');
    for (let i = 0; i < ks.length; i++) { const k = (i - (ks.length - 1) / 2) * 0.34; this.icon(ks[i], t.x + k, y, t.z - k); }
    return ks.length;
  }

  // ---------- primitives ----------
  // Bright bursts are rationed around the player's frame like the clouds are (sprites.js `focus`): each kind has a small
  // allowance there that refills over a fraction of a second, and whatever is let through is held to a modest size.
  // 0 = not by the player, 1 = by the player and allowed, 2 = by the player and over the allowance (drop it).
  _near(x, z, kind) {
    const F = this.sp && this.sp.focus; if (!F) return 0;
    const dx = x - F.x, dz = z - F.z; if (dx * dx + dz * dz > 3.6 * 3.6) return 0;
    const B = this._nb || (this._nb = { hf: 2, ball: 2, dome: 1, halo: 2, lt: 2, beam: Infinity });
    if (B[kind] < 1) return 2;
    B[kind] -= 1; return 1;
  }
  /** One ground ring that stays under a moving thing `o` for as long as this is called each frame (pooled; it ends a moment after the calls stop). */
  follow(o, x, z, r, color, k = 1.5) {
    let g = o._fr;
    if (!g || !g.live || g.own !== o) { g = this.ring(x, z, r, r, 0.3, color, k, 0.07, false); g.own = o; o._fr = g; }
    g.t = 0; g.mesh.position.x = x; g.mesh.position.z = z;
  }
  ball(x, y, z, r, T, c0 = 0xfff3b0, c1 = 0xff5a1f, k = 2.2) {
    { const nr = this._near(x, z, 'ball'); if (nr === 2) return; if (nr === 1) r = Math.min(r, 0.8); }
    const b = this.balls.find((q) => !q.mesh.visible) || this.balls[0];
    b.mesh.visible = true; b.mesh.position.set(x, y, z); b.t = 0; b.T = T; b.r = r; b.c0.set(c0); b.c1.set(c1); b.k = k;
    b.mesh.rotation.set(rand(6), rand(6), 0);
  }
  ring(x, z, r0, r1, T, color = 0xffffff, k = 1.6, y = 0.07, fade = true) {
    if (!this.horror) color = cozyCol(color);
    let g = this.rings.find((q) => !q.live);
    if (!g) { // pool full: a warning ring may take a fading one; a cosmetic ring may only take a fading one, or is dropped
      let best = null; for (const q of this.rings) if (q.fade && (!best || q.t / q.T > best.t / best.T)) best = q;
      if (!best) { if (fade) return (this._ringNull || (this._ringNull = { mesh: new THREE.Object3D(), color: new THREE.Color(), t: 0, T: 1, live: false, fade: true, own: /** @type {any} */ (null) })); best = this.rings[0]; }
      g = best;
    }
    g.own = null; g.live = true; g.mesh.visible = true; g.mesh.position.set(x, y < 0.5 && this.groundY ? y + this.groundY(x, z) : y, z); g.t = 0; g.T = T; g.r0 = r0; g.r1 = r1; g.k = k; g.color.set(color); g.fade = fade;
    g.mesh.scale.setScalar(Math.max(0.01, r0));
    return g;
  }
  // Danger marker: static outer ring + closing inner ring.
  telegraph(x, z, r, T, color = 0xff4030) {
    // colour-blind palette (comfort setting): your own marks are pale cyan; anything hostile is yellow in the war layer and navy in the market, never red
    const cb = typeof document !== 'undefined' && document.body.classList.contains('cb'), own = CB_OWN.has(color);
    if (cb) color = own ? 0x6ff2ff : this.horror ? 0xffd21a : 0x10245a;
    if (!this.horror) color = cozyCol(color);
    // market: every hostile ring asked for in a red, pink or orange is drawn in the one coral of game/telegraph.js, so a fight has one danger colour (your own marks, supply rings and cold blue keep theirs)
    if (!this.horror && !cb && !own && ((color >> 16) & 255) >= 220 && ((color >> 8) & 255) < 200 && (color & 255) < 200) color = 0xff6a4a;
    this.ring(x, z, r, r, T, color, 1.5, 0.08, false);
    this.ring(x, z, 0.05, r, T, color, 2.2, 0.09, false);
  }
  beam(ax, ay, az, bx, by, bz, color, w = 0.12, T = 0.12, k = 2.6) {
    const b = this.beams.find((q) => !q.live) || this.beams[0];
    b.live = true; b.held = false; b.t = 0; b.T = T; b.w = w;
    b.mesh.material.color.set(color).multiplyScalar(k); if (b.halo) b.halo.material.color.set(color);
    this._setBeam(b, ax, ay, az, bx, by, bz, w);
    if (w >= 0.1 && by < 12 && T >= 0.08) { // where it lands: a bloom, and light at both ends
      this.ball(bx, by, bz, 0.25 + w * 3, Math.max(0.1, T), 0xffffff, color, this.horror ? 2.6 : 1.6);
      this._L(bx, by, bz, color, 0.9 + w * 2, 4 + w * 8, T + 0.1); this._L(ax, ay, az, color, 0.6, 3.5, T);
      if (w >= 0.3) this._haze((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 0.25, Math.min(8, Math.hypot(bx - ax, bz - az) / 2), 0.3);
    }
    return b;
  }
  holdBeam(color, k = 2.6) {
    const b = this.beams.find((q) => !q.live) || this.beams[0];
    b.live = true; b.held = true; b.mesh.material.color.set(color).multiplyScalar(k); if (b.halo) b.halo.material.color.set(color);
    b.mesh.visible = false;
    b.set = (ax, ay, az, bx, by, bz, w) => { this._setBeam(b, ax, ay, az, bx, by, bz, w); this._L(bx, by, bz, color, 0.9, 5, 0.08); if (Math.random() < 0.3) this.glow.spawn(bx, by, bz, rand(-3, 3), rand(1, 4), rand(-3, 3), rand(0.2, 0.4), 0.14, 0.03, 0xffffff, color, 6, 1, 0, 2.2); };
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
    { const F = this.sp && this.sp.focus; if (F && intensity > 12 && (x - F.x) * (x - F.x) + (z - F.z) * (z - F.z) < 13) intensity = 12; } /* a flash beside the player's frame tints it, never bleaches it */
    if (intensity >= 6 && this.sp.pix) this.halo(x, y, z, Math.min(1.5, 0.3 + intensity * 0.03), color, Math.max(0.1, Math.min(0.3, T)));
    if (this.lights.length) {
      let s = this.lights[0];
      for (const q of this.lights) { if (q.t >= q.T) { s = q; break; } if (q.T - q.t < s.T - s.t) s = q; }
      s.l.position.set(x, y, z); s.l.color.set(color); s.l.intensity = intensity; s.i0 = intensity; s.t = 0; s.T = T;
    }
    this._L(x, y, z, color, clamp(intensity / 26, 0.25, 2), 3 + Math.sqrt(intensity) * 1.1, T + 0.04);
  }
  decal(x, z, r, color) {
    const i = this.decalI++ % 70;
    this.decals.setColorAt(i, _c.set(color ?? (this.horror ? 0x08060a : SPLATS[i % SPLATS.length])));
    const ic = /** @type {THREE.InstancedBufferAttribute} */ (this.decals.instanceColor);
    ic.addUpdateRange(i * 3, 3); ic.needsUpdate = true;
    this._dm.makeScale(r, 1, r).setPosition(x, 0.035 + (i % 7) * 0.002, z);
    this.decals.setMatrixAt(i, this._dm);
    this.decals.count = Math.min(70, Math.max(this.decals.count, i + 1));
    this.decals.instanceMatrix.addUpdateRange(i * 16, 16);
    this.decals.instanceMatrix.needsUpdate = true;
  }
  shake(a) { a *= TUNE.shake * (this.horror ? 1 : 0.65); const u = Math.min(a, this.feel.shake); this.feel.shake -= u; this.trauma = Math.min(1, this.trauma + u); }

  // ---------- composite effects (two vocabularies: cozy / horror) ----------
  muzzle(x, y, z, ang, color, size = 1) {
    const dx = Math.sin(ang), dz = Math.cos(ang), mc = color ?? (this.horror ? 0xff7a1a : 0xffe08a);
    this.streak(x + dx * (0.28 + size * 0.18), y, z + dz * (0.28 + size * 0.18), ang, 0.55 * size, 0.22 * size, this.horror ? mc : cozyCol(mc), this.horror ? 2.6 : 1.55);
    if (this.horror) {
      for (let i = 0; i < 4; i++) { const sp = rand(10, 22) * size; this.spr('sliver', x + dx * 0.2, y, z + dz * 0.2, dx * sp + rand(-3, 3), rand(-1, 2), dz * sp + rand(-3, 3), rand(0.05, 0.11), 0.72 * size, 0.2, 0xffffff, mc, 0, 0, { along: 1, k: 2.9 }); }
      this.spr('diamond', x + dx * 0.36, y, z + dz * 0.36, dx * 4 * size, 0, dz * 4 * size, 0.08, 0.28 * size, 0.06, 0xffffff, mc, 0, 1.5, { k: 3 });
      for (let i = 0; i < 6; i++) {
        const sp = rand(6, 18) * size;
        this.glow.spawn(x + dx * 0.15, y, z + dz * 0.15, dx * sp + rand(-2.5, 2.5), rand(-1, 2), dz * sp + rand(-2.5, 2.5), rand(0.03, 0.08), 0.4 * size, 0.06, 0xffffff, mc, 0, 0, 0, 2.8);
      }
      this.lit.spawn(x + dx * 0.4, y, z + dz * 0.4, dx * 2 + rand(-0.5, 0.5), rand(0.6, 1.4), dz * 2 + rand(-0.5, 0.5), rand(0.3, 0.5), 0.14 * size, 0.42 * size, 0x2a282e, 0x18161a, -0.3, 1.5);
      this.light(x + dx * 0.5, y + 0.3, z + dz * 0.5, color ?? 0xffb060, 7.5 * size, 0.06);
      if (size >= 1.2) { this.hitFrame(x + dx * 0.35, y, z + dz * 0.35, 0.38 * size, 0xfff0c0, size >= 1.6 ? 'starburst' : 'burst', 0.05); this._haze(x + dx * 0.6, y, z + dz * 0.6, 0.16, 1 * size, 0.2); }
    } else {
      this.spr('puff', x + dx * 0.3, y, z + dz * 0.3, dx * 2.2, rand(0.4, 1), dz * 2.2, rand(0.22, 0.36), 0.22 * size, 0.48 * size, 0xffffff, 0xfff2e2, -0.3, 2.4, { k: 1.15 });
      this.spr('star', x + dx * 0.46, y, z + dz * 0.46, dx * 3.2, rand(0.4, 1.2), dz * 3.2, 0.22, 0.28 * size, 0.05, 0xffffff, mc, 0, 1, { k: 1.85 });
      for (let i = 0; i < 3; i++) {
        const sp = rand(3, 8) * size;
        this.lit.spawn(x + dx * 0.2, y, z + dz * 0.2, dx * sp * 0.4 + rand(-0.8, 0.8), rand(0.3, 1.2), dz * sp * 0.4 + rand(-0.8, 0.8), rand(0.25, 0.45), 0.14 * size, 0.36 * size, 0xffffff, 0xfff2e2, -0.3, 2.4);
        if (i === 0) this.glow.spawn(x + dx * 0.3, y, z + dz * 0.3, dx * 2, rand(0.5, 1.5), dz * 2, 0.3, 0.16 * size, 0.02, 0xffffff, color, -0.3, 1, 0, 1.6);
      }
      this.lit.spawn(x + dx * 0.3, y, z + dz * 0.3, dx * 1.5, rand(0.4, 1), dz * 1.5, rand(0.2, 0.35), 0.16 * size, 0.34 * size, 0xfffaf0, 0xfff0dc, -0.2, 2);
      if (Math.random() < 0.7) this.spr('crumb', x + dx * 0.3, y, z + dz * 0.3, dx * 3 + rand(-1.5, 1.5), rand(2, 5), dz * 3 + rand(-1.5, 1.5), rand(0.55, 1.0), 0.12 * size, 0.06, mc, mc, 12, 1.2, { bounce: 1 });
      if (size >= 1.25) this.hitFrame(x + dx * 0.34, y, z + dz * 0.34, 0.32 * size, 0xffffff, 'splat', 0.05);
      this.light(x + dx * 0.5, y + 0.3, z + dz * 0.5, color, 2.4 * size, 0.08);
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
  // little hearts of approval, drifting up
  _hearts(x, y, z, n = 3) {
    if (this.sp.ok) { for (let i = 0; i < n; i++) this.spr('heart', x + rand(-0.6, 0.6), y + rand(0, 0.6), z + rand(-0.6, 0.6), rand(-0.3, 0.3), rand(0.9, 1.6), rand(-0.3, 0.3), rand(0.9, 1.4), rand(0.2, 0.28), 0.1, i % 2 ? 0xff8ab0 : 0xff5a7a, 0xffc0d8, -0.2, 0.8, { rot: rand(-0.3, 0.3), spin: rand(-0.8, 0.8), k: 1.4 }); return; }
    for (let i = 0; i < n; i++) this.glow.spawn(x + rand(-0.6, 0.6), y + rand(0, 0.6), z + rand(-0.6, 0.6), rand(-0.3, 0.3), rand(0.9, 1.6), rand(-0.3, 0.3), rand(0.8, 1.3), rand(0.16, 0.24), 0.04, 0xffffff, i % 2 ? 0xff8ab0 : 0xff5a7a, -0.2, 0.8, 0, 1.6);
  }
  _stars(x, y, z, n, spread = 1.2) {
    if (this.sp.ok) { for (let i = 0; i < n; i++) this.spr(i % 3 === 2 ? 'spark' : 'star', x + rand(-spread, spread), y + rand(-0.3, spread), z + rand(-spread, spread), rand(-0.6, 0.6), rand(0.6, 1.8), rand(-0.6, 0.6), rand(0.4, 0.85), rand(0.14, 0.24), 0.03, 0xffffff, [0xffe37a, 0xff9ad0, 0x9ae8ff][i % 3], -0.3, 0.6, { k: 1.8, spin: rand(-3, 3) }); return; }
    for (let i = 0; i < n; i++) this.glow.spawn(x + rand(-spread, spread), y + rand(-0.3, spread), z + rand(-spread, spread), rand(-0.6, 0.6), rand(0.6, 1.8), rand(-0.6, 0.6), rand(0.35, 0.8), rand(0.1, 0.18), 0.02, 0xffffff, [0xffe37a, 0xff9ad0, 0x9ae8ff][i % 3], -0.3, 0.6, 0, 1.9);
  }
  sparks(x, y, z, n = 6, color = 0xffd27a, speed = 9, dirx = 0, dirz = 0) {
    if (this.sp.ok) { const hz = this.horror, m = Math.ceil(n * 0.6), w = hz ? 1 : 0.5; // hot slivers that point the way they fly (war) or twinkles (market)
      for (let i = 0; i < m; i++) this.spr(hz ? 'sliver' : i % 2 ? 'spark' : 'star', x, y, z, dirx * speed * 0.5 + rand(-1, 1) * speed * w, rand(0.2, 1) * speed * (hz ? 0.8 : 0.5), dirz * speed * 0.5 + rand(-1, 1) * speed * w, rand(0.2, 0.5), hz ? rand(0.3, 0.6) : rand(0.14, 0.24), 0.04, 0xffffff, hz && i % 3 ? 0xff7a1a : color, hz ? 20 : 4, hz ? 1.2 : 2.5, hz ? { along: 1, k: 2.6 } : { k: 1.7 });
      n = Math.max(1, n - m); }
    if (this.horror) {
      for (let i = 0; i < n + 2; i++) {
        this.glow.spawn(x, y, z, dirx * speed * 0.5 + rand(-1, 1) * speed, rand(0.2, 1) * speed * 0.8, dirz * speed * 0.5 + rand(-1, 1) * speed,
          rand(0.2, 0.5), rand(0.06, 0.12), 0.02, 0xffffff, i % 3 ? 0xff7a1a : color, 20, 1.2, 1, 2.6);
      }
      if (Math.random() < 0.5) this.lit.spawn(x, y, z, rand(-4, 4), rand(2, 6), rand(-4, 4), rand(0.6, 1.1), 0.1, 0.08, 0x1c1c20, 0x1c1c20, 22, 0.2, 1);
    } else {
      for (let i = 0; i < n; i++) {
        this.glow.spawn(x, y, z, dirx * speed * 0.3 + rand(-1, 1) * speed * 0.5, rand(0.3, 1) * speed * 0.5, dirz * speed * 0.3 + rand(-1, 1) * speed * 0.5,
          rand(0.25, 0.55), rand(0.08, 0.14), 0.03, 0xffffff, i % 2 ? color : 0xffe8b0, 4, 2.5, 0, 1.8);
      }
    }
  }
  smoke(x, y, z, n = 4, size = 0.6, color) {
    if (this.sp.ok) { const hz = this.horror, m = Math.ceil(n * 0.5); // billowing scalloped puffs
      for (let i = 0; i < m; i++) this.spr('puff', x + rand(-0.3, 0.3) * size, y + rand(0.3) * size, z + rand(-0.3, 0.3) * size, rand(-0.9, 0.5), rand(1.2, 2.6), rand(-0.7, 0.7), hz ? rand(0.9, 1.6) : rand(0.45, 0.85), size * rand(0.32, 0.5), size * rand(0.8, 1.25), color ?? (hz ? 0x2c2930 : 0xfffaf2), hz ? 0x0c0b0e : 0xffe8f0, -0.5, 1.4, { k: hz ? 1 : 1.1, spin: rand(-1, 1) });
      n -= m; if (n <= 0) return; }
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
    if (this.sp.ok) { const m = Math.ceil(n * 0.5); for (let i = 0; i < m; i++) { const a = rand(6.28); this.spr('puff', x, 0.16, z, Math.cos(a) * rand(0.5, spread), rand(0.3, 1), Math.sin(a) * rand(0.5, spread), rand(0.3, 0.6), size * rand(0.4, 0.7), size * rand(0.9, 1.4), this.dustColor, this.dustColor, 0, 3, { k: 1, spin: rand(-1.5, 1.5) }); } n -= m; }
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
    for (let i = 0; i < n * 0.5; i++) { const a = rand(6.28), sp = rand(0.3, 1) * speed, c = colors[(Math.random() * colors.length) | 0]; this.spr(this.horror ? 'shard' : 'crumb', x, y, z, Math.cos(a) * sp, rand(4, 10), Math.sin(a) * sp, this.horror ? rand(1.6, 3) : rand(0.9, 1.5), rand(0.16, 0.3), 0.12, c, this.horror ? 0x141416 : c, 22, 0.2, { bounce: 1, k: this.horror ? 0.9 : 1.1 }); }
    if (this.horror) for (let i = 0; i < n * 0.6; i++) { const a = rand(6.28), sp = rand(0.3, 1) * speed; this.glow.spawn(x, y, z, Math.cos(a) * sp, rand(4, 10), Math.sin(a) * sp, rand(0.8, 1.8), 0.1, 0.03, 0xffc060, 0xff3a10, 18, 0.3, 1, 2.2); }
    else this._confetti(x, y, z, Math.round(n * 0.8), speed * 0.7);
  }
  fire(x, y, z, n = 3, size = 0.5) {
    if (!this.horror) { // nothing burns in the market: warm bubbles rise and pop
      if (Math.random() < 0.7) this.spr('bubble', x + rand(-0.3, 0.3), y, z + rand(-0.3, 0.3), rand(-0.3, 0.3), rand(0.9, 1.9), rand(-0.3, 0.3), rand(0.5, 0.9), size * 0.2, size * 0.42, 0xffffff, 0xffe08a, -0.2, 1.2, { k: 1.4, spin: 0 });
      for (let i = 0; i < n; i++) this.lit.spawn(x + rand(-0.3, 0.3), y, z + rand(-0.3, 0.3), rand(-0.3, 0.3), rand(0.8, 1.8), rand(-0.3, 0.3), rand(0.5, 0.9), size * 0.3, size * 0.5, 0xffe08a, 0xffc04a, -0.2, 1.2);
      if (Math.random() < 0.25) this.glow.spawn(x, y + 0.6, z, 0, rand(0.6, 1.2), 0, 0.4, 0.1, 0.02, 0xffffff, 0xfff0a0, 0, 0, 0, 1.6);
      return;
    }
    const [c0, c1, c2] = this.fireColors;
    for (let i = 0; i < n; i++) {
      this.glow.spawn(x + rand(-0.2, 0.2), y, z + rand(-0.2, 0.2), rand(-0.6, 0.6), rand(1.5, 3.5), rand(-0.6, 0.6), rand(0.25, 0.5), size * rand(0.5, 1), 0.05, c1, c2, 0, 1, 0, 1.9);
    }
    if (this.horror && Math.random() < 0.3) this.spr('ember', x, y + 0.3, z, rand(-1.5, 1.5), rand(2, 5), rand(-1.5, 1.5), rand(0.8, 1.6), 0.13, 0.03, c0, c2, -0.5, 0.4, { k: 2.4 });
  }
  // A blast in stages: flash, core, shockwave and debris, smoke, then the mark it leaves. Sized by radius.
  // Supports material profiles: 'honey', 'cryo', 'void', 'sauce', 'flour', 'acid', 'festive' (or standard).
  explosion(x, y, z, r = 2, opts = {}) {
    const hz = this.horror, q = this.q(), sq = Math.sqrt(r), prof = opts.profile || '';
    const PROF = {
      honey: hz ? [0xd8fff0, 0x3ef2b0, 0x0e8a5c] : [0xfff4a8, 0xf2a007, 0xb85e00],
      cryo: hz ? [0xffffff, 0x6fe8ff, 0x1a9ad8] : [0xffffff, 0xa8ecff, 0x4cc4f0],
      void: hz ? [0xf0d8ff, 0x9a4ef2, 0x2c0a52] : [0xf8e2ff, 0xa64ca6, 0x52186a],
      sauce: hz ? [0xfff0b0, 0xff6a1a, 0xa81c08] : [0xfff2c8, 0xe04828, 0x9e2414],
      flour: hz ? [0xfff6d8, 0xd8a868, 0x5a4838] : [0xffffff, 0xf6ead6, 0xd8b480],
      acid: hz ? [0xe8ff9a, 0x8ef22e, 0x2a7a14] : [0xfff4a8, 0xb4e034, 0x6ea820],
      festive: hz ? [0xffffff, 0xff8a3a, 0xff2a6a] : [0xffffff, 0xff8ab8, 0xffd24a],
    };
    const [c0, c1, c2] = opts.colors || PROF[prof] || this.fireColors;
    const gy = this.groundY ? this.groundY(x, z) : 0, baseY = Math.max(gy + 0.06, y - 0.12);
    // 0: ignition flash + 3D signature geometry
    this.hitFrame(x, y + 0.2, z, 0.8 + r * 0.88, prof === 'void' ? c1 : 0xffffff, prof === 'cryo' ? 'nova' : prof === 'void' || r >= 2.3 ? 'starburst' : hz ? 'burst' : 'splat', 0.09);
    this.ball(x, y, z, r * 0.5, 0.12, c0, c1, hz ? 3.2 : 1.45);
    this.light(x, y + 1.2, z, c1, (hz ? 28 : 10) + r * (hz ? 16 : 4.5), 0.42);
    this._L(x, y + 0.6, z, c1, clamp(0.55 + r * 0.34, 0.65, 2.3) * (hz ? 1 : 0.65), 4.5 + r * 3.4, 0.36 + r * 0.05);
    if (r >= 1.35) this._shock(x, y, z, clamp(r * 0.22, 0.22, 1) * (hz ? 1 : 0.62), 2.2 + r * 2.7);
    if (r >= 2.5) this.whiteFlash(clamp((r - 2) * 0.065, 0.04, 0.18) * (hz ? 1 : 0.55));
    this.shake(clamp(r * (hz ? 0.13 : 0.08), hz ? 0.06 : 0.04, hz ? 0.7 : 0.45) * (opts.shake ?? 1));
    if (prof === 'void') {
      this.ring(x, z, r * 1.55, r * 0.12, 0.24, c1, hz ? 2.5 : 1.9, 0.12);
      this.shockDome(x, baseY, z, r * 1.25, 0.22, c1, hz ? 2.2 : 1.65, true);
    } else if (prof === 'honey' || prof === 'sauce' || prof === 'acid') {
      this.crown(x, baseY, z, r * 0.95, 0.55 + r * 0.42, 0.34, c0, c1, hz ? 2.4 : 1.55);
      if (r >= 1.8) this.crown(x, baseY + 0.04, z, r * 0.56, 0.78 + r * 0.48, 0.26, 0xffffff, c0, hz ? 2.6 : 1.65);
    } else if (r >= 1.3) {
      this.shockDome(x, baseY, z, r * (prof === 'cryo' ? 1.15 : 1.05), 0.28, prof === 'festive' ? c1 : c0, hz ? 2.1 : 1.45, false);
    }
    if ((prof === 'flour' || (!prof && r >= 2.4)) && this._near(x, z, 'beam') === 0) { /* no white column on top of the player's frame */
      this.beam(x, baseY, z, x, baseY + 1.4 + r * 1.15, z, c0, 0.16 + r * 0.08, 0.18, hz ? 2.6 : 1.65);
    }
    // 1: secondary core & 3D spire/supernova choreography
    this.later(0.045, () => {
      if (prof === 'cryo') {
        const spN = Math.min(7, 4 + Math.round(r));
        for (let i = 0; i < spN; i++) {
          const a = (i / spN) * 6.283 + rand(-0.2, 0.2), reach = r * rand(0.65, 1.05), top = y + rand(0.7, 1.45) * sq;
          this.beam(x, y + 0.1, z, x + Math.cos(a) * reach, top, z + Math.sin(a) * reach, i % 2 ? c0 : c1, 0.09 + r * 0.025, 0.2, hz ? 2.9 : 1.85);
        }
      }
      if (hz) {
        this.ball(x, y, z, r * 0.68, 0.22, 0xffffff, c1, 2.85);
        this.ball(x + rand(-0.3, 0.3) * r, y + rand(0.2, 0.5) * r, z + rand(-0.3, 0.3) * r, r * 0.48, 0.34, c0, c2, 2.4);
        if (prof !== 'cryo') this.ball(x + rand(-0.4, 0.4) * r, y + rand(0.5, 0.9) * r, z + rand(-0.4, 0.4) * r, r * 0.36, 0.5, c1, c2, 1.85);
      } else {
        this.ball(x, y, z, r * 0.62, 0.24, c0, c1, 1.3);
        this.ball(x + rand(-0.3, 0.3) * r, y + rand(0.2, 0.5) * r, z + rand(-0.3, 0.3) * r, r * 0.4, 0.32, c1, c2, 1.18);
        const puffCol = prof === 'honey' ? 0xffe498 : prof === 'cryo' ? 0xdff8ff : prof === 'void' ? 0xe8c8ff : prof === 'acid' ? 0xe8ffa8 : prof === 'sauce' ? 0xffdcc0 : 0xfff8ee;
        for (let i = 0; i < (4 + r * 2.2) * q; i++) { const a = rand(6.28), d = rand(0.2, 0.8) * r; this.spr('puff', x + Math.cos(a) * d, y + rand(0, 0.6), z + Math.sin(a) * d, Math.cos(a) * rand(1, 3), rand(0.8, 2.4), Math.sin(a) * rand(1, 3), rand(0.45, 0.9), 0.28 + r * 0.1, 0.56 + r * 0.18, 0xffffff, puffCol, -0.4, 2.4, { k: 1.18 }); }
      }
    });
    // 2: shockwaves, horizon arcs, and material-specific ejecta
    this.later(0.085, () => {
      this.ring(x, z, r * 0.26, r * (hz ? 1.56 : 1.38), 0.32, c0, hz ? 2.3 : 1.85);
      this.ring(x, z, r * 0.16, r * 1.02, 0.46, c1, hz ? 1.6 : 1.5, 0.09);
      if (r >= 1.8 || prof === 'void' || prof === 'festive') {
        for (let s = 0; s < 2; s++) this.slashArc(x, y + 0.22 + s * 0.12, z, s * 3.14 + rand(-0.4, 0.4), r * 0.92, { spin: (s ? -1 : 1) * 1.7, tilt: (s ? 0.28 : -0.28), c0: 0xffffff, color: c1, T: 0.2, k: hz ? 2.6 : 1.65 });
      }
      const n = Math.min(34, Math.round((8 + r * 5.2) * q));
      if (prof === 'honey') {
        for (let i = 0; i < n; i++) {
          const a = rand(6.28), sp = rand(2.2, 7) * sq;
          const kind = hz ? (i % 4 === 0 ? 'crown' : i % 3 === 0 ? 'zap' : 'sliver') : (i % 5 === 0 ? 'crown' : i % 3 === 0 ? 'hex' : 'honey_drip');
          this.spr(kind, x, y + 0.25, z, Math.cos(a) * sp, rand(2.4, 7), Math.sin(a) * sp, rand(0.48, 1.0), rand(0.2, 0.34), 0.09, c0, i % 2 ? c1 : c2, hz ? 12 : 15, 1.05, { bounce: 1, along: kind === 'honey_drip' || kind === 'sliver' ? 1 : 0, keep: 1, k: hz ? 2.4 : 1.55 });
        }
      } else if (prof === 'cryo') {
        for (let i = 0; i < n; i++) {
          const a = rand(6.28), sp = rand(2.6, 7.6) * sq, kind = i % 3 === 0 ? 'diamond' : i % 2 ? 'flake' : 'shard';
          this.spr(kind, x, y + 0.25, z, Math.cos(a) * sp, rand(2.2, 6.8), Math.sin(a) * sp, rand(0.48, 1.0), rand(0.18, 0.32), 0.07, 0xffffff, i % 2 ? c1 : c2, 13, 1.15, { bounce: 1, keep: 1, k: hz ? 2.35 : 1.6 });
        }
      } else if (prof === 'void') {
        for (let i = 0; i < n; i++) {
          const a = rand(6.28), d = r * rand(0.85, 1.6), vx = -Math.cos(a) * d * 2.8, vz = -Math.sin(a) * d * 2.8;
          this.spr(i % 3 === 0 ? 'diamond' : i % 2 ? 'spiral' : 'swirl', x + Math.cos(a) * d, y + rand(0.1, 1.0), z + Math.sin(a) * d, vx, rand(-0.4, 1.5), vz, rand(0.4, 0.72), rand(0.2, 0.34), 0.05, c0, c1, 0, 1.4, { spin: (i % 2 ? 1 : -1) * 8, keep: 1, k: hz ? 2.5 : 1.6 });
        }
        this.later(0.12, () => {
          this.shockDome(x, baseY, z, r * 1.18, 0.24, c0, hz ? 2.5 : 1.75, false);
          this.hitFrame(x, y + 0.25, z, 0.65 + r * 0.65, 0xffffff, 'nova', 0.07);
        });
      } else if (prof === 'sauce') {
        for (let i = 0; i < n; i++) {
          const a = rand(6.28), sp = rand(2.4, 7.2) * sq, kind = hz ? (i % 3 === 0 ? 'crown' : i % 2 ? 'flame_lick' : 'shard') : (i % 5 === 0 ? 'crown' : i % 4 === 0 ? 'leaf' : i % 3 === 0 ? 'seed' : 'honey_drip');
          this.spr(kind, x, y + 0.25, z, Math.cos(a) * sp, rand(2.6, 7.4), Math.sin(a) * sp, rand(0.48, 1.0), rand(0.18, 0.32), 0.08, !hz && i % 4 === 0 ? 0x6bbf44 : c1, c2, 16, 0.9, { bounce: 1, along: kind === 'honey_drip' ? 1 : 0, keep: kind === 'crown' ? 1 : 0, k: hz ? 2.3 : 1.45 });
        }
      } else if (prof === 'flour') {
        for (let i = 0; i < n; i++) {
          const a = rand(6.28), sp = rand(2.6, 7.6) * sq;
          this.spr(i % 2 ? 'puff' : (hz ? 'shard' : 'crumb'), x, y + 0.22, z, Math.cos(a) * sp, rand(1.6, 6), Math.sin(a) * sp, rand(0.52, 1.1), i % 2 ? 0.3 : 0.2, i % 2 ? 0.68 : 0.09, c0, i % 2 ? c1 : c2, i % 2 ? -0.25 : 17, i % 2 ? 2.6 : 0.6, { bounce: i % 2 ? 0 : 1, k: hz ? 1.85 : 1.25 });
        }
      } else if (prof === 'acid') {
        for (let i = 0; i < n; i++) {
          const a = rand(6.28), sp = rand(2, 6) * sq, kind = i % 4 === 0 ? 'crown' : i % 3 === 0 ? 'plus' : i % 2 ? 'bubble' : 'honey_drip';
          this.spr(kind, x, y + 0.22, z, Math.cos(a) * sp, rand(2, 5.8), Math.sin(a) * sp, rand(0.48, 1.0), rand(0.18, 0.3), kind === 'bubble' ? 0.32 : 0.08, c0, i % 2 ? c1 : c2, kind === 'bubble' ? -1.3 : 14, 1.2, { bounce: kind !== 'bubble' ? 1 : 0, spin: 0, keep: 1, k: hz ? 2.3 : 1.55 });
        }
      } else if (prof === 'festive') {
        this._confetti(x, y + 0.3, z, Math.round((10 + r * 7) * q), 4.5 + r * 2.2);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283 + rand(-0.12, 0.12), sp = rand(3.2, 8.2) * sq, fc = CONFETTI[i % CONFETTI.length];
          this.spr(i % 3 === 0 ? 'star' : i % 2 ? 'petal' : 'diamond', x, y + 0.3, z, Math.cos(a) * sp, rand(2.5, 7.5), Math.sin(a) * sp, rand(0.45, 0.95), rand(0.2, 0.34), 0.06, 0xffffff, fc, 9, 1.4, { bounce: 1, keep: 1, k: hz ? 2.5 : 1.75 });
        }
      } else if (hz) {
        if (r >= 2.0) this.ring(x, z, r * 0.45, r * 2.15, 0.42, 0xffffff, 1.05, 0.11);
        for (let i = 0; i < n; i++) { const a = rand(6.28), sp = rand(2.2, 8.4) * r; this.glow.spawn(x, y + 0.2, z, Math.cos(a) * sp, rand(1.2, 7.4) * sq, Math.sin(a) * sp, rand(0.28, 0.74), rand(0.16, 0.32) * sq, 0.03, c0, c2, 12, 2.2, 1, 2.5); }
        if (!opts.noDebris) this.debris(x, y + 0.3, z, Math.round((4 + r * 3.2) * q), opts.debris, 5.5 + r * 2.5);
        for (let i = 0; i < (5 + r * 3) * q; i++) { const a = rand(6.28), sp = rand(3, 6) * sq; this.lit.spawn(x + Math.cos(a) * r * 0.4, 0.2, z + Math.sin(a) * r * 0.4, Math.cos(a) * sp, rand(0.2, 0.9), Math.sin(a) * sp, rand(0.5, 0.9), 0.3, 0.7 + r * 0.15, this.dustColor, this.dustColor, -0.1, 3.2); }
      } else {
        if (opts.confetti) this._confetti(x, y + 0.3, z, Math.round((8 + r * 6) * q), 4 + r * 2);
        for (let i = 0; i < n; i++) { const a = rand(6.28), sp = rand(2.2, 6.5) * sq; this.spr(i % 3 === 0 ? 'petal' : i % 2 ? 'star' : 'crumb', x, y + 0.2, z, Math.cos(a) * sp, rand(2.2, 6.4), Math.sin(a) * sp, rand(0.34, 0.7), 0.19, 0.06, c0, i % 2 ? c1 : c2, 12, 1.8, { bounce: 1, k: 1.6 }); }
        if (!opts.noDebris && opts.debris) for (let i = 0; i < 2 + r * 2; i++) { const a = rand(6.28), sp = rand(2, 7); const c = opts.debris[(Math.random() * opts.debris.length) | 0]; this.lit.spawn(x, y + 0.3, z, Math.cos(a) * sp, rand(4, 9), Math.sin(a) * sp, rand(0.9, 1.5), rand(0.14, 0.28), 0.12, c, c, 20, 0.3, 1); }
      }
    });
    // 3: smoke (war) or steam and glints (market)
    this.later(0.2, () => {
      if (prof === 'cryo') {
        this.burst('diamond', x, y + 0.4, z, Math.max(3, Math.round(r * 2)), [0xffffff, c1], { speed: 2.2, up: 2.4, life: 0.5, size: 0.2, grav: 2, keep: 1, k: hz ? 2.2 : 1.65 });
        if (!opts.noSmoke) this.smoke(x, y + 0.25, z, Math.round((2 + r * 1.5) * q), 0.48 + r * 0.2, hz ? 0x8fd8f0 : 0xe8faff);
      } else if (prof === 'festive') {
        this._stars(x, y + 0.5, z, Math.round(6 + r * 3), r * 0.95);
        if (!opts.noSmoke) this.smoke(x, y + 0.4, z, Math.round((2 + r * 1.2) * q), 0.46 + r * 0.18, 0xfff6fa);
      } else if (hz) {
        for (let i = 0; i < r * 2.5 * q; i++) this.glow.spawn(x + rand(-r, r) * 0.6, y + rand(1, 2.5), z + rand(-r, r) * 0.6, rand(-1, 1), rand(0.5, 2), rand(-1, 1), rand(1.0, 2.2), 0.08, 0.02, c0, c2, 1.2, 0.3, 0, 2);
        if (!opts.noSmoke) this.smoke(x, y + 0.3, z, Math.round((3 + r * 2) * q), 0.55 + r * 0.24);
      } else {
        if (prof === 'honey') this.burst('hex', x, y + 0.5, z, Math.max(3, Math.round(r * 2)), [0xfff0a0, 0xf2a922], { speed: 1.8, up: 2, life: 0.6, size: 0.2, grav: -0.3, keep: 1, k: 1.6 });
        if (!opts.noSmoke) this.smoke(x, y + 0.4, z, Math.round((2 + r * 1.4) * q), 0.48 + r * 0.18, prof === 'honey' ? 0xfff0c8 : prof === 'void' ? 0xf2dcff : undefined);
      }
    });
    // 4: what it leaves behind
    this.later(0.3, () => {
      const decCol = hz
        ? (prof === 'cryo' ? 0x163244 : prof === 'void' ? 0x180828 : prof === 'acid' ? 0x182a10 : prof === 'honey' ? 0x0e241c : undefined)
        : (prof === 'honey' ? 0xd9860b : prof === 'cryo' ? 0xcff2ff : prof === 'void' ? 0x7a3490 : prof === 'sauce' ? c1 : prof === 'flour' ? 0xf6ecdc : prof === 'acid' ? 0xa6d830 : opts.colors ? c1 : undefined);
      if (hz) {
        if (!opts.noDecal) { this.decal(x, z, r * rand(0.6, 0.9), decCol); if (r > 1.6) this.decal(x + rand(-r, r) * 0.5, z + rand(-r, r) * 0.5, r * rand(0.25, 0.45), decCol ?? 0x1a0808); }
        if (r >= 1.7 && !opts.noSmoke && prof !== 'cryo' && prof !== 'void') this.burn(x, y - 0.3, z, r * 0.4, rand(1.5, 3));
      } else if (!opts.noDecal) {
        this.decal(x, z, r * rand(0.45, 0.68), decCol);
        for (let i = 0; i < 3; i++) { const a = rand(6.28), d = r * rand(0.7, 1.3); this.decal(x + Math.cos(a) * d, z + Math.sin(a) * d, r * rand(0.12, 0.24), decCol); }
      }
    });
    if (r >= 2.4 && !opts.noSmoke && prof !== 'cryo' && q > 0.5) for (let i = 1; i <= 3; i++) this.later(0.3 + i * 0.28, () => this.smoke(x + rand(-0.4, 0.4) * r, y + 0.6 + i * 0.5, z + rand(-0.4, 0.4) * r, 2, 0.6 + r * 0.22));
  }

  // ---------- staging, lights and distortion ----------
  later(t, fn) { if (this.sched.length < 160) this.sched.push({ t, fn }); else fn(); }
  // detail scale from the renderer's quality setting (1 = full)
  q() { const v = this.px && this.px.quality; return typeof v === 'number' ? clamp(v, 0.35, 1) : v === 'low' ? 0.45 : v === 'medium' ? 0.7 : 1; }
  // how much of a flash / shake / distortion the player asked to keep (px.reduce: true = reduce, or 0..1 amount to remove)
  _keep(key) { const r = this.px && this.px.reduce && this.px.reduce[key]; return r === true ? 0.2 : typeof r === 'number' ? clamp(1 - r, 0, 1) : 1; }
  _L(x, y, z, color, intensity = 1, radius = 6, life = 0.15) { const p = this.px; { const nr = this._near(x, z, 'lt'); if (nr === 2) return; if (nr === 1) intensity = Math.min(intensity, 0.7); } if (p && p.addLight) p.addLight(x, y, z, color, intensity * (life < 0.12 ? this._keep('flash') : 1), radius, life); }
  _shock(x, y, z, strength = 0.5, radius = 6) { const p = this.px; if (p && p.shock) { const k = this._keep('distortion'); if (k > 0) p.shock(x, y, z, strength * k, radius); } }
  _haze(x, y, z, strength = 0.3, radius = 2, life = 0.4) { const p = this.px; if (p && p.haze) { const k = this._keep('distortion'); if (k > 0) p.haze(x, y, z, strength * k, radius, life); } }
  // a brief whiteout on the heaviest hits, budgeted so stacked hits cannot strobe
  whiteFlash(a) { const p = this.px; if (!p || !p.fx) return; const t = this.time; if (t - (this._wfT ?? -9) < 0.25) return; this._wfT = t; if (!this.horror) a = Math.min(a, 0.2); p.fx.flash = Math.max(p.fx.flash || 0, a * this._keep('flash')); } // the market never whites out

  // ---------- hit confirmation art ----------
  // A shaped flash that faces the camera for a few frames: 'burst', 'splat', 'slash', 'starburst', 'nova'.
  hitFrame(x, y, z, size = 1, color = 0xffffff, kind, T = 0.09) {
    const H = this.hf[kind || (this.horror ? 'burst' : 'splat')]; if (!H) return;
    { const nr = this._near(x, z, 'hf'); if (nr === 2) return; if (nr === 1) size = Math.min(size, 1.3); }
    const i = H.i++ % H.max, o = H.it[i];
    o.x = x; o.y = y; o.z = z; o.s = size * (0.75 + 0.25 * this._keep('flash')); o.t = 0; o.T = T; o.rot = rand(6.28);
    _c.set(color).multiplyScalar(this.horror ? 2.2 : 1.5); o.r = _c.r; o.g = _c.g; o.b = _c.b; H.live = true;
  }

  // ---------- ribbons, crowns & shock domes ----------
  // A volumetric crossed-fin streak behind a fast shot: call once per frame per shot.
  streak(x, y, z, ang, len, wid, color, k = 1.6) {
    const S = this.st; if (S.n >= S.max) return;
    const o = S.n++ * 16, m = S.m.instanceMatrix.array, s = Math.sin(ang), c = Math.cos(ang), wy = wid * 0.76;
    m[o] = c * wid; m[o + 1] = 0; m[o + 2] = -s * wid; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = wy; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = s * len; m[o + 9] = 0; m[o + 10] = c * len; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    _c.set(color); const cl = /** @type {THREE.InstancedBufferAttribute} */ (S.m.instanceColor).array, j = (o / 16) * 3; cl[j] = _c.r * k; cl[j + 1] = _c.g * k; cl[j + 2] = _c.b * k;
  }
  // 3D directional ribbon oriented along an arbitrary (dx, dy, dz) velocity vector (lobbed arcs, falling meteors, angled beams).
  streak3D(x, y, z, dx, dy, dz, len, wid, color, k = 1.6) {
    const S = this.st; if (S.n >= S.max) return;
    const l = Math.hypot(dx, dy, dz) || 1, fx = dx / l, fy = dy / l, fz = dz / l;
    S.f.set(fx, fy, fz);
    if (Math.abs(fy) > 0.94) S.r.set(1, 0, 0); else S.r.set(fz, 0, -fx).normalize();
    S.u.crossVectors(S.f, S.r).normalize();
    const o = S.n++ * 16, m = S.m.instanceMatrix.array, wy = wid * 0.78;
    m[o] = S.r.x * wid; m[o + 1] = S.r.y * wid; m[o + 2] = S.r.z * wid; m[o + 3] = 0;
    m[o + 4] = S.u.x * wy; m[o + 5] = S.u.y * wy; m[o + 6] = S.u.z * wy; m[o + 7] = 0;
    m[o + 8] = fx * len; m[o + 9] = fy * len; m[o + 10] = fz * len; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    _c.set(color); const cl = /** @type {THREE.InstancedBufferAttribute} */ (S.m.instanceColor).array, j = (o / 16) * 3; cl[j] = _c.r * k; cl[j + 1] = _c.g * k; cl[j + 2] = _c.b * k;
  }
  // 3D scalloped liquid/energy splash coronet erupting upward and outward.
  crown(x, y, z, r = 1.2, h = 0.9, T = 0.3, c0 = 0xffffff, c1 = 0xffb040, k) {
    const C = this.crowns; if (!C) return;
    if (!this.horror) { c0 = cozyCol(c0); c1 = cozyCol(c1); }
    const i = C.i++ % C.max, o = C.it[i];
    o.x = x; o.y = y; o.z = z; o.r = r; o.h = h; o.ang = rand(6.28); o.t = 0; o.T = T;
    o.c0.set(c0); o.c1.set(c1); o.k = k ?? (this.horror ? 2.4 : 1.55); C.live = true;
  }
  // 3D hemisphere shockwave shell (expanding blast dome, or imploding gravity lens when implode=true).
  shockDome(x, y, z, r = 1.8, T = 0.26, color = 0xffffff, k, implode = false) {
    const D = this.domes; if (!D) return;
    { const nr = this._near(x, z, 'dome'); if (nr === 2) return; if (nr === 1) r = Math.min(r, 1.6); }
    if (!this.horror) color = cozyCol(color);
    const i = D.i++ % D.max, o = D.it[i];
    o.x = x; o.y = y; o.z = z; o.r = r; o.t = 0; o.T = T; o.imp = implode;
    o.col.set(color); o.k = k ?? (this.horror ? 2.1 : 1.45); D.live = true;
  }

  // Curved crescent blade smear: whips across `spin` radians, tilts by `tilt`, and optionally flies outward via `vx, vz, r0`.
  /** @param {number} x @param {number} y @param {number} z @param {number} ang @param {number} r @param {any} [opts] */
  slashArc(x, y, z, ang, r, opts = {}) {
    const S = this.sl; if (!S) return;
    const i = S.i++ % S.max, o = S.it[i];
    o.x = x; o.y = y; o.z = z;
    o.vx = opts.vx ?? 0; o.vz = opts.vz ?? 0; o.r0 = opts.r0 ?? -1;
    o.rx = r * (opts.wide ?? 1); o.rz = r * (opts.reach ?? 1);
    o.ang = ang; o.spin = opts.spin ?? 0.9; o.tilt = opts.tilt ?? 0;
    o.t = 0; o.T = opts.T ?? 0.14;
    o.c0.set(opts.c0 ?? 0xffffff); o.c1.set(opts.color ?? 0xffe08a);
    o.k = opts.k ?? (this.horror ? 2.5 : 1.55);
    S.live = true;
  }

  // ---------- destruction spectacle ----------
  // A wall of dust thrown up along a line (a toppled tower, a collapsing wall).
  dustCurtain(x, z, dx, dz, len, h = 2) {
    const n = Math.min(30, Math.round((6 + len * 2.2) * this.q())), hz = this.horror, c0 = hz ? 0x4a464e : this.dustColor, c1 = hz ? 0x1a181c : 0xfff4e6;
    for (let i = 0; i < n; i++) { const u = Math.random(), sx = -dz * rand(-1, 1), sz = dx * rand(-1, 1);
      this.lit.spawn(x + dx * len * u + sx * 0.5, rand(0.1, 0.5), z + dz * len * u + sz * 0.5, sx * rand(1.5, 4), rand(0.8, 2.2) * Math.sqrt(h), sz * rand(1.5, 4), rand(0.9, 1.9), rand(0.4, 0.7), rand(1.1, 1.9), c0, c1, -0.25, 2.2); }
    this._haze(x + dx * len * 0.5, 1, z + dz * len * 0.5, 0.2, 2 + len * 0.5, 0.8);
  }
  // Glass (war) or crockery (market) going everywhere.
  shatter(x, y, z, n = 8, speed = 6) {
    n = Math.round(n * this.q());
    if (this.sp.ok) { const m = Math.ceil(n * 0.6), hz = this.horror; for (let i = 0; i < m; i++) { const a = rand(6.28), sp = rand(0.3, 1) * speed; this.spr('shard', x, y, z, Math.cos(a) * sp, rand(2, 7), Math.sin(a) * sp, rand(0.6, 1.2), rand(0.14, 0.26), 0.06, 0xffffff, hz ? 0x9ae8ff : [0xdfeeff, 0x9ad0ff, 0xffe0ea][i % 3], 20, 0.5, { bounce: 1, k: hz ? 2.2 : 1.2 }); } n -= m; }
    if (this.horror) { for (let i = 0; i < n; i++) { const a = rand(6.28), sp = rand(0.3, 1) * speed; this.glow.spawn(x, y, z, Math.cos(a) * sp, rand(2, 7), Math.sin(a) * sp, rand(0.5, 1.1), rand(0.07, 0.15), 0.03, 0xffffff, i % 2 ? 0x9ae8ff : 0xcfefff, 20, 0.6, 1, 2.3); } }
    else { const C = [0xffffff, 0xdfeeff, 0x9ad0ff, 0xffe0ea]; for (let i = 0; i < n; i++) { const a = rand(6.28), sp = rand(0.3, 1) * speed, c = C[i % 4]; this.lit.spawn(x, y, z, Math.cos(a) * sp, rand(3, 8), Math.sin(a) * sp, rand(0.9, 1.6), rand(0.1, 0.2), 0.09, c, c, 20, 0.4, 1); } this._stars(x, y, z, 2, 0.6); }
    this.hitFrame(x, y, z, 0.8, this.horror ? 0xcfefff : 0xffffff, 'burst', 0.07);
  }
  // Live cable ends whipping about (war) or a string of bunting flags fluttering down (market).
  cableFall(x, y, z) {
    if (this.horror) { this.sparks(x, y, z, 5, 0x9ae8ff, 8); this._L(x, y, z, 0x9ae8ff, 0.9, 5, 0.12); this.later(0.18, () => { this.sparks(x + rand(-0.6, 0.6), Math.max(0.3, y - 1), z + rand(-0.6, 0.6), 4, 0x9ae8ff, 6); this._L(x, y - 1, z, 0x9ae8ff, 0.7, 4, 0.1); }); }
    else for (let i = 0; i < 4; i++) { const c = CONFETTI[(Math.random() * CONFETTI.length) | 0]; this.lit.spawn(x + rand(-0.5, 0.5), y, z + rand(-0.5, 0.5), rand(-0.8, 0.8), rand(-0.2, 0.6), rand(-0.8, 0.8), rand(1.2, 2), 0.22, 0.2, c, c, 3, 2.6, 1); }
  }
  // Lingering fire (horror) or a column of happy bubbles (cozy).
  burn(x, y, z, r, T) { if (this.fires.length < 14) this.fires.push({ x, y: Math.max(0.2, y), z, r, t: T, acc: 0 }); }
  // ---------- pixel-sheet helpers ----------
  // A glow in steps: a solid core and two dithered bands, never a smooth blur.
  halo(x, y, z, size = 0.6, color = 0xffffff, T = 0.14) { if (this._thin()) return; { const nr = this._near(x, z, 'halo'); if (nr === 2) return; if (nr === 1) size = Math.min(size, 0.6); } this.sp.spawn('halo', x, y, z, 0, 0, 0, T, size, size * 1.3, color, color, 0, 0, { spin: 0, rot: 0, k: this.horror ? 1.6 : 1.25 }); }
  // Market: nobody is wrecked, they wake up. A yawn of steam, sleep bubbles popping, then a cup of tea.
  wake(x, z, r = 1) {
    if (this.horror) return;
    this.pri(2, () => {
      for (let i = 0; i < 5; i++) this.spr('bubble', x + rand(-r, r) * 0.6, 1 + rand(1.2), z + rand(-r, r) * 0.6, rand(-0.3, 0.3), rand(0.6, 1.4), rand(-0.3, 0.3), rand(0.5, 1), 0.2, 0.3, 0xffffff, 0xc9e8ff, -0.2, 1, { spin: 0 });
      for (let i = 0; i < 3; i++) this.spr('puff', x + rand(-0.4, 0.4), 1.6, z + rand(-0.4, 0.4), rand(-0.4, 0.4), rand(0.8, 1.6), rand(-0.4, 0.4), rand(0.6, 1), 0.3, 0.55, 0xffffff, 0xfff2e2, -0.3, 1.6, { spin: 0 });
    });
    for (let i = 0; i < 3; i++) this.later(0.1 + i * 0.24, () => this.pri(2, () => this.spr('zzz', x + 0.4 + i * 0.4, 2.3 + i * 0.5, z, 0.25, 0.8, 0, 1.1, 0.26 + i * 0.06, 0.3 + i * 0.06, 0xffffff, 0xc9e8ff, -0.1, 0.6, { spin: 0, rot: 0 })));
    this.later(0.8, () => this.pri(2, () => { this.spr('cup', x, 1.5, z, 0, 0.6, 0, 1.7, 0.45, 0.45, 0xffffff, 0xfff4e0, 0, 1.2, { spin: 0, rot: 0 }); this.spr('puff', x + 0.1, 2.1, z, 0.1, 0.8, 0, 0.9, 0.2, 0.3, 0xffffff, 0xffffff, -0.2, 1, { spin: 0 }); }));
  }
  // A mark that stays where a hard hit landed and rides on the target: a crack (war) or a sticking plaster (market).
  scar(t, x, y, z) {
    if (!t || t.alive === false || !this.sp.pix) return;
    const S = this.scars; let n = 0; for (const s of S) if (s.t === t) n++;
    if (n >= 4 || S.length >= 60) return;
    const h = t.heading ?? t.aim ?? 0, R = (t.radius || 1) * 0.6; let dx = x - t.x, dz = z - t.z; const d = Math.hypot(dx, dz) || 1; if (d > R) { dx *= R / d; dz *= R / d; }
    const c = Math.cos(h), sn = Math.sin(h);
    S.push({ t, lx: dx * c - dz * sn, lz: dx * sn + dz * c, y: clamp(y, 0.9, 2.4) * Math.max(1, (t.radius || 1) * 0.8), age: 0 });
  }

  // What is left where a frame went down.
  wreck(x, z, r) {
    if (this.horror) {
      this.burn(x, 0.3, z, r * 0.7, rand(4, 7));
      this.decal(x + rand(-1, 1), z + rand(-1, 1), r * rand(0.8, 1.2), 0x160606);
      for (let i = 0; i < 3 + r * 2; i++) { const a = rand(6.28), sp = rand(1, 4); this.lit.spawn(x, 0.8, z, Math.cos(a) * sp, rand(3, 7), Math.sin(a) * sp, rand(5, 8), rand(0.3, 0.55) * Math.sqrt(r), 0.3, 0x2a2c30, 0x0e0e10, 24, 0.1, 1); }
    } else {
      this.burn(x, 0.3, z, r * 0.6, 1.2);
      this._stars(x, 1.2, z, 6, r);
      this.wake(x, z, r);
    }
  }
  // Something heavy arriving.
  land(x, z, r = 1) {
    const gy = this.groundY ? this.groundY(x, z) : 0;
    this._shock(x, 0.3, z, clamp(0.25 + r * 0.2, 0.2, 0.9) * (this.horror ? 1 : 0.6), 3 + r * 2.5); this._L(x, 0.8, z, this.horror ? 0xff7a2a : 0xffe0c8, 0.8 + r * 0.3, 5 + r * 2, 0.25);
    this.shockDome(x, gy + 0.04, z, 1.3 + r * 0.85, 0.26, this.horror ? 0xff7a2a : 0xffc0dc, this.horror ? 1.9 : 1.35, false);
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

  // ---------- footsteps and rolling gear: what a frame kicks up depends on its legs and on the ground ----------
  // o = { leg: part id, floor: district floor kind, wet: 0..1, edge: distance to the water's edge, heavy }
  step(x, z, a, o = {}) {
    const hz = this.horror, big = o.heavy ? 1.35 : 1, G = FLOORS[o.floor] || FLOORS.plaza, fam = LEGFAM[o.leg] || 'foot', pc = hz ? 0x0c0c10 : G.print, T = hz ? 7 : 5;
    if (fam === 'claw') for (let i = -1; i <= 1; i++) this.mark(x + Math.sin(a + i * 0.5) * 0.24, z + Math.cos(a + i * 0.5) * 0.24, 0.06 * big, 0.17 * big, a + i * 0.5, pc, T);
    else if (fam === 'pad') this.mark(x, z, 0.2 * big, 0.2 * big, 0, pc, T);
    else if (fam === 'slab') { this.mark(x, z, 0.42 * big, 0.42 * big, a, pc, T + 2); this.shake(0.03); }
    else if (fam === 'flip') this.mark(x, z, 0.38 * big, 0.2 * big, a, pc, T);
    else if (fam === 'tent') this.mark(x, z, 0.09, 0.42 * big, a + rand(-0.6, 0.6), pc, T);
    else this.mark(x, z, 0.21 * big, 0.3 * big, a, pc, T);
    if ((o.wet || 0) > 0.3 || (o.edge ?? 9) < 1.2) { // wet ground: a ripple and a few drops
      this.ring(x, z, 0.15, 0.7 * big, 0.3, hz ? 0x4ad8ff : 0xdff6ff, 1.2, 0.05);
      this.burst('drip', x, 0.15, z, 2, hz ? 0x4ad8ff : 0xbfefff, { speed: 1.6, up: 3, life: 0.4, size: 0.13, grav: 12, along: 1 });
    } else this.burst(hz ? G.war : G.shape, x, 0.14, z, o.heavy ? 3 : 2, hz ? G.warC : G.kick, { speed: 1.5, up: hz ? 2.2 : 1.4, life: 0.45, size: G.size * big, end: G.size * big * (G.shape === 'puff' ? 2 : 0.4), grav: G.shape === 'puff' ? 0 : 9, drag: 2.5, bounce: G.shape !== 'puff', k: hz ? 1.6 : 1.05 });
  }
  // called a few times a second while tracks, wheels, a ball, a tail or a hover skirt is moving
  roll(x, z, a, o = {}) {
    const hz = this.horror, fam = LEGFAM[o.leg], G = FLOORS[o.floor] || FLOORS.plaza, pc = hz ? 0x0c0c10 : G.print, sx = Math.cos(a), sz = -Math.sin(a), wet = (o.wet || 0) > 0.3 || (o.edge ?? 9) < 1.2;
    this._rollN = (this._rollN || 0) + 1;
    if (fam === 'track') { for (const s of [-0.62, 0.62]) this.mark(x + sx * s, z + sz * s, 0.2, 0.34, a, pc, 6); if (this._rollN % 2 === 0) this.burst(hz ? G.war : 'crumb', x - Math.sin(a) * 0.9, 0.12, z - Math.cos(a) * 0.9, 2, hz ? G.warC : G.kick, { speed: 1.4, up: 2.4, life: 0.5, size: 0.11, grav: 12, bounce: 1, dirx: -Math.sin(a) * 0.6, dirz: -Math.cos(a) * 0.6, k: hz ? 1.6 : 1.05 }); }
    else if (fam === 'wheel') { for (const s of [-0.5, 0.5]) this.mark(x + sx * s, z + sz * s, 0.06, 0.34, a, pc, 5); }
    else if (fam === 'ball') this.mark(x, z, 0.34, 0.4, a, pc, 4);
    else if (fam === 'tail') { const w = Math.sin(this.time * 9) * 0.34; this.mark(x + sx * w, z + sz * w, 0.14, 0.36, a + Math.cos(this.time * 9) * 0.5, pc, 5); }
    else if (fam === 'hover') { if (this._rollN % 3 === 0) this.ring(x, z, 0.5, 1.5, 0.35, hz ? 0x4ad8ff : wet ? 0xdff6ff : 0xffffff, 1, 0.05); for (const s of [-1, 1]) this.spr(wet ? 'drip' : 'puff', x + sx * s * 0.6, 0.16, z + sz * s * 0.6, sx * s * 2.6, wet ? 2 : 0.4, sz * s * 2.6, 0.4, 0.12, wet ? 0.05 : 0.34, hz ? 0x3a4652 : wet ? 0xbfefff : G.kick[0], undefined, wet ? 10 : 0, 2.4, { k: hz ? 1.4 : 1.05, along: wet ? 1 : 0 }); }
    if (wet && fam !== 'hover' && this._rollN % 2 === 0) this.burst('drip', x, 0.15, z, 2, hz ? 0x4ad8ff : 0xbfefff, { speed: 2, up: 3, life: 0.4, size: 0.12, grav: 12, along: 1 });
  }

  // ---------- feedback for the moments that used to pass silently ----------
  // kind: 'block' (a hit that did nothing), 'kill', 'ally' (a friend was hit), 'cover' (your shot stopped on scenery), 'graze', 'dodge'
  feedback(kind, t, info = {}, g) {
    const now = this.time, hz = this.horror, x = info.x ?? t.x, z = info.z ?? t.z, y = info.y ?? 1.6, A = g && g.audio, say = (txt, cls, hgt = 3.2) => { if (g && g.floatText) g.floatText(t.x, hgt, t.z, txt, cls); };
    if (kind === 'block') { if (now - (t._fbT ?? -9) < 0.6) return; t._fbT = now;
      this.hitFrame(x, y, z, 0.7, 0xd8dce4, 'slash', 0.1); this.pri(2, () => this.burst('chevron', x, y, z, 3, 0xd8dce4, { speed: 5, up: 2, life: 0.35, size: 0.2, grav: 4, along: 1 }));
      if (A) A.play('shield', { vol: 0.35, pitch: 1.8 }); say(hz ? 'NO EFFECT' : 'Blocked!', 'warn', (t.radius || 1) * 2 + 2);
    } else if (kind === 'kill') {
      this.hitFrame(t.x, 1.7, t.z, 1.1 + (t.radius || 1) * 0.5, hz ? 0xffe0a0 : 0xffffff, 'burst', 0.12);
      this.pri(2, () => this.burst(hz ? 'sliver' : 'star', t.x, 1.7, t.z, 6, hz ? 0xffb060 : [0xffe37a, 0xff9ad0, 0x9ae8ff], { speed: 7, up: 5, life: 0.6, size: 0.24, grav: 9, along: hz ? 1 : 0 }));
    } else if (kind === 'ally') { if (now - (t._fbT ?? -9) < 0.25) return; t._fbT = now; this.burst('spark', x, y, z, 2, hz ? 0xff5a3a : 0xffc0dc, { speed: 3, up: 2.5, life: 0.35, size: 0.16 });
    } else if (kind === 'cover') { if (now - (this._cvT ?? -9) < 0.14) return; this._cvT = now; if (A) A.play('ehit', { vol: 0.22, pitch: 0.55 });
    } else if (kind === 'graze') { if (now - (this._gzT ?? -9) < 0.45) return; this._gzT = now;
      this.pri(2, () => this.burst('spark', t.x, 2, t.z, 4, hz ? 0x9ae8ff : 0xffe37a, { speed: 4, up: 3, life: 0.4, size: 0.2 })); if (A) A.play('chime', { vol: 0.25, pitch: 1.9 }); say(hz ? 'GRAZE' : 'Close!', hz ? 'grim' : 'cozy');
    } else if (kind === 'dodge') { if (now - (this._ddT ?? -9) < 0.8) return; this._ddT = now; say(hz ? 'EVADED' : 'Whoosh!', hz ? 'grim' : 'cozy'); }
  }

  update(dt) {
    if (this.sched.length) { const S = this.sched; for (let i = S.length - 1; i >= 0; i--) { const e = S[i]; e.t -= dt; if (e.t <= 0) { S[i] = S[S.length - 1]; S.pop(); e.fn(dt); } } }
    this.lit.update(dt);
    this.glow.update(dt);
    { const p = this.px, cam = p && p.camera; // sprites snap to whole art pixels: tell them how big one is
      if (cam && cam.isOrthographicCamera && p.ih) this.sp.texel = (cam.top - cam.bottom) / (cam.zoom || 1) / p.ih;
      if (p && p.fxFlags && p.fxFlags.pixSprites === false) this.sp.usePix = false; }
    if (this.scars.length) { const S = this.scars, hz = this.horror;
      for (let i = S.length - 1; i >= 0; i--) { const s = S[i], t = s.t; if (!t.alive) { S[i] = S[S.length - 1]; S.pop(); continue; } s.age += dt;
        const h = t.heading ?? t.aim ?? 0, c = Math.cos(h), sn = Math.sin(h);
        this.sp.still(hz ? 'crack' : 'plaster', t.x + s.lx * c + s.lz * sn, s.y + (t.gy || 0), t.z - s.lx * sn + s.lz * c, 0.22, s.age < 0.07 ? 0xffffff : hz ? 0x16121a : 0xfff4e6, s.age < 0.07 ? 0 : 1, (t.radius || 1) * 1.3); } }
    this.sp.update(dt, this.px && this.px.camera);
    { const B = this._nb; if (B) { B.hf = Math.min(2, B.hf + dt * 6); B.ball = Math.min(2, B.ball + dt * 5); B.dome = Math.min(1, B.dome + dt * 3); B.halo = Math.min(2, B.halo + dt * 6); B.lt = Math.min(2, B.lt + dt * 5); } }
    { const l = this._load(); if (l > this.bud.peak) this.bud.peak = l; }
    { const S = this.st; S.m.count = S.n; if (S.n) { upInst(S.m.instanceMatrix, S.n * 16); upInst(/** @type {THREE.InstancedBufferAttribute} */ (S.m.instanceColor), S.n * 3); } S.n = 0; }
    { const S = this.sl; if (S && S.live) { let n = 0;
      for (let i = 0; i < S.max; i++) { const o = S.it[i];
        if (o.t < o.T) { o.t += dt; const u = o.t / o.T;
          if (u < 1) {
            const out = o.r0 >= 0, e = 1 - (1 - u) * (1 - u);
            const pop = u > 0.74 ? Math.max(0.02, (1 - u) / 0.26) : 1;
            const sc = (out ? o.r0 + (1 - o.r0) * e : u < 0.25 ? 0.65 + u * 1.4 : Math.max(0.02, 1 - (u - 0.25) * 0.52)) * pop;
            const sz = sc * (out && u > 0.6 ? 0.55 + 0.45 * pop : 1);
            S.e.set(0, o.ang + o.spin * (out ? u * 0.45 : u - 0.4), o.tilt); S.q.setFromEuler(S.e);
            S.mat.compose(_v.set(o.x + o.vx * o.t, o.y, o.z + o.vz * o.t), S.q, S.s.set(o.rx * sc, 1, o.rz * sz)); S.m.setMatrixAt(n, S.mat);
            _c.copy(o.c0).lerp(o.c1, Math.min(1, u * 1.35)).multiplyScalar(o.k * (1 - u * 0.16)); S.m.setColorAt(n, _c);
            n++; } } }
      S.m.count = n; if (n) { upInst(S.m.instanceMatrix, n * 16); upInst(/** @type {THREE.InstancedBufferAttribute} */ (S.m.instanceColor), n * 3); } S.live = n > 0; } }
    { const C = this.crowns; if (C && C.live) { let n = 0;
      for (let i = 0; i < C.max; i++) { const o = C.it[i];
        if (o.t < o.T) { o.t += dt; const u = o.t / o.T;
          if (u < 1) {
            const sr = o.r * (0.36 + u * 0.88), sh = o.h * (u < 0.34 ? 0.32 + u * 2.0 : Math.max(0.02, 1 - (u - 0.34) * 0.72));
            C.q.setFromAxisAngle(C.yAxis, o.ang + u * 0.45);
            C.mat.compose(_v.set(o.x, o.y, o.z), C.q, C.s.set(sr, sh, sr)); C.m.setMatrixAt(n, C.mat);
            _c.copy(o.c0).lerp(o.c1, Math.min(1, u * 1.35)).multiplyScalar(o.k * (1 - u)); C.m.setColorAt(n, _c);
            n++; } } }
      C.m.count = n; if (n) { upInst(C.m.instanceMatrix, n * 16); upInst(/** @type {THREE.InstancedBufferAttribute} */ (C.m.instanceColor), n * 3); } C.live = n > 0; } }
    { const D = this.domes; if (D && D.live) { let n = 0;
      for (let i = 0; i < D.max; i++) { const o = D.it[i];
        if (o.t < o.T) { o.t += dt; const u = o.t / o.T;
          if (u < 1) {
            const e = 1 - (1 - u) * (1 - u), sc = o.r * (o.imp ? 1.28 - e * 1.18 : 0.22 + e * 0.96);
            D.mat.makeScale(sc, sc * (o.imp ? 0.92 : 0.72 + u * 0.28), sc).setPosition(o.x, o.y, o.z); D.m.setMatrixAt(n, D.mat);
            _c.copy(o.col).multiplyScalar(o.k * (o.imp ? (0.35 + u * 1.05) * (1 - u * 0.35) : 1 - u)); D.m.setColorAt(n, _c);
            n++; } } }
      D.m.count = n; if (n) { upInst(D.m.instanceMatrix, n * 16); upInst(/** @type {THREE.InstancedBufferAttribute} */ (D.m.instanceColor), n * 3); } D.live = n > 0; } }
    { const cam = this.px && this.px.camera;
      for (const k in this.hf) { const H = this.hf[k]; if (!H.live) continue; let n = 0;
        for (let i = 0; i < H.max; i++) { const o = H.it[i];
          if (o.t < o.T) { o.t += dt; const u = o.t / o.T;
            if (u < 1) {
              const s = o.s * (u < 0.5 ? 0.7 + u * 0.8 : 1.1 - (u - 0.5) * 1.2);
              this._hq2.setFromAxisAngle(this._zAxis, o.rot); if (cam) this._hq.copy(cam.quaternion).multiply(this._hq2); else this._hq.copy(this._hq2);
              this._hm.compose(_v.set(o.x, o.y, o.z), this._hq, this._hs.set(s, s, s)); H.m.setMatrixAt(n, this._hm);
              H.m.setColorAt(n, _c.setRGB(o.r, o.g, o.b)); n++; } } }
        H.m.count = n; if (n) { upInst(H.m.instanceMatrix, n * 16); upInst(/** @type {THREE.InstancedBufferAttribute} */ (H.m.instanceColor), n * 3); } H.live = n > 0; } }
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
          if (Math.random() < 0.25) { this._L(f.x, f.y + 0.8, f.z, 0xff7a2a, 0.5 + f.r * 0.3, 4 + f.r * 2, 0.3); this._haze(f.x, f.y + 1.4, f.z, 0.18, 1.2 + f.r, 0.5); }
          if (Math.random() < 0.4) this.smoke(f.x, f.y + 0.9, f.z, 1, 0.6 + f.r * 0.3);
          if (Math.random() < 0.07) { this.beam(px, f.y + rand(0.2, 1), pz, f.x + rand(-f.r, f.r) * 1.6, f.y + rand(0.2, 1.4), f.z + rand(-f.r, f.r) * 1.6, 0x9ae8ff, 0.07, 0.07, 3); this.light(px, 1, pz, 0x9ae8ff, 5, 0.06); }
        } else this.glow.spawn(px, f.y, pz, rand(-0.3, 0.3), rand(1.5, 3), rand(-0.3, 0.3), rand(0.5, 1), rand(0.12, 0.22), 0.04, 0xffffff, [0xff9ad0, 0x9ae8ff, 0xffe37a][(Math.random() * 3) | 0], -0.4, 0.5, 0, 1.6);
      }
    }
    for (let i = 0; i < this.fireLights.length; i++) { const l = this.fireLights[i], f = this.horror ? this.fires[i] : null; if (f) { l.position.set(f.x, 1.5, f.z); l.intensity = (10 + f.r * 6) * (0.65 + Math.random() * 0.6) * Math.min(1, f.t); } else l.intensity = 0; }
    if (this._flickT > 0) { this._flickT -= dt; if (Math.random() < dt * 30) this.glow.spawn(this._fx + rand(-5, 5), rand(0.5, 5), this._fz + rand(-5, 5), 0, rand(1, 3), 0, 0.3, 0.3, 0.04, 0xffffff, this._hz0 ? 0xffc0dc : 0xff3b2a, 0, 0, 0, 2.2); if (this._flickT <= 0) this.horror = this._hz0; }
    // refill the feel budget; write out marks and icons
    this.time += dt;
    { const f = this.feel; f.shake = Math.min(1.1, f.shake + dt * 1.3); f.stop = Math.min(0.3, f.stop + dt * 0.16); f.knock = Math.min(90, f.knock + dt * 110); }
    { const k = this.mk; if (k.live > 0) { const m = this.marks.instanceMatrix.array; let any = 0, chg = false;
      for (let i = 0; i < this.marks.count; i++) {
        const prev = k.life[i];
        if (prev <= 0 && !k.dirty[i]) continue;
        let s = 0;
        if (prev > 0) { k.life[i] = prev - dt; if (k.life[i] > 0) { any++; s = Math.min(1, (k.life[i] / k.max[i]) * 4); } }
        if (!k.dirty[i] && s === 1) continue;
        k.dirty[i] = 0; chg = true;
        const o = i * 16, c = Math.cos(k.a[i]), sn = Math.sin(k.a[i]), rx = k.rx[i] * s, rz = k.rz[i] * s;
        m[o] = c * rx; m[o + 1] = 0; m[o + 2] = -sn * rx; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = sn * rz; m[o + 9] = 0; m[o + 10] = c * rz; m[o + 11] = 0;
        m[o + 12] = k.x[i]; m[o + 13] = 0.03 + (i % 5) * 0.002 + ((k.gy && k.gy[i]) || 0); m[o + 14] = k.z[i]; m[o + 15] = 1;
      }
      k.live = any; if (chg) upInst(this.marks.instanceMatrix, this.marks.count * 16); } }
    for (const key in this.icons) { const I = this.icons[key], cnt = I.n; I.m.count = cnt; I.n = 0; if (cnt) upInst(I.m.instanceMatrix, cnt * 16); }
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const sh = this.trauma * this.trauma;
    if (this.horror) { this.shakeX = (Math.random() * 2 - 1) * sh * 0.9; this.shakeY = (Math.random() * 2 - 1) * sh * 0.9; }
    else { const tt = this.time || 0; this.shakeX = Math.sin(tt * 21) * sh * 0.5; this.shakeY = -Math.abs(Math.sin(tt * 15)) * sh * 0.6; }
  }

  clear() {
    this.lit.clear(); this.glow.clear(); this.sp.clear(); this.sched.length = 0; this.st.n = 0; this.st.m.count = 0;
    if (this.sl) { for (const o of this.sl.it) o.t = o.T = 0; this.sl.m.count = 0; this.sl.live = false; }
    if (this.crowns) { for (const o of this.crowns.it) o.t = o.T = 0; this.crowns.m.count = 0; this.crowns.live = false; }
    if (this.domes) { for (const o of this.domes.it) o.t = o.T = 0; this.domes.m.count = 0; this.domes.live = false; }
    for (const k in this.hf) { for (const o of this.hf[k].it) o.t = o.T = 0; this.hf[k].m.count = 0; this.hf[k].live = false; }
    for (const b of this.balls) b.mesh.visible = false;
    for (const g of this.rings) { g.live = false; g.mesh.visible = false; }
    for (const b of this.beams) { b.live = false; b.held = false; b.mesh.visible = false; }
    for (const s of this.lights) { s.t = s.T; s.l.intensity = 0; }
    this.decals.count = 0; this.decalI = 0; this.trauma = 0; this.fires.length = 0; this.scars.length = 0;
    this.marks.count = 0; this.mk.i = 0; this.mk.live = 0; this.mk.life.fill(0); this.mk.dirty.fill(0); for (const k in this.icons) { this.icons[k].n = 0; this.icons[k].m.count = 0; }
  }
}
