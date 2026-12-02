// @ts-check
import './data/economy-apply.js'; // shop prices are set before anything reads one
import { nextTopping } from './data/toppings.js';
import { ECONOMY, CARDS, grantRewards, scoreCards, firstClear, noteClear, fieldFloor, diffFor, secondOn } from './data/economy.js';
import { grantTrophyStyle } from './game/flairfx.js';
import { setTiers, tierOf, tierCost } from './mech/species-data.js';
// Latin only: the game has no Cyrillic or extended-Latin text, and the full stylesheets ship those subsets too
import './ui/fonts.css'; // woff2 only (the Fontsource stylesheets also pull in a woff copy of each face)
import { PixelRenderer } from './core/pixel.js';
import { DEBUG, FAULTS, report, installHandlers, capability, setNotice } from './core/report.js';
import { toast, panel, buildTag } from './ui/faultui.js';
import { selfTest as patchSelfTest } from './core/three-patches.js';
import { Input } from './core/input.js';
import { AudioSys } from './core/audio.js';
import { loadSave, writeSave, wipeSave, freshSave, ECON, DIFFICULTY, SAVE_STATUS, currentSlot, setSlot, exportSave, importSave } from './core/save.js';
import { STORY } from './data/story.js';
import { setTheme, Theme, LOOKS, tx, w } from './core/theme.js';
import { buildHangar, buildDiorama } from './game/hangar.js';
import { Mech } from './mech/mech.js';
import { applyLoadoutFast, canLoadoutFast } from './mech/quick-swap.js';
import { Unfold, stowClear, boltOn } from './mech/stow.js';
import { PARTS, PART_LIST, computeStats } from './mech/parts.js';
import { MODS, PILOT_LIST, EXT_LIST, EXT_SLOTS, PILOTS, EXTS } from './mech/mods.js';
import { extSlots, SLOTS as ALL_SLOTS } from './mech/parts.js';
import { MISSIONS, MISSION_BY_ID } from './data/missions.js';
import { UI } from './ui/ui.js';
import { warmThumbAsync } from './ui/thumbs.js';
import { captions } from './ui/hudx.js';
import { fmtTime, damp, angDiff, rand, clamp } from './core/util.js';
import { Fx } from './gfx/fx.js';
import { warm } from './core/warm.js';
import { warmCss } from './core/warmcss.js';
import { slices } from './core/slices.js';
import { ENEMY_DEFS } from './game/enemies.js';
import { HORDES, NESTS } from './data/hordes.js';
import { MINI_CALLS } from './data/minicalls.js';
import { MINIBOSSES } from './game/miniboss.js';
import { BOSSES } from './data/bosses.js';
import './ui/loading.css';
import './ui/vignette.css';
import { VignetteStage } from './game/vignette.js';
import { openLoading, loadProgress, loadGate, closeLoading, dropLoading } from './ui/loading.js'; // the loading screen's content: mission card, roster, map, pod, tips

if (DEBUG) import('./ui/tunepanel.js').catch(() => {});

/** @type {Promise<{ Battle: typeof import('./game/battle.js').Battle, followBattle: typeof import('./core/music.js').followBattle }> | null} */
let _battleDepsP = null;
/** @type {typeof import('./core/music.js').followBattle | null} */
let _followBattle = null;
function loadBattleDeps() {
  if (!_battleDepsP) {
    _battleDepsP = Promise.all([
      import('./game/battle.js'),
      import('./game/warmlist.js'),
      import('./core/music.js'),
    ]).then(([B, , M]) => {
      _followBattle = M.followBattle;
      return { Battle: B.Battle, followBattle: M.followBattle };
    });
  }
  return _battleDepsP;
}

