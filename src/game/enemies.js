// Enemy roster and AI. Hostile frames are built from the same parts as the player.
import * as THREE from 'three';
import { Mech } from '../mech/mech.js';
import { buildDrone, buildRoller, buildTurret } from '../mech/builders.js';
import { foodPal } from '../mech/animal.js';
import { Builder, toonMat } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand, damp, randSign } from '../core/util.js';

const _v = new THREE.Vector3();
const _d = { x: 0, z: 0 };

export const ENEMY_DEFS = {
  drone: { name: ['Fruit Fly', 'Scout Drone'], hp: 34, speed: 8.5, radius: 0.65, ai: 'drone', scrap: 5, model: 'drone', fly: true, cost: 1 },
  grunt: { name: ['Crumb', 'Raider Frame'], hp: 105, speed: 5.4, radius: 0.95, ai: 'grunt', scrap: 14, scale: 0.8, cost: 2, range: 18,
    lo: { legs: 'legs_biped', core: 'core_berry', head: 'head_radar', arms: 'arms_light', wl: 'w_auto', wr: 'w_needle' } },
  flak: { name: ['Popper', 'Breach Frame'], hp: 150, speed: 6.4, radius: 1.0, ai: 'flak', scrap: 18, scale: 0.84, cost: 3, range: 11,
    lo: { legs: 'legs_rj', core: 'core_taco', head: 'head_heavy', arms: 'arms_heavy', wl: 'w_flak', wr: 'w_flak' } },
  roller: { name: ['Meatball', 'Breacher Mine'], hp: 46, speed: 11.5, radius: 0.7, ai: 'rusher', scrap: 6, model: 'roller', cost: 1.5 },
  sniper: { name: ['Toothpick', 'Lancer Frame'], hp: 125, speed: 6.2, radius: 0.95, ai: 'sniper', scrap: 22, scale: 0.82, cost: 3.5, range: 34,
    lo: { legs: 'legs_rj', core: 'core_light', head: 'head_giraffe', arms: 'arms_gyro', wl: 'w_rail', wr: 'w_rail' } },
  heavy: { name: ['Casserole', 'Siege Frame'], hp: 540, speed: 3.3, radius: 1.5, ai: 'heavy', scrap: 60, scale: 0.98, cost: 7, range: 22,
    lo: { legs: 'legs_tread', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: 'w_cannon', wr: 'w_chain', back: 'b_armor' } },
  mortar: { name: ['Ladle', 'Mortar Frame'], hp: 230, speed: 3.9, radius: 1.3, ai: 'artillery', scrap: 30, scale: 0.84, cost: 4.5, range: 36,
    lo: { legs: 'legs_hex', core: 'core_reactor', head: 'head_newt', arms: 'arms_noodle', wl: 'w_micro', wr: 'w_micro', back: 'b_mortar' } },
  turret: { name: ['Salt Shaker', 'Sentry Turret'], hp: 190, speed: 0, radius: 0.95, ai: 'turret', scrap: 20, model: 'turret', cost: 2.5, range: 24 },
  swarm: { name: ['Sprinkle', 'Swarmer'], hp: 15, speed: 10.5, radius: 0.45, ai: 'swarm', scrap: 2, model: 'drone', fly: true, cost: 0.5, scale: 0.6 },
  shield: { name: ['Pie Guard', 'Bulwark Frame'], hp: 250, speed: 4.3, radius: 1.15, ai: 'shield', scrap: 26, scale: 0.86, cost: 4, range: 13,
    lo: { legs: 'legs_trot', core: 'core_burrito', head: 'head_boar', arms: 'arms_shield', wl: 'w_grater', wr: 'w_grater' } },
  bomber: { name: ['Egg Tosser', 'Grenadier Frame'], hp: 150, speed: 4.7, radius: 1.0, ai: 'bomber', scrap: 22, scale: 0.82, cost: 3.5, range: 25,
    lo: { legs: 'legs_biped', core: 'core_bao', head: 'head_badger', arms: 'arms_std', wl: 'w_grenade', wr: 'w_egg', back: 'b_mortar' } },
  flamer: { name: ['Chili Breath', 'Purifier Frame'], hp: 290, speed: 5.1, radius: 1.2, ai: 'flamer', scrap: 28, scale: 0.86, cost: 4.5, range: 11,
    lo: { legs: 'legs_hex', core: 'core_reactor', head: 'head_salamander', arms: 'arms_heavy', wl: 'w_chili', wr: 'w_chili' } },
  medic: { name: ['Tea Lady', 'Fabricator Frame'], hp: 120, speed: 6.6, radius: 1.0, ai: 'medic', scrap: 30, scale: 0.8, cost: 4, range: 20,
    lo: { legs: 'legs_hover', core: 'core_parfait', head: 'head_capybara', arms: 'arms_tongs', wl: 'w_needle', wr: 'w_needle', back: 'b_medic' } },
  charger: { name: ['Stampede', 'Ram Frame'], hp: 240, speed: 5.2, radius: 1.2, ai: 'charger', scrap: 26, scale: 0.9, cost: 4, range: 19,
    lo: { legs: 'legs_wheel', core: 'core_taco', head: 'head_boar', arms: 'arms_claw', wl: 'w_lance', wr: 'w_lance' } },
  blinker: { name: ['Sugar Rush', 'Phantom Frame'], hp: 110, speed: 7, radius: 0.95, ai: 'blinker', scrap: 24, scale: 0.8, cost: 3.5, range: 18,
    lo: { legs: 'legs_slither', core: 'core_churros', head: 'head_cheetah', arms: 'arms_churro', wl: 'w_pop', wr: 'w_burst' } },
  carrier: { name: ['Mother Hen', 'Carrier Frame'], hp: 380, speed: 4.0, radius: 1.4, ai: 'carrier', scrap: 44, scale: 0.98, cost: 6, range: 22,
    lo: { legs: 'legs_hover', core: 'core_bagel', head: 'head_radar', arms: 'arms_light', wl: 'w_needle', wr: 'w_needle', back: 'b_drone' } },
  holo: { name: ['Mirage', 'Holo Decoy'], hp: 40, speed: 6.5, radius: 0.95, ai: 'grunt', scrap: 0, scale: 0.86, cost: 1, range: 16, holo: true,
    lo: { legs: 'legs_biped', core: 'core_bagel', head: 'head_beaver', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto' } },
  elite: { name: ['The Sous Chef', 'ACE // Lancer Prime'], hp: 2500, speed: 8.2, radius: 1.3, ai: 'elite', scrap: 260, scale: 1.08, cost: 20, range: 26, boss: true,
    lo: { legs: 'legs_hover', core: 'core_boba', head: 'head_cheetah', arms: 'arms_churro', wl: 'w_plasma', wr: 'w_plasma', back: 'b_missile' } },
  warden: { name: ['The Stockpot', 'WARDEN // Furnace Hull'], hp: 3600, speed: 3.6, radius: 2.0, ai: 'warden', scrap: 340, scale: 1.38, cost: 30, range: 30, boss: true,
    lo: { legs: 'legs_quad', core: 'core_bao', head: 'head_lobster', arms: 'arms_claw', wl: 'w_cannon', wr: 'w_flame', back: 'b_mortar' } },
};

function enemyPal(type, horror) {
  if (ENEMY_DEFS[type].holo) return { A: 0x2ee6ff, B: 0x9af4ff, M: 0x2aa8c8, L: 0x9af4ff, K: 0x1a8aa8, G: 0xffffff };
  if (horror) {
    const A = { drone: 0x4a4f58, grunt: 0x5c4a40, flak: 0x4a4038, roller: 0x3a3f45, sniper: 0x40464c, heavy: 0x4c443c, mortar: 0x454a40, turret: 0x44484e, elite: 0x2c2f36, warden: 0x3a302a }[type] || 0x4a4f58;
    return { A, B: type === 'elite' || type === 'warden' ? 0xe9b22a : 0x8a2f25, M: 0x2a2d33, L: 0x6a707a, K: 0x121316, G: 0xff3b2a };
  }
  const A = { drone: 0xbfe3c0, grunt: 0xf6c9d4, flak: 0xf7e1a0, roller: 0xf2a08a, sniper: 0xc8d8f4, heavy: 0xe8b890, mortar: 0xc8e8c0, turret: 0xf4f0e6, elite: 0xfaf3e4, warden: 0xd8a070 }[type] || 0xf6c9d4;
  return { A, B: type === 'elite' ? 0x3f7fb5 : type === 'warden' ? 0x8a3a2a : 0xffffff, M: 0x9a8f98, L: 0xd8d2dc, K: 0x5a4a55, G: 0xff5a9a };
}

export class Enemy {
  constructor(game, type, x, z, opts = {}) {
    const def = (this.def = ENEMY_DEFS[type]);
    this.game = game; this.type = type; this.team = 1;
    this.x = x; this.z = z; this.y = 0; this.vx = 0; this.vz = 0;
    this.radius = def.radius;
    const tier = game.tier;
    this.maxHp = this.hp = def.hp * (def.boss ? 1 + tier * 0.05 : 1 + tier * 0.11) * (opts.hpMul || 1);
    this.dmgMul = (1 + tier * 0.06) * (opts.dmgMul || 1);
    this.alive = true; this.untargetable = true;
    this.heading = Math.atan2(-x, -z); this.aim = this.heading;
    this.t = rand(10); this.cd = rand(0.6, 1.8); this.cd2 = rand(2, 4); this.cd3 = rand(4, 7);
    this.burst = 0; this.burstT = 0; this.side = 1;
    this.strafe = randSign(); this.strafeT = rand(1.5, 3.5);
    this.los = false; this.losT = rand(0.3);
    this.state = 'drop'; this.dropT = opts.noDrop ? 0 : 0.5; this.aimT = 0; this.lockAng = 0;
    this.kx = 0; this.kz = 0; this.orbit = rand(6.28); this.orbitR = rand(7.5, 11.5);
    this.isBoss = !!def.boss; this.name = def.name;
    this.goal = opts.goal || null; // structure to attack instead of the player
    const horror = Theme.idx === 1;
    const pal = (this.pal = enemyPal(type, horror));
    this.shotColor = horror ? 0xff5a2a : [0xff6aa8, 0xffb04a, 0x7ad8e8, 0xb48af0][type.length % 4];
    if (def.lo) {
      const m = (this.mech = new Mech(def.lo, pal, { scale: def.scale }));
      if (def.holo) { m.mat.dispose(); m.mat = new THREE.MeshBasicMaterial({ color: 0x2ee6ff, wireframe: true, toneMapped: false }); m.mat.color.multiplyScalar(1.4); m.build(); m.root.traverse((o) => { o.castShadow = false; }); }
      this.root = m.root;
      m.place(x, z, this.heading);
      m.onStep = (pos) => { if (def.radius > 1.2) game.fx.dust(pos.x, pos.z, 1, 0.3, 1); };
    } else {
      this.mat = toonMat();
      const fp = { ...foodPal(pal), ...pal };
      const built = def.model === 'drone' ? buildDrone(fp, this.mat) : def.model === 'roller' ? buildRoller(fp, this.mat) : buildTurret(fp, this.mat);
      this.mat.userData.char.value = 0.5; this.mat.userData.dmgColor.value.set(horror ? 0x100e12 : 0x6a3a22);
      this.model = built; this.root = built.group;
      if (def.scale) this.root.scale.setScalar(def.scale);
    }
    game.scene.add(this.root);
    if (this.dropT > 0) { this.y = 16; this._pose(0); }
    else { this.state = 'fight'; this.untargetable = false; this._pose(0); }
  }

  knock(vx, vz) { if (this.def.speed > 0 && !this.isBoss) { this.kx += vx; this.kz += vz; } }

  takeDamage(d, info = {}) {
    if (!this.alive || this.untargetable) return 0;
    // Bulwark frames shrug off most of what hits their front.
    if (this.def.ai === 'shield' && info.dx !== undefined && (Math.sin(this.aim) * -info.dx + Math.cos(this.aim) * -info.dz) > 0.25) {
      d *= 0.2;
      this.game.fx.sparks(info.x ?? this.x, 1.6, info.z ?? this.z, 2, 0xffffff, 6);
      this.blockT = (this.blockT || 0) - 1;
      if (this.blockT < 0) { this.blockT = 8; this.game.floatText(this.x, 3.6, this.z, Theme.idx ? 'BLOCKED' : 'Blocked!', 'warn'); }
    }
    this.hp -= d;
    const hf = this.hp / this.maxHp;
    if (this.mech) { this.mech.flash = 0.55; this.mech.setDamage(hf); if (info.dx !== undefined) this.mech.hit(info.dx, info.dz, d); else this.mech.sq = Math.min(0.16, (this.mech.sq || 0) + 0.03); this.lastDx = info.dx || 0; this.lastDz = info.dz || 0; } else { this.pop = 0.3; this.mat.emissive.setScalar(0.8); this.mat.userData.damage.value = hf < 0.3 ? 1 : hf < 0.6 ? 0.5 : 0; }
    if (info.dx !== undefined && !this.isBoss) this.knock(info.dx * Math.min(6, d * 0.05), info.dz * Math.min(6, d * 0.05));
    if (this.hp <= 0) this.die();
    return d;
  }

  die(silent) {
    if (!this.alive) return;
    const g = this.game, fx = g.fx;
    this.alive = false;
    if (this.beam) { this.beam.release(); this.beam = null; }
    const r = this.radius;
    if (this.def.holo) { fx.sparks(this.x, 1.5, this.z, 18, 0x2ee6ff, 9); fx.ring(this.x, this.z, 0.4, 2.5, 0.25, 0x2ee6ff, 2); }
    else {
      fx.explosion(this.x, this.y + 1.2, this.z, 1.3 + r * 1.3, { debris: [this.pal.A, this.pal.M, this.pal.B] });
      g.audio.play('explode', { size: r, vol: silent ? 0.4 : 1 });
      if (!silent) g.audio.play('death', { vol: 0.6, pitch: 1.3 - r * 0.25 });
      fx.wreck(this.x, this.z, r);
      if (this.isBoss) { for (let i = 0; i < 6; i++) fx.explosion(this.x + rand(-3, 3), rand(1, 3), this.z + rand(-3, 3), rand(2, 4)); g.hitstop(0.25); g.px.fx.flash = 0.5; }
      else if (r > 1.2) g.hitstop(0.05);
    }
    if (!silent) { g.stats.kills++; g.dropScrap(this.x, this.z, this.def.scrap * (1 + g.tier * 0.06)); }
    g.onEnemyDeath(this);
    if (this.mech && !this.def.holo && g.wrecks) this.mech.shatter(g, this.lastDx || 0, this.lastDz || 0);
    else if (this.mech) this.mech.dispose();
    else { this.root.traverse((o) => o.geometry && o.geometry.dispose()); this.mat.dispose(); g.scene.remove(this.root); }
  }

  // ---- helpers ----
  shoot(ang, o = {}) {
    const g = this.game;
    let x = this.x, y = 1.6, z = this.z;
    if (this.mech) { this.side = -this.side; const m = this.mech.muzzle(o.side ?? this.side, _v); x = m.x; y = Math.max(1.3, m.y); z = m.z; this.mech.kick(o.side ?? this.side, 0.6); }
    else { x += Math.sin(ang) * this.radius; z += Math.cos(ang) * this.radius; y = this.def.fly ? 1.7 : 1.5; }
    g.proj.spawn({ team: 1, kind: 'bullet', x, y, z, ang, speed: 16, life: 2.2, dmg: 8 * this.dmgMul, color: this.shotColor, wid: 0.34, len: 0.5, r: 0.26, k: 2.2, ...o, dmg: (o.dmg ?? 8) * this.dmgMul });
    g.fx.muzzle(x, y, z, ang, this.shotColor, 0.7);
    g.audio.play('eshot', { pitch: o.pitch ?? 1, vol: 0.6 });
  }

  _move(dt, mx, mz, speedK = 1) {
    const def = this.def, g = this.game;
    const sp = def.speed * speedK;
    const tvx = mx * sp, tvz = mz * sp;
    const k = 1 - Math.exp(-(def.fly ? 3 : 6) * dt);
    this.vx += (tvx - this.vx) * k; this.vz += (tvz - this.vz) * k;
    this.kx = damp(this.kx, 0, 5, dt); this.kz = damp(this.kz, 0, 5, dt);
    this.x += (this.vx + this.kx) * dt; this.z += (this.vz + this.kz) * dt;
    if (def.fly) { const lim = g.world.half - 1; this.x = clamp(this.x, -lim, lim); this.z = clamp(this.z, -lim, lim); }
    else g.world.collide(this);
    if (Math.hypot(mx, mz) > 0.1) this.heading += clamp(angDiff(this.heading, Math.atan2(mx, mz)), -6 * dt, 6 * dt);
  }

  // Direction toward the target, routed around obstacles when there is no line of sight.
  _approach(tx, tz, out) {
    const g = this.game;
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz) || 1;
    if (!this.def.fly && (!this.los || d > 14)) {
      const flow = this.goal ? g.goalFlow : g.flow;
      if (flow && g.world.flowDir(flow, this.x, this.z, out)) return d;
    }
    out.x = dx / d; out.z = dz / d;
    return d;
  }

  _pose(dt) {
    if (this.mech) this.mech.update(dt, { x: this.x, z: this.z, y: this.y, heading: this.heading, aim: this.aim, vx: this.vx, vz: this.vz, alert: this.state !== 'drop', aimDist: 12 });
    else {
      const m = this.model;
      this.root.position.set(this.x, this.y, this.z);
      if (this.def.model === 'drone') {
        this.root.position.y = this.y + 2.3 + Math.sin(this.t * 4) * 0.2;
        this.root.rotation.y = this.aim;
        this.root.rotation.z = clamp(-this.vx * 0.03, -0.4, 0.4);
        for (const r of m.rotors) r.rotation.y += dt * 40;
      } else if (this.def.model === 'roller') {
        this.root.rotation.y = this.heading;
        m.ball.rotation.x += Math.hypot(this.vx, this.vz) * dt / 0.7;
      } else m.head.rotation.y = this.aim;
      const e = this.mat.emissive;
      if (e.r > 0) e.setScalar(Math.max(0, e.r - dt * 6));
      if (this.pop > 0) { this.pop = Math.max(0, this.pop - dt * 3); const k = this.def.scale || 1; this.root.scale.set(k * (1 + this.pop), k * (1 - this.pop * 0.7), k * (1 + this.pop)); }
    }
  }

  update(dt) {
    if (!this.alive) return;
    const g = this.game, fx = g.fx;
    this.t += dt;
    if (this.state === 'drop') {
      this.dropT -= dt;
      this.y = Math.max(0, (this.dropT / 0.5) * 16);
      if (this.dropT <= 0) {
        this.y = 0; this.state = 'fight'; this.untargetable = false;
        fx.dust(this.x, this.z, 8, 0.5, 4); fx.land(this.x, this.z, this.radius);
        if (this.radius > 1.2) { fx.shake(0.2); g.audio.play('land', { vol: 0.6 }); }
        if (this.mech && this.mech.walker) this.mech.walker.reset(this.mech.root);
      }
      this._pose(dt);
      return;
    }
    if (this.stunT > 0) {
      this.stunT -= dt; this.vx *= 0.8; this.vz *= 0.8; this.burst = 0;
      if (this.state !== 'fight') this.state = 'fight';
      if (this.beam) { this.beam.release(); this.beam = null; }
      if (Math.random() < dt * 8) fx.glow.spawn(this.x + rand(-0.6, 0.6), 3 + rand(0.4), this.z + rand(-0.6, 0.6), rand(-1, 1), 0.4, rand(-1, 1), 0.4, 0.14, 0.03, 0xffffff, 0xffe37a, 0, 0, 0, 2);
      this._pose(dt);
      return;
    }
    const tgt = this.goal && this.goal.alive ? this.goal : (g.decoy && g.decoy.alive && !this.isBoss ? g.decoy : g.player);
    const pl = g.player;
    const dxp = tgt.x - this.x, dzp = tgt.z - this.z;
    const dist = Math.hypot(dxp, dzp) || 0.01;
    this.losT -= dt;
    if (this.losT <= 0) { this.losT = 0.25; this.los = this.def.fly || g.world.los(this.x, this.z, tgt.x, tgt.z); }
    const toAng = Math.atan2(dxp, dzp);
    const active = pl.alive && g.state === 'play';
    this.strafeT -= dt;
    if (this.strafeT <= 0) { this.strafeT = rand(1.4, 3.6); this.strafe = -this.strafe; }
    this.cd -= dt; this.cd2 -= dt; this.cd3 -= dt;
    // visibly failing below a third of its hull
    if (this.hp < this.maxHp * 0.33 && !this.def.holo && Math.random() < dt * 5) { fx.smoke(this.x + rand(-0.4, 0.4), 1.6 + (this.def.fly ? 1 : 0), this.z + rand(-0.4, 0.4), 1, 0.4); if (Math.random() < 0.4) fx.sparks(this.x, 1.8, this.z, 2, 0xffd27a, 4); }
    let mx = 0, mz = 0, aimRate = 5;
    const px_ = -dzp / dist * this.strafe, pz_ = dxp / dist * this.strafe; // perpendicular
    const range = this.def.range || 18;

    switch (this.def.ai) {
      case 'grunt': {
        if (!this.los || dist > range * 0.8) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        else if (dist < range * 0.4) { mx = -dxp / dist * 0.8 + px_ * 0.5; mz = -dzp / dist * 0.8 + pz_ * 0.5; }
        else { mx = px_ * 0.7; mz = pz_ * 0.7; }
        if (active && this.los && dist < range && this.cd <= 0 && this.burst <= 0) { this.burst = this.def.holo ? 2 : 3; this.burstT = 0; this.cd = rand(1.5, 2.3); }
        if (this.burst > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.14; this.burst--; this.shoot(this.aim + rand(-0.07, 0.07), { dmg: this.def.holo ? 4 : 8 }); } }
        break;
      }
      case 'flak': {
        if (!this.los || dist > 7.5) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        else { mx = px_; mz = pz_; }
        if (active && this.los && dist < range && this.cd <= 0) {
          this.cd = rand(1.7, 2.4);
          for (let i = 0; i < 5; i++) this.shoot(this.aim + (i - 2) * 0.13 + rand(-0.03, 0.03), { dmg: 7, speed: 14, life: 1.0, side: this.side });
          g.audio.play('flak', { vol: 0.5 });
        }
        break;
      }
      case 'rusher': {
        this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z;
        if (Math.random() < dt * 14) fx.glow.spawn(this.x, 0.4, this.z, 0, 1, 0, 0.2, 0.2, 0.04, this.pal.G, this.pal.G, 0, 0, 0, 2);
        if (active && dist < this.radius + tgt.radius + 0.5) {
          g.explode(this.x, this.z, 3.2, 34 * this.dmgMul, 1, {});
          this.die(true); g.stats.kills++;
          return;
        }
        break;
      }
      case 'sniper': {
        aimRate = this.state === 'lock' ? 0 : 3.2;
        if (this.state === 'aim' || this.state === 'lock') {
          this.aimT -= dt;
          const m = this.mech.muzzle(1, _v);
          if (!this.beam) this.beam = fx.holdBeam(0xff3020, 1.6);
          const d2 = g.world.rayHit(m.x, m.z, Math.sin(this.aim), Math.cos(this.aim), 46);
          this.beam.set(m.x, m.y, m.z, m.x + Math.sin(this.aim) * d2, m.y, m.z + Math.cos(this.aim) * d2, this.state === 'lock' ? 0.12 : 0.05);
          if (this.state === 'aim' && this.aimT <= 0.3) this.state = 'lock';
          if (this.aimT <= 0) {
            this.beam.release(); this.beam = null;
            const res = g.hitscan(m.x, m.z, this.aim, 46, 1, { width: 0.35 });
            const ex = m.x + Math.sin(this.aim) * res.dist, ez = m.z + Math.cos(this.aim) * res.dist;
            for (const t of res.hits) g.damage(t, 40 * this.dmgMul, { x: t.x, z: t.z, y: m.y, dx: Math.sin(this.aim), dz: Math.cos(this.aim) });
            fx.beam(m.x, m.y, m.z, ex, m.y, ez, 0xffffff, 0.3, 0.18, 3); fx.beam(m.x, m.y, m.z, ex, m.y, ez, 0xff3020, 0.6, 0.3, 2);
            fx.sparks(ex, m.y, ez, 8, 0xff8060, 10);
            g.audio.play('rail', { vol: 0.6 });
            this.mech.kick(1, 1.5); this.mech.kick(-1, 1.5);
            this.state = 'fight'; this.cd = rand(2.4, 3.4);
          }
        } else {
          if (!this.los) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
          else if (dist < 15) { mx = -dxp / dist; mz = -dzp / dist; }
          else if (dist > 30) { mx = dxp / dist; mz = dzp / dist; }
          else { mx = px_ * 0.5; mz = pz_ * 0.5; }
          if (active && this.los && dist < 40 && this.cd <= 0 && Math.abs(angDiff(this.aim, toAng)) < 0.3) { this.state = 'aim'; this.aimT = 1.0; g.audio.play('charge', { dur: 0.9, vol: 0.5 }); }
        }
        break;
      }
      case 'heavy': {
        aimRate = 2.2;
        if (!this.los || dist > 15) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        if (active && this.los && dist < range) {
          if (this.cd <= 0 && Math.abs(angDiff(this.aim, toAng)) < 0.25) {
            this.cd = rand(2.6, 3.2);
            this.shoot(this.aim, { kind: 'shell', dmg: 30, aoe: 2.8, speed: 15, life: 2.2, wid: 0.5, len: 0.8, r: 0.4, side: 1 });
            g.audio.play('cannon', { vol: 0.6 }); fx.shake(0.1);
          }
          if (this.cd2 <= 0 && this.burst <= 0) { this.cd2 = rand(3.4, 4.4); this.burst = 9; this.burstT = 0; }
        }
        if (this.burst > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.08; this.burst--; this.shoot(this.aim + rand(-0.14, 0.14), { dmg: 6, speed: 19, side: -1 }); this.mech.spin(-1, 40); } }
        break;
      }
      case 'artillery': {
        aimRate = 3;
        if (dist < 16) { mx = -dxp / dist; mz = -dzp / dist; }
        else if (dist > 30 || (!this.los && dist > 22)) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        else { mx = px_ * 0.4; mz = pz_ * 0.4; }
        if (active && dist < range && this.cd <= 0) {
          this.cd = rand(3.2, 4.0);
          const p = this.mech.backPort(0, _v);
          const lead = tgt === pl ? 0.9 : 0;
          g.proj.lob({ team: 1, x0: p.x, y0: p.y, z0: p.z, x1: tgt.x + (pl.vx || 0) * lead + rand(-1, 1), z1: tgt.z + (pl.vz || 0) * lead + rand(-1, 1), T: 1.5, dmg: 36 * this.dmgMul, aoe: 3.2 });
          g.audio.play('mortar', { vol: 0.6 }); fx.smoke(p.x, p.y, p.z, 3, 0.5);
        }
        break;
      }
      case 'drone': {
        this.orbit += dt * 0.9 * this.strafe;
        const ox = tgt.x + Math.cos(this.orbit) * this.orbitR - this.x, oz = tgt.z + Math.sin(this.orbit) * this.orbitR - this.z;
        const ol = Math.hypot(ox, oz) || 1;
        mx = ox / ol * Math.min(1, ol / 3); mz = oz / ol * Math.min(1, ol / 3);
        aimRate = 8;
        if (active && dist < 15 && this.cd <= 0) { this.cd = rand(1.3, 2.0); this.shoot(this.aim + rand(-0.05, 0.05), { dmg: 5, speed: 14, wid: 0.26, len: 0.4, pitch: 1.4 }); }
        break;
      }
      case 'turret': {
        aimRate = 2.6;
        if (active && this.los && dist < range && this.cd <= 0 && this.burst <= 0 && Math.abs(angDiff(this.aim, toAng)) < 0.3) { this.burst = 4; this.burstT = 0; this.cd = rand(2.0, 2.6); }
        if (this.burst > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.11; this.burst--; this.side = -this.side; this.shoot(this.aim + rand(-0.04, 0.04), { dmg: 8, speed: 19, x: this.x + Math.sin(this.aim) * 1.3 + Math.cos(this.aim) * 0.3 * this.side, z: this.z + Math.cos(this.aim) * 1.3 - Math.sin(this.aim) * 0.3 * this.side }); } }
        break;
      }
      case 'swarm': {
        this.orbit += dt * 3;
        mx = dxp / dist + Math.cos(this.orbit) * 0.5; mz = dzp / dist + Math.sin(this.orbit) * 0.5; aimRate = 10;
        if (active && dist < this.radius + tgt.radius + 0.6 && this.cd <= 0) { this.cd = 0.5; g.damage(tgt, 4 * this.dmgMul, { x: tgt.x, z: tgt.z }); fx.sparks(this.x, 1.7, this.z, 2, this.shotColor, 4); }
        break;
      }
      case 'shield': {
        aimRate = 2.4;
        if (!this.los || dist > 8) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        else { mx = px_ * 0.5; mz = pz_ * 0.5; }
        if (active && this.los && dist < range && this.cd <= 0) {
          this.cd = rand(1.7, 2.3);
          for (let i = 0; i < 4; i++) this.shoot(this.aim + (i - 1.5) * 0.13, { dmg: 7, speed: 15, life: 1.0, side: this.side });
          g.audio.play('flak', { vol: 0.4 });
        }
        break;
      }
      case 'bomber': {
        aimRate = 4;
        if (dist < 12) { mx = -dxp / dist; mz = -dzp / dist; }
        else if (dist > 21 || (!this.los && dist > 16)) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        else { mx = px_ * 0.5; mz = pz_ * 0.5; }
        if (active && dist < range && this.cd <= 0) {
          this.cd = rand(2.6, 3.4);
          const m = this.mech.muzzle(1, _v);
          for (let i = 0; i < 2; i++) g.proj.lob({ team: 1, x0: m.x, y0: m.y, z0: m.z, x1: tgt.x + (pl.vx || 0) * 0.6 + rand(-2.2, 2.2), z1: tgt.z + (pl.vz || 0) * 0.6 + rand(-2.2, 2.2), T: 1.1 + i * 0.3, dmg: 24 * this.dmgMul, aoe: 2.6, height: 6 });
          this.mech.kick(1, 1); g.audio.play('mortar', { vol: 0.5 });
        }
        break;
      }
      case 'flamer': {
        aimRate = 3.2;
        if (!this.los || dist > 7) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        else { mx = px_ * 0.6; mz = pz_ * 0.6; }
        if (this.burst > 0) {
          this.burst -= dt; this.burstT -= dt;
          if (this.burstT <= 0) { this.burstT = 0.07; this.side = -this.side; const m = this.mech.muzzle(this.side, _v); g.proj.spawn({ team: 1, kind: 'flame', x: m.x, y: Math.max(1.3, m.y), z: m.z, ang: this.aim + rand(-0.16, 0.16), speed: 15, life: 0.7, dmg: 3.4 * this.dmgMul, color: Theme.idx ? 0xff7a2a : 0xffb04a, r: 0.4 }); }
          g.audio.play('flame', { vol: 0.5 });
        } else if (active && this.los && dist < 10.5 && this.cd <= 0) { this.burst = 1.6; this.burstT = 0; this.cd = 3.2; }
        break;
      }
      case 'medic': {
        aimRate = 6;
        if (!this.patient || !this.patient.alive || this.patient.hp >= this.patient.maxHp || this.cd2 <= 0) {
          this.cd2 = 1;
          let best = null, bf = 0.97;
          for (const o of g.enemies) { if (o === this || !o.alive || o.type === 'medic' || o.type === 'swarm' || o.state === 'drop' || o.hp === undefined) continue; const f = o.hp / o.maxHp; if (f < bf && Math.hypot(o.x - this.x, o.z - this.z) < 24) { bf = f; best = o; } }
          this.patient = best;
        }
        const pt = this.patient;
        if (pt) {
          const ddx = pt.x - this.x, ddz = pt.z - this.z, dd = Math.hypot(ddx, ddz) || 1;
          if (dd > 7) { mx = ddx / dd; mz = ddz / dd; } else { mx = -dxp / dist * 0.6; mz = -dzp / dist * 0.6; }
          if (dd < 10.5) {
            pt.hp = Math.min(pt.maxHp, pt.hp + 30 * dt);
            if (!this.beam) this.beam = fx.holdBeam(0x7dff8a, 2.2);
            this.beam.set(this.x, 2.3, this.z, pt.x, 2.0, pt.z, 0.1 + Math.random() * 0.06);
            if (Math.random() < dt * 8) fx.glow.spawn(pt.x + rand(-0.6, 0.6), 1 + rand(2), pt.z + rand(-0.6, 0.6), 0, 1.5, 0, 0.5, 0.14, 0.03, 0x7dff8a, 0x7dff8a, 0, 0, 0, 2);
          } else if (this.beam) { this.beam.release(); this.beam = null; }
        } else {
          if (this.beam) { this.beam.release(); this.beam = null; }
          if (dist < 17) { mx = -dxp / dist; mz = -dzp / dist; }
        }
        break;
      }
      case 'charger': {
        const sx = Math.sin(this.lockAng), sz = Math.cos(this.lockAng);
        if (this.state === 'wind') {
          aimRate = 0; this.aimT -= dt;
          if (!this.beam) this.beam = fx.holdBeam(0xff3020, 1.5);
          const d2 = g.world.rayHit(this.x, this.z, sx, sz, 22);
          this.beam.set(this.x, 0.4, this.z, this.x + sx * d2, 0.4, this.z + sz * d2, 0.5);
          this.heading = this.aim = this.lockAng;
          if (this.aimT <= 0) { this.beam.release(); this.beam = null; this.state = 'charge'; this.aimT = 1.1; this.hitP = false; g.audio.play('dash', { vol: 0.7 }); }
        } else if (this.state === 'charge') {
          this.aimT -= dt;
          const ox = this.x, oz = this.z;
          this.x += sx * 24 * dt; this.z += sz * 24 * dt; this.vx = sx * 24; this.vz = sz * 24; this.heading = this.aim = this.lockAng;
          for (const o of g.world.obstacles) if (o.alive && o.hp !== undefined && Math.abs(o.x - this.x) < o.hx + this.radius + 0.3 && Math.abs(o.z - this.z) < o.hz + this.radius + 0.3) g.damageObstacle(o, 999);
          const hit = g.world.collide(this);
          const moved = Math.hypot(this.x - ox, this.z - oz);
          if (Math.random() < dt * 30) fx.dust(this.x, this.z, 1, 0.5, 2);
          if (!this.hitP && pl.alive && !pl.untargetable && Math.hypot(pl.x - this.x, pl.z - this.z) < this.radius + pl.radius + 0.3) { this.hitP = true; g.damage(pl, 36 * this.dmgMul, { x: pl.x, z: pl.z }); pl.vx += sx * 16; pl.vz += sz * 16; fx.shake(0.3); }
          const stuck = hit && moved < 24 * dt * 0.5;
          if (stuck || this.aimT <= 0) {
            if (stuck) { this.stunT = 1.5; fx.dust(this.x, this.z, 10, 0.6, 4); fx.shake(0.2); g.audio.play('land', { vol: 0.5 }); }
            this.state = 'fight'; this.cd = 2.4; this.vx = 0; this.vz = 0;
          }
          this._pose(dt);
          return;
        } else {
          if (!this.los || dist > 15) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; } else { mx = px_ * 0.6; mz = pz_ * 0.6; }
          if (active && this.los && dist < range && this.cd <= 0) { this.state = 'wind'; this.aimT = 0.8; this.lockAng = toAng; g.audio.play('charge', { dur: 0.7, vol: 0.5 }); }
        }
        break;
      }
      case 'blinker': {
        aimRate = 8; mx = px_ * 0.8; mz = pz_ * 0.8;
        if (!this.los) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        if (active && this.cd2 <= 0) {
          this.cd2 = rand(2.4, 3.4);
          const p = g.world.freePoint(tgt.x, tgt.z, 8, 14);
          fx.sparks(this.x, 1.6, this.z, 10, this.pal.G, 8); fx.ring(this.x, this.z, 0.4, 2.2, 0.2, this.pal.G, 2);
          this.x = p.x; this.z = p.z; this.vx = 0; this.vz = 0;
          this.aim = Math.atan2(tgt.x - p.x, tgt.z - p.z); this.heading = this.aim;
          this.mech.place(p.x, p.z, this.heading); this.mech.aim = this.aim;
          fx.ring(p.x, p.z, 2.2, 0.4, 0.22, this.pal.G, 2); fx.sparks(p.x, 1.6, p.z, 10, this.pal.G, 8);
          g.audio.play('glitch', { vol: 0.22 });
          this.burst = 4; this.burstT = 0.3; this.losT = 0;
        }
        if (this.burst > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.1; this.burst--; this.shoot(this.aim + rand(-0.05, 0.05), { dmg: 7, speed: 19 }); } }
        break;
      }
      case 'carrier': {
        aimRate = 4;
        if (dist < 16) { mx = -dxp / dist; mz = -dzp / dist; } else if (dist > 26) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; } else { mx = px_ * 0.4; mz = pz_ * 0.4; }
        if (active && this.cd2 <= 0) {
          this.cd2 = 5.5;
          if (g.enemies.filter((q) => q.alive && q.type === 'swarm').length + g.pending.filter((q) => q.type === 'swarm').length < 12) { g.spawnGroup([['swarm', 3]], { near: this, delay: 0.5 }); fx.ring(this.x, this.z, 0.5, 3, 0.3, this.pal.G, 2); }
        }
        if (active && this.los && dist < 21 && this.cd <= 0) { this.cd = 1.6; this.shoot(this.aim, { dmg: 6, speed: 15 }); }
        break;
      }
      case 'elite': {
        aimRate = 6;
        const want = 14;
        const push = dist > want + 4 ? 1 : dist < want - 4 ? -1 : 0;
        mx = px_ + dxp / dist * push * 0.8; mz = pz_ + dzp / dist * push * 0.8;
        if (!this.los) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        const rage = this.hp < this.maxHp * 0.5;
        if (active && this.cd <= 0 && this.los) {
          this.cd = rage ? 1.1 : 1.6;
          for (let i = -1; i <= 1; i++) this.shoot(this.aim + i * 0.2, { kind: 'plasma', dmg: 20, aoe: 2.0, speed: 13, life: 2.6, wid: 0.6, len: 0.6, r: 0.45, color: Theme.idx ? 0xff5a2a : 0xff8ad0 });
          g.audio.play('plasma', { vol: 0.6 });
        }
        if (active && this.cd2 <= 0) {
          this.cd2 = rage ? 4.5 : 6.5;
          for (let i = 0; i < 6; i++) { const p = this.mech.backPort(i, _v); g.proj.spawn({ team: 1, kind: 'missile', x: p.x, y: 2.2, z: p.z, ang: this.aim + (i % 2 ? 1 : -1) * rand(0.6, 1.4), speed: 7, accel: 14, maxSpeed: 17, life: 4, dmg: 14 * this.dmgMul, aoe: 1.8, wid: 0.24, len: 0.7, r: 0.3, turn: 2.2, target: pl, color: 0xffffff, k: 1.4 }); }
          g.audio.play('missile');
        }
        if (this.cd3 <= 0) { this.cd3 = rage ? 2.2 : 3.4; this.strafe = -this.strafe; this.kx = px_ * -18; this.kz = pz_ * -18; g.audio.play('dash', { vol: 0.5 }); fx.ring(this.x, this.z, 0.4, 2.4, 0.2, this.pal.G, 1.6); }
        break;
      }
      case 'warden': {
        aimRate = 1.9;
        if (!this.los || dist > 12) { this._approach(tgt.x, tgt.z, _d); mx = _d.x; mz = _d.z; }
        const rage = this.hp < this.maxHp * 0.5;
        if (active) {
          if (this.cd <= 0 && this.los && Math.abs(angDiff(this.aim, toAng)) < 0.35) {
            this.cd = rage ? 2.0 : 2.8;
            for (let i = -1; i <= 1; i++) this.shoot(this.aim + i * 0.16, { kind: 'shell', dmg: 30, aoe: 3.0, speed: 14, life: 2.6, wid: 0.55, len: 0.9, r: 0.45, side: 1 });
            g.audio.play('cannon'); fx.shake(0.18);
          }
          if (dist < 13 && this.los) { // flame cone
            this.burstT -= dt;
            if (this.burstT <= 0) { this.burstT = 0.06; this.shoot(this.aim + rand(-0.22, 0.22), { kind: 'flame', dmg: 5, speed: 15, life: 0.8, side: -1, color: 0xff7a2a }); }
          }
          if (this.cd2 <= 0) {
            this.cd2 = rage ? 3.6 : 5.5;
            const n = rage ? 7 : 5;
            for (let i = 0; i < n; i++) { const p = this.mech.backPort(0, _v); g.proj.lob({ team: 1, x0: p.x, y0: p.y, z0: p.z, x1: pl.x + rand(-7, 7), z1: pl.z + rand(-7, 7), T: 1.3 + i * 0.12, dmg: 36 * this.dmgMul, aoe: 3.2 }); }
            g.audio.play('mortar');
          }
          if (this.cd3 <= 0) { this.cd3 = rage ? 8 : 12; g.spawnGroup([['roller', rage ? 4 : 3]], { near: this }); }
        }
        break;
      }
    }

    // separation
    if (this.def.speed > 0) {
      for (const o of g.enemies) {
        if (o === this || !o.alive || o.def.fly !== this.def.fly || o.state === 'drop') continue;
        const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), rr = this.radius + o.radius + 0.3;
        if (d < rr && d > 0.001) { const k = ((rr - d) / d) * 0.5 * (o.def.speed > 0 ? 1 : 2); this.x += dx * k; this.z += dz * k; }
      }
      if (!this.def.fly && this.def.ai !== 'rusher') {
        for (const o of g.blockers) {
          if (!o.alive || o === this) continue;
          const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), rr = this.radius + o.radius;
          if (d < rr && d > 0.001) { this.x = o.x + (dx / d) * rr; this.z = o.z + (dz / d) * rr; }
        }
        const dx = this.x - pl.x, dz = this.z - pl.z, d = Math.hypot(dx, dz), rr = this.radius + pl.radius;
        if (pl.alive && pl.y < 1 && d < rr && d > 0.001) { this.x = pl.x + (dx / d) * rr; this.z = pl.z + (dz / d) * rr; }
      }
      const ml = Math.hypot(mx, mz);
      if (ml > 1) { mx /= ml; mz /= ml; }
      this._move(dt, mx, mz);
    }
    if (aimRate > 0) this.aim += clamp(angDiff(this.aim, toAng), -aimRate * dt, aimRate * dt);
    this._pose(dt);
  }

  dispose() {
    if (this.beam) { this.beam.release(); this.beam = null; }
    if (this.mech) this.mech.dispose();
    else if (this.root.parent) { this.root.traverse((o) => o.geometry && o.geometry.dispose()); this.mat.dispose(); this.game.scene.remove(this.root); }
  }
}
