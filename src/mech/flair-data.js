// @ts-check
// Wardrobe & Table Presence catalogue: shoulder-pole Banners (`flair`), head-mounted Hats (`hat`),
// milestone Trophy unlocks (`TROPHY_STYLE`), and Signature Outfit Duos (`OUTFIT_DUOS`).
// Zero weight and zero power draw so players never sacrifice combat performance for self-expression;
// carries kinetic 3D physics, world/bystander reactions, and milestone trophy unlocks.

/** @param {string} id @param {HP.PartKind} kind @param {HP.Pair} cozy @param {HP.Pair} horror @param {number} price @param {Record<string, any>} [o] @returns {HP.Part} */
const F = (id, kind, cozy, horror, price, o = {}) => /** @type {HP.Part} */ ({ id, kind, name: [cozy[0], horror[0]], desc: [cozy[1], horror[1]], price, ...o });

/** Milestone trophy unlocks awarded automatically in addition to being available in the wardrobe catalogue. */
export const TROPHY_STYLE = {
  m5: { id: 'f_tabs_headphones', note: ['Tabs slipped you a spare pair of ear-cups!', 'ISSUED: C3 COMMS RIG'] },
  rival: { id: 'f_viking_croissant', note: ['Picked up the Sleepwalker’s flaky horns!', 'SALVAGED: RAIDER CREST'] },
  flawless: { id: 'f_halo_donut', note: ['Spotless apron! Earned the Glazed Halo.', 'FLAWLESS SORTIE // IFF HALO UNLOCKED'] },
  par: { id: 'f_sombrero_taco', note: ['Served piping hot! Earned the Fiesta Sombrero.', 'UNDER PAR // SUN-SHIELD BRIM UNLOCKED'] },
  cards: { id: 'f_captain_cap', note: ['Ten challenge cards done! Earned the Ferry Cap.', '10 CARDS // OFFICER CAP UNLOCKED'] },
  second: { id: 'f_gold_toque', note: ['Second service cleared! Earned the Master Toque.', 'SECOND TOUR // AEGIS LAURELS UNLOCKED'] },
  unshaken: { id: 'h_dish_stack', note: ['Never dropped a single plate! Earned the Busboy’s Tower.', 'ZERO STAGGERS // MUNITIONS CADDY UNLOCKED'] },
  clutch: { id: 'h_skewer_gag', note: ['Walked away from a close call! Earned the Kebab Gag-Band.', 'CRITICAL SURVIVAL // SABOT GAG-ROD UNLOCKED'] },
  harbour: { id: 'h_pirate_tricorne', note: ['Three harbour side-errands done! Earned the Corsair Tricorne.', '3 MARITIME SECONDARIES // PRIVATEER HAT UNLOCKED'] },
  wake5: { id: 'h_nightcap', note: ['Roused five snoozing head chefs! Earned the Sleepy Nightcap.', '5 MINI-BOSSES DOWN // STANDBY COWL UNLOCKED'] },
  coolspicy: { id: 'h_candelabra', note: ['Spicy order with zero boil-overs! Earned the Banquet Chandelier.', 'VETERAN ZERO-OVERHEAT // JACOB’S CROWN UNLOCKED'] },
  chargers: { id: 'f_hussar_wings', note: ['Tamed the rowdiest rush! Earned the Skewer Plume Wings.', 'HEAVY BREACH // HUSSAR VANE RACK UNLOCKED'] },
  cards5: { id: 'f_tube_man', note: ['Five challenge cards cleared! Earned the Wacky Tube Chef.', '5 CARDS // FLAILING DECOY SOCK UNLOCKED'] },
  fortune: { id: 'f_fortune_cat', note: ['Ten thousand in the jar! Earned the Maneki-Neko Shrine.', '10K SALVAGE // AUTO-SALUTE TOTEM UNLOCKED'] },
  spicyboss: { id: 'f_vip_arrow', note: ['Topped a head chef on Spicy! Earned the VIP CHEF Marquee.', 'VETERAN BOSS CLEAR // PRIMARY VECTOR UNLOCKED'] },
  firsttour: { id: 'f_cider_magnum', note: ['Full ten-course menu served! Earned the Celebration Magnum.', 'FIRST TOUR COMPLETE // PURGE CHAMPAGNE UNLOCKED'] },
};

