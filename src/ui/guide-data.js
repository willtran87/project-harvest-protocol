// @ts-check
// Field guide and newcomer tips: how to beat each thing you can meet, in the words of each layer ([market, war]).
// Shown in the pause menu for everything already met, and as a one-line tip the first time a newcomer is introduced.
import { CAPTION } from '../core/audio.js';
export const GUIDE = {
  drone: ['Flits about and pecks. One good serving settles it.', 'Fast and fragile. Lead it; one burst drops it.'],
  grunt: ['Crouches for a marked lunge, then swings wide up close. Step aside and pounce while it catches its breath.', 'Lunges down a marked lane into a heavy close cleave. Sidestep the lunge and punish the recovery.'],
  flak: ['Rushes close for a wide marked fan. Back off or go round.', 'Closes in and fires a marked cone. Stay outside its reach or flank.'],
  roller: ['Rolls straight at you down a marked lane. Step aside late.', 'Rolls down a marked lane and bursts. Sidestep at the last moment.'],
  sniper: ['A marked line that follows you and narrows. Step off it at the last moment, or put something solid in the way. Get close and it finds another seat.', 'Aim line that tracks you and tightens, then locks. Sidestep after the lock or break the line with cover. Close in and it relocates.'],
  heavy: ['Slow, crusty in front, big marked circles. One big helping cracks the crust; the back is soft.', 'Slow and plated with large marked barrages. Heavy hits crack it; its back is soft.'],
  mortar: ['Sets up a little stand, then ladles onto a dashed ring, plop after plop. Walk out of the ring; get close and it packs up.', 'Deploys, then shells a dashed area on a rhythm. Leave the area or get under a roof; close in and it has to pack up and move.'],
  turret: ['Stays put and sprinkles a marked path that stings more the longer you stand in it. Step off the path, or come at it from behind something.', 'Fixed emplacement. Its suppression lane hurts more the longer you stand in it and follows slowly: leave the lane or use cover.'],
  shield: ['Holds a big lid in front. Go round, toss over the top, or wear the lid off.', 'Front shield halves straight shots while its guard holds. Flank, lob over, or break it.'],
  bomber: ['Tosses eggs onto marked spots. Keep walking.', 'Arcs grenades onto marked circles. Never stand still near one.'],
  flamer: ['Breathes a warm marked fan up close. Keep your distance.', 'Short marked cone of flame. Stay out of reach and it is harmless.'],
  medic: ['Tops up its friends. Send it home first.', 'Repairs nearby frames. Remove it first.'],
  charger: ['Paws the ground, then runs a marked lane. Let it pass, then pounce.', 'Winds up, then rams down a marked lane. Dodge sideways and punish the recovery.'],
  blinker: ['Pops up beside you, then a marked ring. Hop out when it lands.', 'Teleports in and detonates a marked ring. Dash out on arrival.'],
  carrier: ['Lets out sprinkles that get in the way for its friends. Send the hen home and they scatter.', 'Its swarm screens its squad, gets behind you, or mobs you in cover. Drop the carrier and the swarm scatters.'],
  elite: ['Chains two big marked moves. Dodge the first and the second is easy.', 'Chains two marked attacks. Dodge the first; the second follows the same line.'],
  warden: ['Huge and hot. Its marked fan is slow: walk round the back.', 'Massive marked cone and shells. Circle behind it during the wind-up.'],
  swarm: ['A drifting cloud that gathers over a circle. Sweep them up together.', 'Drifting cloud that gathers on a marked circle. Area effects clear it.'],
  scuttler: ['A little pack that lines up and scurries down a lane. Step off it.', 'Pack that lines up and surges down a marked lane. Sidestep; sweep them.'],
  hopper: ['Hops about, then several land on one marked spot. Do not be there.', 'Leapers that drop together on a marked circle. Move, then clear them.'],
  a_split: ['Slams a marked circle; splits into two little ones when sent home.', 'Slam circle; divides into two smaller frames when dropped. Save an area effect.'],
  a_brawl: ['Rushes in and swings wide, then brings the mallet down on a marked circle. Step round the chop and pounce.', 'Sprints in for a wide cleave followed by an overhead slam. Sidestep the slam and punish the recovery.'],
  a_trapper: ['Tosses sticky tarts ahead of where you walk. Step in one and you cannot hop for a moment; pop them early.', 'Throws jaw snares ahead of your path. Stepping on one pins you briefly and jams thrusters; clear them from range.'],
  a_laser: ['Sweeps bright beams across marked lanes. Step behind cover or slip through as they cross.', 'Projects telegraphed prism lances and scissor-sweep beams. Break line of sight or dash past the sweep.'],
  a_lobber: ['Arcs custard onto a ring of marked circles with one gap left open. Walk out through the gap.', 'Lobs telegraphed shell fans and ring-cage barrages over cover. Exit through the open gap before impact.'],
  a_jump: ['Leaps over cover onto a marked circle. It is dizzy after it lands.', 'Vaults cover onto a marked circle. Open for a moment after landing.'],
  a_miner: ['Lays three ticking crumbs. Pop one or walk out.', 'Lays three timed charges. Shoot a charge to defuse it, or leave.'],
  a_burrow: ['A crack runs along the ground to you. Move when it stops.', 'Burrows; a crack tracks you, stops, then erupts. Move when it stops.'],
  a_hook: ['Throws a line down a marked lane and reels you in. Step off the lane.', 'Grapnel down a marked lane, then a sweep. Sidestep or break line of sight.'],
  a_wall: ['Two with one big tray between them. Go round; send one home and the other wobbles.', 'Linked pair, shielded in front. Flank them; drop one and the other is stunned.'],
  a_spot: ['Rings a bell over your head; something lands there. While it can see you the ladles find you faster. Shoo it away first, or duck out of its sight.', 'Marks you for a strike from above, and while it has sight you are painted: siege salvos come faster and closer. Stop the drone or break its line of sight.'],
  a_jam: ['Steams up a patch of the little map. The kettle is somewhere in the steam.', 'Jams a patch of the minimap. The emitter is inside the patch: find it and stop it.'],
  a_decoy: ['Draws pretend circles. The faint, flickering ones are only for show.', 'Projects false marks: hollow, flickering, and nothing lands. Stop the drone and they go.'],
  a_tether: ['Holds you on a ribbon. Dash, hide, or give it a nudge.', 'Leashes you in place. Dash, break line of sight, or hurt it to snap the leash.'],
  a_hazard: ['Knocks things over and leaves a sticky patch. Leave the circle and the patch.', 'Breaks scenery near you and leaves a burning patch. Leave both.'],
  a_stalk: ['Only a shimmer until it pops out behind you. Any tap shows it.', 'Cloaked: watch for the shimmer. Any hit reveals it for a few seconds.'],
  a_lull: ['A sleepy tune that slows you. Walk out, or tap the music box.', 'Slow field. Leave it, or hit the emitter to silence it.'],
  a_conduct: ['Keeps the others in time. Send it home and they all stumble.', 'Speeds up nearby frames. Stop it first: the rest are stunned.'],
  a_relink: ['Wakes its friends back up. Give it a nudge while it hums.', 'Clears stuns and revives small machines. A solid hit breaks its channel.'],
  v_carrier: ['Brings a table of guests. Stop it before it parks.', 'Unloads a squad. Stop it before the ramp drops and the squad never arrives.'],
  v_crawler: ['Plated in front, soft behind. Tip a wheel from the side.', 'Front takes little, rear takes extra. Side hits throw a track.'],
  v_relay: ['Its tall horn peps the others up. Knock the horn off.', 'Mast buffs nearby frames. Shoot the mast off: they are stunned.'],
  v_harvest: ['Tidies up before you can. Stop it and it hands everything back.', 'Collects remains and survivors. Stop it and it returns them.'],
  v_bike: ['A pack that circles and throws a line. Step off the lane.', 'Circles you, drops timed charges, throws a line. Sidestep; pop the charges.'],
  v_gunship: ['Floats over along a marked lane. Step out; aim up at its fans.', 'Strafes a marked lane. Leave it; bring it down and it becomes cover.'],
  v_ram: ['Runs a marked lane very fast. Let it meet a wall.', 'Charges a marked lane. Bait it into a wall: stunned and exposed.'],
  v_van: ['Hums, then pours out little ones. Bump it while it hums.', 'Charges up, then releases swarm. Hit it during the charge to jam it.'],
};
// Armour, in plain words ([market, war]); the numbers are ARMOUR in src/data/tough.js and these lines are checked against
// them by tests/balance-sim.mjs. Shown at the foot of the field guide; ARMOUR_WORDS is what a weapon's card says.
// Ground marks (game/marks.js): [mark kind, shape, [market, war]]. The field guide draws each with its colour and shape.
export const GUIDE_MARKS = [
  ['goal', 'ring', ['Gold ring: the order you are on. Mind the stall in it, head for the next stall, or carry the parcel into it.', 'GOLD RING: MAIN OBJECTIVE. HOLD POINT, NEXT SECTOR, CARGO DROP OR CONVOY DESTINATION.']],
  ['goal', 'star', ['Gold star at the screen edge and on the little map: which way the order is, and how far.', 'GOLD STAR, SCREEN EDGE AND MINIMAP: BEARING AND RANGE TO THE OBJECTIVE.']],
  ['side', 'ring', ['Lilac ring and outlined star: a side order. Worth a detour for extra coins.', 'VIOLET RING AND OUTLINED STAR: SIDE TASK. OPTIONAL, PAID ON COMPLETION.']],
  ['threat', 'ring', ['Pink pulse or a ring going red: a visitor is up to something. A held stall with red edges has company in it.', 'RED PULSE OR A RING TURNED RED: HOSTILE ACTION. A RED HOLD POINT IS CONTESTED.']],
  ['hazard', 'ring', ['Orange ring: a spot that trips or burns. Step round it.', 'ORANGE RING: HAZARD ON THE GROUND. AVOID.']],
  ['neutral', 'diamond', ['Blue diamond overhead: on nobody\'s side. Leave it be or use it.', 'GREY DIAMOND OVERHEAD: NEUTRAL. NOT A TARGET UNLESS YOU MAKE IT ONE.']],
];
// Things to pick up (game/pickart.js models): [id, [market name, war name], [market line, war line], [market icon, war icon]].
// The icons are small drawings of the same models, for the field guide.
const PI_ = (body) => `<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">${body}</svg>`;
export const GUIDE_ITEMS = [
  ['coin', ['Coins', 'SCRAP'], ['Gold coins tumble out of whatever you send home. Walk near and they roll to you.', 'SCRAP FLIES FROM WRECKS. GET CLOSE AND IT IS PULLED IN.'],
    [PI_('<circle cx="12" cy="12" r="8" fill="#ffd040" stroke="#b8860b" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="#b8860b"/>'), PI_('<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="#9fb0a8" stroke="#46524c" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#2c3036"/>')]],
  ['mend', ['Repair lunchbox', 'REPAIR KIT'], ['A mint lunch tin with a heart on the lid. Walk over it: your shell mends by a fifth.', 'GREY CASE, GREEN CROSS. RESTORES 20% HULL ON CONTACT.'],
    [PI_('<rect x="3" y="9" width="18" height="11" rx="2" fill="#7fd3a0"/><rect x="2" y="6" width="20" height="5" rx="1.5" fill="#fffbe8" stroke="#c8b89a"/><path d="M12 10.5l-3-2.6a1.7 1.7 0 0 1 3-1.3 1.7 1.7 0 0 1 3 1.3z" fill="#e23a4e"/><path d="M9 6a3 3 0 0 1 6 0" fill="none" stroke="#fff" stroke-width="1.6"/>'), PI_('<rect x="3" y="7" width="18" height="13" rx="1.5" fill="#c4c8c4"/><rect x="3" y="12" width="18" height="1.6" fill="#3a4048"/><rect x="10.4" y="8.5" width="3.2" height="10" fill="#4affc8"/><rect x="7" y="11.9" width="10" height="3.2" fill="#4affc8"/><path d="M9 7V5h6v2" fill="none" stroke="#2a2e30" stroke-width="1.6"/>')]],
  ['rapid', ['Espresso to go', 'AMMO CAN'], ['A takeaway coffee. Fills your pep and quickens your utensils for a few seconds.', 'OLIVE CAN, YELLOW BAND, ROUNDS ON TOP. ENERGY FULL AND FIRE RATE UP FOR 6 S.'],
    [PI_('<path d="M6 7h12l-1.8 14H7.8z" fill="#fffbe8" stroke="#c8b89a"/><path d="M6.7 11h10.6l-.5 4.5H7.3z" fill="#a0683a"/><rect x="5" y="4.5" width="14" height="3" rx="1" fill="#4a3226"/><path d="M11 3c-1-1 1-2 0-3" stroke="#bbb" fill="none"/>'), PI_('<rect x="4" y="9" width="16" height="12" rx="1" fill="#4a5236"/><rect x="4" y="12" width="16" height="2.4" fill="#e8c040"/><g fill="#d8b040"><rect x="6" y="3" width="2" height="6"/><rect x="9.3" y="3" width="2" height="6"/><rect x="12.7" y="3" width="2" height="6"/><rect x="16" y="3" width="2" height="6"/></g>')]],
  ['cool', ['Ice-cream cone', 'COOLANT CANISTER'], ['An ice-cream cone. Cools you right down and keeps you cool for a few seconds.', 'STEEL CANISTER, CYAN BAND. CLEARS ALL HEAT AND HOLDS IT DOWN FOR 6 S.'],
    [PI_('<path d="M7.5 11h9L12 22z" fill="#e0a860" stroke="#c88a48"/><circle cx="12" cy="9" r="5" fill="#9fdcff"/><circle cx="12.5" cy="5" r="3.2" fill="#fffbe8"/>'), PI_('<rect x="7" y="6" width="10" height="15" rx="3" fill="#8a929c"/><rect x="7" y="12" width="10" height="3" fill="#4ad8ff"/><rect x="9" y="3" width="6" height="3" fill="#3a4048"/><ellipse cx="12" cy="3" rx="4" ry="1.2" fill="none" stroke="#d0d8e0"/>')]],
  ['recipe', ['Recipe ingredients', 'DATA DRIVES'], ['A tomato, a lemon, garlic, a mushroom and a carrot sit about the market on little saucers. Find all five for a bonus.', 'FIVE DATA DRIVES ON HEX PADS ACROSS THE SECTOR. RECOVER ALL FIVE FOR A CACHE.'],
    [PI_('<circle cx="12" cy="14" r="7.5" fill="#d8442f"/><path d="M12 6l1.5 2.5L16 8l-2 2 1 2.5-3-1.4-3 1.4 1-2.5-2-2 2.5.5z" fill="#4f9a3a"/>'), PI_('<rect x="7" y="3" width="10" height="17" rx="1" fill="#3a4048"/><rect x="14.5" y="5" width="1.4" height="12" fill="#4ad8ff"/><rect x="8.5" y="20" width="7" height="2" fill="#d8b040"/>')]],
  ['secret', ['Secret ingredients', 'DATA SHARDS'], ['A spice jar, a garlic bulb and a cheese wedge, hidden for a side order. Each has a lilac ring round it.', 'THREE DATA SHARDS FOR A SIDE TASK, EACH INSIDE A VIOLET MARKER RING.'],
    [PI_('<rect x="6.5" y="7" width="11" height="14" rx="2" fill="#dff4ff" stroke="#7a94a8"/><rect x="7.5" y="12" width="9" height="8" fill="#c0502a"/><rect x="6.5" y="11" width="11" height="4" fill="#fffbe8"/><rect x="6" y="3.5" width="12" height="3.5" rx="1" fill="#8a5a34"/>'), PI_('<rect x="7" y="3" width="10" height="17" rx="1" fill="#3a4048"/><rect x="14.5" y="5" width="1.4" height="12" fill="#4ad8ff"/><rect x="8.5" y="20" width="7" height="2" fill="#d8b040"/>')]],
];
export const GUIDE_ARMOUR = [
  ['Crusty visitors are firm in front and soft behind. Go round.', 'Plated frames take less in front and much more in the back. Flank them.'],
  ['Quick little servings barely dent a crust. One big helping cracks it.', 'Rapid light shots do little to plating. Heavy single hits and blades crack it.'],
  ['A lid stops what comes straight at it. Lobbed and splashy servings go round.', 'A shield stops straight shots at its front. Blasts and lobbed shells go round it.'],
  ['Little crowds are swept up by anything splashy.', 'Swarm takes half again from area hits.'],
  ['The thin blue strip is its crust. Empty it and the visitor wobbles and is wide open for a moment; leave it alone and the crust comes back.', 'The thin blue strip is its guard. Break it: the frame staggers and takes extra for a moment. Leave it alone and the guard returns.'],
  ['Nothing shrugs off a serving completely: at worst about half lands.', 'Nothing is immune: the worst case is about half damage.'],
];
export const ARMOUR_WORDS = {
  rapid: { good: ['Small and thin-shelled', 'Light frames, swarm'], weak: ['Crusty ones', 'Plating'] },
  heavy: { good: ['Crusts and crusty ones', 'Plating, guards'], weak: null },
  area: { good: ['Little crowds; goes round lids', 'Swarm; goes round shields'], weak: null },
  flame: { good: ['Little crowds', 'Swarm'], weak: null }, // an area hit that a lid still stops (armour.js)
  beam: { good: ['Thin-shelled ones', 'Light frames'], weak: ['Crusty ones', 'Plating'] },
  '': { good: ['Anything, evenly', 'Even against all'], weak: null },
};
// Twists a visitor can carry, shown by one bold marker.
export const GUIDE_MODS = {
  armoured: ['A lid held in front. Go round the back.', 'Front plate. Hit from behind, or break it with a heavy hit.'],
  fast: ['Glowing fins: quick, but tires easily.', 'Glowing fins: faster, less sturdy.'],
  volatile: ['A cherry on top: it pops a moment after it goes home. Step back.', 'Red beacon: bursts a second after it drops. Back off.'],
  shielded: ['A bubble that soaks one serving. One big helping pops it.', 'Bubble soaks small hits. One big hit bursts it.'],
  regen: ['A plus sign: it mends when left alone. Keep at it.', 'Plus sign: repairs when not being hit. Keep pressure on.'],
};
// Things the first-steps prompts never covered: shown once each, at the moment they first matter.
export const MOMENTS = {
  tele: ['Marked ground means something is about to land there. Step off it.', 'MARKED GROUND IS ABOUT TO BE HIT. GET OFF IT.'],
  interact: ['Something here can be used.', 'THIS CAN BE USED.'],
  pods: ['New arrivals are still under their cloche while they unpack: servings slide off until they are ready, and they cannot serve back either. Use the moment to get set, or pop their hamper on the way down.', 'ARRIVALS ARE SHIELDED UNTIL THEY CAN ACT AND CANNOT FIRE MEANWHILE. REPOSITION, OR SHOOT PODS AND CRAFT DOWN IN THE AIR.'],
  mods: ['A visitor with a marker has a twist. The guide in the pause menu says what.', 'A MARKED FRAME HAS A MODIFIER. SEE THE FIELD GUIDE IN THE PAUSE MENU.'],
  vehicle: ['Carts and vans have a soft spot. Try the side or the back.', 'VEHICLES HAVE WEAK POINTS. TRY THE SIDE OR THE REAR.'],
  supply: ['Running low? Tabs can send a hamper.', 'HULL LOW. CALL A RESUPPLY DROP.'],
  survivor: ['Someone is napping where they fell. Walk over to see them safe.', 'A PILOT IS LYING OUT. WALK OVER THEM TO RECOVER THEM.'],
  ride: ['You are aboard. The same button lets you off.', 'MOUNTED. THE SAME BUTTON DISMOUNTS.'],
  map: ['The little map can grow.', 'THE MINIMAP CAN BE ENLARGED.'],
};
// Captions for sounds that carry information (shown when captions are on). Unified with audio.js CAPTION.
export const CAPTIONS = CAPTION;
// Short help shown on the defeat screen.
export const TIPS = [
  ['Marked ground is the big trouble. Watching the floor helps more than anything.', 'MOST DAMAGE COMES FROM MARKED GROUND. WATCH THE FLOOR.'],
  ['Hustling through a marked lane is safer than walking out of it.', 'DASH ACROSS A MARKED LANE RATHER THAN WALKING OUT OF IT.'],
  ['New arrivals sit under a cloche until they are ready. Get set while they unpack, or pop their hamper on the way down.', 'ARRIVALS ARE SHIELDED UNTIL THEY CAN ACT. USE THE TIME TO REPOSITION, OR SHOOT THEM DOWN IN THE AIR.'],
  ['A repair lunchbox (a mint tin with a heart) appears when a post is cleared, and Tabs can send a hamper twice.', 'CLEARED POSTS DROP A REPAIR KIT (GREEN CROSS). TWO RESUPPLY CALLS PER SORTIE.'],
  ['The gentler setting has fewer visitors at once.', 'A LOWER DIFFICULTY ALSO LOWERS HOW MANY FRAMES ARRIVE AT ONCE.'],
];
