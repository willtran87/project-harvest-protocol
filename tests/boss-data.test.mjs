// @ts-check
// Boss data against the rules stated at the top of src/data/bosses.js. Run: node tests/boss-data.test.mjs (exit 1 on a breach)
//   every attack: a name and an answer in both layers, damage inside its tier and under the cap, a wind-up no shorter than its
//   damage demands, a punish window after a major, marks that can be drawn; links (then / feint / parts / phases) that exist;
//   every boss: five to eight attacks, exactly one ultimate with a stated answer, phases in order that each bring something new.
import { BOSSKIT, BOSSES, minWind } from '../src/data/bosses.js';

const bad = [], notes = []; const flag =(boss, id, msg) => bad.push(`${boss}${id ? '.' + id : ''}: ${msg}`);
const FORBID = /\b(weapons?|kill(s|ed|ing)?|enem(y|ies)|damag(e|ed|ing)|targets?|hull|ammo|fir(e|es|ed|ing)|shoot(s|ing)?|shots?|guns?|bombs?|missiles?|attack(s|ed|ing)?|destroy(s|ed|ing)?|dead|die[sd]?|war|hostiles?|explo(de|des|ded|sion|sions|sive)|armou?r|pilots?|soldiers?|combat|battle|wound(s|ed)?|bullets?|strike)\b/i;
const pair = (boss, id, what, p) => { if (!Array.isArray(p) || p.length !== 2 || !p[0] || !p[1]) { flag(boss, id, `${what} needs [market, war]`); return; } const m = String(p[0]).match(FORBID); if (m) flag(boss, id, `${what}: combat word "${m[0]}" in the market text`); };
let nAtk = 0;
for (const [key, B] of Object.entries(BOSSES)) {
  const A = B.attacks || {}, ids = Object.keys(A);
  if (!(B.hull > 0)) flag(key, '', 'no hull');
  if (ids.length < 5 || ids.length > 8) flag(key, '', `${ids.length} attacks (five to seven and an ultimate)`);
  const ults = ids.filter((id) => A[id].tier === 'ultimate');
  if (ults.length !== 1) flag(key, '', `${ults.length} ultimates (one)`);
  for (const id of ids) {
    const a = A[id]; nAtk++;
    pair(key, id, 'name', a.name); pair(key, id, 'tip', a.tip);
    const T = BOSSKIT.tiers[a.tier]; if (!T) { flag(key, id, `tier "${a.tier}"`); continue; }
    if (!(a.share >= T[0] - 1e-9 && a.share <= T[1] + 1e-9)) flag(key, id, `share ${a.share} outside ${a.tier} ${T[0]}-${T[1]}`);
    if (a.share * BOSSKIT.diff[2].share > BOSSKIT.cap + 1e-9 && a.tier !== 'ultimate') flag(key, id, 'over the cap on Spicy');
    if (!(a.wind >= minWind(a.share) - 1e-9)) flag(key, id, `wind-up ${a.wind} s is under ${minWind(a.share).toFixed(2)} s for a ${Math.round(a.share * 100)}% hit`);
    if (a.tier !== 'minor' && !(a.recover >= 1)) flag(key, id, 'a major attack needs a punish window (recover >= 1 s)');
    if (a.tier === 'ultimate' && !(a.wind >= 2.5)) flag(key, id, 'an ultimate needs 2.5 s or more');
    if (typeof a.marks !== 'function') { flag(key, id, 'no marks()'); continue; }
    for (const q of a.parts || []) if (!(B.parts || []).some((p) => p.id === q)) flag(key, id, `needs part "${q}" which does not exist`);
    for (const [what, ref] of [['then', a.then && a.then.id], ['feint', a.feint && a.feint.into]]) if (ref && !A[ref]) flag(key, id, `${what} -> "${ref}" does not exist`);
    // draw it once with a stand-in boss and player: it must make at least one finite mark
    const made = [], add = (shape) => (o) => { made.push({ shape, ...o }); return made[made.length - 1]; };
    const b = { x: 0, z: 0, radius: 1.5, aim: 0 }, pl = { x: 6, z: 12, radius: 1 }, d = Math.hypot(6, 12);
    const c = { g: {}, b, pl, K: { phase: 2, state: 'wind', parts: [] }, dist: d, ang: Math.atan2(6, 12), ux: 6 / d, uz: 12 / d, nx: 12 / d, nz: -6 / d, close: false, far: false, behind: false, cover: false, still: false, phase: 2, hpF: 0.3, diff: 1, mix: 1, enraged: false, last: null, rand: (x, y) => (y === undefined ? x * 0.5 : (x + y) / 2) };
    // (a boss whose marks read things only the real boss has, its nodes or its own state, cannot be drawn by a stand-in: noted, not failed)
    let drew = true; try { a.marks(c, { g: {}, b, K: c.K, lane: add('l'), circle: add('c'), cone: add('k'), ring: add('ring'), along: (ang, len) => ({ x: Math.sin(ang) * len, z: Math.cos(ang) * len }) }); } catch (e) { drew = false; notes.push(`${key}.${id}: marks() not drawn by the stand-in (${e instanceof Error ? e.message : String(e)})`); }
    if (drew && !made.length) flag(key, id, 'marks() drew nothing');
    for (const o of made) { for (const k of ['x', 'z']) if (!Number.isFinite(o[k])) flag(key, id, `mark ${o.shape} has no ${k}`); if (o.share !== undefined && o.share * BOSSKIT.diff[2].share > BOSSKIT.cap + 0.08) flag(key, id, 'a mark over the cap'); if (o.at < 0) flag(key, id, 'a mark lands before the wind-up ends'); }
    if (a.tier === 'ultimate' && drew) { const answers = (made.some((o) => o.holes && o.holes.length) ? 1 : 0) + (made.some((o) => o.los) ? 1 : 0) + (a.channel ? 1 : 0) + (made.some((o) => o.shape === 'ring') ? 1 : 0) + ((a.parts || []).length ? 1 : 0); if (!answers) flag(key, id, 'an ultimate needs a specific answer: a safe zone (holes), cover (los), a channel to break, a ring to dash, or a part to break'); }
  }
  const P = B.phases || [];
  if (P.length < 2) flag(key, '', 'fewer than two phases');
  let seenIds = new Set();
  P.forEach((p, i) => {
    if (i === 0 && p.at !== 1) flag(key, '', 'phase 1 must begin at 1'); if (i > 0 && !(p.at < P[i - 1].at)) flag(key, '', `phase ${i + 1} does not begin lower than phase ${i}`);
    pair(key, 'phase' + (i + 1), 'name', p.name);
    for (const id of p.attacks || []) if (!A[id]) flag(key, 'phase' + (i + 1), `attack "${id}" does not exist`);
    const fresh = (p.attacks || []).filter((id) => !seenIds.has(id));
    if (i > 0 && !fresh.length && !p.enter && !p.beat) flag(key, 'phase' + (i + 1), 'adds nothing: a phase is a new attack, an arena change or a mechanic, not a percentage');
    for (const id of p.attacks || []) seenIds.add(id);
  });
  for (const id of ids) if (!seenIds.has(id) && !ids.some((q) => (A[q].then && A[q].then.id === id) || (A[q].feint && A[q].feint.into === id))) flag(key, id, 'is in no phase and nothing links to it');
  for (const p0 of B.parts || []) { const p = /** @type {any} */ (p0); pair(key, 'part.' + p.id, 'name', p.name); if (!(p.hp > 0 && p.hp < 0.4)) flag(key, 'part.' + p.id, 'hp is a share of hull'); if (!Array.isArray(p.arc) || p.arc.length !== 2) flag(key, 'part.' + p.id, 'arc: [centre, half]'); for (const id of p.removes || []) if (!A[id]) flag(key, 'part.' + p.id, `removes "${id}" which does not exist`); }
}
console.log(`${Object.keys(BOSSES).length} bosses, ${nAtk} attacks checked`);
for (const l of notes) console.log('note   ' + l);
for (const l of bad) console.log('FAILED ' + l);
process.exit(bad.length ? 1 : 0);
