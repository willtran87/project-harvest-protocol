// @ts-check
// Headless browser gameplay verification for the Back Weapons & Tactical Packs Overhaul.
// Verifies all 12 new back units, overhauled existing packs, dual-mount (bl+br) stacking/fixes,
// k_ordnance / k_demo / BTRAIT ecosystem synergies, and Hangar comparison chips in both Cozy & War layers.
//   node tests/backs.browser.mjs [--dist=<folder>] [--layers=horror,cozy]
import { open, serve } from './lib/headless.mjs';
import { PART_LIST, PARTS, computeStats, DEFAULT_LOADOUT } from '../src/mech/parts.js';
import { applyMods } from '../src/mech/mods.js';
import { partChips, againstTags } from '../src/ui/hangar-chips.js';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DIST = arg('dist', process.env.HP_DIST || 'dist'), LAYERS = arg('layers', 'horror,cozy').split(',');

let bad = 0;
const fail = (m) => { bad++; console.log('  FAIL ' + m); };
const ok = (cond, msg) => { if (!cond) fail(msg); };

// ---- 1. Pure data, dual-stacking, trait, perk & Hangar chip checks ----
{
  const backs = PART_LIST.filter((p) => p.kind === 'back' && p.id !== 'b_none');
  ok(backs.length >= 44, `expected >= 44 non-empty back units, got ${backs.length}`);
  const missingTrait = backs.filter((p) => !p.traits || !p.traits.length).map((p) => p.id);
  ok(missingTrait.length === 0, `back units missing cuisine traits: ${missingTrait.join(', ')}`);

  // Dual-mount passive stacking on b_boost, b_cool, b_autoload
  const s0 = computeStats({ ...DEFAULT_LOADOUT, bl: 'b_none', br: 'b_none' });
  const s1 = computeStats({ ...DEFAULT_LOADOUT, bl: 'b_boost', br: 'b_none' });
  const s2 = computeStats({ ...DEFAULT_LOADOUT, bl: 'b_boost', br: 'b_boost', legs: 'legs_tread' });
  const s2Base = computeStats({ ...DEFAULT_LOADOUT, bl: 'b_none', br: 'b_none', legs: 'legs_tread' });
  ok(s1.speed > s0.speed * 1.06 && s2.speed > s2Base.speed * 1.13, `dual b_boost speed stacking failed: ${s1.speed} vs ${s2.speed}`);
  ok(s2.regen > s2Base.regen * 1.48, `dual b_boost regen stacking failed: ${s2.regen}`);

  const c1 = computeStats({ ...DEFAULT_LOADOUT, bl: 'b_cool', br: 'b_none' });
  const c2 = computeStats({ ...DEFAULT_LOADOUT, bl: 'b_cool', br: 'b_cool' });
  ok(c2.cooling > c1.cooling * 1.25 && c2.heatCap === c1.heatCap + 30, `dual b_cool cooling/heatCap failed: ${c1.cooling} -> ${c2.cooling}`);

  const a1 = applyMods(computeStats({ ...DEFAULT_LOADOUT, bl: 'b_autoload', br: 'b_none' }), 'p_tortoise', []);
  const a2 = applyMods(computeStats({ ...DEFAULT_LOADOUT, bl: 'b_autoload', br: 'b_autoload' }), 'p_tortoise', []);
  ok(a1.chargeMul >= 1.14 && a2.chargeMul >= 1.29, `b_autoload chargeMul stacking failed: ${a1.chargeMul}, ${a2.chargeMul}`);

  const ord = applyMods(computeStats({ ...DEFAULT_LOADOUT, perk: 'k_ordnance' }), 'p_tortoise', []);
  ok(ord.backMul >= 1.27 && ord.backChargeAdd === 1, `k_ordnance perk failed: backMul=${ord.backMul}, chAdd=${ord.backChargeAdd}`);

  // Hangar comparison chips & matchup tags in both Cozy (0) and War (1)
  for (const ti of [0, 1]) {
    const chIon = partChips(PARTS.b_ion, 'bl', DEFAULT_LOADOUT, ti);
    ok(chIon.length >= 5, `b_ion should have rich Hangar chips (ti=${ti}), got ${chIon.length}`);
    const chRail = partChips(PARTS.b_railpack, 'bl', DEFAULT_LOADOUT, ti);
    ok(chRail.some((c) => String(c.v).includes('×2')), `b_railpack should show ×2 charges chip (ti=${ti})`);
    ok(againstTags(PARTS.b_railpack, ti).length > 0 && againstTags(PARTS.b_ion, ti).length > 0, `offensive back units should have matchup tags (ti=${ti})`);
  }
}

const B = {};
for (const p of PART_LIST) if (p.kind === 'back') B[p.id] = JSON.parse(JSON.stringify(p));

