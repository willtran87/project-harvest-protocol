// @ts-check
// Armour, guard meters and their limits, checked in the running game in both layers (numbers: src/data/tough.js ARMOUR;
// rule: src/game/armour.js).   node tests/armour.browser.mjs [--dist=<folder>] [--shots=<folder>]   (build first)
//   1. no hostile is immune: every armour type x hit class x facing, guard up, lets at least ARMOUR.floor of a hit through
//   2. plated kinds take less in front than from the side, and more in the back
//   3. a guard breaks (stagger, open window), stays down, comes back when left alone, and mends no hull while it does
//   4. a hostile left alone at low hull never gains hull (turtle, sidestep and retreat mend nothing)
//   5. the rewards are capped: breaking more guards than the cap pays no more
//   6. the starter weapon still lands 14 of 14 on a still grunt at 3, 8 and 16 units
import { open, serve } from './lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DIST = arg('dist', process.env.HP_DIST || 'dist'), SHOTS = arg('shots', null);
const site = await serve(DIST);
let bad = 0; const fail = (m) => { bad++; console.log('  FAIL ' + m); };

for (const theme of /** @type {const} */ (['horror', 'cozy'])) {
  const { page, errors, close } = await open(site.url);
  try {
    const r = await page.evaluate(async (th) => {
      const hp = window.__hp, app = hp.app, A = window.__hpArmour, ARM = A.ARMOUR; hp.theme(th); hp.unlockAll && hp.unlockAll();
      Object.assign(app.save.loadout, { legs: 'legs_biped', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_none' });
      await hp.start('m1', { warm: false }); hp.hold(true);
      const b = app.battle, p = b.player, out = /** @type {any} */ ({ floor: ARM.floor, low: [], facing: {}, guard: {}, caps: {}, hits: {} });
      const keep = () => { p.hp = p.maxHp; p.alive = true; p.invulnT = 1; };
      for (let i = 0; i < 90; i++) { keep(); hp.step(1 / 60, 1, false); }
      let Enemy = null; for (const e of b.enemies) if (e.mech && e.constructor && e.constructor.name !== 'Object') { Enemy = e.constructor; break; }
      const sentry = new Enemy(b, 'turret', p.x + 90, p.z, { plain: true, noMod: true, noSquad: true, noDrop: true }); b.enemies.push(sentry); // keeps the objective open
      const clear = () => { for (const e of b.enemies) if (e !== sentry) { e.alive = false; if (e.mech) e.mech.dispose(); else if (e.root && e.root.parent) e.root.parent.remove(e.root); } b.enemies.length = 0; b.enemies.push(sentry); b.pending.length = 0; };
      clear(); if (b.director) { b.director.reinforce = () => {}; b.director.squads.length = 0; b.director.intro = null; b.director.introQ = []; }
      // and nothing of the level's own wanders in: m1's one event (content.js, 24-38 s in, so during the hit-rate check below)
      // can be the parade, whose floats are moving cover (events.js crosser, cover: 380) that drive across the line to the
      // grunt 16 away and stop shots (the "12 of 14 at 16" CI failure); its flock runs into hostiles
      const C = b.content; if (C) { if (C.event && C.event.dispose) C.event.dispose(); C.event = null; C.eventDone = true; for (const n of C.neutrals || []) if (n.dispose) n.dispose(); if (C.neutrals) C.neutrals.length = 0; }
      const mk = (type, dx = 0, dz = 9) => { const e = new Enemy(b, type, p.x + dx, p.z + dz, { plain: true, noMod: true, noSquad: true, noDrop: true }); b.enemies.push(e); return e; };
      const step = (n) => { for (let i = 0; i < n; i++) { keep(); sentry.hp = sentry.maxHp; hp.step(1 / 60, 1, false); if (b.state !== 'play') b.state = 'play'; } };
      const hit = (e, d, kind, side) => { // side: 1 front, 0 flank, -1 back
        const fx = Math.sin(e.aim), fz = Math.cos(e.aim), dx = side > 0 ? -fx : side < 0 ? fx : fz, dz = side > 0 ? -fz : side < 0 ? fz : -fx, h0 = e.hp;
        e.takeDamage(d, { x: e.x, z: e.z, y: 1.5, dx, dz, kind }); return (h0 - e.hp) / d; };
      const KINDS = [['bullet', 10], ['bullet', 45], ['rail', 240], ['blast', 30], ['blast', 90], ['laser', 2], ['flame', 5], ['blade', 170]];
      // 1 + 2: one hostile per kind, with its hull, guard and plates reset before every sample
      for (const type of ['shield', 'heavy', 'charger', 'flamer', 'a_wall', 'a_hook', 'grunt', 'sniper', 'medic', 'x_shield', 'x_heavy']) {
        const F = {};
        let e; try { e = mk(type); } catch (err) { out.low.push(type + ': ' + (err instanceof Error ? err.message : String(err)).slice(0, 60)); continue; }
        step(2);
        for (const [kind, d] of KINDS) for (const side of [1, 0, -1]) {
          e.hp = e.maxHp = 1e6; if (e.gd) { e.gd.v = e.gd.max = 1e6; e.gd.openUntil = 0; e.gd.brokeAt = -99; }
          e.plateOffT = 0; e.turtleT = 0; e.apT = 0; e.stunT = 0; e.reelT = 0; e._mark = 0; e.exposeT = 0;
          const k = hit(e, d, kind, side); if (k < ARM.floor - 0.011) out.low.push(`${type} ${kind}${d} side ${side}: ${k.toFixed(2)}`);
          if (kind === 'bullet' && d === 45) F[side] = +k.toFixed(2);
        }
        clear();
        out.facing[type] = F;
      }
      // 3: break a charger's guard with heavy hits from the front, then leave it alone
      { const e = mk('charger'); step(30); e.maxHp = e.hp = 1e5; const g0 = e.gd && e.gd.max; let n = 0; while (e.gd && e.gd.v > 0 && n++ < 400) hit(e, 60, 'rail', 1);
        const G = out.guard; G.has = !!e.gd; G.max = Math.round(g0 || 0); G.hits = n; G.stun = +(e.stunT || 0).toFixed(2); G.open = e.gd ? +(e.gd.openUntil - b.time).toFixed(2) : 0;
        const kOpen = hit(e, 45, 'bullet', 0); G.openK = +kOpen.toFixed(2);
        e.takeDamage = () => 0; // "left alone" has to mean it: a stray blast or the charger's own run into scenery was resetting the refill in some runs
        const hp0 = e.hp; step(60 * 3); G.at3 = e.gd ? Math.round(e.gd.v) : -1; step(60 * 11); G.at14 = e.gd ? Math.round(e.gd.v) : -1; G.healed = +(e.hp - hp0).toFixed(1); clear(); }
      // 4: low hull, left alone
      { const list = ['heavy', 'grunt', 'sniper', 'shield'].map((t, i) => mk(t, (i - 1.5) * 5, 11)); step(30); for (const e of list) { e.hp = e.maxHp * 0.2; e.takeDamage(1, {}); } const h0 = list.map((e) => e.hp); step(60 * 10);
        out.lowHull = list.map((e, i) => ({ type: e.type, gained: +(e.hp - h0[i]).toFixed(1), alive: e.alive, turtled: !!e._turAt, retreated: !!e._ret })); clear(); }
      // 5: reward cap
      { b.armour.paid.guard = 0; const cap = ARM.reward.guard.cap; for (let i = 0; i < cap + 4; i++) { const e = mk('charger'); step(2); e.maxHp = e.hp = 1e5; let n = 0; while (e.gd && e.gd.v > 0 && n++ < 400) hit(e, 60, 'rail', 1); clear(); }
        out.caps = { cap, paid: b.armour.paid.guard }; }
      // 6: starter weapon hit rate on a still grunt
      { const inp = app.input, px = app.px, V = new (p.mech.root.position.constructor)(), S = { x: 0, y: 0 };
        for (const dist of [3, 8, 16]) { // (no retry: the stray first shot was the trigger firing while the arms still swung onto the grunt; Gun.aimed in player.js now waits for them)
          clear(); step(20); const e = mk('grunt', 0, dist); step(40); e.maxHp = e.hp = 1e6; let shots = 0, hits = 0;
          const sp = b.proj.spawn.bind(b.proj), td = e.takeDamage.bind(e);
          b.proj.spawn = (o) => { if (o && o.team === 0 && shots < 14) { shots++; return sp(o); } if (o && o.team === 0) return null; return sp(o); };
          e.takeDamage = (d, info = {}) => { if (info.kind === 'bullet') hits++; return td(d, info); };
          const x0 = e.x, z0 = e.z; p.heat = 0;
          for (let i = 0; i < 60 * 6 && shots < 14; i++) { e.x = x0; e.z = z0; e.vx = e.vz = e.kx = e.kz = 0; e.stunT = 1; e.qcd = 9; V.set(e.x, 1.4, e.z); px.worldToScreen(V, S); inp.mx = S.x; inp.my = S.y; inp.padAim = false; inp.autoFire(true); keep(); sentry.hp = sentry.maxHp; p.heat = 0; hp.step(1 / 60, 1, false); if (b.state !== 'play') b.state = 'play'; }
          inp.autoFire(false); for (let i = 0; i < 90; i++) { e.x = x0; e.z = z0; e.kx = e.kz = 0; e.stunT = 1; keep(); hp.step(1 / 60, 1, false); }
          b.proj.spawn = sp; out.hits[dist] = [hits, shots];
        }
        clear(); }
      return out;
    }, theme);
    console.log(`${theme}: floor ${r.floor}; facing (45-point shot, guard up) ` + Object.entries(r.facing).map(([k, F]) => `${k} ${F[1]}/${F[0]}/${F[-1]}`).join('  '));
    console.log(`  guard (charger): ${r.guard.max} worth, broke in ${r.guard.hits} heavy hits, reel ${r.guard.stun}s, open ${r.guard.open}s at x${r.guard.openK}; 3 s later ${r.guard.at3}, 14 s later ${r.guard.at14}; hull gained ${r.guard.healed}`);
    console.log('  low hull, 10 s alone: ' + r.lowHull.map((q) => `${q.type} ${q.gained >= 0 ? '+' : ''}${q.gained}${q.turtled ? ' braced' : ''}${q.retreated ? ' fell back' : ''}`).join(', ') + `; guard reward paid ${r.caps.paid} of cap ${r.caps.cap}; starter hits ` + Object.entries(r.hits).map(([d, h]) => `${h[0]}/${h[1]} at ${d}`).join(', '));
    for (const l of r.low) fail(`${theme}: under the floor: ${l}`);
    for (const t of ['shield', 'heavy', 'charger', 'flamer']) { const F = r.facing[t]; if (!F || !(F[1] < F[0] && F[0] < F[-1])) fail(`${theme}: ${t} is not softer from the side than the front and softer again in the back (${JSON.stringify(F)})`); }
    if (!r.guard.has || !(r.guard.stun > 0) || !(r.guard.open > 1) || !(r.guard.openK > 1)) fail(`${theme}: a broken guard should stagger and open the frame (${JSON.stringify(r.guard)})`);
    if (r.guard.at3 !== 0) fail(`${theme}: a guard came back ${r.guard.at3} within 3 s of breaking`);
    if (!(r.guard.at14 >= r.guard.max * 0.99)) fail(`${theme}: a guard left alone for 14 s is not back (${r.guard.at14} of ${r.guard.max})`);
    if (r.guard.healed > 0.5) fail(`${theme}: hull came back with the guard (+${r.guard.healed})`);
    for (const q of r.lowHull) if (q.gained > 0.5) fail(`${theme}: ${q.type} gained ${q.gained} hull while left alone`);
    if (r.caps.paid > r.caps.cap) fail(`${theme}: guard reward paid ${r.caps.paid}, cap ${r.caps.cap}`);
    for (const d of [3, 8, 16]) { const h = r.hits[d]; if (!h || h[1] < 14 || h[0] < 14) fail(`${theme}: starter weapon landed ${h ? h[0] + ' of ' + h[1] : 'nothing'} on a still grunt at ${d}`); }
    const errs = [...new Set(errors)].filter((e) => !/favicon|ResizeObserver/.test(e)); if (errs.length) fail(`${theme}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/armour-${theme}.png` });
  } finally { await close(); }
}
await site.close();
console.log(bad ? `armour: ${bad} failed` : 'armour: ok (floor, facing, guard break and refill, no mending, reward cap, starter hit rate; both layers)');
process.exit(bad ? 1 : 0);
