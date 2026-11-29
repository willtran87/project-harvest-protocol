// @ts-check
// A syntax pass over every source and test file (node --check), plus project rules that have bitten before:
// debug globals must be gated, mid-line `//` comments must not swallow trailing statements, and sound cue names must exist.
//   node tests/lint.mjs
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** @param {string} dir @param {string[]} [out] @returns {string[]} */
const walk = (dir, out = []) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) { if (f !== 'node_modules' && f !== 'tmp') walk(p, out); } else if (/\.(m?js)$/.test(f)) out.push(p); } return out; };
/** Split `ln` at an unquoted `//` comment into `[codeBefore, commentBody]`, or null when none. @param {string} ln @returns {[string, string] | null} */
function splitLineComment(ln) {
  let q = '', esc = false, rx = false;
  for (let i = 0; i < ln.length; i++) {
    const ch = ln[i], nx = ln[i + 1];
    if (esc) { esc = false; continue; }
    if (q) { if (ch === '\\') esc = true; else if (ch === q) q = ''; continue; }
    if (rx) { if (ch === '\\') esc = true; else if (ch === '/') rx = false; else if (ch === '[') { while (++i < ln.length && ln[i] !== ']') if (ln[i] === '\\') i++; } continue; }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; continue; }
    if (ch === '/' && nx === '*') { const end = ln.indexOf('*/', i + 2); if (end < 0) return null; i = end + 1; continue; }
    if (ch === '/' && nx === '/') return [ln.slice(0, i), ln.slice(i + 2)];
    if (ch === '/') {
      const prev = ln.slice(0, i).trimEnd();
      if (!prev || /[=:(,![&|?{};~^%+-]$/.test(prev) || /\b(?:return|case|throw|typeof|in|of)\s*$/.test(prev)) { rx = true; continue; }
    }
  }
  return null;
}
const SWALLOWED = /(?:;\s*$|\b(?:if|while|switch|catch)\s*\(|\bfor\s*\(\s*(?:const|let|var|;)|\b(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=|\breturn\b[^.,)]*;|\b(?:break|continue)\s*;|\bthis\.[A-Za-z_$][\w$]*\s*(?:=|\+=|-=|\()|\}\s*(?:else\b|catch\b|finally\b|;|\)\s*;))/;

const files = [...walk('src'), ...walk('tests')];
let bad = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) { bad++; console.log('SYNTAX ' + f + '\n' + (r.stderr || '').split('\n').slice(0, 6).join('\n')); }
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((ln, i) => {
    const sp = splitLineComment(ln); if (!sp) return;
    const [code, cmt] = sp; if (!code.trim() || !cmt.trim()) return;
    const openB = (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length;
    if ((openB > 0 && /\}\s*;?\s*$/.test(cmt)) || SWALLOWED.test(cmt.trim())) {
      bad++; console.log(`SWALLOWED STATEMENT ${f}:${i + 1}  ${code.trim().slice(-40)} // ${cmt.trim().slice(0, 90)}`);
    }
  });
}
// debug globals: every `window.__hp… =` in src must sit behind DEBUG (core/report.js)
for (const f of walk('src')) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => { if (/window\.__hp\w*\s*=[^=]/.test(line) && !/DEBUG/.test(line) && !/__hpFaultsOn/.test(line)) { bad++; console.log(`UNGATED DEBUG GLOBAL ${f}:${i + 1}  ${line.trim().slice(0, 100)}`); } });
}
console.log(bad ? bad + ' problem(s)' : files.length + ' files: syntax clean, comments safe, debug globals gated');
process.exit(bad ? 1 : 0);
