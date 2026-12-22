// @ts-check
// Boss fights, measured.   node tests/bot/boss.mjs <th> <id,id,...> [mode,mode,...] [runs]
//   th: horror | cozy      ids: m4 (Lancer Prime), m5 (Giraffe), m8 (Furnace Hull), m9 (siege crawler), m10 (the Chorus)
//   mode: still | old | dodge | blind (bossbot.js; default dodge,still; blind = dodges but never uses an opening)      runs: fights per id and mode (default 1)
//   DIFF=0|1|2 (Gentle / Standard / Spicy), KIT=k4|k7|k10 (a bought build), LOADOUT='{"wl":"w_rail"}' (any parts over the starter),
//   LIMIT=<seconds a fight may last>, PROFILE=typical (reading player at 0.5 s reaction, 25% lapses, closes on a down 1.2 s late; default careful 0.3 s / 15%), FULL=1 (play the whole mission first and carry the hull left into the boss; reports pre), PRE=1 (as FULL=1, but harness.js's mission player plays up to the boss, on a held clock; BOT=near|smart picks how it fights, MEND=1 uses a fitted mending pack under half hull), KITUSE=1 (the rest of the kit, kituse.js: in the fight too, the mending pack, the back launcher and the driver's special before a hit it cannot leave), PAR=<pages at once, default 3>, --check: exit 1 unless the targets below are met.
// Serves HP_DIST (or ./dist) itself; PORT=<n> uses a server that is already running instead.
// Targets (--check): dodge wins at least 4 of 5 with 30-70% hull lost; still loses every time; no attack hits the dodging
// player more than 1 use in 4 (attacks used 4+ times); unmarked damage under 10% of what the dodging player takes.
import { open, serve } from '../lib/headless.mjs';
import { fileURLToPath } from 'url';
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), check = process.argv.includes('--check'), raw = process.argv.includes('--json');
const [th = 'horror', ids = 'm4', modes = 'dodge,still', runs = '1'] = args;
const site = process.env.PORT ? null : await serve('dist');
const base = process.env.PORT ? `http://127.0.0.1:${process.env.PORT}/` : (site ? site.url : '');
const harness = fileURLToPath(new URL('./bossbot.js', import.meta.url));
const kituse = fileURLToPath(new URL('./kituse.js', import.meta.url)); // the rest of the kit (packs, special), used with KITUSE=1
const PAR = +(process.env.PAR || 3);
const PRE = !!process.env.PRE, playHarness = fileURLToPath(new URL('./harness.js', import.meta.url)); // PRE=1 (with FULL=1): harness.js plays the mission up to the boss, this bot fights it
const { browser, page: first, errors, close } = await open(base);
await first.close();
const mk = async () => { const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => errors.push('pageerror: ' + String(e.message).slice(0, 200))); await p.goto(base + '?debug=1&save=boss-' + process.pid + '-' + Math.random().toString(36).slice(2, 7)); await p.waitForFunction(() => window.__hp, null, { timeout: 60000 }); await p.addScriptTag({ path: kituse }); await p.addScriptTag({ path: harness }); if (PRE) await p.addScriptTag({ path: playHarness }); return p; };
const jobs = [];
for (const id of ids.split(',')) for (const mode of modes.split(',')) for (let i = 0; i < +runs; i++) jobs.push({ id, th, mode, kit: process.env.KIT || null, diff: process.env.DIFF ?? null, limit: +(process.env.LIMIT || 420), loadout: process.env.LOADOUT ? JSON.parse(process.env.LOADOUT) : null, hold: !!process.env.HOLD, full: !!process.env.FULL || PRE, pre: PRE, bot: process.env.BOT || null, mend: !!process.env.MEND, use: !!process.env.KITUSE, closeAfter: process.env.PROFILE === 'typical' ? 1.2 : 0, react: process.env.REACT ? +process.env.REACT : process.env.PROFILE === 'typical' ? 0.5 : 0.3, lapse: process.env.LAPSE ? +process.env.LAPSE : process.env.PROFILE === 'typical' ? 0.25 : 0.15 }); // HOLD=1: no reinforcements or nests during the fight (what bossFight() asks of the director and swarm); REACT=<s>: the reading player's reaction time
const out = []; let ji = 0, failed = 0;
try {
  await Promise.all(Array.from({ length: Math.min(PAR, jobs.length) }, async () => {
    while (ji < jobs.length) { const j = jobs[ji++]; let p = null; try { p = await mk(); out.push(await p.evaluate((o) => /** @type {any} */ (window).__boss(o), j)); } catch (e) { out.push({ ...j, state: 'error', errs: [(e instanceof Error ? e.message : String(e)).slice(0, 200)] }); } finally { if (p) await p.close().catch(() => {}); } }
  }));
  out.sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }) || String(a.mode).localeCompare(String(b.mode)));
  if (raw) for (const r of out) console.log(JSON.stringify(r));
  else {
    console.log('id   mode   state    t(s) lost% min% marked% unmarked% ground% unmShare maxHit% (by)                dashes  boss');
    for (const r of out) console.log(`${String(r.id).padEnd(4)} ${String(r.mode).padEnd(6)} ${String(r.state).padEnd(8)} ${String(r.t ?? '').padStart(4)} ${String(r.lostPct ?? '').padStart(5)} ${String(r.minHp ?? '').padStart(4)} ${String(r.markedPct ?? '').padStart(7)} ${String(r.unmarkedPct ?? '').padStart(9)} ${String(r.groundPct ?? '').padStart(7)} ${String(r.unmarkedShare ?? '').padStart(8)} ${String(r.maxHitPct ?? '').padStart(7)} ${('(' + (r.maxBy || '') + ')').padEnd(22)} ${String(r.dashes ?? '').padStart(6)}  ${r.boss || ''} ${r.bossLeft || ''}${r.pre ? `  pre ${r.pre.t}s lost ${r.pre.lost}% in at ${r.pre.hpIn}% | mission ${r.missionT}s` : r.preT ? `  pre ${r.preT}s lost ${r.preLost}%` : ''}${r.errs && r.errs.length ? '  ERR ' + r.errs[0] : ''}`);
    // per attack, summed over the runs of each id and mode
    const agg = {};
    for (const r of out) for (const k in r.atk || {}) { const key = r.id + ' ' + r.mode, A = (agg[key] = agg[key] || {}), a = (A[k] = A[k] || { uses: 0, hit: 0, dmgPct: 0 }); a.uses += r.atk[k].uses; a.hit += r.atk[k].hit; a.dmgPct += r.atk[k].dmgPct; }
    for (const key in agg) console.log(key + ' attacks: ' + Object.entries(agg[key]).map(([k, a]) => `${k} ${a.hit}/${a.uses}${a.uses ? ' (' + Math.round(100 * a.hit / a.uses) + '%)' : ''} ${a.dmgPct.toFixed(0)}%hull`).join(' | '));
  }
  if (check) {
    const say = (ok, msg) => { if (!ok) failed++; console.log((ok ? 'ok     ' : 'FAILED ') + msg); };
    for (const id of ids.split(',')) {
      const D = out.filter((r) => r.id === id && r.mode === 'dodge'), St = out.filter((r) => r.id === id && r.mode === 'still');
      if (D.length) {
        const wins = D.filter((r) => r.state === 'won'), need = Math.ceil(D.length * 0.8);
        say(wins.length >= need, `${id} dodge wins ${wins.length}/${D.length} (need ${need})`);
        const lost = wins.map((r) => r.lostPct); if (lost.length) { const avg = lost.reduce((s, v) => s + v, 0) / lost.length; say(avg >= 30 && avg <= 70, `${id} dodge hull lost in wins: mean ${avg.toFixed(0)}% (30-70)`); }
        const dm = D.reduce((s, r) => s + r.markedPct + (r.groundPct || 0), 0), du = D.reduce((s, r) => s + r.unmarkedPct, 0); say(du <= 0.1 * (dm + du) || dm + du === 0, `${id} dodge unmarked share ${(dm + du ? (100 * du) / (dm + du) : 0).toFixed(0)}% of hull lost (under 10)`);
        const A = {}; for (const r of D) for (const k in r.atk || {}) { const a = (A[k] = A[k] || { uses: 0, hit: 0 }); a.uses += r.atk[k].uses; a.hit += r.atk[k].hit; }
        for (const k in A) if (A[k].uses >= 4) say(A[k].hit / A[k].uses <= 0.27, `${id} ${k} hits the dodging player ${A[k].hit}/${A[k].uses}`);
        // neither side may be locked down: boss hits never closer than the kit's gap, and the boss down for well under a third of the fight
        const K2 = D.map((r) => r.kit2).filter(Boolean);
        if (K2.length) { const mg = Math.min(...K2.map((k) => k.minGap ?? 99)), ds = Math.max(...K2.map((k) => k.downShare || 0)); say(mg >= 0.44, `${id} closest two boss hits on the player: ${mg === 99 ? 'none' : mg + ' s'} (0.45 or more)`); say(ds <= 0.3, `${id} boss down for at most ${Math.round(ds * 100)}% of a fight (30 or less)`); }
      }
      const Bl = out.filter((r) => r.id === id && r.mode === 'blind'); // the soft enrage: a player who never uses an opening still sees the fight end (won or lost) by about 6 minutes
      if (Bl.length) say(Bl.every((r) => (r.state === 'won' || r.state === 'lost') && r.t <= 380), `${id} blind fights end by 380 s: ${Bl.map((r) => r.state + ' ' + r.t + 's').join(', ')}`);
      if (St.length) say(St.every((r) => r.state === 'lost'), `${id} still loses ${St.filter((r) => r.state === 'lost').length}/${St.length}`);
    }
  }
  const errs = [...new Set(errors)].filter((e) => !/favicon|404/.test(e)); if (errs.length) console.log('PAGE ERRORS ' + errs.length + ': ' + errs.slice(0, 5).join(' | '));
} finally { await close(); if (site) await site.close(); }
process.exit(failed ? 1 : 0);
