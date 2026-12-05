// @ts-check
// The squad marker: one small chip over a formation the player is fighting — what it is, who is still standing, and whether
// its leader is. Built from tactics' squad list (cmb-squads: tactics.squads() -> [{ id, tpl, name: [market, war], alive,
// n0, leader, members, asleep }]); with no such list it falls back to the plain squads tactics keeps (members, leader). At most two chips, only for squads near the player and on screen; text is refreshed on a timer and the
// chip is moved each frame. Plain boxes: no shadows, filters or animations, so nothing new for the HUD warm-up.
import { Theme, tx } from '../core/theme.js';
import { guardUp } from '../game/armour.js';
import { liftClear, setBox } from './tagboxes.js';
import { setTransform, unhide } from './domwrite.js';

export const SQM = { max: 2, near: 30, every: 0.2, min: 3 }; // chips at once; reach from the player; seconds between refreshes; smallest squad worth a chip
const SHAPE = { wall: 'wall', line: 'line', hunters: 'hunt', pack: 'pack', nest: 'nest', battery: 'batt', cell: 'cell' }; // template -> icon drawn in css (hud.css .sqm i.*); anything else is the plain diamond

export class SquadMark {
  constructor(hudx) { this.hx = hudx; this.els = []; this.T = 0; this.shown = []; }
  mount(hud) {
    this.els.length = 0; this.shown.length = 0; this.T = 0;
    for (let i = 0; i < SQM.max; i++) { const d = document.createElement('div'); d.className = 'sqm hidden'; d.innerHTML = '<i></i><b></b><span class="pp"></span><em></em>'; hud.append(d); this.els.push({ d, ic: d.firstChild, nm: d.children[1], pp: d.children[2], ld: d.children[3], key: '' }); }
  }
  // the squads worth a chip, nearest first: [{ name, shape, alive, total, leader, guard, x, z, top }]
  _list(game) {
    const T = game.tactics, p = game.player, out = [];
    if (!T) return out;
    let info = null;
    if (typeof T.squads === 'function') { try { info = T.squads(); } catch (e) { info = null; } } // rows are reused by tactics: read here, nothing kept
    if (info) {
      for (const s of info) {
        if (!s || !(s.alive > 0) || s.asleep || (s.n0 || 0) < SQM.min) continue;
        let x = 0, z = 0, n = 0; for (const m of s.members) if (m.alive && !m.untargetable) { x += m.x; z += m.z; n++; }
        if (!n) continue; x /= n; z /= n; const d = Math.hypot(x - p.x, z - p.z); if (d > SQM.near) continue;
        const L = s.leader && s.leader.alive ? s.leader : null;
        out.push({ name: s.name ? tx(s.name) : '', shape: SHAPE[s.tpl] || '', alive: s.alive, total: Math.max(s.n0 || 0, s.alive), leader: L, guard: !!(L && guardUp(L)), x, z, d });
      }
    } else {
      for (const sq of T.all || []) {
        const M = sq.members; if (!M || (sq.n0 || M.length) < SQM.min) continue;
        let n = 0, x = 0, z = 0; for (const m of M) if (m.alive && !(m.post && m.post.asleep) && !m.untargetable) { n++; x += m.x; z += m.z; }
        if (!n) continue; x /= n; z /= n; const d = Math.hypot(x - p.x, z - p.z); if (d > SQM.near) continue;
        const L = sq.leader && sq.leader.alive ? sq.leader : null;
        out.push({ name: '', shape: '', alive: n, total: Math.max(sq.n0 || 0, n), leader: L, guard: !!(L && guardUp(L)), x, z, d });
      }
    }
    out.sort((a, b) => a.d - b.d); if (out.length > SQM.max) out.length = SQM.max;
    return out;
  }
  update(game, dt) {
    const ui = this.hx.ui, V3 = ui._tmpV, S3 = ui._tmpS; if (!V3 || !this.els.length) return;
    if ((this.T -= dt) <= 0) { this.T = SQM.every; this.shown = game.state === 'play' ? this._list(game) : []; }
    for (let i = 0; i < this.els.length; i++) {
      const E = this.els[i], s = this.shown[i], B = this.hx.sqB ? this.hx.sqB[i] : null; if (B) B.on = false;
      if (!s) { if (!E.d.classList.contains('hidden')) E.d.classList.add('hidden'); continue; }
      V3.set(s.x, 6.4, s.z); this.hx.app.px.worldToScreen(V3, S3);
      if (!(S3.x > 60 && S3.x < window.innerWidth - 60 && S3.y > 96 && S3.y < window.innerHeight - 150)) { if (!E.d.classList.contains('hidden')) E.d.classList.add('hidden'); continue; }
      const key = s.name + '|' + s.shape + '|' + s.alive + '/' + s.total + '|' + (s.leader ? (s.guard ? 2 : 1) : 0) + '|' + Theme.idx;
      if (key !== E.key) {
        E.key = key; E.ic.className = s.shape || 'any'; E.nm.textContent = s.name;
        const tot = Math.min(8, s.total), al = Math.min(tot, s.alive); let h = ''; for (let k = 0; k < tot; k++) h += k < al ? '<u class="on"></u>' : '<u></u>'; E.pp.innerHTML = h + (s.total > 8 ? '<s>+' + (s.total - 8) + '</s>' : '');
        E.ld.className = s.leader ? (s.guard ? 'ld gd' : 'ld') : 'ld off'; E.ld.textContent = s.leader ? tx(['Flag', 'LEAD']) : tx(['No flag', 'NO LEAD']);
      }
      if (B) { const w = s.name.length * 8 + Math.min(8, s.total) * 8 + 96; S3.y -= liftClear(S3.x, S3.y, w, 24, this.hx.fixed, 2); if (i) S3.y -= liftClear(S3.x, S3.y, w, 24, this.hx.sqB, i); setBox(B, S3.x, S3.y, w, 24); } /* above the status tag, a nameplate and the other chip, never across them (tagboxes.js) */
      unhide(E.d); setTransform(E.d, `translate(${Math.round(S3.x)}px, ${Math.round(S3.y)}px) translate(-50%, -100%)`);
    }
  }
}
