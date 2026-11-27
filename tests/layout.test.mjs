// Layout check, headless: builds every mission's level in both layers and runs the level plan's own rules over it.
// Covers what the level itself lays down (footprint, routes, tram line, gates, props). Structures, goals and
// mid-mission content are placed when a battle starts; those are checked over many seeds in the browser with
// tests/layout-seeds.browser.js (or one at a time with  __hp.layout()  / F8).
//   node tests/layout.test.mjs               each mission's own seed, both layers (20 builds)
//   node tests/layout.test.mjs --seeds 25    25 level seeds per mission per layer (500 builds, several minutes)
//   node tests/layout.test.mjs --only m2     one mission
// Every build must be free of faults AND keep every route ROUTE_WIDTH units clear from end to end.
const ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }) : k === 'canvas' ? {} : typeof k === 'string' && /^(create|measure)/.test(k) ? () => ({ addColorStop() {}, width: 8 }) : () => {}), set: () => true });
globalThis.document = { createElement: () => ({ width: 32, height: 32, getContext: () => ctx, style: {}, appendChild() {}, remove() {} }), body: { appendChild() {} } };
globalThis.window = globalThis;
const root = new URL('../src/', import.meta.url).href;
const THREE = await import(new URL('../node_modules/three/build/three.module.js', import.meta.url).href);
const { Theme, setTheme } = await import(root + 'core/theme.js');
const { buildWorld } = await import(root + 'game/world.js');
const { MISSIONS } = await import(root + 'data/missions.js');
const { ROUTE_WIDTH } = await import(root + 'game/layout.js');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SEEDS = Math.max(1, +arg('--seeds', 1)), ONLY = arg('--only', '');
let bad = 0, n = 0, narrowest = 99;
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
      const opts = { noTram: escort, keep, center: off ? [-27, -27] : [0, 0], spawn, tanks: om ? 4 : 11, barrels: om ? 6 : 16, layout: m.layout, shape: m.shape, sets: m.sets, pal: m.pal, bg: m.bg };
      let w, F;
      try { w = buildWorld(new THREE.Scene(), m.arena, seed, opts); F = w.layoutCheck(null); }
      catch (e) { F = ['build failed: ' + String(e.stack || e).split('\n').slice(0, 2).join(' | ')]; }
      n++;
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
console.log(bad ? `${bad} of ${n} level builds have layout faults` : `${n} level builds: layout clean, narrowest route ${narrowest.toFixed(1)} (needs ${ROUTE_WIDTH})`);
if (bad) process.exit(1);
