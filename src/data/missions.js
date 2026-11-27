// Mission list. Text pairs are [cozy, horror]. The first five run in the cozy
// illusion on a first playthrough; the layer breaks when the Giraffe falls.
export const MISSIONS = [
  {
    id: 'm1', arena: 'patio', seed: 11, reward: 450, par: 100, layout: 'cross', shape: 'trail', travel: true, sets: ['gazebo', 'statue'],
    name: ['Course 1 // Breakfast Rush', 'Wave 1 // Ration Patio Sweep'],
    brief: ['Sleepers in frames are minding the breakfast patio for the Long Table. Send each one home: break the frame and the sleeper wakes.', 'Chorus-held frames hold the ration courtyard. Disable every frame. The pilots wake when the frame goes down.'],
    goal: ['Send every sleeper home', 'Disable all held frames'],
    threats: ['drone', 'swarm', 'grunt', 'roller'],
    obj: { type: 'exterminate', waves: [[['drone', 3], ['swarm', 5]], [['grunt', 2], ['drone', 3]], [['grunt', 2], ['charger', 1], ['roller', 2]]] },
  },
  {
    id: 'm2', arena: 'docks', seed: 23, reward: 650, par: 170, layout: 'piers', shape: 'islands', sets: ['truck', 'tower'],
    name: ['Course 2 // Catch of the Day', 'Wave 2 // Protein Dock Uplink'],
    brief: ['Four crates of the morning catch are still out on the piers. Fetch each one and carry it to the big pot. The market will object.', 'Four signal boosters are stranded on the piers. Haul each one to the uplink so Tabs can reach the sleepers in the sealed sectors.'],
    goal: ['Fetch the morning catch', 'Recover the signal boosters'],
    threats: ['turret', 'grunt', 'drone', 'flak'],
    obj: { type: 'deliver', count: 4, ambush: [['grunt', 1], ['drone', 2]], director: { pool: [['grunt', 3], ['drone', 3], ['flak', 1], ['swarm', 2], ['turret', 1, 0.25], ['bomber', 1, 0.5], ['charger', 1, 0.4]], every: [10.5, 7.5], size: [2, 4], cap: 7 } },
  },
  {
    id: 'm3', arena: 'festival', seed: 37, reward: 800, par: 0, layout: 'ring', shape: 'lake', sets: ['gazebo', 'statue'],
    name: ['Course 3 // Street Festival', 'Wave 3 // Carnival Lockdown'],
    brief: ['The festival is the nicest part of the dream. Three stalls need minding: stand by each one until it has sold out, and do not sit down.', 'Hold three checkpoints, one after another, to lock the Chorus out of the carnival district. Every held frame nearby will come for you.'],
    goal: ['Mind the stalls', 'Capture the checkpoints'],
    threats: ['drone', 'grunt', 'roller', 'flak'],
    obj: { type: 'hold', points: 3, need: 24, director: { pool: [['drone', 3], ['grunt', 3], ['roller', 3], ['swarm', 3], ['flak', 2, 0.35], ['charger', 1, 0.4], ['bomber', 1, 0.55], ['heavy', 1, 0.6], ['x_grunt', 1, 0.5]], every: [9.6, 6.2], size: [2, 4], cap: 8 } },
  },
  {
    id: 'm4', arena: 'kitchen', seed: 41, reward: 1050, par: 210, layout: 'line', shape: 'ell', travel: true, sets: ['tower', 'truck'],
    name: ['Course 4 // Kitchen Inspection', 'Wave 4 // Canteen Block Ace'],
    brief: ['The best sleeper at the Long Table runs the dim sum line. Politely relieve them of duty.', 'The Chorus keeps its best pilot on the trunk line under the canteen block. Break the escort, then bring the ace down and wake it.'],
    goal: ['Send the Sous Chef home', 'Wake the held ace'],
    threats: ['grunt', 'shield', 'sniper', 'medic', 'bomber', 'elite'],
    obj: { type: 'hunt', waves: [[['grunt', 2], ['shield', 1], ['sniper', 1]], [['sniper', 1], ['x_shield', 1], ['medic', 1], ['flamer', 1]]], boss: 'elite', escorts: [['grunt', 2]] },
  },
  {
    id: 'm5', arena: 'peak', seed: 53, reward: 1600, par: 240, breaksReality: true, layout: 'open', shape: 'arena',
    name: ['Course 5 // Dessert Service', 'Wave 5 // Dream Broadcaster'],
    brief: ['The Banana Split Giraffe is the pride of the peak, and the reason any of this looks like a market. Bring it down and the lights come up.', 'The broadcaster that carries the Long Table to every sleeper walks on four legs. Destroy it.'],
    goal: ['Bring down the Banana Split Giraffe', 'Destroy the Dream Broadcaster Giraffe'],
    threats: ['giraffe', 'holo', 'drone'],
    obj: { type: 'giraffe' },
  },
  {
    id: 'm6', arena: 'bazaar', seed: 67, reward: 1500, par: 240, layout: 'maze', shape: 'ringroad', sets: ['statue', 'gazebo', 'tower'],
    name: ['Course 6 // Spice Run', 'Wave 6 // Ember Foundry Couriers'],
    brief: ['Three dessert trolleys are doing the rounds of the bazaar and will not stop.', 'Three couriers carry the Chorus\'s seating keys round the foundry loop. Each key you take frees a block of pilots from their seats.'],
    goal: ['Catch the runaway trolleys', 'Run down the key couriers'],
    threats: ['flak', 'sniper', 'mortar', 'heavy', 'drone'],
    obj: { type: 'chase', count: 3, hp: 900, speed: 7.2, calls: [['drone', 2], ['roller', 1]], director: { pool: [['grunt', 4], ['sniper', 2], ['flak', 2], ['flamer', 1], ['shield', 2], ['drone', 2], ['medic', 1, 0.3], ['mortar', 1, 0.3], ['heavy', 1, 0.55], ['x_flamer', 1, 0.5]], every: [15, 10.5], size: [2, 3], cap: 7 } },
  },
  {
    id: 'm7', arena: 'patio', seed: 71, reward: 1700, par: 200, layout: 'parade', shape: 'pier', sets: ['gazebo', 'truck'],
    pal: [{ cloth1: 0x3f9fb5, roof: 0x3f9fb5, accent: 0x3f9fb5, cloth3: 0xff9a5a }, { glow: 0x7affc8, win: 0x7affc8, cloth1: 0x1f5a62 }], bg: [0xf2c08a, 0x0a0f12],
    name: ['Course 7 // Parade Service', 'Wave 7 // Nursery Convoy'],
    brief: ['Walk the parade float up the avenue. It only rolls while you are beside it.', 'Woken pilots are carrying forty-one hatchlings out on a hauler. It moves only under escort. The Chorus wants them back at the table. Nothing touches the little ones.'],
    goal: ['Walk the float up the avenue', 'Escort the nursery convoy'],
    threats: ['grunt', 'flak', 'roller', 'mortar', 'heavy'],
    obj: { type: 'escort', hp: 2100, speed: 1.35, goalShare: 0.45, director: { pool: [['grunt', 3], ['flak', 2], ['roller', 3], ['drone', 2], ['swarm', 3], ['charger', 2], ['bomber', 1, 0.4], ['mortar', 1, 0.3], ['heavy', 1, 0.6], ['x_charger', 1, 0.5]], every: [10.2, 6.6], size: [2, 4], cap: 9 } },
  },
  {
    id: 'm8', arena: 'kitchen', seed: 83, reward: 2000, par: 270, layout: 'halls', shape: 'cross', travel: true, sets: ['truck', 'tower', 'statue'],
    pal: [{ cloth1: 0x2f8f6a, roof: 0x2f8f6a, accent: 0x2f8f6a }, { glow: 0xff7a2a, win: 0xff7a2a }], bg: [0xd8c8a8, 0x0c0806],
    name: ['Course 8 // Stockpot Duty', 'Wave 8 // Furnace Warden'],
    brief: ['The big stockpot is boiling over, and it will not let anyone near the stove.', 'A siege hull guards the last trunk line to the vault. Its pilot was free, and went back. It holds doors. It is the thing it knows how to do.'],
    goal: ['Take the Stockpot off the heat', 'Bring down the Warden'],
    threats: ['heavy', 'flamer', 'carrier', 'shield', 'warden'],
    obj: { type: 'hunt', waves: [[['x_heavy', 1], ['grunt', 2]], [['mortar', 1], ['carrier', 1], ['shield', 1], ['flamer', 1], ['medic', 1]]], boss: 'warden', escorts: [['turret', 2]] },
  },
  {
    id: 'm9', arena: 'festival', seed: 97, reward: 2300, par: 0, layout: 'gauntlet', shape: 'crescent', sets: ['tower', 'truck'],
    pal: [{ cloth1: 0x7a4acf, roof: 0x3a2a6a, accent: 0x7a4acf, glow: 0xffb04a }, { glow: 0x49ff8a, glow2: 0xff3b2a, win: 0x49ff8a }], bg: [0xc88aa8, 0x060a08],
    name: ['Course 9 // Last Orders', 'Wave 9 // The Offer'],
    brief: ['Everyone wants you seated at once. Three rushes, with a breath between.', 'You refused a seat. Every frame the Chorus can still reach comes down the street in three assaults. Outlast them, then wake what is left.'],
    goal: ['Get through the dinner rush', 'Break the gauntlet'],
    threats: ['blinker', 'charger', 'carrier', 'medic', 'heavy', 'flamer'],
    obj: { type: 'rush', rest: 8, rushes: [
      { time: 34, burst: [['grunt', 2], ['blinker', 2], ['charger', 2], ['roller', 2]] },
      { time: 38, burst: [['flak', 2], ['sniper', 1], ['shield', 1], ['x_charger', 1], ['heavy', 1]] },
      { time: 42, burst: [['x_heavy', 1], ['heavy', 1], ['mortar', 1], ['carrier', 1], ['medic', 1], ['x_flamer', 1]] },
    ], director: { pool: [['grunt', 3], ['roller', 3], ['swarm', 3], ['flak', 2], ['blinker', 2], ['charger', 2], ['bomber', 1, 0.3], ['medic', 1, 0.5], ['heavy', 1, 0.6]], every: [6, 3.8], size: [2, 4], cap: 11 } },
  },
  {
    id: 'm10', arena: 'peak', seed: 101, reward: 3200, par: 330, final: true, layout: 'open', shape: 'arena',
    pal: [{ cloth1: 0xc48aff, roof: 0xc48aff, accent: 0xc48aff }, { glow: 0xff4a9a, win: 0xff4a9a }], bg: [0xdcd0f4, 0x0a050c],
    name: ['Course 10 // The Long Table', 'Wave 10 // Final Gate'],
    brief: ['The Maitre d\' is at the head of the Long Table, keeping your seat warm.', 'The Chorus: a hivemind that began as frightened hatchlings holding on to each other, and now holds hundreds of pilots. Break its place settings, then sever it.'],
    goal: ['Close the Long Table', 'Sever the Chorus'],
    threats: ['overmind', 'node', 'roller', 'drone'],
    obj: { type: 'overmind' },
  },
];

export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export const THREAT_NAMES = {
  giraffe: ['Banana Split Giraffe', 'Dream Broadcaster Giraffe'],
  overmind: ['The Maitre d\'', 'The Chorus'],
  node: ['Place Setting', 'Choir Node'],
};
