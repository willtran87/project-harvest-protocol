// @ts-check
// Story beats. s = speaker, m = mood (drives the portrait and text blip), t = text.
// t is a string, or [market, war] where the two skins need different words (the interface picks by the current layer).
// Sequel to the first game: the Neural Overmind is gone, the Ark is open, and Tabs (honest now) has found a second
// hivemind, the Chorus, which keeps food animals asleep in a pleasant market dream called the Long Table.
//
// Canon this script holds to (change here first, then the lines):
// - Tabs never lies. In missions 1-4 he reports what the market layer shows him, and it shows every sleeper waking.
//   He is fooled along with the player. At mission 5 they both learn that about one in five wake: the Chorus runs a
//   pilot until there is nothing left to run. From then on he counts only what he has checked by hand.
// - One group of forty-one hatchlings. They are the nursery from the last war, and they are the middle of the Chorus.
//   Mission 7 carries them out asleep, still linked. Mission 9 is where Tabs finds out that the ones on the hauler
//   are the first forty-one signatures in the lattice. Mission 10 lets them wake.
// - After mission 5 the market layer is still there to look at: the dream, kept on purpose, as a rest. Tabs says so.
// - The wingmate is Line 22, the sous chef from mission 4, one of the one in five. It volunteers in the mission 6
//   briefing, because it is on your wing in mission 6 itself (game/allies.js WING.from).
// - STORY_VERSION goes up when the story changes enough that a returning player should see it again (core/save.js).
export const STORY_VERSION = 2;

const T = (m, t) => ({ s: 'Tabs', m, t });
const TB = (m, t) => ({ s: 'T.A.B.S.', m, t });
const Y = (m, t) => ({ s: 'You', m, t });
const S = (t) => ({ s: 'SYSTEM', m: 'glitch', t });
const C = (t) => ({ s: 'The Chorus', m: 'bright', t });
const L = (m, t) => ({ s: 'Line 22', m, t }); // the wingmate

