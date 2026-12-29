// @ts-check
// The build screen (the Kitchen / the Frame Bay): parts browser, stat sheet, outfits, frame markers, keyboard and pad navigation.
// ui.js owns the hub shell (top bar, mission list); this owns everything between the two side panels on the hangar tab.
import './hangar.css';
import { report } from '../core/report.js';
import * as THREE from 'three';
import { Theme, tx, w } from '../core/theme.js';
import { PARTS, PART_LIST, SLOT_KIND, SLOT_LABEL, PAINTS, computeStats, weaponDps, extSlots } from '../mech/parts.js';
import { modWeapon } from '../mech/extras-data.js';
import { PILOT_LIST, EXT_LIST, PILOTS, EXTS, EXT_SLOTS } from '../mech/mods.js';
import { TRAITS, tierOf, tierCost, SIG_DESC } from '../mech/species-data.js';
import { limbText, limbSig } from '../mech/limb-sigs.js';
import { headSigText, headSig } from '../mech/head-sigs.js';
import { frameText, dashName, OPTIC, REACTOR, WEIGHT_PERK } from '../mech/frame-data.js';
import { DEFENCE, DEF_TEXT, RES_TEXT, RES_KEYS } from '../mech/defence-data.js';
import { REF } from '../mech/species-ref.js';
import { thumb, madeThumb, hasThumb, warmThumbRenderer, frameThumb, objThumb, shootSwatch } from './thumbs.js';
import { pilotThumb, madePilotThumb } from './portraits.js';
import { Builder, toonMat, BASE_PAL, setSkinPat } from '../gfx/build.js';
import { clamp } from '../core/util.js';
import { DEFAULT_BINDS, ECON } from '../core/save.js';
import { MISSIONS } from '../data/missions.js';
import { GROUPS, groupOf, groupSlots, roleOf, sheetStats, voc } from './ui.js';
import { partChips, pickRowChips, renderChip, againstTags, PAIRED_SLOT, isDefaultSlotPart, otherSideLabel } from './hangar-chips.js';
import { previewBuildStats, formatSetLine, summarizeTradeoffs } from './hangar-tradeoffs.js';

// The test range's level: flagged `bare`, so content, tram boarders and the rest leave it alone. It is not in MISSIONS and saves nothing.
const RANGE = { id: 'range', bare: true, arena: 'patio', seed: 7, reward: 0, par: 0, layout: 'open', shape: 'arena', sets: ['statue', 'gazebo'], name: ['Test kitchen', 'Test range'], brief: ['', ''],
  goal: ['Try the outfit. Nothing is spent or earned.', 'TEST RANGE // NO STAKES'], threats: [['grunt', 3], ['heavy', 1], ['charger', 1]], roster: { lean: ['grunt', 'heavy', 'charger'], slots: [] }, obj: { type: 'range' } };

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return /** @type {HTMLElement} */ (t.content.firstElementChild); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const L = (cozy, war) => (Theme.idx ? war : cozy);
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const hex = (n) => {
  const v = typeof n === 'number' && Number.isFinite(n)
    ? (Math.trunc(n) >>> 0) & 0xffffff
    : (typeof n === 'string' && HEX_COLOR.test(n) ? parseInt(n.slice(1), 16) : 0);
  return '#' + v.toString(16).padStart(6, '0');
};
const keyName = (c) => ({ Space: 'Space', ShiftLeft: 'L Shift', ControlLeft: 'L Ctrl' }[c] || String(c || '?').replace(/^Key|^Digit/, ''));
const BLANK_IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const _v = new THREE.Vector3(), _s = { x: 0, y: 0 };

// category glyphs for the rail
// drawn on a 16-unit grid in the current ink: a body, a utensil (market) or a gun (war), a pack, a dial and a paintbrush
const svg = (d) => `<svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges">${d}</svg>`;
const ICON = {
  frame: () => svg('<rect x="6" y="1" width="4" height="3"/><rect x="4" y="5" width="8" height="6"/><rect x="1" y="6" width="2" height="5"/><rect x="13" y="6" width="2" height="5"/><rect x="5" y="12" width="2" height="3"/><rect x="9" y="12" width="2" height="3"/>'),
  weapons: () => (Theme.idx ? svg('<rect x="1" y="6" width="11" height="3"/><rect x="12" y="7" width="3" height="1"/><rect x="3" y="9" width="3" height="5"/><rect x="7" y="9" width="2" height="2"/><rect x="2" y="4" width="3" height="2"/>')
    : svg('<rect x="3" y="1" width="1" height="5"/><rect x="5" y="1" width="1" height="5"/><rect x="7" y="1" width="1" height="5"/><rect x="3" y="6" width="5" height="2"/><rect x="5" y="8" width="1" height="7"/><rect x="11" y="1" width="2" height="8"/><rect x="12" y="9" width="1" height="6"/>')),
  packs: () => svg('<rect x="3" y="4" width="10" height="10"/><rect x="5" y="1" width="6" height="2"/><rect x="5" y="2" width="1" height="3"/><rect x="10" y="2" width="1" height="3"/><rect x="5" y="8" width="6" height="1" fill="var(--bg2)"/><rect x="7" y="9" width="2" height="2" fill="var(--bg2)"/>'),
  tuning: () => svg('<rect x="4" y="2" width="8" height="1"/><rect x="2" y="4" width="1" height="8"/><rect x="13" y="4" width="1" height="8"/><rect x="4" y="13" width="8" height="1"/><rect x="3" y="3" width="1" height="1"/><rect x="12" y="3" width="1" height="1"/><rect x="3" y="12" width="1" height="1"/><rect x="12" y="12" width="1" height="1"/><rect x="7" y="7" width="2" height="2"/><rect x="9" y="5" width="1" height="2"/><rect x="10" y="4" width="1" height="1"/>'),
  style: () => svg('<rect x="11" y="1" width="3" height="3"/><rect x="9" y="3" width="3" height="3"/><rect x="7" y="5" width="3" height="3"/><rect x="5" y="8" width="3" height="3"/><rect x="2" y="10" width="4" height="4"/><rect x="1" y="13" width="2" height="2"/>'),
};
// Stat sheet: blocks of rows. n: [market, war] label, max: meter scale, f: format, low: lower is better, tip: plain meaning (re-worded per layer).
const r0 = (v) => Math.round(v), f1 = (v) => v.toFixed(1), ps = (v) => v.toFixed(0) + '/s', mul = (v) => '×' + v.toFixed(2);
const BLOCKS = [
  { n: ['Staying up', 'Survival'], rows: [
    { k: 'armor', n: ['Health', 'Hull'], max: 2100, f: r0, tip: 'How much punishment the frame takes before it is out.' },
    { k: 'energy', n: ['Pep', 'Energy'], max: 180, f: r0, tip: 'The pool that dashes, back units and the pilot special draw from.' },
    { k: 'regen', n: ['Refill', 'Regen'], max: 60, f: ps, tip: 'How quickly energy comes back each second.' },
    { k: 'cooling', n: ['Cool-down', 'Cooling'], max: 34, f: ps, tip: 'How quickly heat drains away each second.' },
    { k: 'heatCap', n: ['Spice cap', 'Heat cap'], max: 220, f: r0, tip: 'How much heat builds up before an overheat locks the weapons.' }] },
  // defence types (mech/defence-data.js): what the fitted parts lean to. The build is named for the largest, beside the heading;
  // resistances to named threats are written out under the rows.
  { n: ['Taking knocks', 'Defence'], tag: (S, ti) => (S.def && S.def.type ? DEF_TEXT[S.def.type].build[ti] : ''), foot: (S, ti) => resLine(S, ti), rows: [ // (the foot is one line, cut with … where the panel is narrow; whole in its tip and on the talents page)
    { k: 'plate', n: DEF_TEXT.plate.n, max: 4, f: (v) => (v ? '−' + f1(v) + L(' a knock', ' / hit') : '–'), tip: 'A flat amount taken off every knock that lands, never more than half of it. Best against lots of small ones; a big one barely notices.' },
    { k: 'ward', n: DEF_TEXT.shield.n, max: 200, f: (v) => (v ? r0(v) : '–'), tip: `A layer that soaks up whatever lands before your own bar is touched, and comes back after ${DEFENCE.shield.delay} seconds without a knock. Best against big ones with a pause between; a steady stream keeps it off.` },
    { k: 'graze', n: DEF_TEXT.evade.n, max: DEFENCE.evade.grazeMax, f: (v, S) => (v ? '−' + Math.round(v * 100) + '% · ' + S.slip.toFixed(1) + 's' : '–'), tip: 'For this long after a dash begins, anything that lands is cut by this much; the dash also comes back sooner. Best against anything marked on the ground, if you move.' }] },
  { n: ['Getting about', 'Movement'], rows: [
    { k: 'speed', n: ['Hustle', 'Speed'], max: 14, f: f1, tip: 'Walking speed, in units per second.' },
    { k: 'radar', n: ['Table map', 'Radar'], max: 90, f: r0, tip: 'How far the corner map sees.' }] },
  { n: ['Serving', 'Weapons'], tag: (S, ti) => (S.pairing ? S.pairing.n[ti] : ''), rows: [
    { k: 'dpsL', n: ['Left /s', 'L DPS'], max: 420, f: r0, tip: 'Damage per second from the left weapon, with every bonus applied.' },
    { k: 'dpsR', n: ['Right /s', 'R DPS'], max: 420, f: r0, tip: 'Damage per second from the right weapon, with every bonus applied.' },
    { k: 'heatUp', n: ['Both hands', 'Pair heat'], max: 60, low: true, f: (v, S) => v.toFixed(0) + '/s' + (v > S.cooling ? ' ▲' : ' ✓'), tip: 'Heat made each second with both weapons going. Above your cool-down rate (▲) the pair will overheat in a long burst; at or below it (✓) it never will.' },
    { k: 'reach', n: ['Reach', 'Range'], max: 70, f: (v) => v.toFixed(0) + ' m', tip: 'How far the longer of the two weapons carries.' },
    { k: 'spread', n: ['Scatter', 'Spread'], max: 1.4, f: mul, low: true, tip: 'How much shots wander. Lower is tighter.' },
    { k: 'crit', n: ['Sharp hits', 'Crit'], max: 0.4, f: (v, S) => Math.round(v * 100) + '% ×' + (S.critMul || 2), tip: 'The chance of a critical hit, and how much harder one lands.' }] },
];
// resistances in plain words: "Siege blasts −20%, Shoves −30%" ('' when the build has none)
const resLine = (S, ti) => { const R = (S.def && S.def.res) || {}, on = RES_KEYS.filter((k) => R[k] > 0); return on.length ? `${ti ? 'Resists' : 'Shrugs off'}: ${on.map((k) => `${RES_TEXT[k].n[ti]} −${Math.round(R[k] * 100)}%`).join(', ')}` : ''; };
const CAPS = [
  { n: ['Portion', 'Load'], used: 'weight', max: 'load', hard: 'loadMax', tip: 'What every part weighs against what the legs carry. Light frames move a little better and weight starts to tell from about 60%. Past the mark the frame still goes out, up to 115%, but much slower with wide turns and short dashes. Past that it cannot go out.' },
  { n: ['Appetite', 'Power'], used: 'power', max: 'powerOut', tip: 'What every part draws against what the core puts out. Over the limit, the frame cannot go out.' }];
const SORTS = [['price', ['Price', 'Price']], ['stat', ['Best', 'Best']], ['weight', ['Portion', 'Load']], ['role', ['Kind', 'Role']], ['new', ['Newest', 'Newest']]];
const PICK = ['head', 'core', 'arms', 'legs', 'wl', 'wr', 'bl', 'br', 'tail', 'mantle', 'hat', 'flair']; // slots you can point at on the frame
// what "best" sorts by, for each kind of part
const MAIN = { head: (p) => p.radar || 0, core: (p) => p.powerOut || 0, arms: (p) => p.rof || 0, legs: (p) => p.speed || 0, weapon: (p) => weaponDps(p), wmod: (p) => (p.id === 'm_none' ? -1 : p.price || 0), back: (p) => -(p.cd || 99), dash: (p) => (p.dash ? -(p.dash.cd || 99) : -99), tail: (p) => (p.tv && p.tv.dmg) || 0, mantle: (p) => (p.id === 'mt_none' ? -1 : p.price || 0) };
const ROLE_SCORE = { tough: (S) => S.armor + S.energy, fast: (S) => S.speed * 160 + S.regen * 4 + S.armor * 0.1, hitter: (S) => (S.dpsL + S.dpsR) * 4 + S.armor * 0.1 };
const ROLE_NAME = { tough: ['Sturdy', 'Tough'], fast: ['Nippy', 'Fast'], hitter: ['Big servings', 'Heavy hitter'] };

