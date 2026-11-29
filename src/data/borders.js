// @ts-check
// What stands beyond the edge of each level (game/skyline.js builds it). Keyed by the mission's world seed, so the ten
// missions do not share one surround. Colours are [market, war] pairs where the two layers differ.
//   a / b      storeys of the edge row and of the tall row behind it
//   pitched    share of edge-row buildings with a pitched roof
//   feats      landmark kinds that break the skyline (repeats weight the draw); featRate is their share of the tall row
//   horizon    what closes the view: hills | peaks | city | harbour | stacks
//   dress      shares of edge-row buildings carrying each bold feature
//   amb        sounds from beyond the edge: bell | gull | traffic | horn | wind | fight (the war layer always adds fight)
const WAR_WALL = [0x687086, 0x76809a, 0x5c6478, 0x7c6c78, 0x687a80];
const WAR_ROOF = [0x3a3d4a, 0x444856, 0x4c4048];

export const BORDERS = {
  11: { id: 'oldtown', mission: 'm1', walls: [[0xf0d8b8, 0xe8c0a0, 0xf4e4c8, 0xe0b8b0, 0xd8e0e8], WAR_WALL], roofs: [[0xc8583a, 0xb86a4a, 0x8a6a4a, 0xd88a4a], WAR_ROOF],
    accent: [0xff5a7a, 0x3ac8b8, 0xffd84a, 0xff8a3a], a: [3, 4], b: [5, 8], pitched: 0.6, feats: ['clock', 'watertower', 'spire', 'billboard'], featRate: 0.16, horizon: 'hills',
    dress: { awning: 0.8, sign: 0.3, balcony: 0.35, escape: 0.05 }, amb: ['bell', 'traffic'] },
  23: { id: 'harbour', mission: 'm2', walls: [[0xd8e0e8, 0xc8b8a0, 0xe8c0a0, 0xb8c8d0, 0xf0d8b8], WAR_WALL], roofs: [[0x6a8aa8, 0x8a6a4a, 0xc8583a], WAR_ROOF],
    accent: [0x3aa0c0, 0xff5a3a, 0xffd84a], a: [2, 4], b: [4, 7], pitched: 0.25, feats: ['crane', 'crane', 'silo', 'lighthouse', 'gasometer'], featRate: 0.34, horizon: 'harbour',
    dress: { awning: 0.3, sign: 0.45, balcony: 0.1, escape: 0.2 }, amb: ['gull', 'horn', 'bell'] },
  37: { id: 'fairground', mission: 'm3', walls: [[0xfff0d8, 0xffd0c0, 0xd8f0e0, 0xf8e0a8, 0xe8d0f0], WAR_WALL], roofs: [[0xff7a8a, 0x5ac8c0, 0xffc84a, 0xc890ff], WAR_ROOF],
    accent: [0xff5a7a, 0x4ac8ff, 0xffd84a, 0xc890ff], a: [2, 4], b: [5, 9], pitched: 0.4, feats: ['ferris', 'tent', 'tent', 'tower', 'billboard'], featRate: 0.3, horizon: 'city',
    dress: { awning: 0.7, sign: 0.4, balcony: 0.25, escape: 0.05 }, amb: ['bell', 'traffic', 'gull'] },
  41: { id: 'factory', mission: 'm4', walls: [[0xc8a890, 0xb89880, 0xd8c8b8, 0xa8b0b8, 0xc0b0a0], WAR_WALL], roofs: [[0x7a6a5a, 0x8a8f98, 0xa85a3a], WAR_ROOF],
    accent: [0xff8a3a, 0xffd84a, 0x3ac8b8], a: [3, 5], b: [5, 9], pitched: 0.1, feats: ['chimney', 'chimney', 'silo', 'watertower', 'gasometer'], featRate: 0.36, horizon: 'stacks',
    dress: { awning: 0.2, sign: 0.4, balcony: 0.05, escape: 0.5 }, amb: ['traffic', 'horn'] },
  53: { id: 'heights', mission: 'm5', walls: [[0xe8e4dc, 0xd0d8e0, 0xc8d0c0, 0xf0e8d8], WAR_WALL], roofs: [[0x5a7a8a, 0x8a8f98, 0x6a8a5a], WAR_ROOF],
    accent: [0x4ac8ff, 0xffd84a, 0xff5a7a], a: [3, 5], b: [6, 11], pitched: 0.3, feats: ['mast', 'mast', 'dome', 'tower', 'watertower'], featRate: 0.26, horizon: 'peaks',
    dress: { awning: 0.4, sign: 0.25, balcony: 0.4, escape: 0.1 }, amb: ['wind', 'bell'] },
  67: { id: 'downtown', mission: 'm6', walls: [[0xd8e0e8, 0xc0ccd8, 0xe8dcc8, 0xb8c0d0, 0xf0e4d4], WAR_WALL], roofs: [[0x5a6a7a, 0x8a8f98, 0x4a5a6a], WAR_ROOF],
    accent: [0xff5a7a, 0x4ac8ff, 0xffd84a, 0x8dff6a], a: [4, 6], b: [9, 16], pitched: 0.05, feats: ['tower', 'tower', 'billboard', 'billboard', 'mast'], featRate: 0.3, horizon: 'city',
    dress: { awning: 0.5, sign: 0.65, balcony: 0.2, escape: 0.3 }, amb: ['traffic', 'horn'] },
  71: { id: 'seafront', mission: 'm7', walls: [[0xfff4e4, 0xffe0d0, 0xd8f0f0, 0xf8e8b8, 0xe8d8f0], WAR_WALL], roofs: [[0xc8583a, 0x6a8aa8, 0xffb0a0], WAR_ROOF],
    accent: [0xff5a7a, 0x3ac8b8, 0xffd84a], a: [3, 5], b: [5, 9], pitched: 0.3, feats: ['lighthouse', 'ferris', 'dome', 'billboard', 'crane'], featRate: 0.28, horizon: 'harbour',
    dress: { awning: 0.7, sign: 0.3, balcony: 0.7, escape: 0.05 }, amb: ['gull', 'bell', 'horn'] },
  83: { id: 'railyard', mission: 'm8', walls: [[0xb8a898, 0xc8b8a0, 0xa8b0b8, 0xd0c0b0], WAR_WALL], roofs: [[0x6a5a4a, 0x8a8f98, 0x9a4a3a], WAR_ROOF],
    accent: [0xffd84a, 0xff5a3a, 0x3aa0c0], a: [2, 4], b: [4, 8], pitched: 0.2, feats: ['gasometer', 'crane', 'watertower', 'watertower', 'chimney', 'silo'], featRate: 0.4, horizon: 'stacks',
    dress: { awning: 0.15, sign: 0.4, balcony: 0.05, escape: 0.45 }, amb: ['horn', 'traffic'] },
  97: { id: 'cathedral', mission: 'm9', walls: [[0xe8dcc8, 0xd8ccb8, 0xf0e4d4, 0xc8c0b0, 0xe0d0c0], WAR_WALL], roofs: [[0x5a7a6a, 0x8a6a4a, 0x6a6a8a], WAR_ROOF],
    accent: [0xffd84a, 0xc890ff, 0xff5a7a], a: [3, 5], b: [6, 10], pitched: 0.5, feats: ['spire', 'spire', 'dome', 'clock', 'tower'], featRate: 0.3, horizon: 'hills',
    dress: { awning: 0.5, sign: 0.2, balcony: 0.4, escape: 0.05 }, amb: ['bell', 'bell', 'traffic'] },
  101: { id: 'core', mission: 'm10', walls: [[0xf4ecd8, 0xe8dcc0, 0xfff4e4, 0xd8d0c0], [0x545868, 0x4a4e5e, 0x5c5466, 0x444856]], roofs: [[0x8a6a8a, 0x6a5a7a, 0xc8a84a], WAR_ROOF],
    accent: [0xc890ff, 0xffd84a, 0xff5a7a], a: [4, 6], b: [10, 17], pitched: 0.1, feats: ['monolith', 'monolith', 'tower', 'mast', 'dome'], featRate: 0.4, horizon: 'city',
    dress: { awning: 0.3, sign: 0.3, balcony: 0.5, escape: 0.2 }, amb: ['wind', 'bell'] },
};

export const borderFor = (seed) => BORDERS[seed] || BORDERS[11];
