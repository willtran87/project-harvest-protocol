// @ts-check
// Runtime mechanics for all 46 Back Weapons & Tactical Packs (paired bl/br slots).
// Handles active shoulder heavy weapons (ion cannon, twin railpack, vulcan pod, harpoon winch),
// aerial/elemental ordnance (carpet glider, cryo barrage, gravity pylon, flak battery, walking orbital,
// breaching mortar, siege howitzer, hopping mines, seek-mark missiles, shock micro-swarm),
// mobility/feeder rigs (slam thrusters, sushi auto-loader, dim-sum funnel bits, resonance mast),
// and dual-pack stacking + active payoffs on former pure passives.
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { clamp, damp, angDiff, rand } from '../core/util.js';
import { buildDrone } from '../mech/builders.js';
import { toonMat } from '../gfx/build.js';
import { control } from './control.js';
import { inflict } from './status.js';
import { fxBack } from './framefx.js';
import { wingStanding } from './allies.js';

const _v = new THREE.Vector3();
const RECHARGE_BK = new Set(['mines', 'railpack', 'grapple']);

const war = () => Theme.idx === 1;
const say = (g, x, z, cozy, grim, cls) => {
  if (g.floatText) g.floatText(x, 3.9, z, war() ? grim : cozy, war() ? cls || 'grim' : 'cozy');
};

/** Output multiplier for offensive/utility back units. @param {any} p */
export function bkOutMul(p) {
  const S = p.stats || {};
  const flux = (S.beamMul || 1) > 1 && p.heat / Math.max(1, p.heatCap) > 0.35 ? 1.15 : 1;
  return p.dmgMul() * (S.backMul || 1) * flux;
}

/** Output multiplier for autonomous companions, turrets, and funnel bits. @param {any} p */
export function allyOutMul(p) {
  const S = p.stats || {}, mt = S.parts && S.parts.mantle;
  const rally = mt && mt.mt === 'rally' && mt.mv ? mt.mv.ally || 1 : 1;
  return p.dmgMul() * (S.backMul || 1) * (1 + 0.3 * ((p.sg && p.sg.formation_captain) || 0)) * rally;
}

function vacuumScrap(g, x, z, r) {
  const list = g.pickups && g.pickups.list;
  if (!list) return 0;
  let n = 0;
  for (const c of list) {
    if (c.alive !== false && Math.hypot(c.x - x, c.z - z) <= r) {
      c.x = x + rand(-0.4, 0.4); c.z = z + rand(-0.4, 0.4); c.mag = true; n++;
    }
  }
  return n;
}

/** Initialise back-unit state, multi-charges, twin drones, and pre-warmed funnel bit meshes. @param {any} p */
export function bkInit(p) {
  const g = p.game, S = p.stats, chAdd = S.backChargeAdd || 0;
  p.bkCount = (/** @type {string} */ k) => (p.backs[0]?.bk === k ? 1 : 0) + (p.backs[1]?.bk === k ? 1 : 0);
  p.maxCharges = p.backs.map((/** @type {any} */ b) => (b.charges ? b.charges + chAdd : 0));
  p.chargesArr = [...p.maxCharges];
  p.charges = p.chargesArr[0] || 0;
  p.chargeRegen = [0, 0];

  const bk = (p.bk = {
    parryWin: 0, overCoolT: 0, autoloadT: 0, ampT: 0, ampR: 8.5, medicT: 0, soupT: 0,
    chronoT: 0, copyCritT: 0, mochiInvT: 0, tauntStore: 0, jellyArmed: false,
    slabLeft: p.bkCount('armor'), flakT: 2.2, bitT: 0, bitVolleyCd: 0, bitAng: 0,
    ion: [{ t: 0, spool: 0, tick: 0, b: null }, { t: 0, spool: 0, tick: 0, b: null }],
    gat: [{ t: 0, cd: 0, ang: 0, b: null }, { t: 0, cd: 0, ang: 0, b: null }],
    grapples: /** @type {any[]} */ ([]),
    carpets: /** @type {any[]} */ ([]),
    pylons: /** @type {any[]} */ ([]),
    airbursts: /** @type {any[]} */ ([]),
    cryoBursts: /** @type {any[]} */ ([]),
    rings: /** @type {any[]} */ ([]),
    picnics: /** @type {any[]} */ ([]),
    fields: /** @type {any[]} */ ([]),
    jet: /** @type {any} */ (null),
  });

  // Twin-capable Sous Chef / Wingman drones (1 per fitted b_drone!)
  p.drones = [];
  const droneN = p.bkCount('drone');
  if (droneN > 0 && g.scene) {
    for (let i = 0; i < droneN; i++) {
      const d = buildDrone(p.mech.pal, toonMat());
      g.scene.add(d.group);
      p.drones.push({ ...d, x: p.x, z: p.z, y: 3.2, cd: 0.2 * i, ang: 0, t: i * Math.PI, phase: i * Math.PI });
    }
    p.drone = p.drones[0];
  }

  // Pre-allocated Funnel Bit meshes for b_bitrack (zero late shader compiles!)
  p.funnels = [];
  if (p.bkCount('bitrack') > 0 && g.scene) {
    const geo = new THREE.OctahedronGeometry(0.32, 0);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false });
      mat.color.set(war() ? p.mech.pal.G : 0xffe29a).multiplyScalar(2.1);
      const m = new THREE.Mesh(geo, mat);
      m.layers.set(1); m.visible = false;
      g.scene.add(m);
      p.funnels.push({ m, x: p.x, z: p.z, y: 2.6, cd: 0 });
    }
  }
  return bk;
}

/** Dispose pre-allocated back meshes. @param {any} p */
export function bkDispose(p) {
  const g = p.game;
  if (p.drones) {
    for (const d of p.drones) {
      d.group.traverse((/** @type {any} */ o) => o.geometry && o.geometry.dispose());
      if (g && g.scene) g.scene.remove(d.group);
    }
    p.drones = []; p.drone = null;
  }
  if (p.funnels && p.funnels.length) {
    p.funnels[0].m.geometry.dispose();
    for (const f of p.funnels) { f.m.material.dispose(); if (g && g.scene) g.scene.remove(f.m); }
    p.funnels = [];
  }
}

/** Reload and clear cooldowns on both hand weapons (used by Double Espresso & Sushi Conveyor). @param {any} p */
function instantReload(p) {
  for (const gun of p.guns || []) {
    if (gun.def && gun.def.mag) { gun.mag = gun.def.mag.n; gun.reloadT = 0; gun.tried = false; gun.winCue = false; }
    gun.cd = 0;
  }
}

/** Detonate stored Bulwark crust-quake on end or early re-tap. @param {any} p */
function popTauntQuake(p) {
  const g = p.game, fx = g.fx, bk = p.bk;
  const b = p.bkOf('taunt'), aoe = (b.aoe || 5.5) * (p.stats.aoeMul || 1);
  const dmg = Math.max((b.dmg || 180) * bkOutMul(p), bk.tauntStore || 0);
  bk.tauntStore = 0; p.tauntT = 0;
  g.explode(p.x, p.z, aoe, dmg, 0, { heavy: true, color: 0xffd27a });
  for (const e of g.enemyTargets) {
    if (!e.alive || e.untargetable) continue;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (d <= aoe + (e.radius || 1)) {
      if (e.knock) e.knock((dx / d) * 11, (dz / d) * 11);
      e.plateOffT = Math.max(e.plateOffT || 0, 2.5);
    }
  }
  fx.ring(p.x, p.z, 0.6, aoe, 0.35, 0xffd27a, 2.4, 1.0); fx.shake(0.28);
  g.audio.play('land', { vol: 0.7, pitch: 0.85 });
}

