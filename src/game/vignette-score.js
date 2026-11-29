// @ts-check
// Full-presence 64 BPM orchestral & Child-Chorus score for the 46.0s Noodle Newt cold-open vignette
// (matched to Title screen music volume, using the exact in-game high-pitched child Chorus voice & theme from audio.js / ui.js).
import { Theme } from '../core/theme.js';

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 4-bar minor progression (Dmadd9 -> Bbmaj7 -> Gm9 -> A7sus4 -> A7):
const BARS = [
  [62, 69, 74, 69, 76, 69, 74, 65],
  [58, 65, 74, 69, 72, 65, 69, 62],
  [55, 62, 70, 67, 74, 67, 70, 62],
  [57, 64, 69, 74, 73, 69, 64, 61],
];
const BASS = [38, 34, 31, 33];
const VIOLA = [81, 77, 79, 76];

export class VignetteScore {
  /** @param {any} audio */
  constructor(audio) {
    this.a = audio;
    this.stepDur = 60 / 64 / 2;
    this.lastStep = -1;
    this.wasRunning = false;
    this.swimPlayed = false;
    this.emergePlayed = false;
    this.choir1Played = false;
    this.choir2Played = false;
    /** @type {Array<{ at: number, n: number, done: boolean }>} */
    this.blips = [];
  }

  /**
   * Send a tone both dry to `a.mus` and wet to `a.delay` (matching `_mnote(..., { wet: true })` on the Title screen).
   * @param {OscillatorType} type
   * @param {number} f0
   * @param {number} f1
   * @param {number} dur
   * @param {number} gain
   * @param {{ t?: number, attack?: number, lp?: number, wet?: number }} [opts]
   */
  _musNote(type, f0, f1, dur, gain, opts = {}) {
    const a = this.a;
    const dly = opts.t || 0;
    const attack = opts.attack ?? 0.05;
    const wet = opts.wet ?? 0.55;
    a.tone(type, f0, f1, dur, gain, { t: dly, dest: a.mus, attack, lp: opts.lp });
    if (a.delay && wet > 0) {
      a.tone(type, f0, f1, dur, gain * wet, { t: dly, dest: a.delay, attack, lp: opts.lp });
    }
  }

  /**
   * Play the exact in-game Chorus speaking sound & high child-choir falling motif (`ui.js:1092` + `audio.js:334,716`):
   *   1) Rapid stream of overlapping multi-voice child speech flutters (`play('talk', { f: 420..640, wave: 'sine', who: 'chorus' })`)
   *      paced across the spoken characters of `lineText` just like dialogue in `ui.js:1086-1092`!
   *   2) High treble children's choir falling 4-voice sine cluster (`[12, 15, 19, 22]` above `rootMidi` = D5..C6, `587–1,046 Hz`)
   *      entering `45ms` apart with delicate detuned child-soprano shimmer (`±9 cents`), zero low bass/baritone voices!
   * @param {number} tNow
   * @param {string} lineText
   * @param {number} rootMidi
   * @param {number} holdSec
   */
  _triggerChildChorusLine(tNow, lineText, rootMidi, holdSec) {
    // 1. In-game Chorus high treble 4-voice falling choir motif (`audio.js:716`: `[12, 15, 19, 22]` -> MIDI 74..86!)
    const steps = [0, -2];
    for (let si = 0; si < steps.length; si++) {
      const cr = rootMidi + steps[si];
      const baseDelay = si * (holdSec * 0.46);
      const noteDur = holdSec * 0.56;
      [12, 15, 19, 22].forEach((interval, i) => {
        const f = mtof(cr + interval);
        const dly = baseDelay + i * 0.045;
        // Primary pure child-treble voice + two slightly out-of-step sibling voices (`-9` and `+11` cents)
        this._musNote('sine', f, f * 0.999, noteDur, 0.092, { t: dly, attack: 0.22, wet: 0.85 });
        this._musNote('sine', f * 0.9948, f * 0.994, noteDur * 0.94, 0.058, { t: dly + 0.024, attack: 0.26, wet: 0.80 });
        this._musNote('sine', f * 1.0064, f * 1.005, noteDur * 0.90, 0.052, { t: dly + 0.042, attack: 0.28, wet: 0.80 });
      });
    }

    // 2. Character-cadenced in-game Chorus dialogue speech (`ui.js:1092`: `f: 420 + ((n * 37) % 5) * 45, who: 'chorus'`)
    //    Spaced across the ~0.95s staggered word reveal (>= 52ms apart so every blip clears `CUES.talk`'s 28ms gate!)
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
    // In `audio.js:336`, `who: 'chorus'` multiplies `f` by `0.93` in cozy and `0.62` in war.
    // Compensate in war mode and lift into bright child-treble pitch (`500..720 Hz` fundamental, harmonics up to `1,080 Hz`)!
    const baseF = 510 + ((n * 37) % 5) * 52;
    const f = Theme.idx === 1 ? baseF * (0.93 / 0.62) : baseF;
    a.play('talk', { f, wave: 'sine', who: 'chorus', vol: 2.2 });
    // Reinforce on `a.mus` + `a.delay` with the exact `[1, 1.26, 1.5, 2.0]` child-voice shimmer so it rings clearly over the score!
    const fActual = f * 0.93 * (0.98 + ((n * 17) % 5) * 0.01);
    for (const [k, dt, g] of [[1, 0, 0.056], [1.26, 0.014, 0.044], [1.5, 0.028, 0.036], [2.0, 0.020, 0.024]]) {
      this._musNote('sine', fActual * k, fActual * k * 0.988, 0.11, g, { t: dt, attack: 0.012, wet: 0.75 });
    }
  }

