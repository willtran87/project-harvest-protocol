// @ts-check
// Trunk lines: the Chorus made visible in the war layer.
//  - a network of ribbed ground cable from the level's centre out to every district, with spurs into buildings,
//    up pylons and to machines (one merged mesh, one material, a pulse that runs outward in the shader);
//  - Choir Taps: small masts on the network that hold a visible line to the frames they drive. Break the tap (or a
//    Choir Node / Dream Relay) and its lines drop, and the frames on them lose their footing for a moment;
//  - thick trunks from each boss to couplings in the ground. Break a coupling and the trunk is cut (bossphase.js says what that costs the boss).
// Cables lie flat: they never block movement, the tram or a shot. Only the taps and couplings are solid, and both stand off the routes.
// The market layer gets none of this.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Builder, FX_TIME } from '../gfx/build.js';
import { rand, clamp } from '../core/util.js';
import { trunkSevered } from './bossphase.js';
import { control } from './control.js';
import { R } from './layout.js';

const SOFT = R.ROUTE | R.TRAM | R.GATE | R.SPAWN; // couplings may stand in a boss's own reserved ground, never on a way through

const STEP = 0.6;        // one rib of cable
const BUDGET = 820;      // metres of level cable, at most
const SLOTS = 16;        // moving lines (boss trunks + tap lines) alive at once
const NSEG = 22;         // segments in a moving line
const VSEG = 18;         // vertices in one segment (three quads, unshared so each rib is flat-coloured)
const MAX_LINKS = 5;     // tap lines alive at once
const DYN_ATTRS = ['position', 'normal', 'color', 'aP'];
const CHORUS = 0x7fe8ff;
const RIB = [[0.05, 0.054, 0.068], [0.092, 0.1, 0.118], [0.03, 0.032, 0.04]]; // dark rib, light rib, clamp shadow

