// @ts-check
// Audio cue check: every cue name the source plays must exist in the audio module's table.
// A name that is not in the table is silent in the game (two such names shipped unnoticed), so this fails on any.
//   node tests/audio-cues.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), src = join(root, 'src');
// the audio module imports the theme only; nothing in it touches the DOM at load
const { CUES } = await import(pathToFileURL(join(src, 'core', 'audio.js')).href);

const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js')) files.push(p); } })(src);

const used = new Map(); // name -> [file:line]
const note = (name, where) => { if (!used.has(name)) used.set(name, []); used.get(name).push(where); };
let dynamic = 0;
for (const f of files) {
  const rel = relative(root, f).replace(/\\/g, '/'), lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((ln, i) => {
    // .play('name' ... and .playAt('name' ...  (the audio object goes by several local names: audio, a, A, au)
    // (anim.play('pose') is the frame's animation player, not sound)
    for (const m of ln.matchAll(/(?<!anim)\.play(?:At)?\(\s*'([A-Za-z0-9_]+)'/g)) note(m[1], rel + ':' + (i + 1));
    // a choice between two literals: .play(cond ? 'a' : 'b'
    for (const m of ln.matchAll(/\.play(?:At)?\(\s*[^'",()]+\?\s*'([A-Za-z0-9_]+)'\s*:\s*'([A-Za-z0-9_]+)'/g)) { note(m[1], rel + ':' + (i + 1)); note(m[2], rel + ':' + (i + 1)); }
    // weapon and landing data that names its cue: snd: 'auto', sound: 'land'   ('engine' / 'electric' / 'putter' are vehicle engine kinds, not cues)
    if (!rel.endsWith('core/audio.js')) for (const m of ln.matchAll(/\b(?:snd|sound):\s*'([A-Za-z0-9_]+)'/g)) { if (!['engine', 'electric', 'putter'].includes(m[1])) note(m[1], rel + ':' + (i + 1)); }
    if (/\.play(?:At)?\(\s*[A-Za-z_$][\w$.]*\s*[,)]/.test(ln) && !rel.endsWith('core/audio.js')) dynamic++;
  });
}

const unknown = [...used].filter(([n]) => !CUES[n]);
const unusedCues = Object.keys(CUES).filter((n) => !used.has(n));
// every table entry is well formed: [category, priority 0..3, gap >= 0]
const bad = Object.entries(CUES).filter(([, v]) => !Array.isArray(v) || typeof v[0] !== 'string' || !(v[1] >= 0 && v[1] <= 3) || !(v[2] >= 0));

console.log(`${used.size} cue names used across ${files.length} files, ${Object.keys(CUES).length} defined, ${dynamic} calls take the name from a variable (covered through snd:/sound: data)`);
if (unusedCues.length) console.log('defined but not played from a literal (fine if played through data): ' + unusedCues.join(', '));
if (bad.length) { console.log('malformed table entries: ' + bad.map(([n]) => n).join(', ')); process.exitCode = 1; }
if (unknown.length) {
  for (const [n, where] of unknown) console.log(`UNKNOWN cue "${n}" at ${where.slice(0, 4).join(', ')}${where.length > 4 ? ' …' : ''}`);
  console.log(unknown.length + ' unknown cue name(s): these are silent in the game');
  process.exitCode = 1;
} else console.log('audio cues: all known');
