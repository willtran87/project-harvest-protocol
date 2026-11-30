// @ts-check
// Squad templates: the named formations hostiles arrive and stand in. Pure data and pure helpers: the game
// (src/game/formations.js, director.js) and tests read it. Text pairs are [market, war].
//
// A template is a job, a list of slots, and the answer the player is meant to find:
//   slots     [{ role, kinds, n: [least, most], lead }]   who may stand where. role is where it stands and what it does:
//               wall      shoulder to shoulder at the front, plates linked (straight shots stop on the line between them)
//               front     the front line beside or instead of a wall
//               siege     far back, lobbing over its own line
//               ranged    behind the line, staggered so one blast does not catch two
//               overwatch a ranged member that holds its turn and answers a dash or a special
//               guard     stands between its ward and whoever is aiming at it (ward: which slot it covers)
//               support   furthest back, out of sight where it can be, linked by a visible beam to what it helps
//               flank     no line at all: swings wide and comes in from the side
//               screen    small bodies ahead of the line (swarm kinds: they flock on their own, src/game/swarm.js)
//             `lead` ranks who carries the flag (highest wins; an elite always leads).
//   range     how far from its target the formation stops and holds; `near` is where it starts giving ground.
//   speed     how fast the whole formation moves (its slowest member has to keep up).
//   terrain   how well it suits a place: corridor (a lane, a pier, a bridge), open (a square), high (a deck in reach), interior.
//   first     the mission that teaches it (SQUAD_PLAN): one new formation per mission, met alone first.
export const SQUADS = {
  line: {
    name: ['Breakfast Queue', 'SKIRMISH LINE'], first: 'm1', weight: 1,
    job: ['A tidy queue that walks at you together.', 'A front line that advances as one and takes turns to act.'],
    counter: ['Send the one with the flag home and the queue falls apart.', 'DROP THE FLAGGED LEADER. THE LINE BREAKS.'],
    hint: ['Tabs: "A Breakfast Queue. The one with the flag keeps it in step. Send the flag home and the queue falls apart."', 'T.A.B.S.: SKIRMISH LINE. THE FLAGGED FRAME COMMANDS IT. DROP THE LEADER AND THE LINE BREAKS.'],
    slots: [
      { role: 'front', kinds: ['grunt', 'flak', 'flamer', 'a_brawl', 'a_split', 'a_hook', 'heavy'], n: [2, 4], lead: 2 },
      { role: 'ranged', kinds: ['a_laser', 'sniper', 'blinker', 'a_spot'], n: [0, 2], lead: 1 },
      { role: 'siege', kinds: ['a_lobber', 'bomber', 'mortar'], n: [0, 1], lead: 1 },
      { role: 'support', kinds: ['a_trapper', 'a_tether', 'medic', 'a_miner'], n: [0, 1], lead: 0 },
    ],
    range: 11, near: 4.5, speed: 3.6, min: 2,
    terrain: { corridor: 1.2, open: 1, high: 0.7, interior: 1.1 },
  },
  hunters: {
    name: ['Tag Team', 'HUNTER PAIR'], first: 'm2', weight: 0.95, shape: 'hunt',
    job: ['Two that come at you from both sides while helpers cross the middle.', 'Flankers split and close from both sides while beams and lobbers pin the centre.'],
    counter: ['Keep something solid on one side and see to them one at a time.', 'PUT COVER ON ONE SIDE. KILL ONE AT A TIME.'],
    hint: ['Tabs: "A Tag Team. They come at you from both sides at once. Keep a wall on one side and see to them one at a time."', 'T.A.B.S.: HUNTER PAIR. THEY SPLIT AND CLOSE FROM BOTH FLANKS. PUT COVER ON ONE SIDE. KILL ONE AT A TIME.'],
    slots: [
      { role: 'flank', kinds: ['flak', 'blinker', 'flamer', 'a_brawl', 'a_jump', 'a_hook', 'grunt'], n: [2, 2], lead: 2 },
      { role: 'ranged', kinds: ['a_laser', 'sniper'], n: [0, 1], lead: 1 },
      { role: 'siege', kinds: ['a_lobber', 'bomber'], n: [0, 1], lead: 1 },
      { role: 'support', kinds: ['a_trapper', 'a_tether'], n: [0, 1], lead: 0 },
      { role: 'front', kinds: ['grunt', 'a_split', 'a_brawl'], n: [0, 1], lead: 0 },
    ],
    range: 9, near: 0, speed: 5, min: 2,
    terrain: { corridor: 0.4, open: 1.5, high: 0.8, interior: 0.7 },
  },
  pack: {
    name: ['Stampede Party', 'RAM PACK'], first: 'm3', weight: 1,
    job: ['Runners that take their stripes one after another, with little ones out in front.', 'Ram frames that run their lanes in sequence behind a swarm screen.'],
    counter: ['Step off each stripe in turn and let them meet a wall.', 'ONE LANE AT A TIME. BAIT THEM INTO WALLS. SPLASH THE SCREEN.'],
    hint: ['Tabs: "A Stampede Party. They run their stripes one after another, never all together. Step off each stripe in turn, and let them meet a wall."', 'T.A.B.S.: RAM PACK. THEY RUN THEIR LANES IN SEQUENCE BEHIND A SWARM SCREEN. LEAVE EACH LANE. BAIT THEM INTO WALLS.'],
    slots: [
      { role: 'front', kinds: ['charger', 'a_brawl'], n: [1, 3], lead: 3 },
      { role: 'screen', kinds: ['swarm', 'scuttler', 'hopper'], n: [0, 8], lead: -1 },
      { role: 'ranged', kinds: ['a_laser', 'sniper'], n: [0, 1], lead: 1 },
      { role: 'siege', kinds: ['a_lobber', 'bomber', 'mortar'], n: [0, 1], lead: 1 },
      { role: 'support', kinds: ['a_trapper', 'a_tether'], n: [0, 1], lead: 0 },
      { role: 'front', kinds: ['roller', 'grunt', 'a_brawl'], n: [0, 2], lead: 0 },
    ],
    range: 15, near: 6, speed: 4.2, min: 1, gap: 3.8,
    terrain: { corridor: 1.5, open: 1.2, high: 0.4, interior: 0.5 },
  },
  wall: {
    name: ['Pie Parade', 'SHIELD WALL'], first: 'm4', weight: 1.15, shape: 'wall',
    job: ['Linked trays in front, somebody tossing over the top from behind.', 'Linked plates at the front, a siege gun shelling over them from behind.'],
    counter: ['Toss over the top, go round the end, or bump one out of line before they plant their feet.', 'LOB OVER IT. FLANK IT. BREAK A PLATE. DASH A BEARER OUT OF LINE BEFORE IT BRACES.'],
    hint: ['Tabs: "A Pie Parade. Linked trays stop anything thrown straight. Toss over the top, go round the end, or bump one out of line before they plant their feet."', 'T.A.B.S.: SHIELD WALL. LINKED PLATES STOP DIRECT FIRE. LOB OVER IT, FLANK IT, BREAK A PLATE, OR DASH A BEARER OUT OF LINE BEFORE IT BRACES.'],
    slots: [
      { role: 'wall', kinds: ['shield', 'a_wall'], n: [2, 3], lead: 1 },
      { role: 'siege', kinds: ['mortar', 'bomber', 'a_lobber', 'heavy'], n: [0, 2], lead: 3 },
      { role: 'ranged', kinds: ['a_laser', 'sniper', 'a_spot', 'a_tether', 'a_trapper', 'blinker'], n: [0, 2], lead: 2 },
      { role: 'support', kinds: ['medic', 'a_conduct', 'a_relink', 'a_trapper'], n: [0, 1], lead: 2 },
      { role: 'front', kinds: ['grunt', 'flamer', 'a_brawl'], n: [0, 1], lead: 0 },
    ],
    back: 1, // at least this many standing behind the plates, or it is not this formation
    range: 9.5, near: 3.5, speed: 1.9, min: 3,
    terrain: { corridor: 1.8, open: 0.8, high: 0.5, interior: 1.3 },
  },
  nest: {
    name: ['Lookout Table', 'LANCER NEST'], first: 'm6', weight: 1,
    job: ['A long reach at the back, a tray in front of it, and one who watches for you to hurry.', 'Long guns behind a bulwark; one holds overwatch and punishes a dash.'],
    counter: ['Put something solid in the way, then come round behind the tray.', 'BREAK LINE OF SIGHT. GET BEHIND THE BULWARK.'],
    hint: ['Tabs: "A Lookout Table. One of them watches and waits for you to hurry. Put something solid in the way, then come round behind the Pie Guard."', 'T.A.B.S.: LANCER NEST. ONE GUN HOLDS OVERWATCH AND PUNISHES A DASH. BREAK LINE OF SIGHT AND GET BEHIND THE BULWARK.'],
    slots: [
      { role: 'ranged', kinds: ['sniper', 'a_laser'], n: [1, 2], lead: 3 },
      { role: 'guard', kinds: ['shield', 'a_wall', 'heavy', 'a_brawl'], n: [1, 2], lead: 0, ward: 'ranged' },
      { role: 'overwatch', kinds: ['sniper', 'a_laser', 'blinker', 'a_tether', 'grunt', 'flak'], n: [0, 1], lead: 1 },
      { role: 'siege', kinds: ['a_lobber', 'bomber', 'mortar'], n: [0, 1], lead: 1 },
      { role: 'support', kinds: ['a_trapper', 'a_decoy', 'a_jam'], n: [0, 1], lead: -1 },
    ],
    range: 26, near: 13, speed: 3.6, min: 2, high: true,
    terrain: { corridor: 1, open: 0.9, high: 2, interior: 0.5 },
  },
  battery: {
    name: ['Soup Station', 'MORTAR BATTERY'], first: 'm7', weight: 1,
    job: ['Ladles serving from far off, helpers standing in your way.', 'Indirect guns shelling from range; escorts step into your line of fire.'],
    counter: ['Go to it. Toss over the helpers or slip past them.', 'CLOSE THE DISTANCE. LOB PAST THE ESCORT OR GO ROUND IT.'],
    hint: ['Tabs: "A Soup Station. The Ladle serves from far off while its helpers stand in your way. Go to it. Toss over the helpers or slip past."', 'T.A.B.S.: MORTAR BATTERY. ESCORTS BODY-BLOCK FOR THE GUN. CLOSE THE DISTANCE. LOB PAST THE ESCORT OR GO ROUND IT.'],
    slots: [
      { role: 'siege', kinds: ['mortar', 'bomber', 'a_lobber'], n: [1, 2], lead: 3 },
      { role: 'guard', kinds: ['grunt', 'flak', 'flamer', 'shield', 'heavy', 'a_brawl'], n: [1, 2], lead: 0, ward: 'siege' },
      { role: 'ranged', kinds: ['a_laser', 'sniper', 'a_tether'], n: [0, 1], lead: 1 },
      { role: 'support', kinds: ['a_spot', 'a_lull', 'a_hazard', 'a_miner', 'a_trapper', 'a_jam'], n: [0, 1], lead: 0 },
    ],
    range: 27, near: 14, speed: 3.2, min: 2,
    terrain: { corridor: 0.7, open: 1.5, high: 1.4, interior: 0.3 },
  },
  cell: {
    name: ['Tea Round', 'SUPPORT CELL'], first: 'm8', weight: 0.95,
    job: ['One at the back keeps the rest going along a ribbon; two stand guard over it.', 'A support frame links to its squad and keeps it up; guards cover the support.'],
    counter: ['Send the one holding the ribbon home first, or put a wall across the ribbon.', 'KILL THE SOURCE OF THE LINK FIRST, OR BREAK ITS LINE OF SIGHT.'],
    hint: ['Tabs: "A Tea Round. See the ribbon? Whoever holds it keeps the rest going. Send that one home first, or put a wall across the ribbon."', 'T.A.B.S.: SUPPORT CELL. THE BEAM IS A BUFF LINK. KILL THE SOURCE FIRST OR BREAK ITS LINE OF SIGHT.'],
    slots: [
      { role: 'support', kinds: ['medic', 'a_conduct', 'a_relink'], n: [1, 1], lead: 3 },
      { role: 'guard', kinds: ['shield', 'grunt', 'flamer', 'flak', 'a_wall', 'a_brawl'], n: [1, 2], lead: 0, ward: 'support' },
      { role: 'ranged', kinds: ['a_laser', 'sniper'], n: [0, 1], lead: 1 },
      { role: 'siege', kinds: ['a_lobber', 'bomber', 'mortar'], n: [0, 1], lead: 1 },
      { role: 'front', kinds: ['heavy', 'flamer', 'grunt', 'carrier', 'a_brawl'], n: [0, 1], lead: 1 },
    ],
    range: 15, near: 8, speed: 3.6, min: 2,
    terrain: { corridor: 1, open: 0.9, high: 0.8, interior: 1.5 },
  },
  crossfire: {
    name: ['Torch Table', 'PRISM CROSSFIRE'], first: 'm9', weight: 1.1,
    job: ['Torches and pitchers cross paths behind sticky helpers.', 'Sweeping prism beams and saturation lobbers cross lanes behind snare escorts.'],
    counter: ['Step behind cover, clear the sticky tarts, and send the flag home.', 'USE COVER TO CUT THE BEAMS. CLEAR SNARES. DROP THE BANNER HOLDER.'],
    hint: ['Tabs: "A Torch Table. Bright beams and custard arcs cross the floor together. Duck behind cover and send the flag home."', 'T.A.B.S.: PRISM CROSSFIRE. OVERLAPPING BEAMS AND LOBBED SALVOS. BREAK LINE OF SIGHT AND DROP THE BANNER HOLDER.'],
    slots: [
      { role: 'ranged', kinds: ['a_laser', 'sniper'], n: [1, 2], lead: 3 },
      { role: 'siege', kinds: ['a_lobber', 'mortar', 'bomber'], n: [1, 2], lead: 3 },
      { role: 'front', kinds: ['a_brawl', 'shield', 'flak', 'grunt'], n: [1, 2], lead: 1 },
      { role: 'support', kinds: ['a_trapper', 'a_tether', 'a_conduct', 'medic'], n: [0, 1], lead: 1 },
    ],
    range: 20, near: 9, speed: 3.8, min: 3,
    terrain: { corridor: 1.3, open: 1.5, high: 1.4, interior: 1.0 },
  },
};
export const SQUAD_IDS = Object.keys(SQUADS);

