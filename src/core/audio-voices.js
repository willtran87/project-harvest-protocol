// @ts-check
/* Weapon loop voices (Market + War), bespoke Market fire voices, chassis/weather loops, and dedicated combat/UI cues.
   Pure WebAudio synthesis; zero DOM touch at load so node tests/audio-cues.mjs imports cleanly. */
import { Theme } from './theme.js';

const mtof = (/** @type {number} */ m) => 440 * Math.pow(2, (m - 69) / 12);

/** @type {Record<string, { f: number, f2?: number, w?: OscillatorType, w2?: OscillatorType, wob?: number, hp?: boolean, q?: number, peak?: number }>} */
export const COZY_LOOP = {
  w_laser: { f: 520, f2: 782, wob: 7 },
  w_honey: { f: 262, f2: 330, w: 'triangle', peak: 0.07 },
  w_snow: { f: 1046, f2: 1568, peak: 0.04 },
  w_tesla: { f: 196, f2: 294, w: 'square', wob: 13, peak: 0.035 },
  w_straw: { f: 330, f2: 247, wob: 3, peak: 0.06 },
  w_prism: { f: 659, f2: 988, wob: 5, peak: 0.05 },
  w_brule: { f: 392, f2: 587, w: 'sawtooth', wob: 9, peak: 0.045 },
  w_flame: { f: 2200, q: 1.2 },
  w_chili: { f: 1500, q: 0.8, peak: 0.12 },
  w_wok: { f: 4200, hp: true, peak: 0.08 },
  w_curry: { f: 1100, q: 1.6, peak: 0.09 },
  w_gelato: { f: 3400, hp: true, peak: 0.06 },
  w_torch: { f: 2800, q: 2.0, peak: 0.09 },
};

/** Distinct War-layer continuous voices for every beam, sprayer, and boss beam.
 * @type {Record<string, { f: number, f2?: number, w?: OscillatorType, w2?: OscillatorType, cut?: number, wob?: number, hp?: boolean, q?: number, peak?: number, toneF?: number }>} */
export const WAR_LOOP = {
  w_laser: { f: 440, f2: 663, w: 'sawtooth', w2: 'square', cut: 1850, q: 2.1, wob: 6, peak: 0.095 },
  w_honey: { f: 146, f2: 220, w: 'sawtooth', w2: 'triangle', cut: 960, q: 2.6, wob: 3.5, peak: 0.12 },
  w_snow: { f: 1175, f2: 1760, w: 'sine', w2: 'triangle', cut: 3400, q: 1.6, wob: 8, peak: 0.065 },
  w_tesla: { f: 185, f2: 278, w: 'square', w2: 'sawtooth', cut: 2450, q: 3.2, wob: 19, peak: 0.085 },
  w_straw: { f: 247, f2: 185, w: 'sawtooth', w2: 'sine', cut: 1150, q: 2.2, wob: 4.2, peak: 0.095 },
  w_prism: { f: 587, f2: 882, w: 'sawtooth', w2: 'triangle', cut: 2700, q: 2.0, wob: 7.5, peak: 0.085 },
  w_brule: { f: 330, f2: 498, w: 'sawtooth', w2: 'square', cut: 2150, q: 2.4, wob: 11, peak: 0.09 },
  laserBoss: { f: 110, f2: 165.5, w: 'sawtooth', w2: 'sawtooth', cut: 980, q: 2.5, wob: 4.5, peak: 0.14 },
  w_flame: { f: 720, q: 0.75, peak: 0.26 },
  w_chili: { f: 480, q: 0.65, peak: 0.28 },
  w_wok: { f: 1650, q: 1.15, peak: 0.22 },
  w_curry: { f: 620, q: 1.55, peak: 0.24 },
  w_gelato: { f: 3800, hp: true, q: 1.35, peak: 0.15, toneF: 1480 },
  w_torch: { f: 2450, q: 2.8, peak: 0.19, toneF: 294 },
};

/** Bespoke Market-layer fire voices so kitchen utensils each sound like their food/tool fantasy.
 * @type {Record<string, (a: any, p: number, v: number) => void>} */
