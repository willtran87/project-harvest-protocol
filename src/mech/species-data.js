// @ts-check
// Species roster: compact specs that drive the generic head / body / limb / weapon / back builders,
// plus trait tags, set bonuses, evolution tiers and one pilot per species.
// REF (names, traits, rarity, forms) is generated from the reference roster.
import { REF } from './species-ref.js';
import { growCost } from '../data/economy.js';

const W = 0xfffbe8;
// h: sk [w,h,len] skull, sn [r0,r1,len,flat] snout, beak [r,len,colour], ears [kind,size,tilt], horns, x [feature flags], hat [kind,c1,c2,c3], skin (fixed colour)
// c: shape, w,h,d, c [main, trim, top], top (topping kind).  a: T tank, D damage, S support, F fast.
export const SPEC = {
  sushi_seal: { s: 'seal', a: 'D', c: { shape: 'roll', w: 1.5, h: 0.9, d: 1.1, c: [0xfbf4e6, 0x1f2a24, 0xff8a6a], top: 'slab' } },
  noodle_newt: { s: 'newt', a: 'S', c: { shape: 'bowl', w: 1.6, h: 0.9, d: 1.2, c: [0xd8442f, 0xf2902a, 0xf6dc96], top: 'noodle' } },
  caesar_salamander: { s: 'salamander', a: 'S', c: { shape: 'bowl', w: 1.6, h: 0.8, d: 1.2, c: [0xc89a5a, 0x8fd05a, 0xe6ac62], top: 'leaf' } },
  shakshuka_shark: { s: 'shark', a: 'D', c: { shape: 'pan', w: 1.7, h: 0.6, d: 1.3, c: [0x3a3a40, 0xd8442f, W], top: 'egg' } },
  pepper_prawn: { s: 'prawn', a: 'F', h: { sk: [0.7, 0.6, 0.9], sn: [0.22, 0.1, 0.5, 0.8], x: ['stalk', 'ant'], hat: ['jar', 0x3a2a22, 0xc0c4cc] }, c: { shape: 'drum', w: 1.3, h: 1.0, d: 1.0, c: [0xff7a5a, 0xffb09a, 0x3a2a22], top: 'seeds' } },
  hot_chip_hamster: { s: 'hamster', a: 'D', h: { sk: [0.9, 0.8, 0.74], sn: [0.2, 0.14, 0.2, 0.8], ears: ['round', 0.24, -0.5], x: ['cheek', 'whisk'], hat: ['chip', 0xf2b632, 0xffd84a, 0xd8442f] }, c: { shape: 'box', w: 1.4, h: 1.1, d: 0.9, c: [0xd8442f, 0xffd84a, 0xf2b632], top: 'chips' } },
  green_juice_goose: { s: 'goose', a: 'D', h: { sk: [0.6, 0.56, 0.74], beak: [0.14, 0.4, 0xffa02a], x: ['neckLong'], hat: ['leaf', 0x8fd05a, 0x6fb04a] }, c: { shape: 'bottle', w: 1.2, h: 1.3, d: 1.0, c: [0x8fd05a, W, 0x6fb04a], top: 'straw' } },
  cucumber_cobra: { s: 'cobra', a: 'S', h: { sk: [0.62, 0.5, 0.84], sn: [0.24, 0.1, 0.5, 0.76], x: ['hood', 'tongue'], hat: ['slices', 0x9fd870, 0x4f9a3a] }, c: { shape: 'roll', w: 1.5, h: 0.9, d: 1.0, c: [0x4f9a3a, 0x9fd870, 0xdff0c0], top: 'slices' } },
  kelp_koala: { s: 'koala', a: 'T', h: { sk: [0.96, 0.86, 0.76], sn: [0.2, 0.17, 0.16, 0.9], ears: ['round', 0.36, -0.7], hat: ['wrap', 0x2f6a4a, 0x6fb08a] }, c: { shape: 'ball', w: 1.4, h: 1.2, d: 1.2, c: [0x2f6a4a, 0x6fb08a, 0xfbf4e6], top: 'leaf' } },
  pico_de_gallo_gecko: { s: 'gecko', a: 'D', h: { sk: [0.84, 0.56, 0.9], sn: [0.26, 0.18, 0.3, 0.7], x: ['bulge'], hat: ['bowl', 0xc89a5a, 0xd8442f, 0x8fd05a] }, c: { shape: 'bowl', w: 1.5, h: 0.8, d: 1.2, c: [0x3a3a40, 0xd8442f, 0x8fd05a], top: 'chunks' } },
  pancake_penguin: { s: 'penguin', a: 'S', h: { sk: [0.84, 0.86, 0.76], beak: [0.13, 0.3, 0xffa02a], x: ['bib'], hat: ['stack', 0xe6ac62, 0xd09050, 0xffd84a] }, c: { shape: 'stack', w: 1.5, h: 1.1, d: 1.2, c: [0xe6ac62, 0xd09050, 0xffd84a], top: 'drips' } },
  pretzel_python: { s: 'python', a: 'S', h: { sk: [0.66, 0.5, 0.9], sn: [0.26, 0.14, 0.44, 0.72], x: ['tongue'], hat: ['ring', 0xb8742e, W] }, c: { shape: 'coil', w: 1.5, h: 1.0, d: 1.1, c: [0xb8742e, 0x8a5220, W], top: 'seeds' } },
  curry_crab: { s: 'crab', a: 'T', h: { sk: [1.0, 0.5, 0.7], x: ['stalk', 'mand'], hat: ['bowl', 0xc0c4cc, 0xe8a020, 0xd8442f] }, c: { shape: 'bowl', w: 1.7, h: 0.9, d: 1.3, c: [0xb06a2a, 0xe8a020, 0xfbf4e6], top: 'chunks' } },
  popcorn_porcupine: { s: 'porcupine', a: 'D', h: { sk: [0.8, 0.72, 0.8], sn: [0.24, 0.14, 0.36, 0.8], ears: ['round', 0.2, -0.5], x: ['quill'], hat: ['pop', W, 0xffe08a] }, c: { shape: 'drum', w: 1.4, h: 1.1, d: 1.1, c: [0xd8442f, W, 0xffe08a], top: 'pop' } },
  yogurt_yeti: { s: 'yeti', a: 'T', h: { sk: [1.0, 0.9, 0.8], sn: [0.3, 0.24, 0.2, 0.8], horns: 'spike', x: ['ruff', 'fang'], hat: ['scoop', W, 0xff8ab0, 0xd8442f] }, c: { shape: 'bottle', w: 1.5, h: 1.2, d: 1.2, c: [0xdff4ff, W, 0xff5a7a], top: 'scoop' } },
  donut_dodo: { s: 'dodo', a: 'F', h: { sk: [0.8, 0.8, 0.74], beak: [0.2, 0.46, 0xe8c060], x: ['hook'], hat: ['ring', 0xe6ac62, 0xf48ab0] }, c: { shape: 'ring', w: 1.6, h: 1.0, d: 1.2, c: [0xe6ac62, 0xf48ab0, W], top: 'seeds' } },
  herb_hare: { s: 'hare', a: 'F', h: { sk: [0.74, 0.7, 0.8], sn: [0.2, 0.14, 0.26, 0.8], ears: ['long', 0.84, -0.14], x: ['whisk'], hat: ['leaf', 0x6fb04a, 0x8fd05a] }, c: { shape: 'slab', w: 1.5, h: 0.9, d: 1.1, c: [0xe6c070, 0xc89a4a, 0x6fb04a], top: 'leaf' } },
  melon_mint_mantis: { s: 'mantis', a: 'D', h: { sk: [0.7, 0.6, 0.6], x: ['bulge', 'ant', 'mand'], hat: ['leaf', 0x7fe0a0, 0x4fb878] }, c: { shape: 'ball', w: 1.3, h: 1.2, d: 1.1, c: [0x8fd870, 0x4f9a3a, 0xff8a7a], top: 'slices' } },
  crab_cake_caterpillar: { s: 'caterpillar', a: 'T', h: { sk: [0.84, 0.8, 0.7], x: ['ant', 'mand'], hat: ['slab', 0xd89a4a, W] }, c: { shape: 'stack', w: 1.4, h: 1.2, d: 1.2, c: [0xd89a4a, 0xb8742e, W], top: 'leaf' } },
  kimchi_chameleon: { s: 'chameleon', a: 'S', h: { sk: [0.8, 0.76, 0.9], sn: [0.26, 0.16, 0.4, 0.8], x: ['bulge', 'tongue', 'crest'], hat: ['jar', 0xd8442f, W] }, c: { shape: 'drum', w: 1.3, h: 1.2, d: 1.1, c: [0xdff4ff, 0xd8442f, 0xf2902a], top: 'chunks' } },
  waffle_walrus: { s: 'walrus', a: 'T', h: { sk: [1.0, 0.86, 0.86], sn: [0.4, 0.34, 0.3, 0.8], horns: 'tusk', x: ['whisk'], hat: ['slab', 0xe6ac62, 0xffd84a] }, c: { shape: 'box', w: 1.6, h: 1.1, d: 1.0, c: [0xe6ac62, 0xc88a42, 0x8a4a1c], top: 'drips' } },
  dumpling_armadillo: { s: 'armadillo', a: 'S', h: { sk: [0.74, 0.64, 0.9], sn: [0.24, 0.12, 0.5, 0.8], ears: ['leaf', 0.3, -0.3], x: ['plates'], hat: ['stack', 0xfbf4e6, 0xe8dcc0, 0xc89a5a] }, c: { shape: 'dome', w: 1.6, h: 1.1, d: 1.3, c: [0xfbf4e6, 0xc89a5a, 0xe8dcc0], top: 'pleat' } },
  lemon_meringue_lynx: { s: 'lynx', a: 'D', h: { sk: [0.86, 0.78, 0.78], sn: [0.24, 0.16, 0.24, 0.8], ears: ['tuft', 0.44, -0.3], x: ['ruff', 'whisk'], hat: ['scoop', W, 0xfff0a0, 0xffd84a] }, c: { shape: 'dome', w: 1.6, h: 0.9, d: 1.3, c: [0xffe04a, 0xe6ac62, W], top: 'peaks' } },
  saltwater_taffy_otter: { s: 'otter', a: 'S', h: { sk: [0.8, 0.7, 0.8], sn: [0.26, 0.18, 0.24, 0.8], ears: ['round', 0.16, -0.6], x: ['whisk'], hat: ['wrap', 0xff8ab0, 0x9ae8ff] }, c: { shape: 'roll', w: 1.5, h: 0.9, d: 1.0, c: [0xff8ab0, 0x9ae8ff, W], top: 'twist' } },
  coconut_shrimp_sheep: { s: 'sheep', a: 'D', h: { sk: [0.8, 0.74, 0.84], sn: [0.26, 0.18, 0.3, 0.8], ears: ['leaf', 0.3, -1.2], horns: 'curl', x: ['wool'], hat: ['pop', W, 0xf0e0c0] }, c: { shape: 'ball', w: 1.5, h: 1.2, d: 1.2, c: [W, 0x8a5a2a, 0xff9a7a], top: 'fur' } },
  croissant_kraken: { s: 'kraken', a: 'S', h: { sk: [0.9, 1.1, 0.8], x: ['bulge', 'tent'], hat: ['roll', 0xe6ac62, 0xc88a42] }, c: { shape: 'coil', w: 1.6, h: 1.0, d: 1.2, c: [0xe6ac62, 0xc88a42, 0xffd84a], top: 'none' } },
  fortune_cookie_fox: { s: 'fox', a: 'S', h: { sk: [0.74, 0.66, 0.8], sn: [0.22, 0.1, 0.44, 0.8], ears: ['tuft', 0.5, -0.24], x: ['whisk'], hat: ['slab', 0xe6c070, W] }, c: { shape: 'ball', w: 1.4, h: 1.1, d: 1.1, c: [0xe6c070, 0xc89a4a, W], top: 'slip' } },
  mochi_mammoth: { s: 'mammoth', a: 'T', h: { sk: [1.06, 1.0, 0.86], ears: ['leaf', 0.56, -0.9], horns: 'tusk', x: ['trunk', 'ruff'], hat: ['scoop', 0xffc0dc, 0xc8f0c0, W] }, c: { shape: 'ball', w: 1.7, h: 1.3, d: 1.4, c: [0xffc0dc, W, 0xc8f0c0], top: 'dust' } },
  gingerbread_golem: { s: 'golem', a: 'T', h: { sk: [0.9, 0.9, 0.6], skin: 0xb06a2a, x: ['icing', 'boxhead'], hat: ['slab', 0xb06a2a, W] }, c: { shape: 'slab', w: 1.6, h: 1.2, d: 0.9, c: [0xb06a2a, W, 0xff5a7a], top: 'buttons' } },
  iceberg_oyster: { s: 'oyster', a: 'S', h: { sk: [1.0, 0.5, 0.9], skin: 0xbfe8f4, x: ['shell', 'pearl'], hat: ['none'] }, c: { shape: 'bowl', w: 1.6, h: 0.8, d: 1.3, c: [0xbfe8f4, 0xdff4ff, W], top: 'pearl' } },
  granola_goat: { s: 'goat', a: 'F', h: { sk: [0.74, 0.74, 0.9], sn: [0.24, 0.16, 0.4, 0.8], ears: ['leaf', 0.3, -1.3], horns: 'spike', x: ['beard'], hat: ['slab', 0xc89a4a, 0x8a5a2a] }, c: { shape: 'box', w: 1.5, h: 1.0, d: 0.9, c: [0xc89a4a, 0x8a5a2a, 0xd8442f], top: 'seeds' } },
  vinaigrette_viper: { s: 'viper', a: 'D', h: { sk: [0.6, 0.46, 0.9], sn: [0.24, 0.1, 0.5, 0.7], x: ['tongue', 'fang'], hat: ['leaf', 0x6fb04a, 0x8a2a3a] }, c: { shape: 'bottle', w: 1.2, h: 1.3, d: 1.0, c: [0xdff0c0, 0x8a2a3a, 0xc0c4cc], top: 'none' } },
};

