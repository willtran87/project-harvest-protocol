// @ts-check
// First load as a player gets it: the boot card, then the prologue, and never the kitchen hub in between.
//   npm run build && node tests/boot-order.browser.mjs [--dir=dist] [--slow=6000]
// The other browser checks run in debug mode (localhost, ?debug), which loads every story stage before the game starts and,
// under automation, skips the prologue, so none of them can see this. This one serves the build under another host name
// (no debug), asks for the prologue (?intro=1), and samples what the game canvas shows on every frame while the boot card is
// gone or going. The hub is a lit room filling the screen; the prologue opens on black and then stars and a small bowl, so
// a bright frame there is the hub. --slow holds back the prologue's code to check the slow-download path as well (the
// card must stay up until the stage stands). Regression check for the first-load race fixed in December 2026.
import { chromium } from 'playwright';
import { ARGS, serve } from './lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const BRIGHT = 0.3; // mean brightness (0..1) above which a frame is a lit scene, not the prologue's dark opening
const WATCH_MS = 3000; // how long after the card starts to go frames are checked
let failed = 0;
const fail = (m) => { failed++; console.log('FAIL  ' + m); };

const site = await serve(arg('dir', 'dist'));
const browser = await chromium.launch({ headless: true, args: [...ARGS, '--host-resolver-rules=MAP boot-order.test 127.0.0.1'] });

/** @param {number} slow milliseconds to hold back the prologue's code (0: none) */
async function run(slow) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = /** @type {string[]} */ ([]);
  page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 300)));
  if (slow) await page.route(/\/assets\/vignette-[^/]*\.js/, async (r) => { await new Promise((ok) => setTimeout(ok, slow)); await r.continue(); });
  await page.addInitScript(() => {
    const W = /** @type {any} */ (window), S = (W.__boot = { frames: /** @type {{ t: number, card: string, luma: number }[]} */ ([]), outAt: -1 });
    const probe = document.createElement('canvas'); probe.width = 16; probe.height = 9;
    const pc = /** @type {CanvasRenderingContext2D} */ (probe.getContext('2d', { willReadFrequently: true }));
    const raf = window.requestAnimationFrame.bind(window);
    // after the game's own frame callback has drawn (the drawing buffer is still readable until the frame is shown)
    window.requestAnimationFrame = (cb) => raf((t) => {
      cb(t);
      const boot = document.getElementById('boot'), game = /** @type {HTMLCanvasElement | null} */ (document.getElementById('game'));
      const card = boot ? (boot.classList.contains('out') ? 'going' : 'up') : 'gone';
      if (card === 'up') return;
      if (S.outAt < 0) S.outAt = Math.round(performance.now());
      if (!game || !game.width) return;
      if (S.frames.length > 600) return;
      pc.drawImage(game, 0, 0, 16, 9);
      const d = pc.getImageData(0, 0, 16, 9).data; let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      S.frames.push({ t: Math.round(performance.now()), card, luma: sum / (d.length / 4) / 255 });
    });
  });
  const url = new URL(site.url); url.hostname = 'boot-order.test'; url.searchParams.set('intro', '1'); url.searchParams.set('save', 'boot-order-' + process.pid + '-' + slow);
  await page.goto(url.toString());
  // the card goes within its own limits (3.5 s, and 15 s for a prologue still downloading), then watch a while
  await page.waitForFunction(() => (/** @type {any} */ (window)).__boot.outAt >= 0, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(WATCH_MS + 500);
  const S = await page.evaluate(() => (/** @type {any} */ (window)).__boot);
  await page.close();
  const tag = slow ? `prologue code held ${slow} ms` : 'normal load';
  if (S.outAt < 0) { fail(`${tag}: the boot card never went`); return; }
  const seen = S.frames.filter((f) => f.t <= S.outAt + WATCH_MS);
  const lit = seen.filter((f) => f.luma > BRIGHT);
  const peak = seen.reduce((m, f) => Math.max(m, f.luma), 0);
  if (!seen.length) fail(`${tag}: no frames were drawn in the ${WATCH_MS} ms after the boot card went`);
  else if (lit.length) fail(`${tag}: ${lit.length} of ${seen.length} frames after the boot card went look like a lit scene (brightness up to ${peak.toFixed(2)}, over ${BRIGHT}): the hub before the prologue`);
  else console.log(`ok    ${tag}: card went at ${(S.outAt / 1000).toFixed(1)} s, then ${seen.length} frames of the prologue's dark opening (brightness up to ${peak.toFixed(2)})`);
  if (errors.length) fail(`${tag}: page errors: ${errors.slice(0, 3).join(' | ')}`);
}

try {
  await run(0);
  const slow = +arg('slow', '6000'); if (slow > 0) await run(slow);
} catch (err) { fail('the test itself threw: ' + (err instanceof Error ? err.stack || err.message : String(err))); }
await browser.close(); await site.close();
if (failed) { console.log(failed + ' boot-order check(s) failed'); process.exit(1); }
console.log('boot order ok');
