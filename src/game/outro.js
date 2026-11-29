// @ts-check
// The end of a won mission, staged as one sequence (battle.js _win hands over to it; battle.outro).
//   1. the beat:   time thickens for a moment, the banner says it, the music settles, hostiles are already down
//   2. the coins:  everything left on the field flies to the frame in a staggered, arcing stream (far ones batched last),
//                  the HUD total ticks up with the coin chime climbing; dishes give up their coins, power-ups bow out
//   3. the frame:  the victory pose and the allowed victory push-in (cine.js _victory waits for `posed`), the wingmate alongside
//   4. the pick-up: the crate is laid, the frame packs, the lid shuts, a beat, the burn, the climb (drops.js extract)
//   5. a dip to the layer's colour and the results screen, whose tips line is the HUD total just collected
// Any key, click or pad button after the first second skips it: every coin is paid at once and the results come up.
// Mission 5's first market win (the reality break) does not come through here at all, and with app.skipCine (tests,
// direct starts) only the bookkeeping runs: coins paid at once, the old 3.7 s close.
// Nothing here builds anything: coins are the existing instanced pickups, the crate is the player's own pooled shell.
import { report } from '../core/report.js';
import { tx } from '../core/theme.js';
import { clamp } from '../core/util.js';

// Every number of the sequence, in real seconds from the win.
export const OUTRO = {
  slow: 0.7, slowK: 0.4,       // the beat of victory: this long at this speed
  stop: 0.08,                  // a hitstop on the win itself (scaled by TUNE.hitstop in battle.hitstop)
  vacAt: 0.6,                  // the coin stream starts
  vacWin: 1.4,                 // launches are spread over at most this long, nearest first
  vacPer: 0.05,                // ... or this much per coin when there are only a few
  far: 30,                     // coins farther than this are batched together at the end of the window
  fly: [0.4, 0.85],            // each coin's flight time, by distance
  arc: [1.6, 6],               // how high its arc goes, by distance
  late: 0.15,                  // a coin dropped after the stream started leaves this long after it lands
  poseMin: 1.6, poseGap: 0.35, // the pose: when the last coin is in (plus the gap), never before poseMin
  crateGap: 1.25,              // pose to the crate coming down
  setPieceCrate: 10.4,         // war layer, a felled boss left on screen: the crate waits for what comes out of it
  lidPause: 0.45,              // the lid shut, a beat before the burn (drops.js reads it from the item)
  rise: 1.35,                  // the climb watched before the dip
  lift: 0.2, liftMax: 2.2,     // the camera rises a little with the crate (a crane, not a zoom): share of its height, at most
  trail: 12,                   // sparkles a frame, shared among the coins in flight
  fade: 0.45,                  // the dip to colour before the results
  skipAfter: 1.0,              // the skip is armed after this
  cap: 11, capSet: 17,         // the sequence ends by then whatever happens
};

const anyPress = (input) => !!input && (input.pressed.size > 0 || input.mPressed[0] || input.mPressed[2] || input.padPressed);

export class Outro {
  constructor(g) {
    this.g = g; this.on = false; this.quick = false; this.t = 0;
    this.posed = false; this.home = false; this.wingGo = false; this.ending = false; this.skipped = false;
    this.coinsDone = -1; this.poseT = -1; this.burnT = -1; this.crateT = -1; this.paid = 0; this.lift = 0;
    this.setPiece = false; this.assigned = false; this.closed = false; this.inAir = 0;
    /** @type {any} */ this.out = null; // drops.js's lift-off item, once it exists
    /** @type {{ beat: string, t: number }[]} */ this.log = [];
  }
  _beat(name) { this.log.push({ beat: name, t: +this.t.toFixed(2) }); }

  // battle._win, after the state is 'won' and its endT is set; not on the reality-break win
  start() {
    const g = this.g, pl = g.player;
    this.on = true; this.t = 0; this.quick = !!(g.app && g.app.skipCine);
    this.setPiece = !!(g.remains && g.remains.setPiece);
    pl.control = false;
    this._beat('win');
    { const H = g.app && g.app.ui && g.app.ui.hudx; if (H && H.clearBanners) H.clearBanners(); } // the win's own banner (battle._win) goes up next, not behind a queue of warnings
    this._clearField();
    if (g.zones) for (const z of g.zones.list) if (z.team !== 0) z.t = Math.min(z.t, 0.4); // hostile and shared hazard patches go out (the strikes still in the air land only in play: moves.js)
    if (this.quick) { this.payAll(); return; } // tests and direct starts: the coins are paid, the close is as it was
    g.hitstop(OUTRO.stop);
    g.endT = this.setPiece ? OUTRO.capSet : OUTRO.cap;
  }

