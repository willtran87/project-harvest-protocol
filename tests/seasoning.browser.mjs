// @ts-check
// End-to-end verification of the Seasoning (`wmod` / `ml` & `mr`) overhaul:
//   1. Catalogue & universal `modWeapon` adaptation across all 9 weapon kinds (zero negative-DPS beam traps)
//   2. Trait Set participation (`ml` + `mr`), `sheetStats` Pair Heat accuracy, and all 6 Chef's Pairings
//   3. 3D Hangar thumbnails (`thumb(id)`) for all 20 Seasonings & 3D `wmodMount` attachment on equipped weapons
//   4. Live combat verification: L+R self-combo (`m_sticky` + `m_chili` -> FLARE-UP + Binary Catalyst heat vent),
//      `m_frost` -> FREEZE, `m_rapid` & `m_wide` on beams, `m_glaze` siphon-on-kill, `m_crunch` breaker, `m_echo` 5th-shot Encore, and `m_spritz` zero-heat dash shots.
import { open, serve } from './lib/headless.mjs';
import { PART_LIST, PARTS, weaponDps, computeStats } from '../src/mech/parts.js';
import { modWeapon, seasonPairing } from '../src/mech/extras-data.js';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DIST = arg('dist', process.env.HP_DIST || 'dist'), LAYERS = arg('layers', 'horror,cozy').split(',');

let bad = 0;
const fail = (m) => { bad++; console.log('  FAIL ' + m); };

// ---- 1. Static catalogue, universal adaptation & pairing audit ----
const wmods = PART_LIST.filter((p) => p.kind === 'wmod' && p.id !== 'm_none');
if (wmods.length !== 20) fail(`expected 20 paid seasonings, got ${wmods.length}`);
for (const m of wmods) {
  const wm = /** @type {any} */ (m);
  if (!wm.wrole) fail(`${m.id} missing wrole`);
  if (!wm.traits || !wm.traits.length) fail(`${m.id} missing culinary traits`);
}

// Verify beams no longer lose DPS on `m_rapid` and gain fork on `m_wide`
{
  const baseLaser = weaponDps(/** @type {any} */ (PARTS.w_laser));
  const rapidLaser = modWeapon(/** @type {any} */ (PARTS.w_laser), PARTS.m_rapid);
  const wideLaser = modWeapon(/** @type {any} */ (PARTS.w_laser), PARTS.m_wide);
  if (!(weaponDps(rapidLaser) > baseLaser * 1.12)) fail(`m_rapid should boost w_laser DPS: ${weaponDps(rapidLaser)} vs ${baseLaser}`);
  if (!(wideLaser.fork && wideLaser.fork.n >= 1)) fail(`m_wide should grant beam fork on w_laser`);
}

// Verify blade slams/rushes scale with `m_long`, blades gain breach on `m_pierce`, flames gain tongue on `m_wide`, rails gain twin trace on `m_wide`, mags shrink on `m_quick`
{
  const longTender = modWeapon(/** @type {any} */ (PARTS.w_tender), PARTS.m_long);
  if (!(longTender.slam && longTender.slam.dist > /** @type {any} */ (PARTS.w_tender).slam.dist * 1.25)) fail('m_long did not extend w_tender slam.dist');
  const pierceBlade = modWeapon(/** @type {any} */ (PARTS.w_blade), PARTS.m_pierce);
  if (!(pierceBlade.breach && pierceBlade.breach >= 2)) fail('m_pierce did not grant breach on w_blade');
  const wideFlame = modWeapon(/** @type {any} */ (PARTS.w_flame), PARTS.m_wide);
  if (!(wideFlame.fl && wideFlame.fl.n >= (/** @type {any} */ (PARTS.w_flame).fl?.n || 1) + 1)) fail('m_wide did not add flame tongue on w_flame');
  const wideRail = modWeapon(/** @type {any} */ (PARTS.w_rail), PARTS.m_wide);
  if (!wideRail.modTwinRail) fail('m_wide did not set modTwinRail on w_rail');
  const quickPea = modWeapon(/** @type {any} */ (PARTS.w_pea), PARTS.m_quick);
  if (!(quickPea.mag && quickPea.mag.reload < /** @type {any} */ (PARTS.w_pea).mag.reload * 0.7)) fail('m_quick did not shorten w_pea reload');
}

