// @ts-check
// Layout stability of the build screen and the order sheet: nothing may resize or scroll on its own while the pointer rests.
//   npm run build && node tests/ui/layout-stability.browser.mjs          (serves ./dist itself; a spread of tabs, both skins)
//   node tests/ui/layout-stability.browser.mjs --all                      (every tab)
//   node tests/ui/layout-stability.browser.mjs --url=http://127.0.0.1:5199/
// The fault this guards against: a card under the parts list grew when a row was pointed at, which shrank the list, slid the row
// from under the pointer, ended the hover, shrank the card and brought the row back, several times a second.
import { open, serve } from '../lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ALL = process.argv.includes('--all');
const customUrl = arg('url', '');
const site = customUrl ? null : await serve(arg('dir', 'dist'));
const url = (customUrl || (site ? site.url : '')) + '?save=stab' + Date.now();
const { page, errors, close } = await open(url);
let failed = 0, checks = 0;
const fail = (m) => { failed++; console.log('FAIL  ' + m); };
const wait = (ms) => page.waitForTimeout(ms);

// sample an element's box and scroll a few times with no input in between: every sample must match the first
const steady = async (sel, what, n = 4, gap = 45) => {
  const s = [];
  for (let i = 0; i < n; i++) { await wait(gap); s.push(await page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height), Math.round(e.scrollTop), e.scrollHeight].join('/'); }, sel)); }
  checks++;
  if (s.includes(null)) return; // not on this screen
  if (new Set(s).size > 1) fail(`${what}: ${sel} moved with the pointer at rest (top/height/scrollTop/scrollHeight): ${s.join('  ')}`);
};
const box = (sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, sel);

