// @ts-check
// node bal-run.mjs threat <type,type,...> [modes]      |  node bal-run.mjs play <th> <id,id,...> [K] [limit]
// Several pages in one headless browser, a few at a time.
// MINI=1 makes the `play` bot walk to the mission's mini-boss and fight it (FOCUS=0: it aims at whatever is nearest instead of the leader);
// repeat an id for repeat runs (m1,m1,m1,m1,m1). DIFF=0|1|2 sets Gentle / Standard / Spicy. HELD=1: the bot alone moves the clock and nothing
// is drawn (fast without a GPU; the nightly uses it, see tests/bot/nightly.mjs). MEND=1: it uses a fitted mending pack when under half hull.
// KITUSE=1: the rest of the kit as a person uses it (kituse.js: mending pack, the driver's special before a hit it cannot leave).
// BOT=near|smart picks how the `play` bot fights (harness.js: near = nearest target, ignores formations; smart = intended kill
// order, flanks and lobs); unset = the old steady-damage player. LOS=1: straight fire needs a clear line and stops on a linked
// wall's front (without it the bots' fire lands through scenery and walls, as the old player's always did). `ttk` measures time to kill per kind (old | front | back).
// Debugging aids for `play`: CHASEDBG=1 records where the bot stands when it has not moved for 25 s while trying to (and ends that run 20 s
// later, with the state under `chase.stuck`); POOL='[["charger",2,0.4]]' adds types to the mission's reinforcement pool for these runs.
// The game must be served on localhost (debug hooks are on there): `npm run preview` after `npm run build`, then PORT=4173.
import { open } from '../lib/headless.mjs';
import { fileURLToPath } from 'url';
const PORT = process.env.PORT || 4173, [, , cmd, a1, a2, a3, a4] = process.argv;
const harness = fileURLToPath(new URL('./harness.js', import.meta.url));
const kituse = fileURLToPath(new URL('./kituse.js', import.meta.url)); // the rest of the kit (packs, special), used with KITUSE=1
const PAR = +(process.env.PAR || 4);
const { browser, page: first, errors, close } = await open(`http://127.0.0.1:${PORT}/${process.env.QS || ''}`);
const mk = async () => { const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => errors.push('pageerror: ' + String(e.message).slice(0, 200))); await p.goto(`http://127.0.0.1:${PORT}/${process.env.QS || ''}`); await p.waitForFunction(() => window.__hp, null, { timeout: 30000 }); await p.addScriptTag({ path: kituse }); await p.addScriptTag({ path: harness }); return p; };
await first.close();
const pool = async (items, fn) => { const out = []; let i = 0; await Promise.all(Array.from({ length: Math.min(PAR, items.length) }, async () => { const p = await mk(); while (i < items.length) { const it = items[i++]; try { out.push(await fn(p, it)); } catch (e) { out.push({ it, err: (e instanceof Error ? e.message : String(e)).slice(0, 200) }); } } await p.close(); })); return out; };
try {
  if (cmd === 'threat') {
    const modes = a2 ? a2.split(',').map(Number) : [0, 1];
    const res = await pool(a1.split(','), (p, t) => p.evaluate(([t, modes]) => { const W = /** @type {any} */ (window); W.__modes = modes; return W.__threat([t], 20, 2); }, [t, modes]));
    console.log(JSON.stringify(Object.assign({}, ...res)));
  } else if (cmd === 'play') {
    const res = await pool(a2.split(','), (p, id) => p.evaluate((o) => { const W = /** @type {any} */ (window); W.__chaseDbg = o.dbg; W.__stopOnStuck = o.dbg; W.__noToss = o.noToss; if (o.pool) W.__poolAdd = o.pool; return W.__play(o); }, { id, th: a1, K: +(a3 || 8), limit: +(a4 || 900), diff: process.env.DIFF ?? null, kit: process.env.KIT || null, bot: process.env.BOT || null, los: !!process.env.LOS, mini: !!process.env.MINI, held: !!process.env.HELD, mend: !!process.env.MEND, use: !!process.env.KITUSE, focus: process.env.FOCUS !== '0', dbg: !!process.env.CHASEDBG, noToss: !!process.env.NOTOSS, pool: process.env.POOL ? JSON.parse(process.env.POOL) : null }));
    for (const r of res.sort((x, y) => String(x.id).localeCompare(String(y.id), undefined, { numeric: true }))) console.log(JSON.stringify(r));
  } else if (cmd === 'ttk') { // node run.mjs ttk <th> <type,type,...> [old|front|back]   (KIT=k4|k7|k10 for a bought build)
    const types = a2.split(','), n = Math.min(PAR, types.length), parts = Array.from({ length: n }, (_, i) => types.filter((_, j) => j % n === i));
    const res = await pool(parts, (p, ts) => p.evaluate((o) => /** @type {any} */ (window).__ttk(o), { th: a1, types: ts, mode: a3 || 'front', kit: process.env.KIT || null }));
    console.log(JSON.stringify({ th: a1, kit: process.env.KIT || 'starter', mode: a3 || 'front', gun: res[0] && res[0].gun, t: Object.assign({}, ...res.map((r) => r.t || { err: r.err })) }));
  } else if (cmd === 'eval') {
    const p = await mk(); console.log(JSON.stringify(await p.evaluate(a1))); await p.close();
  }
  const errs = [...new Set(errors)]; if (errs.length) console.log('ERRORS ' + errs.length + ': ' + errs.slice(0, 6).join(' | '));
} finally { await close(); }