// ---- 2. Live battle runtime checks across both Cozy and War layers ----
const site = await serve(DIST);
try {
  for (const theme of LAYERS) {
    const { page, errors, close } = await open(site.url);
    try {
      const r = await page.evaluate(async ({ th, B }) => {
        const hp = /** @type {any} */ (window).__hp, app = hp.app;
        hp.theme(th); if (hp.unlockAll) hp.unlockAll();

        const bootWith = async (lo) => {
          Object.assign(app.save.loadout, {
            legs: 'legs_tread', core: 'core_bento', head: 'head_std', arms: 'arms_std',
            wl: 'w_pea', wr: 'w_auto', bl: 'b_none', br: 'b_none', perk: 'k_ordnance', ...lo,
          });
          await hp.start('m1'); hp.hold(true);
          const b = app.battle, p = b.player;
          if (b.drops) b.drops.skip();
          b.state = 'play'; p.control = true; p.y = 0; b.cine.vhMul = 1;
          for (let i = 0; i < 20; i++) { p.hp = p.maxHp; p.alive = true; p.control = true; p.energy = p.maxEnergy; p.rollCrit = () => false; hp.step(1 / 60, 1, false); }
          if (b.director) { b.director.reinforce = () => {}; b.director.squads.length = 0; }
          return { b, p };
        };

        const out = {};

        // Boot 1: Dual b_drone (tests twin drone spawn + active focus rocket salvo)
        {
          const { b, p } = await bootWith({ bl: 'b_drone', br: 'b_drone' });
          b.px.screenToGround = () => {};
          let Enemy = null;
          for (const e of b.enemies) if (e.mech && e.constructor && e.constructor.name !== 'Object') { Enemy = e.constructor; break; }
          const dummy = new Enemy(b, 'turret', p.x + 90, p.z, { plain: true, noMod: true, noSquad: true, noDrop: true });
          dummy.cd = 99999; b.enemies.push(dummy);
          const clear = () => {
            for (const e of b.enemies) if (e.alive && e !== dummy) { e.alive = false; if (e.mech) e.mech.root.visible = false; }
            if (b.enemyTargets) b.enemyTargets = [dummy];
            b.pending.length = 0; b.proj.clear(); if (b.zones) b.zones.list.length = 0;
          };
          const PX = p.x, PZ = p.z;
          const mk = (type, dx, dz, hpVal = 5000) => {
            const e = new Enemy(b, type, PX + dx, PZ + dz, { plain: true, noMod: true, noSquad: true, noDrop: true });
            b.enemies.push(e); if (b.enemyTargets) b.enemyTargets.push(e);
            e.maxHp = e.hp = hpVal; e.cd = 99999; e.qcd = 99; return e;
          };
          const step = (n = 1) => {
            for (let i = 0; i < n; i++) { p.hp = p.maxHp; p.alive = true; p.control = true; p.energy = p.maxEnergy; dummy.hp = dummy.maxHp; dummy.cd = 99999; hp.step(1 / 60, 1, false); if (b.state !== 'play') b.state = 'play'; }
          };
          const equip = (bl, br = 'b_none') => {
            p.stats.parts.bl = B[bl]; p.stats.parts.br = B[br];
            p.backs = [B[bl], B[br]]; p.backCds = [0, 0]; p.salvo = [];
            if (bl !== 'b_drone' && br !== 'b_drone' && p.drones) p.drones.length = 0;
            const chAdd = p.stats.backChargeAdd || 0;
            p.maxCharges = p.backs.map((x) => (x.charges ? x.charges + chAdd : 0));
            p.chargesArr = [...p.maxCharges]; p.chargeRegen = [0, 0];
            p.x = PX; p.z = PZ; p.vx = 0; p.vz = 0; p.aim = 0;
          };

          out.dualDrones = p.drones ? p.drones.length : 0;
          clear();
          const de = mk('grunt', 0, 10); p.aimPoint.set(de.x, 1.5, de.z);
          p.backCds[0] = 0; p.useBack(true, true, 0); step(35);
          out.droneMark = de.markT > 0 && de.hp < de.maxHp;

          // Check B: b_ion sweeping shoulder mega-beam pierces line, shreds armour, vaporizes hostile shots
          clear(); equip('b_ion');
          const e1 = mk('grunt', 0, 9), e2 = mk('grunt', 0, 15);
          p.aimPoint.set(PX, 1.5, PZ + 15);
          b.proj.spawn({ team: 1, kind: 'bullet', x: PX, y: 1.5, z: PZ + 6, ang: Math.PI, speed: 2, life: 4, dmg: 20, color: 0xff0000 });
          p.useBack(true, true, 0); step(50);
          out.ion = { hitBoth: e1.hp < e1.maxHp && e2.hp < e2.maxHp, shred: (e1.shredT || 0) > 0, clearedShot: b.proj.list.filter((q) => q.team === 1 && !q.dead).length === 0 };

          // Check C: b_railpack + k_ordnance gives 3 charges (2 + 1), pierces & breaks shield guard
          clear(); equip('b_railpack');
          const sh = mk('shield', 0, 12); sh.guard = 400;
          const chStart = p.chargesArr[0];
          p.aimPoint.set(sh.x, 1.5, sh.z);
          p.useBack(true, true, 0);
          out.railpack = { chargesWithPerk: chStart, guardBroken: (sh.guard || 0) === 0 && (sh.plateOffT || 0) > 0, hurt: sh.hp < sh.maxHp };

          // Check D: b_gatturret autonomous over-shoulder tracking rotary
          clear(); equip('b_gatturret');
          const ge = mk('grunt', 0, 4.5); p.aim = 0; p.useBack(true, true, 0); step(35);
          out.gatturret = ge.hp < ge.maxHp;

          // Check E: b_grapple yanks light hostile cluster to player's front AND zips player to heavy
          clear(); equip('b_grapple');
          const g1 = mk('grunt', 0, 13), g2 = mk('grunt', 2, 13.5);
          p.aimPoint.set(g1.x, 1.5, g1.z); p.useBack(true, true, 0); step(22);
          const pulledDist = Math.hypot(g1.x - p.x, g1.z - p.z);
          clear(); equip('b_grapple');
          const hv = mk('heavy', 0, 14);
          p.aimPoint.set(hv.x, 1.5, hv.z); p.useBack(true, true, 0); step(24);
          const zippedDist = Math.hypot(p.x - hv.x, p.z - hv.z);
          out.grapple = { pulledDist: +pulledDist.toFixed(1), zippedDist: +zippedDist.toFixed(1), hvHurt: hv.hp < hv.maxHp };

          // Check F: b_carpet vector fire-wall canisters & burn zones
          clear(); equip('b_carpet');
          const ce = mk('grunt', 0, 11); p.aimPoint.set(ce.x, 1.5, ce.z);
          p.useBack(true, true, 0); step(40);
          out.carpet = { hurt: ce.hp < ce.maxHp, alight: (ce.burnT || 0) > 0, zones: b.zones.list.filter((z) => z.type === 'burn').length };

          // Check G: b_cryobomb flash-freezes standard target solid
          clear(); equip('b_cryobomb');
          const fe = mk('grunt', 0, 6.5); fe.spdK = 0; p.aimPoint.set(fe.x, 1.5, fe.z);
          p.useBack(true, true, 0); step(64);
          out.cryobomb = { hurt: fe.hp < fe.maxHp, frozen: !!(fe._st && fe._st.frozenT > b.time) };

          // Check H: b_tether gravity pylon pulls & shocks
          clear(); equip('b_tether');
          const te = mk('grunt', 5.5, 10); p.aimPoint.set(PX, 1.5, PZ + 10);
          p.useBack(true, true, 0); step(15);
          out.tether = { pulledCloser: Math.abs(te.x - PX) < 4.5, shocked: !!(te._st && te._st.shockT > b.time) };

          // Check I: b_flak passive shot-zap + active airburst bonus vs flyers
          clear(); equip('b_flak');
          const flakShot = b.proj.spawn({ team: 1, kind: 'bullet', x: PX + 2, y: 1.8, z: PZ + 3, ang: 0, speed: 1, life: 5, dmg: 15, color: 0xff0000 });
          p.bk.flakT = 0; step(5);
          const zapped = !!(flakShot && (flakShot.dead || !b.proj.list.includes(flakShot)));
          const fl = mk('drone', 0, 10); p.aimPoint.set(fl.x, 1.5, fl.z); p.useBack(true, true, 0); step(35);
          out.flak = { zapped, airHurt: fl.hp < fl.maxHp };

          // Check J: b_jetslam vaults player to cursor & breaches shield wall
          clear(); equip('b_jetslam');
          const je = mk('shield', 0, 12); p.aimPoint.set(je.x, 1.5, je.z);
          p.useBack(true, true, 0); step(34);
          out.jetslam = { moved: Math.hypot(p.x - je.x, p.z - je.z) < 4.5, hurt: je.hp < je.maxHp, breached: (je.plateOffT || 0) > 0 };

          // Check K: b_autoload instant reload + zero-ammo Belted Overdrive
          clear(); equip('b_autoload');
          const g0 = p.guns[0]; g0.mag = 1; g0.reloadT = 1.1; p.heat = 60;
          p.useBack(true, true, 0);
          const reloaded = g0.reloadT === 0 && g0.mag === g0.def.mag.n && p.heat < 30;
          const ae = mk('grunt', 0, 10); p.aimPoint.set(ae.x, 1.5, ae.z);
          g0.fireOne();
          out.autoload = { reloaded, zeroAmmoSpent: g0.mag === g0.def.mag.n };

          // Check M: b_amp status contagion spreads burn on kill
          clear(); equip('b_amp');
          const k1 = mk('grunt', 0, 7, 50), k2 = mk('grunt', 3, 7, 5000);
          p.useBack(true, true, 0); k1.burnT = 3; k1.burnDps = 25;
          b.damage(k1, 999, { x: k1.x, z: k1.z, y: 1.5, kind: 'bullet' });
          p.onKill(k1);
          out.amp = { spreadBurn: (k2.burnT || 0) > 0 };
        }

        // Boot 2: b_bitrack + b_cover (verifies pre-warmed Funnel Pod meshes & Barricade deployment)
        {
          const { b, p } = await bootWith({ bl: 'b_bitrack', br: 'b_none' });
          let Enemy = null;
          for (const e of b.enemies) if (e.mech && e.constructor && e.constructor.name !== 'Object') { Enemy = e.constructor; break; }
          const be = new Enemy(b, 'grunt', p.x, p.z + 10, { plain: true, noMod: true, noSquad: true, noDrop: true });
          b.enemies.push(be); be.maxHp = be.hp = 5000;
          p.useBack(true, true, 0); hp.step(1 / 60, 1, false);
          const hpBefore = be.hp; p.onHit(be, false, false);
          out.bitrack = { funnelHits: be.hp < hpBefore };
        }

        // Boot 3: Dual b_cover (verifies 2 simultaneous independent walls!)
        {
          const { p } = await bootWith({ bl: 'b_cover', br: 'b_cover' });
          p.aim = 0; p.useBack(true, true, 0);
          p.aim = 1.3; p.useBack(true, true, 1);
          out.dualCover = { twoWalls: !!(p.fx.covers[0]?.on && p.fx.covers[1]?.on && Math.hypot(p.fx.covers[0].x - p.fx.covers[1].x, p.fx.covers[0].z - p.fx.covers[1].z) > 1.5) };
        }

        return out;
      }, { th: theme, B });

      ok(errors.length === 0, `[${theme}] console/page errors: ${errors.join('; ')}`);
      ok(r.dualDrones === 2, `[${theme}] expected 2 drones with dual b_drone, got ${r.dualDrones}`);
      ok(r.droneMark, `[${theme}] b_drone active focus salvo failed`);
      if (r.ion) {
        ok(r.ion.hitBoth && r.ion.shred && r.ion.clearedShot, `[${theme}] b_ion failed: ${JSON.stringify(r.ion)}`);
        ok(r.railpack.chargesWithPerk === 3 && r.railpack.guardBroken && r.railpack.hurt, `[${theme}] b_railpack failed: ${JSON.stringify(r.railpack)}`);
        ok(r.gatturret, `[${theme}] b_gatturret failed to track/damage`);
        ok(r.grapple.pulledDist < 5.5 && r.grapple.zippedDist < 5.0 && r.grapple.hvHurt, `[${theme}] b_grapple failed: ${JSON.stringify(r.grapple)}`);
        ok(r.carpet.hurt && r.carpet.alight && r.carpet.zones >= 3, `[${theme}] b_carpet failed: ${JSON.stringify(r.carpet)}`);
        ok(r.cryobomb.hurt && r.cryobomb.frozen, `[${theme}] b_cryobomb failed: ${JSON.stringify(r.cryobomb)}`);
        ok(r.tether.pulledCloser && r.tether.shocked, `[${theme}] b_tether failed: ${JSON.stringify(r.tether)}`);
        ok(r.flak.zapped && r.flak.airHurt, `[${theme}] b_flak failed: ${JSON.stringify(r.flak)}`);
        ok(r.jetslam.moved && r.jetslam.hurt && r.jetslam.breached, `[${theme}] b_jetslam failed: ${JSON.stringify(r.jetslam)}`);
        ok(r.autoload.reloaded && r.autoload.zeroAmmoSpent, `[${theme}] b_autoload failed: ${JSON.stringify(r.autoload)}`);
        ok(r.bitrack.funnelHits, `[${theme}] b_bitrack funnel cross-beam failed`);
        ok(r.amp.spreadBurn, `[${theme}] b_amp status contagion failed`);
        ok(r.dualCover.twoWalls, `[${theme}] dual b_cover failed to place two independent walls`);
      }
      console.log(`[${theme}] back-unit checks passed`);
    } finally {
      await close();
    }
  }
} finally {
  site.close();
}

if (bad) { console.log(`${bad} failure(s)`); process.exit(1); }
console.log('backs.browser: all checks passed');
