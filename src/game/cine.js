// Staging: the fly-in that opens a mission, boss introductions, the slow-motion beat on a finishing blow,
// the victory closer, and choosing the frame that becomes the results postcard.
// One instance per battle (battle.cine). Everything here is presentation: it bends time and the camera, never the rules.
import * as THREE from 'three';
import { Theme, tx } from '../core/theme.js';
import { clamp, lerp, rand } from '../core/util.js';
import { CHORUS_LINES } from '../data/story.js';

// What the name card says under a boss's name.
const TAG = {
  Giraffe: ['Today’s special. Very tall. It holds the dream up.', 'BROADCAST UNIT // SOURCE OF THE LONG TABLE'],
  Overmind: ['“We kept your seat warm.”', 'FORTY-ONE SMALL SIGNATURES // HUNDREDS HELD'],
  elite: ['The Sous Chef. Best sleeper at the table.', 'HELD ACE // LINE 22 // BRING IT DOWN'],
  warden: ['The Stockpot will not leave the stove.', 'WARDEN FRAME // LINE 07 // IT CHOSE TO STAY'],
};
const smooth = (t) => t * t * (3 - 2 * t);
const anyPress = (input) => !!input && (input.pressed.size > 0 || input.mPressed[0] || input.mPressed[2]);
// a boss card is dismissed on purpose (Space, Enter or Escape), not by whatever the trigger finger was already doing
const skipPress = (input) => !!input && (input.pressed.has('Space') || input.pressed.has('Enter') || input.pressed.has('NumpadEnter') || input.pressed.has('Escape'));
const flag = (name, on) => { if (typeof document !== 'undefined') document.body.classList.toggle(name, !!on); };

export class Cine {
  constructor(game) {
    this.g = game; this.app = game.app;
    this.skip = !!game.app.skipCine;           // tests and direct starts: no fly-in, no boss cards
    this.calm = () => !!(game.px.reduce && game.px.reduce.flash);
    this.vhMul = 1;                              // multiplies the resting view height (below 1 = push in)
    this.dim = null;                             // overrides the arena light level while a card is up
    this.fly = null; this.boss = null; this.seenBoss = null; this.fin = null; this.finCd = 2;
    this.kills = []; this.best = 0; this.want = 0; this.postcard = null; this.cap = null; this.wantCap = null;
    this.vicT = 0; this.vicN = 0; this.phase = 0;
    if (!this.skip && !game.app._noFlyin) this._flyStart();
    game.app._noFlyin = false;
  }

  // ---- mission opener: a pass over the level, far end first, ending on the drop point ----
  _flyStart() {
    const g = this.g, w = g.world, pl = g.player, pts = [];
    const ds = (w.districts || []).filter((d) => typeof d.x === 'number').map((d) => ({ x: d.x, z: d.z, name: d, d: Math.hypot(d.x - pl.x, d.z - pl.z) })).sort((a, b) => b.d - a.d);
    if (ds.length) { pts.push(ds[0]); if (ds.length > 2) pts.push(ds[(ds.length / 2) | 0]); }
    else { const h = (w.half || 58) * 0.6; pts.push({ x: -pl.x + (pl.x ? 0 : h), z: -pl.z + (pl.z ? 0 : -h) }); }
    pts.push({ x: pl.x, z: pl.z });
    this.fly = { t: 0, T: 1.5 + pts.length * 1.05, pts, seg: -1 };
    g.cam.set(pts[0].x, 0, pts[0].z);
    const px = g.px; px.zoom = 2.3; px.zoomTo = 2.3; px.zoomHold = this.fly.T - 1.0;
    this.app.ui.nameCard(tx(g.mission.name), tx(g.mission.goal), this.fly.T - 0.4, 'open');
    flag('flyover', true); // no health bars, weapon bar or map over the opening pass (ui/story.css)
  }
  get flying() { return !!this.fly; }

  // ---- called at the top of Battle.update: returns the time step the simulation should use ----
  scale(rawDt, dt, input) {
    const g = this.g;
    this.finCd -= rawDt;
    if (this.fly) {
      const f = this.fly; f.t += rawDt;
      if ((f.t > 0.35 && anyPress(input)) || this.app.skipCine) f.t = f.T;
      for (const s of g.pending) s.t += dt * 0.75; // nobody arrives while the camera is away
      if (f.t >= f.T) { this.fly = null; g.px.zoomHold = 0; this.app.ui.nameCard(null); flag('flyover', false); }
      return dt * 0.25;
    }
    if (this.boss) {
      const b = this.boss; b.t += rawDt;
      if ((b.t > 0.5 && skipPress(input)) || this.app.skipCine) b.t = b.T;
      if (b.t >= b.T) this._bossEnd();
      return dt * 0.05;
    }
    if (this.fin) {
      const f = this.fin; f.t += rawDt;
      if (f.t >= f.T) { this.fin = null; this.vhMul = 1; return dt; }
      const k = f.t / f.T, slow = k < 0.7 ? f.slow : lerp(f.slow, 1, (k - 0.7) / 0.3);
      this.vhMul = 1 - f.push * Math.sin(Math.min(1, k * 1.15) * Math.PI);
      return dt * slow;
    }
    return dt;
  }

