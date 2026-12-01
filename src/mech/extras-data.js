// @ts-check
// Extra equipment slots: shoulder mounts, weapon mods, dash drives, tuning presets, knacks, coats and flair.
// They are ordinary catalogue parts, so the shop, ownership, cards and saved builds all treat them like any other.
// `mod` = stat changes (x multiplies, *Add adds); `wm` = changes to the weapon in the matching hand.
import { TM_PARTS } from './tailmantle-data.js';
import { FLAIR_PARTS, HAT_PARTS } from './flair-data.js';

/** @param {string} id @param {HP.PartKind} kind @param {HP.Pair} cozy @param {HP.Pair} horror @param {number} price @param {Record<string, any>} [o] @returns {HP.Part} */
const E = (id, kind, cozy, horror, price, o = {}) => /** @type {HP.Part} */ ({ id, kind, name: [cozy[0], horror[0]], desc: [cozy[1], horror[1]], price, ...o });
/** @type {HP.Dash} */
const BOOST = { type: 'boost', speed: 27, time: 0.22, cost: 27, cd: 0.9 };

/** @type {HP.Slot[]} */
export const EXTRA_SLOTS = ['sl', 'sr', 'ml', 'mr', 'dash', 'tune', 'perk', 'pattern', 'hat', 'flair', 'tail', 'mantle'];
/** @type {Record<string, HP.PartKind>} */
export const EXTRA_KIND = { sl: 'shoulder', sr: 'shoulder', ml: 'wmod', mr: 'wmod', dash: 'dash', tune: 'tune', perk: 'perk', pattern: 'pattern', hat: 'hat', flair: 'flair', tail: 'tail', mantle: 'mantle' };
/** @type {Record<string, HP.Pair>} */
export const EXTRA_LABEL = {
  sl: ['Left Garnish', 'L Shoulder'], sr: ['Right Garnish', 'R Shoulder'], ml: ['Left Seasoning', 'L Weapon Mod'], mr: ['Right Seasoning', 'R Weapon Mod'],
  dash: ['Dash', 'Dash Drive'], tune: ['Balance', 'Trim'], perk: ['Knack', 'Perk'], pattern: ['Coat', 'Pattern'], hat: ['Hat', 'Headgear'], flair: ['Banner', 'Flair'],
  tail: ['Tail', 'Tail Unit'], mantle: ['Topper', 'Mantle'],
};
export const EXTRA_DEFAULT = { sl: 'sh_none', sr: 'sh_none', ml: 'm_none', mr: 'm_none', dash: 'd_none', tune: 't_none', perk: 'k_none', pattern: 'pt_none', hat: 'h_none', flair: 'f_none', tail: 'tl_none', mantle: 'mt_none' };
export const EXTRA_STARTER = Object.values(EXTRA_DEFAULT);

