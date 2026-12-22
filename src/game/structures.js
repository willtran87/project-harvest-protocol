// @ts-check
// Buildings you can walk through, decks and bridges you can stand on, zip lines, the tram as a ride,
// and the camera that goes with them. Everything here is added on top of a built world:
//   world.decks      [{ x, z, hx, hz, y, bridge, ramps: [{ x, z, hx, hz, dir: [dx, dz] }] }]   (dir points uphill)
//   world.heightAt(x, z, fromY = 0)   height of the surface something standing at fromY would be on
//   game.structs     buildings, zips, goal(), collapseDeck(deck)
//   game.camPull(amount, seconds)     widen the view for a big move
import * as THREE from 'three';
import { DEBUG, report } from '../core/report.js';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, damp, rand, makeRng } from '../core/util.js';
import { terraceDress, warWall, warRoof, setDress, stageTick } from './setdress.js';

const WALL_H = 3.4, WALL_T = 0.22, DOOR = 2.3; // half thickness, half door width
const TERRACE_Y = 1.4, BRIDGE_Y = 4.2, ZIP_Y = 6.2, TRAM_Y = 2.7;
const _v = new THREE.Vector3();

export class Structures {
  constructor(game) {
    const g = (this.game = game), W = (this.world = game.world), war = (this.war = !!Theme.idx);
    /** @type {any[]} */ this.buildings = []; /** @type {any[]} */ this.zips = []; /** @type {any[]} */ this.used = []; this.t = 0; this.promptT = 0; this.collT = 0;
    this.decks = W.decks || (W.decks = []);
    const half = W.half || 58, sb = (W.shape && W.shape.bounds) || null;
    this.b = sb ? { x0: sb.x0 ?? sb.minX ?? -half, x1: sb.x1 ?? sb.maxX ?? half, z0: sb.z0 ?? sb.minZ ?? -half, z1: sb.z1 ?? sb.maxZ ?? half } : { x0: -half, x1: half, z0: -half, z1: half };
    this.in = (x, z) => (W.inside ? !!W.inside(x, z) : Math.abs(x) < half - 2 && Math.abs(z) < half - 2);
    this._spanY = W.bridges && W.bridges.spans.length ? W.bridges.heightAt : null; // bridge spans over water (bridges.js)
    this._stepY = W.steps && W.steps.length ? W.stepAt : null;
    W.heightAt = (x, z, fromY = 0) => this.heightAt(x, z, fromY);
    const sp = game.spawnAt; this.spawn = sp ? { x: sp.x ?? sp[0] ?? 0, z: sp.z ?? sp[1] ?? 0 } : null;

    try { this._borderBuilding(); } catch (e) { report('structures:borderBuilding', e); } // land and cliff levels: one building always stands at the far edge (a side objective, content.js); placed first, so nothing random takes its ground
    try { this._bridge(); } catch (e) { report('structures:bridge', e); }
    try { for (let i = 0; i < 2; i++) this._terrace(); } catch (e) { report('structures:terrace', e); }
    try { const n = (this.b.x1 - this.b.x0) * (this.b.z1 - this.b.z0) > 16000 ? 3 : 2; for (let i = 0; i < n; i++) this._building(i); } catch (e) { report('structures:building', e); }
    try { this._pads(); } catch (e) { report('structures:traversal', e); } /* zip lines removed by the owner's decision (2026-11-28): they confused more than they helped. _zips() is left unused; this.zips stays empty, so every reader of it sees none. */
    this.plats = [];
    try { if (game.mission && game.mission.id === 'm4') { this.addPlatform(); this.addPlatform(); } } catch (e) { report('structures:platform', e); }
    if (W.rebuildNav) W.rebuildNav();
    try { this._borderMarks(); } catch (e) { report('structures:borderMarks', e); }
    try { setDress(game, this); } catch (e) { report('structures:setDress', e); } // floor dressing, with everything built standing (setdress.js)

    // ground effects sit on whatever surface is there (near the player: the surface the player is on)
    game.fx.groundY = (x, z) => { const p = game.player; return this.heightAt(x, z, p && Math.abs(x - p.x) + Math.abs(z - p.z) < 9 ? p.gy || 0 : 0); };
    game.camPull = () => {}; // the view never zooms during play: big moves, events and unlocks used to widen it through this hook
    const px = game.px, disp = game.dispose ? game.dispose.bind(game) : null;
    if (disp) game.dispose = () => { if (px.resetView) px.resetView(); return disp(); };
  }

