// @ts-check
// Guidance on screen (guide-fix): an objective line is shown within a second even when the banner queue is full, a newer line of
// the same kind replaces a stale one, the win line clears the queue and goes first, the same small line is not repeated within a
// minute, and the goal pointer (a gold star badge, not a hostile arrow) is never drawn over the HUD's panels or bars, at 1280x720
// and 1024x640. Cozy layer, stepped clock, no fly-over.
//   npm run build && node tests/ui/guidance.browser.mjs      (HP_DIST=<folder> serves another build)
import { open, serve } from '../lib/headless.mjs';

const site = await serve('dist');
const { page, errors, close } = await open(site.url, { width: 1280, height: 720 });
let failed = 0;
const fail = (/** @type {string} */ m) => { failed++; console.log('FAIL  ' + m); };
const ok = (/** @type {string} */ m) => console.log('ok    ' + m);

try {
  await page.evaluate(async () => { const hp = /** @type {any} */ (window).__hp; hp.hold(true); hp.theme('cozy'); await hp.start('m2', { warm: false }); });
  // into play: the clock steps until control is handed over
  const st = await page.evaluate(() => { const hp = /** @type {any} */ (window).__hp; for (let i = 0; i < 600 && hp.app.battle.state !== 'play'; i++) hp.step(1 / 60, 1, false); hp.step(1 / 60, 1, true); return hp.app.battle.state; });
  if (st !== 'play') throw new Error('the mission did not reach play (state ' + st + ')');

  // ---- 1. an objective line with a full queue ----
  const r1 = await page.evaluate(() => {
    const hp = /** @type {any} */ (window).__hp, b = hp.app.battle, hx = hp.app.ui.hudx;
    for (let i = 0; i < 40; i++) hp.step(1 / 60, 1, false); // let the opening line settle
    for (let i = 0; i < 7; i++) b.banner(['Filler line ' + i, 'FILLER ' + i], i % 2 ? 'warn' : 'info', 3);
    const full = hx.q.length, t0 = hx.t; let seen = -1;
    b.banner(['Guidance check: go to the stall', 'GUIDANCE CHECK // MOVE'], 'info', 2, 'obj:check');
    for (let i = 0; i < 120 && seen < 0; i++) { hp.step(1 / 60, 1, false); if (hx.cur && /Guidance check/.test(hx.cur.text)) seen = hx.t - t0; }
    // a newer line of the same kind replaces the stale one still waiting
    for (let i = 0; i < 5; i++) b.banner(['Filler again ' + i, 'FILLER AGAIN ' + i], 'info', 3);
    b.banner(['Round 2 of 9 (stale)', 'CONTACT 2/9'], 'info', 2, 'obj:round'); b.banner(['Round 3 of 9', 'CONTACT 3/9'], 'info', 2, 'obj:round');
    const stale = hx.q.filter((/** @type {any} */ x) => /stale/.test(x.text)).length, fresh = hx.q.filter((/** @type {any} */ x) => /Round 3 of 9/.test(x.text)).length + (hx.cur && /Round 3 of 9/.test(hx.cur.text) ? 1 : 0);
    return { full, seen, stale, fresh, max: hx.q.length };
  });
  if (r1.full < 5) fail(`the queue was not full before the objective line (${r1.full})`);
  if (r1.seen < 0 || r1.seen > 1) fail(`objective line shown after ${r1.seen.toFixed(2)} s with a full queue (want within 1 s)`); else ok(`objective line shown ${r1.seen.toFixed(2)} s after it was asked for, queue of ${r1.full} in front`);
  if (r1.stale || r1.fresh !== 1) fail(`same-kind objective line: stale ${r1.stale}, fresh ${r1.fresh} (want 0 and 1)`); else ok('a newer objective line replaced the stale one of the same kind');

  // ---- 2. the same small line is not repeated within a minute; fluff is spaced ----
  const r2 = await page.evaluate(() => {
    const hp = /** @type {any} */ (window).__hp, b = hp.app.battle, hx = hp.app.ui.hudx;
    hx.q.length = 0; hp.step(1 / 60, 240, false); // the queue is emptied and what was showing runs out
    let shows = 0; const on = hx._nextBanner.bind(hx); hx._nextBanner = () => { if (hx.q[0] && /Repeat check/.test(hx.q[0].text)) shows++; on(); };
    for (let k = 0; k < 4; k++) { b.banner(['Repeat check!', 'REPEAT CHECK'], 'good', 1.1); hp.step(1 / 60, 150, false); } // every 2.5 s, each time after the last one has gone
    let fl = 0; hx.fluffAt = -1e9; const t0 = hx.t; for (let k = 0; k < 6; k++) { b.banner(['Fluff ' + k, 'FLUFF ' + k], 'good', 1, 'fluff'); if (hx.why !== 'fluff') fl++; hp.step(1 / 60, 60, false); }
    hx._nextBanner = on;
    return { shows, fl, span: hx.t - t0 };
  });
  if (r2.shows !== 1) fail(`a repeated line was shown ${r2.shows} times in 10 s (want 1)`); else ok('the same line asked for four times in 10 s was shown once');
  if (r2.fl !== 1) fail(`${r2.fl} fluff lines accepted in ${r2.span.toFixed(0)} s (want 1)`); else ok(`fluff spaced: ${r2.fl} of 6 accepted in ${r2.span.toFixed(0)} s`);

  // ---- 3. the goal pointer is never over the HUD (two window sizes, twelve directions, two distances) ----
  for (const [w, h] of [[1280, 720], [1024, 640]]) {
    await page.setViewportSize({ width: w, height: h });
    const r3 = await page.evaluate(() => {
      const hp = /** @type {any} */ (window).__hp, b = hp.app.battle, ui = hp.app.ui, p = b.player, keep = b.goalPoint;
      for (const e of b.enemies) if (e.alive && !e.isBoss) e.alive = false; // (no fight going on: the pointer alone)
      const boxes = () => [...document.querySelectorAll('#hud .obj, #hud .tr, #hud .vitals, #hud .arms, #h-boss:not(.hidden), #h-mini:not(.hidden)')].map((n) => n.getBoundingClientRect()).filter((r) => r.width > 0);
      const bad = []; let shown = 0, tries = 0, col = '';
      for (let a = 0; a < 12; a++) for (const d of [45, 120]) {
        const g = { x: p.x + Math.sin((a / 12) * Math.PI * 2) * d, z: p.z + Math.cos((a / 12) * Math.PI * 2) * d };
        b.goalPoint = () => g; ui._gpT = 0; ui.mapT = 0; hp.step(1 / 60, 3, false); tries++; // (the last of the three steps is drawn)
        const el = ui._goalEl; if (!el || el.style.display !== 'block') continue; shown++; col = el.style.color;
        const r = el.getBoundingClientRect(), lab = el.lastElementChild.getBoundingClientRect(), x0 = Math.min(r.left, lab.left), x1 = Math.max(r.right, lab.right), y0 = r.top, y1 = Math.max(r.bottom, lab.bottom);
        for (const q of boxes()) if (x1 > q.left + 1 && x0 < q.right - 1 && y1 > q.top + 1 && y0 < q.bottom - 1) bad.push(`dir ${a} d ${d}: [${x0 | 0},${y0 | 0},${x1 | 0},${y1 | 0}] over [${q.left | 0},${q.top | 0},${q.right | 0},${q.bottom | 0}]`);
        if (x0 < 0 || y0 < 0 || x1 > innerWidth || y1 > innerHeight) bad.push(`dir ${a} d ${d}: off screen [${x0 | 0},${y0 | 0},${x1 | 0},${y1 | 0}]`);
      }
      b.goalPoint = keep;
      return { bad, shown, tries, col, star: ui._goalEl ? ui._goalEl.textContent.includes('★') : false };
    });
    if (r3.shown < 8) fail(`${w}x${h}: the goal pointer showed for only ${r3.shown} of ${r3.tries} off-screen goals`);
    if (r3.bad.length) fail(`${w}x${h}: goal pointer over the HUD ${r3.bad.length} times: ${r3.bad.slice(0, 3).join(' | ')}`); else ok(`${w}x${h}: goal pointer shown for ${r3.shown} of ${r3.tries} goals, never over a panel or bar`);
    if (!r3.star || /255, 90, 122|ff5a7a|e0527a/i.test(r3.col)) fail(`${w}x${h}: the goal pointer is not the gold star (colour ${r3.col}, star ${r3.star})`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  // ---- 4. the win line clears the queue and goes first ----
  const r4 = await page.evaluate(() => {
    const hp = /** @type {any} */ (window).__hp, b = hp.app.battle, hx = hp.app.ui.hudx;
    // drop any ambient gameplay banner (e.g. "A hidden pantry!" or a Tabs remark) still showing from earlier steps;
    // hudx intentionally lets a 'good' line with <= 1 s left finish before 'win', which would otherwise race this check
    hx.q.length = 0; if (hx.cur) { hx.cur.d.remove(); hx.cur = null; } hx.gapT = 0;
    for (let i = 0; i < 6; i++) b.banner(['Before the win ' + i, 'BEFORE WIN ' + i], 'warn', 3);
    b.banner(['Objective before the win', 'OBJECTIVE BEFORE WIN'], 'info', 2, 'obj:x');
    hp.win(); hp.step(1 / 60, 1, true);
    return { cur: hx.cur ? hx.cur.text : '', q: hx.q.map((/** @type {any} */ x) => x.text), dom: hp.app.ui.bannerEl.textContent };
  });
  if (!/Course complete|Order up/.test(r4.cur) || /Before the win|Objective before/.test(r4.q.join('|'))) fail(`win line: showing "${r4.cur}", queued [${r4.q.join(' | ')}]`); else ok(`the win line "${r4.cur}" went first, nothing queued ahead of it`);

  const real = errors.filter((e) => e.startsWith('pageerror'));
  if (real.length) fail('page errors: ' + real.slice(0, 3).join(' | '));
} catch (err) { fail('the test itself threw: ' + (err instanceof Error ? err.stack || err.message : String(err))); }
await close(); await site.close();
if (failed) { console.log(failed + ' guidance check(s) failed'); process.exit(1); }
console.log('guidance ok');
