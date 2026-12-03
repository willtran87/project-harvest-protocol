// @ts-check
// Headless effects smoke test: builds the effects system with shaped particles, runs every new emitter and many frames,
// and fails on a throw, a non-finite matrix, a stolen warning ring or a budget that never thins.  Run: node tests/fx-smoke.mjs
const root = new URL('../', import.meta.url).href;
/** @type {any} */ (globalThis).localStorage = { getItem: () => null, setItem() {} };
// a canvas stand-in: texture builders only need calls that do nothing
const ctx2d = new Proxy(function () {}, { get: (t, k) => (k === 'canvas' ? { width: 64, height: 64 } : k === 'data' ? new Uint8ClampedArray(64 * 64 * 4) : ctx2d), set: () => true, apply: () => ctx2d });
/** @type {any} */ (globalThis).document = { createElement: () => ({ width: 64, height: 64, style: {}, getContext: () => ctx2d, addEventListener() {} }), createElementNS: () => ({ style: {} }) };
globalThis.window = globalThis.window || { addEventListener() {}, devicePixelRatio: 1 };
const THREE = await import('three');
const { Fx } = await import(root + 'src/gfx/fx.js');
const { SIG_CUE, LIMB_CUE, playCue } = await import(root + 'src/game/cues.js');
const { SIG, wfx } = await import(root + 'src/game/weaponfx.js');
const { Theme } = await import(root + 'src/core/theme.js');
let bad = 0;
for (const horror of [false, true]) {
  Theme.idx = horror ? 1 : 0;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(); cam.position.set(10, 10, 10); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const fx = new Fx(scene, { horror, px: { camera: cam, quality: 'high' } });
  const g = { fx, audio: { ctx: null, vol: 0, play() {}, tone() {}, noise() {} }, floatText() {}, player: { heat: 50, heatCap: 100 }, zones: { add() {} }, horror };
  try {
    if (!fx.sp.ok) throw new Error('sprites failed to build');
    for (const f of ['plaza', 'court', 'yard', 'garden', 'kitchen', 'ice', 'dock', 'bazaar']) for (const leg of ['legs_biped', 'legs_ostrich', 'legs_quad', 'legs_pillar', 'legs_flipper', 'legs_tentacle']) { fx.step(1, 2, 0.5, { leg, floor: f, wet: 0, edge: 9 }); fx.step(1, 2, 0.5, { leg, floor: f, wet: 0.8, edge: 0.5, heavy: true }); }
    for (const leg of ['legs_tread', 'legs_wheel', 'legs_ball', 'legs_slither', 'legs_hover']) for (let i = 0; i < 6; i++) fx.roll(i, 0, 1, { leg, floor: 'dock', wet: i % 2 });
    for (const k in SIG_CUE) playCue(fx, SIG_CUE[k], 0, 0); for (const k in LIMB_CUE) playCue(fx, LIMB_CUE[k], 2, 2);
    const t = { x: 1, z: 1, radius: 1 }; for (const k of ['block', 'kill', 'ally', 'cover', 'graze', 'dodge']) fx.feedback(k, t, { x: 1, y: 1.5, z: 1 }, g);
    for (const id in SIG) { wfx(id, 'muzzle', g, 0, 1.5, 0, 0.3); wfx(id, 'flight', g, { x: 1, y: 1.5, z: 1, age: 1 }, 0.6, 0.8); wfx(id, 'impact', g, { x: 2, y: 1, z: 2, aoe: id.length % 3 }); wfx(id, 'beam', g, { x: 0, y: 1.5, z: 0 }, 6, 6); wfx(id, 'scar', g, 0, 0, 9, 9, 1.5); wfx(id, 'swing', g, 0, 1.5, 0, 0.4); for (let i = 0; i < 3; i++) fx.update(1 / 60); }
    fx.sparks(0, 1, 0, 8); fx.smoke(0, 1, 0, 6); fx.dust(0, 0, 8); fx.debris(0, 1, 0, 10); fx.shatter(0, 1, 0, 10); fx.fire(0, 1, 0, 4); fx.muzzle(0, 1, 0, 0.2, 0xffffff, 1.4); fx._hearts(0, 1, 0, 4); fx._stars(0, 1, 0, 6);
    for (let i = 0; i < fx.rings.length; i++) fx.ring(i, 0, 0.2, 2, 5, 0xffffff, 1, 0.07, false); // fill the pool with warning rings
    const r = fx.ring(0, 0, 0.2, 2, 1); if (fx.rings.includes(r)) throw new Error('a cosmetic ring replaced a warning ring');
    for (let i = 0; i < 4000; i++) fx.spr('puff', 0, 1, 0, 0, 1, 0, 2, 0.2, 0.4, 0xffffff); // flood: thinning must engage
    for (let i = 0; i < 200; i++) fx.update(1 / 60);
    let nan = 0; for (const k in fx.sp.L) { const a = fx.sp.L[k].mesh.instanceMatrix.array; for (let i = 0; i < fx.sp.L[k].n * 16; i++) if (!Number.isFinite(a[i])) nan++; }
    if (nan) throw new Error(nan + ' non-finite matrix values');
    console.log(horror ? 'war   ' : 'market', 'ok', JSON.stringify(fx.stats));
    if (!fx.stats.thinned) { console.log('thinning never engaged'); bad++; }
    fx.clear();
  } catch (e) { console.log(horror ? 'war' : 'market', 'FAIL', (e instanceof Error ? e.stack || e.message : String(e)).split('\n').slice(0, 3).join(' | ')); bad++; }
}
console.log(bad ? 'FAILED' : 'smoke ok');
if (bad) process.exit(1);
