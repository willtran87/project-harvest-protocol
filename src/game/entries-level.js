// @ts-check
// Entrances that use the level (ent-ways, group D): doors with a shutter, a lift out of the floor, a burrowers' mound,
// hatches, a breach in the border, climbers over the water's edge, bounce pads, a raised gate, rooftops,
// and hostiles standing about dressed as stalls. Each is a method for entries-kit.js; numbers are in data/entryways.js.
import { report } from '../core/report.js';
import { Builder } from '../gfx/build.js';
import { rand } from '../core/util.js';
import { R } from './layout.js';
import { WAYS } from '../data/entryways.js';
import { ease } from './entries-kit.js';

const H = Math.PI / 2;
export const mk = (P, fn) => { const b = new Builder(P); fn(b); const m = b.build(undefined, { shadow: false }); return m; };
export const grp = (P, parts) => { const g = mk(P, parts.base || (() => {})); g.userData.parts = {}; for (const k in parts) if (k !== 'base') { const c = mk(P, parts[k]); g.add(c); g.userData.parts[k] = c; } return g; };
export const at = (o, x, y, z, yaw) => { o.position.set(x, y, z); if (yaw !== undefined) o.rotation.y = yaw; return o; };
export const snd = (g, n, x, z, o) => { try { if (g.audio.playAt) g.audio.playAt(n, x, z, o); else g.audio.play(n, o); } catch (e) { /* sound only */ } };
const jit = (a) => (Math.random() - 0.5) * a;

// open, level ground where a floor prop can go: clear of routes' furniture, buildings, decks, water and goals
function openAt(g, w, x, z) {
  if (!w.inside(x, z)) return false;
  if (w.heightAt && Math.abs(w.heightAt(x, z) || 0) > 0.12) return false;
  if (w.sdf && w.sdf(x, z) < 3.2) return false;
  if (w.plan && (w.plan.at(x, z) & (R.TRAM | R.GATE | R.OBJ | R.BIG | R.SPAWN))) return false;
  if (g.structs && g.structs.buildingAt && g.structs.buildingAt(x, z, 1.5)) return false;
  if (w.rayHit) for (let a = 0; a < 4; a++) if (w.rayHit(x, z, Math.cos(a * H), Math.sin(a * H), 2.8) < 2.7) return false;
  return true;
}
// Checking a spot costs ~0.15 ms and the chooser asks every method for its places at once (each must stay under 1 ms), so
// the level's open ground is measured once, behind the loading screen, and each ask picks from it (WAYS.open).
export function openSetup(W) {
  const g = W.g, w = g.world, O = WAYS.open, out = [];
  if (!w || !w.randomSpot) return;
  for (let i = 0; i < O.tries && out.length < O.keep; i++) { let p = null; try { p = w.randomSpot(); } catch (e) { p = null; } if (p && openAt(g, w, p.x, p.z)) out.push({ x: p.x, z: p.z }); }
  W.open = out;
}
// up to n such spots between r0 and r1 from the player, each facing it (fresh objects: the methods hang their own data on them)
export function openPoints(W, pl, n = 9, r0 = WAYS.minDist + 1, r1 = WAYS.best + 9) {
  const g = W.g, w = g.world, out = [];
  if (!W.open) { // (no measured ground: a few spots checked here)
    for (let i = 0; i < n; i++) { const p = w.freePoint(pl.x, pl.z, r0, r1); if (p && openAt(g, w, p.x, p.z)) { const d = Math.hypot(pl.x - p.x, pl.z - p.z) || 1; out.push({ x: p.x, z: p.z, nx: (pl.x - p.x) / d, nz: (pl.z - p.z) / d }); } }
    return out;
  }
  const C = [], a2 = r0 * r0, b2 = r1 * r1;
  for (const q of W.open) { const dx = q.x - pl.x, dz = q.z - pl.z, d2 = dx * dx + dz * dz; if (d2 >= a2 && d2 <= b2) C.push(q); }
  for (let i = 0; i < n && C.length; i++) { const j = (Math.random() * C.length) | 0, q = C[j]; C[j] = C[C.length - 1]; C.pop(); const d = Math.hypot(pl.x - q.x, pl.z - q.z) || 1; out.push({ x: q.x, z: q.z, nx: (pl.x - q.x) / d, nz: (pl.z - q.z) / d }); }
  return out;
}