  // dishes give up their coins to the stream; power-ups bow out (zones.js reads o.fade): a repair or a boost after the win
  // would mend nothing, and its banner and roar would talk over the closing beat
  _clearField() {
    const g = this.g, Z = g.zones; if (!Z) return;
    for (const d of Z.dishes) if (!d.eaten && !d.keep) { d.eaten = d.t; if (d.value > 0) { const v = d.value; d.value = 0; this._coins(d.x, d.z, v); } }
    for (const o of Z.orbs) if (o.fade === undefined) o.fade = 0.5;
  }
  // coins onto the field; whatever does not fit the pickup pool is paid straight away, so nothing is lost
  _coins(x, z, v) {
    const P = this.g.pickups, n0 = P.list.length;
    if (!this.quick) P.drop(x, z, v);
    let got = 0; for (let i = n0; i < P.list.length; i++) got += P.list[i].v;
    const left = Math.round(v) - got; if (left > 0) { this.g.collectScrap(left); this.paid += left; }
  }
  // every coin still out, paid in one go (the skip, the quick close, and a last sweep before the results)
  payAll() {
    const g = this.g, L = g.pickups.list; let v = 0;
    for (const c of L) v += c.v;
    L.length = 0; g.pickups.mesh.count = 0;
    if (v > 0) { g.collectScrap(v); this.paid += v; }
  }

  // the slow beat at the start (battle.update)
  scale(dt) { return this.on && !this.quick && this.t < OUTRO.slow ? dt * OUTRO.slowK : dt; }
  keepWing() { return this.on && !this.quick && !this.wingGo; }

  update(rawDt, input) {
    if (!this.on) return;
    const g = this.g, pl = g.player;
    if (this.quick) { if (!this.closed && g.endT - rawDt <= 0) { this.closed = true; this.payAll(); } return; } // the quick close: a last sweep before the results
    this.t += rawDt;
    const t = this.t;
    if (!this.home) { const k = Math.max(0, 1 - rawDt * 6); pl.vx = (pl.vx || 0) * k; pl.vz = (pl.vz || 0) * k; } // coasting to a stop while the coins come in
    // the skip: everything paid, straight to the dip
    if (!this.skipped && !this.ending && t > OUTRO.skipAfter && anyPress(input)) {
      this.skipped = true; this._beat('skip'); this.payAll(); this._clearField(); this._end(0.3);
    }
    if (!this.skipped) { this._clearField(); this._stream(rawDt); } // (a dish set down after the win gives up its coins too)
    if (this.coinsDone < 0 && t > OUTRO.vacAt && g.pickups.list.length === 0) {
      this.coinsDone = t; this._beat('coins');
      if (!this.skipped) { const n = Math.round(g.stats.scrap); g.banner([`Tips counted: ${n}`, `SALVAGE TALLY: ${n}`], 'good', 1.8); }
    }
    // the frame's moment
    const poseAt = this.setPiece ? OUTRO.setPieceCrate - OUTRO.crateGap : Math.max(OUTRO.poseMin, (this.coinsDone < 0 ? 1e9 : this.coinsDone) + OUTRO.poseGap);
    if (!this.posed && (t >= poseAt || (!this.setPiece && t > OUTRO.vacAt + OUTRO.vacWin + OUTRO.fly[1] + 0.6))) { // (coins still dropping in late do not hold the pose up)
      this.posed = true; this.home = true; this.poseT = t; this._beat('pose');
      const w = g.allies && g.allies.wing; if (w && w.mech && w.mech.victory) { try { w.mech.victory(2); } catch (e) { report('outro:wing', e); } }
    }
    // the pick-up
    if (this.posed && this.crateT < 0 && t >= (this.setPiece ? OUTRO.setPieceCrate : this.poseT + OUTRO.crateGap)) {
      this.crateT = t; this._beat('crate');
      if (g.drops && pl.alive) g.drops.extract(0, OUTRO.lidPause);
    }
    if (this.crateT >= 0 && !this.ending) {
      const it = this.out || (this.out = g.drops ? g.drops.items.find((q) => q.kind === 'out') || null : null);
      if (it && it.shell && it.shell.state === 'shut' && !this.wingGo) { this.wingGo = true; this._beat('lid'); }
      if (it && it.go && this.burnT < 0) { this.burnT = t; this._beat('burn'); }
      if (this.burnT >= 0) this.lift += (Math.min(OUTRO.liftMax, (pl.y || 0) * OUTRO.lift) - this.lift) * Math.min(1, rawDt * 4);
      if ((this.burnT >= 0 && t - this.burnT >= OUTRO.rise) || (!it && t - this.crateT > 2.5) || t - this.crateT > 6) this._end(OUTRO.fade);
    }
    // the last frame before the results: sweep anything still out, lift the dip once the results are drawn under it
    if (g.endT - rawDt <= 0 && !this.closed) {
      this.closed = true; this.payAll(); this._beat('results');
      if (!this.ending) this._fade(true);
      setTimeout(() => this._fade(false), 90);
    }
  }
  _end(T) { const g = this.g; this.ending = true; this.wingGo = true; g.endT = Math.min(g.endT, T); this._fade(true); this._beat('fade'); }
  _fade(on) {
    const ui = this.g.app && this.g.app.ui; if (!ui || !ui.fadeEl) return;
    if (ui.battleVeil) { ui.battleVeil('win', on); return; }
    const el = ui.fadeEl;
    if (on) { el.innerHTML = ''; el.classList.add('on'); } else el.classList.remove('on');
  }

