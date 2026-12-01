// @ts-check
// Modifiers: now and then an ordinary hostile frame arrives with one extra rule, shown by one bold marker.
// Never more than one per hostile, none on the first mission. Every number here is data for the balance pass.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { rand } from '../core/util.js';
import { tele } from './telegraph.js';

// name: [market, war].  threat: how much harder the hostile is, for tests/balance-sim.mjs.
export const MODS = {
  // a plate held out in front: most of what hits the front is turned. Get behind it, or knock the plate off with heavy hits or blasts.
  armoured: { name: ['Pot Lid', 'PLATED'], front: 0.3, plate: 3, heavy: 30, threat: 1.35 },
  // quicker on its feet and a little frailer
  fast: { name: ['Sugar Rush', 'OVERCLOCKED'], speed: 1.45, hpMul: 0.8, threat: 1.2 },
  // goes off a moment after it stops: the ring is marked first
  volatile: { name: ['Bubbling Over', 'VOLATILE'], fuse: 1.0, r: 4.6, dmg: 30, threat: 1.15 },
  // a bubble that soaks hits and grows back when left alone; burst it and it stays down for a while
  shielded: { name: ['Jelly Dome', 'SCREENED'], pool: 0.45, regen: 0.25, quiet: 3.2, down: 5.5, threat: 1.4 },
  // mends when nobody is hitting it: keep the pressure on
  regen: { name: ['Second Helping', 'SELF-REPAIR'], rate: 0.04, quiet: 2.2, threat: 1.25 },
  // shots bank off stalls and walls once, and lobs skip forward once on landing
  ricochet: { name: ['Sugar Glaze', 'RICOCHET'], bounces: 1, threat: 1.22 },
  // shots pop into three short-reach crumbs where they land, and lobs scatter extra bomblets
  cluster: { name: ['Extra Toppings', 'CLUSTER'], sub: 3, threat: 1.28 },
};
// chance that an eligible hostile arrives with a modifier, by mission (index 0 = mission 1: never)
export const MOD_CHANCE = [0, 0.06, 0.08, 0.1, 0.12, 0.14, 0.16, 0.18, 0.2, 0.22];
// at most this share of the hostiles on the field carry one, and which kinds each mission may roll
export const MOD_RULES = { share: 0.34, pool: [[], ['fast', 'armoured'], ['fast', 'armoured', 'regen'], ['fast', 'armoured', 'regen', 'volatile', 'ricochet']] };
const POOL_ALL = ['fast', 'armoured', 'regen', 'volatile', 'shielded', 'ricochet', 'cluster'];
export const modPool = (tier) => MOD_RULES.pool[tier] || POOL_ALL;
// the average extra threat modifiers add on a mission (for the balance sim)
export function modThreat(tier) { const c = MOD_CHANCE[Math.min(tier, MOD_CHANCE.length - 1)] || 0, p = modPool(tier); if (!c || !p.length) return 1; let s = 0; for (const k of p) s += MODS[k].threat; return 1 + c * (s / p.length - 1); }

const NO_ORD_MOD = { rusher: 1, charger: 1, medic: 1, swarm: 1 };
const eligible = (e, k) => !!e.mech && !e.isBoss && !e.def.holo && !e.def.elite && !e.def.mini && !e.goal && (k !== 'armoured' || e.def.ai !== 'shield') && !((k === 'ricochet' || k === 'cluster') && (NO_ORD_MOD[e.def.ai] || (e.def.arch && e.def.arch !== 'lobber')));
const say = (g, e, pair, cls = 'warn') => g.floatText(e.x, 3.9, e.z, pair[Theme.idx ? 1 : 0], cls);

