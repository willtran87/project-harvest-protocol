import { TRAITS, tierOf, tierCost, modText, SIG_DESC } from '../mech/species-data.js';
import { limbText, limbSig } from '../mech/limb-sigs.js';
import { rebindKey } from '../core/input.js';
import { thumb } from './thumbs.js';
const thImg = (id, paint, cls) => { const u = thumb(id, paint); return u ? `<img class="${cls}" src="${u}" alt="">` : ''; };
// DOM interface: title, hub (hangar/shop + missions), dialogue, HUD, results.
import './style.css';
import * as THREE from 'three';
import { Theme, tx, w } from '../core/theme.js';
import { PARTS, PART_LIST, SLOTS, SLOT_KIND, SLOT_LABEL, PAINTS, computeStats, weaponDps, extSlots } from '../mech/parts.js';
import { MISSIONS, THREAT_NAMES } from '../data/missions.js';
import { PILOT_LIST, EXT_LIST, PILOTS, EXTS, EXT_SLOTS, applyMods } from '../mech/mods.js';
import { ARENAS } from '../game/arenas.js';
import { ENEMY_DEFS } from '../game/enemies.js';
import { STORY } from '../data/story.js';
import { fmtTime, clamp } from '../core/util.js';
import { REF } from '../mech/species-ref.js';
import { modWeapon } from '../mech/extras-data.js';
import { BIND_ACTIONS, DEFAULT_BINDS, ECON } from '../core/save.js';

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const _v = new THREE.Vector3(), _s = { x: 0, y: 0 };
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
  ['Tabs says', 'Everyone you send home wakes up hungry. I have budgeted accordingly.'],
  ['Doodle', '(=^.^=)   drawn on the back of an order slip'],
  ['Doodle', '[ kettle ]  ->  [ toast ]  ->  :)   the whole plan, as filed'],
  ['Doodle', '~ ~ ~  steam, probably. Or a very calm ghost.'],
  ['Kitchen tip', 'Hold the dash to keep sliding. Let go to stop. Butter helps with neither.'],
  ['Kitchen tip', 'Packs sit on the two pack keys. The kettle is not a pack. Do not fit the kettle.'],
  ['Kitchen tip', 'A matching head and body share a talent. Mismatched ones share a wardrobe.'],
];
const WOKE_NOTES = ['I was having the nicest dream. Thank you anyway.', 'Is it morning? It smells like morning.', 'Somebody had my seat. I think it was me.', 'I would like toast. And my own name back, please.', 'That was a long lunch.'];

// One vocabulary per layer. Shared text (ability and set descriptions) is written once and re-worded for the layer it is shown in.
const PAIRS = [['energy regen', 'pep regen'], ['energy', 'pep'], ['heat capacity', 'spice capacity'], ['heat', 'spice'], ['hull', 'health'], ['scrap', 'coins'], ['hostiles', 'guests'], ['armour', 'padding'],
  ['back units', 'packs'], ['back cooldown', 'pack cooldown'], ['pilot special', 'driver special'], ['an overheat', 'a boil-over'], ['elites and bosses', 'head chefs'], ['sentries and shoulder pods', 'helpers and shakers'],
  ['a decoy', 'a lookalike'], ['stuns', 'dazes'], ['critical hits', 'sharp hits'], ['crit damage', 'sharp-hit damage'], ['crit', 'sharp hit'], ['fire rate', 'serving speed'], ['melee', 'close-up'], ['radar', 'table map'], ['mission', 'order'], ['damage', 'oomph'], ['shots', 'servings'], ['shot', 'serving'], ['bullets', 'bites'], ['weapons', 'utensils'], ['weapon', 'utensil']];
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const VOC = [0, 1].map((to) => PAIRS.map(([war, cozy]) => { const from = to ? cozy : war, into = to ? war : cozy; return [new RegExp('\\b' + from.replace(/[-]/g, '\\-') + '\\b', 'gi'), into]; }));
// voc(text): re-word for the current layer (market words in the market, war words in the war layer)
const voc = (t) => { let r = String(t || ''); for (const [re, into] of VOC[Theme.idx ? 1 : 0]) r = r.replace(re, (m) => (m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase() ? cap1(into) : into)); return r; };

// Hangar slots, grouped.
const GROUPS = [
  { id: 'frame', n: ['Frame', 'Frame'], slots: ['head', 'core', 'arms', 'legs'] },
  { id: 'weapons', n: ['Utensils', 'Weapons'], slots: ['wl', 'wr', 'ml', 'mr'] },
  { id: 'packs', n: ['Packs', 'Packs'], slots: ['bl', 'br', 'sl', 'sr', 'ext'] },
  { id: 'tuning', n: ['Tuning', 'Tuning'], slots: ['pilot', 'dash', 'tune', 'perk'] },
  { id: 'style', n: ['Style', 'Style'], slots: ['pattern', 'flair', 'paint'] },
];
const groupOf = (slot) => (GROUPS.find((g) => g.slots.includes(slot)) || GROUPS[0]).id;
const KEYNAMES = { Space: 'Space', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Enter: 'Enter', Backspace: 'Bksp', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\' };
const keyName = (c) => KEYNAMES[c] || String(c || '?').replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');

// What a part is for, in one word, so the list can be filtered by role.
const WROLE = { bullet: ['Quick', 'Rapid'], shell: ['Hefty', 'Heavy'], laser: ['Steady', 'Beam'], flame: ['Spray', 'Spray'], plasma: ['Splash', 'Burst'], rail: ['Skewer', 'Pierce'], missile: ['Seeking', 'Homing'], lob: ['Tossed', 'Lobbed'], blade: ['Close-up', 'Melee'] };
const BROLE = { strike: ['Punchy', 'Strike'], guard: ['Protective', 'Defence'], help: ['Helpful', 'Support'], auto: ['Always on', 'Passive'] };
const BKIND = { missile: 'strike', mortar: 'strike', mines: 'strike', barrage: 'strike', ring: 'strike', pulse: 'strike', ventburst: 'strike', sentry: 'strike', beacon: 'strike', shield: 'guard', armor: 'guard', jelly: 'guard', thorns: 'guard', taunt: 'guard', decoy: 'guard', opening: 'guard', blink: 'guard', repair: 'help', cleanse: 'help', chrono: 'help', field: 'help', over: 'help', copy: 'help', cool: 'auto', boost: 'auto', scale: 'auto', income: 'auto', drone: 'auto' };
const THIRDS = {};
function roleOf(p) {
  if (p.kind === 'weapon') return WROLE[p.wk] || null;
  if (p.kind === 'back') return p.bk === 'none' ? null : BROLE[BKIND[p.bk] || 'help'];
  if (!['head', 'core', 'arms', 'legs'].includes(p.kind)) return null;
  let T = THIRDS[p.kind];
  if (!T) { const l = PART_LIST.filter((q) => q.kind === p.kind), a = l.map((q) => q.armor || 0).sort((x, y) => x - y), wt = l.map((q) => q.weight || 0).sort((x, y) => x - y); T = THIRDS[p.kind] = { hi: a[Math.floor(a.length * 0.66)], lo: wt[Math.floor(wt.length * 0.34)] }; }
  return (p.armor || 0) >= T.hi ? ['Sturdy', 'Guard'] : (p.weight || 0) <= T.lo ? ['Nimble', 'Light'] : ['All-round', 'Balanced'];
}

// The numbers the stat sheet shows: parts, sets, tiers, species abilities, pilot, extensions and weapon mods all applied.
function sheetStats(lo, pilot, exts) {
  const S = applyMods(computeStats(lo), pilot, exts), P = S.parts;
  const critK = 1 + clamp(S.crit, 0, 1) * ((S.critMul || 2) - 1);
  const dps = (wp, mod) => { const m = modWeapon(wp, mod); return weaponDps(m) * (m.wk === 'blade' ? S.melee : S.rof) * critK; };
  S.dpsL = dps(P.wl, P.ml); S.dpsR = dps(P.wr, P.mr);
  S.reach = Math.max(modWeapon(P.wl, P.ml).range || 0, modWeapon(P.wr, P.mr).range || 0) * (S.rangeMul || 1);
  return S;
}

function drawPortrait(cv, speaker, mood, t, paint) {
  const S = 28;
  if (cv.width !== S) { cv.width = S; cv.height = S; }
  const g = cv.getContext('2d');
  const R = (x, y, ww, h, c) => { g.fillStyle = c; g.fillRect(x, y, ww, h); };
  if (speaker === 'You') {
    R(0, 0, S, S, Theme.idx ? '#0b1210' : '#e6f0e2');
    const A = hex(paint.A), B = hex(paint.B), G = hex(paint.G);
    R(6, 6, 16, 14, A); R(5, 9, 18, 9, A); R(6, 6, 16, 2, B); R(12, 3, 4, 4, B);
    R(7, 12, 14, 3, '#1c1e24'); R(8, 12, 12, 2, G); if (Math.sin(t * 3) > 0.96) R(8, 12, 12, 2, '#fff');
    R(4, 20, 20, 8, '#3a3f4a'); R(9, 20, 10, 3, '#23252d'); R(2, 22, 5, 6, A); R(21, 22, 5, 6, A);
    return;
  }
  if (speaker === 'The Chorus') { // many small warm faces at one table, blinking out of step
    R(0, 0, S, S, Theme.idx ? '#1a0d18' : '#fbe6ee');
    R(2, 19, 24, 3, Theme.idx ? '#ff4a9a' : '#c48aff'); R(4, 22, 20, 6, Theme.idx ? '#2a1426' : '#f4d4e4');
    for (let i = 0; i < 5; i++) { const x = 2 + i * 5, y = 9 + ((i * 7) % 3), blink = Math.sin(t * 2.2 + i * 1.7) > 0.93; R(x, y, 4, 4, Theme.idx ? '#ffd0e8' : '#fff4d8'); if (!blink) { R(x, y + 1, 1, 1, '#3a2a3a'); R(x + 3, y + 1, 1, 1, '#3a2a3a'); } R(x + 1, y + 3, 2, 1, '#d8707a'); }
    return;
  }
  if (speaker === 'SYSTEM') {
    for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) { const n = Math.random(); R(x, y, 2, 2, n > 0.7 ? '#ff3b2a' : n > 0.4 ? '#16201c' : '#0b1210'); }
    R(12, 6, 4, 11, '#ffe9a0'); R(12, 19, 4, 4, '#ffe9a0');
    return;
  }
  const horror = speaker === 'T.A.B.S.' || mood === 'malignant';
  const glitch = mood === 'glitch';
  const fur = horror ? '#2a3832' : '#f0a04a', furD = horror ? '#17211d' : '#c8742a', line = horror ? '#3ddc84' : '#6b3b2f';
  const muzzle = horror ? '#1c2a25' : '#fbe1b8', dark = horror ? '#050807' : '#3a2a22';
  R(0, 0, S, S, horror ? '#0b1210' : '#fbe6b8');
  for (let i = 0; i < 6; i++) { R(4, 3 + i, i + 2, 1, fur); R(S - 6 - i, 3 + i, i + 2, 1, fur); }
  R(5, 6, 2, 2, horror ? '#ff3b2a' : '#f7b4a0'); R(S - 7, 6, 2, 2, horror ? '#ff3b2a' : '#f7b4a0');
  R(3, 9, 22, 13, fur); R(4, 22, 20, 2, fur); R(6, 24, 16, 1, fur);
  R(12, 9, 1, 3, furD); R(14, 9, 1, 4, furD); R(16, 9, 1, 3, furD); R(3, 15, 2, 1, furD); R(23, 15, 2, 1, furD);
  R(8, 17, 12, 6, muzzle);
  const blink = Math.sin(t * 1.9) > 0.985;
  const eye = (x, red) => {
    if (blink) { R(x, 14, 3, 1, dark); return; }
    if (red) { R(x, 13, 3, 2, '#ff3b2a'); R(x + 1, 13, 1, 1, '#ffb0a0'); return; }
    if (mood === 'overconfident') { R(x, 14, 1, 1, dark); R(x + 1, 13, 1, 1, dark); R(x + 2, 14, 1, 1, dark); }
    else if (mood === 'dismissive') { R(x, 13, 3, 1, line); R(x, 14, 3, 2, dark); }
    else { R(x, 12, 3, 4, dark); R(x, 12, 1, 1, '#fff'); }
  };
  eye(8, horror); eye(17, horror || glitch);
  R(13, 17, 2, 1, horror ? '#3ddc84' : '#e0705a');
  if (horror) R(11, 20, 6, 1, line);
  else { R(11, 19, 1, 1, line); R(12, 20, 1, 1, line); R(13, 19, 2, 1, line); R(15, 20, 1, 1, line); R(16, 19, 1, 1, line); }
  R(2, 18, 4, 1, line); R(22, 18, 4, 1, line);
  if (!horror) { R(10, 25, 8, 2, '#d8553a'); R(13, 25, 2, 2, '#fbf1dc'); }
  if (horror) { g.fillStyle = 'rgba(0,0,0,0.28)'; for (let y = 0; y < S; y += 2) g.fillRect(0, y, S, 1); }
  if (glitch || (horror && Math.random() < 0.08)) {
    for (let i = 0; i < 3; i++) { const y = (Math.random() * S) | 0; R((Math.random() * 10) | 0, y, 8 + Math.random() * 14, 1 + ((Math.random() * 2) | 0), ['#ff3b2a', '#2ee6ff', '#3ddc84'][i]); }
  }
}

