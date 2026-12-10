// @ts-check
// The field-wide ceiling on holo projections. Every holo arrival (a Giraffe call, its phase openers, its Berserk ring, a surge's
// `with` list) is held under holoCeiling(g), alive and queued together, so the field never needs more holo frames than
// framepool.js holds: HOLO_CAP, or on the Giraffe mission (where the pool builds HOLO_CAP + HOLO_SPARE holo frames and keeps
// them from eviction: the spares cover holos arriving while recycled ones are still being refitted) fewer if it holds fewer. battle.spawnGroup trims lists with capHolos; the rings (giraffe-berserk.js) and the Giraffe's calls use holoRoom.
// The whole path a holo takes, and what must hold at each step, is in docs/HOLOS.md.
import { bossFight } from './bosskit.js';
import { ENEMY_DEFS } from './enemies.js';

export const HOLO_CAP = 14;
export const HOLO_SPARE = 4;

/**
 * A test for queued arrivals that will really come: battle.js holds back an ordinary (not soft, not already in a pod or a
 * doorway) arrival queued before a boss fight until the fight is over, so it takes no place under a ceiling meanwhile.
 * @param {any} g battle
 * @returns {(s: any) => boolean}
 */
export function arriving(g) {
  const fight = bossFight(g);
  return (s) => !fight || !!(s.pod || s.via || s.pre || s.boss || (s.opts && s.opts.soft));
}

/**
 * The most holos the field may hold on this mission.
 * @param {any} g battle
 * @returns {number}
 */
export function holoCeiling(g) {
  const F = g.frames, def = ENEMY_DEFS.holo;
  // Only where the pool keeps holo frames for the mission (the Giraffe's: HOLO_CAP + HOLO_SPARE, kept from eviction) do they
  // set the limit. Elsewhere holos are occasional (a test, a scenario): the pool makes their frames on demand, as for any kind.
  if (!F || !F.ok || !F.ok(def) || !F.keeps || !F.keeps(def)) return HOLO_CAP;
  return Math.min(HOLO_CAP, F.held(def));
}

/**
 * Holos alive on the field plus holos queued to arrive (those a boss fight is holding back are not counted).
 * @param {any} g battle
 * @returns {number}
 */
export function holoCount(g) {
  let n = 0;
  for (const e of g.enemies || []) if (e.alive && e.def && e.def.holo) n++;
  const comes = arriving(g);
  for (const s of g.pending || []) if (s.type === 'holo' && comes(s)) n++;
  return n;
}

/**
 * How many more holos fit under the ceiling right now.
 * @param {any} g battle
 * @returns {number}
 */
export const holoRoom = (g) => Math.max(0, holoCeiling(g) - holoCount(g));

/**
 * A spawn list with its holo counts cut to the room left under the ceiling (the list itself when nothing is cut; a holo entry
 * cut to nothing is left out).
 * @param {any} g battle
 * @param {[string, number][]} list
 * @returns {[string, number][]}
 */
export function capHolos(g, list) {
  let room = -1, out = list;
  for (let i = 0; i < list.length; i++) {
    const [t, n] = list[i];
    if (t !== 'holo') continue;
    if (room < 0) room = holoRoom(g);
    const k = Math.min(n, room); room -= k;
    if (k !== n) { if (out === list) out = list.slice(); out[i] = [t, k]; }
  }
  return out === list ? list : out.filter((q) => q[1] > 0);
}
