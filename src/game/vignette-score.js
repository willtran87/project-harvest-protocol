// @ts-check
// Full-presence orchestral & high child-Chorus scores for all 5 campaign vignettes:
//   - 'intro':    64 BPM D-minor glass-harmonica, bowed cello/viola & 2 purple child-Chorus phrases
//   - 'break':    60 BPM reversing crystal bells -> slowing projector sigh -> child-Chorus plea & cold canopy hiss
//   - 'nursery':  70 BPM music-box celesta lullaby, 41-heartbeat warm pulse & child-Chorus harmony
//   - 'guardian': 56 BPM steadfast solo cello & contrabass vigil -> warm off-shift bell chime & peaceful fifth
//   - 'epilogue': 66 BPM luminous D-Major awakening & morning warmth (the campaign's earned major resolution!)
import { Theme } from '../core/theme.js';

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const SCORE_PROFILES = {
  intro: {
    bpm: 64,
    bars: [
      [62, 69, 74, 69, 76, 69, 74, 65],
      [58, 65, 74, 69, 72, 65, 69, 62],
      [55, 62, 70, 67, 74, 67, 70, 62],
      [57, 64, 69, 74, 73, 69, 64, 61],
    ],
    bass: [38, 34, 31, 33],
    viola: [81, 77, 79, 76],
  },
  break: {
    bpm: 60,
    bars: [
      [74, 69, 65, 62, 76, 69, 65, 62],
      [72, 69, 65, 58, 74, 69, 65, 58],
      [70, 67, 62, 55, 69, 64, 61, 57],
      [69, 65, 62, 53, 67, 64, 61, 57],
    ],
    bass: [38, 34, 31, 33],
    viola: [81, 79, 77, 73],
  },
  nursery: {
    bpm: 70,
    bars: [
      [65, 69, 72, 77, 76, 72, 69, 72],
      [62, 69, 74, 77, 76, 74, 69, 65],
      [58, 65, 70, 74, 72, 70, 65, 62],
      [60, 67, 72, 76, 74, 72, 67, 64],
    ],
    bass: [41, 38, 34, 36],
    viola: [77, 81, 74, 76],
  },
  guardian: {
    bpm: 56,
    bars: [
      [57, 62, 69, 62, 65, 62, 69, 62],
      [55, 62, 67, 62, 69, 67, 62, 58],
      [53, 60, 65, 60, 69, 65, 60, 57],
      [57, 62, 69, 74, 69, 64, 62, 57],
    ],
    bass: [38, 31, 29, 33],
    viola: [74, 74, 72, 69],
  },
  epilogue: {
    // Earned D-Major progression (Dmaj9 -> Gmaj7 -> Bm7 -> Asus4 -> Dmaj9)
    bpm: 66,
    bars: [
      [62, 66, 69, 74, 76, 74, 69, 66],
      [55, 62, 66, 71, 74, 71, 66, 62],
      [59, 66, 69, 74, 73, 69, 66, 62],
      [57, 64, 69, 74, 73, 69, 66, 69],
    ],
    bass: [38, 31, 35, 33],
    viola: [78, 79, 81, 78],
  },
};

export class VignetteScore {
  /** @param {any} audio @param {string} [id] */
  constructor(audio, id = 'intro') {
    this.a = audio;
    this.id = SCORE_PROFILES[id] ? id : 'intro';
    this.prof = SCORE_PROFILES[this.id];
    this.stepDur = 60 / this.prof.bpm / 2;
    this.lastStep = -1;
    this._stepDly = 0;
    this.wasRunning = false;
    /** @type {Record<string, boolean>} */
    this.fired = {};
    /** @type {Array<{ at: number, n: number, done: boolean }>} */
    this.blips = [];
  }

  /**
   * @param {string} key
   * @param {number} t
   * @param {number} t0
   * @param {number} t1
   */
  _once(key, t, t0, t1) {
    if (this.fired[key] || t < t0 || t >= t1) return false;
    this.fired[key] = true;
    return true;
  }

