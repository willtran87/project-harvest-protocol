// The ways in by vehicle, by the level and by each layer's own means (src/game/entries-kit.js, entries-veh/-level/-story.js).
// For every such method the level has a place for: one group is sent in by it, and the test fails unless every hostile of
// the group arrived stamped with that method, nothing was left waiting, hidden, in the air, underground, untargetable or
// outside the level, and every pooled prop went back. Then the counterplay: a doorway stood in, a lift and a hatch stood on,
// a mound, a stall, a cake, a fabricator and a tap broken, a signaller and each transport stopped, a mission ended part-way.
//   npm run build && node tests/entry-ways.browser.mjs [--dir=dist] [--missions=m3,m8] [--layers=cozy,horror] [--ids=door,lift]
// No drawing is needed (the game is stepped, not rendered), so it runs on a software renderer. About six minutes.
import { open, serve } from './lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const site = await serve(arg('dir', 'dist'));
const MISSIONS = arg('missions', 'm3,m8').split(','), LAYERS = arg('layers', 'cozy,horror').split(','), IDS = arg('ids', '').split(',').filter(Boolean);
const ALL = ['door', 'lift', 'burrow', 'hatch', 'breach', 'climb', 'pad', 'gate', 'roof', 'disguise', 'cake', 'fabricator', 'barrel', 'trunk', 'tap', 'remains', 'flare', 'carrier', 'van', 'boat', 'float', 'gondola', 'trolley', 'rider', 'peel', 'tram'];
const COUNTER = [['door', 'block'], ['lift', 'stand'], ['hatch', 'stand'], ['burrow', 'break'], ['disguise', 'break'], ['cake', 'break'], ['fabricator', 'break'], ['tap', 'break'], ['flare', 'kill'], ['carrier', 'kill'], ['van', 'kill'], ['gondola', 'kill'], ['boat', 'kill'], ['rider', 'kill'], ['trolley', 'weak'], ['breach', 'stand'], ['door', 'win']];
let failed = 0, ran = 0;
const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) failed++; };