// One new formation a mission, met alone first; every mission also uses the ones taught before it.
// (m5 and m10 are boss arenas with their own company.)
export const SQUAD_PLAN = { m1: 'line', m2: 'hunters', m3: 'pack', m4: 'wall', m6: 'nest', m7: 'battery', m8: 'cell', m9: 'crossfire' };
const ORDER = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10'];
// The taught formation as it is first met: who is in it. It stands as the post nearest the start (asleep until noticed) and,
// on missions with reinforcements, it is also the first group to arrive, alone. Kept near the frames of the post it replaces.
export const SQUAD_TEACH = {
  m1: [['grunt', 2], ['a_laser', 1]],
  m2: [['flak', 2]],
  m3: [['charger', 2], ['swarm', 6]],
  m4: [['shield', 2], ['bomber', 1]],
  m6: [['sniper', 1], ['shield', 1], ['grunt', 1]],
  m7: [['mortar', 1], ['grunt', 2]],
  m8: [['medic', 1], ['shield', 1], ['flamer', 1]],
  m9: [['a_laser', 1], ['a_lobber', 1], ['a_brawl', 1]],
};
export function teachOf(id) { return SQUAD_PLAN[id] || null; }
export function allowedFor(id) { const k = ORDER.indexOf(id); if (k < 0) return SQUAD_IDS.slice(); return SQUAD_IDS.filter((t) => ORDER.indexOf(SQUADS[t].first) <= k); }