export const EXTRA_PARTS = [
  // ---- shoulder mounts (one each side; both apply) ----
  E('sh_none', 'shoulder', ['Bare Shoulder', 'Nothing up top.'], ['Empty Mount', 'No shoulder fitting.'], 0),
  // Each fitting gives one thing and takes another (the same rule as the weapon mods below): nothing here is free.
  E('sh_lamp', 'shoulder', ['Crème Brûlée', 'Fresh from the blowtorch: sweeps ahead every 6 s to reveal hiders and expose a soft spot, and warms you up so you cool a little slower.'], ['Search Lamp', '+25% radar, +4% crit, -6% cooling. Sweeps ahead every 6 s to reveal hidden hostiles and expose a weak point.'], 700, { weight: 10, power: 12, sh: 'lamp', traits: ['sweet'], mod: { radar: 1.25, critAdd: 0.04, cooling: 0.94 } }),
  E('sh_plate', 'shoulder', ['Garlic Bread', 'A thick, crusty slab strapped to your elbow: plenty of padding and 14% softer knocks on that side, though it slows your serving a touch.'], ['Spall Plate', '+90 armour, -6% fire rate. Shaves an extra 14% off hits arriving on its flank.'], 800, { armor: 90, weight: 30, sh: 'plate', traits: ['bakery'], mod: { rof: 0.94 } }),
  E('sh_fan', 'shoulder', ['Ice Lolly', 'A tall twin-stick treat that keeps you chilled, and cooling off puffs a frosty breeze nearby. Brain freeze costs a little pep.'], ['Intake Fan', '+14% cooling, -10 energy. Manual venting releases a chilling blast around the shoulder.'], 800, { weight: 15, power: 15, sh: 'fan', traits: ['ocean'], mod: { cooling: 1.14, energyAdd: -10 } }),
  E('sh_spike', 'shoulder', ['Nacho Shards', 'Crisp tortilla triangles in salsa: dashing close past a guest on that side bumps and nicks them. Up close they tell; the long reach suffers.'], ['Ram Spikes', '+20% melee damage, -6% range. Dashing close past a hostile on that flank checks and cuts it.'], 700, { weight: 20, sh: 'spike', traits: ['snack'], mod: { melee: 1.2, rangeMul: 0.94 } }),
  E('sh_pod', 'shoulder', ['Cupcake Box', 'Four frosted cupcakes fresh from the oven: pops a sprinkle treat at the nearest guest now and then. Runs warm: less room for spice.'], ['Micro Pod', 'Automatically fires a homing dart at the nearest hostile every few seconds. -10 heat capacity.'], 1400, { weight: 25, power: 30, auto: 'missile', traits: ['sweet'], mod: { heatCapAdd: -10 } }),
  E('sh_battery', 'shoulder', ['Juice Box', 'A jumbo carton with a bendy straw: plenty of extra pep, and a quick reserve sip when you run low, at a small cooling cost.'], ['Aux Cell', '+26 energy, -6% cooling. Below 15% energy, dumps a 22-energy reserve charge (18 s).'], 900, { weight: 20, sh: 'battery', traits: ['fresh'], mod: { energyAdd: 26, cooling: 0.94 } }),
  E('sh_bell', 'shoulder', ['Wobbly Jelly', 'A tall berry mould with cream on top: brings in extra coins, and rings out a bonus tip when a head chef goes home! Delicate: a touch less health.'], ['Salvage Beacon', '+12% scrap, -4% hull. Defeating an elite or mini-boss shakes loose bonus scrap and energy.'], 900, { weight: 5, power: 5, sh: 'bell', traits: ['sweet'], mod: { scrapMul: 1.12, armor: 0.96 } }),
  E('sh_stack', 'shoulder', ['Pancake Stack', 'Four thick pancakes with butter and syrup: shrugs off bumps, keeps your aim steady on the move, and lands with a thump. Heavy: a touch slower.'], ['Gyro Ballast', 'Shrugs off knockback, cuts moving spread, and thumps nearby swarmers when a dash ends. Heavy; -5% speed.'], 1150, { armor: 45, weight: 42, power: 10, sh: 'stack', traits: ['breakfast'], mod: { speed: 0.95 } }),
  E('sh_steam', 'shoulder', ['Bao Steamer', 'Three hot buns under a bamboo lid: a heavy knock pops a steaming cloud that lets you brush past and slows everyone close. Less room for spice.'], ['Smoke Discharger', 'On a heavy hit or below 65% hull, pops a 1.5 s graze screen and a slowing cloud (11 s). -10 heat capacity.'], 1200, { weight: 18, power: 14, sh: 'steam', traits: ['street_food'], mod: { heatCapAdd: -10 } }),
  E('sh_egg', 'shoulder', ['Deviled Egg', 'One big watchful yolk: picks out the toughest guest near your pointer every 5.5 s so everyone serves them harder. Soft shell: less health.'], ['Laser Designator', 'Every 5.5 s, MARKS the priority hostile near the cursor (+30% damage taken, directs wingmate). -6% hull.'], 1250, { weight: 14, power: 24, sh: 'egg', traits: ['fresh'], mod: { armor: 0.94 } }),
  E('sh_syrup', 'shoulder', ['Honey Pot', 'Brimming with golden honey: flicks a sticky dollop onto a nearby guest every few seconds. Heavy on the heels: a little slower.'], ['Adhesive Mortar', 'Lobs an adhesive glob onto a nearby hostile every 4.5 s, leaving it STICKY. -6% speed.'], 1350, { weight: 24, power: 18, sh: 'syrup', traits: ['breakfast'], mod: { speed: 0.94 } }),
  E('sh_frost', 'shoulder', ['Snow Cone', 'Heaped shaved ice: puffs a chilly scoop at a nearby guest every few seconds toward brain freeze. Chilly fingers slow your serving a touch.'], ['Cryo Mister', 'Fires a cryo dart at a nearby hostile every 3.2 s, building CHILL toward a freeze. -6% fire rate.'], 1400, { weight: 20, power: 22, sh: 'frost', traits: ['ocean'], mod: { rof: 0.94 } }),
  E('sh_skillet', 'shoulder', ['Sizzling Skillet', 'Piping hot cast iron: tosses a sizzling bite onto a nearby guest every few seconds. Warms the whole shoulder: cools slower.'], ['Flare Pod', 'Launches an incendiary flare at a nearby hostile every 4 s, setting it ALIGHT. -10% cooling.'], 1400, { weight: 26, power: 20, sh: 'skillet', traits: ['spicy'], mod: { cooling: 0.9 } }),
  E('sh_spark', 'shoulder', ['Sherbet Cup', 'Crackling lemon sherbet: zings the closest guest nearby every few seconds and leaves them tingling. Fizzed thin: a little less health.'], ['Arc Coil', 'Zaps the closest hostile within 9.5 m every 3.5 s and leaves it SHOCKED. -6% hull.'], 1450, { weight: 18, power: 28, sh: 'spark', traits: ['snack'], mod: { armor: 0.94 } }),
  E('sh_fluff', 'shoulder', ['Cotton Candy', 'A billowing cloud of spun sugar: catches an incoming serving right out of the air every 4.5 s! Takes a fair bit of pep.'], ['Trophy APS', 'Active protection: intercepts and destroys one incoming projectile every 4.5 s. -15 energy.'], 1600, { weight: 16, power: 32, sh: 'fluff', traits: ['street_food'], mod: { energyAdd: -15 } }),
  // ---- weapon mods / seasonings (one per hand: prep/handling, flavor status infusions, and finishing mutators) ----
  E('m_none', 'wmod', ['Plain', 'As it comes.'], ['Stock', 'No modification.'], 0),
  // Role A: Prep & Portion (9 universal handling mods)
  E('m_heavy', 'wmod', ['Thick Cut', 'Much chunkier portions with a hearty shove — enough to knock a pot lid loose — served slower and spicier.'], ['Heavy Bolt', '+45% damage and heavier knockback, -25% fire and beam tick rate, +18% heat.'], 800, { wrole: 'prep', traits: ['bakery'], scol: [0xe6ac62, 0xffb84a], wm: { dmg: 1.45, rate: 0.75, heat: 1.18, knock: 1.3 } }),
  E('m_rapid', 'wmod', ['Fine Mince', 'A third more helpings a minute — faster wind-ups and brisker pours too — each a touch smaller with a livelier scatter.'], ['Hair Trigger', '+32% fire and beam tick rate, -10% damage per hit, +25% spread (+18% heat/s on beams).'], 800, { wrole: 'prep', traits: ['snack'], scol: [0xffe08a, 0x9ae8ff], wm: { rate: 1.32, dmg: 0.9, spread: 1.25, spreadAdd: 0.012 } }),
  E('m_cool', 'wmod', ['Cucumber Press', 'Crisp and refreshing: cuts spice way down and sighs off extra spice whenever you top up or finish a long pour, at a calmer pace.'], ['Heat-Sink Jacket', '-38% heat generated and vents 5 heat on reload or charge/beam release; -10% fire rate.'], 700, { wrole: 'prep', traits: ['ocean', 'fresh'], scol: [0x8fd870, 0x6ff2ff], wm: { heat: 0.62, rate: 0.9, vent: 5 } }),
  E('m_long', 'wmod', ['Long Pour', 'Carries to the far end of the counter — sending bowls, pours and lunges out further and faster — one unhurried helping at a time.'], ['Extended Barrel', '+30% range (including slams and rushes) and +22% velocity/lunge speed; -12% fire rate (+12% beam heat).'], 900, { wrole: 'prep', traits: ['fresh'], scol: [0x9fd890, 0x8fb8ff], wm: { range: 1.3, speed: 1.22, rate: 0.88 } }),
  E('m_wide', 'wmod', ['Family Platter', 'Shares the love across the table: extra bites in every toss, an extra stream on pours, a forked ray on beams, and broader close-up sweeps.'], ['Choke Spreader', 'Multi-spread: +2 pellets on ballistics, +1 stream tongue, +1 beam fork, twin rail traces, wider blade sweeps, and broader blasts; -18% range.'], 1100, { wrole: 'prep', traits: ['street_food', 'breakfast'], scol: [0xffb85a, 0xff9a4a], wm: { wide: true, range: 0.82 } }),
  E('m_focus', 'wmod', ['Piping Tip', 'A neat, pinpoint nozzle that keeps every pour tight, speeds your aim, and lands sharp hits more often, with slightly daintier portions.'], ['Laser Collimator', '-45% spread, +18% velocity, +14% range, and +6% critical chance on this mount; -8% base damage.'], 1000, { wrole: 'prep', traits: ['ocean'], scol: [0xfff0c0, 0x6fe8ff], wm: { spread: 0.55, range: 1.14, speed: 1.18, critAdd: 0.06, dmg: 0.92 } }),
  E('m_blast', 'wmod', ['Popping Crust', 'Every helping lands with a generous splash — adding sizzling pops to beams, lines and swings too — at an unhurried pace.'], ['High-Ex Filler', '+28% blast radius, and adds shockwave bursts to single rounds, rails, beams and blades; -14% fire rate.'], 1200, { wrole: 'prep', traits: ['bakery', 'spicy'], scol: [0xff9a3c, 0xff6a2a], wm: { aoe: 1.28, aoeAdd: 1.65, blast: true, rate: 0.86 } }),
  E('m_pierce', 'wmod', ['Bamboo Skewer', 'Slips clean past pot lids and carries right through the queue — and close-up swings knock pot lids wide open!'], ['Sabot Core', 'Pierces hostiles and ignores front plates (+22% guard-break & +15% line amp on rails; shield-breach on blades); -12% base damage.'], 1300, { wrole: 'prep', traits: ['street_food'], scol: [0xe6c88a, 0xd8dce4], wm: { dmg: 0.88, pierce: true, rider: { pierce: true, ap: true } } }),
  E('m_quick', 'wmod', ['Mise en Place', 'Everything prepped in advance: tops up bowls, winds up big pours, and recovers from a miss a third quicker!'], ['Speed-Loader', '-35% reload time, charge/lock windup, spin-up, and whiff recovery (+40% wider perfect-reload window; +12% plain fire rate); -6% damage.'], 1050, { wrole: 'prep', traits: ['breakfast', 'snack'], scol: [0xffdf7a, 0x8dff9a], wm: { quick: true, dmg: 0.94 } }),
  // Role B: Flavor Infusions (5 per-hand status primers & combo builders)
  E('m_sticky', 'wmod', ['Honey Glaze', 'Coats whoever it touches in proper golden honey — slowing them down and priming them for a sizzling caramel pop or a fizzy table-wide zing!'], ['Adhesive Gel', 'Inflicts STICKY (4 s snare; primes hostiles for FLARE-UP blasts with Burn or CONDUCT chain-stuns with Shock); -8% base damage.'], 1150, { wrole: 'infuse', traits: ['sweet', 'breakfast'], scol: [0xffc84a, 0x8dff6a], wm: { dmg: 0.92, status: 'sticky' } }),
  E('m_chili', 'wmod', ['Chili Crisp', 'Leaves a warm, crackling sizzle on anyone it touches — pops sticky coats in a caramel burst or cracks chilled crusts! Runs spicier.'], ['Incendiary Load', 'Inflicts BURN over 3 s (triggers FLARE-UP on Sticky hostiles or THERMAL CRACK on Chilled); +15% heat generated.'], 1300, { wrole: 'infuse', traits: ['spicy', 'street_food'], scol: [0xff5a2a, 0xff6a1a], wm: { heat: 1.15, status: 'burn' } }),
  E('m_frost', 'wmod', ['Mint Sugar', 'Dusts every helping in frosty mint — piling up chill until a rowdy guest freezes solid, ready for a big thump to snap!'], ['Cryo Jacket', 'Inflicts CHILL pile-up toward a solid FREEZE (sets up SHATTER +60% heavy/blade bursts or THERMAL CRACK); -10% fire rate.'], 1350, { wrole: 'infuse', traits: ['sweet', 'ocean'], scol: [0xbfefff, 0x7ae8ff], wm: { rate: 0.9, status: 'chill' } }),
  E('m_zest', 'wmod', ['Popping Zest', 'Leaves guests fizzy with citrus sparks so follow-up helpings jump to a neighbour — and sets sticky coats buzzing right round the table!'], ['Voltaic Coil', 'Inflicts SHOCK for 3 s (follow-up hits arc 30% to a nearby hostile; triggers CONDUCT AoE stun on Sticky hostiles); +12% heat.'], 1400, { wrole: 'infuse', traits: ['sweet', 'snack'], scol: [0x9ae8ff, 0x6fd8ff], wm: { heat: 1.12, status: 'shock' } }),
  E('m_umami', 'wmod', ['Truffle Salt', 'Picks out the guest of honour so everyone at the table serves them 30% harder — and the spotlight hops on when they go home!'], ['Tracer Paint', 'Applies MARKED on heavy hits or rapid bursts (+30% damage taken, directs wingmate, transfers on defeat); -10% fire rate.'], 1500, { wrole: 'infuse', traits: ['fresh', 'bakery'], scol: [0xc89aff, 0xd48aff], wm: { rate: 0.9, status: 'marked' } }),
  // Role C: Finishing Touches (6 behavioral & trigger mutators)
  E('m_ricochet', 'wmod', ['Crisp Bounce', 'Servings, bowls and beams skip smartly off stalls toward a nearby guest — and close-up swings flick a crunchy crumb ahead!'], ['Ricochet Block', 'Rounds, lobs, rails and beams bank once off cover or chain to a nearby hostile (blades sling an 11 m shock-shard); -10% base damage.'], 1450, { wrole: 'finish', traits: ['snack', 'street_food'], scol: [0xffe37a, 0xc8e0ff], wm: { dmg: 0.9, ricochet: true } }),
  E('m_spritz', 'wmod', ['Dash Drizzle', 'For nearly two seconds after a dash, this hand serves 28% harder, makes zero spice, and stays pin-neat on the move!'], ['Snap-Draw Rig', 'For 1.8 s after dashing: +28% damage, 0 heat generated, -40% spread, and +25% melee lunge; -8% base damage while stationary.'], 1500, { wrole: 'finish', traits: ['street_food', 'fresh'], scol: [0x9ff0b0, 0x7affc8], wm: { dmg: 0.92, spritz: true } }),
  E('m_crunch', 'wmod', ['Caramel Brittle', 'Cracks pot lids much faster and lands 42% harder on wobbly, frozen, dazed or spotlighted guests, at a measured pace.'], ['Breaker Load', '+42% damage vs hostiles below 40% hull or Frozen/Stunned/Marked, and wears front guards 1.6x faster; -12% fire rate.'], 1600, { wrole: 'finish', traits: ['sweet', 'bakery'], scol: [0xf2a83a, 0xffb04a], wm: { rate: 0.88, crunch: true } }),
  E('m_glaze', 'wmod', ['Reduction Broth', 'Sending a guest home with this hand cools 14 spice at once and ladles on a 24-point protective glaze! Runs a touch warmer.'], ['Siphon Feed', 'Defeating a hostile with this mount vents 14 heat and grants +24 barrier (up to 95); +12% heat per shot.'], 1650, { wrole: 'finish', traits: ['ocean', 'breakfast'], scol: [0xffb0c8, 0x8dff6a], wm: { heat: 1.12, glaze: true } }),
  E('m_scoville', 'wmod', ['Ghost Pepper', 'The spicier your stove runs, the harder this hand serves — up to 45% more oomph near the top! Adds extra spice too.'], ['Redline Chamber', 'Scales this mount up to +45% damage as heat climbs toward capacity; +20% heat generated.'], 1750, { wrole: 'finish', traits: ['spicy'], scol: [0xff3a1a, 0xff4020], wm: { heat: 1.2, scoville: true } }),
  E('m_echo', 'wmod', ['Chef’s Encore', 'Every fifth helping — or every third close-up swing, or each second of a steady pour — lands with a grand golden flourish!'], ['Harmonic Chamber', 'Every 5th round (3rd blade swing, or 1.1 s of beam/stream fire) unleashes a 1.75x harmonic burst in 2.2 m; -8% base rate.'], 1900, { wrole: 'finish', traits: ['spicy', 'sweet'], scol: [0xffe066, 0x6ff2ff], wm: { rate: 0.92, echo: true } }),
  // ---- dash drives (override what the legs come with) ----
  E('d_none', 'dash', ['As They Come', 'Whatever the legs do naturally.'], ['Factory Drive', 'Use the chassis default.'], 0),
  E('d_boost', 'dash', ['Belly Slide', 'A long, fast, steerable skid.'], ['Boost Drive', 'Persistent steerable boost.'], 900, { dash: BOOST }),
  E('d_jump', 'dash', ['Big Hop', 'Up and over. Untouchable in the air.'], ['Jump Jets', 'Leap with a landing blast; untargetable mid-air.'], 1100, { dash: { type: 'jump', speed: 24, time: 0.5, cost: 30, cd: 1.1 } }),
  E('d_roll', 'dash', ['Tuck and Roll', 'Curl up and tumble through. Knocks land at half strength while you roll.'], ['Roll Drive', 'Tucked roll: half damage taken for its length, shoulders light hostiles aside.'], 1000, { dash: { type: 'roll', speed: 25, time: 0.42, cost: 26, cd: 1.0 } }),
  E('d_burrow', 'dash', ['Dig Under', 'Down a hole, along a bit, up with a thump. Nothing can reach you below.'], ['Burrow Drive', 'Tunnel for 0.6 s, untargetable, then erupt: 55 damage in 3.5 m.'], 1400, { dash: { type: 'burrow', speed: 20, time: 0.6, cost: 34, cd: 1.6 } }),
  E('d_glide', 'dash', ['Long Glide', 'Wings out, feet up. Sails over gaps and puddles and sets down with a gust.'], ['Glide Drive', 'Long low glide over gaps and ground hazards; landing gust shoves light hostiles back.'], 1300, { dash: { type: 'glide', speed: 19, time: 0.95, cost: 30, cd: 1.5 } }),
  E('d_ram', 'dash', ['Shoulder Barge', 'The longer the run-up, the bigger the bump.'], ['Ram Drive', 'Charge that builds speed and damage the longer it runs.'], 1100, { dash: { type: 'ram', speed: 22, time: 0.4, cost: 32, cd: 1.4 } }),
  // the newer movement verbs as drives, so any chassis can have one (what each does: frame-data.js DASH)
  E('d_skate', 'dash', ['Roller Skates', 'A long, low glide across the floor. You keep serving straight the whole way.'], ['Slide Drive', 'Long slide: no spread penalty while it lasts, full steering, +20% speed for 0.5 s after.'], 1000, { dash: { type: 'skate', speed: 23, time: 0.52, cost: 24, cd: 0.9 } }),
  E('d_hop', 'dash', ['Hopscotch', 'A quick little skip, cheap enough to do twice.'], ['Hop Drive', 'Short hop on a short recovery, 0.1 s untouchable at the start. Chain two.'], 1000, { dash: { type: 'hop', speed: 30, time: 0.16, cost: 18, cd: 0.4 } }),
  E('d_kick', 'dash', ['Rubber Soles', 'Dash into a wall or a stall and spring back off it, faster, with most of your pep back.'], ['Kick Drive', 'Dash into a wall: rebound at 130% speed, 60% of the cost refunded, 0.2 s untouchable.'], 1200, { dash: { type: 'kick', speed: 28, time: 0.24, cost: 24, cd: 0.8 } }),
  E('d_strafe', 'dash', ['Side Shuffle', 'Always goes sideways, across where you are pointing, and never spoils your aim.'], ['Strafe Drive', 'Dashes across your aim, left or right by the stick; no spread penalty while it lasts.'], 1100, { dash: { type: 'strafe', speed: 26, time: 0.25, cost: 22, cd: 0.7 } }),
  E('d_anchor', 'dash', ['Tent Pegs', 'Press to plant yourself: no moving, but everything you serve goes further, straighter and harder. Press again to get going.'], ['Anchor Spikes', 'Toggle a planted stance: no movement; half spread, +20% range, +15% damage, -30% damage from the front.'], 1300, { dash: { type: 'anchor', speed: 0, time: 0.35, cost: 0, cd: 0.6 } }),
  // ---- tuning presets ----
  E('t_none', 'tune', ['Balanced', 'Just right.'], ['Balanced', 'No trade-offs.'], 0),
  E('t_armour', 'tune', ['Well Padded', 'Sturdier, a touch slower.'], ['Up-armoured', '+20% hull, -12% speed.'], 600, { mod: { armor: 1.2, speed: 0.88 } }),
  E('t_nimble', 'tune', ['Light on the Feet', 'Quicker, a touch flimsier.'], ['Stripped', '+14% speed, -15% hull.'], 600, { mod: { speed: 1.14, armor: 0.85 } }),
  E('t_over', 'tune', ['Extra Spicy', 'Serves faster, runs hot.'], ['Overclocked', '+18% fire rate, -22% cooling.'], 600, { mod: { rof: 1.18, cooling: 0.78 } }),
  E('t_cool', 'tune', ['Slow Cooked', 'Keeps its cool, takes its time.'], ['Efficient', '+30% cooling, -10% fire rate.'], 600, { mod: { cooling: 1.3, rof: 0.9 } }),
  E('t_range', 'tune', ['Far Sighted', 'Reaches further, serves slower.'], ['Long Sight', '+22% range, -12% fire rate.'], 600, { mod: { rangeMul: 1.22, rof: 0.88 } }),
  // ---- knacks / perks (one at a time) ----
  E('k_none', 'perk', ['No Knack', 'Still learning.'], ['No Perk', 'None selected.'], 0),
  // a knack is a habit: good at one thing, and the worse at another for it
  E('k_scav', 'perk', ['Coin Nose', 'Sniffs out a tip from across the room, and wanders off after it: a little flimsier for the distraction.'], ['Scavenger', '+20% scrap and double pickup range. -8% hull.'], 1000, { mod: { scrapMul: 1.2, pickup: 2, armor: 0.92 } }),
  E('k_marks', 'perk', ['Steady Paw', 'Never spills. Never hurries, either.'], ['Marksman', '+8% crit, -15% spread. -8% fire rate.'], 1000, { mod: { critAdd: 0.08, spread: 0.85, rof: 0.92 } }),
  E('k_iron', 'perk', ['Thick Skin', 'Takes it on the chin, and takes its time getting anywhere.'], ['Ironclad', '+18% hull, -7% speed.'], 1000, { mod: { armor: 1.18, speed: 0.93 } }),
  E('k_sprint', 'perk', ['Zoomies', 'Sudden bursts of speed for no reason. Travels light to manage it.'], ['Sprinter', '+10% speed, dashing costs 25% less. -10% hull.'], 1000, { mod: { speed: 1.1, dashCost: 0.75, armor: 0.9 } }),
  E('k_engi', 'perk', ['Tidy Kitchen', 'Everything runs smoother, at a steadier pace.'], ['Engineer', '+20% cooling, +15% energy. -6% fire rate.'], 1000, { mod: { cooling: 1.2, energy: 1.15, rof: 0.94 } }),
  E('k_brawl', 'perk', ['Rolling Pin Arm', 'Years of kneading. Not much of a thrower.'], ['Brawler', '+30% melee damage, -12% range.'], 1000, { mod: { melee: 1.3, rangeMul: 0.88 } }),
  E('k_tinker', 'perk', ['Quick Pack', 'Always ready with the next thing, and a bit short of puff for it.'], ['Tinkerer', 'Back units recharge 18% faster. -10% energy.'], 1200, { mod: { backCdMul: 0.82, energy: 0.9 } }),
  E('k_lucky', 'perk', ['Lucky Crumb', 'Things just turn up. Skill has little to do with it.'], ['Lucky', 'Power-ups drop twice as often. -3% crit.'], 1200, { mod: { luck: 2, critAdd: -0.03 } }),
  E('k_demo', 'perk', ['Big Portions', 'Heaps every bowl and platter high so splashes reach wider and hit harder, though carrying it all slows your step.'], ['Ordnance Spec', '+18% blast, orb and zone radius, +12% splash damage. -7% speed.'], 1100, { mod: { aoeMul: 1.18, splashMul: 1.12, speed: 0.93 } }),
  E('k_flux', 'perk', ['High Simmer', 'Everything winds up quicker on the stove and pours further across the counter, at the cost of a thinner pot.'], ['Flux Tech', '+25% charge and draw speed on hold-charge mounts, +14% beam and flame reach. -8% hull.'], 1100, { mod: { chargeMul: 1.25, beamMul: 1.14, armor: 0.92 } }),
  E('k_ordnance', 'perk', ['Pack Rack', 'Straps extra helpings onto your back so every pack lands much harder and multi-helping packs carry one extra, though your hands serve a touch slower.'], ['Hardpoint Spec', '+28% back-unit output and barrier, +1 max charge on multi-charge back units. -12% fire rate.'], 1250, { mod: { backMul: 1.28, backChargeAdd: 1, rof: 0.88 } }),
  // ---- coats / patterns (cosmetic) ----
  E('pt_none', 'pattern', ['Natural', 'Just as nature made it.'], ['Factory Finish', 'Default surface.'], 0),
  E('pt_plain', 'pattern', ['Woolly Jumper', 'A cosy knit.'], ['Weave', 'Woven surface.'], 200, { pat: 0 }),
  E('pt_crumb', 'pattern', ['Speckled', 'Lightly dusted.'], ['Speckle', 'Speckled surface.'], 200, { pat: 1 }),
  E('pt_plate', 'pattern', ['Tiled', 'Neat little squares.'], ['Plating', 'Panelled surface.'], 200, { pat: 3 }),
  E('pt_wood', 'pattern', ['Wood Grain', 'Carved, apparently.'], ['Grain', 'Grained surface.'], 200, { pat: 4 }),
  E('pt_leaf', 'pattern', ['Leafy', 'Rolled in the garden.'], ['Camo', 'Leaf pattern.'], 200, { pat: 5 }),
  E('pt_worn', 'pattern', ['Well Loved', 'A bit threadbare.'], ['Weathered', 'Worn surface.'], 200, { pat: 7 }),
  // ---- banners (`flair`) and headwear (`hat`) (data in flair-data.js, builders in flair-build.js & wear.js) ----
  ...FLAIR_PARTS,
  ...HAT_PARTS,
  // ---- tails and mantles (data and builders in tailmantle.js) ----
  ...TM_PARTS,
];

