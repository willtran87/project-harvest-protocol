// @ts-check
import { open } from '../lib/headless.mjs';
const HP_URL = process.env.HP_URL || 'http://127.0.0.1:4173/'; // a served build: npm run build && npm run preview
const { page, errors, close } = await open(HP_URL);
await page.evaluate(() => { __hp.theme('cozy'); __hp.grant(900); }); await page.waitForTimeout(1500);
await page.evaluate(() => { const W = /** @type {any} */ (window); W.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [W.__pad]; const b = __hp.app.ui.build; const n = b.nav.bind(b); W.__nav = []; b.nav = (c) => { const r = n(c); W.__nav.push(c + ':' + r + ':' + __hp.app.ui.hubState.group); return r; }; });
const press = async (i) => { await page.evaluate((i) => { /** @type {any} */ (window).__pad.buttons[i].pressed = true; }, i); await page.waitForTimeout(200); await page.evaluate((i) => { /** @type {any} */ (window).__pad.buttons[i].pressed = false; }, i); await page.waitForTimeout(200); };
for (const i of [13, 13, 0, 5, 3, 1, 4]) { await press(i); console.log(i, await page.evaluate(() => { const a = __hp.app; return a.state + " " + a.ui.hubState.tab + " dlg=" + !!a.ui.dlg + " photo=" + !!a.photo + " bleft=" + !!document.getElementById("bleft") + " slot=" + a.ui.hubState.slot; })); }
console.log(await page.evaluate(() => JSON.stringify({ nav: /** @type {any} */ (window).__nav, on: __hp.app.ui.build.on, group: __hp.app.ui.hubState.group, drawer: __hp.app.ui.hubState.b.drawer })), errors.slice(0, 3));
await close();
