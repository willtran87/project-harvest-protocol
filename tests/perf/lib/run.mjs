// @ts-check
// Shared runner for the performance tests: serves a build, opens a fresh headless page for each layer and mission (a fresh
// page, because shader programs made by one mission would hide a late compile in the next), installs the probe and plays
// the scripted mission.
//   --dir=dist | --url=http://127.0.0.1:5199/   --missions=m1,m5   --layers=cozy,horror   --k=0.6 (time scale)   --full   --json=<file>
// HP_DIST=<folder> serves a build made outside the project (tests/lib/headless.mjs).
import { writeFileSync } from 'node:fs';
import { open, serve } from '../../lib/headless.mjs';
import { installProbe } from './probe.mjs';
import { runScenario } from './scenario.mjs';

export const arg = (k, d) => { const a = process.argv.find((x) => x === '--' + k || x.startsWith('--' + k + '=')); return a ? (a.includes('=') ? a.slice(k.length + 3) : true) : d; };

// phases that are play: everything after the loading screen has closed
export const PLAY = (name) => name !== 'boot' && name !== 'load';

export async function runAll({ lights = false, missions = 'm1,m5', layers = 'cozy,horror', k = 0.6 } = {}) {
  const u0 = arg('url', null), site = u0 ? null : await serve(String(arg('dir', 'dist')));
  const url = String(u0 || (site && site.url));
  const ids = String(arg('missions', missions)).split(','), ls = String(arg('layers', layers)).split(',');
  const out = [];
  try {
    for (const theme of ls) for (const id of ids) {
      const { page, errors, close } = await open(url, { width: 1280, height: 720 });
      let r;
      try {
        await page.evaluate(installProbe, { lights });
        r = await page.evaluate(runScenario, { theme, id, full: !!arg('full', false), k: +arg('k', k) });
      } catch (e) { r = { err: 'the run threw: ' + (e instanceof Error ? e.stack || e.message : String(e)).slice(0, 500) }; }
      r.theme = theme; r.id = id; r.pageErrors = errors.filter((e) => e.startsWith('pageerror')).slice(0, 5);
      out.push(r);
      await close();
    }
  } finally { if (site) await site.close(); }
  const jf = arg('json', null); if (jf) writeFileSync(jf, JSON.stringify(out, null, 1));
  return out;
}

export const pad = (s, n) => String(s).padEnd(n);
export const lpad = (s, n) => String(s).padStart(n);
export function phaseTable(r) {
  const rows = [pad('phase', 10) + lpad('frames', 7) + lpad('median', 8) + lpad('p95', 7) + lpad('p99', 7) + lpad('worst', 7) + lpad('>34', 5) + lpad('>50', 5) + lpad('>100', 5)];
  for (const k in r.phases) { const p = r.phases[k]; if (!p || !PLAY(k)) continue; rows.push(pad(k, 10) + lpad(p.frames, 7) + lpad(p.median, 8) + lpad(p.p95, 7) + lpad(p.p99, 7) + lpad(p.worst, 7) + lpad(p.over34, 5) + lpad(p.over50, 5) + lpad(p.over100, 5)); }
  return rows.join('\n');
}
export function loadLine(r) {
  const t = r.loadTimes, w = r.warm;
  return `load ${r.loadMs} ms` + (t ? ` (set-up steps: ${Object.entries(t.steps || {}).map(([k, v]) => k + ' ' + v).join(', ')}; warm-up ${t.warm} ms` + (w ? `: ${w.builders} builders, ${w.drawn} objects drawn in ${w.batches} batches, ${w.programs} programs, compile ${w.compileMs} ms, draw ${w.drawMs} ms` : '') + ')' : '');
}
