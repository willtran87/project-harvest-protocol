// @ts-check
// The end of a won mission (src/game/outro.js): wins mission 1 in both layers with coins and a power-up left on the field, and checks
//   - every pickup on the field ends collected (none left, and at least their whole value paid), power-ups gone
//   - the tips / salvage line on the results screen equals the total the HUD showed at the end of the sequence
//   - no damage is taken after the win (a direct hit is refused; dmgTaken does not move), the player has no control
//   - the beats come in order (win, coins, pose, crate, lid, burn, fade, results) and the whole thing lasts 6-9 s
//   - the skip: a key before the first second does nothing; a key after it pays everything at once and the results come up
//   npm run build && node tests/outro.browser.mjs        (HP_DIST=<folder> to test a build made elsewhere)
import { open, serve } from './lib/headless.mjs';

const site = await serve('dist');
const { page, errors, close } = await open(site.url);
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok    ' : 'FAIL  '}${msg}`); if (!cond) failed++; };

async function setup(theme) {
  await page.evaluate((th) => { __hp.theme(th); __hp.unlockAll(); }, theme);
  await page.evaluate(async () => { __hp.hold(true); await __hp.start('m1'); });
  return page.evaluate(() => {
    const b = __hp.app.battle, pl = b.player;
    for (let i = 0; i < 600 && b.state !== 'play'; i++) __hp.step(1 / 30, 1);
    __hp.app.skipCine = false; // the sequence itself (tests normally start with the cinematics off)
    for (const e of b.enemies) if (e.alive && e.die) e.die(true); // nothing hostile in reach while the coins are laid out
    for (let i = 0; i < 48; i++) { const a = i * 2.4, r = i % 4 === 0 ? 55 + (i % 7) : 4 + (i % 9) * 2.5; b.pickups.drop(pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r, 3 + (i % 4)); }
    b.zones.orb(pl.x + 7, pl.z + 3);
    __hp.step(1 / 60, 40);
    return { state: b.state, coins: b.pickups.list.length, value: b.pickups.list.reduce((s, c) => s + c.v, 0), mul: pl.stats.scrapMul };
  });
}
// one tick of the sequence: n frames, then what can be seen
const tick = (n) => page.evaluate((n) => {
  const b = __hp.app.battle; if (!b) return null;
  __hp.step(1 / 60, n);
  return { app: __hp.app.state, t: b.outro.t, coins: b.pickups.list.length, orbs: b.zones.orbs.length, scrap: b.stats.scrap, hud: Math.round(b.stats.scrap), hp: b.player.hp, taken: b.stats.dmgTaken, ctl: b.player.control, log: b.outro.log.map((q) => q.beat) };
}, n);
const tipsLine = () => page.evaluate(() => { const s = [...document.querySelectorAll('span')]; const i = s.findIndex((x) => /^(Tips collected|Salvage recovered)$/.test((x.textContent || '').trim())); return i >= 0 ? parseInt((s[i + 1].textContent || '').replace(/[^0-9]/g, ''), 10) : NaN; });

