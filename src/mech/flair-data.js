// @ts-check
// Wardrobe & Table Presence catalogue: shoulder-pole Banners (`flair`) and head-mounted Hats (`hat`).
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
};

/** @type {HP.Part[]} */
export const FLAIR_PARTS = [
  F('f_none', 'flair', ['No Banner', 'Keeping your shoulders clear.'], ['No Pennant', 'Nothing mounted on the mast.'], 0),
  // Classic 9 shoulder-pole banners (now with articulated movers)
  F('f_flag', 'flair', ['Stall Flag', 'Flies your stall colours and ripples briskly when you scamper.'], ['Unit Colours', ' Guidon pennant in your accent trim; snaps taut at speed.'], 300, { fl: 'flag' }),
  F('f_balloon', 'flair', ['Balloon', 'Bobs cheerfully on a string. Do not let go.'], ['Sensor Balloon', 'Tethered aerostat float that sways with frame motion.'], 300, { fl: 'balloon' }),
  F('f_lantern', 'flair', ['Paper Lantern', 'Swings warmly from a bamboo arm to light the way home.'], ['Running Light', 'Gimballed mast lamp that swings on turns and glows hotter under load.'], 300, { fl: 'lantern' }),
  F('f_pennants', 'flair', ['Bunting', 'A string of festival triangles — your helpers match the mood!'], ['Signal Pennants', 'Four-flag hoist along a whip mast; squadmates echo its trim.'], 300, { fl: 'pennants' }),
  F('f_windmill', 'flair', ['Pinwheel', 'Whirs faster and faster the quicker you dash about!'], ['Anemometer Vane', 'Four-blade rotor mast that spins in proportion to ground speed.'], 300, { fl: 'windmill' }),
  F('f_antenna', 'flair', ['Fishing Rod', 'Dangles a painted bobber — twitches when a hidden treat is nearby!'], ['Whip Aerial', 'Flexible whip antenna whose tip strobe dips near caches and side goals.'], 350, { fl: 'antenna' }),
  F('f_bow', 'flair', ['Ribbon Bow', 'Tied on with care by somebody fond of you.'], ['Marker Panel', 'High-visibility recognition panel mounted behind the shoulder.'], 300, { fl: 'bow' }),
  F('f_heart', 'flair', ['Heart Balloon', 'From an admirer at stall six. Floats lightly on its tether.'], ['Strobe Beacon', 'Caged locator strobe on a spring mast.'], 300, { fl: 'heart' }),
  F('f_posy', 'flair', ['Fresh Posy', 'Picked this morning and wrapped in baking paper.'], ['Aerial Cluster', 'Quad-whip telemetry bundle behind the collar.'], 300, { fl: 'posy' }),
  // 8 new kinetic & reactive banners
  F('f_kite', 'flair', ['Carp Streamer', 'A bright festival windsock that streams horizontal when you sprint!'], ['Windsock Mast', 'Articulated range windsock that levels out into the slipstream.'], 350, { fl: 'kite' }),
  F('f_signboard', 'flair', ['Today’s Special', 'A swinging little chalkboard that chalks up a star for every four guests served!'], ['Tally Slate', 'Hanging slate mast that lights a tally pip every four takedowns.'], 400, { fl: 'signboard' }),
  F('f_kettle_charm', 'flair', ['Mini Teapot', 'A tiny copper pot on a chain — puffs a happy cloud whenever you cool off!'], ['Coolant Flask', 'Suspended brass ampoule that vents a vapour wisp on manual purge.'], 350, { fl: 'kettle' }),
  F('f_windchime', 'flair', ['Glass Windchime', 'Frosted glass chimes and a paper slip dancing in the draught.'], ['Resonator Rods', 'Suspended tuning rods that sway and glisten with chassis stride.'], 350, { fl: 'chime' }),
  F('f_balloon_dog', 'flair', ['Balloon Poodle', 'Twisted squeaky party poodle bobbing proudly above the bustle.'], ['Decoy Float', 'Inflatable corner-reflector hound tethered above the pack rack.'], 400, { fl: 'dog' }),
  F('f_sparkler', 'flair', ['Cake Sparkler', 'Fizzes with golden party stars — and pops a extra cheer when a big order finishes!'], ['Magnesium Wand', 'Continuous fizzing signal wand on a wire mast.'], 450, { fl: 'sparkler' }),
  F('f_ladle_cross', 'flair', ['Crossed Spoons', 'Two seasoned wooden tasting spoons strapped like a coat of arms.'], ['Pioneer Tools', 'Crossed entrenching spade and mattock strapped to a short standard.'], 350, { fl: 'spoons' }),
  F('f_takeout_stack', 'flair', ['Bento Tower', 'Three enamel tiffin tins tied in a gingham knot, swinging together.'], ['Ration Stack', 'Three latched field canisters slung from a cargo hook.'], 400, { fl: 'takeout' }),
];

