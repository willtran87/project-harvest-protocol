// @ts-check
import { EXTRA_SLOTS, EXTRA_KIND, EXTRA_LABEL, EXTRA_DEFAULT, EXTRA_STARTER, EXTRA_PARTS, extSlotsFor, modWeapon, seasonPairing } from './extras-data.js';
import { outfitDuo } from './flair-data.js';
import { speciesParts, tagParts, applySets } from './species-data.js';
import { limbSig } from './limb-sigs.js';
import { headSig } from './head-sigs.js';
import { LEG_DASH, applyFrame } from './frame-data.js';
import { tagDefence, applyDefence } from './defence-data.js';
// Part catalogue. Every part has a cozy (illusion layer) and horror (war layer) identity.
/** @type {HP.Slot[]} */
export const SLOTS = ['head', 'core', 'arms', 'legs', 'wl', 'wr', 'bl', 'br', ...EXTRA_SLOTS];
/** @type {Record<HP.Slot, HP.PartKind>} */
export const SLOT_KIND = /** @type {Record<HP.Slot, HP.PartKind>} */ ({ head: 'head', core: 'core', arms: 'arms', legs: 'legs', wl: 'weapon', wr: 'weapon', bl: 'back', br: 'back', ...EXTRA_KIND });
/** @type {Record<HP.Slot, HP.Pair>} */
export const SLOT_LABEL = /** @type {Record<HP.Slot, HP.Pair>} */ ({
  head: ['Lid', 'Head'], core: ['Body', 'Core'], arms: ['Mitts', 'Arms'], legs: ['Wheels & Feet', 'Legs'],
  wl: ['Left Utensil', 'L Weapon'], wr: ['Right Utensil', 'R Weapon'], bl: ['Left Pack', 'L Back'], br: ['Right Pack', 'R Back'], ...EXTRA_LABEL,
});

/** @param {string} id @param {HP.PartKind} kind @param {HP.Pair} cozy @param {HP.Pair} horror @param {number} price @param {Record<string, any>} o @returns {HP.Part} */
const P = (id, kind, cozy, horror, price, o) => /** @type {HP.Part} */ ({ id, kind, name: [cozy[0], horror[0]], desc: [cozy[1], horror[1]], price, ...o });

