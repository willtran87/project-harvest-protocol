// @ts-check
// Entrances by vehicle, by the level, and by each layer's own means (src/game/entries-kit.js and the entries-*.js files
// that register methods with it). Pure data: every number a method uses is here. Text pairs are [market, war].
//
// A method is a short staged sequence: tell (a ground mark, a sound and a map ping at the place, nothing else yet) ->
// open (its prop moves: a shutter rolls up, a mound heaves, a lid flips) -> out (the hostiles come out one at a time,
// folded and taking extra damage until they have straightened up) -> close.
export const WAYS = {
  // how long the tell lasts before anything opens: base + perCost x the group's cost (data: ENEMY_DEFS[type].cost), within [min, max]
  tell: { base: 1.5, perCost: 0.05, min: 1.5, max: 3.2, big: 0.8 /* added for a peak group, an elite or a boss */ },
  gap: 0.5,            // seconds between one hostile stepping out and the next
  minDist: 13,         // nothing comes in closer to the player than this ...
  maxDist: 46,         // ... or further than this (it would not be seen or heard)
  dashClear: 7,        // nor within this of the line the player is moving along (they could dash straight into it)
  best: 22,            // the distance a way in is best at: in view at the edge of the screen
  seen: 9,             // how much better a place is when it is inside the picture right now (in the units of distance from `best`)
  wait: 6,             // seconds a hostile waits for its frame from the pool before one is built for it on the spot
  hop: 0.55,           // seconds for the last hop from a prop to the ground
  vulnerable: 1.5,     // (name kept) > 0 flags a hostile as still coming out: protected while it does (src/game/arrival.js); a boss's unfold factor
  deny: { stun: 1.6, hull: 0.25 }, // a source broken while hostiles are still inside: those spilled out are stunned this long and lose this share of hull
  repeat: 2,           // a way in is not used again until this many others have been (the variety rule, for the methods kept here)
  stats: true,
  open: { tries: 900, keep: 420 },
  formOut: 5,          // a planned squad walking out of a way in forms up this far in front of the mouth (formations.js dropForm), front row nearest the player  // open ground measured behind the loading screen for the floor props (lift, mound, hatch, transports): spots tried / kept
  // ---- by the level ----
  door: { open: 0.7, close: 0.5, blockR: 2.4, blockWait: 4, maxR: 1.75, reach: 3.4, callReach: 46 },   // blockR: a hull parked this close outside the doorway (or the player standing in it) blocks it; blockWait: then the group goes another way; callReach: how far from a calling leader its door may be
  lift: { open: 0.6, rise: 1.5, depth: 3.1, r: 2.7, per: 4, blockR: 2.2 },              // per: hostiles a platform brings up at once; blockR: the player standing on the plate holds it shut
  burrow: { grow: 1.0, hp: 170, r: 1.7, climb: 0.7 },                                   // hp: break the mound before they are out and the rest never come
  hatch: { open: 0.45, climb: 0.65, blockR: 1.6 },
  breach: { thumps: 3, thump: 0.55, burst: 13, dmg: 14, r: 2.6 },                       // the burst is marked for all of the tell; dmg / r: the flying panel
  climb: { hook: 0.5, climb: 0.9, depth: 2.4 },
  pad: { run: 0.5, arc: 1.15, height: 7, range: [10, 15] },
  gate: { rise: 0.9, march: 2.6, row: 1.5, wid: 2.3 },
  gangway: { lower: 0.85, len: 7.5, speed: 5.2 },
  roof: { climb: 0.6, run: 4.6, jump: 0.75, y: 3.75 },
  disguise: { rattle: 1.3, near: 20, cap: 2, n: 3, hp: 260 },                           // n: how many are set out on a level
  // ---- by each layer's own means ----
  cake: { pop: 0.5, climb: 0.7, cap: 5, hp: 420, n: 2 },                                // market: giant cake / pie / hamper. war: burnt-out hulk
  fab: { build: 1.5, cap: 4, hp: 380, n: 1 },                                           // war: a fabricator puts them together one at a time. market: the big hamper
  barrel: { speed: 9, len: 16, wid: 1.7, warn: 1.1, dmg: 10, push: 9, n: 3, crack: 0.5 },
  cable: { lower: 1.2, y: 15, n: 4 },
  tap: { lower: 1.3, y: 9, off: 2.6, cap: 3 },                                          // a Choir Tap puts out at most `cap` a time, and nothing once it is cut
  remains: { crawl: 0.9, cap: 2, minR: 1.0 },
  raise: { every: 26, T: 3.2, reach: 15, hull: 0.5, first: 40, cap: 2 },                 // war: a support or an elite stands a fallen husk back up: T seconds, visible; stop the raiser and it fails
  flare: { T: 2.6, r: 3.2, near: 30 },                                                   // a signaller holds still this long; defeat it first and the group does not come
  // ---- by vehicle (HVeh kinds that carry a group: src/game/hvehicles.js `_carrier`) ----
  veh: {
    chance: 0.5,        // share of reinforcement groups the director may hand to a vehicle when one fits (was HVEH.carrier.chance = 0.14)
    minTier: 1,         // not on the first mission
    min: 2,             // smallest group worth a vehicle
    giveUp: 8,          // seconds on the road after which a transport opens wherever it has got to
    far: 40,            // furthest a transport starts from where it will open, in metres (it must be there inside the registry's timeout)
    file: 0.34,         // seconds between hostiles filing out behind the hull
    weak: 0.5,          // unloading with less hull than this share: the group comes out stunned (deny.stun)
    backup: 5.5,        // metres a van reverses up to where it opens
    truck: { hp: 520, speed: 6.6 }, boat: { hp: 560, speed: 5.4, off: 15 }, float: { hp: 900, speed: 3.4, cargo: 6 },
    gondola: { hp: 380, speed: 6.5, y: 6.4, lower: 1.1 }, trolley: { hp: 170, speed: 8.2, cargo: 2 }, rider: { skid: 0.55, stay: 0.4 },
    peel: { lead: 2.2 },                                                                  // seconds the convoy runs together before the loaded one turns in
    bays: { every: 22, first: 10, group: [['grunt', 2]], cap: 4, tell: 1.1 },             // the crawler's side bays
    tram: { roof: 2, jump: 0.7, wait: 14, roofY: 3.3 },                                   // roof: how many ride on top and jump down at the halt
  },
  // ---- who prefers what ----
  // a squad template (data/squads.js) comes in its own way when the level has one: first that fits wins
  squad: { wall: ['gate', 'door', 'float'], pack: ['breach', 'burrow', 'van'], nest: ['roof', 'gondola', 'lift'], battery: ['lift', 'carrier', 'boat'], cell: ['hatch', 'disguise', 'trunk'], hunters: ['pad', 'rider', 'climb'], line: ['door', 'carrier', 'gate'] },
  // an elite's own entrance, by the kind it is the head of (anything else: `other`)
  elite: { shield: 'gate', heavy: 'gate', charger: 'breach', flak: 'breach', sniper: 'roof', mortar: 'lift', medic: 'lift', flamer: 'burrow', bomber: 'burrow', blinker: 'hatch', grunt: 'door', carrier: 'lift', other: 'lift' },
  boss: ['breach', 'gate', 'lift'],  // a boss comes through the level's edge when it has one to come through, else up on the big lift
  fitK: 0.85,          // how strongly these ways in bid against the plain drop: a method's score with the chooser is its weight x this (the pod's is 0.35 to 1 by how open the place is). Raise it and fewer groups come by pod.
  nearReach: 28,      // a group called to a spot (an escort, a summons) only uses a way in within this far of it
  bossReach: 34,      // ... if that place is within this far of where the boss was due (else it comes down in its pod as before)
};

