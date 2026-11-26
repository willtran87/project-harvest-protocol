// One mission in play: world, player, hostiles, objectives, camera.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { Fx } from '../gfx/fx.js';
import { Projectiles, Pickups } from './combat.js';
import { Player } from './player.js';
import { Enemy, ENEMY_DEFS } from './enemies.js';
import { Structure, Giraffe, Overmind } from './bosses.js';
import { MISSIONS } from '../data/missions.js';
import { Theme, tx } from '../core/theme.js';
import { clamp, lerp, rand, damp } from '../core/util.js';
import { Mech } from '../mech/mech.js';
import { TUNE } from '../core/tune.js';
import { Wrecks } from './wrecks.js';
import { setTheme } from '../core/theme.js';

const YAY = ['Pop!', 'Yum!', 'Splat!', 'Tidy!', 'Crunch!', 'Delish!', 'Order up!', 'Nom!', 'Ta-da!'];
const GRIM = ['SIGNAL LOST', 'PILOT DOWN', 'LINE SEVERED', 'FRAME KILLED', 'BIOMASS RECOVERED', 'NO VITALS'];

export class Battle {
  constructor(app, mission) {
    this.app = app; this.px = app.px; this.audio = app.audio; this.mission = mission;
    this.tier = MISSIONS.indexOf(mission);
    const horror = (this.horror = Theme.idx === 1);
    this.dmgMul = 1 + this.tier * 0.06;
    this.shotColor = horror ? 0xff5a2a : 0xff6aa8;
    const scene = (this.scene = new THREE.Scene());
    const cfg = mission.obj;
    const keep = [];
    this.relayPos = [];
    if (cfg.type === 'demolish') {
      for (let i = 0; i < cfg.count; i++) { const a = (i / cfg.count) * Math.PI * 2 + 0.6; const p = { x: Math.cos(a) * 27, z: Math.sin(a) * 27 }; this.relayPos.push(p); keep.push({ ...p, r: 5 }); }
    }
    if (cfg.type === 'overmind') keep.push({ x: 0, z: 0, r: 17 });
    if (cfg.type === 'giraffe') keep.push({ x: 0, z: 0, r: 13 });
    const offCenter = cfg.type === 'defend' || cfg.type === 'giraffe' || cfg.type === 'overmind';
    this.spawnAt = cfg.type === 'giraffe' ? [0, 14] : cfg.type === 'overmind' ? [0, 22] : cfg.type === 'defend' ? [0, 7.5] : [0, 12.5];
    this.worldOpts = { keep, center: offCenter ? [-27, -27] : [0, 0], spawn: this.spawnAt, tanks: cfg.type === 'overmind' ? 3 : 7, barrels: cfg.type === 'overmind' ? 4 : 10 };
    this.world = buildWorld(scene, mission.arena, mission.seed, this.worldOpts || { keep, center: offCenter ? [-27, -27] : [0, 0], spawn: this.spawnAt, tanks: cfg.type === 'overmind' ? 3 : 7, barrels: cfg.type === 'overmind' ? 4 : 10 });
    this.px.applyLook(this.world.look);
    this.px.viewHeight = 20;
    const fx = (this.fx = new Fx(scene, { horror }));
    fx.smokeColor = this.world.theme.smoke; fx.dustColor = this.world.theme.dust;
    if (!horror) fx.fireColors = [0xfff6c8, 0xffd27a, 0xff9a5a];
    this.ambT = rand(6, 12);
    this.wrecks = new Wrecks(scene, fx, horror);
    this.proj = new Projectiles(this);
    this.pickups = new Pickups(this, horror);
    this.enemies = []; this.structures = []; this.pending = []; this.bosses = [];
    this.enemyTargets = []; this.allyTargets = []; this.blockers = [];
    this.stats = { kills: 0, dmgTaken: 0, scrap: 0 };
    this.player = new Player(this, app.save);
    this.flow = this.world.makeFlow(); this.flowT = 0; this.goalFlow = null;
    this.state = 'intro'; this.introT = 0; this.time = 0; this.endT = 0; this.hitstopT = 0; this.numT = 0;
    this.cam = new THREE.Vector3();
    this.failText = null;
    this.boss = null; this.convoy = null;
    this._setupObjective(cfg);
    this.player.y = 36;
    this.player.mech.update(0, { x: this.player.x, z: this.player.z, y: 36, heading: this.player.heading, aim: this.player.aim, vx: 0, vz: 0 });
    this.cam.set(this.player.x, 0, this.player.z);
    this.refreshTargets();
    this.audio.play('drop');
  }

