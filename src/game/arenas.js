// @ts-check
// Six arenas, each with a cozy food-market skin and its post-human war-layer counterpart.
// Theme entries are [cozy, horror].
const C = (o) => o;
// `gk` on a theme multiplies the ground's brightness alone (snow has to be whiter than the things standing on it).
// An arena's theme for one layer, with the colour changes a mission's `place` brings (the `places` table on the arena).
export function arenaTheme(A, ti, place) { const T = A.themes[ti], V = place && A.places && A.places[place] && A.places[place][ti]; return V ? { ...T, ...V } : T; }

export const ARENAS = {
  patio: C({
    name: ['Sunny Breakfast Patio', 'Solar Ration Patio'],
    mood: ['Warm tiles, striped umbrellas, the smell of toast.', 'Dead breakfast lanes feed the culling protocol.'],
    half: 120, ground: ['checker', 'checker'], rimGround: ['grass', 'dirt'],
    props: [['umbrella', 5], ['stall', 3], ['crates', 4], ['planter', 4], ['lamp', 3], ['barrel', 2], ['barrier', 2]],
    sig: 'toaster',
    themes: [
      { bg: 0x9fd08a, hemi: [0xfff4e0, 0xb7c98f, 1.1], sun: [0xfff0d0, 1.8], sunDir: [-0.5, 1, 0.3],
        g: [0xf4e7cd, 0xe29a72, 0xa87058], rim: [0x8cc46a, 0x74b05a, 0xf2e27a], weather: 'petals', dust: 0xe6d3b0, smoke: 0xb9b0a8,
        pal: { wood: 0xb9824e, woodD: 0x8a5a36, cloth1: 0xd8553a, cloth2: 0xfaf3e4, cloth3: 0xf2c14e, metal: 0xc9ccd4, metalD: 0x8a909c, stone: 0xe4d8c2, stoneD: 0xc2b294, accent: 0xd8553a, glow: 0xffe08a, glow2: 0xfff6d0, plant: 0x6fb05a, plantD: 0x4c8a44, food1: 0xd8442f, food2: 0xf2c14e, food3: 0x8fc9a8, bldg: 0xf2dcc0, roof: 0xd8553a, win: 0xfff0b0 },
        look: {} },
      { bg: 0x0b100e, hemi: [0x7a8f88, 0x1a1418, 0.85], sun: [0xd8e8cc, 1.15], sunDir: [-0.5, 1, 0.3],
        g: [0x6c7178, 0x585d65, 0x26282d], rim: [0x2a2c2c, 0x222424, 0x141515], weather: 'ash', dust: 0x6a665e, smoke: 0x3c3a40,
        pal: { wood: 0x4a3f38, woodD: 0x2f2824, cloth1: 0x7a2a22, cloth2: 0xa89a7c, cloth3: 0x5a5030, metal: 0x5a616c, metalD: 0x33383f, stone: 0x4c4f54, stoneD: 0x2e3034, accent: 0xe9b22a, glow: 0xff3b2a, glow2: 0x49ff8a, plant: 0x2f3a2c, plantD: 0x1f2820, food1: 0x5a2a22, food2: 0x6a5a2a, food3: 0x2f4a40, bldg: 0x23272c, roof: 0x15171a, win: 0xff3b2a },
        look: {} },
    ],
    // the parade (course 7): the same tiles a step warmer, toward the bazaar's amber
    places: { parade: [{ g: [0xf6d79a, 0xe89c52, 0xa86a3a] }, null] },
  }),
  docks: C({
    name: ['Rainy Fish Market', 'Flooded Protein Docks'],
    mood: ['Rain on the awnings, fresh catch on ice.', 'Black water and dock machines reward flood pressure.'],
    half: 120, ground: ['planks', 'plate'], rimGround: ['water', 'water'],
    props: [['stall', 4], ['fishcrate', 5], ['barrel', 4], ['lamp', 3], ['container', 3], ['crates', 3], ['vat', 2]],
    sig: 'crane',
    themes: [
      { bg: 0x8cc4c0, hemi: [0xfff0dc, 0xa89a84, 1.08], sun: [0xfff0d0, 1.4], sunDir: [-0.4, 1, 0.5],
        g: [0xe8d3a4, 0xd9be8a, 0xa98c60], rim: [0x4f94b4, 0x67aac6, 0xc8eaf4], weather: 'rain', dust: 0xe8dcc8, smoke: 0xe4d8cc,
        pal: { wood: 0xa67a50, woodD: 0x76553a, cloth1: 0x1f8a9c, cloth2: 0xfff6e8, cloth3: 0xf2c14e, metal: 0xd8ccb8, metalD: 0x9a8c7a, stone: 0xd4c8b4, stoneD: 0xa8998a, accent: 0x1f8a9c, glow: 0xffd070, glow2: 0xbfefff, plant: 0x5fa08a, plantD: 0x3f7a6a, food1: 0xf28a7a, food2: 0xc8e4f0, food3: 0x8fb8d8, bldg: 0xdfe8ec, roof: 0x3f7fb5, win: 0xfff0b0 },
        look: { tint: [1.04, 1.0, 0.95], sat: 1.1 } },
      { bg: 0x05090c, hemi: [0x5f7f8c, 0x0c1216, 0.8], sun: [0xbcd8e0, 1.0], sunDir: [-0.4, 1, 0.5],
        g: [0x3a424a, 0x30373f, 0x121518], rim: [0x06100f, 0x0b1c18, 0x2cff9a], weather: 'rain', dust: 0x4a565c, smoke: 0x2f363c,
        pal: { wood: 0x3a342e, woodD: 0x26221e, cloth1: 0x1f4a44, cloth2: 0x8a9488, cloth3: 0x5a5030, metal: 0x4f5a64, metalD: 0x2c343c, stone: 0x3c444a, stoneD: 0x23292e, accent: 0xe9b22a, glow: 0x2cff9a, glow2: 0xff3b2a, plant: 0x1f3a34, plantD: 0x142622, food1: 0x4a2a2a, food2: 0x3a4a50, food3: 0x2a3a48, bldg: 0x1c2228, roof: 0x101418, win: 0x2cff9a },
        look: { tint: [0.94, 1.02, 1.03] } },
    ],
  }),
  festival: C({
    name: ['Street Festival', 'Blackout Street Carnival'],
    mood: ['Paper lanterns, music, a line at every booth.', 'Festival grids rot into convoy signal noise.'],
    half: 120, ground: ['cobble', 'cobble'], rimGround: ['cobble', 'dirt'],
    props: [['booth', 5], ['stall', 3], ['balloons', 3], ['lamp', 4], ['crates', 3], ['barrier', 3], ['barrel', 2]],
    sig: 'stage',
    themes: [
      { bg: 0xf0b77a, hemi: [0xffe6c8, 0xc88a6a, 1.05], sun: [0xffd9a8, 1.7], sunDir: [-0.7, 0.8, 0.2],
        g: [0xd9c4a4, 0xc4a888, 0x8a6a54], rim: [0xcdb694, 0xb89c7c, 0x7a5c48], weather: 'confetti', dust: 0xd8c4a4, smoke: 0xb8aca4,
        pal: { wood: 0xb07a4a, woodD: 0x82583a, cloth1: 0xe0527a, cloth2: 0xfaf3e4, cloth3: 0x4fb3bf, metal: 0xc9ccd4, metalD: 0x8a909c, stone: 0xd8ccb8, stoneD: 0xb4a48c, accent: 0xe0527a, glow: 0xffd27a, glow2: 0xff9ad0, plant: 0x6fb05a, plantD: 0x4c8a44, food1: 0xe0527a, food2: 0xf2c14e, food3: 0x4fb3bf, bldg: 0xf0d8b8, roof: 0x8a4a9c, win: 0xffe08a },
        look: { tint: [1.05, 0.99, 0.94] } },
      { bg: 0x08070c, hemi: [0x6a6a8c, 0x120e16, 0.75], sun: [0xb8b8e0, 0.95], sunDir: [-0.7, 0.8, 0.2],
        g: [0x3f3d44, 0x34323a, 0x121116], rim: [0x26252a, 0x1e1d22, 0x111014], weather: 'ash', dust: 0x55525c, smoke: 0x34323c,
        pal: { wood: 0x3c3238, woodD: 0x261f24, cloth1: 0x6a2248, cloth2: 0x8c8696, cloth3: 0x1f5a62, metal: 0x565a68, metalD: 0x30333e, stone: 0x44424c, stoneD: 0x2a2830, accent: 0xe9b22a, glow: 0xff2e88, glow2: 0x2ee6ff, plant: 0x2a3030, plantD: 0x1c2020, food1: 0x5a2244, food2: 0x5a5030, food3: 0x1f4a52, bldg: 0x1e1c26, roof: 0x121018, win: 0xff2e88 },
        look: { tint: [0.98, 0.97, 1.05] } },
    ],
    // the night fair (course 9): dusky lilac cobbles and lantern-blue shadows under the orange lamps
    places: { nightfair: [{ hemi: [0xd4dcf8, 0x7a6a9a, 0.98], g: [0xb4a6b8, 0x9a8caa, 0x584a70], rim: [0xa89ab0, 0x9080a0, 0x504468], look: { tint: [1.0, 0.98, 1.02], rampCool: [0.62, 0.86, 1.08] } }, null] },
  }),
  bazaar: C({
    name: ['Spice Bazaar', 'Ember Spice Foundry'],
    mood: ['Saffron, cinnamon, and a hundred bright rugs.', 'Furnace dust makes hostile statuses linger.'],
    half: 120, ground: ['tile', 'plate'], rimGround: ['dirt', 'dirt'],
    props: [['spice', 6], ['stall', 4], ['brazier', 3], ['crates', 3], ['vat', 2], ['barrel', 3], ['pillar', 3]],
    sig: 'furnace',
    themes: [
      { bg: 0xe8b46a, hemi: [0xffe8c0, 0xc8905a, 1.1], sun: [0xffe0a8, 1.8], sunDir: [-0.3, 1, 0.6],
        g: [0xe8c890, 0xd4a868, 0x9a7044], rim: [0xdcb878, 0xc8a060, 0x9a7044], weather: 'motes', dust: 0xe8c890, smoke: 0xc0a890,
        pal: { wood: 0xa86a3c, woodD: 0x7a4a2a, cloth1: 0xc8442f, cloth2: 0xf2c14e, cloth3: 0x7a3f9c, metal: 0xd4b06a, metalD: 0x9a7a44, stone: 0xe8d0a0, stoneD: 0xc4a470, accent: 0xc8442f, glow: 0xffb04a, glow2: 0xffe08a, plant: 0x7fa04a, plantD: 0x5a7a34, food1: 0xd8442f, food2: 0xf2a02e, food3: 0xe8d04a, bldg: 0xecd0a0, roof: 0xc8442f, win: 0xffd27a },
        look: { tint: [1.05, 1.0, 0.92] } },
      { bg: 0x0e0806, hemi: [0x8a6a58, 0x180c08, 0.75], sun: [0xffb88a, 0.95], sunDir: [-0.3, 1, 0.6],
        g: [0x4a4038, 0x3c342e, 0x161210], rim: [0x241c18, 0x1c1512, 0x100c0a], weather: 'embers', dust: 0x5a4a40, smoke: 0x2c2422,
        pal: { wood: 0x3a2a22, woodD: 0x241a16, cloth1: 0x7a2418, cloth2: 0x8a6a3a, cloth3: 0x3a2030, metal: 0x5c5048, metalD: 0x342c28, stone: 0x4a3f38, stoneD: 0x2a2420, accent: 0xe9b22a, glow: 0xff6a1a, glow2: 0xffb030, plant: 0x2a2a20, plantD: 0x1c1c16, food1: 0x6a2418, food2: 0x7a4a18, food3: 0x6a5a20, bldg: 0x241c1a, roof: 0x140f0e, win: 0xff6a1a },
        look: { tint: [1.06, 0.98, 0.92] } },
    ],
  }),
  peak: C({
    name: ['Frozen Parfait Peak', 'Cryo-Dairy Vault'],
    mood: ['Powder snow, sweet cream, sprinkles on everything.', 'Gene-storage bunker. The cold keeps what was bred here.'],
    half: 120, ground: ['ice', 'plate'], rimGround: ['ice', 'ice'],
    props: [['iceblock', 5], ['pine', 4], ['parfait', 3], ['stall', 2], ['crates', 3], ['lamp', 3], ['vat', 3]],
    sig: 'parfaitBig',
    themes: [
      { bg: 0xf4dce0, hemi: [0xffffff, 0xe0d0e0, 1.3], sun: [0xfff0d8, 1.7], sunDir: [-0.5, 1, 0.3],
        g: [0xffffff, 0xffe2ee, 0xb8d8f0], gk: 1.65, rim: [0xffffff, 0xe8f2ff, 0xc4d8ee], weather: 'snow', dust: 0xfffaf4, smoke: 0xf0e4e0,
        pal: { wood: 0xa87a5a, woodD: 0x7a563e, cloth1: 0xf08aa8, cloth2: 0xffffff, cloth3: 0x8ad4d8, metal: 0xe8dcd4, metalD: 0xb0a098, stone: 0xf0e4dc, stoneD: 0xc8b4b0, accent: 0xf08aa8, glow: 0xfff0b0, glow2: 0xbfefff, plant: 0x4f8f7a, plantD: 0x3a6e5e, food1: 0xf08aa8, food2: 0xfff2c8, food3: 0x8a5a3c, bldg: 0xf4f0ea, roof: 0xf08aa8, win: 0xffe9a0 },
        look: { tint: [1.03, 1.0, 0.97], sat: 1.08 } },
      { bg: 0x05080e, hemi: [0x7a9ac0, 0x0a1018, 0.85], sun: [0xc0dcff, 1.05], sunDir: [-0.5, 1, 0.3],
        g: [0x3c4654, 0x323a48, 0x12161c], rim: [0x56687c, 0x485a6e, 0x2a3644], weather: 'snow', dust: 0x8a9cb0, smoke: 0x44505c,
        pal: { wood: 0x2e343c, woodD: 0x1e2228, cloth1: 0x2a4a6a, cloth2: 0x8a98a8, cloth3: 0x1f4a52, metal: 0x566474, metalD: 0x2e3844, stone: 0x485464, stoneD: 0x28303c, accent: 0xe9b22a, glow: 0x4ad8ff, glow2: 0xff3b2a, plant: 0x1f2c34, plantD: 0x141c22, food1: 0x4a8ab0, food2: 0x8ab0c8, food3: 0x2a3a4a, bldg: 0x1a2028, roof: 0x0e1218, win: 0x4ad8ff },
        look: { tint: [0.94, 0.99, 1.07] } },
    ],
    // the vault (course 10): the same snow family with darker plum paving, so the Long Table is the light thing in the room
    places: { vault: [{ hemi: [0xf4eafc, 0xb098c0, 1.05], sun: [0xffe8c8, 1.6], g: [0x9a86ac, 0x8774a0, 0x54446c], gk: 1, rim: [0xb7a6c4, 0xa391b4, 0x6a5884], look: { tint: [1.0, 0.99, 1.02], sat: 1.08 } }, null] },
  }),
  kitchen: C({
    name: ['Dim Sum Kitchen', 'Steam Canteen Block'],
    mood: ['Bamboo steamers stacked to the ceiling.', 'An automated bunker canteen, still serving no one.'],
    half: 120, ground: ['tile', 'tile'], rimGround: ['tile', 'dirt'],
    props: [['steamer', 6], ['wok', 3], ['counter', 4], ['crates', 3], ['pillar', 3], ['vat', 2], ['barrel', 2]],
    sig: 'bigpot',
    themes: [
      { bg: 0xe8c8a0, hemi: [0xf6f6ee, 0xc8a080, 1.1], sun: [0xffe8c8, 1.6], sunDir: [-0.4, 1, 0.4],
        g: [0xd2ebe6, 0x4fb0a4, 0x5f8588], rim: [0xd9a880, 0xc4906a, 0x8a6048], weather: 'steam', dust: 0xf2ead8, smoke: 0xe8e4dc,
        pal: { wood: 0xc89a5a, woodD: 0x9a7040, cloth1: 0xc83a2f, cloth2: 0xf2ead8, cloth3: 0xe9b22a, metal: 0xc9814a, metalD: 0x8f5632, stone: 0xdce6e2, stoneD: 0xa6b8b6, accent: 0xc83a2f, glow: 0xffb04a, glow2: 0xfff0c8, plant: 0x6fa85a, plantD: 0x4c8244, food1: 0xf6ecd8, food2: 0xf2c8a0, food3: 0x8fc9a8, bldg: 0xe4ebe6, roof: 0xc83a2f, win: 0xffe08a },
        look: { tint: [1.0, 1.0, 0.98] } },
      { bg: 0x090b08, hemi: [0x8a9070, 0x12140c, 0.8], sun: [0xe0e4b0, 1.0], sunDir: [-0.4, 1, 0.4],
        g: [0x5e6358, 0x44554c, 0x1c1f15], rim: [0x24261f, 0x1c1e18, 0x10110c], weather: 'steam', dust: 0x5a5c50, smoke: 0x6a6c60,
        pal: { wood: 0x3a362a, woodD: 0x26231c, cloth1: 0x6a221c, cloth2: 0x8a8870, cloth3: 0x6a5a20, metal: 0x5a5e54, metalD: 0x33362f, stone: 0x484a40, stoneD: 0x2a2c24, accent: 0xe9b22a, glow: 0xc8e04a, glow2: 0xff3b2a, plant: 0x2a3020, plantD: 0x1c2016, food1: 0x5a5848, food2: 0x4a4838, food3: 0x2f4034, bldg: 0x1e2019, roof: 0x121310, win: 0xc8e04a },
        look: { tint: [1.0, 1.02, 0.92] } },
    ],
  }),
};
