// Destruction: everything in a level has hull, shows its damage in stages, and comes down in a way that matters.
//  - adopts every obstacle: props without hull get one, and set pieces baked into the static world mesh are cut out
//    of it so each of their sections can be damaged, tilted and removed on its own
//  - three visible states (dented, broken, rubble), layer-specific: spilled and splattered in the market, cracked and burning at war
//  - tall things topple along a marked lane and crush what is under them; big things collapse in place and shake their neighbours
//  - cables strung between tall things come down when either end goes
//  - craters slow anyone crossing them; wreckage pays out; pooled and capped so it stays cheap
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { rand, clamp } from '../core/util.js';

const H = Math.PI / 2;
const CRACKS = 720, LANES = 10, PITS = 28, CABLES = 12, SMOKERS = 18, FALLING = 14;
const MARKET_WORDS = ['Toppled!', 'Spilled!', 'Splat!', 'Whoops!', 'Crumbled!'];
const WAR_WORDS = ['STRUCTURE DOWN', 'COLLAPSE', 'SHATTERED', 'BURNING'];

export class Destruct {
  constructor(game, level) {
    this.game = game; this.level = level; this.world = game.world; this.horror = game.horror;
    const scene = game.scene, horror = this.horror;
    this.t = 0; this.seen = 0; this.scanT = 0;
    this.falling = []; this.smokers = []; this.pits = []; this.cables = []; this.tippers = []; this.queue = [];
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion(); this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color(); this._ax = new THREE.Vector3();
    // cracks, dents, drips: one pooled instanced mesh for the whole level
    this.cracks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), CRACKS);
    this.cracks.count = 0; this.crN = 0; this.crOwner = new Array(CRACKS).fill(null); this.cracks.frustumCulled = false; this.cracks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.cracks.userData.dyn = true;
    scene.add(this.cracks);
    // where a tall thing is about to land
    const lg = new THREE.PlaneGeometry(1, 1).rotateX(-H); lg.translate(0, 0, 0.5);
    this.lanes = new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ color: horror ? 0xff5030 : 0xffffff, transparent: true, opacity: 0.3, depthWrite: false }), LANES);
    this.lanes.count = 0; this.lanes.frustumCulled = false; this.lanes.layers.set(1); this.lanes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.lanes.userData.dyn = true;
    scene.add(this.lanes);
    this.adopt();
    this._cables();
  }

  // ------------------------------------------------------------------ adoption
  // Give hull to anything that lacks it, and cut meshless set pieces out of the static world.
  adopt() {
    const w = this.world, obs = w.obstacles, fresh = [];
    for (let i = this.seen; i < obs.length; i++) {
      const o = obs[i];
      if (!o || !o.alive || o.trigger || o.isRubble || o._adopted) continue;
      o._adopted = true;
      // the edge of the level, anything marked off-limits and anything outside the playable shape stays put
      if (o.nobreak || o.edge || o.boundary || o.breakable === false || Math.max(o.hx, o.hz) > 12 || (w.inside && !w.inside(o.x, o.z))) continue;
      if (o.hp !== undefined) { if (o.hp < 1e8) o.hp0 = o.hp0 || o.hp; continue; }
      if (o.mesh) { this._hull(o); continue; }
      fresh.push(o);
    }
    this.seen = obs.length;
    if (fresh.length) this._extract(fresh);
    let total = 0; for (const o of obs) if (o.hp !== undefined && o.hp < 1e8 && !o.isRubble) total++;
    this.level.total = Math.max(this.level.total || 0, total + this.level.broken);
  }
  _hull(o) {
    const vol = o.hx * 2 * o.hz * 2 * Math.min(o.h || 1, 5);
    o.hp = o.hp0 = clamp(Math.round(70 + vol * 9), 60, 700);
    o.sturdy = true; // being run into does not flatten it
    if (o.scrap === undefined) o.scrap = Math.round(o.hp0 / 45);
    if (!o.colors) o.colors = this.horror ? [0x4a5160, 0x2a2e36, 0x9aa3b2] : [0xe8dcc8, 0xc8a878, 0xfffbe8];
    if (!o.kind) o.kind = 'structure';
  }
  _extract(list) {
    const scene = this.game.scene, CELL = 6, grid = new Map();
    const key = (i, j) => i * 4096 + j;
    for (const o of list) {
      const m = 3.2, i0 = Math.floor((o.x - o.hx - m) / CELL), i1 = Math.floor((o.x + o.hx + m) / CELL), j0 = Math.floor((o.z - o.hz - m) / CELL), j1 = Math.floor((o.z + o.hz + m) / CELL);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(o); }
    }
    const taken = new Set(); for (const o of this.world.obstacles) if (o.mesh) taken.add(o.mesh);
    const meshes = [];
    scene.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !m.geometry || !m.geometry.attributes.position || m.geometry.attributes.position.count < 150) return;
      if (m.material && (m.material.transparent || Array.isArray(m.material))) return;
      let depth = 0; for (let p = m; p && p !== scene; p = p.parent) { if (p.userData.dyn || taken.has(p) || !p.visible) return; depth++; }
      if (depth > 3) return;
      m.updateWorldMatrix(true, false); const e = m.matrixWorld.elements;
      if (Math.abs(e[0] - 1) > 1e-4 || Math.abs(e[5] - 1) > 1e-4 || Math.abs(e[10] - 1) > 1e-4 || Math.abs(e[1]) > 1e-4 || Math.abs(e[2]) > 1e-4 || Math.abs(e[8]) > 1e-4) return;
      meshes.push(m);
    });
    const buckets = new Map(); // obstacle -> Map(mesh -> [tri...])
    for (const m of meshes) {
      const geo = m.geometry, pos = geo.attributes.position, idx = geo.index, e = m.matrixWorld.elements, ox = e[12], oy = e[13], oz = e[14];
      const n = (idx ? idx.count : pos.count) / 3;
      for (let t = 0; t < n; t++) {
        const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        if (a === b && b === c) continue;
        const ya = pos.getY(a) + oy, yb = pos.getY(b) + oy, yc = pos.getY(c) + oy;
        if (Math.max(ya, yb, yc) < 0.14) continue; // paint on the ground stays
        const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3 + ox, cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3 + oz, cy = (ya + yb + yc) / 3;
        const cand = grid.get(key(Math.floor(cx / CELL), Math.floor(cz / CELL))); if (!cand) continue;
        const margin = cy > 2.2 ? 3 : 0.5 + cy * 0.3; let best = null, bs = 1e9;
        for (const o of cand) { const dx = Math.max(0, Math.abs(cx - o.x) - o.hx), dz = Math.max(0, Math.abs(cz - o.z) - o.hz); if (dx <= margin && dz <= margin && dx + dz < bs) { bs = dx + dz; best = o; } }
        if (!best) continue;
        let bm = buckets.get(best); if (!bm) buckets.set(best, (bm = new Map()));
        let arr = bm.get(m); if (!arr) bm.set(m, (arr = [])); arr.push(t);
      }
    }
    const touched = new Set();
    for (const [o, bm] of buckets) {
      let tris = 0; for (const arr of bm.values()) tris += arr.length;
      if (tris < 4) continue;
      const grp = new THREE.Group(); grp.position.set(o.x, 0, o.z); grp.userData.dyn = true;
      let top = 0; const cols = [];
      for (const [m, arr] of bm) {
        const geo = m.geometry, idx = geo.index, e = m.matrixWorld.elements, out = new THREE.BufferGeometry();
        for (const name of Object.keys(geo.attributes)) {
          const src = geo.attributes[name], sz = src.itemSize, A = new src.array.constructor(arr.length * 3 * sz);
          let w = 0;
          for (const t of arr) for (let k = 0; k < 3; k++) { const v = idx ? idx.getX(t * 3 + k) : t * 3 + k; for (let q = 0; q < sz; q++) A[w++] = src.array[v * sz + q]; }
          if (name === 'position') for (let i = 0; i < A.length; i += 3) { A[i] += e[12] - o.x; A[i + 1] += e[13]; A[i + 2] += e[14] - o.z; if (A[i + 1] > top) top = A[i + 1]; }
          if (name === 'color' && cols.length < 3) for (let i = 0; i < 3 && cols.length < 3; i++) { const v = Math.floor((arr.length * 3 * (i + 0.5)) / 3) * sz; cols.push(this._c.setRGB(A[v], A[v + 1], A[v + 2]).getHex()); }
          out.setAttribute(name, new THREE.BufferAttribute(A, sz, src.normalized));
        }
        // take them out of the world mesh
        const pos = geo.attributes.position;
        for (const t of arr) {
          if (idx) { const a = idx.getX(t * 3); idx.setX(t * 3 + 1, a); idx.setX(t * 3 + 2, a); }
          else { const a = t * 3; pos.setXYZ(a + 1, pos.getX(a), pos.getY(a), pos.getZ(a)); pos.setXYZ(a + 2, pos.getX(a), pos.getY(a), pos.getZ(a)); }
        }
        touched.add(geo);
        const nm = new THREE.Mesh(out, m.material); nm.castShadow = m.castShadow; nm.receiveShadow = m.receiveShadow; nm.layers.mask = m.layers.mask; nm.frustumCulled = false;
        if (!out.attributes.normal) grp.userData.glow = nm;
        grp.add(nm);
      }
      this.game.scene.add(grp);
      o.mesh = grp; o.xmesh = true; o.top = top; if (!o.h || o.h < 0.2) o.h = Math.max(0.6, top);
      if (cols.length) o.colors = cols;
      this._hull(o);
      o.rubble = true;
    }
    for (const geo of touched) { if (geo.index) geo.index.needsUpdate = true; else geo.attributes.position.needsUpdate = true; }
  }

  // ------------------------------------------------------------------ cables
  _cables() {
    const w = this.world, tall = w.obstacles.filter((o) => o.alive && o.hp !== undefined && o.hp < 1e8 && this._tall(o) && !o.explosive);
    const used = new Map(), P = w.pal, horror = this.horror;
    for (let i = 0; i < tall.length && this.cables.length < CABLES; i++) {
      const a = tall[i]; if ((used.get(a) || 0) >= 2) continue;
      let best = null, bd = 1e9;
      for (let j = i + 1; j < tall.length; j++) { const b = tall[j]; if ((used.get(b) || 0) >= 2) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 7 && d < 17 && d < bd && w.los && w.los(a.x + Math.sign(b.x - a.x) * (a.hx + 0.4), a.z + Math.sign(b.z - a.z) * (a.hz + 0.4), b.x - Math.sign(b.x - a.x) * (b.hx + 0.4), b.z - Math.sign(b.z - a.z) * (b.hz + 0.4)) !== false) { bd = d; best = b; } }
      if (!best) continue;
      const b = best, y = clamp(Math.min(a.top || a.h, b.top || b.h) * 0.9, 2.2, 4.6), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, yaw = Math.atan2(b.x - a.x, b.z - a.z), N = 10;
      const bb = new Builder(P), pts = [];
      for (let k = 0; k <= N; k++) {
        const u = k / N, lz = (u - 0.5) * bd, ly = y - Math.sin(u * Math.PI) * (0.5 + bd * 0.04);
        pts.push({ x: mx + Math.sin(yaw) * lz, z: mz + Math.cos(yaw) * lz });
        if (k < N) bb.box(horror ? P.metalD : P.woodD || 0x6a4a2a, 0.04, 0.04, bd / N + 0.04, 0, ly - 0.02, lz + bd / N / 2);
        if (k > 0 && k < N) {
          if (horror) { if (k % 3 === 0) bb.gbox(k % 2 ? P.glow : P.accent, 1.6, 0.14, 0.14, 0.14, 0, ly - 0.14, lz); else bb.box(0x3a3a40, 0.02, 0.3, 0.22, 0, ly - 0.18, lz, 0, 0, 0.2); }
          else if (k % 2) bb.cone([P.food1, P.food2, P.food3, 0xfffbe8][k % 4], 0.16, 0.34, 3, 0, ly - 0.2, lz, Math.PI); else bb.gbox(0xfff0a0, 1.4, 0.12, 0.12, 0.12, 0, ly - 0.12, lz);
        }
      }
      const mesh = bb.build(); mesh.position.set(mx, 0, mz); mesh.rotation.y = yaw; mesh.userData.dyn = true; this.game.scene.add(mesh);
      this.cables.push({ a, b, mesh, pts, live: true });
      used.set(a, (used.get(a) || 0) + 1); used.set(b, (used.get(b) || 0) + 1);
    }
  }
  _snap(c) {
    const g = this.game, fx = g.fx;
    c.live = false;
    // it lands on whatever is under it
    for (const p of c.pts) for (const e of g.enemies) if (e.alive && !e.isBoss && Math.hypot(e.x - p.x, e.z - p.z) < 1.4 + (e.radius || 0.6)) { if (!e._cab || this.t - e._cab > 1) { e._cab = this.t; g.damage(e, 22, { x: e.x, z: e.z, y: 1.5, kind: 'blast' }); e.slowT = Math.max(e.slowT || 0, 2.2); } }
    for (let i = 1; i < c.pts.length; i += 2) { const p = c.pts[i]; if (this.horror) fx.sparks(p.x, 2.4, p.z, 4, 0x9ae8ff, 7); else if (fx._confetti) fx._confetti(p.x, 2.4, p.z, 4, 4); this.level._bit(p.x + rand(-0.4, 0.4), p.z + rand(-0.4, 0.4), rand(0.12, 0.2), this.horror ? 0x3a3a40 : [0xff8ab0, 0xfff0a0, 0x9ae8ff][i % 3]); }
    const mid = c.pts[c.pts.length >> 1];
    g.floatText(mid.x, 3, mid.z, this.horror ? 'LINE DOWN' : 'Bunting down!', this.horror ? 'grim' : 'cozy');
    g.audio.play('break', { vol: 0.5 });
    if (g.wrecks) g.wrecks.add(c.mesh, { vx: rand(-0.6, 0.6), vy: 0.5, vz: rand(-0.6, 0.6), floor: 0.1, life: 4, smoke: false });
    else g.scene.remove(c.mesh);
    const w = c.wreck = g.wrecks && g.wrecks.list[g.wrecks.list.length - 1]; if (w) { w.wx = rand(-0.4, 0.4); w.wy = 0; w.wz = rand(-0.4, 0.4); }
    this.level._addMess(1);
  }

  // ------------------------------------------------------------------ damage
  _tall(o) { const hh = o.top || o.h || 0; return hh >= 2.4 && hh > Math.max(o.hx, o.hz) * 2.6; }
  // Called by Battle.damageObstacle before the hull comes off. Returns true when the break was handled here.
  hit(o, d) {
    if (!o.alive || o.hp === undefined || o.hp >= 1e8 || o.isRubble) return false;
    if (!o._adopted) { o._adopted = true; o.hp0 = o.hp0 || o.hp; }
    if (!o.hp0) o.hp0 = o.hp;
    // which way it would go: away from whatever is hitting it
    const src = this._src || this.game.player; let fx = o.x - src.x, fz = o.z - src.z; const fl = Math.hypot(fx, fz);
    if (fl > 0.3) { o._fx = fx / fl; o._fz = fz / fl; } else if (o._fx === undefined) { const a = rand(0, 6.28); o._fx = Math.sin(a); o._fz = Math.cos(a); }
    const after = o.hp - d, f = after / o.hp0, stage = after <= 0 ? 3 : f < 0.33 ? 2 : f < 0.66 ? 1 : 0;
    if (stage < 3) { for (let s = (o.stage || 0) + 1; s <= stage; s++) this._stage(o, s); return false; }
    if (o.explosive || !o.mesh) return false;
    const tall = this._tall(o), big = o.xmesh || o.hx >= 1.2 || o.hz >= 1.2;
    if (!tall && !big) return false; // small things are knocked flying by the battle code
    if (this.falling.length >= FALLING) return false;
    o.hp = after;
    this._fell(o, tall);
    return true;
  }
  // Hull was taken off directly (a blast): catch the visible state up, leaning away from the blast.
  sync(o, x, z) {
    if (!o.alive || o.hp === undefined || o.hp >= 1e8 || o.isRubble || o.hp <= 0) return;
    if (!o.hp0) o.hp0 = o.hp; if (o.hp0 < o.hp) return;
    const fx = o.x - x, fz = o.z - z, fl = Math.hypot(fx, fz); if (fl > 0.3) { o._fx = fx / fl; o._fz = fz / fl; }
    const f = o.hp / o.hp0, stage = f < 0.33 ? 2 : f < 0.66 ? 1 : 0;
    for (let s = (o.stage || 0) + 1; s <= stage; s++) this._stage(o, s);
  }
  // Area damage to the level itself: stomps, charges, big shots, events.
  wreckArea(x, z, r, dmg, src) {
    { const sk = this.game && this.game.world && this.game.world.skyline; if (sk) try { sk.blast(x, z, r, dmg, this.game); } catch (e) { /* the fronts beyond the edge are optional */ } }
    const g = this.game, list = [];
    for (const o of this.world.obstacles) if (o.alive && o.hp !== undefined && o.hp < 1e8 && Math.abs(o.x - x) < o.hx + r && Math.abs(o.z - z) < o.hz + r) list.push(o);
    this._src = src || { x, z };
    for (const o of list) g.damageObstacle(o, o.sturdy ? Math.min(dmg, 899) : dmg);
    this._src = null;
    return list.length;
  }

  _crack(o, onGround) {
    const i = this.crN % CRACKS; this.crN++;
    const horror = this.horror, hh = Math.min(o.top || o.h || 1, 3.6);
    let x, y, z, sx, sy, sz, ry = 0, rz = rand(-0.7, 0.7);
    if (onGround) { const a = rand(0, 6.28), r = Math.max(o.hx, o.hz) + rand(0.2, 1.6); x = o.x + Math.cos(a) * r; z = o.z + Math.sin(a) * r; y = 0.03; sx = rand(0.5, 1.3); sy = 0.02; sz = 0.07; ry = rand(0, 3.14); rz = 0; }
    else {
      const face = (Math.random() * 4) | 0, u = rand(-0.85, 0.85);
      y = rand(0.25, Math.max(0.5, hh * 0.9));
      if (face < 2) { x = o.x + (face ? 1 : -1) * (o.hx + 0.03); z = o.z + u * o.hz; sx = 0.06; sz = horror ? 0.07 : rand(0.18, 0.34); sy = horror ? rand(0.3, 0.8) : rand(0.2, 0.5); ry = 0; }
      else { z = o.z + (face === 2 ? 1 : -1) * (o.hz + 0.03); x = o.x + u * o.hx; sz = 0.06; sx = horror ? 0.07 : rand(0.18, 0.34); sy = horror ? rand(0.3, 0.8) : rand(0.2, 0.5); }
      if (face < 2) { this._e.set(rz, 0, 0); } else this._e.set(0, 0, rz);
    }
    if (onGround) this._e.set(0, ry, 0);
    this._m.compose(this._v.set(x, y, z), this._q.setFromEuler(this._e), this._s.set(sx, sy, sz));
    this.cracks.setMatrixAt(i, this._m);
    const cols = o.colors || [0xffffff];
    this.cracks.setColorAt(i, this._c.set(horror ? (onGround ? 0x0a0a0c : 0x121216) : onGround ? 0xb89a78 : [0xfffbe8, 0xff8ab0, 0xf2b632, cols[0]][i % 4]));
    this.cracks.count = Math.min(CRACKS, this.crN); this.cracks.instanceMatrix.needsUpdate = true; if (this.cracks.instanceColor) this.cracks.instanceColor.needsUpdate = true;
    if (!onGround) { this.crOwner[i] = o; (o._cr || (o._cr = [])).push(i); } else this.crOwner[i] = null;
  }
  _clearCracks(o) {
    if (!o._cr) return;
    this._m.makeScale(0, 0, 0);
    for (const i of o._cr) if (this.crOwner[i] === o) { this.cracks.setMatrixAt(i, this._m); this.crOwner[i] = null; }
    o._cr = null; this.cracks.instanceMatrix.needsUpdate = true;
  }
  // dented (1) and broken (2)
  _stage(o, s) {
    const g = this.game, fx = g.fx, horror = this.horror, m = o.mesh, size = Math.max(o.hx, o.hz);
    o.stage = s;
    if (m && !o.piece) {
      if (!o._q0) { o._q0 = m.quaternion.clone(); o._sy = m.scale.y; }
      const lean = (s === 1 ? 0.035 : 0.1) * (this._tall(o) ? 1 : 0.6);
      this._ax.set(o._fz || 1, 0, -(o._fx || 0)); this._q.setFromAxisAngle(this._ax, lean + rand(-0.01, 0.01));
      m.quaternion.copy(this._q).multiply(o._q0);
      m.scale.y = o._sy * (s === 1 ? 0.97 : 0.9);
      if (s === 2 && m.userData && m.userData.glow) m.userData.glow.visible = false; // lights out
    }
    const n = Math.min(10, Math.round(2 + size * 2)) * s;
    for (let i = 0; i < n; i++) this._crack(o, false);
    for (let i = 0; i < s; i++) this._crack(o, true);
    fx.debris(o.x, Math.min(1.6, (o.h || 1) * 0.6), o.z, 3 + s * 2, o.colors, 5); fx.dust(o.x, o.z, 2 + s, 0.4, 2 + size);
    if (fx.shatter && (o.h || 1) > 1.2) fx.shatter(o.x, Math.min(3, (o.h || 1) * 0.8), o.z, 3 + s * 3, 5); // panes and plates go first
    for (let i = 0; i < s + 1; i++) this.level._bit(o.x + rand(-1, 1) * (o.hx + 0.6), o.z + rand(-1, 1) * (o.hz + 0.6), rand(0.12, 0.22), (o.colors || [0x8a8a8a])[i % (o.colors || [0]).length]);
    if (s === 2) {
      if (this.smokers.length >= SMOKERS) this.smokers.shift();
      this.smokers.push(o);
      if (o.hp0 >= 100) g.dropScrap(o.x, o.z, 2);
      if (this._tall(o) && this.tippers.indexOf(o) < 0) this.tippers.push(o);
      if (size >= 1.2) { g.floatText(o.x, Math.min(4, (o.h || 1) + 1.2), o.z, horror ? 'UNSTABLE' : 'Wobbly!', horror ? 'grim' : 'cozy'); if (horror) fx.sparks(o.x, o.h * 0.7, o.z, 8, 0xffb060, 7); else fx.splat && fx.splat(o.x + rand(-1, 1), o.z + rand(-1, 1), 0.8, [0xff8ab0, 0xfffbe8, 0xf2b632][(Math.random() * 3) | 0]); }
      g.audio.play('break', { vol: 0.35 });
    }
  }

  // The last of its hull is gone and it is too big to simply be knocked flying.
  _fell(o, tall) {
    const g = this.game, w = this.world, fx = g.fx, m = o.mesh;
    o.mesh = null; this._clearCracks(o);
    if (!o._q0) { o._q0 = m.quaternion.clone(); o._sy = m.scale.y; }
    w.removeObstacle(o);
    if (w.navDirty) w.navDirty();
    const hh = clamp(o.top || o.h || 2, 1.5, 9);
    this.falling.push({ o, m, tall, t: 0, T: tall ? 0.8 + hh * 0.1 : 0.7, hh, fx: o._fx ?? 0, fz: o._fz ?? 1, y0: m.position.y, px: m.position.x, wid: Math.max(o.hx, o.hz) * 2 + 0.7 });
    fx.dust(o.x, o.z, 8, 0.6, 2 + Math.max(o.hx, o.hz)); g.audio.play('break'); fx.shake(tall ? 0.12 : 0.2);
    if (fx.shatter) { fx.shatter(o.x, Math.min(4, hh * 0.7), o.z, 8, 7); if (this.horror) fx.sparks(o.x, hh * 0.6, o.z, 8, 0xffb060, 8); if (fx.cableFall && tall) fx.cableFall(o.x, hh, o.z); }
    g.stats.broken = (g.stats.broken || 0) + 1;
    if (g.goalFlow && g.convoy && g.obj && g.obj.type !== 'escort') w.computeFlow(g.goalFlow, 0, 3.6);
  }
  _landed(f) {
    const g = this.game, fx = g.fx, o = f.o, horror = this.horror, pl = g.player;
    const len = f.hh, hw = f.wid * 0.5, dmg = 110 + f.hh * 24;
    let n = 0;
    for (const e of g.enemies) {
      if (!e.alive) continue;
      const dx = e.x - o.x, dz = e.z - o.z, along = dx * f.fx + dz * f.fz, side = Math.abs(dx * f.fz - dz * f.fx);
      if (along > -0.4 && along < len + (e.radius || 0.6) && side < hw + (e.radius || 0.6)) { g.damage(e, dmg, { x: e.x, z: e.z, y: 1.5, kind: 'blast' }); if (!e.isBoss) e.stunT = Math.max(e.stunT || 0, 1.4); n++; }
    }
    if (pl.alive) { const dx = pl.x - o.x, dz = pl.z - o.z, along = dx * f.fx + dz * f.fz, side = Math.abs(dx * f.fz - dz * f.fx); if (along > 0.6 && along < len + 0.6 && side < hw + 0.5) g.damage(pl, 24 + f.hh * 4, { x: pl.x, z: pl.z, y: 1.5, kind: 'blast', dx: f.fx, dz: f.fz }); }
    // everything under it
    const cx = o.x + f.fx * len * 0.55, cz = o.z + f.fz * len * 0.55;
    this._src = { x: o.x, z: o.z };
    for (const q of this.world.obstacles.slice()) {
      if (!q.alive || q === o || q.hp === undefined || q.hp >= 1e8) continue;
      const dx = q.x - o.x, dz = q.z - o.z, along = dx * f.fx + dz * f.fz, side = Math.abs(dx * f.fz - dz * f.fx);
      if (along > 0.5 && along < len + Math.max(q.hx, q.hz) && side < hw + Math.max(q.hx, q.hz)) this.queue.push({ o: q, d: Math.min(899, dmg * 1.6), t: 0.03 + along * 0.02, sx: o.x, sz: o.z });
    }
    this._src = null;
    if (fx.dustCurtain) { fx.dustCurtain(o.x, o.z, f.fx, f.fz, len, 2.5); fx._shock(o.x + f.fx * len * 0.6, 0.4, o.z + f.fz * len * 0.6, this.horror ? 0.6 : 0.35, 4 + len); fx.shatter(o.x + f.fx * len * 0.8, 0.6, o.z + f.fz * len * 0.8, 10, 8); fx.later(0.25, () => fx.dustCurtain(o.x, o.z, f.fx, f.fz, len, 1.2)); }
    for (let u = 0.2; u <= 1; u += 0.2) { fx.dust(o.x + f.fx * len * u, o.z + f.fz * len * u, 5, 0.6, 2.4); if (horror) fx.sparks(o.x + f.fx * len * u, 0.5, o.z + f.fz * len * u, 4, 0xffb060, 7); }
    fx.shake(0.3 + f.hh * 0.03); fx.ring(cx, cz, 0.4, 1.6 + len * 0.35, 0.3, 0xffffff, 2); g.audio.play('land'); g.audio.play('explode', { size: 0.8, vol: 0.45 });
    g.floatText(cx, 2.4, cz, horror ? (n ? 'CRUSHED x' + n : 'DOWN') : n ? 'Timber! ' + n + ' squashed' : 'Timber!', horror ? 'grim' : 'cozy');
    // it lies where it fell for a while, as a low heap across the way
    this._finish(o, cx, cz, Math.abs(f.fx) > 0.7 ? len * 0.4 : hw, Math.abs(f.fx) > 0.7 ? hw : len * 0.4);
    this._pit(cx, cz, 1.4 + hw);
  }
  _collapsed(f) {
    const g = this.game, fx = g.fx, o = f.o, reach = Math.max(o.hx, o.hz) + 2.2;
    fx.dust(o.x, o.z, 14, 0.8, 2 + Math.max(o.hx, o.hz) * 1.5); fx.shake(0.25); g.audio.play('land');
    if (fx.dustCurtain) { const hx = o.hx || 1, hz2 = o.hz || 1; fx.dustCurtain(o.x - hx, o.z - hz2, 1, 0, hx * 2, 3); fx.dustCurtain(o.x - hx, o.z + hz2, 1, 0, hx * 2, 3); fx.dustCurtain(o.x - hx, o.z - hz2, 0, 1, hz2 * 2, 3); fx.dustCurtain(o.x + hx, o.z - hz2, 0, 1, hz2 * 2, 3); fx._shock(o.x, 0.5, o.z, this.horror ? 0.7 : 0.4, 5 + Math.max(hx, hz2) * 2); fx.shatter(o.x, 1.2, o.z, 12, 9); }
    // the shock runs into its neighbours
    for (const q of this.world.obstacles) if (q.alive && q !== o && q.hp !== undefined && q.hp < 1e8 && Math.abs(q.x - o.x) < q.hx + reach && Math.abs(q.z - o.z) < q.hz + reach) this.queue.push({ o: q, d: 30 + Math.min(60, o.hp0 * 0.12), t: rand(0.12, 0.3), sx: o.x, sz: o.z });
    for (const e of g.enemies) if (e.alive && Math.hypot(e.x - o.x, e.z - o.z) < reach + (e.radius || 0.6)) { g.damage(e, 50, { x: e.x, z: e.z, y: 1.2, kind: 'blast' }); e.slowT = Math.max(e.slowT || 0, 1.2); }
    this._finish(o, o.x, o.z, o.hx, o.hz);
    if (o.hp0 >= 260) this._pit(o.x, o.z, Math.max(o.hx, o.hz) + 0.8);
  }
  // rubble, rewards and the layer's own reading of the break
  _finish(o, x, z, hx, hz) {
    const lv = this.level;
    lv.onBreak({ x, z, hx: Math.max(0.9, hx), hz: Math.max(0.9, hz), colors: o.colors, rubble: true, kind: o.kind, hp0: o.hp0, scrap: o.scrap, _big: true, leaves: o.leaves });
  }
  // Called from Level.onBreak for every non-rubble break, however it happened.
  broke(o) {
    const g = this.game, fx = g.fx, horror = this.horror, size = Math.max(o.hx, o.hz), big = o._big || size >= 1.2;
    this._clearCracks(o);
    const i = this.smokers.indexOf(o); if (i >= 0) this.smokers.splice(i, 1);
    const j = this.tippers.indexOf(o); if (j >= 0) this.tippers.splice(j, 1);
    for (let k = 0; k < (big ? 4 : 1); k++) this._crack(o, true);
    // what it reads as
    if (horror) {
      fx.splat && fx.splat(o.x, o.z, 0.8 + size, 0x0c0a0a);
      if (big) { fx.sparks(o.x, 1, o.z, 12, 0xffb060, 9); fx.smoke(o.x, 1, o.z, 5, 0.8); g.zones.add({ x: o.x, z: o.z, r: 1.2 + size * 0.5, t: 4, type: 'burn', dmg: 10, team: 2 }); g.floatText(o.x, 2.8, o.z, WAR_WORDS[(Math.random() * WAR_WORDS.length) | 0], 'grim'); }
    } else {
      const c = (o.colors || [0xff8ab0])[(Math.random() * (o.colors || [0]).length) | 0];
      fx.splat && fx.splat(o.x, o.z, 0.7 + size, c);
      if (big) { if (fx._confetti) fx._confetti(o.x, 1.6, o.z, 14, 7); g.floatText(o.x, 2.8, o.z, MARKET_WORDS[(Math.random() * MARKET_WORDS.length) | 0], 'cozy'); }
    }
    // what it pays
    if (o._big || o.xmesh) { const v = Math.max(2, Math.round((o.hp0 || 100) / 32)); g.dropScrap(o.x, o.z, v); }
    if ((o.hp0 || 0) >= 150 && Math.random() < 0.28 && g.zones && g.zones.orb) g.zones.orb(o.x + rand(-1, 1), o.z + rand(-1, 1));
    // hot oil, popcorn, steam: what it spills spreads to whatever stands next to it
    if (o.leaves || o.sparks) for (const q of this.world.obstacles) if (q.alive && q !== o && q.hp !== undefined && q.hp < 1e8 && Math.abs(q.x - o.x) < q.hx + 3 && Math.abs(q.z - o.z) < q.hz + 3) this.queue.push({ o: q, d: 45, t: rand(0.2, 0.5), sx: o.x, sz: o.z });
    // a snapped anchor drops its line
    for (const c of this.cables) if (c.live && (!c.a.alive || !c.b.alive)) this._snap(c);
    if (this.world.navDirty) this.world.navDirty();
  }
  _pit(x, z, r) {
    if (this.pits.length >= PITS) this.pits.shift();
    this.pits.push({ x, z, r });
  }

  // ------------------------------------------------------------------ per frame
  update(dt) {
    const g = this.game, fx = g.fx, pl = g.player, horror = this.horror, w = this.world;
    this.t += dt;
    if ((this.scanT -= dt) <= 0) { this.scanT = 0.6; if (w.obstacles.length > this.seen) this.adopt(); for (const c of this.cables) if (c.live && (!c.a.alive || !c.b.alive)) this._snap(c); }
    // delayed knocks: chain reactions arrive a beat later
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i]; if ((q.t -= dt) > 0) continue;
      this.queue.splice(i, 1);
      if (q.o.alive) { this._src = { x: q.sx, z: q.sz }; g.damageObstacle(q.o, q.d); this._src = null; }
    }
    // things on their way down
    let ln = 0;
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i], m = f.m; f.t += dt;
      if (f.done) { // lying there, then gone
        const k = clamp((f.rest - f.t) / 0.6, 0, 1); if (k < 1) m.scale.setScalar(Math.max(0.01, f.s0 * k));
        if (f.t >= f.rest) { g.scene.remove(m); m.traverse((c) => c.geometry && c.geometry.dispose()); this.falling.splice(i, 1); }
        continue;
      }
      const u = clamp(f.t / f.T, 0, 1);
      if (f.tall) {
        this._ax.set(f.fz, 0, -f.fx); this._q.setFromAxisAngle(this._ax, 0.1 + u * u * (H - 0.14));
        m.quaternion.copy(this._q).multiply(f.o._q0);
        if (ln < LANES) { this._m.compose(this._v.set(f.o.x, 0.05, f.o.z), this._q2.setFromEuler(this._e.set(0, Math.atan2(f.fx, f.fz), 0)), this._s.set(f.wid, 1, f.hh * (0.3 + 0.7 * u))); this.lanes.setMatrixAt(ln++, this._m); }
        if (u >= 1) { f.done = true; f.rest = f.t + 5; f.s0 = m.scale.x; this._landed(f); }
      } else {
        m.scale.y = f.o._sy * (1 - 0.86 * u * u); m.position.x = f.px + Math.sin(f.t * 70) * 0.05 * (1 - u);
        if (Math.random() < dt * 30) fx.dust(f.o.x + rand(-1, 1) * f.o.hx, f.o.z + rand(-1, 1) * f.o.hz, 1, 0.5, 1.5);
        if (u >= 1) { f.done = true; f.rest = f.t + 0.05; f.s0 = m.scale.x; this._collapsed(f); }
      }
    }
    // unstable tall things show where they will land: away from you
    for (let i = this.tippers.length - 1; i >= 0; i--) {
      const o = this.tippers[i]; if (!o.alive) { this.tippers.splice(i, 1); continue; }
      const dx = o.x - pl.x, dz = o.z - pl.z, d = Math.hypot(dx, dz);
      if (d > 22 || d < 0.3 || ln >= LANES) continue;
      const hh = clamp(o.top || o.h || 2, 1.5, 9), pulse = 0.5 + 0.5 * Math.sin(this.t * 6 + o.x);
      this._m.compose(this._v.set(o.x, 0.045, o.z), this._q2.setFromEuler(this._e.set(0, Math.atan2(dx, dz), 0)), this._s.set((Math.max(o.hx, o.hz) * 2 + 0.7) * (0.8 + 0.2 * pulse), 1, hh));
      this.lanes.setMatrixAt(ln++, this._m);
    }
    this.lanes.count = ln; if (ln) this.lanes.instanceMatrix.needsUpdate = true;
    // broken things smoulder (war) or steam and shed crumbs (market)
    for (let i = this.smokers.length - 1; i >= 0; i--) {
      const o = this.smokers[i]; if (!o.alive) { this.smokers.splice(i, 1); continue; }
      if (Math.abs(o.x - pl.x) > 34 || Math.abs(o.z - pl.z) > 34 || Math.random() > dt * 1.6) continue;
      const y = Math.min(3.4, (o.top || o.h || 1) * 0.8), x = o.x + rand(-0.6, 0.6) * o.hx, z = o.z + rand(-0.6, 0.6) * o.hz;
      if (horror) { fx.smoke(x, y, z, 1, 0.5); if (Math.random() < 0.25) fx.fire(x, y - 0.2, z, 1, 0.35); }
      else if (fx.lit) fx.lit.spawn(x, y, z, rand(-0.2, 0.2), rand(0.7, 1.3), rand(-0.2, 0.2), 0.8, 0.16, 0.42, 0xffffff, 0xfff0f6, -0.3, 1.5);
    }
    // broken ground slows whoever crosses it
    if (this.pits.length) {
      for (const p of this.pits) {
        if (pl.alive && !(pl.dashT > 0) && (pl.x - p.x) ** 2 + (pl.z - p.z) ** 2 < p.r * p.r) pl.slowT = Math.max(pl.slowT || 0, 0.25);
        for (const e of g.enemies) if (e.alive && !e.isBoss && !(e.def && e.def.fly) && (e.x - p.x) ** 2 + (e.z - p.z) ** 2 < p.r * p.r) e.slowT = Math.max(e.slowT || 0, 0.25);
      }
    }
  }

  dispose() {
    const sc = this.game.scene;
    for (const f of this.falling) { sc.remove(f.m); f.m.traverse((c) => c.geometry && c.geometry.dispose()); }
    for (const c of this.cables) if (c.live) { sc.remove(c.mesh); c.mesh.traverse((m) => m.geometry && m.geometry.dispose()); }
    sc.remove(this.cracks); sc.remove(this.lanes);
    this.cracks.geometry.dispose(); this.cracks.material.dispose(); this.lanes.geometry.dispose(); this.lanes.material.dispose();
    this.falling.length = 0; this.cables.length = 0;
  }
}
