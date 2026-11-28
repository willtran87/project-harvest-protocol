// Tail and mantle catalogue entries (pure data: parts.js imports this, so no rendering imports here).
// `tl` / `mt` name the behaviour (game/tailfx.js); `mod` is a plain stat change applied with every other part's (mods.js).
const T = (id, kind, cozy, horror, price, o) => ({ id, kind, name: [cozy[0], horror[0]], desc: [cozy[1], horror[1]], price, ...o });

export const TAIL_PARTS = [
  T('tl_none', 'tail', ['No Tail', 'Nothing trailing behind.'], ['No Tail Unit', 'Rear mount empty.'], 0),
  // --- species tails ---
  T('tl_paddle', 'tail', ['Bagel Paddle', 'A flat, friendly thwack for anyone who creeps up behind.'], ['Slap Plate', 'Rear sweep: 46 damage and a shove to anything within 3.4 behind you. 4 s.'], 900, { weight: 34, power: 8, tl: 'sweep', tv: { dmg: 46, r: 3.4, cd: 4, push: 9 }, species: 'bagel_beaver' }),
  T('tl_shark', 'tail', ['Shakshuka Fin', 'Swishes you round corners.'], ['Rudder Fin', '+16% turning, +6% top speed.'], 1000, { weight: 26, power: 6, tl: 'steer', mod: { turn: 1.16, speed: 1.06 }, species: 'shakshuka_shark' }),
  T('tl_cheetah', 'tail', ['Churro Whip', 'A long tail for tight turns at a run.'], ['Balance Boom', '+12% turning, +10% acceleration.'], 950, { weight: 22, power: 4, tl: 'steer', mod: { turn: 1.12, accel: 1.1 }, species: 'churro_cheetah' }),
  T('tl_curl', 'tail', ['Kimchi Curl', 'Curls round treats and reels them in.'], ['Grapple Coil', 'Pick-ups come to you from 70% further away.'], 800, { weight: 20, power: 10, tl: 'grab', mod: { pickup: 1.7 }, species: 'kimchi_chameleon' }),
  T('tl_brush', 'tail', ['Cookie Brush', 'A big soft brush. Tidies up after a hop.'], ['Smoke Brush', 'Each dash leaves a cloud that slows hostiles in it for 2 s.'], 1100, { weight: 24, power: 12, tl: 'veil', tv: { r: 3, slow: 2 }, species: 'fortune_cookie_fox' }),
  T('tl_rudder', 'tail', ['Taffy Rudder', 'Steady as she goes.'], ['Trim Rudder', '+10% turning; dash recovers 10% sooner.'], 900, { weight: 22, power: 6, tl: 'steer', mod: { turn: 1.1 }, tv: { dashCd: 0.9 }, species: 'saltwater_taffy_otter' }),
  T('tl_fan', 'tail', ['Benedict Fan', 'Flicks open with a snap when startled.'], ['Kick Fan', 'When you are hit from behind, a blast pushes everything within 4 away. 8 s.'], 1200, { weight: 36, power: 10, tl: 'kick', tv: { r: 4, dmg: 30, cd: 8, push: 12 }, species: 'benedict_lobster' }),
  T('tl_stripe', 'tail', ['Taco Tail', 'Lands every pounce with a flourish.'], ['Slam Tail', 'Landing from a jump or a dash thumps the ground: 38 damage within 3.'], 1100, { weight: 30, power: 8, tl: 'slam', tv: { r: 3, dmg: 38, cd: 1.6 }, species: 'taco_tiger' }),
  T('tl_newt', 'tail', ['Noodle Tail', 'Grows back. So do you, a little.'], ['Regrowth Tail', 'Mend 0.5% hull a second while you have not been hit for 4 s.'], 1300, { weight: 24, power: 14, tl: 'mend', tv: { rate: 0.005, quiet: 4 }, species: 'noodle_newt' }),
  T('tl_rattle', 'tail', ['Boba Rattle', 'Shake it and everyone looks round.'], ['Rattle Lure', 'Rear sweep that also stuns for 1 s. 28 damage within 3. 6 s.'], 1250, { weight: 26, power: 12, tl: 'sweep', tv: { dmg: 28, r: 3, cd: 6, push: 5, stun: 1 }, species: 'boba_basilisk' }),
  // --- general tails ---
  T('tl_weight', 'tail', ['Sandbag', 'Ballast. You corner like a much smaller animal.'], ['Counterweight', '+8% turning, +14% acceleration. Heavy.'], 600, { weight: 60, power: 0, tl: 'steer', mod: { turn: 1.08, accel: 1.14 } }),
  T('tl_boom', 'tail', ['Weather Vane', 'Knows which way things are blowing.'], ['Sensor Boom', '+30% radar, +10% lock speed.'], 700, { weight: 14, power: 18, tl: 'sense', mod: { radar: 1.3, lock: 1.1 } }),
  T('tl_hook', 'tail', ['Shopping Hook', 'Hooks the good stuff as you pass.'], ['Tow Hook', 'Pick-ups come to you from 40% further; +6% scrap.'], 650, { weight: 28, power: 0, tl: 'grab', mod: { pickup: 1.4, scrapMul: 1.06 } }),
  T('tl_sting', 'tail', ['Pepper Pot', 'Sneezes pepper at whoever is behind you.'], ['Stinger Mount', 'A small gun that fires on its own at the nearest hostile behind you. 9 damage, 3 a second.'], 1400, { weight: 40, power: 34, tl: 'gun', tv: { dmg: 9, rate: 3, range: 15 } }),
];

