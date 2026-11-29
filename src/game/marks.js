// @ts-check
// Ground marks (guide-fix): one meaning per colour and shape, in both layers. Every persistent ring or beacon on the ground takes
// its colour from here, and a short label in the layer's voice that comes up when the player is near it (ui/marklabels.js).
//   goal    the main objective: a hold point, the next part of the level, where the cargo or the float goes, a parcel to fetch
//   side    a side objective (a star on the minimap)
//   threat  something hostile is about to act: a hostile's pulse, a contested hold point, an arrival
//   hazard  ground that hurts or hinders (a marked hazard spot)
// Neutrals wear no ring at all, only their diamond overhead (machines.js), in NEUTRAL_INK.
import { Theme } from '../core/theme.js';

/** @type {Record<string, [number, number]>} [market, war] */
export const MARK_INK = { goal: [0xf2b000, 0xffd23a], side: [0xa66ae0, 0xc890ff], threat: [0xe0527a, 0xff3b2a], hazard: [0xff9a4a, 0xff7a2a] };
/** the neutral diamond [market, war]: not gold (the objective), not lilac (the side objective), not a hostile's red */
export const NEUTRAL_INK = [0x6fb4e8, 0xe6e6ee];
/** @param {'goal'|'side'|'threat'|'hazard'} kind @returns {number} */
export const ink = (kind) => MARK_INK[kind][Theme.idx ? 1 : 0];
/** CSS colour of a mark, for the HUD and the minimap @param {'goal'|'side'|'threat'|'hazard'} kind @returns {string} */
export const inkCss = (kind) => '#' + ink(kind).toString(16).padStart(6, '0');

// the labels, [market, war]; a side objective's label adds its own name
/** @type {Record<string, [string, string]>} */
export const MARK_LABEL = {
  hold: ['Hold the stall here', 'HOLD POINT'],
  stage: ['Next stall', 'NEXT SECTOR'],
  parcel: ['A parcel to fetch', 'CARGO // RECOVER'],
  drop: ['Into the big pot', 'UPLINK // DELIVER CARGO'],
  escort: ['The float stops here', 'CONVOY DESTINATION'],
  side: ['Side order', 'SIDE TASK'],
  hazard: ['Mind this spot', 'HAZARD'],
};
// how near the player must be for a label to show (metres)
export const MARK_NEAR = 12;
