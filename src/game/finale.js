// @ts-check
// A mission's finale (boss-fights; data/finales.js): on the five missions without a boss, completing the objective does not
// end the mission at once. The win waits; the finale is announced (banner, Tabs / T.A.B.S., the objective panel's FINAL
// stage), the mission's mini-boss leaves its post and drops in near the player in the carrier it waits in (drops.js berth),
// with an elite-led squad on the bigger missions arriving the usual way (battle.spawnGroup: the entry registry picks how,
// the frame pool has them ready); when they are all down, the mission ends with its own last word.
// Nothing is built here: the mini-boss is the one already standing at its post; the squad's frames are asked for at the start.
import { FINALES } from '../data/finales.js';
import { Theme } from '../core/theme.js';
import { report } from '../core/report.js';
import { impact } from './drops.js';
import { miniWake, miniLine } from './miniboss.js';

const tx = (p) => (Array.isArray(p) ? p[Theme.idx ? 1 : 0] : p);
// the mini-boss's carrier coming down: the ground is marked `mark` s, then it falls from `h` m over `fall` s and thumps (ent-ways2: no teleports)
const FALL = { mark: 0.8, h: 10, fall: 0.5 };
const hyp = Math.hypot;

export class Finale {
  constructor(g) {
    this.g = g; this.F = FINALES[g.mission && g.mission.id] || null;
    this.state = this.F ? 'wait' : 'off'; this.t = 0; this.mini = null; this.sq = null; this.asked = false; this.stats = { started: 0, ended: 0, T: 0, mini: false, squad: 0 };
  }
  // battle.js: true while the finale holds the win back
  holds() { return this.state === 'call' || this.state === 'fight' || this.state === 'outro'; }
  tick(dt) {
    const g = this.g, F = this.F, O = g.obj; if (!F || this.state === 'off' || this.state === 'done') return;
    if (!this.asked && g.frames && g.frames.want) { this.asked = true; for (const [t, n] of [...F.squad, ...F.fallback]) { try { g.frames.want(t, n); } catch (err) { report('finale:want', err); } } } // well ahead: made behind play, a slice at a time
    if (this.state === 'wait') { if (O.done && g.state === 'play' && g.player.alive) this._start(); return; }
    this.t += dt; this.sinceT = (this.sinceT || 0) + dt;
    if (!this.told && this.sinceT >= 3.3 && (this.state === 'call' || this.state === 'fight')) { this.told = true; g.banner(F.tabs, 'info', 4.2, 'obj:finale-tabs'); } // the second voice, after the first banner has been read
    if (this.state === 'call') { this._panel(); if (this.t >= F.call) this._bring(); return; }
    if (this.state === 'call' || this.state === 'fight') { g.tabsT = Math.max(g.tabsT ?? 0, 6); g.tabsDue = null; } // Tabs' small talk keeps quiet through the finale (battle.js); the finale's own lines carry it
    if (this.state === 'fight') { if (this.drop && !this.drop.landed) this._drop(dt); this._panel(); if (!this.drop || this.drop.landed) { if (this._over()) this._end(); } return; }
    if (this.state === 'outro' && this.t >= 1.6) this.state = 'done';
  }
  _start() {
    const g = this.g, F = this.F;
    this.state = 'call'; this.t = 0; this.stats.started = g.time;
    g.banner(F.banner, 'warn', 3.2, 'obj:finale'); g.audio.play('warn3', { vol: 0.8 }); // (an objective line: ahead of the queue; guide-fix)
    g.bossInten = 'surge'; // the music climbs for the last fight (core/music.js reads it)
    g.proj.clearTeam && g.proj.clearTeam(1); // nothing from before the finale is still in the air when it starts
  }
  _spot() {
    const g = this.g, pl = g.player, W = g.world;
    // (close enough that it wakes at once: tactics.js wakes a mini-boss within 0.6 of its reach even without a line of sight)
    for (let r = 9; r <= 15; r += 2) { const q = W.freePoint ? W.freePoint(pl.x, pl.z, r, r + 2) : null; if (q && (!W.inside || W.inside(q.x, q.z)) && (!W.reachable || W.reachable(pl.x, pl.z, q.x, q.z))) return q; }
    return { x: pl.x + 12, z: pl.z };
  }
  _bring() {
    const g = this.g, F = this.F, T = g.tactics, id = g.mission.id;
    this.state = 'fight'; this.t = 0;
    const e = T && T.minis ? T.minis.find((m) => m.alive && m.mini && m.mini.id === id) : null;
    const p = this._spot();
    if (e) {
      this.mini = e; this.stats.mini = true;
      if (F.hpK) { if (F.hpK > 1) e.maxHp = Math.round(e.maxHp * F.hpK); e.hp = Math.round(e.maxHp * Math.min(1, F.hpK)); } // arrives at its configured share of hull (and scales maxHp if > 1)
      if (e.mini.state !== 'fight') { // it leaves its post: the landing is marked first, then its carrier comes down there (_drop), and it unfolds as you are in reach (tactics.js wakes it)
        const it = g.drops && g.drops.items ? g.drops.items.find((q) => q.kind === 'berth' && q.who === e && !q.unfold) : null;
        this.drop = { e, it, p, gy: g.structs ? g.structs.heightAt(p.x, p.z, 0) : 0, t: 0, landed: false };
        e.mini.post = { x: p.x, z: p.z }; e.mini.awayT = 0;
        try { g.fx.telegraph(p.x, p.z, 3.4, FALL.mark); } catch (err) { report('finale:mark', err); }
        if (g.director && g.director.pings) g.director.pings.push({ x: p.x, z: p.z, t: 0, T: 6, big: true });
      }
    }
    const list = e ? F.squad : F.fallback;
    if (list.length) {
      this.sq = T && T.plan ? T.plan(F.tpl) : null; this.stats.squad = list.reduce((s, q) => s + q[1], 0);
      const a = Math.atan2(p.x - g.player.x, p.z - g.player.z), q = { x: p.x + Math.sin(a) * 4, z: p.z + Math.cos(a) * 4 };
      try { g.spawnGroup(list, { near: { x: q.x, z: q.z, radius: 4 }, delay: 0.8, ...(this.sq ? { squad: this.sq } : {}) }); } catch (err) { report('finale:squad', err); }
    }
  }
  // the carrier with the mini-boss in it: wait out the mark, fall, thump; then it is where it will wake
  _drop(dt) {
    const g = this.g, D = this.drop; if (!D) return;
    const e = D.e, p = D.p; D.t += dt;
    const root = e.mech ? e.mech.root : null;
    if (D.t < FALL.mark) return;
    if (!D.moved) { D.moved = true; if (D.it) { D.it.x = p.x; D.it.z = p.z; D.it.gy = D.gy; } if (root) root.visible = false; } // (packed inside the carrier while it falls; it is moved on touchdown, so it cannot wake in mid-air)
    const k = Math.min(1, (D.t - FALL.mark) / FALL.fall), y = D.gy + FALL.h * (1 - k * k);
    if (D.it && D.it.shell) D.it.shell.setPos(p.x, y, p.z);
    if (k >= 1) {
      D.landed = true; e.x = p.x; e.z = p.z; e.gy = D.gy; e.vx = e.vz = 0; if (root) root.visible = true;
      if (e.mech && e.mech.place) { try { e.mech.place(e.x, e.z, e.heading || 0); } catch (err) { /* placed on its next update */ } }
      try { impact(g, p.x, p.z, 2.4, {}); } catch (err) { report('finale:impact', err); }
      try { this._wake(e); } catch (err) { report('finale:wake', err); }
    }
  }
  // it joins the fight as it lands, as tactics.js wakes one (its reach is cut while a courier or the convoy holds the boss bar, so it is not left to that)
  _wake(e) {
    const g = this.g, S = e.mini; if (!e.alive || S.state === 'fight') return;
    if (g.director && g.director.makeRoom) g.director.makeRoom(1);
    S.state = 'fight'; S.awayT = 0; e.untargetable = false; e.state = 'fight'; if (!g.enemies.includes(e)) g.enemies.push(e); g.miniBoss = e;
    if (!S.seen && g.drops) { try { g.drops.unberth(e); } catch (err) { report('finale:unberth', err); } }
    miniWake(e, !S.seen);
    if (!S.seen) { S.seen = true; try { g.app.ui.nameCard(tx(e.name), tx(miniLine(e)), 1.7, 'boss inset'); } catch (err) { /* no card */ } }
    if (g.refreshTargets) g.refreshTargets();
  }
  // everyone the finale brought is down (the squad counts once its members have arrived and fallen)
  _over() {
    const g = this.g;
    if (this.mini && this.mini.alive) return false;
    if (this.mini && !this.stats.miniT) this.stats.miniT = Math.round(g.time - this.stats.started); // (for the test player's report: when the mini-boss fell)
    if (this.mini) return true; // its crew loses heart when it falls (the win clears them): a straggler off at the edge must not keep the last fight going for another minute
    if (this.sq && this.sq.members && !this.stats.sqN) this.stats.sqN = this.sq.members.length;
    if (this.sq) {
      if (this.sq.members && this.sq.members.some((m) => m.alive)) return false;
      if (this.t < 6) return false; // still on the way in
      for (const s of g.pending) if (s.opts && s.opts.squad === this.sq) return false;
      if (g.director && g.director.queue) for (const q of g.director.queue) if (q.opts && q.opts.squad === this.sq) return false;
    }
    return true;
  }
  _left() { // share of the finale's hull still standing, for the panel's bar
    let h = 0, H = 0; const add = (m) => { if (!m) return; H += m.maxHp || 0; if (m.alive) h += Math.max(0, m.hp || 0); };
    add(this.mini); if (this.sq && this.sq.members) for (const m of this.sq.members) add(m);
    return H > 0 ? h / H : 1;
  }
  _panel() {
    const O = this.g.obj, F = this.F;
    O.text = tx(F.goal); O.sub = tx(['Last course of the day', 'FINAL STAGE']); O.timer = null;
    O.progress = this.state === 'fight' ? 1 - this._left() : 0; O.final = true;
  }
  _end() {
    const g = this.g, F = this.F;
    this.state = 'outro'; this.t = 0; this.stats.ended = g.time; this.stats.T = Math.round(g.time - this.stats.started);
    g.banner(F.done, 'good', 2.4, 'win'); g.audio.play('win', { vol: 0.5 }); // the mission's win line: battle._win adds no second one after a finale (guide-fix)
    g.bossInten = null;
    const O = g.obj; O.text = tx(F.done); O.sub = ''; O.progress = 1;
  }
}
