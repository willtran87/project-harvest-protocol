// @ts-check
// Mini-bosses and mid-bosses as data, in the same shape as a boss (src/data/bosses.js: read "How a boss is written" there;
// the machinery is src/game/bosskit.js, attached by src/game/miniboss.js when one wakes). No imports, like bosses.js.
//
// A mini-boss is one lesson: ONE signature attack that previews what the next boss will ask, one small second attack,
// a stagger meter, no ultimate. It keeps its own frame's guns and marked move as well (moves.js), and its hull (miniboss.js
// MINI), so `hull` is left out here. The lesson each one teaches, and the boss that then demands it:
//   m1 The Greeter      a long lunge with a long recovery: read the wind-up, then punish        -> every boss
//   m2 Mister Poppins   three wedges with gaps: stand in the gap                               -> Lancer Prime's pincer (m4)
//   m3 The Sommelier    a shot that cover stops: break line of sight                           -> the Giraffe's pour and broadcast (m5)
//   m4 Trolley Boss     a ram you bait into a wall                                             -> Lancer Prime's lunge (m4), the crawler (m9)
//   m5 The Cloche       a front that shrugs everything off until it swings: wait for the opening -> the Giraffe's head (m5)
//   m6 Egg Baron        a ring, then the middle: in, then out                                  -> Furnace Hull's door slam (m8)
//   m7 Auntie Chili     a burn, then it must vent: the opening after the big one               -> Furnace Hull (m8)
//   m8 Casserole King   plate in front, soft behind, slow to turn: flank it                    -> the siege crawler (m9)
//   m9 Grand Ladle      the whole yard except the ground beside it: run IN                     -> the crawler's salvo (m9), the Chorus (m10)
//   m10 Matron Hen      helpers that carry its ward: put them down first                       -> the Chorus's nodes (m10)
const PI = Math.PI;
// Its opening: after its signature attack (the first listed) it is open all round for the recovery, x OPEN on top of the
// kit's recover rate; the rest of the time the kit's plating holds. A mini's length comes from waiting for and using that
// window more than from its hull (miniboss.js MINI).
const OPEN = 2;
// Every mini also punishes a player who plants their feet: two lobbed plates on the spot (over cover too, so standing still
// behind a wall is not an answer either; moving is). A player on the move never sees it.
const PIN = {
  name: ['Stay right there!', 'PINNED'], tip: ['Standing still? Keep your feet moving and these never come.', 'Lobbed onto a stationary target. Keep moving.'],
  tier: 'major', share: 0.22, wind: 1.7, recover: 1.0, cd: 5, face: false, hold: false, cue: ['mortar', 0.8],
  when: (c) => c.still, weight: 6,
  marks(c, k) { for (let i = 0; i < 2; i++) k.circle({ x: c.pl.x, z: c.pl.z, r: 3.8, at: i * 1.15, lob: true, multi: true, boom: true, wreck: 300 }); }, // the same spot twice: still there for the second, still there for the first
};
const one = (name, attacks, extra = {}) => {
  const sig = Object.keys(attacks)[0];
  const open = { arc: [0, PI], mul: OPEN, when: (K) => K.state === 'recover' && K.last === sig };
  attacks = { ...attacks, pin: PIN };
  return { first: 2.4, gapK: 1.25, stagger: { need: 1.3 }, enrage: { at: 150 }, phases: [{ at: 1, name, attacks: Object.keys(attacks) }], attacks, ...extra, weak: [open, ...(extra.weak || [])] };
};

