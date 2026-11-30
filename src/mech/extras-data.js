// @ts-check
// Extra equipment slots: shoulder mounts, weapon mods, dash drives, tuning presets, knacks, coats and flair.
// They are ordinary catalogue parts, so the shop, ownership, cards and saved builds all treat them like any other.
// `mod` = stat changes (x multiplies, *Add adds); `wm` = changes to the weapon in the matching hand.
import { TM_PARTS } from './tailmantle-data.js';

/** @param {string} id @param {HP.PartKind} kind @param {HP.Pair} cozy @param {HP.Pair} horror @param {number} price @param {Record<string, any>} [o] @returns {HP.Part} */
const E = (id, kind, cozy, horror, price, o = {}) => /** @type {HP.Part} */ ({ id, kind, name: [cozy[0], horror[0]], desc: [cozy[1], horror[1]], price, ...o });
/** @type {HP.Dash} */
const BOOST = { type: 'boost', speed: 27, time: 0.22, cost: 27, cd: 0.9 };

/** @type {HP.Slot[]} */
export const EXTRA_SLOTS = ['sl', 'sr', 'ml', 'mr', 'dash', 'tune', 'perk', 'pattern', 'flair', 'tail', 'mantle'];
/** @type {Record<string, HP.PartKind>} */
export const EXTRA_KIND = { sl: 'shoulder', sr: 'shoulder', ml: 'wmod', mr: 'wmod', dash: 'dash', tune: 'tune', perk: 'perk', pattern: 'pattern', flair: 'flair', tail: 'tail', mantle: 'mantle' };
/** @type {Record<string, HP.Pair>} */
export const EXTRA_LABEL = {
  sl: ['Left Garnish', 'L Shoulder'], sr: ['Right Garnish', 'R Shoulder'], ml: ['Left Seasoning', 'L Weapon Mod'], mr: ['Right Seasoning', 'R Weapon Mod'],
  dash: ['Dash', 'Dash Drive'], tune: ['Balance', 'Trim'], perk: ['Knack', 'Perk'], pattern: ['Coat', 'Pattern'], flair: ['Flair', 'Flair'],
  tail: ['Tail', 'Tail Unit'], mantle: ['Topper', 'Mantle'],
};
export const EXTRA_DEFAULT = { sl: 'sh_none', sr: 'sh_none', ml: 'm_none', mr: 'm_none', dash: 'd_none', tune: 't_none', perk: 'k_none', pattern: 'pt_none', flair: 'f_none', tail: 'tl_none', mantle: 'mt_none' };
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
  // ---- weapon mods (one per hand) ----
  E('m_none', 'wmod', ['Plain', 'As it comes.'], ['Stock', 'No modification.'], 0),
  // Each mod is one clear gain bought with one clear loss (the build screen shows both through the weapon's own numbers).
  E('m_heavy', 'wmod', ['Extra Helping', 'Much bigger portions, served slower and hotter. Big enough to knock a pot lid off.'], ['Heavy Load', '+45% damage per shot, -25% fire rate, +20% heat per shot. Bigger single hits break plates.'], 900, { wm: { dmg: 1.45, rate: 0.75, heat: 1.2 } }),
  E('m_rapid', 'wmod', ['Quick Hands', 'A third more portions a minute, each a little smaller, and the hand shakes.'], ['Rapid Feed', '+32% fire rate, -10% damage per shot, +35% spread. About +19% damage and +32% heat per second.'], 900, { wm: { rate: 1.32, dmg: 0.9, spread: 1.35, spreadAdd: 0.012 } }),
  E('m_cool', 'wmod', ['Mild', 'Much easier on the palate, a little less of it.'], ['Heat Sink', '-42% heat per shot, -10% damage.'], 800, { wm: { heat: 0.58, dmg: 0.9 } }),
  E('m_long', 'wmod', ['Long Spoon', 'Reaches the far end of the table and sends servings and tossed bowls out faster, one unhurried spoonful at a time.'], ['Long Barrel', '+30% range, +20% shot, missile and lob speed, -14% fire rate.'], 800, { wm: { range: 1.3, speed: 1.2, rate: 0.86 } }),
  E('m_wide', 'wmod', ['Generous Scatter', 'A bit more of everything, everywhere nearby — bigger splashes, wider pours and broader beams and sweeps too.'], ['Wide Choke', '+25% damage, +70% spread (+22% blast/orb radius, +35% flame cone & blade arc, +60% beam/rail width), -22% range.'], 700, { wm: { spread: 1.7, dmg: 1.25, range: 0.78, spreadAdd: 0.03 } }),
  E('m_focus', 'wmod', ['Fine Spout', 'A neat, narrow pour that carries further and straighter, with a slightly daintier helping.'], ['Choke Lens', '-45% spread, +14% range, +18% shot speed, -8% damage.'], 900, { wm: { spread: 0.55, range: 1.14, speed: 1.18, dmg: 0.92 } }),
  E('m_blast', 'wmod', ['Extra Sauce', 'Every serving lands with a generous splash around it — and big bowls splash even wider — at an unhurried pace.'], ['High-Ex Payload', '+28% blast and orb radius (adds a 1.5 m splash pop to single rounds), -16% fire rate.'], 1000, { wm: { aoe: 1.28, aoeAdd: 1.5, rate: 0.84 } }),
  E('m_sticky', 'wmod', ['Syrup Glaze', 'Whatever it lands on gets properly sticky — pours and beams included. A touch less in each portion.'], ['Cryo Rounds', 'Hits, blasts and beams slow the target for 1.8 s; -12% damage.'], 1100, { wm: { dmg: 0.88, rider: { slow: 1.8 } } }),
  E('m_pierce', 'wmod', ['Skewered', 'Goes through one and on to the next, pot lids, beams and jelly domes included.'], ['AP Rounds', 'Shots, beams and rails pass through targets, ignore front plates and walls, and burst screens 2.5x as fast; -20% damage.'], 1300, { wm: { dmg: 0.8, rider: { pierce: true, ap: true } } }),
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
  // ---- flair (cosmetic, carried behind the shoulders) ----
  E('f_none', 'flair', ['No Flair', 'Keeping it simple.'], ['None', 'Nothing carried.'], 0),
  E('f_flag', 'flair', ['Stall Flag', 'Fly your colours.'], ['Unit Colours', 'A flag in your accent colour.'], 300, { fl: 'flag' }),
  E('f_balloon', 'flair', ['Balloon', 'On a string. Do not let go.'], ['Sensor Balloon', 'A tethered float.'], 300, { fl: 'balloon' }),
  E('f_lantern', 'flair', ['Paper Lantern', 'Lights the way home.'], ['Running Light', 'A hanging lamp on a pole.'], 300, { fl: 'lantern' }),
  E('f_pennants', 'flair', ['Bunting', 'Your own little festival.'], ['Pennants', 'A string of small flags.'], 300, { fl: 'pennants' }),
  E('f_windmill', 'flair', ['Pinwheel', 'Spins when you run.'], ['Vane', 'A spinning vane.'], 300, { fl: 'windmill' }),
  E('f_antenna', 'flair', ['Fishing Rod', 'You never know.'], ['Whip Antenna', 'A tall whip with a tip light.'], 300, { fl: 'antenna' }),
  E('f_bow', 'flair', ['Ribbon Bow', 'Tied on with care.'], ['Marker Panel', 'A recognition panel on a mast.'], 300, { fl: 'bow' }),
  E('f_heart', 'flair', ['Heart Balloon', 'From an admirer at stall six.'], ['Strobe Beacon', 'A tethered locator strobe.'], 300, { fl: 'heart' }),
  E('f_posy', 'flair', ['Posy', 'Picked this morning.'], ['Aerial Cluster', 'A bundle of short aerials.'], 300, { fl: 'posy' }),
  // ---- worn flair: hats and scarves (market), issued kit (war) ----
  E('f_straw', 'flair', ['Straw Hat', 'Keeps the sun off your ears.'], ['Field Cap', 'Issued headgear, peaked.'], 300, { wear: 'straw' }),
  E('f_beret', 'flair', ['Beret and Neckerchief', 'Very continental.'], ['Garrison Cap', 'Issued headgear, soft.'], 300, { wear: 'beret' }),
  E('f_bobble', 'flair', ['Bobble Hat and Scarf', 'Knitted by somebody who likes you.'], ['Cold Weather Cap', 'Issued headgear, lined.'], 300, { wear: 'bobble' }),
  E('f_chef', 'flair', ['Chef Hat', 'Tall, pleated, and entirely unearned.'], ['Mess Cap', 'Issued headgear, galley pattern.'], 300, { wear: 'chef' }),
  E('f_scarf', 'flair', ['Long Scarf', 'Stripes all the way down.'], ['Neck Shroud', 'A dust wrap for the collar ring.'], 300, { wear: 'scarf' }),
  E('f_crown', 'flair', ['Paper Crown', 'From a cracker. Wear it all day.'], ['Command Cap', 'Issued headgear, with rank tabs.'], 300, { wear: 'crown' }),
  // ---- tails and mantles (data and builders in tailmantle.js) ----
  ...TM_PARTS,
];