/** @type {HP.Part[]} */
export const PART_LIST = [
  // ---------------- HEADS ----------------
  P('head_std', 'head', ['Paper Hat', 'A sensible folded cap. Sees what it needs to.'],
    ['SC-1 Visor', 'Baseline optics block. Single slit sensor, no surprises.'], 0,
    { armor: 90, weight: 30, power: 20, radar: 38, crit: 0.05, spread: 1, lock: 1 }),
  P('head_radar', 'head', ['Dinner Bell', 'Hears a dropped crumb three stalls over.'],
    ['OWL Radar Mast', 'Wide-band dish. Doubles missile lock authority.'], 700,
    { armor: 70, weight: 35, power: 45, radar: 62, crit: 0.05, spread: 1, lock: 1.9 }),
  P('head_heavy', 'head', ['Pot Lid', 'Thick, round, and extremely hard to argue with.'],
    ['BULLDOG Casque', 'Armoured dome with a recessed sensor. Short-sighted.'], 800,
    { armor: 190, weight: 62, power: 15, radar: 30, crit: 0.03, spread: 1.05, lock: 0.8 }),
  P('head_sniper', 'head', ['Tasting Monocle', 'For the discerning palate. Finds the soft spot.'],
    ['CYCLOPS Mono-eye', 'Long-focus lens. Tight groupings and frequent critical hits.'], 1500,
    { armor: 60, weight: 28, power: 55, radar: 46, crit: 0.2, spread: 0.7, lock: 1.2 }),

  P('head_newt', 'head', ['Noodle Newt', 'Wide-set eyes and frilly gills. Notices everything a little.'],
    ['SERPENT Sensor Head', 'All-round sensor frill. Modest gains to range, lock and accuracy.'], 1000,
    { armor: 85, weight: 30, power: 35, radar: 46, crit: 0.08, spread: 0.92, lock: 1.35 }),
  P('head_lobster', 'head', ['Benedict Lobster', 'A thick shell and a generous pour of hollandaise.'],
    ['CRUSTACEAN Casque', 'Heaviest head plating available. Stalk sensors, poor range.'], 1400,
    { armor: 250, weight: 82, power: 25, radar: 32, crit: 0.06, spread: 1, lock: 0.9 }),
  P('head_giraffe', 'head', ['Sundae Giraffe', 'Sees over the whole market. Cherry on top.'],
    ['PERISCOPE Mast', 'Elevated optics. Enormous radar range and strong lock; fragile.'], 1900,
    { armor: 50, weight: 40, power: 60, radar: 72, crit: 0.12, spread: 0.85, lock: 1.5 }),

  P('head_beaver', 'head', ['Bagel Beaver', 'Buck teeth and a seeded hat. Sensible, sturdy.'],
    ['GNAW Casque', 'Mid-weight armoured head with fair optics.'], 600,
    { armor: 140, weight: 46, power: 22, radar: 40, crit: 0.06, spread: 0.97, lock: 1.1 }),
  P('head_axolotl', 'head', ['Avocado Axolotl', 'Always smiling. Feels where everyone is.'],
    ['GILL Array', 'Lateral sensor gills. Excellent missile lock, decent range.'], 1200,
    { armor: 80, weight: 30, power: 50, radar: 54, crit: 0.07, spread: 1, lock: 2.3 }),
  P('head_boar', 'head', ['Burrito Boar', 'Leads with the tusks.'],
    ['TUSKER Ram Head', 'Thick snout plating and a mean streak. Good armour, good crits.'], 1600,
    { armor: 200, weight: 70, power: 30, radar: 36, crit: 0.14, spread: 1.04, lock: 0.9 }),
  P('head_cheetah', 'head', ['Churro Cheetah', 'Eyes on the prize, sugar on the head.'],
    ['STALKER Optics', 'Predator targeting. The best critical rate; thin skull.'], 2100,
    { armor: 55, weight: 26, power: 65, radar: 50, crit: 0.26, spread: 0.8, lock: 1.3 }),

  P('head_capybara', 'head', ['Caprese Capybara', 'Unbothered. Moisturised. In its lane.'],
    ['STOIC Sensor Block', 'Well-rounded head with no weak stat.'], 900,
    { armor: 130, weight: 44, power: 30, radar: 46, crit: 0.09, spread: 0.92, lock: 1.2 }),
  P('head_badger', 'head', ['Bao Badger', 'Stubborn, with a bun on top.'],
    ['BURROW Casque', 'Armoured skull with respectable optics.'], 1300,
    { armor: 180, weight: 60, power: 28, radar: 40, crit: 0.1, spread: 0.96, lock: 1 }),
  P('head_salamander', 'head', ['Caesar Salamander', 'Crowned in croutons. Keeps a level head.'],
    ['IMPERATOR Rangefinder', 'Stabilised rangefinder. Tightest spread of any head.'], 1700,
    { armor: 75, weight: 30, power: 55, radar: 48, crit: 0.08, spread: 0.6, lock: 1.1 }),
  P('head_basilisk', 'head', ['Boba Basilisk', 'One look and you are dessert.'],
    ['GORGON Targeter', 'Hooded targeting array. High crit and strong lock together.'], 2300,
    { armor: 70, weight: 34, power: 70, radar: 56, crit: 0.2, spread: 0.9, lock: 1.8 }),

  P('head_toque', 'head', ['Grand Toque', 'Towering pleated linen and brass pince-nez. Runs the whole brigade.'],
    ['COMMAND Mast', 'Elevated conning bridge with rotating periscope. Wide radar and brisk lock.'], 2150,
    { armor: 135, weight: 46, power: 58, radar: 74, crit: 0.11, spread: 0.84, lock: 1.55 }),
  P('head_kettle', 'head', ['Whistling Kettle', 'Bellied copper spout and wooden handle. Sings out loud when things get lively.'],
    ['KLAXON Boiler', 'Pressurized acoustic helm with forward siren horn. Strong plating and crits.'], 1550,
    { armor: 185, weight: 64, power: 36, radar: 44, crit: 0.16, spread: 0.96, lock: 1.15 }),
  P('head_cloche', 'head', ['Cast-Iron Cloche', 'Wide enameled dome with a brass ring-knob. Keeps every secret safely tucked under the rim.'],
    ['CASEMATE Glacis', 'Sloped siege-bunker dome with narrow mail-slot visor. Supreme head plating.'], 2250,
    { armor: 330, weight: 112, power: 24, radar: 30, crit: 0.05, spread: 1.04, lock: 0.85 }),
  P('head_espresso', 'head', ['Moka Percolator', 'Eight-sided polished pot bubbling rich roast under a glass knob. Wide awake.'],
    ['THERMOGRAPHIC Hood', 'Faceted octagonal FLIR cowl with amber thermal lens. Sharp crits and tight spread.'], 1750,
    { armor: 115, weight: 40, power: 56, radar: 58, crit: 0.19, spread: 0.76, lock: 1.4 }),
  P('head_cruet', 'head', ['Salt & Pepper', 'Twin glass shakers on a wooden caddy, one frosted white and one cranking peppercorns.'],
    ['SPLIT-FIRE Director', 'Asymmetric twin rangefinder pods on a Y-yoke. Exceptional multi-lock speed.'], 1850,
    { armor: 105, weight: 38, power: 54, radar: 52, crit: 0.14, spread: 0.84, lock: 2.15 }),
  P('head_brulee', 'head', ['Flambe Visor', 'Flip-down brass caramelizer goggles and blue sugar-torch nozzles under a crisp crust.'],
    ['LASER Designator', 'Articulated painter visor with dorsal ruby barrel. High crit and tight groupings.'], 2050,
    { armor: 95, weight: 34, power: 64, radar: 50, crit: 0.22, spread: 0.68, lock: 1.45 }),
  P('head_colander', 'head', ['Brass Colander', 'Wide perforated strainer hat with twin loop handles and a twirling basil swirl.'],
    ['PHASED Radome', 'Hemispherical AWACS rotodome on dorsal pylons. Longest radar sweep in the Ark.'], 2400,
    { armor: 125, weight: 44, power: 68, radar: 84, crit: 0.09, spread: 0.88, lock: 1.8 }),
  P('head_sorbet', 'head', ['Gelato Crown', 'Frosted silver coupe overflowing with tall mint and berry ice spires and a wafer roll.'],
    ['CRYO-SCANNER', 'Sub-zero optic shroud crowned with crystalline heatsink fins. Crisp accuracy and crits.'], 1950,
    { armor: 108, weight: 38, power: 52, radar: 56, crit: 0.18, spread: 0.78, lock: 1.35 }),
  P('head_angler', 'head', ['Boba Angler', 'Toothy underbite grin with a curved pink straw dangling a glowing tapioca pearl ahead.'],
    ['LURE Abyssal', 'Hinged fang-jaw casque with cantilevered searchlight boom. Strong lock and ambush crits.'], 2350,
    { armor: 145, weight: 52, power: 60, radar: 62, crit: 0.21, spread: 0.82, lock: 1.65 }),
  P('head_hammer', 'head', ['Wasabi Hammerhead', 'Ultra-wide T-bar brow crowned with piped wasabi and pickled ginger, eyes out on the tips.'],
    ['BOOM-SIGHT Array', 'Extreme wide-baseline coincidence rangefinder bar. Tightest spread of any head.'], 2200,
    { armor: 130, weight: 46, power: 56, radar: 68, crit: 0.17, spread: 0.58, lock: 1.5 }),
  P('head_toucan', 'head', ['Croissant Toucan', 'Enormous curved flaky-pastry bill dipped in dark chocolate with a berry jam tuft.'],
    ['RAM-PROW Beak', 'Oversized laminated dielectric radome nosecone. Long-range precision and crits.'], 2100,
    { armor: 92, weight: 34, power: 58, radar: 64, crit: 0.2, spread: 0.66, lock: 1.4 }),
  P('head_triceratops', 'head', ['Nacho Triceratops', 'Giant scalloped tortilla-chip crest drizzled in melted cheddar behind three dipped horns.'],
    ['GUN-SHIELD Crest', 'Broad ballistic blast-frill behind three tungsten ramming spikes. Heavy frontal shell.'], 2450,
    { armor: 295, weight: 102, power: 32, radar: 38, crit: 0.12, spread: 0.96, lock: 1.0 }),

  // ---------------- CORES ----------------
  P('core_std', 'core', ['Lunchbox', 'Sturdy, square, packed with care.'],
    ['VANGUARD C1', 'General-issue core. Balanced plating, generator and cooling.'], 0,
    { armor: 340, weight: 180, powerOut: 400, energy: 100, regen: 22, cooling: 14, heatCap: 100 }),
  P('core_light', 'core', ['Bento', 'Neat little compartments. Recovers its pep quickly.'],
    ['WISP C2', 'Stripped skirmisher core. Thin plates, quick capacitor recharge.'], 1100,
    { armor: 240, weight: 120, powerOut: 360, energy: 130, regen: 36, cooling: 17, heatCap: 90 }),
  P('core_heavy', 'core', ['Dutch Oven', 'Cast iron. Holds its temper for hours.'],
    ['BASTION C3', 'Siege core. Massive plating and heat sinks, sluggish generator.'], 1800,
    { armor: 580, weight: 300, powerOut: 430, energy: 90, regen: 16, cooling: 21, heatCap: 135 }),
  P('core_reactor', 'core', ['Pressure Cooker', 'Whistles a bit. Powers anything you plug in.'],
    ['HELIOS C4', 'Exposed fusion bottle. Enormous output; runs hot.'], 2600,
    { armor: 380, weight: 220, powerOut: 580, energy: 165, regen: 30, cooling: 11, heatCap: 110 }),

  P('core_berry', 'core', ['Berry Bat', 'A bunch of berries. Barely there, and never tired.'],
    ['SPECTER C6', 'Sensor-pod cluster. Lightest core, fastest capacitor, paper armour.'], 1500,
    { armor: 190, weight: 90, powerOut: 380, energy: 150, regen: 42, cooling: 15, heatCap: 85 }),
  P('core_taco', 'core', ['Taco Tiger', 'Overstuffed and proud of it. A brawler.'],
    ['SHELLBREAKER C5', 'Wedge assault hull. Thick sides, solid cooling, built to close in.'], 2100,
    { armor: 470, weight: 240, powerOut: 440, energy: 110, regen: 20, cooling: 18, heatCap: 120 }),
  P('core_bao', 'core', ['Bao Badger', 'Steamed, not stressed. Never boils over.'],
    ['STEAMWORKS C7', 'Pressure boiler core. The best heat capacity and cooling in the Ark.'], 2400,
    { armor: 420, weight: 215, powerOut: 460, energy: 120, regen: 24, cooling: 28, heatCap: 155 }),

  P('core_bagel', 'core', ['Bagel Beaver', 'Dense, chewy, dependable. Schmear included.'],
    ['RINGWORK C8', 'Toroidal hull. An all-round upgrade on the Vanguard.'], 1300,
    { armor: 400, weight: 190, powerOut: 430, energy: 115, regen: 26, cooling: 16, heatCap: 108 }),
  P('core_avocado', 'core', ['Avocado Axolotl', 'Grows back whatever you take.'],
    ['REGROWTH C9', 'Bio-capacitor around a glowing pit. Enormous recharge, modest plating.'], 1900,
    { armor: 300, weight: 150, powerOut: 420, energy: 140, regen: 50, cooling: 15, heatCap: 95 }),
  P('core_burrito', 'core', ['Burrito Boar', 'Wrapped tight. Nothing falls out.'],
    ['FOILWRAP C10', 'Compact layered hull. Very high armour for its weight; weak generator.'], 2200,
    { armor: 520, weight: 230, powerOut: 370, energy: 85, regen: 17, cooling: 17, heatCap: 115 }),
  P('core_boba', 'core', ['Boba Basilisk', 'A very large drink. Stays up all night.'],
    ['FUEL CELL C11', 'A walking capacitor. Biggest energy pool and output; fragile and hot.'], 2800,
    { armor: 230, weight: 170, powerOut: 640, energy: 220, regen: 34, cooling: 12, heatCap: 100 }),

  P('core_churros', 'core', ['Churro Cheetah', 'A paper cone of speed and sugar.'],
    ['STACKFIRE C12', 'Vented stack core. Light, strong output, quick recharge, little plating.'], 1700,
    { armor: 210, weight: 105, powerOut: 470, energy: 135, regen: 38, cooling: 19, heatCap: 95 }),
  P('core_caprese', 'core', ['Caprese Capybara', 'Layered, balanced, hard to rattle.'],
    ['STRATA C13', 'Layered disc hull. Even stats with a deep energy pool.'], 2000,
    { armor: 410, weight: 200, powerOut: 470, energy: 150, regen: 28, cooling: 17, heatCap: 112 }),
  P('core_parfait', 'core', ['Sundae Giraffe', 'Tall glass, many layers, cherry on top.'],
    ['CRYOSTACK C14', 'Tall cryo canister. Very fast recharge and good cooling; thin walls.'], 2300,
    { armor: 280, weight: 150, powerOut: 450, energy: 130, regen: 46, cooling: 23, heatCap: 105 }),
  P('core_benedict', 'core', ['Benedict Lobster', 'Rich, heavy, smothered in hollandaise.'],
    ['CARAPACE C15', 'The heaviest hull in the Ark, with cooling to match.'], 2700,
    { armor: 640, weight: 330, powerOut: 450, energy: 95, regen: 18, cooling: 24, heatCap: 140 }),

  // ---------------- ARMS ----------------
  P('arms_std', 'arms', ['Toast Mitts', 'Buttered crust shoulders, steady padded grip.'],
    ['GRIP-A Manipulators', 'Standard actuator pair.'], 0,
    { armor: 180, weight: 90, power: 40, rof: 1, spread: 1, melee: 1 }),
  P('arms_light', 'arms', ['Whisk Arms', 'Quick wrists. Stirs up trouble faster.'],
    ['SWIFT Servos', 'Lightweight high-cycle actuators. Faster fire, looser aim.'], 900,
    { armor: 120, weight: 60, power: 45, rof: 1.22, spread: 1.15, melee: 0.9 }),
  P('arms_heavy', 'arms', ['Meat Tenderizers', 'Big shoulders for big jobs.'],
    ['TITAN Pauldrons', 'Reinforced arms. Soak recoil, hit hard in melee.'], 1300,
    { armor: 310, weight: 150, power: 50, rof: 0.92, spread: 0.85, melee: 1.6 }),
  P('arms_gyro', 'arms', ['Steady Hands', "A pastry chef's patience, bolted on."],
    ['GUNNER Gyro-arms', 'Stabilised mounts. Pin-point accuracy at a power premium.'], 1700,
    { armor: 160, weight: 95, power: 80, rof: 1.06, spread: 0.5, melee: 1 }),

  P('arms_noodle', 'arms', ['Noodle Arms', 'Springy! Quick to serve, hard to hold still.'],
    ['SERVO Coils', 'Coil actuators. Highest fire rate, widest spread, little armour.'], 1400,
    { armor: 100, weight: 50, power: 60, rof: 1.36, spread: 1.28, melee: 0.8 }),
  P('arms_claw', 'arms', ['Lobster Claws', 'For cracking things open at the table.'],
    ['PINCER Rams', 'Crushing claws. Double melee damage and heavy plating.'], 1500,
    { armor: 270, weight: 130, power: 55, rof: 0.96, spread: 0.95, melee: 2.0 }),

  P('arms_churro', 'arms', ['Churro Paws', 'Crisp, sugared, surprisingly precise.'],
    ['SPRINT Actuators', 'Fast and accurate together, at a power cost. Light armour.'], 1900,
    { armor: 130, weight: 70, power: 75, rof: 1.2, spread: 0.8, melee: 1.1 }),
  P('arms_shield', 'arms', ['Pie Shields', 'A lattice pie on each arm. Hide behind dessert.'],
    ['BULWARK Shield Arms', 'Forearm shield plates. The most arm armour; slow to fire.'], 1700,
    { armor: 420, weight: 185, power: 45, rof: 0.86, spread: 0.9, melee: 1.3 }),

  P('arms_bao', 'arms', ['Bao Mitts', 'Soft on the outside. Hits like a steamer lid.'],
    ['IMPACT Gauntlets', 'Padded strikers. Big melee bonus without losing fire rate.'], 1600,
    { armor: 230, weight: 115, power: 50, rof: 1.02, spread: 1, melee: 1.75 }),
  P('arms_tongs', 'arms', ['Salad Tongs', 'Picks out exactly the piece it wants.'],
    ['CALIPER Arms', 'Fine manipulators. Near-perfect accuracy and a small rate bonus.'], 2000,
    { armor: 150, weight: 85, power: 85, rof: 1.1, spread: 0.42, melee: 1.2 }),

  // ---------------- LEGS ----------------
  P('legs_biped', 'legs', ['Walkabouts', 'Two feet. Goes where it is pointed.'],
    ['M2 Strider', 'Bipedal chassis. Honest mobility, boost dash.'], 0,
    { armor: 260, weight: 0, power: 0, load: 520, speed: 8.6, accel: 42, turn: 7.5, dash: { type: 'boost', speed: 27, time: 0.22, cost: 28, cd: 0.9 } }),
  P('legs_rj', 'legs', ['Grasshoppers', 'Springy! Leaps clean over the lunch rush.'],
    ['LOCUST Reverse-joint', 'Digitigrade legs. Fast, and the dash is a jump that clears incoming fire.'], 900,
    { armor: 200, weight: 0, power: 10, load: 430, speed: 10.4, accel: 55, turn: 9.5, dash: { type: 'jump', speed: 21, time: 0.55, cost: 32, cd: 1.3 } }),
  P('legs_tread', 'legs', ['Rolling Cart', 'Slow, steady, carries the whole buffet.'],
    ['BULWARK Treads', 'Tracked hull. Huge payload and armour. The dash is a ram.'], 1400,
    { armor: 540, weight: 0, power: 10, load: 1020, speed: 6.3, accel: 15, turn: 3.4, dash: { type: 'ram', speed: 17, time: 0.75, cost: 35, cd: 2.2 } }),
  P('legs_quad', 'legs', ['Picnic Table', 'Four legs. Never spills a drop.'],
    ['ARACHNE Quad', 'Four-leg platform. Heavy loads, instant direction changes, rapid side-step.'], 1600,
    { armor: 350, weight: 0, power: 25, load: 780, speed: 7.6, accel: 70, turn: 12, dash: { type: 'boost', speed: 24, time: 0.15, cost: 17, cd: 0.45 } }),
  P('legs_hover', 'legs', ['Tea Saucer', 'Glides like it is late for something.'],
    ['MIRAGE Hover Skirt', 'Ground-effect skirt. Fastest chassis; drifts, and bruises easily.'], 2200,
    { armor: 170, weight: 0, power: 60, load: 480, speed: 11.6, accel: 17, turn: 14, dash: { type: 'boost', speed: 31, time: 0.25, cost: 22, cd: 0.7 } }),

  P('legs_wheel', 'legs', ['Donut Wheels', 'Four frosted rings. Quick in a straight line.'],
    ['OUTRIDER Wheels', 'Wheeled chassis. Very fast and a long slide, but it has to steer.'], 1800,
    { armor: 240, weight: 0, power: 20, load: 580, speed: 12.4, accel: 24, turn: 4.6, dash: { type: 'boost', speed: 30, time: 0.34, cost: 26, cd: 1.0 } }),
  P('legs_hex', 'legs', ['Newt Crawl', 'Six sticky feet and a long tail. Never slips.'],
    ['SERPENT Hexapod', 'Six-leg crawler. Carries a lot, turns on the spot, quicker than the quad.'], 2000,
    { armor: 310, weight: 0, power: 30, load: 690, speed: 9.2, accel: 62, turn: 11, dash: { type: 'boost', speed: 25, time: 0.18, cost: 20, cd: 0.6 } }),

  P('legs_ball', 'legs', ['Meatball Roller', 'One big meatball. Rolls where it likes.'],
    ['GYRO Monosphere', 'Single armoured sphere. Quick and agile, light payload.'], 1500,
    { armor: 220, weight: 0, power: 30, load: 470, speed: 11.2, accel: 30, turn: 10, dash: { type: 'boost', speed: 29, time: 0.26, cost: 22, cd: 0.7 } }),
  P('legs_tripod', 'legs', ['Stilt Walk', 'Three long legs. Steps right over the mess.'],
    ['TRIPOD Stilts', 'Tall three-leg strider. Good payload; the dash is a jump that clears fire.'], 2300,
    { armor: 290, weight: 0, power: 25, load: 720, speed: 8.4, accel: 40, turn: 8, dash: { type: 'jump', speed: 19, time: 0.6, cost: 30, cd: 1.4 } }),

  P('legs_trot', 'legs', ['Capybara Trot', 'Four steady feet. Nothing knocks it over.'],
    ['PACK Quadruped', 'Mammal-gait walker. Heavy armour and a big payload at a calm pace.'], 1500,
    { armor: 420, weight: 0, power: 20, load: 840, speed: 8.0, accel: 46, turn: 8.5, dash: { type: 'boost', speed: 24, time: 0.22, cost: 24, cd: 0.8 } }),
  P('legs_slither', 'legs', ['Basilisk Slither', 'No feet at all. Glides and coils.'],
    ['SERPENT Coil', 'Serpentine drive. Fast, turns instantly, modest payload.'], 2100,
    { armor: 250, weight: 0, power: 35, load: 540, speed: 10.4, accel: 36, turn: 13, dash: { type: 'boost', speed: 28, time: 0.24, cost: 20, cd: 0.6 } }),

  // ---------------- WEAPONS ----------------
  // Weapon mechanics are data on the entry: riders travel with the shot (combat.js _status), trigger and hand mechanics are
  // read by game/weaponmech.js, statuses are game/status.js. weaponDps below turns the same fields into the card's number.
  P('w_auto', 'weapon', ['Pepper Grinder', 'A steady crack of seasoning. Every fifth twist is a big one.'],
    ['AC-20 Autocannon', 'Reliable 20mm automatic. Low heat. TRACER: every fifth round is a heavy one, 2.5 times the damage.'], 0,
    { weight: 70, power: 30, wk: 'bullet', dmg: 12.75, rate: 7, heat: 1.7, spread: 0.05, speed: 48, range: 30, color: 0xffd36b, snd: 'auto', tracer: { n: 5, mul: 2.5 } }),
  P('w_flak', 'weapon', ['Popcorn Popper', 'Pops loudly in every direction! Best served up close — shoves pushy crowds back at arm\'s reach and works twice as well on floaters overhead.'],
    ['SG-8 Flak Gun', 'Eight-pellet scattergun. Shoves hostiles back inside 5.5 m and shreds packs. ANTI-AIR: double damage to drones, gunships and anything else flying.'], 700,
    { weight: 85, power: 30, wk: 'bullet', pellets: 8, dmg: 14, rate: 1.42, heat: 10.5, spread: 0.3, speed: 42, range: 15, color: 0xffb04a, snd: 'flak', kick: 1.6, rider: { air: 2, closeShove: 5.5 } }),
  P('w_flame', 'weapon', ['Hot Sauce', 'A generous, continuous drizzle that keeps sizzling where it lands — and anyone sent home while sizzling pops in a spicy splash onto the neighbours!'],
    ['INCINERATOR', 'Short-range flame projector. Sets crowds ALIGHT, leaves burning patches, and triggers a 2.2 m cinder pop whenever a burning hostile goes down.'], 1200,
    { weight: 90, power: 50, wk: 'flame', dmg: 9.6, rate: 20, heat: 0.95, spread: 0.2, speed: 19, range: 10.5, color: 0xff7a2a, snd: 'flame', rider: { status: { burn: 10 }, scaldPop: { r: 2.2, dmg: 32, burn: 12 } }, fl: { zone: { type: 'burn', r: 1.7, t: 2.6, dmg: 14 }, every: 12 } }),
  P('w_cannon', 'weapon', ['Rolling Pin', 'One firm thump, right where you point! Rolls out broadside and bursts at your pointer to shove the whole row and rattle pot lids.'],
    ['HE-90 Cannon', 'High-explosive shell, FUSED: bursts at the cursor distance whether it strikes anything or not, cracking plating, shoving packs, and opening shields past cover.'], 1300,
    { weight: 150, power: 40, wk: 'shell', dmg: 124, aoe: 3.5, rate: 0.94, heat: 14.5, spread: 0.015, speed: 32, range: 32, color: 0xffe2a0, snd: 'cannon', kick: 2.4, fuse: true, rider: { heavy: true, ram: { shove: 7, open: 2.2 } } }),
  P('w_blade', 'weapon', ['Butter Knife', 'Wide, sweeping slices across everyone in front of you — and one, two, three, every third sweep reaches even wider, shoves the crowd back, and pops sizzling crusts! Swing at nothing and it takes a moment to bring back.'],
    ['THERMAL Blade', 'WIDE SLASH: broad 6.8 m sweeping arc that cleaves crowds and sets targets ALIGHT. THREE-COUNT: every third swing expands wider and farther for 1.5x damage, shoves, and flares burning hostiles. Whiffs recover slowly.'], 1400,
    { weight: 60, power: 70, wk: 'blade', dmg: 130, rate: 1.4, heat: 6, spread: 0, speed: 0, range: 6.8, aoe: 3.2, arc: 1.35, wc: 'area', color: 0xff9a3c, snd: 'blade', whiff: 1.6, combo: { n: 3, win: 1.35, mul: 1.5, arc: 1.32, range: 1.25, shove: 10 }, status: { burn: 16 } }),
  P('w_chain', 'weapon', ['Egg Beater', 'Takes a moment to get going. Then it really gets going, and nobody it touches gets anywhere fast.'],
    ['VULCAN Rotary', 'Six-barrel rotary. Spins up to a wall of fire; at full spin every hit PINS its target down (slowed).'], 1500,
    { weight: 140, power: 55, wk: 'bullet', dmg: 11.8, rate: 19, heat: 1.25, spread: 0.1, speed: 50, range: 26, color: 0xfff09a, snd: 'chain', spin: 0.8, kick: 0.5, pin: 0.5 }),
  P('w_laser', 'weapon', ['Soda Jet', 'A bright fizzy stream. Keep it on one plate and it gets fizzier and fizzier. Do not shake.'],
    ['LANCET Beam Laser', 'Continuous beam, heavy heat. FOCUS: held on one target it climbs to +60% over two seconds and then sets it ALIGHT; changing target starts again.'], 1600,
    { weight: 80, power: 110, wk: 'laser', dmg: 118, rate: 0, heat: 20, spread: 0, speed: 0, range: 23, color: 0x5ff5ff, snd: 'laser', ramp: { per: 0.3, max: 0.6, burn: 14 } }),
  P('w_micro', 'weapon', ['Sprinkle Pod', 'Tiny, colourful, and they find their own way, straight to whoever has been picked out.'],
    ['HORNET Micro-missiles', 'Four-round homing burst. MARK-SEEKERS: they go for a MARKED hostile wherever you are pointing, and hit it half as hard again.'], 1800,
    { weight: 100, power: 60, wk: 'missile', burst: 4, dmg: 38, aoe: 1.6, rate: 0.94, heat: 12, spread: 0.5, speed: 22, range: 34, color: 0xff8ad0, snd: 'missile', seekMark: { r: 34, turn: 1.8 }, rider: { markMul: 1.5 } }),
  P('w_plasma', 'weapon', ['Hot Honey', 'Slow, golden, and sticks to everything! Splashes wide and leaves a brief sticky puddle where it lands so everyone dawdles.'],
    ['PLASMA Caster', 'Heavy plasma orb with wide 2.8 m splash: coats every hostile STICKY (primed for FLARE-UP or CONDUCT) and leaves a brief 1.8 m adhesive patch on impact.'], 2000,
    { weight: 110, power: 120, wk: 'plasma', dmg: 92, aoe: 2.8, rate: 1.55, heat: 10.5, spread: 0.03, speed: 24, range: 27, color: 0x8dff6a, snd: 'plasma', kick: 1.2, rider: { status: { sticky: 4 }, zone: { type: 'slow', r: 1.8, t: 2.4 } } }),
  P('w_rail', 'weapon', ['Espresso Jolt', 'Small cup. Goes straight through you. Let it brew a little longer for a double.'],
    ['RAILGUN R-9', 'Charged hypervelocity slug. Pierces every target on the line. Let go when it beeps for a quick shot, or HOLD up to 1.5 s for an overcharged one: twice the damage, most of twice the heat.'], 2600,
    { weight: 130, power: 140, wk: 'rail', dmg: 265, rate: 0.66, heat: 24, spread: 0, speed: 0, range: 46, color: 0xb9a2ff, snd: 'rail', charge: 0.55, kick: 3, over: { t: 1.5, mul: 2, heat: 1.7 } }),

  P('w_needle', 'weapon', ['Toothpick Flicker', 'Hundreds of tiny pokes. Stop flicking for a moment and every toothpick pops at once.'],
    ['NEEDLER SMG', 'Very fast, very cool-running, short ranged. Needles stay in the target (up to 24); let go of the trigger and they all go off at once as one heavy hit.'], 600,
    { weight: 50, power: 25, wk: 'bullet', dmg: 6.0, rate: 24, heat: 0.72, spread: 0.12, speed: 44, range: 20, color: 0xfff2b0, snd: 'chain', kick: 0.3, rider: { pins: { max: 24, k: 0.5, keep: 2, release: 0.3 } } }),
  P('w_burst', 'weapon', ['Salt Shaker', 'Three firm shakes at a time. All three on one plate and it is next in line: everyone serves it first.'],
    ['BR-3 Burst Rifle', 'Accurate three-round burst with long reach. Land all three on one target and it is MARKED for 4 s: it takes 30% more from everything and your wingmate turns on it.'], 900,
    { weight: 80, power: 35, wk: 'bullet', burst: 3, dmg: 23, rate: 2.05, heat: 6.5, spread: 0.022, speed: 58, range: 36, color: 0xffffff, snd: 'auto', kick: 0.8, rider: { fullMark: 3 } }),
  // Lobbed weapons (wk 'lob', flown by combat.js): `lob.over` is the height the shell clears on its way (combat.js LOB: 2.6 low
  // cover only, 3.7 walls and stalls too, 8 all but towers); h / hk shape the drawn arc, tk scales the flight time. Every card says what it clears.
  P('w_grenade', 'weapon', ['Dumpling Tosser', 'Three brisk dumplings at a time, tossed in a ring over counters and walls! Tap to scatter across a crowd, or hold it down so every volley after the first lands on one spot.'],
    ['GL-40 Launcher', 'Brisk three-round grenade volley that arcs over low cover and walls. TAP to bracket a group in a ring; HOLD and every volley after the first converges on one spot.'], 1100,
    { weight: 105, power: 35, wk: 'lob', dmg: 38, aoe: 2.5, rate: 1.35, heat: 11.5, spread: 0.24, speed: 0, range: 22, color: 0xffd9a0, snd: 'mortar', kick: 1.3, dpsK: 2.5, lob: { n: 3, ring: 2.2, h: 3.0, hk: 0.09, tk: 0.72 }, focus: true }),
  P('w_tesla', 'weapon', ['Wasabi Arc', 'Clears the sinuses of anything nearby, and the one next to it, and the one next to that. Leaves them all tingling.'],
    ['ARC Projector', 'Short-range arc beam at brutal heat. FORKS: jumps on to two more hostiles nearby for 40% each, and leaves every one of them SHOCKED.'], 1900,
    { weight: 95, power: 125, wk: 'laser', dmg: 178, rate: 0, heat: 21, spread: 0, speed: 0, range: 13, color: 0x9dff5a, snd: 'laser', fork: { n: 2, r: 5, k: 0.4 }, status: { shock: 2 } }),
  P('w_lance', 'weapon', ['Skewer', 'Pull it back to mark a long lane across the floor, then let go to rush straight down the whole strip — bowling pot lids, trays, and everyone in the way clean aside! Miss the lot, and it takes a while to steady again.'],
    ['PILE Bunker', 'CHARGE RUSH: hold 0.35–0.85 s to mark a 3.4 m rush lane (9.5–14.5 m), then charge down the corridor at 55% damage reduction (+28% impact at full hold), impaling, shoving, and breaching shield walls. Whiffs recover slowly.'], 2200,
    { weight: 120, power: 60, wk: 'blade', dmg: 300, rate: 0.9, heat: 10, spread: 0, speed: 0, range: 4.4, aoe: 2.8, color: 0xffd27a, snd: 'blade', charge: 0.35, hold: 0.85, ap: true, breach: 3.0, shove: 16, arc: 0.65, style: 'thrust', wc: 'heavy', whiff: 1.8, rush: { len: 9.5, maxLen: 14.5, wid: 3.4, spd: 32 } }),

  P('w_grater', 'weapon', ['Cheese Wheel', 'A whole wheel, bowled hard! Rolls right over little nibblers without stopping so it reaches the big trays behind them and bowls them clean out of line.'],
    ['BREACHER Ram', 'WALL-BREAKER: heavy rolling ram shell that crushes straight through light swarmers without stopping, then shoves and breaches plated/shield frames for 3 s.'], 1000,
    { weight: 110, power: 30, wk: 'shell', dmg: 122, aoe: 2.5, rate: 0.94, heat: 13.5, spread: 0.03, speed: 30, range: 19, color: 0xffd060, snd: 'cannon', kick: 2.6, rider: { crushSwarm: true, heavy: true, ram: { shove: 10, open: 3 } } }),
  P('w_pop', 'weapon', ['Soda Pop', 'A quick fizz, straight through! Leaves everyone on the line tingling, and fizzing through two or more at once cools down your spice.'],
    ['LANCE Marksman', 'Light quick-charge piercing rail. Leaves every target SHOCKED for 3 s, and lining up two or more targets in one shot vents 35% of the shot\'s heat.'], 1700,
    { weight: 85, power: 90, wk: 'rail', dmg: 136, rate: 1.28, heat: 12, spread: 0, speed: 0, range: 38, color: 0x7ae8ff, snd: 'rail', charge: 0.22, kick: 1.4, lineCool: 0.35, rider: { status: { shock: 3 } } }),
  P('w_chili', 'weapon', ['Chili Breath', 'Longer, greener, meaner. Keep breathing for a moment, then stop, and out comes one big hot hiccup heavy enough to rattle pot lids!'],
    ['DRAGON Thrower', 'Pressurised flame lance with 15.5 m reach. PRESSURE: after 1.2 s of steady fire, letting go vents an armor-cracking fireball to the cursor (125, sets ALIGHT).'], 2000,
    { weight: 115, power: 70, wk: 'flame', dmg: 11.8, rate: 20, heat: 1.12, spread: 0.07, speed: 26, range: 15.5, color: 0xb0ff4a, snd: 'flame', fl: { r: 0.3 }, vent: { t: 1.2, dmg: 125, aoe: 2.8, burn: 20 } }),
  P('w_rocket', 'weapon', ['Corn Dog', 'On a stick — do not drop it! Rockets out fast, shoves crowds aside, and lands extra hard on whoever it actually hits.'],
    ['RPG Launcher', 'Single heavy booster rocket with a 3.4 m armor-cracking blast and shove. SHAPED CHARGE: a direct hit lands 60% extra on what it strikes.'], 2300,
    { weight: 125, power: 50, wk: 'missile', dmg: 102, aoe: 3.4, rate: 0.82, heat: 14, spread: 0.02, speed: 22, range: 36, color: 0xffa060, snd: 'missile', kick: 1.8, rider: { direct: 1.6, heavy: true, shove: 7 } }),

  P('w_pea', 'weapon', ['Pea Shooter', 'Eight crisp peas to a pod, zipping clean through one plate to the next — and the further away they are, the harder they count! Squeeze again just as the new pod clicks in and the next pod comes out extra firm.'],
    ['DMR-7 Marksman', 'Heavy armor-cracking rifle, eight-round magazine, pierces one target. LONG RANGE: up to +60% beyond 22 m. PERFECT RELOAD: pull inside the bright window to finish at once, the next magazine 35% harder.'], 800,
    { weight: 75, power: 30, wk: 'bullet', dmg: 60, rate: 2.55, heat: 4.2, spread: 0.008, speed: 74, range: 42, color: 0xb8ff7a, snd: 'auto', kick: 1.1, rider: { far: 1.6, pierceLeft: 1 }, mag: { n: 8, reload: 1.38, win: [0.38, 0.62], bonus: 1.35, fumble: 0.45 } }),
  P('w_whisk', 'weapon', ['Whisk', 'Whip it in a wide ring all around you! Crowds of little nibblers do not stand a chance, and whisking incoming servings out of the air cools your spice and whips you faster!'],
    ['BUZZ Saw', 'WHIRLWIND: broad 5.2 m 360° area sweeps carve surrounding packs and bat incoming shots aside; each deflected shot vents 1.8 heat and surges saw damage by 25% for 1.6 s.'], 1200,
    { weight: 70, power: 55, wk: 'blade', dmg: 44, rate: 3.8, heat: 2.4, spread: 0, speed: 0, range: 5.2, aoe: 5.2, color: 0xffd84a, snd: 'blade', arc: 3.15, deflect: true, wc: 'area' }),
  P('w_hive', 'weapon', ['Confetti Cannon', 'Eight party poppers at once, high up and over everything short of a tower! Each one tracks down somebody different near your pointer.'],
    ['FLECHETTE Hive', 'Eight smart-tracking top-attack darts that clear walls and structures (only a roof or tower stops them) and steer onto separate hostiles near the cursor.'], 1900,
    { weight: 115, power: 65, wk: 'lob', dmg: 22, aoe: 1.5, rate: 0.96, heat: 12, spread: 0.4, speed: 0, range: 30, color: 0xffc0e0, snd: 'missile', dpsK: 7.2, lob: { n: 8, ring: 2.6, seek: 7.5, seekSpd: 18, h: 5.2, hk: 0.11, tk: 0.78, over: 8, size: 0.34 } }),
  P('w_egg', 'weapon', ['Egg Launcher', 'Heaved over counters and walls, lands with a thump, then bowls on twice more — knocking pot lids and trays clean out of line!'],
    ['SKIP Mortar', 'Heavy bowling shell lobbed over low cover and walls: cracks plating and skips on twice along its line, shoving hostiles and breaching shield walls on every bounce.'], 2100,
    { weight: 160, power: 45, wk: 'lob', dmg: 134, aoe: 4.1, rate: 0.74, heat: 15.5, spread: 0.24, speed: 0, range: 28, color: 0xfff2c8, snd: 'cannon', kick: 2.4, dpsK: 1.5, lob: { skip: 2, tk: 0.86, shove: 9, breach: 2.2, heavy: true } }),
  P('w_honey', 'weapon', ['Honey Dipper', 'A long, golden drizzle from across the plaza! Whoever it lingers on goes sticky and drips a slowing puddle right under their feet.'],
    ['FUSION Lance', 'Long-range 33 m beam that coats targets STICKY (primed for FLARE-UP or CONDUCT) and drips a 2.2 m slowing pool beneath them every 1.2 s of contact.'], 2400,
    { weight: 100, power: 115, wk: 'laser', dmg: 138, rate: 0, heat: 15.5, spread: 0, speed: 0, range: 33, color: 0xffc84a, snd: 'laser', dripZone: true, status: { sticky: 2 } }),

  // ---------------- BACK UNITS ----------------
  P('b_none', 'back', ['Empty Hook', 'Nothing packed.'], ['Empty Hardpoint', 'No back unit fitted.'], 0,
    { weight: 0, power: 0, bk: 'none' }),
  P('b_missile', 'back', ['Baguette Battery', 'Eight piping-hot crusty baguettes fresh from the oven — cracks thick pot lids wide open and homes in sharper on anyone already pointed out!'],
    ['HYDRA Missile Rack', 'Eight-missile armor-cracking salvo (68 each): cracks plating, drains shield guards, and locks harder onto MARKED or elite hostiles.'], 1350,
    { weight: 120, power: 60, bk: 'missile', dmg: 68, aoe: 2.1, count: 8, cd: 7 }),
  P('b_mortar', 'back', ['Meatball Lobber', 'Three hefty saucy meatballs ladled high over stalls in a neat triangle — bowls pot lids aside and leaves a sticky splash!'],
    ['ARC Mortar', 'Lobs a tight three-shell triangle over cover onto the cursor: cracks plating, shoves, breaches shield walls for 2.5 s, and coats targets STICKY.'], 1450,
    { weight: 130, power: 40, bk: 'mortar', dmg: 185, aoe: 4.2, count: 3, cd: 6.5 }),
  P('b_repair', 'back', ['Soup of the Day', 'Mends 15% health on the first spoonful and 25% more over four warm seconds while toughening your crust. Two bowls per outing.'],
    ['NANITE Repair Kit', 'Restores 15% hull instantly plus 25% over 4 s with +15% damage resistance while active. Two charges.'], 1500,
    { weight: 70, power: 50, bk: 'repair', heal: 0.40, amount: 0.15, charges: 2, cd: 10 }),
  P('b_armor', 'back', ['Second Helping', 'Thick extra slices strapped on (+380 health, and a 240-point emergency wrap at a third health). Tap to brace a fresh 180-point crust wrap for 4 seconds!'],
    ['APPLIQUE Plating', 'Passive +380 hull and a 240-point emergency barrier at 35% hull (stacks with two). Use: raise a 180-point brace barrier for 4 s.'], 1350,
    { weight: 150, power: 10, bk: 'armor', armor: 380, amount: 180, dur: 4, cd: 16 }),
  P('b_pulse', 'back', ['Dinner Gong', 'One great resonant clang! Clears stray servings out of the air, knocks pot lids aside, pauses eager hands for 2 seconds, and leaves the room tingling.'],
    ['EMP Pulse', '10.5 m heavy shockwave: erases incoming projectiles, strips front plates for 3.5 s, jams hostile fire for 2 s, and inflicts SHOCK.'], 1600,
    { weight: 85, power: 80, bk: 'pulse', dmg: 220, aoe: 10.5, cd: 9 }),
  P('b_swarm', 'back', ['Sprinkle Shower', 'Eighteen rainbow sprinkles fanning out to share the love across the whole crowd — sweeps little nibblers aside and leaves everyone fizzy and tingling!'],
    ['LOCUST Swarm Rack', 'Eighteen corkscrewing micro-missiles that fan across separate targets, deal 2x crush damage to swarmers, and stack SHOCK to trigger chain arcs.'], 1750,
    { weight: 135, power: 70, bk: 'swarm', dmg: 30, aoe: 1.6, count: 18, cd: 8.5 }),
  P('b_cool', 'back', ['Ice Bucket', 'Chills spice 45% faster with extra room (plus an automatic tip-over at three-quarters spice). Tap anytime to dump your spice and brain-freeze everyone close!'],
    ['CRYO Heatsink', 'Passive +45% cooling, +30 heat capacity, and auto-vent at 75% heat. Use: purge all heat and unleash a 5.5 m heavy CHILL flash-freeze.'], 1250,
    { weight: 75, power: 55, bk: 'cool', aoe: 5.5, cd: 12 }),
  P('b_medic', 'back', ['Tea Service', 'Four brisk cups: each mends 20% health over three seconds, tops up 25 pep, and puts a 15% spring in your step!'],
    ['FIELD Fabricator', 'Four charges, short cooldown: restores 20% hull over 3 s, grants +25 energy, and boosts movement speed by 15% while active.'], 1800,
    { weight: 85, power: 60, bk: 'medic', heal: 0.2, dur: 3, charges: 4, cd: 5.5 }),
  P('b_arty', 'back', ['Wedding Cake', 'Drops a towering three-tier masterpiece onto your pointer — flattens the whole plaza, bowls everyone off their feet, and leaves sizzling candles behind!'],
    ['SIEGE Howitzer', 'Fires one colossal 780-damage siege shell onto the cursor: shatters plating, stuns 1.2 s in a 7.2 m crater, and leaves a 4 s burning aftermath.'], 2550,
    { weight: 190, power: 50, bk: 'arty', dmg: 780, aoe: 7.2, count: 1, cd: 9.5 }),
  P('b_mines', 'back', ['Bread Crumbs', 'Two handfuls ready: scatters three eager crumbs behind you that hop right onto nearby followers and leave them stuck in jam!'],
    ['MINE Layer', 'Two charges: deploys three magnetic hopping proximity mines (195 heavy blast) that lunge onto nearby hostiles and inflict STICKY snare.'], 1150,
    { weight: 80, power: 30, bk: 'mines', dmg: 195, aoe: 3.8, count: 3, charges: 2, cd: 6.5 }),
  P('b_ventburst', 'back', ['Pressure Valve', 'Works even during a boil-over! Lets all your spice out in one huge sizzling whoosh — the spicier you are, the bigger the pop — then keeps you cool for a moment.'],
    ['VENT Burst', 'Usable even while overheated: purges all heat in an 8 m blast (140 + 4.5x heat), sets hostiles ALIGHT, and prevents weapon heat for 2.5 s.'], 1500,
    { weight: 80, power: 40, bk: 'ventburst', dmg: 140, aoe: 8, cd: 6 }),
  P('b_over', 'back', ['Double Espresso', 'Instant refill, boundless pep, half the spice, and 35% quicker hands for 5.5 glorious seconds!'],
    ['OVERCHARGER', 'Instantly reloads weapons and grants 5.5 s of unlimited energy, +35% fire rate, and -50% weapon heat generation.'], 2050,
    { weight: 85, power: 30, bk: 'over', dur: 5.5, cd: 18 }),
  P('b_boost', 'back', ['Espresso Machine', 'Always perks up your step, dash recovery, and pep refill (stacks with two!). Tap for a free high-speed steam-jet zip that sears behind you!'],
    ['AFTERBURNER Pack', 'Passive +10% speed, -35% dash recovery, +25% regen (stacks), and post-dash fire rush. Use: launch a free super-dash leaving a scorching wake.'], 1650,
    { weight: 80, power: 40, bk: 'boost', dmg: 130, aoe: 3.4, cd: 9 }),
  P('b_shield', 'back', ['Cloche', 'Hold to raise a polished silver dome! Raising it right as a serving arrives rings out a crisp parry shockwave for free and tops up 12 pep.'],
    ['AEGIS Projector', 'Hold to raise a capacitor barrier. PERFECT PARRY: blocking a hit within 0.32 s of raising costs zero energy, restores 12 energy, and blasts attackers for 180.'], 1900,
    { weight: 90, power: 130, bk: 'shield', dmg: 180, aoe: 5.5 }),
  P('head_owl', 'head', ['Pancake Owl', 'Wide eyes, short stack. Misses nothing.'],
    ['STRIX Array', 'Wide-aperture optics. Excellent radar, lock and crit; light plating.'], 1900,
    { armor: 110, weight: 45, power: 40, radar: 70, crit: 0.14, spread: 0.9, lock: 1.3 }),
  P('head_ram', 'head', ['Pretzel Ram', 'Twisted, salted, and very hard-headed.'],
    ['RAM Helm', 'Heavy horned casque. Lots of armour, modest sensors.'], 1500,
    { armor: 230, weight: 80, power: 24, radar: 30, crit: 0.07, spread: 1.05, lock: 0.9 }),
  P('core_pie', 'core', ['Pot Pie Armadillo', 'Golden crust, piping hot inside.'],
    ['BULWARK Dome', 'Domed pressure hull. Very heavy armour and a deep heat sink; slow recharge.'], 2400,
    { armor: 520, weight: 240, powerOut: 380, energy: 90, regen: 24, cooling: 15, heatCap: 120 }),
  P('core_bento', 'core', ['Bento Crab', 'Everything in its own little compartment.'],
    ['MODULE Rack', 'Compartmented hull with a strong generator and efficient cooling.'], 2500,
    { armor: 340, weight: 170, powerOut: 470, energy: 120, regen: 34, cooling: 20, heatCap: 110 }),
  P('arms_pretzel', 'arms', ['Pretzel Knots', 'Tied up tight. Quick on the twist.'],
    ['COIL Arms', 'Wound actuators. Faster cycling and a steadier hand.'], 1800,
    { armor: 190, weight: 100, power: 70, rof: 1.18, spread: 0.8, melee: 1.1 }),
  P('w_gravy', 'weapon', ['Gravy Boat', 'Splashes briskly over counters and walls, leaving a wide pool where everyone wades and shivers — three quick splashes freeze them solid!'],
    ['CRYO Sprayer', 'Brisk cryo canister lobbed over low cover and walls: bursts in 3 m, inflicts CHILL toward a freeze, and leaves a 4 m slowing pool for 5 s.'], 1700,
    { weight: 95, power: 90, wk: 'lob', dmg: 72, aoe: 3.0, rate: 1.48, heat: 9.5, spread: 0.22, speed: 0, range: 24, color: 0xb07a3a, snd: 'plasma', kick: 0.9, rider: { slow: 2.5, status: { chill: 0.28 }, zone: { type: 'slow', r: 4.0, t: 5 } }, lob: { h: 3.4, hk: 0.1, tk: 0.72 } }),
  P('w_boomer', 'weapon', ['Croissant', 'Toss it out wide and watch it curve right back to your hand — butterier on the return, and catching it cools your spice and gets the next toss ready sooner!'],
    ['ARC Glaive', 'Returning crescent blade: pierces outward, curves home to your live position at +30% damage, and catching it cuts cooldown by 35% while venting 2 heat.'], 2100,
    { weight: 85, power: 70, wk: 'bullet', dmg: 76, rate: 1.32, heat: 6.5, spread: 0.02, speed: 27, range: 20, color: 0xffd27a, snd: 'blade', kick: 0.8, rider: { ret: true, liveReturn: true, pierce: true, r: 0.85, k: 2 } }),
  P('w_skewer', 'weapon', ['Kebab Skewer', 'One stick on a string: whoever it sticks gets reeled over to your side of the counter, and out of their tidy row. Best slid in from the side or from behind.'],
    ['HARPOON Driver', 'PULL: a harpoon that strikes the first frame on its line, staggers it and reels it in toward you, knocked out of its line (front plate off 2.5 s, linked wall broken). WEAK POINTS: +80% from the side or rear.'], 2300,
    { weight: 105, power: 95, wk: 'rail', single: true, dmg: 126, rate: 1.18, heat: 11, spread: 0, speed: 0, range: 30, color: 0xe8c890, snd: 'rail', kick: 1.4, pull: { dist: 8, t: 0.45, open: 2.5 }, rider: { stun: 0.5, flank: 1.8 } }),
  P('w_fizz', 'weapon', ['Soda Fizz', 'Shake well. Point away from face. A fizzy spray that hops on to the next one along and leaves them both tingling.'],
    ['SHOCK Carbine', 'Rapid crackling charges that jump to a second target, briefly slow both and leave them SHOCKED for 3 s (hits on them arc to a neighbour). On a STICKY target, the shock CONDUCTS.'], 1900,
    { weight: 75, power: 85, wk: 'bullet', dmg: 13.5, rate: 11, heat: 1.35, spread: 0.07, speed: 46, range: 26, color: 0x7ae8ff, snd: 'chain', kick: 0.3, rider: { chain: 1, slow: 0.6, status: { shock: 3 } } }), // a rapid stream of small fizz rounds; its look is its own (combat.js FOOD / WAR / TRAILS, weaponfx.js)
  P('w_fondue', 'weapon', ['Fondue Pot', 'A generous cauldron of bubbling cheese ladled over counters and walls! Leaves everyone sizzling on arrival and turns the whole floor into delicious lava.'],
    ['NAPALM Lobber', 'Heavy incendiary pot lobbed over low cover and walls: 3.6 m splash immediately sets hostiles ALIGHT and blankets a 3.8 m burning pool for 5 s.'], 2400,
    { weight: 125, power: 100, wk: 'lob', dmg: 112, aoe: 3.6, rate: 0.85, heat: 14, spread: 0.24, speed: 0, range: 26, color: 0xffb41e, snd: 'mortar', kick: 1.6, dpsK: 1.45, rider: { status: { burn: 18 }, zone: { type: 'burn', r: 3.8, t: 5, dmg: 34 } }, lob: { tk: 0.88, h: 4.0, hk: 0.11 } }),
  P('b_sentry', 'back', ['Lunch Box', 'Sets down ahead with a clearing thump and unpacks a brisk little helper that serves fast for fourteen seconds!'],
    ['SENTRY Pod', 'Deploys an armored twin-barrel turret ahead (90-damage landing shove; 34 damage at 5.5/s for 14 s, scaling with damage and rally bonuses).'], 2000,
    { weight: 90, power: 70, bk: 'sentry', dmg: 34, rate: 5.5, dur: 14, cd: 15 }),
  P('b_field', 'back', ['Tea Cosy', 'Tosses a snuggly dome onto your pointer: slows hasty footsteps and incoming servings inside to a crawl while chilling everyone toward brain freeze!'],
    ['STASIS Field', 'Projects a 7.5 m cryo-stasis dome at the cursor for 6.5 s: slows hostiles and hostile projectiles inside by 55% while stacking CHILL.'], 1550,
    { weight: 70, power: 85, bk: 'field', aoe: 7.5, dur: 6.5, range: 16, cd: 13 }),
  P('b_ring', 'back', ['Birthday Candles', 'Puffs a warm 160-oomph wish-wave to push crowds back, then lights eight roaring candles around you (+15% oomph while you stand in the glow!).'],
    ['FIRE Ring', 'Emits a 160-damage heatwave shove that sets nearby hostiles ALIGHT, then plants eight 55/s burn zones for 6 s (+15% weapon damage inside the ring).'], 1850,
    { weight: 85, power: 75, bk: 'ring', dmg: 160, aoe: 2.8, count: 8, dur: 6, cd: 11.5 }),
  P('legs_ostrich', 'legs', ['Drumstick Sprinters', 'Long legs, backwards knees, gone before the bill arrives.'],
    ['SPRINT Talons', 'Reverse-joint runner. The fastest walker; light load and thin armour.'], 2600,
    { armor: 200, weight: 0, power: 0, load: 440, speed: 10.8, accel: 54, turn: 9, dash: { type: 'boost', speed: 31, time: 0.2, cost: 26, cd: 0.8 } }),
  P('head_frog', 'head', ['Matcha Frog', 'Wide mouth, wider eyes, very calm.'],
    ['LEAP Optics', 'Twin raised sensor domes. Great radar and tight spread.'], 1700,
    { armor: 130, weight: 50, power: 34, radar: 62, crit: 0.1, spread: 0.84, lock: 1.15 }),
  P('head_rhino', 'head', ['Donut Rhino', 'One horn, glazed. Charges first, asks never.'],
    ['HORN Ram', 'Massive armoured prow. The heaviest head plating; poor sensors.'], 2100,
    { armor: 290, weight: 105, power: 26, radar: 26, crit: 0.06, spread: 1.08, lock: 0.85 }),
  P('core_waffle', 'core', ['Waffle Hedgehog', 'Crisp grid in front, prickly at the back.'],
    ['SPINE Reactor', 'Finned reactor block. Outstanding cooling and heat capacity; average armour.'], 2600,
    { armor: 360, weight: 180, powerOut: 440, energy: 105, regen: 30, cooling: 27, heatCap: 135 }),
  P('arms_mitt', 'arms', ['Quilted Mitts', 'Quilted. Holds hot things steady.'],
    ['CLAMP Arms', 'Padded clamps. Very steady aim and a heavy melee swing; slower cycling.'], 1700,
    { armor: 230, weight: 115, power: 60, rof: 0.94, spread: 0.6, melee: 1.5 }),
  P('w_gumball', 'weapon', ['Gumball Machine', 'Ricochets off walls and stalls up to three times, angling neatly toward nearby guests and hitting harder with every bounce!'],
    ['RICOCHET Gun', 'Heavy slugs that crack plating and rebound off cover up to three times, angling toward nearby hostiles and gaining +18% damage per bounce.'], 1800,
    { weight: 90, power: 60, wk: 'bullet', dmg: 62, rate: 2.55, heat: 4, spread: 0.035, speed: 32, range: 34, color: 0xff7ab0, snd: 'auto', kick: 0.7, rider: { bounce: 3, smartBounce: 0.48, bounceMul: 0.18, r: 0.38, k: 2 } }),
  P('w_vortex', 'weapon', ['Whirlpool Whisk', 'Arcs high over counters, walls and stalls, yanks everyone out of hiding on arrival, and swirls them into one big pile in the middle!'],
    ['SINGULARITY Caster', 'High-arc gravity orb (clears walls and stalls): implodes on impact to yank nearby hostiles out of cover, then holds them in a 5.8 m vortex well for 3.6 s.'], 2800,
    { weight: 120, power: 130, wk: 'lob', dmg: 118, aoe: 3.2, rate: 0.82, heat: 15, spread: 0.18, speed: 0, range: 25, color: 0xc48aff, snd: 'plasma', kick: 1.3, dpsK: 1.35, rider: { zone: { type: 'pull', r: 5.8, t: 3.6, dmg: 36 } }, lob: { h: 4.2, hk: 0.11, tk: 0.84, over: 5.2, pullImp: 9.5 } }),
  P('w_popcandy', 'weapon', ['Popping Candy', 'Arcs over counters and walls and scatters six fizzy pops onto everyone nearby — or squeeze again while it is in the air to pop it right overhead!'],
    ['CLUSTER Shell', 'AIRBURST CLUSTER: arcs over low cover and walls and scatters six seeking bomblets. Pull the trigger again mid-flight to detonate early overhead (+15% damage) over moving packs or flyers.'], 2200,
    { weight: 105, power: 85, wk: 'lob', dmg: 66, aoe: 2.4, rate: 1.22, heat: 11, spread: 0.24, speed: 0, range: 26, color: 0xff9ad0, snd: 'mortar', kick: 1.2, dpsK: 1.55, lob: { cluster: 6, detonate: true, tk: 0.76, h: 3.8, hk: 0.1 } }),
  P('w_straw', 'weapon', ['Bendy Straw', 'Slurp! Sips a little health back from whoever it touches, and once you are full it spins the extra into a sweet protective glaze.'],
    ['SIPHON Beam', 'Cool-running siphon beam that returns 20% of damage dealt as hull repair — and converts excess siphon at full hull into up to an 85-point barrier.'], 2700,
    { weight: 95, power: 125, wk: 'laser', dmg: 134, rate: 0, heat: 7, spread: 0, speed: 0, range: 20, color: 0xff6a8a, snd: 'laser', leech: 0.2 }),
  P('b_blink', 'back', ['Trapdoor', 'Pop down here and pop up at your pointer with a hefty thump at both ends — scooping nearby coins into your pocket as you arrive!'],
    ['BLINK Drive', '18 m phase teleport to the cursor with 160-damage armor-cracking blasts at departure and arrival, 0.4 s phase immunity, and scrap vacuum.'], 2400,
    { weight: 75, power: 110, bk: 'blink', dmg: 160, aoe: 4.4, range: 18, cd: 5.5 }),
  P('b_picnic', 'back', ['Picnic Blanket', 'Spreads a wide gingham cloth that mends 55 health a second for 7 seconds while cooling your spice 25% faster and perking up your serving speed!'],
    ['REPAIR Beacon', 'Deploys a 6.2 m sanctuary field for 7 s: restores 55 hull/s and grants +25% cooling and +15% fire rate while standing inside.'], 1900,
    { weight: 80, power: 70, bk: 'beacon', heal: 55, aoe: 6.2, dur: 7, cd: 18 }),
  P('b_barrage', 'back', ['Sprinkler', 'Calls down seven booming sky-jets that march right along your pointer, cracking every crust in their path!'],
    ['ORBITAL Strike', 'Calls seven 240-damage siege lances that walk progressively across the cursor vector, cracking plating and saturating retreats.'], 2900,
    { weight: 95, power: 120, bk: 'barrage', dmg: 240, aoe: 3.6, count: 7, cd: 11.5 }),
  P('legs_crab', 'legs', ['Crab Cakes', 'Four legs, sideways manners, never tips over.'],
    ['SCUTTLE Quad', 'Four-legged strafing chassis. Heavy load, instant turns, sharp acceleration.'], 2800,
    { armor: 330, weight: 0, power: 0, load: 610, speed: 8.0, accel: 62, turn: 11, dash: { type: 'boost', speed: 26, time: 0.22, cost: 26, cd: 0.85 } }),
  P('head_rooster', 'head', ['Popcorn Rooster', 'Up early. Loud about it.'],
    ['KLAXON Crest', 'Crested sensor head. High crit and lock speed; light plating.'], 2000,
    { armor: 120, weight: 48, power: 38, radar: 50, crit: 0.16, spread: 0.95, lock: 1.35 }),
  P('head_shark', 'head', ['Sashimi Shark', 'Smiles a lot. Count the teeth.'],
    ['MAKO Prow', 'Streamlined armoured snout. Good armour and crit, narrow radar.'], 2300,
    { armor: 210, weight: 78, power: 32, radar: 34, crit: 0.13, spread: 0.92, lock: 1.05 }),
  P('core_dumpling', 'core', ['Dumpling Panda', 'Pleated on top, steaming inside.'],
    ['STEAM Drum', 'Pressure drum. Huge energy reserve and fast recharge; runs warm.'], 2700,
    { armor: 400, weight: 190, powerOut: 430, energy: 160, regen: 42, cooling: 14, heatCap: 100 }),
  P('arms_cannoli', 'arms', ['Cannoli Cuffs', 'Crisp shell, sweet filling, quick hands.'],
    ['ROTARY Arms', 'Tube-mounted actuators. The fastest cycling arms; a little loose.'], 2200,
    { armor: 160, weight: 90, power: 90, rof: 1.26, spread: 1.1, melee: 1.0 }),
  P('w_wok', 'weapon', ['Wok Burner', 'A wide roaring sear, right up close! The spicier you run, the harder it lands — and past two-thirds spice the whole fan sears on contact.'],
    ['THERMAL Fan', 'Three flame tongues in a wide fan that scale up to 2.5x damage with heat; above 65% heat, REDLINE SEAR ignites every target on contact.'], 2300,
    { weight: 85, power: 80, wk: 'flame', dmg: 5.0, rate: 12, heat: 1.25, spread: 0.06, speed: 17, range: 9.0, color: 0xff7a2a, snd: 'flame', heatScale: 1.5, redline: 0.65, dpsK: 2.2, fl: { n: 3, fan: 0.3, r: 0.52 } }),
  P('w_fortune', 'weapon', ['Fortune Cookies', 'Crisp curved treats that steer themselves! Every sixth crunch cracks open a lucky slip — popping harder, picking out the guest, and cooling a little spice.'],
    ['SEEKER Darts', 'Rapid stream of light homing darts. TELEMETRY TAG: every sixth hit pops for 1.8x damage, MARKS the target, and vents 2.5 heat.'], 2000,
    { weight: 70, power: 75, wk: 'missile', dmg: 20, rate: 6.8, heat: 1.85, spread: 0.12, speed: 30, range: 30, color: 0xffe08a, snd: 'auto', kick: 0.3, rider: { turn: 5, r: 0.3, fortuneTag: { n: 6, mul: 1.8, heat: 2.5 } } }),
  P('w_meatball', 'weapon', ['Meatball Sub', 'Sails sky-high over buildings and walls and comes down with a plaza-shaking thump that bowls pot lids aside! Stand still a moment and each one lands much bigger and harder.'],
    ['ARC Mortar', 'Heavy siege mortar that clears buildings (only a roof or tower stops it), shoves, and breaches shield walls. EMPLACE: stand still 1.1 s for +55% damage and +35% blast radius.'], 2200,
    { weight: 135, power: 85, wk: 'lob', dmg: 178, aoe: 4.2, rate: 0.68, heat: 15, spread: 0.35, speed: 0, range: 32, color: 0xd8442f, snd: 'mortar', kick: 2.0, lob: { h: 6.5, hk: 0.14, tk: 1.22, over: 8, heavy: true, shove: 11, breach: 2.5 }, still: { t: 1.1, dmg: 0.55, aoe: 0.35 } }),
  P('w_snow', 'weapon', ['Snow Cone', 'Brain freeze, at range! Freezes guests solid after a moment, and keeping the chilly stream on an iced guest lands a third harder.'],
    ['CRYO Beam', 'Chilling beam that freezes hostiles solid after ~1 s; BRITTLE RESONANCE deals +35% damage while held on a FROZEN target.'], 2600,
    { weight: 90, power: 115, wk: 'laser', dmg: 112, rate: 0, heat: 14, spread: 0, speed: 0, range: 21, color: 0xbfefff, snd: 'laser', brittle: 0.35, status: { chill: 0.1 } }),
  P('w_tender', 'weapon', ['Meat Mallet', 'Hoist it up to mark a big circle ahead, hold your breath, and bring it down with a thump! Flattens a whole crowd at once, bowls pot lids clean out of line, and leaves everyone dizzy.'],
    ['SIEGE Hammer', 'HOLD & SLAM: wind up 0.28 s (hold up to 0.85 s for +28% impact) to mark and smash a broad 4.2 m shockwave circle ahead: heavy class, shoves, stuns 0.5 s, and breaches shield walls for 3 s.'], 1700,
    { weight: 125, power: 65, wk: 'blade', dmg: 185, rate: 0.95, heat: 8.5, spread: 0, speed: 0, range: 5.2, aoe: 4.2, color: 0xffb04a, snd: 'blade', charge: 0.28, hold: 0.85, shove: 13, breach: 3.0, stun: 0.5, arc: 1.2, style: 'slam', wc: 'heavy', slam: { dist: 3.2, r: 4.2 } }),
  P('w_lash', 'weapon', ['Noodle Whip', 'Sweeps a wide fan of springy udon halfway across the room! Catch a whole row along the outer ribbon and it lands half as hard again, dazes them, and leaves them tingling.'],
    ['PLASMA Flail', 'Broad 9.2 m sweeping arc-cord that cleaves groups and leaves targets SHOCKED. SWEET SPOT: striking in the outer band (5.4–9.2 m) deals 1.55x critical damage and stuns for 0.35 s.'], 1800,
    { weight: 75, power: 80, wk: 'blade', dmg: 70, rate: 2.0, heat: 3.8, spread: 0, speed: 0, range: 9.2, aoe: 2.8, color: 0x7ae8ff, snd: 'blade', arc: 0.75, step: 3.5, wc: 'area', tip: { from: 5.4, mul: 1.55, stun: 0.35 }, status: { shock: 2.5 } }),
  P('w_slicer', 'weapon', ['Mandoline Twin', 'Wide, paper-thin julienne fans at blinding speed! Slip round the side or behind a crowd and every slice lands two-thirds harder — mind your fingers!'],
    ['BACKSTAB Katar', 'Wide-fanning twin blades (5.4 m arc) with a quick lunge and low heat. BACKSTAB: strikes from the side or rear deal 1.65x damage — dash behind plated fronts to carve whole flanks open.'], 1500,
    { weight: 55, power: 60, wk: 'blade', dmg: 50, rate: 3.6, heat: 2.1, spread: 0, speed: 0, range: 5.4, aoe: 2.2, color: 0x8dff6a, snd: 'blade', arc: 1.15, lunge: 9, wc: 'area', flank: 1.65 }),
  P('w_salsa', 'weapon', ['Salsa Cup', 'Whipped fast in a flat, snappy arc over low counters! Pops on arrival, knocks everyone off their feet, and tossing one right out of a dash lands a third harder.'],
    ['CONCUSSION Sling', 'SNAP LOB: fast, flat-arc concussion charge (clears low cover; walls stop it) that lands quickly, cracks plating, shoves packs back, and stuns 0.3 s. +35% damage during or right after a dash.'], 950,
    { weight: 75, power: 40, wk: 'lob', dmg: 68, aoe: 2.7, rate: 1.8, heat: 6.5, spread: 0.16, speed: 0, range: 22, color: 0xff7a4a, snd: 'mortar', kick: 0.9, dashMul: 1.35, rider: { stun: 0.3 }, lob: { h: 1.7, hk: 0.05, tk: 0.52, over: 2.6, shove: 8 } }),
  P('w_dimsum', 'weapon', ['Dim Sum Stack', 'Unpacks four steaming baskets in a brisk walking line right across your pointer — hopping counters and walls and bowling the whole row back!'],
    ['CARPET Mortar', 'WALKING BARRAGE: lobs four sequential shells in an advancing line across the cursor (clears low cover and walls), shoving formations apart and catching retreating squads.'], 1950,
    { weight: 110, power: 75, wk: 'lob', dmg: 60, aoe: 2.6, rate: 1.0, heat: 12, spread: 0.2, speed: 0, range: 27, color: 0xffb86c, snd: 'mortar', kick: 1.4, dpsK: 2.0, lob: { carpet: { n: 4, step: 2.8, dt: 0.08 }, tk: 0.75, h: 3.6, hk: 0.1, shove: 6.5 } }),
  P('w_melon', 'weapon', ['Watermelon Sling', 'Tap for a brisk melon toss over the counter, or haul the sling right back to launch a colossal prize-winning jumbo melon over rooftops that flattens the whole plaza!'],
    ['SIEGE Catapult', 'DRAW & LAUNCH: tap for a brisk medium shell, or HOLD up to 0.72 s to launch a colossal siege payload (1.95x damage, +42% blast radius, clears tall structures) that shoves and breaches shield walls.'], 2500,
    { weight: 145, power: 80, wk: 'lob', dmg: 128, aoe: 3.4, rate: 0.88, heat: 13, spread: 0.18, speed: 0, range: 29, color: 0xff5a6a, snd: 'cannon', kick: 2.2, lobCharge: { t: 0.72, mul: 1.95, aoe: 0.42, overHi: 8 }, lob: { tk: 0.68, tkFull: 1.15, h: 3.5, hk: 0.12, shove: 13, breach: 3.0, heavy: true } }),
  // ---- 16 new ranged weapons across shell, plasma, flame, missile, laser, rail, and bullet ----
  P('w_canister', 'weapon', ['Pepper Mill', 'Sends out a hefty peppercorn canister that bursts mid-stride into a tight fan of ten sharp peppercorns — clears a whole aisle at once!'],
    ['CANISTER Gun', 'AIR-RUPTURE: launches a heavy canister shell that punches 7.5 m forward (or to impact) and ruptures into a tight cone of ten high-velocity shrapnel pellets.'], 1650,
    { weight: 115, power: 45, wk: 'shell', dmg: 74, rate: 1.05, heat: 12, spread: 0.025, speed: 30, range: 22, color: 0xffb86c, snd: 'cannon', kick: 1.9, rider: { canister: { dist: 7.5, n: 10, fan: 0.44, k: 0.22 } } }),
  P('w_bunker', 'weapon', ['Jawbreaker', 'Bores clean through the first stall or big tray in its way, sticks fast behind it, and pops a moment later to crack the crust wide open!'],
    ['BUNKER Buster', 'COVER DRILL: bores straight through the first cover obstacle or linked shield wall, embeds behind it, and detonates 0.32 s later for 1.45x armor-cracking damage.'], 2150,
    { weight: 135, power: 55, wk: 'shell', dmg: 116, aoe: 3.0, rate: 0.86, heat: 14, spread: 0.02, speed: 34, range: 28, color: 0xff6a8a, snd: 'cannon', kick: 2.2, rider: { bunker: { delay: 0.32, mul: 1.45 }, heavy: true } }),
  P('w_siegegun', 'weapon', ['Cork Popper', 'Uncorks one giant vintage cork that sweeps incoming servings out of the air in front of you and skates you smartly backwards!'],
    ['RECOIL Howitzer', 'High-caliber direct siege gun: firing clears incoming enemy shots in a 3.4 m muzzle cone and skates your frame backward while delivering a 4 m heavy blast.'], 2550,
    { weight: 155, power: 65, wk: 'shell', dmg: 185, aoe: 3.9, rate: 0.66, heat: 16, spread: 0.018, speed: 34, range: 32, color: 0xffe0a8, snd: 'cannon', kick: 2.8, recoilBack: 9.5, muzzleClear: 3.4, rider: { heavy: true, ram: { shove: 11, open: 2.6 } } }),
  P('w_taro', 'weapon', ['Boba Blaster', 'Floats a jumbo tapioca pearl out across the floor, zinging nearby guests — tap again or catch it with your other hand to pop a huge fizzy splash!'],
    ['NOVA Core', 'COMBO ORB: launches an unstable zapping plasma core; shooting it with your other weapon (or re-tapping after 0.2 s) triggers a 4.8 m 2.1x SHOCK nova.'], 1550,
    { weight: 100, power: 95, wk: 'plasma', dmg: 88, aoe: 2.4, rate: 1.0, heat: 11, spread: 0.02, speed: 13.5, range: 25, color: 0xc48aff, snd: 'plasma', kick: 1.1, rider: { novaCore: { r: 4.8, mul: 2.1, zapR: 3.4, zapD: 0.22 } } }),
  P('w_custard', 'weapon', ['Custard Globe', 'Tap for brisk custard dollops, or hold to swell a giant golden globe that gulps incoming servings out of the air and coats the whole group sticky!'],
    ['SOLAR Caster', 'HOLD TO GROW: tap for brisk plasma bolts, or HOLD up to 1.0 s to launch a giant 2.4x plasma sun (+75% blast) that vaporizes hostile shots along its path and coats STICKY.'], 2350,
    { weight: 115, power: 120, wk: 'plasma', dmg: 88, aoe: 2.3, rate: 1.22, heat: 11, spread: 0.025, speed: 24, range: 27, color: 0xffd84a, snd: 'plasma', kick: 1.5, sunCharge: { t: 1.0, mul: 2.4, aoe: 1.75 }, rider: { status: { sticky: 4 } } }),
  P('w_taffy', 'weapon', ['Taffy Bolas', 'Whips out twin spinning taffy sweets on a stretchy ribbon — when the ribbon catches a guest, it coils tight around them with a tingly pop before both sweets clap together and tangle the whole group in their tracks!'],
    ['TETHER Projector', 'BOLAS WRAP: launches twin linked plasma orbs — catching a hostile on the arc cord deals initial SHOCK damage, whips both orbs around the target, and slams them together in a stunning, entangling blast.'], 2650,
    { weight: 110, power: 130, wk: 'plasma', dmg: 108, aoe: 2.2, rate: 1.02, heat: 13, spread: 0.02, speed: 29, range: 30, color: 0xff8ad0, snd: 'plasma', kick: 1.3, rider: { tetherPair: { sep: 3.2, dmgK: 0.55 }, status: { shock: 2.5 } } }),
  P('w_gelato', 'weapon', ['Frosting Bag', 'Pipes a wide swirl of chilled frosting that freezes crowds solid and leaves cool patches on the floor to chill your spice when you step in!'],
    ['CRYO Jet', 'Wide sub-zero cryo stream: slows and stacks CHILL across packs toward a solid freeze while laying cool floor patches that vent your own heat when stepped on.'], 1600,
    { weight: 90, power: 75, wk: 'flame', dmg: 9.0, rate: 18, heat: 0.85, spread: 0.22, speed: 18, range: 11.5, color: 0x9ae8ff, snd: 'flame', rider: { slow: 1.5, status: { chill: 0.085 } }, fl: { r: 0.48, zone: { type: 'cool', r: 2.2, t: 4.5, dmg: 18 }, every: 14 } }),
  P('w_torch', 'weapon', ['Caramel Torch', 'A focused, roaring sugar-torch jet that melts incoming servings right out of the air and cracks through thick crusts up close!'],
    ['PLASMA Cutter', 'Focused 13.5 m high-pressure cutter jet: vaporizes incoming hostile projectiles inside its stream and deals heavy armor-cracking flame damage + ALIGHT.'], 2500,
    { weight: 100, power: 95, wk: 'flame', dmg: 14.5, rate: 18, heat: 1.18, spread: 0.04, speed: 26, range: 13.5, color: 0x6fd0ff, snd: 'flame', wc: 'heavy', rider: { meltShots: true, status: { burn: 14 } }, fl: { r: 0.32 } }),
  P('w_pocky', 'weapon', ['Pocky Box', 'Tap for two crisp biscuit sticks, or hold a moment to pick out up to six guests near your pointer and send the whole box arching out at once!'],
    ['SALVO Pod', 'MULTI-LOCK: tap for a quick two-missile burst, or HOLD up to 0.62 s to paint up to six lock-on targets near the cursor and release an arching six-missile salvo.'], 1350,
    { weight: 95, power: 55, wk: 'missile', dmg: 36, aoe: 1.7, rate: 1.15, heat: 10, spread: 0.35, speed: 24, range: 32, color: 0xff8ab8, snd: 'missile', kick: 1.1, salvoLock: { t: 0.62, min: 2, max: 6, r: 16 } }),
  P('w_torpedo', 'weapon', ['Sub Roll', 'A hefty foot-long roll that steers smoothly after your pointer the whole way — curve it round a stall or right behind a row of big trays!'],
    ['WIRE Torpedo', 'CURSOR-GUIDED: heavy cruiser torpedo that continuously steers toward your live cursor in flight — bend around cover or behind shield walls for 1.5x rear-plate hits.'], 2450,
    { weight: 130, power: 65, wk: 'missile', dmg: 152, aoe: 3.8, rate: 0.75, heat: 14, spread: 0.02, speed: 21, range: 36, color: 0xffb060, snd: 'missile', kick: 2.0, rider: { wireGuide: 4.2, flank: 1.5, heavy: true, shove: 9 } }),
  P('w_prism', 'weapon', ['Rock Candy', 'Shines a clear sugar beam that splits out the back of the first guest into three bright rainbow beams to dazzle everyone queuing behind!'],
    ['PRISM Beam', 'SPECTRUM REFRACTION: primary crystal beam refracts out the back of the first target hit into three angled spectrum beams (48% damage each) that roast the squad behind.'], 2150,
    { weight: 90, power: 115, wk: 'laser', dmg: 116, rate: 0, heat: 17.5, spread: 0, speed: 0, range: 23, color: 0xff9ae8, snd: 'laser', refract: { n: 3, ang: 0.34, r: 14, k: 0.48 } }),
  P('w_brule', 'weapon', ['Glaze Torch', 'Sweep it briskly across the crowd! Every fresh plate the beam touches pops at once with a crisp caramelised sear and starts sizzling.'],
    ['SWEEP Laser', 'RAKING CUTTER: sweeping the beam onto any fresh target triggers an instant 68-damage sear pop and sets it ALIGHT (1.1 s per-target reset).'], 2500,
    { weight: 95, power: 120, wk: 'laser', dmg: 124, rate: 0, heat: 17, spread: 0, speed: 0, range: 22, color: 0xffb04a, snd: 'laser', sweepSear: { dmg: 68, cd: 1.1, burn: 16 } }),
  P('w_pinball', 'weapon', ['Pinball Plunger', 'Zings a silver ball straight out that banks up to twice off walls, stalls, or pot lids toward nearby guests, hitting harder on every bank!'],
    ['BANK Rail', 'RICOCHET COIL: instant slug that banks up to twice off cover, walls, or shield fronts toward nearby hostiles (+25% damage per bank) to strike rear plates.'], 1950,
    { weight: 95, power: 95, wk: 'rail', single: true, dmg: 108, rate: 1.22, heat: 12, spread: 0, speed: 0, range: 34, color: 0xd8dce4, snd: 'rail', kick: 1.5, ricochet: { n: 2, mul: 0.25, r: 14 } }),
  P('w_gauss', 'weapon', ['Cinnamon Stick', 'Skewers everyone along the line with fragrant cinnamon sticks that crackle together half a second later in a big fizzy chain!'],
    ['GAUSS Stake', 'CONDUCTIVE STAKES: pierces every hostile on the line, planting stakes that arc lightning between all staked targets 0.48 s later (+42% shock damage).'], 2450,
    { weight: 115, power: 115, wk: 'rail', dmg: 128, rate: 0.98, heat: 14.5, spread: 0, speed: 0, range: 40, color: 0xe89a5a, snd: 'rail', kick: 2.0, stakeArc: { delay: 0.48, k: 0.42 } }),
  P('w_magnum', 'weapon', ['Espresso Tamper', 'Six heavy tamped rounds that crack crusts, with a sweet-spot refill — and right after a dash you fan the whole cylinder out at double speed!'],
    ['MAGNUM Six', 'Six-shot heavy armor-cracking revolver with Perfect Reload (+35% damage). FAN THE HAMMER: for 1.4 s after a dash, holding fire dumps rounds at 2.4x rate.'], 1250,
    { weight: 75, power: 35, wk: 'bullet', dmg: 78, rate: 2.35, heat: 4.5, spread: 0.018, speed: 62, range: 32, color: 0xffc87a, snd: 'auto', kick: 1.4, fanDash: 2.4, mag: { n: 6, reload: 1.22, win: [0.38, 0.62], bonus: 1.35, fumble: 0.4 } }),
  P('w_cutter', 'weapon', ['Pizza Wheel', 'Spins wide serrated wheels that latch in for three quick slices before zipping out the back toward the next plate in line!'],
    ['RIPPER Disc', 'SAW DISC: launches wide spinning serrated blades that latch and grind inside a target for three rapid ticks before ripping out the back into the next hostile.'], 2250,
    { weight: 95, power: 75, wk: 'bullet', dmg: 72, rate: 1.52, heat: 8, spread: 0.025, speed: 29, range: 25, color: 0xe8eef6, snd: 'blade', kick: 1.1, rider: { pierceLeft: 2, grind: { n: 3, dt: 0.09, k: 0.48 }, r: 0.55, wid: 0.34, len: 0.34 } }),
  // ---- 10 exotic spatial & physics-driven hand weapons (mech/weapons-exotic.js & game/exoticweapons.js) ----
  P('w_clacker', 'weapon', ['Spaghetti Forks', 'Twirls a meatball onto one rowdy guest on a stretchy noodle, then hooks a second — yanking both together with a clack that knocks pot lids open! (Or slams a lone guest into the nearest neighbour or stall!)'],
    ['MAG-CLAMP Winch', 'TWO-BODY SLAM: tags a hostile with a tethered clamp, then tags a second (or snaps to its nearest neighbour or cover) to yank both into a guard-shattering mid-point collision.'], 2550,
    { weight: 95, power: 85, wk: 'shell', dmg: 86, aoe: 2.2, rate: 1.55, heat: 7.5, spread: 0.03, speed: 38, range: 28, color: 0xd8442f, snd: 'plasma', kick: 0.9, breach: 2.5, exotic: 'clacker', exo: { win: 2.6, snapR: 9.5, slamK: 1.85, stun: 0.55 } }),
  P('w_onionring', 'weapon', ['Onion Ring Toss', 'Tosses a giant crispy golden ring right over counters to land flat around a whole crowd, shrinking tight to corral everyone into the middle with a loud crunch!'],
    ['STASIS Halo', 'LASSO HOOP: lobs a 6.2 m constricting stasis ring over cover that shrinks inward over 0.85 s, dragging every hostile inside to dead-centre and marking them before snapping shut.'], 2650,
    { weight: 110, power: 95, wk: 'lob', dmg: 108, aoe: 3.1, rate: 0.96, heat: 12, spread: 0.12, speed: 0, range: 27, color: 0xf2b238, snd: 'mortar', kick: 1.2, exotic: 'onionring', exo: { hoopR: 6.2, shrinkT: 0.85, snapR: 2.4 }, lob: { tk: 0.58, h: 3.6, hk: 0.1 }, rider: { status: { marked: 1 } } }),
  P('w_yoyo', 'weapon', ['Yo-Yo Macaron', 'Flings a spinning raspberry macaron out on a ribbon! Hold and dance around to swing it in wide arcs behind pot lids, then let go to zip it home for nearly double oomph!'],
    ['TETHER Saw', 'PENDULUM BUZZSAW: hold to sling a tethered saw out to 18 m — moving and dashing whips it in wide physics arcs around shields, and releasing recalls it at 1.85x backstab damage.'], 2450,
    { weight: 75, power: 70, wk: 'bullet', dmg: 52, aoe: 1.1, rate: 1.65, heat: 5.5, spread: 0, speed: 36, range: 18, color: 0xff7ab8, snd: 'blade', kick: 0.5, exotic: 'yoyo', exo: { holdMax: 2.5, tickDt: 0.18, tickK: 0.55, recallK: 1.85 } }),
  P('w_snowball', 'weapon', ['Gelato Boulder', 'Bowls a frosty scoop across the plaza that grows bigger as it rolls, gulping up stray servings and tumbling nibblers inside before bursting in an icy avalanche!'],
    ['SCRAP Roller', 'GROWING AVALANCHE: bowls a cryo-boulder that swells up to 2.6x size with distance, absorbed hostile fire, and scooped-up swarmers before shattering for up to 2.4x blast and CHILL.'], 2600,
    { weight: 115, power: 90, wk: 'shell', dmg: 94, aoe: 2.8, rate: 0.98, heat: 10.5, spread: 0.02, speed: 14.5, range: 27, color: 0xbfefff, snd: 'cannon', kick: 1.1, exotic: 'snowball', exo: { maxScale: 2.6, maxMul: 2.4, rMul: 1.8 }, rider: { status: { chill: 0.55 } } }),
  P('w_puck', 'weapon', ['Biscuit Puck', 'Flicks a buttery hovering biscuit out ahead — dash into it, swat it, or tap it with your other hand to slap it screaming across the room (+50% oomph per rally)!'],
    ['KINETIC Disc', 'SLAPSHOT PUCK: deploys up to 2 hovering discs; dashing through, meleeing, or hitting a disc with your off-hand launches it at 56 m/s through front guards (+50% per rally, up to 3x).'], 2500,
    { weight: 85, power: 80, wk: 'plasma', dmg: 82, aoe: 1.6, rate: 1.35, heat: 7, spread: 0.02, speed: 7.2, range: 30, color: 0xf5c868, snd: 'plasma', kick: 0.7, breach: 2.0, exotic: 'puck', exo: { maxOut: 2, hoverLife: 4.6, batSpd: 56, rallyAdd: 0.5, maxRally: 3 } }),
  P('w_tripwire', 'weapon', ['Fondue Posts', 'Sets down up to three bubbling cheese pots that stretch gooey golden ribbons between each other — clotheslining rushing crowds flat before snapping wide!'],
    ['TRIPWIRE Launcher', 'CLOTHESLINE FENCE: plants up to 3 anchor posts (6.5 s) that link taut plasma wires within 14 m, clotheslining and stunning crossing hostiles before snapping in a wide whip-slash.'], 2450,
    { weight: 95, power: 85, wk: 'lob', dmg: 74, aoe: 2.0, rate: 1.35, heat: 8.5, spread: 0.08, speed: 0, range: 25, color: 0xffbe30, snd: 'mortar', kick: 0.85, exotic: 'tripwire', exo: { maxPosts: 3, linkR: 14, life: 6.5, trips: 3, snapK: 1.45 }, lob: { tk: 0.48, h: 2.8, hk: 0.08 }, rider: { status: { sticky: 1 } } }),
  P('w_kettle', 'weapon', ['Whistling Kettles', 'Perches little whistling copper kettles onto up to four guests; whenever two wander close, a piping-hot steam stream whistles continuously right between them!'],
    ['CONDUIT Darts', 'LIVING RELAY NET: homing darts lodge in up to 4 hostiles for 5 s; tagged hostiles within 11.5 m continuously arc shock-beams between each other, sawing through squadmates in between.'], 2550,
    { weight: 80, power: 95, wk: 'missile', dmg: 44, aoe: 1.0, rate: 1.9, heat: 5.5, spread: 0.08, speed: 28, range: 30, color: 0x6fe8ff, snd: 'missile', kick: 0.6, exotic: 'kettle', exo: { maxTags: 4, tagLife: 5.0, linkR: 11.5, beamDps: 68 }, rider: { status: { shock: 1 } } }),
  P('w_ribbon', 'weapon', ['Pastry Ribbon', 'Hold and drag your pointer across the tiles to sketch your own wavy pastry cut, then let go to snap a fluted golden ribbon right along the line behind pot lids!'],
    ['MONOWIRE Painter', 'VECTOR SLASH: hold briefly and drag the cursor to paint a custom multi-segment path (up to 10.5 m long within 22 m); releasing snaps an armour-piercing plasma monowire along that curve.'], 2700,
    { weight: 85, power: 100, wk: 'rail', single: true, dmg: 118, aoe: 1.4, rate: 1.32, heat: 9.5, spread: 0, speed: 0, range: 22, color: 0xffd27a, snd: 'rail', kick: 1.0, ap: true, exotic: 'ribbon', exo: { drawT: 0.55, maxLen: 10.5, maxPts: 6, quickLen: 6.2, wid: 1.15 }, rider: { ap: true } }),
  P('w_spool', 'weapon', ['Cotton-Candy Spool', 'Streams fluffy pink spun-sugar onto a guest — circle or dash around them to wind them into a puffy sugar cocoon that tapes their pot lid open and pops in a sticky shower!'],
    ['SILK Weaver', 'STRAFE COCOON: latches a slowing tether-beam onto a hostile; strafing ~110 degrees around it winds a nano-silk cocoon that roots it, pins its front guard open, and bursts STICKY.'], 2550,
    { weight: 85, power: 90, wk: 'laser', dmg: 74, aoe: 3.8, rate: 0, heat: 13, spread: 0, speed: 0, range: 18.5, color: 0xff8ad8, snd: 'laser', exotic: 'spool', exo: { needAng: 1.9, cocoonT: 2.2, popDmg: 125, popR: 3.8 }, rider: { slow: 0.45, status: { sticky: 0.35 } } }),
  P('w_mole', 'weapon', ['Truffle Mole', 'Dives straight under the tiles and tunnels beneath counters and pot lids toward your pointer, popping nibblers upward before bursting up from underneath in a rich truffle fountain!'],
    ['SEISMIC Torpedo', 'SUBTERRANEAN UPPERCUT: burrows underground beneath cover and shield walls toward your cursor, tossing swarmers aside; releasing erupts from below as an unblockable guard-flipping geyser.'], 2650,
    { weight: 110, power: 90, wk: 'shell', dmg: 128, aoe: 3.5, rate: 0.92, heat: 12.5, spread: 0, speed: 21.5, range: 28, color: 0xc89658, snd: 'mortar', kick: 1.3, ap: true, breach: 2.6, stun: 0.45, exotic: 'mole', exo: { wakeK: 0.32, turn: 5.2, eruptK: 1.25 }, rider: { ap: true, stun: 0.45 } }),
  P('b_cutout', 'back', ['Cardboard Cutout', 'Tosses a grinning stand-in ahead that draws every eye, points out whoever bumps it, and pops in a dazzling 280-oomph confetti surprise!'],
    ['HOLO Decoy', 'Throws a taunting decoy 6 m ahead for 7 s that MARKS attackers and detonates in a 5 m, 280-damage stun blast when broken or expired.'], 1700,
    { weight: 60, power: 80, bk: 'decoy', dmg: 280, aoe: 5.0, dur: 7, cd: 14 }),
  P('b_jelly', 'back', ['Jelly Mould', 'Wraps you in a 380-point wobbly glaze that bounces close-up bumpers away — and if popped early, splatters everyone nearby sticky!'],
    ['AEGIS Charge', 'Instant 380-point reactive barrier for 8 s: repels melee attackers on contact, and if shattered early, bursts for 220 STICKY splash in 5 m.'], 2100,
    { weight: 85, power: 95, bk: 'jelly', amount: 380, dmg: 220, aoe: 5.0, dur: 8, cd: 15 }),
  P('b_timer', 'back', ['Egg Timer', 'Ticks the whole room down to slow motion for 3.5 seconds while sharpening your hits (+25% sharp-hit chance) and speeding refills!'],
    ['CHRONO Brake', 'Dilates world time for 3.5 s while granting +25% critical chance and +40% reload/charge speed, finishing with a shockwave chime.'], 3000,
    { weight: 70, power: 130, bk: 'chrono', dur: 3.5, cd: 18 }),
  // ---- 12 new back weapons & tactical rigs across shoulder heavy weapons, aerial strikes, and feeder/mobility pods ----
  P('b_ion', 'back', ['Fondue Fountain', 'Winds up briefly and pours a sweeping 25-pace ribbon of piping-hot chocolate across your pointer for 2.2 seconds — melting incoming servings and softening every crust!'],
    ['ION Cannon', 'Shoulder mega-beam: 0.35 s spool, then sweeps a 25 m piercing ion beam (420/s) for 2.2 s that vaporizes projectiles and shreds armour.'], 2650,
    { weight: 145, power: 115, bk: 'ion', dmg: 420, range: 25, dur: 2.2, cd: 13 }),
  P('b_railpack', 'back', ['Cannoli Twin', 'Two crisp over-the-shoulder pastry tubes! Each snap sends an instant 36-pace cream bolt straight through a row, knocking pot lids clean off!'],
    ['RAIL Cannon', 'Two-charge shoulder hyper-rail: fires an instant 36 m, 340-damage piercing siege slug that shatters shield guards and cracks plating.'], 2450,
    { weight: 135, power: 95, bk: 'railpack', dmg: 340, range: 36, charges: 2, cd: 7.5 }),
  P('b_gatturret', 'back', ['Pepper Grinder', 'Swings forward over your shoulder and cranks brisk pepper bursts on its own for 6.5 seconds while your hands stay busy!'],
    ['VULCAN Pod', 'Over-shoulder autonomous rotary pod: tracks and suppresses hostiles in your front arc at 11 shots/s (28 each) for 6.5 s while you move or melee.'], 2150,
    { weight: 115, power: 85, bk: 'gatturret', dmg: 28, rate: 11, range: 20, dur: 6.5, cd: 12 }),
  P('b_grapple', 'back', ['Taffy Winch', 'Two stretchy taffy lines! Hooks smaller guests into a neat huddle right in front of you, or reels you zipping up to a big guest or wall with a thump!'],
    ['HARPOON Winch', 'Two-charge 19 m tow cable: yanks light/medium targets and neighbours to your front (180 damage, stun), or slingshots you to heavies/walls with a 240 slam.'], 1850,
    { weight: 90, power: 65, bk: 'grapple', dmg: 180, aoe: 4.0, range: 19, charges: 2, cd: 6.5 }),
  P('b_carpet', 'back', ['Churro Roller', 'Skates a cinnamon glider across your pointer, laying down six sizzling sugar patches in a long warm lane!'],
    ['NAPALM Carpet', 'Vector strike glider: streaks across the cursor direction dropping six 145-damage incendiary canisters that paint an 18 m burning wall.'], 2250,
    { weight: 125, power: 75, bk: 'carpet', dmg: 145, aoe: 3.2, count: 6, dur: 5, cd: 11 }),
  P('b_cryobomb', 'back', ['Sorbet Scoop', 'Flings five frosty scoops into a wide cluster at your pointer — freezing crowds solid on the spot so your next hefty thump shatters the ice!'],
    ['CRYO Barrage', 'Lobs five 95-damage cryo canisters onto the cursor cluster, flash-freezing standard hostiles solid to prime 1.6x heavy SHATTER combos.'], 2050,
    { weight: 105, power: 85, bk: 'cryobomb', dmg: 95, aoe: 3.4, count: 5, cd: 10 }),
  P('b_tether', 'back', ['Pretzel Stake', 'Plants a salted pretzel pole at your pointer for 5 seconds that tugs wandering guests inward every moment and leaves them fizzy!'],
    ['GRAVITY Pylon', 'Launches an anchor stake to the cursor for 5 s: pulses every 0.9 s (72 damage), yanking hostiles within 8.5 m inward and inflicting SHOCK.'], 1950,
    { weight: 95, power: 90, bk: 'tether', dmg: 72, aoe: 8.5, dur: 5, cd: 13 }),
  P('b_flak', 'back', ['Pop-Top Rack', 'Pops one incoming tossed serving out of the air every 3.5 seconds on its own — and tap to send four fizzy airburst pops onto your pointer!'],
    ['FLAK Battery', 'Passively intercepts one incoming projectile every 3.5 s. Use: fires four 135-damage proximity airbursts (+35% vs airborne/leaping hostiles).'], 1750,
    { weight: 100, power: 75, bk: 'flak', dmg: 135, aoe: 4.5, count: 4, cd: 9 }),
  P('b_jetslam', 'back', ['Popcorn Hopper', 'Pops you sky-high over counters and crowds onto your pointer, setting down with a plaza-shaking 360-oomph butter thump!'],
    ['SLAM Thrusters', 'Vaults your mech in an untargetable ballistic arc to the cursor (up to 16 m), crashing down in a 5.5 m, 360-damage siege slam that breaches shields.'], 2100,
    { weight: 110, power: 70, bk: 'jetslam', dmg: 360, aoe: 5.5, range: 16, cd: 8.5 }),
  P('b_autoload', 'back', ['Sushi Conveyor', 'Speeds up refills and wind-ups by 15%! Tap to top up both hands at once, cool 40% spice, and serve non-stop skewering portions for 5 seconds!'],
    ['AUTO-LOADER Rig', 'Passive +15% reload/charge speed. Use: instant reload, -40% heat, and 5 s of zero-ammo, half-heat Belted Overdrive (+1 pierce, +20% shot speed).'], 2350,
    { weight: 85, power: 75, bk: 'autoload', dur: 5, cd: 14 }),
  P('b_bitrack', 'back', ['Dim Sum Basket', 'Unpacks four floating steamer baskets for 10 seconds that swat stray servings and shine synchronized beams onto whoever your hands touch!'],
    ['FUNNEL Pod', 'Deploys four orbiting laser-funnel bits for 10 s: intercepts nearby shots and fires coordinated 4x34 cross-beams onto targets your weapons hit.'], 2550,
    { weight: 95, power: 105, bk: 'bitrack', dmg: 34, count: 4, dur: 10, cd: 15 }),
  P('b_amp', 'back', ['Matcha Whisk', 'Whisks a 125-oomph green-tea ripple around you for 6 seconds: boosts sizzling, chilly, and fizzy reactions by 30% and passes flavors on when a guest goes home!'],
    ['RESONANCE Mast', 'Pulses 125 damage and raises an 8.5 m aura for 6 s: +30% elemental/combo damage inside, and kills spread active statuses to nearby hostiles.'], 2200,
    { weight: 80, power: 100, bk: 'amp', dmg: 125, aoe: 8.5, dur: 6, cd: 13 }),
  ...speciesParts(),
  ...EXTRA_PARTS,
  P('b_drone', 'back', ['Sous Chef', 'Hovers loyally beside you (fit two for twin helpers!). Tap to whistle your helper onto a guest at your pointer with a six-treat burst!'],
    ['WINGMAN Drone', 'Autonomous escort drone (26 dmg at 4.5/s; fitting two deploys twin drones). Use: designate cursor target and unleash a 6x45 micro-rocket salvo.'], 2200,
    { weight: 60, power: 90, bk: 'drone', dmg: 26, rate: 4.5, cd: 8 }),
  P('b_wing', 'back', ['Extra Hands', 'Rings for a friend who drops right in with a clearing thump to help for half a minute — or perks up Line 22 with fresh health and double hustle!'],
    ['WINGMATE Beacon', 'Calls a wingmate via 260-damage drop-slam for 30 s. With Line 22 on station: triggers 10 s of overdrive crossfire and repairs it instead.'], 2600,
    { weight: 70, power: 80, bk: 'wing', dmg: 14, dur: 30, cd: 34, count: 1 }),
];

