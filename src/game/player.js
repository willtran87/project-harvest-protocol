// Player war-frame: momentum movement, independent torso traverse, dash variants,
// heat + energy management, arm weapons and back units.
import * as THREE from 'three';
import { Mech } from '../mech/mech.js';
import { buildDrone } from '../mech/builders.js';
import { toonMat } from '../gfx/build.js';
import { clamp, lerp, angDiff, rand, damp } from '../core/util.js';
import { applyMods } from '../mech/mods.js';
import { wfx } from './weaponfx.js';
import { Theme } from '../core/theme.js';

const _v = new THREE.Vector3(), _m = new THREE.Vector3();

class Gun {
  constructor(player, side, def) {
    this.p = player; this.side = side; this.def = def;
    this.cd = 0; this.spinV = 0; this.charge = 0; this.beam = null; this.tick = 0; this.burstLeft = 0; this.burstT = 0;
    this.name = (side > 0 ? 'L' : 'R');
  }

  get ready() { return this.def.charge ? this.charge / this.def.charge : this.cd <= 0 ? 1 : 1 - clamp(this.cd * this.rate(), 0, 1); }
  rate() { const d = this.def, S = this.p.stats; return Math.max(0.1, d.rate * (d.wk === 'blade' ? 1 : S.rof) * this.p.rateMul()); }

  update(dt, held) {
    const P = this.p, d = this.def, g = P.game, fx = g.fx, audio = g.audio;
    this.cd -= dt;
    const can = P.canFire;
    if (d.wk === 'laser') {
      const on = held && can;
      if (on) {
        P.addHeat(d.heat * dt);
        const m = P.mech.muzzle(this.side, _m);
        const ang = P.fireAngle(m);
        const res = g.hitscan(m.x, m.z, ang, d.range * P.stats.rangeMul, 0, {});
        const ex = m.x + Math.sin(ang) * res.dist, ez = m.z + Math.cos(ang) * res.dist;
        if (!this.beam) this.beam = fx.holdBeam(d.color, 2.8);
        this.beam.set(m.x, m.y, m.z, ex, m.y, ez, 0.13 + Math.random() * 0.07);
        this.tick += dt;
        if (this.tick >= 0.1) {
          this.tick -= 0.1;
          const crit = P.rollCrit();
          if (res.hits[0]) g.damage(res.hits[0], d.dmg * 0.1 * P.dmgMul() * (crit ? P.stats.critMul : 1), { x: ex, z: ez, y: m.y, crit, kind: 'laser' });
          if (res.ob && res.ob.hp !== undefined) g.damageObstacle(res.ob, d.dmg * 0.1);
          fx.sparks(ex, m.y, ez, 3, d.color, 6);
          fx.light(ex, m.y + 0.5, ez, d.color, 4, 0.12);
          wfx(d.id, 'beam', g, m, ex, ez);
        }
        P.mech.kick(this.side, 0.04);
      } else if (this.beam) { this.beam.release(); this.beam = null; }
      audio.loop('laser' + this.name, on);
      return;
    }
    if (d.wk === 'flame') audio.loop('flame' + this.name, held && can);
    if (d.spin) {
      this.spinV = clamp(this.spinV + (held && can ? dt / d.spin : -dt * 1.4), 0, 1);
      P.mech.spin(this.side, this.spinV * 42);
    }
    if (this.burstLeft > 0) {
      this.burstT -= dt;
      if (this.burstT <= 0) { this.fireOne(); this.burstLeft--; this.burstT = 0.075; }
    }
    if (d.charge) {
      if (held && can && this.cd <= 0) {
        if (this.charge === 0) audio.play('charge', { dur: d.charge });
        this.charge += dt;
        const m = P.mech.muzzle(this.side, _m);
        if (Math.random() < dt * 40) fx.glow.spawn(m.x + rand(-0.6, 0.6), m.y + rand(-0.6, 0.6), m.z + rand(-0.6, 0.6), 0, 0, 0, 0.12, 0.12, 0.02, d.color, d.color, 0, 0, 0, 2.2);
        if (this.charge >= d.charge) { P.addHeat(d.heat); this.fireOne(); this.charge = 0; this.cd = 1 / this.rate(); }
      } else this.charge = 0;
      return;
    }
    if (held && can && this.cd <= 0) {
      if (d.spin && this.spinV < 0.3) return;
      P.addHeat(d.heat);
      if (d.burst) { this.burstLeft = d.burst; this.burstT = 0; }
      else this.fireOne();
      this.cd = 1 / (this.rate() * (d.spin ? lerp(0.35, 1, this.spinV) : 1));
    }
  }