/** Activate or hold a back slot (i = 0 left, 1 right). @param {any} p @param {boolean} pressed @param {boolean} held @param {number} slot */
export function bkUse(p, pressed, held, slot) {
  const g = p.game, fx = g.fx, S = p.stats, bk = p.bk, b = p.backs[slot];
  if (!b || b.bk === 'none') return;
  p.backI = slot; p.back = b;

  // Hold-to-raise shield with 0.32s Silver Service Parry window
  if (b.bk === 'shield') {
    const want = !!(held && p.shieldBreak <= 0 && p.energy > 4);
    if (want && !p.shieldOn) {
      g.audio.play('shield');
      bk.parryWin = 0.32;
      fx.ring(p.x, p.z, 1.8, 2.5, 0.22, 0xffffff, 2.0, 1.6);
    }
    p.shieldOn = want;
    return;
  }

  // Early detonation option while Toast Rack bulwark is active
  if (pressed && b.bk === 'taunt' && p.tauntT > 0 && p.tauntT < (b.dur || 5.5) - 0.35) {
    popTauntQuake(p);
    return;
  }

  if (!pressed || p.backCds[slot] > 0) return;
  if (p.fx && fxBack(p, b)) { p.backCds[slot] = p.backCd; return; }

  const cdMul = S.backCdMul || 1, aoeM = S.aoeMul || 1, splM = S.splashMul || 1, rngM = S.rangeMul || 1;
  const outK = bkOutMul(p), allyK = allyOutMul(p), X = S.x || {};

  // Multi-charge handling (regenerating combat charges vs mission-supply repair kits)
  if (RECHARGE_BK.has(b.bk)) {
    if (p.chargesArr[slot] <= 0) { g.audio.play('error'); return; }
    p.chargesArr[slot]--;
    if (p.chargeRegen[slot] <= 0) p.chargeRegen[slot] = (b.cd || 7) * cdMul;
    p.backCds[slot] = p.chargesArr[slot] > 0 ? 0.35 : p.chargeRegen[slot];
  } else if (b.bk === 'repair' || b.bk === 'medic') {
    const need = b.bk === 'medic' ? (p.hp < p.maxHp || p.energy < p.maxEnergy) : p.hp < p.maxHp;
    if (p.chargesArr[slot] <= 0 || !need) { g.audio.play('error'); return; }
    p.chargesArr[slot]--;
    p.backCds[slot] = (b.cd || 8) * cdMul;
  } else if (b.bk === 'ventburst') {
    if (p.heat < 6 && !p.overheated) { g.audio.play('error'); return; }
    p.backCds[slot] = (b.cd || 6) * cdMul;
  } else {
    p.backCds[slot] = (b.cd || 10) * cdMul;
  }
  p.backCd = p.backCds[slot]; p.charges = p.chargesArr[slot];
  p.mech.backAct(slot);

  switch (b.bk) {
    case 'missile': {
      const pool = g.enemiesNear(p.aimPoint.x, p.aimPoint.z, 22 * (X.homing ? 1.2 : 1), Math.max(12, b.count));
      pool.sort((a, q) => ((q.markT > 0 ? 2 : 0) + (q.def?.elite || q.isBoss ? 1 : 0)) - ((a.markT > 0 ? 2 : 0) + (a.def?.elite || a.isBoss ? 1 : 0)));
      for (let i = 0; i < b.count; i++) {
        p.salvo.push({ b, side: slot, t: i * 0.065, kind: 'missile', target: pool.length ? pool[i % pool.length] : null, i, dmg: b.dmg * outK * splM, aoe: b.aoe * aoeM });
      }
      break;
    }
    case 'swarm': {
      const pool = g.enemiesNear(p.aimPoint.x, p.aimPoint.z, 24, 24);
      pool.sort((a, q) => ((q.def?.swarm || q.def?.fly ? 2 : 0) - (a.def?.swarm || a.def?.fly ? 2 : 0)));
      for (let i = 0; i < b.count; i++) {
        p.salvo.push({ b, side: slot, t: i * 0.04, kind: 'swarm', target: pool.length ? pool[i % pool.length] : null, i, dmg: b.dmg * outK * splM, aoe: b.aoe * aoeM });
      }
      break;
    }
    case 'mortar': {
      const ax = p.aimPoint.x, az = p.aimPoint.z;
      for (let i = 0; i < b.count; i++) {
        const a = (i / b.count) * 6.283 + p.aim, rad = b.count > 1 ? 2.1 : 0;
        p.salvo.push({ b, side: slot, t: i * 0.12, kind: 'mortar', i, tx: ax + Math.sin(a) * rad, tz: az + Math.cos(a) * rad, dmg: b.dmg * outK * splM, aoe: b.aoe * aoeM });
      }
      break;
    }
    case 'arty': {
      p.salvo.push({ b, side: slot, t: 0.08, kind: 'arty', i: 0, tx: p.aimPoint.x, tz: p.aimPoint.z, dmg: b.dmg * outK * splM, aoe: b.aoe * aoeM });
      break;
    }
    case 'ventburst': {
      const r = (b.aoe || 8) * aoeM, dmg = ((b.dmg || 140) + p.heat * 4.5) * outK * splM;
      g.explode(p.x, p.z, r, dmg, 0, { big: true, heavy: true, color: 0xff9a3c });
      for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - p.x, e.z - p.z) <= r + (e.radius || 1)) inflict(g, e, 'burn', 22 * outK);
      fx.ring(p.x, p.z, 1, r, 0.4, war() ? 0xff7a2a : 0xffffff, 2.2, 1.0);
      for (let i = 0; i < 20; i++) { const a = rand(6.28); fx.lit.spawn(p.x + Math.cos(a), 1.2, p.z + Math.sin(a), Math.cos(a) * rand(4, 9), rand(1, 3), Math.sin(a) * rand(4, 9), rand(0.5, 1), 0.3, 0.8, 0xf4f4f4, 0xd0d0d4, -0.4, 2); }
      p.heat = 0; p.overheated = false; p.ventT = 0; p.coldT = Math.max(p.coldT || 0, 2.5);
      g.audio.play('vent'); g.audio.play('explode', { size: 1.3, vol: 0.65 });
      break;
    }
    case 'over': {
      instantReload(p);
      p.overT = Math.max(p.overT || 0, b.dur || 5.5); bk.overCoolT = b.dur || 5.5; p.energy = p.maxEnergy;
      g.audio.play('charge', { dur: 0.3 }); g.audio.play('buy'); fx.ring(p.x, p.z, 0.5, 3.8, 0.3, p.mech.pal.G, 2.2);
      g.banner(['Double helping!', 'OVERCHARGE'], 'good', 1.1);
      break;
    }
    case 'boost': {
      const sa = p.moving ? p.vx / (Math.hypot(p.vx, p.vz) || 1) : Math.sin(p.aim);
      const ca = p.moving ? p.vz / (Math.hypot(p.vx, p.vz) || 1) : Math.cos(p.aim);
      p.dashX = sa; p.dashZ = ca; p.dashT = 0.28; p.overT = Math.max(p.overT || 0, 1.6); p.invulnT = Math.max(p.invulnT || 0, 0.25);
      const r = (b.aoe || 3.4) * aoeM, dmg = (b.dmg || 130) * outK * splM;
      g.explode(p.x, p.z, r, dmg, 0, { noFx: true, heavy: true });
      for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - p.x, e.z - p.z) <= r + (e.radius || 1)) inflict(g, e, 'burn', 16 * outK);
      g.zones.add({ x: p.x, z: p.z, r: 2.6 * aoeM, t: 3.5, type: 'burn', dmg: 38 * outK });
      fx.ring(p.x, p.z, 0.5, r, 0.3, 0xffb04a, 2.2, 0.8); g.audio.play('dash', { pitch: 1.25 }); g.audio.play('vent', { vol: 0.45 });
      break;
    }
    case 'cool': {
      const r = (b.aoe || 5.5) * aoeM;
      p.heat = 0; p.overheated = false; p.ventT = 0; p.coldT = Math.max(p.coldT || 0, 2.0);
      g.explode(p.x, p.z, r, 85 * outK, 0, { noFx: true, heavy: true });
      for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - p.x, e.z - p.z) <= r + (e.radius || 1)) inflict(g, e, 'chill', 0.85);
      fx.ring(p.x, p.z, 0.5, r, 0.38, 0x9fe8ff, 2.4, 0.8); fx.sparks(p.x, 2.2, p.z, 14, 0xdff6ff, 8);
      g.audio.play('vent', { pitch: 1.45, vol: 0.7 });
      say(g, p.x, p.z, 'Ice bucket!', 'CRYO DUMP');
      break;
    }
    case 'armor': {
      const amt = Math.round((b.amount || 180) * (S.backMul || 1));
      p.barrier = Math.max(p.barrier || 0, 0) + amt; p.jellyT = Math.max(p.jellyT || 0, b.dur || 4);
      fx.ring(p.x, p.z, 0.5, 3.2, 0.3, 0xffd27a, 2.2, 0.8); g.audio.play('shield');
      break;
    }
    case 'mines': {
      p.mines = p.mines || [];
      while (p.mines.length > 9) { const old = p.mines.shift(); for (const r of [old.r1, old.r2]) if (r) { r.live = false; r.mesh.visible = false; } }
      const sa = Math.sin(p.heading), ca = Math.cos(p.heading), col = war() ? 0xff3b2a : 0xffc04a;
      for (let i = 0; i < b.count; i++) {
        const mx = p.x - sa * 1.6 + ca * (i - 1) * 2.2, mz = p.z - ca * 1.6 - sa * (i - 1) * 2.2;
        const aoe = b.aoe * aoeM;
        p.mines.push({ x: mx, z: mz, t: 25, prox: true, hop: true, arm: 0.45, dmg: b.dmg * outK * splM, aoe, sticky: 2.2,
          r1: fx.ring(mx, mz, 0.34, 0.34, 25, col, 2.2, 0.1, false), r2: fx.ring(mx, mz, 0.95, 0.95, 25, col, 1.2, 0.08, false) });
        fx.dust(mx, mz, 3, 0.3, 1);
      }
      g.audio.play('equip');
      break;
    }
    case 'pulse': {
      const r = b.aoe * aoeM, dmg = b.dmg * outK;
      g.explode(p.x, p.z, r, dmg, 0, { noFx: true, heavy: true });
      for (const q of g.proj.list) if (q.team === 1 && Math.hypot(q.x - p.x, q.z - p.z) < r) { q.dead = true; q.life = -1; fx.sparks(q.x, q.y, q.z, 2, q.color, 4); }
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
        if (d < r + (e.radius || 1)) {
          if (e.knock) e.knock((dx / d) * 12, (dz / d) * 12);
          e.plateOffT = Math.max(e.plateOffT || 0, 3.5);
          if (e.cd !== undefined) e.cd = Math.max(e.cd || 0, 2.0);
          if (e.cd2 !== undefined) e.cd2 = Math.max(e.cd2 || 0, 2.0);
          inflict(g, e, 'shock', 3.5);
        }
      }
      fx.ring(p.x, p.z, 1, r, 0.35, p.mech.pal.G, 2.4, 1.2); fx.ring(p.x, p.z, 0.5, r * 0.7, 0.45, 0xffffff, 1.8, 0.3);
      fx.light(p.x, 2.5, p.z, p.mech.pal.G, 14, 0.3); fx.shake(0.35);
      g.audio.play('glitch', { vol: 0.5 }); g.audio.play('explode', { size: 1.2, vol: 0.6 });
      break;
    }
    case 'drone': {
      const t = g.nearestEnemy(p.aimPoint.x, p.aimPoint.z, 18) || g.nearestEnemy(p.x, p.z, 22);
      if (t) inflict(g, t, 'marked', 4.5);
      const list = p.drones && p.drones.length ? p.drones : [{ x: p.x, z: p.z }];
      list.forEach((d, di) => {
        for (let i = 0; i < 6; i++) {
          p.salvo.push({ b, side: slot, t: i * 0.055 + di * 0.03, kind: 'droneSalvo', drone: d, target: t, i, dmg: 45 * allyK * splM, aoe: 1.7 * aoeM });
        }
      });
      g.audio.play('lock', { pitch: 1.35, vol: 0.5 });
      break;
    }
    case 'wing': {
      const n = (b.count || 1) + (p.sg.formation_captain ? 1 : 0);
      const sx = clamp(p.aimPoint.x, -g.world.half + 3, g.world.half - 3), sz = clamp(p.aimPoint.z, -g.world.half + 3, g.world.half - 3);
      g.explode(sx, sz, 4.5 * aoeM, 260 * outK * splM, 0, { big: true, heavy: true, color: p.mech.pal.G });
      fx.ring(sx, sz, 0.6, 4.5 * aoeM, 0.35, p.mech.pal.G, 2.4, 1.0);
      if (wingStanding(g) && g.allies && g.allies.list) {
        for (const a of g.allies.list) if (a.alive) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.35);
      }
      g.allies.summon(b.dur, b.dmg * allyK, n);
      if (p.sg.formation_captain) p.sigFire('formation_captain', p.x, p.z, 0xffd84a);
      g.audio.play('equip'); g.audio.play('spawn', { vol: 0.5 });
      g.banner(['Extra hands!', 'WINGMATE INBOUND'], 'good', 1.0);
      break;
    }
    case 'thorns': {
      p.barrier = Math.max(p.barrier || 0, 0) + Math.round((b.amount || 160) * (S.backMul || 1));
      p.jellyT = Math.max(p.jellyT || 0, b.dur || 6);
      p.thornsT = b.dur || 6;
      g.audio.play('shield'); fx.ring(p.x, p.z, 0.5, 3.4, 0.3, 0x8fd05a, 2.2, 0.6);
      break;
    }
    case 'cleanse': {
      p.cleanse(b.dur || 6, b.heal || 0.12);
      const r = (b.aoe || 5) * aoeM;
      g.explode(p.x, p.z, r, (b.dmg || 140) * outK, 0, { noFx: true, heavy: true });
      for (const e of g.enemyTargets) {
        if (!e.alive || Math.hypot(e.x - p.x, e.z - p.z) > r + (e.radius || 1)) continue;
        if (e.cd !== undefined) e.cd = Math.max(e.cd || 0, 1.8);
        control(e, 'slow', 2.0);
      }
      fx.ring(p.x, p.z, 0.6, r, 0.35, 0xdff6ff, 2.2, 0.8);
      break;
    }
    case 'copy': {
      const cd = p.specCd; p.special(); p.specCd = cd;
      bk.copyCritT = b.dur || 4;
      fx.ring(p.x, p.z, 0.5, 4.2, 0.4, 0xffe08a, 2.2, 1.0);
      break;
    }
    case 'scale': {
      bk.mochiInvT = b.dur || 1.5; p.invulnT = Math.max(p.invulnT || 0, b.dur || 1.5); p.sinceHit += 6;
      for (let i = 0; i < 18; i++) { const a = rand(6.28); fx.lit.spawn(p.x + Math.cos(a) * 0.8, rand(0.5, 2.2), p.z + Math.sin(a) * 0.8, Math.cos(a) * rand(2, 5), rand(1, 3), Math.sin(a) * rand(2, 5), 0.7, 0.28, 0.9, 0xfff8ea, 0xffc0dc, -0.3, 1.4); }
      fx.ring(p.x, p.z, 0.5, 3.8, 0.35, 0xffc0dc, 2.2, 0.8); g.audio.play('dash', { pitch: 1.35 });
      say(g, p.x, p.z, 'Flour puff!', 'PHASE SHROUD');
      break;
    }
    case 'opening': {
      p.barrier = Math.max(p.barrier || 0, 0) + Math.round((b.amount || 260) * (S.backMul || 1));
      p.jellyT = Math.max(p.jellyT || 0, b.dur || 8);
      const r = (b.aoe || 4.5) * aoeM, sx = p.x - Math.sin(p.heading) * 2.0, sz = p.z - Math.cos(p.heading) * 2.0;
      g.zones.add({ x: sx, z: sz, r, t: 5.5, type: 'slow', style: 'w_syrup' });
      for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - sx, e.z - sz) <= r + (e.radius || 1)) inflict(g, e, 'sticky', 4);
      g.audio.play('shield'); fx.ring(p.x, p.z, 0.4, 3.4, 0.3, 0xffd84a, 2.2, 0.6);
      break;
    }
    case 'income': {
      vacuumScrap(g, p.x, p.z, (b.aoe || 22) * aoeM);
      const near = g.enemiesNear(p.x, p.z, 20, b.count || 5);
      for (let i = 0; i < (b.count || 5); i++) {
        const t = near.length ? near[i % near.length] : null;
        const ang = t ? Math.atan2(t.x - p.x, t.z - p.z) : p.aim + (i - 2) * 0.22;
        g.proj.spawn({ team: 0, kind: 'bullet', style: 'b_income', x: p.x, y: 2.2, z: p.z, ang, speed: 46, life: 0.55, dmg: (b.dmg || 62) * outK, target: t, turn: 5, wid: 0.22, len: 0.55, color: 0xffd84a, heavy: true });
      }
      fx.ring(p.x, p.z, 5.5, 0.5, 0.32, 0xffd84a, 2.2, 1.2); g.audio.play('coin'); g.audio.play('buy', { vol: 0.5 });
      break;
    }
    case 'taunt': {
      p.tauntT = b.dur || 5.5; bk.tauntStore = 0;
      g.audio.play('shield'); g.audio.play('land', { vol: 0.5 }); fx.ring(p.x, p.z, 0.5, 3.6, 0.3, 0xffd27a, 2.2, 0.6);
      break;
    }
    case 'decoy': {
      const dx = p.aimPoint.x - p.x, dz = p.aimPoint.z - p.z, d = Math.hypot(dx, dz) || 1, step = Math.min(6, d);
      const lim = g.world.half - 2.5, tx = clamp(p.x + (dx / d) * step, -lim, lim), tz = clamp(p.z + (dz / d) * step, -lim, lim);
      g.spawnDecoy(tx, tz, p.aim, b.dur || 7);
      if (g.decoy) {
        const dc = g.decoy; dc.hp = 450;
        const baseTake = dc.takeDamage;
        dc.takeDamage = (/** @type {number} */ amt, /** @type {any} */ inf) => {
          for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - dc.x, e.z - dc.z) < 14) inflict(g, e, 'marked', 4);
          return baseTake(amt, inf);
        };
        dc.onEnd = (/** @type {any} */ ended) => {
          const r = (b.aoe || 5) * aoeM;
          g.explode(ended.x, ended.z, r, (b.dmg || 280) * outK * splM, 0, { big: true, heavy: true, color: 0xffd84a });
          for (const e of g.enemyTargets) if (e.alive && !e.static && Math.hypot(e.x - ended.x, e.z - ended.z) <= r + (e.radius || 1)) control(e, 'stun', 1.2);
        };
      }
      fx.ring(tx, tz, 0.4, 3.2, 0.3, p.mech.pal.G, 2.2, 0.6); g.audio.play('glitch', { vol: 0.4 });
      g.banner(['Say cheese!', 'DECOY PROJECTED'], 'good', 1.0);
      break;
    }
    case 'jelly': {
      p.barrier = Math.max(p.barrier || 0, 0) + Math.round((b.amount || 380) * (S.backMul || 1));
      p.jellyT = b.dur || 8; bk.jellyArmed = true;
      const c = war() ? 0x4affc8 : 0xff8aa8;
      fx.ring(p.x, p.z, 0.4, 3.2, 0.3, c, 2.4, 0.6); fx.ring(p.x, p.z, 0.4, 2.2, 0.5, 0xffffff, 1.6, 1.6); fx.light(p.x, 2, p.z, c, 14, 0.3);
      g.audio.play('shield'); p.mech.sq = 0.16;
      break;
    }
    case 'chrono': {
      g.slowT = Math.max(g.slowT || 0, b.dur || 3.5); bk.chronoT = b.dur || 3.5;
      fx.ring(p.x, p.z, 1, 16, 0.6, war() ? 0xb9a2ff : 0xffe6a0, 2.2, 0.6); fx.ring(p.x, p.z, 0.5, 9, 0.8, 0xffffff, 1.4, 1.4);
      g.audio.play('charge', { dur: 0.4 }); g.audio.play('glitch', { vol: 0.4 });
      g.banner(['Ding!', 'CHRONO BRAKE'], 'good', 1.0);
      break;
    }
    case 'blink': {
      const col = war() ? 0xb9a2ff : 0xffe6a0;
      const dx = p.aimPoint.x - p.x, dz = p.aimPoint.z - p.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, ((b.range || 18) * rngM) / d);
      const ox = p.x, oz = p.z, lim = g.world.half - 2, r = (b.aoe || 4.4) * aoeM, dmg = (b.dmg || 160) * outK * splM;
      p.x = clamp(p.x + dx * k, -lim, lim); p.z = clamp(p.z + dz * k, -lim, lim);
      g.world.collide(p);
      if (g.structs) p.gy = g.structs.heightAt(p.x, p.z, p.gy || 0);
      p.mech.place(p.x, p.z, p.heading, p.gy || 0); p.mech.emote('roar', 0.4); p.mech.sq = 0.2;
      p.invulnT = Math.max(p.invulnT || 0, 0.4); p.vx = 0; p.vz = 0;
      for (const [x, z] of [[ox, oz], [p.x, p.z]]) {
        g.explode(x, z, r, dmg, 0, { noFx: true, heavy: true });
        fx.ring(x, z, 0.4, r, 0.3, col, 2.4, 0.6); fx.ring(x, z, r * 0.7, 0.3, 0.3, 0xffffff, 1.8, 1.4); fx.light(x, 2, z, col, 16, 0.3);
      }
      vacuumScrap(g, p.x, p.z, 9.5);
      fx.beam(ox, 1.6, oz, p.x, 1.6, p.z, col, 0.5, 0.25, 2);
      fx.shake(0.25); g.audio.play('glitch', { vol: 0.5 }); g.audio.play('dash');
      break;
    }
    case 'beacon': {
      const r = (b.aoe || 6.2) * aoeM, dur = b.dur || 7;
      g.zones.add({ x: p.x, z: p.z, r, t: dur, type: 'heal', style: 'b_beacon', dmg: (b.heal || 55) * (S.backMul || 1) });
      bk.picnics.push({ x: p.x, z: p.z, r, t: dur });
      g.audio.play('repair'); g.banner(['Picnic time!', 'REPAIR BEACON'], 'good', 1.0);
      break;
    }
    case 'barrage': {
      p.mech.backFire(1.2, slot);
      p.strikes = p.strikes || [];
      const dx = p.aimPoint.x - p.x, dz = p.aimPoint.z - p.z, dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl;
      const sx0 = p.aimPoint.x - ux * 4.5, sz0 = p.aimPoint.z - uz * 4.5, aoe = (b.aoe || 3.6) * aoeM;
      for (let i = 0; i < b.count; i++) {
        const x = sx0 + ux * i * 2.2 + rand(-1.1, 1.1), z = sz0 + uz * i * 2.2 + rand(-1.1, 1.1), t = 0.46 + i * 0.12;
        p.strikes.push({ x, z, t, dmg: b.dmg * outK * splM, aoe });
        fx.telegraph(x, z, aoe, t, war() ? 0xff7a2a : 0x6fd0ff);
      }
      const port = p.mech.backPort(0, _v, slot);
      fx.beam(port.x, port.y, port.z, port.x, 30, port.z, war() ? 0xff5a1a : 0x6fd0ff, 0.22, 0.4, 2);
      g.audio.play('warn1', { vol: 0.7 }); g.audio.play('charge', { dur: 0.45 });
      break;
    }
    case 'sentry': {
      const sa = Math.sin(p.aim), ca = Math.cos(p.aim), sx = p.x + sa * 2.6, sz = p.z + ca * 2.6;
      g.explode(sx, sz, 3.2 * aoeM, 90 * outK, 0, { noFx: true, heavy: true });
      for (const e of g.enemyTargets) { const dx = e.x - sx, dz = e.z - sz, d = Math.hypot(dx, dz) || 1; if (e.alive && d < 3.4 && e.knock) e.knock((dx / d) * 9, (dz / d) * 9); }
      fx.ring(sx, sz, 0.4, 3.2 * aoeM, 0.26, 0xffffff, 2.0, 0.5);
      g.zones.sentry(sx, sz, b.dur, b.dmg * allyK, b.rate, p.mech.pal);
      if (p.sg.formation_captain) p.sigFire('formation_captain', p.x, p.z, 0xffd84a);
      g.audio.play('equip'); g.banner(['Lunch is served!', 'SENTRY DEPLOYED'], 'good', 1.0);
      break;
    }
    case 'field': {
      const dx = p.aimPoint.x - p.x, dz = p.aimPoint.z - p.z, d = Math.hypot(dx, dz) || 1, step = Math.min((b.range || 16) * rngM, d);
      const fx0 = p.x + (dx / d) * step, fz0 = p.z + (dz / d) * step, r = (b.aoe || 7.5) * aoeM, dur = b.dur || 6.5;
      g.zones.add({ x: fx0, z: fz0, r, t: dur, type: 'slow', style: 'b_field' });
      bk.fields.push({ x: fx0, z: fz0, r, t: dur, tick: 0 });
      fx.ring(fx0, fz0, 1, r, 0.4, war() ? 0x7ae8ff : 0xffe6c0, 2.2, 0.6); fx.shake(0.15);
      g.audio.play('shield');
      break;
    }
    case 'ring': {
      const rNova = 5.6 * aoeM;
      g.explode(p.x, p.z, rNova, (b.dmg || 160) * outK * splM, 0, { noFx: true, heavy: true });
      for (const e of g.enemyTargets) {
        if (!e.alive) continue;
        const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
        if (d <= rNova + (e.radius || 1)) { if (e.knock) e.knock((dx / d) * 9, (dz / d) * 9); inflict(g, e, 'burn', 20 * outK); }
      }
      for (let i = 0; i < b.count; i++) {
        const a = (i / b.count) * 6.283;
        g.zones.add({ x: p.x + Math.cos(a) * 5, z: p.z + Math.sin(a) * 5, r: b.aoe * aoeM, t: b.dur, type: 'burn', style: 'b_ring', dmg: 55 * outK });
      }
      bk.rings.push({ x: p.x, z: p.z, r: 6.8 * aoeM, t: b.dur || 6 });
      fx.ring(p.x, p.z, 1, 7.5 * aoeM, 0.4, war() ? 0xff5a1a : 0xffd84a, 2.4, 0.6); fx.shake(0.25);
      g.audio.play('vent'); g.audio.play('explode', { size: 0.8, vol: 0.5 });
      break;
    }
    case 'repair': {
      const inst = b.amount || 0.15;
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * inst);
      p.healT = 4; p.healK = Math.max(0.05, (b.heal || 0.4) - inst); bk.soupT = 4;
      fx.ring(p.x, p.z, 0.4, 3.2, 0.3, 0x8dff6a, 2.2, 0.8);
      g.audio.play('repair'); g.banner(["Soup's on!", 'NANITES DEPLOYED'], 'good', 1.2);
      break;
    }
    case 'medic': {
      p.energy = Math.min(p.maxEnergy, p.energy + 25);
      p.healT = b.dur || 3; p.healK = (b.heal || 0.2) * (4 / (b.dur || 3)); bk.medicT = b.dur || 3;
      fx.ring(p.x, p.z, 0.4, 3.0, 0.28, 0x9ef0d0, 2.0, 0.7);
      g.audio.play('repair', { pitch: 1.2 }); g.banner(['Tea is steeped!', 'FABRICATOR ACTIVE'], 'good', 1.0);
      break;
    }

    // ---------------- 12 NEW BACK WEAPONS & RIGS ----------------
    case 'ion': {
      const st = bk.ion[slot];
      st.spool = 0.35 / (S.chargeMul || 1); st.t = b.dur || 2.2; st.tick = 0; st.b = b;
      g.audio.play('charge', { dur: st.spool });
      g.banner(['Fondue pour!', 'ION CANNON ONLINE'], 'good', 1.0);
      break;
    }
    case 'railpack': {
      p.mech.backFire(1.1, slot);
      const portIdx = p.chargesArr[slot] % 2, port = p.mech.backPort(portIdx, _v, slot);
      const ang = Math.atan2(p.aimPoint.x - port.x, p.aimPoint.z - port.z), rng = (b.range || 36) * rngM;
      const res = g.hitscan(port.x, port.z, ang, rng, 0, { pierce: true, width: 0.58 });
      const dmg = (b.dmg || 340) * outK * (p.rollCrit() ? S.critMul : 1);
      res.hits.forEach((/** @type {any} */ e, idx) => {
        if (e.guard > 0) { e.guard = 0; control(e, 'stagger', 0.9); }
        e.plateOffT = Math.max(e.plateOffT || 0, 4.0);
        g.damage(e, dmg * Math.max(0.55, Math.pow(0.85, idx)), { x: e.x, z: e.z, y: 1.7, dx: Math.sin(ang), dz: Math.cos(ang), kind: 'rail', ap: true });
      });
      const ex = port.x + Math.sin(ang) * res.dist, ez = port.z + Math.cos(ang) * res.dist;
      const col = war() ? 0x6ff2ff : 0xfff2c8, px = -Math.cos(ang), pz = Math.sin(ang);
      fx.beam(port.x, port.y, port.z, ex, 1.5, ez, 0xffffff, 0.34, 0.24, 3);
      fx.beam(port.x, port.y, port.z, ex, 1.5, ez, col, 0.68, 0.34, 2.1);
      for (let hs = 0, ax = port.x, ay = port.y, az = port.z; hs < 6; hs++) {
        const u = (hs + 1) / 6, env = Math.sin(u * Math.PI), th = u * 12 + (g.time || 0) * 16;
        const bx = port.x + (ex - port.x) * u + px * Math.cos(th) * 0.34 * env, bz = port.z + (ez - port.z) * u + pz * Math.cos(th) * 0.34 * env;
        const by = port.y + (1.5 - port.y) * u + Math.sin(th) * 0.3 * env;
        fx.beam(ax, ay, az, bx, by, bz, hs % 2 ? 0xffffff : col, 0.08, 0.28, 2.5);
        ax = bx; ay = by; az = bz;
      }
      if (fx.hitFrame) { fx.hitFrame(port.x, port.y, port.z, 0.95, 0xffffff, 'nova', 0.08); fx.hitFrame(ex, 1.5, ez, 1.25, col, 'starburst', 0.1); }
      for (const u of [0.28, 0.62, 0.95]) fx.ring(port.x + (ex - port.x) * u, port.z + (ez - port.z) * u, 0.3, 2.2, 0.24, war() ? col : 0xffffff, 2.2, 1.5);
      fx.ring(port.x, port.z, 0.3, 2.4, 0.22, col, 2.3, port.y); fx.shake(0.3);
      g.audio.play('rail', { pitch: 0.82 });
      break;
    }
    case 'gatturret': {
      const st = bk.gat[slot];
      st.t = b.dur || 6.5; st.cd = 0.05; st.ang = p.aim; st.b = b;
      g.audio.play('equip'); g.banner(['Pepper crank!', 'VULCAN ONLINE'], 'good', 1.0);
      break;
    }
    case 'grapple': {
      p.mech.backFire(0.9, slot);
      const port = p.mech.backPort(0, _v, slot), rng = (b.range || 19) * rngM;
      const ang = Math.atan2(p.aimPoint.x - p.x, p.aimPoint.z - p.z);
      const res = g.hitscan(p.x, p.z, ang, rng, 0, { pierce: false, width: 0.75 });
      const hitE = res.hits[0], col = war() ? 0x9ae8ff : 0xff8ac4;
      const pullable = hitE && !hitE.isBoss && !hitE.static && !hitE.isVehicle && (hitE.radius || 1) < 1.45 && hitE.type !== 'heavy' && hitE.type !== 'charger';
      if (pullable) {
        const cluster = [hitE, ...g.enemiesNear(hitE.x, hitE.z, 3.8 * aoeM, 4).filter((/** @type {any} */ o) => o !== hitE && !o.isBoss && !o.static && (o.radius || 1) < 1.45)];
        const dmg = (b.dmg || 180) * outK;
        for (const e of cluster) {
          e.plateOffT = Math.max(e.plateOffT || 0, 3.0);
          control(e, 'stun', 1.1);
          g.damage(e, e === hitE ? dmg : dmg * 0.65, { x: e.x, z: e.z, y: 1.5, kind: 'rail', ap: true });
        }
        bk.grapples.push({ mode: 'pull', list: cluster.map((e) => ({ e, x0: e.x, z0: e.z })), t: 0, T: 0.26, col, slot });
        fx.beam(port.x, port.y, port.z, hitE.x, 1.5, hitE.z, col, 0.24, 0.28, 2);
        g.audio.play('tether');
      } else if (hitE || res.dist < rng - 0.3) {
        const tx = hitE ? hitE.x - Math.sin(ang) * ((hitE.radius || 1) + 1.3) : p.x + Math.sin(ang) * Math.max(1.5, res.dist - 1.2);
        const tz = hitE ? hitE.z - Math.cos(ang) * ((hitE.radius || 1) + 1.3) : p.z + Math.cos(ang) * Math.max(1.5, res.dist - 1.2);
        bk.grapples.push({ mode: 'zip', x0: p.x, z0: p.z, x1: tx, z1: tz, ax: p.x + Math.sin(ang) * res.dist, az: p.z + Math.cos(ang) * res.dist, t: 0, T: 0.28, dmg: 240 * outK * splM, aoe: (b.aoe || 4.0) * aoeM, col, slot });
        p.invulnT = Math.max(p.invulnT || 0, 0.35);
        fx.beam(port.x, port.y, port.z, p.x + Math.sin(ang) * res.dist, 1.6, p.z + Math.cos(ang) * res.dist, col, 0.26, 0.3, 2);
        g.audio.play('tether'); g.audio.play('dash', { pitch: 1.2 });
      } else {
        fx.beam(port.x, port.y, port.z, p.x + Math.sin(ang) * rng, 1.5, p.z + Math.cos(ang) * rng, col, 0.14, 0.18, 2);
        g.audio.play('tether', { vol: 0.5 });
      }
      break;
    }
    case 'carpet': {
      p.mech.backFire(1.0, slot);
      const dx = p.aimPoint.x - p.x, dz = p.aimPoint.z - p.z, dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl;
      const startX = p.aimPoint.x - ux * 7.5, startZ = p.aimPoint.z - uz * 7.5;
      bk.carpets.push({ x: startX, z: startZ, ux, uz, step: 3.1, left: b.count || 6, cd: 0.08, dmg: (b.dmg || 145) * outK * splM, aoe: (b.aoe || 3.2) * aoeM, dur: b.dur || 5, burnDps: 50 * outK });
      g.audio.play('missile', { pitch: 0.85 }); g.audio.play('vent', { vol: 0.5 });
      break;
    }
    case 'cryobomb': {
      p.mech.backFire(1.0, slot);
      const n = b.count || 5, aoe = (b.aoe || 3.4) * aoeM, ax = p.aimPoint.x, az = p.aimPoint.z;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + p.aim, rad = i === 0 ? 0 : 2.4 * aoeM;
        p.salvo.push({ b, side: slot, t: i * 0.04, kind: 'cryobomb', i, tx: ax + Math.sin(a) * rad, tz: az + Math.cos(a) * rad, dmg: (b.dmg || 95) * outK * splM, aoe });
      }
      bk.cryoBursts.push({ x: ax, z: az, r: aoe + 2.5 * aoeM, t: 0.48 + (n - 1) * 0.04 + 0.02 });
      break;
    }
    case 'tether': {
      p.mech.backFire(0.9, slot);
      const dx = p.aimPoint.x - p.x, dz = p.aimPoint.z - p.z, d = Math.hypot(dx, dz) || 1, step = Math.min(22 * rngM, d);
      const px = clamp(p.x + (dx / d) * step, -g.world.half + 2, g.world.half - 2), pz = clamp(p.z + (dz / d) * step, -g.world.half + 2, g.world.half - 2);
      const port = p.mech.backPort(0, _v, slot);
      fx.beam(port.x, port.y, port.z, px, 0.8, pz, war() ? 0xb9a2ff : 0xffc87a, 0.22, 0.28, 2);
      bk.pylons.push({ x: px, z: pz, r: (b.aoe || 8.5) * aoeM, t: b.dur || 5, cd: 0.02, dmg: (b.dmg || 72) * outK });
      g.audio.play('tether'); g.audio.play('land', { vol: 0.5, pitch: 1.2 });
      break;
    }
    case 'flak': {
      p.mech.backFire(0.9, slot);
      const n = b.count || 4, r = (b.aoe || 4.5) * aoeM;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283, rad = i ? 2.2 : 0;
        bk.airbursts.push({ x: p.aimPoint.x + Math.cos(a) * rad, z: p.aimPoint.z + Math.sin(a) * rad, t: 0.14 + i * 0.09, r, dmg: (b.dmg || 135) * outK * splM, burn: !!X.burn });
      }
      g.audio.play('flak');
      break;
    }
    case 'jetslam': {
      const dx = p.aimPoint.x - p.x, dz = p.aimPoint.z - p.z, d = Math.hypot(dx, dz) || 1, step = Math.min((b.range || 16) * rngM, d);
      const lim = g.world.half - 2.2, x1 = clamp(p.x + (dx / d) * step, -lim, lim), z1 = clamp(p.z + (dz / d) * step, -lim, lim);
      g.explode(p.x, p.z, 3.2 * aoeM, 110 * outK, 0, { noFx: true });
      fx.ring(p.x, p.z, 0.5, 3.4, 0.28, 0xffd84a, 2.2, 0.6); fx.dust(p.x, p.z, 10, 0.6, 4);
      bk.jet = { x0: p.x, z0: p.z, x1, z1, t: 0, T: 0.46, dmg: (b.dmg || 360) * outK * splM, aoe: (b.aoe || 5.5) * aoeM };
      p.dashT = 0; p.untargetable = true;
      fx.telegraph(x1, z1, (b.aoe || 5.5) * aoeM, 0.46, 0xffffff);
      g.audio.play('jump', { pitch: 0.9 }); g.banner(['Popped right over!', 'SLAM THRUSTERS'], 'good', 1.0);
      break;
    }
    case 'autoload': {
      instantReload(p);
      p.heat = Math.max(0, p.heat - p.heatCap * 0.4);
      if (p.heat < p.heatCap * 0.5) p.overheated = false;
      bk.autoloadT = b.dur || 5;
      fx.ring(p.x, p.z, 0.5, 3.8, 0.32, 0xffd84a, 2.2, 0.9);
      g.audio.play('reloadOk'); g.banner(['Order up on the belt!', 'BELTED OVERDRIVE'], 'good', 1.1);
      break;
    }
    case 'bitrack': {
      bk.bitT = b.dur || 10; bk.bitVolleyCd = 0;
      for (const f of p.funnels) { f.x = p.x; f.z = p.z; f.m.visible = true; }
      fx.ring(p.x, p.z, 0.6, 3.8, 0.3, p.mech.pal.G, 2.2, 0.9);
      g.audio.play('equip'); g.banner(['Steamer squad out!', 'FUNNELS DEPLOYED'], 'good', 1.1);
      break;
    }
    case 'amp': {
      const r = (b.aoe || 8.5) * aoeM;
      bk.ampT = b.dur || 6; bk.ampR = r;
      g.explode(p.x, p.z, r, (b.dmg || 125) * outK, 0, { noFx: true, heavy: true });
      fx.ring(p.x, p.z, 0.8, r, 0.42, war() ? 0x6ff2ff : 0x88d468, 2.4, 0.8);
      g.audio.play('chime'); g.audio.play('shield', { pitch: 1.35 });
      g.banner(['Whisked together!', 'RESONANCE AURA'], 'good', 1.1);
      break;
    }
  }
}