// in the page: send one group in by one method at one of its own places, optionally interfere, step until it is over
const RUN = ({ id, what }) => {
  const hp = window.__hp, b = hp.app.battle, W = b.ways, E = b.entries, pl = b.player;
  if (!W || !W.methods.has(id)) return { skip: 'the level has no place for it' };
  if (b.state !== 'play') return { skip: 'mission over' };
  pl.maxHp = 1e7; pl.hp = 1e7;
  if (b.director) b.director.reinforce = () => {}; // the mission's own groups stay out of the way
  for (const e of b.enemies) if (e.alive && !e.isBoss && !(e.post && e.post.asleep) && !e.isVehicle && e.die) { try { e.die(true); } catch (err) { e.alive = false; } }
  for (const v of b.hveh ? b.hveh.list : []) if (v.alive) v.leave();
  hp.step(1 / 60, 30, false);
  const n = /^(trolley|rider|disguise|remains)$/.test(id) ? 2 : 3;
  const fake = { units: [{ def: { radius: 0.95 }, swarm: false, type: 'grunt' }, { def: { radius: 0.95 }, swarm: false, type: 'grunt' }], n: 2, roles: { swarm: 0 }, opts: {} };
  // what the method needs to exist
  let sig = null;
  if (id === 'flare') { const p = b.world.freePoint(pl.x, pl.z, 17, 20); b.spawnGroup([['grunt', 1]], { entry: 'pod', site: { x: p.x, z: p.z } }); const had = new Set(b.enemies); for (let k = 0; k < 600 && !sig; k++) { hp.step(1 / 60, 1, false); sig = b.enemies.find((e) => !had.has(e) && e.alive && e.state === 'fight' && !(e.stunT > 0)) || null; } if (sig) { const q = b.world.freePoint(pl.x, pl.z, 18, 21); sig.x = q.x; sig.z = q.z; } }
  if (id === 'tram') { const S = b.zones && b.zones.tramSvc; if (S && !S.tram) S.wait = 0; for (let k = 0; k < 2400 && !(S && S.tram && S.tram.stopT > 1.5); k++) { hp.step(1 / 60, 1, false); if (S && S.tram && !S.tram.willStop) S.tram.willStop = true; } }
  if (id === 'remains' && b.remains && !b.remains.list.length) { const p = b.world.freePoint(pl.x, pl.z, 15, 20); try { b.remains.addHeap({ x: p.x, z: p.z, r: 1.5, wires: 4 }); } catch (e) { /* none to be had */ } }
  let sites = []; for (let k = 0; k < 6 && !sites.length; k++) { sites = W.sites(id, fake, id === 'tram' ? { x: pl.x, z: pl.z, radius: 0 } : null); if (!sites.length) hp.step(1 / 60, 20, false); }
  if (!sites.length) return { skip: 'no place for it just now' };
  sites.sort((a, q) => Math.abs(Math.hypot(a.x - pl.x, a.z - pl.z) - 20) - Math.abs(Math.hypot(q.x - pl.x, q.z - pl.z) - 20));
  const s = sites[0], pt = s.pt, n0 = E.n, den0 = E.stats.denied, fb0 = E.stats.fallback, hp0 = pl.hp, home = { x: pl.x, z: pl.z };
  const free0 = [...W.pools.values()].reduce((k, p) => k + p.free.length, 0), all0 = [...W.pools.values()].reduce((k, p) => k + p.all.filter((o) => o.parent).length, 0);
  E.launch([['grunt', n]], { entry: id, site: { x: s.x, z: s.z, pt }, soft: true }); if (E.flush) E.flush(); // (the choice is made over a few frames in play: here, at once. soft: if the mission's boss fight starts part-way, these are not stood down or held by it: entries.js standDown, battle.js)
  const seq = E.seqs.find((q) => q.n > n0); if (!seq || seq.id !== id) return { skip: 'the chooser declined (' + (seq && seq.id) + ')' };
  const run = seq.data.run, others = () => W.runs.reduce((k, r) => k + (r === run ? 0 : Object.values(r.props).filter(Boolean).length), 0), oth0 = others(), mine = new Set(), out = { n: seq.units.length, lead: +(+seq.lead).toFixed(2), first: null, arrived: 0, wrong: [], early: 0, hurt: 0, stunned: 0, did: !what, t: 0 };
  const note = () => { for (const u of seq.units) { const e = u.e; if (!e || mine.has(e)) continue; mine.add(e); if (out.first === null) out.first = +out.t.toFixed(2); out.arrived++; if (!e.entry || (e.entry.id !== id && !seq.failed)) out.wrong.push(e.entry ? e.entry.id : 'NONE'); if (out.t < seq.lead - 0.05) out.early++; } for (const e of mine) { if (e.hp < e.maxHp * 0.95) e._wHurt = 1; if (e.stunT > 1) e._wStun = 1; } };
  const dmg0 = b.damage; out.plHit = 0; b.damage = function (t, d, info) { if (t === pl && info && info.kind === 'ram') out.plHit++; return dmg0.call(this, t, d, info); }; // (the hit itself: the player's own defences may take all of it)
  const src = () => run.ob || (pt.F && pt.F.ob) || (pt.tap && pt.tap.ob);
  for (let k = 0; k < 2700; k++) {
    hp.step(1 / 60, 1, false); out.t += 1 / 60;
    if (!what) for (const v of [run.v, ...(run.bikes || []).map((q) => q.v)]) if (v && v.alive) v.hp = v.maxHp; // (a plain run: the wingmate or a stray shot may not stop the transport)
    if (!out.did && out.t > Math.min(1.0, run.T.tell * 0.6)) {
      if (what === 'block') { pl.x = pt.x + pt.nx * 0.8; pl.z = pt.z + pt.nz * 0.8; out.did = true; }
      else if (what === 'stand') { pl.x = id === 'breach' ? pt.x + pt.nx * 3 : pt.mx ?? pt.x; pl.z = id === 'breach' ? pt.z + pt.nz * 3 : pt.mz ?? pt.z; out.did = true; }
      else if (what === 'break') { const o = src(); if (o && o.alive) { b.damageObstacle(o, 1e5); out.did = true; } }
      else if (what === 'kill') { if (id === 'flare') { pt.e.takeDamage(1e6, {}); out.did = true; } else if (run.bikes) { for (const q of run.bikes) q.v.takeDamage(1e6, {}); out.did = true; } else if (run.v && run.v.alive) { run.v.takeDamage(1e6, {}); out.did = true; } }
      else if (what === 'weak') { if (run.v && run.v.alive) { run.v.hp = run.v.maxHp * 0.3; out.did = true; } }
      else if (what === 'win') { out.did = true; hp.win(); }
    }
    if (out.did && (what === 'block' || what === 'stand') && run.stage === 'tell') { pl.vx = pl.vz = 0; if (out.at) { pl.x = out.at.x; pl.z = out.at.z; } else out.at = { x: pl.x, z: pl.z }; } // (held there: a knock from the fight may not move it off)
    note();
    if (!E.seqs.some((q) => q.n > n0) && out.t > 1.5 && !b.pending.some((r) => seq.units.some((u) => u.rec === r))) break;
  }
  for (let k = 0; k < 300; k++) { hp.step(1 / 60, 1, false); note(); }
  b.damage = dmg0;
  for (const e of mine) { if (e._wHurt) out.hurt++; if (e._wStun) out.stunned++; }
  out.t = +out.t.toFixed(1); out.failed = seq.failed || ''; out.states = seq.units.map((u) => u.state).join(',');
  out.runs = W.runs.filter((r) => r === run).length; out.acts = W.acts.filter((a) => a.run === run).length; out.waiting = seq.units.filter((u) => b.pending.includes(u.rec)).length;
  out.props = (free0 - [...W.pools.values()].reduce((k, p) => k + p.free.length, 0)) - (all0 - [...W.pools.values()].reduce((k, p) => k + p.all.filter((o) => o.parent).length, 0)) - (others() - oth0); // (a mound that was blown apart is gone for good: not a prop left out; a prop another run has out now, e.g. a mini-boss's door for its recruits, is not this one's)
  out.stuck = [...mine].filter((e) => e.alive && (Math.abs(e.y || 0) > 0.3 || e.untargetable || e.unfoldMul > 1 || !b.world.inside(e.x, e.z))).length;
  out.denied = E.stats.denied - den0; out.fallback = E.stats.fallback - fb0; out.plHurt = Math.round(hp0 - pl.hp); out.state = b.state;
  pl.x = home.x; pl.z = home.z; if (sig && sig.alive && sig.die) { try { sig.die(true); } catch (e) { sig.alive = false; } }
  return out;
};

