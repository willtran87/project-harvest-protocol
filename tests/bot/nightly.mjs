// @ts-check
// The nightly playthrough gate (.github/workflows/nightly.yml): every war mission, played by the test players with the kit a
// player could plausibly own by then, a few times each; a mission passes when at least `need` of its runs are won (1: these
// players win most missions only some of the time, so the gate catches a mission that has become unwinnable or a fault; how
// often each is won is printed, to read for a mission that has become much harder).
//   node tests/bot/nightly.mjs [--only=m1,m4] [--runs=N]      serves HP_DIST (or ./dist) itself; PORT=<n> uses a running server
// how: 'play'  = tests/bot/run.mjs `play` (harness.js plays the whole mission);
//      'pre'   = tests/bot/boss.mjs PRE=1 (harness.js plays the mission up to the boss, bossbot.js, the reading player, fights it);
//      'fight' = tests/bot/boss.mjs (the boss fight alone, from full hull).
// All run on a held clock (nothing is drawn), so a run costs about the same with or without a GPU. Every run fits a mending
// pack when the kit has one (MEND=1), and uses the rest of its kit as a person would (KITUSE=1, kituse.js: the mending pack in
// a boss fight too, the back launcher there, the driver's special before a hit it cannot leave; KITUSE=0 turns it off).
// bot: harness.js fighting style (unset = the old steady-damage player, 'near').
// Why kits and a win rate (owner decision 2026-12-05): the 2026-11-28 toughness lift (data/tough.js) and the boss hit
// multiplier (BOSSKIT.mul 2.05, about 34% of hull a major hit) are intended. The starter frame cannot carry a mission any
// more, and three read boss hits end a run, so one run is not a verdict. Each row is the weakest of k4 / k7 / k10
// (harness.js KITS) and bot that won the mission reliably when measured (2026-12-05, docs/OPEN-WORK.md has the figures).
// need 0 = watched, not gated: the figures are printed and a fault or page error still fails, but no win is required
// (m8 and m9: harness.js's mission player does not yet survive their missions with any kit, so their boss fights are gated alone).
// Fails (exit 1) on: a row under its win count, a page error, a fault, a set-up failure or a runner crash.
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { serve } from '../lib/headless.mjs';

/** @type {{ id: string, how: 'play' | 'pre' | 'fight', kit: string, bot?: string, runs: number, need: number }[]} */
const PLAN = [
  // won: measured wins/runs (2026-12-05, software GL, HELD). runs is set so that a mission winning at that rate has about a
  // 1-3% chance of losing every run (a false alarm); an unwinnable mission fails every night. Locally, software GL, PAR=2:
  // about 35 min in all.
  { id: 'm1', how: 'play', kit: 'k4', runs: 4, need: 1 }, // won 8/10
  { id: 'm2', how: 'play', kit: 'k7', runs: 5, need: 1 }, // won 7/11 (the rest mostly still going at 900 s)
  // m5 and m9 are watched, not gated (owner decision 2026-12-10: they are meant to be this hard now): their boss overhauls
  // (94eca84 Giraffe, 42k hull; 3f89821 Siege Crawler, hull x3.5 and a 0.32 front glacis) are harder than the reading player
  // wins, even using its whole kit (2026-12-10, KITUSE: m9 fight 1/6, m5 0/6; with a player who misses a third as many marks,
  // LAPSE=0.05: m9 3/6, m5 0/6). It now dodges 85-95% of marked attacks, but a fight is 4-6 min and 300+ attacks, each landed
  // one 20-65% of hull. Gate them again when a test player wins them.
  // m3 (a hold) is gated again: it was 0/18 after 7386fbf, when harness.js stepped out of every mark the shortest way, away
  // from the point the shooters stand round, and never shot what was posted asleep on it (which holds it). It now clears the
  // ring first and sidesteps toward the point (harness.js, hold missions only).
  { id: 'm3', how: 'play', kit: 'k7', bot: 'near', runs: 4, need: 1 }, // won 8/10 (2026-12-10, KITUSE; 3/6 without it)
  { id: 'm4', how: 'pre', kit: 'k7', runs: 6, need: 1 }, // won 6/13
  { id: 'm5', how: 'pre', kit: 'k7', runs: 3, need: 0 }, // won 9/9 before the Giraffe overhaul; 0/6 since, 0/6 with KITUSE
  { id: 'm6', how: 'play', kit: 'k7', runs: 4, need: 1 }, // won 7/9
  { id: 'm7', how: 'play', kit: 'k7', runs: 10, need: 1 }, // won 5/16 (escort; the bot does not shield the convoy); 8/10 with KITUSE (2026-12-10)
  { id: 'm8', how: 'pre', kit: 'k10', runs: 2, need: 0 }, // won 0/16 over every kit and bot: dies before the boss
  { id: 'm8', how: 'fight', kit: 'k10', runs: 6, need: 1 }, // won 8/11
  { id: 'm9', how: 'pre', kit: 'k10', runs: 2, need: 0 }, // won 0/16, as m8
  { id: 'm9', how: 'fight', kit: 'k10', runs: 3, need: 0 }, // won 6/6 before the Crawler overhaul (in 3-6 s: the fight had not begun); 0/6 since, 1/6 with KITUSE (see m5)
  { id: 'm10', how: 'pre', kit: 'k7', runs: 3, need: 1 }, // won 9/9
];

