// Two reality layers. "cozy" is the catering illusion; "horror" is the war layer underneath.
export const Theme = { name: 'cozy', idx: 0 };

export function setTheme(name) {
  Theme.name = name === 'horror' ? 'horror' : 'cozy';
  Theme.idx = Theme.name === 'horror' ? 1 : 0;
  document.body.dataset.theme = Theme.name;
}

// Pick the themed variant of a [cozy, horror] pair.
export const tx = (pair) => (Array.isArray(pair) ? pair[Theme.idx] : pair);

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
export const w = (k) => (WORDS[k] ? WORDS[k][Theme.idx] : k);

export const LOOKS = {
  cozy: { tint: [1.03, 1.0, 0.95], sat: 1.14, contrast: 1.02, lift: [0.02, 0.014, 0.0], outline: 0x4a3038, outlineMix: 0.82, crease: 0.34, bloom: 0.72, vignette: 0.2, levels: 44, scan: 0, grain: 0, aber: 0, hurt: 0xff8ab4, sticker: 1, atmo: [0.13, 0.07, 0], atmoColor: 0xfff0d0 },
  horror: { tint: [0.96, 1.02, 0.98], sat: 0.98, contrast: 1.07, lift: [0.014, 0.02, 0.026], outline: 0x09070d, outlineMix: 0.95, crease: 0.46, bloom: 1.05, vignette: 0.36, levels: 34, scan: 0.07, grain: 0.038, aber: 0.001, hurt: 0x8a0606, sticker: 0.3, stickerColor: 0xa8bcd8, atmo: [0.08, 0, 0.2], atmoColor: 0x2c4a44 }, // sticker: a thin cold edge round every frame, so a dark machine separates from the dark ground
};