  /** @param {number} t current vignette time in seconds @param {number} duration total duration */
  update(t, duration) {
    const a = this.a;
    if (!a || !a.ctx || a.ctx.state !== 'running') return;

    if (!this.wasRunning) {
      this.wasRunning = true;
      const now = a.ctx.currentTime;
      a.mus.gain.cancelScheduledValues(now);
      a.mus.gain.setTargetAtTime(a.musicVol * 0.64, now, 0.14);
      if (t > 0.35 && t < duration - 3.2) {
        const bar = Math.floor(Math.floor(t / this.stepDur) / 8) % BARS.length;
        const bf = mtof(BASS[bar]);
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

    const curStep = Math.floor(t / this.stepDur);
    if (this.lastStep < 0) this.lastStep = curStep - 1;
    if (curStep - this.lastStep > 1) this.lastStep = curStep - 1;

    while (this.lastStep < curStep) {
      this.lastStep++;
      this._playStep(this.lastStep, t, duration);
    }

    // Scene II (~12.6s): deep aquatic string swell as the centered anatomical newt enters
    if (!this.swimPlayed && t >= 12.6 && t < 17.5) {
      this.swimPlayed = true;
      this._musNote('sine', mtof(50), mtof(50), 5.2, 0.145, { attack: 1.45, wet: 0.65 });
      this._musNote('triangle', mtof(57), mtof(57), 4.8, 0.095, { t: 0.35, attack: 1.55, lp: 950, wet: 0.65 });
    }

    // Scene III (~24.6s): warm rising sub-bass & liquid shimmer as the sleeping head parts the shoreline water!
    if (!this.emergePlayed && t >= 24.6 && t < 30.0) {
      this.emergePlayed = true;
      this._musNote('sine', mtof(38), mtof(50), 6.2, 0.21, { attack: 1.85, wet: 0.25 });
      this._musNote('sine', mtof(69), mtof(74), 5.0, 0.105, { t: 0.45, attack: 1.45, wet: 0.70 });
      this._musNote('sine', mtof(81), mtof(86), 4.0, 0.068, { t: 0.95, attack: 1.20, wet: 0.75 });
    }

    // Purple Chorus Caption 1 (~31.2s): “We kept your seat warm.” — high child-Chorus voices & falling treble motif!
    if (!this.choir1Played && t >= 31.2 && t < 36.8) {
      this.choir1Played = true;
      this._triggerChildChorusLine(Math.max(t, 31.2), 'We kept your seat warm', 62, 5.2);
    }

    // Purple Chorus Caption 2 (~39.6s): “Every place is set.” — high child-Chorus voices & luminous treble motif!
    if (!this.choir2Played && t >= 39.6 && t < 44.2) {
      this.choir2Played = true;
      this._triggerChildChorusLine(Math.max(t, 39.6), 'Every place is set', 64, 4.6);
      this._musNote('sine', mtof(86), mtof(86), 3.6, 0.082, { t: 0.65, attack: 0.06, wet: 0.85 });
      this._musNote('sine', mtof(93), mtof(93), 3.2, 0.052, { t: 1.02, attack: 0.06, wet: 0.85 });
    }
  }

  /** @param {number} step @param {number} t @param {number} duration */
  _playStep(step, t, duration) {
    const bar = Math.floor(step / 8) % BARS.length;
    const s = step % 8;
    const midi = BARS[bar][s];

    const env = t < 1.8
      ? 0.68 + (t / 1.8) * 0.32
      : t > duration - 5.8
        ? Math.max(0.18, 1 - (t - (duration - 5.8)) / 3.6)
        : 1.0;

    // Crystalline glass-harmonica / celesta arpeggio
    const f = mtof(midi);
    const vel = (s === 0 ? 0.138 : s === 4 ? 0.110 : 0.082) * env;
    this._musNote('sine', f, f, 1.55, vel, { attack: 0.048, wet: 0.70 });
    this._musNote('sine', f * 2, f * 2, 0.62, vel * 0.28, { attack: 0.036, wet: 0.55 });

    // Bowed cello & contrabass swell
    if (s === 0) {
      const bf = mtof(BASS[bar]);
      const inEmergence = t >= 23.6 && t <= 39.2;
      const inNewt = t >= 12.2 && t < 23.6;
      const celloGain = (inEmergence ? 0.28 : inNewt ? 0.25 : 0.21) * env;
      const lpCutoff = inEmergence ? 580 : inNewt ? 490 : 420;
      this._musNote('sawtooth', bf, bf * 1.002, 3.85, celloGain, { attack: 0.68, lp: lpCutoff, wet: 0.28 });
      this._musNote('sine', bf * 0.5, bf * 0.5, 4.00, celloGain * 1.08, { attack: 0.78, wet: 0 });
      this._musNote('triangle', bf * 1.5, bf * 1.5, 3.60, celloGain * 0.42, { attack: 0.82, lp: 780, wet: 0.35 });
      if (inNewt || inEmergence) {
        this.a.tone('sine', 64, 34, 0.38, 0.16 * env, { dest: this.a.mus, attack: 0.022 });
      }
    }

    // Singing solo viola sustain answering on beat 3
    if (t >= 3.6 && t <= 41.2 && s === 4) {
      const vf = mtof(VIOLA[bar]);
      const vGain = (t >= 12.2 ? 0.125 : 0.088) * env;
      this._musNote('triangle', vf, vf * 1.002, 3.30, vGain, { attack: 0.52, lp: 1550, wet: 0.68 });
      this._musNote('sawtooth', vf, vf * 0.999, 3.05, vGain * 0.38, { attack: 0.58, lp: 1180, wet: 0.50 });
      if (t >= 23.6 && t <= 38.5) {
        this._musNote('sine', vf * 1.5, vf * 1.5, 2.75, 0.056 * env, { t: 0.18, attack: 0.62, wet: 0.72 });
      }
    }
  }
}
