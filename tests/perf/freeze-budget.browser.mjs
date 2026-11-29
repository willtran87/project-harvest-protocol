// @ts-check
// The frame budget (docs/PERFORMANCE.md): after a mission's loading screen closes no frame may take longer than 50 ms and
// the median must stay under 17 ms.
//   npm run build && node tests/perf/freeze-budget.browser.mjs          (serves ./dist; HP_DIST=<folder> for a build elsewhere)
//   options: --missions=m1  --layers=cozy,horror  --k=0.6  --url=...  --json=<file>
// Plays the same scripted mission as no-late-compile (lib/scenario.mjs) with the mission's own roster and reports, for each
// phase, the median, 95th and 99th percentile and worst frame, and how many frames ran over 34, 50 and 100 ms; also the
// load time with its steps, and the opening fly-over on its own.
// Thresholds (the documented budget is the default; raise them only to keep the test useful on a machine that is busy with
// other work, and say so in the report, never to make a slow change pass):
//   HP_PERF_FRAME_MS=50    worst frame allowed after loading
//   HP_PERF_MEDIAN_MS=17   median frame allowed after loading
//   HP_PERF_ALLOW=0        how many frames may exceed HP_PERF_FRAME_MS before the test fails
// Measure on a quiet machine: numbers taken while other heavy jobs run are good for finding causes, not for sign-off.
import { runAll, phaseTable, loadLine, PLAY } from './lib/run.mjs';

const FRAME = +(process.env.HP_PERF_FRAME_MS || 50), MEDIAN = +(process.env.HP_PERF_MEDIAN_MS || 17), ALLOW = +(process.env.HP_PERF_ALLOW || 0);
const results = await runAll({ lights: false, missions: 'm1', layers: 'cozy,horror', k: 0.6 });
let failed = 0;
console.log(`budget: no frame over ${FRAME} ms${ALLOW ? ' (' + ALLOW + ' allowed)' : ''}, median under ${MEDIAN} ms` + (FRAME !== 50 || MEDIAN !== 17 || ALLOW ? '   [NOT the documented budget of 50 / 17 / 0: thresholds were set by environment]' : ''));
for (const r of results) {
  const tag = r.theme + ' ' + r.id;
  if (r.err) { failed++; console.log(`FAIL  ${tag}: ${r.err}`); continue; }
  const A = r.phases.ALL || { frames: 0, median: 0, worst: 0, over34: 0, over50: 0, over100: 0 };
  let worstIn = '', over = 0;
  for (const k in r.phases) { const p = r.phases[k]; if (p && PLAY(k) && k !== 'ALL' && p.worst === A.worst) worstIn = k; }
  for (const l of r.long) if (l.ms > FRAME) over++; // (the probe keeps the 60 longest: enough to count against a small allowance)
  if (FRAME === 50) over = A.over50;
  const worst = A.worst, n = A.frames, o34 = A.over34, o100 = A.over100, median = A.median;
  const bad = over > ALLOW || median > MEDIAN || r.pageErrors.length;
  if (bad) failed++;
  console.log(`\n${bad ? 'FAIL ' : 'ok   '} ${tag}: worst frame ${worst} ms (in '${worstIn}'), ${over} over ${FRAME} ms, ${o34} over 34 ms, ${o100} over 100 ms, of ${n} frames; median ${median.toFixed(1)} ms`);
  console.log('      ' + loadLine(r));
  const f = r.phases.flyover; if (f) console.log(`      opening fly-over: worst ${f.worst} ms, ${f.over34} over 34 ms, ${f.over50} over 50 ms, ${f.over100} over 100 ms, of ${f.frames} frames`);
  console.log(phaseTable(r).split('\n').map((l) => '      ' + l).join('\n'));
  const top = r.long.slice(0, 8);
  if (top.length) console.log('      longest frames (ms / of which drawing / new programs / texture uploads / buffer uploads):\n' + top.map((l) => `        ${l.phase} at ${(l.t / 1000).toFixed(1)} s: ${l.ms} / ${l.draw} / ${l.programs} / ${l.tex} / ${l.buf}`).join('\n'));
  if (r.slices && r.slices.slow && r.slices.slow.length) console.log('      slice steps over 4 ms: ' + r.slices.slow.map((s) => s.label + ' ' + s.ms).join(', '));
  for (const e of r.pageErrors) console.log('      ' + e.split('\n')[0]);
}
if (failed) { console.log(`\n${failed} of ${results.length} runs broke the frame budget`); process.exit(1); }
console.log(`\nframe budget held in ${results.length} runs`);