/** Process staggered salvo projectiles & lobbed ordnance. @param {any} p @param {number} dt */
export function bkSalvoTick(p, dt) {
  const g = p.game, X = p.stats.x || {};
  for (let i = p.salvo.length - 1; i >= 0; i--) {
    const s = p.salvo[i], b = s.b || p.back;
    s.t -= dt;
    if (s.t > 0) continue;
    p.salvo.splice(i, 1);
    if (s.kind === 'droneSalvo') {
      const d = s.drone || p, ang = s.target && s.target.alive ? Math.atan2(s.target.x - d.x, s.target.z - d.z) : p.aim;
      g.proj.spawn({ team: 0, kind: 'missile', style: 'b_drone', x: d.x, y: 2.4, z: d.z, ang: ang + rand(-0.35, 0.35), speed: 12, accel: 48, maxSpeed: 36, life: 2.6, dmg: s.dmg, aoe: s.aoe, wid: 0.2, len: 0.6, r: 0.3, target: s.target, turn: 7 * p.stats.lock, color: p.mech.pal.G, k: 1.4, heavy: true });
      g.audio.play('missile', { vol: 0.45, pitch: 1.25 });
      continue;
    }
    p.mech.backFire(s.kind === 'missile' || s.kind === 'swarm' ? 0.5 : 1, s.side);
    const port = p.mech.backPort(s.i, _v, s.side), side = s.i % 2 ? 1 : -1;
    if (s.kind === 'missile') {
      const marked = s.target && s.target.markT > 0;
      g.proj.spawn({ team: 0, kind: 'missile', style: 'b_missile', x: port.x, y: 2.2, z: port.z, ang: p.aim + side * rand(0.4, 1.1), speed: 10, accel: 48, maxSpeed: 36, life: 3.1, dmg: s.dmg ?? b.dmg, aoe: s.aoe ?? b.aoe, wid: 0.24, len: 0.75, r: 0.32, target: s.target, turn: (marked ? 8.5 : 6.2) * p.stats.lock * (X.homing ? 1.3 : 1), color: war() ? 0xff9a5a : 0xff8ab8, k: 1.4, heavy: true, ...(X.burn ? { status: { burn: 10 } } : {}) });
      g.fx.smoke(port.x, port.y, port.z, 2, 0.4); g.audio.play('missile');
    } else if (s.kind === 'swarm') {
      g.proj.spawn({ team: 0, kind: 'missile', style: 'b_swarm', x: port.x, y: 2.2, z: port.z, ang: p.aim + side * rand(0.3, 1.45), speed: 11, accel: 44, maxSpeed: 34, life: 2.9, dmg: s.dmg ?? b.dmg, aoe: s.aoe ?? b.aoe, wid: 0.18, len: 0.55, r: 0.28, target: s.target, corkscrew: side * 2.2, turn: 6.5 * p.stats.lock * (X.homing ? 1.3 : 1), color: war() ? 0x7ae8ff : 0xff9ad0, crushSwarm: true, status: { shock: 2.2 }, k: 1.4 });
      g.audio.play('missile', { pitch: 1.3, vol: 0.55 });
    } else if (s.kind === 'mortar') {
      const tx = s.tx ?? p.aimPoint.x, tz = s.tz ?? p.aimPoint.z, aoe = s.aoe ?? b.aoe, dmg = s.dmg ?? b.dmg;
      g.proj.lob({ team: 0, style: 'b_mortar', color: war() ? 0xff9a3c : 0xffc21a, x0: port.x, y0: port.y, z0: port.z, x1: tx, z1: tz, T: 0.76, dmg, aoe, height: 6.2, heavy: true, breach: 2.5, shove: 10, rider: { status: { sticky: 2.5, ...(X.burn ? { burn: 10 } : {}) } } });
      g.fx.smoke(port.x, port.y, port.z, 3, 0.5); g.fx.shake(0.1); g.audio.play('mortar');
    } else if (s.kind === 'arty') {
      const tx = s.tx ?? p.aimPoint.x, tz = s.tz ?? p.aimPoint.z, aoe = s.aoe ?? b.aoe, dmg = s.dmg ?? b.dmg;
      g.proj.lob({ team: 0, style: 'b_arty', color: war() ? 0xffb060 : 0xf2dcb8, x0: port.x, y0: port.y, z0: port.z, x1: tx, z1: tz, T: 1.02, dmg, aoe, height: 8.5, heavy: true, breach: 3.5, shove: 15, rider: { stun: 1.2, zone: { type: 'burn', r: aoe * 0.72, t: 4, dmg: 45 * bkOutMul(p) } } });
      g.fx.smoke(port.x, port.y, port.z, 5, 0.7); g.fx.shake(0.22); g.audio.play('cannon', { pitch: 0.7 });
    } else if (s.kind === 'cryobomb') {
      const tx = s.tx ?? p.aimPoint.x, tz = s.tz ?? p.aimPoint.z, aoe = s.aoe ?? b.aoe, dmg = s.dmg ?? b.dmg;
      g.proj.lob({ team: 0, style: 'b_cryobomb', x0: port.x, y0: port.y, z0: port.z, x1: tx, z1: tz, T: 0.48, dmg, aoe, height: 4.8, color: 0x9ae8ff });
      g.audio.play('mortar', { pitch: 1.3, vol: 0.55 });
    }
  }
}

