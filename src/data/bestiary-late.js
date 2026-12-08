// @ts-check
// Bestiary Late Visitors: 15 late-campaign regulars, crowd kinds, and Chorus specialists (Courses 5–9).
// Checked by tests/naming-audit.mjs.

/** @type {import('./bestiary-data.js').BestiaryEntry[]} */
export const BESTIARY_LATE_VISITORS = [
  {
    id: 'holo', cat: 'visitors', first: 'm5', courses: ['m5'], unlockCourses: ['m5'],
    role: ['Hard-Candy Lookalike · Pack Encircler', 'Hard-Light Projection · Encirclement Pack'],
    behavior: [
      'Shimmers in bright cyan spun-sugar around Sundae Peak, beaming down in tight packs and full twelve-spot rings to box you in.',
      'Reinforced hard-light clone projected in packs and 360-degree encirclement rings to box in movement and lay down heavy crossfire.',
    ],
    abilities: [{
      name: ['Show Lunge', 'MIRAGE RUSH'], mark: ['Cyan stripe', 'Holo rush lane'],
      desc: ['Closes in fast with lively sprinkles and marked cyan lunges, taking a real helping to shatter once set.', 'Closes angles rapidly with dual-auto crossfire and marked rush lanes, holding solid hard-light integrity until focused down.'],
    }],
    counter: [
      'Pour a steady serving into one lookalike to open a doorway out of a ring, and tear the Giraffe’s parasol to weaken new ones.',
      'Focus down one or two projections to breach an encirclement ring early; breaking the Broadcaster’s array destabilizes new waves.',
    ],
  },
  {
    id: 'hopper', cat: 'visitors', first: 'm5', courses: ['m4', 'm5', 'm9'], unlockCourses: ['m5'],
    role: ['Bouncing Crowd · Splash-Soft', 'Leaper Pack · Synchronized Drop'],
    behavior: [
      'Bounces around the edges in springy handfuls, harder to swat mid-hop than sprinkles until they pick a landing spot.',
      'Bounds erratically in small packs, tougher than floaters, waiting to coordinate a group pounce.',
    ],
    abilities: [{
      name: ['Jellybean Drop', 'PACK STOMP'], mark: ['Shared circle', 'Marked circle (0.9 s)'],
      desc: ['Six jellybeans spring high together and plop down onto one marked circle at the same instant.', 'Six leapers bound skyward and slam down together onto a single marked circle.'],
    }],
    counter: [
      'Step out of the circle and greet the whole bunch with one splashy serving the moment they touch down.',
      'Step outside the circle and drop an area blast right on the landing spot as they touch down.',
    ],
  },
  {
    id: 'a_decoy', cat: 'visitors', first: 'm5', courses: ['m5', 'm6', 'm9'], unlockCourses: ['m5', 'm6'],
    role: ['Pretend Painter · Mind Games', 'Electronic Spoofer · False Marks'],
    behavior: [
      'Flits around the edge of the room without serving a dish — instead painting extra circles on the floor to make you jump at shadows.',
      'Orbits at standoff range dealing zero direct harm, projecting counterfeit telegraph marks around you to bait wasted dashes.',
    ],
    abilities: [{
      name: ['Pretend Plates', 'SPOOF TELEGRAPHS'], mark: ['Hollow flickering rings', 'Hollow flickering marks'],
      desc: ['Draws faint, hollow, flickering circles beside real ones; nothing ever lands on a hollow ring.', 'Projects hollow, flickering ground marks that never land; real threats always draw solid-bordered fills.'],
    }],
    counter: [
      'Trust your eyes — hollow flickering rings are harmless — and shoo the Trickster away to clear the floor.',
      'Ignore hollow flickering marks to save your dash, then pick off the fragile drone to clear the clutter.',
    ],
  },
  {
    id: 'mortar', cat: 'visitors', first: 'm6', courses: ['m6', 'm7', 'm8', 'm9'], unlockCourses: ['m6'],
    role: ['Planted Ladle · Far Reach', 'Deployed Artillery · Siege Role'],
    behavior: [
      'Unfolds a wooden trestle stand far behind the bustle and ladles onto a dashed ring rhythmically; packs up if you come close.',
      'Plants stabilizers at long range and shells a dashed target zone on a beat; forced to pack up and relocate if you close in.',
    ],
    abilities: [{
      name: ['Table Service', 'BRACKETING SALVO'], mark: ['Dashed ring + circles', 'Dashed zone + impact circles'],
      desc: ['Marks a broad dashed area and drops hot ladles around your step — or right on your head if a Bell Ringer sees you.', 'Shells escape lanes around the dashed zone (or leads dead-center when a Spotter paints you).'],
    }],
    counter: [
      'Step out of the dashed ring or under a roof, then trot up close so it has to fold its stand.',
      'Leave the dashed zone or use overhead roofs, then rush inside close range to force a slow pack-up.',
    ],
  },
  {
    id: 'heavy', cat: 'visitors', first: 'm6', courses: ['m3', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m6', 'm7'],
    role: ['Slow Casserole · Thick Crust', 'Heavy Siege · Plated Front'],
    behavior: [
      'Rumbles slowly on wide treads with a thick front crust, raking long lanes or tossing big marked circles; braces firmer when low.',
      'Lumbers forward on heavy treads with thick front plating and a 30% guard bar; suppresses corridors and turtles at 35% integrity.',
    ],
    abilities: [{
      name: ['Second Helping', 'HEAVY BARRAGE / SUPPRESS'], mark: ['Large circles / long stripe', 'Large blast circles / lane'],
      desc: ['Either rakes a steady marked path you cannot stand in for long, or drops wide casserole circles across your spot.', 'Alternates sustained suppression lanes with wide high-impact barrage circles that shatter cover.'],
    }],
    counter: [
      'Pop its drifting custard pot mid-air to splash its friends, or slap its bright glinting serving right back into its crust!',
      'Detonate its slow volatile core mid-air to stagger nearby escorts, or parry its glint shell back to crack its guard.',
    ],
  },
  {
    id: 'a_spot', cat: 'visitors', first: 'm6', courses: ['m6', 'm9'], unlockCourses: ['m6'],
    role: ['Bell Pointer · Ladle Guide', 'Target Painter · Artillery Spotter'],
    behavior: [
      'Floats high behind queues holding a bright line onto your hat; while it sees you, every Ladle on the course serves faster and closer.',
      'Hovers at standoff painting a sightline onto you; while painted, all deployed Mortars and Lobbers shell faster and dead-on.',
    ],
    abilities: [{
      name: ['Dinner Bell', 'PAINT & ORBITAL CALL'], mark: ['Overhead ring + line', 'Paint ring + overhead call'],
      desc: ['Rings a bell above your spot for a delayed drop from overhead; shooing the Bell Ringer cancels the drop right away.', 'Paints you for allied siege and calls a delayed top-down blast; downing the drone cancels the call.'],
    }],
    counter: [
      'Shoo the Bell Ringer first thing, or duck behind a tall stall to snap its sightline.',
      'Eliminate immediately on sight, or break line of sight behind tall cover to clear the paint.',
    ],
  },
  {
    id: 'a_hazard', cat: 'visitors', first: 'm6', courses: ['m6'], unlockCourses: ['m6'],
    role: ['Stall Tipper · Hot Spills', 'Cover Breaker · Ground Denial'],
    behavior: [
      'Wheels up looking for whatever crate or pillar you are hiding behind, tipping it over and leaving a sizzling spill behind.',
      'Targets cover pieces near your position, demolishing shelter and leaving lingering hazard patches across the floor.',
    ],
    abilities: [{
      name: ['Market Spill', 'DEMOLITION PATCH'], mark: ['Circle -> orange ring', 'Wreck circle -> hazard zone'],
      desc: ['Drops a marked circle near cover that flattens stalls and leaves a warm orange patch that stings your shoes.', 'Hits a marked circle that wrecks nearby obstacles and leaves a lingering burning zone.'],
    }],
    counter: [
      'Keep moving past breakable stalls, pop its drifting fondue pot in mid-air, and mind sticky spills near warm breath!',
      'Move clear of destructible cover, intercept its volatile core mid-air, and watch for allied flames igniting snare zones.',
    ],
  },
  {
    id: 'flamer', cat: 'visitors', first: 'm7', courses: ['m7', 'm8', 'm9'], unlockCourses: ['m7'],
    role: ['Close Warmer · Crusty Apron', 'Close Purifier · Plated Cone'],
    behavior: [
      'Stalks forward with a crusty front apron, guarding Tea Ladies and Ladles against anyone trying to rush the back row.',
      'Advances with plated front and 25% guard bar, screening support and artillery units from close-range rushes.',
    ],
    abilities: [{
      name: ['Chili Fan', 'FLAME SWEEP'], mark: ['Broad short wedge', 'Short wide cone'],
      desc: ['Breathes a wide warm fan up to eleven paces ahead, leaving lingering warmth on the tiles.', 'Sweeps a wide 11 m thermal cone that scorches close targets and denies tight corridors.'],
    }],
    counter: [
      'Outreach it easily from beyond twelve paces — it cannot touch you from across the patio.',
      'Harmless beyond 12 m; kite backward with mid- or long-range weapons or crack its guard from afar.',
    ],
  },
  {
    id: 'a_stalk', cat: 'visitors', first: 'm7', courses: ['m7'], unlockCourses: ['m7'],
    role: ['Shy Prowler · Faint Shimmer', 'Cloaked Ambush · Wraith'],
    behavior: [
      'Glides around the bazaar nearly unseen save for a faint ripple in the air, slipping behind your back before showing itself.',
      'Approaches under active cloak — visible only as a faint refraction shimmer — circling toward your rear arc.',
    ],
    abilities: [{
      name: ['Surprise Slice', 'UNCLOAK AMBUSH'], mark: ['Quick rear wedge', 'Sudden rear slash'],
      desc: ['Pops into view right behind your shoulders for a brisk marked swing, then tries to slip back into hiding.', 'Drops cloak behind you for a fast marked ambush slash before attempting to fade again.'],
    }],
    counter: [
      'Watch for the ripple in the air — any tap at all knocks its shyness off and keeps it visible for several seconds.',
      'Sweep suspicious shimmers: any hit reveals it completely for several seconds and exposes its light chassis.',
    ],
  },
  {
    id: 'a_lull', cat: 'visitors', first: 'm7', courses: ['m7', 'm8'], unlockCourses: ['m7'],
    role: ['Sleepy Chime · Slow Ring', 'Chorus Emitter · Slow Field'],
    behavior: [
      'Creeps slowly into busy crossings and hums a drowsy tune that makes your boots feel heavy inside its ring.',
      'Drifts into contested lanes projecting a wide suppression field that slows movement speed inside its radius.',
    ],
    abilities: [{
      name: ['Drowsy Tune', 'LULLABY FIELD'], mark: ['Lilac humming ring', 'Slow aura ring'],
      desc: ['Spreads a calm ring round itself that slows your walk; giving the music box a solid tap hushes the tune.', 'Maintains a continuous slow field around itself; hitting the emitter silences the field briefly.'],
    }],
    counter: [
      'Tap it from outside its ring to hush the tune, or hop straight out before big placemats land.',
      'Hit it from outside its 8 m aura to silence the slow field before dodging heavy telegraphs.',
    ],
  },
  {
    id: 'a_jam', cat: 'visitors', first: 'm7', courses: ['m7', 'm9'], unlockCourses: ['m7'],
    role: ['Map Steamer · Hiding Helper', 'Electronic Warfare · Map Jammer'],
    behavior: [
      'Puffs warm steam across a corner of your little map while hiding quietly somewhere inside that very cloud.',
      'Hovers inside cover while blanking out a patch of your minimap centered roughly around its own position.',
    ],
    abilities: [{
      name: ['Steamed Map', 'SECTOR JAM'], mark: ['Clouded map patch', 'Static minimap patch'],
      desc: ['Hides pins and visitors inside one patch of the little map until the kettle is sent home.', 'Obscures contacts and markers across a minimap sector until the drone is downed.'],
    }],
    counter: [
      'Walk into the steamed-up patch of the map, listen for the hum, and settle it with one quick serving.',
      'Head into the jammed minimap zone to locate the fragile emitter and clear it in one burst.',
    ],
  },
  {
    id: 'carrier', cat: 'visitors', first: 'm8', courses: ['m8'], unlockCourses: ['m8'],
    role: ['Sprinkle Handler · Big Apron', 'Swarm Carrier · Brood Handler'],
    behavior: [
      'Glides behind queues letting out batches of Sprinkles that obey the queue’s job — screening fronts, pestering backs, or crowding stalls.',
      'Hovers behind squads releasing batches of up to nine Swarmers assigned to screen, flank-harass, or mob cover.',
    ],
    abilities: [{
      name: ['Open Basket', 'SWARM LAUNCH'], mark: ['Basket chime + cloud', 'Bay chime + swarm batch'],
      desc: ['Lets out fresh sprinkles three at a time whenever its flock thins; sending Mother Hen home scatters her brood.', 'Launches three swarmers per cycle up to cap; downing the Carrier causes its entire brood to scatter and quit.'],
    }],
    counter: [
      'Hop or cool off to brush away Mother Hen’s stuck toothpick pins, then send her home so her brood scatters.',
      'Dash or vent heat to shed stuck flechettes, then focus the Carrier directly to rout its active brood.',
    ],
  },
  {
    id: 'a_conduct', cat: 'visitors', first: 'm8', courses: ['m8', 'm9'], unlockCourses: ['m8'],
    role: ['Timekeeper · Long-Table Helper', 'Chorus Conductor · Tempo Buffer'],
    behavior: [
      'Floats behind Stockpot halls waving a bright baton; every sleeper near it steps livelier and serves on a tighter beat.',
      'Hovers behind Chorus formations linking a tempo aura that accelerates nearby allies’ movement and action cadence.',
    ],
    abilities: [{
      name: ['Upbeat Baton', 'CHORAL CADENCE'], mark: ['Golden beat ring', 'Tempo link pulse'],
      desc: ['Quickens nearby regulars on each beat — if you send the Bandleader home, everyone keeping its time stumbles!', 'Pulses action haste to nearby units; eliminating the Conductor triggers an immediate stagger across all linked allies.'],
    }],
    counter: [
      'Sending or stunning the Bandleader right on its downbeat makes everyone winding up a chorus serving drop their turn!',
      'Stunning or dropping the Conductor during its downbeat causes all linked gunners to flinch and drop their chord volley.',
    ],
  },
  {
    id: 'blinker', cat: 'visitors', first: 'm9', courses: ['m9'], unlockCourses: ['m9'],
    role: ['Table Hopper · Blinking Quick', 'Phase Skirmisher · Teleporter'],
    behavior: [
      'Darts sideways and vanishes in a fizz of sugar, reappearing right beside your elbow during busy dinner rushes.',
      'Strafes erratically and blinks across the street, bypassing front lines to appear directly beside you.',
    ],
    abilities: [{
      name: ['Pop-In Ring', 'PHASE ARRIVAL BLAST'], mark: ['Arrival ring', 'Exit ring'],
      desc: ['Marks its landing spot and pops out of thin air into a marked ring around itself before pausing.', 'Teleports onto an exit mark and triggers a close ring blast on arrival, followed by a brief recovery.'],
    }],
    counter: [
      'Hop out as soon as the arrival ring appears beside you, then turn and settle its light shell.',
      'Dash clear of the exit ring on arrival and punish its fragile chassis before its blink recharges.',
    ],
  },
  {
    id: 'a_relink', cat: 'visitors', first: 'm9', courses: ['m9'], unlockCourses: ['m9'],
    role: ['Waker-Upper · Long-Table Helper', 'Chorus Relink · Reviver'],
    behavior: [
      'Drifts behind the rush watching for dizzy regulars or fallen little gadgets, humming a chord to set them back on their feet.',
      'Trails behind assault waves clearing staggers on allies and channeling revives on downed small machines.',
    ],
    abilities: [{
      name: ['Second Setting', 'CLEAR & RESTORE'], mark: ['Cyan hum ring', 'Channel beam'],
      desc: ['Steadies wobbly friends and hums to set small gadgets back out; one firm tap while it hums breaks the chord.', 'Clears stun states and channels to restore downed drones, turrets, and mines; a solid hit interrupts the channel.'],
    }],
    counter: [
      'Give it a firm nudge whenever you hear it hum, or send it home before clearing the rest of the table.',
      'Interrupt its channel with a heavy hit or remove it early so cleared emplacements stay down.',
    ],
  },
];
