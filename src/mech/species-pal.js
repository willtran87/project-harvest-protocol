// @ts-check
// Fixed Cozy (Market-layer) animal & culinary palettes per species and part ID.
// In Cozy mode every food-animal part wears the natural hide, plumage, shell and garnish tones of the creature
// it is modelled after (like Berry Bat), independent of War-layer custom paint.
import { PARTS } from './parts.js';

/** @typedef {{ S: number, SD: number, SL: number, A: number, B: number, G?: number }} CozyTone */

/** @type {Record<string, CozyTone>} */
export const SPECIES_COZY_PAL = {
  toast_tortoise:         { S: 0x7fb05a, SD: 0x4d7535, SL: 0xeae0ad, A: 0xc98a3c, B: 0xd8442f },
  sushi_seal:             { S: 0x8a98a6, SD: 0x52606e, SL: 0xf0f5fa, A: 0xf68a68, B: 0x24322c },
  taco_tiger:             { S: 0xf08c28, SD: 0x3b2214, SL: 0xfff2d6, A: 0xe89a38, B: 0xd8442f },
  berry_bat:              { S: 0x7d48a6, SD: 0x4c2870, SL: 0xdcb8f2, A: 0x8a48b0, B: 0xd8446e },
  noodle_newt:            { S: 0xe87230, SD: 0x8c3218, SL: 0xffe4a0, A: 0xd8442f, B: 0xf2902a },
  pepper_prawn:           { S: 0xff7656, SD: 0xc23c24, SL: 0xffe4d4, A: 0xff7656, B: 0x3a2a22 },
  hot_chip_hamster:       { S: 0xe6a252, SD: 0xa46424, SL: 0xfff6e6, A: 0xd8442f, B: 0xf2b632 },
  pancake_penguin:        { S: 0x364252, SD: 0x1e2530, SL: 0xfbf7ee, A: 0xe6ac62, B: 0xffa02a },
  benedict_lobster:       { S: 0xd94832, SD: 0x8e2416, SL: 0xffd2ad, A: 0xd94832, B: 0xffd84a },
  pretzel_python:         { S: 0xb6702c, SD: 0x583212, SL: 0xf6e6c6, A: 0xb8742e, B: 0xfffbe8 },
  curry_crab:             { S: 0xd86228, SD: 0x8a3412, SL: 0xfce6c4, A: 0xe8a020, B: 0xd8442f },
  popcorn_porcupine:      { S: 0x7c5438, SD: 0x442a1a, SL: 0xf4e0c2, A: 0xd8442f, B: 0xffe08a },
  yogurt_yeti:            { S: 0xeaf4fc, SD: 0x8cb8d6, SL: 0xffffff, A: 0xdff4ff, B: 0xff5a7a },
  bagel_beaver:           { S: 0x8c5834, SD: 0x4e2e1a, SL: 0xdeb892, A: 0xc98a3c, B: 0xf68a68 },
  bao_bun_badger:         { S: 0x4c5058, SD: 0x24262b, SL: 0xfaf6ec, A: 0xfbf4e6, B: 0xc89a5a },
  donut_dodo:             { S: 0x7c7690, SD: 0x4e4860, SL: 0xebe2f2, A: 0xf48ab0, B: 0xe6ac62 },
  kimchi_chameleon:       { S: 0xe05838, SD: 0x98261a, SL: 0xffe2b8, A: 0xd8442f, B: 0xf2902a },
  waffle_walrus:          { S: 0x9e6442, SD: 0x643b22, SL: 0xdeb694, A: 0xe6ac62, B: 0xffd84a },
  dumpling_armadillo:     { S: 0xc8aa82, SD: 0x886c48, SL: 0xf6ebd8, A: 0xfbf4e6, B: 0xc89a5a },
  lemon_meringue_lynx:    { S: 0xf2ce64, SD: 0xa67a28, SL: 0xfffce8, A: 0xffe04a, B: 0xe6ac62 },
  shakshuka_shark:        { S: 0x5c7c9a, SD: 0x364d64, SL: 0xf2f7fc, A: 0xd8442f, B: 0xffb41e },
  saltwater_taffy_otter:  { S: 0x7e563e, SD: 0x4a2e1e, SL: 0xf0dac6, A: 0xff8ab0, B: 0x9ae8ff },
  croissant_kraken:       { S: 0xc8644e, SD: 0x863628, SL: 0xfadcc4, A: 0xe6ac62, B: 0xffd84a },
  fortune_cookie_fox:     { S: 0xe26c28, SD: 0x482616, SL: 0xfff6e8, A: 0xe6c070, B: 0xd8442f },
  mochi_mammoth:          { S: 0x946048, SD: 0x5a3626, SL: 0xf6dce6, A: 0xffc0dc, B: 0xc8f0c0 },
  gingerbread_golem:      { S: 0xb06a2a, SD: 0x784418, SL: 0xfffbe8, A: 0xb06a2a, B: 0xff5a7a },
  boba_basilisk:          { S: 0x56a658, SD: 0x2c6232, SL: 0xdcf4bc, A: 0xc89a6a, B: 0x2a1e1c },
  iceberg_oyster:         { S: 0xbfe8f4, SD: 0x78b2ca, SL: 0xfffaf6, A: 0xbfe8f4, B: 0xdff4ff },
  churro_cheetah:         { S: 0xedb648, SD: 0x482a14, SL: 0xfff5da, A: 0xe6ac62, B: 0x8a4a1c },
  granola_goat:           { S: 0xc8a274, SD: 0x6c4c2e, SL: 0xfaf2e2, A: 0xc89a4a, B: 0xd8442f },
  breakfast_burrito_boar: { S: 0x7c5238, SD: 0x442a1a, SL: 0xc8a080, A: 0xd89a5a, B: 0xd8442f },
  caesar_salamander:      { S: 0x46543a, SD: 0xe8b22e, SL: 0xd8e4a2, A: 0x7fc24a, B: 0xe6ac62 },
  cucumber_cobra:         { S: 0x549842, SD: 0x2c5c22, SL: 0xdff2c2, A: 0x4f9a3a, B: 0x9fd870 },
  avocado_axolotl:        { S: 0xffb6c8, SD: 0xdc6888, SL: 0xfff2f6, A: 0x7fc24a, B: 0xff8fb0 },
  herb_hare:              { S: 0xc69e6c, SD: 0x7c5a36, SL: 0xfbf3e6, A: 0x6fb04a, B: 0xe6c070 },
  green_juice_goose:      { S: 0xf6f4ec, SD: 0xc4beb0, SL: 0xffffff, A: 0x7fc24a, B: 0xffa02a },
  caprese_capybara:       { S: 0xb67e48, SD: 0x6e4624, SL: 0xe8caa4, A: 0xd8442f, B: 0x6fb04a },
  vinaigrette_viper:      { S: 0xb4ca48, SD: 0x6e2636, SL: 0xf2f8ca, A: 0xdff0c0, B: 0x8a2a3a },
  kelp_koala:             { S: 0x7c8890, SD: 0x4c565e, SL: 0xf2f4f2, A: 0x2f6a4a, B: 0x6fb08a },
  melon_mint_mantis:      { S: 0x78d876, SD: 0x3c8a46, SL: 0xe0fce2, A: 0x7fe0a0, B: 0xff8a7a },
  coconut_shrimp_sheep:   { S: 0x4c3e36, SD: 0x2c221e, SL: 0xeaded2, A: 0xfffbe8, B: 0xff9a7a },
  crab_cake_caterpillar:  { S: 0xf0b238, SD: 0xb4661e, SL: 0xfff3d0, A: 0xd89a4a, B: 0xd8442f },
  pico_de_gallo_gecko:    { S: 0x78ce4e, SD: 0xd8442f, SL: 0xeef8c8, A: 0xd8442f, B: 0x8fd05a },
};