// An elite anchors the formation built round what it does (by its base kind).
export const ELITE_ANCHOR = { grunt: 'line', a_split: 'line', a_brawl: 'hunters', flak: 'hunters', flamer: 'hunters', blinker: 'hunters', a_jump: 'hunters', a_hook: 'hunters', charger: 'pack', shield: 'wall', heavy: 'wall', sniper: 'nest', a_laser: 'nest', mortar: 'battery', bomber: 'battery', a_lobber: 'battery', medic: 'cell', carrier: 'cell', a_conduct: 'cell', a_miner: 'battery', a_trapper: 'wall' };

// Every number here is a knob.
export const FORM = {
  fitAfter: 1.4,                 // seconds after a loose group forms before it is matched to a formation
  dirMin: 5.5,                   // director.reinforce: combined-arms formations ask for enough frames to field front + laser + lob + support
  share: [0.78, 0.96],           // director.compose: most arrivals come as cohesive combined-arms formations
  waitIn: 16,                    // a planned formation keeps its shape (and holds its flag) this long at most for members still on their way in
  turn: { wall: 0.6, other: 1.5 }, // radians a second a formation's facing may swing (a wall is slow to turn: that is the flank)
  w: { march: 0.72, catchUp: 0.93, hold: 0.9, stay: 0.82 }, // how hard a member is pulled to its slot on the way in / once holding; `stay` = how still it then stands
  lag: 2.6,                      // a front-row member this far off its slot makes the whole formation wait
  rowW: 0.55,                    // ...and its width
  rowY: 0.45,                    // ...and its height above the floor (clear of decals, splats and craters)
  flag: { k: 1.08, tall: 1.14, raised: 1.24 }, // the leader's dorsal standard: overall size, vertical proportion, and crest lift on lock / command order
  face: 3.5,                     // radians a second a holding member turns to face where its formation faces (they turn together)
  rowShow: 7.5,                // the formation line on the ground joins neighbours in the front row up to this far apart
  holdAnyway: 4,                 // ...but once its anchor has been in range this long it holds there anyway (a member stuck behind a wall cannot keep it marching for ever)
  reseat: 10,                    // members this far from the formation's anchor (after a rout, a knock, a detour): the anchor comes to them
  gap: { wall: 0.5, front: 2.4, ranged: 3.6, stagger: 1.5, support: 2.8 }, // tighter spacing so packs read and fight as dense clusters
  rows: { ranged: 6.2, siege: 8.2, support: 7.4 }, // how far behind the front each row stands
  sight: [0, 2.6, -2.6, 5.2, -5.2, 7.8, -7.8], // steps along its row a straight-shooter tries, in this order, when its place has no line to the target
  wall: { link: 4.6, lockIn: 1.2, lockT: 7.5, pushTell: 1.0, pushT: 2.4, pushSpeed: 3.6, pushDmg: 12, pushShove: 13, pushReach: 4.5, turnBreak: 1.6,
    outT: 2.8, dashStun: 0.7, dashKnock: 15, openEvery: 9, openT: 1.6, openSpread: 2.1,
    bashIn: 4, lockOff: 0.9, lockLag: 1.5,
    lockAt: 20, lockSlack: 2, lockAdv: 0.45, nearD: 8, raiseT: 3 }, // lockAt: a wall that sees its target this close locks there, before contact (lockSlack: more spacing slack for it); lockAdv: share of its speed it advances at while locked; nearD: a lock closer than this counts as one in the player's face (stats); raiseT: seconds the flag stands raised after a lock // lockOff: how far off its target a holding wall may still face and lock (radians); lockLag: slack on FORM.lag for a bearer still stepping into place (against a player who keeps moving, a stricter wall never locked in normal play) // bashIn: a bearer in a locked wall swings its plate (and opens it) only at a target this close (plus its radius); further out it holds the line
  bash: { open: 1.7 },           // seconds a bearer's plate is off after it swings (from the start of the swing)
  charge: { gap: 1.2, hold: 0.6 }, // seconds between one charger finishing and the next starting; how long the others are held back each check
  guard: { ahead: 2.9, w: 0.9, side: 1.7, hop: 9 },
  hunt: { side: 11, T: 5.5, strike: 5.5, near: 4 },
  leader: { hull: 1.5, scale: 1.28, eliteScale: 1.12, reformScale: 1.2, radK: 0.5, dmg: 1.28, rate: 1.18, orderEvery: 8.5, orderT: 3.5, orderDmg: 1.16, orderSpd: 1.14, brokenT: 9, stagger: 0.95, mid: true }, // hull: only if data/tough.js has no `lead` of its own; scale/dmg/rate/order*: commander stature, punch, and squad rally call; mid: an elite leader gets the mid-boss kit (miniboss.js attachMid)
  buff: { reach: 17, n: 2, haste: 1.25, hasteCd: 1.3, ward: 0.6, heal: 0.03 }, // heal: share of hull a second (supports that are not menders)
  watch: { r: 34, wind: 0.75, dmg: 24, len: 39, wid: 1.7, cd: 5.5, shove: 6 }, // r: how far the watcher sees; wind: the marked lane's count-down before the shot (never under 0.7)
  combo: { slowR: 4.4, slowT: 4, every: 7 },
  teach: { frames: 4, quiet: 24 }, // the taught formation as the first group to arrive: most frames, and how long nothing else arrives after it
  lull: 4.5,                     // seconds after a formation is beaten before the next group may arrive
  hold: 22,                      // the next group waits at most this long for the last formation to be dealt with
};

