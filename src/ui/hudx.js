// @ts-check
// The in-battle display's second half: everything that keeps the screen readable when a lot is happening.
//   banners queue instead of stacking, floating numbers merge, the interact prompt has a fixed home, low health is loud,
//   first-steps prompts are scoped and time out, newcomers come with a tip and a marker, and the pause menu holds a field guide.
// ui.js owns the bars and the map; this module is called from a handful of hooks there.
import './hud.css';
import { report } from '../core/report.js';
import { Theme, tx } from '../core/theme.js';
import { tele } from '../game/telegraph.js';
import { ENEMY_DEFS } from '../data/enemy-defs.js';
import { PAD_DEFAULTS, PAD_NAMES } from '../core/input.js';
import { BIND_ACTIONS, DEFAULT_BINDS } from '../core/save.js';
import { GUIDE, GUIDE_MODS, GUIDE_ARMOUR, GUIDE_MARKS, GUIDE_ITEMS, MOMENTS, CAPTIONS, TIPS } from './guide-data.js';
import { inkCss, NEUTRAL_INK } from '../game/marks.js';
import { TOP_BY } from '../data/toppings.js';
import { SquadMark } from './squadmark.js';
import { MarkLabels } from './marklabels.js';
import { tagBox, setBox, liftClear, floatSize, slotFloat } from './tagboxes.js';
import { TURN, mayBanner, wingAsk, wingTick, wingYield, tipHeld } from './talkturn.js';
import { setTransform, unhide } from './domwrite.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const L = (a, b) => (Theme.idx ? b : a);
const NUM = /^[-+]?\d+(\.\d+)?!?$/;
const keyName = (c) => ({ Space: 'Space', ShiftLeft: 'L Shift', ControlLeft: 'L Ctrl', Mouse0: 'LMB', Mouse2: 'RMB', Escape: 'Esc' }[c] || String(c || '?').replace(/^Key|^Digit/, ''));
// banners (guide-fix): objCut / objCutObj = how long the line on screen may stay once an objective line arrives (shown time counted),
// repeatGap = the same line is not shown again within this many seconds, fluffGap = at most one 'fluff' line per this many seconds
export const HUDX = { bannerGap: 0.25, bannerMax: 5, objCut: 0.6, objCutObj: 1.2, objGap: 0.1, repeatGap: 60, fluffGap: 8, floatCap: 16, mergeR: 1.7, lowHp: 0.25, promptT: 14, momentT: 8, momentGap: 14, basicsUntil: 2 };
let DEF_ID = null;
const idOf = (e) => { if (!DEF_ID) { DEF_ID = new Map(); for (const k in ENEMY_DEFS) DEF_ID.set(ENEMY_DEFS[k], k); } return (e && e.def && DEF_ID.get(e.def)) || (e && e.type) || ''; };

// Captions for sound cues. The audio module (or anything else) calls captions.show('alarm').
export const captions = {
  on: false, el: /** @type {HTMLElement | null} */ (null), last: /** @type {Record<string, number>} */ ({}), live: /** @type {any[]} */ ([]),
  show(key, text) {
    if (!this.on || !this.el) return;
    const now = performance.now(); if (now - (this.last[key] || 0) < 1400) return; this.last[key] = now;
    const t = text || (CAPTIONS[key] ? tx(CAPTIONS[key]) : null); if (!t) return;
    const d = document.createElement('span'); d.textContent = '[ ' + t + ' ]'; this.el.append(d);
    while (this.el.children.length > 3 && this.el.firstChild) this.el.firstChild.remove();
    setTimeout(() => d.remove(), 2200);
  },
};