// Verify Trait Set counting, Pair Heat, and all 6 Chef's Pairings
{
  const sPlain = computeStats({ wl: 'w_auto', wr: 'w_auto', ml: 'm_none', mr: 'm_none' });
  const sCool = computeStats({ wl: 'w_auto', wr: 'w_auto', ml: 'm_cool', mr: 'm_cool' });
  if (!(sCool.heatUp < sPlain.heatUp * 0.65)) fail(`m_cool should cut computeStats.heatUp: ${sCool.heatUp} vs ${sPlain.heatUp}`);
  if (!(sCool.pairing && sCool.pairing.id === 'twin' && sCool.cooling > sPlain.cooling * 1.08)) fail('twin pairing failed');
  const pBin = seasonPairing(PARTS.m_sticky, PARTS.m_chili);
  const pPri = seasonPairing(PARTS.m_umami, PARTS.m_crunch);
  const pWok = seasonPairing(PARTS.m_scoville, PARTS.m_heavy);
  const pRsh = seasonPairing(PARTS.m_rapid, PARTS.m_spritz);
  const pSpl = seasonPairing(PARTS.m_long, PARTS.m_wide);
  if (!pBin || pBin.id !== 'binary') fail('binary pairing failed');
  if (!pPri || pPri.id !== 'primer') fail('primer pairing failed');
  if (!pWok || pWok.id !== 'wok') fail('wok pairing failed');
  if (!pRsh || pRsh.id !== 'rush') fail('rush pairing failed');
  if (!pSpl || pSpl.id !== 'split') fail('split pairing failed');
  const oceanPlain = (sPlain.sets.find((x) => x.t === 'ocean') || { n: 0 }).n;
  const oceanCool = (sCool.sets.find((x) => x.t === 'ocean') || { n: 0 }).n;
  if (oceanCool !== oceanPlain + 2) fail(`ml+mr should add +2 ocean trait count: ${oceanCool} vs ${oceanPlain}`);
}

// ---- 2. Live Browser Verification (3D thumbs, mounts, Hangar sheet, and combat) ----
const W = {
  auto_plain: JSON.parse(JSON.stringify(PARTS.w_auto)),
  auto_sticky: JSON.parse(JSON.stringify(modWeapon(/** @type {any} */ (PARTS.w_auto), PARTS.m_sticky))),
  auto_chili: JSON.parse(JSON.stringify(modWeapon(/** @type {any} */ (PARTS.w_auto), PARTS.m_chili))),
  cannon_frost: JSON.parse(JSON.stringify(modWeapon(/** @type {any} */ (PARTS.w_cannon), PARTS.m_frost))),
  laser_plain: JSON.parse(JSON.stringify(PARTS.w_laser)),
  laser_rapid: JSON.parse(JSON.stringify(modWeapon(/** @type {any} */ (PARTS.w_laser), PARTS.m_rapid))),
  laser_wide: JSON.parse(JSON.stringify(modWeapon(/** @type {any} */ (PARTS.w_laser), PARTS.m_wide))),
  auto_glaze: JSON.parse(JSON.stringify(modWeapon(/** @type {any} */ (PARTS.w_auto), PARTS.m_glaze))),
  cannon_plain: JSON.parse(JSON.stringify(PARTS.w_cannon)),
  cannon_crunch: JSON.parse(JSON.stringify(modWeapon(/** @type {any} */ (PARTS.w_cannon), PARTS.m_crunch))),
  burst_echo: JSON.parse(JSON.stringify(modWeapon(/** @type {any} */ (PARTS.w_pea), PARTS.m_echo))),
  auto_spritz: JSON.parse(JSON.stringify(modWeapon(/** @type {any} */ (PARTS.w_auto), PARTS.m_spritz))),
};

