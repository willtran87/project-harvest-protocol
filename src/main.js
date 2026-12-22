// @ts-check
import './data/economy-apply.js'; // shop prices are set before anything reads one
import { setTiers } from './mech/species-data.js';
// Latin only: the game has no Cyrillic or extended-Latin text, and the full stylesheets ship those subsets too
import './ui/fonts.css'; // woff2 only (the Fontsource stylesheets also pull in a woff copy of each face)
import { PixelRenderer } from './core/pixel.js';
import { DEBUG, FAULTS, report, installHandlers, capability, setNotice } from './core/report.js';
import { toast, panel, buildTag } from './ui/faultui.js';
import { selfTest as patchSelfTest } from './core/three-patches.js';
import { Input } from './core/input.js';
import { AudioSys } from './core/audio.js';
import { loadSave, writeSave, wipeSave, freshSave, SAVE_STATUS, currentSlot, setSlot, exportSave, importSave } from './core/save.js';
import { setTheme, Theme, LOOKS, tx, w } from './core/theme.js';
import { buildHangar, buildDiorama } from './game/hangar.js';
import { Mech } from './mech/mech.js';
import { applyLoadoutFast, canLoadoutFast } from './mech/quick-swap.js';
import { Unfold, stowClear } from './mech/stow.js';
import { PART_LIST, computeStats } from './mech/parts.js';
import { PILOT_LIST, EXT_LIST } from './mech/mods.js';
import { MISSIONS, MISSION_BY_ID } from './data/missions.js';
import { UI } from './ui/ui.js';
import { warmThumbAsync } from './ui/thumbs.js';
import { captions } from './ui/hudx.js';
import { rand, clamp } from './core/util.js';
import { Fx } from './gfx/fx.js';
import { warm } from './core/warm.js';
import { warmCss, warmFlare } from './core/warmcss.js';
import { slices } from './core/slices.js';
import { startHeapPace } from './core/heappace.js';
import './ui/vignette.css';
import { photoMode, snapPhoto, cyclePhotoPose, stepHubAndTitleView } from './game/hangar-cam.js';
import { saveBuildSlot, outfitFlourish, loadBuildSlot, pickPartAction, pickPilotAction, toggleExtAction, previewPartAction, setPaintAction } from './game/shop-actions.js';
import { grabPostcard, endMissionFlow, realityBreakFlow } from './game/campaign-flow.js';
import { tabsWatch } from './game/tabs-comms.js';

if (DEBUG) import('./ui/tunepanel.js').catch(() => {});

/** @type {typeof import('./game/vignette.js') | null} */
let _vigMod = null;
/** @type {Promise<typeof import('./game/vignette.js')> | null} */
let _vignetteP = null;
function loadVignetteStage(id = 'intro') {
  if (!_vignetteP) {
    _vignetteP = import('./game/vignette.js').then((V) => {
      _vigMod = V;
      return V;
    });
  }
  return _vignetteP.then((V) => V.ensureStillLifeChapter(id).then(() => V.VignetteStage));
}

/** @type {typeof import('./ui/loading.js') | null} */
let _loadingUi = null;
/** @type {Promise<typeof import('./ui/loading.js')> | null} */
let _loadingUiP = null;
function loadLoadingUi() {
  if (_loadingUi) return Promise.resolve(_loadingUi);
  if (!_loadingUiP) {
    _loadingUiP = import('./ui/loading.js').then((L) => {
      _loadingUi = L;
      return L;
    });
  }
  return _loadingUiP;
}

