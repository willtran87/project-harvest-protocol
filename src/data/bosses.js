// @ts-check
// Boss fights as data. The machinery is src/game/bosskit.js; this file is every number and every attack.
// (No imports on purpose: tests/boss-data.test.mjs loads it in node and checks the rules below against every boss.)
//
// THE RULES (bosskit enforces them at run time, the test checks the data):
//   damage     an attack's `share` is the part of the PLAYER'S MAX HULL one hit takes before the frame's own mitigation.
//              minor 6-14%, major 20-35%, ultimate 40-60%. No single hit takes more than `cap`, so nothing kills from full.
//   wind-up    never under 0.7 s, and it grows with the damage: minWind(share). A 20% hit has 1.5 s, a 35% hit 2.3 s, an
//              ultimate 2.5 s or more. Difficulty may stretch a wind-up; it can never shorten one below minWind.
//   grace      after a hit worth `graceShare` or more the player cannot be hurt for `grace` seconds; two boss hits are never
//              closer than `hitGap`; one use of an attack hurts the player once unless the mark says `multi`.
//              Nothing starts or lands under a name card, and a phase change clears every mark and shields the player.
//   one at a time   a boss runs one attack at a time. Combos (`then`) and multi-mark attacks are the designed exceptions.
//   earned     outside an opening the boss is armoured (`armour.idle` of a hit gets through). Its wind-ups, the recovery
//              after every attack, its weak points and its broken parts are the openings; hurting it there fills the
//              stagger meter, and a full meter downs it for `stagger.down` seconds.
export const BOSSKIT = {
  mul: 2.05, cap: 0.88, graceShare: 0.2, grace: 1.0, hitGap: 0.45,
  // a mark that follows the player (track / chase) stops `lock` seconds before it lands. That last window is written for a
  // frame walking at `ref`; a slower frame gets proportionally longer and a faster one shorter (within min-max), so every
  // build is asked to cover the same ground in it. Measured without this: treads and heavy cores took 22-44% of such attacks.
  lock: { ref: 8.8, min: 0.8, max: 1.6 },
  tiers: { minor: [0.06, 0.14], major: [0.2, 0.35], ultimate: [0.4, 0.6] },
  ally: 180,                                  // a wingmate or the convoy takes share x this (they have no dodge)
  // Gentle / Standard / Spicy. share: damage; wind: wind-up length; gap: pause between attacks; mix: 0 = no combos, feints or
  // held variants, 1 = combos and held variants, 2 = feints as well and combos one phase early
  diff: [{ share: 0.75, wind: 1.2, gap: 1.3, mix: 0 }, { share: 1, wind: 1, gap: 1, mix: 1 }, { share: 1.12, wind: 0.92, gap: 0.82, mix: 2 }],
  gap: [1.8, 1.5, 1.2],                       // seconds between attacks (after the recovery) in phase 1, 2, 3 (was 2.3/1.9/1.5: the reading test player lost only 7-28% on four of five bosses)
  // what share of a hit on the boss gets through: walking about / winding up / recovering after an attack / downed
  armour: { idle: 0.5, wind: 0.85, recover: 1.15, down: 1.6 },
  ward: 0.4,                                  // while a helper wards it (kit `spawn(..., { ward: true })`)
  // the stagger meter: `need` (share of its hull, in weighted damage) fills it; a hit counts x idle / wind / recover by what
  // the boss is doing, x weak on a weak point or a broken part. Untouched for `rest` seconds it drains `drain` of itself a
  // second. Full: down for `down` seconds, then it cannot be filled for `lock` seconds and needs `grow` times as much.
  stagger: { need: 0.16, idle: 0.3, wind: 1.6, recover: 1.0, weak: 2.2, rest: 5, drain: 0.1, down: 4.5, lock: 4, grow: 1.2, part: 0.5, parry: 0.4, ward: 0.3 },
  // enrage, a soft timer: after `at` seconds of fighting its hits do `share` times as much and it pauses `gap` times as long;
  // every further `step` seconds adds `more` to the damage. Wind-ups never shorten. The bar counts the last `warn` seconds down.
  // It cuts both ways: each level also lets `soft` more of a hit through its plating (x1.25, x1.5, ...), so a fight that never
  // uses an opening still ends, one way or the other, by about 6 minutes (measured: tests/bot/boss.mjs mode 'blind').
  enrage: { at: 270, share: 1.25, gap: 0.6, step: 15, more: 0.12, warn: 30, soft: 0.3 },
};
// 5% -> 0.7 s, 14% -> 1.2 s, 20% -> 1.5 s, 24% -> 1.66 s, 35% -> 2.1 s, 45% and over -> 2.5 s
export const minWind = (share) => +(share < 0.2 ? Math.max(0.7, 0.7 + (share - 0.05) * (0.8 / 0.15)) : Math.min(2.5, 1.5 + (share - 0.2) * 4)).toFixed(3);

const PI = Math.PI;
// how much slower than the starter this player's frame walks (1 for the starter or faster, up to 1.6 for treads and heavy
// cores): a pattern whose answer is a walk (the gap between two sets, a ring to outrun) stretches by this, as the kit's lock does
const slowK = (c) => { const s = (c.pl && c.pl.stats && c.pl.stats.speed) || 8.8; return Math.min(1.6, Math.max(1, 8.8 / s)); };

