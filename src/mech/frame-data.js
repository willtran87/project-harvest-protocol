// @ts-check
// What each slot is FOR, as data (pure: parts.js imports this, so no rendering imports here).
//   heads decide how you aim and see  -> OPTIC, one per head (HEAD_OPTIC)
//   cores decide how you spend        -> REACTOR, one per core (CORE_REACTOR)
//   legs each have a movement verb    -> DASH (the dash types and their names), LEG_DASH (which chassis has which)
//   weight is a real axis             -> WEIGHT_PERK (what a light or a heavy frame gets that the other cannot)
// The fight runs them in game/framefx.js; every kind has its own cue in game/cues.js (FRAME_CUE), checked by tests/ability-cues.mjs.
// Text pairs are [market, war]. Numbers quoted in the text are the ones in FX below: change both together.

// ---- tunables read by game/framefx.js ----
export const FX = {
  // head optics
  lead: { near: 3.2, every: 0.12 },                    // cursor within `near` of a hostile: shots are aimed where it will be
  multi: { n: 3, r: 9 },                               // homing shots cycle through up to n hostiles within r of the cursor
  weak: { every: 5, dur: 3, near: 4.5 },               // every `every` s the hostile nearest the cursor shows a weak point for `dur` s (+30% taken)
  threat: { r: 14, soft: 0.4, cd: 4 },                 // hostiles behind you are pinged; one hit from behind every `cd` s is cut by `soft`
  squad: { r: 34 },                                    // the hostile to deal with first is marked (+30% taken) while within r
  ping: { every: 7, dur: 4, max: 84 },                 // a ring sweeps out to table-map range and shows every hostile, which way it faces, and anything hidden
  focus: { t: 1.2, near: 2.6, crit: 0.25, spread: 0.5 }, // cursor held on one hostile for t s: +crit and tighter spread until you look away
  tag: { dur: 4, cd: 8 },                              // a critical hit tags the hostile (+30% taken from everything) for dur s; cd per hostile
  // core reactors
  reserve: { amt: 40, cd: 20 },
  burst: { r: 5.5, dmg: 90, k: 0.6, cool: 0.4 },       // overheat blast: dmg + k x heat capacity; recovery `cool` faster
  furnace: { dmg: 0.22 },                              // + damage at full heat
  shield: { min: 0.35, share: 0.5, per: 2.5 },         // above `min` energy, `share` of a hit is paid in energy, 1 energy per `per` damage (measured: a 220 pool soaks about 360 before it drops out)
  overflow: { min: 0.75, drain: 8, dmg: 0.18 },
  coldsnap: { idle: 1.2, fast: 2, slow: 0.3 },         // extra cooling x `fast` after `idle` s without firing; `slow` of cooling lost while firing
  kinetic: { dump: 0.18, kill: 10 },
  heatplate: { cut: 0.22, over: 1.15 },
  ventscald: { r: 5.5, k: 2.2 },                       // a manual vent scalds for k x the heat vented
  // movement verbs
  hop: { safe: 0.1 }, kick: { speed: 1.3, refund: 0.6, safe: 0.2, time: 0.26 }, skate: { after: 0.5, speed: 1.2 },
  anchor: { plant: 0.35, spread: 0.5, range: 1.2, front: 0.3, dmg: 0.15 },
  // weight
  fleet: { again: 2.5 },                               // a light frame may dash twice in a row, once every `again` s
  jugger: { shove: 0.25, hit: 1.6, blast: 0.9 },       // a heavy frame keeps `shove` of any push, hits `hit` x harder with its body, takes `blast` of blasts
  // arms
  guard: { wait: 0.4, speed: 0.85 }, parry: { win: 0.3, cd: 1.0, whiff: 0.6, back: 2 },
  charge: { max: 1.2, k: 1.25 }, fan: { cut: 0.375, held: 0.88 }, windup: { t: 2.5, lo: 0.85, hi: 1.4, spread: 0.4 },
  swap: { rest: 0.6, max: 2, dmg: 1.8 }, twohand: { one: 1.35, spread: 0.6, both: 0.88 }, dualfire: { dmg: 1.18, heat: 1.15 },
  alternate: { rate: 1.15, heat: 0.75, one: 0.9 }, burst3: { n: 3, rate: 1.08 }, combo: { n: 3, win: 1.4, dmg: 2.2 }, yank: { cd: 5, min: 6, pull: 14, slow: 1 }, autotrack: { near: 4 },
  lobber: { tk: 0.75, aoe: 1.18, plain: 0.9 }, conduit: { hold: 0.8, dmg: 1.22, range: 1.15, min: 1.0, vent: 12, cd: 3 },
  crossfeed: { dur: 2.5, dmg: 1.35, heat: 0.65 }, aegisaim: { spread: 0.5, cd: 5, chill: 0.35 }, biovent: { cool: 0.2, ward: 20, mend: 0.03, cd: 6 }, infuse: { dmg: 1.2, r: 6 },
  // active defence packs
  cover: { w: 5.2, hp: 260, dur: 10, ahead: 3 }, mirror: { dur: 1.4, r: 3.8, arc: 1.25, k: 1.5 },
};

