// Extra equipment slots: shoulder mounts, weapon mods, dash drives, tuning presets, knacks, coats and flair.
// They are ordinary catalogue parts, so the shop, ownership, cards and saved builds all treat them like any other.
// `mod` = stat changes (x multiplies, *Add adds); `wm` = changes to the weapon in the matching hand.
import { TM_PARTS } from './tailmantle-data.js';

const E = (id, kind, cozy, horror, price, o = {}) => ({ id, kind, name: [cozy[0], horror[0]], desc: [cozy[1], horror[1]], price, ...o });
const BOOST = { type: 'boost', speed: 27, time: 0.22, cost: 27, cd: 0.9 };

export const EXTRA_SLOTS = ['sl', 'sr', 'ml', 'mr', 'dash', 'tune', 'perk', 'pattern', 'flair', 'tail', 'mantle'];
export const EXTRA_KIND = { sl: 'shoulder', sr: 'shoulder', ml: 'wmod', mr: 'wmod', dash: 'dash', tune: 'tune', perk: 'perk', pattern: 'pattern', flair: 'flair', tail: 'tail', mantle: 'mantle' };
export const EXTRA_LABEL = {
  sl: ['Left Shoulder', 'L Shoulder'], sr: ['Right Shoulder', 'R Shoulder'], ml: ['Left Seasoning', 'L Weapon Mod'], mr: ['Right Seasoning', 'R Weapon Mod'],
  dash: ['Dash', 'Dash Drive'], tune: ['Tuning', 'Tuning'], perk: ['Knack', 'Perk'], pattern: ['Coat', 'Pattern'], flair: ['Flair', 'Flair'],
  tail: ['Tail', 'Tail Unit'], mantle: ['Topper', 'Mantle'],
};
export const EXTRA_DEFAULT = { sl: 'sh_none', sr: 'sh_none', ml: 'm_none', mr: 'm_none', dash: 'd_none', tune: 't_none', perk: 'k_none', pattern: 'pt_none', flair: 'f_none', tail: 'tl_none', mantle: 'mt_none' };
export const EXTRA_STARTER = Object.values(EXTRA_DEFAULT);

