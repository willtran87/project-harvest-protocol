// @ts-check
import { tierOf, tierCost } from '../mech/species-data.js';
import { rebindKey } from '../core/input.js';
import { thumb } from './thumbs.js';
const thImg = (id, paint, cls) => { const u = thumb(id, paint); return u ? `<img class="${cls}" src="${u}" alt="">` : ''; };
// DOM interface: title, hub (hangar/shop + missions), dialogue, HUD, results.
import './style.css';
import './transitions.css';
import './title.css';
import './menu-polish.css';
import { setTransform, setDisplay } from './domwrite.js';
import * as THREE from 'three';
import { Theme, tx, w } from '../core/theme.js';
import { PARTS, PART_LIST, computeStats, weaponDps, extSlots } from '../mech/parts.js';
import { MISSIONS } from '../data/missions.js';
import { PILOTS, EXTS, applyMods } from '../mech/mods.js';
import { STORY, WING_LINES } from '../data/story.js';
import { drawPortrait as drawPortraitHi } from './portraits.js';
import { fmtTime, clamp } from '../core/util.js';
import { modWeapon } from '../mech/extras-data.js';
import { dashName } from '../mech/frame-data.js';
import { BIND_ACTIONS, DEFAULT_BINDS, SAVE_STATUS, slotInfo, currentSlot } from '../core/save.js';
import { inkCss } from '../game/marks.js';
import { BuildScreen } from './hangar-ui.js';
import { vocFor } from './voc-data.js';
import { ordersScreen, ordersAction, installNav, lastMission, ask, warmOrderPics } from './orders.js';
import { HudX, hudSettingsHtml } from './hudx.js';
import { bossHud } from './bossbar.js';
import { rebindPad, PAD_DEFAULTS } from '../core/input.js';

/** @type {typeof import('./journal.js') | null} */
let _journalMod = null;
/** @type {Promise<typeof import('./journal.js')> | null} */
let _journalP = null;
function loadJournal() {
  if (_journalMod) return Promise.resolve(_journalMod);
  if (!_journalP) {
    _journalP = Promise.all([
      import('./journal.js'),
      import('../gfx/still-life.js').then((S) => S.ensureStillLifeChapter('all')),
    ]).then(([J]) => {
      _journalMod = J;
      return J;
    });
  }
  return _journalP;
}

