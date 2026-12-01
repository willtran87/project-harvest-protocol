// @ts-check
// Bestiary Index, Discovery Gate, and Stat Profile Resolver.
// Combines BESTIARY_VISITORS, BESTIARY_VEHICLES, BESTIARY_GUARDS, BESTIARY_BOSSES, and BESTIARY_TACTICS.
import { ENEMY_DEFS } from '../game/enemies.js';
import { MISSIONS, THREAT_NAMES } from '../data/missions.js';
import { ARMOUR, toughOf, armourOf } from '../data/tough.js';
import { BOSSES } from './bosses.js';
import { BESTIARY_VISITORS } from './bestiary-visitors.js';
import { BESTIARY_LATE_VISITORS } from './bestiary-late.js';
import { BESTIARY_VEHICLES, BESTIARY_TACTICS } from './bestiary-tactics.js';
import { BESTIARY_GUARDS } from './bestiary-guards.js';
import { BESTIARY_BOSSES } from './bestiary-bosses.js';

/**
 * @typedef {{
 *   name: [string, string],
 *   mark: [string, string],
 *   desc: [string, string],
 * }} BestiaryMove
 */

/**
 * @typedef {{
 *   id: string,
 *   cat: 'visitors' | 'vehicles' | 'guards' | 'bosses' | 'tactics',
 *   first: string,
 *   thumbId?: string,
 *   stillThumb?: string,
 *   glyph?: string,
 *   name?: [string, string],
 *   role: [string, string],
 *   behavior: [string, string],
 *   abilities: BestiaryMove[],
 *   counter: [string, string],
 *   courses?: string[],
 *   unlockCourses?: string[],
 *   metKey?: string,
 *   partsNote?: Array<{ name: [string, string], desc: [string, string] }>,
 *   phasesNote?: Array<{ name: [string, string], desc: [string, string] }>,
 * }} BestiaryEntry
 */

/** @type {Array<{ id: 'all' | 'visitors' | 'vehicles' | 'guards' | 'bosses' | 'tactics', label: [string, string] }>} */
export const BESTIARY_CATS = [
  { id: 'all', label: ['All Pages', 'All Records'] },
  { id: 'visitors', label: ['Regulars', 'Frames & Drones'] },
  { id: 'vehicles', label: ['Carts', 'Vehicles'] },
  { id: 'guards', label: ['Side Guards', 'Wardens'] },
  { id: 'bosses', label: ['Headliners', 'Command'] },
  { id: 'tactics', label: ['Queues & Twists', 'Tactics'] },
];

/** @type {BestiaryEntry[]} */
export const BESTIARY_ALL = [
  ...BESTIARY_VISITORS,
  ...BESTIARY_LATE_VISITORS,
  ...BESTIARY_VEHICLES,
  ...BESTIARY_GUARDS,
  ...BESTIARY_BOSSES,
  ...BESTIARY_TACTICS,
];

/** @type {Record<string, BestiaryEntry>} */
export const BESTIARY_BY_ID = Object.fromEntries(BESTIARY_ALL.map((e) => [e.id, e]));

/**
 * Resolve the display `[market, war]` name pair of a bestiary entry.
 * @param {BestiaryEntry} e
 * @returns {[string, string]}
 */
export function bestiaryName(e) {
  if (e.name) return e.name;
  const d = ENEMY_DEFS[e.id];
  if (d && d.name) {
    if (e.id === 'scuttler') return ['Crumb Pack', 'Skitter'];
    return /** @type {[string, string]} */ (d.name);
  }
  if (THREAT_NAMES[e.id]) return /** @type {[string, string]} */ (THREAT_NAMES[e.id]);
  return [e.id, e.id.toUpperCase()];
}

/**
 * Strictly determine whether a bestiary entry has been discovered by encountering it OR clearing a course that guarantees it.
 * @param {BestiaryEntry} e
 * @param {any} save
 * @returns {boolean}
 */