  // ------------------------------------------------------------------
  // objectives
  // ------------------------------------------------------------------
  _setupObjective(cfg) {
    const g = this, pl = this.player;
    const O = (this.obj = { type: cfg.type, done: false, timer: null, progress: null, text: tx(this.mission.goal), sub: '' });
    const director = cfg.director ? { ...cfg.director, t: 3, T: cfg.time || 150 } : null;
    const runDirector = (dt, p) => {
      if (!director) return;
      director.t -= dt;
      if (director.t > 0) return;
      const ev = director.every, sz = director.size;
      director.t = lerp(ev[0], ev[1], p);
      const alive = g.enemies.filter((e) => e.alive && !e.isBoss).length + g.pending.length;
      if (alive >= director.cap) return;
      const n = Math.min(director.cap - alive, Math.round(lerp(sz[0], sz[1], p)));
      const pool = director.pool.filter((q) => (q[2] || 0) <= p);
      let total = 0; for (const q of pool) total += q[1];
      const counts = {};
      let budget = n;
      while (budget > 0) {
        let r = Math.random() * total, pick = pool[0];
        for (const q of pool) { r -= q[1]; if (r <= 0) { pick = q; break; } }
        counts[pick[0]] = (counts[pick[0]] || 0) + 1;
        budget -= Math.max(1, Math.round(ENEMY_DEFS[pick[0]].cost / 2));
      }
      g.spawnGroup(Object.entries(counts), { goalShare: cfg.goalShare });
    };

    if (cfg.type === 'exterminate' || cfg.type === 'hunt') {
      O.wave = -1; O.waveT = 0.6; O.bossSpawned = false;
      O.update = (dt) => {
        const busy = g.pending.length > 0 || g.enemies.some((e) => e.alive);
        if (busy) return;
        O.waveT -= dt;
        if (O.waveT > 0) return;
        O.waveT = 1.6;
        if (O.wave + 1 < cfg.waves.length) {
          O.wave++;
          g.spawnGroup(cfg.waves[O.wave], {});
          g.banner([`Round ${O.wave + 1} of ${cfg.waves.length + (cfg.boss ? 1 : 0)}`, `CONTACT ${O.wave + 1}/${cfg.waves.length + (cfg.boss ? 1 : 0)}`], 'info', 1.8);
        } else if (cfg.boss && !O.bossSpawned) {
          O.bossSpawned = true;
          const p = g.world.spawnPoint(pl.x, pl.z, 20, 28);
          g.pending.push({ t: 1.2, type: cfg.boss, x: p.x, z: p.z, opts: {}, boss: true });
          g.fx.telegraph(p.x, p.z, 3, 1.2);
          if (cfg.escorts) g.spawnGroup(cfg.escorts, { delay: 1.6 });
          g.audio.play('alarm');
          g.banner([tx(ENEMY_DEFS[cfg.boss].name) + ' has arrived!', 'WARNING // ' + tx(ENEMY_DEFS[cfg.boss].name)], 'warn', 2.6);
        } else if (!cfg.boss || (g.boss && !g.boss.alive)) O.done = true;
        O.sub = cfg.boss && O.bossSpawned ? '' : `${Math.min(O.wave + 1, cfg.waves.length)}/${cfg.waves.length}`;
      };
    } else if (cfg.type === 'demolish') {
      for (const p of this.relayPos) {
        const s = new Structure(this, 'relay', p.x, p.z, { hp: cfg.hp * (1 + this.tier * 0.05) });
        this.structures.push(s);
        if (cfg.guards) this.spawnGroup(cfg.guards, { near: s, delay: 1.8, noDrop: false });
      }
      O.update = (dt) => {
        const left = g.structures.filter((s) => s.alive && s.kind === 'relay').length;
        O.sub = `${cfg.count - left}/${cfg.count}`;
        O.progress = (cfg.count - left) / cfg.count;
        if (left === 0) { O.done = true; return; }
        runDirector(dt, O.progress);
      };
    } else if (cfg.type === 'survive' || cfg.type === 'defend') {
      if (cfg.type === 'defend') {
        this.convoy = new Structure(this, 'convoy', 0, 0, { hp: cfg.hp });
        this.structures.push(this.convoy);
        pl.x = 0; pl.z = 7.5;
        this.goalFlow = this.world.makeFlow();
        this.world.computeFlow(this.goalFlow, 0, 3.6);
      }
      O.timer = cfg.time;
      O.update = (dt) => {
        O.timer = Math.max(0, cfg.time - g.time);
        O.progress = g.time / cfg.time;
        if (g.convoy && !g.convoy.alive) return;
        if (O.timer <= 0) { O.done = true; return; }
        runDirector(dt, O.progress);
      };
    } else if (cfg.type === 'giraffe') {
      pl.x = 0; pl.z = 14;
      O.update = () => {
        if (!g.boss && g.time > 0.4) { g.boss = new Giraffe(g, 0, -12); g.enemies.push(g.boss); g.bosses.push(g.boss); g.audio.play('alarm'); g.banner(['The pride of the peak!', 'WARNING // PROJECTOR WALKER'], 'warn', 2.6); }
      };
    } else if (cfg.type === 'overmind') {
      pl.x = 0; pl.z = 22;
      this.boss = new Overmind(this);
      this.enemies.push(this.boss); this.bosses.push(this.boss);
      O.update = () => {};
    }
    pl.x = this.spawnAt[0]; pl.z = this.spawnAt[1];
    pl.heading = pl.aim = Math.PI;
    pl.mech.place(pl.x, pl.z, pl.heading);
  }