export const COZY_FIRE = {
  w_burst: (a, p, v) => { for (let i = 0; i < 2; i++) a.noise(0.035, 0.12 * v, { t: i * 0.07, type: 'bandpass', f0: 6500, q: 2.2 }); },
  w_needle: (a, p, v) => { a.tone('triangle', 1750 * p, 1180 * p, 0.028, 0.085 * v); a.noise(0.022, 0.06 * v, { type: 'highpass', f0: 5400 }); },
  w_pea: (a, p, v) => { a.tone('sine', 460 * p, 1120 * p, 0.055, 0.16 * v); a.noise(0.03, 0.07 * v, { type: 'bandpass', f0: 2100, q: 1.6 }); },
  w_kernel: (a, p, v) => { a.tone('sine', 640 * p, 1080 * p, 0.045, 0.14 * v); a.noise(0.035, 0.09 * v, { type: 'bandpass', f0: 3100, q: 1.8 }); },
  w_gumball: (a, p, v) => { a.noise(0.06, 0.16 * v, { type: 'lowpass', f0: 2600, f1: 700 }); a.tone('triangle', 340 * p, 160 * p, 0.06, 0.1 * v); },
  w_fortune: (a, p, v) => { a.noise(0.05, 0.12 * v, { type: 'lowpass', f0: 3200, f1: 900 }); a.tone('triangle', 520 * p, 260 * p, 0.04, 0.06 * v); },
  w_pop: (a, p, v) => { a.tone('square', 1900 * p, 1400 * p, 0.015, 0.06 * v); a.noise(0.2, 0.14 * v, { t: 0.01, type: 'highpass', f0: 4200, f1: 2200, attack: 0.005 }); },
  w_skewer: (a, p, v) => { a.tone('sine', 170 * p, 60 * p, 0.1, 0.3 * v); a.noise(0.04, 0.1 * v, { type: 'lowpass', f0: 900 }); },
  w_cracker: (a, p, v) => { a.noise(0.055, 0.18 * v, { type: 'bandpass', f0: 2800, f1: 950, q: 2.0 }); a.tone('triangle', 620 * p, 240 * p, 0.05, 0.14 * v); },
  w_omakase: (a, p, v) => { a.noise(0.065, 0.15 * v, { type: 'highpass', f0: 5400, f1: 2800 }); a.tone('sine', 1480 * p, 2240 * p, 0.06, 0.09 * v); },
  w_gauss: (a, p, v) => { a.noise(0.07, 0.16 * v, { type: 'bandpass', f0: 2400, f1: 900, q: 1.9 }); a.tone('triangle', 420 * p, 980 * p, 0.09, 0.16 * v); },
  w_fizz: (a, p, v) => { a.noise(0.06, 0.05 * v, { type: 'highpass', f0: 6000 }); a.tone('sine', 1400 * p, 2300 * p, 0.03, 0.03 * v); },
  w_chili: (a, p, v) => { a.noise(0.3, 0.3 * v, { type: 'lowpass', f0: 400, f1: 1800, attack: 0.04 }); a.tone('sine', 90, 160, 0.25, 0.3 * v); },
  w_rail: (a, p, v) => { a.noise(0.16, 0.12 * v, { type: 'bandpass', f0: 900, f1: 2600, q: 1.4 }); a.tone('sine', 220 * p, 520 * p, 0.12, 0.12 * v); },
  w_whisk: (a, p, v) => { a.noise(0.1, 0.16 * v, { type: 'bandpass', f0: 3200, f1: 5800, q: 1.8, attack: 0.01 }); a.tone('triangle', 1200 * p, 1750 * p, 0.06, 0.045 * v); },
  w_lance: (a, p, v) => { a.tone('sine', 190 * p, 480 * p, 0.11, 0.22 * v); a.noise(0.11, 0.16 * v, { type: 'bandpass', f0: 1400, f1: 3800, q: 1.4 }); },
  w_poke: (a, p, v) => { a.tone('triangle', 1350 * p, 680 * p, 0.045, 0.1 * v); a.noise(0.07, 0.14 * v, { type: 'highpass', f0: 3600 }); },
  w_cleaver: (a, p, v) => { a.tone('triangle', 320 * p, 120 * p, 0.09, 0.22 * v); a.noise(0.08, 0.18 * v, { type: 'bandpass', f0: 1900, f1: 800, q: 1.3 }); },
  w_tender: (a, p, v) => { a.tone('sine', 180 * p, 72 * p, 0.16, 0.32 * v); a.noise(0.09, 0.2 * v, { type: 'lowpass', f0: 1600, f1: 360 }); },
  w_lash: (a, p, v) => { a.noise(0.11, 0.22 * v, { type: 'bandpass', f0: 900, f1: 5200, q: 2.2, attack: 0.015 }); a.tone('triangle', 980 * p, 2200 * p, 0.04, 0.09 * v, { t: 0.05 }); },
  w_slicer: (a, p, v) => { a.noise(0.075, 0.16 * v, { type: 'highpass', f0: 4600, f1: 2400 }); a.tone('sine', 1650 * p, 1150 * p, 0.05, 0.06 * v); },
  w_boomer: (a, p, v) => { a.noise(0.09, 0.14 * v, { type: 'bandpass', f0: 1600, f1: 4200, q: 1.5, attack: 0.01 }); a.tone('triangle', 540 * p, 920 * p, 0.08, 0.11 * v); },
  w_siegegun: (a, p, v) => { a.tone('sine', 310 * p, 78 * p, 0.14, 0.34 * v); a.noise(0.08, 0.2 * v, { type: 'bandpass', f0: 1400, f1: 420, q: 1.6 }); },
  w_pocky: (a, p, v) => { a.tone('triangle', 920 * p, 540 * p, 0.04, 0.09 * v); a.noise(0.04, 0.08 * v, { type: 'highpass', f0: 3800 }); },
  w_pinball: (a, p, v) => { a.tone('sine', 880 * p, 1760 * p, 0.09, 0.16 * v); a.tone('triangle', 440 * p, 220 * p, 0.06, 0.1 * v); },
  w_magnum: (a, p, v) => { a.tone('sine', 210 * p, 85 * p, 0.09, 0.26 * v); a.noise(0.05, 0.16 * v, { type: 'lowpass', f0: 2200, f1: 600 }); },
  w_cutter: (a, p, v) => { a.noise(0.07, 0.14 * v, { type: 'highpass', f0: 5200, f1: 2600 }); a.tone('sawtooth', 780 * p, 1280 * p, 0.05, 0.07 * v); },
  w_salsa: (a, p, v) => { a.tone('sine', 360 * p, 165 * p, 0.11, 0.22 * v); a.noise(0.06, 0.11 * v, { type: 'bandpass', f0: 1500, f1: 700, q: 1.4 }); },
  w_dimsum: (a, p, v) => { a.noise(0.09, 0.13 * v, { type: 'highpass', f0: 3200, f1: 1600, attack: 0.01 }); a.tone('sine', 280 * p, 150 * p, 0.1, 0.2 * v); },
  w_melon: (a, p, v) => { a.tone('sine', 190 * p, 68 * p, 0.18, 0.34 * v); a.tone('triangle', 380 * p, 210 * p, 0.08, 0.1 * v, { t: 0.03 }); },
  w_canister: (a, p, v) => { a.noise(0.07, 0.18 * v, { type: 'bandpass', f0: 2600, f1: 900, q: 1.5 }); a.tone('triangle', 290 * p, 130 * p, 0.08, 0.2 * v); },
  w_bunker: (a, p, v) => { a.tone('sine', 240 * p, 88 * p, 0.13, 0.28 * v); a.tone('triangle', 980 * p, 620 * p, 0.05, 0.09 * v, { t: 0.02 }); },
  w_taro: (a, p, v) => { a.tone('sine', 310 * p, 640 * p, 0.11, 0.2 * v); a.tone('sine', 520 * p, 280 * p, 0.1, 0.12 * v, { t: 0.05 }); },
  w_custard: (a, p, v) => { a.tone('sine', 240 * p, 520 * p, 0.15, 0.22 * v, { attack: 0.015 }); a.tone('triangle', 480 * p, 720 * p, 0.12, 0.08 * v, { t: 0.03 }); },
  w_taffy: (a, p, v) => { a.tone('triangle', 420 * p, 880 * p, 0.09, 0.16 * v); a.tone('sine', 660 * p, 390 * p, 0.08, 0.11 * v, { t: 0.04 }); },
  w_torpedo: (a, p, v) => { a.noise(0.22, 0.16 * v, { type: 'bandpass', f0: 750, f1: 2400, q: 1.5, attack: 0.025 }); a.tone('sine', 165 * p, 340 * p, 0.16, 0.14 * v); },
  w_vortex: (a, p, v) => { a.tone('sine', 180 * p, 540 * p, 0.16, 0.2 * v, { attack: 0.015 }); a.noise(0.14, 0.12 * v, { type: 'bandpass', f0: 1100, f1: 2800, q: 2.0 }); },
  w_popcandy: (a, p, v) => { a.tone('sine', 340 * p, 170 * p, 0.11, 0.22 * v); for (let i = 0; i < 3; i++) a.tone('square', (1400 + i * 380) * p, 0, 0.02, 0.045 * v, { t: 0.04 + i * 0.028 }); },
  w_kimchi: (a, p, v) => { a.noise(0.1, 0.14 * v, { type: 'bandpass', f0: 1800, f1: 3600, q: 1.6 }); a.tone('sine', 270 * p, 145 * p, 0.12, 0.22 * v); },
  w_gravy: (a, p, v) => { a.tone('sine', 320 * p, 150 * p, 0.13, 0.2 * v); a.noise(0.08, 0.09 * v, { type: 'lowpass', f0: 1300, f1: 450 }); },
  w_fondue: (a, p, v) => { a.tone('sine', 250 * p, 125 * p, 0.15, 0.24 * v); a.tone('sine', 480 * p, 720 * p, 0.06, 0.07 * v, { t: 0.07 }); },
  w_syrup: (a, p, v) => { a.tone('sine', 350 * p, 210 * p, 0.12, 0.19 * v); a.tone('triangle', 520 * p, 310 * p, 0.08, 0.08 * v, { t: 0.04 }); },
  w_sour: (a, p, v) => { a.tone('triangle', 580 * p, 1180 * p, 0.08, 0.16 * v); a.noise(0.06, 0.08 * v, { type: 'highpass', f0: 4200 }); },
  w_egg: (a, p, v) => { a.tone('sine', 280 * p, 120 * p, 0.14, 0.26 * v); a.tone('triangle', 840 * p, 520 * p, 0.05, 0.08 * v, { t: 0.03 }); },
  w_hive: (a, p, v) => { a.noise(0.18, 0.16 * v, { type: 'bandpass', f0: 1600, f1: 4200, q: 1.5, attack: 0.02 }); a.tone('triangle', 660 * p, 1120 * p, 0.12, 0.08 * v); },
  w_iceberg: (a, p, v) => { a.tone('sine', 1120 * p, 1860 * p, 0.07, 0.12 * v); a.noise(0.12, 0.11 * v, { type: 'highpass', f0: 4600 }); },
};