/** Per-frame update for all active back-unit beams, turrets, grapples, gliders, pylons, slam-jets, drones, and buffs. @param {any} p @param {number} dt */
export function bkUpdate(p, dt) {
  const g = p.game, fx = g.fx, S = p.stats, bk = p.bk;
  if (!bk) return;

  // Kit init: stacking Syrup Jug opening barriers & Tip Jar scrap bonus
  if (!p._bkKitInit) {
    p._bkKitInit = true;
    const openN = p.bkCount('opening'), incN = p.bkCount('income');
    if (openN > 0) { p.barrier = Math.max(p.barrier || 0, 0) + 320 * openN * (S.backMul || 1); p.jellyT = Math.max(p.jellyT || 0, 40); }
    if (incN > 0) S.scrapMul *= Math.pow(1.3, incN);
  }

  // Multi-charge background regeneration (mines, railpack, grapple)
  const cdMul = S.backCdMul || 1;
  for (let s = 0; s < 2; s++) {
    const b = p.backs[s];
    if (!b || !RECHARGE_BK.has(b.bk)) continue;
    const mx = p.maxCharges[s] || 0;
    if (p.chargesArr[s] < mx) {
      p.chargeRegen[s] -= dt;
      if (p.chargeRegen[s] <= 0) {
        p.chargesArr[s]++;
        p.chargeRegen[s] = p.chargesArr[s] < mx ? (b.cd || 7) * cdMul : 0;
        if (p.backCds[s] > 0 && p.chargesArr[s] === 1) p.backCds[s] = 0;
      }
    } else p.chargeRegen[s] = 0;
  }

  // Timed back buffs
  if (bk.parryWin > 0) bk.parryWin -= dt;
  if (bk.overCoolT > 0) bk.overCoolT -= dt;
  if (bk.autoloadT > 0) bk.autoloadT -= dt;
  if (bk.medicT > 0) bk.medicT -= dt;
  if (bk.soupT > 0) bk.soupT -= dt;
  if (bk.copyCritT > 0) bk.copyCritT -= dt;
  if (bk.mochiInvT > 0) bk.mochiInvT -= dt;
  if (bk.chronoT > 0) {
    bk.chronoT -= dt;
    if (bk.chronoT <= 0) {
      g.explode(p.x, p.z, 6.5 * (S.aoeMul || 1), 110 * bkOutMul(p), 0, { noFx: true, heavy: true });
      fx.ring(p.x, p.z, 0.6, 6.5, 0.35, 0xffe6a0, 2.2, 0.8); g.audio.play('chime');
    }
  }
  if (bk.ampT > 0) {
    bk.ampT -= dt;
    if (Math.random() < dt * 10) fx.ring(p.x, p.z, bk.ampR * 0.94, bk.ampR, 0.25, war() ? 0x6ff2ff : 0x88d468, 1.2, 0.15);
  }

  // Natural expiry of Toast Rack bulwark -> crust-quake release!
  if (p._wasTaunt && !(p.tauntT > 0)) { p._wasTaunt = false; popTauntQuake(p); }
  if (p.tauntT > 0) p._wasTaunt = true;
  if (!(p.jellyT > 0)) bk.jellyArmed = false;

  // Stacking Mochi Stack (+3%/s up to +50% per unit)
  const scaleN = p.bkCount('scale');
  p.growK = scaleN > 0 ? Math.min(0.5 * scaleN, p.sinceHit * 0.03 * scaleN) : 0;

  // Stacking Second Helping emergency auto-barrier at 35% hull
  if (bk.slabLeft > 0 && p.hp > 0 && p.hp < p.maxHp * 0.35) {
    const n = bk.slabLeft; bk.slabLeft = 0;
    const gain = Math.round(240 * n * (S.backMul || 1));
    p.barrier = Math.max(p.barrier || 0, 0) + gain; p.jellyT = Math.max(p.jellyT || 0, 8);
    fx.debris(p.x, 2, p.z, 10, [0xd8dce4, 0x8a8f98], 9); fx.ring(p.x, p.z, 0.6, 4, 0.3, 0xffffff, 2, 1.2); g.audio.play('break', { vol: 0.6 });
    say(g, p.x, p.z, 'Extra slices: worth it!', 'APPLIQUE BLOWN');
  }

  // Active zone trackers (Birthday Candles +15% dmg inside; Picnic Blanket +25% cooling & +15% rof; Tea Cosy chill & shot-slow)
  for (const arr of [bk.rings, bk.picnics]) for (let i = arr.length - 1; i >= 0; i--) { arr[i].t -= dt; if (arr[i].t <= 0) arr.splice(i, 1); }
  for (let i = bk.fields.length - 1; i >= 0; i--) {
    const f = bk.fields[i]; f.t -= dt; f.tick -= dt;
    if (f.t <= 0) { bk.fields.splice(i, 1); continue; }
    for (const q of g.proj.list) if (q.team === 1 && !q.dead && !q._stasis && Math.hypot(q.x - f.x, q.z - f.z) <= f.r) { q._stasis = true; q.speed *= 0.45; q.life *= 1.4; }
    if (f.tick <= 0) {
      f.tick = 0.35;
      for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - f.x, e.z - f.z) <= f.r + (e.radius || 1)) inflict(g, e, 'chill', 0.14);
    }
  }
  if (bkOnPicnic(p)) p.heat = Math.max(0, p.heat - S.cooling * 0.25 * dt);

  // 1. Fondue Fountain / ION Cannon sweeping beam
  for (let s = 0; s < 2; s++) {
    const st = bk.ion[s];
    if (st.spool > 0) {
      st.spool -= dt;
      const port = p.mech.backPort(0, _v, s);
      if (Math.random() < dt * 45) fx.glow.spawn(port.x + rand(-0.2, 0.2), port.y + rand(-0.2, 0.2), port.z + rand(-0.2, 0.2), 0, 0.5, 0, 0.14, 0.14, 0.02, 0xffffff, war() ? 0x6ff2ff : 0xffb44a, 0, 0, 0, 2.2);
      if (st.spool <= 0) g.audio.play('laser', { pitch: 0.75 });
      continue;
    }
    if (st.t <= 0 || !st.b) continue;
    st.t -= dt; st.tick -= dt;
    const port = p.mech.backPort(0, _v, s), rng = (st.b.range || 25) * (S.rangeMul || 1) * (S.beamMul || 1);
    const ang = Math.atan2(p.aimPoint.x - port.x, p.aimPoint.z - port.z);
    const res = g.hitscan(port.x, port.z, ang, rng, 0, { pierce: true, width: 0.65 });
    const sx = Math.sin(ang), sz = Math.cos(ang), ex = port.x + sx * res.dist, ez = port.z + sz * res.dist;
    const col = war() ? 0x6ff2ff : 0xc86a28;
    if (war()) {
      fx.beam(port.x, port.y, port.z, ex, 1.4, ez, 0xffffff, 0.26, 0.07, 3.1);
      fx.beam(port.x, port.y, port.z, ex, 1.4, ez, col, 0.62, 0.09, 2.2);
      if (fx.shockDome && Math.random() < dt * 16) fx.shockDome(ex, 0.2, ez, 1.15, 0.16, col, 2.1, false);
    } else {
      // Cascading chocolate / caramel Fondue Fountain stream with live 3D splash coronet
      const segN = 6, px = -sz, pz = sx;
      let ax = port.x, ay = port.y, az = port.z;
      for (let sg = 1; sg <= segN; sg++) {
        const u = sg / segN, sag = Math.sin(u * Math.PI) * 0.36, wob = Math.sin(u * 7 - g.time * 14 + s) * 0.11;
        const bx = port.x + (ex - port.x) * u + px * wob, bz = port.z + (ez - port.z) * u + pz * wob, by = port.y + (1.4 - port.y) * u - sag;
        fx.beam(ax, ay, az, bx, by, bz, sg % 2 ? 0xd87c2c : 0x8a4820, 0.46 * (1.08 - u * 0.2), 0.052, 1.55);
        fx.beam(ax, ay + 0.04, az, bx, by + 0.04, bz, 0xffe4a0, 0.16 * (1.08 - u * 0.2), 0.048, 1.7);
        ax = bx; ay = by; az = bz;
      }
      if (fx.crown && Math.random() < dt * 18) fx.crown(ex, 0.12 + (p.gy || 0), ez, 0.85, 0.68, 0.22, 0xffe4a0, 0xd87c2c, 1.65);
      if (fx.spr && Math.random() < dt * 45) fx.spr('honey_drip', ex + rand(-0.3, 0.3), 1.5, ez + rand(-0.3, 0.3), rand(-1.5, 1.5), rand(0.8, 2.6), rand(-1.5, 1.5), 0.5, 0.22, 0.08, 0xffd888, 0x8a4820, 12, 0.5, { bounce: 1, along: 1, keep: 1 });
    }
    // Vaporize incoming shots crossing the ion beam
    for (const q of g.proj.list) {
      if (q.team !== 1 || q.dead) continue;
      const qx = q.x - port.x, qz = q.z - port.z, u = qx * sx + qz * sz;
      if (u > 0 && u < res.dist && Math.hypot(qx - sx * u, qz - sz * u) < 0.95) { q.dead = true; q.life = -1; fx.sparks(q.x, q.y || 1.5, q.z, 3, col, 5); }
    }
    if (st.tick <= 0) {
      st.tick = 0.085;
      const hitDmg = (st.b.dmg || 420) * bkOutMul(p) * 0.085;
      for (const e of res.hits) {
        e.shredT = Math.max(e.shredT || 0, 2.5);
        g.damage(e, hitDmg, { x: e.x, z: e.z, y: 1.5, dx: sx, dz: sz, kind: 'laser', wc: 'heavy' });
      }
    }
  }

  // 2. Pepper Grinder / VULCAN Pod autonomous shoulder tracking rotary
  for (let s = 0; s < 2; s++) {
    const st = bk.gat[s];
    if (st.t <= 0 || !st.b) continue;
    st.t -= dt; st.cd -= dt;
    if (st.cd > 0 || !p.control) continue;
    const port = p.mech.backPort(0, _v, s), rng = (st.b.range || 20) * (S.rangeMul || 1);
    let best = null, bs = 1e9;
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable) continue;
      const dx = e.x - port.x, dz = e.z - port.z, d = Math.hypot(dx, dz);
      if (d > rng || !g.world.los(port.x, port.z, e.x, e.z)) continue;
      const sc = d + Math.abs(angDiff(p.aim, Math.atan2(dx, dz))) * 3.5;
      if (sc < bs) { bs = sc; best = e; }
    }
    if (best) {
      st.cd = 1 / ((st.b.rate || 11) * (S.rof || 1));
      const ang = Math.atan2(best.x - port.x, best.z - port.z) + rand(-0.04, 0.04);
      p.mech.backFire(0.25, s);
      g.proj.spawn({ team: 0, kind: 'bullet', style: 'b_gatturret', x: port.x, y: port.y, z: port.z, ang, speed: 52, life: rng / 52, dmg: (st.b.dmg || 28) * bkOutMul(p), wid: 0.14, len: 0.85, color: war() ? 0xffb86c : 0x5a3a28, ...(S.x?.homing ? { target: best, turn: 2.5 } : {}), ...(S.x?.burn ? { status: { burn: 8 } } : {}) });
      g.audio.play('chain', { vol: 0.35, pitch: 1.15 });
    } else st.cd = 0.08;
  }

  // 3. Taffy Winch / HARPOON Winch active reels & zips
  for (let i = bk.grapples.length - 1; i >= 0; i--) {
    const gr = bk.grapples[i]; gr.t += dt;
    const k = clamp(gr.t / gr.T, 0, 1);
    const port = p.mech.backPort(0, _v, gr.slot || 0);
    if (gr.mode === 'pull') {
      const tx = p.x + Math.sin(p.aim) * 2.8, tz = p.z + Math.cos(p.aim) * 2.8;
      for (const it of gr.list) {
        if (!it.e.alive) continue;
        it.e.x = it.x0 + (tx - it.x0) * k; it.e.z = it.z0 + (tz - it.z0) * k;
        g.world.collide(it.e);
      }
      if (gr.list[0]?.e.alive) fx.beam(port.x, port.y, port.z, gr.list[0].e.x, 1.5, gr.list[0].e.z, gr.col, 0.16, 0.05, 2);
      if (k >= 1) bk.grapples.splice(i, 1);
    } else {
      p.x = gr.x0 + (gr.x1 - gr.x0) * k; p.z = gr.z0 + (gr.z1 - gr.z0) * k;
      p.untargetable = true;
      fx.beam(port.x, port.y, port.z, gr.ax, 1.5, gr.az, gr.col, 0.2, 0.05, 2);
      if (k >= 1) {
        p.untargetable = false; g.world.collide(p);
        g.explode(p.x, p.z, gr.aoe, gr.dmg, 0, { big: true, heavy: true, color: gr.col });
        fx.ring(p.x, p.z, 0.5, gr.aoe, 0.3, gr.col, 2.2, 0.8); fx.shake(0.24); g.audio.play('land', { vol: 0.65 });
        bk.grapples.splice(i, 1);
      }
    }
  }

  // 4. Churro Roller / NAPALM Carpet vector canisters
  for (let i = bk.carpets.length - 1; i >= 0; i--) {
    const c = bk.carpets[i]; c.cd -= dt;
    if (c.cd > 0) continue;
    c.cd = 0.085; c.left--;
    const x = clamp(c.x, -g.world.half + 2, g.world.half - 2), z = clamp(c.z, -g.world.half + 2, g.world.half - 2);
    g.explode(x, z, c.aoe, c.dmg, 0, { heavy: true, color: 0xff7a2a, profile: war() ? undefined : 'honey' });
    for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - x, e.z - z) <= c.aoe + (e.radius || 1)) inflict(g, e, 'burn', 20);
    g.zones.add({ x, z, r: c.aoe * 0.88, t: c.dur, type: 'burn', dmg: c.burnDps, style: 'b_carpet' });
    c.x += c.ux * c.step; c.z += c.uz * c.step;
    if (c.left <= 0) bk.carpets.splice(i, 1);
  }

  // 5. Pretzel Stake / GRAVITY Pylon pulses
  for (let i = bk.pylons.length - 1; i >= 0; i--) {
    const py = bk.pylons[i]; py.t -= dt; py.cd -= dt;
    if (py.t <= 0) { bk.pylons.splice(i, 1); continue; }
    if (py.cd <= 0) {
      py.cd = 0.9;
      fx.ring(py.x, py.z, py.r, 0.6, 0.32, war() ? 0xb9a2ff : 0xffd84a, 2.0, 0.5);
      fx.beam(py.x, 0.2, py.z, py.x, 3.4, py.z, war() ? 0x7ae8ff : 0xffc87a, 0.22, 0.45, 2);
      for (const e of g.enemyTargets) {
        if (!e.alive || e.untargetable) continue;
        const dx = py.x - e.x, dz = py.z - e.z, d = Math.hypot(dx, dz) || 1;
        if (d <= py.r + (e.radius || 1)) {
          if (!e.isBoss && !e.static) {
            const pull = Math.min(d * 0.55, 3.6);
            e.x += (dx / d) * pull; e.z += (dz / d) * pull; g.world.collide(e);
          }
          inflict(g, e, 'shock', 2.5);
          g.damage(e, py.dmg, { x: e.x, z: e.z, y: 1.5, kind: 'sonar' });
          fx.beam(py.x, 1.8, py.z, e.x, 1.5, e.z, 0x9ae8ff, 0.08, 0.18, 2);
        }
      }
      g.audio.play('tether', { vol: 0.45, pitch: 1.25 });
    }
  }

  // 6. Pop-Top Rack / FLAK Battery passive interceptor + active airbursts
  const flakN = p.bkCount('flak');
  if (flakN > 0 && p.control) {
    bk.flakT -= dt;
    if (bk.flakT <= 0) {
      for (const q of g.proj.list) {
        if (q.team === 1 && !q.dead && Math.hypot(q.x - p.x, q.z - p.z) <= 9.5) {
          q.dead = true; q.life = -1; bk.flakT = 3.5 / flakN;
          const port = p.mech.backPort(0, _v, p.backs[0]?.bk === 'flak' ? 0 : 1);
          fx.beam(port.x, port.y, port.z, q.x, q.y || 1.8, q.z, 0xfff0a0, 0.14, 0.18, 2);
          fx.sparks(q.x, q.y || 1.8, q.z, 6, 0xfff0a0, 7); g.audio.play('flak', { vol: 0.4, pitch: 1.4 });
          break;
        }
      }
      if (bk.flakT <= 0) bk.flakT = 0.25;
    }
  }
  for (let i = bk.airbursts.length - 1; i >= 0; i--) {
    const ab = bk.airbursts[i]; ab.t -= dt;
    if (ab.t > 0) continue;
    bk.airbursts.splice(i, 1);
    fx.ring(ab.x, ab.z, 0.5, ab.r, 0.28, 0xfff0a0, 2.2, 2.2); fx.sparks(ab.x, 2.4, ab.z, 12, 0xffe08a, 9);
    if (fx.shockDome) fx.shockDome(ab.x, 1.9, ab.z, ab.r * 0.9, 0.22, 0xfff0a0, war() ? 2.2 : 1.55, false);
    if (fx.hitFrame) fx.hitFrame(ab.x, 2.35, ab.z, 1.05 + ab.r * 0.2, 0xffffff, 'starburst', 0.08);
    g.audio.play('explode', { size: 0.9, vol: 0.5, pitch: 1.25 });
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable) continue;
      const d = Math.hypot(e.x - ab.x, e.z - ab.z) - (e.radius || 1);
      if (d <= ab.r) {
        const air = !!(e.def?.fly || (e.y || 0) > 0.4);
        g.damage(e, ab.dmg * (air ? 1.35 : 1), { x: e.x, z: e.z, y: 2.0, kind: 'blast', wc: 'heavy' });
        if (ab.burn) inflict(g, e, 'burn', 10);
      }
    }
  }
  for (let i = bk.cryoBursts.length - 1; i >= 0; i--) {
    const cb = bk.cryoBursts[i]; cb.t -= dt;
    if (cb.t > 0) continue;
    bk.cryoBursts.splice(i, 1);
    fx.ring(cb.x, cb.z, 0.8, cb.r, 0.36, 0xdff6ff, 2.4, 0.6);
    if (fx.shockDome) fx.shockDome(cb.x, 0.12, cb.z, cb.r * 0.95, 0.28, 0x9ae8ff, war() ? 2.2 : 1.6, false);
    for (let cs = 0; cs < 6; cs++) {
      const ca = (cs / 6) * 6.283;
      fx.beam(cb.x, 0.2, cb.z, cb.x + Math.cos(ca) * cb.r * 0.78, 1.65, cb.z + Math.sin(ca) * cb.r * 0.78, cs % 2 ? 0xffffff : 0x7ae8ff, 0.11, 0.22, war() ? 2.6 : 1.8);
    }
    g.zones.add({ x: cb.x, z: cb.z, r: cb.r * 0.82, t: 4.5, type: 'slow', style: 'b_cryobomb' });
    for (const e of g.enemyTargets) {
      if (e.alive && !e.untargetable && Math.hypot(e.x - cb.x, e.z - cb.z) <= cb.r + (e.radius || 1)) inflict(g, e, 'chill', 1.05);
    }
  }

  // 7. Dim Sum Basket / FUNNEL Pod orbiting & shot-swatting bits
  if (bk.bitT > 0 && p.funnels.length) {
    bk.bitT -= dt; bk.bitVolleyCd -= dt; bk.bitAng += dt * 2.8;
    p.funnels.forEach((f, idx) => {
      const a = bk.bitAng + (idx / p.funnels.length) * 6.283;
      f.x = damp(f.x, p.x + Math.sin(a) * 3.1, 9, dt);
      f.z = damp(f.z, p.z + Math.cos(a) * 3.1, 9, dt);
      f.y = 2.5 + Math.sin(bk.bitAng * 2 + idx) * 0.22;
      f.m.position.set(f.x, f.y + (p.gy || 0), f.z); f.m.rotation.y += dt * 5;
      f.cd -= dt;
      if (f.cd <= 0) {
        for (const q of g.proj.list) {
          if (q.team === 1 && !q.dead && Math.hypot(q.x - f.x, q.z - f.z) < 1.25) {
            q.dead = true; q.life = -1; f.cd = 0.45;
            fx.sparks(q.x, q.y || 1.8, q.z, 4, 0xffe29a, 6); g.audio.play('shield', { vol: 0.35, pitch: 1.3 });
            break;
          }
        }
      }
    });
    if (bk.bitT <= 0) for (const f of p.funnels) f.m.visible = false;
  }

  // 8. Sous Chef / WINGMAN Drones (1 or 2 autonomous orbiting drones)
  if (p.drones && p.drones.length && p.bkCount('drone') > 0) {
    const db = p.bkOf('drone'), allyK = allyOutMul(p);
    for (const d of p.drones) {
      d.t += dt * 0.95;
      const tx = p.x + Math.sin(d.t) * 2.75, tz = p.z + Math.cos(d.t) * 2.75;
      d.x = damp(d.x, tx, 5.5, dt); d.z = damp(d.z, tz, 5.5, dt);
      d.y = 3.4 + (p.gy || 0) + Math.sin(d.t * 3.1) * 0.2;
      const t = g.nearestEnemy(d.x, d.z, 19);
      if (t) d.ang += clamp(angDiff(d.ang, Math.atan2(t.x - d.x, t.z - d.z)), -9 * dt, 9 * dt);
      else d.ang += clamp(angDiff(d.ang, p.aim), -4 * dt, 4 * dt);
      d.group.position.set(d.x, d.y, d.z); d.group.rotation.y = d.ang;
      for (const r of d.rotors) r.rotation.y += dt * 40;
      d.cd -= dt;
      if (t && d.cd <= 0 && p.control && g.world.los(d.x, d.z, t.x, t.z)) {
        d.cd = 1 / (db.rate || 4.5);
        g.proj.spawn({ team: 0, kind: 'bullet', style: 'b_drone', x: d.x + Math.sin(d.ang) * 0.5, y: 1.8 + (p.gy || 0), z: d.z + Math.cos(d.ang) * 0.5, ang: d.ang + rand(-0.03, 0.03), speed: 44, life: 0.55, dmg: (db.dmg || 26) * allyK, color: p.mech.pal.G, wid: 0.13, len: 0.8, ...(S.x?.homing ? { target: t, turn: 2.2 } : {}) });
        g.audio.play('chain', { vol: 0.35 });
      }
    }
  }
}

