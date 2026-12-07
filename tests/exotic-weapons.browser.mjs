// @ts-check
// End-to-end headless browser verification for all 10 exotic spatial & physics-driven weapons
// across both Cozy (Market) and Horror (War) themes:
//   - 3D weapon model construction (BUILDERS) and Hangar stat chips
//   - 1. w_clacker:   Two-body tether clamp & midpoint collision slam + guard breach
//   - 2. w_onionring: Lobbed 6.2 m constricting corral hoop -> center pull + MARKED + crunch snap
//   - 3. w_yoyo:      Tethered spring-pendulum orbit slice + high-damage 1.85x recall
//   - 4. w_snowball:  Growing cryo-boulder (distance + swarmer scoop) + heavy CHILL shatter
//   - 5. w_puck:      Hovering disc + dash / off-hand slapshot rally (+50% damage per rally)
//   - 6. w_tripwire:  Multi-post taut clothesline wire -> stun + STICKY + snap-whip
//   - 7. w_kettle:    Enemy-to-enemy whistling steam / shock relay beam hitting squadmates between
//   - 8. w_ribbon:    Cursor-painted multi-segment vector slash behind front shields
//   - 9. w_spool:     Strafe-angle cocoon weaver -> stun + guard breach + STICKY piñata pop
//   - 10. w_mole:     Subterranean cover-bypassing chaser + manual release uppercut geyser
import { open, serve } from './lib/headless.mjs';
import { PART_LIST, PARTS, weaponDps } from '../src/mech/parts.js';
import { modWeapon } from '../src/mech/extras-data.js';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DIST = arg('dist', process.env.HP_DIST || 'dist'), LAYERS = arg('layers', 'cozy,horror').split(',');

const EXOTIC_IDS = [
  'w_clacker', 'w_onionring', 'w_yoyo', 'w_snowball', 'w_puck',
  'w_tripwire', 'w_kettle', 'w_ribbon', 'w_spool', 'w_mole',
];

const W = {};
for (const p of PART_LIST) if (p.kind === 'weapon') W[p.id] = JSON.parse(JSON.stringify(p));
W.w_spool_quick = JSON.parse(JSON.stringify(modWeapon(PARTS.w_spool, PARTS.m_quick)));
W.w_ribbon_wide = JSON.parse(JSON.stringify(modWeapon(PARTS.w_ribbon, PARTS.m_wide)));

let bad = 0;
const fail = (m) => { bad++; console.log('  FAIL ' + m); };
const check = (cond, msg) => { if (!cond) fail(msg); };

// Static DPS & Seasoning sanity check across all 10 exotic weapons
for (const id of EXOTIC_IDS) {
  const w = /** @type {any} */ (PARTS[id]);
  check(w && w.kind === 'weapon' && w.exotic, `missing exotic weapon ${id}`);
  const baseDps = weaponDps(w);
  const heavyDps = weaponDps(modWeapon(w, PARTS.m_heavy));
  check(baseDps > 40 && Number.isFinite(baseDps), `${id} invalid base DPS: ${baseDps}`);
  check(heavyDps > baseDps, `${id} m_heavy did not raise DPS (${baseDps} -> ${heavyDps})`);
  check(Array.isArray(w.traits) && w.traits.length > 0, `${id} missing culinary traits`);
}

const site = await serve(DIST);