export class BuildScreen {
  constructor(ui) {
    this.ui = ui; this.app = ui.app; this.say = null; this.demoT = 0; this.pad = {}; this.padT = 0; this.thumbs = new Map();
    this.list = /** @type {any[]} */ ([]); this.rg = /** @type {any} */ (null);
    this._pressing = false; this._actAt = 0; this._warmSkip = 0; this._thSkip = 0; this._px = 0; this._py = 0; this._dx = 0; this._dy = 0; this._growHov = ''; this._idleSheetH = 0;
    setTimeout(() => warmThumbRenderer(), 0);
    window.addEventListener('pointerdown', () => { this._pressing = true; this._actAt = performance.now(); }, { passive: true });
    const release = () => { this._pressing = false; };
    window.addEventListener('pointerup', release, { passive: true });
    window.addEventListener('pointercancel', release, { passive: true });
    window.addEventListener('blur', release);
    window.addEventListener('keydown', (e) => this._key(e));
    const cv = this.app.canvas; // a click (not a drag) on a part of the frame selects its slot
    if (cv) { cv.addEventListener('pointerdown', (e) => { this._dn = [e.clientX, e.clientY]; });
      cv.addEventListener('pointerup', (e) => { const d = this._dn; this._dn = null; if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 5) this._pick(e.clientX, e.clientY); });
      // pointing at a part of the frame lights its slot tab (and its row, when that slot's list is the one showing)
      cv.addEventListener('pointermove', (e) => { if (!this.on || this.app.dragging) return; const k = this._near(e.clientX, e.clientY); if (k !== this.frameHov) { this.frameHov = k; this._lightSlot(); } });
      cv.addEventListener('pointerleave', () => { if (this.frameHov) { this.frameHov = null; this._lightSlot(); } }); }
    document.addEventListener('click', (e) => {
      const t = /** @type {HTMLElement | null} */ (e.target);
      if (!t || !t.closest) return;
      if (t.closest('[data-b="rangeexit"]')) this.rangeExit();
      else if (t.closest('[data-b="rangereset"]')) this.rangeReset();
    });
    // the test range pays nothing and always comes back here
    this.app.onRangeExit = () => this.rangeExit();
  }
  get on() { const a = this.app; return a.state === 'hub' && this.ui.hubState.tab === 'hangar' && !this.ui.dlg && !a.photo && !!document.getElementById('bleft'); }
  hs() { const h = this.ui.hubState; if (!h.b) h.b = { sel: null, hov: null, pin: null, sort: 'price', q: '', drawer: '', scroll: {}, kb: -1, hide: false, undo: [], base: null, outfit: null, ask: false, prop: null }; return h; }

  // ---------------- data ----------------
  // everything listed for the current slot, as { id, type, p, name, desc, price, owned, eq }
  items() {
    const s = this.app.save, hs = this.hs(), B = hs.b, ti = Theme.idx, slot = hs.slot;
    if (slot === 'paint') return [];
    if (slot === 'pilot') return PILOT_LIST.map((p) => ({ id: p.id, type: 'pilot', p, name: p.name[ti], desc: p.desc[ti], price: p.price, owned: s.owned.includes(p.id), eq: s.pilot === p.id }));
    if (slot === 'ext') return EXT_LIST.map((p) => ({ id: p.id, type: 'ext', p, name: p.name[ti], desc: p.desc[ti], price: p.price, owned: s.owned.includes(p.id), eq: s.exts.includes(p.id) }));
    const kind = SLOT_KIND[slot], F = hs.filt, q = (B.q || '').trim().toLowerCase();
    if (hs.filtKind !== kind) { hs.filtKind = kind; F.sp = ''; F.role = ''; }
    let all = PART_LIST.filter((p) => p.kind === kind);
    this.all = all;
    let list = all.filter((p) => {
      const owned = s.owned.includes(p.id);
      if (s.loadout[slot] === p.id) return true; // what you are wearing always shows
      if (F.own === 'owned' && !owned) return false;
      if (F.own === 'shop' && (owned || s.scrap < p.price)) return false;
      if (F.sp && p.species !== F.sp) return false;
      if (F.role) { const r = roleOf(p); if (!r || r[ti] !== F.role) return false; }
      if (q && !(p.name[ti] + ' ' + p.desc[ti] + ' ' + (p.species && REF[p.species] ? REF[p.species].name : '')).toLowerCase().includes(q)) return false;
      return true;
    });
    const wmodWp = kind === 'wmod' ? /** @type {any} */ (PARTS[s.loadout[slot === 'mr' ? 'wr' : 'wl']]) : null;
    const main = kind === 'wmod' && wmodWp ? (p) => (p.id === 'm_none' ? -1 : weaponDps(modWeapon(wmodWp, p)) * (1 + (modWeapon(wmodWp, p).handCrit || 0))) : (MAIN[kind] || (() => 0));
    const isNew = (p) => (this.isNew(p.id) ? 1 : 0), sk = this.sortNow(kind, all);
    const by = { price: (a, b) => a.price - b.price, weight: (a, b) => (a.weight || 0) - (b.weight || 0), stat: (a, b) => main(b) - main(a), role: (a, b) => a.price - b.price, new: (a, b) => isNew(b) - isNew(a) || b.price - a.price }[sk] || ((a, b) => a.price - b.price);
    list = list.sort(by);
    const kindName = (p) => { const r = roleOf(p); return r ? r[ti] : ''; };
    if (sk === 'price' || sk === 'role') { // each kind of part stays together (the cheapest kind first), so the list reads in small headed groups
      const seen = []; for (const p of list) { const k = kindName(p); if (!seen.includes(k)) seen.push(k); }
      if (seen.length > 1) list = list.map((p, i) => /** @type {[any, number]} */ ([p, i])).sort((a, b) => seen.indexOf(kindName(a[0])) - seen.indexOf(kindName(b[0])) || a[1] - b[1]).map((x) => x[0]);
    }
    const secOf = (p) => { if (s.owned.includes(p.id)) return L('Yours', 'In stock'); if (sk === 'role') { const r = roleOf(p); return r ? `${L('Shelf', 'For sale')} · ${r[ti]}` : L('On the shelf', 'For sale'); } return L('On the shelf', 'For sale'); };
    const out = list.map((p) => ({ id: p.id, type: 'part', p, name: p.name[ti], desc: p.desc[ti], price: p.price, owned: s.owned.includes(p.id), eq: s.loadout[slot] === p.id, sec: secOf(p), grp: sk === 'price' || sk === 'role' ? kindName(p) : '' }));
    const order = []; for (const it of out) if (!order.includes(it.sec)) order.push(it.sec);
    order.sort((a, b) => (a === L('Yours', 'In stock') ? -1 : b === L('Yours', 'In stock') ? 1 : 0));
    return out.map((it, i) => /** @type {[any, number]} */ ([it, i])).sort((a, b) => order.indexOf(a[0].sec) - order.indexOf(b[0].sec) || a[1] - b[1]).map((x) => x[0]);
  }
  sortsFor(kind, all) { return SORTS.map((x) => x[0]).filter((k) => (k === 'stat' ? !!MAIN[kind] : k === 'weight' ? (all || []).some((p) => p.weight) : k === 'role' ? (all || []).some((p) => roleOf(p)) : true)); }
  sortNow(kind, all) { const B = this.hs().b, ok = this.sortsFor(kind, all); return ok.includes(B.sort) ? B.sort : 'price'; }
  // rows under collapsible section headers; data-i counts only the rows drawn, so keys and pad walk what is on screen
  listHtml(list) {
    const B = this.hs().b, fold = B.fold || (B.fold = {}); let h = '', sec = null, i = 0; const n = {};
    for (const it of list) n[it.sec || ''] = (n[it.sec || ''] || 0) + 1;
    const many = Object.keys(n).length > 1;
    const sk = list[0] && list[0].type === 'part' ? this.sortNow(list[0].p.kind, this.all) : 'price';
    const typed = new Set(list.map((it) => it.grp || '')).size > 1; let grp = null; // small type headers between the kinds of part (items() keeps each kind together)
    for (const it of list) {
      if (many && it.sec !== sec) { sec = it.sec; grp = null; h += `<button class="bsec" data-b="fold" data-v="${esc(sec)}" aria-expanded="${fold[sec] ? 'false' : 'true'}"><span>${fold[sec] ? '▸' : '▾'} ${esc(sec)}</span><em>${n[sec]}</em></button>`; }
      if (many && fold[it.sec] && !it.eq) continue;
      if (typed && (it.grp || '') !== grp) { grp = it.grp || ''; h += `<div class="btype" role="presentation">${esc(grp || L('Everything else', 'Unclassed'))}</div>`; }
      h += this.rowHtml(it, i++, sk);
    }
    return h || `<div class="bnote">${L('Nothing like that on the shelf.', 'Nothing matches these filters.')}</div>`;
  }
  // NEW: something you could not afford the last time you looked, and can now
  _sets() {
    const s = this.app.save, seenArr = Array.isArray(s.seenParts) ? s.seenParts : null;
    const k = s.owned.length + '|' + (seenArr ? seenArr.length : -1) + '|' + s.scrap;
    if (this._setKey !== k || this._setSave !== s) {
      this._setSave = s;
      this._setKey = k;
      const own = (this._ownSet = new Set(s.owned));
      const seen = (this._seenSet = seenArr ? new Set(seenArr) : null);
      const nk = (this._newKinds = new Set());
      if (seen) for (const p of PART_LIST) if (p.price <= s.scrap && !own.has(p.id) && !seen.has(p.id)) nk.add(p.kind);
    }
    return { own: /** @type {Set<string>} */ (this._ownSet), seen: this._seenSet, newKinds: /** @type {Set<string>} */ (this._newKinds) };
  }
  _baseStats() {
    const s = this.app.save;
    const k = JSON.stringify(s.loadout) + '|' + s.pilot + '|' + s.exts.join() + '|' + JSON.stringify(s.tiers || {}) + '|' + Theme.idx;
    if (this._baseK !== k) { this._baseK = k; this._baseS = sheetStats(s.loadout, s.pilot, s.exts); }
    return this._baseS;
  }
  isBusy() {
    return !!(this._thRaf || this._pressing || this._pvT || this._hiT || this._lvT || performance.now() - (this._actAt || 0) < 2200);
  }
  isNew(id) {
    const s = this.app.save, p = PARTS[id];
    if (!p || p.price > s.scrap) return false;
    const { own, seen } = this._sets();
    return !!seen && !own.has(id) && !seen.has(id);
  }
  slotHasNew(slot) { const kind = SLOT_KIND[slot]; return !!kind && this._sets().newKinds.has(kind); }
  seen(id) {
    const s = this.app.save;
    if (Array.isArray(s.seenParts) && this.isNew(id)) {
      s.seenParts.push(id);
      this._setKey = '';
      if (this.app.hold) this.app.saveNow();
      else { clearTimeout(this._seenSaveT); this._seenSaveT = setTimeout(() => this.app.saveNow(), 500); }
    }
  }
  chips(/** @type {any} */ p) { return partChips(p, this.hs().slot, this.app.save.loadout, Theme.idx); }
  against(p) { return againstTags(p, Theme.idx); }
  chipHtml(c, detailed = false) { return renderChip(c, detailed); }
  _isEquipped(slot, id) {
    if (!id) return false;
    const s = this.app.save;
    if (slot === 'pilot') return s.pilot === id;
    if (slot === 'ext') return s.exts.includes(id);
    return s.loadout[slot] === id;
  }
  activePreviewId() {
    const hs = this.hs(), B = hs.b;
    if (B.hov) return B.hov;
    if (B.sel && !this._isEquipped(hs.slot, B.sel)) return B.sel;
    return null;
  }
  // owned / in use / can buy / cannot: one badge, plus an optional hover/focus action pill on list rows
  badge(it, srt = false, withAct = false) {
    const s = this.app.save, ti = Theme.idx, mk = srt ? '<u class="srtm">⇅</u>' : '';
    const bdg = it.eq
      ? `<span class="bdg use">✔ ${esc(it.type === 'pilot' ? L('Driving', 'Seated') : it.type === 'ext' ? L('Packed', 'Fitted') : w('equipped'))}</span>`
      : it.owned
        ? `<span class="bdg own">● ${esc(w('owned'))}</span>`
        : s.scrap >= it.price
          ? `<span class="bdg buy">${mk}<i class="coin"></i>${it.price.toLocaleString()}</span>`
          : `<span class="bdg lock" title="${ti ? 'Not enough scrap' : 'Not enough coins'}">${mk}✕ ${it.price.toLocaleString()}</span>`;
    if (!withAct) return bdg;
    let act = '';
    if (it.eq && it.type === 'ext') act = `<span class="pact alt" data-b="take" data-v="${it.id}">${L('Take out', 'Remove')}</span>`;
    else if (!it.eq && it.owned) act = `<span class="pact" data-b="take" data-v="${it.id}">${it.type === 'ext' ? L('Pack', 'Fit') : L('Wear', 'Equip')}</span>`;
    else if (!it.eq && !it.owned && s.scrap >= it.price) act = `<span class="pact buy" data-b="take" data-v="${it.id}">${L('Buy', 'Buy')} · <i class="coin"></i>${it.price.toLocaleString()}</span>`;
    return `<span class="bcell ${act ? 'hasact' : ''}">${bdg}${act}</span>`;
  }
  // why this cannot simply be worn, in words
  reason(it) {
    const s = this.app.save, ti = Theme.idx, out = [];
    if (!it.owned && s.scrap < it.price) { const short = it.price - s.scrap;
      // which order would cover it: the next one not yet served that pays enough, else the best-paying one open and how many times
      const open = MISSIONS.filter((m, i) => i === 0 || (s.missions[MISSIONS[i - 1].id] || {}).cleared), pay = (m) => Math.round((m.reward || 0) * ECON.payout * ((s.missions[m.id] || {}).cleared ? ECON.repeat : 1));
      const one = open.filter((m) => pay(m) >= short).sort((a, b) => ((s.missions[a.id] || {}).cleared ? 1 : 0) - ((s.missions[b.id] || {}).cleared ? 1 : 0) || pay(a) - pay(b))[0], top = open.slice().sort((a, b) => pay(b) - pay(a))[0];
      const how = one ? (ti ? `${tx(one.name)} pays about ${pay(one)}.` : `${tx(one.name)} tips about ${pay(one)}.`) : top && pay(top) > 0 ? (ti ? `About ${Math.ceil(short / pay(top))} runs of ${tx(top.name)}.` : `About ${Math.ceil(short / pay(top))} servings of ${tx(top.name)}.`) : '';
      out.push((ti ? `${short} short. ` : `${short} coins short. `) + how); } // the price is on the row and the button, the purse in the top bar
    if (it.type === 'ext' && !it.eq && s.exts.length >= extSlots(s.loadout)) out.push(ti ? 'Every socket is in use. Remove one first.' : 'Every pocket is full. Take one out first.');
    if (it.type === 'part' && !it.eq) { const st = computeStats({ ...s.loadout, [this.hs().slot]: it.id }); if (st.overweight) out.push(ti ? `Too heavy with this fitted: load ${st.weight}, limit ${st.loadMax}.` : `Too heavy with this on: portion ${st.weight}, limit ${st.loadMax}.`); if (st.overpower) out.push(ti ? `Core cannot feed this: power ${st.power}/${st.powerOut}.` : `The body cannot feed this: appetite ${st.power}/${st.powerOut}.`); }
    return out;
  }

  // ---------------- render ----------------
  _leftParts() {
    const s = this.app.save, hs = this.hs(), B = hs.b, ti = Theme.idx;
    if (!Array.isArray(s.seenParts)) s.seenParts = PART_LIST.filter((p) => !s.owned.includes(p.id) && p.price <= s.scrap).map((p) => p.id);
    if (!B.base) B.base = this.snapshot();
    if (!ti && hs.slot === 'paint') hs.slot = 'pattern';
    if (hs.slot) hs.group = groupOf(hs.slot);
    if (B._lastSlot !== hs.slot) {
      B._lastSlot = hs.slot;
      this._actAt = performance.now();
      clearTimeout(this._hiT); clearTimeout(this._lvT); this._hiT = 0; this._lvT = 0;
      const hadPv = !!(B.hov || B.sel || this.trying || this._growHov);
      B.hov = null; B.sel = null; this.trying = ''; this._growHov = '';
      clearTimeout(this._pvT); clearTimeout(this._dmT); this._pvT = 0;
      if (hadPv && !B.prop) this.app.previewPart(null);
    }
    const G = GROUPS.find((g) => g.id === hs.group) || GROUPS[0], gSlots = groupSlots(G);
    const slotName = (k) => (k === 'pilot' ? L('Driver', 'Pilot') : k === 'ext' ? `${L('Extras', 'Extensions')} ${s.exts.length}/${extSlots(s.loadout)}` : k === 'paint' ? w('paint') : SLOT_LABEL[k][ti]);
    const slotHas = (k) => (k === 'pilot' ? PILOTS[s.pilot].name[ti] : k === 'ext' ? (s.exts.length ? s.exts.map((id) => EXTS[id].name[ti]).join(', ') : '–') : k === 'paint' ? '' : (PARTS[s.loadout[k]] || { name: ['–', '–'] }).name[ti]);
    const rail = GROUPS.map((g) => { const gNew = G.id !== g.id && groupSlots(g).some((sl) => this.slotHasNew(sl)); return `<button class="rb ${G.id === g.id ? 'on' : ''}" data-a="group" data-v="${g.id}" data-tip="${esc(g.n[ti])}"><i>${ICON[g.id] ? ICON[g.id]() : '•'}</i><span>${esc(g.n[ti])}</span>${gNew ? '<u class="snew" aria-hidden="true"></u>' : ''}</button>`; }).join('');
    const dirty = !!B.base && B.base !== this.snapshot();
    const mi = (b, ic, name, key, tip, off, on) => `<button class="mi ${on ? 'on' : ''}" role="menuitem" data-b="${b}" ${off ? 'disabled' : ''} data-tip="${esc(tip)}"><i>${ic}</i><span>${esc(name)}</span>${key ? `<kbd>${key}</kbd>` : ''}</button>`;
    const menu = B.menu ? `<div class="bmenu" id="bmenu" role="menu" aria-label="${L('More', 'More')}">`
      + mi('pickme', '✨', L('Pick for me', 'Quick picks'), 'P', L('Let Tabs pick an outfit for a job. You see it, and what it costs, before anything is bought.', 'Best affordable build for a role, previewed with its cost before anything is bought.'), false, B.drawer === 'pick')
      + mi('drawer', '☰', L('Kept outfits', 'Saved builds'), 'O', L('Keep this outfit on a hook, or put a kept one back on.', 'Save this build to a slot, or load a saved one.'), false, B.drawer === 'outfits')
      + mi('undo', '↶', L('Undo', 'Undo'), 'Z', L('Put back the last change.', 'Undo the last change.'), !B.undo.length)
      + mi('reset', '⟲', L('Reset', 'Reset'), '', L('Back to how you walked in.', 'Revert to the build you arrived with.'), !dirty) + `</div>` : '';
    const more = `<button class="bmore ${B.menu || B.drawer ? 'on' : ''}" data-b="menu" aria-haspopup="menu" aria-expanded="${B.menu ? 'true' : 'false'}" data-tip="${L('Pick for me, kept outfits, undo, reset', 'Quick picks, saved builds, undo, reset')}"><i>☰</i><span>${L('More', 'More')}</span></button>`;
    const nS = gSlots.length, cols = nS <= 3 ? nS : nS === 4 ? 2 : 3, shortN = (k) => (nS >= 4 ? slotName(k).replace(/^Left /i, 'L ').replace(/^Right /i, 'R ').replace(/^Wheels & Feet$/i, 'Feet').replace(/^L (WEAPON|WPN) MOD$/i, 'L MOD').replace(/^R (WEAPON|WPN) MOD$/i, 'R MOD') : slotName(k));
    const OPT_SLOTS = ['bl', 'br', 'sl', 'sr', 'ml', 'mr', 'dash', 'tune', 'perk', 'tail', 'mantle', 'pattern', 'hat', 'flair'];
    const slots = `<div class="bslots ${nS >= 3 ? 'many' : ''}" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${gSlots.map((k) => { const stImg = k === 'pilot' ? this._imgHtml('pilot', s.pilot, 'sth') : SLOT_KIND[k] && SLOT_KIND[k] !== 'pattern' && PARTS[s.loadout[k]] ? this._imgHtml('part', s.loadout[k], 'sth') : ''; const hasOpt = k === 'ext' ? s.exts.length > 0 : OPT_SLOTS.includes(k) && !isDefaultSlotPart(k, s.loadout[k]); const hasNew = hs.slot !== k && this.slotHasNew(k); return `<button class="slot ${hs.slot === k ? 'on' : ''}" data-a="slot" data-v="${k}" data-tip="${esc(slotName(k))}${slotHas(k) ? ': ' + esc(slotHas(k)) : ''}">${stImg}<span>${esc(shortN(k))}</span>${hasOpt ? '<u class="sdot" aria-hidden="true"></u>' : ''}${hasNew ? '<u class="snew" aria-hidden="true"></u>' : ''}</button>`; }).join('')}</div>`;
    let tools = '', body;
    if (hs.slot === 'paint') {
      const sw = (k, label) => `<div class="lbl">${label}</div><div class="swatches">${PAINTS[k].map((c) => `<button class="swatch ${s.paint[k] === c ? 'on' : ''}" style="background:${hex(c)}" data-a="paint" data-k="${k}" data-v="${c}" aria-label="${label}"></button>`).join('')}</div>`;
      body = `<div class="parts blist"><div class="paintbox">${sw('A', L('Main colour', 'Primary plating'))}${sw('B', L('Trim colour', 'Secondary plating'))}${sw('G', L('Lights', 'Sensor glow'))}</div></div>`;
    } else {
      const list = this.items(); this.list = list;
      if (SLOT_KIND[hs.slot] && this.all && this.all.length > 6) {
        const F = hs.filt, all = this.all;
        const species = [...new Set(all.map((p) => p.species).filter((x) => x && REF[x]))].sort((a, b) => REF[a].name.localeCompare(REF[b].name));
        const roles = [...new Set(all.map((p) => { const r = roleOf(p); return r ? r[ti] : ''; }).filter(Boolean))];
        const nf = (F.own !== 'all' ? 1 : 0) + (F.sp ? 1 : 0) + (F.role ? 1 : 0), on = nf || B.q;
        const sortK = this.sortNow(SLOT_KIND[hs.slot], all), sortN = (SORTS.find((x) => x[0] === sortK) || SORTS[0]), sortL = sortN[1][ti];
        const ownLbl = F.own === 'owned' ? L('In pantry', 'In stock') : F.own === 'shop' ? L('Can buy', 'Affordable') : '';
        const actSummary = !B.filt && nf ? `<div class="trow sp activef">${ownLbl ? `<button class="fbtn on" data-a="fown" data-v="all">${esc(ownLbl)} ×</button>` : ''}${F.role ? `<button class="fbtn on" data-b="frole" data-v="${esc(F.role)}">${esc(F.role)} ×</button>` : ''}${F.sp && REF[F.sp] ? `<button class="fbtn on" data-b="fsp" data-v="${F.sp}">${esc(REF[F.sp].name)} ×</button>` : ''}</div>` : '';
        tools = `<div class="btools">
          <div class="trow"><input class="bq" data-bq type="search" placeholder="${L('Find ( / )', 'Search ( / )')}" value="${esc(B.q)}" aria-label="Search"><button class="fbtn" data-b="sort" data-tip="${L('Change the order. Each row leads with the number it is ordered by (marked ⇅).', 'Change the order. Each row leads with the stat it is sorted by (marked ⇅).')}">⇅ ${esc(sortL)}</button><button class="fbtn" data-b="toeq" data-tip="${L('Back to the one you are wearing (E)', 'Jump to the equipped part (E)')}" aria-label="${L('Show the one in use', 'Jump to equipped')}">◎</button><button class="fbtn ${nf || B.filt ? 'on' : ''}" data-b="filt" aria-expanded="${B.filt ? 'true' : 'false'}">${L('Filter', 'Filter')}${nf ? ' ' + nf : ''} ${B.filt ? '▴' : '▾'}</button><span class="fcount">${on ? `${list.length}/${all.length}` : all.length}${on ? ` <button class="fbtn" data-b="fclear" aria-label="Clear filters">×</button>` : ''}</span></div>
          ${actSummary}${B.filt ? `<div class="trow sp">${[['all', 'All'], ['owned', L('In pantry', 'In stock')], ['shop', L('Can buy', 'Affordable')]].map(([v, n]) => `<button class="fbtn ${F.own === v ? 'on' : ''}" data-a="fown" data-v="${v}">${n}</button>`).join('')}${roles.length ? `<span class="sep"></span>${roles.map((x) => `<button class="fbtn ${F.role === x ? 'on' : ''}" data-b="frole" data-v="${esc(x)}">${esc(x)}</button>`).join('')}` : ''}</div>
          ${species.length > 1 ? (() => { const cap = 4, shown = B.fmore ? species : species.filter((x, i) => i < cap || x === F.sp), rest = species.length - shown.length;
            return `<div class="trow sp">${shown.map((x) => `<button class="fbtn ${F.sp === x ? 'on' : ''}" data-b="fsp" data-v="${x}">${esc(REF[x].name)}</button>`).join('')}${rest > 0 || B.fmore ? `<button class="fbtn more" data-b="fmore">${B.fmore ? L('Fewer ▴', 'Fewer ▴') : `+${rest} ${L('more animals ▾', 'more lines ▾')}`}</button>` : ''}</div>`; })() : ''}` : ''}</div>`;
      }
      const note = hs.slot === 'ext' ? `<div class="bnote">${ti ? `Fit up to ${extSlots(s.loadout)} extensions. Bigger bodies have more sockets.` : `Pack up to ${EXT_SLOTS} extras. Pick one to put it in or take it out.`}</div>` : '';
      const lkey = [hs.slot, B.sort, B.q, JSON.stringify(hs.filt), JSON.stringify(B.fold || {})].join('|'), fresh = B.lkey !== undefined && B.lkey !== lkey; B.lkey = lkey;
      body = `<div class="parts blist ${fresh ? 'fresh' : ''}" id="blist">${note}${this.listHtml(list)}</div><div class="bpos" id="bpos" aria-hidden="true"></div>`;
    }
    return { rail, mainHtml: `<div class="bhead ${nS >= 3 ? 'two' : ''}">${slots}${more}${menu}</div>${tools}${body}` };
  }
  _hintInner() {
    const s = this.app.save, B = this.hs().b, tut = s.tut || (s.tut = {});
    if (B.hide) return `<button class="fbtn on" data-b="hide">${L('Show the panels (H)', 'Show panels (H)')}</button>`;
    const showCoach = !tut.hangarHint && !B.drawer && tut.hangarTour;
    return `${showCoach ? `<span class="coach">${L('Drag to turn · click a part to pick it', 'Drag to rotate · click a part to select it')} <button class="fbtn" data-b="hintok">${L('Got it', 'OK')}</button></span>` : ''}<button class="fbtn" data-b="hide" data-tip="${L('Tuck the panels away and look at the frame', 'Hide the panels and look at the frame')}">${L('Hide panels (H)', 'Hide panels (H)')}</button><button class="fbtn" data-b="view" data-tip="${L('Turn it back to face you', 'Reset the view')}">${L('Face me (R)', 'Reset (R)')}</button><button class="fbtn" data-b="range" data-tip="${L('Try this outfit on some practice dummies. Nothing is spent or earned.', 'Try this build against dummies. Nothing is spent or earned.')}">${L('Test kitchen', 'Test range')}</button>`;
  }
  _goInner() {
    const s = this.app.save, B = this.hs().b, st = computeStats(s.loadout);
    const nC = B.undo.length, spent = (B.bought || []).reduce((a, x) => a + (x.price || 0), 0);
    const sum = !nC && !spent ? '' : `<div class="panel bsum" id="bsum"><span>${nC} ${nC === 1 ? L('change', 'change') : L('changes', 'changes')}${spent ? ` · <i class="coin"></i>${spent.toLocaleString()} ${L('spent', 'spent')}` : ''}</span><button class="fbtn" data-b="undo" ${nC ? '' : 'disabled'} data-tip="${L('Put back the last change (Z). Anything bought on this visit goes back for what you paid.', 'Undo the last change (Z). Parts bought this visit are refunded in full.')}">↶ ${L('Undo', 'Undo')}</button></div>`;
    return `${B.ask ? `<div class="panel bask">${esc(B.ask)}<span class="brw"><button class="fbtn on" data-b="askkeep">${L('Keep and go', 'Save and go')}</button><button class="fbtn" data-b="askgo">${L('Go anyway', 'Go anyway')}</button><button class="fbtn" data-b="askno">${L('Stay', 'Stay')}</button></span></div>` : ''}${sum}<button class="btn ${st.valid ? '' : 'warn'}" data-b="go" ${B.ask ? '' : `data-tip="${L('On to the order sheet, to choose where this outfit is going.', 'On to the manifest, to choose where this build deploys.')}"`}>${st.valid ? '' : '⚠ '}${L('Choose an order', 'Choose a mission')} ▸</button>`;
  }
  _bindHub(hub) {
    if (/** @type {any} */ (hub)._bBound) return;
    /** @type {any} */ (hub)._bBound = 1;
    hub.addEventListener('pointermove', (e) => {
      this._dx = e.clientX - (this._px || e.clientX);
      this._dy = e.clientY - (this._py || e.clientY);
      this._px = e.clientX;
      this._py = e.clientY;
      this._actAt = performance.now();
    }, { passive: true });
    hub.addEventListener('click', (e) => this._click(e));
    hub.addEventListener('mouseover', (e) => this._over(e, true));
    hub.addEventListener('mouseout', (e) => this._over(e, false));
    hub.addEventListener('focusin', (e) => { if (document.body.classList.contains('navkeys')) this._over(e, true); });
    hub.addEventListener('input', (e) => this._input(e));
    hub.addEventListener('change', (e) => this._change(e));
  }
  _pulsePos() {
    const bl = document.getElementById('bleft'); if (!bl) return;
    bl.classList.add('scrolling'); clearTimeout(this._scT);
    this._scT = setTimeout(() => { const n = document.getElementById('bleft'); if (n) n.classList.remove('scrolling'); }, 700);
  }
  render(hub) {
    const s = this.app.save, B = this.hs().b, tut = s.tut || (s.tut = {});
    const { rail, mainHtml } = this._leftParts();
    hub.append(el(`<div class="panel bleft ${B.hide ? 'away' : ''}" id="bleft"><div class="brail">${rail}</div><div class="bmain">${mainHtml}</div></div>`));
    if (B.drawer) hub.append(el(this.drawerHtml()));
    hub.append(el(`<div class="bright ${B.hide ? 'away' : ''} ${B.sx ? '' : 'mini'}" id="bright"><div class="panel bdetail" id="bdetail"></div><div class="panel bsheet sheet" id="sheet"></div></div>`));
    hub.append(el(`<div class="bhint ${B.drawer ? 'under' : ''}" id="bhint">${this._hintInner()}</div>`));
    hub.append(el(`<div class="bmark hidden" id="bmark"><i></i><span></span></div>`));
    hub.append(el(`<div class="btabs panel hidden" id="btabs"></div>`));
    hub.append(el(`<div class="btip panel hidden" id="btip"></div>`));
    hub.append(el(`<div class="deploybar bgo" id="bgo">${this._goInner()}</div>`));
    if (!tut.hangarTour && !B.hide) hub.append(el(this.tourHtml()));
    this._actAt = performance.now();
    this._bindHub(hub);
    this._kickThumbs();
    if (B.drawer === 'outfits') setTimeout(() => this._fillThumbs(), 30);
    setTimeout(() => { this._placeTour(); }, 40);
  }
  refresh() {
    const hub = document.getElementById('hub'), bleft = document.getElementById('bleft');
    if (!hub || !bleft) { this.ui.clearScreen(); return; }
    const hs = this.hs(), B = hs.b, s = this.app.save, tut = s.tut || (s.tut = {});
    const prevBl = document.getElementById('blist'), prevScroll = prevBl && B.at === hs.slot ? prevBl.scrollTop : null;
    const { rail, mainHtml } = this._leftParts();
    bleft.classList.toggle('away', !!B.hide);
    const rEl = /** @type {any} */ (bleft.querySelector('.brail')), mEl = bleft.querySelector('.bmain');
    if (rEl && rEl._hpHtml !== rail) { rEl._hpHtml = rail; rEl.innerHTML = rail; }
    if (mEl) mEl.innerHTML = mainHtml;
    const brEl = document.getElementById('bright'); if (brEl) brEl.classList.toggle('away', !!B.hide);
    const oldDr = document.getElementById('bdrawer'); if (oldDr) oldDr.remove();
    if (B.drawer) hub.append(el(this.drawerHtml()));
    const hintEl = /** @type {any} */ (document.getElementById('bhint') || hub.querySelector('.bhint'));
    if (hintEl) { hintEl.classList.toggle('under', !!B.drawer); const hi = this._hintInner(); if (hintEl._hpHtml !== hi) { hintEl._hpHtml = hi; hintEl.innerHTML = hi; } }
    const goEl = /** @type {any} */ (document.getElementById('bgo') || hub.querySelector('.bgo'));
    if (goEl) { const gi = this._goInner(); if (goEl._hpHtml !== gi) { goEl._hpHtml = gi; goEl.innerHTML = gi; } }
    const oldTour = document.getElementById('bcoach'); if (oldTour) oldTour.remove();
    for (const n of document.querySelectorAll('.tourat')) n.classList.remove('tourat');
    if (!tut.hangarTour && !B.hide) hub.append(el(this.tourHtml()));
    const tipEl = document.getElementById('btip'); if (tipEl) tipEl.classList.add('hidden');
    const fitLayoutK = `${B.hide ? 1 : 0}|${B.drawer || ''}|${window.innerWidth}x${window.innerHeight}`;
    if (this._fitLayoutK !== fitLayoutK) { this._fitLayoutK = fitLayoutK; this.fitT = 0; }
    this._renderAt = performance.now();
    this.sheet();
    const newBl = document.getElementById('blist');
    if (newBl && prevScroll) newBl.scrollTop = prevScroll;
    this._kickThumbs();
    if (B.drawer === 'outfits') setTimeout(() => this._fillThumbs(), 20);
    if (!tut.hangarTour && !B.hide) setTimeout(() => this._placeTour(), 20);
  }
  tourHtml() {
    const B = this.hs().b, i = B.tour || 0, ti = Theme.idx;
    const T = [
      [L('1 of 3 · Pick a spot', '1/3 · PICK A SLOT'), L('These are the places on your frame. Pick one, or click that part of the frame itself.', 'These are the slots on the frame. Pick one here, or click that part of the frame.'), '.bslots'],
      [L('2 of 3 · Try things on', '2/3 · TRY A PART'), L('Point at anything on the list to try it on. Click to wear what is yours, or press Buy right on the row.', 'Hover any part to preview it. Click to equip what you own, or press Buy right on the row.'), '#blist'],
      [L('3 of 3 · Mind the room', '3/3 · CHECK CAPACITY'), ti ? 'Power must stay under its limit. Load may run a little past its mark at a steep cost in speed, turning and dash; past the striped zone the frame cannot deploy. Changes show here as you hover.' : 'Appetite must stay under its limit. Portion may run a little past its mark, and the frame gets slow and clumsy for it; past the striped part it cannot go out. Changes show here as you point.', '.capb'],
    ][i];
    return `<div class="panel bcoach" id="bcoach" data-at="${T[2]}" role="dialog" aria-label="${esc(T[0])}"><b>${esc(T[0])}</b><p>${esc(T[1])}</p><span class="brw"><button class="fbtn on" data-b="tournext">${i < 2 ? L('Next', 'Next') : L('Done', 'Done')}</button><button class="fbtn" data-b="tourskip">${L('Skip', 'Skip')}</button></span></div>`;
  }
  _placeTour() {
    const c = document.getElementById('bcoach'); if (!c || !c.dataset.at) return; const a = document.querySelector(c.dataset.at); if (!a) return;
    const bl = document.getElementById('bleft'), br = document.getElementById('bright');
    const hostR = (c.dataset.at === '.bslots' || c.dataset.at === '#blist') && bl ? bl.getBoundingClientRect() : br ? br.getBoundingClientRect() : a.getBoundingClientRect();
    const r = a.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, cw = c.offsetWidth, ch = c.offsetHeight;
    const right = hostR.right + 12 + cw < W;
    c.style.left = clamp(right ? hostR.right + 12 : hostR.left - cw - 12, 8, W - cw - 8) + 'px'; c.style.top = clamp(r.top, 8, H - ch - 8) + 'px'; c.classList.toggle('lft', !right);
    // Never over the frame. Beside the parts panel it keeps to the top corner of the stage (the frame stands lower and further
    // right); for the sheet it lies inside the right-hand column, under the lines it is talking about.
    const besideParts = (c.dataset.at === '.bslots' || c.dataset.at === '#blist') && !!bl;
    c.classList.remove('under'); c.style.width = '';
    if (besideParts) { // anchored inside the parts panel: under the slot tabs for step 1, along the foot of the list for step 2
      c.style.width = Math.round(r.width) + 'px'; const ch1 = c.offsetHeight;
      const wantL = Math.round(r.left), wantT = clamp(c.dataset.at === '#blist' ? r.bottom - ch1 - 6 : r.bottom + 6, 8, H - ch1 - 8);
      c.style.left = wantL + 'px'; c.style.top = wantT + 'px'; c.classList.add('under');
    }
    else if (br && br.classList.contains('mini')) { c.style.width = Math.round(hostR.width) + 'px'; const ch2 = c.offsetHeight; c.style.left = clamp(hostR.left, 8, W - hostR.width - 8) + 'px'; c.style.top = clamp(r.bottom + 10, 8, H - ch2 - 8) + 'px'; c.classList.add('under'); }
    for (const n of document.querySelectorAll('.tourat')) n.classList.remove('tourat'); a.classList.add('tourat');
    // The panels slide in after the first placing: look once more shortly, and place again only if the anchor has moved.
    const was = Math.round(r.left) + ',' + Math.round(r.top); clearTimeout(this._tourT);
    this._tourT = setTimeout(() => { const q = a.isConnected ? a.getBoundingClientRect() : null; if (q && Math.round(q.left) + ',' + Math.round(q.top) !== was) this._placeTour(); }, 520);
  }
  _fillLooks() { this._kickThumbs(); }
  _swatchKey(id) {
    const s = this.app.save;
    return 'sw' + Theme.idx + id + (Theme.idx ? JSON.stringify(s.paint) : 'cozy') + s.loadout.core;
  }
  _madeSwatch(id) { return this.thumbs.get(this._swatchKey(id)) || ''; }
  swatch(id) {
    const m = this.app.showMech, k = this._swatchKey(id); let u = this.thumbs.get(k); if (u !== undefined) return u;
    u = '';
    try {
      setSkinPat((/** @type {any} */ (PARTS[id]) || {}).pat ?? -1);
      const b = new Builder({ ...BASE_PAL, ...((m && m.pal) || {}) }), mat = this._swMat || (this._swMat = toonMat());
      b.box('S', 1, 0.2, 1, 0, 0, 0);
      u = shootSwatch(b.build(mat), 3.2) || '';
    } catch (e) { report('hangarUi:swatch', e); } finally { setSkinPat(-1); }
    this.thumbs.set(k, u);
    return u;
  }
  pic(it) { return it.type === 'pilot' ? pilotThumb(it.id) : it.type !== 'part' ? '' : it.p.kind === 'pattern' ? this.swatch(it.id) : thumb(it.id, this.app.save.paint); }
  _imgHtml(kind, id, cls, eager = true) {
    const useCache = eager || this.app.hold;
    if (kind === 'pilot') {
      const u = this.app.hold ? pilotThumb(id) : useCache ? madePilotThumb(id) : '';
      return `<img class="${cls}" src="${u || BLANK_IMG}" alt=""${u ? '' : ` data-pth="${id}"`}>`;
    }
    if (kind === 'pattern') {
      const u = this.app.hold ? this.swatch(id) : useCache ? this._madeSwatch(id) : '';
      return `<img class="${cls}" src="${u || BLANK_IMG}" alt="" data-sw="${id}"${u ? '' : ` data-needsw="${id}"`}>`;
    }
    if (kind === 'part' && hasThumb(id)) {
      const u = this.app.hold ? thumb(id, this.app.save.paint) : useCache ? madeThumb(id, this.app.save.paint) : '';
      return `<img class="${cls}" src="${u || BLANK_IMG}" alt=""${u ? '' : ` data-th="${id}"`}>`;
    }
    return cls === 'th' ? '<span class="th"></span>' : '';
  }
  _kickThumbs() {
    if (this._thRaf || this.app.hold) return;
    this._thRaf = requestAnimationFrame(() => this._pumpThumbs());
  }
  _visThumbQueue() {
    const bleft = document.getElementById('bleft');
    if (!bleft) return null;
    const hub = document.getElementById('hub') || bleft;
    const hi = [...hub.querySelectorAll('#bleft .bslots img[data-th], #bleft .bslots img[data-pth], #bdetail img[data-th], #bdetail img[data-pth], #bdetail img[data-needsw]')];
    const bl = document.getElementById('blist');
    const lo = bl ? [...bl.querySelectorAll('img[data-th], img[data-pth], img[data-needsw]')] : [];
    const inView = [], outView = [];
    if (bl && lo.length) {
      const top = bl.scrollTop - 80, bot = bl.scrollTop + bl.clientHeight + 140, off = bl.offsetTop;
      for (const img of lo) {
        const row = /** @type {HTMLElement | null} */ (img.parentElement);
        const y = row ? row.offsetTop - off : 0;
        if (y >= top && y <= bot) inView.push(img); else outView.push(img);
      }
    }
    return { bleft: hub, hi, inView, outView };
  }
  _renderThumbEl(/** @type {HTMLElement} */ bleft, /** @type {HTMLImageElement} */ img, paint) {
    const thId = img.dataset.th, pId = img.dataset.pth, swId = img.dataset.needsw;
    if (thId) {
      const u = thumb(thId, paint);
      for (const m of bleft.querySelectorAll(`img[data-th="${thId}"]`)) { /** @type {HTMLImageElement} */ (m).src = u || BLANK_IMG; m.removeAttribute('data-th'); }
    } else if (pId) {
      const u = pilotThumb(pId);
      for (const m of bleft.querySelectorAll(`img[data-pth="${pId}"]`)) { /** @type {HTMLImageElement} */ (m).src = u || BLANK_IMG; m.removeAttribute('data-pth'); }
    } else if (swId) {
      const u = this.swatch(swId);
      for (const m of bleft.querySelectorAll(`img[data-needsw="${swId}"]`)) { /** @type {HTMLImageElement} */ (m).src = u || BLANK_IMG; m.removeAttribute('data-needsw'); }
    }
  }
  // Pre-fills visible slot/list thumbnails while the screen is covered by a closed transition door (#door-wipe.held / #layer-wipe.held).
  prewarmStep(budgetMs = 22) {
    if (!this.on) return false;
    const t0 = performance.now();
    if (warmThumbRenderer() && performance.now() - t0 >= budgetMs) return true;
    const q = this._visThumbQueue();
    if (!q) return false;
    const queue = [...q.hi, ...q.inView];
    if (!queue.length) return false;
    const paint = this.app.save.paint;
    let i = 0;
    while (i < queue.length) {
      if (i > 0 && performance.now() - t0 >= budgetMs) break;
      const n = /** @type {HTMLImageElement} */ (queue[i++]);
      if (!n.dataset.th && !n.dataset.pth && !n.dataset.needsw) continue;
      this._renderThumbEl(q.bleft, n, paint);
    }
    const after = this._visThumbQueue();
    return !!(after && (after.hi.length || after.inView.length));
  }
  _pumpThumbs() {
    this._thRaf = 0;
    if (!this.on) return;
    // Never steal main-thread frame time while the doorway / layer shutter is animating open, or on the exact frame renderHub() rebuilt the DOM.
    if (document.getElementById('door-wipe') || document.getElementById('layer-wipe')) {
      if (!this._wipeWaitT) {
        this._wipeWaitT = setTimeout(() => { this._wipeWaitT = 0; this._kickThumbs(); }, 90);
      }
      return;
    }
    if (performance.now() - (this._renderAt || 0) < 36) { this._kickThumbs(); return; }
    if (warmThumbRenderer()) { this._kickThumbs(); return; }
    const t0 = performance.now(), s = this.app.save, paint = s.paint;
    const q = this._visThumbQueue();
    if (!q) return;
    const { bleft, hi, inView, outView } = q;
    const renderImg = (/** @type {HTMLImageElement} */ img) => this._renderThumbEl(bleft, img, paint);
    const queue = [...hi, ...inView];
    if (queue.length) {
      if (this._pressing || this._hiT || this._pvT || (t0 - (this._actAt || 0) < 240 && !hi.length)) { this._kickThumbs(); return; }
      if (this._thSkip) { this._thSkip = 0; this._kickThumbs(); return; }
      this._thSkip = 1;
      renderImg(/** @type {HTMLImageElement} */ (queue[0]));
      this._kickThumbs();
      return;
    }
    if (this._bestWork) {
      if (this._pressing || this._hiT) { this._kickThumbs(); return; }
      const bw = this._bestWork;
      while (bw.i < bw.parts.length) {
        const p = bw.parts[bw.i++];
        const S = sheetStats({ ...bw.lo, [bw.slot]: p.id }, bw.pilot, bw.exts);
        if (!S.overweight && !S.overpower) {
          for (const blk of BLOCKS) for (const r of blk.rows) {
            const v = S[r.k];
            if (!Number.isFinite(v)) continue;
            if (bw.out[r.k] === undefined || (r.low ? v < bw.out[r.k] : v > bw.out[r.k])) bw.out[r.k] = v;
          }
        }
        if (performance.now() - t0 >= 1.8) break;
      }
      if (bw.i >= bw.parts.length) {
        if (!this._bestMap) this._bestMap = new Map();
        this._bestMap.set(bw.slot, bw.out);
        this._bestWork = null;
        if (this.hs().slot === bw.slot) this._applyBestMarks(bw.out);
      }
      this._kickThumbs();
      return;
    }
    if (this.app.dragging || this._pressing || this._pvT || this._hiT) return;
    if (outView.length) {
      if (t0 - (this._actAt || 0) >= 650 && ((this._warmSkip = ((this._warmSkip || 0) + 1) & 3) === 0)) {
        renderImg(/** @type {HTMLImageElement} */ (outView[0]));
      }
      this._kickThumbs();
      return;
    }
    if (!this._warmIds) this._warmIds = [...PART_LIST.filter((p) => hasThumb(p.id)).map((p) => 'p:' + p.id), ...PILOT_LIST.map((p) => 'd:' + p.id)];
    const W = this._warmIds, wKey = Theme.idx + '|' + (Theme.idx ? JSON.stringify(paint) : 'cozy');
    if (this._warmKey !== wKey) { this._warmKey = wKey; this._warmAt = 0; }
    let at = this._warmAt || 0;
    if (at >= W.length) return;
    if (t0 - (this._actAt || 0) < 650 || ((this._warmSkip = ((this._warmSkip || 0) + 1) & 3) !== 0)) {
      this._kickThumbs();
      return;
    }
    while (at < W.length) {
      const item = W[at++], id = item.slice(2);
      if (item[0] === 'p') {
        if (madeThumb(id, paint)) continue;
        thumb(id, paint);
      } else {
        if (madePilotThumb(id)) continue;
        pilotThumb(id);
      }
      break;
    }
    this._warmAt = at;
    if (at < W.length) this._kickThumbs();
  }
  rowHtml(it, i, sortKey) {
    const s = this.app.save, B = this.hs().b, slot = this.hs().slot, look = slot === 'pattern' || slot === 'hat' || slot === 'flair'; let c = it.type === 'part' ? this.chips(it.p) : [], lead = null, priceLed = false;
    if (it.type === 'part' && this.all && this.all.length > 6) {
      const sk = sortKey || this.sortNow(it.p.kind, this.all);
      if (sk === 'stat' || sk === 'weight') { lead = c.find((x) => x.id === (sk === 'stat' ? 'main' : 'weight')) || (sk === 'weight' ? { k: L('Portion', 'Load'), v: it.p.weight || 0 } : { k: L('Ready every', 'Cooldown'), v: '–' }); c = c.filter((x) => x !== lead); }
      else if (sk === 'role') { const r = roleOf(it.p); lead = { k: L('Kind', 'Role'), v: r ? r[Theme.idx] : '–' }; }
      else if (it.owned) lead = { k: 'Price', v: it.price.toLocaleString() };
      else priceLed = true;
    }
    c = lead ? [{ ...lead, srt: true }, ...pickRowChips(c, 2)] : pickRowChips(c, 3);
    const desc = `<span class="bc one">${esc(it.desc)}</span>`, chips = c.map((x) => this.chipHtml(x, false)).join('');
    const mid = it.type === 'pilot' ? `<span class="bc">[${esc(keyName((s.settings.binds || DEFAULT_BINDS).special))}] <b>${esc(it.p.special[Theme.idx])}</b> · ${it.p.cd}s · ${esc(it.p.passive[Theme.idx])}</span>` : it.type === 'ext' ? desc : look || c.length <= (lead ? 1 : 0) ? chips + desc : chips;
    const eager = i < 20 || !!it.eq;
    const thImg = it.type === 'pilot' ? this._imgHtml('pilot', it.id, 'th', eager) : it.type === 'part' ? this._imgHtml(it.p.kind === 'pattern' ? 'pattern' : 'part', it.id, 'th', eager) : '<span class="th"></span>';
    const t = it.type === 'part' && it.owned && it.p.forms ? tierOf(it.id) : 0;
    const tStar = t ? ` <em class="tstars ${it.eq && t < 3 && s.scrap >= tierCost(it.p, t) ? 'up' : ''}">${'★'.repeat(t)}${'☆'.repeat(3 - t)}</em>` : '';
    const other = PAIRED_SLOT[slot], pSide = other && it.type === 'part' && !isDefaultSlotPart(other, it.id) && s.loadout[other] === it.id ? ` <em class="pside" title="${esc(otherSideLabel(slot, Theme.idx))}">${/l$/.test(other) ? 'L' : 'R'}</em>` : '';
    return `<button class="prow ${look ? 'look' : ''} ${it.eq ? 'eq' : ''} ${B.sel === it.id ? 'sel' : ''} ${B.pop === it.id ? 'pop' : ''} ${!it.owned && s.scrap < it.price ? 'cant' : ''}" data-b="row" data-v="${it.id}" data-i="${i}">${thImg}<span class="nm">${esc(it.name)}${tStar}${pSide}${it.type === 'part' && this.isNew(it.id) ? ' <i class="new">NEW</i>' : ''}</span>${this.badge(it, priceLed, true)}<span class="ks">${mid}</span></button>`;
  }
  detail(deferFit = false) {
    const box = document.getElementById('bdetail'); if (!box) return;
    const s = this.app.save, hs = this.hs(), B = hs.b, ti = Theme.idx, list = this.list || [], styleSlot = groupOf(hs.slot) === 'style';
    const it = list.find((x) => x.id === B.hov) || list.find((x) => x.id === B.sel) || list.find((x) => x.eq) || list[0];
    if (!it) { box.className = 'panel bdetail empty'; box.innerHTML = ''; return; }
    const p = it.p, extra = [], other = PAIRED_SLOT[hs.slot];
    let chips = '', act = '', purse = '';
    if (it.type === 'part') {
      const pChips = styleSlot ? [] : this.chips(p);
      chips = pChips.map((x) => this.chipHtml(x, true)).join('');
      const r = roleOf(p); if (r) extra.push(`<span class="tg role">${L('Kind', 'Role')}: ${esc(r[ti])}${p.def ? ` · ${esc(DEF_TEXT[p.def].n[ti])} +${p.defPts}` : ''}</span>`);
      else if (p.def) extra.push(`<span class="tg role">${esc(DEF_TEXT[p.def].n[ti])} +${p.defPts}</span>`);
      if (p.res) extra.push(`<span class="tg hi">${L('Shrugs off', 'Resists')} ${esc(Object.keys(p.res).map((k) => `${RES_TEXT[k].d[ti]} −${Math.round(p.res[k] * 100)}%`).join(', '))}</span>`);
      for (const a of this.against(p)) extra.push(`<span class="tg ${a.weak ? '' : 'hi'}">${esc(a.k)}: ${esc(a.v)}</span>`);
      if (limbText(p.id)) extra.push(`<span class="tg hi">${esc(limbText(p.id, ti))}</span>`);
      if (headSigText(p.id, ti)) extra.push(`<span class="tg hi">${esc(headSigText(p.id, ti))}</span>`);
      if (frameText(p, ti)) extra.push(`<span class="tg hi">${esc(frameText(p, ti))}</span>`);
      if (p.sig && p.sigKey) extra.push(`<span class="tg hi">${esc(voc(p.sig))}: ${esc(voc(SIG_DESC[p.sigKey] || ''))}</span>`);
      if (p.forms) { const t = tierOf(p.id); extra.push(`<span class="tg">${esc(p.forms[t] || '')} ${'★'.repeat(t)}${'☆'.repeat(3 - t)}</span>`); }
      if (p.traits || p.kind === 'head' || p.kind === 'core') {
        const now = this._baseStats(), then = it.eq ? now : sheetStats({ ...s.loadout, [hs.slot]: it.id }, s.pilot, s.exts);
        for (const t of p.traits || []) {
          if (!TRAITS[t]) continue;
          const a = (now.sets.find((x) => x.t === t) || { n: 0 }).n;
          const b = then.sets.find((x) => x.t === t) || { n: 0, k: 0 };
          const line = formatSetLine(t, b.n, b.k, a, ti, voc);
          if (line) extra.push(`<span class="tg set ${b.k ? 'hi' : ''}">${esc(line)}</span>`);
        }
        if (then.kit && !now.kit) extra.push(`<span class="tg hi">${L('Matching set! +5% health, +10% refill', 'FULL KIT +5% hull, +10% regen')}</span>`);
      }
      const t = p.forms ? tierOf(p.id) : 3;
      if (it.eq && p.forms && t < 3) {
        const cost = tierCost(p, t);
        act += `<button class="fbtn act ${s.scrap >= cost ? 'on' : 'no'}" data-b="grow" data-v="${it.id}" data-tip="${L('Point here to preview the next form on the sheet. Click to grow it.', 'Hover to preview next tier stats on the right. Click to upgrade.')}">${L('Grow into', 'Upgrade to')} ${esc(p.forms[t + 1] || '')} · <i class="coin"></i>${cost}</button>`;
        if (s.scrap >= cost) purse = `<span class="dpurse">${L('Leaves', 'Leaves')} <i class="coin"></i>${(s.scrap - cost).toLocaleString()}</span>`;
      }
      if (other && it.owned && s.loadout[other] !== it.id) act += `<button class="fbtn" data-b="takeother" data-v="${it.id}" data-tip="${esc(`${L('Put on', 'Fit to')} ${otherSideLabel(hs.slot, ti)}`)}">${/l$/.test(other) ? L('Wear L', 'Equip L') : L('Wear R', 'Equip R')}</button>`;
      if (other && it.eq && s.loadout[hs.slot] !== s.loadout[other]) act += `<button class="fbtn" data-b="swappair" data-tip="${L('Swap left and right hands', 'Swap left and right mounts')}">⇄ ${L('Swap L/R', 'Swap L/R')}</button>`;
    } else if (it.type === 'pilot') {
      chips = `<span class="bc row"><span class="ck">[${esc(keyName((s.settings.binds || DEFAULT_BINDS).special))}] ${L('Special', 'Special')}</span><span class="cv"><b>${esc(p.special[ti])}</b> <i class="dl">${p.cd}s</i></span></span><span class="bc row"><span class="ck">${L('Always', 'Passive')}</span><span class="cv"><b>${esc(p.passive[ti])}</b></span></span>`;
    } else if (it.type === 'ext') {
      const cap = extSlots(s.loadout);
      chips = `<span class="bc row"><span class="ck">${L('Pockets used', 'Sockets used')}</span><span class="cv"><b>${s.exts.length}/${cap}</b></span></span>`;
    }
    if (!it.eq) {
      act = `<button class="fbtn act ${it.owned || s.scrap >= it.price ? 'on' : 'no'}" data-b="take" data-v="${it.id}">${it.owned ? (it.type === 'ext' ? L('Pack it', 'Fit it') : L('Wear it', 'Equip')) : `${L('Buy and wear', 'Buy and equip')} · <i class="coin"></i>${it.price.toLocaleString()}`}</button>` + act;
      if (!it.owned && s.scrap >= it.price) {
        purse = `<span class="dpurse" tabindex="0" data-tip="${esc(L('What remains in your jar after buying. Anything bought on this visit can be handed back for full price before you leave.', 'Scrap left after purchase. Refundable at full price until you leave the bay.'))}">${L('Leaves', 'Leaves')} <i class="coin"></i>${(s.scrap - it.price).toLocaleString()} · ${L('free return', 'refundable')}</span>`;
      }
    } else if (it.type === 'ext') {
      act = `<button class="fbtn act" data-b="take" data-v="${it.id}">${L('Take it out', 'Remove')}</button>` + act;
    }
    if (it.type === 'part' && !styleSlot) act += `<button class="fbtn cmpb ${B.pin === it.id ? 'on' : ''}" data-b="pin" data-v="${it.id}" aria-label="${B.pin === it.id ? L('Unpin', 'Unpin') : L('Compare', 'Compare')}" data-tip="${B.pin === it.id ? L('Put it down again (C)', 'Unpin (C)') : L('Compare: hold this one up beside another (C)', 'Compare: pin this against another (C)')}">⇄<span> ${B.pin === it.id ? L('Unpin', 'Unpin') : L('Compare', 'Compare')}</span></button>`;
    const bt = (B.bought || []).find((x) => x.id === it.id);
    if (bt) act += `<button class="fbtn" data-b="sell" data-v="${it.id}" data-tip="${L('Bought on this visit, so the shop takes it back for what you paid. Once you leave the kitchen it is yours for good.', 'Bought this visit: returnable at full price until you leave the bay.')}">${L('Hand it back', 'Return')} · +<i class="coin"></i>${bt.price.toLocaleString()}</button>`;
    const why = this.reason(it).map((x) => `<div class="why" tabindex="0" data-tip="${esc(x)}">⚠ ${esc(x)}</div>`).join('');
    const pinned = it.type === 'part' && B.pin && PARTS[B.pin] && PARTS[B.pin].kind === p.kind ? PARTS[B.pin] : null;
    const pin = pinned && B.pin !== it.id ? this.compare(pinned, p) : '';
    const pinBar = pinned ? `<div class="bpin">📌 <span><b>${esc(pinned.name[ti])}</b> ${B.pin === it.id ? L('is held up. Point at another.', 'pinned. Pick another.') : '→'}</span><button class="fbtn" data-b="pin" data-v="${B.pin}">${L('Unpin', 'Unpin')}</button></div>` : '';
    const activePv = this.activePreviewId();
    const previewing = it.type === 'part' && !it.eq && activePv === it.id;
    const big = it.type === 'pilot' ? this._imgHtml('pilot', it.id, 'bigth') : it.type === 'part' ? this._imgHtml(it.p.kind === 'pattern' ? 'pattern' : 'part', it.id, 'bigth') : '';
    this.trying = previewing ? it.name : '';

    const slLabel = hs.slot === 'pilot' ? L('Driver', 'Pilot') : hs.slot === 'ext' ? `${L('Extras', 'Extensions')} ${s.exts.length}/${extSlots(s.loadout)}` : SLOT_LABEL[hs.slot] ? SLOT_LABEL[hs.slot][ti] : '';
    const stPill = !it.eq && activePv === it.id ? `<span class="pv">${B.hov ? L('Trying', 'PREVIEW') : L('Held', 'SELECTED')}</span>` : '';
    const slotHead = slLabel ? `<div class="dslot"><span>${esc(slLabel)}</span>${stPill}</div>` : '';

    let impactHtml = '';
    if (!styleSlot && !pin) {
      const growMode = !!(it.type === 'part' && it.eq && p.forms && tierOf(it.id) < 3);
      const pv = previewBuildStats(s, hs.slot, it, sheetStats, ti, growMode);
      const imp = summarizeTradeoffs(s, hs.slot, it, pv.base, pv.cur, pv.droppedExts, ti, voc);
      if (imp.gains.length || imp.costs.length) {
        const gFull = imp.gains.join(' · '), cFull = imp.costs.join(' · ');
        const gShort = imp.gains.slice(0, 6).join(' · ') + (imp.gains.length > 6 ? ` (+${imp.gains.length - 6})` : '');
        const cShort = imp.costs.slice(0, 6).join(' · ') + (imp.costs.length > 6 ? ` (+${imp.costs.length - 6})` : '');
        const rows = [];
        if (imp.gains.length) rows.push(`<div class="imp up"${imp.gains.length > 6 ? ` tabindex="0" data-tip="${esc(gFull)}"` : ''}><b>▲ ${growMode ? L('Next form', 'Next tier') : L('Gains', 'Gains')}:</b> <span>${esc(gShort)}</span></div>`);
        if (imp.costs.length) rows.push(`<div class="imp dn"${imp.costs.length > 6 ? ` tabindex="0" data-tip="${esc(cFull)}"` : ''}><b>▼ ${it.type === 'ext' && it.eq ? L('If removed', 'If removed') : L('Trade-offs', 'Tradeoffs')}:</b> <span>${esc(cShort)}</span></div>`);
        else if (!growMode && !(it.type === 'ext' && it.eq)) rows.push(`<div class="imp ok"><b>✓ ${L('No downsides', 'No penalties')}</b> <span>${L('pure step up on this frame', 'clean upgrade on current build')}</span></div>`);
        impactHtml = `<div class="dsec"><h4>${growMode ? L('Next form', 'Next tier') : L('On your frame', 'Frame impact')}</h4><div class="dimpact">${rows.join('')}</div></div>`;
      }
    }
    const statsLbl = it.type === 'pilot' ? L('Driver traits', 'Pilot traits') : it.type === 'ext' ? L('Socket space', 'Socket usage') : L('Part numbers', 'Part stats');
    const statsBlk = !pin && chips ? `<div class="dsec dstats"><h4>${statsLbl}</h4><div class="dchips">${chips}</div></div>` : '';
    const tagsBlk = !pin && extra.length ? `<div class="dsec dtraits"><h4>${L('Traits & sets', 'Passives & sets')}</h4><div class="dtags">${extra.join('')}</div></div>` : '';
    const cmpBlk = pin ? `<div class="dsec"><h4>${L('Side by side', 'Comparison')}</h4>${pin}</div>` : '';

    box.className = 'panel bdetail' + (pin ? ' cmpmode' : '');
    box.innerHTML = `${slotHead}${pinBar}<div class="dbody">${big}<div class="dmain"><div class="dh"><b class="nm">${esc(it.name)}</b>${this.badge(it)}</div><div class="bflav ${it.type === 'part' ? '' : 'plain'}" tabindex="0" data-tip="${esc(it.type === 'pilot' ? `${p.special[ti]}: ${it.desc}` : it.desc)}">${esc(it.type === 'pilot' ? `${p.special[ti]}: ${it.desc}` : it.desc)}</div></div></div>${why}<div class="dact">${act}${purse}</div>${cmpBlk || impactHtml}${statsBlk}${tagsBlk}`;
    if (!deferFit) this._fitCard(box);
    this._kickThumbs();
  }
  _fitCard(box) {
    const da = box.querySelector('.dact'), b0 = da && da.firstElementChild;
    if (da && b0 && da.offsetHeight > b0.offsetHeight * 1.6) box.classList.add('f0');
  }
  compare(a, b) {
    const slot = this.hs().slot, save = this.app.save.loadout[slot];
    const of = (p) => { const q = this.app.save.loadout; q[slot] = '__none'; const c = this.chips(p); q[slot] = save; return c; };
    const A = of(a), Bc = of(b), keys = [...new Set([...A, ...Bc].map((x) => x.k))];
    const rows = keys.map((k) => {
      const x = A.find((q) => q.k === k), y = Bc.find((q) => q.k === k);
      let d = '';
      if (x && y && typeof x.a === 'number' && typeof y.a === 'number' && Math.abs(x.a - y.a) > 1e-6) {
        const diff = y.a - x.a, abs = Math.abs(diff), up = (diff > 0) !== !!y.low;
        const num = abs >= 10 || Number.isInteger(abs) ? String(Math.round(abs)) : abs.toFixed(1).replace(/\.0$/, '');
        d = `<i class="${up ? 'up' : 'dn'}">${diff > 0 ? '+' : '−'}${num}</i>`;
      }
      return `<span class="cc"><span class="k">${esc(k)}</span><span class="cv">${esc(x ? x.v : '–')} → <b>${esc(y ? y.v : '–')}</b>${d}</span></span>`;
    }).join('');
    return `<div class="cmp">${rows}</div>`;
  }
  /* Stat sheet: previews whole-frame changes for hovered/selected parts, pilots, extensions, quick-picks, and tier upgrades. */
  sheet(previewId, skipDetail = false) {
    const sheet = document.getElementById('sheet'); if (!sheet) return;
    const app = this.app, s = app.save, hs = this.hs(), B = hs.b, ti = Theme.idx, slot = hs.slot;
    if (previewId === undefined) previewId = this.activePreviewId();
    const lo0 = s.loadout, prop = B.prop && B.prop.lo;
    const base = this._baseStats();
    let pv = null, pvItem = null, cur = base;
    if (prop) {
      cur = sheetStats(prop, s.pilot, s.exts);
    } else if (this._growHov && PARTS[this._growHov]) {
      pvItem = (this.list || []).find((x) => x.id === this._growHov) || { id: this._growHov, type: 'part', p: PARTS[this._growHov], name: PARTS[this._growHov].name[ti], eq: true };
      pv = previewBuildStats(s, slot, pvItem, sheetStats, ti, true);
      if (pv.cur !== pv.base) cur = pv.cur;
    } else if (previewId) {
      pvItem = (this.list || []).find((x) => x.id === previewId)
        || (PARTS[previewId] ? { id: previewId, type: 'part', p: PARTS[previewId], name: PARTS[previewId].name[ti] }
          : PILOTS[previewId] ? { id: previewId, type: 'pilot', p: PILOTS[previewId], name: PILOTS[previewId].name[ti] }
            : EXTS[previewId] ? { id: previewId, type: 'ext', p: EXTS[previewId], name: EXTS[previewId].name[ti] } : null);
      if (pvItem) {
        pv = previewBuildStats(s, slot, pvItem, sheetStats, ti, false);
        if (pv.cur !== pv.base) cur = pv.cur;
      }
    }
    const changed = cur !== base;
    {
      const tut = s.tut || (s.tut = {});
      if (base.wstate === 'overloaded' && !tut.overHint) { tut.overHint = true; B.overNote = true; app.saveNow(); }
      let note = document.getElementById('bover'); const hub = document.getElementById('hub');
      if (B.overNote && !B.hide && hub && !document.getElementById('bcoach')) {
        if (!note) {
          const lim = Math.round((base.loadMax / Math.max(1, base.load)) * 100);
          note = el(`<div class="panel bcoach bover lft" id="bover" role="status"><b>${L('Over the mark, and that is allowed', 'OVER 100% LOAD // PERMITTED')}</b><p>${ti ? `A frame may deploy carrying up to ${lim}% of its load. Above 100% it is slower, turns wide and its dash falls short; the further over, the worse. Past ${lim}% it cannot deploy.` : `A frame may go out carrying up to ${lim}% of its portion. Above 100% it is slower, turns wide and its dash falls short; the further over, the worse. Past ${lim}% it cannot go out.`}</p><span class="brw"><button class="fbtn on" data-b="overok">${L('Got it', 'OK')}</button></span></div>`);
          note.addEventListener('click', (e) => this._click(e)); hub.append(note);
        }
        const rHost = document.getElementById('bright') || sheet;
        const r = rHost.getBoundingClientRect(); note.style.left = Math.max(8, r.left - note.offsetWidth - 12) + 'px'; note.style.top = clamp(r.top + r.height * 0.14, 8, window.innerHeight - note.offsetHeight - 8) + 'px';
      } else if (note) note.remove();
    }
    const tip = (r) => `data-tip="${esc(voc(r.tip))} ${ti ? `(Market: ${esc(r.n[0])})` : `(Other layer: ${esc(r.n[1])})`}" tabindex="0"`;
    const row = (r) => {
      const a = base[r.k], b = cur[r.k]; let v = esc(r.f(b, cur)), cls = '';
      if (Math.abs(b - a) > 1e-6) {
        const up = (b > a) !== !!r.low, bare = (x, S) => esc(r.f(x, S)).replace(/\s*[▲▼✓]+\s*$/, '');
        cls = up ? 'up' : 'dn';
        v = `<s>${bare(a, base)}</s> → <b>${bare(b, cur)}</b> ${b > a ? '▲' : '▼'}`;
      }
      const bv = best && best[r.k], mk = Number.isFinite(bv) && Math.abs(bv - a) > 1e-6 ? `<u class="mk" style="left:${clamp((bv / r.max) * 100, 0, 100)}%" title="${esc(L('Best this spot can do with what is on the list', 'Best this slot can reach with any listed part'))}: ${esc(r.f(bv, cur))}"></u>` : '';
      const pn = plain && r.n[1] !== r.n[0] ? `<small>${esc(r.n[1])}</small>` : '';
      return `<div class="srow ${cls}"><span class="k" ${tip(r)}>${esc(r.n[ti])}${pn}</span><div class="meter" data-rk="${r.k}"><i class="ghost" style="width:${clamp((Math.max(a, b) / r.max) * 100, 0, 100)}%"></i><i style="width:${clamp((Math.min(a, b) / r.max) * 100, 0, 100)}%"></i>${mk}</div><span class="v">${v}</span></div>`;
    };
    const plain = !ti && !!s.settings.plain;
    let best = null;
    if (SLOT_KIND[slot] && groupOf(slot) !== 'style') {
      const buildK = JSON.stringify(lo0) + '|' + s.pilot + '|' + s.exts.join();
      if (this._bestBuildK !== buildK) { this._bestBuildK = buildK; this._bestMap = new Map(); this._bestWork = null; }
      const map = this._bestMap || (this._bestMap = new Map());
      if (map.has(slot)) best = map.get(slot);
      else if (app.hold) {
        const o = {};
        for (const p of PART_LIST) { if (p.kind !== SLOT_KIND[slot]) continue; const S = sheetStats({ ...lo0, [slot]: p.id }, s.pilot, s.exts); if (S.overweight || S.overpower) continue; for (const blk of BLOCKS) for (const r of blk.rows) { const v = S[r.k]; if (!Number.isFinite(v)) continue; if (o[r.k] === undefined || (r.low ? v < o[r.k] : v > o[r.k])) o[r.k] = v; } }
        map.set(slot, o); best = o;
      } else {
        if (!this._bestWork || this._bestWork.slot !== slot) {
          this._bestWork = { slot, lo: { ...lo0 }, pilot: s.pilot, exts: s.exts.slice(), parts: PART_LIST.filter((p) => p.kind === SLOT_KIND[slot]), i: 0, out: {} };
        }
        this._kickThumbs();
      }
    }
    const WST = {
      light: [L('Light', 'LIGHT'), L('a touch quicker on its feet', 'speed and turning up')],
      balanced: [L('Balanced', 'BALANCED'), L('moves as the legs intend', 'nominal mobility')],
      heavy: [L('Heavy', 'HEAVY'), L('slower to get going, dash comes back later', 'speed down, dash recovery slower')],
      overloaded: [L('Over-full', 'OVERLOADED'), L('much slower, wide turns, short dashes', 'speed, turning and dash cut hard')],
      illegal: [L('Too much', 'OVER LIMIT'), L('it cannot go out like this', 'cannot deploy')],
    };
    const cap = (c) => {
      const u = cur[c.used], m = cur[c.max], u0 = base[c.used], hard = c.hard ? cur[c.hard] : m, over = u > hard, soft = !over && u > m, mark = c.hard ? (m / hard) * 100 : 0;
      const rowHtml = `<div class="srow cap ${over ? 'over' : soft ? 'soft' : ''}"><span class="k" ${tip(c)}>${over || soft ? '⚠ ' : ''}${esc(c.n[ti])}</span><div class="meter ${over ? 'over' : soft ? 'soft' : ''}${c.hard ? ' zoned' : ''}"><i style="width:${clamp((u / hard) * 100, 0, 100)}%"></i>${c.hard ? `<u class="softz" style="left:${mark}%"></u><u class="mark" style="left:${mark}%"></u>` : ''}</div><span class="v">${u !== u0 ? `<s>${u0}</s> → ` : ''}<b>${u}</b>/${m}${over ? ` <em>${L('over by', 'over by')} ${u - hard}</em>` : ''}</span></div>`;
      if (!c.hard) return rowHtml;
      const st = cur.wstate || 'balanced', st0 = base.wstate || st, W = WST[st], pct = Math.round((cur.mob || 1) * 100), pct0 = Math.round((base.mob || 1) * 100);
      return rowHtml + `<div class="wstate ws-${st}" aria-live="polite" tabindex="0" data-tip="${esc(W[0])}: ${esc(W[1])}. ${L('How quick it is on its feet next to an empty frame.', 'Mobility against an unladen frame.')}"><b>${st !== st0 ? `<s>${esc(WST[st0][0])}</s> → ` : ''}${esc(W[0])}</b>${st === 'illegal' ? '' : ` <span>${pct !== pct0 ? `${pct0}% → ` : ''}${pct}%</span>`}</div>`;
    };
    const binds = { ...DEFAULT_BINDS, ...(s.settings.binds || {}) }, P = cur.parts;
    const curPilotId = pvItem && pvItem.type === 'pilot' && PILOTS[pvItem.id] ? pvItem.id : s.pilot;
    const pilot = PILOTS[curPilotId] || PILOTS[s.pilot];
    const curExts = pv ? pv.nextExts : s.exts;
    const key = (k, what, sub) => `<span class="bkey" data-tip="${esc(k)}: ${esc(what)}${sub ? ' · ' + esc(sub) : ''}" tabindex="0"><kbd>${esc(k)}</kbd><span>${esc(what)}${sub ? ` <small>${esc(sub)}</small>` : ''}</span></span>`;
    const dashN = dashName(cur.dash.type, ti);
    const keys = [key(L('Left click', 'LMB'), P.wl.name[ti]), key(L('Right click', 'RMB'), P.wr.name[ti]), key(keyName(binds.sprint), L('Hustle', 'Sprint'), '14/s'), key(keyName(binds.dash), dashN, cur.dash.cd.toFixed(1) + 's · ' + Math.round(cur.dash.cost)), key(keyName(binds.special), pilot.special[ti], pilot.cd + 's')];
    if (P.bl && P.bl.bk !== 'none') keys.push(key(keyName(binds.packL), P.bl.name[ti], P.bl.cd ? P.bl.cd + 's' : ''));
    if (P.br && P.br.bk !== 'none') keys.push(key(keyName(binds.packR), P.br.name[ti], P.br.cd ? P.br.cd + 's' : ''));

    const tal = [], sets = [], tr = (n, d, hi) => `<div class="trait ${hi ? 'hi' : ''}"><b>${esc(n)}</b> <span>${esc(d)}</span></div>`;
    for (const id of curExts) if (EXTS[id]) tal.push(tr(EXTS[id].name[ti], EXTS[id].desc[ti], !s.exts.includes(id)));
    for (const [k, n] of Object.entries(cur.sigs || {})) { const src = [P.head, P.core].find((x) => x.sigKey === k); tal.push(tr(voc(src ? src.sig : k) + (n > 1 ? ' ×2' : ''), voc(SIG_DESC[k] || ''), true)); }
    { const hs0 = P.head && headSig(P.head.id); if (hs0) tal.push(tr(hs0.n[ti], hs0.d[ti], true)); }
    for (const x of [P.arms, P.legs]) { const g = x && limbSig(x.id); if (g) tal.push(tr(g.n, voc(g.d[ti]), true)); }
    for (const q of [cur.pairing, cur.outfitDuo, cur.optic && OPTIC[cur.optic], cur.reactor && REACTOR[cur.reactor], cur.wperk && WEIGHT_PERK[cur.wperk]]) if (q) tal.push(tr(q.n[ti], q.d[ti], true));
    const bSetMap = new Map((base.sets || []).map((q) => [q.t, q.n]));
    for (const x of cur.sets.filter((q) => q.n >= 2 && TRAITS[q.t])) {
      const prevN = bSetMap.get(x.t) ?? x.n;
      const target = x.n >= 4 ? 6 : 4, need = Math.max(0, (x.k === 0 ? 4 : 6) - x.n);
      const dMark = x.n > prevN ? ' ▲' : x.n < prevN ? ' ▼' : '';
      const effect = x.k >= 2 ? voc(TRAITS[x.t].t[1]) : x.k === 1 ? `${voc(TRAITS[x.t].t[0])} · ${need} more for 6pc` : `${need} more for 4pc: ${voc(TRAITS[x.t].t[0])}`;
      sets.push(tr(`${TRAITS[x.t].n[ti]} ${x.n}/${target}${dMark}`, effect, !!x.k));
    }
    if (cur.kit) sets.push(tr(L('Matching set', 'Full kit'), L('+5% health · +10% refill', '+5% hull · +10% regen'), true));
    if (Math.abs((cur.scrapMul || 1) - 1) > 1e-6) tal.push(tr(w('scrap'), `×${cur.scrapMul.toFixed(2)} ${L('from every order', 'from every mission')}`));
    if (Math.abs((cur.backCdMul || 1) - 1) > 1e-6) tal.push(tr(L('Pack wait', 'Back unit cooldown'), `×${cur.backCdMul.toFixed(2)}`));

    const word = (v, lo, hi, a, b, c) => (v < lo ? a : v > hi ? c : b);
    const readSrc = prop ? cur : base;
    const read = [word(readSrc.armor, 1000, 1500, L('Light', 'Light'), L('Solid', 'Solid'), L('Sturdy', 'Tough')), word(readSrc.speed, 7.5, 10, L('slow', 'slow'), L('steady', 'steady'), L('nippy', 'fast')),
      word(readSrc.reach, 18, 34, L('short reach', 'short range'), L('middling reach', 'mid range'), L('long reach', 'long range')), word(readSrc.dpsL + readSrc.dpsR, 200, 330, L('gentle servings', 'light firepower'), L('fair servings', 'fair firepower'), L('big servings', 'heavy firepower')), ...(readSrc.def && readSrc.def.type ? [DEF_TEXT[readSrc.def.type].build[ti].toLowerCase()] : [])].join(', ');
    if (cur.def && cur.def.type) tal.push(tr(DEF_TEXT[cur.def.type].build[ti], DEF_TEXT[cur.def.type].d[ti], true));
    if (resLine(cur, ti)) tal.push(tr(L('Shrugs off', 'Resists'), resLine(cur, ti).replace(/^[^:]*: /, '')));
    const grp = groupOf(slot || 'head');
    const warn = [];
    if (cur.overweight) warn.push(L('Too heavy! Those legs cannot carry all that.', 'OVERWEIGHT — legs cannot carry this load.'));
    if (cur.overpower) warn.push(L('Too hungry! The body cannot feed all that.', 'POWER DEFICIT — core output exceeded.'));
    if (pv && pv.droppedExts.length && slot === 'core') {
      warn.push(`${L('Fewer pockets: drops', 'Fewer sockets: unfits')} ${pv.droppedExts.map((id) => EXTS[id]?.name[ti] || id).join(', ')}.`);
    }
    const say = this.say && this.say.t > 0 ? tx(this.say.pair) : this.ui._tabsLine(base);

    let cmpBar = '', diffBlk = '';
    if (changed && pv && pvItem) {
      const held = !B.hov && !!B.sel && !this._growHov;
      const clr = held ? `<button class="fbtn" data-b="clearsel" data-tip="${L('Put back what you are wearing (Esc)', 'Clear preview (Esc)')}" aria-label="Clear preview">×</button>` : '';
      if (pv.mode === 'grow') {
        const nxt = pvItem.p && pvItem.p.forms ? pvItem.p.forms[tierOf(pvItem.id) + 1] || pvItem.name : pvItem.name;
        cmpBar = `<div class="scmp"><span class="pv">${L('Next form', 'NEXT TIER')}</span><span><s>${esc(pv.replacedName)}</s> → <b>${esc(nxt)}</b></span></div>`;
      } else if (pv.mode === 'remove') {
        cmpBar = `<div class="scmp"><span class="pv">${L('If removed', 'IF REMOVED')}</span><span>− <b>${esc(pvItem.name)}</b></span></div>`;
      } else if (pv.mode === 'add') {
        const rep = pv.droppedExts.length ? ` <em>(${L('replaces', 'replaces')} ${esc(EXTS[pv.droppedExts[0]]?.name[ti] || '')})</em>` : '';
        cmpBar = `<div class="scmp"><span class="pv">${held ? L('Held', 'SELECTED') : L('Trying', 'PREVIEW')}</span><span>+ <b>${esc(pvItem.name)}</b>${rep}</span>${clr}</div>`;
      } else {
        cmpBar = `<div class="scmp"><span class="pv">${held ? L('Held', 'SELECTED') : L('Trying', 'PREVIEW')}</span><span>${pv.replacedName ? `<s>${esc(pv.replacedName)}</s> → ` : '+ '}<b>${esc(pvItem.name)}</b></span>${clr}</div>`;
      }
      if (pv.mode !== 'grow') {
        const imp = summarizeTradeoffs(s, slot, pvItem, base, cur, pv.droppedExts, ti, voc);
        if (imp.abilityDiff.length) {
          const dRows = imp.abilityDiff.slice(0, 4).map((d) => `<div class="trait ${d.dir}"><b>${d.dir === 'up' ? '+' : '−'} ${esc(d.title)}</b> <span>${esc(d.detail)}</span></div>`).join('');
          diffBlk = `<div class="sblk sdiff"><h4>${L('Passives & sets', 'Passives & sets')}</h4>${dRows}</div>`;
        }
      }
    }

    const head = `<h3 class="h"><span>${esc(w('frame'))}</span>${ti ? '' : `<button class="fbtn pl ${plain ? 'on' : ''}" data-b="plain" data-tip="Show the plain name under each of the kitchen's own (Health is Hull, Pep is Energy, and so on).">Aa<span class="lg"> ${plain ? 'Plain names on' : 'Plain names'}</span><span class="sm">${plain ? ' on' : ''}</span></button>`}</h3><div class="slead${cmpBar ? ' has-cmp' : ''}"><div class="bread">${prop ? `<span class="pv">${L('suggested', 'SUGGESTED')}</span> ` : ''}${esc(read[0].toUpperCase() + read.slice(1))}.</div>${cmpBar}</div>`;
    const setsBlk = sets.length ? `<div class="sblk ssets"><h4>${L('Sets', 'Sets')}</h4>${sets.join('')}</div>` : '';
    const traits = tal.length ? `<div class="sblk"><h4>${L('Talents', 'Talents')}</h4>${tal.join('')}</div>` : '';
    const capB = `<div class="sblk capb"><h4>${L('Room to spare', 'Capacity')}</h4>${CAPS.map(cap).join('')}</div>${grp === 'style' ? '' : setsBlk}`;
    const kitB = `<div class="sblk kit"><h4>${L('At your fingertips', 'Controls')}</h4><div class="bkeys">${keys.join('')}</div></div>`;
    let mid;
    if (grp === 'style') {
      const sw = (k, label) => `<div class="lbl">${esc(label)}</div><div class="swatches">${PAINTS[k].map((c) => `<button class="swatch ${s.paint[k] === c ? 'on' : ''}" style="background:${esc(hex(c))}" data-b="paintset" data-k="${esc(k)}" data-v="${esc(c)}" aria-label="${esc(label)}"></button>`).join('')}</div>`;
      const nm = (k) => (PARTS[lo0[k]] ? PARTS[lo0[k]].name[ti] : '–');
      const paintBlk = !ti
        ? `<div class="sblk"><h4>Natural colours</h4><div class="bnote">Every food-animal part keeps the coat, shell or feathers of the creature it is modelled after. Mix and match parts to combine their colours.</div></div>`
        : slot === 'paint'
          ? `<div class="sblk"><h4>Unit colours</h4><div class="trait"><span class="pchip" style="background:${esc(hex(s.paint.A))}"></span> <b>Primary plating</b></div><div class="trait"><span class="pchip" style="background:${esc(hex(s.paint.B))}"></span> <b>Secondary plating</b></div><div class="trait"><span class="pchip" style="background:${esc(hex(s.paint.G))}"></span> <b>Sensor glow</b></div></div>`
          : `<div class="sblk paintbox">${sw('A', L('Main colour', 'Primary plating'))}${sw('B', L('Trim colour', 'Secondary plating'))}${sw('G', L('Lights', 'Sensor glow'))}</div>`;
      mid = `<div class="sblk"><h4>${L('The look', 'Finish')}</h4><div class="trait"><b>${esc(SLOT_LABEL.pattern ? SLOT_LABEL.pattern[ti] : 'Coat')}</b> <span>${esc(nm('pattern'))}</span></div><div class="trait"><b>${esc(SLOT_LABEL.hat ? SLOT_LABEL.hat[ti] : 'Hat')}</b> <span>${esc(nm('hat'))}</span></div><div class="trait"><b>${esc(SLOT_LABEL.flair ? SLOT_LABEL.flair[ti] : 'Banner')}</b> <span>${esc(nm('flair'))}</span></div><div class="bnote">${L('Zero weight and zero appetite: wear a hat and fly a banner together! Each adds +5% coin reach and draws cheers around the market.', 'Zero load and zero power draw: headgear and unit pennants may be worn together (+5% salvage pickup reach each).')}</div></div>${paintBlk}`;
    } else {
      const tunePart = SLOT_KIND[slot] && PARTS[previewId && PARTS[previewId] ? previewId : lo0[slot]];
      const tune = grp === 'tuning' ? `<div class="sblk"><h4>${L('What this spot changes', 'What this slot changes')}</h4>${slot === 'pilot' ? tr(pilot.special[ti], `${keyName(binds.special)} · ${pilot.cd}s`, true) + tr(L('Always', 'Passive'), pilot.passive[ti]) : slot === 'dash' ? tr(dashN, `${keyName(binds.dash)} · ${cur.dash.cd.toFixed(1)}s · ${Math.round(cur.dash.cost)} ${w('energy')}`, true) : slot === 'ext' && pvItem && EXTS[pvItem.id] ? tr(pvItem.name, EXTS[pvItem.id].desc[ti], true) : tr(SLOT_LABEL[slot] ? SLOT_LABEL[slot][ti] : '', tunePart ? tunePart.desc[ti] : '', true)}</div>` : '';
      mid = diffBlk + tune + BLOCKS.map((b, bi) => {
        const tg = b.tag ? b.tag(cur, ti) : '', ft = b.foot ? b.foot(cur, ti) : '';
        const visRows = bi === 1 ? b.rows.filter((r) => (base[r.k] || 0) > 1e-6 || (cur[r.k] || 0) > 1e-6) : b.rows;
        const bodyRows = visRows.length ? visRows.map(row).join('') : `<div class="bnote dres">${L('No special guard fitted.', 'No active defence bonus.')}</div>`;
        return `<div class="sblk"><h4>${esc(b.n[ti])}${tg ? ` <em class="dtype">${esc(tg)}</em>` : ''}</h4>${bodyRows}${ft ? `<div class="bnote dres" tabindex="0" data-tip="${esc(ft)}">${esc(ft)}</div>` : ''}</div>`;
      }).join('');
    }
    const pg = B.spage === 'kit' ? 'kit' : 'num', nT = tal.length;
    const sheetAny = /** @type {any} */ (sheet);
    // the sheet is a short summary (room to spare, one line per block) until asked for in full: the frame keeps half the screen
    { const brx = document.getElementById('bright'); if (brx) brx.classList.toggle('mini', !B.sx); sheet.classList.toggle('mini', !B.sx); }
    const sxBtn = `<button class="fbtn sxp ${B.sx ? 'on' : ''}" data-b="statsx" aria-expanded="${!!B.sx}" data-tip="${L('Show every number for this frame, or just the short summary.', 'Show the full stat sheet, or the short summary.')}">${B.sx ? L('Short summary ▴', 'Summary ▴') : L('All numbers ▾', 'Full stats ▾')}</button>`;
    const sheetHtml = `${head}${sxBtn}<div class="spages"><button class="fbtn ${pg === 'num' ? 'on' : ''}" data-b="spage" data-v="num">${L('Numbers', 'Stats')}</button><button class="fbtn ${pg === 'kit' ? 'on' : ''}" data-b="spage" data-v="kit"><span class="lg">${L('Buttons and talents', 'Controls and talents')}</span><span class="sm">${L('Buttons, talents', 'Controls, talents')}</span>${nT ? ' · ' + nT : ''}</button></div>${capB}<div class="sv num">${mid}</div><div class="sv kit">${grp === 'style' ? '' : kitB}${traits}</div>${warn.map((x) => `<div class="warnbox">⚠ ${esc(x)}</div>`).join('')}`;
    const sameSheet = sheetAny._hpHtml === sheetHtml && sheetAny._hpGrp === grp && sheetAny._hpPg === pg;
    if (!sameSheet) {
      sheetAny._hpHtml = sheetHtml; sheetAny._hpGrp = grp; sheetAny._hpPg = pg; sheetAny._hpMarked = !!best;
      sheet.innerHTML = sheetHtml;
      sheet.classList.remove('split', 'pnum', 'pkit', 'nopages');
    } else if (!best && sheetAny._hpMarked) {
      for (const u of sheet.querySelectorAll('u.mk')) u.remove();
      sheetAny._hpMarked = false;
    }
    sheet.classList.toggle('trying', changed);
    if (!this._growHov) {
      this._idleSheetH = !changed && sheet.classList.contains('mini') ? sheet.getBoundingClientRect().height : 0;
      if (sheet.style.minHeight) sheet.style.minHeight = '';
    } else if (this._idleSheetH > 0 && sheet.classList.contains('mini')) {
      sheet.style.minHeight = this._idleSheetH + 'px';
    }
    const tb = /** @type {any} */ (document.getElementById('btabs'));
    if (tb) {
      const tbHide = (changed && !this._growHov) || B.hide, tbHtml = `<b>${ti ? 'T.A.B.S.' : 'Tabs'}</b> ${esc(say)}`;
      tb.classList.toggle('hidden', tbHide);
      if (tb._hpHtml !== tbHtml) { tb._hpHtml = tbHtml; tb.innerHTML = tbHtml; }
    }
    if (!skipDetail) this.detail(true);
    const box = !skipDetail ? document.getElementById('bdetail') : null;
    const da = /** @type {HTMLElement | null} */ (box && box.querySelector('.dact')), b0 = /** @type {HTMLElement | null} */ (da && da.firstElementChild);
    const splitSheet = !sameSheet && grp !== 'style' && sheet.scrollHeight > sheet.clientHeight + 1;
    const wrapAct = !!(da && b0 && da.offsetHeight > b0.offsetHeight * 1.6);
    if (!sameSheet) {
      if (splitSheet) sheet.classList.add('split', pg === 'kit' ? 'pkit' : 'pnum');
      else if (grp === 'style') sheet.classList.add('split', 'pnum', 'nopages');
    }
    if (box && wrapAct) box.classList.add('f0');
    const bl = /** @type {any} */ (document.getElementById('blist'));
    if (bl && B.at !== slot) {
      const hadPrev = !!B.at, wantSc = B.scroll[slot] || 0;
      B.at = slot; if (wantSc > 0) bl.scrollTop = wantSc; B.kb = -1;
      const bleft = document.getElementById('bleft');
      if (hadPrev && bleft && !this.app.hold) {
        clearTimeout(this._slotSwapT);
        if (bleft.classList.contains('slot-swap')) { bleft.classList.remove('slot-swap'); void bleft.offsetWidth; }
        bleft.classList.add('slot-swap');
        this._slotSwapT = setTimeout(() => { if (bleft.isConnected) bleft.classList.remove('slot-swap'); }, 165);
      }
    }
    if (bl && !bl._sc) { bl._sc = 1; bl.addEventListener('scroll', () => { B.scroll[this.hs().slot] = bl.scrollTop; this._pulsePos(); this._kickThumbs(); }); }
    if (B.pop) setTimeout(() => { B.pop = null; }, 0);
  }
  _applyBestMarks(best) {
    const sheet = document.getElementById('sheet'); if (!sheet || !best) return;
    /** @type {any} */ (sheet)._hpMarked = true;
    const s = this.app.save, base = sheetStats(s.loadout, s.pilot, s.exts);
    for (const blk of BLOCKS) for (const r of blk.rows) {
      const m = sheet.querySelector(`.meter[data-rk="${r.k}"]`); if (!m) continue;
      const old = m.querySelector('u.mk'); if (old) old.remove();
      const bv = best[r.k], a = base[r.k];
      if (Number.isFinite(bv) && Math.abs(bv - a) > 1e-6) {
        m.append(el(`<u class="mk" style="left:${clamp((bv / r.max) * 100, 0, 100)}%" title="${esc(L('Best this spot can do with what is on the list', 'Best this slot can reach with any listed part'))}: ${esc(r.f(bv, base))}"></u>`));
      }
    }
  }

  // ---------------- outfits and quick picks ----------------
  drawerHtml() {
    const s = this.app.save, ti = Theme.idx, B = this.hs().b;
    const slots = [0, 1, 2, 3].map((i) => { const b = s.builds && s.builds[i]; let sum = L('Empty hook', 'EMPTY');
      if (b) { const st = computeStats(b.loadout); const wl = { light: L('light', 'LIGHT'), balanced: L('balanced', 'BALANCED'), heavy: L('heavy', 'HEAVY'), overloaded: L('over-full', 'OVERLOADED'), illegal: L('too much', 'OVER LIMIT') }[st.wstate] || ''; sum = `${st.valid ? (st.overloaded ? '⚠' : '✔') : '✖'} ${L('Portion', 'Load')} ${st.weight}/${st.load} (${wl}) · ${L('Appetite', 'Power')} ${st.power}/${st.powerOut}`; }
      if (!b) return `<div class="ofit empty"><span class="oth plus">+</span><span class="osum">${L('Empty hook', 'Empty slot')} ${i + 1}</span><span class="obtn"><button class="fbtn on" data-b="osave" data-v="${i}">${L('Keep current outfit here', 'Save current build here')}</button></span></div>`;
      return `<div class="ofit ${B.outfit === i ? 'on' : ''}"><span class="oth" data-oth="${i}"></span><input class="oname" data-bn="${i}" maxlength="22" value="${esc(b.name ? b.name : `${L('Outfit', 'Build')} ${i + 1}`)}" aria-label="Name"><span class="osum">${esc(sum)}</span><span class="obtn"><button class="fbtn on" data-b="oload" data-v="${i}">${L('Wear', 'Load')}</button><button class="fbtn" data-b="osave" data-v="${i}">${L('Keep current here', 'Overwrite')}</button></span></div>`; }).join('');
    // the suggestion spelled out: every slot it would change, what goes on, and what each new thing costs
    const swaps = B.prop ? Object.keys(B.prop.lo).filter((k) => B.prop.lo[k] !== s.loadout[k] && PARTS[B.prop.lo[k]] && SLOT_LABEL[k]) : [];
    const plist = swaps.length ? `<div class="plist">${swaps.map((k) => { const p = PARTS[B.prop.lo[k]], own = s.owned.includes(p.id); return `<span>${esc(SLOT_LABEL[k][ti].replace(/^Left /i, 'L ').replace(/^Right /i, 'R ').replace(/^Wheels & Feet$/i, 'Feet'))}</span><b>${esc(p.name[ti])}</b>${own ? `<em>${esc(w('owned'))}</em>` : `<em class="buy"><i class="coin"></i>${p.price.toLocaleString()}</em>`}`; }).join('')}</div>` : `<div class="bnote">${L('Nothing to change: what you have on is already the best you can put together for this.', 'No change: the current build is already the best available for this role.')}</div>`;
    const prop = B.prop ? `<div class="oprop"><b>${esc(ROLE_NAME[B.prop.role][ti])}</b> ${B.prop.changes} ${B.prop.changes === 1 ? L('swap', 'change') : L('swaps', 'changes')} · ${B.prop.cost ? `${L('buys', 'buys')} ${B.prop.buys} · <i class="coin"></i>${B.prop.cost.toLocaleString()}` : L('uses what you own', 'uses stock on hand')}${plist}<span class="obtn"><button class="fbtn on" data-b="propyes" ${B.prop.changes ? '' : 'disabled'}>${L('Wear it', 'Apply')}</button><button class="fbtn" data-b="propno">${L('No thanks', 'Cancel')}</button></span></div>` : '';
    const x = `<button class="fbtn" data-b="${B.drawer === 'pick' ? 'pickme' : 'drawer'}" aria-label="Close">×</button>`;
    if (B.drawer === 'pick') return `<div class="panel bdrawer pick" id="bdrawer"><div class="dh"><b class="nm">${L('Pick for me', 'Quick picks')}</b>${x}</div><div class="bnote">${L('The best you own or can pay for right now, for one kind of job. You see it on the frame, and what it costs, before anything is bought.', 'Best affordable build for a role. Shown on the frame with its cost before anything is bought.')}</div><div class="obtn roles">${Object.keys(ROLE_NAME).map((k) => `<button class="fbtn ${B.prop && B.prop.role === k ? 'on' : ''}" data-b="suggest" data-v="${k}">${esc(ROLE_NAME[k][ti])}</button>`).join('')}</div>${prop}</div>`;
    return `<div class="panel bdrawer" id="bdrawer"><div class="dh"><b class="nm">${L('Kept outfits', 'Saved builds')}</b>${x}</div>${slots}</div>`;
  }
  _fillThumbs() {
    const s = this.app.save;
    for (const n of document.querySelectorAll('[data-oth]')) {
      const elN = /** @type {HTMLElement} */ (n), b = s.builds && s.builds[+(elN.dataset.oth || 0)];
      if (!b) continue;
      const k = Theme.idx + JSON.stringify([b.loadout, b.paint]);
      let u = this.thumbs.get(k);
      if (u !== undefined) {
        if (u && !n.firstChild) n.innerHTML = `<img src="${u}" alt="">`;
        continue;
      }
      try { u = frameThumb(b.loadout, { paint: b.paint, size: 96 }); } catch (e) { u = ''; }
      this.thumbs.set(k, u);
      if (u) n.innerHTML = `<img src="${u}" alt="">`;
      requestAnimationFrame(() => { if (document.getElementById('bdrawer')) this._fillThumbs(); });
      return;
    }
  }
  snapshot() { const s = this.app.save, B = this.hs().b; return JSON.stringify({ loadout: s.loadout, paint: s.paint, pilot: s.pilot, exts: s.exts, bought: (B.bought || []).map((x) => x.id) }); }
  // Hand back something bought on this visit, for what was paid. Whatever it replaced goes back on.
  refund(id, quiet) {
    const app = this.app, s = app.save, B = this.hs().b, i = (B.bought || []).findIndex((x) => x.id === id); if (i < 0) return false;
    const bt = B.bought[i]; B.bought.splice(i, 1);
    s.scrap += bt.price; s.owned = s.owned.filter((x) => x !== id);
    if (bt.type === 'part') { for (const k of Object.keys(s.loadout)) if (s.loadout[k] === id) s.loadout[k] = bt.prev && bt.prev[k] && s.owned.includes(bt.prev[k]) ? bt.prev[k] : (Object.entries(bt.prev || {}).find(([q]) => q === k) || [0, null])[1] || s.loadout[k];
      for (const k of Object.keys(s.loadout)) if (s.loadout[k] === id) { const alt = PART_LIST.find((p) => p.kind === SLOT_KIND[k] && s.owned.includes(p.id)); if (alt) s.loadout[k] = alt.id; }
      for (const b of s.builds || []) if (b && b.loadout) for (const k of Object.keys(b.loadout)) if (b.loadout[k] === id && bt.prev && bt.prev[k]) b.loadout[k] = bt.prev[k];
      if (s.tiers && s.tiers[id]) delete s.tiers[id]; }
    else if (bt.type === 'pilot') { if (s.pilot === id) s.pilot = bt.prev && s.owned.includes(bt.prev) ? bt.prev : s.owned.find((x) => PILOTS[x]) || s.pilot; }
    else if (bt.type === 'ext') s.exts = s.exts.filter((x) => x !== id);
    while (s.exts.length > extSlots(s.loadout)) s.exts.pop();
    if (!quiet) { app.previewKey = ''; app.showMech.setLoadout(s.loadout); app.audio.play('buy'); app.saveNow(); this.tabs(['Back on the shelf, and your coins back in the jar.', 'Returned to stock. Scrap refunded.']); this.ui.renderHub(); }
    return true;
  }
  push() { const B = this.hs().b, k = this.snapshot(); if (B.undo[B.undo.length - 1] !== k) B.undo.push(k); if (B.undo.length > 30) B.undo.shift(); }
  restore(k) {
    const app = this.app, s = app.save, b = JSON.parse(k), B = this.hs().b;
    for (const x of (B.bought || []).slice()) if (!(b.bought || []).includes(x.id)) this.refund(x.id, true);
    for (const [slot, id] of Object.entries(b.loadout)) if (PARTS[id] && s.owned.includes(id)) s.loadout[slot] = id;
    Object.assign(s.paint, b.paint); if (PILOTS[b.pilot] && s.owned.includes(b.pilot)) s.pilot = b.pilot;
    s.exts = b.exts.filter((id) => EXTS[id] && s.owned.includes(id)).slice(0, extSlots(s.loadout));
    app.previewKey = ''; app.showMech.setPaint(s.paint); app.showMech.setLoadout(s.loadout); app.showMech.flash = 0.3; app.audio.play('equip'); app.saveNow(); this.ui.renderHub();
  }
  outfitChanged() { const B = this.hs().b, s = this.app.save, b = B.outfit !== null && s.builds && s.builds[B.outfit]; if (!b) return false; return JSON.stringify([b.loadout, b.pilot, b.exts]) !== JSON.stringify([s.loadout, s.pilot, s.exts]); }
  suggest(role) {
    const s = this.app.save, score = ROLE_SCORE[role], lo = { ...s.loadout }; let budget = s.scrap; const paid = {};
    const extraScore = (l) => {
      const mt = /** @type {any} */ (PARTS[l.mantle]), tl = /** @type {any} */ (PARTS[l.tail]);
      const mB = !mt || mt.id === 'mt_none' ? 0 : role === 'tough' ? ((mt.armor || 0) * 1.4 + ((mt.mv && (mt.mv.amt || mt.mv.barrier)) || 0) * 1.8 + (mt.def === 'plate' || mt.def === 'shield' ? 90 : 35)) : role === 'fast' ? (mt.def === 'evade' ? 110 : 45) : (((mt.mv && mt.mv.dmg) || 0) * 2.2 + 55);
      const tB = !tl || tl.id === 'tl_none' ? 0 : role === 'tough' ? (tl.def === 'plate' || tl.def === 'shield' ? 85 : 35) : role === 'fast' ? (tl.def === 'evade' ? 95 : 40) : (((tl.tv && tl.tv.dmg) || 0) * 1.8 + 45);
      return mB + tB;
    };
    const val = (l) => { const st = computeStats(l); return st.valid && !st.overloaded ? score(sheetStats(l, s.pilot, s.exts)) + extraScore(l) : -1e9; };
    for (let pass = 0; pass < 2; pass++) for (const slot of ['core', 'legs', 'head', 'arms', 'wl', 'wr', 'mantle', 'tail', 'sl', 'sr', 'perk']) {
      let best = lo[slot], bv = val(lo);
      for (const p of PART_LIST) { if (p.kind !== SLOT_KIND[slot] || p.id === lo[slot]) continue; const cost = s.owned.includes(p.id) ? 0 : p.price; if (cost > budget + (paid[slot] || 0)) continue; const v = val({ ...lo, [slot]: p.id }); if (v > bv + 1e-6) { bv = v; best = p.id; } }
      if (best !== lo[slot]) { budget += paid[slot] || 0; paid[slot] = s.owned.includes(best) ? 0 : PARTS[best].price; budget -= paid[slot]; lo[slot] = best; }
    }
    const diff = Object.keys(lo).filter((k) => lo[k] !== s.loadout[k]), buy = diff.filter((k) => !s.owned.includes(lo[k]));
    return { role, lo, changes: diff.length, buys: new Set(buy.map((k) => lo[k])).size, cost: [...new Set(buy.map((k) => lo[k]))].reduce((a, id) => a + PARTS[id].price, 0) };
  }
  applyProp() {
    const app = this.app, s = app.save, B = this.hs().b, pr = B.prop; if (!pr) return;
    if (pr.cost > s.scrap) { app.audio.play('error'); return; }
    this.push();
    for (const id of new Set(Object.values(pr.lo))) if (!s.owned.includes(id)) { s.scrap -= PARTS[id].price; s.owned.push(id); }
    Object.assign(s.loadout, pr.lo); while (s.exts.length > extSlots(s.loadout)) s.exts.pop();
    B.prop = null; app.previewKey = ''; app.showMech.setLoadout(s.loadout); app.showMech.flash = 0.4; if (app.outfitFlourish) app.outfitFlourish(); app.audio.play(pr.cost ? 'buy' : 'equip'); app.saveNow();
    this.tabs(['There. That suits the job. I folded the old one away.', 'Build applied. Previous configuration retained in undo.']);
    this.ui.renderHub();
  }
  tabs(pair) { this.say = { pair: Array.isArray(pair) ? pair : [pair, pair], t: 6 }; }

  // ---------------- actions ----------------
  take(id) {
    const app = this.app, s = app.save, hs = this.hs(), B = hs.b, it = (this.list || []).find((x) => x.id === id); if (!it) return;
    if (!it.owned && s.scrap < it.price) { app.audio.play('error'); B.sel = id; this.tabs(['A few more coins and it is yours. I will keep it on the shelf.', 'Insufficient funds. Item held in stock.']); this.shake(id); this.sheet(id); return; }
    this.push(); const bought = !it.owned, removingExt = it.type === 'ext' && !!it.eq;
    B.sel = removingExt ? null : id; B.selLock = 0; B.pop = id; B.hov = null; B.ask = false; this._growHov = '';
    clearTimeout(this._pvT); clearTimeout(this._dmT); clearTimeout(this._hiT); clearTimeout(this._lvT);
    this._pvT = 0; this._hiT = 0; this._lvT = 0;
    if (it.type === 'part') this.fitted = { t: 1.1, name: it.name, slot: hs.slot };
    if (bought) (B.bought || (B.bought = [])).push({ id, price: it.price, type: it.type, prev: it.type === 'part' ? { ...s.loadout } : it.type === 'pilot' ? s.pilot : null });
    if (bought) {
      const nm0 = it.p && Array.isArray(it.p.name) ? it.p.name[0] : it.name, nm1 = it.p && Array.isArray(it.p.name) ? it.p.name[1] : it.name;
      this.tabs([`A new ${nm0}! I will put the wrapping away.`, `ACQUIRED: ${nm1}. Logged.`]);
    }
    if (it.type === 'pilot') app.pickPilot(id); else if (it.type === 'ext') app.toggleExt(id); else app.pickPart(hs.slot, id);
  }
  _closeMenu() { const B = this.hs().b; B.menu = false; const m = document.getElementById('bmenu'); if (m) m.remove(); const b = document.querySelector('.bmore'); if (b) { b.classList.toggle('on', !!B.drawer); b.setAttribute('aria-expanded', 'false'); } }
  shake(id) { const n = /** @type {HTMLElement | null} */ (document.querySelector(`.prow[data-v="${id}"]`)); if (n) { n.classList.remove('shake'); void n.offsetWidth; n.classList.add('shake'); } }
  _click(e) {
    const et = e.target instanceof Element ? e.target : null; if (!et) return;
    const iT = et.closest('input, select'); if (iT) return;
    const t = /** @type {HTMLElement | null} */ (et.closest('[data-b]')); if (!t || /** @type {any} */ (t).disabled) return;
    const a = t.dataset.b || '', v = t.dataset.v || '', app = this.app, ui = this.ui, hs = this.hs(), B = hs.b, s = app.save;
    app.audio.init(); app.audio.play('click');
    if (B.menu && a !== 'menu') this._closeMenu();
    switch (a) {
      case 'row': {
        const it = (this.list || []).find((x) => x.id === v); if (!it) break; B.kb = +(t.dataset.i || 0);
        const now = performance.now(), dbl = this._rcId === v && now - (this._rcAt || 0) < 420; this._rcId = v; this._rcAt = now;
        if (it.type === 'ext' && it.owned) { this.take(v); break; }
        if (it.owned && !it.eq) { this.take(v); break; }
        if (!it.owned && (dbl || B.sel === v) && s.scrap >= it.price) { this.take(v); break; }
        clearTimeout(this._hiT); clearTimeout(this._lvT); this._hiT = 0; this._lvT = 0;
        B.sel = v; B.selLock = now + 900; B.hov = v; this._growHov = '';
        this.seen(v); for (const n of document.querySelectorAll('.prow.sel')) n.classList.remove('sel'); t.classList.add('sel');
        this.sheet(v);
        if (it.type === 'part') app.previewPart(hs.slot, !it.eq ? v : null);
        break;
      }
      case 'clearsel': B.sel = null; B.hov = null; this._growHov = ''; app.previewPart(null); for (const n of document.querySelectorAll('.prow.sel')) n.classList.remove('sel'); this.sheet(null); break;
      case 'take': this.take(v); break;
      case 'takeother': { const other = PAIRED_SLOT[hs.slot]; if (other && PARTS[v] && s.owned.includes(v)) { this.push(); this.fitted = { t: 1.1, name: PARTS[v].name[Theme.idx], slot: other }; app.pickPart(other, v); } break; }
      case 'swappair': { const other = PAIRED_SLOT[hs.slot]; if (other && s.loadout[hs.slot] !== s.loadout[other]) { this.push(); const tmp = s.loadout[hs.slot]; s.loadout[hs.slot] = s.loadout[other]; s.loadout[other] = tmp; app.previewKey = ''; app.showMech.setLoadout(s.loadout); app.showMech.flash = 0.3; app.audio.play('equip'); app.saveNow(); ui.renderHub(); } break; }
      case 'grow': { const p = PARTS[v], cost = tierCost(p, tierOf(v)); this._growHov = ''; if (s.scrap < cost) { app.audio.play('error'); this.tabs([`Growing costs ${cost} coins. Not yet.`, `Upgrade cost ${cost}. Insufficient.`]); this.sheet(null); break; } this.tabs(['Look at it grow. It will need a bigger shelf.', 'Tier raised. Recalibrating.']); B.pop = v; app.pickPart(hs.slot, v); break; }
      case 'pin': B.pin = B.pin === v ? null : v; this.detail(); break;
      case 'toeq': this.toEquipped(); break;
      case 'sort': { const kind = SLOT_KIND[hs.slot], ok = this.sortsFor(kind, this.all); B.sort = ok[(ok.indexOf(this.sortNow(kind, this.all)) + 1) % ok.length]; ui.renderHub(); break; }
      case 'menu': B.menu = !B.menu; ui.renderHub(); if (B.menu && e.detail === 0) setTimeout(() => { const f = /** @type {HTMLElement | null} */ (document.querySelector('#bmenu .mi:not(:disabled)')); if (f) f.focus(); }, 0); break;
      case 'overok': B.overNote = false; ui.renderHub(); break;
      case 'filt': B.filt = !B.filt; ui.renderHub(); break;
      case 'frole': hs.filt.role = hs.filt.role === v ? '' : v; ui.renderHub(); break;
      case 'fsp': hs.filt.sp = hs.filt.sp === v ? '' : v; ui.renderHub(); break;
      case 'fclear': hs.filt = { own: 'all', sp: '', role: '' }; B.q = ''; ui.renderHub(); break;
      case 'drawer': B.drawer = B.drawer === 'outfits' ? '' : 'outfits'; if (B.prop) { B.prop = null; app.previewPart(null); } ui.renderHub(); break;
      case 'pickme': B.drawer = B.drawer === 'pick' ? '' : 'pick'; if (B.drawer !== 'pick' && B.prop) { B.prop = null; app.previewPart(null); } ui.renderHub(); break;
      case 'sell': this.push(); this.refund(v); break;
      case 'fold': { const f = B.fold || (B.fold = {}); f[v] = !f[v]; B.kb = -1; ui.renderHub(); break; }
      case 'fmore': B.fmore = !B.fmore; ui.renderHub(); break;
      case 'hintok': (s.tut || (s.tut = {})).hangarHint = true; app.saveNow(); ui.renderHub(); break;
      case 'tournext': if ((B.tour || 0) >= 2) { (s.tut || (s.tut = {})).hangarTour = true; app.saveNow(); } else B.tour = (B.tour || 0) + 1; ui.renderHub(); break;
      case 'tourskip': (s.tut || (s.tut = {})).hangarTour = true; app.saveNow(); ui.renderHub(); break;
      case 'spage': B.spage = v; this.sheet(); break;
      case 'statsx': B.sx = !B.sx; app.audio.play('click'); this.fitT = 0; this.sheet(); { const nb = /** @type {HTMLElement | null} */ (document.querySelector('#sheet [data-b="statsx"]')); if (nb && e.detail === 0) nb.focus(); } break;
      case 'plain': s.settings.plain = s.settings.plain ? 0 : 1; app.saveNow(); this.sheet(); break;
      case 'paintset': { if (!Theme.idx) break; const k = t.dataset.k || ''; const c = Number(v); if ((k !== 'A' && k !== 'B' && k !== 'G') || !Number.isInteger(c) || c < 0 || c > 0xffffff) break; this.push(); s.paint[k] = c; app.showMech.setPaint(s.paint); this.thumbs.clear(); app.saveNow(); ui.renderHub(); break; }
      case 'undo': if (B.undo.length) this.restore(B.undo.pop()); break;
      case 'reset': if (B.base && B.base !== this.snapshot()) { this.push(); this.restore(B.base); } break;
      case 'hide': B.hide = !B.hide; ui.renderHub(); break;
      case 'view': this.resetView(); break;
      case 'oload': this.push(); B.outfit = +v; B.ask = false; app.loadBuild(+v); break;
      case 'osave': { const old = s.builds && s.builds[+v]; app.saveBuild(+v); if (old && old.name) s.builds[+v].name = old.name; app.saveNow(); B.outfit = +v; B.ask = false; this.thumbs.clear(); ui.renderHub(); break; }
      case 'suggest': B.prop = this.suggest(v); app.previewKey = ''; app.showMech.setLoadout(B.prop.lo); app.previewKey = JSON.stringify(B.prop.lo); ui.renderHub(); break;
      case 'propyes': this.applyProp(); break;
      case 'propno': B.prop = null; app.previewPart(null); ui.renderHub(); break;
      case 'go': this.go(); break;
      case 'askkeep': { const i = B.outfit, old = s.builds[i]; app.saveBuild(i); if (old && old.name) s.builds[i].name = old.name; app.saveNow(); B.ask = false; this.leave(); break; }
      case 'askgo': B.ask = false; this.leave(); break;
      case 'askno': B.ask = false; ui.renderHub(); break;
      case 'range': this.range(); break;
    }
  }
  go() {
    const app = this.app, B = this.hs().b, st = computeStats(app.save.loadout), ti = Theme.idx;
    if (!st.valid) { app.audio.play('error'); const cb = /** @type {HTMLElement | null} */ (document.querySelector('.capb')); if (cb) { cb.classList.remove('shake'); void cb.offsetWidth; cb.classList.add('shake'); }
      this.ui.toast(st.overweight ? L('Too heavy to go out. Lighten the load first.', 'OVERWEIGHT // CANNOT DEPLOY') : L('Too hungry to go out. Fewer gadgets, or a bigger body.', 'POWER DEFICIT // CANNOT DEPLOY')); return; }
    if (this.outfitChanged() && !B.ask) { const b = app.save.builds[B.outfit]; B.ask = `${b.name || `${L('Outfit', 'Build')} ${B.outfit + 1}`}: ${ti ? 'changes not saved.' : 'you changed it and have not kept the changes.'}`; this.ui.renderHub(); return; }
    this.leave();
  }
  leave() { const hs = this.hs(); hs.b.base = null; hs.b.undo = []; hs.b.bought = []; hs.b.drawer = ''; hs.tab = 'missions'; this.ui.renderHub(); }
  activate(n) { if (!n) return false; const B = this.hs().b, it = (this.list || []).find((x) => x.id === n.dataset.v); if (it && !it.owned && B.sel === it.id) { const b = /** @type {HTMLElement | null} */ (document.querySelector('#bdetail [data-b="take"]')); if (b) { b.click(); return true; } } n.click(); return true; }
  _over(e, on) {
    const et = e.target instanceof Element ? e.target : null;
    if (!et || et.closest('.topbar')) return;
    const B = this.hs().b, tp = /** @type {HTMLElement | null} */ (et.closest('[data-tip]')), tipEl = document.getElementById('btip');
    const rel = e.relatedTarget instanceof Element ? /** @type {HTMLElement} */ (e.relatedTarget) : null;
    if (tipEl) { if (on && tp && !(B.menu && tp.classList.contains('bmore'))) { tipEl.textContent = tp.dataset.tip || ''; tipEl.classList.remove('hidden'); const r = tp.getBoundingClientRect(), W = window.innerWidth, tw = Math.min(300, W * 0.3); tipEl.style.maxWidth = tw + 'px'; tipEl.style.left = clamp(r.left + r.width / 2 - tw / 2, 8, W - tw - 8) + 'px'; const below = r.bottom + 8; tipEl.style.top = (below + 80 > window.innerHeight ? r.top - tipEl.offsetHeight - 8 : below) + 'px'; } else if (!on && tp && (!rel || !tp.contains(rel))) tipEl.classList.add('hidden'); }
    const st = /** @type {HTMLElement | null} */ (et.closest('.bslots .slot')); if (st) { this.tabHov = on ? st.dataset.v : null; }
    if (this._pressing && !this.app.hold) return;
    if (et.closest('#bright')) {
      const gr = /** @type {HTMLElement | null} */ (et.closest('[data-b="grow"]'));
      if (gr) {
        const nextGrow = on ? (gr.dataset.v || '') : (rel && gr.contains(rel) ? this._growHov : '');
        if (this._growHov !== nextGrow) { this._growHov = nextGrow; this.sheet(undefined, true); }
      } else if (on && this._growHov) {
        this._growHov = ''; this.sheet(undefined, true);
      }
      if (on) { clearTimeout(this._lvT); clearTimeout(this._hiT); this._lvT = 0; this._hiT = 0; return; }
      const br = document.getElementById('bright');
      if (br && (!rel || !br.contains(rel))) {
        if (this._growHov) { this._growHov = ''; this.sheet(undefined, true); }
        if (B.hov && (!rel || !rel.closest('[data-b="row"]'))) {
          if (this.app.hold) this.hover(null);
          else { clearTimeout(this._lvT); this._lvT = setTimeout(() => { this._lvT = 0; if (!this._pressing) this.hover(null); }, 130); }
        }
      }
      return;
    }
    const t = /** @type {HTMLElement | null} */ (et.closest('[data-b="row"]')); if (!t) return;
    if (on) {
      clearTimeout(this._lvT); this._lvT = 0;
      const v = t.dataset.v;
      if (B.hov === v) { clearTimeout(this._hiT); this._hiT = 0; return; }
      if (this.app.hold) { this.hover(v); return; }
      clearTimeout(this._hiT);
      const now = performance.now();
      const aimingRight = (B.hov || now < (B.selLock || 0)) && this._dx > 1.2 && this._dx > Math.abs(this._dy) * 0.55;
      const delay = aimingRight || now < (B.selLock || 0) ? 175 : 35;
      this._hiT = setTimeout(() => { this._hiT = 0; if (!this._pressing) this.hover(v); }, delay);
    } else if (e.type === 'mouseout' && (!rel || !t.contains(rel))) {
      clearTimeout(this._hiT); this._hiT = 0;
      if (rel && rel.closest('#bright')) return;
      if (this.app.hold) this.hover(null);
      else {
        const lvMs = this._dx > 0.4 ? 280 : 130;
        clearTimeout(this._lvT); this._lvT = setTimeout(() => { this._lvT = 0; if (!this._pressing) this.hover(null); }, lvMs);
      }
    }
  }
  hover(id) {
    const app = this.app, hs = this.hs(), B = hs.b; if (B.prop) return;
    this._actAt = performance.now();
    clearTimeout(this._pvT); clearTimeout(this._dmT); this._pvT = 0;
    if (B.hov === id && id !== null) return;
    B.hov = id; this._growHov = '';
    const it = id && (this.list || []).find((x) => x.id === id);
    if (it && it.type === 'part') {
      this.trying = !it.eq ? it.name : '';
      this.seen(id); this.sheet(id);
      if (app.hold) { app.previewPart(hs.slot, id); if (!it.eq) this.demo(hs.slot); }
      else {
        const sl = hs.slot;
        this._pvT = setTimeout(() => { this._pvT = 0; if (this.hs().b.hov === id && !this._pressing) app.previewPart(sl, id); }, 125);
        if (!it.eq) this._dmT = setTimeout(() => { if (this.hs().b.hov === id && !this._pressing) this.demo(sl); }, 260);
      }
    } else if (it && (it.type === 'pilot' || it.type === 'ext')) {
      this.trying = '';
      this.sheet(id);
    } else {
      const keep = this.activePreviewId();
      const keepIt = keep && (this.list || []).find((x) => x.id === keep);
      this.trying = keepIt && keepIt.type === 'part' && !keepIt.eq ? keepIt.name : '';
      this.sheet(keep);
      if (keepIt && keepIt.type === 'part') {
        if (app.hold) app.previewPart(hs.slot, keep);
        else { const sl = hs.slot; this._pvT = setTimeout(() => { this._pvT = 0; if (!this.hs().b.hov && !this._pressing) app.previewPart(sl, keep); }, 125); }
      } else {
        if (app.hold) app.previewPart(null);
        else this._pvT = setTimeout(() => { this._pvT = 0; if (!this.hs().b.hov && !this._pressing) app.previewPart(null); }, 140);
      }
    }
  }
  // the part shows what it does: a kick from the utensil, a nod from the lid, a shuffle from the feet
  demo(slot) {
    const app = this.app, m = app.showMech; if (!m || this.demoT > 0) return; this.demoT = 0.9; // throttled: one show at a time
    const fx = app.hangarFx, ti = Theme.idx, G = (m.pal && m.pal.G) || 0xffd060, v = this._dv || (this._dv = new THREE.Vector3());
    const later = (ms, f) => setTimeout(() => { try { if (app.state === 'hub' && app.showMech === m) f(); } catch (e) { report('hangarUi:later', e); /* the frame was rebuilt meanwhile */ } }, ms);
    // one harmless shot from the real muzzle: recoil, barrel spin, a flash and sparks in the frame's glow colour
    const shot = (sd, amt) => { m.kick(sd, amt); m.spin(sd, 30); if (m.anim && m.arms) m.anim.shot(m.arms[sd > 0 ? 0 : 1], amt);
      if (fx && m.muzzle) { m.muzzle(sd, v); fx.sparks(v.x, v.y, v.z, ti ? 7 : 5, G, 5); if (fx.ring) fx.ring(v.x, v.z, 0.1, 0.9, 0.16, G, 1.4, v.y); }
      const wd = /** @type {any} */ (PARTS[(app.previewKey && this.hs().b.hov && PARTS[this.hs().b.hov] && PARTS[this.hs().b.hov].kind === 'weapon' ? this.hs().b.hov : app.save.loadout[sd > 0 ? 'wl' : 'wr'])]); // its own sound, quietly
      if (fx && fx.muzzle && m.muzzle && !(wd && (wd.wk === 'blade' || wd.wk === 'flame'))) { m.muzzle(sd, v); fx.muzzle(v.x, v.y, v.z, m.aim || 0, (wd && wd.color) || G, 1.4); } // the real muzzle flash, as in a fight (sparks and a floor ring alone did not read as a shot)
      if (wd && wd.snd) app.audio.play(wd.snd, { wid: wd.id, dmg: wd.dmg, vol: 0.3 }); };
    try {
      if (slot === 'wl' || slot === 'wr' || slot === 'ml' || slot === 'mr') { const sd = slot === 'wl' || slot === 'ml' ? 1 : -1; for (let i = 0; i < 3; i++) later(i * 130, () => shot(sd, 1)); }
      else if (slot === 'arms') { later(0, () => shot(1, 0.7)); later(160, () => shot(-1, 0.7)); }
      else if (slot === 'head') { m.flP = 0.28; if (m.anim) m.anim.play('scan', 1.4); } // the lid looks about (anim.js MOVES.scan)
      else if (slot === 'legs' || slot === 'dash') { app.fitT = 0.9; app.fitSlot = 'legs'; m.sq = 0.16; if (fx) { fx.ring(0, 0, 0.5, 2.6, 0.3, ti ? 0x9fb4c8 : 0xffe2b0, 1.2, 0.2); if (fx.dust) fx.dust(0, 0, 6, 0.5, 1.4); } later(220, () => { m.sq = 0.08; }); }
      else if (slot === 'bl' || slot === 'br') { const i = slot === 'bl' ? 0 : 1; if (m.backAct) m.backAct(i); later(260, () => { if (m.backFire) m.backFire(1, i); }); later(520, () => { if (m.backFire) m.backFire(0.6, i); }); } // the pack opens and runs its mover
      else if (slot === 'tail') { if (m.tail) { m.tail.sweepT = 1; m.tail.actT = 1; m.tail.tip.getWorldPosition(v); if (fx) { fx.sparks(v.x, v.y, v.z, 5, G, 5); if (fx.ring) fx.ring(v.x, v.z, 0.2, 1.8, 0.24, G, 1.6, 0.2); } } app.audio.play('dash', { vol: 0.28, pitch: 1.35 }); }
      else if (slot === 'mantle') { if (m.mantle) { m.mantle.flareT = 1.2; m.mantle.root.getWorldPosition(v); if (fx && fx.ring) fx.ring(v.x, v.z, 0.2, 1.7, 0.24, G, 1.5, v.y + 0.35); } app.audio.play('shield', { vol: 0.28, pitch: 1.4 }); }
      else if (slot === 'hat') { m.flP = 0.22; m._hatDemoT = 1.25; if (m.anim) m.anim.joyful(0.6); m.head.group.getWorldPosition(v); if (fx && !ti && fx._stars) fx._stars(v.x, v.y + 0.7, v.z, 4, 0.8); app.audio.play('chime', { vol: 0.25, pitch: 1.3 }); }
      else if (slot === 'flair') { m.yawKick = 0.22; m._flairDemoT = 1.25; if (m.flairG) { m.flairG.getWorldPosition(v); if (fx && fx.ring) fx.ring(v.x, v.z, 0.15, 1.3, 0.22, G, 1.3, v.y + 1.2); } app.audio.play('dash', { vol: 0.22, pitch: 1.5 }); }
      else if (slot === 'core') { m.sq = 0.1; if (m.anim) m.anim.joyful(0.8); }
    } catch (e) { report('hangarUi:fitPose', e); /* pose only */ }
  }
  _input(e) { const t = e.target; if (t.dataset.bq === undefined) return; const hs = this.hs(); hs.b.q = t.value; const bl = document.getElementById('blist'); if (!bl) return; const list = this.items(); this.list = list; bl.innerHTML = this.listHtml(list); setTimeout(() => this._fillLooks(), 40); const fc = document.querySelector('.fcount'); if (fc && fc.firstChild && this.all) fc.firstChild.textContent = `${list.length}/${this.all.length}`; hs.b.kb = -1; this.detail(); }
  _change(e) { const t = e.target, i = t.dataset.bn; if (i === undefined) return; const s = this.app.save, b = s.builds && s.builds[+i]; if (b) { b.name = t.value.trim().slice(0, 22); this.app.saveNow(); } }
  resetView() { const a = this.app; a.userSpin = false; a.spinIdle = 9; a.px.inspect = 1; if (this.hs().b.hide) { this.hs().b.hide = false; this.ui.renderHub(); } }

  // ---------------- keyboard and pad ----------------
  // The top bar belongs to the shared menu navigation (orders.js); everything below it on this tab is ours.
  inTop() { const f = document.activeElement; return !!(f && f.closest && f.closest('.topbar')); }
  padOwner() { return this.on && !this.inTop(); }
  _key(e) {
    if (!this.on || this.ui.rebind || this.inTop()) return;
    const inField = e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
    if (inField) { if (e.code === 'Escape' || e.code === 'ArrowDown' || e.code === 'Enter') { e.target.blur(); if (e.code !== 'Escape') this.nav('ArrowDown'); e.preventDefault(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.nav(e.code)) e.preventDefault();
  }
  // one place for keys and pad buttons; returns true when it did something
  nav(code) {
    const ui = this.ui, hs = this.hs(), B = hs.b, rows = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#blist .prow')]);
    const G = GROUPS.find((g) => g.id === hs.group) || GROUPS[0];
    const move = (d) => { if (!rows.length) return; B.kb = clamp(B.kb + d, 0, rows.length - 1); for (const n of rows) n.classList.remove('kbf'); const n = rows[B.kb]; n.classList.add('kbf'); n.focus({ preventScroll: true }); this._keep(n); this._pos(); this._pulsePos(); this.app.audio.play('hover'); this.hover(n.dataset.v); };
    switch (code) {
      case 'ArrowDown': move(1); return true;
      case 'ArrowUp': if (B.kb <= 0) { const t = /** @type {HTMLElement | null} */ (document.querySelector('.topbar .tab.on, .topbar button')); if (t) { B.kb = -1; for (const n of rows) n.classList.remove('kbf'); document.body.classList.add('navkeys'); t.focus(); this.hover(null); return true; } } move(-1); return true; // off the top of the list: up into the top bar
      case 'ArrowLeft': case 'ArrowRight': { const gs = groupSlots(G), i = Math.max(0, gs.indexOf(hs.slot)), n = gs[(i + (code === 'ArrowRight' ? 1 : gs.length - 1)) % gs.length]; hs.slot = n; B.kb = -1; this.app.audio.play('click'); ui.renderHub(); return true; }
      case 'BracketLeft': case 'BracketRight': case 'PageUp': case 'PageDown': { const i = GROUPS.indexOf(G), g = GROUPS[(i + (code === 'BracketRight' || code === 'PageDown' ? 1 : GROUPS.length - 1)) % GROUPS.length]; hs.group = g.id; hs.slot = groupSlots(g)[0]; B.kb = -1; this.app.audio.play('click'); ui.renderHub(); return true; }
      case 'Enter': case 'NumpadEnter': { const n = rows[B.kb]; if (document.activeElement && document.activeElement !== n && document.activeElement.matches && document.activeElement.matches('button')) return false; if (n) return this.activate(n); return false; }
      case 'KeyP': B.menu = false; B.drawer = B.drawer === 'pick' ? '' : 'pick'; if (B.prop && !B.drawer) { B.prop = null; this.app.previewPart(null); } ui.renderHub(); return true;
      case 'KeyC': { const id = B.hov || B.sel; if (id && PARTS[id]) { B.pin = B.pin === id ? null : id; this.detail(); } return true; }
      case 'KeyE': this.toEquipped(); return true;
      case 'KeyH': B.hide = !B.hide; ui.renderHub(); return true;
      case 'KeyR': this.resetView(); return true;
      case 'KeyZ': if (B.undo.length) this.restore(B.undo.pop()); return true;
      case 'KeyO': B.menu = false; B.drawer = B.drawer === 'outfits' ? '' : 'outfits'; ui.renderHub(); return true;
      case 'Slash': { const q = /** @type {HTMLInputElement | null} */ (document.querySelector('.bq')); if (q) { q.focus(); q.select(); } return true; }
      case 'Escape': if (B.menu) B.menu = false; else if (B.hide) B.hide = false; else if (B.ask) B.ask = false; else if (B.prop) { B.prop = null; this.app.previewPart(null); } else if (B.drawer) B.drawer = ''; else if (B.pin) B.pin = null; else if (B.sel) { B.sel = null; this._growHov = ''; this.app.previewPart(null); } else return false; ui.renderHub(); return true;
    }
    return false;
  }
  // standard-mapping pad: d-pad moves, A selects, B backs, bumpers change category, X compares, Y outfits, Start goes
  _pad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [], p = [...pads].find((q) => q && q.connected); if (!p) return;
    if (this.inTop()) { this.pad = {}; for (let k = 0; k < 16; k++) this.pad[k] = !!(p.buttons[k] && p.buttons[k].pressed); return; } // the shared menu navigation has it
    const MAP = { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 0: 'Enter', 1: 'Escape', 2: 'KeyC', 3: 'KeyO', 4: 'BracketLeft', 5: 'BracketRight' };
    const ax = p.axes || [], stick = Math.abs(ax[1] || 0) > 0.6 ? (ax[1] > 0 ? 13 : 12) : Math.abs(ax[0] || 0) > 0.6 ? (ax[0] > 0 ? 15 : 14) : -1;
    this.padT -= dt;
    for (const k of [12, 13, 14, 15, 0, 1, 2, 3, 4, 5, 9]) { const down = !!(p.buttons[k] && p.buttons[k].pressed) || stick === k, was = this.pad[k]; this.pad[k] = down;
      const repeat = down && was && k >= 12 && k <= 15 && this.padT <= 0;
      if ((down && !was) || repeat) { this.padT = was ? 0.12 : 0.32; if (k === 9) this.go(); else if (k === 0) { const rows = document.querySelectorAll('#blist .prow'), n = rows[this.hs().b.kb]; if (n) this.activate(n); } else this.nav(MAP[k]); } }
  }

  // ---------------- the frame ----------------
  anchor(slot, out) {
    const m = this.app.showMech; if (!m) return null;
    try {
      if (slot === 'head' || slot === 'pilot') return m.head.group.getWorldPosition(out);
      if (slot === 'wl' || slot === 'ml') return m.muzzle(1, out); if (slot === 'wr' || slot === 'mr') return m.muzzle(-1, out);
      if (slot === 'arms') return m.arms[0].pivot.getWorldPosition(out);
      if (slot === 'sl' || slot === 'sr') { const a = m.arms[slot === 'sl' ? 0 : 1], sh = a && a.pauld && a.pauld.getObjectByName('shoulderMount'); if (sh) { sh.getWorldPosition(out); out.y += 0.35; return out; } a.pivot.getWorldPosition(out); out.y += 0.62; return out; }
      if (slot === 'tail' && m.tail) return m.tail.tip.getWorldPosition(out);
      if (slot === 'mantle' && m.mantle) { m.mantle.root.getWorldPosition(out); out.y += 0.4; return out; }
      if (slot === 'tail' || slot === 'mantle') { const h = this.app.turn || 0; m.torso.getWorldPosition(out); if (slot === 'tail') { out.x -= Math.sin(h) * 1.2; out.z -= Math.cos(h) * 1.2; } else out.y += 1.2; return out; }
      if (slot === 'legs' || slot === 'dash') { m.root.getWorldPosition(out); out.y += 0.7; return out; }
      if (slot === 'bl' || slot === 'br') { const u = m.backs && m.backs[slot === 'bl' ? 0 : 1] && m.backs[slot === 'bl' ? 0 : 1].unit; if (u && u.getWorldPosition && u.parent) return u.getWorldPosition(out); const h = this.app.turn || 0; m.torso.getWorldPosition(out); out.x -= Math.sin(h) * 0.9; out.z -= Math.cos(h) * 0.9; out.y += 0.6; return out; }
      if (slot === 'core' || slot === 'ext' || slot === 'tune' || slot === 'perk' || slot === 'pattern' || slot === 'paint') { m.torso.getWorldPosition(out); out.y += 0.5; return out; }
      if (slot === 'hat') { m.head.group.getWorldPosition(out); out.y += (m._hatSeat ? m._hatSeat.ty : 0.7) * (m.headK || 1) + 0.18; return out; }
      if (slot === 'flair') { if (m.flairG) { m.flairG.getWorldPosition(out); out.y += 1.25; return out; } m.torso.getWorldPosition(out); out.y += 1.3; return out; }
    } catch (e) { report('hangarUi:midRebuild', e); /* mid-rebuild */ }
    return null;
  }
  _near(x, y) {
    let best = null, bd = 80 * 80; const px = this.app.px;
    const m = this.app.showMech;
    for (const k of PICK) {
      if (k === 'mantle' && !(m && m.mantle)) continue;
      if (k === 'flair' && !(m && m.flairG)) continue;
      if (k === 'hat' && !(m && m.head && m.head.group.getObjectByName('headWear'))) continue;
      const a = this.anchor(k, _v); if (!a) continue; px.worldToScreen(a, _s);
      const d = (_s.x - x) * (_s.x - x) + (_s.y - y) * (_s.y - y);
      if (k === 'tail' && !(m && m.tail) && d > 38 * 38) continue;
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  _lightSlot() {
    const k = this.frameHov, hs = this.hs();
    for (const n of document.querySelectorAll('.bslots .slot.lit, #blist .prow.lit, .brail .rb.lit')) n.classList.remove('lit');
    if (!k) return;
    const tab = document.querySelector(`.bslots .slot[data-v="${k}"]`); if (tab) tab.classList.add('lit');
    else { const rb = document.querySelector(`.brail .rb[data-v="${groupOf(k)}"]`); if (rb) rb.classList.add('lit'); } // its tab is in another group: light the group
    if (k === hs.slot) { const row = document.querySelector('#blist .prow.eq'); if (row) row.classList.add('lit'); }
  }
  // back to the part in use: scrolled to a fixed place in the list and given the focus
  toEquipped() {
    const rows = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#blist .prow')]), i = rows.findIndex((n) => n.classList.contains('eq')); if (i < 0) return;
    const B = this.hs().b, n = rows[i]; B.kb = i; for (const r of rows) r.classList.remove('kbf'); n.classList.add('kbf'); n.focus({ preventScroll: true }); this._keep(n); this._pos(); this._pulsePos();
  }
  // keep a row a fixed distance from the top of the list (arrow keys used to jump by whatever "nearest" happened to be)
  _keep(n) { const l = n.parentElement; if (!l) return; const hd = l.querySelector('.bsec') ? 26 : 0; l.scrollTop = Math.max(0, n.offsetTop - l.offsetTop - Math.max(hd, Math.round(l.clientHeight * 0.36))); }
  // where you are in the list: "5–11 of 47"
  _pos() {
    const l = document.getElementById('blist'), o = document.getElementById('bpos'); if (!l || !o) return;
    const rows = /** @type {HTMLElement[]} */ ([...l.querySelectorAll('.prow')]); if (rows.length < 2 || l.scrollHeight <= l.clientHeight + 2) { o.textContent = ''; return; }
    const top = l.scrollTop, bot = top + l.clientHeight, off = l.offsetTop; let a = 0, b = 0;
    for (let i = 0; i < rows.length; i++) { const y = rows[i].offsetTop - off, h = rows[i].offsetHeight; if (y + h * 0.5 >= top && !a) a = i + 1; if (y + h * 0.5 <= bot) b = i + 1; }
    const t = `${a || 1}–${Math.max(a, b)} ${L('of', 'of')} ${rows.length}`; if (o.textContent !== t) o.textContent = t;
  }
  _pick(x, y) {
    if (!this.on) return; const best = this._near(x, y);
    if (best && !(this.app.save.tut || {}).hangarHint) { (this.app.save.tut || (this.app.save.tut = {})).hangarHint = true; this.app.saveNow(); }
    const hs = this.hs(); if (best && best !== hs.slot) { hs.slot = best; hs.group = groupOf(best); hs.b.kb = -1; this.app.audio.play('click'); this.ui.renderHub(); }
  }
  // Frame the whole mech in the gap between the two panels (under Tabs's strip, above the launch bar). main.js reads app.hFit:
  // shift: how far to slide the view sideways, lift: how far up, vh: the least view height that shows all of it.
  _fit(dt, hub) {
    const app = this.app, px = app.px, m = app.showMech, B = this.hs().b, W = window.innerWidth, H = window.innerHeight; if (!m || !m.root) return;
    const mag = px.inspect > 1; if (hub) hub.classList.toggle('mag', mag); // magnified: the panels step aside so the bigger picture is not behind them
    this.fitT = (this.fitT || 0) - dt;
    if (this.fitT <= 0 || !this.fitR) { this.fitT = 0.25;
      const l = document.getElementById('bleft'), r = document.getElementById('bright') || document.getElementById('sheet'), tb = document.getElementById('btabs'), go = document.querySelector('.bgo'), top = document.querySelector('.topbar');
      const away = B.hide || mag, dr = !away ? document.getElementById('bdrawer') : null, x1 = !away && r ? r.getBoundingClientRect().left : W;
      let x0 = !away && l ? l.getBoundingClientRect().right : 0;
      if (dr) { const q = dr.getBoundingClientRect(); if (x1 - q.right > 150) x0 = Math.max(x0, q.right); } // a pop-over beside the panel (outfits, Pick for me): the frame stands clear of it, so a suggested build is seen whole
      let y0 = top ? top.getBoundingClientRect().bottom : 0; if (tb && !tb.classList.contains('hidden')) y0 = Math.max(y0, tb.getBoundingClientRect().bottom);
      const y1 = go ? go.getBoundingClientRect().top : H;
      this.fitR = { x0, x1, y0, y1 };
      const lo = m.loadout || app.save.loadout;
      const k = `${Theme.idx}|${lo.core}|${lo.head}|${lo.arms}|${lo.legs}|${lo.wl}|${lo.wr}|${lo.bl}|${lo.br}|${lo.sl}|${lo.sr}|${lo.tail}|${lo.mantle}|${lo.hat}|${lo.flair}`;
      if (this.fitK !== k || this._fitM !== m) {
        this.fitK = k; this._fitM = m;
        try {
          m.root.updateWorldMatrix(true, true);
          const bx = (this._bx || (this._bx = new THREE.Box3())).makeEmpty();
          const b2 = this._bx2 || (this._bx2 = new THREE.Box3());
          m.root.traverse((/** @type {any} */ o) => {
            if (!o.isMesh || !o.visible || o.userData.hpWires || o.name === 'footBlob' || o === m.blob) return;
            const g = o.geometry; if (!g) return;
            if (!g.boundingBox) g.computeBoundingBox();
            if (g.boundingBox && !g.boundingBox.isEmpty()) bx.union(b2.copy(g.boundingBox).applyMatrix4(o.matrixWorld));
          });
          if (bx.isEmpty()) this.fitE = { w: 6, h: 5, cy: 2.5 };
          else { const sz = bx.getSize(_v); this.fitE = { w: Math.hypot(sz.x, sz.z), h: sz.y, cy: (bx.min.y + bx.max.y) / 2 }; }
        } catch (e) { this.fitE = { w: 6, h: 5, cy: 2.5 }; }
      }
    }
    const R = this.fitR, E = this.fitE || { w: 6, h: 5, cy: 2.5 }, fw = Math.max(120, R.x1 - R.x0), fh = Math.max(120, R.y1 - R.y0);
    const tall = E.h * 0.82 + E.w * 0.42; // on screen: height seen from above, plus the depth of the footprint
    const vh = Math.max((E.w * 1.04 * H) / (fw * 0.94), (tall * H) / (fh * 0.92));
    const upp = Math.max(px.viewHeight, 1) / H; // world units per screen pixel, at the view as it is now
    app.hFit = { vh, shift: ((R.x0 + R.x1) / 2 - W / 2) * upp, lift: ((R.y0 + R.y1) / 2 - H / 2) * upp * 1.15, cy: E.cy };
    if (mag) { m.root.getWorldPosition(_v); _v.y += E.cy; px.worldToScreen(_v, _s); px.inspectAt.set(clamp(_s.x / W, 0.2, 0.8), clamp(1 - _s.y / H, 0.2, 0.8)); } // magnify about the frame, wherever it stands
  }
  tick(dt) {
    const app = this.app;
    if (app.rangeMode) this._rangeTick(dt);
    if (this.say && this.say.t > 0) this.say.t -= dt;
    this.demoT = Math.max(0, this.demoT - dt);
    if (!this.on) { app.hFit = null; return; }
    this._pad(dt);
    const hub = document.getElementById('hub'), mk = document.getElementById('bmark'), hs = this.hs();
    if (hub) hub.classList.toggle('turning', !!app.dragging);
    if (app.dragging && !(app.save.tut || {}).hangarHint) {
      this._turnT = (this._turnT || 0) + dt;
      if (this._turnT > 0.28) { (app.save.tut || (app.save.tut = {})).hangarHint = true; app.saveNow(); const ch = document.querySelector('.bhint .coach'); if (ch) ch.remove(); }
    } else this._turnT = 0;
    this._fit(dt, hub);
    if (!mk) return;
    if ((this.posT = (this.posT || 0) - dt) <= 0) { this.posT = 0.15; this._pos(); }
    // the marker follows what is pointed at: a slot tab, else a part of the frame itself, else it sits on the slot whose list is open
    const tabSlot = this.tabHov && document.querySelector('.bslots .slot:hover') ? this.tabHov : null, frSlot = !tabSlot && this.frameHov ? this.frameHov : null;
    const mslot = tabSlot || frSlot || hs.slot, a = this.anchor(mslot, _v);
    if (!a || app.dragging) { mk.classList.add('hidden'); return; }
    app.px.worldToScreen(a, _s);
    const R = this.fitR;
    if (R && !hs.b.hide && (_s.x < R.x0 + 10 || _s.x > R.x1 - 10 || _s.y < R.y0 + 10 || _s.y > R.y1 - 10)) { mk.classList.add('hidden'); return; }
    mk.classList.remove('hidden');
    mk.style.left = (R && !hs.b.hide && R.x1 - R.x0 > 116 ? clamp(_s.x, R.x0 + 56, R.x1 - 56) : _s.x) + 'px';
    mk.style.top = _s.y + 'px';
    const tryOn = mslot === hs.slot && this.trying && hs.b.hov ? this.trying : ''; mk.classList.toggle('try', !!tryOn);
    const fit = this.fitted && this.fitted.t > 0 && this.fitted.slot === mslot ? this.fitted : null; if (this.fitted) this.fitted.t -= dt; mk.classList.toggle('fit', !!fit && !tryOn);
    // pointing at a row lights its slot on the frame; pointing at a part of the frame names what is worn there (and lights its tab and row)
    const worn = frSlot && PARTS[app.save.loadout[frSlot]] ? PARTS[app.save.loadout[frSlot]].name[Theme.idx] : '', sl = SLOT_LABEL[mslot] ? SLOT_LABEL[mslot][Theme.idx] : mslot === 'pilot' ? L('Driver', 'Pilot') : mslot === 'ext' ? L('Extras', 'Extensions') : '';
    mk.classList.toggle('hot', !tryOn && !fit && (!!frSlot || (mslot === hs.slot && !!hs.b.hov)));
    const lab = tryOn ? `${L('Trying on', 'PREVIEW')}: ${tryOn}` : fit ? `✔ ${fit.name}` : worn ? `${sl}: ${worn}` : sl; if (mk.lastChild && mk.lastChild.textContent !== lab) mk.lastChild.textContent = lab;
  }

  // ---------------- test range ----------------
  // A bare practice ground (RANGE below): no objective, banners, story, director or rewards. Five dummies stand where they are put:
  // three still ones at short, middle and long reach, one that paces side to side, and one that marks a lane so the dash can be tried.
  range() {
    const app = this.app; if (app.state !== 'hub') return;
    const B = this.hs().b;
    if (B.prop) {
      app.audio.play('error');
      this.ui.toast(L('Take or pass on the suggested outfit first.', 'APPLY OR DISMISS SUGGESTED BUILD FIRST'));
      return;
    }
    const st = computeStats(app.save.loadout);
    if (!st.valid) {
      app.audio.play('error');
      const cb = /** @type {HTMLElement | null} */ (document.querySelector('.capb'));
      if (cb) { cb.classList.remove('shake'); void cb.offsetWidth; cb.classList.add('shake'); }
      this.ui.toast(st.overweight ? L('Too heavy to go out. Lighten the load first.', 'OVERWEIGHT // CANNOT DEPLOY') : L('Too hungry to go out. Fewer gadgets, or a bigger body.', 'POWER DEFICIT // CANNOT DEPLOY'));
      return;
    }
    app.rangeMode = true; app.skipCine = true; this.rangeClearDom();
    if (app.audio) app.audio.play('doorIn');
    app._startBattle(RANGE, { viaDoor: true });
  }
  rangeClearDom() {
    this._rangeLeaving = false;
    if (this.rg) {
      if (this.rg.bar && this.rg.bar.isConnected) this.rg.bar.remove();
      if (this.rg.tagsEl && this.rg.tagsEl.isConnected) this.rg.tagsEl.remove();
    }
    const oldBar = document.getElementById('brange'); if (oldBar) oldBar.remove();
    const oldTags = document.getElementById('brtags'); if (oldTags) oldTags.remove();
    this.rg = null;
  }
  rangeReset() {
    const app = this.app, b = app.battle, R = this.rg;
    if (!b || !R || app.state !== 'battle') return;
    const p = b.player;
    if (p) {
      p.x = b.spawnAt[0]; p.z = b.spawnAt[1]; p.vx = p.vz = 0; p.gy = 0; p.y = 0;
      p.hp = p.maxHp; p.energy = p.maxEnergy; p.heat = 0; p.overheated = false; p.ventT = 0;
      p.dashCd = 0; p.dashT = 0; p.specCd = 0; p.backCd = 0;
      if (p.backCds) { p.backCds[0] = 0; p.backCds[1] = 0; }
      if (p.backs && p.chargesArr) { for (let i = 0; i < p.backs.length; i++) p.chargesArr[i] = p.backs[i].charges || 0; p.charges = p.chargesArr[p.backI || 0] || 0; }
      if (p.wardMax) p.ward = p.wardMax;
      for (const g of p.guns || []) { g.cd = 0; g.charge = 0; g.burstLeft = 0; }
    }
    if (b.proj && b.proj.list) b.proj.list.length = 0;
    if (b.zones && b.zones.dishes && b.zones._dropDish) {
      for (const d of b.zones.dishes) b.zones._dropDish(d);
      b.zones.dishes.length = 0;
    }
    R.log.length = 0; R.head = 0; R.peak = 0; R.dpsTxt = ''; R.lane = 1.5;
    for (const s of R.spots) {
      const e = s.e;
      if (e && e.alive) {
        if (e.mv) { if (e.mv.h && e.mv.h.cancel) e.mv.h.cancel(); e.mv = null; }
        e._dummyFree = false; s.free = 0;
        e.x = s.home.x; e.z = s.home.z; e.vx = e.vz = 0; e.kx = e.kz = 0;
        e.hp = e.maxHp; e.hp0 = e.maxHp; s.hp = e.maxHp; e._acc = 0;
        e.stunT = 0; e.slowT = 0; e.burnT = 0; e.burnDps = 0; e.markT = 0; e.chill = 0;
        if (e.mech && e.mech.setFullness) e.mech.setFullness(0);
        if (e._st) { e._st.chillT = 0; e._st.frozenT = 0; e._st.shockT = 0; e._st.stickyT = 0; e._st.lock = 0; }
        if (e._cc) { e._cc.n = 0; e._cc.imm = 0; e._cc.last = -99; }
      } else {
        s.e = null; s.wait = 0;
        if (!s.pend) {
          s.pend = true; R.pendN++;
          b.pending.push({ t: 0, type: s.type, x: s.home.x, z: s.home.z, opts: { noSquad: true, noMod: true, noDrop: true, dummy: true, range: s } });
        }
      }
    }
    if (app.audio) app.audio.play('equip', { vol: 0.45, pitch: 1.15 });
  }
  _rangeTick(dt) {
    const app = this.app, b = app.battle; if (!b || app.state !== 'battle') return;
    const p = b.player; if (!p) return; p.hp = p.maxHp;
    if (b.state !== 'play') return;
    if (!this.rg || this.rg.b !== b) {
      this.rangeClearDom();
      b.banner = () => {}; if (b.director) b.director.update = () => {};
      const W = b.world, ok = (x, z) => !W.inside || W.inside(x, z);
      let dir = [0, 1], best = -1;
      for (const d of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, 0.7]]) {
        let n = 0; for (let r = 4; r <= 30; r += 2) { if (!ok(p.x + d[0] * r, p.z + d[1] * r)) break; n++; }
        if (n > best) { best = n; dir = d; }
      }
      const sx = -dir[1], sz = dir[0], at = (r, s) => ({ x: p.x + dir[0] * r + sx * s, z: p.z + dir[1] * r + sz * s });
      const spots = [
        { type: 'grunt', home: at(7, 0), tag: L('Near · 7m', 'NEAR · 7M') },
        { type: 'heavy', home: at(15, -3), tag: L('Middle · 15m', 'MID · 15M') },
        { type: 'grunt', home: at(25, 2), tag: L('Far · 25m', 'FAR · 25M') },
        { type: 'grunt', home: at(12, 0), move: 6, tag: L('Pacing · 12m', 'MOVING · 12M') },
        { type: 'charger', home: at(14, 8), lane: true, tag: L('Marks a lane: dash', 'LANE // DASH') },
      ];
      const bar = el(`<div id="brange" class="panel"><b>${L('Test kitchen', 'TEST RANGE')}</b> <span id="brdps"></span> <button class="fbtn" data-b="rangereset" title="${L('Restore dummies and cooldowns', 'Reset dummies and cooldowns')}">↺ ${L('Reset', 'Reset')}</button> <button class="fbtn on" data-b="rangeexit">${L('Back to the kitchen', 'Return to bay')}</button></div>`);
      const tagsEl = el('<div id="brtags" aria-hidden="true"></div>');
      for (const s of spots) {
        s.wait = 0.02; s.pend = false; s.e = null; s.free = 0;
        const tel = el(`<span class="rtag">${esc(s.tag)}</span>`);
        tagsEl.append(tel); s.tagEl = tel; s._tx = -999; s._ty = -999; s._vis = true;
      }
      this.ui.overlayEl.append(tagsEl, bar);
      this.rg = /** @type {any} */ ({
        b, t: 0, log: [], head: 0, peak: 0, dpsTxt: '', dir, side: [sx, sz], lane: 2.2, pendN: 0,
        bar, dpsEl: bar.querySelector('#brdps'), tagsEl, spots,
      });
    }
    const R = this.rg;
    if (!R.bar.isConnected) this.ui.overlayEl.append(R.tagsEl, R.bar);
    R.t += dt;
    let lost = 0;
    const snapK = 1 - Math.exp(-7 * dt);
    const vw = window.innerWidth, vh = window.innerHeight;
    for (let i = 0; i < R.spots.length; i++) {
      const s = R.spots[i], e = s.e;
      let lx = s.home.x, lz = s.home.z;
      if (e && e.alive) {
        if (s.hp !== undefined && e.hp < s.hp) lost += s.hp - e.hp;
        s.hp = e.hp;
        if (s.lane) {
          R.lane -= dt;
          if (R.lane <= 0 && !s.free) {
            s.free = 2.6; R.lane = 6; e.stunT = 0; e._mvBreak = false; e._dummyFree = true;
            try { if (e.forceMove) e.forceMove(); } catch (err) { report('hangarUi:rangeForceMove', err); }
          }
          if (s.free) {
            s.free -= dt;
            if (s.free <= 0) {
              s.free = 0; e._dummyFree = false;
              if (e.mv) { if (e.mv.h && e.mv.h.cancel) e.mv.h.cancel(); e.mv = null; }
              e.x = s.home.x; e.z = s.home.z; e.vx = e.vz = 0;
            }
          }
        }
        if (!s.free) {
          const off = s.move ? Math.sin(R.t * 1.1) * s.move : 0;
          const tx = s.home.x + R.side[0] * off, tz = s.home.z + R.side[1] * off;
          e.x += (tx - e.x) * snapK; e.z += (tz - e.z) * snapK;
          if (e.cd !== undefined) e.cd = Math.max(e.cd, 1);
          e.mcd = Math.max(e.mcd || 0, 1);
        }
        lx = e.x; lz = e.z;
      } else {
        if (e && s.hp > 0) { lost += s.hp; s.hp = 0; }
        s.e = null;
        if (!s.pend) {
          s.wait -= dt;
          if (s.wait <= 0) {
            s.pend = true; s.wait = 1.4; R.pendN++;
            b.pending.push({ t: 0.02, type: s.type, x: s.home.x, z: s.home.z, opts: { noSquad: true, noMod: true, noDrop: true, dummy: true, range: s } });
          }
        } else {
          for (let j = 0; j < b.enemies.length; j++) {
            const q = b.enemies[j];
            if (q.alive && q._rangeSpot === s) {
              s.e = q; s.pend = false; R.pendN = Math.max(0, R.pendN - 1);
              s.hp = q.hp; s.free = 0; q.noDrop = true; q.state = 'fight'; q.untargetable = false;
              break;
            }
          }
        }
      }
      if (s.tagEl) {
        _v.set(lx, 0.15, lz);
        app.px.worldToScreen(_v, _s);
        const vis = _s.x > 24 && _s.x < vw - 24 && _s.y > 40 && _s.y < vh - 16;
        if (vis !== s._vis) { s._vis = vis; s.tagEl.style.display = vis ? '' : 'none'; }
        if (vis) {
          const rx = Math.round(_s.x), ry = Math.round(_s.y + 14);
          if (rx !== s._tx || ry !== s._ty) { s._tx = rx; s._ty = ry; s.tagEl.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, 0)`; }
        }
      }
    }
    if (R.pendN === 0) {
      for (let j = 0; j < b.enemies.length; j++) {
        const q = b.enemies[j];
        if (q.alive && !q._rangeSpot) {
          try { q.alive = false; if (q.beam) { q.beam.release(); q.beam = null; } if (q.mech) q.mech.dispose(); else if (q.root && q.root.parent) q.root.parent.remove(q.root); } catch (err) { report('hangarUi:rangeStray', err); }
        }
      }
    }
    if (lost > 0) R.log.push(R.t, lost);
    const cut = R.t - 3;
    while (R.head < R.log.length && R.log[R.head] < cut) R.head += 2;
    if (R.head > 64 && R.head * 2 >= R.log.length) { R.log.splice(0, R.head); R.head = 0; }
    let sum = 0;
    for (let i = R.head + 1; i < R.log.length; i += 2) sum += R.log[i];
    const dps = sum / 3; if (dps > R.peak) R.peak = dps;
    if (R.dpsEl) {
      const txt = `${L('Per second', 'DPS')} ${Math.round(dps)} · ${L('best', 'PEAK')} ${Math.round(R.peak)}`;
      if (R.dpsTxt !== txt) { R.dpsTxt = txt; R.dpsEl.textContent = txt; }
    }
  }
  rangeExit() {
    const app = this.app;
    if (this._rangeLeaving) return;
    this._rangeLeaving = true;
    app.paused = false;
    if (app.audio && app.audio.suspend) app.audio.suspend(false);
    if (app.audio) app.audio.play('doorIn');
    if (this.rg) {
      if (this.rg.bar) this.rg.bar.classList.add('ui-out');
      if (this.rg.tagsEl) this.rg.tagsEl.classList.add('ui-out');
    }
    const finish = () => {
      this._rangeLeaving = false;
      app.rangeMode = false;
      this.rangeClearDom();
      app.skipCine = false;
      this.ui.hideHud();
      app.gotoHub('hangar');
    };
    if (this.ui && this.ui.doorTransition) this.ui.doorTransition('range-out', finish);
    else finish();
  }
}
