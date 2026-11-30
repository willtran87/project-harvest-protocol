// @ts-check
// Dynamic lighting for the pixel pipeline.
// - A fixed pool of point lights lives in whichever scene is being drawn. Effects ask for a light with add();
//   every frame the brightest / nearest requests are dealt onto the pool. The pool size never changes, so
//   materials compile once per scene.
// - The sun rig finds the scene's sun and sky light and moves them through a time-of-day arc.
import * as THREE from 'three';
import { lerp } from '../core/util.js';

const POOL = 8;
const _c = new THREE.Color();
const lerp3 = (a, b, t, out) => { out[0] = lerp(a[0], b[0], t); out[1] = lerp(a[1], b[1], t); out[2] = lerp(a[2], b[2], t); return out; };

// Time-of-day keys: [sun colour multiplier, sun strength, sky strength, sun elevation scale, sun swing (radians), screen tint, shadow strength]
const TOD = {
  market: [
    { sun: [0.96, 1.0, 1.07], sunI: 1.0, hemi: 1.0, elev: 1.0, yaw: 0.0, tint: [1.0, 1.0, 1.0], shadow: 1.0 },   // morning
    { sun: [1.2, 0.84, 0.56], sunI: 0.92, hemi: 0.8, elev: 0.52, yaw: 0.6, tint: [1.05, 0.97, 0.9], shadow: 0.72 }, // golden hour
  ],
  war: [
    { sun: [1.08, 0.82, 0.74], sunI: 1.0, hemi: 1.0, elev: 0.85, yaw: 0.0, tint: [1.0, 1.0, 1.0], shadow: 1.0 },    // dusk
    { sun: [0.5, 0.62, 0.95], sunI: 0.42, hemi: 0.55, elev: 0.6, yaw: -0.4, tint: [0.86, 0.9, 1.03], shadow: 0.85 }, // blackout
  ],
};