/** Ballistic Jump-Jet Slam movement step (returns true while vaulting). @param {any} p @param {number} dt */
export function bkMoveStep(p, dt) {
  const bk = p.bk, J = bk && bk.jet;
  if (!J) return false;
  const g = p.game, fx = g.fx;
  J.t += dt;
  const k = clamp(J.t / J.T, 0, 1);
  p.x = J.x0 + (J.x1 - J.x0) * k; p.z = J.z0 + (J.z1 - J.z0) * k;
  p.y = Math.sin(Math.PI * k) * 6.2; p.untargetable = true;
  p.vx = (J.x1 - J.x0) / J.T; p.vz = (J.z1 - J.z0) / J.T;
  const jvy = (Math.PI * Math.cos(Math.PI * k) * 6.2) / J.T;
  p.heading = Math.atan2(p.vx, p.vz);
  if (fx.streak3D) fx.streak3D(p.x, p.y + 0.9, p.z, p.vx, jvy, p.vz, 2.4, 0.55, war() ? 0xff8a2a : 0xffe08a, war() ? 2.3 : 1.55);
  if (Math.random() < dt * 48) fx.glow.spawn(p.x + rand(-0.4, 0.4), p.y + 0.5, p.z + rand(-0.4, 0.4), 0, -2, 0, 0.25, 0.24, 0.04, 0xffffff, 0xffb44a, 0, 0, 0, 2.3);
  if (k >= 1) {
    bk.jet = null; p.y = 0; p.untargetable = false; p.vx = 0; p.vz = 0; p.dashCd = 0;
    g.world.collide(p);
    g.explode(p.x, p.z, J.aoe, J.dmg, 0, { big: true, heavy: true, color: 0xffb84a, profile: war() ? undefined : 'flour' });
    for (const e of g.enemyTargets) {
      if (!e.alive || e.untargetable) continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d <= J.aoe + (e.radius || 1)) {
        e.plateOffT = Math.max(e.plateOffT || 0, 3.5);
        if (!e.isBoss && !e.static) { control(e, 'stun', 0.9); if (e.knock) e.knock((dx / d) * 13, (dz / d) * 13); }
      }
    }
    if (fx.shockDome) fx.shockDome(p.x, 0.1 + (p.gy || 0), p.z, J.aoe * 1.05, 0.3, 0xffd27a, war() ? 2.3 : 1.6, false);
    if (fx.slashArc) for (let s = 0; s < 2; s++) fx.slashArc(p.x, 0.65 + (p.gy || 0), p.z, p.heading + s * Math.PI, J.aoe * 0.92, { spin: 2.2, tilt: 0.16, c0: 0xffffff, color: 0xffb84a, T: 0.2 });
    fx.ring(p.x, p.z, 0.6, J.aoe, 0.38, 0xffffff, 2.4, 0.8); fx.dust(p.x, p.z, 14, 0.8, 6); fx.shake(0.32);
    g.hitstop(0.06); g.audio.play('land', { vol: 0.8, pitch: 0.78 });
    if (p.mech.walker) p.mech.walker.reset(p.mech.root);
  }
  return true;
}