export const MINI_BOSSES = {
  m1: one(['Good morning!', 'DOORMAN'], {
    bow: {
      name: ['After you!', 'DOORMAN\'S LUNGE'], tip: ['Step off the long placemat, then let it have it while it gets its breath back.', 'Sidestep the lane, then punish the long recovery.'],
      tier: 'major', share: 0.25, wind: 1.7, recover: 2.4, cd: 5, parry: true, cue: ['charge', 1.2],
      when: (c) => c.dist > 5 && c.dist < 24 && !c.cover, weight: (c) => (c.still ? 6 : 3),
      marks(c, k) { k.lane({ x: c.b.x, z: c.b.z, a: c.ang, len: 20, wid: 4.2, follow: true, track: { turn: 1.4, lock: 0.5 }, push: 14, wreck: 400, shake: 0.35, sound: 'dash' }); },
      moves: [{ at: 'land', T: 0.3, to: (c, U, k) => k.along(U.strikes[0].a, 15) }],
    },
    tip: {
      name: ['Mind the hat!', 'HAT TIP'], tip: ['Too close: step back out of the wedge.', 'Too close. Leave the cone.'],
      tier: 'minor', share: 0.12, wind: 1.1, recover: 1.0, cd: 4, cue: ['beep', 0.9],
      when: (c) => c.close, weight: (c) => (c.still ? 5 : 3),
      marks(c, k) { k.cone({ x: c.b.x, z: c.b.z, a: c.ang, r: 8, half: 0.9, follow: true, push: 14, shake: 0.2, sound: 'flak' }); },
    },
  }),
  m2: one(['Pop!', 'GATECRASHER'], {
    gatecrash: {
      name: ['Party poppers!', 'BREACH FAN'], tip: ['Stand in one of the clear slices between the wedges.', 'Stand in a gap between the wedges. Held: the gaps go next, so step into a spent wedge.'],
      tier: 'major', share: 0.2, wind: 1.5, recover: 1.8, cd: 6, cue: ['charge', 1.0],
      when: (c) => c.dist < 22 && !c.cover, weight: 3,
      marks(c, k) { for (const o of [-0.76, 0, 0.76]) k.cone({ x: c.b.x, z: c.b.z, a: c.ang + o, r: 22, half: 0.2, push: 8, wreck: 300, shake: 0.3, sound: 'flak' }); if (c.K.cur && c.K.cur.held) for (const o of [-0.33, 0.33]) k.cone({ x: c.b.x, z: c.b.z, a: c.ang + o, r: 22, half: 0.13, at: 0.8, push: 8, sound: 'flak' }); },
      held: { mul: 1.15, chance: 0.4, mix: 1 },
    },
    pop: {
      name: ['Bang!', 'POINT BLANK'], tip: ['Do not hug it: back out of the ring.', 'Too close. Leave the circle.'],
      tier: 'minor', share: 0.12, wind: 1.2, recover: 1.2, cd: 6, face: false, cue: ['beep', 0.7],
      when: (c) => c.close, weight: 3,
      marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 7.5, follow: true, push: 16, shake: 0.3, sound: 'explode' }); },
    },
  }),
  m3: one(['A fine vintage', 'OVERWATCH'], {
    vintage: {
      name: ['Corked!', 'LONG LANCE'], tip: ['Get something solid between you and it before the line goes white.', 'Break line of sight: cover stops the shot.'],
      tier: 'major', share: 0.25, wind: 1.9, recover: 2.0, cd: 6, cue: ['charge', 1.5],
      when: (c) => (c.dist > 8 || c.still) && !c.cover, weight: (c) => (c.still ? 6 : 3), // a still target is lined up at any range
      marks(c, k) { k.lane({ x: c.b.x, z: c.b.z, a: c.ang, len: 48, wid: 2.4, follow: true, track: { turn: 2.6, lock: 0.35 }, los: true, push: 6, shake: 0.3, sound: 'rail' }); },
    },
    decant: {
      name: ['Do give me room', 'DISENGAGE'], tip: ['It hops away when you crowd it: step out of the wedge and follow.', 'It breaks away when crowded. Leave the cone and close again.'],
      tier: 'minor', share: 0.1, wind: 1.1, recover: 0.8, cd: 7, cue: ['beep', 1.2],
      when: (c) => c.close, weight: 4,
      marks(c, k) { k.cone({ x: c.b.x, z: c.b.z, a: c.ang, r: 8, half: 0.8, push: 14, shake: 0.2, sound: 'flak' }); },
      moves: [{ at: 'land', T: 0.45, h: 2.2, to: (c, U, k) => k.along(c.ang + PI, 13) }],
    },
  }),
  m4: one(['Mind your backs!', 'ROAD CAPTAIN'], {
    trolley: {
      name: ['Trolley coming!', 'RAM'], tip: ['Step off the stripe. Stand in front of a wall first and it knocks itself silly.', 'Sidestep the lane. Bait it into a wall: it stuns itself.'],
      tier: 'major', share: 0.24, wind: 1.7, recover: 1.5, cd: 5, parry: true, cue: ['charge', 0.8],
      when: (c) => c.dist > 6 && c.dist < 28 && !c.cover, weight: 3,
      marks(c, k) { k.lane({ x: c.b.x, z: c.b.z, a: c.ang, len: 26, wid: 4.6, follow: true, track: { turn: 1.2, lock: 0.6 }, push: 16, wreck: 300, shake: 0.4, sound: 'dash' }); },
      moves: [{ at: 'land', T: 0.5, to: (c, U, k) => { const p = k.along(U.strikes[0].a, 22); U.ramLen = Math.hypot(p.x - c.b.x, p.z - c.b.z); return p; } }],
      end(c, k) { const U = c.K.cur; if (U && U.ramLen < 16) { k.stagger(1.1); k.say(['Dizzy!', 'IMPACT // STUNNED']); c.g.fx.shake(0.5); } },
    },
    bell: {
      name: ['Ding ding!', 'BELL SLAM'], tip: ['Tuck in right against the trolley, or step out past the edge of the circle.', 'Stand tight against its hull inside the blue ring, or leave the circle.'],
      tier: 'minor', share: 0.12, wind: 1.5, recover: 1.2, cd: 9, face: false, cue: ['chime', 0.8],
      when: (c) => c.dist < 11, weight: 1.2,
      // (a circle with a pocket, not a travelling ring: rings sat at a quick player's lapse rate, 4 in 9; its lesson is the ram)
      marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 10.5, holes: [{ x: c.b.x, z: c.b.z, r: 3.6 }], follow: true, push: 8, shake: 0.3, sound: 'land' }); },
    },
  }),
  m5: one(['Under the cloche', 'GATEKEEPER'], {
    bash: {
      name: ['Lid up!', 'SHIELD BASH'], tip: ['Step out of the wedge. While the lid is up, the front of it is open.', 'Leave the cone. Its front is open while it recovers: that is the window.'],
      tier: 'major', share: 0.22, wind: 1.6, recover: 2.6, cd: 5, cue: ['charge', 0.7],
      when: (c) => c.dist < 13, weight: 3,
      marks(c, k) { k.cone({ x: c.b.x, z: c.b.z, a: c.ang, r: 12, half: 0.8, follow: true, track: { turn: 0.9, lock: 0.5 }, push: 18, wreck: 300, shake: 0.4, sound: 'clank' }); },
      moves: [{ at: 'land', T: 0.3, to: (c, U, k) => k.along(U.strikes[0].a, 5) }],
    },
    roll: {
      name: ['Rolling the lid!', 'PLATE TOSS'], tip: ['Step off the long placemat.', 'Sidestep the lane.'],
      tier: 'minor', share: 0.12, wind: 1.3, recover: 1.2, cd: 7, cue: ['beep', 0.6],
      when: (c) => c.dist > 11 && !c.cover, weight: 2,
      marks(c, k) { k.lane({ x: c.b.x, z: c.b.z, a: c.ang, len: 28, wid: 3, follow: true, track: { turn: 1.2, lock: 0.5 }, push: 8, sound: 'flak' }); },
    },
  }, {
    parts: [{ id: 'dome', name: ['The cloche', 'BULWARK DOME'], hp: 0.14, arc: [0, 1.25], armour: 0.15, weak: 1.2, say: ['The cloche is cracked!', 'DOME CRACKED // FRONT EXPOSED'] }],
    weak: [{ arc: [0, 1.25], mul: 5.5, when: (K) => K.state === 'recover' && K.last === 'bash' && K.parts[0].alive }, { arc: [PI, 1.0], mul: 1.4 }],
  }),
  m6: one(['Eggs for everyone', 'RAINMAKER'], {
    omelette: {
      name: ['Sunny side up!', 'RING DROP'], tip: ['Stay in the middle while the ring lands, then step out onto it.', 'In, then out: the ring lands first, then the centre.'],
      tier: 'major', share: 0.2, wind: 1.5, recover: 1.9, cd: 6, face: false, cue: ['mortar', 0.7],
      when: (c) => c.dist > 6, weight: 3,
      marks(c, k) { const x = c.pl.x, z = c.pl.z; for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; k.circle({ x: x + Math.cos(a) * 7.6, z: z + Math.sin(a) * 7.6, r: 3.3, lob: true, boom: true, wreck: 300 }); } k.circle({ x, z, r: 4.8, at: 1.1, lob: true, boom: true, wreck: 500, shake: 0.35 }); },
    },
    crack: {
      name: ['Shoo!', 'DROP SHORT'], tip: ['Back away from it.', 'Too close. Leave the circle.'],
      tier: 'minor', share: 0.12, wind: 1.2, recover: 1.2, cd: 6, face: false, cue: ['beep', 0.7],
      when: (c) => c.close, weight: 3,
      marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 7.5, follow: true, push: 16, boom: true, shake: 0.3 }); },
    },
  }),
  m7: one(['Extra hot', 'CINDER SAINT'], {
    scorch: {
      name: ['Extra hot!', 'PURGE CONE'], tip: ['Step round the side of the wedge. Afterwards it has to cool down: that is your moment.', 'Leave the cone sideways. It vents afterwards: hit it while it cools.'],
      tier: 'major', share: 0.22, wind: 1.6, recover: 3.0, cd: 6, cue: ['vent', 0.7],
      when: (c) => c.dist < 16 && !c.cover, weight: (c) => (c.still ? 6 : 3),
      marks(c, k) { k.cone({ x: c.b.x, z: c.b.z, a: c.ang, r: 15, half: 0.6, follow: true, track: { turn: 0.9, lock: 0.5 }, wreck: 300, shake: 0.3, sound: 'flak' }); },
      end(c, k) { k.say(['Phew! Too hot!', 'VENTING // OPEN']); if (c.g.fx.smoke) c.g.fx.smoke(c.b.x, 3.4, c.b.z, 6, 0.9); },
    },
    simmer: {
      name: ['Mind the stove!', 'HEAT RING'], tip: ['Tuck in against it or back right off.', 'Stand tight against it inside the blue ring, or leave the circle.'],
      tier: 'minor', share: 0.12, wind: 1.3, recover: 1.2, cd: 8, face: false, cue: ['beep', 0.6],
      when: (c) => c.dist < 10 && (c.behind || c.still), weight: (c) => (c.still ? 5 : 3),
      marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 10, holes: [{ x: c.b.x, z: c.b.z, r: 3.6 }], push: 8, shake: 0.3, sound: 'land' }); },
    },
  }),
  m8: one(['The main course', 'WALLBREAKER'], {
    serve: {
      name: ['Dinner is served!', 'SIEGE BURST'], tip: ['It turns slowly: walk round behind it rather than away from it.', 'It turns slowly. Leave the lane sideways and get to its rear.'],
      tier: 'major', share: 0.25, wind: 2.0, recover: 2.0, cd: 6, cue: ['charge', 0.6],
      when: (c) => c.dist > 5 && !c.cover, weight: 3,
      marks(c, k) { k.lane({ x: c.b.x, z: c.b.z, a: c.ang, len: 30, wid: 7, follow: true, track: { turn: 0.55, lock: 0.6 }, push: 12, wreck: 800, shake: 0.5, sound: 'cannon' }); },
    },
    lid: {
      name: ['Elbows off the table!', 'REAR SLAM'], tip: ['Tuck in against it or back right off.', 'Stand tight against its hull inside the blue ring, or leave the circle.'],
      tier: 'minor', share: 0.14, wind: 1.4, recover: 1.4, cd: 8, face: false, cue: ['beep', 0.5],
      when: (c) => c.behind && c.dist < 11, weight: 4,
      marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 11, holes: [{ x: c.b.x, z: c.b.z, r: 4 }], push: 10, shake: 0.4, sound: 'land' }); },
    },
  }, {
    parts: [{ id: 'crust', name: ['Thick crust', 'FRONT PLATE'], hp: 0.14, arc: [0, 1.0], armour: 0.3, weak: 1.1, say: ['The crust is cracked!', 'FRONT PLATE CRACKED'] }],
    weak: [{ arc: [PI, 0.9], mul: 1.7 }],
  }),
  m9: one(['Soup of the day', 'THUNDER CHOIR'], {
    thunder: {
      name: ['Soup for the whole yard!', 'YARD SALVO'], tip: ['Run TO it: the only dry ground is right beside the ladle.', 'Everything but the ground beside it. Run in to the blue ring, or break the channel.'],
      tier: 'major', share: 0.3, wind: 2.4, recover: 2.4, cd: 12, face: false, cue: ['mortar', 0.5], channel: { break: 0.07 },
      when: (c) => c.dist < 30, weight: 2,
      marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 27, holes: [{ x: c.b.x, z: c.b.z, r: 6.5 }], lob: true, wreck: 300, shake: 0.6, sound: 'explode' }); },
    },
    ladle: {
      name: ['Seconds!', 'MORTARS'], tip: ['Walk out of the plates as they fill.', 'Walk out of the circles.'],
      tier: 'minor', share: 0.12, wind: 1.3, recover: 1.0, cd: 5, face: false, hold: false, cue: ['mortar', 1.0],
      weight: 3,
      marks(c, k) { for (let i = 0; i < 3; i++) { const a = c.rand(0, 6.283), r = i ? 3 + c.rand(0, 3) : 0; k.circle({ x: c.pl.x + Math.sin(a) * r, z: c.pl.z + Math.cos(a) * r, r: 3.2, at: i * 0.3, lob: true, boom: true, wreck: 300 }); } },
    },
  }),
  m10: one(['Come along, chicks', 'CHOIR USHER'], {
    brood: {
      name: ['Come along, chicks!', 'BROOD CALL'], tip: ['Her chicks carry her ward: see to them first, or interrupt her while she calls.', 'Its drones carry its ward. Down them first, or break the call with damage.'],
      tier: 'minor', share: 0.1, wind: 2.0, recover: 1.2, cd: 20, face: false, cue: ['chime', 0.5], channel: { break: 0.05 },
      when: (c) => !(c.K.wards && c.K.wards.length) && !c.K.wardWatch, weight: 6,
      marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 5.5, follow: true, push: 12, sound: 'land' }); },
      end(c, k) { k.spawn([['drone', 2]], { ward: true }); },
    },
    // whoever stands and waits behind her chicks gets eggs on their head
    roost: {
      name: ['Sit still, dear!', 'EGG DROP'], tip: ['She lobs eggs where you stand: keep walking.', 'Lobbed onto your position, three in a row. Keep moving.'],
      tier: 'major', share: 0.22, wind: 1.7, recover: 1.6, cd: 6, face: false, hold: false, cue: ['mortar', 0.7],
      when: (c) => c.still || c.far || c.cover, weight: (c) => (c.still ? 6 : 2),
      marks(c, k) { for (let i = 0; i < 3; i++) { const a = c.rand(0, 6.283), r = i ? 2.5 + c.rand(0, 2.5) : 0; k.circle({ x: c.pl.x + Math.sin(a) * r, z: c.pl.z + Math.cos(a) * r, r: 4, at: i * 0.35, lob: true, boom: true, wreck: 300 }); } },
    },
    peck: {
      name: ['Shoo!', 'WING BEAT'], tip: ['Too close to her wings: back out of the circle.', 'Too close. Leave the circle before the wings come down.'],
      tier: 'major', share: 0.2, wind: 1.6, recover: 1.9, cd: 6, face: false, cue: ['charge', 0.9],
      when: (c) => c.dist < 10, weight: 3,
      // (a plain circle, not a travelling ring: her lesson is the chicks and their ward, not dash timing)
      marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 9.5, follow: true, push: 12, shake: 0.35, sound: 'land' }); },
    },
  }),
};