/** @type {Record<string, HP.Part>} */
export const PARTS = Object.fromEntries(PART_LIST.map((p) => [p.id, p]));
tagParts(PARTS);

// ---- carrying capacity and the weight curve ------------------------------------------------------
// What each chassis carries at 100%. One table, so the whole range can be read and tuned in one place: the lightest
// legs still carry least, the cart still carries most, and the starter sits near two thirds full with room for two packs.
/** @type {Record<string, number>} */
export const LEG_LOAD = {
  legs_rj: 550, legs_hopper: 550, legs_ostrich: 560, legs_ball: 610, legs_hover: 620,
  legs_biped: 680, legs_slither: 700, legs_flipper: 700, legs_wheel: 750, legs_paddle: 760,
  legs_crab: 800, legs_waddle: 810, legs_tentacle: 840, legs_slab: 900, legs_hex: 900,
  legs_tripod: 940, legs_pillar: 1020, legs_quad: 1010, legs_trot: 1100, legs_tread: 1340,
  // wheels, wings, hulls and coils (legs-new.js): flyers carry least of all, the hull and the python sit with the heavy walkers
  legs_batwing: 500, legs_rotor: 520, legs_dodojet: 540, legs_goosewing: 590, legs_cheetah: 570, legs_viper: 620, legs_lynx: 660, legs_cobra: 680,
  legs_hotwheel: 760, legs_armadillo: 880, legs_cater: 900, legs_python: 960, legs_subhull: 980,
  // third wave (species-build.js, legs-new.js): drones with the flyers, sprinters and sprawlers light, the haulers and carts with the heavy walkers
  legs_lancedrone: 500, legs_lockdrone: 560, legs_mantis: 570, legs_fox: 650, legs_salamander: 680, legs_otter: 680, legs_gecko: 730, legs_goat: 780, legs_lobster: 860,
  legs_axolotl: 800, legs_porcupine: 810, legs_chameleon: 830, legs_sheep: 910, legs_shell: 910, legs_yeti: 1010, legs_steamcart: 1010, legs_walrus: 1040, legs_brunchcart: 1070,
  legs_lazysusan: 740, legs_screw: 920, legs_roller: 1120,
  legs_skillet: 800, legs_hotpot: 860, legs_waffle: 980,
  legs_tesla: 760, legs_zamboni: 880, legs_mortar: 960,
  legs_clockwork: 820, legs_trolley: 900, legs_paddleboat: 950,
};
for (const id in LEG_LOAD) if (PARTS[id]?.kind === 'legs') PARTS[id].load = LEG_LOAD[id];
// each chassis's movement verb (frame-data.js): the legs that all shared the plain boost now slide, hop, wall-kick, burrow, strafe or anchor
for (const id in LEG_DASH) if (PARTS[id]?.kind === 'legs') PARTS[id].dash = LEG_DASH[id];
// each head, core, arm set, chassis, back unit and shoulder fitting leans to plating, a shield or evasion, and a few resist a named threat
tagDefence(PARTS);
// Past 100% a frame may still go out, up to this much, and pays for it in how it moves. Past this it cannot deploy.
export const LOAD = { soft: 1.15, light: 0.6, heavy: 0.9 };
// How a frame moves for how full it is: 1 is the chassis's own figure. Light frames get a little extra, weight starts to
// tell from about 60%, and past 100% it falls away steeply.
const MOB = [[0.4, 1.07], [0.6, 1.04], [0.8, 0.98], [1.0, 0.9], [1.15, 0.66]];
/** @param {number} ratio @returns {number} */
export function mobility(ratio) {
  if (!(ratio > MOB[0][0])) return MOB[0][1];
  for (let i = 1; i < MOB.length; i++) if (ratio <= MOB[i][0]) { const a = MOB[i - 1], b = MOB[i]; return a[1] + (b[1] - a[1]) * ((ratio - a[0]) / (b[0] - a[0])); }
  return MOB[MOB.length - 1][1];
}
// 'light' | 'balanced' | 'heavy' | 'overloaded' | 'illegal'
/** @param {number} ratio @returns {HP.LoadState} */
export function loadState(ratio) { return ratio > LOAD.soft ? 'illegal' : ratio > 1 ? 'overloaded' : ratio > LOAD.heavy ? 'heavy' : ratio >= LOAD.light ? 'balanced' : 'light'; }

