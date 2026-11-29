// @ts-check
// Nothing is built for the first time during play (docs/PERFORMANCE.md, rules 1 to 3).
//   npm run build && node tests/perf/no-late-compile.browser.mjs        (serves ./dist; HP_DIST=<folder> for a build elsewhere)
//   options: --missions=m1,m5  --layers=cozy,horror  --k=0.6  --full  --url=...  --json=<file>
// Plays a scripted mission in each layer: arrival, every hostile kind the mission can bring on (walking in and in pods),
// each damage look, defeats and what they leave, elites, the swarm, hostile vehicles, the mini-boss, effects, ground marks,
// pick-ups, wrecking, a pass over the whole level, the boss where there is one, the win and lift-off (and on mission 5 in
// the market layer, the reveal). --full brings on every hostile kind in the game instead of the mission's own.
// Fails when, after the mission's loading screen has closed:
//   - the renderer makes a new shader program (the report names the material, the object and which parameter was new);
//   - game code sets needsUpdate = true on a material (three then works the program out again);
//   - the set of lights changes (every lit material would need a different program).
// A late program is fixed in the thing that owns it: make one up front, or add it to the warm-up list (src/game/warmlist.js).
import { runAll, loadLine } from './lib/run.mjs';

const results = await runAll({ lights: true, missions: 'm1,m5', layers: 'cozy,horror', k: 0.6 });
let failed = 0;
for (const r of results) {
  const tag = r.theme + ' ' + r.id;
  if (r.err) { failed++; console.log(`FAIL  ${tag}: ${r.err}`); continue; }
  const late = r.late.reduce((n, l) => n + l.programs.length, 0), bumps = r.bumps.reduce((n, b) => n + b.n, 0);
  const bad = late || bumps || r.lights.length || r.pageErrors.length;
  console.log(`${bad ? 'FAIL ' : 'ok   '} ${tag}: ${r.programsAtArm} programs when loading closed, ${late} made later; ${bumps} material needsUpdate from game code (${r.drawBumps} from three's two-pass draw); ${r.lights.length} light-set changes; ${loadLine(r)}`);
  if (bad) failed++;
  for (const l of r.late) for (const p of l.programs) {
    console.log(`      late program in '${l.phase}' at ${(l.t / 1000).toFixed(1)} s (frame took ${l.frameMs} ms): ${p.shader}: ${p.why}`);
    for (const o of p.owners.slice(0, 2)) console.log(`          drawn by ${o.chain} [${o.mat} #${o.color} ${o.flags}; ${o.verts} vertices; at ${o.at}]`);
    if (!p.owners.length) console.log('          (no object in the scene holds it now: a shadow-pass material, or something already removed)');
  }
  for (const b of r.bumps.slice(0, 12)) console.log(`      needsUpdate x${b.n} (first in '${b.phase}'): ${b.where}`);
  for (const c of r.lights.slice(0, 6)) console.log(`      lights changed in '${c.phase}' at ${(c.t / 1000).toFixed(1)} s: ${c.from} -> ${c.to}`);
  for (const e of r.pageErrors) console.log('      ' + e.split('\n')[0]);
  if (r.errors.length) console.log('      (script steps that threw, not counted: ' + r.errors.slice(0, 6).join(' | ') + ')');
}
if (failed) { console.log(`${failed} of ${results.length} runs compiled, re-derived or re-lit something after loading closed`); process.exit(1); }
console.log(`no late compiles: ${results.length} runs clean`);