export const MANTLE_PARTS = [
  T('mt_none', 'mantle', ['Bare Back', 'Nothing up top.'], ['No Mantle', 'Upper mount empty.'], 0),
  // --- species ---
  T('mt_bat', 'mantle', ['Berry Wings', 'Little wings. Big hops.'], ['Glide Vanes', 'Dashes and jumps carry 18% further.'], 1100, { weight: 22, power: 8, mt: 'glide', mv: { dash: 1.18 }, species: 'berry_bat' }),
  T('mt_goose', 'mantle', ['Juice Wings', 'A proper wingspan. Honk.'], ['Lift Wings', 'Dashes and jumps carry 26% further. Heavier.'], 1500, { weight: 44, power: 12, mt: 'glide', mv: { dash: 1.26 }, species: 'green_juice_goose' }),
  T('mt_plume', 'mantle', ['Dodo Plume', 'Fans out. Friends stand a little taller.'], ['Rally Plume', 'The wingmate and any frame you call in deal 20% more while near you.'], 1300, { weight: 20, power: 16, mt: 'rally', mv: { ally: 1.2, r: 16 }, species: 'donut_dodo' }),
  T('mt_dorsal', 'mantle', ['Shark Fin', 'Cuts the air. Keeps you cool.'], ['Dorsal Sink', '+10% cooling, +4% top speed.'], 1000, { weight: 24, power: 6, mt: 'fin', mod: { cooling: 1.1, speed: 1.04 }, species: 'shakshuka_shark' }),
  T('mt_frill', 'mantle', ['Salad Frill', 'Pops open. Nobody likes being stared at.'], ['Threat Frill', 'When a hostile comes within 5 the frill snaps open: hostiles within 6 are slowed 2 s. 10 s.'], 1200, { weight: 22, power: 12, mt: 'startle', mv: { r: 6, slow: 2, cd: 10, near: 5 }, species: 'caesar_salamander' }),
  T('mt_shell', 'mantle', ['Toast Ridge', 'An extra crust along the top.'], ['Ridge Plate', '+90 armour. Heavy.'], 900, { weight: 55, power: 0, armor: 90, mt: 'plate', species: 'toast_tortoise' }),
  T('mt_mane', 'mantle', ['Meringue Mane', 'Stands on end when things get lively.'], ['Surge Mane', 'Below 40% hull you move 12% faster and cool 20% faster.'], 1250, { weight: 18, power: 10, mt: 'surge', mv: { hp: 0.4, speed: 1.12, cool: 1.2 }, species: 'lemon_meringue_lynx' }),
  // --- general ---
  T('mt_fin', 'mantle', ['Tea Towel', 'Flaps about and cools things down.'], ['Radiator Fin', '+14% cooling.'], 700, { weight: 20, power: 0, mt: 'fin', mod: { cooling: 1.14 } }),
  T('mt_sensor', 'mantle', ['Periscope', 'Sees over the stalls.'], ['Sensor Crest', '+40% radar. Sleeping posts and cloaked hostiles within 26 are marked.'], 950, { weight: 16, power: 22, mt: 'sense', mod: { radar: 1.4 }, mv: { r: 26 } }),
  T('mt_parasol', 'mantle', ['Parasol', 'Keeps the first splash off.'], ['Aegis Crest', 'A 70-point screen that returns 9 s after it breaks.'], 1400, { weight: 30, power: 26, mt: 'screen', mv: { amt: 70, cd: 9 } }),
  T('mt_banner', 'mantle', ['Bunting Pole', 'A cheerful little flag for the team.'], ['Signal Mast', 'The wingmate and any frame you call in deal 12% more while near you; +10% radar.'], 800, { weight: 16, power: 12, mt: 'rally', mv: { ally: 1.12, r: 14 }, mod: { radar: 1.1 } }),
];

export const TM_PARTS = [...TAIL_PARTS, ...MANTLE_PARTS];