/** Hopping magnetic mine proximity check + detonation. @param {any} p @param {number} dt */
export function bkMinesTick(p, dt) {
  if (!p.mines || !p.mines.length) return;
  const g = p.game, fx = g.fx;
  for (let i = p.mines.length - 1; i >= 0; i--) {
    const m = p.mines[i]; m.t -= dt;
    let go = m.t <= 0;
    if (m.prox && !go) {
      m.arm -= dt;
      if (m.arm <= 0) {
        for (const e of g.enemyTargets) {
          if (!e.alive || e.untargetable) continue;
          const dx = e.x - m.x, dz = e.z - m.z, d = Math.hypot(dx, dz);
          if (m.hop && d < (e.radius || 1) + 4.5) {
            m.x += (dx / (d || 1)) * Math.min(d, 22 * dt);
            m.z += (dz / (d || 1)) * Math.min(d, 22 * dt);
            for (const r of [m.r1, m.r2]) if (r && r.mesh) r.mesh.position.set(m.x, 0.1, m.z);
          }
          if (d < (e.radius || 1) + 1.85) { go = true; break; }
        }
      }
    }
    if (go) {
      p.mines.splice(i, 1);
      for (const r of [m.r1, m.r2]) if (r) { r.live = false; r.mesh.visible = false; }
      const aoe = m.aoe || 3.8;
      g.explode(m.x, m.z, aoe, m.dmg || 160, 0, { heavy: true });
      if (m.sticky) for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - m.x, e.z - m.z) <= aoe + (e.radius || 1)) inflict(g, e, 'sticky', m.sticky);
      fx.ring(m.x, m.z, 0.4, aoe, 0.28, 0xffc04a, 2.0, 0.5);
    }
  }
}

