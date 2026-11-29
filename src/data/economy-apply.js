// @ts-check
// Runs the price layer over the part, driver and extras lists as soon as it is imported, and lines the payout constants up
// with data/economy.js. Import this before anything reads a price (main.js does, first thing).
import { PART_LIST } from '../mech/parts.js';
import { PILOT_LIST, EXT_LIST } from '../mech/mods.js';
import { ECON } from '../core/save.js';
import { ECONOMY, applyPrices } from './economy.js';

applyPrices(PART_LIST, PILOT_LIST, EXT_LIST);
ECON.repeat = ECONOMY.repeat; ECON.hull = ECONOMY.hull; ECON.flawless = ECONOMY.flawless;

export { ECONOMY };