const clp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Cross-hand Chef's Pairings / Fire-Team Doctrines unlocked when both `ml` and `mr` carry Seasonings. */
export const SEASON_PAIRINGS = {
  binary: {
    id: 'binary',
    n: ['Sweet & Sizzle', 'Binary Catalyst'],
    d: ['+25% combo splash oomph and size, and every combo cools 10 spice!', '+25% status-combo damage and radius; triggering a combo vents 10 heat.'],
  },
  primer: {
    id: 'primer',
    n: ['Prep & Plate', 'Primer & Hammer'],
    d: ['Your non-infusion hand lands +15% harder with +8% sharp chance on seasoned guests!', '+15% damage and +8% crit when your non-infusion mount hits a status-afflicted hostile.'],
  },
  twin: {
    id: 'twin',
    n: ['House Special', 'Twin Calibration'],
    d: ['+10% cool-down and 15% neater scatter across both hands.', '+10% cooling and -15% spread across both mounts.'],
  },
  wok: {
    id: 'wok',
    n: ['Wok Sizzle', 'Thermal Cascade'],
    d: ['+22 spice capacity and 25% brisker cool-off.', '+22 heat capacity and +25% manual vent speed.'],
  },
  rush: {
    id: 'rush',
    n: ['Rush Service', 'Blitz Cadence'],
    d: ['+14% pep refill, and dashing tops up 1 helping or trims wait on both hands!', '+14% energy regen; dashing refunds 1 mag round or 0.25 s cooldown on both mounts.'],
  },
  split: {
    id: 'split',
    n: ['Tasting Menu', 'Split Doctrine'],
    d: ['+6% hustle and snappier aim when swapping or using both hands.', '+6% move speed and +12% tracking lock speed.'],
  },
};

