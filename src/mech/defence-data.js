// @ts-check
// The player's defence: three ways to stay up, and small resistances to named threats. Data and pure rules only (no imports),
// so the build screen, the fight (game/player.js takeDamage) and tests/balance-sim.mjs all read the same numbers.
//
//   plating   takes a flat amount off EVERY hit. Best against many small hits (swarm bites, suppression ticks, gunfire);
//             next to nothing against one big hit (a siege shell, a marked blow).
//   shield    a layer over the hull that soaks whatever arrives, then needs `delay` seconds unhit before it refills. Best
//             against bursts with gaps between them (siege shells, lancer shots, marked blows); gone under steady fire.
//   evasion   the dash comes back sooner, and for a moment after a dash begins whatever lands only grazes. Best against
//             anything marked on the ground, for a player who dashes; nothing at all for one who stands still.
//
// Every head, core, arm set, chassis, back unit and shoulder fitting leans ONE way (`leanOf`) and adds its slot's points to
// that type, so the three are builds, not a slot. A build is named after the type it has most of.
// Resistances (`RESIST`): a handful of parts each, small numbers, summed and capped at `resCap`: never immunity.
// Hits are told apart by `info.from` ('siege' a hostile lobbed shell, 'suppress' a suppression lane, 'swarm' a swarm's
// bite/rush/stomp, 'burn' a burning patch) or `info.kind === 'flame'`; shoves go through the frame's `shoveK`.
// Boss attacks (game/bosskit.js: info.atk + info.share, a share of MAX hull): everything a build takes off one of them, all
// told, is at most `bossCut` of it, so a tank cannot turn a skill check into chip damage; a dodge, a parry and a timed
// barrier still stop one outright (those are the player's own answers). Agreed with the boss kit: see bosskit.js `hurt`.
// The same cut holds for a boss attack's push: a heavy frame, a ballast tail or a shove resistance keeps at least
// 1 - bossCut of it (game/framefx.js fxPre), so a ring-out or a shove into a hazard stays a skill check.
export const DEFENCE = {
  pts: { core: 3, legs: 3, arms: 2, head: 2, back: 1, shoulder: 1, tail: 1, mantle: 1 },   // what a part in that slot adds to the type it leans to
  // measured (scratch lab, one threat at a time): ordinary hostile hits are 9-18 hull, so 0.8/point took 46-69% off everything, siege
  // and marked blows included; 0.3/point is about a quarter off a 9-point bite and an eighth off an 18-point blow at 7-10 points
  plate: { per: 0.3, cap: 0.5 },             // hull points off every hit, per point; a hit never loses more than `cap` of itself
  shield: { per: 11, delay: 4, fill: 0.3 },  // layer size per point; seconds unhit before it refills; share of the layer back a second
  evade: { cd: 0.04, cdMax: 0.4, win: 0.5, winPer: 0.05, graze: 0.05, grazeMax: 0.55 }, // dash recovery cut per point; graze window (s) and how much of a hit it turns aside
  resCap: 0.5, bossCut: 0.25,
  // which way a part leans, read from its own numbers (first rule that fits; `else` is the middle of the road)
  lean: {
    head: [['plate', (p) => p.armor >= 180], ['evade', (p) => p.weight <= 45], ['shield']],
    core: [['shield', (p) => p.energy >= 145], ['plate', (p) => p.armor >= 400], ['evade', (p) => p.weight <= 165], ['shield']],
    arms: [['plate', (p) => p.armor >= 230], ['evade', (p) => p.rof >= 1.1 || p.weight <= 75], ['shield']],
    legs: [['plate', (p) => p.load >= 880], ['evade', (p) => p.speed >= 10.2 || p.fly], ['shield']],
  },
  // back units by what they do, shoulder fittings and the starter parts by name
  bk: { armor: 'plate', taunt: 'plate', thorns: 'plate', cover: 'plate', sentry: 'plate', mortar: 'plate', arty: 'plate', scale: 'plate', railpack: 'plate', gatturret: 'plate', jetslam: 'plate', flak: 'plate',
    shield: 'shield', jelly: 'shield', field: 'shield', mirror: 'shield', cool: 'shield', repair: 'shield', medic: 'shield', cleanse: 'shield', opening: 'shield', over: 'shield', pulse: 'shield', ring: 'shield', beacon: 'shield', ion: 'shield', cryobomb: 'shield', tether: 'shield', amp: 'shield', bitrack: 'shield',
    boost: 'evade', blink: 'evade', decoy: 'evade', chrono: 'evade', copy: 'evade', drone: 'evade', wing: 'evade', missile: 'evade', swarm: 'evade', mines: 'evade', barrage: 'evade', ventburst: 'evade', income: 'evade', grapple: 'evade', carpet: 'evade', autoload: 'evade' },
  id: { head_std: 'shield', arms_shell: 'shield', arms_fang: 'evade', sh_plate: 'plate', sh_spike: 'plate', sh_stack: 'plate', sh_battery: 'shield', sh_lamp: 'shield', sh_bell: 'shield', sh_syrup: 'shield', sh_frost: 'shield', sh_fluff: 'shield', sh_fan: 'evade', sh_pod: 'evade', sh_spark: 'evade', sh_skillet: 'evade', sh_egg: 'evade', sh_steam: 'evade',
    tl_paddle: 'plate', tl_fan: 'plate', tl_stripe: 'plate', tl_weight: 'plate', tl_club: 'plate', tl_quill: 'plate',
    tl_boar: 'plate', tl_walrus: 'plate', tl_penguin: 'plate', tl_badger: 'plate', tl_mammoth: 'plate', tl_crab: 'plate',
    tl_brush: 'shield', tl_newt: 'shield', tl_boom: 'shield', tl_hook: 'shield', tl_axolotl: 'shield', tl_kelp: 'shield', tl_piping: 'shield',
    tl_yeti: 'shield', tl_cobra: 'shield', tl_kraken: 'shield', tl_python: 'shield', tl_oyster: 'shield', tl_sheep: 'shield', tl_seal: 'shield', tl_caterpillar: 'shield',
    tl_shark: 'evade', tl_cheetah: 'evade', tl_curl: 'evade', tl_rudder: 'evade', tl_rattle: 'evade', tl_sting: 'evade', tl_gecko: 'evade', tl_viper: 'evade', tl_prawn: 'evade',
    tl_salamander: 'evade', tl_mantis: 'evade', tl_lynx: 'evade', tl_hare: 'evade', tl_goat: 'evade', tl_metronome: 'evade',
    mt_shell: 'plate', mt_trophy: 'plate', mt_wheel: 'plate', mt_drum: 'plate', mt_potlid: 'plate', mt_quills: 'plate',
    mt_plume: 'shield', mt_parasol: 'shield', mt_banner: 'shield', mt_fin: 'shield', mt_sensor: 'shield', mt_cloche: 'shield', mt_candle: 'shield', mt_sundae: 'shield', mt_lantern: 'shield', mt_gills: 'shield', mt_hive: 'shield', mt_censer: 'shield', mt_prism: 'shield',
    mt_bat: 'evade', mt_goose: 'evade', mt_dorsal: 'evade', mt_frill: 'evade', mt_mane: 'evade', mt_boiler: 'evade', mt_windmill: 'evade', mt_bell: 'evade', mt_magnet: 'evade', mt_siren: 'evade' },
};
export const DEF_TYPES = ['plate', 'shield', 'evade'];
// names and one-line rules: [market, war]
export const DEF_TEXT = {
  plate: { n: ['Crust', 'Plating'], build: ['Crusty', 'PLATED'],
    d: ['Every knock lands a little softer. Best against lots of little nips and sprinkles; a big splat barely notices it.', 'A flat amount off every hit. Best against swarm bites, suppression and gunfire; weak against one big hit.'] },
  shield: { n: ['Glaze', 'Shield'], build: ['Glazed', 'SHIELDED'],
    d: ['A glaze that soaks up whatever lands, then sets again after a quiet moment. Best against big splats with a pause between; steady sprinkles keep it off.', 'A layer over the hull that absorbs, then refills after a few seconds unhit. Best against siege shells and bursts; weak under sustained fire.'] },
  evade: { n: ['Footwork', 'Evasion'], build: ['Light-footed', 'EVASIVE'],
    d: ['Your dash comes back sooner, and for a moment after you dash, whatever lands only brushes you. Best against anything marked on the floor, if you move.', 'Dash recovers sooner, and for a moment after a dash begins hits only graze. Best against marked attacks for a pilot who dodges; nothing if you stand still.'] },
};
// what each resistance is called and what it answers
export const RES_TEXT = {
  siege: { n: ['Ladle dollops', 'Siege blasts'], d: ['dollops ladled from far off', 'shells lobbed onto a marked area'] },
  suppress: { n: ['Sprinkle lanes', 'Suppression'], d: ['a steady sprinkle down a marked lane', 'suppression lanes'] },
  swarm: { n: ['Nibbles', 'Swarm bites'], d: ['nips from the little ones', 'swarm rushes, pops and stomps'] },
  burn: { n: ['Hot patches', 'Burn zones'], d: ['hot patches and flames', 'burning ground and flame'] },
  shove: { n: ['Bumps', 'Shoves'], d: ['being bumped about', 'knockback'] },
};
export const RES_KEYS = Object.keys(RES_TEXT);
// A handful of parts each. Small on purpose: two or three together are a choice, and `resCap` stops a stack.
export const RESIST = {
  // siege: built low and wide, or with something overhead
  legs_tread: { siege: 0.2 }, legs_shell: { siege: 0.2 }, legs_armadillo: { siege: 0.15 }, head_cloche: { siege: 0.2, suppress: 0.15 }, head_triceratops: { siege: 0.15, suppress: 0.15 }, head_colander: { siege: 0.15 }, head_rhino: { siege: 0.15 }, head_mammoth: { siege: 0.15 }, head_lobster: { siege: 0.15 }, head_armadillo: { siege: 0.15 }, head_golem: { siege: 0.15 }, head_std: { siege: 0.1 }, core_benedict: { siege: 0.15 }, arms_slab: { siege: 0.15 }, arms_mortar: { siege: 0.15 }, arms_shell: { siege: 0.15 }, sh_plate: { siege: 0.1 }, b_cover: { siege: 0.15 }, mt_parasol: { siege: 0.15 }, mt_cloche: { siege: 0.15 }, mt_potlid: { siege: 0.2 }, tl_club: { siege: 0.1 }, tl_oyster: { siege: 0.15 }, tl_mammoth: { siege: 0.15, shove: 0.15 },
  // suppression: sloped fronts and fast feet
  arms_shield: { suppress: 0.2 }, arms_buckler: { suppress: 0.2 }, head_heavy: { suppress: 0.15 }, head_toque: { suppress: 0.1 }, head_crab: { suppress: 0.15 }, head_owl: { suppress: 0.15 }, head_giraffe: { suppress: 0.15 }, head_walrus: { suppress: 0.15 }, core_burrito: { suppress: 0.15 }, legs_hover: { suppress: 0.15 }, legs_cheetah: { suppress: 0.15 }, b_mirror: { suppress: 0.1 }, sh_fluff: { suppress: 0.15 }, sh_steam: { suppress: 0.1 }, tl_brush: { suppress: 0.1 }, mt_shell: { suppress: 0.15 }, mt_sensor: { suppress: 0.1 }, tl_boar: { suppress: 0.1 }, tl_crab: { suppress: 0.15 },
  // swarm: nothing to get a grip on
  legs_porcupine: { swarm: 0.25 }, head_porcupine: { swarm: 0.15 }, head_rooster: { swarm: 0.15 }, head_mantis: { swarm: 0.15 }, head_prawn: { swarm: 0.1 }, core_porcupine: { swarm: 0.15 }, legs_hex: { swarm: 0.15 }, arms_quill: { swarm: 0.2 }, core_armadillo: { swarm: 0.15 }, sh_spike: { swarm: 0.15 }, b_thorns: { swarm: 0.15 }, legs_batwing: { swarm: 0.15 }, tl_fan: { swarm: 0.15 }, tl_quill: { swarm: 0.15 }, tl_sheep: { swarm: 0.15 }, mt_quills: { swarm: 0.15 }, mt_drum: { swarm: 0.15 },
  // burn: wet, cold or well insulated
  core_salamander: { burn: 0.25 }, legs_salamander: { burn: 0.2 }, head_sorbet: { burn: 0.2 }, head_kettle: { burn: 0.15, swarm: 0.1 }, head_brulee: { burn: 0.1 }, head_salamander: { burn: 0.15 }, head_newt: { burn: 0.15 }, head_axolotl: { burn: 0.15 }, head_yeti: { burn: 0.2 }, head_oyster: { burn: 0.15 }, core_yeti: { burn: 0.2 }, legs_walrus: { burn: 0.15 }, head_penguin: { burn: 0.15 }, legs_axolotl: { burn: 0.15 }, arms_mitt: { burn: 0.2 }, arms_fist: { burn: 0.15 }, arms_frill: { burn: 0.15 }, sh_fan: { burn: 0.15 }, sh_frost: { burn: 0.1 }, b_cool: { burn: 0.2 }, tl_newt: { burn: 0.15 }, tl_axolotl: { burn: 0.15 }, tl_salamander: { burn: 0.15 }, tl_yeti: { burn: 0.2 }, tl_penguin: { burn: 0.1 }, mt_gills: { burn: 0.2 }, mt_sundae: { burn: 0.15 }, mt_fin: { burn: 0.1 },
  // shoves: planted, heavy or low
  legs_pillar: { shove: 0.3 }, legs_quad: { shove: 0.2 }, legs_tripod: { shove: 0.2 }, legs_yeti: { shove: 0.2 }, core_mammoth: { shove: 0.2 }, core_golem: { shove: 0.2 }, arms_trunk: { shove: 0.15 }, arms_heavy: { shove: 0.15 }, head_ram: { shove: 0.15 }, head_boar: { shove: 0.15 }, head_goat: { shove: 0.15 }, head_hammer: { shove: 0.1 }, head_beaver: { shove: 0.1 }, b_taunt: { shove: 0.15 }, sh_stack: { shove: 0.2 }, tl_paddle: { shove: 0.15 }, tl_weight: { shove: 0.15 }, tl_walrus: { shove: 0.15 }, tl_badger: { shove: 0.15 }, tl_goat: { shove: 0.15 }, mt_trophy: { shove: 0.15 }, mt_wheel: { shove: 0.15 },
};