/** @param {string} html @returns {HTMLElement} */
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return /** @type {HTMLElement} */ (t.content.firstElementChild); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const _v = new THREE.Vector3(), _s = { x: 0, y: 0 };
// the goal pointer (guide-fix): badge size, the label's reach below its centre, and the clamp's margins (side, top, bottom: as the hostile arrows)
export const GOALPTR = { size: 30, label: 38, half: 30, side: 46, top: 84, bottom: 150 }; /* half: half the width kept clear of the panels, wide enough for the distance label in any font */
// a five-point star path on the minimap (the goal filled gold, a side objective outlined lilac)
const mapStar = (g, x, y, R, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R; if (i) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
const L = (cozy, war) => (Theme.idx ? war : cozy);
// Market-only reading matter: the loading card, the pause card and the thank-you card draw from these.
const COZY_NOTES = [
  ['Recipe', 'Toast, properly: bread, patience, and butter while it is still too hot to hold.'],
  ['Recipe', 'Pancakes for one: one egg, one cup, and one more than you meant to make.'],
  ['Recipe', 'Stock: everything you nearly threw away, and time.'],
  ['Recipe', 'Dumplings: fold twelve, eat the thirteenth to check.'],
  ['Recipe', 'Tea: boil, pour, wait. The waiting is the recipe.'],
  ['Tabs says', 'If the market starts to feel like home, tell me. I will not mind. I will only talk louder.'],
  ['Tabs says', 'A tidy counter is a confident explanation. It is the load-bearing kind.'],
  ['Tabs says', 'Slide through the crowd, not into it. Correction: sometimes into it.'],
  ['Tabs says', 'Spice running high? Cool off before the pot boils over.'],
  ['Tabs says', 'Everyone who wakes up wakes up hungry. I have budgeted accordingly.'],
  ['Doodle', '(=^.^=)   drawn on the back of an order slip'],
  ['Doodle', '[ kettle ]  ->  [ toast ]  ->  :)   the whole plan, as filed'],
  ['Doodle', '~ ~ ~  steam, probably. Or a very calm ghost.'],
  ['Kitchen tip', 'Hold the dash to keep sliding. Let go to stop. Butter helps with neither.'],
  ['Kitchen tip', 'Packs sit on the two pack keys. The kettle is not a pack. Do not fit the kettle.'],
  ['Kitchen tip', 'A matching head and body share a talent. Mismatched ones share a wardrobe.'],
];
const WOKE_NOTES = ['I was having the nicest dream. Thank you anyway.', 'Is it morning? It smells like morning.', 'Somebody had my seat. I think it was me.', 'I would like toast. And my own name back, please.', 'That was a long lunch.'];

// One vocabulary per layer (voc-data.js). Shared text is written once and re-worded for the layer it is shown in.
// voc(text): re-word for the current layer (market words in the market, war words in the war layer)
export const voc = (t) => vocFor(t, Theme.idx === 1);

// Hangar slots, grouped.
export const GROUPS = [
  { id: 'frame', n: ['Frame', 'Frame'], slots: ['head', 'core', 'arms', 'legs', 'tail', 'mantle'] },
  { id: 'weapons', n: ['Utensils', 'Weapons'], slots: ['wl', 'wr', 'ml', 'mr'] },
  { id: 'packs', n: ['Packs', 'Packs'], slots: ['bl', 'br', 'sl', 'sr', 'ext'] },
  { id: 'tuning', n: ['Tuning', 'Tuning'], slots: ['pilot', 'dash', 'tune', 'perk'] },
  { id: 'style', n: ['Style', 'Style'], slots: ['pattern', 'hat', 'flair', 'paint'] },
];
export const groupOf = (slot) => (GROUPS.find((g) => g.slots.includes(slot)) || GROUPS[0]).id;
export const groupSlots = (g) => (g.id === 'style' && !Theme.idx ? g.slots.filter((s) => s !== 'paint') : g.slots);
const KEYNAMES = { Mouse0: 'LMB', Mouse2: 'RMB', Escape: 'Esc', Space: 'Space',ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Enter: 'Enter', Backspace: 'Bksp', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\' };
const keyName = (c) => KEYNAMES[c] || String(c || '?').replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');

// What a part is for, in one word, so the list can be filtered by role.
const WROLE = { bullet: ['Quick', 'Rapid'], shell: ['Hefty', 'Heavy'], laser: ['Steady', 'Beam'], flame: ['Spray', 'Spray'], plasma: ['Splash', 'Burst'], rail: ['Skewer', 'Pierce'], missile: ['Seeking', 'Homing'], lob: ['Tossed', 'Lobbed'], blade: ['Close-up', 'Melee'] };
const BROLE = { strike: ['Punchy', 'Strike'], guard: ['Protective', 'Defence'], help: ['Helpful', 'Support'], auto: ['Always on', 'Passive'] };
const BKIND = {
  missile: 'strike', swarm: 'strike', mortar: 'strike', arty: 'strike', mines: 'strike', barrage: 'strike', ring: 'strike', pulse: 'strike', ventburst: 'strike', sentry: 'strike',
  ion: 'strike', railpack: 'strike', gatturret: 'strike', grapple: 'strike', carpet: 'strike', cryobomb: 'strike', tether: 'strike', flak: 'strike', jetslam: 'strike', bitrack: 'strike',
  shield: 'guard', armor: 'guard', jelly: 'guard', thorns: 'guard', taunt: 'guard', decoy: 'guard', opening: 'guard', blink: 'guard', cover: 'guard', mirror: 'guard',
  repair: 'help', medic: 'help', cleanse: 'help', chrono: 'help', field: 'help', over: 'help', copy: 'help', beacon: 'help', autoload: 'help', amp: 'help', wing: 'help',
  cool: 'auto', boost: 'auto', scale: 'auto', income: 'auto', drone: 'auto',
};
const TROLE = { guard: ['Protective', 'Guard'], move: ['Footwork', 'Mobility'], trick: ['Table Trick', 'Control'], help: ['Helpful', 'Utility'] };
const TKIND = { sweep: 'guard', kick: 'guard', ballast: 'guard', gun: 'guard', flail: 'guard', bristle: 'guard', carve: 'move', cutback: 'move', trim: 'move', slam: 'move', snap: 'move', coolwake: 'move', tether: 'trick', veil: 'trick', autotomy: 'trick', primer: 'trick', static: 'trick', caltrop: 'trick', mend: 'help', spotter: 'help', salvage: 'help' };
const MKIND = {
  plate: 'guard', carapace: 'guard', screen: 'guard', candle: 'guard', potlid: 'guard', siegebrow: 'guard', quills: 'guard',
  glide: 'move', updraft: 'move', slipstream: 'move', surge: 'move', boiler: 'move', turbine: 'move', flywheel: 'move', siren: 'move',
  startle: 'trick', cloche: 'trick', sundae: 'trick', bell: 'trick', censer: 'trick', drum: 'trick', prism: 'trick', hive: 'trick',
  fin: 'help', steamsnap: 'help', rally: 'help', standard: 'help', sense: 'help', lantern: 'help', gills: 'help', tractor: 'help',
};
const MROLE = { prep: ['Prep', 'Handling'], infuse: ['Infusion', 'Payload'], finish: ['Finisher', 'Tactical'] };
const THIRDS = {};
export function roleOf(p) {
  if (p.kind === 'weapon') return WROLE[p.wk] || null;
  if (p.kind === 'wmod') return p.wrole ? MROLE[p.wrole] || null : null;
  if (p.kind === 'back') return p.bk === 'none' ? null : BROLE[BKIND[p.bk] || 'help'];
  if (p.kind === 'tail') return p.tl ? TROLE[TKIND[p.tl] || 'help'] : null;
  if (p.kind === 'mantle') return p.mt ? TROLE[MKIND[p.mt] || 'help'] : null;
  if (!['head', 'core', 'arms', 'legs'].includes(p.kind)) return null;
  let T = THIRDS[p.kind];
  if (!T) { const l = PART_LIST.filter((q) => q.kind === p.kind), a = l.map((q) => q.armor || 0).sort((x, y) => x - y), wt = l.map((q) => q.weight || 0).sort((x, y) => x - y); T = THIRDS[p.kind] = { hi: a[Math.floor(a.length * 0.66)], lo: wt[Math.floor(wt.length * 0.34)] }; }
  return (p.armor || 0) >= T.hi ? ['Sturdy', 'Guard'] : (p.weight || 0) <= T.lo ? ['Nimble', 'Light'] : ['All-round', 'Balanced'];
}

// The numbers the stat sheet shows: parts, sets, tiers, species abilities, pilot, extensions and weapon mods all applied.
export function sheetStats(lo, pilot, exts) {
  const S = applyMods(computeStats(lo), pilot, exts), P = S.parts;
  const mlW = modWeapon(P.wl, P.ml), mrW = modWeapon(P.wr, P.mr);
  const dps = (m) => {
    const c = clamp(S.crit + (m.handCrit || 0), 0, 1);
    return weaponDps(m) * (m.wk === 'blade' ? S.melee : S.rof) * (1 + c * ((S.critMul || 2) - 1));
  };
  S.dpsL = dps(mlW); S.dpsR = dps(mrW);
  S.heatUp = (mlW.wk === 'laser' ? mlW.heat : mlW.heat * (mlW.rate || 0) * (mlW.wk === 'blade' ? 1 : S.rof))
    + (mrW.wk === 'laser' ? mrW.heat : mrW.heat * (mrW.rate || 0) * (mrW.wk === 'blade' ? 1 : S.rof));
  S.reach = Math.max(mlW.range || 0, mrW.range || 0) * (S.rangeMul || 1);
  return S;
}

export class UI {
  /** @type {HTMLElement} */ root;
  /** @type {any[]} */ ftPool = [];
  /** @type {any} */ dlg = null;
  /** @type {any} */ hubState;
  /** @type {string | null} */ rebind = null;
  /** @type {string | null} */ padRebind = null;
  /** @type {number | undefined} */ _padAt;
  /** @type {boolean} */ settingsOpen = false;
  /** @type {boolean} */ pauseSettings = false;
  /** @type {boolean} */ pauseGuide = false;
  /** @type {string} */ saveMsg = '';
  /** @type {any} */ onContinue = null;
  /** @type {any} */ _veilT;
  /** @type {number} */ _dipId = 0;
  /** @type {number} */ _dwId = 0;
  /** @type {number} */ _lwId = 0;
  /** @type {number | undefined} */ _noteI;
  /** @type {string} */ _lastHubTab = '';
  /** @type {string} */ _lastHubTheme = '';
  /** @type {boolean} */ _journalFromTitle = false;
  /** @type {any} */ _cineT;
  /** @type {any} */ _audPrevT;
  /** @type {any} */ _warmOrdT;
  /** @type {number | undefined} */ _slTickAt;
  /** @type {boolean} */ _saidDone = false;
  /** @type {any} */ h = null;
  /** @type {number} */ helpT = 0;
  /** @type {number} */ mapT = 0;
  /** @type {number} */ buffT = 0;
  /** @type {string} */ buffKey = '';
  /** @type {any} */ _ha = {};
  /** @type {any} */ _mapBake = null;
  /** @type {any} */ _goal = null;
  /** @type {any} */ _goalEl = null;
  /** @type {number} */ _gpT = 0;
  /** @type {DOMRect[] | undefined} */ _gpR;
  /** @type {number} */ _psT = 0;
  /** @type {any} */ wingEl = null;
  /** @type {boolean} */ _wasPaused = false;
  /** @type {Array<(game: any) => void>} */ onShowHud = [];
  /** @type {Array<(kind: 'title' | 'hub') => (() => void) | null>} */ _aroundRedraw = [];
  /** @type {((now: number) => void) | null} */ _navTick = null;
  constructor(app) {
    this.app = app;
    this.root = /** @type {HTMLElement} */ (document.getElementById('ui'));
    this.screen = el('<div id="screenroot" style="position:absolute;inset:0"></div>');
    this.hudEl = el('<div id="hud" class="hidden"></div>');
    this.floats = el('<div id="floats"></div>');
    this.bannerEl = el('<div id="banner"></div>');
    this.overlayEl = el('<div id="overlayroot" style="position:absolute;inset:0"></div>');
    this.fadeEl = el('<div id="fade"></div>');
    this.cursor = el('<div id="cursor" class="hidden"><i></i></div>');
    this.cineEl = el('<div id="cine" class="hidden"><div class="shutter"></div><div class="bar t"></div><div class="bar b"></div><div class="card"><div class="cn"></div><div class="cs"></div></div><div class="lab"></div><div class="skip">any key to skip</div></div>');
    this.root.append(this.screen, this.hudEl, this.floats, this.bannerEl, this.cineEl, this.overlayEl, this.fadeEl, this.cursor);
    this.ftPool = /** @type {any[]} */ ([]);
    for (let i = 0; i < 46; i++) { const d = el('<div class="ft hidden"></div>'); this.floats.append(d); this.ftPool.push({ d, life: 0, x: 0, y: 0, z: 0, T: 1 }); }
    this.dlg = null; this.hubState = /** @type {any} */ ({ tab: 'hangar', slot: 'wl', group: 'weapons', mission: null, filt: { own: 'all', sp: '', role: '' }, filtKind: '' });
    this.rebind = null; this.pauseSettings = false;
    this.build = new BuildScreen(this); // the Kitchen / Frame Bay build screen
    this.hudx = new HudX(this); this._tmpV = _v; this._tmpS = _s; this.partsRef = PARTS; this.missionsRef = MISSIONS; this.padRebind = null; // banner queue, prompts, field guide, comfort settings (ui/hudx.js)
    // a mouse button can be given to an action too while the settings panel is waiting
    window.addEventListener('mousedown', (e) => { const et = e.target instanceof Element ? e.target : null; if (!this.rebind || e.button > 2 || e.button === 1 || (et && et.closest('[data-a]'))) return; e.preventDefault(); e.stopImmediatePropagation(); const a = this.rebind, st = this.app.save.settings; this.rebind = null; const nb = rebindKey({ ...DEFAULT_BINDS, ...(st.binds || {}) }, a, 'Mouse' + e.button); if (nb) { st.binds = nb; this.app.applySettings(); } this._refreshSettings(); }, true);
    // while the settings panel is waiting for a key, that key goes nowhere else
    window.addEventListener('keydown', (e) => {
      if (!this.rebind) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const a = this.rebind, st = this.app.save.settings; this.rebind = null;
      if (e.code !== 'Escape') {
        const nb = rebindKey({ ...DEFAULT_BINDS, ...(st.binds || {}) }, a, e.code); // swaps with whoever had it
        if (!nb) { this.rebind = a; return; } // a key the game keeps for itself: keep waiting
        st.binds = nb;
        this.app.applySettings();
      }
      this._refreshSettings();
    }, true);
    this.t = 0;
    window.addEventListener('mousemove', (e) => {
      if (this.cursor.classList.contains('hidden')) return;
      this.cursor.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    });
    window.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    this.root.addEventListener('click', (e) => this._click(e));
    this.root.addEventListener('mouseover', (e) => this._hover(e, true));
    this.root.addEventListener('mouseout', (e) => this._hover(e, false));
    this.root.addEventListener('input', (e) => this._input(e));
    window.addEventListener('keydown', (e) => {
      if (this.dlg && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); if (!e.repeat) this._advance(); }
      else if (this.dlg && e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this._endDialogue(); } // Escape closes a scene, same as Skip
    });
    installNav(this); // arrows / D-pad through the menus, with the focus kept across redraws (ui/orders.js)
  }

  // ---------------- events ----------------
  _click(e) {
    const et = e.target instanceof Element ? e.target : null;
    const t = /** @type {HTMLElement | null} */ (et && et.closest('[data-a]'));
    if (this.dlg && !t) { this._advance(); return; }
    if (!t) return;
    const a = t.dataset.a || '', v = t.dataset.v || '', app = this.app;
    app.audio.init();
    if (ordersAction(this, a, v, t)) return; // mission list: locked rows, difficulty, launch feedback (ui/orders.js)
    if (a === 'titlejournal') {
      loadJournal().catch(() => {});
      app.audio.play('doorIn');
      this._journalFromTitle = true;
      this.doorTransition('journal-in', () => {
        app.titleFade = 1;
        app.px.fx.fade = 1;
        app.gotoHub('journal');
      });
      return;
    }
    if (_journalMod && _journalMod.journalAction(this, a, v, t)) return;
    app.audio.play('click');
    switch (a) {
      case 'start': app.startGame(); break;
      case 'newgame': this._askReset(tx(['Start fresh?', 'PURGE RECORD?']), tx(['Start fresh', 'Purge'])); break; // asked in a panel of the game's own (ui/orders.js ask), not a browser box
      case 'settings': this.settingsOpen = !this.settingsOpen; this.rebind = null; this.showTitle(); break;
      case 'psettings': this.pauseSettings = !this.pauseSettings; this.rebind = null; this.showPause(); break;
      case 'rebind': this.rebind = this.rebind === v ? null : v; this._refreshSettings(); break;
      case 'calm': { const st = app.save.settings; st.calm = st.calm ? 0 : 1; Object.assign(st, st.calm ? { shake: 0.3, fxq: 1, calmFlash: 1, calmWarp: 1, speed: 0.85 } : { shake: 1, fxq: 2, calmFlash: 0, calmWarp: 0, speed: 1 }); app.applySettings(); this._refreshSettings(); break; }
      case 'bindreset': this.app.save.settings.binds = { ...DEFAULT_BINDS }; this.rebind = null; this.app.applySettings(); this._refreshSettings(); break;
      // saved games (title menu only): three slots, a copyable export, import, and starting over
      case 'saveslot': this.app.switchSlot(+v); break; // not 'slot': that name is the build screen's part-slot tabs, and sharing it reloaded the page on every tab
      case 'saveexport': { const line = this.app.exportText(); const done = () => { this.saveMsg = 'Copied. Paste it somewhere safe.'; this._refreshSettings(); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(line).then(done, () => this._askCopy(line)); else this._askCopy(line); break; }
      case 'savefile': { const blob = new Blob([this.app.exportText()], { type: 'text/plain' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'harvest-protocol-save.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); break; }
      case 'saveimport': ask(this, { title: tx(['Bring a saved game back', 'RESTORE A RECORD']), body: tx(['Paste the line you copied, or the contents of the file you saved. It takes the place of the game in this slot.', 'Paste the line you copied, or the contents of the saved file. It replaces the record in this slot.']), input: tx(['Paste the saved game line here', 'Paste the saved line here']), ok: tx(['Put it in this slot', 'Restore']), cancel: tx(['Never mind', 'Cancel']), onOk: (text) => { if (!String(text).trim()) throw new Error(tx(['Paste the line in first.', 'Nothing pasted.'])); this.app.importText(text); } }); break; // importText throws a readable message on junk: the panel shows it and stays open
      case 'savereset': this._askReset(tx(['Start this slot over?', 'RESET THIS SLOT?']), tx(['Start over', 'Reset']), true); break;
      case 'padreset': this.app.save.settings.padBinds = {}; this.padRebind = null; this.app.input.padWait = null; this.app.applySettings(); this._refreshSettings(); break;
      case 'padrebind': { const st = this.app.save.settings, inp = this.app.input; if (this.padRebind === v) { this.padRebind = null; inp.padWait = null; } else { this.padRebind = v; inp.padWait = (i) => { const nb = rebindPad({ ...PAD_DEFAULTS, ...(st.padBinds || {}) }, v, i); this.padRebind = null; if (nb) { st.padBinds = nb; this.app.applySettings(); } this._refreshSettings(); }; } this._refreshSettings(); break; }
      case 'guide': this.pauseGuide = !this.pauseGuide; this.pauseSettings = false; this.showPause(); break;
      case 'easier': { const st = this.app.save.settings; st.diff = Math.max(0, (st.diff ?? 1) - 1); this.app.applySettings(); app.retry(); break; }
      case 'group': { const g = GROUPS.find((x) => x.id === v) || GROUPS[0]; this.hubState.group = v; this.hubState.slot = groupSlots(g)[0]; this.renderHub(); break; }
      case 'fown': this.hubState.filt.own = v; this.renderHub(); break;
      case 'fclear': this.hubState.filt = { own: 'all', sp: '', role: '' }; this.renderHub(); break;
      case 'tab': if (v !== 'journal') this._journalFromTitle = false;
        if (v === 'missions' && this.hubState.tab === 'hangar' && this.build && this.build.go) { this.build.go(); break; } // same check as the launch button: an over-packed frame or unkept outfit changes
        this.hubState.tab = v; this.renderHub(); break;
      case 'slot': this.hubState.slot = v; this.hubState.group = groupOf(v); this.renderHub(); break;
      case 'layer': app.toggleLayer(); break;
      case 'photo': app.photoMode(true); break;
      case 'zoom': { // inspection zoom on the frame: whole art pixels, 2x then 4x then back
        const px = app.px; px.inspect = px.inspect >= 4 ? 1 : px.inspect * 2;
        const V = px.target.constructor, q = px.worldToScreen(new V(px.target.x, px.target.y + 0.4, px.target.z), { x: 0, y: 0 });
        px.inspectAt.set(q.x / window.innerWidth, 1 - q.y / window.innerHeight); this.renderHub && this.renderHub(); break; }
      case 'photoexit': app.photoMode(false); break;
      case 'snap': app.snap(); break;
      case 'pose': app.photoPose(); break;
      case 'bsave': app.saveBuild(+v); break;
      case 'bload': app.loadBuild(+v); break;
      case 'paint': if (Theme.idx) { app.setPaint(t.dataset.k, Number(v)); this.renderHub(); } break;
      case 'pilot': app.pickPilot(v); break;
      case 'ext': app.toggleExt(v); break;
      case 'mission': this.hubState.mission = v; this.renderHub(); break;
      case 'launch': app.launch(this.hubState.mission); break;
      case 'totitle': { const fromJ = !!this._journalFromTitle; this._journalFromTitle = false; app.audio.play('doorOut'); this.doorTransition(fromJ ? 'journal-out' : 'out', () => app.gotoTitle({ returning: true })); break; }
      case 'intro': app.audio.play(Theme.idx ? 'tabsAck' : 'chime', { vol: 0.55 }); this.prologueTransition(() => app.playVignette('intro', () => app.gotoTitle({ fromIntro: true }), { prewarmTitle: true })); break;
      case 'skipintro': if (app.vignette) app.vignette.finish(); break;
      case 'skip': this._endDialogue(); break;
      case 'resume': app.togglePause(false); break;
      case 'abort': app.abortMission(); break;
      case 'retry': app.retry(); break;
      case 'retryboss': app.retry({ boss: true }); break; // lost to a boss: back in at the boss, not at the start of the mission (bosskit.js startAtBoss)
      case 'continue': if (this.onContinue) { const f = this.onContinue; this.onContinue = null; f(); } break;
    }
  }
  _hover(e, on) {
    const et = e.target instanceof Element ? e.target : null;
    const t = et && et.closest('[data-a]');
    if (!t) return;
    if (on && !(e.relatedTarget instanceof Node && t.contains(e.relatedTarget))) this.app.audio.play('hover');
  }
  _input(e) {
    const et = /** @type {HTMLInputElement | HTMLSelectElement | null} */ (e.target instanceof HTMLElement ? e.target : null);
    if (!et) return;
    const fk = et.dataset.f;
    if (fk) { this.hubState.filt[fk] = et.value; this.renderHub(); return; }
    const k = et.dataset.set;
    if (!k) return;
    const s = this.app.save.settings;
    s[k] = Number(et.value);
    this.app.applySettings();
    if (k === 'volume' || k === 'fx' || k === 'music') {
      const au = this.app.audio;
      if (this.app.paused) {
        au.suspend(false);
        clearTimeout(this._audPrevT);
        this._audPrevT = setTimeout(() => { if (this.app.paused) au.suspend(true); }, k === 'music' ? 420 : 140);
      }
      if (k !== 'music' && performance.now() - (this._slTickAt || 0) > 65) {
        this._slTickAt = performance.now();
        au.play('hover', { vol: 0.55, pitch: 0.85 + Number(et.value) * 0.35 });
      }
    }
  }

  // the two questions the saved-games block asks, in the game's own panel (both skins)
  _askReset(title, ok, stay = false) {
    ask(this, { title, danger: true, ok, cancel: tx(['Keep my game', 'Keep it']),
      body: tx(['This empties the saved game in this slot: your coins, your parts and every course you have served. It cannot be undone. The other slots are not touched.', 'This deletes the record in this slot: scrap, parts and every cleared operation. It cannot be undone. Other slots are not affected.']),
      onOk: () => { this.saveMsg = ''; this.app.resetSave(); if (stay) this._refreshSettings(); } });
  }
  _askCopy(line) { ask(this, { title: tx(['Keep a copy', 'EXPORT RECORD']), body: tx(['This browser would not copy it for you. Select the line below, copy it, and keep it somewhere safe.', 'Clipboard unavailable. Select the line below, copy it and store it somewhere safe.']), input: tx(['Your saved game', 'Saved record']), value: line, readonly: true, ok: 'Done', cancel: false }); }
  _refreshSettings() { if (this.app.paused) this.showPause(); else if (this.app.state === 'title') this.showTitle(); }
  _settingsHtml(full) {
    const st = this.app.save.settings, b = { ...DEFAULT_BINDS, ...(st.binds || {}) }, ti = Theme.idx;
    const rangeVal = (/** @type {unknown} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def) => {
      const n = Number(v);
      return Number.isFinite(n) ? clamp(n, lo, hi) : def;
    };
    const vol = rangeVal(st.volume, 0, 1, 0.7);
    const mus = rangeVal(st.music, 0, 1, 0.6);
    const fx = rangeVal(st.fx ?? 0.7, 0, 1, 0.7);
    const shake = rangeVal(st.shake, 0, 1.5, 1);
    const binds = BIND_ACTIONS.map((row) => { const a = /** @type {string} */ (row[0]), lab = /** @type {string[]} */ (row[2]); return `<label>${esc(lab[ti])}</label><button class="btn alt small bind ${this.rebind === a ? 'wait' : ''}" data-a="rebind" data-v="${esc(a)}">${this.rebind === a ? 'Press a key…' : esc(keyName(b[a]))}</button>`; }).join('');
    return `<div class="settings">
      <div class="sethead">Sound</div>
      <label>Sound</label><input type="range" min="0" max="1" step="0.05" value="${esc(vol)}" data-set="volume" aria-label="Sound volume">
      <label>Music</label><input type="range" min="0" max="1" step="0.05" value="${esc(mus)}" data-set="music" aria-label="Music volume">
      <label>Sound effects</label><input type="range" min="0" max="1" step="0.05" value="${esc(fx)}" data-set="fx" aria-label="Effects volume">
      <div class="sethead">Play</div>
      <label>Difficulty</label><select data-set="diff">${[[0, tx(['Gentle', 'Recruit'])], [1, 'Standard'], [2, tx(['Spicy', 'Veteran'])]].map(([v, n]) => `<option value="${v}" ${(st.diff ?? 1) == v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <label>${ti ? 'Game speed' : 'Pace'}</label><select data-set="speed">${[[1, 'Normal'], [0.85, 'Gentle'], [0.7, 'Slow']].map(([v, n]) => `<option value="${v}" ${(st.speed ?? 1) == v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <label>Arrival sequences</label><select data-set="arrive">${[[1, 'Full'], [0, 'Short']].map(([v, n]) => `<option value="${v}" ${(st.arrive ?? 1) == v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <label>${tx(['Wait at the pass when ready', 'Hold at launch when ready'])}</label><select data-set="deployKey">${[[1, tx(['Yes, show start button', 'On'])], [0, tx(['No, go straight in', 'Off'])]].map(([v, n]) => `<option value="${v}" ${(st.deployKey ?? 1) == v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <div class="sethead">Look and comfort</div>
      <label>Screen shake</label><input type="range" min="0" max="1.5" step="0.1" value="${esc(shake)}" data-set="shake">
      <label>Effects</label><select data-set="fxq">${[[2, 'Full'], [1, 'Lighter'], [0, 'Minimal']].map(([v, n]) => `<option value="${v}" ${(st.fxq ?? 2) == v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label>Flashes</label><select data-set="calmFlash"><option value="0" ${st.calmFlash ? '' : 'selected'}>Normal</option><option value="1" ${st.calmFlash ? 'selected' : ''}>Reduced</option></select>
      <label>War-layer remains</label><select data-set="gore">${[[2, 'Full'], [1, 'Reduced'], [0, 'Off']].map(([v, n]) => `<option value="${v}" ${(st.gore ?? 2) == v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label>Screen warping</label><select data-set="calmWarp"><option value="0" ${st.calmWarp ? '' : 'selected'}>Normal</option><option value="1" ${st.calmWarp ? 'selected' : ''}>Off</option></select>
      <label>Text size</label><select data-set="text">${[[1, 'Normal'], [1.15, 'Large'], [1.3, 'Larger']].map(([v, n]) => `<option value="${v}" ${(st.text ?? 1) == v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label>${ti ? 'Comfort preset' : 'Take it easy'}</label><button class="btn alt small" data-a="calm">${st.calm ? 'Back to normal' : 'Calm everything'}</button>
      ${full ? `<label>Pixel size</label><select data-set="rows"><option value="900" ${st.rows == 900 ? 'selected' : ''}>Finest (900)</option><option value="810" ${st.rows == 810 ? 'selected' : ''}>Finer (810)</option><option value="720" ${st.rows == 720 ? 'selected' : ''}>Fine (720)</option><option value="540" ${st.rows == 540 ? 'selected' : ''}>Chunky (540)</option></select>` : ''}
      ${hudSettingsHtml(st, this)}
      ${full ? `<div class="sethead">Saved games</div>
      <div class="savebox">
        <span class="saveslots" role="group" aria-label="Slot">${slotInfo().map((/** @type {any} */ s, i) => `<button class="btn alt small ${i === currentSlot() ? 'on' : ''}" data-a="saveslot" data-v="${i}" aria-pressed="${i === currentSlot()}" title="${s ? (s.broken ? 'Unreadable' : s.cleared + ' of 10 cleared, ' + s.owned + ' parts') : 'Empty'}${i === currentSlot() ? ' (in use)' : ''}"><b>Slot ${i + 1}</b><small>${s ? (s.broken ? 'unreadable' : s.cleared + ' of 10') : 'new'}</small></button>`).join('')}</span>
        <div class="savelbl">Keep a copy of this slot</div>
        <span class="saveacts"><button class="btn alt small" data-a="saveexport">Copy as text</button><button class="btn alt small" data-a="savefile">Save a file</button></span>
        <div class="savelbl">Bring one back, or start over</div>
        <span class="saveacts"><button class="btn alt small" data-a="saveimport">Paste a saved game</button><button class="btn alt small warn" data-a="savereset">Reset this slot</button></span>
      </div>
      ${SAVE_STATUS.writeFailed ? '<div class="bindnote">This browser is not storing saved games (private window or full storage). Use "Copy as text" to keep your progress.</div>' : ''}${SAVE_STATUS.corrupt ? '<div class="bindnote">A saved game here could not be read. It was kept aside in this browser, not deleted.</div>' : ''}${this.saveMsg ? `<div class="bindnote">${esc(this.saveMsg)}</div>` : ''}
      <div class="bindnote">Saved games stay in this browser. Nothing is sent anywhere.</div>` : ''}
      <div class="bindhead">${ti ? 'Key bindings' : 'Keys'} <button class="btn alt small" data-a="bindreset">Reset</button></div>
      ${binds}
      <div class="bindnote">Click a row, then press a key or a mouse button. Arrow keys also move; R Shift also sprints; the middle mouse button also uses the left pack. M, or holding Tab, enlarges the map.</div>
    </div>`;
  }
  keys() { const b = /** @type {Record<string, string>} */ ({ ...DEFAULT_BINDS, ...(this.app.save.settings.binds || {}) }), o = /** @type {Record<string, string>} */ ({}); for (const k of Object.keys(b)) o[k] = keyName(b[k]); return o; }
  padConfirm() { const b = /** @type {HTMLElement | null} */ (this.overlayEl.querySelector('.btn[data-a="continue"], .btn[data-a="retry"]')); if (b) b.click(); }

  clearScreen() { this.screen.innerHTML = ''; this.overlayEl.innerHTML = ''; this._wasPaused = false; }
  fade(on, bare = false) {
    this.fadeEl.classList.toggle('on', on);
    if (on && !bare) this.fadeEl.innerHTML = Theme.idx ? '' : `<div class="loadcard">${this._noteHtml()}<i>one moment, setting the table…</i></div>`;
  }
  curtain() {
    if (this.app.hold) return;
    const f = this.fadeEl;
    if (!f || f.querySelector('.hpl')) return;
    clearTimeout(this._veilT);
    f.innerHTML = '';
    f.classList.remove('veil-in', 'veil-out', 'defeat-dip');
    f.classList.add('veil-snap', 'on');
    void f.offsetWidth;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (f.querySelector('.hpl')) { f.classList.remove('veil-snap'); return; }
        f.classList.remove('veil-snap');
        f.classList.add('veil-out');
        f.classList.remove('on');
        this._veilT = setTimeout(() => f.classList.remove('veil-out'), 360);
      });
    });
  }
  dipTo(work, card) {
    if (this.app.hold) { work(); return; }
    const f = this.fadeEl;
    if (!f || f.querySelector('.hpl')) { work(); return; }
    const id = (this._dipId = (this._dipId || 0) + 1);
    clearTimeout(this._veilT);
    for (const n of this.screen.querySelectorAll('#title, #hub')) n.classList.add('ui-out');
    for (const n of this.overlayEl.querySelectorAll('.overlay')) n.classList.add('ui-out');
    f.innerHTML = card ? `<div class="veil-card ${card.cls || 'vc-slot'}" aria-hidden="true"><b>${esc(card.head)}</b><small>${esc(card.sub)}</small></div>` : '';
    f.classList.remove('veil-snap', 'veil-out', 'defeat-dip', 'veil-dawn');
    f.classList.add('veil-in', 'on');
    this._veilT = setTimeout(() => {
      if (id !== this._dipId) return;
      work();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (id !== this._dipId || f.querySelector('.hpl')) { f.classList.remove('veil-in'); return; }
          f.classList.remove('veil-in');
          f.classList.add('veil-out');
          f.classList.remove('on');
          this._veilT = setTimeout(() => {
            if (id === this._dipId) {
              f.classList.remove('veil-out');
              if (!f.classList.contains('on') && !f.querySelector('.hpl')) f.innerHTML = '';
            }
          }, 360);
        });
      });
    }, card ? 195 : 168);
  }
  reelTransition(label, work) {
    if (this.app.hold) { work(); return; }
    const f = this.fadeEl;
    if (!f || f.querySelector('.hpl')) { work(); return; }
    const id = (this._dipId = (this._dipId || 0) + 1);
    clearTimeout(this._veilT);
    for (const n of this.screen.querySelectorAll('#title, #hub')) n.classList.add('ui-out');
    for (const n of this.overlayEl.querySelectorAll('.overlay')) n.classList.add('ui-out');
    const ti = Theme.idx;
    const head = ti ? '▷ ARCHIVE REEL' : '❦ Memory Reel ❦';
    const sub = label || (ti ? 'LOCKING TELEMETRY PLAYBACK…' : 'Dimming the lamps…');
    f.innerHTML = `<div class="veil-card vc-reel" aria-hidden="true"><b>${esc(head)}</b><small>${esc(sub)}</small></div>`;
    f.classList.remove('veil-snap', 'veil-out', 'defeat-dip', 'veil-dawn');
    f.classList.add('veil-in', 'on');
    this._veilT = setTimeout(() => {
      if (id !== this._dipId) return;
      work();
      setTimeout(() => {
        if (id !== this._dipId || f.querySelector('.hpl')) { f.classList.remove('veil-in'); return; }
        f.classList.remove('veil-in');
        f.classList.add('veil-out');
        f.classList.remove('on');
        this._veilT = setTimeout(() => {
          if (id === this._dipId) {
            f.classList.remove('veil-out');
            if (!f.classList.contains('on') && !f.querySelector('.hpl')) f.innerHTML = '';
          }
        }, 380);
      }, 130);
    }, 200);
  }
  reelReturn(work) {
    if (this.app.hold) { work(); return; }
    const f = this.fadeEl;
    if (!f || f.querySelector('.hpl')) { work(); return; }
    const id = (this._dipId = (this._dipId || 0) + 1);
    clearTimeout(this._veilT);
    f.innerHTML = '';
    f.classList.remove('veil-snap', 'veil-out', 'defeat-dip', 'veil-dawn');
    f.classList.add('veil-in', 'on');
    this._veilT = setTimeout(() => {
      if (id !== this._dipId) return;
      work();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (id !== this._dipId || f.querySelector('.hpl')) { f.classList.remove('veil-in'); return; }
          f.classList.remove('veil-in');
          f.classList.add('veil-out');
          f.classList.remove('on');
          this._veilT = setTimeout(() => { if (id === this._dipId) f.classList.remove('veil-out'); }, 360);
        });
      });
    }, 170);
  }
  battleVeil(kind, on) {
    const f = this.fadeEl;
    if (!f || f.querySelector('.hpl')) return;
    clearTimeout(this._veilT);
    const cls = kind === 'lose' ? 'vc-lose' : 'vc-win';
    if (on) {
      const ti = Theme.idx, lose = kind === 'lose';
      const head = ti
        ? (lose ? '◈ SIGNAL SEVERED' : '◈ OBJECTIVE COMPLETE')
        : (lose ? '✦ Stepping Aside ✦' : '✦ Course Served ✦');
      const sub = ti
        ? (lose ? 'EMERGENCY PILOT EXTRACTION…' : 'COMPILING SORTIE TELEMETRY…')
        : (lose ? 'Catching our breath for a moment…' : 'Tallying the tip jar…');
      f.innerHTML = `<div class="veil-card ${cls}" aria-hidden="true"><b>${esc(head)}</b><small>${esc(sub)}</small></div>`;
      f.classList.remove('veil-snap', 'veil-out', 'veil-in', 'veil-dawn');
      if (lose) f.classList.add('defeat-dip');
      f.classList.add('on');
    } else {
      f.classList.remove('defeat-dip', 'veil-in', 'veil-snap');
      f.classList.add('veil-out');
      f.classList.remove('on');
      this._veilT = setTimeout(() => {
        f.classList.remove('veil-out');
        if (!f.classList.contains('on') && !f.querySelector('.hpl')) f.innerHTML = '';
      }, 360);
    }
  }
  prologueTransition(work) {
    if (this.app.hold) { work(); return; }
    const f = this.fadeEl;
    if (!f || f.querySelector('.hpl')) { work(); return; }
    const id = (this._dipId = (this._dipId || 0) + 1);
    clearTimeout(this._veilT);
    for (const n of this.screen.querySelectorAll('#title, #hub')) n.classList.add('door-out');
    const ti = Theme.idx;
    const head = ti ? '▷ ARCHIVE RECORD 00' : '❦ Prologue ❦';
    const sub = ti ? 'RECONSTRUCTING MEMORY LOG…' : 'Before the first shift…';
    f.innerHTML = `<div class="veil-card vc-prologue" aria-hidden="true"><b>${esc(head)}</b><small>${esc(sub)}</small></div>`;
    f.classList.remove('veil-snap', 'veil-out', 'defeat-dip', 'veil-dawn');
    f.classList.add('veil-in', 'on');
    this._veilT = setTimeout(() => {
      if (id !== this._dipId) return;
      work();
      setTimeout(() => {
        if (id !== this._dipId || f.querySelector('.hpl')) { f.classList.remove('veil-in'); return; }
        f.classList.remove('veil-in');
        f.classList.add('veil-out');
        f.classList.remove('on');
        this._veilT = setTimeout(() => {
          if (id === this._dipId) {
            f.classList.remove('veil-out');
            if (!f.classList.contains('on') && !f.querySelector('.hpl')) f.innerHTML = '';
          }
        }, 380);
      }, 150);
    }, 210);
  }
  dawnVeil() {
    if (this.app.hold) return;
    const f = this.fadeEl;
    if (!f || f.querySelector('.hpl')) return;
    const id = (this._dipId = (this._dipId || 0) + 1);
    clearTimeout(this._veilT);
    f.innerHTML = '<div class="veil-card vc-dawn" aria-hidden="true"></div>';
    f.classList.remove('veil-in', 'veil-out', 'defeat-dip');
    f.classList.add('veil-snap', 'on');
    void f.offsetWidth;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (id !== this._dipId || f.querySelector('.hpl')) { f.classList.remove('veil-snap'); return; }
        f.classList.remove('veil-snap');
        f.classList.add('veil-dawn');
        f.classList.remove('on');
        this._veilT = setTimeout(() => {
          if (id === this._dipId) {
            f.classList.remove('veil-dawn');
            if (!f.classList.contains('on') && !f.querySelector('.hpl')) f.innerHTML = '';
          }
        }, 580);
      });
    });
  }
  passPreFade(mode = 'pass') {
    if (this.app.hold) return;
    const f = this.fadeEl;
    if (!f || f.querySelector('.hpl')) return;
    clearTimeout(this._veilT);
    if (mode === 'retry' || mode === 'retry-boss') {
      const ti = Theme.idx, boss = mode === 'retry-boss';
      const head = ti
        ? (boss ? '◈ PRIORITY RE-ENGAGE' : '◈ RE-CYCLING SORTIE')
        : (boss ? '✦ Back to the Head Table ✦' : '✦ Fresh Plate Up ✦');
      const sub = ti
        ? (boss ? 'STAGING AT BOSS CONTACT…' : 'RESETTING DROP TELEMETRY…')
        : (boss ? 'Setting a fresh place…' : 'Clearing the counter…');
      f.innerHTML = `<div class="veil-card vc-retry" aria-hidden="true"><b>${esc(head)}</b><small>${esc(sub)}</small></div>`;
    } else {
      f.innerHTML = '<div class="veil-card vc-pass" aria-hidden="true"></div>';
    }
    f.classList.remove('veil-snap', 'veil-out', 'defeat-dip', 'veil-dawn');
    f.classList.add('veil-in', 'on');
  }
  doorTransition(dir, swapFn, opts) {
    if (this.app.hold) { swapFn(); return; }
    const holdOpen = !!(opts && opts.holdOpen);
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (holdOpen) { this.passPreFade('pass'); swapFn(); return; }
      this.dipTo(swapFn);
      return;
    }
    const id = (this._dwId = (this._dwId || 0) + 1);
    const old = this.root.querySelector('#door-wipe');
    if (old) old.remove();
    const goingIn = dir !== 'out' && dir !== 'journal-out';
    for (const n of this.screen.querySelectorAll('#title')) n.classList.add('door-out');
    for (const n of this.screen.querySelectorAll('#hub')) n.classList.add('ui-out');
    for (const n of this.overlayEl.querySelectorAll('.overlay')) n.classList.add('ui-out');
    const ti = Theme.idx;
    const MODES = {
      in: [['✦ Kitchen Open ✦', 'Step right in'], ['◈ HANGAR BAY 01', 'BULKHEAD UNLOCKED']],
      out: [['✦ Harbour Plaza ✦', 'Fresh air outside'], ['◈ ARK SURFACE', 'SEALING BAY 01']],
      'journal-in': [['✦ Recipe Book ✦', 'Turning to our notes'], ['◈ ARCHIVE CHRONICLE', 'OPENING FIELD RECORDS']],
      'journal-out': [['✦ Harbour Plaza ✦', 'Tucking the book away'], ['◈ ARK SURFACE', 'CLOSING CHRONICLE']],
      'range-in': [['✦ Test Kitchen ✦', 'Warming the practice stove'], ['◈ PRACTICE RANGE', 'BAY GATES UNLOCKED']],
      'range-out': [['✦ Back to the Bench ✦', 'Practice wrapped up'], ['◈ HANGAR BAY 01', 'EXITING TEST RANGE']],
      'return-kitchen': [['✦ Back to the Kitchen ✦', 'Apron on, kettle warm'], ['◈ HANGAR BAY 01', 'SORTIE DEBRIEF FILED']],
      'return-orders': [['✦ Catering Orders ✦', 'Checking the board'], ['◈ OPS MANIFEST', 'REVIEWING DIRECTIVES']],
      abort: [['✦ Order Pulled ✦', 'Heading back inside'], ['◈ SORTIE SCRUBBED', 'RETURNING TO BAY']],
    };
    const pair = (MODES[dir] || MODES.in)[ti];
    const head = pair[0], sub = pair[1];
    const node = el(`<div id="door-wipe" class="shut dir-${goingIn ? 'in' : 'out'}" aria-hidden="true"><div class="dw-leaf dw-l"><i class="dw-val"></i><div class="dw-pane"></div><div class="dw-wain"></div><i class="dw-pull"></i></div><div class="dw-leaf dw-r"><i class="dw-val"></i><div class="dw-pane"></div><div class="dw-wain"></div><i class="dw-pull"></i></div><div class="dw-badge"><b>${esc(head)}</b><small>${esc(sub)}</small></div></div>`);
    this.root.insertBefore(node, this.fadeEl);
    setTimeout(() => {
      if (id !== this._dwId || !node.isConnected) return;
      node.classList.remove('shut');
      node.classList.add('held');
      if (holdOpen) {
        swapFn();
        return;
      }
      // Stage battle teardown, Hub DOM build, and visible thumbnail pre-fill across separate opaque `held` frames
      // so the door-open reveal runs at a locked 60fps with zero pop-in or frame spikes.
      setTimeout(() => {
        if (id !== this._dwId || !node.isConnected) return;
        const finishSwap = () => {
          if (id !== this._dwId || !node.isConnected) return;
          swapFn();
          let rem = 3;
          const settle = () => {
            if (id !== this._dwId || !node.isConnected) return;
            if (rem-- > 0 && this.build && this.build.on && this.build.prewarmStep && this.build.prewarmStep(9)) {
              requestAnimationFrame(settle);
              return;
            }
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                if (id !== this._dwId || !node.isConnected) return;
                if (this.build) this.build._actAt = performance.now();
                node.classList.remove('held');
                node.classList.add('open');
                setTimeout(() => { if (node.isConnected) node.remove(); }, 460);
              });
            });
          };
          requestAnimationFrame(settle);
        };
        if (goingIn && this.app && this.app.battle) {
          this.app._endBattle();
          requestAnimationFrame(finishSwap);
        } else {
          finishSwap();
        }
      }, 65);
    }, 190);
  }
  releaseDoor() {
    const node = this.root && this.root.querySelector('#door-wipe');
    if (node) {
      const id = this._dwId;
      requestAnimationFrame(() => {
        if (id !== this._dwId || !node.isConnected) return;
        node.classList.remove('shut', 'held');
        node.classList.add('open');
        setTimeout(() => { if (node.isConnected) node.remove(); }, 460);
      });
    }
    const f = this.fadeEl;
    if (f && f.classList.contains('on') && !f.querySelector('.hpl')) {
      f.classList.remove('veil-in', 'veil-snap');
      f.classList.add('veil-out');
      f.classList.remove('on');
      this._veilT = setTimeout(() => {
        f.classList.remove('veil-out');
        if (!f.classList.contains('on') && !f.querySelector('.hpl')) f.innerHTML = '';
      }, 360);
    }
  }
  layerTransition(wasWar, swapFn) {
    if (this.app.hold) { swapFn(); return; }
    const id = (this._lwId = (this._lwId || 0) + 1);
    const old = this.root.querySelector('#layer-wipe');
    if (old) old.remove();
    const strips = Array.from({ length: 7 }, (_, i) => `<i class="lw-strip" style="top:${(i * 14.5 - 1.2).toFixed(1)}vh;--i:${i};--d:${i % 2 ? 1 : -1}"></i>`).join('');
    const node = el(`<div id="layer-wipe" class="${wasWar ? 'from-horror' : 'from-cozy'} shut" aria-hidden="true"><i class="lw-bloom"></i>${strips}</div>`);
    this.root.insertBefore(node, this.fadeEl);
    setTimeout(() => {
      if (id !== this._lwId || !node.isConnected) return;
      node.classList.remove('shut');
      node.classList.add('held');
      swapFn();
      let rem = 2;
      const settle = () => {
        if (id !== this._lwId || !node.isConnected) return;
        if (rem-- > 0 && this.build && this.build.on && this.build.prewarmStep && this.build.prewarmStep(8)) {
          requestAnimationFrame(settle);
          return;
        }
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (id !== this._lwId || !node.isConnected) return;
            if (this.build) this.build._actAt = performance.now();
            node.classList.remove('held');
            node.classList.add('open');
            setTimeout(() => { if (node.isConnected) node.remove(); }, 620);
          });
        });
      };
      requestAnimationFrame(settle);
    }, 155);
  }
  ghostHub(includeTop = false) {
    if (this.app.hold) return;
    for (const g of this.root.querySelectorAll('.hub-ghost')) g.remove();
    const wrap = el('<div class="hub-ghost" aria-hidden="true"></div>');
    let count = 0;
    const pb = this.screen.querySelector('#photobar');
    if (pb) {
      const c = /** @type {HTMLElement} */ (pb.cloneNode(true));
      c.removeAttribute('id');
      c.classList.add('photo-ghost');
      for (const q of c.querySelectorAll('[id]')) q.removeAttribute('id');
      wrap.append(c);
      count++;
    } else {
      const hub = this.screen.querySelector('#hub');
      if (hub) {
        const sel = (includeTop ? '.topbar, ' : '') + '.bleft, .bright, .bgo, .left.orders, .ocol, .right.odetail, .obar, .jwrap';
        for (const p of hub.querySelectorAll(sel)) {
          const c = /** @type {HTMLElement} */ (p.cloneNode(true));
          c.removeAttribute('id');
          for (const q of c.querySelectorAll('[id]')) q.removeAttribute('id');
          wrap.append(c);
          count++;
        }
      }
    }
    if (!count) return;
    this.root.insertBefore(wrap, this.hudEl);
    setTimeout(() => { if (wrap.isConnected) wrap.remove(); }, 230);
  }
  // one card from the market's reading matter; they come round in order so you see them all
  _noteHtml() { const [k, t] = COZY_NOTES[(this._noteI = ((this._noteI ?? ((Math.random() * COZY_NOTES.length) | 0)) + 1) % COZY_NOTES.length)]; return `<div class="note"><b>${esc(k)}</b><p>${esc(t)}</p></div>`; }

  // ---------------- title ----------------
  showTitle(fromIntro = false, returning = false) {
    const afterRedraw = this._aroundRedraw.map((fn) => fn('title'));
    const s = this.app.save, ti = Theme.idx;
    this._lastHubTab = '';
    this.clearScreen();
    const parts = w('subtitle').split('\x20\x2f\x2f\x20'), eye = parts[0] || '', tag = parts[1] || eye;
    const cleared = MISSIONS.filter((m) => s.missions[m.id]?.cleared).length;
    const rawPilot = PILOTS[s.pilot] ? tx(PILOTS[s.pilot].name) : '';
    const pilotName = rawPilot.split('\x20\x2f\x2f\x20').pop() || '';
    const slotN = currentSlot() + 1;
    const warSub = s.finished
      ? 'CHORUS SEVERED · MANIFEST OPEN'
      : s.started
        ? 'FRAME LINK ACTIVE · READY FOR DEPLOYMENT'
        : 'COLD BOOT · AWAITING OPERATOR';
    const todLab = ti ? '' : cleared >= 8 ? ' · Twilight' : cleared >= 4 ? ' · Sunset' : ' · Morning';
    const dossier = s.started
      ? `<div class="t-dossier"><div class="td-top"><span>${ti ? `SLOT 0${slotN}` : `Table #${slotN}`}${esc(todLab)}</span>${pilotName ? `<b>${esc(pilotName)}</b>` : ''}</div><div class="td-bot"><span>${cleared} / ${MISSIONS.length} ${ti ? 'OPS' : 'courses'}</span><span class="td-pay"><i class="coin"></i>${s.scrap.toLocaleString()} ${esc(w('scrap'))}</span></div></div>`
      : '';
    const canLayer = !!(s.broke || s.finished || s.theme === 'horror');
    const curSlot = currentSlot(), slots = slotInfo();
    const slotRow = `<div class="t-slots" role="group" aria-label="${ti ? 'Save slot' : 'Table slot'}"><span class="ts-lbl">${ti ? 'SLOT' : 'Table'}</span>${slots.map((/** @type {any} */ si, i) => {
      const tag2 = si ? (si.broken ? '!' : `${si.cleared}/${MISSIONS.length}`) : (ti ? 'EMPTY' : 'new');
      return `<button class="tslot ${i === curSlot ? 'is-on' : ''}" data-a="saveslot" data-v="${i}" aria-pressed="${i === curSlot}" title="${ti ? `Slot 0${i + 1}` : `Table #${i + 1}`} · ${esc(tag2)}"><b>${ti ? `0${i + 1}` : `#${i + 1}`}</b><small>${esc(tag2)}</small></button>`;
    }).join('')}</div>`;
    const menuFoot = ti ? 'ARK SECTOR 09 · ENCRYPTED LINK' : 'Freshly plated · Warm seats waiting';
    const isComplete = !!(s.finished || cleared >= MISSIONS.length);
    const filSvg = ti
      ? ['tf-tl', 'tf-tr', 'tf-bl', 'tf-br'].map((c) => `<svg class="t-fil ${c}" viewBox="0 0 20 20" aria-hidden="true"><path d="M1 13V1h12M5 1v3M1 5h3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`).join('')
      : ['tf-tl', 'tf-tr', 'tf-bl', 'tf-br'].map((c) => `<svg class="t-fil ${c}" viewBox="0 0 28 28" aria-hidden="true"><path d="M3 23C3 11 11 3 23 3M6 16c2-5 5-8 10-10M8.5 8.5c3.2 0 5.2 2 5.2 5.2-3.2 0-5.2-2-5.2-5.2Z" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/><circle cx="23" cy="3" r="1.5" fill="currentColor"/><circle cx="3" cy="23" r="1.5" fill="currentColor"/></svg>`).join('');
    const sealHtml = isComplete
      ? (ti
        ? `<div class="t-seal" title="All operations cleared"><span>CLEARED</span></div>`
        : `<div class="t-seal" title="All courses plated"><svg viewBox="0 0 48 54" aria-hidden="true"><path d="M18 39l-4 13 6-3 4 4 3-12M30 39l4 13-6-3-4 4-3-12" fill="#982419" stroke="#5e120b" stroke-width="1.4" stroke-linejoin="round"/><path d="M24 3c3 0 4.5 2.3 7.2 3.4 2.7 1.1 5.6.3 7.7 2.4 2.1 2.1 1.3 5 2.4 7.7C42.4 19.2 44.7 20.7 44.7 23.7s-2.3 4.5-3.4 7.2c-1.1 2.7-.3 5.6-2.4 7.7-2.1 2.1-5 1.3-7.7 2.4-2.7 1.1-4.2 3.4-7.2 3.4s-4.5-2.3-7.2-3.4c-2.7-1.1-5.6-.3-7.7-2.4-2.1-2.1-1.3-5-2.4-7.7C5.6 28.2 3.3 26.7 3.3 23.7s2.3-4.5 3.4-7.2c1.1-2.7.3-5.6 2.4-7.7 2.1-2.1 5-1.3 7.7-2.4C19.5 5.3 21 3 24 3Z" fill="#c23829" stroke="#6c170f" stroke-width="1.6"/><circle cx="24" cy="23.7" r="13.5" fill="#a82a1d" stroke="#f6d57a" stroke-width="1.5" stroke-dasharray="2.4 1.6"/><path d="M24 14.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8Z" fill="#f9dd86" stroke="#7a1c12" stroke-width="0.9" stroke-linejoin="round"/></svg></div>`)
      : '';
    this.screen.append(el(`
      <div id="title" class="${fromIntro ? 'from-intro' : returning ? 'title-ret' : ''}">
        <div class="t-board">
          <div class="t-sheet">
            ${filSvg}${sealHtml}
            <div class="t-eyebrow">${ti ? `<i class="t-led" aria-hidden="true"></i><span>${esc(eye)} · ${esc(tag)}</span>` : `<span class="t-orn" aria-hidden="true">✦</span><span>${esc(eye)}</span><span class="t-orn" aria-hidden="true">✦</span>`}</div>
            <div class="logo">${esc(w('title'))}</div>
            <div class="sub">${ti ? `<span class="sub-rule" aria-hidden="true"></span><span class="sub-tag">${esc(warSub)}</span>` : `<span class="sub-line" aria-hidden="true"></span><span class="sub-tag">${esc(tag)}</span><span class="sub-line" aria-hidden="true"></span>`}</div>
            ${dossier}
            <div class="t-sec">${ti ? 'DIRECTIVES' : 'Today\u2019s Menu'}</div>
            <div class="menu">
              <button class="btn t-primary" data-a="start"><i class="bi" aria-hidden="true">${ti ? '◈' : '★'}</i><span>${esc(s.started ? w('cont') : w('start'))}</span><b class="bchv" aria-hidden="true">${ti ? '▸' : 'Serve ▸'}</b></button>
              ${s.started ? `<button class="btn alt t-reset" data-a="newgame"><i class="bi" aria-hidden="true">↺</i><span>${ti ? 'Purge Record' : 'Start Fresh'}</span><i class="bdots" aria-hidden="true"></i><b class="bchv" aria-hidden="true">▸</b></button>` : ''}
              <button class="btn alt" data-a="titlejournal"><i class="bi" aria-hidden="true">${ti ? '▤' : '📖'}</i><span>${ti ? 'Chronicle' : 'Recipe Book'}</span><i class="bdots" aria-hidden="true"></i><b class="bchv" aria-hidden="true">▸</b></button>
              <button class="btn alt ${this.settingsOpen ? 'on' : ''}" data-a="settings"><i class="bi" aria-hidden="true">⚙</i><span>${ti ? 'Calibration' : 'Settings'}</span><i class="bdots" aria-hidden="true"></i><b class="bchv" aria-hidden="true">${this.settingsOpen ? '▾' : '▸'}</b></button>
              ${canLayer ? `<button class="btn alt" data-a="layer"><i class="bi" aria-hidden="true">◐</i><span>${ti ? 'Market Layer' : 'War Layer'}</span><i class="bdots" aria-hidden="true"></i><b class="bchv" aria-hidden="true">▸</b></button>` : ''}
              ${this.settingsOpen ? `<div class="panel setwrap">${this._settingsHtml(true)}</div>` : ''}
            </div>
            ${slotRow}
            <div class="t-mfoot">${esc(menuFoot)}</div>
          </div>
        </div>
        <div class="foot">${(() => { const k = this.keys(); return `<span class="fk"><kbd>${esc(k.up + k.left + k.down + k.right)}</kbd> move</span><span class="fk"><kbd>LMB/RMB</kbd> ${L('utensils', 'weapons')}</span><span class="fk"><kbd>${esc(k.dash)}</kbd> dash</span><span class="fk fk-ext"><kbd>${esc(k.special)}</kbd> special</span><span class="fk fk-ext"><kbd>${esc(k.packL)}/${esc(k.packR)}</kbd> ${L('packs', 'units')}</span><span class="fk fk-ext"><kbd>${esc(k.vent)}</kbd> ${L('cool off', 'vent')}</span><span class="fk fk-spin">↻ ${L('drag to spin', 'drag frame')}</span>`; })()}</div>
      </div>`));
    for (const r of afterRedraw) if (r) r();
  }

  // ---------------- staging ----------------
  // A name card with letterbox bars: mission openers ('open') and boss introductions ('boss'). nameCard(null) clears it.
  nameCard(title, sub = '', dur = 2.4, kind = 'open') {
    const c = this.cineEl; clearTimeout(this._cineT);
    const lab = c.querySelector('.lab'), cn = c.querySelector('.cn'), cs = c.querySelector('.cs');
    if (!title) { c.classList.add('out'); this._cineT = setTimeout(() => { c.className = 'hidden'; if (lab) lab.textContent = ''; }, 320); return; }
    if (c.className === kind) { c.className = 'hidden'; void c.offsetWidth; }
    c.className = kind;
    if (cn) cn.textContent = title; if (cs) cs.textContent = sub || ''; if (lab) lab.textContent = '';
    this._cineT = setTimeout(() => this.nameCard(null), dur * 1000);
  }
  // the district the opening pass is crossing
  cineLabel(text) { const l = this._cineLabEl || (this._cineLabEl = this.cineEl.querySelector('.lab')); if (!l) return; l.textContent = text || ''; if (l.classList.contains('in')) { const a = l.getAnimations && l.getAnimations()[0]; if (a) { a.currentTime = 0; a.play(); } else { l.classList.remove('in'); requestAnimationFrame(() => l.classList.add('in')); } } else l.classList.add('in'); }
  cineCut() { if (this.app.hold) return; const sh = this._shutterEl || (this._shutterEl = this.cineEl.querySelector('.shutter')); if (sh) this._kick(sh, 'cut'); }
  hideHubPanelsForLaunch() {
    this.screen.querySelectorAll('.topbar, #bleft, #sheet, .left.orders, .right.odetail, .ocard, .ocol, .obar, .bgo').forEach((n) => {
      if (n instanceof HTMLElement) {
        n.style.transition = 'transform 0.2s ease, opacity 0.2s';
        n.style.opacity = '0';
        n.style.pointerEvents = 'none';
      }
    });
  }
  showPhoto() {
    this.ghostHub(true);
    this.clearScreen();
    this.screen.append(el(`<div id="photobar" class="panel"><button class="btn small" data-a="snap">${Theme.idx ? 'Capture' : 'Snap'}</button><button class="btn alt small" data-a="pose">Pose</button><button class="btn alt small" data-a="photoexit">Back</button><span>Drag to orbit and tilt · wheel to zoom · ${esc(this.keys().up)} / ${esc(this.keys().down)} raise and lower · Esc to leave</span></div>`));
  }
  _kick(node, cls) {
    if (!node) return;
    if (!node.classList.contains(cls)) { node.classList.add(cls); return; }
    const anims = node.getAnimations ? node.getAnimations() : null;
    if (anims && anims.length) { for (let i = 0; i < anims.length; i++) { anims[i].currentTime = 0; anims[i].play(); } return; }
    node.classList.remove(cls);
    requestAnimationFrame(() => { if (node.isConnected) node.classList.add(cls); });
  }

  // ---------------- hub ----------------
  showHub(tab) {
    if (tab) this.hubState.tab = tab;
    const s = this.app.save;
    if (!this.hubState.mission || !MISSIONS.find((m) => m.id === this.hubState.mission)) { const lm = lastMission(), li = MISSIONS.findIndex((m) => m.id === lm); this.hubState.mission = li >= 0 && this.unlocked(li) && s.missions[this.app.nextMissionId()]?.cleared ? lm : this.app.nextMissionId(); } // a fresh order comes first; once all are served, the last one looked at
    installNav(this);
    this.renderHub();
  }
  unlocked(i) { return i === 0 || !!this.app.save.missions[MISSIONS[i - 1].id]?.cleared; }

  renderHub() {
    const afterRedraw = this._aroundRedraw.map((fn) => fn('hub'));
    const app = this.app, s = app.save, hs = this.hubState, ti = Theme.idx;
    const prevTab = this._lastHubTab, prevTheme = this._lastHubTheme;
    if (hs.tab === 'hangar' && prevTab === 'hangar' && prevTheme === Theme.name && this.screen.querySelector('#bleft') && !this.screen.querySelector('#photobar')) {
      const sc = document.getElementById('hubscrap'); if (sc) sc.innerHTML = `<i class="coin"></i>${s.scrap.toLocaleString()} <small>${esc(w('scrap'))}</small>`;
      const zm = this.screen.querySelector('.topbar [data-a="zoom"] .tbl'); if (zm) zm.textContent = 'Magnify' + (app.px.inspect > 1 ? ' ' + app.px.inspect + 'x' : '');
      this.build.refresh();
      for (const r of afterRedraw) if (r) r();
      return;
    }
    const swap = !app.hold && (prevTab !== hs.tab || prevTheme !== Theme.name);
    const enter = !app.hold && !prevTab;
    if (!app.hold && prevTheme === Theme.name && ((prevTab && prevTab !== hs.tab) || this.screen.querySelector('#photobar'))) {
      this.ghostHub(false);
    }
    this._lastHubTab = hs.tab; this._lastHubTheme = Theme.name;
    const scroll = this.screen.querySelector('.parts')?.scrollTop || 0;
    this.clearScreen();
    const hub = el(`<div id="hub">
      <div class="panel topbar">
        <div class="brand h">${esc(w('title'))}</div>
        <button class="tab ${hs.tab === 'hangar' ? 'on' : ''}" data-a="tab" data-v="hangar">${esc(w('hangar'))}</button>
        <button class="tab ${hs.tab === 'missions' ? 'on' : ''}" data-a="tab" data-v="missions">${esc(w('missions'))}</button>
        <button class="tab ${hs.tab === 'journal' ? 'on' : ''}" data-a="tab" data-v="journal">${esc(ti ? 'Chronicle' : 'Recipe Book')}</button>
        <div class="spacer"></div>
        <div class="scrap" id="hubscrap"><i class="coin"></i>${s.scrap.toLocaleString()} <small>${esc(w('scrap'))}</small></div>
        ${(() => { // top-bar tools: a small picture, a label that drops away on narrow windows, and a tip on hover or keyboard focus
          const tb = (a, pic, label, tip) => `<button class="btn alt small tbtn" data-a="${a}" data-tip="${esc(tip)}" aria-label="${esc(label + '. ' + tip)}"><i class="tbi" aria-hidden="true">${pic}</i><span class="tbl">${esc(label)}</span></button>`;
          return (s.broke || s.theme === 'horror' ? tb('layer', '◐', ti ? 'Market Layer' : 'War Layer', ti ? 'Switch to the market layer (F9)' : 'Switch to the war layer (F9)') : '')
            + (hs.tab === 'hangar' ? tb('photo', '◉', ti ? 'Capture' : 'Photo', ti ? 'Hide the panels and capture the frame. Esc to return.' : 'Hide the panels and take a picture. Esc to come back.')
              + tb('zoom', '⊕', 'Magnify' + (this.app.px.inspect > 1 ? ' ' + this.app.px.inspect + 'x' : ''), 'Magnify the frame pixel by pixel: 2x, 4x, then back to normal. To hide the panels instead, press H.') : '')
            + tb('totitle', '☰', ti ? 'Exit' : 'Menu', ti ? 'Back to the title screen: calibration, key bindings' : 'Back to the front page: settings and keys');
        })()}
      </div>
    </div>`);
    if (hs.tab === 'hangar') {
      this.build.render(hub); // the build screen: parts, stats, outfits (hangar-ui.js)
    } else if (hs.tab === 'journal') {
      const t = document.createElement('template');
      if (_journalMod) {
        t.innerHTML = _journalMod.journalScreen(this);
      } else {
        t.innerHTML = `<div class="panel" style="margin:auto;padding:24px 32px">${esc(ti ? 'MOUNTING CHRONICLE…' : 'Opening the Recipe Book…')}</div>`;
        loadJournal().then(() => { if (this.hubState.tab === 'journal' && this.app.state === 'hub') this.renderHub(); }).catch(() => {});
      }
      hub.append(...t.content.children);
    } else {
      // the mission list: rows, level preview, who you will meet, difficulty and the build summary (ui/orders.js)
      { const t = document.createElement('template'); t.innerHTML = ordersScreen(this); hub.append(...t.content.children); }
    }
    this.screen.append(hub);
    const pl = this.screen.querySelector('.parts');
    if (pl) pl.scrollTop = scroll;
    if (hs.tab === 'hangar') {
      this._renderSheet(null);
      if (this.build && this.build._fit) {
        (/** @type {any} */ (this.build)).fitR = null;
        this.build._fit(0, hub);
        this.build.fitT = 0.45;
      }
      clearTimeout(this._warmOrdT);
      this._warmOrdT = setTimeout(() => { try { warmOrderPics(this); loadJournal().catch(() => {}); } catch (e) { /* idle warm only */ } }, 550);
    }
    if (swap) hub.classList.add('hub-swap');
    if (enter) hub.classList.add('hub-enter');
    if (swap || enter) setTimeout(() => { if (hub.isConnected) hub.classList.remove('hub-swap', 'hub-enter'); }, 340);
    for (const r of afterRedraw) if (r) r();
  }

  _renderSheet(previewId) { this.build.sheet(previewId); } // the stat sheet lives with the build screen (hangar-ui.js)

  // Tabs has an opinion about your last outing and about what you are wearing.
  _tabsLine(S) {
    const s = this.app.save, ti = Theme.idx, P = S.parts, last = s.last, T = (c, h) => (ti ? h : c);
    const mName = (id) => { const m = MISSIONS.find((q) => q.id === id); return m ? tx(m.name).split(' // ')[1] || tx(m.name) : ''; };
    if (S.overweight) return T('You have packed more than those legs can carry. Something has to stay home.', 'Load exceeds chassis rating. Remove mass or fit heavier legs.');
    if (S.overpower) return T('That body cannot feed all those gadgets. A hungrier body, or fewer gadgets.', 'Power draw exceeds core output. Fit a larger core or shed systems.');
    if (last && !last.win && last.fails >= 2) return T(`${mName(last.id)} again? Try a pack on your back, or something that reaches further. I will keep the kettle on.`, `${last.fails} failed sorties on ${mName(last.id)}. Recommend a loadout change: range, armour or a back unit.`);
    if (last && !last.win) return T('Everyone drops a tray now and then. You kept half the tips, and I pulled you out before it could seat you. Try again.', 'Frame lost. Pilot extracted. Half salvage retained. Redeploy when ready.');
    if (s.finished && !this._saidDone) { this._saidDone = true; return T('The ones who could wake are awake, and somebody is setting a real table. Cook whatever you like now.', 'Chorus severed. Recovered pilots counted by hand. The manifest remains open for training sorties.'); }
    const lines = [];
    if (last && last.win && last.hp >= 0.92) lines.push(T('Not a scratch on you last time. I counted. Twice.', 'Last sortie: no significant hull loss. Noted.'));
    else if (last && last.win && last.par) lines.push(T('Served hot and ahead of time. The regulars noticed.', 'Last sortie: under par time.'));
    else if (last && last.win && last.hp < 0.3) lines.push(T('You came back looking like a dropped trifle. Maybe something sturdier?', 'Last sortie: hull below 30% at extraction. Consider more armour.'));
    if (S.kit) lines.push(T('Head and body from the same animal. It suits you, and it is worth a little extra health.', 'Matched head and core. Full-kit bonus active.'));
    if (S.outfitDuo) lines.push(T(`${S.outfitDuo.n[0]}! Now that is a proper matching costume.`, `Signature rig ${S.outfitDuo.n[1]} logged. Distinct silhouette.`));
    else if (s.loadout.hat === 'f_tabs_headphones') lines.push(T('Those ear-cups look remarkably familiar. Do not chew the cord.', 'C3 headset detected. Stay off my channel.'));
    else if (s.loadout.hat === 'h_dimmadome' || s.loadout.hat === 'h_scoop_tower' || s.loadout.hat === 'h_dish_stack') lines.push(T('Duck under the awning on your way out — that lid is practically upstairs.', 'Vertical clearance warning on current headgear. Mind the gantry.'));
    else if (s.loadout.flair === 'f_tube_man' || s.loadout.flair === 'f_vip_arrow' || s.loadout.flair === 'f_ferris_wheel') lines.push(T('Nobody in the whole market is going to miss you coming down the lane.', 'High-profile dorsal standard fitted. Subtlety set to zero.'));
    else if (s.loadout.hat && s.loadout.hat !== 'h_none' && s.loadout.flair && s.loadout.flair !== 'f_none') lines.push(T('A hat AND a banner! Somebody dressed right up for the table.', 'Headgear and unit pennant fitted. Morale noted.'));
    else if (s.loadout.hat === 'f_chef' || s.loadout.hat === 'f_gold_toque') lines.push(T('A proper tall hat at last. Mind the doorframe on the way out.', 'Command headgear noted. Mind the bulkhead.'));
    if (P.mantle && P.mantle.species && P.mantle.species === P.core.species) lines.push(T('Matching topper on that back! Very put-together.', 'Matched dorsal mantle fitted.'));
    if (P.bl.bk === 'none' && P.br.bk === 'none' && s.missions.m1?.cleared) lines.push(T('Your back is bare. Packs go there. Two of them, if you are greedy.', 'Both back mounts empty. Fit a back unit.'));
    if (s.exts.length < extSlots(s.loadout) && s.owned.some((id) => EXTS[id] && !s.exts.includes(id))) lines.push(T('There is an empty pocket on that frame and an extra sitting in the pantry.', 'Open extension socket and unused extension in stock.'));
    const melee = P.wl.wk === 'blade' || P.wr.wk === 'blade';
    if (melee && S.speed < 9) lines.push(T('Close-up utensils on slow feet? You will get there eventually.', 'Melee weapon on a slow chassis. Closing speed insufficient.'));
    if (S.overloaded) lines.push(T('You are packed past the brim. It will go, but slowly, and it will not turn or hop the way you are used to.', 'Load above 100%. Deployable, but speed, turning and dash are cut hard.'));
    else if (S.weight / S.load > 0.9) lines.push(T('You are packed nearly to the brim. It will be a little slow to get going.', 'Load above 90%. Speed and dash recovery reduced.'));
    if (S.cooling < 17 && S.dpsL + S.dpsR > 260) lines.push(T('Spicy utensils, small fan. You will be pressing the cool-off key a lot.', 'High heat output, low cooling. Expect frequent venting.'));
    const up = [P.head, P.core].find((/** @type {any} */ p) => p.forms && tierOf(p.id) < 3 && s.scrap >= tierCost(p, tierOf(p.id)));
    if (up) lines.push(T(`Your ${up.name[0]} is ready to grow. Click it again.`, `${up.name[1]}: tier upgrade affordable.`));
    if (!lines.length) { const n = MISSIONS.filter((q) => s.missions[q.id]?.cleared).length; lines.push(n < 5 && !ti ? ['A tidy frame. Shall we see what is on the order sheet?', 'Nothing to fix. I checked. I always check.', 'You are humming. You only hum when the frame fits.'][n % 3] : T('Looks good to me. Orders are waiting.', 'Configuration nominal.')); }
    return lines[(s.totals ? s.totals.sorties : 0) % lines.length];
  }

  // Before the break, a word on the screen slips into the other layer for a moment.
  leak(prog = 1) {
    if (Theme.idx || this.dlg) return;
    const els = /** @type {HTMLElement[]} */ ([...this.screen.querySelectorAll('.part .nm, .slot, .grp, .tab, .brand, .scrap small, .mission .nm, .sheet h3, .row .k')]);
    if (!els.length) return;
    const n = 1 + (prog >= 4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const e = els[(Math.random() * els.length) | 0]; if (e.dataset.leak) continue;
      const card = /** @type {HTMLElement | null} */ (e.closest('[data-a="part"]')), mis = /** @type {HTMLElement | null} */ (e.closest('[data-a="mission"]'));
      const pm = card && card.dataset.v ? PARTS[card.dataset.v] : null, mm = mis && mis.dataset.v ? MISSIONS.find((q) => q.id === mis.dataset.v) : null;
      const warWord = pm ? pm.name[1] : mm && this.unlocked(MISSIONS.indexOf(mm)) ? mm.name[1] : ['HULL', 'SCRAP', 'WAR MANIFEST', 'FRAME BAY', 'SLEEPERS', 'THE CHORUS', 'LARDER NINE', 'DEPLOY', 'SEATS HELD'][(Math.random() * 9) | 0];
      const keep = e.innerHTML; e.dataset.leak = '1'; e.textContent = warWord; e.classList.add('leak');
      setTimeout(() => { if (e.isConnected) { e.innerHTML = keep; e.classList.remove('leak'); delete e.dataset.leak; } }, 180 + prog * 60);
    }
  }

  toast(text) {
    const t = el(`<div class="panel toast">${esc(text)}</div>`);
    this.overlayEl.append(t);
    setTimeout(() => t.remove(), 1600);
  }

  // ---------------- dialogue ----------------
  dialogue(id, onDone) {
    const sc = STORY[id];
    if (!sc) { onDone && onDone(); return; }
    this.overlayEl.innerHTML = '';
    const node = el(`<div id="dialog">
      <div class="panel dtitle h">${esc(tx(sc.title))}</div>
      <div class="panel dbox">
        <button class="btn alt small skip" data-a="skip">Skip ▸▸</button>
        <canvas></canvas>
        <div><div class="who"></div><div class="txt"></div></div>
        <div class="hint">click / space ▸ · esc skips</div>
      </div></div>`);
    this.overlayEl.append(node);
    document.body.classList.add('talking'); // dims the kitchen interface under the scene (style.css)
    this.dlg = /** @type {any} */ ({ id, sc, i: -1, n: 0, acc: 0, node, onDone, cv: node.querySelector('canvas'), who: node.querySelector('.who'), txt: node.querySelector('.txt') });
    this._nextBeat();
  }
  _nextBeat() {
    const d = this.dlg;
    d.i++;
    if (d.i >= d.sc.beats.length) { this._endDialogue(); return; }
    const raw = d.sc.beats[d.i], b = Array.isArray(raw.t) ? { ...raw, t: tx(raw.t) } : raw; // a line may differ by layer
    const prevSpeaker = d.last;
    const turned = b.s === 'T.A.B.S.' && prevSpeaker === 'Tabs'; d.last = b.s; // the moment Tabs changes voice: mark it
    d.turnT = turned ? this.t : undefined; // the portrait wipes from the kitchen cat to the one in the headset (ui/portraits.js)
    // the Chorus is drawn as grown guests until the line that says who they are (mission 9), and as hatchlings from then on
    if (/^(m9_post|m10|m10_post)$/.test(d.id) || (d.id === 'm9' && /They are the Chorus/.test(b.t))) d.knows = true;
    const shown = b.s === 'The Chorus' && d.knows && !d.shownSmall && !(this.app.save.seen && this.app.save.seen.m9); if (shown) d.shownSmall = true;
    d.n = 0; d.acc = 0; d.beat = b;
    d.who.textContent = b.s;
    d.who.className = 'who' + (b.s === 'You' ? ' you' : '') + (b.s === 'The Chorus' ? ' chorus' : '') + (turned ? ' turned' : '');
    if (turned || shown) { d.cv.classList.remove('turned'); void d.cv.offsetWidth; d.cv.classList.add('turned'); this.app.audio.play('chime', { vol: 0.5, pitch: 0.7 }); }
    else if (prevSpeaker && prevSpeaker !== b.s) {
      const box = d.node.querySelector('.dbox');
      if (box) this._kick(box, 'speaker-swap');
    }
    d.txt.className = 'txt' + (b.s === 'SYSTEM' ? ' glitch' : '');
    d.txt.textContent = '';
    if (b.s === 'SYSTEM' || b.m === 'glitch') this.app.audio.play('glitch', { vol: 0.4 });
    else if (b.s === 'Tabs' && !Theme.idx) this.app.audio.play('tabs', { mood: b.m, vol: 0.8 });
    else if (b.s === 'T.A.B.S.') this.app.audio.play('tabsAck', { vol: 0.5 });
  }
  _advance() {
    const d = this.dlg;
    if (!d) return;
    // one press per line: the text types quickly, and a press moves on. Only a press in the first moments of a line
    // (a double tap) fills the line in instead, so nothing is skipped unread by accident.
    if (d.n < d.beat.t.length && d.n < 14) { d.n = d.beat.t.length; d.txt.textContent = d.beat.t; }
    else { this.app.audio.play('click', { pitch: 1.3 }); this._nextBeat(); }
  }
  _endDialogue() {
    const d = this.dlg;
    if (!d) return;
    this.dlg = null;
    document.body.classList.remove('talking');
    if (this.app.hold) d.node.remove();
    else {
      d.node.classList.add('d-out');
      setTimeout(() => { if (d.node.isConnected) d.node.remove(); }, 230);
    }
    if (d.onDone) d.onDone();
  }

  // ---------------- HUD ----------------
  showHud(game) {
    const ti = Theme.idx, p = game.player, parts = p.stats.parts, K = this.keys();
    document.body.classList.add('battle');
    this.cursor.classList.remove('hidden');
    this.hudEl.classList.remove('hidden');
    this.hudEl.innerHTML = `
      <div class="panel obj"><div class="t1">${esc(tx(game.mission.name))}</div><div class="t2" id="h-goal"></div><div class="t3 hidden" id="h-timer"></div><div class="meter hidden" id="h-prog"><i></i></div></div>
      <div class="panel boss hidden" id="h-boss"><div class="nm"></div><div class="meter"><b class="gh"></b><i></i></div></div>
      <div class="panel boss mini hidden" id="h-mini"><div class="nm"></div><div class="meter"><i></i></div></div>
      <div class="tr"><div class="panel map"><canvas width="75" height="75" id="h-map"></canvas></div><div class="panel scrap" id="h-scrap"><i class="coin"></i><span>0</span></div></div>
      <div class="panel vitals">
        <div class="vrow hp" id="h-hp"><span class="k">${esc(w('armor'))}</span><div class="meter"><b class="gh"></b><i></i></div><span class="n"></span></div>
        <div class="vrow en sm" id="h-en"><span class="k">${esc(w('energy'))}</span><div class="meter"><i></i></div><span class="n"></span></div>
        <div class="vrow ht sm" id="h-ht"><span class="k">${esc(w('heat'))}</span><div class="meter"><i></i></div><span class="n"></span></div>
      </div>
      <div class="buffs" id="h-buffs"></div>
      <div class="panel tut hidden" id="h-tut"></div>
      <div id="h-arrows">${'<i class="tarrow hidden"></i>'.repeat(10)}</div>
      <div class="arms">
        <div class="panel wslot" id="h-wl">${thImg(parts.wl.id, this.app.save.paint, 'wi')}<div class="key"><span>LMB</span><span>${ti ? 'L' : 'Left'}</span></div><div class="nm">${esc(parts.wl.name[ti])}</div><div class="meter"><i></i></div></div>
        <div class="panel wslot small" id="h-dash"><div class="key"><span>${esc(K.dash)}</span><span class="cdn"></span></div><div class="nm">${esc(dashName(p.stats.dash.type, Theme.idx))}</div><div class="meter"><i></i></div></div>
        <div class="panel wslot" id="h-spec"><div class="key"><span>${esc(K.special)}</span><span class="cdn">${ti ? 'Pilot' : 'Driver'}</span></div><div class="nm">${esc(p.pilot.special[ti])}</div><div class="meter"><i></i></div></div>
        ${[0, 1].map((i) => (p.backs[i].bk !== 'none' ? `<div class="panel wslot" id="h-back${i}">${thImg(p.backs[i].id, this.app.save.paint, 'wi')}<div class="key"><span>${esc(p.backs[1 - i].bk === 'none' ? K.packL : i ? K.packR : K.packL)}</span><span class="bn"></span></div><div class="nm">${esc(p.backs[i].name[ti])}</div><div class="meter"><i></i></div></div>` : '')).join('')}
        <div class="panel wslot" id="h-wr">${thImg(parts.wr.id, this.app.save.paint, 'wi')}<div class="key"><span>RMB</span><span>${ti ? 'R' : 'Right'}</span></div><div class="nm">${esc(parts.wr.name[ti])}</div><div class="meter"><i></i></div></div>
      </div>
      <div class="panel help" id="h-help"><b>${esc(K.up + K.left + K.down + K.right)}</b> move · <b>Mouse</b> aim<br><b>LMB / RMB</b> ${L('utensils', 'weapons')} · <b>${esc(K.sprint)}</b> ${L('hustle', 'sprint')} · <b>${esc(K.dash)}</b> dash<br><b>${esc(K.special)}</b> ${L('driver', 'pilot')} special · <b>${esc(K.packL)}</b> / <b>${esc(K.packR)}</b> ${L('packs', 'back units')}<br><b>${esc(K.vent)}</b> ${L('cool off', 'vent heat')} · <b>Esc</b> pause</div>`;
    const q = (/** @type {string} */ id) => /** @type {any} */ (this.hudEl.querySelector(id));
    const slot = (/** @type {any} */ el) => {
      if (!el) return null;
      el._i = el.querySelector('i'); el._n = el.querySelector('.n'); el._gh = el.querySelector('.gh');
      el._cdn = el.querySelector('.cdn'); el._bn = el.querySelector('.bn'); el._nm = el.querySelector('.nm');
      return el;
    };
    this.h = /** @type {any} */ ({
      goal: q('#h-goal'), timer: q('#h-timer'), prog: slot(q('#h-prog')), boss: slot(q('#h-boss')), mini: slot(q('#h-mini')), map: q('#h-map').getContext('2d'), scrap: q('#h-scrap'), scrapSpan: q('#h-scrap span'), vitals: q('.vitals'),
      buffs: q('#h-buffs'), tut: q('#h-tut'), arrows: /** @type {HTMLElement[]} */ ([...this.hudEl.querySelectorAll('.tarrow')]), spec: slot(q('#h-spec')), hp: slot(q('#h-hp')), en: slot(q('#h-en')), ht: slot(q('#h-ht')), wl: slot(q('#h-wl')), wr: slot(q('#h-wr')), dash: slot(q('#h-dash')), back: [slot(q('#h-back0')), slot(q('#h-back1'))], help: q('#h-help'),
    });
    this.helpT = this.app.save.missions.m1?.cleared ? 6 : 9;
    this.mapT = 0; this.buffT = 0; this.buffKey = ''; this._ha = {};
    if (game && game.world) this._mapBake = this._bakeMap(game.world, ti); // baked behind the loading screen rather than on Frame 1 of the fly-over
    this.app.save.tut = this.app.save.tut || {};
    if (this.app.save.missions.m1?.cleared || game.mission.id !== 'm1') { this.helpT = 0; this.h.help.style.display = 'none'; } // the controls box is for the very first outing only
    this.hudx.show(game);
    this._ensureGoalPtr();
    bossHud.mount(this.hudEl); // the boss bar's second storey: phases, stagger, parts, the attack call, the hit cue (ui/bossbar.js)
    for (const fn of this.onShowHud) fn(game);
  }
  hideHud() {
    this.wingCard(null);
    document.body.classList.remove('battle');
    this.cursor.classList.add('hidden');
    this.hudEl.classList.add('hidden');
    this.hudEl.innerHTML = '';
    this.bannerEl.innerHTML = '';
    for (const f of this.ftPool) { f.life = 0; f.d.classList.add('hidden'); }
    this.hudx.hide();
    this.h = null;
  }
  updateHud(game, dt) {
    if (this.app.px.inspect !== 1) this.app.px.inspect = 1; // the inspection zoom belongs to the hangar
    const h = this.h;
    if (!h) return;
    // Read panel layout metrics BEFORE mutating any DOM styles to avoid forced synchronous reflows
    if ((this._gpT = (this._gpT || 0) - 1) <= 0) {
      this._gpT = 30;
      this._gpR = [...this.hudEl.querySelectorAll('.obj, .tr, .vitals, .arms, #h-boss:not(.hidden), #h-mini:not(.hidden), #h-tut:not(.hidden)')].map((n) => n.getBoundingClientRect()).filter((b) => b.width > 0);
    }
    this.hudx.measureObj(dt);
    const p = game.player, O = game.obj, ti = Theme.idx;
    const setW = (el, pct) => { const s = (Math.round(pct * 5) * 0.2) + '%'; if (el && el._w !== s) { el._w = s; el.style.width = s; } };
    const setT = (el, txt) => { const s = String(txt); if (el && el._t !== s) { el._t = s; el.textContent = s; } };
    const bar = (node, frac, text) => { setW(node._i, clamp(frac * 100, 0, 100)); if (text !== undefined) setT(node._n, text); };
    bar(h.hp, p.hp / p.maxHp, Math.ceil(p.hp) + (p.barrier > 0.5 ? ' +' + Math.ceil(p.barrier) : ''));
    const sr = p.specCd <= 0 ? 1 : 1 - clamp(p.specCd / p.pilot.cd, 0, 1);
    setW(h.spec._i, sr * 100); h.spec.classList.toggle('ready', sr >= 1);
    setT(h.spec._cdn, p.specCd > 0 ? Math.ceil(p.specCd) + 's' : (ti ? 'Pilot' : 'Driver'));
    setT(h.dash._cdn, p.dashCd > 0.35 ? p.dashCd.toFixed(1) + 's' : '');
    h.hp.classList.toggle('low', p.hp / p.maxHp < 0.25);
    bar(h.en, p.energy / p.maxEnergy, Math.floor(p.energy));
    bar(h.ht, p.heat / p.heatCap, p.overheated ? w('overheat') : p.ventT > 0 ? w('venting') : Math.floor((p.heat / p.heatCap) * 100) + '%');
    h.ht.classList.toggle('over', p.overheated);
    const ws = (node, g) => { const r = g.ready; setW(node._i, clamp(r, 0, 1) * 100); node.classList.toggle('ready', r >= 1); };
    ws(h.wl, p.guns[0]); ws(h.wr, p.guns[1]);
    const dr = p.dashCd <= 0 ? 1 : 1 - clamp(p.dashCd / (p.stats.dash.time + 0.25 * clamp((p.stats.dash.cd || 0.9) / 0.9, 0.4, 2.6)), 0, 1); // same gap as player.js
    setW(h.dash._i, dr * 100);
    h.dash.classList.toggle('ready', dr >= 1 && p.energy >= p.stats.dash.cost);
    for (let i = 0; i < 2; i++) {
      const el = h.back[i]; if (!el) continue;
      const b = p.backs[i], effCd = (b.cd || 1) * (p.stats.backCdMul || 1), maxCh = (p.maxCharges && p.maxCharges[i]) || b.charges || 0;
      let r = 1;
      if (b.bk === 'shield') r = p.shieldBreak > 0 ? 0 : p.energy / p.maxEnergy;
      else if (b.cd) r = p.backCds[i] <= 0 ? 1 : 1 - clamp(p.backCds[i] / effCd, 0, 1);
      setW(el._i, r * 100); el.classList.toggle('ready', r >= 1 && (maxCh === 0 || p.chargesArr[i] > 0));
      const cdLeft = b.cd && b.bk !== 'shield' && p.backCds[i] > 0 ? Math.ceil(p.backCds[i]) + 's' : '';
      const chTxt = maxCh > 0 ? '×' + p.chargesArr[i] + ' ' : '';
      setT(el._bn, chTxt + (cdLeft || (maxCh > 0 ? '' : r >= 1 && b.bk !== 'none' ? L('ready', 'RDY') : '')));
    }
    { // the goal with its distance, and the sub-goal on a line of its own
      const gl = this._goal, gd = gl && game.state === 'play' ? '  · ' + Math.round(Math.hypot(gl.x - p.x, gl.z - p.z)) + ' m' : '' /* (kept together: the unit used to wrap onto a line of its own) */, gt = O.text + gd;
      if (h.goal._t !== gt) { h.goal._t = gt; h.goal.textContent = gt; }
      if (!h.sub && h.goal.parentNode) { h.sub = document.createElement('div'); h.sub.className = 'subgoal'; h.goal.after(h.sub); }
      if (h.sub && h.sub._t !== (O.sub || '')) { h.sub._t = O.sub || ''; h.sub.textContent = O.sub || ''; h.sub.style.display = O.sub ? '' : 'none'; }
    }
    { const st = (game.content && game.content.sideText) || ''; if (!h.side && h.goal.parentNode) { h.side = document.createElement('div'); h.side.className = 'sidegoal'; h.side.style.cssText = 'font-size:11px;opacity:.85;margin-top:3px;white-space:normal;max-width:520px'; h.goal.parentNode.appendChild(h.side); } if (h.side && h.side._t !== st) { h.side._t = st; h.side.textContent = st; h.side.style.display = st ? '' : 'none'; } }
    if (O.timer !== null) { h.timer.classList.remove('hidden'); setT(h.timer, fmtTime(Math.ceil(O.timer))); }
    if (O.progress !== null) { h.prog.classList.remove('hidden'); setW(h.prog._i, clamp(O.progress, 0, 1) * 100); }
    const boss = game.dyingBoss || (game.boss && game.boss.alive ? game.boss : game.convoy && game.convoy.alive ? game.convoy : game.tactics ? game.tactics.barTarget() : null);
    h.boss.classList.toggle('hidden', !boss);
    if (boss) h.boss.classList.toggle('target', !(boss.isBoss === true || (boss.def && boss.def.boss) || boss === game.dyingBoss) || (game.runners || []).includes(boss)); // the full bar is for bosses: a courier, the convoy or a guard gets the compact tracker
    { // a mini-boss met while a boss or the convoy owns the main bar gets a compact bar of its own underneath
      const mb = game.tactics && game.tactics.barTarget ? game.tactics.barTarget() : null, show = mb && boss && mb !== boss && mb.alive !== false;
      if (h.mini) { h.mini.classList.toggle('hidden', !show); if (show) { setT(h.mini._nm, tx(mb.name)); setW(h.mini._i, clamp(mb.hp / mb.maxHp, 0, 1) * 100); } }
    }
    if (boss) { setT(h.boss._nm, tx(boss.name)); const i = h.boss._i; setW(i, clamp(boss.hp / boss.maxHp, 0, 1) * 100); const bgc = boss.team === 0 ? 'var(--good)' : ''; if (i._bg !== bgc) { i._bg = bgc; i.style.background = bgc; } }
    setT(h.scrapSpan, Math.round(game.stats.scrap) + (p.combo > 0 ? '  ×' + p.combo : ''));
    { // the HUD reacts: bars jolt when you are hit, slots flare when they come ready, numbers pop when they jump
      const A = this._ha || (this._ha = {}), f = p.hp / p.maxHp, gh = h.hp._gh;
      if (gh) setW(gh, clamp(f * 100, 0, 100));
      if (h.vitals) h.vitals.classList.toggle('tired', f < 0.3);
      if (A.hp !== undefined && f < A.hp - 0.004) { this._kick(h.vitals, A.hp - f > 0.07 ? 'hitbig' : 'hit'); this._kick(h.hp._n, 'pop'); }
      A.hp = f;
      h.en.classList.toggle('low', p.energy / p.maxEnergy < 0.18); h.ht.classList.toggle('hot', !p.overheated && p.heat / p.heatCap > 0.8);
      const slots = [['spec', h.spec], ['dash', h.dash], ['b0', h.back[0]], ['b1', h.back[1]]];
      for (const [k, n] of slots) { if (!n) continue; const r = n.classList.contains('ready'); if (r && A[k] === false) this._kick(n, 'flare'); A[k] = r; }
      if (boss) { const bf = boss.hp / boss.maxHp, bg = h.boss._gh; if (bg) setW(bg, clamp(bf * 100, 0, 100)); if (A.boss !== undefined && A.bossId === boss && bf < A.boss - 0.012) this._kick(h.boss, 'hit'); A.boss = bf; A.bossId = boss; }
      const sc = Math.round(game.stats.scrap); if (A.sc !== undefined && sc > A.sc) this._kick(h.scrap, 'pulse'); A.sc = sc;
      if (A.goal !== undefined && A.goal !== O.text) this._kick(h.goal, 'pop'); A.goal = O.text;
    }
    if (game.state === 'play') this.helpT -= dt; // the controls card counts from the moment control is handed over, not through the fly-over that hides it
    if (this.helpT <= 0) h.help.style.opacity = 0;
    this._hudBuffs(p, dt); this._hudArrows(game); this._hudGoal(game); this.hudx.tutorial(game, dt); this.hudx.update(game, dt);
    this.mapT -= dt;
    if (this.mapT <= 0) { this.mapT = 0.08; this._drawMap(game); }
  }
  // Timers for whatever is active on the frame right now, good or bad.
  _hudBuffs(p, dt) {
    this.buffT -= dt; if (this.buffT > 0) return; this.buffT = 0.1;
    const B = /** @type {any[]} */ ([]), add = (t, cozy, war, bad = false, extra = '') => { if (t > 0.05) B.push([L(cozy, war) + (extra || ''), t, bad]); };
    add(Math.max(p.shellT || 0, p.invulnT || 0), 'Safe', 'IMMUNE');
    add(p.immuneT || 0, 'Fresh', 'HAZARD IMMUNE');
    if ((p.barrier || 0) > 0.5) add(p.jellyT || 0, 'Wrapped', 'BARRIER', false, ' ' + Math.ceil(p.barrier));
    add(p.overT || 0, 'Sugar rush', 'OVERCHARGE'); add(p.coldT || 0, 'Chilled', 'COLD FLUSH'); add(p.crackT || 0, 'Sharp', 'ALL CRIT');
    add(p.thornsT || 0, 'Prickly', 'RETALIATE'); add(p.tauntT || 0, 'Look at me', 'TAUNT'); add(Math.max(p.regrowT || 0, p.healT || 0), 'Mending', 'REPAIRING');
    add(p.afterDashT || 0, 'First bite +35%', 'DASH STRIKE +35%'); if ((p.combo || 0) > 0) add(p.comboT || 0, 'On a roll', 'CHAIN', false, ' ×' + p.combo);
    if (p.sprinting) add(p.overT > 0 ? p.overT : Math.max(0.1, p.energy / 14), 'Hustling', 'SPRINT');
    add(p.slowT || 0, 'Sticky!', 'SLOWED', true);
    if (p.sg && p.sg.row_shield && p.rowT > 0 && p.rowT < 6) B.push([L('Wrap in', 'BARRIER IN'), p.rowT, false, true]);
    const key = B.map((b) => b[0]).join('|');
    if (key !== this.buffKey) { this.buffKey = key; this.h.buffs.innerHTML = B.map((b) => `<span class="buff ${b[2] ? 'bad' : ''} ${b[3] ? 'soon' : ''}">${esc(b[0])} <b></b></span>`).join(''); }
    const els = this.h.buffs.children;
    for (let i = 0; i < B.length && i < els.length; i++) { const lc = els[i].lastElementChild; if (lc) lc.textContent = String(B[i][1] < 10 ? B[i][1].toFixed(1) : Math.ceil(B[i][1])); }
  }
  // Arrows at the screen edge for hostiles you cannot see: the boss first, then whoever is closest.
  _hudArrows(game) {
    const A = this.h.arrows, nA = A.length, px = this.app.px, p = game.player, W = window.innerWidth, H = window.innerHeight, m = 46;
    const cx = W / 2, cy = H / 2;
    let best = this._arrBest;
    if (!best || best.length < nA) best = this._arrBest = Array.from({ length: Math.max(16, nA) }, () => ({ x: 0, y: 0, d: 1e9, boss: false, near: false, big: false }));
    let count = 0;
    for (const e of game.enemies) {
      if (!e.alive) continue;
      const dx0 = e.x - p.x, dz0 = e.z - p.z;
      if (!e.isBoss && (dx0 > 70 || dx0 < -70 || dz0 > 70 || dz0 < -70)) continue;
      const d = Math.hypot(dx0, dz0); if (d > 70 && !e.isBoss) continue;
      const rank = e.isBoss ? -1 : d;
      if (count >= nA && rank >= best[nA - 1].d) continue;
      _v.set(e.x, 1.5, e.z); px.worldToScreen(_v, _s);
      if (_s.x > 8 && _s.x < W - 8 && _s.y > 8 && _s.y < H - 8) continue;
      let ins = count < nA ? count++ : nA - 1;
      const slot = best[ins];
      while (ins > 0 && rank < best[ins - 1].d) { best[ins] = best[ins - 1]; ins--; }
      slot.x = _s.x; slot.y = _s.y; slot.d = rank; slot.boss = !!e.isBoss; slot.near = d < 26; slot.big = (e.tellT || 0) > 0.15;
      best[ins] = slot;
    }
    for (let i = 0; i < nA; i++) {
      const a = A[i], t = i < count ? best[i] : null;
      if (!t) { if (!a.classList.contains('hidden')) a.classList.add('hidden'); continue; }
      const dx = t.x - cx, dy = t.y - cy, k = Math.min((cx - m) / Math.max(1, Math.abs(dx)), (cy - (dy > 0 ? 150 : 84)) / Math.max(1, Math.abs(dy)));
      const cls = 'tarrow' + (t.boss ? ' boss' : t.near ? ' near' : '') + (t.big ? ' big' : '');
      if (a.className !== cls) a.className = cls;
      let ax = cx + dx * k, ay = cy + dy * k;
      if (ax < 390 && ay < 170) ay = 176; else if (ax > W - 210 && ay < 250) ax = W - 216;
      const tf = `translate(${Math.round(ax)}px, ${Math.round(ay)}px) translate(-50%, -50%) rotate(${Math.round(Math.atan2(dy, dx) * 100) / 100}rad)`;
      setTransform(a, tf);
    }
  }
  // A small top-down image of the level: where the ground is, tinted by district.
  _bakeMap(W, ti) {
    const half = W.half || 58, sb = (W.shape && W.shape.bounds) || {}, x0 = sb.x0 ?? sb.minX ?? -half, x1 = sb.x1 ?? sb.maxX ?? half, z0 = sb.z0 ?? sb.minZ ?? -half, z1 = sb.z1 ?? sb.maxZ ?? half;
    const cs = Math.max(1.5, Math.max(x1 - x0, z1 - z0) / 110), nx = Math.max(2, Math.ceil((x1 - x0) / cs)), nz = Math.max(2, Math.ceil((z1 - z0) / cs));
    const cv = document.createElement('canvas'); cv.width = nx; cv.height = nz;
    const c2 = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d')), img = c2.createImageData(nx, nz), D = img.data;
    const tints = ti ? [[20, 44, 34], [22, 38, 52], [44, 30, 46], [48, 40, 24], [24, 46, 46]] : [[236, 222, 190], [214, 232, 214], [244, 214, 204], [216, 226, 240], [244, 232, 176]];
    const ds = W.districts || [], idx = new Map();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * cs, z = z0 + (j + 0.5) * cs, o = (j * nx + i) * 4;
      const inside = W.inside ? W.inside(x, z) : Math.abs(x) < half && Math.abs(z) < half;
      if (!inside) { // beyond the footprint: water, the drop, or the town terrace
        const wet = W.waterY != null && Math.abs(x) < half + 1.3 && Math.abs(z) < half + 1.3 || (W.waterY != null && W.arena && W.arena.rimGround && W.arena.rimGround[ti] === 'water');
        if (wet) { const sh = W.sdLand && W.sdLand(x, z) > -3.5; D[o] = ti ? (sh ? 18 : 8) : (sh ? 150 : 112); D[o + 1] = ti ? (sh ? 52 : 34) : (sh ? 214 : 186); D[o + 2] = ti ? (sh ? 46 : 32) : (sh ? 226 : 210); D[o + 3] = 255; } else D[o + 3] = 0;
        continue; }
      if (W.bridges && W.bridges.at(x, z)) { const s = W.bridges.at(x, z), up = !s.gone; D[o] = ti ? (up ? 96 : 20) : (up ? 176 : 120); D[o + 1] = ti ? (up ? 132 : 40) : (up ? 124 : 190); D[o + 2] = ti ? (up ? 120 : 36) : (up ? 76 : 212); D[o + 3] = 255; continue; }
      let k = 0; if (W.districtAt) { const d = W.districtAt(x, z); if (d != null) { if (typeof d === 'number') k = d; else { k = ds.indexOf(d); if (k < 0) { if (!idx.has(d.id ?? d.name ?? d)) idx.set(d.id ?? d.name ?? d, idx.size); k = idx.get(d.id ?? d.name ?? d); } } } }
      const t = tints[((k % tints.length) + tints.length) % tints.length], edge = W.inside && !(W.inside(x + cs, z) && W.inside(x - cs, z) && W.inside(x, z + cs) && W.inside(x, z - cs));
      D[o] = edge ? (ti ? 47 : 150) : t[0]; D[o + 1] = edge ? (ti ? 107 : 120) : t[1]; D[o + 2] = edge ? (ti ? 76 : 92) : t[2]; D[o + 3] = 255;
    }
    c2.putImageData(img, 0, 0);
    return { world: W, ti, cv, cs, x0, z0 };
  }
  // A compass at the edge of the screen for the current goal, with the distance; hidden while the goal is in view.
  // Its own look (guide-fix): a gold star badge with a small pointer on its rim, never a hostile's triangle or colour, and the
  // hostile arrows' clamp plus a check against the panels' boxes, so it never sits on the objective panel, the map or the bars.
  _ensureGoalPtr() {
    let el = this._goalEl; const ti = Theme.idx;
    if (!el || !el.isConnected || el._ti !== ti) {
      if (el && el.isConnected) el.remove();
      const ink = inkCss('goal'), bg = ti ? 'rgba(8,12,10,.86)' : 'rgba(255,250,232,.94)', edge = ti ? '#000' : '#5a3a00';
      el = this._goalEl = document.createElement('div'); el._ti = ti; el.className = 'goalptr';
      el.style.cssText = `position:absolute;left:0;top:0;width:${GOALPTR.size}px;height:${GOALPTR.size}px;pointer-events:none;will-change:transform;display:none;color:${ink}`;
      el.innerHTML = `<i style="position:absolute;left:50%;top:50%;width:0;height:0;margin-top:-6px;border-top:6px solid transparent;border-bottom:6px solid transparent;border-left:10px solid currentColor;transform-origin:0 6px"></i>`
        + `<b style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;border-radius:50%;background:${bg};border:2px solid currentColor;box-shadow:0 0 0 1px ${edge};font:20px/1 'Segoe UI Symbol',sans-serif">★</b>`
        + `<span style="position:absolute;left:50%;top:${GOALPTR.size + 3}px;transform:translateX(-50%);font:700 15px/1 var(--font, monospace);letter-spacing:.04em;white-space:nowrap;text-shadow:1px 0 0 ${edge},-1px 0 0 ${edge},0 1px 0 ${edge},0 -1px 0 ${edge},0 1px 3px rgba(0,0,0,.6)"></span>`;
      this.hudEl.appendChild(el);
    }
    return el;
  }
  _hudGoal(game) {
    const el = this._ensureGoalPtr();
    const gl = this._goal, p = game.player;
    if (!gl || !p || game.state !== 'play') { setDisplay(el, 'none'); return; }
    const W = window.innerWidth, H = window.innerHeight, cx = W / 2, cy = H / 2, r = GOALPTR.size / 2;
    _v.set(gl.x, 1.5, gl.z); this.app.px.worldToScreen(_v, _s);
    if (_s.x > 60 && _s.x < W - 60 && _s.y > 60 && _s.y < H - 60) { setDisplay(el, 'none'); return; }
    const dx = _s.x - cx, dy = _s.y - cy, ang = Math.atan2(dy, dx);
    const k = Math.min((cx - GOALPTR.side) / Math.max(1, Math.abs(dx)), (cy - (dy > 0 ? GOALPTR.bottom : GOALPTR.top)) / Math.max(1, Math.abs(dy))); // the hostile arrows' clamp: clear of the bars along the bottom and the panels along the top
    let ax = cx + dx * k, ay = cy + dy * k;
    // the panels' boxes (refreshed at the top of updateHud before DOM mutations): pushed off any it would overlap
    for (let it = 0; it < 3; it++) {
      let hit = false;
      for (const b of this._gpR || []) {
        const x0 = ax - GOALPTR.half, x1 = ax + GOALPTR.half, y0 = ay - r - 4, y1 = ay + r + GOALPTR.label;
        if (x1 < b.left || x0 > b.right || y1 < b.top || y0 > b.bottom) continue;
        hit = true; let bx = 0, by = 0, bd = 1e9;
        for (const [ox, oy] of [[0, b.top - y1 - 2], [0, b.bottom - y0 + 2], [b.left - x1 - 2, 0], [b.right - x0 + 2, 0]]) { const nx = ax + ox, ny = ay + oy, d = Math.abs(ox) + Math.abs(oy); if (nx > r + 6 && nx < W - r - 6 && ny > r + 6 && ny < H - r - GOALPTR.label && d < bd) { bd = d; bx = ox; by = oy; } }
        ax += bx; ay += by;
      }
      if (!hit) break;
    }
    setDisplay(el, 'block');
    setTransform(el.firstChild, `rotate(${Math.round(ang * 100) / 100}rad) translateX(${r + 1}px)`);
    { const far = Math.round(Math.hypot(gl.x - p.x, gl.z - p.z)) + ' m'; if (el.lastChild.textContent !== far) el.lastChild.textContent = far; }
    setTransform(el, `translate(${Math.round(ax - r)}px, ${Math.round(ay - r)}px)`);
  }
  _drawMap(game) {
    const g = this.h.map, S = g.canvas.width, c = S / 2, px = this.app.px, p = game.player, ti = Theme.idx;
    const R = p.stats.radar * (S > 80 ? 1.5 : 1), k = c / R; // the enlarged map also sees further
    const rx = px.right.x, rz = px.right.z, rl = Math.hypot(rx, rz) || 1;
    const ux = -px.viewDir.x, uz = -px.viewDir.z, ul = Math.hypot(ux, uz) || 1;
    const P = (x, z) => { const dx = x - p.x, dz = z - p.z; return [c + ((dx * rx + dz * rz) / rl) * k, c - ((dx * ux + dz * uz) / ul) * k]; };
    g.fillStyle = ti ? '#04080a' : '#b9a888'; g.fillRect(0, 0, S, S); // off the map
    const W = game.world, st = game.structs;
    // the level's shape and districts, baked once per world into a small image and drawn turned to match the camera
    const bake = this._mapBake && this._mapBake.world === W && this._mapBake.ti === ti ? this._mapBake : (this._mapBake = this._bakeMap(W, ti));
    { const A = (k * rx) / rl, B = (k * rz) / rl, C = (-k * ux) / ul, D = (-k * uz) / ul, cs = bake.cs;
      g.save(); g.imageSmoothingEnabled = false;
      g.setTransform(A * cs, C * cs, B * cs, D * cs, c + A * (bake.x0 - p.x) + B * (bake.z0 - p.z), c + C * (bake.x0 - p.x) + D * (bake.z0 - p.z));
      g.drawImage(bake.cv, 0, 0); g.restore(); }
    const quad = (x, z, hx, hz) => {
      g.beginPath();
      let [qa, qb] = P(x - hx, z - hz); g.moveTo(qa, qb);
      [qa, qb] = P(x + hx, z - hz); g.lineTo(qa, qb);
      [qa, qb] = P(x + hx, z + hz); g.lineTo(qa, qb);
      [qa, qb] = P(x - hx, z + hz); g.lineTo(qa, qb);
      g.closePath();
    };
    if (st) {
      for (const B of st.buildings) { quad(B.x, B.z, B.hx, B.hz); g.fillStyle = ti ? '#16261f' : '#d6c4a4'; g.fill(); g.strokeStyle = ti ? '#4a9a70' : '#8a5a3a'; g.lineWidth = 1; g.stroke(); }
      const drawDeckList = (/** @type {any[]} */ list) => {
        for (const d of list) {
          if (d.dead) continue;
          quad(d.x, d.z, d.hx, d.hz);
          g.fillStyle = d.bridge ? (ti ? '#3c5a66' : '#c98a4a') : (ti ? '#2c4438' : '#f0dcae');
          g.fill();
          for (const r of d.ramps) { quad(r.x, r.z, r.hx, r.hz); g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1; }
        }
      };
      if (W.steps) drawDeckList(W.steps);
      if (W.decks) drawDeckList(W.decks);
      g.strokeStyle = ti ? '#4affc8' : '#d8442f'; g.lineWidth = 1; g.setLineDash([2, 2]);
      for (const z of st.zips) { const [a0, b0] = P(z.a.x, z.a.z), [a1, b1] = P(z.b.x, z.b.z); g.beginPath(); g.moveTo(a0, b0); g.lineTo(a1, b1); g.stroke(); }
      g.setLineDash([]);
    }
    g.fillStyle = ti ? '#1d3a2c' : '#c9b79a';
    const maxOb = R * 1.45, kRx = k * rx / rl, kRz = k * rz / rl, kUx = k * ux / ul, kUz = k * uz / ul;
    g.beginPath();
    for (const o of W.obstacles) {
      if (!o.alive || o.h < 1.2 || o.kind === 'gap') continue;
      const dx = o.x - p.x, dz = o.z - p.z;
      if (dx > maxOb || dx < -maxOb || dz > maxOb || dz < -maxOb) continue;
      const oa = c + dx * kRx + dz * kRz, ob = c - dx * kUx - dz * kUz;
      if (oa < -1 || ob < -1 || oa > S + 1 || ob > S + 1) continue;
      g.rect(oa - 1, ob - 1, 2, 2);
    }
    g.fill();
    // border landmarks: docks, gates and tunnel mouths, and any boats on the lanes
    g.fillStyle = ti ? '#7fd8b0' : '#8a5a3a'; for (const gw of W.gateways || []) { const [oa, ob] = P(gw.x, gw.z); if (oa < 1 || ob < 1 || oa > S - 2 || ob > S - 2) continue; g.fillRect(oa - 1.5, ob - 1.5, 3, 3); }
    // the compass ring: skyline landmarks (a tower mark) and the border building (a house), pinned to the rim when out of range (world.borderMarks, structures.js)
    for (const bm of W.borderMarks || []) { if (bm.kind === 'gate') continue; let [oa, ob] = P(bm.x, bm.z); const dd = Math.hypot(oa - c, ob - c), lim = c - 5; if (dd > lim) { oa = c + ((oa - c) / dd) * lim; ob = c + ((ob - c) / dd) * lim; }
      g.fillStyle = g.strokeStyle = bm.kind === 'building' ? (ti ? '#ffd84a' : '#b0471f') : (ti ? '#9fe8ff' : '#5a4a7a'); g.lineWidth = 1; g.beginPath();
      if (bm.kind === 'building') { g.moveTo(oa - 3, ob); g.lineTo(oa, ob - 3.5); g.lineTo(oa + 3, ob); g.closePath(); g.fill(); g.fillRect(oa - 2, ob, 4, 2.5); } else { g.moveTo(oa, ob - 4); g.lineTo(oa + 2.2, ob + 2.5); g.lineTo(oa - 2.2, ob + 2.5); g.closePath(); g.stroke(); g.fillRect(oa - 0.5, ob - 1, 1, 2); }
      if (S > 80 && dd > lim * 0.55) { g.font = '6px monospace'; g.fillText((ti ? bm.nameWar : bm.name).slice(0, 12), Math.max(2, Math.min(S - 40, oa + 4)), Math.max(7, Math.min(S - 3, ob + 2))); } }
    { const sv = game.zones && game.zones.tramSvc, TL = W.tramLine; // the tram: where it is, or how long until the next one
      if (sv && TL && !sv.wrecked) { const t = sv.tram, [ha, hb] = P(TL.ax + TL.dx * sv.haltU, TL.az + TL.dz * sv.haltU); g.fillStyle = ti ? '#ffb02a' : '#d8442f'; g.fillRect(ha - 1, hb - 1, 2, 2);
        if (t) { const [oa, ob] = P(t.x, t.z); g.fillRect(oa - 2, ob - 2, 4, 4); } else if (sv.eta() < 99) { g.font = '7px monospace'; g.fillText(Math.ceil(sv.eta()) + 's', Math.min(S - 16, ha + 3), Math.max(8, hb + 2)); } } }
    for (const v of game._fleet || []) { if (!v.alive || v.x === undefined || !v.active) continue; const [oa, ob] = P(v.x, v.z); if (oa < 1 || ob < 1 || oa > S - 2 || ob > S - 2) continue; g.fillStyle = v.team === 1 ? '#ff4a5a' : v.team === 0 ? (ti ? '#2ee6ff' : '#3aa85a') : (ti ? '#b8b8c0' : '#8a6a4a'); g.fillRect(oa - 1.5, ob - 1, 3, 2); }
    if (W.waterLife) { g.fillStyle = ti ? '#c8fff0' : '#ffffff'; for (const bt of W.waterLife.boats) { if (bt.x === undefined) continue; const [oa, ob] = P(bt.x, bt.z); g.fillRect(oa - 1, ob - 0.5, 2, 1.5); } }
    const rim = (x, z, pad) => { let [a, b] = P(x, z); const dd = Math.hypot(a - c, b - c), lim = c - pad; if (dd > lim) { a = c + ((a - c) / dd) * lim; b = c + ((b - c) / dd) * lim; } return [a, b]; };
    { // the side objective (guide-fix): an outlined ★ in its own lilac (content.js SIDE_INK), pinned to the rim; with the sleeping mini-bosses near it once you are close
      const C = game.content, q = C && C.side && !C.sideState ? C.sideBeaconAt : null;
      if (q) { const [sa, sb] = rim(q.x, q.z, 5); mapStar(g, sa, sb, 4.6, 2); g.fillStyle = ti ? 'rgba(20,8,30,.75)' : 'rgba(255,255,255,.8)'; g.fill(); g.strokeStyle = inkCss('side'); g.lineWidth = 1.5; g.stroke();
        const T = game.tactics; if (T && T.minis && Math.hypot(q.x - p.x, q.z - p.z) < 45) for (const m of T.minis) { if (!m.alive || (m.mini && m.mini.state === 'fight') || Math.hypot(m.x - p.x, m.z - p.z) > 80) continue; const [ma, mb] = rim(m.x, m.z, 4); g.strokeStyle = ti ? '#ff3b2a' : '#c0305a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(ma, mb - 3.5); g.lineTo(ma + 3.5, mb); g.lineTo(ma, mb + 3.5); g.lineTo(ma - 3.5, mb); g.closePath(); g.stroke(); g.fillStyle = g.strokeStyle; g.fillRect(ma - 0.75, mb - 0.75, 1.5, 1.5); } } // (a hollow diamond with a dot: a mini-boss still asleep at its post)
    }
    { // the current goal: a pulsing gold ★ (never the boss's diamond or a hostile's colour), pinned to the rim when it is out of radar range
      const gl = st && st.goal ? st.goal() : null; this._goal = gl;
      if (gl) { const [ga, gb] = rim(gl.x, gl.z, 5);
        const pu = 4.4 + Math.sin(performance.now() / 160) * 0.8; mapStar(g, ga, gb, pu, pu * 0.45); g.fillStyle = inkCss('goal'); g.fill(); g.strokeStyle = ti ? '#000' : '#5a3a00'; g.lineWidth = 1; g.stroke(); }
    }
    for (const s of game.structures) { if (!s.alive) continue; const [a, b] = P(s.x, s.z); g.fillStyle = s.team === 0 ? '#3ddc84' : '#ffb02e'; g.fillRect(a - 2, b - 2, 5, 5); }
    const cbOn = document.body.classList.contains('cb');
    for (const e of game.enemies) {
      if (!e.alive) continue;
      let [a, b] = P(e.x, e.z);
      const out = a < 1 || b < 1 || a > S - 2 || b > S - 2;
      if (out && e.post && e.post.asleep) continue; // a garrison at its post, out of radar range, is not on the scope
      a = clamp(a, 1, S - 2); b = clamp(b, 1, S - 2);
      g.fillStyle = cbOn ? (e.isBoss ? '#ffffff' : ti ? (out ? '#a88a1a' : '#ffd21a') : (out ? '#5a6a9a' : '#10245a')) : e.isBoss ? '#ff2e88' : out ? (ti ? '#8a2f25' : '#e8a0b0') : (ti ? '#ff3b2a' : '#e0527a'); // colour-blind palette: yellow on the dark scope, navy on the pale one
      // shape as well as colour: a boss is a diamond, a vehicle a bar, everything else a point-up triangle
      if (e.isBoss) { g.beginPath(); g.moveTo(a, b - 3.5); g.lineTo(a + 3.5, b); g.lineTo(a, b + 3.5); g.lineTo(a - 3.5, b); g.closePath(); g.fill(); }
      else if (e.def && e.def.vehicle) g.fillRect(Math.round(a - 2), Math.round(b - 1), 4, 2);
      else { g.beginPath(); g.moveTo(a, b - 1.9); g.lineTo(a + 1.8, b + 1.5); g.lineTo(a - 1.8, b + 1.5); g.closePath(); g.fill(); }
    }
    if (game.jamMap) game.jamMap(g, P, k, S, ti); // a jammer's patch of static, drawn over the blips it hides (game/roles.js)
    for (const q of game.pings || []) { // where reinforcements are coming in: an expanding ring, pinned to the rim when out of range
      let [a, b] = P(q.x, q.z); const dd = Math.hypot(a - c, b - c), lim = c - 3; if (dd > lim) { a = c + ((a - c) / dd) * lim; b = c + ((b - c) / dd) * lim; }
      const k = (q.t * 1.6) % 1; g.strokeStyle = ti ? '#ffb02e' : '#ff7a3a'; g.globalAlpha = (1 - k) * Math.min(1, (q.T - q.t) * 2); g.lineWidth = q.big ? 2 : 1.5; g.beginPath(); g.arc(a, b, 2 + k * (q.big ? 9 : 6), 0, 6.283); g.stroke(); g.globalAlpha = 1;
    }
    g.fillStyle = ti ? '#fff' : '#4a2f2a'; g.beginPath(); g.arc(c, c, 2, 0, 6.283); g.fill(); // you: a round dot
    const [ax, ay] = P(p.x + Math.sin(p.aim) * R * 0.3, p.z + Math.cos(p.aim) * R * 0.3);
    g.strokeStyle = ti ? '#3ddc84' : '#d8553a'; g.beginPath(); g.moveTo(c, c); g.lineTo(ax, ay); g.stroke();
  }
  pulseScrap() { const n = this.h?.scrap; if (!n) return; const now = performance.now(); if (now - (this._psT || 0) < 120) return; this._psT = now; if (n.classList.contains('pulse')) { n.classList.remove('pulse'); requestAnimationFrame(() => n.classList.add('pulse')); } else n.classList.add('pulse'); }

  // Line 22's lines (game/allies.js) come up as a small card with its face, on the left, instead of a plain banner:
  // a name card when it joins, then its portrait beside whatever it says. wingCard(null) clears it.
  wingCard(key, text) {
    if (!key) { if (this.wingEl) { this.wingEl.remove(); this.wingEl = null; } return; }
    const ti = Theme.idx, first = key === 'arrive';
    if (this.wingEl) this.wingEl.remove();
    const n = (this.wingEl = /** @type {any} */ (el(`<div id="wingcard" class="panel ${first ? 'first' : ''}"><canvas></canvas><div><b class="wn">${ti ? 'LINE 22' : 'Line 22'}</b>${first ? `<i class="wr">${ti ? 'WINGMATE // FREED ON WAVE 4' : 'your sous chef, on your wing'}</i>` : ''}<span class="wl">${esc(String(text).replace(/^LINE 22:? /, ''))}</span></div></div>`)));
    n._cv = n.querySelector('canvas'); n._mood = { arrive: 'bright', mark: 'resolved', guard: 'concerned', low: 'resolved', leave: 'concerned' }[key] || 'resolved'; n._t = first ? 4.6 : 3.4;
    this.root.insertBefore(n, this.overlayEl);
    this.app.audio.play('talk', { f: 380, wave: 'triangle' });
  }
  banner(text, kind = 'info', dur = 2, tag = '') {
    { const wk = Object.keys(WING_LINES).find((k) => WING_LINES[k].includes(text)); if (wk) { if (this.hudx && this.hudx.game) this.hudx.wing(wk, text); else this.wingCard(wk, text); return; } }
    if (this.hudx) { this.hudx.banner(text, kind, dur, tag); return; } // queued: one at a time, off the centre of the screen (ui/hudx.js)
    const b = el(`<div class="panel bn ${kind}">${esc(text)}</div>`);
    if (!Theme.idx && /^Tabs\b/.test(String(text))) this.app.audio.play('tabs', { mood: kind === 'warn' ? 'concerned' : 'warm', vol: 0.6 });
    this.bannerEl.append(b);
    while (this.bannerEl.children.length > 2 && this.bannerEl.firstElementChild) this.bannerEl.firstElementChild.remove();
    setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 320); }, dur * 1000);
  }
  floatText(x, y, z, text, cls = 'dmg') {
    if (this.hudx && this.hudx.float(x, y, z, text, cls)) return; // merged into a live number, capped, or a [G] prompt sent to its slot
    let f = this.ftPool.find((q) => q.life <= 0);
    if (!f) f = this.ftPool[0];
    f.life = f.T = cls === 'crit' ? 0.9 : 0.7; f.x = x; f.y = y; f.z = z;
    f.d.textContent = text; f.d.className = 'ft ' + cls;
    if (this.hudx) this.hudx.noteFloat(f, text, cls);
  }

  // ---------------- overlays ----------------
  showPause() {
    const sub = !!this._wasPaused;
    for (const n of [...this.overlayEl.querySelectorAll('.overlay')]) n.remove();
    this._wasPaused = true;
    const inRange = !!this.app.rangeMode;
    const retryLbl = inRange ? L('Reset', 'Reset') : w('retry');
    const exitLbl = inRange ? L('Back to the kitchen', 'Return to bay') : (Theme.idx ? 'Abort' : 'Go Home');
    this.overlayEl.append(el(`<div class="overlay pause-ov ${sub ? 'sub' : ''}"><div class="panel card">
      <h1 class="h">${esc(w('paused'))}</h1><div class="subt">${esc(tx(this.app.battle.mission.goal))}</div>
      ${Theme.idx || this.pauseSettings ? '' : this._noteHtml()}
      ${this.pauseGuide ? this.hudx.guideHtml() : this.pauseSettings ? `<div class="setwrap" style="margin:0 auto 14px">${this._settingsHtml(false)}</div>` : `<div class="pausekeys">${(() => { const k = this.keys(); return [[k.up + k.left + k.down + k.right, 'Move'], ['LMB / RMB', L('Utensils', 'Weapons')], [k.dash, 'Dash'], [k.special, L('Driver special', 'Pilot special')], [k.packL + ' / ' + k.packR, L('Packs', 'Back units')], [k.vent, L('Cool off', 'Vent heat')]].map(([a, b]) => `<span class="kcap">${esc(a)}</span><span>${esc(b)}</span>`).join(''); })()}</div>`}
      <div class="btns"><button class="btn" data-a="resume">Resume</button><button class="btn alt" data-a="psettings">${this.pauseSettings ? 'Back' : Theme.idx ? 'Calibration' : 'Settings'}</button><button class="btn alt" data-a="guide">${this.pauseGuide ? 'Back' : Theme.idx ? 'Field guide' : 'Guide'}</button><button class="btn alt" data-a="retry">${esc(retryLbl)}</button><button class="btn danger" data-a="abort">${esc(exitLbl)}</button></div>
    </div></div>`));
    document.body.classList.remove('battle'); this.cursor.classList.add('hidden');
  }
  hidePause() {
    const ov = this.overlayEl.querySelector('.pause-ov');
    this._wasPaused = false; this.pauseSettings = false; this.pauseGuide = false; this.rebind = null; this.padRebind = null; this.app.input.padWait = null;
    document.body.classList.add('battle'); this.cursor.classList.remove('hidden');
    if (ov && !this.app.hold) {
      ov.classList.add('out');
      setTimeout(() => { if (ov.isConnected) ov.remove(); }, 150);
    } else if (ov) ov.remove();
  }

  showResult(r, onContinue) {
    this._wasPaused = false;
    this.overlayEl.innerHTML = '';
    this.onContinue = onContinue;
    const ti = Theme.idx;
    // what paid first, then the total; the notes (time, counts, extras) sit apart underneath
    const row = (l) => `<span class="${l.mute ? 'mute' : ''}">${esc(l.k)}</span><span class="a ${l.mute ? 'mute' : ''}">${l.v}</span>`;
    // What this run opened up goes first, under the title, where it is seen without scrolling: the next mission, presents and
    // challenge cards (data/economy.js: the lines main.js marks gift / card / top), and what the shop now has in reach.
    const got = r.lines.filter((l) => l.gift || l.card || l.top), ledger = r.lines.filter((l) => !(l.gift || l.card || l.top));
    let gotHtml = '';
    if (r.win) { try {
      const chips = [], sv = this.app.save, owned = new Set(sv.owned || []), coins = sv.scrap || 0, i = MISSIONS.findIndex((m) => m.id === r.id), nx = i >= 0 ? MISSIONS[i + 1] : null;
      if (r.first && nx) chips.push(`<span class="rg new"><b>${ti ? 'New operation' : 'New course'}</b>${esc(tx(nx.name))}</span>`);
      const chip = (l, cls) => { const j = l.k.indexOf(': '), extra = String(l.v).replace(/^★$/, ''); return `<span class="rg ${cls}"><b>${esc(j > 0 ? l.k.slice(0, j) : l.k)}</b>${esc(j > 0 ? l.k.slice(j + 2) : '')}${extra ? ` <i>${esc(extra)}</i>` : ''}</span>`; };
      // presents you already had fold into one chip (their coins added up), so the row stays one tidy line
      const isDup = (l) => !l.card && /\((you had one|duplicate)\)/i.test(String(l.v)), dups = got.filter(isDup); let shown = got;
      if (dups.length > 1) {
        const sum = dups.reduce((a, l) => a + (+(String(l.v).match(/\+([\d,]+)/) || [0, '0'])[1].replace(/,/g, '') || 0), 0), nameOf = (l) => { const j = l.k.indexOf(': '); return j > 0 ? l.k.slice(j + 2) : l.k; };
        shown = got.filter((l) => !isDup(l));
        chips.push(`<span class="rg gift"><b>${dups.length} ${ti ? 'awards' : 'presents'}</b>${esc(dups.map(nameOf).join(', '))} <i>+${sum.toLocaleString()} (${ti ? 'dupes' : 'spares'})</i></span>`);
      }
      const few = shown.slice(0, 5); for (const l of few) chips.push(chip(l, l.card ? 'card' : 'gift'));
      if (shown.length > few.length) chips.push(`<span class="rg gift"><b>+${shown.length - few.length}</b>${ti ? 'more awards' : 'more presents'}</span>`);
      let can = 0, next = null; for (const id in PARTS) { const q = PARTS[id]; if (!q || !q.price || owned.has(id)) continue; if (q.price <= coins) can++; else if (!next || q.price < next.price) next = q; }
      if (can) chips.push(`<span class="rg shop"><b>${can}</b>${ti ? (can === 1 ? 'part now affordable' : 'parts now affordable') : (can === 1 ? 'thing in the pantry you can afford now' : 'things in the pantry you can afford now')}</span>`);
      else if (next) chips.push(`<span class="rg shop"><b>${ti ? 'Next affordable' : 'Next in reach'}</b>${esc(tx(next.name))} <i>${(next.price - coins).toLocaleString()} ${ti ? 'short' : 'to go'}</i></span>`);
      if (chips.length) gotHtml = `<div class="rgot ${chips.length <= 3 ? 'row1' : ''}" role="group" aria-label="${ti ? 'Unlocked' : 'What that opened up'}">${chips.map((c, ci) => c.replace(/^<span /, `<span style="--i:${ci}" `)).join('')}</div>`;
    } catch (e) { gotHtml = ''; } }
    const lines = ledger.filter((l) => !l.mute).map(row).join(''), notesHtml = ledger.filter((l) => l.mute).map(row).join('');
    const warKicker = ti
      ? `<div class="res-kicker"><span>${r.win ? '◈ AFTER-ACTION TELEMETRY' : '◈ INCIDENT TELEMETRY'}</span><span>${r.win ? 'STATUS // CLEARED' : 'STATUS // FRAME LOST'}</span></div>`
      : '';
    const warBrief = ti && r.win
      ? (() => {
        const S = r.stats || {};
        const hpPct = Math.round(clamp((this.app.save.last && this.app.save.last.hp) ?? 1, 0, 1) * 100);
        const recN = S.recovered || 0;
        const tLine = hpPct >= 92
          ? 'Hull plating intact. Minimal repair cycle required.'
          : hpPct < 35
            ? 'Heavy structural damage logged. Recommend armour refit in bay.'
            : recN > 0
              ? `${recN} survivor${recN === 1 ? '' : 's'} extracted to medical bay.`
              : 'Sector telemetry logged. Salvage routed to bay stores.';
        return `<div class="war-brief"><b>T.A.B.S. //</b> <span>${esc(tLine)}</span></div>`;
      })()
      : '';
    let thankHtml = '';
    if (!ti && r.win) {
      const says = ['Would queue again.', 'Compliments to the chef!', 'Lively atmosphere. Bring a napkin.', 'Generous portions.', 'Best lunch rush in years.', 'Everyone left full.'][(Math.random() * 6) | 0];
      const S = r.stats || {}, notes = [[says, 'a stallholder']];
      // before the dream breaks the market shows every sleeper waking; after it, the picture still does, and Tabs says what it is
      if (S.kills > 0) notes.push(this.app.save.broke ? ['The picture has all ' + S.kills + ' of them waking. I count only the ones somebody has walked to.', 'Tabs'] : [WOKE_NOTES[(Math.random() * WOKE_NOTES.length) | 0], S.kills === 1 ? 'the one you woke' : 'one of the ' + S.kills + ' you woke']);
      if (S.side && S.side.done) notes.push(['And you did the extra thing. Nobody asked twice.', 're: ' + S.side.name]);
      if (Number.isFinite(S.tidy)) notes.push(S.tidy >= 80 ? ['The stalls barely noticed. Lovely work.', 'the market committee'] : (S.mess || 0) >= 40 ? ['We will be sweeping until Thursday. Still: thank you.', 'the market committee'] : ['A little flour on the floor. It happens.', 'the market committee']);
      if (S.secret) notes.push(['You found the hidden pantry. I had forgotten where I put it.', 'Tabs']);
      const fill = Math.max(8, Math.min(100, Math.round((r.total / 2600) * 100)));
      thankHtml = `<div class="thankrow"><div class="notes"><div class="stamp">Thank you!</div>${notes.slice(0, 4).map(([t, by], i) => `<div class="tnote" style="--i:${i};--r:${[-1.2, 0.9, -0.5, 1.4][i]}deg"><i>“${esc(t)}”</i><span>— ${esc(by)}</span></div>`).join('')}</div><div class="tipjar"><div class="jar"><div class="fill" style="height:${fill}%;transform:translateY(100%)"></div><span>+${r.total.toLocaleString()}</span></div><small>tip jar</small></div></div>`;
    }
    this.overlayEl.append(el(`<div class="overlay res-ov ${r.win ? 'win' : 'lose'}"><div class="panel card result${thankHtml ? ' thanks' : ''}">
      ${warKicker}
      <h1 class="h ${r.win ? '' : 'bad'}">${esc(r.win ? w('win') : w('lose'))}</h1>
      <div class="subt">${esc(r.sub)}</div>
      ${thankHtml}
      ${warBrief}
      ${gotHtml}
      <div class="res-body${r.postcard ? ' pic' : ''}">
      ${r.postcard ? `<div class="postcard"><img src="${r.postcard}" alt=""><span>${esc(r.cap || '')}</span></div>` : ''}
      <div class="ticket"><div class="tk-h"><span>${ti ? 'DEBRIEF PRINTOUT' : 'Order ticket'}</span><span>${esc(String(r.id || '').replace(/^m/, ti ? 'OP-0' : 'No. '))}</span></div>
      <div class="lines">${lines}<span class="tot">${esc(w('payout'))}</span><span class="a tot" id="r-tot">+${r.total.toLocaleString()}</span></div>
      ${notesHtml ? `<div class="lines notes">${notesHtml}</div>` : ''}</div>
      </div>
      ${r.win && gotHtml ? '' : this.hudx.resultExtras(r)}
      ${!r.win && r.bossTip ? `<div class="bosstip"><b>${esc(ti ? 'LOST TO ' + r.bossTip.boss : r.bossTip.boss + ' sent you home')}</b>${r.bossTip.line ? `<span>${esc(r.bossTip.line)}</span>` : ''}</div>` : ''}
      <div class="btns">${r.win ? '' : `${r.bossTip ? `<button class="btn" data-a="retryboss">${ti ? 'Retry at the boss' : 'Straight back to the head table'}</button>` : ''}<button class="btn${r.bossTip ? ' alt' : ''}" data-a="retry">${esc(w('retry'))}</button>${(this.app.save.settings.diff ?? 1) > 0 ? `<button class="btn alt" data-a="easier">${ti ? 'Retry, lower difficulty' : 'Try again, gentler'}</button>` : ''}`}<button class="btn ${r.win ? '' : 'alt'}" data-a="continue">${r.win ? 'Continue' : esc(w('hangar'))}</button></div>
    </div></div>`));
    this.hudx.animateTotal(this.overlayEl.querySelector('#r-tot'), r.total);
    if (ti && r.win) {
      setTimeout(() => this.app.audio.play('teletick', { pitch: 0.95 }), 300);
      setTimeout(() => this.app.audio.play('teletick', { pitch: 1.08 }), 420);
      setTimeout(() => this.app.audio.play('teletick', { pitch: 1.22 }), 540);
    }
    if (!ti && r.win) {
      const fl = /** @type {HTMLElement | null} */ (this.overlayEl.querySelector('.tipjar .fill')); if (fl) setTimeout(() => { fl.style.transform = 'translateY(0)'; this.app.audio.play('coin'); setTimeout(() => this.app.audio.play('coin'), 180); setTimeout(() => this.app.audio.play('coin'), 360); }, 350);
      // now and then the ledger shows the wrong word for a moment
      const first = /** @type {HTMLElement | null} */ (this.overlayEl.querySelector('.lines span'));
      if (first && Math.random() < 0.4) { const keep = first.textContent; first.textContent = 'Sleepers woken'; first.style.color = '#a01818'; setTimeout(() => { first.textContent = keep; first.style.color = ''; }, 360); }
    }
  }

  // The ending card: what the whole run added up to, in the words the war layer hid.
  showEpilogue(save, onDone) {
    this.overlayEl.innerHTML = '';
    this.onContinue = onDone;
    const t = save.totals || { kills: 0, time: 0, sorties: 0, earned: 0 };
    const owned = save.owned.filter((id) => PARTS[id] && PARTS[id].price > 0).length;
    // What is claimed here has to match the story: about one in five woke, the Chorus had already spent the rest, and Tabs
    // counts only what somebody walked to. "recovered" is that hand count (pilots picked up alive in the war layer).
    const rec = save.recovered || 0;
    const lines = [
      [tx(['Frames and machines stopped', 'Frames and machines silenced']), t.kills.toLocaleString()],
      [tx(['Sleepers carried out awake', 'Pilots recovered alive']), rec > 0 ? rec.toLocaleString() + tx([', counted by hand', ', counted by hand']) : tx(['Tabs is still counting', 'count in progress'])],
      [tx(['Hatchlings awake', 'Hatchlings awake']), tx(['forty-one, counted twice', 'forty-one, counted twice'])],
      [tx(['Shifts worked', 'Sorties flown']), t.sorties], [tx(['Time at the pass', 'Time at the controls']), fmtTime(t.time)], [tx(['Parts in the pantry', 'Parts in the bay']), owned]];
    const epiKicker = Theme.idx
      ? '<div class="res-kicker"><span>◈ PROJECT GREEN ARK // FINAL MANIFEST</span><span>CHORUS // SEVERED</span></div>'
      : '';
    const n = el(`<div class="overlay epi"><div class="panel card">
      ${epiKicker}
      <h1 class="h">${esc(tx(['The Table Remains', 'The Table Remains']))}</h1>
      <div class="subt">${esc(tx(['The Chorus has let go. The Long Table is closed. The ones who could wake are awake.', 'The Chorus is severed. The Long Table is closed. Those who could wake are awake.']))}</div>
      <p class="epitxt">${esc(tx([
        'Not every sleeper got up. Of the ones in the frames you stopped, about one in five did: the Chorus had already spent the rest before you reached them. You stopped it being done to the hundreds still seated. Most of those are glad. Some chose the dream and are still cross, and they will be asked again in the morning, awake. Tabs is making toast, and he has counted the plates himself.',
        'Not every pilot woke. Of those in the frames you brought down, about one in five did: the Chorus had already spent the rest before you reached them. You stopped it being done to the hundreds still seated. Most of those are glad. Some chose the dream and are still angry, and they will be asked again in the morning, awake. T.A.B.S. has counted every canopy in person.']))}</p>
      <div class="lines">${lines.map(([k, v]) => `<span>${esc(k)}</span><span class="a">${esc(v)}</span>`).join('')}</div>
      <p class="epitxt mute">${esc(tx(['The order sheet stays open. The market is still there to look at: the dream, kept on purpose. Use the layer button in the kitchen, or F9.', 'The manifest stays open. The market layer is still there to look at: the dream, kept on purpose. Use the layer button in the bay, or F9.']))}</p>
      <p class="epitxt">${esc(tx(['The survivors choose. The table remains.', 'The survivors choose. The table remains.']))}</p>
      <div class="btns"><button class="btn" data-a="continue">${esc(tx(['Set the table', 'Stand down']))}</button></div>
    </div></div>`);
    this.overlayEl.append(n);
    document.body.classList.add('talking');
    const done = this.onContinue; this.onContinue = () => { document.body.classList.remove('talking'); done && done(); };
  }
  closeOverlayThen(work) {
    if (this.app.hold) { work(); return; }
    const ov = this.overlayEl.querySelector('.overlay.res-ov, .overlay.epi');
    if (!ov) { work(); return; }
    ov.classList.add('closing');
    setTimeout(() => work(), 185);
  }

  reveal(onDone) {
    this.overlayEl.innerHTML = '';
    // Four beats: the market interface tears away in strips over the last thing the dream said; everything goes black and
    // quiet; the title lands; the plain statement of what happened. Then the bay.
    const strips = Array.from({ length: 11 }, (_, i) => `<i class="tear" style="top:${i * 9.1}vh;--i:${i};--d:${i % 2 ? 1 : -1}"></i>`).join('');
    const n = el(`<div id="reveal">${strips}<div class="was">It is nice in here.</div><div class="big">DREAM FAILURE</div><div class="sm">LONG TABLE BROADCAST LOST // WAR LAYER EXPOSED</div></div>`);
    this.overlayEl.append(n);
    document.body.classList.add('breaking');
    const A = this.app.audio, at = (ms, f) => setTimeout(f, ms);
    at(30, () => n.classList.add('s1'));
    at(1300, () => { n.classList.remove('s1'); n.classList.add('s2'); A.setMusic('none'); A.play('rumble', { vol: 0.9 }); });
    at(2700, () => { n.classList.remove('s2'); n.classList.add('s3'); A.play('alarm', { vol: 0.5 }); });
    at(5200, () => { n.remove(); document.body.classList.remove('breaking'); onDone(); });
  }

  // ---------------- per frame ----------------
  update(dt) {
    this.t += dt;
    this.build.tick(dt);
    if (this._navTick) this._navTick(performance.now());
    const d = this.dlg;
    if (d) {
      const b = d.beat;
      if (d.n < b.t.length) {
        d.acc += dt * 90;
        const add = Math.floor(d.acc);
        if (add > 0) {
          d.acc -= add; d.n = Math.min(b.t.length, d.n + add);
          d.txt.textContent = b.t.slice(0, d.n);
          const ch = b.t[d.n - 1];
          if (ch && ch !== ' ' && (d.n & 1)) this.app.audio.play('talk', b.s === 'You' ? { f: 300, wave: 'triangle' } : b.s === 'Tabs' ? { f: 640 } : b.s === 'T.A.B.S.' ? { f: 560, wave: 'triangle' } : b.s === 'The Chorus' ? { f: 420 + ((d.n * 37) % 5) * 45, wave: 'sine', who: 'chorus' } : b.s === 'Line 22' ? { f: 380, wave: 'triangle' } : { f: 180, wave: 'sawtooth' }); // the Chorus: several soft voices, never quite the same note
        }
      }
      const sv = this.app.save;
      drawPortraitHi(d.cv, b.s, b.m, this.t, { paint: sv.paint, head: sv.loadout && sv.loadout.head, knowsChorus: d.knows || !!(sv.seen && sv.seen.m9), broke: !!sv.broke, turn: d.turnT !== undefined ? this.t - d.turnT : undefined, text: b.t });
    }
    if (this.wingEl) { // Line 22's card: its portrait keeps blinking while the card is up
      const n = this.wingEl, sv = this.app.save; n._t -= dt;
      if (n._t <= 0 || this.app.state !== 'battle') this.wingCard(null);
      else {
        if ((n._pt = (n._pt || 0) - dt) <= 0) {
          n._pt = 0.08;
          drawPortraitHi(n._cv, 'Line 22', n._mood, this.t, { paint: sv.paint });
        }
        n.classList.toggle('out', n._t < 0.3);
      }
    }
    const px = this.app.px;
    for (const f of this.ftPool) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) { f.d.classList.add('hidden'); continue; }
      const k = 1 - f.life / f.T;
      _v.set(f.x, f.y + k * 1.6, f.z);
      px.worldToScreen(_v, _s);
      if (f.lift) _s.y -= f.lift; /* its row above whatever it would have printed over (ui/tagboxes.js slotFloat) */
      f.sx = _s.x; f.sy = _s.y;
      if (!f.num && this._gpR && this.app.state === 'battle') { // words are pushed off the HUD's panels (boxes cached by _hudGoal), the shortest way (guide-fix)
        const hw = Math.min(170, (f.txt ? f.txt.length : 8) * 6 + 8), hh = 14;
        for (const b of this._gpR) { if (_s.x + hw < b.left || _s.x - hw > b.right || _s.y + hh < b.top || _s.y - hh > b.bottom) continue; const up = b.top - hh - _s.y, dn = b.bottom + hh - _s.y, lf = b.left - hw - _s.x, rt = b.right + hw - _s.x, m = Math.min(-up, dn, -lf, rt); if (m === dn) _s.y += dn; else if (m === -up) _s.y += up; else if (m === -lf) _s.x += lf; else _s.x += rt; }
      }
      // Written only when it changes (every style write leaves page-side garbage even when the value is the same): scale in hundredths, fade in twentieths.
      const tf = `translate(${Math.round(_s.x)}px, ${Math.round(_s.y)}px) translate(-50%, -50%) scale(${Math.round((k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : 1.2 - Math.min(0.2, (k - 0.15))) * 100) / 100})`;
      if (f.tf !== tf) { f.tf = tf; f.d.style.transform = tf; }
      const op = f.life < 0.2 ? Math.round((f.life / 0.2) * 20) / 20 : 1;
      if (f.op !== op) { f.op = op; f.d.style.opacity = String(op); }
    }
  }
}