/** Named Signature Outfit Duos unlocked when wearing a thematic (`hat`, `flair`) pair.
 * @type {Array<{ id: string, hat: string, flair: string, n: [string, string], d: [string, string] }>} */
export const OUTFIT_DUOS = [
  { id: 'cosmic', hat: 'h_boba_dome', flair: 'f_ufo_cloche', n: ['Cosmic Takeout', 'ORBITAL RECON'], d: ['Bubble helmet and flying pie-tin saucer humming on the same wavelength!', 'Bio-dome and tethered saucer operating in synchronized telemetry.'] },
  { id: 'strainer', hat: 'h_colander', flair: 'f_sashimono', n: ['Sir Strainer', 'IRON VANGUARD'], d: ['Pasta-pot chivalry with a towering house menu banner!', 'Siege bascinet paired with a full-height legion standard.'] },
  { id: 'diner', hat: 'h_dimmadome', flair: 'f_neon_open', n: ['All-Night Diner', 'HIGHWAY BEACON'], d: ['Sky-high waffle brim and buzzing neon — open twenty-four hours!', 'High-gain marshal brim paired with a live matrix signboard.'] },
  { id: 'funfair', hat: 'h_propeller', flair: 'f_ferris_wheel', n: ['Funfair Day Out', 'GYRO CARNIVAL'], d: ['Whirring beanie spoon and spinning cupcake wheel in perpetual motion!', 'Coaxial rotor cap synchronized with a six-pod ordnance carousel.'] },
  { id: 'cheftable', hat: 'f_gold_toque', flair: 'f_cider_magnum', n: ['Chef’s Table', 'GRAND REVIEW'], d: ['Executive gold braid and a chilled magnum ready to pop!', 'Aegis laurels paired with a pressurized ceremony rig.'] },
  { id: 'bathfleet', hat: 'h_pirate_tricorne', flair: 'f_rubber_duck', n: ['Tub Admiral', 'BUOY FLOTILLA'], d: ['Perched marzipan parrot and a fearless giant squeaky duck!', 'Privateer tricorne paired with an armoured sonar decoy buoy.'] },
  { id: 'festival', hat: 'h_lion_mane', flair: 'f_torii_gong', n: ['Parade Headliner', 'SHOCK PROCESSION'], d: ['Bouncing lion eyes and a booming brass gong arch!', 'Guardian beast mask paired with an acoustic shock-gong gantry.'] },
  { id: 'rockabilly', hat: 'h_pompadour', flair: 'f_gramophone', n: ['Jukebox Hero', 'ACOUSTIC ACE'], d: ['Glossy croissant quiff bouncing to a giant brass horn!', 'Supersonic nose fairing paired with a beat-synced loudspeaker horn.'] },
  { id: 'sleepover', hat: 'h_nightcap', flair: 'f_ghost_napkin', n: ['Midnight Snack', 'NIGHT WATCH'], d: ['Drooping flannel nightcap and a friendly floating napkin!', 'Standby cowl accompanied by a hovering stealth-scrim drone.'] },
  { id: 'gelato', hat: 'h_scoop_tower', flair: 'f_awning', n: ['Sundae Cart', 'CRYO CANOPY'], d: ['Three teetering scoops shaded under a striped café awning!', 'Triple cryo-stack shielded beneath a command sun-canopy.'] },
  { id: 'seafood', hat: 'h_crab_mascot', flair: 'f_antenna', n: ['Catch of the Day', 'SONAR TRAWLER'], d: ['Snipping boil-pot crab and a twitching bobber rod!', 'Salvage-claw symbiote paired with a cache-sensing whip aerial.'] },
  { id: 'carnival', hat: 'h_jester_bells', flair: 'f_tube_man', n: ['Grand Opening!', 'CHAFF CIRCUS'], d: ['Jingly dumpling horns and a wildly flailing tube chef!', 'Tri-lobe decoy hood paired with an erratic airfield sock.'] },
];

/** Resolve the active Signature Outfit Duo for (`hatId`, `flairId`), or `null` when unmatched.
 * @param {string | null | undefined} hatId @param {string | null | undefined} flairId */
export function outfitDuo(hatId, flairId) {
  if (!hatId || !flairId || hatId === 'h_none' || flairId === 'f_none') return null;
  for (let i = 0; i < OUTFIT_DUOS.length; i++) {
    const d = OUTFIT_DUOS[i];
    if (d.hat === hatId && d.flair === flairId) return d;
  }
  return null;
}

