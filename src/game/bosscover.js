// @ts-check
// While a boss fight is on (bosskit.js bossFight), no ordinary hostile fires an unmarked shot. Whatever is still up when the
// boss starts falls back toward the boss's flanks (tactics.js reads e.yieldPt), and a shot it would fire becomes a marked
// lane instead (moves.js mvKit.sched: a short wind-up the player can step out of), at most one every COVER.every seconds;
// the rest of its fire is held. Enemy.shoot asks quiet(e, ang, o) first (seam, enemies.js). Owned by tactics (tactics.cover).
import { bossFight } from './bosskit.js';
import { mvKit } from './moves.js';

// knobs. wind: the marked shot's count-down (never under 0.7: the rule for anything that hurts); dmgK: its damage against the
// bullet it replaces (one marked shot stands in for a held burst); flankR: how far to the side of the boss the leftovers go.
export const COVER = { scanT: 0.5, every: 2.6, wind: 0.8, len: 30, wid: 1.4, dmgK: 1.6, flankR: 13, back: 4 };

export class BossCover {
  /** @param {any} g the battle */
  constructor(g) { this.g = g; this.on = false; this.t = 0; this.stats = { marked: 0, held: 0, yielded: 0 }; }
  _boss() { const G = this.g.bk; if (!G) return null; for (const K of G.list) if (K.main && K.b && K.b.alive) return K.b; return null; }
  /** @param {number} dt */
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = COVER.scanT;
    const g = this.g, was = this.on; this.on = bossFight(g);
    if (!this.on) { if (was) for (const e of g.enemies) e.yieldPt = null; return; }
    const B = this._boss(), pl = g.player; if (!B || !pl) return;
    const dx = pl.x - B.x, dz = pl.z - B.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; // boss -> player
    for (const e of g.enemies) {
      if (!e.alive || e.isBoss || e === B || e.soft || (e.def && (e.def.mini || e.def.vehicle))) continue; // (the boss's own called helpers are part of its fight)
      if (!e.yieldPt) { e.yieldPt = { x: 0, z: 0 }; this.stats.yielded++; }
      const side = (e.x - B.x) * uz - (e.z - B.z) * ux >= 0 ? 1 : -1; // the flank it is already on
      e.yieldPt.x = B.x + uz * side * COVER.flankR - ux * COVER.back; e.yieldPt.z = B.z - ux * side * COVER.flankR - uz * COVER.back;
    }
  }
  /** true: do not fire this bullet (a marked shot is laid in its place now and then). @param {any} e @param {number} ang @param {any} o */
  quiet(e, ang, o) {
    if (!this.on || !e || e.isBoss || e.team === 0) return false;
    const g = this.g, now = g.time;
    if (now >= (e._covT || 0)) {
      e._covT = now + COVER.every; this.stats.marked++;
      try { mvKit.sched(g, { shape: 'l', x: e.x, z: e.z, a: ang, len: COVER.len, wid: COVER.wid, t: COVER.wind, dmg: ((o && o.dmg) || 11) * COVER.dmgK * (e.dmgMul || 1), push: 4, src: e, kind: 'rush', sound: 'eshot' }); } catch (err) { /* no marked shot this time: still no silent one */ }
      e.tellT = Math.max(e.tellT || 0, COVER.wind);
    } else this.stats.held++;
    return true;
  }
}
