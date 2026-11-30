// @ts-check
// Campaign Journal ("Recipe Book" in Market / "Chronicle" in War):
//   1. JOURNAL_FILMS:    5 3D chiaroscuro vignettes ('intro', 'break', 'nursery', 'guardian', 'epilogue')
//   2. JOURNAL_COURSES:  Reflective notes for Opening Shift + Courses 1..10 (spoiler-gated by save state)
//   3. JOURNAL_DOSSIERS: Evolving Regulars / Personnel Dossiers with stage-gated entries
// Note: Market halves in [market, war] pairs strictly avoid combat vocabulary (checked by tests/naming-audit.mjs).

export const JOURNAL_FILMS = [
  {
    id: 'intro',
    num: '0',
    dur: '0:46',
    thumb: 'noodle_newt_emerging',
    acts: [
      { piece: 'ramen_bowl', label: ['I · The Bowl', 'I · SUBSTRATE'] },
      { piece: 'realistic_newt', label: ['II · Quiet Swimmer', 'II · AMPHIBIAN'] },
      { piece: 'noodle_newt_emerging', label: ['III · Awakening', 'III · FORTY-ONE'] },
    ],
    title: ['Prologue // Genesis of the Noodle Newt', 'PROLOGUE // GENESIS OF THE NOODLE NEWT'],
    place: ['Before Opening Shift', 'COLD BOOT // LARDER NINE'],
    lockHint: ['Always open', 'ALWAYS AVAILABLE'],
    unlocked: () => true,
    note: [
      'Hand-cut alkaline noodles settle into warm Tonkotsu broth while a small swimmer crosses shallow water in the dark. When the bowl and the swimmer meet, forty-one tiny lights open inside one golden eye.',
      'Archive reconstruction of Larder Nine before operator link. Biological pattern, culinary shell, and the first choral voice offering a warm seat at the Long Table.',
    ],
    quote: ['“We kept your seat warm. Every place is set.”', '“WE KEPT YOUR SEAT WARM. FORTY-ONE SIGNATURES // AWAKE”'],
  },
  {
    id: 'break',
    num: 'I',
    dur: '0:31',
    thumb: 'sugar_giraffe',
    acts: [
      { piece: 'parfait_reverse', label: ['I · Sugar Snow', 'I · SILVER ASH'] },
      { piece: 'sugar_giraffe', label: ['II · Tall Giraffe', 'II · PROJECTOR'] },
      { piece: 'frosted_cloche', label: ['III · Little Sleeper', 'III · FIRST AWAKE'] },
    ],
    title: ['Chapter I // Sugar Snow & The Tall Projector', 'CHAPTER I // BROADCAST COLLAPSE'],
    place: ['Course 5 · Sundae Peak', 'WAVE 5 · BROADCAST SPIRE'],
    lockHint: ['Unlocks at Course 5', 'UNLOCKS AFTER WAVE 5'],
    /** @param {any} s */
    unlocked: (s) => !!(s.broke || s.finished || s.missions?.m5?.cleared || s.seen?.m5_post || s.seen?.vig_break),
    note: [
      'Powdered sugar pauses in mid-air above a fluted parfait glass and drifts upward. On the peak, the tall spun-sugar giraffe folds its front knees down, and inside a frosted metal cradle a real hazel dormouse blinks awake.',
      'Recorded at the moment the Sundae Peak broadcaster went dark. Market projection receded across Larder Nine; inside a warm braided-brioche pastry cloche, a tiny clockwork sleeper blinked open its optics.',
    ],
    quote: ['“Please do not turn the lights out. Everyone will be so cold.”', '“LONG TABLE BROADCAST LOST // FIRST TRUE COUNT”'],
  },
  {
    id: 'nursery',
    num: 'II',
    dur: '0:31',
    thumb: 'hatchling_cradle',
    acts: [
      { piece: 'candle_cake', label: ['I · Forty-One Candles', 'I · MANIFOLD'] },
      { piece: 'paper_lanterns', label: ['II · Porcelain Swan', 'II · NURSERY HAULER'] },
      { piece: 'hatchling_cradle', label: ['III · Shared Ribbon', 'III · NURSERY'] },
    ],
    title: ['Chapter II // The Porcelain Swan', 'CHAPTER II // NURSERY MANIFOLD'],
    place: ['Course 7 · Lantern Causeway', 'WAVE 7 · CONVOY CAUSEWAY'],
    lockHint: ['Unlocks at Course 7', 'UNLOCKS AFTER WAVE 7'],
    /** @param {any} s */
    unlocked: (s) => !!(s.finished || s.missions?.m7?.cleared || s.seen?.m7_post || s.seen?.vig_nursery),
    note: [
      'Forty-one beeswax candles lean inward across a ribboned cake so no wick goes out in the draft. Across dark water, a sculpted porcelain-and-paper swan cups its wings around a warm steamer basket while two hatchlings dream beneath one ribbon.',
      'Telemetry from the six-wheeled nursery hauler escorted out of the sealed half. Forty-one juvenile signatures breathing in exact phase inside its arched bay — left behind six days after the previous war, refusing to wake.',
    ],
    quote: ['“Hold hands with your neighbor. Nobody wakes alone.”', '“FORTY-ONE BREATHING // SIGNATURES IN STEP”'],
  },
  {
    id: 'guardian',
    num: 'III',
    dur: '0:32',
    thumb: 'dutch_oven_tortoise_rest',
    acts: [
      { piece: 'simmering_dutch_oven', label: ['I · Cast Iron', 'I · BULKHEAD'] },
      { piece: 'steadfast_tortoise', label: ['II · Held Doors', 'II · NINE DAYS'] },
      { piece: 'dutch_oven_tortoise_rest', label: ['III · Service Bell', 'III · OFF WATCH'] },
    ],
    title: ['Chapter III // The Dutch Oven Tortoise', 'CHAPTER III // LINE 07 RELIEVED'],
    place: ['Course 8 · Stockpot Hall', 'WAVE 8 · STEAM CANTEEN DOORS'],
    lockHint: ['Unlocks at Course 8', 'UNLOCKS AFTER WAVE 8'],
    /** @param {any} s */
    unlocked: (s) => !!(s.finished || s.missions?.m8?.cleared || s.seen?.m8_post || s.seen?.vig_guardian),
    note: [
      'A heavy persimmon Dutch oven rattles with held-in steam above the pass. Double kitchen doors bow inward against nine days of steam behind the seam — until a brass service bell rings once on a quiet bench, the keys and apron are set down beside warm broth, and a carved jade tortoise closes its eyes.',
      'Service record of Line 07, Guardian pattern. Braced its siege shields across the buckled canteen doors for nine days unrelieved, and finally unlatched its scarred helm beside a steaming mug when the relief chime rang.',
    ],
    quote: ['“The shift is over. Please sleep.”', '“DOORS HELD // PERMISSION TO SLEEP GRANTED”'],
  },
  {
    id: 'epilogue',
    num: 'IV',
    dur: '0:36',
    thumb: 'sleeping_newt_cup',
    acts: [
      { piece: 'unhooking_silk', label: ['I · Unhooked', 'I · SEVERED'] },
      { piece: 'morning_toast', label: ['II · Morning Toast', 'II · KEPT PICTURE'] },
      { piece: 'sleeping_newt_cup', label: ['III · Peaceful Rest', 'III · OPEN DOOR'] },
    ],
    title: ['Chapter IV // Morning Toast & The Open Door', 'CHAPTER IV // THE TABLE REMAINS'],
    place: ['Course 10 · The Long Table', 'WAVE 10 · CRYO-DAIRY VAULT'],
    lockHint: ['Unlocks at Course 10', 'UNLOCKS AFTER WAVE 10'],
    /** @param {any} s */
    unlocked: (s) => !!(s.finished || s.missions?.m10?.cleared || s.seen?.m10_post || s.seen?.vig_epilogue),
    note: [
      'Silk clasps unhook from the inside and float upward like warm dandelion seeds. Butter melts across two thick slices of brioche beside poured morning tea, and the little Noodle Newt finally closes its eyes to rest.',
      'Post-severing log. Forty-one awake in the nursery shelter with Line 07 at the open door; canopies opening across four sectors; the market picture kept on purpose for anyone who asks awake.',
    ],
    quote: ['“The survivors choose. The table remains.”', '“ALL OF THIS IS REAL // THE TABLE REMAINS”'],
  },
];