/** @type {HP.Part[]} */
export const HAT_PARTS = [
  F('h_none', 'hat', ['Bare Head', 'Letting the breeze ruffle your ears.'], ['No Headgear', 'Standard bare optic housing.'], 0),
  // Classic 6 headwear items (kept with legacy `f_*` IDs so existing saves keep ownership seamlessly, now with bespoke War meshes)
  F('f_straw', 'hat', ['Straw Hat', 'Wide woven sun-brim with a bright ribbon band.'], ['Recon Brim', 'Wide-brim sensor sun-shield with twin rim aerials.'], 300, { wear: 'straw' }),
  F('f_beret', 'hat', ['Beret & Kerchief', 'Jaunty tilted felt beret paired with a knotted neck kerchief.'], ['Spec-Ops Beret', 'Tilted beret with unit flash and armoured throat gorget.'], 300, { wear: 'beret' }),
  F('f_bobble', 'hat', ['Bobble & Scarf', 'Chunky ribbed knit cap with a bouncy pom-pom and a long striped scarf.'], ['Arctic Hood', 'Insulated cold-weather cowl with ear-cans, beacon pip, and thermal wrap.'], 350, { wear: 'bobble' }),
  F('f_chef', 'hat', ['Chef Hat', 'Tall pleated linen toque and red neckerchief — entirely earned.'], ['Radome Shako', 'Tall cylindrical sensor shako with vertical cooling louvers.'], 350, { wear: 'chef' }),
  F('f_scarf', 'hat', ['Long Scarf', 'Cosy striped knit scarf trailing behind you in the breeze.'], ['Collar Shroud', 'Ribbed dust collar with twin trailing ballistic cloth tails.'], 300, { wear: 'scarf' }),
  F('f_crown', 'hat', ['Paper Crown', 'From a party cracker. Wear it proudly all day long.'], ['Command Coronet', 'Multi-prong PRIME command ring with illuminated rank pips.'], 400, { wear: 'crown' }),
  // 8 new Trophy & Thematic Hats
  F('f_tabs_headphones', 'hat', ['Cat Headset', 'Oversized cushioned studio ear-cups with perky little cat ears — just like Tabs!'], ['C3 Comms Rig', 'Heavy over-dome acoustic ear-cups with dual whip aerials and mic boom.'], 500, { wear: 'headphones', trophy: 'm5' }),
  F('f_viking_croissant', 'hat', ['Pastry Horns', 'Buttery curved croissant horns flanking a braided brioche cap!'], ['Raider Crest', 'Riveted iron brow-band flanked by twin curved salvage horns.'], 500, { wear: 'viking', trophy: 'rival' }),
  F('f_tea_towel_head', 'hat', ['Knotted Bandana', 'Crisp kitchen bandana tied smartly at the back with fluttering tails.'], ['Field Bandana', 'Rolled olive-drab brow wrap knotted behind the casing.'], 350, { wear: 'bandana' }),
  F('f_halo_donut', 'hat', ['Glazed Halo', 'A pink-iced sprinkle ring perched on a brass wire clip!'], ['IFF Halo', 'Illuminated cyan identification ring on a dorsal mast clip.'], 550, { wear: 'halo', trophy: 'flawless' }),
  F('f_eyepatch_spoon', 'hat', ['Tasting Spoon', 'Brow strap holding a gleaming brass tasting spoon angled at the ready.'], ['Optic Loupe', 'Precision jeweller’s rangefinder loupe clamped across the brow.'], 400, { wear: 'loupe' }),
  F('f_sombrero_taco', 'hat', ['Fiesta Sombrero', 'Wide toasted-corn brim trimmed all round with cheerful red pom-poms!'], ['Sun-Shield Dish', 'Broad desert radar parasol brim studded with perimeter emitters.'], 500, { wear: 'sombrero', trophy: 'par' }),
  F('f_captain_cap', 'hat', ['Ferry Cap', 'Crisp white harbourmaster cap with a gold braid peak.'], ['Officer Cap', 'High-crowned dress peaked cap with brass visor trim.'], 500, { wear: 'captain', trophy: 'cards' }),
  F('f_gold_toque', 'hat', ['Master Toque', 'Towering executive toque ringed in gleaming golden braid!'], ['Aegis Laurels', 'Twin gold-anodized titanium laurel arcs crowning the optic block.'], 650, { wear: 'laurels', trophy: 'second' }),
];
