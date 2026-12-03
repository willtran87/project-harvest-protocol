// @ts-check
// Bystanders get out of a fight (src/game/bystanders.js): stepped, headless, no fixed waits.
// On each mission and layer the player stands near a group of the market's small lives; three hostiles are set down on the far
// side of the group and come at the player through it. It fails if, 3 s after they appear, anyone who is not tucked away
// (indoors, off the level, up in the air, under something) stands within 10 m of an awake hostile; if nobody reacted at all;
// or if, once the hostiles are gone, everyone is not back home after a calm spell. In the war layer the villagers are the
// sleepers' pods: it fails unless the pods near the fight react (amber light) without leaving their stands, and are calm and
// exactly in place afterwards (the war layer's critters are checked like the market's). It also reports the cost.
//   npm run build && node tests/bystanders.browser.mjs [--missions=m1] [--layers=cozy,horror] [--shots=<folder>]
// HP_DIST=<folder> tests a build made outside ./dist.
import { open, serve } from './lib/headless.mjs';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2), arg = (k, d) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const MISSIONS = arg('missions', 'm1').split(','), LAYERS = arg('layers', 'cozy,horror').split(','), SHOTS = arg('shots', null);
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const HELP = () => {
  const hp = window.__hp, app = hp.app, S = (window.__by = /** @type {any} */ ({}));
  S.prep = async (id, th) => {
    hp.theme(th); await hp.start(id, { warm: false }); hp.hold(true);
    const b = app.battle, p = b.player; for (let i = 0; i < 600 && b.state !== 'play'; i++) hp.step(1 / 60, 1, false); b.state = 'play'; hp.step(1 / 60, 10, false); p.control = true; p.y = 0;
    if (b.allies) { for (const a of b.allies.list) a.leave(false); b.allies.list.length = 0; b.allies.join = () => null; b.allies.summon = () => {}; }
    for (const e of b.enemies) if (e.mech && e.constructor && e.constructor.name !== 'Object') { S.Enemy = e.constructor; break; }
    for (const e of b.enemies) { e.alive = false; const r = e.mech ? e.mech.root : e.root; if (r) r.visible = false; }
    if (b.director) { b.director.reinforce = () => {}; b.director.squads.length = 0; b.director.intro = null; b.director.introQ = []; b.director.update = () => {}; }
    if (b.swarm && b.swarm.nests) b.swarm.nests.length = 0; if (b.swarm) b.swarm.horde = () => {};
    if (b.zones) { b.zones.pads.length = 0; b.zones.hazT = 1e9; b.zones.pending.length = 0; }
    if (b.content) { b.content.event = null; for (const n of b.content.neutrals) if (n.dispose) n.dispose(); b.content.neutrals.length = 0; }
    b.pending.length = 0; b.obj = Object.assign(b.obj || {}, { waves: [], wave: 99 }); b._win = () => {}; b._lose = () => {}; b.spawnGroup = () => {}; // (only the hostiles this check sets down)
    if (b.tactics) { b.tactics.minis.length = 0; b.tactics.miniMade = true; }
    const run = b.cozy && b.cozy.run; if (!run || !S.Enemy) return { err: !run ? 'no bystanders' : 'no hostile to copy' };
    hp.step(1 / 60, 60, false);
    // the folk group with the most open ground round it, and a spot for the player 13 m from it
    const W = b.world; let best = null, bs = -1;
    for (const it of b.cozy.items) { if (it.s.kind !== 'folk' || it.s.queue) continue; let open = 0; for (let k = 0; k < 12; k++) { const a = k * 0.5236; for (let r = 4; r <= 20; r += 4) if (W.inside(it.s.x + Math.sin(a) * r, it.s.z + Math.cos(a) * r)) open++; } if (open > bs) { bs = open; best = it; } }
    if (!best) return { err: 'no folk group' };
    S.g = best.s; let px = 0, pz = 0, pa = 0;
    for (let k = 0; k < 16; k++) { const a = k * 0.3927, x = S.g.x + Math.sin(a) * 13, z = S.g.z + Math.cos(a) * 13; if (W.inside(x, z) && W.los(S.g.x, S.g.z, x, z)) { px = x; pz = z; pa = a; break; } }
    if (!px && !pz) { px = S.g.x + 13; pz = S.g.z; }
    S.px = p.x = px; S.pz = p.z = pz; S.pa = pa; b.cam.set(px, 0, pz);
    return { n: run.list.length, group: [+S.g.x.toFixed(1), +S.g.z.toFixed(1)] };
  };
  S.step = (sec, draw = false) => {
    const b = app.battle, p = b.player, n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) { p.hp = p.maxHp; p.alive = true; p.x = S.px; p.z = S.pz; p.vx = p.vz = 0; p.leap = null; /* (the frame stays put: no leap landing among them) */ hp.step(1 / 60, 1, false); if (b.state !== 'play') b.state = 'play'; }
    if (draw) hp.step(0, 1, true);
  };
  // three grunts 9 m past the group, on the far side from the player
  S.spawn = () => {
    const b = app.battle, W = b.world, a = S.pa + Math.PI; S.foes = [];
    for (let k = 0; k < 3; k++) { let x = S.g.x + Math.sin(a + (k - 1) * 0.5) * 9, z = S.g.z + Math.cos(a + (k - 1) * 0.5) * 9; if (!W.inside(x, z)) { const q = W.freePoint(S.g.x, S.g.z, 6, 11); x = q.x; z = q.z; } const e = new S.Enemy(b, 'grunt', x, z, { plain: true, noMod: true, noDrop: true }); b.enemies.push(e); S.foes.push(e); }
    b.refreshTargets && b.refreshTargets();
  };
  // who stands within `r` m of an awake hostile without being tucked away
  S.exposed = (r = 10) => { const b = app.battle, out = []; for (const q of b.cozy.run.report()) { if (q.hidden || q.pod) continue; /* (a pod is a sleeper: it never moves) */ for (const e of b.enemies) if (e.alive && Math.hypot(e.x - q.x, e.z - q.z) < r) { out.push(`${q.kind}:${q.st}/${q.hide} ${Math.hypot(e.x - q.x, e.z - q.z).toFixed(1)}m`); break; } } return out; };
  // war layer: the pods. Where each stands at the start (S.podsAt), and how far any has strayed from it since; which are alarmed
  S.podsAt = () => { S.pod0 = app.battle.cozy.run.report().filter((q) => q.pod).map((q) => [q.lx, q.lz]); return S.pod0.length; };
  S.podMoved = () => { let m = 0; app.battle.cozy.run.report().filter((q) => q.pod).forEach((q, i) => { m = Math.max(m, Math.hypot(q.lx - S.pod0[i][0], q.lz - S.pod0[i][1])); }); return +m.toFixed(3); };
  S.podAlarm = () => { const r = app.battle.cozy.run.report().filter((q) => q.pod); return { alarmed: r.filter((q) => q.st !== 'home').length, amber: r.filter((q) => q.amber).length, near: r.filter((q) => S.foes && S.foes.some((e) => Math.hypot(e.x - q.x, e.z - q.z) < 25)).length, of: r.length }; };
  S.states = () => { const c = {}; for (const q of app.battle.cozy.run.report()) { const k = q.st + (q.hide && q.st !== 'home' ? '/' + q.hide : ''); c[k] = (c[k] || 0) + 1; } return c; };
  S.clearFoes = () => { const b = app.battle; for (const e of b.enemies) if (e.alive) { e.alive = false; const r = e.mech ? e.mech.root : e.root; if (r) r.visible = false; } b.enemies.length = 0; if (b.zones) { b.zones.hazT = 1e9; b.zones.pending.length = 0; } };
  S.until = (pred, max) => { let t = 0; while (t < max && !pred()) { S.step(0.5); t += 0.5; } return pred() ? t : -1; };
  // the cost of the bystanders' own update, per frame, while they run
  S.time = () => { const run = app.battle.cozy.run, f = run.update; S.cost = { n: 0, ms: 0, worst: 0 }; run.update = function (dt) { const t0 = performance.now(); f.call(this, dt); const d = performance.now() - t0; S.cost.n++; S.cost.ms += d; if (d > S.cost.worst) S.cost.worst = d; }; };
};

