// Buildings you can walk through, decks and bridges you can stand on, zip lines, the tram as a ride,
// and the camera that goes with them. Everything here is added on top of a built world:
//   world.decks      [{ x, z, hx, hz, y, bridge, ramps: [{ x, z, hx, hz, dir: [dx, dz] }] }]   (dir points uphill)
//   world.heightAt(x, z, fromY = 0)   height of the surface something standing at fromY would be on
//   game.structs     buildings, zips, goal(), collapseDeck(deck)
//   game.camPull(amount, seconds)     widen the view for a big move
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, damp, rand, makeRng } from '../core/util.js';

const WALL_H = 3.4, WALL_T = 0.22, DOOR = 2.3; // half thickness, half door width
const TERRACE_Y = 1.4, BRIDGE_Y = 4.2, ZIP_Y = 6.2, TRAM_Y = 2.7;
const _v = new THREE.Vector3();

export class Structures {
  constructor(game) {
    const g = (this.game = game), W = (this.world = game.world), war = (this.war = !!Theme.idx);
    this.buildings = []; this.zips = []; this.used = []; this.t = 0; this.promptT = 0; this.collT = 0;
    this.decks = W.decks || (W.decks = []);
    const half = W.half || 58, sb = (W.shape && W.shape.bounds) || null;
    this.b = sb ? { x0: sb.x0 ?? sb.minX ?? -half, x1: sb.x1 ?? sb.maxX ?? half, z0: sb.z0 ?? sb.minZ ?? -half, z1: sb.z1 ?? sb.maxZ ?? half } : { x0: -half, x1: half, z0: -half, z1: half };
    this.in = (x, z) => (W.inside ? !!W.inside(x, z) : Math.abs(x) < half - 2 && Math.abs(z) < half - 2);
    this._spanY = W.bridges && W.bridges.spans.length ? W.bridges.heightAt : null; // bridge spans over water (bridges.js)
    W.heightAt = (x, z, fromY = 0) => this.heightAt(x, z, fromY);
    const sp = game.spawnAt; this.spawn = sp ? { x: sp.x ?? sp[0] ?? 0, z: sp.z ?? sp[1] ?? 0 } : null;

    try { this._bridge(); } catch (e) { console.warn('structures: bridge', e); }
    try { for (let i = 0; i < 2; i++) this._terrace(); } catch (e) { console.warn('structures: terrace', e); }
    try { const n = (this.b.x1 - this.b.x0) * (this.b.z1 - this.b.z0) > 16000 ? 3 : 2; for (let i = 0; i < n; i++) this._building(i); } catch (e) { console.warn('structures: building', e); }
    try { this._zips(); this._pads(); } catch (e) { console.warn('structures: traversal', e); }
    this.plats = [];
    try { if (game.mission && game.mission.id === 'm4') { this.addPlatform(); this.addPlatform(); } } catch (e) { console.warn('structures: platform', e); }
    if (W.rebuildNav) W.rebuildNav();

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
  _building(i) {
    const war = this.war, kind = ['hall', 'kitchen', 'store'][i % 3];
    // placed from the mission's seed: the same building stands in the same place in both layers, and every time the mission is played
    const R0 = this._brng || (this._brng = makeRng(((this.game.mission && this.game.mission.seed) || 7) * 29 + 3)), rand = (a, b) => a + R0() * (b - a);
    const hx = kind === 'hall' ? rand(8, 9.5) : rand(6, 7.5), hz = kind === 'hall' ? rand(5.5, 6.5) : rand(4.8, 5.8);
    let p = null, sideOpen = 0;
    const openAt = (qx, qz) => (!this.world.sdf || this.world.sdf(qx, qz) > 2.4) && this._clear(qx, qz, 1.3, 1.3) && !(this.world.plan && this.world.plan.hit({ x: qx, z: qz, r: 1.2 }, 0, 32 | 2));
    for (let t = 0; t < 14 && !p; t++) { const q = this._spot(hx + 1, hz + 1, 60, rand); if (!q) continue; if (!openAt(q.x, q.z + hz + 3.2) || !openAt(q.x, q.z - hz - 3.2)) continue; const xp = openAt(q.x + hx + 3.2, q.z), xn = openAt(q.x - hx - 3.2, q.z); if (!xp && !xn) continue; sideOpen = xp && xn ? 0 : xp ? 1 : -1; p = q; }
    if (!p) return;
    const { x, z } = p; this._sweep(x, z, hx + 0.6, hz + 0.6); this._claim({ x, z, hx, hz, tag: 'building' }, 1.5);
    const C = war
      ? { wall: [0x5a6272, 0x4c5462, 0x687080][i % 3], trim: 0x343a46, floor: 0x3a4048, roof: [0x39404b, 0x4a3a34, 0x2f3a36][i % 3], glow: [0xff5a3a, 0x4affc8, 0xffb02e][i % 3] }
      : { wall: [0xfff1d6, 0xffd9c2, 0xd9ecd0][i % 3], trim: [0xd8442f, 0x3f8f7a, 0xb06a2a][i % 3], floor: [0xe8c9a0, 0xf4f0e6, 0xc9a070][i % 3], roof: [0xd8553a, 0x4f9a8a, 0xc98a3a][i % 3], glow: 0xffe08a };
    const B = { x, z, hx, hz, kind, k: 0, name: war ? ['DEPOT', 'GALLEY', 'STORES'][i % 3] : ['Market Hall', 'Kitchen', 'Pantry'][i % 3], color: C.roof };
    // floor
    { const b = new Builder(); b.box(C.floor, hx * 2 - 0.2, 0.06, hz * 2 - 0.2, 0, 0.03, 0); for (let k = -1; k <= 1; k++) b.box(C.trim, hx * 2 - 1.2, 0.02, 0.18, 0, 0.07, k * hz * 0.55); const m = b.build(); m.position.set(x, 0, z); this.game.scene.add(m); }
    // the room itself: a rug, shelves and lamps along the back wall, and whatever the place is for. One merged mesh, nothing to walk into.
    { const b = new Builder(), wz = -hz + 0.55;
      b.box(war ? 0x3a4250 : [0xd8442f, 0x3f8f7a, 0xb06a2a][i % 3], hx * 1.1, 0.02, hz * 0.9, 0, 0.075, 0); b.box(war ? C.glow : 0xfff4e0, hx * 1.1 - 0.5, 0.022, hz * 0.9 - 0.5, 0, 0.08, 0); b.box(war ? 0x3a4250 : C.floor, hx * 1.1 - 0.8, 0.024, hz * 0.9 - 0.8, 0, 0.085, 0);
      for (let k = -1; k <= 1; k += 2) { const sx = k * hx * 0.55; // tall shelves either side of the back door, stocked
        b.box(war ? 0x565e6e : 0x9a6a3c, 2.6, 2.6, 0.5, sx, 1.3, wz); for (let r = 0; r < 3; r++) { b.box(war ? 0x2a2f38 : 0x7a4e2a, 2.5, 0.08, 0.56, sx, 0.5 + r * 0.8, wz); for (let q = 0; q < 4; q++) { if (war) b.gbox(q % 2 ? C.glow : 0x8a94a8, q % 2 ? 1.5 : 0, 0.4, 0.5, 0.36, sx - 0.9 + q * 0.6, 0.84 + r * 0.8, wz); else b.cyl([0xffd84a, 0xff8ab0, 0x8dd0ff, 0x9ae06a][(q + r) % 4], 0.18, 0.2, 0.5, 7, sx - 0.9 + q * 0.6, 0.82 + r * 0.8, wz); } } }
      for (const [lx, lz] of [[-hx + 0.5, hz * 0.5], [hx - 0.5, -hz * 0.5], [-hx + 0.5, -hz * 0.5], [hx - 0.5, hz * 0.5]]) { b.cyl(war ? 0x2a2f38 : 0x7a4e2a, 0.05, 0.05, 2.4, 5, lx, 1.2, lz); b.gball(war ? C.glow : 0xffe08a, war ? 2.4 : 1.8, 0.22, 0, lx, 2.5, lz); } // standing lamps in the corners
      if (kind === 'hall') { b.box(war ? 0x565e6e : 0xb07a44, hx * 0.9, 0.12, 1.3, 0, 0.9, hz * 0.45); for (let q = -2; q <= 2; q++) { b.cyl(war ? 0x2a2f38 : 0x7a4e2a, 0.07, 0.07, 0.9, 5, q * hx * 0.2, 0.45, hz * 0.45); if (war) b.gbox(C.glow, 1.6, 0.5, 0.04, 0.3, q * hx * 0.18, 0.98, hz * 0.45); else { b.cyl(0xffffff, 0.3, 0.3, 0.04, 9, q * hx * 0.18, 0.98, hz * 0.45); b.ball([0xd8442f, 0xffd84a, 0x9ae06a][Math.abs(q) % 3], 0.14, 0, q * hx * 0.18, 1.1, hz * 0.45); } } }
      else if (kind === 'kitchen') { b.box(war ? 0x565e6e : 0xd8dde4, hx * 0.8, 1.0, 1.0, 0, 0.5, hz * 0.5); b.gbox(war ? C.glow : 0xffa040, war ? 2.2 : 1.6, hx * 0.5, 0.3, 0.06, 0, 0.5, hz * 0.5 + 0.5); for (let q = -1; q <= 1; q++) b.cyl(war ? 0x2a2f38 : 0x3a3a44, 0.34, 0.3, 0.4, 9, q * hx * 0.22, 1.2, hz * 0.5); }
      else { for (let q = 0; q < 5; q++) b.ball(war ? 0x6a7060 : 0xe6c890, 0.5, 0, -hx * 0.4 + (q % 3) * 0.8, 0.4 + (q > 2 ? 0.6 : 0), hz * 0.5 + (q > 2 ? 0.2 : 0), 1.3, 0.8, 1); b.box(war ? 0x565e6e : 0xc98a4a, 1.4, 1.2, 1.2, hx * 0.4, 0.6, hz * 0.5); }
      const m = b.build(undefined, { shadow: false }); m.position.set(x, 0, z); m.matrixAutoUpdate = false; m.updateMatrix(); this.game.scene.add(m); }
    // walls: doors front and back, one in a side wall; each run is cut into sections that break on their own
    const sideDoor = sideOpen || (R0() < 0.5 ? 1 : -1), doors = { zp: 0, zn: 0, [sideDoor > 0 ? 'xp' : 'xn']: 0 };
    B.doors = [{ x, z: z + hz, nx: 0, nz: 1 }, { x, z: z - hz, nx: 0, nz: -1 }, { x: x + sideDoor * hx, z, nx: sideDoor, nz: 0 }];
    for (const d of B.doors) { const ax = d.x + d.nx * 3, az = d.z + d.nz * 3; this._sweep(ax, az, 2, 2); if (this.world.plan) this.world.plan.claim('OBJ', { x: ax, z: az, r: 2.3 }, 0, 'doorway'); } // the ground outside each doorway stays open
    const seg = (ax, c, a0, a1) => { // a wall run along axis ax (0: along x at z=c, 1: along z at x=c) from a0 to a1
      const n = Math.max(1, Math.round((a1 - a0) / 3.6)), w = (a1 - a0) / n;
      for (let j = 0; j < n; j++) {
        const m = a0 + w * (j + 0.5), ox = ax ? c : m, oz = ax ? m : c, lx = ax ? WALL_T * 2 : w, lz = ax ? w : WALL_T * 2;
        this._ob({ x: x + ox, z: z + oz, hx: lx / 2, hz: lz / 2, h: WALL_H, hp: 240, sturdy: true, wall: true, colors: [C.wall, C.trim] }, (b) => {
          b.box(C.wall, lx, WALL_H, lz, 0, WALL_H / 2, 0); b.box(C.trim, lx + 0.06, 0.3, lz + 0.06, 0, 0.15, 0); b.box(C.trim, lx + 0.06, 0.16, lz + 0.06, 0, WALL_H - 0.08, 0);
          if (w > 2.4) { if (war) b.gbox(C.glow, 1.6, ax ? 0.5 : 1.1, 0.3, ax ? 1.1 : 0.5, 0, 2.2, 0); else b.box(0xbfe6f5, ax ? 0.5 : 1.3, 0.9, ax ? 1.3 : 0.5, 0, 2.0, 0); }
        });
      }
    };
    const side = (ax, c, halfLen, door) => {
      if (door === undefined) { seg(ax, c, -halfLen, halfLen); return; }
      if (door - DOOR > -halfLen + 0.4) seg(ax, c, -halfLen, door - DOOR);
      if (door + DOOR < halfLen - 0.4) seg(ax, c, door + DOOR, halfLen);
      // door frame: lintel only, nothing to walk into
      const b = new Builder(), lx = ax ? WALL_T * 2 + 0.1 : DOOR * 2, lz = ax ? DOOR * 2 : WALL_T * 2 + 0.1;
      b.box(C.trim, lx, 0.36, lz, 0, WALL_H - 0.18, 0); if (war) b.gbox(C.glow, 2, ax ? 0.08 : DOOR * 1.6, 0.08, ax ? DOOR * 1.6 : 0.08, 0, WALL_H - 0.44, 0); else b.box(0xfffbe8, ax ? 0.5 : DOOR * 1.7, 0.5, ax ? DOOR * 1.7 : 0.5, 0, WALL_H + 0.22, 0);
      const m = b.build(); m.position.set(x + (ax ? c : door), 0, z + (ax ? door : c)); this.game.scene.add(m);
    };
    side(0, hz, hx, doors.zp); side(0, -hz, hx, doors.zn); side(1, hx, hz, doors.xp); side(1, -hx, hz, doors.xn);
    // a little furniture, all breakable
    const n = kind === 'hall' ? 4 : 3;
    for (let j = 0; j < n; j++) {
      const fx = (j % 2 ? 1 : -1) * hx * rand(0.45, 0.7), fz = (j < 2 ? 1 : -1) * hz * rand(0.35, 0.6), cw = rand(0.8, 1.3);
      this._ob({ x: x + fx, z: z + fz, hx: cw, hz: 0.55, h: 1.0, hp: 55, colors: [C.trim, C.wall] }, (b) => {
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
      if (war) b.gbox(C.glow, 2, 0.5, 0.3, 0.5, -hx + 0.8, 0.5, hz - 0.8);
      const m = b.build(); m.position.set(x, WALL_H, z); this.game.scene.add(m); B.roof = m; }
    this.buildings.push(B);
  }
  // The building the point is in (walls included), if any.
  buildingAt(x, z, m = 0) { for (const B of this.buildings) if (Math.abs(x - B.x) < B.hx + m && Math.abs(z - B.z) < B.hz + m) return B; return null; }

  // ------------------------------------------------------------------ decks
  _deckMesh(d, C) {
    const b = new Builder(), w = d.hx * 2, l = d.hz * 2;
    if (d.bridge) { b.box(C.top, w, 0.3, l, 0, d.y - 0.15, 0); b.box(C.trim, w + 0.1, 0.12, l + 0.24, 0, d.y - 0.34, 0); }
    else { b.box(C.side, w, d.y - 0.1, l, 0, (d.y - 0.1) / 2, 0); b.box(C.top, w + 0.16, 0.14, l + 0.16, 0, d.y - 0.07, 0); b.box(C.trim, w + 0.2, 0.2, l + 0.2, 0, 0.1, 0); }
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
    const m = b.build(); m.position.set(d.x, 0, d.z); this.game.scene.add(m); d.mesh = m;
  }
  _terrace() {
    const hx = rand(4.6, 6), hz = rand(3.8, 5), p = this._spot(hx + 5.5, hz + 5.5); if (!p) return;
    const { x, z } = p, war = this.war, y = TERRACE_Y;
    this._sweep(x, z, hx + 5, hz + 5); this._claim({ x, z, hx: hx + 4.6, hz: hz + 4.6, tag: 'terrace' }, 0.5);
    const C = war ? { top: 0x4a5160, side: 0x33383f, trim: 0x23272e } : { top: 0xf2e2c2, side: 0xd9b98c, trim: 0xb06a2a };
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
      if (r.dir[0]) this.world.obstacles.push({ x: r.x, z: r.z + s * (r.hz + 0.06), hx: r.hx, hz: 0.08, h: 0.6, alive: true }); else this.world.obstacles.push({ x: r.x + s * (r.hx + 0.06), z: r.z, hx: 0.08, hz: r.hz, h: 0.6, alive: true });
    }
    // something worth climbing for
    { const b = new Builder(); if (war) { b.box(0x5a5f48, 1.1, 0.8, 1.1, 0, 0.4, 0); b.gbox(0x4affc8, 2, 0.5, 0.1, 0.5, 0, 0.86, 0); } else { b.cyl(0xb0563a, 0.5, 0.4, 0.6, 8, 0, 0.3, 0); b.cyl(0x4f9a3a, 0.7, 0.5, 0.7, 7, 0, 0.9, 0); b.cyl(0xff8ab0, 0.3, 0.2, 0.3, 6, 0.2, 1.3, 0.1); }
      const m = b.build(); m.position.set(x - a * (hx - 1), y, z - c * (hz - 1)); this.game.scene.add(m); }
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
      const d = { x: c.x, z: c.z, hx: ax ? hw : dl, hz: ax ? dl : hw, y: BRIDGE_Y, bridge: true, ramps: [], posts: [] };
      for (const e of ends) d.ramps.push({ x: e.x, z: e.z, hx: ax ? hw : rl, hz: ax ? rl : hw, dir: ax ? [0, -e.s] : [-e.s, 0] });
      const C = war ? { top: 0x4a5160, side: 0x33383f, trim: 0x23272e } : { top: 0xc98a4a, side: 0xb06a2a, trim: 0x8a4f22 };
      this._deckMesh(d, C);
      for (const s of [-1, 1]) for (const q of [-1, 1]) { // four posts hold it up; lose two and it comes down
        const ox = ax ? q * (hw - 0.3) : s * (dl - 0.4), oz = ax ? s * (dl - 0.4) : q * (hw - 0.3);
        d.posts.push(this._ob({ x: c.x + ox, z: c.z + oz, hx: 0.34, hz: 0.34, h: BRIDGE_Y, hp: 320, sturdy: true, post: true, colors: [C.side, C.trim] }, (bb) => { bb.box(C.side, 0.6, BRIDGE_Y - 0.3, 0.6, 0, (BRIDGE_Y - 0.3) / 2, 0); bb.box(C.trim, 0.8, 0.3, 0.8, 0, 0.15, 0); bb.box(C.trim, 0.8, 0.2, 0.8, 0, BRIDGE_Y - 0.5, 0); }));
      }
      this.used.push({ x: c.x, z: c.z, hx, hz }); if (PL) for (const e of ends) PL.claim('BIG', { x: e.x, z: e.z, hx: ax ? hw : rl, hz: ax ? rl : hw }, 0.6, 'bridge ramp'); this.decks.push(d); this.bridge = d;
      return;
    }
  }
  // Height of the surface under (x, z) for something whose feet are at fromY. A bridge only carries what is already up on it
  // (or walking up its ramp); everything else passes underneath.
  heightAt(x, z, fromY = 0) {
    let best = this._spanY ? this._spanY(x, z) : 0; if (!(fromY > 0)) fromY = 0;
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
  collapseDeck(d) {
    if (!d || d.dead) return; d.dead = true;
    const g = this.game, fx = g.fx, war = this.war;
    if (d.mesh) { g.scene.remove(d.mesh); d.mesh.traverse((o) => o.geometry && o.geometry.dispose()); d.mesh = null; }
    for (const p of d.posts) if (p.alive) { if (this.world.removeObstacle) this.world.removeObstacle(p); else p.alive = false; }
    const alongX = d.hx > d.hz, n = 7;
    for (let i = 0; i < n; i++) { const t = (i / (n - 1) - 0.5) * 2, x = d.x + (alongX ? t * d.hx : rand(-1, 1)), z = d.z + (alongX ? rand(-1, 1) : t * d.hz); fx.dust(x, z, 6, 0.6, 4); if (fx.ring) fx.ring(x, z, 0.4, 3, 0.35, war ? 0xff8a3a : 0xffffff, 1.6, 0.1); if (fx.splat) fx.splat(x, z, 1.6, war ? 0x1a1a1a : 0xc98a4a); }
    fx.shake(0.7); g.audio.play('explode', { vol: 0.8 }); g.audio.play('rumble', { vol: 0.6 });
    for (const e of g.enemyTargets) if (e.alive && Math.abs(e.x - d.x) < d.hx + 1 && Math.abs(e.z - d.z) < d.hz + 1) g.damage(e, 220, { x: e.x, z: e.z, y: 1.5, kind: 'crush' });
    const pl = g.player; if (pl && pl.alive && Math.abs(pl.x - d.x) < d.hx + 0.5 && Math.abs(pl.z - d.z) < d.hz + 0.5 && (pl.gy || 0) < d.y - 1.3) pl.takeDamage(60, { dx: 0, dz: 0 });
    g.banner(war ? 'SPAN DOWN' : 'The bridge is down!', 'warn', 1.6);
    // the wreck stays as low cover across the road
    for (let i = 0; i < 3; i++) { const t = (i - 1) * 0.6, x = d.x + (alongX ? t * d.hx : 0), z = d.z + (alongX ? 0 : t * d.hz), w = alongX ? d.hx * 0.24 : d.hz * 0.8, l = alongX ? d.hz * 0.8 : d.hx * 0.24;
      this._ob({ x, z, hx: w, hz: l, h: 1.3, hp: 140, isRubble: true, colors: [0x8a8f98, 0x5a5f68] }, (b) => { b.box(war ? 0x4a5160 : 0xc98a4a, w * 2, 0.5, l * 2, 0, 0.3, 0, rand(-0.12, 0.12), rand(-0.2, 0.2), rand(-0.12, 0.12)); b.box(war ? 0x33383f : 0xb06a2a, w * 1.4, 0.5, l * 1.3, rand(-0.3, 0.3), 0.75, 0, rand(-0.2, 0.2), rand(-0.4, 0.4), rand(-0.2, 0.2)); }); }
    if (this.world.rebuildNav) this.world.rebuildNav();
  }

  // ------------------------------------------------------------------ traversal
  _zips() {
    const war = this.war, b = this.b, span = Math.min(b.x1 - b.x0, b.z1 - b.z0);
    const tower = (x, z) => {
      this._sweep(x, z, 1.2, 1.2);
      this._ob({ x, z, hx: 0.36, hz: 0.36, h: ZIP_Y, colors: [0x8a8f98] }, (bb) => {
        bb.cyl(war ? 0x3c4148 : 0xb06a2a, 0.2, 0.3, ZIP_Y + 0.6, 7, 0, (ZIP_Y + 0.6) / 2, 0); bb.cyl(war ? 0x23272e : 0x8a4f22, 0.7, 0.8, 0.2, 8, 0, 0.1, 0); bb.box(war ? 0x23272e : 0xd8442f, 1.3, 0.14, 0.3, 0, ZIP_Y + 0.5, 0);
        if (war) bb.gbox(0x4affc8, 2.2, 0.26, 0.26, 0.26, 0, ZIP_Y + 0.9, 0); else { bb.cyl(0xffd84a, 0.34, 0.34, 0.12, 8, 0, ZIP_Y + 0.86, 0); bb.box(0xfffbe8, 0.5, 0.6, 0.04, 0.5, ZIP_Y + 0.1, 0); }
        bb.torus && bb.torus(war ? 0x4affc8 : 0xffd84a, 1.5, 0.05, 0, 0.06, 0);
      });
      this._claim({ x, z, hx: 1, hz: 1, tag: 'zip tower' }, 0.5);
    };
    const spot = () => { for (let i = 0; i < 60; i++) { const x = rand(b.x0 + 8, b.x1 - 8), z = rand(b.z0 + 8, b.z1 - 8); if (this._free(x, z, 1.4, 1.4, 2)) return { x, z }; } return null; };
    for (let n = 0; n < 2; n++) {
      let best = null;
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
    const b = this.b, war = this.war, pts = extra || [[b.x0 * 0.78, b.z0 * 0.78], [b.x1 * 0.78, b.z1 * 0.78], [b.x0 * 0.78, b.z1 * 0.78], [b.x1 * 0.78, b.z0 * 0.78], [b.x0 * 0.5, (W_AV(this.world))], [b.x1 * 0.5, -(W_AV(this.world))]];
    for (const [px, pz] of pts) {
      let x = px, z = pz, ok = false;
      for (let i = 0; i < 12 && !ok; i++) { ok = this.in(x, z) && this._clear(x, z, 1.5, 1.5) && !this.buildingAt(x, z, 2) && this.heightAt(x, z, 99) === 0 && !(this.world.plan && (this.world.plan.hit({ x, z, r: 1.7 }, 0, 2 | 4 | 8 | 16 | 32) || this.world.plan.hit({ x, z, r: 15 }, 0, 4))); if (!ok) { x = px + rand(-6, 6); z = pz + rand(-6, 6); } }
      if (!ok) continue;
      this._sweep(x, z, 1.5, 1.5); if (this.world.plan) this.world.plan.claim('OBJ', { x, z, r: 1.7 }, 0, 'bounce pad');
      const bb = new Builder();
      if (war) { bb.cyl(0x3c4148, 1.3, 1.4, 0.14, 12, 0, 0.07, 0); bb.gcyl(0x4affc8, 2, 1.0, 1.0, 0.03, 12, 0, 0.15, 0); }
      else { bb.cyl(0xfffbe8, 1.3, 1.4, 0.14, 14, 0, 0.07, 0); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; bb.box(k % 2 ? 0xff5a7a : 0x6fd0ff, 0.5, 0.03, 0.9, Math.cos(a) * 0.7, 0.15, Math.sin(a) * 0.7, 0, -a + 1.57, 0); } }
      const m = bb.build(); m.position.set(x, 0, z); this.game.scene.add(m); if (Z.props) Z.props.push(m);
      Z.pads.push({ x, z, m, cd: 0, sq: 0 });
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
      else { const want = this.heightAt(e.x, e.z, gy); gy = want > gy ? Math.min(want, gy + 14 * dt) : Math.max(want, gy - (6 + (gy - want) * 9) * dt); }
      e.gy = gy; e.covered = gy < 2 && this.under(e.x, e.z, gy);
    };
    step(p);
    for (const e of g.enemies) step(e);
    if (g.allyTargets) for (const e of g.allyTargets) if (e !== p) step(e);
    for (const r of g.runners || []) step(r);

    // --- a bridge with two posts gone comes down
    this.collT -= dt;
    if (this.collT <= 0) { this.collT = 0.3; for (const d of this.decks) if (d.bridge && !d.dead && d.posts.length && d.posts.filter((q) => q.alive).length <= d.posts.length - 2) this.collapseDeck(d); }

    // --- roofs lift when you are in a building, at its door, or aiming into it
    let inB = null;
    for (const B of this.buildings) {
      const here = Math.abs(p.x - B.x) < B.hx + 2.2 && Math.abs(p.z - B.z) < B.hz + 2.2, aim = p.aimPoint && Math.abs(p.aimPoint.x - B.x) < B.hx && Math.abs(p.aimPoint.z - B.z) < B.hz && Math.hypot(p.aimPoint.x - p.x, p.aimPoint.z - p.z) < 22;
      if (Math.abs(p.x - B.x) < B.hx && Math.abs(p.z - B.z) < B.hz) inB = B;
      B.k = damp(B.k, here || aim ? 1 : 0, here || aim ? 9 : 5, dt);
      const r = B.roof, k = B.k; r.visible = k < 0.97; r.position.y = WALL_H + k * k * 7; r.scale.set(1 - k * 0.25, Math.max(0.05, 1 - k), 1 - k * 0.25);
    }
    if (!this._annexed) { this._annexed = true; const sk = g.world && g.world.skyline; if (sk) try { sk.annex(this, g); } catch (e) { console.warn('[skyline] annex', e); } } // storeys above the building at the far edge (skyline.js)
    if (inB !== this.inB && inB && inB.annex && !inB.annexDone) { inB.annexDone = true; g.world.skyline.enterAnnex(inB, g); }
    if (inB !== this.inB) { this.inB = inB; if (inB) g.floatText(p.x, 3.6 + (p.gy || 0), p.z, inB.name, this.war ? 'grim' : 'cozy');
      if (inB && !inB.visited) { inB.visited = true; try { g.zones.orb(inB.x, inB.z, 'mend'); g.audio.play('chime', { pitch: 1.1 }); } catch (e) { /* no orb here */ } } } // the first time in, something is waiting on the rug

    // --- camera: follow height, lean in indoors, pull back for bosses and big wind-ups
    px.lift = (p.gy || 0) * 0.85 + (p.y || 0) * 0.25;
    px.zoomBase = 1; // fixed: no lean-in indoors, no pull-back on high ground, for bosses or for wind-ups
  }
}
function W_AV(W) { return (W.AV || 3) + 5; }