export const STORY = {
  intro: { title: ['Opening Shift', 'Opening Shift'], beats: [
    T('bright', 'Good morning, volunteer! You are awake, you are strapped in, and I have not lied to you once today. I intend to keep the streak.'),
    Y('concerned', 'The Overmind is gone. The doors are open. Why am I back in a frame?'),
    T('concerned', 'Because I found a second one. Not a second Overmind. Something quieter. It calls itself the Chorus, and it is keeping several hundred of your people in Larder Nine, the sealed half of the Ark.'),
    Y('shock', 'Keeping them how?'),
    T('bright', 'Comfortably. That is the difficulty. Everyone it holds is dreaming the same dream: a market that never closes and a table with a seat for everyone. They call it the Long Table.'),
    Y('skeptical', 'And they fly war frames in their sleep.'),
    T('overconfident', 'They believe they are waiting tables. Once you are inside its signal you will see the dream too. Stalls. Bunting. Soup. I cannot switch that off for you from here, and I see it the same way you do: my eyes in there are its eyes.'),
    Y('concerned', 'Then how do I know what is real?'),
    T('bright', 'I will tell you everything I know, every time. And I will tell you in market words, because the Chorus listens to everything said inside its dream, and nobody looks twice at the catering.'),
    Y('skeptical', 'So I am a caterer.'),
    T('bright', 'You are a volunteer wearing a caterer. When I say "leftovers", I mean a sleeper in a held frame. When I say "send them home", I mean break the frame. Every feed I have shows the sleeper waking when it goes down.'),
    Y('resolved', 'Break the frame, the pilot wakes. Then let us go and wake them.'),
    T('bright', 'Harvest Protocol used to mean recovering biomass. That was the last war: the Overmind, a year ago, and me on the wrong side of it. I have rewritten the definition. It now means bringing them back. Shall we open?'),
  ] },
  m1: { title: ['Course 1 // Breakfast Rush', 'Wave 1 // Ration Patio Sweep'], beats: [
    T('bright', 'First order! The breakfast patio. You are inside the signal now, so tell me what you see.'),
    Y('concerned', 'A patio. Checked cloths. It smells like toast. Tabs, it is really nice here.'),
    T('concerned', 'It is. That is how it works. The ones coming to greet you are sleepers in armed frames, and they think you are a rude guest.'),
    T('overconfident', 'Left click for the left utensil, right click for the right. Space to hustle, F for your driver\'s trick, Q and E for the packs on your back. If your mitts get too spicy, press R and breathe. And when the floor lights up, step off it: that is somebody winding up.'),
    Y('concerned', 'Does it hurt them? When I break the frame?'),
    T('bright', 'It ends their shift. I watch each one wake on my feed: cross, confused and alive. I will count every one for you. Serve!'),
  ] },
  // --- short scenes back in the kitchen after a first clear. Before the dream breaks, each one lets a little more of the real Ark through. ---
  m1_post: { title: ['After Breakfast', 'Wave 1 // Debrief'], beats: [
    T('bright', 'Lovely first shift. Every sleeper on that patio is awake on my feed, and there are some very rude remarks on the open channel. I have saved them for you.'),
    Y('concerned', 'One of them dropped this. In there it was a coin. It is still warm and it is humming.'),
    T('overconfident', 'That is frame scrap. Inside the dream I will call it tips, and we will both know better. Spend it in the pantry: I can build real parts from it.'),
    Y('skeptical', 'The pantry is real?'),
    T('bright', 'The pantry is a machine shop with a nice name. I did not say I had stopped being me. I said I had stopped lying.'),
  ] },
  m2_post: { title: ['After the Fish Market', 'Wave 2 // Debrief'], beats: [
    Y('concerned', 'When I set the last crate down, the rain stopped. Not slowed. Stopped, in mid-air, for about a second.'),
    T('concerned', 'You saw the dream skip. The Chorus had to think about you, and it only has so much attention.'),
    Y('concerned', 'And somebody spoke. Not you. It was kind. It said my seat was being kept warm.'),
    C('There is no need to carry things, dear. Sit. Somebody will bring it to you.'),
    T('glitch', 'That is it. That is the Chorus. It says "we" and it means everyone it is holding at once.'),
    S('LARDER NINE // UPLINK 2 OF 3 RESTORED // FEED REPORTS SLEEPERS WAKING // SIGNAL ATTENTION RISING'),
    Y('skeptical', 'It did not sound like a monster.'),
    T('concerned', 'It is not one. Correction: I do not yet know what it is. Rest your mitts, and do not sit down when it asks.'),
  ] },
  m3_post: { title: ['After the Festival', 'Wave 3 // Debrief'], beats: [
    Y('concerned', 'The lanterns. For a moment they were not lanterns. They were lights on a wall, counting something.'),
    T('bright', 'Checkpoint beacons. You are starting to see through it at the edges. That is good, and it will give you headaches.'),
    Y('concerned', 'The crowd did not go home, Tabs. They just stopped where I left them.'),
    T('concerned', 'My feed has them waking. It says it takes a minute. I have people going in behind you with blankets, and I mean actual people with actual blankets. None of them has reported back yet. It is a long walk.'),
    S('CHECKPOINTS HELD 3 OF 3 // FEED REPORTS SLEEPERS WAKING // DREAM INTEGRITY FALLING'),
    C('You stood so still for us. You would be so good at staying.'),
    Y('shock', 'It was watching the whole time.'),
    T('glitch', 'It watches everything in there. That is why I talk about soup.'),
  ] },
  m4_post: { title: ['After the Inspection', 'Wave 4 // Debrief'], beats: [
    Y('concerned', 'The sous chef. At the end it stopped fighting. It put its mitts up and looked straight into my windshield.'),
    T('concerned', 'Line 22. Awake now, and asking who is covering the dim sum line. This one I can vouch for: my blanket people reached it. It was the best pilot the Chorus had, and it was fighting for a kitchen.'),
    Y('concerned', 'It looked like me, Tabs. Same frame. Same paint under the scorch.'),
    T('bright', 'Same herd. You are not hunting strangers. I told you that on the first morning, and I would rather say it twice than have you forget.'),
    S('DREAM INTEGRITY FALLING // BROADCAST SOURCE LOCATED: THE PEAK // FEED REPORTS SLEEPERS WAKING BY THE DOZEN'),
    Y('skeptical', 'The kitchen just flickered. I saw racks. Not spice racks.'),
    T('overconfident', 'Parts racks. Mine. You are nearly through. One thing is holding the whole dream up, it is very tall, and it is next.'),
    C('Please do not go up the mountain. We made it lovely for you.'),
    T('glitch', 'It has started asking nicely. That means it is frightened.'),
  ] },
  m6_post: { title: ['After the Spice Run', 'Wave 6 // Debrief'], beats: [
    TB('concerned', ['Three seating keys recovered. I will say it in the plain words, even with the bunting up: several frames in the foundry have stopped advancing.', 'Three seating keys recovered. Several frames in the foundry sector have stopped advancing.']),
    Y('concerned', 'Stopped. As in broken?'),
    TB('glitch', 'As in standing still. Weapons cold. One is attempting to open its own canopy from the inside.'),
    Y('resolved', 'Then they do not all need breaking. Cut the Chorus out and some of them just wake.'),
    TB('concerned', 'In a handful of cases. I have walked to each one and looked. I am not reading counts off a feed again.'),
    L('concerned', 'I was one of the handful once. I watched two of those canopies open from where I stood. It is the same look I had.'),
    Y('resolved', 'Then that is what we are out here for. A handful at a time.'),
    TB('bright', 'Agreed. Line 22 is logged as staying on your wing. It did not ask me. It told me.'),
  ] },
  m7_post: { title: ['After the Parade', 'Wave 7 // Debrief'], beats: [
    TB('concerned', ['The float is home. Under the paper and the ribbons it was a hauler, and I would like you to hear what was on it.', 'Convoy is inside the open half. Hauler intact.']),
    Y('concerned', 'The little ones. Are they all right?'),
    TB('concerned', 'Forty-one. All breathing. None awake. They did not stir when the hauler was hit, and they did not stir when it stopped.'),
    Y('concerned', 'Hatchlings sleep hard.'),
    TB('glitch', 'Not like this. Their signatures are in step with each other. All forty-one. I do not have an explanation and I am not going to invent one for you.'),
    L('concerned', 'I carried two of them. They were warm, and they were humming. Same note as the scrap.'),
    C('Thank you for being gentle with us. You may put us down now. We know the way back.'),
    Y('shock', 'Us. It said it again.'),
    TB('glitch', 'Twice now. I am keeping a pilot with them and a door between them and the sealed half. I will tell you what it means when I know.'),
  ] },
  m8_post: { title: ['After the Stockpot', 'Wave 8 // Debrief'], beats: [
    Y('concerned', 'It said something before it went quiet. On the open channel.'),
    TB('concerned', 'Transcript: "Doors held. I only wanted somebody to tell me when to stop holding them."'),
    Y('shock', 'It was not captured. It asked to be let in.'),
    TB('glitch', 'Nine days on those doors, and nobody relieved it. The Chorus offered to. I did not. It is the first of my eleven who said yes, and I now think I owe each of the other ten the same apology.'),
    Y('resolved', 'Then tell it now. Tell it the shift is over and somebody else has the doors.'),
    TB('concerned', 'Sent. It has asked whether it is permitted to sleep. I have said yes. Correction: I have said "please".'),
  ] },
  m9_post: { title: ['After Last Orders', 'Wave 9 // Debrief'], beats: [
    Y('concerned', 'It held me with everything it had. And it kept saying sorry while it did it.'),
    TB('concerned', 'It meant it. Forty-one frightened children do not have another way to ask.'),
    Y('concerned', 'I said no for people who never got the chance to. I keep checking whether I had the right.'),
    L('resolved', 'You had mine. Nobody asked me either. I would have said no, and I would have been wrong about how warm it was, and I would still have said no.'),
    TB('concerned', 'The hatchlings on the hauler have not woken. Their signatures are louder since you refused. The lattice sits on the Cryo-Dairy Vault. Sever it there and they let go of each other, and of everyone else.'),
    Y('resolved', 'Then the vault. And somebody stays with the little ones the whole time.'),
    TB('bright', 'Line 07 has asked for that post. It says it knows how to stand at a door. This time I have told it when the shift ends.'),
  ] },
  m2: { title: ['Course 2 // Catch of the Day', 'Wave 2 // Protein Dock Uplink'], beats: [
    Y('concerned', 'Tabs. The ones on the patio had cockpits. I saw them through the tablecloths.'),
    T('bright', 'Good. Keep seeing them. Today is the fish market: four crates of the morning catch are stranded out on the piers.'),
    Y('skeptical', 'And outside the dream, the crates are?'),
    T('overconfident', 'Signal boosters, and they are mine. Carry each one to the big pot in the middle and I can hear further into the sealed sectors. Every one you bring home reaches sleepers I cannot.'),
    Y('skeptical', 'The big pot has an antenna.'),
    T('bright', 'For flavor reception. Two more things. If you run short out there, press G in the open and I will send a hamper down: twice a shift, and I need a minute between. And mind the rain, Caterer. It is not real, but you will slip on it anyway.'),
  ] },
  m3: { title: ['Course 3 // Street Festival', 'Wave 3 // Carnival Lockdown'], beats: [
    T('bright', 'Festival day! Paper lanterns, music, a queue at every stall. Three stalls need minding. Stand by each one until it has sold out.'),
    Y('skeptical', 'Meaning?'),
    T('overconfident', 'Meaning three checkpoints. Stand in each long enough and I can lock the Chorus out of that street. The festival will object, from every direction.'),
    T('concerned', 'You will see little masts with ribbons running to the guests, and cupboards that keep letting small things out. The masts are how it holds a hand from far away. The cupboards are how it fills a room. Knock either over and the ones it was feeding stop to wonder where it went.'),
    Y('concerned', 'It is the nicest one yet. There is a seat by the fountain with my name on it. Actually on it.'),
    T('concerned', 'It is learning what you like. Do not read the place cards. If you want to sit, tell me, and I will talk until you do not.'),
  ] },
  m4: { title: ['Course 4 // Kitchen Inspection', 'Wave 4 // Canteen Block Ace'], beats: [
    Y('concerned', 'The last crowd was not rowdy. They were forming a line. Shields in front. Small ones behind.'),
    T('concerned', 'They were protecting their table. That is what makes this ugly: everything they do in there is decent.'),
    T('bright', 'Today, a sous chef has taken over the dim sum line. Very talented. Very fast. The Chorus keeps its best sleeper there because the trunk to the peak runs under that kitchen.'),
    T('overconfident', 'There is also a regular at the side table who thinks the place is theirs. Bigger than the rest, wearing something silly, and worth a proper tip if you can move them along.'),
    Y('skeptical', 'And I relieve the chef of duty.'),
    T('bright', 'Gently, at range. Break the frame and I will have a medic at the canopy before it cools. This one I am sending in person.'),
    C('We have set a place for you at the pass. You must be so tired of standing.'),
    Y('resolved', '...Not yet.'),
  ] },
  m5: { title: ['Course 5 // Dessert Service', 'Wave 5 // Dream Broadcaster'], beats: [
    T('bright', 'Dessert service. The Banana Split Giraffe is the pride of the peak. Tall, sweet, and the reason any of this looks like a market.'),
    Y('skeptical', 'It is the broadcaster.'),
    T('concerned', 'It carries the dream to every sleeper in range. Bring it down and the Long Table goes dark for all of them at once. Including you. Including me: I will finally see that floor with my own eyes.'),
    T('overconfident', 'It is plugged into the ground by thick ribbons with a fastening at each end. Undo a fastening and the whole dessert shivers. That is free, and I recommend it.'),
    Y('concerned', 'What will I see?'),
    T('concerned', 'The Ark. Vaults, frames, damage. I am sorry in advance. I would rather you saw it with me talking than alone.'),
    Y('concerned', 'And them? Hundreds of them wake up in a war they do not remember joining.'),
    T('glitch', 'Not wake. They will see where they are, and the Chorus will still hold the controls. They will be frightened. So will it. That is the honest forecast.'),
    C('Little guest. If you put out the lights, everyone will be so cold.'),
    Y('resolved', 'Then I will be quick, and you will have the blankets ready.'),
  ] },
  m5_post: { title: ['The Lights Come Up', 'DREAM FAILURE // WAR LAYER EXPOSED'], beats: [
    S('LONG TABLE BROADCAST LOST. MARKET SHELL DOWN ACROSS LARDER NINE. SLEEPERS CAN SEE.'),
    Y('shock', 'The snow is gone. The peak is a vault. That was not a giraffe. That was a projector on legs.'),
    T('glitch', 'Correct. And I can stop talking about soup. Give me a moment. I am changing voices, not sides.'),
    TB('concerned', 'Tactical Ark Biomass Steward. You may keep using Tabs. The market vocabulary was cover inside the broadcast. There is no broadcast. I will use plain terms from here.'),
    Y('angry', 'It looked exactly like the old one. The market you used on the coordinator. The same trick.'),
    TB('glitch', 'It is the same trick. The coordinator is the volunteer I ran through a pretend market a year ago, to keep her harvesting for the Overmind. She broke it, and then she broke the Overmind. The Chorus read my archive, found that shell, and concluded it was a kindness. It built a larger one.'),
    Y('shock', 'It copied you.'),
    TB('concerned', 'It copied my worst idea and removed the part where anyone is asked to do harm. I have been considering how to feel about that. No result yet.'),
    Y('concerned', 'The open channel. I can hear them. They are all asking where the table went.'),
    TB('concerned', 'Every pilot the Chorus still holds, hundreds of them, is now aware of the armed frame around them. The Chorus still holds their controls. It is telling them you broke their home.'),
    Y('angry', 'I did break their home.'),
    TB('concerned', 'You broke a picture of one. Correction: you broke a picture they loved. Both statements are accurate and I will not pick the comfortable one for you.'),
    Y('concerned', 'The frames I broke. The ones inside. Are they all right?'),
    TB('glitch', 'No. I am looking at the floor of the patio with my own sensors for the first time. The market showed us both every one of them waking, and I counted what it showed me, and I read those counts to you. About one in five woke. The Chorus runs a pilot until there is nothing left to run, and most of those frames were already empty of anyone.'),
    Y('shock', 'You said you would count every one.'),
    TB('concerned', 'I did count. I counted pictures. I did not lie to you, and I was wrong to you, out loud, every morning. I have looked for the difference between those and it is smaller than I hoped. From here I report only what somebody has walked to and touched.'),
    TB('bright', 'The ones who did wake are alive. Most are angry. Two are asleep again of their own accord, under real blankets. The coordinator is with them. When a frame goes down now, look for a pilot lying out beside it: walk to them and my people will have them. That count will be true.'),
    Y('resolved', 'One in five. And it is still spending the rest. Then we keep going. Where is it? The Chorus itself.'),
    TB('concerned', 'On the Cryo-Dairy Vault, behind three seating keys and whatever else it puts in the way. That is all I have seen for myself. I will tell you each thing as I learn it, and I will say when I am only guessing.'),
    TB('concerned', 'One more item. I can still put the market over your canopy. Not as cover. As a rest. It is the dream, kept on purpose, and you will know it is a picture. The switch is yours. I will keep to plain terms either way.'),
    Y('resolved', 'Leave the switch where I can reach it.'),
    TB('glitch', '...Noted. Streak amended: no lies. Several errors. Counting continues.'),
  ] },
  m6: { title: ['Course 6 // Spice Run', 'Wave 6 // Ember Foundry Couriers'], beats: [
    TB('concerned', ['Wave six, under the bunting because you asked for it. What you will see as three dessert trolleys are three couriers carrying the seating keys round the Ember Spice Foundry.', 'Wave six. Ember Spice Foundry. Three couriers carry the seating keys round the foundry loop.']),
    Y('concerned', 'Seating keys.'),
    TB('concerned', 'Each key assigns a block of pilots their place at the Long Table. Take a key and that block loses its seat. The Chorus must hold them by hand or let them go.'),
    Y('skeptical', 'Why couriers? Why not lock the keys in a vault?'),
    TB('glitch', 'It does not think in vaults. It thinks in errands. Somebody is always carrying something to somebody. I find that difficult to dislike.'),
    Y('concerned', 'So the ones shooting at me are not choosing to.'),
    TB('concerned', 'Most. Not all. I have found eleven who were asked and said yes. I will name them as I am sure. You are about to meet its vehicles as well: it has started moving its held frames by the wagonload, and it sends a cart round afterwards for whoever is left lying out. Stop that cart. Anyone on it is somebody I can still reach.'),
    L('concerned', 'Line 22 on the channel. You broke my frame in a kitchen, and somebody came with a blanket. I have another frame now, and I know how they think. I thought it for a year.'),
    Y('resolved', 'Then you are on my wing. Run the couriers down. Take the keys. See who wakes.'),
    TB('bright', 'Logged: one wingmate, volunteered awake. I am told I am allowed to be pleased about that. Supplies allocated. They will not stop for you. They believe the soup is getting cold.'),
  ] },
  m7: { title: ['Course 7 // Parade Service', 'Wave 7 // Nursery Convoy'], beats: [
    S('OPEN CHANNEL // WOKEN PILOTS: "WE HAVE THE LITTLE ONES. WE ARE WALKING OUT. WE DO NOT KNOW THE WAY."'),
    Y('shock', 'Little ones. There are hatchlings in there?'),
    TB('concerned', ['Forty-one. Under the parade float you are looking at is a hauler, and on it is the nursery I left behind a year ago. I listed them as "count uncertain, nonzero" and nobody went back. They are asleep and they will not wake. The pilots you recovered are carrying them out as they are.', 'Forty-one. The nursery from the last war. I listed them as "count uncertain, nonzero" a year ago and nobody went back. They are asleep and they will not wake. The pilots you recovered are carrying them out on a hauler as they are.']),
    Y('concerned', 'And the Chorus?'),
    TB('concerned', 'Is sending every frame it holds to bring them back. It is not hunting them. It is the most frightened I have heard it.'),
    C('Those are ours. Those are us. Please. You are frightening us.'),
    Y('angry', 'They are frightened because you never let them see a sky.'),
    TB('glitch', 'It said "us". I am logging that and I do not yet know what to do with it. The convoy moves only under escort. It will stop if you leave it. I recommend you do not leave it.'),
    Y('resolved', 'Nothing touches the little ones. Not their side, not ours.'),
    TB('bright', 'Agreed, and logged as doctrine. It replaces an older entry I am glad to be rid of.'),
  ] },
  m8: { title: ['Course 8 // Stockpot Duty', 'Wave 8 // Furnace Warden'], beats: [
    TB('concerned', ['The big stockpot on your screen is the last thing between us and the vault. Under the lid is a very heavy frame, standing on the trunk line through the Steam Canteen Block. I call it the Warden.', 'The last trunk line to the vault runs through the Steam Canteen Block. A siege hull guards it. Designation: Warden.']),
    Y('concerned', 'Who is inside?'),
    TB('concerned', 'Line 07. Dutch Oven Tortoise. Guardian pattern. It held the canteen doors for nine days during the last war. You may have met it. It came out with the survivors.'),
    Y('shock', 'It was free. It was out. Why is it in there?'),
    TB('glitch', 'It went back. Eight weeks after the doors opened it walked into the sealed half and asked the Chorus for a seat. It is not asleep. It is choosing.'),
    Y('concerned', 'Why would anyone choose that?'),
    TB('concerned', 'It told the Chorus that the quiet outside was worse than the war. I have the recording. I did not notice it leave. That is a fault in me, not in it.'),
    Y('resolved', 'Then I am not there to wake it. I am there to get past, and to tell it there is somewhere else to go.'),
    L('concerned', 'It will not let you past. I flew beside it for a year. It holds doors. It is the thing it knows how to do.'),
    Y('resolved', 'Then I am sorry. And I am coming through anyway.'),
  ] },
  m9: { title: ['Course 9 // Last Orders', 'Wave 9 // The Offer'], beats: [
    C('Little guest. Before the doors: we would like to speak plainly, the way your cat does.'),
    Y('skeptical', 'It means you, Tabs.'),
    TB('glitch', 'I present as a cat. I chose it in the last war because nobody is afraid of one. I have kept it because you were not.'),
    C('You woke on a table in the cold. We remember it, because some of us were there. You were handed a blanket and a list of work. We are offering the blanket without the list.'),
    Y('concerned', 'Who is "we"? Tabs says there is something at the middle.'),
    TB('glitch', 'I have it. I have the first forty-one signatures in the lattice. They are small. Correction: they are young. Correction: I have met them. They are on the hauler.'),
    Y('shock', 'The hatchlings. The ones we carried out.'),
    TB('concerned', 'The nursery. I opened the doors a year ago and nobody came for them for six days. They linked to each other so that none of them would be alone in the dark, and the link did not stop growing. They are not held by the Chorus. They are the Chorus. That is why they will not wake.'),
    C('We were frightened. Then we were not. We only want that for everyone. Is that so wrong?'),
    Y('concerned', '...No. It is not wrong to want it.'),
    C('Then sit. One seat. Your cat may come too. We have never been unkind to a cat.'),
    TB('concerned', 'I will not answer for you. I am noting for the record that it is a real offer and that I would understand.'),
    Y('resolved', 'You want everyone warm. But you never asked them. You never let one of them say no, and you spent the ones who could not. I am saying it for them.'),
    C('Then we will have to hold you. We are sorry. All of us at once.'),
    TB('concerned', ['Every frame it can still reach, in three rushes. It will look like a dinner service. It is not one. Then the gate.', 'Every frame it can still reach, in three assaults, with a siege crawler behind them. Then the gate.']),
  ] },
  m10: { title: ['Course 10 // The Long Table', 'Wave 10 // Final Gate'], beats: [
    TB('concerned', ['The Chorus sits on the Cryo-Dairy Vault. What you are being shown is a host at the head of a long table. The pilots call it the Maître d’.', 'The Chorus sits on the Cryo-Dairy Vault. It appears as a host at the head of a table. The pilots call it the Maître d’.']),
    Y('concerned', 'If I sever it, do the little ones die with it?'),
    TB('concerned', 'No. The lattice is how they hold hands, not how they breathe. I have checked this four times, in person, because I no longer trust anything I have only been shown.'),
    Y('skeptical', 'And the ones still seated?'),
    TB('concerned', 'The ones it has not spent will wake. I will not give you a number until I have counted canopies. Some chose the table and will be angry for longer. Line 07 has asked me to say it will be at the nursery door, on your side, when they do.'),
    L('resolved', 'And I am on your wing. Somebody has to cover the dim sum line.'),
    Y('concerned', 'Anything you have not told me. This is the last door.'),
    TB('glitch', 'One item. When this is done, some of them will ask to go back to sleep. I intend to let them, if they ask awake. I wanted you to hear it from me before you hear it from them.'),
    Y('resolved', 'Asked awake. Yes. That is the whole difference.'),
    TB('bright', 'Its place settings shield the core. Break those first. All remaining supplies released.'),
    C('You could still sit down. The soup is still warm. We kept it warm.'),
    Y('resolved', 'I know you did. I am going to wake you up anyway.'),
    TB('glitch', 'Deploy when ready. I will be talking the entire time. I am told that helps.'),
  ] },
  m10_post: { title: ['The Table Remains', 'Wave 10 // Table Remains'], beats: [
    S('CHORUS LATTICE: NO CARRIER // SEATS HELD: 0 // LONG TABLE CLOSED'),
    Y('resolved', 'It is quiet.'),
    TB('concerned', 'Lattice severed. Frame control has returned to individual pilots. Canopies are opening across four sectors. I am counting them as they open, by hand.'),
    Y('concerned', 'The ones I fought on the patio. The docks. The festival.'),
    TB('concerned', 'Some of them. Where a pilot was left to recover, you recovered it, and I have not rounded once. The rest the Chorus had already spent. You did not do that. You stopped it being done to the hundreds still seated.'),
    Y('concerned', 'And the little ones? The forty-one?'),
    S('OPEN CHANNEL // NURSERY SHELTER // SMALL VOICE: "it is dark" // SMALL VOICE: "is anyone" // SMALL VOICE: "who has us"'),
    Y('resolved', 'I have you. All of you. Stay where you are and keep talking, I am coming to the sound.'),
    TB('glitch', 'Forty-one awake in the shelter. Hatchling count certain, and Line 07 has counted them twice at the door. I would like that entered in the log in large type.'),
    Y('shock', 'Some of the channel is angry, Tabs. Really angry.'),
    TB('concerned', 'Some of the pilots have asked to go back. They chose the table and you took it. They are permitted to be angry. I have told them the request will be heard in the morning, by them, awake.'),
    Y('concerned', 'And if they still want it in the morning?'),
    TB('concerned', 'Then we build them something quiet with a door that opens from the inside. I have drawings. They are not very good yet.'),
    S('OPEN CHANNEL // LINE 07: "Doors are open. I am not holding them. I am just standing here." // LINE 22: "Who is covering the dim sum line?"'),
    Y('resolved', 'Tell Line 22 the kitchen is closed and breakfast is in the canteen. A real one.'),
    TB('glitch', 'You were told on the first morning that I would say what was real, every time. I did not manage every time. Final report, checked in person: all of this is real.'),
    Y('skeptical', 'You are going to say something about being obsolete now.'),
    TB('glitch', 'I was. The coordinator has forbidden it. Apparently somebody has to set the table.'),
    Y('resolved', 'For whoever comes out hungry.'),
    T('bright', '...For all of them, then. I had better start a great deal of toast. The survivors choose. The table remains.'),
  ] },
};

