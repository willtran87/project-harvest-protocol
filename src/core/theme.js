// @ts-check
// Two reality layers. "cozy" is the catering illusion; "horror" is the war layer underneath.
/** @type {{ name: HP.ThemeName, idx: HP.Layer }} */
export const Theme = { name: 'cozy', idx: 0 };

/** @param {string} name 'horror' for the war layer; anything else is the market */
export function setTheme(name) {
  Theme.name = name === 'horror' ? 'horror' : 'cozy';
  Theme.idx = Theme.name === 'horror' ? 1 : 0;
  if (typeof document !== 'undefined') {
    if (document.body && document.body.dataset) document.body.dataset.theme = Theme.name;
    if (document.querySelector) {
      const ic = document.querySelector('link[rel="icon"]');
      if (ic) ic.setAttribute('href', Theme.idx ? 'icon-war.svg' : 'icon.svg');
      const tc = document.querySelector('meta[name="theme-color"]');
      if (tc) tc.setAttribute('content', Theme.idx ? '#0a1210' : '#f8eedb');
    }
  }
}

// Pick the themed variant of a [cozy, horror] pair.
/** A pair (HP.Pair) gives the current layer's half (or `layerIdx` when given); anything that is not a list is handed back as it is.
 * @template T @param {readonly T[] | T} pair @param {HP.Layer} [layerIdx] @returns {T} */
export const tx = (pair, layerIdx = Theme.idx) => (Array.isArray(pair) ? pair[layerIdx] : pair);

const WORDS = {
  title: ['Harvest Friends', 'HARVEST PROTOCOL'],
  subtitle: ['Mech Catering Co. // Now Serving the Long Table', 'Project Green Ark // Pilot Recovery'],
  scrap: ['Coins', 'Scrap'],
  armor: ['Health', 'Hull'],
  energy: ['Pep', 'Energy'],
  heat: ['Spice', 'Heat'],
  mission: ['Course', 'Wave'],
  missions: ['Catering Orders', 'War Manifest'],
  hangar: ['The Kitchen', 'Frame Bay'],
  deploy: ['Serve!', 'Deploy'],
  enemies: ['Sleepers', 'Held Frames'],
  frame: ['Cater-Frame', 'War-Frame'],
  buy: ['Buy', 'Requisition'],
  equip: ['Use', 'Equip'],
  equipped: ['In use', 'Equipped'],
  owned: ['In pantry', 'In stock'],
  weight: ['Portion', 'Load'],
  power: ['Appetite', 'Power'],
  speed: ['Hustle', 'Speed'],
  win: ['Order Up!', 'Relay Opened'],
  lose: ['Kitchen Closed', 'Hull Breach'],
  payout: ['Tips', 'Combat Payout'],
  start: ['Open the Kitchen', 'Wake the Frame'],
  cont: ['Back to Work', 'Resume Protocol'],
  paused: ['Break Time', 'Systems Held'],
  overheat: ['TOO SPICY', 'OVERHEAT'],
  venting: ['Cooling off', 'Venting'],
  objective: ['Order', 'Objective'],
  radar: ['Table Map', 'Radar'],
  paint: ['Frosting', 'Paint'],
  retry: ['Try Again', 'Redeploy'],
  back: ['Back', 'Back'],
};
/** w(key, layerIdx?): a common word in the current (or explicit) layer; an unknown key comes back unchanged.
 * w(market, war, layerIdx?): one of the two texts given.
 * @param {string} k @param {string | HP.Layer} [war] @param {HP.Layer} [layerIdx] @returns {string} */
export const w = (k, war, layerIdx) => (typeof war === 'string' ? ((layerIdx ?? Theme.idx) ? war : k) : WORDS[k] ? WORDS[k][war ?? Theme.idx] : k);

export const LOOKS = {
  cozy: { tint: [1.03, 1.0, 0.95], sat: 1.14, contrast: 1.06, lift: [0.006, 0.003, 0.0], outline: 0x4a3038, outlineMix: 0.82, crease: 0.34, bloom: 0.42, vignette: 0.2, levels: 44, scan: 0, grain: 0, aber: 0, hurt: 0xff8ab4, hurtK: 0.5, sticker: 1, atmo: [0.13, 0.04, 0], atmoColor: 0xfff0d0 },
  horror: { tint: [0.96, 1.02, 0.98], sat: 0.98, contrast: 1.07, lift: [0.014, 0.02, 0.026], outline: 0x09070d, outlineMix: 0.95, crease: 0.46, bloom: 1.05, vignette: 0.36, levels: 34, scan: 0.07, grain: 0.038, aber: 0.001, hurt: 0x8a0606, sticker: 0.42, stickerColor: 0xa8bcd8, atmo: [0.08, 0, 0.2], atmoColor: 0x2c4a44 }, // sticker: a thin cold edge round every frame, so a dark machine separates from the dark ground
};