/** @type {HP.Part[]} */
export const FLAIR_PARTS = [
  F('f_none', 'flair', ['No Banner', 'Keeping your shoulders clear.'], ['No Pennant', 'Nothing mounted on the mast.'], 0),
  // Classic 9 shoulder-pole banners (with articulated movers)
  F('f_flag', 'flair', ['Stall Flag', 'Flies your stall colours and ripples briskly when you scamper.'], ['Unit Colours', 'Guidon pennant in your accent trim; snaps taut at speed.'], 300, { fl: 'flag' }),
  F('f_balloon', 'flair', ['Balloon', 'Bobs cheerfully on a string. Do not let go.'], ['Sensor Balloon', 'Tethered aerostat float that sways with chassis motion.'], 300, { fl: 'balloon' }),
  F('f_lantern', 'flair', ['Paper Lantern', 'Swings warmly from a bamboo arm to light the way home.'], ['Running Light', 'Gimballed mast lamp that swings on turns and glows hotter under load.'], 300, { fl: 'lantern' }),
  F('f_pennants', 'flair', ['Bunting', 'A string of festival triangles — your helpers match the mood!'], ['Signal Pennants', 'Four-flag hoist along a whip mast; squadmates echo its trim.'], 300, { fl: 'pennants' }),
  F('f_windmill', 'flair', ['Pinwheel', 'Whirs faster and faster the quicker you dash about!'], ['Anemometer Vane', 'Four-blade rotor mast that spins in proportion to ground speed.'], 300, { fl: 'windmill' }),
  F('f_antenna', 'flair', ['Fishing Rod', 'Dangles a painted bobber — twitches when a hidden treat is nearby!'], ['Whip Aerial', 'Flexible whip antenna whose tip strobe dips near caches and side goals.'], 350, { fl: 'antenna' }),
  F('f_bow', 'flair', ['Ribbon Bow', 'Tied on with care by somebody fond of you.'], ['Marker Panel', 'High-visibility recognition panel mounted behind the shoulder.'], 300, { fl: 'bow' }),
  F('f_heart', 'flair', ['Heart Balloon', 'From an admirer at stall six. Floats lightly on its tether.'], ['Strobe Beacon', 'Caged locator strobe on a spring mast.'], 300, { fl: 'heart' }),
  F('f_posy', 'flair', ['Fresh Posy', 'Picked this morning and wrapped in baking paper.'], ['Aerial Cluster', 'Quad-whip telemetry bundle behind the collar.'], 300, { fl: 'posy' }),
  // First wave of 8 kinetic & reactive banners
  F('f_kite', 'flair', ['Carp Streamer', 'A bright festival windsock that streams horizontal when you sprint!'], ['Windsock Mast', 'Articulated range windsock that levels out into the slipstream.'], 350, { fl: 'kite' }),
  F('f_signboard', 'flair', ['Today’s Special', 'A swinging little chalkboard that chalks up a star for every four diners served!'], ['Tally Slate', 'Hanging slate mast that lights a tally pip every four takedowns.'], 400, { fl: 'signboard' }),
  F('f_kettle_charm', 'flair', ['Mini Teapot', 'A tiny copper pot on a chain — puffs a happy cloud whenever you cool off!'], ['Coolant Flask', 'Suspended brass ampoule that vents a vapour wisp on manual purge.'], 350, { fl: 'kettle' }),
  F('f_windchime', 'flair', ['Glass Windchime', 'Frosted glass chimes and a paper slip dancing in the draught.'], ['Resonator Rods', 'Suspended tuning rods that sway and glisten with chassis stride.'], 350, { fl: 'chime' }),
  F('f_balloon_dog', 'flair', ['Balloon Poodle', 'Twisted squeaky party poodle bobbing proudly above the bustle.'], ['Decoy Float', 'Inflatable corner-reflector hound tethered above the pack rack.'], 400, { fl: 'dog' }),
  F('f_sparkler', 'flair', ['Cake Sparkler', 'Fizzes with golden party stars — and pops an extra cheer when a big order finishes!'], ['Magnesium Wand', 'Continuous fizzing signal wand on a wire mast.'], 450, { fl: 'sparkler' }),
  F('f_ladle_cross', 'flair', ['Crossed Spoons', 'Two seasoned wooden tasting spoons strapped like a coat of arms.'], ['Pioneer Tools', 'Crossed entrenching spade and mattock strapped to a short standard.'], 350, { fl: 'spoons' }),
  F('f_takeout_stack', 'flair', ['Bento Tower', 'Three enamel tiffin tins tied in a gingham knot, swinging together.'], ['Ration Stack', 'Three latched field canisters slung from a cargo hook.'], 400, { fl: 'takeout' }),
  // Family A — Grand Back-Standards, Wings & Gantries
  F('f_sashimono', 'flair', ['Grand Menu Sashimono', 'A towering lacquered menu banner that ripples proudly overhead while your helpers fly matching pennants!'], ['Legion Sashimono', 'Full-height vertical battle standard with illuminated chevrons; wingmates mirror its colours.'], 500, { fl: 'sashimono' }),
  F('f_hussar_wings', 'flair', ['Skewer Plume Wings', 'Twin sweeping bamboo arches lined with bright party feathers that flare wide on every dash!'], ['Hussar Vane Rack', 'Twin curved dorsal arches lined with whistling aero-slats that splay wide on boost.'], 550, { fl: 'hussar', trophy: 'chargers' }),
  F('f_peacock_fan', 'flair', ['Sunburst Palm Fan', 'A giant pleated festival fan behind your shoulders that snaps wide open when the rush starts!'], ['Petal Radar Array', 'Five-petal folding dish fan that opens into a full semicircle under load.'], 500, { fl: 'peacock' }),
  F('f_torii_gong', 'flair', ['Festival Gong Arch', 'A vermilion arch carrying a gleaming brass gong — its padded mallet clangs home on big stops and lid-pops!'], ['Shock-Gong Gantry', 'Twin-post gantry suspending a heavy acoustic plate struck by a swinging striker on guard-breaks.'], 550, { fl: 'gong' }),
  F('f_awning', 'flair', ['Gelato Cart Awning', 'A striped café canopy tilted jauntily overhead with bouncing scalloped tassels!'], ['Command Sun-Canopy', 'Canted armoured sun-canopy on spring struts with tactical fringe valence.'], 450, { fl: 'awning' }),
  // Family B — Whirring Fairground & Street-Stall Contraptions
  F('f_neon_open', 'flair', ['Neon OPEN Sign', 'Buzzing pink-and-gold diner tubes with a chasing arrow that flashes twice as fast when things run spicy!'], ['Hazard Matrix Sign', 'Caged industrial signboard whose directional chevron strobes faster at high heat.'], 500, { fl: 'neon' }),
  F('f_ferris_wheel', 'flair', ['Cupcake Ferris Wheel', 'A revolving miniature fairground wheel with six little pastel cupcake gondolas staying upright!'], ['Ordnance Carousel', 'Rotating six-arm loader wheel with counter-balanced swinging canister pods.'], 600, { fl: 'ferris' }),
  F('f_shawarma', 'flair', ['Sizzling Doner Spit', 'A tall rotisserie slowly turning a golden pineapple-and-roast cone that crackles when your stove runs hot!'], ['Plasma-Core Spit', 'Vertical caged rig rotating an amber fuel core that sheds sparks at high thermal load.'], 500, { fl: 'shawarma' }),
  F('f_gramophone', 'flair', ['Brass Gramophone', 'An enormous morning-glory brass horn over a spinning biscuit record, pulsing in time with the band!'], ['Psy-Ops Megaphone', 'Oversized flared acoustic projector horn that throbs on the cadence beat.'], 550, { fl: 'gramophone' }),
  F('f_candy_pole', 'flair', ['Patisserie Twist Pole', 'A glass-domed sweet-shop cylinder spinning an endless peppermint swirl faster as you trot!'], ['Helix Strobe Mast', 'Caged rotating amber-and-black hazard helix driven by ground velocity.'], 400, { fl: 'candypole' }),
  // Family C — Oversized Floats, Airships & Wacky Inflatables
  F('f_tube_man', 'flair', ['Wacky Tube Chef', 'A tall three-jointed inflatable chef in a tiny toque flailing its noodle arms wildly in the breeze!'], ['Flailing Decoy Sock', 'Three-segment high-visibility airfield tube sock whipping erratically over a blower base.'], 550, { fl: 'tubeman', trophy: 'cards5' }),
  F('f_blimp', 'flair', ['Croissant Dirigible', 'A chubby golden pastry airship banking through turns overhead with a whirring tail prop!'], ['Barrage Blimp', 'Tethered silver aerostat dirigible with tail stabilizers and a spinning stern rotor.'], 600, { fl: 'blimp' }),
  F('f_balloon_bunch', 'flair', ['Carnival Bouquet', 'Seven oversized party balloons jostling at staggered heights — popping confetti when the order is won!'], ['Calibration Cluster', 'Seven metallic radar-calibration spheres tethered in a high-altitude cluster.'], 450, { fl: 'bunch' }),
  F('f_cloud_mobile', 'flair', ['Pastry Mobile', 'A balanced brass mobile twirling a smiling sun-cookie, meringue clouds, and sugar raindrops!'], ['Orbital Gimbal', 'Two-tier counter-rotating calibration mobile with balanced sensor rings.'], 450, { fl: 'mobile' }),
  F('f_ufo_cloche', 'flair', ['Pie-Tin UFO', 'A wobbling silver pie-tin flying saucer with a mint-jelly dome and a glowing beam underneath!'], ['Tethered Recon Disc', 'Hovering saucer drone with rotating rim strobes that speed up near elites.'], 550, { fl: 'ufo' }),
  // Family D — Companion Floats & Interactive Mascots
  F('f_ghost_napkin', 'flair', ['Sheet-Ghost Napkin', 'An adorable floating table-napkin ghost bobbing beside your shoulder and twirling happily on big clears!'], ['Spectre Scrim Drone', 'Draped stealth-cloth micro-drone with twin cyan optics banking alongside the collar.'], 500, { fl: 'ghost' }),
  F('f_rubber_duck', 'flair', ['Giant Bath Duck', 'A huge squeaky yellow bath duck in a bubbly saucer that bobs twice as fast through puddles!'], ['Sonar Duck Buoy', 'Heavy yellow naval transducer buoy that pitches rapidly across wet ground.'], 450, { fl: 'duck' }),
  F('f_toast_pop', 'flair', ['Pop-Up Toaster', 'A gleaming chrome two-slice toaster that launches twin golden slices skyward whenever you hop!'], ['Flare Ejector Box', 'Twin-slot indicator cassette that pops glowing signal cartridges upward on dash.'], 500, { fl: 'toaster' }),
  F('f_fortune_cat', 'flair', ['Maneki-Neko Shrine', 'A chubby porcelain lucky cat waving its paw — and beckoning twice as fast while coins roll in!'], ['Auto-Salute Totem', 'Brushed-steel lucky automaton whose articulated arm cycles faster during salvage pickup.'], 550, { fl: 'fortunecat', trophy: 'fortune' }),
  F('f_rooster_vane', 'flair', ['Copper Weathercock', 'A proud gilded rooster weathervane that turns like a real compass toward the next big errand!'], ['Objective Compass', 'Gimballed vector arrow on a cross-mast that tracks the active objective bearing.'], 500, { fl: 'rooster' }),
  // Family E — Flowing Wake Ribbons, Festoons & Celebration Props
  F('f_ribbon_tails', 'flair', ['Gymnast Silk Ribbons', 'Twin long satin streamers carving sweeping S-curves behind both shoulders as you dance about!'], ['Flight-Tag Streamers', 'Twin long crimson stencil streamers whipping in chained sine waves behind the pack.'], 500, { fl: 'ribbons' }),
  F('f_chili_ristra', 'flair', ['Chili & Garlic Garland', 'A heavy rustic yoke draped with fourteen glossy red chilies and plump garlic bulbs!'], ['Belt-Fed Festoon', 'Curved shoulder yoke draped with heavy brass dummy cartridges and cooling cells.'], 400, { fl: 'ristra' }),
  F('f_vip_arrow', 'flair', ['VIP CHEF Marquee', 'A giant bulb-lit carnival arrow arched high overhead pointing straight down at your own head!'], ['PRIMARY Vector', 'Flashing amber marquee chevron pointing straight down at your own optic block.'], 550, { fl: 'viparrow', trophy: 'spicyboss' }),
  F('f_cider_magnum', 'flair', ['Celebration Magnum', 'An oversized green-and-gold sparkling cider bottle in an ice bucket — pops golden fizz when the order is won!'], ['Purge Champagne Rig', 'Gold-anodized celebration cylinder in a shock cradle that vents golden sparks on victory.'], 650, { fl: 'magnum', trophy: 'firsttour' }),
];