const TEMPO_MODS = new Set(['m_rapid', 'm_quick', 'm_spritz', 'm_ricochet', 'm_echo']);
const HOT_MODS = new Set(['m_scoville', 'm_chili']);

/** Resolve the active cross-hand Seasoning pairing for (`ml`, `mr`), or `null` if either hand is unseasoned.
 * @param {any} ml @param {any} mr @returns {{ id: string, n: [string, string], d: [string, string] } | null} */
export function seasonPairing(ml, mr) {
  if (!ml || !mr || !ml.wm || !mr.wm || ml.id === 'm_none' || mr.id === 'm_none') return null;
  if (ml.id === mr.id) return /** @type {any} */ (SEASON_PAIRINGS.twin);
  if (ml.wrole === 'infuse' && mr.wrole === 'infuse') return /** @type {any} */ (SEASON_PAIRINGS.binary);
  if ((ml.wrole === 'infuse') !== (mr.wrole === 'infuse')) return /** @type {any} */ (SEASON_PAIRINGS.primer);
  if (HOT_MODS.has(ml.id) || HOT_MODS.has(mr.id)) return /** @type {any} */ (SEASON_PAIRINGS.wok);
  if (TEMPO_MODS.has(ml.id) && TEMPO_MODS.has(mr.id)) return /** @type {any} */ (SEASON_PAIRINGS.rush);
  return /** @type {any} */ (SEASON_PAIRINGS.split);
}

