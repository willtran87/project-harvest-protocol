// Arrivals leave whole frames behind. Hostiles on every kind of running gear come down in pods (and, with --short, with the
// short arrival setting), unfold, and are then checked: every node under each hostile's root has a finite position, rotation
// and scale, nothing of the unfold is left on it (no stow state, no working hardware), and each one is actually drawn (its
// screen box has pixels that differ from the same view with the hostiles hidden). The player's own frame is checked the same
// way after its drop, once played through and once skipped with a key.
//   npm run build && node tests/arrivals.browser.mjs [--dir=dist] [--layers=cozy,horror]
import { open, serve } from './lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const site = await serve(arg('dir', 'dist'));
const LAYERS = arg('layers', 'cozy,horror').split(',');
const GROUP = [['heavy', 2], ['elite', 1], ['grunt', 2]];
let failed = 0;
const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) failed++; };

// run in the page: every transform under a frame's root is a number
const FINITE = `(root) => { const bad = []; root.traverse((o) => { const v = [o.position.x, o.position.y, o.position.z, o.scale.x, o.scale.y, o.scale.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w]; if (!v.every(Number.isFinite)) bad.push((o.name || o.type) + ' [' + v.map((x) => (Number.isFinite(x) ? '' : String(x))).filter(Boolean).join(',') + ']'); else { const e = o.matrixWorld.elements; for (let i = 0; i < 16; i++) if (!Number.isFinite(e[i])) { bad.push((o.name || o.type) + ' world matrix'); break; } } }); return bad; }`;