export const EXTRA_PARTS = [
  // ---- shoulder mounts (one each side; both apply) ----
  E('sh_none', 'shoulder', ['Bare Shoulder', 'Nothing up top.'], ['Empty Mount', 'No shoulder fitting.'], 0),
  E('sh_lamp', 'shoulder', ['Reading Lamp', 'Sheds a little light on things.'], ['Search Lamp', '+25% radar, +2% crit.'], 700, { weight: 10, power: 12, mod: { radar: 1.25, critAdd: 0.02 } }),
  E('sh_plate', 'shoulder', ['Pot Lid', 'An extra lid never hurt.'], ['Spall Plate', '+70 armour.'], 800, { armor: 70, weight: 30 }),
  E('sh_fan', 'shoulder', ['Desk Fan', 'A nice breeze.'], ['Intake Fan', '+8% cooling.'], 800, { weight: 15, power: 15, mod: { cooling: 1.08 } }),
  E('sh_spike', 'shoulder', ['Cocktail Sticks', 'Mind your elbows.'], ['Ram Spikes', '+15% melee damage.'], 700, { weight: 20, mod: { melee: 1.15 } }),
  E('sh_pod', 'shoulder', ['Sprinkle Shaker', 'Shakes itself now and then.'], ['Micro Pod', 'Automatically fires a homing dart at the nearest hostile every few seconds.'], 1400, { weight: 25, power: 30, auto: 'missile' }),
  E('sh_battery', 'shoulder', ['Juice Box', 'A little extra pep.'], ['Aux Cell', '+18 energy.'], 900, { weight: 20, mod: { energyAdd: 18 } }),
  E('sh_bell', 'shoulder', ['Tip Bell', 'Ding! Thank you!'], ['Salvage Beacon', '+8% scrap.'], 900, { weight: 5, power: 5, mod: { scrapMul: 1.08 } }),
  // ---- weapon mods (one per hand) ----
  E('m_none', 'wmod', ['Plain', 'As it comes.'], ['Stock', 'No modification.'], 0),
  // Each mod is one clear gain bought with one clear loss (the build screen shows both through the weapon's own numbers).
  E('m_heavy', 'wmod', ['Extra Helping', 'Much bigger portions, served slower and hotter. Big enough to knock a pot lid off.'], ['Heavy Load', '+45% damage per shot, -25% fire rate, +20% heat per shot. Bigger single hits break plates.'], 900, { wm: { dmg: 1.45, rate: 0.75, heat: 1.2 } }),
  E('m_rapid', 'wmod', ['Quick Hands', 'A third more portions a minute, each a little smaller, and the hand shakes.'], ['Rapid Feed', '+32% fire rate, -10% damage per shot, +35% spread. About +19% damage and +32% heat per second.'], 900, { wm: { rate: 1.32, dmg: 0.9, spread: 1.35, spreadAdd: 0.012 } }),
  E('m_cool', 'wmod', ['Mild', 'Much easier on the palate, a little less of it.'], ['Heat Sink', '-42% heat per shot, -10% damage.'], 800, { wm: { heat: 0.58, dmg: 0.9 } }),
  E('m_long', 'wmod', ['Long Spoon', 'Reaches the far end of the table, one unhurried spoonful at a time.'], ['Long Barrel', '+30% range, +20% shot speed, -14% fire rate.'], 800, { wm: { range: 1.3, speed: 1.2, rate: 0.86 } }),
  E('m_wide', 'wmod', ['Generous Scatter', 'A bit more of everything, everywhere nearby.'], ['Wide Choke', '+25% damage, +70% spread, -22% range.'], 700, { wm: { spread: 1.7, dmg: 1.25, range: 0.78, spreadAdd: 0.03 } }),
  E('m_sticky', 'wmod', ['Syrup Glaze', 'Whatever it lands on gets properly sticky. A touch less in each portion.'], ['Cryo Rounds', 'Hits slow the target for 1.8 s; -12% damage.'], 1100, { wm: { dmg: 0.88, rider: { slow: 1.8 } } }),
  E('m_pierce', 'wmod', ['Skewered', 'Goes through one and on to the next, pot lids and jelly domes included.'], ['AP Rounds', 'Shots pass through targets, ignore front plates and walls, and burst screens 2.5x as fast; -20% damage.'], 1300, { wm: { dmg: 0.8, rider: { pierce: true, ap: true } } }),
  // ---- dash drives (override what the legs come with) ----
  E('d_none', 'dash', ['As They Come', 'Whatever the legs do naturally.'], ['Factory Drive', 'Use the chassis default.'], 0),
  E('d_boost', 'dash', ['Belly Slide', 'A long, fast, steerable skid.'], ['Boost Drive', 'Persistent steerable boost.'], 900, { dash: BOOST }),
  E('d_jump', 'dash', ['Big Hop', 'Up and over. Untouchable in the air.'], ['Jump Jets', 'Leap with a landing blast; untargetable mid-air.'], 1100, { dash: { type: 'jump', speed: 24, time: 0.5, cost: 30, cd: 1.1 } }),
  E('d_roll', 'dash', ['Tuck and Roll', 'Curl up and tumble through. Knocks land at half strength while you roll.'], ['Roll Drive', 'Tucked roll: half damage taken for its length, shoulders light hostiles aside.'], 1000, { dash: { type: 'roll', speed: 25, time: 0.42, cost: 26, cd: 1.0 } }),
  E('d_burrow', 'dash', ['Dig Under', 'Down a hole, along a bit, up with a thump. Nothing can reach you below.'], ['Burrow Drive', 'Tunnel for 0.6 s, untargetable, then erupt: 55 damage in 3.5 m.'], 1400, { dash: { type: 'burrow', speed: 20, time: 0.6, cost: 34, cd: 1.6 } }),
  E('d_glide', 'dash', ['Long Glide', 'Wings out, feet up. Sails over gaps and puddles and sets down with a gust.'], ['Glide Drive', 'Long low glide over gaps and ground hazards; landing gust shoves light hostiles back.'], 1300, { dash: { type: 'glide', speed: 19, time: 0.95, cost: 30, cd: 1.5 } }),
  E('d_ram', 'dash', ['Shoulder Barge', 'The longer the run-up, the bigger the bump.'], ['Ram Drive', 'Charge that builds speed and damage the longer it runs.'], 1100, { dash: { type: 'ram', speed: 22, time: 0.4, cost: 32, cd: 1.4 } }),
  // ---- tuning presets ----
  E('t_none', 'tune', ['Balanced', 'Just right.'], ['Balanced', 'No trade-offs.'], 0),
  E('t_armour', 'tune', ['Well Padded', 'Sturdier, a touch slower.'], ['Up-armoured', '+20% hull, -12% speed.'], 600, { mod: { armor: 1.2, speed: 0.88 } }),
  E('t_nimble', 'tune', ['Light on the Feet', 'Quicker, a touch flimsier.'], ['Stripped', '+14% speed, -15% hull.'], 600, { mod: { speed: 1.14, armor: 0.85 } }),
  E('t_over', 'tune', ['Extra Spicy', 'Serves faster, runs hot.'], ['Overclocked', '+18% fire rate, -22% cooling.'], 600, { mod: { rof: 1.18, cooling: 0.78 } }),
  E('t_cool', 'tune', ['Slow Cooked', 'Keeps its cool, takes its time.'], ['Efficient', '+30% cooling, -10% fire rate.'], 600, { mod: { cooling: 1.3, rof: 0.9 } }),
  E('t_range', 'tune', ['Far Sighted', 'Reaches further, serves slower.'], ['Long Sight', '+22% range, -12% fire rate.'], 600, { mod: { rangeMul: 1.22, rof: 0.88 } }),
  // ---- knacks / perks (one at a time) ----
  E('k_none', 'perk', ['No Knack', 'Still learning.'], ['No Perk', 'None selected.'], 0),
  E('k_scav', 'perk', ['Coin Nose', 'Sniffs out a tip from across the room.'], ['Scavenger', '+20% scrap and double pickup range.'], 1000, { mod: { scrapMul: 1.2, pickup: 2 } }),
  E('k_marks', 'perk', ['Steady Paw', 'Never spills.'], ['Marksman', '+6% crit, -10% spread.'], 1000, { mod: { critAdd: 0.06, spread: 0.9 } }),
  E('k_iron', 'perk', ['Thick Skin', 'Takes it on the chin.'], ['Ironclad', '+15% hull.'], 1000, { mod: { armor: 1.15 } }),
  E('k_sprint', 'perk', ['Zoomies', 'Sudden bursts of speed for no reason.'], ['Sprinter', '+8% speed, dashing costs 25% less.'], 1000, { mod: { speed: 1.08, dashCost: 0.75 } }),
  E('k_engi', 'perk', ['Tidy Kitchen', 'Everything runs smoother.'], ['Engineer', '+20% cooling, +15% energy.'], 1000, { mod: { cooling: 1.2, energy: 1.15 } }),
  E('k_brawl', 'perk', ['Rolling Pin Arm', 'Years of kneading.'], ['Brawler', '+25% melee damage.'], 1000, { mod: { melee: 1.25 } }),
  E('k_tinker', 'perk', ['Quick Pack', 'Always ready with the next thing.'], ['Tinkerer', 'Back units recharge 15% faster.'], 1200, { mod: { backCdMul: 0.85 } }),
  E('k_lucky', 'perk', ['Lucky Crumb', 'Things just turn up.'], ['Lucky', 'Power-ups drop twice as often.'], 1200, { mod: { luck: 2 } }),
  // ---- coats / patterns (cosmetic) ----
  E('pt_none', 'pattern', ['Natural', 'Just as nature made it.'], ['Factory Finish', 'Default surface.'], 0),
  E('pt_plain', 'pattern', ['Woolly Jumper', 'A cosy knit.'], ['Weave', 'Woven surface.'], 200, { pat: 0 }),
  E('pt_crumb', 'pattern', ['Speckled', 'Lightly dusted.'], ['Speckle', 'Speckled surface.'], 200, { pat: 1 }),
  E('pt_plate', 'pattern', ['Tiled', 'Neat little squares.'], ['Plating', 'Panelled surface.'], 200, { pat: 3 }),
  E('pt_wood', 'pattern', ['Wood Grain', 'Carved, apparently.'], ['Grain', 'Grained surface.'], 200, { pat: 4 }),
  E('pt_leaf', 'pattern', ['Leafy', 'Rolled in the garden.'], ['Camo', 'Leaf pattern.'], 200, { pat: 5 }),
  E('pt_worn', 'pattern', ['Well Loved', 'A bit threadbare.'], ['Weathered', 'Worn surface.'], 200, { pat: 7 }),
  // ---- flair (cosmetic, carried behind the shoulders) ----
  E('f_none', 'flair', ['No Flair', 'Keeping it simple.'], ['None', 'Nothing carried.'], 0),
  E('f_flag', 'flair', ['Stall Flag', 'Fly your colours.'], ['Unit Colours', 'A flag in your accent colour.'], 300, { fl: 'flag' }),
  E('f_balloon', 'flair', ['Balloon', 'On a string. Do not let go.'], ['Sensor Balloon', 'A tethered float.'], 300, { fl: 'balloon' }),
  E('f_lantern', 'flair', ['Paper Lantern', 'Lights the way home.'], ['Running Light', 'A hanging lamp on a pole.'], 300, { fl: 'lantern' }),
  E('f_pennants', 'flair', ['Bunting', 'Your own little festival.'], ['Pennants', 'A string of small flags.'], 300, { fl: 'pennants' }),
  E('f_windmill', 'flair', ['Pinwheel', 'Spins when you run.'], ['Vane', 'A spinning vane.'], 300, { fl: 'windmill' }),
  E('f_antenna', 'flair', ['Fishing Rod', 'You never know.'], ['Whip Antenna', 'A tall whip with a tip light.'], 300, { fl: 'antenna' }),
  E('f_bow', 'flair', ['Ribbon Bow', 'Tied on with care.'], ['Marker Panel', 'A recognition panel on a mast.'], 300, { fl: 'bow' }),
  E('f_heart', 'flair', ['Heart Balloon', 'From an admirer at stall six.'], ['Strobe Beacon', 'A tethered locator strobe.'], 300, { fl: 'heart' }),
  E('f_posy', 'flair', ['Posy', 'Picked this morning.'], ['Aerial Cluster', 'A bundle of short aerials.'], 300, { fl: 'posy' }),
  // ---- worn flair: hats and scarves (market), issued kit (war) ----
  E('f_straw', 'flair', ['Straw Hat', 'Keeps the sun off your ears.'], ['Field Cap', 'Issued headgear, peaked.'], 300, { wear: 'straw' }),
  E('f_beret', 'flair', ['Beret and Neckerchief', 'Very continental.'], ['Garrison Cap', 'Issued headgear, soft.'], 300, { wear: 'beret' }),
  E('f_bobble', 'flair', ['Bobble Hat and Scarf', 'Knitted by somebody who likes you.'], ['Cold Weather Cap', 'Issued headgear, lined.'], 300, { wear: 'bobble' }),
  E('f_chef', 'flair', ['Chef Hat', 'Tall, pleated, and entirely unearned.'], ['Mess Cap', 'Issued headgear, galley pattern.'], 300, { wear: 'chef' }),
  E('f_scarf', 'flair', ['Long Scarf', 'Stripes all the way down.'], ['Neck Shroud', 'A dust wrap for the collar ring.'], 300, { wear: 'scarf' }),
  E('f_crown', 'flair', ['Paper Crown', 'From a cracker. Wear it all day.'], ['Command Cap', 'Issued headgear, with rank tabs.'], 300, { wear: 'crown' }),
  // ---- tails and mantles (data and builders in tailmantle.js) ----
  ...TM_PARTS,
];

// A weapon as changed by the mod in the same hand.
export function modWeapon(w, m) {
  const wm = m && m.wm;
  if (!wm) return w;
  const r = { ...w };
  for (const k of ['dmg', 'rate', 'heat', 'range', 'speed', 'spread']) if (wm[k] && r[k]) r[k] = r[k] * wm[k];
  if (wm.spreadAdd && w.wk === 'bullet') r.spread = (r.spread || 0) + wm.spreadAdd;
  if (wm.rider) r.rider = { ...(w.rider || {}), ...wm.rider };
  return r;
}

// How many extension sockets a frame has: bigger bodies have more room.
export function extSlotsFor(core) { const w = (core && core.weight) || 0; return w >= 220 ? 4 : w >= 165 ? 3 : 2; }
