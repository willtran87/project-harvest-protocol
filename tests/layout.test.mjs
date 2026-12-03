// @ts-check
// Layout check, headless: builds every mission's level in both layers and runs the level plan's own rules over it.
// Covers what the level itself lays down (footprint, routes, tram line, gates, props). Structures, goals and
// mid-mission content are placed when a battle starts; those are checked over many seeds in the browser with
// tests/layout-seeds.browser.js (or one at a time with  __hp.layout()  / F8).
//   node tests/layout.test.mjs               each mission's own seed, both layers (20 builds)
//   node tests/layout.test.mjs --seeds 25    25 level seeds per mission per layer (500 builds, several minutes)
//   node tests/layout.test.mjs --only m2     one mission
// Every build must be free of faults AND keep every route ROUTE_WIDTH units clear from end to end.
const ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }) : k === 'canvas' ? {} : typeof k === 'string' && /^(create|measure)/.test(k) ? () => ({ addColorStop() {}, width: 8 }) : () => {}), set: () => true });
/** @type {any} */ (globalThis).document = { createElement: () => ({ width: 32, height: 32, getContext: () => ctx, style: {}, appendChild() {}, remove() {} }), body: { appendChild() {} } };
/** @type {any} */ (globalThis).window = globalThis;
const root = new URL('../src/', import.meta.url).href;
const THREE = await import(new URL('../node_modules/three/build/three.module.js', import.meta.url).href);
const { Theme, setTheme } = await import(root + 'core/theme.js');
const { buildWorld } = await import(root + 'game/world.js');
const { MISSIONS } = await import(root + 'data/missions.js');
const { ROUTE_WIDTH } = await import(root + 'game/layout.js');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SEEDS = Math.max(1, +arg('--seeds', 1)), ONLY = arg('--only', '');
let bad = 0, n = 0, narrowest = 99, nSpans = 0, nLanes = 0;
// The border: bridges are walkable, joined at both ends and never the only way across when they can close; boat lanes run in
// open water with headroom under every span they pass; and the footprint has a dressed edge all the way round with no way out.
function borderCheck(w) {
  const F = [], B = w.bridges, half = w.half;
  for (const s of B.spans) {
    nSpans++; let prev = null;
    for (let t = -3; t <= s.L + 3; t += 0.5) {
      const x = s.ax + s.ux * t, z = s.az + s.uz * t, y = w.heightAt(x, z);
      if (!w.inside(x, z)) { F.push(`bridge ${s.i} (${s.type}): off the footprint at ${t.toFixed(1)} of ${s.L.toFixed(0)}`); break; }
      if (prev !== null && Math.abs(y - prev) > 0.3) { F.push(`bridge ${s.i} (${s.type}): a step of ${(y - prev).toFixed(2)} in the deck at ${t.toFixed(1)}`); break; }
      prev = y;
    }
    if (Math.abs(w.heightAt(s.ax - s.ux * 2, s.az - s.uz * 2)) > 0.01 || Math.abs(w.heightAt(s.bx + s.ux * 2, s.bz + s.uz * 2)) > 0.01) F.push(`bridge ${s.i}: the bank at its end is not at ground level`);
    if (w.reachable && !w.reachable(s.ax - s.ux * 3, s.az - s.uz * 3, s.bx + s.ux * 3, s.bz + s.uz * 3)) F.push(`bridge ${s.i} (${s.type}): its two ends are not joined`);
    if (s.ca < 0 || s.cb < 0) F.push(`bridge ${s.i}: an end does not land`);
    if ((s.type === 'draw' || s.type === 'rope') && s.redundant && !B.joined(s)) F.push(`bridge ${s.i} (${s.type}) can close but is the only way across`);
    if (s.type === 'draw' && !s.redundant) F.push(`bridge ${s.i}: a drawbridge on the only way across`);
    for (const tc of s.cross) if (B.yAt(s, tc) < 0.9 * s.H) F.push(`bridge ${s.i}: the boat lane passes under the ramp, not the raised deck`);
  }
  for (const l of w.boatLanes) {
    nLanes++;
    if (l.clearance < 2.0) F.push(`boat lane r${l.r.toFixed(0)}: only ${l.clearance.toFixed(1)} of headroom under a span`);
    for (const [x, z] of l.pts) if (w.sdLand(x, z) > -3) { F.push(`boat lane r${l.r.toFixed(0)}: runs aground at ${x.toFixed(0)}, ${z.toFixed(0)}`); break; }
  }
  if (!w.edgeInfo || !w.edgeInfo.loops) F.push('the footprint has no dressed edge');
  const G = w.maskGrid; let out = 0;
  for (let j = 0; j < G.N; j++) for (let i = 0; i < G.N; i++) if (G.data[j * G.N + i] && (Math.max(Math.abs(i + 0.5 - half), Math.abs(j + 0.5 - half)) > half - 1.2 || w.sdf(i + 0.5 - half, j + 0.5 - half) < 0.6)) out++;
  if (out) F.push(`${out} walkable cells lie outside the edge barrier`);
  if (w.camLimit > half - 4) F.push('the camera can run out to the end of the dressed border');
  return F;
}
// Sightlines: the camera looks down along (-0.612, -0.5, -0.612), so a point at height y hides the floor 1.2247 y back along
// -x and -z. Nothing that stands more than SIGHT_OUT beyond the footprint (the rows of buildings, trees, towers and cranes of
// the border) may hide floor that is more than SIGHT_IN inside it. Things at the edge itself (gates, lamps, rails) are props.
const SIGHT_K = 0.612 / 0.5, SIGHT_OUT = 6, SIGHT_IN = 0.5, SIGHT_EDGE = 1.2, SIGHT_BAND = 2.0; // (a railing post on the kerb may clip 2 units)
const IN_MAX = 3.5; // how far in over the floor a point of the border may stand (kerb stones, quay bollards and lip rocks reach about 2; the rock round a cliff tunnel mouth up to 3)
let sightPts = 0;
function sightCheck(scene, w) {
  const F = []; scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.visible) return;
    const pos = o.geometry.attributes.position; if (!pos) return;
    if (o.material && (o.material.transparent || o.material.visible === false)) return; // haze, shafts and glows hide nothing
    // edge dressing and gateways are tagged by the level builder; of everything else only what stands beyond the square counts
    // (the rows of buildings, trees, towers): props on the level, bridges and landmarks hide floor like any prop does
    let border = false; for (let p = o; p; p = p.parent) if (p.userData && p.userData.border) { border = true; break; }
    const half = w.half;
    const e = o.matrixWorld.elements; let worst = 0, at = null, top = 0, inW = 0, inAt = null;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const wy = e[1] * x + e[5] * y + e[9] * z + e[13]; if (wy < 0.3) continue;
      const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
      // nothing of the border (edge dressing, gateways and the roads and rails that run on from them) stands in over the play floor:
      // a gateway road once crossed 18 units of a kitchen at terrace height
      if (border && wy < 3 && !(w.bridges && w.bridges.near && w.bridges.near(wx, wz, 3.5))) { const s = w.sdf(wx, wz); if (s > IN_MAX && s > inW) { inW = s; inAt = [wx, wy, wz]; } }
      if (wy < 1.0) continue;
      if (!border && Math.max(Math.abs(wx), Math.abs(wz)) < half + 2) continue;
      if (border && w.bridges && w.bridges.near && w.bridges.near(wx, wz, 3.5)) continue; // a bridge is part of the level, not of its border
      const out = -w.sdf(wx, wz); if (out < SIGHT_EDGE) continue; // standing on the level or right on its kerb: an ordinary prop
      sightPts++;
      const s = w.sdf(wx - SIGHT_K * wy, wz - SIGHT_K * wy);
      // beyond SIGHT_OUT nothing may reach in at all; in the edge band (kerb dressing, gateposts, lamps) a post may clip SIGHT_BAND of floor
      if (s > (out > SIGHT_OUT ? SIGHT_IN : SIGHT_BAND) && s > worst) { worst = s; at = [wx, wz]; top = wy; }
    }
    let who = ''; for (let p = o; p && !who; p = p.parent) who = p.name || (p.userData && (p.userData.kind || p.userData.tag)) || (w.skyline && w.skyline.groups && w.skyline.groups.includes(p) ? 'skyline' : '');
    if (inAt) F.push(`border object${who ? ' "' + who + '"' : ''} stands ${inW.toFixed(1)} inside the play footprint at ${inAt[0].toFixed(0)}, ${inAt[2].toFixed(0)} (height ${inAt[1].toFixed(1)})`);
    if (at) F.push(`border object${who ? ' "' + who + '"' : ''}${border ? ' [edge]' : ''} at ${at[0].toFixed(0)}, ${at[1].toFixed(0)} (top ${top.toFixed(1)}) hides floor ${worst.toFixed(1)} inside the level from the camera`);
  });
  return F.slice(0, 6);
}
for (const idx of [0, 1]) {
  try { setTheme(idx ? 'horror' : 'cozy'); } catch (e) { /* no DOM */ }
  Theme.idx = idx;
  for (const m of MISSIONS) {
    if (ONLY && m.id !== ONLY) continue;
    const type = m.obj && m.obj.type, escort = type === 'escort';
    const spawn = escort ? [0, 99] : type === 'giraffe' ? [0, 14] : type === 'overmind' ? [0, 22] : [0, 12.5];
    let worst = 99, fails = 0, last = null;
    for (let k = 0; k < SEEDS; k++) {
      const seed = m.seed + k * 7919;
      // the same options a battle builds its level with (src/game/battle.js)
      const keep = type === 'overmind' ? [{ x: 0, z: 0, r: 17 }] : type === 'giraffe' ? [{ x: 0, z: 0, r: 13 }] : escort ? [{ x: 0, z: 106, r: 6 }] : [];
      const off = type === 'defend' || type === 'giraffe' || type === 'overmind' || escort, om = type === 'overmind';
      const opts = { noTram: escort, keep, center: off ? [-27, -27] : [0, 0], spawn, tanks: om ? 4 : 11, barrels: om ? 6 : 16, layout: m.layout, shape: m.shape, sets: m.sets, pal: m.pal, bg: m.bg, place: m.place };
      let w, F;
      const sc = new THREE.Scene();
      try { w = buildWorld(sc, m.arena, seed, opts); F = w.layoutCheck(null); F.push(...sightCheck(sc, w));
        }
      catch (e) { F = ['build failed: ' + (e instanceof Error ? e.stack || e.message : String(e)).split('\n').slice(0, 2).join(' | ')]; }
      n++;
      if (w && !F.some((f) => f.startsWith('build failed'))) F.push(...borderCheck(w));
      const width = w && w.plan ? w.plan.routeWidth() : { min: 0 };
      // (the plan's own check fails any route under ROUTE_WIDTH; the figure is kept here for the report)
      worst = Math.min(worst, width.min); last = w;
      if (F.length) { bad++; fails++; console.log(`FAIL ${idx ? 'war' : 'market'} ${m.id} seed ${seed}:\n  ` + F.slice(0, 8).join('\n  ')); }
    }
    narrowest = Math.min(narrowest, worst);
    const T = last && last.tramLine;
    if (!fails) console.log(`ok  ${idx ? 'war   ' : 'market'} ${m.id} ${last.shape.kind}  tram ${T ? Math.round(T.len) + ' long, ends ' + (T.ends || []).map((e) => ['shed', 'tunnel', 'halt', 'barn'][e]).join('+') : 'none'}  routes ${last.plan.routes.length}  cleared ${last.plan.removed}  narrowest route ${worst.toFixed(1)}${SEEDS > 1 ? `  (${SEEDS} seeds)` : ''}`);
  }
}
console.log(`sightline points checked: ${sightPts}`);
console.log(bad ? `${bad} of ${n} level builds have layout faults` : `${n} level builds: layout clean, narrowest route ${narrowest.toFixed(1)} (needs ${ROUTE_WIDTH}); ${nSpans} bridges and ${nLanes} boat lanes checked`);
if (bad) process.exit(1);
