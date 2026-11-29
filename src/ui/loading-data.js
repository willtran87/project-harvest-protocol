// @ts-check
// Words for the mission loading screen (ui/loading.js). Every text is a [market, war] pair on one line, so the naming audit
// (tests/naming-audit.mjs) reads the market half for combat words.

// What the bar says while each set-up step runs (game/battle.js _build yields these names). One line is chosen per load,
// so a returning player hears a few voices; the first of each is the plain one.
/** @type {Record<string, HP.Pair[]>} */
export const STEP_LINES = {
  start: [['Unfolding the map', 'ESTABLISHING LINK'], ['Tying on the apron', 'HANDSHAKE // LARDER NINE'], ['Finding the good pencil', 'UPLINK REQUESTED']],
  world: [['Laying out the market', 'BUILDING SECTOR'], ['Sweeping the square', 'SECTOR GEOMETRY INBOUND'], ['Rolling out the cobbles', 'TERRAIN MESH // RESOLVING']],
  effects: [['Lighting the lanterns', 'LOADING EFFECTS'], ['Hanging the fairy lights', 'FX BANKS PRIMED'], ['Testing the sparklers', 'PARTICLE STORES CHARGED']],
  player: [['Polishing your Cater-Frame', 'RIGGING WAR-FRAME'], ['Tightening your apron straps', 'HARNESS LOCKED // SEAT TAKEN'], ['Buffing the ladle arms', 'SERVO CHECK // NOMINAL']],
  level: [['Setting out the stalls', 'MAPPING STRUCTURES'], ['Raising the awnings', 'STRUCTURE SURVEY'], ['Counting the crates', 'COVER ANALYSIS']],
  objective: [['Reading the order', 'LOADING OBJECTIVE'], ['Pinning the ticket to the rail', 'ORDERS DECRYPTED'], ['Underlining the important bit', 'OBJECTIVE LOCKED']],
  dressing: [['Hanging the bunting', 'PLACING ASSETS'], ['Watering the window boxes', 'DEBRIS FIELD PLACED'], ['Straightening the signs', 'SECTOR DRESSING']],
  vehicles: [['Parking the carts', 'STAGING VEHICLES'], ['Oiling the trolley wheels', 'MOTOR POOL STAGED'], ['Lining up the delivery vans', 'VEHICLE TRACKS LOGGED']],
  crowd: [['Waking the guests', 'PLOTTING CONTACTS'], ['Putting the kettle on for the regulars', 'CIVILIAN SIGNATURES TAGGED'], ['Shooing the pigeons off the tables', 'CONTACT SWEEP // SECTOR']],
  frames: [['Laying extra places', 'STAGING HOSTILE FRAMES'], ['Folding the napkins', 'HELD FRAMES // COUNTING'], ['Ironing the tablecloths', 'CONTACT ROSTER BUILDING'], ['Polishing the cutlery', 'THREAT TABLE COMPILING']],
  reveal: [['Sweeping the corners', 'BUILDING SECTOR'], ['Checking under the tablecloth', 'UNDERLAYER RESOLVED'], ['Peeking behind the curtain', 'SECOND LAYER STAGED']],
  flats: [['Smoothing the tablecloths', 'LEVELLING SURFACES'], ['Wiping down the counters', 'SURFACE PASS']],
  warm: [['Warming the ovens', 'COMPILING SHADERS'], ['Preheating to a steady glow', 'SHADER CACHE // HOT'], ['Waiting for the soufflé to rise', 'GPU PIPELINES LINKING'], ['Checking the oven light', 'OPTICS CALIBRATING']],
  ready: [['Order up!', 'READY'], ['Doors open!', 'LAUNCH WINDOW OPEN']],
};

// Five evenly-spaced transit milestones along the progress rail: [stepKey, [market, war]].
/** @type {Array<[string, HP.Pair]>} */
export const MILESTONES = [
  ['world', ['Market', 'SECTOR']],
  ['level', ['Stalls', 'COVER']],
  ['crowd', ['Regulars', 'CONTACTS']],
  ['warm', ['Ovens', 'SHADERS']],
  ['ready', ['Order up', 'CLEAR']],
];

// Kept for external callers / compatibility if needed.
export const CHECKLIST = MILESTONES;

