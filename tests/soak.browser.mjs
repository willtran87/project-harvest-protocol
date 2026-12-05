// @ts-check
// Soak: start a mission, play a little on the stepped clock, defeat what is there, leave — many times — and check that
// nothing piles up, that a game step stays inside its time budget, and (optionally) keep a screenshot per layer.
//   npm run build && node tests/soak.browser.mjs [--cycles=20] [--shots=dir] [--dir=dist] [--url=...] [--budget=40]
// Budget is the median milliseconds for one game step (drawing is not timed): hosted CI has no GPU, so this is the
// honest stand-in for a frame-rate check there. The default is generous; tighten it on a known machine.
import { open, serve } from './lib/headless.mjs';
import { mkdirSync } from 'node:fs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const cycles = +arg('cycles', '20'), shots = arg('shots', ''), budget = +arg('budget', '40');
const u0 = arg('url', null), site = u0 ? null : await serve(arg('dir', 'dist'));
const { page, errors, close } = await open(u0 || (site ? site.url : ''));
if (shots) mkdirSync(shots, { recursive: true });
const ids = ['m1', 'm3', 'm5', 'm8', 'm2', 'm6'];
const rows = /** @type {any[]} */ ([]); let failed = 0;
const fail = (m) => { failed++; console.log('FAIL  ' + m); };
try {
  for (let i = 0; i < cycles; i++) {
    const layer = /** @type {'cozy' | 'horror'} */ (i % 2 ? 'cozy' : 'horror'), id = ids[i % ids.length];
    const r = /** @type {any} */ (await page.evaluate(async ([layer, id]) => {
      __hp.hold(false); __hp.theme(layer); __hp.start(id);
      for (let k = 0; k < 400 && !(__hp.app.battle && __hp.app.state === 'battle'); k++) await new Promise((res) => setTimeout(res, 100));
      const b = __hp.app.battle; if (!b) return { err: 'no battle' };
      __hp.hold(true);
      const p = b.player; b.spawnGroup([['grunt', 4]], {});
      const times = [];
      // timed steps do not draw (CI's software GL takes about a second a frame); one untimed frame in 60 is drawn so the
      // geometries and textures that drawing uploads are still counted for the leak check
      for (let k = 0; k < 360; k++) { p.hp = p.maxHp; const t = performance.now(); __hp.step(1 / 60, 1, false); times.push(performance.now() - t); if (k % 60 === 59) __hp.step(0, 1, true); if (k === 240) for (const e of b.enemies) if (e.alive && !(e.def && e.def.boss)) { try { e.takeDamage(1e6, 0, 1); } catch (err) { /* a type without that path */ } } }
      times.sort((x, y) => x - y);
      return { median: times[times.length >> 1], p95: times[Math.floor(times.length * 0.95)], faults: { ...window.__hpFaults.count } };
    }, /** @type {const} */ ([layer, id])));
    if (r.err) { fail(`cycle ${i} ${layer} ${id}: ${r.err}`); continue; }
    // the screenshots are kept for people to look at, not checked: a slow one (software GL) is noted, not a failure
    if (shots && i < 4) { await page.evaluate(() => __hp.step(0, 1, true)); await page.screenshot({ path: `${shots}/${layer}-${id}.png`, timeout: 120000 }).catch((e) => console.log(`note  cycle ${i}: no screenshot (${String(e.message || e).split('\n')[0]})`)); }
    const mem = await page.evaluate(async () => { __hp.app.gotoHub('hangar'); __hp.step(1 / 60, 30); const m = __hp.app.px.renderer.info.memory, pm = /** @type {any} */ (performance).memory; return { geo: m.geometries, tex: m.textures, heap: pm ? Math.round(pm.usedJSHeapSize / 1048576) : null }; });
    rows.push({ i, layer, id, ...r, ...mem });
    if (Object.keys(r.faults).length) fail(`cycle ${i} ${layer} ${id}: faults ${JSON.stringify(r.faults)}`);
    console.log(`cycle ${String(i).padStart(2)} ${layer.padEnd(6)} ${id.padEnd(3)} step median ${r.median.toFixed(1)} ms, p95 ${r.p95.toFixed(1)} ms | geometries ${mem.geo}, textures ${mem.tex}${mem.heap ? ', heap ' + mem.heap + ' MB' : ''}`);
  }
  if (rows.length >= ids.length + 4) {
    // growth: compare the average of the last quarter with the quarter that follows the first visit to every mission (each
    // mission's first visit adds what it keeps cached: measured 31 → 102 textures over the six, then flat)
    const q = Math.max(2, Math.floor(rows.length / 4)), head = rows.slice(ids.length, ids.length + q), tail = rows.slice(-q), avg = (a, k) => a.reduce((s, r) => s + r[k], 0) / a.length;
    for (const k of ['geo', 'tex']) { const grow = avg(tail, k) - avg(head, k); if (grow > 12) fail(`${k === 'geo' ? 'geometries' : 'textures'} grew by ${grow.toFixed(1)} between early and late cycles (leak)`); else console.log(`ok    ${k === 'geo' ? 'geometries' : 'textures'} steady (${avg(head, k).toFixed(0)} → ${avg(tail, k).toFixed(0)})`); }
  } else if (rows.length) console.log(`note  growth not checked: needs ${ids.length + 4} cycles or more`);
  if (rows.length >= 4) {
    const med = rows.map((r) => r.median).sort((a, b) => a - b)[rows.length >> 1];
    if (med > budget) fail(`median game step ${med.toFixed(1)} ms is over the ${budget} ms budget`); else console.log(`ok    median game step ${med.toFixed(1)} ms (budget ${budget})`);
  }
  const real = errors.filter((e) => e.startsWith('pageerror')); if (real.length) fail('page errors: ' + real.slice(0, 3).join(' | '));
} catch (err) { fail('the test itself threw: ' + (err instanceof Error ? err.stack || err.message : String(err))); }
await close(); if (site) await site.close();
if (failed) { console.log(failed + ' soak check(s) failed'); process.exit(1); }
console.log('soak ok');
