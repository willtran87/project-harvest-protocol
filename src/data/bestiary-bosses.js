// @ts-check
// Bestiary Bosses: 5 multi-phase campaign headliners ([market, war]).
// Checked by tests/naming-audit.mjs.

/** @type {import('./bestiary-data.js').BestiaryEntry[]} */
export const BESTIARY_BOSSES = [
  {
    id: 'elite', cat: 'bosses', first: 'm4', courses: ['m4'], unlockCourses: ['m4'], metKey: 'elite',
    role: ['Headliner · Course 4 Dim Sum Line', 'Command Ace · Wave 4 Canteen Trunk'],
    behavior: [
      'A lightning-quick duellist in a tall white toque who slices straight through where you stand, leaps back to call a Pie Guard minder in Second Helping, and opens its vents wide in Last Course.',
      'High-speed precision duellist; leaps clear in Phase 2 (66%) to summon a ward-bearing Bulwark + Raiders, then enters Overdrive in Phase 3 (33%) with exposed front vents during recoveries.',
    ],
    partsNote: [
      { name: ['Pepper Rack (Back)', 'MISSILE RACK (REAR)'], desc: ['Knock it off its back to stop Pepper Pots for good and leave its rear extra tender!', '8.5% integrity on rear arc; breaking it permanently disables Rack Volley and opens a 1.6x rear weak spot.'] },
      { name: ['Carving Arm (Right)', 'LANCE ARM (RIGHT)'], desc: ['Crack its right arm to make it drop the skewer and lose its long lunge!', '10% integrity on right-front arc; breaking it permanently disables Lance Lunge.'] },
    ],
    phasesNote: [
      { name: ['First Course (100%)', 'PHASE I // DUEL (100%)'], desc: ['Duels cleanly with Skewer lunges, Mind-the-Gap twin stripes, Elbow Room fans, and Pepper Pots.', 'Opens with Lance Lunge, Pincer Strike, close Riposte, and 6-circle Rack Volley.'] },
      { name: ['Second Helping (66%)', 'PHASE II // PRESSURE (66%)'], desc: ['Calls a Pie Guard carrying its glaze — send the Pie Guard home first! Adds Pot Lid ripples and Criss-Cross.', 'Summons a warded Bulwark (drop it to restore full intake) and adds Shock Ring and tracking Cross Cut.'] },
      { name: ['Last Course (33%)', 'PHASE III // OVERDRIVE (33%)'], desc: ['Moves quicker, calls a Tea Lady, and unleashes Service!! across the whole room except its own shoes.', 'Speed +30%, summons a Fabricator, and unlocks the arena-wide Lance Storm ultimate.'] },
    ],
    abilities: [
      {
        name: ['Skewer! & Mind the Gap!', 'LANCE LUNGE & PINCER'], mark: ['Tracking stripe / twin side lanes', '30 m lane / parallel pincer lanes'],
        desc: ['Either lunges down one tracking placemat (step off and serve its back) or frames a safe strip right down the middle.', 'Tracks into a 24 m dash-lunge (punish its back), or brackets your flanks leaving a safe center strip.'],
      },
      {
        name: ['Pot Lid! & Criss-Cross!', 'SHOCK RING & CROSS CUT'], mark: ['Expanding ripple / locking X', '13 m LOS ring / tracking X-lanes'],
        desc: ['Hop through the ripple as it meets your boots, and wait for the X to stop moving before stepping into a corner.', 'Dash through the expanding ring (or use cover), and step into a safe quadrant once the tracking X locks.'],
      },
      {
        name: ['Service!! (Grand Dish)', 'LANCE STORM (ULTIMATE)'], mark: ['26 m giant circle (5.6 m safe eye)', '26 m LOS blast (5.6 m eye, 3.1 s)'],
        desc: ['Three safe answers: hustle right up to its shoes, stand behind a tall pillar, or serve hard to interrupt it!', 'Three counters during the 3.1 s wind-up: enter the 5.6 m eye at its feet, break LOS behind tall cover, or deal 3.5% burst to down it.'],
      },
    ],
    counter: [
      'Work its back first to knock off the Pepper Rack, clear the Second Helping Pie Guard right away, and hug its shoes on Service!!',
      'Break the rear Missile Rack early, drop the Phase 2 ward Bulwark immediately, and punish every recovery to fill its stagger bar.',
    ],
  },
  {
    id: 'giraffe', cat: 'bosses', first: 'm5', courses: ['m5'], unlockCourses: ['m5'], metKey: 'giraffe', stillThumb: 'sugar_giraffe',
    name: ['Banana Split Giraffe', 'Dream Broadcaster Giraffe'],
    role: ['Headliner · Course 5 Sundae Peak', 'Dream Broadcaster · Wave 5 Spire'],
    behavior: [
      'Towering spun-sugar projector on four long legs whose parasol calls lookalikes and crowd waves while its head pours beams and spokes across the peak.',
      'Towering four-legged signal projector accompanied by continuous holo decoys and mixed squads; sweeps arena-scale beams from high above until brought to its knees.',
    ],
    partsNote: [
      { name: ['Four Stockings (Legs)', 'FOUR LEG BRACES'], desc: ['Ladder ANY TWO stockings for a kneel, and ladder ALL FOUR for a second big tumble that leaves it slower to turn round!', '4.5% integrity per leg; breaking two triggers a knockdown, and breaking all four triggers a longer collapse kneel and slows its turn rate.'] },
      { name: ['Paper Parasol (Back)', 'BROADCAST ARRAY (REAR)'], desc: ['Tear the parasol behind its shoulders to stop Which One Is Real? and crack every fourth lookalike in its ring!', '16% integrity on rear arc; breaking it disables Dream Projection, slows ambient calls, and destabilizes a quarter of its Berserk ring.'] },
    ],
    phasesNote: [
      { name: ['Dessert Service (100%)', 'PHASE I // BROADCAST (100%)'], desc: ['Stomps anyone under its tummy, drops Sundae rings-then-centres, and slams its Cherry head onto the floor.', 'Opens with close Stomp, in-then-out Scatter Drop, Head Slam (exposing its front lens at 1.6x), and 4-unit holo waves.'] },
      { name: ['Multiplying (75%)', 'PHASE II // DREAM PROJECTION (75%)'], desc: ['Strides across the peak, spills slick syrup patches, paints pretend circles, and turns six clock-spokes.', 'Unlocks Stride, slow zones, hollow spoof marks + 5-holo packs, wide Beam Sweep, and 6-lane Spoke Barrage.'] },
      { name: ['Sugar Rush!! (50%)', 'SIGNAL OVERDRIVE // BERSERK (50%)'], desc: ['Goes wild with excitement, beaming down a full circle of twelve lookalikes all round you, rippling stomp hoops, and eight fast spokes!', 'Enters Berserk (+35% speed, faster cadence), encircling you with a 12-unit 360-degree Holo Ring, dashable Stomp shock-rings, and 8-spoke barrages.'] },
      { name: ['Lights Come Up (25%)', 'PHASE IV // FULL BROADCAST MELTDOWN (25%)'], desc: ['Calls a fresh ten-lookalike ring and lights up the whole sky — melting the two nearest tall sundaes each time!', 'Summons a 10-holo meltdown ring and unleashes Full Broadcast ultimate, burning away the two nearest cover pylons per cast.'] },
    ],
    abilities: [
      {
        name: ['Sundae Drop! & Cherry on Top!', 'SCATTER DROP & HEAD SLAM'], mark: ['8-scoop ring -> centre / wide lane', 'Outer ring -> centre / 20.5 m head lane'],
        desc: ['Wait inside the scoop ring then step out; sidestep Cherry on Top and serve its lowered nose while it rests!', 'Step out after the outer ring lands; sidestep Head Slam and burst the lowered head lens during its 2.5 s recovery.'],
      },
      {
        name: ['Lookalike Ring & Round the Clock!', '360° HOLO RING & SPOKE BARRAGE'], mark: ['12-spot beaming circle / 6–8 spokes', '12.5 m encirclement ring / 6–8 lanes'],
        desc: ['Focus one spot in the beaming circle to make a doorway out; step into a spoke that just went off as the wheel turns.', 'Punch through one sector of the 12-unit Holo Ring as it materializes; step into a spent spoke as the 8-lane Berserk wheel rotates.'],
      },
      {
        name: ['Lights Up!! (Grand Dish)', 'FULL BROADCAST (ULTIMATE)'], mark: ['44 m peak-wide glare (6.2 m belly shade)', '44 m LOS glare (4.0 s wind-up)'],
        desc: ['Hide behind a tall sundae (they melt after!) OR run right under its tummy where the head cannot look straight down!', 'Hide behind an intact pylon (burns 2 per cast), stand inside the 6.2 m shadow directly under its belly, or deal 5% burst to cancel.'],
      },
    ],
    counter: [
      'Ladder two stockings (then all four!) for free kneels, clear a doorway out of its twelve-lookalike ring, and duck under its belly on Lights Up!!',
      'Break 2 and 4 leg braces for double knockdowns, breach one sector of the Berserk Holo Ring early, and use its underbelly shadow once pylons burn.',
    ],
  },
  {
    id: 'warden', cat: 'bosses', first: 'm8', courses: ['m8'], unlockCourses: ['m8'], metKey: 'warden',
    role: ['Headliner · Course 8 Stockpot Hall', 'Furnace Hull · Wave 8 Vault Doors'],
    behavior: [
      'A colossal cast-iron Dutch oven on four legs holding the kitchen doors; slow and plated in front, venting steam behind whenever busy in front.',
      'Massive quad-legged siege guardian holding the canteen bulkhead; heavily plated ahead, exposing rear vents (1.3x) during wind-ups and recoveries.',
    ],
    partsNote: [
      { name: ['Pot Lid (Front)', 'FRONT PLATE'], desc: ['Halves front servings until cracked — circle round or crack it with heavy knocks.', '9% integrity; halves frontal hits while intact, flipping to a 1.25x weak arc once cracked.'] },
      { name: ['Hot Ladle (Right) & Dumpling Pot (Back)', 'FLAME ARM & MORTAR POT'], desc: ['Breaking the Hot Ladle stops Boil Over; breaking the Dumpling Pot stops Hot Footsteps and leaves the back wide open!', 'Breaking Flame Arm disables Boil Over; breaking Mortar Pot disables Walking Barrage/Ember Lob and opens a 1.7x rear weak spot!'] },
    ],
    phasesNote: [
      { name: ['Holding the Door (100%)', 'PHASE I // HOLDING THE DOOR (100%)'], desc: ['Guards its post with Boil Over fans, Lid Toss lanes, two-step Handle swings, and Seconds lobs.', 'Holds position with Boil Over cones, 44 m Siege Cannon lanes, left-right Claw Sweeps, and Ember Lobs.'] },
      { name: ['Letting Off Steam (66%)', 'PHASE II // VENTING (66%)'], desc: ['Calls two Tea Lady stokers who hold its glaze — send both stokers home first! Boil Over now scalds the sides too.', 'Summons two ward-bearing Fabricators (eliminate them first); Boil Over adds delayed side cones, plus Door Slam and Walking Barrage.'] },
      { name: ['Nine Days on the Door (33%)', 'PHASE III // NINE DAYS (33%)'], desc: ['Leaves the door to chase you! Lead it beneath an overhead stock pipe and pop the pipe to drench and wobble it!', 'Advances at +35% speed; lure it beneath overhead coolant mains and shoot a pipe to quench and instantly stagger it!'] },
    ],
    abilities: [
      {
        name: ['Boil Over! & Hold the Door!', 'BOIL OVER & DOOR SLAM'], mark: ['Front + side wedges / donut circle', 'Front + side cones / 12.5 m ring'],
        desc: ['Walk all the way behind its back (from Second Helping on, the sides scald too!); on Hold the Door, hug the pot or step wide.', 'Circle completely to its rear vents (side cones follow in Phase 2+); on Door Slam, hug inside 4.6 m or clear 12.5 m.'],
      },
      {
        name: ['Hot Footsteps!', 'WALKING BARRAGE'], mark: ['Three marching circles', '3 advancing circles'],
        desc: ['Three big circles walk straight toward you — step sideways across the line, never backward along it.', 'Three large craters step toward you in a line; sidestep perpendicular rather than retreating along the line.'],
      },
      {
        name: ['Pressure Cooker!! (Grand Dish)', 'MELTDOWN PURGE (ULTIMATE)'], mark: ['34 m scald + 3 cool blue rings', '34 m blast + 3 cold grates (3.4 s)'],
        desc: ['Hustle onto one of the three cool blue grates, or serve its back hard enough to pop the pressure early!', 'Stand on one of the three 3.6 m cold grates (blue rings) or deal 3.5% burst during the 3.4 s channel to down it.'],
      },
    ],
    counter: [
      'Stay behind it to crack the Dumpling Pot, clear both stokers at 66%, and burst overhead stock pipes onto its head at 33%!',
      'Stay on its rear arc to break the Mortar Pot (1.7x weak spot), drop both Phase 2 stokers, and rupture overhead coolant pipes in Phase 3.',
    ],
  },
  {
    id: 'crawler', cat: 'bosses', first: 'm9', courses: ['m8', 'm9'], unlockCourses: ['m9'], metKey: 'crawler', thumbId: 'v_crawler',
    name: ['Banquet Roller', 'Siege Crawler'],
    role: ['Headliner · Course 9 Last Orders', '2x Siege Landship · Wave 9 Gauntlet'],
    behavior: [
      'A double-sized imperial banquet trolley that bulldozes street stalls flat after the third dinner rush — crusted in front, tender at the back exhausts, and blowing its lid in a runaway boil at half service!',
      'Colossal 2x-scale 122,500-hull tracked landship at the climax of Wave 9 — bulldozes street cover, shrugs 68% off its glacis, and blows its governor into Berserk (+45% speed/turn, blazing track trails, and stasis salvos) at 50% hull.',
    ],
    partsNote: [
      { name: ['Left & Right Wheels', 'LEFT & RIGHT TRACKS'], desc: ['Tip either giant side wheel to freeze its turn for 9 s (4.5 s once the lid blows at half service) and wobble it!', '4.5% integrity on either flank; locks hull turn for 9 s (4.5 s in Berserk, where emergency couplings also relock broken tracks).'] },
      { name: ['Thick Crust (Front)', 'FRONT GLACIS'], desc: ['Baiting two crashes into tall building walls cracks its front crust all by itself!', '6.5% integrity (68% DR); baiting two tall-wall impacts fractures its front glacis automatically.'] },
    ],
    phasesNote: [
      { name: ['Rolling In (100%)', 'PHASE I // HEAVY ADVANCE (100%)'], desc: ['Bulldozes stalls with wide Coming Through! stripes, fans multi-stripe servings, lobs Dumplings, and backs up wide.', 'Bulldozes street cover with 9.2 m Ramming lanes, Siege Barrage fans, tracking Mortars, and wide Reverse Crush.'] },
      { name: ['Pit Crew (75%)', 'PHASE II // REPAIR ESCORT (75%)'], desc: ['Two Delivery Scooters tow a mending cart behind it — send both scooters off first! Adds five-slice Round of Drinks and tail parcels.', 'Two ward-bearing Outriders tow a field-repair rig behind it — drop both immediately! Adds 5-sector Turret Sweep and rear mine scatter.'] },
      { name: ['Runaway Trolley!! (50%)', 'PHASE III // BERSERK (50%)'], desc: ['Blows its top lid off! Speeds up +45%, leaves hot trails, whips 360° Lazy Susan spins, fans 5-stripe cross-servings, and lobs Sticky Glaze salvos!', 'Governor blown! +45% drive/turn, relocks tracks, lays burning track wakes on chained Rams, adds 360° Pivot Grind, 5-lane Barrages, and snaring Stasis Mortar Salvos!'] },
      { name: ['Full Whistle!! (25%)', 'PHASE IV // CRITICAL MELTDOWN (25%)'], desc: ['Calls a second pair of Pit Crew scooters and unleashes Last Orders!! across the whole avenue outside its giant side wheels.', 'Pushes drive to +60%, calls a second pair of ward Outriders, and unlocks the 44 m Siege Salvo ultimate (11.6 m flank safe ring).'] },
    ],
    abilities: [
      {
        name: ['Coming Through! & Lazy Susan!!', 'RAMMING & PIVOT GRIND'], mark: ['9.2 m charge stripe / 12.6 m spin circle', 'Blazing-wake ram / 360° chassis whip'],
        desc: ['Bait its wide charge into a tall building wall (in Runaway mode it leaves hot trails and chains twice!), and clear out past 12.6 m when it spins its whole tray!', 'Bait Ramming into a tall building wall for a heavy stun (chains with burning track wakes in Berserk), and clear the 12.6 m circle before Pivot Grind whips 360°.'],
      },
      {
        name: ['Sticky Glaze Salvo! & Serving Five!', 'STASIS MORTAR SALVO & SIEGE BARRAGE'], mark: ['5 high-arc treacle circles / 5-stripe cross-fan', '5 slow CC shells / 3+2 crossfire lanes'],
        desc: ['Walk clear of the slow, high-arcing treacle bowls — they shove and leave tugging, boot-gluing puddles right before its next five-stripe serving!', 'Clear the 5 slow-arcing stasis shells: each shoves on impact and coats the street in snaring/pulling stasis fields ahead of its 5-lane crossfire barrage.'],
      },
      {
        name: ['Last Orders!! (Grand Dish)', 'SIEGE SALVO (ULTIMATE)'], mark: ['44 m avenue salvo (11.6 m flank ring)', '44 m salvo (11.6 m safe ring, 3.3 s)'],
        desc: ['Hustle right up against its giant side wheels inside the blue ring, or pour servings in to hush the whistle!', 'Move tight against its 2x hull inside the 11.6 m blue ring or deal 1.2% burst during the 3.3 s wind-up to down it.'],
      },
    ],
    counter: [
      'Bait tall-wall bonks to crack its crust, clear the 75% Pit Crew scooters fast, stay out of Sticky Glaze puddles at 50%, and hug its flank on Last Orders!!',
      'Lure Rams into tall building walls, drop both 75% ward Outriders immediately, avoid Stasis Mortar snare fields in Berserk, and hug its 11.6 m flank ring on Siege Salvo.',
    ],
  },
  {
    id: 'overmind', cat: 'bosses', first: 'm10', courses: ['m10'], unlockCourses: ['m10'], metKey: 'overmind', stillThumb: 'candle_cake',
    name: ['The Maître d’', 'The Chorus'],
    role: ['Final Headliner · Course 10 Long Table', 'Central Manifold · Wave 10 Final Gate'],
    behavior: [
      'Never takes a single step from the centre plinth; protected at first by Place Settings round the table, testing every floor-reading lesson in one quiet hall.',
      'Stationary central manifold shielded by surrounding Choir Nodes; turns the entire vault floor into overlapping geometric patterns without flooding you with frame adds.',
    ],
    partsNote: [
      { name: ['Place Settings (Around Table)', 'CHOIR NODES (PERIMETER)'], desc: ['Clear the Place Settings to lift its cover — AND leave their low stumps behind as shelter for Everyone Together!!', 'Break perimeter Choir Nodes to drop its shield; each fallen node leaves a solid stump needed as cover against Unison!'] },
      { name: ['Candles I–IV (Four Quarters)', 'CHOIR STACKS I–IV'], desc: ['Putting out all the candles on one side quiets that quarter of A Toast! for the rest of the night!', 'Four directional stacks (5.5% each); silencing a stack permanently removes its wedges from Horn Blast!'] },
    ],
    phasesNote: [
      { name: ['Seated (100%)', 'PHASE I // SEATED (100%)'], desc: ['Rings live Place Settings, fans eight alternating Toast wedges, and breathes wide ripples.', 'Pulses live Choir Nodes, alternates 8-wedge Horn Blasts, and sends expanding Chorus Breath rings.'] },
      { name: ['Please. Sit Down. (66%)', 'PHASE II // PLEADING (66%)'], desc: ['Turns four spokes in a Round, drops a two-beat Lullaby (first slows, second lands!), and shoos close visitors back.', 'Adds 4-spoke stepping Round, two-stage Lullaby (slow ring then heavy blast), and close Push Back.'] },
      { name: ['It Was Dark Before (33%)', 'PHASE III // SIX DAYS IN THE DARK (33%)'], desc: ['Dims the room so floor marks shine bright, breathes twice in a row, and sings Everyone Together!! across the hall.', 'Dims vault lighting, chains double Chorus Breaths, and unleashes the room-wide Unison ultimate.'] },
    ],
    abilities: [
      {
        name: ['A Toast! & Sing It in a Round', 'HORN BLAST & THE ROUND'], mark: ['Alternating wedges / 4 stepping spokes', '2-set 8-cone fan / 4 rotating lanes'],
        desc: ['Stand in a clear slice then step into one that just went off; walk calmly round the plinth in a gap during the Round.', 'Stand in a safe wedge then swap into a spent one (or stand in a silenced stack’s quarter); walk with the rotating spokes.'],
      },
      {
        name: ['Breathe Out... & Hush Now...', 'CHORUS BREATH & LULLABY'], mark: ['Expanding ripple / slow ring -> circle', 'Expanding LOS ring / slow zone -> blast'],
        desc: ['Hop through the breath ripple (watch for the late held breath!), and hop straight out if Hush Now’s first ring slows your shoes.', 'Dash through Chorus Breath (delay your dash on held variants), and exit Lullaby’s slow circle before the second shell lands.'],
      },
      {
        name: ['Everyone Together!! (Grand Dish)', 'UNISON (ULTIMATE)'], mark: ['46 m hall-wide song', '46 m LOS blast (3.6 s wind-up)'],
        desc: ['Stand behind the stump of a Place Setting you cleared (one melts each song!), or pour servings in to hush the chord!', 'Stand behind a broken Choir Node stump (1 burns away per cast) or deal 3% burst during the 3.6 s channel to down it.'],
      },
    ],
    counter: [
      'Put out one side’s Candles early for a quiet slice, save broken Place Setting stumps for Everyone Together!!, and never stop moving!',
      'Silence one Choir Stack early to create a safe wedge quarter, preserve node stumps for Unison LOS cover, and break channels aggressively.',
    ],
  },
];
