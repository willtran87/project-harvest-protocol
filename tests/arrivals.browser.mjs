// @ts-check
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
const GROUP = /** @type {[string, number][]} */ ([['heavy', 2], ['elite', 1], ['grunt', 2]]);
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
      // (the entrance registry, entries.js, picks how a group comes in: the pod is asked for by name here; the choice is made over
      // a few frames in play, flush() makes it now, and each record is marked as a pod only as it is let out)
      b.spawnGroup(group, { near: { x: b.player.x + 9, z: b.player.z - 2, radius: 6 }, delay: 0.8, entry: 'pod' }); if (b.entries && b.entries.flush) b.entries.flush();
      const seq = b.entries && b.entries.seqs[b.entries.seqs.length - 1];
      return { n: b.pending.length, via: seq ? seq.id : '?' };
    }, GROUP);
    const want = GROUP.reduce((a, g) => a + g[1], 0);
    say(made.n === want && made.via === 'pod', `${tag}: ${made.n} hostiles called in, by ${made.via}`);
    // through the fall and the whole unfold, checking as it goes: a frame must be whole at every step, not only at the end
    let worst = /** @type {string[]} */ ([]), seenStow = 0, mul = 0;
    for (let i = 0; i < 220; i++) { // (the announcement comes first now: 1.5-3 s before the pods fall; then until all are down and unfolded)
      await step(4);
      const r = await page.evaluate((fin) => { const b = window.__hp.app.battle, f = (0, eval)(fin), out = /** @type {{ bad: string[], stow: number, mul: number, up: number }} */ ({ bad: [], stow: 0, mul: 0, up: 0 }); for (const e of b.enemies) { if (e.alive && e.mech && !e.mech.stw && !e.unfoldMul) out.up++; if (!e.alive || !e.mech) continue; e.hp = e.maxHp; const bad = f(e.mech.root); if (bad.length) out.bad.push(e.type + ': ' + bad.slice(0, 2).join('; ')); if (e.mech.stw) { out.stow++; out.mul = Math.max(out.mul, e.unfoldMul || 0); } } return out; }, FINITE);
      if (r.bad.length && !worst.length) worst = r.bad; seenStow = Math.max(seenStow, r.stow); mul = Math.max(mul, r.mul);
      if (i >= 80 && r.up >= want) break;
    }
    say(!worst.length, `${tag}: every node of every hostile stayed finite through the fall and the unfold${worst.length ? ' — ' + worst.slice(0, 3).join(' | ') : ''}`);
    say(seenStow > 0 && mul > 0, `${tag}: ${seenStow} hostiles seen unfolding at once, flagged as still arriving (unfoldMul ${mul}: protected meanwhile, src/game/arrival.js)`);
    const end = await page.evaluate((fin) => { const b = window.__hp.app.battle, f = (0, eval)(fin); return b.enemies.filter((e) => e.alive && e.mech).map((e) => { let gear = 0; e.mech.root.traverse((o) => { if (o.userData.hpGear) gear++; }); const L = e.mech.legs; return { type: e.type, kind: L && L.kind, bad: f(e.mech.root).length, stw: !!e.mech.stw, gear, mul: e.unfoldMul || 0, ls: L && L.group ? [L.group.scale.x, L.group.scale.y, L.group.scale.z, L.group.position.y] : [] }; }); }, FINITE);
    const kinds = [...new Set(end.map((e) => e.kind))].join(', ');
    const podN = await page.evaluate(() => window.__hp.app.battle.enemies.filter((e) => e.alive && e.mech && e.entry && e.entry.id === 'pod').length);
    say(podN === want, `${tag}: ${podN} of ${want} came down in pods`);
    say(end.length === want && end.every((e) => !e.bad && !e.stw && !e.gear && !e.mul && e.ls.every(Number.isFinite)), `${tag}: ${end.length} of ${want} hostiles standing (gear: ${kinds}); stow state, hardware and the unfold's damage share all cleared; leg groups ${end.every((e) => e.ls.every(Number.isFinite)) ? 'finite' : 'NOT finite: ' + JSON.stringify(end.filter((e) => !e.ls.every(Number.isFinite)).map((e) => [e.type, e.ls]))}${end.every((e) => !e.bad && !e.stw && !e.gear && !e.mul) ? '' : ' — not yet: ' + JSON.stringify(end.filter((e) => e.bad || e.stw || e.gear || e.mul).map((e) => [e.type, e.stw ? 'stow' : '', e.gear ? e.gear + ' gear' : '', e.mul ? 'x' + e.mul : ''])) }`);
    // drawn: each hostile's screen box must differ from the same view with the hostiles hidden
    const boxes = await page.evaluate(() => {
      const a = window.__hp.app, b = a.battle, cam = a.px.camera, c = /** @type {HTMLCanvasElement} */ (document.querySelector('canvas')).getBoundingClientRect(), list = b.enemies.filter((e) => e.alive && e.mech);
      b.cam.x = list.reduce((s, e) => s + e.x, 0) / list.length; b.cam.z = list.reduce((s, e) => s + e.z, 0) / list.length; for (const e of list) { e.stunT = 9; e.vx = e.vz = 0; }
      (/** @type {any} */ (window)).__arr = list; return { c: [c.left, c.top, c.width, c.height] };
    });
    await step(30, true); await step(1, true);
    const where = await page.evaluate(() => { const a = window.__hp.app, cam = a.px.camera, c = /** @type {HTMLCanvasElement} */ (document.querySelector('canvas')).getBoundingClientRect(); return (/** @type {any} */ (window)).__arr.map((e) => { const p = e.mech.root.position.clone(); p.y += 1.2 * (e.mech.scale || 1); p.project(cam); return { type: e.type, x: c.left + (p.x * 0.5 + 0.5) * c.width, y: c.top + (-p.y * 0.5 + 0.5) * c.height }; }); });
    const shot = async () => page.screenshot({ type: 'png' });
    const withThem = await shot();
    await page.evaluate(() => { for (const e of (/** @type {any} */ (window)).__arr) e.mech.root.visible = false; }); await step(1, true);
    const without = await shot();
    const diff = await page.evaluate(async ({ a, b, where }) => {
      const load = (s) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + s; });
      const [ia, ib] = await Promise.all([load(a), load(b)]), cv = document.createElement('canvas'); cv.width = ia.width; cv.height = ia.height; const cx = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d', { willReadFrequently: true }));
      cx.drawImage(ia, 0, 0); const da = cx.getImageData(0, 0, cv.width, cv.height).data; cx.drawImage(ib, 0, 0); const db = cx.getImageData(0, 0, cv.width, cv.height).data;
      return where.map((w) => { let n = 0; const R = 34; for (let y = Math.max(0, Math.round(w.y - R)); y < Math.min(cv.height, w.y + R); y++) for (let x = Math.max(0, Math.round(w.x - R)); x < Math.min(cv.width, w.x + R); x++) { const i = (y * cv.width + x) * 4; if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 40) n++; } return { type: w.type, px: n, on: w.x > 20 && w.x < cv.width - 20 && w.y > 20 && w.y < cv.height - 20 }; });
    }, { a: withThem.toString('base64'), b: without.toString('base64'), where });
    const seen = diff.filter((d) => d.on);
    say(seen.length >= 3 && seen.every((d) => d.px > 150), `${tag}: ${seen.filter((d) => d.px > 150).length} of ${seen.length} hostiles in view are drawn (pixels each: ${seen.map((d) => d.type + ' ' + d.px).join(', ')})`);
    // the same group by another way in (a door, a lift, a hatch, a mound, a carrier: entries-kit.js): it must end the same,
    // standing, whole, with nothing of its way out left on it (no stow state, not held in the air, not untargetable, no longer flagged as arriving)
    const other = await page.evaluate((group) => {
      const b = window.__hp.app.battle, E = b.entries, W = b.ways; for (const e of b.enemies) { if (!e.alive) continue; e.alive = false; const r = e.mech ? e.mech.root : e.root; if (r) r.visible = false; }
      window.__hp.step(1 / 60, 10, false); // (the dead cleared away first: until then they still count against the frame budget, and the new group would be held back)
      if (b.director && b.director.queue) b.director.queue.length = 0;
      if (!E || !W) return { via: 'none' };
      const pl = b.player, fake = { units: [{ def: { radius: 1.2 }, swarm: false, type: 'heavy' }], n: 1, roles: { swarm: 0 }, opts: {} }, tried = [];
      for (const id of ['lift', 'door', 'hatch', 'burrow']) { // (a place of its own, 15-30 m out, named outright: the chooser is not under test here)
        if (!W.methods.has(id)) { tried.push(id + ': none on this level'); continue; }
        const sites = W.sites(id, fake, null).filter((s) => { const d = Math.hypot(s.x - pl.x, s.z - pl.z); return d > 15 && d < 30; });
        if (!sites.length) { tried.push(id + ': no place in range'); continue; }
        const s = sites[0], n0 = E.n; E.launch(group, { entry: id, site: { x: s.x, z: s.z, pt: s.pt } }); E.flush();
        const seq = E.seqs.find((q) => q.n > n0); (/** @type {any} */ (window)).__way = seq || { units: [], failed: 'nothing was launched' }; return { via: seq ? seq.id : 'none', want: id };
      }
      return { via: 'none', why: tried.join(', ') };
    }, GROUP);
    if (!other.want) console.log(`      ${tag}: no other way in on this level just now (${other.why || ''})`);
    else {
      let oworst = /** @type {string[]} */ ([]);
      for (let i = 0; i < 160; i++) { await step(4); const r = await page.evaluate((fin) => { const Win = /** @type {any} */ (window), b = window.__hp.app.battle, f = (0, eval)(fin), out = /** @type {string[]} */ ([]); for (const u of Win.__way.units) { const e = u.e; if (!e || !e.alive || !e.mech) continue; e.hp = e.maxHp; const bad = f(e.mech.root); if (bad.length) out.push(e.type + ': ' + bad[0]); } return { bad: out, done: Win.__way.units.every((u) => u.e) && !b.entries.seqs.includes(Win.__way) }; }, FINITE); if (r.bad.length && !oworst.length) oworst = r.bad; if (r.done && i > 10) break; }
      await step(60);
      const oe = await page.evaluate(() => (/** @type {any} */ (window)).__way.units.map((u) => { const e = u.e; if (!e) return { type: u.type, missing: true }; let gear = 0; if (e.mech) e.mech.root.traverse((o) => { if (o.userData.hpGear) gear++; }); return { type: e.type, alive: e.alive, via: e.entry && e.entry.id, stw: !!(e.mech && e.mech.stw && !e.mech.stwRelax), relax: e.mech ? e.mech.stwRelax : 0, gear, mul: e.unfoldMul || 0, y: +(e.y || 0).toFixed(2), mv: !!e.mv, way: !!e.wayT || window.__hp.app.battle.ways.acts.some((a) => a.e === e), un: !!e.untargetable }; }));
      const fail = await page.evaluate(() => (/** @type {any} */ (window)).__way.failed || '');
      const okOne = (e) => !e.missing && e.alive && e.via === other.want && !e.stw && !e.gear && !e.mul && !e.way && (e.mv || Math.abs(e.y) < 0.05) && !e.un; // (in the air only when it is in the middle of a move of its own: a heavy's leap)
      say(!oworst.length && oe.length === want && oe.every(okOne), `${tag}: ${oe.filter(okOne).length} of ${want} came in by ${other.want}${other.via !== other.want ? ' (the chooser gave ' + other.via + ')' : ''} and are standing, whole and unfolded${oe.every(okOne) && !oworst.length ? '' : ' — ' + (fail ? 'the way in failed (' + fail + '), ' : '') + JSON.stringify(oe.filter((e) => !okOne(e))).slice(0, 400) + (oworst.length ? ' | ' + oworst.slice(0, 2).join('; ') : '')}`);
    }
    const bad = errors.filter((e) => /NaN|pageerror|computeBoundingSphere/i.test(e));
    say(!bad.length, `${tag}: no NaN warnings or page errors${bad.length ? ' — ' + bad.slice(0, 2).join(' | ').slice(0, 260) : ''}`);
  } catch (e) { say(false, `${tag}: ${(e instanceof Error ? e.message : String(e)).slice(0, 240)}`); } finally { await close(); }
}

for (const theme of LAYERS) { await scene(theme); await scene(theme, { short: true }); }
await scene(LAYERS[LAYERS.length - 1], { skip: true });
await site.close();
if (failed) { console.log(`arrivals: ${failed} failed`); process.exit(1); }
console.log('arrivals ok');