export function isBestiaryUnlocked(e, save) {
  if (!save) return false;
  const met = save.met || {};
  const ms = save.missions || {};
  const sv = save.survey || {};
  const mk = e.metKey || e.id;

  if (met[mk]) return true;
  if (e.cat === 'visitors' && met['x_' + e.id]) return true;
  if (e.id === 'rank_elite') {
    if (met.any_elite) return true;
    for (const k in met) { if (k.startsWith('x_') && met[k]) return true; }
  }
  if (e.cat === 'guards') {
    const mId = e.first;
    if (ms[mId]?.side) return true;
    if (Array.isArray(save.claims?.[mId]) && save.claims[mId].includes('mini')) return true;
    if (sv[mId]?.mb?.[2]) return true;
    return false;
  }
  if (e.id === 'crawler' && (met.v_crawler || sv.m9?.sp?.includes('crawler') || sv.m8?.sp?.includes('crawler'))) {
    return true;
  }
  if (Array.isArray(e.unlockCourses)) {
    for (const mId of e.unlockCourses) {
      if (ms[mId]?.cleared) return true;
    }
  }
  return false;
}

/**
 * Hint shown on an empty / undiscovered slot so the player sees what remains without spoiling identity.
 * @param {BestiaryEntry} e
 * @returns {[string, string]}
 */
export function bestiaryLockHint(e) {
  const idx = Math.max(1, MISSIONS.findIndex((m) => m.id === e.first) + 1);
  const num = String(idx).padStart(2, '0');
  if (e.cat === 'guards') {
    return [`Minding the side order on Course ${num}`, `GUARDING WAVE ${num} SECONDARY`];
  }
  if (e.cat === 'bosses') {
    return [`Headliner waiting at Course ${num}`, `COMMAND TARGET // WAVE ${num}`];
  }
  if (e.id.startsWith('mod_')) {
    return [`A special visitor twist spotted from Course ${num}+`, `UNIT MODIFIER // LOG ON CONTACT (WAVE ${num}+)`];
  }
  if (e.id === 'rank_elite') {
    return [`Senior tall-hat rank spotted from Course ${num}+`, `PRIME RANK // LOG ON CONTACT (WAVE ${num}+)`];
  }
  if (e.cat === 'tactics') {
    return [`Table habit taught on Course ${num}`, `SQUAD FORMATION // WAVE ${num}`];
  }
  if (e.cat === 'vehicles') {
    return [`Rolls onto the floor from Course ${num}+`, `HOSTILE VEHICLE // WAVE ${num}+`];
  }
  return [`Spotted from Course ${num} onward`, `FIRST LOGGED // WAVE ${num}+`];
}

const ARM_LABEL = {
  frame: ['Standard Shell', 'Light / Standard'],
  plate: ['Crusty Front · Soft Back', 'Plated Front · 1.5x Rear'],
  shield: ['Front Lid · Lob or Circle', 'Front Shield · 1.5x Rear'],
  swarm: ['Splash-Soft Crowd', 'Swarm (+50% Area)'],
  vehicle: ['Side & Rear Soft Spots', 'Vehicle Chassis'],
  boss: ['Open on Breathers & Parts', 'Phased Plating + Stagger'],
};

const BEST_TOOL = {
  frame: ['Beams & Even Utensils', 'Beams (+15%) & All-Round'],
  plate: ['Heavy Tenders & Back Hits', 'Heavy / Blades (+30%) & Flanks'],
  shield: ['Splashy Lobs & Heavy Knocks', 'Area Lobs & Heavy (+70% Guard Drain)'],
  swarm: ['Wide Splash & Warm Fans', 'Area Blasts & Flame (+50%)'],
  vehicle: ['Heavy Side / Rear Helpings', 'Heavy Shots to Rear / Tracks'],
  boss: ['Punish Breathers & Crack Parts', 'Hit Wind-Ups, Recoveries & Parts'],
};

/**
 * Compute live tactical stat badges for a discovered entry from real game definitions.
 * @param {BestiaryEntry} e
 * @param {any} save
 */
