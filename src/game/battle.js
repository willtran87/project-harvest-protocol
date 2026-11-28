// One mission in play: world, player, hostiles, objectives, camera.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { ECON, DIFFICULTY } from '../core/save.js';
import { diffFor, fieldCoins } from '../data/economy.js';
import { Fx } from '../gfx/fx.js';
import { setWireFx } from '../mech/wires.js';
import { Projectiles, Pickups } from './combat.js';
import { Player } from './player.js';
import { Enemy, ENEMY_DEFS } from './enemies.js';
import { FramePool } from './framepool.js';
import { Structure, Giraffe, Overmind } from './bosses.js';
import { MISSIONS } from '../data/missions.js';
import { Theme, tx } from '../core/theme.js';
import { clamp, lerp, rand, damp } from '../core/util.js';
import { Mech } from '../mech/mech.js';
import { TUNE } from '../core/tune.js';
import { Wrecks } from './wrecks.js';
import { Remains } from './remains.js';
import { HpBars } from './hpbars.js';
import { Zones } from './zones.js';
import { sigTick } from './moves.js';
import { Structures } from './structures.js';
import { overlayBias } from './overlaybias.js';
import { Trunks } from './trunks.js';
import { FriendlyVehicles } from './vehicles-friendly.js';
import { VehMissions } from './vehmissions.js';
import { Tactics } from './tactics.js';
import { tickStrays } from './strays.js';
import { Swarm } from './swarm.js';
import { HostileVehicles } from './hvehicles.js';
import { Drops } from './drops.js';
import { Director } from './director.js';
import { Level, Runner } from './level.js';
import { Content } from './content.js';
import { Cozy } from './cozy.js';
import { Cine } from './cine.js';
import { blastVehicles } from './vehkit.js';
import { EscortTrain } from './convoy.js';
import { Parked } from './parked.js';
import { guard, report } from '../core/report.js';
import { setTheme, LOOKS } from '../core/theme.js';
// Tabs keeps the market cheerful. The later the mission, the harder Tabs has to try.
const TABS = [
  ['Lovely turnout. Mind whoever is inside.', 'Break the frame, not the guest!', 'It is nice in here. Remember it is not real.'],
  ['Another one awake on my feed! I am counting.', 'Keep the plates moving. They wake faster.', 'They are not angry at you. They are defending lunch.'],
  ['If a voice offers you a seat, it is not me.', 'The rain is pretend. The frames are not.', 'Still here. Still telling you the truth.'],
  ['You are seeing the edges. Good. Keep looking.', 'Do not read the place cards.', 'The ones you sent home are awake. My feed says so.'],
  ['It is asking nicely now. It is frightened.', 'You are doing well. I mean that plainly.', 'Stay with me. Do not sit down.'],
];
import { Builder } from '../gfx/build.js';

const YAY = ['Pop!', 'Awake!', 'Splat!', 'Up you get!', 'Crunch!', 'Sent home!', 'Order up!', 'Rise!', 'Ta-da!'];
const GRIM = ['SIGNAL CUT', 'HOLD BROKEN', 'SEAT EMPTIED', 'FRAME DOWN', 'LINE SEVERED', 'NO CARRIER'];

export class Battle {
  // Set-up is a list of steps (docs/PERFORMANCE.md, rule 10). With opts.stepped the caller runs them, one a frame, behind the
  // loading screen (main.js _loadBattle): `battle.steps.next()` until done; each value is the name of the step about to run,
  // and 'warm' is where the caller runs the warm-up (core/warm.js) before the opening starts. Without it everything is done
  // before the constructor returns.
  constructor(app, mission, opts) {
    this.steps = this._build(app, mission);
    if (!(opts && opts.stepped)) { let r = this.steps.next(); while (!r.done) r = this.steps.next(); }
  }
  *_build(app, mission) {
    this.app = app; this.px = app.px; this.audio = app.audio; this.mission = mission;
    this.tier = MISSIONS.indexOf(mission);
    const horror = (this.horror = Theme.idx === 1);
    this.diff = diffFor(DIFFICULTY, app.save); // the setting's row, with second service on top and `pay` for every coin source (data/economy.js) // settings: scales counts (director caps), damage dealt and hostile hull
    this.dmgMul = (1 + this.tier * 0.035) * this.diff.dmg;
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
    const half0 = 120; // matches the arena half-size in arenas.js
    if (cfg.type === 'escort') keep.push({ x: 0, z: half0 - 14, r: 6 });
    const offCenter = cfg.type === 'defend' || cfg.type === 'giraffe' || cfg.type === 'overmind' || cfg.type === 'escort';
    this.spawnAt = cfg.type === 'escort' ? [0, half0 - 21] : cfg.type === 'giraffe' ? [0, 14] : cfg.type === 'overmind' ? [0, 22] : cfg.type === 'defend' ? [0, 7.5] : [0, 12.5];
    this.worldOpts = { noTram: cfg.type === 'escort', keep, center: offCenter ? [-27, -27] : [0, 0], spawn: this.spawnAt, tanks: cfg.type === 'overmind' ? 4 : 11, barrels: cfg.type === 'overmind' ? 6 : 16 };
    Object.assign(this.worldOpts, { layout: mission.layout, shape: mission.shape, pal: mission.pal, bg: mission.bg, sets: mission.sets, place: mission.place });
    if (!horror) this.worldOpts.tod = ['morning', 'noon', 'evening', 'lantern', 'dusk'][this.tier];
    yield 'world';
    this.world = buildWorld(scene, mission.arena, mission.seed, this.worldOpts || { keep, center: offCenter ? [-27, -27] : [0, 0], spawn: this.spawnAt, tanks: cfg.type === 'overmind' ? 4 : 11, barrels: cfg.type === 'overmind' ? 6 : 16 });
    this.px.applyLook(this.world.look);
    this.px.viewHeight = 20;
    yield 'effects';
    const fx = (this.fx = new Fx(scene, { horror, px: this.px }));
    setWireFx(fx); // sparks from parted cables and struck joints (mech/wires.js)
    fx.smokeColor = this.world.theme.smoke; fx.dustColor = this.world.theme.dust;
    if (!horror) fx.fireColors = [0xfff6c8, 0xffd27a, 0xff9a5a];
    this.ambT = rand(6, 12);
    this.wrecks = new Wrecks(scene, fx, horror); this.wrecks.world = this.world; // debris that lands in the water goes under
    this.remains = horror ? new Remains(this) : null; // war layer: what a defeated frame leaves behind
    try { this.hpbars = new HpBars(this); } catch (e) { report('hpbars', e); this.hpbars = null; } // hull pips over frames being worked on
    this.zones = new Zones(this, horror);
    this.runners = [];
    this.proj = new Projectiles(this);
    this.pickups = new Pickups(this, horror);
    this.enemies = []; this.structures = []; this.pending = []; this.bosses = [];
    try { this.frames = new FramePool(this); } catch (e) { report('battle:frames', e); this.frames = null; } // hostile frames, made ahead and used again (framepool.js)
    this.enemyTargets = []; this.allyTargets = []; this.blockers = [];
    this.stats = { kills: 0, dmgTaken: 0, scrap: 0, mess: 0, tidy: 100 };
    yield 'player';
    this.player = new Player(this, app.save);
    this.flow = this.world.makeFlow(); this.flowT = 0; this.goalFlow = null;
    this.world.onDistrict = (d) => { if (this.time > 1.5 && this.floatText && this.player) this.floatText(this.player.x, 4.4, this.player.z, Theme.idx ? d.nameWar : d.name, Theme.idx ? 'grim' : 'cozy'); };
    this.state = 'intro'; this.introT = 0; this.time = 0; this.endT = 0; this.hitstopT = 0; this.numT = 0;
    this.cam = new THREE.Vector3();
    this.failText = null;
    this.boss = null; this.convoy = null;
    yield 'level';
    this.level = new Level(this);
    this.structs = new Structures(this); // buildings, decks and bridges, zip lines
    this.env = { speed: 1, grip: 1, gripNow: 1, dark: 1, sight: 0, fog: 0, tideGrip: 1 }; // what the level is doing to everyone: footing, light, how far you can see
    this.replayShift = (app.save.plays && app.save.plays[mission.id]) || 0; // repeat plays start the objective in a different district
    yield 'objective';
    this._setupObjective(cfg);
    this.content = new Content(this); this.content.setup();
    yield 'dressing';
    try { this.parked = new Parked(this); } catch (e) { report('battle:parked', e); this.parked = null; } // parked vans, food trucks and carts (parked.js)
    try { this.cozy = new Cozy(this); } catch (e) { report('battle:cozy', e); this.cozy = null; } // comforts, food on show and small lives (war: their grim counterparts)
    if (this.world.plan) { // with everything standing, the routes are walked again and whatever breakable crept onto them goes
      { const P0 = this.world.plan; P0.routes = []; P0.pinch = []; P0.planRoutes(this.world.obstacles, this.world.districts, this.world.stages, (o) => !(/^d[a-z]/.test(o.kind || '') || (o.explosive && !o.kind)) || !!o.wall || !!o.xmesh); }
      let n = 0; this.world.plan.enforce(this.world.obstacles, (o) => { o.alive = false; if (o.mesh) this.scene.remove(o.mesh); n++; }, (o) => (/^d[a-z]/.test(o.kind || '') || (o.explosive && !o.kind)) && !o.wall && !o.xmesh); if (n) this.world.rebuildNav();
      // bunting and cables are not strung through buildings, over the tram line at head height, or from something that has gone
      const PL = this.world.plan, D = this.level && this.level.destruct;
      for (const c of (D && D.cables) || []) { if (!c.live) continue; let bad = !c.a.alive || !c.b.alive; for (let k = 1; k < 48 && !bad; k++) { const x = c.a.x + (c.b.x - c.a.x) * k / 48, z = c.a.z + (c.b.z - c.a.z) * k / 48, m = PL.at(x, z); if (m & (32 | 2)) bad = true; } if (bad) { c.live = false; this.scene.remove(c.mesh); c.mesh.traverse((q) => q.geometry && q.geometry.dispose()); } } }
    yield 'vehicles';
    try { this.drops = new Drops(this); } catch (e) { report('battle:drops', e); this.drops = null; } // packed arrivals from above: the player, drop-ins, the wingmate, supplies, lift-off
    try { this.vehFriendly = new FriendlyVehicles(this); } catch (e) { report('battle:vehFriendly', e); this.vehFriendly = null; } // supply drone, recovery skiff, boats, ferry, cable car, traffic, gun truck, scooter
    try { this.vehMissions = new VehMissions(this); } catch (e) { report('battle:vehMissions', e); this.vehMissions = null; } // vehicle set-pieces: crawler centrepiece, convoy ambush, express run
    try { this.hveh = new HostileVehicles(this); } catch (e) { report('battle:hveh', e); this.hveh = null; } // hostile vehicles: carrier, crawler, relay truck, harvester, outriders, gunship, ram truck, swarm van
    yield 'crowd';
    try { this.swarm = new Swarm(this); } catch (e) { report('battle:swarm', e); this.swarm = null; } // the small hostiles that come in dozens, their surges (this.horde) and nests, and the far detail level of full frames
    try { this.tactics = new Tactics(this); } catch (e) { report('battle:tactics', e); this.tactics = null; } // squads, cover and flanks, modifiers, the mission's mini-boss
    try { this.trunks = new Trunks(this); } catch (e) { report('battle:trunks', e); this.trunks = null; } // war layer: the Chorus's cabling (ground lines, tap lines to frames, boss trunks)
    try { this.director = new Director(this); this.director.setup(); } catch (e) { report('battle:director', e); this.director = null; } // garrisons, patrols, entry points, pacing (director.js)
    if (this.vehFriendly && !this.vehFriendly.ready && this.vehFriendly._init) { try { this.vehFriendly._init(); } catch (e) { report('battle:vehFriendlyInit', e); } } // boats, the ferry, the cable car and traffic are built here, behind the loading screen; they used to be built on the first frame of the opening (34 ms)
    if (this.frames) { yield 'frames'; try { for (const k of this.frames.prebuildSteps()) yield 'frames'; } catch (e) { report('battle:framesPrebuild', e); } } // behind the loading screen: the frames the first groups, the boss and the mini-boss will need, one per turn of the page
    if (this.remains && this.remains.prepSteps) { try { for (const k of this.remains.prepSteps()) yield 'frames'; } catch (e) { report('battle:remainsPrep', e); } } // war layer: what each of those kinds leaves when defeated, made from them (remains.js)
    this.player.y = 36;
    this.player.mech.update(0, { x: this.player.x, z: this.player.z, y: 36, heading: this.player.heading, aim: this.player.aim, vx: 0, vz: 0 });
    this.cam.set(this.player.x, 0, this.player.z);
    this.refreshTargets();
    if (this.drops && !this.app.skipCine) { try { this.drops.playerStart(); } catch (e) { report('battle:playerDrop', e); } } // the player's frame comes down packed and unfolds on landing (drops.js)
    if (this.mission.breaksReality && !horror && !(app.save && app.save.broke)) { // the other layer of this arena, for the reveal: built here, not at the moment the dream breaks
      yield 'reveal';
      try { this._flipPre = this._flipBuild(); } catch (e) { report('battle:flipBuild', e); this._flipPre = null; }
    }
    yield 'flats'; // its own step: separating stacked flat tops costs a few hundred ms (overlaybias.js)
    overlayBias(this.scene); if (this._flipPre) overlayBias(this._flipPre.sb); this._biasT = 1; // flat see-through floor layers never fight a solid at their own height: set once here and once more a second in (update)
    yield 'warm'; // everything above exists: the caller compiles and draws it all once before the opening starts
    this.cine = new Cine(this); // fly-in, boss cards, finishing beats, the closer (last: its name card and timers start the moment it is made)
    if (this.cine.flying) this.state = 'flyin'; else this.audio.play('drop');
  }