/** Build a continuous loop node graph for beams, flames, rotary spin-up, non-walker chassis, or rain.
 * @param {any} audio @param {string} name */
export function buildLoop(audio, name) {
  const ctx = /** @type {AudioContext} */ (audio.ctx);
  const cozy = Theme.idx === 0;
  const isAmb = name === 'rain';
  const g = ctx.createGain();
  g.gain.value = 0;
  g.connect(isAmb ? audio.amb : audio.sfx);
  /** @type {any[]} */
  const nodes = [];
  const sub = name.split(':')[1] || '';

  if (name === 'rain') {
    const s = ctx.createBufferSource(); s.buffer = audio.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = cozy ? 'bandpass' : 'highpass';
    f.frequency.value = cozy ? 2800 : 3200; f.Q.value = cozy ? 0.75 : 0.55;
    s.connect(f); f.connect(g); s.start(0, Math.random()); nodes.push(s);
    return { g, nodes, filt: f, baseCut: f.frequency.value, peak: cozy ? 0.032 : 0.042 };
  }

  if (name.startsWith('spin')) {
    const o = ctx.createOscillator(); o.type = cozy ? 'triangle' : 'sawtooth';
    const baseF = cozy ? 165 : 110; o.frequency.value = baseF;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cozy ? 950 : 780;
    o.connect(f); f.connect(g); o.start(); nodes.push(o);
    return { g, nodes, mainOsc: o, filt: f, baseF, baseCut: f.frequency.value, peak: cozy ? 0.042 : 0.065 };
  }

  if (name.startsWith('drive:')) {
    if (sub === 'hover') {
      const o = ctx.createOscillator(); o.type = 'sine';
      const o2 = ctx.createOscillator(); o2.type = 'triangle';
      const baseF = cozy ? 148 : 96; o.frequency.value = baseF; o2.frequency.value = baseF * 1.5;
      const g2 = ctx.createGain(); g2.gain.value = 0.28;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cozy ? 620 : 480;
      o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); o.start(); o2.start(); nodes.push(o, o2);
      return { g, nodes, mainOsc: o, subOsc: o2, subRatio: 1.5, filt: f, baseF, baseCut: f.frequency.value, peak: cozy ? 0.032 : 0.048 };
    }
    const s = ctx.createBufferSource(); s.buffer = audio.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = sub === 'tail' ? 'bandpass' : 'lowpass';
    const baseCut = sub === 'track' ? (cozy ? 420 : 320) : sub === 'tail' ? (cozy ? 1100 : 850) : (cozy ? 560 : 420);
    f.frequency.value = baseCut; f.Q.value = sub === 'tail' ? 1.4 : 0.9;
    s.connect(f); f.connect(g); s.start(0, Math.random()); nodes.push(s);
    if (sub === 'track' || sub === 'wheel') {
      const o = ctx.createOscillator(); o.type = cozy ? 'triangle' : 'sawtooth';
      const baseF = sub === 'track' ? (cozy ? 68 : 52) : (cozy ? 92 : 68);
      o.frequency.value = baseF;
      const og = ctx.createGain(); og.gain.value = 0.35;
      o.connect(og); og.connect(f); o.start(); nodes.push(o);
      return { g, nodes, mainOsc: o, filt: f, baseF, baseCut, peak: cozy ? 0.034 : 0.052 };
    }
    return { g, nodes, filt: f, baseCut, peak: cozy ? 0.028 : 0.042 };
  }

  if (cozy) {
    const T = COZY_LOOP[sub] || null;
    if (name.startsWith('laser')) {
      const baseF = T ? T.f : 520, f2 = T && T.f2 ? T.f2 : 782;
      const o = ctx.createOscillator(); o.type = (T && T.w) || 'sine'; o.frequency.value = baseF;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f2;
      const g2 = ctx.createGain(); g2.gain.value = 0.3;
      o.connect(g); o2.connect(g2); g2.connect(g); o.start(); o2.start(); nodes.push(o, o2);
      if (T && T.wob) {
        const lf = ctx.createOscillator(), lg = ctx.createGain();
        lf.frequency.value = T.wob; lg.gain.value = baseF * 0.04;
        lf.connect(lg); lg.connect(o.frequency); lf.start(); nodes.push(lf);
      }
      return { g, nodes, mainOsc: o, subOsc: o2, subRatio: f2 / baseF, baseF, peak: T && T.peak ? T.peak : 0.06 };
    }
    const s = ctx.createBufferSource(); s.buffer = audio.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = T && T.hp ? 'highpass' : 'bandpass';
    const baseCut = T ? T.f : name.startsWith('flame') ? 2200 : 3000;
    f.frequency.value = baseCut; f.Q.value = T && T.q ? T.q : 1.2;
    s.connect(f); f.connect(g); s.start(0, Math.random()); nodes.push(s);
    return { g, nodes, filt: f, baseCut, peak: T && T.peak ? T.peak : name.startsWith('flame') ? 0.1 : 0.05 };
  }

  /* War layer: distinct per-weapon beam & sprayer synthesis */
  const W = WAR_LOOP[sub] || WAR_LOOP[name] || null;
  if (name.startsWith('laser')) {
    const baseF = W ? W.f : 440, f2 = W && W.f2 ? W.f2 : 663, baseCut = W && W.cut ? W.cut : 1850;
    const o = ctx.createOscillator(); o.type = (W && W.w) || 'sawtooth'; o.frequency.value = baseF;
    const o2 = ctx.createOscillator(); o2.type = (W && W.w2) || 'square'; o2.frequency.value = f2;
    const f = ctx.createBiquadFilter(); f.type = sub === 'w_honey' || name === 'laserBoss' ? 'lowpass' : 'bandpass';
    f.frequency.value = baseCut; f.Q.value = W && W.q ? W.q : 2.0;
    o.connect(f); o2.connect(f); f.connect(g); o.start(); o2.start(); nodes.push(o, o2);
    if (W && W.wob) {
      const lf = ctx.createOscillator(), lg = ctx.createGain();
      lf.frequency.value = W.wob; lg.gain.value = baseF * (sub === 'w_tesla' ? 0.075 : 0.035);
      lf.connect(lg); lg.connect(o.frequency); lf.start(); nodes.push(lf);
    }
    return { g, nodes, mainOsc: o, subOsc: o2, subRatio: f2 / baseF, filt: f, baseF, baseCut, peak: W && W.peak ? W.peak : 0.1 };
  }

  const s = ctx.createBufferSource(); s.buffer = audio.noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = W && W.hp ? 'highpass' : 'bandpass';
  const baseCut = W ? W.f : name.startsWith('flame') ? 700 : 2200;
  f.frequency.value = baseCut; f.Q.value = W && W.q ? W.q : 0.75;
  s.connect(f); f.connect(g); s.start(0, Math.random()); nodes.push(s);
  /** @type {OscillatorNode | undefined} */
  let mainOsc;
  if (W && W.toneF) {
    mainOsc = ctx.createOscillator();
    mainOsc.type = sub === 'w_gelato' ? 'sine' : 'sawtooth';
    mainOsc.frequency.value = W.toneF;
    const tg = ctx.createGain(); tg.gain.value = sub === 'w_gelato' ? 0.18 : 0.22;
    mainOsc.connect(tg); tg.connect(g); mainOsc.start(); nodes.push(mainOsc);
  }
  return { g, nodes, mainOsc, filt: f, baseF: W && W.toneF ? W.toneF : undefined, baseCut, peak: W && W.peak ? W.peak : name.startsWith('flame') ? 0.26 : 0.08 };
}