// The mid-boss tier: an elite that anchors a squad (tactics / formations, cmb-squads) fights in two phases with a stagger
// meter. One def serves every elite kind; its own frame's marked move and guns carry on between these.
export const MID_BOSS = {
  first: 3, gapK: 1.9, stagger: { need: 1.5 }, enrage: { at: 120 },
  phases: [
    { at: 1, name: ['Head of the table', 'SQUAD LEADER'], attacks: ['press', 'clear'] },
    { at: 0.5, name: ['Now it is cross!', 'SQUAD LEADER // SECOND WIND'], attacks: ['press', 'clear', 'rally'], T: 1.6, open: 'rally', spd: 1.15 },
  ],
  attacks: {
    press: {
      name: ['Coming through!', 'LEADER\'S PRESS'], tip: ['Step off the long placemat.', 'Sidestep the lane, then punish the recovery.'],
      tier: 'major', share: 0.2, wind: 1.5, recover: 1.8, cd: 8, parry: true, cue: ['charge', 1.1],
      when: (c) => c.dist > 6 && c.dist < 24 && !c.cover, weight: 2,
      marks(c, k) { k.lane({ x: c.b.x, z: c.b.z, a: c.ang, len: 22, wid: 4, follow: true, track: { turn: 1.3, lock: 0.5 }, push: 12, wreck: 300, shake: 0.3, sound: 'dash' }); },
    },
    clear: {
      name: ['Make room!', 'CLEARING BLAST'], tip: ['Back out of the ring.', 'Too close. Leave the circle.'],
      tier: 'minor', share: 0.12, wind: 1.2, recover: 1.3, cd: 7, face: false, cue: ['beep', 0.7],
      when: (c) => c.close, weight: 3,
      marks(c, k) { k.circle({ x: c.b.x, z: c.b.z, r: 8, follow: true, push: 16, shake: 0.3, sound: 'explode' }); },
    },
    // second phase: it calls the squad to it. Interrupt the call (it is a channel) and it is staggered instead.
    rally: {
      name: ['Everyone, to me!', 'RALLY'], tip: ['Hit it hard while it calls, or dash through the ripple.', 'Break the call with damage, or dash through the ring.'],
      tier: 'major', share: 0.2, wind: 1.9, recover: 1.6, cd: 16, face: false, cue: ['warn2', 0.9], channel: { break: 0.08 },
      when: (c) => c.phase >= 1, weight: 2,
      marks(c, k) { k.ring({ x: c.b.x, z: c.b.z, r0: 2.8, r1: 16, speed: 13, wid: 1.5, follow: true, push: 8, shake: 0.3, sound: 'land' }); },
    },
  },
};
