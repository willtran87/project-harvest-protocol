// @ts-check
// Naming audit: every catalogue entry needs a market name and a war name, and neither layer should borrow the other's vocabulary.
// Run: node tests/naming-audit.mjs          (exit code 1 if anything is flagged)
import { PART_LIST } from '../src/mech/parts.js';
import { PILOT_LIST, EXT_LIST } from '../src/mech/mods.js';
import { TRAITS } from '../src/mech/species-data.js';
import { HEAD_MECH } from '../src/mech/head-sigs.js';

// words that belong to one layer only
const WAR = /\b(hull|hostiles?|scrap|salvage|kills?|armou?r|energy|heat|overheat|frame|sortie|radar|mission|weapons?|projectiles?|detonat\w*|explosi\w*|incendiary|ignite\w*)\b/i;
const COZY = /\b(pep|spice|coins?|tips|guests?|leftovers?|utensils?|tidy\w*|caterer|kitchen|pantry|yum)\b/i;
const flags = [];
const check = (where, id, pair) => {
  if (!Array.isArray(pair) || pair.length !== 2 || !pair[0] || !pair[1]) { flags.push([where, id, 'missing pair', JSON.stringify(pair)]); return; }
  const m = pair[0].match(WAR); if (m) flags.push([where, id, 'war word in market text', m[0] + ' :: ' + pair[0]]);
  const c = pair[1].match(COZY); if (c) flags.push([where, id, 'market word in war text', c[0] + ' :: ' + pair[1]]);
};
let n = 0;
for (const p of PART_LIST) { check('part.name', p.id, p.name); check('part.desc', p.id, p.desc); n++; }
for (const [id, h] of Object.entries(HEAD_MECH)) { check('headSig.name', id, h.n); check('headSig.desc', id, h.d); n++; }
for (const p of PILOT_LIST) { check('pilot.name', p.id, p.name); check('pilot.special', p.id, p.special); check('pilot.desc', p.id, p.desc); check('pilot.passive', p.id, p.passive); n++; }
for (const p of EXT_LIST) { check('ext.name', p.id, p.name); check('ext.desc', p.id, p.desc); n++; }
for (const [k, t] of Object.entries(TRAITS)) check('trait.name', k, t.n);
const same = PART_LIST.filter((p) => p.name[0] === p.name[1] && p.price > 0).map((p) => p.id);
const dup = (i) => { const seen = {}, out = []; for (const p of PART_LIST) { const k = p.kind + '|' + p.name[i]; if (seen[k]) out.push(p.id + ' = ' + seen[k] + ' (' + p.name[i] + ')'); else seen[k] = p.id; } return out; };
console.log(n + ' entries checked');
for (const f of flags) console.log(f.join(' | '));
if (same.length) console.log('same name in both layers: ' + same.join(', '));
for (const i of [0, 1]) { const d = dup(i); if (d.length) console.log('duplicate ' + (i ? 'war' : 'market') + ' names within a slot kind: ' + d.join('; ')); }
// ---- market language sweep: no combat words in anything the market layer shows ----
// Scans the source for [market, war] string pairs (banners, float text, labels, tx([...]) and L('market', 'war') calls)
// and flags combat vocabulary in the market half. Dialogue (story.js) is exempt: Tabs is honest there on purpose.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const FORBID = /\b(weapons?|kill(s|ed|ing)?|enem(y|ies)|damag(e|ed|ing)|targets?|hull|ammo|fir(e|es|ed|ing)|shoot(s|ing)?|shots?|guns?|bombs?|missiles?|attack(s|ed|ing)?|destroy(s|ed|ing)?|dead|die[sd]?|war|hostiles?|explo(de|des|ded|sion|sions|sive)|armou?r|pilots?|soldiers?|combat|battle|wound(s|ed)?|bullets?|strike|fight(s|ing)?)\b/i;
const ALLOW = /\b(fired up|on fire sale|open fire sale|shots? of (espresso|syrup)|hot shot|firefl(y|ies)|campfire|bonfire|fireworks?|firework)\b/i;
const SKIP = new Set(['story.js', 'species-ref.js', 'parts.js', 'voc-data.js']); // voc-data.js is the vocabulary table itself, checked through vocFor() below; // parts are checked from the catalogue below; story is dialogue
const files = []; const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js') && !SKIP.has(f)) files.push(p); } }; walk(SRC);
const STR = `(?:'((?:[^'\\\\\\n]|\\\\.)*)'|"((?:[^"\\\\\\n]|\\\\.)*)"|\`((?:[^\`\\\\$]|\\\\.)*)\`)`;
const PAIR = new RegExp(`(?:\\[|\\bL\\()\\s*${STR}\\s*,\\s*${STR}\\s*(?:\\]|\\))`, 'g');
const sweep = []; let pairs = 0;
for (const f of files) {
  const src = readFileSync(f, 'utf8'), lines = src.split('\n');
  for (let i = 0; i < lines.length; i++) {
    PAIR.lastIndex = 0; let m;
    while ((m = PAIR.exec(lines[i]))) {
      const a = m[1] ?? m[2] ?? m[3] ?? '', b = m[4] ?? m[5] ?? m[6] ?? '';
      // a [market, war] pair has prose on both sides and the war half is usually shouting or clipped; ignore plain data pairs
      if (a.length < 3 || b.length < 3 || !/[a-z]/i.test(a) || /^[a-z_]+$/.test(a) && /^[a-z_]+$/.test(b)) continue;
      if (lines[i].startsWith('const PAIRS') || lines[i].includes("['back units', 'packs']") || lines[i].includes("['a decoy', 'a lookalike']")) continue; // the vocabulary table itself is [war, market]
      if (a === b || (/^[a-z_]+$/.test(a) && /^[a-z][A-Za-z_]*$/.test(b))) continue; // same word both sides: data, not wording
      pairs++;
      const hit = a.replace(ALLOW, '').match(FORBID);
      if (hit) sweep.push(f.slice(SRC.length + 1).replace(/\\/g, '/') + ':' + (i + 1) + ' | ' + hit[0] + ' :: ' + a);
    }
  }
}
for (const p of PART_LIST) for (const k of ['name', 'desc']) { const a = p[k] && p[k][0]; const hit = a && a.replace(ALLOW, '').match(FORBID); if (hit) sweep.push('part.' + k + ' ' + p.id + ' | ' + hit[0] + ' :: ' + a); }
// ---- shared single-string text: ability, set, limb and modifier descriptions are written once and re-worded for the market by vocFor().
// They are checked as the market shows them, wherever they come from.
{
  const { vocFor } = await import('../src/ui/voc-data.js');
  const { SIG_DESC, modText } = await import('../src/mech/species-data.js');
  const { LIMB_SIG } = await import('../src/mech/limb-sigs.js');
  let shared = 0;
  const see = (where, text) => { if (!text || typeof text !== 'string') return; shared++; const a = vocFor(text, false); const hit = a.replace(ALLOW, '').match(FORBID); if (hit) sweep.push('shared ' + where + ' | ' + hit[0] + ' :: ' + a); };
  for (const [k, v] of Object.entries(SIG_DESC || {})) see('SIG_DESC.' + k, Array.isArray(v) ? v[0] : v);
  for (const [k, t0] of Object.entries(TRAITS)) { const t = /** @type {any} */ (t0); for (const d of [...(t.t || []), ...(t.d || [])]) see('TRAITS.' + k, Array.isArray(d) ? d[0] : d); }
  for (const [k, s] of Object.entries(LIMB_SIG || {})) { see('LIMB_SIG.' + k + '.name', s.n); see('LIMB_SIG.' + k, Array.isArray(s.d) ? s.d[0] : s.d); }
  for (const p0 of PART_LIST) { const p = /** @type {any} */ (p0); if (p.sig) see('part.sig ' + p.id, p.sig); if (p.mod) { try { see('part.mod ' + p.id, modText(p.mod)); } catch (e) { /* not a text mod */ } } }
  for (const p of PILOT_LIST) for (const k of ['special', 'desc', 'passive', 'name']) see('pilot.' + k + ' ' + p.id, p[k] && p[k][0]);
  for (const p of EXT_LIST) for (const k of ['name', 'desc']) see('ext.' + k + ' ' + p.id, p[k] && p[k][0]);
  console.log(shared + ' shared descriptions checked as the market shows them');
}
console.log(pairs + ' market/war string pairs scanned');
for (const s of [...new Set(sweep)]) console.log('combat word in market text | ' + s);
const bad = flags.length + same.length + dup(0).length + dup(1).length + new Set(sweep).size;
console.log(bad ? bad + ' issue(s)' : 'clean');
process.exit(bad ? 1 : 0);
