// @ts-check
// What a level has to offer beyond its main objective: an optional side task, one event part way through, a mechanic of its own,
// machines to use, hazards with rules, neutral actors, a secret room, and spots where the other layer shows through.
// The first play of a mission is fixed; repeat plays reshuffle the choices from a seed that changes each attempt.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder } from '../gfx/build.js';
import { Theme, tx, LOOKS } from '../core/theme.js';
import { rand, clamp } from '../core/util.js';
import { sideReward } from '../data/economy.js';
import { EVENTS, HAZARDS, MECHANICS, prepEvent, dropPreEvent } from './events.js';
import { MACHINES, NEUTRALS } from './machines.js';
import { control } from './control.js';
import { MARK_INK, MARK_LABEL, ink } from './marks.js';
import { PICK_INFO, SECRET } from './pickart.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
// the side objectives' own colour [market, war] (guide-fix): beacon, ring, ★ on the minimap (ui.js reads it); not the goal's gold, a hostile's red or a friend's cyan
export const SIDE_INK = MARK_INK.side; // (marks.js: one meaning per colour)
const sideLabel = (/** @type {any} */ s) => /** @type {[string, string]} */ ([MARK_LABEL.side[0] + ': ' + (s && s.name ? s.name[0] : ''), MARK_LABEL.side[1] + ': ' + String(s && s.name ? s.name[1] : '').toUpperCase()]);
const UNLIT = (color, opacity = 1, add = false) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide, forceSinglePass: true });