// one bold marker per kind, drawn at the hostile's feet-origin facing its aim (+z)
function marker(k, r, war, mat) {
  const b = new Builder();
  if (k === 'armoured') {
    if (war) { b.cbox(0x3a3f48, r * 2.0, 1.9, 0.16, 0, 1.5, r + 0.55, 0.06); for (let i = -1; i <= 1; i++) b.box(0xf2bc30, 0.26, 2.0, 0.18, i * r * 0.62, 1.5, r + 0.56, 0, 0, 0.5); b.gbox(0xf2bc30, 2.0, r * 2.0, 0.07, 0.18, 0, 2.48, r + 0.55); }
    else { b.cyl(0xc8ccd4, r * 1.08, r * 1.08, 0.12, 14, 0, 1.5, r + 0.55, Math.PI / 2); b.torus(0x9aa0aa, r * 1.08, 0.07, 0, 1.5, r + 0.6, 0, 0, 0, 14); b.ball(0xe2573d, 0.22, 1, 0, 1.5, r + 0.78); }
  } else if (k === 'fast') {
    const c = war ? 0x2ee6ff : 0xff8ab8;
    // two broad fins raked up and out from the shoulders: a V you can read from any side
    for (const s of [1, -1]) { if (war) { b.gbox(c, 2.4, 0.16, 1.9, 0.7, s * (r + 0.75), 2.7, -0.2, 0, 0, s * -0.7); b.box(0x2a2e36, 0.2, 0.5, 0.8, s * (r + 0.2), 2.0, -0.2, 0, 0, s * -0.7); } else { b.box(c, 0.16, 1.9, 0.7, s * (r + 0.75), 2.7, -0.2, 0, 0, s * -0.7); b.box(0xfff6e8, 0.18, 0.5, 0.72, s * (r + 1.1), 3.1, -0.2, 0, 0, s * -0.7); } }
  } else if (k === 'volatile') {
    if (war) { b.cyl(0x2a2e36, 0.16, 0.22, 0.5, 6, 0, 0.25, 0); b.gball(0xff3020, 2.8, 0.55, 1, 0, 0.9, 0); b.torus(0xf2bc30, 0.62, 0.06, 0, 0.9, 0); }
    else { b.ball(0xe2573d, 0.55, 1, 0, 0.8, 0); b.ball(0xffffff, 0.14, 0, 0.2, 1.05, 0.3); b.cyl(0x6a8a3a, 0.035, 0.035, 0.5, 4, 0.08, 1.5, 0, 0, 0, -0.3); }
  } else if (k === 'regen') {
    // a plus with an arm on every axis, so it never turns edge-on
    if (war) { b.gbox(0x49ff8a, 2.4, 1.1, 0.3, 0.3, 0, 0.55, 0); b.gbox(0x49ff8a, 2.4, 0.3, 1.1, 0.3, 0, 0.55, 0); b.gbox(0x49ff8a, 2.4, 0.3, 0.3, 1.1, 0, 0.55, 0); }
    else { const c = 0x18b8a8; b.box(c, 1.2, 0.34, 0.34, 0, 0.9, 0); b.box(c, 0.34, 1.2, 0.34, 0, 0.9, 0); b.box(c, 0.34, 0.34, 1.2, 0, 0.9, 0); b.ball(0xffffff, 0.27, 1, 0, 0.9, 0); } // teal: the market's hostiles are already full of leaf green
  } else if (k === 'ricochet') {
    const c = war ? 0xffb830 : 0xf2a024;
    for (const s of [1, -1]) {
      if (war) {
        b.gbox(c, 2.3, 0.56, 0.16, 0.18, s * 0.32, 0.88, 0.12, 0, s * 0.48, s * 0.42);
        b.box(0x2a2e36, 0.24, 0.22, 0.22, s * 0.54, 0.72, 0, 0, 0, 0);
      } else {
        b.box(c, 0.56, 0.18, 0.2, s * 0.32, 0.9, 0.12, 0, s * 0.48, s * 0.42);
        b.ball(0xfff6e8, 0.15, 0, s * 0.52, 0.98, 0.14);
      }
    }
    b.torus(war ? 0xffe08a : 0xfff6e8, 0.46, 0.055, 0, 0.78, 0, Math.PI / 2, 0, 0, 12);
  } else if (k === 'cluster') {
    b.torus(war ? 0x3a3f48 : 0xd8b888, 0.48, 0.06, 0, 0.65, 0, Math.PI / 2, 0, 0, 12);
    const cols = war ? [0xff6828, 0xff9a30, 0xff4820] : [0xff6a8a, 0xffcf40, 0x7ad8ff];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      if (war) b.gball(cols[i], 2.4, 0.24, 1, Math.sin(a) * 0.42, 0.86, Math.cos(a) * 0.42);
      else b.ball(cols[i], 0.25, 1, Math.sin(a) * 0.42, 0.86, Math.cos(a) * 0.42);
    }
  }
  const m = b.build(mat); m.traverse((o) => { o.castShadow = false; }); return m;
}

export class Modifiers {
  constructor(game, mat) { this.g = game; this.mat = mat; this.live = []; this.fuses = []; this.bubbleGeo = null; /** @type {Map<string, any[]>} */ this._mPool = new Map(); }

  _takeMarker(k, r, war) {
    const rq = Math.round(r * 16) / 16, key = `${k}|${war ? 1 : 0}|${rq}`;
    const list = this._mPool.get(key);
    if (list && list.length) { const m = list.pop(); m.visible = true; m.scale.setScalar(1); return { m, key }; }
    return { m: marker(k, rq, war, this.mat), key };
  }

