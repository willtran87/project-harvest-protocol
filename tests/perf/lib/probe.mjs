// @ts-check
// In-page instruments for the performance tests. Both functions here are serialised into the page with page.evaluate, so
// each must be self-contained: no imports, no closures over this module.
//
// installProbe(opts) puts window.__probe in the page. It records, per named phase:
//   - every frame gap (requestAnimationFrame to requestAnimationFrame);
//   - every shader program the renderer creates once armed (after the mission's loading has closed), with the object and
//     material that asked for it and which program parameter differs from the nearest program that already existed;
//   - every Material.needsUpdate = true once armed, grouped by where it was called from;
//   - every change in the set of lights three sees (visible lights by kind, and how many cast shadows)   [opts.lights]
//   - shader links, texture uploads and buffer uploads inside each long frame.
// opts: { lights: true (walks the scene every frame: leave off when timing), longMs: 34 }
export function installProbe(opts) {
  const Win = /** @type {any} */ (window);
  if (Win.__probe) return true;
  opts = opts || {};
  const app = window.__hp.app, px = app.px, R = px.renderer, gl = R.getContext(), progs = R.info.programs;
  const P = /** @type {any} */ (Win.__probe = {
    phase: 'boot', armed: false, phases: {}, long: [], late: [], lights: [], lightSig: '', bumps: {}, errors: [],
    cnt: { link: 0, compile: 0, tex: 0, buf: 0 }, known: new Set(progs), longMs: opts.longMs || 34, frames: 0,
    arm() { for (const p of progs) P.known.add(p); P.armed = true; P.armedAt = performance.now(); P.programsAtArm = progs.length; P.lightSig = lightSig(); },
  });
  const cnt = P.cnt;
  for (const [k, key] of [['linkProgram', 'link'], ['compileShader', 'compile'], ['texImage2D', 'tex'], ['texStorage2D', 'tex'], ['texSubImage2D', 'tex'], ['texImage3D', 'tex'], ['bufferData', 'buf']]) {
    const f = gl[k]; if (typeof f !== 'function') continue;
    gl[k] = function () { cnt[key]++; return f.apply(this, arguments); };
  }
  // Material.needsUpdate = true bumps the material's version, which makes three work out its program again
  let mp = Object.getPrototypeOf(px.finalMat);
  while (mp && !Object.getOwnPropertyDescriptor(mp, 'needsUpdate')) mp = Object.getPrototypeOf(mp);
  if (mp) Object.defineProperty(mp, 'needsUpdate', { configurable: true, set(v) {
    if (v !== true) return; this.version++;
    if (!P.armed) return;
    if (P.inDraw) { P.drawBumps++; return; } // three's own: it draws a double-sided see-through mesh back then front, bumping the material both times
    const st = String(new Error().stack).split('\n').slice(2, 6).map((s) => s.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^/]+\/(assets\/)?/, '(').replace(/\?[tv]=\w+/, '')).join(' < ');
    const k = (this.type || '?') + '|' + (this.name || '') + '|' + st, b = P.bumps[k] || (P.bumps[k] = { n: 0, phase: P.phase });
    b.n++;
  } });
  const scenes = () => { const b = app.battle, out = []; if (b && b.scene) out.push(b.scene); { const f = b && ((b.flip && b.flip.scene) || (b._flipPre && b._flipPre.sb)); if (f) out.push(f); } /* the reveal's second scene: the same object before and after the reveal starts */ if (!b && app.hangar) out.push(app.hangar.scene); return out; };
  function lightSig() {
    let out = '';
    for (const sc of scenes()) {
      let d = 0, p = 0, s = 0, h = 0, a = 0, sh = 0;
      const walk = (o) => { if (o.visible === false) return; if (o.isLight) { if (o.isDirectionalLight) d++; else if (o.isPointLight) p++; else if (o.isSpotLight) s++; else if (o.isHemisphereLight) h++; else a++; if (o.castShadow) sh++; } const c = o.children; for (let i = 0; i < c.length; i++) walk(c[i]); };
      walk(sc);
      out += `dir${d} point${p} spot${s} hemi${h} other${a} shadow${sh}; `;
    }
    return out;
  }
  const NAMES = { 27: 'combine', 28: 'fogExp2', 29: 'sizeAttenuation', 30: 'morphTargetsCount', 32: 'numDirLights', 33: 'numPointLights', 34: 'numSpotLights', 36: 'numHemiLights', 38: 'numDirLightShadows', 39: 'numPointLightShadows', 40: 'numSpotLightShadows', 43: 'shadowMapType', 44: 'toneMapping', 45: 'numClippingPlanes', 47: 'depthPacking', 4: 'mapUv', 5: 'alphaMapUv', 11: 'emissiveMapUv', 2: 'envMapMode' };
  const M1 = ['vertexTextures', 'instancing', 'instancingColor', 'instancingMorph', 'matcap', 'envMap', 'normalMapObjectSpace', 'normalMapTangentSpace', 'clearcoat', 'iridescence', 'alphaTest', 'vertexColors', 'vertexAlphas', 'vertexUv1s', 'vertexUv2s', 'vertexUv3s', 'vertexTangents', 'anisotropy', 'alphaHash', 'batching', 'dispersion', 'batchingColor'];
  const M2 = ['fog', 'useFog', 'flatShading', 'logDepth', 'reverseDepth', 'skinning', 'morphTargets', 'morphNormals', 'morphColors', 'premultipliedAlpha', 'shadowMapEnabled', 'doubleSided', 'flipSided', 'useDepthPacking', 'dithering', 'transmission', 'sheen', 'opaque', 'pointsUvs', 'decodeVideo', 'decodeVideoEmissive', 'alphaToCoverage'];
  const bits = (a, b, names) => { const x = (+a) ^ (+b), out = []; for (let i = 0; i < names.length; i++) if (x & (1 << i)) out.push((((+b) >> i) & 1 ? '+' : '-') + names[i]); return out.join(' '); };
  // which program parameter differs from the nearest program of the same shader that was already there
  const keyDiff = (p) => {
    const a = p.cacheKey.split(','), a0 = a.indexOf('highp');
    let best = null, bd = 1e9, b0 = 0;
    for (const q of P.known) {
      if (q.type !== p.type) continue;
      const b = q.cacheKey.split(','), q0 = b.indexOf('highp'); if (q0 < 0 || a0 < 0) continue;
      let d = Math.abs(q0 - a0) * 3; for (let i = 0; i < 51; i++) if (a[a0 + i] !== b[q0 + i]) d++;
      if (a.slice(a0 + 51).join() !== b.slice(q0 + 51).join()) d += 2;
      if (a.slice(0, a0).join() !== b.slice(0, q0).join()) d += 2;
      if (d < bd) { bd = d; best = b; b0 = q0; }
    }
    if (!best) return 'first program of this shader type';
    const out = [];
    if (a.slice(0, a0).join() !== best.slice(0, b0).join()) out.push('shader/defines: ' + best.slice(0, b0).join().slice(0, 60) + ' > ' + a.slice(0, a0).join().slice(0, 60));
    for (let i = 0; i < 48; i++) if (a[a0 + i] !== best[b0 + i]) out.push((NAMES[i] || 'param' + i) + ' ' + best[b0 + i] + '>' + a[a0 + i]);
    if (a[a0 + 48] !== best[b0 + 48]) out.push(bits(best[b0 + 48], a[a0 + 48], M1));
    if (a[a0 + 49] !== best[b0 + 49]) out.push(bits(best[b0 + 49], a[a0 + 49], M2));
    if (a.slice(a0 + 51).join() !== best.slice(b0 + 51).join()) out.push('onBeforeCompile/custom key differs (' + a.slice(a0 + 51).join().length + ' chars)');
    return out.join('; ') || 'same key (program was freed and made again)';
  };
  const desc = (o, m) => {
    const chain = [];
    for (let p = o, i = 0; p && i < 6; p = p.parent, i++) { const ud = p.userData ? Object.keys(p.userData) : []; chain.push((p.name || p.type) + (ud.length ? '{' + ud.slice(0, 4).join(',') + '}' : '')); }
    const wp = o.matrixWorld.elements;
    return { chain: chain.join(' < '), mat: m.type + (m.name ? ':' + m.name : ''), color: m.color ? m.color.getHexString() : '',
      flags: [m.transparent && 'transparent', m.vertexColors && 'vertexColors', m.side === 2 ? 'double' : m.side === 1 ? 'back' : '', o.isSkinnedMesh && 'skinned', o.isInstancedMesh && 'instanced', o.isPoints && 'points', o.isSprite && 'sprite', o.isLine && 'line', m.map && 'map', m.fog === false && 'nofog', m.flatShading && 'flat', m.alphaTest > 0 && 'alphaTest', o.castShadow && 'casts', o.layers.mask !== 1 && 'layers' + o.layers.mask, m.userData && Object.keys(m.userData).length ? 'ud:' + Object.keys(m.userData).slice(0, 4).join('/') : ''].filter(Boolean).join(' '),
      verts: o.geometry && o.geometry.attributes && o.geometry.attributes.position ? o.geometry.attributes.position.count : 0, at: [Math.round(wp[12]), Math.round(wp[13]), Math.round(wp[14])] };
  };
  const owners = (set) => {
    const found = new Map();
    for (const sc of scenes().concat([px.fsScene])) sc.traverse((o) => {
      const mm = o.material; if (!mm) return;
      for (const m of Array.isArray(mm) ? mm : [mm]) { const pr = R.properties.has(m) ? R.properties.get(m).currentProgram : null; if (pr && set.has(pr)) { const l = found.get(pr) || []; if (l.length < 3) l.push(desc(o, m)); found.set(pr, l); } }
    });
    return found;
  };
  // how much of each frame is the draw (px.render) and how much is the game's own update
  let rms = 0;
  P.inDraw = false; P.drawBumps = 0;
  { const rr = px.render; px.render = function () { const t = performance.now(); P.inDraw = true; try { return rr.apply(this, arguments); } finally { P.inDraw = false; rms += performance.now() - t; } }; }
  let last = performance.now(), prev = { ...cnt }, nprog = progs.length;
  const tick = () => {
    const now = performance.now(), g = now - last; last = now; P.frames++;
    (P.phases[P.phase] || (P.phases[P.phase] = [])).push(g);
    let made = 0;
    if (progs.length !== nprog || cnt.link !== prev.link) {
      const fresh = new Set(); for (const p of progs) if (!P.known.has(p)) fresh.add(p);
      made = fresh.size;
      if (P.armed && fresh.size) {
        const own = owners(fresh), list = [];
        for (const p of fresh) list.push({ shader: p.type + (p.name ? ':' + p.name : ''), why: keyDiff(p), owners: own.get(p) || [] });
        P.late.push({ phase: P.phase, t: Math.round(now - P.armedAt), frameMs: Math.round(g), programs: list });
      }
      for (const p of fresh) P.known.add(p);
      nprog = progs.length;
    }
    if (opts.lights && P.armed) { const sig = lightSig(); if (sig !== P.lightSig) { P.lights.push({ phase: P.phase, t: Math.round(now - P.armedAt), frameMs: Math.round(g), from: P.lightSig, to: sig }); P.lightSig = sig; } }
    if (g > P.longMs && P.armed) P.long.push({ phase: P.phase, t: Math.round(now - P.armedAt), ms: Math.round(g), draw: Math.round(rms), programs: made, link: cnt.link - prev.link, tex: cnt.tex - prev.tex, buf: cnt.buf - prev.buf });
    rms = 0;
    prev.link = cnt.link; prev.compile = cnt.compile; prev.tex = cnt.tex; prev.buf = cnt.buf;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  P.report = () => {
    const stat = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; if (!n) return null; return { frames: n, median: +s[n >> 1].toFixed(1), p95: +s[Math.floor(n * 0.95)].toFixed(1), p99: +s[Math.floor(n * 0.99)].toFixed(1), worst: Math.round(s[n - 1]), over34: s.filter((x) => x > 34).length, over50: s.filter((x) => x > 50).length, over100: s.filter((x) => x > 100).length }; };
    const phases = {}; let play = [];
    for (const k in P.phases) { phases[k] = stat(P.phases[k]); if (k !== 'boot' && k !== 'load') play = play.concat(P.phases[k]); }
    phases.ALL = stat(play); // every frame after loading closed
    const bumps = Object.entries(P.bumps).map(([k, v]) => ({ n: v.n, phase: v.phase, where: k })).sort((a, b) => b.n - a.n);
    const H = window.__hp, sl = H.slices;
    return { loadTimes: app.loadTimes || null, warm: H.warm ? { ...H.warm.stats } : null, slices: sl ? { ...sl.stats, slow: sl.slow.slice(-12), pending: sl.pending } : null, roster: app.battle && app.battle.roster ? [...app.battle.roster] : null,
      drawBumps: P.drawBumps, frames: P.frames, phases, late: P.late, lights: P.lights, bumps, long: P.long.slice().sort((a, b) => b.ms - a.ms).slice(0, 60), errors: P.errors, loadMs: Math.round(P.loadMs || 0), programsAtArm: P.programsAtArm, programs: progs.length, info: { geometries: R.info.memory.geometries, textures: R.info.memory.textures } };
  };
  return true;
}