// Universal weapon-family adaptation: translates every Seasoning cleanly across all 9 weapon kinds with zero dead stats.
/** @param {any} w @param {any} m @returns {HP.WeaponPart} */
export function modWeapon(w, m) {
  const wm = m && m.wm;
  if (!wm || !w) return w;
  /** @type {any} */
  const r = { ...w, modId: m.id, modCol: m.scol || undefined };
  /** @type {Record<string, any>} */
  let rd = { ...(w.rider || {}) };

  // 1. Damage & sub-explosion scaling
  if (wm.dmg) {
    r.dmg = +(r.dmg * wm.dmg).toFixed(2);
    if (w.sweepSear) r.sweepSear = { ...w.sweepSear, dmg: +(w.sweepSear.dmg * wm.dmg).toFixed(1) };
    if (w.vent) r.vent = { ...w.vent, dmg: +(w.vent.dmg * wm.dmg).toFixed(1) };
    if (r.exo) {
      r.exo = { ...r.exo };
      if (r.exo.popDmg) r.exo.popDmg = +(r.exo.popDmg * wm.dmg).toFixed(1);
      if (r.exo.beamDps) r.exo.beamDps = +(r.exo.beamDps * wm.dmg).toFixed(1);
    }
  }

  // 2. Rate & continuous beam tick cadence
  if (wm.rate) {
    if (w.wk === 'laser') {
      r.beamRate = +(((r.beamRate || 1) * wm.rate)).toFixed(3);
      if (w.ramp) r.ramp = { ...w.ramp, per: +(w.ramp.per * wm.rate).toFixed(3) };
      if (!wm.heat) {
        if (wm.rate > 1) r.heat = +(r.heat * (1 + (wm.rate - 1) * 0.56)).toFixed(2);
        else if (wm.rate < 1 && wm.range && wm.range > 1) r.heat = +(r.heat * 1.12).toFixed(2);
      }
    } else if (r.rate) {
      r.rate = +(r.rate * wm.rate).toFixed(3);
    }
  }

  // 3. Heat & vent-on-release/reload
  if (wm.heat && r.heat) r.heat = +(r.heat * wm.heat).toFixed(2);
  if (wm.vent) r.modVent = (r.modVent || 0) + wm.vent;
  if (wm.knock) {
    r.modKnock = (r.modKnock || 1) * wm.knock;
    if (r.shove) r.shove = +(r.shove * wm.knock).toFixed(1);
  }

  // 4. Range (including blade slams, rushes & sweet-spots)
  if (wm.range && r.range) {
    r.range = +(r.range * wm.range).toFixed(2);
    if (w.wk === 'blade') {
      if (r.slam) r.slam = { ...r.slam, dist: +(r.slam.dist * wm.range).toFixed(2) };
      if (r.rush) r.rush = { ...r.rush, len: +(r.rush.len * wm.range).toFixed(2), maxLen: +(r.rush.maxLen * wm.range).toFixed(2) };
      if (r.tip) r.tip = { ...r.tip, from: +(r.tip.from * wm.range).toFixed(2) };
    }
    if (r.exo) {
      r.exo = { ...r.exo };
      if (r.exo.linkR) r.exo.linkR = +(r.exo.linkR * wm.range).toFixed(2);
      if (r.exo.snapR && w.exotic === 'clacker') r.exo.snapR = +(r.exo.snapR * wm.range).toFixed(2);
      if (r.exo.maxLen) r.exo.maxLen = +(r.exo.maxLen * wm.range).toFixed(2);
    }
  }

  // 5. Velocity, flight time, coil charge, fork reach & blade lunge
  if (wm.speed && wm.speed !== 1) {
    if (r.speed) r.speed = +(r.speed * wm.speed).toFixed(2);
    if (w.wk === 'lob') r.lob = { ...(r.lob || {}), tk: +((((r.lob && r.lob.tk) || 1) / wm.speed)).toFixed(3) };
    if (w.wk === 'laser') {
      if (r.fork) r.fork = { ...r.fork, r: +(r.fork.r * wm.speed).toFixed(2) };
      if (r.refract) r.refract = { ...r.refract, r: +(r.refract.r * wm.speed).toFixed(2) };
    }
    if (w.wk === 'rail') {
      if (r.charge) r.charge = +(r.charge / wm.speed).toFixed(3);
      if (r.pull) r.pull = { ...r.pull, dist: +(r.pull.dist * wm.speed).toFixed(1) };
    }
    if (w.wk === 'blade') {
      r.lunge = +(((w.lunge || 4) * wm.speed)).toFixed(1);
      if (r.rush) r.rush = { ...r.rush, spd: Math.round((r.rush.spd || 32) * wm.speed) };
    }
  }

  // 6. Spread, focus & per-hand crit
  if (wm.critAdd) r.handCrit = +(((r.handCrit || 0) + wm.critAdd)).toFixed(3);
  if (wm.spread && wm.spread !== 1) {
    if (r.spread) r.spread = +(r.spread * wm.spread).toFixed(4);
    if (w.wk === 'flame' && r.fl && r.fl.fan) r.fl = { ...r.fl, fan: +(r.fl.fan * wm.spread).toFixed(3) };
    if (w.wk === 'blade' && wm.spread < 1) {
      if (r.tip) r.tip = { ...r.tip, mul: +(r.tip.mul * 1.12).toFixed(2) };
    } else if (w.wk === 'blade' && wm.spread > 1) {
      r.arc = Math.min(3.14, +(((r.arc || 1.2) * (1 + (wm.spread - 1) * 0.45))).toFixed(2));
    }
    if ((w.wk === 'laser' || w.wk === 'rail') && wm.spread > 1) {
      r.wideBeam = +(((r.wideBeam || 1) * wm.spread)).toFixed(2);
    }
  }
  if (wm.spreadAdd && w.wk === 'bullet') r.spread = +(((r.spread || 0) + wm.spreadAdd)).toFixed(4);

  // 7. Family Platter / Choke Spreader (`wm.wide`)
  if (wm.wide) {
    if (w.exotic === 'yoyo') {
      r.aoe = +(((r.aoe || 1.1) * 1.4)).toFixed(2);
      r.dmg = +(r.dmg * 1.14).toFixed(2);
    } else switch (w.wk) {
      case 'bullet': {
        const n0 = w.pellets || 1, n = n0 + 2;
        r.pellets = n;
        r.dmg = +(r.dmg * (n0 / n) * 1.24).toFixed(2);
        r.spread = Math.max((r.spread || 0.04) * 1.38, 0.13);
        break;
      }
      case 'flame': {
        const F = r.fl || {}, fn0 = F.n || 1, fn = fn0 + 1;
        r.fl = { ...F, n: fn, fan: Math.max((F.fan || 0.16) * 1.25, 0.16), r: +(((F.r || 0.45) * 1.22)).toFixed(2) };
        r.dmg = +(r.dmg * (fn0 / fn) * 1.22).toFixed(2);
        break;
      }
      case 'laser': {
        const F = r.fork;
        r.fork = F ? { ...F, n: F.n + 1, r: Math.max(F.r, 6.5) } : { n: 1, r: 6.5, k: 0.38 };
        r.wideBeam = +(((r.wideBeam || 1) * 1.35)).toFixed(2);
        break;
      }
      case 'rail': {
        r.wideBeam = +(((r.wideBeam || 1) * 1.7)).toFixed(2);
        r.modTwinRail = true;
        r.dmg = +(r.dmg * 0.72).toFixed(2);
        break;
      }
      case 'blade': {
        r.arc = Math.min(3.14, +(((r.arc || 1.25) * 1.32)).toFixed(2));
        r.laneWid = +(((r.laneWid || 3.0) * 1.28)).toFixed(2);
        if (r.rush) r.rush = { ...r.rush, wid: +(r.rush.wid * 1.28).toFixed(2) };
        if (r.slam) r.slam = { ...r.slam, r: +(r.slam.r * 1.24).toFixed(2) };
        r.dmg = +(r.dmg * 1.14).toFixed(2);
        break;
      }
      case 'missile': {
        if (r.salvoLock) r.salvoLock = { ...r.salvoLock, min: r.salvoLock.min + 1, max: r.salvoLock.max + 2 };
        else { r.pellets = (r.pellets || 1) + 1; r.dmg = +(r.dmg * 0.64).toFixed(2); r.spread = Math.max(r.spread || 0.08, 0.14); }
        break;
      }
      default: { // shell, plasma, lob
        r.aoe = +(((r.aoe || 1.8) * 1.3)).toFixed(2);
        r.dmg = +(r.dmg * 1.14).toFixed(2);
        r.spread = +(((r.spread || 0.04) * 1.35)).toFixed(3);
        if (r.lob && r.lob.n > 1) r.lob = { ...r.lob, n: r.lob.n + 1 };
        break;
      }
    }
    if (r.exo) {
      r.exo = { ...r.exo };
      if (w.exotic === 'puck') r.exo.maxOut = (r.exo.maxOut || 2) + 1;
      if (w.exotic === 'tripwire') r.exo.maxPosts = (r.exo.maxPosts || 3) + 1;
      if (w.exotic === 'kettle') r.exo.maxTags = (r.exo.maxTags || 4) + 1;
      if (w.exotic === 'onionring') r.exo.hoopR = +(((r.exo.hoopR || 6.2) * 1.2)).toFixed(2);
      if (w.exotic === 'ribbon') r.exo.wid = +(((r.exo.wid || 1.15) * 1.3)).toFixed(2);
    }
  }

  // 8. Popping Crust / High-Ex Filler (`wm.blast` / `wm.aoe`)
  if (wm.aoe || wm.blast) {
    if (r.exo) {
      const ak = wm.aoe || 1.24;
      r.exo = { ...r.exo };
      if (r.exo.hoopR) r.exo.hoopR = +(r.exo.hoopR * ak).toFixed(2);
      if (r.exo.snapR && w.exotic === 'onionring') r.exo.snapR = +(r.exo.snapR * ak).toFixed(2);
      if (r.exo.popR) r.exo.popR = +(r.exo.popR * ak).toFixed(2);
    }
    if (r.aoe && w.wk !== 'blade') r.aoe = +(r.aoe * (wm.aoe || 1.28)).toFixed(2);
    else if (wm.aoeAdd && (w.wk === 'bullet' || w.wk === 'shell' || w.wk === 'missile' || w.wk === 'plasma')) r.aoe = wm.aoeAdd;
    if (wm.blast) {
      if (w.wk === 'flame') {
        const F = r.fl || {};
        r.fl = { ...F, r: +(((F.r || 0.45) * 1.3)).toFixed(2), every: Math.max(5, (F.every || 9) - 2), zone: F.zone ? { ...F.zone, r: +(((F.zone.r || 1.8) * 1.28)).toFixed(2) } : { type: 'burn', r: 1.9, t: 2.6, dmg: 16 } };
      } else if (w.wk === 'laser' || w.wk === 'rail' || w.wk === 'blade') {
        r.modBlast = w.wk === 'blade' ? 2.2 : 1.85;
        if (r.slam) r.slam = { ...r.slam, r: +(r.slam.r * 1.28).toFixed(2) };
      }
    }
  }

  // 9. Bamboo Skewer / Sabot Core (`wm.pierce`)
  if (wm.pierce) {
    rd.pierce = true;
    rd.ap = true;
    r.pierceLeft = (r.pierceLeft || 0) + 1;
    if (w.wk === 'rail' && !w.single) {
      r.line = +(((r.line || 0) + 0.15)).toFixed(2);
      r.modLineAmp = true;
    } else if (w.wk === 'blade') {
      r.breach = Math.max(r.breach || 0, 2.4);
      r.range = +(r.range + 0.7).toFixed(2);
      r.ap = true;
    } else if (w.wk === 'shell' || w.wk === 'lob') {
      r.aoe = +(((r.aoe || 2.0) * 1.14)).toFixed(2);
    } else if (w.wk === 'flame') {
      const F = r.fl || {};
      r.fl = { ...F, r: +(((F.r || 0.45) * 1.18)).toFixed(2) };
    }
  }

  // 10. Mise en Place / Speed-Loader (`wm.quick`)
  if (wm.quick) {
    r.modQuick = true;
    let hadMech = false;
    if (r.mag) {
      hadMech = true;
      const mid = (r.mag.win[0] + r.mag.win[1]) * 0.5, half = (r.mag.win[1] - r.mag.win[0]) * 0.7;
      r.mag = { ...r.mag, reload: +(r.mag.reload * 0.65).toFixed(2), fumble: +(r.mag.fumble * 0.65).toFixed(2), win: [Math.max(0.12, +(mid - half).toFixed(2)), Math.min(0.92, +(mid + half).toFixed(2))] };
    }
    if (r.charge) {
      hadMech = true;
      r.charge = +(r.charge * 0.65).toFixed(3);
      if (r.over) r.over = { ...r.over, t: +(r.over.t * 0.68).toFixed(3) };
      if (r.hold) r.hold = +(r.hold * 0.72).toFixed(3);
    }
    if (r.lobCharge) { hadMech = true; r.lobCharge = { ...r.lobCharge, t: +(r.lobCharge.t * 0.65).toFixed(3) }; }
    if (r.sunCharge) { hadMech = true; r.sunCharge = { ...r.sunCharge, t: +(r.sunCharge.t * 0.65).toFixed(3) }; }
    if (r.salvoLock) { hadMech = true; r.salvoLock = { ...r.salvoLock, t: +(r.salvoLock.t * 0.65).toFixed(3) }; }
    if (r.spin) { hadMech = true; r.spin = +(r.spin * 0.62).toFixed(3); }
    if (r.whiff) { hadMech = true; r.whiff = +(1 + (r.whiff - 1) * 0.45).toFixed(2); }
    if (r.vent) { hadMech = true; r.vent = { ...r.vent, t: +(r.vent.t * 0.7).toFixed(2) }; }
    if (r.exo) {
      if (r.exo.drawT) { hadMech = true; r.exo = { ...r.exo, drawT: +(r.exo.drawT * 0.65).toFixed(3) }; }
      if (r.exo.needAng) { hadMech = true; r.exo = { ...r.exo, needAng: +(r.exo.needAng * 0.72).toFixed(2) }; }
      if (r.exo.shrinkT) { hadMech = true; r.exo = { ...r.exo, shrinkT: +(r.exo.shrinkT * 0.72).toFixed(2) }; }
    }
    if (!hadMech) {
      if (w.wk === 'laser') r.beamRate = +(((r.beamRate || 1) * 1.14)).toFixed(3);
      else if (r.rate) r.rate = +(r.rate * 1.12).toFixed(3);
    }
  }

  // 11. Flavor Infusions (`wm.status`: sticky, burn, chill, shock, marked)
  if (wm.status) {
    const effRate = w.wk === 'laser' ? 10 : Math.max(0.6, (w.rate || 1) * (w.pellets || 1) * (w.burst || 1));
    const st0 = { ...(rd.status || {}) };
    if (wm.status === 'sticky') { st0.sticky = Math.max(st0.sticky || 0, 4); rd.slow = Math.max(rd.slow || 0, 1.8); }
    else if (wm.status === 'burn') st0.burn = Math.max(st0.burn || 0, Math.round(clp(26 - effRate * 1.2, 14, 28)));
    else if (wm.status === 'chill') st0.chill = +(((st0.chill || 0) + clp(0.62 / Math.sqrt(effRate), 0.11, 0.56))).toFixed(2);
    else if (wm.status === 'shock') st0.shock = Math.max(st0.shock || 0, 3);
    else if (wm.status === 'marked') {
      if (effRate <= 2.4 && w.wk !== 'laser') st0.marked = Math.max(st0.marked || 0, 4.5);
      else r.modMarkN = w.wk === 'laser' ? 6 : Math.max(3, Math.round(effRate * 0.55));
    }
    if (Object.keys(st0).length) rd.status = st0;
  }

  // 12. Finishing Touches (`ricochet`, `spritz`, `crunch`, `glaze`, `scoville`, `echo`)
  if (wm.ricochet) { r.modRicochet = true; rd.bounce = (rd.bounce || 0) + 1; rd.chain = (rd.chain || 0) + 1; }
  if (wm.spritz) r.modSpritz = true;
  if (wm.crunch) { r.modCrunch = true; rd.crunch = true; }
  if (wm.glaze) { r.modGlaze = true; rd.glaze = true; }
  if (wm.scoville) { r.modScoville = true; r.heatScale = +(((r.heatScale || 0) + 0.45)).toFixed(2); }
  if (wm.echo) r.modEcho = true;

  if (wm.rider) rd = { ...rd, ...wm.rider };
  if (Object.keys(rd).length) r.rider = rd;
  return r;
}

// How many extension sockets a frame has: bigger bodies have more room.
export function extSlotsFor(core) { const w = (core && core.weight) || 0; return w >= 220 ? 4 : w >= 165 ? 3 : 2; }
