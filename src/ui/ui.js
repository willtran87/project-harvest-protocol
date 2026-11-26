import { thumb } from './thumbs.js';
const thImg = (id, paint, cls) => { const u = thumb(id, paint); return u ? `<img class="${cls}" src="${u}" alt="">` : ''; };
// DOM interface: title, hub (hangar/shop + missions), dialogue, HUD, results.
import './style.css';
import * as THREE from 'three';
import { Theme, tx, w } from '../core/theme.js';
import { PARTS, PART_LIST, SLOTS, SLOT_KIND, SLOT_LABEL, PAINTS, computeStats, weaponDps } from '../mech/parts.js';
import { MISSIONS, THREAT_NAMES } from '../data/missions.js';
import { PILOT_LIST, EXT_LIST, PILOTS, EXTS, EXT_SLOTS, applyMods } from '../mech/mods.js';
import { ARENAS } from '../game/arenas.js';
import { ENEMY_DEFS } from '../game/enemies.js';
import { STORY } from '../data/story.js';
import { fmtTime, clamp } from '../core/util.js';

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const _v = new THREE.Vector3(), _s = { x: 0, y: 0 };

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
    this.root.append(this.screen, this.hudEl, this.floats, this.bannerEl, this.overlayEl, this.fadeEl, this.cursor);
    this.ftPool = [];
    for (let i = 0; i < 46; i++) { const d = el('<div class="ft hidden"></div>'); this.floats.append(d); this.ftPool.push({ d, life: 0, x: 0, y: 0, z: 0, T: 1 }); }
    this.dlg = null; this.hubState = { tab: 'hangar', slot: 'wl', mission: null };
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
      case 'settings': this.settingsOpen = !this.settingsOpen; this.showTitle(); break;
      case 'tab': this.hubState.tab = v; this.renderHub(); break;
      case 'slot': this.hubState.slot = v; this.renderHub(); break;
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
    const k = e.target.dataset.set;
    if (!k) return;
    const s = this.app.save.settings;
    s[k] = Number(e.target.value);
    this.app.applySettings();
  }

  clearScreen() { this.screen.innerHTML = ''; this.overlayEl.innerHTML = ''; }
  fade(on) { this.fadeEl.classList.toggle('on', on); }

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
          ${this.settingsOpen ? `<div class="panel settings">
            <label>Sound</label><input type="range" min="0" max="1" step="0.05" value="${st.volume}" data-set="volume">
            <label>Music</label><input type="range" min="0" max="1" step="0.05" value="${st.music}" data-set="music">
            <label>Screen shake</label><input type="range" min="0" max="1.5" step="0.1" value="${st.shake}" data-set="shake">
            <label>Pixel size</label><select data-set="rows"><option value="540" ${st.rows == 540 ? 'selected' : ''}>Fine</option><option value="450" ${st.rows == 450 ? 'selected' : ''}>Standard</option><option value="360" ${st.rows == 360 ? 'selected' : ''}>Chunky</option></select>
          </div>` : ''}
        </div>
        <div class="foot">WASD move · Mouse aim · LMB / RMB weapons · Space dash · F pilot special · Q back unit · R vent · Esc pause</div>
      </div>`));
  }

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
        <button class="btn alt small" data-a="totitle">${ti ? 'Exit' : 'Menu'}</button>
      </div>
    </div>`);
    if (hs.tab === 'hangar') {
      const slotBtns = SLOTS.map((k) => `<button class="slot ${hs.slot === k ? 'on' : ''}" data-a="slot" data-v="${k}">${esc(SLOT_LABEL[k][ti])}</button>`).join('')
        + `<button class="slot ${hs.slot === 'pilot' ? 'on' : ''}" data-a="slot" data-v="pilot">${ti ? 'Pilot' : 'Driver'}</button>`
        + `<button class="slot ${hs.slot === 'ext' ? 'on' : ''}" data-a="slot" data-v="ext">${ti ? 'Extensions' : 'Extras'} ${s.exts.length}/${EXT_SLOTS}</button>`
        + `<button class="slot ${hs.slot === 'paint' ? 'on' : ''}" data-a="slot" data-v="paint">${esc(w('paint'))}</button>`;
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
        body = `<div class="parts"><div class="ds" style="padding:2px 4px 6px;color:var(--ink2);font-size:13.5px">${ti ? `Install up to ${EXT_SLOTS} extensions. They change how the frame plays, not how it looks.` : `Pack up to ${EXT_SLOTS} extras. Click one to put it in or take it out.`}</div>${EXT_LIST.map((p) => {
          const owned = s.owned.includes(p.id), eq = s.exts.includes(p.id);
          const status = eq ? `<span class="st use">${ti ? 'Installed' : 'Packed'}</span>` : owned ? `<span class="st own">${esc(w('owned'))}</span>` : `<span class="st ${s.scrap >= p.price ? 'price' : 'cant'}">${p.price.toLocaleString()}</span>`;
          return `<button class="part ${eq ? 'eq' : ''}" data-a="ext" data-v="${p.id}"><span class="nm">${esc(p.name[ti])}</span>${status}<span class="ds">${esc(p.desc[ti])}</span></button>`;
        }).join('')}</div>`;
      } else {
        const kind = SLOT_KIND[hs.slot];
        const list = PART_LIST.filter((p) => p.kind === kind).sort((a, b) => a.price - b.price);
        body = `<div class="parts">${list.map((p) => this._partCard(p)).join('')}</div>`;
      }
      hub.append(el(`<div class="panel left"><div class="slots">${slotBtns}</div>${body}</div>`));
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
      const kind = { exterminate: ['Clear-out', 'Search and destroy'], demolish: ['Clean-up', 'Demolition'], survive: ['Rush hour', 'Hold out'], defend: ['Table service', 'Escort defence'], hunt: ['Inspection', 'Assassination'], giraffe: ['Special order', 'Boss'], overmind: ['Special order', 'Final boss'] }[m.obj.type];
      hub.append(el(`<div class="panel right detail">
        <h2 class="h">${esc(tx(m.name))}</h2>
        <div class="arena">${esc(tx(A.name))}</div>
        <p class="mood">${esc(tx(A.mood))}</p>
        <p>${esc(tx(m.brief))}</p>
        <div class="kv">
          <span>${esc(w('objective'))}</span><span>${esc(tx(m.goal))}</span>
          <span>Type</span><span>${esc(tx(kind))}${m.obj.time ? ` · ${fmtTime(m.obj.time)}` : ''}</span>
          <span>${ti ? 'Contacts' : 'Guests'}</span><span>${threats}</span>
          <span>${esc(w('payout'))}</span><span style="color:var(--gold)">${rec?.cleared ? Math.round(m.reward * 0.5) + ' (repeat)' : m.reward}</span>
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
    const chip = (k, v) => c.push(`<span>${k} <b>${v}</b></span>`);
    if (p.armor) chip(ti ? 'ARM' : 'HP', p.armor);
    if (p.kind === 'head') { chip('Radar', p.radar); chip('Crit', Math.round(p.crit * 100) + '%'); if (p.spread !== 1) chip('Spread', '×' + p.spread); if (p.lock !== 1) chip('Lock', '×' + p.lock); }
    if (p.kind === 'core') { chip(ti ? 'Output' : 'Appetite', p.powerOut); chip(w('energy'), p.energy); chip('Regen', p.regen); chip('Cooling', p.cooling); }
    if (p.kind === 'arms') { chip('Fire rate', '×' + p.rof); chip('Spread', '×' + p.spread); chip('Melee', '×' + p.melee); }
    if (p.kind === 'legs') { chip('Carry', p.load); chip(w('speed'), p.speed); chip('Dash', { boost: 'Boost', jump: 'Jump', ram: 'Ram' }[p.dash.type]); }
    if (p.kind === 'weapon') {
      chip('DPS', Math.round(weaponDps(p)));
      chip('Dmg', p.dmg + (p.pellets ? '×' + p.pellets : p.burst ? '×' + p.burst : p.wk === 'laser' ? '/s' : ''));
      chip('Range', p.range); chip(w('heat'), p.wk === 'laser' ? p.heat + '/s' : p.wk === 'flame' ? Math.round(p.heat * p.rate) + '/s' : p.heat);
    }
    if (p.kind === 'back' && p.cd) chip('Cooldown', p.cd + 's');
    if (p.weight) chip(w('weight'), p.weight);
    if (p.power) chip(w('power'), p.power);
    return `<button class="part ${eq ? 'eq' : ''}" data-a="part" data-v="${p.id}">${thImg(p.id, s.paint, 'th')}
      <span class="nm">${esc(p.name[ti])}</span>${status}
      <span class="ds">${esc(p.desc[ti])}</span><span class="chips">${c.join('')}</span></button>`;
  }

  _renderSheet(previewId) {
    const sheet = this.screen.querySelector('#sheet');
    if (!sheet) return;
    const s = this.app.save, ti = Theme.idx, slot = this.hubState.slot;
    const partSlot = slot !== 'paint' && slot !== 'pilot' && slot !== 'ext';
    const base = applyMods(computeStats(s.loadout), s.pilot, s.exts);
    const cur = previewId && partSlot ? applyMods(computeStats({ ...s.loadout, [slot]: previewId }), s.pilot, s.exts) : base;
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
      ${row('Regen', 'regen', 48, (v) => v.toFixed(0) + '/s')}
      ${row('Cooling', 'cooling', 24, (v) => v.toFixed(0) + '/s')}
      ${row(ti ? 'L DPS' : 'Left', 'dpsL', 320)}
      ${row(ti ? 'R DPS' : 'Right', 'dpsR', 320)}
      ${row('Spread', 'spread', 1.4, (v) => '×' + v.toFixed(2), true)}
      ${row('Crit', 'crit', 0.25, (v) => Math.round(v * 100) + '%')}
      ${row(w('radar'), 'radar', 64)}
      <div style="height:8px"></div>
      ${cap(w('weight'), cur.weight, cur.load)}
      ${cap(w('power'), cur.power, cur.powerOut)}
      <div class="row"><span class="k">Dash</span><span style="font-weight:700">${{ boost: 'Boost dash', jump: 'Jump (evades fire)', ram: 'Armoured ram' }[cur.dash.type]}</span><span class="v">${cur.dash.cd.toFixed(1)}s</span></div>
      <div class="row" style="grid-template-columns:92px 1fr"><span class="k">${ti ? 'Pilot' : 'Driver'}</span><span style="font-weight:700">${esc(pilot.name[ti])} · <span style="color:var(--accent)">${esc(pilot.special[ti])}</span></span></div>
      <div class="row" style="grid-template-columns:92px 1fr;align-items:start"><span class="k">${ti ? 'Ext.' : 'Extras'}</span><span style="font-weight:700;line-height:1.35">${s.exts.length ? s.exts.map((id) => esc(EXTS[id].name[ti])).join('<br>') : '—'}</span></div>
      ${warn.map((x) => `<div class="warnbox">${x}</div>`).join('')}`;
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
    const ti = Theme.idx, p = game.player, parts = p.stats.parts;
    document.body.classList.add('battle');
    this.cursor.classList.remove('hidden');
    this.hudEl.classList.remove('hidden');
    this.hudEl.innerHTML = `
      <div class="panel obj"><div class="t1">${esc(tx(game.mission.name))}</div><div class="t2" id="h-goal"></div><div class="t3 hidden" id="h-timer"></div><div class="meter hidden" id="h-prog"><i></i></div></div>
      <div class="panel boss hidden" id="h-boss"><div class="nm"></div><div class="meter"><i></i></div></div>
      <div class="tr"><div class="panel map"><canvas width="75" height="75" id="h-map"></canvas></div><div class="panel scrap" id="h-scrap"><i class="coin"></i><span>0</span></div></div>
      <div class="panel vitals">
        <div class="vrow hp" id="h-hp"><span class="k">${esc(w('armor'))}</span><div class="meter"><i></i></div><span class="n"></span></div>
        <div class="vrow en sm" id="h-en"><span class="k">${esc(w('energy'))}</span><div class="meter"><i></i></div><span class="n"></span></div>
        <div class="vrow ht sm" id="h-ht"><span class="k">${esc(w('heat'))}</span><div class="meter"><i></i></div><span class="n"></span></div>
      </div>
      <div class="arms">
        <div class="panel wslot" id="h-wl">${thImg(parts.wl.id, this.app.save.paint, 'wi')}<div class="key"><span>LMB</span><span>${ti ? 'L' : 'Left'}</span></div><div class="nm">${esc(parts.wl.name[ti])}</div><div class="meter"><i></i></div></div>
        <div class="panel wslot small" id="h-dash"><div class="key"><span>Space</span></div><div class="nm">${{ boost: 'Dash', jump: 'Jump', ram: 'Ram' }[p.stats.dash.type]}</div><div class="meter"><i></i></div></div>
        <div class="panel wslot" id="h-spec"><div class="key"><span>F</span><span>${ti ? 'Pilot' : 'Driver'}</span></div><div class="nm">${esc(p.pilot.special[ti])}</div><div class="meter"><i></i></div></div>
        ${parts.back.bk !== 'none' ? `<div class="panel wslot" id="h-back"><div class="key"><span>Q</span><span id="h-backn"></span></div><div class="nm">${esc(parts.back.name[ti])}</div><div class="meter"><i></i></div></div>` : ''}
        <div class="panel wslot" id="h-wr">${thImg(parts.wr.id, this.app.save.paint, 'wi')}<div class="key"><span>RMB</span><span>${ti ? 'R' : 'Right'}</span></div><div class="nm">${esc(parts.wr.name[ti])}</div><div class="meter"><i></i></div></div>
      </div>
      <div class="panel help" id="h-help"><b>WASD</b> move · <b>Mouse</b> aim<br><b>LMB / RMB</b> weapons · <b>Space</b> dash<br><b>F</b> pilot special · <b>Q</b> back unit<br><b>R</b> vent heat · <b>Esc</b> pause</div>`;
    const q = (id) => this.hudEl.querySelector(id);
    this.h = {
      goal: q('#h-goal'), timer: q('#h-timer'), prog: q('#h-prog'), boss: q('#h-boss'), map: q('#h-map').getContext('2d'), scrap: q('#h-scrap'),
      spec: q('#h-spec'), hp: q('#h-hp'), en: q('#h-en'), ht: q('#h-ht'), wl: q('#h-wl'), wr: q('#h-wr'), dash: q('#h-dash'), back: q('#h-back'), backn: q('#h-backn'), help: q('#h-help'),
    };
    this.helpT = this.app.save.missions.m1?.cleared ? 6 : 16;
    this.mapT = 0;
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
    const h = this.h;
    if (!h) return;
    const p = game.player, O = game.obj, ti = Theme.idx;
    const bar = (node, frac, text) => { node.querySelector('i').style.width = clamp(frac * 100, 0, 100) + '%'; if (text !== undefined) node.querySelector('.n').textContent = text; };
    bar(h.hp, p.hp / p.maxHp, Math.ceil(p.hp) + (p.barrier > 0.5 ? ' +' + Math.ceil(p.barrier) : ''));
    const sr = p.specCd <= 0 ? 1 : 1 - clamp(p.specCd / p.pilot.cd, 0, 1);
    h.spec.querySelector('i').style.width = sr * 100 + '%'; h.spec.classList.toggle('ready', sr >= 1);
    h.hp.classList.toggle('low', p.hp / p.maxHp < 0.25);
    bar(h.en, p.energy / p.maxEnergy, Math.floor(p.energy));
    bar(h.ht, p.heat / p.heatCap, p.overheated ? w('overheat') : p.ventT > 0 ? w('venting') : Math.floor((p.heat / p.heatCap) * 100) + '%');
    h.ht.classList.toggle('over', p.overheated);
    const ws = (node, g) => { const r = g.ready; node.querySelector('i').style.width = clamp(r, 0, 1) * 100 + '%'; node.classList.toggle('ready', r >= 1); };
    ws(h.wl, p.guns[0]); ws(h.wr, p.guns[1]);
    const dr = p.dashCd <= 0 ? 1 : 1 - clamp(p.dashCd / (p.stats.dash.cd + p.stats.dash.time), 0, 1);
    h.dash.querySelector('i').style.width = dr * 100 + '%';
    h.dash.classList.toggle('ready', dr >= 1 && p.energy >= p.stats.dash.cost);
    if (h.back) {
      const b = p.back;
      let r = 1;
      if (b.bk === 'shield') r = p.shieldBreak > 0 ? 0 : p.energy / p.maxEnergy;
      else if (b.cd) r = p.backCd <= 0 ? 1 : 1 - clamp(p.backCd / b.cd, 0, 1);
      h.back.querySelector('i').style.width = r * 100 + '%';
      h.back.classList.toggle('ready', r >= 1);
      h.backn.textContent = b.bk === 'repair' ? '×' + p.charges : ['drone', 'boost', 'armor', 'cool'].includes(b.bk) ? 'auto' : '';
    }
    h.goal.textContent = O.text + (O.sub ? '  ' + O.sub : '');
    if (O.timer !== null) { h.timer.classList.remove('hidden'); h.timer.textContent = fmtTime(Math.ceil(O.timer)); }
    if (O.progress !== null) { h.prog.classList.remove('hidden'); h.prog.querySelector('i').style.width = clamp(O.progress, 0, 1) * 100 + '%'; }
    const boss = game.dyingBoss || (game.boss && game.boss.alive ? game.boss : game.convoy && game.convoy.alive ? game.convoy : null);
    h.boss.classList.toggle('hidden', !boss);
    if (boss) { h.boss.querySelector('.nm').textContent = tx(boss.name); const i = h.boss.querySelector('i'); i.style.width = clamp(boss.hp / boss.maxHp, 0, 1) * 100 + '%'; i.style.background = boss.team === 0 ? 'var(--good)' : ''; }
    h.scrap.querySelector('span').textContent = Math.round(game.stats.scrap) + (p.combo > 0 ? '  ×' + p.combo : '');
    this.helpT -= dt;
    if (this.helpT <= 0) h.help.style.opacity = 0;
    this.mapT -= dt;
    if (this.mapT <= 0) { this.mapT = 0.06; this._drawMap(game); }
  }
  _drawMap(game) {
    const g = this.h.map, S = 75, c = S / 2, px = this.app.px, p = game.player, ti = Theme.idx;
    const R = p.stats.radar, k = c / R;
    const rx = px.right.x, rz = px.right.z, rl = Math.hypot(rx, rz) || 1;
    const ux = -px.viewDir.x, uz = -px.viewDir.z, ul = Math.hypot(ux, uz) || 1;
    const P = (x, z) => { const dx = x - p.x, dz = z - p.z; return [c + ((dx * rx + dz * rz) / rl) * k, c - ((dx * ux + dz * uz) / ul) * k]; };
    g.fillStyle = ti ? '#07100c' : '#e9dcc0'; g.fillRect(0, 0, S, S);
    const H = game.world.half;
    g.strokeStyle = ti ? '#2f6b4c' : '#b89a7a'; g.lineWidth = 1; g.beginPath();
    [[-H, -H], [H, -H], [H, H], [-H, H]].forEach(([x, z], i) => { const [a, b] = P(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); });
    g.closePath(); g.stroke();
    g.fillStyle = ti ? '#1d3a2c' : '#c9b79a';
    for (const o of game.world.obstacles) { if (!o.alive || o.h < 1.2) continue; const [a, b] = P(o.x, o.z); g.fillRect(a - 1, b - 1, 2, 2); }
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
      <div class="settings" style="margin:0 auto 14px;width:100%">
        <label>Sound</label><input type="range" min="0" max="1" step="0.05" value="${st.volume}" data-set="volume">
        <label>Music</label><input type="range" min="0" max="1" step="0.05" value="${st.music}" data-set="music">
        <label>Screen shake</label><input type="range" min="0" max="1.5" step="0.1" value="${st.shake}" data-set="shake">
      </div>
      <div class="btns"><button class="btn" data-a="resume">Resume</button><button class="btn alt" data-a="retry">${esc(w('retry'))}</button><button class="btn danger" data-a="abort">${Theme.idx ? 'Abort' : 'Go Home'}</button></div>
    </div></div>`));
    document.body.classList.remove('battle'); this.cursor.classList.add('hidden');
  }
  hidePause() { this.overlayEl.innerHTML = ''; document.body.classList.add('battle'); this.cursor.classList.remove('hidden'); }

  showResult(r, onContinue) {
    this.overlayEl.innerHTML = '';
    this.onContinue = onContinue;
    const ti = Theme.idx;
    const lines = r.lines.map((l) => `<span class="${l.mute ? 'mute' : ''}">${esc(l.k)}</span><span class="a ${l.mute ? 'mute' : ''}">${l.v}</span>`).join('');
    this.overlayEl.append(el(`<div class="overlay"><div class="panel card">
      <h1 class="h ${r.win ? '' : 'bad'}">${esc(r.win ? w('win') : w('lose'))}</h1>
      <div class="subt">${esc(r.sub)}</div>
      <div class="lines">${lines}<span class="tot">${esc(w('payout'))}</span><span class="a tot">+${r.total.toLocaleString()}</span></div>
      <div class="btns">${r.win ? '' : `<button class="btn" data-a="retry">${esc(w('retry'))}</button>`}<button class="btn ${r.win ? '' : 'alt'}" data-a="continue">${r.win ? 'Continue' : esc(w('hangar'))}</button></div>
    </div></div>`));
  }

  reveal(onDone) {
    this.overlayEl.innerHTML = '';
    const n = el(`<div id="reveal"><div class="big">ILLUSION FAILURE</div><div class="sm">COZY MARKET SHELL COMPROMISED // WAR LAYER EXPOSED</div></div>`);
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