// Mission set-up steps (game/battle.js _build yields these names): where each one starts on the loading bar. (The words the
// bar shows now come from ui/loading-data.js STEP_LINES; the pairs here are the plain names.) [market, war]
const LOAD_STEPS = {
  start: [0, ['Unfolding the map', 'ESTABLISHING LINK']], world: [0.03, ['Laying out the market', 'BUILDING SECTOR']], effects: [0.3, ['Lighting the lanterns', 'LOADING EFFECTS']],
  player: [0.33, ['Polishing your Cater-Frame', 'RIGGING WAR-FRAME']], level: [0.36, ['Setting out the stalls', 'MAPPING STRUCTURES']], objective: [0.42, ['Reading the order', 'LOADING OBJECTIVE']],
  dressing: [0.47, ['Hanging the bunting', 'PLACING ASSETS']], vehicles: [0.52, ['Parking the carts', 'STAGING VEHICLES']], crowd: [0.54, ['Waking the guests', 'PLOTTING CONTACTS']], frames: [0.57, ['Laying extra places', 'STAGING HOSTILE FRAMES']],
  reveal: [0.6, ['Sweeping the corners', 'BUILDING SECTOR']], flats: [0.62, ['Smoothing the tablecloths', 'LEVELLING SURFACES']], warm: [0.64, ['Warming the ovens', 'COMPILING SHADERS']], ready: [1, ['Order up!', 'READY']],
};
// a turn of the page: the next animation frame, or a short timer when the tab is hidden and frames are not being drawn
const paint = () => /** @type {Promise<void>} */ (new Promise((res) => { let done = false; const go = () => { if (!done) { done = true; res(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 80); }));

class App {
  /** @type {URLSearchParams} */ query;
  /** @type {HP.Save} */ save;
  /** @type {HTMLCanvasElement} */ canvas;
  /** @type {PixelRenderer} */ px;
  /** @type {AudioSys} */ audio;
  /** @type {Input} */ input;
  /** @type {UI} */ ui;
  /** @type {string} */ state = 'title';
  /** @type {boolean} */ paused = false;
  /** @type {import('./game/battle.js').Battle | null} */ battle = null;
  /** @type {number} */ t = 0;
  /** @type {number} */ camShift = 2.6;
  /** @type {string} */ previewKey = '';
  /** @type {boolean} */ hold = false;
  /** @type {boolean} */ noWarm = false;
  /** @type {boolean} */ forceWarm = false;
  /** @type {boolean} */ skipCine = false;
  /** @type {boolean} */ ctxLost = false;
  /** @type {boolean} */ dead = false;
  /** @type {boolean} */ loading = false;
  /** @type {boolean} */ ready = false;
  /** @type {number} */ dragX = 0;
  /** @type {number} */ dragY = 0;
  /** @type {string} */ _mechTheme = '';
  /** @type {any} */ _ts = null;
  /** @type {any} */ _tv = null;
  /** @type {any} */ hangar = null;
  /** @type {any} */ hangarFx = null;
  /** @type {number} */ hangarProg = 0;
  /** @type {number} */ hangarRec = 0;
  /** @type {string} */ hangarTheme = '';
  /** @type {Record<string, { hangar: any, fx: any, prog: number, rec: number }>} */ _hangars = {};
  /** @type {Record<string, { m: any, key: string }>} */ _mechs = {};
  /** @type {boolean} */ _altLayerWarming = false;
  /** @type {any} */ showMech = null;
  /** @type {any} */ diorama = null;
  /** @type {string} */ dioTheme = '';
  /** @type {boolean} */ dioBroke = false;
  /** @type {number} */ dioProg = 0;
  /** @type {any} */ dioAlt = null;
  /** @type {any} */ altMech = null;
  /** @type {any} */ dioAltLook = null;
  /** @type {boolean} */ _dioAltReady = false;
  /** @type {string} */ _altKey = '';
  /** @type {number} */ _prewarmGen = 0;
  /** @type {boolean} */ _hangarWarming = false;
  /** @type {boolean} */ _bootHold = false;
  /** @type {Promise<void> | null} */ _bootReady = null;
  /** @type {number} */ slipT = 0;
  /** @type {number} */ slip = 0;
  /** @type {number} */ slipLen = 1;
  /** @type {any} */ vignette = null;
  /** @type {number} */ titleFade = 1;
  /** @type {number} */ _titleCalm = 0;
  /** @type {boolean} */ _snapHubCam = false;
  /** @type {number} */ _doorPush = 0;
  /** @type {number} */ _mechHideT = 0;
  /** @type {boolean} */ _wasMechOff = false;
  /** @type {any} */ photo = null;
  /** @type {any} */ _photoReturn = null;
  /** @type {number} */ bleedN = 0;
  /** @type {number | undefined} */ bleedT;
  /** @type {HTMLCanvasElement | null} */ _grabC = null;
  /** @type {CanvasRenderingContext2D | null} */ _grabG = null;
  /** @type {any} */ equipHold = null;
  /** @type {number} */ boltT = 0;
  /** @type {boolean} */ _autoDeploy = false;
  /** @type {boolean} */ _fromTestStart = false;
  /** @type {number} */ _loadN = 0;
  /** @type {any} */ launchFold = null;
  /** @type {string} */ loadStep = '';
  /** @type {number} */ loadFrac = 0;
  /** @type {any} */ loadTimes = null;
  /** @type {import('./game/battle.js').Battle | null} */ _loading = null;
  /** @type {import('./game/battle.js').Battle | null} */ _hudFor = null;
  /** @type {boolean} */ _readGate = false;
  /** @type {Array<(ok: boolean) => void> | null} */ _readyWait = null;
  /** @type {any} */ lastMission = null;
  /** @type {string | null} */ atBoss = null;
  /** @type {boolean} */ _noFlyin = false;
  /** @type {number} */ glitchHold = 0;
  /** @type {number} */ _faultRun = 0;
  /** @type {number} */ _hushT = 0;
  /** @type {number} */ _vitalsT = 3.5;
  /** @type {any} */ viewTarget = null;
  /** @type {any} */ hFit = null;
  /** @type {any} */ _eqA = null;
  /** @type {any} */ _saveTimer = 0;
  /** @type {string} */ _lastTs = '';
  /** @type {boolean} */ _reduceMotion = false;
  /** @type {number} */ _tRaf = 0;
  constructor() {
    const q = (this.query = new URLSearchParams(location.search));
    this.save = loadSave();
    if (q.get('theme')) this.save.theme = q.get('theme') === 'horror' ? 'horror' : 'cozy';
    setTheme(this.save.theme);
    setTiers(this.save.tiers);
    this.canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('game'));
    this.px = new PixelRenderer(this.canvas);
    this.px.setQuality(this.save.settings.rows);
    if (this.px.applySettings) this.px.applySettings(this.save.settings);
    this.audio = new AudioSys();
    this.input = new Input(document.body);
    this.ui = new UI(this);
    this.applySettings(true);
    this.state = 'title'; this.paused = false; this.battle = null; this.t = 0; this.camShift = 2.6; this.previewKey = '';
    this._buildHangar();
    // drag the turntable, click Tabs or the frame on the title plaza, and subtle title parallax
    this.turn = 1.2; this.spinIdle = 9; this.userSpin = false; this.dragging = false; this.camY = 2; this.fitT = 0; this.fitSlot = null; this.idleT = 4; this.lastSlot = null;
    this._tmx = 0; this._tmy = 0; this._dragDist = 0;
    this.canvas.addEventListener('pointerdown', (e) => { if (this.state !== 'hub' && this.state !== 'title') return; this.dragging = true; this.dragX = e.clientX; this.dragY = e.clientY; this._dragDist = 0; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => { if (!this.dragging) return; const dx = e.clientX - this.dragX, dy = e.clientY - this.dragY; this._dragDist += Math.hypot(dx, dy); if (this._dragDist > 4) { this.turn += dx * 0.011; this.userSpin = true; this.spinIdle = 0; } this.dragX = e.clientX;
      if (this.photo) { this.photo.elev = clamp(this.photo.elev + dy * 0.006, 0.16, 1.2); this.px.setAngles(this.px.yaw, this.photo.elev); } this.dragY = e.clientY; });
    const rmMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    this._reduceMotion = !!(rmMq && rmMq.matches);
    if (rmMq && rmMq.addEventListener) rmMq.addEventListener('change', (ev) => { this._reduceMotion = ev.matches; });
    window.addEventListener('pointermove', (e) => {
      if (this.state !== 'title' || this._reduceMotion) return;
      this._tmx = clamp((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1, -1, 1);
      this._tmy = clamp((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1, -1, 1);
      if (this._tRaf || this.ui.settingsOpen) return;
      this._tRaf = requestAnimationFrame(() => {
        this._tRaf = 0;
        const bd = !this.ui.settingsOpen ? document.querySelector('#title .t-board') : null;
        if (bd instanceof HTMLElement) {
          bd.style.setProperty('--tmx', this._tmx.toFixed(3));
          bd.style.setProperty('--tmy', this._tmy.toFixed(3));
        }
      });
    });
    this.canvas.addEventListener('wheel', (e) => { if (!this.photo) return; e.preventDefault(); this.photo.vh = clamp(this.photo.vh * (e.deltaY > 0 ? 1.1 : 0.9), 3.2, 17); }, { passive: false });
    this.canvas.addEventListener('pointerup', (e) => { const click = this.dragging && this._dragDist <= 5 && this.state === 'title'; this.dragging = false; if (click) this._titleClick(e); });
    this.canvas.addEventListener('pointercancel', () => { this.dragging = false; });
    window.addEventListener('keydown', (e) => {
      if (this.ui.rebind) return; // the settings panel is waiting for a key
      if (this.input.logical(e.code) === 'Escape' && this.state === 'battle' && this.battle && this.battle.state === 'play') this.togglePause(); // pause is an action like any other: whichever key it is bound to
      if (e.code === 'Escape' && this.photo) this.photoMode(false);
      if (e.code === 'F9') { e.preventDefault(); if (this.state !== 'title') this.toggleLayer(); }
      if (e.code === 'F8') { e.preventDefault(); import('./game/battle.js').then((B) => B.toggleOverlay(this)).catch(() => {}); } // the level plan: routes, reserved ground, faults
      if (e.code === 'Tab') e.preventDefault();
    });
    // gamepad: Start pauses, A advances dialogue or confirms the obvious button, B backs out of pause
    this.input.onPad = (b) => {
      this.audio.init();
      if (this.state === 'vignette' && this.vignette && (b === 'start' || b === 'a' || b === 'b')) { this.vignette.finish(); return; }
      if (b === 'start') { if (this.state === 'battle' && this.battle && this.battle.state === 'play') this.togglePause(); else if (this.state === 'title') this.startGame(); }
      else if (b === 'a') { const f = document.activeElement; if (performance.now() - (this.ui._padAt || 0) < 200) return; /* the menu navigation just pressed a focused button with this same A (ui/orders.js) */ if (this.state === 'title' && f && f.tagName === 'BUTTON' && this.ui.root.contains(f)) return; /* it presses that button, not "start" */ if (this.ui.dlg) this.ui._advance(); else if (this.paused) this.togglePause(false); else if (this.state === 'result' || this.state === 'epilogue') this.ui.padConfirm(); else if (this.state === 'title') this.startGame(); }
      else if (b === 'b' && this.paused) this.togglePause(false);
    };
    // sound cues that carry information go to the optional caption strip (ui/hudx.js) only after passing audio gating
    if (captions) this.audio.caption = (text, name) => captions.show(name, text || undefined);
    const wake = () => this.audio.init();
    window.addEventListener('pointerdown', wake); window.addEventListener('keydown', wake);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this._saveTimer) this.saveNow(); if (document.hidden && this.state === 'battle' && !this.paused && this.battle && this.battle.state === 'play') this.togglePause(true); });
    window.addEventListener('pagehide', () => { if (this._saveTimer) this.saveNow(); });
    document.addEventListener('visibilitychange', () => this.audio.suspend(document.hidden || (this.paused && this.state === 'battle'))); // a hidden tab is silent; coming back resumes unless the game is paused
    // faults: anything uncaught is counted and logged once; a subsystem switched off after repeated throws tells the player
    installHandlers();
    for (const problem of patchSelfTest()) report('three-patches', new Error(problem)); // three.js still behaves as the patches assume?
    setNotice((text, kind) => toast(kind === 'off' ? w('Part of the game has stopped working and was switched off (' + text + '). You can carry on.', 'A SUBSYSTEM FAILED AND WAS DISABLED (' + text + '). PLAY CONTINUES.') : text));
    // the graphics context can be taken away (driver reset, laptop sleep): stop drawing, say so, and start clean when it comes back
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); this.ctxLost = true;
      try { if (this.state === 'battle' && !this.paused && this.battle && this.battle.state === 'play') this.togglePause(true); this.audio.suspend(true); } catch (err) { report('ctxlost', err); }
      panel(w('The picture went away', 'GRAPHICS CONTEXT LOST'), w('Your computer took the graphics away for a moment. Your saved progress is safe. The game will start again when the picture comes back, or you can reload now.', 'The graphics device was reset. Saved progress is intact. The game restarts when the device returns, or reload now.'), [[w('Reload', 'RELOAD'), () => location.reload()]]);
    });
    this.canvas.addEventListener('webglcontextrestored', () => location.reload());
    this._saveNotices();
    const wantIntro = q.get('intro') === '1' || (!q.get('m') && !q.has('debug') && !(typeof navigator !== 'undefined' && navigator.webdriver) && q.get('intro') !== '0');
    if (wantIntro) this.playVignette('intro', () => this.gotoTitle({ fromIntro: true }), { prewarmTitle: true });
    else this.gotoTitle();
    this.last = performance.now();
    const mParam = q.get('m');
    if (mParam && MISSION_BY_ID[mParam]) { this.skipCine = q.get('cine') !== '1'; this._startBattle(MISSION_BY_ID[mParam]); }
    requestAnimationFrame((n) => this.frame(n));
  }

  saveNow() {
    if (this._saveTimer) { clearTimeout(this._saveTimer); this._saveTimer = 0; }
    if (writeSave(this.save) || SAVE_STATUS.told) return;
    SAVE_STATUS.told = true;
    toast(w('Your progress cannot be saved in this browser. You can keep playing, but it will be gone when you close the page. (Private windows do this.)', 'PROGRESS CANNOT BE SAVED IN THIS BROWSER. PLAY CONTINUES; NOTHING WILL PERSIST. (PRIVATE WINDOWS CAUSE THIS.)'), 14000);
  }
  saveSoon() {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => { this._saveTimer = 0; this.saveNow(); }, 200);
  }
  // what loading found (core/save.js): a save that could not be read, or one from a newer build. Both were kept aside.
  _saveNotices() {
    if (SAVE_STATUS.corrupt) toast(w('Your saved game could not be read, so this is a fresh start. The old data was kept aside in this browser and has not been deleted.', 'SAVE DATA UNREADABLE: STARTING FRESH. THE OLD DATA WAS KEPT ASIDE, NOT DELETED.'), 16000);
    if (SAVE_STATUS.newer) toast(w('This save came from a newer version of the game. A copy was kept aside before loading it here.', 'SAVE IS FROM A NEWER BUILD. A COPY WAS KEPT ASIDE BEFORE LOADING.'), 12000);
  }
  // ---- slots, export, import, reset (the settings panel calls these) ----
  switchSlot(n) {
    if (n === currentSlot()) return;
    this.saveNow();
    setSlot(n);
    if (this.state === 'title') {
      const ti = Theme.idx;
      const card = {
        cls: 'vc-slot',
        head: ti ? `◈ SLOT 0${n + 1}` : `✦ Table #${n + 1} ✦`,
        sub: ti ? 'MOUNTING ARCHIVE RECORD…' : 'Turning to your table…',
      };
      this.ui.dipTo(() => {
        this.save = loadSave();
        setTheme(this.save.theme);
        setTiers(this.save.tiers);
        for (const k in this._mechs) this._mechs[k].key = '';
        this._mechTheme = '';
        this.applySettings(true);
        this.gotoTitle({ returning: true });
      }, card);
      return;
    }
    location.reload();
  }
  _titleClick(e) {
    const dio = this.diorama;
    if (!dio || this.state !== 'title') return;
    const sc = this._ts || (this._ts = { x: 0, y: 0 });
    const tv = this._tv || (this._tv = this.px.target.clone());
    if (dio.tabsPos) {
      this.px.worldToScreen(tv.set(dio.tabsPos[0], dio.tabsPos[1], dio.tabsPos[2]), sc);
      if (Math.hypot(e.clientX - sc.x, e.clientY - sc.y) < 52) {
        dio.stir();
        this.audio.play(Theme.idx ? 'tabsAck' : 'tabs', Theme.idx ? { vol: 0.7 } : { mood: 'bright', vol: 0.85 });
        return;
      }
    }
    this.px.worldToScreen(tv.set(0, 1.9, 0), sc);
    if (Math.hypot(e.clientX - sc.x, e.clientY - sc.y) < 92) {
      const m = this.showMech;
      if (m) {
        if (m.victory) m.victory();
        else if (m.idleFlourish) m.idleFlourish();
        m.sq = 0.14;
      }
      dio.flourish();
      this.audio.play('equip', { vol: 0.7 });
    }
  }
  exportText() { return exportSave(this.save); }
  importText(text) { const s = importSave(text); this.save = s; writeSave(s); location.reload(); } // throws a readable Error on junk; the caller shows it
  applySettings(silent) {
    const s = this.save.settings;
    this.audio.setVolumes(s.volume, s.music, s.fx ?? 0.7);
    this.input.setBinds(s.binds);
    if (this.px.targetRows !== s.rows) this.px.setQuality(s.rows);
    document.body.classList.toggle('noshake', (s.shake ?? 1) <= 0 || !!(this.px.reduce && this.px.reduce.shake));
    if (this.px.applySettings) this.px.applySettings(s);
    const ts = String(s.text || 1);
    if (this._lastTs !== ts) {
      this._lastTs = ts;
      document.documentElement.style.setProperty('--ts', ts);
    }
    if (this.ui && this.ui.hudx) this.ui.hudx.applySettings();
    if (!silent) this.saveSoon();
  }

  _mechKey() {
    return JSON.stringify([this.save.loadout, this.save.paint, this.save.tiers]);
  }
  _syncShowMech() {
    const th = Theme.name, key = this._mechKey();
    let rec = this._mechs[th];
    if (!rec) {
      const m = new Mech(this.save.loadout, this.save.paint);
      m.deferWires = true; // a part swap shows at once; its wiring follows two frames later
      rec = this._mechs[th] = { m, key };
    } else if (rec.key !== key) {
      if (canLoadoutFast(rec.m, this.save.loadout)) applyLoadoutFast(rec.m, this.save.loadout);
      else rec.m.setLoadout(this.save.loadout);
      rec.m.setPaint(this.save.paint);
      rec.key = key;
    } else if (this.previewKey) {
      applyLoadoutFast(rec.m, this.save.loadout);
    }
    this.showMech = rec.m;
    this._mechTheme = th;
    return rec.m;
  }
  _buildHangar() {
    const th = Theme.name;
    const prog = MISSIONS.filter((q) => this.save.missions[q.id]?.cleared).length;
    const rec = this.save.recovered || 0;
    let cached = this._hangars[th];
    if (!cached) {
      const hangar = buildHangar(prog, rec);
      const fx = new Fx(hangar.scene, { horror: Theme.idx === 1, maxLit: 300, maxGlow: 400, lights: false, px: this.px });
      cached = this._hangars[th] = { hangar, fx, prog, rec };
    } else if (cached.prog !== prog || cached.rec !== rec) {
      cached.prog = prog;
      cached.rec = rec;
      if (cached.hangar.setProgress) cached.hangar.setProgress(prog, rec);
      this.px._shSeen.delete(cached.hangar.scene);
      if (this.px.renderer) this.px.renderer.shadowMap.needsUpdate = true;
    }
    this.hangar = cached.hangar;
    this.hangarFx = cached.fx;
    this.hangarProg = cached.prog;
    this.hangarRec = cached.rec;
    this.hangarTheme = th;
    this._syncShowMech();
    if (this.showMech.root.parent !== this.hangar.anchor) {
      this.hangar.anchor.add(this.showMech.root);
      this.showMech.place(0, 0, 0);
    }
    setTiers(this.save.tiers);
  }
  _scheduleAltLayerWarm() {
    if (this.hold || this._altLayerWarming || !(this.save.broke || this.save.finished || this.save.theme === 'horror')) return;
    const other = Theme.idx ? 'cozy' : 'horror';
    const existing = this._hangars[other];
    if (existing && existing.hangar._compiled && this._mechs[other]) return;
    this._altLayerWarming = true;
    const gen = this._prewarmGen, app = this;
    const stale = () => gen !== app._prewarmGen || (app.state !== 'hub' && app.state !== 'title') || app.hold;
    if (this._altWarmT) clearTimeout(this._altWarmT);
    this._altWarmT = setTimeout(() => {
      app._altWarmT = 0;
      if (stale()) {
        app._altLayerWarming = false;
        return;
      }
      slices.add(function* () {
        if (stale()) {
          app._altLayerWarming = false;
          return;
        }
        const otherIdx = other === 'horror' ? 1 : 0;
        const withAlt = (fn) => {
          const kn = Theme.name, ki = Theme.idx;
          Theme.name = other; Theme.idx = otherIdx;
          try { return fn(); } finally { Theme.name = kn; Theme.idx = ki; setTiers(app.save.tiers); }
        };
        let altH = null;
        try {
          if (!app._hangars[other]) {
            const prog = MISSIONS.filter((q) => app.save.missions[q.id]?.cleared).length;
            const rec = app.save.recovered || 0;
            withAlt(() => {
              const hangar = buildHangar(prog, rec);
              const fx = new Fx(hangar.scene, { horror: otherIdx === 1, maxLit: 300, maxGlow: 400, lights: false, px: app.px });
              app._hangars[other] = { hangar, fx, prog, rec };
            });
            yield;
            if (stale()) { app._altLayerWarming = false; return; }
          }
          altH = app._hangars[other].hangar;
          if (!app._mechs[other]) {
            const m = withAlt(() => new Mech(app.save.loadout, app.save.paint, { defer: true, noWires: otherIdx === 0 }));
            const it = m.buildSteps();
            for (;;) {
              const r = withAlt(() => it.next());
              if (r.done) break;
              yield;
              if (stale()) { m.dispose(); app._altLayerWarming = false; return; }
            }
            m.deferWires = true;
            app._mechs[other] = { m, key: app._mechKey() };
            yield;
            if (stale()) { app._altLayerWarming = false; return; }
          }
          const om = app._mechs[other].m;
          if (om.root.parent !== altH.anchor) {
            altH.anchor.add(om.root);
            om.place(0, 0, 0);
            for (let k = 0; k < 4; k++) {
              withAlt(() => om.update(0, { x: 0, z: 0, y: 0, heading: 0, aim: 0, vx: 0, vz: 0 }));
              yield;
              if (stale()) { app._altLayerWarming = false; return; }
            }
          }
        } catch (e) { report('hub:altWarm', e); app._altLayerWarming = false; return; }
        if (stale()) { app._altLayerWarming = false; return; }
        if (altH && !altH._compiled && app.px && app.px.compileSceneAsync) {
          if (app.px.lights && app.px.lights.twin) app.px.lights.twin(altH.scene);
          app.px.compileSceneAsync(altH.scene).then(() => {
            altH._compiled = true;
            if (app.px.renderer) warm.pin(app.px.renderer);
            app._altLayerWarming = false;
          }, () => { app._altLayerWarming = false; });
        } else {
          app._altLayerWarming = false;
        }
      }, { label: 'alt-layer-warm', owner: 'alt-layer-warm', priority: 0 });
    }, 650);
  }
  _hangarView() {
    const prog = MISSIONS.filter((q) => this.save.missions[q.id]?.cleared).length;
    const rec = this.save.recovered || 0;
    if (!this.hangar || this.hangarTheme !== Theme.name) {
      this._buildHangar();
    } else if (this.hangarProg !== prog || this.hangarRec !== rec) {
      this.hangarProg = prog;
      this.hangarRec = rec;
      const cached = this._hangars[Theme.name];
      if (cached) { cached.prog = prog; cached.rec = rec; }
      if (this.hangar.setProgress) this.hangar.setProgress(prog, rec);
      this.px._shSeen.delete(this.hangar.scene);
      this.px.renderer.shadowMap.needsUpdate = true;
    }
    this._syncShowMech();
    if (this.showMech.root.parent !== this.hangar.anchor) { this.hangar.anchor.add(this.showMech.root); this.showMech.place(0, 0, 0); }
    this._photoReturn = null;
    if (this.photo) { this.px.setAngles(this.photo.yaw0, this.photo.elev0); this.photo = null; }
    else this.px.setAngles(Math.PI / 4, (30 * Math.PI) / 180);
    this.px.setGrade(null);
    this.px._todFresh = 0;
    if (this.px.lights) {
      this.px.lights.clear();
      this.px.lights.bind(this.hangar.scene);
      if (this.hangar && this.hangar.bindLights) this.hangar.bindLights(this.px.lights);
    }
    this.px.applyLook(this.hangar.look ? { ...LOOKS[Theme.name], ...this.hangar.look } : LOOKS[Theme.name]);
    this.px.fx.hurt = 0;
    if (this.px.renderer) warm.pin(this.px.renderer);
    if (this.hangar && !this.hangar._compiled && this.px.renderer) {
      this.hangar._compiled = true;
      this.hangar._psoWarmed = true;
      for (let k = 0; k < 4; k++) {
        this.showMech.update(0, { x: 0, z: 0, y: 0, heading: 0, aim: 0, vx: 0, vz: 0 });
      }
      this.hangar.scene.updateMatrixWorld(true);
      if (this.px.warmDraw) this.px.warmDraw(this.hangar.scene, -1, false, false);
    }
    this._scheduleAltLayerWarm();
  }

  // ---------------- flow ----------------
  playVignette(id = 'intro', onDone = () => this.gotoTitle({ fromIntro: true }), opts = {}) {
    this._prewarmGen++;
    this._endBattle();
    if (this.vignette) { this.vignette.dispose(); this.vignette = null; }
    this.titleFade = 1;
    this.state = 'vignette';
    this.ui.hideHud();
    this.vignette = new VignetteStage(this, id, () => { this.vignette = null; if (onDone) onDone(); }, opts);
    if (opts && opts.prewarmTitle && !this.hold) this._startIntroPrewarm();
  }
  _warmHangarAsync() {
    if (!this.hangar || this.hangar._compiled || this._hangarWarming || !this.px || !this.px.compileSceneAsync) return Promise.resolve();
    this._hangarWarming = true;
    const h = this.hangar;
    if (this.px.lights && this.px.lights.twin) this.px.lights.twin(h.scene);
    return this.px.compileSceneAsync(h.scene).then(() => {
      this._hangarWarming = false;
      h._compiled = true;
      if (this.px.renderer) warm.pin(this.px.renderer);
    }, () => { this._hangarWarming = false; });
  }
  _ensureTitleAlt(prog) {
    const altTheme = Theme.idx ? 'cozy' : 'horror';
    const key = altTheme + ':' + prog + ':' + JSON.stringify([this.save.loadout, this.save.paint, this.save.tiers]);
    if (this.dioAlt && this.altMech && this._altKey === key) return;
    const kn = Theme.name, ki = Theme.idx;
    Theme.name = altTheme; Theme.idx = ki ? 0 : 1;
    try {
      if (!this.dioAlt) {
        this.dioAlt = buildDiorama(prog);
        if (this.px.lights && this.px.lights.twin) this.px.lights.twin(this.dioAlt.scene);
      }
      if (this.altMech) { this.altMech.dispose(); this.altMech = null; }
      this.altMech = new Mech(this.save.loadout, this.save.paint);
      this.dioAlt.anchor.add(this.altMech.root);
      this.altMech.place(0, 0, 0);
      for (let k = 0; k < 5; k++) {
        this.altMech.update(0, { x: 0, z: 0, y: 0, heading: 0, aim: 0, vx: 0, vz: 0 });
      }
      this.dioAltLook = this.dioAlt.look ? { ...LOOKS[Theme.name], ...this.dioAlt.look } : LOOKS[Theme.name];
      this._altKey = key;
    } catch (e) { report('title:altMech', e); this.altMech = null; }
    finally { Theme.name = kn; Theme.idx = ki; setTiers(this.save.tiers); }
  }
  _startIntroPrewarm() {
    const gen = this._prewarmGen;
    const atBoot = !!document.getElementById('boot');
    if (atBoot) this._bootHold = true;
    const run = async () => {
      if (gen !== this._prewarmGen || this.state !== 'vignette' || this.hold) return;
      const broke = !!this.save.broke;
      const prog = MISSIONS.filter((q) => this.save.missions[q.id]?.cleared).length;
      if (this._mechTheme !== Theme.name) {
        this._mechTheme = Theme.name;
        this.showMech.setLoadout(this.save.loadout);
        this.previewKey = '';
      }
      if (!this.diorama || this.dioTheme !== Theme.name || this.dioBroke !== broke || this.dioProg !== prog) {
        if (this.diorama) this.diorama.dispose();
        if (this.dioAlt) { this.dioAlt.dispose(); this.dioAlt = null; this._dioAltReady = false; this._altKey = ''; }
        this.diorama = buildDiorama(prog);
        this.dioTheme = Theme.name; this.dioBroke = broke; this.dioProg = prog;
      }
      if (this.px.lights && this.px.lights.twin) this.px.lights.twin(this.diorama.scene);
      if (this.showMech.root.parent !== this.diorama.anchor || !this.diorama._settled) {
        this.diorama.anchor.add(this.showMech.root);
        this.showMech.place(0, 0, 0);
        for (let k = 0; k < 5; k++) {
          this.showMech.update(0, { x: 0, z: 0, y: 0, heading: 0, aim: 0, vx: 0, vz: 0 });
        }
        this.diorama._settled = true;
      }
      const dio = this.diorama;
      if (broke && !this._dioAltReady) this._ensureTitleAlt(prog);
      if (!dio._compiled) {
        await this.px.compileSceneAsync(dio.scene);
        if (broke && this.dioAlt && !this._dioAltReady) {
          await this.px.compileSceneAsync(this.dioAlt.scene);
        }
        if (gen === this._prewarmGen && this.px.warmDraw) {
          const savedLook = this.px._look;
          this.px.warmDraw(dio.scene, -1, false, true);
          if (broke && this.dioAlt && !this._dioAltReady) {
            this.px.warmDraw(this.dioAlt.scene, -1, false, true);
            this._dioAltReady = true;
          }
          if (savedLook) this.px.applyLook(savedLook);
        }
        dio._compiled = true;
        if (this.px.renderer) warm.pin(this.px.renderer);
      } else if (broke && this.dioAlt && !this._dioAltReady) {
        await this.px.compileSceneAsync(this.dioAlt.scene);
        if (gen === this._prewarmGen && this.px.warmDraw) {
          const savedLook = this.px._look;
          this.px.warmDraw(this.dioAlt.scene, -1, false, true);
          if (savedLook) this.px.applyLook(savedLook);
        }
        this._dioAltReady = true;
        if (this.px.renderer) warm.pin(this.px.renderer);
      }
      if (gen !== this._prewarmGen) return;
      if (atBoot && this.hangar && !this.hangar._psoWarmed) {
        const h = this.hangar, prevP = this.showMech.root.parent;
        h.anchor.add(this.showMech.root);
        await this._warmHangarAsync();
        if (gen === this._prewarmGen && this.px.warmDraw) {
          const savedLook = this.px._look;
          this.px.warmDraw(h.scene, -1, false, true);
          if (savedLook) this.px.applyLook(savedLook);
          h._psoWarmed = true;
        }
        if (prevP && this.showMech.root.parent === h.anchor) prevP.add(this.showMech.root);
      }
      if (gen !== this._prewarmGen) return;
      if (atBoot) await warmThumbAsync();
      setTimeout(() => {
        if (gen === this._prewarmGen && (this.state === 'vignette' || this.state === 'title') && !this.hold) {
          this._warmHangarAsync();
        }
      }, 120);
    };
    const p = new Promise((res) => setTimeout(res, atBoot ? 16 : 80)).then(run).catch((e) => report('intro:prewarm', e)).finally(() => {
      if (this._bootHold) {
        this._bootHold = false;
        this.last = performance.now();
      }
    });
    if (atBoot) this._bootReady = p;
  }
  gotoTitle(opts) {
    const fromIntro = !!(opts && opts.fromIntro), returning = !fromIntro && !!(opts && opts.returning);
    const atBoot = !this.hold && !fromIntro && !returning && !this._bootReady && typeof document !== 'undefined' && !!document.getElementById('boot');
    if (atBoot) this._bootHold = true;
    this._prewarmGen++;
    this._doorPush = 0;
    this._endBattle();
    if (this.vignette) { this.vignette.dispose(); this.vignette = null; }
    this.state = 'title';
    const prevMech = this.showMech;
    this._syncShowMech();
    this.previewKey = '';
    if (this.showMech !== prevMech && this.diorama) this.diorama._settled = false;
    this._photoReturn = null;
    if (this.photo) { this.px.setAngles(this.photo.yaw0, this.photo.elev0); this.photo = null; }
    else this.px.setAngles(Math.PI / 4, (30 * Math.PI) / 180);
    this.px.setGrade(null);
    this.px._todFresh = 0;
    this.px.fx.hurt = 0;
    if (this.px.renderer) warm.pin(this.px.renderer);
    this._titleScene({ fromIntro, returning, atBoot });
    if (atBoot) {
      const gen = this._prewarmGen;
      this._bootReady = (async () => {
        await new Promise((r) => setTimeout(r, 16));
        if (gen !== this._prewarmGen || this.state !== 'title') return;
        if (this.diorama && !this.diorama._psoWarmed && this.px.compileSceneAsync) {
          await this.px.compileSceneAsync(this.diorama.scene);
          if (this.px.warmDraw) this.px.warmDraw(this.diorama.scene, -1, false, true);
          this.diorama._compiled = true;
          this.diorama._psoWarmed = true;
        }
        if (this.hangar && !this.hangar._psoWarmed) {
          const h = this.hangar, prevP = this.showMech.root.parent;
          h.anchor.add(this.showMech.root);
          await this._warmHangarAsync();
          if (this.px.warmDraw) {
            const savedLook = this.px._look;
            this.px.warmDraw(h.scene, -1, false, true);
            if (savedLook) this.px.applyLook(savedLook);
            h._psoWarmed = true;
          }
          if (prevP) prevP.add(this.showMech.root);
        }
        await warmThumbAsync();
        if (this.px.renderer) warm.pin(this.px.renderer);
      })().catch((e) => report('boot:titleWarm', e)).finally(() => {
        if (this._bootHold) { this._bootHold = false; this.last = performance.now(); }
      });
    } else if (!this.hold && this.hangar && !this.hangar._compiled) {
      const gen = this._prewarmGen;
      setTimeout(() => { if (gen === this._prewarmGen && this.state === 'title') this._warmHangarAsync(); }, 400);
    }
    this._scheduleAltLayerWarm();
    this._titleCalm = 3.0;
    this.px.fx.flash = 0;
    if (!returning) this.px.fx.glitch = 0;
    this.titleFade = 1;
    this.px.fx.fade = 1;
    this.camShift = this.ui.settingsOpen ? 3.8 : 2.65;
    const baseVh = this.diorama ? 11.45 : 8.4;
    const noMotion = !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.px.viewHeight = !this.hold && !noMotion ? baseVh * (fromIntro ? 1.07 : 1.042) : baseVh;
    this.camY = 2.1;
    this.ui.hideHud();
    if (fromIntro && this.ui.dawnVeil) this.ui.dawnVeil();
    this.ui.showTitle(fromIntro, returning);
    this.audio.setMusic(Theme.name + '-hub', fromIntro ? { fadeIn: 2.4, delay: 0.35 } : undefined);
  }
  startGame() {
    this.audio.init();
    this.audio.play('doorIn');
    this._doorPush = 1;
    if (this.showMech) this.showMech.sq = 0.12;
    if (this.diorama && this.diorama.flourish) this.diorama.flourish();
    this.ui.doorTransition('in', () => {
      this._doorPush = 0;
      this.titleFade = 1;
      this.px.fx.fade = 1;
      if (!this.save.started) {
        this.save.started = true; this.saveNow();
        this._hangarView();
        this.state = 'hub';
        this._snapHubCam = true;
        this.ui.clearScreen();
        this.ui.dialogue('intro', () => this.gotoHub('hangar'));
      } else {
        this.gotoHub('hangar');
      }
    });
  }
  gotoHub(tab) {
    this._prewarmGen++;
    this._doorPush = 0;
    this.rangeMode = false; this.skipCine = false;
    if (this.ui && this.ui.build && this.ui.build.rangeClearDom) this.ui.build.rangeClearDom();
    this._endBattle();
    if (this.vignette) { this.vignette.dispose(); this.vignette = null; }
    this.titleFade = 1;
    this.px.fx.fade = 1;
    this.state = 'hub';
    this._snapHubCam = true;
    this._syncShowMech();
    this._hangarView();
    this.showMech.hurt = 0;
    this.showMech.flash = 0;
    this.previewKey = '';
    this.ui.hideHud();
    this.ui.showHub(tab);
    this.audio.setMusic(Theme.name + '-hub');
  }
  // The title screen's diorama: the frame idling in a slice of market street. After the break the other layer slips through it.
  _titleScene(opts) {
    const fromIntro = !!(opts && opts.fromIntro), returning = !!(opts && opts.returning);
    const broke = !!this.save.broke;
    const prog = MISSIONS.filter((q) => this.save.missions[q.id]?.cleared).length;
    // Fast swap when toggling layer on Title and `dioAlt` already holds the target layer's plaza at the same progress!
    if (broke && this.diorama && this.dioAlt && this.dioTheme !== Theme.name && this.dioBroke === broke && this.dioProg === prog) {
      if (this.showMech && this.diorama.anchor === this.showMech.root.parent) this.diorama.anchor.remove(this.showMech.root);
      if (this.altMech && this.dioAlt.anchor === this.altMech.root.parent) this.dioAlt.anchor.remove(this.altMech.root);
      const tmp = this.diorama;
      this.diorama = this.dioAlt;
      this.dioAlt = tmp;
      this.dioTheme = Theme.name;
      this.diorama._settled = false;
      this.diorama._compiled = true;
      this._altKey = '';
    } else if (!this.diorama || this.dioTheme !== Theme.name || this.dioBroke !== broke || this.dioProg !== prog) {
      if (this.diorama) this.diorama.dispose();
      if (this.dioAlt) { this.dioAlt.dispose(); this.dioAlt = null; this._dioAltReady = false; this._altKey = ''; }
      this.diorama = buildDiorama(prog); this.dioTheme = Theme.name; this.dioBroke = broke; this.dioProg = prog;
    }
    if (!broke && this.altMech) { this.altMech.dispose(); this.altMech = null; this._dioAltReady = false; this._altKey = ''; }
    if (broke) {
      if (fromIntro && !this.hold && !this._dioAltReady) {
        const gen = this._prewarmGen;
        setTimeout(() => {
          if (gen !== this._prewarmGen || this.state !== 'title' || !this.save.broke) return;
          this._ensureTitleAlt(prog);
          if (this.dioAlt && this.px.compileSceneAsync) {
            this.px.compileSceneAsync(this.dioAlt.scene).then(() => {
              this._dioAltReady = true;
              if (this.px.renderer) warm.pin(this.px.renderer);
            });
          } else this._dioAltReady = true;
        }, 320);
      } else {
        const prevKey = this._altKey;
        this._ensureTitleAlt(prog);
        if (!this._dioAltReady || prevKey !== this._altKey) {
          if (this.dioAlt && this.px.warmDraw) this.px.warmDraw(this.dioAlt.scene, -1, false, true);
          this._dioAltReady = true;
        }
      }
    }
    if (this.px.lights) {
      this.px.lights.clear();
      if (this.px.lights.twin) this.px.lights.twin(this.diorama.scene);
    }
    this.px.applyLook(this.diorama.look ? { ...LOOKS[Theme.name], ...this.diorama.look } : LOOKS[Theme.name]);
    if (this.showMech.root.parent !== this.diorama.anchor || !this.diorama._settled) {
      this.diorama.anchor.add(this.showMech.root); this.showMech.place(0, 0, 0);
      for (let k = 0; k < 5; k++) {
        this.showMech.update(0, { x: 0, z: 0, y: 0, heading: 0, aim: 0, vx: 0, vz: 0 });
      }
      this.diorama._settled = true;
    }
    if (!this.diorama._compiled) {
      if (opts && opts.atBoot) {
        // Defer GLSL + PSO warm to the async `_bootReady` pipeline behind `#boot`
      } else {
        this.diorama._compiled = true;
        this.diorama._psoWarmed = true;
        if ((this.hold || returning || !fromIntro) && this.px.warmDraw) {
          this.px.warmDraw(this.diorama.scene, -1, false, false);
        }
      }
    }
    this.px.renderer.shadowMap.needsUpdate = true;
    this.slipT = rand(6.5, 11); this.slip = 0; this.slipLen = 1;
  }

  // ---------------- photo mode (hangar) ----------------
  photoMode(on) {
    if (this.state !== 'hub') return;
    if (on && !this.photo) {
      this._photoReturn = null;
      this.photo = { vh: 8.5, y: 2.2, elev: this.px.elev, elev0: this.px.elev, yaw0: this.px.yaw, pose: 0 };
      this.previewPart(null);
      this.ui.showPhoto();
    } else if (!on && this.photo) {
      if (this.hold) this.px.setAngles(this.photo.yaw0, this.photo.elev0);
      else this._photoReturn = { yaw: this.photo.yaw0, elev: this.photo.elev0 };
      this.photo = null;
      this.ui._lastHubTab = '';
      this.ui.showHub();
    }
  }
  snap() {
    this.px.fx.flash = 0; this.px.render(this.hangar.scene, 0);
    try { this.canvas.toBlob((bl) => { if (!bl) return; const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = 'harvest-protocol-frame.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }, 'image/png'); } catch (e) { report('photo:save', e); }
    this.audio.play('equip'); if (!(this.px.reduce && this.px.reduce.flash)) this.px.fx.flash = 0.4;
    this.ui.toast(tx(['Say cheese! Saved to your downloads.', 'FRAME CAPTURED // SAVED']));
  }
  photoPose() {
    const m = this.showMech, n = (this.photo.pose = (this.photo.pose + 1) % 5);
    if (n === 0) { m.kick(1, 1.1); m.kick(-1, 1.1); } else if (n === 1) { if (m.victory) m.victory(); else m.emote('roar', 1.4); } else if (n === 2) m.flP = 0.34; else if (n === 3) { m.sq = 0.16; if (m.idleFlourish) m.idleFlourish(); } else { m.kick(1, 0.6); m.spin(1, 40); m.spin(-1, 40); }
    this.hangar.flourish(0.6);
  }
  // After the break the market never quite holds: now and then the war layer shows for a frame or two.
  _bleed(dt) {
    // Switched off: once mission 5 was cleared this flipped the whole picture to the war look for a frame or two every 20–46 s,
    // in the kitchen and on every mission. It read as the floor glitching, and the story now has the market kept on purpose.
    if (this.bleedN > 0) { this.bleedN = 0; const b0 = this.battle; this.px.applyLook(b0 && this.state === 'battle' ? b0.world.look : LOOKS[Theme.name]); }
    return;
    // eslint-disable-next-line no-unreachable
    if (!this.save.broke || Theme.idx || this.paused) return;
    const b = /** @type {any} */ (this.battle), inHub = this.state === 'hub' || this.state === 'title';
    const inFight = this.state === 'battle' && b && b.state === 'play' && !b.flip && !(b.leak > 0);
    if (this.bleedN > 0) { if (--this.bleedN <= 0) this.px.applyLook(b && this.state === 'battle' ? b.world.look : LOOKS[Theme.name]); return; }
    if (!inHub && !inFight) return;
    const bt = (this.bleedT ?? rand(12, 26)) - dt;
    this.bleedT = bt;
    if (bt > 0) return;
    this.bleedT = rand(20, 46);
    this.ui.bleed();
    if (!(this.px.reduce && this.px.reduce.flash)) { this.px.applyLook(LOOKS.horror); this.bleedN = Math.random() < 0.5 ? 1 : 2; }
  }
  // The frame just drawn, as the results postcard. The copy is taken now (it must be this frame); the JPEG is encoded off the
  // main thread (toBlob), because a synchronous toDataURL cost a frame 20-30 ms mid-fight (docs/PERFORMANCE.md).
  _grab(cine) {
    const want = cine.want, cap = cine.wantCap; cine.want = 0;
    try {
      const W = this.canvas.width, H = this.canvas.height; let sw = W, sh = (W * 9) / 16; if (sh > H) { sh = H; sw = (H * 16) / 9; }
      const c = this._grabC || (this._grabC = Object.assign(document.createElement('canvas'), { width: 480, height: 270 }));
      const g = this._grabG || (this._grabG = c.getContext('2d'));
      if (!g) return;
      const finish = () => c.toBlob((blob) => {
        if (!blob || want < cine.best) return; // a better shot was kept while this one was encoding
        const old = cine.postcard, pend = [cine.want, cine.wantCap]; // a shot chosen since then, still waiting for its frame
        cine.want = want; cine.wantCap = cap; cine.took(URL.createObjectURL(blob));
        if (pend[0] > cine.best) { cine.want = pend[0]; cine.wantCap = pend[1]; }
        if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
      }, 'image/jpeg', 0.84);
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(this.canvas, Math.round((W - sw) / 2), Math.round((H - sh) / 2), Math.max(1, Math.round(sw)), Math.max(1, Math.round(sh))).then((bmp) => {
          g.imageSmoothingEnabled = false; g.drawImage(bmp, 0, 0, 480, 270); bmp.close(); finish();
        }, () => {});
      } else { g.imageSmoothingEnabled = false; g.drawImage(this.canvas, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, 480, 270); finish(); }
    } catch (e) { /* no postcard this time */ }
  }

  nextMissionId() {
    for (let i = 0; i < MISSIONS.length; i++) if (!this.save.missions[MISSIONS[i].id]?.cleared) return MISSIONS[i].id;
    return MISSIONS[MISSIONS.length - 1].id;
  }

  // ---------------- hangar actions ----------------
  // Saved builds: four slots holding a whole outfit (parts, paint, driver, extras).
  saveBuild(i) {
    const s = this.save; s.builds = s.builds || [];
    s.builds[i] = { loadout: { ...s.loadout }, paint: { ...s.paint }, pilot: s.pilot, exts: [...s.exts] };
    this.audio.play('buy'); this.saveNow(); this.ui.toast(tx(['Outfit ' + (i + 1) + ' kept.', 'BUILD ' + (i + 1) + ' SAVED'])); this.ui.renderHub();
  }
  outfitFlourish() {
    const m = this.showMech;
    if (!m || !this.hangar) return;
    m.sq = 0.16;
    m.flP = 0.24;
    this.fitT = 0.7;
    this.fitSlot = 'core';
    if (!this.dragging) this.turn += 0.48;
    this.hangar.flourish(1);
    const hy = m.legs.hipY;
    if (this.hangarFx) {
      if (Theme.idx) {
        this.hangarFx.sparks(0, hy + 1.1, 0, 16, m.pal.G, 7.5);
        this.hangarFx.ring(0, 0, 0.5, 3.8, 0.34, m.pal.G, 2.2, 0.32);
        this.hangarFx.ring(0, 0, 0.4, 2.6, 0.28, m.pal.G, 1.5, hy + 1.2);
      } else {
        this.hangarFx._stars(0, hy + 1.2, 0, 11, 1.45);
        this.hangarFx._confetti(0, hy + 1.6, 0, 10, 4.4);
        this.hangarFx.ring(0, 0, 0.5, 3.8, 0.34, 0xffc0dc, 1.8, 0.32);
        this.hangarFx.ring(0, 0, 0.4, 2.5, 0.28, 0xffdfa0, 1.4, hy + 1.2);
      }
    }
    this.audio.play(Theme.idx ? 'tabsAck' : 'chime', { vol: Theme.idx ? 0.52 : 0.32 });
  }
  loadBuild(i) {
    const s = this.save, b = s.builds && s.builds[i];
    if (!b) { this.audio.play('error'); this.ui.toast(tx(['Nothing kept there yet.', 'BUILD ' + (i + 1) + ' EMPTY'])); return; }
    for (const k of ALL_SLOTS) { const id = b.loadout[k]; if (id && PARTS[id] && s.owned.includes(id)) s.loadout[k] = id; }
    Object.assign(s.paint, b.paint || {});
    if (PILOTS[b.pilot] && s.owned.includes(b.pilot)) s.pilot = b.pilot;
    s.exts = (b.exts || []).filter((id) => EXTS[id] && s.owned.includes(id)).slice(0, extSlots(s.loadout));
    this.previewKey = ''; slices.clear('preview'); this.showMech.setPaint(s.paint); this.showMech.setLoadout(s.loadout); this.showMech.flash = 0.4;
    if (this._mechs[Theme.name]) this._mechs[Theme.name].key = this._mechKey();
    this.outfitFlourish();
    this.audio.play('equip'); this.saveNow(); this.ui.toast(tx(['Outfit ' + (i + 1) + ' on.', 'BUILD ' + (i + 1) + ' LOADED'])); this.ui.renderHub();
  }

  pickPart(slot, id) {
    const s = this.save, p = PARTS[id];
    if (!p) return;
    const pf = /** @type {any} */ (p);
    s.tiers = s.tiers || {}; setTiers(s.tiers);
    let grew = false;
    // clicking the part you are already wearing grows it into its next form
    if (pf.forms && s.owned.includes(id) && s.loadout[slot] === id) {
      const t = tierOf(id);
      if (t >= 3) { this.ui.toast(tx(['Fully grown!', 'MAX TIER'])); return; }
      const cost = tierCost(p, t);
      if (s.scrap < cost) { this.audio.play('error'); this.ui.toast(tx(['Growing costs ' + cost + ' coins.', 'UPGRADE COST ' + cost])); return; }
      s.scrap -= cost; s.tiers[id] = t + 1; setTiers(s.tiers); grew = true;
      this.audio.play('buy'); this.ui.toast(tx([pf.forms[t + 1] + '!', 'TIER ' + (t + 1) + ' // ' + pf.forms[t + 1]]));
    }
    if (!s.owned.includes(id)) {
      if (s.scrap < p.price) { this.audio.play('error'); this.ui.toast(tx(['Not enough coins!', 'INSUFFICIENT SCRAP'])); return; }
      s.scrap -= p.price; s.owned.push(id);
      this.audio.play('buy');
    }
    s.loadout[slot] = id;
    while (s.exts.length > extSlots(s.loadout)) s.exts.pop(); // a smaller body has fewer pockets
    this.audio.play('equip');
    this.saveNow();
    this.previewKey = '';
    slices.clear('preview');
    if (grew) this.showMech.setLoadout(s.loadout);
    else applyLoadoutFast(this.showMech, s.loadout);
    if (this._mechs[Theme.name]) this._mechs[Theme.name].key = this._mechKey();
    this.showMech.flash = 0.4;
    this.hangar.flourish(1); this.audio.play(Theme.idx ? 'tabsAck' : 'chime', { vol: Theme.idx ? 0.55 : 0.3 }); if (!Theme.idx) this.audio.play('purr', { vol: 0.5 });
    // fit check: the frame tries out whatever was just bolted on
    this.fitT = 1.0; this.fitSlot = slot;
    // the equip moment (step, below): the new part starts drawn back on its mount and is held there while the frame turns it to
    // the camera and the view closes on it; then it slides home, then the clamp and the lamp
    try { boltOn(this.showMech, slot); this.showMech.stwRelax = 0; } catch (e) { report('hangar:boltOn', e); /* pose only */ }
    this.equipHold = { slot, t: 0, at: -1 };
    if (['bl', 'br', 'tail', 'mantle', 'flair'].includes(slot)) this.userSpin = false;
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
      if (s.owned.includes(id) && s.exts.length >= extSlots(s.loadout)) { this.audio.play('error'); this.ui.toast(tx(['All your pockets are full. Take one out first, or wear a bigger body.', 'ALL SOCKETS IN USE'])); return; }
      if (!this._buyMod(id)) return;
      if (s.exts.length < extSlots(s.loadout)) { s.exts.push(id); this.audio.play('equip'); }
      else this.ui.toast(tx(['Bought! Take one out to make room.', 'ACQUIRED // NO FREE SOCKET']));
    }
    this.saveNow(); this.ui.renderHub();
  }
  previewPart(slot, id) {
    const lo = id && slot ? { ...this.save.loadout, [slot]: id } : this.save.loadout;
    const key = JSON.stringify(lo);
    if (key === this.previewKey) return;
    this.previewKey = key;
    slices.clear('preview');
    if (this.hold || canLoadoutFast(this.showMech, lo)) {
      applyLoadoutFast(this.showMech, lo);
      return;
    }
    const paint = { ...this.save.paint };
    const app = this;
    slices.add(function* () {
      const m = new Mech(lo, paint, { defer: true });
      yield* m.buildSteps();
      if (app.previewKey !== key || app.state !== 'hub') { m.dispose(); return; }
      for (let i = 0; i < 5; i++) {
        m.update(0, { x: 0, z: 0, y: 0, heading: app.turn || 0, aim: app.turn || 0, vx: 0, vz: 0 });
        yield;
        if (app.previewKey !== key || app.state !== 'hub') { m.dispose(); return; }
      }
      const old = app.showMech;
      const par = old && old.root ? old.root.parent : (app.hangar ? app.hangar.anchor : null);
      if (par) {
        if (old && old.root) par.remove(old.root);
        par.add(m.root);
      }
      if (old) old.dispose();
      m.deferWires = true;
      app.showMech = m;
      app._mechs[Theme.name] = { m, key: '' };
    }, { label: 'preview', owner: 'preview', priority: 2 });
  }
  setPaint(k, c) {
    this.save.paint[k] = c;
    this.saveNow();
    this.showMech.setPaint(this.save.paint);
    if (this._mechs[Theme.name]) this._mechs[Theme.name].key = this._mechKey();
    this.audio.play('equip');
  }

  // ---------------- missions ----------------
  launch(id) {
    const m = MISSION_BY_ID[id];
    if (!m || !computeStats(this.save.loadout).valid) { this.audio.play('error'); return; }
    if (this.ui.ghostHub) this.ui.ghostHub(true);
    this.ui.clearScreen();
    this.skipCine = false;
    if (!this.save.seen[id]) {
      this.ui.dialogue(id, () => { this.save.seen[id] = true; this.saveNow(); this._startBattle(m); });
    } else this._startBattle(m);
  }
  _startBattle(m, opts) {
    this._prewarmGen++;
    if (this._altWarmT) { clearTimeout(this._altWarmT); this._altWarmT = 0; }
    slices.clear('alt-layer-warm');
    this._altLayerWarming = false;
    this._autoDeploy = !!this._fromTestStart || !!(m && m.bare) || !!(opts && opts.retry);
    this._fromTestStart = false;
    const viaDoor = !!(opts && opts.viaDoor && !this.hold && this.ui && this.ui.doorTransition);
    const retryMode = opts && opts.retry ? (opts.boss ? 'retry-boss' : 'retry') : '';
    if (this.ui && !viaDoor) {
      this.ui._dwId = (this.ui._dwId || 0) + 1;
      const dw = this.ui.root && this.ui.root.querySelector('#door-wipe');
      if (dw) dw.remove();
    }
    const token = (this._loadN = (this._loadN || 0) + 1);
    this.state = 'loading';
    this.ready = false;
    if (viaDoor) {
      this.ui.doorTransition('range-in', () => {
        if (token === this._loadN) this._loadBattle(m, token, { viaDoor: true }).catch((err) => this._loadFailed(err));
      }, { holdOpen: true });
      return;
    }
    if (retryMode && !this.hold && this.ui && this.ui.passPreFade) {
      for (const n of this.ui.overlayEl.querySelectorAll('.overlay')) n.classList.add('ui-out');
      this.ui.passPreFade(retryMode);
      setTimeout(() => {
        if (token !== this._loadN) return;
        this.ui.fade(true, true);
        openLoading(this, m);
      }, 175);
      setTimeout(() => {
        if (token === this._loadN) this._loadBattle(m, token).catch((err) => this._loadFailed(err));
      }, 420);
      return;
    }
    // the frame on the hangar floor folds into its packed form before the screen goes (the same sequence it unfolds from on landing)
    const fold = this.state === 'hub' && this.showMech && !this.skipCine && (this.save.settings || {}).arrive !== 0 ? 520 : 0;
    if (fold) {
      try {
        document.querySelectorAll('.topbar, #bleft, #sheet, .left.orders, .right.odetail, .ocard, .ocol, .obar, .bgo').forEach((n) => {
          if (n instanceof HTMLElement) {
            n.style.transition = 'transform 0.2s ease, opacity 0.2s';
            n.style.opacity = '0';
            n.style.pointerEvents = 'none';
          }
        });
      } catch (e) { report('launch:hidePanels', e); }
      try {
        this.launchFold = new Unfold(this.showMech, 0.45, (n) => {
          if (n === 'arms') this.audio.play('equip', { vol: 0.5, pitch: 0.7 });
          else if (n === 'legs') this.audio.play('vent', { vol: 0.4 });
        }, -1);
      } catch (e) { this.launchFold = null; }
      setTimeout(() => { if (token === this._loadN && this.ui.passPreFade) this.ui.passPreFade(); }, Math.max(0, fold - 165));
      setTimeout(() => { if (token === this._loadN) { this.ui.fade(true, true); openLoading(this, m); } }, fold);
    } else {
      this.ui.fade(true, true);
      openLoading(this, m);
    }
    setTimeout(() => { if (token === this._loadN) this._loadBattle(m, token).catch((err) => this._loadFailed(err)); }, (m && m.bare && this.skipCine ? 30 : 380) + fold);
  }
  // The loading bar inside the fade screen (ui/loading.js, loading.css): real progress through the set-up steps, with the step's line.
  _loadBar(frac, key) {
    const f = clamp(frac, 0, 1);
    loadProgress(this, f, key);
    this.loadStep = key; this.loadFrac = f;
  }
  // Mission set-up, a step at a time behind the loading screen (docs/PERFORMANCE.md, rule 10): the page is handed back to the
  // browser between steps, the bar shows where it has got to, and the opening cannot begin until the level is built and
  // everything the mission can show has been compiled, uploaded and drawn once (core/warm.js).
  async _loadBattle(m, token, loadOpts) {
    this.loading = true; // from here until the screen opens nothing else draws: the hangar would take the light pool back (gfx/lights.js)
    const t0 = performance.now(), times = (this.loadTimes = /** @type {any} */ ({ steps: {} }));
    if (this.launchFold) { this.launchFold = null; try { stowClear(this.showMech); } catch (e) { report('launch:stowClear', e); /* already clear */ } }
    this._endBattle();
    this.ui.clearScreen();
    this._loadBar(0, 'start');
    await paint();
    const { Battle, followBattle } = await loadBattleDeps();
    if (token !== this._loadN) { this.loading = false; this._settleReady(false); return; }
    const b = new Battle(this, m, { stepped: true });
    this._loading = b;
    const bossData = BOSSES[m.obj && (m.obj.boss || (m.obj.type === 'giraffe' ? 'Giraffe' : m.obj.type === 'overmind' ? 'Overmind' : ''))];
    b.roster = warm.rosterOf(m, ENEMY_DEFS, [m.threats, HORDES[m.id], NESTS[m.id], MINI_CALLS[m.id], MINIBOSSES[m.id] && MINIBOSSES[m.id].base, bossData]);
    let key = 'start', prevEarlyKey = '';
    for (;;) {
      const ts = performance.now(), r = b.steps.next();
      times.steps[key] = Math.round(performance.now() - ts + (times.steps[key] || 0));
      if (r.done) break;
      key = r.value;
      const st = LOAD_STEPS[key] || [this.loadFrac || 0];
      this._loadBar(st[0], key);
      // what the step just finished built is drawn once now, once per stage transition, so the GPU compiles while the next stage runs (core/warm.js early)
      if (key !== prevEarlyKey && key !== 'warm' && key !== 'player' && key !== 'effects' && b.scene && !this.noWarm && (!this.hold || this.forceWarm)) {
        prevEarlyKey = key;
        times.early = (times.early || 0) + warm.early({ battle: b, scene: b.scene, px: this.px });
      }
      await paint();
      if (key === 'warm') {
        const tw = performance.now();
        slices.flush(); // whatever the set-up queued for later is built before the warm-up, so it is compiled and drawn with the rest
        // the HUD comes up now, under the loading screen, so its own warm-up (core/warmcss.js: page drawing, done by other GPU
        // threads) runs alongside the scene's instead of after it
        let cssP = null;
        if (!this.noWarm && (!this.hold || this.forceWarm)) { try { this.ui.showHud(b); this._hudFor = b; cssP = warmCss(this.ui).then((ms) => { times.css = ms; }, (err) => report('load:warmcss', err)); } catch (err) { report('load:showHud', err); } }
        if (!this.noWarm && (!this.hold || this.forceWarm)) { try { await warm.run({ battle: b, scene: b.scene, also: b._flipPre ? [b._flipPre.sb] : [], px: this.px, horror: Theme.idx === 1, mission: m, roster: b.roster }, (f) => this._loadBar(st[0] + (0.99 - st[0]) * f, 'warm')); } catch (err) { report('load:warm', err); } }
        if (cssP) await cssP;
        times.warm = Math.round(performance.now() - tw);
      }
      if (token !== this._loadN) { let q = b.steps.next(); while (!q.done) q = b.steps.next(); b.dispose(); warm.release(); this._loading = null; return; } // another start overtook this one
    }
    this._loading = null;
    this._loadBar(1, 'ready');
    this._readGate = false;
    const gateRes = await loadGate(this);
    if (token !== this._loadN || gateRes === 'abort') {
      slices.clear(b); b.dispose(); warm.release();
      if (gateRes === 'abort' && token === this._loadN) {
        this.loading = false; this._hudFor = null; this._settleReady(false);
        this.audio.play('doorOut');
        this.ui.doorTransition('abort', () => {
          dropLoading(); this.ui.fade(false); this.gotoHub('hangar');
        });
      }
      return;
    }
    this.battle = b;
    this.state = 'battle'; this.paused = false;
    this.input.captureKeys = true;
    this.canvas.style.cursor = '';
    if (this._hudFor !== b) this.ui.showHud(this.battle); // (already up when the warm-up ran)
    this._hudFor = null;
    if (b.cine && b.cine.fly) this.ui.nameCard(tx(m.name), tx(m.goal), b.cine.fly.T - 0.4, this._readGate ? 'open quiet' : 'open');
    this.audio.setMusic(Theme.name + (m.obj.type === 'giraffe' || m.obj.type === 'overmind' ? '-boss' : '-battle'));
    const closed = closeLoading(this); // the hand-off: card away, pod launches, the loading bed fades under the music
    this.ui.fade(false);
    if (loadOpts && loadOpts.viaDoor && !this.hold) {
      b.update(1 / 120, this.input);
      this.ui.updateHud(b, 1 / 120);
      if (this.rangeMode && this.ui.build && this.ui.build._rangeTick) this.ui.build._rangeTick(1 / 120);
      this.px.render(b.scene, 1 / 60, null);
      if (this.ui.releaseDoor) this.ui.releaseDoor();
    } else if (!this.skipCine && !this.hold) { b.update(1 / 120, this.input); this.ui.updateHud(b, 1 / 120); followBattle(this.audio, b, 1 / 120, this.px); this.px.render(b.scene, 1 / 60, null); await closed; for (let i = 0; i < 4; i++) { b.update(1 / 120, this.input); this.ui.updateHud(b, 1 / 120); this.px.render(b.scene, 1 / 120, null); await paint(); } if (token !== this._loadN) { b.dispose(); warm.release(); return; } }
    this.loading = false;
    if (this.query.get('god')) { this.battle.player.maxHp = this.battle.player.hp = 99999; }
    times.total = Math.round(performance.now() - t0);
    this.last = performance.now(); // the first frame of the mission is an ordinary step
    this.ready = true; this._settleReady(true);
  }
  // Resolves true when the mission being loaded is running (false if its set-up failed); at once when one already is.
  whenReady() {
    if (this.state !== 'loading' && !this.loading) return Promise.resolve(!!(this.battle && this.ready));
    return new Promise((res) => { (this._readyWait = this._readyWait || []).push(res); });
  }
  _settleReady(ok) { const L = this._readyWait; this._readyWait = null; if (L) for (const res of L) res(ok); }
  // A throw while a mission was being set up: say so and go back to the hangar, instead of leaving the loading screen up for good.
  _loadFailed(err) {
    report('load', err);
    this.loading = false; this._loading = null; this._settleReady(false);
    try { warm.release(); } catch (e) { /* nothing held */ }
    try { dropLoading(); } catch (e) { /* nothing up */ }
    try { if (this.ui && this.ui.releaseDoor) this.ui.releaseDoor(); } catch (e) { /* nothing up */ }
    try { this.ui.fade(false); this.gotoHub('missions'); toast(w('That order could not be set up. Nothing was lost; try it again.', 'MISSION SET-UP FAILED. NOTHING WAS LOST. TRY AGAIN.')); } catch (e) { report('load:recover', e); }
  }
  _endBattle() {
    if (!this.battle) return;
    slices.clear(this.battle); // work it had queued for later frames
    this.battle.dispose();
    try { warm.release(); } catch (e) { report('warm:release', e); }
    this.battle = null;
    if (this.ui) { this.ui._mapBake = null; this.ui._ha = {}; } // (_ha: the HUD's last readings, which name the boss it last showed)
    this.input.captureKeys = false;
    this.px.fx.glitch = 0; this.px.fx.flash = 0; this.px.fx.hurt = 0;
  }
  // Switch between the market layer and the war layer (hangar only; a mission keeps the layer it started in).
  toggleLayer() {
    if (this.state !== 'hub' && this.state !== 'title') return;
    if (!this.save.broke && !this.save.finished && this.save.theme !== 'horror') return; // until the broadcaster falls (mission 5) there is only the market: the key cannot spoil the break
    const wasWar = Theme.idx === 1, onTitle = this.state === 'title';
    const n = Theme.name === 'horror' ? 'cozy' : 'horror';
    this.audio.play('glitch', { vol: 0.38 });
    this.ui.layerTransition(wasWar, () => {
      this.save.theme = n; setTheme(n); this.saveNow();
      this.px.fx.glitch = Math.max(this.px.fx.glitch, 0.42);
      if (onTitle) this.gotoTitle({ returning: true });
      else this.gotoHub(this.ui.hubState.tab || 'hangar');
      this.showMech.flash = 0.36;
    });
  }

  togglePause(force) {
    if (this.state !== 'battle') return;
    this.paused = force ?? !this.paused;
    if (this.paused) { this.ui.showPause(); this.audio.stopLoops(); } else this.ui.hidePause();
    this.audio.suspend(this.paused); // sound stops with the game; the pause menu's own clicks are silent by design
    this.input.endFrame();
  }
  abortMission() {
    this.paused = false;
    this.audio.suspend(false);
    this.audio.play('doorOut');
    this.ui.doorTransition('abort', () => { this.gotoHub('missions'); });
  }
  retry(o) {
    if (this.rangeMode && this.battle && this.ui.build && this.ui.build.rangeReset) {
      this.paused = false; this.ui.hidePause(); this.audio.suspend(false); this.ui.build.rangeReset(); return;
    }
    const m = this.battle?.mission || this.lastMission, atBoss = !!(o && o.boss && m);
    this.atBoss = atBoss ? m.id : null;
    this.paused = false;
    this.audio.suspend(false);
    if (this.hold) this.ui.clearScreen();
    this.ui.hideHud();
    this._noFlyin = true;
    if (m) this._startBattle(m, { retry: true, boss: atBoss });
  }

  endMission(r) {
    if (!this.battle) return;
    const m = this.battle.mission, s = this.save;
    r.stats.scrap = Math.round(r.stats.scrap);
    this.lastMission = m;
    this.state = 'result';
    this.input.captureKeys = false;
    this.audio.stopLoops();
    this.ui.hideHud();
    const lines = [];
    let total = 0;
    if (Theme.idx && r.stats && r.stats.recovered > 0) s.recovered = (s.recovered || 0) + r.stats.recovered; // pilots brought back alive: the bay's cots fill up
    if (r.win) {
      const first = firstClear(s, m.id), dPay = diffFor(DIFFICULTY, s).pay; r.first = first; // (kept on the result: the card names the mission a first clear opens) second service counts each mission as new once; harder settings pay more (data/economy.js)
      const base = Math.round(m.reward * ECON.payout * (first ? 1 : ECON.repeat) * dPay);
      if (dPay !== 1) lines.push({ k: secondOn(s) ? tx(ECONOMY.second.name) : tx(['How it was served', 'Difficulty']), v: '×' + dPay.toFixed(2).replace(/0$/, ''), mute: true });
      lines.push({ k: first ? tx(['Order complete', 'Objective complete']) : tx(['Repeat order', 'Repeat sortie']), v: '+' + base }); total += base;
      if (m.par && r.time <= m.par) { const b = Math.round(base * ECON.par); lines.push({ k: tx(['Served hot', 'Under par time']) + ` (${fmtTime(r.time)})`, v: '+' + b }); total += b; }
      else lines.push({ k: tx(['Time', 'Time']), v: fmtTime(r.time), mute: true });
      // staying healthy pays once: the better of the two, not both (a sturdy build used to collect twice)
      if (r.hpFrac >= 0.92) { const b = Math.round(base * ECON.flawless); lines.push({ k: tx(['Not a crumb out of place', 'Flawless sortie']), v: '+' + b }); total += b; }
      else if (r.hpFrac >= 0.6) { const b = Math.round(base * ECON.hull); lines.push({ k: tx(['Spotless apron', 'Hull integrity']) + ` (${Math.round(r.hpFrac * 100)}%)`, v: '+' + b }); total += b; }
      { const ms = r.stats.mess || 0; if (ms <= 6) { const b = Math.round(base * 0.08); lines.push({ k: tx(['Left the place tidy', 'Minimal collateral']), v: '+' + b }); total += b; } else if (ms >= 40) { const b = Math.round(base * Math.min(0.12, 0.04 + ms * 0.0006)); lines.push({ k: tx(['Cleaning bill', 'Collateral charge']) + ` (${ms})`, v: '-' + b }); total -= b; } else lines.push({ k: tx(['Mess made', 'Collateral']), v: ms, mute: true }); }
      { const sd = r.stats.side;
        if (sd) lines.push({ k: tx(['Extra credit: ', 'Secondary: ']) + sd.name, v: sd.done ? '+' + (r.stats.sideBonus || sd.reward || 0) + tx([' (in tips)', ' (in salvage)']) : tx(['missed', 'FAILED']), mute: true });
        if (r.stats.secret) lines.push({ k: tx(['Found the hidden pantry', 'Sealed cache breached']), v: '\u2605', mute: true });
        if (Number.isFinite(r.stats.tidy)) lines.push({ k: tx(['Stalls still standing', 'Structures intact']), v: Math.round(r.stats.tidy) + '%', mute: true }); }
      lines.push({ k: tx(['Tips collected', 'Salvage recovered']), v: '+' + r.stats.scrap }); total += r.stats.scrap;
      { const fl = fieldFloor(m, dPay); if (r.stats.scrap < fl) { const b = fl - r.stats.scrap; lines.push({ k: tx(['Swept up afterwards', 'Site sweep']), v: '+' + b }); total += b; } } // a quiet mission still pays a fair share from the floor
      { // things given for play (data/economy.js): each mission's five reward slots, and its challenge cards
        const nameOf = (id) => { const it = PARTS[id] || MODS[id]; return it ? tx(it.name) : id; };
        let got = []; try { got = grantRewards(s, m, r); } catch (e) { got = []; }
        for (const g of got) lines.push({ k: tx(['A present: ', 'AWARDED: ']) + nameOf(g.id), v: g.dupe ? '+' + g.coins + tx([' (you had one)', ' (DUPLICATE)']) : '★', gift: g.id });
        let cards = []; try { cards = scoreCards(s, m, r, ECON.payout); } catch (e) { cards = []; }
        for (const c of cards) lines.push({ k: tx(['Card: ', 'CHALLENGE: ']) + tx(CARDS[c.id].name), v: '+' + c.coins, card: c.id });
        { let cardTot = 0; for (const mk in s.cards || {}) if (Array.isArray(s.cards[mk])) cardTot += s.cards[mk].length;
          const tr = grantTrophyStyle(s, m, r, cardTot);
          for (const t of tr) lines.push({ k: tx(['Trophy hat: ', 'TROPHY ISSUED: ']) + nameOf(t.id), v: '★', gift: t.id }); }
        if (first) { const tp = nextTopping(s); if (tp) { s.tops = [...(s.tops || []), tp.id]; lines.push({ k: tx(['For the road: ', 'ISSUED: ']) + tx(tp.name), v: '★', top: tp.id }); } } // a first clear hands over one topping, drink or side (data/toppings.js)
        r.rewards = got; r.cards = cards; noteClear(s, m.id);
      }
      lines.push({ k: tx(['Sleepers sent home', 'Frames silenced']), v: r.stats.kills, mute: true }); if (Theme.idx) lines.push({ k: 'Pilots recovered alive', v: r.stats.recovered || 0, mute: true });
      const prev = s.missions[m.id]?.best;
      const bestDiff = /** @type {0 | 1 | 2} */ (Math.max(s.missions[m.id]?.diff ?? -1, [0, 1, 2].includes(s.settings.diff) ? s.settings.diff : 1));
      s.missions[m.id] = { cleared: true, best: prev ? Math.min(prev, r.time) : r.time, side: !!(s.missions[m.id]?.side || r.stats.sideBonus), diff: bestDiff }; // side: the side objective has been done at least once (shown on the mission list)
    } else {
      const sal = Math.round(r.stats.scrap * ECON.loseKeep);
      lines.push({ k: tx(['Tips kept', 'Salvage retained']), v: '+' + sal }); total += sal;
      lines.push({ k: tx(['Sleepers sent home', 'Frames silenced']), v: r.stats.kills, mute: true }); if (Theme.idx) lines.push({ k: 'Pilots recovered alive', v: r.stats.recovered || 0, mute: true });
    }
    s.scrap += total;
    const prevLast = s.last || {};
    s.last = { id: m.id, win: !!r.win, time: Math.round(r.time), hp: +(r.hpFrac || 0).toFixed(2), kills: r.stats.kills, par: !!(r.win && m.par && r.time <= m.par), fails: r.win ? 0 : (prevLast.id === m.id && !prevLast.win ? (prevLast.fails || 1) + 1 : 1), total };
    s.totals = s.totals || { kills: 0, time: 0, sorties: 0, earned: 0 };
    s.totals.kills += r.stats.kills; s.totals.time += Math.round(r.time); s.totals.sorties++; s.totals.earned += total;
    if (this.hold) this.saveNow(); else this.saveSoon();
    const sub = r.win ? tx(m.name) : tx(r.failText || ['The Cater-Frame needs a lie down.', 'War-frame lost. Pilot recovered.']);
    this.audio.mood = r.win ? 1 : -1; this.audio.setMusic(Theme.name + '-debrief'); // a slow version of the mission's tune under the result: brighter for a win, lower for a loss
    const cn = this.battle.cine;
    const why = (() => { try { const B = this.battle, P = B && B.player; if (r.win || !B || !P) return {}; let near = null, nd = 1e9; for (const e of B.enemies) { if (!e.alive || !e.def || !e.def.name) continue; const d = Math.abs(e.x - P.x) + Math.abs(e.z - P.z); if (d < nd) { nd = d; near = e; } } return { cause: near && nd < 40 ? tx(['Closest at the end: ', 'Closest hostile at the end: ']) + tx(near.def.name) : '', progress: B.obj && B.obj.text ? B.obj.text + (B.obj.progress != null ? ' (' + Math.round(B.obj.progress * 100) + '%)' : '') : '' }; } catch (e) { return {}; } })();
    this.ui.showResult({ id: m.id, first: !!(r.win && r.first), rewards: r.rewards || [], cards: r.cards || [], ...why, win: r.win, lines, total, sub, stats: r.stats, bossTip: r.bossTip || null, postcard: r.win && cn ? cn.postcard : null, cap: cn ? cn.cap : null }, () => this._afterResult(m, r));
  }
  _canAutoVignette() {
    return !this.skipCine && !this.hold && !(typeof navigator !== 'undefined' && navigator.webdriver);
  }
  _afterResult(m, r) {
    if (r.win && m.breaksReality && this.save.theme === 'cozy' && !this.save.broke) {
      return this.ui.closeOverlayThen(() => { this.ui.clearScreen(); this._realityBreak(); });
    }
    const post = m.id + '_post';
    if (r.win && !m.final && !m.breaksReality && STORY[post] && !this.save.seen[post]) {
      this.audio.play('doorIn');
      this.ui.doorTransition('return-kitchen', () => {
        this.ui.clearScreen();
        this._endBattle(); this.state = 'hub'; this._snapHubCam = true; this._hangarView(); this.audio.setMusic(Theme.name + '-hub');
        if (!Theme.idx) { this.px.fx.glitch = Math.max(this.px.fx.glitch, 0.35); this.audio.play('glitch', { vol: 0.25 }); }
        this.ui.dialogue(post, () => {
          this.save.seen[post] = true; this.saveNow();
          if (m.id === 'm7' && !this.save.seen.vig_nursery && this._canAutoVignette()) {
            this.save.seen.vig_nursery = true; this.saveNow();
            const runNursery = () => this.playVignette('nursery', () => {
              if (this.ui.reelReturn) this.ui.reelReturn(() => this.gotoHub('hangar'));
              else this.gotoHub('hangar');
            });
            if (this.ui.reelTransition) this.ui.reelTransition(tx(['The Nursery', 'SECTOR 07 // NURSERY']), runNursery);
            else runNursery();
            return;
          }
          if (m.id === 'm8' && !this.save.seen.vig_guardian && this._canAutoVignette()) {
            this.save.seen.vig_guardian = true; this.saveNow();
            const runGuardian = () => this.playVignette('guardian', () => {
              if (this.ui.reelReturn) this.ui.reelReturn(() => this.gotoHub('hangar'));
              else this.gotoHub('hangar');
            });
            if (this.ui.reelTransition) this.ui.reelTransition(tx(['The Last Seat', 'SECTOR 08 // GUARDIAN']), runGuardian);
            else runGuardian();
            return;
          }
          this.gotoHub('hangar');
        });
      });
      return;
    }
    if (r.win && m.final && !this.save.finished) {
      this.ui.closeOverlayThen(() => {
        this.ui.clearScreen();
        this.save.finished = true; this.saveNow();
        this._endBattle(); this.state = 'hub'; this._snapHubCam = true; this._hangarView();
        this.audio.setMusic(Theme.name + '-hub');
        /* the lattice lets go: the war layer stutters, falls silent, and the kitchen lights come back on */
        this.px.fx.glitch = 1; this.px.fx.flash = 1; this.audio.play('glitch'); this.audio.play('rumble');
        setTimeout(() => this.audio.play('glitch', { vol: 0.5 }), 500); setTimeout(() => { this.audio.play('win'); this.audio.play('chime'); }, 1300);
        const openEpilogueCard = () => {
          this.state = 'epilogue'; this.audio.setMusic(Theme.name + '-epilogue');
          this.ui.showEpilogue(this.save, () => {
            this.ui.toast(tx(['Thank you for playing!', 'PROTOCOL COMPLETE // THANK YOU']));
            this.audio.play('doorIn');
            this.ui.doorTransition('return-kitchen', () => { this.gotoHub('hangar'); });
          });
        };
        this.ui.dialogue('m10_post', () => {
          this.save.seen.m10_post = true;
          if (!this.save.seen.vig_epilogue && this._canAutoVignette()) {
            this.save.seen.vig_epilogue = true; this.saveNow();
            const runEpi = () => this.playVignette('epilogue', () => {
              const showCard = () => { this._hangarView(); openEpilogueCard(); };
              if (this.ui.reelReturn) this.ui.reelReturn(showCard);
              else showCard();
            }, { layer: 1, awakening: true });
            if (this.ui.reelTransition) this.ui.reelTransition(tx(['Morning at the Table', 'PROTOCOL // AWAKENING']), runEpi);
            else runEpi();
            return;
          }
          this.saveNow();
          openEpilogueCard();
        });
      });
      return;
    }
    this.audio.play('doorIn');
    this.ui.doorTransition(r.win ? 'return-kitchen' : 'return-orders', () => {
      this.ui.clearScreen();
      this.gotoHub(r.win ? 'hangar' : 'missions');
    });
  }
  _realityBreak() {
    this.state = 'reveal';
    this.px.fx.glitch = 1; this.glitchHold = 5.0;
    this.audio.play('glitch'); setTimeout(() => this.audio.play('glitch'), 700); setTimeout(() => this.audio.play('glitch', { vol: 0.5 }), 3400);
    const enterBrokenHub = () => {
      this.save.theme = 'horror'; this.save.broke = true; setTheme('horror'); this.saveNow();
      this._endBattle();
      this.state = 'hub';
      this._hangarView();
      this.px.fx.glitch = 0.9; this.px.fx.flash = 0.8;
      this.audio.setMusic('horror-hub');
      this.ui.dialogue('m5_post', () => { this.save.seen.m5_post = true; this.saveNow(); this.gotoHub('hangar'); });
    };
    this.ui.reveal(() => {
      if (!this.save.seen.vig_break && this._canAutoVignette()) {
        this.save.seen.vig_break = true;
        this.save.theme = 'horror'; this.save.broke = true; setTheme('horror'); this.saveNow();
        this._endBattle();
        this.playVignette('break', () => {
          if (this.ui.reelReturn) this.ui.reelReturn(() => enterBrokenHub());
          else enterBrokenHub();
        }, { layer: 0 });
        return;
      }
      enterBrokenHub();
    });
  }
  resetSave() {
    const ti = Theme.idx;
    wipeSave();
    this.save = freshSave();
    const finishReset = () => {
      setTheme('cozy');
      setTiers(this.save.tiers);
      for (const k in this._mechs) this._mechs[k].key = '';
      this._mechTheme = '';
      this._syncShowMech();
      this.applySettings(true);
      this.gotoTitle({ returning: true });
    };
    if (this.state === 'title' && !this.hold && this.ui && this.ui.dipTo) {
      this.ui.dipTo(finishReset, {
        cls: 'vc-slot',
        head: ti ? '◈ RECORD PURGED' : '✦ Fresh Tablecloth ✦',
        sub: ti ? 'INITIALISING CLEAN SLATE…' : 'Setting a brand-new table…',
      });
    } else {
      finishReset();
    }
  }

  // Tabs reacts to how the fight is going and to what you brought. One remark at a time, never back to back.
  _tabsWatch(b, dt) {
    if (b.state !== 'play') return;
    const p = b.player, st = (b._tw = b._tw || { t: 0, cool: 5, open: false, low: false, kills: 0, streakT: 0, streak: 0, heat: 0, wasHot: false, clean: 0, lastHp: p.hp, half: false });
    st.t += dt; st.cool -= dt;
    const ti = Theme.idx, who = ti ? 'T.A.B.S.' : 'Tabs';
    const say = (pair, kind = 'good', gap = 16) => { if (st.cool > 0 || (b.bannerQuiet && b.bannerQuiet())) return false; st.cool = gap; b.banner([who + ': ' + pair[0], who + ' // ' + pair[1]], kind, 2.6, 'fluff'); return true; }; // (quiet in a boss fight or a finale: guide-fix)
    // opening line about the build
    if (!st.open && st.t > 3.5) {
      st.open = true; const S = p.stats, P = S.parts, last = this.save.last;
      const melee = P.wl.wk === 'blade' || P.wr.wk === 'blade';
      if (last && !last.win && last.id === b.mission.id && last.fails >= 2) say([['Third time is the charm! Probably.', 'Fourth time, then. I believe in you. Statistically.'][Math.min(1, last.fails - 2)], 'REPEAT FAILURE LOGGED. ADJUST LOADOUT OR TACTICS.'], 'info', 10);
      else if (S.kit) say(['A matching set! You look like a menu photo.', 'FULL KIT DETECTED. LINE COHERENCE +5%.'], 'good', 10);
      else if (S.overloaded) say(['That is more frame than those legs like. It will go, slowly.', 'LOAD AT ' + Math.round((S.weight / S.load) * 100) + '%. OVERLOADED: SPEED, TURN AND DASH CUT.'], 'info', 10);
      else if (S.weight / S.load > 0.9) say(['That is a LOT of frame. Mind the furniture.', 'LOAD AT ' + Math.round((S.weight / S.load) * 100) + '%. MOBILITY REDUCED.'], 'info', 10);
      else if (melee) say(['Close-up service today? Bold. Wear the apron.', 'MELEE LOADOUT. CLOSE THE DISTANCE.'], 'info', 10);
      else if (P.bl.bk === 'none' && P.br.bk === 'none' && this.save.missions.m2?.cleared) say(['Nothing on your back? The pantry has packs, you know.', 'NO BACK UNITS FITTED.'], 'info', 10);
      else if (S.speed > 11.5) say(['Quick little thing today. Do not outrun your tips.', 'HIGH MOBILITY CONFIGURATION.'], 'info', 10);
    }
    // performance
    const frac = p.hp / p.maxHp;
    if (p.hp < st.lastHp - 0.5) st.clean = 0; else st.clean += dt;
    st.lastHp = p.hp;
    if (!st.low && frac < 0.3 && p.alive) { st.low = true; say(['Deep breaths! Space to hustle, then find a quiet corner.', 'HULL CRITICAL. DISENGAGE AND RECOVER.'], 'warn', 12); }
    if (st.low && frac > 0.7) { st.low = false; say(['There. Good as reheated.', 'HULL RESTORED. RESUME.'], 'good', 14); }
    if (b.stats.kills > st.kills) { st.streak += b.stats.kills - st.kills; st.kills = b.stats.kills; st.streakT = 3.5; }
    if (st.streakT > 0) { st.streakT -= dt; if (st.streakT <= 0) st.streak = 0; }
    if (st.streak >= 6) { if (say([['Six sent home in one go!', 'That whole table just went home at once!', 'Service like that gets a plaque.'][(Math.random() * 3) | 0], 'MULTIPLE FRAMES DOWN. EFFICIENT.'], 'good', 20)) st.streak = 0; }
    if (p.overheated && !st.wasHot) { st.heat++; if (st.heat === 2) say(['Too spicy again! R cools you off before it boils over.', 'SECOND OVERHEAT. VENT EARLIER.'], 'warn', 18); }
    st.wasHot = p.overheated;
    if (st.clean > 40 && st.t > 45) { if (say(['Not a mark on you. Are you even trying to look busy?', 'NO DAMAGE TAKEN IN 40 S.'], 'good', 30)) st.clean = 0; }
    const boss = b.boss && b.boss.alive ? b.boss : null;
    if (boss && !st.half && boss.hp < boss.maxHp * 0.5) { st.half = true; st.cool = 0; say(b.mission.final ? ['Halfway. It is letting go of them. Keep talking to it.', 'CHORUS AT 50%. PILOTS REGAINING THEIR OWN CONTROLS.'] : ['Halfway there! Keep serving.', 'TARGET AT 50%.'], 'good', 14); }
  }

  // ---------------- loop ----------------
  frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000)); // clamped: coming back from a hidden tab is one ordinary step, never a jump
    this.last = now;
    // held: the clock only moves when a script steps it (__hp.step). Hidden, without a graphics context, or after a fatal fault: nothing runs.
    if (!this.hold && !this.dead && !this.ctxLost && !document.hidden) {
      try { this.step(dt); this._faultRun = 0; } catch (err) { this._frameFault(err); }
    }
    requestAnimationFrame((n) => this.frame(n));
  }
  // A throw from the frame. One bad frame is skipped; three in a row means something is broken for good: stop, keep the save
  // exactly as it last was written, and offer the way back.
  _frameFault(err) {
    report('frame', err);
    try { this.input.endFrame(); } catch (e) { /* input is the least of it */ }
    this._faultRun = (this._faultRun || 0) + 1;
    if (this._faultRun < 3 || this.dead) return;
    this.dead = true;
    try { this.audio.stopLoops(); this.audio.suspend(true); } catch (e) { report('audio:stop', e); }
    panel(w('Something broke', 'SOMETHING BROKE'), w('The game hit a fault it could not carry on from. Your saved progress is safe: nothing from this mission was written over it.', 'The game hit a fault it could not recover from. Saved progress is intact: nothing from this sortie overwrote it.') + (DEBUG ? '\n\n' + String(err && (err.stack || err.message) || err).slice(0, 600) : ''),
      [[w('Back to the kitchen', 'RETURN TO THE HANGAR'), () => location.reload()]]);
  }
  step(dt) {
    this.t += dt;
    this.input.poll();
    if (this.loading) { this.ui.update(dt); this.input.endFrame(); return; } // a mission is being set up behind the loading screen (_loadBattle): nothing is simulated or drawn
    const px = this.px;
    this._bleed(dt);
    if (this._bootHold) { this.input.endFrame(); return; }
    if (this.state === 'vignette' && this.vignette) {
      this.vignette.update(dt);
    } else if ((this.state === 'battle' || this.state === 'result' || this.state === 'reveal') && this.battle) {
      const b = this.battle;
      if (this.state === 'battle') { if (!this.paused) { if (b.state !== 'won' || (b.remains && b.remains.setPiece)) slices.run(); /* work spread over frames (core/slices.js): about 3 ms a frame */ b.update(dt * (this.save.settings.speed || 1), this.input); if (this.state === 'battle') { this.ui.updateHud(b, dt); if (_followBattle) _followBattle(this.audio, b, dt, this.px); this._tabsWatch(b, dt); if ((this._hushT = (this._hushT || 0) - dt) <= 0) { this._hushT = 0.5; this.audio.setHush(b.player && b.nearestEnemy(b.player.x, b.player.z, 22) ? 1 : 0); } } } }
      else { b.world.update(dt * 0.5, b.cam, b.fx); b.fx.update(dt * 0.5); b.pickups.update(dt); }
      if (this.state === 'reveal') { this.glitchHold -= dt; px.fx.glitch = 0.55 + Math.random() * 0.45; if (Math.random() < dt * 5 && !(px.reduce && px.reduce.flash)) px.fx.flash = 0.3; px.fx.flash = Math.max(0, px.fx.flash - dt * 2); }
      px.render(b.scene, dt, b.alt);
      if (b.cine && b.cine.want && this.state === 'battle' && (b.cine.wantF = (b.cine.wantF ?? 6) - 1) <= 0) { b.cine.wantF = undefined; this._grab(b.cine); } // the results postcard
    } else if (this.state === 'battle' || this.state === 'result' || this.state === 'reveal') {
      // battle was torn down behind an opaque door transition; gotoHub completes the swap on the next frame
    } else {
      const title = this.state === 'title', dio = title && this.diorama && this.showMech.root.parent === this.diorama.anchor ? this.diorama : null;
      slices.run();
      if (dio) dio.update(dt, { dragging: this.dragging, turn: this.turn, audio: this.audio });
      else {
        this.hangar.update(dt);
        if (Theme.idx && (this.save.recovered || 0) > 0 && (this._vitalsT -= dt) <= 0) {
          this._vitalsT = 4.6;
          if (this.audio.ctx && this.audio.vol > 0 && this.audio.fxVol > 0) {
            this.audio.tone('sine', 1046, 1040, 0.14, 0.022, { dest: this.audio.amb, attack: 0.015 });
          }
        }
      }
      this.hangarFx.update(dt);
      const m = this.showMech;
      if (this.launchFold) this.launchFold.update(dt);
      {
        const wantOff = !title && !this.photo && !this.launchFold && this.state === 'hub' && this.ui.hubState.tab === 'missions';
        if (wantOff && !this._wasMechOff && !this.hold) this._mechHideT = 0.15;
        else if (!wantOff) this._mechHideT = 0;
        this._wasMechOff = wantOff;
        if (this._mechHideT > 0) this._mechHideT = Math.max(0, this._mechHideT - dt);
        const off = wantOff && !(this._mechHideT > 0);
        if (m.root.visible === off) {
          m.root.visible = !off;
          if (m.blob) m.blob.visible = !off;
          if (m.footBlobs) for (const f of m.footBlobs) f.visible = !off;
        }
      }
      const slot = !title && !this.photo && this.ui.hubState.tab === 'hangar' ? this.ui.hubState.slot : null;
      const Q = Math.PI / 4;
      // where the camera looks, how close, and which side of the frame faces it, for each slot
      const hy = m.legs.hipY;
      const VT = { head: [hy + m.core.head[1] + 0.5, 7.2, Q + 0.3], core: [hy + 1.0, 8.4, Q + 0.4], arms: [hy + 0.9, 8.8, Q], legs: [hy * 0.5 + 0.6, 8.4, Q + 0.5],
        wl: [hy + 0.8, 8.6, -Q + 0.5], wr: [hy + 0.8, 8.6, 3 * Q - 0.5], bl: [hy + 1.1, 8.8, Q + Math.PI - 0.7], br: [hy + 1.1, 8.8, Q + Math.PI - 0.1], pilot: [hy + m.core.head[1] + 0.3, 7.6, Q + 0.2],
        // the slots that had no view of their own: tail and mantle from behind, shoulders and weapon fittings from their own side, the dash drive at the legs
        tail: [hy + 0.6, 8.8, Q + Math.PI - 0.4], mantle: [hy + 1.4, 8.8, Q + Math.PI - 0.4], hat: [hy + m.core.head[1] + 0.65, 6.8, Q + 0.25], flair: [hy + 1.45, 8.6, Q + Math.PI - 0.55], sl: [hy + 1.2, 8.6, -Q + 0.5], sr: [hy + 1.2, 8.6, 3 * Q - 0.5], ml: [hy + 0.8, 8.6, -Q + 0.5], mr: [hy + 0.8, 8.6, 3 * Q - 0.5], dash: [hy * 0.5 + 0.6, 8.4, Q + 0.5] };
      const V = VT[slot] || (this.photo ? [this.photo.y, this.photo.vh, null] : !title && this.ui.hubState.tab === 'missions' ? [5.6, 15.5, null] : [2.6, 11.5, null]); // on the mission list the frame stands smaller and lower, under the level preview
      if (this.photo) { const ks = this.input.keys; if (ks.has('KeyW')) this.photo.y = Math.min(7, this.photo.y + dt * 2.4); if (ks.has('KeyS')) this.photo.y = Math.max(0.4, this.photo.y - dt * 2.4); }
      if (slot !== this.lastSlot) { this.lastSlot = slot; if (V[2] !== null && Math.abs(angDiff(this.turn, V[2])) > 1.35) this.userSpin = false; this.spinIdle = 9; }
      // The equip moment (set in pickPart): turn the new part to the camera, close the view on it, let it run home, hold about half a second.
      if (this.equipHold && (title || this.photo)) { if (this.equipHold.at < 0) m.stwRelax = 1; this.equipHold = null; }
      const EQ = this.equipHold, eqV = EQ ? VT[EQ.slot] || null : null;
      if (EQ) { EQ.t += dt;
        if (EQ.at < 0 && EQ.t > 0.12 && (!eqV || !slot || this.userSpin || Math.abs(angDiff(this.turn, eqV[2])) < 0.3 || EQ.t > 0.45)) { EQ.at = EQ.t; m.stwRelax = 1; this.boltT = 0.3; } // facing: let it go
        if (EQ.at >= 0 && EQ.t - EQ.at > 0.6) this.equipHold = null; }
      this.spinIdle += dt;
      if (!this.dragging) {
        if (eqV && !this.userSpin) this.turn += angDiff(this.turn, eqV[2]) * (1 - Math.exp(-14 * dt)); // the equip moment turns the new part to the camera, quickly
        else if (V[2] !== null && !this.userSpin) this.turn += angDiff(this.turn, V[2]) * (1 - Math.exp(-4.5 * dt));
        else if (this.spinIdle > 3 && !this.photo) this.turn += dt * 0.3;
      }
      // fit check and idle fidgets
      let ox = 0, vv = 0;
      if (this.boltT > 0 && (this.boltT -= dt) <= 0) { this.audio.play('click', { vol: 0.8, pitch: 0.8 }); this.audio.play('lock', { vol: 0.35, pitch: 1.35 }); m.sq = Math.max(m.sq || 0, 0.08); m.flash = Math.max(m.flash || 0, 0.25); } // clamped: lamp to green
      let dashShow = false;
      if (this.fitT > 0) { this.fitT -= dt; if (this.fitSlot === 'legs') { ox = Math.sin(this.fitT * 9) * 0.45; vv = Math.cos(this.fitT * 9) * 0.45 * 9; dashShow = this.fitT > 0.26 && this.fitT < 0.62; if (dashShow) vv = 7; } } // a shuffle, then the dash pose held for a third of a second
      this.idleT -= dt;
      if (this.idleT <= 0) { this.idleT = rand(3.5, 7); const r = Math.random(); if (title && m.idleFlourish && r > 0.5) m.idleFlourish(); if (r < 0.35) { const sd = Math.random() < 0.5 ? 1 : -1; m.kick(sd, 0.5); m.spin(sd, 24); } else if (r < 0.65) m.flP = 0.16; else m.sq = 0.07; }
      const h = this.turn, fx_ = Math.sin(h), fz_ = Math.cos(h);
      const pose = { x: fx_ * ox, z: fz_ * ox, y: 0, heading: h, aim: h + Math.sin(this.t * 0.8) * (slot ? 0.16 : 0.42), vx: fx_ * vv, vz: fz_ * vv, skate: dashShow };
      m.update(dt, pose);
      this.viewTarget = V;
      // build screen: the whole frame stays inside the gap between the panels (hFit, from ui/hangar-ui.js), whichever slot is in view
      const hf = !title && !this.photo ? this.hFit : null, whole = hf && hf.vh > this.viewTarget[1];
      // during the equip moment the view closes on the slot itself (its place on the frame, from the build screen), still centred in the gap, so no panel covers it
      // (with reduced motion asked for, the view stays where it is: the part still turns to face and bolts home)
      if (this._photoReturn && !this.photo) {
        const pr = this._photoReturn, dy = angDiff(px.yaw, pr.yaw), de = pr.elev - px.elev;
        if (Math.abs(dy) < 0.0015 && Math.abs(de) < 0.0015) { px.setAngles(pr.yaw, pr.elev); this._photoReturn = null; }
        else px.setAngles(px.yaw + dy * (1 - Math.exp(-6.5 * dt)), damp(px.elev, pr.elev, 6.5, dt));
      }
      const noMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      const eqA = EQ && hf && this.ui.build && !noMotion ? this.ui.build.anchor(EQ.slot, this._eqA || (this._eqA = px.target.clone())) : null, camK = eqA ? 9 : 5;
      const gShift = title ? (this.ui.settingsOpen ? 3.8 : 2.65) : hf ? hf.shift - (eqA ? eqA.dot(px.right) : 0) : 0;
      const titleVh = (dio ? 11.45 : 8.4) * (this._doorPush && !noMotion ? 0.915 : 1);
      const gVh = title ? titleVh : eqA ? Math.max(6.2, hf.vh * 0.64) : whole ? hf.vh : this.viewTarget[1];
      const gY = title ? 2.1 : (eqA ? eqA.y : whole ? hf.cy : this.viewTarget[0]) + (hf ? hf.lift : 0);
      if (this._snapHubCam) {
        this._snapHubCam = false;
        this.camShift = gShift;
        px.viewHeight = !this.hold && !noMotion ? gVh * 1.065 : gVh;
        this.camY = gY;
      } else {
        this.camShift = Math.abs(this.camShift - gShift) < 0.002 ? gShift : damp(this.camShift, gShift, camK, dt);
        px.viewHeight = Math.abs(px.viewHeight - gVh) < 0.002 ? gVh : damp(px.viewHeight, gVh, camK, dt);
        this.camY = Math.abs(this.camY - gY) < 0.002 ? gY : damp(this.camY, gY, camK, dt);
      }
      px.target.set(0, this.camY, 0).addScaledVector(px.right, -this.camShift);
      this.canvas.style.cursor = this.dragging ? 'grabbing' : 'grab';
      px.fx.glitch = Math.max(0, px.fx.glitch - dt * 0.35);
      px.fx.flash = Math.max(0, px.fx.flash - dt * 1.5);
      if (title && this.titleFade !== undefined && this.titleFade < 1) {
        this.titleFade = Math.min(1, this.titleFade + dt / 1.75);
        px.fx.fade = this.titleFade * this.titleFade * (3 - 2 * this.titleFade);
      }
      if (this._titleCalm > 0) this._titleCalm = Math.max(0, this._titleCalm - dt);
      if (Theme.idx && !(title && this._titleCalm > 0) && Math.random() < dt * 0.25) px.fx.glitch = Math.max(px.fx.glitch, 0.25);
      // before the break the kitchen itself slips now and then, more often the closer you get to the peak
      if (!Theme.idx && !title && !this.save.broke) {
        const prog = MISSIONS.slice(0, 5).filter((q) => this.save.missions[q.id]?.cleared).length;
        if (prog >= 1 && Math.random() < dt * (0.012 + prog * 0.014)) { px.fx.glitch = Math.max(px.fx.glitch, 0.12 + prog * 0.05); this.ui.leak(prog); if (prog >= 3) this.audio.play('glitch', { vol: 0.08 + prog * 0.03 }); }
      }
      if (dio) {
        // after the break, the other layer turns a few tiles over around the frame and lets them fall back
        let alt = null;
        if (this.dioAlt && this.altMech && this._dioAltReady && !(px.reduce && px.reduce.flash)) {
          this.slipT -= dt;
          if (this.slipT <= 0 && this.slip <= 0) { this.slip = this.slipLen = rand(0.6, 1.3); this.slipT = rand(4.5, 9); px.fx.glitch = Math.max(px.fx.glitch, 0.3); this.audio.play('glitch', { vol: 0.12 }); }
          if (this.slip > 0) {
            this.slip -= dt; this.dioAlt.update(dt); this.altMech.update(dt, pose);
            const k = 1 - Math.max(0, this.slip) / this.slipLen, s = (this._ts = this._ts || { x: 0, y: 0 });
            px.worldToScreen((this._tv = this._tv || px.target.clone()).set(0, 2, 0), s);
            alt = { scene: this.dioAlt.scene, look: this.dioAltLook, cx: s.x / window.innerWidth, cy: 1 - s.y / window.innerHeight, r: 0.0001 + Math.sin(k * Math.PI) * 0.3, aspect: window.innerWidth / window.innerHeight, tiles: 13, stray: 1.4, drain: 0.2, calm: 0 };
          }
        }
        px.render(dio.scene, dt, alt);
      } else px.render(this.hangar.scene, dt);
    }
    this.ui.update(dt);
    this.input.endFrame();
  }
}