  fireOne() {
    const P = this.p, d = this.def, g = P.game, fx = g.fx, S = P.stats;
    const m = P.mech.muzzle(this.side, _m);
    const ang0 = P.fireAngle(m);
    const spread = d.spread * S.spread * (P.moving ? 1.15 : 1);
    const crit = P.rollCrit();
    const dmg = d.dmg * (crit ? S.critMul : 1) * P.dmgMul();
    const X = S.x, R = S.rangeMul;
    // extension riders for ballistic shots
    const bo = { pierceLeft: X.pierce ? 1 : 0, bounce: X.bounce ? 1 : 0, chain: X.bounce ? 1 : 0, ...(X.homing ? { turn: 2.4, target: g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 7) } : {}) };
    let split = !!X.split;
    const spawn = (o) => {
      o.life *= R;
      g.proj.spawn(o);
      if (split) { split = false; for (const a of [0.17, -0.17]) g.proj.spawn({ ...o, ang: o.ang + a, dmg: o.dmg * 0.55 }); }
    };
    const base = { team: 0, x: m.x, y: m.y, z: m.z, color: d.color, crit, style: d.id };
    switch (d.wk) {
      case 'bullet': {
        const n = d.pellets || 1;
        for (let i = 0; i < n; i++) {
          spawn({ ...base, ...bo, kind: 'bullet', ang: ang0 + (Math.random() - 0.5) * 2 * spread, speed: d.speed * rand(0.94, 1.06), life: (d.range / d.speed) * rand(0.9, 1.05), dmg, wid: n > 1 ? 0.12 : 0.14, len: n > 1 ? 0.6 : 1.0 });
        }
        fx.casing(m.x - Math.sin(ang0) * 0.8, m.y, m.z - Math.cos(ang0) * 0.8, ang0 + this.side * 0.4);
        break;
      }
      case 'shell': spawn({ ...base, kind: 'shell', ang: ang0 + (Math.random() - 0.5) * 2 * spread, speed: d.speed, life: d.range / d.speed, dmg, aoe: d.aoe, wid: 0.3, len: 0.8, r: 0.3 }); fx.shake(0.14); fx.smoke(m.x, m.y, m.z, 3, 0.5); break;
      case 'plasma': spawn({ ...base, kind: 'plasma', ang: ang0 + (Math.random() - 0.5) * 2 * spread, speed: d.speed, life: d.range / d.speed, dmg, aoe: d.aoe, wid: 0.6, len: 0.6, r: 0.45, k: 2.6 }); break;
      case 'missile': {
        const t = g.nearestEnemy(P.aimPoint.x, P.aimPoint.z, 13);
        g.proj.spawn({ ...base, kind: 'missile', ang: ang0 + (Math.random() - 0.5) * 2 * spread, speed: d.speed * 0.6, accel: 40, maxSpeed: d.speed * 1.5, life: 2.6, dmg, aoe: d.aoe, wid: 0.2, len: 0.6, r: 0.3, target: t, turn: 5.5 * S.lock, color: 0xffffff, k: 1.4 });
        break;
      }
      case 'flame': g.proj.spawn({ ...base, kind: 'flame', ang: ang0 + (Math.random() - 0.5) * 2 * spread, speed: d.speed * rand(0.85, 1.1), life: d.range / d.speed, dmg, r: 0.4 }); break;
      case 'rail': {
        const res = g.hitscan(m.x, m.z, ang0, d.range * R, 0, { pierce: true, width: 0.5 });
        const ex = m.x + Math.sin(ang0) * res.dist, ez = m.z + Math.cos(ang0) * res.dist;
        for (const t of res.hits) g.damage(t, dmg, { x: t.x, z: t.z, y: m.y, crit, dx: Math.sin(ang0), dz: Math.cos(ang0), kind: 'rail' });
        if (res.ob && res.ob.hp !== undefined) g.damageObstacle(res.ob, dmg);
        fx.beam(m.x, m.y, m.z, ex, m.y, ez, 0xffffff, 0.34, 0.2, 3);
        fx.beam(m.x, m.y, m.z, ex, m.y, ez, d.color, 0.7, 0.34, 2);
        fx.ring(m.x, m.z, 0.3, 2.4, 0.25, d.color, 2, m.y);
        fx.sparks(ex, m.y, ez, 12, d.color, 12);
        wfx(d.id, 'scar', g, m.x, m.z, ex, ez, m.y);
        fx.shake(0.3); g.hitstop(0.04);
        P.vx -= Math.sin(ang0) * 5; P.vz -= Math.cos(ang0) * 5;
        break;
      }
      case 'blade': P.melee(this, dmg, crit); wfx(d.id, 'swing', g, P.x, 1.5, P.z, P.aim); break;
    }
    if (d.wk !== 'blade' && d.wk !== 'flame') fx.muzzle(m.x, m.y, m.z, ang0, d.color, d.kick ? 1 + d.kick * 0.25 : 1);
    wfx(d.id, 'muzzle', g, m.x, m.y, m.z, ang0);
    if (d.wk === 'flame') fx.light(m.x, m.y, m.z, d.color, 3, 0.08);
    P.mech.kick(this.side, d.kick ?? 0.6);
    if (d.wk !== 'flame') g.audio.play(d.snd);
  }

  stop() { if (this.beam) { this.beam.release(); this.beam = null; } this.p.game.audio.loop('laser' + this.name, false); this.p.game.audio.loop('flame' + this.name, false); }
}

