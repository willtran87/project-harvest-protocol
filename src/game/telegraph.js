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
const PAL_CB = [
  { rush: 0xffd24a, blast: 0x4aa8ff, sweep: 0xffffff, wall: 0x9a6aff, heal: 0x9ae8b0, edge: 0x1a2a4a },
  { rush: 0xffd21a, blast: 0x2aa0ff, sweep: 0xffffff, wall: 0xb07aff, heal: 0x3aff8a, edge: 0xffffff },
];
const MAX = 72;
const mat = (o) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const DISC = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2);
const RING = new THREE.RingGeometry(0.93, 1, 36).rotateX(-Math.PI / 2);
// market: a doily's scalloped edge, and a gingham cloth under the timing fill
const DOILY = (() => { const sh = new THREE.Shape(), N = 96; for (let i = 0; i <= N; i++) { const t = (i / N) * Math.PI * 2, r = 1 + 0.05 * Math.abs(Math.sin(t * 9)); if (i) sh.lineTo(Math.cos(t) * r, Math.sin(t) * r); else sh.moveTo(r, 0); } const h = new THREE.Path(); for (let i = N; i >= 0; i--) { const t = (i / N) * Math.PI * 2; if (i === N) h.moveTo(0.9, 0); else h.lineTo(Math.cos(t) * 0.9, Math.sin(t) * 0.9); } sh.holes.push(h); return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2); })();
const GINGHAM = (() => { try { const d = new Uint8Array(4 * 4 * 4); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const o = (x + y * 4) * 4, v = (x < 2 ? 1 : 0) + (y < 2 ? 1 : 0); d[o] = d[o + 1] = d[o + 2] = v === 2 ? 255 : v === 1 ? 205 : 150; d[o + 3] = 255; } const t = new THREE.DataTexture(d, 4, 4, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.needsUpdate = true; return t; } catch (e) { return null; } })();
const RECT = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
const RECT_E = new THREE.EdgesGeometry(RECT);
const coneGeo = (half) => new THREE.CircleGeometry(1, 18, -Math.PI / 2 - half, half * 2).rotateX(-Math.PI / 2);

class Shape {
  constructor(scene) {
    const g = (this.group = new THREE.Group());
    this.base = new THREE.Mesh(DISC, mat(0.18)); this.fill = new THREE.Mesh(DISC, mat(0.42));
    this.edge = new THREE.Mesh(RING, mat(0.9));
    this.line = new THREE.LineSegments(RECT_E, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    this.fill.position.y = 0.012; this.edge.position.y = 0.02; this.line.position.y = 0.02;
    for (const m of [this.base, this.fill, this.edge, this.line]) { m.layers.set(1); m.frustumCulled = false; m.renderOrder = 6; g.add(m); }
    g.visible = false; scene.add(g);
    this.h = null; this.half = 0; this.cone = null; this.coneE = null;
  }
  shape(kind, half, war) {
    { const map = war ? null : GINGHAM; if (this.base.material.map !== map) { this.base.material.map = map; this.base.material.needsUpdate = true; } }
    if (kind === 'c') { this.base.geometry = DISC; this.fill.geometry = DISC; this.edge.geometry = war ? RING : DOILY; this.edge.visible = true; this.line.visible = false; }
    else if (kind === 'r') { this.base.geometry = RECT; this.fill.geometry = RECT; this.line.geometry = RECT_E; this.edge.visible = false; this.line.visible = true; }
    else {
      if (!this.cone || Math.abs(this.half - half) > 0.005) { if (this.cone) { this.cone.dispose(); this.coneE.dispose(); } this.cone = coneGeo(half); this.coneE = new THREE.EdgesGeometry(this.cone); this.half = half; }
      this.base.geometry = this.cone; this.fill.geometry = this.cone; this.line.geometry = this.coneE; this.edge.visible = false; this.line.visible = true;
    }
  }
  dispose(scene) { scene.remove(this.group); for (const m of [this.base, this.fill, this.edge, this.line]) m.material.dispose(); if (this.cone) { this.cone.dispose(); this.coneE.dispose(); } }
}

export class Telegraphs {
  constructor(game) { this.game = game; this.pool = []; this.live = []; this.time = 0; }
  _add(h) {
    let s = this.pool.find((q) => !q.h);
    if (!s) { if (this.pool.length < MAX) { s = new Shape(this.game.scene); this.pool.push(s); } else { s = this.live[0].s; this.live[0].dead = true; this.live.shift(); } }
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
    const left = h.T - h.t, blink = !h.full && left < 0.22 && left > 0 ? (Math.sin(this.time * 60) > 0 ? 1 : 0) : 0;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 9 + h.x);
    s.base.material.color.set(c); s.base.material.opacity = (h.war ? 0.1 : 0.2) + pulse * 0.05; // light fills and a strong outline: overlapping marks no longer hide the floor
    s.fill.material.color.set(blink ? 0xffffff : c); s.fill.material.opacity = blink ? 0.7 : h.war ? 0.2 + f * 0.2 : 0.28 + f * 0.2;
    const ec = P.edge || c; s.edge.material.color.set(ec); s.line.material.color.set(ec);
    if (h.t > h.T) { const k = Math.max(0, 1 - (h.t - h.T) / 0.14); s.base.material.opacity *= k; s.fill.material.opacity = 0.8 * k; s.fill.material.color.set(0xffffff); s.edge.material.opacity = 0.9 * k; s.line.material.opacity = 0.9 * k; }
    else { const eo = this.cb && Math.sin(this.time * 16) < -0.2 ? 0.45 : 1; s.edge.material.opacity = eo; s.line.material.opacity = eo; }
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