  /**
   * @param {number} dur
   * @param {number} gain
   * @param {{ t?: number, type?: BiquadFilterType, f0?: number, f1?: number, q?: number, attack?: number, wet?: number }} [opts]
   */
  _musNoise(dur, gain, opts = {}) {
    const a = this.a;
    const dly = this._stepDly + (opts.t || 0), wet = opts.wet ?? 0.35;
    a.noise(dur, gain, { t: dly, dest: a.mus, type: opts.type, f0: opts.f0, f1: opts.f1, q: opts.q, attack: opts.attack, wet });
  }

  /**
   * @param {OscillatorType} type
   * @param {number} f0
   * @param {number} f1
   * @param {number} dur
   * @param {number} gain
   * @param {{ t?: number, attack?: number, lp?: number, wet?: number }} [opts]
   */
  _musNote(type, f0, f1, dur, gain, opts = {}) {
    const a = this.a;
    const dly = this._stepDly + (opts.t || 0);
    const attack = opts.attack ?? 0.05;
    const wet = opts.wet ?? 0.55;
    a.tone(type, f0, f1, dur, gain, { t: dly, dest: a.mus, attack, lp: opts.lp, wet });
  }

  /**
   * High-pitched child-Chorus spoken flutter + falling 4-voice D5..C6 sine choir cluster (`[12, 15, 19, 22]`).
   * @param {number} tNow
   * @param {string} lineText
   * @param {number} rootMidi
   * @param {number} holdSec
   */
  _triggerChildChorusLine(tNow, lineText, rootMidi, holdSec) {
    const steps = [0, -2];
    for (let si = 0; si < steps.length; si++) {
      const cr = rootMidi + steps[si];
      const baseDelay = si * (holdSec * 0.46);
      const noteDur = holdSec * 0.56;
      [12, 15, 19, 22].forEach((interval, i) => {
        const f = mtof(cr + interval);
        const dly = baseDelay + i * 0.045;
        this._musNote('sine', f, f * 0.999, noteDur, 0.092, { t: dly, attack: 0.22, wet: 0.85 });
        this._musNote('sine', f * 0.9948, f * 0.994, noteDur * 0.94, 0.058, { t: dly + 0.024, attack: 0.26, wet: 0.80 });
        this._musNote('sine', f * 1.0064, f * 1.005, noteDur * 0.90, 0.052, { t: dly + 0.042, attack: 0.28, wet: 0.80 });
      });
    }

    let blipIdx = 0;
    for (let n = 1; n <= lineText.length; n++) {
      const ch = lineText[n - 1];
      if (ch && ch !== ' ' && ch !== '“' && ch !== '”' && ch !== '.' && (n & 1)) {
        this.blips.push({
          at: tNow + 0.04 + blipIdx * 0.068,
          n,
          done: false,
        });
        blipIdx++;
      }
    }
  }

  /** @param {number} n character index */
  _emitChildChorusBlip(n) {
    const a = this.a;
    const baseF = 510 + ((n * 37) % 5) * 52;
    const f = Theme.idx === 1 ? baseF * (0.93 / 0.62) : baseF;
    a.play('talk', { f, wave: 'sine', who: 'chorus', vol: 2.2 });
    const fActual = f * 0.93 * (0.98 + ((n * 17) % 5) * 0.01);
    for (const [k, dt, g] of [[1, 0, 0.056], [1.26, 0.014, 0.044], [1.5, 0.028, 0.036], [2.0, 0.020, 0.024]]) {
      this._musNote('sine', fActual * k, fActual * k * 0.988, 0.11, g, { t: dt, attack: 0.012, wet: 0.75 });
    }
  }

