// @ts-check
// Labels on the ground marks (guide-fix): a persistent ring that carries a label (game/marks.js MARK_LABEL, set by whoever lays
// the beacon) says what it is when the player comes within MARK_NEAR metres of its edge, in the layer's voice, on a small chip
// with the ring's own colour so it reads on the cream floor and in the dark. A few pooled elements; nothing is built during
// play beyond the first mount.
//   - a thing you use (game.markLabels: trampolines, hot tables, pick-ups, rides) is named only from MKL.near metres, and its
//     kind is not named again in this mission once the player has stood on one (kept in memory, per mission; a label whose
//     text has changed since, such as a hot table's percentage, still shows while the player stands in it)
//   - the same words are shown once (the nearest), labels that would collide are stacked, and a label that would lie over a
//     HUD panel, the banner or Line 22's card is faded out (boxes measured by ui.js / hudx.js on their timers, none read here)
import * as THREE from 'three';
import { Theme, tx } from '../core/theme.js';
import { MARK_NEAR } from '../game/marks.js';
import { tagBox, setBox, liftClear, overRect } from './tagboxes.js';
import { setTransform, unhide } from './domwrite.js';

// in a fight (a boss is up, or a hostile is awake within fightR metres; looked at every `every` seconds) the screen is busy:
// at most fightMax labels, and a usable thing is named only from nearFight metres
export const MKL_FIGHT = { max: 2, near: 2, r: 22, every: 0.5 };
export const MKL = { max: 3, near: 6, inside: 0.3, h: 26, frameW: 66, frameH: 78 }; // labels at once; reach of a usable thing's label (m); "standing on it" (m from its edge); chip height (px); half the frame's box on screen (px)
const _v = new THREE.Vector3(), _s = { x: 0, y: 0 };
const byD = (/** @type {any} */ a, /** @type {any} */ b) => a._lbD - b._lbD;

