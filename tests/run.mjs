// Test runner.   node tests/run.mjs fast | long | all | perf   [--no-browser]
//   perf: the frame budget and the no-late-compile rule (docs/PERFORMANCE.md); see tests/perf/. HP_DIST=<folder> serves a
//         build made somewhere other than ./dist to every browser test.
//   fast: what CI runs on every push (about five minutes): the quick checks, the gait and layout audits, the quick cable
//         audit and the browser smoke test against ./dist (build first).
//   long: the nightly set: full attachment audit, seeded layouts, the remaining browser checks.
// Every script runs with a seeded Math.random (tests/lib/seed.mjs); a failure prints the seed.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const mode = process.argv[2] || 'fast';
const noBrowser = process.argv.includes('--no-browser');
const FAST = [
  ['save-migration.test.mjs'], ['input-binds.test.mjs'], ['naming-audit.mjs'], ['weapon-identity.mjs'], ['ability-cues.mjs'], ['audio-cues.mjs'],
  ['balance-sim.mjs', '--check'], ['fx-smoke.mjs'], ['gait-audit.mjs'], ['layout.test.mjs'], ['attachment-audit.mjs', '--only=cable', '--quick'],
  ['smoke.browser.mjs', '--seconds=10', '--missions=m1,m5'], ['debug-gate.browser.mjs'], ['ui/tabs-smoke.browser.mjs'],
  ['supports.browser.mjs', '--missions=m4'],
];
const LONG = [
  ['attachment-audit.mjs'], ['layout.test.mjs', '--seeds', '30'], ['attachment-audit.mjs', '--only=stow'],
  ['smoke.browser.mjs', '--seconds=20', '--missions=m1,m2,m3,m4,m5,m6,m7,m8,m9,m10'], ['ui/layout-stability.browser.mjs', '--all'],
  ['flat-stack.browser.mjs', '--missions=m1,m2,m3,m4,m5,m6,m7,m8,m9,m10'],
  ['arrivals.browser.mjs'], // needs real drawing: over 12 minutes on a hosted runner's software renderer, so it runs nightly, not on every push
  ['supports.browser.mjs', '--missions=m1,m2,m3,m5,m6,m7,m8,m9,m10'], ['supports.browser.mjs', '--all', '--missions=m3,m7'],
];
// perf: the rules in docs/PERFORMANCE.md (npm run test:perf). Not part of `all`: it wants a real GPU and a quiet machine, and
// its whole report is printed, pass or fail, because the numbers are the point.
const PERF = [['perf/no-late-compile.browser.mjs'], ['perf/freeze-budget.browser.mjs']];
const list = mode === 'perf' ? PERF : mode === 'long' ? LONG : mode === 'all' ? [...FAST, ...LONG] : FAST;
let failed = 0; const t0 = Date.now(); const rows = [];
for (const [file, ...args] of list) {
  if (!existsSync(new URL('./' + file, import.meta.url))) { rows.push([file, 'skipped (not present)', 0]); continue; }
  if (noBrowser && file.includes('.browser.')) { rows.push([file, 'skipped (--no-browser)', 0]); continue; }
  const t = Date.now();
  const r = spawnSync(process.execPath, ['--import', './tests/lib/seed.mjs', 'tests/' + file, ...args], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: (mode === 'perf' ? 40 : 12) * 60000, killSignal: 'SIGKILL', env: { ...process.env, HP_SEED: process.env.HP_SEED || '1' } });
  const secs = (Date.now() - t) / 1000, ok = r.status === 0;
  if (mode === 'perf') { console.log(`${ok ? 'ok    ' : 'FAILED'} ${[file, ...args].join(' ')}  (${secs.toFixed(1)} s)\n${((r.stdout || '') + (r.stderr || '')).trim()}\n`); rows.push([[file, ...args].join(' '), ok ? 'ok' : 'FAILED', secs]); if (!ok) failed++; continue; }
  const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(ok ? -1 : -25).join('\n');
  rows.push([[file, ...args].join(' '), ok ? 'ok' : 'FAILED', secs]);
  console.log(`${ok ? 'ok    ' : 'FAILED'} ${[file, ...args].join(' ')}  (${secs.toFixed(1)} s)${ok ? '  — ' + tail.slice(0, 140) : '\n' + tail}`);
  if (!ok) failed++;
}
console.log(`\n${mode}: ${rows.length - failed} of ${rows.length} passed in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(failed ? 1 : 0);