  /** @param {number} t @param {number} duration */
  update(t, duration) {
    const a = this.a;
    if (!a || !a.ctx || a.ctx.state !== 'running') return;

    const { bars, bass } = this.prof;
    if (!this.wasRunning) {
      this.wasRunning = true;
      const now = a.ctx.currentTime;
      a.mus.gain.cancelScheduledValues(now);
      a.mus.gain.setTargetAtTime(a.musicVol * 0.64, now, 0.14);
      if (t > 0.35 && t < duration - 3.2) {
        const bar = Math.floor(Math.floor(t / this.stepDur) / 8) % bars.length;
        const bf = mtof(bass[bar]);
        this._musNote('sawtooth', bf, bf * 1.001, 3.2, 0.20, { attack: 0.35, lp: 500, wet: 0.30 });
        this._musNote('sine', bf * 0.5, bf * 0.5, 3.4, 0.22, { attack: 0.40, wet: 0 });
      }
    }

    for (let i = 0; i < this.blips.length; i++) {
      const bl = this.blips[i];
      if (!bl.done && t >= bl.at) {
        bl.done = true;
        if (t - bl.at < 0.35) this._emitChildChorusBlip(bl.n);
      }
    }

    if (t > duration - 2.4) return;

    const nowStep = Math.floor(t / this.stepDur);
    const lookahead = Math.min(duration - 2.401, t + 0.16);
    const targetStep = Math.max(nowStep, Math.floor(lookahead / this.stepDur));
    if (this.lastStep < 0) this.lastStep = nowStep - 1;
    if (nowStep - this.lastStep > 2) this.lastStep = nowStep - 1;

    while (this.lastStep < targetStep) {
      this.lastStep++;
      const stepT = this.lastStep * this.stepDur;
      const dly = Math.max(0, stepT - t);
      const prevDly = this._stepDly;
      this._stepDly = dly;
      try {
        this._playStep(this.lastStep, stepT, duration, dly);
      } finally {
        this._stepDly = prevDly;
      }
    }

    if (this.id === 'intro') this._updateIntroCues(t);
    else if (this.id === 'break') this._updateBreakCues(t);
    else if (this.id === 'nursery') this._updateNurseryCues(t);
    else if (this.id === 'guardian') this._updateGuardianCues(t);
    else if (this.id === 'epilogue') this._updateEpilogueCues(t);
  }

  /** @param {number} t */
  _updateIntroCues(t) {
    if (this._once('ec1', t, 7.75, 9.2)) {
      this._musNoise(0.55, 0.032, { type: 'bandpass', f0: 1950, f1: 920, q: 3.2, attack: 0.08, wet: 0.65 });
      this._musNote('sine', mtof(86), mtof(81), 0.7, 0.036, { attack: 0.09, wet: 0.75 });
    }
    if (this._once('ec2', t, 17.55, 19.0)) {
      this._musNoise(0.62, 0.036, { type: 'bandpass', f0: 2200, f1: 860, q: 3.4, attack: 0.08, wet: 0.7 });
      this._musNote('sine', mtof(88), mtof(81), 0.78, 0.04, { attack: 0.09, wet: 0.8 });
    }
    if (this._once('ec3', t, 30.9, 32.4)) {
      this._musNoise(0.7, 0.038, { type: 'bandpass', f0: 2400, f1: 780, q: 3.6, attack: 0.1, wet: 0.75 });
    }
    if (this._once('swim', t, 12.6, 17.5)) {
      this._musNote('sine', mtof(50), mtof(50), 5.2, 0.145, { attack: 1.45, wet: 0.65 });
      this._musNote('triangle', mtof(57), mtof(57), 4.8, 0.095, { t: 0.35, attack: 1.55, lp: 950, wet: 0.65 });
      this._musNoise(2.2, 0.034, { type: 'lowpass', f0: 680, f1: 240, attack: 0.55, wet: 0.45 });
    }
    if (this._once('emerge', t, 24.6, 30.0)) {
      this._musNote('sine', mtof(38), mtof(50), 6.2, 0.21, { attack: 1.85, wet: 0.25 });
      this._musNote('sine', mtof(69), mtof(74), 5.0, 0.105, { t: 0.45, attack: 1.45, wet: 0.70 });
      this._musNote('sine', mtof(81), mtof(86), 4.0, 0.068, { t: 0.95, attack: 1.20, wet: 0.75 });
      this._musNoise(2.8, 0.042, { type: 'bandpass', f0: 280, f1: 740, q: 1.4, attack: 0.85, wet: 0.55 });
    }
    if (this._once('choir1', t, 31.2, 36.8)) {
      this._triggerChildChorusLine(Math.max(t, 31.2), 'We kept your seat warm', 62, 5.2);
    }
    if (this._once('choir2', t, 39.6, 44.2)) {
      this._triggerChildChorusLine(Math.max(t, 39.6), 'Every place is set', 64, 4.6);
      this._musNote('sine', mtof(86), mtof(86), 3.6, 0.082, { t: 0.65, attack: 0.06, wet: 0.85 });
      this._musNote('sine', mtof(93), mtof(93), 3.2, 0.052, { t: 1.02, attack: 0.06, wet: 0.85 });
    }
    if (this._once('eye', t, 40.2, 44.5)) {
      this._musNote('sine', mtof(74), mtof(86), 3.4, 0.072, { attack: 0.35, wet: 0.85 });
      this._musNote('triangle', mtof(81), mtof(81), 3.0, 0.048, { t: 0.18, attack: 0.4, lp: 2200, wet: 0.8 });
    }
  }