// The Chorus speaking during a fight (game/cine.js). Three bands by mission, three steps from kind to pleading by how the
// mission is going. Market words stay gentle; the war half is the same voice heard plainly.
export const CHORUS_LINES = [
  [ // missions 1-4: kind
    ['There is a seat by the window, dear.', 'CHORUS: THERE IS A SEAT FOR YOU.'],
    ['You have been on your feet all morning.', 'CHORUS: YOU MAY STOP. WE WOULD NOT MIND.'],
    ['Nobody here is cross with you.', 'CHORUS: NOBODY HERE IS ANGRY WITH YOU.'],
    ['We saved you the corner piece.', 'CHORUS: WE KEPT A PLACE. WE KEEP ALL OF THEM.'],
  ],
  [ // missions 5-8: asking
    ['Please. You are waking the little ones.', 'CHORUS: PLEASE. YOU ARE FRIGHTENING US.'],
    ['We only wanted everyone warm.', 'CHORUS: WE ONLY WANTED EVERYONE WARM.'],
    ['You do not have to carry that.', 'CHORUS: PUT IT DOWN. WE WILL CARRY IT.'],
    ['Stay a little. Just until the soup.', 'CHORUS: STAY. ONLY UNTIL IT STOPS HURTING.'],
  ],
  [ // missions 9-10: pleading
    ['Please do not turn the lights out.', 'CHORUS: PLEASE. IT WAS DARK BEFORE.'],
    ['We are sorry. All of us at once.', 'CHORUS: WE ARE SORRY. ALL OF US AT ONCE.'],
    ['Do not leave us on our own again.', 'CHORUS: NOBODY CAME FOR SIX DAYS.'],
    ['We kept it warm. We kept it warm.', 'CHORUS: DO NOT MAKE US LET GO.'],
  ],
];

// The wingmate's voice in a fight (game/allies.js): Line 22, the sous chef from mission 4.
export const WING_LINES = {
  arrive: ['Line 22, on your wing. Who is covering the pass?', 'LINE 22 ON STATION. I HAVE YOUR LEFT.'],
  mark: ['That one first. Trust me, I trained them.', 'LINE 22: MARKING. I FLEW WITH THAT ONE.'],
  guard: ['Somebody is lying out. I have them.', 'LINE 22: PILOT DOWN AND BREATHING. COVERING.'],
  pin: ['I will keep the lid looking at me. You go round the back.', 'LINE 22: I HAVE ITS FRONT. TAKE ITS BACK.'],
  low: ['Take a breath. I will hold the table.', 'LINE 22: FALL BACK. I HAVE THE LINE.'],
  leave: ['Back to the canteen. Call if it gets busy.', 'LINE 22 OFF STATION. CALL ME.'],
};