const arg = (k) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const only = arg('only') ? String(arg('only')).split(',') : null, runsArg = arg('runs') ? +String(arg('runs')) : 0;
const plan = PLAN.filter((p) => !only || only.includes(p.id)).map((p) => (runsArg ? { ...p, runs: runsArg, need: Math.min(runsArg, Math.ceil(runsArg * (p.need / p.runs))) } : p));
const site = process.env.PORT ? null : await serve('dist');
const PORT = process.env.PORT || (site ? new URL(site.url).port : '4173');
const dir = (f) => fileURLToPath(new URL('./' + f, import.meta.url));

/** run one runner process; resolves with its stdout lines @param {string[]} args @param {Record<string, string>} env @returns {Promise<{ lines: string[], code: number | null }>} */
const run = (args, env) => new Promise((res) => {
  const p = spawn(process.execPath, args, { env: { ...process.env, PORT, ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  let out = ''; p.stdout.on('data', (d) => { out += d; });
  p.on('close', (code) => res({ lines: out.split(/\r?\n/).filter(Boolean), code }));
});

const t0 = Date.now(), results = /** @type {any[]} */ ([]), problems = /** @type {string[]} */ ([]);
// one runner per way, kit and bot: run.mjs repeats an id once per run; boss.mjs takes one run count for all its ids
const groups = new Map();
for (const p of plan) { const key = p.how + ' ' + p.kit + ' ' + (p.bot || 'old') + (p.how !== 'play' ? ' x' + p.runs : ''); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(p); }
try {
  for (const [key, ps] of groups) {
    const how = ps[0].how, kit = ps[0].kit, g0 = Date.now(), env = { KIT: kit, BOT: ps[0].bot || '', MEND: '1', KITUSE: process.env.KITUSE ?? '1', PAR: process.env.PAR || '3', PRE: how === 'pre' ? '1' : '', FULL: '' };
    const r = how === 'play'
      ? await run([dir('run.mjs'), 'play', 'horror', ps.flatMap((p) => Array(p.runs).fill(p.id)).join(','), '8', '900'], { ...env, HELD: '1' })
      : await run([dir('boss.mjs'), 'horror', ps.map((p) => p.id).join(','), 'dodge', String(ps[0].runs), '--json'], env);
    for (const l of r.lines) {
      if (l.startsWith('{')) { try { const o = JSON.parse(l); o.kit = kit; o.how = how; results.push(o); console.log(JSON.stringify({ id: o.id, how, kit, state: o.state, t: o.t, lostPct: o.lostPct, preT: o.preT, pre: o.pre, boss: o.boss || o.bossLeft, faults: o.faults && o.faults.length ? o.faults : undefined, errs: o.errs && o.errs.length ? o.errs : undefined })); } catch { console.log(l); } }
      else if (/ERRORS/.test(l)) { problems.push(key + ': ' + l.slice(0, 300)); console.log(l); }
    }
    if (r.code) problems.push(`${key}: runner exited ${r.code}`);
    console.log(`-- ${key}: ${Math.round((Date.now() - g0) / 1000)} s`);
  }
} finally { if (site) await site.close(); }

console.log('\nmission how   kit  bot   wins/runs (need)');
for (const p of plan) {
  const R = results.filter((o) => o.id === p.id && o.how === p.how), wins = R.filter((o) => o.state === 'won').length;
  const bad = R.filter((o) => o.state === 'failed' || o.state === 'error' || (o.faults && o.faults.length) || (o.errs && o.errs.length));
  const ok = wins >= p.need && R.length === p.runs && !bad.length;
  if (!ok) problems.push(`${p.id} ${p.how}: ${wins}/${R.length} won (need ${p.need} of ${p.runs})${bad.length ? ', ' + bad.length + ' with faults or errors' : ''}`);
  console.log(`${p.id.padEnd(7)} ${p.how.padEnd(5)} ${p.kit.padEnd(4)} ${(p.bot || 'old').padEnd(5)} ${wins}/${R.length} (${p.need})  ${R.map((o) => o.state + (o.t !== undefined ? ' ' + o.t + 's' : o.preT !== undefined ? ' ' + o.preT + 's' : '')).join(', ')}  ${ok ? (p.need ? 'ok' : 'watch') : 'FAILED'}`);
}
console.log(`total ${Math.round((Date.now() - t0) / 1000)} s`);
if (problems.length) { console.log('\nFAILED:\n  ' + problems.join('\n  ')); process.exit(1); }
