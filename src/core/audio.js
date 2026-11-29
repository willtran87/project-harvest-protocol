// @ts-check
// Fully synthesised audio: SFX and generative music. No asset files.
import { Theme } from './theme.js';
import { DEBUG, report } from './report.js';
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const clamp01 = (x) => Math.max(0, Math.min(1, x));
// Market voices of the beams and flames (prt-weapons): the loop name is 'laserL:<weapon id>' / 'flameR:<weapon id>'.
// Beams: f, f2 = the two notes, w = the main wave, wob = a wobble in Hz. Flames: f = the hiss's centre, hp = a high hiss, q.
const COZY_LOOP = {
  w_laser: { f: 520, f2: 782, wob: 7 },                     // soda jet: a bright fizzy hum that wobbles
  w_honey: { f: 262, f2: 330, w: 'triangle', peak: 0.07 },  // honey dipper: a low, slow, sweet hum
  w_snow: { f: 1046, f2: 1568, peak: 0.04 },                // snow cone: a thin, high, cold whistle
  w_tesla: { f: 196, f2: 294, w: 'square', wob: 13, peak: 0.035 }, // wasabi arc: a buzzy, sneezy rasp
  w_straw: { f: 330, f2: 247, wob: 3, peak: 0.06 },         // bendy straw: a slurp that rises and falls
  w_prism: { f: 659, f2: 988, wob: 5, peak: 0.05 },         // rock candy: shimmering crystal chord
  w_brule: { f: 392, f2: 587, w: 'sawtooth', wob: 9, peak: 0.045 }, // glaze torch: crackling sugar sear
  w_flame: { f: 2200, q: 1.2 },                             // hot sauce: a pan's sizzle
  w_chili: { f: 1500, q: 0.8, peak: 0.12 },                 // chili breath: a deeper, rougher hiss
  w_wok: { f: 4200, hp: true, peak: 0.08 },                 // wok burner: a high, crackling sear
  w_curry: { f: 1100, q: 1.6, peak: 0.09 },                 // curry ladle: a bubbling simmer
  w_gelato: { f: 3400, hp: true, peak: 0.06 },              // frosting bag: frosty airy whip
  w_torch: { f: 2800, q: 2.0, peak: 0.09 },                 // caramel torch: focused blowtorch hiss
};
// Market fire sounds of single weapons that would otherwise share their kind's voice (prt-weapons). (a = this, p pitch, v volume)
const COZY_FIRE = {
  w_burst: (a, p, v) => { for (let i = 0; i < 2; i++) a.noise(0.035, 0.12 * v, { t: i * 0.07, type: 'bandpass', f0: 6500, q: 2.2 }); },      // shk-shk
  w_gumball: (a, p, v) => { a.noise(0.06, 0.16 * v, { type: 'lowpass', f0: 2600, f1: 700 }); a.tone('triangle', 340 * p, 160 * p, 0.06, 0.1 * v); }, // crunch
  w_fortune: (a, p, v) => { a.noise(0.05, 0.12 * v, { type: 'lowpass', f0: 3200, f1: 900 }); a.tone('triangle', 520 * p, 260 * p, 0.04, 0.06 * v); }, // a cookie snaps
  w_pop: (a, p, v) => { a.tone('square', 1900 * p, 1400 * p, 0.015, 0.06 * v); a.noise(0.2, 0.14 * v, { t: 0.01, type: 'highpass', f0: 4200, f1: 2200, attack: 0.005 }); }, // a can cracks: pssht
  w_skewer: (a, p, v) => { a.tone('sine', 170 * p, 60 * p, 0.1, 0.3 * v); a.noise(0.04, 0.1 * v, { type: 'lowpass', f0: 900 }); }, // thunk
  w_fizz: (a, p, v) => { a.noise(0.06, 0.05 * v, { type: 'highpass', f0: 6000 }); a.tone('sine', 1400 * p, 2300 * p, 0.03, 0.03 * v); }, // a hiss and a bubble
  w_chili: (a, p, v) => { a.noise(0.3, 0.3 * v, { type: 'lowpass', f0: 400, f1: 1800, attack: 0.04 }); a.tone('sine', 90, 160, 0.25, 0.3 * v); }, // the vent: whoomph (a flame's only single sound)
  w_rail: (a, p, v) => { a.noise(0.16, 0.12 * v, { type: 'bandpass', f0: 900, f1: 2600, q: 1.4 }); a.tone('sine', 220 * p, 520 * p, 0.12, 0.12 * v); }, // an espresso machine's gasp
  w_whisk: (a, p, v) => { a.noise(0.1, 0.16 * v, { type: 'bandpass', f0: 3200, f1: 5800, q: 1.8, attack: 0.01 }); a.tone('triangle', 1200 * p, 1750 * p, 0.06, 0.045 * v); },
  w_lance: (a, p, v) => { a.tone('sine', 190 * p, 480 * p, 0.11, 0.22 * v); a.noise(0.11, 0.16 * v, { type: 'bandpass', f0: 1400, f1: 3800, q: 1.4 }); },
  w_poke: (a, p, v) => { a.tone('triangle', 1350 * p, 680 * p, 0.045, 0.1 * v); a.noise(0.07, 0.14 * v, { type: 'highpass', f0: 3600 }); },
  w_cleaver: (a, p, v) => { a.tone('triangle', 320 * p, 120 * p, 0.09, 0.22 * v); a.noise(0.08, 0.18 * v, { type: 'bandpass', f0: 1900, f1: 800, q: 1.3 }); },
  w_tender: (a, p, v) => { a.tone('sine', 180 * p, 72 * p, 0.16, 0.32 * v); a.noise(0.09, 0.2 * v, { type: 'lowpass', f0: 1600, f1: 360 }); },
  w_lash: (a, p, v) => { a.noise(0.11, 0.22 * v, { type: 'bandpass', f0: 900, f1: 5200, q: 2.2, attack: 0.015 }); a.tone('triangle', 980 * p, 2200 * p, 0.04, 0.09 * v, { t: 0.05 }); },
  w_slicer: (a, p, v) => { a.noise(0.075, 0.16 * v, { type: 'highpass', f0: 4600, f1: 2400 }); a.tone('sine', 1650 * p, 1150 * p, 0.05, 0.06 * v); },
  w_siegegun: (a, p, v) => { a.tone('sine', 310 * p, 78 * p, 0.14, 0.34 * v); a.noise(0.08, 0.2 * v, { type: 'bandpass', f0: 1400, f1: 420, q: 1.6 }); }, // cork pop!
  w_pocky: (a, p, v) => { a.tone('triangle', 920 * p, 540 * p, 0.04, 0.09 * v); a.noise(0.04, 0.08 * v, { type: 'highpass', f0: 3800 }); }, // crisp snap
  w_pinball: (a, p, v) => { a.tone('sine', 880 * p, 1760 * p, 0.09, 0.16 * v); a.tone('triangle', 440 * p, 220 * p, 0.06, 0.1 * v); }, // plunger ding!
  w_magnum: (a, p, v) => { a.tone('sine', 210 * p, 85 * p, 0.09, 0.26 * v); a.noise(0.05, 0.16 * v, { type: 'lowpass', f0: 2200, f1: 600 }); }, // heavy tamp
  w_cutter: (a, p, v) => { a.noise(0.07, 0.14 * v, { type: 'highpass', f0: 5200, f1: 2600 }); a.tone('sawtooth', 780 * p, 1280 * p, 0.05, 0.07 * v); }, // spinning wheel zip
};

// Every cue the game may play: [category, priority, minimum gap in ms].
// Priority decides who keeps a voice when the mix is full: 3 = never dropped (what the player must hear: their own state,
// warnings, wind-ups, the interface, speech), 2 = the player's own guns and blasts, 1 = hits and hostile fire, 0 = garnish.
// A cue name that is not in this table is a bug at the call site: play() warns once and tests/audio-cues.mjs fails on it.
export const CUES = {
  // the player's guns (one voice per weapon id)
  auto: ['pfire', 2, 40], chain: ['pfire', 2, 35], flak: ['pfire', 2, 60], cannon: ['pfire', 2, 60], plasma: ['pfire', 2, 60], rail: ['pfire', 2, 60],
  missile: ['pfire', 2, 60], mortar: ['pfire', 2, 60], blade: ['pfire', 2, 60], flame: ['pfire', 2, 60], laser: ['pfire', 2, 60],
  // the player's own state
  hurt: ['feed', 3, 230], lowhp: ['feed', 3, 400], overheat: ['feed', 3, 300], shield: ['feed', 3, 90], dash: ['feed', 3, 90], jump: ['feed', 3, 90],
  vent: ['feed', 3, 200], step: ['feed', 0, 60], repair: ['feed', 3, 150],
  // hits
  hit: ['hit', 1, 45], ehit: ['hit', 1, 60], crit: ['hit', 2, 70], death: ['hit', 1, 70], break: ['hit', 1, 70], casing: ['hit', 0, 80],
  // hostile fire
  eshot: ['efire', 1, 50], shot: ['efire', 1, 60],
  // blasts and weight
  explode: ['blast', 2, 60], rumble: ['blast', 2, 250], land: ['blast', 2, 80], thump: ['blast', 2, 80], clank: ['blast', 2, 90], setpiece: ['set', 3, 600],
  // warnings and wind-ups
  alarm: ['warn', 3, 500], warn1: ['warn', 3, 350], warn2: ['warn', 3, 450], warn3: ['warn', 3, 700], charge: ['warn', 3, 80], beep: ['warn', 2, 130], spawn: ['warn', 2, 150],
  // interface
  click: ['ui', 3, 20], hover: ['ui', 3, 20], equip: ['ui', 3, 60], buy: ['ui', 3, 60], error: ['ui', 3, 120], coin: ['ui', 2, 30],
  doorIn: ['ui', 3, 150], doorOut: ['ui', 3, 150],
  // voices and colour
  talk: ['voice', 3, 28], tabs: ['voice', 3, 0], purr: ['voice', 2, 400], chime: ['voice', 1, 200], glitch: ['voice', 2, 900], drop: ['set', 2, 200],
  win: ['set', 3, 800], lose: ['set', 3, 800],
  // arrival pods
  podFall: ['set', 2, 150], podLand: ['blast', 2, 90], podClamp: ['set', 2, 60], podPanel: ['set', 1, 60], podLock: ['set', 2, 60], podReady: ['set', 2, 120],
  // vehicles
  vehHorn: ['warn', 3, 500], vehBrake: ['set', 1, 250], vehDoor: ['set', 1, 150], tramBell: ['warn', 3, 300],
};
// At most this many cues of one category in any second (priority 3 cues are exempt from the overall ceiling, not from their own).
const CAT_CAP = { pfire: 14, feed: 10, hit: 9, efire: 7, blast: 6, warn: 8, ui: 24, voice: 36, set: 8 };
const ALL_CAP = 34;
// Cues that carry information a player who cannot hear them needs: [market caption, war caption].
const CAPTION = {
  alarm: ['Bell rings', 'Alarm'], warn1: ['Bell rings', 'Alert tone'], warn2: ['Bell rings twice', 'Warning tone'], warn3: ['Urgent bell', 'Critical alarm'],
  lowhp: ['Tummy rumbles', 'Hull alarm'], overheat: ['Oven timer', 'Overheat alarm'], vehHorn: ['Horn', 'Horn'], tramBell: ['Tram bell', 'Transit bell'],
  podFall: ['Something whistles down', 'Incoming drop'], spawn: ['Someone arrives', 'Contact arrives'], setpiece: ['A great rumble', 'Heavy rumble'],
};

