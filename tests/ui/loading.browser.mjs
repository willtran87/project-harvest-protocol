// @ts-check
// The mission loading screen (src/ui/loading.js): it comes up, shows the mission's card (its name and order) and a tip,
// raises no page error, and closes cleanly into the opening fly-over, in both layers. Also the optional "press any key to
// deploy" wait (settings.deployKey): the mission does not start until a key is pressed.
//   npm run build && node tests/ui/loading.browser.mjs        (serves ./dist, or HP_DIST)
//   node tests/ui/loading.browser.mjs --url=http://127.0.0.1:5199/
import { open, serve } from '../lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const site = arg('url', null) ? null : await serve(arg('dir', 'dist'));
const url = arg('url', null) || (site ? site.url : '');
const { page, errors, close } = await open(url);
let failed = 0;
const fail = (m) => { failed++; console.log('FAIL  ' + m); };
const ok = (m) => console.log('ok    ' + m);

/** what the loading screen shows right now */
const look = () => page.evaluate(() => {
  const r = document.querySelector('#fade .hpl'), q = (s) => { const n = r && r.querySelector(s); return n ? (n.textContent || '').trim() : ''; };
  return { up: !!r, on: !!document.querySelector('#fade.on'), war: !!(r && r.classList.contains('war')), title: q('.hpl-card h2'), goal: q('.hpl-card .goal b'), tip: q('.tip .tt'), step: q('.loadbar .lbl'), guests: r ? r.querySelectorAll('.hpl-guests .g').length : 0, waiting: !!(r && r.classList.contains('waiting')) };
});

