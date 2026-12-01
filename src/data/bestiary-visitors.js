// @ts-check
// Bestiary Visitors: 38 regular visitors, crowd kinds, and specialist archetypes ([market, war]).
// Checked by tests/naming-audit.mjs.

/** @type {import('./bestiary-data.js').BestiaryEntry[]} */
export const BESTIARY_VISITORS = [
  {
    id: 'drone', cat: 'visitors', first: 'm1', courses: ['m1', 'm2', 'm3', 'm5', 'm6', 'm10'], unlockCourses: ['m1'],
    role: ['Flitting Pesterer · Thin Shell', 'Light Aerial Scout · Unarmoured'],
    behavior: [
      'Bobs above low stalls and drifts at medium reach, pecking between larger regulars without caring about low walls.',
      'Hovers clear of low cover, maintaining mid-range spacing while harassing between heavier squadmates.',
    ],
    abilities: [{
      name: ['Quick Peck', 'PULSE DART'], mark: ['Brief glint', 'Muzzle flash'],
      desc: ['Sends a brisk single serving from mid-air on its turn, then drifts sideways.', 'Fires a single light bolt on its turn slot before strafing to a fresh angle.'],
    }],
    counter: [
      'Any quick utensil or sweeping beam settles it in a couple of taps before it chips your glaze.',
      'Rapid weapons and beams drop it almost instantly. Sweep scouts early so they cannot strip your ward.',
    ],
  },
  {
    id: 'swarm', cat: 'visitors', first: 'm1', courses: ['m1', 'm2', 'm3', 'm4', 'm5', 'm7', 'm9'], unlockCourses: ['m1'],
    role: ['Drifting Crowd · Splash-Soft', 'Aerial Swarm · Area-Vulnerable'],
    behavior: [
      'Drifts in loose clouds ahead of queues to screen bigger regulars, or piles in closer whenever you stand still.',
      'Flocks in front of formations as a living screen, or mobs stationary operators when a squad loses line of sight.',
    ],
    abilities: [{
      name: ['Sugar Drop', 'SWARM CONVERGE'], mark: ['Small circle', 'Marked circle (0.85 s)'],
      desc: ['Five sprinkles gather above one marked spot and pop together after a short beat.', 'Five floaters converge over a marked circle and burst together after a brief countdown.'],
    }],
    counter: [
      'Splashy servings, warm breath, and wide pans sweep up a whole handful at once.',
      'Takes +50% from area blasts and flamers. Clear the handler if a Carrier brought them.',
    ],
  },
  {
    id: 'grunt', cat: 'visitors', first: 'm1', courses: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m1'],
    role: ['Front-Row Regular · All-Rounder', 'Frontline Raider · Standard Hull'],
    behavior: [
      'Walks the front of queues, trading polite turns from mid-reach until a clear lane opens to rush in; ducks sideways when worn low.',
      'Holds the front row of formations, pacing mid-range bursts until sight opens for a lunge; sidesteps defensively at low integrity.',
    ],
    abilities: [{
      name: ['Table Lunge', 'RAIDER LUNGE'], mark: ['Long stripe + front wedge', 'Tracking lane -> close cone'],
      desc: ['Tracks briefly, dashes down the marked stripe into a wide close swing, then pauses catching its breath.', 'Locks a rush lane, sprints 27 m/s into a wide close cleave, and pauses open for 1.05 s afterward.'],
    }],
    counter: [
      'Step across the stripe once it stops turning; if its toothpick pins stick in your apron, hop or cool off to brush them away.',
      'Sidestep after the lane locks, and dash or vent heat to shed stuck flechette pins before they burst.',
    ],
  },
  {
    id: 'roller', cat: 'visitors', first: 'm1', courses: ['m1', 'm3', 'm7', 'm9', 'm10'], unlockCourses: ['m1'],
    role: ['Rolling Popper · One-Way', 'Contact Mine · Self-Destruct'],
    behavior: [
      'Trundles straight toward your shoes and lines up a sprint the moment it gets within fifteen paces.',
      'Closes directly at high speed and commits to a straight-line sprint as soon as it has clear sight within 15 m.',
    ],
    abilities: [{
      name: ['Bowling Run', 'TERMINAL SPRINT'], mark: ['Narrow stripe', 'Straight lane (0.7 s)'],
      desc: ['Chirps high, marks a straight path, and bowls down it; pops on touch or sits dizzy at the far end if it misses.', 'Marks a 15 m lane and sprints it; bursts on contact or stalls exposed for 1.4 s if dodged.'],
    }],
    counter: [
      'Pop it on the way in, or step aside late so it bowls past into empty floor.',
      'Pick it off during approach, or sidestep after wind-up and clear it during its dizzy stall.',
    ],
  },
  {
    id: 'a_brawl', cat: 'visitors', first: 'm1', courses: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m1'],
    role: ['Close Brawler · Crusty Front', 'Plated Berserker · Guarded Melee'],
    behavior: [
      'Charges ahead of queues to crowd your elbows, carrying a light front crust and bracing harder when its shell runs low.',
      'Sprints ahead of formations to force close quarters, backed by front plating, a 25% guard bar, and a low-integrity brace.',
    ],
    abilities: [{
      name: ['Two-Step Chop', 'CLEAVE & OVERHEAD SLAM'], mark: ['Wide wedge -> round spot', 'Sweep cone -> slam circle'],
      desc: ['Closes in for a wide horizontal swing, then brings the tenderiser down on a marked circle right in front.', 'Rushes into a wide cleave followed immediately by a telegraphed overhead slam circle and recovery.'],
    }],
    counter: [
      'Hustle sideways past the overhead chop and serve big helpings into its soft back.',
      'Heavy hits crack its guard fastest; dodge the slam sideways and punish its exposed rear arc.',
    ],
  },
  {
    id: 'a_laser', cat: 'visitors', first: 'm1', courses: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m1'],
    role: ['Back-Row Torch · Long Reach', 'Prism Backliner · Beam Specialist'],
    behavior: [
      'Stands behind its queue to sweep long bright stripes across the floor, stepping behind sturdy friends if you press close.',
      'Positions in the ranged row behind frontliners, sweeping long lanes and retreating behind escorts if rushed.',
    ],
    abilities: [{
      name: ['Scissor Glaze', 'PRISM SCISSOR SWEEP'], mark: ['Twin crossing stripes', 'Tracking lance / twin lanes'],
      desc: ['Draws two bright stripes that close inward across your spot like tongs, or holds one narrowing line.', 'Projects twin angled beam lanes that sweep inward across your position, or locks a single tracking prism lance.'],
    }],
    counter: [
      'Duck behind a pillar to cut the light short — and bump any Pie Guard standing in front of it so its beam cannot fan into three stripes!',
      'Solid cover truncates beams immediately; shove or stagger any screening Bulwark so its lance cannot refract into a three-beam fan.',
    ],
  },
  {
    id: 'a_lobber', cat: 'visitors', first: 'm1', courses: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m1'],
    role: ['Over-the-Top Pitcher · Area', 'Saturation Lobber · Indirect'],
    behavior: [
      'Hangs well back behind walls and trays, arcing custard high over obstacles to herd you out of cosy corners.',
      'Stays in the siege row, arcing multi-shell patterns over walls and shield lines to flush you from cover.',
    ],
    abilities: [{
      name: ['Custard Ring', 'RING-CAGE SALVO'], mark: ['Ring of circles + one gap', 'Circle ring with open gap'],
      desc: ['Lobs a ring of marked circles all round your shoes, always leaving one neat doorway open to walk through.', 'Arcs a ring of impact circles around your position with one deliberate gap left open as the safe exit.'],
    }],
    counter: [
      'Spot the missing circle in the ring and walk calmly through it, then close the gap.',
      'Read the open gap in the ring rather than dashing blind, then close in to force it onto the back foot.',
    ],
  },
  {
    id: 'flak', cat: 'visitors', first: 'm2', courses: ['m1', 'm2', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m1', 'm2'],
    role: ['Short-Reach Rusher · Wide Fan', 'Close Breacher · Scatter Cone'],
    behavior: [
      'Pushes around flanks in Tag Teams, eager to get within eleven paces where its wide popper fan fills the lane.',
      'Flanks aggressively in Hunter Pairs, closing inside 12 m to force wide scatter cones that shove on impact.',
    ],
    abilities: [{
      name: ['Party Fan', 'BREACH CONE'], mark: ['Wide wedge', 'Wide cone (0.85 s)'],
      desc: ['Steps in while tracking your turn, then pops a broad wedge that shoves you backward and recoils itself.', 'Advances briefly while tracking, then blasts an 11.5 m wide cone with heavy knockback before recoiling.'],
    }],
    counter: [
      'Stay beyond thirteen paces or step inside six paces before its big popper kernel splits into five.',
      'Outrange its reach, or step inside 6 m before its canister shell splits mid-air into a five-pellet fan.',
    ],
  },
  {
    id: 'turret', cat: 'visitors', first: 'm2', courses: ['m2', 'm6', 'm8'], unlockCourses: ['m2'],
    role: ['Fixed Shaker · Crusty Stand', 'Static Emplacement · Suppression'],
    behavior: [
      'Bolted to piers and corners; never walks, instead raking a steady marked path across approaches.',
      'Immobile sentry post with plated casing; denies corridors with sustained suppression lanes instead of chasing.',
    ],
    abilities: [{
      name: ['Sprinkle Path', 'SUPPRESSION LANE'], mark: ['Sweeping stripe', 'Held lane'],
      desc: ['Marks a long path and sprinkles down it; the longer you linger in the stripe, the sharper it stings.', 'Projects a sustained lane that tracks slowly and ramps up intensity the longer you remain inside it.'],
    }],
    counter: [
      'Peek from behind a crate or lob servings over cover; heavy knocks crack its shaker shell.',
      'Break sight with cover or arc indirect ordnance over walls; heavy hits bypass its plated casing.',
    ],
  },
  {
    id: 'bomber', cat: 'visitors', first: 'm2', courses: ['m2', 'm3', 'm4', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m2', 'm4'],
    role: ['Arc Tosser · Back Row', 'Indirect Grenadier · Siege Lite'],
    behavior: [
      'Trots behind trays and queues, setting up quick egg tosses over low stalls and backing off when approached.',
      'Operates from behind shield walls and frontliners, arcing timed rounds over cover and relocating when rushed.',
    ],
    abilities: [{
      name: ['Three-Egg Toss', 'CLUSTER LOB'], mark: ['Clustered circles', 'Marked circles'],
      desc: ['Tosses round spots ahead of your walk on a steady beat; standing still behind a low wall will not hide you.', 'Lobs arcing rounds onto marked ground circles over low obstacles; punishes static cover play.'],
    }],
    counter: [
      'Keep strolling so every egg lands behind your heels, then rush in to make it pack up.',
      'Stay mobile so lobbed circles fall behind you; closing inside minimum range forces it to relocate.',
    ],
  },
  {
    id: 'sniper', cat: 'visitors', first: 'm2', courses: ['m2', 'm3', 'm4', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m4', 'm6'],
    role: ['Long-Table Picker · Keen Eye', 'Long-Range Lancer · Precision'],
    behavior: [
      'Perches far back — often asking a nearby Pie Guard to cover it — and hops to a new seat if you get within nine paces.',
      'Holds extreme range, calling nearby Bulwarks to screen it during wind-ups and relocating whenever you close within 9 m.',
    ],
    abilities: [{
      name: ['Narrowing Skewer', 'TRACKING RAIL LINE'], mark: ['Thinning long line', 'Tightening 42 m lane (1.25 s)'],
      desc: ['Draws a long line that narrows as it follows you, locks still briefly, and snaps straight; Head Toothpicks fan three lines.', 'Tracks and narrows for 0.9 s, locks for 0.35 s, then fires (PRIME and squad leaders project a three-beam fan).'],
    }],
    counter: [
      'Put a wall across the line or hop sideways just as the line goes thin and still.',
      'Break line of sight behind solid cover, or sidestep in the final 0.35 s lock window.',
    ],
  },
  {
    id: 'a_trapper', cat: 'visitors', first: 'm2', courses: ['m2', 'm3', 'm4', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m2'],
    role: ['Floor Setter · Sticky Snares', 'Area Controller · Snare Layer'],
    behavior: [
      'Skirts the edge of the bustle, tossing sticky tarts ahead of where your feet are heading so rushers can catch you.',
      'Keeps mid-distance while flinging predictive jaw snares along your movement vector to set up allied hits.',
    ],
    abilities: [{
      name: ['Sticky Tart Toss', 'PREDICTIVE JAW SNARE'], mark: ['Small tart on floor', 'Armed floor snare'],
      desc: ['Flings tarts onto the path ahead; stepping in one glues your shoes and stops you hopping briefly.', 'Throws armed snares ahead of your stride; contact briefly pins movement and locks out dash thrusters.'],
    }],
    counter: [
      'Tap sticky tarts from afar before stepping near them, or sweep them up with a splash.',
      'Clear armed snares at range with any rapid or area hit before crossing contested ground.',
    ],
  },
  {
    id: 'a_split', cat: 'visitors', first: 'm2', courses: ['m2', 'm4', 'm9'], unlockCourses: ['m2'],
    role: ['Two-in-One · Crusty Belly', 'Fission Bruiser · Divides on Fall'],
    behavior: [
      'Bounces straight into reach for close belly slams; when sent home, its wrapper pops open into two brisk Little Dumplings.',
      'Closes steadily for close-quarters slams; on defeat, splits into two faster Fission Shards that press the rush.',
    ],
    abilities: [{
      name: ['Belly Plop & Split', 'FISSION SLAM'], mark: ['Close circle', 'Marked slam circle'],
      desc: ['Hops onto a marked circle beside you, and leaves two smaller, quicker dumplings behind when its shell gives out.', 'Drops onto a close marked circle; divides into twin light shards when its main chassis goes down.'],
    }],
    counter: [
      'Keep a splashy serving ready for the moment it pops so both little ones go home together.',
      'Save an area blast or wide cleave for the split moment to clear both shards at once.',
    ],
  },
  {
    id: 'a_jump', cat: 'visitors', first: 'm2', courses: ['m2', 'm3', 'm5', 'm9'], unlockCourses: ['m2'],
    role: ['Wall Vaulter · High Hop', 'Vault Skirmisher · Ignores Cover'],
    behavior: [
      'Refuses to walk round stalls; crouches with tail-fins flared and vaults clean over walls right onto your table.',
      'Bypasses chokepoints and low walls entirely by vaulting overhead onto your position in flanking pairs.',
    ],
    abilities: [{
      name: ['Popcorn Vault', 'COVER VAULT'], mark: ['Landing circle', 'Landing circle'],
      desc: ['Springs high into the air and lands with a thump on a marked circle, sitting a bit dizzy on touchdown.', 'Leaps high over obstacles onto a marked impact circle, pausing briefly open as its legs absorb landing.'],
    }],
    counter: [
      'Walk out of the landing ring while it is airborne and serve it before it steadies its feet.',
      'Step clear of the impact circle mid-flight and punish its landing recovery.',
    ],
  },
  {
    id: 'charger', cat: 'visitors', first: 'm3', courses: ['m3', 'm7', 'm9'], unlockCourses: ['m3'],
    role: ['Lane Runner · Crusty Brow', 'Plated Ram · Line Breaker'],
    behavior: [
      'Travels in Stampede Parties that take turns running their stripes one after another, bracing its thick brow when worn down.',
      'Advances in Ram Packs that sequence their charges one by one; carries front plating, a 30% guard bar, and low-HP brace.',
    ],
    abilities: [{
      name: ['Bull Rush', 'HEAVY RAM LANE'], mark: ['Wide long stripe', 'Wide rush lane'],
      desc: ['Paws the floor, marks a broad stripe, and thunders down it, knocking stalls to splinters before skidding.', 'Winds up and charges down a wide marked lane, smashing cover and sitting open during its braking recovery.'],
    }],
    counter: [
      'Stand ahead of a sturdy wall, step off the stripe late, and serve its soft back while it skids.',
      'Sidestep each sequential lane, bait charges into solid walls, and punish its unplated rear.',
    ],
  },
  {
    id: 'scuttler', cat: 'visitors', first: 'm3', courses: ['m2', 'm3', 'm4', 'm5', 'm9'], unlockCourses: ['m3', 'm5'],
    role: ['Scurrying Pack · Splash-Soft', 'Ground Pack · Lane Surge'],
    behavior: [
      'Runs low along the ground in tight little packs, screening runners or darting behind your heels.',
      'Skims the ground in tight clusters ahead of Ram Packs, lining up synchronized lane rushes.',
    ],
    abilities: [{
      name: ['Crumb Line', 'PACK SURGE'], mark: ['Short pack stripe', 'Marked 11 m lane (0.8 s)'],
      desc: ['Up to eight line up shoulder to shoulder and scurry down one marked stripe together.', 'Eight skitters align at the head of a marked lane and surge down it in unison.'],
    }],
    counter: [
      'Step off the stripe and sweep the whole line away with one splashy ladle or pan.',
      'Sidestep the lane and clear the lined-up pack with a single area blast or flame cone.',
    ],
  },
  {
    id: 'a_tether', cat: 'visitors', first: 'm3', courses: ['m3', 'm4', 'm6', 'm7', 'm9'], unlockCourses: ['m3'],
    role: ['Ribbon Holder · Helper', 'Control Support · Leash Unit'],
    behavior: [
      'Stays tucked behind brawlers and pitchers, waiting to loop a chewy taffy ribbon onto you right as marked circles appear.',
      'Hangs behind frontliners and artillery, latching a tether onto you so you cannot walk clear of incoming salvos.',
    ],
    abilities: [{
      name: ['Taffy Ribbon', 'TETHER LEASH'], mark: ['Pink ribbon line', 'Tether beam'],
      desc: ['Hooks a stretchy ribbon that holds you near one spot until you hop hard, duck behind a wall, or tap the puller.', 'Latches a leash that restricts movement radius until strained by dashing, broken by cover, or interrupted by hits.'],
    }],
    counter: [
      'Hustle-hop to snap the ribbon, step behind a pillar, or send the Taffy Puller home first.',
      'Dash to snap the tether, break line of sight behind cover, or focus the Leash unit immediately.',
    ],
  },
  {
    id: 'a_miner', cat: 'visitors', first: 'm3', courses: ['m3', 'm9'], unlockCourses: ['m3'],
    role: ['Crumb Layer · Yard Setter', 'Area Denial · Sapper'],
    behavior: [
      'Trots round crates and stalls, setting down three ticking hot crumbs in a triangle around you before backing away.',
      'Skirts around cover, ringing your position with trios of timed charges to box in your footing.',
    ],
    abilities: [{
      name: ['Three Hot Crumbs', 'TIMED CHARGE RING'], mark: ['Three lit rings', 'Three timed circles'],
      desc: ['Drops three round crumbs whose rings count down together; popping any crumb early clears its ring.', 'Deploys three ticking floor charges with wide blast rings; each charge can be shot early to defuse it.'],
    }],
    counter: [
      'Tap one crumb on the way out to open a clean path, or walk clear before they chime.',
      'Pick off a single charge to open an exit lane, or clear the Sapper before it sets a second ring.',
    ],
  },
  {
    id: 'a_burrow', cat: 'visitors', first: 'm3', courses: ['m3', 'm7'], unlockCourses: ['m3'],
    role: ['Under-Floor Digger · Surprise', 'Subterranean Ambush · Borer'],
    behavior: [
      'Ducks nose-first beneath the tiles where servings cannot reach it, racing a crack toward your shoes.',
      'Submerges underground out of reach of direct fire, steering a visible ground fracture beneath your feet.',
    ],
    abilities: [{
      name: ['Truffle Pop-Up', 'BREACH ERUPTION'], mark: ['Running crack -> circle', 'Tracking crack -> eruption circle'],
      desc: ['A dusty seam chases you, stops still under a marked circle, and pops up with mud and stones.', 'Ground fracture tracks you, halts to lock an eruption circle, then surfaces with an upward slam and recovery.'],
    }],
    counter: [
      'Keep strolling while the crack chases; save your hop for the moment the crack stops, then pounce as it surfaces.',
      'Walk steadily while the fracture tracks, dash out when it stops to lock, and punish the Borer on emergence.',
    ],
  },
  {
    id: 'shield', cat: 'visitors', first: 'm4', courses: ['m4', 'm6', 'm7', 'm8', 'm9'], unlockCourses: ['m4'],
    role: ['Lid Bearer · Front Wall', 'Frontline Bulwark · Directional Shield'],
    behavior: [
      'Marches with a broad pie lid held square in front, linking trays in Pie Parades or stepping in front of Toothpicks to cover them.',
      'Advances behind a directional shield that halves straight hits while its 45% guard holds; screens Lancers and links into Shield Walls.',
    ],
    abilities: [{
      name: ['Tray Shove', 'SHIELD BASH'], mark: ['Short stripe / wedge', 'Close bash lane'],
      desc: ['Plants its feet, then swings the lid forward to bump you back — leaving its front uncovered for a moment.', 'Braces, then lunges forward with a heavy bash that knocks back — briefly opening its guard afterward.'],
    }],
    counter: [
      'Circle behind the lid, crack it with a heavy pan, or step behind a stall so its spinning cutter wheel clatters on the return.',
      'Arc blasts over the shield, flank its rear, or put cover in the return path of its hovering cutter disc.',
    ],
  },
  {
    id: 'medic', cat: 'visitors', first: 'm4', courses: ['m4', 'm6', 'm8', 'm9'], unlockCourses: ['m4'],
    role: ['Tea Mender · Back-Row Care', 'Repair Support · Priority'],
    behavior: [
      'Glides behind sturdy regulars with a warm teapot ribbon, topping up scuffed friends and backing away whenever you look at it.',
      'Hovers behind armored squadmates, channeling repair beams into worn allies and falling back when pressured.',
    ],
    abilities: [{
      name: ['Warm Refill', 'REPAIR TETHER'], mark: ['Green tea ribbon', 'Repair beam'],
      desc: ['Holds a visible green ribbon on a nearby regular, steadily mending its shell until interrupted or sent home.', 'Maintains a visible repair link on worn allies; undoes chip pressure unless broken by cover or removal.'],
    }],
    counter: [
      'Always send the Tea Lady home first — her own shell is thin once you step past her minders.',
      'Top priority in any squad: light unplated chassis goes down quickly once you flank past its guards.',
    ],
  },
  {
    id: 'a_hook', cat: 'visitors', first: 'm4', courses: ['m4', 'm6'], unlockCourses: ['m4'],
    role: ['Line Puller · Crusty Treads', 'Plated Grapnel · Forced Pull'],
    behavior: [
      'Rolls up on sturdy treads with a crane hook over one shoulder, looking to reel you out from behind cover into its friends.',
      'Advances on plated treads with a 25% guard bar, aiming to yank you out of cover into close range of its squad.',
    ],
    abilities: [{
      name: ['Noodle Reel', 'GRAPNEL & CLEAVE'], mark: ['Long hook stripe -> wedge', 'Grapnel lane -> close cone'],
      desc: ['Casts a hook down a marked stripe; if it catches your apron, it reels you straight into a wide close swing.', 'Launches a hook down a marked lane; on hit, drags you directly to its front and follows with a close cleave.'],
    }],
    counter: [
      'Step sideways off the hook stripe or keep a pillar in the way, then circle its slow treads.',
      'Sidestep the grapnel lane or keep solid cover between you, then flank its slow-turning tread hull.',
    ],
  },
  {
    id: 'a_wall', cat: 'visitors', first: 'm4', courses: ['m4', 'm6', 'm8'], unlockCourses: ['m4'],
    role: ['Linked Pair · Wide Tray', 'Linked Phalanx Pair · Shared Shield'],
    behavior: [
      'Always arrives as twins carrying a shared counter-slab between them that stops straight servings across the whole span.',
      'Deploys as a linked pair projecting a barrier between them that blocks direct fire across the entire span.',
    ],
    abilities: [{
      name: ['Twin Counter Push', 'PHALANX SWEEP'], mark: ['Broad shared stripe', 'Wide linked push lane'],
      desc: ['Both twins brace and march forward down a wide marked path, shoving everything out of the aisle.', 'Both units lock step and shove down a wide marked lane; dropping either twin immediately staggers the survivor.'],
    }],
    counter: [
      'Focus everything on ONE twin — the moment one goes home, the link snaps and the other wobbles wide open.',
      'Focus fire on a single twin via flanks or lobs: dropping one breaks the link and stuns its partner.',
    ],
  },
];