  /** @param {number} t */
  _updateBreakCues(t) {
    // Reversing sugar-snow shimmer (~5.2s)
    if (this._once('rev', t, 5.0, 8.8)) {
      this._musNote('sine', mtof(74), mtof(86), 2.8, 0.075, { attack: 0.9, wet: 0.85 });
      this._musNoise(1.4, 0.028, { type: 'bandpass', f0: 950, f1: 2400, q: 3.0, attack: 0.45, wet: 0.7 });
    }
    // Purple Chorus plea (~12.2s): “Please do not turn the lights out...”
    if (this._once('choirBreak', t, 12.2, 18.2)) {
      this._triggerChildChorusLine(Math.max(t, 12.2), 'Please do not turn the lights out', 62, 5.4);
    }
    // Permanent Bayer eclipse & Tall Projector kneeling (~15.2s): deep contrabass power-down sigh
    if (this._once('kneel', t, 15.0, 19.8)) {
      this._musNote('sawtooth', mtof(45), mtof(33), 4.2, 0.22, { attack: 0.45, lp: 380, wet: 0.35 });
      this._musNote('sine', mtof(38), mtof(26), 4.4, 0.24, { attack: 0.5, wet: 0 });
      this._musNoise(0.95, 0.045, { type: 'bandpass', f0: 1800, f1: 420, q: 2.8, attack: 0.12, wet: 0.65 });
    }
    // Cryo-canopy unsealing hiss & warm human breath (~23.0s)
    if (this._once('canopy', t, 22.8, 28.5)) {
      this.a.play('vent', { vol: 0.45 });
      this._musNoise(2.2, 0.036, { type: 'bandpass', f0: 1200, f1: 460, q: 1.6, attack: 0.35, wet: 0.6 });
      this._musNote('sine', mtof(69), mtof(74), 4.2, 0.095, { t: 0.4, attack: 1.1, wet: 0.80 });
    }
  }

  /** @param {number} t */
  _updateNurseryCues(t) {
    // Neighboring candle relighting warmth (~4.6s)
    if (this._once('relight', t, 4.5, 8.5)) {
      this._musNote('sine', mtof(77), mtof(81), 2.4, 0.072, { attack: 0.45, wet: 0.80 });
    }
    // 41 paper lotus lanterns drifting in unison (~11.4s)
    if (this._once('lotus', t, 11.2, 16.5)) {
      this._musNote('sine', mtof(53), mtof(53), 5.0, 0.15, { attack: 1.4, wet: 0.65 });
      this._musNote('triangle', mtof(60), mtof(65), 4.4, 0.088, { t: 0.3, attack: 1.3, lp: 1100, wet: 0.70 });
    }
    // Purple Chorus lullaby (~23.2s): “Hold hands with your neighbor. Nobody wakes alone.”
    if (this._once('choirNursery', t, 23.2, 29.0)) {
      this._triggerChildChorusLine(Math.max(t, 23.2), 'Hold hands with your neighbor', 65, 5.2);
    }
  }