  // ------------------------------------------------------------------
  // objectives
  // ------------------------------------------------------------------
  _setupObjective(cfg) {
    const g = this, pl = this.player, horror = this.horror;
    const O = (this.obj = { type: cfg.type, done: false, timer: null, progress: null, text: tx(this.mission.goal), sub: '' });
    const director = cfg.director ? { ...cfg.director, t: 3, T: cfg.time || 150 } : null;
    const runDirector = (dt, p) => {
      if (!director) return;
      if (g.director) return g.director.reinforce(dt, p, cfg); // pacing, caps and entry points live in director.js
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
        const busy = g.director ? g.director.busy() : g.pending.length > 0 || g.enemies.some((e) => e.alive); // garrisons asleep at their posts do not hold the next wave back
        // the hunt's quarry is part of the mission from the first round: its landing ground is picked early and pulses, it taunts each round,
        // and it comes down while the last two of the final round are still standing, so the walk to it is a fight and not a stroll
        if (cfg.boss && !O.bossSpawned && O.wave >= 0) {
          if (!O.bossAt) O.bossAt = g.director ? g.director.bossSpot() : g.world.spawnPoint(pl.x, pl.z, 20, 28);
          O.pulseT = (O.pulseT || 0) - dt; if (O.pulseT <= 0) { O.pulseT = 2.4; g.fx.ring(O.bossAt.x, O.bossAt.z, 1, 10, 0.9, Theme.idx ? 0xff5a3a : 0xffb0d0, 2.2, 0.5); }
        }
        const early = cfg.boss && !O.bossSpawned && O.wave + 1 >= cfg.waves.length && g.pending.length === 0 && g.time - (O.lastWaveAt || 0) > 6 && g.enemies.filter((e) => e.alive && e.mech && !e.isBoss && !(e.post && e.post.asleep) && !(e.def && (e.def.mini || e.def.swarm))).length <= 2;
        if (busy && !early) return;
        if (early) O.waveT = 0;
        O.waveT -= dt;
        if (O.waveT > 0) return;
        O.waveT = 1.6;
        if (O.wave + 1 < cfg.waves.length) {
          O.wave++;
          g.spawnGroup(cfg.waves[O.wave], {});
          g.banner([`Round ${O.wave + 1} of ${cfg.waves.length + (cfg.boss ? 1 : 0)}`, `CONTACT ${O.wave + 1}/${cfg.waves.length + (cfg.boss ? 1 : 0)}`], 'info', 1.8);
          O.lastWaveAt = g.time;
          if (cfg.boss && ENEMY_DEFS[cfg.boss]) { const nm = ENEMY_DEFS[cfg.boss].name, last = O.wave + 1 >= cfg.waves.length; g.floatText(pl.x, 5.2, pl.z, last ? [`${nm[0]} is on the way down!`, `${nm[1]} // DESCENT WINDOW OPEN`][Theme.idx] : [`${nm[0]} is watching from across the way.`, `${nm[1]} // OBSERVING`][Theme.idx], 'warn'); }
        } else if (cfg.boss && !O.bossSpawned) {
          O.bossSpawned = true;
          const p = O.bossAt || (g.director ? g.director.bossSpot() : g.world.spawnPoint(pl.x, pl.z, 20, 28)); // the far end of the level: go and find it
          { const rec = { t: 1.2, type: cfg.boss, x: p.x, z: p.z, opts: { ...(cfg.bossOpts || {}) }, boss: true }; g.pending.push(rec); if (g.drops && ENEMY_DEFS[cfg.boss] && !ENEMY_DEFS[cfg.boss].fly) { try { rec.pod = !!g.drops.incoming(rec, ENEMY_DEFS[cfg.boss].radius || 1.4, 'boss', false); } catch (e) { report('battle:bossPod', e); } } } // the boss comes down in the big pod
          g.fx.telegraph(p.x, p.z, 3, 1.2);
          if (cfg.escorts) g.spawnGroup(cfg.escorts, g.director ? { delay: 1.6, near: { x: p.x, z: p.z, radius: 3 } } : { delay: 1.6 });
          g.audio.play('warn3');
          g.banner([tx(ENEMY_DEFS[cfg.boss].name) + ' has arrived!', 'WARNING // ' + tx(ENEMY_DEFS[cfg.boss].name)], 'warn', 2.6);
        } else if (cfg.type === 'exterminate' && g.enemies.some((e) => e.alive && !e.called && !(e.def && e.def.swarm))) { /* squads still at their posts: the compass leads to them (director.goal) */ }
        else if (!cfg.boss || (g.boss && !g.boss.alive)) O.done = true;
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
    } else if (cfg.type === 'deliver') {
      // fetch each parcel from the far corners and carry it to the middle, one at a time
      const L = this.level, W = this.world, c = W.center || [0, 0];
      O.items = []; O.got = 0; O.carry = null;
      for (let i = 0; i < cfg.count; i++) { const a = (i / cfg.count) * Math.PI * 2 + 0.8, ds = W.districts && W.districts.length >= 2 ? W.districts.filter((q) => Math.hypot(q.x - c[0], q.z - c[1]) > 12) : [], dd = ds.length >= 2 ? ds[(i + this.replayShift) % ds.length] : null, lap = dd ? (i / ds.length) | 0 : 0, p = dd ? W.freePoint(dd.x, dd.z, lap * 5, 5 + lap * 5) : W.freePoint(Math.cos(a) * 36, Math.sin(a) * 36, 0, 5); if (W.plan) { const q = W.plan.place('OBJ', p.x, p.z, 2.4, { tag: 'parcel', anyStage: true, maxD: 40 }); p.x = q.x; p.z = q.z; } if (dd) (O.where = O.where || []).push(dd); const m = L.parcel(i); m.position.set(p.x, 0, p.z); this.scene.add(m); O.items.push({ x: p.x, z: p.z, m, state: 0, bc: L.beacon(p.x, p.z, horror ? 0x49ff8a : 0xffd84a, 1.8) }); }
      O.drop = L.beacon(c[0], c[1], horror ? 0x2ee6ff : 0xff8ab0, 11.5); O.drop.grp.visible = false;
      O.update = (dt) => {
        if (O.carry) {
          const it = O.carry; it.m.position.set(pl.x, 3.5 + Math.sin(g.time * 5) * 0.12, pl.z); it.m.rotation.y += dt * 2;
          if (Math.hypot(pl.x - c[0], pl.z - c[1]) < 11.5) {
            O.carry = null; it.state = 2; this.scene.remove(it.m); O.got++; O.drop.grp.visible = false;
            g.fx.ring(pl.x, pl.z, 0.5, 5, 0.4, horror ? 0x2ee6ff : 0xffd84a, 2); if (!horror && g.fx._confetti) g.fx._confetti(pl.x, 2.5, pl.z, 20, 8); g.audio.play('buy'); g.dropScrap(pl.x, pl.z, 20);
            pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.08);
            if (O.got < cfg.count) g.banner([`Delivered! ${cfg.count - O.got} to go`, `CARGO SECURED // ${cfg.count - O.got} REMAINING`], 'good', 1.8);
          }
        } else for (const it of O.items) if (it.state === 0 && Math.hypot(pl.x - it.x, pl.z - it.z) < 2.4 && pl.alive) {
          it.state = 1; O.carry = it; L.dropBeacon(it.bc); O.drop.grp.visible = true; g.audio.play('coin'); g.floatText(pl.x, 3.6, pl.z, horror ? 'CARGO ABOARD' : 'Got it!', horror ? 'grim' : 'cozy');
          g.spawnGroup(cfg.ambush || [['grunt', 2]], { delay: 1.0 }); break;
        }
        { const nx = !O.carry && O.where ? O.where[O.items.findIndex((q) => q.state === 0)] : null; O.text = tx(O.carry ? ['Carry it to the big pot', 'Haul the cargo to the uplink'] : nx ? [`Fetch the parcel from ${nx.name}`, `RECOVER CARGO // ${nx.nameWar || nx.name}`] : this.mission.goal); }
        O.sub = `${O.got}/${cfg.count}`; O.progress = O.got / cfg.count;
        if (O.got >= cfg.count) { O.done = true; return; }
        runDirector(dt, O.progress);
      };
    } else if (cfg.type === 'hold') {
      // stand your ground at one point after another; hostiles inside the ring stop the clock
      const L = this.level, W = this.world;
      O.pts = []; O.i = 0; O.p = 0; O.bc = null;
      { const hi = (W.holdSpots && W.holdSpots.length ? W.holdSpots : W.decks && W.decks.length ? W.decks : []).filter((q) => q && q.x !== undefined), ds = W.districts && W.districts.length >= 2 ? W.districts : [];
        for (let i = 0; i < cfg.points; i++) { const a = (i / cfg.points) * Math.PI * 2 + 2.2, hs = hi.length ? hi[(i + this.replayShift) % hi.length] : null, dd = !hs && ds.length ? ds[(i + 1 + this.replayShift) % ds.length] : null; const p = hs ? { x: hs.x, z: hs.z } : dd ? W.freePoint(dd.x, dd.z, 0, 4) : W.freePoint(Math.cos(a) * 25, Math.sin(a) * 25, 0, 4); if (!hs && W.plan) { const q = W.plan.place('OBJ', p.x, p.z, 4.5, { tag: 'hold point', anyStage: true, maxD: 40 }); p.x = q.x; p.z = q.z; } p.name = hs ? hs.name || (dd && dd.name) : dd && dd.name; p.nameWar = hs ? hs.nameWar || hs.name : dd && (dd.nameWar || dd.name); O.pts.push(p); } }
      O.progress = 0;
      O.update = (dt) => {
        const pt = O.pts[O.i], R = 6.5;
        if (!O.bc) { O.bc = L.beacon(pt.x, pt.z, horror ? 0x49ff8a : 0xffd84a, R); g.banner(pt.name ? [`Mind the stall at ${pt.name}! (${O.i + 1} of ${cfg.points})`, `HOLD ${pt.nameWar || pt.name} // ${O.i + 1}/${cfg.points}`] : [`Mind stall ${O.i + 1} of ${cfg.points}!`, `HOLD POINT ${O.i + 1}/${cfg.points}`], 'info', 1.8); }
        const inside = pl.alive && Math.hypot(pl.x - pt.x, pl.z - pt.z) < R;
        let foes = 0; for (const e of g.enemies) if (e.alive && Math.hypot(e.x - pt.x, e.z - pt.z) < R) foes++;
        if (inside && !foes) O.p += dt; else if (!inside) O.p = Math.max(0, O.p - dt * 0.35);
        O.bc.fill.material.opacity = 0.1 + 0.3 * (O.p / cfg.need); O.bc.ring.material.color.set(foes ? 0xff4030 : horror ? 0x49ff8a : 0xffd84a);
        O.text = tx(inside ? (foes ? ['Shoo them off the stall!', 'POINT CONTESTED'] : ['Minding the stall...', 'HOLDING']) : ['Get back to the stall', 'RETURN TO POINT']);
        O.sub = `${O.i + 1}/${cfg.points}`; O.progress = (O.i + O.p / cfg.need) / cfg.points;
        if (O.p >= cfg.need) {
          L.dropBeacon(O.bc); O.bc = null; O.p = 0; O.i++;
          g.fx.ring(pt.x, pt.z, 0.5, R, 0.5, 0xffffff, 2.4); g.audio.play('buy'); g.dropScrap(pt.x, pt.z, 24); g.zones.orb(pt.x, pt.z);
          if (O.i >= cfg.points) { O.done = true; return; }
        }
        runDirector(dt, O.progress);
      };
    } else if (cfg.type === 'chase') {
      // one runaway at a time on the ring road
      O.n = 0; O.wait = 1.2;
      O.update = (dt) => {
        const cur = g.runners.find((r) => r.alive);
        O.sub = `${Math.min(O.n, cfg.count) - (cur ? 1 : 0)}/${cfg.count}`; O.progress = (O.n - (cur ? 1 : 0) + (cur ? 1 - cur.hp / cur.maxHp : 0)) / cfg.count;
        if (!cur) {
          if (O.n >= cfg.count) { O.done = true; return; }
          O.wait -= dt; if (O.wait > 0) return;
          O.wait = 2.2;
          const r = new Runner(g, O.n, cfg.hp * (1 + g.tier * 0.05) * (1 + O.n * 0.25), cfg.speed + O.n * 0.6); g.runners.push(r); g.boss = r; O.n++;
          g.audio.play('warn1', { vol: 0.8 }); g.banner([tx(r.name) + ' is making a run for it!', 'PURSUE // ' + tx(r.name)], 'warn', 2.2);
          return;
        }
        runDirector(dt, O.progress);
      };
    } else if (cfg.type === 'escort') {
      // walk the float up the avenue: it only rolls while you are beside it and nothing hostile is on top of it
      const W = this.world, z0 = W.half - 14, z1 = -(W.half - 14);
      const custom = W.escortPath && W.escortPath.length > 1 ? W.escortPath : W.stages && W.stages.length > 1 ? W.stages : null;
      const route = custom ? custom.map((q) => ({ x: q.x, z: q.z })) : [{ x: 0, z: z0 }, { x: 0, z: z1 }];
      const segs = []; let total = 0; for (let i = 0; i + 1 < route.length; i++) { const a = route[i], b = route[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; segs.push({ a, b, l, s: total, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l }); total += l; }
      const along = (d) => { let s = segs[0]; for (const q of segs) if (d >= q.s) s = q; const k = Math.min(1, (d - s.s) / s.l); return { x: s.a.x + (s.b.x - s.a.x) * k, z: s.a.z + (s.b.z - s.a.z) * k, dx: s.dx, dz: s.dz }; };
      if (custom) this.spawnAt = [route[0].x - segs[0].dx * 7, route[0].z - segs[0].dz * 7];
      const cv = (this.convoy = new Structure(this, 'convoy', route[0].x, route[0].z, { hp: cfg.hp }));
      cv.name = ['Parade Float', 'Nursery Convoy']; cv.root.rotation.y = Math.PI / 2;
      cv.ob.hx = 1.5; cv.ob.hz = 2.3;
      this.structures.push(cv); this.zones.tramT = 1e9;
      this.escortTrain = new EscortTrain(this, cv, along, total); // lead vehicle, cargo wagon and rear guard around the float (convoy.js)
      this.goalFlow = W.makeFlow(); W.computeFlow(this.goalFlow, route[0].x - segs[0].dx * 3.6, route[0].z - segs[0].dz * 3.6);
      { const e = route[route.length - 1]; O.end = this.level.beacon(e.x, e.z, horror ? 0x2ee6ff : 0xff8ab0, 4); } O.navT = 0; O.progress = 0; O.d = 0;
      O.update = (dt) => {
        if (!cv.alive) return;
        const near = pl.alive && Math.hypot(pl.x - cv.x, pl.z - cv.z) < 13;
        let foe = false; for (const e of g.enemies) if (e.alive && Math.hypot(e.x - cv.x, e.z - cv.z) < 5.5) { foe = true; break; }
        const go = near && !foe;
        if (this.escortTrain) this.escortTrain.update(dt, O.d, go, foe);
        if (go) {
          O.d = Math.min(total, O.d + cfg.speed * (this.escortTrain ? this.escortTrain.speedK : 1) * dt); const q = along(O.d); cv.x = q.x; cv.z = q.z; cv.root.position.x = q.x; cv.root.position.z = q.z; cv.ob.x = q.x; cv.ob.z = q.z; cv.root.position.y = Math.abs(Math.sin(g.time * 7)) * 0.04;
          cv.root.rotation.y = Math.atan2(q.dx, q.dz) - Math.PI / 2; { const side = Math.abs(q.dx) > Math.abs(q.dz); cv.ob.hx = side ? 2.3 : 1.5; cv.ob.hz = side ? 1.5 : 2.3; } O.dir = q;
          for (const o of W.obstacles) if (o.alive && o !== cv.ob && o.hp !== undefined && Math.abs(o.x - cv.x) < o.hx + 2.2 && Math.abs(o.z - cv.z) < o.hz + 2.4) { if (o.explosive || o.trigger) { if (o.hp < 1e8) W.removeObstacle(o); } else g.damageObstacle(o, 999); }
          if (Math.random() < dt * 10) g.fx.dust(cv.x - q.dx * 2.4 + rand(-1.2, 1.2), cv.z - q.dz * 2.4, 1, 0.3, 1.5);
        }
        O.navT -= dt; if (O.navT <= 0) { O.navT = 0.8; const q = O.dir || segs[0]; W.rebuildNav(); W.computeFlow(this.goalFlow, cv.x - q.dz * 2.6, cv.z + q.dx * 2.6); }
        O.text = tx(go ? this.mission.goal : foe ? ['Clear the float!', 'CONVOY BLOCKED'] : ['Stay beside the float', 'CONVOY HALTED // CLOSE UP']);
        O.progress = O.d / total; O.sub = Math.round(O.progress * 100) + '%';
        if (O.d >= total - 0.01) { O.done = true; this.level.dropBeacon(O.end); return; }
        runDirector(dt, O.progress);
      };
    } else if (cfg.type === 'rush') {
      // timed rushes with a breather between, then mop up
      O.k = -1; O.ph = 'rest'; O.t = 2.5; O.timer = 0;
      O.update = (dt) => {
        O.t -= dt; O.timer = Math.max(0, O.t);
        // what the mop-up waits on: hostiles that are up and about. Posts still asleep at the far end of the level, swarm bodies and nests do not hold the mission open.
        const alive = g.pending.length + g.enemies.filter((e) => e.alive && !(e.post && e.post.asleep) && !(e.def && e.def.swarm)).length + (g.director ? g.director.queue.length : 0);
        if (O.ph === 'rest' && O.t <= 0) {
          O.k++;
          if (O.k >= cfg.rushes.length) { O.ph = 'mop'; O.timer = null; return; }
          const R = cfg.rushes[O.k]; O.ph = 'rush'; O.t = R.time;
          { const ds = (g.world.districts || []).filter((q) => Math.hypot(q.x - pl.x, q.z - pl.z) > 16), dd = ds.length ? ds[(O.k + g.replayShift) % ds.length] : null;
            if (dd) { g.spawnGroup(R.burst, { delay: 1.8, near: { x: dd.x, z: dd.z, radius: Math.min(5, dd.r * 0.35) } }); g.fx.telegraph(dd.x, dd.z, Math.min(8, dd.r * 0.6), 1.8, horror ? 0xff4030 : 0xff8ab8); O.from = dd; } else { g.spawnGroup(R.burst, { delay: 1.2 }); O.from = null; }
            g.audio.play('warn2', { vol: 0.8 });
            g.banner(dd ? [`Rush ${O.k + 1} of ${cfg.rushes.length}: they are pouring out of ${dd.name}!`, `ASSAULT ${O.k + 1}/${cfg.rushes.length} // FROM ${dd.nameWar || dd.name}`] : [`Rush ${O.k + 1} of ${cfg.rushes.length}: here they come!`, `ASSAULT WAVE ${O.k + 1}/${cfg.rushes.length}`], 'warn', 2.2); }
        } else if (O.ph === 'rush') {
          if (director) runDirector(dt, (O.k + 1 - O.t / cfg.rushes[O.k].time) / cfg.rushes.length);
          if (O.t <= 0) { O.ph = 'rest'; O.t = cfg.rest || 8; if (O.k < cfg.rushes.length - 1) { g.banner(['Catch your breath!', 'LULL // REARM'], 'good', 1.8); const p = g.world.freePoint(pl.x, pl.z, 4, 8); g.zones.orb(p.x, p.z); } else O.t = 0.1; }
        } else if (O.ph === 'mop') { if (!alive) { O.done = true; return; } }
        O.text = tx(O.ph === 'rush' ? ['Hold out through the rush', 'SURVIVE THE ASSAULT'] : O.ph === 'mop' ? ['Clear the stragglers', 'ELIMINATE REMAINING FRAMES'] : ['Get ready...', 'STAND BY']);
        O.sub = `${Math.min(O.k + 1, cfg.rushes.length)}/${cfg.rushes.length}`; O.progress = clamp((O.k + (O.ph === 'rush' ? 1 - O.t / cfg.rushes[O.k].time : O.ph === 'mop' ? 1 : 0)) / cfg.rushes.length, 0, 1);
      };
    } else if (cfg.type === 'giraffe') {
      pl.x = 0; pl.z = 14;
      O.update = () => {
        if (!g.boss && g.time > 0.4) { g.boss = new Giraffe(g, 0, -12); g.enemies.push(g.boss); g.bosses.push(g.boss); g.audio.play('warn3'); g.banner(['The pride of the peak!', 'WARNING // DREAM BROADCASTER'], 'warn', 2.6); }
      };
    } else if (cfg.type === 'overmind') {
      pl.x = 0; pl.z = 22;
      this.boss = new Overmind(this);
      this.enemies.push(this.boss); this.bosses.push(this.boss);
      O.update = () => {};
    }
    if (!O.update) O.update = () => {}; // a level with no objective (the test range)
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
    for (const r of this.runners) if (r.alive) et.push(r);
    if (this.decoy && this.decoy.alive) at.push(this.decoy);
    if (this.allies) this.allies.targets(at);
    if (this.vehFriendly) this.vehFriendly.targets(at);
    if (this.content) this.content.targets(at, et);
    at.push(this.player);
  }