/** @type {HP.Part[]} */
export const HAT_PARTS = [
  F('h_none', 'hat', ['Bare Head', 'Letting the breeze ruffle your ears.'], ['No Headgear', 'Standard bare optic housing.'], 0),
  // Classic 6 headwear items (kept with legacy `f_*` IDs so existing saves keep ownership seamlessly)
  F('f_straw', 'hat', ['Straw Hat', 'Wide woven sun-brim with a bright ribbon band.'], ['Recon Brim', 'Wide-brim sensor sun-shield with twin rim aerials.'], 300, { wear: 'straw' }),
  F('f_beret', 'hat', ['Beret & Kerchief', 'Jaunty tilted felt beret paired with a knotted neck kerchief.'], ['Spec-Ops Beret', 'Tilted beret with unit flash and armoured throat gorget.'], 300, { wear: 'beret' }),
  F('f_bobble', 'hat', ['Bobble & Scarf', 'Chunky ribbed knit cap with a bouncy pom-pom and a long striped scarf.'], ['Arctic Hood', 'Insulated cold-weather cowl with ear-cans, beacon pip, and thermal wrap.'], 350, { wear: 'bobble' }),
  F('f_chef', 'hat', ['Chef Hat', 'Tall pleated linen toque and red neckerchief — entirely earned.'], ['Radome Shako', 'Tall cylindrical sensor shako with vertical cooling louvers.'], 350, { wear: 'chef' }),
  F('f_scarf', 'hat', ['Long Scarf', 'Cosy striped knit scarf trailing behind you in the breeze.'], ['Collar Shroud', 'Ribbed dust collar with twin trailing ballistic cloth tails.'], 300, { wear: 'scarf' }),
  F('f_crown', 'hat', ['Paper Crown', 'From a party cracker. Wear it proudly all day long.'], ['Command Coronet', 'Multi-prong PRIME command ring with illuminated rank pips.'], 400, { wear: 'crown' }),
  // First wave of 8 Trophy & Thematic Hats
  F('f_tabs_headphones', 'hat', ['Cat Headset', 'Oversized cushioned studio ear-cups with perky little cat ears — just like Tabs!'], ['C3 Comms Rig', 'Heavy over-dome acoustic ear-cups with dual whip aerials and mic boom.'], 500, { wear: 'headphones', trophy: 'm5' }),
  F('f_viking_croissant', 'hat', ['Pastry Horns', 'Buttery curved croissant horns flanking a braided brioche cap!'], ['Raider Crest', 'Riveted iron brow-band flanked by twin curved salvage horns.'], 500, { wear: 'viking', trophy: 'rival' }),
  F('f_tea_towel_head', 'hat', ['Knotted Bandana', 'Crisp kitchen bandana tied smartly at the back with fluttering tails.'], ['Field Bandana', 'Rolled olive-drab brow wrap knotted behind the casing.'], 350, { wear: 'bandana' }),
  F('f_halo_donut', 'hat', ['Glazed Halo', 'A pink-iced sprinkle ring perched on a brass wire clip!'], ['IFF Halo', 'Illuminated cyan identification ring on a dorsal mast clip.'], 550, { wear: 'halo', trophy: 'flawless' }),
  F('f_eyepatch_spoon', 'hat', ['Tasting Spoon', 'Brow strap holding a gleaming brass tasting spoon angled at the ready.'], ['Optic Loupe', 'Precision jeweller’s rangefinder loupe clamped across the brow.'], 400, { wear: 'loupe' }),
  F('f_sombrero_taco', 'hat', ['Fiesta Sombrero', 'Wide toasted-corn brim trimmed all round with cheerful red pom-poms!'], ['Sun-Shield Dish', 'Broad desert radar parasol brim studded with perimeter emitters.'], 500, { wear: 'sombrero', trophy: 'par' }),
  F('f_captain_cap', 'hat', ['Ferry Cap', 'Crisp white harbourmaster cap with a gold braid peak.'], ['Officer Cap', 'High-crowned dress peaked cap with brass visor trim.'], 500, { wear: 'captain', trophy: 'cards' }),
  F('f_gold_toque', 'hat', ['Master Toque', 'Towering executive toque ringed in gleaming golden braid!'], ['Aegis Laurels', 'Twin gold-anodized titanium laurel arcs crowning the optic block.'], 650, { wear: 'laurels', trophy: 'second' }),
  // Family A — Sky-High Wobble Towers
  F('h_scoop_tower', 'hat', ['Triple-Scoop Sundae', 'Three giant teetering scoops crowned with an upside-down waffle cone that wobbles round every corner!'], ['Cryo-Stack Tower', 'Three stacked liquid-nitrogen spheres topped with a tilted pressure gauge that sways on turns.'], 450, { wear: 'scooptower' }),
  F('h_dimmadome', 'hat', ['Ten-Gallon Waffle', 'An absurdly tall stove-pipe crown rising from a curled Belgian-waffle brim with a butter buckle!'], ['High-Gain Stetson', 'Sky-high range-marshal brimmed crown lined with twin vertical phased-array strips.'], 500, { wear: 'dimmadome' }),
  F('h_jelly_crown', 'hat', ['Jumbo Jelly Mould', 'An enormous fluted emerald jelly tower topped with cream that squashes and jiggles on every hop!'], ['Gel-Dampener Dome', 'Tall translucent shock-gel bundt dome that compresses and rebounds on hard landings.'], 450, { wear: 'jellycrown' }),
  F('h_dish_stack', 'hat', ['Busboy’s Tower', 'Nine leaning café plates and an upside-down teacup balanced sky-high without spilling a drop!'], ['Munitions Caddy', 'Precarious tall stack of drum canisters and latched ration tins strapped to a brow rack.'], 550, { wear: 'dishstack', trophy: 'unshaken' }),
  F('h_wizard_cone', 'hat', ['Sugar-Cone Wizard', 'A crooked wide-brim waffle wizard cone dangling a golden star biscuit that glitters on big specials!'], ['EW Witch-Spire', 'Bent-tip stealth cone helm dangling a glowing cyan prism that flares on system specials.'], 500, { wear: 'wizardcone' }),
  // Family B — Kinetic & Slapstick Contraptions
  F('h_propeller', 'hat', ['Pinwheel Beanie', 'A candy-striped beanie with an oversized wooden-spoon propeller that blurs into a spin as you zoom!'], ['Rotor Skullcap', 'Armoured flight skullcap topped with a coaxial micro-rotor driven by chassis speed.'], 400, { wear: 'propeller' }),
  F('h_ramen_bowl', 'hat', ['Sloshing Ramen Tub', 'A huge noodle bowl wider than your head with egg halves, fishcake, chopsticks, and tilting broth!'], ['Coolant Sump Basin', 'Wide open-top coolant basin with glowing fluid level and twin angled control rods.'], 500, { wear: 'ramenbowl' }),
  F('h_skewer_gag', 'hat', ['Kebab-Through-Head', 'A slapstick barbecue skewer headband appearing to pass right through both ears with pepper and pineapple!'], ['Sabot Gag-Rod', 'Range-humour bracket clamping a dummy dart nose and tail-fin assembly across both temples.'], 500, { wear: 'skewergag', trophy: 'clutch' }),
  F('h_kettle_helm', 'hat', ['Whistling Teapot', 'A giant rotund red kettle over your head whose brass lid clatters up and down when things run spicy!'], ['Boiler Pot-Helm', 'Riveted iron cauldron helm whose top valve lid chatters rapidly above sixty-five percent heat.'], 450, { wear: 'kettlehelm' }),
  F('h_cuckoo_box', 'hat', ['Cuckoo Timer House', 'A little wooden chalet clock on your brow that springs a tiny pastry bird out when a head chef goes home!'], ['Ordnance Timer Loft', 'Mechanical fuse-clock housing that springs a target drone out on elite takedowns.'], 550, { wear: 'cuckoobox' }),
  // Family C — Theatrical, Heroic & Flamboyant Silhouettes
  F('h_colander', 'hat', ['Colander Knight', 'An upside-down steel pasta strainer with ear handles and a slotted spatula visor that snaps down in a rush!'], ['Siege Bascinet', 'Perforated trench bascinet with side grab-loops and a hinged blast visor that drops under alert.'], 450, { wear: 'colander' }),
  F('h_pirate_tricorne', 'hat', ['Corsair Tricorne', 'A sweeping dark-cocoa tricorne with gold braid and a bright marzipan parrot flapping on the brim!'], ['Privateer Hat', 'Wide naval tricorne housing with a perched micro-spotter owl drone that flaps on streaks.'], 550, { wear: 'tricorne', trophy: 'harbour' }),
  F('h_lion_mane', 'hat', ['Festival Lion Hood', 'An exuberant parade-lion crest with giant springy pom-pom eyeballs and curly noodle curls!'], ['Foo-Guard Mask', 'Ornate guardian-beast brow crest with spring-mounted twin optics and swept ear-vanes.'], 600, { wear: 'lionmane' }),
  F('h_pompadour', 'hat', ['Croissant Pompadour', 'A comically huge golden-glazed rockabilly quiff jutting half a metre ahead over cool shades!'], ['Supersonic Quiff', 'Swept gunmetal nose-cone fairing projecting forward above wrap-around visor shades.'], 450, { wear: 'pompadour' }),
  F('h_jester_bells', 'hat', ['Fool’s Dumpling Cap', 'Three floppy pastel pastry horns curling wide in every direction, each finished with a golden bell!'], ['Tri-Lobe Chaff Hood', 'Three flexible decoy lobes splayed wide and capped with glowing resonator spheres.'], 500, { wear: 'jester' }),
  // Family D — Full-Head Domes & Adventure Helmets
  F('h_boba_dome', 'hat', ['Bubble-Tea Astronaut', 'A giant clear bubble helmet with dark tapioca pearls swirling inside and a jumbo striped straw on top!'], ['Deep-Dive Bio-Dome', 'Pressurized translucent diving bell with snorkel valve and orbiting telemetry motes inside.'], 600, { wear: 'bobadome' }),
  F('h_melon_rind', 'hat', ['Carved Watermelon', 'A hollowed striped watermelon half worn jauntily askew — knocks crooked on big bumps before wiggling straight!'], ['Ragged Scrim Pot', 'Oversized dented infantry pot-helm in chunky camo scrim that tilts on heavy impacts.'], 350, { wear: 'melonrind' }),
  F('h_aviator_ace', 'hat', ['Barnstormer Cap', 'Vintage flying leather cap with giant brass goggles and ear-flaps that lift horizontal at a sprint!'], ['Interceptor Helm', 'High-altitude flight helm with quad night-optic tubes and hinged side-flaps.'], 450, { wear: 'aviator' }),
  F('h_safari_pith', 'hat', ['Botanist Pith Helm', 'Chunky cork explorer helmet with a herb sprig and a little sugar butterfly fluttering circles overhead!'], ['Surveyor Dome', 'Domed geological sensor helmet with a tiny scanner prism orbiting above the crown.'], 400, { wear: 'safaripith' }),
  // Family E — Character Combos & Mascot Toppers
  F('h_gentleman', 'hat', ['Derby & Pretzel ’Stache', 'A dapper little bowler cap paired with an enormous curled salted-pretzel handlebar moustache!'], ['Director’s Bowler', 'Armoured iron derby paired with twin heavy-gauge copper busbar moustache guards.'], 500, { wear: 'gentleman' }),
  F('h_nightcap', 'hat', ['Sleepy Nightcap', 'A long drooping polka-dot nightcap with a floating Zzz charm that naps when you stand still!'], ['Standby Cowl', 'Quilted thermal standby hood with a hovering amber sleep-glyph while stationary.'], 500, { wear: 'nightcap', trophy: 'wake5' }),
  F('h_fried_egg', 'hat', ['Sunny-Side Fascinator', 'A huge glossy fried egg draped across half your head with a wobbling golden yolk and crossed bacon pins!'], ['Canted Dish Dome', 'Off-centre saucer radome with a pulsing amber blister dome and crossed dipole pins.'], 400, { wear: 'friedegg' }),
  F('h_candelabra', 'hat', ['Banquet Chandelier', 'A five-arm brass candelabra on a velvet pad with tall dripping candles leaning in the breeze!'], ['Jacob’s Crown', 'Five-prong high-voltage arc-horn crown with crackling plasma bridges leaning in the slipstream.'], 600, { wear: 'candelabra', trophy: 'coolspicy' }),
  F('h_crab_mascot', 'hat', ['Boil-Pot Crab', 'A giant bright-red cartoon crab hugging your whole head and snipping two huge claws on big swings!'], ['Salvage-Claw Symbiote', 'Articulated yellow-and-iron salvage crab clamped to the skull with snipping twin pincers.'], 550, { wear: 'crabmascot' }),
];
