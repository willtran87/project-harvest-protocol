// @ts-check
// Labels on the ground marks (guide-fix): a persistent ring that carries a label (game/marks.js MARK_LABEL, set by whoever lays
// the beacon) says what it is when the player comes within MARK_NEAR metres of its edge, in the layer's voice and the ring's own
// colour, outlined so it reads on the cream floor. A few pooled elements; nothing is built during play beyond the first mount.
import * as THREE from 'three';
import { tx } from '../core/theme.js';
import { MARK_NEAR } from '../game/marks.js';

const MAX = 3, _v = new THREE.Vector3(), _s = { x: 0, y: 0 };

export class MarkLabels {
  constructor() { /** @type {HTMLElement[]} */ this.els = []; /** @type {any[]} */ this.pick = []; }
  /** @param {HTMLElement} hud */
  mount(hud) {
    this.els = [];
    for (let i = 0; i < MAX; i++) { const d = document.createElement('div'); d.className = 'mklab hidden'; hud.appendChild(d); this.els.push(d); }
  }
  /** @param {any} game @param {any} px */
  update(game, px) {
    const p = game && game.player, L = game && game.level, pick = this.pick; pick.length = 0;
    if (p && L && L.beacons && game.state === 'play') {
      for (const bc of L.beacons) {
        if (!bc.live || !bc.label || !bc.grp.visible) continue;
        const d = Math.hypot(bc.x - p.x, bc.z - p.z) - (bc.r || 0); if (d > MARK_NEAR) continue;
        bc._lbD = d; pick.push(bc);
      }
      // other labelled things (pickups, items.js): game.markLabels = [{ x, z, r, label: [market, war], css: '#rrggbb', live }]
      for (const m of game.markLabels || []) { if (m.live === false) continue; const d = Math.hypot(m.x - p.x, m.z - p.z) - (m.r || 0); if (d > MARK_NEAR) continue; m._lbD = d; pick.push(m); }
      if (pick.length > 1) pick.sort((a, b) => a._lbD - b._lbD);
    }
    for (let i = 0; i < this.els.length; i++) {
      const el = this.els[i], bc = pick[i];
      if (!bc) { if (!el.classList.contains('hidden')) el.classList.add('hidden'); continue; }
      const t = tx(bc.label); if (el.textContent !== t) el.textContent = t;
      const c = bc.css || '#' + bc.ring.material.color.getHexString(); if (el.dataset.c !== c) { el.dataset.c = c; el.style.color = c; }
      _v.set(bc.x, bc.y ?? 2.4, bc.z); px.worldToScreen(_v, _s);
      el.classList.remove('hidden'); el.style.transform = `translate(${Math.round(_s.x)}px, ${Math.round(_s.y)}px) translate(-50%, -100%)`;
    }
  }
  hide() { for (const el of this.els) el.classList.add('hidden'); }
}