// what is said at the place when a way in is announced (float text), and on the strip when the group is a big one
export const WAY_TEXT = {
  door: [['Shutter going up!', 'SHUTTER OPENING'], ['A whole table is coming out of the pantry!', 'SHUTTER UP // HOSTILES FILING OUT']],
  lift: [['Dumbwaiter coming up!', 'LIFT RISING'], ['The dumbwaiter is bringing a party up!', 'CARGO LIFT // SQUAD RISING']],
  burrow: [['Something is digging!', 'TUNNELLING CONTACT'], ['They are digging their way up!', 'TUNNELLERS // BREAK THE MOUND']],
  hatch: [['Cellar hatch!', 'HATCH OPENING'], ['Up from the cellar!', 'HOSTILES IN THE HATCHWAY']],
  breach: [['Knock knock!', 'WALL BREACH IMMINENT'], ['They are coming through the fence!', 'BREACH // STAND CLEAR OF THE WALL']],
  climb: [['Somebody is climbing up!', 'CLIMBERS ON THE EDGE'], ['Up over the edge they come!', 'CLIMBERS // WATERLINE']],
  pad: [['Boing! Incoming!', 'LAUNCH PAD CONTACT'], ['They are bouncing in!', 'HOSTILES OFF THE LAUNCH PAD']],
  gate: [['The gate is going up!', 'GATE RAISING'], ['A whole queue is marching in at the gate!', 'GATE OPEN // COLUMN MARCHING IN']],
  gangway: [['Gangplank down!', 'GANGWAY LOWERING'], ['They are walking the plank in!', 'GANGWAY DOWN // HOSTILES CROSSING']],
  roof: [['Up on the roof!', 'ROOFTOP CONTACT'], ['They are jumping down off the roof!', 'HOSTILES ON THE ROOF']],
  disguise: [['That stall just moved!', 'CONTACT // IT WAS NOT CARGO'], ['Those were not stalls!', 'AMBUSH // DISGUISED FRAMES']],
  cake: [['Surprise in the cake!', 'MOVEMENT IN THE HULK'], ['They are climbing out of the cake!', 'HOSTILES LEAVING THE HULK']],
  fabricator: [['The big hamper is opening!', 'FABRICATOR RUNNING'], ['The hamper keeps handing them out!', 'FABRICATOR // BREAK IT TO STOP THEM']],
  barrel: [['Barrels rolling in!', 'DRUMS INBOUND'], ['Mind the barrels!', 'ROLLING DRUMS // CLEAR THE LANE']],
  trunk: [['Coming down the rope!', 'CABLE DROP'], ['Down the ropes they come!', 'TRUNK CABLES // HOSTILES DESCENDING']],
  tap: [['', 'CHOIR TAP // FEEDING'], ['', 'CHOIR TAP FEEDING // CUT IT']],
  remains: [['', 'MOVEMENT IN THE REMAINS'], ['', 'HOSTILES IN THE REMAINS']],
  flare: [['Ringing for a table!', 'FLARE UP // DROP THE SIGNALLER'], ['Stop the one ringing the bell!', 'SIGNALLER CALLING // DROP IT']],
  raise: [['', 'HUSK RISING'], ['', 'HUSK RISING // DROP THE RAISER']],
  crawler: [['The roller is letting more out!', 'CRAWLER BAYS OPENING'], ['The roller is letting a party out!', 'CRAWLER // BAYS DEPLOYING']],
  tram: [['Somebody is riding the tram in!', 'HOSTILES ABOARD THE TRAM'], ['A full tram is pulling in!', 'TRAM // HOSTILES DISEMBARKING']],
  carrier: [['A lunch wagon is pulling up!', 'CARRIER INBOUND'], ['Lunch wagon! Stop it before it parks!', 'CARRIER INBOUND // STOP IT']],
  van: [['A delivery van is backing up!', 'TRANSPORT REVERSING IN'], ['Delivery! Stop the van before it opens!', 'TRANSPORT // STOP IT BEFORE THE DOORS']],
  boat: [['A boat is coming in to land!', 'LANDING CRAFT INBOUND'], ['Boat party! Stop it before it lands!', 'LANDING CRAFT // SINK IT']],
  float: [['A parade float is rolling in!', 'COLUMN CAR INBOUND'], ['The float is full of them!', 'COLUMN CAR // STOP IT']],
  gondola: [['A gondola is coming down!', 'CABLE CAR DESCENDING'], ['Gondola! Bring it down before it lands!', 'CABLE CAR // SHOOT IT DOWN']],
  trolley: [['Trolley service!', 'CART INBOUND'], ['Trolley service! Tip it over!', 'CARTS INBOUND // STOP THEM']],
  rider: [['Scooters skidding in!', 'OUTRIDERS DISMOUNTING'], ['Scooters! They are hopping off!', 'OUTRIDERS // DISMOUNTING']],
  peel: [['A wagon is leaving the queue!', 'CONVOY // ONE PEELING OFF'], ['One of that queue is pulling in here!', 'CONVOY // TRANSPORT PEELING OFF']],
};

// spoken at the moment something is denied
export const WAY_DENY = {
  blocked: ['The way out is blocked!', 'EXIT BLOCKED'], held: ['Something is standing on it!', 'PLATE HELD DOWN'],
  broken: ['That stopped them!', 'SOURCE DESTROYED'], cut: ['', 'SIGNAL LOST // FEED CUT'], flare: ['Nobody heard the bell!', 'SIGNAL CANCELLED'],
  spill: ['Out they tumble!', 'SQUAD SPILLED // STUNNED'], weak: ['Shaken up!', 'SQUAD SHAKEN'], raise: ['', 'RAISE BROKEN'], lost: ['Nobody got out!', 'SQUAD LOST WITH TRANSPORT'],
};