try {
  for (const [layer, id] of [['cozy', 'm1'], ['horror', process.env.HP_SOFTWARE_GL ? 'm1' : 'm4']]) { // m4 (a boss, a mini-boss, newcomers) is the richer card; m1 is the quicker build under a software renderer
    // the war-layer load also has "press any key to deploy" on: it must wait for the key (one load fewer: this runs in the fast suite)
    const gate = layer === 'horror';
    await page.evaluate(([layer, gate]) => { __hp.theme(layer === 'horror' ? 'horror' : 'cozy'); __hp.app.save.settings.deployKey = gate ? 1 : 0; }, [layer, gate]);
    // without the long scene warm-up (this test is about the page, not the GPU). The market load has its opening: the screen
    // hands off into the fly-over. The war load has none, the way tests and in-play captures start a mission: the screen
    // must be gone, and the fade fully off, at the very moment the mission is ready (a hand-off still fading then once left
    // the screen over other agents' first captures).
    const opening = layer === 'cozy';
    await page.evaluate((args) => { const [id, opening] = /** @type {[string, boolean]} */ (args), W = /** @type {any} */ (window); W.__loadDone = false; W.__atReady = null; __hp.start(id, { cine: opening, warm: false }).then((r) => { const f = document.querySelector('#fade'); W.__atReady = { gone: !document.querySelector('#fade .hpl'), opacity: f ? getComputedStyle(f).opacity : '?' }; W.__loadDone = r; }); }, [id, opening]);
    const seen = [];
    let asked = false;
    for (let i = 0; i < 1500; i++) {
      const l = await look(); if (l.up) seen.push(l);
      if (gate && l.waiting && !asked) {
        asked = true;
        await page.waitForTimeout(350);
        if (await page.evaluate(() => __hp.ready || /** @type {any} */ (window).__loadDone)) fail('deploy gate: the mission started before the start button was clicked');
        // A card or note swap fades out and writes the new text on a 95-110 ms timer (loading.js renderCard, the Tabs click):
        // wait for the text to change rather than a fixed delay, which a slow runner can outlast.
        const idxNow = () => page.evaluate(() => { const n = document.querySelector('#fade .spot-idx'); return n ? (n.textContent || '').trim() : ''; });
        const changed = (sel, was) => page.waitForFunction(([sel, was]) => { const n = document.querySelector(sel); return !!n && (n.textContent || '').trim() !== was; }, [sel, was], { timeout: 5000 }).catch(() => {});
        // A press of a loading-screen button. Playwright's own click waits for the button to be "stable" (two animation frames
        // with the same box) and for the next frame after the input; the mission is still being built behind this screen, and
        // on CI's software renderer a frame can take many seconds, so either wait outlasted 30 s on a button that was ready
        // (CI: the intel arrows, then Start). The same checks are made in the page instead: the button is there, shown,
        // enabled and the element under the pointer at its centre; then it is clicked.
        const press = async (sel) => {
          await page.waitForFunction((sel) => { const b = /** @type {HTMLButtonElement | null} */ (document.querySelector(sel)); if (!b || b.disabled) return false; const r = b.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || getComputedStyle(b).visibility === 'hidden') return false; const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!at && (at === b || b.contains(at)); }, sel, { timeout: 90000, polling: 100 });
          await page.locator(sel).dispatchEvent('click', undefined, { timeout: 90000 });
        };
        // Under slow software rendering, loadProgress may have auto-cycled past Card 1 before the gate opened; return to Card 1 first.
        for (let stepBack = 0; stepBack < 6; stepBack++) {
          const curIdx = await idxNow();
          if (!curIdx || curIdx.startsWith('1 /')) break;
          await press('#fade .spot-btn[data-dir="-1"]');
          await changed('#fade .spot-idx', curIdx);
        }
        const btnInfo = await page.evaluate(() => {
          const b = /** @type {HTMLButtonElement | null} */ (document.querySelector('#fade .hpl-go'));
          const bk = /** @type {HTMLButtonElement | null} */ (document.querySelector('#fade .hpl-back'));
          const idx = document.querySelector('#fade .spot-idx');
          const tele = document.querySelector('#fade .spot-tele:not(.hidden)');
          const brief0 = document.querySelector('#fade .hpl-brief p');
          return {
            ok: !!(b && !b.disabled && (b.textContent || '').trim()),
            backOk: !!(bk && !bk.disabled),
            teleTxt: tele ? (tele.textContent || '').trim() : '',
            brief0: brief0 ? (brief0.textContent || '').trim() : '',
            idx0: idx ? (idx.textContent || '').trim() : ''
          };
        });
        if (!btnInfo.ok) fail('deploy gate: start button (.hpl-go) missing or disabled while waiting');
        if (!btnInfo.backOk) fail('deploy gate: stand-down button (.hpl-back) missing or disabled while waiting');
        if (!btnInfo.teleTxt) fail('deploy gate: telegraph geometry badge (.spot-tele) missing on lead threat card');
        if (btnInfo.idx0.startsWith('1 /')) {
          await press('#fade .spot-btn[data-dir="1"]');
          await changed('#fade .spot-idx', btnInfo.idx0);
          const idx1 = await idxNow();
          if (!idx1.startsWith('2 /')) fail(`deploy gate: intel next button did not advance card (got "${idx1}")`);
          if (await page.evaluate(() => __hp.ready || /** @type {any} */ (window).__loadDone)) fail('deploy gate: clicking intel stepper prematurely started mission');
        }
        await press('#fade .tabs-btn');
        await changed('#fade .hpl-brief p', btnInfo.brief0);
        const brief1 = await page.evaluate(() => { const n = document.querySelector('#fade .hpl-brief p'); return n ? (n.textContent || '').trim() : ''; });
        if (!brief1 || brief1 === btnInfo.brief0) fail('deploy gate: clicking Tabs portrait did not cycle check-in note');
        if (await page.locator('#fade .mpin').count()) {
          await page.locator('#fade .mpin').first().dispatchEvent('pointerover', { bubbles: true }, { timeout: 90000 }); // (loading.js listens for pointerover; hover() would wait on frames as page.click does)
          const mapTip = await page.evaluate(() => { const n = document.querySelector('#fade .map-tip.on'); return n ? (n.textContent || '').trim() : ''; });
          if (!mapTip) fail('deploy gate: hovering map pin did not show .map-tip');
        }
        // Start (press, above): a full page.click would also wait for the next frame after the input, here the mission's
        // first, which (started with warm: false, so nothing is compiled ahead) took 15-27 s under the software renderer
        // locally and over page.click's 30 s on CI.
        await press('#fade .hpl-go');
        await page.waitForFunction(() => /** @type {any} */ (window).__loadDone === true, null, { timeout: 30000, polling: 100 }).catch(() => {});
        if (await page.evaluate(() => __hp.ready)) ok('deploy gate: waits for player, cycles intel, and starts on clicking .hpl-go'); else fail('deploy gate: clicking .hpl-go did not start the mission');
      }
      if (await page.evaluate(() => /** @type {any} */ (window).__loadDone)) break;
      await page.waitForTimeout(20);
    }
    if (gate && !asked) fail('deploy key: the screen never asked for a key');
    const s = seen.find((l) => l.title && l.tip) || seen[0];
    const m = await page.evaluate((id) => { const m = __hp.app.battle && __hp.app.battle.mission; return m ? { name: m.name, goal: m.goal } : null; }, id);
    if (!s) fail(`${layer} ${id}: the loading screen never appeared`);
    else {
      const name = m ? m.name[layer === 'horror' ? 1 : 0] : '', goal = m ? m.goal[layer === 'horror' ? 1 : 0] : '';
      if (!s.title || !name.endsWith(s.title)) fail(`${layer} ${id}: the card says "${s.title}", the mission is "${name}"`);
      else if (s.goal !== goal) fail(`${layer} ${id}: the card's order says "${s.goal}", the mission's is "${goal}"`);
      else if (!s.tip) fail(`${layer} ${id}: no tip shown`);
      else if (s.war !== (layer === 'horror')) fail(`${layer} ${id}: drawn in the wrong layer`);
      else if (!s.guests) fail(`${layer} ${id}: nobody listed as coming`);
      else ok(`${layer} ${id}: card "${s.title}", order "${s.goal}", ${s.guests} guests, tip "${s.tip.slice(0, 60)}…", step "${s.step}"`);
    }
    if (!(await page.evaluate(() => /** @type {any} */ (window).__loadDone))) await page.waitForFunction(() => /** @type {any} */ (window).__loadDone !== false, null, { timeout: 120000 });
    if (!opening) {
      const at = await page.evaluate(() => /** @type {any} */ (window).__atReady);
      if (!at || !at.gone || at.opacity !== '0') fail(`${layer} ${id}: with no opening the screen was still up when the mission was ready (${JSON.stringify(at)})`);
      else ok(`${layer} ${id}: no opening: the screen was gone the moment the mission was ready`);
    }
    // the hand-off: the screen clears and the fly-over is running
    // (with an opening the screen goes when its fade ends, about half a second; a busy first frame can push that back: wait up to 6 s)
    await page.waitForFunction(() => !document.querySelector('#fade .hpl') && !document.querySelector('#fade.hpl-out'), null, { timeout: 6000 }).catch(() => {});
    const after = await page.evaluate(() => ({ state: __hp.app.state, ready: __hp.ready, gone: !document.querySelector('#fade .hpl'), off: !document.querySelector('#fade.on'), cine: !!(__hp.app.battle && __hp.app.battle.cine), out: !!document.querySelector('#fade.hpl-out') }));
    if (!after.ready || after.state !== 'battle') fail(`${layer} ${id}: the mission is not running after the screen closed (${after.state})`);
    else if (!after.gone || !after.off || after.out) fail(`${layer} ${id}: the loading screen did not clear (${JSON.stringify(after)})`);
    else if (!after.cine) fail(`${layer} ${id}: no opening fly-over`);
    else ok(`${layer} ${id}: closed into the fly-over`);
    await page.evaluate(() => __hp.app.gotoHub('missions'));
  }
  await page.evaluate(() => { __hp.app.save.settings.deployKey = 0; });
} catch (e) { fail('threw: ' + (e instanceof Error ? e.message : String(e))); }

const bad = errors.filter((e) => /pageerror/.test(e));
if (bad.length) fail('page errors:\n  ' + bad.join('\n  '));
await close(); if (site) await site.close();
console.log(failed ? `loading screen: ${failed} failure(s)` : 'loading screen: all good');
process.exit(failed ? 1 : 0);