  banner(text, kind = 'info', dur = 2) { this.app.ui.banner(tx(text), kind, dur); }
  floatText(x, y, z, text, cls) { this.app.ui.floatText(x, y, z, text, cls); }
  hitstop(t) { t = this.fx.stopBudget ? this.fx.stopBudget(t * TUNE.hitstop) : t * TUNE.hitstop; this.hitstopT = Math.max(this.hitstopT, t); }
  onPlayerHurt(d) { if (this.horror) this.px.fx.glitch = Math.max(this.px.fx.glitch, clamp(0.15 + d / 160, 0.15, 0.6)); }

  damage(target, amt, info = {}) {
    if (!target || !target.alive) return 0;
    if (target.team === 1 && target.markT > 0) amt *= 1.3;
    const dealt = target.takeDamage(amt, info);
    if (this.fx.feedback) { if (dealt <= 0) { if (amt > 0 && target.team === 1 && !target.untargetable && !target.shielded && info.kind !== 'burn' && info.kind !== 'thorn') this.fx.feedback('block', target, info, this); } else if (target.team === 1) { if (!target.alive) this.fx.feedback('kill', target, info, this); } else if (!target.isPlayer) this.fx.feedback('ally', target, info, this); }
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
      } else if (target.isPlayer) this.floatText(target.x, 3.6, target.z, this.horror ? '-' + Math.max(1, Math.round(dealt)) : dealt > 30 ? 'Splat!' : 'Oof!', 'hurt');
      else this.audio.play('ehit');
    }
    return dealt;
  }

  // Area damage to the level itself (stomps, charges, big shots, events).
  // Height of the surface an effect at (x, z) acts on. `top` = it arrives from above (a lobbed shell lands on a bridge, not under it).
  // Otherwise it belongs to whoever is nearest: a blast beside someone under a bridge is under the bridge, one beside someone on it is on it.
  levelAt(x, z, top, src) {
    const S = this.structs; if (!S || !S.decks || !S.decks.length) return 0;
    if (src && src.gy !== undefined) return S.heightAt(x, z, src.gy);
    if (top) return S.heightAt(x, z, 99);
    let ref = 99, bd = 49;
    const chk = (e) => { if (!e || !e.alive || (e.def && e.def.fly)) return; const q = (e.x - x) * (e.x - x) + (e.z - z) * (e.z - z); if (q < bd) { bd = q; ref = e.gy || 0; } };
    chk(this.player); for (const e of this.enemies) chk(e);
    return S.heightAt(x, z, ref);
  }
  // True when two heights are on different levels (bridge deck against the ground; a low terrace counts as the same level).
  apart(a, b) { return Math.abs((a || 0) - (b || 0)) > 2.2; }
  // Where the current goal is, for the compass and the minimap (null lets the generic guess run).
  goalPoint() {
    const O = this.obj; if (!O || O.done) return null;
    if (O.type === 'deliver' && O.items) {
      if (O.carry && O.drop) { const d = O.drop.grp ? O.drop.grp.position : O.drop.position || O.drop; if (d && typeof d.x === 'number') return { x: d.x, z: d.z }; }
      const pl = this.player; let best = null, bd = 1e9;
      for (const it of O.items) { if (it.state) continue; const q = (it.x - pl.x) ** 2 + (it.z - pl.z) ** 2; if (q < bd) { bd = q; best = it; } }
      if (best) return { x: best.x, z: best.z };
    }
    if (this.director) return this.director.goal();
    return null;
  }
  wreckArea(x, z, r, dmg, src) { blastVehicles(this, x, z, r, dmg);if (this.world.bridges && this.world.bridges.spans.length) this.world.bridges.blast(x, z, r, dmg, this); if (this.world.waterLife && r > 2) this.world.waterLife.wreck(x, z, 2); if (this.remains) this.remains.blast(x, z, r, dmg); if (this.levelAt(x, z, false, src) > 2.2) return 0; return this.level && this.level.destruct ? this.level.destruct.wreckArea(x, z, r, dmg, src) : 0; } // a blast up on a deck does not flatten the street below
  damageObstacle(o, d) {
    if (!o.alive || o.hp === undefined) return;
    if (o.vehicle) { o.vehicle.damage(d >= 900 ? 0 : d); return; } // a vehicle takes its own damage, in stages (vehkit.js)
    if (o.trigger) { this.level.trigger(o); return; }
    if (o.sturdy && d >= 900) return; // a wall shrugs off being run into
    if (this.level.destruct && this.level.destruct.hit(o, d)) return; // damage stages; big things topple or collapse
    o.hp -= d;
    // a stall that takes a knock hands out samples once
    if (o.kind === 'dstall' && !o.served && o.hp > 0 && o.hp < 75) { o.served = true; this.dropScrap(o.x, o.z, 6); if (this.horror) this.fx.sparks(o.x, 1.4, o.z, 8, 0xffb060, 7); else { if (this.fx._confetti) this.fx._confetti(o.x, 1.6, o.z, 12, 6); this.floatText(o.x, 3, o.z, 'Free samples!', 'cozy'); } }
    if (o.hp > 0) return;
    // non-explosive props are knocked flying and left lying about
    if (!o.explosive && o.mesh) { const m = o.mesh; o.mesh = null; this.wrecks.add(m, { vy: rand(4, 7), floor: 0.12, life: rand(3.5, 5.5), smoke: !!o.sparks }); }
    if (o.leaves) {
      const cloud = o.leaves === 'cloud';
      this.zones.add({ x: o.x, z: o.z, r: cloud ? 3.6 : 2.8, t: cloud ? 2.5 : 5, type: o.leaves === 'burn' ? 'burn' : 'slow', dmg: 26, team: 2 });
      if (cloud) for (let i = 0; i < 26; i++) this.fx.lit.spawn(o.x + rand(-1.5, 1.5), rand(0.3, 2.4), o.z + rand(-1.5, 1.5), rand(-2, 2), rand(0.5, 2.5), rand(-2, 2), rand(1.2, 2.4), 0.5, 1.4, 0xffffff, 0xf4ece0, -0.2, 1.2);
    }
    this.world.removeObstacle(o);
    if (!o.explosive) this.level.onBreak(o); else { this.level.broken++; this.level._addMess(2); }
    if (this.goalFlow && this.convoy && this.obj.type !== 'escort') this.world.computeFlow(this.goalFlow, 0, 3.6);
    const fx = this.fx;
    if (o.explosive && !this.horror) { this.floatText(o.x, 2.8, o.z, o.jam ? 'Splat!' : 'Pop!', 'cozy'); if (o.jam) this.zones.add({ x: o.x, z: o.z, r: 2.4, t: 5, type: 'slow', team: 2 }); if (this.fx._confetti) this.fx._confetti(o.x, 2, o.z, 26, 10); if (this.fx._hearts) this.fx._hearts(o.x, 2, o.z, 3); }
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
    const gy = opts.gy !== undefined ? opts.gy : this.levelAt(x, z, opts.top), high = gy > 2.2;
    if (!opts.noFx) {
      const c = opts.color;
      if (this.px.addLight) { this.px.addLight(x, gy + 1.6, z, c ?? (this.horror ? 0xff7a2a : 0xffd9a0), 1 + r * 0.3, 6 + r * 2.2, 0.4); this.px.shock(x, gy + 0.5, z, Math.min(1, r / 5), r * 2.4); }
      this.fx.explosion(x, opts.y ?? 0.7 + gy, z, r * 0.85, c && team === 0 ? { colors: [0xffffff, c, c] } : {});
      if (!opts.silent) this.audio.playAt('explode', x, z, { size: r / 2.6 });
      if (this.horror && r >= 3.2) this.px.fx.glitch = Math.max(this.px.fx.glitch, 0.22);
      if (r >= 2.2) this.lightPulse = Math.min(1, (this.lightPulse || 0) + r * 0.1);
      if (r >= 3 && this.level && !high) this.level.crater(x, z, r);
    }
    const hit = (list) => {
      for (const t of list) {
        if (!t.alive || t.untargetable) continue;
        if (!(t.def && t.def.fly) && this.apart(t.gy, gy)) continue; // a deck is cover from a blast on the other level
        const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) - t.radius;
        if (d > r) continue;
        const k = 1 - 0.55 * clamp(d / r, 0, 1);
        const l = Math.hypot(dx, dz) || 1;
        this.damage(t, dmg * k, { x: t.x, z: t.z, y: 1.5, dx: dx / l, dz: dz / l, crit: opts.crit, kind: 'blast' });
      }
    };
    if (team === 0 || team === -1) hit(this.enemyTargets);
    if (team === 1 || team === -1) hit(this.allyTargets);
    if (!high) for (const o of this.world.obstacles) {
      if (o.alive && o.hp !== undefined && Math.hypot(o.x - x, o.z - z) < r + 0.5) { o.hp -= dmg; if (o.hp <= 0) this._chain.push(o); else if (this.level && this.level.destruct) this.level.destruct.sync(o, x, z); }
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

  dropScrap(x, z, v, raw) { this.pickups.drop(x, z, fieldCoins(this, v, ECON.field, raw)); } // raw: a bounty, paid in full. Ordinary drops are thinned and budgeted per mission (data/economy.js) // ECON.field: there are many more defeats on the larger levels; coins per defeat come down so a mission pays about what it did
  collectScrap(v, x, z) { this.stats.scrap += v * this.player.stats.scrapMul; this.audio.play('coin'); this.app.ui.pulseScrap(); if (x !== undefined) { if (this.horror) this.fx.sparks(x, 1.3, z, 2, 0x9fffc8, 4); else this.fx._stars(x, 1.2, z, 2, 0.4); } }

  spawnGroup(list, opts = {}) {
    const pl = this.player;
    let i = 0;
    const ent = !opts.near && this.director && this.state !== 'intro' && this.state !== 'flyin' ? this.director.entry(opts.close) : null; // out of sight, at a tram end, a doorway, the perimeter or a drop-in
    if (ent) this.director.announce(ent, opts.big);
    let room = this.director ? this.director.room() : 1e9; // the renderer's frame budget: whoever does not fit waits out of sight and follows on
    for (const [type, count] of list) {
      for (let k = 0; k < count; k++) {
        if (this.director) { const w = this.director.weight(type); if (w > 0 && room < w) { this.director.hold(type, opts); continue; } room -= w; }
        const p = opts.near ? this.world.freePoint(opts.near.x, opts.near.z, (opts.near.radius || 0) + 2.5, (opts.near.radius || 0) + 8) : ent ? this.world.freePoint(ent.x, ent.z, 0.6, 3 + Math.sqrt(i) * 1.6) : this.world.spawnPoint(pl.x, pl.z);
        const t = (opts.delay ?? 0.9) + i * 0.13;
        const o = {};
        if (opts.squad !== undefined) o.squad = opts.squad; if (opts.noSquad) o.noSquad = true; if (opts.mod) o.mod = opts.mod; if (opts.noMod) o.noMod = true; if (opts.soft) o.soft = true; if (opts.called) o.called = opts.called; // tactics.js / modifiers.js read these (called: sent for by a mini-boss, miniboss.js)
        if (opts.goalShare && this.convoy && !ENEMY_DEFS[type].fly && Math.random() < opts.goalShare) { o.goal = this.convoy; o.soft = true; } // a raider sitting on the float holds it still: it gets only part of the extra hull (data/tough.js `soft`)
        const rec = { t, type, x: p.x, z: p.z, opts: o };
        this.pending.push(rec);
        // from above: anything not walking in through a door, a tram end or the perimeter comes down in a pod onto its marked circle
        if (ent && ent.kind !== 'drop') { rec.via = ent.kind; rec.ex = ent.x; rec.ez = ent.z; } // walks in: it climbs out of the tunnel, steps off the tram or comes through the door (drops.emerge)
        if (this.drops && (!ent || ent.kind === 'drop') && !ENEMY_DEFS[type].fly && !ENEMY_DEFS[type].holo && !ENEMY_DEFS[type].vehicle) { const D = ENEMY_DEFS[type], small = !!D.swarm || (D.radius || 1) < 0.75 || /^(drone|roller|turret|a_spot|a_lull|a_mine)$/.test(type); try { rec.pod = !!this.drops.incoming(rec, D.radius || 1, D.swarm ? 'swarm' : D.boss ? 'boss' : /^x_|^elite$|^warden$/.test(type) ? 'elite' : 'frame', small); } catch (e) { report('battle:spawnPod', e); } }
        this.fx.telegraph(p.x, p.z, ENEMY_DEFS[type].radius + 0.5, t, this.horror ? 0xff4030 : 0xff8ab8);
        i++;
      }
    }
    if (i) this.audio.play('spawn');
  }

  onEnemyDeath(e) {
    const p = this.player;
    if (e && this.cine && !e.def?.holo) this.cine.onKill(e);
    if (e && !e.def?.holo && this.state === 'play') {
      if (!e.def?.holo && Math.random() < (e.def?.elite ? 0.5 : 0.07) * (this.player.stats.luck || 1)) this.zones.orb(e._rm ? e._rm.dx : e.x, e._rm ? e._rm.dz : e.z);
      if (!this.horror && this.player.alive && Math.random() < 0.5) this.player.mech.emote('cheer', 0.35);
      if (this.world.live) this.world.live.cheer = 1;
      if (this.player && this.player.mech && this.player.mech.joy) this.player.mech.joy(1.1);
      { const pl = this.player, sg = pl.sg || {};
        if (sg.bagel_build && pl.alive) { pl.barrier = Math.min(100, Math.max(pl.barrier || 0, 0) + 5 * sg.bagel_build); pl.jellyT = Math.max(pl.jellyT || 0, 8); pl.sigFire('bagel_build', pl.x, pl.z, 0xe6ac62); }
        if (sg.treat_income) { this.pickups.drop(e.x, e.z, 2 * sg.treat_income); pl.sigFire('treat_income', e.x, e.z, 0xffd040); }
        if (sg.status_spread && Math.random() < 0.3 * sg.status_spread) { this.zones.add({ x: e.x, z: e.z, r: 2.2, t: 3, type: 'burn', dmg: 20 }); pl.sigFire('status_spread', e.x, e.z, 0xff7a2a); } }
      if (!this.horror && this.audio.ctx && this.audio.vol > 0 && Math.random() < 0.6) { this.audio.noise(0.5, 0.06, { type: 'bandpass', f0: 900, f1: 1800, q: 0.6 }); for (let i = 0; i < 3; i++) this.audio.tone('triangle', 600 + i * 120, 800 + i * 120, 0.08, 0.035, { t: i * 0.07 }); } // the crowd cheers
      // some hostiles leave a hazard where they fall
      if (e.sporeAt !== undefined && this.time - e.sporeAt < 5) this.zones.add({ x: e.x, z: e.z, r: 2.6, t: 4, type: 'burn', dmg: 26 });
      if (e.type === 'flamer' || e.type === 'bomber') this.zones.add({ x: e.x, z: e.z, r: 2.6, t: 4, type: 'burn', dmg: 30, team: 1 });
      else if (e.type === 'roller') this.zones.add({ x: e.x, z: e.z, r: 3, t: 5, type: 'slow', team: 1 });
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
  onRunnerDeath(r) {
    if (this.boss === r) this.boss = null;
    this.stats.kills++;
    const left = this.mission.obj.count - this.obj.n;
    this.banner(left > 0 ? [`Caught it! ${left} more on the loose`, `COURIER DOWN // ${left} REMAINING`] : ['Caught the last one!', 'ALL COURIERS DOWN'], 'good', 2);
  }
  onRunnerCall(r) { const c = this.mission.obj.calls || [['drone', 2]]; this.spawnGroup(c, { near: r, delay: 0.8, soft: true }); this.floatText(r.x, 4, r.z, this.horror ? 'CALLING ESCORT' : 'Help! Help!', this.horror ? 'grim' : 'cozy'); }
  onStructureDeath(s) {
    if (s.kind === 'relay') {
      const left = this.structures.filter((q) => q.alive && q.kind === 'relay').length;
      if (left > 0) this.banner([`Lullaby pot tipped! ${left} to go`, `RELAY DOWN // ${left} REMAINING`], 'good', 2);
    }
    if (s === this.convoy) { this.failText = this.obj.type === 'escort' ? ['The float is ruined.', 'NURSERY CONVOY LOST'] : ['The buffet is ruined.', 'NURSERY CONVOY LOST']; this._lose(); }
  }
  onConvoyHit(s) {
    this.convoyWarn = (this.convoyWarn || 0);
    if (this.convoyWarn <= 0) { this.convoyWarn = 4; this.banner(['The buffet is getting mobbed!', 'CONVOY TAKING FIRE'], 'warn', 1.6); this.audio.play('warn2', { vol: 0.7 }); }
  }
  onBossDeath(boss) {
    this.state = 'bossdying'; this.endT = 2.6;
    if (this.cine) this.cine.onBossDeath(boss);
    this.dyingBoss = boss; this.flipAt = { x: boss.x, z: boss.z };
    this.proj.clearTeam(1);
    this.audio.play('glitch');
    for (const e of this.enemies) if (e.alive && e !== boss) { if (e.die) e.die(true); else e.alive = false; }
    for (const s of this.structures) if (s.alive && s.team === 1) s.die();
    this.pending.length = 0;
  }
  onPlayerDeath() { this._lose(); }
  _lose() {
    if (this.state === 'won' || this.state === 'lost') return;
    this.state = 'lost'; this.endT = 2.6;
    if (this.drops && !this.player.alive) { try { this.drops.eject(); } catch (e) { report('battle:eject', e); } } // the seat fires clear; the retry comes down in a fresh pod
    this.player.control = false;
    this.audio.play('lose');
  }
  _win() {
    if (this.state === 'won' || this.state === 'lost') return;
    if (this.content) this.content.onWin();
    this.state = 'won'; this.endT = this.remains && this.remains.setPiece ? 13 : 3.7; // war layer: a felled boss is left on screen long enough to see what comes out of it
    if (this.player.alive && !this.player.mech.victory) this.player.mech.slump(0.45);
    if (this.cine) this.cine.onWin();
    const breaks = this.mission.breaksReality && !this.horror && !(this.app.save && this.app.save.broke); // the dream breaks once. After that the market is a picture kept on purpose, and winning here again is an ordinary win
    if (this.drops && !this.app.skipCine && !breaks) this.drops.extract(Math.max(1.1, this.endT - 2.6)); // the frame packs up and lifts off
    if (breaks) { this._flipStart(); this.endT = 10.2; }
    this.proj.clearTeam(1);
    for (const e of this.enemies) if (e.alive) { if (e.die) e.die(true); else e.alive = false; }
    this.pending.length = 0;
    this.audio.play('win');
    this.banner(['Order up!', 'OBJECTIVE COMPLETE'], 'good', 2.6);
  }

  // ------------------------------------------------------------------
  // Reality break: the war layer of this same arena is built alongside, and a ragged
  // circle of it spreads out from where the projector fell until the illusion is gone.
  // The war layer of this arena, its effects and the frame as it really is. Built behind the loading screen when the mission
  // is one that breaks the dream (_build), so the reveal itself builds almost nothing: this took ten seconds when it ran at the win.
  _flipBuild() {
    const keepName = Theme.name, keepIdx = Theme.idx;
    Theme.name = 'horror'; Theme.idx = 1;
    let sb, wb, fb, pm;
    try {
      sb = new THREE.Scene();
      wb = buildWorld(sb, this.mission.arena, this.mission.seed, this.worldOpts);
      fb = new Fx(sb, { horror: true, maxLit: 600, maxGlow: 600 });
      fb.smokeColor = wb.theme.smoke; fb.dustColor = wb.theme.dust;
      pm = new Mech(this.app.save.loadout, this.app.save.paint);
      sb.add(pm.root); pm.place(this.player.x, this.player.z, this.player.heading);
      if (this.px.lights && this.px.lights.twin) this.px.lights.twin(sb); // as many lights as the scene in front of it, so both draw with the same programs
    } finally { Theme.name = keepName; Theme.idx = keepIdx; }
    return { sb, wb, fb, pm };
  }
  _flipStart() {
    const keepName = Theme.name, keepIdx = Theme.idx;
    const fresh = !this._flipPre, pre = this._flipPre || this._flipBuild(); this._flipPre = null;
    if (fresh) overlayBias(pre.sb);
    Theme.name = 'horror'; Theme.idx = 1;
    const { sb, wb, fb, pm } = pre;
    try {
      const pl = this.player;
      pm.place(pl.x, pl.z, pl.heading);
      if (this.cozy && !this.cozy.war) this.cozy.mirror(sb); // every comfort has something colder standing in the same place
      // every dish on the floor was something else
      for (const d of this.zones.dishes) { const wb2 = new Builder(); for (let i = 0; i < 7; i++) wb2.box(i % 2 ? 0x2a2c32 : 0x3c4148, rand(0.4, 0.9), rand(0.2, 0.5), rand(0.4, 0.9), rand(-0.7, 0.7), rand(0.15, 0.5), rand(-0.7, 0.7), rand(0, 1), rand(0, 3), rand(0, 1)); wb2.gbox(0xff5a1a, 2, 0.2, 0.1, 0.2, 0, 0.2, 0); const wm = wb2.build(); wm.position.set(d.x, 0, d.z); sb.add(wm); }
    } finally { Theme.name = keepName; Theme.idx = keepIdx; }
    const at = this.flipAt || { x: this.player.x, z: this.player.z };
    this.flip = { scene: sb, world: wb, fx: fb, mech: pm, t: 0, T: 5.4, x: at.x, z: at.z, beat: 0, pops: 0, look0: this.world.look };
    this.alt = { scene: sb, look: wb.look, cx: 0.5, cy: 0.5, r: 0.0001, aspect: 1.78, tiles: 15, stray: 0, drain: 0, calm: 0 };
    this.player.control = false; this.player.vx = 0; this.player.vz = 0;
    this.audio.play('glitch'); this.audio.setMusic('none');
    this.banner(['The lights are coming up...', 'DREAM FAILURE'], 'warn', 3);
  }
  _flipUpdate(dt) {
    const f = this.flip, px = this.px, pl = this.player;
    f.t += dt;
    const calm = !!(px.reduce && px.reduce.flash);
    const A = 1.5, B = 1.3; // seconds of colour drain, then of stray tiles, before the floor starts to turn
    const k = clamp((f.t - A - B) / f.T, 0, 1);
    this.alt.calm = calm ? 1 : 0;
    this.alt.drain = clamp(f.t / A, 0, 1) * 0.8;
    this.alt.stray = calm ? 0 : clamp((f.t - A) / B, 0, 1) * (1 - k * 0.5);
    if (f.t < A + B && f.look0) { const d = this.alt.drain; px.applyLook({ ...f.look0, sat: (f.look0.sat ?? 1) * (1 - d * 0.6), contrast: (f.look0.contrast ?? 1) * (1 + d * 0.12) }); }
    else if (f.look0 && !f.restored) { f.restored = true; px.applyLook(f.look0); }
    if (k > 0 && k < 1) { // props go one by one as the edge reaches them
      const wr = this.alt.r * px.viewHeight * (px.zoom || 1) * 0.9; let n = 0;
      for (const o of this.world.obstacles) { if (o._fl || !o.mesh) continue; const dx = o.x - f.x, dz = o.z - f.z; if (dx * dx + dz * dz > wr * wr) continue; o._fl = true; if (n++ < 3) { this.fx.sparks(o.x, 1.4, o.z, 5, 0x9affd8, 6); f.fx.sparks(o.x, 1.4, o.z, 4, 0xff5a3a, 5); f.fx.ring(o.x, o.z, 0.2, 1.6, 0.25, 0xff5a3a, 1.4, 0.1); if ((f.pops++ % 4) === 0) this.audio.play('click', { vol: 0.2, pitch: 0.6 + Math.random() * 0.5 }); } }
    }
    this._fv = this._fv || new THREE.Vector3(); this._fs = this._fs || { x: 0, y: 0 };
    px.worldToScreen(this._fv.set(f.x, 1, f.z), this._fs);
    this.alt.cx = this._fs.x / window.innerWidth; this.alt.cy = 1 - this._fs.y / window.innerHeight;
    this.alt.aspect = window.innerWidth / window.innerHeight;
    this.alt.r = k * k * (3 - 2 * k) * 2.9 + 0.0001;
    f.world.update(dt, this.cam, f.fx); f.fx.update(dt);
    f.mech.update(dt, { x: pl.x, z: pl.z, y: pl.y, heading: pl.heading, aim: pl.aim, vx: 0, vz: 0 });
    f.beat -= dt;
    if (f.beat <= 0 && k < 1) { f.beat = 0.5 + Math.random() * 0.5; this.audio.play('glitch', { vol: 0.5 }); px.fx.glitch = Math.max(px.fx.glitch, 0.35); this.fx.shake(0.25); if (Math.random() < 0.5) this.audio.play('rumble'); }
    if (k >= 1 && !f.done) { f.done = true; px.fx.flash = calm ? 0.12 : 0.5; this.audio.play('warn3'); }
  }

  // ------------------------------------------------------------------
  update(rawDt, input) {
    let dt = rawDt;
    const px = this.px, fx = this.fx, pl = this.player;
    this._chain = this._chain || [];
    if (this.hitstopT > 0) { this.hitstopT -= rawDt; dt *= 0.06; }
    if (this.state === 'bossdying') dt *= 0.45;
    dt = this.cine.scale(rawDt, dt, input);
    if (this.state === 'flyin' && !this.cine.flying) { this.state = 'intro'; this.introT = 0; this.audio.play('drop'); }
    { // during the opening fly-over the player's frame, its shadow and its pod are hidden; they appear when the drop begins
      const hide = this.state === 'flyin', m = pl.mech;
      if (m && m.root && this._introHid !== hide) {
        this._introHid = hide; m.root.visible = !hide;
        if (m.blob) m.blob.visible = !hide; if (m.footBlobs) for (const f of m.footBlobs) f.visible = !hide;
        if (this.drops && this.drops.playerVisible) this.drops.playerVisible(!hide);
      }
    }
    if (this.state === 'won' && this.endT > 2.9 && !this.flip) dt *= 0.4;
    this.slowT = Math.max(0, (this.slowT || 0) - rawDt);
    const wdt = this.slowT > 0 ? dt * 0.4 : dt;

    if (this.state === 'intro') {
      this.introT += dt;
      const t = clamp((this.introT - 0.35) / 0.55, 0, 1);
      const was = pl.y;
      pl.y = 36 * (1 - t) * (1 - t);
      if (t >= 1 && was > 0) {
        pl.y = 0;
        if (this.drops && this.drops.busy(pl)) this.drops.playerLand(); // packed: the shell hits, then the frame unfolds
        else {
          fx.ring(pl.x, pl.z, 0.6, 7, 0.45, 0xffffff, 1.8); fx.dust(pl.x, pl.z, 22, 0.7, 7); fx.shake(0.7);
          fx.decal(pl.x, pl.z, 2.2);
          this.audio.play('land'); this.audio.play('explode', { size: 1.2, vol: 0.6 });
        }
        if (pl.mech.walker) pl.mech.walker.reset(pl.mech.root);
      }
      // a close look at your own frame unfolding: only here, before control is handed over. Nothing zooms once play begins.
      this.cine.vhMul = pl.y <= 0 && this.drops && this.drops.busy(pl) ? 0.56 : 1;
      if (this.drops && this.introT > 1.15 && input && (input.pressed.size > 0 || input.mPressed[0])) this.drops.skip(); // any key: straight to ready
      if (this.introT > 1.5 && !(this.drops && this.drops.busy(pl)) && (this.flip || px.viewHeight > 19.9 || this.introT > 8)) { // control is handed over only once the view is back at its resting height: nothing zooms during play
        this.state = 'play'; pl.control = true; this.cine.vhMul = 1;
        this.banner(tx(this.mission.goal), 'info', 2.6);
      }
    }
    if (this.state === 'play') this.time += wdt;
    if (this.px.setTimeOfDay) { const m = this.mission, a = m.tod0 ?? ((this.tier || 0) % 4) * 0.12, b = m.tod1 ?? 1; this.px.setTimeOfDay(a + (b - a) * Math.min(1, this.time / (m.todLen || 210)), this.horror); }

    this.world.update(wdt, this.cam, fx, this.level.hot, this);
    this.flowT -= dt;
    if (this.flowT <= 0) { this.flowT = 0.35; this.world.computeFlow(this.flow, pl.x, pl.z); }
    this.refreshTargets();
    pl.update(dt, input, px);

    this._upN = (this._upN || 0) + 1;
    if (this.frames) guard('frames', () => this.frames.tick()); // held frames being made ahead or coming back from the field, a slice per frame (framepool.js)
    // a hostile coming down in a pod is built while the pod is still high, one every few updates, so the landing itself does not hitch
    if (this.drops && this.drops.cfg.prebuild !== false && this._upN - (this._preAt || 0) >= 5) for (const s of this.pending) {
      if (!s.pod || s.pre || s.t > 0.7 || s.t < 0.12 || !ENEMY_DEFS[s.type] || ENEMY_DEFS[s.type].swarm || (this.frames && !this.frames.ready(s.type))) continue;
      try { const e = new Enemy(this, s.type, s.x, s.z, s.opts), r = e.mech ? e.mech.root : e.root; if (r) r.visible = false; s.pre = e; } catch (err) { report('battle:prebuild:' + s.type, err); }
      this._preAt = this._upN; this._builtF = this._upN; break;
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const s = this.pending[i];
      s.t -= wdt;
      if (this.frames && !s.pre) this.frames.hold(s, wdt); // its frame is not ready yet: the arrival waits (before its pod is in sight) rather than build one on the spot
      if (s.t > 0) continue;
      if (!s.pre && this._builtF === this._upN && !(ENEMY_DEFS[s.type] && ENEMY_DEFS[s.type].swarm)) continue; // one frame is built per update: arrivals due together land on successive frames, not in one long hitch
      if (!s.pre && !(ENEMY_DEFS[s.type] && ENEMY_DEFS[s.type].swarm)) this._builtF = this._upN;
      this.pending.splice(i, 1);
      if (ENEMY_DEFS[s.type] && ENEMY_DEFS[s.type].swarm) { const u = this.swarm && this.swarm.make(s.type, s.x, s.z, s.opts); if (u) { if (s.opts && s.opts.called) u.called = s.opts.called; this.enemies.push(u); } if (s.pod && this.drops) this.drops.landed(s, null); continue; } // swarm tier: drawn and steered together (swarm.js)
      if (ENEMY_DEFS[s.type] && ENEMY_DEFS[s.type].vehicle) { if (this.hveh) this.hveh.make(s.type, s.x, s.z, s.opts); continue; } // drives in: built and steered by hvehicles.js
      if (!s.pod && !(s.via && this.drops)) fx.spawnBeam(s.x, s.z, this.horror ? 0xff4030 : 0xffc0d8);
      const e = s.pre || new Enemy(this, s.type, s.x, s.z, s.opts);
      if (s.pre) { s.pre = null; const r = e.mech ? e.mech.root : e.root; if (r) r.visible = true; } // built while its pod was still falling (prebuild)
      if (s.opts && s.opts.called) e.called = s.opts.called; // sent for by a mini-boss: no objective waits for it (miniboss.js)
      this.enemies.push(e);
      if (!s.pod && s.via && this.drops) { try { this.drops.emerge(e, s); } catch (err) { report('battle:emerge', err); } }
      if (s.pod && this.drops) { try { this.drops.landed(s, e); } catch (err) { report('battle:podLanded', err); } } // its pod has just hit: it unfolds where it stands
      if (s.boss) { this.boss = e; this.bosses.push(e); }
    }
    if (this.tactics) guard('tactics', () => this.tactics.update(wdt));
    try { tickStrays(this, wdt); } catch (e) { report('strays', e); /* a stray check must never stop a battle */ }
    // one hostile throwing must not freeze the rest: it is reported and, if it keeps throwing, retired
    for (const e of this.enemies) { try { e.update(wdt); } catch (err) { report('enemy:' + (e.type || '?'), err); if ((e._faults = (e._faults || 0) + 1) > 5) { e.alive = false; try { if (e.mech ? e.mech.root : e.root) (e.mech ? e.mech.root : e.root).visible = false; } catch (e2) { /* gone already */ } } } }
    for (const s of this.structures) s.update(wdt);
    for (const r of this.runners) r.update(wdt);
    this.level.update(wdt, rawDt);
    // The optional systems are guarded one by one: a throw is reported, the rest of the frame still runs, and a system that
    // keeps throwing is switched off for the session with a notice (core/report.js) instead of taking the battle down with it.
    if (this.content) guard('content', () => this.content.update(wdt, rawDt, input));
    if (this.cozy) guard('cozy', () => this.cozy.update(wdt));
    if (this.trunks) guard('trunks', () => this.trunks.update(wdt));
    if (this.parked) guard('parked', () => this.parked.update(wdt));
    if (this.vehFriendly) guard('vehicles-friendly', () => this.vehFriendly.update(wdt, input));
    if (this.swarm) guard('swarm', () => this.swarm.update(wdt));
    if (this.hveh) guard('vehicles-hostile', () => this.hveh.update(wdt));
    if (this.vehMissions) guard('vehicle-missions', () => this.vehMissions.update(wdt));
    if (this.drops) guard('drops', () => this.drops.update(wdt, rawDt));
    if (this.director) guard('director', () => this.director.update(wdt));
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
    this.wrecks.update(dt); if (this.remains) this.remains.update(dt);
    if (this.hpbars) guard('hpbars', () => this.hpbars.update());
    this.zones.update(dt);
    this.structs.update(dt); // ground heights, roofs, zip lines, tram ride, camera
    if (this._biasT > 0 && (this._biasT -= rawDt) <= 0) overlayBias(this.scene); // flat see-through floor layers never fight a solid at their own height: done at load, and this once more a second in for what the opening put down (it used to walk the whole scene every second)
    sigTick(this, dt); // ground telegraphs and the strikes they announce (moves.js)
    fx.update(dt);
    if (this.flip) this._flipUpdate(rawDt);

    // damage numbers (batched per target)
    this.numT -= rawDt;
    if (this.numT <= 0) {
      this.numT = 0.13;
      for (const t of this.enemyTargets) {
        if (t._acc > 0) { this.floatText(t.x + rand(-0.4, 0.4), (t.isBoss ? 5 : 3) + rand(0.5), t.z, this.horror ? String(Math.max(1, Math.round(t._acc))) : (t._crit ? 'Yum! ' : '') + '+' + Math.max(1, Math.round(t._acc / 10)), (t._crit ? 'crit' : 'dmg') + (t._wk ? ' k-' + t._wk : '')); t._acc = 0; t._crit = false; }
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
        if (this.remains && this.state === 'won') this.remains.collect(); // war layer: whoever is still lying out alive is brought in
        this.app.endMission({ win: this.state === 'won', time: this.time, stats: this.stats, hpFrac: pl.hp / pl.maxHp, failText: this.failText });
      }
    }

    // camera
    let tx_ = pl.x + pl.vx * 0.2, tz_ = pl.z + pl.vz * 0.2; // lead the camera into the run
    if (!this.flip) this.px.viewHeight = damp(this.px.viewHeight, 20 * this.cine.vhMul, this.cine.vhMul < 1 || this.state === 'intro' ? 7 : 2.5, rawDt);
    if (pl.alive && pl.control) {
      let ax = (pl.aimPoint.x - pl.x) * 0.24, az = (pl.aimPoint.z - pl.z) * 0.24;
      const al = Math.hypot(ax, az);
      if (al > 5) { ax *= 5 / al; az *= 5 / al; }
      tx_ += ax; tz_ += az;
    }
    if (this.dyingBoss) { tx_ = lerp(tx_, this.dyingBoss.x, 0.6); tz_ = lerp(tz_, this.dyingBoss.z, 0.6); }
    else if (this.state === 'won' && this.remains && this.remains.setPiece && this.flipAt) { tx_ = lerp(tx_, this.flipAt.x, 0.85); tz_ = lerp(tz_, this.flipAt.z, 0.85); } // war layer: stay on what the boss left, and who climbs out of it
    if (this.flip) { tx_ = lerp(pl.x, this.flip.x, 0.5); tz_ = lerp(pl.z, this.flip.z, 0.5); }
    { const cl = this.world.camLimit; if (cl) { tx_ = clamp(tx_, -cl, cl + 6); tz_ = clamp(tz_, -cl, cl + 6); } } // (+6 on the camera's own sides: there the clamp would otherwise slide the player down under the HUD, and the ground beyond is dressed) // the view never runs out past the dressed edge of the level
    this.cam.x = damp(this.cam.x, tx_, 5.5, rawDt); this.cam.z = damp(this.cam.z, tz_, 5.5, rawDt);
    this.cine.camera(rawDt); this.cine.watch(rawDt);
    const sk = this.app.save.settings.shake ?? 1;
    px.target.set(this.cam.x, 1.2, this.cam.z).addScaledVector(px.right, fx.shakeX * sk).addScaledVector(px.up, fx.shakeY * sk);
    const low = pl.hp / pl.maxHp < 0.25 && pl.alive ? 0.12 + Math.sin(this.time * 6) * 0.06 : 0;
    px.fx.hurt = Math.max(low, pl.hurtFlash * 0.45);
    px.fx.flash = Math.max(0, px.fx.flash - rawDt * 2.2);
    if (!this.horror && this.state === 'play' && !this.flip) { this.tabsT = (this.tabsT ?? rand(12, 20)) - rawDt; if (this.tabsT <= 0 && !this.tabsDue) { const L = TABS[Math.min(4, this.tier)]; this.tabsDue = 'Tabs: ' + L[(Math.random() * L.length) | 0]; this.tabsWait = 0; this.tabsCalm = 0; }
      // a line that breaks the dream waits for a quiet moment: nothing hostile within 25 for a second and a half (after 40 s it is said anyway, undimmed)
      if (this.tabsDue) { let near = false; for (const e of this.enemies) if (e.alive && Math.hypot(e.x - pl.x, e.z - pl.z) < 25) { near = true; break; }
        this.tabsWait += rawDt; this.tabsCalm = near ? 0 : this.tabsCalm + rawDt;
        if (this.tabsCalm > 1.5 || this.tabsWait > 40) { const calm = this.tabsCalm > 1.5; this.banner(this.tabsDue, 'good', calm ? 3.4 : 2.4); this.tabsSaid = this.tabsDue; this.tabsDue = null; this.tabsT = rand(24, 38); if (calm) { this.tabsHush = 3.4; if (this.audio._duck) this.audio._duck(0.4, 0.4); } } }
      if (this.tabsHush > 0) { this.tabsHush -= rawDt; if (this.audio.setHush) this.audio.setHush(0.85); } } // the market holds its breath while Tabs says it
    // the other layer leaks through: war under the market before the break, market over the war near the end
    if (this.state === 'play' && !this.flip) {
      const pre = !this.horror && this.tier >= 2 && this.tier <= 4, post = this.horror && this.tier >= 7;
      if (pre || post) {
        this.leakT = (this.leakT ?? rand(8, 14)) - rawDt;
        if (this.leakT <= 0) {
          this.leakT = pre ? rand(17, 26) - this.tier * 3 : rand(18, 30);
          this.leak = pre ? 0.06 + this.tier * 0.025 : 0.18;
          px.applyLook(LOOKS[pre ? 'horror' : 'cozy']); px.fx.glitch = Math.max(px.fx.glitch, pre ? 0.5 : 0.3);
          this.audio.play(pre ? 'rumble' : 'chime', { vol: 0.35 });
        }
      }
      if (this.leak > 0) { this.leak -= rawDt; if (this.leak <= 0) px.applyLook(this.world.look); }
    }
    // the arena's own light: flares with big blasts, and drops when a boss is on the field
    {
      this.lightPulse = Math.max(0, (this.lightPulse || 0) - rawDt * 3.2);
      const bossUp = this.boss && this.boss.alive && this.state === 'play';
      this.dimK = damp(this.dimK ?? 1, (this.cine.dim ?? (bossUp ? 0.72 : 1)) * (this.tabsHush > 0 && this.state === 'play' ? 0.66 : 1), this.cine.dim || this.tabsHush > 0 ? 5 : 1.4, rawDt);
      const L = this.world.lights;
      const dk = this.env.dark ?? 1; // a blackout takes most of the light with it
      L.sun.intensity = L.sun.userData.base * this.dimK * dk * (1 + this.lightPulse * 0.5);
      L.hemi.intensity = L.hemi.userData.base * (0.25 + 0.75 * this.dimK) * (0.3 + 0.7 * dk) * (1 + this.lightPulse * 0.9);
    }
    { // fight clarity: with hostiles close the war layer eases off its vignette, scanlines, grain and colour fringing, and the weather thins
      let near = 0; for (const e of this.enemies) if (e.alive && Math.abs(e.x - pl.x) + Math.abs(e.z - pl.z) < 34) near++;
      this.clarK = damp(this.clarK ?? 0, Math.min(1, near / 5), 1.6, rawDt);
      const L0 = px._look, U = px.finalMat && px.finalMat.uniforms;
      if (L0 && U) { const k = this.horror ? 1 - 0.45 * this.clarK : 1, out = 1 - (this.env.dark ?? 1); // a blackout closes the view in to what is near (events.js lightsout)
        U.vignette.value = (L0.vignette ?? 0.35) * k + 0.8 * out;
        if (this.horror) { U.grain.value = (L0.grain ?? 0) * k; U.aber.value = (L0.aber ?? 0) * (1 - 0.7 * this.clarK); if (!px.noFringe) U.scan.value = (L0.scan ?? 0) * k; } }
      if (this.world.scenery) this.world.scenery.fightK = this.clarK;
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
    if (this.frames) { try { this.frames.dispose(); } catch (e) { report('battle:framesDispose', e); } } // the pool lets go of everything it holds; frames on the field are freed below with their hostiles
    // free everything still in the scene first: the sub-systems below detach their objects without freeing them, and a detached object is missed by the final sweep
    const free = (sc) => sc && sc.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isLight && o.shadow && o.shadow.dispose) o.shadow.dispose(); });
    if (this._flipPre && !this.flip) { const p = this._flipPre; this.flip = { scene: p.sb, world: p.wb, fx: p.fb, mech: p.pm }; } // built for a reveal that never came: freed the same way
    this._flipPre = null;
    free(this.scene); if (this.flip) free(this.flip.scene);
    if (this.decoy) this._endDecoy();
    this.player.dispose();
    for (const e of this.enemies) if (e.dispose) e.dispose();
    for (const s of this.structures) s.dispose();
    this.wrecks.dispose(); if (this.remains) this.remains.dispose(); if (this.hpbars) this.hpbars.dispose();
    for (const r of this.runners) r.dispose();
    if (this.content) this.content.dispose();
    if (this.cozy) this.cozy.dispose();
    if (this.trunks) this.trunks.dispose();
    if (this.parked) this.parked.dispose(); if (this.escortTrain) this.escortTrain.dispose();
    if (this.vehFriendly) this.vehFriendly.dispose();
    if (this.tactics) this.tactics.dispose();
    if (this.swarm) this.swarm.dispose();
    if (this.vehMissions) this.vehMissions.dispose();
    if (this.hveh) this.hveh.dispose();
    if (this.drops) this.drops.dispose();
    if (this.cine) this.cine.dispose();
    this.level.dispose();
    this.zones.dispose();
    if (this.flip) { if (this.flip.fx && this.flip.fx.sp && this.flip.fx.sp.dispose) this.flip.fx.sp.dispose(); this.flip.mech.dispose(); this.flip.world.dispose(); this.flip.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.flip = null; this.alt = null; }
    this.world.dispose();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); if (o.isInstancedMesh) o.dispose(); });
    this.px.fx.hurt = 0; this.px.fx.flash = 0;
    if (this.fx && this.fx.sp && this.fx.sp.dispose) this.fx.sp.dispose();
    if (this.px.clearParallax) this.px.clearParallax();
  }
}