// Signature limbs. k = builder kind.
export const ARMS = [
  { id: 'arms_pincer', sp: 'pepper_prawn', k: 'pincer', n: ['Prawn Pincers', 'NIPPER Arms'], d: ['Small, quick, and they do pinch.', 'Light pincers. Fast cycling, light plating.'], st: { armor: 130, weight: 70, power: 70, rof: 1.2, spread: 0.95, melee: 1.1 } },
  { id: 'arms_wing', sp: 'green_juice_goose', k: 'wing', n: ['Goose Wings', 'PINION Arms'], d: ['Big flappy wings. Honk.', 'Winged mounts. Very steady at range.'], st: { armor: 140, weight: 75, power: 75, rof: 1.05, spread: 0.6, melee: 0.9 } },
  { id: 'arms_flipper', sp: 'pancake_penguin', k: 'flipper', n: ['Penguin Flippers', 'PADDLE Arms'], d: ['Slap, slap, slap.', 'Broad paddles. Sturdy with a strong melee.'], st: { armor: 220, weight: 105, power: 60, rof: 0.98, spread: 0.85, melee: 1.35 } },
  { id: 'arms_fist', sp: 'yogurt_yeti', k: 'fist', n: ['Yeti Mitts', 'AVALANCHE Arms'], d: ['Fists like snowballs. Big snowballs.', 'Huge fists. The heaviest melee; slow cycling.'], st: { armor: 280, weight: 140, power: 80, rof: 0.9, spread: 0.9, melee: 1.7 } },
  { id: 'arms_scythe', sp: 'melon_mint_mantis', k: 'scythe', n: ['Mantis Scythes', 'REAPER Arms'], d: ['Folded neatly, until they are not.', 'Blade arms. Fast and precise, thin armour.'], st: { armor: 120, weight: 70, power: 90, rof: 1.22, spread: 0.7, melee: 1.5 } },
  { id: 'arms_ribbon', sp: 'saltwater_taffy_otter', k: 'ribbon', n: ['Taffy Ribbons', 'TETHER Arms'], d: ['Stretchy, stripy, sticky.', 'Elastic mounts. Balanced and quick.'], st: { armor: 160, weight: 80, power: 70, rof: 1.14, spread: 0.85, melee: 1.1 } },
  { id: 'arms_tentacle', sp: 'croissant_kraken', k: 'tentacle', n: ['Kraken Tentacles', 'ABYSS Arms'], d: ['Layer upon buttery layer of grab.', 'Tentacle mounts. Strong all round, heavy.'], st: { armor: 240, weight: 125, power: 95, rof: 1.12, spread: 0.8, melee: 1.3 } },
  { id: 'arms_slab', sp: 'gingerbread_golem', k: 'slab', n: ['Gingerbread Arms', 'SLAB Arms'], d: ['Iced on. Surprisingly solid.', 'Flat slab arms. Maximum armour.'], st: { armor: 320, weight: 150, power: 55, rof: 0.92, spread: 1.0, melee: 1.3 } },
  // ---- arms that decide how weapons HANDLE (the mechanic of each is its limb signature, limb-sigs.js; run by game/framefx.js) ----
  { id: 'arms_twin', sp: 'hot_chip_hamster', k: 'scoop', n: ['Chip Scoops', 'SALVO Arms'], d: ['Two scoops that move as one. Best with both hands busy.', 'Linked mounts. Both triggers together fire as a pair that hits harder and runs hotter.'], st: { armor: 170, weight: 95, power: 80, rof: 1.0, spread: 1.0, melee: 1.0 } },
  { id: 'arms_paw', sp: 'fortune_cookie_fox', k: 'quickpaw', n: ['Fox Paws', 'RELAY Arms'], d: ['Left, right, left, right. Never both at once, never a pause.', 'Alternating mounts. Both triggers together take turns: faster and much cooler.'], st: { armor: 130, weight: 65, power: 75, rof: 1.02, spread: 0.95, melee: 1.0 } },
  { id: 'arms_trunk', sp: 'mochi_mammoth', k: 'trunk', n: ['Mammoth Trunks', 'PILEDRIVER Arms'], d: ['Winds right back and lets go all at once. Hold, then release.', 'Charging mounts. Hold a trigger to charge, release for one shot worth the wait and a quarter more.'], st: { armor: 300, weight: 150, power: 85, rof: 0.95, spread: 0.8, melee: 1.4 } },
  { id: 'arms_pad', sp: 'pico_de_gallo_gecko', k: 'pad', n: ['Gecko Pads', 'SWITCH Arms'], d: ['Sticky pads that like a change. Swap hands often.', 'Switching mounts. A weapon rested while the other works comes back hitting much harder.'], st: { armor: 150, weight: 75, power: 70, rof: 1.1, spread: 0.9, melee: 1.1 } },
  { id: 'arms_lynx', sp: 'lemon_meringue_lynx', k: 'rake', n: ['Lynx Rakes', 'RAKE Arms'], d: ['One, two, and the third one really counts.', 'Combo mounts. Every third melee swing in a row is a finisher.'], st: { armor: 150, weight: 80, power: 80, rof: 1.1, spread: 0.9, melee: 1.45 } },
  { id: 'arms_buckler', sp: 'curry_crab', k: 'buckler', n: ['Crab Bucklers', 'RIPOSTE Arms'], d: ['A little round lid on each arm. Flick it up at the right moment and whatever was coming goes back.', 'Buckler mounts. A fresh trigger pull is also a parry: time it and the hit is returned.'], st: { armor: 260, weight: 125, power: 60, rof: 0.96, spread: 0.95, melee: 1.3 } },
  { id: 'arms_tongue', sp: 'kimchi_chameleon', k: 'lash', n: ['Chameleon Lashers', 'GRAPPLE Arms'], d: ['A long sticky reach. Whoever it lands on comes to you.', 'Grapple mounts. Every few seconds a hit yanks a distant light hostile to you.'], st: { armor: 150, weight: 85, power: 90, rof: 1.05, spread: 0.85, melee: 1.2 } },
  { id: 'arms_hare', sp: 'herb_hare', k: 'thumper', n: ['Hare Thumpers', 'FAN Arms'], d: ['Thump, thump, thump. Tap for it; it sulks if you hold.', 'Fanning mounts. Tapping the trigger fires much faster than holding it.'], st: { armor: 120, weight: 60, power: 70, rof: 1.0, spread: 1.1, melee: 0.9 } },
  { id: 'arms_crank', sp: 'donut_dodo', k: 'crank', n: ['Dodo Cranks', 'WINDUP Arms'], d: ['Slow to get going. Keep winding and it fairly flies.', 'Winding mounts. Sustained fire speeds up and loosens; letting go loses it.'], st: { armor: 170, weight: 95, power: 90, rof: 1.0, spread: 1.0, melee: 1.0 } },
  { id: 'arms_quill', sp: 'popcorn_porcupine', k: 'quill', n: ['Quill Launchers', 'BURST Arms'], d: ['Three at a time, then a breath.', 'Burst mounts. Weapons fire in threes that land together.'], st: { armor: 160, weight: 85, power: 85, rof: 1.04, spread: 0.9, melee: 1.0 } },
  { id: 'arms_grip', sp: 'kelp_koala', k: 'grip', n: ['Koala Grips', 'TRACKER Arms'], d: ['Holds on to whoever you point near and does not let go. Not quick about it.', 'Tracking mounts. Shots go to the hostile nearest your cursor. Slow cycling.'], st: { armor: 240, weight: 120, power: 70, rof: 0.88, spread: 0.7, melee: 1.1 } },
  { id: 'arms_tusk', sp: 'waffle_walrus', k: 'tuskbrace', n: ['Walrus Braces', 'TWO-HAND Arms'], d: ['Both arms to one job. Do one thing at a time and do it properly.', 'Bracing mounts. One weapon fired alone hits much harder and steadier; both together are weaker.'], st: { armor: 290, weight: 145, power: 65, rof: 0.94, spread: 0.9, melee: 1.5 } },
  { id: 'arms_mortar', sp: 'shakshuka_shark', k: 'mortar', n: ['Skillet Lobbers', 'ARTILLERY Cradles'], d: ['Cast-iron pans for tossing big bowls right over the counter.', 'Elevated cradles. Lobbed shells travel faster and burst wider; direct ranged mounts cycle slower.'], st: { armor: 270, weight: 135, power: 75, rof: 0.98, spread: 0.9, melee: 1.25 } },
  { id: 'arms_siphon', sp: 'boba_basilisk', k: 'siphon', n: ['Boba Sleeves', 'CONDUIT Arms'], d: ['Wide straws for a steady pour, with a cool puff at the end.', 'Pressurised conduits. Continuous beams and flames build output and reach, then vent on release.'], st: { armor: 180, weight: 90, power: 95, rof: 1.0, spread: 0.9, melee: 1.0 } },
  { id: 'arms_duelist', sp: 'breakfast_burrito_boar', k: 'duelist', n: ['Foil Bracers', 'COMBINED Arms'], d: ['Two different styles in your hands: one sets the table, the other clears it.', 'Cross-fed mounts. With two different weapon kinds fitted, hits from one empower and cool the other.'], st: { armor: 210, weight: 105, power: 80, rof: 1.04, spread: 0.92, melee: 1.2 } },
  { id: 'arms_shell', sp: 'iceberg_oyster', k: 'shell', n: ['Oyster Clasps', 'AEGIS Valves'], d: ['Chilled half-shells. Steady as ice while the glaze holds.', 'Cryo-valves. Spread is halved while your ward holds, and hits periodically chill.'], st: { armor: 280, weight: 130, power: 75, rof: 0.96, spread: 0.85, melee: 1.15 } },
  { id: 'arms_frill', sp: 'avocado_axolotl', k: 'frill', n: ['Avocado Cuffs', 'BIO-VENT Arms'], d: ['Breezy gill cuffs. Keep moving to stay cool, and a big sigh mends you.', 'Radiator cuffs. Faster cooling on the move; venting restores ward and mends hull.'], st: { armor: 190, weight: 85, power: 75, rof: 1.04, spread: 0.92, melee: 1.05 } },
  { id: 'arms_fang', sp: 'vinaigrette_viper', k: 'fang', n: ['Vinaigrette Coils', 'INFUSER Arms'], d: ['A sharp splash for anyone already seasoned, and the neighbour gets a drop too.', 'Infuser mounts. Extra damage to status-afflicted hostiles, and defeating one splashes a status nearby.'], st: { armor: 165, weight: 80, power: 85, rof: 1.08, spread: 0.88, melee: 1.15 } },
];
const DASH = { type: 'boost', speed: 27, time: 0.22, cost: 27, cd: 0.9 };
// roll: a tucked tumble that shrugs off half of what hits it. glide: a long low hop that clears gaps and hazards.
const ROLL = { type: 'roll', speed: 25, time: 0.42, cost: 26, cd: 1.0 }, GLIDE = { type: 'glide', speed: 19, time: 0.95, cost: 30, cd: 1.5 };
export const LEGS = [
  { id: 'legs_flipper', sp: 'sushi_seal', k: 'flipper', n: ['Flipper Scoot', 'SLIDE Chassis'], d: ['Belly down, flippers out, off we go.', 'Low sliding chassis. Stable and quick to turn.'], st: { armor: 280, weight: 0, power: 0, load: 540, speed: 8.4, accel: 50, turn: 9, dash: { ...DASH, speed: 30 } } },
  { id: 'legs_waddle', sp: 'pancake_penguin', k: 'waddle', n: ['Penguin Waddle', 'TOBOGGAN Chassis'], d: ['Short legs. Great dignity.', 'Short stout legs. Carries a lot, moves steadily.'], st: { armor: 320, weight: 0, power: 0, load: 620, speed: 7.4, accel: 40, turn: 8, dash: DASH } },
  { id: 'legs_paddle', sp: 'bagel_beaver', k: 'paddle', n: ['Beaver Paddle', 'DAM Chassis'], d: ['Sturdy feet and a tail that means business.', 'Braced biped with a counterweight tail.'], st: { armor: 300, weight: 0, power: 0, load: 580, speed: 8.2, accel: 44, turn: 7.5, dash: DASH } },
  { id: 'legs_hopper', sp: 'herb_hare', k: 'hopper', n: ['Hare Hoppers', 'BOUND Chassis'], d: ['Long feet, longer jumps.', 'Spring legs. Very fast, light load.'], st: { armor: 190, weight: 0, power: 0, load: 430, speed: 10.4, accel: 58, turn: 9.5, dash: { type: 'jump', speed: 24, time: 0.5, cost: 30, cd: 1.1 } } },
  { id: 'legs_pillar', sp: 'mochi_mammoth', k: 'pillar', n: ['Mammoth Pillars', 'COLOSSUS Chassis'], d: ['Four legs like tree trunks.', 'Four pillar legs. Among the heaviest loads of any walker; slow.'], st: { armor: 440, weight: 0, power: 0, load: 760, speed: 6.6, accel: 32, turn: 6, dash: { type: 'ram', speed: 22, time: 0.4, cost: 32, cd: 1.4 } } },
  { id: 'legs_tentacle', sp: 'croissant_kraken', k: 'tentacle', n: ['Kraken Crawl', 'ABYSS Chassis'], d: ['Four tentacles, all with opinions.', 'Four tentacle legs. Strong load and sharp turning.'], st: { armor: 340, weight: 0, power: 0, load: 640, speed: 7.8, accel: 56, turn: 11, dash: DASH } },
  // --- running gear that is not walking legs (built in legs-new.js; `k` picks the builder, the rest are its options) ---
  { id: 'legs_hotwheel', sp: 'hot_chip_hamster', k: 'ring', n: ['Chip Wheel', 'KETTLEFIRE Wheel'], d: ['One big wheel of tortilla chips, and you inside it. Slow to start, hard to stop.', 'Monowheel drum. Builds speed in a straight line, turns wide, and hits whatever it rolls into.'], st: { armor: 260, weight: 0, power: 15, load: 720, speed: 9.4, accel: 20, turn: 6.5, dash: ROLL } },
  { id: 'legs_rotor', k: 'flyer', fk: 'rotor', price: 2400, n: ['Whisk Lifters', 'HOVERFLY Rotors'], d: ['Two whisks and a prayer. Floats over puddles and ponds.', 'Twin ducted rotors. Flies over water and ground hazards; light, thin-skinned, small payload.'], st: { armor: 150, weight: 0, power: 45, load: 520, speed: 10.2, accel: 30, turn: 10, fly: 1, dash: GLIDE } },
  { id: 'legs_batwing', sp: 'berry_bat', k: 'flyer', fk: 'bat', n: ['Bat Wings', 'SWARM Wings'], d: ['Leathery wings and two little fans. Nimble as anything.', 'Membrane wings with twin rotors. The most agile flyer and the lightest.'], st: { armor: 140, weight: 0, power: 40, load: 500, speed: 11.0, accel: 36, turn: 12, fly: 1, dash: GLIDE } },
  { id: 'legs_goosewing', sp: 'green_juice_goose', k: 'flyer', fk: 'goose', n: ['Goose Wings', 'VOLLEY Wings'], d: ['Big steady wings. Honks optional.', 'Broad gunship wings. The steadiest flyer; carries the most of any of them.'], st: { armor: 190, weight: 0, power: 50, load: 580, speed: 9.4, accel: 24, turn: 7, fly: 1, dash: GLIDE } },
  { id: 'legs_dodojet', sp: 'donut_dodo', k: 'flyer', fk: 'dodo', n: ['Dodo Jets', 'PHOENIX Jets'], d: ['Short wings, loud engines. It should not fly. It does.', 'Stub wings and scrap jets. Fast in a line, slow to turn.'], st: { armor: 170, weight: 0, power: 55, load: 540, speed: 10.8, accel: 20, turn: 6, fly: 1, dash: { type: 'boost', speed: 32, time: 0.3, cost: 28, cd: 1.0 } } },
  { id: 'legs_subhull', sp: 'shakshuka_shark', k: 'hull', n: ['Shark Skimmer', 'SUB-TANK Hull'], d: ['Long, low and shaped like a shark. Skims along with its fin up.', 'Skimming hull. Heavy armour and payload; slow to turn.'], st: { armor: 400, weight: 0, power: 30, load: 900, speed: 9.0, accel: 18, turn: 6, dash: { type: 'ram', speed: 22, time: 0.45, cost: 32, cd: 1.5 } } },
  { id: 'legs_python', sp: 'pretzel_python', k: 'serpent', sk: 'python', n: ['Python Coils', 'KNOTWIRE Coils'], d: ['Thick coils, tied in a knot. Nothing shifts it.', 'Heavy coiled drive. Big payload, steady, turns on the spot.'], st: { armor: 380, weight: 0, power: 30, load: 880, speed: 7.6, accel: 34, turn: 10, dash: DASH } },
  { id: 'legs_cobra', sp: 'cucumber_cobra', k: 'serpent', sk: 'cobra', n: ['Cobra Rise', 'HOOD Drive'], d: ['Reared up tall with the hood out. Sees over everything.', 'Reared serpentine drive. Quick turning, good height, modest payload.'], st: { armor: 240, weight: 0, power: 30, load: 660, speed: 9.6, accel: 40, turn: 14, dash: { ...DASH, speed: 29 } } },
  { id: 'legs_viper', sp: 'vinaigrette_viper', k: 'serpent', sk: 'viper', n: ['Viper Sidewind', 'SIDEWINDER Drive'], d: ['Goes sideways as fast as forwards. Very hard to pin down.', 'Sidewinding drive. Fastest of the serpents; light and thin.'], st: { armor: 200, weight: 0, power: 30, load: 600, speed: 11.2, accel: 46, turn: 13, dash: { ...DASH, speed: 30, time: 0.2 } } },
  { id: 'legs_cater', sp: 'crab_cake_caterpillar', k: 'serpent', sk: 'cater', n: ['Caterpillar Crawl', 'MOTH-TANK Crawl'], d: ['Lots of little feet, all in step. Mostly.', 'Segmented crawler. Carries a great deal and never slips.'], st: { armor: 330, weight: 0, power: 20, load: 860, speed: 7.8, accel: 50, turn: 9, dash: DASH } },
  { id: 'legs_lynx', sp: 'lemon_meringue_lynx', k: 'lynx', n: ['Lynx Paws', 'STALKER Quad'], d: ['Four soft paws. You never hear it coming.', 'Four-legged stalker. Quick off the mark and sharp in the turn.'], st: { armor: 230, weight: 0, power: 10, load: 640, speed: 10.6, accel: 62, turn: 11.5, dash: { type: 'jump', speed: 25, time: 0.45, cost: 28, cd: 1.0 } } },
  { id: 'legs_cheetah', sp: 'churro_cheetah', k: 'cheetah', n: ['Cheetah Sprint', 'RUNNER Quad'], d: ['Four long legs and nowhere to be but ahead.', 'Four-legged sprinter. The fastest thing on feet; light and wide in the turn.'], st: { armor: 190, weight: 0, power: 10, load: 560, speed: 12.4, accel: 52, turn: 7.5, dash: { ...DASH, speed: 33, time: 0.24 } } },
  { id: 'legs_armadillo', sp: 'dumpling_armadillo', k: 'roll', n: ['Armadillo Ball', 'DOZER Ball'], d: ['Tucks up and trundles. Bumps are somebody else\'s problem.', 'Armoured ball drive. Tough and heavy-laden; rolls through fire tucked up.'], st: { armor: 430, weight: 0, power: 20, load: 820, speed: 9.2, accel: 26, turn: 8, dash: ROLL } },
  { id: 'legs_slab', sp: 'gingerbread_golem', k: 'slab', n: ['Gingerbread Legs', 'SLAB Chassis'], d: ['Stiff, sweet, and stubborn.', 'Flat slab legs. Heavy armour and load.'], st: { armor: 400, weight: 0, power: 0, load: 680, speed: 7.2, accel: 36, turn: 7, dash: DASH } },
  // ---- third wave: every species that still walked on someone else's legs ----
  { id: 'legs_axolotl', sp: 'avocado_axolotl', k: 'axolotl', n: ['Axolotl Paddle', 'MUDSKIP Chassis'], d: ['Four stubby legs and a big flat tail. Wiggles as it goes.', 'Low sprawling quad. Steady, quick to turn, modest load.'], st: { armor: 260, weight: 0, power: 0, load: 620, speed: 8.6, accel: 48, turn: 11, dash: DASH } },
  { id: 'legs_salamander', sp: 'caesar_salamander', k: 'salamander', n: ['Salamander Scurry', 'EMBER Crawler'], d: ['Long, low and quick. The whole of it bends.', 'Very low sprawling quad. Fast and hard to hit; light.'], st: { armor: 200, weight: 0, power: 0, load: 520, speed: 10.4, accel: 60, turn: 12, dash: { ...DASH, speed: 30 } } },
  { id: 'legs_gecko', sp: 'pico_de_gallo_gecko', k: 'gecko', n: ['Gecko Grippers', 'CLING Chassis'], d: ['Sticky toes. It goes where it likes and stays there.', 'Wide-set quad with grip pads. Sharp turning; never slides.'], st: { armor: 220, weight: 0, power: 0, load: 560, speed: 9.8, accel: 64, turn: 13, dash: DASH } },
  { id: 'legs_chameleon', sp: 'kimchi_chameleon', k: 'chameleon', n: ['Chameleon Creep', 'MIRAGE Stilts'], d: ['One careful step, then a think, then another.', 'Tall narrow quad. Slow and deliberate; a steady platform.'], st: { armor: 260, weight: 0, power: 0, load: 640, speed: 7.0, accel: 30, turn: 8, dash: DASH } },
  { id: 'legs_walrus', sp: 'waffle_walrus', k: 'walrus', n: ['Walrus Heave', 'TUSKER Sled'], d: ['Front flippers do the work. The rest follows.', 'Hauling quad. Very heavy load and armour; slow.'], st: { armor: 440, weight: 0, power: 0, load: 800, speed: 6.4, accel: 28, turn: 6, dash: { type: 'ram', speed: 21, time: 0.42, cost: 30, cd: 1.3 } } },
  { id: 'legs_porcupine', sp: 'popcorn_porcupine', k: 'porcupine', n: ['Porcupine Trundle', 'QUILL Chassis'], d: ['Short legs, a lot of quills, no hurry at all.', 'Short armoured quad. Tough for its size.'], st: { armor: 340, weight: 0, power: 0, load: 620, speed: 7.6, accel: 40, turn: 9, dash: DASH } },
  { id: 'legs_yeti', sp: 'yogurt_yeti', k: 'yeti', n: ['Yeti Boots', 'GLACIER Stompers'], d: ['Enormous furry boots. Each step is an event.', 'Huge biped. Great load and armour; ponderous.'], st: { armor: 420, weight: 0, power: 0, load: 780, speed: 6.8, accel: 32, turn: 6.5, dash: DASH } },
  { id: 'legs_mantis', sp: 'melon_mint_mantis', k: 'mantis', n: ['Mantis Stalk', 'REAPER Striders'], d: ['Long thin legs, knees the wrong way, toes like tweezers.', 'Reverse-jointed striders. Fast and tall; very light.'], st: { armor: 180, weight: 0, power: 0, load: 440, speed: 11.0, accel: 54, turn: 10, dash: { type: 'jump', speed: 25, time: 0.5, cost: 30, cd: 1.1 } } },
  { id: 'legs_otter', sp: 'saltwater_taffy_otter', k: 'otter', n: ['Otter Lope', 'RIPTIDE Runner'], d: ['A long bendy back and four quick paws.', 'Low bounding quad. Quick off the mark; light load.'], st: { armor: 210, weight: 0, power: 0, load: 520, speed: 10.2, accel: 66, turn: 11, dash: GLIDE } },
  { id: 'legs_sheep', sp: 'coconut_shrimp_sheep', k: 'sheep', n: ['Woolly Trot', 'FLEECE Chassis'], d: ['Four neat hooves under a great deal of wool.', 'Padded quad. Good load; the padding takes the edge off.'], st: { armor: 360, weight: 0, power: 0, load: 700, speed: 7.8, accel: 38, turn: 8, dash: DASH } },
  { id: 'legs_fox', sp: 'fortune_cookie_fox', k: 'fox', n: ['Fox Trot', 'FORTUNE Runner'], d: ['Light feet and a big brush of a tail.', 'Slim quad. Quick and nimble; light.'], st: { armor: 200, weight: 0, power: 0, load: 500, speed: 10.8, accel: 60, turn: 12.5, dash: { type: 'jump', speed: 24, time: 0.5, cost: 28, cd: 1.0 } } },
  { id: 'legs_lobster', sp: 'benedict_lobster', k: 'lobster', n: ['Lobster Scuttle', 'CARAPACE Chassis'], d: ['Six quick legs under an arched shell, with the tail fan held high.', 'Low armoured hexapod. Quick to sidestep; turns on the spot.'], st: { armor: 420, weight: 0, power: 0, load: 660, speed: 8.4, accel: 46, turn: 11, dash: DASH } },
  { id: 'legs_goat', sp: 'granola_goat', k: 'goat', n: ['Goat Prance', 'CRAG Chassis'], d: ['Small hooves, high steps, sure of itself.', 'Springy quad. Sure-footed on any ground.'], st: { armor: 250, weight: 0, power: 0, load: 600, speed: 9.2, accel: 50, turn: 10, dash: { type: 'jump', speed: 23, time: 0.55, cost: 28, cd: 1.1 } } },
  { id: 'legs_steamcart', sp: 'bao_bun_badger', k: 'cart', ck: 'steam', n: ['Steamer Cart', 'STEAM Cart'], d: ['A little boiler on wheels with baskets on the back. It pushes through.', 'Wheeled cart with a nose plough. Shrugs off what comes from the front while it is rolling.'], st: { armor: 380, weight: 0, power: 20, load: 780, speed: 8.6, accel: 22, turn: 7, dash: { type: 'ram', speed: 23, time: 0.4, cost: 30, cd: 1.2 } } },
  { id: 'legs_brunchcart', sp: 'breakfast_burrito_boar', k: 'cart', ck: 'brunch', n: ['Brunch Cart', 'BRUNCH Dozer'], d: ['A serving cart with a tray on the front. Everything gets cleared.', 'Wheeled cart with a wide tray plough. Shoves light things aside and takes less from the front on the move.'], st: { armor: 360, weight: 0, power: 20, load: 820, speed: 9.0, accel: 24, turn: 6.5, dash: { type: 'ram', speed: 24, time: 0.4, cost: 30, cd: 1.2 } } },
  { id: 'legs_lancedrone', sp: 'pepper_prawn', k: 'flyer', fk: 'lance', n: ['Prawn Darter', 'LANCE Drone'], d: ['Swept wings and a long nose. Goes where it points.', 'Swept-wing drone. Flies; the fastest in a straight line, weak in the turn.'], st: { armor: 150, weight: 0, power: 50, load: 500, speed: 11.6, accel: 22, turn: 6.5, fly: 1, dash: { ...DASH, speed: 32 } } },
  { id: 'legs_lockdrone', sp: 'kelp_koala', k: 'flyer', fk: 'lock', n: ['Koala Hoverer', 'LOCK Drone'], d: ['Four little fans and a dish underneath. Hangs about and keeps watch.', 'Quad-rotor drone. Flies; the steadiest hover and tightest turn, not quick.'], st: { armor: 180, weight: 0, power: 50, load: 560, speed: 8.8, accel: 30, turn: 13, fly: 1, dash: DASH } },
  { id: 'legs_shell', sp: 'iceberg_oyster', k: 'hull', hk: 'shell', n: ['Oyster Drift', 'PEARL Skimmer'], d: ['An open shell that drifts on cold air. You sit where the pearl goes.', 'Skimming shell. Well armoured; floats over hot ground.'], st: { armor: 400, weight: 0, power: 30, load: 700, speed: 8.2, accel: 26, turn: 8, dash: DASH } },
];