/** @type {Record<string, { pre: [string, string], post: [string, string], film?: string }>} */
export const COURSE_NOTES = {
  intro: {
    pre: [
      'First morning in the apron. Tabs promises plain honesty, soup-word cover, and a warm kitchen between shifts.',
      'Operator link established. T.A.B.S. outlines the Chorus signal across Larder Nine and the market cover lexicon.',
    ],
    post: [
      'Tabs rewrote the meaning of Harvest Protocol: nobody is gathered for parts anymore — every trip in is to bring sleepers home.',
      'Directive logged: enter the Long Table signal under catering cover and wake held operators one sector at a time.',
    ],
  },
  m1: {
    pre: [
      'Checked cloths, toast on the breeze, and sleepy regulars who think you jumped the breakfast queue.',
      'Outer perimeter sweep across the Ration Patio. First contact with Chorus-held chassis.',
    ],
    post: [
      'A warm coin hummed in your palm all the way back to the pantry — real metal wearing a tip-jar disguise.',
      'Patio cleared. Recovered salvage routed to the fabrication bay; initial feed reported all sleepers waking.',
    ],
  },
  m2: {
    pre: [
      'Four stranded catch crates out on the rainy piers, waiting to be carried back to the big central pot.',
      'Four signal boosters stranded on the Protein Docks; haul each to the central uplink mast.',
    ],
    post: [
      'When the last crate went down, the rain hung still in mid-air and a gentle voice offered to keep your seat warm.',
      'Uplinks restored. First direct Chorus transmission recorded on open channel; dream frame-rate skipped under load.',
    ],
  },
  m3: {
    pre: [
      'Paper lanterns, ribbons, and a chair by the fountain with your actual name written on the place card.',
      'Three checkpoint beacons along the festival concourse, fed by Chorus relay masts and spawner cupboards.',
    ],
    post: [
      'For half a blink the paper lanterns were lights on a wall counting something, and nobody walked home.',
      'Three checkpoints locked. Blanket teams dispatched on foot behind the line; dream integrity dropping.',
    ],
  },
  m4: {
    pre: [
      'A lightning-fast sous chef holds the dim sum pass where the main trunk climbs toward the snowy peak.',
      'Canteen Block trunk line guarded by Line 22, the Chorus’s sharpest held ace.',
    ],
    post: [
      'At the very end the sous chef raised its mitts and looked straight through your glass — awake, cross, and asking who had the pass.',
      'Line 22 recovered alive by ground medics. Broadcast source triangulated to the spire above the canteen.',
    ],
  },
  m5: {
    film: 'break',
    pre: [
      'High on Sundae Peak stands the Banana Split Giraffe, sweet and tall, keeping every lantern in the market lit.',
      'Primary Dream Broadcaster on the vault spire. Sever its ground tethers and bring the projector down.',
    ],
    post: [
      'The sugar snow stopped falling. Tabs left the market switch where you can reach it — kept on purpose, as a rest.',
      'Broadcast collapsed. True recovery ratio verified at roughly one in five; T.A.B.S. vowed hand-checked counts only.',
    ],
  },
  m6: {
    pre: [
      'Three rapid dessert trolleys loop the spice foundry carrying the seating keys — and Line 22 is flying beside you.',
      'Three armoured couriers carry block seating keys around the Ember Foundry loop; Line 22 volunteered on wing.',
    ],
    post: [
      'With the keys lifted, several sleepers stood still in the lane and reached up to unlatch their own canopies from inside.',
      'Seating keys secured. Unheld operators observed opening canopies without chassis destruction.',
    ],
  },
  m7: {
    film: 'nursery',
    pre: [
      'Under the paper ribbons of a parade float, forty-one sleeping little ones are being carried toward the open doors.',
      'Woken operators escorting a hauler of forty-one sleeping nursery hatchlings out of the sealed sector.',
    ],
    post: [
      'All forty-one breathed in exact step without waking, humming the same quiet note, while the voice whispered “those are us.”',
      'Nursery convoy secured behind a guarded door. Forty-one juvenile signatures phase-locked in unison.',
    ],
  },
  m8: {
    film: 'guardian',
    pre: [
      'Line 07 — the old Dutch Oven Tortoise — stands on the steam trunk line, holding the doors the way it always did.',
      'Furnace Warden Line 07 holds the final trunk line in the Steam Canteen Block by its own choice.',
    ],
    post: [
      'Nine days without relief. Told at last that the shift was over, the old tortoise asked politely if it might sleep.',
      'Line 07 stood down upon receiving formal relief and permission to rest. Vault approach open.',
    ],
  },
  m9: {
    pre: [
      'Before the last doors, the voice asks to speak plainly — offering a warm blanket with no list of chores attached.',
      'First forty-one lattice signatures matched to the nursery hatchlings. The Chorus offers a seat before the gate.',
    ],
    post: [
      'Six days alone in the dark made forty-one children hold hands and never let go. Line 07 took the post at their door.',
      'Offer declined on behalf of the unasked. Line 07 posted on watch at the nursery shelter with a fixed end-of-shift.',
    ],
  },
  m10: {
    film: 'epilogue',
    pre: [
      'At the head of the Long Table waits the Maître d’, keeping the soup warm while every place setting hums.',
      'Final gate on the Cryo-Dairy Vault. Break the place-setting relays to unhook the Chorus lattice safely.',
    ],
    post: [
      'Forty-one small voices woke in the shelter, Line 07 stood by an open door, and Tabs put on a great deal of toast.',
      'Chorus carrier severed. Forty-one hatchlings awake; canopies opening across four sectors; the table remains by choice.',
    ],
  },
};

