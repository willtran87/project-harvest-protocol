// @ts-check
// The boss bar's second storey (bosskit.js drives it; ui.js still owns the name and the hull fill of #h-boss).
//   on the hull bar     a notch at every phase line
//   under it            the stagger meter: fills as the boss is hurt in its openings, flashes and reads DOWN when full
//   a row of chips      the phase it is in, each breakable part (struck through once broken), a ward, the enrage clock
//   the call            the attack it is winding up: its shape and its name, for as long as the wind-up lasts
//   #bk-hit             "why I got hit": the attack's shape and name, what it cost, and its answer, when one connects
// Everything is made once when the HUD is built (ui.js showHud -> mount), so the HUD warm-up (core/warmcss.js) has drawn
// every state of it before play; during play only text, widths and classes change, ten times a second.
import './bossbar.css';
import { Theme } from '../core/theme.js';

const L = (a, b) => (Theme.idx === 1 ? b : a);
// the mark's shape as a small picture: lane, circle, cone, ring
const GLYPH = {
  l: '<svg viewBox="0 0 16 16"><rect x="6" y="1" width="4" height="14"/></svg>',
  c: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/></svg>',
  k: '<svg viewBox="0 0 16 16"><path d="M8 15 L1.5 3.5 A7.5 7.5 0 0 1 14.5 3.5 Z"/></svg>',
  ring: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="none" stroke-width="3"/></svg>',
};
// All four are in the page from the moment the HUD is built and only shown or hidden afterwards (`data-shape` on .bk-g): a
// shape first drawn mid-fight cost a frame of over 100 ms (measured on the cone, whose path nothing had rasterised before).
// With no data-shape set, as in the HUD warm-up's copy, all four show, so the warm-up draws each once.
const GALL = Object.keys(GLYPH).map((k) => `<i class="g-${k}">${GLYPH[k]}</i>`).join('');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

