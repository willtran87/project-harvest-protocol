// @ts-check
// Weapon mechanics, checked in the running game (data: the weapon entries of src/mech/parts.js and species-data.js; code:
// src/game/weaponmech.js, combat.js, status.js).   node tests/weapons.browser.mjs [--dist=<folder>] [--layers=horror,cozy]
// Each check equips one weapon on the left hand, holds its targets still and fires as a player would (cursor and trigger):
//   tracer rounds, a magazine and its perfect reload, the overcharged rail, needles let off, the vented fireball, the focused
//   lob ring and the emplaced mortar; the formation tools (ram shell, harpoon, guard-breaker, sweep, mark); the statuses and
//   their combos (shock arcs, sticky + shock conducts, chill freezes, burn); a blade's wind-up and its whiff.
import { open, serve } from './lib/headless.mjs';
import { PART_LIST, PARTS } from '../src/mech/parts.js';
import { modWeapon } from '../src/mech/extras-data.js';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DIST = arg('dist', process.env.HP_DIST || 'dist'), LAYERS = arg('layers', 'horror,cozy').split(',');
const W = {}; for (const p of PART_LIST) if (p.kind === 'weapon') W[p.id] = JSON.parse(JSON.stringify(p));
W.w_blade_sticky = JSON.parse(JSON.stringify(modWeapon(PARTS.w_blade, PARTS.m_sticky)));
W.w_slicer_ap = JSON.parse(JSON.stringify(modWeapon(PARTS.w_slicer, PARTS.m_pierce)));
W.w_salsa_long = JSON.parse(JSON.stringify(modWeapon(PARTS.w_salsa, PARTS.m_long)));
W.w_salsa_wide = JSON.parse(JSON.stringify(modWeapon(PARTS.w_salsa, PARTS.m_wide)));
W.w_laser_sticky = JSON.parse(JSON.stringify(modWeapon(PARTS.w_laser, PARTS.m_sticky)));
W.w_laser_ap = JSON.parse(JSON.stringify(modWeapon(PARTS.w_laser, PARTS.m_pierce)));
W.w_plasma_blast = JSON.parse(JSON.stringify(modWeapon(PARTS.w_plasma, PARTS.m_blast)));
W.w_flame_focus = JSON.parse(JSON.stringify(modWeapon(PARTS.w_flame, PARTS.m_focus)));
const site = await serve(DIST);
let bad = 0; const fail = (m) => { bad++; console.log('  FAIL ' + m); };

