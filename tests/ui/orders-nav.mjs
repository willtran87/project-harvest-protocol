// @ts-check
// Keyboard-only and simulated-gamepad walkthroughs of the mission list and the menu.
import { open } from '../lib/headless.mjs';
const HP_URL = process.env.HP_URL || 'http://127.0.0.1:4173/'; // a served build: npm run build && npm run preview
const { page, errors, close } = await open(HP_URL);
const log = (...a) => console.log(...a);
await page.evaluate(() => {
  const Win = /** @type {any} */ (window), u = __hp.app.ui; u.hubState.tab = 'missions'; try { __hp.unlockAll(); } catch (e) {}
  // a fake pad the page reads through navigator.getGamepads
  Win.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  navigator.getGamepads = () => [Win.__padOn ? Win.__pad : null];
});
const init = async () => { await page.reload(); await page.waitForFunction(() => window.__hp); await page.evaluate(() => { const Win = /** @type {any} */ (window), u = __hp.app.ui; u.hubState.tab = 'missions'; try { __hp.unlockAll(); } catch (e) {} Win.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [Win.__padOn ? Win.__pad : null]; }); };
const setup = (th) => page.evaluate((th) => { try { __hp.theme(th); } catch (e) {} __hp.app.state = 'hub'; const u = __hp.app.ui; u.hubState.tab = 'missions'; u.hubState.mission = 'm1'; __hp.app.save.settings.diff = 1; u.renderHub(); const ae = /** @type {HTMLElement | null} */ (document.activeElement); if (ae) ae.blur(); }, th);
const focusKey = () => page.evaluate(() => { const f = /** @type {HTMLElement | null} */ (document.activeElement); return f && f !== document.body ? (f.dataset.a || f.dataset.set || f.tagName) + ':' + (f.dataset.v ?? '') : 'none'; });
// reachability by real key events: from each focusable, where does each arrow lead?
const graph = async () => {
  const n = await page.evaluate(() => { const Win = /** @type {any} */ (window); Win.__els = [...document.querySelectorAll('#ui button:not([disabled]), #ui select, #ui input, #ui [tabindex]:not([tabindex="-1"])')].filter((e) => (/** @type {HTMLElement} */ (e)).offsetParent !== null); return Win.__els.length; });
  const edges = [];
  for (let i = 0; i < n; i++) { const row = []; for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) { await page.evaluate((i) => (/** @type {any} */ (window)).__els[i].focus(), i); const isCtl = await page.evaluate((i) => /SELECT|INPUT/.test((/** @type {any} */ (window)).__els[i].tagName), i); if (isCtl && /Left|Right/.test(k)) { row.push(-1); continue; } await page.keyboard.press(k); row.push(await page.evaluate(() => (/** @type {any} */ (window)).__els.indexOf(document.activeElement))); } edges.push(row); }
  return { n, edges };
};
const reach = ({ n, edges }, start) => { const seen = new Set([start]), q = [start], from = /** @type {Record<number, [number, number] | null>} */ ({ [start]: null }); while (q.length) { const c = /** @type {number} */ (q.shift()); edges[c].forEach((t, k) => { if (t >= 0 && !seen.has(t)) { seen.add(t); from[t] = [c, k]; q.push(t); } }); } return { seen, from }; };
const pathTo = (from, t) => { const p = []; let c = t; while (from[c]) { p.unshift(from[c][1]); c = from[c][0]; } return p; };
const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], PADB = [12, 13, 14, 15];
const idxOf = (sel) => page.evaluate((sel) => (/** @type {any} */ (window)).__els.indexOf(document.querySelector(sel)), sel);
const padPress = async (b) => { await page.evaluate((b) => { const Win = /** @type {any} */ (window); Win.__padOn = true; Win.__pad.buttons[b] = { pressed: true, value: 1 }; }, b); await page.waitForTimeout(300); await page.evaluate((b) => { (/** @type {any} */ (window)).__pad.buttons[b] = { pressed: false, value: 0 }; }, b); await page.waitForTimeout(300); };
// after a launch: a briefing is up, or the mission's set-up and warm-up are over (not a fixed wait: loading takes seconds)
const settle = async () => { await page.waitForTimeout(400); await page.waitForFunction(() => !!__hp.app.ui.dlg || (__hp.app.state !== 'loading' && !__hp.app.loading), null, { timeout: 90000 }).catch(() => {}); };