const site = await serve(DIST);
for (const theme of LAYERS) {
  const { page, errors, close } = await open(site.url);
  try {
    const r = await page.evaluate(async ({ th, W, wmodIds }) => {
      const hp = window.__hp, app = hp.app;
      hp.theme(th);
      if (hp.unlockAll) hp.unlockAll();
      Object.assign(app.save.loadout, { legs: 'legs_biped', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto', ml: 'm_sticky', mr: 'm_chili', bl: 'b_none', br: 'b_none' });
      app.showMech.setLoadout(app.save.loadout);

      // Check 3D wmodMount on both arms in Hangar
      let mounts = 0;
      app.showMech.root.traverse((o) => { if (o.name === 'wmodMount') mounts++; });

      // Check Hangar UI thumbnails & Pair Heat sheetStats
      app.ui.hubState.tab = 'hangar';
      app.ui.hubState.slot = 'ml';
      app.ui.renderHub();
      let thumbOk = 0;
      for (const id of wmodIds) {
        const u = app.ui.build.pic({ id, type: 'part', p: { kind: 'wmod' } });
        if (u && /^data:image\/(png|webp);base64,/.test(u) && u.length > 180) thumbOk++;
      }

      // Enter battle with Binary Catalyst pairing (m_sticky + m_chili)
      await hp.start('m1', { warm: false });
      hp.hold(true);
      const b = app.battle, p = b.player, inp = app.input, px = app.px, out = { mounts, thumbOk, pairing: p.stats.pairing && p.stats.pairing.id };
      const keep = () => { p.hp = p.maxHp; p.alive = true; p.control = true; p.y = 0; p.invulnT = 1; p.rollCrit = () => false; };
      for (let i = 0; i < 100; i++) { keep(); hp.step(1 / 60, 1, false); }

      let Enemy = null;
      for (const e of b.enemies) if (e.mech && e.constructor && e.constructor.name !== 'Object') { Enemy = e.constructor; break; }
      const sentry = new Enemy(b, 'turret', p.x + 90, p.z, { plain: true, noMod: true, noSquad: true, noDrop: true });
      b.enemies.push(sentry);
      const clear = () => {
        for (const e of b.enemies) if (e.alive && e !== sentry) { e.alive = false; if (e.mech) e.mech.root.visible = false; else if (e.root) e.root.visible = false; }
        b.pending.length = 0; b.proj.clear(); if (b.zones) b.zones.list.length = 0;
      };
      clear();
      if (b.director) { b.director.reinforce = () => {}; b.director.squads.length = 0; b.director.intro = null; b.director.introQ = []; }

      const PX = p.x, PZ = p.z, V = new (p.mech.root.position.constructor)(), S = { x: 0, y: 0 };
      let held = [], aimAt = null;
      const mk = (type, dx, dz, hpVal = 1e6) => {
        const e = new Enemy(b, type, PX + dx, PZ + dz, { plain: true, noMod: true, noSquad: true, noDrop: true });
        e.unfoldMul = 0;
        b.enemies.push(e);
        e.maxHp = e.hp = hpVal;
        held.push({ e, x: e.x, z: e.z });
        return e;
      };
      const tick = (fire, keepHeat = false) => {
        for (const h of held) { const e = h.e; if (!e.alive) continue; e.x = h.x; e.z = h.z; e.vx = e.vz = e.kx = e.kz = 0; e.qcd = 9; }
        p.x = PX; p.z = PZ; p.vx = p.vz = 0; keep();
        if (!keepHeat) p.heat = 0;
        sentry.hp = sentry.maxHp;
        if (aimAt) { V.set(aimAt.x, 1.4, aimAt.z); px.worldToScreen(V, S); inp.mx = S.x; inp.my = S.y; inp.padAim = false; }
        inp.autoFire(!!fire);
        hp.step(1 / 60, 1, false);
        if (b.state !== 'play') b.state = 'play';
      };
      const run = (n, fire, keepHeat = false) => { for (let i = 0; i < n; i++) tick(fire, keepHeat); };
      const g0 = p.guns[0], g1 = p.guns[1];
      g1.update = () => {}; g1.stop && g1.stop();
      const equip = (k) => {
        g0.stop(); g0.def = W[k]; g0.cd = 0; g0.charge = 0; g0.tick = 0; g0.shotN = 0; g0.mag = undefined; g0.reloadT = 0;
        g0._lsEcho = 0; g0._lsBl = 0; g0._lsHeldT = 0;
      };
      const fresh = (k) => { inp.autoFire(false); clear(); held = []; aimAt = null; run(8, false); equip(k); };
      const log = [];
      const dmg0 = b.damage.bind(b);
      b.damage = (t, a, info = {}) => { const d = dmg0(t, a, info); log.push({ t, a, d, k: info.kind }); return d; };

      // A. Self-contained L+R Status Combo: m_sticky -> STICKY, then m_chili -> FLARE-UP blast + Binary Catalyst 10-heat vent!
      {
        fresh('auto_sticky');
        const e = mk('grunt', 0, 9); aimAt = e;
        run(20, true); run(10, false);
        const gotSticky = !!(e._st && e._st.stickyT > b.time);
        equip('auto_chili');
        p.heat = 40;
        log.length = 0;
        run(18, true, true); run(12, false, true);
        const flareBlast = log.some((q) => q.t === e && q.k === 'blast');
        out.combo = { gotSticky, flareBlast, heatAfter: +p.heat.toFixed(1) };
      }

      // B. Mint Sugar / Cryo Jacket (`m_frost`): freezes a grunt solid
      {
        fresh('cannon_frost');
        const e = mk('grunt', 0, 9); aimAt = e;
        let froze = false;
        for (let i = 0; i < 180; i++) { tick(true); if (e._st && e._st.frozenT > b.time) { froze = true; break; } }
        out.frost = { froze };
      }

      // C. Continuous Beam `m_rapid` DPS lift & `m_wide` beam fork
      {
        fresh('laser_plain');
        const e1 = mk('grunt', 0, 10); aimAt = e1; log.length = 0;
        run(90, true);
        const plainSum = log.filter((q) => q.t === e1 && q.k === 'laser').reduce((s, q) => s + q.a, 0);
        fresh('laser_rapid');
        const e2 = mk('grunt', 0, 10); aimAt = e2; log.length = 0;
        run(90, true);
        const rapidSum = log.filter((q) => q.t === e2 && q.k === 'laser').reduce((s, q) => s + q.a, 0);
        fresh('laser_wide');
        const w1 = mk('grunt', 0, 9), w2 = mk('grunt', 3.4, 10); aimAt = w1; log.length = 0;
        run(30, true);
        const forkedHits = log.filter((q) => q.t === w2 && q.k === 'laser').length;
        out.beam = { plainSum: Math.round(plainSum), rapidSum: Math.round(rapidSum), forkedHits };
      }

      // D. `m_glaze` (Reduction Broth / Siphon Feed): kill vents 14 heat & grants +24 barrier
      {
        fresh('auto_glaze');
        const e = mk('grunt', 0, 8, 12); aimAt = e;
        p.barrier = 0; p.heat = 50;
        for (let i = 0; i < 45 && e.alive; i++) tick(true, true);
        run(8, false, true);
        out.glaze = { dead: !e.alive, barrier: Math.round(p.barrier || 0), heat: +p.heat.toFixed(1) };
      }

      // E. `m_crunch` (Caramel Brittle / Breaker Load): +42% damage to low-HP / marked targets
      {
        fresh('cannon_plain');
        const ePlain = mk('grunt', 0, 9, 1000); ePlain.hp = 300; aimAt = ePlain; log.length = 0;
        tick(true); inp.autoFire(false); run(24, false);
        const plainHit = log.filter((q) => q.t === ePlain).reduce((s, q) => s + q.a, 0);
        fresh('cannon_crunch');
        const eCr = mk('grunt', 0, 9, 1000); eCr.hp = 300; aimAt = eCr; log.length = 0;
        tick(true); inp.autoFire(false); run(24, false);
        const crunchHit = log.filter((q) => q.t === eCr).reduce((s, q) => s + q.a, 0);
        out.crunch = { plainHit: Math.round(plainHit), crunchHit: Math.round(crunchHit) };
      }

      // F. `m_echo` (Chef's Encore): every 5th shot unleashes 1.75x + AoE burst
      {
        fresh('burst_echo');
        const e = mk('grunt', 0, 9); aimAt = e; log.length = 0;
        run(135, true); run(20, false);
        const blasts = log.filter((q) => q.t === e && q.k === 'blast').length;
        out.echo = { blasts };
      }

      // G. `m_spritz` (Dash Drizzle): 0 heat generated & +28% damage during spritzT window
      {
        fresh('auto_spritz');
        const e = mk('grunt', 0, 8); aimAt = e;
        const origCool = p.stats.cooling; p.stats.cooling = 0;
        p.spritzT = 1.6; p.heat = 20; log.length = 0;
        run(20, true, true); run(12, false, true);
        p.stats.cooling = origCool;
        const spritzHit = (log.find((q) => q.t === e && q.k === 'bullet') || {}).a || 0;
        out.spritz = { heat: +p.heat.toFixed(1), spritzHit: +spritzHit.toFixed(1) };
      }

      b.damage = dmg0;
      clear();
      return out;
    }, { th: theme, W, wmodIds: wmods.map((x) => x.id) });

    console.log(theme + ': ' + JSON.stringify(r));
    const L = theme + ': ';
    if (r.mounts < 2) fail(L + `expected 2 3D wmodMount attachments on weapons, got ${r.mounts}`);
    if (r.thumbOk !== 20) fail(L + `expected 20 rendered Seasoning thumbnails, got ${r.thumbOk}`);
    if (r.pairing !== 'binary') fail(L + `expected active 'binary' pairing, got ${r.pairing}`);
    if (!(r.combo.gotSticky && r.combo.flareBlast && r.combo.heatAfter < 36)) fail(L + `L+R sticky+chili combo or Binary heat vent failed: ${JSON.stringify(r.combo)}`);
    if (!r.frost.froze) fail(L + `m_frost did not freeze target: ${JSON.stringify(r.frost)}`);
    if (!(r.beam.rapidSum > r.beam.plainSum * 1.12 && r.beam.forkedHits >= 1)) fail(L + `beam m_rapid or m_wide fork failed: ${JSON.stringify(r.beam)}`);
    if (!(r.glaze.dead && r.glaze.barrier >= 20 && r.glaze.heat < 42)) fail(L + `m_glaze siphon-on-kill failed: ${JSON.stringify(r.glaze)}`);
    if (!(r.crunch.crunchHit > r.crunch.plainHit * 1.35)) fail(L + `m_crunch low-HP breaker bonus failed: ${JSON.stringify(r.crunch)}`);
    if (!(r.echo.blasts >= 1)) fail(L + `m_echo 5th-shot Encore burst failed: ${JSON.stringify(r.echo)}`);
    if (!(r.spritz.heat <= 20.1 && r.spritz.spritzHit > W.auto_plain.dmg * 1.2)) fail(L + `m_spritz zero-heat / +28% dash bonus failed: ${JSON.stringify(r.spritz)}`);

    const errs = [...new Set(errors)].filter((e) => !/favicon|ResizeObserver/.test(e));
    if (errs.length) fail(`${theme}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  } finally {
    await close();
  }
}
await site.close();
console.log(bad ? `seasoning: ${bad} failed` : 'seasoning: ok (20 seasonings, universal adaptation, pairings, 3D thumbs/mounts, live combos)');
process.exit(bad ? 1 : 0);
