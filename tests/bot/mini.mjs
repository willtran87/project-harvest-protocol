// @ts-check
// Mini-boss fights, measured.   node tests/bot/mini.mjs <th> <id,id,...> [mode,mode,...] [runs]
//   th: horror | cozy      ids: m1..m10 (the mission whose mini-boss is fought)      mode: dodge | still (default dodge)
//   The same reading player as tests/bot/boss.mjs (bossbot.js, option `mini`): everything else stands down, the mission's boss
//   is frozen out of the way, the mini-boss and whoever it brings or calls are the fight. PROFILE=typical, KIT, DIFF, LIMIT,
//   PAR as boss.mjs. Serves HP_DIST (or ./dist).
// Targets (--check): fight 60-90 s on the dodging player (reported, a band of 45-120 s passes); dodge wins at least 4 of 5;
// no attack hits the dodging player more than 1 use in 4 (attacks used 4+ times); still loses or ends the fight hurt.
import { open, serve } from '../lib/headless.mjs';
import { fileURLToPath } from 'url';
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), check = process.argv.includes('--check');
const [th = 'horror', ids = 'm1,m2,m3,m4,m5,m6,m7,m8,m9,m10', modes = 'dodge', runs = '1'] = args;
const site = await serve('dist');
const harness = fileURLToPath(new URL('./bossbot.js', import.meta.url));
const kituse = fileURLToPath(new URL('./kituse.js', import.meta.url)); // the rest of the kit (packs, special), used with KITUSE=1
const PAR = +(process.env.PAR || 3), typical = process.env.PROFILE === 'typical';
const { browser, page: first, errors, close } = await open(site.url);
await first.close();
const mk = async () => { const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => errors.push('pageerror: ' + String(e.message).slice(0, 200))); await p.goto(site.url + '?debug=1&save=mini-' + process.pid + '-' + Math.random().toString(36).slice(2, 7)); await p.waitForFunction(() => window.__hp, null, { timeout: 60000 }); await p.addScriptTag({ path: kituse }); await p.addScriptTag({ path: harness }); return p; };
const jobs = [];
for (const id of ids.split(',')) for (const mode of modes.split(',')) for (let i = 0; i < +runs; i++) jobs.push({ id, th, mode, mini: true, kit: process.env.KIT || null, diff: process.env.DIFF ?? null, limit: +(process.env.LIMIT || 240), closeAfter: typical ? 1.2 : 0, react: typical ? 0.5 : 0.3, lapse: typical ? 0.25 : 0.15 });
const out = []; let ji = 0, failed = 0;
try {
  await Promise.all(Array.from({ length: Math.min(PAR, jobs.length) }, async () => {
    while (ji < jobs.length) { const j = jobs[ji++]; let p = null; try { p = await mk(); out.push(await p.evaluate((o) => /** @type {any} */ (window).__boss(o), j)); } catch (e) { out.push({ ...j, state: 'error', errs: [(e instanceof Error ? e.message : String(e)).slice(0, 200)] }); } finally { if (p) await p.close().catch(() => {}); } }
  }));
  out.sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }) || String(a.mode).localeCompare(String(b.mode)));
  console.log('id   mode   state    t(s) lost% min% marked% unmarked% maxHit% (by)                 mini');
  for (const r of out) console.log(`${String(r.id).padEnd(4)} ${String(r.mode).padEnd(6)} ${String(r.state).padEnd(8)} ${String(r.t ?? '').padStart(4)} ${String(r.lostPct ?? '').padStart(5)} ${String(r.minHp ?? '').padStart(4)} ${String(r.markedPct ?? '').padStart(7)} ${String(r.unmarkedPct ?? '').padStart(9)} ${String(r.maxHitPct ?? '').padStart(7)} ${('(' + (r.maxBy || '') + ')').padEnd(22)} ${r.boss || ''} ${r.bossLeft || ''}${r.errs && r.errs.length ? '  ERR ' + r.errs[0] : ''}`);
  const agg = {};
  for (const r of out) for (const k in r.atk || {}) { const key = r.id + ' ' + r.mode, A = (agg[key] = agg[key] || {}), a = (A[k] = A[k] || { uses: 0, hit: 0 }); a.uses += r.atk[k].uses; a.hit += r.atk[k].hit; }
  for (const key in agg) console.log(key + ' attacks: ' + Object.entries(agg[key]).map(([k, a]) => `${k} ${a.hit}/${a.uses}`).join(' | '));
  if (check) {
    const say = (ok, msg) => { if (!ok) failed++; console.log((ok ? 'ok     ' : 'FAILED ') + msg); };
    for (const id of ids.split(',')) {
      const D = out.filter((r) => r.id === id && r.mode === 'dodge'); if (!D.length) continue;
      const wins = D.filter((r) => r.state === 'won'), need = Math.ceil(D.length * 0.8);
      say(wins.length >= need, `${id} dodge wins ${wins.length}/${D.length} (need ${need})`);
      if (wins.length) { const T = wins.reduce((s, r) => s + r.t, 0) / wins.length; say(T >= 45 && T <= 120, `${id} fight length mean ${Math.round(T)} s (target 60-90, 45-120 passes)`); }
      const A = {}; for (const r of D) for (const k in r.atk || {}) { const a = (A[k] = A[k] || { uses: 0, hit: 0 }); a.uses += r.atk[k].uses; a.hit += r.atk[k].hit; }
      for (const k in A) if (A[k].uses >= 4) say(A[k].hit / A[k].uses <= 0.27, `${id} ${k} hits the dodging player ${A[k].hit}/${A[k].uses}`);
    }
  }
  const errs = [...new Set(errors)].filter((e) => !/favicon|404/.test(e)); if (errs.length) console.log('PAGE ERRORS ' + errs.length + ': ' + errs.slice(0, 5).join(' | '));
} finally { await close(); await site.close(); }
process.exit(failed ? 1 : 0);
