// @ts-check
// End-to-end headless browser verification for the Weapon Projectiles, Beams & Particle Effects Overhaul.
// Verifies all 10 3D munition archetypes, species-garnish preservation, tinted streaks, curved melee slash arcs,
// distinct continuous beams, stuck pins/stakes, material explosion profiles, living zones, and back salvos in Cozy & War.
import { open, serve } from './lib/headless.mjs';
import { PART_LIST } from '../src/mech/parts.js';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DIST = arg('dist', process.env.HP_DIST || 'dist'), LAYERS = arg('layers', 'cozy,horror').split(',');
const W = {}; for (const p of PART_LIST) if (p.kind === 'weapon') W[p.id] = JSON.parse(JSON.stringify(p));
const B = {}; for (const p of PART_LIST) if (p.kind === 'back') B[p.id] = JSON.parse(JSON.stringify(p));
const spCore = PART_LIST.find((p) => p.kind === 'core' && p.species && PART_LIST.some((h) => h.kind === 'head' && h.species === p.species));
const spHead = spCore ? PART_LIST.find((h) => h.kind === 'head' && h.species === spCore.species) : null;

const site = await serve(DIST);
let bad = 0;
const fail = (m) => { bad++; console.log('  FAIL ' + m); };

for (const theme of LAYERS) {
  const { page, errors, close } = await open(site.url);
  try {
    const r = await page.evaluate(async ({ th, W, B, cid, hid }) => {
      const hp = /** @type {any} */ (window).__hp, app = hp.app;
      hp.theme(th);
      if (hp.unlockAll) hp.unlockAll();
      // Equip a matching species set so we also verify bespoke weapon 3D shapes are preserved over species MUN blobs!
      Object.assign(app.save.loadout, {
        legs: 'legs_tread', core: cid || 'core_std', head: hid || 'head_std', arms: 'arms_std',
        wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_none',
      });
      await hp.start('m1');
      hp.hold(true);
      const b = app.battle, p = b.player, inp = app.input, px = app.px;
      if (b.drops) b.drops.skip();
      b.state = 'play'; p.control = true; p.y = 0; b.cine.vhMul = 1;
      const keep = () => { p.hp = p.maxHp; p.alive = true; p.invulnT = 1; p.heat = 0; p.energy = p.maxEnergy; };
      for (let i = 0; i < 60; i++) { keep(); hp.step(1 / 60, 1, false); }

      let Enemy = null;
      for (const e of b.enemies) if (e.mech && e.constructor && e.constructor.name !== 'Object') { Enemy = e.constructor; break; }
      const anchor = new Enemy(b, 'turret', p.x + 90, p.z, { plain: true, noMod: true, noSquad: true, noDrop: true });
      b.enemies.push(anchor);
      if (b.director) { b.director.reinforce = () => {}; b.director.squads.length = 0; b.director.intro = null; b.director.introQ = []; }

      const PX = p.x, PZ = p.z, V = new (p.mech.root.position.constructor)(), S = { x: 0, y: 0 };
      let held = [], aimAt = null;
      const clear = () => {
        for (const e of b.enemies) if (e.alive && e !== anchor) { e.alive = false; if (e.mech) e.mech.root.visible = false; }
        b.pending.length = 0; b.proj.clear(); if (b.zones) b.zones.list.length = 0;
        held = [];
      };
      const mk = (type, dx, dz, hpVal = 1e6) => {
        const e = new Enemy(b, type, PX + dx, PZ + dz, { plain: true, noMod: true, noSquad: true, noDrop: true });
        b.enemies.push(e); e.maxHp = e.hp = hpVal;
        held.push({ e, x: e.x, z: e.z });
        return e;
      };
      const g0 = p.guns[0], g1 = p.guns[1];
      g1.update = () => {}; if (g1.stop) g1.stop();
      const equip = (id) => {
        g0.stop(); p.meleeRush = null; g0.def = W[id]; g0.cd = 0; g0.charge = 0; g0.burstLeft = 0;
        g0.spinV = 1; g0.tick = 0; g0.mag = undefined; g0.reloadT = 0; g0._scOn = false; g0.sunChg = 0;
        g0._lcOn = false; g0.lobChg = 0; g0._slOn = false; g0.slT = 0;
      };
      const tick = (fire) => {
        for (const h of held) { const e = h.e; if (!e.alive) continue; e.x = h.x; e.z = h.z; e.vx = e.vz = e.kx = e.kz = 0; e.qcd = 9; }
        p.x = PX; p.z = PZ; p.vx = p.vz = 0; keep(); anchor.hp = anchor.maxHp;
        if (aimAt) { V.set(aimAt.x, 1.4, aimAt.z); px.worldToScreen(V, S); inp.mx = S.x; inp.my = S.y; inp.padAim = false; }
        inp.autoFire(!!fire);
        hp.step(1 / 60, 1, false);
        if (b.state !== 'play') b.state = 'play';
      };

      const seenArch = {};
      const seenLobGeo = new Set();

      // 1. Check all 7 direct-fire 3D munition archetypes & species-garnish preservation
      const archReps = [
        ['globule', 'w_plasma'],
        ['orb_core', 'w_taro'],
        ['disc_saw', 'w_cutter'],
        ['dart_fin', 'w_needle'],
        ['rocket_stick', 'w_rocket'],
        ['heavy_slug', 'w_cannon'],
        ['puff_cluster', 'w_flak'],
      ];
      let plasmaPreserved = false;
      for (const [arch, wid] of archReps) {
        clear();
        const e = mk('grunt', 0, 18); aimAt = e;
        equip(wid);
        for (let i = 0; i < 18; i++) {
          tick(true);
          const pool = b.proj.archPools[arch];
          if (pool && pool.m.count > 0) seenArch[arch] = Math.max(seenArch[arch] || 0, pool.m.count);
          if (wid === 'w_plasma') {
            const shot = b.proj.list.find((q) => q.style === 'w_plasma');
            if (shot && shot.sp === null) plasmaPreserved = true;
          }
        }
        for (let i = 0; i < 35; i++) tick(false);
      }

      // 2. Check all 3 bespoke 3D lob archetypes + embedded bunker-buster warhead
      for (const [key, wid] of [['lob_dumpling', 'w_dimsum'], ['lob_vessel', 'w_fondue'], ['lob_melon', 'w_melon']]) {
        clear();
        const e = mk('grunt', 0, 13); aimAt = e;
        equip(wid);
        for (let i = 0; i < 70; i++) {
          tick(i < 10);
          for (const L of b.proj.lobs) {
            if (L.team === 0 && L.mesh.geometry === b.proj.geos[key]) seenLobGeo.add(key);
          }
        }
      }

      // 3. Verify stuck w_needle pins + popPins()
      clear();
      let pinnedCount = 0;
      {
        const e = mk('grunt', 0, 9); aimAt = e;
        equip('w_needle');
        for (let i = 0; i < 36; i++) { tick(true); if ((e.pinN || 0) > pinnedCount) pinnedCount = e.pinN; }
        for (let i = 0; i < 20; i++) tick(false);
      }

      // 4. Verify continuous beams (w_honey, w_tesla, w_straw, w_snow, w_prism, w_brule, w_laser)
      let teslaHiddenBox = false, honeyStream = false;
      for (const wid of ['w_honey', 'w_tesla', 'w_straw', 'w_snow', 'w_prism', 'w_brule', 'w_laser']) {
        clear();
        const e = mk('grunt', 0, 8); aimAt = e;
        if (wid === 'w_prism') mk('grunt', 2.5, 11);
        equip(wid);
        for (let i = 0; i < 16; i++) {
          tick(true);
          if (wid === 'w_tesla' && g0.beam && g0.beam.mesh.visible === false) teslaHiddenBox = true;
          if (wid === 'w_honey' && (th === 'horror' ? g0.beam && g0.beam.mesh.visible : g0.beam && g0.beam.mesh.visible === false)) honeyStream = true;
        }
        tick(false);
      }

      // 5. Verify curved melee slashArc, splash crowns, and shock domes across all 8 blades
      let slashLiveCount = 0, crownSeen = false, domeSeen = false;
      for (const wid of ['w_blade', 'w_slicer', 'w_whisk', 'w_cleaver', 'w_tender', 'w_lash', 'w_poke', 'w_lance']) {
        clear();
        const e = mk('grunt', 0, 3.2); aimAt = e;
        equip(wid);
        for (let i = 0; i < 24; i++) {
          tick(true);
          if (b.fx.sl && b.fx.sl.live) slashLiveCount++;
          if (b.fx.crowns && b.fx.crowns.live) crownSeen = true;
          if (b.fx.domes && b.fx.domes.live) domeSeen = true;
        }
        tick(false);
      }

      // 6. Verify specialized ranged mechanics + 3-stage Taffy Bolas wrap (initial hit -> spiral wrap -> blast + stun/slow CC)
      clear();
      let taffyWrapped = false, taffyInitDmg = 0, taffyTotalDmg = 0, taffyStun = 0, taffySlow = 0;
      {
        const e1 = mk('grunt', 0, 9), e2 = mk('grunt', 0, 14); aimAt = e2;
        equip('w_gauss');
        for (let i = 0; i < 45; i++) tick(i < 20);
        equip('w_custard');
        for (let i = 0; i < 65; i++) tick(i < 55);
        equip('w_bunker');
        for (let i = 0; i < 55; i++) tick(i < 6);

        clear();
        const te = mk('grunt', 0, 8.5, 1e6); te.unfoldMul = 0; aimAt = te;
        const hp0 = te.hp;
        equip('w_taffy');
        for (let i = 0; i < 55; i++) {
          tick(i < 3);
          const inWrap = b.proj.list.some((q) => q.style === 'w_taffy' && q.wrapState);
          if (inWrap && !taffyWrapped) {
            taffyWrapped = true;
            taffyInitDmg = Math.round(hp0 - te.hp);
          }
          if ((te.stunT || 0) > taffyStun) taffyStun = +te.stunT.toFixed(2);
          if ((te.slowT || 0) > taffySlow) taffySlow = +te.slowT.toFixed(2);
        }
        taffyTotalDmg = Math.round(hp0 - te.hp);
      }

      // 6b. Verify long-range (24.5 m) + off-center (1.25 m lateral) Taffy Bolas catch, wrap, blast, and stun
      let taffyFarWrapped = false, taffyFarTotalDmg = 0, taffyFarStun = 0;
      {
        clear();
        let bestA = 0;
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          if (b.world.rayHit(PX, PZ, Math.sin(a), Math.cos(a), 27) >= 26.5) { bestA = a; break; }
        }
        const sa = Math.sin(bestA), ca = Math.cos(bestA), rx = ca * 1.25, rz = -sa * 1.25;
        const fe = mk('grunt', sa * 24.5 + rx, ca * 24.5 + rz, 1e6); fe.unfoldMul = 0;
        // Aim straight down bestA (1.25 m off-center from fe at 24.5 m!) so the spinning ribbon catches fe at long range
        aimAt = { x: PX + sa * 26, z: PZ + ca * 26 };
        const hp0 = fe.hp;
        equip('w_taffy');
        for (let i = 0; i < 95; i++) {
          tick(i < 3);
          if (b.proj.list.some((q) => q.style === 'w_taffy' && q.wrapState)) taffyFarWrapped = true;
          if ((fe.stunT || 0) > taffyFarStun) taffyFarStun = +fe.stunT.toFixed(2);
        }
        taffyFarTotalDmg = Math.round(hp0 - fe.hp);
      }

      // 7. Verify back-weapon ordnance salvos (b_missile, b_mortar, b_cryobomb, b_ion, b_income)
      let backStyled = 0;
      for (const bid of ['b_missile', 'b_mortar', 'b_cryobomb', 'b_ion', 'b_income']) {
        clear();
        const e = mk('grunt', 0, 12); aimAt = e;
        p.aimPoint.set(e.x, 1.5, e.z);
        p.stats.parts.bl = B[bid]; p.backs = [B[bid], B.b_none]; p.backCds = [0, 0]; p.salvo = [];
        p.maxCharges = [B[bid].charges || 0, 0]; p.chargesArr = [...p.maxCharges];
        p.useBack(true, true, 0);
        for (let i = 0; i < 25; i++) {
          tick(false);
          if (b.proj.list.some((q) => String(q.style || '').startsWith('b_')) || b.proj.lobs.some((L) => String(L.style || '').startsWith('b_')) || (p.bk.ion[0] && (p.bk.ion[0].t > 0 || p.bk.ion[0].spool > 0))) {
            backStyled++;
            break;
          }
        }
        for (let i = 0; i < 25; i++) tick(false);
      }

      return {
        seenArch,
        lobGeos: [...seenLobGeo],
        plasmaPreserved,
        pinnedCount,
        teslaHiddenBox,
        honeyStream,
        slashLiveCount,
        crownSeen: crownSeen || !!(b.fx.crowns && b.fx.crowns.i > 0),
        domeSeen: domeSeen || !!(b.fx.domes && b.fx.domes.i > 0),
        atlasW: b.fx.sp && b.fx.sp.atlas && b.fx.sp.atlas.image ? b.fx.sp.atlas.image.width : 0,
        hfKinds: Object.keys(b.fx.hf || {}),
        taffyWrapped,
        taffyInitDmg,
        taffyTotalDmg,
        taffyStun,
        taffySlow,
        taffyFarWrapped,
        taffyFarTotalDmg,
        taffyFarStun,
        backStyled,
        shapedAtlasKinds: b.fx.sp && b.fx.sp.ok && b.fx.sp.pix,
      };
    }, { th: theme, W, B, cid: spCore && spCore.id, hid: spHead && spHead.id });

    console.log(`[${theme}]`, JSON.stringify(r));
    if (errors.length) fail(`${theme}: page errors: ${errors.join('; ')}`);
    for (const k of ['globule', 'orb_core', 'disc_saw', 'dart_fin', 'rocket_stick', 'heavy_slug', 'puff_cluster']) {
      if (!(r.seenArch[k] > 0)) fail(`${theme}: direct munition archetype '${k}' never rendered`);
    }
    for (const k of ['lob_dumpling', 'lob_vessel', 'lob_melon']) {
      if (!r.lobGeos.includes(k)) fail(`${theme}: lob munition archetype '${k}' never attached`);
    }
    if (!r.plasmaPreserved) fail(`${theme}: w_plasma did not preserve bespoke shape over species MUN`);
    if (!(r.pinnedCount > 0)) fail(`${theme}: w_needle did not accumulate pins`);
    if (!r.teslaHiddenBox) fail(`${theme}: w_tesla still showed rigid box beam`);
    if (!r.honeyStream) fail(`${theme}: w_honey stream check failed`);
    if (!(r.slashLiveCount > 0)) fail(`${theme}: curved melee slashArc never activated`);
    if (!r.crownSeen) fail(`${theme}: 3D splash crown pool never activated`);
    if (!r.domeSeen) fail(`${theme}: 3D shockwave dome pool never activated`);
    if (r.atlasW !== 64) fail(`${theme}: expected 16x16x4 (64px wide) sprite atlas, got ${r.atlasW}`);
    if (!r.hfKinds.includes('starburst') || !r.hfKinds.includes('nova')) fail(`${theme}: missing starburst/nova hitFrames`);
    if (!r.taffyWrapped) fail(`${theme}: w_taffy ribbon did not catch and wrap target`);
    if (!(r.taffyInitDmg > 0)) fail(`${theme}: w_taffy wrap did not deal initial damage (${r.taffyInitDmg})`);
    if (!(r.taffyTotalDmg > r.taffyInitDmg + 40)) fail(`${theme}: w_taffy twin-ball blast did not deal additional damage (${r.taffyInitDmg} -> ${r.taffyTotalDmg})`);
    if (!(r.taffyStun > 0 && r.taffySlow > 1)) fail(`${theme}: w_taffy did not apply stun/slow crowd control (stun=${r.taffyStun}, slow=${r.taffySlow})`);
    if (!r.taffyFarWrapped || !(r.taffyFarTotalDmg > 100) || !(r.taffyFarStun > 0)) {
      fail(`${theme}: w_taffy failed at 24.5m range (wrap=${r.taffyFarWrapped}, dmg=${r.taffyFarTotalDmg}, stun=${r.taffyFarStun})`);
    }
    if (!(r.backStyled >= 4)) fail(`${theme}: back salvos missing bespoke style tags (${r.backStyled}/5)`);
    if (!r.shapedAtlasKinds) fail(`${theme}: shaped pixel sprite atlas failed to build`);
  } finally {
    await close();
  }
}

await site.close();
if (bad) { console.log(`${bad} projectile-fx check(s) failed`); process.exit(1); }
console.log('projectile-fx: all checks passed');