// The renderer needs WebGL 2 with two draw buffers. Without them, say so plainly instead of showing a dead canvas.
const MISSING = capability();
if (MISSING.length) panel('This browser cannot run Harvest Protocol', 'The game needs ' + MISSING.join(', ') + ', which this browser or graphics driver does not offer.\n\nA current version of Chrome, Edge or Firefox with hardware acceleration switched on should work.', []);
const app = MISSING.length ? null : new App();
const dismissBoot = () => {
  if (app && !app.loading && !app.dead && !app.ctxLost) {
    try { app._bootHold = false; app.step(1 / 60); app.last = performance.now(); } catch (e) { report('boot:warm', e); }
  }
  const boot = document.getElementById('boot');
  if (boot) requestAnimationFrame(() => { boot.classList.add('out'); setTimeout(() => boot.remove(), 480); });
  setTimeout(() => { loadBattleDeps().catch(() => {}); }, 900);
};
if (app && app._bootReady) {
  Promise.race([app._bootReady, new Promise((r) => setTimeout(r, 3500))]).finally(dismissBoot);
} else {
  dismissBoot();
}
// build id and credits, bottom-left of the title and pause screens
if (app) buildTag(typeof __BUILD__ !== 'undefined' ? __BUILD__ : null, () => app.state === 'title' || (app.paused && app.state === 'battle'));