export class UI {
  constructor(app) {
    this.app = app;
    this.root = document.getElementById('ui');
    this.screen = el('<div id="screenroot" style="position:absolute;inset:0"></div>');
    this.hudEl = el('<div id="hud" class="hidden"></div>');
    this.floats = el('<div id="floats"></div>');
    this.bannerEl = el('<div id="banner"></div>');
    this.overlayEl = el('<div id="overlayroot" style="position:absolute;inset:0"></div>');
    this.fadeEl = el('<div id="fade"></div>');
    this.cursor = el('<div id="cursor" class="hidden"><i></i></div>');
    this.cineEl = el('<div id="cine" class="hidden"><div class="bar t"></div><div class="bar b"></div><div class="card"><div class="cn"></div><div class="cs"></div></div><div class="lab"></div><div class="skip">any key to skip</div></div>');
    this.root.append(this.screen, this.hudEl, this.floats, this.bannerEl, this.cineEl, this.overlayEl, this.fadeEl, this.cursor);
    this.ftPool = [];
    for (let i = 0; i < 46; i++) { const d = el('<div class="ft hidden"></div>'); this.floats.append(d); this.ftPool.push({ d, life: 0, x: 0, y: 0, z: 0, T: 1 }); }
    this.dlg = null; this.hubState = { tab: 'hangar', slot: 'wl', group: 'weapons', mission: null, filt: { own: 'all', sp: '', role: '' }, filtKind: '' };
    this.rebind = null; this.pauseSettings = false;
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
    window.addEventListener('mousemove', (e) => { this.cursor.style.left = e.clientX + 'px'; this.cursor.style.top = e.clientY + 'px'; });
    this.root.addEventListener('click', (e) => this._click(e));
    this.root.addEventListener('mouseover', (e) => this._hover(e, true));
    this.root.addEventListener('mouseout', (e) => this._hover(e, false));
    this.root.addEventListener('input', (e) => this._input(e));
    window.addEventListener('keydown', (e) => {
      if (this.dlg && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); this._advance(); }
    });
  }

  // ---------------- events ----------------
  _click(e) {
    const t = e.target.closest('[data-a]');
    if (this.dlg && !t) { this._advance(); return; }
    if (!t) return;
    const a = t.dataset.a, v = t.dataset.v, app = this.app;
    app.audio.init();
    app.audio.play('click');
    switch (a) {
      case 'start': app.startGame(); break;
      case 'newgame': if (confirm('Erase your save and start over?')) app.resetSave(); break;
      case 'settings': this.settingsOpen = !this.settingsOpen; this.rebind = null; this.showTitle(); break;
      case 'psettings': this.pauseSettings = !this.pauseSettings; this.rebind = null; this.showPause(); break;
      case 'rebind': this.rebind = this.rebind === v ? null : v; this._refreshSettings(); break;
      case 'calm': { const st = app.save.settings; st.calm = st.calm ? 0 : 1; Object.assign(st, st.calm ? { shake: 0.3, fxq: 1, calmFlash: 1, calmWarp: 1, speed: 0.85 } : { shake: 1, fxq: 2, calmFlash: 0, calmWarp: 0, speed: 1 }); app.applySettings(); this._refreshSettings(); break; }
      case 'bindreset': this.app.save.settings.binds = { ...DEFAULT_BINDS }; this.rebind = null; this.app.applySettings(); this._refreshSettings(); break;
      case 'group': this.hubState.group = v; this.hubState.slot = (GROUPS.find((g) => g.id === v) || GROUPS[0]).slots[0]; this.renderHub(); break;
      case 'fown': this.hubState.filt.own = v; this.renderHub(); break;
      case 'fclear': this.hubState.filt = { own: 'all', sp: '', role: '' }; this.renderHub(); break;
      case 'tab': this.hubState.tab = v; this.renderHub(); break;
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
      case 'part': app.pickPart(this.hubState.slot, v); break;
      case 'paint': app.setPaint(t.dataset.k, Number(v)); this.renderHub(); break;
      case 'pilot': app.pickPilot(v); break;
      case 'ext': app.toggleExt(v); break;
      case 'mission': this.hubState.mission = v; this.renderHub(); break;
      case 'launch': app.launch(this.hubState.mission); break;
      case 'totitle': app.gotoTitle(); break;
      case 'skip': this._endDialogue(); break;
      case 'resume': app.togglePause(false); break;
      case 'abort': app.abortMission(); break;
      case 'retry': app.retry(); break;
      case 'continue': if (this.onContinue) { const f = this.onContinue; this.onContinue = null; f(); } break;
    }
  }
  _hover(e, on) {
    const t = e.target.closest('[data-a]');
    if (!t) return;
    if (on && !t.contains(e.relatedTarget)) this.app.audio.play('hover');
    if (t.dataset.a === 'part') {
      if (on) { this.app.previewPart(this.hubState.slot, t.dataset.v); this._renderSheet(t.dataset.v); }
      else if (!t.contains(e.relatedTarget)) { this.app.previewPart(null); this._renderSheet(null); }
    }
  }
  _input(e) {
    const fk = e.target.dataset.f;
    if (fk) { this.hubState.filt[fk] = e.target.value; this.renderHub(); return; }
    const k = e.target.dataset.set;
    if (!k) return;
    const s = this.app.save.settings;
    s[k] = Number(e.target.value);
    this.app.applySettings();
  }

  _refreshSettings() { if (this.app.paused) this.showPause(); else if (this.app.state === 'title') this.showTitle(); }
  _settingsHtml(full) {
    const st = this.app.save.settings, b = { ...DEFAULT_BINDS, ...(st.binds || {}) }, ti = Theme.idx;
    const binds = BIND_ACTIONS.map(([a, , lab]) => `<label>${esc(lab[ti])}</label><button class="btn alt small bind ${this.rebind === a ? 'wait' : ''}" data-a="rebind" data-v="${a}">${this.rebind === a ? 'Press a key…' : esc(keyName(b[a]))}</button>`).join('');
    return `<div class="settings">
      <label>Sound</label><input type="range" min="0" max="1" step="0.05" value="${st.volume}" data-set="volume">
      <label>Music</label><input type="range" min="0" max="1" step="0.05" value="${st.music}" data-set="music">
      <label>Screen shake</label><input type="range" min="0" max="1.5" step="0.1" value="${st.shake}" data-set="shake">
      <label>Effects</label><select data-set="fxq">${[[2, 'Full'], [1, 'Lighter'], [0, 'Minimal']].map(([v, n]) => `<option value="${v}" ${(st.fxq ?? 2) == v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label>Flashes</label><select data-set="calmFlash"><option value="0" ${st.calmFlash ? '' : 'selected'}>Normal</option><option value="1" ${st.calmFlash ? 'selected' : ''}>Reduced</option></select>
      <label>Screen warping</label><select data-set="calmWarp"><option value="0" ${st.calmWarp ? '' : 'selected'}>Normal</option><option value="1" ${st.calmWarp ? 'selected' : ''}>Off</option></select>
      <label>${ti ? 'Game speed' : 'Pace'}</label><select data-set="speed">${[[1, 'Normal'], [0.85, 'Gentle'], [0.7, 'Slow']].map(([v, n]) => `<option value="${v}" ${(st.speed ?? 1) == v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label>Text size</label><select data-set="text">${[[1, 'Normal'], [1.15, 'Large'], [1.3, 'Larger']].map(([v, n]) => `<option value="${v}" ${(st.text ?? 1) == v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label>${ti ? 'Comfort preset' : 'Take it easy'}</label><button class="btn alt small" data-a="calm">${st.calm ? 'Back to normal' : 'Calm everything'}</button>
      ${full ? `<label>Pixel size</label><select data-set="rows"><option value="900" ${st.rows == 900 ? 'selected' : ''}>Finest (900)</option><option value="810" ${st.rows == 810 ? 'selected' : ''}>Finer (810)</option><option value="720" ${st.rows == 720 ? 'selected' : ''}>Fine (720)</option><option value="540" ${st.rows == 540 ? 'selected' : ''}>Chunky (540)</option></select>` : ''}
      <div class="bindhead">${ti ? 'Key bindings' : 'Keys'} <button class="btn alt small" data-a="bindreset">Reset</button></div>
      ${binds}
      <div class="bindnote">Weapons are always the left and right mouse buttons. Arrow keys also move; L Shift and the middle mouse button also fire the left pack.<br>Gamepad: left stick move · right stick aim · LT / RT weapons · A dash · X vent · Y special · LB / RB packs · Start pause.</div>
    </div>`;
  }
  keys() { const b = { ...DEFAULT_BINDS, ...(this.app.save.settings.binds || {}) }, o = {}; for (const k of Object.keys(b)) o[k] = keyName(b[k]); return o; }
  padConfirm() { const b = this.overlayEl.querySelector('.btn[data-a="continue"], .btn[data-a="retry"]'); if (b) b.click(); }

  clearScreen() { this.screen.innerHTML = ''; this.overlayEl.innerHTML = ''; }
  fade(on) {
    this.fadeEl.classList.toggle('on', on);
    if (on) this.fadeEl.innerHTML = Theme.idx ? '' : `<div class="loadcard">${this._noteHtml()}<i>one moment, setting the table…</i></div>`;
  }
  // one card from the market's reading matter; they come round in order so you see them all
  _noteHtml() { const [k, t] = COZY_NOTES[(this._noteI = ((this._noteI ?? ((Math.random() * COZY_NOTES.length) | 0)) + 1) % COZY_NOTES.length)]; return `<div class="note"><b>${esc(k)}</b><p>${esc(t)}</p></div>`; }

  // ---------------- title ----------------
  showTitle() {
    const s = this.app.save;
    const st = s.settings;
    this.clearScreen();
    this.screen.append(el(`
      <div id="title">
        <div class="logo">${esc(w('title'))}</div>
        <div class="sub">${esc(w('subtitle'))}</div>
        <div class="menu">
          <button class="btn" data-a="start">${esc(s.started ? w('cont') : w('start'))}</button>
          ${s.started ? `<button class="btn alt" data-a="newgame">${Theme.idx ? 'Purge Record' : 'Start Fresh'}</button>` : ''}
          <button class="btn alt" data-a="settings">${Theme.idx ? 'Calibration' : 'Settings'}</button>
          ${this.settingsOpen ? `<div class="panel setwrap">${this._settingsHtml(true)}</div>` : ''}
        </div>
        <div class="foot">${(() => { const k = this.keys(); return `${k.up}${k.left}${k.down}${k.right} move · Mouse aim · LMB / RMB ${L('utensils', 'weapons')} · ${k.dash} dash · ${k.special} ${L('driver', 'pilot')} special · ${k.packL} / ${k.packR} ${L('packs', 'back units')} · ${k.vent} ${L('cool off', 'vent')} · Esc pause · gamepad supported`; })()}</div>
      </div>`));
  }

  // ---------------- staging ----------------
  // A name card with letterbox bars: mission openers ('open') and boss introductions ('boss'). nameCard(null) clears it.
  nameCard(title, sub = '', dur = 2.4, kind = 'open') {
    const c = this.cineEl; clearTimeout(this._cineT);
    if (!title) { c.classList.add('out'); this._cineT = setTimeout(() => { c.className = 'hidden'; c.querySelector('.lab').textContent = ''; }, 320); return; }
    c.className = kind; void c.offsetWidth;
    c.querySelector('.cn').textContent = title; c.querySelector('.cs').textContent = sub || ''; c.querySelector('.lab').textContent = '';
    this._cineT = setTimeout(() => this.nameCard(null), dur * 1000);
  }
  // the district the opening pass is crossing
  cineLabel(text) { const l = this.cineEl.querySelector('.lab'); l.textContent = text || ''; l.classList.remove('in'); void l.offsetWidth; l.classList.add('in'); }
  // the war layer shows in the corners of the page for a blink
  bleed() { this.root.classList.add('bleed'); clearTimeout(this._bleedT); this._bleedT = setTimeout(() => this.root.classList.remove('bleed'), 150); }
  showPhoto() {
    this.clearScreen();
    this.screen.append(el(`<div id="photobar" class="panel"><button class="btn small" data-a="snap">${Theme.idx ? 'Capture' : 'Snap'}</button><button class="btn alt small" data-a="pose">Pose</button><button class="btn alt small" data-a="photoexit">Back</button><span>Drag to orbit and tilt · wheel to zoom · ${esc(this.keys().up)} / ${esc(this.keys().down)} raise and lower · Esc to leave</span></div>`));
  }
  _kick(node, cls) { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }

  // ---------------- hub ----------------
  showHub(tab) {
    if (tab) this.hubState.tab = tab;
    const s = this.app.save;
    if (!this.hubState.mission || !MISSIONS.find((m) => m.id === this.hubState.mission)) this.hubState.mission = this.app.nextMissionId();
    this.renderHub();
  }
  unlocked(i) { return i === 0 || !!this.app.save.missions[MISSIONS[i - 1].id]?.cleared; }

  renderHub() {
    const app = this.app, s = app.save, hs = this.hubState, ti = Theme.idx;
    const scroll = this.screen.querySelector('.parts')?.scrollTop || 0;
    this.clearScreen();
    const hub = el(`<div id="hub">
      <div class="panel topbar">
        <div class="brand h">${esc(w('title'))}</div>
        <button class="tab ${hs.tab === 'hangar' ? 'on' : ''}" data-a="tab" data-v="hangar">${esc(w('hangar'))}</button>
        <button class="tab ${hs.tab === 'missions' ? 'on' : ''}" data-a="tab" data-v="missions">${esc(w('missions'))}</button>
        <div class="spacer"></div>
        <div class="scrap" id="hubscrap"><i class="coin"></i>${s.scrap.toLocaleString()} <small>${esc(w('scrap'))}</small></div>
        ${s.broke || s.theme === 'horror' ? `<button class="btn alt small" data-a="layer" title="F9">${ti ? 'Market Layer' : 'War Layer'}</button>` : ''}${hs.tab === 'hangar' ? `<button class="btn alt small" data-a="photo" title="Hide the panels and take a picture">${ti ? 'Capture' : 'Photo'}</button><button class="btn alt small" data-a="zoom" title="Look at the frame pixel by pixel: 1x, 2x, 4x">${ti ? 'Inspect' : 'Peek'} ${this.app.px.inspect > 1 ? this.app.px.inspect + 'x' : ''}</button>` : ''}<button class="btn alt small" data-a="totitle">${ti ? 'Exit' : 'Menu'}</button>
      </div>
    </div>`);
    if (hs.tab === 'hangar') {
      if (hs.slot) hs.group = groupOf(hs.slot);
      const G = GROUPS.find((g) => g.id === hs.group) || GROUPS[0];
      const slotName = (k) => (k === 'pilot' ? (ti ? 'Pilot' : 'Driver') : k === 'ext' ? `${ti ? 'Extensions' : 'Extras'} ${s.exts.length}/${extSlots(s.loadout)}` : k === 'paint' ? w('paint') : SLOT_LABEL[k][ti]);
      const slotHas = (k) => (k === 'pilot' ? PILOTS[s.pilot].name[ti] : k === 'ext' ? (s.exts.length ? s.exts.map((id) => EXTS[id].name[ti]).join(', ') : '–') : k === 'paint' ? '' : (PARTS[s.loadout[k]] || { name: ['–', '–'] }).name[ti]);
      const slotBtns = `<div class="groups">${GROUPS.map((g) => `<button class="grp ${G.id === g.id ? 'on' : ''}" data-a="group" data-v="${g.id}">${esc(g.n[ti])}</button>`).join('')}</div>`
        + `<div class="slotrow">${G.slots.map((k) => `<button class="slot ${hs.slot === k ? 'on' : ''}" data-a="slot" data-v="${k}">${esc(slotName(k))}<small>${esc(slotHas(k))}</small></button>`).join('')}</div>`;
      let body;
      if (hs.slot === 'paint') {
        const sw = (k, label) => `<div class="lbl">${label}</div><div class="swatches">${PAINTS[k].map((c) => `<button class="swatch ${s.paint[k] === c ? 'on' : ''}" style="background:${hex(c)}" data-a="paint" data-k="${k}" data-v="${c}"></button>`).join('')}</div>`;
        body = `<div class="parts"><div class="paintbox">${sw('A', ti ? 'Primary plating' : 'Main colour')}${sw('B', ti ? 'Secondary plating' : 'Trim colour')}${sw('G', ti ? 'Sensor glow' : 'Lights')}</div></div>`;
      } else if (hs.slot === 'pilot') {
        body = `<div class="parts">${PILOT_LIST.map((p) => {
          const owned = s.owned.includes(p.id), eq = s.pilot === p.id;
          const status = eq ? `<span class="st use">${ti ? 'Seated' : 'Driving'}</span>` : owned ? `<span class="st own">${ti ? 'Available' : 'On call'}</span>` : `<span class="st ${s.scrap >= p.price ? 'price' : 'cant'}">${p.price.toLocaleString()}</span>`;
          return `<button class="part ${eq ? 'eq' : ''}" data-a="pilot" data-v="${p.id}"><span class="nm">${esc(p.name[ti])}</span>${status}
            <span class="ds"><b style="color:var(--accent)">[F] ${esc(p.special[ti])}</b> · ${p.cd}s — ${esc(p.desc[ti])}</span>
            <span class="chips"><span>${ti ? 'Passive' : 'Always'} <b>${esc(p.passive[ti])}</b></span></span></button>`;
        }).join('')}</div>`;
      } else if (hs.slot === 'ext') {
        body = `<div class="parts"><div class="ds" style="padding:2px 4px 6px;color:var(--ink2);font-size:13.5px">${ti ? `Install up to ${extSlots(s.loadout)} extensions (bigger bodies have more sockets). They change how the frame plays, not how it looks.` : `Pack up to ${EXT_SLOTS} extras. Click one to put it in or take it out.`}</div>${EXT_LIST.map((p) => {
          const owned = s.owned.includes(p.id), eq = s.exts.includes(p.id);
          const status = eq ? `<span class="st use">${ti ? 'Installed' : 'Packed'}</span>` : owned ? `<span class="st own">${esc(w('owned'))}</span>` : `<span class="st ${s.scrap >= p.price ? 'price' : 'cant'}">${p.price.toLocaleString()}</span>`;
          return `<button class="part ${eq ? 'eq' : ''}" data-a="ext" data-v="${p.id}"><span class="nm">${esc(p.name[ti])}</span>${status}<span class="ds">${esc(p.desc[ti])}</span></button>`;
        }).join('')}</div>`;
      } else {
        const kind = SLOT_KIND[hs.slot];
        const all = PART_LIST.filter((p) => p.kind === kind).sort((a, b) => a.price - b.price);
        const F = hs.filt;
        if (hs.filtKind !== kind) { hs.filtKind = kind; F.sp = ''; F.role = ''; } // species and role lists differ per kind
        const species = [...new Set(all.map((p) => p.species).filter((x) => x && REF[x]))].sort((a, b) => REF[a].name.localeCompare(REF[b].name));
        const roles = [...new Set(all.map((p) => { const r = roleOf(p); return r ? r[ti] : ''; }).filter(Boolean))];
        if (F.sp && !species.includes(F.sp)) F.sp = ''; if (F.role && !roles.includes(F.role)) F.role = '';
        const list = all.filter((p) => {
          const owned = s.owned.includes(p.id);
          if (s.loadout[hs.slot] === p.id) return true; // what you are wearing always shows
          if (F.own === 'owned' && !owned) return false;
          if (F.own === 'shop' && (owned || s.scrap < p.price)) return false;
          if (F.sp && p.species !== F.sp) return false;
          if (F.role) { const r = roleOf(p); if (!r || r[ti] !== F.role) return false; }
          return true;
        });
        const on = F.own !== 'all' || F.sp || F.role;
        const fbar = all.length > 6 ? `<div class="filters">
          ${[['all', 'All'], ['owned', ti ? 'In stock' : 'In pantry'], ['shop', ti ? 'Affordable' : 'Can buy']].map(([v, n]) => `<button class="fbtn ${F.own === v ? 'on' : ''}" data-a="fown" data-v="${v}">${n}</button>`).join('')}
          ${species.length > 1 ? `<select data-f="sp"><option value="">${ti ? 'Any line' : 'Any animal'}</option>${species.map((x) => `<option value="${x}" ${F.sp === x ? 'selected' : ''}>${esc(REF[x].name)}</option>`).join('')}</select>` : ''}
          ${roles.length > 1 ? `<select data-f="role"><option value="">${ti ? 'Any role' : 'Any kind'}</option>${roles.map((x) => `<option ${F.role === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : ''}
          <span class="fcount">${list.length}/${all.length}${on ? ' <button class="fbtn" data-a="fclear">×</button>' : ''}</span></div>` : '';
        body = `${fbar}<div class="parts">${list.map((p) => this._partCard(p)).join('') || `<div class="ds" style="padding:10px;color:var(--ink2)">${ti ? 'Nothing matches these filters.' : 'Nothing like that on the shelf.'}</div>`}</div>`;
      }
      hub.append(el(`<div class="panel left"><div class="slots">${slotBtns}</div><div class="builds">${[0, 1, 2, 3].map((i) => `<span class="bd"><button class="slot ${s.builds && s.builds[i] ? '' : 'empty'}" data-a="bload" data-v="${i}">${ti ? 'Build' : 'Outfit'} ${i + 1}</button><button class="slot sv" data-a="bsave" data-v="${i}" title="${ti ? 'Save current build here' : 'Keep what you are wearing here'}">${ti ? 'SAVE' : 'Keep'}</button></span>`).join('')}</div>${body}</div>`));
      hub.append(el(`<div class="panel right sheet" id="sheet"></div>`));
      const st = computeStats(s.loadout);
      hub.append(el(`<div class="deploybar"><button class="btn" data-a="tab" data-v="missions" ${st.valid ? '' : 'disabled'}>${esc(w('missions'))} ▸</button></div>`));
    } else {
      const cards = MISSIONS.map((m, i) => {
        const un = this.unlocked(i), rec = s.missions[m.id];
        const tag = !un ? '<span class="tag" style="color:var(--ink2)">Locked</span>' : rec?.cleared ? `<span class="tag">✔ ${rec.best ? fmtTime(rec.best) : ''}</span>` : '<span class="tag new">New</span>';
        return `<button class="mission ${hs.mission === m.id ? 'on' : ''} ${un ? '' : 'locked'}" data-a="mission" data-v="${m.id}">
          <span class="nm">${un ? esc(tx(m.name)) : `${esc(w('mission'))} ${i + 1} // ???`}</span>${tag}
          <span class="ar">${un ? esc(tx(ARENAS[m.arena].name)) : '—'}</span></button>`;
      }).join('');
      hub.append(el(`<div class="panel left"><div class="parts">${cards}</div></div>`));
      const m = MISSIONS.find((q) => q.id === hs.mission) || MISSIONS[0];
      const A = ARENAS[m.arena], rec = s.missions[m.id];
      const threats = m.threats.map((id) => esc(tx(ENEMY_DEFS[id]?.name || THREAT_NAMES[id] || [id, id]))).join(', ');
      const st = computeStats(s.loadout);
      const kind = { exterminate: ['Clear-out', 'Search and destroy'], demolish: ['Clean-up', 'Demolition'], survive: ['Rush hour', 'Hold out'], defend: ['Table service', 'Escort defence'], hunt: ['Inspection', 'Assassination'], giraffe: ['Special order', 'Boss'], overmind: ['Special order', 'Final boss'], deliver: ['Delivery round', 'Supply run'], hold: ['Stall cover', 'Point capture'], chase: ['Runaway order', 'Pursuit'], escort: ['Parade duty', 'Convoy escort'], rush: ['Dinner rush', 'Assault waves'] }[m.obj.type] || ['Order', 'Operation'];
      hub.append(el(`<div class="panel right detail">
        <h2 class="h">${esc(tx(m.name))}</h2>
        <div class="arena">${esc(tx(A.name))}</div>
        <p class="mood">${esc(tx(A.mood))}</p>
        <p>${esc(tx(m.brief))}</p>
        <div class="kv">
          <span>${esc(w('objective'))}</span><span>${esc(tx(m.goal))}</span>
          <span>Type</span><span>${esc(tx(kind))}${m.obj.time ? ` · ${fmtTime(m.obj.time)}` : ''}</span>
          <span>${ti ? 'Contacts' : 'Guests'}</span><span>${threats}</span>
          <span>${esc(w('payout'))}</span><span style="color:var(--gold)">${rec?.cleared ? Math.round(m.reward * ECON.payout * ECON.repeat) + ' (repeat)' : Math.round(m.reward * ECON.payout)}</span>
          ${m.par ? `<span>Par time</span><span>${fmtTime(m.par)}</span>` : ''}
        </div>
        ${st.valid ? '' : `<div class="warnbox">${ti ? 'FRAME INVALID — check load and power in the Frame Bay.' : 'Your frame is over-packed! Fix it in the Kitchen first.'}</div>`}
      </div>`));
      hub.append(el(`<div class="deploybar"><button class="btn alt" data-a="tab" data-v="hangar">◂ ${esc(w('hangar'))}</button><button class="btn" data-a="launch" ${st.valid ? '' : 'disabled'}>${esc(w('deploy'))}</button></div>`));
    }
    this.screen.append(hub);
    const pl = this.screen.querySelector('.parts');
    if (pl) pl.scrollTop = scroll;
    if (hs.tab === 'hangar') this._renderSheet(null);
  }

  _partCard(p) {
    const s = this.app.save, ti = Theme.idx, slot = this.hubState.slot;
    const owned = s.owned.includes(p.id), eq = s.loadout[slot] === p.id;
    const status = eq ? `<span class="st use">${esc(w('equipped'))}</span>` : owned ? `<span class="st own">${esc(w('owned'))}</span>`
      : `<span class="st ${s.scrap >= p.price ? 'price' : 'cant'}">${p.price.toLocaleString()}</span>`;
    const c = [];
    // every number carries an arrow against the part in this slot right now (cost-type numbers: lower is better)
    const q = eq ? null : PARTS[s.loadout[slot]];
    const chip = (k, v, a, b, lower) => { let d = ''; if (q && typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) > 1e-6) { const up = (a > b) !== !!lower; d = ` <i class="${up ? 'up' : 'dn'}">${a > b ? '▲' : '▼'}</i>`; } c.push(`<span>${k} <b>${v}</b>${d}</span>`); };
    const Q = q || {};
    const heatOf = (x) => (x.wk === 'laser' ? x.heat : x.wk === 'flame' ? Math.round(x.heat * x.rate) : x.heat);
    if (p.armor || Q.armor) chip(L('Health', 'Hull'), p.armor || 0, p.armor || 0, Q.armor || 0);
    if (p.kind === 'head') { chip(w('radar'), p.radar, p.radar, Q.radar); chip(L('Sharp', 'Crit'), Math.round(p.crit * 100) + '%', p.crit, Q.crit); if (p.spread !== 1 || (q && Q.spread !== 1)) chip(L('Scatter', 'Spread'), '×' + p.spread, p.spread, Q.spread, true); if (p.lock !== 1 || (q && Q.lock !== 1)) chip(L('Focus', 'Lock'), '×' + p.lock, p.lock, Q.lock); }
    if (p.kind === 'core') { chip(L('Appetite', 'Output'), p.powerOut, p.powerOut, Q.powerOut); chip(w('energy'), p.energy, p.energy, Q.energy); chip(L('Refill', 'Regen'), p.regen, p.regen, Q.regen); chip(L('Cool-down', 'Cooling'), p.cooling, p.cooling, Q.cooling); chip(L('Spice cap', 'Heat cap'), p.heatCap, p.heatCap, Q.heatCap); }
    if (p.kind === 'arms') { chip(L('Serving speed', 'Fire rate'), '×' + p.rof, p.rof, Q.rof); chip(L('Scatter', 'Spread'), '×' + p.spread, p.spread, Q.spread, true); chip(L('Close-up', 'Melee'), '×' + p.melee, p.melee, Q.melee); }
    if (p.kind === 'legs') { chip(L('Carries', 'Carry'), p.load, p.load, Q.load); chip(w('speed'), p.speed, p.speed, Q.speed); chip('Dash', { boost: L('Slide', 'Boost'), jump: L('Hop', 'Jump'), ram: L('Barge', 'Ram') }[p.dash.type]); }
    if (p.kind === 'weapon') {
      const dp = weaponDps(p), dq = q ? weaponDps(q) : undefined;
      chip(L('Per second', 'DPS'), Math.round(dp), dp, dq);
      chip(L('Per hit', 'Dmg'), p.dmg + (p.pellets ? '×' + p.pellets : p.burst ? '×' + p.burst : p.wk === 'laser' ? '/s' : ''), p.dmg * (p.pellets || 1) * (p.burst || 1), q ? Q.dmg * (Q.pellets || 1) * (Q.burst || 1) : undefined);
      chip(L('Reach', 'Range'), p.range, p.range, Q.range); chip(w('heat'), p.wk === 'laser' ? p.heat + '/s' : p.wk === 'flame' ? Math.round(p.heat * p.rate) + '/s' : p.heat, heatOf(p), q ? heatOf(Q) : undefined, true);
    }
    if (p.kind === 'back' && p.cd) chip(L('Ready every', 'Cooldown'), p.cd + 's', p.cd, Q.cd, true);
    if (p.weight || Q.weight) chip(w('weight'), p.weight || 0, p.weight || 0, Q.weight || 0, true);
    { const r = roleOf(p); if (r) c.push(`<span class="role">${esc(r[ti])}</span>`); }
    if (p.kind !== 'head' && p.kind !== 'core' && p.mod) c.push(`<span class="tr">${esc(voc(modText(p.mod)))}</span>`);
    if (limbText(p.id)) c.push(`<span class="tr up">${esc(limbText(p.id, Theme.idx))}</span>`);
    if (p.sig && p.mod) c.push(`<span class="tr up">${esc(voc(p.sig))}: ${esc(voc(SIG_DESC[p.sigKey] || ''))} ${esc(voc(modText(p.mod)))}</span>`);
    if (p.traits) c.push(`<span class="tr">${p.traits.map((t) => (TRAITS[t] ? TRAITS[t].n[ti] : t)).join(' · ')}</span>`);
    if (p.forms) { const t = tierOf(p.id); c.push(`<span class="tr">${esc(p.forms[t] || '')} ${'★'.repeat(t)}${'☆'.repeat(3 - t)}</span>`); if (eq && t < 3) c.push(`<span class="tr up">${ti ? 'CLICK TO UPGRADE' : 'Click to grow'} · ${tierCost(p, t)}</span>`); }
    if (p.power || Q.power) chip(w('power'), p.power || 0, p.power || 0, Q.power || 0, true);
    return `<button class="part ${eq ? 'eq' : ''}" data-a="part" data-v="${p.id}">${thImg(p.id, s.paint, 'th')}
      <span class="nm">${esc(p.name[ti])}</span>${status}
      <span class="ds">${esc(p.desc[ti])}</span><span class="chips">${c.join('')}</span></button>`;
  }

  _renderSheet(previewId) {
    const sheet = this.screen.querySelector('#sheet');
    if (!sheet) return;
    const s = this.app.save, ti = Theme.idx, slot = this.hubState.slot;
    const partSlot = slot !== 'paint' && slot !== 'pilot' && slot !== 'ext';
    const base = sheetStats(s.loadout, s.pilot, s.exts);
    const cur = previewId && partSlot ? sheetStats({ ...s.loadout, [slot]: previewId }, s.pilot, s.exts) : base;
    const pilot = PILOTS[s.pilot];
    const row = (label, key, max, fmt = (v) => Math.round(v), lowerBetter = false) => {
      const a = base[key], b = cur[key];
      let d = '';
      if (Math.abs(b - a) > 1e-6) { const up = (b > a) !== lowerBetter; d = ` <span class="${up ? 'up' : 'dn'}">${b > a ? '▲' : '▼'}</span>`; }
      return `<div class="row"><span class="k">${label}</span><div class="meter"><i class="ghost" style="width:${clamp((Math.max(a, b) / max) * 100, 0, 100)}%"></i><i style="width:${clamp((Math.min(a, b) / max) * 100, 0, 100)}%"></i></div><span class="v">${fmt(b)}${d}</span></div>`;
    };
    const cap = (label, used, max) => `<div class="row"><span class="k">${label}</span><div class="meter ${used > max ? 'over' : ''}"><i style="width:${clamp((used / max) * 100, 0, 100)}%"></i></div><span class="v ${used > max ? 'dn' : ''}" style="${used > max ? 'color:var(--bad)' : ''}">${used}/${max}</span></div>`;
    const warn = [];
    if (cur.overweight) warn.push(ti ? 'OVERWEIGHT — legs cannot carry this load.' : 'Too heavy! Those legs cannot carry all that.');
    if (cur.overpower) warn.push(ti ? 'POWER DEFICIT — core output exceeded.' : 'Too hungry! The body cannot feed all that.');
    sheet.innerHTML = `<h3 class="h">${esc(w('frame'))}${previewId && previewId !== s.loadout[slot] ? ' <span style="color:var(--gold);font-size:0.7em">preview</span>' : ''}</h3>
      ${row(w('armor'), 'armor', 2100)}
      ${row(w('speed'), 'speed', 14, (v) => v.toFixed(1))}
      ${row(w('energy'), 'energy', 180)}
      ${row(L('Refill', 'Regen'), 'regen', 60, (v) => v.toFixed(0) + '/s')}
      ${row(L('Cool-down', 'Cooling'), 'cooling', 34, (v) => v.toFixed(0) + '/s')}
      ${row(L('Spice cap', 'Heat cap'), 'heatCap', 220)}
      ${row(L('Left /s', 'L DPS'), 'dpsL', 420)}
      ${row(L('Right /s', 'R DPS'), 'dpsR', 420)}
      ${row(L('Reach', 'Range'), 'reach', 70, (v) => v.toFixed(0) + ' m')}
      ${row(L('Scatter', 'Spread'), 'spread', 1.4, (v) => '×' + v.toFixed(2), true)}
      ${row(L('Sharp hits', 'Crit'), 'crit', 0.4, (v) => Math.round(v * 100) + '% ×' + (cur.critMul || 2))}
      ${row(w('radar'), 'radar', 90)}
      ${row(w('scrap'), 'scrapMul', 2, (v) => '×' + v.toFixed(2))}
      ${cur.backCdMul !== 1 || base.backCdMul !== 1 ? row(L('Pack wait', 'Back CD'), 'backCdMul', 1.2, (v) => '×' + v.toFixed(2), true) : ''}
      <div style="height:8px"></div>
      ${cap(w('weight'), cur.weight, cur.load)}
      ${cap(w('power'), cur.power, cur.powerOut)}
      <div class="row"><span class="k">Dash</span><span style="font-weight:700">${{ boost: L('Belly slide', 'Boost dash'), jump: L('Big hop (dodges)', 'Jump (evades fire)'), ram: L('Shoulder barge', 'Armoured ram') }[cur.dash.type]} · ${Math.round(cur.dash.cost)} ${esc(w('energy')).toLowerCase()}</span><span class="v">${cur.dash.cd.toFixed(1)}s</span></div>
      <div class="row" style="grid-template-columns:92px 1fr"><span class="k">${ti ? 'Pilot' : 'Driver'}</span><span style="font-weight:700">${esc(pilot.name[ti])} · <span style="color:var(--accent)">${esc(pilot.special[ti])}</span></span></div>
      <div class="row" style="grid-template-columns:92px 1fr;align-items:start"><span class="k">${ti ? 'Ext.' : 'Extras'}</span><span style="font-weight:700;line-height:1.35">${s.exts.length ? s.exts.map((id) => esc(EXTS[id].name[ti])).join('<br>') : '—'}</span></div>
      ${(() => { const sg = Object.entries(cur.sigs || {}); if (!sg.length) return ''; const P = cur.parts; return `<div class="row" style="grid-template-columns:92px 1fr;align-items:start"><span class="k">${L('Talents', 'Abilities')}</span><span style="line-height:1.3">${sg.map(([k, n]) => { const src = [P.head, P.core].find((x) => x.sigKey === k); return `<b style="color:var(--accent)">${esc(voc(src ? src.sig : k))}${n > 1 ? ' ×2' : ''}</b><br><span style="font-size:12.5px;color:var(--ink2)">${esc(voc(SIG_DESC[k] || ''))}</span>`; }).join('<br>')}</span></div>`; })()}
      ${(() => { const ls = [cur.parts.arms, cur.parts.legs].filter((x) => x && limbSig(x.id)); if (!ls.length) return ''; return `<div class="row" style="grid-template-columns:92px 1fr;align-items:start"><span class="k">${L('Limbs', 'Limb sys')}</span><span style="line-height:1.3">${ls.map((x) => { const s = limbSig(x.id); return `<b style="color:var(--accent)">${esc(s.n)}</b> <span style="font-size:12px;color:var(--ink2)">(${esc(x.name[ti])})</span><br><span style="font-size:12.5px;color:var(--ink2)">${esc(voc(s.d[ti]))}</span>`; }).join('<br>')}</span></div>`; })()}
      ${(() => { const wm = [['ml', L('Left', 'L')], ['mr', L('Right', 'R')]].filter(([k]) => cur.parts[k] && cur.parts[k].wm); return wm.length ? `<div class="row" style="grid-template-columns:92px 1fr"><span class="k">${L('Seasoning', 'Wpn mods')}</span><span style="font-weight:700">${wm.map(([k, n]) => n + ': ' + esc(cur.parts[k].name[ti])).join(' · ')}</span></div>` : ''; })()}
      ${(() => { const st = cur, on = st.sets.filter((x) => x.n >= 2 && TRAITS[x.t]); return `<div class="row" style="grid-template-columns:92px 1fr;align-items:start"><span class="k">${ti ? 'Sets' : 'Flavours'}</span><span style="font-weight:700;line-height:1.35">${on.length ? on.map((x) => `<span style="${x.k ? 'color:var(--accent)' : 'opacity:.6'}">${TRAITS[x.t].n[ti]} ${x.n}${x.k ? ' (' + esc(voc(TRAITS[x.t].t[x.k - 1])) + ')' : '/4'}</span>`).join(' · ') : '–'}${st.kit ? ' · <span style="color:var(--gold)">' + (ti ? 'FULL KIT +5% hull' : 'Matching set! +5% health') + '</span>' : ''}</span></div>`; })()}
      ${warn.map((x) => `<div class="warnbox">${x}</div>`).join('')}
      ${previewId ? '' : `<div class="tabsay"><b>${ti ? 'T.A.B.S.' : 'Tabs'}</b> ${esc(this._tabsLine(base))}</div>`}`;
  }

  // Tabs has an opinion about your last outing and about what you are wearing.
  _tabsLine(S) {
    const s = this.app.save, ti = Theme.idx, P = S.parts, last = s.last, T = (c, h) => (ti ? h : c);
    const mName = (id) => { const m = MISSIONS.find((q) => q.id === id); return m ? tx(m.name).split(' // ')[1] || tx(m.name) : ''; };
    if (S.overweight) return T('You have packed more than those legs can carry. Something has to stay home.', 'Load exceeds chassis rating. Remove mass or fit heavier legs.');
    if (S.overpower) return T('That body cannot feed all those gadgets. A hungrier body, or fewer gadgets.', 'Power draw exceeds core output. Fit a larger core or shed systems.');
    if (last && !last.win && last.fails >= 2) return T(`${mName(last.id)} again? Try a pack on your back, or something that reaches further. I will keep the kettle on.`, `${last.fails} failed sorties on ${mName(last.id)}. Recommend a loadout change: range, armour or a back unit.`);
    if (last && !last.win) return T('Everyone drops a tray now and then. You kept half the tips, and I pulled you out before it could seat you. Try again.', 'Frame lost. Pilot extracted. Half salvage retained. Redeploy when ready.');
    if (s.finished && !this._saidDone) { this._saidDone = true; return T('Everyone is awake and somebody is setting a real table. Cook whatever you like now.', 'Chorus severed. All pilots accounted for. The manifest remains open for training sorties.'); }
    const lines = [];
    if (last && last.win && last.hp >= 0.92) lines.push(T('Not a scratch on you last time. I counted. Twice.', 'Last sortie: no significant hull loss. Noted.'));
    else if (last && last.win && last.par) lines.push(T('Served hot and ahead of time. The regulars noticed.', 'Last sortie: under par time.'));
    else if (last && last.win && last.hp < 0.3) lines.push(T('You came back looking like a dropped trifle. Maybe something sturdier?', 'Last sortie: hull below 30% at extraction. Consider more armour.'));
    if (S.kit) lines.push(T('Head and body from the same animal. It suits you, and it is worth a little extra health.', 'Matched head and core. Full-kit bonus active.'));
    if (P.bl.bk === 'none' && P.br.bk === 'none' && s.missions.m1?.cleared) lines.push(T('Your back is bare. Packs go there. Two of them, if you are greedy.', 'Both back mounts empty. Fit a back unit.'));
    if (s.exts.length < extSlots(s.loadout) && s.owned.some((id) => EXTS[id] && !s.exts.includes(id))) lines.push(T('There is an empty pocket on that frame and an extra sitting in the pantry.', 'Open extension socket and unused extension in stock.'));
    const melee = P.wl.wk === 'blade' || P.wr.wk === 'blade';
    if (melee && S.speed < 9) lines.push(T('Close-up utensils on slow feet? You will get there eventually.', 'Melee weapon on a slow chassis. Closing speed insufficient.'));
    if (S.weight / S.load > 0.93) lines.push(T('You are packed right to the brim. One more sprinkle and the legs give out.', 'Load above 93%. Mobility penalty near maximum.'));
    if (S.cooling < 17 && S.dpsL + S.dpsR > 260) lines.push(T('Spicy utensils, small fan. You will be pressing the cool-off key a lot.', 'High heat output, low cooling. Expect frequent venting.'));
    const up = [P.head, P.core].find((p) => p.forms && tierOf(p.id) < 3 && s.scrap >= tierCost(p, tierOf(p.id)));
    if (up) lines.push(T(`Your ${up.name[0]} is ready to grow. Click it again.`, `${up.name[1]}: tier upgrade affordable.`));
    if (!lines.length) { const n = MISSIONS.filter((q) => s.missions[q.id]?.cleared).length; lines.push(n < 5 && !ti ? ['A tidy frame. Shall we see what is on the order sheet?', 'Nothing to fix. I checked. I always check.', 'You are humming. You only hum when the frame fits.'][n % 3] : T('Looks good to me. Orders are waiting.', 'Configuration nominal.')); }
    return lines[(s.totals ? s.totals.sorties : 0) % lines.length];
  }

  // Before the break, a word on the screen slips into the other layer for a moment.
  leak(prog = 1) {
    if (Theme.idx || this.dlg) return;
    const els = [...this.screen.querySelectorAll('.part .nm, .slot, .grp, .tab, .brand, .scrap small, .mission .nm, .sheet h3, .row .k')];
    if (!els.length) return;
    const n = 1 + (prog >= 4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const e = els[(Math.random() * els.length) | 0]; if (e.dataset.leak) continue;
      const card = e.closest('[data-a="part"]'), mis = e.closest('[data-a="mission"]');
      const pm = card && PARTS[card.dataset.v], mm = mis && MISSIONS.find((q) => q.id === mis.dataset.v);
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
        <div class="hint">click / space ▸</div>
      </div></div>`);
    this.overlayEl.append(node);
    this.dlg = { sc, i: -1, n: 0, acc: 0, node, onDone, cv: node.querySelector('canvas'), who: node.querySelector('.who'), txt: node.querySelector('.txt') };
    this._nextBeat();
  }
  _nextBeat() {
    const d = this.dlg;
    d.i++;
    if (d.i >= d.sc.beats.length) { this._endDialogue(); return; }
    const b = d.sc.beats[d.i];
    d.n = 0; d.acc = 0; d.beat = b;
    d.who.textContent = b.s;
    d.who.className = 'who' + (b.s === 'You' ? ' you' : '');
    d.txt.className = 'txt' + (b.s === 'SYSTEM' ? ' glitch' : '');
    d.txt.textContent = '';
    if (b.s === 'SYSTEM' || b.m === 'glitch') this.app.audio.play('glitch', { vol: 0.4 });
    else if (b.s === 'Tabs' && !Theme.idx) this.app.audio.play('tabs', { mood: b.m, vol: 0.8 });
  }
  _advance() {
    const d = this.dlg;
    if (!d) return;
    if (d.n < d.beat.t.length) { d.n = d.beat.t.length; d.txt.textContent = d.beat.t; }
    else { this.app.audio.play('click', { pitch: 1.3 }); this._nextBeat(); }
  }
  _endDialogue() {
    const d = this.dlg;
    if (!d) return;
    this.dlg = null;
    d.node.remove();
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
        <div class="panel wslot small" id="h-dash"><div class="key"><span>${esc(K.dash)}</span><span class="cdn"></span></div><div class="nm">${{ boost: 'Dash', jump: 'Jump', ram: 'Ram' }[p.stats.dash.type]}</div><div class="meter"><i></i></div></div>
        <div class="panel wslot" id="h-spec"><div class="key"><span>${esc(K.special)}</span><span class="cdn">${ti ? 'Pilot' : 'Driver'}</span></div><div class="nm">${esc(p.pilot.special[ti])}</div><div class="meter"><i></i></div></div>
        ${[0, 1].map((i) => (p.backs[i].bk !== 'none' ? `<div class="panel wslot" id="h-back${i}">${thImg(p.backs[i].id, this.app.save.paint, 'wi')}<div class="key"><span>${esc(p.backs[1 - i].bk === 'none' ? K.packL : i ? K.packR : K.packL)}</span><span class="bn"></span></div><div class="nm">${esc(p.backs[i].name[ti])}</div><div class="meter"><i></i></div></div>` : '')).join('')}
        <div class="panel wslot" id="h-wr">${thImg(parts.wr.id, this.app.save.paint, 'wi')}<div class="key"><span>RMB</span><span>${ti ? 'R' : 'Right'}</span></div><div class="nm">${esc(parts.wr.name[ti])}</div><div class="meter"><i></i></div></div>
      </div>
      <div class="panel help" id="h-help"><b>${esc(K.up + K.left + K.down + K.right)}</b> move · <b>Mouse</b> aim<br><b>LMB / RMB</b> ${L('utensils', 'weapons')} · <b>${esc(K.dash)}</b> dash<br><b>${esc(K.special)}</b> ${L('driver', 'pilot')} special · <b>${esc(K.packL)}</b> / <b>${esc(K.packR)}</b> ${L('packs', 'back units')}<br><b>${esc(K.vent)}</b> ${L('cool off', 'vent heat')} · <b>Esc</b> pause</div>`;
    const q = (id) => this.hudEl.querySelector(id);
    this.h = {
      goal: q('#h-goal'), timer: q('#h-timer'), prog: q('#h-prog'), boss: q('#h-boss'), map: q('#h-map').getContext('2d'), scrap: q('#h-scrap'),
      buffs: q('#h-buffs'), tut: q('#h-tut'), arrows: [...this.hudEl.querySelectorAll('.tarrow')], spec: q('#h-spec'), hp: q('#h-hp'), en: q('#h-en'), ht: q('#h-ht'), wl: q('#h-wl'), wr: q('#h-wr'), dash: q('#h-dash'), back: [q('#h-back0'), q('#h-back1')], help: q('#h-help'),
    };
    this.helpT = this.app.save.missions.m1?.cleared ? 6 : 9;
    this.mapT = 0; this.buffT = 0; this.buffKey = ''; this._ha = {};
    this.tut = { id: null, hold: 0, moved: 0, lx: p.x, lz: p.z, doneT: 0, wait: 2.5 };
    this.app.save.tut = this.app.save.tut || {};
  }
  hideHud() {
    document.body.classList.remove('battle');
    this.cursor.classList.add('hidden');
    this.hudEl.classList.add('hidden');
    this.hudEl.innerHTML = '';
    this.bannerEl.innerHTML = '';
    for (const f of this.ftPool) { f.life = 0; f.d.classList.add('hidden'); }
    this.h = null;
  }
  updateHud(game, dt) {
    if (this.app.px.inspect !== 1) this.app.px.inspect = 1; // the inspection zoom belongs to the hangar
    const h = this.h;
    if (!h) return;
    const p = game.player, O = game.obj, ti = Theme.idx;
    const bar = (node, frac, text) => { node.querySelector('i').style.width = clamp(frac * 100, 0, 100) + '%'; if (text !== undefined) node.querySelector('.n').textContent = text; };
    bar(h.hp, p.hp / p.maxHp, Math.ceil(p.hp) + (p.barrier > 0.5 ? ' +' + Math.ceil(p.barrier) : ''));
    const sr = p.specCd <= 0 ? 1 : 1 - clamp(p.specCd / p.pilot.cd, 0, 1);
    h.spec.querySelector('i').style.width = sr * 100 + '%'; h.spec.classList.toggle('ready', sr >= 1);
    h.spec.querySelector('.cdn').textContent = p.specCd > 0 ? Math.ceil(p.specCd) + 's' : (ti ? 'Pilot' : 'Driver');
    h.dash.querySelector('.cdn').textContent = p.dashCd > 0.35 ? p.dashCd.toFixed(1) + 's' : '';
    h.hp.classList.toggle('low', p.hp / p.maxHp < 0.25);
    bar(h.en, p.energy / p.maxEnergy, Math.floor(p.energy));
    bar(h.ht, p.heat / p.heatCap, p.overheated ? w('overheat') : p.ventT > 0 ? w('venting') : Math.floor((p.heat / p.heatCap) * 100) + '%');
    h.ht.classList.toggle('over', p.overheated);
    const ws = (node, g) => { const r = g.ready; node.querySelector('i').style.width = clamp(r, 0, 1) * 100 + '%'; node.classList.toggle('ready', r >= 1); };
    ws(h.wl, p.guns[0]); ws(h.wr, p.guns[1]);
    const dr = p.dashCd <= 0 ? 1 : 1 - clamp(p.dashCd / (p.stats.dash.cd + p.stats.dash.time), 0, 1);
    h.dash.querySelector('i').style.width = dr * 100 + '%';
    h.dash.classList.toggle('ready', dr >= 1 && p.energy >= p.stats.dash.cost);
    for (let i = 0; i < 2; i++) {
      const el = h.back[i]; if (!el) continue;
      const b = p.backs[i]; let r = 1;
      if (b.bk === 'shield') r = p.shieldBreak > 0 ? 0 : p.energy / p.maxEnergy;
      else if (b.cd) r = p.backCds[i] <= 0 ? 1 : 1 - clamp(p.backCds[i] / b.cd, 0, 1);
      el.querySelector('i').style.width = r * 100 + '%'; el.classList.toggle('ready', r >= 1);
      const cdLeft = b.cd && b.bk !== 'shield' && p.backCds[i] > 0 ? Math.ceil(p.backCds[i]) + 's' : '';
      el.querySelector('.bn').textContent = (b.bk === 'repair' ? '×' + p.chargesArr[i] + ' ' : '') + (cdLeft || (['drone', 'boost', 'armor', 'cool', 'scale', 'income'].includes(b.bk) ? 'auto' : b.bk === 'repair' ? '' : r >= 1 ? L('ready', 'RDY') : ''));
    }
    h.goal.textContent = O.text + (O.sub ? '  ' + O.sub : '');
    { const st = (game.content && game.content.sideText) || ''; if (!h.side && h.goal.parentNode) { h.side = document.createElement('div'); h.side.className = 'sidegoal'; h.side.style.cssText = 'font-size:11px;opacity:.85;margin-top:3px;white-space:normal;max-width:520px'; h.goal.parentNode.appendChild(h.side); } if (h.side && h.side._t !== st) { h.side._t = st; h.side.textContent = st; h.side.style.display = st ? '' : 'none'; } }
    if (O.timer !== null) { h.timer.classList.remove('hidden'); h.timer.textContent = fmtTime(Math.ceil(O.timer)); }
    if (O.progress !== null) { h.prog.classList.remove('hidden'); h.prog.querySelector('i').style.width = clamp(O.progress, 0, 1) * 100 + '%'; }
    const boss = game.dyingBoss || (game.boss && game.boss.alive ? game.boss : game.convoy && game.convoy.alive ? game.convoy : null);
    h.boss.classList.toggle('hidden', !boss);
    if (boss) { h.boss.querySelector('.nm').textContent = tx(boss.name); const i = h.boss.querySelector('i'); i.style.width = clamp(boss.hp / boss.maxHp, 0, 1) * 100 + '%'; i.style.background = boss.team === 0 ? 'var(--good)' : ''; }
    h.scrap.querySelector('span').textContent = Math.round(game.stats.scrap) + (p.combo > 0 ? '  ×' + p.combo : '');
    { // the HUD reacts: bars jolt when you are hit, slots flare when they come ready, numbers pop when they jump
      const A = this._ha || (this._ha = {}), f = p.hp / p.maxHp, gh = h.hp.querySelector('.gh');
      if (gh) gh.style.width = clamp(f * 100, 0, 100) + '%';
      { const vt = h.hp.closest('.vitals'); if (vt) vt.classList.toggle('tired', f < 0.3); }
      if (A.hp !== undefined && f < A.hp - 0.004) { const v = h.hp.closest('.vitals'); this._kick(v, A.hp - f > 0.07 ? 'hitbig' : 'hit'); this._kick(h.hp.querySelector('.n'), 'pop'); }
      A.hp = f;
      h.en.classList.toggle('low', p.energy / p.maxEnergy < 0.18); h.ht.classList.toggle('hot', !p.overheated && p.heat / p.heatCap > 0.8);
      const slots = [['spec', h.spec], ['dash', h.dash], ['b0', h.back[0]], ['b1', h.back[1]]];
      for (const [k, n] of slots) { if (!n) continue; const r = n.classList.contains('ready'); if (r && A[k] === false) this._kick(n, 'flare'); A[k] = r; }
      if (boss) { const bf = boss.hp / boss.maxHp, bg = h.boss.querySelector('.gh'); if (bg) bg.style.width = clamp(bf * 100, 0, 100) + '%'; if (A.boss !== undefined && A.bossId === boss && bf < A.boss - 0.012) this._kick(h.boss, 'hit'); A.boss = bf; A.bossId = boss; }
      const sc = Math.round(game.stats.scrap); if (A.sc !== undefined && sc > A.sc) this._kick(h.scrap, 'pulse'); A.sc = sc;
      if (A.goal !== undefined && A.goal !== O.text) this._kick(h.goal, 'pop'); A.goal = O.text;
    }
    this.helpT -= dt;
    if (this.helpT <= 0) h.help.style.opacity = 0;
    this._hudBuffs(p, dt); this._hudArrows(game); this._hudGoal(game); this._hudTutorial(game, dt);
    this.mapT -= dt;
    if (this.mapT <= 0) { this.mapT = 0.06; this._drawMap(game); }
  }
  // Timers for whatever is active on the frame right now, good or bad.
  _hudBuffs(p, dt) {
    this.buffT -= dt; if (this.buffT > 0) return; this.buffT = 0.1;
    const B = [], add = (t, cozy, war, bad, extra) => { if (t > 0.05) B.push([L(cozy, war) + (extra || ''), t, bad]); };
    add(Math.max(p.shellT || 0, p.invulnT || 0), 'Safe', 'IMMUNE');
    add(p.immuneT || 0, 'Fresh', 'HAZARD IMMUNE');
    if ((p.barrier || 0) > 0.5) add(p.jellyT || 0, 'Wrapped', 'BARRIER', false, ' ' + Math.ceil(p.barrier));
    add(p.overT || 0, 'Sugar rush', 'OVERCHARGE'); add(p.coldT || 0, 'Chilled', 'COLD FLUSH'); add(p.crackT || 0, 'Sharp', 'ALL CRIT');
    add(p.thornsT || 0, 'Prickly', 'RETALIATE'); add(p.tauntT || 0, 'Look at me', 'TAUNT'); add(Math.max(p.regrowT || 0, p.healT || 0), 'Mending', 'REPAIRING');
    add(p.afterDashT || 0, 'First bite +35%', 'DASH STRIKE +35%'); if ((p.combo || 0) > 0) add(p.comboT || 0, 'On a roll', 'CHAIN', false, ' ×' + p.combo);
    add(p.slowT || 0, 'Sticky!', 'SLOWED', true);
    if (p.sg && p.sg.row_shield && p.rowT > 0 && p.rowT < 6) B.push([L('Wrap in', 'BARRIER IN'), p.rowT, false, true]);
    const key = B.map((b) => b[0]).join('|');
    if (key !== this.buffKey) { this.buffKey = key; this.h.buffs.innerHTML = B.map((b) => `<span class="buff ${b[2] ? 'bad' : ''} ${b[3] ? 'soon' : ''}">${esc(b[0])} <b></b></span>`).join(''); }
    const els = this.h.buffs.children;
    for (let i = 0; i < B.length && i < els.length; i++) els[i].lastElementChild.textContent = B[i][1] < 10 ? B[i][1].toFixed(1) : Math.ceil(B[i][1]);
  }
  // Arrows at the screen edge for hostiles you cannot see: the boss first, then whoever is closest.
  _hudArrows(game) {
    const A = this.h.arrows, px = this.app.px, p = game.player, W = window.innerWidth, H = window.innerHeight, m = 46;
    const cx = W / 2, cy = H / 2, list = [];
    for (const e of game.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z); if (d > 70 && !e.isBoss) continue;
      _v.set(e.x, 1.5, e.z); px.worldToScreen(_v, _s);
      if (_s.x > 8 && _s.x < W - 8 && _s.y > 8 && _s.y < H - 8) continue;
      list.push({ x: _s.x, y: _s.y, d: e.isBoss ? -1 : d, boss: !!e.isBoss, near: d < 26 });
    }
    list.sort((a, b) => a.d - b.d);
    for (let i = 0; i < A.length; i++) {
      const a = A[i], t = list[i];
      if (!t) { if (!a.classList.contains('hidden')) a.classList.add('hidden'); continue; }
      const dx = t.x - cx, dy = t.y - cy, k = Math.min((cx - m) / Math.max(1, Math.abs(dx)), (cy - m) / Math.max(1, Math.abs(dy)));
      a.className = 'tarrow' + (t.boss ? ' boss' : t.near ? ' near' : '');
      a.style.transform = `translate(${Math.round(cx + dx * k)}px, ${Math.round(cy + dy * k)}px) translate(-50%, -50%) rotate(${Math.atan2(dy, dx)}rad)`;
    }
  }
  // First steps, one at a time: a prompt appears when the thing can be done and clears when the player does it.
  _hudTutorial(game, dt) {
    const T = this.tut, p = game.player, inp = this.app.input, save = this.app.save, K = this.keys(), node = this.h.tut;
    T.moved += Math.hypot(p.x - T.lx, p.z - T.lz); T.lx = p.x; T.lz = p.z;
    if (T.doneT > 0) { T.doneT -= dt; if (T.doneT <= 0) { node.classList.add('hidden'); T.id = null; T.wait = 1.2; } return; }
    if (game.state !== 'play') { node.classList.add('hidden'); return; }
    const packs = p.backs.filter((b) => b.bk !== 'none' && b.cd).length, usable = (i) => p.backs[i].bk !== 'none' && p.backs[i].cd && p.backCds[i] <= 0;
    const one = packs === 1 ? (p.backs[0].bk !== 'none' ? 0 : 1) : 0;
    const steps = [
      ['move', () => true, () => T.moved > 5, [K.up + K.left + K.down + K.right, ['Walk about. The mouse points your mitts.', 'MOVE. THE MOUSE AIMS.']]],
      ['fire', () => true, () => { if (inp.mb[0] || inp.mb[2]) T.hold += dt; return T.hold > 0.5; }, ['LMB / RMB', ['Left click serves the left utensil, right click the right.', 'LEFT AND RIGHT MOUSE FIRE THE LEFT AND RIGHT WEAPONS.']]],
      ['dash', () => p.energy >= p.stats.dash.cost, () => { if (p.dashT > 0) T.hold += dt; return T.hold > 0.25; }, [K.dash, ['Hold it to hustle, and steer while you slide. It dodges trouble.', 'HOLD TO DASH. STEER WHILE BOOSTING. IT COSTS ENERGY.']]],
      ['vent', () => p.heat / p.heatCap > 0.45 && !p.overheated, () => p.ventT > 0, [K.vent, ['Getting spicy! Cool off before you boil over.', 'HEAT RISING. VENT BEFORE YOU OVERHEAT.']]],
      ['special', () => p.specCd <= 0 && game.enemies.some((e) => e.alive), () => p.specCd > 0, [K.special, [`Your driver's trick: ${p.pilot.special[0]}. ${p.pilot.desc[0]}`, `PILOT SPECIAL: ${p.pilot.special[1]}. ${p.pilot.desc[1]}`]]],
      ['packL', () => (packs === 1 ? usable(one) : usable(0)), () => p.backCds[packs === 1 ? one : 0] > 0, [K.packL, [`The pack on your back: ${p.backs[packs === 1 ? one : 0].name[0]}.`, `BACK UNIT: ${p.backs[packs === 1 ? one : 0].name[1]}.`]]],
      ['packR', () => packs === 2 && usable(1), () => p.backCds[1] > 0, [K.packR, [`And the other one: ${p.backs[1].name[0]}.`, `SECOND BACK UNIT: ${p.backs[1].name[1]}.`]]],
    ];
    if (T.id) {
      const st = steps.find((x) => x[0] === T.id);
      if (st && st[2]()) { save.tut[T.id] = true; this.app.saveNow(); node.classList.add('done'); T.doneT = 0.7; this.app.audio.play('beep', { pitch: 1.6 }); }
      return;
    }
    T.wait -= dt; if (T.wait > 0) return;
    const next = steps.find((x) => !save.tut[x[0]] && x[1]());
    if (!next) return;
    T.id = next[0]; T.hold = 0; T.moved = 0;
    node.className = 'panel tut'; node.innerHTML = `<span class="kcap">${esc(next[3][0])}</span><span>${esc(next[3][1][Theme.idx])}</span>`;
    this.helpT = Math.min(this.helpT, 0.5);
  }
  // A small top-down image of the level: where the ground is, tinted by district.
  _bakeMap(W, ti) {
    const half = W.half || 58, sb = (W.shape && W.shape.bounds) || {}, x0 = sb.x0 ?? sb.minX ?? -half, x1 = sb.x1 ?? sb.maxX ?? half, z0 = sb.z0 ?? sb.minZ ?? -half, z1 = sb.z1 ?? sb.maxZ ?? half;
    const cs = Math.max(1.5, Math.max(x1 - x0, z1 - z0) / 110), nx = Math.max(2, Math.ceil((x1 - x0) / cs)), nz = Math.max(2, Math.ceil((z1 - z0) / cs));
    const cv = document.createElement('canvas'); cv.width = nx; cv.height = nz;
    const c2 = cv.getContext('2d'), img = c2.createImageData(nx, nz), D = img.data;
    const tints = ti ? [[20, 44, 34], [22, 38, 52], [44, 30, 46], [48, 40, 24], [24, 46, 46]] : [[236, 222, 190], [214, 232, 214], [244, 214, 204], [216, 226, 240], [244, 232, 176]];
    const ds = W.districts || [], idx = new Map();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * cs, z = z0 + (j + 0.5) * cs, o = (j * nx + i) * 4;
      const inside = W.inside ? W.inside(x, z) : Math.abs(x) < half && Math.abs(z) < half;
      if (!inside) { D[o + 3] = 0; continue; }
      let k = 0; if (W.districtAt) { const d = W.districtAt(x, z); if (d != null) { if (typeof d === 'number') k = d; else { k = ds.indexOf(d); if (k < 0) { if (!idx.has(d.id ?? d.name ?? d)) idx.set(d.id ?? d.name ?? d, idx.size); k = idx.get(d.id ?? d.name ?? d); } } } }
      const t = tints[((k % tints.length) + tints.length) % tints.length], edge = W.inside && !(W.inside(x + cs, z) && W.inside(x - cs, z) && W.inside(x, z + cs) && W.inside(x, z - cs));
      D[o] = edge ? (ti ? 47 : 150) : t[0]; D[o + 1] = edge ? (ti ? 107 : 120) : t[1]; D[o + 2] = edge ? (ti ? 76 : 92) : t[2]; D[o + 3] = 255;
    }
    c2.putImageData(img, 0, 0);
    return { world: W, ti, cv, cs, x0, z0 };
  }
  // A compass at the edge of the screen for the current goal, with the distance; hidden while the goal is in view.
  _hudGoal(game) {
    let el = this._goalEl;
    if (!el || !el.isConnected) { el = this._goalEl = document.createElement('div'); el.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;font:700 11px/1 var(--font, monospace);letter-spacing:.06em;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.7);will-change:transform;display:none'; el.innerHTML = '<i style="display:inline-block;width:0;height:0;border-top:8px solid transparent;border-bottom:8px solid transparent;border-left:15px solid currentColor;vertical-align:middle;margin-right:5px"></i><span></span>'; this.hudEl.appendChild(el); }
    const gl = this._goal, p = game.player;
    if (!gl || !p || game.state !== 'play') { el.style.display = 'none'; return; }
    const W = window.innerWidth, H = window.innerHeight, m = 74, cx = W / 2, cy = H / 2;
    _v.set(gl.x, 1.5, gl.z); this.app.px.worldToScreen(_v, _s);
    if (_s.x > 60 && _s.x < W - 60 && _s.y > 60 && _s.y < H - 60) { el.style.display = 'none'; return; }
    const dx = _s.x - cx, dy = _s.y - cy, k = Math.min((cx - m) / Math.max(1, Math.abs(dx)), (cy - m) / Math.max(1, Math.abs(dy))), ang = Math.atan2(dy, dx);
    el.style.display = 'block'; el.style.color = Theme.idx ? '#2ee6ff' : '#ff5a7a';
    el.firstChild.style.transform = `rotate(${ang}rad)`; el.lastChild.textContent = Math.round(Math.hypot(gl.x - p.x, gl.z - p.z)) + ' m';
    el.style.transform = `translate(${Math.round(cx + dx * k)}px, ${Math.round(cy + dy * k)}px) translate(-50%, -50%)`;
  }
  _drawMap(game) {
    const g = this.h.map, S = 75, c = S / 2, px = this.app.px, p = game.player, ti = Theme.idx;
    const R = p.stats.radar, k = c / R;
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
    const quad = (x, z, hx, hz) => { g.beginPath(); [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].forEach(([ox, oz], i) => { const [qa, qb] = P(x + ox, z + oz); if (i) g.lineTo(qa, qb); else g.moveTo(qa, qb); }); g.closePath(); };
    if (st) {
      for (const B of st.buildings) { quad(B.x, B.z, B.hx, B.hz); g.fillStyle = ti ? '#16261f' : '#d6c4a4'; g.fill(); g.strokeStyle = ti ? '#4a9a70' : '#8a5a3a'; g.lineWidth = 1; g.stroke(); }
      for (const d of W.decks || []) { if (d.dead) continue; quad(d.x, d.z, d.hx, d.hz); g.fillStyle = d.bridge ? (ti ? '#3c5a66' : '#c98a4a') : (ti ? '#2c4438' : '#f0dcae'); g.fill(); for (const r of d.ramps) { quad(r.x, r.z, r.hx, r.hz); g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1; } }
      g.strokeStyle = ti ? '#4affc8' : '#d8442f'; g.lineWidth = 1; g.setLineDash([2, 2]);
      for (const z of st.zips) { const [a0, b0] = P(z.a.x, z.a.z), [a1, b1] = P(z.b.x, z.b.z); g.beginPath(); g.moveTo(a0, b0); g.lineTo(a1, b1); g.stroke(); }
      g.setLineDash([]);
    }
    g.fillStyle = ti ? '#1d3a2c' : '#c9b79a';
    for (const o of W.obstacles) { if (!o.alive || o.h < 1.2) continue; const [oa, ob] = P(o.x, o.z); g.fillRect(oa - 1, ob - 1, 2, 2); }
    { // the current goal: a pulsing marker, pinned to the rim when it is out of radar range
      const gl = st && st.goal ? st.goal() : null; this._goal = gl;
      if (gl) { let [ga, gb] = P(gl.x, gl.z); const dd = Math.hypot(ga - c, gb - c), lim = c - 4; if (dd > lim) { ga = c + ((ga - c) / dd) * lim; gb = c + ((gb - c) / dd) * lim; }
        const pu = 2.5 + Math.sin(performance.now() / 160) * 1; g.strokeStyle = ti ? '#2ee6ff' : '#ff5a7a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ga, gb - pu - 1.5); g.lineTo(ga + pu + 1.5, gb); g.lineTo(ga, gb + pu + 1.5); g.lineTo(ga - pu - 1.5, gb); g.closePath(); g.stroke(); }
    }
    for (const s of game.structures) { if (!s.alive) continue; const [a, b] = P(s.x, s.z); g.fillStyle = s.team === 0 ? '#3ddc84' : '#ffb02e'; g.fillRect(a - 2, b - 2, 5, 5); }
    for (const e of game.enemies) {
      if (!e.alive) continue;
      let [a, b] = P(e.x, e.z);
      const out = a < 1 || b < 1 || a > S - 2 || b > S - 2;
      a = clamp(a, 1, S - 2); b = clamp(b, 1, S - 2);
      g.fillStyle = e.isBoss ? '#ff2e88' : out ? (ti ? '#8a2f25' : '#e8a0b0') : (ti ? '#ff3b2a' : '#e0527a');
      const sz = e.isBoss ? 5 : 2;
      g.fillRect(Math.round(a - sz / 2), Math.round(b - sz / 2), sz, sz);
    }
    g.fillStyle = ti ? '#fff' : '#4a2f2a'; g.fillRect(c - 1.5, c - 1.5, 3, 3);
    const [ax, ay] = P(p.x + Math.sin(p.aim) * R * 0.3, p.z + Math.cos(p.aim) * R * 0.3);
    g.strokeStyle = ti ? '#3ddc84' : '#d8553a'; g.beginPath(); g.moveTo(c, c); g.lineTo(ax, ay); g.stroke();
  }
  pulseScrap() { const n = this.h?.scrap; if (!n) return; n.classList.remove('pulse'); void n.offsetWidth; n.classList.add('pulse'); }

  banner(text, kind = 'info', dur = 2) {
    const b = el(`<div class="panel bn ${kind}">${esc(text)}</div>`);
    if (!Theme.idx && /^Tabs\b/.test(String(text))) this.app.audio.play('tabs', { mood: kind === 'warn' ? 'concerned' : 'warm', vol: 0.6 });
    this.bannerEl.append(b);
    while (this.bannerEl.children.length > 2) this.bannerEl.firstChild.remove();
    setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 320); }, dur * 1000);
  }
  floatText(x, y, z, text, cls = 'dmg') {
    let f = this.ftPool.find((q) => q.life <= 0);
    if (!f) f = this.ftPool[0];
    f.life = f.T = cls === 'crit' ? 0.9 : 0.7; f.x = x; f.y = y; f.z = z;
    f.d.textContent = text; f.d.className = 'ft ' + cls;
  }

  // ---------------- overlays ----------------
  showPause() {
    this.overlayEl.innerHTML = '';
    const st = this.app.save.settings;
    this.overlayEl.append(el(`<div class="overlay"><div class="panel card">
      <h1 class="h">${esc(w('paused'))}</h1><div class="subt">${esc(tx(this.app.battle.mission.goal))}</div>
      ${Theme.idx || this.pauseSettings ? '' : this._noteHtml()}
      ${this.pauseSettings ? `<div class="setwrap" style="margin:0 auto 14px">${this._settingsHtml(false)}</div>` : `<div class="pausekeys">${(() => { const k = this.keys(); return [[k.up + k.left + k.down + k.right, 'Move'], ['LMB / RMB', L('Utensils', 'Weapons')], [k.dash, 'Dash'], [k.special, L('Driver special', 'Pilot special')], [k.packL + ' / ' + k.packR, L('Packs', 'Back units')], [k.vent, L('Cool off', 'Vent heat')]].map(([a, b]) => `<span class="kcap">${esc(a)}</span><span>${esc(b)}</span>`).join(''); })()}</div>`}
      <div class="btns"><button class="btn" data-a="resume">Resume</button><button class="btn alt" data-a="psettings">${this.pauseSettings ? 'Back' : Theme.idx ? 'Calibration' : 'Settings'}</button><button class="btn alt" data-a="retry">${esc(w('retry'))}</button><button class="btn danger" data-a="abort">${Theme.idx ? 'Abort' : 'Go Home'}</button></div>
    </div></div>`));
    document.body.classList.remove('battle'); this.cursor.classList.add('hidden');
  }
  hidePause() { this.overlayEl.innerHTML = ''; this.pauseSettings = false; this.rebind = null; document.body.classList.add('battle'); this.cursor.classList.remove('hidden'); }

  showResult(r, onContinue) {
    this.overlayEl.innerHTML = '';
    this.onContinue = onContinue;
    const ti = Theme.idx;
    const lines = r.lines.map((l) => `<span class="${l.mute ? 'mute' : ''}">${esc(l.k)}</span><span class="a ${l.mute ? 'mute' : ''}">${l.v}</span>`).join('');
    this.overlayEl.append(el(`<div class="overlay"><div class="panel card">
      <h1 class="h ${r.win ? '' : 'bad'}">${esc(r.win ? w('win') : w('lose'))}</h1>
      <div class="subt">${esc(r.sub)}</div>
      ${r.postcard ? `<div class="postcard"><img src="${r.postcard}" alt=""><span>${esc(r.cap || '')}</span></div>` : ''}
      <div class="lines">${lines}<span class="tot">${esc(w('payout'))}</span><span class="a tot">+${r.total.toLocaleString()}</span></div>
      <div class="btns">${r.win ? '' : `<button class="btn" data-a="retry">${esc(w('retry'))}</button>`}<button class="btn ${r.win ? '' : 'alt'}" data-a="continue">${r.win ? 'Continue' : esc(w('hangar'))}</button></div>
    </div></div>`));
    if (!ti && r.win) {
      const says = ['Would queue again.', 'Compliments to the chef!', 'Lively atmosphere. Bring a napkin.', 'Generous portions.', 'Best lunch rush in years.', 'Everyone left full.'][(Math.random() * 6) | 0];
      const sub = this.overlayEl.querySelector('.subt'), card = this.overlayEl.querySelector('.card'), S = r.stats || {};
      // a thank-you card: notes from the stallholders and from the ones you woke, and a tip jar that fills with the payout
      const notes = [[says, 'a stallholder']];
      if (S.kills > 0) notes.push([WOKE_NOTES[(Math.random() * WOKE_NOTES.length) | 0], S.kills === 1 ? 'the one you woke' : 'one of the ' + S.kills + ' you woke']);
      if (S.side && S.side.done) notes.push(['And you did the extra thing. Nobody asked twice.', 're: ' + S.side.name]);
      if (Number.isFinite(S.tidy)) notes.push(S.tidy >= 80 ? ['The stalls barely noticed. Lovely work.', 'the market committee'] : (S.mess || 0) >= 40 ? ['We will be sweeping until Thursday. Still: thank you.', 'the market committee'] : ['A little flour on the floor. It happens.', 'the market committee']);
      if (S.secret) notes.push(['You found the hidden pantry. I had forgotten where I put it.', 'Tabs']);
      const fill = Math.max(8, Math.min(100, Math.round((r.total / 2600) * 100)));
      if (card) card.classList.add('thanks');
      if (sub) sub.insertAdjacentHTML('afterend', `<div class="thankrow"><div class="notes"><div class="stamp">Thank you!</div>${notes.slice(0, 4).map(([t, by], i) => `<div class="tnote" style="--r:${[-1.2, 0.9, -0.5, 1.4][i]}deg"><i>“${esc(t)}”</i><span>— ${esc(by)}</span></div>`).join('')}</div><div class="tipjar"><div class="jar"><div class="fill" style="height:0%"></div><span>+${r.total.toLocaleString()}</span></div><small>tip jar</small></div></div>`);
      const fl = this.overlayEl.querySelector('.tipjar .fill'); if (fl) setTimeout(() => { fl.style.height = fill + '%'; this.app.audio.play('coin'); setTimeout(() => this.app.audio.play('coin'), 180); setTimeout(() => this.app.audio.play('coin'), 360); }, 350);
      // now and then the ledger shows the wrong word for a moment
      const first = this.overlayEl.querySelector('.lines span');
      if (first && Math.random() < 0.4) { const keep = first.textContent; first.textContent = 'Sleepers woken'; first.style.color = '#a01818'; setTimeout(() => { first.textContent = keep; first.style.color = ''; }, 360); }
    }
  }

  // The ending card: what the whole run added up to, in the words the war layer hid.
  showEpilogue(save, onDone) {
    this.overlayEl.innerHTML = '';
    this.onContinue = onDone;
    const t = save.totals || { kills: 0, time: 0, sorties: 0, earned: 0 };
    const owned = save.owned.filter((id) => PARTS[id] && PARTS[id].price > 0).length;
    const lines = [['Pilots who woke up', t.kills.toLocaleString()], ['Sorties flown', t.sorties], ['Time at the controls', fmtTime(t.time)], ['Parts in the pantry', owned], ['Hatchlings carried out', 'forty-one, counted']];
    const n = el(`<div class="overlay epi"><div class="panel card">
      <h1 class="h">The Table Remains</h1>
      <div class="subt">The Chorus is severed. The Long Table is closed. Everyone is awake.</div>
      <p class="epitxt">Every frame you broke had a sleeper inside, and every one of them got up afterwards. Most are glad. Some chose the dream and are still angry, and they will be asked again in the morning, awake. Tabs is making toast for seven hundred and fifty-three.</p>
      <div class="lines">${lines.map(([k, v]) => `<span>${esc(k)}</span><span class="a">${esc(v)}</span>`).join('')}</div>
      <p class="epitxt mute">The order sheet stays open. Both layers are yours to visit now: use the layer button in the kitchen, or F9.</p>
      <div class="btns"><button class="btn" data-a="continue">Set the table</button></div>
    </div></div>`);
    this.overlayEl.append(n);
  }

  reveal(onDone) {
    this.overlayEl.innerHTML = '';
    const n = el(`<div id="reveal"><div class="big">DREAM FAILURE</div><div class="sm">LONG TABLE BROADCAST LOST // WAR LAYER EXPOSED</div></div>`);
    this.overlayEl.append(n);
    setTimeout(() => { n.remove(); onDone(); }, 3600);
  }

  // ---------------- per frame ----------------
  update(dt) {
    this.t += dt;
    const d = this.dlg;
    if (d) {
      const b = d.beat;
      if (d.n < b.t.length) {
        d.acc += dt * 52;
        const add = Math.floor(d.acc);
        if (add > 0) {
          d.acc -= add; d.n = Math.min(b.t.length, d.n + add);
          d.txt.textContent = b.t.slice(0, d.n);
          const ch = b.t[d.n - 1];
          if (ch && ch !== ' ') this.app.audio.play('talk', b.s === 'You' ? { f: 300, wave: 'triangle' } : b.s === 'Tabs' ? { f: 640 } : { f: 180, wave: 'sawtooth' });
        }
      }
      drawPortrait(d.cv, b.s, b.m, this.t, this.app.save.paint);
    }
    const px = this.app.px;
    for (const f of this.ftPool) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) { f.d.classList.add('hidden'); continue; }
      const k = 1 - f.life / f.T;
      _v.set(f.x, f.y + k * 1.6, f.z);
      px.worldToScreen(_v, _s);
      f.d.style.transform = `translate(${Math.round(_s.x)}px, ${Math.round(_s.y)}px) translate(-50%, -50%) scale(${k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : 1.2 - Math.min(0.2, (k - 0.15))})`;
      f.d.style.opacity = f.life < 0.2 ? f.life / 0.2 : 1;
    }
  }
}