// ---- the whole sequence (market layer) ----
{
  const pre = await setup('cozy');
  ok(pre.state === 'play' && pre.coins > 40, `market: mission running with ${pre.coins} coins (${pre.value}) and a power-up on the field`);
  const w = await page.evaluate(() => { const b = __hp.app.battle; const s0 = b.stats.scrap; b._win(); const p = b.player, hp = p.hp; p.takeDamage(400, { kind: 'bullet' }); return { s0, hp, after: p.hp, taken: b.stats.dmgTaken }; });
  ok(w.after === w.hp, `market: a hit straight after the win is refused (hull ${Math.round(w.hp)} -> ${Math.round(w.after)})`);
  let last = null, prev = null, maxT = 0, hurt = false, ctl = false;
  for (let k = 0; k < 200; k++) { const r = await tick(6); if (!r) break; if (r.app !== 'battle') { last = r; break; } if (r.hp < w.hp || r.taken > w.taken) hurt = true; if (r.ctl) ctl = true; maxT = r.t; prev = r; }
  ok(!!last && last.app === 'result', `market: the results screen came up after ${maxT.toFixed(2)} s`);
  ok(maxT >= 6 && maxT <= 9, `market: the sequence lasts 6-9 s (${maxT.toFixed(2)})`);
  ok(!hurt && !ctl, `market: no damage after the win (${hurt ? 'HURT' : 'none'}), no control (${ctl ? 'HAD CONTROL' : 'none'})`);
  const want = ['win', 'coins', 'pose', 'crate', 'lid', 'burn', 'fade', 'results'], got = last ? last.log : [];
  ok(want.every((b, i) => got.indexOf(b) >= 0 && (i === 0 || got.indexOf(b) > got.indexOf(want[i - 1]))), `market: beats in order: ${got.join(' > ')}`);
  ok(!!last && last.coins === 0 && last.orbs === 0, `market: no coin (${last && last.coins}) or power-up (${last && last.orbs}) left on the field`);
  ok(!!last && last.scrap - w.s0 >= pre.value * pre.mul - 1e-6, `market: everything on the field was paid (${last && (last.scrap - w.s0).toFixed(1)} >= ${pre.value * pre.mul})`);
  const tips = await tipsLine();
  ok(!!last && tips === last.hud, `market: results tips line ${tips} = HUD total at the end ${last && last.hud}`);
  await new Promise((r) => setTimeout(r, 300));
  ok(await page.evaluate(() => { const f = document.getElementById('fade'); return !!f && !f.classList.contains('on'); }),'market: the dip to colour lifts off the results');
}

// ---- the skip (war layer) ----
{
  const pre = await setup('horror');
  ok(pre.state === 'play' && pre.coins > 40, `war: mission running with ${pre.coins} coins (${pre.value})`);
  const s0 = await page.evaluate(() => { const b = __hp.app.battle; const s = b.stats.scrap; b._win(); return s; });
  await tick(30); // 0.5 s
  await page.keyboard.press('KeyK');
  const early = await tick(2);
  ok(!!early && !early.log.includes('skip') && early.app === 'battle', `war: a key before the first second does not skip (t ${early && early.t.toFixed(2)})`);
  await tick(45); // past the first second
  await page.keyboard.press('KeyK');
  const sk = await tick(2);
  ok(!!sk && sk.log.includes('skip') && sk.coins === 0, `war: a key after the first second skips and pays every coin at once (coins left ${sk && sk.coins})`);
  let last = null, at = sk ? sk.t : 0;
  for (let k = 0; k < 40; k++) { const r = await tick(3); if (!r) break; if (r.app !== 'battle') { last = r; break; } at = r.t; }
  ok(!!last && last.app === 'result' && at - (sk ? sk.t : 0) < 0.6, `war: the results came up ${(at - (sk ? sk.t : 0)).toFixed(2)} s after the skip`);
  ok(!!last && last.scrap - s0 >= pre.value * pre.mul - 1e-6, `war: everything on the field was paid on the skip (${last && (last.scrap - s0).toFixed(1)} >= ${pre.value * pre.mul})`);
  const tips = await tipsLine();
  ok(!!last && tips === last.hud, `war: results salvage line ${tips} = HUD total ${last && last.hud}`);
}

// ---- gamepad skip (Start button after the first second) ----
{
  const pre = await setup('horror');
  ok(pre.state === 'play', 'pad: mission running');
  await page.evaluate(() => {
    const w = /** @type {any} */ (window);
    w.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [w.__pad];
    __hp.app.battle._win();
  });
  await tick(70);
  await page.evaluate(() => { /** @type {any} */ (window).__pad.buttons[9] = { pressed: true, value: 1 }; __hp.app.input.poll(); });
  const sk = await tick(2);
  await page.evaluate(() => { /** @type {any} */ (window).__pad.buttons[9] = { pressed: false, value: 0 }; navigator.getGamepads = () => []; });
  ok(!!sk && sk.log.includes('skip') && sk.coins === 0, `pad: Start button skips outro and pays every coin (coins left ${sk && sk.coins})`);
}

const errs = errors.filter((e) => !/favicon|DevTools|GL Driver Message|GPU stall/i.test(e)); // (the software renderer's performance chatter is not a game error)
ok(errs.length === 0, `no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
await close(); await site.close();
if (failed) { console.log(`outro: ${failed} check(s) failed`); process.exit(1); }
console.log('outro ok');
