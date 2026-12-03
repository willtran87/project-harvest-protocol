// @ts-check
// Keyboard-only and simulated-gamepad navigation test for the mission list and the title/settings menu.
//   npm run build && node tests/ui/menus-nav.mjs [--dir=dist]
import { open, serve } from '../lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const u0 = arg('url', process.env.HP_URL || null);
const site = u0 ? null : await serve(arg('dir', process.env.HP_DIST || 'dist'));
const { page, errors, close } = await open(u0 || (site ? site.url : ''));

let failed = 0;
const fail = (/** @type {string} */ m) => { failed++; console.log('FAIL  ' + m); };
const ok = (/** @type {string} */ m) => console.log('ok    ' + m);

const installFakePad = () => page.evaluate(() => {
  const Win = /** @type {any} */ (window), u = __hp.app.ui;
  u.hubState.tab = 'missions';
  try { __hp.unlockAll(); } catch (e) { /* ignore */ }
  Win.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  navigator.getGamepads = () => [Win.__padOn ? Win.__pad : null];
});

const init = async () => {
  await page.reload();
  await page.waitForFunction(() => window.__hp);
  await installFakePad();
};

const setup = (th) => page.evaluate((th) => {
  try { __hp.theme(th); } catch (e) { /* ignore */ }
  __hp.app.state = 'hub';
  const u = __hp.app.ui;
  u.hubState.tab = 'missions';
  u.hubState.mission = 'm1';
  __hp.app.save.settings.diff = 1;
  u.renderHub();
  const ae = /** @type {HTMLElement | null} */ (document.activeElement);
  if (ae) ae.blur();
}, th);

const focusKey = () => page.evaluate(() => {
  const f = /** @type {HTMLElement | null} */ (document.activeElement);
  return f && f !== document.body ? (f.dataset.a || f.dataset.set || f.tagName) + ':' + (f.dataset.v ?? '') : 'none';
});

const padPress = async (b) => {
  await page.evaluate((b) => {
    const Win = /** @type {any} */ (window);
    Win.__padOn = true;
    Win.__pad.buttons[b] = { pressed: true, value: 1 };
  }, b);
  await page.waitForTimeout(260);
  await page.evaluate((b) => {
    (/** @type {any} */ (window)).__pad.buttons[b] = { pressed: false, value: 0 };
  }, b);
  await page.waitForTimeout(260);
};

try {
  await installFakePad();
  for (const th of /** @type {const} */ (['cozy', 'horror'])) {
    await init();
    await setup(th);
    await page.waitForTimeout(300);

    await page.keyboard.press('ArrowDown');
    const first = await focusKey();
    if (first === 'none') fail(`${th}: ArrowDown on orders did not focus an element`);
    else ok(`${th}: keyboard ArrowDown focused ${first}`);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const tabAfterEsc = await page.evaluate(() => __hp.app.ui.hubState.tab);
    if (tabAfterEsc !== 'hangar') fail(`${th}: Escape on orders went to ${tabAfterEsc} instead of hangar`);
    else ok(`${th}: Escape returned to hangar`);

    await setup(th);
    await page.waitForTimeout(250);
    await padPress(13);
    const gFirst = await focusKey();
    if (gFirst === 'none') fail(`${th}: gamepad D-pad down did not focus an element`);
    else ok(`${th}: gamepad D-pad focused ${gFirst}`);

    await page.evaluate((th) => {
      try { __hp.theme(th); } catch (e) { /* ignore */ }
      (/** @type {any} */ (window)).__padOn = false;
      __hp.app.gotoTitle();
    }, th);
    await page.waitForTimeout(500);
    await page.keyboard.press('ArrowDown');
    let f = await focusKey(), guard = 0;
    while (!/^settings/.test(f) && guard++ < 8) {
      await page.keyboard.press('ArrowDown');
      f = await focusKey();
    }
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    const opened = await page.evaluate(() => !!document.querySelector('.setwrap'));
    if (!opened) fail(`${th}: keyboard Enter did not open title settings`);
    else ok(`${th}: title settings opened via keyboard`);
  }
  const realErrors = errors.filter((e) => e.startsWith('pageerror'));
  if (realErrors.length) fail('page errors: ' + realErrors.slice(0, 3).join(' | '));
} finally {
  await close();
  if (site) await site.close();
}

if (failed) { console.log(`${failed} navigation check(s) failed`); process.exit(1); }
console.log('menus-nav ok');
