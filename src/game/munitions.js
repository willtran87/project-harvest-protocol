// @ts-check
// Signature munitions: what a species' shots look like in flight. Looks only — damage, speed and hit radius are untouched,
// and each species' rider is the one its parts already carry (combat.js `_status`, the player's species signatures).
// A shot takes its species' look when the weapon belongs to that species, or when head and body are the same species
// (then every weapon on the frame fires that species' munition). A weapon with a themed look of its own (combat.js FOOD /
// WAR / TRAILS) keeps that look and only takes a garnish of the species' colour in its trail (combat.js spawn, `garnish`).
//   n: [market, war] name   f: market look [colour(s), size, length ratio (0 = round, tumbling)]
//   w: war look [width, length, height ratio, tumble speed]   c: war tint   t: trail kind (combat.js trailBit)
import { PARTS } from '../mech/parts.js';

export const MUN = {
  toast_tortoise:        { n: ['Toast Fingers', 'Crust Slugs'],        f: [[0xf8e2b0, 0xc98a3c], 1.1, 1.8], w: [1.2, 1.4, 0.6],      c: 0xe6c27a, t: 'crumb' },
  sushi_seal:            { n: ['Sushi Rolls', 'Maki Discs'],            f: [[0xf8f2e4, 0x24322c, 0xf68a68], 1.15, 0], w: [1.5, 0.5, 1, 12], c: 0xd8f0ff, t: 'line' },
  taco_tiger:            { n: ['Taco Shells', 'Claw Shards'],           f: [[0xeab040, 0x7fc24a, 0xd8442f], 1.2, 1.4], w: [1.6, 0.6, 0.4, 14], c: 0xffb04a, t: 'crumb' },
  berry_bat:             { n: ['Berry Clusters', 'Cluster Shot'],       f: [[0x8a48b0, 0x5e2c80, 0xd8442f], 0.9, 0], w: [1.1, 0.6, 1, 16],   c: 0xc48aff, t: 'sprinkle' },
  noodle_newt:           { n: ['Noodle Knots', 'Wire Coils'],           f: [[0xf6dc96, 0xf2902a], 1.0, 2.6], w: [0.6, 2.4, 1, 6],         c: 0xffd890, t: 'drip' },
  pepper_prawn:          { n: ['Peppercorns', 'Pepper Shot'],           f: [[0x3a2a22, 0xd8442f], 0.7, 0],   w: [0.8, 0.8, 1, 18],        c: 0xff6a4a, t: 'ember' },
  hot_chip_hamster:      { n: ['Hot Chips', 'Kettle Shards'],           f: [[0xf5b82e, 0xe2572a], 1.1, 0],   w: [1.5, 0.5, 0.25, 20],     c: 0xff8a2a, t: 'ember' },
  pancake_penguin:       { n: ['Silver Dollars', 'Griddle Discs'],      f: [[0xe6ac62, 0x8a4a1c], 1.3, 0],   w: [1.7, 0.5, 0.3, 10],      c: 0xe6c27a, t: 'drip' },
  benedict_lobster:      { n: ['Yolk Drops', 'Shell Rounds'],           f: [[0xffe37a, 0xfffaf0], 1.1, 1.2], w: [1.2, 1.2],               c: 0xffe37a, t: 'drip' },
  pretzel_python:        { n: ['Pretzel Twists', 'Knot Rounds'],        f: [[0x9a6c38, 0xfff6e0], 1.2, 0],   w: [1.3, 0.5, 1, 15],        c: 0xd89a4a, t: 'crumb' },
  curry_crab:            { n: ['Curry Puffs', 'Ember Shells'],          f: [[0xf2902a, 0xc98a3c], 1.1, 1.2], w: [1.2, 1.0],               c: 0xff9a2a, t: 'ember' },
  popcorn_porcupine:     { n: ['Popcorn', 'Kernel Flak'],               f: [[0xfffdf4, 0xffe9a0], 1.0, 0],   w: [1.1, 0.5, 1, 20],        c: 0xfff0c0, t: 'spark' },
  yogurt_yeti:           { n: ['Yogurt Drops', 'Frost Slugs'],          f: [[0xfffaf0, 0xbfefff], 1.15, 1.3], w: [1.0, 1.6],              c: 0xbfefff, t: 'ice' },
  bagel_beaver:          { n: ['Bagel Rings', 'Ring Rounds'],           f: [[0xc98a3c, 0xfff6e0], 1.3, 0],   w: [1.6, 0.45, 1, 9],        c: 0xe6c27a, t: 'crumb' },
  bao_bun_badger:        { n: ['Steamed Buns', 'Steam Shells'],         f: [[0xfbf4e6, 0xf2dcc0], 1.35, 0],  w: [1.5, 0.9],               c: 0xe8eef4, t: 'smoke' },
  donut_dodo:            { n: ['Donut Holes', 'Glaze Bombs'],           f: [[0xf48ab0, 0xe6ac62, 0x8fd0ff], 1.0, 0], w: [1.3, 0.7, 1, 8], c: 0xff8ac0, t: 'sprinkle' },
  kimchi_chameleon:      { n: ['Kimchi Bites', 'Ferment Rounds'],       f: [[0xd8442f, 0x7fc24a, 0xf2902a], 1.0, 1.3], w: [1.2, 0.9],     c: 0xff5a3a, t: 'ember' },
  waffle_walrus:         { n: ['Waffle Squares', 'Grid Plates'],        f: [[0xe6ac62, 0xc98a3c], 1.3, 0],   w: [1.6, 0.5, 0.35, 8],      c: 0xe6b062, t: 'drip' },
  dumpling_armadillo:    { n: ['Dumplings', 'Dozer Slugs'],             f: [[0xfbf4e6, 0xe8d8b8], 1.25, 1.2], w: [1.5, 1.1],              c: 0xe8e0c8, t: 'smoke' },
  lemon_meringue_lynx:   { n: ['Meringue Kisses', 'Flash Peaks'],       f: [[0xfffaf0, 0xffe37a], 1.0, 0],   w: [0.9, 1.2, 1.4],          c: 0xfff0a0, t: 'fizz' },
  shakshuka_shark:       { n: ['Tomato Dollops', 'Fin Torpedoes'],      f: [[0xd8442f, 0xffe37a], 1.2, 1.5], w: [0.9, 2.2],               c: 0xff5a3a, t: 'ember' },
  saltwater_taffy_otter: { n: ['Taffy Twists', 'Tether Bolts'],         f: [[0xf48ab0, 0x8fd0ff, 0xfffaf0], 0.9, 2.4], w: [0.6, 2.2, 1, 7], c: 0xff9ad0, t: 'line' },
  croissant_kraken:      { n: ['Croissant Curls', 'Crescent Blades'],   f: [[0xe6ac62, 0xf8e2b0], 1.3, 0],   w: [1.8, 0.45, 0.3, 16],     c: 0xf0c070, t: 'crumb' },
  fortune_cookie_fox:    { n: ['Fortune Cookies', 'Slip Rounds'],       f: [[0xe6c27a, 0xfffaf0], 1.1, 0],   w: [1.2, 0.8, 0.5, 12],      c: 0xf0d890, t: 'crumb' },
  mochi_mammoth:         { n: ['Mochi Balls', 'Tusk Shells'],           f: [[0xfad0e0, 0xcfe8c0, 0xfffaf0], 1.4, 0], w: [1.8, 1.0],       c: 0xffd0e8, t: 'smoke' },
  gingerbread_golem:     { n: ['Gingerbread Men', 'Brick Rounds'],      f: [[0x9a5a2a, 0xfffaf0], 1.3, 1.5], w: [1.5, 1.0, 0.7],          c: 0xc87a3a, t: 'crumb' },
  boba_basilisk:         { n: ['Boba Pearls', 'Pearl Shot'],            f: [[0x3a2a22, 0x6a4a3a], 0.85, 0],  w: [0.9, 0.9, 1, 14],        c: 0xb89a7a, t: 'drip' },
  iceberg_oyster:        { n: ['Ice Pearls', 'Shard Rounds'],           f: [[0xbfefff, 0xfffaf0], 0.9, 1.6], w: [0.7, 2.0],               c: 0x9ae0ff, t: 'ice' },
  churro_cheetah:        { n: ['Churro Sticks', 'Dart Rounds'],         f: [[0xc98a3c, 0xfff6e0], 0.8, 3.4], w: [0.5, 2.8],               c: 0xe6a24a, t: 'line' },
  granola_goat:          { n: ['Granola Clusters', 'Grit Shot'],        f: [[0xc89a5a, 0x8a4a2c, 0xfff6e0], 1.0, 0], w: [1.2, 0.6, 1, 18], c: 0xd8b070, t: 'crumb' },
  breakfast_burrito_boar:{ n: ['Burrito Wraps', 'Wrap Shells'],         f: [[0xf2dcc0, 0x7fc24a], 1.3, 2.0], w: [1.4, 1.6],               c: 0xe8d0a0, t: 'smoke' },
  caesar_salamander:     { n: ['Croutons', 'Crouton Flak'],             f: [[0xe6ac62, 0x7fc24a], 0.95, 0],  w: [1.1, 0.7, 1, 16],        c: 0xd8c060, t: 'crumb' },
  cucumber_cobra:        { n: ['Cucumber Slices', 'Slice Discs'],       f: [[0x8fd05a, 0xdff0b0], 1.2, 0],   w: [1.5, 0.4, 0.3, 14],      c: 0x9ae06a, t: 'drip' },
  avocado_axolotl:       { n: ['Avocado Pits', 'Pit Slugs'],            f: [[0x8a5a2a, 0xcfe07e], 1.1, 0],   w: [1.2, 1.0, 1, 6],         c: 0xb8d060, t: 'drip' },
  herb_hare:             { n: ['Herb Sprigs', 'Needle Leaves'],         f: [[0x6fb05a, 0x9ad070], 0.8, 3.0], w: [0.45, 2.6],              c: 0x8ae06a, t: 'line' },
  green_juice_goose:     { n: ['Juice Drops', 'Volley Darts'],          f: [[0x8fd05a, 0xcfe07e], 0.9, 1.8], w: [0.6, 2.0],               c: 0xa8f070, t: 'drip' },
  caprese_capybara:      { n: ['Mozzarella Balls', 'Pearl Slugs'],      f: [[0xfffaf0, 0xd8442f, 0x6fb05a], 1.15, 0], w: [1.3, 1.0],      c: 0xfff0e0, t: 'drip' },
  vinaigrette_viper:     { n: ['Vinaigrette Darts', 'Acid Darts'],      f: [[0xd8c030, 0x8aa83a], 0.8, 2.8], w: [0.5, 2.4],               c: 0xd8f040, t: 'fizz' },
  kelp_koala:            { n: ['Kelp Knots', 'Lock Bolts'],             f: [[0x40602c, 0x6fb05a], 1.0, 2.0], w: [0.8, 1.8, 1, 5],         c: 0x6ac08a, t: 'drip' },
  melon_mint_mantis:     { n: ['Melon Balls', 'Scythe Chips'],          f: [[0xf79a8a, 0x8fd05a], 1.05, 0],  w: [1.6, 0.4, 0.3, 20],      c: 0xa0f0b0, t: 'fizz' },
  coconut_shrimp_sheep:  { n: ['Coconut Flakes', 'Wool Flak'],          f: [[0xfffaf0, 0xf68a68], 0.95, 0],  w: [1.2, 0.5, 1, 12],        c: 0xfff0e8, t: 'sprinkle' },
  crab_cake_caterpillar: { n: ['Crab Cakes', 'Segment Rounds'],         f: [[0xe6ac62, 0xd8442f], 1.2, 0],   w: [1.4, 0.8, 0.6, 8],       c: 0xf0a060, t: 'crumb' },
  pico_de_gallo_gecko:   { n: ['Pico Dice', 'Dice Shot'],               f: [[0xd8442f, 0x7fc24a, 0xfffaf0], 0.8, 0], w: [0.9, 0.9, 1, 22], c: 0xff6a4a, t: 'sprinkle' },
};

// Which species' munition a loadout's weapons fire: { wl: species|null, wr: species|null, all: species|null }.
export function munitionFor(lo) {
  const sp = (id) => PARTS[id]?.species || null, h = sp(lo.head), c = sp(lo.core), all = h && h === c && MUN[h] ? h : null;
  const one = (id) => { const s = sp(id); return all || (s && MUN[s] ? s : null); };
  return { wl: one(lo.wl), wr: one(lo.wr), all };
}