// What each mission can draw on. The first entry of each list is what a first play gets.
export const PLAN = {
  m1: { side: ['ingredients', 'course', 'rescue'], events: ['truck', 'parade'], mech: 'sprinklers', machines: ['vending', 'catapult'], hazards: [], neutrals: ['flock'], bleed: 0 },
  m2: { side: ['rescue', 'ingredients', 'landmark'], events: ['flood', 'truck'], mech: 'slick', machines: ['crane', 'repair'], hazards: ['tide'], neutrals: ['flock'], bleed: 0 },
  m3: { side: ['landmark', 'course', 'ingredients'], events: ['lightsout', 'parade'], mech: 'fog', machines: ['turret', 'vending'], hazards: ['tram'], neutrals: ['rival'], bleed: 1 },
  m4: { side: ['course', 'rescue', 'landmark'], events: ['truck', 'derail'], mech: 'trolleys', machines: ['catapult', 'repair'], hazards: ['conveyor'], neutrals: ['flock'], bleed: 2 },
  m5: { side: ['ingredients'], events: ['lightsout'], mech: 'spotlights', machines: ['vending', 'repair'], hazards: [], neutrals: [], bleed: 3 },
  m6: { side: ['ingredients', 'rescue', 'course'], events: ['parade', 'derail'], mech: 'updraft', machines: ['turret', 'crane', 'repair'], hazards: ['conveyor'], neutrals: ['flock', 'rival'], bleed: 1 },
  m7: { side: ['landmark', 'ingredients'], events: ['flood', 'truck'], mech: 'cheer', machines: ['vending', 'turret', 'repair'], hazards: [], neutrals: ['flock'], bleed: 2 },
  m8: { side: ['rescue', 'course', 'ingredients'], events: ['lightsout', 'derail'], mech: 'ovens', machines: ['repair', 'catapult'], hazards: ['vents', 'conveyor'], neutrals: ['rival'], bleed: 2 },
  m9: { side: ['landmark', 'rescue', 'course'], events: ['flood', 'parade', 'truck'], mech: 'lastorders', machines: ['turret', 'crane', 'vending', 'repair'], hazards: ['vents', 'tram'], neutrals: ['flock', 'rival'], bleed: 3 },
  m10: { side: ['ingredients'], events: ['lightsout'], mech: 'wells', machines: ['repair', 'vending'], hazards: [], neutrals: [], bleed: 3 },
};
const attempts = new Map(); // per session fallback if the save cannot hold the count

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------------
// Side objectives
// ---------------------------------------------------------------------
// what is said, once, when a hazard is first in play: [market, war]
const HAZ_SAY = {
  conveyor: ['Mind the moving belts: they carry whatever stands on them.', 'CONVEYORS LIVE // FOOTING MOVES'],
  vents: ['Steam vents ahead: step off when they hiss.', 'PRESSURE VENTS // CLEAR ON THE HISS'],
  tide: ['The tide comes and goes: low ground gets slippery.', 'TIDE CYCLE // LOW GROUND SLICK'],
  tram: ['The tram stops for nobody: mind the line.', 'TRANSIT LINE LIVE // KEEP CLEAR'],
};
export const SIDE = {
  // Three hidden things tucked away around the level.
  ingredients(C) {
    const g = C.g, items = []; let got = 0;
    for (let i = 0; i < 3; i++) {
      const p = C.spot(16 + i * 6, 34 + i * 6, g.player), b = new Builder(C.P);
      const pk = g.zones && g.zones.pick, kind = SECRET[i]; let m; // a spice jar, a garlic bulb, a cheese wedge (war: data drives), from the pick-up pool (pickart.js)
      if (pk) m = pk.get(kind, p.x, 0.5, p.z);
      else {
        if (C.war) { b.cbox(C.P.metalD, 0.5, 0.7, 0.3, 0, 0.8, 0, 0.05); b.gbox(C.P.glow2, 2.6, 0.3, 0.4, 0.06, 0, 0.84, 0.16); }
        else { b.cyl(0xdff4ff, 0.3, 0.3, 0.6, 10, 0, 0.8, 0); b.cyl(C.P.cloth1, 0.32, 0.32, 0.12, 10, 0, 1.14, 0); b.ball([C.P.food1, C.P.food2, C.P.food3][i], 0.2, 0, 0, 0.74, 0); }
        m = b.build(); m.position.set(p.x, 0, p.z); g.scene.add(m);
      }
      items.push({ x: p.x, z: p.z, m, pk, kind, tag: pk && g.zones._tag ? g.zones._tag(p.x, p.z, kind) : null, mk: C.marker(p.x, p.z, 1.1, ink('side'), 0.5), live: true });
    }
    return { reward: 90, pos: items[items.length - 1] || null, name: ['Find three secret ingredients', 'RECOVER 3 DATA SHARDS'],
      text: () => `${got}/3`,
      update(dt) {
        const pl = g.player;
        for (const it of items) { if (!it.live) continue; it.m.rotation.y += dt * 1.6; it.m.position.y = (it.pk ? 0.55 : 0.2) + Math.sin(g.time * 3 + it.x) * 0.12;
          const d = Math.hypot(pl.x - it.x, pl.z - it.z), P = PICK_INFO[it.kind];
          if (pl.alive && d < 2.2) { it.live = false; got++; if (it.pk) { it.pk.put(it.m); g.zones._untag(it.tag); } else g.scene.remove(it.m); g.scene.remove(it.mk); g.audio.play('coin'); g.fx.ring(it.x, it.z, 0.3, 2.4, 0.3, 0xffffff, 2); g.floatText(it.x, 3, it.z, C.tx([`${P ? P.got[0] : 'Secret ingredient'} · ${got}/3`, `SHARD ${got}/3`]), C.war ? 'grim' : 'cozy'); } }
        return got >= 3 ? 'done' : null;
      },
      dispose() { for (const it of items) { if (it.pk) { if (it.live) { it.pk.put(it.m); if (g.zones) g.zones._untag(it.tag); } } else { if (it.m.parent) g.scene.remove(it.m); C.drop(it.m); } if (it.mk.parent) g.scene.remove(it.mk); C.drop(it.mk); } } };
  },
  // A timed run through a line of gates. Touch the first to start the clock.
  course(C) {
    const g = C.g, gates = []; let prev = C.spot(8, 12, g.player), a = C.rng() * TAU;
    for (let i = 0; i < 6; i++) {
      if (i) { let p = null; for (let k = 0; k < 8 && !p; k++) { const aa = a + (C.rng() - 0.5) * 1.6 + (k > 3 ? Math.PI * C.rng() : 0), x = prev.x + Math.sin(aa) * 13, z = prev.z + Math.cos(aa) * 13; if (C.inside(x, z) && C.clearAt(x, z)) { p = { x, z }; a = aa; } } prev = p || C.spot(10, 14, prev); }
      const grp = new THREE.Group(), col = C.war ? 0x49ff8a : 0xff8ab0;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.1, 6, 24), UNLIT(col, 0.85)); ring.position.y = 2; grp.add(ring);
      const fl = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.9, 24).rotateX(-H), UNLIT(col, 0.6)); fl.position.y = 0.06; grp.add(fl);
      grp.traverse((o) => o.layers.set(1)); grp.position.set(prev.x, 0, prev.z); grp.visible = i === 0; g.scene.add(grp);
      gates.push({ x: prev.x, z: prev.z, grp, ring });
    }
    let i = 0, t = 0, tries = 3, best = null;
    return { reward: 80, pos: gates[gates.length - 1] || null, name: ['Beat the dash course', 'RUN THE DASH COURSE'],
      text: () => (i === 0 ? C.tx(['touch the first hoop', 'ENTER FIRST GATE']) : `${i}/${gates.length}  ${t.toFixed(1)}s`),
      update(dt) {
        const pl = g.player, gt = gates[i]; if (!gt) return 'done';
        gt.ring.rotation.y += dt * 2;
        if (i > 0) { t -= dt; if (t <= 0) { tries--; for (const q of gates) q.grp.visible = false; i = 0; if (tries <= 0) return 'fail'; gates[0].grp.visible = true; g.banner([`Too slow! ${tries} tries left`, `COURSE FAILED // ${tries} ATTEMPTS LEFT`], 'warn', 1.4); return null; } }
        if (pl.alive && Math.hypot(pl.x - gt.x, pl.z - gt.z) < 2.3) {
          gt.grp.visible = false; g.audio.play('coin'); g.fx.ring(gt.x, gt.z, 0.4, 3, 0.25, 0xffffff, 2); pl.energy = Math.min(pl.maxEnergy || 999, pl.energy + 18);
          i++; t = 3.6; if (gates[i]) gates[i].grp.visible = true; else return 'done';
        }
        return null;
      },
      dispose() { for (const q of gates) { g.scene.remove(q.grp); C.drop(q.grp); } } };
  },
  // A vendor is cornered. Clear the hostiles off and walk up to them.
  rescue(C) {
    const g = C.g, p = C.spot(20, 34, g.player), b = new Builder(C.P);
    if (C.war) { b.cbox(C.P.metalD, 0.8, 1.0, 0.7, 0, 0.7, 0, 0.08); b.cbox(C.P.metal, 0.5, 0.4, 0.5, 0, 1.4, 0, 0.06); b.gbox(0x2ee6ff, 2.4, 0.3, 0.1, 0.05, 0, 1.44, 0.27); }
    else { b.ball(0xf2d6a0, 0.5, 1, 0, 0.56, 0, 1, 1.1, 0.9); b.ball(0xf2d6a0, 0.38, 1, 0, 1.24, 0.05); b.box(C.P.cloth1, 0.66, 0.4, 0.08, 0, 0.6, 0.42); b.cyl(0xfffbe8, 0.24, 0.28, 0.3, 8, 0, 1.72, 0); b.ball(0xfffbe8, 0.3, 0, 0, 1.9, 0, 1, 0.7, 1); for (const s of [1, -1]) b.box(0x2a2224, 0.06, 0.08, 0.04, s * 0.13, 1.28, 0.4); }
    const m = b.build(); m.position.set(p.x, 0, p.z); g.scene.add(m);
    const mk = C.marker(p.x, p.z, 3, ink('side'), 0.5);
    let hp = 100, started = false, sos = 0;
    return { reward: 100, name: ['Rescue the cornered vendor', 'EXTRACT THE STRANDED TECH'], pos: p,
      text: () => Math.round(hp) + '%',
      update(dt) {
        const pl = g.player, d = Math.hypot(pl.x - p.x, pl.z - p.z);
        if (!started && d < 30) { started = true; g.spawnGroup([['grunt', 2], ['swarm', 3]], { near: { x: p.x, z: p.z, radius: 2 }, delay: 0.6 }); }
        const foes = C.foes(p.x, p.z, 7); m.position.y = foes ? Math.abs(Math.sin(g.time * 14)) * 0.12 : 0; m.rotation.y = Math.atan2(pl.x - p.x, pl.z - p.z);
        if (foes) { hp -= foes * 2.2 * dt; sos -= dt; if (sos <= 0) { sos = 4; g.floatText(p.x, 3.2, p.z, C.tx(['Help!', 'REQUEST EXTRACTION']), 'warn'); } }
        if (hp <= 0) { g.fx.dust(p.x, p.z, 10, 0.5, 3); return 'fail'; }
        if (started && !foes && pl.alive && d < 3) { if (!C.war && g.fx._hearts) g.fx._hearts(p.x, 3, p.z, 6); pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.12); g.zones.orb(p.x + 1.5, p.z, 'mend'); return 'done'; }
        return null;
      },
      dispose() { g.scene.remove(m); g.scene.remove(mk); C.drop(m); C.drop(mk); } };
  },
  // A landmark the hostiles keep going for. It has to be standing when the mission ends.
  landmark(C) {
    const g = C.g, p = C.spot(14, 24, g.player), b = new Builder(C.P);
    b.cyl(C.war ? C.P.metalD : C.P.stoneD, 1.5, 1.7, 0.5, 10, 0, 0.25, 0);
    if (C.war) { b.cyl(C.P.metal, 0.5, 0.7, 3.4, 8, 0, 2.2, 0); b.gball(0x2ee6ff, 2.6, 0.6, 1, 0, 4.4, 0); for (let i = 0; i < 3; i++) b.box(C.P.metalD, 0.14, 2.6, 0.14, Math.cos(i * 2.1) * 1.1, 1.6, Math.sin(i * 2.1) * 1.1, 0, 0, 0.2); }
    else { b.cyl(0xfff2c8, 0.9, 1.1, 1.0, 12, 0, 1.0, 0); b.cyl(0xffffff, 0.7, 0.9, 0.9, 12, 0, 1.95, 0); b.cyl(0xfff2c8, 0.5, 0.7, 0.8, 12, 0, 2.8, 0); b.ball(C.P.food1, 0.4, 1, 0, 3.5, 0); for (let i = 0; i < 6; i++) b.ball(0xff8ab0, 0.14, 0, Math.cos(i * 1.05) * 0.96, 1.5, Math.sin(i * 1.05) * 0.96); }
    const m = b.build(); m.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; }); m.position.set(p.x, 0, p.z); g.scene.add(m);
    const ob = C.W.addObstacle({ x: p.x, z: p.z, hx: 1.4, hz: 1.4, h: 3.4, alive: true, nobreak: true }); // (it falls when its own hull runs out, below: not to a stray shot at the scenery)
    const mk = C.marker(p.x, p.z, 5.5, ink('side'), 0.35);
    const A = { x: p.x, z: p.z, y: 0, radius: 1.7, team: 0, alive: true, static: true, maxHp: 700, hp: 700, isLandmark: true, knock() {}, takeDamage(d) { if (!this.alive) return 0; this.hp -= d; hitT = 0.2; if (this.hp <= 0) this.alive = false; return d; } };
    let hitT = 0, raid = 18, warnT = 0, pickT = 6, flowT = 0;
    // hostiles sent after it walk their own route to it and shoot it; the rest of the wave still wants the player
    if (C.W.makeFlow && C.W.computeFlow) { try { A.flow = C.W.makeFlow(); C.W.computeFlow(A.flow, p.x, p.z + 2.8); } catch (e) { A.flow = null; } }
    const raiders = () => { let n = 0; for (const e of g.enemies) if (e.alive && e.goal === A) n++; return n; };
    const send = (max) => { let n = raiders(); if (n >= max) return; const c = g.enemies.filter((e) => e.alive && !e.goal && !e.isBoss && !e.static && e.def && !e.def.fly && !e.def.holo && e.state !== 'drop').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); for (const e of c) { if (n >= max || Math.hypot(e.x - p.x, e.z - p.z) > 70) break; e.goal = A; n++; } };
    return { reward: 120, raiders, name: ['Keep the Showpiece Cake standing', 'KEEP THE UPLINK MAST STANDING'], atWin: true, actor: A, pos: p,
      text: () => Math.round((A.hp / A.maxHp) * 100) + '%',
      update(dt) {
        if (!A.alive) { for (const e of g.enemies) if (e.goal === A) e.goal = null; g.scene.remove(m); C.W.removeObstacle && C.W.removeObstacle(ob); g.explode(p.x, p.z, 4, 0, 1, { color: 0xffffff }); return 'fail'; }
        pickT -= dt; if (pickT <= 0 && g.state === 'play') { pickT = 2.5; send(3); }
        flowT -= dt; if (A.flow && flowT <= 0) { flowT = 3; try { C.W.computeFlow(A.flow, p.x, p.z + 2.8); } catch (e) { report('content:flow', e); /* keep the old route */ } }
        const foes = C.foes(p.x, p.z, 5.5); if (foes) { A.takeDamage(foes * 3 * dt); /* crowding it still wears it down a little; most of the harm is now aimed fire */ if (Math.random() < dt * 8) g.fx.sparks(p.x + rand(-1, 1), rand(1, 3), p.z + rand(-1, 1), 2, C.war ? 0x2ee6ff : 0xffd84a, 5); }
        hitT -= dt; m.position.x = p.x + (hitT > 0 ? rand(-0.05, 0.05) : 0);
        warnT -= dt; if (foes && warnT <= 0) { warnT = 7; g.banner(['The showpiece is being nibbled!', 'UPLINK MAST UNDER ATTACK'], 'warn', 1.4); }
        raid -= dt;
        if (raid <= 0 && g.state === 'play') {
          raid = 26;
          if (raiders() < 3 && (!g.director || g.director.load() < g.director.frameCap)) {
            g.spawnGroup([['grunt', 2]], { near: { x: p.x, z: p.z, radius: 4 }, delay: 1.4 });
            pickT = 2.2;
          }
        }
        return null;
      },
      dispose() { if (m.parent) g.scene.remove(m); g.scene.remove(mk); C.drop(m); C.drop(mk); } };
  },
  // The building at the far edge of a land or cliff level (structures.js _borderBuilding): go in and open the strongbox in the back room.
  // It is always there, on top of the mission's own side objective, and pays through the same path (finishSide).
  annex(C) {
    const g = C.g, B = g.structs && g.structs.border; if (!B) return null;
    B.annexDone = true; // what is inside is this objective's to give (not skyline.js enterAnnex)
    const x = B.x - B.hx * 0.5, z = B.z - B.hz * 0.35, b = new Builder(C.P);
    if (C.war) { b.cbox(C.P.metalD, 1.5, 0.8, 0.9, 0, 0.4, 0, 0.06); b.cbox(C.P.metal, 1.56, 0.2, 0.96, 0, 0.9, 0, 0.05); b.gbox(0x2ee6ff, 2.6, 1.1, 0.12, 0.06, 0, 0.56, 0.47); b.gball(0x2ee6ff, 2.8, 0.16, 0, 0, 1.25, 0); }
    else { b.cbox(0x3f8f7a, 1.5, 0.8, 0.9, 0, 0.4, 0, 0.08); b.cbox(0xffd84a, 1.56, 0.24, 0.96, 0, 0.9, 0, 0.1); b.box(0xffd84a, 0.24, 0.36, 0.1, 0, 0.56, 0.47); b.cyl(0xfffbe8, 0.3, 0.3, 0.05, 10, 0, 1.06, 0); b.ball(0xff8ab0, 0.2, 0, 0, 1.24, 0); }
    const m = b.build(undefined, { shadow: false }); m.position.set(x, 0, z); g.scene.add(m);
    let got = false, near = false;
    return { reward: 70, pos: { x: B.x, z: B.z }, name: [`Find the strongbox in the ${B.name}`, `SEARCH THE ${B.name}`], building: B,
      say: (n) => [`Tabs: "Somebody laid this by for a traveller. Today that is you." +${n} coins`, `T.A.B.S.: CACHE LOGGED // LEFT FOR A CREW THAT NEVER CAME BACK // +${n}`],
      text: () => C.tx(near ? ['it is in the back room', 'CACHE INSIDE'] : ['at the far edge of town', 'FAR EDGE']),
      update(dt) {
        const pl = g.player; near = Math.abs(pl.x - B.x) < B.hx + 6 && Math.abs(pl.z - B.z) < B.hz + 6;
        if (!got && pl.alive && Math.abs(pl.x - B.x) < B.hx && Math.abs(pl.z - B.z) < B.hz && Math.hypot(pl.x - x, pl.z - z) < 2.4) {
          got = true; g.scene.remove(m); g.audio.play('chime'); g.fx.ring(x, z, 0.4, 4, 0.4, C.war ? 0x2ee6ff : 0xffd84a, 2.2); if (!C.war && g.fx._confetti) g.fx._confetti(x, 2.2, z, 24, 8);
          try { g.zones.orb(x + 1.4, z + 1.2, 'mend'); for (let i = 0; i < 3; i++) g.pickups.drop(x + 1.2 + i * 0.9, z - 0.6 + (i % 2) * 0.9, 40 + (g.tier || 0) * 6); } catch (e) { report('content:box', e); /* the box is optional */ }
          return 'done';
        }
        return null;
      },
      dispose() { if (m.parent) g.scene.remove(m); C.drop(m); } };
  },
};

