// @ts-check
// Browser smoke test: the built game loads, missions start in both layers, the clock can be stepped, and nothing throws.
//   npm run build && node tests/smoke.browser.mjs            (serves ./dist itself)
//   node tests/smoke.browser.mjs --url=http://127.0.0.1:5199/ (against a running server)
//   options: --missions=m1,m5  --seconds=10  --dir=dist
// Uses the deterministic clock (__hp.step), so it does not depend on frame rate and runs under software rendering in CI.
import { open, serve } from './lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const missions = arg('missions', 'm1,m5').split(',');
const seconds = +arg('seconds', '10');
const u0 = arg('url', null), site = u0 ? null : await serve(arg('dir', 'dist'));
const url = u0 || (site ? site.url : '');

const { page, errors, close } = await open(url);
let failed = 0;
const fail = (msg) => { failed++; console.log('FAIL  ' + msg); };
try {
  const boot = await page.evaluate(() => ({ state: __hp.app.state, faults: window.__hpFaults ? { ...window.__hpFaults.count } : null }));
  if (boot.state !== 'title') fail('expected the title screen at boot, got ' + boot.state);
  if (boot.faults && Object.keys(boot.faults).length) fail('faults at boot: ' + JSON.stringify(boot.faults));
  console.log('ok    boots to the title with no faults');

  for (const layer of /** @type {const} */ (['cozy', 'horror'])) for (const id of missions) {
    const r = /** @type {any} */ (await page.evaluate(async ([layer, id, seconds]) => {
      // hold the clock from the start and step without drawing: under a software renderer a drawn frame takes about a second
      __hp.hold(true); __hp.theme(layer); __hp.start(id);
      const px0 = __hp.app.px, draw0 = px0.render; px0.render = () => {}; // simulate only: works on builds whose step() has no draw switch
      for (let i = 0; i < 900 && !(__hp.app.battle && __hp.app.state === 'battle'); i++) { __hp.step(1 / 30, 1, false); await new Promise((r) => setTimeout(r, 20)); }
      const b = __hp.app.battle; if (!b || __hp.app.state !== 'battle') { px0.render = draw0; return { err: 'no battle after 40 s (state ' + __hp.app.state + ')' }; }
      __hp.hold(true);
      const p = b.player, keep = () => { p.hp = p.maxHp; };
      const steps = Math.round(seconds * 60);
      for (let i = 0; i < steps; i += 30) { keep(); __hp.step(1 / 60, 30, false); if (__hp.app.dead) break; await new Promise((r) => setTimeout(r, 0)); }
      px0.render = draw0; __hp.step(1 / 60, 1); // one real frame at the end, so drawing is exercised too
      const pos = [p.x, p.z, b.time];
      return { state: b.state, time: +b.time.toFixed(2), nan: pos.some((v) => !Number.isFinite(v)), enemies: b.enemies.filter((e) => e.alive).length, dead: !!__hp.app.dead, layout: (__hp.layout() || []).length, faults: { ...window.__hpFaults.count }, first: window.__hpFaults.first };
    }, /** @type {const} */ ([layer, id, seconds])));
    const tag = layer + ' ' + id;
    if (r.err) { fail(tag + ': ' + r.err); continue; }
    if (r.dead) fail(tag + ': the game stopped on a fatal fault');
    if (r.nan) fail(tag + ': NaN in the player position or the clock');
    if (r.time < seconds * 0.5) fail(tag + ': the clock only reached ' + r.time + ' s of ' + seconds);
    const tags = Object.keys(r.faults);
    if (tags.length) fail(tag + ': faults reported: ' + tags.map((t) => t + ' x' + r.faults[t] + ' — ' + String(r.first[t]).split('\n')[0]).join('; '));
    if (!failed) console.log(`ok    ${tag}: ${r.time} s stepped, state ${r.state}, ${r.enemies} hostiles alive`);
    await page.evaluate(() => { for (const k of Object.keys(window.__hpFaults.count)) { delete window.__hpFaults.count[k]; delete window.__hpFaults.first[k]; delete window.__hpFaults.off[k]; } __hp.app.gotoHub('hangar'); __hp.step(1 / 60, 5); });
  }
  const real = errors.filter((e) => e.startsWith('pageerror'));
  if (real.length) fail('page errors: ' + real.slice(0, 3).join(' | '));
} catch (err) { fail('the test itself threw: ' + (err instanceof Error ? err.stack || err.message : String(err))); }
await close(); if (site) await site.close();
if (failed) { console.log(failed + ' smoke check(s) failed'); process.exit(1); }
console.log('browser smoke ok');
