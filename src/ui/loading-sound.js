// @ts-check
// The loading screen's sound bed (ui/loading.js): the market's kitchen murmur with the odd clink of a plate, or the war
// layer's drop-shaft hum with radio chatter and channel telemetry. Scheduled on the audio thread so main-thread geometry
// steps never stall it, plus optional soft milestone chimes (`chime(step, ready)`) routed through the SFX bus.

// Seconds of clinks and beeps scheduled per chunk (topped up only if loading lasts longer than 12 s).
const CHUNK = 14;

/** @param {any} audio the game's AudioSys @param {boolean} war @returns {{ stop: (secs?: number) => void, chime: (idx: number, ready?: boolean) => void } | null} */
export function startBed(audio, war) {
  const ctx = audio && audio.ctx, bus = audio && audio.mus, fxBus = (audio && audio.sfx) || bus, noise = audio && audio.noiseBuf;
  if (!ctx || !bus || !noise || ctx.state === 'closed') return null;
  /** @type {AudioScheduledSourceNode[]} */
  const srcs = [];
  const t0 = ctx.currentTime, out = ctx.createGain();
  out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(1, t0 + 0.85); out.connect(bus);
  /** a looping noise band, its loudness swelling at `rate` */
  const band = (type, f, q, lvl, rate, depth) => {
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = lvl;
    if (rate) { const l = ctx.createOscillator(); l.frequency.value = rate; const lg = ctx.createGain(); lg.gain.value = lvl * depth; l.connect(lg); lg.connect(g.gain); l.start(); srcs.push(l); }
    s.connect(fl); fl.connect(g); g.connect(out); s.start(0, Math.random() * 1.5); srcs.push(s);
    return g;
  };
  const tone = (type, f, lvl, lp) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; const g = ctx.createGain(); g.gain.value = lvl; o.connect(fl); fl.connect(g); g.connect(out); o.start(); srcs.push(o); };
  /** a short ping at time t (seconds from t0) */
  const ping = (t, f, lvl, dur, type = 'sine', dest = out) => { const o = ctx.createOscillator(); o.type = /** @type {OscillatorType} */ (type); o.frequency.value = f; const g = ctx.createGain(); const at = t0 + t; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(lvl, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(g); g.connect(dest); o.start(at); o.stop(at + dur + 0.05); srcs.push(o); };
  let schedTo = 0;
  const schedulePings = (from, to) => {
    if (!war) {
      for (let t = from + 0.6 + Math.random(); t < to; t += 0.9 + Math.random() * 2.4) {
        const f = 1900 + Math.random() * 1500;
        ping(t, f, 0.032, 0.35);
        ping(t + 0.05, f * 1.51, 0.014, 0.25);
      }
    } else {
      for (let t = from + 1.2 + Math.random() * 2; t < to; t += 3 + Math.random() * 4) {
        ping(t, 1180, 0.018, 0.09, 'square');
        ping(t + 0.12, 880, 0.018, 0.12, 'square');
      }
    }
    schedTo = to;
  };
  if (!war) {
    // people talking in the next room, a pan sizzling, a warm hum from the ovens
    band('bandpass', 430, 2, 0.05, 2.1, 0.6); band('bandpass', 780, 2.2, 0.04, 2.9, 0.6); band('bandpass', 1300, 2.4, 0.018, 4.1, 0.5);
    band('highpass', 5200, 0.7, 0.008, 0.21, 0.7);
    tone('sine', 110, 0.03, 600); tone('triangle', 165, 0.012, 700);
  } else {
    // drop shaft & hangar machinery: two slow-beating saws, mains hum, air rush
    tone('sawtooth', 55, 0.05, 180); tone('sawtooth', 55.4, 0.05, 180); tone('sine', 120, 0.025, 300);
    band('lowpass', 260, 0.6, 0.12, 0.08, 0.4);
    // radio: narrow-band hiss cut into syllables by a fast square, swelling in and out
    const rg = band('bandpass', 1700, 3.2, 0.0, 0, 0);
    const syl = ctx.createOscillator(); syl.type = 'square'; syl.frequency.value = 5.3; const sg = ctx.createGain(); sg.gain.value = 0.012; syl.connect(sg); sg.connect(rg.gain); syl.start(); srcs.push(syl);
    const sw = ctx.createOscillator(); sw.frequency.value = 0.13; const swg = ctx.createGain(); swg.gain.value = 0.012; sw.connect(swg); swg.connect(rg.gain); sw.start(); srcs.push(sw);
  }
  schedulePings(0, CHUNK);
  let done = false, lastAt = 0;
  const topUp = setInterval(() => {
    if (done || ctx.state === 'closed') { clearInterval(topUp); return; }
    const elap = ctx.currentTime - t0;
    if (elap + 4 >= schedTo) schedulePings(schedTo, schedTo + CHUNK);
  }, 4000);
  return {
    chime(idx, ready = false) {
      if (done || !fxBus || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (!ready && now - lastAt < 0.12) return;
      lastAt = now;
      const dt = Math.max(0.005, now - t0);
      try {
        if (ready) {
          if (!war) {
            // Warm silver service-bell ding at the pass
            ping(dt, 1318.5, 0.055, 0.55, 'sine', fxBus);
            ping(dt, 2637, 0.024, 0.38, 'triangle', fxBus);
            ping(dt + 0.015, 3951, 0.01, 0.22, 'sine', fxBus);
          } else {
            // Hydraulic pod clamp latch + clear two-tone
            ping(dt, 118, 0.065, 0.16, 'triangle', fxBus);
            ping(dt + 0.04, 880, 0.032, 0.11, 'square', fxBus);
            ping(dt + 0.13, 1174.7, 0.038, 0.24, 'triangle', fxBus);
          }
        } else {
          const scale = !war ? [523.3, 587.3, 659.3, 784.0] : [440, 523.3, 587.3, 698.5];
          const f = scale[Math.max(0, Math.min(scale.length - 1, idx))];
          ping(dt, f, !war ? 0.022 : 0.018, !war ? 0.16 : 0.09, !war ? 'triangle' : 'sine', fxBus);
        }
      } catch (e) { /* audio context busy */ }
    },
    stop(secs = 1.4) {
      if (done) return; done = true;
      clearInterval(topUp);
      const t = ctx.currentTime;
      try { out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + secs); } catch (e) { /* the context went away */ }
      setTimeout(() => { for (const s of srcs) { try { s.stop(); } catch (e) { /* already stopped */ } } try { out.disconnect(); } catch (e) { /* gone */ } }, secs * 1000 + 200);
    },
  };
}