async function scene(theme, { short = false, skip = false } = {}) {
  const tag = `${theme}${short ? ' short' : ''}${skip ? ' skipped' : ''}`;
  const { page, errors, close } = await open(site.url);
  const step = (k, draw = false) => page.evaluate(({ k, draw }) => window.__hp.step(1 / 60, k, draw), { k, draw });
  try {
    await page.evaluate(({ theme, short }) => { const h = window.__hp; h.unlockAll(); if (short) h.app.save.settings.arrive = 0; h.app.saveNow(); h.theme(theme); h.hold(true); h.start('m1', { cine: true }); }, { theme, short });
    // the player's own drop
    let n = 0, pressed = false;
    for (; n < 900; n++) {
      const s = await page.evaluate(() => { const b = window.__hp.app.battle; return b ? { s: b.state, t: b.introT || 0, stw: !!b.player.mech.stw } : { s: 'load' }; });
      if (s.s === 'play') break;
      if (skip && !pressed && s.s === 'intro' && s.t > 1.3 && s.stw) { pressed = true; await page.keyboard.down('KeyE'); await step(2); await page.keyboard.up('KeyE'); }
      await step(2);
    }
    await step(4);
    const pl = await page.evaluate((fin) => { const b = window.__hp.app.battle, m = b.player.mech; let gear = 0; m.root.traverse((o) => { if (o.userData.hpGear) gear++; }); return { state: b.state, bad: (0, eval)(fin)(m.root), stw: !!m.stw, gear, y: m.root.position.y, sc: m.root.scale.toArray() }; }, FINITE);
    say(pl.state === 'play' && !pl.bad.length && !pl.stw && !pl.gear && Math.abs(pl.y) < 1e-3 && pl.sc.every((x) => Math.abs(x - 1) < 0.25), `${tag}: the player's frame after its drop${skip ? ' (skipped with a key)' : ''}: ${pl.state}, ${pl.bad.length} bad nodes${pl.bad.length ? ' (' + pl.bad.slice(0, 3).join('; ') + ')' : ''}, stow state ${pl.stw ? 'left on' : 'cleared'}, ${pl.gear} hardware nodes left`);
    if (skip) return;
    // hostiles in pods, beside the player
    const made = await page.evaluate((group) => {
      const b = window.__hp.app.battle; b.player.hp = b.player.maxHp = 1e6; b.pending.length = 0; if (b.director) b.director.update = () => {};
      for (const e of b.enemies) { e.alive = false; const r = e.mech ? e.mech.root : e.root; if (r) r.visible = false; }
      b.spawnGroup(group, { near: { x: b.player.x + 9, z: b.player.z - 2, radius: 6 }, delay: 0.8 });
      return b.pending.map((s) => ({ type: s.type, pod: !!s.pod }));
    }, GROUP);
    const want = GROUP.reduce((a, g) => a + g[1], 0);
    say(made.length === want && made.every((m) => m.pod), `${tag}: ${made.length} hostiles called in, ${made.filter((m) => m.pod).length} in pods`);
    // through the fall and the whole unfold, checking as it goes: a frame must be whole at every step, not only at the end
    let worst = [], seenStow = 0, mul = 0;
    for (let i = 0; i < 80; i++) {
      await step(4);
      const r = await page.evaluate((fin) => { const b = window.__hp.app.battle, f = (0, eval)(fin), out = { bad: [], stow: 0, mul: 0 }; for (const e of b.enemies) { if (!e.alive || !e.mech) continue; e.hp = e.maxHp; const bad = f(e.mech.root); if (bad.length) out.bad.push(e.type + ': ' + bad.slice(0, 2).join('; ')); if (e.mech.stw) { out.stow++; out.mul = Math.max(out.mul, e.unfoldMul || 0); } } return out; }, FINITE);
      if (r.bad.length && !worst.length) worst = r.bad; seenStow = Math.max(seenStow, r.stow); mul = Math.max(mul, r.mul);
    }
    say(!worst.length, `${tag}: every node of every hostile stayed finite through the fall and the unfold${worst.length ? ' — ' + worst.slice(0, 3).join(' | ') : ''}`);
    say(seenStow > 0 && mul === 1.5, `${tag}: ${seenStow} hostiles seen unfolding at once, damage while unfolding x${mul}`);
    const end = await page.evaluate((fin) => { const b = window.__hp.app.battle, f = (0, eval)(fin); return b.enemies.filter((e) => e.alive && e.mech).map((e) => { let gear = 0; e.mech.root.traverse((o) => { if (o.userData.hpGear) gear++; }); const L = e.mech.legs; return { type: e.type, kind: L && L.kind, bad: f(e.mech.root).length, stw: !!e.mech.stw, gear, mul: e.unfoldMul || 0, ls: L && L.group ? [L.group.scale.x, L.group.scale.y, L.group.scale.z, L.group.position.y] : [] }; }); }, FINITE);
    const kinds = [...new Set(end.map((e) => e.kind))].join(', ');
    say(end.length === want && end.every((e) => !e.bad && !e.stw && !e.gear && !e.mul && e.ls.every(Number.isFinite)), `${tag}: ${end.length} of ${want} hostiles standing (gear: ${kinds}); stow state, hardware and the unfold's damage share all cleared; leg groups ${end.every((e) => e.ls.every(Number.isFinite)) ? 'finite' : 'NOT finite: ' + JSON.stringify(end.filter((e) => !e.ls.every(Number.isFinite)).map((e) => [e.type, e.ls]))}`);
    // drawn: each hostile's screen box must differ from the same view with the hostiles hidden
    const boxes = await page.evaluate(() => {
      const a = window.__hp.app, b = a.battle, cam = a.px.camera, c = document.querySelector('canvas').getBoundingClientRect(), list = b.enemies.filter((e) => e.alive && e.mech);
      b.cam.x = list.reduce((s, e) => s + e.x, 0) / list.length; b.cam.z = list.reduce((s, e) => s + e.z, 0) / list.length; for (const e of list) { e.stunT = 9; e.vx = e.vz = 0; }
      window.__arr = list; return { c: [c.left, c.top, c.width, c.height] };
    });
    await step(30, true); await step(1, true);
    const where = await page.evaluate(() => { const a = window.__hp.app, cam = a.px.camera, c = document.querySelector('canvas').getBoundingClientRect(); return window.__arr.map((e) => { const p = e.mech.root.position.clone(); p.y += 1.2 * (e.mech.scale || 1); p.project(cam); return { type: e.type, x: c.left + (p.x * 0.5 + 0.5) * c.width, y: c.top + (-p.y * 0.5 + 0.5) * c.height }; }); });
    const shot = async () => page.screenshot({ type: 'png' });
    const withThem = await shot();
    await page.evaluate(() => { for (const e of window.__arr) e.mech.root.visible = false; }); await step(1, true);
    const without = await shot();
    const diff = await page.evaluate(async ({ a, b, where }) => {
      const load = (s) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + s; });
      const [ia, ib] = await Promise.all([load(a), load(b)]), cv = document.createElement('canvas'); cv.width = ia.width; cv.height = ia.height; const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(ia, 0, 0); const da = cx.getImageData(0, 0, cv.width, cv.height).data; cx.drawImage(ib, 0, 0); const db = cx.getImageData(0, 0, cv.width, cv.height).data;
      return where.map((w) => { let n = 0; const R = 34; for (let y = Math.max(0, Math.round(w.y - R)); y < Math.min(cv.height, w.y + R); y++) for (let x = Math.max(0, Math.round(w.x - R)); x < Math.min(cv.width, w.x + R); x++) { const i = (y * cv.width + x) * 4; if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 40) n++; } return { type: w.type, px: n, on: w.x > 20 && w.x < cv.width - 20 && w.y > 20 && w.y < cv.height - 20 }; });
    }, { a: withThem.toString('base64'), b: without.toString('base64'), where });
    const seen = diff.filter((d) => d.on);
    say(seen.length >= 3 && seen.every((d) => d.px > 150), `${tag}: ${seen.filter((d) => d.px > 150).length} of ${seen.length} hostiles in view are drawn (pixels each: ${seen.map((d) => d.type + ' ' + d.px).join(', ')})`);
    const bad = errors.filter((e) => /NaN|pageerror|computeBoundingSphere/i.test(e));
    say(!bad.length, `${tag}: no NaN warnings or page errors${bad.length ? ' — ' + bad.slice(0, 2).join(' | ').slice(0, 260) : ''}`);
  } catch (e) { say(false, `${tag}: ${String(e.message).slice(0, 240)}`); } finally { await close(); }
}

for (const theme of LAYERS) { await scene(theme); await scene(theme, { short: true }); }
await scene(LAYERS[LAYERS.length - 1], { skip: true });
await site.close();
if (failed) { console.log(`arrivals: ${failed} failed`); process.exit(1); }
console.log('arrivals ok');