  // ------------------------------------------------------------------
  // services used by entities
  // ------------------------------------------------------------------
  refreshTargets() {
    const et = this.enemyTargets, at = this.allyTargets, bl = this.blockers;
    et.length = 0; at.length = 0; bl.length = 0;
    for (const e of this.enemies) if (e.alive) { et.push(e); if (e.static || e.isBoss) bl.push(e); }
    for (const s of this.structures) if (s.alive) { (s.team === 1 ? et : at).push(s); }
    if (this.decoy && this.decoy.alive) at.push(this.decoy);
    at.push(this.player);
  }

  banner(text, kind = 'info', dur = 2) { this.app.ui.banner(tx(text), kind, dur); }
  floatText(x, y, z, text, cls) { this.app.ui.floatText(x, y, z, text, cls); }
  hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t * TUNE.hitstop); }
  onPlayerHurt(d) { if (this.horror) this.px.fx.glitch = Math.max(this.px.fx.glitch, clamp(0.15 + d / 160, 0.15, 0.6)); }

  damage(target, amt, info = {}) {
    if (!target || !target.alive) return 0;
    if (target.team === 1 && target.markT > 0) amt *= 1.3;
    const dealt = target.takeDamage(amt, info);
    if (dealt > 0 && target.team === 1 && this.player.ext.burn && info.kind && info.kind !== 'burn' && info.kind !== 'bit' && info.kind !== 'sonar') {
      target.burnT = 3; target.burnDps = Math.min(70, (target.burnDps || 0) * 0.6 + dealt * 0.25);
    }
    if (dealt > 0) {
      if (target.team === 1) {
        target._acc = (target._acc || 0) + dealt; if (info.kind) target._wk = info.kind;
        if (info.crit) target._crit = true;
        this.audio.play(info.crit ? 'crit' : 'hit');
        if (dealt >= 70) this.hitstop(dealt >= 160 ? 0.055 : 0.028);
        if (info.kind === 'bullet' || info.kind === 'rail') this.fx.sparks(info.x, info.y ?? 1.5, info.z, 2, 0xfff0c0, 6);
      } else if (target.isPlayer) this.floatText(target.x, 3.6, target.z, '-' + Math.max(1, Math.round(dealt)), 'hurt');
      else this.audio.play('ehit');
    }
    return dealt;
  }

  damageObstacle(o, d) {
    if (!o.alive || o.hp === undefined) return;
    o.hp -= d;
    if (o.hp > 0) return;
    // non-explosive props are knocked flying and left lying about
    if (!o.explosive && o.mesh) { const m = o.mesh; o.mesh = null; this.wrecks.add(m, { vy: rand(4, 7), floor: 0.12, life: rand(3.5, 5.5), smoke: !!o.sparks }); }
    this.world.removeObstacle(o);
    if (this.goalFlow && this.convoy) this.world.computeFlow(this.goalFlow, 0, 3.6);
    const fx = this.fx;
    if (o.explosive) this.explode(o.x, o.z, o.blast || 4.4, o.dmg || 100, -1, { big: true, debris: o.colors });
    else {
      fx.debris(o.x, Math.min(1.4, o.h * 0.5), o.z, Math.round(6 + o.hx * 5), o.colors, 7);
      fx.dust(o.x, o.z, 5, 0.5, 3);
      if (o.sparks) { fx.sparks(o.x, 1.4, o.z, 14, 0x9ae8ff, 9); fx.light(o.x, 1.5, o.z, 0x9ae8ff, 8, 0.2); }
      if (o.splat !== undefined) fx.decal(o.x, o.z, 1.5, o.splat);
      if (o.scrap) this.dropScrap(o.x, o.z, o.scrap);
      this.audio.play('break'); fx.shake(0.05);
      this.stats.broken = (this.stats.broken || 0) + 1;
    }
  }

  explode(x, z, r, dmg, team, opts = {}) {
    if (!opts.noFx) {
      const c = opts.color;
      this.fx.explosion(x, opts.y ?? 0.7, z, r * 0.85, c && team === 0 ? { colors: [0xffffff, c, c] } : {});
      if (!opts.silent) this.audio.play('explode', { size: r / 2.6 });
      if (this.horror && r >= 3.2) this.px.fx.glitch = Math.max(this.px.fx.glitch, 0.22);
      if (r >= 2.2) this.lightPulse = Math.min(1, (this.lightPulse || 0) + r * 0.1);
    }
    const hit = (list) => {
      for (const t of list) {
        if (!t.alive || t.untargetable) continue;
        const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) - t.radius;
        if (d > r) continue;
        const k = 1 - 0.55 * clamp(d / r, 0, 1);
        const l = Math.hypot(dx, dz) || 1;
        this.damage(t, dmg * k, { x: t.x, z: t.z, y: 1.5, dx: dx / l, dz: dz / l, crit: opts.crit, kind: 'blast' });
      }
    };
    if (team === 0 || team === -1) hit(this.enemyTargets);
    if (team === 1 || team === -1) hit(this.allyTargets);
    for (const o of this.world.obstacles) {
      if (o.alive && o.hp !== undefined && Math.hypot(o.x - x, o.z - z) < r + 0.5) { o.hp -= dmg; if (o.hp <= 0) this._chain.push(o); }
    }
  }

  hitscan(x, z, ang, range, team, opts = {}) {
    const sx = Math.sin(ang), sz = Math.cos(ang);
    let dist = this.world.rayHit(x, z, sx, sz, range);
    let ob = this.world.ray.ob;
    const w = opts.width ?? 0.3;
    const list = team === 0 ? this.enemyTargets : this.allyTargets;
    const found = [];
    for (const t of list) {
      if (!t.alive || t.untargetable) continue;
      const tx_ = t.x - x, tz_ = t.z - z;
      const u = tx_ * sx + tz_ * sz;
      if (u < -t.radius || u > dist + t.radius) continue;
      const cx = tx_ - sx * u, cz = tz_ - sz * u;
      if (cx * cx + cz * cz < (t.radius + w) ** 2) found.push({ t, u });
    }
    found.sort((a, b) => a.u - b.u);
    let hits = found.map((f) => f.t);
    if (!opts.pierce && found.length) { dist = Math.max(0.2, found[0].u - found[0].t.radius * 0.6); hits = [found[0].t]; ob = null; }
    return { dist, hits, ob };
  }

  nearestEnemy(x, z, maxR = 1e9) {
    let best = null, bd = maxR * maxR;
    for (const t of this.enemyTargets) {
      if (!t.alive || t.untargetable) continue;
      const d = (t.x - x) ** 2 + (t.z - z) ** 2;
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  enemiesNear(x, z, r, n) {
    return this.enemyTargets.filter((t) => t.alive && !t.untargetable && Math.hypot(t.x - x, t.z - z) < r)
      .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, n);
  }

  dropScrap(x, z, v) { this.pickups.drop(x, z, v); }
  collectScrap(v, x, z) { this.stats.scrap += v * this.player.stats.scrapMul; this.audio.play('coin'); this.app.ui.pulseScrap(); if (x !== undefined) { if (this.horror) this.fx.sparks(x, 1.3, z, 2, 0x9fffc8, 4); else this.fx._stars(x, 1.2, z, 2, 0.4); } }

  spawnGroup(list, opts = {}) {
    const pl = this.player;
    let i = 0;
    for (const [type, count] of list) {
      for (let k = 0; k < count; k++) {
        const p = opts.near ? this.world.freePoint(opts.near.x, opts.near.z, opts.near.radius + 2.5, opts.near.radius + 8) : this.world.spawnPoint(pl.x, pl.z);
        const t = (opts.delay ?? 0.9) + i * 0.13;
        const o = {};
        if (opts.goalShare && this.convoy && !ENEMY_DEFS[type].fly && Math.random() < opts.goalShare) o.goal = this.convoy;
        this.pending.push({ t, type, x: p.x, z: p.z, opts: o });
        this.fx.telegraph(p.x, p.z, ENEMY_DEFS[type].radius + 0.5, t, this.horror ? 0xff4030 : 0xff8ab8);
        i++;
      }
    }
    if (i) this.audio.play('spawn');
  }

  onEnemyDeath(e) {
    const p = this.player;
    if (e && !e.def?.holo && this.state === 'play') {
      if (this.horror) { if (Math.random() < 0.34) this.floatText(e.x, 3.8, e.z, GRIM[(Math.random() * GRIM.length) | 0], 'grim'); this.px.fx.glitch = Math.max(this.px.fx.glitch, 0.1); }
      else if (Math.random() < 0.6) this.floatText(e.x, 3.8, e.z, YAY[(Math.random() * YAY.length) | 0], 'cozy');
    }
    if (!p.alive) return;
    if (p.ext.vamp) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.03); this.fx.sparks(p.x, 2, p.z, 3, 0x8dff6a, 4); }
    if (p.ext.combo) { p.combo = Math.min(8, p.combo + 1); p.comboT = 4; }
  }
  spawnDecoy(x, z, heading, T) {
    if (this.decoy) this._endDecoy();
    const m = new Mech(this.app.save.loadout, { A: 0x2ee6ff, B: 0x9af4ff, M: 0x2aa8c8, L: 0x9af4ff, K: 0x1a8aa8, G: 0xffffff });
    m.mat.dispose(); m.mat = new THREE.MeshBasicMaterial({ color: 0x2ee6ff, wireframe: true, toneMapped: false }); m.mat.color.multiplyScalar(1.5); m.build();
    m.root.traverse((o) => { o.castShadow = false; });
    this.scene.add(m.root); m.place(x, z, heading);
    m.update(0, { x, z, y: 0, heading, aim: heading, vx: 0, vz: 0 });
    this.decoy = { x, z, y: 0, radius: 1.1, alive: true, team: 0, hp: 600, t: T, mech: m, vx: 0, vz: 0,
      takeDamage: (d) => { this.decoy.hp -= d; this.fx.sparks(x, 1.6, z, 2, 0x2ee6ff, 5); if (this.decoy.hp <= 0) this._endDecoy(); return d; } };
    this.fx.spawnBeam(x, z, 0x2ee6ff);
  }
  _endDecoy() {
    const d = this.decoy; if (!d) return;
    d.alive = false; this.fx.sparks(d.x, 1.6, d.z, 16, 0x2ee6ff, 9); this.fx.ring(d.x, d.z, 0.4, 2.6, 0.25, 0x2ee6ff, 2);
    d.mech.dispose(); this.decoy = null;
  }
  onStructureDeath(s) {
    if (s.kind === 'relay') {
      const left = this.structures.filter((q) => q.alive && q.kind === 'relay').length;
      if (left > 0) this.banner([`Stockpot tipped! ${left} to go`, `RELAY DOWN // ${left} REMAINING`], 'good', 2);
    }
    if (s === this.convoy) { this.failText = ['The buffet is ruined.', 'NURSERY CONVOY LOST']; this._lose(); }
  }
  onConvoyHit(s) {
    this.convoyWarn = (this.convoyWarn || 0);
    if (this.convoyWarn <= 0) { this.convoyWarn = 4; this.banner(['The buffet is under attack!', 'CONVOY TAKING FIRE'], 'warn', 1.6); this.audio.play('alarm', { vol: 0.5 }); }
  }
  onBossDeath(boss) {
    this.state = 'bossdying'; this.endT = 2.6;
    this.dyingBoss = boss; this.flipAt = { x: boss.x, z: boss.z };
    this.proj.clearTeam(1);
    this.audio.play('glitch');
    for (const e of this.enemies) if (e.alive && e !== boss) e.die(true);
    for (const s of this.structures) if (s.alive && s.team === 1) s.die();
    this.pending.length = 0;
  }
  onPlayerDeath() { this._lose(); }
  _lose() {
    if (this.state === 'won' || this.state === 'lost') return;
    this.state = 'lost'; this.endT = 2.6;
    this.player.control = false;
    this.audio.play('lose');
  }
  _win() {
    if (this.state === 'won' || this.state === 'lost') return;
    this.state = 'won'; this.endT = 3.0;
    if (this.player.alive) this.player.mech.slump(0.45);
    if (this.mission.breaksReality && !this.horror) { this._flipStart(); this.endT = 8.2; }
    this.proj.clearTeam(1);
    for (const e of this.enemies) if (e.alive) e.die(true);
    this.pending.length = 0;
    this.audio.play('win');
    this.banner(['Order up!', 'OBJECTIVE COMPLETE'], 'good', 2.6);
  }

  // ------------------------------------------------------------------
  // Reality break: the war layer of this same arena is built alongside, and a ragged
  // circle of it spreads out from where the projector fell until the illusion is gone.
  _flipStart() {
    const keepName = Theme.name, keepIdx = Theme.idx;
    Theme.name = 'horror'; Theme.idx = 1;
    let sb, wb, fb, pm;
    try {
      sb = new THREE.Scene();
      wb = buildWorld(sb, this.mission.arena, this.mission.seed, this.worldOpts);
      fb = new Fx(sb, { horror: true, maxLit: 600, maxGlow: 600 });
      fb.smokeColor = wb.theme.smoke; fb.dustColor = wb.theme.dust;
      const pl = this.player;
      pm = new Mech(this.app.save.loadout, this.app.save.paint);
      sb.add(pm.root); pm.place(pl.x, pl.z, pl.heading);
    } finally { Theme.name = keepName; Theme.idx = keepIdx; }
    const at = this.flipAt || { x: this.player.x, z: this.player.z };
    this.flip = { scene: sb, world: wb, fx: fb, mech: pm, t: 0, T: 5.2, x: at.x, z: at.z, beat: 0 };
    this.alt = { scene: sb, look: wb.look, cx: 0.5, cy: 0.5, r: 0.0001, aspect: 1.78 };
    this.player.control = false; this.player.vx = 0; this.player.vz = 0;
    this.audio.play('glitch'); this.audio.setMusic('none');
    this.banner(['...what is happening to the snow?', 'ILLUSION FAILURE'], 'warn', 3);
  }
  _flipUpdate(dt) {
    const f = this.flip, px = this.px, pl = this.player;
    f.t += dt;
    const k = clamp((f.t - 0.5) / f.T, 0, 1);
    this._fv = this._fv || new THREE.Vector3(); this._fs = this._fs || { x: 0, y: 0 };
    px.worldToScreen(this._fv.set(f.x, 1, f.z), this._fs);
    this.alt.cx = this._fs.x / window.innerWidth; this.alt.cy = 1 - this._fs.y / window.innerHeight;
    this.alt.aspect = window.innerWidth / window.innerHeight;
    this.alt.r = k * k * (3 - 2 * k) * 2.6 + 0.0001;
    f.world.update(dt, this.cam, f.fx); f.fx.update(dt);
    f.mech.update(dt, { x: pl.x, z: pl.z, y: pl.y, heading: pl.heading, aim: pl.aim, vx: 0, vz: 0 });
    f.beat -= dt;
    if (f.beat <= 0 && k < 1) { f.beat = 0.5 + Math.random() * 0.5; this.audio.play('glitch', { vol: 0.5 }); px.fx.glitch = Math.max(px.fx.glitch, 0.35); this.fx.shake(0.25); if (Math.random() < 0.5) this.audio.play('rumble'); }
    if (k >= 1 && !f.done) { f.done = true; px.fx.flash = 0.5; this.audio.play('alarm'); }
  }

  // ------------------------------------------------------------------
  update(rawDt, input) {
    let dt = rawDt;
    const px = this.px, fx = this.fx, pl = this.player;
    this._chain = this._chain || [];
    if (this.hitstopT > 0) { this.hitstopT -= rawDt; dt *= 0.06; }
    if (this.state === 'bossdying') dt *= 0.45;
    if (this.state === 'won' && this.endT > 2.2) dt *= 0.4;
    this.slowT = Math.max(0, (this.slowT || 0) - rawDt);
    const wdt = this.slowT > 0 ? dt * 0.4 : dt;

    if (this.state === 'intro') {
      this.introT += dt;
      const t = clamp((this.introT - 0.35) / 0.55, 0, 1);
      const was = pl.y;
      pl.y = 36 * (1 - t) * (1 - t);
      if (t >= 1 && was > 0) {
        pl.y = 0;
        fx.ring(pl.x, pl.z, 0.6, 7, 0.45, 0xffffff, 1.8); fx.dust(pl.x, pl.z, 22, 0.7, 7); fx.shake(0.7);
        fx.decal(pl.x, pl.z, 2.2);
        this.audio.play('land'); this.audio.play('explode', { size: 1.2, vol: 0.6 });
        if (pl.mech.walker) pl.mech.walker.reset(pl.mech.root);
      }
      if (this.introT > 1.5) {
        this.state = 'play'; pl.control = true;
        this.banner(tx(this.mission.goal), 'info', 2.6);
      }
    }
    if (this.state === 'play') this.time += wdt;

    this.world.update(wdt, this.cam, fx);
    this.flowT -= dt;
    if (this.flowT <= 0) { this.flowT = 0.35; this.world.computeFlow(this.flow, pl.x, pl.z); }
    this.refreshTargets();
    pl.update(dt, input, px);

    for (let i = this.pending.length - 1; i >= 0; i--) {
      const s = this.pending[i];
      s.t -= wdt;
      if (s.t > 0) continue;
      this.pending.splice(i, 1);
      fx.spawnBeam(s.x, s.z, this.horror ? 0xff4030 : 0xffc0d8);
      const e = new Enemy(this, s.type, s.x, s.z, s.opts);
      this.enemies.push(e);
      if (s.boss) { this.boss = e; this.bosses.push(e); }
    }
    for (const e of this.enemies) e.update(wdt);
    for (const s of this.structures) s.update(wdt);
    if (this.decoy) { this.decoy.t -= wdt; if (this.decoy.t <= 0) this._endDecoy(); }
    for (const t of this.enemyTargets) {
      if (t.markT > 0) { t.markT -= wdt; if (Math.random() < wdt * 6) fx.glow.spawn(t.x + rand(-0.5, 0.5), (t.isBoss ? 5 : 3.2), t.z + rand(-0.5, 0.5), 0, -1, 0, 0.3, 0.14, 0.03, 0xffffff, 0xc89aff, 0, 0, 0, 2); }
      if (t.burnT > 0 && t.alive) {
        t.burnT -= wdt;
        const d = t.takeDamage(t.burnDps * wdt, { kind: 'burn' });
        if (d > 0) t._acc = (t._acc || 0) + d;
        if (Math.random() < wdt * 12) fx.fire(t.x + rand(-0.5, 0.5), 1 + rand(1.2), t.z + rand(-0.5, 0.5), 1, 0.4);
        if (t.burnT <= 0) t.burnDps = 0;
      }
    }
    if (this.enemies.length > 40 || this.enemies.some((e) => !e.alive && e !== this.dyingBoss && e !== this.boss)) this.enemies = this.enemies.filter((e) => e.alive || e === this.dyingBoss || e === this.boss);
    this.proj.update(wdt);
    while (this._chain.length) { const o = this._chain.pop(); if (o.alive) { o.hp = 0; this.damageObstacle(o, 1); } }
    this.pickups.update(dt);
    this.wrecks.update(dt);
    fx.update(dt);
    if (this.flip) this._flipUpdate(rawDt);

    // damage numbers (batched per target)
    this.numT -= rawDt;
    if (this.numT <= 0) {
      this.numT = 0.13;
      for (const t of this.enemyTargets) {
        if (t._acc > 0) { this.floatText(t.x + rand(-0.4, 0.4), (t.isBoss ? 5 : 3) + rand(0.5), t.z, String(Math.max(1, Math.round(t._acc))), (t._crit ? 'crit' : 'dmg') + (t._wk ? ' k-' + t._wk : '')); t._acc = 0; t._crit = false; }
      }
    }
    this.convoyWarn = (this.convoyWarn || 0) - dt;

    if (this.state === 'play') {
      this.obj.update(wdt);
      if (this.obj.done) this._win();
    } else if (this.state === 'bossdying') {
      this.endT -= rawDt;
      px.fx.flash = Math.max(px.fx.flash, 0.12 * Math.random());
      if (this.endT <= 0) {
        this.dyingBoss.finish();
        this.audio.play('explode', { size: 4 });
        px.fx.flash = 0.9; fx.shake(1);
        this.dyingBoss = null;
        this._win();
      }
    } else if (this.state === 'won' || this.state === 'lost') {
      this.endT -= rawDt;
      if (this.endT <= 0 && !this.ended) {
        this.ended = true;
        this.app.endMission({ win: this.state === 'won', time: this.time, stats: this.stats, hpFrac: pl.hp / pl.maxHp, failText: this.failText });
      }
    }

    // camera
    let tx_ = pl.x, tz_ = pl.z;
    if (pl.alive && pl.control) {
      let ax = (pl.aimPoint.x - pl.x) * 0.24, az = (pl.aimPoint.z - pl.z) * 0.24;
      const al = Math.hypot(ax, az);
      if (al > 5) { ax *= 5 / al; az *= 5 / al; }
      tx_ += ax; tz_ += az;
    }
    if (this.dyingBoss) { tx_ = lerp(tx_, this.dyingBoss.x, 0.6); tz_ = lerp(tz_, this.dyingBoss.z, 0.6); }
    if (this.flip) { tx_ = lerp(pl.x, this.flip.x, 0.5); tz_ = lerp(pl.z, this.flip.z, 0.5); }
    this.cam.x = damp(this.cam.x, tx_, 5.5, rawDt); this.cam.z = damp(this.cam.z, tz_, 5.5, rawDt);
    const sk = this.app.save.settings.shake ?? 1;
    px.target.set(this.cam.x, 1.2, this.cam.z).addScaledVector(px.right, fx.shakeX * sk).addScaledVector(px.up, fx.shakeY * sk);
    const low = pl.hp / pl.maxHp < 0.25 && pl.alive ? 0.12 + Math.sin(this.time * 6) * 0.06 : 0;
    px.fx.hurt = Math.max(low, pl.hurtFlash * 0.45);
    px.fx.flash = Math.max(0, px.fx.flash - rawDt * 2.2);
    // the arena's own light: flares with big blasts, and drops when a boss is on the field
    {
      this.lightPulse = Math.max(0, (this.lightPulse || 0) - rawDt * 3.2);
      const bossUp = this.boss && this.boss.alive && this.state === 'play';
      this.dimK = damp(this.dimK ?? 1, bossUp ? 0.72 : 1, 1.4, rawDt);
      const L = this.world.lights;
      L.sun.intensity = L.sun.userData.base * this.dimK * (1 + this.lightPulse * 0.5);
      L.hemi.intensity = L.hemi.userData.base * (0.25 + 0.75 * this.dimK) * (1 + this.lightPulse * 0.9);
    }
    px.fx.glitch = Math.max(0, px.fx.glitch - rawDt * 1.8);
    if (this.horror && pl.alive && pl.hp / pl.maxHp < 0.25 && Math.random() < rawDt * 2.5) px.fx.glitch = Math.max(px.fx.glitch, 0.3);
    // ambience: distant shelling (horror) / wind chimes (cozy)
    this.ambT -= rawDt;
    if (this.ambT <= 0 && this.state === 'play') {
      this.ambT = rand(9, 20);
      if (this.horror) { px.fx.flash = Math.max(px.fx.flash, 0.1); fx.shake(0.1); this.audio.play('rumble'); if (Math.random() < 0.5) px.fx.glitch = Math.max(px.fx.glitch, 0.18); }
      else this.audio.play('chime');
    }
  }

  dispose() {
    this.audio.stopLoops();
    if (this.decoy) this._endDecoy();
    this.player.dispose();
    for (const e of this.enemies) if (e.dispose) e.dispose();
    for (const s of this.structures) s.dispose();
    this.wrecks.dispose();
    if (this.flip) { this.flip.mech.dispose(); this.flip.world.dispose(); this.flip.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.flip = null; this.alt = null; }
    this.world.dispose();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    this.px.fx.hurt = 0; this.px.fx.flash = 0;
  }
}