/** True when player stands inside an active Birthday Candles ring (+15% weapon dmg). @param {any} p */
export function bkInRing(p) {
  const rs = p.bk && p.bk.rings;
  if (!rs || !rs.length) return false;
  for (const r of rs) if (Math.hypot(p.x - r.x, p.z - r.z) <= r.r) return true;
  return false;
}

/** True when player stands inside an active Picnic Blanket (+15% fire rate, +25% cooling). @param {any} p */
export function bkOnPicnic(p) {
  const ps = p.bk && p.bk.picnics;
  if (!ps || !ps.length) return false;
  for (const q of ps) if (Math.hypot(p.x - q.x, p.z - q.z) <= q.r) return true;
  return false;
}

/** Coordinated Funnel Bit cross-beam volley when player lands a hit. @param {any} p @param {any} t */
export function bkOnHit(p, t) {
  const bk = p.bk;
  if (!bk || bk.bitT <= 0 || bk.bitVolleyCd > 0 || !t || !t.alive || !p.funnels.length) return;
  bk.bitVolleyCd = 0.45;
  const g = p.game, fx = g.fx, b = p.bkOf('bitrack'), dmg = (b.dmg || 34) * allyOutMul(p);
  const col = war() ? 0x6ff2ff : 0xffe29a;
  p.funnels.forEach((f, idx) => {
    const a = (idx / p.funnels.length) * 6.283 + g.time * 1.7;
    f.x = t.x + Math.sin(a) * ((t.radius || 1) + 2.4);
    f.z = t.z + Math.cos(a) * ((t.radius || 1) + 2.4);
    f.m.position.set(f.x, 2.2 + (t.gy || 0), f.z);
    fx.beam(f.x, 2.2 + (t.gy || 0), f.z, t.x, 1.5 + (t.gy || 0), t.z, col, 0.14, 0.16, 2);
    if (t.alive) g.damage(t, dmg, { x: t.x, z: t.z, y: 1.5, kind: 'laser' });
  });
  g.audio.play('laser', { vol: 0.35, pitch: 1.45 });
}