// Signature weapons. g = model spec for the generic weapon builder: [body colour, trim, garnish, barrel kind].
export const WEAPONS = [
  { id: 'w_curry', sp: 'curry_crab', n: ['Curry Ladle', 'BREACH Thrower'], d: ['A rich, piping-hot ladleful poured up close — washes right past pot lids and softens everyone up for the next course!', 'Armor-washing short-range gouts ignore front shields and strip plating: targets take +30% damage for 4 s.'], price: 2200, g: [0xb06a2a, 0xe8a020, 0xd8442f, 'wide'],
    st: { weight: 95, power: 80, wk: 'flame', dmg: 15, rate: 8, heat: 1.6, spread: 0.1, speed: 16, range: 11.5, color: 0xe8a020, snd: 'flame', dpsK: 1.3, rider: { shred: 4, ap: true }, fl: { r: 0.65 } } },
  { id: 'w_cracker', sp: 'crab_cake_caterpillar', n: ['Shell Cracker', 'SALVAGE Driver'], d: ['Crack one open, keep the good bit! Slips past pot lids, pops open tough crusts with a splash, and hands you a protective glaze whenever someone goes home.', 'GUARD-BREAKER: instant AP slug that ignores front plates, wears guards twice as fast, triggers a 2.6 m kinetic burst on guard break, and grants +45 barrier on kill.'], price: 2300, g: [0xd89a4a, 0xb8742e, 0xfffbe8, 'short'],
    st: { weight: 100, power: 85, wk: 'rail', single: true, dmg: 60, rate: 1.7, heat: 7, spread: 0, speed: 0, range: 28, color: 0xffd27a, snd: 'rail', kick: 1.0, guardPop: { r: 2.6, dmg: 0.65 }, rider: { steal: 45, ap: true } } },
  { id: 'w_cleaver', sp: 'taco_tiger', n: ['Taco Cleaver', 'COLUMN Cleaver'], d: ['One wide, heavy chop down the whole queue — pot lids and all — and the further down the queue, the harder it lands!', 'Broad column cleave that cuts every hostile in a 9.5 m x 3 m lane through shield walls. QUEUE: each hostile further along the lane takes 30% more than the one before.'], price: 2000, g: [0xc0c4cc, 0xe8b84a, 0x8fd05a, 'blade'],
    st: { weight: 90, power: 70, wk: 'blade', dmg: 90, rate: 1.7, heat: 7, spread: 0, speed: 0, range: 9.5, aoe: 2.6, color: 0xffe08a, snd: 'blade', kick: 1.2, arc: 0.5, style: 'thrust', wc: 'area', line: 0.3, laneWid: 3.0 } },
  { id: 'w_kernel', sp: 'popcorn_porcupine', n: ['Kernel Combo', 'CASCADE Repeater'], d: ['Every pop makes the next one louder — and once a plate is heaped eight deep, every fourth kernel pops in a buttery splash!', 'Each consecutive hit on the same target adds +12% damage (up to +96%); at full stacks, every fourth hit detonates a 2.2 m cascade burst.'], price: 2400, g: [0xd8442f, 0xfffbe8, 0xffe08a, 'multi'],
    st: { weight: 80, power: 85, wk: 'bullet', dmg: 11.5, rate: 8.2, heat: 1.8, spread: 0.05, speed: 46, range: 27, color: 0xffe08a, snd: 'auto', kick: 0.3, dpsK: 1.85, rider: { combo: true, comboPop: { at: 8, every: 4, r: 2.2, k: 1.4 } } } },
  { id: 'w_syrup', sp: 'waffle_walrus', n: ['Syrup Pourer', 'LANE Layer'], d: ['Glides smoothly right through the whole queue without stopping, coating everyone and painting a long sticky stripe all the way out!', 'UNSTOPPABLE ORB: pierces through every hostile along its 26 m path, coating them and painting a continuous slowing lane before bursting.'], price: 2100, g: [0x8a4a1c, 0xe6ac62, 0xffd84a, 'wide'],
    st: { weight: 100, power: 90, wk: 'plasma', dmg: 64, aoe: 2.3, rate: 0.92, heat: 11, spread: 0.02, speed: 17, range: 26, color: 0xc8782a, snd: 'plasma', kick: 0.9, rider: { pierce: true, trail: 'slow', slow: 2.2 } } },
  { id: 'w_kimchi', sp: 'kimchi_chameleon', n: ['Ferment Jar', 'CONTAGION Lobber'], d: ['Zipped fast over counters and walls to cling to the nearest sleeper, slowing them down before popping into a sizzling puddle — and anyone sent home pops into another!', 'Fast-pitched sticky charge (clears low cover and walls): clings to and slows the nearest hostile, detonates 0.72 s later (+25% to carrier) into a burning patch, and chains on kill.'], price: 2600, g: [0xdff4ff, 0xd8442f, 0xf2902a, 'short'],
    st: { weight: 115, power: 100, wk: 'lob', dmg: 68, aoe: 3.1, rate: 0.95, heat: 13, spread: 0.2, speed: 0, range: 26, color: 0xf2602a, snd: 'mortar', kick: 1.3, dpsK: 1.65, rider: { zone: { type: 'burn', r: 3.0, t: 4, dmg: 28 }, spread: true }, lob: { sticky: 0.72, tk: 0.54, h: 2.6, hk: 0.08 } } },
  { id: 'w_sour', sp: 'yogurt_yeti', n: ['Sour Scoop', 'SUPPRESSOR Caster'], d: ['A lightning-quick flat flick over low counters (a wall stops it) that pops overhead — extra sharp on floaters, and one taste saps everyone below!', 'Ultra-fast flat-arc airburst (clears low cover only): pops overhead for 1.5x damage vs flyers, shoves lightly, and weakens every hostile under the burst (-40% damage for 5 s).'], price: 2300, g: [0xdff4ff, 0xfffbe8, 0xff5a7a, 'wide'],
    st: { weight: 100, power: 100, wk: 'lob', dmg: 45, aoe: 3.4, rate: 1.48, heat: 8.5, spread: 0.15, speed: 0, range: 26, color: 0xdff4ff, snd: 'plasma', kick: 0.8, rider: { weak: 5, air: 1.5 }, lob: { air: 1, h: 1.4, hk: 0.04, tk: 0.45, over: 2.6, shove: 5 } } },
  { id: 'w_iceberg', sp: 'iceberg_oyster', n: ['Ice Pick', 'LOCKOUT Needler'], d: ['Tap tap. Nobody move. Crisp ice picks that find their own way; each tap hushes a rowdy guest, and three quick taps freeze them solid!', 'Homing cryo darts. Each hit jams the target (cannot fire for 1.5 s) and CHILLS it; three in quick succession FREEZE it solid.'], price: 2700, g: [0xbfe8f4, 0xdff4ff, 0xfffbe8, 'long'],
    st: { weight: 85, power: 95, wk: 'missile', dmg: 34, rate: 2.2, heat: 5, spread: 0.1, speed: 26, range: 32, color: 0xbfefff, snd: 'missile', kick: 0.8, rider: { lock: 1.5, status: { chill: 0.34 } } } },
  { id: 'w_poke', sp: 'pepper_prawn', n: ['Pepper Poke', 'LUNGE Spike'], d: ['Dart in, sweep a broad wedge, dart out! Straight out of a dash it lands half as hard again, and connecting tops up your pep and gets your next dash ready sooner.', 'Broad 6 m spear wedge. RUNNING CUT: +50% damage during or just after a dash, and landing a dash-jab refunds 45% of dash recovery and 10 energy. Whiffs recover slowly.'], price: 1900, g: [0xff7a5a, 0x3a2a22, 0xc0c4cc, 'blade'],
    st: { weight: 65, power: 55, wk: 'blade', dmg: 68, rate: 3, heat: 2.6, spread: 0, speed: 0, range: 6.0, aoe: 2.0, color: 0xff9a7a, snd: 'blade', arc: 0.82, style: 'thrust', wc: 'area', lunge: 15, dashMul: 1.5, dashRefund: 0.45, whiff: 1.5 } },
  { id: 'w_omakase', sp: 'sushi_seal', n: ['Omakase Knife', 'COUP Rifle'], d: ['The chef decides, in the blink of an eye — lands two-and-a-half times harder on wobbly guests, and sending one home readies the next slice almost at once!', 'Instant coil round: 2.5x execute damage to targets below 30% hull (+40% beyond 30 m), and scoring an execute kill refunds 60% of cooldown.'], price: 2800, g: [0x1f2a24, 0xff8a6a, 0xfbf4e6, 'long'],
    st: { weight: 100, power: 100, wk: 'rail', single: true, dmg: 64, rate: 1.32, heat: 9, spread: 0, speed: 0, range: 42, color: 0xff8a6a, snd: 'rail', kick: 1.3, execReset: 0.6, rider: { execute: 0.3, far: 1.4 } } },
];
// Signature back units. g = [main colour, trim, shape].
export const BACKS = [
  { id: 'b_thorns', sp: 'avocado_axolotl', n: ['Avocado Pit', 'THORN Lattice'], d: ['Bite down and find out.', 'For 6 s, 60% of the damage you take is dealt to the nearest hostile.'], price: 1900, g: [0x6a4a2a, 0x8fd05a, 'ball'], st: { weight: 80, power: 80, bk: 'thorns', dur: 6, cd: 14 } },
  { id: 'b_cleanse', sp: 'dumpling_armadillo', n: ['Steam Basket', 'PURGE Unit'], d: ['A good steam clears everything.', 'Clears slows and heat, mends 8% hull, and makes you immune to hazards for 6 s.'], price: 1700, g: [0xc89a5a, 0xfbf4e6, 'drum'], st: { weight: 75, power: 70, bk: 'cleanse', dur: 6, cd: 15 } },
  { id: 'b_copy', sp: 'fortune_cookie_fox', n: ['Lucky Slip', 'ECHO Relay'], d: ['Your fortune: do that again.', 'Triggers your pilot special without spending its cooldown.'], price: 3000, g: [0xe6c070, 0xfffbe8, 'slab'], st: { weight: 60, power: 110, bk: 'copy', cd: 24 } },
  { id: 'b_mochi', sp: 'mochi_mammoth', n: ['Mochi Stack', 'MOMENTUM Core'], d: ['The longer it sits, the better it gets.', 'Passive: damage grows 2% per second without being hit, up to +50%.'], price: 2600, g: [0xffc0dc, 0xc8f0c0, 'stack'], st: { weight: 100, power: 90, bk: 'scale' } },
  { id: 'b_syrup', sp: 'pancake_penguin', n: ['Syrup Jug', 'OPENING Shield'], d: ['Start the day properly.', 'Start each mission with a 220-point barrier. Use: refresh 160 points for 8 s.'], price: 1800, g: [0x8a4a1c, 0xffd84a, 'bottle'], st: { weight: 85, power: 80, bk: 'opening', amount: 160, dur: 8, cd: 18 } },
  { id: 'b_income', sp: 'bao_bun_badger', n: ['Tip Jar', 'SALVAGE Scoop'], d: ['Every little helps.', 'Passive: +30% scrap from everything you collect.'], price: 2200, g: [0xdff4ff, 0xffd84a, 'drum'], st: { weight: 60, power: 50, bk: 'income' } },
  { id: 'b_taunt', sp: 'toast_tortoise', n: ['Toast Rack', 'BULWARK Stance'], d: ['Stand firm. Take it all on the crust.', 'For 5 s you take half damage and cannot be slowed.'], price: 1600, g: [0xc0c4cc, 0xe6ac62, 'slab'], st: { weight: 110, power: 60, bk: 'taunt', dur: 5, cd: 14 } },
  // active defence (game/framefx.js): cover you put down, and a mirror you hold up
  { id: 'b_cover', sp: 'gingerbread_golem', n: ['Gingerbread Counter', 'BARRICADE Kit'], d: ['Puts a counter down in front of you. Whatever is thrown at it stops there, until it crumbles.', 'Drops a 5 m barricade 3 m ahead: it stops incoming shots until it has taken 260 or 10 s pass. Beams and blasts are not stopped.'], price: 1700, g: [0xb06a2a, 0xfffbe8, 'slab'], st: { weight: 95, power: 60, bk: 'cover', amount: 260, dur: 10, cd: 16 } },
  { id: 'b_mirror', sp: 'iceberg_oyster', n: ['Pearl Mirror', 'REFLECTOR Dish'], d: ['Hold it up for a moment: whatever comes at your front goes straight back, harder.', 'For 1.4 s, incoming shots within 3.8 m of your front arc are returned at 150%.'], price: 2100, g: [0xbfe8f4, 0xfffbe8, 'ball'], st: { weight: 70, power: 90, bk: 'mirror', dur: 1.4, cd: 10 } },
];

