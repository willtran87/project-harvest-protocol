// A syntax pass over every source and test file (node --check), plus two project rules that have bitten before:
// debug globals must be gated, and sound cue names must exist (tests/audio-cues.mjs covers the second).
//   node tests/lint.mjs
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (dir, out = []) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) { if (f !== 'node_modules' && f !== 'tmp') walk(p, out); } else if (/\.(m?js)$/.test(f)) out.push(p); } return out; };
const files = [...walk('src'), ...walk('tests')];
let bad = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) { bad++; console.log('SYNTAX ' + f + '\n' + (r.stderr || '').split('\n').slice(0, 6).join('\n')); }
}
// debug globals: every `window.__hp… =` in src must sit behind DEBUG (core/report.js)
for (const f of walk('src')) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => { if (/window\.__hp\w*\s*=[^=]/.test(line) && !/DEBUG/.test(line) && !/__hpFaultsOn/.test(line)) { bad++; console.log(`UNGATED DEBUG GLOBAL ${f}:${i + 1}  ${line.trim().slice(0, 100)}`); } });
}
console.log(bad ? bad + ' problem(s)' : files.length + ' files: syntax clean, debug globals gated');
process.exit(bad ? 1 : 0);