// ---------------------------------------------------------------------------------------------------------------------
// How a boss is written (the worked example is Lancer Prime below):
//   hull        its hull on Standard (difficulty scales it; this replaces the kind's own hull and any bossOpts.hpMul). NOT the
//               damage a fight takes: outside openings half of a hit lands, in openings more (downs x1.6, weak points, broken
//               parts), and phase set pieces pause it. Measured, every boss takes about 23-24k of a careful player's fire
//               whatever its listed hull (tests/balance-sim.mjs BOSS_FIT). Judge hull by measured fight length, not by size.
//   first       seconds before its first attack
//   pin         its own gun timers the kit holds shut (untelegraphed fire is not part of a boss fight)
//   helpers     [[type, n]] every kind its phases call in with k.spawn: the frame pool makes them ready as the fight begins
//   hold: false other arrivals are NOT held while it is up (default: only its own helpers come in during the fight);  gapK: its pauses x this
//   parts       [{ id, name, hp (share of hull), arc: [centre, half] in radians round the boss (0 = dead ahead, PI = behind,
//               + = its left), armour (share of a hit that gets through this arc while the part stands), weak (the same arc's
//               multiplier once it is broken), removes: [attack ids], onBreak(c, k) }]
//   weak        [{ arc, mul, when(K) }] weak points that are not parts
//   phases      [{ at (hull share where it begins), name, attacks: [ids], T (length of the set piece into it), enter(c, k),
//               beat: [[seconds, fn(c, k)]], open: attack id it opens with, spd }]. Hull cannot fall past the next phase's
//               `at` in one hit: every phase is seen.
//   attacks     id -> {
//     name: [market, war], tip: [market, war] (the answer, shown when it kills you), tier, share, wind, recover (the
//     punish window after it), cd, when(c) (may it start), weight (number or c => number), parts: [ids it needs],
//     marks(c, k)  draws it: k.lane / k.circle / k.cone / k.ring, each { ..., at: seconds after the wind-up }
//     then: { id, gap, when(c), mix } combo link;  feint: { into, at (share of the wind-up), chance, mix, phase };
//     held: { mul, chance, mix, phase } the delayed variant (a longer wind-up, lower pitch);
//     channel: { break (share of hull dealt during the wind-up that interrupts it and downs the boss) };
//     moves: [{ at: seconds | 'land', T, h, to(c, U, k) -> { x, z } }] the boss's own movement;
//     parry: true (a frame with a parry may turn it: player.js sets info.parried);  once: true (once a phase);
//     face: false (do not turn to the player while winding up);  hold: false (it keeps walking);
//     cue: [sound, pitch] its own wind-up sound;  tick(c, k, dt), land(c, k), end(c, k) hooks }
//   c (what it knows when choosing and drawing): g, b, pl, K, dist, ang (bearing to the player), ux, uz, nx, nz, close, far,
//     behind (the player is behind it), cover (no line to the player for 1.5 s), still (the player has stood still 1.2 s),
//     phase, hpF, diff (0-2), mix (0-2), enraged, last (its previous attack), rand(a, b)
// ---------------------------------------------------------------------------------------------------------------------
export const BOSSES = {
  // Mission 4. A duellist: fast, precise, everything it does is a line through where you are. The skill it checks: sidestep,
  // then punish the recovery from behind. Its ultimate teaches "read the safe zone".
  elite: {
    hull: 22000, first: 2.2, pin: ['cd', 'cd2'], gapK: 0.8, // hull: a fight takes ~23k of fire (openings give back what armour holds; see "How a boss is written"); measured 3.0-3.8 min. gapK: a fifth less pause than the kit's usual
    helpers: [['shield', 1], ['grunt', 2], ['medic', 1]], // everything its phases call in: their frames are made ready when the fight begins
    parts: [
      { id: 'rack', name: ['Pepper rack', 'MISSILE RACK'], hp: 0.085, arc: [PI, 0.95], armour: 0.8, weak: 1.6, removes: ['volley'], say: ['No more pepper!', 'RACK DESTROYED // VOLLEY LOST // REAR EXPOSED'] },
      { id: 'lance', name: ['Carving arm', 'LANCE ARM'], hp: 0.1, arc: [-1.05, 0.6], armour: 0.75, weak: 1.2, removes: ['lunge'], say: ['It dropped the carving fork!', 'LANCE ARM DESTROYED // LUNGE LOST'] },
    ],
    weak: [{ arc: [0, 0.7], mul: 1.35, when: (K) => K.phase >= 2 && K.state === 'recover' }], // phase three: its vents stand open after every attack
    enrage: { at: 270 },
    phases: [
      { at: 1, name: ['First course', 'PHASE ONE // DUEL'], attacks: ['lunge', 'pincer', 'riposte', 'volley'] },
      { at: 0.66, name: ['Second helping!', 'PHASE TWO // PRESSURE'], attacks: ['lunge', 'pincer', 'riposte', 'volley', 'shock', 'cross'], T: 2.4, spd: 1.14, open: 'shock',
        // its line comes in, and one of them carries its ward: put the bulwark down and the Lancer can be hurt properly again
        enter(c, k) { k.leapAway(16, 0.8, 5); k.spawn([['shield', 1]], { ward: true }); k.spawn([['grunt', 2]]); } },
      { at: 0.33, name: ['Last course!', 'PHASE THREE // OVERDRIVE'], attacks: ['lunge', 'pincer', 'riposte', 'volley', 'shock', 'cross', 'storm'], T: 2.6, spd: 1.3, open: 'storm',
        enter(c, k) { k.leapAway(12, 0.8, 5); k.spawn([['medic', 1]]); } },
    ],
    attacks: {
      lunge: {
        name: ['Skewer!', 'LANCE LUNGE'], tip: ['Step off the long placemat, then get round the back of it.', 'Sidestep the lane. Its back is open while it recovers.'],
        tier: 'major', share: 0.22, wind: 1.6, recover: 1.7, cd: 5, parts: ['lance'], parry: true, cue: ['charge', 1.25],
        when: (c) => c.dist > 7 && c.dist < 30 && !c.cover, weight: (c) => (c.far ? 3 : 2),
        // the lane follows you and locks 0.36 s before it lands (longer for a slow frame: BOSSKIT.lock): already moving across it you walk clear, standing you must dash
        marks(c, k) { k.lane({ x: c.b.x, z: c.b.z, a: c.ang, len: 30, wid: 5.4, follow: true, track: { turn: 1.5, lock: 0.36 }, push: 16, wreck: 700, shake: 0.4, sound: 'dash' }); },
        moves: [{ at: 'land', T: 0.3, to: (c, U, k) => k.along(U.strikes[0].a, 24) }],
        then: { id: 'cross', gap: 0.35, mix: 1, phase: 1, when: (c) => c.rand(0, 1) < 0.55 },
        feint: { into: 'pincer', at: 0.5, chance: 0.3, mix: 2, phase: 2 },
        held: { mul: 1.35, chance: 0.3, mix: 1, phase: 1 },
      },
      pincer: {
        name: ['Mind the gap!', 'PINCER STRIKE'], tip: ['Stay on the clear strip down the middle.', 'Stand in the gap between the lanes; do not run sideways.'],
        tier: 'major', share: 0.24, wind: 1.7, recover: 1.5, cd: 8, cue: ['charge', 0.9],
        when: (c) => c.dist > 9, weight: (c) => (c.still ? 0.6 : 1.6),
        marks(c, k) { for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const off = s * (10.2 - i * 5); k.lane({ x: c.pl.x + c.nx * off - c.ux * 20, z: c.pl.z + c.nz * off - c.uz * 20, a: c.ang, len: 40, wid: 5, at: i * 0.55, push: 8, wreck: 600, shake: 0.25, sound: 'explode' }); } },
        feint: { into: 'cross', at: 0.45, chance: 0.3, mix: 2, phase: 2 },
      },
      riposte: {
        name: ['Elbow room!', 'RIPOSTE'], tip: ['Too close: slip out past the side of the wedge.', 'Too close. Leave the cone sideways, or dash through to its back.'],
        tier: 'minor', share: 0.14, wind: 1.2, recover: 1.2, cd: 4.5, cue: ['beep', 0.8],
        when: (c) => c.close, weight: 4,
        marks(c, k) { k.cone({ x: c.b.x, z: c.b.z, a: c.ang, r: 9.5, half: 0.95, follow: true, track: { turn: 0.9, lock: 0.45 }, push: 18, wreck: 300, shake: 0.3, sound: 'flak' }); },
        moves: [{ at: 'land', T: 0.38, h: 1.6, to: (c, U, k) => k.along(U.strikes[0].a + PI, 9) }],
      },
      volley: {
        name: ['Pepper pots!', 'RACK VOLLEY'], tip: ['Walk out of the plates as they fill. Knock the pepper rack off its back to stop them.', 'Walk out of the circles. Destroy the rack on its back to end the volley.'],
        tier: 'minor', share: 0.11, wind: 1.3, recover: 1.0, cd: 9, parts: ['rack'], hold: false, face: false, cue: ['missile', 0.8],
        when: (c) => c.dist > 8, weight: (c) => (c.cover ? 6 : c.far ? 2 : 1),
        // six plates: the first where you stand, the second where you are heading, the rest scattered round you
        marks(c, k) { const n = 6, vx = (c.pl.vx || 0) * 0.9, vz = (c.pl.vz || 0) * 0.9; for (let i = 0; i < n; i++) { const a = c.rand(0, 6.283), r = i > 1 ? 3.5 + c.rand(0, 4.5) : 0; k.circle({ x: c.pl.x + (i === 1 ? vx : Math.sin(a) * r), z: c.pl.z + (i === 1 ? vz : Math.cos(a) * r), r: 3.3, at: i * 0.24, chase: i < 2 ? { lock: 0.55 + i * 0.24 } : null, boom: true, wreck: 300, lob: true }); } }, // (the first two stay on you until just over half a second before the first lands)
      },
      shock: {
        name: ['Pot lid!', 'SHOCK RING'], tip: ['Dash through the ripple as it reaches you, back right off out of its reach, or keep something tall between you and it.', 'Dash through the ring as it arrives, back off beyond its reach, or break line of sight.'],
        tier: 'major', share: 0.2, wind: 1.9, recover: 1.8, cd: 11, cue: ['charge', 0.7],
        when: (c) => c.dist < 24, weight: (c) => (c.still ? 4 : c.behind ? 3 : 1),
        marks(c, k) { k.ring({ x: c.b.x, z: c.b.z, r0: 3.4, r1: 13, speed: 11, wid: 1.2, los: true, follow: true, push: 10, shake: 0.45, sound: 'land' }); }, // (r1 15 -> 13, wid 1.4 -> 1.2: it hit 5/16 careful and 6/20 typical; backing off now clears it from a duelling distance)
      },
      cross: {
        name: ['Criss-cross!', 'CROSS CUT'], tip: ['It follows you, then stops: step into a corner of the cross once it does.', 'The cross tracks you, then locks: step into a quadrant when it stops moving.'],
        tier: 'major', share: 0.22, wind: 1.6, recover: 1.6, cd: 9, cue: ['charge', 1.05],
        when: (c) => c.dist > 6, weight: 1,
        marks(c, k) { const a = c.ang + PI / 4; for (let i = 0; i < 2; i++) { const q = a + i * PI / 2, sx = Math.sin(q), sz = Math.cos(q); k.lane({ x: c.pl.x - sx * 22, z: c.pl.z - sz * 22, a: q, len: 44, wid: 6, at: i * 0.5, chase: { lock: 0.6 + i * 0.5 }, push: 10, wreck: 700, shake: 0.3, sound: 'explode' }); } }, // (chase: the cross stays on you until 0.6 s before its first arm lands, then stops)
      },
      // The ultimate. Everything within reach except the ground at its own feet. Three answers: run in to the eye, put
      // something tall between you and it, or hurt it enough while it channels to break it (which downs it).
      storm: {
        name: ['Service!!', 'LANCE STORM'], tip: ['Run to its feet, get behind something tall, or interrupt it before it finishes.', 'Reach the eye at its feet, break line of sight, or break the channel with damage.'],
        tier: 'ultimate', share: 0.5, wind: 3.1, recover: 2.6, cd: 38, cue: ['warn3', 0.7], channel: { break: 0.035 },
        when: (c) => c.phase >= 2, weight: 1.2,
        marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 26, holes: [{ x: c.b.x, z: c.b.z, r: 5.6 }], los: true, push: 14, wreck: 900, shake: 0.7, sound: 'explode' }); },
      },
    },
  },

  // Mission 5 (boss-fights). A projector on four legs: tall, slow, and everything comes down from the head or up from the
  // feet. The skills it checks: stand in the gap, and be out of its sight (behind the arena's cover, bossstage.js) when the
  // head lights up. Its legs are how you bring the head down to you.
  Giraffe: {
    hull: 42000, first: 2.3, gapK: 0.66, hold: false, // 4-phase mid-campaign climax hull alongside beefier holo packs, 50% Berserk 360-degree holo ring, and mixed arena squads
    helpers: [['holo', 14], ['drone', 4], ['grunt', 2], ['a_lobber', 2], ['a_laser', 2], ['a_brawl', 2], ['a_jump', 2], ['a_decoy', 2], ['swarm', 14], ['scuttler', 14], ['hopper', 10]],
    parts: [
      // four leg braces, one per leg (front pair either side of the head, rear pair behind the shoulders); break two for a kneel, all four for a second collapse kneel
      ...[['braceFL', 1.17, 'Front left stocking', 'FRONT LEFT BRACE'], ['braceFR', -1.17, 'Front right stocking', 'FRONT RIGHT BRACE'], ['braceRL', 1.97, 'Back left stocking', 'REAR LEFT BRACE'], ['braceRR', -1.97, 'Back right stocking', 'REAR RIGHT BRACE']].map(([id, a, m, w]) => ({
        id, name: [m, w], hp: 0.045, arc: [a, 0.42], armour: 1, weak: 1.25, say: ['A stocking has laddered!', 'LEG BRACE DESTROYED // TWO DOWN AND IT KNEELS'],
        onBreak(c, k) {
          const n = c.K.parts.filter((p) => p.id.startsWith('brace') && !p.alive).length;
          if (n === 2) { k.stagger(1.3); k.banner(['Down on its knees! Its head is in reach!', 'TWO BRACES GONE // IT KNEELS // HEAD IN REACH'], 2.4); }
          else if (n === 4) { c.b.legsLimped = true; k.stagger(1.6); k.banner(['All four stockings laddered! Down it goes again!', 'ALL FOUR BRACES SHATTERED // COLLAPSE KNEEL & SLOWED PIVOT'], 2.6); }
        } })),
      { id: 'array', name: ['Paper parasol', 'BROADCAST ARRAY'], hp: 0.16, arc: [PI, 0.7], armour: 0.85, weak: 1.35, removes: ['mirage'], say: ['The parasol is in ribbons!', 'ARRAY DESTROYED // PROJECTIONS WEAKENED'] },
    ],
    weak: [{ arc: [0, 0.75], mul: 1.6, when: (K) => K.state === 'recover' && K.last === 'cherry' }], // the head is on the floor: the lens is in reach
    enrage: { at: 390 },
    phases: [
      { at: 1, name: ['Dessert service', 'PHASE ONE // BROADCAST'], attacks: ['stomp', 'sundae', 'cherry'],
        enter(c) { if (c.g.stage) c.g.stage.phase(0); } },
      { at: 0.75, name: ['It is... multiplying?', 'PHASE TWO // DREAM PROJECTION'], attacks: ['stomp', 'sundae', 'cherry', 'pour', 'clock', 'mirage', 'stride'], T: 2.5, gapK: 0.92, open: 'mirage',
        // the floor goes slick in patches and the picture starts to lie: holo clones and arena helpers pour in alongside it
        enter(c, k) {
          if (c.g.stage) c.g.stage.phase(1);
          for (let i = 0; i < 6; i++) { const a = c.rand(0, 6.283), r = c.rand(7, 19); k.zone({ x: c.b.x + Math.cos(a) * r, z: c.b.z + Math.sin(a) * r, r: 3.3, t: 16, type: 'slow' }); }
          if (c.g.spawnGroup) k.spawn([['holo', 5], ['a_decoy', 1], ['a_laser', 1], ['swarm', 8]], { opts: { delay: 0.7 } });
        } },
      { at: 0.5, name: ['Sugar rush!! Lookalikes all round!!', 'SIGNAL OVERDRIVE // BERSERK'], attacks: ['stomp', 'sundae', 'cherry', 'pour', 'clock', 'mirage', 'stride'], T: 3.1, spd: 1.35, gapK: 0.76, open: 'clock',
        enter(c, k) {
          if (c.g.stage) c.g.stage.phase(2);
          k.banner(['Sugar rush!! A whole ring of lookalikes is beaming down round you!', 'SIGNAL OVERDRIVE // BERSERK // 360° HOLO RING ENCIRCLEMENT'], 3.2);
        },
        beat: [
          [0.35, (c) => { if (c.b.goBerserk) c.b.goBerserk(false); if (c.b.makeRoomForRing) c.b.makeRoomForRing(12, 14); }], // older holos go at the flash, so their frames are refitted before the ring lands
          [0.85, (c) => {
            if (c.b.spawnHoloRing) c.b.spawnHoloRing(12, 12.5, { baseDelay: 0.95, cap: 14, forceRing: true });
            if (c.g.zones && c.g.zones.orb && c.g.world && c.g.world.freePoint) { const q = c.g.world.freePoint(c.pl.x, c.pl.z, 8, 15); c.g.zones.orb(q.x, q.z, 'mend'); }
          }],
        ] },
      { at: 0.25, name: ['The lights come up!!', 'PHASE FOUR // FULL BROADCAST MELTDOWN'], attacks: ['stomp', 'sundae', 'cherry', 'pour', 'clock', 'mirage', 'stride', 'broadcast'], T: 2.8, spd: 1.45, gapK: 0.68, open: 'broadcast',
        enter(c, k) {
          if (c.g.stage) { c.g.stage.phase(2); if (c.g.stage.light) c.g.stage.light(0.56); }
          if (c.b.goBerserk) c.b.goBerserk(true);
          if (c.b.makeRoomForRing) c.b.makeRoomForRing(10, 14); // older holos go at the flash, so their frames are refitted before the ring lands (as in Berserk)
        },
        beat: [
          [0.5, (c, k) => {
            if (c.b.spawnHoloRing) c.b.spawnHoloRing(10, 13.0, { baseDelay: 0.95, cap: 14, forceRing: true });
            // the escort is called after the ring has made its room: called before, the room-making would send it back to the
            // director's queue after it had been announced by the Giraffe, and it would come in somewhere else later
            if (c.g.spawnGroup) k.spawn([['a_lobber', 1], ['a_brawl', 1], ['drone', 2], ['hopper', 8]], { opts: { delay: 3.9 } });
          }],
        ] },
    ],
    attacks: {
      stomp: {
        name: ['Big stomp!', 'STOMP'], tip: ['Do not stand under it: get out from between its legs, and hop through the ripple once it gets excited.', 'Leave the circle under it; in Berserk, dash through the expanding ground shock-ring.'],
        tier: 'major', share: 0.25, wind: 1.8, recover: 1.7, cd: 5, face: false, cue: ['charge', 0.55],
        when: (c) => c.dist < (c.phase >= 2 ? 13 : 11.5), weight: 5,
        marks(c, k) {
          k.circle({ x: c.b.x, z: c.b.z, r: 9.5, follow: true, boom: true, push: 20, wreck: 900, shake: 0.7, sound: 'land' });
          if (c.phase >= 2) k.ring({ x: c.b.x, z: c.b.z, r0: 9.2, r1: 28, speed: 12.5, wid: 2.0, at: 0.08, share: 0.18 });
        },
        land(c) { if (c.b.stompFx) c.b.stompFx(); },
      },
      sundae: {
        name: ['Sundae drop!', 'SCATTER DROP'], tip: ['Stay in the middle while the ring lands, then step out onto it.', 'In, then out: the ring lands first, then the centre.'],
        tier: 'major', share: 0.21, wind: 1.65, recover: 1.45, cd: 7.5, face: false, hold: false, cue: ['mortar', 0.6],
        when: (c) => c.dist > 8, weight: (c) => (c.cover ? 4.2 : c.far ? 3.2 : 1.7),
        // the scoops drift a third as far as you walk until just before the ring lands (the centre stops with it): leaving early helps less
        marks(c, k) { const x = c.pl.x, z = c.pl.z; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; k.circle({ x: x + Math.cos(a) * 8.6, z: z + Math.sin(a) * 8.6, r: 3.3, lob: true, boom: true, wreck: 400, sound: i === 0 ? 'explode' : undefined, chase: { lock: 0.65, k: 0.32 } }); } k.circle({ x, z, r: 5.2, at: 1.15, lob: true, boom: true, wreck: 800, shake: 0.45, sound: 'explode', chase: { lock: 1.8, k: 0.32 } }); },
        then: { id: 'cherry', gap: 0.28, mix: 1, phase: 1, when: (c) => c.dist < 20 && c.rand(0, 1) < (c.phase >= 2 ? 0.8 : 0.55) }, // from phase two the head follows the scoops down
        feint: { into: 'cherry', at: 0.5, chance: 0.35, mix: 2 }, // Spicy: the scoops are a bluff and the head comes down instead
      },
      cherry: {
        name: ['Cherry on top!', 'HEAD SLAM'], tip: ['Step off the placemat. Its head stays down afterwards: that is your chance.', 'Sidestep the lane. The head stays down: hit the lens from the front.'],
        tier: 'major', share: 0.3, wind: 2.1, recover: 2.5, cd: 6.5, parry: true, cue: ['charge', 0.75],
        when: (c) => c.dist > 5 && c.dist < 20.5 && !c.cover, weight: 2.7,
        marks(c, k) { k.lane({ x: c.b.x, z: c.b.z, a: c.ang, len: 20.5, wid: 7.2, follow: true, track: { turn: c.phase >= 2 ? 1.68 : 1.4, lock: 0.45 }, push: 13, wreck: 1200, shake: 0.7, sound: 'land' }); },
        land(c) { const o = c.K.cur && c.K.cur.strikes[0]; if (o && c.b.slamFx) c.b.slamFx(o); },
        held: { mul: 1.3, chance: 0.32, mix: 1, phase: 1 },
        feint: { into: 'stomp', at: 0.45, chance: 0.25, mix: 2, phase: 2 },
      },
      pour: {
        name: ['The long pour!', 'BEAM SWEEP'], tip: ['Get behind one of the tall sundaes, or out of the wedge.', 'Break line of sight behind a pylon, or leave the sector.'],
        tier: 'major', share: 0.28, wind: 2.1, recover: 1.65, cd: 8.5, cue: ['charge', 1.3],
        when: (c) => c.dist > 6, weight: (c) => (c.still ? 3.2 : 1.8),
        marks(c, k) { const half = c.phase >= 2 ? 1.32 : 1.2; k.cone({ x: c.b.x, z: c.b.z, a: c.ang, r: 34, half, follow: true, los: true, wreck: 500, shake: 0.45, sound: 'rail' }); },
        land(c) { const o = c.K.cur && c.K.cur.strikes[0]; if (o) { if (c.b.sweepBeam) c.b.sweepBeam(o.a, o.half, o.r); else if (c.b.rays) c.b.rays(o.a, o.half || 1.2, o.r || 34, 7); } },
        feint: { into: 'clock', at: 0.5, chance: 0.35, mix: 2, phase: 1 }, // Spicy: the beam warms up, then the spokes come instead
      },
      clock: {
        name: ['Round the clock!', 'SPOKE BARRAGE'], tip: ['Stand between two spokes, then step into one that has already gone off.', 'Stand in a gap; step into a spent spoke as the next lands.'],
        tier: 'major', share: 0.23, wind: 1.7, recover: 1.55, cd: 9.5, face: false, cue: ['beep', 0.5],
        when: (c) => c.dist < 30, weight: (c) => (c.phase >= 2 ? 2.2 : 1.7),
        marks(c, k) {
          const dir = c.K.cur && c.K.cur.held ? -1 : 1, n = c.phase >= 2 ? 8 : 6, step = (PI * 2) / n, dt = c.phase >= 2 ? 0.29 : 0.35;
          for (let i = 0; i < n; i++) k.lane({ x: c.b.x, z: c.b.z, a: c.ang + step * 0.28 + dir * i * step, len: 38, wid: c.phase >= 2 ? 4.8 : 5, at: i * dt, push: 9, wreck: 700, shake: 0.25, sound: 'rail', onLand(c2, o2) { if (c2.b.spokeRay) c2.b.spokeRay(o2.a, o2.len); } });
        },
        held: { mul: 1.2, chance: 0.4, mix: 1, phase: 1 }, // the held one goes round the other way
        then: { id: 'pour', gap: 0.28, mix: 1, phase: 2, when: (c) => c.rand(0, 1) < 0.65 },
      },
      mirage: {
        name: ['Which one is real?', 'DREAM PROJECTION'], tip: ['Only the solid placemat is real. The faint, flickering ones are a picture — clear a gap when lookalikes ring you!', 'Only the solid mark lands. Hollow marks are projections; in Berserk, projects a compass ring of holo minions around you.'],
        tier: 'major', share: 0.22, wind: 1.9, recover: 1.5, cd: 10.5, parts: ['array'], face: false, hold: false, cue: ['glitch', 1],
        when: (c) => c.phase >= 1, weight: (c) => (c.phase >= 2 ? 2.6 : 1.9),
        marks(c, k) {
          const T = c.g.tele, w = (c.K.cur && c.K.cur.wind) || 1.9, a0 = c.rand(0, 6.283), fakes = [], nf = c.phase >= 2 ? 4 : 3;
          k.circle({ x: c.pl.x, z: c.pl.z, r: 6.2, lob: true, boom: true, wreck: 500, shake: 0.35, sound: 'explode' });
          for (let i = 0; i < nf; i++) { const a = a0 + (i / nf) * 6.283, fx = c.pl.x + Math.cos(a) * 10.5, fz = c.pl.z + Math.sin(a) * 10.5; fakes.push({ x: fx, z: fz }); if (T) T.circle(fx, fz, 6.2, w, 'fake', c.b); }
          if (c.b.mirageFx) c.b.mirageFx(c.pl.x, c.pl.z, fakes);
          if (c.phase >= 2 && c.b.spawnHoloRing) {
            c.b.spawnHoloRing(7, 11.5, { baseDelay: 0.88, cap: 14 });
          } else if (c.g.spawnGroup) {
            const nH = Math.min(5, c.b.holoSlots ? c.b.holoSlots(10) : 0); // up to 10 holos in phase two, and under the field's ceiling (game/holos.js)
            if (nH > 0) k.spawn([['holo', nH], ['drone', 1]], { opts: { delay: 0.45 } });
          }
        },
      },
      stride: {
        name: ['Coming through!', 'STRIDE'], tip: ['It walks the long placemat: step off to the side.', 'It walks the lane and crushes what is in it. Sidestep.'],
        tier: 'major', share: 0.22, wind: 1.65, recover: 1.3, cd: 9.5, cue: ['charge', 0.9],
        when: (c) => c.dist > 12.5, weight: (c) => (c.dist > 17 ? 3.8 : 2.8),
        marks(c, k) { k.lane({ x: c.b.x, z: c.b.z, a: c.ang, len: 30, wid: 7.5, follow: true, track: { turn: c.phase >= 2 ? 0.95 : 0.8, lock: 0.6 }, push: 14, wreck: 1500, shake: 0.55, sound: 'land' }); },
        moves: [{ at: 'land', lead: 0.55, T: 0.68, to: (c, U, k) => k.along(U.strikes[0].a, 24) }],
      },
      // The ultimate. Everything it can see. Two answers: be behind a pylon when it fires (it burns the two nearest away,
      // so they run out), or hurt it enough while it spins up to break the channel (plus the shadow directly under its belly).
      broadcast: {
        name: ['Lights up!!', 'FULL BROADCAST'], tip: ['Hide behind one of the tall sundaes, or run in under its tummy, before the lights come up. The sundaes melt, so do not waste them.', 'Be behind a pylon or under its body inside the blue ring when it fires, or break the channel with damage. Each broadcast burns cover away.'],
        tier: 'ultimate', share: 0.52, wind: 4.0, recover: 2.8, cd: 38, face: false, cue: ['warn3', 0.6], channel: { break: 0.05 },
        when: (c) => c.phase >= 3, weight: 1.4,
        // (the head cannot look straight down: the ground under its belly is the one shadow that never melts)
        marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 44, follow: true, los: true, holes: [{ x: c.b.x, z: c.b.z, r: 6.2 }], shake: 0.9, sound: 'explode' }); },
        land(c) { if (c.b.rays) c.b.rays(c.ang, 3.14, 42, 18); if (c.g.stage) c.g.stage.burn(c.pl.x, c.pl.z, 2); },
      },
    },
  },

  // Mission 10 (boss-fights). It never moves: the fight is the floor. Everything comes out from the plinth in patterns with
  // a place to stand, and it never crowds you with helpers: forty-one hatchlings, frightened, holding on. The skills it
  // checks are all the earlier ones in turn: the gap, the dash through a ring, in-then-out, and being out of sight.
  // (Its nodes shield it as before, bosses.js; a fallen node leaves the stump you hide behind when it all sings at once.)
  Overmind: {
    hull: 38000, first: 3, gapK: 0.6, // hull: a fight takes ~24k of fire (its nodes screen it too; see "How a boss is written"); measured 2.9-3.2 min
    parts: [0, 1, 2, 3].map((j) => ({ id: 'stack' + j, name: [['Candles I', 'Candles II', 'Candles III', 'Candles IV'][j], ['CHOIR STACK I', 'CHOIR STACK II', 'CHOIR STACK III', 'CHOIR STACK IV'][j]], hp: 0.055, arc: [[0, PI / 2, PI, -PI / 2][j], PI / 4], armour: 0.85, weak: 1.25, say: ['Those candles are out: that side is quiet now.', 'CHOIR STACK SILENCED // THAT QUARTER NO LONGER SINGS'] })),
    enrage: { at: 300 },
    phases: [
      { at: 1, name: ['Seated', 'PHASE ONE // SEATED'], attacks: ['setting', 'horns', 'breath'], enter(c) { c.g.stage.phase(0); } },
      { at: 0.66, name: ['Please. Sit down.', 'PHASE TWO // PLEADING'], attacks: ['setting', 'horns', 'breath', 'round', 'lullaby', 'close'], T: 2.6, open: 'round',
        enter(c) { c.g.stage.phase(1); } },
      { at: 0.33, name: ['It was dark before', 'PHASE THREE // SIX DAYS IN THE DARK'], attacks: ['horns', 'breath', 'round', 'lullaby', 'close', 'unison'], T: 3.0, open: 'unison',
        // the lights go down: from here the marks on the floor are the brightest thing in the room. Nobody else comes.
        enter(c) { c.g.stage.light(0.42); c.g.stage.music(2); } },
    ],
    attacks: {
      setting: {
        name: ['Places, please!', 'NODE PULSE'], tip: ['Do not stand beside a place setting when it rings.', 'Each live node pulses a circle. Stand clear of the nodes, or break them.'],
        tier: 'minor', share: 0.12, wind: 1.4, recover: 0.8, cd: 6, face: false, cue: ['chime', 0.7],
        when: (c) => c.b.nodes && c.b.nodes.some((n) => n.alive), weight: 3,
        marks(c, k) { for (const n of c.b.nodes) if (n.alive) k.circle({ x: n.x, z: n.z, r: 6.2, lob: true, shake: 0.2, sound: 'plasma' }); },
      },
      horns: {
        name: ['A toast!', 'HORN BLAST'], tip: ['Stand in a clear slice, then step into one that has just gone off.', 'Alternate wedges fire, then the rest. Stand in a gap and swap. A silenced stack leaves a safe quarter.'],
        tier: 'major', share: 0.22, wind: 1.6, recover: 1.6, cd: 7, face: false, cue: ['charge', 0.8],
        weight: 2,
        marks(c, k) { const flip = c.K.cur && c.K.cur.held ? 1 : 0, gap = 1.1 * slowK(c); for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4, P = c.K.parts[Math.floor((i + 1) / 2) % 4]; if (P && !P.alive) continue; k.cone({ x: c.b.x, z: c.b.z, a, r: 34, half: 0.385, at: (i + flip) % 2 ? gap : 0, wreck: 300, shake: 0.3, sound: 'flak' }); } }, // (1.1 s between the two sets for the starter, up to 1.76 s for the slowest legs: everyone has to cross half a wedge at stand-off)
        held: { mul: 1.2, chance: 0.4, mix: 1, phase: 1 }, // the held one starts with the other set
        feint: { into: 'breath', at: 0.5, chance: 0.35, mix: 2 }, // Spicy: the horns rise, then it breathes instead
        then: { id: 'breath', gap: 0.3, mix: 1, phase: 1, when: (c) => c.rand(0, 1) < 0.6 / slowK(c) ** 2 }, // from phase two the breath follows the toast (less often for slow legs: they are still crossing the wedge)
      },
      breath: {
        name: ['Breathe out...', 'CHORUS BREATH'], tip: ['Dash through the ripple as it reaches you, or stand behind something tall.', 'Dash through the ring as it arrives, or break line of sight.'],
        tier: 'major', share: 0.22, wind: 1.7, recover: 1.7, cd: 9, face: false, cue: ['vent', 0.5],
        weight: (c) => (c.still ? 3 : 1.5),
        marks(c, k) { const s = c.still ? 1 : slowK(c); k.ring({ x: c.b.x, z: c.b.z, r0: 6, r1: 26 - 18 * (s - 1), speed: 14, wid: 1.6 / Math.sqrt(s), los: true, push: 8, shake: 0.4, sound: 'land' }); }, // (reaches 26 m for the starter; for slow legs it is thinner and stops short (about 16 m for treads), so staying back past its reach is an answer they can walk to; standing still earns the full ring)
        then: { id: 'breath', gap: 0.5, mix: 1, phase: 2, when: (c) => c.rand(0, 1) < 0.5 }, // in the dark it breathes twice
        held: { mul: 1.35, chance: 0.35, mix: 1, phase: 1 }, // it holds its breath: the ripple comes late, so a dash on the usual beat is wasted
      },
      round: {
        name: ['Sing it in a round', 'THE ROUND'], tip: ['The spokes turn a step at a time: walk round with them, in a gap.', 'Four spokes step round the plinth. Stay in a gap and walk with the turn.'],
        tier: 'major', share: 0.22, wind: 1.6, recover: 1.6, cd: 11, face: false, cue: ['beep', 0.5],
        weight: 1.6,
        marks(c, k) { const dir = c.K.cur && c.K.cur.held ? -1 : 1, a0 = c.ang + 0.6; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) k.lane({ x: c.b.x, z: c.b.z, a: a0 + i * PI / 2 + dir * j * 0.5, len: 38, wid: 5.6, at: j * 0.62, wreck: 400, shake: 0.2, sound: 'explode' }); },
        held: { mul: 1.2, chance: 0.4, mix: 1, phase: 1 }, // the held one turns the other way
        feint: { into: 'horns', at: 0.5, chance: 0.35, mix: 2, phase: 1 },
      },
      lullaby: {
        name: ['Hush now...', 'LULLABY'], tip: ['Keep moving: the first ring only slows you, the second is the one that hurts.', 'The first circle slows, the second lands on the same spot. Leave at once.'],
        tier: 'major', share: 0.24, wind: 1.7, recover: 1.3, cd: 10, face: false, hold: false, cue: ['chime', 0.5],
        when: (c) => c.still || c.far || c.cover, weight: (c) => (c.still ? 5 : 2),
        marks(c, k) { const x = c.pl.x, z = c.pl.z; k.circle({ x, z, r: 6.8, share: 0.08, lob: true, zone: { type: 'slow', t: 2.2 }, zr: 6 }); k.circle({ x, z, r: 5.4, at: 1.5, lob: true, multi: true, boom: true, wreck: 600, shake: 0.4 }); },
      },
      close: {
        name: ['Not so close, dear', 'PUSH BACK'], tip: ['Step back from the table when it says so.', 'Too close to the plinth. Back out of the circle.'],
        tier: 'major', share: 0.24, wind: 1.7, recover: 1.9, cd: 6, face: false, cue: ['charge', 0.6],
        when: (c) => c.dist < 11.5, weight: 5,
        marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 12.5 / Math.sqrt(slowK(c)), push: 20, wreck: 400, shake: 0.5, sound: 'land' }); }, // (about 10 m for treads: a walk out they can finish inside the wind-up)
      },
      // The ultimate. Everything in sight of the plinth. Two answers: stand behind the stump of a node you broke (it burns
      // one away each time), or hurt it enough while every horn is lit to break the channel.
      unison: {
        name: ['Everyone together!!', 'UNISON'], tip: ['Hide behind what is left of a place setting, or stop it before it finishes.', 'Stand behind a node stump when it fires, or break the channel with damage.'],
        tier: 'ultimate', share: 0.55, wind: 3.6, recover: 3.0, cd: 44, face: false, cue: ['warn3', 0.5], channel: { break: 0.03 },
        when: (c) => c.phase >= 2 && !c.b.shielded, weight: 1.2,
        marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 46, los: true, shake: 0.9, sound: 'explode' }); },
        land(c) { if (c.g.stage) c.g.stage.burn(c.pl.x, c.pl.z, 1); },
      },
    },
  },

  // Mission 9 (boss-fights). A 2x landship on tracks: plated in front, bulldozes street props, goes berserk at 50% hull.
  crawler: {
    hull: 122500, first: 2.2, facing: 'heading', gapK: 0.52, stagger: { need: 0.42 },
    parts: [
      { id: 'plow', name: ['Thick crust', 'FRONT GLACIS'], hp: 0.065, arc: [0, 0.72], armour: 0.32, weak: 1.15, say: ['The front crust is cracked!', 'FRONT GLACIS FRACTURED // CORE EXPOSED'] },
      { id: 'trackL', name: ['Left wheels', 'LEFT TRACK'], hp: 0.045, arc: [PI / 2, 0.58], armour: 1, weak: 1.3, say: ['Left wheel off!', 'LEFT TRACK THROWN // TURN LOCKED'], onBreak(c, k) { c.b.trackT = c.phase >= 2 ? 4.5 : 9; c.b.trackSide = 1; k.stagger(1.05); } },
      { id: 'trackR', name: ['Right wheels', 'RIGHT TRACK'], hp: 0.045, arc: [-PI / 2, 0.58], armour: 1, weak: 1.3, say: ['Right wheel off!', 'RIGHT TRACK THROWN // TURN LOCKED'], onBreak(c, k) { c.b.trackT = c.phase >= 2 ? 4.5 : 9; c.b.trackSide = -1; k.stagger(1.05); } },
    ],
    weak: [{ arc: [PI, 0.74], mul: 1.55 }],
    enrage: { at: 580 },
    phases: [
      { at: 1, name: ['Rolling in', 'PHASE ONE // HEAVY ADVANCE'], attacks: ['ram', 'barrage', 'dumplings', 'reverse'] },
      { at: 0.75, name: ['The Roller calls its pit crew!', 'PHASE TWO // REPAIR ESCORT'], attacks: ['ram', 'barrage', 'dumplings', 'reverse', 'sweep'], T: 2.4, spd: 1.12, turn: 1.1, gapK: 0.9, open: 'sweep',
        enter(c, k) {
          if (c.g.stage) c.g.stage.phase(1);
          k.spawn([['v_bike', 2]], { ward: true });
          k.banner(['The Roller calls its pit crew! Two scooters tow the cart behind it: send them off!', 'OUTRIDERS TOWING A REPAIR RIG // WARDED & MENDING // DROP BOTH OUTRIDERS'], 2.8);
        } },
      { at: 0.5, name: ['Boiling right over!! Runaway trolley!!', 'GOVERNOR BLOWN // BERSERK'], attacks: ['ram', 'barrage', 'dumplings', 'reverse', 'sweep', 'grind', 'mire'], T: 2.8, spd: 1.48, turn: 1.45, gapK: 0.72, open: 'mire',
        enter(c, k) {
          if (c.g.stage) c.g.stage.phase(2);
          c.b.trackT = 0;
          for (const p of c.K.parts) if ((p.id === 'trackL' || p.id === 'trackR') && !p.alive) { p.alive = true; p.hp = p.max * 0.65; }
          k.banner(['The lid blew right off! Watch its blazing wheels and sticky glaze!', 'GOVERNOR BLOWN // BERSERK // +45% DRIVE, TRACKS RELOCKED & STASIS SALVOS'], 3.2);
        },
        beat: [
          [0.32, (c) => { if (c.b.goBerserk) c.b.goBerserk(); }],
          [0.72, (c, k) => { for (let i = 0; i < 2; i++) { const a = i * PI + 0.4; k.zone({ x: c.b.x + Math.cos(a) * 10.5, z: c.b.z + Math.sin(a) * 10.5, r: 3.6, t: 8.5, type: 'burn', dmg: 14 }); } }],
          [1.05, (c, k) => {
            for (let i = 0; i < 2; i++) { const a = i * PI + 1.97; k.zone({ x: c.b.x + Math.cos(a) * 10.5, z: c.b.z + Math.sin(a) * 10.5, r: 3.6, t: 8.5, type: 'burn', dmg: 14 }); }
            if (c.g.zones && c.g.zones.orb && c.g.world && c.g.world.freePoint) { const q = c.g.world.freePoint(c.pl.x, c.pl.z, 6, 12); c.g.zones.orb(q.x, q.z, 'mend'); }
          }],
        ] },
      { at: 0.25, name: ['Last orders at full steam!!', 'PHASE FOUR // CRITICAL MELTDOWN'], attacks: ['ram', 'barrage', 'dumplings', 'reverse', 'sweep', 'grind', 'mire', 'salvo'], T: 2.6, spd: 1.6, turn: 1.55, gapK: 0.64, open: 'salvo',
        enter(c, k) {
          k.spawn([['v_bike', 2]], { ward: true });
          if (c.g.zones && c.g.zones.orb && c.g.world && c.g.world.freePoint) { const q = c.g.world.freePoint(c.pl.x, c.pl.z, 6, 12); c.g.zones.orb(q.x, q.z, 'cool'); }
          k.say(['Full whistle!! Clear the avenue!', 'CRITICAL MELTDOWN // SIEGE SALVO ARMED']);
        } },
    ],
    attacks: {
      ram: {
        name: ['Coming through!', 'RAMMING'], tip: ['Step off the wide stripe. Stand in front of a tall building wall first and it bonks its own nose!', 'Sidestep the wide lane. Bait it into a tall building wall to stun it and crack its glacis.'],
        tier: 'major', share: 0.28, wind: 2.05, recover: 1.5, cd: 5.5, face: false, parry: true, cue: ['charge', 0.68],
        when: (c) => c.dist > 8 && c.dist < 34 && !(c.b.trackT > 0) && Math.abs(Math.atan2(Math.sin(c.ang - (c.b.heading ?? 0)), Math.cos(c.ang - (c.b.heading ?? 0)))) < (c.phase >= 2 ? 0.72 : 0.55), weight: (c) => (c.phase >= 2 ? 4.2 : 3),
        marks(c, k) {
          const h = c.b.heading ?? c.b.aim ?? 0, p = k.along(h, 28, 2.8), len = Math.hypot(p.x - c.b.x, p.z - c.b.z);
          if (c.K.cur) c.K.cur.ramLen = len;
          k.lane({ x: c.b.x, z: c.b.z, a: h, len: len + 6, wid: 8.6, track: { turn: c.phase >= 2 ? 0.55 : 0.38, lock: 0.55 }, push: 20, wreck: 1400, shake: 0.65, sound: 'dash' });
          if (c.phase >= 1) { const nx = Math.cos(h), nz = -Math.sin(h); for (const s of [1, -1]) k.circle({ x: c.pl.x + nx * s * 7.2, z: c.pl.z + nz * s * 7.2, r: 3.3, at: 0.52, lob: true, boom: true, wreck: 400 }); }
        },
        moves: [{ at: 'land', T: 0.76, to: (c, U, k) => { if (c.phase >= 2) c.b._trailOn = 0.85; return k.along(U.strikes && U.strikes[0] ? U.strikes[0].a : (c.b.heading ?? 0), U.ramLen || 24, 2.8); } }],
        end(c, k) {
          const U = c.K.cur; if (!(U && U.ramLen < 21)) return;
          c.b.exposedT = 3.2; k.stagger(0.75); k.say(['Dizzy!', 'WALL IMPACT // STUNNED']); c.g.fx.shake(0.75);
          c.b.wallHits = (c.b.wallHits || 0) + 1;
          const P = c.K.parts.find((p) => p.id === 'plow');
          if (c.b.wallHits >= 2 && P && P.alive) { P.hp = Math.min(P.hp, 1); const h = c.b.heading || 0, r = (c.b.radius || 5) + 1; c.b.takeDamage(60, { x: c.b.x + Math.sin(h) * r, z: c.b.z + Math.cos(h) * r, kind: 'blast' }); }
        },
        then: { id: 'ram', gap: 0.48, mix: 1, phase: 2, when: (c) => c.rand(0, 1) < 0.55 },
        held: { mul: 1.4, chance: 0.4, mix: 1, phase: 1 },
      },
      barrage: {
        name: ['Serving five!', 'SIEGE BARRAGE'], tip: ['Stand between the stripes, then step onto one that has already gone off before the gaps fill in.', 'Stand in a lane gap; in Berserk or Held, step into a spent lane before the secondary gap-cutters land.'],
        tier: 'major', share: 0.24, wind: 1.8, recover: 1.4, cd: 6.5, face: false, cue: ['charge', 1.1],
        when: (c) => c.dist > 8 && !c.cover, weight: (c) => (c.far ? 3.2 : 2.2),
        marks(c, k) {
          const twoWave = (c.K.cur && c.K.cur.held) || c.phase >= 2, tr = twoWave ? {} : { chase: { lock: 0.55 } };
          for (const o of [-0.44, 0, 0.44]) k.lane({ x: c.b.x, z: c.b.z, a: c.ang + o, len: 38, wid: 3.4, push: 8, wreck: 450, shake: 0.35, sound: 'cannon', ...tr });
          if (twoWave) for (const o of [-0.22, 0.22]) k.lane({ x: c.b.x, z: c.b.z, a: c.ang + o, len: 38, wid: 2.7, at: 0.85 * slowK(c), push: 8, wreck: 450, sound: 'cannon' });
        },
        held: { mul: 1.15, chance: 0.45, mix: 1, phase: 1 },
        then: { id: 'mire', gap: 0.4, mix: 1, phase: 2, when: (c) => c.rand(0, 1) < 0.45 },
        feint: { into: 'dumplings', at: 0.5, chance: 0.35, mix: 2 },
      },
      dumplings: {
        name: ['Dumplings away!', 'RAPID MORTARS'], tip: ['Keep walking: each bowl lands where you were heading, and extra bowls fall once the lid blows.', 'Mortar rounds lead your movement. Keep moving; Berserk increases the volley to five shells.'],
        tier: 'minor', share: 0.12, wind: 1.3, recover: 0.9, cd: 6.5, face: false, hold: false, cue: ['mortar', 0.9],
        weight: (c) => (c.cover ? 5.5 : 1.6),
        marks(c, k) {
          const n = c.phase >= 2 ? 5 : 3, step = c.phase >= 2 ? 0.36 : 0.45;
          for (let i = 0; i < n; i++) k.circle({ x: c.pl.x + (c.pl.vx || 0) * 0.5 * i, z: c.pl.z + (c.pl.vz || 0) * 0.5 * i, r: 4.4, at: i * step, lob: true, boom: true, wreck: 350, chase: { lock: 0.55 + i * step, k: 0.5 } });
        },
      },
      reverse: {
        name: ['Backing up!', 'REVERSE CRUSH'], tip: ['Step wide to the side when it backs up — later on it spills popping parcels behind its tail too!', 'Reverses down a wide lane and scatters charges behind its tail. Step wide to flank a track.'],
        tier: 'major', share: 0.24, wind: 1.8, recover: 1.6, cd: 7.5, face: false, cue: ['beep', 0.5],
        when: (c) => (c.behind && c.dist < 17 && !(c.b.trackT > 0)) || (c.phase >= 1 && c.behind && c.dist < 15), weight: 5.5,
        marks(c, k) {
          const h = (c.b.heading ?? c.b.aim ?? 0) + PI, sx = Math.sin(h), sz = Math.cos(h);
          if (!(c.b.trackT > 0)) k.lane({ x: c.b.x, z: c.b.z, a: h, len: 20, wid: 8.6, push: 18, wreck: 900, shake: 0.5, sound: 'dash' });
          if (c.phase >= 1) for (let i = 0; i < 5; i++) { const d = 7.4 + i * 2.8, s = i ? (i % 2 ? 3.4 : -3.4) : 0; k.circle({ x: c.b.x + sx * d + sz * s, z: c.b.z + sz * d - sx * s, r: 3.4, at: 0.15 + i * 0.16, lob: true, boom: true, wreck: 350 }); }
        },
        moves: [{ at: 'land', T: 0.68, to: (c, U, k) => (c.b.trackT > 0 ? { x: c.b.x, z: c.b.z } : k.along((c.b.heading ?? 0) + PI, 13, 2.8)) }],
      },
      sweep: {
        name: ['Round of drinks!', 'TURRET SWEEP'], tip: ['It turns in five wide slices: cross behind the last slice, or tuck behind a tall wall.', 'The twin turret sweeps five wide sectors. Cross behind the sweep or break line of sight.'],
        tier: 'major', share: 0.24, wind: 1.8, recover: 1.6, cd: 9.5, face: false, cue: ['charge', 1.3],
        when: (c) => c.dist < 28, weight: (c) => (c.b.trackT > 0 ? 4.5 : 1.8),
        marks(c, k) {
          const dir = c.K.cur && c.K.cur.held ? -1 : 1, step = c.phase >= 2 ? 0.44 : 0.54;
          for (let i = 0; i < 5; i++) k.cone({ x: c.b.x, z: c.b.z, a: c.ang + dir * (i - 2) * 0.62, r: 28, half: 0.34, at: i * step, los: true, wreck: 450, shake: 0.25, sound: 'cannon' });
        },
        held: { mul: 1.2, chance: 0.4, mix: 1, phase: 1 },
        feint: { into: 'barrage', at: 0.5, chance: 0.35, mix: 2, phase: 1 },
        then: { id: 'reverse', gap: 0.25, mix: 1, phase: 1, when: (c) => c.behind && c.dist < 15 },
      },
      grind: {
        name: ['Lazy Susan!!', 'PIVOT GRIND'], tip: ['It spins its whole giant tray round on the spot! Step right out past the rim before it whips round.', 'Locks one track and whips its entire 13 m chassis 360 degrees. Clear the circle before it spins.'],
        tier: 'major', share: 0.27, wind: 1.9, recover: 1.65, cd: 9, face: false, cue: ['charge', 0.55],
        when: (c) => c.phase >= 2 && (c.behind || c.dist < 13.5) && !(c.b.trackT > 0), weight: (c) => (c.behind ? 6.5 : 3.5),
        marks(c, k) {
          k.circle({ x: c.b.x, z: c.b.z, r: 11.8, follow: true, push: 24, wreck: 1400, shake: 0.7, sound: 'clank' });
          const a0 = c.b.heading ?? c.ang;
          for (let i = 0; i < 4; i++) { const a = a0 + i * (PI / 2) + 0.4; k.circle({ x: c.b.x + Math.sin(a) * 14.8, z: c.b.z + Math.cos(a) * 14.8, r: 3.5, at: 0.38, lob: true, boom: true, zone: { type: 'slow', t: 6 }, zr: 3.4 }); }
        },
        land(c) {
          c.b._spinDur = 0.72; c.b._spinT = 0.72; c.b._spinFrom = c.b.heading ?? 0;
          c.b._spinDir = c.K.cur && c.K.cur.held ? -1 : 1;
        },
        held: { mul: 1.25, chance: 0.35, mix: 1, phase: 2 },
      },
      // Berserk crowd-control salvo: five slow-arcing heavy shells that shove on impact and blanket the street in snaring + pulling fields.
      mire: {
        name: ['Sticky glaze salvo!', 'STASIS MORTAR SALVO'], tip: ['High, slow bowls of sticky treacle! Walk clear before they splash — the puddles tug and glue your boots to the cobbles!', 'Slow high-arc mortar salvo. Clear the impact zones: each shell shoves and leaves a wide snaring stasis field.'],
        tier: 'major', share: 0.21, wind: 2.25, recover: 1.4, cd: 10, face: false, hold: false, cue: ['mortar', 0.58],
        when: (c) => c.phase >= 2, weight: (c) => (c.far || c.cover ? 4.8 : 3.4),
        marks(c, k) {
          const lx = c.pl.x + (c.pl.vx || 0) * 0.75, lz = c.pl.z + (c.pl.vz || 0) * 0.75, a0 = c.ang + 0.35;
          for (let i = 0; i < 5; i++) {
            const a = a0 + (i - 1) * (PI / 2), rad = i === 0 ? 0 : 7.4;
            const tx = lx + (i === 0 ? 0 : Math.cos(a) * rad), tz = lz + (i === 0 ? 0 : Math.sin(a) * rad);
            k.circle({
              x: tx, z: tz, r: i === 0 ? 5.2 : 4.5, at: i * 0.28, lob: true, push: 13, wreck: 400,
              zone: { type: 'snare', t: 8.5 }, zr: i === 0 ? 5.0 : 4.3, shake: 0.3, sound: i === 0 ? 'plasma' : undefined,
              chase: i === 0 ? { lock: 0.75, k: 0.4 } : undefined,
              onLand(c2, o2, k2) {
                if (i === 0) k2.zone({ x: o2.x, z: o2.z, r: 5.4, t: 3.2, type: 'pull', both: true });
                if (c2.g.fx && c2.g.fx.ring) c2.g.fx.ring(o2.x, o2.z, o2.r, 0.6, 0.55, c2.g.horror ? 0xe050ff : 0xffb84a, 2.2, 0.12, false);
              },
            });
          }
        },
        tick(c, k, dt) {
          const U = c.K.cur, fx = c.g && c.g.fx; if (!U || !fx || !fx.glow) return;
          if ((U._arcT = (U._arcT || 0) - dt) > 0) return;
          U._arcT = 0.055;
          const col = c.g.horror ? 0x9ae8ff : 0xffb84a, by = c.b.gy || 0;
          for (let i = 0; i < U.strikes.length; i++) {
            const o = U.strikes[i]; if (o.dead || !(o.t > 0 && o.T > 0.2)) continue;
            const u = 1 - o.t / o.T;
            fx.glow.spawn(c.b.x + (o.x - c.b.x) * u, by + 4.8 * (1 - u) + Math.sin(u * PI) * 11.5, c.b.z + (o.z - c.b.z) * u, 0, -1.2, 0, 0.34, 0.28, 0.06, 0xffffff, col, 0, 0, 0, 2.4);
          }
        },
        then: { id: 'ram', gap: 0.35, mix: 1, phase: 2, when: (c) => c.dist < 32 && !(c.b.trackT > 0) && c.rand(0, 1) < 0.65 },
      },
      // The ultimate. The whole street except the ground tight against its 2x hull.
      salvo: {
        name: ['Last orders!!', 'SIEGE SALVO'], tip: ['Hustle right in against its giant side wheels inside the safe blue ring, or pour servings in to stop the whistle!', 'Stand tight against its flank inside the 11.6 m blue ring, or deal burst damage to break the channel.'],
        tier: 'ultimate', share: 0.52, wind: 3.3, recover: 2.8, cd: 36, face: false, cue: ['warn3', 0.75], channel: { break: 0.012 },
        when: (c) => c.phase >= 3, weight: 1.5,
        marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 44, holes: [{ x: c.b.x, z: c.b.z, r: 11.6 }], lob: true, push: 14, wreck: 900, shake: 0.9, sound: 'explode' }); },
      },
    },
  },

  // Mission 8 (boss-fights). A door that walks: slow, plated in front, everything it does comes out of the front of it or
  // falls from its pot. The skill it checks: work round a slow front to the vents at its back, and break a channel.
  warden: {
    hull: 33000, first: 2.4, pin: ['cd', 'cd2', 'cd3', 'burstT'], gapK: 0.55, helpers: [['medic', 2]], // hull: a fight takes ~23k of fire (see "How a boss is written"); was 30k: 2.4-2.6 min; at 33k 2.5-3.0 min
    parts: [
      { id: 'plate', name: ['Pot lid', 'FRONT PLATE'], hp: 0.09, arc: [0, 0.75], armour: 0.45, weak: 1.25, say: ['The lid is off!', 'FRONT PLATE CRACKED // CORE EXPOSED'] },
      { id: 'flame', name: ['Hot ladle', 'FLAME ARM'], hp: 0.08, arc: [-1.3, 0.5], armour: 0.8, weak: 1.2, removes: ['boil'], say: ['It dropped the hot ladle!', 'FLAME ARM DESTROYED // BOIL OVER LOST'] },
      { id: 'pot', name: ['Dumpling pot', 'MORTAR POT'], hp: 0.085, arc: [PI, 0.8], armour: 0.9, weak: 1.7, removes: ['steps', 'ladle'], say: ['The dumpling pot is empty!', 'MORTAR POT DESTROYED // REAR VENTS EXPOSED'] },
    ],
    weak: [{ arc: [PI, 0.8], mul: 1.3, when: (K) => K.state === 'recover' || K.state === 'wind' }], // its vents stand open whenever it is busy with its front
    enrage: { at: 280 },
    phases: [
      { at: 1, name: ['Holding the door', 'PHASE ONE // HOLDING THE DOOR'], attacks: ['boil', 'lid', 'handles', 'ladle'] },
      { at: 0.66, name: ['Letting off steam!', 'PHASE TWO // VENTING'], attacks: ['boil', 'lid', 'handles', 'ladle', 'steps', 'door'], T: 2.6, open: 'door',
        // it vents round its own feet, and two stokers come in to keep it on the boil: while one stands it shrugs most of a hit off
        enter(c, k) { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; k.zone({ x: c.b.x + Math.cos(a) * 6.2, z: c.b.z + Math.sin(a) * 6.2, r: 2.3, t: 6, type: 'burn', dmg: 10 }); } k.spawn([['medic', 2]], { ward: true }); k.say(['Stokers! Keep it hot!', 'STOKERS INBOUND // DROP THEM TO BREAK ITS WARD']); } },
      { at: 0.33, name: ['Nine days on the door', 'PHASE THREE // NINE DAYS'], attacks: ['boil', 'lid', 'handles', 'ladle', 'steps', 'door', 'purge'], T: 2.8, spd: 1.35, open: 'purge',
        // it leaves its post and comes for you; the far floor is alight, so the fight closes in round it
        // ...and the stock pipes overhead stand ready (bossstage.js): bait it under one and shoot the pipe through: cold stock, a full stagger
        enter(c, k) {
          for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + 0.3; k.zone({ x: c.b.x + Math.cos(a) * 21, z: c.b.z + Math.sin(a) * 21, r: 3, t: 26, type: 'burn', dmg: 10 }); }
          if (c.g.stage && c.g.stage.pipes(c.b, () => { k.stagger(1.2); k.say(['Brr! All cold!', 'QUENCHED // STAGGERED']); }) > 0) k.banner(['Stock pipes overhead! Lead it underneath, then burst one over it!', 'COOLANT MAINS OVERHEAD // LURE IT UNDER ONE AND RUPTURE IT'], 2.8);
        } },
    ],
    attacks: {
      boil: {
        name: ['Boil over!', 'BOIL OVER'], tip: ['Do not stand in front of the pot: walk round to the back of it. Later on it boils over at the sides too, so only the back is safe.', 'Leave the cone sideways. From phase two the sides scald a beat later: go round to the rear vents.'],
        tier: 'major', share: 0.25, wind: 1.8, recover: 2.0, cd: 6, parts: ['flame'], cue: ['vent', 0.6],
        when: (c) => c.dist < 15 && !c.cover, weight: (c) => (c.close ? 3 : 2),
        // from phase two it boils over at the sides a beat later as well: the sidestep that answered phase one is closed, only its back is safe
        marks(c, k) { k.cone({ x: c.b.x, z: c.b.z, a: c.ang, r: 17, half: 0.78, follow: true, track: { turn: 1.0, lock: 0.45 }, wreck: 300, shake: 0.35, sound: 'flak' }); if (c.phase >= 1) for (const s of [1, -1]) k.cone({ x: c.b.x, z: c.b.z, a: c.ang + s * 1.5, r: 11, half: 0.6, at: 0.55, follow: true, wreck: 200, shake: 0.2, sound: 'flak' }); },
        held: { mul: 1.3, chance: 0.3, mix: 1, phase: 1 },
        then: { id: 'handles', gap: 0.35, mix: 1, phase: 1, when: (c) => c.close && c.rand(0, 1) < 0.5 }, // from phase two the claws follow the flame for whoever stepped round it
        feint: { into: 'door', at: 0.5, chance: 0.35, mix: 2 }, // Spicy: the flame is a bluff and the door slams instead
      },
      lid: {
        name: ['Lid toss!', 'SIEGE CANNON'], tip: ['Step off the long placemat, or put something solid in the way.', 'Sidestep the lane or stand behind cover: the shell stops at the first solid thing.'],
        tier: 'major', share: 0.24, wind: 2.1, recover: 1.6, cd: 8, cue: ['charge', 0.6], // (0.3 made the lid the swing: three lids in a run took a typical player from 60% to 90% lost)
        when: (c) => c.dist > 10 && !c.cover, weight: (c) => (c.far ? 4 : 1.5),
        marks(c, k) { k.lane({ x: c.b.x, z: c.b.z, a: c.ang, len: 44, wid: 6.0, follow: true, track: { turn: 1.3, lock: 0.45 }, los: true, push: 14, wreck: 1200, shake: 0.5, sound: 'cannon' }); },
        then: { id: 'steps', gap: 0.4, mix: 1, phase: 1, when: (c) => c.rand(0, 1) < 0.5 },
        feint: { into: 'boil', at: 0.45, chance: 0.3, mix: 2, phase: 2 },
      },
      handles: {
        name: ['Mind the handles!', 'CLAW SWEEP'], tip: ['One side, then the other: step across behind the first swing, or dash through to its back.', 'Left claw, then right. Cross behind the first swing or dash through to the rear.'],
        tier: 'major', share: 0.2, wind: 1.5, recover: 1.9, cd: 5, cue: ['beep', 0.6],
        when: (c) => c.close && !c.behind, weight: 4,
        marks(c, k) { const s = c.K.cur && c.K.cur.held ? -1 : 1; for (let i = 0; i < 2; i++) k.cone({ x: c.b.x, z: c.b.z, a: c.ang + (i ? -1 : 1) * s * 0.85, r: 10.5, half: 0.86, at: i * 0.95, push: 12, wreck: 400, shake: 0.3, sound: 'clank' }); },
        held: { mul: 1.25, chance: 0.4, mix: 1, phase: 1 }, // the held one swings right first
      },
      door: {
        name: ['Hold the door!', 'DOOR SLAM'], tip: ['Tuck in tight against the pot, or get right out past the edge.', 'Stand tight against its hull inside the blue ring, or leave the circle.'],
        tier: 'major', share: 0.25, wind: 1.8, recover: 2.0, cd: 10, face: false, cue: ['charge', 0.5],
        when: (c) => c.dist < 13, weight: (c) => (c.behind ? 5 : c.still ? 3 : 1),
        marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 12.5, holes: [{ x: c.b.x, z: c.b.z, r: 4.6 }], push: 12, wreck: 500, shake: 0.6, sound: 'land' }); },
        then: { id: 'boil', gap: 0.4, mix: 1, phase: 2, when: (c) => c.rand(0, 1) < 0.5 }, // nine days on: whoever tucked in against it gets the flame next
      },
      steps: {
        name: ['Hot footsteps!', 'WALKING BARRAGE'], tip: ['They walk in a line toward you: step off the line, not back along it.', 'Three craters walk toward you. Move across the line. Destroy the mortar pot to end it.'],
        tier: 'major', share: 0.22, wind: 1.6, recover: 1.4, cd: 9, parts: ['pot'], face: false, hold: false, cue: ['mortar', 0.7],
        when: (c) => c.dist > 9, weight: (c) => (c.far ? 3 : 1.5),
        marks(c, k) { for (let i = 0; i < 3; i++) { const d = Math.min(c.dist + 5, 8 + i * Math.max(6, (c.dist - 4) / 2)); k.circle({ x: c.b.x + c.ux * d, z: c.b.z + c.uz * d, r: 5.2, at: i * 0.55, lob: true, boom: true, wreck: 900, shake: 0.35, chase: { lock: 0.55 + i * 0.55, k: 0.4 } }); } }, // the line drifts after you as it is laid, then stops: step across it late, not early
        feint: { into: 'lid', at: 0.5, chance: 0.35, mix: 2, phase: 1 },
      },
      ladle: {
        name: ['Seconds!', 'EMBER LOB'], tip: ['Hiding does not stop this one: walk out of the plates.', 'Lobbed over cover onto your position. Walk out of the circles.'],
        tier: 'minor', share: 0.12, wind: 1.3, recover: 1.0, cd: 7, parts: ['pot'], face: false, hold: false, cue: ['mortar', 1.1],
        when: (c) => c.cover || c.far, weight: (c) => (c.cover ? 6 : 0.8),
        marks(c, k) { for (let i = 0; i < 3; i++) { const a = c.rand(0, 6.283), r = i ? 3 + c.rand(0, 3) : 0; k.circle({ x: c.pl.x + Math.sin(a) * r, z: c.pl.z + Math.cos(a) * r, r: 3.2, at: i * 0.3, lob: true, boom: true, wreck: 300 }); } },
      },
      // The ultimate. The whole floor except three cold grates. Two answers: stand on a grate, or hurt it enough while it
      // builds pressure to break the channel (it overheats and goes down).
      purge: {
        name: ['Pressure cooker!!', 'MELTDOWN PURGE'], tip: ['Run to one of the three blue rings, or hit it hard enough to stop it before it blows.', 'Reach a cold grate (blue ring) or break the channel with damage before the purge.'],
        tier: 'ultimate', share: 0.5, wind: 3.4, recover: 3.0, cd: 40, face: false, cue: ['vent', 0.4], channel: { break: 0.035 },
        when: (c) => c.phase >= 2, weight: 1.2,
        marks(c, k) { const holes = []; for (let i = 0; i < 3; i++) { const p = k.along(c.ang + 0.5 + i * 2.094, 11.5); holes.push({ x: p.x, z: p.z, r: 3.6 }); } k.circle({ x: c.b.x, z: c.b.z, r: 34, holes, push: 8, wreck: 600, zone: { type: 'burn', t: 3, dmg: 8 }, zr: 6, shake: 0.8, sound: 'explode' }); },
      },
    },
  },
};