/** Play newly split combat, weapon-mechanic, exotic-leg, environment, and War-bay cues. Returns true when handled.
 * @param {any} a @param {string} name @param {any} o @param {number} v @param {number} p @param {boolean} cozy */
export function playExtraVoice(a, name, o, v, p, cozy) {
  const r = () => 0.94 + Math.random() * 0.12;
  switch (name) {
    case 'laser': {
      const wid = o && o.wid ? o.wid : 'w_laser';
      if (cozy) {
        const T = COZY_LOOP[wid] || COZY_LOOP.w_laser;
        a.tone(T.w || 'sine', T.f * p, (T.f2 || T.f * 1.5) * p, 0.11, 0.13 * v, { attack: 0.005 });
        a.tone('triangle', (T.f2 || T.f * 1.5) * p, T.f * p, 0.09, 0.06 * v, { t: 0.015 });
      } else {
        const W = WAR_LOOP[wid] || WAR_LOOP.w_laser;
        a.tone(W.w || 'sawtooth', W.f * p, (W.f2 || W.f * 1.5) * p, 0.12, 0.16 * v, { lp: W.cut || 2200, attack: 0.004 });
        a.noise(0.07, 0.1 * v, { type: 'bandpass', f0: W.cut || 2000, q: 2.2 });
      }
      return true;
    }
    case 'casing':
      if (cozy) a.tone('triangle', 1450 * r() * p, 920 * p, 0.025, 0.035 * v);
      else { a.tone('sine', 4200 * r() * p, 5600 * p, 0.032, 0.04 * v, { attack: 0.001 }); a.tone('triangle', 6400 * r(), 4800, 0.022, 0.022 * v, { t: 0.018 }); }
      return true;
    case 'lock':
      if (cozy) a.tone('sine', mtof(84) * p, mtof(86) * p, 0.075, 0.085 * v, { attack: 0.002 });
      else { a.tone('square', 980 * p, 1180 * p, 0.045, 0.09 * v, { lp: 3200, attack: 0.002 }); }
      return true;
    case 'reloadWin':
      if (cozy) { a.tone('sine', mtof(86), 0, 0.11, 0.09 * v, { attack: 0.002 }); a.tone('triangle', mtof(98), 0, 0.07, 0.035 * v, { t: 0.01 }); }
      else { a.tone('square', 1320, 1760, 0.05, 0.1 * v, { lp: 3400 }); a.noise(0.03, 0.08 * v, { type: 'highpass', f0: 4500 }); }
      return true;
    case 'reloadOk':
      if (cozy) { [0, 4, 7, 12].forEach((n, i) => a.tone('sine', mtof(84 + n), 0, 0.16, 0.095 * v, { t: i * 0.028, attack: 0.002 })); }
      else { a.tone('square', 880, 1320, 0.05, 0.12 * v, { lp: 3200 }); a.tone('sawtooth', 1320, 2640, 0.09, 0.11 * v, { t: 0.035, lp: 4200 }); a.noise(0.045, 0.14 * v, { type: 'bandpass', f0: 3600, q: 2.5 }); }
      return true;
    case 'fumble':
      if (cozy) { a.tone('triangle', 340, 210, 0.11, 0.12 * v); a.tone('sine', 240, 165, 0.12, 0.1 * v, { t: 0.08 }); }
      else { a.tone('sawtooth', 190, 95, 0.12, 0.16 * v, { lp: 800 }); a.noise(0.06, 0.12 * v, { type: 'lowpass', f0: 700 }); }
      return true;
    case 'optic':
      if (cozy) a.tone('sine', mtof(88) * p, mtof(91) * p, 0.09, 0.06 * v, { attack: 0.004 });
      else { a.tone('sine', 1480 * p, 1960 * p, 0.065, 0.065 * v, { attack: 0.003 }); a.tone('triangle', 2960 * p, 2960 * p, 0.04, 0.022 * v, { t: 0.02 }); }
      return true;
    case 'sig':
      if (cozy) { a.tone('sine', mtof(81) * p, mtof(88) * p, 0.08, 0.065 * v, { attack: 0.003 }); }
      else { a.tone('triangle', 740 * p, 1110 * p, 0.065, 0.075 * v, { attack: 0.003 }); }
      return true;
    case 'ricochet':
      if (cozy) {
        a.tone('sine', mtof(86) * p, mtof(98) * p, 0.14, 0.12 * v, { attack: 0.002 });
        a.tone('triangle', mtof(93) * p, 0, 0.1, 0.06 * v, { t: 0.025, attack: 0.002 });
      } else {
        a.tone('sawtooth', 1650 * p * r(), 3400 * p, 0.13, 0.13 * v, { lp: 5200, attack: 0.002 });
        a.tone('sine', 2400 * p, 920 * p, 0.11, 0.08 * v, { t: 0.02 });
      }
      return true;
    case 'tether':
      if (cozy) { a.tone('triangle', 480 * p, 960 * p, 0.09, 0.11 * v); a.noise(0.06, 0.08 * v, { type: 'bandpass', f0: 2400, q: 2.0 }); }
      else { a.tone('sawtooth', 320 * p, 880 * p, 0.09, 0.13 * v, { lp: 3200 }); a.noise(0.07, 0.13 * v, { type: 'bandpass', f0: 3400, f1: 1400, q: 2.8 }); }
      return true;
    case 'sizzle':
      if (cozy) { a.noise(0.11, 0.085 * v, { type: 'highpass', f0: 4400, f1: 2400, attack: 0.005 }); a.tone('sine', 980 * p, 1420 * p, 0.045, 0.04 * v); }
      else { a.noise(0.1, 0.12 * v, { type: 'bandpass', f0: 3800 * r(), f1: 1600, q: 2.2 }); a.tone('square', 1800 * p, 720, 0.035, 0.05 * v, { lp: 3600 }); }
      return true;
    case 'splash':
      if (cozy) { a.noise(0.18, 0.11 * v, { type: 'bandpass', f0: 1400 * p, f1: 2800 * p, q: 1.1, attack: 0.008 }); a.tone('sine', 340 * p, 620 * p, 0.07, 0.065 * v, { t: 0.02 }); }
      else { a.noise(0.24, 0.16 * v, { type: 'bandpass', f0: 950 * p, f1: 2100 * p, q: 0.9, attack: 0.008 }); a.tone('sine', 180 * p, 75, 0.11, 0.11 * v); }
      return true;
    case 'skate':
      if (cozy) { a.noise(0.22, 0.13 * v, { type: 'bandpass', f0: 1800, f1: 3600, q: 1.8, attack: 0.015 }); a.tone('sine', 420 * p, 740 * p, 0.14, 0.07 * v); }
      else { a.noise(0.24, 0.22 * v, { type: 'highpass', f0: 2600, f1: 4800, attack: 0.01 }); a.tone('sawtooth', 220 * p, 520 * p, 0.16, 0.09 * v, { lp: 1800 }); }
      return true;
    case 'hop':
      if (cozy) { a.tone('sine', 380 * p, 820 * p, 0.11, 0.13 * v, { attack: 0.003 }); }
      else { a.tone('triangle', 240 * p, 620 * p, 0.11, 0.13 * v); a.noise(0.08, 0.14 * v, { type: 'bandpass', f0: 1400, f1: 2800, q: 1.4 }); }
      return true;
    case 'auger':
      if (cozy) { a.tone('triangle', 160 * p, 420 * p, 0.22, 0.24 * v); a.noise(0.2, 0.2 * v, { type: 'bandpass', f0: 900, f1: 2200, q: 1.5 }); }
      else { a.tone('sawtooth', 95 * p, 280 * p, 0.26, 0.28 * v, { lp: 1100 }); a.noise(0.24, 0.32 * v, { type: 'bandpass', f0: 650, f1: 2400, q: 1.8 }); a.tone('sine', 72, 36, 0.24, 0.34 * v); }
      return true;
    case 'whirl':
      if (cozy) { a.tone('sine', mtof(79) * p, mtof(84) * p, 0.24, 0.16 * v, { attack: 0.003 }); a.tone('triangle', mtof(91) * p, 0, 0.18, 0.08 * v, { t: 0.02 }); a.noise(0.12, 0.12 * v, { type: 'bandpass', f0: 2400, f1: 4200, q: 1.8 }); }
      else { a.tone('sawtooth', 420 * p, 1180 * p, 0.18, 0.2 * v, { lp: 3600 }); a.tone('square', 960 * p * r(), 540 * p, 0.09, 0.16 * v, { lp: 2800 }); a.noise(0.14, 0.24 * v, { type: 'bandpass', f0: 3200, f1: 1200, q: 2.6 }); }
      return true;
    case 'tabsAck':
      if (cozy) { [0, 4, 9].forEach((n, i) => a.tone('sine', mtof(81 + n), 0, 0.2, 0.075 * v, { t: i * 0.065, attack: 0.003 })); }
      else {
        a.noise(0.03, 0.06 * v, { type: 'bandpass', f0: 2400, q: 3.0 });
        a.tone('triangle', 740, 880, 0.055, 0.085 * v, { t: 0.02, lp: 2400 });
        a.tone('triangle', 988, 1175, 0.075, 0.085 * v, { t: 0.085, lp: 2600 });
        for (let i = 0; i < 4; i++) a.tone('sine', 68 + (i % 2) * 7, 58, 0.075, 0.07 * v, { t: 0.14 + i * 0.075, attack: 0.015 });
      }
      return true;
    case 'teletick':
      if (cozy) a.tone('sine', mtof(84) * p, 0, 0.06, 0.065 * v, { attack: 0.002 });
      else { a.tone('square', 1240 * p, 1480 * p, 0.028, 0.065 * v, { lp: 2800, attack: 0.002 }); }
      return true;
  }
  return false;
}