try {
  await page.evaluate(() => { __hp.unlockAll && __hp.unlockAll(); __hp.grant && __hp.grant(3000); });
  // self-test: HP_STAB_BREAK=1 lets the card under the list size itself again, which is the fault; the run must then fail
  if (process.env.HP_STAB_BREAK) await page.addStyleTag({ content: '.bdetail{height:auto!important;max-height:46%!important}' });
  for (const skin of /** @type {const} */ (['cozy', 'horror'])) {
    await page.evaluate((skin) => { __hp.theme(skin); const s = __hp.app.save; (s.tut || (s.tut = {})).hangarTour = true; s.tut.hangarHint = true; __hp.app.ui.renderHub(); }, skin);
    await wait(700);
    const groups = await page.evaluate(() => [...document.querySelectorAll('.brail .rb[data-a="group"]')].map((b) => (/** @type {HTMLElement} */ (b)).dataset.v));
    if (!groups.length) { fail(skin + ': the build screen did not open'); continue; }
    for (const g of groups) {
      await page.evaluate((g) => { const b = /** @type {HTMLElement | null} */ (document.querySelector(`.brail .rb[data-v="${g}"]`)); if (b) b.click(); }, g); await wait(200);
      let slots = await page.evaluate(() => [...document.querySelectorAll('.bslots .slot')].map((b) => (/** @type {HTMLElement} */ (b)).dataset.v));
      if (!ALL) slots = slots.slice(0, 1);
      for (const sl of slots) {
        const tag = `${skin} ${sl}`;
        await page.evaluate((sl) => { const b = /** @type {HTMLElement | null} */ (document.querySelector(`.bslots .slot[data-v="${sl}"]`)); if (b) b.click(); }, sl); await wait(200);
        const L = await box('#blist'); if (!L) continue;
        const x = L.x + L.w * 0.5;
        // the first row, pointer at rest
        await page.evaluate(() => { const l = document.getElementById('blist'); if (l) l.scrollTop = 0; }); await page.mouse.move(x, L.y + 24);
        await steady('#blist', tag + ' first row'); await steady('#bdetail', tag + ' first row');
        // the last row, pointer at rest (where the fault showed)
        await page.evaluate(() => { const l = document.getElementById('blist'); if (l) l.scrollTop = l.scrollHeight; }); await wait(120); await page.mouse.move(x, L.y + L.h - 16);
        await steady('#blist', tag + ' last row'); await steady('#bdetail', tag + ' last row'); await wait(220); await steady('#sheet', tag + ' last row (sheet)', 4); // the sheet redraws once for the part under the pointer: that is the input's own effect, so let it land first
        // click it: one redraw is allowed, then it must hold
        await page.mouse.click(x, L.y + L.h - 16); await wait(260);
        await steady('#blist', tag + ' after clicking the last row');
        // arrow keys: the list may only move the way the key goes, and never change size
        const run = async (key, dir) => { const seen = /** @type {([number, number] | null)[]} */ ([]); for (let i = 0; i < 5; i++) { await page.keyboard.press(key); await wait(45); seen.push(await page.evaluate(() => { const l = document.getElementById('blist'); return l ? [Math.round(l.getBoundingClientRect().height), Math.round(l.scrollTop)] : null; })); }
          checks++; const first = seen[0]; const ok = !!first && seen.every((v, i) => { const prev = i > 0 ? seen[i - 1] : null; return !!v && v[0] === first[0] && (!prev || (v[1] - prev[1]) * dir >= 0); }); if (!ok) fail(`${tag}: ${key} moved the list the wrong way or resized it: ${JSON.stringify(seen)}`); };
        await page.mouse.move(L.x + L.w + 200, L.y + 200); await page.evaluate(() => { const l = document.getElementById('blist'); if (l) l.scrollTop = 0; __hp.app.ui.hubState.b.kb = -1; });
        await run('ArrowDown', 1); await run('ArrowUp', -1);
      }
    }
    // pop-overs and bars beside the list
    for (const [key, sel, what] of [['KeyO', '#bdrawer', 'outfits pop-over'], ['KeyP', '#bdrawer', 'pick-for-me pop-over']]) {
      await page.keyboard.press(key); await wait(350); const D = await box(sel);
      if (D) { await page.mouse.move(D.x + D.w / 2, D.y + 30); await steady(sel, `${skin} ${what} (top)`, 4); await page.mouse.move(D.x + D.w / 2, D.y + D.h - 20); await steady(sel, `${skin} ${what} (bottom)`, 4); await steady('#blist', `${skin} list behind the ${what}`, 3); }
      await page.keyboard.press('Escape'); await wait(200);
    }
    await page.evaluate(() => { const h = __hp.app.ui.hubState; h.group = 'weapons'; h.slot = 'wl'; h.b.filt = true; __hp.app.ui.renderHub(); }); await wait(300);
    const T = await box('.btools'); if (T) { await page.mouse.move(T.x + T.w / 2, T.y + T.h - 10); await steady('.btools', `${skin} filter chips`, 4); await steady('#blist', `${skin} list under the filter chips`, 4); }
    await page.evaluate(() => { __hp.app.ui.hubState.b.filt = false; __hp.app.ui.renderHub(); }); await wait(200);
    // compare: pin a row, point at another
    const L2 = await box('#blist'); if (L2) { await page.mouse.move(L2.x + L2.w / 2, L2.y + 24); await page.keyboard.press('KeyC'); await wait(200); await page.mouse.move(L2.x + L2.w / 2, L2.y + L2.h - 16); await steady('#blist', `${skin} compare`, 5); await steady('#bdetail', `${skin} compare card`, 5); await page.keyboard.press('KeyC'); }

    // the wheel: over the frame it must not scroll the list; over the list it must not turn or magnify the frame
    const L3 = await box('#blist'), S = await box('#sheet');
    if (L3 && S) {
      await page.evaluate(() => { const l = document.getElementById('blist'); if (l) l.scrollTop = 60; }); const cx = (L3.x + L3.w + S.x) / 2, cy = L3.y + 220;
      await page.mouse.move(cx, cy); await page.mouse.wheel(0, 240); await wait(200);
      const st1 = await page.evaluate(() => { const l = document.getElementById('blist'); return l ? Math.round(l.scrollTop) : 0; }); checks++; if (st1 !== 60) fail(`${skin}: the wheel over the frame scrolled the parts list (60 → ${st1})`);
      const v0 = await page.evaluate(() => ({ i: __hp.app.px.inspect, t: __hp.app.userSpin ? __hp.app.turn : null, d: !!__hp.app.dragging }));
      await page.mouse.move(L3.x + L3.w / 2, L3.y + 60); await page.mouse.wheel(0, 240); await wait(200);
      const v1 = await page.evaluate(() => { const l = document.getElementById('blist'); return { i: __hp.app.px.inspect, t: __hp.app.userSpin ? __hp.app.turn : null, d: !!__hp.app.dragging, st: l ? Math.round(l.scrollTop) : 0 }; });
      checks++; if (v1.i !== v0.i || v1.d || v1.t !== v0.t) fail(`${skin}: the wheel over the parts list changed the frame view (${JSON.stringify(v0)} → ${JSON.stringify(v1)})`);
      checks++; if (!(v1.st > 60)) fail(`${skin}: the wheel over the parts list did not scroll it (${v1.st})`);
    }

    // the order sheet: mission rows and the toppings picker
    await page.evaluate(() => { __hp.app.ui.hubState.tab = 'missions'; __hp.app.ui.renderHub(); }); await wait(700);
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-a="mission"], .mrow, .orow')].map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }).filter((p) => p[0] > 0));
    const listSel = await page.evaluate(() => { const e = document.querySelector('[data-a="mission"], .mrow, .orow'); if (!e) return null; let p = e.parentElement; while (p && p !== document.body && !/(auto|scroll)/.test(getComputedStyle(p).overflowY)) p = p.parentElement; const t = p && p !== document.body ? p : e.parentElement; if (!t) return null; t.id = t.id || 'stab-mlist'; return '#' + t.id; });
    if (rows.length && listSel) { for (const p of [rows[0], rows[rows.length - 1]]) { await page.mouse.move(p[0], p[1]); await steady(listSel, `${skin} mission list`, 5); } }
    const pk = await page.evaluate(() => { const e = document.querySelector('.tp'); if (!e) return null; const host = e.closest('.panel') || e.parentElement; if (!host) return null; host.id = host.id || 'stab-top'; const r = e.getBoundingClientRect(); return { sel: '#' + host.id, x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (pk) { await page.mouse.move(pk.x, pk.y); await steady(pk.sel, `${skin} toppings picker`, 5); }
    await page.evaluate(() => { __hp.app.ui.hubState.tab = 'hangar'; __hp.app.ui.renderHub(); }); await wait(500);
  }
  const real = errors.filter((e) => e.startsWith('pageerror'));
  if (real.length) fail('page errors: ' + real.slice(0, 3).join(' | '));
} catch (err) { fail('the test itself threw: ' + (err instanceof Error ? err.stack || err.message : String(err))); }
await close(); if (site) await site.close();
if (failed) { console.log(`${failed} of ${checks} layout stability checks failed`); process.exit(1); }
console.log(`layout stability ok (${checks} checks)`);
