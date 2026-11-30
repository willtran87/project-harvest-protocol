// @ts-check
// One shared language for danger on the ground.
//   lane   (rush)  : a strip that fills from its near end        - something is about to travel down it
//   circle (blast) : a disc that fills from the centre           - something is about to land on it
//   cone   (sweep) : a wedge that fills outward                  - something is about to sweep through it
//   wall           : a wide strip                                - a front is about to advance across it
//   heal           : a green circle                              - hostiles inside are being mended
// The fill always shows timing: when the shape is full, it lands. The last moments blink.
// Market shapes are pastel placemats with a white icing edge; war shapes are hazard colours.
import * as THREE from 'three';
import { Theme } from '../core/theme.js';

const PAL = [
  { rush: 0xff6a4a, blast: 0xff6a4a, sweep: 0xff6a4a, wall: 0xc9a8ff, heal: 0x9ae8b0, edge: 0xffffff }, // market: one coral for everything that hurts, so marked ground is never mistaken for food in the air
  { rush: 0xff7a1a, blast: 0xff2a20, sweep: 0xffc21a, wall: 0xff3ad0, heal: 0x3aff8a, edge: 0 },
];
// Colour-blind safe set (comfort setting): yellow, blue and white read apart under red-green deficiency, and the edge blinks.
// The market's floors are pale, so its third colour is navy instead of white (white on cream or ice is no mark at all).
const PAL_CB = [
  { rush: 0xffc81a, blast: 0x3a90f0, sweep: 0x1c3a8c, wall: 0x9a6aff, heal: 0x0e8c84, edge: 0x10245a }, // (heal is teal, not green: green and the lane's yellow are one colour to a red-green eye)
  { rush: 0xffd21a, blast: 0x2aa0ff, sweep: 0xffffff, wall: 0xb07aff, heal: 0x20d8c8, edge: 0xffffff },
];
// `own`: where one of the PLAYER's lobbed shells will land. Drawn hollow (an outline and a faint timing fill), so a mark of
// your own is never read as danger: market blue, war cyan, and pale cyan in the colour-blind set (the same as your other marks).
PAL[0].own = 0x1e8fd8; PAL[1].own = 0x6ff2ff; PAL_CB[0].own = 0x0a6a9a; PAL_CB[1].own = 0x6ff2ff;
// `fake`: a decoy's false mark (roles.js). The colour of a real blast, but hollow, faint and flickering, it never blinks white at
// the end and nothing lands: at a glance it is a mark, read properly it is plainly the weaker thing.
for (const P of [PAL[0], PAL[1], PAL_CB[0], PAL_CB[1]]) P.fake = P.blast;
// The colour a mark of this kind is drawn in right now (layer and comfort setting), for effects that belong with it.
export function teleColor(kind = 'blast') { const cb = typeof document !== 'undefined' && document.body.classList.contains('cb'); const P = (cb ? PAL_CB : PAL)[Theme.idx === 1 ? 1 : 0]; return P[kind] || P.blast; }
const MAX = 72;
// forceSinglePass: these are flat, so one pass is exact; without it three draws a new shape back-then-front (two more programs) until the renderer's sweep notices it is flat
const mat = (o) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true });
const DISC = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2);
const RING = new THREE.RingGeometry(0.93, 1, 36).rotateX(-Math.PI / 2);
// market: a doily's scalloped edge, and a gingham cloth under the timing fill
const DOILY = (() => { const sh = new THREE.Shape(), N = 96; for (let i = 0; i <= N; i++) { const t = (i / N) * Math.PI * 2, r = 1 + 0.05 * Math.abs(Math.sin(t * 9)); if (i) sh.lineTo(Math.cos(t) * r, Math.sin(t) * r); else sh.moveTo(r, 0); } const h = new THREE.Path(); for (let i = N; i >= 0; i--) { const t = (i / N) * Math.PI * 2; if (i === N) h.moveTo(0.9, 0); else h.lineTo(Math.cos(t) * 0.9, Math.sin(t) * 0.9); } sh.holes.push(h); return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2); })();
const GINGHAM = (() => { try { const d = new Uint8Array(4 * 4 * 4); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const o = (x + y * 4) * 4, v = (x < 2 ? 1 : 0) + (y < 2 ? 1 : 0); d[o] = d[o + 1] = d[o + 2] = v === 2 ? 255 : v === 1 ? 205 : 150; d[o + 3] = 255; } const t = new THREE.DataTexture(d, 4, 4, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.needsUpdate = true; return t; } catch (e) { return null; } })();
const RECT = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
const RECT_E = new THREE.EdgesGeometry(RECT);
const coneGeo = (half) => new THREE.CircleGeometry(1, 18, -Math.PI / 2 - half, half * 2).rotateX(-Math.PI / 2);
/** @type {Map<number, { cone: THREE.BufferGeometry, coneE: THREE.EdgesGeometry }>} */
const CONE_CACHE = new Map();
function getConePair(half) {
  const key = Math.max(1, Math.round(half * 200));
  let hit = CONE_CACHE.get(key);
  if (!hit) {
    const cone = coneGeo(key / 200);
    hit = { cone, coneE: new THREE.EdgesGeometry(cone) };
    CONE_CACHE.set(key, hit);
  }
  return hit;
}