  // ---- called once a frame after the game has moved: watches for things worth staging ----
  watch(rawDt) {
    const g = this.g, pl = g.player;
    // a boss walks on
    const boss = g.boss && g.boss.alive ? g.boss : null;
    if (boss && boss !== this.seenBoss && g.state === 'play' && !(g.runners && g.runners.includes(boss)) && boss !== g.convoy && boss.team !== 0 && !boss.dropping) { // (a boss still unfolding from its pod gets its card as the weapons lock)
      this.seenBoss = boss; this.phase = boss.phase || 0;
      if (!this.skip) this._bossStart(boss);
    }
    // a boss changes phase
    if (boss && boss === this.seenBoss && (boss.phase || 0) > this.phase) { this.phase = boss.phase; this.finish(boss.x, boss.z, 0.9, true); this.shot(25, tx(['The special fights back', 'PHASE SHIFT'])); }
    this._chorus(rawDt);
    // the closer
    if (g.state === 'won' && !g.flip) this._victory(rawDt);
  }

  _bossStart(boss) {
    const g = this.g, pl = g.player, ti = Theme.idx;
    // class names do not survive the production build's minifier, so the boss is recognised by its name as well
    const nm = String(Array.isArray(boss.name) ? boss.name.join(' ') : boss.name || '');
    const key = boss.constructor && TAG[boss.constructor.name] ? boss.constructor.name : boss.type && TAG[boss.type] ? boss.type : /giraffe/i.test(nm) ? 'Giraffe' : /chorus|ma[iî]tre/i.test(nm) ? 'Overmind' : null;
    const tag = key ? TAG[key][ti] : '';
    this.boss = { t: 0, T: 2.8, who: boss, ctl: pl.control, x0: g.cam.x, z0: g.cam.z };
    if (g.drops && !boss.mech) { try { g.drops.reveal(boss, 2.2); } catch (e) { /* effects only */ } } // a boss that was here all along powers up in stages under its card (drops.js)
    pl.control = false; pl.vx *= 0.2; pl.vz *= 0.2;
    this.dim = 0.5;
    if (!this.calm()) g.px.fx.flash = Math.max(g.px.fx.flash, 0.35);
    g.px.fx.glitch = Math.max(g.px.fx.glitch, ti ? 0.5 : 0.2);
    g.audio.play('warn3', { vol: 0.7 }); g.audio.play('rumble');
    g.fx.shake(0.5);
    const m = boss.mech;
    if (m) { if (m.pose) m.pose('roar'); if (m.emote) m.emote('roar', 1.6); }
    // The card is a strip along the bottom-left and the view pans across to the boss and back (no zoom), so the card covers
    // neither the boss nor the player. While it is up the objective panel, boss bar and banners stand down, so the name is said once.
    this.app.ui.nameCard(tx(boss.name), tag, 2.3, 'boss inset');
    flag('bosscard', true);
  }
  _bossEnd() {
    const g = this.g, b = this.boss; this.boss = null; this.dim = null;
    flag('bosscard', false);
    if (g.state === 'play' && g.player.alive) g.player.control = b.ctl !== false;
    this.app.ui.nameCard(null);
    this.finCd = Math.max(this.finCd, 2);
  }

  // ---- a finishing beat: time thickens and the camera leans in ----
  finish(x, z, power = 1, force = false) {
    if (this.fly || this.boss || (this.finCd > 0 && !force)) return false;
    this.finCd = 9;
    this.fin = { t: 0, T: 0.55 + power * 0.35, slow: 0.22, push: 0, x, z }; // no camera push on the last kill: the view holds still in a fight
    this.g.audio.play('dash', { vol: 0.25, pitch: 0.5 });
    if (!this.calm()) this.g.px.fx.flash = Math.max(this.g.px.fx.flash, 0.12 * power);
    return true;
  }
  // an enemy has just been defeated
  onKill(e) {
    const g = this.g, now = g.time;
    this.kills.push(now); while (this.kills.length && now - this.kills[0] > 1.3) this.kills.shift();
    if (this.kills.length >= 3) this.shot(this.kills.length * 10, this.kills.length + tx([' served at once', ' CONTACTS IN ONE SALVO']));
    if (g.state !== 'play') return;
    const left = g.enemies.some((o) => o.alive && o !== e && o.def && !o.def.holo) || g.pending.length > 0;
    if (!left && g.stats.kills > 2) { if (this.finish(e.x, e.z, 0.7)) this.shot(18, tx(['Last one out', 'SECTOR CLEAR'])); }
  }
  onBossDeath(boss) {
    this.finCd = 0; this.finish(boss.x, boss.z, 1.3, true);
    this.shot(60, tx(boss.name) + tx([' — served', ' // DOWN']));
  }
  onWin() { this.shot(12, tx(['Order up!', 'OBJECTIVE COMPLETE'])); this.vicT = 0; this.vicN = 0; }