for (const theme of LAYERS) {
  const { page, errors, close } = await open(site.url);
  try {
    const r = await page.evaluate(async ({ th, W, EXOTIC_IDS }) => {
      const hp = /** @type {any} */ (window).__hp, app = hp.app;
      hp.theme(th);
      if (hp.unlockAll) hp.unlockAll();

      // Verify all 10 3D models & Hangar 3D thumbnails build cleanly on showMech + Hangar UI
      const builtModels = {};
      let thumbOk = 0;
      for (let i = 0; i < EXOTIC_IDS.length; i += 2) {
        const idL = EXOTIC_IDS[i], idR = EXOTIC_IDS[i + 1];
        app.showMech.setLoadout({ ...app.save.loadout, wl: idL, wr: idR, ml: 'm_chili', mr: 'm_echo' });
        let wmodMounts = 0;
        app.showMech.root.traverse((o) => { if (o.name === 'wmodMount') wmodMounts++; });
        builtModels[idL] = wmodMounts >= 2;
        builtModels[idR] = wmodMounts >= 2;
      }
      for (const id of EXOTIC_IDS) {
        const u = app.ui.build.pic({ id, type: 'part', p: { kind: 'weapon' } });
        if (u && /^data:image\/(png|webp);base64,/.test(u) && u.length > 180) thumbOk++;
      }

      Object.assign(app.save.loadout, { legs: 'legs_biped', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: EXOTIC_IDS[0], wr: EXOTIC_IDS[1], ml: 'm_none', mr: 'm_none', bl: 'b_none', br: 'b_none' });
      await hp.start('m1', { warm: false });
      hp.hold(true);

      const b = app.battle, p = b.player, inp = app.input, px = app.px;
      /** @type {Record<string, any>} */
      const out = { builtAll: EXOTIC_IDS.every((id) => builtModels[id]) && thumbOk === 10, thumbOk, builtModels };

      const keep = () => { p.hp = p.maxHp; p.energy = p.maxEnergy; p.alive = true; p.control = true; p.y = 0; p.invulnT = 1; p.heat = 0; p.rollCrit = () => false; };
      for (let i = 0; i < 110; i++) { keep(); hp.step(1 / 60, 1, false); }

      let Enemy = null;
      for (const e of b.enemies) if (e.mech && e.constructor && e.constructor.name !== 'Object') { Enemy = e.constructor; break; }
      const sentry = new Enemy(b, 'turret', p.x + 90, p.z, { plain: true, noMod: true, noSquad: true, noDrop: true });
      b.enemies.push(sentry);

      const clear = () => {
        for (const e of b.enemies) {
          if (e.alive && e !== sentry) {
            e.alive = false;
            if (e.mech) e.mech.root.visible = false;
            else if (e.root) e.root.visible = false;
          }
        }
        b.pending.length = 0;
        b.proj.clear();
        if (b.zones) b.zones.list.length = 0;
      };
      clear();
      if (b.director) { b.director.reinforce = () => {}; b.director.squads.length = 0; b.director.intro = null; b.director.introQ = []; }

      const PX = p.x, PZ = p.z, V = new (p.mech.root.position.constructor)(), S = { x: 0, y: 0 };
      /** @type {any[]} */
      let pinned = [];
      /** @type {any} */
      let aimAt = null;
      let lockPlayer = true;

      const mk = (type, dx, dz, o = {}) => {
        const e = new Enemy(b, type, PX + dx, PZ + dz, { plain: true, noMod: true, noSquad: true, noDrop: true });
        e.unfoldMul = 0;
        e.untargetable = false;
        b.enemies.push(e);
        e.maxHp = e.hp = o.hp || 1e6;
        if (o.aim !== undefined) { e.aim = o.aim; e.heading = o.aim; }
        if (!o.loose) pinned.push({ e, x: e.x, z: e.z, aim: o.aim });
        else { e.vx = 0; e.vz = 0; e.qcd = 99; }
        return e;
      };

      const tick = (fire) => {
        for (const h of pinned) {
          const e = h.e;
          if (!e.alive) continue;
          e.x = h.x; e.z = h.z; e.vx = e.vz = e.kx = e.kz = 0; e.qcd = 99;
          e.aim = h.aim !== undefined ? h.aim : Math.atan2(PX - e.x, PZ - e.z);
          if (h.aim !== undefined) e.heading = h.aim;
        }
        for (const e of b.enemies) if (e.alive && e !== sentry) { e.qcd = 99; e.untargetable = false; }
        if (lockPlayer) { p.x = PX; p.z = PZ; p.vx = p.vz = 0; }
        keep();
        sentry.hp = sentry.maxHp;
        if (aimAt) {
          V.set(aimAt.x, 1.4, aimAt.z);
          px.worldToScreen(V, S);
          inp.mx = S.x; inp.my = S.y; inp.padAim = false;
          p.aimPoint.set(aimAt.x, 0, aimAt.z);
          p.aim = Math.atan2(aimAt.x - p.x, aimAt.z - p.z);
        }
        inp.autoFire(!!fire);
        hp.step(1 / 60, 1, false);
        if (b.state !== 'play') b.state = 'play';
      };
      const run = (n, fire) => { for (let i = 0; i < n; i++) tick(fire); };
      const fireOnce = () => {
        const s0 = g0.shotN || 0;
        for (let i = 0; i < 12 && (g0.shotN || 0) === s0; i++) tick(true);
      };

      const g0 = p.guns[0], g1 = p.guns[1];
      g1.update = () => {};
      if (g1.stop) g1.stop();

      const equip = (id) => {
        g0.stop();
        g0._moleP = null; g0._yoyoP = null; g0._rbOn = false; g0._rbPts = null;
        g0.def = W[id]; g0.cd = 0; g0.charge = 0; g0.spinV = 0; g0.tick = 0;
        g0.shotN = 0; g0.heldN = 0; g0.wmHeld = false;
      };
      const fresh = (id) => { inp.autoFire(false); clear(); pinned = []; aimAt = null; lockPlayer = true; p.x = PX; p.z = PZ; run(8, false); equip(id); };

      const log = [];
      const dmg0 = b.damage.bind(b);
      b.damage = (t, a, info = {}) => { const d = dmg0(t, a, info); log.push({ t, a, d, k: info.kind, time: b.time }); return d; };
      const hitsOn = (e) => log.filter((q) => q.t === e);

      // 1. w_clacker: hook Enemy A, hook Enemy B -> both yanked together into midpoint slam + guard breach!
      {
        fresh('w_clacker');
        const eA = mk('shield', -3.2, 10, { loose: true });
        const eB = mk('shield', 3.2, 10, { loose: true });
        const d0 = Math.hypot(eB.x - eA.x, eB.z - eA.z);
        log.length = 0;
        aimAt = eA; fireOnce(); run(22, false);
        g0.cd = 0;
        aimAt = eB; fireOnce(); run(35, false);
        const d1 = Math.hypot(eB.x - eA.x, eB.z - eA.z);
        out.clacker = {
          d0: +d0.toFixed(2), d1: +d1.toFixed(2),
          hitsA: hitsOn(eA).length, hitsB: hitsOn(eB).length,
          breached: (eA.plateOffT || 0) > b.time || (eB.plateOffT || 0) > b.time,
        };
      }

      // 2. w_onionring: lobs 6.2 m constricting hoop -> pulls outer enemy toward center + MARKS + snaps!
      {
        fresh('w_onionring');
        const eOuter = mk('grunt', 4.4, 12, { loose: true });
        log.length = 0;
        aimAt = { x: PX, z: PZ + 12 };
        fireOnce();
        run(115, false);
        const distCenter = Math.hypot(eOuter.x - PX, eOuter.z - (PZ + 12));
        out.onionring = {
          distAfter: +distCenter.toFixed(2),
          hits: hitsOn(eOuter).length,
          marked: !!(eOuter.markT > 0 || (eOuter._st && eOuter._st.markedT > b.time)),
        };
      }

      // 3. w_yoyo: hold to slice on pendulum tether, release to zip back at 1.85x recall!
      {
        fresh('w_yoyo');
        const e = mk('shield', 0, 9.5, { aim: Math.atan2(0, -1) }); // facing player with front shield!
        log.length = 0;
        aimAt = e;
        run(38, true);
        const orbitHits = hitsOn(e).slice();
        run(30, false); // release -> recall!
        const allHits = hitsOn(e);
        const maxOrbit = orbitHits.length ? Math.max(...orbitHits.map((h) => h.a)) : 0;
        const maxAll = allHits.length ? Math.max(...allHits.map((h) => h.a)) : 0;
        out.yoyo = { orbitN: orbitHits.length, totalN: allHits.length, recallRatio: maxOrbit > 0 ? +(maxAll / maxOrbit).toFixed(2) : 0 };
      }

      // 4. w_snowball: grows with distance & scoops light swarmers, then shatters CHILL on heavy!
      {
        fresh('w_snowball');
        const sw1 = mk('roller', 0, 7, { loose: true });
        const sw2 = mk('roller', 0.3, 10, { loose: true });
        const hvy = mk('heavy', 0, 17);
        log.length = 0;
        aimAt = hvy;
        fireOnce();
        let peakScale = 1;
        for (let i = 0; i < 110; i++) {
          tick(false);
          const bp = b.proj.list.find((q) => q.exoBall);
          if (bp && bp.exoBall.scale > peakScale) peakScale = bp.exoBall.scale;
        }
        out.snowball = {
          peakScale: +peakScale.toFixed(2),
          scoopedHit: hitsOn(sw1).length > 0 && hitsOn(sw2).length > 0,
          heavyDmg: Math.round((hitsOn(hvy)[0] || {}).a || 0),
          chilled: !!(hvy._st && (hvy._st.chillT > b.time || hvy._st.frozenT > b.time)),
        };
      }

      // 5. w_puck: deploy hovering disc, then dash through it to slapshot into target at 1.5x!
      {
        fresh('w_puck');
        const e = mk('shield', 0, 16);
        log.length = 0;
        aimAt = { x: PX, z: PZ + 5 };
        fireOnce();
        run(32, false);
        const puck = b.proj.list.find((q) => q.exoPuck);
        const hovered = !!(puck && (puck.exoPuck.state === 'hover' || puck.exoPuck.state === 'glide'));
        // Dash into the hovering puck while aiming at enemy `e`!
        aimAt = e;
        lockPlayer = false;
        p.x = puck ? puck.x : PX;
        p.z = (puck ? puck.z : PZ + 4) - 0.5;
        p.dashT = 0.2; p.dashX = 0; p.dashZ = 1;
        run(35, false);
        out.puck = {
          hovered,
          hits: hitsOn(e).length,
          dmg: Math.round((hitsOn(e)[0] || {}).a || 0),
          breached: (e.plateOffT || 0) > b.time,
        };
      }

      // 6. w_tripwire: plant 2 fondue posts -> crossing enemy clotheslines itself (stun + STICKY)!
      {
        fresh('w_tripwire');
        aimAt = { x: PX - 4, z: PZ + 9 };
        fireOnce(); run(40, false);
        g0.cd = 0;
        aimAt = { x: PX + 4, z: PZ + 9 };
        fireOnce(); run(40, false);
        log.length = 0;
        const runner = mk('charger', 0, 9, { loose: true });
        run(15, false);
        out.tripwire = {
          posts: b.proj._ew ? b.proj._ew.posts.length : 0,
          trippedHits: hitsOn(runner).length,
          sticky: !!(runner._st && runner._st.stickyT > b.time),
        };
      }

      // 7. w_kettle: tag 2 enemies -> relay beam continuously hits a 3rd untagged enemy standing between them!
      {
        fresh('w_kettle');
        const e1 = mk('grunt', -4, 11);
        const e2 = mk('grunt', 4, 11);
        const eMid = mk('grunt', 0, 11);
        aimAt = e1; fireOnce(); run(35, false);
        g0.cd = 0;
        aimAt = e2; fireOnce(); run(35, false);
        log.length = 0;
        run(36, false); // let relay beam tick without firing!
        out.kettle = {
          tags: b.proj._ew ? b.proj._ew.tags.length : 0,
          midRelayHits: hitsOn(eMid).length,
          shocked: !!(eMid._st && eMid._st.shockT > b.time),
        };
      }

      // 8. w_ribbon: hold & drag cursor across 3 enemies to snap custom multi-segment AP cut!
      {
        fresh('w_ribbon_wide');
        const eL = mk('shield', -3.5, 11);
        const eC = mk('shield', 0, 12.5);
        const eR = mk('shield', 3.5, 11);
        log.length = 0;
        aimAt = eL; run(8, true);
        aimAt = eC; run(8, true);
        aimAt = eR; run(8, true);
        run(6, false); // release -> snap!
        out.ribbon = {
          hitL: hitsOn(eL).length > 0,
          hitC: hitsOn(eC).length > 0,
          hitR: hitsOn(eR).length > 0,
        };
      }

      // 9. w_spool: latch stream onto shielded target while orbiting player -> wraps into Sugar Cocoon & pops STICKY!
      {
        fresh('w_spool_quick');
        const e = mk('shield', 0, 9);
        const bystander = mk('grunt', 2.2, 9);
        log.length = 0;
        lockPlayer = false;
        aimAt = e;
        let cocooned = false;
        for (let i = 0; i < 95; i++) {
          const th2 = (i / 90) * 2.3;
          p.x = e.x + Math.sin(th2) * 8.5;
          p.z = e.z - Math.cos(th2) * 8.5;
          p.aim = Math.atan2(e.x - p.x, e.z - p.z);
          tick(true);
          if (b.proj._ew && b.proj._ew.cocoons.length > 0) cocooned = true;
        }
        run(150, false); // wait for cocoon piñata pop!
        out.spool = {
          cocooned,
          breached: (e.plateOffT || 0) > 0,
          bystanderSticky: !!(bystander._st && bystander._st.stickyT > 0),
        };
      }

      // 10. w_mole: burrows underground, then releasing trigger erupts underneath shielded target!
      {
        fresh('w_mole');
        const e = mk('shield', 0, 9);
        log.length = 0;
        aimAt = e;
        run(26, true); // burrow out ~9 m while holding trigger
        run(12, false); // release trigger -> erupt right under `e`!
        out.mole = {
          hits: hitsOn(e).length,
          dmg: Math.round((hitsOn(e)[0] || {}).a || 0),
          breached: (e.plateOffT || 0) > b.time,
        };
      }

      return out;
    }, { th: theme, W, EXOTIC_IDS });

    console.log(`[${theme}]`, JSON.stringify(r));
    if (errors.length) fail(`${theme} console/page errors: ${errors.join(' | ')}`);
    check(r.builtAll, `${theme}: 3D exotic models failed to build ${JSON.stringify(r.builtModels)}`);
    check(r.clacker.d1 < r.clacker.d0 - 1.5 && r.clacker.hitsA >= 2 && r.clacker.hitsB >= 2 && r.clacker.breached, `${theme}: clacker slam failed ${JSON.stringify(r.clacker)}`);
    check(r.onionring.distAfter < 3.4 && r.onionring.hits >= 1 && r.onionring.marked, `${theme}: onionring corral failed ${JSON.stringify(r.onionring)}`);
    check(r.yoyo.orbitN >= 1 && r.yoyo.totalN > r.yoyo.orbitN && r.yoyo.recallRatio >= 2.2, `${theme}: yoyo orbit/recall failed ${JSON.stringify(r.yoyo)}`);
    check(r.snowball.peakScale >= 1.35 && r.snowball.scoopedHit && r.snowball.heavyDmg >= 110 && r.snowball.chilled, `${theme}: snowball avalanche failed ${JSON.stringify(r.snowball)}`);
    check(r.puck.hovered && r.puck.hits >= 1 && r.puck.dmg >= 110 && r.puck.breached, `${theme}: puck slapshot failed ${JSON.stringify(r.puck)}`);
    check(r.tripwire.posts >= 2 && r.tripwire.trippedHits >= 1 && r.tripwire.sticky, `${theme}: tripwire clothesline failed ${JSON.stringify(r.tripwire)}`);
    check(r.kettle.tags >= 2 && r.kettle.midRelayHits >= 1 && r.kettle.shocked, `${theme}: kettle relay net failed ${JSON.stringify(r.kettle)}`);
    check(r.ribbon.hitL && r.ribbon.hitC && r.ribbon.hitR, `${theme}: ribbon painted slash failed ${JSON.stringify(r.ribbon)}`);
    check(r.spool.cocooned && r.spool.breached && r.spool.bystanderSticky, `${theme}: spool cocoon failed ${JSON.stringify(r.spool)}`);
    check(r.mole.hits >= 1 && r.mole.dmg >= 140 && r.mole.breached, `${theme}: mole uppercut failed ${JSON.stringify(r.mole)}`);
  } finally {
    await close();
  }
}

site.close();
if (bad) { console.log(`${bad} exotic weapon check(s) failed`); process.exit(1); }
console.log('all 10 exotic spatial weapons verified in cozy & horror!');