const baseOf = (t) => String(t).replace(/^x_/, '');
// Which slot of a template a kind stands in, given how many are already in each (taken[i]). -1: none.
export function slotIndex(tpl, type, taken) {
  const D = SQUADS[tpl], b = baseOf(type); if (!D) return -1;
  for (let i = 0; i < D.slots.length; i++) if (D.slots[i].kinds.includes(b) && (taken[i] || 0) < D.slots[i].n[1]) return i;
  return -1;
}
// Does this list of kinds make the template? Returns { n: members placed, ok } (ok: every slot's least is met).
export function fitKinds(tpl, types) {
  const D = SQUADS[tpl], taken = []; let n = 0, back = 0; if (!D) return { n: 0, ok: false, taken };
  for (const t of types) { const i = slotIndex(tpl, t, taken); if (i < 0) continue; taken[i] = (taken[i] || 0) + 1; n++; if (D.slots[i].role !== 'wall' && D.slots[i].role !== 'front' && D.slots[i].role !== 'screen') back++; }
  let ok = n >= (D.min || 2);
  for (let i = 0; i < D.slots.length; i++) if ((taken[i] || 0) < D.slots[i].n[0]) ok = false;
  if (D.back && back < D.back) ok = false;
  return { n, ok, taken };
}
// The best formation for a group that has already arrived (types of its members), among `allowed`; null if none fits.
// place: 'corridor' | 'open' | 'high' | 'interior' | null.
export function bestFit(types, allowed, place) {
  let best = null, bs = 0; const elite = types.find((t) => /^x_/.test(t));
  for (const id of allowed) {
    const f = fitKinds(id, types); if (!f.ok || f.n < types.length - 1 || f.n / types.length < 0.7) continue; // nearly everyone has a place in it, or it is not that formation
    let s = f.n / types.length + 0.15 * ((SQUADS[id].terrain[place] || 1) - 1) + 0.1 * ((SQUADS[id].weight || 1) - 1); /* weight: a tie goes to the template weighted up, e.g. the wall */ if (elite && ELITE_ANCHOR[baseOf(elite)] === id) s += 0.5;
    if (s > bs) { bs = s; best = id; }
  }
  return best;
}
// A scripted group thinned to fewer, sturdier frames (data/tough.js fewer) must still be the formation it was written as: the
// cut list `cut` (same order as `orig`) gets members of `orig` back, one at a time, until each slot's least (two plates for a
// wall, two in a line's front...) and the back row are met again. A list that made no formation comes back as it was cut.
const SWARMY = /^(swarm|scuttler|hopper)$/;
export function keepForm(orig, cut, allowed) {
  if (!Array.isArray(orig) || !Array.isArray(cut) || cut === orig || cut.length !== orig.length) return cut;
  const ex = (L) => { const o = []; for (const q of L) if (!SWARMY.test(q[0])) for (let k = 0; k < q[1]; k++) o.push(q[0]); return o; };
  const id = bestFit(ex(orig), allowed, null); if (!id) return cut;
  const D = SQUADS[id], out = cut.map((q) => q.slice());
  for (let guard = 0; guard < 16; guard++) {
    const f = fitKinds(id, ex(out)); if (f.ok) break;
    let added = false;
    for (let i = 0; i < D.slots.length && !added; i++) { if ((f.taken[i] || 0) >= D.slots[i].n[0]) continue; for (let j = 0; j < out.length; j++) if (out[j][1] < orig[j][1] && D.slots[i].kinds.includes(baseOf(orig[j][0]))) { out[j][1]++; added = true; break; } }
    for (let j = 0; j < out.length && !added; j++) if (out[j][1] < orig[j][1]) { out[j][1]++; added = true; } // (the back row or the least head-count short: any member back)
    if (!added) break;
  }
  return out;
}