  /** @param {number} t */
  _updateGuardianCues(t) {
    // Rattling cast-iron steam pressure (~3.2s)
    if (this._once('steam', t, 3.0, 7.5)) {
      this._musNoise(1.8, 0.034, { type: 'bandpass', f0: 620, f1: 1180, q: 2.0, attack: 0.5, wet: 0.45 });
    }
    // Head-on current parting around the Tortoise's shoulders (~11.4s)
    if (this._once('current', t, 11.2, 16.5)) {
      this._musNote('sawtooth', mtof(38), mtof(38), 5.2, 0.22, { attack: 1.2, lp: 360, wet: 0.30 });
      this._musNoise(2.6, 0.038, { type: 'lowpass', f0: 540, f1: 220, attack: 0.7, wet: 0.45 });
    }
    // Off-shift bell chime & warm open fifth as Line 07 settles down to sleep (~23.6s)
    if (this._once('offshift', t, 23.4, 29.5)) {
      this.a.play('chime', { vol: 0.65 });
      this._musNote('sine', mtof(62), mtof(62), 5.5, 0.13, { attack: 0.18, wet: 0.85 });
      this._musNote('sine', mtof(69), mtof(69), 5.2, 0.11, { t: 0.12, attack: 0.24, wet: 0.85 });
      this._musNote('triangle', mtof(74), mtof(74), 4.8, 0.085, { t: 0.28, attack: 0.35, lp: 1600, wet: 0.80 });
    }
  }

  /** @param {number} t */
  _updateEpilogueCues(t) {
    // Opening purple Chorus release (~1.8s): “A door that opens from the inside.”
    if (this._once('choirEpi', t, 1.8, 8.5)) {
      this._triggerChildChorusLine(Math.max(t, 1.8), 'A door that opens from the inside', 66, 5.2);
    }
    // Golden reverse Bayer sweep into buttered morning toast & poured tea (~13.8s): warm D-Major horn & viola bloom!
    if (this._once('toast', t, 13.6, 20.0)) {
      this._musNote('triangle', mtof(62), mtof(62), 5.6, 0.145, { attack: 0.85, lp: 1450, wet: 0.70 });
      this._musNote('triangle', mtof(66), mtof(66), 5.4, 0.125, { t: 0.18, attack: 0.95, lp: 1550, wet: 0.75 });
      this._musNote('sine', mtof(74), mtof(74), 5.0, 0.110, { t: 0.36, attack: 1.05, wet: 0.80 });
      this._musNoise(1.6, 0.024, { type: 'bandpass', f0: 900, f1: 1450, q: 1.8, attack: 0.4, wet: 0.4 });
    }
    // Noodle Newt closing its eyes beside the steaming teacup (~29.6s): luminous D-Major lullaby cadence
    if (this._once('sleepCadence', t, 29.4, 34.8)) {
      this._musNote('sine', mtof(74), mtof(74), 4.2, 0.095, { attack: 0.35, wet: 0.85 });
      this._musNote('sine', mtof(78), mtof(78), 4.0, 0.082, { t: 0.22, attack: 0.40, wet: 0.85 });
      this._musNote('sine', mtof(81), mtof(81), 3.8, 0.072, { t: 0.44, attack: 0.45, wet: 0.85 });
    }
  }

