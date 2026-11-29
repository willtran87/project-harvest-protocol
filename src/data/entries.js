// @ts-check
// Entrances: the numbers behind how hostiles come into a fight (src/game/entries.js is the registry and the chooser,
// entries-sky.js the arrivals from above; the vehicle, level and story methods are in entries-veh/-level/-story.js).
// Every pair of lines is [market, war]: the market layer never uses a combat word (tests/naming-audit.mjs).
export const ENTRY = {
  // ---- where (rule: never on top of the player, never in the dash path, never somewhere unreachable; seen when possible)
  minDist: 10,                 // nobody becomes active closer to the player than this (a called group lands round whoever called it, but still this far off when there is room)
  maxDist: 30,                 // nor further: beyond this an entrance is off the screen
  band: [11, 17],              // the middle distance an entrance is best seen at; the chooser scores sites inside it highest
  clear: 5.5,                  // at the moment of release: anything that is not a marked landing is moved out to this far from the player
  dash: { reach: 12, half: 0.55 }, // not in the dash path: this far ahead of a moving player, this many radians either side of its heading
  seenK: 3,                    // how much a site on the screen is preferred over one that is not
  choose: { ms: 0.8 },
  sitesMax: 5,                 // of a method's sites, only this many (the best placed for the player) are weighed per choice         // the chooser's share of one frame: picking a way in is spread over frames (docs/PERFORMANCE.md: no action over 4 ms)
  tries: 16,                // candidate points looked at for a method that can happen anywhere
  // ---- when (rule: announced first, with time to react; longer for a bigger threat; a short readable sequence)
  lead: [1.5, 3.4],            // seconds from the announcement to the first unit appearing: threat 0 and threat 1
  stagger: [0.28, 0.5],        // seconds between the units of one entrance: threat 0 and threat 1
  threat: { weight: 9, elite: 0.2, big: 0.3 }, // a group's threat 0..1: its frame weight over `weight`, plus this per elite, plus this for a set-piece peak
  timeout: 14,                 // seconds after its lead that an entrance still holding units hands them to the default drop
  sayEvery: 4,                 // seconds between spoken lines for ordinary arrivals (a peak always gets its banner)
  // ---- arriving is a protected window (src/game/arrival.js: hits glance off, it cannot attack; capped at ARRIVE.cap)
  exposed: 2.6,                // seconds a hostile that did not unfold from a pod stays protected after it shows (sooner once it is in reach of its target)
  // ---- variety (rule: no method twice running; two or three signature methods per mission)
  variety: { again: 0.06, recent: 0.55, signature: 1.5, signatures: 3, jitter: 0.7 }, // score multipliers: the same method as last time, the one before, a signature of this mission; jitter: random share of the score
  // ---- place (rule: sky in the open, doors and lifts indoors, boats on water, tunnels in corridors). A method's fits() reads these.
  open: { rays: 8, reach: 6.5 }, // openness of a place: the share of this many sight lines of this length that are clear
  // ---- pods by weight (entries-sky.js, drops.js)
  pod: {
    light: { fall: 0.55, lead: 0.75, mark: 0.4 },   // small machines: fast single pods; lead is a multiplier on the announcement
    frame: { fall: 0.8, lead: 1, mark: 0.5 },
    heavy: { fall: 1.5, lead: 1.3, mark: 1.5, dmg: 2, crater: 1.7, wreck: 110 }, // slow, heavily marked (a second ring), hurts twice as much inside it and craters
    heavyAt: 1.15,             // a frame this wide or wider (or any elite or boss) is heavy
    swarmPer: 3,               // small bots to a light pod
    gap: 3.3, back: 4.6,       // formation drop: spacing along a row, and between rows (front first)
  },
  // ---- craft overhead (dropship pass, rappel, the slow descent): they can be shot
  ship: { hp: 260, radius: 2.3, height: 8.5, speed: 17, run: 44, podFall: 0.62, every: 0.5, hurt: 0.65, scatter: [3.5, 7], stun: 1.3, shadow: 3.2 },
  rappel: { hp: 200, hover: 7.5, slide: 0.95, every: 0.55, hold: 0.25, ring: 2.6, lines: 4 },
  chute: { hp: 90, fall: 2.8, height: 11, sway: 1.1, radius: 1.5, cut: 0.5, hurt: 0.6, stun: 1.5 },
  shell: { fall: 1.1, arc: 13, from: 38, dmg: 10, crack: 0.35 },
  swoop: { T: 1.5, from: 26, height: 9, side: 12 },
  lz: { hold: 6.5, delay: 1.4, stun: 0.8 }, // holding a landing zone: a craft will not unload within `hold` of the player; it moves on, loses `delay` seconds and its load lands off balance
  // ---- sleeping garrisons: packed on a cradle with a lamp, and a real power-up when alerted
  dormant: { wake: 1.15, stagger: 0.16, pad: 1.25, lamp: [0xff3020, 0xffb02e], near: 70 },
};

// What the player is told. `say` for an ordinary arrival (a float line by the player), `big` for a set-piece (a banner).
export const ENTRY_TEXT = {
  pod: { say: ['Dropping in!', 'REINFORCEMENTS // DROP-IN'], big: ['A whole table is dropping in!', 'ASSAULT // MASS DROP-IN'] },
  heavy: { say: ['Big delivery! Mind your head!', 'HEAVY DROP // CLEAR THE MARK'], big: ['The big hampers are coming down!', 'ASSAULT // HEAVY DROP'] },
  dropship: { say: ['Delivery blimp overhead!', 'DROPSHIP // PASS INBOUND'], big: ['The blimp is unloading everything!', 'ASSAULT // DROPSHIP PASS'] },
  rappel: { say: ['They are sliding down ribbons!', 'RAPPEL // LINES DOWN'], big: ['Ribbons everywhere! Here they come!', 'ASSAULT // RAPPEL TEAMS'] },
  chute: { say: ['Hampers on balloons!', 'GRAV-CHUTES // SLOW DESCENT'], big: ['The sky is full of balloons!', 'ASSAULT // GRAV-CHUTE WAVE'] },
  shell: { say: ['Special delivery, incoming!', 'SHELL DELIVERY // INBOUND'], big: ['Parcels raining in!', 'ASSAULT // SHELL DELIVERY'] },
  swoop: { say: ['Something is swooping in!', 'FLYERS // BANKING IN'], big: ['A whole flock is swooping in!', 'ASSAULT // FLYER WING'] },
  dormant: { say: ['Oh! Company!', 'CONTACT'], wake: ['Stirring…', 'POWERING UP'] },
  shot: { say: ['Pop! Down it comes!', 'CRAFT DOWN // LOAD SCATTERED'] },
  lz: { say: ['No room to land here!', 'LANDING ZONE DENIED'] },
};

// Signature methods by mission: the chooser favours these (variety.signature), so each mission has its own two or three
// ways in. A method that is not registered, or does not fit anywhere on the level, is simply passed over.
export const ENTRY_SIGNATURE = {
  m1: ['pod', 'door', 'chute'],
  m2: ['pod', 'tram', 'rappel'],
  m3: ['dropship', 'carrier', 'breach'],
  m4: ['rappel', 'lift', 'van'],
  m5: ['chute', 'door', 'float'],
  m6: ['dropship', 'boat', 'burrow'],
  m7: ['rappel', 'tram', 'crawler'],
  m8: ['dropship', 'trunk', 'shell'],
  m9: ['chute', 'gate', 'fabricator'],
  m10: ['dropship', 'rappel', 'tap'],
};