// ---- heads: how you aim and see ----
export const OPTIC = {
  lead: { n: ['Good Guess', 'Lead Sight'], d: ['Point near a guest on the move and your servings go where they are heading, not where they were. A little ring shows the spot.', 'Cursor within 3 m of a moving hostile: shots are aimed at the lead point, which is ringed.'] },
  multi: { n: ['Many Plates', 'Multi-Lock'], d: ['Picks out up to three guests near where you point and rings them; anything that steers itself is shared out between them.', 'Brackets up to 3 hostiles within 9 m of the cursor; homing shots are shared out between them, one each in turn.'] },
  weak: { n: ['Soft Spot', 'Weak-Point Finder'], d: ['Every few moments it finds the soft spot on whoever you are pointing at: for three seconds everything lands on them 30% harder.', 'Every 5 s the hostile nearest the cursor shows a weak point for 3 s: it takes +30% from everything.'] },
  threat: { n: ['Eyes in the Back', 'Threat Warner'], d: ['Rings anyone creeping up behind you, and takes the sting out of one knock from behind every few seconds.', 'Pings hostiles behind you within 14 m. One hit from behind every 4 s is cut by 40%.'] },
  squad: { n: ['Seating Plan', 'Squad Reader'], d: ['Works out who to see to first and rings them: the ringed guest takes 30% more from everything.', 'Marks the priority hostile of the group in front of you: it takes +30% from all sources. One mark at a time.'] },
  ping: { n: ['Ring the Bell', 'Scout Ping'], d: ['Every few seconds a ring rolls out across the table map: everyone it passes is shown, which way they face, and anyone hiding.', 'Every 7 s a pulse out to radar range shows every hostile, its facing, and anything cloaked or dormant, for 4 s.'] },
  focus: { n: ['Long Look', 'Dwell Lock'], d: ['Keep pointing at one guest for a moment and the aim settles: steadier, and much sharper, until you look away.', 'Hold the cursor on one hostile for 1.2 s: +25% crit and half spread until the cursor leaves it.'] },
  tag: { n: ['Sticker', 'Tagger'], d: ['A sharp hit puts a sticker on the guest: for four seconds everyone, friends included, lands 30% harder on them.', 'A critical hit tags the hostile for 4 s: +30% taken from all sources, the wingmate included (8 s before it can be tagged again).'] },
};
export const HEAD_OPTIC = {
  lead: ['head_salamander', 'head_goose', 'head_giraffe', 'head_hare', 'head_dodo', 'head_chameleon', 'head_hammer'],
  multi: ['head_radar', 'head_axolotl', 'head_basilisk', 'head_cobra', 'head_mantis', 'head_porcupine', 'head_cruet'],
  weak: ['head_lobster', 'head_caterpillar', 'head_shark', 'head_viper', 'head_python', 'head_sheep', 'head_espresso', 'head_angler'],
  threat: ['head_std', 'head_heavy', 'head_ram', 'head_rhino', 'head_walrus', 'head_golem', 'head_crab', 'head_cloche', 'head_triceratops'],
  squad: ['head_capybara', 'head_beaver', 'head_penguin', 'head_armadillo', 'head_mammoth', 'head_koala', 'head_toque'],
  ping: ['head_owl', 'head_frog', 'head_newt', 'head_kraken', 'head_oyster', 'head_goat', 'head_otter', 'head_colander'],
  focus: ['head_sniper', 'head_cheetah', 'head_lynx', 'head_fox', 'head_gecko', 'head_hamster', 'head_brulee', 'head_toucan'],
  tag: ['head_boar', 'head_rooster', 'head_prawn', 'head_yeti', 'head_badger', 'head_kettle', 'head_sorbet'],
};