export class AudioSys {
  constructor() {
    /** @type {AudioContext | null} */
    this.ctx = null;
    // The graph init() builds. Declared for the type checker only (still undefined until init()): every reader tests
    // this.ctx first, and init() sets all of these before it sets anything running.
    /** @type {GainNode} */ this.master = /** @type {any} */ (undefined);
    /** @type {GainNode} */ this.sfx = /** @type {any} */ (undefined);
    /** @type {GainNode} */ this.duck = /** @type {any} */ (undefined);
    /** @type {GainNode} */ this.mus = /** @type {any} */ (undefined);
    /** @type {GainNode} */ this.bedG = /** @type {any} */ (undefined);
    /** @type {GainNode} */ this.amb = /** @type {any} */ (undefined);
    /** @type {DelayNode} */ this.delay = /** @type {any} */ (undefined);
    /** @type {AudioBuffer} */ this.noiseBuf = /** @type {any} */ (undefined);
    /** @type {StereoPannerNode[] | null} */ this.pans = /** @type {any} */ (undefined);
    /** @type {any[] | null} */ this.bedNodes = /** @type {any} */ (undefined);
    /** @type {GainNode | null} */ this.murG = /** @type {any} */ (undefined);
    this.vol = 0.7; this.musicVol = 0.6; this.fxVol = 0.7;
    this._pri = 1; this._out = null; this._warned = {}; this._win = {}; this._all = []; this._streak = { id: '', n: 0, t: 0 }; this._deepT = 0;
    this.stats = { cues: 0, gated: 0, dropped: [0, 0, 0, 0] }; // for the measuring harness
    this.lx = 0; this.lz = 0; this.lrx = 1; this.lrz = 0; this.hasL = false; // the listener: the player, and which way is screen-right
    this.inten = 'skirmish'; this.danger = 0; this.bossOn = false; this.motif = 0; this.mood = 1; this.chorusT = 0; this.murmur = 0; this.caption = null;
    this.last = {};
    this.loops = {};
    this.mode = 'none'; this.step = 0; this.nextT = 0; this.timer = null;
    /** @type {{ fadeIn: number, delay: number } | null} */ this._pendingFade = null;
    this.coinChain = 0; this.coinT = 0;
    this.live = 0; this.voiceCache = {};
    this.hush = 0; this.ambT = 3; // market ambience: 0 = lively, 1 = hushed by a fight close by
  }

