// Field guide and newcomer tips: how to beat each thing you can meet, in the words of each layer ([market, war]).
// Shown in the pause menu for everything already met, and as a one-line tip the first time a newcomer is introduced.
export const GUIDE = {
  drone: ['Flits about and pecks. One good serving settles it.', 'Fast and fragile. Lead it; one burst drops it.'],
  grunt: ['Lines up a marked lane, then lobs three. Step off the lane.', 'Marks a lane, then fires three heavy slugs down it. Sidestep the lane.'],
  flak: ['Rushes close for a wide marked fan. Back off or go round.', 'Closes in and fires a marked cone. Stay outside its reach or flank.'],
  roller: ['Rolls straight at you down a marked lane. Step aside late.', 'Rolls down a marked lane and bursts. Sidestep at the last moment.'],
  sniper: ['A thin marked line across the square. Do not stand on the line.', 'Long marked beam with a slow wind-up. Break the line or dash through.'],
  heavy: ['Slow, sturdy, big marked circles. Keep moving and nibble away.', 'Slow and armoured with large marked barrages. Keep moving; wear it down.'],
  mortar: ['Drops marked circles from far away. Walk out; then go and visit it.', 'Lobs shells onto marked circles from range. Leave the circle, then close in.'],
  turret: ['Stays put and watches one way. Come at it from the side.', 'Fixed emplacement. Approach from outside its arc.'],
  shield: ['Holds a big lid in front. Get round behind it.', 'Front plate stops nearly everything. Hit it from the side or rear.'],
  bomber: ['Tosses eggs onto marked spots. Keep walking.', 'Arcs grenades onto marked circles. Never stand still near one.'],
  flamer: ['Breathes a warm marked fan up close. Keep your distance.', 'Short marked cone of flame. Stay out of reach and it is harmless.'],
  medic: ['Tops up its friends. Send it home first.', 'Repairs nearby frames. Remove it first.'],
  charger: ['Paws the ground, then runs a marked lane. Let it pass, then pounce.', 'Winds up, then rams down a marked lane. Dodge sideways and punish the recovery.'],
  blinker: ['Pops up beside you, then a marked ring. Hop out when it lands.', 'Teleports in and detonates a marked ring. Dash out on arrival.'],
  carrier: ['Hatches fruit flies while it lives. Go for the hen.', 'Launches drones until it is stopped. Prioritise it.'],
  elite: ['Chains two big marked moves. Dodge the first and the second is easy.', 'Chains two marked attacks. Dodge the first; the second follows the same line.'],
  warden: ['Huge and hot. Its marked fan is slow: walk round the back.', 'Massive marked cone and shells. Circle behind it during the wind-up.'],
  swarm: ['A drifting cloud that gathers over a circle. Sweep them up together.', 'Drifting cloud that gathers on a marked circle. Area effects clear it.'],
  scuttler: ['A little pack that lines up and scurries down a lane. Step off it.', 'Pack that lines up and surges down a marked lane. Sidestep; sweep them.'],
  hopper: ['Hops about, then several land on one marked spot. Do not be there.', 'Leapers that drop together on a marked circle. Move, then clear them.'],
  a_split: ['Slams a marked circle; splits into two little ones when sent home.', 'Slam circle; divides into two smaller frames when dropped. Save an area effect.'],
  a_jump: ['Leaps over cover onto a marked circle. It is dizzy after it lands.', 'Vaults cover onto a marked circle. Open for a moment after landing.'],
  a_miner: ['Lays three ticking crumbs. Pop one or walk out.', 'Lays three timed charges. Shoot a charge to defuse it, or leave.'],
  a_burrow: ['A crack runs along the ground to you. Move when it stops.', 'Burrows; a crack tracks you, stops, then erupts. Move when it stops.'],
  a_hook: ['Throws a line down a marked lane and reels you in. Step off the lane.', 'Grapnel down a marked lane, then a sweep. Sidestep or break line of sight.'],
  a_wall: ['Two with one big tray between them. Go round; send one home and the other wobbles.', 'Linked pair, shielded in front. Flank them; drop one and the other is stunned.'],
  a_spot: ['Rings a bell over your head; something lands there. Shoo it away first.', 'Marks you for a strike from above. Stop the drone and the strike never lands.'],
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
  pods: ['New arrivals are dizzy while they unpack. Greet them now.', 'ARRIVALS ARE STUNNED WHILE THEY UNFOLD AND TAKE EXTRA. HIT THEM NOW.'],
  mods: ['A visitor with a marker has a twist. The guide in the pause menu says what.', 'A MARKED FRAME HAS A MODIFIER. SEE THE FIELD GUIDE IN THE PAUSE MENU.'],
  vehicle: ['Carts and vans have a soft spot. Try the side or the back.', 'VEHICLES HAVE WEAK POINTS. TRY THE SIDE OR THE REAR.'],
  supply: ['Running low? Tabs can send a hamper.', 'HULL LOW. CALL A RESUPPLY DROP.'],
  survivor: ['Someone is napping where they fell. Walk over to see them safe.', 'A PILOT IS LYING OUT. WALK OVER THEM TO RECOVER THEM.'],
  ride: ['You are aboard. The same button lets you off.', 'MOUNTED. THE SAME BUTTON DISMOUNTS.'],
  map: ['The little map can grow.', 'THE MINIMAP CAN BE ENLARGED.'],
};
// Captions for sounds that carry information (shown when captions are on). Keyed by audio cue name.
export const CAPTIONS = {
  alarm: ['A bell rings', 'ALARM'], rumble: ['A deep rumble', 'RUMBLE'], explode: ['A loud pop', 'BLAST'], chime: ['A chime', 'CHIME'],
  drop: ['Something whistles down', 'INCOMING DROP'], land: ['A heavy thump', 'IMPACT'], beep: ['A beep', 'BEEP'], glitch: ['The picture crackles', 'SIGNAL GLITCH'],
  hurt: ['Ouch', 'HULL HIT'], vent: ['A long hiss', 'VENTING'], coin: ['Coins clink', 'SALVAGE'], tabs: ['Tabs speaks', 'T.A.B.S.'],
};
// Short help shown on the defeat screen.
export const TIPS = [
  ['Marked ground is the big trouble. Watching the floor helps more than anything.', 'MOST DAMAGE COMES FROM MARKED GROUND. WATCH THE FLOOR.'],
  ['Hustling through a marked lane is safer than walking out of it.', 'DASH ACROSS A MARKED LANE RATHER THAN WALKING OUT OF IT.'],
  ['New arrivals are dizzy for a moment. That is the time to greet them.', 'ARRIVALS ARE STUNNED WHILE THEY UNFOLD. FOCUS THEM.'],
  ['Mend orbs appear when a post is cleared, and Tabs can send a hamper twice.', 'CLEARED POSTS DROP REPAIRS. TWO RESUPPLY CALLS PER SORTIE.'],
  ['The gentler setting has fewer visitors at once.', 'A LOWER DIFFICULTY ALSO LOWERS HOW MANY FRAMES ARRIVE AT ONCE.'],
];