class Shape {
  constructor(scene, war) {
    const g = (this.group = new THREE.Group());
    this.matWar = mat(0.18);
    this.matCozy = mat(0.18);
    if (GINGHAM) this.matCozy.map = GINGHAM;
    /** @type {THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>} */
    this.base = new THREE.Mesh(DISC, war ? this.matWar : this.matCozy);
    /** @type {THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>} */
    this.fill = new THREE.Mesh(DISC, mat(0.42));
    /** @type {THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>} */
    this.edge = new THREE.Mesh(RING, mat(0.9));
    /** @type {THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>} */
    this.line = new THREE.LineSegments(RECT_E, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    this.fill.position.y = 0.012; this.edge.position.y = 0.02; this.line.position.y = 0.02;
    for (const m of [this.base, this.fill, this.edge, this.line]) { m.layers.set(1); m.frustumCulled = false; m.renderOrder = 6; g.add(m); }
    g.visible = false; scene.add(g);
    /** @type {any} */ this.h = null; this.half = 0; /** @type {THREE.BufferGeometry | null} */ this.cone = null; /** @type {THREE.EdgesGeometry | null} */ this.coneE = null;
  }
  shape(kind, half, war) {
    const wantMat = war ? this.matWar : this.matCozy;
    if (this.base.material !== wantMat) this.base.material = wantMat;
    if (kind === 'c') { this.base.geometry = DISC; this.fill.geometry = DISC; this.edge.geometry = war ? RING : DOILY; this.edge.visible = true; this.line.visible = false; }
    else if (kind === 'r') { this.base.geometry = RECT; this.fill.geometry = RECT; this.line.geometry = RECT_E; this.edge.visible = false; this.line.visible = true; }
    else {
      const pair = getConePair(half);
      this.cone = pair.cone; this.coneE = pair.coneE; this.half = half;
      this.base.geometry = this.cone; this.fill.geometry = this.cone; this.line.geometry = this.coneE; this.edge.visible = false; this.line.visible = true;
    }
  }
  dispose(scene) { scene.remove(this.group); this.matWar.dispose(); this.matCozy.dispose(); for (const m of [this.fill, this.edge, this.line]) m.material.dispose(); }
}

export class Telegraphs {
  constructor(game) { this.game = game; this.pool = []; this.live = []; this.time = 0; }
  // Behind the loading screen (game/warmlist.js): a few shapes exist, hidden, in each of the three outlines, so the warm-up
  // compiles their programs and uploads their geometry and the first mark of a mission costs nothing.
  prewarm(n = 9) {
    const war = Theme.idx === 1;
    while (this.pool.length < Math.min(n, MAX)) { const s = new Shape(this.game.scene, war), i = this.pool.length % 3; s.shape(i === 0 ? 'c' : i === 1 ? 'r' : 'k', 0.6, (this.pool.length === 1 ? !war : war) ? 1 : 0); this.pool.push(s); }
  }
  _add(h) {
    let s = this.pool.find((q) => !q.h);
    if (!s) { if (this.pool.length < MAX) { s = new Shape(this.game.scene, Theme.idx === 1); this.pool.push(s); } else { s = this.live[0].s; this.live[0].dead = true; this.live.shift(); } }
    h.s = s; s.h = h; h.t = 0; h.dead = false; h.war = Theme.idx === 1 ? 1 : 0;
    s.shape(h.k, h.half, h.war);
    s.group.visible = true;
    this.live.push(h);
    this._place(h);
    return h;
  }
  // Each returns a live handle: move it (x, z, a, r, len, wid) while it counts down, or cancel() it.
  circle(x, z, r, T, kind = 'blast', owner = null) { return this._add({ k: 'c', x, z, a: 0, r, T, kind, owner, cancel() { this.dead = true; } }); }
  lane(x, z, a, len, wid, T, kind = 'rush', owner = null) { return this._add({ k: 'r', x, z, a, len, wid, T, kind, owner, cancel() { this.dead = true; } }); }
  wall(x, z, a, len, wid, T, owner = null) { return this.lane(x, z, a, len, wid, T, 'wall', owner); }
  cone(x, z, a, r, half, T, kind = 'sweep', owner = null) { return this._add({ k: 'k', x, z, a, r, half, T, kind, owner, cancel() { this.dead = true; } }); }

