import './ui/tunepanel.js';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import { PixelRenderer } from './core/pixel.js';
import { Input } from './core/input.js';
import { AudioSys } from './core/audio.js';
import { loadSave, writeSave, wipeSave, freshSave } from './core/save.js';
import { setTheme, Theme, LOOKS, tx, w } from './core/theme.js';
import { buildHangar } from './game/hangar.js';
import { Battle } from './game/battle.js';
import { Mech } from './mech/mech.js';
import { PARTS, PART_LIST, computeStats } from './mech/parts.js';
import { MODS, PILOT_LIST, EXT_LIST, EXT_SLOTS } from './mech/mods.js';
import { MISSIONS, MISSION_BY_ID } from './data/missions.js';
import { UI } from './ui/ui.js';
import { fmtTime, damp, angDiff, rand } from './core/util.js';
import { Fx } from './gfx/fx.js';

class App {
  constructor() {
    const q = (this.query = new URLSearchParams(location.search));
    this.save = loadSave();
    if (q.get('theme')) this.save.theme = q.get('theme') === 'horror' ? 'horror' : 'cozy';
    setTheme(this.save.theme);
    this.canvas = document.getElementById('game');
    this.px = new PixelRenderer(this.canvas);
    this.px.setQuality(this.save.settings.rows);
    this.audio = new AudioSys();
    this.input = new Input(document.body);
    this.ui = new UI(this);
    this.applySettings(true);
    this.state = 'title'; this.paused = false; this.battle = null; this.t = 0; this.camShift = 2.6; this.previewKey = '';
    this._buildHangar();
    // drag the turntable
    this.turn = 1.2; this.spinIdle = 9; this.userSpin = false; this.dragging = false; this.camY = 2; this.fitT = 0; this.fitSlot = null; this.idleT = 4; this.lastSlot = null;
    this.canvas.addEventListener('pointerdown', (e) => { if (this.state !== 'hub' && this.state !== 'title') return; this.dragging = true; this.dragX = e.clientX; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => { if (!this.dragging) return; this.turn += (e.clientX - this.dragX) * 0.011; this.dragX = e.clientX; this.userSpin = true; this.spinIdle = 0; });
    const endDrag = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerup', endDrag); this.canvas.addEventListener('pointercancel', endDrag);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.state === 'battle' && this.battle.state === 'play') this.togglePause();
      if (e.code === 'Tab') e.preventDefault();
    });
    const wake = () => this.audio.init();
    window.addEventListener('pointerdown', wake); window.addEventListener('keydown', wake);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'battle' && !this.paused && this.battle.state === 'play') this.togglePause(true); });
    this.gotoTitle();
    this.last = performance.now();
    if (q.get('m') && MISSION_BY_ID[q.get('m')]) this._startBattle(MISSION_BY_ID[q.get('m')]);
    requestAnimationFrame((n) => this.frame(n));
  }

  saveNow() { writeSave(this.save); }
  applySettings(silent) {
    const s = this.save.settings;
    this.audio.setVolumes(s.volume, s.music);
    if (this.px.targetRows !== s.rows) this.px.setQuality(s.rows);
    if (!silent) this.saveNow();
  }

  _buildHangar() {
    if (this.hangar) { if (this.showMech) this.hangar.anchor.remove(this.showMech.root); this.hangar.dispose(); }
    this.hangar = buildHangar();
    if (!this.showMech) this.showMech = new Mech(this.save.loadout, this.save.paint);
    this.hangar.anchor.add(this.showMech.root);
    this.showMech.place(0, 0, 0);
    this.hangarTheme = Theme.name;
    this.hangarFx = new Fx(this.hangar.scene, { horror: Theme.idx === 1, maxLit: 300, maxGlow: 400 });
  }
  _hangarView() {
    if (this.hangarTheme !== Theme.name) this._buildHangar();
    this.px.applyLook(LOOKS[Theme.name]);
    this.px.fx.hurt = 0;
  }

  // ---------------- flow ----------------
  gotoTitle() {
    this._endBattle();
    this.state = 'title';
    this._hangarView();
    this.ui.hideHud();
    this.ui.showTitle();
    this.audio.setMusic(Theme.name + '-hub');
  }
  startGame() {
    this.audio.init();
    if (!this.save.started) {
      this.save.started = true; this.saveNow();
      this.state = 'hub';
      this.ui.clearScreen();
      this.ui.dialogue('intro', () => this.gotoHub('hangar'));
    } else this.gotoHub('hangar');
  }
  gotoHub(tab) {
    this._endBattle();
    this.state = 'hub';
    this._hangarView();
    this.showMech.setLoadout(this.save.loadout); this.previewKey = '';
    this.ui.hideHud();
    this.ui.showHub(tab);
    this.audio.setMusic(Theme.name + '-hub');
  }
  nextMissionId() {
    for (let i = 0; i < MISSIONS.length; i++) if (!this.save.missions[MISSIONS[i].id]?.cleared) return MISSIONS[i].id;
    return MISSIONS[MISSIONS.length - 1].id;
  }

  // ---------------- hangar actions ----------------
  pickPart(slot, id) {
    const s = this.save, p = PARTS[id];
    if (!p) return;
    if (!s.owned.includes(id)) {
      if (s.scrap < p.price) { this.audio.play('error'); this.ui.toast(tx(['Not enough coins!', 'INSUFFICIENT SCRAP'])); return; }
      s.scrap -= p.price; s.owned.push(id);
      this.audio.play('buy');
    }
    s.loadout[slot] = id;
    this.audio.play('equip');
    this.saveNow();
    this.previewKey = '';
    this.showMech.setLoadout(s.loadout);
    this.showMech.flash = 0.4;
    // fit check: the frame tries out whatever was just bolted on
    this.fitT = 1.0; this.fitSlot = slot;
    const m = this.showMech, hy = m.legs.hipY;
    m.sq = 0.14;
    if (slot === 'wl' || slot === 'wr') { const sd = slot === 'wl' ? 1 : -1; m.kick(sd, 1.3); m.spin(sd, 44); }
    else if (slot === 'arms') { m.kick(1, 0.9); m.kick(-1, 0.9); }
    else if (slot === 'head') m.flP = 0.32;
    const fy = slot === 'legs' ? 0.8 : slot === 'head' ? hy + 2.2 : hy + 1.1;
    if (Theme.idx) { this.hangarFx.sparks(0, fy, 0, 14, m.pal.G, 7); this.hangarFx.ring(0, 0, 0.6, 3.4, 0.3, m.pal.G, 2, 0.36); }
    else { this.hangarFx._stars(0, fy, 0, 9, 1.3); this.hangarFx._confetti(0, fy + 0.4, 0, 8, 4); this.hangarFx.ring(0, 0, 0.6, 3.4, 0.3, 0xffc0dc, 1.6, 0.36); }
    this.ui.renderHub();
  }
  _buyMod(id) {
    const s = this.save, m = MODS[id];
    if (!m) return false;
    if (s.owned.includes(id)) return true;
    if (s.scrap < m.price) { this.audio.play('error'); this.ui.toast(tx(['Not enough coins!', 'INSUFFICIENT SCRAP'])); return false; }
    s.scrap -= m.price; s.owned.push(id); this.audio.play('buy');
    return true;
  }
  pickPilot(id) {
    if (!this._buyMod(id)) return;
    this.save.pilot = id; this.audio.play('equip'); this.saveNow(); this.ui.renderHub();
  }
  toggleExt(id) {
    const s = this.save;
    if (s.exts.includes(id)) { s.exts = s.exts.filter((e) => e !== id); this.audio.play('click', { pitch: 0.7 }); }
    else {
      if (s.owned.includes(id) && s.exts.length >= EXT_SLOTS) { this.audio.play('error'); this.ui.toast(tx(['All three pockets are full. Take one out first.', 'ALL SOCKETS IN USE'])); return; }
      if (!this._buyMod(id)) return;
      if (s.exts.length < EXT_SLOTS) { s.exts.push(id); this.audio.play('equip'); }
      else this.ui.toast(tx(['Bought! Take one out to make room.', 'ACQUIRED // NO FREE SOCKET']));
    }
    this.saveNow(); this.ui.renderHub();
  }
  previewPart(slot, id) {
    const lo = id && slot ? { ...this.save.loadout, [slot]: id } : this.save.loadout;
    const key = JSON.stringify(lo);
    if (key === this.previewKey) return;
    this.previewKey = key;
    this.showMech.setLoadout(lo);
  }
  setPaint(k, c) {
    this.save.paint[k] = c;
    this.saveNow();
    this.showMech.setPaint(this.save.paint);
    this.audio.play('equip');
  }

  // ---------------- missions ----------------
  launch(id) {
    const m = MISSION_BY_ID[id];
    if (!m || !computeStats(this.save.loadout).valid) { this.audio.play('error'); return; }
    this.ui.clearScreen();
    if (!this.save.seen[id]) {
      this.ui.dialogue(id, () => { this.save.seen[id] = true; this.saveNow(); this._startBattle(m); });
    } else this._startBattle(m);
  }
  _startBattle(m) {
    this.ui.fade(true);
    this.state = 'loading';
    setTimeout(() => {
      this._endBattle();
      this.ui.clearScreen();
      this.battle = new Battle(this, m);
      this.state = 'battle'; this.paused = false;
      this.input.captureKeys = true;
      this.canvas.style.cursor = '';
      this.ui.showHud(this.battle);
      this.audio.setMusic(Theme.name + (m.obj.type === 'giraffe' || m.obj.type === 'overmind' ? '-boss' : '-battle'));
      this.ui.fade(false);
      if (this.query.get('god')) { this.battle.player.maxHp = this.battle.player.hp = 99999; }
    }, 380);
  }
  _endBattle() {
    if (!this.battle) return;
    this.battle.dispose();
    this.battle = null;
    this.input.captureKeys = false;
    this.px.fx.glitch = 0; this.px.fx.flash = 0; this.px.fx.hurt = 0;
  }
  togglePause(force) {
    if (this.state !== 'battle') return;
    this.paused = force ?? !this.paused;
    if (this.paused) { this.ui.showPause(); this.audio.stopLoops(); } else this.ui.hidePause();
  }
  abortMission() { this.paused = false; this.gotoHub('missions'); }
  retry() { const m = this.battle?.mission || this.lastMission; this.paused = false; this.ui.clearScreen(); this.ui.hideHud(); if (m) this._startBattle(m); }

  endMission(r) {
    const m = this.battle.mission, s = this.save;
    r.stats.scrap = Math.round(r.stats.scrap);
    this.lastMission = m;
    this.state = 'result';
    this.input.captureKeys = false;
    this.audio.stopLoops();
    this.ui.hideHud();
    const lines = [];
    let total = 0;
    if (r.win) {
      const first = !s.missions[m.id]?.cleared;
      const base = Math.round(m.reward * (first ? 1 : 0.5));
      lines.push({ k: first ? tx(['Order complete', 'Objective complete']) : tx(['Repeat order', 'Repeat sortie']), v: '+' + base }); total += base;
      if (m.par && r.time <= m.par) { const b = Math.round(base * 0.25); lines.push({ k: tx(['Served hot', 'Under par time']) + ` (${fmtTime(r.time)})`, v: '+' + b }); total += b; }
      else lines.push({ k: tx(['Time', 'Time']), v: fmtTime(r.time), mute: true });
      if (r.hpFrac >= 0.6) { const b = Math.round(base * 0.2); lines.push({ k: tx(['Spotless apron', 'Hull integrity']) + ` (${Math.round(r.hpFrac * 100)}%)`, v: '+' + b }); total += b; }
      lines.push({ k: tx(['Tips collected', 'Salvage recovered']), v: '+' + r.stats.scrap }); total += r.stats.scrap;
      lines.push({ k: tx(['Leftovers cleared', 'Hostiles destroyed']), v: r.stats.kills, mute: true });
      const prev = s.missions[m.id]?.best;
      s.missions[m.id] = { cleared: true, best: prev ? Math.min(prev, r.time) : r.time };
    } else {
      const sal = Math.round(r.stats.scrap * 0.5);
      lines.push({ k: tx(['Tips kept', 'Salvage retained']), v: '+' + sal }); total += sal;
      lines.push({ k: tx(['Leftovers cleared', 'Hostiles destroyed']), v: r.stats.kills, mute: true });
    }
    s.scrap += total;
    this.saveNow();
    const sub = r.win ? tx(m.name) : tx(r.failText || ['The Cater-Frame needs a lie down.', 'War-frame lost. Pilot recovered.']);
    this.audio.setMusic('none');
    this.ui.showResult({ win: r.win, lines, total, sub }, () => this._afterResult(m, r));
  }
  _afterResult(m, r) {
    this.ui.clearScreen();
    if (r.win && m.breaksReality && this.save.theme === 'cozy') return this._realityBreak();
    if (r.win && m.final && !this.save.finished) {
      this.save.finished = true; this.saveNow();
      this._endBattle(); this.state = 'hub'; this._hangarView();
      this.audio.setMusic(Theme.name + '-hub');
      this.ui.dialogue('m10_post', () => { this.ui.toast(tx(['Thank you for playing!', 'PROTOCOL COMPLETE // THANK YOU'])); this.gotoHub('hangar'); });
      return;
    }
    this.gotoHub(r.win ? 'hangar' : 'missions');
  }
  _realityBreak() {
    this.state = 'reveal';
    this.px.fx.glitch = 1; this.glitchHold = 3.4;
    this.audio.play('glitch'); setTimeout(() => this.audio.play('glitch'), 700); setTimeout(() => this.audio.play('alarm'), 1500); setTimeout(() => this.audio.play('glitch'), 2400);
    this.ui.reveal(() => {
      this.save.theme = 'horror'; setTheme('horror'); this.saveNow();
      this._endBattle();
      this.state = 'hub';
      this._hangarView();
      this.px.fx.glitch = 0.9; this.px.fx.flash = 0.8;
      this.audio.setMusic('horror-hub');
      this.ui.dialogue('m5_post', () => { this.save.seen.m5_post = true; this.saveNow(); this.gotoHub('hangar'); });
    });
  }
  resetSave() { wipeSave(); this.save = freshSave(); setTheme('cozy'); this.showMech.setLoadout(this.save.loadout); this.showMech.setPaint(this.save.paint); this.applySettings(true); this.gotoTitle(); }

  // ---------------- loop ----------------
  frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.step(dt);
    requestAnimationFrame((n) => this.frame(n));
  }
  step(dt) {
    this.t += dt;
    const px = this.px;
    if (this.state === 'battle' || this.state === 'result' || this.state === 'reveal') {
      const b = this.battle;
      if (this.state === 'battle') { if (!this.paused) { b.update(dt, this.input); this.ui.updateHud(b, dt); } }
      else { b.world.update(dt * 0.5, b.cam, b.fx); b.fx.update(dt * 0.5); b.pickups.update(dt); }
      if (this.state === 'reveal') { this.glitchHold -= dt; px.fx.glitch = 0.55 + Math.random() * 0.45; if (Math.random() < dt * 5) px.fx.flash = 0.3; px.fx.flash = Math.max(0, px.fx.flash - dt * 2); }
      px.render(b.scene, dt, b.alt);
    } else {
      const title = this.state === 'title';
      this.hangar.update(dt);
      this.hangarFx.update(dt);
      const m = this.showMech;
      const slot = !title && this.ui.hubState.tab === 'hangar' ? this.ui.hubState.slot : null;
      const Q = Math.PI / 4;
      // where the camera looks, how close, and which side of the frame faces it, for each slot
      const hy = m.legs.hipY;
      const V = { head: [hy + m.core.head[1] + 0.5, 5.4, Q + 0.3], core: [hy + 1.0, 6.2, Q + 0.4], arms: [hy + 0.9, 6.6, Q], legs: [hy * 0.5 + 0.2, 6.4, Q + 0.5],
        wl: [hy + 0.6, 6.2, -Q + 0.5], wr: [hy + 0.6, 6.2, 3 * Q - 0.5], back: [hy + 1.1, 6.6, Q + Math.PI - 0.4], pilot: [hy + m.core.head[1] + 0.3, 6.2, Q + 0.2] }[slot] || [2.0, 9, null];
      if (slot !== this.lastSlot) { this.lastSlot = slot; this.userSpin = false; this.spinIdle = 9; }
      this.spinIdle += dt;
      if (!this.dragging) {
        if (V[2] !== null && !this.userSpin) this.turn += angDiff(this.turn, V[2]) * (1 - Math.exp(-4.5 * dt));
        else if (this.spinIdle > 3) this.turn += dt * 0.3;
      }
      // fit check and idle fidgets
      let ox = 0, vv = 0;
      if (this.fitT > 0) { this.fitT -= dt; if (this.fitSlot === 'legs') { ox = Math.sin(this.fitT * 9) * 0.45; vv = Math.cos(this.fitT * 9) * 0.45 * 9; } }
      this.idleT -= dt;
      if (this.idleT <= 0) { this.idleT = rand(3.5, 7); const r = Math.random(); if (r < 0.35) { const sd = Math.random() < 0.5 ? 1 : -1; m.kick(sd, 0.5); m.spin(sd, 24); } else if (r < 0.65) m.flP = 0.16; else m.sq = 0.07; }
      const h = this.turn, fx_ = Math.sin(h), fz_ = Math.cos(h);
      m.update(dt, { x: fx_ * ox, z: fz_ * ox, y: 0, heading: h, aim: h + Math.sin(this.t * 0.8) * (slot ? 0.16 : 0.42), vx: fx_ * vv, vz: fz_ * vv });
      this.viewTarget = V;
      this.camShift = damp(this.camShift, title ? 2.7 : 0, 5, dt);
      px.viewHeight = damp(px.viewHeight, title ? 7.6 : this.viewTarget[1], 5, dt);
      this.camY = damp(this.camY, title ? 2.0 : this.viewTarget[0], 5, dt);
      px.target.set(0, this.camY, 0).addScaledVector(px.right, -this.camShift);
      this.canvas.style.cursor = this.dragging ? 'grabbing' : 'grab';
      px.fx.glitch = Math.max(0, px.fx.glitch - dt * 0.35);
      px.fx.flash = Math.max(0, px.fx.flash - dt * 1.5);
      if (Theme.idx && Math.random() < dt * 0.25) px.fx.glitch = Math.max(px.fx.glitch, 0.25);
      px.render(this.hangar.scene, dt);
    }
    this.ui.update(dt);
    this.input.endFrame();
  }
}