for (const th of /** @type {const} */ (['cozy', 'horror'])) {
  // ---- keyboard ----
  await init(); await setup(th); await page.waitForTimeout(500);
  await page.keyboard.press('ArrowDown'); const first = await focusKey();
  const G = await graph(); const start = await idxOf('.mission.on'); const R = reach(G, start);
  const unreached = await page.evaluate((seen) => (/** @type {any} */ (window)).__els.filter((e, i) => !seen.includes(i)).map((e) => (e.dataset.a || e.dataset.set || e.tagName) + ':' + (e.dataset.v ?? '')), [...R.seen]);
  log(th, 'keyboard: first arrow focuses', first, '| focusables', G.n, '| reachable', R.seen.size, '| unreached', JSON.stringify(unreached));
  const walk = async (sel, press) => { const G2 = await graph(); const s = await page.evaluate(() => (/** @type {any} */ (window)).__els.indexOf(document.querySelector('.mission.on'))); const R2 = reach(G2, s); const t = await idxOf(sel); if (t < 0 || !R2.seen.has(t)) return 'unreachable ' + sel; await page.evaluate((s) => (/** @type {any} */ (window)).__els[s].focus(), s); for (const k of pathTo(R2.from, t)) await press(k); return await focusKey(); };
  const kb = (k) => page.keyboard.press(KEYS[k]);
  let at = await walk('[data-a="mission"][data-v="m4"]', kb); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  const sel = await page.evaluate(() => { const ae = /** @type {HTMLElement | null} */ (document.activeElement); return __hp.app.ui.hubState.mission + ' focus:' + ((ae && ae.dataset.v) || '-'); });
  at = await walk('[data-a="odiff"][data-v="2"]', kb); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  const diff = await page.evaluate(() => { const ae = /** @type {HTMLElement | null} */ (document.activeElement); return __hp.app.save.settings.diff + ' focus:' + ((ae && ae.dataset.a) || '-') + ((ae && ae.dataset.v) || ''); });
  await page.evaluate(() => { __hp.app.save.settings.diff = 1; });
  at = await walk('[data-a="launch"]', kb);
  const ring = await page.evaluate(() => { const ae = document.activeElement; if (!ae) return 'none'; const c = getComputedStyle(ae); return c.outlineStyle + ' ' + c.outlineWidth; });
  await page.screenshot({ path: `ou/${th}-focus.png` });
  await page.keyboard.press('Enter'); await settle();
  const launched = await page.evaluate(() => __hp.app.state + (__hp.app.ui.dlg ? '+briefing' : '') + (__hp.app.battle ? '+battle' : ''));
  log(th, 'keyboard: select ->', sel, '| difficulty ->', diff, '| on launch:', at, 'ring:', ring, '| after Enter state:', launched);
  await init();
  // Escape goes back to the build screen
  await setup(th); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  log(th, 'keyboard: Escape on the list goes to tab', await page.evaluate(() => __hp.app.ui.hubState.tab));
  await init();
  // ---- gamepad ----
  await setup(th); await page.waitForTimeout(400);
  await padPress(13); const gFirst = await focusKey();
  const gp = (k) => padPress(PADB[k]);
  at = await walk('[data-a="mission"][data-v="m6"]', gp); await padPress(0); await page.waitForTimeout(200);
  const gsel = await page.evaluate(() => __hp.app.ui.hubState.mission);
  at = await walk('[data-a="odiff"][data-v="0"]', gp); await padPress(0); await page.waitForTimeout(200);
  const gdiff = await page.evaluate(() => __hp.app.save.settings.diff);
  await page.evaluate(() => { __hp.app.save.settings.diff = 1; });
  at = await walk('[data-a="launch"]', gp); await padPress(0); await settle();
  log(th, 'gamepad: first D-pad focuses', gFirst, '| select ->', gsel, '| difficulty ->', gdiff, '| on launch:', at, '| after A state:', await page.evaluate(() => __hp.app.state + (__hp.app.ui.dlg ? '+briefing' : '') + (__hp.app.battle ? '+battle' : '')));
  await init();
  // ---- menu: open settings, change an option, close (keyboard then pad) ----
  await init(); await page.evaluate((th) => { try { __hp.theme(th); } catch (e) {} (/** @type {any} */ (window)).__padOn = false; __hp.app.gotoTitle(); }, th); await page.waitForTimeout(900);
  await page.keyboard.press('ArrowDown'); let f = await focusKey(); let guard = 0;
  while (!/^settings/.test(f) && guard++ < 8) { await page.keyboard.press('ArrowDown'); f = await focusKey(); }
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const opened = await page.evaluate(() => !!document.querySelector('.setwrap'));
  guard = 0; f = await focusKey(); while (!/^diff/.test(f) && guard++ < 30) { await page.keyboard.press('ArrowDown'); f = await focusKey(); }
  const before = await page.evaluate(() => __hp.app.save.settings.diff); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
  const after = await page.evaluate(() => __hp.app.save.settings.diff);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  log(th, 'menu keyboard: settings opened', opened, '| reached', f, '| difficulty', before, '->', after, '| closed', await page.evaluate(() => !document.querySelector('.setwrap')));
  await page.evaluate(() => { __hp.app.save.settings.diff = 1; const u = __hp.app.ui; u.settingsOpen = false; u.showTitle(); const ae = /** @type {HTMLElement | null} */ (document.activeElement); if (ae) ae.blur(); (/** @type {any} */ (window)).__padOn = true; }); await page.waitForTimeout(300);
  await padPress(13); f = await focusKey(); guard = 0; while (!/^settings/.test(f) && guard++ < 8) { await padPress(13); f = await focusKey(); }
  await padPress(0); await page.waitForTimeout(300);
  guard = 0; f = await focusKey(); while (!/^diff/.test(f) && guard++ < 30) { await padPress(13); f = await focusKey(); }
  await padPress(15); const gafter = await page.evaluate(() => __hp.app.save.settings.diff); await padPress(1); await page.waitForTimeout(250);
  log(th, 'menu gamepad: reached', f, '| difficulty 1 ->', gafter, '| closed with B', await page.evaluate(() => !document.querySelector('.setwrap')));
  await page.evaluate(() => { __hp.app.save.settings.diff = 1; (/** @type {any} */ (window)).__padOn = false; try { __hp.app.gotoHub('missions'); } catch (e) { __hp.app.state = 'hub'; } });
}
log('errors', errors.length, errors.slice(0, 4).join(' | '));
await close();