// ---- cores: how you spend ----  `st` = what it changes on the sheet (x multiplies)
export const REACTOR = {
  reserve: { n: ['Spare Sandwich', 'Reserve Cell'], d: ['Run right out of pep and 40 comes straight back. Once every 20 seconds.', 'When energy runs dry, 40 returns at once. 20 s.'] },
  burst: { n: ['Boil Over', 'Overheat Burst'], d: ['Boiling over goes off with a bang that bowls everyone nearby back, and you settle 40% sooner. It boils over sooner too: 12% less room for spice.', 'An overheat blasts 5.5 m for 90 plus 0.6 per point of heat capacity and shoves; recovery is 40% faster. -12% heat capacity.'], st: { heatCap: 0.88 } },
  furnace: { n: ['Hot Kitchen', 'Furnace'], d: ['The spicier you run, the harder everything lands: up to 22% more. It cools 18% slower.', 'Damage rises with heat, up to +22% at the limit. -18% cooling.'], st: { cooling: 0.82 } },
  shield: { n: ['Pep Bubble', 'Energy Screen'], d: ['While you have a third of your pep or more, half of every knock is paid for in pep instead. Dash yourself dry and the bubble is gone.', 'Above 35% energy, half of each hit is paid in energy (1 per 2.5 damage) and regeneration waits a second. Spending energy on dashes spends the screen.'] },
  deep: { n: ['Big Larder', 'Deep Cell'], d: ['Twice the pep, and it comes back half as fast. Spend it when it counts.', 'Double energy pool, half the regeneration.'], st: { energy: 2, regen: 0.5 } },
  ventscald: { n: ['Kettle Whistle', 'Scalding Vent'], d: ['Letting off steam scalds everyone close by and shoves them back: the hotter you were, the worse for them. It cools 15% slower on its own.', 'A manual vent scalds everything within 5.5 m for 2.2 per point of heat vented and shoves it back. -15% cooling.'], st: { cooling: 0.85 } },
  overflow: { n: ['Brimful', 'Overflow Feed'], d: ['While your pep is above three quarters, serving draws on it and lands 18% harder. Dash, or hit hard: not both.', 'Above 75% energy, firing draws 8 energy a second and deals +18%.'] },
  coldsnap: { n: ['Cool Larder', 'Idle Sink'], d: ['Stop serving for a moment and it cools three times as fast; keep serving and it cools a third slower. Serve in bursts.', 'After 1.2 s without firing, cooling is tripled; while firing it is 30% lower.'] },
  kinetic: { n: ['Second Wind', 'Kinetic Loop'], d: ['Every dash shakes off a good part of your spice, and every guest sent home gives 10 pep back. A smaller pep pot: 15% less.', 'Each dash dumps 18% of heat capacity; each kill returns 10 energy. -15% energy.'], st: { energy: 0.85 } },
  heatplate: { n: ['Warm Crust', 'Thermal Plating'], d: ['The spicier you run, the less a knock hurts: up to 22% less. Boil over and it cracks: 15% more until you settle.', 'Damage taken falls with heat, up to -22% at the limit; +15% while overheated.'] },
};
export const CORE_REACTOR = {
  reserve: ['core_std', 'core_bagel', 'core_newt', 'core_koala', 'core_hare'],
  burst: ['core_reactor', 'core_bao', 'core_hamster', 'core_gecko', 'core_viper'],
  furnace: ['core_taco', 'core_churros', 'core_shark', 'core_prawn', 'core_porcupine', 'core_crab'],
  shield: ['core_boba', 'core_berry', 'core_penguin', 'core_armadillo', 'core_kraken', 'core_fox'],
  deep: ['core_dumpling', 'core_avocado', 'core_chameleon', 'core_otter', 'core_mammoth'],
  ventscald: ['core_heavy', 'core_waffle', 'core_pie', 'core_yeti', 'core_caterpillar'],
  overflow: ['core_caprese', 'core_seal', 'core_goose', 'core_python', 'core_goat'],
  coldsnap: ['core_parfait', 'core_oyster', 'core_cobra', 'core_lynx', 'core_salamander', 'core_dodo'],
  kinetic: ['core_light', 'core_mantis', 'core_sheep', 'core_bento'],
  heatplate: ['core_benedict', 'core_burrito', 'core_walrus', 'core_golem'],
};