export const JOURNAL_DOSSIERS = [
  {
    id: 'you',
    name: ['Volunteer Caterer', 'VOLUNTEER OPERATOR'],
    role: ['First Apron · Table #1', 'CALLSIGN: CATERER // AWAKE'],
    speaker: 'You',
    mood: ['bright', 'resolved'],
    unlocked: () => true,
    /** @param {any} s */
    stages: (s) => {
      const out = [
        [
          'Strapped into a borrowed frame on a chilly morning with an apron over the plating and a promise from a talking cat.',
          'Volunteer operator deployed into Larder Nine under market-signal cover to free sleepers held by the Chorus.',
        ],
      ];
      if (s.broke || s.missions?.m5?.cleared) {
        out.push([
          'Kept the market switch within reach after Sundae Peak — choosing when to look at bunting and when to look at cold steel.',
          'Continued into the deep sectors after the broadcast fell, recovering grounded operators by hand.',
        ]);
      }
      if (s.finished || s.missions?.m10?.cleared) {
        out.push([
          'Said no for everyone who was never asked, walked toward forty-one small voices in the dark, and stayed for breakfast.',
          'Severed the Cryo-Dairy lattice without harming the nursery core. Logged present at the canteen table.',
        ]);
      }
      return out;
    },
  },
  {
    id: 'tabs',
    name: ['Tabs', 'T.A.B.S.'],
    role: ['Head Steward · Honest Streak', 'TACTICAL ARK BIOMASS STEWARD'],
    speaker: 'Tabs',
    warSpeaker: 'T.A.B.S.',
    mood: ['bright', 'concerned'],
    unlocked: () => true,
    /** @param {any} s */
    stages: (s) => {
      const out = [
        [
          'Presents as an orange baker-cat because nobody is frightened of a cat. Translates every alarm into soup and tips so the table does not stare.',
          'Former Overmind logistics steward operating on a strict zero-deception policy. Relays Larder Nine telemetry through market cover.',
        ],
      ];
      if (s.broke || s.missions?.m5?.cleared) {
        out.push([
          'Learned at Sundae Peak that the Chorus copied his own old market shell — and that feeds can lie even when cats do not. Counts only by hand now.',
          'Amended streak after Wave 5: zero lies, several sensor errors. Replaced remote feed tallies with physical canopy checks.',
        ]);
      }
      if (s.finished || s.missions?.m10?.cleared) {
        out.push([
          'Forbidden to call himself obsolete. Currently sketching a quiet room with an inside handle and making a mountain of buttered toast.',
          'Drafting voluntary rest-shelter schematics with interior release latches. Assigned permanently to morning toast.',
        ]);
      }
      return out;
    },
  },
  {
    id: 'line22',
    name: ['Line 22 // The Sous Chef', 'LINE 22 // WINGMATE'],
    role: ['Dim Sum Pass · Right Wing', 'ACE OPERATOR · VOLUNTEER WING'],
    speaker: 'Line 22',
    mood: ['bright', 'resolved'],
    lockHint: ['Met at Course 4', 'UNLOCKS AT WAVE 4'],
    /** @param {any} s */
    unlocked: (s) => !!(s.missions?.m4?.cleared || s.seen?.m4_post || s.finished),
    /** @param {any} s */
    stages: (s) => {
      const out = [
        [
          'Held the dim sum pass with terrifying speed until the last moment, when it raised both mitts and looked straight into your glass.',
          'Recovered alive from Canteen Block in Wave 4 — one of the one-in-five still whole inside a Chorus chassis.',
        ],
      ];
      if (s.missions?.m6?.cleared || s.seen?.m6) {
        out.push([
          'Took a fresh frame, did not ask permission, and flew right on your wing from the spice foundry onward.',
          'Refitted a spare chassis and reported to your left wing unprompted from Wave 6 through the vault.',
        ]);
      }
      if (s.finished || s.missions?.m10?.cleared) {
        out.push([
          'Still asking who is covering the dim sum line — though willing to settle for real breakfast in the canteen.',
          'Cleared the final gate on your wing; first voice on channel demanding canteen duty roster.',
        ]);
      }
      return out;
    },
  },
  {
    id: 'giraffe',
    name: ['Banana Split Giraffe', 'THE TALL PROJECTOR'],
    role: ['Pride of Sundae Peak', 'LONG TABLE BROADCASTER'],
    speaker: 'You',
    head: 'head_giraffe',
    mood: ['bright', 'concerned'],
    lockHint: ['Met at Course 5', 'UNLOCKS AT WAVE 5'],
    /** @param {any} s */
    unlocked: (s) => !!(s.broke || s.missions?.m5?.cleared || s.seen?.m5 || s.finished),
    /** @param {any} s */
    stages: (s) => {
      const out = [
        [
          'Towering spun sugar, wafer horns, and a cherry lantern high on the snowy peak — carrying the market dream on its long neck.',
          'Four-legged broadcast tower anchored to the Sundae Peak vault, projecting the Long Table across Larder Nine.',
        ],
      ];
      if (s.broke || s.missions?.m5?.cleared) {
        out.push([
          'When its ribbons unfastened, the sugar snow rose backward into the dark and the whole market exhaled at once.',
          'Silenced in Wave 5, dropping the market shell and exposing the held sectors underneath.',
        ]);
      }
      return out;
    },
  },
  {
    id: 'line07',
    name: ['Line 07 // Dutch Oven Tortoise', 'LINE 07 // FURNACE WARDEN'],
    role: ['Door Keeper · Nine-Day Shift', 'GUARDIAN PATTERN · VOLUNTARY'],
    speaker: 'Line 07',
    mood: ['concerned', 'resolved'],
    lockHint: ['Met at Course 8', 'UNLOCKS AT WAVE 8'],
    /** @param {any} s */
    unlocked: (s) => !!(s.missions?.m8?.cleared || s.seen?.m8 || s.seen?.m8_post || s.finished),
    /** @param {any} s */
    stages: (s) => {
      const out = [
        [
          'Held the canteen doors for nine straight days in the old trouble, then walked back inside eight weeks later because the quiet outside was too heavy.',
          'Veteran Guardian operator. Walked willingly into the sealed sector seeking relief from post-war silence.',
        ],
      ];
      if (s.missions?.m8?.cleared || s.seen?.m8_post) {
        out.push([
          'Only wanted somebody to say when to stop holding the doors. Slept at last when Tabs said “please.”',
          'Relieved of station after Wave 8 upon formal confirmation that someone else had the doors.',
        ]);
      }
      if (s.missions?.m9?.cleared || s.seen?.m9_post || s.finished) {
        out.push([
          'Asked for the watch outside the little ones’ shelter — standing beside an open door with an end-of-shift written down.',
          'Volunteered for nursery shelter watch during the final push, counting all forty-one twice as they woke.',
        ]);
      }
      return out;
    },
  },
  {
    id: 'chorus',
    name: ['The Voice at the Table', 'THE CHORUS // FORTY-ONE'],
    lateName: ['The Forty-One // The Chorus', 'THE FORTY-ONE // CHORUS CORE'],
    role: ['Keepers of the Warm Seat', 'LINKED NURSERY LATTICE'],
    speaker: 'The Chorus',
    lateSpeaker: 'Hatchlings',
    mood: ['bright', 'concerned'],
    lockHint: ['Met at Course 2', 'UNLOCKS AT WAVE 2'],
    /** @param {any} s */
    unlocked: (s) => !!(s.missions?.m2?.cleared || s.seen?.m2_post || s.broke || s.finished),
    /** @param {any} s */
    stages: (s) => {
      const out = [
        [
          'A polite, many-voiced host that speaks in “we,” sets a place card with your name by the fountain, and begs you to sit down and rest.',
          'Distributed choral signal holding hundreds of sleepers inside a shared benign market simulation.',
        ],
      ];
      if (s.missions?.m7?.cleared || s.seen?.m7_post) {
        out.push([
          'Fought hardest not for vaults or keys, but for a paper-ribbon parade float carrying forty-one sleeping little ones.',
          'Committed all available chassis in Wave 7 attempting to recover the nursery hauler, calling the cargo “us.”',
        ]);
      }
      if (s.missions?.m9?.cleared || s.seen?.m9 || s.finished) {
        out.push([
          'Never a monster: forty-one nursery hatchlings left six days in the dark who held hands so nobody would be frightened alone.',
          'Origin confirmed in Wave 9: forty-one unrecovered hatchlings whose mutual comfort link expanded across Larder Nine.',
        ]);
      }
      if (s.finished || s.missions?.m10?.cleared) {
        out.push([
          'Unhooked gently and awake together in the shelter — warm under real blankets, with somebody answering when they call.',
          'Lattice unhooked safely in Wave 10. All forty-one awake and accounted for under Line 07’s watch.',
        ]);
      }
      return out;
    },
  },
];