  _place(h) {
    const s = h.s, w = this.game.world, y = (w && w.heightAt ? w.heightAt(h.x, h.z) || 0 : 0) + 0.1;
    const f = h.full ? 1 : Math.min(1, h.t / h.T), P = (this.cb ? PAL_CB : PAL)[h.war], c = P[h.kind] || P.blast;
    s.group.position.set(h.x, y, h.z); s.group.rotation.y = h.a;
    if (h.k === 'c') { s.base.scale.setScalar(h.r); s.edge.scale.setScalar(h.r); s.fill.scale.setScalar(Math.max(0.01, h.r * f)); }
    else if (h.k === 'r') { s.base.scale.set(h.wid, 1, h.len); s.line.scale.set(h.wid, 1, h.len); s.fill.scale.set(h.wid, 1, Math.max(0.01, h.len * f)); }
    else { s.base.scale.setScalar(h.r); s.line.scale.setScalar(h.r); s.fill.scale.setScalar(Math.max(0.01, h.r * f)); }
    const left = h.T - h.t, blink = !h.full && h.kind !== 'fake' && left < 0.22 && left > 0 ? (Math.sin(this.time * 60) > 0 ? 1 : 0) : 0;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 9 + h.x);
    s.base.material.color.set(c); s.base.material.opacity = (h.war ? 0.1 : 0.2) + (this.cb ? 0.1 : 0) + pulse * 0.05; // light fills and a strong outline: overlapping marks no longer hide the floor
    s.fill.material.color.set(blink ? 0xffffff : c); s.fill.material.opacity = blink ? 0.7 : (h.war ? 0.2 + f * 0.2 : 0.28 + f * 0.2) + (this.cb ? 0.14 : 0); // the colour-blind set is laid on thicker: it has to carry on lightness alone
    const ec = h.kind === 'own' ? c : P.edge || c; s.edge.material.color.set(ec); s.line.material.color.set(ec);
    if (h.kind === 'own') { s.base.material.opacity = 0.05; s.fill.material.color.set(c); s.fill.material.opacity = 0.1 + f * 0.14; } // your own mark: an outline and a faint fill
    if (h.t > h.T) { const k = Math.max(0, 1 - (h.t - h.T) / 0.14); s.base.material.opacity *= k; s.fill.material.opacity = 0.8 * k; s.fill.material.color.set(0xffffff); s.edge.material.opacity = 0.9 * k; s.line.material.opacity = 0.9 * k; }
    else { const eo = this.cb && Math.sin(this.time * 16) < -0.2 ? 0.45 : 1; s.edge.material.opacity = eo; s.line.material.opacity = eo; }
    if (h.kind === 'fake') { const fl = Math.sin(this.time * 31 + h.x * 3) > 0.2 ? 1 : 0.45, k = h.t > h.T ? Math.max(0, 1 - (h.t - h.T) / 0.14) : 1; s.base.material.opacity = 0.06 * k; s.fill.material.color.set(c); s.fill.material.opacity = (0.1 + f * 0.1) * fl * k; s.edge.material.color.set(c); s.line.material.color.set(c); s.edge.material.opacity = s.line.material.opacity = 0.8 * fl * k; } // a false mark: an outline that stutters, a fill you can see the floor through, no flash when it "lands"
  }
  update(dt) {
    this.time += dt; this.cb = typeof document !== 'undefined' && document.body.classList.contains('cb');
    for (let i = this.live.length - 1; i >= 0; i--) {
      const h = this.live[i];
      h.t += dt;
      if (h.owner && h.owner.alive === false) h.dead = true;
      if (h.dead || h.t > h.T + 0.14) { h.dead = true; if (h.s.h === h) { h.s.h = null; h.s.group.visible = false; } this.live.splice(i, 1); continue; }
      this._place(h);
    }
  }
  clear() { for (const h of this.live) { h.dead = true; h.s.h = null; h.s.group.visible = false; } this.live.length = 0; }
  dispose() { for (const s of this.pool) s.dispose(this.game.scene); this.pool.length = 0; this.live.length = 0; }
}

// The battle's telegraph layer, made on first use.
export function tele(game) { return game.tele || (game.tele = new Telegraphs(game)); }
