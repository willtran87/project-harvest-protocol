// @ts-check
// Type check (docs/TYPES.md). TypeScript's checker reads the plain JavaScript; nothing is compiled and nothing ships.
//   node tests/typecheck.mjs          the files that have opted in (`// @ts-check` on line 1) and tests/types/contracts.mjs,
//                                     which holds the data files to the shared shapes in src/types. Fails on any error.
//   node tests/typecheck.mjs --all    a report on EVERY file as if it had opted in: errors per folder, per file and per kind.
//                                     Never fails; `--out=<file>` also writes the checker's full output there.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
const all = process.argv.includes('--all');
const out = (process.argv.find((a) => a.startsWith('--out=')) || '').slice(6);

const walk = (dir, list = []) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) { if (f !== 'node_modules' && f !== 'tmp') walk(p, list); } else if (/\.m?js$/.test(f)) list.push(p); } return list; };
const files = [...walk(join(root, 'src')), ...walk(join(root, 'tests'))];
const opted = files.filter((f) => /^\s*\/\/\s*@ts-check\b/.test(readFileSync(f, 'utf8').slice(0, 200)));

const t0 = Date.now();
const r = spawnSync(process.execPath, [tsc, '--noEmit', '-p', root, '--pretty', 'false', ...(all ? ['--checkJs'] : [])], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
const secs = ((Date.now() - t0) / 1000).toFixed(1);
if (r.error) { console.log('typecheck: could not run the checker (' + r.error.message + '). Run `npm ci` first.'); process.exit(1); }
const text = (r.stdout || '') + (r.stderr || '');
const errors = /** @type {RegExpExecArray[]} */ (text.split(/\r?\n/).map((l) => /^(.*?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(l)).filter(Boolean));

if (!all) {
  if (errors.length || r.status !== 0) {
    console.log(text.trim());
    console.log(`\ntypecheck: ${errors.length} error(s) in ${secs} s. An error in tests/types/contracts.mjs means a data file no longer has the shape`);
    console.log('src/types says it has: fix the data, or change the shape there if the change is meant. See docs/TYPES.md.');
    process.exit(1);
  }
  console.log(`typecheck: ${opted.length} of ${files.length} files checked, no errors (${secs} s)`);
  process.exit(0);
}

if (out) writeFileSync(out, text);
const count = (key) => { const m = new Map(); for (const e of errors) { const k = key(e); m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
const folder = (f) => f.replace(/\\/g, '/').split('/').slice(0, -1).join('/');
const sample = new Map(); for (const e of errors) if (!sample.has(e[4])) sample.set(e[4], e[5]);
console.log(`typecheck --all: ${errors.length} errors in ${new Set(errors.map((e) => e[1])).size} of ${files.length} files (${secs} s); ${opted.length} files have opted in\n`);
console.log('by folder\n' + count((e) => folder(e[1])).map(([k, n]) => `  ${String(n).padStart(5)}  ${k}`).join('\n'));
console.log('\nby kind\n' + count((e) => e[4]).map(([k, n]) => `  ${String(n).padStart(5)}  ${k}  ${sample.get(k).slice(0, 110)}`).join('\n'));
console.log('\nby file (30 worst)\n' + count((e) => e[1]).slice(0, 30).map(([k, n]) => `  ${String(n).padStart(5)}  ${k}`).join('\n'));
const clean = files.map((f) => f.slice(root.length).replace(/\\/g, '/')).filter((f) => !errors.some((e) => e[1].replace(/\\/g, '/') === f) && !opted.some((o) => o.slice(root.length).replace(/\\/g, '/') === f));
console.log(`\nclean but not opted in (${clean.length}): add \`// @ts-check\` to these at no cost\n  ` + clean.join('  '));
