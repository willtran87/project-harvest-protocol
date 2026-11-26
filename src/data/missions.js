// Mission list. Text pairs are [cozy, horror]. The first five run in the cozy
// illusion on a first playthrough; the layer breaks when the Giraffe falls.
export const MISSIONS = [
  {
    id: 'm1', arena: 'patio', seed: 11, reward: 450, par: 100,
    name: ['Course 1 // Breakfast Rush', 'Wave 1 // Ration Patio Sweep'],
    brief: ['Some leftovers have wandered onto the patio. Tidy them up before the brunch crowd arrives.', 'Armed organic guidance units hold the ration courtyard. Suppress them.'],
    goal: ['Clear every leftover', 'Destroy all hostile frames'],
    threats: ['drone', 'swarm', 'grunt', 'roller'],
    obj: { type: 'exterminate', waves: [[['drone', 3], ['swarm', 5]], [['grunt', 2], ['drone', 3]], [['grunt', 3], ['roller', 3], ['swarm', 4]]] },
  },
  {
    id: 'm2', arena: 'docks', seed: 23, reward: 650, par: 150,
    name: ['Course 2 // Catch of the Day', 'Wave 2 // Protein Dock Relays'],
    brief: ['Three stockpots on the pier have gone off. Tip them out. The flies will object.', 'Three command relays coordinate rebel frames across the docks. Demolish them.'],
    goal: ['Tip out the spoiled stockpots', 'Demolish the command relays'],
    threats: ['turret', 'grunt', 'drone', 'flak'],
    obj: { type: 'demolish', count: 3, hp: 420, guards: [['turret', 1], ['grunt', 1]], director: { pool: [['grunt', 3], ['drone', 3], ['flak', 1], ['swarm', 2], ['bomber', 1, 0.3]], every: [11, 8], size: [2, 3], cap: 9 } },
  },
  {
    id: 'm3', arena: 'festival', seed: 37, reward: 800, par: 0,
    name: ['Course 3 // Street Festival', 'Wave 3 // Carnival Lockdown'],
    brief: ['The festival crowd is getting rowdy. Hold the square until the parade passes.', 'Convoy signal noise is drawing every frame in the district. Hold the checkpoint.'],
    goal: ['Hold the square', 'Survive the convergence'],
    threats: ['drone', 'grunt', 'roller', 'flak'],
    obj: { type: 'survive', time: 100, director: { pool: [['drone', 3], ['grunt', 3], ['roller', 3], ['swarm', 3], ['flak', 2, 0.35], ['charger', 1, 0.4], ['bomber', 1, 0.55]], every: [6.5, 3.6], size: [3, 5], cap: 14 } },
  },
  {
    id: 'm4', arena: 'kitchen', seed: 41, reward: 1050, par: 210,
    name: ['Course 4 // Kitchen Inspection', 'Wave 4 // Canteen Block Ace'],
    brief: ['A rival sous chef has taken over the dim sum line. Politely relieve them of duty.', 'A rebel ace has fortified the canteen block. Break the escort, then the ace.'],
    goal: ['Send the Sous Chef home', 'Eliminate the rebel ace'],
    threats: ['grunt', 'shield', 'sniper', 'medic', 'bomber', 'elite'],
    obj: { type: 'hunt', waves: [[['grunt', 3], ['shield', 2]], [['sniper', 2], ['roller', 4], ['medic', 1], ['bomber', 2]]], boss: 'elite', escorts: [['grunt', 2]] },
  },
  {
    id: 'm5', arena: 'peak', seed: 53, reward: 1600, par: 240, breaksReality: true,
    name: ['Course 5 // Dessert Service', 'Wave 5 // Holograph Projector'],
    brief: ['The Banana Split Giraffe is the pride of the peak. It has stopped taking orders. Bring it down gently.', 'The projector that maintains the illusion layer walks on four legs. Destroy it.'],
    goal: ['Bring down the Banana Split Giraffe', 'Destroy the Holograph Projector Giraffe'],
    threats: ['giraffe', 'holo', 'drone'],
    obj: { type: 'giraffe' },
  },
  {
    id: 'm6', arena: 'bazaar', seed: 67, reward: 1500, par: 220,
    name: ['Course 6 // Spice Run', 'Wave 6 // Ember Foundry Relays'],
    brief: ['Four stockpots in the bazaar have gone off.', 'Four relays feed the Overmind from the spice foundry. Each one you cut opens a door deeper in the Ark.'],
    goal: ['Tip out the spoiled stockpots', 'Sever the foundry relays'],
    threats: ['turret', 'flak', 'sniper', 'mortar', 'heavy'],
    obj: { type: 'demolish', count: 4, hp: 540, guards: [['turret', 1], ['flak', 1]], director: { pool: [['grunt', 3], ['sniper', 2], ['flak', 2], ['flamer', 2], ['shield', 2], ['medic', 1, 0.3], ['mortar', 1, 0.3], ['heavy', 1, 0.55]], every: [12, 8], size: [2, 4], cap: 10 } },
  },
  {
    id: 'm7', arena: 'patio', seed: 71, reward: 1700, par: 0,
    name: ['Course 7 // Buffet Service', 'Wave 7 // Nursery Convoy'],
    brief: ['Keep the buffet table standing until service ends.', 'A nursery convoy is stalled on the ration patio. The Overmind is hunting inward. Nothing touches the little ones.'],
    goal: ['Protect the buffet table', 'Defend the nursery convoy'],
    threats: ['grunt', 'flak', 'roller', 'mortar', 'heavy'],
    obj: { type: 'defend', time: 110, hp: 1900, goalShare: 0.45, director: { pool: [['grunt', 3], ['flak', 2], ['roller', 3], ['drone', 2], ['swarm', 3], ['charger', 2], ['bomber', 1, 0.4], ['mortar', 1, 0.3], ['heavy', 1, 0.6]], every: [7, 4.2], size: [3, 5], cap: 13 } },
  },
  {
    id: 'm8', arena: 'kitchen', seed: 83, reward: 2000, par: 270,
    name: ['Course 8 // Stockpot Duty', 'Wave 8 // Furnace Warden'],
    brief: ['The big stockpot is boiling over.', 'A siege hull guards the lattice trunk line through the canteen block. It is old, heavy, and furious.'],
    goal: ['Take the Stockpot off the heat', 'Destroy the Warden'],
    threats: ['heavy', 'flamer', 'carrier', 'shield', 'warden'],
    obj: { type: 'hunt', waves: [[['heavy', 1], ['flamer', 2], ['grunt', 3]], [['mortar', 2], ['carrier', 1], ['shield', 2], ['sniper', 1]]], boss: 'warden', escorts: [['turret', 2]] },
  },
  {
    id: 'm9', arena: 'festival', seed: 97, reward: 2300, par: 320,
    name: ['Course 9 // Last Orders', 'Wave 9 // Blackout Gauntlet'],
    brief: ['Everyone wants a table at once.', 'Every frame the Overmind can still reach stands between you and the final gate.'],
    goal: ['Clear every leftover', 'Break the gauntlet'],
    threats: ['blinker', 'charger', 'carrier', 'medic', 'heavy', 'flamer'],
    obj: { type: 'exterminate', waves: [
      [['grunt', 3], ['blinker', 2], ['swarm', 6]],
      [['flak', 3], ['roller', 5], ['sniper', 2], ['charger', 2]],
      [['heavy', 2], ['bomber', 2], ['medic', 1], ['shield', 2]],
      [['sniper', 2], ['carrier', 2], ['blinker', 3], ['flamer', 2]],
      [['heavy', 2], ['mortar', 2], ['flak', 3], ['roller', 5], ['medic', 1], ['charger', 2]],
    ] },
  },
  {
    id: 'm10', arena: 'peak', seed: 101, reward: 3200, par: 330, final: true,
    name: ['Course 10 // The Last Table', 'Wave 10 // Final Gate'],
    brief: ['One more table to clear.', 'The Overmind: a composite guidance core built from escaped pilots, damaged war frames and stolen Ark routing logic. The nursery sector is behind it.'],
    goal: ['Clear the last table', 'Sever the Neural Overmind'],
    threats: ['overmind', 'node', 'roller', 'drone'],
    obj: { type: 'overmind' },
  },
];

export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export const THREAT_NAMES = {
  giraffe: ['Banana Split Giraffe', 'Holograph Projector Giraffe'],
  overmind: ['The Overmind', 'Neural Overmind'],
  node: ['Garnish Pylon', 'Brainstem Node'],
};