// Extra settings rows for the settings panel (ui.js splices this in above the key bindings).
export function hudSettingsHtml(st, ui) {
  const ti = Theme.idx, sel = (k, opts) => `<select data-set="${k}">${opts.map(([v, n]) => `<option value="${v}" ${(st[k] ?? 0) == v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  const pb = { ...PAD_DEFAULTS, ...(st.padBinds || {}) };
  const pads = /** @type {[string, string, string[]][]} */ (BIND_ACTIONS).filter(([a]) => a in PAD_DEFAULTS).map(([a, , lab]) => `<label>${esc(lab[ti])}</label><button class="btn alt small bind ${ui.padRebind === a ? 'wait' : ''}" data-a="padrebind" data-v="${a}">${ui.padRebind === a ? 'Press a button…' : esc(PAD_NAMES[pb[a]] || '?')}</button>`).join('');
  return `<div class="sethead">Reading the screen</div>
      <label>Colours</label>${sel('cb', [[0, 'Standard'], [1, 'Colour-blind safe']])}
      <label>${ti ? 'Fringing and scanlines' : 'Screen fuzz'}</label>${sel('fringe', [[1, 'On'], [0, 'Off']])}
      <label>Sound captions</label>${sel('captions', [[0, 'Off'], [1, 'On']])}
      <label>${ti ? 'Minimap' : 'Little map'}</label>${sel('bigMap', [[0, 'Normal'], [1, 'Large']])}
      <div class="sethead">Hands</div>
      <label>Dash</label>${sel('toggleDash', [[0, 'Hold'], [1, 'Press to toggle']])}
      <label>${ti ? 'Weapons' : 'Utensils'}</label>${sel('toggleFire', [[0, 'Hold'], [1, 'Press to toggle']])}
      <label>${ti ? 'Auto-fire' : 'Serve by itself'}</label>${sel('autoFire', [[0, 'Off'], [1, 'When something is in reach']])}
      <div class="sethead">Controller</div>
      <label>Aim assist</label>${sel('assist', [[1, 'On'], [0, 'Off']])}
      <label>Rumble</label>${sel('rumble', [[1, 'On'], [0.5, 'Light'], [0, 'Off']])}
      <label>Stick dead zone</label>${sel('padDz', [[0.12, 'Small'], [0.22, 'Normal'], [0.34, 'Large']])}
      <label>Aim reach</label>${sel('padSens', [[0.75, 'Short'], [1, 'Normal'], [1.3, 'Long']])}
      <label>Aim up and down</label>${sel('padInvert', [[0, 'Normal'], [1, 'Inverted']])}
      <label>Sticks</label>${sel('padSwap', [[0, 'Left moves, right aims'], [1, 'Right moves, left aims']])}
      <div class="bindhead">Controller buttons <button class="btn alt small" data-a="padreset">Reset</button></div>
      ${pads}`;
}

export class HudX {
  constructor(ui) {
    this.ui = ui; this.app = ui.app;
    this.q = []; this.cur = null; this.curT = 0; this.gapT = 0;
    this.padGlyph = false; this.t = 0; this.pT = 0; this.pText = ''; this.lowT = 0; this.metT = 0; this.hpPrev = 0; this.wardK = -1;
    this.tut = /** @type {any} */ (null); this.mark = /** @type {any} */ (null);
    this.vig = /** @type {HTMLElement | null} */ (null); this.cap = /** @type {HTMLElement | null} */ (null); this.markEl = /** @type {HTMLElement | null} */ (null);
    this.statEl = /** @type {HTMLElement | null} */ (null); this.ventEl = /** @type {HTMLElement | null} */ (null); this.useEl = /** @type {HTMLElement | null} */ (null);
    this.wardEl = /** @type {HTMLElement | null} */ (null); this.tri = /** @type {Element | null} */ (null);
    this.app.input.onDevice = () => { this.devDirty = true; };
    // tags worn in the world keep clear of each other (ui/tagboxes.js): the status tag, the newcomer's nameplate, two squad chips
    this.stB = tagBox(); this.stR = tagBox(); this.mkB = tagBox(); this.sqB = [tagBox(), tagBox()];
    /** @type {(import('./tagboxes.js').TagBox | null)[]} what a new float steps over */ this.fixed = [this.stB, this.mkB];
    /** @type {any[]} Line 22 lines waiting their turn (ui/talkturn.js) */ this.wingQ = []; this.wingCur = /** @type {any} */ (null);
    this.holdUntil = -1e9; /* when a tip's hold on the banner strip ends (ui/talkturn.js) */
    this.bnBox = /** @type {DOMRect | null} */ (null); this.wgBox = /** @type {DOMRect | null} */ (null);
  }
  // Line 22's card takes its turn with the banner strip and the tip panel (ui/talkturn.js)
  wing(key, text) { wingAsk(this, key, text); }
  get st() { return this.app.save.settings; }
  pad() { return this.app.input.lastDev === 'pad'; }
  // the glyph for an action on whichever device was touched last
  key(action) {
    const isPad = this.pad();
    if (!this._keyMap || this._keyPad !== isPad) {
      const st = this.st;
      this._keyPad = isPad;
      /** @type {Record<string, string>} */
      const m = {};
      if (isPad) {
        const t = { ...PAD_DEFAULTS, ...(st.padBinds || {}) };
        for (const k of Object.keys(t)) m[k] = PAD_NAMES[t[k]] || '?';
        m.move = 'L stick';
        m.aim = 'R stick';
      } else {
        const b = { ...DEFAULT_BINDS, ...(st.binds || {}) };
        for (const k of Object.keys(b)) m[k] = keyName(b[k]);
        m.move = keyName(b.up) + keyName(b.left) + keyName(b.down) + keyName(b.right);
        m.aim = 'Mouse';
      }
      this._keyMap = m;
    }
    return this._keyMap[action] || '?';
  }
  applySettings() {
    this._keyMap = null;
    const st = this.st, inp = this.app.input;
    inp.setPad({ binds: st.padBinds, dz: st.padDz, sens: st.padSens, invert: st.padInvert, swap: st.padSwap, rumble: st.rumble });
    inp.setToggles(st.toggleDash, st.toggleFire);
    captions.on = !!st.captions;
    document.body.classList.toggle('cb', !!st.cb); document.body.classList.toggle('bigmap', !!st.bigMap);
    const px = this.app.px; if (px) { px.noFringe = st.fringe === 0; if (px.finalMat && px._look) { px.finalMat.uniforms.scan.value = px.noFringe ? 0 : (px._look.scan ?? 0); px.finalMat.uniforms.aber.value = px.noFringe ? 0 : (px._look.aber ?? 0); } }
    this.devDirty = true;
  }

  // ---- banners: one at a time, in a strip under the objective panel ----
  // tag: 'obj:<key>' an objective line: it goes ahead of everything queued, is never dropped, cuts the line on screen short, and
  //        a newer line with the same key replaces a stale one; 'win' the win line: the queue is cleared and it shows at once;
  //      'fluff' colour (Tabs remarks, pick-ups): one per HUDX.fluffGap s, and no Tabs remark in a boss fight or a finale;
  //      'safe' a warning tied to danger on screen (a boss's attack) or a first-meeting hint: never throttled or dropped.
  //      Anything but 'obj', 'win' and 'safe' is not shown again within HUDX.repeatGap s of the last time.
  banner(text, kind = 'info', dur = 2, tag = '') {
    text = String(text); tag = tag || ''; this.why = '';
    const obj = tag.startsWith('obj'), t = this.t, said = this.said || (this.said = new Map());
    if (tag === 'win') { // (a boss's last line with under a second left may finish: the win line is next, nothing in between)
      this.q.length = 0; this.q.push({ text, kind, dur, tag, keep: true });
      if (this.cur && this.cur.kind === 'good' && this.curT <= 1) { this.gapT = 0; return; }
      if (this.cur) { this.cur.d.remove(); this.cur = null; } this.gapT = 0; this._nextBanner(); return;
    }
    if (obj) {
      const old = this.q.findIndex((x) => x.tag === tag);
      if (old >= 0) this.q.splice(old, 1); // the stale line of the same kind goes
      else if ((this.cur && this.cur.text === text) || this.q.some((x) => x.text === text)) return;
      if (this.cur && this.cur.tag === tag && this.cur.text !== text) this.curT = 0;
      const b = { text, kind, dur, tag }, i = this.q.findIndex((x) => !(x.tag || '').startsWith('obj'));
      if (i < 0) this.q.push(b); else this.q.splice(i, 0, b);
      if (this.cur && this.cur.tag !== 'win') {
        const c = this.cur, own = (c.tag || '').startsWith('obj'), shown = t - (c.at || 0), left = Math.max(0.05, (own ? HUDX.objCutObj : HUDX.objCut) - shown);
        if (left < this.curT && !own && (c.keep || c.tag === 'safe') && !c.back && this.curT - left > 1) { const j = this.q.indexOf(b) + 1; this.q.splice(j, 0, { text: c.text, kind: c.kind, dur: Math.max(1.5, this.curT), tag: c.tag, keep: c.keep, back: true }); } // an introduction or a hint cut short comes back right after
        this.curT = Math.min(this.curT, left);
      }
      if (!this.cur) { this.gapT = Math.min(this.gapT, HUDX.objGap); if (this.gapT <= 0) this._nextBanner(); }
      return;
    }
    if ((this.cur && this.cur.text === text) || this.q.some((b) => b.text === text)) return;
    if (tag !== 'safe' && said.has(text) && t - said.get(text) < HUDX.repeatGap) { this.why = 'repeat'; return; }
    if (tag === 'fluff') {
      const g = this.game, quiet = !!(g && g.bannerQuiet && g.bannerQuiet());
      if (quiet && /^(Tabs|T\.A\.B\.S)/.test(text)) { this.why = 'quiet'; return; }
      if (t - (this.fluffAt ?? -1e9) < HUDX.fluffGap || this.q.some((x) => x.tag === 'fluff')) { this.why = 'fluff'; return; }
      this.fluffAt = t;
    }
    const b = { text, kind, dur, tag };
    if (kind === 'warn' || kind === 'bad') { const i = this.q.findIndex((x) => !(x.tag || '').startsWith('obj') && x.kind !== 'warn' && x.kind !== 'bad'); if (i < 0) this.q.push(b); else this.q.splice(i, 0, b); } else this.q.push(b);
    while (this.q.length > HUDX.bannerMax) { // (fluff goes first, then small news; an objective line or an introduction never)
      const can = (x) => !x.keep && !(x.tag || '').startsWith('obj') && x.tag !== 'win' && x.tag !== 'safe';
      let i = this.q.findIndex((x) => can(x) && x.tag === 'fluff'); if (i < 0) i = this.q.findIndex((x) => can(x) && x.kind === 'info'); if (i < 0) i = this.q.findIndex(can);
      if (i < 0) break; if (this.q[i] === b) this.why = 'drop'; this.q.splice(i, 1);
    }
    if (!this.cur && this.gapT <= 0 && mayBanner(this)) this._nextBanner();
  }
  // the mission is won (outro.js): what was queued is old news, and a warning on screen goes now; a 'good' line (a boss's last words) may finish
  clearBanners() { this.q.length = 0; if (this.cur && this.cur.kind !== 'good') { this.cur.d.remove(); this.cur = null; this.gapT = 0; } }
  _nextBanner() {
    const b = this.q.shift(); if (!b) return;
    wingYield(this);
    const ui = this.ui, d = document.createElement('div'); d.className = 'panel bn ' + b.kind; d.textContent = b.text;
    if (!Theme.idx && /^Tabs\b/.test(b.text)) this.app.audio.play('tabs', { mood: b.kind === 'warn' ? 'concerned' : 'warm', vol: 0.6 });
    ui.bannerEl.innerHTML = ''; ui.bannerEl.append(d);
    if (this.said) this.said.set(b.text, this.t); else this.said = new Map([[b.text, this.t]]);
    const firm = b.keep || (b.tag || '').startsWith('obj');
    this.cur = { ...b, d, at: this.t }; this.curT = firm ? b.dur : Math.max(1.1, b.dur * (this.q.length > 1 ? 0.6 : this.q.length ? 0.8 : 1)); // (an introduction or an objective line is never hurried along by what is queued behind it)
  }
  _bannerTick(dt) {
    if (this.cur) { this.curT -= dt; if (this.curT <= 0) { const d = this.cur.d; d.classList.add('out'); setTimeout(() => d.remove(), 320); this.cur = null; this.gapT = this.q.length && (this.q[0].tag || '').startsWith('obj') ? HUDX.objGap : HUDX.bannerGap; } }
    else if (this.gapT > 0) { this.gapT -= dt; if (this.gapT <= 0 && mayBanner(this)) this._nextBanner(); }
    else if (this.q.length && mayBanner(this)) this._nextBanner();
    wingTick(this);
  }

  // ---- floating text: merge repeats, cap the count, and take [G] prompts off the play area ----
  // returns true when the text was dealt with here and ui.js should not spawn a float
  float(x, y, z, text, cls) {
    text = String(text);
    const g = /^\[G\]\s*(.*)$/.exec(text);
    if (g) { this.prompt(g[1], 2.9); return true; }
    const pool = this.ui.ftPool, num = NUM.test(text);
    let live = 0;
    for (const f of pool) {
      if (f.life <= 0) continue; live++;
      if (f.cls !== cls || f.life < f.T * 0.25) continue;
      const d = Math.abs(f.x - x) + Math.abs(f.z - z);
      if (num && f.num && d < HUDX.mergeR) { f.sum += parseFloat(text); f.x = (f.x + x) / 2; f.z = (f.z + z) / 2; f.life = f.T; f.d.textContent = (f.sum < 0 ? '' : '') + Math.round(f.sum) + (/!$/.test(text) ? '!' : ''); f.d.classList.add('merged'); this._slot(f, f.d.textContent + '0', String(cls)); return true; } // (it starts its climb again from the bottom: a new row, and a little wider for the larger face)
      if (!num && !f.num && f.txt === text && d < 9) { f.n++; f.life = Math.max(f.life, f.T * 0.6); return true; } // the same word again nearby: the one already showing stays up a little longer
      if (!num && !f.num && d < 2.2 && f.life > f.T * 0.5) return true; // a different word on the very same spot would only overprint it
    }
    if (live >= HUDX.floatCap && num) return true; // a full screen drops the smallest news first
    return false;
  }
  noteFloat(f, text, cls) {
    f.txt = String(text); f.cls = cls; f.n = 1; f.num = NUM.test(f.txt); f.sum = f.num ? parseFloat(f.txt) : 0; f.d.classList.remove('merged');
    // words that would land on your own frame are set to one side of it, alternating, so the frame stays visible
    const p = this.game && this.game.player; if (p && !f.num && Math.abs(f.x - p.x) + Math.abs(f.z - p.z) < 1.6) { this.side = -(this.side || 1); f.x += this.side * 2.4; f.y += 0.8; }
    // and whatever it would print over (another float, the status tag, a nameplate, a ground label), it takes the row above
    this._slot(f, f.txt, String(cls));
  }
  // a float's row: where it starts on screen, clear of the other floats and of the tags it would climb through (ui/tagboxes.js)
  _slot(f, text, cls) {
    const V3 = this.ui._tmpV, S3 = this.ui._tmpS, px = this.app.px; f.lift = 0; f.hw = undefined;
    if (V3 && px && this.game) { V3.set(f.x, f.y + 1.6, f.z); px.worldToScreen(V3, S3); const top = S3.y; V3.set(f.x, f.y, f.z); px.worldToScreen(V3, S3); floatSize(f, text, cls); slotFloat(f, S3.x, S3.y, this.ui.ftPool, this.fixed, Math.max(0, S3.y - top)); }
  }

  // ---- the interact prompt: one fixed slot beside the ability bar ----
  prompt(text, secs = 2.9) { this.pText = text; this.pT = secs; }

  // ---- battle start / end ----
  show(game) {
    const ui = this.ui, hud = ui.hudEl, ti = Theme.idx;
    this.game = game; this.t = 0; this.pT = 0; this.pText = ''; this.lowT = 0; this.q.length = 0; this.cur = null; this.gapT = 0; this.said = new Map(); this.fluffAt = -1e9;
    this.tut = { id: null, t: 0, hold: 0, moved: 0, lx: game.player.x, lz: game.player.z, doneT: 0, wait: 2.5, gap: 0, pollT: 0, tele: null, teleN: 0 };
    this.mark = null; this.metT = 0; this.hpPrev = game.player.hp;
    this.app.save.met = this.app.save.met || {};
    const add = (/** @type {string} */ html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); const n = /** @type {HTMLElement} */ (t.content.firstChild); hud.append(n); return n; };
    this.vig = add('<div class="lowvig"></div>');
    this.cap = add('<div class="capstrip"></div>'); captions.el = this.cap;
    this.markEl = add('<div class="newmark hidden"><i></i><span></span></div>');
    if (!this.sqm) this.sqm = new SquadMark(this); this.sqm.mount(hud);
    this.holdUntil = -1e9;
    this.stB.on = this.stR.on = this.mkB.on = this.sqB[0].on = this.sqB[1].on = false; this.wingQ.length = 0; this.wingCur = null; this.bnBox = this.wgBox = null;
    if (!this.mkl) this.mkl = new MarkLabels(); this.mkl.mount(hud, [this.stB, this.mkB, this.sqB[0], this.sqB[1]]); this.fixed = [this.stB, this.mkB, this.stR, ...this.mkl.box]; // what a ring on the ground is, when you are near it (marklabels.js) // the squad marker: what a formation is, who is left, whether its leader stands (squadmark.js)
    this.statEl = add('<div class="pstat hidden"></div>'); // what is wrong with your frame right now, worn on the frame itself
    const arms = hud.querySelector('.arms');
    if (arms) {
      const mk = (id, act, nm) => { const d = document.createElement('div'); d.className = 'panel wslot small xs'; d.id = id; d.innerHTML = `<div class="key"><span data-act="${act}"></span><span class="cdn"></span></div><div class="nm">${esc(nm)}</div><div class="meter"><i></i></div>`; return d; };
      this.ventEl = mk('h-vent', 'vent', L('Cool off', 'Vent')); this.useEl = mk('h-use', 'interact', L('Use', 'Use'));
      arms.append(this.ventEl, this.useEl);
    }
    this.tri = hud.querySelector('.vitals');
    // the shield layer (defence types, game/defencefx.js): a thin strip under the health bar, only on a build that has one
    this.wardEl = null; this.wardK = -1;
    { const row = hud.querySelector('#h-hp'); if (row && game.player.wardMax > 0) { const d = document.createElement('div'); d.className = 'wardbar'; d.innerHTML = '<i></i>'; d.title = L('Glaze: soaks up knocks, sets again after a quiet moment', 'Shield layer: absorbs, refills after a few seconds unhit'); row.append(d); this.wardEl = d; } }
    this.devDirty = true; this.applySettings();
  }
  hide() { captions.el = null; this.game = null; this.bnY = null; this.wingQ.length = 0; this.wingCur = null; if (this.ui.bannerEl) this.ui.bannerEl.style.top = ''; this.q.length = 0; this.cur = null; if (this.tut && this.tut.tele) { this.tut.tele.cancel(); } this.app.input.autoFire(false); }

  // labels on the ability bar follow the device in hand
  _glyphs() {
    const hud = this.ui.hudEl, K = (a) => this.key(a);
    const set = (sel, txt) => { const n = hud.querySelector(sel); if (n) n.textContent = txt; };
    set('#h-wl .key span', K('fireL')); set('#h-wr .key span', K('fireR')); set('#h-dash .key span', K('dash')); set('#h-spec .key span', K('special'));
    const p = this.game.player;
    for (let i = 0; i < 2; i++) set(`#h-back${i} .key span`, p.backs[1 - i].bk === 'none' ? K('packL') : i ? K('packR') : K('packL'));
    for (const n of hud.querySelectorAll('[data-act]')) n.textContent = K(n.dataset.act);
    const help = hud.querySelector('#h-help');
    if (help) help.innerHTML = `<b>${esc(K('move'))}</b> move · <b>${esc(K('aim'))}</b> aim<br><b>${esc(K('fireL'))} / ${esc(K('fireR'))}</b> ${L('utensils', 'weapons')} · <b>${esc(K('sprint'))}</b> ${L('hustle', 'sprint')} · <b>${esc(K('dash'))}</b> dash<br><b>${esc(K('special'))}</b> ${L('driver', 'pilot')} special · <b>${esc(K('packL'))}</b> / <b>${esc(K('packR'))}</b> ${L('packs', 'back units')}<br><b>${esc(K('vent'))}</b> ${L('cool off', 'vent heat')} · <b>${esc(K('interact'))}</b> use · <b>${esc(K('pause'))}</b> pause`;
  }

  measureObj(dt) {
    // Read objective panel height BEFORE updateHud mutates DOM styles (avoids forced synchronous reflow)
    this.bnT = (this.bnT || 0) - dt;
    if (this.bnT <= 0) {
      this.bnT = 0.3;
      // where the banner and Line 22's card are, so a ground label is not drawn across them (marklabels.js)
      this.bnBox = this.cur && this.cur.d.isConnected ? this.cur.d.getBoundingClientRect() : null; this.wgBox = this.ui.wingEl ? this.ui.wingEl.getBoundingClientRect() : null;
      const ob = this._objEl || (this._objEl = /** @type {HTMLElement | null} */ (this.ui.hudEl.querySelector('.obj')));
      if (ob && !ob.isConnected) this._objEl = null;
      else if (ob && ob.offsetHeight) {
        const y = ob.offsetTop + ob.offsetHeight + 8;
        if (y !== this.bnY) { this.bnY = y; this.ui.bannerEl.style.top = y + 'px'; }
      }
    }
  }

  update(game, dt) {
    const ui = this.ui, h = ui.h, p = game.player, inp = this.app.input, st = this.st;
    if (!h || !p) return;
    this.t += dt;
    if (this.devDirty) { this.devDirty = false; this._keyMap = null; this._glyphs(); }
    // toppings, drinks and sides taken on this order: small dots by the vitals, named on hover (data/toppings.js)
    if (p.top && this._topFor !== p) { this._topFor = p; let el = this.tri && this.tri.querySelector('.tops'); if (this.tri && !el) { el = document.createElement('div'); el.className = 'tops'; this.tri.appendChild(el); } if (el) el.innerHTML = p.top.ids.map((id) => { const t = TOP_BY[id]; return t ? `<span title="${esc(t.name[Theme.idx] + ': ' + t.desc[Theme.idx])}"><i style="background:#${t.ic.toString(16).padStart(6, '0')}"></i>${esc(t.name[Theme.idx])}</span>` : ''; }).join(''); }
    this._bannerTick(dt);
    // low health: a red edge that breathes, a pulsing bar and a slow repeating cue
    const f = p.hp / p.maxHp, low = p.alive && f < HUDX.lowHp && game.state === 'play';
    if (this.vig) { this.vig.classList.toggle('on', low); if (low) this.vig.style.setProperty('--k', String(1 - f / HUDX.lowHp)); }
    if (low) { this.lowT -= dt; if (this.lowT <= 0) { this.lowT = 1.5; this.app.audio.play('lowhp', { vol: 0.55 }); captions.show('low', tx(['Running on crumbs', 'HULL CRITICAL'])); } } else this.lowT = 0;
    if (p.hp < this.hpPrev - 1) inp.rumble(Math.min(1, (this.hpPrev - p.hp) / (p.maxHp * 0.12) + 0.2), 140);
    this.hpPrev = p.hp;
    if (this.wardEl) { const k = Math.round((100 * p.ward) / p.wardMax); if (k !== this.wardK) { this.wardK = k; const wi = /** @type {HTMLElement | null} */ (this.wardEl.firstChild); if (wi) wi.style.width = k + '%'; this.wardEl.classList.toggle('down', k <= 0); this.wardEl.classList.toggle('full', k >= 100); } }
    // vent slot: heat as a bar, ready when venting would do something
    if (this.ventEl) {
      const ve = /** @type {any} */ (this.ventEl), k = p.heat / p.heatCap;
      const vi = ve._vi || (ve._vi = this.ventEl.querySelector('i'));
      const vc = ve._vc || (ve._vc = this.ventEl.querySelector('.cdn'));
      const w = Math.round(k * 100) + '%';
      if (vi && ve._w !== w) { ve._w = w; vi.style.width = w; }
      this.ventEl.classList.toggle('ready', k > 0.45 && !p.overheated);
      const ct = p.overheated ? '!' : p.ventT > 0 ? '…' : '';
      if (vc && ve._ct !== ct) { ve._ct = ct; vc.textContent = ct; }
    }
    // interact slot: whatever can be used right now, else the resupply call with its uses and cooldown
    if (this.useEl) {
      const ue = /** @type {any} */ (this.useEl), V = game.vehFriendly; let nm = '', cd = '', ready = false, k = 0;
      { const cp = game.content && game.content.promptText; if (cp && /^\[G\]/.test(cp)) this.prompt(cp.replace(/^\[G\]\s*/, ''), 0.35); } // machines, rides and stalls announce themselves in the objective panel: they belong in this slot too
      if (this.pT > 0) { this.pT -= dt; nm = this.pText; ready = true; k = 1; }
      else if (V && V.supplyLeft !== undefined && !V.ride) { nm = tx(['Hamper', 'Resupply']) + ' ×' + V.supplyLeft; if (V.supplyLeft > 0) { ready = V.supplyCd <= 0; cd = ready ? '' : Math.ceil(V.supplyCd) + 's'; k = ready ? 1 : 1 - Math.min(1, V.supplyCd / 70); } }
      else if (V && V.ride) { nm = tx(['Hop off', 'Dismount']); ready = true; k = 1; }
      this.useEl.classList.toggle('hidden', !nm); this.useEl.classList.toggle('ready', ready); this.useEl.classList.toggle('live', this.pT > 0);
      const n = ue._nm || (ue._nm = this.useEl.querySelector('.nm'));
      const uc = ue._uc || (ue._uc = this.useEl.querySelector('.cdn'));
      const ui2 = ue._ui || (ue._ui = this.useEl.querySelector('i'));
      if (n && n.textContent !== nm) n.textContent = nm;
      if (uc && ue._cd !== cd) { ue._cd = cd; uc.textContent = cd; }
      const w = Math.round(k * 100) + '%';
      if (ui2 && ue._w !== w) { ue._w = w; ui2.style.width = w; }
    }
    // comfort: auto-fire while something is in reach, and a light pull of a stick-aimed cursor towards the nearest thing
    if (st.autoFire) { const R = Math.max(10, Math.min(p.stats.range || 26, 34)); let on = false; if (game.state === 'play' && p.control !== false) for (const e of game.enemies) if (e.alive && !(e.post && e.post.asleep) && Math.abs(e.x - p.x) + Math.abs(e.z - p.z) < R * 1.3 && Math.hypot(e.x - p.x, e.z - p.z) < R) { on = true; break; } inp.autoFire(on); this._auto = true; }
    else if (this._auto) { this._auto = false; inp.autoFire(false); }
    if (inp.padAim && st.assist && game.state === 'play') this._assist(game, inp);
    // who has been met (for the field guide), and a marker over an introduced newcomer
    this.metT -= dt;
    if (this.metT <= 0) {
      this.metT = 0.6;
      const met = this.app.save.met;
      let ch = false;
      const mark = (k) => { if (k && !met[k]) { met[k] = 1; ch = true; } };
      for (const e of game.enemies) {
        if (!e.alive || (e.post && e.post.asleep) || (e.mini && e.untargetable)) continue;
        const md = Math.abs(e.x - p.x) + Math.abs(e.z - p.z);
        if (md > (e.isBoss || e.bk ? 72 : 44)) continue;
        const id = idOf(e);
        const base = (e.def && e.def.base) || id;
        if (id && GUIDE[id]) mark(id);
        if (base && GUIDE[base]) mark(base);
        if (e.def && e.def.holo) mark('holo');
        if (e.def && e.def.elite && !e.mini && base) {
          mark('x_' + base);
          mark('any_elite');
        }
        if (e.mini && e.mini.id) mark('mb_' + e.mini.id);
        if (e.bk && e.bk.key && e.bk.main) mark(String(e.bk.key).toLowerCase());
        if (e.squad && e.squad.tpl && (e.squad.met || md <= 36)) mark('sq_' + e.squad.tpl);
        if (e.mod && e.mod.k) mark('mod_' + e.mod.k);
      }
      if (game.structures) {
        for (const s2 of game.structures) {
          if (s2.alive && s2.team === 1 && s2.kind && Math.abs(s2.x - p.x) + Math.abs(s2.z - p.z) <= 52) {
            mark(s2.kind);
          }
        }
      }
      if (ch) {
        this.metDirty = true;
        if (this.app.saveSoon) this.app.saveSoon();
        else if (this.app.saveNow) this.app.saveNow();
      }
    }
    this._marker(game, dt);
    if (this.sqm) this.sqm.update(game, dt);
    if (this.mkl) this.mkl.update(game, this.app.px, ui._gpR, this.cur ? this.bnBox : null, ui.wingEl ? this.wgBox : null);
    { // status on the frame: slowed, held, overheated, with the time left
      const S = this.statEl, V3 = ui._tmpV, S3 = ui._tmpS; let txt = '';
      if ((p.slowT || 0) > 0.1) txt = tx(['Sticky', 'SLOWED']) + ' ' + p.slowT.toFixed(1);
      else if ((p.tetherT || p.leashT || 0) > 0.1) txt = tx(['Held', 'LEASHED']);
      else if (p.overheated) txt = tx(['Too hot!', 'OVERHEAT']);
      else if ((p.stunT || 0) > 0.1) txt = tx(['Dizzy', 'STUNNED']);
      if (V3) { V3.set(p.x, 4.2 + (p.gy || 0) + (p.y || 0), p.z); this.app.px.worldToScreen(V3, S3); setBox(this.stR, S3.x, S3.y, 130, 24); } /* the tag's place is kept clear of floats even while it is empty: it may fill a frame later */
      if (S && V3) { if (!txt) { this.stB.on = false; if (!S.classList.contains('hidden')) S.classList.add('hidden'); } else { V3.set(p.x, 4.2 + (p.gy || 0) + (p.y || 0), p.z); this.app.px.worldToScreen(V3, S3); setBox(this.stB, S3.x, S3.y, txt.length * 9.5 + 22, 24); unhide(S); if (S.textContent !== txt) S.textContent = txt; setTransform(S, `translate(${Math.round(S3.x)}px, ${Math.round(S3.y)}px) translate(-50%, -100%)`); } }
    }
    // the minimap grows while Tab is held, or stays large with M
    if (inp.hit('KeyM')) { st.bigMap = st.bigMap ? 0 : 1; document.body.classList.toggle('bigmap', !!st.bigMap); if (this.app.saveSoon) this.app.saveSoon(); else if (this.app.saveNow) this.app.saveNow(); }
    const big = !!st.bigMap || inp.down('Tab');
    if (big !== this.mapBig) { this.mapBig = big; const cv = ui.hudEl.querySelector('#h-map'); if (cv) { cv.width = cv.height = big ? 132 : 75; cv.parentNode.classList.toggle('big', big); ui.mapT = 0; } }
  }
  _assist(game, inp) {
    const px = this.app.px, v = this._v || (this._v = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }), s = this._s || (this._s = { x: 0, y: 0 });
    let best = null, bd = 120 * 120; const V3 = this.ui._tmpV, S3 = this.ui._tmpS;
    if (!V3) return;
    for (const e of game.enemies) { if (!e.alive || (e.post && e.post.asleep)) continue; V3.set(e.x, 1.5 + (e.gy || 0), e.z); px.worldToScreen(V3, S3); const d = (S3.x - inp.mx) ** 2 + (S3.y - inp.my) ** 2; if (d < bd) { bd = d; best = [S3.x, S3.y]; } }
    if (best) { inp.mx += (best[0] - inp.mx) * 0.55; inp.my += (best[1] - inp.my) * 0.55; }
    void v; void s;
  }

  // ---- newcomers: a tip in the banner queue and a marker over the first one ----
  newcomer(I) {
    const tip = I && GUIDE[I.type]; if (!tip) return;
    const d = ENEMY_DEFS[I.type], nm = d && d.name ? tx(d.name) : '';
    const tipText = (nm ? nm + ': ' : '') + tx(tip), say = I.say ? String(Array.isArray(I.say) ? tx(I.say) : I.say) : null;
    this.banner(tipText, 'info', 5.5, 'safe');
    // the introduction jumps the queue (Tabs's line, then the tip) and whatever small news is showing makes way: on a busy
    // opening the pair used to arrive after the newcomer had already come and gone
    const front = [];
    for (const t of [say, tipText]) { const i = t ? this.q.findIndex((b) => b.text === t) : -1; if (i >= 0) { const b = this.q.splice(i, 1)[0]; b.keep = true; front.push(b); } }
    { const at = this.q.findIndex((b) => !(b.tag || '').startsWith('obj')); this.q.splice(at < 0 ? this.q.length : at, 0, ...front); } // (behind any objective line waiting: those go first)
    if (this.cur && this.cur.text !== say && this.cur.text !== tipText && this.cur.kind !== 'warn' && this.cur.kind !== 'bad' && !(this.cur.tag || '').startsWith('obj') && this.cur.tag !== 'win') this.curT = Math.min(this.curT, 0.3);
    this.mark = { I, t: 9, life: 50, name: nm };
  }
  _marker(game, dt) {
    const m = this.mark, el = this.markEl; if (!el) return;
    const e = m && m.I && m.I.e, hide = () => { this.mkB.on = false; if (!el.classList.contains('hidden')) el.classList.add('hidden'); };
    if (!m || m.t <= 0 || (m.life -= dt) <= 0 || (e && e.alive === false)) { hide(); this.mark = null; return; }
    if (!e || !this.ui._tmpV) return;
    const V3 = this.ui._tmpV, S3 = this.ui._tmpS; V3.set(e.x, 3.7 + (e.radius || 1) * 1.5 + (e.gy || 0) + (e.y || 0), e.z); this.app.px.worldToScreen(V3, S3); // just above its hull pips
    // a newcomer walks in from out of sight: its nine seconds are counted only while it is on the screen, so the marker is actually seen
    if (!(S3.x > 40 && S3.x < window.innerWidth - 40 && S3.y > 90 && S3.y < window.innerHeight - 120)) { hide(); return; }
    { const R = this.ui._gpR; if (R) for (let i = 0; i < R.length; i++) if (S3.x > R[i].left - 30 && S3.x < R[i].right + 30 && S3.y > R[i].top && S3.y - 44 < R[i].bottom) { hide(); return; } } /* nor across a HUD panel */
    m.t -= dt;
    { const w = String(m.name).length * 8.6 + 26; S3.y -= liftClear(S3.x, S3.y, w, 46, this.fixed, 1); setBox(this.mkB, S3.x, S3.y, w, 46); } /* the nameplate stands above the frame's status tag, never across it */
    unhide(el); if (el.lastChild && el.lastChild.textContent !== m.name) el.lastChild.textContent = m.name; setTransform(el, `translate(${Math.round(S3.x)}px, ${Math.round(S3.y)}px) translate(-50%, -100%)`);
  }

  // ---- first steps and one-time moments ----
  tutorial(game, dt) {
    const T = this.tut, p = game.player, inp = this.app.input, save = this.app.save, node = this.ui.h.tut, ti = Theme.idx;
    if (!T || !node) return;
    T.moved += Math.hypot(p.x - T.lx, p.z - T.lz); T.lx = p.x; T.lz = p.z;
    const hide = () => { node.classList.add('hidden'); T.id = null; if (T.tele) { T.tele.cancel(); T.tele = null; } };
    if (T.doneT > 0) { T.doneT -= dt; if (T.doneT <= 0) { hide(); T.wait = 1.2; } return; }
    if (game.state !== 'play') { node.classList.add('hidden'); return; }
    T.gap -= dt;
    const held = tipHeld(this, T, node, dt);
    if (!T.id) {
      T.wait -= dt;
      T.pollT = (T.pollT || 0) - dt;
      if (T.wait > 0 || held || T.pollT > 0) return;
      T.pollT = 0.25;
    }
    const mi = +String(game.mission.id || 'm1').replace(/\D/g, '') || 1, basics = mi <= HUDX.basicsUntil && !game.bare;
    const packs = p.backs.filter((b) => b.bk !== 'none' && b.cd).length, usable = (i) => p.backs[i].bk !== 'none' && p.backs[i].cd && p.backCds[i] <= 0;
    const one = packs === 1 ? (p.backs[0].bk !== 'none' ? 0 : 1) : 0, V = game.vehFriendly, K = (a) => this.key(a);
    const near = (fn, r) => game.enemies.some((e) => e.alive && Math.abs(e.x - p.x) + Math.abs(e.z - p.z) < r && fn(e));
    // [id, basic?, can it be shown now, has the player done it, key glyph, text]
    /** @type {any[][]} */
    const steps = [
      ['move', 1, () => true, () => T.moved > 5, K('move'), ['Walk about. The ' + (this.pad() ? 'other stick' : 'mouse') + ' points your mitts.', 'MOVE. THE ' + (this.pad() ? 'OTHER STICK' : 'MOUSE') + ' AIMS.']],
      ['tele', 1, () => mi === 1, () => { // a harmless marked circle under you: step out of it. It is laid again (three times at most) if it runs out first.
        const c = T.tele;
        if (!c) { if (T.teleN >= 3) return true; T.teleW = (T.teleW || 0) + dt; if (T.teleW > 1.1) { T.teleW = 0; try { T.tele = tele(game).circle(p.x, p.z, 4.2, 3.6, 'blast'); } catch (e) { T.teleN = 3; } } return false; }
        if (Math.hypot(p.x - c.x, p.z - c.z) > c.r + 0.6) { c.cancel(); T.tele = null; return true; }
        if (c.dead || c.t > c.T) { T.tele = null; T.teleN++; }
        return false; }, '!', MOMENTS.tele],
      ['fire', 1, () => true, () => { if (inp.mb[0] || inp.mb[2]) T.hold += dt; return T.hold > 0.35; }, K('fireL') + ' / ' + K('fireR'), ['One serves the left utensil, the other the right.', 'THESE FIRE THE LEFT AND RIGHT WEAPONS.']],
      ['dash', 1, () => p.energy >= p.stats.dash.cost, () => { if (p.dashT > 0) T.hold += dt; return T.hold > 0.25; }, K('dash'), ['Hold it to hustle, and steer while you slide. It gets you off marked ground.', 'HOLD TO DASH. STEER WHILE BOOSTING. IT CLEARS MARKED GROUND.']],
      ['vent', 1, () => p.heat / p.heatCap > 0.45 && !p.overheated, () => p.ventT > 0, K('vent'), ['Getting spicy! Cool off before you boil over.', 'HEAT RISING. VENT BEFORE YOU OVERHEAT.']],
      ['special', 1, () => p.specCd <= 0 && near(() => true, 40), () => p.specCd > 0, K('special'), [`Your driver's trick: ${p.pilot.special[0]}. ${p.pilot.desc[0]}`, `PILOT SPECIAL: ${p.pilot.special[1]}. ${p.pilot.desc[1]}`]],
      ['packL', 1, () => (packs === 1 ? usable(one) : usable(0)), () => p.backCds[packs === 1 ? one : 0] > 0, K('packL'), [`The pack on your back: ${p.backs[packs === 1 ? one : 0].name[0]}.`, `BACK UNIT: ${p.backs[packs === 1 ? one : 0].name[1]}.`]],
      ['packR', 1, () => packs === 2 && usable(1), () => p.backCds[1] > 0, K('packR'), [`And the other one: ${p.backs[1].name[0]}.`, `SECOND BACK UNIT: ${p.backs[1].name[1]}.`]],
      ['interact', 0, () => this.pT > 0 && !/hamper|resupply/i.test(this.pText || ''), () => inp.hit('KeyG'), K('interact'), [MOMENTS.interact[0] + ' ' + (this.pText || ''), MOMENTS.interact[1] + ' ' + (this.pText || '')]],
      ['supply', 0, () => V && V.supplyLeft > 0 && V.supplyCd <= 0 && p.hp < p.maxHp * 0.55 && !V.ride, () => V.supplyCd > 0, K('interact'), MOMENTS.supply],
      ['pods', 0, () => !!(game.drops && game.drops.busy) && near((e) => (e.stunT || 0) > 0.2 && game.drops.busy(e), 30), () => false, '!', MOMENTS.pods],
      ['mods', 0, () => near((e) => e.mod && e.mod.k, 26), () => false, K('pause'), MOMENTS.mods],
      ['vehicle', 0, () => near((e) => e.def && e.def.vehicle, 30), () => false, '!', MOMENTS.vehicle],
      ['survivor', 0, () => { const R = game.remains; if (!R || !R.survivors) return false; try { return R.survivors().some((s) => Math.abs(s.x - p.x) + Math.abs(s.z - p.z) < 26); } catch (e) { return false; } }, () => false, '!', MOMENTS.survivor],
      ['ride', 0, () => V && !!V.ride, () => !V.ride, K('interact'), MOMENTS.ride],
      ['map', 0, () => mi >= 2 && this.t > 40, () => inp.hit('KeyM') || inp.down('Tab'), this.pad() ? 'M' : 'M / Tab', MOMENTS.map],
    ];
    if (T.id) {
      const s = steps.find((x) => x[0] === T.id); if (held && s) return; /* off screen behind a banner: its clock stands still, and it is not ticked off unseen */
      T.t += dt;
      const done = s && s[3]() && T.t > TURN.tipMin, late = T.t > (s && s[1] ? HUDX.promptT : HUDX.momentT);
      if (done || late || !s) { save.tut[T.id] = true; if (this.app.saveSoon) this.app.saveSoon(); else if (this.app.saveNow) this.app.saveNow(); node.classList.add('done'); T.doneT = done ? 0.7 : 0.4; T.gap = s && s[1] ? 1.5 : HUDX.momentGap; if (done) this.app.audio.play('beep', { pitch: 1.6 }); }
      return;
    }
    const next = steps.find((x) => !save.tut[x[0]] && (x[1] ? basics : T.gap <= 0 && !game.bare) && x[2]());
    if (!next) return;
    T.id = next[0]; T.hold = 0; T.moved = 0; T.t = 0; T.turn = TURN.tip; T.held = false;
    if (next[0] === 'tele') { try { T.tele = tele(game).circle(p.x, p.z, 4.2, 3.4, 'blast'); } catch (e) { T.tele = null; T.teleN = 3; } }
    node.className = 'panel tut' + (next[1] ? '' : ' moment'); node.innerHTML = `<span class="kcap">${esc(next[4])}</span><span>${esc(next[5][ti])}</span>`;
    if (!next[1] || save.tut.fire) this.ui.helpT = Math.min(this.ui.helpT, 0.5); // the controls card stays beside the first two prompts (move, marked ground, fire), then makes way
  }

  // ---- the field guide (pause menu) ----
  guideHtml() {
    const met = this.app.save.met || {}, ti = Theme.idx, K = (a) => this.key(a);
    const rows = Object.keys(GUIDE).filter((k) => met[k] && ENEMY_DEFS[k]).map((k) => `<div class="gr"><b>${esc(tx(ENEMY_DEFS[k].name))}</b><span>${esc(GUIDE[k][ti])}</span></div>`).join('');
    const mods = Object.keys(GUIDE_MODS).filter((k) => met['mod_' + k]).map((k) => `<div class="gr"><b>${esc(k[0].toUpperCase() + k.slice(1))}</b><span>${esc(GUIDE_MODS[k][ti])}</span></div>`).join('');
    const ctl = [['move', 'Move'], ['aim', 'Aim'], ['fireL', L('Left utensil', 'Left weapon')], ['fireR', L('Right utensil', 'Right weapon')], ['sprint', L('Hold to hustle: faster pace, spends pep and cools slower', 'Hold to sprint: +38% speed, drains energy and slows cooling')], ['dash', 'Dash: gets you off marked ground'], ['special', L('Driver special', 'Pilot special')], ['packL', L('Left pack', 'Left back unit')], ['packR', L('Right pack', 'Right back unit')], ['vent', L('Cool off', 'Vent heat')], ['interact', L('Use, ride, call a hamper', 'Interact, mount, call resupply')], ['pause', 'Pause']].map(([a, t]) => `<span class="kcap">${esc(K(a))}</span><span>${esc(t)}</span>`).join('');
    return `<div class="guide"><div class="gh">${L('How things work', 'Controls')}</div><div class="pausekeys">${ctl}<span class="kcap">M / Tab</span><span>${L('Bigger map', 'Larger minimap')}</span></div>
      <div class="gh">${L('Marked ground', 'Telegraphs')}</div><div class="gr"><span>${esc(tx(MOMENTS.tele))} ${esc(tx(['Lanes, circles and fans all mean the same thing.', 'LANES, CIRCLES AND CONES ALL WORK THE SAME WAY.']))}</span></div>
      <div class="gh">${L('Marks on the ground', 'Ground marks')}</div>${GUIDE_MARKS.map(([k, sh, t]) => `<div class="gr gmark"><i class="gmk ${sh}" style="color:${k === 'neutral' ? '#' + NEUTRAL_INK[ti ? 1 : 0].toString(16).padStart(6, '0') : inkCss(/** @type {any} */ (k))}">${sh === 'star' ? '★' : ''}</i><span>${esc(t[ti])}</span></div>`).join('')}
      <div class="gh">${L('Things to pick up', 'Pick-ups')}</div>${GUIDE_ITEMS.map(([, nm, t, ic]) => `<div class="gr gitem"><i class="gic">${ic[ti]}</i><b>${esc(nm[ti])}</b><span>${esc(t[ti])}</span></div>`).join('')}
      <div class="gh">${L('Who you have met', 'Hostiles met')}</div>${rows || `<div class="gr"><span>${L('Nobody yet.', 'None yet.')}</span></div>`}
      ${mods ? `<div class="gh">${L('Twists', 'Modifiers')}</div>${mods}` : ''}
      <div class="gh">${L('Crusts and soft spots', 'Armour')}</div>${GUIDE_ARMOUR.map((r) => `<div class="gr"><span>${esc(r[ti])}</span></div>`).join('')}</div>`;
  }

  // ---- result and defeat screens: what the run opened up, and help after a loss ----
  resultExtras(r) {
    const app = this.app, save = app.save, ti = Theme.idx; let html = '';
    try {
      if (r.win) {
        const P = this.ui.partsRef || {}, owned = new Set(save.owned || []), coins = (save.scrap || 0);
        let can = 0, cheapest = null; for (const id in P) { const q = P[id]; if (!q || !q.price || owned.has(id)) continue; if (q.price <= coins) can++; else if (!cheapest || q.price < cheapest.price) cheapest = q; }
        const M = this.ui.missionsRef || [], i = M.findIndex((m) => m.id === (r.id || (app.battle && app.battle.mission.id))), nx = i >= 0 ? M[i + 1] : null;
        const bits = [];
        if (r.first && nx) bits.push(`<b>${L('New order', 'New sortie')}:</b> ${esc(tx(nx.name))}`);
        bits.push(can ? `<b>${can}</b> ${L('things in the shop you can afford now', 'parts now affordable')}` : cheapest ? `${L('Next in reach', 'Next affordable')}: <b>${esc(tx(cheapest.name))}</b> (${(cheapest.price - coins).toLocaleString()} ${L('to go', 'short')})` : '');
        html = `<div class="resx">${bits.filter(Boolean).map((b) => `<span>${b}</span>`).join('')}</div>`;
      } else {
        const tip = TIPS[(Math.random() * TIPS.length) | 0][ti], why = r.cause ? `<span><b>${L('What happened', 'Cause')}:</b> ${esc(r.cause)}</span>` : '';
        const prog = r.progress ? `<span><b>${L('How far', 'Progress')}:</b> ${esc(r.progress)}</span>` : '';
        html = `<div class="resx bad">${why}${prog}<span><b>${L('A thought', 'Tip')}:</b> ${esc(tip)}</span></div>`;
      }
    } catch (e) { html = ''; }
    return html;
  }
  // count the payout up instead of printing it
  animateTotal(node, total) {
    if (!node || !total) return; const t0 = performance.now(), T = 700;
    const f = () => { const k = Math.min(1, (performance.now() - t0) / T); node.textContent = '+' + Math.round(total * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1 && node.isConnected) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
}