// Which species an existing part belongs to (for trait tags and evolution names).
const OWN = {
  toast_tortoise: ['head_std', 'core_std', 'arms_std', 'legs_biped'], berry_bat: ['head_radar', 'core_berry', 'arms_light'],
  taco_tiger: ['head_heavy', 'core_taco', 'arms_heavy', 'legs_rj'], sushi_seal: ['head_sniper', 'arms_gyro'],
  noodle_newt: ['head_newt', 'arms_noodle', 'legs_hex'], benedict_lobster: ['head_lobster', 'core_benedict', 'arms_claw', 'legs_lobster'],
  bagel_beaver: ['head_beaver', 'core_bagel'], avocado_axolotl: ['head_axolotl', 'core_avocado'], breakfast_burrito_boar: ['head_boar', 'core_burrito'],
  churro_cheetah: ['head_cheetah', 'core_churros', 'arms_churro'], caprese_capybara: ['head_capybara', 'core_caprese', 'legs_trot'],
  bao_bun_badger: ['head_badger', 'core_bao', 'arms_bao'], caesar_salamander: ['head_salamander', 'arms_tongs'],
  boba_basilisk: ['head_basilisk', 'core_boba', 'legs_slither'], shakshuka_shark: ['head_shark'], dumpling_armadillo: ['core_pie', 'core_dumpling'],
  curry_crab: ['legs_crab', 'core_bento'], pretzel_python: ['arms_pretzel', 'head_ram'], pancake_penguin: ['head_owl'], donut_dodo: ['head_rhino', 'legs_wheel'],
  popcorn_porcupine: ['head_rooster'], waffle_walrus: ['core_waffle'],
};
const WTRAIT = {
  spicy: ['w_flame', 'w_chili', 'w_wok', 'w_auto', 'w_tesla', 'w_fondue', 'w_salsa', 'w_canister', 'w_gauss'],
  sweet: ['w_plasma', 'w_honey', 'w_micro', 'w_hive', 'w_gumball', 'w_popcandy', 'w_fortune', 'w_snow', 'w_taro', 'w_custard', 'w_taffy', 'w_gelato', 'w_pocky', 'w_prism', 'w_brule'],
  breakfast: ['w_chain', 'w_egg', 'w_rail', 'w_blade', 'w_whisk', 'w_magnum', 'w_bunker'],
  bakery: ['w_cannon', 'w_boomer', 'w_rocket', 'w_grenade', 'w_tender', 'w_torch', 'w_siegegun'],
  snack: ['w_flak', 'w_burst', 'w_needle', 'w_grater', 'w_fizz', 'w_pinball'],
  street_food: ['w_lance', 'w_skewer', 'w_meatball', 'w_gravy', 'w_lash', 'w_dimsum', 'w_torpedo', 'w_cutter'],
  ocean: ['w_laser', 'w_pop', 'w_straw', 'w_vortex'],
  fresh: ['w_pea', 'w_slicer', 'w_melon'],
};
const ATRAIT = { arms_shield: ['bakery', 'sweet'], arms_mitt: ['bakery', 'breakfast'], arms_cannoli: ['sweet', 'bakery'] };

