// @ts-check
// The scripted mission the performance tests run. Serialised into the page with page.evaluate: self-contained, no imports.
// Needs window.__probe (lib/probe.mjs). o: { theme: 'cozy' | 'horror', id: 'm1', full: true, k: 1 }
//   full: every hostile kind in the game is brought on, not just this mission's own (used when hunting for causes);
//   k:    time scale for the waits (0.5 = half as long).
// Phases: load, flyover, arrive, idle, fire, hostiles, elites, swarm, vehicles, mini, effects, pickups, wreck, tour, boss, win.
export async function runScenario(o) {
  const P = window.__probe, app = window.__hp.app, K = o.k || 1;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms * K));
  const phase = (n) => { P.phase = n; };
  const tryDo = (fn, tag) => { try { return fn(); } catch (e) { P.errors.push(P.phase + (tag ? ' ' + tag : '') + ': ' + (e instanceof Error ? e.message : String(e)).slice(0, 160)); return null; } };
  window.__hp.unlockAll(); window.__hp.theme(o.theme);
  await new Promise((r) => setTimeout(r, 300));
  phase('load'); const t0 = performance.now();
  window.__hp.start(o.id, { cine: true });
  for (let k = 0; k < 1800 && !(app.battle && app.state === 'battle' && !app.loading); k++) await new Promise((r) => setTimeout(r, 50));
  const b = app.battle; if (!b || app.state !== 'battle') return { err: 'no battle after 90 s (state ' + app.state + ')' };
  P.loadMs = performance.now() - t0; P.arm();
  phase('flyover'); for (let k = 0; k < 600 && b.state === 'flyin'; k++) await new Promise((r) => setTimeout(r, 50));
  phase('arrive'); for (let k = 0; k < 600 && b.state !== 'play'; k++) await new Promise((r) => setTimeout(r, 50));
  if (b.state !== 'play') return { err: 'the mission never reached play (state ' + b.state + ')' };
  const pl = b.player, input = app.input;
  pl.takeDamage = () => 0;                                   // the frame cannot fall: the script decides when the mission ends
  const win = b._win.bind(b); b._win = () => {}; b._lose = () => {};
  phase('idle'); await wait(2500);

  phase('fire'); // the player's own weapons, back units, dash and special
  { const keys = ['KeyQ', 'KeyE', 'Space', 'KeyR', 'KeyF', 'ShiftLeft'];
    for (let i = 0; i < 12; i++) { input.mb[0] = input.phys[0] = i % 4 !== 3; input.mb[2] = input.phys[2] = i % 3 === 0; const k = keys[i % keys.length]; input.keys.add(k); input.pressed.add(k); await wait(160); input.keys.delete(k); }
    input.mb[0] = input.phys[0] = false; input.mb[2] = input.phys[2] = false; }

  const alive = () => b.enemies.filter((e) => e.alive && e !== b.boss);
  // each hostile is worn down through its damage looks, then defeated, one every few frames
  const wearDown = async () => {
    for (const f of [0.3, 0.3, 0.25]) { for (const e of alive()) tryDo(() => { e.unfoldMul = 0; e.takeDamage((e.maxHp || e.hp || 100) * f, 0, 1); }, 'damage'); await wait(350); }
    for (const e of alive()) { tryDo(() => { e.unfoldMul = 0; if (e.bk) { e.bk.trans = 0; e.bk.phase = e.bk.def.phases.length - 1; } e.takeDamage(1e9, 0, 1); }, 'defeat'); await wait(140); }
    await wait(900);
  };
  const bring = async (types, near, hold = 3200) => {
    for (let i = 0; i < types.length; i += 4) {
      const part = types.slice(i, i + 4).map((t) => [t, 1]);
      for (const one of part) tryDo(() => b.spawnGroup([one], near ? { near: { x: pl.x, z: pl.z, radius: 5 }, delay: 0.5 } : {}), one[0]);
      await wait(hold); await wearDown();
    }
  };
  const BASIC = ['drone', 'grunt', 'flak', 'roller', 'sniper', 'heavy', 'mortar', 'turret', 'shield', 'bomber', 'flamer', 'medic', 'charger', 'blinker', 'carrier', 'holo'];
  const ARCH = ['a_burrow', 'a_tether', 'a_miner', 'a_jump', 'a_wall', 'a_hook', 'a_stalk', 'a_spot', 'a_split', 'a_hazard', 'a_conduct', 'a_relink', 'a_lull', 'a_jam', 'a_decoy'];
  const VEH = ['v_carrier', 'v_crawler', 'v_relay', 'v_harvest', 'v_bike', 'v_gunship', 'v_ram', 'v_van'];
  const mine = Array.isArray(o.roster) && o.roster.length ? o.roster : b.roster ? [...b.roster] : null; // the mission's own roster (main.js sets battle.roster: every hostile kind its data names)
  const pick = (all) => (o.full || !mine ? all : all.filter((t) => mine.includes(t)));
  phase('hostiles'); await bring(pick(BASIC), false); await bring(pick(BASIC).slice(0, 8), true, 4200); // walking in, then down in pods
  if (o.full || mine) { await bring(pick(ARCH), false); }
  phase('entries'); // every way in from above (entries-sky.js): a dropship pass, a rappel, the slow descent, a shell delivery, a swoop, a garrison powering up
  for (const [id, list] of /** @type {Array<[string, Array<[string, number]>]>} */ ([['dropship', [['grunt', 3]]], ['rappel', [['grunt', 2], ['sniper', 1]]], ['chute', [['grunt', 2]]], ['shell', [['roller', 2]]], ['swoop', [['drone', 2]]]])) { const L = list.filter((q) => pick([q[0]]).length); if (!L.length) continue; tryDo(() => b.spawnGroup(L, { entry: id }), id); await wait(4200); } // (only kinds on this mission's roster, as everywhere in this script)
  tryDo(() => { if (b.director) b.director.alertAll(); }, 'alertAll'); await wait(2500); await wearDown();
  phase('ways'); // every way in by vehicle, by the level and by the layer's own means (entries-veh/-level/-story.js) that this level has a place for: a door, a lift, a breach, a van, a cake, a tap...
  if (b.ways && pick(['grunt']).length) { const fake = { units: [{ def: { radius: 0.95 }, swarm: false, type: 'grunt' }, { def: { radius: 0.95 }, swarm: false, type: 'grunt' }], n: 2, roles: { swarm: 0 }, opts: {} }; for (const id of [...b.ways.methods.keys()]) { if (id === 'raise' || id === 'flare') continue; const s = tryDo(() => b.ways.sites(id, fake, null).sort((p, q) => Math.hypot(p.x - pl.x, p.z - pl.z) - Math.hypot(q.x - pl.x, q.z - pl.z))[0], id + ' sites'); if (!s) continue; tryDo(() => b.spawnGroup([['grunt', 2]], { entry: id, site: { x: s.x, z: s.z, pt: s.pt } }), id); await wait(2400); } await wait(7000); await wearDown(); }
  phase('elites'); await bring(pick(['x_grunt', 'x_heavy', 'x_sniper', 'elite', 'warden']), true, 5200);
  phase('formations'); // a planned squad of each template the roster can fill (game/formations.js): the leader's flag, the wall's links, a support's beam, the overwatch line, the push, and the collapse when the leader falls
  for (const [tpl, list] of /** @type {Array<[string, Array<[string, number]>]>} */ ([['wall', [['shield', 2], ['sniper', 1]]], ['cell', [['medic', 1], ['shield', 1], ['grunt', 1]]], ['nest', [['sniper', 1], ['shield', 1], ['grunt', 1]]], ['pack', [['charger', 2]]], ['line', [['grunt', 3]]]])) {
    if (!b.tactics || !b.tactics.plan || list.some((q) => !pick([q[0]]).length)) continue;
    tryDo(() => b.spawnGroup(list, { near: { x: pl.x, z: pl.z, radius: 9 }, delay: 0.5, squad: b.tactics.plan(tpl) }), 'squad ' + tpl); await wait(6500);
    tryDo(() => { const sq = b.tactics.all.find((q) => q.tpl === tpl && q.leader && q.leader.alive); if (sq) sq.leader.takeDamage(1e6, 0, 1); }, 'leader ' + tpl); await wait(1500); await wearDown();
  }
  // a boss on the kit (game/bosskit.js): every attack it has (marks, strikes, the ring, its own movement), the meter filling, a part breaking and a phase change
  phase('bosskit');
  for (const t of pick(['elite', 'warden'])) {
    tryDo(() => b.spawnGroup([[t, 1]], { near: { x: pl.x, z: pl.z, radius: 9 }, delay: 0.5, soft: true }), t); await wait(5200);
    const e = b.enemies.find((q) => q.alive && q.bk && (q.rtype || q.type) === t), K = e && e.bk; if (!K) continue;
    for (const id of Object.keys(K.def.attacks)) { for (let i = 0; i < 40 && e.alive && (K.state !== 'idle' || K.down > 0 || K.trans); i++) await wait(150); if (!e.alive) break; tryDo(() => { K.cds = {}; K.force = id; K.gapT = 0; }, 'kit ' + id); await wait(2600); }
    tryDo(() => { const a = (e.aim || 0) + Math.PI; for (let i = 0; i < 30; i++) e.takeDamage(e.maxHp * 0.01, { x: e.x + Math.sin(a) * 1.2, z: e.z + Math.cos(a) * 1.2, dx: -Math.sin(a), dz: -Math.cos(a), kind: 'bullet' }); }, 'kit part'); await wait(1200);
    for (let i = 0; i < 4 && e.alive; i++) { tryDo(() => e.takeDamage(1e9, 0, 1), 'kit phase'); await wait(3200); }
  }
  phase('swarm'); for (const t of pick(['swarm', 'scuttler', 'hopper'])) tryDo(() => b.spawnGroup([[t, 6]], { near: { x: pl.x, z: pl.z, radius: 6 } }), t); await wait(3500); await wearDown();
  phase('vehicles'); await bring(pick(VEH), false, 5000);
  phase('mini'); if (b.tactics && !b.tactics.miniMade) { b.tactics.miniMade = true; tryDo(() => b.tactics.spawnMini(undefined, pl.x + 9, pl.z + 4), 'spawnMini'); } await wait(2500);
  for (const e of alive()) if (e.mini) { tryDo(() => { if (e.mini.asleep !== undefined) e.mini.asleep = false; }); for (let i = 0; i < 5; i++) { tryDo(() => e.takeDamage((e.maxHp || 1000) * 0.22, 0, 1), 'mini'); await wait(500); } }
  await wearDown();

  phase('effects');
  { const fx = b.fx, x = pl.x + 3, z = pl.z + 2, c = 0xffaa44;
    const calls = [() => fx.explosion(x, 1, z, 3), () => fx.fire(x, 1, z, 4, 0.6), () => fx.smoke(x, 1, z, 5, 0.8), () => fx.sparks(x, 1, z, 10, c, 9), () => fx.ring(x, z, 0.5, 5, 0.5, c, 1.6), () => fx.ball(x, 1.5, z, 1.2, 0.4), () => fx.beam(x, 1, z, x + 6, 1, z + 4, c, 0.2, 0.3),
      () => fx.decal(x, z, 2), () => fx.splat(x, z, 1.5, c), () => fx.burn(x, 0, z, 2, 2), () => fx.halo(x, 2, z, 1, c, 0.3), () => fx.hitFrame(x, 2, z, 1, c), () => fx.streak(x, 1, z, 0.5, 4, 0.3, c), () => fx.shatter(x, 1, z, 8, 6), () => fx.mark(x, z, 1.5), () => fx.icon('stun', x, 3, z, 1),
      () => fx.light(x, 2, z, c, 30, 0.3), () => fx.wake(x, z, 1), () => fx.spawnBeam(x, z, c), () => fx.muzzle(x, 1.5, z, 0.3, c, 1), () => fx.casing(x, 1.5, z, 0.3), () => fx.debris(x, 1, z, 8), () => fx.dustCurtain(x, z, 1, 0, 6, 2), () => fx.cableFall(x, 3, z), () => fx.dust(x, z, 8, 0.6), () => fx.telegraph(x, z, 2, 1, 0xff4030),
      () => fx.footprint(x, z, 0, 0.3), () => fx.skid(x, z, 0.2), () => fx.wreck(x, z, 2), () => fx.land(x, z, 1.4), () => fx._confetti(x, 2, z, 8), () => fx._hearts(x, 2, z, 3), () => fx._stars(x, 2, z, 6), () => fx.scar(pl, x, 1, z), () => fx.whiteFlash(0.2), () => fx._shock(x, 1, z, 0.5, 6), () => fx._haze(x, 1, z, 0.3, 2, 0.4),
      () => b.floatText(x, 3, z, '+5', 'dmg'), () => b.explode(x + 4, z + 4, 3, 10, 0, {}), () => b.px.addLight(x, 2, z, 0xffffff, 2, 8, 0.4)];
    for (let i = 0; i < calls.length; i++) { tryDo(calls[i], 'fx#' + i); if (i % 4 === 3) await wait(180); }
    await wait(1200);
    const T = b.tele; if (T) { tryDo(() => T.circle(x, z, 3, 1.2)); tryDo(() => T.lane(x, z, 0.4, 9, 2, 1.2)); tryDo(() => T.wall(x, z, 1.2, 8, 1.5, 1.2)); tryDo(() => T.cone(x, z, 2, 7, 0.6, 1.2)); }
    await wait(1600); }

  phase('pickups');
  { const x = pl.x, z = pl.z;
    for (let i = 0; i < 5; i++) tryDo(() => b.pickups.drop(x + 4 + i, z + 3, 20), 'pickup');
    tryDo(() => b.zones.sentry(x - 4, z + 4, 4, 5, 0.3), 'sentry');
    for (const k of ['mend', 'heal', 'ammo', 'cool', 'charge', 'shield']) tryDo(() => b.zones.orb(x + 3, z - 4, k), 'orb ' + k);
    tryDo(() => b.drops && b.drops.supply(x + 6, z - 3, () => {}), 'supply');
    await wait(4500); }

  phase('wreck');
  for (let i = 0; i < 10; i++) { tryDo(() => b.wreckArea(pl.x + Math.cos(i) * 8, pl.z + Math.sin(i) * 8, 6, 900, null), 'wreckArea'); await wait(450); }

  phase('tour'); // the whole level passes under the camera: whatever only compiles when first seen shows up here
  { const home = [pl.x, pl.z], lim = Math.min(110, b.world.camLimit || b.world.half || 100), step = 26;
    for (let z = -lim; z <= lim; z += step) for (let x = -lim; x <= lim; x += step) { pl.x = x; pl.z = z; b.cam.x = x; b.cam.z = z; await wait(120); }
    pl.x = home[0]; pl.z = home[1]; b.cam.x = pl.x; b.cam.z = pl.z; await wait(800); }

  phase('boss');
  if (b.boss && b.boss.alive) { const B = b.boss; for (let i = 0; i < 9 && B.alive; i++) { tryDo(() => { B.untargetable = false; B.shielded = false; B.takeDamage(B.maxHp * 0.105, 0, 1); }, 'boss'); await wait(900); } b._win = win; tryDo(() => { B.untargetable = false; B.shielded = false; if (B.bk) { B.bk.trans = 0; B.bk.phase = B.bk.def.phases.length - 1; } B.takeDamage(1e9, 0, 1); }, 'boss end'); await wait(1500); }

  phase('win');
  b._win = win; if (b.state !== 'won' && b.state !== 'bossdying') tryDo(() => b._win(), 'win');
  for (let k = 0; k < 15000 * K / 100 && app.state === 'battle' && (b.endT > 0 || b.flip); k++) await new Promise((r) => setTimeout(r, 100));
  await wait(500);
  return P.report();
}
