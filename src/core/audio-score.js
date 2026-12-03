// @ts-check
/* Generative music score, stereo room/Chorus beds, warm damped stereo echo, 16-bar B-sections, and boss harmonic tension.
   Pure WebAudio synthesis; zero DOM touch at load and zero SFX voice-stealing (never touches audio.live). */

const mtof = (/** @type {number} */ m) => 440 * Math.pow(2, (m - 69) / 12);
const hash = (/** @type {number} */ n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Connect `src` to `dest` through a stereo panner when supported, or directly otherwise.
 * @param {AudioContext} ctx @param {AudioNode} src @param {AudioNode} dest @param {number} pan @param {any[]} [nodes] */
function connectPanned(ctx, src, dest, pan, nodes) {
  if (ctx.createStereoPanner && pan !== 0) {
    const pn = ctx.createStereoPanner();
    pn.pan.value = Math.max(-1, Math.min(1, pan));
    src.connect(pn); pn.connect(dest);
    if (nodes) nodes.push(pn);
  } else {
    src.connect(dest);
  }
}

/** Build a warm low-pass damped stereo delay bus (`dl -> dampLP -> fb -> dl`, stereo-widened wet return into `mus`).
 * @param {AudioContext} ctx @param {GainNode} mus */
export function createMusicDelay(ctx, mus) {
  const dl = ctx.createDelay(1.0); dl.delayTime.value = 0.33;
  const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2150;
  const fb = ctx.createGain(); fb.gain.value = 0.32;
  dl.connect(damp); damp.connect(fb); fb.connect(dl);

  const dgL = ctx.createGain(); dgL.gain.value = 0.19;
  const dgR = ctx.createGain(); dgR.gain.value = 0.17;
  const dlR = ctx.createDelay(0.1); dlR.delayTime.value = 0.019;
  damp.connect(dgL); damp.connect(dlR); dlR.connect(dgR);
  connectPanned(ctx, dgL, mus, -0.45);
  connectPanned(ctx, dgR, mus, 0.45);
  return dl;
}

/** Sync dotted-8th delay time smoothly to the current tempo.
 * @param {any} audio @param {number} bpm */
export function syncDelay(audio, bpm) {
  if (!audio.ctx || !audio.delay) return;
  const want = Math.max(0.19, Math.min(0.46, (60 / bpm) * 0.75));
  if (Math.abs((audio._dlT || 0) - want) > 0.008) {
    audio._dlT = want;
    audio.delay.delayTime.setTargetAtTime(want, audio.ctx.currentTime, 0.18);
  }
}

/** Continuous stereo bed under the notes: warm kitchen chatter & sizzle in Market, wind drone & wide Chorus murmur in War.
 * @param {any} audio @param {number} [tau] */
export function updateBed(audio, tau = 0.8) {
  const ctx = /** @type {AudioContext | null} */ (audio.ctx);
  if (!ctx) return;
  const layer = audio.mode === 'none' ? '' : audio.mode.startsWith('cozy') ? 'cozy' : 'horror';
  const battle = audio.mode.endsWith('battle') || audio.mode.endsWith('boss');
  if (layer !== audio.bedMode) {
    const old = audio.bedNodes; audio.bedNodes = null; audio.bedMode = layer;
    audio.bedG.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    if (old) setTimeout(() => { for (const n of old) { try { n.stop(); } catch { /* not a source */ } try { n.disconnect(); } catch { /* gone */ } } }, 900);
    if (layer) {
      /** @type {any[]} */
      const nodes = [], out = ctx.createGain(); out.gain.value = 1; out.connect(audio.bedG); nodes.push(out);
      const s = ctx.createBufferSource(); s.buffer = audio.noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = layer === 'cozy' ? 'bandpass' : 'lowpass'; f.frequency.value = layer === 'cozy' ? 700 : 240; f.Q.value = layer === 'cozy' ? 0.4 : 0.7;
      const ng = ctx.createGain(); ng.gain.value = layer === 'cozy' ? 0.05 : 0.22;
      s.connect(f); f.connect(ng); ng.connect(out); s.start(); nodes.push(s);
      const lfo = ctx.createOscillator(); lfo.frequency.value = layer === 'cozy' ? 0.11 : 0.07;
      const lg = ctx.createGain(); lg.gain.value = layer === 'cozy' ? 0.02 : 0.1;
      lfo.connect(lg); lg.connect(ng.gain); lfo.start(); nodes.push(lfo);

      /** @type {Array<[number, OscillatorType, number, number]>} */
      const tones = layer === 'cozy'
        ? [[mtof(48), 'sine', 0.048, -0.18], [mtof(55), 'sine', 0.034, 0.2], [mtof(64), 'triangle', 0.017, -0.06]]
        : [[mtof(26), 'sawtooth', 0.068, -0.22], [mtof(26.12), 'sawtooth', 0.068, 0.22], [mtof(33), 'sine', 0.05, 0]];
      for (const [fr, type, g, pan] of tones) {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = fr;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = layer === 'cozy' ? 900 : 180;
        const og = ctx.createGain(); og.gain.value = g;
        o.connect(lp); lp.connect(og); connectPanned(ctx, og, out, pan, nodes); o.start(); nodes.push(o);
      }

      if (layer === 'cozy') {
        const amb = (audio.ambG = ctx.createGain()); amb.gain.value = 1; amb.connect(out); nodes.push(amb);
        /** @type {Array<[number, number, number, number]>} */
        const chatter = [[420, 2.3, 0.048, -0.56], [760, 3.1, 0.038, 0.52], [1250, 4.3, 0.021, -0.26]];
        for (const [fq, rate, lvl, pan] of chatter) {
          const s2 = ctx.createBufferSource(); s2.buffer = audio.noiseBuf; s2.loop = true;
          const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = 2.2;
          const vg = ctx.createGain(); vg.gain.value = lvl * 0.5;
          const l2 = ctx.createOscillator(); l2.frequency.value = rate;
          const l2g = ctx.createGain(); l2g.gain.value = lvl * 0.5; l2.connect(l2g); l2g.connect(vg.gain);
          const l3 = ctx.createOscillator(); l3.frequency.value = rate * 0.137;
          const l3g = ctx.createGain(); l3g.gain.value = 90; l3.connect(l3g); l3g.connect(bp.frequency);
          s2.connect(bp); bp.connect(vg); connectPanned(ctx, vg, amb, pan, nodes);
          s2.start(0, Math.random()); l2.start(); l3.start(); nodes.push(s2, l2, l3);
        }
        const sz = ctx.createBufferSource(); sz.buffer = audio.noiseBuf; sz.loop = true;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5200;
        const sg = ctx.createGain(); sg.gain.value = 0.012;
        const sl = ctx.createOscillator(); sl.frequency.value = 0.19;
        const slg = ctx.createGain(); slg.gain.value = 0.009; sl.connect(slg); slg.connect(sg.gain);
        sz.connect(hp); hp.connect(sg); connectPanned(ctx, sg, amb, 0.42, nodes);
        sz.start(0, Math.random()); sl.start(); nodes.push(sz, sl);
        audio.murG = null;
      } else {
        audio.ambG = null;
        const mur = (audio.murG = ctx.createGain()); mur.gain.value = audio.murmur * 0.5; mur.connect(audio.amb); nodes.push(mur);
        /** @type {Array<[number, number, number, number]>} */
        const choir = [[57, -9, 0.13, -0.66], [60, 7, 0.17, 0.62], [64, -4, 0.11, -0.34], [67, 11, 0.19, 0.38], [72, -13, 0.07, -0.08]];
        for (const [m, det, rate, pan] of choir) {
          const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(m); o.detune.value = det;
          const mf = ctx.createBiquadFilter(); mf.type = 'bandpass'; mf.frequency.value = 560; mf.Q.value = 0.85;
          const vg = ctx.createGain(); vg.gain.value = 0.03;
          const l = ctx.createOscillator(); l.frequency.value = rate;
          const lg = ctx.createGain(); lg.gain.value = 0.028; l.connect(lg); lg.connect(vg.gain);
          const l2 = ctx.createOscillator(); l2.frequency.value = rate * 2.7;
          const l2g = ctx.createGain(); l2g.gain.value = 9; l2.connect(l2g); l2g.connect(o.detune);
          o.connect(mf); mf.connect(vg); connectPanned(ctx, vg, mur, pan, nodes);
          o.start(); l.start(); l2.start(); nodes.push(o, l, l2, mf);
        }
      }
      audio.bedNodes = nodes;
    }
  }
  if (layer) audio.bedG.gain.setTargetAtTime(battle ? (layer === 'cozy' ? 0.7 : 0.45) : 1, ctx.currentTime + 0.25, tau);
}

/** Schedule pitched drum/pulse sweep on the music bus without counting against SFX `audio.live`.
 * @param {any} audio @param {number} f0 @param {number} f1 @param {number} t @param {number} dur @param {number} gain */
function mpulse(audio, f0, f1, t, dur, gain) {
  const ctx = /** @type {AudioContext} */ (audio.ctx);
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(Math.max(20, f0), t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain();
  audio._env(g, t, 0.004, dur, gain);
  o.connect(g); g.connect(audio.mus);
  o.onended = () => { o.disconnect(); g.disconnect(); };
  o.start(t); o.stop(t + dur + 0.06);
}

/** Main 60 ms music lookahead scheduler with 16-bar B-sections and boss harmonic modes.
 * @param {any} a */
export function scheduleMusic(a) {
  const ctx = /** @type {AudioContext | null} */ (a.ctx);
  if (!ctx || a.mode === 'none' || a.musicVol <= 0 || ctx.state !== 'running') return;
  if (a.nextT < ctx.currentTime) a.nextT = ctx.currentTime + 0.05;
  const cozy = a.mode.startsWith('cozy'), fight = a.mode.endsWith('battle') || a.mode.endsWith('boss');
  const boss = fight && (a.mode.endsWith('boss') || a.bossOn);
  const epi = a.mode.endsWith('epilogue'), rest = epi || a.mode.endsWith('debrief'), sad = rest && !epi && a.mood < 0;
  const I = !fight ? 1 : boss ? 2 : a.inten === 'quiet' ? 0 : a.inten === 'skirmish' ? 1 : 2;
  const battle = fight && I >= 1, peak = fight && I === 2, surge = fight && a.inten === 'surge';
  const key = fight || rest ? [0, 2, -3, 5, -2, 3, -5, 7, -4, 1][a.motif % 10] : 0;
  const ms = (fight || rest ? a.motif : 0) * 17.13;
  const bpm = cozy
    ? (fight ? (boss ? (surge ? 128 : 124) : I === 2 ? 120 : I === 0 ? 106 : 116) : rest ? 84 : 100)
    : (fight ? (boss ? (surge ? 156 : 150) : I === 2 ? 146 : I === 0 ? 120 : 142) : rest ? 60 : 72);
  syncDelay(a, bpm);
  if (cozy) a._ambience(0.06); else a._farWar(0.06);

  const sp = 60 / bpm / 4, chorus = a.chorusT > ctx.currentTime;
  while (a.nextT < ctx.currentTime + 0.25) {
    const t = a.nextT, s = a.step % 16, bar = Math.floor(a.step / 16);
    const bSec = !rest && (bar % 16) >= 12;

    /* Low health: double heartbeat on the music bus (never steals SFX voices) */
    if (a.danger && fight && (s === 0 || s === 3 || s === 8 || s === 11)) {
      mpulse(a, 58, 34, t, 0.17, s % 8 === 0 ? 0.5 : 0.32);
    }
    /* Chorus falling 4-voice cluster while speaking */
    if (chorus && s % 8 === 0) {
      const cr = (cozy ? 60 : 50) + key + [0, -2, -4, -5][bar % 4];
      [12, 15, 19, 22].forEach((n, i) => a._mnote('sine', cr + n, t + i * 0.045, sp * 7, 0.032, { wet: true, attack: 0.22 }));
    }

    if (cozy) {
      /* Section A: I-vi-IV-V; Section B (bars 12..15): IV-V-iii-vi turnaround; Boss: VI-VII-i-V festive head-table drive */
      const baseRoots = sad ? [57, 53, 50, 52] : boss ? [57, 53, 55, 52] : bSec ? [53, 55, 52, 57] : [60, 57, 53, 55];
      const minor = sad ? [1, 0, 1, 1] : boss ? [1, 0, 0, 0] : bSec ? [0, 0, 1, 1] : [0, 1, 0, 0];
      const ci = bar % 4, root = baseRoots[ci] + key, third = minor[ci] ? 3 : 4;
      const chord = [root, root + third, root + 7, root + 12];
      const pent = [0, 2, 4, 7, 9, 12, 14, 16];
      const sw = s % 2 === 1 ? sp * 0.28 : 0;
      const tt = t + sw;

      if (s === 0) for (const n of [root - 12, root + third - 12, root + 7 - 12]) a._reed(n, t, sp * 15.5, bSec ? 0.02 : 0.016);
      if (s % 8 === 0) a._mnote('triangle', root - 24, t, sp * 3.4, boss ? 0.38 : 0.34, { lp: 540, attack: 0.004 });
      if (s % 8 === 4) a._mnote('triangle', root - 17, t, sp * 2.6, 0.28, { lp: 600, attack: 0.004 });
      if (battle && s % 8 === 6) a._mnote('triangle', root - 19, t, sp * 1.6, 0.21, { lp: 600, attack: 0.004 });
      if (boss && s === 14) a._mnote('triangle', root - 22, t, sp * 1.5, 0.22, { lp: 620, attack: 0.004 });

      if (s % 4 === 0) chord.slice(0, 3).forEach((n, i) => a._pluck(n, t + i * 0.012, 0.075, 0.5));
      else if (!rest && (s % 4 === 2 || (battle && s % 4 === 3))) chord.slice(1).forEach((n, i) => a._pluck(n, tt + (2 - i) * 0.01, 0.05, 0.3));

      const h = hash(bar * 16 + s + (battle ? 400 : 0) + (bSec ? 900 : 0) + ms);
      if ((s % 4 === 0 && h > (rest ? 0.55 : 0.32)) || (!rest && s % 4 === 2 && h > 0.56) || (battle && s % 2 === 1 && h > (boss ? 0.52 : peak ? 0.62 : 0.8))) {
        const idx = Math.floor(hash(bar * 7.3 + s * 1.7 + ms) * pent.length);
        const oct = bSec && idx < 4 ? 12 : 0;
        a._bell(84 + key + oct + (pent[idx] + (ci === 1 ? 9 : ci === 2 ? 5 : ci === 3 ? 7 : 0)) % 12 + (pent[idx] >= 12 ? 12 : 0), tt, 0.085);
      }
      if (fight && !battle && s === 0) mpulse(a, 130, 70, t, 0.1, 0.1);
      if (s === 8 && (bar % 4 === 3 || bSec || (battle && bar % 2 === 1) || peak)) {
        a._horn(root + 7 - 12, t, sp * 3.5, boss ? 0.08 : 0.06);
        a._horn(root + (ci === 3 ? 11 : 12) - 12, t + sp * 4, sp * 4, boss ? 0.09 : 0.07);
      }
      if (boss && s === 0 && bar % 2 === 0) a._horn(root - 12, t, sp * 6, 0.075);

      if (s % 4 === 2) a._mnoise(t, 0.05, 0.035, 5200);
      if (battle) {
        a._mnoise(tt, 0.025, s % 2 ? 0.03 : 0.05, 7500);
        if (s % 8 === 0) mpulse(a, 150, 70, t, 0.1, boss ? 0.25 : 0.17);
        if (s % 8 === 4) a._mnoise(t, 0.08, 0.1, 2200, 'bandpass');
        if ((peak || boss) && s % 8 === 2) mpulse(a, 190, 90, t, 0.07, 0.12);
      }
    } else {
      /* War layer: Section A i-VI-iv-V; Section B Phrygian iv-bII-VI-V; Boss Phrygian dominant tension i-bII-iv-V */
      const baseRoots = boss ? [38, 39, 31, 33] : bSec ? [31, 27, 34, 33] : [38, 34, 31, 33];
      const ci = (boss ? bar : Math.floor(bar / 2)) % 4;
      const root = baseRoots[ci] + key + (epi ? 2 : 0);
      const scale = epi ? [0, 4, 7, 11, 12, 16] : boss ? [0, 1, 4, 7, 10, 12, 13] : [0, 3, 7, 10, 12, 15];

      if (battle) {
        const acc = s % 4 === 0 ? (boss ? 0.3 : 0.26) : 0.15;
        const bassStep = boss ? [0, 0, 12, 0, 1, 0, 12, 7][s % 8] : (s % 8 === 6 ? 12 : 0);
        if (s % 2 === 0 || (boss && s % 4 === 3) || hash(bar + s * 3.1 + ms) > 0.5) {
          a._mnote('sawtooth', root + bassStep, t, sp * 0.9, acc, { lp: s % 4 === 0 ? (boss ? 1150 : 900) : 540 });
        }
        if (s % 4 === 0) mpulse(a, boss ? 155 : 140, 34, t, 0.14, boss ? 0.56 : 0.5);
        if (boss && surge && s === 14) mpulse(a, 130, 38, t, 0.11, 0.36);
        if (s % 8 === 4) a._mnoise(t, 0.12, boss ? 0.34 : 0.3, 1500, 'bandpass');
        if (s % 2 === 1 || peak) a._mnoise(t, 0.025, boss ? 0.12 : peak ? 0.09 : 0.07, 8000);
        if (peak && s % 4 === 2) a._mnote('sawtooth', root + 12, t, sp * 0.8, 0.13, { lp: 760 });

        /* Boss sub-brass menace stab on bar downbeats */
        if (boss && s === 0 && (bar % 2 === 0 || surge)) {
          a._horn(root + 12, t, sp * 5.5, 0.095);
          a._mnote('sawtooth', root, t, sp * 6, 0.14, { lp: 420 });
        }

        const h = hash(bar * 3.3 + s * 9.1 + (bSec ? 500 : 0) + ms);
        if (h > (boss ? 0.48 : peak ? 0.6 : 0.7)) {
          const note = scale[Math.floor(hash(bar * 5 + s + ms) * scale.length)];
          a._mnote('square', root + (bSec ? 36 : 24) + note, t, sp * 1.5, boss ? 0.068 : 0.06, { wet: true, lp: boss ? 2800 : 2400 });
        }
        if (s === 0 && bar % 2 === 0) {
          a._mnote('sawtooth', root + 12, t, sp * 30, 0.05, { lp: 700 });
          a._mnote('sawtooth', root + (boss ? 18 : 19), t, sp * 30, 0.042, { lp: 700 });
        }
      } else {
        if (s === 0) { a._mnote('sawtooth', root, t, sp * 15, 0.14, { lp: 260 }); a._mnote('sine', root + 7, t, sp * 15, 0.1); }
        const h = hash(bar * 2.7 + s * 5.9 + ms);
        if (s % 4 === 0 && h > (bSec ? 0.35 : 0.45)) a._mnote('triangle', root + 36 + scale[Math.floor(h * 60) % scale.length], t, sp * 6, 0.07, { wet: true });
        if (fight && s % 8 === 0) mpulse(a, 110, 40, t, 0.3, 0.2);
        if (s === 8 && bar % 2 === 1) a._mnoise(t, 0.6, 0.03, 300, 'lowpass');
      }
    }
    a.nextT += sp;
    a.step++;
  }
}
