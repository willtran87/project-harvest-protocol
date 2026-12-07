// @ts-check
// Warm-up: everything a mission can show is compiled, uploaded and drawn once behind the loading screen, so nothing is
// built for the first time during play (docs/PERFORMANCE.md, rule 1). tests/perf/no-late-compile.browser.mjs enforces it.
//
// What is covered without doing anything:
//   every object that is in the battle's scene when loading ends, VISIBLE OR NOT. Pools, hidden damage looks, instanced
//   layers with a count of zero, things parked off screen: all of them get their shader programs (colour pass and shadow
//   pass, plain / skinned / instanced), their textures and their geometry made here.
//
// What you must register:
//   anything that does not exist yet when loading ends and is only built on demand (a hostile frame of each kind, remains,
//   a pod, an effect mesh made at first use, a vehicle that drives in later).
//
//   import { warm } from '../core/warm.js';
//   warm.add('pods', (ctx) => [shell.root, cap]);                  // return one object, an array, or nothing
//   warm.add('frames', function* (ctx) { for (const t of ctx.roster) yield buildOne(ctx, t); });   // a generator is spread over frames
//   warm.add('remains', build, { dispose: true });                 // warm frees the returned objects' geometry when the mission ends
//
//   ctx: { battle, scene, px, horror, mission, roster }   roster: Set of the hostile type ids this mission can bring on.
//   Returned objects without a parent are held in a hidden group in the scene for the warm-up and taken out afterwards;
//   objects that already have a parent are left where they are. Their materials are never disposed (that would free the
//   programs again); build them with the same shared materials the real thing uses, in the state the real thing shows.
//
// A material must not change a program-affecting property after this (transparent, vertexColors, side, fog, flatShading,
// map null <-> set, defines, needsUpdate = true), and an InstancedMesh that will ever use setColorAt must have its
// instanceColor from the start: each of those is a different program, compiled at the moment it is first drawn.
import * as THREE from 'three';
import { report } from './report.js';

const WARM_LAYER = 31;
const tick = () => new Promise(/** @param {(v?: any) => void} res */ (res) => { let done = false; const go = () => { if (!done) { done = true; res(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 60); }); // a frame for the page to paint; the timer covers a hidden tab
const isDrawable = (o) => o.isMesh || o.isLine || o.isPoints || o.isSprite;
const twoSided = (m) => (Array.isArray(m) ? m.some((x) => x && x.transparent && x.side === THREE.DoubleSide) : m.transparent && m.side === THREE.DoubleSide);

const builders = new Map();
let soft = null;
function softwareGL(R) {
  if (soft !== null) return soft;
  try { const gl = R.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); soft = /swiftshader|llvmpipe|software|basic render/i.test(String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))); } catch (e) { soft = false; }
  return soft;
}

