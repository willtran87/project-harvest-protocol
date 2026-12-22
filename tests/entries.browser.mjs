// @ts-check
// Nothing just exists: every hostile that becomes active has come in by an entry method (src/game/entries.js).
// Fails if any hostile is on the field without `e.entry`, if one appears before its announcement has run, if it becomes
// active on top of the player, if a method leaves a unit stuck or a prop out, or if the same special method runs twice in a row.
//   npm run build && node tests/entries.browser.mjs [--quick] [--dir=dist] [--layers=cozy,horror] [--mission=m1] [--seconds=30]
// No drawing is needed (the game is stepped, not rendered), so it runs on a software renderer.
import { open, serve } from './lib/headless.mjs';
import { ENTRY } from '../src/data/entries.js';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const site = await serve(arg('dir', 'dist'));
const QUICK = process.argv.includes('--quick'); // the fast suite's cut: one layer, the default method, one counterplay, a shorter mission
const LAYERS = arg('layers', QUICK ? 'cozy' : 'cozy,horror').split(','), MISSION = arg('mission', 'm1'), SECONDS = +arg('seconds', QUICK ? 15 : 30);
let failed = 0;
const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) failed++; };

// in the page: launch one group by one method at an open point, step until it has finished, and report what happened
/** @param {any} p */
const RUN = async ({ id, list, opts, shoot, clear }) => {
  const hp = window.__hp, b = hp.app.battle, E = b.entries, pl = b.player;
  const before = new Set(b.enemies), pings0 = (b.pings || []).length, n0 = E.n;
  const pts = E._points({ kind: 'ground' }, null).map((p) => ({ p, P: E.place(p.x, p.z, p) })).sort((a, q) => q.P.open - a.P.open + (q.P.seen ? 0.2 : 0) - (a.P.seen ? 0.2 : 0));
  const o = { ...opts }; if (id) { o.entry = id; if (pts[0]) o.site = { x: pts[0].p.x, z: pts[0].p.z }; }
  b.spawnGroup(list, o); E.flush();
  const seqs = E.seqs.filter((s) => s.n > n0), seq = seqs[0];
  /** @type {any} */
  const out = { id: seq ? seq.id : null, lead: seq ? seq.lead : 0, pings: (b.pings || []).length - pings0, units: seqs.reduce((n, s) => n + s.units.length, 0), first: null, minDist: 1e9, wrong: [], arrived: 0, t: 0, shot: false, open: pts[0] ? pts[0].P.open : 0, hurt: 0, at: [] }; // (at: where each arrival was when it became active)
  for (let k = 0; k < 400; k++) {
    hp.step(1 / 60, 3, false); out.t += 3 / 60;
    if (shoot) for (const t of E.targets) if (t.alive && out.t > 0.3) { t.takeDamage(1e5, {}); out.shot = true; }
    for (const e of b.enemies) {
      if (before.has(e)) continue; before.add(e);
      if (out.first === null) out.first = out.t;
      out.arrived++; out.at.push({ k: e.rtype || e.type, x: e.x, z: e.z, t: out.t }); const d = Math.hypot(e.x - pl.x, e.z - pl.z); if (d < out.minDist) out.minDist = d;
      if (!e.entry || (id && seq && seq.id === id && !seq.failed && !out.shot && e.entry.id !== id)) out.wrong.push((e.rtype || e.type) + ':' + (e.entry ? e.entry.id : 'NONE'));
      if (e.maxHp && e.hp < e.maxHp * 0.95) out.hurt++;
    }
    if (!E.seqs.some((s) => s.n > n0) && !b.pending.length && out.t > 1) break;
  }
  hp.step(1 / 60, 150, false); // unfolds finish
  out.left = E.seqs.length; out.pending = b.pending.length; out.targets = E.targets.length;
  out.props = b._sky ? b._sky.ships.filter((s) => s.busy || s.root.visible).length + b._sky.canopies.filter((c) => c.busy || c.o.visible).length : 0;
  out.stuck = b.enemies.filter((e) => e.alive && !before.has(e)).length + b.enemies.filter((e) => e.alive && (e.y || 0) > 0.5 && !(e.def && e.def.fly) && e.entry && e.entry.t > 0 && !(e.post && e.post.asleep)).length;
  if (clear !== false) for (const e of b.enemies) if (e.alive && !e.post && !e.isBoss && e.entry && e.entry.id !== 'berth') { e.alive = false; const r = e.mech ? e.mech.root : e.root; if (r) r.visible = false; }
  return out;
};