/** @type {Promise<{ Battle: typeof import('./game/battle.js').Battle, followBattle: typeof import('./core/music.js').followBattle, ENEMY_DEFS: typeof import('./data/enemy-defs.js').ENEMY_DEFS, MINIBOSSES: typeof import('./data/enemy-defs.js').MINIBOSSES, HORDES: typeof import('./data/hordes.js').HORDES, NESTS: typeof import('./data/hordes.js').NESTS, MINI_CALLS: typeof import('./data/minicalls.js').MINI_CALLS, BOSSES: typeof import('./data/bosses.js').BOSSES, loadingUi: typeof import('./ui/loading.js') }> | null} */
let _battleDepsP = null;
/** @type {typeof import('./core/music.js').followBattle | null} */
let _followBattle = null;
function loadBattleDeps() {
  if (!_battleDepsP) {
    _battleDepsP = Promise.all([
      import('./game/battle.js'),
      import('./game/warmlist.js'),
      import('./core/music.js'),
      import('./data/enemy-defs.js'),
      import('./data/hordes.js'),
      import('./data/minicalls.js'),
      import('./data/bosses.js'),
      loadLoadingUi(),
    ]).then(([B, , M, ED, H, MC, BS, L]) => {
      _followBattle = M.followBattle;
      return {
        Battle: B.Battle,
        followBattle: M.followBattle,
        ENEMY_DEFS: ED.ENEMY_DEFS,
        MINIBOSSES: ED.MINIBOSSES,
        HORDES: H.HORDES,
        NESTS: H.NESTS,
        MINI_CALLS: MC.MINI_CALLS,
        BOSSES: BS.BOSSES,
        loadingUi: L,
      };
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
  /** @type {Promise<void> | null} */ _introWarm = null;
  /** @type {Promise<void> | null} */ _bootMounted = null; // the prologue's stage is up (playVignette at boot)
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
  /** @type {HTMLCanvasElement | null} */ _grabC = null;
  /** @type {CanvasRenderingContext2D | null} */ _grabG = null;
  /** @type {any} */ equipHold = null;
  /** @type {number} */ boltT = 0;
  /** @type {boolean} */ _autoDeploy = false;
  /** @type {boolean} */ _fromTestStart = false;
  /** @type {number} */ _loadN = 0;
  /** @type {number} */ _loadCardShown = 0;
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
  /** @type {number} */ _saveIdle = 0;
  /** @type {boolean} */ _saveBattleDirty = false;
  /** @type {string} */ _lastTs = '';
  /** @type {boolean} */ _reduceMotion = false;
  /** @type {number} */ _tRaf = 0;
  /** @type {boolean} */ rangeMode = false;
  /** @type {any} */ _altWarmT = 0;
  /** @type {Array<() => void>} */ onApplySettings = [];
  /** @type {Array<(b: any) => void>} */ onEndBattle = [];
  /** @type {(() => void) | null} */ onRangeExit = null;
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
    // Behind the #boot card, defer building the full Hangar scene out of the constructor tick so the boot screen paints smoothly
    // and Hangar builds/warms in its own async frame slice after Title diorama.
    if (!(typeof document !== 'undefined' && document.getElementById('boot'))) this._buildHangar();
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
    window.addEventListener('pagehide', () => { if (this._saveTimer || this._saveIdle || this._saveBattleDirty) this.saveNow(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && (this._saveTimer || this._saveIdle || this._saveBattleDirty)) this.saveNow(); });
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
    this._saveBattleDirty = false;
    if (this._saveTimer) { clearTimeout(this._saveTimer); this._saveTimer = 0; }
    if (this._saveIdle) { if (typeof cancelIdleCallback === 'function') cancelIdleCallback(this._saveIdle); this._saveIdle = 0; }
    if (writeSave(this.save) || SAVE_STATUS.told) return;
    SAVE_STATUS.told = true;
    toast(w('Your progress cannot be saved in this browser. You can keep playing, but it will be gone when you close the page. (Private windows do this.)', 'PROGRESS CANNOT BE SAVED IN THIS BROWSER. PLAY CONTINUES; NOTHING WILL PERSIST. (PRIVATE WINDOWS CAUSE THIS.)'), 14000);
  }
  saveSoon() {
    if (this.state === 'battle' && !this.paused) {
      this._saveBattleDirty = true;
      return;
    }
    if (this._saveTimer || this._saveIdle) return;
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
    for (const fn of this.onApplySettings) fn();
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
  _buildHangar(keepParent = false) {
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
    if (!keepParent && this.showMech.root.parent !== this.hangar.anchor) {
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
    const gen = ++this._prewarmGen;
    this._endBattle();
    if (this.vignette) { this.vignette.dispose(); this.vignette = null; }
    this.titleFade = 1;
    this.state = 'vignette';
    this.ui.hideHud();
    // At boot the boot card must wait for the stage: its code is a separate download, and main.js only waits on a
    // `_bootReady` that exists when it looks (once the constructor returns). Without this the card went at once and the
    // hub was drawn for a second or more before the prologue on a real host (local hosts load the stage up front: DEBUG).
    const atBoot = !this._bootReady && typeof document !== 'undefined' && !!document.getElementById('boot');
    if (atBoot) this._bootHold = true;
    const mount = (VStage) => {
      if (gen !== this._prewarmGen || this.state !== 'vignette') return;
      this.vignette = new VStage(this, id, () => { this.vignette = null; if (onDone) onDone(); }, opts);
      if (opts && opts.prewarmTitle && !this.hold) this._startIntroPrewarm();
    };
    const mounted = _vigMod && _vigMod.isStillLifeChapterLoaded(id)
      ? Promise.resolve(mount(_vigMod.VignetteStage))
      : loadVignetteStage(id).then(mount).catch((e) => { report('vignette:load', e); if (onDone) onDone(); });
    if (atBoot) {
      this._bootMounted = mounted.then(() => {});
      // the stage stands, then the title warm-up it starts (`_introWarm`, set by _startIntroPrewarm) runs behind the card
      this._bootReady = mounted.then(() => { if (this._introWarm) return this._introWarm; }).finally(() => {
        if (this._bootHold) { this._bootHold = false; this.last = performance.now(); }
      });
    }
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
      this._syncShowMech();
      this.previewKey = '';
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
      if (atBoot) {
        await new Promise((r) => setTimeout(r, 16));
        if (gen !== this._prewarmGen) return;
        if (!this.hangar || this.hangarTheme !== Theme.name) this._buildHangar(true);
        if (this.hangar && !this.hangar._psoWarmed) {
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
    if (atBoot) this._bootReady = this._introWarm = p;
  }
  gotoTitle(opts) {
    const fromIntro = !!(opts && opts.fromIntro), returning = !fromIntro && !!(opts && opts.returning);
    const atBoot = !this.hold && !fromIntro && !returning && !this._bootReady && typeof document !== 'undefined' && !!document.getElementById('boot');
    if (atBoot) this._bootHold = true;
    this._prewarmGen++;
    if (this._bootHold) {
      this._bootHold = false;
      const boot = typeof document !== 'undefined' ? document.getElementById('boot') : null;
      if (boot) boot.classList.add('out');
    }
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
          if (gen !== this._prewarmGen || this.state !== 'title') return;
          if (this.px.warmDraw) this.px.warmDraw(this.diorama.scene, -1, false, true);
          this.diorama._compiled = true;
          this.diorama._psoWarmed = true;
        }
        await new Promise((r) => setTimeout(r, 16));
        if (gen !== this._prewarmGen || this.state !== 'title') return;
        if (!this.hangar || this.hangarTheme !== Theme.name) this._buildHangar(true);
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
    if (this._bootHold) {
      this._bootHold = false;
      const boot = typeof document !== 'undefined' ? document.getElementById('boot') : null;
      if (boot) boot.classList.add('out');
    }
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
  photoMode(on) { photoMode(this, on); }
  snap() { snapPhoto(this); }
  photoPose() { cyclePhotoPose(this); }
  _grab(cine) { grabPostcard(this, cine); }

  nextMissionId() {
    for (let i = 0; i < MISSIONS.length; i++) if (!this.save.missions[MISSIONS[i].id]?.cleared) return MISSIONS[i].id;
    return MISSIONS[MISSIONS.length - 1].id;
  }

  // ---------------- hangar actions ----------------
  saveBuild(i) { saveBuildSlot(this, i); }
  outfitFlourish() { outfitFlourish(this); }
  loadBuild(i) { loadBuildSlot(this, i); }
  pickPart(slot, id) { pickPartAction(this, slot, id); }
  pickPilot(id) { pickPilotAction(this, id); }
  toggleExt(id) { toggleExtAction(this, id); }
  previewPart(slot, id) { previewPartAction(this, slot, id); }
  setPaint(k, c) { setPaintAction(this, k, c); }

  // ---------------- missions ----------------
  launch(id) {
    const m = MISSION_BY_ID[id];
    if (!m || !computeStats(this.save.loadout).valid) { this.audio.play('error'); return; }
    this.skipCine = false;
    if (!this.save.seen[id]) {
      if (this.ui.ghostHub) this.ui.ghostHub(true);
      this.ui.clearScreen();
      this.ui.dialogue(id, () => { this.save.seen[id] = true; this.saveNow(); this._startBattle(m); });
    } else this._startBattle(m);
  }
  _startBattle(m, opts) {
    const wasHub = this.state === 'hub';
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
    const openLoadCard = () => {
      if (_loadingUi) _loadingUi.openLoading(this, m);
      else loadLoadingUi().then((L) => { if (token === this._loadN && (this.state === 'loading' || this.loading) && !this._loadCardShown) { this._loadCardShown = token; L.openLoading(this, m); } }).catch((err) => report('load:ui', err));
    };
    this._loadCardShown = 0;
    if (retryMode && !this.hold && this.ui && this.ui.passPreFade) {
      for (const n of this.ui.overlayEl.querySelectorAll('.overlay')) n.classList.add('ui-out');
      this.ui.passPreFade(retryMode);
      setTimeout(() => {
        if (token !== this._loadN) return;
        this.ui.fade(true, true);
        if (_loadingUi) this._loadCardShown = token;
        openLoadCard();
      }, 175);
      setTimeout(() => {
        if (token === this._loadN) this._loadBattle(m, token).catch((err) => this._loadFailed(err));
      }, 420);
      return;
    }
    // The frame on the hangar floor folds into its packed form before the screen goes.
    const fold = wasHub && !this._autoDeploy && !this.hold && this.showMech && !this.skipCine && (this.save.settings || {}).arrive !== 0 ? 520 : 0;
    if (fold) {
      try {
        this.ui.hideHubPanelsForLaunch();
      } catch (e) { report('launch:hidePanels', e); }
      try {
        this.launchFold = new Unfold(this.showMech, 0.45, (n) => {
          if (n === 'arms') this.audio.play('equip', { vol: 0.5, pitch: 0.7 });
          else if (n === 'legs') this.audio.play('vent', { vol: 0.4 });
        }, -1);
      } catch (e) { this.launchFold = null; }
      setTimeout(() => { if (token === this._loadN && this.ui.passPreFade) this.ui.passPreFade(); }, Math.max(0, fold - 165));
      setTimeout(() => { if (token === this._loadN) { this.ui.clearScreen(); this.ui.fade(true, true); if (_loadingUi) this._loadCardShown = token; openLoadCard(); } }, fold);
    } else {
      if (wasHub) this.ui.clearScreen();
      this.ui.fade(true, true);
      if (_loadingUi) this._loadCardShown = token;
      openLoadCard();
    }
    setTimeout(() => { if (token === this._loadN) this._loadBattle(m, token).catch((err) => this._loadFailed(err)); }, (m && m.bare && this.skipCine ? 30 : 380) + fold);
  }
  _loadBar(frac, key) {
    const f = clamp(frac, 0, 1);
    if (_loadingUi) _loadingUi.loadProgress(this, f, key);
    this.loadStep = key; this.loadFrac = f;
  }
  async _loadBattle(m, token, loadOpts) {
    this.loading = true;
    const t0 = performance.now(), times = (this.loadTimes = /** @type {any} */ ({ steps: {} }));
    if (this.launchFold) { this.launchFold = null; try { stowClear(this.showMech); } catch (e) { report('launch:stowClear', e); } }
    this._endBattle();
    this.ui.clearScreen();
    this._loadBar(0, 'start');
    await paint();
    const { Battle, followBattle, ENEMY_DEFS, MINIBOSSES, HORDES, NESTS, MINI_CALLS, BOSSES, loadingUi } = await loadBattleDeps();
    if (token !== this._loadN) { this.loading = false; this._settleReady(false); return; }
    if (!(loadOpts && loadOpts.viaDoor) && this._loadCardShown !== token) {
      this._loadCardShown = token;
      loadingUi.openLoading(this, m);
      loadingUi.loadProgress(this, this.loadFrac || 0, this.loadStep || 'start');
    }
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
      const frac = key === 'frames' && b._subFrac ? st[0] + 0.05 * b._subFrac : st[0];
      this._loadBar(frac, key);
      if (key !== prevEarlyKey && key !== 'warm' && key !== 'player' && key !== 'effects' && b.scene && !this.noWarm && (!this.hold || this.forceWarm)) {
        prevEarlyKey = key;
        times.early = (times.early || 0) + warm.early({ battle: b, scene: b.scene, px: this.px });
      }
      await paint();
      if (key === 'warm') {
        const tw = performance.now();
        slices.flush();
        let cssP = null;
        if (!this.noWarm && (!this.hold || this.forceWarm)) { try { this.ui.showHud(b); this._hudFor = b; cssP = warmCss(this.ui).then((ms) => { times.css = ms; }, (err) => report('load:warmcss', err)); } catch (err) { report('load:showHud', err); } }
        if (!this.noWarm && (!this.hold || this.forceWarm)) { try { await warm.run({ battle: b, scene: b.scene, also: b._flipPre ? [b._flipPre.sb] : [], px: this.px, horror: Theme.idx === 1, mission: m, roster: b.roster }, (f) => this._loadBar(st[0] + (0.99 - st[0]) * f, 'warm')); } catch (err) { report('load:warm', err); } }
        if (cssP) await cssP;
        // the slot flare, alone and drawn through (warmcss.js warmFlare): after the scene warm-up, whose batches would starve it
        if (cssP && token === this._loadN) { try { times.flare = await warmFlare(this.ui); } catch (err) { report('load:warmflare', err); } }
        times.warm = Math.round(performance.now() - tw);
      }
      if (token !== this._loadN) { let q = b.steps.next(); while (!q.done) q = b.steps.next(); b.dispose(); warm.release(); this._loading = null; return; }
    }
    this._loading = null;
    this._loadBar(1, 'ready');
    this._readGate = false;
    const gateRes = await loadingUi.loadGate(this);
    if (token !== this._loadN || gateRes === 'abort') {
      slices.clear(b); b.dispose(); warm.release();
      if (gateRes === 'abort' && token === this._loadN) {
        this.loading = false; this._hudFor = null; this._settleReady(false);
        this.audio.play('doorOut');
        this.ui.doorTransition('abort', () => {
          loadingUi.dropLoading(); this.ui.fade(false); this.gotoHub('hangar');
        });
      }
      return;
    }
    this.battle = b;
    this.state = 'battle'; this.paused = false;
    this.input.captureKeys = true;
    this.canvas.style.cursor = '';
    if (this._hudFor !== b) this.ui.showHud(this.battle);
    this._hudFor = null;
    if (b.cine && b.cine.fly) this.ui.nameCard(tx(m.name), tx(m.goal), b.cine.fly.T - 0.4, this._readGate ? 'open quiet' : 'open');
    this.audio.setMusic(Theme.name + (m.obj.type === 'giraffe' || m.obj.type === 'overmind' ? '-boss' : '-battle'));
    const closed = loadingUi.closeLoading(this);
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
    this.last = performance.now();
    this.ready = true; this._settleReady(true);
  }
  whenReady() {
    if (this.state !== 'loading' && !this.loading) return Promise.resolve(!!(this.battle && this.ready));
    return new Promise((res) => { (this._readyWait = this._readyWait || []).push(res); });
  }
  _settleReady(ok) { const L = this._readyWait; this._readyWait = null; if (L) for (const res of L) res(ok); }
  _loadFailed(err) {
    report('load', err);
    this.loading = false; this._loading = null; this._settleReady(false);
    try { warm.release(); } catch (e) { /* nothing held */ }
    try { if (_loadingUi) _loadingUi.dropLoading(); } catch (e) { /* nothing up */ }
    try { if (this.ui && this.ui.releaseDoor) this.ui.releaseDoor(); } catch (e) { /* nothing up */ }
    try { this.ui.fade(false); this.gotoHub('missions'); toast(w('That order could not be set up. Nothing was lost; try it again.', 'MISSION SET-UP FAILED. NOTHING WAS LOST. TRY AGAIN.')); } catch (e) { report('load:recover', e); }
  }
  _endBattle() {
    if (this._saveBattleDirty) this.saveNow();
    const b = this.battle;
    if (!b) return;
    for (const fn of this.onEndBattle) fn(b);
    slices.clear(b);
    b.dispose();
    try { warm.release(); } catch (e) { report('warm:release', e); }
    this.battle = null;
    if (this.ui) { this.ui._mapBake = null; this.ui._ha = {}; }
    this.input.captureKeys = false;
    this.px.fx.glitch = 0; this.px.fx.flash = 0; this.px.fx.hurt = 0;
  }
  toggleLayer() {
    if (this.state !== 'hub' && this.state !== 'title') return;
    if (!this.save.broke && !this.save.finished && this.save.theme !== 'horror') return;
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
    if (this.paused) { if (this._saveBattleDirty) this.saveNow(); this.ui.showPause(); this.audio.stopLoops(); } else this.ui.hidePause();
    this.audio.suspend(this.paused);
    this.input.endFrame();
  }
  abortMission() {
    if (this.rangeMode && this.onRangeExit) { this.onRangeExit(); return; }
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
    if (this.rangeMode && this.onRangeExit) { this.onRangeExit(); return; }
    endMissionFlow(this, r);
  }
  _realityBreak() { realityBreakFlow(this); }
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

  _tabsWatch(b, dt) { tabsWatch(this, b, dt); }

  // ---------------- loop ----------------
  frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    if (!this.hold && !this.dead && !this.ctxLost && !document.hidden) {
      try { this.step(dt); this._faultRun = 0; } catch (err) { this._frameFault(err); }
    }
    requestAnimationFrame((n) => this.frame(n));
  }
  _frameFault(err) {
    report('frame', err);
    try { this.input.endFrame(); } catch (e) { /* input is the least of it */ }
    this._faultRun = (this._faultRun || 0) + 1;
    if (this._faultRun < 3 || this.dead) return;
    this.dead = true;
    try { this.audio.stopLoops(); this.audio.suspend(true); } catch (e) { report('audio:stop', e); }
    const detail = err instanceof Error ? String(err.stack || err.message) : String(err);
    panel(w('Something broke', 'SOMETHING BROKE'), w('The game hit a fault it could not carry on from. Your saved progress is safe: nothing from this mission was written over it.', 'The game hit a fault it could not recover from. Saved progress is intact: nothing from this sortie overwrote it.') + (DEBUG ? '\n\n' + detail.slice(0, 600) : ''),
      [[w('Back to the kitchen', 'RETURN TO THE HANGAR'), () => location.reload()]]);
  }
  step(dt) {
    this.t += dt;
    this.input.poll();
    if (this.loading) { this.ui.update(dt); this.input.endFrame(); return; }
    const px = this.px;
    if (this._bootHold) { this.input.endFrame(); return; }
    if (this.state === 'vignette' && this.vignette) {
      this.vignette.update(dt);
    } else if ((this.state === 'battle' || this.state === 'result' || this.state === 'reveal') && this.battle) {
      const b = this.battle;
      if (this.state === 'battle') { if (!this.paused) { if ((b.state !== 'won' || (b.remains && b.remains.setPiece)) && (((px._frameN || 0) % 3) !== 2 || (b.frames && b.frames._urgent && b.frames._urgent.size))) slices.run(2.2); b.update(dt * (this.save.settings.speed || 1), this.input); if (this.state === 'battle') { this.ui.updateHud(b, dt); if (_followBattle) _followBattle(this.audio, b, dt, this.px); this._tabsWatch(b, dt); if ((this._hushT = (this._hushT || 0) - dt) <= 0) { this._hushT = 0.5; this.audio.setHush(b.player && b.nearestEnemy(b.player.x, b.player.z, 22) ? 1 : 0); } } } }
      else { b.world.update(dt * 0.5, b.cam, b.fx); b.fx.update(dt * 0.5); b.pickups.update(dt); }
      if (this.state === 'reveal') { this.glitchHold -= dt; px.fx.glitch = 0.55 + Math.random() * 0.45; if (Math.random() < dt * 5 && !(px.reduce && px.reduce.flash)) px.fx.flash = 0.3; px.fx.flash = Math.max(0, px.fx.flash - dt * 2); }
      px.render(b.scene, dt, b.alt);
      if (b.cine && b.cine.want && this.state === 'battle' && (b.cine.wantF = (b.cine.wantF ?? 6) - 1) <= 0) { b.cine.wantF = undefined; this._grab(b.cine); }
    } else if (this.state === 'battle' || this.state === 'result' || this.state === 'reveal') {
      // Battle was torn down behind an opaque door transition; gotoHub completes the swap on the next frame.
    } else if (this.state === 'vignette') {
      slices.run(); // the stage's code is still on its way (playVignette): draw nothing rather than the hub behind it
    } else {
      stepHubAndTitleView(this, dt);
    }
    this.ui.update(dt);
    this.input.endFrame();
  }
}

// The renderer needs WebGL 2 with two draw buffers. Without them, say so plainly instead of showing a dead canvas.
const MISSING = capability(document.getElementById('game'));
if (MISSING.length) panel('This browser cannot run Harvest Protocol', 'The game needs ' + MISSING.join(', ') + ', which this browser or graphics driver does not offer.\n\nA current version of Chrome, Edge or Firefox with hardware acceleration switched on should work.', []);
if (DEBUG && !MISSING.length) await loadVignetteStage('all').catch(() => {});
const app = MISSING.length ? null : new App();
const dismissBoot = () => {
  try { sessionStorage.removeItem('hp_dep_reload'); } catch (e) { /* storage disabled */ }
  try { delete /** @type {any} */ (window).__hpBootErr; } catch (e) { /* ignore */ }
  if (app && !app.loading && !app.dead && !app.ctxLost) {
    try { app._bootHold = false; app.step(1 / 60); app.last = performance.now(); } catch (e) { report('boot:warm', e); }
  }
  const boot = document.getElementById('boot');
  if (boot) requestAnimationFrame(() => { boot.classList.add('out'); setTimeout(() => boot.remove(), 480); });
  setTimeout(() => { loadBattleDeps().catch(() => {}); }, 900);
};
if (app && app._bootReady) {
  const after = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
  // The warm-up behind the card is given 3.5 s. A prologue whose code is still downloading then keeps the card (and its
  // bar) up rather than leaving a dark screen, for up to 15 s in all so a stuck download cannot hold the game.
  Promise.race([app._bootReady, after(3500)])
    .then(() => (app.state === 'vignette' && !app.vignette && app._bootMounted ? Promise.race([app._bootMounted, after(11500)]) : undefined))
    .finally(dismissBoot);
} else {
  dismissBoot();
}
// keeps the browser's large memory collections small and regular during a mission (core/heappace.js)
if (app) startHeapPace(app);
// build id and credits, bottom-left of the title and pause screens
if (app) buildTag(typeof __BUILD__ !== 'undefined' ? __BUILD__ : null, () => app.state === 'title' || (app.paused && app.state === 'battle'));

// ---- debug / automation hooks ----
// Save-mutating cheats (`grant`, `unlockAll`, `win`) are restricted to dev builds, localhost, and WebDriver automation.
const ALLOW_CHEATS = !!(import.meta.env?.DEV || /^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname) || (typeof navigator !== 'undefined' && navigator.webdriver));
if (app && DEBUG) window.__hpFaults = FAULTS;
if (app && DEBUG) window.__hp = {
  hold(on = true) { app.hold = !!on; },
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
  grant(n = 5000) { if (!ALLOW_CHEATS) return; app.save.scrap += n; app.saveNow(); if (app.state === 'hub') app.ui.renderHub(); },
  unlockAll() { if (!ALLOW_CHEATS) return; for (const m of MISSIONS) app.save.missions[m.id] = app.save.missions[m.id] || { cleared: true, best: 0 }; for (const p of [...PART_LIST, ...PILOT_LIST, ...EXT_LIST]) if (!app.save.owned.includes(p.id)) app.save.owned.push(p.id); app.saveNow(); if (app.state === 'hub') app.ui.renderHub(); },
  start(id, opts) { app.skipCine = !(opts && opts.cine); app.noWarm = !!(opts && opts.warm === false); app.forceWarm = !!(opts && opts.warm === true); app._fromTestStart = true; app._startBattle(MISSION_BY_ID[id]); return app.whenReady(); },
  get ready() { return !!(app.ready && app.battle && app.state === 'battle'); },
  whenReady: () => app.whenReady(),
  slices, warm,
  theme(n) { app.save.theme = n; setTheme(n); app.saveNow(); app.gotoHub('hangar'); },
  win() { if (!ALLOW_CHEATS) return; if (app.battle) app.battle._win(); },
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
