// @ts-check
// Swarm tier data: the three small hostile kinds, the scripted surges of each mission, and its nests.
// Names are [market, war]. Everything here is numbers a designer may want to turn; src/game/swarm.js reads it.

// Small, cheap, die in one or two hits. `hp` is before the mission tier is applied.
export const SWARM_KINDS = {
  // drifts in a loose cloud; a few gather over a marked circle and burst
  swarm: { kind: 'floater', name: ['Sprinkle', 'Swarmer'], hp: 14, speed: 7.2, radius: 0.45, fly: true, scrap: 1, cost: 0.3 },
  // runs in a pack; the pack lines up along a marked lane and surges down it
  scuttler: { kind: 'scuttler', name: ['Crumb', 'Skitter'], hp: 18, speed: 9.2, radius: 0.42, fly: false, scrap: 1, cost: 0.3 },
  // moves in hops; several leap together onto a marked circle
  hopper: { kind: 'hopper', name: ['Jellybean', 'Leaper'], hp: 26, speed: 6.4, radius: 0.5, fly: false, scrap: 1, cost: 0.4 },
};

export const SWARM = {
  cap: 60, // alive at once, all kinds together (each kind draws as two instanced meshes, whatever the count)
  killRate: 0.25, // share of a swarm defeat that counts as a kill for the tally, combo and pickups (1 in 4)
  scrapChance: 0.35, // chance that one drops its coin
  actions: 2, // group actions that may be marked at once
  actEvery: [3.4, 5.4], // pause between one kind's group actions, seconds
  pop: { r: 2.5, t: 0.85, dmg: 9, n: 5 }, // floaters
  rush: { len: 11, wid: 2.4, t: 0.8, dmg: 10, n: 8 }, // scuttlers
  stomp: { r: 2.9, t: 0.9, dmg: 12, n: 6 }, // hoppers
  // Swarms with a job. A handler (the carrier) lets out `batch` at a time and keeps at most `live` of its own out (never past
  // `cap`). When it is defeated they run from the spot for `flee` seconds and a `quit` share of them then stop for good.
  // What they do meanwhile is the squad's order (squad.swarm = 'screen' | 'harass' | 'mob'; `mode` when the squad gives none):
  // `tpl`: the order each squad template (data/squads.js) gives the small ones that come with it or are let out by its carrier.
  handler: { batch: 3, live: 9, mode: 'screen', flee: [1.8, 2.8], quit: 0.5, tpl: { line: 'screen', pack: 'screen', wall: 'screen', cell: 'screen', hunters: 'harass', nest: 'mob', battery: 'mob' } },
  // screen: a line `ahead` of the squad's front toward you, `wid` to either side, swaying `sway`; given up when you are within `min` of the squad
  screen: { ahead: 6.5, wid: 4.5, sway: 0.7, min: 9 },
  // harass: they hang `r` behind your back (within `arc` radians of dead astern) while a front-liner of the squad is within `engage` of you
  harass: { r: 5.2, arc: 0.75, engage: 17 },
  // mob: when you have moved slower than `slow` for `still` seconds, or no member of the squad can see you, they pile onto where you
  // stand (within `r`) and their marked group actions come `haste` times as often; otherwise they wait at `wait` times their usual ring
  mob: { still: 1.8, slow: 2.2, r: 1.5, haste: 1.6, wait: 1.25 },
};

// Surges. `at` is seconds of play; a surge waits while a boss intro or another surge is running, and while the field is already full.
// Each wave: swarm kinds pour in from `entries` announced points; `with` are ordinary hostiles that come along.
export const HORDES = {
  m2: [{ at: 50, waves: [{ list: [['scuttler', 14]], entries: 2 }] }],
  m3: [{ at: 45, waves: [{ list: [['scuttler', 12], ['swarm', 8]], entries: 2 }] }],
  m4: [{ at: 40, waves: [{ list: [['scuttler', 16], ['hopper', 8]], entries: 2, with: [['grunt', 1]] }] },
    { at: 120, waves: [{ list: [['swarm', 12], ['hopper', 10], ['scuttler', 6]], entries: 3, with: [['flak', 1], ['grunt', 2]] }] }],
  m5: [
    { at: 20, waves: [{ list: [['scuttler', 12], ['swarm', 8]], entries: 2, with: [['holo', 4], ['grunt', 1]] }] },
    { at: 62, waves: [{ list: [['swarm', 12], ['scuttler', 10], ['hopper', 6]], entries: 3, with: [['a_lobber', 1], ['holo', 5]] }] },
    { at: 110, waves: [{ list: [['hopper', 10], ['scuttler', 12], ['swarm', 10]], entries: 3, with: [['a_laser', 1], ['a_brawl', 1], ['holo', 6]] }] },
    { at: 160, waves: [{ list: [['swarm', 14], ['hopper', 10], ['scuttler', 12]], entries: 3, with: [['a_lobber', 1], ['a_laser', 1], ['holo', 6]] }] },
  ],
  m6: [{ at: 45, waves: [{ list: [['scuttler', 18], ['hopper', 8]], entries: 2, with: [['grunt', 2]] }] },
    { at: 130, waves: [{ list: [['swarm', 12], ['scuttler', 16]], entries: 3, with: [['charger', 2]] }] }],
  m7: [{ at: 60, waves: [{ list: [['hopper', 12], ['scuttler', 14]], entries: 2, with: [['grunt', 2]] }, { list: [['swarm', 14], ['scuttler', 14]], entries: 3, with: [['flak', 1]] }] }],
  m8: [{ at: 40, waves: [{ list: [['scuttler', 18], ['swarm', 10]], entries: 3, with: [['grunt', 2]] }] },
    { at: 125, waves: [{ list: [['hopper', 14], ['scuttler', 14]], entries: 3, with: [['flak', 2], ['grunt', 2]] }] }],
  m9: [{ at: 50, waves: [{ list: [['scuttler', 14], ['hopper', 6]], entries: 2, with: [['grunt', 1]] }, { list: [['swarm', 12], ['scuttler', 12]], entries: 2, with: [['flak', 1]] }] }],
  m10: [{ at: 95, waves: [{ list: [['swarm', 8], ['hopper', 6], ['scuttler', 6]], entries: 3 }] }], // smaller and later: the last fight is the Chorus's own attacks, not its crowd
};

// Nests: stand in a district away from the start and keep sending small hostiles until broken.
// n = how many, kind = what comes out, batch = how many at a time, every = seconds between batches, live = most it keeps out at once.
export const NESTS = {
  m3: { n: 1, kind: 'scuttler', batch: 4, every: 9, live: 8 },
  m4: { n: 2, kind: 'scuttler', batch: 4, every: 9, live: 8 },
  m6: { n: 2, kind: 'hopper', batch: 3, every: 10, live: 6 },
  m7: { n: 2, kind: 'swarm', batch: 4, every: 9, live: 8 },
  m8: { n: 2, kind: 'scuttler', batch: 4, every: 9.5, live: 8 },
  m9: { n: 2, kind: 'hopper', batch: 3, every: 10, live: 7 },
};
export const NEST = { hp: 260, charge: 1.5, reach: 48, name: ['Crumb Jar', 'Brood Dispenser'] };