const GIRAFFE = { S: 0xeba844, SD: 0x623418, SL: 0xfff3d8, A: 0xe69c42, B: 0xd83246 };
const POULTRY = { S: 0xd8863c, SD: 0x743418, SL: 0xfff0d8, A: 0xd8442f, B: 0xffc838 };

/** Explicit per-part Cozy palettes for non-SPEC creatures and standalone culinary frames. @type {Record<string, CozyTone>} */
export const PART_COZY_PAL = {
  head_giraffe:  GIRAFFE,
  core_parfait:  GIRAFFE,
  legs_tripod:   GIRAFFE,
  head_frog:     { S: 0x6ebc48, SD: 0x3b7826, SL: 0xe8f6c4, A: 0x7ac850, B: 0xf49ab4 },
  head_owl:      { S: 0xa87648, SD: 0x5c3a20, SL: 0xfaf0dc, A: 0xe6ac62, B: 0xd88832 },
  head_ram:      { S: 0xb0987c, SD: 0x624e3a, SL: 0xf8f0e2, A: 0xb8742e, B: 0xfffbe8 },
  head_rhino:    { S: 0x848e98, SD: 0x505862, SL: 0xd8e0e6, A: 0xf48ab0, B: 0xe6ac62 },
  head_rooster:  POULTRY,
  legs_ostrich:  POULTRY,
  head_toque:       { S: 0xf4e8d4, SD: 0x9c7248, SL: 0xffffff, A: 0xfffaf0, B: 0xd8442f },
  head_kettle:      { S: 0xd68438, SD: 0x7c441c, SL: 0xffe8b8, A: 0xd88838, B: 0xd8442f },
  head_cloche:      { S: 0x484e5c, SD: 0x282c36, SL: 0xf2b838, A: 0x4a5060, B: 0xf0b83a },
  head_espresso:    { S: 0xd8e2ea, SD: 0x5c3824, SL: 0xffffff, A: 0xdce6ee, B: 0x6e3c22 },
  head_cruet:       { S: 0xc89a5a, SD: 0x5a3e28, SL: 0xfffaf2, A: 0xfffaf0, B: 0x463830 },
  head_brulee:      { S: 0xfbeec8, SD: 0x9e5820, SL: 0xfffaf0, A: 0xe69c38, B: 0x5cc8ff },
  head_colander:    { S: 0xe8b844, SD: 0x8c621c, SL: 0xfff4c8, A: 0xefc048, B: 0xd8442f },
  head_sorbet:      { S: 0xe2eef6, SD: 0x7ca6be, SL: 0xffffff, A: 0x8ff5d8, B: 0xff8ab8 },
  head_angler:      { S: 0x58487e, SD: 0x32264e, SL: 0xe4d4f8, A: 0xff8ab8, B: 0xffd86a },
  head_hammer:      { S: 0x6a8e82, SD: 0x3c5850, SL: 0xebf6ee, A: 0x9ce06c, B: 0xf7a8b8 },
  head_toucan:      { S: 0x2e323c, SD: 0x181a22, SL: 0xffe484, A: 0xe29a3c, B: 0xd83c48 },
  head_triceratops: { S: 0xc88e42, SD: 0x784c1e, SL: 0xffeab8, A: 0xf0b438, B: 0xd8442f },
  core_waffle:   { S: 0x7e5438, SD: 0x462b1a, SL: 0xf2dfc4, A: 0xe6ac62, B: 0x8a4a1c },
  core_dumpling: { S: 0x303238, SD: 0x181a1e, SL: 0xfbf6ec, A: 0xfbf4e6, B: 0x5fb044 },
  core_light:    SPECIES_COZY_PAL.sushi_seal,
  core_heavy:    SPECIES_COZY_PAL.toast_tortoise,
  core_reactor:  SPECIES_COZY_PAL.noodle_newt,
  legs_quad:     SPECIES_COZY_PAL.benedict_lobster,
  arms_shield:   { S: 0xd8a268, SD: 0x8e5c30, SL: 0xfff2dc, A: 0xd8442f, B: 0xe6ac62 },
  arms_mitt:     { S: 0xd8442f, SD: 0x98281a, SL: 0xfff4e6, A: 0xd8442f, B: 0xfffbe8 },
  arms_cannoli:  { S: 0xc98a46, SD: 0x825022, SL: 0xfff8ea, A: 0xe6ac62, B: 0xc92a3e },
  legs_tread:    { S: 0xc68b48, SD: 0x7c4e22, SL: 0xf8e6c4, A: 0xc98a3c, B: 0xd8442f },
  legs_hover:    { S: 0xd89848, SD: 0x8a5220, SL: 0xfff2d6, A: 0xe6ac62, B: 0xd8442f },
  legs_ball:     { S: 0xb85838, SD: 0x78301c, SL: 0xf6dcc4, A: 0xd8442f, B: 0xf6dc96 },
  legs_rotor:    { S: 0xb87c4c, SD: 0x744828, SL: 0xf4e4ce, A: 0xd89054, B: 0xd8442f },
  legs_screw:     { S: 0xd8553a, SD: 0x8c321c, SL: 0xfff4dc, A: 0xf2be42, B: 0x5da83c },
  legs_lazysusan: { S: 0x9c2e22, SD: 0x5a1a14, SL: 0xfff6e8, A: 0xf2be42, B: 0x6ec488 },
  legs_roller:    { S: 0xd8442f, SD: 0x8a5224, SL: 0xfff6e6, A: 0xe6ac62, B: 0xf6d88c },
  legs_skillet:   { S: 0xc85a2e, SD: 0x38343c, SL: 0xfff3d6, A: 0xffe066, B: 0x5da83c },
  legs_hotpot:    { S: 0xa8281e, SD: 0x5c1812, SL: 0xfff6e8, A: 0xf2be42, B: 0xd87432 },
  legs_waffle:    { S: 0xd8442f, SD: 0x3c3842, SL: 0xfff4dc, A: 0xeba844, B: 0xffe270 },
  legs_zamboni:   { S: 0x7ed8c8, SD: 0x3a6c64, SL: 0xfff8ec, A: 0xf0688c, B: 0x5ec8f2 },
  legs_tesla:     { S: 0xd87a34, SD: 0x3868b8, SL: 0xfff9f0, A: 0xf4c44e, B: 0x7ee8ff },
  legs_mortar:     { S: 0x56525c, SD: 0x2c2a32, SL: 0xfff7e8, A: 0x74c248, B: 0xd8442f },
  legs_paddleboat: { S: 0xc85e24, SD: 0x6e3818, SL: 0xfff9ee, A: 0xf2b83a, B: 0x68b842 },
  legs_clockwork:  { S: 0xd83c2e, SD: 0x88241c, SL: 0xfff7e6, A: 0xf0b232, B: 0xe4edf4 },
  legs_trolley:    { S: 0x6e2820, SD: 0x3e1612, SL: 0xfff8ec, A: 0xf2b83a, B: 0xc8322b },
};

