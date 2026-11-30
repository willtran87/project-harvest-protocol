// @ts-check
// Mission list. Text pairs are [cozy, horror]. The first five run in the cozy
// illusion on a first playthrough; the layer breaks when the Giraffe falls.
//
// Who is on a level (read by src/game/director.js). Squads are lists of [type, count].
//   garrison  squads already holding objective spots and far districts on arrival; asleep until they notice you.
//             Clearing one leaves a mend orb and coins.
//   patrol    squads walking the district loop; ambush them or go round.
//   intro     { type, say } one of a type new to this mission, met alone first with a word from Tabs. The type is
//             held out of waves and reinforcements until it has been met.
//   newcomers [{ type, say, wait }] further new types (the archetypes), met the same way one after another, `wait` seconds apart.
//   locals    how many garrisons also get their district's own threat (archetypes.js localThreat), default 2; only
//             archetypes first met in an earlier mission are used.
//   roster    { lean, slots } what the mission leans on (its identity: no two alike), and
//             slots: [[type, weight, fromProgress]] extra reinforcement entries.  <-- ARCHETYPE SLOTS: new enemy
//             types go here (and in garrison / patrol lists); nothing else needs to change.
//   formations    what arrives together arrives as a named formation where the lists allow one (src/data/squads.js: templates,
//             which mission teaches which, and who is in the taught one). The director fills a template from `pool` at the
//             current progress, weighted by the place the player is in; garrisons, patrols and waves are matched to a
//             template by who is in them, so a list written as [['shield', 2], ['bomber', 1]] stands as a shield wall.
//             The post nearest the start is replaced by the mission's taught formation (SQUAD_TEACH).
//   obj.director  reinforcements: pool [[type, weight, fromProgress]], every [s at start, s at end], size [frames],
//             cap = FULL FRAMES awake at once at the reference level area (scaled by area, never above 16: the
//             renderer's budget; small machines count half), swarmCap = cheap swarm bodies on top,
//             pace { quiet: [s, s], skirmish: [s, s] } or 'steady' (no rests: timed rushes pace themselves).
export const MISSIONS = [
  {
    id: 'm1', arena: 'patio', tod0: 0.02, tod1: 0.3, seed: 11, reward: 450, par: 200, layout: 'cross', shape: 'trail', travel: true, sets: ['gazebo', 'statue'],
    name: ['Course 1 // Breakfast Rush', 'Wave 1 // Ration Patio Sweep'],
    brief: ['Sleepers in frames are minding the breakfast patio for the Long Table. Send each one home: break the frame and, by every feed I have, the sleeper wakes.', 'Chorus-held frames hold the ration courtyard. Disable every frame, and walk to any pilot left lying out beside one.'],
    goal: ['Send every sleeper home', 'Disable all held frames'],
    threats: ['drone', 'swarm', 'grunt', 'roller', 'a_brawl'],
    newcomers: [
      { type: 'a_brawl', wait: 24, say: ['Tabs: "A Meat Mallet. It sprints right up and swings twice. Step round the big chop."', 'T.A.B.S.: NEW CONTACT // BERSERKER FRAME. FAST GAP-CLOSER, TWO-STAGE CLEAVE. SIDESTEP THE OVERHEAD SLAM.'] },
    ],
    roster: { lean: ['swarm', 'drone', 'grunt', 'roller', 'a_brawl'], slots: [] },
    garrison: [[['grunt', 1], ['drone', 2]], [['swarm', 5], ['grunt', 1]]],
    intro: { type: 'roller', say: ['Tabs: "That round one is a Meatball. It rolls straight at you, so step aside."', 'T.A.B.S.: NEW CONTACT // BREACHER MINE. IT ROLLS IN A STRAIGHT LINE. SIDESTEP.'] },
    obj: { type: 'exterminate', waves: [[['drone', 3], ['swarm', 6], ['grunt', 1]], [['grunt', 3], ['drone', 3], ['swarm', 4], ['flak', 1]], [['grunt', 3], ['roller', 3], ['flak', 1], ['a_brawl', 1]]] },
  },
  {
    id: 'm2', arena: 'docks', tod0: 0.1, tod1: 0.4, seed: 23, reward: 650, par: 300, layout: 'piers', shape: 'islands', sets: ['truck', 'tower'],
    name: ['Course 2 // Catch of the Day', 'Wave 2 // Protein Dock Uplink'],
    brief: ['Four crates of the morning catch are still out on the piers. Fetch each one and carry it to the big pot. The market will object.', 'Four signal boosters are stranded on the piers. Haul each one to the uplink so Tabs can reach the sleepers in the sealed sectors.'],
    goal: ['Fetch the morning catch', 'Recover the signal boosters'],
    threats: ['turret', 'grunt', 'drone', 'flak', 'a_trapper', 'a_brawl'],
    newcomers: [
      { type: 'a_trapper', wait: 24, say: ['Tabs: "A Syrup Slinger. It tosses sticky tarts ahead of your feet. Step in one and you are stuck fast, so pop them early."', 'T.A.B.S.: NEW CONTACT // SNARE FRAME. LAYS JAW SNARES IN YOUR PATH. TRIGGERS PIN AND JAM THRUSTERS. CLEAR THEM FROM RANGE.'] },
      { type: 'a_split', wait: 30, say: ['Tabs: "A Big Dumpling. Send it home and two little ones hop out, so leave room."', 'T.A.B.S.: NEW CONTACT // FISSION FRAME. IT DIVIDES WHEN IT GOES DOWN. EXPECT TWO MORE.'] },
      { type: 'a_jump', wait: 34, say: ['Tabs: "A Popcorn Hopper. It leaps to the ring on the floor. Step out of the ring."', 'T.A.B.S.: NEW CONTACT // VAULT FRAME. IT LANDS ON THE MARKED CIRCLE. BE OUTSIDE IT.'] },
    ],
    roster: { lean: ['turret', 'flak', 'drone', 'a_brawl'], slots: [['a_trapper', 2, 0.25], ['a_brawl', 2, 0.15], ['a_split', 1.2, 0.35], ['a_jump', 1.5, 0.4]] }, // dug-in defenders on the piers, trappers and brawlers pressing the lanes
    garrison: [[['turret', 1], ['grunt', 2]], [['flak', 1], ['a_trapper', 1], ['grunt', 1]], [['turret', 1], ['drone', 2]], [['grunt', 2], ['a_brawl', 1]]],
    patrol: [[['drone', 3]], [['grunt', 1], ['a_brawl', 1]]],
    intro: { type: 'flak', say: ['Tabs: "A Popper. Lovely up close, so do keep your distance."', 'T.A.B.S.: NEW CONTACT // BREACH FRAME. SHORT REACH, WIDE SPREAD. KEEP YOUR RANGE.'] },
    obj: { type: 'deliver', count: 4, ambush: [['grunt', 1], ['a_brawl', 1], ['a_trapper', 1], ['drone', 2]], director: { pool: [['drone', 3], ['grunt', 4], ['flak', 4], ['swarm', 2], ['turret', 1, 0.25], ['bomber', 1, 0.5]], every: [9.5, 6.5], size: [3, 4], cap: 13, swarmCap: 8, pace: { quiet: [16, 11], skirmish: [24, 30] } } },
  },
  {
    id: 'm3', arena: 'festival', tod0: 0.3, tod1: 0.6, seed: 37, reward: 800, par: 220, layout: 'ring', shape: 'lake', sets: ['gazebo', 'statue'],
    name: ['Course 3 // Street Festival', 'Wave 3 // Carnival Lockdown'],
    brief: ['The festival is the nicest part of the dream. Three stalls need minding: stand by each one until it has sold out, and do not sit down.', 'Hold three checkpoints, one after another, to lock the Chorus out of the carnival district. Every held frame nearby will come for you.'],
    goal: ['Mind the stalls', 'Capture the checkpoints'],
    threats: ['drone', 'grunt', 'roller', 'flak', 'a_trapper', 'a_tether'],
    newcomers: [
      { type: 'a_tether', wait: 26, say: ['Tabs: "A Taffy Puller. It holds you on a string. Hop twice, or duck behind something."', 'T.A.B.S.: NEW CONTACT // LEASH FRAME. HOLDS YOU IN RANGE. STRAIN TWICE WITH DASH OR BREAK LINE OF SIGHT.'] },
      { type: 'a_miner', wait: 30, say: ['Tabs: "A Crumb Dropper. It leaves hot crumbs about. Pop one early or walk away from it."', 'T.A.B.S.: NEW CONTACT // SAPPER FRAME. TIMED CHARGES. SHOOT ONE TO DEFUSE IT OR LEAVE THE RING.'] },
      { type: 'a_burrow', wait: 34, say: ['Tabs: "A Truffle Pig. Watch the crack in the floor. When it stops, move."', 'T.A.B.S.: NEW CONTACT // BORER FRAME. FOLLOW THE GROUND CRACK. WHEN IT STOPS, MOVE.'] },
      { type: 'v_bike', wait: 40, say: ['Tabs: "A Delivery Scooter. It rides rings round you and drops hot crumbs. Pop the crumbs, sidestep its line."', 'T.A.B.S.: NEW CONTACT // OUTRIDER. IT CIRCLES AND DROPS TIMED CHARGES. SIDESTEP ITS LINE.'] },
    ],
    roster: { lean: ['charger', 'roller', 'a_brawl', 'swarm'], slots: [['a_trapper', 1.8, 0.15], ['a_tether', 1.4, 0.3], ['a_miner', 1.5, 0.35], ['a_burrow', 1.4, 0.45], ['a_jump', 1.5, 0.15], ['a_brawl', 2, 0.1], ['scuttler', 2, 0.2], ['v_bike', 1, 0.55]] }, // rushers and trappers who want onto the stall
    garrison: [[['roller', 2], ['grunt', 1]], [['charger', 1], ['swarm', 4]], [['grunt', 1], ['roller', 2]]],
    patrol: [[['charger', 1], ['grunt', 1]]],
    intro: { type: 'charger', say: ['Tabs: "Stampede. It lowers its head before it runs. Be elsewhere when it arrives."', 'T.A.B.S.: NEW CONTACT // RAM FRAME. IT MARKS A LANE, THEN RUNS IT. LEAVE THE LANE.'] },
    obj: { type: 'hold', points: 3, need: 22, director: { pool: [['roller', 4], ['charger', 2, 0.15], ['swarm', 4], ['grunt', 2], ['drone', 2], ['bomber', 1, 0.45], ['heavy', 1, 0.65], ['x_grunt', 1, 0.55]], every: [12, 8.5], size: [2, 3], cap: 10, swarmCap: 7, pace: { quiet: [15, 11], skirmish: [20, 24] } } },
  },
  {
    id: 'm4', arena: 'kitchen', tod0: 0.25, tod1: 0.5, seed: 41, reward: 1050, par: 460, layout: 'line', shape: 'ell', travel: true, sets: ['tower', 'truck'],
    name: ['Course 4 // Kitchen Inspection', 'Wave 4 // Canteen Block Ace'],
    brief: ['The best sleeper at the Long Table runs the dim sum line. Politely relieve them of duty.', 'The Chorus keeps its best pilot on the trunk line under the canteen block. Break the escort, then bring the ace down and wake it.'],
    goal: ['Send the Sous Chef home', 'Bring down the held ace'],
    threats: ['grunt', 'shield', 'sniper', 'medic', 'bomber', 'elite'],
    newcomers: [
      { type: 'a_hook', wait: 30, say: ['Tabs: "A Noodle Lasso. It throws down a line and reels you in. Sidestep the line."', 'T.A.B.S.: NEW CONTACT // GRAPNEL FRAME. IT DRAGS YOU DOWN THE MARKED LANE. SIDESTEP IT.'] },
      { type: 'a_wall', wait: 36, say: ['Tabs: "Tray Twins. All tray from the front. Go round, or send one home and the other wobbles."', 'T.A.B.S.: NEW CONTACT // PHALANX PAIR. FRONT IS PLATE. FLANK, OR DROP ONE TO STAGGER THE OTHER.'] },
      { type: 'v_ram', wait: 40, say: ['Tabs: "A Hurry Truck. It runs straight down the stripe on the floor. Let it meet a wall and it sits down dizzy."', 'T.A.B.S.: NEW CONTACT // RAM TRUCK. IT RUNS THE MARKED LANE. BAIT IT INTO A WALL TO STUN IT.'] },
    ],
    roster: { lean: ['shield', 'sniper', 'medic', 'a_brawl'], slots: [['a_hook', 1.5, 0.25], ['a_trapper', 1.5, 0.2], ['a_tether', 1, 0.2], ['a_brawl', 1.5, 0.15], ['a_split', 1, 0.2], ['v_ram', 0.6, 0.5], ['v_bike', 0.6, 0.4]] }, // a formation: a wall, a long gun behind it, and trappers/hooks holding you for the front line
    garrison: [[['shield', 2], ['sniper', 1]], [['medic', 1], ['grunt', 1]], [['sniper', 1]]], // the first post is a shield wall with a long gun behind it (cmb-squads: the wall mission's posts read as walls; was grunt + sniper). Otherwise plated fronts kept to the waves: with sturdier frames (data/tough.js) four of them made this the longest mission
    patrol: [[['grunt', 2]]],
    intro: { type: 'shield', say: ['Tabs: "A Pie Guard. The front of it is all crust. Do go round."', 'T.A.B.S.: NEW CONTACT // BULWARK FRAME. FRONT PLATE STOPS EVERYTHING. FLANK IT.'] },
    // waves trimmed once frames were made sturdier (data/tough.js): every one of these must go down before the ace lands, and two plated fronts doubled the clear time (83 s to 174 s for the bot)
    // the first wave is a shield wall (data/squads.js `wall`): two linked plates with a lobber behind. The same four frames as the trimmed waves before it (two plates, a lobber, a long gun), grouped so the plates arrive together
    // pressure before the ace (cmb-squads): three rounds, each one formation — the taught wall alone, a lull, then a skirmish line
    // that trades fire and, once it is down to three (carry[k]), the whole wall (three plates, siege, a long gun, a mender) comes in
    // behind it: the last stretch before the ace is two formations at once. gaps[k]: quiet seconds after round k. leanMend: the
    // rounds' kills and the posts near the landing ground drop no repair orb, and from the last round on nothing does, until the
    // ace has landed (battle.js leanMend; earlier quiet moments keep theirs). (A fourth round, a hunter pair, was tried: one reading-player run in three then reached
    // the ace at 41% and lost.)
    obj: { type: 'hunt', waves: [[['shield', 2], ['bomber', 1]], [['grunt', 1], ['a_brawl', 1], ['flak', 1], ['a_trapper', 1]], [['shield', 2], ['bomber', 1], ['sniper', 1]]], gaps: [8, 2], carry: [0, 1], leanMend: true, boss: 'elite', bossOpts: { dmgMul: 0.6, hpMul: 0.8 }, escorts: [['grunt', 1]] }, // bossOpts: bot lost 131-159% of hull here (one loss in three) before the trim
  },
  {
    id: 'm5', arena: 'peak', tod0: 0.45, tod1: 0.75, seed: 53, reward: 1600, par: 210, breaksReality: true, layout: 'open', shape: 'arena',
    name: ['Course 5 // Dessert Service', 'Wave 5 // Dream Broadcaster'],
    brief: ['The Banana Split Giraffe is the pride of the peak, and the reason any of this looks like a market. Bring it down and the lights come up.', 'The broadcaster that carries the Long Table to every sleeper walks on four legs. Destroy it.'],
    goal: ['Bring down the Banana Split Giraffe', 'Destroy the Dream Broadcaster Giraffe'],
    threats: ['giraffe', 'holo', 'drone'],
    obj: { type: 'giraffe' },
  },
  {
    id: 'm6', arena: 'bazaar', tod0: 0.55, tod1: 0.85, seed: 67, reward: 1500, par: 250, layout: 'maze', shape: 'ringroad', sets: ['statue', 'gazebo', 'tower'],
    name: ['Course 6 // Spice Run', 'Wave 6 // Ember Foundry Couriers'],
    brief: ['Three dessert trolleys are doing the rounds of the bazaar and will not stop. You kept the picture, so: trolleys. Each one carries a seating key.','Three couriers carry the Chorus\'s seating keys round the foundry loop. Each key you take costs a block of pilots their seats: the Chorus must hold them by hand or let them go.'],
    goal: ['Catch the runaway trolleys', 'Run down the key couriers'],
    threats: ['flak', 'sniper', 'mortar', 'heavy', 'drone'],
    newcomers: [
      { type: 'a_spot', wait: 26, say: ['Tabs: "A Bell Ringer. When it rings, something drops on the ring. Shoo it off and nothing drops."', 'T.A.B.S.: NEW CONTACT // SPOTTER DRONE. IT MARKS YOU FOR A STRIKE. DOWN IT AND THE STRIKE IS OFF.'] },
      { type: 'a_hazard', wait: 32, say: ['Tabs: "A Spill Sprite. It knocks things over near you and leaves a mess. Mind the puddle."', 'T.A.B.S.: NEW CONTACT // SABOTEUR FRAME. IT RIGS COVER AND DENIES GROUND. LEAVE THE PATCH.'] },
      { type: 'v_gunship', wait: 38, say: ['Tabs: "A Kite Blimp. It floats over along the stripe and sprinkles as it goes. Step off the stripe."', 'T.A.B.S.: NEW CONTACT // GUNSHIP. IT STRAFES THE MARKED LANE. LEAVE THE LANE. ITS ENGINES CAN BE SHOT OUT.'] },
      { type: 'v_van', wait: 38, say: ['Tabs: "A Sweet Van. When its ring closes, little ones hop out. Give it a tap while it is winding up."', 'T.A.B.S.: NEW CONTACT // DISPENSER VAN. IT RELEASES SWARM UNITS. HIT IT DURING THE CHARGE TO JAM IT.'] },
      { type: 'a_decoy', wait: 40, say: ['Tabs: "A Trickster. It draws pretend circles near you. The faint, flickering ones are only for show. Shoo it off and they go."', 'T.A.B.S.: NEW CONTACT // SPOOF DRONE. HOLLOW, FLICKERING MARKS ARE FALSE. NOTHING LANDS. DOWN THE DRONE AND THEY CLEAR.'] },
    ],
    roster: { lean: ['mortar', 'sniper', 'flak', 'a_trapper'], slots: [['a_spot', 2, 0.2], ['a_trapper', 1.8, 0.15], ['a_tether', 1.5, 0.25], ['a_brawl', 1.8, 0.2], ['a_hazard', 1.4, 0.45], ['a_hook', 1.4, 0.25], ['v_gunship', 0.5, 0.55], ['v_van', 0.5, 0.6]] }, // long guns and snares across the ring road: the danger is where you are going, not where you are
    garrison: [[['mortar', 1], ['flak', 1]], [['shield', 2], ['sniper', 1], ['grunt', 1]], [['turret', 2]]], // (the first post is replaced by the taught lancer nest) the second is a shield wall with a long gun behind it (cmb-squads; was sniper + 2 grunts)
    patrol: [[['flak', 2]], [['drone', 3]]],
    intro: { type: 'mortar', say: ['Tabs: "A Ladle. It serves from a long way off. Mind the circles on the floor."', 'T.A.B.S.: NEW CONTACT // MORTAR FRAME. INDIRECT. THE CIRCLE ON THE GROUND IS WHERE IT LANDS.'] },
    obj: { type: 'chase', count: 3, hp: 1400, speed: 7.2, calls: [['drone', 2], ['roller', 1], ['grunt', 1]], director: { pool: [['sniper', 3], ['flak', 3], ['mortar', 2, 0.2], ['drone', 3], ['grunt', 2], ['shield', 2], ['medic', 1, 0.3], ['heavy', 1, 0.55], ['x_flamer', 1, 0.5], ['a_decoy', 0.5, 0.45]], every: [13, 9.5], size: [2, 4], cap: 11, swarmCap: 8, pace: { quiet: [16, 11], skirmish: [26, 32] } } },
  },
  {
    id: 'm7', arena: 'patio', place: 'parade', tod0: 0.6, tod1: 0.95, seed: 71, reward: 1700, par: 280, layout: 'parade', shape: 'pier', sets: ['gazebo', 'truck'],
    pal: [{ cloth1: 0x3f9fb5, roof: 0x3f9fb5, accent: 0x3f9fb5, cloth3: 0xff9a5a }, { glow: 0x7affc8, win: 0x7affc8, cloth1: 0x1f5a62 }], bg: [0xf2c08a, 0x0a0f12],
    name: ['Course 7 // Parade Service', 'Wave 7 // Nursery Convoy'],
    brief: ['Walk the parade float up the avenue. It only rolls while you are beside it. Under the ribbons, as you know, the little ones are asleep on it.','Woken pilots are carrying forty-one hatchlings out on a hauler. It moves only under escort. The Chorus wants them back at the table. Nothing touches the little ones.'],
    goal: ['Walk the float up the avenue', 'Escort the nursery convoy'],
    threats: ['grunt', 'flak', 'roller', 'mortar', 'heavy'],
    newcomers: [
      { type: 'a_stalk', wait: 30, say: ['Tabs: "A Shy Soufflé. You will only see a shimmer. Touch it once and it shows itself."', 'T.A.B.S.: NEW CONTACT // WRAITH FRAME. CLOAKED. WATCH FOR THE SHIMMER. ANY HIT REVEALS IT.'] },
      { type: 'a_lull', wait: 34, say: ['Tabs: "A Music Box. Its tune makes you dawdle. Step out of earshot, or give it a tap."', 'T.A.B.S.: NEW CONTACT // LULL EMITTER. SLOW FIELD. LEAVE IT OR HIT THE EMITTER TO SILENCE IT.'] },
      { type: 'v_relay', wait: 40, say: ['Tabs: "A Music Van. Everyone near it gets livelier while its aerial is up. Knock the aerial off."', 'T.A.B.S.: NEW CONTACT // RELAY TRUCK. NEARBY FRAMES HIT HARDER WHILE ITS MAST IS UP. SHOOT THE MAST.'] },
      { type: 'v_harvest', wait: 44, say: ['Tabs: "A Tidy Cart. It is clearing the tables early. Stop it before it leaves and it pays up."', 'T.A.B.S.: NEW CONTACT // HARVESTER. IT COLLECTS WHOEVER IS LYING OUT. STOP IT AND THEY COME BACK.'] },
      { type: 'a_jam', wait: 44, say: ['Tabs: "A Steam Kettle. It fogs up a patch of the little map. The kettle is somewhere in the steam. Find it and give it a tap."', 'T.A.B.S.: NEW CONTACT // JAMMER DRONE. IT BLANKS A PATCH OF THE MINIMAP. THE EMITTER IS INSIDE THE PATCH. FIND IT. STOP IT.'] },
    ],
    roster: { lean: ['heavy', 'charger', 'a_brawl', 'roller', 'flamer'], slots: [['a_brawl', 2, 0.1], ['a_trapper', 1.6, 0.2], ['a_tether', 1.2, 0.25], ['a_stalk', 1.2, 0.35], ['a_lull', 1.2, 0.45], ['a_burrow', 1.2, 0.2], ['v_relay', 0.5, 0.55]] }, // things that walk at the float and have to be stopped short of it
    garrison: [[['heavy', 1], ['grunt', 1]], [['charger', 1], ['roller', 2]], [['flamer', 1], ['grunt', 1]]],
    patrol: [[['roller', 3]]],
    intro: { type: 'heavy', say: ['Tabs: "A Casserole. Slow, and it takes a great deal of finishing."', 'T.A.B.S.: NEW CONTACT // SIEGE FRAME. SLOW, THICK PLATE, LONG BURSTS. DO NOT TRADE WITH IT.'] },
    obj: { type: 'escort', hp: 3400, speed: 1.55, goalShare: 0.14, director: { pool: [['roller', 4], ['charger', 3], ['grunt', 2], ['flamer', 2], ['swarm', 3], ['mortar', 1, 0.1], ['heavy', 2, 0.3], ['bomber', 1, 0.4], ['x_charger', 1, 0.5], ['a_jam', 0.5, 0.5], ['shield', 1.5, 0.2]], every: [9.5, 7], size: [2, 4], cap: 11, swarmCap: 10, pace: { quiet: [11, 7], skirmish: [24, 30] } } },
  },
  {
    id: 'm8', arena: 'kitchen', place: 'banquet', tod0: 0.4, tod1: 0.7, seed: 83, reward: 2000, par: 520, layout: 'halls', shape: 'cross', travel: true, sets: ['truck', 'tower', 'statue'],
    pal: [{ cloth1: 0x2f8f6a, roof: 0x2f8f6a, accent: 0x2f8f6a }, { glow: 0xff7a2a, win: 0xff7a2a }], bg: [0xd8c8a8, 0x0c0806],
    name: ['Course 8 // Stockpot Duty', 'Wave 8 // Furnace Warden'],
    brief: ['The big stockpot is boiling over, and it will not let anyone near the stove. The bunting is up by request. Under the lid, somebody is holding a door.','A siege hull guards the last trunk line to the vault. Its pilot was free, and went back. It holds doors. It is the thing it knows how to do.'],
    goal: ['Take the Stockpot off the heat', 'Bring down the Warden'],
    threats: ['heavy', 'flamer', 'carrier', 'shield', 'warden'],
    newcomers: [
      { type: 'a_conduct', wait: 30, say: ['Tabs: "The Bandleader. Everyone near it keeps its beat. Send it home first and they all trip."', 'T.A.B.S.: NEW CONTACT // CONDUCTOR FRAME. NEARBY FRAMES ACT ON ITS BEAT. DOWN IT AND THEY STAGGER.'] },
    ],
    roster: { lean: ['carrier', 'flamer', 'shield', 'a_brawl', 'turret'], slots: [['a_conduct', 1.2, 0.4], ['a_trapper', 1.4, 0.2], ['a_brawl', 1.5, 0.15], ['a_lull', 1, 0.3], ['v_ram', 0.35, 0.4], ['v_van', 0.35, 0.5]] }, // a held door: nests, heat and plate, and things that make more things
    garrison: [[['shield', 2], ['sniper', 1], ['grunt', 1]], [['flamer', 1], ['a_lull', 1]], [['turret', 2]]], // a shield wall with a long gun behind (cmb-squads; was carrier + shield: the carrier is still met as the newcomer)
    patrol: [[['flamer', 1], ['grunt', 1]]],
    intro: { type: 'carrier', say: ['Tabs: "Mother Hen. She keeps sending the little ones out. See to her first."', 'T.A.B.S.: NEW CONTACT // CARRIER FRAME. IT LAUNCHES DRONES UNTIL IT IS DOWN. PRIORITY.'] },
    // pressure before the Warden (cmb-squads): three rounds, each one formation — the taught cell, a lull, then a mortar battery
    // with escorts to close on and, once it is down to one (carry), a shield wall with siege behind it. Repair orbs are lean
    // until the Warden has landed (leanMend, as m4).
    obj: { type: 'hunt', waves: [[['medic', 1], ['shield', 1], ['flamer', 1]], [['mortar', 2], ['grunt', 1]], [['shield', 2], ['mortar', 1], ['sniper', 1]]], gaps: [8, 2], carry: [0, 1], leanMend: true, boss: 'warden', bossOpts: { dmgMul: 0.38, hpMul: 0.66 }, escorts: [['turret', 1]] }, // bossOpts: Enemy options for the hunted boss (measured: an untuned Warden outdamages everything else on the level together)
  },
  {
    id: 'm9', arena: 'festival', place: 'nightfair', tod0: 0.7, tod1: 1.0, seed: 97, reward: 2300, par: 330, layout: 'gauntlet', shape: 'crescent', sets: ['tower', 'truck'],
    pal: [{ cloth1: 0x7a4acf, roof: 0x3a2a6a, accent: 0x7a4acf, glow: 0xffb04a }, { glow: 0x49ff8a, glow2: 0xff3b2a, win: 0x49ff8a }], bg: [0xc88aa8, 0x060a08],
    name: ['Course 9 // Last Orders', 'Wave 9 // The Offer'],
    brief: ['Everyone wants you seated at once. Three rushes, with a breath between. It is a picture of a dinner service, kept on purpose. The hands are real.','You refused a seat. Every frame the Chorus can still reach comes down the street in three assaults. Outlast them, then wake what is left.'],
    goal: ['Get through the dinner rush', 'Break the gauntlet'],
    threats: ['blinker', 'charger', 'carrier', 'medic', 'heavy', 'flamer'],
    newcomers: [
      { type: 'a_relink', wait: 30, say: ['Tabs: "A Table Setter. It tidies up after you and sets the little ones back out. Interrupt it."', 'T.A.B.S.: NEW CONTACT // RELINK FRAME. IT RESTORES DOWNED UNITS. A SOLID HIT BREAKS THE CHANNEL.'] },
    ],
    roster: { lean: ['blinker', 'charger', 'a_brawl', 'swarm'], slots: [['a_brawl', 2, 0], ['a_trapper', 1.6, 0.1], ['a_tether', 1.2, 0.15], ['a_relink', 1, 0.3], ['a_conduct', 1, 0.45], ['a_split', 2, 0.1], ['a_jump', 2, 0], ['a_miner', 1.2, 0.2], ['a_spot', 1, 0.3], ['hopper', 2, 0], ['scuttler', 2, 0], ['v_bike', 0.6, 0.2], ['v_relay', 0.4, 0.4], ['v_gunship', 0.4, 0.5]] }, // everything at once, and some of it will not stay where you saw it
    intro: { type: 'blinker', say: ['Tabs: "Sugar Rush. It is never where you last saw it. Watch for where it lands."', 'T.A.B.S.: NEW CONTACT // PHASE FRAME. IT RELOCATES. THE MARK ON THE GROUND IS THE EXIT POINT.'] },
    // (cmb-squads) timed so the last rush is over (2.5 + 28 + 12 + 28 + 12 + 14 = 96.5 s) before the crawler arrives at 105 s
    // (vehmissions.js VEHM.crawler.at); whatever of it is still up then falls back to the crawler's flanks and fires only marked shots (bosscover.js)
    obj: { type: 'rush', rest: 12, reach: 40, leanMend: true, minT: 112, rushes: [
      { time: 28, burst: [['charger', 2], ['roller', 2], ['swarm', 6]] }, // a ram pack behind a swarm screen (cmb-squads: each rush before the crawler is one formation)
      { time: 28, burst: [['grunt', 2], ['heavy', 1], ['flak', 1]] }, // a skirmish line that walks in and trades: break it at the flag
      { time: 14, burst: [['heavy', 1], ['mortar', 1], ['blinker', 2]] }, // lands about 10 s before the Road Warden (vehmissions.js VEHM.crawler.at 105): the last push of the lead-in; still no medic on top of it
    ], director: { pool: [['blinker', 3], ['grunt', 3], ['roller', 3], ['swarm', 4], ['charger', 2], ['flak', 2], ['bomber', 1, 0.3], ['medic', 1, 0.5], ['heavy', 1, 0.6], ['a_decoy', 0.5, 0.3], ['a_jam', 0.5, 0.45], ['shield', 2, 0.1], ['mortar', 1, 0.2]], every: [12, 9], size: [2, 3], cap: 8, swarmCap: 10, pace: 'steady' } },
  },
  {
    id: 'm10', arena: 'peak', place: 'vault', tod0: 0.85, tod1: 1.0, seed: 101, reward: 3200, par: 240, final: true, layout: 'open', shape: 'bowl',
    pal: [{ cloth1: 0xc48aff, roof: 0xc48aff, accent: 0xc48aff }, { glow: 0xff4a9a, win: 0xff4a9a }], bg: [0xdcd0f4, 0x0a050c],
    name: ['Course 10 // The Long Table', 'Wave 10 // Final Gate'],
    brief: ['The Maître d’ is at the head of the Long Table, keeping your seat warm. The dream with the lights on, kept on purpose. Forty-one hatchlings hold it up.','The Chorus: forty-one frightened hatchlings holding on to each other, and to hundreds of pilots besides. Break its place settings, then sever it.'],
    goal: ['Close the Long Table', 'Sever the Chorus'],
    threats: ['overmind', 'node', 'roller', 'drone'],
    obj: { type: 'overmind' },
  },
];

export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export const THREAT_NAMES = {
  giraffe: ['Banana Split Giraffe', 'Dream Broadcaster Giraffe'],
  overmind: ['The Maître d’', 'The Chorus'],
  node: ['Place Setting', 'Choir Node'],
};
