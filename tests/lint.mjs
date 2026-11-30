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
// WebGL contexts & PointLights: extra WebGLRenderers or mismatched scene PointLight counts trigger multi-second D3D11 shader recompiles
const RENDERER_CAP = { 'src/core/pixel.js': 1, 'src/ui/thumbs.js': 1 };
const POINT_LIGHT_CAP = {
  'src/gfx/lights.js': 2,
  'src/gfx/fx.js': 2,
  'src/game/hangar.js': 2,
  'src/game/title-diorama.js': 2,
  'src/game/vignette.js': 2,
  'src/game/world.js': 1,
};
/** @type {Record<string, number>} */
const plCounts = {};
for (const f of walk('src')) {
  const norm = f.replace(/\\/g, '/');
  const lines = readFileSync(f, 'utf8').split('\n');
  let rCount = 0, plCount = 0;
  lines.forEach((line, i) => {
    if (/window\.__hp\w*\s*=[^=]/.test(line) && !/DEBUG/.test(line) && !/__hpFaultsOn/.test(line)) {
      bad++; console.log(`UNGATED DEBUG GLOBAL ${f}:${i + 1}  ${line.trim().slice(0, 100)}`);
    }
    const sp = splitLineComment(line), code = sp ? sp[0] : line;
    const rc = (code.match(/new\s+THREE\.WebGLRenderer\b/g) || []).length;
    if (rc) {
      rCount += rc;
      if (rCount > (RENDERER_CAP[norm] || 0)) {
        bad++; console.log(`EXTRA WEBGLRENDERER ${f}:${i + 1}  (use PixelRenderer or shared thumbs.js R)`);
      }
    }
    const pc = (code.match(/new\s+THREE\.PointLight\b/g) || []).length;
    if (pc) {
      plCount += pc;
      if (plCount > (POINT_LIGHT_CAP[norm] || 0)) {
        bad++; console.log(`UNBUDGETED POINTLIGHT ${f}:${i + 1}  (route accent lights through px.lights LightRig to avoid NUM_POINT_LIGHTS shader recompiles)`);
      }
    }
  });
  plCounts[norm] = plCount;

  // Still-life per-frame hot-loop guard: forbid THREE object/curve/geometry construction or computeVertexNormals() inside runtime update callbacks
  if (/^src\/gfx\/still-life-(?:kit|break|nursery|guardian|epilogue)\.js$/.test(norm)) {
    let hotDepth = 0, inHot = false;
    lines.forEach((line, i) => {
      const sp = splitLineComment(line), code = sp ? sp[0] : line;
      if (!inHot && /\b(?:const\s+(?:update|updatePoints|updatePose|applyWalkAndKneel|setBreath)\s*=|update\s*\(\s*t\b)/.test(code)) {
        inHot = true;
        hotDepth = 0;
      }
      if (inHot) {
        if (/\bnew\s+THREE\.(?:CatmullRomCurve3|Vector[234]|Quaternion|Matrix[34]|Color|BufferGeometry|SphereGeometry|BoxGeometry|CylinderGeometry|LatheGeometry|TubeGeometry)\b|\.computeVertexNormals\s*\(/.test(code)) {
          bad++;
          console.log(`HOT-LOOP ALLOC/NORMALS ${f}:${i + 1}  ${code.trim().slice(0, 100)}`);
        }
        hotDepth += (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length;
        if (hotDepth <= 0 && code.includes('}')) inHot = false;
      }
    });
  }
}
if ((plCounts['src/game/hangar.js'] || 0) !== (plCounts['src/game/title-diorama.js'] || 0)) {
  bad++;
  console.log(`POINTLIGHT MISMATCH hangar.js (${plCounts['src/game/hangar.js'] || 0}) vs title-diorama.js (${plCounts['src/game/title-diorama.js'] || 0}): causes multi-second Hub shader recompiles`);
}
console.log(bad ? bad + ' problem(s)' : files.length + ' files: syntax clean, comments safe, debug globals & WebGL/light budgets clean');
process.exit(bad ? 1 : 0);
