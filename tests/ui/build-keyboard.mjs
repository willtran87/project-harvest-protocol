// @ts-check
// Keyboard-only and simulated-pad walkthroughs of the build screen.
import { open } from '../lib/headless.mjs';
const HP_URL = process.env.HP_URL || 'http://127.0.0.1:4173/'; // a served build: npm run build && npm run preview
import { mkdirSync } from 'node:fs';
mkdirSync('hui', { recursive: true });
const { page, errors, close } = await open(HP_URL);
const log = [];
const st = () => page.evaluate(() => { const a = __hp.app, s = a.save, h = a.ui.hubState; return { slot: h.slot, group: h.group, tab: h.tab, wl: s.loadout.wl, scrap: s.scrap, owned: s.owned.length, pin: h.b && h.b.pin, kb: h.b && h.b.kb, sel: h.b && h.b.sel, drawer: h.b && h.b.drawer, builds: (s.builds || []).filter(Boolean).length, undo: h.b && h.b.undo.length, state: a.state, range: !!a.rangeMode, focus: document.activeElement && (document.activeElement.className || document.activeElement.tagName) }; });
const key = async (k, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await page.waitForTimeout(160); } };
for (const th of /** @type {const} */ (['cozy', 'horror'])) {
  await page.evaluate((t) => { localStorage.clear(); __hp.app.resetSave ? 0 : 0; __hp.theme(t); __hp.grant(900); }, th);
  await page.waitForTimeout(1500);
  const a = await st();
  // --- keyboard: category to weapons, down to a row, Enter picks, Enter again buys, C pins, down, compare shows
  await page.evaluate(() => { const h = __hp.app.ui.hubState; h.group = 'frame'; h.slot = 'head'; __hp.app.ui.renderHub(); });
  await key('BracketRight'); const b = await st();
  await key('ArrowDown', 2); const c = await st();
  await key('Enter'); const d = await st(); // select (unowned) or wear (owned)
  await key('Enter'); const e = await st(); // buy if it was unowned
  await key('KeyC'); await key('ArrowDown'); const f = await st();
  const cmp = await page.evaluate(() => !!document.querySelector('#bdetail .cmp'));
  await page.screenshot({ path: `hui/${th}-walk-compare.png` });
  await key('KeyZ'); const g = await st(); // undo the purchase's equip
  await key('ArrowRight'); const h = await st(); // next slot
  await key('KeyO'); await page.waitForTimeout(500); const i = await st();
  // save outfit 1 with the keyboard: Tab to the button is long; click through focus instead
  await page.evaluate(() => { const n = /** @type {HTMLElement | null} */ (document.querySelector('[data-b="osave"][data-v="0"]')); if (n) n.focus(); });
  await key('Enter'); await page.waitForTimeout(400); const j = await st();
  await key('Escape'); const k = await st();
  // tooltip on focus
  const tip = await page.evaluate(() => { const n = /** @type {HTMLElement | null} */ (document.querySelector('#sheet .srow .k')); if (n) n.focus(); const t = document.getElementById('btip'); return t && !t.classList.contains('hidden') ? t.textContent || '' : ''; });
  // hide and show panels
  await key('KeyH'); const hidden = await page.evaluate(() => { const l = document.getElementById('bleft'); return !!l && l.classList.contains('away'); }); await key('KeyH');
  log.push({ th, start: a.slot + '/' + a.wl + '/' + a.scrap, cat: b.group + ':' + b.slot, down: c.kb, enter1: d.wl + ' sel=' + d.sel + ' scrap=' + d.scrap, enter2: e.wl + ' scrap=' + e.scrap + ' owned+' + (e.owned - a.owned), pin: f.pin, compare: cmp, undo: g.wl, nextSlot: h.slot, drawer: i.drawer, builds: j.builds, esc: k.drawer === '', tip: tip.slice(0, 60), hidden });
  // --- pad: fake a standard pad, press D-pad down twice, A, RB, Y
  await page.evaluate(() => { const W = /** @type {any} */ (window); W.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [W.__pad]; });
  const press = async (i) => { await page.evaluate((i) => { (/** @type {any} */ (window)).__pad.buttons[i].pressed = true; }, i); await page.waitForTimeout(140); await page.evaluate((i) => { (/** @type {any} */ (window)).__pad.buttons[i].pressed = false; }, i); await page.waitForTimeout(160); };
  const p0 = await st(); await press(13); await press(13); const p1 = await st(); await press(0); const p2 = await st(); await press(5); const p3 = await st(); await press(3); const p4 = await st(); await press(1); const p5 = await st();
  log.push({ th, pad: `down kb ${p0.kb}->${p1.kb}; A wl ${p1.wl}->${p2.wl} sel=${p2.sel}; RB ${p2.group}->${p3.group}; Y drawer=${p4.drawer}; B drawer=${p5.drawer}` });
  await page.evaluate(() => { navigator.getGamepads = () => []; });
  // --- test range and back
  const before = await st();
  await page.evaluate(() => { const b = /** @type {HTMLElement | null} */ (document.querySelector('[data-b="range"]')); if (b) b.click(); });
  await page.waitForFunction(() => !!__hp.ready, null, { timeout: 90000 }).catch(() => {}); // the range's set-up and warm-up, then the fixed settle it had before
  await page.waitForTimeout(3000);
  const inR = await page.evaluate(() => { const a = __hp.app, b = a.battle; return { state: a.state, range: !!a.rangeMode, bar: !!document.getElementById('brange'), en: b ? b.enemies.filter((e) => e.alive).length : -1, stunned: b ? b.enemies.filter((e) => e.alive && e.stunT > 0).length : -1 }; });
  await page.screenshot({ path: `hui/${th}-range.png` });
  await page.evaluate(() => { const b = /** @type {HTMLElement | null} */ (document.querySelector('[data-b="rangeexit"]')); if (b) b.click(); });
  await page.waitForTimeout(1800);
  const after = await st();
  log.push({ th, range: inR, back: after.state + '/' + after.tab + ' scrap ' + before.scrap + '->' + after.scrap + ' range=' + after.range });
  // --- deploy with an over-packed frame warns instead of leaving
  const warn = await page.evaluate(() => { const a = __hp.app; const heavy = Object.values(a.save.owned); a.ui.build.go(); return a.ui.hubState.tab; });
  log.push({ th, goValid: warn });
  await page.evaluate(() => { __hp.app.ui.hubState.tab = 'hangar'; __hp.app.ui.renderHub(); });
}
for (const l of log) console.log(JSON.stringify(l));
console.log('errors', errors.length, errors.slice(0, 5).join(' | '));
await close();