const VW = 1280, VH = 720;
const site = await serve('dist');
let failed = 0;
const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) failed++; };
for (const id of MISSIONS) for (const th of LAYERS) {
  const tag = `${id}/${th}`, { page, errors, close } = await open(site.url, { width: VW, height: VH });
  try {
    await page.evaluate(`(${HELP.toString()})()`);
    const ev = (fn, a) => page.evaluate(fn, a);
    const shot = async (name) => { // a crop round the group's home, drawn
      if (!SHOTS) return;
      const c = await ev(() => { __by.step(0, true); const cam = __hp.app.px.camera, v = new cam.position.constructor(__by.g.x, 1, __by.g.z).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
      const w = 760, h = 440; await page.screenshot({ path: `${SHOTS}/${id}-${th}-${name}.png`, clip: { x: Math.max(0, Math.min(VW - w, Math.round(c[0] - w / 2))), y: Math.max(0, Math.min(VH - h, Math.round(c[1] - h / 2))), width: w, height: h } });
    };
    const P = await ev(([id, th]) => __by.prep(id, th), [id, th]);
    if (P.err) { say(false, `${tag}: ${P.err}`); continue; }
    const pods = await ev(() => __by.podsAt()), war = th === 'horror';
    say(war ? pods > 0 : pods === 0, `${tag}: ${war ? 'the villagers are pods in the war layer' : 'no pods in the market'} (${pods})`);
    await shot('0-before');
    await ev(() => { __by.time(); __by.spawn(); });
    await ev(() => __by.step(0.5)); await shot('1-starts');
    const s05 = await ev(() => __by.states());
    await ev(() => __by.step(1.5)); await shot('2-at2s');
    if (war) { const A = await ev(() => __by.podAlarm()); say(A.alarmed > 0 && A.amber > 0 && A.alarmed >= A.near, `${tag}: pods near the fight react in place (${JSON.stringify(A)})`); }
    await ev(() => __by.step(1));
    const ex3 = await ev(() => __by.exposed(10)), s3 = await ev(() => __by.states());
    await ev(() => __by.step(2)); await shot('3-at5s');
    if (war) { const mv = await ev(() => __by.podMoved()); say(mv < 0.08, `${tag}: pods stay on their stands during the fight (furthest shake ${mv} m)`); }
    const reacted = await ev(() => __hp.app.battle.cozy.run.stats.startled);
    say(reacted > 0, `${tag}: bystanders reacted (${reacted} startled; at 0.5 s ${JSON.stringify(s05)})`);
    say(ex3.length === 0, `${tag}: 3 s in, nobody out in the open within 10 m of a hostile (${ex3.length ? ex3.join(', ') : JSON.stringify(s3)})`);
    const cost = await ev(() => { const c = __by.cost, r = __hp.app.battle.cozy.run; return { frames: c.n, avg: +(c.ms / Math.max(1, c.n)).toFixed(3), worst: +c.worst.toFixed(2), pass: +(r.stats.ms / Math.max(1, r.stats.passes)).toFixed(3), passWorst: +r.stats.worst.toFixed(2), n: r.list.length }; });
    console.log(`      ${tag}: ${cost.n} bystanders; update ${cost.avg} ms a frame on average, worst ${cost.worst} ms; decision pass ${cost.pass} ms on average, worst ${cost.passWorst} ms`);
    // the fight moves on
    await ev(() => __by.clearFoes());
    const back = await ev(() => __by.until(() => __hp.app.battle.cozy.run.report().every((q) => q.st === 'home'), 120));
    await ev(() => __by.step(0.1)); await shot('4-after');
    say(back >= 0, `${tag}: everyone home after the calm (${back >= 0 ? back + ' s' : JSON.stringify(await ev(() => { const r = __hp.app.battle.cozy.run, p = __hp.app.battle.player; return { states: __by.states(), stuck: r.list.filter((a) => a.st !== 'home').map((a) => [a.kind, a.st, a.hide, +a.calm.toFixed(1), +a.x.toFixed(1), +a.z.toFixed(1), +Math.hypot(a.x - p.x, a.z - p.z).toFixed(1)]), dangers: r.dangers().slice(0, 8) }; }))})`);
    if (war) { const A = await ev(() => __by.podAlarm()), mv = await ev(() => __by.podMoved()); say(A.amber === 0 && mv < 0.001, `${tag}: pods calm and exactly where they were afterwards (${A.amber} amber, moved ${mv} m)`); }
    const errs = errors.filter((e) => !/favicon|GPU stall|WebGL|deprecated/i.test(e));
    say(errs.length === 0, `${tag}: no page errors${errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''}`);
  } catch (e) { say(false, `${tag}: ${(e instanceof Error ? e.message : String(e)).slice(0, 400)}`); } finally { await close(); }
}
await site.close();
console.log(failed ? `bystanders: ${failed} failed` : 'bystanders: all passed');
process.exit(failed ? 1 : 0);
