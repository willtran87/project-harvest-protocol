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
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(comp);
    this.mus = ctx.createGain(); this.mus.connect(comp);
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
    this.timer = setInterval(() => this._schedule(), 60);
  }

  setVolumes(v, m) {
    this.vol = v; this.musicVol = m;
    if (!this.ctx) return;
    this.sfx.gain.value = v * 0.9;
    this.mus.gain.value = m * 0.5;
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
    const at = ctx.currentTime + t;
    const o = ctx.createOscillator(); o.type = type;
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
    const at = ctx.currentTime + t;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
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
    const v = o.vol ?? 1, p = o.pitch ?? 1;
    const r = () => 0.94 + Math.random() * 0.12;
    const cozy = Theme.idx === 0;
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
      }
    } else {
      switch (name) {
        case 'explode': { const s = o.size ?? 1; this.noise(0.45 + s * 0.26, Math.min(1, 0.55 + s * 0.2) * v, { f0: 1100, f1: 45 }); this.tone('sine', 95, 24, 0.5 + s * 0.2, Math.min(1, 0.7 + s * 0.15) * v); this.tone('sawtooth', 70, 28, 0.4 + s * 0.15, 0.22 * v, { lp: 260 }); this.noise(0.1, 0.34 * v, { type: 'bandpass', f0: 3400 * r(), f1: 900, q: 3 }); this.noise(0.5 + s * 0.2, 0.1 * v, { t: 0.12, type: 'bandpass', f0: 500, f1: 180, q: 2 }); return; }
        case 'hit': this.tone('square', 1100 * r(), 420, 0.03, 0.09 * v); this.noise(0.025, 0.12 * v, { type: 'bandpass', f0: 4200, q: 3 }); return;
        case 'eshot': this.tone('sawtooth', 420 * r() * p, 120, 0.08, 0.12 * v, { lp: 2200 }); this.noise(0.05, 0.14 * v, { type: 'bandpass', f0: 1200, q: 1 }); return;
        case 'hurt': this.tone('sawtooth', 150, 48, 0.24, 0.4 * v, { lp: 1000 }); this.noise(0.18, 0.4 * v, { f0: 2400, f1: 150 }); this.tone('square', 2100 * r(), 300, 0.05, 0.08 * v); return;
        case 'spawn': this.tone('sawtooth', 900, 240, 0.32, 0.12 * v, { lp: 1800, attack: 0.02 }); this.tone('square', 60, 60, 0.3, 0.14 * v, { lp: 300 }); return;
        case 'rumble': this.noise(1.6, 0.32 * v, { f0: 300, f1: 40, attack: 0.25 }); this.tone('sine', 52, 26, 1.4, 0.4 * v, { attack: 0.2 }); return;
        case 'death': this.tone('sawtooth', 900 * p, 110, 0.36, 0.13 * v, { lp: 2400 }); this.tone('square', 1300 * p, 90, 0.3, 0.05 * v, { t: 0.02 }); this.noise(0.3, 0.14 * v, { type: 'bandpass', f0: 2600, f1: 400, q: 4 }); return;
        case 'lowhp': this.tone('sine', 62, 38, 0.14, 0.7 * v); this.tone('sine', 58, 34, 0.16, 0.55 * v, { t: 0.2 }); return;
        case 'chime': return;
      }
    }
    switch (name) {
      case 'auto': this.noise(0.07, 0.42 * v, { type: 'bandpass', f0: 1900 * r(), f1: 500, q: 0.7 }); this.tone('square', 210 * r() * p, 70, 0.07, 0.2 * v); break;
      case 'chain': this.noise(0.045, 0.3 * v, { type: 'bandpass', f0: 2600 * r(), f1: 900, q: 0.9 }); this.tone('square', 300 * r(), 110, 0.04, 0.12 * v); break;
      case 'flak': this.noise(0.24, 0.6 * v, { f0: 3000, f1: 260 }); this.tone('sine', 130, 44, 0.2, 0.5 * v); break;
      case 'cannon': this.noise(0.36, 0.7 * v, { f0: 1600, f1: 120 }); this.tone('sine', 150, 34, 0.4, 0.8 * v); this.tone('square', 90, 40, 0.12, 0.2 * v); break;
      case 'plasma': this.tone('sine', 620 * r(), 130, 0.26, 0.4 * v); this.tone('sawtooth', 310, 60, 0.2, 0.14 * v, { lp: 1400 }); this.noise(0.12, 0.14 * v, { type: 'bandpass', f0: 900, f1: 3000, q: 2 }); break;
      case 'rail': this.tone('sawtooth', 2600, 70, 0.34, 0.36 * v, { lp: 5000 }); this.noise(0.3, 0.5 * v, { type: 'highpass', f0: 2400, f1: 300 }); this.tone('sine', 110, 36, 0.4, 0.6 * v); break;
      case 'charge': this.tone('sawtooth', 180, 1400, o.dur || 0.55, 0.12 * v, { lp: 2600, attack: 0.08 }); break;
      case 'missile': this.noise(0.34, 0.3 * v, { type: 'bandpass', f0: 500 * r(), f1: 2600, q: 1.4, attack: 0.03 }); break;
      case 'mortar': this.tone('sine', 220, 90, 0.2, 0.5 * v); this.noise(0.16, 0.3 * v, { f0: 900, f1: 200 }); break;
      case 'blade': this.noise(0.16, 0.4 * v, { type: 'highpass', f0: 5000, f1: 900, attack: 0.01 }); this.tone('sawtooth', 900, 180, 0.16, 0.18 * v, { lp: 3000 }); break;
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
      case 'land': this.tone('sine', 100, 30, 0.3, 0.8 * v); this.noise(0.25, 0.5 * v, { f0: 900, f1: 80 }); break;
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
      if (name.startsWith('laser')) {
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
    if (this.ctx) this.nextT = this.ctx.currentTime + 0.1;
  }
  _mnote(type, midi, t, dur, gain, { lp, wet } = {}) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(midi);
    const g = ctx.createGain();
    this._env(g, t, 0.008, dur, gain);
    let n = o;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); n = f; }
    n.connect(g); g.connect(this.mus);
    if (wet) g.connect(this.delay);
    o.start(t); o.stop(t + dur + 0.1);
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
    const bpm = cozy ? (battle ? 138 : 104) : (battle ? (boss ? 150 : 142) : 72);
    const sp = 60 / bpm / 4;
    while (this.nextT < ctx.currentTime + 0.25) {
      const t = this.nextT, s = this.step % 16, bar = Math.floor(this.step / 16);
      if (cozy) {
        const roots = [60, 57, 53, 55], minor = [0, 1, 0, 0];
        const ci = bar % 4, root = roots[ci], third = minor[ci] ? 3 : 4;
        const pent = [0, 2, 4, 7, 9, 12, 14, 16];
        if (s % 8 === 0) this._mnote('triangle', root - 24, t, sp * 3.2, 0.5, { lp: 500 });
        if (s % 8 === 4) this._mnote('triangle', root - 17, t, sp * 2.4, 0.36, { lp: 600 });
        if (s % 4 === 2) { this._mnote('square', root, t, sp * 1.2, 0.07, { lp: 1800 }); this._mnote('square', root + third, t, sp * 1.2, 0.07, { lp: 1800 }); this._mnote('square', root + 7, t, sp * 1.2, 0.06, { lp: 1800 }); }
        const h = hash(bar * 16 + s + (battle ? 400 : 0));
        if ((s % 2 === 0 && h > 0.3) || (battle && h > 0.72)) {
          const idx = Math.floor(hash(bar * 7.3 + s * 1.7) * pent.length);
          this._mnote(battle ? 'square' : 'triangle', 72 + pent[idx] + (ci === 1 ? -3 : ci === 2 ? 5 : ci === 3 ? 7 : 0) % 12, t, sp * 1.8, battle ? 0.1 : 0.16, { wet: true, lp: 3200 });
        }
        if (battle) {
          if (s % 4 === 0) this.tone('sine', 120, 40, 0.12, 0.5, { t: t - ctx.currentTime, dest: this.mus });
          if (s % 8 === 4) this._mnoise(t, 0.1, 0.22, 1800, 'bandpass');
          if (s % 2 === 1) this._mnoise(t, 0.03, 0.08, 7000);
        } else if (s % 4 === 2) this._mnoise(t, 0.03, 0.05, 6000);
      } else {
        const roots = [38, 34, 31, 33];
        const ci = Math.floor(bar / 2) % 4, root = roots[ci];
        const min = [0, 3, 7, 10, 12, 15];
        if (battle) {
          const acc = s % 4 === 0 ? 0.26 : 0.15;
          if (s % 2 === 0 || hash(bar + s * 3.1) > 0.5) this._mnote('sawtooth', root + (s % 8 === 6 ? 12 : 0), t, sp * 0.9, acc, { lp: s % 4 === 0 ? 900 : 520 });
          if (s % 4 === 0) this.tone('sine', 140, 36, 0.14, 0.7, { t: t - ctx.currentTime, dest: this.mus });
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
