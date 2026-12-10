// @ts-check
// The Giraffe fight (m5) from first call to Meltdown, on a held clock, checked at every step against the holo rules in
// docs/HOLOS.md: holos alive and on their way never pass the ceiling; the ceiling never passes the holo frames the pool holds;
// no frame is built on the spot during play; every hostile that arrives has an entrance; and both forced rings (Berserk at
// 50% hull, Meltdown at 25%) land whole and on their telegraphs. The awkward cases are set up on purpose: the field full of
// holos before each ring, holos still on their way in at the Berserk flash, an ordinary group with holos (as a surge brings:
// the Giraffe's fight does not hold them back), and another kind asking the pool to evict idle frames.
//   npm run build && node tests/holo-timeline.browser.mjs [--layers=cozy,horror] [--dir=dist]
// No drawing is needed (the game is stepped, not rendered), so it runs on a software renderer.
import { open, serve } from './lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const site = await serve(arg('dir', process.env.HP_DIST || 'dist'));
const LAYERS = arg('layers', 'cozy,horror').split(',');
let failed = 0;
const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) failed++; };

// in the page: the whole fight, stepped
const FIGHT = () => {
  const hp = /** @type {any} */ (window).__hp, b = hp.app.battle, F = b.frames, pl = b.player;
  pl.maxHp = pl.hp = 1e9;
  const kitK = () => b.bk && b.bk.list.find((q) => q.main);
  for (let i = 0; i < 60 * 40 && !(kitK() && kitK().fightT > 0); i++) { hp.step(1 / 60, 1, false); pl.hp = pl.maxHp; } // the intro, the drop and the unpacking
  const K = kitK(), Bo = K && K.b;
  const out = { kit: !!K, breaks: /** @type {string[]} */ ([]), maxHolo: 0, minHeld: 1e9, ceiling: 14, late0: F ? F.stats.late : 0, late: 0, noEntry: /** @type {string[]} */ ([]), rings: /** @type {any[]} */ ([]), phases: /** @type {number[]} */ ([]), heldAfterEvict: 0, heldBeforeEvict: 0, surge: 0, queuedAtFlash: 0, steps: 0 };
  if (!K || !F) return out;
  // bossFight (bosskit.js): the rule that holds ordinary arrivals back. The Giraffe's data says `hold: false` (surges carry on over
  // its fight), so on m5 it is false and every queued holo counts; it is copied here so the count is the game's own.
  const fight = () => b.bk.list.some((q) => q.main && q.def.hold !== false && q.b.alive && q.b.hp > 0 && q.fightT > 0);
  const begun = () => K.fightT > 0 && Bo.alive;
  const comes = (s) => !fight() || !!(s.pod || s.via || s.pre || s.boss || (s.opts && s.opts.soft));
  const isHolo = (e) => e.alive && e.def && e.def.holo;
  const seen = new Set(b.enemies), rings = new Map(); // ring record -> { due, ring, at }
  let ringN = 0;
  const brk = (what) => { if (out.breaks.length < 12) out.breaks.push(`${b.time.toFixed(2)} s ${what}`); };
  const check = () => {
    out.steps++;
    let n = 0; for (const e of b.enemies) if (isHolo(e)) n++;
    for (const s of b.pending) if (s.type === 'holo' && comes(s)) n++;
    const held = F.held('holo');
    out.maxHolo = Math.max(out.maxHolo, n); out.minHeld = Math.min(out.minHeld, held);
    if (n > out.ceiling) brk(`${n} holos alive and on their way (ceiling ${out.ceiling})`);
    if (held < out.ceiling) brk(`the pool holds ${held} holo frames, under the ceiling ${out.ceiling}`);
    if (F.stats.late > out.late0 + out.late) { out.late = F.stats.late - out.late0; brk(`a frame was built on the spot (${out.late} so far)`); }
    for (const e of b.enemies) if (!seen.has(e)) { seen.add(e); if (!e.isBoss && !e._squeeze && (!e.entry || e.entry.id === 'none')) out.noEntry.push((e.rtype || e.type || '?') + '@' + b.time.toFixed(1)); }
  };
  const step = (sec) => { for (let i = 0, N = Math.round(sec * 60); i < N; i++) { hp.step(1 / 60, 1, false); pl.hp = pl.maxHp; check(); } };
  const cross = () => { const at = [0.75, 0.5, 0.25][K.phase || 0]; if (at === undefined) return; Bo.hp = Bo.maxHp * at + 50; Bo.takeDamage(1e6, {}); out.phases.push(K.phase); };
  const fill = () => b.spawnGroup([['holo', 14]], { near: Bo, delay: 0.3, soft: true });

  for (let i = 0; i < 60 * 40 && !begun(); i++) { hp.step(1 / 60, 1, false); pl.hp = pl.maxHp; }
  if (!begun()) return out;
  // a log of every ring and room-making call, with what the field held at that moment (printed when a ring check fails)
  const live = () => b.enemies.filter(isHolo).length, queued = () => b.pending.filter((s) => s.type === 'holo' && comes(s)).length;
  out.calls = []; out.forced = []; out.rewarded = 0; out.recalled = 0; out.emptyBeams = 0;
  // a ring's records are taken at the cast (the last `r` it queued), and one counts as landed only when the game says it arrived
  // (entries.arrived): a record the director pulls out of the queue, at the cast or in flight, never lands and fails the check
  const regRing = (r) => { if (!(r > 0)) return; ringN++; for (const s of b.pending.slice(-r)) if (s.opts && s.opts.ringIdx !== undefined) rings.set(s, { due: b.time + s.t, ring: ringN }); };
  const E = b.entries, arrived0 = E.arrived.bind(E);
  const squeezed = new Set();
  E.arrived = (e, rec) => { const R = rings.get(rec); if (R && !R.at) R.at = b.time; if (squeezed.has(rec)) e._squeeze = true; return arrived0(e, rec); };
  // a unit taken off for a set piece is not a defeat: no death may be paid out while room is being made
  let making = 0; const death0 = b.onEnemyDeath.bind(b);
  b.onEnemyDeath = (e) => { if (making || (e && e.recalled)) out.rewarded++; return death0(e); };
  // a projection beam drawn for a holo that never comes (it was dropped for a set piece): the beam and a release that finds its
  // holo gone, in the same moment at the same spot
  let lastBeam = null; const beam0 = b.fx.spawnBeam.bind(b.fx);
  b.fx.spawnBeam = (x, z, c) => { lastBeam = { x, z, t: b.time }; return beam0(x, z, c); };
  const rel0 = E.release.bind(E);
  E.release = (seq, u, x, z, o) => { const r = rel0(seq, u, x, z, o); if (!r && seq && seq.id === 'project' && lastBeam && lastBeam.t === b.time && Math.hypot(lastBeam.x - x, lastBeam.z - z) < 0.01) out.emptyBeams++; return r; };
  for (const m of ['spawnHoloRing', 'makeRoomForRing']) { const f = Bo[m].bind(Bo); Bo[m] = (...a) => { const l0 = live(), q0 = queued(); let r; making++; try { r = f(...a); } finally { making--; } if (m === 'spawnHoloRing') regRing(r); else out.recalled += r; if (m === 'spawnHoloRing' && a[2] && a[2].forceRing) out.forced.push([r, a[0], b.director ? b.director.frameCap - b.director.load() : 0]); /* (what the budget had left once the ring was cast) */ out.calls.push(`${b.time.toFixed(2)} ${m}(${a[0]}) live ${l0}->${live()} queued ${q0}->${queued()} = ${r}; director load ${b.director ? b.director.load() : '-'} of ${b.director ? b.director.frameCap : '-'}, deferred so far ${b.director ? b.director.stats.deferred || 0 : '-'}`); return r; }; }
  for (const e of b.enemies) seen.add(e);
  step(10); // phase one: the Giraffe's own calls
  cross(); step(20); // phase two: the opener, mirage summons and calls
  // the pool is asked to make room for another kind: holo frames must not be the ones evicted
  out.heldBeforeEvict = F.held('holo'); for (let i = 0; i < 12; i++) F._evictIdle(F._def('grunt')); out.heldAfterEvict = F.held('holo');
  // an ordinary (not called) group with holos, as a surge brings over this fight: it is held under the same ceiling
  b.spawnGroup([['holo', 6], ['grunt', 1]], {}); out.surge = 1;
  fill(); step(6); // the field full of holos ...
  for (const e of b.enemies) if (isHolo(e) && Math.random() < 0.5) e.die(true); // ... then half gone, and a fresh call on its way in at the flash
  b.spawnGroup([['holo', 8]], { near: Bo, delay: 0.3, soft: true }); step(0.1);
  const q0 = b.pending.filter((s) => s.type === 'holo' && comes(s)).length;
  cross(); step(0.6); out.queuedAtFlash = q0; // Berserk: the flash at 0.35 s clears room, the ring is cast at 0.85 s
  step(24);
  fill(); step(6); // full again before Meltdown
  // The squeeze CI met once (8 of 10 at Meltdown, 8 frames of load nothing could clear): arrivals already announced (like
  // pods falling; neither deferred nor recalled) still in flight at the cast; then 2 more that join without asking while
  // the ring is in flight. The ring is cast whole or takes the whole budget, and none of it is pulled out after.
  const D = b.director, kind = D ? ['a_brawl', 'a_lobber', 'grunt', 'heavy'].find((t) => D.weight(t) === 1 && F.held(t) > 0) : null; // (a kind the pool already holds frames for: nothing built on the spot)
  // (pod: already falling, so neither the director nor the ring's room-making may take it back; not a real pod, so it has no
  // entrance of its own and is left out of the entrance rule)
  const squeeze = (n, t) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, s = { t, type: kind, x: pl.x + Math.cos(a) * 22, z: pl.z + Math.sin(a) * 22, pod: true, opts: { noMod: true, noSquad: true } }; squeezed.add(s); b.pending.push(s); } };
  if (kind) squeeze(6, 1.4);
  cross(); step(0.75); // Meltdown: room made at the flash, ring cast at 0.5 s
  if (kind) squeeze(2, 0.8); out.squeeze = kind || 'none';
  step(14.25);
  out.rings = [...new Set([...rings.values()].map((r) => r.ring))].map((k) => { const R = [...rings.values()].filter((r) => r.ring === k), lat = R.filter((r) => r.at).map((r) => r.at - r.due); return { n: R.length, landed: R.filter((r) => r.at).length, worstLate: +(lat.length ? Math.max(...lat) : 0).toFixed(2) }; });
  return out;
};

