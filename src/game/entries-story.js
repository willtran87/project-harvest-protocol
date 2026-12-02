// @ts-check
// Entrances that belong to a layer and to the story (ent-ways, group E). Market: out of a giant cake, pie or hamper,
// rolling in inside barrels. War: down trunk cables, out of wrecks and remains, put together by a fabricator, fed out by a
// Choir Tap until it is cut, a fallen husk stood back up. Both: a signaller's flare that brings a drop down on itself.
// Each is a method for entries-kit.js; numbers are in data/entryways.js. (Serving trolleys and parade floats drive in:
// they are with the vehicles, entries-veh.js.)
import { report } from '../core/report.js';
import { rand } from '../core/util.js';
import { Theme } from '../core/theme.js';
import { control } from './control.js';
import { ENEMY_DEFS } from './enemies.js';
import { WAYS, WAY_DENY } from '../data/entryways.js';
import { ease } from './entries-kit.js';
import { mk, grp, at, snd, openPoints } from './entries-level.js';

const H = Math.PI / 2;
const jit = (a) => (Math.random() - 0.5) * a;

export function registerStory(W) {
  const g = W.g, w = g.world, war = W.war, L = WAYS;
  const toward = (q, pl) => { const d = Math.hypot(pl.x - q.x, pl.z - q.z) || 1; q.nx = (pl.x - q.x) / d; q.nz = (pl.z - q.z) / d; return q; };
  // a standing fixture: somewhere open in a district, away from where the player starts, solid and breakable
  const stand = (list, n, r, build, hp, cols, minGap = 14) => {
    const PL = w.plan; if (!PL || !PL.findSpot) return;
    const rng = W.rng; // from the mission's seed: the same thing stands in the same place in both layers, every time
    const ds = [...(w.districts || [])].sort((a, b) => Math.hypot(b.x - g.spawnAt[0], b.z - g.spawnAt[1]) - Math.hypot(a.x - g.spawnAt[0], a.z - g.spawnAt[1]));
    for (const d of ds.concat(ds, ds)) {
      if (list.length >= n) break;
      const p = PL.findSpot({ near: { x: d.x, z: d.z }, minD: 2, maxD: Math.max(10, d.r * 0.85), r: r + 0.4, pad: 1.4, tries: 60, rng }); if (!p) continue;
      if (Math.hypot(p.x - g.spawnAt[0], p.z - g.spawnAt[1]) < 20) continue;
      if (W.fixtures.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < (q.ob ? minGap : 7))) continue;
      const G = build(list.length); at(G, p.x, 0, p.z, rng() * 6.28); G.userData.dyn = true; g.scene.add(G);
      const ob = w.addObstacle({ x: p.x, z: p.z, hx: r * 0.8, hz: r * 0.8, h: 2, alive: true, hp, kind: 'wayfix', mesh: G, colors: cols, sparks: war });
      const F = { group: G, ob, x: p.x, z: p.z, r }; W.fixtures.push(F); list.push({ x: p.x, z: p.z, F });
    }
  };

  // ------------------------------------------------------------------ 33 / 34 the giant cake (pie, hamper); in the war layer a burnt-out hulk they crawl out of
  W.add({ id: 'cake', layer: 'both', weight: 1.4, max: L.cake.cap, maxR: 1.4, T: { open: L.cake.pop, close: 0.3, gap: 0.6 }, markR: 2.8, deny: 'spill',
    setup() {
      this.pts = [];
      stand(this.pts, L.cake.n, 2.1, (i) => grp(W.P, war ? {
        base: (b) => { b.box(0x2a2c30, 3.6, 1.5, 2.6, 0, 0.75, 0, 0, 0, 0.06); b.box(0x3a3d44, 2.2, 0.9, 2.2, -0.3, 1.9, 0, 0, 0.2, 0.1); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.cyl(0x16171a, 0.5, 0.5, 0.4, 8, -1.2 + k * 1.2, 0.45, s * 1.35, H); b.box(0x16171a, 1.3, 0.1, 1.3, -0.3, 2.37, 0); for (let k = 0; k < 4; k++) b.gbox(0xff5a2a, 1.4, 0.12, 0.3, 0.08, -1.3 + k * 0.8, 0.5 + (k % 2) * 0.6, 1.33); },
        lid: (b) => { b.cyl(0x444a55, 0.75, 0.75, 0.14, 8, 0, 0, 0); b.box(0x596170, 0.5, 0.2, 0.16, 0, 0.14, 0); },
      } : i % 3 === 1 ? {
        base: (b) => { b.cyl(0xe8b878, 2.5, 2.2, 1.0, 16, 0, 0.5, 0); b.cyl(0xc98a3a, 2.65, 2.65, 0.16, 16, 0, 1.02, 0); b.cyl(0x8a1c2c, 2.2, 2.2, 0.06, 14, 0, 1.08, 0); },
        lid: (b) => { b.cyl(0xf2c98a, 2.3, 2.45, 0.34, 16, 0, 0, 0); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; b.box(0xc98a3a, 0.16, 0.06, 1.5, Math.cos(a) * 0.9, 0.19, Math.sin(a) * 0.9, 0, -a + H, 0); } },
      } : i % 3 === 2 ? {
        base: (b) => { b.box(0xc9a070, 3.6, 1.7, 2.6, 0, 0.85, 0); for (let k = 0; k < 6; k++) b.box(0xa67a50, 3.64, 0.08, 2.64, 0, 0.2 + k * 0.28, 0); for (const s of [-1, 1]) b.torus(0x8a5a36, 0.5, 0.08, s * 1.85, 1.3, 0, 0, H, 0, 10); b.box(0xd8442f, 3.3, 0.06, 2.3, 0, 1.72, 0); },
        lid: (b) => { b.box(0xc9a070, 3.7, 0.2, 2.7, 0, 0, 0); b.box(0xd8442f, 0.5, 0.24, 2.74, 0, 0, 0); b.box(0xd8442f, 3.74, 0.24, 0.5, 0, 0, 0); },
      } : {
        base: (b) => { b.cyl(0xfff1d6, 2.3, 2.3, 0.95, 18, 0, 0.48, 0); b.cyl(0xff8ab0, 2.36, 2.36, 0.22, 18, 0, 0.98, 0); b.cyl(0xfff1d6, 1.7, 1.7, 0.85, 16, 0, 1.5, 0); b.cyl(0xff8ab0, 1.76, 1.76, 0.2, 16, 0, 1.95, 0); for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283; b.ball(0xd8442f, 0.2, 1, Math.cos(a) * 2.05, 1.18, Math.sin(a) * 2.05); } },
        lid: (b) => { b.cyl(0xfff1d6, 1.15, 1.15, 0.7, 14, 0, 0.3, 0); b.cyl(0xff8ab0, 1.2, 1.2, 0.18, 14, 0, 0.7, 0); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; b.cyl(0xffd84a, 0.05, 0.05, 0.5, 5, Math.cos(a) * 0.7, 1.0, Math.sin(a) * 0.7); b.gball(0xffb02e, 2.2, 0.09, 1, Math.cos(a) * 0.7, 1.32, Math.sin(a) * 0.7); } },
      }), L.cake.hp, war ? [0x2a2c30, 0x596170] : [0xfff1d6, 0xff8ab0, 0xd8442f]);
      for (let k = 0; k < this.pts.length; k++) { const q = this.pts[k], lid = q.F.group.userData.parts.lid; q.F.lidY = war ? 2.48 : k % 3 === 1 ? 1.18 : k % 3 === 2 ? 1.78 : 2.05; lid.position.set(war ? -0.3 : 0, q.F.lidY, 0); }
      if (!this.pts.length) throw new Error('nowhere for a ' + (war ? 'hulk' : 'cake'));
    },
    points(Wy, pl) { for (const q of this.pts) toward(q, pl); return this.pts; },
    ok(Wy, pt) { return pt.F.ob.alive; },
    broken(run) { return !run.pt.F.ob.alive; },
    tell(run, k, dt) { const F = run.pt.F, lid = F.group.userData.parts.lid; if (F.open || !F.ob.alive) { if (Math.random() < dt * 6) g.fx.dust(run.pt.x + jit(2), run.pt.z + jit(2), 1, 0.3, 1); return; } if (((run.kn = (run.kn || 0.3) - dt)) <= 0) { run.kn = 0.5; lid.position.y = F.lidY + 0.3; snd(g, war ? 'clank' : 'thump', run.pt.x, run.pt.z, { vol: 0.6 }); } else lid.position.y += (F.lidY - lid.position.y) * 0.2; lid.rotation.z = Math.sin(run.t * 26) * 0.04 * k; },
    opening(run) { const pt = run.pt; if (!pt.F.open) { run.pop = 1; snd(g, 'break', pt.x, pt.z, { vol: 0.8, pitch: 1.3 }); if (war) g.fx.sparks(pt.x, 2.6, pt.z, 14, 0xffd27a, 9); else if (g.fx._confetti) g.fx._confetti(pt.x, 2.8, pt.z, 30, 9); g.fx.shake(0.1); } },
    open(run, k) { const F = run.pt.F, lid = F.group.userData.parts.lid; if (!run.pop || !F.ob.alive) return; lid.position.y = F.lidY + Math.sin(Math.PI * Math.min(1, k * 0.9)) * 3.2 + k * 0.4; lid.position.x += 0.06; lid.rotation.z = k * 2.4; if (k >= 1) { lid.visible = false; F.open = true; } },
    place(run, i) { const pt = run.pt, s = W.spot(pt, i, pt.F.r + 2.2), top = Math.max(0.9, pt.F.lidY - 0.5); return { sx: pt.x, sz: pt.z, x: s.x, z: s.z, T: L.cake.climb + WAYS.hop, pose: 'crawl', arc: 1, path(k, o) { const a = Math.min(1, k / 0.5), c = Math.max(0, (k - 0.5) / 0.5); o.x = pt.x + (s.x - pt.x) * ease(c); o.z = pt.z + (s.z - pt.z) * ease(c); o.y = top * (0.35 + 0.65 * ease(a)) * (1 - c * c) + Math.sin(Math.PI * c) * 1.3; } }; },
  });

  // ------------------------------------------------------------------ 34 the fabricator (market: the big hamper that keeps handing them out): one at a time, slowly, until it is broken
  W.add({ id: 'fabricator', layer: 'both', weight: 1.3, max: L.fab.cap, maxR: 1.4, T: { open: 0.5, close: 0.5, gap: 0.35 }, markR: 2.4, deny: 'lose', denyWhy: 'broken',
    setup() {
      this.pts = [];
      stand(this.pts, L.fab.n, 2.0, () => grp(W.P, war ? {
        base: (b) => { b.box(0x2a2e36, 3.4, 0.5, 3.0, 0, 0.25, 0); b.box(0x3a3f48, 1.0, 3.2, 3.0, -1.2, 2.1, 0); b.box(0x16171a, 2.2, 0.16, 2.4, 0.5, 0.58, 0); for (const s of [-1, 1]) b.gbox(0xff78dc, 2.2, 0.12, 2.4, 0.12, -0.68, 2.0, s * 1.2); b.gbox(0xff78dc, 2.4, 0.5, 0.5, 0.5, -1.2, 3.9, 0); b.cyl(0x596170, 0.3, 0.4, 0.9, 8, -1.2, 4.2, 0); },
        arm0: (b) => { b.box(0x596170, 2.0, 0.2, 0.2, 1.0, 0, 0); b.box(0xffd020, 0.3, 0.7, 0.3, 2.0, -0.35, 0); b.gball(0xfff0b0, 2.6, 0.12, 1, 2.0, -0.75, 0); },
        arm1: (b) => { b.box(0x596170, 2.0, 0.2, 0.2, 1.0, 0, 0); b.box(0xffd020, 0.3, 0.7, 0.3, 2.0, -0.35, 0); b.gball(0xfff0b0, 2.6, 0.12, 1, 2.0, -0.75, 0); },
      } : {
        base: (b) => { b.box(0xc9a070, 1.4, 3.0, 3.2, -1.2, 1.5, 0); for (let k = 0; k < 9; k++) b.box(0xa67a50, 1.44, 0.08, 3.24, -1.2, 0.3 + k * 0.32, 0); b.box(0xfff4e0, 2.4, 0.16, 2.6, 0.6, 0.5, 0); b.box(0xd8442f, 2.44, 0.5, 2.64, 0.6, 0.2, 0); b.box(0xd8442f, 1.6, 0.3, 3.4, -1.2, 3.1, 0); b.torus(0x8a5a36, 0.7, 0.1, -1.2, 3.6, 0, 0, 0, 0, 12); },
        arm0: (b) => { b.box(0x8a5a36, 2.0, 0.14, 0.14, 1.0, 0, 0); b.cone(0xffd84a, 0.24, 0.5, 6, 2.0, -0.3, 0, Math.PI); },
        arm1: (b) => { b.box(0x8a5a36, 2.0, 0.14, 0.14, 1.0, 0, 0); b.cone(0xff8ab0, 0.24, 0.5, 6, 2.0, -0.3, 0, Math.PI); },
      }), L.fab.hp, war ? [0x2a2e36, 0xff78dc] : [0xc9a070, 0xd8442f, 0xfff4e0], 20);
      for (const q of this.pts) { const P = q.F.group.userData.parts; P.arm0.position.set(-0.7, 2.6, 1.0); P.arm1.position.set(-0.7, 2.6, -1.0); }
      if (!this.pts.length) throw new Error('nowhere for it');
    },
    points(Wy, pl) { for (const q of this.pts) toward(q, pl); return this.pts; },
    ok(Wy, pt) { return pt.F.ob.alive; },
    broken(run) { return !run.pt.F.ob.alive; },
    _arms(run, busy) { const F = run.pt.F; if (!F.ob.alive) return; const P = F.group.userData.parts, t = run.t; P.arm0.rotation.y = busy ? Math.sin(t * 7) * 0.5 - 0.4 : P.arm0.rotation.y * 0.9; P.arm1.rotation.y = busy ? Math.sin(t * 7 + 2) * 0.5 + 0.4 : P.arm1.rotation.y * 0.9; P.arm0.rotation.z = busy ? -0.25 + Math.sin(t * 11) * 0.12 : 0; P.arm1.rotation.z = busy ? -0.25 + Math.cos(t * 11) * 0.12 : 0; },
    tell(run, k, dt) { this._arms(run, k > 0.3); const pt = run.pt; if (k > 0.3 && Math.random() < dt * 10) { const a = pt.F.group.rotation.y; if (war) g.fx.sparks(pt.x + Math.cos(a) * 0.5, 1.2, pt.z - Math.sin(a) * 0.5, 2, 0xfff0b0, 5); else if (g.fx._stars) g.fx._stars(pt.x + Math.cos(a) * 0.5, 1.4, pt.z - Math.sin(a) * 0.5, 1, 0.6); } if (((run.kn = (run.kn || 0.2) - dt)) <= 0) { run.kn = 0.4; snd(g, war ? 'chain' : 'click', pt.x, pt.z, { vol: 0.6, pitch: 0.7 }); } },
    during(run, dt) { this._arms(run, run.live > 0); const pt = run.pt; if (run.live > 0 && Math.random() < dt * 14) { const a = pt.F.group.rotation.y, x = pt.x + Math.cos(a) * 0.5, z = pt.z - Math.sin(a) * 0.5; if (war) g.fx.sparks(x + jit(1), 1.0 + Math.random(), z + jit(1), 2, 0xfff0b0, 5); else if (g.fx._stars) g.fx._stars(x, 1.4, z, 1, 0.8); } },
    close(run) { this._arms(run, false); },
    place(run, i) { const pt = run.pt, a = pt.F.group.rotation.y, bx = pt.x + Math.cos(a) * 0.5, bz = pt.z - Math.sin(a) * 0.5, s = W.spot({ x: bx, z: bz, nx: Math.cos(a), nz: -Math.sin(a) }, i % 3, 3.2), T = L.fab.build + WAYS.hop; snd(g, 'charge', bx, bz, { dur: L.fab.build, vol: 0.3, pitch: 1.2 }); return { sx: bx, sz: bz, x: s.x, z: s.z, T, pose: 'packed', path(k, o) { const t = k * T, c = Math.max(0, (t - L.fab.build) / WAYS.hop); o.x = bx + (s.x - bx) * ease(c); o.z = bz + (s.z - bz) * ease(c); o.y = 0.66 * Math.min(1, t / (L.fab.build * 0.3)) * (1 - c) + Math.sin(Math.PI * c) * 0.7; } }; },
  });

  // ------------------------------------------------------------------ 33 barrels (war: drums) rolling in down a marked lane; each stops, splits, and a frame unfolds out of it
  W.add({ id: 'barrel', layer: 'both', weight: 1, max: L.barrel.n, maxR: 1.3, T: { tell: 1.6, open: L.barrel.len / L.barrel.speed, close: 0.3, gap: L.barrel.crack }, markR: 2,
    setup() {
      W.pool('barrel', L.barrel.n, (wr, P) => mk(P, (b) => { b.cyl(wr ? 0x4a5046 : 0xb9824e, 0.95, 0.95, 1.9, 12, 0, 0, 0, 0, 0, H); for (const s of [-0.7, 0, 0.7]) b.cyl(wr ? 0xffd020 : 0x5a4030, 1.0, 1.0, 0.14, 12, s, 0, 0, 0, 0, H); for (const s of [-1, 1]) b.cyl(wr ? 0x2a2e36 : 0x8a5a36, 0.8, 0.8, 0.06, 10, s * 0.96, 0, 0, 0, 0, H); if (wr) b.gbox(0xff4030, 2, 0.3, 0.3, 0.06, 0.98, 0, 0); }));
    },
    // in from the border toward the player: the place is where the first one stops
    points(Wy, pl) {
      const out = [], D = g.director; if (!D || W.free('barrel') < L.barrel.n) return out;
      for (const E of D.entries) {
        if (E.kind !== 'tunnel' || !w.sdf) continue; const d = Math.hypot(pl.x - E.x, pl.z - E.z); if (d < L.barrel.len + 6 || d > L.barrel.len + 34) continue;
        const nx = (pl.x - E.x) / d, nz = (pl.z - E.z) / d, len = L.barrel.len, ex = E.x + nx * len, ez = E.z + nz * len;
        if (!w.inside(ex, ez) || !w.los(E.x, E.z, ex, ez) || (w.heightAt && Math.abs(w.heightAt(ex, ez) || 0) > 0.15)) continue;
        out.push({ x: E.x, z: E.z, nx, nz, mx: ex, mz: ez, rx: ex, rz: ez, len });
      }
      return out;
    },
    begin(run) { const pt = run.pt; run.lane = W.lane(pt.x, pt.z, Math.atan2(pt.nx, pt.nz), pt.len + 1.2, L.barrel.wid, run.T.tell + run.T.open); run.b = []; run.hit = false; const n = Math.min(L.barrel.n, run.group.units.filter((u) => !u.swarm).length); for (let i = 0; i < n; i++) { const p = W.take('barrel'); if (!p) break; run.props['b' + i] = p; run.b.push({ p, d: -i * 2.6 - 1.5, stop: pt.len - i * 2.5, done: false }); at(p, pt.x - pt.nx * (1.5 + i * 2.6), 0.95, pt.z - pt.nz * (1.5 + i * 2.6), Math.atan2(pt.nx, pt.nz)); p.scale.setScalar(0.05); } },
    tell(run, k, dt) { for (const q of run.b) q.p.scale.setScalar(Math.min(1, 0.05 + k * 3)); if (((run.kn = (run.kn || 0.2) - dt)) <= 0) { run.kn = 0.5; g.audio.play('rumble', { vol: 0.3, pitch: 1.5 }); snd(g, 'thump', run.pt.x, run.pt.z, { vol: 0.5, pitch: 1.2 }); } },
    _roll(run, dt) {
      const pt = run.pt, pl = g.player; let rolling = false;
      for (const q of run.b) { if (q.done || q.d >= q.stop) continue; rolling = true; const st = L.barrel.speed * dt * (q.stop - q.d < 3 ? 0.35 + (q.stop - q.d) / 4.6 : 1); q.d = Math.min(q.stop, q.d + st); const x = pt.x + pt.nx * q.d, z = pt.z + pt.nz * q.d; q.p.position.set(x, 0.95, z); q.spin = (q.spin || 0) + st / 0.95; q.p.rotation.set(0, Math.atan2(pt.nx, pt.nz), 0); q.p.rotateX(q.spin); if (Math.random() < dt * 9) g.fx.dust(x, z, 1, 0.3, 0.8);
        if (!run.hit && pl && pl.alive && !(pl.dashT > 0) && Math.hypot(pl.x - x, pl.z - z) < 0.95 + (pl.radius || 1) && q.stop - q.d > 0.4) { run.hit = true; try { g.damage(pl, L.barrel.dmg, { x: pl.x, z: pl.z, y: 1.2, dx: pt.nx, dz: pt.nz, kind: 'ram' }); pl.vx += pt.nx * L.barrel.push; pl.vz += pt.nz * L.barrel.push; } catch (e) { report('ways:barrelHit', e); } } }
      return rolling;
    },
    opening(run) { snd(g, 'dash', run.pt.x, run.pt.z, { vol: 0.5, pitch: 0.6 }); },
    open(run, k, dt) { this._roll(run, dt); },
    during(run, dt) { this._roll(run, dt); },
    place(run, i) {
      const pt = run.pt, q = run.b[i % Math.max(1, run.b.length)]; if (!q) return null;
      const x = pt.x + pt.nx * q.stop, z = pt.z + pt.nz * q.stop, side = i % 2 ? 1 : -1, s = w.freePoint(x - pt.nz * side * 2.4 + pt.nx, z + pt.nx * side * 2.4 + pt.nz, 0, 1.2);
      q.done = true; q.d = q.stop; q.p.position.set(x, 0, z); q.p.visible = false; g.fx.debris(x, 1, z, 9, war ? [0x4a5046, 0xffd020] : [0xb9824e, 0x5a4030], 7); g.fx.dust(x, z, 5, 0.5, 1.8); snd(g, 'break', x, z, { vol: 0.7, pitch: 1.1 });
      return { sx: x, sz: z, x: s.x, z: s.z, sy: 0.2, T: 0.55, arc: 0.9, pose: 'packed' };
    },
  });

  // ------------------------------------------------------------------ 34 trunk cables (war): lines come down out of the dark and they slide down them
  W.add({ id: 'trunk', layer: 'war', weight: 1.1, max: L.cable.n * 2, maxR: 1.4, T: { open: 0.3, close: 0.7, gap: 0.45 }, markR: 2.6,
    setup() { W.pool('cable', L.cable.n, (wr, P) => mk(P, (b) => { b.box(0x1a1c20, 0.12, 22, 0.12, 0, 11, 0); for (let i = 0; i < 11; i++) b.box(i % 2 ? 0x3c4148 : 0x23262b, 0.2, 0.3, 0.2, 0, 1 + i * 2, 0); b.gbox(0x7fe8ff, 2.2, 0.26, 0.2, 0.26, 0, 0.15, 0); b.cyl(0x596170, 0.24, 0.1, 0.4, 6, 0, -0.1, 0); })); },
    points(Wy, pl) { return W.free('cable') >= 2 ? openPoints(W, pl, 8) : []; },
    begin(run) { const pt = run.pt; run.c = []; const n = Math.min(L.cable.n, Math.max(2, run.group.units.filter((u) => !u.swarm).length)); for (let i = 0; i < n; i++) { const p = W.take('cable'); if (!p) break; const a = (i / n) * 6.283, x = pt.x + Math.cos(a) * 1.9, z = pt.z + Math.sin(a) * 1.9; run.props['c' + i] = p; run.c.push({ p, x, z }); at(p, x, L.cable.y + 6, z, 0); } },
    tell(run, k) { for (const q of run.c) q.p.position.y = (1 - ease(k)) * (L.cable.y + 6) + 2.9; if (k > 0.2 && !run.sn) { run.sn = 1; snd(g, 'chain', run.pt.x, run.pt.z, { vol: 0.8, pitch: 0.5 }); g.audio.play('glitch', { vol: 0.25, soft: true }); } },
    place(run, i) { const q = run.c[i % Math.max(1, run.c.length)], pt = run.pt; if (!q) return null; const s = W.spot({ x: q.x, z: q.z, nx: pt.nx, nz: pt.nz }, 0, 1.6 + Math.floor(i / run.c.length) * 1.8); return { sx: q.x, sz: q.z, x: s.x, z: s.z, T: L.cable.lower + 0.3, pose: 'ride', arc: 1, path(k, o) { const t = k * (L.cable.lower + 0.3), a = Math.min(1, t / L.cable.lower), c = Math.max(0, (t - L.cable.lower) / 0.3); o.x = q.x + (s.x - q.x) * c; o.z = q.z + (s.z - q.z) * c; o.y = L.cable.y * (1 - a) * (1 - a); } }; },
    close(run, k) { for (const q of run.c) q.p.position.y = 2.9 + ease(k) * (L.cable.y + 8); },
  });

  // ------------------------------------------------------------------ 35 a Choir Tap feeds them out, a few at a time, until it is cut
  W.add({ id: 'tap', layer: 'war', weight: 1.5, max: L.tap.cap, maxR: 1.4, T: { open: 0.3, close: 0.3, gap: 0.6 }, markR: 2.2, deny: 'lose', denyWhy: 'cut',
    setup() { if (!g.trunks || !g.trunks.taps || !g.trunks.taps.length) throw new Error('no taps'); },
    points(Wy, pl) { const out = []; for (const t of g.trunks.taps) { if (!t.ob.alive) continue; const q = toward({ x: t.x, z: t.z, tap: t }, pl); q.mx = t.x + q.nx * L.tap.off; q.mz = t.z + q.nz * L.tap.off; out.push(q); } return out; },
    broken(run) { return !run.pt.tap.ob.alive; },
    _line(run, x, y, z) { const t = run.pt.tap; if (g.fx.beam) g.fx.beam(t.x, 2.9, t.z, x, y, z, 0x7fe8ff, 0.1, 0.14, 2.4); },
    tell(run, k, dt) { const pt = run.pt; if (((run.kn = (run.kn || 0) - dt)) <= 0) { run.kn = 0.22; this._line(run, pt.mx + jit(1.2), 0.1, pt.mz + jit(1.2)); g.fx.sparks(pt.x, 2.9, pt.z, 1, 0x7fe8ff, 4); } if (k > 0.3 && !run.sn) { run.sn = 1; g.audio.play('glitch', { vol: 0.3, soft: true }); snd(g, 'charge', pt.x, pt.z, { dur: run.T.tell * 0.7, vol: 0.4, pitch: 1.4 }); } },
    during(run, dt) { if (((run.kn = (run.kn || 0) - dt)) <= 0) { run.kn = 0.12; for (const a of W.acts) if (a.run === run) this._line(run, a.e.x, a.e.y + 1.6, a.e.z); } },
    place(run, i) { const pt = run.pt, s = W.spot({ x: pt.mx, z: pt.mz, nx: pt.nx, nz: pt.nz }, i, 1.2); return { sx: s.x, sz: s.z, x: s.x, z: s.z, sy: L.tap.y, lin: true, T: L.tap.lower, pose: 'packed', arc: 0.6 }; },
  });

  // ------------------------------------------------------------------ 34 out of wrecks and remains (war): something moves in a pile, and a frame drags itself clear
  W.add({ id: 'remains', layer: 'war', weight: 1.2, max: L.remains.cap, maxR: 1.3, T: { tell: 1.7, open: 0.2, close: 0.2, gap: 0.8 }, markR: 2,
    points(Wy, pl) {
      const out = [];
      for (const rem of (g.remains && g.remains.list) || []) { if (rem.sink || rem.gone || !(rem.r >= L.remains.minR) || rem.wayUsed) continue; out.push(toward({ x: rem.x, z: rem.z, rem }, pl)); if (out.length >= 8) break; }
      for (const q of (g.hveh && g.hveh.wrecks) || []) { const v = q.v; if (!v || !v.hulk || v.sunk || !v.root || q.fall || q.shrink) continue; out.push(toward({ x: v.x, z: v.z, hulk: v }, pl)); }
      for (const q of out) { q.mx = q.x + q.nx * 2; q.mz = q.z + q.nz * 2; }
      return out;
    },
    begin(run) { if (run.pt.rem) run.pt.rem.wayUsed = true; },
    broken(run) { const pt = run.pt; return pt.rem ? !!pt.rem.gone : !pt.hulk.root; },
    deny: 'fail', denyWhy: 'broken',
    tell(run, k, dt) { const pt = run.pt; g.fx.icon('warn', pt.x, 3.2, pt.z, 1.2); if (Math.random() < dt * 7) { g.fx.debris(pt.x + jit(1.6), 0.6, pt.z + jit(1.6), 1, [0x3a3d44, 0xb0121c], 3); g.fx.dust(pt.x + jit(2), pt.z + jit(2), 1, 0.3, 0.8); } if (((run.kn = (run.kn || 0.3) - dt)) <= 0) { run.kn = 0.6; snd(g, 'clank', pt.x, pt.z, { vol: 0.4, pitch: 0.6 }); } },
    place(run, i) { const pt = run.pt, s = W.spot(pt, i, 3); g.fx.debris(pt.x, 0.8, pt.z, 6, [0x3a3d44, 0x596170, 0xb0121c], 6); snd(g, 'break', pt.x, pt.z, { vol: 0.5, pitch: 0.7 }); return { sx: pt.x + jit(0.8), sz: pt.z + jit(0.8), x: s.x, z: s.z, sy: -0.5, T: L.remains.crawl, pose: 'crawl', lin: false }; },
  });

  // ------------------------------------------------------------------ 37 a signaller sends up a flare and the drop comes down on it: stop the signaller first and nobody comes
  W.add({ id: 'flare', layer: 'both', weight: 1.1, max: 6, batch: 9, T: { tell: L.flare.T, open: 0.1, close: 0.4, gap: 0.2 }, markR: L.flare.r, deny: 'lose', denyWhy: 'flare',
    points(Wy, pl) {
      const out = [];
      for (const e of g.enemies) { if (!e.alive || !e.mech || e.isBoss || e.isVehicle || e.state !== 'fight' || e.wayT > 0 || e.signal || (e.post && e.post.asleep) || (e.def && (e.def.boss || e.def.mini || e.def.holo)) || e.stunT > 0.2) continue; const d = Math.hypot(e.x - pl.x, e.z - pl.z); if (d < WAYS.minDist || d > L.flare.near) continue; const q = toward({ x: e.x, z: e.z, e }, pl); q.mx = e.x - q.nx * 3.4; q.mz = e.z - q.nz * 3.4; if (!w.inside(q.mx, q.mz)) continue; out.push(q); if (out.length >= 5) break; }
      return out;
    },
    ok(Wy, pt) { return pt.e.alive && !pt.e.signal; },
    begin(run) { const e = run.pt.e; e.signal = run; run.fl = 0; g.floatText(e.x, 4.4, e.z, WAYS_SAY.signal[Theme.idx], 'warn'); if (e.mech && e.mech.emote) e.mech.emote('roar', run.T.tell); },
    broken(run) { return run.stage === 'tell' && !run.pt.e.alive; },
    tell(run, k, dt) {
      const e = run.pt.e; if (!e.alive) return; run.pt.x = e.x; run.pt.z = e.z;
      control(e, 'hold', 0.2); g.fx.icon('warn', e.x, (e.gy || 0) + 5.2, e.z, 1.6);
      if ((run.fl -= dt) <= 0) { run.fl = 0.3; const col = war ? 0xff4030 : 0xffd84a; if (g.fx.beam) g.fx.beam(e.x, (e.gy || 0) + 3.4, e.z, e.x + jit(0.6), (e.gy || 0) + 8 + k * 16, e.z + jit(0.6), col, 0.2, 0.3, 2.6); g.fx.sparks(e.x, (e.gy || 0) + 4, e.z, 3, col, 6); snd(g, war ? 'beep' : 'chime', e.x, e.z, { vol: 0.5, pitch: 0.8 + k * 0.6 }); }
    },
    opening(run) { const e = run.pt.e; if (e.alive) { g.fx.ring(e.x, e.z, 1, 9, 0.6, war ? 0xff4030 : 0xe0527a, 2.4); snd(g, 'warn2', e.x, e.z, { vol: 0.6 }); } },
    release(run, u, k) { const pt = run.pt, p = run.ctx.spot(pt.mx + (k % 3 - 1) * 3, pt.mz + Math.floor(k / 3) * 3, 0, 1.6); return !!run.ctx.release(u, p.x, p.z, { how: 'pod', delay: 0.2 + k * 0.22 }); },
    end(run) { const e = run.pt.e; if (e) e.signal = null; if (run.denied) W.stats.flareStopped = (W.stats.flareStopped || 0) + 1; },
  });

  // ------------------------------------------------------------------ 36 a fallen husk stood back up (war): a support or an elite holds a line on a pile of remains for a few seconds, in plain sight
  W.add({ id: 'raise', layer: 'war', weight: 1, max: 1, special: true, T: { tell: L.raise.T, open: 0.2, close: 0.3, gap: 0.3 }, markR: 2, deny: 'lose', denyWhy: 'raise',
    points() { return []; }, // never chosen for a group: only the raiser starts it (below)
    begin(run) { const pt = run.pt; pt.rem.wayUsed = true; pt.raiser.raising = run; g.floatText(pt.raiser.x, 4.4, pt.raiser.z, 'RAISING A HUSK', 'warn'); },
    broken(run) { const r = run.pt.raiser; return run.stage === 'tell' && (!r.alive || !!run.pt.rem.gone || (r.stunT > 0.35 && !run.holdMine)); },
    tell(run, k, dt) {
      const pt = run.pt, r = pt.raiser; if (!r.alive) return;
      run.holdMine = r.stunT <= 0.32; if (run.holdMine) control(r, 'hold', 0.3);
      g.fx.icon('warn', pt.x, 3.4, pt.z, 1.3);
      if (((run.kn = (run.kn || 0) - dt)) <= 0) { run.kn = 0.16; if (g.fx.beam) g.fx.beam(r.x, (r.gy || 0) + 2.4, r.z, pt.x + jit(0.8), 0.6 + k * 1.2, pt.z + jit(0.8), 0xff78dc, 0.12, 0.2, 2.4); g.fx.sparks(pt.x + jit(1.4), 0.5 + k, pt.z + jit(1.4), 1, 0xff78dc, 3); }
      if (((run.sn = (run.sn || 0) - dt)) <= 0) { run.sn = 0.8; snd(g, 'charge', pt.x, pt.z, { dur: 0.7, vol: 0.3, pitch: 0.5 + k * 0.5 }); }
    },
    place(run, i) { const pt = run.pt; if (!pt.rem.sink && !pt.rem.gone) pt.rem.sink = 1.4; g.fx.debris(pt.x, 1, pt.z, 8, [0x3a3d44, 0xb0121c], 6); return { sx: pt.x, sz: pt.z, x: pt.x + pt.nx * 1.6, z: pt.z + pt.nz * 1.6, sy: -1.0, T: 1.3, pose: 'packed' }; },
    end(run) { const r = run.pt.raiser; if (r) r.raising = null; },
  });
  // who raises, and when: looked at once a second from remains.js (war layer only)
  let rt = L.raise.first, raised = [];
  W.idle = (dt) => {
    if (!W.methods.has('raise') || g.state !== 'play' || !g.entries || !g.remains) return;
    if ((rt -= dt) > 0) return; rt = 1.5;
    raised = raised.filter((e) => e.alive); if (raised.length >= L.raise.cap) return;
    const D = g.director; if (D && D.room() < 1.5) return;
    if (!ENEMY_DEFS.grunt || (g.roster && g.roster.has && !g.roster.has('grunt'))) return;
    const pl = g.player;
    for (const r of g.enemies) {
      if (!r.alive || !r.mech || r.isBoss || r.raising || r.signal || r.state !== 'fight' || r.stunT > 0 || (r.post && r.post.asleep)) continue;
      if (!(r.def && (r.def.elite || r.role === 'support' || r.def.ai === 'medic' || r.def.ai === 'carrier'))) continue;
      for (const rem of g.remains.list) {
        if (rem.sink || rem.gone || rem.wayUsed || !(rem.r >= L.remains.minR)) continue;
        const d = Math.hypot(rem.x - r.x, rem.z - r.z), dp = Math.hypot(rem.x - pl.x, rem.z - pl.z); if (d > L.raise.reach || d < 2.5 || dp < 6 || dp > 40) continue;
        const pt = toward({ x: rem.x, z: rem.z, rem, raiser: r }, pl); pt.mx = rem.x; pt.mz = rem.z;
        try { g.entries.launch([['grunt', 1]], { entry: 'raise', site: { x: rem.x, z: rem.z, pt, near: true }, near: { x: rem.x, z: rem.z, radius: 0 }, soft: true, unit: { hpMul: L.raise.hull }, on: (e) => { raised.push(e); e.raised = true; } }); W.stats.raised = (W.stats.raised || 0) + 1; } catch (e) { report('ways:raise', e); }
        rt = L.raise.every; return;
      }
    }
  };
}
const WAYS_SAY = { signal: ['Ringing for a table!', 'SIGNALLING // DROP IT'] };
void WAY_DENY;