export function registerLevel(W) {
  const g = W.g, w = g.world, war = W.war, L = WAYS;
  try { openSetup(W); } catch (e) { report('ways:open', e); }

  // ------------------------------------------------------------------ 24 doors: a shutter rolls up, a lamp comes on, they file out
  W.add({ id: 'door', layer: 'both', weight: 1.2, max: 6, maxR: L.door.maxR, swarm: true, near: true, T: { open: L.door.open, close: L.door.close, gap: 0.5 }, markR: 2.4, deny: 'fail', blockWait: L.door.blockWait,
    setup() {
      this.pts = [];
      for (const B of (g.structs && g.structs.buildings) || []) for (const d of B.doors || []) this.pts.push({ x: d.x, z: d.z, nx: d.nx, nz: d.nz, B, name: B.name, mx: d.x + d.nx * 3, mz: d.z + d.nz * 3, rx: d.x + d.nx * 3.2, rz: d.z + d.nz * 3.2 });
      if (!this.pts.length) throw new Error('no doors');
      W.pool('shutter', 2, (wr, P) => grp(P, {
        base: (b) => { b.box(wr ? 0x2a2e36 : 0xd8442f, 4.9, 0.34, 0.5, 0, 3.02, 0); b.box(wr ? 0x444a55 : 0xfff4e0, 4.9, 0.08, 0.56, 0, 2.83, 0); },
        slat: (b) => { for (let i = 0; i < 9; i++) b.box(wr ? (i % 2 ? 0x596170 : 0x4a515e) : (i % 2 ? 0xfff1d6 : 0xf4b8a8), 4.5, 0.31, 0.09, 0, -0.16 - i * 0.31, 0); b.box(wr ? 0xffd020 : 0xd8442f, 4.5, 0.12, 0.13, 0, -2.84, 0); },
        lamp: (b) => { b.gbox(wr ? 0xff4030 : 0xffe08a, 2.4, 0.5, 0.2, 0.2, 0, 3.32, 0.2); },
      }));
    },
    points() { return this.pts; },
    ok() { return !!W.free('shutter'); },
    end(run) { run.pt.opener = null; },
    begin(run) { const pt = run.pt, p = (run.props.sh = W.take('shutter')); if (p) { at(p, pt.x, 0, pt.z, Math.atan2(pt.nx, pt.nz)); const S = p.userData.parts.slat; S.position.set(0, 2.86, 0); S.scale.y = 0.02; } run.kn = 0.2; },
    tell(run, k, dt) {
      const p = run.props.sh, pt = run.pt; if (!p) return; const S = p.userData.parts;
      S.slat.scale.y = Math.min(1, 0.02 + k / 0.18); S.lamp.visible = Math.sin(run.t * 14) > -0.2;
      const o = pt.opener; // whoever called for them (the Greeter) is seen to open it: a line from its raised arm to the lamp over the door
      if (o && o.alive && g.fx.beam && ((run.bm = (run.bm || 0) - dt)) <= 0) { run.bm = 0.25; g.fx.beam(o.x, (o.gy || 0) + 4, o.z, pt.x, 3.3, pt.z, war ? 0xff4030 : 0xff8ab8, 0.1, 0.25, 2.2); }
      if ((run.kn -= dt) <= 0 && k > 0.2) { run.kn = 0.55; S.slat.position.z = 0.1; snd(g, 'clank', pt.x, pt.z, { vol: 0.5, pitch: 0.8 }); g.fx.dust(pt.x + pt.nx * 0.6, pt.z + pt.nz * 0.6, 2, 0.3, 1.2); } else S.slat.position.z *= 0.8;
    },
    blocked(run) { const pt = run.pt; return W.hullAt(pt.x + pt.nx * 2.2, pt.z + pt.nz * 2.2, L.door.blockR) || W.hullAt(pt.x + pt.nx * 0.8, pt.z + pt.nz * 0.8, 1.9, true) ? 'blocked' : null; },
    opening(run) { snd(g, 'vehDoor', run.pt.x, run.pt.z, { vol: 0.9 }); },
    open(run, k) { const p = run.props.sh; if (!p) return; p.userData.parts.slat.scale.y = 1 - 0.94 * ease(k); p.userData.parts.lamp.visible = true; },
    place(run, i) { const pt = run.pt, s = W.spot(pt, i, L.door.reach); return { sx: pt.x - pt.nx * 1.5 - pt.nz * ((i % 2) - 0.5) * 1.6, sz: pt.z - pt.nz * 1.5 + pt.nx * ((i % 2) - 0.5) * 1.6, x: s.x, z: s.z, T: 0.62, pose: 'duck', push: 5 }; },
    close(run, k) { const p = run.props.sh; if (!p) return; const S = p.userData.parts; S.slat.scale.y = k < 0.6 ? 0.06 + 0.94 * ease(k / 0.6) : 1; if (k >= 0.6) p.scale.setScalar(Math.max(0.01, 1 - (k - 0.6) / 0.4)); S.lamp.visible = false; },
  });

  // ------------------------------------------------------------------ 25 a lift out of the floor with a squad standing on it
  W.add({ id: 'lift', layer: 'both', weight: 1, max: 8, frames: true, batch: L.lift.per, T: { open: L.lift.open, close: 0.9, gap: L.lift.rise + 1.5 }, markR: L.lift.r, deny: 'fail', blockWait: 3.5, boss: true,
    setup() {
      W.pool('lift', 1, (wr, P) => grp(P, {
        base: (b) => { b.cyl(wr ? 0x0a0b0d : 0x3a2a22, 2.75, 2.75, 0.03, 20, 0, 0.035, 0); b.torus(wr ? 0xffd020 : 0xd8442f, 2.85, 0.09, 0, 0.07, 0, H, 0, 0, 20); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; b.gbox(wr ? 0xff4030 : 0xffe08a, 2.2, 0.22, 0.08, 0.22, Math.cos(a) * 2.98, 0.08, Math.sin(a) * 2.98); } },
        l0: (b) => { b.box(wr ? 0x444a55 : 0xfaf3e4, 2.74, 0.07, 5.5, -1.37, 0, 0); for (let i = 0; i < 5; i++) b.box(wr ? 0xffd020 : 0xd8442f, 0.4, 0.075, 0.5, -0.3, 0, -2.2 + i * 1.1, 0, 0.7, 0); },
        l1: (b) => { b.box(wr ? 0x444a55 : 0xfaf3e4, 2.74, 0.07, 5.5, 1.37, 0, 0); for (let i = 0; i < 5; i++) b.box(wr ? 0xffd020 : 0xd8442f, 0.4, 0.075, 0.5, 0.3, 0, -2.2 + i * 1.1, 0, -0.7, 0); },
        plat: (b) => { b.cyl(wr ? 0x596170 : 0xfff1d6, 2.6, 2.6, 0.24, 20, 0, -0.12, 0); b.cyl(wr ? 0x2a2e36 : 0xb06a2a, 0.5, 0.6, 3.2, 8, 0, -1.8, 0); for (let i = 0; i < 4; i++) { const a = i * H + 0.78; b.box(wr ? 0xffd020 : 0xd8442f, 0.12, 0.7, 0.12, Math.cos(a) * 2.4, 0.3, Math.sin(a) * 2.4); } },
      }));
    },
    points(Wy, pl) { return W.free('lift') ? openPoints(W, pl, 10) : []; },
    begin(run) { const pt = run.pt, p = (run.props.lift = W.take('lift')); run.rel = -1; if (!p) return; at(p, pt.x, (w.heightAt ? w.heightAt(pt.x, pt.z) || 0 : 0) + 0.01, pt.z, Math.atan2(pt.nx, pt.nz)); const S = p.userData.parts; S.l0.position.set(0, 0.075, 0); S.l1.position.set(0, 0.075, 0); S.plat.position.y = -L.lift.depth; p.scale.setScalar(0.05); },
    tell(run, k, dt) { const p = run.props.lift; if (!p) return; p.scale.setScalar(Math.min(1, 0.05 + k / 0.12)); if (Math.random() < dt * 5) g.fx.sparks(run.pt.x + jit(5), 0.2, run.pt.z + jit(5), 1, war ? 0xffd27a : 0xfff0b0, 3); },
    blocked(run) { return W.hullAt(run.pt.x, run.pt.z, L.lift.blockR, true) ? 'held' : null; },
    opening(run) { snd(g, 'vent', run.pt.x, run.pt.z, { vol: 0.7, pitch: 0.7 }); snd(g, 'clank', run.pt.x, run.pt.z, { vol: 0.7, pitch: 0.6 }); },
    open(run, k) { const p = run.props.lift; if (!p) return; const S = p.userData.parts, q = ease(k) * 2.8; S.l0.position.x = -q; S.l1.position.x = q; S.l0.scale.x = S.l1.scale.x = 1 - ease(k) * 0.96; },
    place(run, i) { const pt = run.pt, a = (i % L.lift.per) * H + 0.78, r = run.n - Math.floor(i / L.lift.per) * L.lift.per > 1 ? 1.35 : 0, x = pt.x + Math.cos(a) * r, z = pt.z + Math.sin(a) * r; return { sx: x, sz: z, x, z, sy: -L.lift.depth, T: L.lift.rise, lin: true, pose: 'ride', safeK: 0.5, card: !!run.boss }; },
    released(run) { run.rel = 0; snd(g, 'charge', run.pt.x, run.pt.z, { dur: L.lift.rise, vol: 0.35, pitch: 0.6 }); },
    during(run, dt) { const p = run.props.lift; if (!p || run.rel < 0) return; run.rel += dt; const R0 = L.lift.rise, S = p.userData.parts, t = run.rel; S.plat.position.y = t < R0 ? -L.lift.depth * (1 - t / R0) : t < R0 + 0.7 ? 0 : -L.lift.depth * Math.min(1, (t - R0 - 0.7) / 0.7); if (t >= R0 && !run.thud) { run.thud = 1; g.fx.dust(run.pt.x, run.pt.z, 6, 0.5, 2.8); g.fx.shake(0.12); snd(g, 'land', run.pt.x, run.pt.z, { vol: 0.5 }); } if (t < R0) run.thud = 0; },
    landed(run, e) { const pt = run.pt, d = Math.hypot(e.x - pt.x, e.z - pt.z) || 1; e.kx = (e.x - pt.x) / d * 5 + pt.nx * 3; e.kz = (e.z - pt.z) / d * 5 + pt.nz * 3; },
    close(run, k) { const p = run.props.lift; if (!p) return; const S = p.userData.parts, q = (1 - ease(Math.min(1, k * 2))) * 2.8; S.plat.position.y = Math.min(S.plat.position.y, -L.lift.depth * Math.min(1, k * 2)); S.l0.position.x = -q; S.l1.position.x = q; S.l0.scale.x = S.l1.scale.x = 0.04 + ease(Math.min(1, k * 2)) * 0.96; if (k > 0.6) p.scale.setScalar(Math.max(0.01, 1 - (k - 0.6) / 0.4)); },
  });

  // ------------------------------------------------------------------ 26a burrowers: a marked mound heaves up and they haul themselves out; break the mound to stop the rest
  W.add({ id: 'burrow', layer: 'both', weight: 1, max: 5, frames: true, maxR: 1.6, T: { tell: 2.0, open: 0.25, close: 0.8, gap: 0.6 }, markR: 2.2, deny: 'lose', denyWhy: 'broken',
    setup() {
      this.obs = [];
      W.pool('mound', 3, (wr, P) => mk(P, (b) => {
        b.cone(wr ? 0x6a707a : 0x8a5a36, 2.1, 1.5, 9, 0, 0.75, 0); b.cone(wr ? 0x4a4f58 : 0x6a4426, 1.3, 0.8, 7, 0.2, 1.2, -0.1);
        for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + 0.3; b.box(wr ? (i % 2 ? 0x596170 : 0x4a4f58) : (i % 2 ? 0xe4d8c2 : 0xc2b294), 1.0, 0.16, 0.7, Math.cos(a) * 1.5, 0.42, Math.sin(a) * 1.5, 0.5 * Math.sin(a), a, -0.5 * Math.cos(a)); }
        b.cyl(0x0a0a0c, 0.7, 0.8, 0.06, 9, 0.2, 1.62, -0.1);
      }));
    },
    points(Wy, pl) { return W.free('mound') ? openPoints(W, pl, 8) : []; },
    begin(run) {
      const pt = run.pt, p = (run.props.mound = W.take('mound')); if (!p) return; at(p, pt.x, 0, pt.z, rand(0, 6.28)); p.scale.set(1, 0.02, 1); p.userData.dyn = true;
    },
    tell(run, k, dt) {
      if (!run.ob && !run.obDone && run.props.mound) { run.obDone = true; const pt = run.pt, p = run.props.mound; // (made solid on the tell's first frame: adding an obstacle costs ~1 ms, too much for plan())
        run.ob = w.addObstacle({ x: pt.x, z: pt.z, hx: 1.25, hz: 1.25, h: 1.1, alive: true, hp: L.burrow.hp, kind: 'waymound', mesh: p, colors: war ? [0x3c3f44, 0x596170] : [0xb9824e, 0xe4d8c2] }); }
      const p = run.props.mound, pt = run.pt; if (!p) return; p.scale.y = Math.min(1, 0.02 + ease(Math.min(1, k * 1.6))) + Math.sin(run.t * 30) * 0.03; if (Math.random() < dt * 9) g.fx.dust(pt.x + jit(3), pt.z + jit(3), 1, 0.35, 1.4); if (((run.rm = (run.rm || 0) - dt)) <= 0) { run.rm = 0.7; g.audio.play('rumble', { vol: 0.35, pitch: 1.3 }); snd(g, 'thump', pt.x, pt.z, { vol: 0.5 }); g.fx.shake(0.05); } },
    broken(run) { if (run.ob && !run.ob.alive) { run.props.mound = null; return true; } return false; },
    opening(run) { const pt = run.pt; g.fx.debris(pt.x, 1.2, pt.z, 10, war ? [0x3c3f44, 0x596170] : [0xb9824e, 0xe4d8c2], 8); g.fx.dust(pt.x, pt.z, 8, 0.6, 2.6); g.fx.shake(0.18); snd(g, 'break', pt.x, pt.z, { vol: 0.8, pitch: 0.7 }); },
    place(run, i) { const pt = run.pt, s = W.spot(pt, i, 3.0), sx = pt.x + 0.2, sz = pt.z - 0.1; return { sx, sz, x: s.x, z: s.z, sy: -1.2, T: L.burrow.climb + WAYS.hop, pose: 'crawl', safeK: 0.25, path(k, o) { const a = Math.min(1, k / 0.55), c = Math.max(0, (k - 0.55) / 0.45); o.x = sx + (s.x - sx) * ease(c); o.z = sz + (s.z - sz) * ease(c); o.y = -1.2 + 2.5 * ease(a) - 1.3 * c + Math.sin(Math.PI * c) * 0.9; } }; },
    close(run, k) { const p = run.props.mound; if (p) p.scale.y = Math.max(0.02, 1 - ease(k)); },
    end(run) { const o = run.ob; if (o && o.alive) { o.mesh = null; w.removeObstacle(o); } else if (o) { const P = W.pools.get('mound'); if (P) { /* blown apart: the level threw the pieces and freed them */ P.all = P.all.filter((q) => q.parent); } } run.ob = null; },
  });

  // ------------------------------------------------------------------ 26b hatches: a lid flips and they climb out one at a time; stand on it and it stays shut
  W.add({ id: 'hatch', layer: 'both', weight: 0.9, max: 4, frames: true, maxR: 1.35, T: { open: L.hatch.open, close: 0.5, gap: 0.75 }, markR: 1.8, deny: 'fail', blockWait: 3.5,
    setup() {
      W.pool('hatch', 2, (wr, P) => grp(P, {
        base: (b) => { b.cyl(0x08080a, 1.15, 1.15, 0.03, 12, 0, 0.03, 0); b.torus(wr ? 0x596170 : 0xb06a2a, 1.25, 0.12, 0, 0.07, 0, H, 0, 0, 14); for (let i = 0; i < 4; i++) { const a = i * H; b.box(wr ? 0xffd020 : 0xfff1d6, 0.3, 0.1, 0.3, Math.cos(a) * 1.3, 0.08, Math.sin(a) * 1.3); } },
        lid: (b) => { b.cyl(wr ? 0x444a55 : 0xd8442f, 1.2, 1.2, 0.1, 12, 0, 0.05, 1.2); b.box(wr ? 0x2a2e36 : 0xfff4e0, 1.5, 0.11, 0.2, 0, 0.06, 1.2); b.box(wr ? 0x2a2e36 : 0xfff4e0, 0.2, 0.11, 1.5, 0, 0.06, 1.2); },
      }));
    },
    points(Wy, pl) { return W.free('hatch') ? openPoints(W, pl, 8) : []; },
    begin(run) { const pt = run.pt, p = (run.props.hatch = W.take('hatch')); if (!p) return; at(p, pt.x, (w.heightAt ? w.heightAt(pt.x, pt.z) || 0 : 0) + 0.01, pt.z, Math.atan2(-pt.nx, -pt.nz)); const lid = p.userData.parts.lid; lid.position.set(0, 0.06, -1.2); lid.rotation.x = 0; p.scale.setScalar(0.05); run.kn = 0.3; },
    tell(run, k, dt) { const p = run.props.hatch; if (!p) return; p.scale.setScalar(Math.min(1, 0.05 + k / 0.12)); const lid = p.userData.parts.lid; if ((run.kn -= dt) <= 0) { run.kn = 0.5; lid.rotation.x = -0.16; snd(g, 'clank', run.pt.x, run.pt.z, { vol: 0.45, pitch: 1.1 }); } else lid.rotation.x *= 0.85; },
    blocked(run) { return W.hullAt(run.pt.x, run.pt.z, L.hatch.blockR, true) ? 'held' : null; },
    opening(run) { snd(g, 'vehDoor', run.pt.x, run.pt.z, { vol: 0.7, pitch: 1.3 }); },
    open(run, k) { const p = run.props.hatch; if (p) p.userData.parts.lid.rotation.x = -ease(k) * 1.95; },
    place(run, i) { const pt = run.pt, s = W.spot(pt, i, 2.6), sx = pt.x, sz = pt.z; return { sx, sz, x: s.x, z: s.z, sy: -1.9, T: L.hatch.climb + WAYS.hop, pose: 'crawl', safeK: 0.3, path(k, o) { const a = Math.min(1, k / 0.55), c = Math.max(0, (k - 0.55) / 0.45); o.x = sx + (s.x - sx) * ease(c); o.z = sz + (s.z - sz) * ease(c); o.y = -1.9 * (1 - ease(a)) + Math.sin(Math.PI * c) * 0.8; } }; },
    close(run, k) { const p = run.props.hatch; if (!p) return; p.userData.parts.lid.rotation.x = -(1 - ease(Math.min(1, k * 1.8))) * 1.95; if (k > 0.6) p.scale.setScalar(Math.max(0.01, 1 - (k - 0.6) / 0.4)); },
  });

  // ------------------------------------------------------------------ 27 a breach: a boarded gap in the border is knocked on three times, bursts inward, and they charge through
  W.add({ id: 'breach', layer: 'both', weight: 1.3, max: 6, T: { tell: L.breach.thumps * L.breach.thump + 0.5, open: 0.15, close: 0.4, gap: 0.32 }, markR: L.breach.r, boss: true,
    setup() {
      this.pts = [];
      const ds = [...(w.districts || [])]; let tries = 0;
      for (const d of ds.concat(ds)) {
        if (this.pts.length >= 3 || tries++ > 12) break;
        const p = w.edgePoint(d.x, d.z, 4); if (!p || !w.sdf) continue; const s = w.sdf(p.x, p.z); if (!(s > 1.5 && s < 9.5)) continue;
        const n = W.inward(p.x, p.z), fx = p.x - n.nx * (s + 0.55), fz = p.z - n.nz * (s + 0.55);
        if (w.waterAt && w.waterAt(fx - n.nx * 2, fz - n.nz * 2) != null) continue;
        if (g.spawnAt && Math.hypot(fx - g.spawnAt[0], fz - g.spawnAt[1]) < 20) continue;
        if (this.pts.some((q) => Math.hypot(q.x - fx, q.z - fz) < 22) || (w.gateways || []).some((q) => Math.hypot(q.x - fx, q.z - fz) < 9)) continue;
        if (w.plan && (w.plan.at(p.x, p.z) & (R.TRAM | R.GATE | R.OBJ))) continue;
        const ix = fx + n.nx * 2.4, iz = fz + n.nz * 2.4; if (!w.inside(ix, iz)) continue;
        const grpF = grp(W.P, {
          base: (b) => { b.box(0x060608, 4.7, 3.0, 0.5, 0, 1.5, -0.5); for (const s2 of [-1, 1]) b.box(war ? 0x2a2e36 : 0xb06a2a, 0.36, 3.3, 0.5, s2 * 2.5, 1.65, -0.1); b.box(war ? 0x2a2e36 : 0xb06a2a, 5.4, 0.3, 0.5, 0, 3.3, -0.1); },
          panel: (b) => { for (let i = 0; i < 7; i++) b.box(war ? (i % 2 ? 0x596170 : 0x4a515e) : (i % 2 ? 0xfff1d6 : 0xf2c8a0), 0.62, 3.0 - (i % 3) * 0.12, 0.14, -1.98 + i * 0.66, 1.5, 0, 0, 0, jitF(i)); for (const y of [0.9, 2.2]) b.box(war ? 0xffd020 : 0xd8442f, 4.8, 0.2, 0.18, 0, y, 0.06, 0, 0, y > 1 ? 0.05 : -0.04); if (war) b.gbox(0xff4030, 2, 0.7, 0.4, 0.06, 0, 1.55, 0.14); else for (let i = 0; i < 6; i++) b.cone([0xff8ab0, 0xffd84a, 0x9ad8ff][i % 3], 0.2, 0.4, 3, -2 + i * 0.8, 3.0, 0.1, Math.PI); },
          stubs: (b) => { for (const s2 of [-1, 1]) { b.box(war ? 0x4a515e : 0xf2c8a0, 0.62, 1.1, 0.14, s2 * 1.98, 0.55, 0, 0, 0, s2 * 0.2); b.box(war ? 0x596170 : 0xfff1d6, 0.6, 0.14, 1.2, s2 * 1.2, 0.07, 1.2, 0, s2 * 0.6, 0); } },
        });
        at(grpF, fx, 0, fz, Math.atan2(n.nx, n.nz)); grpF.userData.parts.stubs.visible = false; grpF.userData.keepOutside = true; g.scene.add(grpF);
        const F = { kind: 'breach', group: grpF, x: fx, z: fz }; W.fixtures.push(F);
        this.pts.push({ x: fx, z: fz, nx: n.nx, nz: n.nz, mx: ix, mz: iz, rx: p.x, rz: p.z, F });
      }
      if (!this.pts.length) throw new Error('no edge for a breach');
    },
    points() { return this.pts; },
    begin(run) { const pt = run.pt; run.th = 0; if (!pt.F.open) run.lane = W.lane(pt.x + pt.nx * 0.4, pt.z + pt.nz * 0.4, Math.atan2(pt.nx, pt.nz), 5.6, 4.6, run.T.tell + run.T.open); },
    tell(run, k) {
      const pt = run.pt, P = pt.F.group.userData.parts, n = Math.floor(run.t / L.breach.thump);
      if (pt.F.open) { if (Math.random() < 0.2) g.fx.dust(pt.x + pt.nx, pt.z + pt.nz, 1, 0.4, 2); return; }
      if (n > run.th && n <= L.breach.thumps) { run.th = n; P.panel.position.z = 0.28; P.panel.rotation.x = 0.06; g.fx.dust(pt.x + pt.nx, pt.z + pt.nz, 4, 0.4, 2.4); g.fx.shake(0.07 + n * 0.02); snd(g, 'thump', pt.x, pt.z, { vol: 0.9, pitch: 0.8 }); snd(g, 'clank', pt.x, pt.z, { vol: 0.5, pitch: 0.6 }); }
      P.panel.position.z *= 0.86; P.panel.rotation.x *= 0.86;
    },
    opening(run) {
      const pt = run.pt, P = pt.F.group.userData.parts, pl = g.player; if (pt.F.open) return; pt.F.open = true;
      P.panel.visible = false; P.stubs.visible = true;
      g.fx.debris(pt.x + pt.nx, 1.6, pt.z + pt.nz, 16, war ? [0x596170, 0x4a515e, 0xffd020] : [0xfff1d6, 0xf2c8a0, 0xd8442f], 12); g.fx.dust(pt.x + pt.nx * 1.5, pt.z + pt.nz * 1.5, 10, 0.7, 3.4); if (g.fx.dustCurtain) g.fx.dustCurtain(pt.x, pt.z, pt.nx, pt.nz, 4.6, 2.4);
      g.fx.shake(0.3); snd(g, 'break', pt.x, pt.z, { vol: 1, pitch: 0.6 }); snd(g, 'land', pt.x, pt.z, { vol: 0.8 });
      // the panel goes flying down the marked lane: anyone still standing in it is knocked back
      if (pl && pl.alive && !(pl.dashT > 0)) { const rx = pl.x - pt.x, rz = pl.z - pt.z, al = rx * pt.nx + rz * pt.nz, la = Math.abs(rx * pt.nz - rz * pt.nx); if (al > -0.5 && al < 5.8 && la < 2.3 + (pl.radius || 1) * 0.5) { try { g.damage(pl, L.breach.dmg, { x: pl.x, z: pl.z, y: 1.4, dx: pt.nx, dz: pt.nz, kind: 'ram' }); pl.vx += pt.nx * 12; pl.vz += pt.nz * 12; } catch (e) { report('ways:breachHit', e); } } }
    },
    place(run, i) { const pt = run.pt, s = W.spot(pt, i, 5.2), col = (i % 3) - 1; return { sx: pt.x - pt.nx * 1.4 - pt.nz * col * 1.2, sz: pt.z - pt.nz * 1.4 + pt.nx * col * 1.2, x: s.x, z: s.z, T: 0.5, pose: 'duck', push: L.breach.burst, card: !!run.boss }; },
  });

  // ------------------------------------------------------------------ 28 climbers: hooks bite the water's edge, then they haul themselves up and over
  W.add({ id: 'climb', layer: 'both', weight: 1.1, max: 5, frames: true, maxR: 1.35, T: { tell: 1.9, open: 0.2, close: 0.6, gap: 0.55 }, markR: 2.4,
    setup() {
      this.pts = [];
      if (w.waterY == null || !w.sdLand) throw new Error('no water');
      const h = w.half;
      for (let x = -h + 5; x < h - 4 && this.pts.length < 60; x += 5) for (let z = -h + 5; z < h - 4; z += 5) {
        if (!w.inside(x, z)) continue; const s = w.sdLand(x, z); if (!(s > 1.4 && s < 4.4)) continue;
        const dx = w.sdLand(x + 0.8, z) - w.sdLand(x - 0.8, z), dz = w.sdLand(x, z + 0.8) - w.sdLand(x, z - 0.8), l = Math.hypot(dx, dz); if (l < 0.2) continue;
        const nx = dx / l, nz = dz / l, ex = x - nx * (s + 0.5), ez = z - nz * (s + 0.5);
        if (w.sdLand(ex - nx * 3.5, ez - nz * 3.5) > -1.5 || (w.bridges && w.bridges.near && w.bridges.near(ex, ez, 3))) continue;
        if (w.plan && (w.plan.at(x, z) & (R.TRAM | R.GATE | R.OBJ | R.BIG))) continue;
        this.pts.push({ x: ex, z: ez, nx, nz, mx: x, mz: z, rx: x, rz: z });
      }
      if (!this.pts.length) throw new Error('no shore');
      W.pool('hook', 3, (wr, P) => mk(P, (b) => { b.box(wr ? 0x9aa0aa : 0x8a5a36, 0.09, 3.4, 0.09, 0, -1.6, -0.35, 0.1); for (const s of [-1, 0, 1]) b.box(wr ? 0xd0d4dc : 0xffd84a, 0.1, 0.1, 0.7, s * 0.24, 0.12, 0.05, -0.5, s * 0.4, 0); b.cyl(wr ? 0x596170 : 0xd8442f, 0.14, 0.14, 0.24, 6, 0, 0.1, -0.3); }));
    },
    points() { return this.pts; },
    begin(run) { run.hk = 0; },
    tell(run, k) {
      const pt = run.pt, want = Math.min(3, Math.min(run.n, Math.floor(k * 4)));
      while (run.hk < want) { const i = run.hk++, p = W.take('hook'); if (!p) break; run.props['hook' + i] = p; const o = (i - 1) * 1.5, x = pt.x + pt.nx * 0.5 - pt.nz * o, z = pt.z + pt.nz * 0.5 + pt.nx * o; at(p, x, 0.08, z, Math.atan2(pt.nx, pt.nz)); g.fx.sparks(x, 0.3, z, 6, 0xffd27a, 6); snd(g, 'clank', x, z, { vol: 0.7, pitch: 1.3 }); if (g.fx.wake) g.fx.wake(pt.x - pt.nx * 1.4 - pt.nz * o, pt.z - pt.nz * 1.4 + pt.nx * o, 1.2); }
      for (let i = 0; i < run.hk; i++) { const p = run.props['hook' + i]; if (p) p.rotation.z = Math.sin(run.t * 22 + i) * 0.03; }
    },
    place(run, i) { const pt = run.pt, o = ((i % 3) - 1) * 1.5, s = W.spot(pt, i, 3.4), sx = pt.x - pt.nx * 0.7 - pt.nz * o, sz = pt.z - pt.nz * 0.7 + pt.nx * o, D = L.climb.depth; return { sx, sz, x: s.x, z: s.z, sy: -D, T: L.climb.climb + WAYS.hop, pose: 'crawl', safeK: 0.2, path(k, q) { const a = Math.min(1, k / 0.6), c = Math.max(0, (k - 0.6) / 0.4); q.x = sx + (s.x - sx) * ease(c); q.z = sz + (s.z - sz) * ease(c); q.y = -D * (1 - a) + Math.sin(Math.PI * c) * 1.0; } }; },
    released(run) { const pt = run.pt; if (g.fx.wake) g.fx.wake(pt.x - pt.nx * 1.2, pt.z - pt.nz * 1.2, 1.4); snd(g, 'vent', pt.x, pt.z, { vol: 0.3, pitch: 1.5 }); },
  });

  // ------------------------------------------------------------------ 29 bounce pads (zip lines are gone from the game, and their way in with them): in over the edge at a run, onto the pad, and thrown the rest of the way to a marked circle
  W.add({ id: 'pad', layer: 'both', weight: 1, max: 4, frames: true, maxR: 1.3, T: { open: 0.2, close: 0.3, gap: 0.7 }, markR: 2.6,
    setup() {
      this.pads = [];
      for (const p of (g.zones && g.zones.pads) || []) { if (!w.sdf) continue; const s = w.sdf(p.x, p.z); if (s > 16) continue; const n = W.inward(p.x, p.z); this.pads.push({ p, ex: p.x - n.nx * (s + 0.6), ez: p.z - n.nz * (s + 0.6) }); }
      if (!this.pads.length) throw new Error('no pads by the edge');
    },
    // the place is where they land: between the pad and the player, in range of the throw
    points(Wy, pl) { const out = []; for (const q of this.pads) { const d = Math.hypot(pl.x - q.p.x, pl.z - q.p.z); if (d < L.pad.range[0] + WAYS.minDist || d > L.pad.range[1] + WAYS.maxDist) continue; const r = Math.min(L.pad.range[1], d - WAYS.minDist), nx = (pl.x - q.p.x) / d, nz = (pl.z - q.p.z) / d, f = w.freePoint(q.p.x + nx * r, q.p.z + nz * r, 0, 2); if (!f) continue; out.push({ x: f.x, z: f.z, nx, nz, q, mx: f.x, mz: f.z }); } return out; },
    tell(run, k, dt) { const q = run.pt.q; if (Math.random() < dt * 8) g.fx.dust(q.ex + jit(2), q.ez + jit(2), 1, 0.3, 1.2); },
    place(run, i) {
      const pt = run.pt, q = pt.q, s = i ? w.freePoint(pt.x, pt.z, 0.6, 2.6) : pt, d1 = Math.hypot(q.p.x - q.ex, q.p.z - q.ez), t1 = Math.max(L.pad.run, d1 / 8), t2 = L.pad.arc, T = t1 + t2;
      return { sx: q.ex, sz: q.ez, x: s.x, z: s.z, T, pose: 'step', arc: 1, stun: 0.35, path(k, o, a) { const t = k * T; if (t < t1) { const u = t / t1; o.x = q.ex + (q.p.x - q.ex) * u; o.z = q.ez + (q.p.z - q.ez) * u; o.y = 0; } else { const u = (t - t1) / t2; if (!a.boing) { a.boing = 1; q.p.sq = 1; g.audio.play('jump', { vol: 0.5 }); g.fx.ring(q.p.x, q.p.z, 0.4, 2.2, 0.3, war ? 0x4affc8 : 0xffd84a, 1.6); } o.x = q.p.x + (s.x - q.p.x) * u; o.z = q.p.z + (s.z - q.p.z) * u; o.y = Math.sin(Math.PI * u) * L.pad.height; } } };
    },
  });

  // ------------------------------------------------------------------ 30 a gate raised: the grille in a border gateway goes up and a column marches in, a rank at a time
  W.add({ id: 'gate', layer: 'both', weight: 1.3, max: 9, batch: 3, T: { open: L.gate.rise, close: 0.9, gap: 0.9 }, markR: 2.8, boss: true,
    setup() {
      this.pts = [];
      for (const gw of w.gateways || []) {
        if (gw.kind === 'rail' || gw.kind === 'dock') continue;
        const nx = -gw.nx, nz = -gw.nz, ix = gw.x + nx * 3.2, iz = gw.z + nz * 3.2; if (!w.inside(ix, iz)) continue;
        if (g.spawnAt && Math.hypot(gw.x - g.spawnAt[0], gw.z - g.spawnAt[1]) < 16) continue;
        const G = grp(W.P, {
          base: (b) => { for (const s of [-1, 1]) b.box(war ? 0x2a2e36 : 0xb06a2a, 0.4, 3.9, 0.4, s * L.gate.wid, 1.95, 0); b.box(war ? 0x2a2e36 : 0xd8442f, L.gate.wid * 2 + 0.8, 0.45, 0.5, 0, 3.9, 0); for (const s of [-1, 1]) b.gbox(war ? 0xff4030 : 0xffe08a, 2.2, 0.26, 0.26, 0.26, s * L.gate.wid, 4.26, 0); },
          grille: (b) => { for (let i = 0; i < 7; i++) b.box(war ? 0x596170 : 0xfff1d6, 0.14, 3.5, 0.14, -L.gate.wid + 0.38 + i * ((L.gate.wid * 2 - 0.76) / 6), 1.75, 0); for (const y of [0.5, 1.8, 3.1]) b.box(war ? 0x444a55 : 0xf4b8a8, L.gate.wid * 2 - 0.3, 0.16, 0.18, 0, y, 0); },
        });
        at(G, gw.x, 0, gw.z, Math.atan2(nx, nz)); G.userData.keepOutside = true; g.scene.add(G); W.fixtures.push({ kind: 'gate', group: G, x: gw.x, z: gw.z });
        this.pts.push({ x: gw.x, z: gw.z, nx, nz, mx: ix, mz: iz, rx: ix, rz: iz, G });
      }
      if (!this.pts.length) throw new Error('no gateways');
    },
    points() { return this.pts; },
    tell(run, k, dt) { const G = run.pt.G.userData.parts.grille; if (((run.kn = (run.kn || 0.3) - dt)) <= 0) { run.kn = 0.6; G.position.y = 0.16; snd(g, 'clank', run.pt.x, run.pt.z, { vol: 0.6, pitch: 0.5 }); } else G.position.y *= 0.85; },
    opening(run) { snd(g, 'charge', run.pt.x, run.pt.z, { dur: L.gate.rise, vol: 0.4, pitch: 0.5 }); },
    open(run, k) { run.pt.G.userData.parts.grille.position.y = ease(k) * 3.3; },
    place(run, i) { const pt = run.pt, col = (i % 3) - 1, row = Math.floor(i / 3) % 2; let x = pt.x + pt.nx * (4.6 + row * 1.7) - pt.nz * col * L.gate.row * 1.25, z = pt.z + pt.nz * (4.6 + row * 1.7) + pt.nx * col * L.gate.row * 1.25; if (!w.inside(x, z) || (w.sdf && w.sdf(x, z) < 1.2)) { const s = W.spot(pt, i, 4.4); x = s.x; z = s.z; } return { sx: pt.x - pt.nx * 2.6 - pt.nz * col * L.gate.row, sz: pt.z - pt.nz * 2.6 + pt.nx * col * L.gate.row, x, z, T: L.gate.march * 0.55, lin: true, pose: 'step', card: !!run.boss }; },
    close(run, k) { run.pt.G.userData.parts.grille.position.y = (1 - ease(k)) * 3.3; if (k >= 1 && !run.clk) { run.clk = 1; snd(g, 'clank', run.pt.x, run.pt.z, { vol: 0.7, pitch: 0.5 }); } },
  });

  // ------------------------------------------------------------------ 31 rooftops: over the far parapet, across the roof, and a jump down to a marked circle
  W.add({ id: 'roof', layer: 'both', weight: 1, max: 4, frames: true, maxR: 1.3, T: { open: 0.2, close: 0.3, gap: 0.7 }, markR: 2.4,
    setup() {
      this.pts = [];
      for (const B of (g.structs && g.structs.buildings) || []) for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = B.x + ex * B.hx, z = B.z + ez * B.hz, lx = x + ex * 3.6, lz = z + ez * 3.6;
        if (!w.inside(lx, lz) || (w.sdf && w.sdf(lx, lz) < 1.6) || (w.plan && (w.plan.at(lx, lz) & R.BIG))) continue;
        this.pts.push({ x, z, nx: ex, nz: ez, B, mx: lx, mz: lz, rx: lx, rz: lz, across: (ex ? B.hx : B.hz) * 2 });
      }
      if (!this.pts.length) throw new Error('no roofs');
    },
    points() { return this.pts; },
    ok(Wy, pt) { return !!pt.B.roof && !pt.B.roofDown; },
    broken(run) { return !run.out && (!run.pt.B.roof || run.pt.B.roofDown); },
    deny: 'fail', denyWhy: 'broken',
    tell(run, k, dt) { const pt = run.pt; g.fx.icon('warn', pt.x - pt.nx * 0.8, L.roof.y + 2.4, pt.z - pt.nz * 0.8, 1.4); if (((run.kn = (run.kn || 0.2) - dt)) <= 0) { run.kn = 0.45; snd(g, 'step', pt.x - pt.nx * pt.across * (1 - k), pt.z - pt.nz * pt.across * (1 - k), { vol: 0.8 }); g.fx.dust(pt.x - pt.nx * pt.across + jit(2), pt.z - pt.nz * pt.across + jit(2), 1, 0.3, 1); } },
    place(run, i) {
      const pt = run.pt, o = ((i % 3) - 1) * 1.7, Y = L.roof.y, s = W.spot(pt, i, 3.8), fx = pt.x - pt.nx * (pt.across - 0.4) - pt.nz * o, fz = pt.z - pt.nz * (pt.across - 0.4) + pt.nx * o, ex = pt.x - pt.nx * 0.5 - pt.nz * o, ez = pt.z - pt.nz * 0.5 + pt.nx * o;
      const t1 = L.roof.climb, t2 = pt.across / L.roof.run / 2.2, t3 = L.roof.jump, T = t1 + t2 + t3;
      return { sx: fx, sz: fz, x: s.x, z: s.z, T, pose: 'step', arc: 1, stun: 0.25, path(k, q) { const t = k * T; if (t < t1) { q.x = fx; q.z = fz; q.y = Y - 1.7 * (1 - ease(t / t1)); } else if (t < t1 + t2) { const u = (t - t1) / t2; q.x = fx + (ex - fx) * u; q.z = fz + (ez - fz) * u; q.y = Y; } else { const u = (t - t1 - t2) / t3; q.x = ex + (s.x - ex) * u; q.z = ez + (s.z - ez) * u; q.y = Y * (1 - u * u) + Math.sin(Math.PI * u) * 1.1; } } };
    },
  });

  // ------------------------------------------------------------------ 32 disguised: a stall (a tarped stack) that was a folded frame all along
  W.add({ id: 'disguise', layer: 'both', weight: 1.5, max: L.disguise.cap, frames: true, maxR: 1.3, T: { tell: L.disguise.rattle, open: 0.3, close: 0.3, gap: 0.45 }, markR: 2.2, deny: 'spill',
    setup() {
      this.pts = []; const PL = w.plan; if (!PL || !PL.findSpot) throw new Error('no plan');
      const rng = W.rng, ds = [...(w.districts || [])].map((d) => [rng(), d]).sort((a, c) => a[0] - c[0]).map((q) => q[1]); // (from the mission's seed: the same stalls in the same places in both layers)
      for (const d of ds) {
        if (this.pts.length >= L.disguise.n) break;
        const p = PL.findSpot({ near: { x: d.x, z: d.z }, minD: 3, maxD: Math.max(9, d.r * 0.8), r: 1.5, pad: 1.4, tries: 40, rng }); if (!p) continue;
        if (g.spawnAt && Math.hypot(p.x - g.spawnAt[0], p.z - g.spawnAt[1]) < 18) continue;
        if (this.pts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 18)) continue;
        const G = grp(W.P, {
          base: (b) => { if (war) { b.box(0x3a3f48, 2.2, 0.3, 1.9, 0, 0.15, 0); b.box(0x2a2e36, 1.5, 1.2, 1.3, 0, 0.9, 0); } else { b.box(0xb9824e, 2.3, 0.9, 1.6, 0, 0.45, 0); b.box(0xfff4e0, 2.4, 0.08, 1.7, 0, 0.92, 0); for (let i = 0; i < 3; i++) b.ball([0xd8442f, 0xf2c14e, 0x8fc9a8][i], 0.26, 1, -0.7 + i * 0.7, 1.15, 0.2); } },
          cover: (b) => { if (war) { b.box(0x4a5046, 2.5, 1.5, 2.1, 0, 1.05, 0, 0, 0, 0.03); b.box(0x5a6052, 2.6, 0.12, 2.2, 0, 1.82, 0); for (let i = 0; i < 4; i++) b.box(0x33382f, 0.08, 1.5, 2.14, -0.9 + i * 0.6, 1.05, 0); } else { for (const s of [-1, 1]) b.box(0x8a5a36, 0.12, 2.5, 0.12, s * 1.15, 1.25, 0.75); for (let i = 0; i < 6; i++) b.box(i % 2 ? 0xd8442f : 0xfff4e0, 0.42, 0.1, 2.0, -1.05 + i * 0.42, 2.5, 0, 0.2); b.box(0xd8442f, 2.6, 0.26, 0.08, 0, 2.2, 1.0); } },
          eyes: (b) => { for (const s of [-1, 1]) b.gbox(war ? 0xff78dc : 0xffe08a, 2.4, 0.22, 0.14, 0.1, s * 0.35, 1.3, war ? 0.72 : 0.86); },
        });
        at(G, p.x, 0, p.z, rng() * 6.28); G.userData.dyn = true; G.userData.parts.eyes.visible = false; g.scene.add(G);
        const ob = w.addObstacle({ x: p.x, z: p.z, hx: 1.2, hz: 1.0, h: 1.9, alive: true, hp: L.disguise.hp, kind: 'waystall', mesh: G, colors: war ? [0x4a5046, 0x2a2e36] : [0xd8442f, 0xfff4e0, 0xb9824e] });
        const F = { kind: 'disguise', group: G, ob, x: p.x, z: p.z }; W.fixtures.push(F); this.pts.push({ x: p.x, z: p.z, F });
      }
      if (!this.pts.length) throw new Error('nowhere for a stall');
    },
    points(Wy, pl) { for (const q of this.pts) { const d = Math.hypot(pl.x - q.x, pl.z - q.z) || 1; q.nx = (pl.x - q.x) / d; q.nz = (pl.z - q.z) / d; q.bonus = d < L.disguise.near ? 8 : 0; } return this.pts; },
    ok(Wy, pt) { return pt.F.ob.alive && !pt.F.used; },
    begin(run) { run.pt.F.used = true; },
    broken(run) { return !run.pt.F.ob.alive; },
    tell(run, k) { const G = run.pt.F.group; if (!run.pt.F.ob.alive) return; G.rotation.z = Math.sin(run.t * 34) * 0.03 * (0.4 + k); G.userData.parts.eyes.visible = k > 0.35 && Math.sin(run.t * 12) > -0.3; if (k > 0.3 && !run.sq) { run.sq = 1; snd(g, 'clank', run.pt.x, run.pt.z, { vol: 0.6, pitch: 1.5 }); } },
    opening(run) { const pt = run.pt, G = pt.F.group; if (!pt.F.ob.alive) return; G.rotation.z = 0; G.userData.parts.cover.visible = false; G.userData.parts.eyes.visible = false; g.fx.debris(pt.x, 2, pt.z, 10, war ? [0x4a5046, 0x5a6052] : [0xd8442f, 0xfff4e0], 8); g.fx.dust(pt.x, pt.z, 6, 0.5, 2.2); if (!war && g.fx._confetti) g.fx._confetti(pt.x, 2.2, pt.z, 14, 6); snd(g, 'break', pt.x, pt.z, { vol: 0.7, pitch: 1.2 }); },
    place(run, i) { const pt = run.pt, s = W.spot(pt, i, 2.8); return { sx: pt.x + (i ? 0.5 : -0.3), sz: pt.z, x: s.x, z: s.z, sy: 0.4, T: 0.6, arc: 1.2, pose: 'packed' }; },
  });
}
const jitF = (i) => ((i * 37) % 7 - 3) * 0.012;