function cableMat() {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
  const U = (m.userData = { live: { value: 1 }, glow: { value: new THREE.Color(CHORUS) } });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = FX_TIME; sh.uniforms.uLive = U.live; sh.uniforms.uGlow = U.glow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aP;\nvarying vec2 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vP = aP;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vP;\nuniform float uTime;\nuniform float uLive;\nuniform vec3 uGlow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { // the signal: a bright packet every so often, running outward rib by rib, over a faint idle glow
          float hpW = fract(vP.x * 0.055 - uTime * 0.5);
          float hpPk = step(0.9, hpW);
          float hpIdle = 0.035 + 0.025 * sin(uTime * 2.3 + vP.x * 0.8);
          diffuseColor.rgb += uGlow * (hpPk * 1.25 + hpIdle) * vP.y * vP.y * uLive;
        }`);
  };
  m.customProgramCacheKey = () => 'hp-trunk-1';
  return m;
}

// Writes vertices either into growing lists (the level network) or into fixed typed arrays at a cursor (moving lines).
class Out {
  constructor(n) { this.fixed = n > 0; this.i = 0; this.pos = /** @type {any} */ (n ? new Float32Array(n * 3) : []); this.nor = /** @type {any} */ (n ? new Float32Array(n * 3) : []); this.col = /** @type {any} */ (n ? new Float32Array(n * 3) : []); this.ap = /** @type {any} */ (n ? new Float32Array(n * 2) : []); }
  v(x, y, z, nx, ny, nz, c, k, s, gw) {
    const i = this.i++;
    if (this.fixed) { const a = i * 3, b = i * 2; this.pos[a] = x; this.pos[a + 1] = y; this.pos[a + 2] = z; this.nor[a] = nx; this.nor[a + 1] = ny; this.nor[a + 2] = nz; this.col[a] = c[0] * k; this.col[a + 1] = c[1] * k; this.col[a + 2] = c[2] * k; this.ap[b] = s; this.ap[b + 1] = gw; }
    else { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(c[0] * k, c[1] * k, c[2] * k); this.ap.push(s, gw); }
  }
  // a quad a-b-c-d (each [x, y, z]) with one normal, per-corner glow
  quad(a, b, c, d, nx, ny, nz, col, k, s, ga, gb, gc, gd) {
    this.v(a[0], a[1], a[2], nx, ny, nz, col, k, s, ga); this.v(b[0], b[1], b[2], nx, ny, nz, col, k, s, gb); this.v(c[0], c[1], c[2], nx, ny, nz, col, k, s, gc);
    this.v(a[0], a[1], a[2], nx, ny, nz, col, k, s, ga); this.v(c[0], c[1], c[2], nx, ny, nz, col, k, s, gc); this.v(d[0], d[1], d[2], nx, ny, nz, col, k, s, gd);
  }
}
const _a = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
// One rib of cable lying between p0 and p1 (each { x, y, z, lx, lz } with its sideways unit vector): two slopes and a top.
function rib(out, p0, p1, w, h, col, s, glow) {
  const P = _a, t = 0.5;
  for (let e = 0; e < 2; e++) {
    const p = e ? p1 : p0, o = e * 4;
    P[o][0] = p.x - p.lx * w; P[o][1] = p.y; P[o][2] = p.z - p.lz * w;
    P[o + 1][0] = p.x - p.lx * w * t; P[o + 1][1] = p.y + h; P[o + 1][2] = p.z - p.lz * w * t;
    P[o + 2][0] = p.x + p.lx * w * t; P[o + 2][1] = p.y + h; P[o + 2][2] = p.z + p.lz * w * t;
    P[o + 3][0] = p.x + p.lx * w; P[o + 3][1] = p.y; P[o + 3][2] = p.z + p.lz * w;
  }
  const lx = p0.lx, lz = p0.lz;
  out.quad(P[0], P[4], P[5], P[1], -lx * 0.8, 0.6, -lz * 0.8, col, 0.62, s, 0, 0, glow, glow);
  out.quad(P[1], P[5], P[6], P[2], 0, 1, 0, col, 1, s, glow, glow, glow, glow);
  out.quad(P[2], P[6], P[7], P[3], lx * 0.8, 0.6, lz * 0.8, col, 0.62, s, glow, glow, 0, 0);
}
// sideways vectors for a run of points
function laterals(pts) {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz);
    if (l < 1e-5) { pts[i].lx = i ? pts[i - 1].lx : 1; pts[i].lz = i ? pts[i - 1].lz : 0; continue; }
    dx /= l; dz /= l; pts[i].lx = dz; pts[i].lz = -dx;
  }
}
// a flat plate (junction box) and an upright run (a riser up a wall or pylon)
function box(out, x, y, z, hx, hy, hz, col, s, glow) {
  const x0 = x - hx, x1 = x + hx, y0 = y, y1 = y + hy * 2, z0 = z - hz, z1 = z + hz;
  out.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], 0, 1, 0, col, 1, s, glow, glow, glow, glow);
  out.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, col, 0.7, s, 0, 0, glow, glow);
  out.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, col, 0.55, s, 0, 0, glow, glow);
  out.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, col, 0.62, s, 0, 0, glow, glow);
  out.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, col, 0.62, s, 0, 0, glow, glow);
}

export class Trunks {
  constructor(game) {
    this.g = game; this.on = !!game.horror && !!game.world;
    this.taps = []; this.links = []; this.bossT = []; this.risers = []; this.slots = []; this.t = 0; this.scanT = 0.5; this.length = 0;
    /** @type {THREE.Mesh | null} */ this.dynMesh = null; /** @type {THREE.Mesh | null} */ this.net = null; /** @type {THREE.MeshBasicMaterial | undefined} */ this.mat = undefined;
    if (!this.on) return;
    this.mat = cableMat();
    const safe = (name, fn) => { try { fn(); } catch (e) { report('trunks:' + name, e); } };
    safe('taps', () => this._taps());
    safe('network', () => this._network());
    safe('lines', () => this._lines());
  }

  _h(x, z) { const W = this.g.world; return (W.heightAt ? W.heightAt(x, z) : 0) + 0.02; }

  // ------------------------------------------------------------------ Choir Taps
  _taps() {
    const g = this.g, W = g.world, PL = W.plan, P = W.pal;
    if (!PL || !PL.findSpot) return;
    const type = g.obj && g.obj.type;
    if (type === 'overmind') return; // the Choir Nodes are the taps there
    const want = type === 'giraffe' ? 2 : 3;
    const ds = [...(W.districts || [])].sort((a, b) => Math.hypot(b.x - g.spawnAt[0], b.z - g.spawnAt[1]) - Math.hypot(a.x - g.spawnAt[0], a.z - g.spawnAt[1]));
    for (const d of ds) {
      if (this.taps.length >= want) break;
      const p = PL.findSpot({ near: { x: d.x, z: d.z }, minD: 2, maxD: Math.max(8, d.r * 0.7), r: 1.3, pad: 1.4, tries: 60 });
      if (!p || Math.hypot(p.x - g.spawnAt[0], p.z - g.spawnAt[1]) < 16) continue;
      if (this.taps.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < 26)) continue;
      const b = new Builder(P);
      b.cbox(0x2a2c32, 1.0, 0.36, 1.0, 0, 0.18, 0, 0.06); b.cyl(0x3c4148, 0.16, 0.2, 2.2, 6, 0, 1.4, 0);
      b.box(0x6a707a, 0.5, 0.1, 0.5, 0, 0.6, 0); b.box(0x6a707a, 0.4, 0.08, 0.4, 0, 1.7, 0);
      b.cyl(0x23262b, 0.5, 0.18, 0.3, 8, 0, 2.55, 0); b.gbox(CHORUS, 2.2, 0.2, 0.2, 0.2, 0, 2.86, 0);
      for (const s of [-1, 1]) b.gbox(CHORUS, 1.6, 0.06, 0.5, 0.06, s * 0.22, 1.15, 0);
      const mesh = b.build(); mesh.position.set(p.x, this._h(p.x, p.z) - 0.02, p.z); mesh.rotation.y = rand(0, 6.28); mesh.userData.dyn = true; g.scene.add(mesh);
      const ob = W.addObstacle({ x: p.x, z: p.z, hx: 0.5, hz: 0.5, h: 2.6, alive: true, hp: 180, kind: 'choirtap', mesh, colors: [0x3c4148, 0x7fe8ff], sparks: true });
      this.taps.push({ x: p.x, z: p.z, ob, n: 0 });
    }
  }

  // ------------------------------------------------------------------ the level network
  _route(a, b, amp, ph) {
    const W = this.g.world, len = Math.hypot(b.x - a.x, b.z - a.z); if (len < 0.5) return null;
    const n = Math.max(2, Math.ceil(len / STEP)), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, pts = /** @type {any} */ ([]);
    for (let k = 0; k <= n; k++) {
      const u = k / n, off = amp * Math.sin(u * Math.PI) * Math.sin(u * len * 0.31 + ph);
      const x = a.x + (b.x - a.x) * u + dz * off, z = a.z + (b.z - a.z) * u - dx * off;
      if (!W.inside(x, z)) return null;
      pts.push({ x, y: this._h(x, z), z });
    }
    pts.len = len;
    return pts;
  }
  _lay(out, pts, w, h, s0) {
    laterals(pts);
    for (let k = 0; k < pts.length - 1; k++) { const clamp8 = k % 9 === 4; rib(out, pts[k], pts[k + 1], clamp8 ? w * 1.25 : w, clamp8 ? h * 1.2 : h, clamp8 ? RIB[2] : RIB[k & 1], s0 + k * STEP, clamp8 ? 0.15 : 1); }
    this.length += pts.len;
    return s0 + (pts.length - 1) * STEP;
  }
  _network() {
    const g = this.g, W = g.world, PL = W.plan, out = new Out(0);
    // junctions: the centre, then every district
    const J = [], c = W.center || [0, 0];
    const add = (x, z) => { let p = { x, z }; if (PL && PL.nearestFree) p = PL.nearestFree(x, z, 1.2, { reach: false, maxD: 14 }) || p; if (!W.inside(p.x, p.z)) return; if (J.some((j) => Math.hypot(j.x - p.x, j.z - p.z) < 7)) return; J.push({ x: p.x, z: p.z, s: 0, in: false }); };
    add(c[0], c[1]);
    for (const d of W.districts || []) add(d.x, d.z);
    if (!J.length) return;
    // a spanning tree over the junctions, by cables that stay on the level
    const cache = new Map(), path = (i, j) => { const k = i + '|' + j; if (!cache.has(k)) cache.set(k, this._route(J[i], J[j], Math.min(1.3, Math.hypot(J[i].x - J[j].x, J[i].z - J[j].z) * 0.05), i * 1.7 + j) || this._route(J[i], J[j], 0, 0)); return cache.get(k); };
    J[0].in = true;
    for (let guard = 0; guard < J.length; guard++) {
      let best = null, bd = 1e9;
      for (let i = 0; i < J.length; i++) if (J[i].in) for (let j = 0; j < J.length; j++) if (!J[j].in) { const d = Math.hypot(J[i].x - J[j].x, J[i].z - J[j].z); if (d < bd && d < 130 && path(i, j)) { bd = d; best = [i, j]; } }
      if (!best) break;
      const [i, j] = best; J[j].in = true; J[j].s = this._lay(out, path(i, j), 0.24, 0.17, J[i].s);
    }
    for (const j of J) box(out, j.x, this._h(j.x, j.z), j.z, 0.62, 0.11, 0.62, RIB[1], j.s, 0.7);
    // spurs: to the taps and machines, into buildings and up anything tall
    const used = new Set(), spur = (j, tx, tz, w, h) => { const p = this._route(j, { x: tx, z: tz }, Math.min(0.8, Math.hypot(tx - j.x, tz - j.z) * 0.05), tx) || this._route(j, { x: tx, z: tz }, 0, 0); if (!p) return -1; return this._lay(out, p, w, h, j.s); };
    const nearJ = (x, z, maxD) => { let b = null, bd = maxD; for (const j of J) { const d = Math.hypot(j.x - x, j.z - z); if (d < bd) { bd = d; b = j; } } return b; };
    for (const t of this.taps) { const j = nearJ(t.x, t.z, 60); if (j) spur(j, t.x, t.z, 0.2, 0.15); }
    for (const m of (g.content && g.content.machines) || []) { const j = nearJ(m.x, m.z, 40); if (j && Math.hypot(j.x - m.x, j.z - m.z) > 3) { const k = 1 - 1.5 / Math.hypot(j.x - m.x, j.z - m.z); spur(j, j.x + (m.x - j.x) * k, j.z + (m.z - j.z) * k, 0.17, 0.13); } }
    const big = W.obstacles.filter((o) => o.alive && !o.explosive && !o.trigger && o.kind !== 'choirtap' && (o.hx >= 1.3 || o.hz >= 1.3 || ((o.top || o.h || 0) >= 2.4 && o.hx <= 1)) && (o.top || o.h || 0) >= 1.4);
    for (const j of J) {
      const near = big.filter((o) => !used.has(o)).map((o) => [Math.hypot(o.x - j.x, o.z - j.z), o]).filter((q) => q[0] > 5 && q[0] < 27).sort((a, b) => a[0] - b[0]);
      let n = 0;
      for (const [d, o] of near) {
        if (n >= 3 || this.length > BUDGET) break;
        // the point on the footprint that faces the junction
        const ex = clamp(j.x, o.x - o.hx, o.x + o.hx), ez = clamp(j.z, o.z - o.hz, o.z + o.hz);
        let ox = j.x - ex, oz = j.z - ez; const ol = Math.hypot(ox, oz); if (ol < 0.5) continue; ox /= ol; oz /= ol;
        if (W.los && W.los(j.x, j.z, ex + ox * 0.5, ez + oz * 0.5) === false) continue;
        const s = spur(j, ex + ox * 0.14, ez + oz * 0.14, 0.15, 0.12); if (s < 0) continue;
        used.add(o); n++;
        // and up the wall
        const y0 = this._h(ex, ez), y1 = y0 + Math.min((o.top || o.h) * 0.82, 4.2), start = out.i, rx = ex + ox * 0.1, rz = ez + oz * 0.1;
        for (let y = y0, k = 0; y < y1 - 0.05; y += 0.5, k++) box(out, rx, y, rz, 0.075, Math.min(0.25, (y1 - y) / 2), 0.075, RIB[k & 1], s + k * STEP, 0.8);
        box(out, rx, y1, rz, 0.16, 0.07, 0.16, RIB[2], s, 1);
        this.risers.push({ o, start, count: out.i - start });
      }
    }
    if (!out.i) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out.pos), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(out.nor), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(out.col), 3));
    geo.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(out.ap), 2));
    geo.computeBoundingSphere();
    const m = (this.net = new THREE.Mesh(geo, this.mat)); m.userData.dyn = true; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.matrixAutoUpdate = false;
    g.scene.add(m);
  }

  // ------------------------------------------------------------------ moving lines (boss trunks, tap lines)
  _lines() {
    const out = (this.dyn = new Out(SLOTS * NSEG * VSEG)), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(out.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(out.nor, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(out.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aP', new THREE.BufferAttribute(out.ap, 2).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    const m = (this.dynMesh = new THREE.Mesh(geo, this.mat)); m.userData.dyn = true; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.matrixAutoUpdate = false;
    this.g.scene.add(m);
    for (let i = 0; i < SLOTS; i++) this.slots.push({ used: false, pts: Array.from({ length: NSEG + 1 }, () => ({ x: 0, y: 0, z: 0, lx: 1, lz: 0 })) });
  }
  // a line from a point on the ground to something that may move: to(out) fills { x, y, z }
  _open(ax, az, to, w, h, amp) {
    const s = this.slots.find((q) => !q.used); if (!s) return null;
    s.used = true; s.shown = false; s.ax = ax; s.az = az; s.to = to; s.w = w; s.h = h; s.amp = amp; s.die = 0; s.ph = rand(0, 6.28); s.cut = false;
    return s;
  }
  _cut(s, sparks = true) {
    if (!s || !s.used || s.cut) return;
    s.cut = true; s.die = 0.55;
    if (sparks) { const fx = this.g.fx; for (let k = 4; k < NSEG; k += 6) { const p = s.pts[k]; fx.sparks(p.x, p.y + 0.3, p.z, 3, 0x9ae8ff, 6); } }
  }
  // line k's run of each buffer has changed: only that run is uploaded (a long backlog, when the mesh has not been drawn, falls back to the whole buffer)
  _sent(k) {
    if (!this.dynMesh) return;
    const A = this.dynMesh.geometry.attributes, PER = NSEG * VSEG;
    for (let i = 0; i < 4; i++) { const at = /** @type {THREE.BufferAttribute} */ (A[DYN_ATTRS[i]]); if (at.updateRanges.length > 48) at.clearUpdateRanges(); else at.addUpdateRange(k * PER * at.itemSize, PER * at.itemSize); at.needsUpdate = true; }
  }
  // Each line owns a fixed run of the buffer. A line is drawn again only when the end it follows has moved (or it is whipping
  // back after a cut, or the ground under it may have changed: once every couple of seconds), and only the runs that were
  // redrawn are sent to the graphics card. It used to rebuild and upload all sixteen lines' worth every frame, and ask the
  // ground height 23 times per line per frame. A time cap carries the rest over to the next frame if many move at once.
  _draw() {
    const out = this.dyn; if (!out || !this.dynMesh) return;
    const T = this._to || (this._to = { x: 0, y: 0, z: 0 }), geo = this.dynMesh.geometry, PER = NSEG * VSEG, S = this.slots, n = S.length;
    const t0 = performance.now(); let top = 0, drew = 0; this._rr = ((this._rr || 0) + 1) % n;
    for (let q = 0; q < n; q++) {
      const k = (q + this._rr) % n, s = S[k];
      if (!s.used) { if (s.shown) { s.shown = false; out.pos.fill(0, k * PER * 3, (k + 1) * PER * 3); this._sent(k); } continue; }
      if (k + 1 > top) top = k + 1;
      s.to(T);
      let bx = T.x, by = T.y, bz = T.z;
      if (s.cut) { const c = clamp(s.die / 0.55, 0, 1); bx = s.ax + (bx - s.ax) * c; bz = s.az + (bz - s.az) * c; } // a cut line whips back to where it was plugged in
      if (s.shown && s.cutShown === s.cut && Math.abs(bx - s.bx) + Math.abs(by - s.by) + Math.abs(bz - s.bz) < 0.004 && (s.age = (s.age || 0) + 1) < 120) continue; // nothing has moved
      if (drew && performance.now() - t0 > 1.5) continue; // this frame's share is used: it is drawn next frame, first in turn
      drew++; s.shown = true; s.cutShown = s.cut; s.bx = bx; s.by = by; s.bz = bz; s.age = (k * 7) % 40; out.i = k * PER;
      const len = Math.hypot(bx - s.ax, bz - s.az) || 0.01, dx = (bx - s.ax) / len, dz = (bz - s.az) / len, u0 = Math.max(0.45, 1 - 3.2 / len);
      for (let i = 0; i <= NSEG; i++) {
        const u = i / NSEG, off = s.amp * Math.min(1, len / 10) * Math.sin(u * Math.PI) * Math.sin(u * 6.5 + s.ph), p = s.pts[i];
        p.x = s.ax + (bx - s.ax) * u + dz * off; p.z = s.az + (bz - s.az) * u - dx * off;
        const gy = this._h(p.x, p.z), r = u <= u0 ? 0 : (u - u0) / (1 - u0), rr = r * r * (3 - 2 * r);
        p.y = s.cut ? gy : gy + (by - gy) * rr;
      }
      laterals(s.pts);
      const glow = s.cut ? 0 : 1, sBase = s.ph * 3;
      for (let i = 0; i < NSEG; i++) rib(out, s.pts[i], s.pts[i + 1], s.w, s.h, RIB[i & 1], sBase + i * STEP, glow);
      this._sent(k);
    }
    if (top * PER !== geo.drawRange.count) geo.setDrawRange(0, top * PER); // up to the last line in use; an unused run before it is all at one point and draws nothing
  }

  // ------------------------------------------------------------------ bosses
  _bosses() {
    const g = this.g, list = [];
    for (const b of g.bosses || []) if (!list.includes(b)) list.push(b);
    if (g.boss && !list.includes(g.boss)) list.push(g.boss);
    for (const e of g.enemies) if (e.isBoss && !list.includes(e)) list.push(e);
    return list;
  }
  _wire(b) {
    const g = this.g, W = g.world, PL = W.plan, P = W.pal;
    b._trunks = true;
    const still = !!b.static, tall = !b.mech && !still; // the Chorus sits still; the Giraffe is tall; anything else is a frame
    const n = still ? 2 : tall ? 3 : 2, a0 = rand(0, 6.28);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * 6.283;
      let p = null;
      if (PL && PL.findSpot) p = PL.findSpot({ near: { x: b.x + Math.cos(a) * 12, z: b.z + Math.sin(a) * 12 }, minD: 0, maxD: 5, r: 1.2, pad: 1.2, tries: 50, mask: SOFT }) || PL.findSpot({ near: { x: b.x, z: b.z }, minD: 9, maxD: 18, r: 1.2, pad: 1.2, tries: 90, mask: SOFT });
      if (!p) continue;
      if (this.bossT.some((q) => !q.done && q.ob && Math.hypot(q.ob.x - p.x, q.ob.z - p.z) < 4)) continue;
      if (!this._coupTpl) {
        const bb = new Builder(P);
        bb.cbox(0x23262b, 1.2, 0.4, 1.2, 0, 0.2, 0, 0.07); bb.cyl(0x3c4148, 0.42, 0.5, 0.8, 8, 0, 0.8, 0); bb.cyl(0x6a707a, 0.5, 0.5, 0.14, 8, 0, 0.5, 0); bb.cyl(0x6a707a, 0.46, 0.46, 0.12, 8, 0, 1.1, 0);
        bb.gcyl(CHORUS, 2.2, 0.3, 0.3, 0.16, 8, 0, 1.26, 0); for (let k = 0; k < 4; k++) bb.box(0xe9b22a, 0.1, 0.3, 0.26, Math.cos(k * 1.571) * 0.58, 0.32, Math.sin(k * 1.571) * 0.58, 0, -k * 1.571, 0);
        this._coupTpl = bb.build();
      }
      const mesh = this._coupTpl.clone(); mesh.position.set(p.x, this._h(p.x, p.z) - 0.02, p.z); mesh.userData.dyn = true; g.scene.add(mesh);
      const ob = W.addObstacle({ x: p.x, z: p.z, hx: 0.6, hz: 0.6, h: 1.3, alive: true, hp: 150, kind: 'trunkcoupling', mesh, colors: [0x3c4148, 0x7fe8ff], sparks: true });
      const hy = still ? 1.0 : tall ? 3.0 : 1.5, rr = (b.radius || 1.5) * (still ? 0.66 : 0.5);
      const slot = this._open(p.x, p.z, (o) => { const dx = p.x - b.x, dz = p.z - b.z, l = Math.hypot(dx, dz) || 1; o.x = b.x + (dx / l) * rr; o.z = b.z + (dz / l) * rr; o.y = (b.y || 0) + hy; }, 0.44, 0.34, 1.3);
      if (!slot) { W.removeObstacle(ob); continue; }
      this.bossT.push({ b, ob, slot, done: false });
      if (g.state === 'play') g.floatText(p.x, 2.6, p.z, 'TRUNK LINE', 'grim');
    }
  }
  _bossTick() {
    const g = this.g;
    for (const b of this._bosses()) {
      if (!b._trunks && b.alive && (b.y || 0) < 0.05 && (b.state !== 'intro' || b.landed !== false)) this._wire(b);
      // the Chorus: every Choir Node is plugged into the plinth
      if (b.nodes && b.alive) for (const s of b.nodes) if (s.alive && !s._trunk) { s._trunk = true; const slot = this._open(s.x, s.z, (o) => { const l = Math.hypot(s.x, s.z) || 1; o.x = b.x + ((s.x - b.x) / l) * 3.3; o.z = b.z + ((s.z - b.z) / l) * 3.3; o.y = 0.9; }, 0.34, 0.26, 0.9); if (slot) this.bossT.push({ b, node: s, slot, done: false }); }
    }
    for (const q of this.bossT) {
      if (q.done) continue;
      if (!q.b.alive) { q.done = true; this._cut(q.slot, false); continue; }
      if (q.node) { if (!q.node.alive) { q.done = true; this._cut(q.slot); } continue; }
      if (!q.ob.alive) { q.done = true; this._cut(q.slot); trunkSevered(q.b, g); }
    }
  }

  // ------------------------------------------------------------------ tap lines
  _linkTick() {
    const g = this.g;
    const srcs = [];
    for (const t of this.taps) { if (t.ob.alive) srcs.push(t); else if (!t.dead) { t.dead = true; this._drop(t); } }
    for (const s of g.structures) if (s.team === 1 && (s.kind === 'node' || s.kind === 'relay')) { if (s.alive) srcs.push(s); else if (!s._tapDead) { s._tapDead = true; this._drop(s); } }
    for (let i = this.links.length - 1; i >= 0; i--) { const l = this.links[i]; if (!l.e.alive || Math.hypot(l.e.x - l.src.x, l.e.z - l.src.z) > 36) { this._cut(l.slot, false); l.e._tap = null; this.links.splice(i, 1); } }
    if (g.state !== 'play') return;
    for (const s of srcs) {
      if (this.links.length >= MAX_LINKS) break;
      if (this.links.filter((l) => l.src === s).length >= 2) continue;
      let best = null, bd = 24;
      for (const e of g.enemies) { if (!e.alive || e.isBoss || e.static || !e.def || e.def.holo || e.type === 'swarm' || e._tap) continue; const d = Math.hypot(e.x - s.x, e.z - s.z); if (d < bd) { bd = d; best = e; } }
      if (!best) continue;
      const e = best, slot = this._open(s.x, s.z, (o) => { o.x = e.x; o.z = e.z; o.y = (e.y || 0) + (e.mech ? 1.2 : 0.5); }, 0.11, 0.1, 0.7);
      if (!slot) break;
      e._tap = s; this.links.push({ src: s, e, slot });
    }
  }
  // a tap (or node, or relay) is gone: its lines fall and the frames on them miss a step
  _drop(src) {
    const g = this.g; let n = 0;
    for (let i = this.links.length - 1; i >= 0; i--) {
      const l = this.links[i]; if (l.src !== src) continue;
      this._cut(l.slot); l.e._tap = null; this.links.splice(i, 1);
      if (l.e.alive) { control(l.e, 'stun', 1.4); g.fx.sparks(l.e.x, 2, l.e.z, 6, 0x9ae8ff, 7); n++; }
    }
    if (g.state === 'play') { g.floatText(src.x, 3.2, src.z, n ? 'SIGNAL LOST' : 'TAP DOWN', 'grim'); if (n) g.audio.play('glitch', { vol: 0.4 }); }
  }

  // ------------------------------------------------------------------ frame
  update(dt) {
    if (!this.on) return;
    const g = this.g;
    this.t += dt;
    // the signal dies with the Chorus's hold on the place
    const want = g.state === 'won' ? 0 : 1; if (this.mat) this.mat.userData.live.value += (want - this.mat.userData.live.value) * Math.min(1, dt * 1.5);
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.3;
      try { this._bossTick(); this._linkTick(); } catch (e) { if (!this._warned) { this._warned = true; this._err = e instanceof Error ? String(e.stack || e.message) : String(e); report('trunks:tick', e); } }
      // a riser goes with whatever it was climbing
      if (this.net) { let dirty = false; for (const r of this.risers) if (!r.gone && (!r.o.alive || r.o._fell || r.o.falling)) { r.gone = true; this.net.geometry.attributes.position.array.fill(0, r.start * 3, (r.start + r.count) * 3); dirty = true; } if (dirty) this.net.geometry.attributes.position.needsUpdate = true; }
    }
    for (const s of this.slots) if (s.used && s.cut) { s.die -= dt; if (s.die <= 0) s.used = false; }
    this._draw();
  }

  dispose() {
    if (!this.on) return;
    const sc = this.g.scene;
    for (const m of [this.net, this.dynMesh]) if (m) { if (m.parent) sc.remove(m); m.geometry.dispose(); }
    this.net = this.dynMesh = null; this.dyn = null;
    if (this._coupTpl) { this._coupTpl.traverse((/** @type {any} */ o) => o.geometry && o.geometry.dispose()); this._coupTpl = null; }
    if (this.mat) this.mat.dispose();
    this.slots.length = 0; this.links.length = 0; this.bossT.length = 0; this.risers.length = 0; this.taps.length = 0;
  }
}