// Story fragments that come with progress (missions cleared). The market's are what the dream lets slip; the war layer's
// are intercepts, hinting at what the market hides. Canon: data/story.js header.
/** @type {Array<{ at: number, t: HP.Pair }>} */
export const FRAGMENTS = [
  { at: 0, t: ['A note on the board: "Breakfast at sunrise. Nobody leaves hungry. Nobody leaves."', 'INTERCEPT // LONG TABLE CHANNEL: "NOBODY LEAVES." REPEATED FORTY-ONE TIMES.'] },
  { at: 1, t: ['The fishmonger hums a tune nobody taught her. So does everyone else.', 'FIELD NOTE: HELD PILOTS HUM IN UNISON. SAME PITCH. SAME BREATH.'] },
  { at: 2, t: ['Someone has chalked a little door on the back of every stall.', 'SURVEY: EVERY STRUCTURE HAS A SEALED HATCH ON ITS NORTH FACE. PURPOSE UNKNOWN.'] },
  { at: 3, t: ['The festival lanterns stay lit even with the power off.', 'POWER AUDIT: SECTOR LIGHTS DRAW NOTHING. THEY ARE PAINTED ON THE FEED.'] },
  { at: 4, t: ['They say the tallest pudding on the peak can see every table at once.', 'SIGNAL TRACE: ONE BROADCASTER. FOUR LEGS. EVERY SLEEPER ON ONE CARRIER.'] },
  { at: 5, t: ['The lights came up once. The market came back anyway, because you let it.', 'THE MARKET IS STILL THERE IF YOU WANT IT. T.A.B.S. KEEPS IT RUNNING. ON PURPOSE.'] },
  { at: 6, t: ['Line 22 keeps a spare toque by the pass, just in case.', 'LINE 22: ONE IN FIVE. VOLUNTEERED. DOES NOT TALK ABOUT THE OTHER FOUR.'] },
  { at: 7, t: ['The parade float is lighter than it looks, and much quieter.', 'HAULER MANIFEST: FORTY-ONE SMALL SIGNATURES. ASLEEP. STILL LINKED.'] },
  { at: 8, t: ['Somebody under the stockpot lid is holding a door. Shut, or open?', 'LINE 07 WENT BACK IN. THE DOOR IT HOLDS LEADS TO THE VAULT.'] },
  { at: 9, t: ['At the head of the Long Table there are forty-one very small chairs.', 'THE LATTICE STARTS AT THE NURSERY. FORTY-ONE FIRST SIGNATURES.'] },
];

// Extra check-in lines when clicking Tabs / T.A.B.S. on the pre-combat screen.
/** @type {Record<string, HP.Pair>} */
export const TABS_ASIDES = {
  boss: ['Big special on the menu today. Watch its feet, wait for the pause, then serve.', 'PRIORITY CONTACT SIGNATURES DETECTED. BAIT THE RECOVERY WINDOW, THEN PUNISH.'],
  a0: ['Mind the chalked floor more than the crowd. Stepping aside early saves your apron.', 'WATCH TELEGRAPH GEOMETRY FIRST. EARLY LATERAL MOVEMENT SAVES HULL.'],
  a1: ['If the square gets noisy, circle the stalls and serve from the quiet corner.', 'WHEN PRESSURED, BREAK LINE OF SIGHT BEHIND STRUCTURES AND RESET ANGLES.'],
  a2: ['I kept two hampers ready behind the counter if your shell starts looking dented.', 'TWO RESUPPLY DROPS ARE STAGED ON STANDBY IF HULL INTEGRITY DROPS LOW.'],
  a3: ['Check your outfit before you ring the bell. You can always step back and swap.', 'VERIFY FITTED LOADOUT BEFORE LAUNCH. PRESS ESC TO STAND DOWN AND RE-EQUIP.'],
};

// Headings and small words on the screen.
export const WORDS = {
  course: ['Course', 'OPERATION'],
  district: ['Served in', 'SECTOR'],
  order: ['The order', 'OBJECTIVE'],
  special: ['Minding the extra', 'SECONDARY GUARD'],
  boss: ['Guest of honour', 'PRIORITY CONTACT'],
  newface: ['New face today', 'NEW CONTACT'],
  featured: ['House special', 'SECTOR THREAT'],
  squad: ['Table arrangement', 'TACTICAL FORMATION'],
  kitNote: ['In your apron', 'FITTED HARDWARE'],
  fieldNote: ['From the pass', 'FIELD ADVICE'],
  guests: ['On the floor', 'PRIORITY INTEL'],
  fresh: ['new', 'NEW'],
  yours: ['Your Cater-Frame', 'YOUR WAR-FRAME'],
  map: ['Street sketch', 'SECTOR RADAR'],
  startPt: ['Start', 'DROP'],
  goalPt: ['Order', 'OBJECTIVE'],
  scaleUnit: ['paces', 'M'],
  tip: ['From the pass', 'FIELD ADVICE'],
  story: ['Overheard', 'INTERCEPT'],
  briefTag: ['At the pass', 'UPLINK // BRIEF'],
  tabsNote: ['Tabs adds', 'T.A.B.S. // NOTE'],
  tabsAsk: ['Click for another note from Tabs', 'CLICK // MORE T.A.B.S. INTEL'],
  startBtn: ['Serve course', 'LAUNCH DROP'],
  backBtn: ['Change outfit', 'STAND DOWN'],
  prevTip: ['Previous note', 'PREVIOUS INTEL'],
  nextTip: ['Next note', 'NEXT INTEL'],
  teleLane: ['Marked lane', 'LANE MARK'],
  teleCircle: ['Marked spot', 'IMPACT ZONE'],
  teleCone: ['Marked fan', 'CONE MARK'],
  teleRing: ['Marked ring', 'RING MARK'],
  teleShield: ['Crusty front', 'FRONT GUARD'],
  teleTether: ['Ribbon hold', 'TETHER'],
  press: ['Press Space or click to serve', 'CLICK OR PRESS SPACE TO DEPLOY'],
  cycle: ['Arrows for more notes', 'ARROWS // MORE INTEL'],
  timer: ['Ready in', 'T-MINUS'],
  sealed: ['Ready to serve', 'SEALED // CLEAR'],
  parTime: ['Par', 'PAR'],
  diff0: ['Gentle', 'RECRUIT'],
  diff1: ['Standard', 'STANDARD'],
  diff2: ['Spicy', 'VETERAN'],
  second: ['Second service', 'SECOND TOUR'],
};