for (const theme of LAYERS) {
  const { page, errors, close } = await open(site.url);
  try {
    const r = await page.evaluate(async ({ th, W }) => {
      const hp = window.__hp, app = hp.app; hp.theme(th); hp.unlockAll && hp.unlockAll();
      Object.assign(app.save.loadout, { legs: 'legs_biped', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_none' });
      await hp.start('m1', { warm: false }); hp.hold(true);
      const b = app.battle, p = b.player, inp = app.input, px = app.px, out = {};
      const keep = () => { p.hp = p.maxHp; p.alive = true; p.invulnT = 1; p.heat = 0; p.rollCrit = () => false; }; // no crits: each check reads one hit's size
      for (let i = 0; i < 90; i++) { keep(); hp.step(1 / 60, 1, false); }
      let Enemy = null; for (const e of b.enemies) if (e.mech && e.constructor && e.constructor.name !== 'Object') { Enemy = e.constructor; break; }
      const sentry = new Enemy(b, 'turret', p.x + 90, p.z, { plain: true, noMod: true, noSquad: true, noDrop: true }); b.enemies.push(sentry);
      const clear = () => { for (const e of b.enemies) if (e.alive && e !== sentry) { e.alive = false; if (e.mech) e.mech.root.visible = false; else if (e.root) e.root.visible = false; } b.pending.length = 0; b.proj.clear(); if (b.zones) b.zones.list.length = 0; };
      clear(); if (b.director) { b.director.reinforce = () => {}; b.director.squads.length = 0; b.director.intro = null; b.director.introQ = []; }
      const PX = p.x, PZ = p.z, V = new (p.mech.root.position.constructor)(), S = { x: 0, y: 0 };
      let held = [], aimAt = null;
      const mk = (type, dx, dz, o = {}) => { const e = new Enemy(b, type, PX + dx, PZ + dz, { plain: true, noMod: true, noSquad: true, noDrop: true }); b.enemies.push(e); e.maxHp = e.hp = o.hp || 1e6; if (!o.loose) held.push({ e, x: e.x, z: e.z, aim: o.aim }); return e; };
      const tick = (fire) => {
        for (const h of held) { const e = h.e; if (!e.alive) continue; e.x = h.x; e.z = h.z; e.vx = e.vz = e.kx = e.kz = 0; e.qcd = 9; e.aim = h.aim !== undefined ? h.aim : Math.atan2(PX - e.x, PZ - e.z); if (h.aim !== undefined) e.heading = h.aim; }
        p.x = PX; p.z = PZ; p.vx = p.vz = 0; keep(); sentry.hp = sentry.maxHp;
        if (aimAt) { V.set(aimAt.x, 1.4, aimAt.z); px.worldToScreen(V, S); inp.mx = S.x; inp.my = S.y; inp.padAim = false; }
        inp.autoFire(!!fire); hp.step(1 / 60, 1, false); if (b.state !== 'play') b.state = 'play';
      };
      const run = (n, fire) => { for (let i = 0; i < n; i++) tick(fire); };
      const g0 = p.guns[0], g1 = p.guns[1]; g1.update = () => {}; g1.stop && g1.stop();
      const equip = (id) => { g0.stop(); p.meleeRush = null; p._echo = null; p.fanDashT = 0; p._fanDashId = -1; g0.def = W[id]; g0.cd = 0; g0.charge = 0; g0.burstLeft = 0; g0.spinV = 0; g0.tick = 0; g0.mag = undefined; g0.reloadT = 0; g0.magK = 1; g0.press = 0; g0.ramp = 0; g0.rampE = null; g0.shotN = 0; g0.heldN = 0; g0.wmHeld = false; g0.cbN = 0; g0.cbAt = -9; g0.rdy = false; g0._mHeld = false; g0.sawHotT = 0; g0._lcOn = false; g0._lcFull = false; g0.lobChg = 0; g0.lobHold = 0; g0._scOn = false; g0._scFull = false; g0.sunChg = 0; g0.sunHold = 0; g0._slOn = false; g0.slT = 0; g0.slLocks = null; };
      const fresh = (id) => { inp.autoFire(false); clear(); held = []; aimAt = null; run(10, false); equip(id); };
      const log = []; const dmg0 = b.damage.bind(b);
      b.damage = (t, a, info = {}) => { const d = dmg0(t, a, info); log.push({ t, a, d, k: info.kind, time: b.time }); return d; };
      const hitsOn = (e, kind) => log.filter((q) => q.t === e && (!kind || q.k === kind));
      const now = () => b.time;

      // 1. tracer: every fifth round of the starter is 2.5 times as heavy
      { fresh('w_auto'); const e = mk('grunt', 0, 9); aimAt = e; log.length = 0; run(150, true); run(40, false);
        const a = hitsOn(e, 'bullet').map((q) => q.a), lo = Math.min(...a), hi = Math.max(...a), heavy = a.filter((x) => x > lo * 2).length;
        out.tracer = { n: a.length, ratio: +(hi / lo).toFixed(2), heavyShare: +(heavy / Math.max(1, a.length)).toFixed(2) }; }
      // 2. magazine: eight rounds, a reload; a second pull inside the window ends it at once and the next magazine hits harder
      { fresh('w_pea'); const e = mk('grunt', 0, 12); aimAt = e; log.length = 0; let t8 = 0, t9 = 0;
        for (let i = 0; i < 360 && !t9; i++) { tick(true); const n = hitsOn(e, 'bullet').length; if (n >= 8 && !t8) t8 = now(); if (n >= 9) t9 = now(); }
        const gap = t9 - t8; // a plain reload
        fresh('w_pea'); const e2 = mk('grunt', 0, 12); aimAt = e2; for (let i = 0; i < 300 && !(g0.reloadT > 0); i++) tick(true);
        const M = W.w_pea.mag; let i = 0; while (g0.reloadT > 0 && 1 - g0.reloadT / M.reload < (M.win[0] + M.win[1]) / 2 && i++ < 300) tick(false);
        tick(true); const perfect = g0.reloadT <= 0 && g0.magK > 1; log.length = 0; run(30, true); const a1 = hitsOn(e2, 'bullet')[0];
        out.mag = { gap: +gap.toFixed(2), perfect, magK: g0.magK, first: a1 ? +a1.a.toFixed(1) : 0 }; }
      // 3. rail: a quick shot when it beeps, or held to the top for twice the damage
      { fresh('w_rail'); const e = mk('grunt', 0, 14); aimAt = e; log.length = 0;
        let i = 0; while (g0.charge < W.w_rail.charge && i++ < 120) tick(true); tick(false); run(60, false); const quick = (hitsOn(e, 'rail')[0] || {}).a || 0;
        log.length = 0; g0.cd = 0; run(Math.round(W.w_rail.over.t * 60) + 6, true); run(30, false); const full = (hitsOn(e, 'rail')[0] || {}).a || 0;
        out.rail = { quick: Math.round(quick), full: Math.round(full) }; }
      // 4. needles: let go and every needle in the target goes off as one hit
      { fresh('w_needle'); const e = mk('grunt', 0, 8); aimAt = e; log.length = 0; run(60, true); const before = hitsOn(e, 'bullet').length; run(40, false);
        const after = hitsOn(e, 'bullet').slice(before), pop = after.length ? Math.max(...after.map((q) => q.a)) : 0; out.needle = { pins: before, pop: Math.round(pop), each: W.w_needle.dmg }; }
      // 5. pressure: steady fire, then let go: a fireball at the cursor sets the target alight
      { fresh('w_chili'); const e = mk('grunt', 0, 9); aimAt = e; e.burnT = 0; run(Math.round(W.w_chili.vent.t * 60) + 12, true); const burnBefore = e.burnT > 0; run(50, false);
        out.vent = { burnBefore, burnAfter: e.burnT > 0, blast: hitsOn(e).some((q) => q.k === 'blast' || q.k === 'shell') }; }
      // 6. a lobbed ring: tap for the ring, hold and the next volleys land on one spot
      { fresh('w_grenade'); const e = mk('grunt', 0, 12); aimAt = e; const spread = () => { const L = b.proj.lobs.filter((q) => q.team === 0); if (L.length < 3) return -1; let m = 0; for (const a of L) for (const c of L) m = Math.max(m, Math.hypot(a.x1 - c.x1, a.z1 - c.z1)); return m; };
        tick(true); const ring = spread(); run(Math.ceil(60 / W.w_grenade.rate) + 4, true); b.proj.clear(); run(Math.ceil(60 / W.w_grenade.rate) + 2, true); const focus = spread(); inp.autoFire(false);
        out.focus = { ring: +ring.toFixed(2), focus: +focus.toFixed(2) }; }
      // 7. emplacement: a mortar fired after standing still lands bigger
      { fresh('w_meatball'); const e = mk('grunt', 0, 14); aimAt = e; p.stillT = 0; tick(true); const a0 = (b.proj.lobs.find((q) => q.team === 0) || {}).aoe || 0; inp.autoFire(false); b.proj.clear();
        run(Math.round(W.w_meatball.still.t * 60) + 10, false); g0.cd = 0; tick(true); const a1 = (b.proj.lobs.find((q) => q.team === 0) || {}).aoe || 0; inp.autoFire(false);
        out.still = { first: +a0.toFixed(2), dug: +a1.toFixed(2) }; }
      // 8. ram shell: a shield-bearer in the blast is shoved back and knocked out of line (front plate off)
      { fresh('w_grater'); const e = mk('shield', 0, 10, { loose: true }); e.stunT = 3; aimAt = e; run(8, false); const z0 = e.z; let i = 0; while (!(e.plateOffT > now()) && i++ < 120) { e.stunT = 3; tick(i < 3); }
        const k0 = { kz: +(e.kz || 0).toFixed(2), kb: e._kb, z: +(e.z - z0).toFixed(2), st: +(e.stunT || 0).toFixed(2) };
        run(20, false); out.ram = { plateOff: e.plateOffT > now() - 0.4 ? +(e.plateOffT - now()).toFixed(2) : 0, shoved: +(e.z - z0).toFixed(2) }; if (out.ram.shoved < 1) out.ram.at = k0; }
      // 9. harpoon: the first frame on its line is reeled in toward you
      { fresh('w_skewer'); const e = mk('grunt', 0, 20, { loose: true }); aimAt = e; run(6, false); const d0 = Math.hypot(e.x - PX, e.z - PZ); let i = 0; log.length = 0;
        while (!hitsOn(e, 'rail').length && i++ < 120) { e.stunT = 1; aimAt = e; tick(true); } inp.autoFire(false); for (let k = 0; k < 40; k++) { e.qcd = 9; tick(false); }
        out.pull = { moved: +(d0 - Math.hypot(e.x - PX, e.z - PZ)).toFixed(2) }; }
      // 10. guard-breaker: the armour-piercing slug wears a guard faster for its damage than a plain rail does
      { const drain = (id) => { fresh(id); const e = mk('charger', 0, 10); aimAt = e; run(4, false); if (!e.gd) return -1; e.gd.v = e.gd.max = 1e6; log.length = 0; let i = 0; while (!hitsOn(e).length && i++ < 200) tick(true); inp.autoFire(false); const q = hitsOn(e)[0]; return q ? (1e6 - e.gd.v) / q.a : -1; };
        const ap = drain('w_cracker'), plain = drain('w_pop'); out.guard = { ap: +ap.toFixed(2), plain: +plain.toFixed(2) }; }
      // 11. the sweeping saw cuts what is behind you; a plain blade does not
      { const behind = (id) => { fresh(id); const e = mk('grunt', 0, -2.6); const f = mk('grunt', 0, 30); aimAt = f; log.length = 0; run(40, true); inp.autoFire(false); return hitsOn(e, 'blade').length; };
        out.sweep = { whisk: behind('w_whisk'), blade: behind('w_blade') }; }
      // 12. a whole burst on one target marks it
      { fresh('w_burst'); const e = mk('grunt', 0, 12); aimAt = e; e.markT = 0; let i = 0; while (!(e.markT > 0) && i++ < 120) tick(true); out.mark = { marked: e.markT > 0, after: +(i / 60).toFixed(2) }; }
      // 13. shock: a shocked target passes a share of each hit to a neighbour (including bosses/vehicles that use .st as their own timer/state)
      { fresh('w_fizz'); const e = mk('grunt', 0, 10), n = mk('grunt', 2.4, 11); e.st = 0.38; aimAt = e; log.length = 0; run(90, true);
        out.shock = { shocked: !!(e._st && e._st.shockT > now()), arcs: hitsOn(n, 'arc').length, stKept: e.st === 0.38 }; }
      // 14. sticky (honey beam) then a shock (the marksman rail): CONDUCT stuns it
      { fresh('w_honey'); const e = mk('grunt', 0, 12); aimAt = e; e.stunT = 0; run(30, true); const sticky = !!(e._st && e._st.stickyT > now()); inp.autoFire(false);
        equip('w_pop'); e.stunT = 0; log.length = 0; let i = 0; while (!hitsOn(e, 'rail').length && i++ < 120) tick(true); inp.autoFire(false); tick(false);
        out.conduct = { sticky, used: !!(e._st && !(e._st.stickyT > now())), stun: +(e.stunT || 0).toFixed(2), arc: hitsOn(e, 'arc').length }; }
      // 15. chill: the cryo beam freezes in about a second; three lockout darts freeze as well
      { fresh('w_snow'); const e = mk('grunt', 0, 10); aimAt = e; let i = 0; while (!(e._st && e._st.frozenT > now()) && i++ < 180) tick(true); out.freeze = { beam: +(i / 60).toFixed(2) };
        fresh('w_iceberg'); const f = mk('grunt', 0, 12); aimAt = f; log.length = 0; i = 0; const ch = []; let n0 = 0; while (!(f._st && f._st.frozenT > now()) && i++ < 300) { tick(true); const n = hitsOn(f, 'missile').length; if (n > n0) { n0 = n; ch.push(+(f.chill || 0).toFixed(2) + (f._cc ? '/' + JSON.stringify(f._cc).slice(0, 60) : '')); } } out.freeze.darts = hitsOn(f, 'missile').length; out.freeze.dartT = +(i / 60).toFixed(2); if (out.freeze.darts > 4) out.freeze.chill = ch; }
      // 16. fork: the arc projector reaches two more
      { fresh('w_tesla'); const e = mk('grunt', 0, 8), a = mk('grunt', 3, 9), c = mk('grunt', 6, 10); aimAt = e; log.length = 0; run(40, true);
        out.fork = { first: hitsOn(e, 'laser').length, second: hitsOn(a, 'laser').length, third: hitsOn(c, 'laser').length, shocked: [e, a, c].filter((x) => x._st && x._st.shockT > now()).length }; }
      // 17. shaped charge: a direct rocket hit lands its extra on what it struck
      { fresh('w_rocket'); const e = mk('heavy', 0, 12); aimAt = e; log.length = 0; let i = 0; while (hitsOn(e).length < 2 && i++ < 200) tick(true); run(20, false); out.direct = { hits: hitsOn(e).map((q) => q.k + ':' + Math.round(q.a)) }; }
      // 18. the queue: a cleaver hits further along its line harder
      { fresh('w_cleaver'); const e = mk('grunt', 0, 3.5), f = mk('grunt', 0, 6.5); aimAt = e; log.length = 0; let i = 0; while (!hitsOn(f).length && i++ < 120) tick(true);
        const a = hitsOn(e)[0], c = hitsOn(f)[0]; out.queue = { first: a ? Math.round(a.a) : 0, second: c ? Math.round(c.a) : 0 }; }
      // 19. focus: a beam held on one target climbs
      { fresh('w_laser'); const e = mk('grunt', 0, 10); aimAt = e; log.length = 0; run(170, true); const a = hitsOn(e, 'laser').map((q) => q.a); out.ramp = { first: +(a[0] || 0).toFixed(1), last: +(a[a.length - 1] || 0).toFixed(1), burn: e.burnT > 0 }; }
      // 20. the pile bunker winds up before it strikes, and a thrust into nothing is slow to come back
      { fresh('w_lance'); const e = mk('grunt', 0, 2.6); aimAt = e; log.length = 0; const t0 = now(); let i = 0; while (!hitsOn(e, 'blade').length && i++ < 120) tick(true); const wind = now() - t0; inp.autoFire(false);
        fresh('w_lance'); const far = mk('grunt', 0, 30); aimAt = far; i = 0; while (!(g0.cd > 0) && i++ < 120) tick(true); inp.autoFire(false); tick(false); const cdMiss = g0.cd;
        out.lance = { wind: +wind.toFixed(2), cdMiss: +cdMiss.toFixed(2), cdPlain: +(1 / g0.rate()).toFixed(2) }; }
      // 21. three-hit blade combo: every third swing cleaves harder
      { fresh('w_blade'); const e = mk('grunt', 0, 3.2); aimAt = e; log.length = 0; let i = 0; while (hitsOn(e, 'blade').length < 3 && i++ < 220) tick(true); inp.autoFire(false);
        const hs = hitsOn(e, 'blade').map((q) => Math.round(q.a)); out.bladeCombo = { first: hs[0] || 0, second: hs[1] || 0, third: hs[2] || 0 }; }
      // 22. hold-and-release siege hammer: releasing after charge slams ahead and opens a shield-bearer's plate
      { fresh('w_tender'); const e = mk('shield', 0, 2.8, { loose: true }); e.stunT = 0; aimAt = e; run(4, false); log.length = 0;
        let i = 0; while (g0.charge < W.w_tender.charge + 0.04 && i++ < 60) tick(true); tick(false); run(12, false);
        out.tender = { hit: hitsOn(e, 'blade').length, plateOff: e.plateOffT > now() - 0.5 ? +(e.plateOffT - now()).toFixed(2) : 0, stun: +(e.stunT || 0).toFixed(2) }; }
      // 23. whip sweet-spot tip: outer reach hits 1.55x harder and stuns + shocks
      { const snap = (dz) => { fresh('w_lash'); const e = mk('grunt', 0, dz); e.stunT = 0; aimAt = e; log.length = 0; let i = 0; while (!hitsOn(e, 'blade').length && i++ < 60) tick(true); inp.autoFire(false); return { dmg: (hitsOn(e, 'blade')[0] || {}).a || 0, stun: +(e.stunT || 0).toFixed(2), shock: !!(e._st && e._st.shockT > now()) }; };
        const near = snap(2.6), tip = snap(6.0); out.lash = { near: Math.round(near.dmg), tip: Math.round(tip.dmg), stun: tip.stun, shock: tip.shock }; }
      // 24. backstab katar: flanking or striking from behind lands 1.65x raw damage
      { const cut = (aim) => { fresh('w_slicer'); const e = mk('grunt', 0, 2.8, { aim }); aimAt = e; run(4, false); log.length = 0; let i = 0; while (!hitsOn(e, 'blade').length && i++ < 60) tick(true); inp.autoFire(false); return (hitsOn(e, 'blade')[0] || {}).a || 0; };
        out.slicer = { front: Math.round(cut(Math.PI)), back: Math.round(cut(0)) }; }
      // 25. dash-jab refund (w_poke) and weapon mod riders on blades (m_sticky, m_pierce)
      { fresh('w_poke'); const e = mk('grunt', 0, 2.6); aimAt = e; run(4, false); log.length = 0; tick(true); inp.autoFire(false); const plain = (hitsOn(e, 'blade')[0] || {}).a || 0;
        g0.cd = 0; log.length = 0; p.afterDashT = 0.5; p.dashCd = 0.8; p._dashId = (p._dashId || 0) + 1; tick(true); inp.autoFire(false);
        const dashHit = (hitsOn(e, 'blade')[0] || {}).a || 0, cdLeft = p.dashCd;
        fresh('w_blade_sticky'); const s = mk('grunt', 0, 3.0); aimAt = s; run(4, false); tick(true); inp.autoFire(false);
        const mDrain = (id) => { fresh(id); const c = mk('charger', 0, 2.8); aimAt = c; run(4, false); if (!c.gd) return -1; c.gd.v = c.gd.max = 1e6; log.length = 0; tick(true); inp.autoFire(false); const q = hitsOn(c, 'blade')[0]; return q ? (1e6 - c.gd.v) / q.a : -1; };
        out.meleeMods = { plain: Math.round(plain), dashHit: Math.round(dashHit), cdLeft: +cdLeft.toFixed(2), slow: +(s.slowT || 0).toFixed(2), apDrain: +mDrain('w_slicer_ap').toFixed(2), plainDrain: +mDrain('w_slicer').toFixed(2) }; }
      // 26. skewer charger rush & wide area blade cleave (zero melee projectiles)
      { fresh('w_blade'); const L1 = mk('grunt', -3.8, 4.2), R1 = mk('grunt', 3.8, 4.2), C1 = mk('grunt', 0, 4.5); aimAt = C1; run(4, false); log.length = 0; b.proj.clear();
        p.ext.split = 1; tick(true); inp.autoFire(false); for (let i = 0; i < 12; i++) tick(false); p.ext.split = 0;
        const wideL = hitsOn(L1, 'blade').length, wideR = hitsOn(R1, 'blade').length, bladeProjs = b.proj.list.filter((q) => q.team === 0).length;
        fresh('w_lance'); const near = mk('grunt', 0, 3.2), mid = mk('grunt', 0, 7.6); aimAt = mid; run(4, false); log.length = 0; b.proj.clear();
        let i = 0; while (g0.charge < W.w_lance.charge + 0.08 && i++ < 60) tick(true);
        const teleLane = !!(g0._tele && g0._tele.k === 'r' && g0._tele.kind === 'own');
        inp.autoFire(false);
        for (let k = 0; k < 24; k++) { keep(); hp.step(1 / 60, 1, false); if (b.state !== 'play') b.state = 'play'; }
        const moved = Math.hypot(p.x - PX, p.z - PZ), rushProjs = b.proj.list.filter((q) => q.team === 0).length;
        p.x = PX; p.z = PZ; p.vx = p.vz = 0; p.meleeRush = null;
        out.rushAndWide = { wideL, wideR, teleLane, moved: +moved.toFixed(2), hitNear: hitsOn(near, 'blade').length, hitMid: hitsOn(mid, 'blade').length, projs: bladeProjs + rushProjs }; }
      // 27. lob overhaul: fast snap lob, manual mid-air cluster airburst, carpet line, draw-and-launch catapult, vortex yank, and lob mods
      { fresh('w_salsa'); const s = mk('grunt', 0, 12); s.stunT = 0; aimAt = s; log.length = 0; const t0 = now(); tick(true);
        const snapFlight = (b.proj.lobs.find((q) => q.team === 0) || {}).T || 9;
        let i = 0; while (!hitsOn(s, 'blast').length && i++ < 60) tick(false);
        const snapLand = +(now() - t0).toFixed(2), snapStun = +(s.stunT || 0).toFixed(2);
        fresh('w_salsa_long'); aimAt = s; tick(true); const longFlight = (b.proj.lobs.find((q) => q.team === 0) || {}).T || 9;
        fresh('w_salsa_wide'); aimAt = s; tick(true); const wideAoe = (b.proj.lobs.find((q) => q.team === 0) || {}).aoe || 0;
        fresh('w_popcandy'); const pc = mk('grunt', 0, 20); aimAt = pc; tick(true); run(11, false);
        tick(true); inp.autoFire(false);
        const bomblets = b.proj.lobs.filter((q) => q.team === 0 && q.sub).length;
        fresh('w_dimsum'); const dm = mk('grunt', 0, 14); aimAt = dm; tick(true); inp.autoFire(false);
        const cLobs = b.proj.lobs.filter((q) => q.team === 0), carpetN = cLobs.length;
        const carpetSpan = cLobs.length > 1 ? Math.hypot(cLobs[cLobs.length - 1].x1 - cLobs[0].x1, cLobs[cLobs.length - 1].z1 - cLobs[0].z1) : 0;
        fresh('w_melon'); const m1 = mk('shield', 0, 14, { loose: true }); aimAt = m1; run(3, false); log.length = 0;
        tick(true); tick(false);
        const tapLob = b.proj.lobs.find((q) => q.team === 0); const tapDmg = tapLob ? tapLob.dmg : 0, tapAoe = tapLob ? tapLob.aoe : 0;
        b.proj.clear(); g0.cd = 0;
        run(Math.ceil(W.w_melon.lobCharge.t * 60) + 4, true); tick(false);
        const fullLob = b.proj.lobs.find((q) => q.team === 0); const fullDmg = fullLob ? fullLob.dmg : 0, fullAoe = fullLob ? fullLob.aoe : 0;
        i = 0; while (b.proj.lobs.length && i++ < 90) tick(false);
        const melonPlateOff = m1.plateOffT > now() - 0.5 ? +(m1.plateOffT - now()).toFixed(2) : 0;
        fresh('w_vortex'); const vx = mk('grunt', 3.4, 14, { loose: true }), vc = mk('grunt', 0, 14); aimAt = vc;
        tick(true); i = 0; while (b.proj.lobs.length && i++ < 90) { vx.x = PX + 3.4; vx.z = PZ + 14; vx.vx = vx.vz = 0; tick(false); }
        run(12, false);
        const pulled = +(PX + 3.4 - vx.x).toFixed(2);
        out.lobOverhaul = { snapLand, snapStun, fasterLong: longFlight < snapFlight * 0.88, widerChoke: wideAoe > W.w_salsa.aoe * 1.2, bomblets, carpetN, carpetSpan: +carpetSpan.toFixed(1), tapDmg: Math.round(tapDmg), fullDmg: Math.round(fullDmg), tapAoe: +tapAoe.toFixed(2), fullAoe: +fullAoe.toFixed(2), melonPlateOff, pulled }; }
      // 28. ranged overhaul: laser mods, swarm-crush, canister rupture, bunker drill, taro nova, custard sun, pocky salvo, wire torpedo, prism refract, pinball bank, boomer catch, magnum fan, cutter grind
      { fresh('w_laser_sticky'); const ls1 = mk('grunt', 0, 10); aimAt = ls1; run(14, true); const lsSlow = +(ls1.slowT || 0).toFixed(2);
        fresh('w_laser_ap'); const lp1 = mk('grunt', 0, 8), lp2 = mk('grunt', 0, 13); aimAt = lp1; log.length = 0; run(14, true); const lsPierce = hitsOn(lp2, 'laser').length;
        const modStats = W.w_plasma_blast.aoe > W.w_plasma.aoe * 1.2 && W.w_flame_focus.range > W.w_flame.range * 1.12;
        fresh('w_grater'); const sw = mk('roller', 0, 6), sh = mk('shield', 0, 11, { loose: true }); sh.stunT = 3; aimAt = sh; run(4, false); log.length = 0; tick(true); inp.autoFire(false);
        for (let k = 0; k < 30; k++) { sh.stunT = 3; tick(false); }
        const crushSwarm = hitsOn(sw).length > 0 && sh.plateOffT > now() - 0.5;
        fresh('w_canister'); const cn = mk('grunt', 0, 22); aimAt = cn; tick(true); inp.autoFire(false); run(19, false);
        const canPellets = b.proj.list.filter((q) => q.team === 0).length;
        fresh('w_bunker'); const bk = mk('shield', 0, 11); aimAt = bk; log.length = 0; tick(true); inp.autoFire(false); run(21, false);
        const bunkStuck = b.proj.lobs.filter((q) => q.team === 0 && q.stuck).length;
        run(26, false); const bunkBlast = hitsOn(bk, 'blast').length;
        fresh('w_taro'); const tr = mk('grunt', 0, 10); aimAt = tr; log.length = 0; tick(true); inp.autoFire(false); run(22, false);
        tick(true); inp.autoFire(false); run(4, false);
        const taroNova = !!(tr._st && tr._st.shockT > now()) && hitsOn(tr, 'blast').length >= 1;
        fresh('w_custard'); const cs = mk('grunt', 0, 16); aimAt = cs; tick(true); tick(false);
        const tapSunAoe = (b.proj.list.find((q) => q.team === 0) || {}).aoe || 0;
        b.proj.clear(); g0.cd = 0;
        run(Math.ceil(W.w_custard.sunCharge.t * 60) + 4, true); tick(false);
        const fullSun = b.proj.list.find((q) => q.team === 0); const fullSunAoe = fullSun ? fullSun.aoe : 0;
        const eq = b.proj.spawn({ team: 1, kind: 'bullet', x: PX, y: 1.5, z: PZ + 6, ang: Math.PI, speed: 12, life: 2, dmg: 10, color: 0xff0000 });
        run(20, false); const sunMelted = !!eq.dead;
        fresh('w_pocky'); const pk1 = mk('grunt', -3, 14), pk2 = mk('grunt', 0, 15), pk3 = mk('grunt', 3, 14); aimAt = pk2;
        run(Math.ceil(W.w_pocky.salvoLock.t * 60) + 4, true); tick(false);
        const salvoN = b.proj.list.filter((q) => q.team === 0 && !pk1.dead && !pk3.dead).length;
        fresh('w_torpedo'); const tp = mk('grunt', 7, 15); aimAt = { x: PX, z: PZ + 15 }; tick(true); inp.autoFire(false); aimAt = tp; run(22, false);
        const torpQ = b.proj.list.find((q) => q.team === 0); const torpSteer = torpQ ? +(torpQ.x - PX).toFixed(2) : 0;
        fresh('w_prism'); const pr0 = mk('grunt', 0, 9), pr1 = mk('grunt', 0, 15), prL = mk('grunt', -2.2, 15); aimAt = pr0; log.length = 0; run(16, true);
        const prismRefract = hitsOn(pr1, 'laser').length + hitsOn(prL, 'laser').length;
        fresh('w_pinball'); const pb0 = mk('shield', 0, 10), pb1 = mk('grunt', 4.5, 11); aimAt = pb0; log.length = 0; tick(true); inp.autoFire(false);
        const pinBank = hitsOn(pb1, 'rail').length;
        fresh('w_boomer'); const bm = mk('grunt', 0, 24); aimAt = bm; tick(true); inp.autoFire(false); g0.cd = 1.2;
        let caughtBoomer = false;
        for (let k = 0; k < 70; k++) { p.x = PX + 3.6; p.z = PZ; p.vx = p.vz = 0; p.hp = p.maxHp; p.alive = true; p.invulnT = 1; hp.step(1 / 60, 1, false); if (g0.cd < 0.2) { caughtBoomer = true; break; } }
        p.x = PX; p.z = PZ;
        fresh('w_magnum'); const mg = mk('grunt', 0, 10); aimAt = mg; p.fanDashT = 1.4; log.length = 0; run(52, true);
        const fanShots = hitsOn(mg, 'bullet').length;
        fresh('w_cutter'); const ct1 = mk('grunt', 0, 8), ct2 = mk('grunt', 0, 14); aimAt = ct1; log.length = 0; tick(true); inp.autoFire(false); run(48, false);
        const cutGrind = hitsOn(ct1, 'bullet').length, cutPierce = hitsOn(ct2, 'bullet').length;
        out.rangedOverhaul = { lsSlow, lsPierce, modStats, crushSwarm, canPellets, bunkStuck, bunkBlast, taroNova, sunScale: +(fullSunAoe / Math.max(0.1, tapSunAoe)).toFixed(2), sunMelted, salvoN, torpSteer, prismRefract, pinBank, caughtBoomer, fanShots, cutGrind, cutPierce }; }
      b.damage = dmg0; clear();
      return out;
    }, { th: theme, W });
    console.log(theme + ': ' + Object.entries(r).map(([k, v]) => k + ' ' + JSON.stringify(v)).join('\n  '));
    const L = theme + ': ';
    if (!(r.tracer.ratio > 2.3 && r.tracer.ratio < 2.7 && r.tracer.heavyShare > 0.12 && r.tracer.heavyShare < 0.28)) fail(L + 'tracer rounds are not every fifth round at 2.5x ' + JSON.stringify(r.tracer));
    if (!(r.mag.gap > W.w_pea.mag.reload * 0.9 && r.mag.perfect && r.mag.magK > 1.3)) fail(L + 'the magazine / perfect reload did not work ' + JSON.stringify(r.mag));
    if (!(r.rail.quick > 0 && r.rail.full > r.rail.quick * 1.8)) fail(L + 'an overcharged rail should hit about twice as hard ' + JSON.stringify(r.rail));
    if (!(r.needle.pins > 10 && r.needle.pop > r.needle.each * 5)) fail(L + 'needles did not go off together on letting go ' + JSON.stringify(r.needle));
    if (!(!r.vent.burnBefore && r.vent.burnAfter)) fail(L + 'the dragon thrower did not vent a burning fireball on letting go ' + JSON.stringify(r.vent));
    if (!(r.focus.ring > 2.5 && r.focus.focus >= 0 && r.focus.focus < 1.2)) fail(L + 'the launcher ring does not close up while held ' + JSON.stringify(r.focus));
    if (!(r.still.dug > r.still.first * 1.25)) fail(L + 'an emplaced mortar shell is not bigger ' + JSON.stringify(r.still));
    if (!(r.ram.plateOff > 1 && r.ram.shoved > 1)) fail(L + 'the ram shell did not shove and open a shield-bearer ' + JSON.stringify(r.ram));
    if (!(r.pull.moved > W.w_skewer.pull.dist * 0.75)) fail(L + 'the harpoon did not reel its target in ' + JSON.stringify(r.pull));
    if (!(r.guard.ap > r.guard.plain * 1.6)) fail(L + 'the guard-breaker does not wear a guard faster than a plain rail ' + JSON.stringify(r.guard));
    if (!(r.sweep.whisk > 0 && r.sweep.blade === 0)) fail(L + 'only the sweeping saw should cut behind you ' + JSON.stringify(r.sweep));
    if (!r.mark.marked) fail(L + 'a full burst did not mark its target');
    if (!(r.shock.shocked && r.shock.arcs > 0 && r.shock.stKept)) fail(L + 'shock did not arc to a neighbour ' + JSON.stringify(r.shock));
    if (!(r.conduct.sticky && r.conduct.used && r.conduct.stun > 0.3)) fail(L + 'sticky + shock did not conduct ' + JSON.stringify(r.conduct));
    if (!(r.freeze.beam > 0.5 && r.freeze.beam < 1.6 && r.freeze.darts >= 2 && r.freeze.darts <= 4)) fail(L + 'chill does not freeze as the cards say ' + JSON.stringify(r.freeze));
    if (!(r.fork.first > 0 && r.fork.second > 0 && r.fork.third > 0 && r.fork.shocked === 3)) fail(L + 'the arc projector does not fork to two more ' + JSON.stringify(r.fork));
    if (!(r.direct.hits.length >= 2)) fail(L + 'a direct rocket hit lands no extra ' + JSON.stringify(r.direct));
    if (!(r.queue.second > r.queue.first * 1.2)) fail(L + 'the cleaver does not hit harder down the line ' + JSON.stringify(r.queue));
    if (!(r.ramp.last > r.ramp.first * 1.45 && r.ramp.burn)) fail(L + 'a held beam does not climb and set alight ' + JSON.stringify(r.ramp));
    if (!(r.lance.wind >= W.w_lance.charge - 0.02 && r.lance.cdMiss > r.lance.cdPlain * 1.5)) fail(L + 'the pile bunker has no wind-up or whiff ' + JSON.stringify(r.lance));
    if (!(r.bladeCombo.third > r.bladeCombo.first * 1.4)) fail(L + 'the thermal blade 3-hit combo finisher did not scale ' + JSON.stringify(r.bladeCombo));
    if (!(r.tender.hit > 0 && r.tender.plateOff > 1 && r.tender.stun > 0.15)) fail(L + 'the siege hammer did not release, stun and breach ' + JSON.stringify(r.tender));
    if (!(r.lash.tip > r.lash.near * 1.45 && r.lash.shock && r.lash.stun > 0.15)) fail(L + 'the whip sweet-spot did not bonus, stun and shock ' + JSON.stringify(r.lash));
    if (!(r.slicer.back > r.slicer.front * 1.55)) fail(L + 'the katar backstab did not scale from behind ' + JSON.stringify(r.slicer));
    if (!(r.meleeMods.dashHit > r.meleeMods.plain * 1.4 && r.meleeMods.cdLeft < 0.5 && r.meleeMods.slow > 1.5 && r.meleeMods.apDrain > r.meleeMods.plainDrain * 1.7)) fail(L + 'dash-jab refund or blade mods failed ' + JSON.stringify(r.meleeMods));
    if (!(r.rushAndWide.wideL >= 2 && r.rushAndWide.wideR >= 2 && r.rushAndWide.teleLane && r.rushAndWide.moved > 5 && r.rushAndWide.hitNear >= 1 && r.rushAndWide.hitMid >= 1 && r.rushAndWide.projs === 0)) fail(L + 'skewer lane rush or wide blade slash failed ' + JSON.stringify(r.rushAndWide));
    if (!(r.lobOverhaul.snapLand < 0.45 && r.lobOverhaul.snapStun > 0.15 && r.lobOverhaul.fasterLong && r.lobOverhaul.widerChoke && r.lobOverhaul.bomblets === 6 && r.lobOverhaul.carpetN === 4 && r.lobOverhaul.carpetSpan > 7 && r.lobOverhaul.fullDmg > r.lobOverhaul.tapDmg * 1.85 && r.lobOverhaul.fullAoe > r.lobOverhaul.tapAoe * 1.38 && r.lobOverhaul.melonPlateOff > 1.5 && r.lobOverhaul.pulled > 0.8)) fail(L + 'lob overhaul mechanics failed ' + JSON.stringify(r.lobOverhaul));
    if (!(r.rangedOverhaul.lsSlow > 1.5 && r.rangedOverhaul.lsPierce >= 1 && r.rangedOverhaul.modStats && r.rangedOverhaul.crushSwarm && r.rangedOverhaul.canPellets >= 8 && r.rangedOverhaul.bunkStuck >= 1 && r.rangedOverhaul.bunkBlast >= 1 && r.rangedOverhaul.taroNova && r.rangedOverhaul.sunScale > 1.65 && r.rangedOverhaul.sunMelted && r.rangedOverhaul.salvoN === 6 && r.rangedOverhaul.torpSteer > 1.2 && r.rangedOverhaul.prismRefract >= 2 && r.rangedOverhaul.pinBank >= 1 && r.rangedOverhaul.caughtBoomer && r.rangedOverhaul.fanShots >= 4 && r.rangedOverhaul.cutGrind === 3 && r.rangedOverhaul.cutPierce >= 1)) fail(L + 'ranged overhaul mechanics failed ' + JSON.stringify(r.rangedOverhaul));
    const errs = [...new Set(errors)].filter((e) => !/favicon|ResizeObserver/.test(e)); if (errs.length) fail(`${theme}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  } finally { await close(); }
}
await site.close();
console.log(bad ? `weapons: ${bad} failed` : 'weapons: ok (trigger mechanics, formation tools, statuses and combos, blades)');
process.exit(bad ? 1 : 0);