export class Player {
  constructor(game, save) {
    this.game = game;
    this.team = 0; this.isPlayer = true;
    const mech = (this.mech = new Mech(save.loadout, save.paint));
    game.scene.add(mech.root);
    const S = (this.stats = applyMods(mech.stats, save.pilot, save.exts));
    this.ext = S.x; this.pilot = S.pilot;
    this.specCd = 0; this.shellT = 0; this.coldT = 0; this.crackT = 0; this.regrowT = 0; this.invulnT = 0; this.leap = null;
    this.sinceHit = 99; this.combo = 0; this.comboT = 0; this.barrierMax = S.x.barrier ? 70 : 0; this.barrier = this.barrierMax;
    this.lastStand = !!S.x.laststand; this.bits = null; this.bitT = 0; this.bitTick = 0;
    this.maxHp = S.armor; this.hp = S.armor;
    this.maxEnergy = S.energy; this.energy = S.energy;
    this.heat = 0; this.heatCap = S.heatCap; this.overheated = false; this.ventT = 0;
    this.x = 0; this.z = 0; this.y = 0; this.vx = 0; this.vz = 0;
    this.heading = Math.PI * 1.25; this.aim = this.heading;
    this.radius = ['legs_tread', 'legs_quad', 'legs_hex', 'legs_wheel', 'legs_tripod', 'legs_trot'].includes(S.parts.legs.id) ? 1.25 : 1.05;
    this.alive = true; this.untargetable = false;
    this.dashT = 0; this.dashCd = 0; this.dashX = 0; this.dashZ = 0; this.regenDelay = 0;
    this.ramHit = new Set();
    this.aimPoint = new THREE.Vector3(0, 0, -5);
    this.guns = [new Gun(this, 1, S.parts.wl), new Gun(this, -1, S.parts.wr)];
    this.back = S.parts.back; this.backCd = 0; this.charges = this.back.charges || 0;
    this.healT = 0; this.shieldOn = false; this.shieldBreak = 0; this.salvo = []; this.moving = false;
    this.control = false; this.hurtFlash = 0; this.lowT = 0;
    const kind = S.parts.legs.id;
    this.align = kind === 'legs_tread' ? 1 : kind === 'legs_wheel' ? 0.85 : kind === 'legs_biped' || kind === 'legs_rj' ? 0.35 : kind === 'legs_trot' ? 0.25 : 0;
    this.aimRate = 14 - S.parts.arms.weight * 0.045;
    this.heavy = S.weight > 420;
    mech.onStep = (pos) => {
      game.fx.dust(pos.x, pos.z, 2, 0.34, 1.3);
      game.audio.play('step', { pitch: this.heavy ? 0.75 : 1, vol: 0.7 });
      if (Theme.idx) { if (Math.random() < 0.5) game.fx.sparks(pos.x, 0.1, pos.z, 1, 0xffb060, 3); } else if (Math.random() < 0.3) game.fx._stars(pos.x, 0.2, pos.z, 1, 0.3);
      if (this.heavy) game.fx.shake(0.035);
    };
    if (this.back.bk === 'shield') {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5, 1), new THREE.MeshBasicMaterial({ wireframe: true, toneMapped: false, transparent: true, depthWrite: false }));
      m.material.color.set(save.paint.G).multiplyScalar(1.7);
      m.layers.set(1); m.visible = false;
      game.scene.add(m);
      this.shieldMesh = m;
    }
    if (this.back.bk === 'drone') {
      const d = buildDrone(mech.pal, toonMat());
      game.scene.add(d.group);
      this.drone = { ...d, x: 0, z: 0, y: 3, cd: 0, ang: 0, t: 0 };
    }
    if (this.pilot.id === 'p_tortoise') {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 1), new THREE.MeshBasicMaterial({ wireframe: true, toneMapped: false, transparent: true, depthWrite: false }));
      m.material.color.set(0xffd27a).multiplyScalar(1.8); m.layers.set(1); m.visible = false;
      game.scene.add(m);
      this.shellMesh = m;
    }
    if (S.x.orbit) {
      this.bits = [0, 1].map(() => {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false }));
        m.material.color.set(save.paint.G).multiplyScalar(2.2); m.layers.set(1);
        game.scene.add(m);
        return { m, cd: 0, x: 0, z: 0 };
      });
    }
    mech.place(0, 0, this.heading); mech.boot();
  }

  rollCrit() { return this.crackT > 0 || Math.random() < this.stats.crit; }
  dmgMul() { return this.ext.overdrive ? 1 + 0.4 * clamp(this.heat / this.heatCap, 0, 1) : 1; }
  rateMul() { return (1 + this.combo * 0.06) * (this.coldT > 0 ? 1.25 : 1) * (this.overT > 0 ? 1.3 : 1); }

  // Pilot special (F).
  special() {
    this.mech.emote('roar');
    const g = this.game, fx = g.fx, id = this.pilot.id;
    this.specCd = this.pilot.cd;
    g.banner(this.pilot.special, 'good', 1.1);
    switch (id) {
      case 'p_tortoise': this.shellT = 2.6; g.audio.play('shield'); g.audio.play('land', { vol: 0.5 }); fx.ring(this.x, this.z, 0.5, 3.4, 0.3, 0xffd27a, 2); break;
      case 'p_bat': {
        const R = 17;
        for (let i = 0; i < 3; i++) fx.ring(this.x, this.z, 0.5 + i * 1.5, R - i * 3, 0.5 + i * 0.12, i % 2 ? 0xffffff : 0xc89aff, 2, 1.0 + i * 0.4);
        for (const e of g.enemyTargets) {
          if (!e.alive || Math.hypot(e.x - this.x, e.z - this.z) > R) continue;
          e.stunT = e.isBoss || e.static ? 0 : 2.5; e.markT = 6;
          g.damage(e, 40, { x: e.x, z: e.z, y: 1.6, kind: 'sonar' });
        }
        g.audio.play('beep', { pitch: 2.4 }); g.audio.play('beep', { pitch: 3.1, vol: 0.7 }); g.audio.play('dash', { vol: 0.6 }); fx.shake(0.2);
        break;
      }
      case 'p_tiger': {
        let dx = this.aimPoint.x - this.x, dz = this.aimPoint.z - this.z; const d = Math.hypot(dx, dz) || 1, k = Math.min(1, 15 / d);
        const lim = g.world.half - 2;
        this.leap = { x0: this.x, z0: this.z, x1: clamp(this.x + dx * k, -lim, lim), z1: clamp(this.z + dz * k, -lim, lim), t: 0, T: 0.4 };
        this.dashT = 0; g.audio.play('jump'); fx.dust(this.x, this.z, 10, 0.5, 4);
        break;
      }
      case 'p_seal': this.heat = 0; this.overheated = false; this.ventT = 0; this.coldT = 5; g.audio.play('vent'); fx.ring(this.x, this.z, 0.5, 4, 0.4, 0x9ae8ff, 2); for (let i = 0; i < 14; i++) fx.lit.spawn(this.x + rand(-1, 1), rand(0.5, 2.5), this.z + rand(-1, 1), rand(-2, 2), rand(1, 3), rand(-2, 2), rand(0.5, 1), 0.2, 0.6, 0xe8faff, 0xbfefff, -0.3, 1.5); break;
      case 'p_newt': this.regrowT = 5; g.audio.play('repair'); break;
      case 'p_giraffe': g.spawnDecoy(this.x, this.z, this.heading, 6); g.audio.play('glitch', { vol: 0.4 }); break;
      case 'p_lobster': this.crackT = 5; g.audio.play('crit'); g.audio.play('equip'); fx.ring(this.x, this.z, 0.5, 3.4, 0.3, 0xffd84a, 2.2); break;
      case 'p_cheetah': g.slowT = 5; g.audio.play('charge', { dur: 0.4 }); fx.ring(this.x, this.z, 0.5, 9, 0.5, 0xffffff, 2); g.px.fx.flash = Math.max(g.px.fx.flash, 0.25); break;
    }
  }

  get canFire() { return this.alive && this.control && !this.overheated && this.ventT <= 0 && this.y < 0.3; }

  addHeat(h) {
    if (this.coldT > 0) return;
    this.heat += h;
    if (this.heat >= this.heatCap && !this.overheated) {
      this.heat = this.heatCap; this.overheated = true;
      this.game.audio.play('overheat');
      this.game.banner(['TOO SPICY!', 'OVERHEAT'], 'warn', 1.2);
      if (this.ext.overdrive) { this.game.explode(this.x, this.z, 6.5, 150, 0, { big: true }); this.game.fx.ring(this.x, this.z, 1, 7, 0.35, 0xff9a3c, 2.2); }
    }
  }

  fireAngle(m) {
    const dx = this.aimPoint.x - m.x, dz = this.aimPoint.z - m.z;
    if (dx * dx + dz * dz < 20) return this.aim;
    return this.aim + clamp(angDiff(this.aim, Math.atan2(dx, dz)), -0.3, 0.3);
  }

  melee(gun, dmg, crit) {
    const g = this.game, fx = g.fx, d = gun.def;
    this.mech.swing(gun.side);
    const sa = Math.sin(this.aim), ca = Math.cos(this.aim);
    this.vx += sa * 15; this.vz += ca * 15;
    const R = d.range + 0.6, HA = 1.2;
    let hit = 0;
    for (const t of g.enemyTargets) {
      if (!t.alive || t.untargetable) continue;
      const dx = t.x - this.x, dz = t.z - this.z, dist = Math.hypot(dx, dz);
      if (dist > R + t.radius) continue;
      if (dist > 1.5 && Math.abs(angDiff(this.aim, Math.atan2(dx, dz))) > HA) continue;
      g.damage(t, dmg * this.stats.melee, { x: t.x, z: t.z, y: 1.6, crit, dx: sa, dz: ca, kind: 'blade' });
      hit++;
    }
    for (const o of g.world.obstacles) if (o.alive && o.hp !== undefined && Math.hypot(o.x - this.x, o.z - this.z) < R) g.damageObstacle(o, dmg);
    g.proj.clearArc(this.x, this.z, this.aim, R + 1, HA + 0.2);
    // slash arc
    const n = 7;
    let px = 0, pz = 0;
    for (let i = 0; i <= n; i++) {
      const a = this.aim + (i / n - 0.5) * 2 * HA * gun.side;
      const x = this.x + Math.sin(a) * (R - 0.4), z = this.z + Math.cos(a) * (R - 0.4);
      if (i > 0) { fx.beam(px, 1.5, pz, x, 1.5, z, d.color, 0.5, 0.16, 2.6); fx.beam(px, 1.5, pz, x, 1.5, z, 0xffffff, 0.2, 0.12, 3); }
      px = x; pz = z;
    }
    fx.light(this.x + sa * 2, 2, this.z + ca * 2, d.color, 9, 0.15);
    if (hit) { g.hitstop(0.06); fx.shake(0.25); }
  }

  useBack(pressed, held) {
    const g = this.game, b = this.back, fx = g.fx;
    if (b.bk === 'shield') {
      const want = held && this.shieldBreak <= 0 && this.energy > 4;
      if (want && !this.shieldOn) g.audio.play('shield');
      this.shieldOn = want;
      return;
    }
    if (!pressed || this.backCd > 0) return;
    if (b.bk === 'missile') {
      const targets = g.enemiesNear(this.aimPoint.x, this.aimPoint.z, 18, b.count);
      for (let i = 0; i < b.count; i++) this.salvo.push({ t: i * 0.07, kind: 'missile', target: targets.length ? targets[i % targets.length] : null, i });
      this.backCd = b.cd; this.mech.backAct();
    } else if (b.bk === 'mortar') {
      for (let i = 0; i < b.count; i++) this.salvo.push({ t: i * 0.16, kind: 'mortar', i, ox: i ? rand(-2.6, 2.6) : 0, oz: i ? rand(-2.6, 2.6) : 0 });
      this.backCd = b.cd; this.mech.backAct();
    } else if (b.bk === 'ventburst') {
      if (this.heat < 8) { g.audio.play('error'); return; }
      this.backCd = b.cd; this.mech.backAct();
      const dmg = 60 + this.heat * 2.4;
      g.explode(this.x, this.z, 7.5, dmg, 0, { big: true, color: 0xff9a3c });
      fx.ring(this.x, this.z, 1, 8, 0.4, Theme.idx ? 0xff7a2a : 0xffffff, 2.2, 1.0);
      for (let i = 0; i < 20; i++) { const a = rand(6.28); fx.lit.spawn(this.x + Math.cos(a), 1.2, this.z + Math.sin(a), Math.cos(a) * rand(4, 9), rand(1, 3), Math.sin(a) * rand(4, 9), rand(0.5, 1), 0.3, 0.8, 0xf4f4f4, 0xd0d0d4, -0.4, 2); }
      this.heat = 0; this.overheated = false; g.audio.play('vent');
    } else if (b.bk === 'over') {
      this.backCd = b.cd; this.mech.backAct(); this.overT = 5; this.energy = this.maxEnergy;
      g.audio.play('charge', { dur: 0.3 }); g.audio.play('buy'); fx.ring(this.x, this.z, 0.5, 3.6, 0.3, this.mech.pal.G, 2.2);
      g.banner(['Double shot!', 'OVERCHARGE'], 'good', 1.1);
    } else if (b.bk === 'mines') {
      this.backCd = b.cd; this.mech.backAct(); this.mines = this.mines || [];
      const sa = Math.sin(this.heading), ca = Math.cos(this.heading);
      for (let i = 0; i < b.count; i++) {
        const mx = this.x - sa * 1.6 + ca * (i - 1) * 2.2, mz = this.z - ca * 1.6 - sa * (i - 1) * 2.2;
        const col = Theme.idx ? 0xff3b2a : 0xffc04a;
        this.mines.push({ x: mx, z: mz, t: 25, prox: true, arm: 0.7, dmg: b.dmg, aoe: b.aoe, r1: fx.ring(mx, mz, 0.34, 0.34, 25, col, 2.2, 0.1, false), r2: fx.ring(mx, mz, 0.9, 0.9, 25, col, 1.2, 0.08, false) });
        fx.dust(mx, mz, 3, 0.3, 1);
      }
      g.audio.play('equip');
    } else if (b.bk === 'pulse') {
      this.backCd = b.cd; this.mech.backAct();
      g.explode(this.x, this.z, b.aoe, b.dmg, 0, { noFx: true });
      for (const p of g.proj.list) if (p.team === 1 && Math.hypot(p.x - this.x, p.z - this.z) < b.aoe) { p.dead = true; p.life = -1; fx.sparks(p.x, p.y, p.z, 2, p.color, 4); }
      for (const e of g.enemyTargets) { const dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz) || 1; if (d < b.aoe && e.knock) e.knock((dx / d) * 12, (dz / d) * 12); }
      fx.ring(this.x, this.z, 1, b.aoe, 0.35, this.mech.pal.G, 2.4, 1.2); fx.ring(this.x, this.z, 0.5, b.aoe * 0.7, 0.45, 0xffffff, 1.8, 0.3);
      fx.light(this.x, 2.5, this.z, this.mech.pal.G, 14, 0.3); fx.shake(0.35);
      g.audio.play('glitch', { vol: 0.5 }); g.audio.play('explode', { size: 1.2, vol: 0.6 });
    } else if (b.bk === 'repair') {
      if (this.charges <= 0 || this.hp >= this.maxHp) { g.audio.play('error'); return; }
      this.charges--; this.healT = 4; this.backCd = b.cd; this.mech.backAct();
      g.audio.play('repair');
      g.banner(['Soup\'s on!', 'Nanites deployed'], 'good', 1.2);
    }
  }

  _salvo(dt) {
    const g = this.game, b = this.back;
    for (let i = this.salvo.length - 1; i >= 0; i--) {
      const s = this.salvo[i];
      s.t -= dt;
      if (s.t > 0) continue;
      this.salvo.splice(i, 1);
      this.mech.backFire(s.kind === 'missile' ? 0.5 : 1);
      const port = this.mech.backPort(s.i, _v);
      if (s.kind === 'missile') {
        const side = s.i % 2 ? 1 : -1;
        g.proj.spawn({ team: 0, kind: 'missile', x: port.x, y: 2.2, z: port.z, ang: this.aim + side * rand(0.5, 1.3), speed: 9, accel: 46, maxSpeed: 34, life: 3, dmg: b.dmg, aoe: b.aoe, wid: 0.22, len: 0.7, r: 0.3, target: s.target, turn: 6 * this.stats.lock, color: 0xffffff, k: 1.4 });
        g.fx.smoke(port.x, port.y, port.z, 2, 0.4);
        g.audio.play('missile');
      } else {
        g.proj.lob({ team: 0, x0: port.x, y0: port.y, z0: port.z, x1: this.aimPoint.x + s.ox, z1: this.aimPoint.z + s.oz, T: 1.0, dmg: b.dmg, aoe: b.aoe, height: 7 });
        g.fx.smoke(port.x, port.y, port.z, 3, 0.5);
        g.fx.shake(0.1);
        g.audio.play('mortar');
      }
    }
  }

  takeDamage(d, info = {}) {
    if (!this.alive || this.untargetable) return 0;
    const g = this.game;
    if (this.shellT > 0 || this.invulnT > 0) { g.fx.sparks(info.x ?? this.x, 1.8, info.z ?? this.z, 3, 0xffd27a, 6); g.audio.play('shield', { vol: 0.5 }); return 0; }
    if (this.barrier > 0 && !this.shieldOn) {
      const a = Math.min(this.barrier, d);
      this.barrier -= a; d -= a; this.sinceHit = 0;
      g.fx.sparks(info.x ?? this.x, 1.8, info.z ?? this.z, 3, 0xffffff, 6);
      if (this.barrier <= 0) g.fx.ring(this.x, this.z, 0.8, 3, 0.25, 0xffffff, 1.6);
      if (d <= 0) { g.audio.play('shield', { vol: 0.6 }); return 0; }
    }
    if (this.shieldOn) {
      this.energy -= d * 0.24; this.regenDelay = 0.8;
      g.audio.play('shield');
      g.fx.sparks(info.x ?? this.x, 1.8, info.z ?? this.z, 4, this.mech.pal.G, 7);
      if (this.energy <= 0) { this.energy = 0; this.shieldOn = false; this.shieldBreak = 2.5; g.fx.ring(this.x, this.z, 1, 4, 0.3, this.mech.pal.G, 2); g.audio.play('overheat'); }
      return 0;
    }
    if (this.dashT > 0 && this.stats.dash.type === 'ram') d *= 0.4;
    this.hp -= d; this.sinceHit = 0;
    g.stats.dmgTaken += d;
    this.mech.flash = 0.45; this.hurtFlash = 1;
    if (info.dx !== undefined) this.mech.hit(info.dx, info.dz, d * 2); else this.mech.sq = Math.min(0.18, (this.mech.sq || 0) + 0.06);
    g.fx.shake(clamp(d / 120, 0.08, 0.4));
    g.onPlayerHurt(d);
    g.audio.play('hurt', { vol: clamp(0.4 + d / 60, 0.4, 1) });
    if (this.hp <= 0 && this.lastStand) {
      this.lastStand = false; this.hp = 1; this.invulnT = 3;
      g.explode(this.x, this.z, 8, 160, 0, { big: true }); g.proj.clearTeam(1);
      g.banner(['Doggy bag! Still standing!', 'EMERGENCY PROTOCOL'], 'warn', 2); g.hitstop(0.12); g.px.fx.flash = 0.5;
    } else if (this.hp <= 0) { this.hp = 0; this.die(); }
    return d;
  }

  die() {
    const g = this.game;
    this.alive = false;
    for (const gun of this.guns) gun.stop();
    this.shieldOn = false;
    g.fx.explosion(this.x, 1.6, this.z, 4.5, { debris: [this.mech.pal.A, this.mech.pal.B, 0x4a5160] });
    g.fx.debris(this.x, 2, this.z, 26, [this.mech.pal.A, this.mech.pal.B, 0x4a5160], 13);
    g.audio.play('explode', { size: 3 });
    g.px.fx.flash = 0.7;
    if (g.wrecks) this.mech.shatter(g); else this.mech.root.visible = false;
    if (this.shieldMesh) this.shieldMesh.visible = false;
    g.onPlayerDeath();
  }

  update(dt, input, px) {
    const g = this.game, fx = g.fx, S = this.stats, mech = this.mech;
    if (!this.alive) return;
    const ctl = this.control;
    // ---- aim ----
    if (ctl) px.screenToGround(input.mx, input.my, 1.5, this.aimPoint);
    const wantAim = Math.atan2(this.aimPoint.x - this.x, this.aimPoint.z - this.z);
    this.aim += clamp(angDiff(this.aim, wantAim), -this.aimRate * dt, this.aimRate * dt);

    // ---- movement ----
    let ix = 0, iz = 0;
    if (ctl) {
      const [ax, ay] = input.axis();
      const rx = px.right.x, rz = px.right.z, rl = Math.hypot(rx, rz) || 1;
      const ux = -px.viewDir.x, uz = -px.viewDir.z, ul = Math.hypot(ux, uz) || 1;
      ix = (rx / rl) * ax + (ux / ul) * ay; iz = (rz / rl) * ax + (uz / ul) * ay;
      const l = Math.hypot(ix, iz);
      if (l > 0) { ix /= l; iz /= l; }
    }
    this.moving = ix !== 0 || iz !== 0;
    const dash = S.dash;
    this.dashCd -= dt;
    if (ctl && !this.leap && input.hit('Space') && this.dashCd <= 0 && this.dashT <= 0 && this.energy >= dash.cost) {
      if (this.ext.dashmine) { const mx = this.x, mz = this.z; g.fx.telegraph(mx, mz, 4.2, 0.35, 0x6ff2ff); this.mines = this.mines || []; this.mines.push({ x: mx, z: mz, t: 0.35 }); }
      this.energy -= dash.cost; this.regenDelay = 0.7;
      this.dashT = dash.time; this.dashCd = dash.cd + dash.time;
      if (this.moving) { this.dashX = ix; this.dashZ = iz; } else { this.dashX = Math.sin(this.aim); this.dashZ = Math.cos(this.aim); }
      this.ramHit.clear();
      g.audio.play(dash.type === 'jump' ? 'jump' : 'dash');
      fx.ring(this.x, this.z, 0.5, 2.6, 0.25, 0xffffff, 1.4);
      fx.dust(this.x, this.z, 8, 0.5, 4);
      if (dash.type === 'ram') this.heading = Math.atan2(this.dashX, this.dashZ);
    }
    if (this.dashT > 0) {
      this.dashT -= dt;
      for (const o of g.world.obstacles) if (o.alive && o.hp !== undefined && !o.explosive && Math.abs(o.x - this.x) < o.hx + this.radius + 0.3 && Math.abs(o.z - this.z) < o.hz + this.radius + 0.3) g.damageObstacle(o, 999);
      const k = dash.type === 'jump' ? 1 : 0.6 + 0.4 * (this.dashT / dash.time);
      this.vx = this.dashX * dash.speed * k; this.vz = this.dashZ * dash.speed * k;
      const t = 1 - this.dashT / dash.time;
      if (dash.type === 'jump') {
        this.y = Math.sin(Math.PI * clamp(t, 0, 1)) * 3.4;
        this.untargetable = this.y > 0.8;
      } else {
        // thruster wash
        for (let i = 0; i < 2; i++) fx.glow.spawn(this.x - this.dashX * 1.0 + rand(-0.4, 0.4), rand(0.5, 1.6), this.z - this.dashZ * 1.0 + rand(-0.4, 0.4), -this.dashX * rand(4, 9), rand(0, 1), -this.dashZ * rand(4, 9), rand(0.1, 0.22), 0.4, 0.05, 0xffffff, mech.pal.G, 0, 0, 0, 2.2);
        if (Math.random() < dt * 40) fx.dust(this.x, this.z, 1, 0.4, 2);
      }
      if (dash.type === 'ram') {
        for (const e of g.enemyTargets) {
          if (!e.alive || this.ramHit.has(e)) continue;
          if (Math.hypot(e.x - this.x, e.z - this.z) < this.radius + e.radius + 0.5) {
            this.ramHit.add(e);
            g.damage(e, 90 * (this.pilot.id === 'p_tiger' ? 1.2 : 1), { x: e.x, z: e.z, y: 1.5, dx: this.dashX, dz: this.dashZ, kind: 'ram' });
            if (e.knock) e.knock(this.dashX * 14, this.dashZ * 14);
            fx.shake(0.3); g.hitstop(0.05);
          }
        }
      }
      if (this.dashT <= 0) {
        this.vx *= 0.5; this.vz *= 0.5;
        if (dash.type === 'jump') {
          this.y = 0; this.untargetable = false;
          fx.ring(this.x, this.z, 0.6, 4.6, 0.3, 0xffffff, 1.6); fx.dust(this.x, this.z, 12, 0.6, 5); fx.shake(0.3);
          g.audio.play('land');
          g.explode(this.x, this.z, 4, 45, 0, { silent: true, noFx: true });
          if (mech.walker) mech.walker.reset(mech.root);
        }
      }
    } else {
      const speed = S.speed * (this.ventT > 0 ? 0.6 : 1) * (this.shieldOn ? 0.75 : 1) * (this.shellT > 0 ? 0.55 : 1);
      let f = 1;
      if (this.moving) {
        const want = Math.atan2(ix, iz);
        const diff = angDiff(this.heading, want);
        this.heading += clamp(diff, -S.turn * dt, S.turn * dt);
        f = 1 - this.align * (1 - Math.max(0, Math.cos(diff)));
      }
      const tvx = ix * speed * f, tvz = iz * speed * f;
      const dvx = tvx - this.vx, dvz = tvz - this.vz, dl = Math.hypot(dvx, dvz), md = S.accel * dt;
      if (dl > md) { this.vx += (dvx / dl) * md; this.vz += (dvz / dl) * md; } else { this.vx = tvx; this.vz = tvz; }
    }
    if (this.leap) {
      const L = this.leap;
      L.t += dt;
      const k = Math.min(1, L.t / L.T);
      this.x = L.x0 + (L.x1 - L.x0) * k; this.z = L.z0 + (L.z1 - L.z0) * k;
      this.y = Math.sin(Math.PI * k) * 4.6; this.untargetable = true;
      this.vx = (L.x1 - L.x0) / L.T; this.vz = (L.z1 - L.z0) / L.T;
      this.heading = Math.atan2(this.vx, this.vz);
      if (k >= 1) {
        this.leap = null; this.y = 0; this.untargetable = false; this.vx = 0; this.vz = 0; this.dashCd = 0;
        g.explode(this.x, this.z, 5.5, 150 * S.melee, 0, { big: true });
        fx.ring(this.x, this.z, 0.6, 6, 0.35, 0xffffff, 2); fx.dust(this.x, this.z, 16, 0.7, 6); fx.shake(0.5); g.hitstop(0.06);
        g.audio.play('land');
        g.world.collide(this);
        if (mech.walker) mech.walker.reset(mech.root);
      }
    } else { this.x += this.vx * dt; this.z += this.vz * dt; }
    if (this.y < 1.2) g.world.collide(this);
    else { const lim = g.world.half - this.radius; this.x = clamp(this.x, -lim, lim); this.z = clamp(this.z, -lim, lim); }
    for (const e of g.blockers) {
      if (!e.alive) continue;
      const dx = this.x - e.x, dz = this.z - e.z, d = Math.hypot(dx, dz), rr = this.radius + e.radius;
      if (d < rr && d > 0.001) { this.x = e.x + (dx / d) * rr; this.z = e.z + (dz / d) * rr; }
    }

    // ---- systems ----
    this.regenDelay -= dt;
    // ---- pilot + extensions ----
    this.specCd -= dt; this.shellT -= dt; this.coldT -= dt; this.crackT -= dt; this.invulnT -= dt; this.sinceHit += dt;
    if (ctl && !this.leap && input.hit('KeyF') && this.specCd <= 0) this.special();
    if (this.regrowT > 0) { this.regrowT -= dt; this.hp = Math.min(this.maxHp, this.hp + (0.25 * this.maxHp / 5) * dt); if (Math.random() < dt * 20) fx.glow.spawn(this.x + rand(-1, 1), rand(0.4, 2.6), this.z + rand(-1, 1), 0, rand(1, 3), 0, 0.5, 0.14, 0.03, 0x8dff6a, 0x8dff6a, 0, 0, 0, 2); }
    if (this.pilot.id === 'p_newt' && this.sinceHit > 4 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.006 * dt);
    if (this.barrierMax && this.sinceHit > 5 && this.barrier < this.barrierMax) this.barrier = Math.min(this.barrierMax, this.barrier + 35 * dt);
    if (this.combo > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    if (this.coldT > 0 && Math.random() < dt * 14) fx.glow.spawn(this.x + rand(-1, 1), rand(0.4, 2.8), this.z + rand(-1, 1), 0, rand(0.5, 1.5), 0, 0.5, 0.12, 0.02, 0xffffff, 0x9ae8ff, 0, 0, 0, 1.8);
    if (this.crackT > 0 && Math.random() < dt * 14) fx.glow.spawn(this.x + rand(-1, 1), rand(0.4, 2.8), this.z + rand(-1, 1), 0, rand(1, 2), 0, 0.4, 0.12, 0.02, 0xffffff, 0xffd84a, 0, 0, 0, 2);
    if (g.slowT > 0 && Math.random() < dt * 30) fx.glow.spawn(this.x + rand(-0.6, 0.6), rand(0.4, 2.8), this.z + rand(-0.6, 0.6), 0, 0, 0, 0.25, 0.3, 0.05, mech.pal.G, mech.pal.G, 0, 0, 0, 1.5);
    if (this.mines) for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.t -= dt;
      let go = m.t <= 0;
      if (m.prox && !go) { m.arm -= dt; if (m.arm <= 0) for (const e of g.enemyTargets) if (e.alive && !e.untargetable && !e.def?.fly && Math.hypot(e.x - m.x, e.z - m.z) < e.radius + 2.2) { go = true; break; } }
      if (go) {
        this.mines.splice(i, 1);
        for (const r of [m.r1, m.r2]) if (r) { r.live = false; r.mesh.visible = false; }
        g.explode(m.x, m.z, m.aoe || 4.2, m.dmg || 80, 0, {});
      }
    }
    if (this.overT > 0) { this.overT -= dt; this.energy = this.maxEnergy; if (Math.random() < dt * 16) fx.glow.spawn(this.x + rand(-1, 1), rand(0.4, 2.8), this.z + rand(-1, 1), 0, rand(1, 2.5), 0, 0.4, 0.12, 0.02, 0xffffff, mech.pal.G, 0, 0, 0, 2); }
    if (this.shellMesh) { this.shellMesh.visible = this.shellT > 0; this.shellMesh.position.set(this.x, 1.6, this.z); this.shellMesh.rotation.y += dt * 2; }
    if (this.bits) {
      this.bitT += dt * 2.6; this.bitTick -= dt;
      const tick = this.bitTick <= 0; if (tick) this.bitTick = 0.15;
      this.bits.forEach((b, i) => {
        const a = this.bitT + i * Math.PI;
        b.x = this.x + Math.sin(a) * 2.7; b.z = this.z + Math.cos(a) * 2.7; b.cd -= dt;
        b.m.position.set(b.x, 1.7 + Math.sin(a * 2) * 0.2, b.z); b.m.rotation.y += dt * 6;
        if (b.cd <= 0) for (const p of g.proj.list) { if (p.team === 1 && !p.dead && Math.hypot(p.x - b.x, p.z - b.z) < 1.1) { p.dead = true; p.life = -1; b.cd = 0.25; fx.sparks(p.x, p.y, p.z, 4, mech.pal.G, 6); g.audio.play('shield', { vol: 0.4 }); break; } }
        if (tick) for (const e of g.enemyTargets) if (e.alive && !e.untargetable && Math.hypot(e.x - b.x, e.z - b.z) < e.radius + 0.6) g.damage(e, 9, { x: b.x, z: b.z, y: 1.7, kind: 'bit' });
      });
    }
    if (this.regenDelay <= 0 && !this.shieldOn) this.energy = Math.min(this.maxEnergy, this.energy + S.regen * dt);
    if (this.shieldOn) { this.energy -= 9 * dt; this.regenDelay = 0.4; if (this.energy <= 0) { this.energy = 0; this.shieldOn = false; this.shieldBreak = 2; } }
    this.shieldBreak -= dt;
    if (ctl && input.hit('KeyR') && this.ventT <= 0 && this.heat > 5) { this.ventT = 1.5; g.audio.play('vent'); }
    const venting = this.ventT > 0;
    if (venting) this.ventT -= dt;
    this.heat = Math.max(0, this.heat - S.cooling * (venting ? 4.5 * S.ventMul : this.overheated ? 1.8 : 1) * dt);
    if (this.overheated && this.heat <= this.heatCap * 0.3) this.overheated = false;
    if (venting || this.overheated) {
      if (Math.random() < dt * 30) { const p = mech.backPort(0, _v); fx.lit.spawn(p.x + rand(-0.5, 0.5), p.y + 0.4, p.z + rand(-0.5, 0.5), rand(-1, 1), rand(2, 4), rand(-1, 1), rand(0.4, 0.8), 0.25, 0.7, 0xf2f2f2, 0xcfcfd4, -0.5, 1.2); }
    }
    if (this.healT > 0) {
      this.healT -= dt;
      this.hp = Math.min(this.maxHp, this.hp + (this.back.heal * this.maxHp / 4) * dt);
      if (Math.random() < dt * 20) fx.glow.spawn(this.x + rand(-1, 1), rand(0.4, 2.6), this.z + rand(-1, 1), 0, rand(1, 3), 0, 0.5, 0.14, 0.03, 0x8dff6a, 0x8dff6a, 0, 0, 0, 2);
    }
    // damage smoke
    const frac = this.hp / this.maxHp;
    if (frac < 0.4 && Math.random() < dt * (frac < 0.2 ? 16 : 7)) { fx.smoke(this.x + rand(-0.5, 0.5), 2.4, this.z + rand(-0.5, 0.5), 1, 0.5); if (frac < 0.2) fx.sparks(this.x, 2.2, this.z, 2, 0xffd27a, 5); }
    if (frac < 0.25) { this.lowT -= dt; if (this.lowT <= 0) { this.lowT = 1.1; g.audio.play('lowhp'); } }

    // ---- weapons ----
    this.backCd -= dt;
    if (ctl) {
      this.guns[0].update(dt, input.mb[0]);
      this.guns[1].update(dt, input.mb[2]);
      this.useBack(input.hit('KeyQ', 'ShiftLeft', 'KeyE') || input.mPressed[1], input.down('KeyQ', 'ShiftLeft', 'KeyE') || input.mb[1]);
    } else { this.guns[0].update(dt, false); this.guns[1].update(dt, false); }
    this._salvo(dt);

    mech.setDamage(this.hp / this.maxHp);
    const ne = this.alive ? g.nearestEnemy(this.x, this.z, 15) : null;
    mech.update(dt, { x: this.x, z: this.z, y: this.y, heading: this.heading, aim: this.aim, vx: this.vx, vz: this.vz, skate: this.dashT > 0,
      aimDist: this.aimPoint ? Math.hypot(this.aimPoint.x - this.x, this.aimPoint.z - this.z) : 0, alert: !!ne || (ctl && (input.mb[0] || input.mb[2])),
      look: ne ? Math.atan2(ne.x - this.x, ne.z - this.z) : undefined, heat: this.heat / this.heatCap, overheat: this.overheated, venting });

    if (this.shieldMesh) {
      this.shieldMesh.visible = this.shieldOn;
      this.shieldMesh.position.set(this.x, 1.7, this.z);
      this.shieldMesh.rotation.y += dt * 0.8; this.shieldMesh.rotation.x += dt * 0.3;
    }
    if (this.drone) this._drone(dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);
  }

  _drone(dt) {
    const d = this.drone, g = this.game;
    d.t += dt;
    const tx = this.x + Math.sin(d.t * 0.9) * 2.6, tz = this.z + Math.cos(d.t * 0.9) * 2.6;
    d.x = damp(d.x, tx, 5, dt); d.z = damp(d.z, tz, 5, dt);
    d.y = 3.4 + Math.sin(d.t * 3) * 0.2;
    const t = g.nearestEnemy(d.x, d.z, 18);
    if (t) d.ang += clamp(angDiff(d.ang, Math.atan2(t.x - d.x, t.z - d.z)), -8 * dt, 8 * dt);
    else d.ang += clamp(angDiff(d.ang, this.aim), -4 * dt, 4 * dt);
    d.group.position.set(d.x, d.y, d.z); d.group.rotation.y = d.ang;
    for (const r of d.rotors) r.rotation.y += dt * 40;
    d.cd -= dt;
    if (t && d.cd <= 0 && this.control && g.world.los(d.x, d.z, t.x, t.z)) {
      d.cd = 1 / this.back.rate;
      g.proj.spawn({ team: 0, kind: 'bullet', x: d.x + Math.sin(d.ang) * 0.5, y: 1.8, z: d.z + Math.cos(d.ang) * 0.5, ang: d.ang + rand(-0.04, 0.04), speed: 40, life: 0.6, dmg: this.back.dmg, color: this.mech.pal.G, wid: 0.1, len: 0.7 });
      g.audio.play('chain', { vol: 0.4 });
    }
  }

  dispose() {
    for (const gun of this.guns) gun.stop();
    this.mech.dispose();
    if (this.shieldMesh) { this.shieldMesh.geometry.dispose(); this.game.scene.remove(this.shieldMesh); }
    if (this.shellMesh) { this.shellMesh.geometry.dispose(); this.game.scene.remove(this.shellMesh); }
    if (this.bits) for (const b of this.bits) { b.m.geometry.dispose(); this.game.scene.remove(b.m); }
    if (this.drone) { this.drone.group.traverse((o) => o.geometry && o.geometry.dispose()); this.game.scene.remove(this.drone.group); }
  }
}