const ONE_ROW = 6;
export const bossHud = {
  el: /** @type {any} */ (null), K: /** @type {any} */ (null), callName: /** @type {string | null} */ (null), sig: '', hitT: 0, liveT: 0,
  // ui.js showHud: build the nodes inside the fresh HUD (hidden until a boss on the kit is up)
  mount(hud) {
    if (typeof document === 'undefined' || !hud) return;
    const panel = hud.querySelector('#h-boss'); if (!panel || panel.querySelector('.bk')) return;
    const meter = panel.querySelector('.meter');
    const ticks = document.createElement('span'); ticks.className = 'bk-ticks'; meter.appendChild(ticks);
    const bk = document.createElement('div'); bk.className = 'bk hidden';
    bk.innerHTML = `<div class="bk-stag"><span class="bk-lab"></span><div class="bk-m"><i></i></div></div><div class="bk-row"><span class="bk-chip bk-ph"></span><span class="bk-parts"></span><span class="bk-chip bk-ward hidden"></span><span class="bk-chip bk-rage hidden"></span></div><div class="bk-call"><span class="bk-g">${GALL}</span><span class="bk-n">Aa</span></div>`;
    panel.appendChild(bk);
    const hit = document.createElement('div'); hit.id = 'bk-hit'; hit.className = 'panel'; hit.innerHTML = `<div class="bk-h1"><span class="bk-g">${GALL}</span><span class="bk-n">Aa</span><span class="bk-p"></span></div><div class="bk-h2">Aa</div>`;
    hud.appendChild(hit);
    const q = (s) => bk.querySelector(s);
    this.el = { panel, ticks, bk, stag: q('.bk-stag'), lab: q('.bk-lab'), fill: q('.bk-m i'), ph: q('.bk-ph'), parts: q('.bk-parts'), ward: q('.bk-ward'), rage: q('.bk-rage'), call: q('.bk-call'), cg: q('.bk-call .bk-g'), cn: q('.bk-call .bk-n'), hit, hg: hit.querySelector('.bk-g'), hn: hit.querySelector('.bk-n'), hp: hit.querySelector('.bk-p'), h2: hit.querySelector('.bk-h2') };
    this.K = null; this.sig = '';
  },
  ok() { return !!(this.el && this.el.panel.isConnected); },
  // ten times a second while a battle with a kit boss runs
  update(g, G) {
    if (!this.ok()) return;
    const E = this.el, K = G.boss && G.boss.b.alive && g.boss === G.boss.b ? G.boss : null;
    E.bk.classList.toggle('hidden', !K);
    if (this.hitT > 0 && (this.hitT -= 0.1) <= 0) E.hit.classList.remove('on');
    if (!K) { if (this.K) { this.K = null; E.ticks.innerHTML = ''; } return; }
    if (this.K !== K) { // a new boss: its phase lines and its parts are laid out once
      this.K = K; this.sig = ''; this.liveT = 0; E.bk.classList.remove('one');
      E.ticks.innerHTML = K.def.phases.slice(1).map((p) => `<i style="left:${(p.at * 100).toFixed(1)}%"></i>`).join('');
      E.parts.innerHTML = K.parts.map((p) => `<span class="bk-chip bk-part" data-p="${esc(p.id)}"><b></b>${esc(p.name[Theme.idx === 1 ? 1 : 0])}</span>`).join('');
    }
    // once the fight is on (ONE_ROW seconds after the bar came up) the chips fold into one row: each part a pip with its bar,
    // named only while it is being struck (bossbar.css .bk.one), so the top of the screen is one storey lower
    if (this.liveT < ONE_ROW && (this.liveT += 0.1) >= ONE_ROW) E.bk.classList.add('one');
    const down = K.down > 0, lock = !down && K.lockT > 0, f = down ? K.down / (K.down0 || 4.5) : Math.min(1, K.stag / K.need);
    E.fill.style.width = (Math.min(1, f) * 100).toFixed(1) + '%';
    E.stag.classList.toggle('down', down); E.stag.classList.toggle('lock', lock);
    const n = K.def.phases.length, P = K.def.phases[K.phase], pn = P && P.name ? String(P.name[Theme.idx === 1 ? 1 : 0]).split(' // ').pop() : '';
    const sig = [K.phase, down ? 1 : 0, lock ? 1 : 0, K.wards.length, K.enraged, K.parts.map((p) => (p.alive ? 1 : 0)).join('')].join('|');
    if (sig !== this.sig) {
      this.sig = sig;
      E.lab.textContent = down ? L('Dithering!', 'DOWN') : lock ? L('Steadied', 'RECOVERED') : L('Fluster', 'STAGGER');
      E.ph.textContent = L(`Helping ${K.phase + 1} of ${n}`, `PHASE ${K.phase + 1}/${n}`) + (pn && Theme.idx === 1 ? ' // ' + pn : '');
      for (const c of E.parts.children) { const p = K.parts.find((q) => q.id === c.dataset.p); c.classList.toggle('gone', !!p && !p.alive); }
      E.ward.classList.toggle('hidden', !K.wards.length); E.ward.textContent = L('Looked after', 'WARDED');
    }
    for (const c of E.parts.children) { const p = K.parts.find((q) => q.id === c.dataset.p); if (p) { c.firstChild.style.width = (p.alive ? Math.max(0, p.hp / p.max) * 100 : 0).toFixed(0) + '%'; c.classList.toggle('hot', p.flashT > 0); } }
    // enrage: the clock shows for its last stretch, then stays lit
    const left = K.enrageIn, show = K.enraged > 0 || (left !== undefined && left < 30);
    E.rage.classList.toggle('hidden', !show); E.rage.classList.toggle('on', K.enraged > 0);
    if (show) E.rage.textContent = K.enraged > 0 ? L('Out of patience!', 'ENRAGED') : L('Patience ', 'ENRAGE ') + clock(Math.max(0, left));
    // the call
    const C = K.call && K.state === 'wind' ? K.call : null;
    E.call.classList.toggle('on', !!C);
    if (C && this.callName !== C.name) { this.callName = C.name; E.cg.dataset.shape = GLYPH[C.shape] ? C.shape : 'c'; E.cn.textContent = C.name; E.call.dataset.tier = C.tier; } else if (!C) this.callName = null;
  },
  // an attack connected with the player
  hit(g, o) {
    if (!this.ok()) return;
    const E = this.el;
    E.hg.dataset.shape = GLYPH[o.shape] ? o.shape : 'c'; E.hn.textContent = o.name; E.hp.textContent = o.pct > 0 ? L('', '-' + o.pct + '%') : ''; E.h2.textContent = o.tip || '';
    E.hit.classList.remove('on'); void E.hit.offsetWidth; E.hit.classList.add('on'); this.hitT = 2.4;
  },
  // 'down' | 'part' | 'phase': a beat on the bar
  flash(g, kind) {
    if (!this.ok()) return;
    const n = this.el.bk; n.classList.remove('f-down', 'f-part', 'f-phase'); void n.offsetWidth; n.classList.add('f-' + kind); this.sig = '';
  },
};
