// @ts-check
// Holds the game's data to the shared shapes in src/types/*.d.ts WITHOUT touching the data files (docs/TYPES.md).
// This file is never run and never bundled: `npm run typecheck` reads it. Each line below says "this export has that shape";
// when a part loses its `name`, a mission's director block gains a misspelt key or a definition has no `radius`, the
// type check fails here and names the export.
//
// The data files are plain JavaScript, so the checker sees `['a', 'b']` as string[] and `'head'` as string. Loose<T> widens
// the contract the same way (pairs become string lists, literal unions become string), so what is compared is: which fields
// exist, which are required, and what kind of value each holds.
import { PART_LIST, PARTS, computeStats, DEFAULT_LOADOUT, DEFAULT_PAINT } from '../../src/mech/parts.js';
import { MISSIONS, MISSION_BY_ID } from '../../src/data/missions.js';
import { freshSave, migrate, SAVE_VERSION } from '../../src/core/save.js';
import { ENTRY_TEXT } from '../../src/data/entries.js';
import { ENEMY_DEFS } from '../../src/game/enemies.js';
import { ARCH_DEFS } from '../../src/game/archetypes.js';
import { HVEH_DEFS } from '../../src/game/hvehicles.js';
import { BOSSES } from '../../src/data/bosses.js';
import { MINI_BOSSES } from '../../src/data/minibosses.js';
import { SQUADS } from '../../src/data/squads.js';

/**
 * @template T
 * @typedef {T extends string ? string : T extends number ? number : T extends boolean ? boolean : T extends (...a: any[]) => any ? T
 *   : T extends readonly (infer U)[] ? Loose<U>[] : T extends object ? { [K in keyof T]: Loose<T[K]> } : T} Loose
 */

// ---- parts
/** @type {HP.Part[]} */
export const partList = PART_LIST;
/** @type {Record<string, HP.Part>} */
export const partsById = PARTS;
/** @type {HP.Stats} */
export const defaultStats = computeStats(DEFAULT_LOADOUT);
/** @type {Loose<HP.Loadout>} */
export const loadout = DEFAULT_LOADOUT;
/** @type {HP.Paint} */
export const paint = DEFAULT_PAINT;

// ---- missions, and the director block inside the objective
/** @type {Loose<HP.Mission>[]} */
export const missions = MISSIONS;
/** @type {Record<string, Loose<HP.Mission>>} */
export const missionsById = MISSION_BY_ID;

// ---- the save file
/** @type {HP.Save} */
export const fresh = freshSave();
/** @type {HP.Save} */
export const migrated = migrate({});
/** @type {number} */
export const version = SAVE_VERSION;

// ---- entrance lines are pairs
/** @type {Record<string, Loose<HP.EntryText>>} */
export const entryText = ENTRY_TEXT;

// ---- hostile definitions: each has a name pair, hull, speed, a RADIUS, a brain, coins and a frame weight
/** @type {Record<string, Loose<HP.EnemyDef>>} */
export const enemyDefs = ENEMY_DEFS;
/** @type {Record<string, Loose<HP.EnemyDef>>} */
export const archDefs = ARCH_DEFS;
/** @type {Record<string, Loose<HP.EnemyDef>>} */
export const vehicleDefs = HVEH_DEFS;

// ---- bosses, mini-bosses and squad templates
// (Giraffe builds its four leg braces with `[id, arc, cozy, horror].map(...)`, which plain JS widens to `string | number`.)
/** @typedef {Omit<Loose<HP.BossPart>, 'id' | 'name' | 'arc'> & { id: string | number, name: (string | number)[], arc: (string | number)[] }} LooseBossPart */
/** @type {Record<string, Omit<Loose<HP.BossDef>, 'parts'> & { parts?: LooseBossPart[] }>} */
export const bosses = BOSSES;
/** @type {Record<string, Loose<HP.MiniBossDef>>} */
export const miniBosses = MINI_BOSSES;
/** @type {Record<string, Loose<HP.SquadTemplate>>} */
export const squads = SQUADS;