async function layer(theme) {
  const { page, errors, close } = await open(site.url);
  const ev = (fn, a) => page.evaluate(fn, a);
  try {
    await ev(async ({ theme, id }) => { const h = window.__hp; h.unlockAll(); h.theme(theme); await h.start(id); h.hold(true); }, { theme, id: MISSION });
    for (let n = 0; n < 60; n++) { const s = await ev(() => { const b = window.__hp.app.battle; window.__hp.step(1 / 60, 30, false); return b.state; }); if (s === 'play') break; }
    // --- garrisons are parked before the fight, and patrols are stamped
    const g0 = await ev(() => { const b = window.__hp.app.battle, D = b.director; b.player.hp = b.player.maxHp = 1e7; let n = 0, packed = 0, mech = 0, bad = []; for (const S of D.squads) for (const e of S.members) { n++; if (!e.entry) bad.push(e.rtype || e.type); if (S.kind === 'garrison' && e.mech) { mech++; if (e.mech.stw && e.mech.stw.legs === 1 && e.mech.stw.dorm) packed++; } } return { n, packed, mech, bad, state: b.state, has: !!b.entries, pads: b.drops.items.filter((q) => q.parked && q.pad && q.lampM).length }; });
    say(g0.has && g0.state === 'play' && !g0.bad.length && g0.packed === g0.mech && g0.pads === g0.mech, `${theme}: ${g0.n} posted hostiles all stamped; ${g0.packed} of ${g0.mech} garrison frames parked packed on a lit cradle (${g0.pads} cradles)${g0.bad.length ? '; unstamped: ' + g0.bad.join(',') : ''}`);
    // quiet field for the method runs: the director's own reinforcements off
    await ev(() => { const b = window.__hp.app.battle; b.director.reinforce = () => {}; b.director.intro = null; b.director.introQ = []; });
    // --- each method from above, forced: announced first, stamped, never on the player, nothing left out
    const CASES = [
      { id: 'pod', list: [['grunt', 3], ['sniper', 1]] }, { id: 'pod', list: [['heavy', 1], ['grunt', 1]], name: 'pod (heavy)' },
      { id: 'dropship', list: [['grunt', 3], ['sniper', 1]] }, { id: 'rappel', list: [['grunt', 2], ['sniper', 2]] },
      { id: 'chute', list: [['grunt', 2], ['flak', 1]] }, { id: 'shell', list: [['roller', 3], ['turret', 1]] }, { id: 'swoop', list: [['drone', 3]], kind: 'fly' },
    ];
    for (const c of QUICK ? CASES.slice(0, 1) : CASES) {
      const r = await ev(RUN, c), name = c.name || c.id;
      const lead = r.first !== null ? r.first : -1;
      say(r.id === c.id && r.arrived >= r.units && r.units > 0 && !r.wrong.length && lead >= Math.min(0.7, r.lead) - 0.06 && r.minDist >= ENTRY.clear - 0.5 && r.pings > 0 && !r.left && !r.pending && !r.props && !r.targets,
        `${theme}: ${name}: chose ${r.id}, ${r.arrived} of ${r.units} arrived, first at ${lead.toFixed(2)} s (announced ${r.lead.toFixed(2)} s), nearest ${r.minDist.toFixed(1)} from the player, ${r.pings} ping(s), wrong stamp [${r.wrong.join(',')}], left running ${r.left}, pending ${r.pending}, props out ${r.props}, open ${r.open.toFixed(2)}`);
    }
    // --- counterplay: the craft shot down in the air. Its load still arrives (nobody stuck or uncounted), hurt.
    for (const id of QUICK ? ['dropship'] : ['dropship', 'chute', 'rappel']) {
      const r = await ev(RUN, { id, list: [['grunt', 3]], shoot: true });
      say(r.id === id && r.shot && r.arrived === r.units && r.hurt > 0 && !r.left && !r.pending && !r.props, `${theme}: ${id} shot in the air: ${r.arrived} of ${r.units} still arrived, ${r.hurt} of them hurt, left running ${r.left}, pending ${r.pending}, props out ${r.props}`);
    }
    // --- variety: ordinary groups, the chooser's own pick. No special method twice running; more than one way in.
    // The pod is the staple: the variety rule only leans on it (entries.js _variety), so it is most picks (about 0.75-0.8 of
    // them in m1 from this spot, and a pod after a pod about 0.75 of the time): all pods over 9 groups is a fair draw (seen 1
    // in 10). So "more than one way in" is measured over the chooser itself, 80 more picks from the same state (each pick
    // goes into the history as a launch would put it), where all pods is about 0.8^80 < 1e-7 (0.85^80 = 2e-6 if the pod's
    // share were well above what is seen). The 9 groups that really come in are still checked for a special twice running.
    await ev(() => { const E = window.__hp.app.battle.entries, g0 = E._group; /** @type {any} */ (E)._g0 = g0; E._group = function (kind, units, opts) { const G = g0.call(this, kind, units, opts); if (!opts.entry && !opts.near) /** @type {any} */ (window).__hpGroup = G; return G; }; });
    const picks = [];
    for (let i = 0; i < (QUICK ? 3 : 9); i++) { const r = await ev(RUN, { id: null, list: [['grunt', 3], ['flak', 1]] }); picks.push(r.id); if (r.wrong.length || r.left || r.pending) say(false, `${theme}: chooser run ${i}: ${JSON.stringify(r)}`); }
    const draws = await ev((N) => {
      const E = window.__hp.app.battle.entries, G = /** @type {any} */ (window).__hpGroup; E._group = /** @type {any} */ (E)._g0;
      if (!G || !N) return [];
      const hist0 = E.hist.slice(), out = [];
      for (let i = 0; i < N; i++) { const p = E.choose(G, {}); out.push(p.m.id); E.hist.unshift(p.m.id); E.hist.length = Math.min(E.hist.length, 3); }
      E.hist.length = 0; E.hist.push(...hist0);
      return out;
    }, QUICK ? 0 : 80);
    const twiceIn = (a) => { let n = 0; for (let i = 1; i < a.length; i++) if (a[i] === a[i - 1] && a[i] !== 'pod') n++; return n; };
    const twice = twiceIn(picks), ways = new Set([...picks, ...draws]);
    const tally = {}; for (const d of draws) tally[d] = (tally[d] || 0) + 1;
    say(!twice && (QUICK || (draws.length === 80 && ways.size >= 2)), `${theme}: chooser over ${picks.length} groups: ${picks.join(' ')} (special method twice running: ${twice}); over ${draws.length} more picks ${JSON.stringify(tally)} (twice running: ${twiceIn(draws)})`);
    // --- a called group (opts.near) lands round its caller. Measured where each one arrived, not where it is once the whole
    // group is in: a projection walks straight at the player once cast, and the frames can follow on many seconds later (13 s
    // seen), by which time the projections have crossed most of the 18 to the player.
    const nr = await ev(async (RUNs) => { const b = window.__hp.app.battle, pl = b.player, p = b.world.freePoint(pl.x + 18, pl.z, 0, 4); const RUN = (0, eval)('(' + RUNs + ')'); const r = await RUN({ id: null, list: [['grunt', 2], ['holo', 2]], opts: { near: { x: p.x, z: p.z, radius: 2 } }, clear: false }); let far = 0; for (const a of r.at) far = Math.max(far, Math.hypot(a.x - p.x, a.z - p.z)); for (const e of b.enemies) if (e.alive && !e.post && !e.isBoss) e.alive = false; return { ...r, far }; }, RUN.toString());
    say(nr.arrived === 4 && !nr.wrong.length && nr.far < 17 && !nr.left, `${theme}: a called group of 4 (2 projections): ${nr.arrived} arrived within ${nr.far.toFixed(1)} of the caller by ${nr.id}, wrong stamp [${nr.wrong.join(',')}]`);
    // --- a sleeping garrison powers up: held and exposed while it unfolds, whole afterwards
    const wk = await ev(() => { const hp = window.__hp, b = hp.app.battle, D = b.director, S = D.squads.find((q) => q.kind === 'garrison' && q.asleep && q.members.some((e) => e.alive && e.mech)); if (!S) return null; const fp = b.world.freePoint(S.home.x, S.home.z, 18, 24); b.player.x = fp.x; b.player.z = fp.z; D.alert(S, true); hp.step(1 / 60, 8, false); const mid = S.members.filter((e) => e.alive && e.mech).map((e) => ({ mul: e.unfoldMul || 0, stw: !!e.mech.stw })); hp.step(1 / 60, 240, false); const end = S.members.filter((e) => e.alive && e.mech).map((e) => ({ mul: e.unfoldMul || 0, stw: !!e.mech.stw, y: e.y || 0 })); return { mid, end, asleep: S.asleep }; });
    say(!!wk && wk.mid.some((q) => q.mul > 1 && q.stw) && wk.end.every((q) => !q.mul && !q.stw && Math.abs(q.y) < 1e-3), `${theme}: a garrison woken: ${wk ? wk.mid.filter((q) => q.mul > 1).length : 0} of ${wk ? wk.mid.length : 0} exposed while unfolding, ${wk ? wk.end.filter((q) => !q.stw && !q.mul).length : 0} whole afterwards`);
    // --- the detector itself: a hostile pushed on to the roster with no entrance is counted
    const det = await ev(() => { const hp = window.__hp, b = hp.app.battle, E = b.entries, n0 = E.stats.none, src = b.enemies.find((e) => e.alive && e.mech && e.constructor); if (!src) return { skip: true }; const e = new src.constructor(b, 'grunt', b.player.x + 20, b.player.z, { noDrop: true }); b.enemies.push(e); hp.step(1 / 60, 40, false); const got = E.stats.none - n0; e.alive = false; if (e.mech) e.mech.root.visible = false; E.stats.none = n0; E.stats.noneTypes.length = 0; return { got }; });
    say(det.skip || det.got === 1, `${theme}: a hostile put on the field with no entrance is caught (${det.skip ? 'no frame to copy: skipped' : det.got + ' counted'})`);
    // --- the mission itself, director on: everything that becomes active over ${SECONDS} s has an entry method
    await page.evaluate(({ theme, id }) => window.__hp.start(id).then(() => window.__hp.hold(true)), { theme, id: MISSION });
    const live = await ev((seconds) => {
      const hp = window.__hp, b = hp.app.battle; b.player.hp = b.player.maxHp = 1e7;
      for (let n = 0; n < 80 && b.state !== 'play'; n++) hp.step(1 / 60, 30, false);
      const D = b.director; if (D.cfg) { D.phase = 'peak'; D.phT = 30; D.spT = 0; } D.alertAll(); // a busy field: posts awake, a peak on
      const bad = []; let seen = 0; const done = new Set();
      for (let k = 0; k < seconds * 4; k++) { hp.step(1 / 60, 15, false); if (D.cfg && k % 40 === 0) D.spT = 0; for (const e of b.enemies) { if (done.has(e) || !e.alive || (e.post && e.post.asleep)) continue; done.add(e); seen++; if (!e.entry || e.entry.id === 'none') bad.push(e.rtype || e.type); } }
      const E = b.entries;
      return { state: b.state, seen, bad, none: E.stats.none, noneTypes: E.stats.noneTypes, by: E.stats.by, launched: E.stats.launched, fallback: E.stats.fallback, onScreen: E.stats.sited ? +(E.stats.seen / E.stats.sited).toFixed(2) : null, t: +b.time.toFixed(0) };
    }, SECONDS);
    say(live.seen > 0 && !live.bad.length && !live.none, `${theme}: ${MISSION} played ${live.t} s with the director on: ${live.seen} hostiles became active, ${live.bad.length} without an entrance${live.bad.length ? ' (' + [...new Set(live.bad)].join(',') + ')' : ''}; by method ${JSON.stringify(live.by)}; ${live.launched} entrances, ${live.fallback} fell back, on screen ${live.onScreen}`);
    // --- the mission ends in the middle of an entrance: nothing left running, hidden or out
    const end = await ev(() => { const hp = window.__hp, b = hp.app.battle, E = b.entries; b.spawnGroup([['grunt', 3]], { entry: 'chute' }); b.spawnGroup([['grunt', 3]], { entry: 'dropship' }); E.flush(); hp.step(1 / 60, 50, false); const mid = E.seqs.length; hp.win(); hp.step(1 / 60, 120, false); return { mid, left: E.seqs.length, pending: b.pending.length, props: b._sky ? b._sky.ships.filter((s) => s.busy || s.root.visible).length + b._sky.canopies.filter((c) => c.busy || c.o.visible).length : 0, targets: E.targets.length, state: b.state }; });
    say(end.mid > 0 && !end.left && !end.pending && !end.props && !end.targets, `${theme}: mission won with ${end.mid} entrance(s) under way: ${end.left} left running, ${end.pending} pending, ${end.props} props out, ${end.targets} targets left (${end.state})`);
    const errs = [...new Set(errors)].filter((e) => !/GL_|WebGL|GPU stall|deprecat/i.test(e));
    say(!errs.length, `${theme}: no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ').slice(0, 700) : ''}`);
  } catch (e) { say(false, `${theme}: ${(e instanceof Error ? e.stack || e.message : String(e)).slice(0, 600)}`); } finally { await close(); }
}
// A boss fight: whatever ordinary group is still on its way in when the fight begins never lands (entries.js standDown,
// called by bosskit.js), and nothing ordinary arrives in the fight's first 25 s. m4 started at its boss; ordinary groups are
// sent in steadily until the boss is on the field, so some are on their way at that moment. (Not in --quick.)
async function bossHold(theme, mid) {
  const { page, errors, close } = await open(site.url);
  try {
    await page.evaluate(async ({ theme, mid }) => { const hp = window.__hp; hp.unlockAll(); hp.theme(theme); hp.app.atBoss = mid; await hp.start(mid); hp.hold(true); }, { theme, mid });
    const r = await page.evaluate(() => {
      const hp = window.__hp, b = hp.app.battle, E = b.entries, W = b.ways, pl = b.player; pl.maxHp = pl.hp = 1e7;
      const ordinary = (rec) => rec.unit && !(rec.opts && rec.opts.soft) && !rec.boss;
      const sd = { calls: 0, onWay: 0, cut: 0 }, sd0 = E.standDown.bind(E); E.standDown = (p) => { sd.calls++; sd.onWay += b.pending.filter(ordinary).length; const n = sd0(p); sd.cut += n; return n; };
      const hasKit = () => !!(b.bk && b.bk.list.some((K) => K.main && K.def.hold !== false));
      const fk = { units: [{ def: { radius: 0.95 }, swarm: false, type: 'grunt' }], n: 1, roles: { swarm: 0 }, opts: {} }, ids = ['pod', 'door', 'pod', 'lift', 'burrow', 'hatch', 'carrier'];
      for (let k = 0; k < 60 * 40 && !hasKit(); k++) {
        for (const e of b.enemies) if (e.alive && !e.isBoss && !e.isVehicle && e.entry && e.entry.id !== 'dormant' && e.entry.id !== 'patrol' && e.die && !(e.opts && e.opts.soft) && !e.wayT) { try { e.die(true); } catch (err) { e.alive = false; } } // (out of the way, so the frame budget lets the boss in)
        if (k > 120 && k % 30 === 0 && b.pending.filter(ordinary).length < 2) { const id = ids[(k / 30) % ids.length], s = id === 'pod' || !W ? null : W.sites(id, fk, null)[0]; if (id === 'pod' || s) E.launch([['grunt', 1]], s ? { entry: id, site: { x: s.x, z: s.z, pt: s.pt } } : { entry: 'pod' }); }
        hp.step(1 / 60, 1, false);
      }
      if (!hasKit()) return /** @type {any} */ ({ kit: false });
      const t0 = b.time, seen = new Set(b.enemies), late = [];
      for (let k = 0; k < 60 * 25; k++) { hp.step(1 / 60, 1, false); for (const e of b.enemies) if (!seen.has(e)) { seen.add(e); late.push(e); } }
      const ord = late.filter((e) => !e.isBoss && e.entry && e.entry.t >= t0 && !(e.opts && e.opts.soft) && !e.soft && !e.called && !['dormant', 'patrol', 'nest', 'swoop'].includes(e.entry.id)).map((e) => e.type + ' by ' + e.entry.id);
      return { kit: true, ...sd, ord, left: b.pending.filter(ordinary).length, none: E.stats.none };
    });
    say(r.kit && r.calls === 1 && r.onWay > 0 && r.cut === r.onWay && !r.ord.length && !r.left && !r.none, `${theme} ${mid}: the boss fight began with ${r.onWay} ordinary hostile(s) on their way in, ${r.cut} stood down (${r.calls} call); ordinary arrivals in its first 25 s: ${r.ord ? r.ord.length : '?'}${r.ord && r.ord.length ? ' (' + r.ord.join(', ') + ')' : ''}; left waiting ${r.left}`);
    const errs = errors.filter((e) => !/favicon/.test(String(e)));
    say(!errs.length, `${theme} ${mid} boss hold: no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ').slice(0, 500) : ''}`);
  } catch (e) { say(false, `${theme} ${mid} boss hold: ${(e instanceof Error ? e.stack || e.message : String(e)).slice(0, 400)}`); } finally { await close(); }
}
for (const th of LAYERS) await layer(th);
if (!QUICK) for (const th of LAYERS) await bossHold(th, arg('boss', 'm4'));
await site.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nentries: every hostile came in by an entry method');
process.exit(failed ? 1 : 0);