const KINDS = { head: 1, core: 1, arms: 1, legs: 1, back: 1, shoulder: 1, tail: 1, mantle: 1 };
// 'plate' | 'shield' | 'evade' | null (a part that takes no side: an empty slot, or a slot that is not part of the frame's defence)
export function leanOf(p) {
  if (!p || !KINDS[p.kind]) return null;
  if (DEFENCE.id[p.id]) return DEFENCE.id[p.id];
  if (p.kind === 'back') return DEFENCE.bk[p.bk] || null;
  if (p.kind === 'shoulder' || p.kind === 'tail' || p.kind === 'mantle') return null;
  for (const r of DEFENCE.lean[p.kind]) if (!r[1] || r[1](p)) return r[0];
  return null;
}
// Stamps each part with its lean (`def`), the points it adds (`defPts`) and any resistances (`res`). Called once by mech/parts.js.
export function tagDefence(PARTS) {
  for (const id in PARTS) { const p = PARTS[id], l = leanOf(p); if (l) { p.def = l; p.defPts = DEFENCE.pts[p.kind]; } if (RESIST[id]) p.res = RESIST[id]; }
}
// The sheet: points by type, what they come to, the build's name. Adds to a computeStats() result:
//   def { pts: { plate, shield, evade }, type, res: { siege, suppress, swarm, burn, shove } }
//   plate (hull points off every hit), ward (shield layer size), slip (graze window, s), graze (share turned aside), dash.cd shortened
export function applyDefence(st) {
  const pts = { plate: 0, shield: 0, evade: 0 }, res = {};
  const ps = st.parts, seen = [ps.head, ps.core, ps.arms, ps.legs, ps.bl, ps.br, ps.sl, ps.sr, ps.tail, ps.mantle];
  for (const p of seen) { if (!p) continue; if (p.def) pts[p.def] += p.defPts || 0; if (p.res) for (const k in p.res) res[k] = (res[k] || 0) + p.res[k]; }
  for (const k of RES_KEYS) res[k] = Math.min(DEFENCE.resCap, +(res[k] || 0).toFixed(3));
  const E = DEFENCE.evade, top = Math.max(pts.plate, pts.shield, pts.evade);
  st.def = { pts, res, type: !top ? null : pts.plate === top ? 'plate' : pts.shield === top ? 'shield' : 'evade' };
  st.plate = +(pts.plate * DEFENCE.plate.per).toFixed(1);
  st.ward = Math.round(pts.shield * DEFENCE.shield.per);
  st.graze = pts.evade ? Math.min(E.grazeMax, pts.evade * E.graze) : 0;
  st.slip = pts.evade ? +(E.win + pts.evade * E.winPer).toFixed(2) : 0;
  st.dashCut = Math.min(E.cdMax, pts.evade * E.cd);
  if (st.dash && st.dashCut) st.dash = { ...st.dash, cd: st.dash.cd * (1 - st.dashCut) };
  return st;
}
// Which resistance answers a hit (null: none does).
export const resKey = (info) => (!info ? null : info.from === 'siege' || info.from === 'suppress' || info.from === 'swarm' || info.from === 'burn' ? info.from : info.kind === 'flame' ? 'burn' : null);
// What a hit of `d` comes to after resistance, a graze and plating. S: the sheet (def, plate, graze); slipping: inside the
// graze window; info: the hit. For a boss attack the result never drops under (1 - bossCut) of info.share x maxHp.
export function soften(S, d, info, slipping, maxHp) {
  if (!S || !S.def || !(d > 0)) return d;
  const k = resKey(info), boss = info && info.atk !== undefined && info.share > 0;
  if (k && S.def.res[k]) d *= 1 - S.def.res[k];
  if (slipping && S.graze) d *= 1 - S.graze;
  if (S.plate && !boss) d = Math.max(d * (1 - DEFENCE.plate.cap), d - S.plate);
  return d;
}
// The least of a boss attack that must reach the hull whatever the build (0 for anything else).
export const bossFloor = (info, maxHp) => (info && info.atk !== undefined && info.share > 0 ? (1 - DEFENCE.bossCut) * info.share * maxHp : 0);