  // Every weapon gets its own voice from its id: a pitch, a brightness and one of five character layers.
  // Heavier hitters sit lower. The same id always sounds the same.
  _voice(id, dmg) {
    let v = this.voiceCache[id];
    if (!v) {
      let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
      const size = dmg ? Math.min(1, Math.log2(1 + dmg / 6) / 4.5) : 0.4;
      v = this.voiceCache[id] = { p: (1.22 - size * 0.42) * (0.93 + ((h >>> 3) % 15) / 100), ch: (h >>> 9) % 5, note: [0, 2, 4, 7, 9, 12, 14][(h >>> 13) % 7], br: 0.8 + ((h >>> 17) % 9) / 20 };
    }
    return v;
  }
  // Music dips under a big hit. The dip is clamped: never below 45% of the music, and a deep one at most every 2.5 s,
  // so a run of blasts cannot hold the music under for a whole fight.
  _duck(amt, hold = 0.25) {
    if (!this.ctx) return;
    const now = performance.now(); let a = Math.min(0.55, amt);
    if (a > 0.36) { if (now - this._deepT < 2500) a = 0.3; else this._deepT = now; }
    const g = this.duck.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1 - a, t, 0.015); g.setTargetAtTime(1, t + Math.min(0.4, hold), 0.3);
  }
  // Where the listener is (the player) and which way is screen-right, for playAt().
  listen(x, z, rx, rz) { this.lx = x; this.lz = z; const l = Math.hypot(rx, rz) || 1; this.lrx = rx / l; this.lrz = rz / l; this.hasL = true; }
  // A world sound: panned by where it is on screen and quieter with distance. Interface and speech cues stay on play().
  playAt(name, x, z, o = {}) {
    if (!this.ctx || !this.hasL || !this.pans) return this.play(name, o);
    const dx = x - this.lx, dz = z - this.lz, d = Math.hypot(dx, dz), att = Math.max(0.1, 1 / (1 + (d / 26) * (d / 26)));
    const M = CUES[name]; if (att < 0.16 && M && M[1] <= 1) return; // far and unimportant: not worth a voice
    if (!this._gate(name, o)) return;
    if (this._bumpT) this._unbump(true);
    this._emitAt(dx, dz, att, () => this._emit(name, { ...o, vol: (o.vol ?? 1) * att }, M ? M[1] : 1));
  }
  // Run fn with every tone()/noise() it makes placed in the world (for systems that build their own sounds).
  at(x, z, fn, pri = 1) {
    if (!this.ctx) return; if (!this.hasL || !this.pans) { fn(1); return; }
    const dx = x - this.lx, dz = z - this.lz, d = Math.hypot(dx, dz), att = Math.max(0.1, 1 / (1 + (d / 26) * (d / 26)));
    if (att < 0.16 && pri <= 1) return;
    const was = this._pri; this._pri = pri; this._emitAt(dx, dz, att, () => fn(att)); this._pri = was;
  }
  // For systems that build their own sounds from tone()/noise(): set the priority (and optionally the bus, e.g. this.amb)
  // for everything made in the rest of this call stack. It resets by itself.
  // The setting lapses half a millisecond later (a sound is built in far less), and play()/playAt() never inherit it.
  bump(pri, out) { if (this._bumpT) this._unbump(true); this._b = [this._pri, this._out]; this._pri = pri; if (out) this._out = out; this._bumpT = performance.now(); }
  _unbump(force) { if (this._bumpT && (force || performance.now() - this._bumpT > 0.5)) { this._bumpT = 0; this._pri = this._b[0]; this._out = this._b[1]; } }
  _emitAt(dx, dz, att, fn) { // both callers have tested this.ctx and this.pans
    const pans = /** @type {StereoPannerNode[]} */ (this.pans), ctx = /** @type {AudioContext} */ (this.ctx);
    const ch = pans[(this._pi = ((this._pi || 0) + 1) % pans.length)];
    ch.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, (dx * this.lrx + dz * this.lrz) / 20)), ctx.currentTime, 0.005);
    const was = this._out; this._out = ch; try { fn(); } finally { this._out = was; }
  }
  // Rate limits, same-frame merging and the unknown-name check. True when the cue may sound.
  _gate(name, o) {
    const M = CUES[name];
    if (!M) { if (!this._warned[name]) { this._warned[name] = 1; if (DEBUG) console.warn('[audio] unknown cue "' + name + '"'); } return false; }
    const now = performance.now(); let gap = Math.max(M[2], 18); // nothing repeats inside one frame
    if (name === 'glitch') gap = (o.vol ?? 1) < 0.45 ? 4000 : 1500; // it means "the signal slipped": heard too often it means nothing, and the faint ones are only colour
    if (name === 'beep') gap = 300;
    if (M[0] === 'pfire' && o.wid) { // sustained fire: thin the fastest guns once the burst is established
      const S = this._streak; if (S.id === o.wid && now - S.t < 260) S.n++; else { S.id = o.wid; S.n = 0; } S.t = now;
      if (S.n > 8 && gap < 62) gap = 62;
    }
    if (now - (this.last[name] || 0) < gap) { this.stats.gated++; return false; }
    const W = this._win[M[0]] || (this._win[M[0]] = []), cut = now - 1000;
    while (W.length && W[0] < cut) W.shift(); while (this._all.length && this._all[0] < cut) this._all.shift();
    if (W.length >= (CAT_CAP[M[0]] || 10) || (M[1] < 3 && this._all.length >= ALL_CAP)) { this.stats.gated++; return false; }
    W.push(now); this._all.push(now); this.last[name] = now; this.stats.cues++;
    if (this.caption) { try { const c = CAPTION[name]; this.caption(c ? (Theme.idx ? c[1].toUpperCase() : c[0]) : null, name); } catch (e) { report('audio:caption', e); /* the strip is optional */ } }
    return true;
  }
  // Pause and a hidden tab stop the clock for sound as well; resume picks the music up where it was.
  suspend(on) { this.held = !!on; const c = this.ctx; if (!c) return; if (on) { if (c.state === 'running') c.suspend(); } else if (c.state === 'suspended') { c.resume(); this.nextT = 0; } }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.held) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    // mix bus: sfx + (ducked) music -> master -> glue compressor -> brick-wall limiter -> out. Nothing can clip.
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
    lim.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.22;
    comp.connect(lim);
    this.master = ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(comp);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.duck = ctx.createGain(); this.duck.connect(this.master); // music dips under big hits
    this.mus = ctx.createGain(); this.mus.connect(this.duck);
    this.bedG = ctx.createGain(); this.bedG.gain.value = 0; this.bedG.connect(this.mus); this.bedNodes = null; this.bedMode = '';
    // ambience bus: the room, the street beyond the edge, far-off fighting. It hushes when a fight is close. this.amb is what callers connect to.
    this.amb = ctx.createGain(); this.amb.gain.value = 1; this.amb.connect(this.master);
    // a dozen panned channels for world sounds (playAt): pan -> sfx
    this.pans = [];
    if (ctx.createStereoPanner) for (let i = 0; i < 12; i++) { const pn = ctx.createStereoPanner(); pn.connect(this.sfx); this.pans.push(pn); }
    else this.pans = null;
    // feedback delay for music
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.33;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const dg = ctx.createGain(); dg.gain.value = 0.3;
    dl.connect(fb); fb.connect(dl); dl.connect(dg); dg.connect(this.mus);
    this.delay = dl;
    const len = ctx.sampleRate * 2;
    const buf = (this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate));
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.mus.gain.value = 0.0001;
    this.setVolumes(this.vol, this.musicVol);
    const pf = this._pendingFade; this._pendingFade = null;
    if (pf) {
      this.nextT = ctx.currentTime + pf.delay;
      this.mus.gain.cancelScheduledValues(ctx.currentTime);
      this.mus.gain.setValueAtTime(0.0001, ctx.currentTime);
      this.bedG.gain.setValueAtTime(0.0001, ctx.currentTime);
      this._bed(Math.max(0.8, pf.fadeIn * 0.45));
      this._musGain(pf.fadeIn * 0.42, pf.delay * 0.5);
    } else {
      this._bed();
    }
    this.timer = setInterval(() => this._schedule(), 60);
  }

  // v: overall, m: music, fx: effects (each 0..1; 0.7 / 0.6 / 0.7 are the defaults the mix was balanced at).
  setVolumes(v, m, fx) {
    this.vol = v; this.musicVol = m; if (fx != null) this.fxVol = fx;
    if (!this.ctx) return;
    this.master.gain.value = 0.8 * (v / 0.7);
    this.sfx.gain.value = this.fxVol * 0.8;
    this._musGain();
  }
  // Music sits about 7 dB under the effects in a fight (it measured 10-13 dB under at the old 0.42), and a little lower in the hub where nothing covers it.
  _musGain(T = 0.4, delay = 0) {
    if (!this.ctx) return;
    const battle = this.mode.endsWith('battle') || this.mode.endsWith('boss');
    // per layer: the war layer's effects are louder (about -26.5 dB RMS in a fight against the market's -30.4), so its music is set higher to keep the same distance
    const I = this.inten === 'quiet' ? 0 : this.inten === 'skirmish' ? 1 : 2;
    const k = !battle ? 0.5 : this.mode.startsWith('cozy') ? [0.34, 0.4, 0.46][I] : [0.56, 0.68, 0.76][I];
    this.mus.gain.setTargetAtTime(this.musicVol * k, this.ctx.currentTime + delay, T);
    this.amb.gain.setTargetAtTime(this.fxVol / 0.7 * (1 - this.hush * 0.6), this.ctx.currentTime + delay * 0.4, Math.max(0.6, T));
  }

  // ------------- primitives -------------
  // Voice stealing by priority: as the mix fills, garnish goes first, then hits and hostile fire, then the player's guns.
  // What the player must hear (priority 3) keeps its voice until a hard ceiling. Loudness no longer decides.
  _full(gain) {
    if (this._bumpT) this._unbump(false);
    const n = this.live, p = this._pri;
    if (n <= 34) return false;
    if (p >= 3 ? n > 76 : p === 2 ? n > 52 : p === 1 ? n > 42 : true) { this.stats.dropped[p]++; return true; }
    if (p < 3 && n > 40 && gain < 0.05) { this.stats.dropped[p]++; return true; } // too quiet to be missed
    return false;
  }
  _env(g, t, a, d, peak) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  /** @param {OscillatorType} type @param {number} f0 @param {number} f1 @param {number} dur @param {number} gain
   *  @param {{ t?: number, dest?: AudioNode | null, attack?: number, lp?: number }} [opts] */
  tone(type, f0, f1, dur, gain, { t = 0, dest, attack = 0.004, lp } = {}) {
    const ctx = this.ctx; if (!ctx) return;
    if (!dest) { if (this._full(gain)) return; dest = this._out; }
    const at = ctx.currentTime + t;
    const o = ctx.createOscillator(); o.type = type; this.live++; o.onended = () => { this.live--; };
    o.frequency.setValueAtTime(Math.max(20, f0), at);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
    const g = ctx.createGain();
    this._env(g, at, attack, dur, gain);
    /** @type {AudioNode} */ let node = o;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); node = f; }
    node.connect(g); g.connect(dest || this.sfx);
    o.start(at); o.stop(at + dur + attack + 0.05);
  }
  /** @param {number} dur @param {number} gain
   *  @param {{ t?: number, type?: BiquadFilterType, f0?: number, f1?: number, q?: number, dest?: AudioNode | null, attack?: number }} [opts] */
  noise(dur, gain, { t = 0, type = 'lowpass', f0 = 2000, f1, q = 0.8, dest, attack = 0.002 } = {}) {
    const ctx = this.ctx; if (!ctx) return;
    if (!dest) { if (this._full(gain)) return; dest = this._out; }
    const at = ctx.currentTime + t;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; this.live++; s.onended = () => { this.live--; };
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), at + dur);
    const g = ctx.createGain();
    this._env(g, at, attack, dur, gain);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx);
    s.start(at, Math.random() * 1.5); s.stop(at + dur + 0.08);
  }

  // ------------- SFX -------------
  play(name, o = {}) {
    if (!this.ctx || this.vol <= 0 || this.fxVol <= 0) return;
    if (!this._gate(name, o)) return;
    if (this._bumpT) this._unbump(true);
    this._emit(name, o, CUES[name][1]);
  }
  _emit(name, o, pri) { const was = this._pri; this._pri = pri; try { this._sound(name, o); } finally { this._pri = was; } }
  // Cues added after the first set: warning tiers, set-pieces, pods, vehicles. Each has a market and a war voice. True when handled.
  _extra(name, o, v, p, cozy) {
    const r = () => 0.94 + Math.random() * 0.12;
    switch (name) {
      // warning tiers: 1 = something to notice, 2 = danger coming, 3 = critical. The war ones rise in pitch and urgency; the market ones add bells.
      case 'warn1': if (cozy) { this.tone('sine', mtof(81), 0, 0.3, 0.1 * v, { attack: 0.003 }); this.tone('sine', mtof(88), 0, 0.2, 0.035 * v, { t: 0.02 }); } else this.tone('square', 620, 620, 0.12, 0.13 * v, { lp: 2000 }); return true;
      case 'warn2': if (cozy) for (let i = 0; i < 2; i++) { this.tone('sine', mtof(83), 0, 0.28, 0.11 * v, { t: i * 0.2, attack: 0.003 }); this.tone('sine', mtof(95), 0, 0.18, 0.035 * v, { t: i * 0.2 }); } else for (let i = 0; i < 2; i++) this.tone('square', 760, 540, 0.15, 0.16 * v, { t: i * 0.2, lp: 2400 }); return true;
      case 'warn3': if (cozy) for (let i = 0; i < 4; i++) { this.tone('sine', mtof(86 + (i % 2) * 2), 0, 0.22, 0.12 * v, { t: i * 0.13, attack: 0.003 }); } else { for (let i = 0; i < 4; i++) this.tone('sawtooth', 880 + (i % 2) * 220, 600, 0.13, 0.15 * v, { t: i * 0.15, lp: 3000 }); this.tone('sine', 70, 40, 0.7, 0.3 * v, { attack: 0.05 }); } return true;
      // a set-piece arriving or ending: one long gesture, nothing else in the game sounds like it
      case 'setpiece': this._duck(0.5, 0.4); if (cozy) { [0, 7, 12, 19].forEach((n, i) => this.tone('sine', mtof(60 + n), 0, 1.1, 0.1 * v, { t: i * 0.09, attack: 0.01 })); this.tone('sine', 110, 70, 0.9, 0.3 * v, { attack: 0.04 }); } else { this.noise(2.2, 0.36 * v, { f0: 220, f1: 36, attack: 0.3 }); this.tone('sine', 48, 24, 2.0, 0.5 * v, { attack: 0.25 }); this.tone('sawtooth', 96, 97, 1.6, 0.1 * v, { lp: 320, attack: 0.3 }); this.noise(0.5, 0.2 * v, { t: 0.25, type: 'bandpass', f0: 2600, f1: 500, q: 3 }); } return true;
      case 'thump': this.tone('sine', (cozy ? 170 : 120) * p * r(), cozy ? 80 : 40, 0.18, (cozy ? 0.34 : 0.45) * v); this.noise(0.08, 0.16 * v, { f0: cozy ? 1400 : 800, f1: 200 }); return true; // weight with no blast in it
      case 'clank': if (cozy) { this.tone('triangle', 1400 * p * r(), 900, 0.07, 0.14 * v); this.tone('sine', 520 * p, 300, 0.09, 0.12 * v, { t: 0.02 }); } else { this.tone('square', 480 * p * r(), 160, 0.07, 0.2 * v, { lp: 2600 }); this.noise(0.09, 0.26 * v, { type: 'bandpass', f0: 2900 * r(), f1: 1200, q: 4 }); this.tone('sine', 150 * p, 60, 0.12, 0.2 * v, { t: 0.01 }); } return true; // metal on metal
      case 'shot': if (cozy) { this.tone('sine', 620 * p * r(), 980 * p, 0.05, 0.13 * v); } else { this.noise(0.06, 0.3 * v, { type: 'bandpass', f0: 2300 * r(), f1: 700, q: 0.8 }); this.tone('square', 260 * r() * p, 90 * p, 0.06, 0.15 * v); } return true; // a friendly gun that is not yours
      // arrival pods: fall, land, clamps, panels, weapon lock, ready
      case 'podFall': if (cozy) this.tone('sine', 1500, 420, 0.7, 0.08 * v, { attack: 0.15 }); else { this.noise(0.8, 0.26 * v, { type: 'bandpass', f0: 3200, f1: 500, q: 1.6, attack: 0.25 }); this.tone('sawtooth', 900, 180, 0.8, 0.05 * v, { lp: 1800, attack: 0.2 }); } return true;
      case 'podLand': this._duck(0.3); if (cozy) { this.tone('sine', 150, 55, 0.24, 0.55 * v); this.noise(0.14, 0.26 * v, { f0: 1500, f1: 300 }); this.tone('triangle', mtof(79), 0, 0.2, 0.06 * v, { t: 0.05 }); } else { this.tone('sine', 84, 26, 0.42, 0.7 * v); this.noise(0.3, 0.42 * v, { f0: 700, f1: 60 }); this.noise(0.12, 0.2 * v, { t: 0.04, type: 'bandpass', f0: 2400 * r(), f1: 900, q: 3 }); } return true;
      case 'podClamp': if (cozy) { this.tone('sine', 880 * r(), 600, 0.05, 0.12 * v); this.noise(0.04, 0.08 * v, { type: 'bandpass', f0: 2600, q: 2 }); } else { this.tone('square', 1700 * r(), 700, 0.03, 0.14 * v); this.noise(0.05, 0.3 * v, { type: 'bandpass', f0: 3600 * r(), f1: 1500, q: 3 }); } return true;
      case 'podPanel': if (cozy) { this.noise(0.12, 0.12 * v, { f0: 1200 * r(), f1: 300 }); this.tone('sine', 240 * r(), 130, 0.1, 0.14 * v); } else { this.tone('sawtooth', 210 * r(), 70, 0.16, 0.2 * v, { lp: 900 }); this.noise(0.16, 0.26 * v, { f0: 1100, f1: 160 }); } return true;
      case 'podLock': if (cozy) { this.tone('sine', mtof(84), 0, 0.14, 0.09 * v, { attack: 0.003 }); this.tone('sine', 300, 180, 0.06, 0.14 * v); } else { this.tone('square', 300 * p, 300 * p, 0.03, 0.2 * v, { lp: 1800 }); this.tone('square', 2100, 1500, 0.04, 0.09 * v, { t: 0.03 }); this.noise(0.05, 0.2 * v, { t: 0.02, type: 'highpass', f0: 4200 }); } return true;
      case 'podReady': if (cozy) [0, 4, 7].forEach((n, i) => this.tone('sine', mtof(84 + n), 0, 0.2, 0.08 * v, { t: i * 0.05, attack: 0.003 })); else { this.tone('sawtooth', 240, 720, 0.22, 0.12 * v, { lp: 2400, attack: 0.02 }); this.tone('square', 1320, 1320, 0.06, 0.1 * v, { t: 0.2 }); } return true;
      // vehicles
      case 'vehHorn': if (cozy) { this.tone('sine', 392, 392, 0.3, 0.14 * v, { attack: 0.02 }); this.tone('sine', 494, 494, 0.3, 0.1 * v, { attack: 0.02 }); } else { this.tone('sawtooth', 146 * p, 146 * p, 0.6, 0.2 * v, { lp: 700, attack: 0.04 }); this.tone('sawtooth', 185 * p, 185 * p, 0.6, 0.16 * v, { lp: 700, attack: 0.04 }); } return true;
      case 'vehBrake': this.noise(0.4, (cozy ? 0.08 : 0.16) * v, { type: 'bandpass', f0: cozy ? 2600 : 3400, f1: cozy ? 1800 : 2200, q: 6, attack: 0.05 }); return true;
      case 'vehDoor': if (cozy) this.noise(0.25, 0.08 * v, { type: 'bandpass', f0: 900, f1: 1500, q: 1.2, attack: 0.05 }); else { this.noise(0.3, 0.16 * v, { type: 'highpass', f0: 3200, f1: 1600, attack: 0.03 }); this.tone('square', 180, 120, 0.08, 0.1 * v, { t: 0.26, lp: 900 }); } return true;
      case 'tramBell': for (let i = 0; i < 2; i++) { this.tone('sine', mtof(cozy ? 88 : 81), 0, 0.5, 0.12 * v, { t: i * 0.22, attack: 0.003 }); this.tone('sine', mtof(cozy ? 88 : 81) * 2.76, 0, 0.2, 0.03 * v, { t: i * 0.22 }); } return true;
      case 'doorIn':
        if (cozy) {
          this.noise(0.14, 0.075 * v, { type: 'bandpass', f0: 980, f1: 420, q: 1.3, attack: 0.01 });
          this.tone('triangle', 250, 140, 0.06, 0.085 * v, { t: 0.04 });
          [84, 88].forEach((n, i) => {
            this.tone('sine', mtof(n), 0, 0.42, 0.095 * v, { t: 0.09 + i * 0.1, attack: 0.003 });
            this.tone('sine', mtof(n) * 2.76, 0, 0.18, 0.025 * v, { t: 0.09 + i * 0.1, attack: 0.002 });
          });
        } else {
          this.noise(0.24, 0.15 * v, { type: 'bandpass', f0: 2400, f1: 680, q: 1.5, attack: 0.015 });
          this.tone('sine', 124, 52, 0.16, 0.2 * v, { t: 0.11 });
          this.tone('square', 660, 660, 0.06, 0.085 * v, { t: 0.15, lp: 2200 });
          this.tone('square', 880, 880, 0.09, 0.095 * v, { t: 0.22, lp: 2400 });
        }
        return true;
      case 'doorOut':
        if (cozy) {
          [88, 84].forEach((n, i) => {
            this.tone('sine', mtof(n), 0, 0.34, 0.075 * v, { t: i * 0.095, attack: 0.003 });
            this.tone('sine', mtof(n) * 2.76, 0, 0.15, 0.02 * v, { t: i * 0.095, attack: 0.002 });
          });
          this.noise(0.18, 0.065 * v, { t: 0.06, type: 'bandpass', f0: 620, f1: 1100, q: 1.1, attack: 0.03 });
        } else {
          this.noise(0.22, 0.13 * v, { type: 'highpass', f0: 2800, f1: 1200, attack: 0.015 });
          this.tone('square', 880, 587, 0.11, 0.08 * v, { t: 0.05, lp: 2100 });
          this.tone('sine', 105, 48, 0.14, 0.16 * v, { t: 0.12 });
        }
        return true;
    }
    return false;
  }
  _sound(name, o) {
    const now = performance.now();
    const v = (o.vol ?? 1) * (o.wid && o.wid === this._streak.id && this._streak.n > 6 ? (this._streak.n % 2 ? 0.66 : 0.88) : 1); let p = o.pitch ?? 1;
    const r = () => 0.94 + Math.random() * 0.12;
    const cozy = Theme.idx === 0;
    if (o.wid && this._streak.id === o.wid && this._streak.n > 6) p *= 0.97 + hash(this._streak.n * 3.7) * 0.07; // a long burst wanders in pitch instead of drilling one note
    if (this._extra(name, o, v, p, cozy)) return;
    if (name === 'talk' && o.who && /chorus/i.test(o.who)) { // the Chorus: several soft voices, slightly out of step
      this.chorusT = now + 5000;
      const f = (o.f ? o.f * (cozy ? 0.93 : 0.62) : cozy ? 392 : 262) * (0.97 + Math.random() * 0.06);
      for (const [k, dt, g] of [[1, 0, 0.03], [1.26, 0.012, 0.022], [1.5, 0.026, 0.018], [0.75, 0.018, 0.02]]) this.tone('sine', f * k, f * k * 0.985, 0.07, g * v, { t: dt, attack: 0.012 });
      return;
    }
    if (name === 'explode') { // three blast families by size: a crack, the ordinary blast below, and a large one with a tail and falling debris
      const s = o.size ?? 1;
      if (s < 0.7) {
        if (cozy) { this.tone('sine', 420 * r(), 720, 0.06, 0.22 * v); this.noise(0.08, 0.16 * v, { f0: 2400, f1: 700 }); }
        else { this.noise(0.14, 0.4 * v, { type: 'bandpass', f0: 2400 * r(), f1: 600, q: 1.4 }); this.tone('sine', 150, 50, 0.14, 0.36 * v); }
        return;
      }
      if (s >= 1.6) {
        if (cozy) { this.tone('sine', 100, 50, 0.5, 0.4 * v, { attack: 0.01 }); for (let i = 0; i < 5; i++) this.tone('triangle', mtof(76 + ((i * 5) % 12)), 0, 0.2, 0.05 * v, { t: 0.2 + i * 0.07 }); }
        else { this.noise(1.3, 0.24 * v, { t: 0.15, f0: 300, f1: 40, attack: 0.1 }); for (let i = 0; i < 5; i++) this.noise(0.06, 0.14 * v, { t: 0.25 + Math.random() * 0.8, type: 'bandpass', f0: 900 + Math.random() * 2600, q: 5 }); }
      }
    }
    if (name === 'explode' || name === 'cannon' || name === 'rail' || name === 'land') this._duck(name === 'explode' ? Math.min(0.5, 0.25 + (o.size ?? 1) * 0.1) : 0.25);
    // weapon fire: one voice per weapon. Kitchen sounds in the market, hardware underneath.
    const V = o.wid ? this._voice(o.wid, o.dmg) : null;
    if (V) {
      p *= V.p;
      if (cozy) {
        const n = mtof(72 + V.note), b = V.br, own = COZY_FIRE[o.wid];
        if (own) own(this, p, v); else switch (name) {
          case 'auto': this.tone('sine', 520 * p * r(), 900 * p, 0.05, 0.16 * v); this.noise(0.03, 0.08 * v, { type: 'bandpass', f0: 2400 * b, q: 1.2 }); break; // pop
          case 'chain': this.tone('triangle', 1300 * p * r(), 900 * p, 0.03, 0.1 * v); break; // tick
          case 'flak': this.noise(0.16, 0.26 * v, { f0: 2200 * b, f1: 400 }); this.tone('sine', 240 * p, 120 * p, 0.14, 0.22 * v); break; // poof
          case 'cannon': this.tone('sine', 210 * p, 70 * p, 0.26, 0.42 * v); this.noise(0.12, 0.18 * v, { f0: 1400 * b, f1: 300 }); this.tone('triangle', n, 0, 0.12, 0.05 * v, { t: 0.03 }); break; // thoomp
          case 'plasma': this.tone('sine', 380 * p, 760 * p, 0.09, 0.2 * v); this.tone('sine', 620 * p, 300 * p, 0.14, 0.14 * v, { t: 0.06 }); break; // blorp
          case 'rail': this.tone('sine', 500 * p, 2400 * p, 0.2, 0.18 * v, { attack: 0.01 }); this.noise(0.14, 0.1 * v, { type: 'highpass', f0: 3000 }); break; // slide whistle
          case 'missile': this.noise(0.26, 0.16 * v, { type: 'bandpass', f0: 900 * b, f1: 3200, q: 1.6, attack: 0.03 }); this.tone('sine', 300 * p, 700 * p, 0.2, 0.06 * v); break; // fizz
          case 'mortar': this.tone('sine', 300 * p, 150 * p, 0.16, 0.3 * v); this.tone('sine', 150 * p, 420 * p, 0.1, 0.1 * v, { t: 0.1 }); break; // bloop
          case 'blade': this.noise(0.14, 0.22 * v, { type: 'bandpass', f0: 1800 * b, f1: 5200, q: 1.2, attack: 0.02 }); this.tone('triangle', n * 2, n, 0.1, 0.05 * v); break; // swish
          default: this.tone('sine', 500 * p, 800 * p, 0.06, 0.14 * v);
        }
        // character layer: each utensil has its own little note
        if (V.ch === 1) this.tone('triangle', n * 2, 0, 0.06, 0.035 * v, { t: 0.02 });
        else if (V.ch === 2) this.tone('sine', n / 2, n / 4, 0.1, 0.1 * v);
        else if (V.ch === 3) this.noise(0.08, 0.04 * v, { t: 0.03, type: 'highpass', f0: 5000 });
        else if (V.ch === 4) this.tone('sine', n, n * 1.5, 0.05, 0.04 * v, { t: 0.02 });
        return;
      }
      // war layer: the shared weapon voices below are pitched by p; add this weapon's character on top
      if (V.ch === 1) this.tone('square', 2400 * V.br, 1200, 0.02, 0.05 * v); // bolt clack
      else if (V.ch === 2) this.tone('sine', 70 * p, 34, 0.14, 0.26 * v); // sub thump
      else if (V.ch === 3) this.noise(0.22, 0.07 * v, { t: 0.04, type: 'highpass', f0: 4200 * V.br, f1: 1800 }); // gas tail
      else if (V.ch === 4) this.tone('sawtooth', 900 * p, 2000 * p, 0.05, 0.04 * v, { lp: 3600 }); // servo chirp
    }
    // Layer-specific voices: soft pops and chimes in the illusion, harsh metal and rumble underneath.
    if (cozy) {
      switch (name) {
        case 'explode': { const s = o.size ?? 1; this.noise(0.16 + s * 0.08, Math.min(0.7, 0.34 + s * 0.12) * v, { f0: 2600, f1: 500 }); this.tone('sine', 300, 760, 0.09, 0.4 * v); this.tone('sine', 150, 70, 0.18 + s * 0.06, Math.min(0.7, 0.36 + s * 0.1) * v); [0, 4, 7].forEach((n, i) => this.tone('triangle', mtof(79 + n + Math.round(Math.random() * 2) * 2), 0, 0.14, 0.06 * v, { t: 0.05 + i * 0.045 })); return; }
        case 'hit': this.tone('triangle', 900 * r(), 1300, 0.04, 0.1 * v); return;
        case 'eshot': this.tone('sine', 500 * r() * p, 900, 0.07, 0.12 * v); return;
        case 'hurt': this.tone('sine', 320, 140, 0.16, 0.36 * v); this.noise(0.07, 0.16 * v, { f0: 1800, f1: 500 }); return;
        case 'spawn': [0, 4, 7, 12].forEach((n, i) => this.tone('triangle', mtof(74 + n), 0, 0.1, 0.07 * v, { t: i * 0.05 })); return;
        case 'land': this.tone('sine', 140, 50, 0.22, 0.6 * v); this.noise(0.16, 0.3 * v, { f0: 1600, f1: 300 }); this.tone('triangle', 900, 500, 0.08, 0.08 * v, { t: 0.02 }); return;
        case 'death': this.tone('sine', 700 * p, 1500 * p, 0.09, 0.14 * v); this.tone('triangle', 1500 * p, 1100 * p, 0.12, 0.08 * v, { t: 0.08 }); return;
        case 'lowhp': this.tone('triangle', 880, 660, 0.12, 0.12 * v); this.tone('triangle', 660, 520, 0.14, 0.1 * v, { t: 0.16 }); return;
        case 'chime': [0, 7, 12, 16].forEach((n, i) => this.tone('sine', mtof(84 + n + (Math.random() < 0.5 ? 0 : 2)), 0, 0.5, 0.035 * v, { t: i * 0.16 + Math.random() * 0.05, attack: 0.01 })); return;
        case 'rumble': return;
        // --- kitchen versions of everything that used to fall through to the hardware sounds ---
        case 'auto': this.tone('sine', 520 * p * r(), 900 * p, 0.05, 0.14 * v); this.noise(0.03, 0.06 * v, { type: 'bandpass', f0: 2400, q: 1.2 }); return; // pop
        case 'chain': this.tone('triangle', 1300 * p * r(), 900 * p, 0.03, 0.09 * v); return; // tick
        case 'flak': this.noise(0.16, 0.22 * v, { f0: 2200, f1: 400 }); this.tone('sine', 240 * p, 120 * p, 0.14, 0.2 * v); return; // poof
        case 'cannon': this.tone('sine', 210 * p, 70 * p, 0.26, 0.4 * v); this.noise(0.12, 0.16 * v, { f0: 1400, f1: 300 }); return; // thoomp
        case 'plasma': this.tone('sine', 380 * p, 760 * p, 0.09, 0.18 * v); this.tone('sine', 620 * p, 300 * p, 0.14, 0.12 * v, { t: 0.06 }); return; // blorp
        case 'rail': this.tone('sine', 500 * p, 2400 * p, 0.2, 0.16 * v, { attack: 0.01 }); return; // slide whistle
        case 'missile': this.noise(0.26, 0.14 * v, { type: 'bandpass', f0: 900, f1: 3200, q: 1.6, attack: 0.03 }); this.tone('sine', 300 * p, 700 * p, 0.2, 0.05 * v); return; // fizz
        case 'mortar': this.tone('sine', 300 * p, 150 * p, 0.16, 0.28 * v); this.tone('sine', 150 * p, 420 * p, 0.1, 0.09 * v, { t: 0.1 }); return; // bloop
        case 'blade': this.noise(0.14, 0.2 * v, { type: 'bandpass', f0: 1800, f1: 5200, q: 1.2, attack: 0.02 }); return; // whisk swish
        case 'flame': this.noise(0.12, 0.09 * v, { type: 'bandpass', f0: 1500 * r(), f1: 2600, q: 1.4, attack: 0.03 }); if (Math.random() < 0.5) this.tone('sine', 500 * r(), 900, 0.05, 0.05 * v); return; // simmer and a bubble
        case 'charge': this.tone('sine', 300, 1200, o.dur || 0.55, 0.1 * v, { attack: 0.08 }); this.tone('triangle', 600, 2400, o.dur || 0.55, 0.03 * v, { attack: 0.1 }); return; // kettle coming to the boil
        case 'crit': [0, 7, 12].forEach((n, i) => this.tone('sine', mtof(88 + n), 0, 0.22, 0.09 * v, { t: i * 0.035, attack: 0.003 })); return; // glockenspiel ting
        case 'ehit': this.tone('sine', 420 * r(), 240, 0.07, 0.16 * v); this.noise(0.03, 0.05 * v, { f0: 1600, f1: 500 }); return; // plop
        case 'shield': this.tone('sine', mtof(86), 0, 0.3, 0.1 * v, { attack: 0.003 }); this.tone('sine', mtof(93), 0, 0.24, 0.05 * v, { t: 0.02 }); return; // spoon on a glass
        case 'step': this.tone('sine', 150 * p * r(), 90, 0.07, 0.16 * v); this.noise(0.03, 0.05 * v, { f0: 900, f1: 300 }); return; // pat
        case 'dash': this.noise(0.26, 0.2 * v, { type: 'bandpass', f0: 700, f1: 3200, q: 1.4, attack: 0.03 }); this.tone('sine', 300, 760, 0.2, 0.08 * v); return; // whoosh of an apron
        case 'jump': this.tone('sine', 260, 680, 0.18, 0.16 * v); return; // boing
        case 'vent': this.noise(0.9, 0.16 * v, { type: 'highpass', f0: 3600, f1: 1800, attack: 0.08 }); this.tone('sine', 1500, 1900, 0.7, 0.025 * v, { attack: 0.2 }); return; // kettle letting off steam
        case 'overheat': [0, 0, 0].forEach((n, i) => this.tone('sine', mtof(84), 0, 0.2, 0.12 * v, { t: i * 0.16, attack: 0.003 })); return; // oven timer
        case 'alarm': for (let i = 0; i < 3; i++) { this.tone('sine', mtof(81), 0, 0.3, 0.12 * v, { t: i * 0.24, attack: 0.003 }); this.tone('sine', mtof(93), 0, 0.2, 0.04 * v, { t: i * 0.24 }); } return; // service bell
        case 'break': this.noise(0.1, 0.2 * v, { type: 'bandpass', f0: 1800 * r(), f1: 600, q: 1.2 }); this.tone('sine', 260 * r(), 120, 0.09, 0.14 * v); this.tone('triangle', mtof(86 + Math.round(Math.random() * 5)), 0, 0.12, 0.04 * v, { t: 0.04 }); return; // crockery clatter
        case 'click': this.tone('sine', 900 * p, 700, 0.03, 0.1 * v); return;
        case 'hover': this.tone('sine', 1250 * p, 1250, 0.02, 0.035 * v); return;
        case 'equip': this.tone('sine', 220, 120, 0.1, 0.26 * v); this.noise(0.06, 0.1 * v, { type: 'bandpass', f0: 2000, q: 2 }); [0, 7].forEach((n, i) => this.tone('sine', mtof(84 + n), 0, 0.2, 0.06 * v, { t: 0.06 + i * 0.05 })); return; // lid on, ting
        case 'buy': [0, 4, 7, 12].forEach((s, i) => this.tone('sine', mtof(79 + s), 0, 0.22, 0.09 * v, { t: i * 0.06, attack: 0.003 })); return; // till bell
        case 'coin': { if (now - this.coinT > 700) this.coinChain = 0; this.coinT = now; this.coinChain = Math.min(12, this.coinChain + 1); const f = mtof(76 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][this.coinChain]); this.tone('sine', f, f, 0.09, 0.09 * v, { attack: 0.003 }); this.tone('triangle', f * 2, f * 2, 0.06, 0.03 * v, { t: 0.02 }); return; }
        case 'error': this.tone('sine', 300, 220, 0.12, 0.14 * v); this.tone('sine', 240, 180, 0.14, 0.12 * v, { t: 0.12 }); return; // uh-oh
        case 'glitch': if (o.soft) { this.tone('sine', 700, 500, 0.2, 0.08 * v); return; } break; // the dream slipping is allowed to sound wrong
        case 'win': [0, 4, 7, 12, 16, 19].forEach((s, i) => { this.tone('sine', mtof(72 + s), 0, 0.4, 0.1 * v, { t: i * 0.1, attack: 0.003 }); this.tone('triangle', mtof(60 + s), 0, 0.2, 0.05 * v, { t: i * 0.1 }); }); return;
        case 'lose': [0, -2, -3, -5].forEach((s, i) => this.tone('sine', mtof(67 + s), 0, 0.5, 0.11 * v, { t: i * 0.24, attack: 0.02 })); return; // a sigh, not a dirge
        case 'drop': this.tone('sine', 1200, 300, 0.8, 0.07 * v, { attack: 0.2 }); return; // something whistling down
        case 'beep': this.tone('sine', mtof(88) * p, 0, 0.12, 0.08 * v, { attack: 0.003 }); return; // little bell
        case 'repair': for (let i = 0; i < 5; i++) this.tone('sine', mtof(76 + i * 3), 0, 0.18, 0.1 * v, { t: i * 0.07, attack: 0.003 }); return;
        case 'talk': this.tone(o.wave === 'sawtooth' ? 'triangle' : 'sine', (o.f || 520) * (0.92 + Math.random() * 0.16), 0, 0.035, 0.05 * v); return; // soft blips for speech
        case 'tabs': this._tabs(o.mood, v); return;
        case 'purr': for (let i = 0; i < 6; i++) this.tone('sine', 52 + (i % 2) * 6, 46, 0.09, 0.14 * v, { t: i * 0.1, attack: 0.02 }); return;
      }
    } else {
      switch (name) {
        case 'explode': { const s = o.size ?? 1; this.noise(0.45 + s * 0.26, Math.min(0.8, 0.45 + s * 0.16) * v, { f0: 1100, f1: 45 }); this.tone('sine', 95, 24, 0.5 + s * 0.2, Math.min(0.8, 0.55 + s * 0.12) * v); this.tone('sawtooth', 70, 28, 0.4 + s * 0.15, 0.22 * v, { lp: 260 }); this.noise(0.1, 0.34 * v, { type: 'bandpass', f0: 3400 * r(), f1: 900, q: 3 }); this.noise(0.5 + s * 0.2, 0.1 * v, { t: 0.12, type: 'bandpass', f0: 500, f1: 180, q: 2 }); return; }
        case 'hit': this.tone('square', 1100 * r(), 420, 0.03, 0.09 * v); this.noise(0.025, 0.12 * v, { type: 'bandpass', f0: 4200, q: 3 }); return;
        case 'eshot': this.tone('sawtooth', 420 * r() * p, 120, 0.08, 0.12 * v, { lp: 2200 }); this.noise(0.05, 0.14 * v, { type: 'bandpass', f0: 1200, q: 1 }); return;
        case 'hurt': this.tone('sawtooth', 150, 48, 0.24, 0.4 * v, { lp: 1000 }); this.noise(0.18, 0.4 * v, { f0: 2400, f1: 150 }); this.tone('square', 2100 * r(), 300, 0.05, 0.08 * v); return;
        case 'spawn': this.tone('sawtooth', 900, 240, 0.32, 0.12 * v, { lp: 1800, attack: 0.02 }); this.tone('square', 60, 60, 0.3, 0.14 * v, { lp: 300 }); return;
        case 'rumble': this.noise(1.6, 0.32 * v, { f0: 300, f1: 40, attack: 0.25 }); this.tone('sine', 52, 26, 1.4, 0.4 * v, { attack: 0.2 }); return;
        case 'death': this.tone('sawtooth', 900 * p, 110, 0.36, 0.13 * v, { lp: 2400 }); this.tone('square', 1300 * p, 90, 0.3, 0.05 * v, { t: 0.02 }); this.noise(0.3, 0.14 * v, { type: 'bandpass', f0: 2600, f1: 400, q: 4 }); return;
        case 'lowhp': this.tone('sine', 62, 38, 0.14, 0.5 * v); this.tone('sine', 58, 34, 0.16, 0.4 * v, { t: 0.2 }); return;
        case 'chime': return;
        case 'tabs': case 'purr': return; // market-only voices
      }
    }
    switch (name) {
      case 'auto': this.noise(0.07, 0.42 * v, { type: 'bandpass', f0: 1900 * r(), f1: 500, q: 0.7 }); this.tone('square', 210 * r() * p, 70 * p, 0.07, 0.2 * v); break;
      case 'chain': this.noise(0.045, 0.3 * v, { type: 'bandpass', f0: 2600 * r(), f1: 900, q: 0.9 }); this.tone('square', 300 * r() * p, 110 * p, 0.04, 0.12 * v); break;
      case 'flak': this.noise(0.24, 0.6 * v, { f0: 3000, f1: 260 }); this.tone('sine', 130 * p, 44 * p, 0.2, 0.42 * v); break;
      case 'cannon': this.noise(0.36, 0.7 * v, { f0: 1600, f1: 120 }); this.tone('sine', 150 * p, 34 * p, 0.4, 0.6 * v); this.tone('square', 90 * p, 40, 0.12, 0.16 * v); break;
      case 'plasma': this.tone('sine', 620 * r() * p, 130 * p, 0.26, 0.34 * v); this.tone('sawtooth', 310 * p, 60, 0.2, 0.12 * v, { lp: 1400 }); this.noise(0.12, 0.14 * v, { type: 'bandpass', f0: 900, f1: 3000, q: 2 }); break;
      case 'rail': this.tone('sawtooth', 2600 * p, 70, 0.34, 0.3 * v, { lp: 5000 }); this.noise(0.3, 0.4 * v, { type: 'highpass', f0: 2400, f1: 300 }); this.tone('sine', 110 * p, 36, 0.4, 0.5 * v); break;
      case 'charge': this.tone('sawtooth', 180, 1400, o.dur || 0.55, 0.12 * v, { lp: 2600, attack: 0.08 }); break;
      case 'missile': this.noise(0.34, 0.3 * v, { type: 'bandpass', f0: 500 * r(), f1: 2600, q: 1.4, attack: 0.03 }); break;
      case 'mortar': this.tone('sine', 220 * p, 90 * p, 0.2, 0.42 * v); this.noise(0.16, 0.3 * v, { f0: 900, f1: 200 }); break;
      case 'blade':
        if (o.wid === 'w_tender') { this.tone('sine', 140 * p, 38 * p, 0.22, 0.42 * v); this.noise(0.16, 0.38 * v, { f0: 1800, f1: 180 }); this.tone('sawtooth', 320 * p, 90 * p, 0.14, 0.16 * v, { lp: 1800 }); }
        else if (o.wid === 'w_lash') { this.noise(0.13, 0.38 * v, { type: 'bandpass', f0: 1200, f1: 6200, q: 2.8, attack: 0.015 }); this.tone('sawtooth', 1400 * p, 420 * p, 0.07, 0.18 * v, { t: 0.04, lp: 4200 }); }
        else if (o.wid === 'w_lance') { this.tone('sine', 160 * p, 44 * p, 0.18, 0.38 * v); this.noise(0.14, 0.38 * v, { type: 'highpass', f0: 3800, f1: 700 }); this.tone('sawtooth', 680 * p, 140 * p, 0.14, 0.18 * v, { lp: 2600 }); }
        else if (o.wid === 'w_slicer') { this.noise(0.09, 0.32 * v, { type: 'highpass', f0: 6200, f1: 1800, attack: 0.005 }); this.tone('sawtooth', 1400 * p, 420 * p, 0.08, 0.14 * v, { lp: 4200 }); }
        else { this.noise(0.16, 0.4 * v, { type: 'highpass', f0: 5000, f1: 900, attack: 0.01 }); this.tone('sawtooth', 900 * p, 180 * p, 0.16, 0.18 * v, { lp: 3000 }); }
        break;
      case 'flame': this.noise(0.14, 0.2 * v, { type: 'bandpass', f0: 600 * r(), f1: 1100, q: 0.6, attack: 0.03 }); break;
      case 'eshot': this.tone('square', 520 * r() * p, 180, 0.07, 0.11 * v); this.noise(0.05, 0.12 * v, { type: 'bandpass', f0: 1400, q: 1 }); break;
      case 'explode': {
        const s = o.size ?? 1;
        this.noise(0.35 + s * 0.2, Math.min(1, 0.5 + s * 0.2) * v, { f0: 1500, f1: 60 });
        this.tone('sine', 110, 28, 0.4 + s * 0.15, Math.min(1, 0.6 + s * 0.15) * v);
        break;
      }
      case 'hit': this.tone('square', 1100 * r(), 500, 0.03, 0.09 * v); break;
      case 'crit': this.tone('square', 1500, 2200, 0.07, 0.14 * v); this.tone('triangle', 2200, 3000, 0.1, 0.1 * v, { t: 0.03 }); break;
      case 'ehit': this.tone('triangle', 360 * r(), 160, 0.06, 0.2 * v); break;
      case 'hurt': this.tone('sawtooth', 170, 60, 0.18, 0.34 * v, { lp: 1200 }); this.noise(0.12, 0.3 * v, { f0: 1200, f1: 200 }); break;
      case 'shield': this.tone('sine', 900 * r(), 1500, 0.08, 0.16 * v); break;
      case 'step': this.tone('sine', 86 * p * r(), 42, 0.09, 0.3 * v); this.noise(0.04, 0.12 * v, { f0: 700, f1: 200 }); break;
      case 'dash': this.noise(0.3, 0.34 * v, { type: 'bandpass', f0: 400, f1: 2800, q: 1.2, attack: 0.02 }); this.tone('sawtooth', 120, 420, 0.22, 0.1 * v, { lp: 900 }); break;
      case 'jump': this.tone('square', 150, 500, 0.2, 0.14 * v, { lp: 1200 }); this.noise(0.2, 0.26 * v, { type: 'bandpass', f0: 600, f1: 2000 }); break;
      case 'land': this.tone('sine', 100, 30, 0.3, 0.6 * v); this.noise(0.25, 0.38 * v, { f0: 900, f1: 80 }); break;
      case 'vent': this.noise(0.9, 0.3 * v, { type: 'highpass', f0: 3000, f1: 1200, attack: 0.05 }); break;
      case 'overheat': this.tone('square', 880, 880, 0.09, 0.2 * v); this.tone('square', 660, 660, 0.09, 0.2 * v, { t: 0.12 }); this.tone('square', 880, 880, 0.09, 0.2 * v, { t: 0.24 }); break;
      case 'coin': {
        if (now - this.coinT > 700) this.coinChain = 0;
        this.coinT = now; this.coinChain = Math.min(12, this.coinChain + 1);
        const f = mtof(76 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][this.coinChain]);
        this.tone('square', f, f, 0.05, 0.08 * v); this.tone('square', f * 1.5, f * 1.5, 0.09, 0.07 * v, { t: 0.04 });
        break;
      }
      case 'spawn': this.tone('sine', 300, 1200, 0.3, 0.12 * v, { attack: 0.05 }); break;
      case 'alarm': for (let i = 0; i < 3; i++) this.tone('square', 740, 520, 0.16, 0.16 * v, { t: i * 0.22, lp: 2400 }); break;
      case 'repair': for (let i = 0; i < 5; i++) this.tone('triangle', mtof(72 + i * 3), mtof(72 + i * 3), 0.1, 0.14 * v, { t: i * 0.07 }); break;
      case 'break': this.noise(0.12, 0.34 * v, { type: 'bandpass', f0: 1400 * r(), f1: 400, q: 1.2 }); this.tone('square', 190 * r(), 80, 0.08, 0.16 * v); this.noise(0.2, 0.12 * v, { t: 0.05, type: 'highpass', f0: 3000 }); break;
      case 'click': this.tone('square', 700 * p, 500, 0.035, 0.12 * v); break;
      case 'hover': this.tone('triangle', 1250 * p, 1250, 0.02, 0.05 * v); break;
      case 'equip': this.tone('sine', 150, 70, 0.12, 0.4 * v); this.noise(0.08, 0.25 * v, { type: 'bandpass', f0: 2400, q: 2 }); this.tone('sawtooth', 300, 520, 0.14, 0.07 * v, { t: 0.06, lp: 1600 }); break;
      case 'buy': [0, 4, 7, 12].forEach((s, i) => this.tone('square', mtof(72 + s), mtof(72 + s), 0.08, 0.11 * v, { t: i * 0.06 })); break;
      case 'error': this.tone('square', 160, 110, 0.14, 0.2 * v, { lp: 900 }); break;
      case 'talk': this.tone(o.wave || 'square', (o.f || 520) * (0.92 + Math.random() * 0.16), 0, 0.03, 0.05 * v, { lp: 2600 }); break;
      case 'glitch': for (let i = 0; i < 6; i++) { this.noise(0.05, 0.3 * v, { t: i * 0.07 * Math.random() * 2, type: 'bandpass', f0: 300 + Math.random() * 5000, q: 4 }); this.tone('square', 60 + Math.random() * 1400, 0, 0.04, 0.1 * v, { t: i * 0.09 }); } break;
      case 'win': [0, 4, 7, 12, 16].forEach((s, i) => this.tone('square', mtof(67 + s), mtof(67 + s), 0.18, 0.13 * v, { t: i * 0.11 })); break;
      case 'lose': [0, -1, -3, -7].forEach((s, i) => this.tone('sawtooth', mtof(55 + s), mtof(55 + s), 0.3, 0.14 * v, { t: i * 0.22, lp: 900 })); break;
      case 'drop': this.noise(0.9, 0.3 * v, { type: 'bandpass', f0: 2600, f1: 300, q: 1, attack: 0.3 }); break;
      case 'beep': this.tone('square', 1000 * p, 1000 * p, 0.05, 0.1 * v); break;
    }
  }

  // Continuous sounds (laser hum, flame roar, shield).
  loop(name, on) {
    const ctx = this.ctx; if (!ctx) return;
    let L = this.loops[name];
    if (on && !L) {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(this.sfx);
      const nodes = [];
      if (Theme.idx === 0) { // market: a hum for beams, a simmer for sprays, never a roar
        const T = COZY_LOOP[name.split(':')[1]] || null; // each beam hums and each flame hisses in its own voice (the weapon id rides on the loop's name)
        if (name.startsWith('laser')) { const o = ctx.createOscillator(); o.type = (T && T.w) || 'sine'; o.frequency.value = T ? T.f : 520; const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = T ? T.f2 : 782; const g2 = ctx.createGain(); g2.gain.value = 0.3; o.connect(g); o2.connect(g2); g2.connect(g); o.start(); o2.start(); nodes.push(o, o2);
          if (T && T.wob) { const lf = ctx.createOscillator(), lg = ctx.createGain(); lf.frequency.value = T.wob; lg.gain.value = T.f * 0.04; lf.connect(lg); lg.connect(o.frequency); lf.start(); nodes.push(lf); } L = { g, nodes, peak: T && T.peak ? T.peak : 0.06 }; }
        else { const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = T && T.hp ? 'highpass' : 'bandpass'; f.frequency.value = T ? T.f : name.startsWith('flame') ? 2200 : 3000; f.Q.value = T && T.q ? T.q : 1.2; s.connect(f); f.connect(g); s.start(); nodes.push(s); L = { g, nodes, peak: T && T.peak ? T.peak : name.startsWith('flame') ? 0.1 : 0.05 }; }
      } else if (name.startsWith('laser')) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 440;
        const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 663;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 2;
        o.connect(f); o2.connect(f); f.connect(g); o.start(); o2.start(); nodes.push(o, o2);
        L = { g, nodes, peak: 0.1 };
      } else {
        const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = name.startsWith('flame') ? 700 : 2200; f.Q.value = 0.7;
        s.connect(f); f.connect(g); s.start(); nodes.push(s);
        L = { g, nodes, peak: name.startsWith('flame') ? 0.3 : 0.08 };
      }
      this.loops[name] = L;
    }
    if (!L) return;
    L.g.gain.setTargetAtTime(on ? L.peak : 0, ctx.currentTime, 0.04);
    if (!on) {
      const l = L; delete this.loops[name];
      setTimeout(() => { for (const n of l.nodes) { try { n.stop(); } catch { /* already stopped */ } } l.g.disconnect(); }, 300);
    }
  }
  stopLoops() { for (const k of Object.keys(this.loops)) this.loop(k, false); }

  // ------------- music -------------
  /** @param {string} mode @param {{ fadeIn?: number, delay?: number }} [opts] */
  setMusic(mode, opts) {
    if (this.held && typeof document !== 'undefined' && !document.hidden) this.suspend(false); // leaving a paused battle by any road starts the sound again
    const fi = opts && opts.fadeIn ? opts.fadeIn : 0;
    const dl = opts && opts.delay !== undefined ? opts.delay : 1.25;
    if (mode === this.mode && !fi) return;
    this.mode = mode; this.step = 0;
    if (!(mode.endsWith('battle') || mode.endsWith('boss'))) { this.hush = 0; this.inten = 'skirmish'; this.danger = 0; this.bossOn = false; this.murmur = 0; }
    if (!this.ctx) {
      this._pendingFade = fi > 0 ? { fadeIn: fi, delay: dl } : null;
      return;
    }
    this._pendingFade = null;
    if (fi > 0) {
      this.nextT = this.ctx.currentTime + dl;
      this.mus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.mus.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.bedG.gain.cancelScheduledValues(this.ctx.currentTime);
      this.bedG.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this._bed(Math.max(0.8, fi * 0.45));
      this._musGain(fi * 0.42, dl * 0.5);
    } else {
      this.nextT = this.ctx.currentTime + 0.1;
      this._bed();
      this._musGain(0.25);
    }
  }
  // ---- what the fight is doing, set once a frame by followBattle() in music.js ----
  // intensity follows the director: 'quiet' (travel), 'skirmish', 'peak', 'surge' (a horde); the music thins or thickens to match.
  setIntensity(k) { if (k === this.inten) return; this.inten = k; this._musGain(1.2); }
  setDanger(on) { this.danger = on ? 1 : 0; }            // low health: a heartbeat under everything
  setBoss(on) { this.bossOn = !!on; }                    // any boss or woken mini-boss gets the boss arrangement
  setMotif(n) { this.motif = n | 0; }                    // each mission has its own turn of the tune and its own key
  setMurmur(k) { this.murmur = clamp01(k); if (this.ctx && this.murG) this.murG.gain.setTargetAtTime(this.murmur * 0.5, this.ctx.currentTime, 0.8); } // the Chorus, louder near its taps and nodes
  // A continuous bed under the notes: a warm room hum in the market, wind and a low drone in the war layer.
  _bed(tau = 0.8) {
    const ctx = this.ctx; if (!ctx) return;
    const layer = this.mode === 'none' ? '' : this.mode.startsWith('cozy') ? 'cozy' : 'horror';
    const battle = this.mode.endsWith('battle') || this.mode.endsWith('boss');
    if (layer !== this.bedMode) {
      const old = this.bedNodes; this.bedNodes = null; this.bedMode = layer;
      this.bedG.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      if (old) setTimeout(() => { for (const n of old) { try { n.stop(); } catch { /* not a source */ } try { n.disconnect(); } catch { /* gone */ } } }, 900);
      if (layer) {
        const nodes = [], out = ctx.createGain(); out.gain.value = 1; out.connect(this.bedG); nodes.push(out);
        const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
        const f = ctx.createBiquadFilter(); f.type = layer === 'cozy' ? 'bandpass' : 'lowpass'; f.frequency.value = layer === 'cozy' ? 700 : 240; f.Q.value = layer === 'cozy' ? 0.4 : 0.7;
        const ng = ctx.createGain(); ng.gain.value = layer === 'cozy' ? 0.05 : 0.22;
        s.connect(f); f.connect(ng); ng.connect(out); s.start(); nodes.push(s);
        const lfo = ctx.createOscillator(); lfo.frequency.value = layer === 'cozy' ? 0.11 : 0.07; const lg = ctx.createGain(); lg.gain.value = layer === 'cozy' ? 0.02 : 0.1; lfo.connect(lg); lg.connect(ng.gain); lfo.start(); nodes.push(lfo); // slow swell
        /** @type {Array<[number, OscillatorType, number]>} */
        const tones = layer === 'cozy' ? [[mtof(48), 'sine', 0.05], [mtof(55), 'sine', 0.035], [mtof(64), 'triangle', 0.018]] : [[mtof(26), 'sawtooth', 0.07], [mtof(26.12), 'sawtooth', 0.07], [mtof(33), 'sine', 0.05]];
        for (const [fr, type, g] of tones) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = fr; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = layer === 'cozy' ? 900 : 180; const og = ctx.createGain(); og.gain.value = g; o.connect(lp); lp.connect(og); og.connect(out); o.start(); nodes.push(o); }
        if (layer === 'cozy') { // people talking, something frying: two more quiet layers that the fight hushes
          const amb = (this.ambG = ctx.createGain()); amb.gain.value = 1; amb.connect(out); nodes.push(amb);
          // chatter: three bands of noise, each swelling at its own speaking pace
          for (const [fq, rate, lvl] of [[420, 2.3, 0.05], [760, 3.1, 0.04], [1250, 4.3, 0.022]]) {
            const s2 = ctx.createBufferSource(); s2.buffer = this.noiseBuf; s2.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = 2.2;
            const vg = ctx.createGain(); vg.gain.value = lvl * 0.5; const l2 = ctx.createOscillator(); l2.frequency.value = rate; const l2g = ctx.createGain(); l2g.gain.value = lvl * 0.5; l2.connect(l2g); l2g.connect(vg.gain);
            const l3 = ctx.createOscillator(); l3.frequency.value = rate * 0.137; const l3g = ctx.createGain(); l3g.gain.value = 90; l3.connect(l3g); l3g.connect(bp.frequency);
            s2.connect(bp); bp.connect(vg); vg.connect(amb); s2.start(0, Math.random()); l2.start(); l3.start(); nodes.push(s2, l2, l3);
          }
          // sizzle: a thin band of hiss that comes and goes
          const sz = ctx.createBufferSource(); sz.buffer = this.noiseBuf; sz.loop = true; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5200;
          const sg = ctx.createGain(); sg.gain.value = 0.012; const sl = ctx.createOscillator(); sl.frequency.value = 0.19; const slg = ctx.createGain(); slg.gain.value = 0.009; sl.connect(slg); slg.connect(sg.gain);
          sz.connect(hp); hp.connect(sg); sg.connect(amb); sz.start(0, Math.random()); sl.start(); nodes.push(sz, sl);
        } else {
          // war layer: the Chorus murmuring (many held voices drifting against each other), silent until a tap or node is near.
          this.ambG = null;
          const mur = (this.murG = ctx.createGain()); mur.gain.value = this.murmur * 0.5; mur.connect(this.amb); nodes.push(mur);
          const mf = ctx.createBiquadFilter(); mf.type = 'bandpass'; mf.frequency.value = 520; mf.Q.value = 0.9; mf.connect(mur); nodes.push(mf);
          for (const [m, det, rate] of [[57, -9, 0.13], [60, 7, 0.17], [64, -4, 0.11], [67, 11, 0.19], [72, -13, 0.07]]) {
            const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(m); o.detune.value = det;
            const vg = ctx.createGain(); vg.gain.value = 0.03; const l = ctx.createOscillator(); l.frequency.value = rate; const lg = ctx.createGain(); lg.gain.value = 0.028; l.connect(lg); lg.connect(vg.gain);
            const l2 = ctx.createOscillator(); l2.frequency.value = rate * 2.7; const l2g = ctx.createGain(); l2g.gain.value = 9; l2.connect(l2g); l2g.connect(o.detune);
            o.connect(vg); vg.connect(mf); o.start(); l.start(); l2.start(); nodes.push(o, l, l2);
          }
        }
        if (layer === 'cozy') this.murG = null;
        this.bedNodes = nodes;
      }
    }
    if (layer) this.bedG.gain.setTargetAtTime(battle ? (layer === 'cozy' ? 0.7 : 0.45) : 1, ctx.currentTime + 0.25, tau);
  }
  // 0 = the market carries on, 1 = a fight is right here and everyone has gone quiet.
  setHush(k) {
    this.hush = Math.max(0, Math.min(1, k));
    if (this.ctx && this.ambG) this.ambG.gain.setTargetAtTime(1 - this.hush * 0.85, this.ctx.currentTime, 0.6);
    if (this.ctx && this.amb) this.amb.gain.setTargetAtTime(this.fxVol / 0.7 * (1 - this.hush * 0.6), this.ctx.currentTime, 0.6);
  }
  // War layer, when nobody is fighting right here: fighting somewhere else. Far thumps, a rattle of fire, a long groan of metal.
  _farWar(dt) {
    if (this.hush >= 0.6) return;
    this.ambT -= dt; if (this.ambT > 0) return; this.ambT = 3 + Math.random() * 7;
    const d = this.amb, q = (1 - this.hush) * 0.9, k = Math.random();
    if (k < 0.45) { const n = 1 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) { const t = i * (0.35 + Math.random() * 0.5); this.tone('sine', 62 + Math.random() * 20, 30, 0.6, 0.07 * q, { t, dest: d, attack: 0.03 }); this.noise(0.7, 0.03 * q, { t, dest: d, f0: 380, f1: 90, attack: 0.05 }); } }
    else if (k < 0.8) { const n = 4 + ((Math.random() * 7) | 0); for (let i = 0; i < n; i++) this.noise(0.05, 0.02 * q, { t: i * 0.09 + Math.random() * 0.03, dest: d, type: 'bandpass', f0: 900 + Math.random() * 500, q: 1.5 }); }
    else this.tone('sawtooth', 70 + Math.random() * 30, 52, 2.2, 0.025 * q, { dest: d, lp: 260, attack: 0.6 });
  }
  // Tabs speaks with a little three-note motif; which one depends on its mood.
  _tabs(mood, v = 1) {
    const M = { bright: [0, 4, 7], overconfident: [0, 7, 12], dismissive: [7, 4, 0], concerned: [0, 3, 2], skeptical: [0, 2, 0], shock: [0, 6, 12], resolved: [0, 5, 7], warm: [0, 4, 9], sleepy: [4, 2, 0] };
    const now = performance.now(); if (now - (this.last.tabsJ || 0) < 700) return; this.last.tabsJ = now;
    (M[mood] || M.bright).forEach((n, i) => { this.tone('sine', mtof(81 + n), 0, 0.26, 0.07 * v, { t: i * 0.085, attack: 0.003 }); this.tone('triangle', mtof(69 + n), 0, 0.12, 0.03 * v, { t: i * 0.085 }); });
  }
  // plucked string: a bright start that dies quickly over a rounder body (ukulele, near enough)
  _pluck(midi, t, gain, dur = 0.5) {
    this._mnote('triangle', midi, t, dur, gain, { lp: 2600, attack: 0.003 });
    this._mnote('sine', midi + 12, t, dur * 0.3, gain * 0.35, { attack: 0.002 });
  }
  // bell bar: pure tone with a quiet high partial, long ring, into the echo
  _bell(midi, t, gain) {
    this._mnote('sine', midi, t, 0.9, gain, { wet: true, attack: 0.002 });
    this._mnote('sine', midi + 19, t, 0.25, gain * 0.2, { attack: 0.002 });
  }
  // reeds: two slightly spread squares behind a low filter, slow to speak (accordion)
  _reed(midi, t, dur, gain) {
    const ctx = /** @type {AudioContext} */ (this.ctx); // music clock only (see _mnote)
    for (const det of [-5, 6]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = mtof(midi); o.detune.value = det; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.3); g.gain.setValueAtTime(gain, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(f); f.connect(g); g.connect(this.mus); o.start(t); o.stop(t + dur + 0.05); }
  }
  // soft brass: a saw that opens as it swells
  _horn(midi, t, dur, gain) {
    const ctx = /** @type {AudioContext} */ (this.ctx), o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(midi);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1300, t + dur * 0.4); f.frequency.linearRampToValueAtTime(500, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.12, dur * 0.3)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(this.mus); g.connect(this.delay); o.start(t); o.stop(t + dur + 0.05);
  }
  // the odd bird and a far-off bell, when nobody is fighting
  _ambience(dt) {
    if (this.hush >= 0.5 && !this.mode.endsWith('hub')) return;
    this.ambT -= dt; if (this.ambT > 0) return; this.ambT = 2.5 + Math.random() * 6;
    const d = this.mus, q = 1 - this.hush;
    if (Math.random() < 0.7) { const f = 2600 + Math.random() * 1400, n = 2 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) this.tone('sine', f * (1 + (i % 2) * 0.12), f * 1.25, 0.07, 0.035 * q, { t: i * 0.11, dest: d, attack: 0.01 }); }
    else { const m = mtof(64 + [0, 5, 7][(Math.random() * 3) | 0]); this.tone('sine', m, m, 1.6, 0.03 * q, { dest: d, attack: 0.004 }); this.tone('sine', m * 2.76, m * 2.76, 0.7, 0.008 * q, { dest: d, attack: 0.004 }); }
  }
  /** Called only by the music clock, which init() starts once the context exists.
   *  @param {OscillatorType} type @param {number} midi @param {number} t @param {number} dur @param {number} gain
   *  @param {{ lp?: number, wet?: boolean, attack?: number }} [opts] */
  _mnote(type, midi, t, dur, gain, { lp, wet, attack = 0.008 } = {}) {
    const ctx = /** @type {AudioContext} */ (this.ctx);
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(midi);
    const g = ctx.createGain();
    this._env(g, t, attack, dur, gain);
    /** @type {AudioNode} */ let n = o;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); n = f; }
    n.connect(g); g.connect(this.mus);
    if (wet) g.connect(this.delay);
    o.start(t); o.stop(t + dur + attack + 0.1);
  }
  /** music clock only (see _mnote) @param {number} t @param {number} dur @param {number} gain @param {number} f0 @param {BiquadFilterType} [type] */
  _mnoise(t, dur, gain, f0, type = 'highpass') {
    const ctx = /** @type {AudioContext} */ (this.ctx);
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = f0;
    const g = ctx.createGain(); this._env(g, t, 0.002, dur, gain);
    s.connect(f); f.connect(g); g.connect(this.mus);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  _schedule() {
    const ctx = this.ctx;
    if (!ctx || this.mode === 'none' || this.musicVol <= 0 || ctx.state !== 'running') return;
    if (this.nextT < ctx.currentTime) this.nextT = ctx.currentTime + 0.05;
    const cozy = this.mode.startsWith('cozy'), fight = this.mode.endsWith('battle') || this.mode.endsWith('boss'), boss = fight && (this.mode.endsWith('boss') || this.bossOn);
    const epi = this.mode.endsWith('epilogue'), rest = epi || this.mode.endsWith('debrief'), sad = rest && !epi && this.mood < 0;
    // I: 0 = travel between fights, 1 = a fight, 2 = a peak, a surge or a boss. "battle" below means the busy arrangement.
    const I = !fight ? 1 : boss ? 2 : this.inten === 'quiet' ? 0 : this.inten === 'skirmish' ? 1 : 2, battle = fight && I >= 1, peak = fight && I === 2;
    // each mission plays in its own key with its own turn of the tune
    const key = fight || rest ? [0, 2, -3, 5, -2, 3, -5, 7, -4, 1][this.motif % 10] : 0, ms = (fight || rest ? this.motif : 0) * 17.13;
    const bpm = cozy ? (fight ? (boss ? 122 : I === 2 ? 120 : I === 0 ? 106 : 116) : rest ? 84 : 100) : (fight ? (boss ? 150 : I === 2 ? 146 : I === 0 ? 120 : 142) : rest ? 60 : 72);
    if (cozy) this._ambience(0.06); else this._farWar(0.06);
    const sp = 60 / bpm / 4, chorus = this.chorusT > performance.now();
    while (this.nextT < ctx.currentTime + 0.25) {
      const t = this.nextT, s = this.step % 16, bar = Math.floor(this.step / 16);
      // low health: a heartbeat under everything, in both layers
      if (this.danger && fight && (s === 0 || s === 3 || s === 8 || s === 11)) this.tone('sine', 58, 34, 0.17, s % 8 === 0 ? 0.5 : 0.32, { t: t - ctx.currentTime, dest: this.mus });
      // the Chorus's theme while it is speaking: four soft voices entering one after another on a falling line
      if (chorus && s % 8 === 0) { const cr = (cozy ? 60 : 50) + key + [0, -2, -4, -5][bar % 4]; [12, 15, 19, 22].forEach((n, i) => this._mnote('sine', cr + n, t + i * 0.045, sp * 7, 0.032, { wet: true, attack: 0.22 })); }
      if (cozy) {
        // I vi IV V in C, a bar each; the fight adds a shaker, a walking bass and a busier tune, never an edge
        const roots = (sad ? [57, 53, 50, 52] : [60, 57, 53, 55]).map((n) => n + key), minor = sad ? [1, 0, 1, 1] : [0, 1, 0, 0];
        const ci = bar % 4, root = roots[ci], third = minor[ci] ? 3 : 4;
        const chord = [root, root + third, root + 7, root + 12];
        const pent = [0, 2, 4, 7, 9, 12, 14, 16];
        const sw = s % 2 === 1 ? sp * 0.28 : 0; // swung off-beats
        const tt = t + sw;
        // accordion holds the chord
        if (s === 0) for (const n of [root - 12, root + third - 12, root + 7 - 12]) this._reed(n, t, sp * 15.5, 0.016);
        // bass: plucked, root then fifth (walks in a fight)
        if (s % 8 === 0) this._mnote('triangle', root - 24, t, sp * 3.4, 0.34, { lp: 520, attack: 0.004 });
        if (s % 8 === 4) this._mnote('triangle', root - 17, t, sp * 2.6, 0.28, { lp: 600, attack: 0.004 });
        if (battle && s % 8 === 6) this._mnote('triangle', root - 19, t, sp * 1.6, 0.2, { lp: 600, attack: 0.004 });
        // ukulele: down on the beat, up on the swung off-beat
        if (s % 4 === 0) chord.slice(0, 3).forEach((n, i) => this._pluck(n, t + i * 0.012, 0.075, 0.5));
        else if (!rest && (s % 4 === 2 || (battle && s % 4 === 3))) chord.slice(1).forEach((n, i) => this._pluck(n, tt + (2 - i) * 0.01, 0.05, 0.3));
        // glockenspiel carries the tune (busier at a peak, sparse after the mission)
        const h = hash(bar * 16 + s + (battle ? 400 : 0) + ms);
        if ((s % 4 === 0 && h > (rest ? 0.55 : 0.35)) || (!rest && s % 4 === 2 && h > 0.6) || (battle && s % 2 === 1 && h > (peak ? 0.62 : 0.8))) {
          const idx = Math.floor(hash(bar * 7.3 + s * 1.7 + ms) * pent.length);
          this._bell(84 + key + (pent[idx] + (ci === 1 ? 9 : ci === 2 ? 5 : ci === 3 ? 7 : 0)) % 12 + (pent[idx] >= 12 ? 12 : 0), tt, 0.085);
        }
        // travel between fights: one soft pulse a bar keeps the mission moving without the fight's rhythm
        if (fight && !battle && s === 0) this.tone('sine', 130, 70, 0.1, 0.1, { t: t - ctx.currentTime, dest: this.mus });
        // a horn answers every fourth bar (every other bar in a fight, every bar at a peak)
        if (s === 8 && (bar % 4 === 3 || (battle && bar % 2 === 1) || peak)) { this._horn(root + 7 - 12, t, sp * 3.5, 0.06); this._horn(root + (ci === 3 ? 11 : 12) - 12, t + sp * 4, sp * 4, 0.07); }
        // rhythm: brushes and a shaker; a soft thump when it is busy, deeper for the big one
        if (s % 4 === 2) this._mnoise(t, 0.05, 0.035, 5200);
        if (battle) {
          this._mnoise(tt, 0.025, s % 2 ? 0.03 : 0.05, 7500);
          if (s % 8 === 0) this.tone('sine', 150, 70, 0.1, boss ? 0.24 : 0.17, { t: t - ctx.currentTime, dest: this.mus });
          if (s % 8 === 4) this._mnoise(t, 0.08, 0.1, 2200, 'bandpass');
          if (peak && s % 8 === 2) this.tone('sine', 190, 90, 0.07, 0.12, { t: t - ctx.currentTime, dest: this.mus }); // a skip in the step
        }
      } else {
        const roots = [38, 34, 31, 33].map((n) => n + key + (epi ? 2 : 0));
        const ci = Math.floor(bar / 2) % 4, root = roots[ci];
        const min = epi ? [0, 4, 7, 11, 12, 16] : [0, 3, 7, 10, 12, 15]; // the epilogue is the one place the war layer is allowed a major chord
        if (battle) {
          const acc = s % 4 === 0 ? 0.26 : 0.15;
          if (s % 2 === 0 || hash(bar + s * 3.1 + ms) > 0.5) this._mnote('sawtooth', root + (s % 8 === 6 ? 12 : 0), t, sp * 0.9, acc, { lp: s % 4 === 0 ? 900 : 520 });
          if (s % 4 === 0) this.tone('sine', 140, 36, 0.14, 0.5, { t: t - ctx.currentTime, dest: this.mus });
          if (s % 8 === 4) this._mnoise(t, 0.12, 0.3, 1500, 'bandpass');
          if (s % 2 === 1 || peak) this._mnoise(t, 0.025, boss ? 0.12 : peak ? 0.09 : 0.07, 8000);
          if (peak && s % 4 === 2) this._mnote('sawtooth', root + 12, t, sp * 0.8, 0.12, { lp: 700 }); // the bass doubles up
          const h = hash(bar * 3.3 + s * 9.1 + ms);
          if (h > (boss ? 0.55 : peak ? 0.6 : 0.7)) this._mnote('square', root + 24 + min[Math.floor(hash(bar * 5 + s + ms) * min.length)], t, sp * 1.5, 0.06, { wet: true, lp: 2400 });
          if (s === 0 && bar % 2 === 0) { this._mnote('sawtooth', root + 12, t, sp * 30, 0.05, { lp: 700 }); this._mnote('sawtooth', root + 19, t, sp * 30, 0.04, { lp: 700 }); }
        } else {
          if (s === 0) { this._mnote('sawtooth', root, t, sp * 15, 0.14, { lp: 260 }); this._mnote('sine', root + 7, t, sp * 15, 0.1); }
          const h = hash(bar * 2.7 + s * 5.9 + ms);
          if (s % 4 === 0 && h > 0.45) this._mnote('triangle', root + 36 + min[Math.floor(h * 60) % min.length], t, sp * 6, 0.07, { wet: true });
          if (fight && s % 8 === 0) this.tone('sine', 110, 40, 0.3, 0.2, { t: t - ctx.currentTime, dest: this.mus }); // travel: a slow pulse, no drums
          if (s === 8 && bar % 2 === 1) this._mnoise(t, 0.6, 0.03, 300, 'lowpass');
        }
      }
      this.nextT += sp;
      this.step++;
    }
  }
}
