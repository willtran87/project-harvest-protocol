// @ts-check
// Arrival protection. A hostile that is still coming in (unfolding from its pod, stepping out of a door, a lift or a vehicle,
// sliding down a line, powering up at its post) cannot be hurt, stunned or knocked, and cannot attack, until it is able to
// fight back. Shots glance off: in the market a soft "not ready yet" sheen (a cloche over the dish), in the war layer a
// deployment field. The window is capped (ARRIVE.cap) so nothing stays untouchable, and it ends early once a walking arrival
// stands within reach of its target with a clear line (ARRIVE.min after it shows at the earliest).
// The arrival itself is flagged by e.unfoldMul > 0, set by whoever stages the entrance (drops.js, entries.js, entries-kit.js)
// and cleared when it is done; enemies.js calls arriveTick() each frame and asks guarded() when hit. Bosses keep their own
// rule (an unfolding boss still takes its unfold factor: bosskit.js / enemies.js).
// The counterplay for arrivals is in the air: a craft or pod can be shot down before it unloads (entries-sky.js).
import { Theme } from '../core/theme.js';

export const ARRIVE = {
  cap: 3.0,     // seconds after it shows that the protection lapses whatever it is doing
  min: 0.8,     // a walking arrival is protected at least this long, even if it steps out right in front of the player
  pulse: 0.35,  // seconds between the cloche / field rings while it is protected
  say: 1.6,     // seconds between "not ready yet" lines from one hostile
  clink: 0.09,  // seconds between glance sounds (all hostiles together)
};
const BAND = [0xfff0c8, 0x7fd8ff]; // market cloche sheen, war deployment field

const boss = (e) => !!(e.isBoss || (e.def && e.def.boss));

/** Protected right now? (an arrival flag is up, its clock is running and the cap has not run out; only frames that run
 * arriveTick, so a vehicle or a swarm body that carries the flag is never protected by it) @param {any} e */
export function guarded(e) { return !!e && e.unfoldMul > 0 && e._arrT >= 0 && e._arrT < ARRIVE.cap && !boss(e); }

/** Per frame, from Enemy.update. Returns true while protected. @param {any} e @param {number} dt */
export function arriveTick(e, dt) {
  if (!(e.unfoldMul > 0) || boss(e)) { e._arrT = -1; return false; }
  if (!(e._arrT >= 0)) { e._arrT = 0; e._arrP = 0; }
  e._arrT += dt;
  if (e._arrT >= ARRIVE.cap) { e.unfoldMul = 0; e._arrT = -1; return false; } // lapsed: from here it takes hits as usual
  if (e.mech && !e.untargetable) e.mech.flash = Math.max(e.mech.flash || 0, 0.42 + 0.22 * Math.sin(e._arrT * 9)); // the sheen: a slow pale glow over the whole frame (the hit flash's channel, no new material)
  if ((e._arrP -= dt) <= 0) {
    e._arrP = ARRIVE.pulse;
    const g = e.game, fx = g && g.fx, r = e.radius || 1, war = Theme.idx === 1;
    if (fx && fx.ring && !e.untargetable) fx.ring(e.x, e.z, r * 0.95, r * 1.35, 0.42, BAND[war ? 1 : 0], war ? 1.8 : 1.3, (e.gy || 0) + 0.8 + r * 0.5);
    if (fx && !e.untargetable) { const top = (e.gy || 0) + 2 + r * 0.8; if (war) { if (fx.sparks) fx.sparks(e.x, top, e.z, 2, BAND[1], 3); } else if (fx._stars) fx._stars(e.x, top, e.z, 1, 0.7); } // a glint on the cloche / a crackle of the field
  }
  return true;
}

/** A walking arrival that can now fight back (in reach, clear line) stops being protected. @param {any} e */
export function readyNow(e) { if (e.unfoldMul > 0 && !boss(e) && e._arrT >= ARRIVE.min && !(e.stunT > 0) && !e.dropping) e.unfoldMul = 0; }

/** A hit that glanced off a protected arrival: sparks back along the shot, a sheen, a clink. Returns 0 (nothing dealt).
 * @param {any} e @param {any} info */
export function glance(e, info) {
  const g = e.game; if (!g) return 0;
  const fx = g.fx, war = Theme.idx === 1, r = e.radius || 1, t = g.time || 0;
  const x = info.x ?? e.x, z = info.z ?? e.z, y = info.y ?? (e.gy || 0) + 1.2 + r * 0.3;
  if (fx) {
    if (fx.sparks) fx.sparks(x, y, z, war ? 4 : 3, war ? 0xbfe8ff : 0xfff6dc, 7, -(info.dx || 0), -(info.dz || 0));
    if (fx.halo && (e._arrH = (e._arrH || 0) + 1) % 3 === 1) fx.halo(x, y, z, 0.5 + r * 0.2, BAND[war ? 1 : 0], 0.16);
  }
  if (g.audio && t - (g._arrClink ?? -9) > ARRIVE.clink) { g._arrClink = t; g.audio.play('clank', { vol: 0.28, pitch: 2.2, x: e.x, z: e.z }); }
  if (g.floatText && t - (e._arrSay ?? -9) > ARRIVE.say) { e._arrSay = t; g.floatText(e.x, (e.gy || 0) + 3.2 + r * 0.5, e.z, war ? 'DEPLOYING // DEFLECTED' : 'Not ready yet!', war ? 'grim' : 'cozy'); }
  return 0;
}
