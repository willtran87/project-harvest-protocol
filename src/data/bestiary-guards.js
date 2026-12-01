// @ts-check
// Bestiary Guards: 10 named side-order guards / secondary wardens (Courses 1–10).
// Checked by tests/naming-audit.mjs.

/** @type {import('./bestiary-data.js').BestiaryEntry[]} */
export const BESTIARY_GUARDS = [
  {
    id: 'mb_m1', cat: 'guards', first: 'm1', courses: ['m1'], metKey: 'mb_m1',
    role: ['Side-Order Guard · Tall Top Hat', 'Secondary Warden · Raider Ward'],
    behavior: [
      'Waits politely at the Course 1 side order under a tall top hat, waking with an escort of Crumbs and Sprinkles and ringing for fresh helpers every twelve seconds.',
      'Guards the Wave 1 secondary objective; wakes with a Raider/Swarmer escort and calls reinforcements every 12 s until downed.',
    ],
    abilities: [
      {
        name: ['After You!', 'DOORMAN’S LUNGE'], mark: ['20 m tracking stripe', '20 m tracking lane (1.7 s)'],
        desc: ['Tracks your step down a long placemat, dashes fifteen paces, then stands catching its breath for over two seconds.', 'Tracks briefly, locks a 4.2 m wide lane, lunges 15 m, and stands wide open for a 2.4 s recovery window.'],
      },
      {
        name: ['Mind the Hat! / Stay Right There!', 'HAT TIP / PINNED'], mark: ['Close wedge / double circles', '8 m cone / twin lobbed circles'],
        desc: ['Tips a close wedge if crowded, or lobs two plates onto anyone standing still.', 'Sweeps an 8 m cone when crowded, or lobs two sequential blasts onto stationary operators.'],
      },
    ],
    counter: [
      'Step off the long placemat and pour everything in while it catches its breath — settling The Greeter stops its helper bell at once!',
      'Sidestep the lunge and unload into its 2x open recovery window; dropping it immediately staggers its called recruits.',
    ],
  },
  {
    id: 'mb_m2', cat: 'guards', first: 'm2', courses: ['m2'], metKey: 'mb_m2',
    role: ['Side-Order Guard · Twin Horns', 'Secondary Warden · Gatecrasher'],
    behavior: [
      'Stands watch on the Course 2 piers wearing twin pastry horns, teaching how to read clear slices between wide fans.',
      'Holds the Wave 2 dock secondary post, previewing multi-wedge gap reading and delayed mix-ups.',
    ],
    abilities: [
      {
        name: ['Party Poppers!', 'BREACH FAN'], mark: ['Three wedges + gaps', '3-cone fan (held: 2 follow-up cones)'],
        desc: ['Spreads three long wedges with neat slices between them; when held longer, a second fan fills those slices right after!', 'Projects three 22 m cones with safe gaps; on held wind-ups, two delayed cones sweep the gaps 0.8 s later.'],
      },
      {
        name: ['Bang!', 'POINT BLANK'], mark: ['Close 7.5 m circle', '7.5 m PBAoE circle'],
        desc: ['Pops a round ring round its shoes whenever you hug it too tight.', 'Triggers a 7.5 m knockback circle whenever crowded at close range.'],
      },
    ],
    counter: [
      'Stand calmly in a clear slice between the wedges — and if it holds its breath first, step into a spent wedge right after!',
      'Stand in a gap between wedges; if the wind-up pitch drops (held variant), step into an already-spent cone immediately after.',
    ],
  },
  {
    id: 'mb_m3', cat: 'guards', first: 'm3', courses: ['m3'], metKey: 'mb_m3',
    role: ['Side-Order Guard · Back Sail', 'Secondary Warden · Long Lance'],
    behavior: [
      'Minds the festival side order with a tall burgundy sail on its back, lining up long room-spanning skewers and hopping back if crowded.',
      'Commands the Wave 3 secondary post with a tall dorsal sail, locking 48 m precision lines and leaping clear when rushed.',
    ],
    abilities: [
      {
        name: ['Corked!', 'LONG LANCE'], mark: ['48 m tracking stripe', '48 m LOS lane (1.9 s)'],
        desc: ['Follows you tightly until a split second before serving; any solid stall or statue stops the line cold.', 'Tracks rapidly until 0.35 s before firing; solid cover completely blocks the shot.'],
      },
      {
        name: ['Do Give Me Room', 'DISENGAGE'], mark: ['Close wedge + back-hop', '8 m cone + 13 m leap'],
        desc: ['Pops a quick front wedge when crowded and springs thirteen paces backward.', 'Sweeps a close knockback cone when crowded and vaults 13 m away to reset range.'],
      },
    ],
    counter: [
      'Duck behind a gazebo pillar before the line turns white, then pounce during its two-second breather.',
      'Put solid cover across the sightline before lock, then rush its 2.0 s recovery window.',
    ],
  },
  {
    id: 'mb_m4', cat: 'guards', first: 'm4', courses: ['m4'], metKey: 'mb_m4',
    role: ['Side-Order Guard · Wide Plough', 'Secondary Warden · Road Captain'],
    behavior: [
      'Watches the Course 4 side order behind a broad teal plough, eager to thunder twenty-two paces across the tiles.',
      'Holds the Wave 4 secondary post with a heavy ram plough, committing to long full-body charges.',
    ],
    abilities: [
      {
        name: ['Trolley Coming!', 'RAM'], mark: ['26 m wide stripe', '26 m rush lane (1.7 s)'],
        desc: ['Charges twenty-two paces down a wide stripe; if a wall cuts its run short, it knocks itself dizzy on the spot!', 'Charges 22 m down a 4.6 m lane; hitting a wall short of 16 m deals heavy self-stagger and stuns it.'],
      },
      {
        name: ['Ding Ding!', 'BELL SLAM'], mark: ['Donut ring with safe centre', '10.5 m circle (3.6 m safe eye)'],
        desc: ['Rings a broad circle round itself while leaving a cosy dry pocket right beside its wheels.', 'Slams a 10.5 m circle around itself with a 3.6 m safe pocket tight against its chassis.'],
      },
    ],
    counter: [
      'Stand with your back to a kitchen wall, step off the stripe, and serve freely while it sees stars!',
      'Bait its charge into a wall to trigger an instant stagger, or tuck inside the blue inner ring on Bell Slam.',
    ],
  },
  {
    id: 'mb_m5', cat: 'guards', first: 'm5', courses: ['m5'], metKey: 'mb_m5',
    role: ['Side-Order Guard · Silver Cloche', 'Secondary Warden · Gatekeeper'],
    behavior: [
      'Guards Sundae Peak’s side order beneath a great silver dome that shrugs off nearly everything from the front until it lifts the lid.',
      'Protects the Wave 5 secondary post under a heavy bulwark dome (85% frontal mitigation while intact) until it swings.',
    ],
    partsNote: [{
      name: ['The Cloche', 'BULWARK DOME'],
      desc: ['Shrugs off front servings until it swings — catching it right after Lid Up cracks the dome wide open!', 'Blocks 85% frontal intake normally, but takes 5.5x during Shield Bash recovery until cracked.'],
    }],
    abilities: [
      {
        name: ['Lid Up!', 'SHIELD BASH'], mark: ['12 m front wedge', '12 m cone (2.6 s recovery)'],
        desc: ['Swings its great dome forward in a wide wedge, leaving its whole front uncovered for over two seconds!', 'Sweeps a 12 m cone, exposing its frontal dome at 5.5x vulnerability throughout a 2.6 s recovery.'],
      },
      {
        name: ['Rolling the Lid!', 'PLATE TOSS'], mark: ['28 m stripe', '28 m lane'],
        desc: ['Bowls a long line across the floor if you hang back past eleven paces.', 'Projects a 28 m lane when engaged from standoff distance.'],
      },
    ],
    counter: [
      'Bait Lid Up at close reach, step sideways out of the wedge, and crack its open front while the lid is raised!',
      'Bait Shield Bash up close, sidestep the cone, and pour heavy burst into its 5.5x exposed front.',
    ],
  },
  {
    id: 'mb_m6', cat: 'guards', first: 'm6', courses: ['m6'], metKey: 'mb_m6',
    role: ['Side-Order Guard · Triple Rack', 'Secondary Warden · Rainmaker'],
    behavior: [
      'Stands over the bazaar side order with three tall egg tubes on its shoulders, turning the floor into a two-beat dance.',
      'Commands the Wave 6 secondary post with triple mortar tubes, layering two-stage ring-and-center barrages.',
    ],
    abilities: [
      {
        name: ['Sunny Side Up!', 'RING DROP'], mark: ['Outer ring -> centre circle', '7-circle ring -> delayed centre'],
        desc: ['Drops seven circles in a ring round you first, then drops a big yolk right into the middle a beat later.', 'Lobs a 7-shell ring around you first, followed 1.1 s later by a heavy central blast.'],
      },
      {
        name: ['Shoo!', 'DROP SHORT'], mark: ['Close 7.5 m circle', '7.5 m close blast'],
        desc: ['Drops a quick shell at its own feet if you crowd its apron.', 'Drops a point-blank 7.5 m blast if crowded.'],
      },
    ],
    counter: [
      'Stay calm in the middle while the outer ring lands, then step neatly out onto the warm tiles before the middle arrives!',
      'Wait in the center until the outer ring lands, then step outward across the cleared ring before the center hits.',
    ],
  },
  {
    id: 'mb_m7', cat: 'guards', first: 'm7', courses: ['m7'], metKey: 'mb_m7',
    role: ['Side-Order Guard · Twin Chimneys', 'Secondary Warden · Cinder Saint'],
    behavior: [
      'Guards the parade side order with twin glowing stove-stacks, breathing huge warm fans that force her to stop and fan herself after.',
      'Holds the Wave 7 secondary post with twin furnace stacks, unleashing wide thermal cones followed by long vent pauses.',
    ],
    abilities: [
      {
        name: ['Extra Hot!', 'PURGE CONE'], mark: ['15 m wide wedge', '15 m flame cone (3.0 s vent)'],
        desc: ['Breathes a fifteen-pace warm fan, then puffs steam and stands wide open for three full seconds while cooling!', 'Sweeps a 15 m cone, then vents steam motionless for a massive 3.0 s vulnerable recovery.'],
      },
      {
        name: ['Mind the Stove!', 'HEAT RING'], mark: ['Donut circle (safe inner ring)', '10 m circle (3.6 m safe eye)'],
        desc: ['Warms a ring round her stove if you linger behind her, leaving a cool spot right against her apron.', 'Pulses a 10 m ring when flanked or stationary, leaving a 3.6 m safe pocket tight against its chassis.'],
      },
    ],
    counter: [
      'Slip sideways past Extra Hot and serve your biggest helpings while she fans herself for three whole seconds!',
      'Sidestep Purge Cone and unload heavy weapons throughout its huge 3.0 s venting recovery.',
    ],
  },
  {
    id: 'mb_m8', cat: 'guards', first: 'm8', courses: ['m8'], metKey: 'mb_m8',
    role: ['Side-Order Guard · Brass Crown', 'Secondary Warden · Wallbreaker'],
    behavior: [
      'Wears a six-point brass crown and a thick front crust over the Stockpot halls’ side order, turning very slowly on heavy treads.',
      'Guards the Wave 8 secondary post with a six-point crown, heavy frontal plate (70% reduction), and 1.7x vulnerable rear.',
    ],
    partsNote: [{
      name: ['Thick Crust', 'FRONT PLATE'],
      desc: ['Soaks front servings until cracked; walking round behind its slow treads hits its soft back right away.', 'Blocks 70% of frontal hits until broken; rear arc always takes 1.7x.'],
    }],
    abilities: [
      {
        name: ['Dinner Is Served!', 'SIEGE BURST'], mark: ['30 m extra-wide stripe', '30 m x 7 m slow-tracking lane'],
        desc: ['Turns slowly to lay a huge seven-pace-wide placemat down the hall.', 'Tracks very slowly (0.55 rad/s) before blasting a massive 30 m x 7 m corridor.'],
      },
      {
        name: ['Elbows Off the Table!', 'REAR SLAM'], mark: ['Donut ring (4 m safe eye)', '11 m circle (4 m safe eye)'],
        desc: ['Thumps the floor round itself if you camp behind it — tuck right up against it or step wide.', 'Slams an 11 m ring when flanked, leaving a 4 m safe pocket right against its hull.'],
      },
    ],
    counter: [
      'Circle close around its slow turn rather than backing down the hall, and serve its soft back!',
      'Orbit tight around its slow turn rate rather than backing away, punishing its 1.7x rear weak arc.',
    ],
  },
  {
    id: 'mb_m9', cat: 'guards', first: 'm9', courses: ['m9'], metKey: 'mb_m9',
    role: ['Side-Order Guard · Organ Pipes', 'Secondary Warden · Thunder Choir'],
    behavior: [
      'Carries five tall organ pipes on its back at the night-fair side order, turning the whole yard except its own shoes into soup.',
      'Commands the Wave 9 secondary post with dorsal organ pipes, shelling the entire yard outside its own inner ring.',
    ],
    abilities: [
      {
        name: ['Soup for the Whole Yard!', 'YARD SALVO'], mark: ['27 m giant ring (6.5 m dry eye)', '27 m circle (6.5 m safe eye)'],
        desc: ['Marks almost the entire street for 2.4 seconds — the ONLY dry ground is right beside Grand Ladle itself!', 'Channels 2.4 s to shell a 27 m radius while leaving a 6.5 m safe eye around itself; breakable by 7% burst.'],
      },
      {
        name: ['Seconds!', 'MORTARS'], mark: ['Three staggered circles', '3 lobbed circles'],
        desc: ['Ladles three quick circles round your step while you approach.', 'Lobs three staggered impact circles around your position at range.'],
      },
    ],
    counter: [
      'Do NOT run away when the giant circle appears — hustle IN to stand beside Grand Ladle and serve it up close!',
      'Dash INWARD into the 6.5 m blue ring beside it (or deal 7% burst during the 2.4 s channel to down it).',
    ],
  },
  {
    id: 'mb_m10', cat: 'guards', first: 'm10', courses: ['m10'], metKey: 'mb_m10',
    role: ['Side-Order Guard · Golden Halo', 'Secondary Warden · Choir Usher'],
    behavior: [
      'Floats beside the Long Table’s side order under a bright golden halo, calling pairs of chicks that hold her protective glaze.',
      'Watches the Wave 10 secondary post beneath a golden halo, summoning drone pairs that project a 60% ward onto her.',
    ],
    abilities: [
      {
        name: ['Come Along, Chicks!', 'BROOD CALL'], mark: ['5.5 m hum circle + 2 chicks', 'Channel circle -> 2 ward drones'],
        desc: ['Hums for two seconds to call two Fruit Flies that keep her covered until they are shooed away.', 'Channels 2.0 s (breakable by 5% burst) to summon two Scout Drones that ward her until downed.'],
      },
      {
        name: ['Sit Still, Dear! / Shoo!', 'EGG DROP / WING BEAT'], mark: ['3 lobbed circles / 9.5 m ring', '3 tracking lobs / 9.5 m close circle'],
        desc: ['Tosses three eggs if you linger behind cover, or flaps a wide circle if you crowd her wings.', 'Lobs three shells if you stall at range, or sweeps a 9.5 m circle if crowded within 10 m.'],
      },
    ],
    counter: [
      'Interrupt her hum right away — or shoo the two chicks first so her glaze drops cleanly!',
      'Burst her during Brood Call to cancel and stagger her, or clear the two ward drones immediately.',
    ],
  },
];