// ---------------------------------------------------------------------
export class Content {
  constructor(game) {
    const g = (this.g = game), W = (this.W = game.world); this.war = game.horror; this.P = W.pal;
    const id = game.mission.id, save = game.app.save;
    const bare = !!game.mission.bare; // the test range: no side objective, event, machines, hazards or neutrals, and no play counted
    save.plays = save.plays || {}; const n = bare ? 1 : (save.plays[id] = (save.plays[id] || attempts.get(id) || 0) + 1); if (!bare) attempts.set(id, n);
    this.attempt = n; this.first = n <= 1;
    this.rng = mulberry((game.mission.seed || 1) * 7919 + n * 104729);
    this.plan = bare ? { side: [], events: [], machines: [], hazards: [], neutrals: [] } : PLAN[id] || PLAN.m1;
    this.side = null; this.sideState = null; this.event = null; this.eventAt = 0; this.eventDone = false; /** @type {any} */ this._preEvent = null;
    this.mech = null; this.hazards = []; this.machines = []; this.neutrals = []; this.bleeds = []; this.secret = null;
    this.meshes = []; this.tags = []; this.notes = {}; this.sideText = ''; this.promptText = ''; this.stage = 0; this.tipT = 3.5;
  }
  addLabel(x, z, r, y, label, col) {
    const L = this.g.markLabels || (this.g.markLabels = []);
    const t = { x, z, r, y, label, css: '#' + col.toString(16).padStart(6, '0'), live: true };
    L.push(t); this.tags.push(t); return t;
  }
  pick(list) { return !list || !list.length ? null : this.first ? list[0] : list[(this.rng() * list.length) | 0]; }
  tx(pair) { return tx(pair); }
  say(pair) { const pl = this.g.player; this.g.floatText(pl.x, 3.8, pl.z, tx(pair), this.war ? 'grim' : 'cozy'); }
  note(k) { this.notes[k] = true; }
  unlit(c, o, add) { return UNLIT(c, o, add); }
  drop(m) { m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose && o.material.isMeshBasicMaterial) o.material.dispose(); }); }
  marker(x, z, r, color, op = 0.5) { const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.16, r, 36).rotateX(-H), UNLIT(color, op)); m.position.set(x, 0.06, z); m.layers.set(1); this.g.scene.add(m); this.meshes.push(m); return m; }
  bounds() { const b = this.W.shape && this.W.shape.bounds; if (b) { const x0 = b.x0 ?? b.minX ?? -this.W.half, x1 = b.x1 ?? b.maxX ?? this.W.half, z0 = b.z0 ?? b.minZ ?? -this.W.half, z1 = b.z1 ?? b.maxZ ?? this.W.half; return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 }; } const h = this.W.half || 58; return { cx: 0, cz: 0, hx: h, hz: h }; }
  inside(x, z) { if (this.W.inside) return !!this.W.inside(x, z); const h = (this.W.half || 58) - 2.5; return Math.abs(x) < h && Math.abs(z) < h; }
  clearAt(x, z, r = 1.6) { for (const o of this.W.obstacles) if (o.alive && Math.abs(o.x - x) < o.hx + r && Math.abs(o.z - z) < o.hz + r) return false; return true; }
  district(x, z) { if (this.W.districtAt) { const d = this.W.districtAt(x, z); if (d) return d; } return null; }
  // a clear spot between min and max from a point, away from the boss ring and from anything already placed
  spot(min, max, from) {
    const g = this.g, W = this.W, t = g.obj && g.obj.type, bossy = t === 'giraffe' || t === 'overmind', c = W.center || [0, 0];
    this.taken = this.taken || [];
    // a side objective is set down out in the far quarters, not beside the drop point (setSide lists them, furthest first)
    if (this._anchors && this._anchors.length && from === g.player) { const A = this._anchors.shift(); from = { x: A.x, z: A.z }; min = 2; max = Math.max(9, A.r * 0.7); }
    let best = null;
    for (let k = 0; k < 14; k++) {
      let p = null;
      if (W.randomSpot && k < 6) { try { p = W.randomSpot({ minDist: min, from }); } catch (e) { p = null; } if (p && Math.hypot(p.x - from.x, p.z - from.z) > max * 1.6) p = null; }
      if (!p) { const a = this.rng() * TAU, r = min + this.rng() * (max - min); p = W.freePoint(from.x + Math.sin(a) * r * 0.2, from.z + Math.cos(a) * r * 0.2, min * 0.8, max); }
      if (!p || !this.inside(p.x, p.z)) continue;
      best = best || p;
      if (bossy && Math.hypot(p.x, p.z) < 19) continue;
      if (Math.hypot(p.x - c[0], p.z - c[1]) < 6 && (t === 'deliver' || t === 'defend')) continue;
      if (this.taken.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 7)) continue;
      best = p; break;
    }
    best = best || { x: from.x + min, z: from.z };
    // every point is moved to open ground nothing else has claimed, and claimed in turn
    if (W.plan) best = W.plan.place('OBJ', best.x, best.z, 1.7, { tag: 'content', maxD: 46 });
    this.taken.push(best); this.sidePts = this.taken; return { x: best.x, z: best.z };
  }
  // the sealed room needs a square of its own, with open ground in front of the cracked wall
  _secretSpot() {
    const g = this.g, PL = this.W.plan; let far = null;
    if (PL) { for (let t = 0; t < 30 && !far; t++) { const q = PL.findSpot({ hx: 3.7, hz: 3.7, pad: 1.8, plaza: t < 16, edge: 3.5, near: g.player, minD: 20, maxD: 60 + t * 5, tries: 60 }); if (q && PL.free({ x: q.x, z: q.z + 6.2, r: 1.8 }, 0, { mask: 2 | 4 | 32 })) far = q; } }
    if (!far) far = this.spot(30, 52, g.player);
    if (PL) PL.claim('BIG', { x: far.x, z: far.z, hx: 3.4, hz: 3.4 }, 0.6, 'secret room');
    return far;
  }
  foes(x, z, r) { let n = 0; for (const e of this.g.enemies) if (e.alive && !e.rival && Math.hypot(e.x - x, e.z - z) < r) n++; return n; }
  hurt(t, d, x, z) { if (t === this.g.player) t.takeDamage(d, { x, z }); else if (t.takeDamage) { const got = t.takeDamage(d, { x, z, kind: 'crush' }); if (got > 0) t._acc = (t._acc || 0) + got; } }
  shove(t, vx, vz) { if (t === this.g.player) this.carry(t, vx * 0.12, vz * 0.12); else if (t.knock) t.knock(vx, vz); }
  // move something a little, unless that would put it through a wall or off the level
  carry(t, dx, dz) { const nx = t.x + dx, nz = t.z + dz; if (!this.inside(nx, nz)) return; const d = Math.hypot(dx, dz) || 1; if (this.W.rayHit && this.W.rayHit(t.x, t.z, dx / d, dz / d, d + (t.radius || 1)) < d + (t.radius || 1)) return; t.x = nx; t.z = nz; }
  wreck(x, z, r, dmg) { const g = this.g; if (g.wreckArea) { g.wreckArea(x, z, r, dmg); return; } for (const o of this.W.obstacles) if (o.alive && o.hp !== undefined && o.hp < 1e8 && !o.trigger && Math.abs(o.x - x) < o.hx + r && Math.abs(o.z - z) < o.hz + r) g.damageObstacle(o, dmg); }

  // ------------------------------------------------------------------
  setup() {
    const g = this.g, pl = this.plan, type = g.obj.type;
    const safe = (f) => { try { return f(); } catch (e) { report('content:setup', e); return null; } };
    // one mechanic of the mission's own
    this.mech = safe(() => MECHANICS[pl.mech] && MECHANICS[pl.mech](this));
    // hazards and machines: a first play gets the listed ones, repeats shuffle which and where
    for (const h of pl.hazards) if (this.first || this.rng() < 0.75) { const n0 = (this.taken || []).length, o = safe(() => HAZARDS[h](this)); if (o) { o._id = h; const q = (this.taken || [])[n0]; if (q) o._at = { x: q.x, z: q.z }; o._sayAt = 6 + this.hazards.length * 5; this.hazards.push(o); } } // each is announced once, with a marker over it (update)
    const ms = this.first ? pl.machines.slice(0, 2) : [...pl.machines].sort(() => this.rng() - 0.5).slice(0, 2);
    for (const k of ms) safe(() => { const p = this.spot(11, 28, g.player); const m = MACHINES[k](this, p); m.id = k; m.ring = this.marker(p.x, p.z, m.r ? 2.2 : 2.6, this.war ? 0x2ee6ff : 0xffffff, 0.35); this.sign(p.x, p.z, k); this.machines.push(m); });
    for (const k of pl.neutrals) if (this.first ? k !== 'rival' || g.tier >= 2 : this.rng() < 0.7) { const o = safe(() => NEUTRALS[k](this)); if (o) { o.id = k; this.neutrals.push(o); } }
    // side objective
    const sk = this.pick(pl.side);
    if (sk) this.setSide(sk);
    // the building at the far edge is a second, standing side objective on every land and cliff level (SIDE.annex)
    if (!g.mission.bare) safe(() => { this.extra = SIDE.annex(this); if (this.extra) { this.extra.id = 'annex'; this.extraState = null; const B = this.extra.building; if (g.level && g.level.beacon) { try { this.extraBeacon = g.level.beacon(B.x, B.z + B.hz + 3, this.war ? SIDE_INK[1] : SIDE_INK[0], 2.6); this.extraBeacon.label = sideLabel(this.extra); } catch (e) { this.extraBeacon = null; } } } });
    // event: once, part way through (pre-built behind the loading screen so mid-mission arrival never stalls a frame)
    this.eventKind = this.pick(pl.events); this.eventAt = type === 'giraffe' || type === 'overmind' ? 40 : 24 + this.rng() * 14;
    if (this.eventKind) safe(() => prepEvent(this, this.eventKind));
    safe(() => this.buildSecret());
    safe(() => this.buildBleeds(pl.bleed));
    safe(() => this.chasePath());
  }
  setSide(k) {
    const g = this.g, pl = g.player;
    if (this.side && this.side.dispose) this.side.dispose(); this.side = null; this.sideState = null; this._dropSideBeacon();
    const type = g.obj && g.obj.type, far = (this.W.districts || []).filter((d) => d.id > 0 && Math.hypot(d.x - pl.x, d.z - pl.z) > 34).map((d) => ({ x: d.x, z: d.z, r: d.r, dd: Math.hypot(d.x - pl.x, d.z - pl.z) })).sort((a, b) => b.dd - a.dd);
    this._anchors = type === 'giraffe' || type === 'overmind' ? null : far.slice(0, 3);
    try { this.side = SIDE[k](this); this.side.id = k; } catch (e) { report('content:side', e); }
    this._anchors = null;
    // a beacon stands over it until the player first gets there
    const q = this.sidePos(); if (q && g.level && g.level.beacon) { try { this.sideBeacon = g.level.beacon(q.x, q.z, this.war ? SIDE_INK[1] : SIDE_INK[0], 3.2); this.sideBeacon.label = sideLabel(this.side); this.sideBeaconAt = { x: q.x, z: q.z }; } catch (e) { this.sideBeacon = null; } }
  }
  _dropSideBeacon() { if (this.sideBeacon && this.g.level && this.g.level.dropBeacon) { try { this.g.level.dropBeacon(this.sideBeacon); } catch (e) { report('content:sideBeacon', e); /* gone */ } } this.sideBeacon = null; }
  // Where things are, for the compass and the minimap:
  //   sidePos() -> { x, z, name, state } or null;  points() -> [{ kind: 'side' | 'machine' | 'hazard', id, x, z, done, label }]
  sidePos() { const s = this.side, p = s && (typeof s.pos === 'function' ? s.pos() : s.pos); return p && typeof p.x === 'number' ? { x: p.x, z: p.z, name: s.name, state: this.sideState || null } : null; }
  points() {
    const out = [], q = this.sidePos(); if (q) out.push({ kind: 'side', id: this.side.id, x: q.x, z: q.z, done: !!this.sideState, label: q.name });
    if (this.extra) out.push({ kind: 'side', id: 'annex', x: this.extra.pos.x, z: this.extra.pos.z, done: !!this.extraState, label: this.extra.name });
    for (const m of this.machines) if (typeof m.x === 'number' && !(m.gone && m.gone())) out.push({ kind: 'machine', id: m.id, x: m.x, z: m.z, done: !m.ready(), label: m.label });
    for (const h of this.hazards) if (h._at) out.push({ kind: 'hazard', id: h._id, x: h._at.x, z: h._at.z, done: false, label: h.name || HAZ_SAY[h._id] });
    return out;
  }
  // a tall lit sign beside a machine, in the colour of what it does: they could not be told from props (and not seen at all in the war layer)
  sign(x, z, kind) {
    const col = { turret: 0xff7a3a, catapult: 0xb07aff, crane: 0xffd84a, vending: 0x6ae08a, repair: 0x4ad8ff }[kind] || 0xffffff, b = new Builder(this.P), w = this.war;
    b.cyl(w ? this.P.metalD : this.P.woodD, 0.09, 0.12, 4.4, 6, 0, 2.2, 0); b.cbox(w ? this.P.metal : 0xfaf3e4, 1.7, 1.2, 0.16, 0, 4.7, 0, 0.05); b.gbox(col, w ? 2.6 : 1.5, 1.4, 0.9, 0.2, 0, 4.7, 0);
    if (kind === 'repair') { b.gbox(0xffffff, 2, 0.9, 0.24, 0.24, 0, 4.7, 0); b.gbox(0xffffff, 2, 0.24, 0.66, 0.24, 0, 4.7, 0); } else if (kind === 'turret') b.gbox(0xffffff, 2, 0.5, 0.5, 0.24, 0, 4.7, 0, 0, 0, 0.785); else if (kind === 'vending') b.gcyl(0xffffff, 2, 0.26, 0.26, 0.24, 10, 0, 4.7, 0, Math.PI / 2, 0, 0); else if (kind === 'crane') b.gbox(0xffffff, 2, 0.16, 0.7, 0.24, 0, 4.7, 0); else b.gbox(0xffffff, 2, 0.7, 0.16, 0.24, 0, 4.7, 0, 0, 0, 0.5);
    b.gball(col, w ? 2.8 : 1.8, 0.2, 0, 0, 5.6, 0);
    const m = b.build(undefined, { shadow: false }); m.position.set(x + 1.9, 0, z - 1.9); m.rotation.y = Math.PI / 4; this.g.scene.add(m); this.meshes.push(m); return m;
  }
  // for tests and the tuning console: force('event'|'side'|'machine'|'hazard'|'neutral'|'mech', id)
  force(kind, id) {
    const g = this.g;
    if (kind === 'event') { if (this.event && this.event.dispose) this.event.dispose(); if (this._preEvent && this._preEvent.kind !== id) dropPreEvent(this); this.event = EVENTS[id](this); this.eventDone = true; return this.event; }
    if (kind === 'side') { this.setSide(id); return this.side; }
    if (kind === 'machine') { const p = this.spot(4, 8, g.player); const m = MACHINES[id](this, p); m.id = id; m.ring = this.marker(p.x, p.z, 2.6, 0xffffff, 0.35); this.machines.push(m); return m; }
    if (kind === 'hazard') { const o = HAZARDS[id](this); if (o) this.hazards.push(o); return o; }
    if (kind === 'neutral') { const o = NEUTRALS[id](this); o.id = id; this.neutrals.push(o); return o; }
    if (kind === 'mech') { if (this.mech && this.mech.dispose) this.mech.dispose(); this.mech = MECHANICS[id](this); return this.mech; }
    if (kind === 'secret') { this.buildSecret(this.spot(5, 9, g.player)); return this.secret; }
    if (kind === 'bleed') { this.buildBleeds(1, this.spot(4, 7, g.player)); return this.bleeds; }
    return null;
  }

  // A sealed room with a cracked wall. Break in for the cache; the first time, something rare is inside.
  buildSecret(at) {
    const g = this.g, W = this.W, P = this.P, war = this.war, far = at || this._secretSpot(), x = far.x, z = far.z;
    const walls = [[x, z - 2.6, 3.0, 0.4], [x - 2.6, z, 0.4, 3.0], [x + 2.6, z, 0.4, 3.0]];
    const grp = new THREE.Group();
    for (const w of walls) { const b = new Builder(P); b.cbox(war ? P.metalD : P.stoneD, w[2] * 2, 2.6, w[3] * 2, 0, 1.3, 0, 0.06); b.box(war ? P.metal : P.stone || P.stoneD, w[2] * 2 + 0.1, 0.24, w[3] * 2 + 0.1, 0, 2.6, 0); const m = b.build(); m.position.set(w[0], 0, w[1]); m.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; }); grp.add(m); W.addObstacle({ x: w[0], z: w[1], hx: w[2], hz: w[3], h: 2.6, alive: true, sturdy: true }); }
    const fb = new Builder(P); fb.cbox(war ? 0x4a4f58 : 0xd8c8a8, 5.6, 2.5, 0.7, 0, 1.25, 0, 0.06);
    for (let i = 0; i < 5; i++) fb.box(0x1a1614, 0.07, rand(0.6, 1.4), 0.72, rand(-2, 2), rand(0.8, 1.9), 0, 0, 0, rand(-0.6, 0.6)); // cracks give it away
    const fm = fb.build(); fm.position.set(x, 0, z + 2.6); grp.add(fm);
    const front = W.addObstacle({ x, z: z + 2.6, hx: 2.8, hz: 0.38, h: 2.5, alive: true, hp: 160, kind: 'secretwall', mesh: null, colors: [0xd8c8a8, 0x8a7a66] });
    const cb = new Builder(P);
    if (war) { cb.cbox(P.metalD, 1.6, 0.9, 1.0, 0, 0.45, 0, 0.08); cb.gbox(0xb07aff, 2.6, 1.2, 0.14, 0.06, 0, 0.6, 0.52); cb.gball(0xb07aff, 2.8, 0.2, 0, 0, 1.3, 0); }
    else { cb.cbox(P.wood, 1.6, 0.8, 1.0, 0, 0.4, 0, 0.1); cb.cbox(0xffd84a, 1.66, 0.3, 1.06, 0, 0.9, 0, 0.12); cb.box(0xffd84a, 0.26, 0.4, 0.1, 0, 0.6, 0.52); cb.ball(0xff8ab0, 0.2, 0, 0, 1.3, 0); }
    const chest = cb.build(); chest.position.set(x, 0, z); grp.add(chest);
    g.scene.add(grp);
    this.secret = { x, z, front, fm, chest, grp, open: false, taken: false };
  }
  updateSecret(dt) {
    const s = this.secret, g = this.g; if (!s || s.taken) return;
    if (!s.open && (!s.front.alive || s.front.hp <= 0)) {
      s.open = true; s.front.alive = false; if (this.W.navDirty) this.W.navDirty(s.front); else if (this.W.rebuildNav) this.W.rebuildNav(); s.grp.remove(s.fm);
      g.fx.dust(s.x, s.z + 2.6, 16, 0.7, 5); g.fx.shake(0.3); g.audio.play('explode', { size: 0.9, vol: 0.5 });
      g.banner(['A hidden pantry!', 'SEALED CACHE BREACHED'], 'good', 2);
    }
    if (s.open) {
      s.chest.rotation.y += dt * 0.8;
      const pl = g.player;
      if (pl.alive && Math.hypot(pl.x - s.x, pl.z - s.z) < 2.6) {
        s.taken = true; s.grp.remove(s.chest); g.dropScrap(s.x, s.z, 70); g.zones.orb(s.x + 1.2, s.z, 'mend'); g.zones.orb(s.x - 1.2, s.z, 'rapid'); g.audio.play('buy');
        if (!this.war && g.fx._confetti) g.fx._confetti(s.x, 2.4, s.z, 40, 10); g.fx.ring(s.x, s.z, 0.5, 6, 0.5, this.war ? 0xb07aff : 0xffd84a, 2.4);
        const save = g.app.save, id = g.mission.id; save.secrets = save.secrets || {};
        if (!save.secrets[id]) {
          save.secrets[id] = true;
          const rare = ['pt_crumb', 'pt_leaf', 'pt_plate', 'pt_wood', 'pt_worn'].find((q) => save.owned && !save.owned.includes(q));
          if (rare && save.owned) { save.owned.push(rare); g.banner(['A rare coat was inside! Check the Style tab.', 'RARE COATING RECOVERED // SEE STYLE'], 'good', 3); this.notes.coat = rare; }
          else { g.stats.scrap += 150; g.banner(['A fat purse was inside! +150', 'HIGH-VALUE SALVAGE +150'], 'good', 2.6); }
          if (g.app.saveNow) g.app.saveNow();
        } else g.floatText(s.x, 3.4, s.z, tx(['Pantry raided again!', 'CACHE RECOVERED']), this.war ? 'grim' : 'cozy');
        this.notes.secret = true;
      }
    }
  }

  // Places where the other layer shows through. Stand in one and the rules of that layer apply to you.
  buildBleeds(n, at) {
    const g = this.g;
    for (let i = 0; i < n; i++) {
      const p = at || this.spot(12, 34, g.player), col = this.war ? 0xffc870 : 0xe87438;
      const gy = g.levelAt ? g.levelAt(p.x, p.z) : 0;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(4, 28).rotateX(-H), UNLIT(col, 0.12, true)); disc.position.set(p.x, gy + 0.065, p.z); disc.layers.set(1); g.scene.add(disc);
      const ring = this.marker(p.x, p.z, 4, col, 0.55); ring.position.y = gy + 0.06;
      const pb = new Builder(this.P), sb = new Builder(this.P);
      let sx = 0, sz = 0;
      if (this.war) {
        sx = 0.2; sz = -0.15;
        for (let k = 0; k < 5; k++) { const a = k * 1.256 + 0.3, d = 0.55 + (k % 2) * 0.45; pb.cbox(k % 2 ? 0xfff2d8 : 0xe89a72, 0.85, 0.08, 0.85, Math.cos(a) * d, 0.04, Math.sin(a) * d, 0.02, 0, a * 0.5, 0); }
        sb.cyl(0x7a5234, 0.08, 0.1, 0.68, 6, -0.65, 0.36, 0.3);
        sb.cyl(0xfff6dc, 0.46, 0.42, 0.08, 12, -0.65, 0.72, 0.3);
        sb.cyl(0xd8442f, 0.1, 0.08, 0.14, 8, -0.62, 0.82, 0.33);
        sb.cbox(0x8a5a36, 0.44, 0.08, 0.44, 0.15, 0.44, 0.4, 0.02);
        sb.cbox(0x8a5a36, 0.44, 0.48, 0.08, 0.15, 0.68, 0.6, 0.02);
        for (const qx of [-0.18, 0.18]) for (const qz of [-0.18, 0.18]) sb.box(0x7a5234, 0.06, 0.42, 0.06, 0.15 + qx, 0.22, 0.4 + qz);
        sb.cbox(0xb87a4b, 0.68, 0.32, 0.36, -0.3, 0.18, -0.53, 0.03);
        for (let k = -1; k <= 1; k++) { sb.ball(0x6ab85a, 0.16, 0, -0.3 + k * 0.2, 0.4, -0.53); sb.ball([0xff8ab0, 0xffd84a, 0xfff6dc][k + 1], 0.1, 0, -0.3 + k * 0.2, 0.52, -0.53); }
        sb.cyl(0x7a5234, 0.055, 0.075, 2.35, 6, 0.35, 1.18, -0.3);
        sb.box(0x7a5234, 0.62, 0.06, 0.06, 0.08, 2.32, -0.3);
        sb.gball(0xffe69a, 2.4, 0.24, 1, -0.18, 2.02, -0.3, 0.9, 1.18, 0.9);
      } else {
        // Cozy Market Spice Kettle & Chili Hearth: tiled terracotta rug + kettle stay as the buff hearth; spice rack & lantern post can smash
        const wood = 0x7a4a28, oak = 0xb87c48, cream = 0xfff4de, chili = 0xd94436, copper = 0xd88246, gold = 0xf2be4e, leaf = 0x62b456;
        sx = 0.62; sz = -0.15;
        pb.cyl(0xd9a66b, 1.48, 1.54, 0.05, 16, 0, 0.025, -0.08);
        pb.torus(0xc4884c, 1.48, 0.055, 0, 0.055, -0.08, H, 0, 0, 16);
        for (let k = 0; k < 6; k++) {
          const a = k * 1.047 + 0.25, d = 0.72 + (k % 2) * 0.28;
          pb.cbox(k % 2 ? cream : 0xe49266, 0.62, 0.06, 0.62, Math.cos(a) * d, 0.055, -0.08 + Math.sin(a) * d, 0.02, 0, a * 0.5, 0);
        }
        // Warm kiln-brick charcoal brazier with glowing hearth embers
        const kx = -0.28, kz = -0.2;
        pb.cyl(0x9e4832, 0.64, 0.72, 0.34, 12, kx, 0.2, kz);
        pb.torus(copper, 0.65, 0.045, kx, 0.35, kz, H, 0, 0, 12);
        pb.gcyl(0xff9436, 2.2, 0.5, 0.54, 0.14, 10, kx, 0.34, kz);
        for (let k = 0; k < 4; k++) {
          const a = k * H + 0.4;
          pb.gbox(0xff9e3d, 2.1, 0.18, 0.13, 0.12, kx + Math.cos(a) * 0.63, 0.2, kz + Math.sin(a) * 0.63, 0, -a + H, 0);
        }
        // Plump berry-red & copper spice cauldron brimming with simmering chili broth, floating chilies, herbs, wooden ladle & steam
        pb.ball(chili, 0.62, 2, kx, 0.72, kz, 1.06, 0.84, 1.06);
        pb.cyl(chili, 0.58, 0.62, 0.36, 12, kx, 0.86, kz);
        pb.torus(copper, 0.59, 0.055, kx, 1.04, kz, H, 0, 0, 12);
        for (const s of [-1, 1]) pb.torus(gold, 0.13, 0.032, kx + s * 0.62, 0.88, kz, 0, H, 0, 8);
        pb.cyl(0xf0782c, 0.54, 0.54, 0.06, 12, kx, 1.02, kz);
        pb.gball(0xffae42, 1.9, 0.18, 1, kx - 0.08, 1.04, kz + 0.06, 1.4, 0.35, 1.4);
        pb.cyl(chili, 0.045, 0.02, 0.26, 6, kx - 0.18, 1.07, kz + 0.14, 1.35, 0.4, 0.5);
        pb.cyl(chili, 0.045, 0.02, 0.24, 6, kx + 0.16, 1.07, kz - 0.12, 1.4, -0.6, -0.4);
        pb.ball(gold, 0.085, 0, kx + 0.05, 1.06, kz + 0.18, 1.2, 0.45, 1.2);
        pb.ball(leaf, 0.075, 0, kx - 0.06, 1.07, kz - 0.16, 1.3, 0.4, 0.9);
        // Resting wooden soup ladle + cozy rising steam puffs
        pb.cyl(wood, 0.032, 0.038, 0.86, 6, kx - 0.34, 1.28, kz + 0.12, 0.18, 0, 0.58);
        pb.ball(0xfffaf2, 0.13, 1, kx + 0.04, 1.34, kz - 0.02);
        pb.ball(0xfffaf2, 0.105, 1, kx - 0.1, 1.58, kz + 0.06);
        pb.ball(0xfffaf2, 0.085, 1, kx + 0.08, 1.8, kz - 0.04);
        // Honey-oak spice rack table with gingham cloth & 3 colorful spice jars (in side mesh)
        const tx0 = 0.04, tz0 = 0.41;
        sb.cbox(oak, 0.66, 0.44, 0.46, tx0, 0.24, tz0, 0.04);
        sb.cbox(cream, 0.7, 0.07, 0.5, tx0, 0.47, tz0, 0.03);
        sb.cbox(chili, 0.72, 0.04, 0.2, tx0, 0.48, tz0, 0.02);
        sb.cyl(0xffe8a6, 0.095, 0.095, 0.22, 8, tx0 - 0.18, 0.61, tz0 - 0.04);
        sb.cyl(chili, 0.105, 0.105, 0.05, 8, tx0 - 0.18, 0.74, tz0 - 0.04);
        sb.cyl(0xe85a3c, 0.09, 0.09, 0.2, 8, tx0 + 0.02, 0.6, tz0 + 0.06);
        sb.cyl(oak, 0.075, 0.085, 0.06, 8, tx0 + 0.02, 0.72, tz0 + 0.06);
        sb.cyl(copper, 0.07, 0.085, 0.26, 8, tx0 + 0.2, 0.63, tz0 - 0.05);
        sb.ball(gold, 0.045, 0, tx0 + 0.2, 0.78, tz0 - 0.05);
        // Turned oak festival post with hanging chili ristra, braided garlic & warm spice paper lantern
        const px0 = -0.06, pz0 = -0.41;
        sb.cyl(wood, 0.06, 0.08, 2.28, 8, px0, 1.16, pz0);
        sb.axle(wood, 0.045, 0.78, 6, px0 - 0.3, 2.24, pz0);
        sb.ball(gold, 0.07, 0, px0, 2.34, pz0);
        for (let k = 0; k < 4; k++) {
          sb.cone(chili, 0.065, 0.2, 6, px0 - 0.14 + (k % 2) * 0.05, 1.92 - k * 0.16, pz0 + 0.04, Math.PI, 0, (k % 2 ? 1 : -1) * 0.28);
          sb.ball(cream, 0.068, 0, px0 + 0.12, 1.96 - k * 0.14, pz0 + 0.05);
        }
        sb.ball(leaf, 0.07, 0, px0 - 0.12, 2.04, pz0 + 0.04);
        sb.cyl(wood, 0.02, 0.02, 0.18, 5, px0 - 0.6, 2.14, pz0);
        sb.cyl(chili, 0.13, 0.15, 0.06, 10, px0 - 0.6, 2.04, pz0);
        sb.gball(0xffd878, 2.3, 0.22, 1, px0 - 0.6, 1.84, pz0, 0.92, 1.15, 0.92);
        sb.cyl(chili, 0.14, 0.11, 0.06, 10, px0 - 0.6, 1.64, pz0);
        sb.cone(gold, 0.045, 0.14, 6, px0 - 0.6, 1.54, pz0, Math.PI);
      }
      const prop = pb.build(), sideProp = sb.build();
      prop.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
      sideProp.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = true; });
      prop.position.set(p.x, gy, p.z);
      sideProp.position.set(p.x + sx, gy, p.z + sz);
      g.scene.add(prop, sideProp); this.meshes.push(prop, sideProp);
      if (this.inside(p.x + sx, p.z + sz)) {
        this.W.addObstacle({
          x: p.x + sx, z: p.z + sz, hx: 0.45, hz: 0.45, h: 2.35, y0: gy, alive: true, hp: 75, _adopted: true, kind: 'dtable',
          mesh: sideProp, colors: [0xb87c48, 0xfff4de, 0xd94436], scrap: 2,
          onBreak: () => { const idx = this.meshes.indexOf(sideProp); if (idx >= 0) this.meshes.splice(idx, 1); },
        });
      }
      const lbl = this.war ? ['Market bleed · mends & cools', 'MARKET BLEED · REPAIRS & COOLS'] : ['Spice kettle · quickens hands, builds spice', 'ARK BLEED · OVERCLOCKS, +HEAT'];
      const tag = this.addLabel(p.x, p.z, 4, 3.05, lbl, col);
      this.bleeds.push({ x: p.x, z: p.z, gy, disc, ring, prop, tag, col, in: false });
    }
  }
  updateBleeds(dt, rawDt) {
    const g = this.g, pl = g.player; let inside = null;
    for (const b of this.bleeds) {
      const jit = Math.random() < 0.92 ? 1 : 0.35;
      b.ring.material.opacity = (0.3 + 0.3 * Math.abs(Math.sin(g.time * 3 + b.x))) * jit;
      b.disc.material.opacity = 0.08 + 0.06 * Math.random();
      if (b.prop) {
        const gl = this.war && jit < 0.5 ? rand(-0.06, 0.06) : 0;
        b.prop.position.x = b.x + gl;
        b.prop.scale.y = 1 + Math.sin(g.time * 2.6 + b.z) * 0.022;
      }
      const now = pl.alive && Math.hypot(pl.x - b.x, pl.z - b.z) < 4;
      if (now && !b.in) {
        g.fx.flicker && g.fx.flicker(0.5, b.x, b.z); g.audio.play('glitch', { vol: 0.35 }); g.px.fx.glitch = Math.max(g.px.fx.glitch, 0.5);
        g.floatText(pl.x, 3.8, pl.z, this.war ? '+ MENDING & COOLING' : 'Quick hands · spice rising!', this.war ? 'good' : 'warn');
        if (!this.bleedSaid) { this.bleedSaid = true; g.banner(this.war ? ['The Chorus: There you are! Come and sit down. It is nice here.', 'SIGNAL BLEED // THE LONG TABLE PERSISTS HERE'] : ['Tabs: That patch is the real Ark showing through. Look if you like.', 'T.A.B.S. // WAR LAYER EXPOSED'], 'warn', 3); }
      }
      b.in = now; if (now) { inside = b; if (Math.random() < dt * 7) g.fx.sparks(pl.x + rand(-1.2, 1.2), (b.gy || 0) + 0.6, pl.z + rand(-1.2, 1.2), 1, b.col, 3); }
      // hostiles caught in one are shown for what the other layer says they are
      for (const e of g.enemies) if (e.alive && !e.isBoss && Math.hypot(e.x - b.x, e.z - b.z) < 4) { if (this.war) control(e, 'slow', 0.3); else e.markT = Math.max(e.markT || 0, 0.3); }
    }
    if (inside && !g.flip) {
      g.leak = Math.max(g.leak || 0, 0.12); if (!this.bleedLook) { this.bleedLook = true; g.px.applyLook(LOOKS[this.war ? 'cozy' : 'horror']); }
      if (this.war) { pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.015 * dt); pl.heat = Math.max(0, pl.heat - 10 * dt); } // the market mends you and calms what follows you in
      else { pl.overT = Math.max(pl.overT || 0, 0.3); pl.heat = Math.min(pl.heatCap, pl.heat + 5 * dt); if (pl.hp > pl.maxHp * 0.2) pl.hp -= pl.maxHp * 0.008 * dt; } // the war makes you faster and costs you for it
    } else if (this.bleedLook) this.bleedLook = false;
  }

  // Chase missions: the runaway takes a route through the districts instead of a fixed ring.
  chasePath() {
    const g = this.g, W = this.W; if (g.obj.type !== 'chase' || !W.districts || W.districts.length < 3) return;
    let ds = [...W.districts]; if (!this.first) ds.sort(() => this.rng() - 0.5);
    const c = this.bounds(); if (this.first) ds.sort((a, b) => Math.atan2(a.x - c.cx, a.z - c.cz) - Math.atan2(b.x - c.cx, b.z - c.cz));
    const pts = ds.map((d) => { const p = W.freePoint(d.x, d.z, 0, 4); return { x: p.x, z: p.z }; });
    const seg = []; let total = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; seg.push({ a, b, l, s: total }); total += l; }
    this.path = { seg, total };
    g.chasePath = (u, out) => { u = ((u % total) + total) % total; let s = seg[0]; for (const q of seg) if (u >= q.s) s = q; const k = (u - s.s) / s.l; out.x = s.a.x + (s.b.x - s.a.x) * k; out.z = s.a.z + (s.b.z - s.a.z) * k; out.dx = (s.b.x - s.a.x) / s.l; out.dz = (s.b.z - s.a.z) / s.l; return out; };
    g.chaseLen = total;
  }

  targets(at, et) {
    if (this.side && this.side.actor && this.side.actor.alive && !this.sideState) at.push(this.side.actor);
    for (const n of this.neutrals) if (n.list) for (const e of n.list()) et.push(e);
  }
  onWin() {
    const g = this.g;
    if (this.side && !this.sideState && this.side.atWin) this.finishSide('done');
    g.stats.side = this.side ? { name: tx(this.side.name), done: this.sideState === 'done', reward: this.sideState === 'done' ? this.side.reward : 0 } : null;
    g.stats.secret = !!this.notes.secret; g.stats.attempt = this.attempt;
    g.stats.annex = this.extra ? { name: tx(this.extra.name), done: this.extraState === 'done', reward: this.extraState === 'done' ? this.extra.reward : 0 } : null;
  }
  // the standing side objective (the border building): paid through the same reward scale as the mission's own (data/economy.js sideReward)
  finishExtra() {
    const g = this.g, s = this.extra; if (!s || this.extraState) return;
    this.extraState = 'done'; const bonus = sideReward(s.reward, g); s.reward = bonus; g.stats.scrap += bonus; g.stats.annexBonus = bonus; g.audio.play('buy');
    g.banner(s.say ? s.say(bonus) : [`Extra credit! +${bonus} coins`, `SECONDARY COMPLETE +${bonus}`], 'good', 3.2); this.notes.annex = true;
    if (this.extraBeacon) { try { g.level.dropBeacon(this.extraBeacon); } catch (e) { report('content:extraBeacon', e); /* gone */ } this.extraBeacon = null; }
    if (s.dispose) s.dispose();
  }
  finishSide(r) {
    const g = this.g, s = this.side; if (!s || this.sideState) return;
    this.sideState = r;
    if (r === 'done') { const bonus = sideReward(s.reward, g); /* worth the detour: a real share of a part's price, scaled by mission and difficulty (data/economy.js) */ s.reward = bonus; g.stats.scrap += bonus; g.stats.sideBonus = bonus; g.audio.play('buy'); g.banner([`Extra credit! +${bonus} coins`, `SECONDARY COMPLETE +${bonus}`], 'good', 2.2); }
    else g.banner(['Extra credit missed.', 'SECONDARY FAILED'], 'warn', 1.6);
    if (s.dispose && !s.atWin) s.dispose();
  }

  update(dt, rawDt, input) {
    const g = this.g, pl = g.player, env = g.env;
    if (g.state !== 'play' && g.state !== 'intro') { this.sideText = ''; this.promptText = ''; return; }
    const safe = (f) => { try { return f(); } catch (e) { if (!this.warned) { this.warned = true; report('content:tick', e); } return true; } };
    const lines = [];
    // mechanic
    if (this.mech) { safe(() => this.mech.update(dt)); if (this.tipT > 0 && g.state === 'play') { this.tipT -= rawDt; if (this.tipT <= 0 && this.mech.tip) g.banner(this.mech.tip, 'info', 3.4); } const t = this.mech.text && this.mech.text(); if (t) lines.push(t); }
    for (const h of this.hazards) { safe(() => h.update(dt)); const t = h.text && h.text(); if (t) lines.push(t);
      if (h._sayAt && g.state === 'play' && g.time > h._sayAt) { h._sayAt = 0; const say = HAZ_SAY[h._id]; if (say) g.banner(say, 'warn', 2.8); if (h._at && g.level && g.level.beacon) { const bc = g.level.beacon(h._at.x, h._at.z, ink('hazard'), 2.6); bc.label = MARK_LABEL.hazard; h._mark = { bc, until: g.time + 14 }; } }
      if (h._mark && g.time > h._mark.until) { try { g.level.dropBeacon(h._mark.bc); } catch (e) { report('content:hazardBeacon', e); /* gone */ } h._mark = null; } }
    if (this.sideBeacon) { const q = this.sideBeaconAt; if (this.sideState || (q && pl.alive && Math.hypot(pl.x - q.x, pl.z - q.z) < 13)) { if (!this.sideState && q && this.side) { g.audio.play('chime', { pitch: 1.2 }); g.fx.ring(q.x, q.z, 0.5, 6, 0.6, this.war ? SIDE_INK[1] : SIDE_INK[0], 2); g.floatText(q.x, 3.4, q.z, tx(this.side.name), 'side'); } this._dropSideBeacon(); } }
    for (const n of this.neutrals) safe(() => n.update(dt));
    // event
    if (!this.eventDone && this.eventKind && g.state === 'play' && g.time > this.eventAt) { this.eventDone = true; this.event = safe(() => EVENTS[this.eventKind](this)); if (this.event === true) this.event = null; if (g.camPull) g.camPull(4, 3); }
    if (this.event) { const r = safe(() => this.event.update(dt)); if (r === false) this.event = null; }
    // side objective
    if (this.side && !this.sideState) { const r = safe(() => this.side.update(dt)); if (r === 'done' && !this.side.atWin) this.finishSide('done'); else if (r === 'fail') this.finishSide('fail'); if (!this.sideState) lines.unshift('★ ' + tx(this.side.name) + '  ' + this.side.text()); }
    else if (this.side) lines.unshift((this.sideState === 'done' ? '✓ ' : '✗ ') + tx(this.side.name));
    if (this.extra && !this.extraState) { const ex = this.extra, r = safe(() => ex.update(dt)); if (r === 'done') this.finishExtra(); else { lines.push('★ ' + tx(ex.name) + '  ' + ex.text()); if (this.extraBeacon && ex.building && pl.alive && Math.abs(pl.x - ex.building.x) < ex.building.hx + 9 && Math.abs(pl.z - ex.building.z) < ex.building.hz + 9) { try { g.level.dropBeacon(this.extraBeacon); } catch (e) { report('content:extraBeacon', e); /* gone */ } this.extraBeacon = null; } } }
    else if (this.extra) lines.push('✓ ' + tx(this.extra.name));
    // machines
    let prompt = '';
    for (const m of this.machines) {
      safe(() => m.update(dt));
      if (m.gone && m.gone()) { if (m.ring.visible) m.ring.visible = false; continue; }
      const near = pl.alive && Math.hypot(pl.x - m.x, pl.z - m.z) < (m.r || 3.2), ok = m.ready();
      m.ring.material.opacity = ok ? 0.3 + 0.2 * Math.sin(g.time * 4) : 0.1;
      if (near && !m.auto) { const st = m.state && m.state(); prompt = (ok ? '[G] ' : '') + tx(m.label) + (st ? '  ' + st : ''); if (ok && input && input.hit && input.hit('KeyG')) safe(() => m.use()); }
      else if (near && m.auto) { const st = m.state && m.state(); prompt = tx(m.label) + (st ? '  ' + st : ''); }
    }
    this.promptText = prompt; if (prompt && !/^\[G\]/.test(prompt)) lines.push(prompt); // ([G] prompts have their own slot by the ability bar: hudx.js. Not in the ★ line: guide-fix)
    safe(() => this.updateSecret(dt));
    safe(() => this.updateBleeds(dt, rawDt));
    this.updateStages();
    // sight: fog and blackouts shorten hostile sight range without popping on-screen units invisible or clobbering burrowed states
    const sight = Math.min(env.sight || 1e9, env.fog || 1e9);
    if (sight < 1e8 || this.hid) {
      this.hid = sight < 1e8;
      for (const e of g.enemies) { if (!e.alive) continue; const far = this.hid && !e.isBoss && Math.hypot(e.x - pl.x, e.z - pl.z) > sight; e.blindT = far ? 0.3 : 0; }
    }
    env.gripNow = (env.grip ?? 1) * (env.tideGrip ?? 1);
    this.sideText = lines.join('   ·   ');
  }

  // Travelling levels: when the objective is far enough along, the next gate opens and the fight moves on.
  updateStages() {
    const g = this.g, W = this.W, st = W.stages; if (!st || st.length < 2 || !W.openGate) return;
    const O = g.obj, n = st.length; if (this.stage >= n - 1) return;
    let p = O.progress; if (p == null && O.wave !== undefined && g.mission.obj.waves) p = (O.wave + (g.pending.length || g.enemies.some((e) => e.alive) ? 0 : 1)) / (g.mission.obj.waves.length + (g.mission.obj.boss ? 1 : 0));
    if (p == null) return;
    if (p >= (this.stage + 1) / n - 0.001) {
      try { W.openGate(this.stage); } catch (e) { report('content:openGate', e); /* the shape may not have gates */ }
      this.stage++; const s = st[this.stage] || {};
      g.banner([`Area ${this.stage + 1} of ${n}: the way to ${s.name || 'the next part'} is open!`, `SECTOR ${this.stage + 1}/${n} UNLOCKED // ADVANCE`], 'good', 2.4, 'obj:stage'); g.audio.play('buy'); if (g.camPull) g.camPull(5, 2.5);
      if (s.x !== undefined) { this.stageBeacon && g.level.dropBeacon(this.stageBeacon); this.stageBeacon = g.level.beacon(s.x, s.z, ink('goal'), 3); this.stageBeacon.label = MARK_LABEL.stage; this.stageAt = s; }
    }
    if (this.stageBeacon && this.stageAt && Math.hypot(g.player.x - this.stageAt.x, g.player.z - this.stageAt.z) < (this.stageAt.r || 8)) { g.level.dropBeacon(this.stageBeacon); this.stageBeacon = null; }
  }

  dispose() {
    const g = this.g;
    dropPreEvent(this);
    if (this.extraBeacon && g.level && g.level.dropBeacon) { try { g.level.dropBeacon(this.extraBeacon); } catch (e) { report('content:extraBeacon', e); /* gone */ } this.extraBeacon = null; }
    for (const o of [this.mech, this.event, this.side, this.extra, ...this.hazards, ...this.neutrals]) if (o && o.dispose) { try { o.dispose(); } catch (e) { report('content:dispose', e); /* already gone */ } }
    this._dropSideBeacon(); for (const h of this.hazards) if (h._mark) { try { g.level.dropBeacon(h._mark.bc); } catch (e) { report('content:disposeBeacon', e); /* gone */ } }
    for (const m of this.machines) { if (m.mesh && m.mesh.parent) g.scene.remove(m.mesh); for (const x of m.extra || []) if (x.parent) g.scene.remove(x); }
    for (const b of this.bleeds) { g.scene.remove(b.disc); this.drop(b.disc); }
    for (const t of this.tags) { t.live = false; const L = g.markLabels, idx = L ? L.indexOf(t) : -1; if (idx >= 0) L.splice(idx, 1); }
    this.tags.length = 0;
    for (const m of this.meshes) { if (m.parent) g.scene.remove(m); this.drop(m); }
    if (this.secret) g.scene.remove(this.secret.grp);
    Object.assign(g.env, { speed: 1, grip: 1, dark: 1, sight: 0, fog: 0, tideGrip: 1, gripNow: 1 });
    g.chasePath = null;
  }
}