export function bestiaryStats(e, save) {
  if (e.cat === 'tactics') {
    const isMod = e.id.startsWith('mod_');
    return {
      sturdiness: isMod ? ['Varies by visitor', 'Scales with host'] : e.id === 'rank_elite' ? ['2.3× Base Shell', '2.3× Base + Guard'] : ['Leader +42% Shell', 'Leader +42% + Guard'],
      pace: isMod ? ['Twist rule', 'Modifier rule'] : ['Moves in step', 'Coordinated'],
      reach: isMod ? ['Any reach', 'All ranges'] : ['Combined rows', 'Combined arms'],
      shell: isMod ? ['Marked overhead', 'Overhead emblem'] : ['Flag-bearer leads', '32% Leader Guard'],
      best: isMod ? ['Read the badge', 'Match the marker'] : ['Send the flag home', 'Drop Banner Leader'],
      eliteMet: false,
      hasElite: false,
    };
  }

  const defId = e.thumbId || e.id;
  const d = ENEMY_DEFS[defId];
  const bossDef = BOSSES[e.id === 'giraffe' ? 'Giraffe' : e.id === 'overmind' ? 'Overmind' : e.id];
  const hpVal = bossDef && bossDef.hull
    ? bossDef.hull
    : d
      ? Math.round(d.hp * toughOf(defId, d))
      : 400;
  const spd = d && d.speed !== undefined ? d.speed : e.id === 'overmind' ? 0 : 5.5;
  const rng = d && d.range ? d.range : d && d.vehicle ? 22 : e.cat === 'bosses' ? 32 : 14;
  const armKey = e.cat === 'bosses' || e.cat === 'guards'
    ? 'boss'
    : d && d.vehicle
      ? 'vehicle'
      : armourOf(defId, d);
  const guardShare = ARMOUR.guard.kinds[defId] || 0;
  const paceWord = spd <= 0
    ? ['Planted (0)', 'Static (0 m/s)']
    : spd < 4.4
      ? [`Slow (${spd.toFixed(1)})`, `Slow (${spd.toFixed(1)} m/s)`]
      : spd < 6.8
        ? [`Steady (${spd.toFixed(1)})`, `Medium (${spd.toFixed(1)} m/s)`]
        : [`Brisk (${spd.toFixed(1)})`, `Fast (${spd.toFixed(1)} m/s)`];
  const reachWord = rng <= 12
    ? [`Up Close (${rng}m)`, `Close (${rng} m)`]
    : rng <= 22
      ? [`Mid-Floor (${rng}m)`, `Mid (${rng} m)`]
      : [`Long Table (${rng}m)`, `Long (${rng} m)`];
  const shellPair = guardShare > 0
    ? [`${ARM_LABEL[armKey][0]} (+${Math.round(guardShare * 100)}% Crust)`, `${ARM_LABEL[armKey][1]} (+${Math.round(guardShare * 100)}% Guard)`]
    : ARM_LABEL[armKey] || ARM_LABEL.frame;
  const hasElite = e.cat === 'visitors' && !!ENEMY_DEFS['x_' + e.id];
  const eliteMet = hasElite && !!(save?.met?.['x_' + e.id] || save?.met?.any_elite);

  return {
    sturdiness: [`${hpVal.toLocaleString()} Shell`, `${hpVal.toLocaleString()} Integrity`],
    pace: paceWord,
    reach: reachWord,
    shell: shellPair,
    best: BEST_TOOL[armKey] || BEST_TOOL.frame,
    hasElite,
    eliteMet,
  };
}

/**
 * List bestiary entries associated with a given mission ID (`m1`..`m10`) for the Course Log cross-links.
 * @param {string} mId
 * @returns {BestiaryEntry[]}
 */
export function bestiaryForCourse(mId) {
  return BESTIARY_ALL.filter((e) => {
    if (e.cat === 'tactics') return e.first === mId && e.id.startsWith('sq_');
    return Array.isArray(e.courses) ? e.courses.includes(mId) : e.first === mId;
  });
}