  // roll for a new hostile (or force one with `kind`). Returns the modifier key or null.
  roll(e, kind) {
    const g = this.g, tier = g.tier || 0;
    if (!kind) {
      const c = (MOD_CHANCE[Math.min(tier, MOD_CHANCE.length - 1)] || 0) * ((g.diff && g.diff.mod) || 1), pool = modPool(tier).filter((k) => eligible(e, k));
      if (!c || !pool.length || Math.random() >= c) return null;
      let n = 0, m = 0; for (const o of g.enemies) if (o.alive) { n++; if (o.mod) m++; }
      if (n >= 3 && m + 1 > n * MOD_RULES.share) return null;
      kind = pool[(Math.random() * pool.length) | 0];
    }
    return this.give(e, kind);
  }
  give(e, k) {
    const D = MODS[k]; if (!D || e.mod) return null;
    const war = Theme.idx === 1, r = e.radius;
    /** @type {any} */
    const M = (e.mod = { k, hitT: -9, t: rand(6) }); // grows: mat, m, pool, sh, downT (shielded), plate (armoured)
    if (k === 'shielded') {
      if (!this.bubbleGeo) this.bubbleGeo = new THREE.IcosahedronGeometry(1, 2);
      M.mat = new THREE.MeshBasicMaterial({ color: war ? 0x2ee6ff : 0xffb0d0, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false, blending: war ? THREE.AdditiveBlending : THREE.NormalBlending });
      M.m = new THREE.Mesh(this.bubbleGeo, M.mat); M.m.scale.setScalar(r * 1.75 + 0.5); M.m.renderOrder = 4;
      M.pool = M.sh = e.maxHp * D.pool; M.downT = 0;
    } else {
      const tk = this._takeMarker(k, r, war);
      M.m = tk.m; M._poolKey = tk.key;
    }
    if (k === 'armoured') M.plate = D.plate;
    if (k === 'fast') { e.spdK = D.speed; e.maxHp *= D.hpMul; e.hp = e.maxHp; }
    this.g.scene.add(M.m); this.live.push(e); this.place(e, 0);
    return k;
  }
  drop(e) {
    const M = e.mod; if (!M || !M.m) return;
    if (M.m.parent) M.m.parent.remove(M.m);
    if (M.mat) M.mat.dispose();
    else if (M._poolKey) {
      let list = this._mPool.get(M._poolKey);
      if (!list) this._mPool.set(M._poolKey, (list = []));
      list.push(M.m);
    } else M.m.traverse((o) => o.geometry && o.geometry.dispose());
    M.m = null;
  }

  // what a hit does to a modified hostile (called from Enemy.takeDamage before the hull is touched)
  damage(e, d, info) {
    const M = e.mod, D = MODS[M.k], g = this.g, fx = g.fx; M.hitT = g.time;
    const ap = e.apT > g.time; // an armour-piercing shot: counts as a heavy hit on a plate, goes through its front, and bursts screens 2.5x as fast
    if (M.k === 'armoured' && !M.broken) {
      const blast = info.dx === undefined, front = !blast && Math.sin(e.aim) * -info.dx + Math.cos(e.aim) * -info.dz > 0.2;
      if (blast || (front && (d >= D.heavy || ap))) {
        M.plate -= 1; fx.sparks(e.x + Math.sin(e.aim) * e.radius, 1.6, e.z + Math.cos(e.aim) * e.radius, 8, 0xffe08a, 10); g.audio.play('shield', { vol: 0.5, pitch: 0.7 });
        if (M.plate <= 0) { M.broken = true; fx.debris(e.x + Math.sin(e.aim) * e.radius, 1.6, e.z + Math.cos(e.aim) * e.radius, 10, Theme.idx ? [0x3a3f48, 0xf2bc30] : [0xc8ccd4, 0xe2573d], 9); g.audio.play('break', { vol: 0.6 }); say(g, e, ['Lid off!', 'PLATE BROKEN'], Theme.idx ? 'grim' : 'cozy'); this.drop(e); }
      }
      if (front && !M.broken) { d *= ap ? 0.8 : D.front; M.flash = 0.2; if (Math.random() < 0.5) fx.sparks(info.x ?? e.x, 1.6, info.z ?? e.z, 2, 0xffffff, 6); if (!(M.sayT > g.time)) { M.sayT = g.time + 7; say(g, e, ['Go round the lid!', 'PLATED // FLANK IT']); } }
    } else if (M.k === 'shielded' && M.sh > 0) {
      const k = ap ? 2.5 : 1, a = Math.min(d * k, M.sh); M.sh -= a; d -= a / k; M.flash = 0.25;
      if (M.sh <= 0) { M.downT = D.down; fx.ring(e.x, e.z, e.radius, e.radius * 2.4 + 1, 0.3, Theme.idx ? 0x2ee6ff : 0xffb0d0, 2); g.audio.play('break', { vol: 0.5, pitch: 1.5 }); say(g, e, ['Pop!', 'SCREEN DOWN'], Theme.idx ? 'grim' : 'cozy'); }
      else if (Math.random() < 0.4) fx.sparks(info.x ?? e.x, 1.8, info.z ?? e.z, 2, Theme.idx ? 0x9af4ff : 0xffffff, 5);
    }
    return d;
  }

