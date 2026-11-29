// @ts-check
// The published game must not expose the debug hooks. Serves ./dist, opens it under a non-local host name (mapped to
// this machine inside the browser), and checks: no window.__hp without ?debug, hooks present with it, and the game boots
// either way with the loading splash removed.
//   npm run build && node tests/debug-gate.browser.mjs [--dir=dist]
import { chromium } from 'playwright';
import { serve } from './lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const site = await serve(arg('dir', 'dist'));
const port = new URL(site.url).port;
const soft = process.env.HP_SOFTWARE_GL ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu'];
const browser = await chromium.launch({ headless: true, args: [...soft, '--ignore-gpu-blocklist', '--host-resolver-rules=MAP game.example 127.0.0.1'] });
let failed = 0;
const check = async (query, wantHooks) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; page.on('pageerror', (e) => errs.push(String(e.message)));
  await page.goto(`http://game.example:${port}/${query}`);
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 60000 }).catch(() => {});
  const r = await page.evaluate(() => ({ hooks: Object.keys(window).filter((k) => /^__hp/.test(k) && k !== '__hpFaultsOn'), text: typeof window.render_game_to_text, splash: !!document.getElementById('boot'), canvas: !!document.querySelector('canvas#game'), build: (document.getElementById('hp-build') || {}).textContent || '' }));
  const ok = (wantHooks ? r.hooks.includes('__hp') : r.hooks.length === 0 && r.text === 'undefined') && !r.splash && r.canvas && !errs.length;
  console.log(`${ok ? 'ok    ' : 'FAIL  '}"${query || '(no query)'}": hooks [${r.hooks.join(', ')}], splash ${r.splash ? 'still there' : 'removed'}, build tag "${r.build.slice(0, 40)}"${errs.length ? ', errors: ' + errs.slice(0, 2).join(' | ') : ''}`);
  if (!ok) failed++;
  await page.close();
};
await check('', false);
await check('?debug', true);
await browser.close(); await site.close();
if (failed) { console.log('debug gate failed'); process.exit(1); }
console.log('debug gate ok');
