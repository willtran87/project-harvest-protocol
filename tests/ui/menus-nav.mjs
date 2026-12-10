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

// The menus are DOM plus a per-frame gamepad poll, so the game's clock is held and its frames are stepped without drawing.
// Left drawing, a software renderer (CI) takes seconds per title frame of an unlocked save and the GPU queue that builds up
// held each reload past 30 s (every nightly failed at the second reload); a fixed 260 ms pad press could also fall
// between two such frames and never be seen.
const tick = (n = 1) => page.evaluate((n) => { for (let i = 0; i < n; i++) __hp.step(1 / 60, 1, false); }, n);

const init = async () => {
  await page.evaluate(() => { try { __hp.hold(true); } catch (e) { /* ignore */ } });
  await page.reload();
  await page.waitForFunction(() => window.__hp && !__hp.app._bootHold, null, { timeout: 60000 });
  await page.evaluate(() => __hp.hold(true));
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
  await tick(2); // the poll sees the button down
  await page.evaluate((b) => {
    (/** @type {any} */ (window)).__pad.buttons[b] = { pressed: false, value: 0 };
  }, b);
  await tick(2);
};

try {
  await installFakePad();
  for (const th of /** @type {const} */ (['cozy', 'horror'])) {
    await init();
    await setup(th);
    await tick(5);

    await page.keyboard.press('ArrowDown');
    const first = await focusKey();
    if (first === 'none') fail(`${th}: ArrowDown on orders did not focus an element`);
    else ok(`${th}: keyboard ArrowDown focused ${first}`);

    await page.keyboard.press('Escape');
    await tick(3);
    const tabAfterEsc = await page.evaluate(() => __hp.app.ui.hubState.tab);
    if (tabAfterEsc !== 'hangar') fail(`${th}: Escape on orders went to ${tabAfterEsc} instead of hangar`);
    else ok(`${th}: Escape returned to hangar`);

    await setup(th);
    await tick(5);
    await padPress(13);
    const gFirst = await focusKey();
    if (gFirst === 'none') fail(`${th}: gamepad D-pad down did not focus an element`);
    else ok(`${th}: gamepad D-pad focused ${gFirst}`);

    await page.evaluate((th) => {
      try { __hp.theme(th); } catch (e) { /* ignore */ }
      (/** @type {any} */ (window)).__padOn = false;
      __hp.app.gotoTitle();
    }, th);
    await tick(30);
    await page.keyboard.press('ArrowDown');
    let f = await focusKey(), guard = 0;
    while (!/^settings/.test(f) && guard++ < 8) {
      await page.keyboard.press('ArrowDown');
      f = await focusKey();
    }
    await page.keyboard.press('Enter');
    await tick(5);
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