  place(e, dt) {
    const M = e.mod, m = M.m; if (!m) return;
    const y = (e.y || 0) + (e.gy || 0), top = (e.mech.height || 2.6) * (e.def.scale || 1);
    M.t += dt; if (M.flash > 0) M.flash -= dt;
    if (M.k === 'shielded') { m.position.set(e.x, y + top * 0.5, e.z); m.visible = M.sh > 0; M.mat.opacity = (Theme.idx ? 0.2 : 0.3) + 0.22 * (M.sh / M.pool) + (M.flash > 0 ? 0.4 : 0) + Math.sin(M.t * 3) * 0.03; return; }
    m.position.set(e.x, y, e.z); m.rotation.y = e.aim;
    if (M.k === 'volatile') { const hf = e.hp / e.maxHp, s = 1 + Math.abs(Math.sin(M.t * (3 + (1 - hf) * 9))) * 0.3; m.position.y = y + top + 0.2; m.scale.setScalar(s); }
    else if (M.k === 'regen') { m.position.y = y + top + 0.5 + Math.sin(M.t * 2.5) * 0.12; m.rotation.y = M.t * 1.6; m.scale.setScalar(M.healing ? 1.25 : 0.95); }
    else if (M.k === 'ricochet') { m.position.y = y + top + 0.35 + Math.sin(M.t * 3.2) * 0.1; m.rotation.y = e.aim + Math.sin(M.t * 2.4) * 0.35; }
    else if (M.k === 'cluster') { m.position.y = y + top + 0.35 + Math.sin(M.t * 2.8) * 0.1; m.rotation.y = M.t * 2.1; }
    else if (M.k === 'armoured') m.position.y = y + (M.flash > 0 ? 0.08 : 0);
  }

  update(dt) {
    const g = this.g, fx = g.fx;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const e = this.live[i], M = e.mod;
      if (!e.alive || !M) { this.drop(e); this.live.splice(i, 1); continue; }
      const D = MODS[M.k];
      if (M.k === 'regen') {
        M.healing = g.time - M.hitT > D.quiet && e.hp < e.maxHp;
        if (M.healing) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * D.rate * dt); if (e.mech && Math.random() < dt * 3) { e.mech.setDamage(e.hp / e.maxHp); fx.sparks(e.x + rand(-0.5, 0.5), 2.2, e.z + rand(-0.5, 0.5), 1, Theme.idx ? 0x49ff8a : 0x9be08a, 3); } }
      } else if (M.k === 'shielded') {
        if (M.downT > 0) { M.downT -= dt; if (M.downT <= 0) M.sh = M.pool * 0.25; }
        else if (M.sh < M.pool && g.time - M.hitT > D.quiet) M.sh = Math.min(M.pool, M.sh + M.pool * D.regen * dt);
      } else if (M.k === 'fast') { if (Math.random() < dt * 9 && Math.hypot(e.vx, e.vz) > 2) fx.glow.spawn(e.x - Math.sin(e.heading) * e.radius, 1.2, e.z - Math.cos(e.heading) * e.radius, 0, 0.3, 0, 0.3, 0.3, 0.04, 0xffffff, Theme.idx ? 0x2ee6ff : 0xff8ab8, 0, 0, 0, 1.6); }
      this.place(e, dt);
    }
    for (let i = this.fuses.length - 1; i >= 0; i--) { const f = this.fuses[i]; f.t -= dt; if (f.t <= 0) { this.fuses.splice(i, 1); g.explode(f.x, f.z, f.r, f.dmg, 1, {}); fx.shake(0.2); } }
  }

  onDeath(e) {
    const M = e.mod; if (!M) return;
    if (M.k === 'volatile') { const D = MODS.volatile, g = this.g; tele(g).circle(e.x, e.z, D.r + 0.6, D.fuse + 0.2, 'blast', null); /* (cmb-squads: the mark outlasts the blast and covers the edge of its reach, so the blast never lands after its mark has gone) */ this.fuses.push({ t: D.fuse, x: e.x, z: e.z, r: D.r, dmg: D.dmg * (e.dmgMul || 1) }); g.audio.play('charge', { dur: D.fuse, vol: 0.4 }); say(g, e, ['Mind the splash!', 'COOK-OFF']); }
    this.drop(e);
  }
  dispose() {
    for (const e of this.live) this.drop(e);
    for (const list of this._mPool.values()) for (const m of list) m.traverse((o) => o.geometry && o.geometry.dispose());
    this._mPool.clear(); this.live.length = 0; this.fuses.length = 0; if (this.bubbleGeo) this.bubbleGeo.dispose();
  }
}