export const TRAITS = {
  breakfast: { n: ['Breakfast', 'DAWN'], t: ['+15% pep regen', '+30% pep regen'], f: (s, k) => { s.regen *= 1 + 0.15 * k; } },
  bakery: { n: ['Bakery', 'PLATE'], t: ['+8% health', '+16% health'], f: (s, k) => { s.armor = Math.round(s.armor * (1 + 0.08 * k)); } },
  ocean: { n: ['Ocean', 'TIDE'], t: ['+15% cooling', '+30% cooling'], f: (s, k) => { s.cooling *= 1 + 0.15 * k; } },
  sweet: { n: ['Sweet', 'SURGE'], t: ['+15% pep', '+30% pep'], f: (s, k) => { s.energy = Math.round(s.energy * (1 + 0.15 * k)); } },
  spicy: { n: ['Spicy', 'BURN'], t: ['+4% crit', '+8% crit'], f: (s, k) => { s.crit += 0.04 * k; } },
  street_food: { n: ['Street', 'RUSH'], t: ['+5% speed', '+10% speed'], f: (s, k) => { s.speed *= 1 + 0.05 * k; } },
  snack: { n: ['Snack', 'CYCLE'], t: ['+6% serving speed', '+12% fire rate'], f: (s, k) => { s.rof *= 1 + 0.06 * k; } },
  fresh: { n: ['Fresh', 'VENT'], t: ['+10% heat capacity', '+20% heat capacity'], f: (s, k) => { s.heatCap = Math.round(s.heatCap * (1 + 0.1 * k)); } },
};