  /** @param {number} step @param {number} t @param {number} duration @param {number} [dly] */
  _playStep(step, t, duration, dly = 0) {
    const { bars, bass, viola } = this.prof;
    const bar = Math.floor(step / 8) % bars.length;
    const s = step % 8;
    const midi = bars[bar][s];

    const env = t < 1.8
      ? 0.68 + (t / 1.8) * 0.32
      : t > duration - 5.4
        ? Math.max(0.18, 1 - (t - (duration - 5.4)) / 3.4)
        : 1.0;

    // Crystalline glass-harmonica / celesta arpeggio (softer & sparser during 'guardian' Act 1-2 for weighty solemnity)
    const arpScale = this.id === 'guardian' && t < 20.8 ? 0.68 : 1.0;
    const f = mtof(midi);
    const vel = (s === 0 ? 0.136 : s === 4 ? 0.108 : 0.080) * env * arpScale;
    this._musNote('sine', f, f, 1.55, vel, { attack: 0.048, wet: 0.70 });
    this._musNote('sine', f * 2, f * 2, 0.62, vel * 0.28, { attack: 0.036, wet: 0.55 });

    // Texture foley accents per vignette
    if (this.id === 'intro') {
      if (t < 11.2 && (s === 2 || s === 6)) {
        const bf2 = 520 + ((step * 67) % 5) * 75;
        this._musNote('sine', bf2 * 0.84, bf2 * 1.18, 0.085, 0.024 * env, { t: 0.06, attack: 0.01, wet: 0.5 });
        if (s === 2) this._musNoise(0.32, 0.012 * env, { type: 'bandpass', f0: 1400, f1: 1900, q: 2.2, attack: 0.08, wet: 0.3 });
      } else if (t >= 12.6 && t < 23.4 && (s === 3 || s === 7)) {
        const wf = mtof(midi + 12);
        this._musNote('sine', wf * 0.92, wf * 1.08, 0.16, 0.032 * env, { t: 0.04, attack: 0.012, wet: 0.75 });
      }
    } else if (this.id === 'nursery' && (s === 0 || s === 4)) {
      // Soft synchronized nursery heartbeat pulse
      this.a.tone('sine', 72, 42, 0.28, 0.11 * env, { t: dly, dest: this.a.mus, attack: 0.025 });
    } else if (this.id === 'guardian' && t < 10.2 && (s === 2 || s === 6)) {
      // Cast-iron lid steam tick
      this._musNoise(0.14, 0.016 * env, { type: 'bandpass', f0: 1500, f1: 900, q: 3.0, attack: 0.01, wet: 0.25 });
    }

    // Bowed cello & contrabass swell
    if (s === 0) {
      const bf = mtof(bass[bar]);
      const act3 = t >= duration * 0.62;
      const act2 = t >= duration * 0.32 && !act3;
      const celloGain = (act3 ? 0.27 : act2 ? 0.24 : 0.21) * env;
      const lpCutoff = this.id === 'epilogue' ? 640 : act3 ? 560 : act2 ? 490 : 420;
      this._musNote('sawtooth', bf, bf * 1.002, 3.85, celloGain, { attack: 0.68, lp: lpCutoff, wet: 0.28 });
      this._musNote('sine', bf * 0.5, bf * 0.5, 4.00, celloGain * 1.08, { attack: 0.78, wet: 0 });
      this._musNote('triangle', bf * 1.5, bf * 1.5, 3.60, celloGain * 0.42, { attack: 0.82, lp: 780, wet: 0.35 });
      if (this.id === 'intro' && (act2 || act3)) {
        this.a.tone('sine', 64, 34, 0.38, 0.16 * env, { t: dly, dest: this.a.mus, attack: 0.022 });
      }
    }

    // Singing solo viola sustain answering on beat 3
    if (t >= 2.8 && t <= duration - 4.2 && s === 4) {
      const vf = mtof(viola[bar]);
      const vGain = (t >= duration * 0.32 ? 0.125 : 0.092) * env;
      this._musNote('triangle', vf, vf * 1.002, 3.30, vGain, { attack: 0.52, lp: 1550, wet: 0.68 });
      this._musNote('sawtooth', vf, vf * 0.999, 3.05, vGain * 0.38, { attack: 0.58, lp: 1180, wet: 0.50 });
      if (t >= duration * 0.60) {
        this._musNote('sine', vf * 1.5, vf * 1.5, 2.75, 0.056 * env, { t: 0.18, attack: 0.62, wet: 0.72 });
      }
    }
  }
}