  // ------------------------------------------------------------------ placement helpers
  _clear(x, z, hx, hz, maxH = 0) { // true when nothing permanent stands in the rectangle (taller than maxH)
    for (const o of this.world.obstacles) if (o.alive && this._perm(o) && (o.h || 9) > maxH && Math.abs(o.x - x) < o.hx + hx && Math.abs(o.z - z) < o.hz + hz) return false;
    return true;
  }
  _perm(o) { return o.hp === undefined || o.hp >= 1e8 || !!o.xmesh || o.kind === 'structure' || !!o.gate || !!o.tramEnd || !!o.trigger || !!o.wall || !!o.isDeck; }
  _claim(u, pad = 1) { this.used.push(u); const P = this.world.plan; if (P) P.claim('BIG', { x: u.x, z: u.z, hx: u.hx, hz: u.hz }, pad, u.tag); return u; }
  _free(x, z, hx, hz, m = 3) {
    for (const u of this.used) if (Math.abs(u.x - x) < u.hx + hx + m && Math.abs(u.z - z) < u.hz + hz + m) return false;
    const W = this.world, c = W.center || [0, 0], av = (W.AV || 3) + 2;
    if (Math.abs(x - c[0]) < hx + 12 && Math.abs(z - c[1]) < hz + 12) return false; // the centrepiece
    const P = W.plan, big = Math.max(hx, hz) > 3;
    if (P) { // routes, the tram line, gates, the drop point, goals and other structures are all spoken for
      if (P.hit({ x, z, hx: hx + m * 0.4, hz: hz + m * 0.4 }, 0, 127)) return false;
      if (big) { // large things stand in squares and district interiors, well in from the edge and off the landmarks
        for (const [sx, sz] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { if (W.corridor && W.corridor(x + sx * hx, z + sz * hz, 2)) return false; if (W.sdf && W.sdf(x + sx * (hx + 1), z + sz * (hz + 1)) < 5) return false; }
        if (!this._clear(x, z, hx + 2, hz + 2)) return false;
      }
    } else if (Math.abs(x) < hx + av || Math.abs(z) < hz + av) return false;
    if (this.spawn && Math.abs(x - this.spawn.x) < hx + 8 && Math.abs(z - this.spawn.z) < hz + 8) return false;
    for (const [sx, sz] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!this.in(x + sx * (hx + 2), z + sz * (hz + 2))) return false;
    return this._clear(x, z, hx, hz);
  }
  _spot(hx, hz, tries = 90, rnd = rand) {
    const b = this.b;
    for (let i = 0; i < tries; i++) { const x = rnd(b.x0 + hx + 5, b.x1 - hx - 5), z = rnd(b.z0 + hz + 5, b.z1 - hz - 5); if (this._free(x, z, hx, hz)) return { x, z }; }
    return null;
  }
  _sweep(x, z, hx, hz) { // breakable clutter in the footprint goes
    const W = this.world;
    for (const o of W.obstacles) if (o.alive && !this._perm(o) && Math.abs(o.x - x) < o.hx + hx && Math.abs(o.z - z) < o.hz + hz) { if (W.removeObstacle) W.removeObstacle(o); else o.alive = false; }
  }
  _ob(o, build) { // an obstacle with its own mesh, so it can be broken like any prop
    const b = new Builder(); build(b);
    const mesh = b.build(); mesh.position.set(o.x, o.y0 || 0, o.z); this.game.scene.add(mesh);
    const ob = { alive: true, ...o, mesh }; this.world.obstacles.push(ob); return ob;
  }

  // ------------------------------------------------------------------ buildings
  // What stands on the border and can be steered by, for the compass ring of the map (ui.js): the few true landmarks of the skyline,
  // the gateways dressed into the edge, and the border building.   world.borderMarks = [{ x, z, kind, name, nameWar }]
  _borderMarks() {
    const W = this.world, out = [], sk = W.skyline;
    const LM = { ferris: ['Big Wheel', 'RADAR WHEEL'], lighthouse: ['Lighthouse', 'BEACON TOWER'], clock: ['Clock Tower', 'SIREN TOWER'], tent: ['Big Top', 'FIELD TENT'], dome: ['Dome', 'BUNKER DOME'], gasometer: ['Gasworks', 'FUEL TANK'], monolith: ['Tall Tower', 'MONOLITH'], mast: ['Radio Mast', 'SIGNAL MAST'], spire: ['Spire', 'SPIRE'] };
    if (sk && sk.lots) { const seen = {}; for (const L of [...sk.lots].filter((q) => LM[q.kind]).sort((a, b) => (W.sdf ? W.sdf(b.x, b.z) - W.sdf(a.x, a.z) : 0))) { if ((seen[L.kind] = (seen[L.kind] || 0) + 1) > 1 || out.length >= 5) continue; out.push({ x: L.x, z: L.z, kind: 'landmark', id: L.kind, name: LM[L.kind][0], nameWar: LM[L.kind][1] }); } }
    for (const gw of W.gateways || []) out.push({ x: gw.x, z: gw.z, kind: 'gate', id: gw.kind, name: gw.kind === 'dock' ? 'Jetty' : gw.kind === 'rail' ? 'Tram Tunnel' : 'Town Gate', nameWar: gw.kind === 'dock' ? 'DOCK' : gw.kind === 'rail' ? 'RAIL MOUTH' : 'GATEWAY' });
    if (this.border) out.push({ x: this.border.x, z: this.border.z, kind: 'building', id: 'annex', name: this.border.name, nameWar: this.border.name });
    W.borderMarks = out;
  }
  // The border building: on levels ringed by town or cliff, one enterable building always stands hard against the far edge (the side
  // the camera looks at, so it hides no floor) and reads as part of the border; skyline.js puts storeys above it. Its place is found
  // by a fixed scan of the footprint (no dice: the same on every play of a layer), nearest the far edge first, with smaller sizes and
  // then any open ground as fall-backs, so it is always there.
  _borderBuilding() {
    const W = this.world, g = this.game, edge = W.shape && W.shape.edge; if (!W.sdf || !W.plan || (edge !== 'town' && edge !== 'cliff') || (g.mission && g.mission.bare)) return null;
    const PL = W.plan, b = this.b, c = W.center || [0, 0], K = Math.SQRT1_2, seed = (g.mission && g.mission.seed) || 7;
    const ok = (x, z, hx, hz, m) => {
      for (const u of this.used) if (Math.abs(u.x - x) < u.hx + hx + 3 && Math.abs(u.z - z) < u.hz + hz + 3) return false;
      if (Math.abs(x - c[0]) < hx + 12 && Math.abs(z - c[1]) < hz + 12) return false;
      if (this.spawn && Math.abs(x - this.spawn.x) < hx + 8 && Math.abs(z - this.spawn.z) < hz + 8) return false;
      for (const [sx, sz] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) { if (W.sdf(x + sx * hx, z + sz * hz) < m) return false; if (W.corridor && W.corridor(x + sx * hx, z + sz * hz, 2)) return false; }
      if (PL.hit({ x, z, hx: hx + 1.5, hz: hz + 1.5 }, 0, 255)) return false;
      for (const d of this.decks) { if (d.dead) continue; if (Math.abs(d.x - x) < d.hx + hx + 2.5 && Math.abs(d.z - z) < d.hz + hz + 2.5) return false; for (const r of d.ramps || []) if (Math.abs(r.x - x) < r.hx + hx + 2.5 && Math.abs(r.z - z) < r.hz + hz + 2.5) return false; }
      if (this.heightAt(x, z, 99) !== 0 || this.heightAt(x + hx, z + hz, 99) !== 0 || this.heightAt(x - hx, z - hz, 99) !== 0) return false; // level ground only
      return this._clear(x, z, hx + 2, hz + 2);
    };
    const openAt = (qx, qz) => W.sdf(qx, qz) > 2.4 && this._clear(qx, qz, 1.3, 1.3) && !PL.hit({ x: qx, z: qz, r: 1.2 }, 0, 32 | 2);
    // how far beyond the building's far corner the ground runs on (towards the top of the screen), and whether there is floor again behind that
    // (the camera looks along -x and -z: a point at height y stands in front of the floor 1.2247 y further on in both.) From the back
    // of the building: t = how much floor lies behind it before the border (the less, the more it reads as part of the border), and
    // far = how far on the next floor is once the border has been crossed (a winding level has floor behind its far banks too).
    const RAYS = [[-1, -1], [1, -1], [-1, 1], [0, -1], [-1, 0]];
    const rayOut = new Float64Array(RAYS.length);
    const MIN_FAR = 4.6 * 1.2247 + 1;
    // Two-pass ray scan: Pass 1 exits immediately if any ray stays on ground past `tLim`; Pass 2 only checks `far` up to `annexCut`.
    const beyond = (x, z, hx, hz, tLim, any, baseSc, bestSc) => {
      let t = 0;
      const maxS1 = Math.min(34, tLim + 1e-9);
      for (let r = 0; r < RAYS.length; r++) {
        const rx = x + RAYS[r][0] * hx, rz = z + RAYS[r][1] * hz;
        let out = -1;
        for (let s = 0.5; s < maxS1; s += 1) {
          if (W.sdf(rx - s, rz - s) < 0.5) { out = s; if (s > t) t = s; break; }
        }
        if (out < 0) {
          if (tLim < 34) return null;
          t = 34;
        }
        rayOut[r] = out;
      }
      if (t > tLim || t + baseSc >= bestSc) return null;
      const bd = Math.round(t * 1.4142), annexCut = (3.9 + Math.max(7, 15 - bd)) * 1.2247 + 1;
      const needAnnex = t + 3 + baseSc >= bestSc;
      let far = 99;
      for (let r = 0; r < RAYS.length; r++) {
        const out = rayOut[r];
        if (out < 0) continue;
        const rx = x + RAYS[r][0] * hx, rz = z + RAYS[r][1] * hz;
        const maxS2 = Math.min(34, far, annexCut);
        for (let s = out + 1; s < maxS2; s += 1) {
          if (W.sdf(rx - s, rz - s) > 0.8) {
            if (!any && s < MIN_FAR) return null;
            if (needAnnex && s < annexCut) return null;
            if (s < far) far = s;
            break;
          }
        }
      }
      return { t, far, bd, noAnnex: far < annexCut };
    };
    /** @type {any} */ let best = null;
    for (const [hx, hz, m, lim, any] of [[6.6, 5, 3.4, 6, 0], [5.6, 4.6, 3.4, 8, 0], [4.8, 4.2, 3.2, 11, 0], [5.6, 4.6, 3.2, 11, 1], [4.8, 4.2, 3.1, 99, 1]]) {
      for (let z = b.z0 + hz + 3; z <= b.z1 - hz - 3; z += 1.5) for (let x = b.x0 + hx + 3; x <= b.x1 - hx - 3; x += 1.5) {
        const s0 = W.sdf(x, z); if (s0 < m + 3 || (lim < 99 && s0 > 28)) continue;
        // nearest the border wins, on the far side of the level for choice
        const jit = ((Math.imul((x * 2) | 0, 73856093) ^ Math.imul((z * 2) | 0, 19349663) ^ Math.imul(seed, 83492791)) >>> 0) / 4294967296, baseSc = jit + (x + z) * 0.015;
        const bestSc = best ? best.sc : 1e9, tLim = best ? Math.min(lim, bestSc - baseSc) : lim;
        if (tLim < 0) continue;
        const q = beyond(x, z, hx, hz, tLim, any, baseSc, bestSc); if (!q) continue;
        const sc = q.t + (q.noAnnex ? 3 : 0) + baseSc;
        if (best && sc >= best.sc) continue;
        if (!ok(x, z, hx, hz, m) || !openAt(x, z + hz + 3.2)) continue;
        const xp = openAt(x + hx + 3.2, z), xn = openAt(x - hx - 3.2, z); if (!xp && !xn) continue;
        best = { sc, x, z, hx, hz, sideOpen: xp ? 1 : -1, bd: q.bd, noAnnex: q.noAnnex };
      }
      if (best) break;
    }
    if (!best) { if (DEBUG) console.warn('structures: no place for the border building'); return null; }
    const NAMES = { patio: ['Clock House', 'WATCH HOUSE'], kitchen: ['Recipe Office', 'FOREMAN OFFICE'], peak: ['Ski Lodge', 'RELAY HUT'], bazaar: ['Tea Merchant House', 'QUARTERMASTER HOUSE'], festival: ['Ticket Office', 'CHECKPOINT OFFICE'], docks: ['Harbour Office', 'PORT AUTHORITY'] };
    const n0 = g.scene.children.length, B = this._building(1, { ...best, name: NAMES[g.mission && g.mission.arena] || ['Gatehouse', 'GATE POST'] });
    if (B) { B.border = true; B.bd = best.bd; B.noAnnex = best.noAnnex; this.border = B; let n = 0; for (let i = n0; i < g.scene.children.length; i++) g.scene.children[i].traverse(() => n++); B.nodes = n; } // (scene nodes it cost: kept for the level budget)
    return B;
  }
  _building(i, /** @type {any} */ at = null) {
    const war = this.war, kind = ['hall', 'kitchen', 'store'][i % 3];
    // placed from the mission's seed: the same building stands in the same place in both layers, and every time the mission is played
    const R0 = this._brng || (this._brng = makeRng(((this.game.mission && this.game.mission.seed) || 7) * 29 + 3)), rand = (a, b) => a + R0() * (b - a);
    const hx = at ? at.hx : kind === 'hall' ? rand(8, 9.5) : rand(6, 7.5), hz = at ? at.hz : kind === 'hall' ? rand(5.5, 6.5) : rand(4.8, 5.8);
    let p = at || null, sideOpen = at ? at.sideOpen : 0;
    const openAt = (qx, qz) => (!this.world.sdf || this.world.sdf(qx, qz) > 2.4) && this._clear(qx, qz, 1.3, 1.3) && !(this.world.plan && this.world.plan.hit({ x: qx, z: qz, r: 1.2 }, 0, 32 | 2));
    for (let t = 0; t < 14 && !p; t++) { const q = this._spot(hx + 1, hz + 1, 60, rand); if (!q) continue; if (!openAt(q.x, q.z + hz + 3.2) || !openAt(q.x, q.z - hz - 3.2)) continue; const xp = openAt(q.x + hx + 3.2, q.z), xn = openAt(q.x - hx - 3.2, q.z); if (!xp && !xn) continue; sideOpen = xp && xn ? 0 : xp ? 1 : -1; p = q; }
    if (!p) return;
    const { x, z } = p; this._sweep(x, z, hx + 0.6, hz + 0.6); this._claim({ x, z, hx, hz, tag: 'building' }, 1.5);
    const C = war
      ? { wall: [0x5a6272, 0x4c5462, 0x687080][i % 3], trim: 0x343a46, floor: 0x3a4048, roof: [0x39404b, 0x4a3a34, 0x2f3a36][i % 3], glow: [0xff5a3a, 0x4affc8, 0xffb02e][i % 3] }
      : { wall: [0xfff1d6, 0xffd9c2, 0xd9ecd0][i % 3], trim: [0xd8442f, 0x3f8f7a, 0xb06a2a][i % 3], floor: [0xe8c9a0, 0xf4f0e6, 0xc9a070][i % 3], roof: [0xd8553a, 0x4f9a8a, 0xc98a3a][i % 3], glow: 0xffe08a };
    /** @type {any} */
    const B = { x, z, hx, hz, kind, k: 0, name: at && at.name ? at.name[war ? 1 : 0] : war ? ['DEPOT', 'GALLEY', 'STORES'][i % 3] : ['Market Hall', 'Kitchen', 'Pantry'][i % 3], color: C.roof, walls: [], lintels: [], C };
    // floor
    { const b = new Builder(); b.box(C.floor, hx * 2 - 0.2, 0.06, hz * 2 - 0.2, 0, 0.03, 0); for (let k = -1; k <= 1; k++) b.box(C.trim, hx * 2 - 1.2, 0.02, 0.18, 0, 0.07, k * hz * 0.55); const m = b.build(); m.position.set(x, 0, z); this.game.scene.add(m); }
    // the room itself: a patterned rug on the floor, and breakable shelves, lamps and room fixtures you can smash through
    { const b = new Builder();
      b.box(war ? 0x3a4250 : [0xd8442f, 0x3f8f7a, 0xb06a2a][i % 3], hx * 1.1, 0.02, hz * 0.9, 0, 0.075, 0); b.box(war ? C.glow : 0xfff4e0, hx * 1.1 - 0.5, 0.022, hz * 0.9 - 0.5, 0, 0.08, 0); b.box(war ? 0x3a4250 : C.floor, hx * 1.1 - 0.8, 0.024, hz * 0.9 - 0.8, 0, 0.085, 0);
      const m = b.build(undefined, { shadow: false }); m.position.set(x, 0, z); m.userData.dyn = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.game.scene.add(m); }
    { const wz = -hz + 0.58, sw = Math.min(1.2, Math.max(0.75, hx * 0.22));
      for (let k = -1; k <= 1; k += 2) {
        const sx = k * Math.max(DOOR + sw + 0.35, hx * 0.58);
        if (Math.abs(sx) + sw > hx - 0.35) continue;
        this._ob({ x: x + sx, z: z + wz, hx: sw, hz: 0.3, h: 2.6, hp: 130, kind: 'dshelf', sparks: war, colors: war ? [0x565e6e, 0x2a2f38] : [0x9a6a3c, 0x7a4e2a, 0xffd84a], scrap: 3 }, (b) => {
          b.box(war ? 0x565e6e : 0x9a6a3c, sw * 2, 2.6, 0.5, 0, 1.3, 0);
          for (let r = 0; r < 3; r++) {
            b.box(war ? 0x2a2f38 : 0x7a4e2a, sw * 2 - 0.08, 0.08, 0.56, 0, 0.5 + r * 0.8, 0);
            for (let q = 0; q < 3; q++) {
              const qx = (q - 1) * sw * 0.58;
              if (war) b.gbox(q % 2 ? C.glow : 0x8a94a8, q % 2 ? 1.5 : 0, 0.36, 0.48, 0.34, qx, 0.84 + r * 0.8, 0);
              else b.cyl([0xffd84a, 0xff8ab0, 0x8dd0ff, 0x9ae06a][(q + r) % 4], 0.16, 0.18, 0.48, 7, qx, 0.82 + r * 0.8, 0);
            }
          }
        });
      }
      for (const [lx, lz] of [[-hx + 0.65, hz * 0.52], [hx - 0.65, -hz * 0.52], [-hx + 0.65, -hz * 0.52], [hx - 0.65, hz * 0.52]]) {
        this._ob({ x: x + lx, z: z + lz, hx: 0.24, hz: 0.24, h: 2.5, hp: 45, kind: 'dlantern', sparks: war, colors: war ? [0x2a2f38, C.glow] : [0x7a4e2a, 0xffe08a], scrap: 1 }, (b) => {
          b.cyl(war ? 0x2a2f38 : 0x7a4e2a, 0.16, 0.2, 0.12, 6, 0, 0.06, 0);
          b.cyl(war ? 0x2a2f38 : 0x7a4e2a, 0.05, 0.05, 2.4, 5, 0, 1.2, 0);
          b.gball(war ? C.glow : 0xffe08a, war ? 2.4 : 1.8, 0.22, 0, 0, 2.5, 0);
        });
      }
      if (!at) {
        const fz = hz * 0.34;
        if (kind === 'hall') {
          const tw = Math.min(2.6, hx * 0.38);
          this._ob({ x, z: z + fz, hx: tw, hz: 0.62, h: 1.05, hp: 130, kind: 'dtable', sparks: war, colors: war ? [0x565e6e, 0x2a2f38] : [0xb07a44, 0xffffff, 0xd8442f], scrap: 4 }, (b) => {
            b.box(war ? 0x565e6e : 0xb07a44, tw * 2, 0.12, 1.24, 0, 0.9, 0);
            for (const sx of [-tw + 0.25, tw - 0.25]) for (const sz of [-0.48, 0.48]) b.cyl(war ? 0x2a2f38 : 0x7a4e2a, 0.07, 0.07, 0.9, 5, sx, 0.45, sz);
            for (let q = -2; q <= 2; q++) {
              const px = q * tw * 0.38;
              if (war) b.gbox(C.glow, 1.6, 0.46, 0.04, 0.3, px, 0.98, 0);
              else { b.cyl(0xffffff, 0.28, 0.28, 0.04, 9, px, 0.98, 0); b.ball([0xd8442f, 0xffd84a, 0x9ae06a][Math.abs(q) % 3], 0.14, 0, px, 1.1, 0); }
            }
          });
        } else if (kind === 'kitchen') {
          const kw = Math.min(2.2, hx * 0.34);
          this._ob({ x, z: z + fz, hx: kw, hz: 0.52, h: 1.35, hp: 160, kind: 'dfryer', leaves: 'burn', sparks: true, colors: war ? [0x565e6e, 0x2a2f38] : [0xd8dde4, 0x3a3a44, 0xffa040], scrap: 5 }, (b) => {
            b.box(war ? 0x565e6e : 0xd8dde4, kw * 2, 1.0, 1.0, 0, 0.5, 0);
            b.gbox(war ? C.glow : 0xffa040, war ? 2.2 : 1.6, kw * 1.25, 0.3, 0.06, 0, 0.5, 0.5);
            for (let q = -1; q <= 1; q++) b.cyl(war ? 0x2a2f38 : 0x3a3a44, 0.32, 0.28, 0.4, 9, q * kw * 0.55, 1.2, 0);
          });
        } else {
          this._ob({ x: x - hx * 0.28, z: z + fz, hx: 0.95, hz: 0.55, h: 1.05, hp: 75, kind: 'dflour', leaves: 'cloud', colors: war ? [0x6a7060, 0x4c5462] : [0xe6c890, 0xfff4e0], scrap: 3 }, (b) => {
            for (let q = 0; q < 5; q++) b.ball(war ? 0x6a7060 : 0xe6c890, 0.46, 0, -0.55 + (q % 3) * 0.55, 0.38 + (q > 2 ? 0.52 : 0), (q > 2 ? 0.14 : -0.05), 1.3, 0.8, 1);
          });
          this._ob({ x: x + hx * 0.32, z: z + fz, hx: 0.7, hz: 0.6, h: 1.2, hp: 90, kind: 'dcrate', colors: war ? [0x565e6e, C.trim] : [0xc98a4a, C.trim], scrap: 3 }, (b) => {
            b.box(war ? 0x565e6e : 0xc98a4a, 1.4, 1.2, 1.2, 0, 0.6, 0);
            b.box(C.trim, 1.44, 0.1, 1.24, 0, 0.6, 0);
          });
        }
      }
    }
    // walls: doors front and back, one in a side wall; each run is cut into sections that break on their own
    const sideDoor = sideOpen || (R0() < 0.5 ? 1 : -1), doors = /** @type {Record<string, number | undefined>} */ ({ zp: 0, zn: 0, [sideDoor > 0 ? 'xp' : 'xn']: 0 });
    B.doors = [{ x, z: z + hz, nx: 0, nz: 1 }, { x, z: z - hz, nx: 0, nz: -1 }, { x: x + sideDoor * hx, z, nx: sideDoor, nz: 0 }];
    if (at) { delete doors.zn; B.doors.splice(1, 1); } // the border building backs onto the edge: no back door
    for (const d of B.doors) { const ax = d.x + d.nx * 3, az = d.z + d.nz * 3; this._sweep(ax, az, 2, 2); if (this.world.plan) this.world.plan.claim('OBJ', { x: ax, z: az, r: 2.3 }, 0, 'doorway'); } // the ground outside each doorway stays open
    const seg = (ax, c, a0, a1) => { // a wall run along axis ax (0: along x at z=c, 1: along z at x=c) from a0 to a1
      const n = Math.max(1, Math.round((a1 - a0) / 3.6)), w = (a1 - a0) / n;
      for (let j = 0; j < n; j++) {
        const m = a0 + w * (j + 0.5), ox = ax ? c : m, oz = ax ? m : c, lx = ax ? WALL_T * 2 : w, lz = ax ? w : WALL_T * 2;
        B.walls.push(this._ob({ x: x + ox, z: z + oz, hx: lx / 2, hz: lz / 2, h: WALL_H, hp: 240, sturdy: true, wall: true, run: ax * 2 + (c > 0 ? 1 : 0), colors: [C.wall, C.trim] }, (b) => {
          b.box(C.wall, lx, WALL_H, lz, 0, WALL_H / 2, 0); b.box(C.trim, lx + 0.06, 0.3, lz + 0.06, 0, 0.15, 0); b.box(C.trim, lx + 0.06, 0.16, lz + 0.06, 0, WALL_H - 0.08, 0);
          if (w > 2.4) { if (war) b.gbox(C.glow, 1.6, ax ? 0.5 : 1.1, 0.3, ax ? 1.1 : 0.5, 0, 2.2, 0); else b.box(0xbfe6f5, ax ? 0.5 : 1.3, 0.9, ax ? 1.3 : 0.5, 0, 2.0, 0); }
          if (war) warWall(b, C, lx, lz, ax, WALL_H);
        }));
      }
    };
    const side = (ax, c, halfLen, door) => {
      if (door === undefined && at) { // the border building's blind walls back onto the edge: one solid piece each, drawn in one mesh (below)
        const lx = ax ? WALL_T * 2 : halfLen * 2, lz = ax ? halfLen * 2 : WALL_T * 2, ox = ax ? c : 0, oz = ax ? 0 : c; at.solid = at.solid || new Builder();
        at.solid.box(C.wall, lx, WALL_H, lz, ox, WALL_H / 2, oz); at.solid.box(C.trim, lx + 0.06, 0.3, lz + 0.06, ox, 0.15, oz); at.solid.box(C.trim, lx + 0.06, 0.16, lz + 0.06, ox, WALL_H - 0.08, oz);
        for (let q = -1; q <= 1; q += 2) { if (war) at.solid.gbox(C.glow, 1.6, ax ? 0.5 : 1.1, 0.3, ax ? 1.1 : 0.5, ox + (ax ? 0 : q * halfLen * 0.5), 2.2, oz + (ax ? q * halfLen * 0.5 : 0)); else at.solid.box(0xbfe6f5, ax ? 0.5 : 1.3, 0.9, ax ? 1.3 : 0.5, ox + (ax ? 0 : q * halfLen * 0.5), 2.0, oz + (ax ? q * halfLen * 0.5 : 0)); }
        this.world.obstacles.push({ x: x + ox, z: z + oz, hx: lx / 2, hz: lz / 2, h: WALL_H, alive: true, sturdy: true, wall: true, nobreak: true }); return; // (they carry the storeys above: they do not break)
      }
      if (door === undefined) { seg(ax, c, -halfLen, halfLen); return; }
      if (door - DOOR > -halfLen + 0.4) seg(ax, c, -halfLen, door - DOOR);
      if (door + DOOR < halfLen - 0.4) seg(ax, c, door + DOOR, halfLen);
      // door frame: lintel only, nothing to walk into
      const b = new Builder(), lx = ax ? WALL_T * 2 + 0.1 : DOOR * 2, lz = ax ? DOOR * 2 : WALL_T * 2 + 0.1;
      b.box(C.trim, lx, 0.36, lz, 0, WALL_H - 0.18, 0); if (war) b.gbox(C.glow, 2, ax ? 0.08 : DOOR * 1.6, 0.08, ax ? DOOR * 1.6 : 0.08, 0, WALL_H - 0.44, 0); else b.box(0xfffbe8, ax ? 0.5 : DOOR * 1.7, 0.5, ax ? DOOR * 1.7 : 0.5, 0, WALL_H + 0.22, 0);
      const m = b.build(); m.position.set(x + (ax ? c : door), 0, z + (ax ? door : c)); m.userData.dyn = true; this.game.scene.add(m); B.lintels.push({ m, ax, run: ax * 2 + (c > 0 ? 1 : 0) });
    };
    side(0, hz, hx, doors.zp); side(0, -hz, hx, doors.zn); side(1, hx, hz, doors.xp); side(1, -hx, hz, doors.xn);
    if (at && at.solid) { const m = at.solid.build(); m.position.set(x, 0, z); m.userData.dyn = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); this.game.scene.add(m); at.solid = null; }
    // a little furniture, all breakable (the border building keeps its floor for the strongbox: content.js)
    const n = at ? 1 : kind === 'hall' ? 4 : 3;
    for (let j = 0; j < n; j++) {
      const fx = (j % 2 ? 1 : -1) * hx * rand(0.55, 0.72), fz = (j < 2 ? -1 : 1) * hz * (j < 2 ? rand(0.12, 0.32) : rand(0.62, 0.72)), cw = rand(0.75, 1.15);
      this._ob({ x: x + fx, z: z + fz, hx: cw, hz: 0.52, h: 1.0, hp: 55, kind: 'dcrate', colors: [C.trim, C.wall] }, (b) => {
        if (kind === 'store') { b.box(war ? 0x5a5f48 : 0xc98a4a, cw * 2, 1.0, 1.1, 0, 0.5, 0); b.box(C.trim, cw * 2 + 0.05, 0.1, 1.15, 0, 0.5, 0); }
        else { b.box(C.wall, cw * 2, 0.8, 1.0, 0, 0.4, 0); b.box(C.trim, cw * 2 + 0.1, 0.12, 1.1, 0, 0.86, 0); if (!war) for (let q = 0; q < 3; q++) b.cyl([0xffd84a, 0xff8ab0, 0x8dd0ff][q], 0.16, 0.2, 0.22, 7, (q - 1) * cw * 0.6, 1.03, 0); else b.gbox(C.glow, 1.6, cw, 0.06, 0.3, 0, 0.95, 0); }
      });
    }
    // roof: lifts away when you are in or at the building
    { const b = new Builder();
      b.box(C.roof, hx * 2 + 0.9, 0.3, hz * 2 + 0.9, 0, 0.15, 0); b.box(C.trim, hx * 2 + 1.0, 0.12, hz * 2 + 1.0, 0, 0.02, 0);
      if (kind === 'hall') { for (let k = 0; k < 5; k++) b.box(k % 2 ? C.roof : C.trim, hx * 2 + 0.5 - k * 0.1, 0.34, hz * (1.6 - k * 0.36), 0, 0.46 + k * 0.32, 0); }
      else if (kind === 'kitchen') { b.box(C.trim, hx * 1.4, 0.5, hz * 1.2, 0, 0.55, 0); b.cyl(war ? 0x2a2f38 : 0xb0563a, 0.45, 0.55, 2.2, 8, hx * 0.5, 1.4, -hz * 0.4); b.cyl(war ? 0x2a2f38 : 0xb0563a, 0.3, 0.36, 1.5, 8, -hx * 0.5, 1.05, hz * 0.3); }
      else { for (let k = -2; k <= 2; k++) b.box(C.trim, 0.3, 0.36, hz * 2 + 0.6, k * hx * 0.42, 0.42, 0); b.box(war ? 0x5a5f48 : 0xc98a4a, 1.6, 1.1, 1.6, hx * 0.5, 0.85, hz * 0.3); }
      if (war) { b.gbox(C.glow, 2, 0.5, 0.3, 0.5, -hx + 0.8, 0.5, hz - 0.8); warRoof(b, C, hx, hz); }
      const m = b.build(); m.position.set(x, WALL_H, z); m.userData.dyn = true; this.game.scene.add(m); B.roof = m; }
    if (at) this._fortify(B); else this._roofHang(B);
    this.buildings.push(B); return B;
  }
  // What rests on what (destruct.js hang()). The roof rests on the wall sections: with more than half of them gone it comes down
  // into the room, sagging first; a door's lintel goes with the last section of its wall, or with the roof.
  _roofHang(B) {
    const D = this.game.level && this.game.level.destruct, C = B.C; if (!D || !D.hang || !B.walls.length || !B.roof) return;
    const n = B.walls.length, need = Math.ceil(n * 0.45);
    B.roofP = D.hang({
      mesh: B.roof, supports: B.walls, need, sagAt: need + 2, sagAng: 0.02, x: B.x, z: B.z, hx: B.hx + 0.45, hz: B.hz + 0.45, y0: WALL_H, y1: WALL_H + 1.4, colors: [C.roof, C.trim, C.wall], swing: false, tilt: 0.05, text: ['Roof down!', 'ROOF DOWN'],
      onFall: (p) => { B.roofDown = true; const r = B.roof; if (!r.visible || B.k > 0.25) r.visible = false; else { r.position.set(B.x, WALL_H, B.z); r.scale.set(1, 1, 1); } p._p0 = null; p._r0 = null; },
      onDown: () => { B.roof = null; },
    });
    for (const L of B.lintels) D.hang({ mesh: L.m, supports: B.walls.filter((w) => w.run === L.run), need: 1, with: B.roofP, x: L.m.position.x, z: L.m.position.z, hx: L.ax ? 0.35 : DOOR, hz: L.ax ? DOOR : 0.35, y0: WALL_H - 0.4, y1: WALL_H + 0.5, colors: [C.trim, C.wall], quiet: true, swing: false, tilt: 0.1 });
  }
  // A building that carries storeys above it (the one at the far edge) keeps its walls: they cannot be broken, and are built to look it,
  // with a buttress at every joint and a heavy footing.
  _fortify(B) {
    if (B.fort || !B.walls.length) return; B.fort = true;
    const war = this.war, b = new Builder(), c1 = war ? 0x2a2f38 : 0x9a8a78, c2 = war ? 0x3c434e : 0xb8a894, seen = new Set();
    const post = (px, pz) => { const k = Math.round(px * 4) + ':' + Math.round(pz * 4); if (seen.has(k)) return; seen.add(k); b.box(c2, 0.62, WALL_H + 0.1, 0.62, px, (WALL_H + 0.1) / 2, pz); b.box(c1, 0.8, 0.5, 0.8, px, 0.25, pz); b.box(c1, 0.74, 0.22, 0.74, px, WALL_H - 0.02, pz); };
    for (const w of B.walls) {
      w.hp = 1e9; w.hp0 = 1e9; w.nobreak = true;
      const lx = w.hx > w.hz; post(w.x - B.x - (lx ? w.hx : 0), w.z - B.z - (lx ? 0 : w.hz)); post(w.x - B.x + (lx ? w.hx : 0), w.z - B.z + (lx ? 0 : w.hz));
      b.box(c1, w.hx * 2 + 0.16, 0.42, w.hz * 2 + 0.16, w.x - B.x, 0.21, w.z - B.z);
    }
    const m = b.build(); m.position.set(B.x, 0, B.z); m.userData.dyn = true; m.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); this.game.scene.add(m);
    const D = this.game.level && this.game.level.destruct; if (D && B.roofP) { const i = D.hung.indexOf(B.roofP); if (i >= 0 && B.roofP.state === 0) D.hung.splice(i, 1); for (let j = D.hung.length - 1; j >= 0; j--) if (D.hung[j].with === B.roofP && D.hung[j].state === 0) D.hung.splice(j, 1); B.roofP = null; }
  }
  // A bridge deck rests on its four posts. One gone: it sags to that side. Two gone: it comes down, carrying whoever is on it.
  _deckHang(d, C) {
    const D = this.game.level && this.game.level.destruct; if (!D || !D.hang || !d.posts.length || !d.mesh) return;
    const y = d.y, alongX = d.hx > d.hz;
    d.hung = D.hang({
      mesh: d.mesh, supports: d.posts, need: d.posts.length - 1, x: d.x, z: d.z, hx: d.hx, hz: d.hz, y0: y - 0.4, y1: y + 0.9, colors: [C.top, C.side, C.trim], swing: false, tilt: 0, sagPose: false, quiet: true, wait: 0.5, dmg: 220, pdmg: 60,
      onSag: (p) => { const lost = d.posts.find((q) => !q.alive) || d, s = (alongX ? lost.z - d.z : lost.x - d.x) >= 0 ? 1 : -1; D._pose(p, alongX ? 1 : 0, alongX ? 0 : 1, (alongX ? s : -s) * 0.05, d.x, y, d.z, 0.06); this.game.floatText(d.x, y + 2, d.z, this.war ? 'SPAN UNSTABLE' : 'The bridge is wobbling!', this.war ? 'grim' : 'cozy'); this.game.audio.play('break', { vol: 0.4 }); },
      onFall: () => { d.falling = true; this.game.audio.play('rumble', { vol: 0.6 }); },
      onDrop: (p, k) => { d.y = y * (1 - 0.94 * k); },
      onDown: () => this._deckDown(d),
    });
  }
  // The building the point is in (walls included), if any.
  buildingAt(x, z, m = 0) { for (const B of this.buildings) if (Math.abs(x - B.x) < B.hx + m && Math.abs(z - B.z) < B.hz + m) return B; return null; }

  // ------------------------------------------------------------------ decks
  _deckMesh(d, C) {
    const b = new Builder(), w = d.hx * 2, l = d.hz * 2;
    if (d.bridge) { b.box(C.top, w, 0.3, l, 0, d.y - 0.15, 0); b.box(C.trim, w + 0.1, 0.12, l + 0.24, 0, d.y - 0.34, 0); }
    else { b.box(C.side, w, d.y - 0.1, l, 0, (d.y - 0.1) / 2, 0); b.box(C.top, w + 0.16, 0.14, l + 0.16, 0, d.y - 0.07, 0); b.box(C.trim, w + 0.2, 0.2, l + 0.2, 0, 0.1, 0); terraceDress(b, d, C, this.war, this.game); }
    for (const r of d.ramps) { // a sloped plank with cleats
      const along = r.dir[0] ? r.hx * 2 : r.hz * 2, wid = r.dir[0] ? r.hz * 2 : r.hx * 2, len = Math.hypot(along, d.y), ang = Math.atan2(d.y, along);
      const rx = r.x - d.x, rz = r.z - d.z;
      if (r.dir[0]) { b.box(C.top, len, 0.2, wid, rx, d.y / 2 - 0.1, rz, 0, 0, r.dir[0] * ang); for (let k = 1; k < 6; k++) { const t = k / 6; b.box(C.trim, 0.14, 0.08, wid, rx + r.dir[0] * (t - 0.5) * along, t * d.y + 0.02, rz, 0, 0, r.dir[0] * ang); } }
      else { b.box(C.top, wid, 0.2, len, rx, d.y / 2 - 0.1, rz, -r.dir[1] * ang, 0, 0); for (let k = 1; k < 6; k++) { const t = k / 6; b.box(C.trim, wid, 0.08, 0.14, rx, t * d.y + 0.02, rz + r.dir[1] * (t - 0.5) * along, -r.dir[1] * ang, 0, 0); } }
      if (d.bridge) for (const s of [-1, 1]) { // side stringers so the ramp reads as solid from the side
        if (r.dir[0]) b.box(C.trim, len, 0.34, 0.14, rx, d.y / 2 + 0.12, rz + s * (wid / 2), 0, 0, r.dir[0] * ang); else b.box(C.trim, 0.14, 0.34, len, rx + s * (wid / 2), d.y / 2 + 0.12, rz, -r.dir[1] * ang, 0, 0);
      }
    }
    if (d.bridge) { // hand rails (you can still step off the side: it is a drop)
      const alongX = d.hx > d.hz;
      for (const s of [-1, 1]) { if (alongX) { b.box(C.trim, w, 0.1, 0.1, 0, d.y + 0.8, s * (d.hz - 0.05)); for (let k = -3; k <= 3; k++) b.box(C.trim, 0.1, 0.8, 0.1, (k / 3) * (d.hx - 0.1), d.y + 0.4, s * (d.hz - 0.05)); } else { b.box(C.trim, 0.1, 0.1, l, s * (d.hx - 0.05), d.y + 0.8, 0); for (let k = -3; k <= 3; k++) b.box(C.trim, 0.1, 0.8, 0.1, s * (d.hx - 0.05), d.y + 0.4, (k / 3) * (d.hz - 0.1)); } }
      if (this.war) b.gbox(0xffb02e, 1.8, alongX ? w * 0.8 : 0.1, 0.06, alongX ? 0.1 : l * 0.8, 0, d.y - 0.42, 0);
      else for (let k = -2; k <= 2; k++) b.box([0xff5a7a, 0xffd84a, 0x6fd0ff][(k + 2) % 3], alongX ? 0.5 : 0.04, 0.4, alongX ? 0.04 : 0.5, alongX ? (k / 2.5) * d.hx : d.hx, d.y - 0.6, alongX ? d.hz : (k / 2.5) * d.hz);
    }
    const m = b.build(); m.position.set(d.x, 0, d.z); m.userData.dyn = true; this.game.scene.add(m); d.mesh = m; // (dyn: its own thing, never cut up as part of the level)
  }
  _terrace() {
    const hx = rand(4.6, 6), hz = rand(3.8, 5), p = this._spot(hx + 5.5, hz + 5.5); if (!p) return;
    const { x, z } = p, war = this.war, y = TERRACE_Y;
    this._sweep(x, z, hx + 5, hz + 5); this._claim({ x, z, hx: hx + 4.6, hz: hz + 4.6, tag: 'terrace' }, 0.5);
    const C = war ? { top: 0x4a5160, side: 0x33383f, trim: 0x23272e } : { top: 0xf2e2c2, side: 0xd9b98c, trim: 0xb06a2a };
    /** @type {any} */
    const d = { x, z, hx, hz, y, bridge: false, ramps: [], posts: [] };
    const rl = 2.2, rw = 1.9, a = Math.random() < 0.5 ? 1 : -1, c = Math.random() < 0.5 ? 1 : -1;
    d.ramps.push({ x: x + a * (hx + rl), z, hx: rl, hz: rw, dir: [-a, 0] });
    d.ramps.push({ x, z: z + c * (hz + rl), hx: rw, hz: rl, dir: [0, -c] });
    this._deckMesh(d, C);
    // railings: low enough to shoot over, they keep feet (and the path finding) off the edges; gaps at the ramps
    const rail = (ox, oz, lx, lz) => this._ob({ x: x + ox, z: z + oz, hx: lx / 2, hz: lz / 2, h: 0.75, hp: 70, y0: 0, colors: [C.trim, C.top] }, (b) => {
      b.box(C.trim, lx, 0.1, lz, 0, y + 0.7, 0); const n = Math.max(2, Math.round(Math.max(lx, lz) / 1.2));
      for (let k = 0; k < n; k++) { const t = n > 1 ? k / (n - 1) - 0.5 : 0; b.box(C.trim, 0.12, 0.7, 0.12, lx > lz ? t * (lx - 0.12) : 0, y + 0.35, lx > lz ? 0 : t * (lz - 0.12)); }
    });
    const edge = (ax, s, halfLen, gap) => { // an edge at +-s with an optional gap at the middle
      const off = s * ((ax ? hx : hz) - 0.08);
      const put = (a0, a1) => { if (a1 - a0 < 0.3) return; const m = (a0 + a1) / 2; if (ax) rail(off, m, 0.16, a1 - a0); else rail(m, off, a1 - a0, 0.16); };
      if (gap) { put(-halfLen, -rw); put(rw, halfLen); } else put(-halfLen, halfLen);
    };
    edge(1, 1, hz, a > 0); edge(1, -1, hz, a < 0); edge(0, 1, hx, c > 0); edge(0, -1, hx, c < 0);
    for (const r of d.ramps) for (const s of [-1, 1]) { // ramp sides
      if (r.dir[0]) this.world.obstacles.push({ x: r.x, z: r.z + s * (r.hz + 0.06), hx: r.hx, hz: 0.08, h: 0.6, alive: true, nobreak: true }); else this.world.obstacles.push({ x: r.x + s * (r.hx + 0.06), z: r.z, hx: 0.08, hz: r.hz, h: 0.6, alive: true, nobreak: true }); // (part of the terrace, which stays)
    }
    // something worth climbing for
    { const b = new Builder(); if (war) { b.box(0x5a5f48, 1.1, 0.8, 1.1, 0, 0.4, 0); b.gbox(0x4affc8, 2, 0.5, 0.1, 0.5, 0, 0.86, 0); } else { b.cyl(0xb0563a, 0.5, 0.4, 0.6, 8, 0, 0.3, 0); b.cyl(0x4f9a3a, 0.7, 0.5, 0.7, 7, 0, 0.9, 0); b.cyl(0xff8ab0, 0.3, 0.2, 0.3, 6, 0.2, 1.3, 0.1); }
      const px = x - a * (hx - 1), pz = z - c * (hz - 1), m = b.build(); m.position.set(px, y, pz); this.game.scene.add(m);
      this.world.obstacles.push({ x: px, z: pz, hx: 0.55, hz: 0.55, h: 0.95, y0: y, alive: true, hp: 75, mesh: m, scrap: 8, sparks: war, colors: war ? [0x5a5f48, 0x4affc8] : [0xb0563a, 0x4f9a3a, 0xff8ab0] }); }
    this.decks.push(d);
  }
  _bridge() {
    const W = this.world, b = this.b, war = this.war, dl = 8, rl = 5, hw = 2.3; // deck half length, ramp half length, half width
    const cands = [];
    for (const f of [0.42, -0.42, 0.62, -0.62, 0.25, -0.25]) { cands.push({ ax: 0, x: 0, z: f * (f > 0 ? b.z1 : -b.z0) }); cands.push({ ax: 1, x: f * (f > 0 ? b.x1 : -b.x0), z: 0 }); }
    const PL = W.plan, TL = W.tramLine, pri = [];
    if (TL && (Math.abs(TL.dx) < 0.01 || Math.abs(TL.dz) < 0.01)) for (const f of [0.5, 0.34, 0.66, 0.22, 0.78]) pri.push({ ax: Math.abs(TL.dx) > 0.5 ? 1 : 0, x: TL.ax + TL.dx * TL.len * f, z: TL.az + TL.dz * TL.len * f, over: true });
    if (PL) for (const d of W.districts || []) for (const [ox, oz, ax] of [[0, 14, 0], [0, -14, 0], [14, 0, 1], [-14, 0, 1]]) cands.push({ ax, x: d.x + ox, z: d.z + oz });
    for (const c of [...pri, ...cands.sort(() => Math.random() - 0.5)]) {
      const ax = c.ax, tot = dl + rl * 2, hx = ax ? hw : tot, hz = ax ? tot : hw;
      let ok = true;
      for (const t of [-1, -0.5, 0, 0.5, 1]) if (!this.in(c.x + (ax ? 0 : t * (tot + 2)), c.z + (ax ? t * (tot + 2) : 0))) ok = false;
      const cc = W.center || [0, 0]; if (Math.abs(c.x - cc[0]) < hx + 10 && Math.abs(c.z - cc[1]) < hz + 10) ok = false;
      if (this.spawn && Math.abs(c.x - this.spawn.x) < hx + 4 && Math.abs(c.z - this.spawn.z) < hz + 4) ok = false;
      if (!ok || !this._clear(c.x, c.z, ax ? hw : dl, ax ? dl : hw, BRIDGE_Y - 0.6)) continue; // nothing tall under the span
      const ends = [-1, 1].map((s) => ({ x: c.x + (ax ? 0 : s * (dl + rl)), z: c.z + (ax ? s * (dl + rl) : 0), s }));
      if (!ends.every((e) => this._clear(e.x, e.z, ax ? hw : rl, ax ? rl : hw))) continue;
      if (PL) { // ramps land on open ground; the span may pass over a route or the track, nothing else
        if (ends.some((e) => PL.hit({ x: e.x, z: e.z, hx: ax ? hw : rl, hz: ax ? rl : hw }, 0.6, 127) || (W.corridor && W.corridor(e.x, e.z, 1)))) continue;
        const deck = { x: c.x, z: c.z, hx: ax ? hw : dl, hz: ax ? dl : hw };
        if (PL.hit(deck, 0, 4 | 8 | 16 | 32)) continue;
        // a route may pass under the span, between the posts: no post stands in the way itself
        if ([-1, 1].some((s) => [-1, 1].some((q) => PL.hit({ x: c.x + (ax ? q * (hw - 0.3) : s * (dl - 0.4)), z: c.z + (ax ? s * (dl - 0.4) : q * (hw - 0.3)), r: 0.7 }, 0, 128)))) continue;
        if (PL.hit(deck, 0, 2)) { const uv = PL.tramUV(c.x, c.z), perp = TL && (ax ? Math.abs(TL.dx) > 0.99 : Math.abs(TL.dz) > 0.99); if (!perp || Math.abs(uv.v) > 1.3 || uv.u < 12 || uv.u > TL.len - 12) continue; }
      }
      for (const e of ends) this._sweep(e.x, e.z, ax ? hw + 0.4 : rl + 0.4, ax ? rl + 0.4 : hw + 0.4);
      /** @type {any} */
      const d = { x: c.x, z: c.z, hx: ax ? hw : dl, hz: ax ? dl : hw, y: BRIDGE_Y, bridge: true, ramps: [], posts: [] };
      for (const e of ends) d.ramps.push({ x: e.x, z: e.z, hx: ax ? hw : rl, hz: ax ? rl : hw, dir: ax ? [0, -e.s] : [-e.s, 0] });
      const C = war ? { top: 0x4a5160, side: 0x33383f, trim: 0x23272e } : { top: 0xc98a4a, side: 0xb06a2a, trim: 0x8a4f22 };
      this._deckMesh(d, C);
      for (const s of [-1, 1]) for (const q of [-1, 1]) { // four posts hold it up; lose two and it comes down
        const ox = ax ? q * (hw - 0.3) : s * (dl - 0.4), oz = ax ? s * (dl - 0.4) : q * (hw - 0.3);
        d.posts.push(this._ob({ x: c.x + ox, z: c.z + oz, hx: 0.34, hz: 0.34, h: BRIDGE_Y, hp: 320, sturdy: true, post: true, colors: [C.side, C.trim] }, (bb) => { bb.box(C.side, 0.6, BRIDGE_Y - 0.3, 0.6, 0, (BRIDGE_Y - 0.3) / 2, 0); bb.box(C.trim, 0.8, 0.3, 0.8, 0, 0.15, 0); bb.box(C.trim, 0.8, 0.2, 0.8, 0, BRIDGE_Y - 0.5, 0); }));
      }
      this._deckHang(d, C);
      this.used.push({ x: c.x, z: c.z, hx, hz }); if (PL) for (const e of ends) PL.claim('BIG', { x: e.x, z: e.z, hx: ax ? hw : rl, hz: ax ? rl : hw }, 0.6, 'bridge ramp'); this.decks.push(d); this.bridge = d;
      return;
    }
  }
  // Height of the surface under (x, z) for something whose feet are at fromY. A bridge only carries what is already up on it
  // (or walking up its ramp); everything else passes underneath.
  heightAt(x, z, fromY = 0) {
    let best = this._spanY ? this._spanY(x, z) : 0; if (!(fromY > 0)) fromY = 0;
    if (this._stepY) { const hs = this._stepY(x, z); if (hs > best) best = hs; } // stepped terraces and courts built with the level (world.js "height")
    const ds = this.decks;
    for (let i = 0; i < ds.length; i++) {
      const d = ds[i]; if (d.dead) continue;
      if (Math.abs(x - d.x) <= d.hx && Math.abs(z - d.z) <= d.hz) { if ((!d.bridge || fromY >= d.y - 1.3) && d.y > best) best = d.y; continue; }
      for (let j = 0; j < d.ramps.length; j++) {
        const r = d.ramps[j]; if (Math.abs(x - r.x) > r.hx || Math.abs(z - r.z) > r.hz) continue;
        const t = r.dir[0] ? ((x - r.x) * r.dir[0]) / (2 * r.hx) + 0.5 : ((z - r.z) * r.dir[1]) / (2 * r.hz) + 0.5, h = d.y * clamp(t, 0, 1);
        if ((!d.bridge || fromY >= h - 1.3) && h > best) best = h;
      }
    }
    return best;
  }
  // A hostile heading for a player who is up on a bridge: walk to the foot of the nearer ramp, up its middle, then along the deck.
  // Returns true (and a direction in `out`) when it has taken over the steering. About two in three hostiles bother; the rest shoot from below.
  climb(e, tx, tz, out) {
    const p = this.game.player; if (!p || !p.alive || (p.gy || 0) < 2.2 || Math.abs(tx - p.x) + Math.abs(tz - p.z) > 3) return false;
    if (e._climber === undefined) e._climber = Math.random() < 0.66; if (!e._climber) return false;
    let d = null; for (const k of this.decks) { if (!k.bridge || k.dead) continue; if (Math.abs(p.x - k.x) <= k.hx + 0.5 && Math.abs(p.z - k.z) <= k.hz + 0.5) { d = k; break; } for (const r of k.ramps) if (Math.abs(p.x - r.x) <= r.hx && Math.abs(p.z - r.z) <= r.hz) { d = k; break; } if (d) break; }
    if (!d || !d.ramps.length) return false;
    const go = (x, z) => { const dx = x - e.x, dz = z - e.z, l = Math.hypot(dx, dz) || 1; out.x = dx / l; out.z = dz / l; return true; };
    if ((e.gy || 0) > d.y - 1.3 && Math.abs(e.x - d.x) <= d.hx && Math.abs(e.z - d.z) <= d.hz) { // on the deck: keep to the middle of it on the way over
      const alongX = d.hx > d.hz; return alongX ? go(tx, d.z + clamp(tz - d.z, -d.hz * 0.5, d.hz * 0.5)) : go(d.x + clamp(tx - d.x, -d.hx * 0.5, d.hx * 0.5), tz);
    }
    let best = null, bd = 1e9; for (const r of d.ramps) { const lx = r.x - r.dir[0] * (r.hx + 1.6), lz = r.z - r.dir[1] * (r.hz + 1.6), q = (lx - e.x) * (lx - e.x) + (lz - e.z) * (lz - e.z); if (q < bd) { bd = q; best = r; } }
    const r = best, topX = r.x + r.dir[0] * (r.hx + 1.2), topZ = r.z + r.dir[1] * (r.hz + 1.2);
    if (Math.abs(e.x - r.x) <= r.hx + 0.3 && Math.abs(e.z - r.z) <= r.hz + 0.3) return go(topX, topZ); // on the ramp: straight up the middle
    const lx = r.x - r.dir[0] * (r.hx + 1.6), lz = r.z - r.dir[1] * (r.hz + 1.6);
    if (bd < 9) return go(r.x, r.z);
    const W = this.world; if (W.navDir) { W.navDir(e.x, e.z, lx, lz, out); if (isFinite(out.x) && isFinite(out.z) && (out.x || out.z)) return true; }
    return go(lx, lz);
  }

  // A moving platform: a low deck with no ramps that shuttles along a marked run and carries whoever stands on it (step on from the ground).
  addPlatform(len = 20) {
    const hx = 3, hz = 2.5, war = this.war, y = 0.8;
    for (let tries = 0; tries < 60; tries++) {
      const p = this._spot(hx + 1, hz + 1, 40); if (!p) return null;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => Math.random() - 0.5); let ok = null;
      for (const [dx, dz] of dirs) { let good = true; for (let t = 4; t <= len; t += 3) { const x = p.x + dx * t, z = p.z + dz * t; if (!this._free(x, z, hx, hz, 1)) { good = false; break; } } if (good) { ok = [dx, dz]; break; } }
      if (!ok) continue;
      const [dx, dz] = ok, ax = dx ? hx : hz, az = dx ? hz : hx; // long side along the run
      for (let t = 0; t <= len; t += 3) this._sweep(p.x + dx * t, p.z + dz * t, ax + 0.4, az + 0.4);
      this._claim({ x: p.x + dx * len / 2, z: p.z + dz * len / 2, hx: (dx ? len / 2 : 0) + ax + 1, hz: (dz ? len / 2 : 0) + az + 1, tag: 'platform' }, 0);
      const C = war ? { top: 0x4a5160, side: 0x2b3038, trim: 0xffb02e } : { top: 0xfff2d8, side: 0x6fb8d8, trim: 0xff8a5a };
      const d = { x: p.x, z: p.z, hx: ax, hz: az, y, bridge: false, ramps: [], posts: [], moving: true, x0: p.x, z0: p.z, dx, dz, len, u: 0, v: 1, wait: 1.2 };
      this._deckMesh(d, C); d.mesh.userData.dyn = true;
      { // wheels and a lamp on the platform; a dashed track on the ground
        const b = new Builder(); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0x22252b, 0.34, 0.34, 0.3, 10, sx * (ax - 0.5), 0.34, sz * (az + 0.05), Math.PI / 2, 0, 0);
        if (war) b.gbox(0xffb02e, 2, 0.3, 0.3, 0.3, ax - 0.3, y + 0.15, az - 0.3); else { b.cyl(0xffffff, 0.06, 0.06, 1.2, 6, ax - 0.3, y + 0.6, az - 0.3); b.gball(0xffd84a, 1.6, 0.2, 0, ax - 0.3, y + 1.3, az - 0.3); }
        const m = b.build(); m.userData.dyn = true; d.mesh.add(m);
        const tb = new Builder(); for (let t = 0; t <= len; t += 2) tb.box(war ? 0xffb02e : 0xff8a5a, dx ? 1 : 0.18, 0.03, dx ? 0.18 : 1, p.x + dx * t, 0.021, p.z + dz * t);
        const tm = tb.build(); tm.userData.dyn = true; this.game.scene.add(tm); d.track = tm;
      }
      this.decks.push(d); this.plats.push(d);
      return d;
    }
    return null;
  }
  _platTick(dt) {
    const g = this.game;
    for (const d of this.plats) {
      if (d.dead) continue;
      if (d.wait > 0) { d.wait -= dt; continue; }
      let u = d.u + d.v * 4.2 * dt; if (u >= d.len) { u = d.len; d.v = -1; d.wait = 1.6; } else if (u <= 0) { u = 0; d.v = 1; d.wait = 1.6; }
      const nx = d.x0 + d.dx * u, nz = d.z0 + d.dz * u, mx = nx - d.x, mz = nz - d.z;
      const carry = (e) => { if (!e || e.alive === false || (e.def && e.def.fly)) return; if (Math.abs(e.x - d.x) <= d.hx && Math.abs(e.z - d.z) <= d.hz && (e.gy || 0) > d.y - 0.45 && (e.gy || 0) < d.y + 0.6) { e.x += mx; e.z += mz; } };
      carry(g.player); for (const e of g.enemies) carry(e); if (g.allies && g.allies.list) for (const a of g.allies.list) carry(a);
      d.u = u; d.x = nx; d.z = nz; d.mesh.position.set(nx, 0, nz);
    }
  }

  // True when the point is underneath a standing bridge deck (cover from above).
  under(x, z, y) { for (const d of this.decks) if (d.bridge && !d.dead && y < d.y - 1.3 && Math.abs(x - d.x) <= d.hx && Math.abs(z - d.z) <= d.hz) return true; return false; }
  // Bring a bridge down: whatever is on it falls, whatever is under it is crushed.
  // A deck that hangs on its posts (see _deckHang) only has posts knocked out here: it then sags and falls by the same rules as
  // everything else that is held up, and _deckDown finishes the job when it lands.
  collapseDeck(d) {
    if (!d || d.dead) return;
    if (d.hung) { let n = d.posts.filter((p) => p.alive).length; for (const p of d.posts) if (p.alive && n > d.posts.length - 2) { n--; if (this.world.removeObstacle) this.world.removeObstacle(p); else p.alive = false; } return; }
    this._deckDown(d);
  }
  _deckDown(d) {
    if (!d || d.dead) return; d.dead = true; d.falling = false;
    const g = this.game, fx = g.fx, war = this.war, hung = !!d.hung;
    if (d.mesh && !hung) { g.scene.remove(d.mesh); d.mesh.traverse((o) => o.geometry && o.geometry.dispose()); } d.mesh = null; // (a hung deck's mesh fell with it and is cleared away by destruct.js)
    for (const p of d.posts) if (p.alive) { p.alive = false; if (p.mesh) { p.mesh.traverse((m) => m.geometry && m.geometry.dispose()); g.scene.remove(p.mesh); } } // (the routes are worked out again once, below)
    const alongX = d.hx > d.hz, n = 7;
    for (let i = 0; i < n; i++) { const t = (i / (n - 1) - 0.5) * 2, x = d.x + (alongX ? t * d.hx : rand(-1, 1)), z = d.z + (alongX ? rand(-1, 1) : t * d.hz); fx.dust(x, z, 6, 0.6, 4); if (fx.ring) fx.ring(x, z, 0.4, 3, 0.35, war ? 0xff8a3a : 0xffffff, 1.6, 0.1); if (fx.splat) fx.splat(x, z, 1.6, war ? 0x1a1a1a : 0xc98a4a); }
    fx.shake(0.7); g.audio.play('explode', { vol: 0.8 }); g.audio.play('rumble', { vol: 0.6 });
    if (!hung) { // (a hung deck has already crushed what was under it, sparing whoever rode it down)
      for (const e of g.enemyTargets) if (e.alive && Math.abs(e.x - d.x) < d.hx + 1 && Math.abs(e.z - d.z) < d.hz + 1) g.damage(e, 220, { x: e.x, z: e.z, y: 1.5, kind: 'crush' });
      const pl = g.player; if (pl && pl.alive && Math.abs(pl.x - d.x) < d.hx + 0.5 && Math.abs(pl.z - d.z) < d.hz + 0.5 && (pl.gy || 0) < d.y - 1.3) pl.takeDamage(60, { dx: 0, dz: 0 });
    }
    g.banner(war ? 'SPAN DOWN' : 'The bridge is down!', 'warn', 1.6);
    // the wreck stays as low cover across the road (never on a route, the track or a goal: the way under the span stays open)
    const PL = this.world.plan;
    for (let i = 0; i < 3; i++) { const t = (i - 1) * 0.6, x = d.x + (alongX ? t * d.hx : 0), z = d.z + (alongX ? 0 : t * d.hz), w = alongX ? d.hx * 0.24 : d.hz * 0.8, l = alongX ? d.hz * 0.8 : d.hx * 0.24;
      if (PL && PL.hit({ x, z, hx: w + 1.5, hz: l + 1.5 }, 0, 1 | 2 | 4 | 8 | 16)) continue;
      if (g.level && g.level.clearOf && !g.level.clearOf(x, z, w, l)) continue; // (nor on an objective, a machine or a bounce pad)
      this._ob({ x, z, hx: w, hz: l, h: 1.3, hp: 140, isRubble: true, colors: [0x8a8f98, 0x5a5f68] }, (b) => { b.box(war ? 0x4a5160 : 0xc98a4a, w * 2, 0.5, l * 2, 0, 0.3, 0, rand(-0.12, 0.12), rand(-0.2, 0.2), rand(-0.12, 0.12)); b.box(war ? 0x33383f : 0xb06a2a, w * 1.4, 0.5, l * 1.3, rand(-0.3, 0.3), 0.75, 0, rand(-0.2, 0.2), rand(-0.4, 0.4), rand(-0.2, 0.2)); }); }
    if (this.world.navDirty) this.world.navDirty(); else if (this.world.rebuildNav) this.world.rebuildNav();
  }

  // ------------------------------------------------------------------ traversal
  _zips() {
    const war = this.war, b = this.b, span = Math.min(b.x1 - b.x0, b.z1 - b.z0);
    const tower = (x, z) => {
      this._sweep(x, z, 1.2, 1.2);
      this._ob({ x, z, hx: 0.36, hz: 0.36, h: ZIP_Y, nobreak: true, colors: [0x8a8f98] }, (bb) => { // cannot be destroyed: a fallen tower left its cable hanging in the air
        bb.cyl(war ? 0x3c4148 : 0xb06a2a, 0.2, 0.3, ZIP_Y + 0.6, 7, 0, (ZIP_Y + 0.6) / 2, 0); bb.cyl(war ? 0x23272e : 0x8a4f22, 0.7, 0.8, 0.2, 8, 0, 0.1, 0); bb.box(war ? 0x23272e : 0xd8442f, 1.3, 0.14, 0.3, 0, ZIP_Y + 0.5, 0);
        if (war) bb.gbox(0x4affc8, 2.2, 0.26, 0.26, 0.26, 0, ZIP_Y + 0.9, 0); else { bb.cyl(0xffd84a, 0.34, 0.34, 0.12, 8, 0, ZIP_Y + 0.86, 0); bb.box(0xfffbe8, 0.5, 0.6, 0.04, 0.5, ZIP_Y + 0.1, 0); }
        bb.torus && bb.torus(war ? 0x4affc8 : 0xffd84a, 1.5, 0.05, 0, 0.06, 0);
      });
      this._claim({ x, z, hx: 1, hz: 1, tag: 'zip tower' }, 0.5);
    };
    const spot = () => { for (let i = 0; i < 60; i++) { const x = rand(b.x0 + 8, b.x1 - 8), z = rand(b.z0 + 8, b.z1 - 8); if (this._free(x, z, 1.4, 1.4, 2)) return { x, z }; } return null; };
    for (let n = 0; n < 2; n++) {
      /** @type {any} */ let best = null;
      for (let i = 0; i < 24 && !best; i++) { const a = spot(), c = spot(); if (!a || !c) break; const L = Math.hypot(a.x - c.x, a.z - c.z); if (L > span * 0.3 && L < span * 0.75 && (!this.world.reachable || (this.world.reachable(a.x, a.z, c.x, c.z) && (!this.spawn || this.world.reachable(this.spawn.x, this.spawn.z, a.x, a.z))))) best = { a, b: c, L }; }
      if (!best) continue;
      tower(best.a.x, best.a.z); tower(best.b.x, best.b.z);
      const bb = new Builder(), ang = Math.atan2(best.b.x - best.a.x, best.b.z - best.a.z);
      bb.box(war ? 0x9aa0aa : 0x6a4a3a, 0.07, 0.07, best.L, 0, 0, 0, 0, ang, 0);
      const m = bb.build(); m.position.set((best.a.x + best.b.x) / 2, ZIP_Y + 0.5, (best.a.z + best.b.z) / 2); this.game.scene.add(m);
      this.zips.push(best);
    }
  }
  _pads(extra) { // more bounce pads, out at the far ends of the long routes (extra: points the director wants one at, on the long legs to the objective)
    const Z = this.game.zones; if (!Z || !Z.pads) return;
    const b = this.b, pts = extra || [[b.x0 * 0.78, b.z0 * 0.78], [b.x1 * 0.78, b.z1 * 0.78], [b.x0 * 0.78, b.z1 * 0.78], [b.x1 * 0.78, b.z0 * 0.78], [b.x0 * 0.5, (W_AV(this.world))], [b.x1 * 0.5, -(W_AV(this.world))]];
    for (const [px, pz] of pts) {
      let x = px, z = pz, ok = false;
      for (let i = 0; i < 12 && !ok; i++) { ok = this.in(x, z) && this._clear(x, z, 1.5, 1.5) && !this.buildingAt(x, z, 2) && this.heightAt(x, z, 99) === 0 && !(this.world.plan && (this.world.plan.hit({ x, z, r: 1.7 }, 0, 2 | 4 | 8 | 16 | 32) || this.world.plan.hit({ x, z, r: 15 }, 0, 4))); if (!ok) { x = px + rand(-6, 6); z = pz + rand(-6, 6); } }
      if (!ok) continue;
      this._sweep(x, z, 1.5, 1.5); if (this.world.plan) this.world.plan.claim('OBJ', { x, z, r: 1.7 }, 0, 'bounce pad');
      Z.addPad(x, z);
    }
  }

  // The point the player should be heading for right now (objective, runaway, convoy, boss), or null.
  goal() {
    const g = this.game, p = g.player; if (!p) return null;
    if (typeof g.goalPoint === 'function') { const q = g.goalPoint(); if (q) return q; }
    const O = g.obj || {}, cand = [];
    const add = (o) => { if (!o) return; if (o.grp && o.grp.visible !== false && o.grp.parent) cand.push({ x: o.grp.position.x, z: o.grp.position.z }); else if (o.isObject3D && o.visible && o.parent && o.parent.type === 'Scene') cand.push({ x: o.position.x, z: o.position.z }); };
    if (!O.done) for (const k in O) { const v = O[k]; if (!v || typeof v !== 'object') continue; if (Array.isArray(v)) v.forEach(add); else add(v); }
    if (g.convoy && g.convoy.alive !== false && typeof g.convoy.x === 'number' && O.type === 'escort') cand.push({ x: g.convoy.x, z: g.convoy.z });
    for (const r of g.runners || []) if (r.alive) cand.push({ x: r.x, z: r.z });
    if (g.boss && g.boss.alive) cand.push({ x: g.boss.x, z: g.boss.z });
    if (!cand.length && g.state === 'play') { let n = 0, last = null; for (const e of g.enemies) if (e.alive) { n++; last = e; } if (n > 0 && n <= 3) cand.push({ x: last.x, z: last.z }); }
    let best = null, bd = 1e9; for (const c of cand) { const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (d < bd) { bd = d; best = c; } }
    return best;
  }

  // ------------------------------------------------------------------ per frame
  update(dt) {
    const g = this.game, W = this.world, p = g.player, px = g.px, inp = g.app.input, fx = g.fx;
    this.t += dt;
    if (this.plats && this.plats.length) this._platTick(dt);
    if (!p) return;
    // --- zip lines: dash at a tower to ride the cable
    if (p.zip) {
      const zp = p.zip; zp.t += (34 * dt) / zp.L;
      const k = clamp(zp.t, 0, 1), ax = zp.from.x, az = zp.from.z, bx = zp.to.x, bz = zp.to.z, dx = (bx - ax) / zp.L, dz = (bz - az) / zp.L;
      p.x = ax + (bx - ax) * k + dz * 1.1 * (k > 0.96 ? 1 : 0); p.z = az + (bz - az) * k - dx * 1.1 * (k > 0.96 ? 1 : 0);
      p.vx = dx * 20; p.vz = dz * 20; p.heading = Math.atan2(dx, dz); p.dashT = 0; p.gyHold = ZIP_Y - 2.6 - Math.sin(Math.PI * k) * 1.3;
      if (Math.random() < dt * 30) fx.sparks(p.x, ZIP_Y + 0.3, p.z, 1, this.war ? 0x4affc8 : 0xffe08a, 3);
      if (zp.t >= 1 || !p.alive) { p.zip = null; p.x = bx + dz * 1.6; p.z = bz - dx * 1.6; p.dashCd = 0; p.afterDashT = Math.max(p.afterDashT || 0, 1); }
    } else if (p.alive && p.control !== false && !p.leap) {
      let near = null;
      for (const zl of this.zips) for (const [from, to] of [[zl.a, zl.b], [zl.b, zl.a]]) if (Math.abs(p.x - from.x) < 2.7 && Math.abs(p.z - from.z) < 2.7) near = { from, to, L: zl.L, t: 0.03 };
      if (near) {
        this.promptT -= dt; if (this.promptT <= 0) { this.promptT = 2.2; g.floatText(near.from.x, 3.4, near.from.z, this.war ? '[DASH] ZIP' : 'Dash: zip line!', this.war ? 'grim' : 'cozy'); }
        if (inp.hit('Space')) { p.zip = near; g.audio.play('dash', { pitch: 1.3 }); }
      } else this.promptT = 0;
    }
    // --- the tram: dash onto it and it carries you
    const tram = g.zones && g.zones.tram;
    if (tram) {
      const TL = tram.line, tnx = TL.dz, tnz = -TL.dx, trx = p.x - tram.x, trz = p.z - tram.z, la = trx * tnx + trz * tnz, al = trx * TL.dx + trz * TL.dz;
      const hl = tram.halfLen || 4.2, onRoof = Math.abs(la) < 1.75 && Math.abs(al) < hl;
      if (!p.onTram && p.alive && !p.zip && p.dashT > 0 && Math.abs(la) < 3.2 && Math.abs(al) < hl + 0.4 && (!tram.hit.has(p) || (tram.speed ?? 17) < 3)) { p.onTram = tram; { const l2 = clamp(la, -1.2, 1.2); p.x += (l2 - la) * tnx; p.z += (l2 - la) * tnz; p._tramGrace = 4; } g.floatText(p.x, TRAM_Y + 3, p.z, this.war ? 'RIDING' : 'All aboard!', this.war ? 'grim' : 'cozy'); g.audio.play('chime', { pitch: 1.6 }); }
      if (p.onTram === tram) {
        tram.hit.add(p); p.x += TL.dx * tram.dir * (tram.speed ?? 17) * dt; p.z += TL.dz * tram.dir * (tram.speed ?? 17) * dt; p.gyHold = TRAM_Y;
        const end = tram.dir > 0 ? tram.u > TL.len - 11 : tram.u < 11; // end of the line: hop off to the side before the doorway
        if (end) { const s = la >= 0 ? 1 : -1; p.x += (s * 3.4 - la) * tnx; p.z += (s * 3.4 - la) * tnz; p.vx += s * 8 * tnx; if (p.vz !== undefined) p.vz += s * 8 * tnz; p.onTram = null; }
        else if (!onRoof && !(p._tramGrace-- > 0)) p.onTram = null; // walked off the roof
      }
    } else if (p.onTram) p.onTram = null;

    // --- ground height for everything on legs
    const step = (e) => {
      if (!e || e.alive === false || (e.def && e.def.fly)) return;
      let gy = e.gy || 0;
      if (e.gyHold !== undefined) { gy = damp(gy, e.gyHold, 14, dt); e.gyHold = undefined; }
      else {
        // a unit that has not moved, at the height it asked from last time, over the same set of decks, stands on the same ground:
        // the answer is kept (and asked again every half second regardless, in case the ground itself moved)
        let want;
        if (e._gx === e.x && e._gz === e.z && e._gf === gy && e._gv === gver && (e._gn = (e._gn | 0) + 1) < 30) want = e._gw;
        else { want = this.heightAt(e.x, e.z, gy); e._gx = e.x; e._gz = e.z; e._gf = gy; e._gv = gver; e._gw = want; e._gn = 0; }
        if (want === gy) { if (e._gn === 0) e._gc = gy < 2 && this.under(e.x, e.z, gy); e.gy = gy; e.covered = e._gc; return; } // settled: what is overhead is kept with it
        gy = want > gy ? Math.min(want, gy + 14 * dt) : Math.max(want, gy - (6 + (gy - want) * 9) * dt);
      }
      e.gy = gy; e.covered = gy < 2 && this.under(e.x, e.z, gy);
    };
    let gver = 0; for (let i = 0; i < this.decks.length; i++) if (!this.decks[i].dead) gver++; // (a deck going down changes the ground under everyone: every kept answer is dropped)
    step(p);
    for (const e of g.enemies) step(e);
    if (g.allyTargets) for (const e of g.allyTargets) if (e !== p) step(e);
    for (const r of g.runners || []) step(r);

    // --- a bridge with two posts gone comes down
    this.collT -= dt;
    if (this.collT <= 0) { this.collT = 0.3; stageTick(g); for (const d of this.decks) if (d.bridge && !d.dead && !d.hung && d.posts.length && d.posts.filter((q) => q.alive).length <= d.posts.length - 2) this.collapseDeck(d); }

    // --- roofs lift when you are in a building, at its door, or aiming into it
    let inB = null;
    for (const B of this.buildings) {
      const here = Math.abs(p.x - B.x) < B.hx + 2.2 && Math.abs(p.z - B.z) < B.hz + 2.2, aim = p.aimPoint && Math.abs(p.aimPoint.x - B.x) < B.hx && Math.abs(p.aimPoint.z - B.z) < B.hz && Math.hypot(p.aimPoint.x - p.x, p.aimPoint.z - p.z) < 22;
      if (Math.abs(p.x - B.x) < B.hx && Math.abs(p.z - B.z) < B.hz) inB = B;
      // ...or standing behind it: the camera looks along -x and -z, so the roof stands in front of whoever is within about its own
      // height beyond the far walls (a point at height y covers the floor 1.2247 y further on). The roof lifts for them too.
      const dx = p.x - B.x, dz = p.z - B.z, hid = !B.border && Math.max(0, -B.hx - 0.6 - dx, -B.hz - 0.6 - dz) < Math.min(5.8, B.hx + 0.6 - dx, B.hz + 0.6 - dz);
      B.k = damp(B.k, here || aim || hid ? 1 : 0, here || aim || hid ? 9 : 5, dt);
      const r = B.roof, k = B.k; if (B.roofDown || !r) continue; // (the roof has come down: destruct.js has it)
      r.visible = k < 0.97; r.position.y = WALL_H + k * k * 7; r.scale.set(1 - k * 0.25, Math.max(0.05, 1 - k), 1 - k * 0.25);
    }
    if (!this._annexed) { this._annexed = true; const sk = g.world && g.world.skyline; if (sk) try { const A = sk.annex(this, g); if (A) this._fortify(A); } catch (e) { report('structures:annex', e); } } // (whatever carries storeys keeps its walls) // storeys above the building at the far edge (skyline.js)
    if (inB !== this.inB && inB && inB.annex && !inB.annexDone) { inB.annexDone = true; g.world.skyline.enterAnnex(inB, g); }
    if (inB !== this.inB) { this.inB = inB; if (inB) g.floatText(p.x, 3.6 + (p.gy || 0), p.z, inB.name, this.war ? 'grim' : 'cozy');
      if (inB && !inB.visited) { inB.visited = true; try { g.zones.orb(inB.x, inB.z, 'mend'); g.audio.play('chime', { pitch: 1.1 }); } catch (e) { report('structures:visitOrb', e); /* no orb here */ } } } // the first time in, something is waiting on the rug

    // --- camera: follow height, lean in indoors, pull back for bosses and big wind-ups
    px.lift = (p.gy || 0) * 0.85 + (p.y || 0) * 0.25;
    px.zoomBase = 1; // fixed: no lean-in indoors, no pull-back on high ground, for bosses or for wind-ups
  }
}
function W_AV(W) { return (W.AV || 3) + 5; }
