// @ts-check
// End-to-end headless browser verification for Enemy Ordnance, Interactive Projectiles, Role Synergies, and Modifiers.
// Runs across both Cozy Market ('cozy') and War ('horror') layers against the built bundle.
import { open, serve } from './lib/headless.mjs';
import { PART_LIST } from '../src/mech/parts.js';

const arg = (k, d) => {
  const a = process.argv.find((x) => x.startsWith('--' + k + '='));
  return a ? a.slice(k.length + 3) : d;
};
const DIST = arg('dist', process.env.HP_DIST || 'dist');
const LAYERS = arg('layers', 'cozy,horror').split(',');
/** @type {Record<string, any>} */
const W = {};
for (const p of PART_LIST) if (p.kind === 'weapon') W[p.id] = JSON.parse(JSON.stringify(p));

const site = await serve(DIST);
let bad = 0;
const fail = (/** @type {string} */ m) => {
  bad++;
  console.log('  FAIL ' + m);
};

for (const theme of LAYERS) {
  const { page, errors, close } = await open(site.url);
  try {
    const r = await page.evaluate(async ({ th, W }) => {
      const hp = /** @type {any} */ (window).__hp, app = hp.app;
      hp.theme(th);
      if (hp.unlockAll) hp.unlockAll();
      Object.assign(app.save.loadout, {
        legs: 'legs_biped', core: 'core_std', head: 'head_std', arms: 'arms_std',
        wl: 'w_rail', wr: 'w_blade', bl: 'b_none', br: 'b_none',
      });
      await hp.start('m1');
      hp.hold(true);
      const b = app.battle, p = b.player, inp = app.input, px = app.px;
      if (b.drops) b.drops.skip();
      b.state = 'play';
      p.control = true;
      p.y = 0;
      b.cine.vhMul = 1;

      const keep = (vuln = false) => {
        p.hp = p.maxHp;
        p.alive = true;
        p.invulnT = vuln ? 0 : 1;
        p.shellT = 0;
        p.untargetable = false;
        p.heat = 0;
        p.energy = p.maxEnergy;
      };
      for (let i = 0; i < 40; i++) {
        keep();
        hp.step(1 / 60, 1, false);
      }

      let Enemy = null;
      for (const e of b.enemies) {
        if (e.mech && e.constructor && e.constructor.name !== 'Object') {
          Enemy = e.constructor;
          break;
        }
      }
      const anchor = new Enemy(b, 'turret', p.x + 95, p.z, { plain: true, noMod: true, noSquad: true, noDrop: true });
      b.enemies.push(anchor);
      if (b.director) {
        b.director.reinforce = () => {};
        b.director.squads.length = 0;
        b.director.intro = null;
        b.director.introQ = [];
      }
      if (b.world && b.world.obstacles) {
        for (const ob of b.world.obstacles) {
          if (Math.hypot(ob.x - p.x, ob.z - p.z) < 32) ob.alive = false;
        }
      }
      if (b.structs && b.structs.buildings) {
        for (const B of b.structs.buildings) B.roofDown = true;
      }

      const PX = p.x, PZ = p.z;
      const V = new (p.mech.root.position.constructor)(), S = { x: 0, y: 0 };
      /** @type {Array<{ e: any, x: number, z: number, free?: boolean }>} */
      let held = [];
      /** @type {{ x: number, z: number } | null} */
      let aimAt = null;

      const clear = () => {
        for (const e of b.enemies) {
          if (e.alive && e !== anchor) {
            e.alive = false;
            if (e.mech) e.mech.root.visible = false;
          }
        }
        b.pending.length = 0;
        b.proj.clear();
        if (b.zones) b.zones.list.length = 0;
        if (p._ePips) p._ePips.length = 0;
        held = [];
      };

      const mk = (/** @type {string} */ type, /** @type {number} */ dx, /** @type {number} */ dz, opts = {}) => {
        const e = new Enemy(b, type, PX + dx, PZ + dz, { plain: true, noMod: true, noSquad: true, noDrop: true, ...opts });
        e.state = 'fight';
        e.untargetable = false;
        e.unfoldMul = 0;
        e._arrT = -1;
        e.los = true;
        e.losT = 10;
        b.enemies.push(e);
        held.push({ e, x: e.x, z: e.z });
        return e;
      };

      const stepN = (n = 1, vuln = false) => {
        for (let i = 0; i < n; i++) {
          for (const h of held) {
            if (!h.e.alive || h.free) continue;
            h.e.x = h.x;
            h.e.z = h.z;
            h.e.vx = h.e.vz = 0;
            h.e.los = true;
            h.e.losT = 10;
          }
          p.x = PX;
          p.z = PZ;
          p.vx = p.vz = 0;
          keep(vuln);
          anchor.hp = anchor.maxHp;
          if (aimAt) {
            V.set(aimAt.x, 1.4, aimAt.z);
            px.worldToScreen(V, S);
            inp.mx = S.x;
            inp.my = S.y;
            inp.padAim = false;
          }
          hp.step(1 / 60, 1, false);
          if (b.state !== 'play') b.state = 'play';
        }
      };

      /** @type {Record<string, boolean>} */
      const checks = {};

      // 1. Hostile 3D archPools & lobPool geometries + specialist authentic weapons
      clear();
      const gE = mk('grunt', 0, 12);
      const sE = mk('shield', 4, 12);
      const mE = mk('mortar', -4, 20);
      const lobE = mk('a_lobber', 4, 16);
      const xMort = mk('x_mortar', 0, 22);
      const specBurrow = mk('a_burrow', 8, 12);
      const specLaser = mk('a_laser', -8, 12);
      checks.specialistLoadouts = specBurrow.def.lo.wl === 'w_mole' && specLaser.def.lo.wr === 'w_prism';

      gE.mcd = sE.mcd = mE.mcd = lobE.mcd = xMort.mcd = 99;
      gE.shoot(Math.PI, { side: -1 });
      sE.shoot(Math.PI, { side: 1 });
      mE.sg = { st: 2, t: 0, n: 0, cd: 99, ck: 99, ok: true, x: PX, z: PZ, rig: null, ring: null };
      xMort.sg = { st: 2, t: 0, n: 0, cd: 99, ck: 99, ok: true, x: PX, z: PZ, rig: null, ring: null };
      lobE.lobCd = 0;
      stepN(3);
      const usedArchs = Object.entries(b.proj.archPools).filter(([, pool]) => /** @type {any} */ (pool).n > 0).map(([k]) => k);
      const lobGeos = b.proj.lobs.filter((/** @type {any} */ L) => L.team === 1).map((/** @type {any} */ L) => {
        for (const [gk, geo] of Object.entries(b.proj.geos)) if (L.mesh.geometry === geo) return gk;
        return 'unknown';
      });
      checks.hostile3DArchs = usedArchs.includes('dart_fin') && usedArchs.includes('disc_saw');
      checks.hostile3DLobs = lobGeos.includes('lob_vessel') && lobGeos.includes('lob_dumpling') && lobGeos.includes('lob_melon');

      // 2. Shoot-to-Detonate Simmer Orb + airpop bounty
      clear();
      const hv = mk('heavy', 0, 11);
      const escort = mk('grunt', 1.8, 9.2);
      const escortHp0 = escort.hp;
      hv.aim = Math.PI;
      hv._hvN = 1;
      hv.cd = 0;
      hv.cd2 = 99;
      hv.mcd = 99;
      if (hv.sup) hv.sup = null;
      hv.supCd = 99;
      stepN(2);
      const orb = b.proj.list.find((/** @type {any} */ q) => q.team === 1 && q.orbHp > 0);
      if (orb) {
        b.proj.spawn({
          team: 0, kind: 'bullet', x: orb.x, y: orb.y, z: orb.z - 0.6,
          ang: 0, speed: 40, life: 0.5, dmg: 60, r: 0.4, wid: 0.2, len: 0.6,
        });
        stepN(3);
      }
      checks.simmerOrbPop = !!orb && orb.dead && escort.hp < escortHp0 && (b.armour.paid.airpop || 0) >= 1;

      // 3. Parriable Glint Round melee clash reflection + guard crack + reflect bounty
      clear();
      const hv2 = mk('heavy', 0, 8.2);
      hv2.mcd = 99;
      hv2.cd = 99;
      hv2.cd2 = 99;
      hv2.supCd = 99;
      hv2.maxHp = hv2.hp = 2000;
      stepN(3);
      const gd0 = hv2.gd ? hv2.gd.v : 0;
      const hm = hv2.mech.muzzle(1, V);
      hv2.shoot(Math.atan2(PX - hm.x, PZ - hm.z), { side: 1, kind: 'shell', dmg: 30, speed: 14, wid: 0.5, len: 0.8, r: 0.4, parryable: true });
      let sawReflect = false;
      for (let i = 0; i < 45; i++) {
        const gl = b.proj.list.find((/** @type {any} */ q) => q.team === 1 && q.parryable && !q.dead);
        if (gl && Math.hypot(gl.x - PX, gl.z - PZ) < 3.5) {
          aimAt = { x: hv2.x, z: hv2.z };
          p.aim = Math.atan2(gl.x - PX, gl.z - PZ);
          p.clashCd = 0;
          p.guns[1].def = W.w_blade;
          p.guns[1]._mFresh = true;
          p.melee(p.guns[1], 40, false);
          sawReflect = b.proj.list.some((/** @type {any} */ q) => q.team === 0 && q.epReflected);
          break;
        }
        stepN(1);
      }
      stepN(24);
      checks.glintReflect = sawReflect && gd0 > 0 && (!hv2.gd || hv2.gd.v < gd0) && (b.armour.paid.reflect || 0) >= 1;

      // 4. Apex-Hover Cutter Wheel hover & return obstacle break
      clear();
      const sh = mk('shield', 3.4, 9.5);
      sh.mcd = 99;
      sh.qcd = 99;
      sh.aim = Math.PI;
      sh._shN = 2;
      sh.cd = 0;
      stepN(2);
      sh.cd = 99;
      const wheel = b.proj.list.find((/** @type {any} */ q) => q.cutterPhase !== undefined);
      let hovered = false, shattered = false;
      if (wheel) {
        wheel.ang = Math.PI;
        wheel.vx = 0;
        wheel.vz = -wheel.speed;
        for (let i = 0; i < 85; i++) {
          stepN(1);
          if (wheel.cutterPhase === 1 && wheel.vx === 0 && wheel.vz === 0) hovered = true;
          if (wheel.cutterPhase === 2) break;
        }
        const ob = { x: wheel.x + Math.sin(wheel.ang) * 2.4, z: wheel.z + Math.cos(wheel.ang) * 2.4, hx: 1.5, hz: 1.5, h: 3.0, alive: true, colors: [0x888888] };
        b.world.obstacles.push(ob);
        for (let i = 0; i < 30; i++) {
          stepN(1);
          if (!b.proj.list.includes(wheel)) {
            shattered = true;
            break;
          }
        }
        ob.alive = false;
      }
      checks.cutterWheel = !!wheel && hovered && shattered;

      // 5. Timed Air-Split Canister & Stuck Pip dash shedding
      clear();
      const flk = mk('flak', 4, 9.5);
      flk.aim = Math.PI;
      flk._flakN = 2;
      flk.cd = 0;
      flk.mcd = 99;
      stepN(2);
      const can = b.proj.list.find((/** @type {any} */ q) => q.airSplitDist > 0);
      let splitSubs = 0;
      if (can) {
        for (let i = 0; i < 55; i++) {
          stepN(1);
          const subs = b.proj.list.filter((/** @type {any} */ q) => q.epSub);
          if (subs.length >= 5) {
            splitSubs = subs.length;
            break;
          }
        }
      }
      checks.airSplitCanister = splitSubs >= 5;

      clear();
      const car = mk('carrier', 0, 5.2);
      car.cd = 99;
      car.cd2 = 99;
      car.mcd = 99;
      const cm = car.mech.muzzle(-1, V);
      car.shoot(Math.atan2(PX - cm.x, PZ - cm.z), { side: -1, speed: 22, dmg: 10, stickPip: true });
      let stuck = false;
      for (let i = 0; i < 35; i++) {
        stepN(1, true);
        if (p._ePips && p._ePips.length > 0) {
          stuck = true;
          break;
        }
      }
      p.dashT = 0.22;
      p.dashX = 1;
      p.dashZ = 0;
      stepN(2, true);
      p.dashT = 0;
      checks.stuckPipShed = stuck && (!p._ePips || p._ePips.length === 0);

      // 6. Synergies & Ordnance Modifiers (Prism Refraction, Surface Ignition, Conductor Interrupt, Ricochet/Cluster)
      clear();
      const wallAlly = mk('shield', 0, 10);
      wallAlly.aim = Math.PI;
      const prism = mk('a_laser', 0, 15);
      prism.lzCd = 0;
      prism.mcd = 99;
      stepN(3);
      const hasRefract = !!(prism._lz && prism._lz.wall === wallAlly && prism._lz.rhs && prism._lz.rhs.length === 3);
      wallAlly.stunT = 1.5;
      stepN(2);
      const refractBroke = !!(prism._lz && prism._lz.wall === null);
      checks.prismRefraction = hasRefract && refractBroke;

      clear();
      b.zones.add({ x: PX + 3, z: PZ + 6, r: 2.5, t: 5, type: 'snare', team: 1 });
      const flm = mk('flamer', 3, 9);
      b.proj.spawn({ team: 1, kind: 'flame', style: 'w_chili', owner: flm, x: PX + 3, y: 1.4, z: PZ + 6, ang: Math.PI, speed: 12, life: 0.5, dmg: 5, color: 0xff7a2a, r: 0.7 });
      stepN(6);
      checks.surfaceIgnition = b.zones.list.some((/** @type {any} */ z) => z.team === 1 && z.type === 'burn');

      clear();
      const cond = mk('a_conduct', 0, 12);
      const choirGun = mk('grunt', 2.5, 11);
      cond.mcd = 99;
      choirGun.cd = 99;
      choirGun.mcd = 99;
      cond.beat = 0.01;
      stepN(2);
      const cuedChord = choirGun._chordBy === cond;
      cond.stunT = 1.2;
      stepN(2);
      const interruptedChord = choirGun._chordBy === null;
      checks.conductorChord = cuedChord && interruptedChord;

      clear();
      const ricE = mk('grunt', -4, 10, { noMod: false, mod: 'ricochet' });
      const cluE = mk('grunt', 4, 10, { noMod: false, mod: 'cluster' });
      cluE.shoot(Math.PI, { life: 0.05, speed: 10 });
      stepN(6);
      const cluSubs = b.proj.list.filter((/** @type {any} */ q) => q.epSub).length;
      checks.ordnanceModifiers = !!(ricE.mod && ricE.mod.k === 'ricochet' && ricE.mod.m && cluE.mod && cluE.mod.k === 'cluster' && cluSubs >= 3);

      return { checks };
    }, { th: theme, W });

    console.log(`[${theme}]`, JSON.stringify(r.checks));
    for (const [k, ok] of Object.entries(r.checks)) {
      if (!ok) fail(`${theme}: ${k}`);
    }
    if (errors.length) {
      for (const e of errors) fail(`${theme} console/page error: ${e}`);
    }
  } finally {
    await close();
  }
}

await site.close();
if (bad) {
  console.log(`${bad} failure(s) in enemy-ordnance.browser.mjs`);
  process.exit(1);
}
console.log('enemy-ordnance.browser.mjs: ALL CHECKS PASSED across cozy & horror');