/** Elemental contagion spread when an enemy dies inside Matcha Whisk / Resonance Mast aura. @param {any} p @param {any} e */
export function bkOnKill(p, e) {
  const bk = p.bk;
  if (!bk || bk.ampT <= 0 || !e) return;
  const g = p.game, t = g.time || 0, S = e._st;
  const hasBurn = e.burnT > 0, hasMark = e.markT > 0;
  const hasChill = !!(S && (S.chillT > t || S.frozenT > t)), hasShock = !!(S && S.shockT > t), hasSticky = !!(S && S.stickyT > t);
  if (!hasBurn && !hasMark && !hasChill && !hasShock && !hasSticky) return;
  const col = war() ? 0x6ff2ff : 0x88d468;
  for (const o of g.enemyTargets) {
    if (o === e || !o.alive || o.untargetable || Math.hypot(o.x - e.x, o.z - e.z) > 6.2 + (o.radius || 1)) continue;
    if (hasBurn) inflict(g, o, 'burn', e.burnDps || 18);
    if (hasChill) inflict(g, o, 'chill', 0.45);
    if (hasShock) inflict(g, o, 'shock', 3.0);
    if (hasSticky) inflict(g, o, 'sticky', 3.0);
    if (hasMark) inflict(g, o, 'marked', 4.0);
    g.fx.beam(e.x, 1.6, e.z, o.x, 1.6, o.z, col, 0.1, 0.22, 2);
  }
}

/** Reactive defence hooks inside Player.takeDamage (taunt store, soup DR, thorns 3x reflect, jelly bounce/pop, cloche parry).
 * Returns adjusted damage (`<= 0` means fully absorbed/parried). @param {any} p @param {number} d @param {any} info */
export function bkDamage(p, d, info) {
  const g = p.game, fx = g.fx, bk = p.bk;
  if (!bk || d <= 0) return d;

  // Soup of the Day active sip DR (+15%)
  if (bk.soupT > 0) d *= 0.85;

  // Toast Rack Bulwark: 55% damage reduction + store 40% of pre-mitigation damage
  if (p.tauntT > 0) {
    bk.tauntStore = (bk.tauntStore || 0) + d * 0.4;
    d *= 0.45;
  }

  // Avocado Pit / Thorn Lattice: 120% heavy spike reflection to up to 3 nearby hostiles + armour shred
  if (p.thornsT > 0 && d > 0) {
    const targets = g.enemiesNear(p.x, p.z, 16, 3);
    const refDmg = Math.max(28, d * 1.2) * (p.stats.backMul || 1);
    for (const ne of targets) {
      ne.shredT = Math.max(ne.shredT || 0, 3.5);
      g.damage(ne, refDmg, { x: ne.x, z: ne.z, y: 1.5, kind: 'rail', wc: 'heavy' });
      fx.beam(p.x, 1.8, p.z, ne.x, 1.5, ne.z, war() ? 0x8dff6a : 0x8fd05a, 0.12, 0.18, 2);
    }
  }

  // Cloche / Aegis Projector Silver Service Parry (first 0.32s of raising shield!)
  if (p.shieldOn && bk.parryWin > 0) {
    bk.parryWin = 0;
    p.energy = Math.min(p.maxEnergy, p.energy + 12);
    const sb = p.bkOf('shield'), r = (sb.aoe || 5.5) * (p.stats.aoeMul || 1), pDmg = (sb.dmg || 180) * bkOutMul(p);
    g.explode(p.x, p.z, r, pDmg, 0, { noFx: true, heavy: true });
    for (const e of g.enemyTargets) {
      const dx = e.x - p.x, dz = e.z - p.z, dist = Math.hypot(dx, dz) || 1;
      if (e.alive && dist <= r + (e.radius || 1)) { if (e.knock) e.knock((dx / dist) * 12, (dz / dist) * 12); e.plateOffT = Math.max(e.plateOffT || 0, 2.5); }
    }
    fx.ring(p.x, p.z, 0.6, r, 0.3, 0xffffff, 2.6, 1.4); g.audio.play('reloadOk', { pitch: 1.25 });
    say(g, p.x, p.z, 'Silver service!', 'PERFECT PARRY', 'crit');
    return 0;
  }

  // Jelly Mould reactive bounce & early-shatter sticky burst
  if (p.barrier > 0 && !p.shieldOn && bk.jellyArmed) {
    for (const e of g.enemyTargets) {
      const dx = e.x - p.x, dz = e.z - p.z, dist = Math.hypot(dx, dz) || 1;
      if (e.alive && dist < p.radius + (e.radius || 1) + 1.4 && e.knock) e.knock((dx / dist) * 12, (dz / dist) * 12);
    }
    if (d >= p.barrier) {
      bk.jellyArmed = false;
      const jb = p.bkOf('jelly'), r = (jb.aoe || 5.0) * (p.stats.aoeMul || 1);
      g.explode(p.x, p.z, r, (jb.dmg || 220) * bkOutMul(p) * (p.stats.splashMul || 1), 0, { noFx: true, heavy: true });
      for (const e of g.enemyTargets) if (e.alive && Math.hypot(e.x - p.x, e.z - p.z) <= r + (e.radius || 1)) inflict(g, e, 'sticky', 3.5);
      fx.ring(p.x, p.z, 0.6, r, 0.35, war() ? 0x4affc8 : 0xff8aa8, 2.4, 0.8);
    }
  }
  return d;
}