export class MarkLabels {
  constructor() {
    /** @type {HTMLElement[]} */ this.els = []; /** @type {any[]} */ this.pick = [];
    /** @type {import('./tagboxes.js').TagBox[]} */ this.box = []; /** @type {string[]} */ this.txt = [];
    /** @type {(import('./tagboxes.js').TagBox | null)[]} other tags to stay clear of (hudx.js), then this.box */ this.avoid = [];
    /** @type {Set<string>} kinds of usable thing the player has stood on this mission */ this.used = new Set();
    this.fight = false; this.fAt = -1e9;
  }
  /** @param {HTMLElement} hud @param {import('./tagboxes.js').TagBox[]} [others] */
  mount(hud, others = []) {
    this.els = []; this.box = []; this.txt = []; this.used = new Set();
    for (let i = 0; i < MKL.max; i++) { const d = document.createElement('div'); d.className = 'mklab hidden'; hud.appendChild(d); this.els.push(d); this.box.push(tagBox()); this.txt.push(''); }
    this.avoid = [...this.box, ...others]; // (the first MKL.max entries are the labels placed so far this frame)
  }
  /**
   * @param {any} game @param {any} px
   * @param {ArrayLike<{ left: number, right: number, top: number, bottom: number }> | null} [rects] the HUD's panels
   * @param {{ left: number, right: number, top: number, bottom: number } | null} [r1] @param {{ left: number, right: number, top: number, bottom: number } | null} [r2]
   */
  update(game, px, rects, r1, r2) {
    const p = game && game.player, L = game && game.level, pick = this.pick, used = this.used; pick.length = 0;
    if (p && game.state === 'play') {
      const now = game.time || 0;
      if (now < this.fAt || now - this.fAt >= MKL_FIGHT.every) {
        this.fAt = now; let f = !!(game.boss && game.boss.alive && !game.boss.untargetable);
        const E = game.enemies; if (!f && E) for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.alive && !(e.post && e.post.asleep) && Math.abs(e.x - p.x) + Math.abs(e.z - p.z) < MKL_FIGHT.r) { f = true; break; } }
        this.fight = f;
      }
      if (L && L.beacons) for (const bc of L.beacons) {
        if (!bc.live || !bc.label || !bc.grp.visible) continue;
        const d = Math.hypot(bc.x - p.x, bc.z - p.z) - (bc.r || 0); if (d > MARK_NEAR) continue;
        bc._lbD = d; pick.push(bc);
      }
      // other labelled things (pickups, items.js): game.markLabels = [{ x, z, r, label: [market, war], css: '#rrggbb', live }]
      const M = game.markLabels;
      if (M) for (let i = 0; i < M.length; i++) {
        const m = M[i]; if (m.live === false) continue;
        const d = Math.hypot(m.x - p.x, m.z - p.z) - (m.r || 0); if (d > (this.fight ? MKL_FIGHT.near : MKL.near)) continue;
        if (m._lbK === undefined) { m._lb0 = m.label[0]; m._lbK = String(m.label[0]).split(' · ')[0]; }
        const inside = d <= MKL.inside;
        if (inside && p.alive) used.add(m._lbK);
        if (used.has(m._lbK) && !(inside && m.label[0] !== m._lb0)) continue;
        m._lbD = d; pick.push(m);
      }
      if (pick.length > 1) pick.sort(byD);
    }
    const all = this.els.length, n = this.fight ? Math.min(all, MKL_FIGHT.max) : all, cw = Theme.idx ? 10.4 : 9.3, W = window.innerWidth, H = window.innerHeight; let shown = 0;
    for (let i = 0; i < all; i++) this.box[i].on = false;
    // the frame itself: a chip that would lie across it is slid to one side, as long as it still hangs over its own mark
    let fx0 = 0, fx1 = 0, fy0 = 0, fy1 = -1;
    if (pick.length) { _v.set(p.x, 1.7 + (p.gy || 0) + (p.y || 0), p.z); px.worldToScreen(_v, _s); fx0 = _s.x - MKL.frameW; fx1 = _s.x + MKL.frameW; fy0 = _s.y - MKL.frameH; fy1 = _s.y + MKL.frameH; }
    for (let i = 0; i < pick.length && shown < n; i++) {
      const bc = pick[i], t = tx(bc.label);
      let dup = false; for (let j = 0; j < shown; j++) if (this.txt[j] === t) { dup = true; break; }
      if (dup) continue;
      const el = this.els[shown], B = this.box[shown];
      if (el.textContent !== t) el.textContent = t;
      this.txt[shown] = t;
      const c = bc.css || '#' + bc.ring.material.color.getHexString(); if (el.dataset.c !== c) { el.dataset.c = c; el.style.setProperty('--c', c); }
      _v.set(bc.x, bc.y ?? 2.4, bc.z); px.worldToScreen(_v, _s);
      const w = t.length * cw + 34, y = Math.round(_s.y) - Math.round(liftClear(_s.x, _s.y, w, MKL.h, this.avoid)); let x = Math.round(_s.x);
      if (y > fy0 && y - MKL.h < fy1 && x + w / 2 > fx0 && x - w / 2 < fx1) { const rt = fx1 - (x - w / 2), lf = x + w / 2 - fx0, d = Math.min(rt, lf); if (d < w / 2 - 12) x += rt <= lf ? Math.round(rt) : -Math.round(lf); }
      setBox(B, x, y, w, MKL.h);
      let off = B.x1 < 0 || B.x0 > W || B.y1 < 0 || B.y0 > H || overRect(B, r1) || overRect(B, r2);
      if (!off && rects) for (let k = 0; k < rects.length; k++) if (overRect(B, rects[k])) { off = true; break; }
      if (off !== el.classList.contains('off')) el.classList.toggle('off', off);
      if (off) B.on = false; // (a faded label holds no room: nothing is stacked over a gap)
      unhide(el); setTransform(el, `translate(${x}px, ${y}px) translate(-50%, -100%)`);
      shown++;
    }
    for (let i = shown; i < all; i++) { const el = this.els[i]; if (!el.classList.contains('hidden')) el.classList.add('hidden'); }
  }
  hide() { for (const el of this.els) el.classList.add('hidden'); for (const b of this.box) b.on = false; }
}