// A weapon as changed by the mod in the same hand.
export function modWeapon(w, m) {
  const wm = m && m.wm;
  if (!wm) return w;
  const r = { ...w };
  for (const k of ['dmg', 'rate', 'heat', 'range', 'speed', 'spread']) if (wm[k] && r[k]) r[k] = r[k] * wm[k];
  if (w.wk === 'blade' && wm.spread) {
    if (wm.spread >= 1.6) r.arc = Math.min(3.14, (r.arc || 1.2) * 1.35);
    else if (wm.spread > 1) r.heat = r.heat * 1.12;
  }
  if (w.wk === 'lob') {
    if (wm.speed && wm.speed !== 1) r.lob = { ...(w.lob || {}), tk: ((w.lob && w.lob.tk) || 1) / wm.speed };
    if (wm.spread && wm.spread >= 1.6 && r.aoe) r.aoe = r.aoe * 1.24;
  }
  if (wm.spread && wm.spread >= 1.6) {
    if ((w.wk === 'shell' || w.wk === 'plasma' || w.wk === 'missile') && r.aoe) r.aoe = r.aoe * 1.22;
    if (w.wk === 'flame') r.fl = { ...(w.fl || {}), r: ((w.fl && w.fl.r) || 0.4) * 1.35, fan: ((w.fl && w.fl.fan) || 0.16) * 1.35 };
    if (w.wk === 'laser' || w.wk === 'rail') r.wideBeam = (r.wideBeam || 1) * 1.6;
  } else if (wm.spread && wm.spread < 0.7 && w.wk === 'flame' && w.fl && w.fl.fan) {
    r.fl = { ...w.fl, fan: w.fl.fan * 0.65 };
  }
  if (wm.aoe) {
    if (r.aoe) r.aoe = r.aoe * wm.aoe;
    else if (wm.aoeAdd && (w.wk === 'bullet' || w.wk === 'shell' || w.wk === 'missile')) r.aoe = wm.aoeAdd;
  }
  if (wm.spreadAdd && w.wk === 'bullet') r.spread = (r.spread || 0) + wm.spreadAdd;
  if (wm.rider) r.rider = { ...(w.rider || {}), ...wm.rider };
  return r;
}

// How many extension sockets a frame has: bigger bodies have more room.
export function extSlotsFor(core) { const w = (core && core.weight) || 0; return w >= 220 ? 4 : w >= 165 ? 3 : 2; }