// Every mission in one tab, back to the hangar between them, as a player plays several in one sitting (a battle that the
// page kept hold of after it ended would show here as a crash or a fault; tests/perf covers the numbers).
const { page, errors, close } = await open(site.url);
for (const layer of LAYERS) for (const mid of MISSIONS) {
  const e0 = errors.length;
  try {
    await page.evaluate(async ({ layer, mid }) => { const hp = window.__hp; hp.unlockAll(); hp.theme(layer); await hp.start(mid); hp.hold(true); hp.step(1 / 60, 240, false); }, { layer, mid });
    const info = await page.evaluate(() => { const W = window.__hp.app.battle.ways; return W ? { methods: [...W.methods.keys()], skipped: W.stats.skipped, ms: W.stats.setupMs, fixtures: W.fixtures.length } : null; });
    say(!!info, `${mid} ${layer}: the battle has its ways in` + (info ? ` (${info.methods.length} methods, ${info.fixtures} fixtures, set up in ${info.ms} ms; no place here for: ${Object.keys(info.skipped).join(', ') || 'none'})` : ''));
    if (!info) continue;
    say(info.ms < 1500, `${mid} ${layer}: set-up behind the loading screen took ${info.ms} ms (under 1500)`);
    for (const id of (IDS.length ? IDS : ALL)) {
      const r = await page.evaluate(RUN, { id });
      if (r.skip) { console.log(`      ${mid} ${layer} ${id}: ${r.skip}`); continue; }
      ran++;
      const ok = r.arrived === r.n && !r.wrong.length && !r.early && !r.runs && !r.acts && !r.waiting && !r.stuck && r.props <= 0 && !r.failed;
      say(ok, `${mid} ${layer} ${id}: ${r.arrived} of ${r.n} in by it, first at ${r.first}s after a ${r.lead}s lead, over in ${r.t}s` + (ok ? '' : ' ' + JSON.stringify(r)));
    }
    if (layer === LAYERS[LAYERS.length - 1] || arg('counter', '') === 'all') for (const [id, what] of COUNTER) { // (the last one ends the mission)
      if (IDS.length && !IDS.includes(id)) continue;
      const r = await page.evaluate(RUN, { id, what });
      if (r.skip) { console.log(`      ${mid} ${layer} ${id} / ${what}: ${r.skip}`); continue; }
      const want = { block: 'another way', stand: id === 'breach' ? 'a marked hit' : 'another way', break: /^(disguise|cake)$/.test(id) ? 'spilled' : 'denied', kill: 'denied', weak: 'shaken', win: 'over' }[what];
      let ok = r.did, why = r.did ? '' : 'the interference never happened; ';
      if (want === 'another way' && !(r.fallback > 0 && r.arrived === r.n)) { ok = false; why += 'the group should have come another way; '; }
      if (want === 'denied' && !(r.denied > 0 && r.arrived < r.n)) { ok = false; why += 'some should never have arrived; '; }
      if (want === 'spilled' && !(r.arrived === r.n && (r.hurt > 0 || r.stunned > 0))) { ok = false; why += 'they should have spilled out hurt; '; }
      if (want === 'shaken' && !((r.arrived === r.n && r.stunned > 0) || (r.denied > 0 && r.arrived < r.n))) { ok = false; why += 'they should have come out stunned (or, if the wingmate finished the cart off, not at all); '; }
      if (want === 'a marked hit' && !((r.plHurt > 0 || r.plHit > 0) && r.arrived === r.n)) { ok = false; why += 'the player, standing in the marked lane, should have taken the burst; '; } // (the group then sets about the player too, so the total is not bounded here)
      if (r.runs || r.acts || r.waiting || r.stuck || r.props > 0) { ok = false; why += 'something was left over; '; }
      say(ok, `${mid} ${layer} ${id} / ${what}: ${want} (${r.arrived} of ${r.n} arrived, ${r.denied} denied, ${r.fallback ? 'fell back to the drop' : 'no fall-back'})` + (ok ? '' : ' ' + why + JSON.stringify(r)));
    }
    const errs = errors.slice(e0).filter((e) => !/favicon/.test(String(e)));
    say(!errs.length, `${mid} ${layer}: no errors or faults` + (errs.length ? ': ' + errs.slice(0, 5).map((e) => String(e).slice(0, 240)).join(' | ') : ''));
  } catch (e) { say(false, `${mid} ${layer}: ` + String((e && e.stack) || e).slice(0, 500)); }
}
await close();
await site.close();
say(ran >= 20, `${ran} method runs were made (at least 20 expected over these missions and layers)`);
console.log(failed ? `\n${failed} failed` : '\nentry ways: all passed');
process.exit(failed ? 1 : 0);
