// @ts-check
// Per-head signature mechanics: one bespoke passive/reactive modifier per head, layered onto its OPTIC family.
// k = mechanic key run by game/framefx.js & game/player.js, v = strength, n = [market, war] title, d = [market, war] text.

/** @type {Record<string, { k: string, v: number, n: [string, string], d: [string, string] }>} */
export const HEAD_MECH = {
  // ---- starter & classic handcrafted heads ----
  head_std: { k: 'glare', v: 0.14, n: ['Folded Brim', 'Slit Glacis'], d: ['Tucks the brow down: servings coming from the front land 14% softer.', 'Sloped brow plate reduces frontal ranged damage taken by 14%.'] },
  head_radar: { k: 'nightwatch', v: 0.2, n: ['Supper Bell', 'Dish Sweep'], d: ['Pause for half a moment to widen your table map by 25%; marked guests take 20% more oomph.', 'Stationary 0.5 s widens radar by 25%; marked or pinged hostiles take +20% damage.'] },
  head_heavy: { k: 'glare', v: 0.2, n: ['Thick Lid', 'Casemate Brow'], d: ['Cast-iron rim turns frontal knocks aside: 20% softer from ahead.', 'Recessed visor dome cuts frontal ranged damage taken by 20%.'] },
  head_sniper: { k: 'farlead', v: 0.22, n: ['Monocle Loupe', 'Long-Focus Lens'], d: ['Beyond 16 paces, servings fly 20% brisker and land 22% harder.', 'Beyond 16 m, projectile velocity +20% and ranged damage +22%.'] },
  head_newt: { k: 'coolhead', v: 0.18, n: ['Broth Frills', 'Coolant Frill'], d: ['Below half spice you cool 18% faster; letting off steam steadies your hands for 3 s.', '+18% cooling below 50% heat; venting halves head spread for 3 s.'] },
  head_lobster: { k: 'periscope', v: 0.12, n: ['Tall Stalks', 'Periscope Stalks'], d: ['Raised eyes keep your aim steady on the move and add +12% sharp chance over counters.', 'Moving no longer widens head spread; +12% crit when firing on the move or over cover.'] },
  head_giraffe: { k: 'farlead', v: 0.24, n: ['Parfait Lookout', 'Masthead Sight'], d: ['Towering view: beyond 16 paces, servings zip 20% quicker and land 24% harder.', 'High masthead: beyond 16 m, projectile speed +20% and ranged damage +24%.'] },
  head_beaver: { k: 'packmaster', v: 0.22, n: ['Busy Lodge', 'Sapper Relay'], d: ['Helpers and shoulder garnishes give 22% more oomph, and packs ready 10% sooner.', '+22% output from sentries, drones and shoulder pods; -10% back cooldown.'] },
  head_axolotl: { k: 'coolhead', v: 0.22, n: ['Breezy Gills', 'Lateral Vents'], d: ['Feathery gills cool spice 22% faster below half, and puffing steam tightens scatter.', '+22% cooling below 50% heat; venting halves head spread for 3 s.'] },
  head_boar: { k: 'browbash', v: 55, n: ['Tusk Charge', 'Breacher Tusks'], d: ['Dashing past a guest marks them and sends a 55-oomph tusk thump ahead.', 'Dash pass marks nearby hostiles for 3.5 s and blasts a 55-damage forward shockwave.'] },
  head_cheetah: { k: 'firstbite', v: 0.36, n: ['First Taste', 'Snap Acquirer'], d: ['Your very first helping on a fresh guest lands 36% harder.', 'Opening hit against an undamaged hostile deals +36% damage.'] },
  head_capybara: { k: 'packmaster', v: 0.24, n: ['Calm Host', 'Fire-Team Hub'], d: ['Unbothered poise boosts helpers and garnishes by 24% and readies packs 10% sooner.', '+24% output from autonomous allies and shoulder pods; -10% back cooldown.'] },
  head_badger: { k: 'paintbeam', v: 0.2, n: ['Steady Snout', 'Bore Sight'], d: ['Point at a guest for a moment to guide pours and seekers in for +20% oomph.', '0.6 s aim dwell paints the hostile: +20% taken from beams, flames and homing rounds.'] },
  head_salamander: { k: 'statusfocus', v: 0.2, n: ['Crisp Palate', 'Thermal Rangefinder'], d: ['Seasoned or slowed guests take 20% more oomph and +8% sharp chance.', '+20% damage and +8% crit against status-afflicted or slowed hostiles.'] },
  head_basilisk: { k: 'splittrack', v: 0.16, n: ['Twin Pearls', 'Gorgon Split-Sight'], d: ['Serving two guests in quick turn speeds your hands 16% and steadies scatter.', 'Striking two separate hostiles within 2 s grants +16% fire rate and -25% spread.'] },
  head_owl: { k: 'nightwatch', v: 0.24, n: ['Perch Stare', 'Nightjar Array'], d: ['Stand or glide still for a breath to widen your table map and land 24% harder on ringed guests.', 'Stationary or gliding widens radar 25%; marked or pinged hostiles take +24% damage.'] },
  head_ram: { k: 'browbash', v: 62, n: ['Curled Horns', 'Battering Brow'], d: ['Dashing close past a guest marks them and rings out a 62-oomph horn bump.', 'Dash pass marks nearby hostiles and triggers a 62-damage forward ram shockwave.'] },
  head_frog: { k: 'periscope', v: 0.14, n: ['Pond Peepers', 'Hopper Domes'], d: ['High crown eyes hold steady while hopping or moving and add +14% sharp chance.', 'No moving head-spread penalty; +14% crit while dashing, hopping or moving.'] },
  head_rhino: { k: 'browbash', v: 68, n: ['Glazed Horn', 'Prow Horn'], d: ['Heavy horn dash marks close guests and bowls a 68-oomph thump ahead.', 'Dash pass marks nearby hostiles and unleashes a 68-damage armor-rattling shockwave.'] },
  head_rooster: { k: 'steamhowl', v: 0.18, n: ['Morning Crow', 'Klaxon Comb'], d: ['Running past half spice adds up to +18% sharp chance; puffing steam crows a clearing cone.', 'Above 50% heat gain up to +18% crit; manual vent blasts a 55-damage stagger cone.'] },
  head_shark: { k: 'firstbite', v: 0.34, n: ['Hungry Grin', 'Apex Nosecone'], d: ['Your opening bite on a fresh guest lands 34% harder.', 'First hit on an undamaged hostile deals +34% damage.'] },

  // ---- 28 generated species heads ----
  head_prawn: { k: 'periscope', v: 0.12, n: ['Whisker Feelers', 'Antenna Array'], d: ['Feelers steady your servings on the move and add +12% sharp chance.', 'Zero moving head-spread penalty; +12% crit while moving.'] },
  head_hamster: { k: 'steamhowl', v: 0.16, n: ['Puffed Cheeks', 'Overpressure Hood'], d: ['Warm cheeks build up to +16% sharp chance above half spice; puffing steam pops ahead.', 'Up to +16% crit above 50% heat; manual vent blasts a forward stagger cone.'] },
  head_goose: { k: 'farlead', v: 0.2, n: ['Long Neck', 'Elevated Sight'], d: ['Cranes high: beyond 16 paces, servings travel 20% quicker and land 20% harder.', 'Beyond 16 m, projectile velocity +20% and ranged damage +20%.'] },
  head_cobra: { k: 'statusfocus', v: 0.2, n: ['Flared Hood', 'Venom Optics'], d: ['Chilled, sticky or sizzling guests take 20% more oomph and +8% sharp chance.', '+20% damage and +8% crit against slowed or status-afflicted hostiles.'] },
  head_koala: { k: 'coolhead', v: 0.2, n: ['Leafy Ears', 'Baffle Ears'], d: ['Wide ears cool spice 20% faster below half; letting off steam steadies your aim.', '+20% cooling below 50% heat; venting halves head spread for 3 s.'] },
  head_gecko: { k: 'paintbeam', v: 0.18, n: ['Wide Blink', 'Salsa Painter'], d: ['Hold your gaze on a guest to guide pours and seekers in for +18% oomph.', '0.6 s aim dwell paints the hostile: +18% taken from streams and homing rounds.'] },
  head_penguin: { k: 'packmaster', v: 0.2, n: ['Head Waiter', 'Deck Officer'], d: ['Helpers and shoulder garnishes land 20% harder, and packs ready 10% sooner.', '+20% output from sentries, drones and shoulder pods; -10% back cooldown.'] },
  head_python: { k: 'splittrack', v: 0.15, n: ['Twisted Gaze', 'Coil Director'], d: ['Serving two guests in quick turn speeds your hands 15% and tightens scatter.', 'Hitting two separate hostiles within 2 s grants +15% fire rate and -25% spread.'] },
  head_crab: { k: 'periscope', v: 0.14, n: ['Pot-Rim Stalks', 'Turret Stalks'], d: ['Stalks peek cleanly on the move with steady scatter and +14% sharp chance.', 'No moving head-spread penalty; +14% crit while strafing or over cover.'] },
  head_porcupine: { k: 'steamhowl', v: 0.18, n: ['Popping Crest', 'Quill Vent'], d: ['Past half spice gain up to +18% sharp chance; puffing steam pops a clearing wave.', 'Up to +18% crit above 50% heat; manual vent blasts a forward stagger cone.'] },
  head_yeti: { k: 'frostgaze', v: 0.38, n: ['Brain Freeze', 'Glacier Visor'], d: ['Sharp hits and optic rings chill guests toward solid freeze.', 'Critical hits and optic marks inflict 0.38 chill toward freeze (3 s per hostile).'] },
  head_dodo: { k: 'splittrack', v: 0.16, n: ['Sprinkle Eyes', 'Twin Beak-Sight'], d: ['Sharing servings across two guests perks serving speed by 16% and steadies scatter.', 'Striking two separate hostiles within 2 s grants +16% fire rate and -25% spread.'] },
  head_hare: { k: 'splittrack', v: 0.18, n: ['Twitchy Ears', 'Swivel Ears'], d: ['Hopping your gaze between two guests speeds your hands 18% and tightens scatter.', 'Striking two separate hostiles within 2 s grants +18% fire rate and -25% spread.'] },
  head_mantis: { k: 'firstbite', v: 0.38, n: ['Compound Stare', 'Facet Lock'], d: ['Compound eyes spot the opening: first helping on a fresh guest lands 38% harder.', 'Opening hit on an undamaged hostile deals +38% damage.'] },
  head_caterpillar: { k: 'paintbeam', v: 0.2, n: ['Feeler Guide', 'Feeler Designator'], d: ['Steady feelers paint a guest after a moment for +20% stream and seeker oomph.', '0.6 s aim dwell paints the hostile: +20% taken from beams, flames and homing rounds.'] },
  head_chameleon: { k: 'statusfocus', v: 0.22, n: ['Swivel Turrets', 'Spectrum Sight'], d: ['Turret eyes spot seasoned guests for +22% oomph and +8% sharp chance.', '+22% damage and +8% crit against status-afflicted or slowed hostiles.'] },
  head_walrus: { k: 'glare', v: 0.18, n: ['Waffle Brow', 'Tusk Shield'], d: ['Broad tusked brow softens frontal knocks by 18%.', 'Heavy tusked face-plate cuts frontal ranged damage taken by 18%.'] },
  head_armadillo: { k: 'glare', v: 0.16, n: ['Pleated Cap', 'Banded Visor'], d: ['Layered pleats shrug off 16% of frontal servings.', 'Segmented brow bands cut frontal ranged damage taken by 16%.'] },
  head_lynx: { k: 'firstbite', v: 0.35, n: ['Ear Tufts', 'Predator Sight'], d: ['Tufted ears zero in: first helping on a fresh guest lands 35% harder.', 'Opening hit on an undamaged hostile deals +35% damage.'] },
  head_otter: { k: 'coolhead', v: 0.2, n: ['Sleek Whiskers', 'Slipstream Cowl'], d: ['Cool whiskers shed spice 20% faster below half and steady your hands on a vent.', '+20% cooling below 50% heat; venting halves head spread for 3 s.'] },
  head_sheep: { k: 'frostgaze', v: 0.34, n: ['Fluffy Curl', 'Static Fleece'], d: ['Sharp hits and optic rings leave guests chilled toward brain freeze.', 'Critical hits and optic marks inflict 0.34 chill toward freeze (3 s per hostile).'] },
  head_kraken: { k: 'nightwatch', v: 0.22, n: ['Deep Gaze', 'Abyssal Sonar'], d: ['Hold steady to widen your table map by 25% and land 22% harder on ringed guests.', 'Stationary 0.5 s widens radar 25%; marked or pinged hostiles take +22% damage.'] },
  head_fox: { k: 'nightwatch', v: 0.22, n: ['Sly Wink', 'Oracle Scanner'], d: ['Pause for a breath to widen your table map and land 22% harder on ringed guests.', 'Stationary 0.5 s widens radar 25%; marked or pinged hostiles take +22% damage.'] },
  head_mammoth: { k: 'packmaster', v: 0.26, n: ['Festival Crown', 'Colossus Command'], d: ['Grand presence rallies helpers and garnishes by 26% and readies packs 10% sooner.', '+26% output from autonomous allies and shoulder pods; -10% back cooldown.'] },
  head_golem: { k: 'glare', v: 0.2, n: ['Iced Brow', 'Slab Faceplate'], d: ['Square gingerbread slab softens frontal knocks by 20%.', 'Flat armoured faceplate cuts frontal ranged damage taken by 20%.'] },
  head_oyster: { k: 'coolhead', v: 0.24, n: ['Chilled Half-Shell', 'Cryo Valve-Hood'], d: ['Icy shell cools spice 24% faster below half; letting off steam steadies scatter.', '+24% cooling below 50% heat; venting halves head spread for 3 s.'] },
  head_goat: { k: 'browbash', v: 58, n: ['Trail Butt', 'Ibex Prongs'], d: ['Dashing past a guest marks them and sends a 58-oomph horn bump forward.', 'Dash pass marks nearby hostiles and triggers a 58-damage forward shockwave.'] },
  head_viper: { k: 'statusfocus', v: 0.24, n: ['Warm Sense', 'Pit-Viper Optics'], d: ['Senses seasoned or slowed guests for +24% oomph and +8% sharp chance.', '+24% damage and +8% crit against status-afflicted or slowed hostiles.'] },

  // ---- 12 standalone exotic appliance & creature-dish heads ----
  head_toque: { k: 'packmaster', v: 0.28, n: ['Head Chef', 'Conning Bridge'], d: ['Tall pleats rally helpers and garnishes by 28%, and packs ready 10% sooner.', '+28% output from autonomous allies and shoulder pods; -10% back cooldown.'] },
  head_kettle: { k: 'steamhowl', v: 0.22, n: ['Boiling Whistle', 'Klaxon Vent'], d: ['Above half spice gain up to +22% sharp chance; puffing steam whistles a clearing cone.', 'Up to +22% crit above 50% heat; manual vent blasts a 55-damage stagger cone.'] },
  head_cloche: { k: 'domeward', v: 68, n: ['Dutch Dome', 'Casemate Bell'], d: ['Raises a 68-point iron glaze every 12 s; cracking it bumps close crowds back.', 'Raises a 68-point dome ward every 12 s; breaking shoves nearby hostiles back.'] },
  head_espresso: { k: 'statusfocus', v: 0.25, n: ['Fresh Roast', 'FLIR Aperture'], d: ['Seasoned or slowed guests take 25% more oomph and +8% sharp chance.', '+25% damage and +8% crit against status-afflicted or slowed hostiles.'] },
  head_cruet: { k: 'splittrack', v: 0.2, n: ['Twin Shakers', 'Dual Directors'], d: ['Sharing servings across two guests perks hand speed by 20% and steadies scatter.', 'Hitting two separate hostiles within 2 s grants +20% fire rate and -25% spread.'] },
  head_brulee: { k: 'paintbeam', v: 0.24, n: ['Caramel Glaze', 'Ruby Painter'], d: ['Hold your gaze on a guest to guide pours and seekers in for +24% oomph.', '0.6 s aim dwell paints the hostile: +24% taken from beams, flames and homing rounds.'] },
  head_colander: { k: 'nightwatch', v: 0.25, n: ['Strainer Sweep', 'AWACS Rotodome'], d: ['Pause for a breath to widen your table map by 25% and land 25% harder on ringed guests.', 'Stationary 0.5 s widens radar 25%; marked or pinged hostiles take +25% damage.'] },
  head_sorbet: { k: 'frostgaze', v: 0.44, n: ['Sorbet Spire', 'Sub-Zero Lens'], d: ['Sharp hits and optic rings chill guests briskly toward brain freeze.', 'Critical hits and optic marks inflict 0.44 chill toward freeze (3 s per hostile).'] },
  head_angler: { k: 'firstbite', v: 0.4, n: ['Glowing Pearl', 'Abyssal Lure'], d: ['Dangling pearl draws eyes in: first helping on a fresh guest lands 40% harder.', 'Opening hit against an undamaged hostile deals +40% damage.'] },
  head_hammer: { k: 'periscope', v: 0.16, n: ['Wide Wingtips', 'Coincidence Bar'], d: ['Outboard eyes hold scatter steady on the move and add +16% sharp chance.', 'Zero moving head-spread penalty; +16% crit while moving or strafing.'] },
  head_toucan: { k: 'farlead', v: 0.26, n: ['Flaky Bill', 'Radome Prow'], d: ['Long crescent bill: beyond 16 paces, servings zip 20% quicker and land 26% harder.', 'Beyond 16 m, projectile velocity +20% and ranged damage +26%.'] },
  head_triceratops: { k: 'browbash', v: 75, n: ['Three-Horn Rush', 'Gun-Shield Charge'], d: ['Dashing close past a guest marks them and bowls a 75-oomph three-horn thump ahead.', 'Dash pass marks nearby hostiles and unleashes a 75-damage forward shockwave.'] },
};

/** @param {string} id */
export const headSig = (id) => HEAD_MECH[id] || null;

/** @param {string} id @param {number} [ti] */
export function headSigText(id, ti = 1) {
  const s = HEAD_MECH[id];
  return s ? `${s.n[ti]}: ${s.d[ti]}` : '';
}