const app = new App();

// ---- debug / automation hooks ----
window.__hp = {
  app,
  grant(n = 5000) { app.save.scrap += n; app.saveNow(); if (app.state === 'hub') app.ui.renderHub(); },
  unlockAll() { for (const m of MISSIONS) app.save.missions[m.id] = app.save.missions[m.id] || { cleared: true, best: 0 }; for (const p of [...PART_LIST, ...PILOT_LIST, ...EXT_LIST]) if (!app.save.owned.includes(p.id)) app.save.owned.push(p.id); app.saveNow(); if (app.state === 'hub') app.ui.renderHub(); },
  start(id) { app._startBattle(MISSION_BY_ID[id]); },
  theme(n) { app.save.theme = n; setTheme(n); app.saveNow(); app.gotoHub('hangar'); },
  win() { if (app.battle) app.battle._win(); },
  advance(ms) { const n = Math.ceil(ms / (1000 / 60)); for (let i = 0; i < n; i++) app.step(1 / 60); },
};
window.render_game_to_text = () => {
  const b = app.battle;
  return JSON.stringify({
    state: app.state, theme: Theme.name, scrap: app.save.scrap, paused: app.paused,
    battle: b ? { state: b.state, time: +b.time.toFixed(1), mission: b.mission.id, hp: Math.round(b.player.hp), maxHp: b.player.maxHp, energy: Math.round(b.player.energy), heat: Math.round(b.player.heat),
      pos: [+b.player.x.toFixed(1), +b.player.z.toFixed(1)], enemies: b.enemies.filter((e) => e.alive).length, pending: b.pending.length, kills: b.stats.kills, scrap: Math.round(b.stats.scrap), spec: +b.player.specCd.toFixed(1), pilot: b.player.pilot.id,
      objective: b.obj.text + ' ' + (b.obj.sub || ''), boss: b.boss ? Math.round(b.boss.hp) : null } : null,
  });
};