export const warm = {
  stats: { ms: 0, builders: 0, built: 0, drawn: 0, batches: 0, programs: 0, compileMs: 0, drawMs: 0, buildMs: 0 },
  /** @type {Array<{ group: THREE.Group, items: Array<{ o: any, dispose: any, own: boolean }> }>} */
  kept: [],            // what the builders made, held until release()

  add(name, build, opts = {}) { builders.set(name, { build, dispose: !!opts.dispose }); return this; },
  remove(name) { builders.delete(name); },
  has(name) { return builders.has(name); },
  names() { return [...builders.keys()]; },

  // The hostile kinds a mission can bring on: every id in the mission's own data that names a hostile, plus `extra`.
  rosterOf(mission, defs, extra) {
    const out = new Set();
    const take = (id) => { if (typeof id === 'string' && defs[id]) { out.add(id); const b = defs[id].base; if (b && defs[b]) out.add(b); } };
    const walk = (v, d) => { if (d > 8 || v == null) return; if (typeof v === 'string') take(v); else if (Array.isArray(v)) for (const x of v) walk(x, d + 1); else if (typeof v === 'object') for (const k in v) walk(v[k], d + 1); };
    if (mission) {
      walk(mission.obj, 0);
      walk(mission.director, 0);
      walk(mission.roster, 0);
      walk(mission.newcomers, 0);
      walk(mission.intro, 0);
      walk(mission.garrison, 0);
      walk(mission.patrol, 0);
      if (!mission.bare && mission.id && mission.id !== 'm1' && mission.id !== 'm2') take('v_carrier');
    }
    walk(extra, 0);
    return out;
  },

  // Compile, upload and draw everything once. `progress(fraction, label)` is called as it goes. Resolves when done.
  async run(ctx, progress) {
    const S = this.stats, px = ctx.px, R = px.renderer, scene = ctx.scene, t0 = performance.now();
    const say = (f, label) => { if (progress) { try { progress(f, label); } catch (e) { /* the bar is not worth a failed load */ } } };
    const p0 = R.info.programs.length;
    S.builders = builders.size; S.built = 0; S.drawn = 0; S.batches = 0; S.batchMs = []; // batchMs: 'ms/objects/thousand vertices' for each draw batch
    px.lights.bind(scene);                                   // the light pool must be in this scene: the number of lights is part of every program
    const group = new THREE.Group(); group.name = 'warm'; group.visible = false; group.userData.warm = true; group.userData.dyn = true;
    scene.add(group);
    const rec = { group, items: /** @type {Array<{ o: any, dispose: any, own: boolean }>} */ ([]) };
    this.kept.push(rec);
    // 1. the registered builders
    const take = (v, e) => {
      if (!v) return;
      if (Array.isArray(v)) { for (const x of v) take(x, e); return; }
      if (!v.isObject3D) return;
      if (!v.parent) group.add(v);
      rec.items.push({ o: v, dispose: e.dispose, own: v.parent === group }); S.built++;
    };
    let bi = 0, tb = performance.now();
    for (const [name, e] of builders) {
      say(0.02 + 0.28 * (bi++ / Math.max(1, builders.size)), name);
      try {
        const out = e.build(ctx);
        if (out && typeof out.next === 'function' && !out.isObject3D) {
          let last = performance.now();
          for (;;) { const r = out.next(); if (r.done) { take(r.value, e); break; } take(r.value, e); if (performance.now() - last > 16) { await tick(); last = performance.now(); } }
        } else take(out, e);
      } catch (err) { report('warm:' + name, err); }
      if (performance.now() - tb > 16) { await tick(); tb = performance.now(); }
    }
    S.buildMs = Math.round(performance.now() - t0);
    if (ctx.battle && ctx.battle.cam) px.target.set(ctx.battle.cam.x, 1.2, ctx.battle.cam.z);
    if (px._sweep) { px._sweep(scene); px._swN = 2; }        // flat see-through decals settle on single-pass drawing now, not on Frame 1 of the fly-over
    // 2. every program for the colour pass, compiled off the main thread where the browser can
    say(0.32, 'shaders');
    const tc = performance.now();
    group.visible = true;
    try { scene.updateMatrixWorld(true); await R.compileAsync(scene, px.camera); } catch (err) { report('warm:compile', err); }
    const also = (ctx.also || []).filter(Boolean);           // other scenes this mission draws (the reveal's second layer): no pool, no builders
    for (const sc of also) { try { sc.updateMatrixWorld(true); await R.compileAsync(sc, px.camera); } catch (err) { report('warm:compile2', err); } }
    S.compileMs = Math.round(performance.now() - tc);
    // 3. one real draw of everything, a batch a frame: shadow-pass programs, textures and geometry are made here.
    //    Skipped on a software renderer (CI): there a drawn frame takes about a second and nothing is being timed.
    const td = performance.now();
    if (!softwareGL(R)) {
      const share = 1 / (1 + also.length);
      try { await this._drawAll(ctx, scene, false, (f) => say(0.5 + 0.48 * f * share, 'scene')); } catch (err) { report('warm:draw', err); }
      for (let i = 0; i < also.length; i++) { try { await this._drawAll(ctx, also[i], true, (f) => say(0.5 + 0.48 * (i + 1 + f) * share, 'scene')); } catch (err) { report('warm:draw2', err); } }
    }
    S.drawMs = Math.round(performance.now() - td);
    group.visible = false; scene.remove(group);
    this.pin(R);
    S.programs = R.info.programs.length - p0; S.ms = Math.round(performance.now() - t0);
    say(1, 'ready');
    return S;
  },

  // Early warm-up, overlapped with set-up (main.js calls this between set-up steps): whatever is already in the scene and not
  // drawn yet is drawn once now, in one go. The browser's GPU process then compiles and uploads for it while the page goes on
  // building the rest of the level; the full warm-up at the end only has what was added since. Draws are only recorded here,
  // so nothing waits for the GPU unless a program is used for the first time.
  //   Each call: (1) if the programs asked for last time are ready, they are put to first use (cheap now) and those objects
  //   are drawn; (2) what is new since is handed to compileAsync, which links off the main thread until the next call.
  //   Nothing here waits for the GPU except the first use of a program that was not compiled ahead (a shadow-pass variant).
  early(ctx) {
    const R = ctx.px.renderer;
    if (softwareGL(R)) return 0;
    const E = this._early || (this._early = { scene: null, seen: new WeakMap(), wait: null, ready: false, objs: null });
    if (E.scene !== ctx.scene) { E.scene = ctx.scene; E.seen = new WeakMap(); E.wait = null; E.objs = null; ctx.px.lights.bind(ctx.scene); }
    if (E.wait && !E.ready) return 0;                        // still linking: the next step gets another turn
    const t0 = performance.now(), scene = ctx.scene;
    try {
      scene.updateMatrixWorld(true);
      if (E.objs && E.objs.length) {
        for (const p of R.info.programs) p.getUniforms();
        const batch = [];
        let verts = 0;
        while (E.objs.length && batch.length < 240 && verts < 220000) {
          const o = E.objs.pop();
          const g = o.geometry, pa = g && g.attributes && g.attributes.position;
          verts += (pa ? pa.count : 0) * (o.isInstancedMesh ? Math.max(1, Math.min(o.count, 64)) : 1);
          batch.push(o);
        }
        this._drawSync(ctx, scene, false, E.seen, batch);
        if (E.objs.length) return Math.round(performance.now() - t0);
        E.objs = null;
        E.wait = null;
      }
      const objs = this._collect(scene, E.seen);
      if (objs.length) {
        const dark = []; scene.traverse((o) => { if (o.isLight && o.visible) { for (let q = o.parent; q; q = q.parent) if (!q.visible) { dark.push(o); break; } } });
        for (const l of dark) l.visible = false;           // a hidden lamp shown with its branch would change the light count, and so every program
        const undo = this._show(objs, false);
        let p; try { p = R.compileAsync(scene, ctx.px.camera); } finally { this._restore(undo); for (const l of dark) l.visible = true; } // the materials are gathered now; the promise only waits for the links
        E.objs = objs; E.ready = false; E.wait = p.then(() => { E.ready = true; }, () => { E.ready = true; });
      }
    } catch (err) { report('warm:early', err); E.objs = null; E.wait = null; }
    return Math.round(performance.now() - t0);
  },
  _collect(scene, seen) { const all = []; scene.traverse((o) => { if (!o.isLight && isDrawable(o) && (o.layers.mask & 3) && o.material && seen.get(o) !== o.material) all.push(o); }); return all; },
  _show(objs, warmLayer) {
    const undo = [];
    for (const o of objs) {
      undo.push(o, o.frustumCulled, o.layers.mask, o.isInstancedMesh ? o.count : -1);
      o.frustumCulled = false; if (warmLayer) o.layers.enable(WARM_LAYER);
      if (o.isInstancedMesh && o.count < 1) o.count = 1;
      for (let p = o; p; p = p.parent) if (!p.visible) { undo.push(p, null, 0, -2); p.visible = true; }
    }
    return undo;
  },
  _restore(undo) { for (let i = undo.length - 4; i >= 0; i -= 4) { const o = undo[i]; if (undo[i + 3] === -2) { o.visible = false; continue; } o.frustumCulled = undo[i + 1]; o.layers.mask = undo[i + 2]; if (undo[i + 3] >= 0) o.count = undo[i + 3]; } undo.length = 0; },
  _drawSync(ctx, scene, second, seen, only) {
    const px = ctx.px, cam = px.camera, lights = [];
    scene.traverse((o) => { if (o.isLight) lights.push(o); });
    const all = (only || this._collect(scene, seen)).filter((o) => o.parent && seen.get(o) !== o.material);
    if (!all.length) return;
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const dark = lights.filter((l) => l.visible && !shown(l)), undo = [];
    for (const l of lights) l.layers.enable(WARM_LAYER);
    for (const l of dark) l.visible = false;
    let anyShadow = false;
    try {
      for (const o of all) {
        if (o.castShadow) anyShadow = true;
        undo.push(o, o.frustumCulled, o.layers.mask, o.isInstancedMesh ? o.count : -1);
        o.frustumCulled = false; o.layers.enable(WARM_LAYER);
        if (o.isInstancedMesh && o.count < 1) o.count = 1;
        for (let p = o; p; p = p.parent) if (!p.visible) { undo.push(p, null, 0, -2); p.visible = true; }
        seen.set(o, o.material);
      }
      px.warmDraw(scene, WARM_LAYER, false, second, anyShadow);
    } finally {
      for (let i = undo.length - 4; i >= 0; i -= 4) { const o = undo[i]; if (undo[i + 3] === -2) { o.visible = false; continue; } o.frustumCulled = undo[i + 1]; o.layers.mask = undo[i + 2]; if (undo[i + 3] >= 0) o.count = undo[i + 3]; }
      for (const l of dark) l.visible = true;
      for (const l of lights) l.layers.disable(WARM_LAYER);
      cam.layers.set(0); cam.layers.enable(1);
    }
  },

  // second: a scene drawn beside the main one. It keeps its own lights, so the pool is not moved into it.
  async _drawAll(ctx, scene, second, progress) {
    const px = ctx.px, S = this.stats, cam = px.camera;
    const camMask = 3;                                       // the play camera sees layers 0 and 1
    const all = [], lights = [], seen = !second && this._early && this._early.scene === scene ? this._early.seen : null;
    scene.traverse((o) => { if (o.isLight) lights.push(o); else if (isDrawable(o) && (o.layers.mask & camMask) && o.material && !(seen && seen.get(o) === o.material && !twoSided(o.material))) all.push(o); }); // see-through double-sided ones again: the sweep below may have changed how they are drawn since
    // lights keep exactly the visibility they have now: the batches below show hidden branches, and a hidden lamp that
    // came on with its branch would change the light count and so every program
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const dark = lights.filter((l) => l.visible && !shown(l));
    for (const l of lights) l.layers.enable(WARM_LAYER);
    for (const l of dark) l.visible = false;
    const undo = [], twoPass = [];
    const show = (o) => {
      { const mm = o.material; if (Array.isArray(mm)) { for (const m of mm) if (m && m.transparent && m.side === THREE.DoubleSide && m.forceSinglePass) twoPass.push(m); } else if (mm.transparent && mm.side === THREE.DoubleSide && mm.forceSinglePass) twoPass.push(mm); }
      undo.push(o, o.frustumCulled, o.layers.mask, o.isInstancedMesh ? o.count : -1);
      o.frustumCulled = false; o.layers.enable(WARM_LAYER);
      if (o.isInstancedMesh && o.count < 1) o.count = 1;      // nothing is drawn for a count of zero, so nothing would be uploaded
      for (let p = o; p; p = p.parent) if (!p.visible) { undo.push(p, null, 0, -2); p.visible = true; }
    };
    const restore = () => {
      for (let i = undo.length - 4; i >= 0; i -= 4) { const o = undo[i]; if (undo[i + 3] === -2) { o.visible = false; continue; } o.frustumCulled = undo[i + 1]; o.layers.mask = undo[i + 2]; if (undo[i + 3] >= 0) o.count = undo[i + 3]; }
      undo.length = 0;
    };
    const BATCH_VERTS = 260000, BATCH_N = 280;
    try {
      let i = 0, lastTick = performance.now();
      while (i < all.length) {
        let verts = 0, n = 0, anyShadow = false; const tb0 = performance.now();
        while (i < all.length && n < BATCH_N && verts < BATCH_VERTS) { const o = all[i++], g = o.geometry, pa = g && g.attributes && g.attributes.position; if (o.castShadow) anyShadow = true; verts += (pa ? pa.count : 0) * (o.isInstancedMesh ? Math.max(1, Math.min(o.count, 64)) : 1); n++; show(o); }
        try {
          px.warmDraw(scene, WARM_LAYER, false, second, anyShadow);
          // a see-through double-sided material is drawn in one pass when it is flat (pixel.js _sweep) and back-then-front
          // otherwise: three programs in all. A new one made during play is drawn two-pass until the sweep reaches it, so
          // the single-pass ones are drawn the other way here once as well.
          if (twoPass.length) { for (const m of twoPass) m.forceSinglePass = false; try { px.warmDraw(scene, WARM_LAYER, false, second, false); } finally { for (const m of twoPass) m.forceSinglePass = true; twoPass.length = 0; } }
        } finally { restore(); }
        S.drawn += n; S.batches++; S.batchMs.push(Math.round(performance.now() - tb0) + '/' + n + '/' + Math.round(verts / 1000) + 'k');
        progress(i / all.length);
        if (performance.now() - lastTick > 28) { await tick(); lastTick = performance.now(); }
      }
      const tf = performance.now();
      px.warmDraw(scene, -1, true, second);                  // and the frame as play will draw it, with the bloom and composite passes
      S.batchMs.push('full ' + Math.round(performance.now() - tf));
    } finally {
      restore();
      for (const l of dark) l.visible = true;
      for (const l of lights) l.layers.disable(WARM_LAYER);
      cam.layers.set(0); cam.layers.enable(1);
    }
  },

  // three frees a program when the last material using it is disposed, and compiles it again the next time one like it is
  // drawn: a frame that is defeated and whose kind arrives again a minute later paid for its shaders twice. Every program
  // that exists now is held for the rest of the session instead (one extra use that is never given back). There are a few
  // dozen per layer and they are what the next mission needs too.
  pin(R) {
    this._R = R || this._R; if (!this._R) return 0;
    let n = 0;
    // Not a ShaderMaterial's program (its cache key starts with three's shader-source ids): those ids are given back when the
    // last material with that source is disposed and the same source gets a NEW id next time, so a held program could never
    // be reused and only leaked (one more program per mission, found by the remains workstream).
    for (const p of this._R.info.programs) if (!p._hpPin && !/^\d/.test(String(p.cacheKey))) { p._hpPin = true; p.usedTimes++; n++; }
    return n;
  },

  // The mission is over: let go of what the builders made.
  release() {
    this.pin(); this._early = null;
    for (const rec of this.kept) {
      for (const it of rec.items) {
        if (it.own && it.o.parent) it.o.parent.remove(it.o);
        if (it.dispose) it.o.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.isSkinnedMesh && c.skeleton) c.skeleton.dispose(); if (c.isInstancedMesh) c.dispose(); });
      }
      if (rec.group.parent) rec.group.parent.remove(rec.group);
    }
    this.kept.length = 0;
  },
};