for (const theme of LAYERS) {
  const { page, errors, close } = await open(site.url);
  try {
    await page.evaluate(async (theme) => { const hp = /** @type {any} */ (window).__hp; hp.unlockAll(); hp.theme(theme); hp.app.atBoss = 'm5'; await hp.start('m5', { warm: false }); hp.hold(true); }, theme);
    const r = await page.evaluate(FIGHT);
    if (!r.kit) { say(false, `${theme}: the Giraffe fight did not begin`); continue; }
    say(r.phases.length === 3, `${theme}: stepped through all four phases (${r.steps} checked steps)`);
    say(!r.breaks.length, `${theme}: holos never past the ceiling (most ${r.maxHolo} of ${r.ceiling}), pool never under it (fewest ${r.minHeld}), no frame built on the spot${r.breaks.length ? ': ' + r.breaks.join(' | ') : ''}`);
    say(r.heldAfterEvict === r.heldBeforeEvict, `${theme}: eviction for another kind left the holo frames alone (${r.heldBeforeEvict} -> ${r.heldAfterEvict})`);
    say(!r.noEntry.length, `${theme}: every hostile arrived by an entrance${r.noEntry.length ? ' (none for ' + r.noEntry.slice(0, 8).join(', ') + ')' : ''}`);
    // every ring that is cast lands whole and on its telegraphs (none of it cut by the director's budget after the cast), and the
    // two forced set pieces are cast at their full size: room is made for them (older holos, queued arrivals, far helpers)
    const forced = r.forced || [], whole = r.rings.every((q) => q.landed === q.n && q.worstLate <= 0.5);
    // whole, or (only when what is on the field cannot be cleared for it) as large as the hard budget allows: none of it left
    const ringsOk = whole && forced.length === 2 && forced.every(([n, want, left]) => n === want || left < 1) && r.squeeze !== 'none';
    say(ringsOk, `${theme}: every ring landed whole and on its telegraphs (${r.rings.map((q) => `${q.landed}/${q.n}, worst ${q.worstLate} s late`).join('; ')}); Berserk and Meltdown rings of ${forced.map(([n, want, left]) => `${n}/${want}${n < want ? ` (budget left ${left})` : ''}`).join(' and ') || 'none'} (${r.queuedAtFlash} holos were still on their way in at the Berserk flash; Meltdown squeezed by 6 + 2 ${r.squeeze})${ringsOk ? '' : '\n      ' + (r.calls || []).join('\n      ')}`);
    say(r.recalled > 0 && !r.rewarded, `${theme}: ${r.recalled} holos and helpers taken off for the set pieces, ${r.rewarded} of them paid for as defeats`);
    say(!r.emptyBeams, `${theme}: no projection beam without its holo (${r.emptyBeams} empty)`);
    const errs = [...new Set(errors)].filter((e) => !/favicon|404|GL_|WebGL|GPU stall|deprecat/i.test(e));
    say(!errs.length, `${theme}: no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ').slice(0, 500) : ''}`);
  } catch (e) { say(false, `${theme}: ${(e instanceof Error ? e.stack || e.message : String(e)).slice(0, 600)}`); } finally { await close(); }
}
await site.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nholo timeline: ceiling, frames, entrances and both rings held through the whole fight');
process.exit(failed ? 1 : 0);