/** Default Cozy enamel colours for general kitchen utensils, packs and garnishes by food trait. @type {Record<string, { A: number, B: number }>} */
const TRAIT_ENAMEL = {
  spicy:       { A: 0xd8482f, B: 0xf2b632 },
  sweet:       { A: 0xf08ab4, B: 0xfff2d6 },
  breakfast:   { A: 0xe29c48, B: 0xd8553a },
  bakery:      { A: 0xc98a46, B: 0xfff4e0 },
  snack:       { A: 0xebb038, B: 0xd8482f },
  street_food: { A: 0xc86442, B: 0xf6dc96 },
  ocean:       { A: 0x58a8c4, B: 0xff8a6a },
  fresh:       { A: 0x6cb854, B: 0xf4dc68 },
};

const KITCHEN_DEFAULT = { S: 0x7fb05a, SD: 0x4d7535, SL: 0xeae0ad, A: 0xd87a42, B: 0xf2b632, G: 0xffe07a };

/**
 * Resolve the fixed Cozy palette for a part `id`, inheriting creature hide tones from `fallback` when a general
 * utensil/pack/flair has no species of its own, while never reading player custom paint.
 * @param {string | null | undefined} id
 * @param {Record<string, any>} fallback
 * @returns {Record<string, any>}
 */
export function cozyPartPal(id, fallback) {
  const p = id ? PARTS[id] : null;
  const sp = p && p.species ? SPECIES_COZY_PAL[p.species] : null;
  const tone = (id && PART_COZY_PAL[id]) || sp;
  if (tone) {
    return {
      ...fallback,
      _cozy: true,
      S: tone.S, SD: tone.SD, SL: tone.SL,
      P: tone.S, PD: tone.SD, PL: tone.SL,
      A: tone.A, B: tone.B,
      G: tone.G ?? 0xffe07a,
    };
  }
  const tr = p && p.traits && p.traits[0] ? TRAIT_ENAMEL[p.traits[0]] : null;
  const S = fallback.S ?? KITCHEN_DEFAULT.S, SD = fallback.SD ?? KITCHEN_DEFAULT.SD, SL = fallback.SL ?? KITCHEN_DEFAULT.SL;
  const A = tr ? tr.A : (fallback.A ?? KITCHEN_DEFAULT.A), B = tr ? tr.B : (fallback.B ?? KITCHEN_DEFAULT.B);
  return { ...fallback, _cozy: true, S, SD, SL, P: S, PD: SD, PL: SL, A, B, G: 0xffe07a };
}