/** @type {HP.Loadout} */
export const DEFAULT_LOADOUT = /** @type {HP.Loadout} */ ({ head: 'head_std', core: 'core_std', arms: 'arms_std', legs: 'legs_biped', wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_none', ...EXTRA_DEFAULT });
export const STARTER_OWNED = ['head_std', 'core_std', 'arms_std', 'legs_biped', 'w_auto', 'b_none', ...EXTRA_STARTER];
/** @param {HP.PartialLoadout} [lo] @returns {number} */
export const extSlots = (lo) => extSlotsFor(PARTS[(lo && lo.core) || 'core_std']);

const SET_TRIM_KEYS = ['head', 'core', 'arms', 'legs', 'wl', 'wr', 'bl', 'br', 'tail', 'mantle'];

/**
 * Normalize legacy `back` and `flair`-as-`hat` loadout keys onto the canonical `HP.Loadout` shape.
 * @param {Record<string, any>} [lo]
 * @returns {HP.Loadout}
 */
export function normLoadout(lo = {}) {
  const out = /** @type {any} */ ({ ...DEFAULT_LOADOUT, ...lo });
  if (out.back !== undefined) {
    if (!lo.bl) out.bl = out.back;
    delete out.back;
  }
  if (out.flair && PARTS[out.flair]?.kind === 'hat') {
    if (!lo.hat || lo.hat === 'h_none') out.hat = out.flair;
    out.flair = 'f_none';
  }
  return out;
}

/**
 * Signature of the 5-piece species/trait set trim on the torso: if it changes, fast-swap falls back to a full hull rebuild.
 * @param {Record<string, any>} lo
 */
export function setSig(lo) {
  let n = 0;
  /** @type {string | null} */
  let key = null;
  const sp = PARTS[lo.core]?.species;
  if (sp) {
    for (const k of SET_TRIM_KEYS) if (PARTS[lo[k]]?.species === sp) n++;
    key = sp;
  }
  if (n < 5) {
    try {
      const st = computeStats(lo).sets;
      if (st && st[0] && st[0].n >= 5) { n = Math.min(7, st[0].n); key = st[0].t; }
      else n = 0;
    } catch { n = 0; }
  }
  return n >= 5 ? n + ':' + key : '';
}

export const PAINTS = {
  A: [0x8fb86a, 0xf0902a, 0x8fa8c8, 0xefe6d2, 0xd9d2c0, 0x8fa57a, 0x5f7a8c, 0x3d4350, 0xd9a441, 0xc2543c, 0x8a5a9c, 0x6fb6c9, 0xe8a7b8],
  B: [0xd8553a, 0xe9b22a, 0x3e8f6b, 0x2f6fb0, 0x23252d, 0xf2efe6, 0x9b3bd1, 0xff7a2a, 0x1f9c9c, 0xb8334a],
  G: [0x6ff2ff, 0xffc94a, 0xff5a4a, 0x8dff6a, 0xff7ad9, 0xffffff],
};
/** @type {HP.Paint} */
export const DEFAULT_PAINT = { A: 0x8fb86a, B: 0xd8553a, G: 0x6ff2ff };

/** @param {HP.WeaponPart | null | undefined} w @returns {number} */
export function weaponDps(w) {
  if (!w || !w.wk) return 0;
  const r = w.rider || {};
  if (w.wk === 'laser') {
    const lk = (w.beamRate || 1)
      * (w.ramp ? 1 + w.ramp.max * 0.75 : 1)
      * (w.refract ? 1 + w.refract.n * w.refract.k * 0.35 : 1)
      * (w.fork ? 1 + w.fork.n * w.fork.k * 0.55 : 1)
      * (w.brittle ? 1 + w.brittle * 0.45 : 1)
      * (w.heatScale ? 1 + 0.25 * w.heatScale : 1)
      * (w.modEcho ? 1.16 : 1)
      * (w.modCrunch ? 1.18 : 1)
      * (w.modSpritz ? 1.12 : 1)
      * (w.modRicochet ? 1.12 : 1)
      * (r.status && r.status.shock ? 1.12 : 1)
      * ((r.status && r.status.marked) || w.modMarkN ? 1.15 : 1);
    const exoLaser = w.exotic === 'spool' && w.exo ? (w.exo.popDmg || 120) * 0.42 : 0;
    return (w.dmg * lk + exoLaser + (w.sweepSear ? w.sweepSear.dmg * 0.55 : 0) + (w.modBlast ? 18 : 0) + (r.status && r.status.burn ? r.status.burn * 0.65 : 0)) * (w.dpsK || 1);
  }
  let rate = w.charge ? 1 / (1 / w.rate + w.charge) : w.lobCharge ? 1 / (1 / w.rate + w.lobCharge.t * 0.55) : w.sunCharge ? 1 / (1 / w.rate + w.sunCharge.t * 0.55) : w.salvoLock ? 1 / (1 / w.rate + w.salvoLock.t * 0.55) : w.exotic === 'ribbon' && w.exo ? 1 / (1 / w.rate + w.exo.drawT * 0.5) : w.rate;
  if (w.mag) rate = w.mag.n / (w.mag.n / rate + w.mag.reload); // (a plain reload, no perfect one)
  const salvoN = w.salvoLock ? (w.salvoLock.min + w.salvoLock.max) * 0.5 : 1;
  const flN = w.wk === 'flame' && w.fl && w.fl.n > 1 ? 1 + (w.fl.n - 1) * 0.75 : 1;
  let d = w.dmg * (w.pellets || 1) * (w.burst || 1) * salvoN * flN * (r.liveReturn ? 2.15 : r.ret ? 2 : 1) * rate;
  if (w.lobCharge) d *= 1 + (w.lobCharge.mul - 1) * 0.6;
  if (w.sunCharge) d *= 1 + (w.sunCharge.mul - 1) * 0.6;
  if (r.canister) d *= 1 + r.canister.n * r.canister.k * 0.55;
  if (r.bunker) d *= 1 + (r.bunker.mul - 1) * 0.65;
  if (r.novaCore) d *= 1 + (r.novaCore.mul - 1) * 0.55;
  if (r.tetherPair) d *= 1.35;
  if (w.exotic && w.exo) {
    switch (w.exotic) {
      case 'clacker': d *= 1 + (w.exo.slamK || 1.85) * 0.55; break;
      case 'onionring': d *= 1.42; break;
      case 'yoyo': d *= (w.exo.recallK || 1.85) + 1.15; break;
      case 'snowball': d *= 1 + ((w.exo.maxMul || 2.4) - 1) * 0.52; break;
      case 'puck': d *= 1 + (w.exo.rallyAdd || 0.5) * 1.45; break;
      case 'tripwire': d *= 1 + (w.exo.snapK || 1.45) * 0.55; break;
      case 'kettle': d += (w.exo.beamDps || 68) * 1.35; break;
      case 'ribbon': d *= 1.35; break;
      case 'mole': d *= (w.exo.eruptK || 1.25) + 0.18; break;
      default: break;
    }
  }
  if (r.grind) d *= r.grind.n * r.grind.k;
  if (r.fortuneTag) d *= 1 + (r.fortuneTag.mul - 1) / r.fortuneTag.n;
  if (r.combo) d *= 1.48;
  if (r.far) d *= 1 + (r.far - 1) * 0.45;
  if (r.execute) d *= 1 + (2.5 - 1) * 0.25;
  if (w.mag) d *= 1 + (w.mag.bonus - 1) * 0.35;
  if (w.over) d *= 1 + (w.over.mul - 1) * 0.35;
  if (w.still) d *= 1 + w.still.dmg * 0.35;
  if (w.fanDash) d *= 1.15;
  if (w.ricochet) d *= 1 + w.ricochet.mul * 0.65;
  if (w.stakeArc) d *= 1 + w.stakeArc.k * 0.75;
  if (w.tracer) d *= 1 + (w.tracer.mul - 1) / w.tracer.n;
  if (w.combo) d *= 1 + (w.combo.mul - 1) / w.combo.n;
  if (w.tip) d *= 1 + (w.tip.mul - 1) * 0.45;
  if (w.flank) d *= 1 + (w.flank - 1) * 0.35;
  if (w.modTwinRail) d *= 1.72;
  if (w.modLineAmp) d *= 1.16;
  if (w.modEcho) d *= w.wk === 'blade' ? 1.22 : 1.15;
  if (w.modCrunch) d *= 1.18;
  if (w.modSpritz) d *= 1.12;
  if (w.modRicochet) d *= 1.14;
  if (r.status && r.status.shock) d *= 1.12;
  if ((r.status && r.status.marked) || w.modMarkN) d *= 1.15;
  if (r.pins) { const fill = r.pins.max / rate; d *= (1 + r.pins.k) * fill / (fill + r.pins.release); } // fire until full, let go, they pop
  if (r.direct) d += w.dmg * (r.direct - 1) * rate;
  if (r.zone && r.zone.dmg) d += r.zone.dmg;
  if (w.modBlast) d += 16 * Math.min(rate, 2.5);
  if (r.status && r.status.burn) d += r.status.burn * 0.65;
  if (w.heatScale) d *= 1 + 0.25 * w.heatScale;
  return d * (w.dpsK || 1);
}
// Heat a pair of weapons makes per second (one arm rarely overheats; two usually do). The build screen can show this against cooling.
/** @param {HP.WeaponPart | null | undefined} wl @param {HP.WeaponPart | null | undefined} wr @returns {number} */
export function pairHeat(wl, wr) { const h = (/** @type {HP.WeaponPart | null | undefined} */ w) => (w && w.wk ? (w.wk === 'laser' ? w.heat : w.heat * (w.rate || 0)) : 0); return h(wl) + h(wr); }

// Aggregate the stats of a loadout. Pure; used by the garage and the runtime.
/** @param {HP.PartialLoadout} lo @returns {HP.Stats} */
export function computeStats(lo) {
  const st = /** @type {HP.Stats} */ (applyFrame(applySets(baseStats(lo)))); // applyFrame: the core's reactor and the weight perk (frame-data.js)
  st.pairing = seasonPairing(st.parts.ml, st.parts.mr);
  st.outfitDuo = outfitDuo(lo.hat, lo.flair);
  if (st.pairing) {
    switch (st.pairing.id) {
      case 'twin': st.cooling *= 1.1; st.spread *= 0.85; break;
      case 'wok': st.heatCap += 22; break;
      case 'rush': st.regen *= 1.14; break;
      case 'split': st.speed *= 1.06; st.lock *= 1.12; break;
      default: break;
    }
  }
  const mwl = modWeapon(st.parts.wl, st.parts.ml), mwr = modWeapon(st.parts.wr, st.parts.mr);
  st.dpsL = weaponDps(mwl) * (mwl.wk === 'blade' ? st.melee : st.rof);
  st.dpsR = weaponDps(mwr) * (mwr.wk === 'blade' ? st.melee : st.rof);
  st.heatUp = (mwl.wk === 'laser' ? mwl.heat : mwl.heat * (mwl.rate || 0) * (mwl.wk === 'blade' ? 1 : st.rof))
    + (mwr.wk === 'laser' ? mwr.heat : mwr.heat * (mwr.rate || 0) * (mwr.wk === 'blade' ? 1 : st.rof));
  // limb signatures that change a number on the sheet are applied here, so the hangar and the fight agree
  st.limbs = /** @type {HP.Stats['limbs']} */ ([st.parts.arms, st.parts.legs].map((p) => p && limbSig(p.id) && { id: p.id, ...limbSig(p.id) }).filter(Boolean));
  for (const s of st.limbs) {
    if (s.k === 'anchor') st.armor = Math.round(st.armor * 1.1);
    if (s.k === 'sidestep' && st.dash) st.dash = { ...st.dash, cost: st.dash.cost * (1 - s.v) };
  }
  const hs = st.parts.head && headSig(st.parts.head.id);
  if (hs) {
    st.headSig = { id: st.parts.head.id, ...hs };
    if (hs.k === 'packmaster') {
      st.backCdMul = (st.backCdMul || 1) * 0.9;
      st.backMul = (st.backMul || 1) * (1 + hs.v);
    }
  }
  if (st.radar > 48) st.rangeMul = (st.rangeMul || 1) * (1 + Math.min(0.08, (st.radar - 48) * 0.0022));
  return applyDefence(st);
}
/** @param {HP.PartialLoadout} lo */
function baseStats(lo) {
  const g = (/** @type {HP.Slot} */ s) => PARTS[lo[s] || ''] || PARTS[DEFAULT_LOADOUT[s]];
  const head = /** @type {HP.HeadPart} */ (g('head')), core = /** @type {HP.CorePart} */ (g('core')), arms = /** @type {HP.ArmsPart} */ (g('arms')), legs = /** @type {HP.LegsPart} */ (g('legs'));
  const wl = /** @type {HP.WeaponPart} */ (g('wl')), wr = /** @type {HP.WeaponPart} */ (g('wr')), bl = /** @type {HP.BackPart} */ (g('bl')), br = /** @type {HP.BackPart} */ (g('br')), back = bl;
  /** @type {Record<string, HP.Part>} */
  const ex = {}; for (const k of EXTRA_SLOTS) ex[k] = g(k);
  const all = [head, core, arms, legs, wl, wr, bl, br, ...Object.values(ex)];
  const cool = (bl.bk === 'cool' ? 1 : 0) + (br.bk === 'cool' ? 1 : 0);
  const armor = all.reduce((a, p) => a + (p.armor || 0), 0);
  const weight = all.reduce((a, p) => a + (p.weight || 0), 0);
  const power = all.reduce((a, p) => a + (p.power || 0), 0);
  const load = legs.load, powerOut = core.powerOut;
  const ratio = weight / load;
  const boost = (bl.bk === 'boost' ? 1 : 0) + (br.bk === 'boost' ? 1 : 0);
  // weight: light frames move a little better, it starts to tell from about 60%, and a frame may go out up to 115% full
  // at a steep cost. `overweight` still means "cannot deploy"; `overloaded` is the paid-for zone between 100% and the limit.
  const mob = mobility(ratio), wstate = loadState(ratio), loadMax = Math.round(load * LOAD.soft), over = Math.max(0, Math.min(1, (ratio - 1) / (LOAD.soft - 1)));
  const speed = legs.speed * mob * (boost ? Math.pow(1.1, boost) : 1);
  const d0 = (ex.dash.kind === 'dash' && ex.dash.dash) || legs.dash;
  const dashCd = ratio <= LOAD.light ? 1 : ratio <= 1 ? 1 + (ratio - LOAD.light) * 0.3 : 1.12 + over * 0.6; // 1 → 1.12 at full → 1.72 at the limit
  return {
    armor, weight, load, loadMax, power, powerOut,
    ratio, mob, wstate, overloaded: wstate === 'overloaded',
    overweight: weight > loadMax, overpower: power > powerOut,
    valid: weight <= loadMax && power <= powerOut,
    speed, accel: legs.accel * mob * mob, turn: legs.turn * Math.min(1.04, mob),
    dash: { ...d0, speed: d0.speed * (1 - 0.3 * over), cd: d0.cd * dashCd * (boost ? Math.pow(0.65, boost) : 1) },
    energy: core.energy, regen: core.regen * (1 + 0.25 * boost), cooling: core.cooling * (1 + 0.45 * cool), heatCap: core.heatCap + cool * 30,
    radar: head.radar, crit: head.crit, lock: head.lock,
    spread: head.spread * arms.spread, rof: arms.rof, melee: arms.melee,
    dpsL: weaponDps(modWeapon(wl, ex.ml)) * (wl.wk === 'blade' ? arms.melee : arms.rof),
    dpsR: weaponDps(modWeapon(wr, ex.mr)) * (wr.wk === 'blade' ? arms.melee : arms.rof),
    heatUp: pairHeat(modWeapon(wl, ex.ml), modWeapon(wr, ex.mr)) * arms.rof, // heat per second with both triggers held; compare with cooling
    parts: { head, core, arms, legs, wl, wr, bl, br, back, ...ex },
  };
}