export class LightRig {
  constructor() {
    this.pool = [];
    for (let i = 0; i < POOL; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.4); l.castShadow = false; l.userData.fxPool = true; this.pool.push(l); }
    this.live = [];
    this.cap = POOL;      // how many pool lights may be lit (quality)
    this.gain = 5.5;      // overall strength of effect lights
    this.scene = null; this.sun = null; this.hemi = null;
    this.tint = [1, 1, 1]; this._t3 = [1, 1, 1]; this.todK = -1; this.war = false;
    this._seed = 0;
  }

  // Move the pool into the scene being drawn and find its sun.
  bind(scene) {
    if (scene === this.scene) { if (this.pool[0].parent !== scene) for (const l of this.pool) scene.add(l); return; }
    const prev = this.scene;
    this._restoreSun();
    if (scene.userData.hpTwinLights) {
      for (const tl of scene.userData.hpTwinLights) scene.remove(tl);
    }
    this.scene = scene; this.sun = null; this.hemi = null;
    for (const l of this.pool) { l.intensity = 0; scene.add(l); }
    if (prev && prev !== scene && prev.userData.hpTwinLights) {
      for (const tl of prev.userData.hpTwinLights) prev.add(tl);
    }
    for (const o of scene.children) {
      if (o.isDirectionalLight && (!this.sun || o.castShadow)) this.sun = o;
      else if (o.isHemisphereLight && !this.hemi) this.hemi = o;
    }
    const s = this.sun, h = this.hemi;
    if (s) { const u = s.userData; u.todBase = u.base ?? s.intensity; u.todColor = s.color.clone(); u.todDir = u.dir ? u.dir.clone() : null; }
    if (h) { const u = h.userData; u.todBase = u.base ?? h.intensity; }
    this.todK = -1;
  }

  // A second scene drawn in the same frame as the bound one (the reveal's other layer) cannot borrow the pool, and a scene
  // with a different number of lights needs a different program for every material. It gets dark lights of its own instead:
  // same count, no light, so both scenes share one set of programs.
  twin(scene) {
    if (scene.userData.hpTwin) return;
    scene.userData.hpTwin = true;
    const twins = [];
    for (let i = 0; i < POOL; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 10, 1.4);
      l.castShadow = false;
      l.userData.fxTwin = true;
      twins.push(l);
      if (scene !== this.scene) scene.add(l);
    }
    scene.userData.hpTwinLights = twins;
  }

  _restoreSun() {
    const s = this.sun, h = this.hemi;
    if (s && s.userData.todColor) { const u = s.userData; s.color.copy(u.todColor); if (u.base !== undefined) u.base = u.todBase; else s.intensity = u.todBase; if (u.dir && u.todDir) u.dir.copy(u.todDir); if (s.shadow && 'intensity' in s.shadow) s.shadow.intensity = 1; }
    if (h && h.userData.todBase !== undefined) { const u = h.userData; if (u.base !== undefined) u.base = u.todBase; else h.intensity = u.todBase; }
    this.tint[0] = this.tint[1] = this.tint[2] = 1; this.todK = -1;
  }

  // t in 0..1 along the layer's arc; null puts the sun back as the level built it.
  setTime(t, war) {
    if (t === null || t === undefined) { if (this.todK >= 0) this._restoreSun(); return; }
    t = Math.max(0, Math.min(1, t)); const k = t * t * (3 - 2 * t);
    if (Math.abs(k - this.todK) < 0.002 && war === this.war) return;
    this.todK = k; this.war = war;
    const [a, b] = war ? TOD.war : TOD.market, s = this.sun, h = this.hemi;
    lerp3(a.tint, b.tint, k, this.tint);
    if (s && s.userData.todColor) {
      const u = s.userData, m = lerp3(a.sun, b.sun, k, this._t3);
      s.color.copy(u.todColor); s.color.r *= m[0]; s.color.g *= m[1]; s.color.b *= m[2];
      const si = u.todBase * lerp(a.sunI, b.sunI, k);
      if (u.base !== undefined) u.base = si; else s.intensity = si;
      if (u.dir && u.todDir) {
        const d = u.todDir, yaw = lerp(a.yaw, b.yaw, k), cs = Math.cos(yaw), sn = Math.sin(yaw);
        u.dir.set(d.x * cs - d.z * sn, Math.max(0.22, d.y * lerp(a.elev, b.elev, k)), d.x * sn + d.z * cs).normalize();
      }
      if (s.shadow && 'intensity' in s.shadow) s.shadow.intensity = lerp(a.shadow, b.shadow, k);
    }
    if (h && h.userData.todBase !== undefined) { const u = h.userData, hi = u.todBase * lerp(a.hemi, b.hemi, k); if (u.base !== undefined) u.base = hi; else h.intensity = hi; }
  }

  // life <= 0 (or Infinity) keeps the light until its handle is killed. opts: { flicker: 0..1 }
  /** @param {{ flicker?: number } | null} [opts] */
  add(x, y, z, color = 0xffffff, intensity = 1, radius = 8, life = 0.3, opts = null) {
    if (this.live.length >= 64) { const i = this.live.findIndex((l) => l.life > 0); if (i < 0) return null; this.live.splice(i, 1); }
    const L = { x, y, z, color: new THREE.Color(color), i: intensity, radius, life: life > 0 && isFinite(life) ? life : 0, age: 0, flicker: (opts && opts.flicker) || 0, seed: (this._seed += 1.7), dead: false, k: 1, kill() { this.dead = true; } };
    this.live.push(L);
    return L;
  }
  clear() { this.live.length = 0; for (const l of this.pool) l.intensity = 0; }

  update(dt, time, fx, fy, fz) {
    const live = this.live;
    for (let i = live.length - 1; i >= 0; i--) {
      const L = live[i];
      L.age += dt;
      if (L.dead || (L.life > 0 && L.age >= L.life)) { live[i] = live[live.length - 1]; live.pop(); continue; }
      const fade = L.life > 0 ? Math.pow(1 - L.age / L.life, 1.4) : 1;
      const fl = L.flicker ? 1 - L.flicker * (0.5 + 0.5 * Math.sin(time * 23 + L.seed) * Math.sin(time * 7.3 + L.seed * 2.1)) : 1;
      L.k = L.i * fade * fl;
      const dx = L.x - fx, dz = L.z - fz;
      L.score = L.k * (L.radius + 4) / (60 + dx * dx + dz * dz);
    }
    const n = Math.min(this.cap, this.pool.length);
    if (live.length > n) live.sort((a, b) => b.score - a.score);
    for (let i = 0; i < this.pool.length; i++) {
      const pl = this.pool[i], L = i < n ? live[i] : null;
      if (!L || L.k <= 0.002) { pl.intensity = 0; continue; }
      pl.position.set(L.x, L.y, L.z); pl.color.copy(L.color); pl.distance = L.radius; pl.intensity = L.k * this.gain;
    }
  }
}

// Named colour grades: split-toning (shadows / highlights), contrast, paper grain, outline softness.
export const GRADES = {
  none: { shadow: [1, 1, 1], high: [1, 1, 1], amt: 0, contrast: 1, paper: 0, outline: 1 },
  market: { shadow: [1.04, 0.96, 1.02], high: [1.05, 1.01, 0.93], amt: 0.7, contrast: 1.0, paper: 0.05, outline: 0.82 },
  war: { shadow: [0.86, 1.0, 1.08], high: [1.1, 0.95, 0.88], amt: 0.8, contrast: 1.1, paper: 0, outline: 1 },
  dawn: { shadow: [0.95, 0.98, 1.1], high: [1.08, 1.0, 0.92], amt: 0.7, contrast: 0.98, paper: 0.05, outline: 0.82 },
  noon: { shadow: [1.0, 1.0, 1.04], high: [1.03, 1.03, 0.98], amt: 0.6, contrast: 1.03, paper: 0.04, outline: 0.85 },
  golden: { shadow: [1.06, 0.92, 1.0], high: [1.12, 0.98, 0.84], amt: 0.8, contrast: 1.02, paper: 0.055, outline: 0.8 },
  dusk: { shadow: [0.9, 0.9, 1.12], high: [1.12, 0.92, 0.86], amt: 0.8, contrast: 1.08, paper: 0, outline: 1 },
  blackout: { shadow: [0.8, 0.92, 1.14], high: [0.96, 1.0, 1.08], amt: 0.85, contrast: 1.16, paper: 0, outline: 1 },
  neon: { shadow: [0.92, 0.84, 1.16], high: [1.14, 0.92, 1.04], amt: 0.85, contrast: 1.12, paper: 0, outline: 1 },
};
