// @ts-check
// Tab-click smoke for the build screen and the order sheet: clicking any category, slot tab or top tab must leave the game
// where it is. Guards against a real regression: a second `case 'slot'` in the click handler once sent every slot tab to
// "switch save slot", which reloaded the page and dropped the player at the title.
//   npm run build && node tests/ui/tabs-smoke.browser.mjs        (serves ./dist itself)
//   node tests/ui/tabs-smoke.browser.mjs --url=http://127.0.0.1:5199/
import { open, serve } from '../lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const u0 = arg('url', null), site = u0 ? null : await serve(arg('dir', 'dist'));
const url = (u0 || (site ? site.url : '')) + '?save=tabs' + Date.now();
const { page, errors, close } = await open(url);
let failed = 0, clicks = 0;
const fail = (m) => { failed++; console.log('FAIL  ' + m); };
const wait = (ms) => page.waitForTimeout(ms);
// a marker on window dies with a reload; the state must stay on the hub
const alive = (what) => page.evaluate(() => ({ mark: /** @type {any} */ (window).__tabsMark === 1, state: window.__hp ? __hp.app.state : 'gone' })).then((r) => { if (!r.mark) fail(what + ': the page reloaded'); else if (r.state === 'title') fail(what + ': dropped to the title'); return r.mark && r.state !== 'title'; }).catch(() => { fail(what + ': the page went away'); return false; });

try {
  // each list draws its part pictures, which is slow on a software renderer (CI): there, one skin and one slot tab per
  // category after the first. --all (and any run with a graphics card) clicks everything in both skins.
  const LITE = !!process.env.HP_SOFTWARE_GL && !process.argv.includes('--all');
  for (const skin of /** @type {('cozy' | 'horror')[]} */ (LITE ? ['cozy'] : ['cozy', 'horror'])) {
    await page.waitForFunction(() => window.__hp, null, { timeout: 30000 });
    await page.evaluate((skin) => { /** @type {any} */ (window).__tabsMark = 1; __hp.hold(true); /* DOM only: no frames drawn, so it is quick under a software renderer */ __hp.theme(skin); const s = __hp.app.save; (s.tut || (s.tut = {})).hangarTour = true; s.tut.hangarHint = true; __hp.app.ui.renderHub(); }, skin);
    await wait(500);
    const groups = await page.evaluate(() => [...document.querySelectorAll('.brail .rb[data-a="group"]')].map((b) => /** @type {HTMLElement} */ (b).dataset.v));
    if (!groups.length) { fail(skin + ': the build screen did not open'); continue; }
    let ok = true;
    for (const g of groups) {
      if (!ok) break;
      await page.evaluate((g) => { const b = /** @type {HTMLElement | null} */ (document.querySelector(`.brail .rb[data-v="${g}"]`)); if (b) b.click(); }, g); await wait(60); clicks++;
      ok = await alive(`${skin} category ${g}`); if (!ok) break;
      let slots = await page.evaluate(() => [...document.querySelectorAll('.bslots .slot')].map((b) => /** @type {HTMLElement} */ (b).dataset.v));
      if (LITE && g !== groups[0]) slots = slots.slice(-1);
      for (const s of slots) {
        await page.evaluate((s) => { const b = /** @type {HTMLElement | null} */ (document.querySelector(`.bslots .slot[data-v="${s}"]`)); if (b) b.click(); }, s); await wait(50); clicks++;
        ok = await alive(`${skin} slot tab ${g}/${s}`); if (!ok) break;
        const now = await page.evaluate(() => { const b = /** @type {HTMLElement | null} */ (document.querySelector('.bslots .slot.on, .bslots .slot.sel, .bslots .slot[aria-selected="true"]')); return b ? b.dataset.v : null; });
        if (now !== null && now !== s) fail(`${skin} slot tab ${g}/${s}: clicked it but ${now} is selected`);
      }
    }
    if (!ok) { await page.goto(url); continue; }
    // the top tabs: to the order sheet and back
    for (const re of ['Orders|Manifest|order|mission', 'Kitchen|Frame Bay']) {
      const hit = await page.evaluate((re) => { const b = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.topbar button, .topbar [role=tab], .tabs button')]).find((b) => new RegExp(re, 'i').test(b.innerText || '')); if (b) b.click(); return !!b; }, re);
      await wait(250); if (hit) { clicks++; if (!(await alive(`${skin} top tab /${re}/`))) break; }
    }
    console.log(`ok    ${skin}: categories, slot tabs and top tabs clicked, still on the hub`);
  }
  const real = errors.filter((e) => e.startsWith('pageerror'));
  if (real.length) fail('page errors: ' + real.slice(0, 3).join(' | '));
} catch (err) { fail('the test itself threw: ' + (err instanceof Error ? err.stack || err.message : String(err))); }
await close(); if (site) await site.close();
if (failed) { console.log(failed + ' tab check(s) failed'); process.exit(1); }
console.log(`tab smoke ok (${clicks} clicks)`);