// Fill a template from what a mission can send. avail(kind) -> weight (0 = cannot come), cost(kind) -> frames, want = frames
// to spend, swarm = swarm bodies that may come. Returns { counts: [[type, n]], frames } or null when the least cannot be met.
// lead: a type that must be in it (an elite anchor); it takes its base kind's slot.
export function fillTemplate(tpl, avail, cost, want, swarm = 0, lead = null, rnd = Math.random) {
  const D = SQUADS[tpl]; if (!D) return null;
  const counts = {}, taken = []; let frames = 0, back = 0;
  const pickKind = (s) => { let tot = 0; for (const k of s.kinds) tot += avail(k) || 0; if (!(tot > 0)) return null; let r = rnd() * tot; for (const k of s.kinds) { r -= avail(k) || 0; if (r <= 0 && avail(k) > 0) return k; } return s.kinds.find((k) => avail(k) > 0) || null; };
  const put = (i, k) => { const s = D.slots[i]; if (s.role === 'screen') { const n = Math.min(swarm, s.n[1]); if (n <= 0) return false; counts[k] = (counts[k] || 0) + n; swarm -= n; taken[i] = s.n[1]; return true; } counts[k] = (counts[k] || 0) + 1; taken[i] = (taken[i] || 0) + 1; frames += cost(k); if (s.role !== 'wall' && s.role !== 'front') back++; return true; };
  if (lead) { const i = slotIndex(tpl, lead, taken); if (i < 0) return null; put(i, lead); }
  for (let i = 0; i < D.slots.length; i++) { const s = D.slots[i]; while ((taken[i] || 0) < s.n[0]) { const k = pickKind(s); if (!k || !put(i, k)) return null; } }
  if (D.back && back < D.back) { let done = false; for (let i = 0; i < D.slots.length && !done; i++) { const s = D.slots[i]; if (s.role === 'wall' || s.role === 'front' || s.role === 'screen' || (taken[i] || 0) >= s.n[1]) continue; const k = pickKind(s); if (k) done = put(i, k); } if (!done) return null; }
  if (frames > want + 0.5) return null;
  // combined-arms diversity first: fill one into every empty optional role (laser, lobber, support, screen) before duplicating frontliners
  for (let i = 0; i < D.slots.length; i++) { const s = D.slots[i]; if ((taken[i] || 0) > 0 || s.n[1] <= 0) continue; const k = pickKind(s); if (!k) continue; if (s.role !== 'screen' && frames + cost(k) > want + 0.01) continue; put(i, k); }
  // then one more in each slot in turn while the frames last
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < D.slots.length; i++) { const s = D.slots[i]; if ((taken[i] || 0) >= s.n[1]) continue; const k = pickKind(s); if (!k) continue; if (s.role !== 'screen' && frames + cost(k) > want + 0.01) continue; put(i, k); }
  return { counts: Object.entries(counts), frames };
}
