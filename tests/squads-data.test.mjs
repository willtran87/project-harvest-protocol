// @ts-check
// Squad template data (src/data/squads.js): arithmetic and consistency, no browser.   node tests/squads-data.test.mjs
// Every template has both layers' wording and slots that name real kinds; each mission teaches at most one formation and the
// taught group really is that formation; a template filled from a mission's pool never spends more frames than it was given;
// an elite anchors the formation built round its kind; a mixed bag is not mistaken for a formation.
import { readFileSync } from 'node:fs';
import { SQUADS, SQUAD_IDS, SQUAD_PLAN, SQUAD_TEACH, ELITE_ANCHOR, FORM, allowedFor, teachOf, fitKinds, bestFit, fillTemplate, slotIndex } from '../src/data/squads.js';
import { MISSIONS } from '../src/data/missions.js';

const fails = [], ok = (c, what) => { if (!c) fails.push(what); };
// the kinds that exist: ids in the definitions (enemies.js needs a browser to import, so its text is read instead)
const src = ['enemies.js', 'archetypes.js'].map((f) => readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8')).join('\n')
  + readFileSync(new URL('../src/data/enemy-defs.js', import.meta.url), 'utf8')
  + readFileSync(new URL('../src/data/hordes.js', import.meta.url), 'utf8');
const exists = (k) => new RegExp('(^|[\\s{,])' + k + ': \\{', 'm').test(src);
const ROLES = ['wall', 'front', 'siege', 'ranged', 'overwatch', 'guard', 'support', 'flank', 'screen'];
const WAR = /\b(weapons?|kill(s|ed|ing)?|enem(y|ies)|damag(e|ed|ing)|targets?|hull|fir(e|es|ed|ing)|shoot(s|ing)?|shots?|guns?|attack(s|ed|ing)?|destroy(s|ed|ing)?|dead|hostiles?|strike)\b/i;

for (const id of SQUAD_IDS) {
  const T = SQUADS[id];
  for (const k of ['name', 'job', 'counter', 'hint']) { ok(Array.isArray(T[k]) && T[k].length === 2 && T[k][0] && T[k][1], `${id}.${k}: needs [market, war]`); if (T[k] && WAR.test(T[k][0])) fails.push(`${id}.${k}: combat word in the market wording: ${T[k][0]}`); }
  ok(T.first && MISSIONS.some((m) => m.id === T.first), `${id}.first names a mission`);
  ok(SQUAD_PLAN[T.first] === id, `${id}: the mission in .first (${T.first}) is the one that teaches it`);
  ok(T.range > T.near && T.speed > 0, `${id}: range must be beyond near, speed above 0`);
  for (const p of ['corridor', 'open', 'high', 'interior']) ok(T.terrain && T.terrain[p] > 0, `${id}.terrain.${p}`);
  let lead = 0;
  for (const s of T.slots) { ok(ROLES.includes(s.role), `${id}: unknown role ${s.role}`); ok(s.n[0] <= s.n[1], `${id}: slot least above most`); for (const k of s.kinds) ok(exists(k), `${id}: no such kind ${k}`); if (s.lead > 0) lead++; if (s.role === 'guard') ok(T.slots.some((q) => q.role === s.ward), `${id}: a guard's ward (${s.ward}) must be a slot`); }
  ok(lead > 0, `${id}: some slot must be able to lead`);
}
// one formation taught a mission, each once, in mission order
{ const seen = new Set(); for (const [m, id] of Object.entries(SQUAD_PLAN)) { ok(SQUADS[id], `plan ${m}: unknown template ${id}`); ok(!seen.has(id), `plan: ${id} taught twice`); seen.add(id); ok(teachOf(m) === id, 'teachOf'); }
  ok(seen.size === SQUAD_IDS.length, 'every template is taught by some mission');
  let n = 0; for (const m of MISSIONS) { const a = allowedFor(m.id); ok(a.length >= n, `${m.id} knows fewer formations than the mission before it`); n = a.length; if (SQUAD_PLAN[m.id]) ok(a.includes(SQUAD_PLAN[m.id]), `${m.id} does not know what it teaches`); } }
// the taught group is that formation, small, and made of kinds that exist
for (const [m, comp] of Object.entries(SQUAD_TEACH)) {
  const id = SQUAD_PLAN[m], types = []; let frames = 0;
  for (const [t, n] of /** @type {[string, number][]} */ (comp)) { ok(exists(t), `teach ${m}: no such kind ${t}`); if (/^(swarm|scuttler|hopper)$/.test(t)) continue; for (let i = 0; i < n; i++) types.push(t); frames += n; }
  ok(id && fitKinds(id, types).ok && fitKinds(id, types).n === types.length, `teach ${m}: ${JSON.stringify(comp)} is not a ${id}`);
  ok(frames <= FORM.teach.frames, `teach ${m}: ${frames} frames is more than a first meeting should be (${FORM.teach.frames})`);
  ok(bestFit(types, allowedFor(m), null) === id || fitKinds(id, types).ok, `teach ${m}: recognised as something else`);
}
// filling from each mission's own pool: never over the frames given, and what comes out is the template
const cost = (k) => (/^(swarm|scuttler|hopper)$/.test(k) ? 0 : /^(drone|roller|turret)$/.test(k) ? 0.5 : 1);
let filled = 0;
for (const m of MISSIONS) {
  const D = m.obj && m.obj.director; if (!D) continue;
  const A = new Map(); for (const q of D.pool.concat((m.roster && m.roster.slots) || [])) A.set(q[0], (A.get(q[0]) || 0) + q[1]);
  for (const id of allowedFor(m.id)) for (const want of [2, 3, 4, 6]) for (let r = 0; r < 20; r++) {
    const f = fillTemplate(id, (k) => A.get(k) || 0, cost, want, 6); if (!f) continue; filled++;
    ok(f.frames <= want + 0.5, `${m.id} ${id}: ${f.frames} frames for ${want}`);
    const types = []; for (const [t, n] of f.counts) if (cost(t) || !/^(swarm|scuttler|hopper)$/.test(t)) for (let i = 0; i < n; i++) types.push(t);
    ok(fitKinds(id, types).ok, `${m.id} ${id}: filled ${JSON.stringify(f.counts)} which is not a ${id}`);
    for (const [t] of f.counts) ok(A.has(t), `${m.id} ${id}: ${t} is not in the mission's pool`);
  }
  ok(allowedFor(m.id).some((id) => fillTemplate(id, (k) => A.get(k) || 0, cost, 4, 6)), `${m.id}: its pool cannot fill any formation it knows`);
}
// an elite anchors its own formation and takes its base kind's slot
for (const [base, id] of Object.entries(ELITE_ANCHOR)) { ok(SQUADS[id], `anchor ${base}: unknown template`); ok(slotIndex(id, 'x_' + base, []) >= 0, `anchor ${base}: no slot for it in ${id}`); }
{ const f = fillTemplate('pack', (k) => (k === 'charger' || k === 'x_charger' ? 1 : 0), cost, 4, 0, /** @type {any} */ ('x_charger')); ok(f && f.counts.some((q) => q[0] === 'x_charger'), 'an elite ram leads a pack built round it');
  ok(bestFit(['x_sniper', 'shield', 'grunt'], SQUAD_IDS, null) === 'nest', 'an elite lancer with a bulwark is a nest'); }
// recognition: the written groups are what they look like, and a mixed bag is nothing
ok(bestFit(['shield', 'shield', 'bomber'], SQUAD_IDS, null) === 'wall', 'two plates and a lobber are a wall');
ok(bestFit(['shield', 'sniper'], SQUAD_IDS, null) !== 'wall', 'one plate is not a wall');
ok(bestFit(['grunt', 'flamer', 'shield', 'carrier', 'heavy', 'a_conduct'], ['line', 'hunters', 'pack', 'wall'], null) === null, 'six mixed frames are not a hunter pair');
ok(bestFit(['grunt', 'grunt', 'grunt'], SQUAD_IDS, null) === 'line', 'three raiders are a line');

for (const f of fails) console.log('FAIL ' + f);
console.log(fails.length ? `squads data: ${fails.length} failed` : `squads data: ok (${SQUAD_IDS.length} templates, ${Object.keys(SQUAD_TEACH).length} taught, ${filled} fills checked)`);
process.exit(fails.length ? 1 : 0);