// ---- legs: one movement verb each ----
// The dash types the player code runs. n = [market, war] short name (build screen chip and key list), d = what it does.
export const DASH = {
  boost: { n: ['Belly slide', 'Boost'], d: ['Hold it to keep going and steer; it drinks pep while you do.', 'Held, it keeps going and steers; it drains energy.'] },
  jump: { n: ['Big hop', 'Jump'], d: ['Up and over: nothing reaches you in the air, and you land with a thump.', 'Leap: untargetable mid-air, landing blast.'] },
  ram: { n: ['Shoulder barge', 'Ram'], d: ['The longer the run-up, the bigger the bump.', 'Charge that builds speed and damage the longer it runs.'] },
  roll: { n: ['Tuck and roll', 'Roll'], d: ['Curl up and tumble through: knocks land at half strength.', 'Tucked roll: half damage taken for its length.'] },
  glide: { n: ['Long glide', 'Glide'], d: ['Sails over gaps and puddles and sets down with a gust.', 'Long low glide over gaps and ground hazards; landing gust.'] },
  burrow: { n: ['Dig under', 'Burrow'], d: ['Down a hole, along a bit, up with a thump. Nothing can reach you below.', 'Tunnel, untargetable, then erupt: 55 damage in 3.5 m.'] },
  skate: { n: ['Skate', 'Slide'], d: ['A long, low glide across the floor. You keep serving straight the whole way, and come out of it quick.', 'Long slide: no spread penalty while sliding, full steering, +20% speed for 0.5 s after. Cannot be held.'] },
  hop: { n: ['Skip', 'Hop'], d: ['A quick little skip, cheap enough to do twice. Nothing lands on you for the first blink of it.', 'Short hop on a short recovery: 0.1 s untouchable at the start. Chain two.'] },
  kick: { n: ['Bounce off', 'Wall-kick'], d: ['Dash into a wall or a stall and you spring back off it, faster, with most of your pep back.', 'Dash into a wall: rebound at 130% speed, 60% of the cost refunded, 0.2 s untouchable.'] },
  strafe: { n: ['Sidestep', 'Hover-strafe'], d: ['Always goes sideways, across where you are pointing, and you never stop serving straight.', 'Dashes across your aim (left or right by the stick); no spread penalty while it lasts.'] },
  anchor: { n: ['Dig in', 'Anchor'], d: ['Press to plant yourself: no moving, but servings go further and straighter and land harder, and knocks from the front hurt less. Press again to get going.', 'Toggle a planted stance: no movement; half spread, +20% range, +15% damage, -30% damage from the front, immune to shoves and slows.'] },
};
const D = (type, speed, time, cost, cd) => ({ type, speed, time, cost, cd });
// Which chassis has which verb where it is not the one written on the part: the legs that used to share the plain boost,
// and a few that shared both a verb and a signature with another chassis (no two legs now have the same pair).
export const LEG_DASH = {
  legs_quad: D('hop', 30, 0.15, 17, 0.35), legs_hex: D('hop', 30, 0.16, 18, 0.4), legs_salamander: D('hop', 32, 0.16, 18, 0.4), legs_lobster: D('hop', 28, 0.17, 20, 0.45),
  legs_wheel: D('skate', 24, 0.55, 26, 1.0), legs_slither: D('skate', 23, 0.5, 22, 0.8), legs_waddle: D('skate', 21, 0.6, 24, 1.0), legs_shell: D('skate', 20, 0.6, 24, 1.0), legs_yeti: D('skate', 19, 0.6, 26, 1.1),
  legs_ball: D('kick', 29, 0.26, 22, 0.7), legs_gecko: D('kick', 28, 0.22, 24, 0.8), legs_ostrich: D('kick', 31, 0.2, 26, 0.8), legs_mantis: D('kick', 30, 0.2, 24, 0.8),
  legs_cater: D('burrow', 19, 0.6, 32, 1.6), legs_axolotl: D('burrow', 20, 0.55, 30, 1.5), legs_paddle: D('burrow', 19, 0.6, 32, 1.6),
  legs_hover: D('strafe', 27, 0.26, 20, 0.6), legs_crab: D('strafe', 26, 0.24, 22, 0.7), legs_viper: D('strafe', 30, 0.22, 22, 0.7), legs_lockdrone: D('strafe', 26, 0.26, 22, 0.7),
  legs_tentacle: D('anchor', 0, 0.35, 0, 0.6), legs_python: D('anchor', 0, 0.35, 0, 0.6), legs_slab: D('anchor', 0, 0.35, 0, 0.6), legs_chameleon: D('anchor', 0, 0.35, 0, 0.6),
  legs_porcupine: D('roll', 24, 0.42, 26, 1.0), legs_sheep: D('ram', 22, 0.4, 30, 1.3), legs_lancedrone: D('ram', 26, 0.36, 28, 1.1), legs_steamcart: D('boost', 26, 0.24, 26, 0.9),
  legs_screw: D('burrow', 21, 0.58, 28, 1.35), legs_lazysusan: D('kick', 30, 0.26, 22, 0.75),
  legs_skillet: D('skate', 24, 0.55, 24, 0.9), legs_hotpot: D('strafe', 28, 0.26, 22, 0.7), legs_waffle: D('boost', 28, 0.28, 26, 0.95),
  legs_zamboni: D('skate', 24, 0.56, 24, 0.95), legs_tesla: D('strafe', 29, 0.25, 22, 0.68), legs_mortar: D('hop', 29, 0.18, 18, 0.38),
  legs_paddleboat: D('boost', 27, 0.28, 24, 0.88), legs_clockwork: D('hop', 29, 0.17, 18, 0.42), legs_trolley: D('skate', 24, 0.54, 24, 0.9),
};

