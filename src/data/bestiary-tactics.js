// @ts-check
// Bestiary Vehicles & Tactics: 7 carts/craft, 8 squad formations, Head/PRIME rank, and 5 twists ([market, war]).
// Checked by tests/naming-audit.mjs.

/** @type {import('./bestiary-data.js').BestiaryEntry[]} */
export const BESTIARY_VEHICLES = [
  {
    id: 'v_carrier', cat: 'vehicles', first: 'm2', courses: ['m2', 'm3', 'm4', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m3', 'm4'],
    role: ['Delivery Wagon · Table Drop', 'Armoured Transport · Squad Drop'],
    behavior: [
      'Drives in from a town gate or loading bay, brakes twenty paces out, and drops its tailgate to let a fresh queue step out.',
      'Enters from sector gateways, halts at 21 m, and lowers its rear ramp over 1 s to deploy a full squad.',
    ],
    abilities: [{
      name: ['Tailgate Drop', 'RAMP DEPLOY'], mark: ['Parking chime + ramp', 'Ramp drop'],
      desc: ['Parks and unfolds a whole queue of regulars; if stopped before the ramp drops, nobody inside ever steps out!', 'Unloads an entire reinforcement squad; stopping the transport before the ramp lowers cancels the squad completely.'],
    }],
    counter: [
      'Pour heavy servings into its side or tail as it rolls in — stopping it early saves a whole table’s worth of work.',
      'Focus fire while it drives in: intercepting it before unload prevents the entire squad from spawning.',
    ],
  },
  {
    id: 'v_bike', cat: 'vehicles', first: 'm3', courses: ['m3', 'm4', 'm6', 'm8', 'm9'], unlockCourses: ['m3'],
    role: ['Circling Pack · Fast Wheels', 'Outrider Trio · Orbit & Lasso'],
    behavior: [
      'Arrives in nippy trios that ride wide rings eleven paces around you, scattering hot crumbs across your path.',
      'Spawns in packs of three that orbit at 11 m at high speed, dropping timed mines along your escape routes.',
    ],
    abilities: [{
      name: ['Scooter Line & Crumbs', 'TOW LINE & CHARGES'], mark: ['Pull stripe + lit crumbs', 'Lasso lane + timed mines'],
      desc: ['Drops ticking crumbs as it circles and throws a tow line down a marked stripe to tug your apron.', 'Drops timed charges while orbiting and casts a marked tow line that yanks you off footing.'],
    }],
    counter: [
      'Step off the tow stripe, pop any crumbs in your way, and lead their predictable circle.',
      'Sidestep the lasso lane, shoot charges in your path, and track their steady orbit with beams or rapid fire.',
    ],
  },
  {
    id: 'v_ram', cat: 'vehicles', first: 'm4', courses: ['m4', 'm6', 'm8', 'm9'], unlockCourses: ['m4'],
    role: ['Plough Truck · Straight Runner', 'Heavy Ram Truck · Line Crusher'],
    behavior: [
      'Turns its big front scoop toward you, revs up, and hurtles twenty-four paces straight — bowling over other visitors in its own way!',
      'Lines up its heavy front plough and charges 24 m straight, flattening obstacles and even crushing allied units in its lane.',
    ],
    abilities: [{
      name: ['Express Plough', 'FULL-THROTTLE RAM'], mark: ['Long wide stripe', '24 m wide lane'],
      desc: ['Runs its marked stripe flat out; if it meets a solid wall, it sits spinning stars for over two seconds.', 'Charges down a 3 m wide lane; colliding with solid walls stuns it for 2.4 s and leaves it wide open.'],
    }],
    counter: [
      'Stand in front of a stone wall, step aside, and let the truck knock itself dizzy — or let it bowl through its own friends!',
      'Bait its lane into a solid wall (or through a hostile formation), sidestep, and punish its stunned rear.',
    ],
  },
  {
    id: 'v_van', cat: 'vehicles', first: 'm6', courses: ['m4', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m6'],
    role: ['Rolling Larder · Crowd Maker', 'Mobile Dispenser · Swarm Nest'],
    behavior: [
      'Cruises just behind the bustle, stopping every few seconds to hum a jingle and pour out four fresh little ones.',
      'Circles at standoff range, pausing every 7–9 s to spin up its bay and release batches of four swarm units.',
    ],
    abilities: [{
      name: ['Jingle Batch', 'DISPENSER CYCLE'], mark: ['Closing chime ring', '1.5 s charge ring'],
      desc: ['Hums for a beat and a half before its doors pop open; a solid bump while it hums jams the doors shut!', 'Charges for 1.5 s before releasing swarm units; dealing 12% of its integrity during spin-up jams the cycle.'],
    }],
    counter: [
      'Save a firm serving for the moment it starts humming to jam its doors, then tip it over from the side.',
      'Save a heavy burst for its 1.5 s charge window to interrupt the spawn, then finish it off.',
    ],
  },
  {
    id: 'v_gunship', cat: 'vehicles', first: 'm6', courses: ['m6', 'm8', 'm9'], unlockCourses: ['m6'],
    role: ['Overhead Blimp · Twin Fans', 'Strike Gunship · Twin Engines'],
    behavior: [
      'Floats high above walls and piers, banking around for long marked passes across open squares.',
      'Cruises overhead clear of ground obstacles, banking into repeated 34 m strafing runs across open ground.',
    ],
    abilities: [{
      name: ['Sprinkle Pass', 'STRAFING RUN'], mark: ['Long sweeping stripe', '34 m strafe lane'],
      desc: ['Paints a long stripe across the yard and sprinkles down it; knocking out both side fans brings it down as cover!', 'Marks a 3.4 m wide corridor and rakes it end-to-end; breaking both side engines brings the wreck down as solid cover.'],
    }],
    counter: [
      'Step off the stripe and aim up at its side fans — once grounded, the blimp makes a handy windbreak!',
      'Step perpendicular to the strafe lane and hit its side engines; its downed fuselage blocks incoming sightlines.',
    ],
  },
  {
    id: 'v_relay', cat: 'vehicles', first: 'm7', courses: ['m6', 'm7', 'm8', 'm9'], unlockCourses: ['m7'],
    role: ['Pep Horn · Table Booster', 'Command Relay · Area Buffer'],
    behavior: [
      'Parks behind a busy crowd and raises a tall brass horn on its roof, giving every visitor within fourteen paces extra oomph.',
      'Parks behind formations and raises a broadcast mast that boosts nearby allies’ output by +25% within 14 m.',
    ],
    abilities: [{
      name: ['Tall Brass Horn', 'BROADCAST MAST'], mark: ['Lit roof aerial + aura', 'Raised mast + 14 m field'],
      desc: ['Peps up everyone nearby while the horn stands; knocking just the horn off makes every linked visitor stumble!', 'Buffs all nearby units while raised; taking 35% off the mast snaps it and stuns every buffed unit for 1.6 s.'],
    }],
    counter: [
      'Aim straight for the tall horn on top — snapping it quiets the whole crowd and leaves them wobbling.',
      'Focus the raised mast first: snapping it removes the +25% buff and staggers the surrounding squad.',
    ],
  },
  {
    id: 'v_harvest', cat: 'vehicles', first: 'm7', courses: ['m7', 'm9'], unlockCourses: ['m7'],
    role: ['Early Busboy · Table Clearer', 'Salvage Harvester · Crew Collector'],
    behavior: [
      'Rumbles out with a wide front scoop to sweep up coins and sleeping regulars before you reach them, then heads for the gate.',
      'Drives across the field scooping up fallen remains and unrecovered operators before heading for an exit gate.',
    ],
    abilities: [{
      name: ['Clean Sweep', 'RECOVERY SCOOP'], mark: ['Wide scoop path', 'Collection run'],
      desc: ['Gathers coins and napping regulars as it goes, then tries to leave after forty-six seconds — stop it first and it drops triple!', 'Collects scrap and downed operators; if allowed to exit after 46 s they are lost, but stopping it returns everyone plus bonus payout.'],
    }],
    counter: [
      'Drop what you are doing and block its trip to the gate — coming at its side or tail settles it fast and pays handsomely.',
      'Intercept before it reaches a gateway; flank its rear or sides to recover every captured operator and bonus payout.',
    ],
  },
];

/** @type {import('./bestiary-data.js').BestiaryEntry[]} */
export const BESTIARY_TACTICS = [
  {
    id: 'sq_line', cat: 'tactics', first: 'm1', metKey: 'sq_line', unlockCourses: ['m1'], thumbId: 'x_grunt',
    name: ['Breakfast Queue', 'SKIRMISH LINE'], role: ['Table Habit · Course 1+', 'Squad Formation · Wave 1+'],
    behavior: [
      'Two to four regulars walk shoulder to shoulder in front while torches or pitchers stand neatly behind, keeping step with the flag-bearer.',
      'Two to four frontliners advance abreast with ranged and siege units spaced behind, taking coordinated turns under a flagged leader.',
    ],
    abilities: [{
      name: ['Flag Step', 'COMMAND CADENCE'], mark: ['Pennant on leader + floor line', 'Dorsal banner + formation line'],
      desc: ['The one carrying the tall flag has extra crust and calls turns; while the flag stands, the queue moves and turns as one.', 'The banner-bearing leader gains extra integrity and a 32% guard bar, holding the line in formation.'],
    }],
    counter: [
      'Spot the tall pennant and send the flag-bearer home first — the whole queue loses step and scatters.',
      'Focus down the banner-bearing leader: breaking command dissolves the line and pays a leader bonus.',
    ],
  },
  {
    id: 'sq_hunters', cat: 'tactics', first: 'm2', metKey: 'sq_hunters', unlockCourses: ['m2'], thumbId: 'flak',
    name: ['Tag Team', 'HUNTER PAIR'], role: ['Table Habit · Course 2+', 'Squad Formation · Wave 2+'],
    behavior: [
      'Two quick rushers split wide to come at both your elbows at once while a torch or pitcher keeps the middle busy.',
      'Two fast flankers split wide to pinch from opposite sides while ranged or lobber support pins the center.',
    ],
    abilities: [{
      name: ['Two-Side Pinch', 'PINCER FLANK'], mark: ['Wide curved paths', 'Split flank arcs'],
      desc: ['If you stand in the open, both flankers arrive together from left and right so one sidestep walks into the other.', 'Flankers time their approach from opposite bearings so dodging toward the center walks into crossfire.'],
    }],
    counter: [
      'Put a solid stall on one side of you and swing wide to greet one partner alone before the second arrives.',
      'Keep solid cover on one flank to block half the pinch and isolate one hunter at a time.',
    ],
  },
  {
    id: 'sq_pack', cat: 'tactics', first: 'm3', metKey: 'sq_pack', unlockCourses: ['m3'], thumbId: 'charger',
    name: ['Stampede Party', 'RAM PACK'], role: ['Table Habit · Course 3+', 'Squad Formation · Wave 3+'],
    behavior: [
      'Runners line up behind a drifting cloud of sprinkles and take their marked stripes one after another, never all at once.',
      'Chargers and brawlers advance behind a swarm screen and sequence their lane rushes one beat apart.',
    ],
    abilities: [{
      name: ['One-by-One Stripes', 'SEQUENCED CHARGES'], mark: ['Staggered rush stripes', 'Staggered ram lanes'],
      desc: ['As soon as the first runner finishes its stripe, the next lowers its head for a fresh lane.', 'Each ram holds 1.2 s after the previous charge finishes, chaining continuous lane pressure.'],
    }],
    counter: [
      'Sweep the sprinkles with a splash, then step off each stripe in turn with your back near a stone wall.',
      'Splash away the swarm screen, then sidestep each lane in sequence and bait chargers into walls.',
    ],
  },
  {
    id: 'sq_wall', cat: 'tactics', first: 'm4', metKey: 'sq_wall', unlockCourses: ['m4'], thumbId: 'shield',
    name: ['Pie Parade', 'SHIELD WALL'], role: ['Table Habit · Course 4+', 'Squad Formation · Wave 4+'],
    behavior: [
      'Two or three Pie Guards lock lids edge-to-edge in front while Ladles or Egg Tossers serve over their shoulders.',
      'Two or three Bulwarks link shields shoulder-to-shoulder (+50% guard per neighbour) while artillery shells from behind.',
    ],
    abilities: [{
      name: ['Linked Lids', 'LOCKED PHALANX'], mark: ['Joined front bar', 'Linked shield line'],
      desc: ['Straight servings stop flat against the joined lids, and the wall slowly marches forward to crowd your table.', 'Linked plates stop direct projectiles and beams across the gap between bearers, turning slowly at 0.6 rad/s.'],
    }],
    counter: [
      'Toss lobbed servings over the lids, run wide round their slow turn, or bump a bearer out of line before they lock.',
      'Lob indirect blasts over the wall, outflank its slow turn rate, or dash-slam a bearer out of alignment.',
    ],
  },
  {
    id: 'sq_nest', cat: 'tactics', first: 'm6', metKey: 'sq_nest', unlockCourses: ['m6'], thumbId: 'sniper',
    name: ['Lookout Table', 'LANCER NEST'], role: ['Table Habit · Course 6+', 'Squad Formation · Wave 6+'],
    behavior: [
      'Toothpicks and Torches perch twenty-six paces back behind a Pie Guard, while one watcher saves its turn just for when you hop!',
      'Long guns set up at 26 m behind a Bulwark guard while an overwatch unit holds its turn specifically to answer your dash.',
    ],
    abilities: [{
      name: ['Hurry Trap', 'OVERWATCH REACTION'], mark: ['Held aim glint', 'Overwatch lock'],
      desc: ['Dashing out in the open wakes the watcher right away to lay a line across where your hop ends.', 'Dashing or triggering a special in the open prompts the overwatch unit to snap-aim your landing.'],
    }],
    counter: [
      'Advance from stall to stall out of sight rather than hopping across open squares, then slip behind the Pie Guard.',
      'Use hard cover to advance without dashing in the open, then flank behind the screening Bulwark.',
    ],
  },
  {
    id: 'sq_battery', cat: 'tactics', first: 'm7', metKey: 'sq_battery', unlockCourses: ['m7'], thumbId: 'mortar',
    name: ['Soup Station', 'MORTAR BATTERY'], role: ['Table Habit · Course 7+', 'Squad Formation · Wave 7+'],
    behavior: [
      'Ladles plant their stands far back while two sturdy minders step squarely into your path whenever you try to walk over.',
      'Deployed mortars shell from 27 m while dedicated bodyguards intercept your approach and block direct shots.',
    ],
    abilities: [{
      name: ['Table Block', 'BODYGUARD INTERCEPT'], mark: ['Dashed ring + minders', 'Siege zone + interceptors'],
      desc: ['If a Bell Ringer is with them, the ladles land faster and tighter while the minders crowd the aisle.', 'Guards actively step across your line of fire to buy the artillery another full salvo.'],
    }],
    counter: [
      'Slip wide past the minders or toss over their heads — getting close to the Ladles makes the whole station fold up.',
      'Bypass the guards rather than dueling them in the shelling zone; closing on the Mortars forces them to pack up.',
    ],
  },
  {
    id: 'sq_cell', cat: 'tactics', first: 'm8', metKey: 'sq_cell', unlockCourses: ['m8'], thumbId: 'medic',
    name: ['Tea Round', 'SUPPORT CELL'], role: ['Table Habit · Course 8+', 'Squad Formation · Wave 8+'],
    behavior: [
      'A Tea Lady, Bandleader, or Table Setter hides behind cover at the back, holding a bright ribbon onto guarded regulars.',
      'A Fabricator, Conductor, or Relink frame stays tucked in the rear, projecting a continuous buff or repair beam through bodyguards.',
    ],
    abilities: [{
      name: ['Keeping Ribbon', 'SUPPORT TETHER'], mark: ['Bright link ribbon', 'Visible support beam'],
      desc: ['The ribbon points straight back to whoever is keeping the group peppy or mended.', 'The visible beam traces directly back to the support unit sustaining the front line.'],
    }],
    counter: [
      'Follow the ribbon with your eyes and send the one holding it home first, or pull the front row past a wall.',
      'Trace the beam to its source and eliminate the support frame first, or lure the guards out of its sightline.',
    ],
  },
  {
    id: 'sq_crossfire', cat: 'tactics', first: 'm9', metKey: 'sq_crossfire', unlockCourses: ['m9'], thumbId: 'a_laser',
    name: ['Torch Table', 'PRISM CROSSFIRE'], role: ['Table Habit · Course 9+', 'Squad Formation · Wave 9+'],
    behavior: [
      'Crème Torches and Custard Pitchers cross stripes and rings across the street while sticky helpers slow your boots.',
      'Prism beams and Saturation lobbers overlap lanes and ring-cages behind snare and brawler escorts.',
    ],
    abilities: [{
      name: ['Crossed Stripes & Rings', 'OVERLAPPING DENIAL'], mark: ['Crossing beams + rings', 'Intersecting lanes + circles'],
      desc: ['Walking out of a custard ring into the open puts you across a sweeping torch stripe unless cover cuts the beam.', 'Indirect rings flush you from cover directly into sweeping prism lanes unless you clear snares and cut angles.'],
    }],
    counter: [
      'Pop sticky tarts first, use a tall wall to block the torches, and send the flag-bearer home to scatter the table.',
      'Clear floor snares, use tall cover to truncate prism beams, and drop the banner holder to break coordination.',
    ],
  },
  {
    id: 'rank_elite', cat: 'tactics', first: 'm3', metKey: 'any_elite', unlockCourses: ['m3'], thumbId: 'x_flak',
    name: ['Head Chef Rank', 'PRIME COMMAND RANK'], role: ['Senior Visitor · Tall Hat', 'Elite Variant · Gold Standard'],
    behavior: [
      'Wears a tall white chef toque and gold star, stands a head taller with more than double the shell, and often anchors a whole queue.',
      'Marked by gold command trim and dorsal standard; carries 2.3x base integrity, heavier parts, and often anchors a squad as a two-phase leader.',
    ],
    abilities: [{
      name: ['Double Helping & Rally', 'CHAINED MOVE & RALLY'], mark: ['Two back-to-back marks', 'Chained telegraphs + ring'],
      desc: ['Follows its signature move with a second larger helping, and at half shell calls everyone to it with a ripple you can interrupt!', 'Chains a second enhanced telegraph immediately after its first, and at 50% integrity channels a breakable Rally ring.'],
    }],
    counter: [
      'Never dash in after its FIRST move — wait out the encore, and serve it hard if it rings for its friends.',
      'Expect the second chained telegraph before punishing, and burst it during its Phase 2 Rally channel to stagger it.',
    ],
  },
  {
    id: 'mod_armoured', cat: 'tactics', first: 'm2', metKey: 'mod_armoured', glyph: '🛡',
    name: ['Extra Lid Twist', 'MODIFIER // ARMOURED'], role: ['Visitor Twist · Front Plate', 'Unit Modifier · Directional Plate'],
    behavior: [
      'Any visitor carrying a bold shield badge holds an extra lid in front that shrugs off light servings.',
      'Frames marked with a plate emblem carry supplementary frontal plating regardless of base chassis.',
    ],
    abilities: [{
      name: ['Firm Front', 'SUPPLEMENTAL GLACIS'], mark: ['Shield badge overhead', 'Plate marker'],
      desc: ['Straight light servings bounce softly off its front, while its back stays just as tender as usual.', 'Reduces frontal light-hit intake until cracked by heavy single hits or bypassed from behind.'],
    }],
    counter: [
      'Circle behind it or serve one big heavy helping to crack the extra lid.',
      'Flank to its rear arc or hit with a heavy-class weapon or blade.',
    ],
  },
  {
    id: 'mod_fast', cat: 'tactics', first: 'm2', metKey: 'mod_fast', glyph: '⚡',
    name: ['Peppy Fins Twist', 'MODIFIER // FAST'], role: ['Visitor Twist · Brisk Pace', 'Unit Modifier · Overclocked Drive'],
    behavior: [
      'Glowing side fins let this visitor hustle across the floor much quicker than its peers, though it tires sooner.',
      'Glowing thruster fins boost movement speed significantly at the cost of lower total integrity.',
    ],
    abilities: [{
      name: ['Brisk Step', 'OVERCLOCKED STRIDE'], mark: ['Glowing fins', 'Lit thruster fins'],
      desc: ['Closes distance fast enough to catch lazy walks off guard, especially on rushers and brawlers.', 'Closes range rapidly, compressing the time before close-range cones and slams begin.'],
    }],
    counter: [
      'Settle it early before it reaches your elbows — its lighter shell goes home faster than normal.',
      'Prioritize early with beams or rapid fire; its reduced integrity drops quickly.',
    ],
  },
  {
    id: 'mod_volatile', cat: 'tactics', first: 'm3', metKey: 'mod_volatile', glyph: '🍒',
    name: ['Popping Cherry Twist', 'MODIFIER // VOLATILE'], role: ['Visitor Twist · Parting Pop', 'Unit Modifier · Post-Drop Burst'],
    behavior: [
      'Topped with a bright red cherry that starts fizzing the instant the visitor is sent home.',
      'Carries a red hazard beacon that arms a delayed blast the moment the unit goes down.',
    ],
    abilities: [{
      name: ['Parting Pop', 'DELAYED BURST'], mark: ['Red cherry + final circle', 'Red beacon + blast ring'],
      desc: ['Pops in a marked ring one second after going home — catching anyone who stood on its shoes for coins.', 'Bursts in a close circle 1 s after defeat; punishes point-blank melee finishes if you linger.'],
    }],
    counter: [
      'Give it a polite step backward when you finish serving it, then walk in for the coins once the cherry pops.',
      'Step clear for one beat after dropping it before moving in to collect pickups.',
    ],
  },
  {
    id: 'mod_shielded', cat: 'tactics', first: 'm3', metKey: 'mod_shielded', glyph: '🫧',
    name: ['Sugar Bubble Twist', 'MODIFIER // SHIELDED'], role: ['Visitor Twist · One-Hit Glaze', 'Unit Modifier · Barrier Bubble'],
    behavior: [
      'Wrapped in a shiny sugar bubble that soaks small taps until one solid helping pops it clean.',
      'Encased in an absorption bubble that shrugs off light chip until popped by a solid burst.',
    ],
    abilities: [{
      name: ['Spun Glaze', 'ABSORPTION SHELL'], mark: ['Translucent bubble', 'Energy bubble'],
      desc: ['Keeps the visitor unbothered by stray sprinkles until popped open.', 'Absorbs initial light fire until burst by sustained or heavy impact.'],
    }],
    counter: [
      'Open with one firm utensil knock to pop the bubble, then finish serving as usual.',
      'Lead with a heavy hit to burst the bubble in a single blow, then follow up normally.',
    ],
  },
  {
    id: 'mod_regen', cat: 'tactics', first: 'm4', metKey: 'mod_regen', glyph: '✚',
    name: ['Mending Mark Twist', 'MODIFIER // REGENERATING'], role: ['Visitor Twist · Self-Mending', 'Unit Modifier · Self-Repair'],
    behavior: [
      'Carries a bright plus sign and quietly mends its own shell whenever you leave it alone for a few seconds.',
      'Marked with a repair cross; steadily restores integrity whenever left unpressured for a few seconds.',
    ],
    abilities: [{
      name: ['Quiet Breather', 'NANITE MEND'], mark: ['Plus badge overhead', 'Plus emblem'],
      desc: ['Undoes half-finished work if you wander away to another stall mid-serving.', 'Recovers lost integrity during lulls if you split focus across too many contacts.'],
    }],
    counter: [
      'Once you start serving a Mending visitor, stay with it until it goes all the way home.',
      'Commit focus until it is completely down rather than spreading chip across the squad.',
    ],
  },
  {
    id: 'mod_ricochet', cat: 'tactics', first: 'm4', metKey: 'mod_ricochet', glyph: '⤴',
    name: ['Sugar Glaze Twist', 'MODIFIER // RICOCHET'], role: ['Visitor Twist · Banking Servings', 'Unit Modifier · Banked Rounds'],
    behavior: [
      'Crowned with twin caramel chevrons; its servings bounce cleanly off stalls and walls to bend round corners.',
      'Marked with twin amber chevrons; its rounds bank off walls and cover toward your position while lobs skip forward.',
    ],
    abilities: [{
      name: ['Corner Bounce', 'BANKED TRAJECTORY'], mark: ['Amber chevrons overhead', 'Dual chevron marker'],
      desc: ['Servings that tap a wall hop onward at an angle instead of stopping flat.', 'Projectiles ricochet once off solid obstacles toward nearby operators, and lobbed shells skip ahead on impact.'],
    }],
    counter: [
      'Give walls a little breathing room rather than hugging the corner edge.',
      'Stand back from cover edges so wall-banked rounds pass wide of your hull.',
    ],
  },
  {
    id: 'mod_cluster', cat: 'tactics', first: 'm5', metKey: 'mod_cluster', glyph: '✦',
    name: ['Extra Toppings Twist', 'MODIFIER // CLUSTER'], role: ['Visitor Twist · Crumb Scatter', 'Unit Modifier · Sub-Munitions'],
    behavior: [
      'Topped with three bright candies; every serving scatters three little crumbs outward wherever it lands.',
      'Crowned with a three-pod cluster ring; every impact scatters radial sub-pellets or extra bomblets.',
    ],
    abilities: [{
      name: ['Three-Crumb Pop', 'RADIAL SUB-BURST'], mark: ['Three-candy crown', 'Tri-pod dorsal ring'],
      desc: ['Pops into three short-reach crumbs in a neat ring where a serving meets a wall or floor.', 'Splits into three short-range radial fragments on impact, widening area denial around cover.'],
    }],
    counter: [
      'Keep strolling sideways so both the main serving and its little ring of crumbs land behind you.',
      'Strafe cleanly clear of impact points rather than stopping beside walls where sub-pellets scatter.',
    ],
  },
];
