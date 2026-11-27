// Fully synthesised audio: SFX and generative music. No asset files.
import { Theme } from './theme.js';
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.vol = 0.7; this.musicVol = 0.6;
    this.last = {};
    this.loops = {};
    this.mode = 'none'; this.step = 0; this.nextT = 0; this.timer = null;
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
  _duck(amt, hold = 0.25) { if (!this.ctx) return; const g = this.duck.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1 - amt, t, 0.015); g.setTargetAtTime(1, t + hold, 0.3); }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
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
    this.setVolumes(this.vol, this.musicVol);
    this._bed();
    this.timer = setInterval(() => this._schedule(), 60);
  }

  setVolumes(v, m) {
    this.vol = v; this.musicVol = m;
    if (!this.ctx) return;
    this.sfx.gain.value = v * 0.8;
    this.mus.gain.value = m * 0.42;
  }

  // ------------- primitives -------------
  _env(g, t, a, d, peak) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  tone(type, f0, f1, dur, gain, { t = 0, dest, attack = 0.004, lp } = {}) {
    const ctx = this.ctx; if (!ctx) return;
    if (!dest && this.live > 44 && gain < 0.25) return; // busy: drop the quiet ones
    const at = ctx.currentTime + t;
    const o = ctx.createOscillator(); o.type = type; this.live++; o.onended = () => { this.live--; };
    o.frequency.setValueAtTime(Math.max(20, f0), at);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
    const g = ctx.createGain();
    this._env(g, at, attack, dur, gain);
    let node = o;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); node = f; }
    node.connect(g); g.connect(dest || this.sfx);
    o.start(at); o.stop(at + dur + attack + 0.05);
  }
  noise(dur, gain, { t = 0, type = 'lowpass', f0 = 2000, f1, q = 0.8, dest, attack = 0.002 } = {}) {
    const ctx = this.ctx; if (!ctx) return;
    if (!dest && this.live > 44 && gain < 0.25) return;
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
    const ctx = this.ctx; if (!ctx || this.vol <= 0) return;
    const now = performance.now();
    const gap = { hit: 45, auto: 40, chain: 35, coin: 30, step: 60, ehit: 60, eshot: 50, talk: 28, flame: 60, casing: 80 }[name] || 0;
    if (gap && now - (this.last[name] || 0) < gap) return;
    this.last[name] = now;
    const v = o.vol ?? 1; let p = o.pitch ?? 1;
    const r = () => 0.94 + Math.random() * 0.12;
    const cozy = Theme.idx === 0;
    if (name === 'explode' || name === 'cannon' || name === 'rail' || name === 'land') this._duck(name === 'explode' ? Math.min(0.5, 0.25 + (o.size ?? 1) * 0.1) : 0.25);
    // weapon fire: one voice per weapon. Kitchen sounds in the market, hardware underneath.
    const V = o.wid ? this._voice(o.wid, o.dmg) : null;
    if (V) {
      p *= V.p;
      if (cozy) {
        const n = mtof(72 + V.note), b = V.br;
        switch (name) {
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
        case 'kettle': this.noise(0.5, 0.05 * v, { type: 'highpass', f0: 4200, attack: 0.15 }); this.tone('sine', 1700, 2100, 0.45, 0.02 * v, { attack: 0.15 }); return;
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
        case 'tabs': case 'kettle': case 'purr': return; // market-only voices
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
      case 'blade': this.noise(0.16, 0.4 * v, { type: 'highpass', f0: 5000, f1: 900, attack: 0.01 }); this.tone('sawtooth', 900 * p, 180 * p, 0.16, 0.18 * v, { lp: 3000 }); break;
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
        if (name.startsWith('laser')) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 520; const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 782; const g2 = ctx.createGain(); g2.gain.value = 0.3; o.connect(g); o2.connect(g2); g2.connect(g); o.start(); o2.start(); nodes.push(o, o2); L = { g, nodes, peak: 0.06 }; }
        else { const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = name.startsWith('flame') ? 2200 : 3000; f.Q.value = 1.2; s.connect(f); f.connect(g); s.start(); nodes.push(s); L = { g, nodes, peak: name.startsWith('flame') ? 0.1 : 0.05 }; }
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
  setMusic(mode) {
    if (mode === this.mode) return;
    this.mode = mode; this.step = 0;
    if (mode.endsWith('hub')) this.hush = 0;
    if (this.ctx) this.nextT = this.ctx.currentTime + 0.1;
    this._bed();
  }
  // A continuous bed under the notes: a warm room hum in the market, wind and a low drone in the war layer.
  _bed() {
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
        } else this.ambG = null;
        this.bedNodes = nodes;
      }
    }
    if (layer) this.bedG.gain.setTargetAtTime(battle ? (layer === 'cozy' ? 0.7 : 0.45) : 1, ctx.currentTime + 0.25, 0.8);
  }
  // 0 = the market carries on, 1 = a fight is right here and everyone has gone quiet.
  setHush(k) {
    this.hush = Math.max(0, Math.min(1, k));
    if (this.ctx && this.ambG) this.ambG.gain.setTargetAtTime(1 - this.hush * 0.85, this.ctx.currentTime, 0.6);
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
    const ctx = this.ctx;
    for (const det of [-5, 6]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = mtof(midi); o.detune.value = det; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.3); g.gain.setValueAtTime(gain, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(f); f.connect(g); g.connect(this.mus); o.start(t); o.stop(t + dur + 0.05); }
  }
  // soft brass: a saw that opens as it swells
  _horn(midi, t, dur, gain) {
    const ctx = this.ctx, o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(midi);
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
  _mnote(type, midi, t, dur, gain, { lp, wet, attack = 0.008 } = {}) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(midi);
    const g = ctx.createGain();
    this._env(g, t, attack, dur, gain);
    let n = o;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); n = f; }
    n.connect(g); g.connect(this.mus);
    if (wet) g.connect(this.delay);
    o.start(t); o.stop(t + dur + attack + 0.1);
  }
  _mnoise(t, dur, gain, f0, type = 'highpass') {
    const ctx = this.ctx;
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
    const cozy = this.mode.startsWith('cozy'), battle = this.mode.endsWith('battle') || this.mode.endsWith('boss'), boss = this.mode.endsWith('boss');
    const bpm = cozy ? (battle ? (boss ? 122 : 116) : 100) : (battle ? (boss ? 150 : 142) : 72);
    if (cozy) this._ambience(0.06);
    const sp = 60 / bpm / 4;
    while (this.nextT < ctx.currentTime + 0.25) {
      const t = this.nextT, s = this.step % 16, bar = Math.floor(this.step / 16);
      if (cozy) {
        // I vi IV V in C, a bar each; the fight adds a shaker, a walking bass and a busier tune, never an edge
        const roots = [60, 57, 53, 55], minor = [0, 1, 0, 0];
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
        else if (s % 4 === 2 || (battle && s % 4 === 3)) chord.slice(1).forEach((n, i) => this._pluck(n, tt + (2 - i) * 0.01, 0.05, 0.3));
        // glockenspiel carries the tune
        const h = hash(bar * 16 + s + (battle ? 400 : 0));
        if ((s % 4 === 0 && h > 0.35) || (s % 4 === 2 && h > 0.6) || (battle && s % 2 === 1 && h > 0.8)) {
          const idx = Math.floor(hash(bar * 7.3 + s * 1.7) * pent.length);
          this._bell(84 + (pent[idx] + (ci === 1 ? 9 : ci === 2 ? 5 : ci === 3 ? 7 : 0)) % 12 + (pent[idx] >= 12 ? 12 : 0), tt, 0.085);
        }
        // a horn answers every fourth bar (every other bar in a fight)
        if (s === 8 && (bar % 4 === 3 || (battle && bar % 2 === 1))) { this._horn(root + 7 - 12, t, sp * 3.5, 0.06); this._horn(root + (ci === 3 ? 11 : 12) - 12, t + sp * 4, sp * 4, 0.07); }
        // rhythm: brushes and a shaker; a soft thump when it is busy, deeper for the big one
        if (s % 4 === 2) this._mnoise(t, 0.05, 0.035, 5200);
        if (battle) {
          this._mnoise(tt, 0.025, s % 2 ? 0.03 : 0.05, 7500);
          if (s % 8 === 0) this.tone('sine', 150, 70, 0.1, boss ? 0.24 : 0.17, { t: t - ctx.currentTime, dest: this.mus });
          if (s % 8 === 4) this._mnoise(t, 0.08, 0.1, 2200, 'bandpass');
        }
      } else {
        const roots = [38, 34, 31, 33];
        const ci = Math.floor(bar / 2) % 4, root = roots[ci];
        const min = [0, 3, 7, 10, 12, 15];
        if (battle) {
          const acc = s % 4 === 0 ? 0.26 : 0.15;
          if (s % 2 === 0 || hash(bar + s * 3.1) > 0.5) this._mnote('sawtooth', root + (s % 8 === 6 ? 12 : 0), t, sp * 0.9, acc, { lp: s % 4 === 0 ? 900 : 520 });
          if (s % 4 === 0) this.tone('sine', 140, 36, 0.14, 0.5, { t: t - ctx.currentTime, dest: this.mus });
          if (s % 8 === 4) this._mnoise(t, 0.12, 0.3, 1500, 'bandpass');
          if (s % 2 === 1) this._mnoise(t, 0.025, boss ? 0.12 : 0.07, 8000);
          const h = hash(bar * 3.3 + s * 9.1);
          if (h > (boss ? 0.55 : 0.7)) this._mnote('square', root + 24 + min[Math.floor(hash(bar * 5 + s) * min.length)], t, sp * 1.5, 0.06, { wet: true, lp: 2400 });
          if (s === 0 && bar % 2 === 0) { this._mnote('sawtooth', root + 12, t, sp * 30, 0.05, { lp: 700 }); this._mnote('sawtooth', root + 19, t, sp * 30, 0.04, { lp: 700 }); }
        } else {
          if (s === 0) { this._mnote('sawtooth', root, t, sp * 15, 0.14, { lp: 260 }); this._mnote('sine', root + 7, t, sp * 15, 0.1); }
          const h = hash(bar * 2.7 + s * 5.9);
          if (s % 4 === 0 && h > 0.45) this._mnote('triangle', root + 36 + min[Math.floor(h * 60) % min.length], t, sp * 6, 0.07, { wet: true });
          if (s === 8 && bar % 2 === 1) this._mnoise(t, 0.6, 0.03, 300, 'lowpass');
        }
      }
      this.nextT += sp;
      this.step++;
    }
  }
}