  // ask for the next rendered frame to be kept if it beats what we have
  shot(score, caption) { if (score > this.best && score > this.want) { this.want = score; this.wantCap = caption; } }
  // main.js hands back the picture
  took(url) { if (url) { this.postcard = url; this.best = this.want; this.cap = this.wantCap; } this.want = 0; }

  _victory(dt) {
    const g = this.g, pl = g.player, fx = g.fx, ti = Theme.idx;
    if (this.vicT === 0) {
      this.vhMul = 0.86;
      const m = pl.mech;
      if (pl.alive && m) { if (m.victory) m.victory(); else if (m.emote) m.emote('roar', 1.4); }
      if (ti) g.audio.play('podReady', { vol: 0.6 });
    }
    this.vicT += dt;
    if (this.vicT > 0.35 + this.vicN * 0.3 && this.vicN < 9) {
      this.vicN++;
      const a = rand(6.283), r = rand(4, 11), x = pl.x + Math.cos(a) * r, z = pl.z + Math.sin(a) * r, y = rand(7, 12);
      if (ti) { // flares go up, sirens under them
        const c = this.vicN % 2 ? 0xff3b2a : 0x49ff8a;
        fx.sparks(x, y, z, 10, c, 5); fx.ring(x, z, 0.4, 3.2, 0.5, c, 1.6, y);
        fx.beam(x, 0.3, z, x, y, z, c, 0.08, 0.5, 2);
      } else {
        const c = [0xff8ab0, 0xffd84a, 0x8fd8ff, 0xb6f09a][this.vicN % 4];
        fx._confetti(x, y, z, 12, 5); fx._stars(x, y, z, 6, 1.6); fx.ring(x, z, 0.3, 3.6, 0.55, c, 1.4, y);
        g.audio.play('chime', { vol: 0.25 });
      }
    }
  }

  // ---- camera: called after Battle has eased its own camera, may take it over ----
  camera(rawDt) {
    const g = this.g, cam = g.cam;
    if (this.fly) {
      const f = this.fly, n = f.pts.length - 1, u = clamp(f.t / (f.T - 0.5), 0, 1) * n, i = Math.min(n - 1, Math.floor(u)), k = smooth(u - i);
      const a = f.pts[i], b = f.pts[Math.min(n, i + 1)];
      cam.x = lerp(a.x, b.x, k); cam.z = lerp(a.z, b.z, k);
      if (i !== f.seg) { f.seg = i; const d = f.pts[i].name; if (d && d.name) this.app.ui.cineLabel(Theme.idx ? d.nameWar || d.name : d.name); }
      return;
    }
    const pull = (x, z, k) => { cam.x = lerp(cam.x, x, 1 - Math.exp(-k * rawDt)); cam.z = lerp(cam.z, z, 1 - Math.exp(-k * rawDt)); };
    if (this.boss) { // across to the boss and home again before control returns. Set outright: Battle's own follow camera would otherwise hold it half way
      const b = this.boss, w = b.who, pl = g.player, out = clamp(b.t / 0.7, 0, 1), home = clamp((b.T - b.t) / 0.6, 0, 1), k = 0.96 * smooth(Math.min(out, home));
      cam.x = lerp(pl.x, w.x, k); cam.z = lerp(pl.z, w.z, k);
    }
    else if (this.fin) { const f = this.fin, pl = g.player; pull(lerp(pl.x, f.x, 0.4), lerp(pl.z, f.z, 0.4), 6); }
  }

  // ---- the Chorus talks during a fight: kind early, asking in the middle missions, pleading at the end ----
  _chorus(rawDt) {
    const g = this.g; if (g.state !== 'play' || this.boss || this.fly || g.bare) return;
    if (this.chT === undefined) { this.chT = rand(26, 40); this.chN = 0; }
    this.chT -= rawDt; if (this.chT > 0) return;
    this.chT = rand(48, 72); // rate-limited: at most about once a minute
    const n = parseInt(String(g.mission && g.mission.id || 'm1').slice(1), 10) || 1, band = CHORUS_LINES[n >= 9 ? 2 : n >= 5 ? 1 : 0];
    const line = band[Math.min(band.length - 1, this.chN++)]; if (this.chN >= band.length) this.chN = band.length - 2; // climbs through the set, then alternates the last two
    try { g.banner(line, 'chorus', 3.2); g.audio.play('talk', { f: 420, wave: 'sine', vol: 0.5 }); } catch (e) { /* presentation only */ }
  }

  dispose() { this.app.ui.nameCard(null); this.vhMul = 1; flag('flyover', false); flag('bosscard', false); }
}