  // the stream: launches handed out nearest first over a capped window, each coin on an arc to wherever the frame is
  _stream(rawDt) {
    const g = this.g, pl = g.player, L = g.pickups.list, t = this.t;
    if (!this.assigned && t >= OUTRO.vacAt) {
      this.assigned = true;
      const S = L.map((c) => ({ c, d: Math.hypot(c.x - pl.x, c.z - pl.z) })).sort((a, b) => a.d - b.d); // once, at the start of the stream
      const near = S.filter((s) => s.d <= OUTRO.far), n = near.length, W = Math.min(OUTRO.vacWin, n * OUTRO.vacPer);
      near.forEach((s, i) => this._launch(s.c, t + (n > 1 ? (W * i) / (n - 1) : 0)));
      for (const s of S) if (s.d > OUTRO.far) this._launch(s.c, t + W * 0.85 + Math.random() * 0.15);
    }
    if (!this.assigned) return;
    const tx_ = pl.x, ty = 1.3 + (pl.gy || 0) + (pl.y || 0), tz = pl.z;
    let v = 0, lx = 0, lz = 0;
    const sp = OUTRO.trail / Math.max(1, this.inAir || 1), fx = g.fx, col = g.horror ? 0x9fffc8 : 0xffd84a; this.inAir = 0;
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i];
      if (!c.vac) { this._launch(c, t + OUTRO.late + Math.max(0, 0.5 - c.age)); continue; } // dropped after the stream began
      const q = c.vac;
      if (t < q.t0) continue;
      this.inAir++;
      if (Math.random() < sp && fx.glow) fx.glow.spawn(c.x, c.y, c.z, 0, 0.6, 0, 0.35, 0.12, 0.02, 0xffffff, col, 0, 0, 0, 2); // a sparkle left behind on the arc
      if (!q.on) { q.on = true; q.x0 = c.x; q.y0 = c.y; q.z0 = c.z; const d = Math.hypot(tx_ - c.x, tz - c.z); q.T = clamp(0.4 + d * 0.012, OUTRO.fly[0], OUTRO.fly[1]); q.h = clamp(1.2 + d * 0.11, OUTRO.arc[0], OUTRO.arc[1]); }
      const k = Math.min(1, (t - q.t0) / q.T), e = k * k;
      c.x = q.x0 + (tx_ - q.x0) * e; c.z = q.z0 + (tz - q.z0) * e; c.y = q.y0 + (ty - q.y0) * e + q.h * 4 * k * (1 - k);
      if (k >= 1) { v += c.v; lx = c.x; lz = c.z; L[i] = L[L.length - 1]; L.pop(); }
    }
    if (v > 0) { g.collectScrap(v, lx, lz); this.paid += v; } // one chime and one HUD tick a frame however many land in it (the chime climbs as they keep coming: audio.js coinChain)
  }
  _launch(c, t0) { c.vac = { t0, T: 0.6, h: 2, x0: 0, y0: 0, z0: 0, on: false }; }

  dispose() { if (this.on && !this.closed) this._fade(false); this.on = false; }
}