const TIER = { common: [1.0, 1300], uncommon: [1.06, 1800], rare: [1.12, 2400], epic: [1.2, 3000] };
const HEAD = { T: { armor: 230, weight: 85, power: 26, radar: 32, crit: 0.07, spread: 1.02, lock: 0.9 }, D: { armor: 140, weight: 55, power: 36, radar: 46, crit: 0.14, spread: 0.92, lock: 1.1 }, S: { armor: 150, weight: 55, power: 38, radar: 62, crit: 0.09, spread: 0.94, lock: 1.25 }, F: { armor: 120, weight: 44, power: 34, radar: 52, crit: 0.11, spread: 0.9, lock: 1.2 } };
const CORE = { T: { armor: 480, weight: 230, powerOut: 400, energy: 95, regen: 26, cooling: 16, heatCap: 120 }, D: { armor: 320, weight: 165, powerOut: 470, energy: 110, regen: 32, cooling: 21, heatCap: 115 }, S: { armor: 340, weight: 170, powerOut: 450, energy: 140, regen: 42, cooling: 19, heatCap: 105 }, F: { armor: 280, weight: 140, powerOut: 430, energy: 120, regen: 38, cooling: 24, heatCap: 105 } };
const ROLE = { T: ['Solid and hard to shift.', 'Heavy plating, modest sensors.'], D: ['Sharp eyes and sharper manners.', 'High crit and output.'], S: ['Keeps the whole table going.', 'Strong sensors and energy systems.'], F: ['Quick, light, already gone.', 'Light and fast-cycling.'] };
const up = (s) => s.toUpperCase();
const scale = (o, k) => { const r = { ...o }; for (const f of ['armor', 'powerOut', 'energy', 'regen', 'cooling', 'radar']) if (r[f]) r[f] = Math.round(r[f] * k); return r; };

// What each species' signature ability gives its head and its body. Wearing both gives both.
const HEAD_SIG = {
  taunt_guard: { armor: 1.08 }, execute: { critMul: 1.2 }, cleave: { melee: 1.2 }, back_row: { rangeMul: 1.1 }, heal: { regen: 1.2 }, pepper_dash: { dashCost: 0.82 },
  kernel_combo: { rof: 1.06 }, syrup_start: { energyAdd: 15 }, armor_break: { critAdd: 0.04 }, slow: { lock: 1.2 }, sour_aura: { cooling: 1.1 }, bagel_build: { backCdMul: 0.9 },
  treat_income: { scrapMul: 1.12 }, status_spread: { luck: 1.5 }, sticky_lane: { spread: 0.9 }, row_shield: { heatCapAdd: 15 }, cleanse: { ventMul: 1.5 }, shakshuka_burn: { rof: 1.04, critAdd: 0.02 },
  pull_start: { pickup: 1.6 }, copy_luck: { luck: 1.4, scrapMul: 1.05 }, survive_scale: { armor: 1.05, regen: 1.1 }, ginger_decoy: { backCdMul: 0.92, armor: 1.03 }, pearl_stun: { lock: 1.15, critAdd: 0.02 },
  iceberg_lock: { cooling: 1.08, heatCapAdd: 10 }, thorns: { melee: 1.12, armor: 1.04 }, formation_captain: { radar: 1.2, regen: 1.08 }, shield_breaker: { critMul: 1.15, melee: 1.08 },
};
const CORE_SIG = {
  taunt_guard: { armor: 1.06 }, execute: { rof: 1.05 }, cleave: { melee: 1.1 }, back_row: { rangeMul: 1.06 }, heal: { regen: 1.15 }, pepper_dash: { speed: 1.05 },
  kernel_combo: { heatCapAdd: 12 }, syrup_start: { energy: 1.1 }, armor_break: { rof: 1.04 }, slow: { cooling: 1.08 }, sour_aura: { heatCapAdd: 15 }, bagel_build: { armor: 1.05 },
  treat_income: { scrapMul: 1.08 }, status_spread: { cooling: 1.06 }, sticky_lane: { armor: 1.04 }, row_shield: { armor: 1.07 }, cleanse: { regen: 1.1 }, shakshuka_burn: { heatCapAdd: 18 },
  pull_start: { energyAdd: 14 }, copy_luck: { luck: 1.3 }, survive_scale: { armor: 1.08 }, ginger_decoy: { backCdMul: 0.92 }, pearl_stun: { energyAdd: 12 }, iceberg_lock: { cooling: 1.12 },
  thorns: { armor: 1.05 }, formation_captain: { regen: 1.08, cooling: 1.04 }, shield_breaker: { critAdd: 0.03 },
};
// What each signature actually does in play. A head or a body carries it; wearing both makes it stronger.
export const SIG_DESC = {
  taunt_guard: 'Take 10% less from the front, 20% while standing still.', execute: 'Hits on targets below 30% deal a quarter more.', cleave: 'Melee swings also strike what is behind the target, and every fifth shot carries on through what it hits.', back_row: 'Shots deal more the further they travel: nothing inside 12 m, up to a quarter more at 28 m.',
  heal: 'Mend steadily whenever two seconds pass without a knock.', pepper_dash: 'Starting a dash briefly speeds your fire.', kernel_combo: 'Every sixth shot pops for nearly double.', syrup_start: 'Begin each mission with a barrier.',
  armor_break: 'Critical hits strip armour.', slow: 'Hits sometimes slow.', sour_aura: 'Hostiles close to you hit more weakly.', bagel_build: 'Each defeat adds a little barrier.',
  treat_income: 'Each defeat drops extra coins.', status_spread: 'Defeated hostiles sometimes leave a burning patch.', sticky_lane: 'Dashing leaves a slowing trail.', row_shield: 'Gain a barrier every 20 seconds.',
  cleanse: 'Venting is a third quicker, clears slows, shrugs off hazards for three seconds and mends a little.', shakshuka_burn: 'Hits sometimes leave a burning patch.', pull_start: 'Your pilot special also drags hostiles in.', copy_luck: 'Every third use of a back unit comes straight back off cooldown.',
  survive_scale: 'Every five hostiles down adds 3% to your damage for the rest of the mission, up to 18%.', ginger_decoy: 'A decoy appears the first time you drop below 40%.', pearl_stun: 'Every few hits stuns the target (shorter on elites and bosses).', iceberg_lock: 'An overheat is cancelled once every half minute.',
  thorns: 'Hostiles near you take part of the damage you take.', formation_captain: 'With the wingmate or a helper within 12 m you take 12% less; sentries and shoulder pods hit harder.', shield_breaker: 'Every fourth shot goes through a front plate, and you deal more to elites and bosses.',
};
// The name of each signature in this game's own terms (the reference roster's names came from a grid battler: rows, columns, carts).
export const SIG_NAME = {
  taunt_guard: 'Front Guard', execute: 'Finisher', cleave: 'Follow-Through', back_row: 'Far Sight', heal: 'Steady Mend', pepper_dash: 'Pepper Rush', kernel_combo: 'Sixth Pop', syrup_start: 'Opening Screen',
  armor_break: 'Plate Cracker', slow: 'Sticky Touch', sour_aura: 'Sour Air', bagel_build: 'Layer Up', treat_income: 'Finders Keepers', status_spread: 'Messy Exit', sticky_lane: 'Sticky Trail', row_shield: 'Timed Screen',
  cleanse: 'Fresh Breath', shakshuka_burn: 'Hot Sauce', pull_start: 'Drag Along', copy_luck: 'Third Time Lucky', survive_scale: 'Warming Up', ginger_decoy: 'Lookalike', pearl_stun: 'Pearl Daze', iceberg_lock: 'Ice Reserve',
  thorns: 'Prickly', formation_captain: 'Good Company', shield_breaker: 'Plate Punch',
};
const MODTXT = { armor: 'hull', regen: 'energy regen', cooling: 'cooling', rof: 'fire rate', melee: 'melee', speed: 'speed', radar: 'radar', lock: 'lock speed', rangeMul: 'range', scrapMul: 'scrap', luck: 'drop luck', pickup: 'pickup range', critMul: 'crit damage', energy: 'energy', ventMul: 'vent speed', aoeMul: 'splash radius', splashMul: 'splash', chargeMul: 'charge speed', beamMul: 'stream reach' };
// A short readable line for a part's stat changes, e.g. "+8% hull, +4% crit".
export function modText(m) {
  if (!m) return '';
  return Object.entries(m).map(([k, v]) => {
    const sg = (n) => (n >= 0 ? '+' : '') + n; // a fitting may take as well as give
    if (k === 'critAdd') return sg(Math.round(v * 100)) + '% crit'; if (k === 'energyAdd') return sg(v) + ' energy'; if (k === 'heatCapAdd') return sg(v) + ' heat capacity';
    if (k === 'dashCost') return Math.round((v - 1) * 100) + '% dash cost'; if (k === 'backCdMul') return Math.round((v - 1) * 100) + '% back cooldown'; if (k === 'spread') return Math.round((v - 1) * 100) + '% spread';
    return (v >= 1 ? '+' : '') + Math.round((v - 1) * 100) + '% ' + (MODTXT[k] || k);
  }).join(', ');
}
// Each generated species leans its own way: two of its numbers shift by a few percent, chosen and sized by its name.
function vary(st, sp, kind) {
  let h = 0; for (const ch of sp + kind) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const keys = kind === 'head' ? ['armor', 'radar', 'weight', 'power'] : ['armor', 'powerOut', 'energy', 'regen', 'cooling', 'heatCap', 'weight'];
  const r = { ...st }, a = keys[h % keys.length], b = keys[(h >>> 5) % keys.length];
  r[a] = Math.round(r[a] * (0.9 + ((h >>> 9) % 21) / 100)); if (b !== a) r[b] = Math.round(r[b] * (0.92 + ((h >>> 14) % 17) / 100));
  if (kind === 'head') { r.crit = +(r.crit + (((h >>> 19) % 7) - 3) / 100).toFixed(2); r.lock = +(r.lock * (0.94 + ((h >>> 23) % 13) / 100)).toFixed(2); }
  return r;
}

