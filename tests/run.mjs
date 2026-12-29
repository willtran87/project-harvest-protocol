// @ts-check
// Test runner.   node tests/run.mjs fast | long | all | perf   [--no-browser] [--skip=file1,file2] [--shard=i/n] [--list]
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
const listOnly = process.argv.includes('--list');
const skipArg = process.argv.find((a) => a.startsWith('--skip='));
const skipSet = new Set(skipArg ? skipArg.slice('--skip='.length).split(',').map((s) => s.trim()).filter(Boolean) : []);
const shardArg = process.argv.find((a) => a.startsWith('--shard='));
let shardIndex = 0;
let shardTotal = 0;
if (shardArg) {
  const m = /^--shard=(\d+)\/(\d+)$/.exec(shardArg);
  if (!m || Number(m[1]) < 1 || Number(m[2]) < 1 || Number(m[1]) > Number(m[2])) {
    console.error(`Invalid ${shardArg}; expected --shard=<i>/<n> with 1 <= i <= n`);
    process.exit(2);
  }
  shardIndex = Number(m[1]);
  shardTotal = Number(m[2]);
}
const FAST = [
  ['lint.mjs'],
  ['typecheck.mjs'], // TypeScript's checker over the files that have opted in, and the data against the shared shapes (docs/TYPES.md; about ten seconds)
  ['save-migration.test.mjs'], ['campaign-payout.test.mjs'], ['input-binds.test.mjs'], ['report-slices.test.mjs'], ['perf-optimizations.test.mjs'], ['naming-audit.mjs'], ['weapon-identity.mjs'], ['ability-cues.mjs'], ['audio-cues.mjs'],
  ['balance-sim.mjs', '--check'], ['boss-data.test.mjs'], ['squads-data.test.mjs'], ['fx-smoke.mjs'], ['gait-audit.mjs'], ['layout.test.mjs'], ['attachment-audit.mjs', '--only=cable,legarm', '--quick'],
  ['smoke.browser.mjs', '--seconds=10', '--missions=m1,m5'], ['debug-gate.browser.mjs'], ['ui/tabs-smoke.browser.mjs'], ['ui/hangar-clicks.browser.mjs'], ['ui/guidance.browser.mjs'],
  ['ui/loading.browser.mjs'], // the mission loading screen: card, tip, no page error, clean hand-off into the fly-over, the deploy-key wait (both layers; under a minute on a GPU, about 80 s on software GL)
  ['supports.browser.mjs', '--missions=m4'],
  ['armour.browser.mjs'], // armour table floor, facing, guard meters, reward caps, the starter weapon's hit rate (both layers, about a minute)
  ['weapons.browser.mjs', '--layers=horror'], // weapon mechanics: trigger timing, formation tools, statuses and their combos, blades (one layer; both with no flag)
  ['backs.browser.mjs', '--layers=horror'],
  ['seasoning.browser.mjs', '--layers=horror'],
  ['squads.browser.mjs', '--quick'], // the shield wall in one layer: straight shots stop on it, lobs and a flank do not, brace and dash, the leader's fall (about a minute)
  ['bystanders.browser.mjs', '--layers=cozy'], // bystanders get out of a fight and come back after it (one layer, mission 1: about a minute on software GL)
  ['holo-timeline.browser.mjs', '--layers=horror'], // the Giraffe fight stepped to Meltdown against the holo rules in docs/HOLOS.md (one layer; both nightly)
];
const LONG = [
  ['attachment-audit.mjs'], ['layout.test.mjs', '--seeds', '30'], ['attachment-audit.mjs', '--only=stow'],
  ['bystanders.browser.mjs', '--missions=m1,m3,m7'], // bystanders in both layers on three missions (about seven minutes on software GL)
  ['smoke.browser.mjs', '--seconds=20', '--missions=m1,m2,m3,m4,m5,m6,m7,m8,m9,m10'], ['ui/layout-stability.browser.mjs', '--all'], ['ui/menus-nav.mjs'],
  ['flat-stack.browser.mjs', '--missions=m1,m2,m3,m4,m5,m6,m7,m8,m9,m10'],
  ['control-chain.browser.mjs'], ['exotic-weapons.browser.mjs'], ['enemy-ordnance.browser.mjs'], ['projectile-fx.browser.mjs'], ['backs.browser.mjs'], ['seasoning.browser.mjs'],
  ['entries.browser.mjs'], // nothing just exists: every hostile comes in by an entry method; every method from above in both layers, counterplay, variety, a mission ending mid-entrance. Long, not fast: about five minutes with a GPU, and its `--quick` cut (one layer) still took over fifteen on a software renderer
  ['entry-ways.browser.mjs'], // the ways in by vehicle, by the level and by each layer's own means: every one the level has a place for, in both layers, and its counterplay (long: several minutes of stepped play)
  ['arrivals.browser.mjs'], // needs real drawing: over 12 minutes on a hosted runner's software renderer, so it runs nightly, not on every push
  ['squads.browser.mjs'], // every formation in both layers, and each mission's taught post (about six minutes on a GPU)
  ['supports.browser.mjs', '--missions=m1,m2,m3,m5,m6,m7,m8,m9,m10'], ['supports.browser.mjs', '--all', '--missions=m3,m7'],
  ['outro.browser.mjs'], // the end of a won mission: every coin collected, results total = HUD total, no damage after the win, the skip (about 50 s on a GPU, over 10 min on software GL, so nightly)
  ['holo-timeline.browser.mjs'], // the Giraffe's holos through the whole fight, both layers (docs/HOLOS.md)
  ['boot-order.browser.mjs'], // first load as a player gets it (no debug, prologue on): never the hub between the boot card and the prologue, also with the prologue's code held back 6 s
];
// perf: the rules in docs/PERFORMANCE.md (npm run test:perf). Not part of `all`: it wants a real GPU and a quiet machine, and
// its whole report is printed, pass or fail, because the numbers are the point.
const PERF = [['perf/no-late-compile.browser.mjs'], ['perf/freeze-budget.browser.mjs'], ['perf/hub-budget.browser.mjs'], ['perf/vignette-budget.browser.mjs']];
const rawList = mode === 'perf' ? PERF : mode === 'long' ? LONG : mode === 'all' ? [...FAST, ...LONG] : FAST;
const filteredList = skipSet.size ? rawList.filter(([file]) => !skipSet.has(file)) : rawList;
const list = shardTotal ? filteredList.filter((_, i) => (i % shardTotal) === shardIndex - 1) : filteredList;
if (listOnly) {
  for (const entry of list) console.log(entry.join(' '));
  process.exit(0);
}
let failed = 0; const t0 = Date.now(); const rows = [];
for (const [file, ...args] of list) {
  if (!existsSync(new URL('./' + file, import.meta.url))) { rows.push([file, 'skipped (not present)', 0]); continue; }
  if (noBrowser && file.includes('.browser.')) { rows.push([file, 'skipped (--no-browser)', 0]); continue; }
  const t = Date.now();
  const r = spawnSync(process.execPath, ['--import', './tests/lib/seed.mjs', 'tests/' + file, ...args], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: (mode === 'perf' ? 40 : LONG.some((t) => t[0] === file && t.join(' ') === [file, ...args].join(' ')) ? 150 : 12) * 60000, killSignal: 'SIGKILL', env: { ...process.env, HP_SEED: process.env.HP_SEED || '1' } });
  const secs = (Date.now() - t) / 1000, ok = r.status === 0;
  if (mode === 'perf') { console.log(`${ok ? 'ok    ' : 'FAILED'} ${[file, ...args].join(' ')}  (${secs.toFixed(1)} s)\n${((r.stdout || '') + (r.stderr || '')).trim()}\n`); rows.push([[file, ...args].join(' '), ok ? 'ok' : 'FAILED', secs]); if (!ok) failed++; continue; }
  const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(ok ? -1 : -25).join('\n');
  rows.push([[file, ...args].join(' '), ok ? 'ok' : 'FAILED', secs]);
  console.log(`${ok ? 'ok    ' : 'FAILED'} ${[file, ...args].join(' ')}  (${secs.toFixed(1)} s)${ok ? '  — ' + tail.slice(0, 140) : '\n' + tail}`);
  if (!ok) failed++;
}
console.log(`\n${mode}: ${rows.length - failed} of ${rows.length} passed in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(failed ? 1 : 0);