// ---- debug / automation hooks ----
// Only on a development build, on localhost, or with ?debug in the address: the published game does not hand out coins.
if (app && DEBUG) window.__hpFaults = FAULTS;
if (app && DEBUG) window.__hp = {
  // deterministic capture: hold(true) stops the frame loop, step(dt, n) advances the game exactly n fixed steps and draws
  hold(on = true) { app.hold = !!on; },
  // draw = false simulates without drawing (for n > 1, draws only the last step): a software renderer (CI) takes ~0.5-1 s a frame
  step(dt = 1 / 60, n = 1, draw = true) {
    app.hold = true;
    const px = app.px, real = px.render;
    const camOnly = (_sc, d = 0.016) => {
      if (px.zoomHold > 0) px.zoomHold -= d;
      const zt = px.zoomHold > 0 ? Math.max(px.zoomTo, px.zoomBase) : px.zoomBase, k = Math.min(1, d * (zt > px.zoom ? 3.2 : 1.6));
      px.zoom += (zt - px.zoom) * k; px._lift += (px.lift - px._lift) * Math.min(1, d * 5);
      px._updateCamera();
    };
    try { for (let i = 0; i < n; i++) { px.render = draw || (n > 1 && i === n - 1) ? real : camOnly; app.step(dt); } } finally { px.render = real; }
  },
  layout: () => (app.battle && app.battle.world.plan ? app.battle.world.plan.check(app.battle) : ['no level']),
  topDown: (size = 1024) => (app.battle && app.battle.world.plan ? app.battle.world.plan.topDown(app.battle, size).toDataURL('image/png') : null),
  app,
  grant(n = 5000) { app.save.scrap += n; app.saveNow(); if (app.state === 'hub') app.ui.renderHub(); },
  unlockAll() { for (const m of MISSIONS) app.save.missions[m.id] = app.save.missions[m.id] || { cleared: true, best: 0 }; for (const p of [...PART_LIST, ...PILOT_LIST, ...EXT_LIST]) if (!app.save.owned.includes(p.id)) app.save.owned.push(p.id); app.saveNow(); if (app.state === 'hub') app.ui.renderHub(); },
  // tests start without the fly-in and boss cards; pass { cine: true } to see them
  // Set-up runs over several frames behind the loading screen; app.battle is set, and app.state becomes 'battle', when it is
  // all done. { warm: false } skips the warm-up; it is also skipped while the clock is held, unless { warm: true } asks for it.
  // Returns a promise of true once the mission is running (false if set-up failed): `await __hp.start('m1')`. Fire-and-forget
  // callers can poll `__hp.ready` instead (false from the call until then).
  start(id, opts) { app.skipCine = !(opts && opts.cine); app.noWarm = !!(opts && opts.warm === false); app.forceWarm = !!(opts && opts.warm === true); app._fromTestStart = true; app._startBattle(MISSION_BY_ID[id]); return app.whenReady(); },
  get ready() { return !!(app.ready && app.battle && app.state === 'battle'); },
  whenReady: () => app.whenReady(),
  slices, warm,
  theme(n) { app.save.theme = n; setTheme(n); app.saveNow(); app.gotoHub('hangar'); },
  win() { if (app.battle) app.battle._win(); },
  // live squads, one a line: template, state, members and their slots (formations.js). squads(true) also pins the list on screen.
  squads(show) { const T = app.battle && app.battle.tactics; if (!T || !T.forms) return ''; if (show !== undefined) T.forms.show(!!show); return T.readout(); },
  advance(ms) { const n = Math.ceil(ms / (1000 / 60)); for (let i = 0; i < n; i++) app.step(1 / 60); },
};
if (app && DEBUG) window.render_game_to_text = () => {
  const b = app.battle, pl = b && b.player;
  return JSON.stringify({
    state: app.state, theme: Theme.name, scrap: app.save.scrap, paused: app.paused,
    battle: b && pl ? { state: b.state, time: +b.time.toFixed(1), mission: b.mission.id, hp: Math.round(pl.hp), maxHp: pl.maxHp, energy: Math.round(pl.energy), heat: Math.round(pl.heat),
      pos: [+pl.x.toFixed(1), +pl.z.toFixed(1)], enemies: b.enemies.filter((e) => e.alive).length, pending: b.pending.length, kills: b.stats.kills, scrap: Math.round(b.stats.scrap), spec: +pl.specCd.toFixed(1), pilot: pl.pilot.id,
      objective: b.obj.text + ' ' + (b.obj.sub || ''), boss: b.boss ? Math.round(b.boss.hp) : null } : null,
  });
};