// All generated catalogue entries, as plain part objects.
/** @returns {HP.Part[]} */
export function speciesParts() {
  /** @type {HP.Part[]} */
  const out = [];
  const mk = (id, kind, n, d, price, st, sp) => out.push(/** @type {HP.Part} */ ({ id, kind, name: n, desc: d, price, ...(kind === 'head' || kind === 'core' ? vary(st, sp, kind) : st), species: sp }));
  for (const [sp, S] of Object.entries(SPEC)) {
    const R = REF[sp], [k, price] = TIER[R.rarity];
    if (S.h) mk('head_' + S.s, 'head', [R.name, up(S.s) + ' Casque'], [ROLE[S.a][0], ROLE[S.a][1]], price, scale(HEAD[S.a], k), sp);
    mk('core_' + S.s, 'core', [R.name, up(S.s) + ' Hull'], [R.role + '. ' + ROLE[S.a][0], ROLE[S.a][1]], price + 500, scale(CORE[S.a], k), sp);
  }
  for (const a of ARMS) mk(a.id, 'arms', a.n, a.d, TIER[REF[a.sp].rarity][1] - 200, a.st, a.sp);
  for (const l of LEGS) mk(l.id, 'legs', l.n, l.d, l.price ?? (TIER[REF[l.sp].rarity][1] + 300), l.st, l.sp);
  for (const w of WEAPONS) mk(w.id, 'weapon', w.n, w.d, w.price, w.st, w.sp);
  for (const b of BACKS) mk(b.id, 'back', b.n, b.d, b.price, b.st, b.sp);
  return out;
}

// Tag every part with its species and traits (called once on the finished catalogue).
export function tagParts(PARTS) {
  for (const [sp, ids] of Object.entries(OWN)) for (const id of ids) if (PARTS[id] && !PARTS[id].species) PARTS[id].species = sp;
  for (const p of Object.values(PARTS)) if (p.species && REF[p.species]) { p.traits = REF[p.species].traits; if (p.kind === 'head' || p.kind === 'core') { p.forms = REF[p.species].forms; if (!p.mod) { const sig = (p.kind === 'head' ? HEAD_SIG : CORE_SIG)[REF[p.species].ability]; if (sig) { p.mod = sig; p.sig = SIG_NAME[REF[p.species].ability] || REF[p.species].abilityText; p.sigKey = REF[p.species].ability; } } } }
  for (const [t, ids] of Object.entries(WTRAIT)) for (const id of ids) if (PARTS[id] && !PARTS[id].traits) PARTS[id].traits = [t];
  for (const [id, ts] of Object.entries(ATRAIT)) if (PARTS[id] && !PARTS[id].traits) PARTS[id].traits = ts;
}

// Evolution tiers (0-3) for heads and bodies, held per part id.
let TIERS = {};
export const setTiers = (t) => { TIERS = t || {}; };
export const tierOf = (id) => Math.min(3, TIERS[id] || 0);
export const tierCost = (p, tier) => growCost(p, tier); // the growth curve lives in data/economy.js

// Trait counts and set bonuses for a loadout's parts.
export function traitCounts(parts) {
  const n = {};
  for (const p of parts) for (const t of p.traits || []) n[t] = (n[t] || 0) + 1;
  return n;
}
export function applySets(stats) {
  const P = stats.parts, list = [P.head, P.core, P.arms, P.legs, P.wl, P.wr, P.bl, P.br, P.sl, P.sr, P.tail, P.mantle].filter(Boolean);
  const counts = traitCounts(list);
  stats.sets = [];
  stats.sigs = {}; for (const p of [P.head, P.core]) if (p.sigKey) stats.sigs[p.sigKey] = (stats.sigs[p.sigKey] || 0) + 1;
  for (const [t, n] of Object.entries(counts)) {
    const k = n >= 6 ? 2 : n >= 4 ? 1 : 0;
    stats.sets.push({ t, n, k });
    if (k && TRAITS[t]) TRAITS[t].f(stats, k);
  }
  stats.sets.sort((a, b) => b.n - a.n);
  // evolution tiers on the head and body
  const th = tierOf(P.head.id), tc = tierOf(P.core.id);
  if (th) { stats.crit += 0.012 * th; stats.radar = Math.round(stats.radar * (1 + 0.06 * th)); }
  if (tc) { stats.energy = Math.round(stats.energy * (1 + 0.05 * tc)); stats.cooling *= 1 + 0.05 * tc; }
  if (th + tc) stats.armor = Math.round(stats.armor * (1 + 0.05 * (th + tc)));
  // a full species kit (matching head and body) is worth a little extra
  stats.kit = P.head.species && P.head.species === P.core.species ? P.head.species : null;
  if (stats.kit) { stats.armor = Math.round(stats.armor * 1.05); stats.regen *= 1.1; }
  return stats;
}