// ---- weight: what a light frame gets that a heavy one cannot, and the other way round ----
export const WEIGHT_PERK = {
  light: { k: 'fleet', n: ['Light on its Feet', 'Fleet'], d: ['Under 60% full: you may dash twice in a row, every couple of seconds.', 'Under 60% load: a second dash straight after the first, once every 2.5 s.'] },
  heavy: { k: 'jugger', n: ['Immovable', 'Juggernaut'], d: ['Over 90% full: almost nothing shoves you, your own bumps land 60% harder, and blasts hurt a tenth less.', 'Over 90% load: shoves are cut by 75%, body hits deal +60%, blasts deal 10% less.'] },
};

const index = (table) => { const o = {}; for (const [k, ids] of Object.entries(table)) for (const id of ids) o[id] = k; return o; };
const OPTIC_OF = index(HEAD_OPTIC), REACTOR_OF = index(CORE_REACTOR);
export const opticOf = (id) => OPTIC_OF[id] || null;
export const reactorOf = (id) => REACTOR_OF[id] || null;
// The line a part's card shows for what its slot does: 'Name: what it does'. '' when the part has none.
export function frameText(p, war) {
  if (!p) return '';
  const i = war ? 1 : 0;
  if (p.kind === 'head') { const o = OPTIC[OPTIC_OF[p.id]]; return o ? o.n[i] + ': ' + o.d[i] : ''; }
  if (p.kind === 'core') { const r = REACTOR[REACTOR_OF[p.id]]; return r ? r.n[i] + ': ' + r.d[i] : ''; }
  if ((p.kind === 'legs' || p.kind === 'dash') && p.dash && DASH[p.dash.type]) { const d = DASH[p.dash.type]; return d.n[i] + ': ' + d.d[i]; }
  return '';
}
export const dashName = (type, war) => (DASH[type] ? DASH[type].n[war ? 1 : 0] : type);

// Sheet effects: the reactor's stat changes and the weight perk. Called from computeStats, so the build screen and the fight agree.
export function applyFrame(st) {
  const P = st.parts, rx = REACTOR_OF[P.core.id], R = rx && REACTOR[rx];
  if (R && R.st) for (const [k, v] of Object.entries(R.st)) st[k] = k === 'energy' || k === 'heatCap' ? Math.round(st[k] * v) : st[k] * v;
  st.optic = OPTIC_OF[P.head.id] || null; st.reactor = rx || null;
  st.wperk = st.wstate === 'light' ? 'light' : st.wstate === 'heavy' || st.wstate === 'overloaded' ? 'heavy' : null;
  return st;
}