// One pilot per species. k = special kind (implemented once per kind in the player).
const PK = {
  guard: [['Dig In', 'BRACE'], ['Nothing bothers you for 2.2 seconds.', 'Damage immunity for 2.2 s.'], 13],
  heal: [['Second Helping', 'FIELD MEND'], ['Mend a quarter of your health over 5 seconds.', 'Regenerate 25% hull over 5 s.'], 19],
  barrier: [['Wrap Up', 'AEGIS'], ['Gain a 220-point barrier for 8 seconds.', '220-point barrier for 8 s.'], 15],
  slow: [['Sticky Spill', 'STASIS'], ['Spill a wide slowing puddle around you.', 'Wide slowing field around the frame.'], 16],
  burn: [['Hot Plate', 'IGNITE'], ['Ring yourself with eight burning patches.', 'Ring of eight burning patches.'], 16],
  pull: [['Reel In', 'GRAVITY WELL'], ['Drag everyone near the cursor into a pile.', 'Gravity well at the cursor.'], 18],
  stun: [['Clatter', 'SHOCKWAVE'], ['Stun everyone nearby for 2 seconds (the big names less).', 'Stun hostiles within 11 m for 2 s (shorter on elites and bosses).'], 16],
  haste: [['Sugar High', 'OVERCHARGE'], ['Serve 30% faster with full pep for 6 seconds.', '+30% fire rate and full energy for 6 s.'], 20],
  cool: [['Chill Out', 'COLD FLUSH'], ['Dump all spice; no new spice for 5 seconds.', 'Purge heat; none generated for 5 s.'], 20],
  crit: [['Sharp Tongue', 'WEAK POINT'], ['Every hit is critical for 4 seconds.', 'All hits critical for 4 s.'], 20],
  thorns: [['Prickle', 'RETALIATE'], ['Send back 60% of the oomph you take for 6 seconds.', 'Reflect 60% of damage for 6 s.'], 16],
  cleanse: [['Fresh Start', 'PURGE'], ['Clear slows and spice, mend a little, shrug off hazards for 6 seconds.', 'Clear debuffs and heat; hazard immunity 6 s.'], 13],
  gold: [['Packed Lunch', 'FIELD RATION'], ['Eat on the go: mend 14% of your health and fill your pep at once.', 'Instant 14% hull and full energy.'], 20],
  mark: [['Season', 'DESIGNATE'], ['Mark everyone nearby: they take 30% more oomph for 6 seconds.', 'Mark hostiles within 14 m: +30% damage taken for 6 s.'], 18],
  strike: [['Order Up', 'FIRE MISSION'], ['Call five strikes around the cursor.', 'Five delayed strikes at the cursor.'], 22],
  sentry: [['Helper', 'DEPLOY SENTRY'], ['Drop a small turret that helps out for 12 seconds.', 'Deploy a sentry for 12 s.'], 22],
  decoy: [['Lookalike', 'DECOY'], ['Leave a copy of yourself for 6 seconds.', 'Decoy for 6 s.'], 18],
  finish: [['Last Bite', 'EXECUTE'], ['Finish off everyone nearby who is below 25% health.', 'Destroys hostiles within 16 m below 25% hull.'], 22],
  brake: [['Slow Sip', 'TIME BRAKE'], ['Slow time for 3 seconds.', 'Time runs at 40% for 3 s.'], 24],
};
// Where two or three pilots shared one special, the later ones get their own take on it: a different shape, place or trade, not a number tweak.
// Keyed kind:variant; the variant is the third entry of a pilot's row in PILOT_OF.
const PKV = {
  'crit:b': [['Pick Your Moment', 'FOCUS FIRE'], ['Mark whoever is nearest the cursor: for 5 seconds they take 60% more oomph from everything.', 'Designate the hostile nearest the cursor: it takes +60% damage from all sources for 5 s.'], 18],
  'haste:b': [['Bristle Rush', 'SPINE RUSH'], ['Serve 30% faster for 4 seconds and send back 60% of whatever bumps you.', '+30% fire rate and 60% damage reflection for 4 s.'], 20],
  'haste:c': [['Bolt', 'BOLT'], ['Your dash is ready at once, nothing can catch you for a moment, and you serve 30% faster for 3 seconds.', 'Dash reset, 0.8 s immunity, +30% fire rate for 3 s.'], 16],
  'barrier:b': [['Deep Breath', 'CALM SCREEN'], ['Gain a 150-point barrier for 8 seconds and shake off slows, spice and hazards for 4.', '150-point barrier for 8 s; clears debuffs and heat, hazard immunity 4 s.'], 18],
  'slow:b': [['Slick Throw', 'STASIS MORTAR'], ['Throw a slowing puddle to the cursor.', 'Slowing field placed at the cursor.'], 14],
  'slow:c': [['Nap Time', 'LULL FIELD'], ['A smaller slowing puddle around you, and you mend 15% of your health while it lasts.', 'Slowing field around the frame; regenerate 15% hull over 3 s.'], 20],
  'mark:b': [['Bitter Dressing', 'VENOM MARK'], ['Mark everyone close by and slow them for 2.5 seconds.', 'Mark hostiles within 10 m (+30% damage taken, 6 s) and slow them 2.5 s.'], 18],
  'stun:b': [['Long Stare', 'STONE GAZE'], ['Whoever you are facing, out to 16 paces, stops still for 3 seconds (the big names less).', 'Stun hostiles in a 60-degree cone out to 16 m for 3 s (shorter on elites and bosses).'], 18],
  'sentry:b': [['Two Little Helpers', 'TWIN SENTRIES'], ['Drop two small turrets, one either side, for 10 seconds.', 'Deploy two light sentries on the flanks for 10 s.'], 24],
  'gold:b': [['Second Wind', 'SECOND WIND'], ['Mend 8% of your health, fill your pep, and your dash is ready at once.', 'Instant 8% hull, full energy, dash reset.'], 16],
  'brake:b': [['Cold Sip', 'COLD BRAKE'], ['Slow time for 2 seconds and make no spice for 4.', 'Time runs at 40% for 2 s; no heat generated for 4 s.'], 24],
  'burn:b': [['Hot Trail', 'FIRE LANE'], ['Lay six burning patches in a line ahead of you.', 'Line of six burning patches along your aim.'], 16],
  'pull:b': [['Big Hug', 'CRUSH WELL'], ['A wider drag at the cursor that leaves everyone caught in it slowed.', 'Wide gravity well at the cursor, then a slowing field where it closed.'], 20],
  'cleanse:b': [['Sharp and Fresh', 'CLEAN EDGE'], ['Clear slows and spice, shrug off hazards for 4 seconds, and every hit is critical for 2.', 'Clear debuffs and heat; hazard immunity 4 s; all hits critical 2 s.'], 18],
  'strike:b': [['Chef’s Special', 'HEAVY MISSION'], ['Call three big strikes at the cursor.', 'Three heavy delayed strikes at the cursor.'], 22],
  'strike:c': [['Sprinkle', 'SCATTER MISSION'], ['Call eight small strikes scattered round the cursor.', 'Eight light delayed strikes around the cursor.'], 18],
  'thorns:b': [['Hard Shell', 'SPINE SCREEN'], ['Gain a 120-point barrier and send back 60% of the oomph you take for 4 seconds.', '120-point barrier; reflect 60% of damage for 4 s.'], 18],
};
const PM = { armor: ['+8% health.', '+8% hull.'], speed: ['+6% speed.', '+6% speed.'], cooling: ['+12% cooling.', '+12% cooling.'], regen: ['+15% pep regen.', '+15% energy regen.'], rof: ['+6% serving speed.', '+6% serving speed.'], critAdd: ['+4% critical chance.', '+4% critical chance.'], scrapMul: ['+15% coins.', '+15% scrap.'], rangeMul: ['+10% range.', '+10% range.'], energy: ['+15% pep.', '+15% energy.'] };
const PV = { armor: 1.08, speed: 1.06, cooling: 1.12, regen: 1.15, rof: 1.06, critAdd: 0.04, scrapMul: 1.15, rangeMul: 1.1, energy: 1.15 };
const PILOT_OF = {
  pepper_prawn: ['crit', 'speed'], hot_chip_hamster: ['haste', 'rof'], pancake_penguin: ['barrier', 'energy'], pretzel_python: ['slow', 'cooling'], curry_crab: ['mark', 'armor'],
  popcorn_porcupine: ['haste', 'critAdd', 'b'], yogurt_yeti: ['stun', 'armor'], bagel_beaver: ['sentry', 'armor'], bao_bun_badger: ['gold', 'scrapMul'], donut_dodo: ['brake', 'speed'],
  kimchi_chameleon: ['burn', 'critAdd'], waffle_walrus: ['slow', 'armor', 'b'], dumpling_armadillo: ['cleanse', 'regen'], lemon_meringue_lynx: ['crit', 'critAdd', 'b'], shakshuka_shark: ['burn', 'rof', 'b'],
  saltwater_taffy_otter: ['pull', 'regen'], croissant_kraken: ['pull', 'energy', 'b'], fortune_cookie_fox: ['decoy', 'scrapMul'], mochi_mammoth: ['guard', 'armor'], gingerbread_golem: ['sentry', 'armor', 'b'],
  boba_basilisk: ['stun', 'rangeMul', 'b'], iceberg_oyster: ['brake', 'cooling', 'b'], granola_goat: ['gold', 'speed', 'b'], breakfast_burrito_boar: ['strike', 'rof'], caesar_salamander: ['heal', 'regen'],
  cucumber_cobra: ['cool', 'cooling'], avocado_axolotl: ['thorns', 'armor'], herb_hare: ['haste', 'speed', 'c'], green_juice_goose: ['strike', 'rangeMul', 'b'], caprese_capybara: ['barrier', 'energy', 'b'],
  vinaigrette_viper: ['mark', 'critAdd', 'b'], kelp_koala: ['slow', 'armor', 'c'], melon_mint_mantis: ['cleanse', 'rof', 'b'], coconut_shrimp_sheep: ['finish', 'critAdd'], crab_cake_caterpillar: ['thorns', 'scrapMul', 'b'],
  pico_de_gallo_gecko: ['strike', 'rof', 'c'],
};
export function speciesPilots() {
  let line = 30;
  return Object.entries(PILOT_OF).map(([sp, [k, m, v]]) => {
    const R = REF[sp], S = SPEC[sp], K = (v && PKV[k + ':' + v]) || PK[k];
    return { id: 'p_' + (S ? S.s : sp.split('_').pop()), type: 'pilot', name: [R.name, 'LINE ' + (line++) + ' // ' + R.name], price: TIER[R.rarity][1], cd: K[2], special: K[0], desc: K[1], passive: PM[m], sk: k, sv: v || '', mod: { [m]: PV[m] }, species: sp };
  });
}

// Extensions drawn from the reference pantry. mod = stat multipliers (or *Add for flat adds); drink = a one-shot per mission.
const X = (id, name, price, desc, o) => ({ id, type: 'ext', name, price, desc, ...o });
export const PANTRY = [
  X('x_butter', ['Butter Pat', 'Hull Wax'], 600, ['+10% health.', '+10% hull.'], { mod: { armor: 1.1 } }),
  X('x_cheese', ['Cheese Star', 'Heat Sink Fins'], 700, ['+25 spice capacity.', '+25 heat capacity.'], { mod: { heatCapAdd: 25 } }),
  X('x_bacon', ['Bacon Strips', 'Servo Grease'], 800, ['+8% speed.', '+8% speed.'], { mod: { speed: 1.08 } }),
  X('x_basil', ['Basil Leaf', 'Regen Coil'], 800, ['+25% pep regen.', '+25% energy regen.'], { mod: { regen: 1.25 } }),
  X('x_garlic', ['Garlic Clove', 'Proximity Charge'], 900, ['+15% melee oomph.', '+15% melee oomph.'], { mod: { melee: 1.15 } }),
  X('x_sesame', ['Sesame Seeds', 'Feed Tuner'], 1000, ['+8% serving speed.', '+8% serving speed.'], { mod: { rof: 1.08 } }),
  X('x_lemon', ['Lemon Wedge', 'Rangefinder'], 900, ['+12% range.', '+12% range.'], { mod: { rangeMul: 1.12 } }),
  X('x_truffle', ['Golden Truffle Crown', 'Prospector Array'], 1600, ['+25% coins.', '+25% scrap.'], { mod: { scrapMul: 1.25 } }),
  X('x_caviar', ['Caviar Pearls', 'Targeting Pearls'], 1500, ['+6% critical chance and steadier aim.', '+6% crit, -10% spread.'], { mod: { critAdd: 0.06, spread: 0.9 } }),
  X('x_brew', ['Bean Brew', 'Stim Injector'], 1100, ['Drink: start each order serving 30% faster for 20 seconds.', 'One-shot: +30% fire rate for the first 20 s of a mission.'], { drink: 'brew' }),
  X('x_fizz', ['Berry Fizz', 'Emergency Nanites'], 1300, ['Drink: the first time you drop below 35% health, mend 30%.', 'One-shot: restores 30% hull when it first drops below 35%.'], { drink: 'fizz' }),
  X('x_tea', ['Citrus Tea', 'Coolant Charge'], 1100, ['Drink: your first boil-over is cancelled and cooled instantly.', 'One-shot: cancels your first overheat.'], { drink: 'tea' }),
  X('x_boba', ['Boba Night Tea', 'Reflex Buffer'], 1500, ['Drink: the first heavy hit you take slows time for 3 seconds.', 'One-shot: first heavy hit triggers 3 s of time dilation.'], { drink: 'boba' }),
];
