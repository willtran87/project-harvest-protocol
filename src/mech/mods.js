// @ts-check
import { speciesPilots, PANTRY } from './species-data.js';
// Pilots and extensions: they change how a frame plays, never how it looks.
// Text pairs are [cozy, horror].
export const EXT_SLOTS = 4; // the most any frame can have; the body decides how many are open

const P = (id, name, price, cd, special, desc, passive) => ({ id, type: 'pilot', name, price, cd, special, desc, passive });
export const PILOT_LIST = [
  P('p_tortoise', ['Toast Tortoise', 'LINE 01 // Toast Tortoise'], 0, 15,
    ['Shell Up', 'SHELL LOCK'], ['Tuck in: nothing can bother you for 2.6 seconds. You move slowly while tucked.', 'Hull lockdown: total damage immunity for 2.6 s at reduced mobility.'],
    ['+8% health.', '+8% hull.']),
  P('p_bat', ['Berry Bat', 'LINE 14 // Berry Bat'], 1200, 14,
    ['Sonar Squeak', 'SONAR PULSE'], ['A squeak that stuns everyone nearby for 2.5 seconds (the big names less) and marks them: marked guests take 30% more oomph.', 'Wide sound pulse: stuns hostiles 2.5 s (shorter on elites and bosses) and marks them to take +30% damage for 6 s.'],
    ['+30% table map range.', '+30% radar range.']),
  P('p_tiger', ['Taco Tiger', 'LINE 05 // Taco Tiger'], 1400, 10,
    ['Pounce', 'POUNCE'], ['Leap to the cursor and land hard. Untouchable in the air; your dash is ready again on landing.', 'Leap to the cursor with a landing blast. Immune mid-air; resets the dash.'],
    ['+20% melee and ram oomph.', '+20% melee and ram oomph.']),
  P('p_seal', ['Sushi Seal', 'LINE 09 // Sushi Seal'], 1500, 20,
    ['Cold Snap', 'CRYO FLUSH'], ['Dump all your spice. For 5 seconds your utensils make no spice and work 25% faster.', 'Purge all heat. For 5 s weapons generate none and fire 25% faster.'],
    ['+15% cooling.', '+15% cooling.']),
  P('p_newt', ['Noodle Newt', 'LINE 11 // Noodle Newt'], 1600, 20,
    ['Regrow', 'REGROWTH'], ['Grow back a quarter of your health over 5 seconds.', 'Regenerate 25% hull over 5 s.'],
    ['Slowly heals when not hit for 4 seconds.', 'Passive hull regeneration after 4 s without damage.']),
  P('p_giraffe', ['Sundae Giraffe', 'LINE 22 // Sundae Giraffe'], 1800, 18,
    ['Stand-In', 'HOLO DECOY'], ['Project a copy of yourself. Everyone chases it for 6 seconds instead of you.', 'Project a decoy frame. Hostiles target it for 6 s.'],
    ['+12% utensil reach.', '+12% weapon range.']),
  P('p_lobster', ['Benedict Lobster', 'LINE 17 // Benedict Lobster'], 2000, 20,
    ['Crack!', 'SHELL CRACKER'], ['For 5 seconds every hit is a critical hit.', 'For 5 s every hit is critical.'],
    ['+5% critical chance.', '+5% critical chance.']),
  P('p_cheetah', ['Churro Cheetah', 'LINE 19 // Churro Cheetah'], 2400, 22,
    ['Sugar Rush', 'OVERCLOCK'], ['Everything else slows to a crawl for 5 seconds. You do not.', 'Time dilation: the world runs at 40% speed for 5 s; you run at full speed.'],
    ['+8% speed.', '+8% speed.']),
];

const E = (id, name, price, desc) => ({ id, type: 'ext', name, price, desc });
export const EXT_LIST = [
  E('x_cool', ['Mint Leaves', 'Coolant Loop'], 700, ['+30% cooling, and venting works twice as fast.', '+30% cooling. Manual vent is twice as fast.']),
  E('x_energy', ['Second Breakfast', 'Capacitor Bank'], 800, ['+40 pep, and dashing costs 25% less.', '+40 energy. Dash costs 25% less.']),
  E('x_magnet', ['Tip Jar', 'Salvage Magnet'], 600, ['Coins fly to you from much farther away, and you find 20% more.', 'Triple pickup range and +20% salvage.']),
  E('x_split', ['Double Serving', 'Splitter Chamber'], 1600, ['Every utensil adds extra side helpings: bites, heavy bowls, sweet globes and darts split into three, pours and beams fan wider, and close-up swings sweep wider and follow through.', 'Ballistics, shells, plasma and missiles fire two extra angled rounds (55%); lobs add a 45% companion shell; flames, beams and rails split side traces; blades cleave wider and echo.']),
  E('x_pierce', ['Skewered', 'AP Cores'], 1300, ['Servings, darts, beams and instant lines pass through what they touch and slip past pot lids; heavy bowls and splashes reach wider.', 'Bullets, missiles, beams and single rails pierce targets and ignore front plates; shells and lobs gain +12% blast radius and punch through front plates; blades gain +0.85 m reach and plate punch.']),
  E('x_bounce', ['Bouncy Peas', 'Ricochet Rounds'], 1400, ['Servings and heavy bowls bounce off walls toward nearby guests, beams and lines bank on to a neighbour, and every hit jumps once.', 'Bullets and shells ricochet smartly off cover; single lobs skip forward (45%); rails bank off end-walls; beams reflect to a neighbour; hits chain once to a nearby hostile.']),
  E('x_homing', ['Guided Garnish', 'Smart Rounds'], 1500, ['Every serving, bowl, pour and beam nudges gently toward guests near your pointer, and close-up lunges step neatly onto them.', 'Projectiles, lobs and flame streams curve toward targets near the cursor; missiles track sharper; beams, rails and blade lunges snap onto nearby hostiles.']),
  E('x_burn', ['Extra Spicy', 'Incendiary Payload'], 1500, ['Hits leave things sizzling for extra oomph over 3 seconds.', 'Hits ignite targets: burn damage over 3 s.']),
  E('x_crit', ['Sharp Knives', 'Precision Suite'], 1700, ['+10% critical chance, and criticals hit for 2.5x.', '+10% critical chance. Criticals deal 2.5x.']),
  E('x_combo', ['On a Roll', 'Kill Chain'], 1400, ['Each tidy-up makes you 6% faster on the trigger (up to 8 times). Fades after 4 quiet seconds.', 'Each kill: +6% fire rate, stacking 8 times, lost after 4 s without a kill.']),
  E('x_vamp', ['Leftover Lover', 'Salvage Siphon'], 1500, ['Every tidy-up restores 3% health.', 'Each kill restores 3% hull.']),
  E('x_overdrive', ['Flambé', 'Thermal Overdrive'], 1800, ['The spicier you run, the harder you hit (up to +40%). Overheating goes off like a firework.', 'Damage scales with heat up to +40%. Overheating detonates a blast around you.']),
  E('x_dashmine', ['Banana Peel', 'Dash Charges'], 1200, ['Dashing leaves a surprise where you were standing.', 'Each dash drops an explosive charge at the start point.']),
  E('x_barrier', ['Crumb Coat', 'Reactive Plating'], 1600, ['A thin extra layer soaks up 70 oomph, and grows back after 5 calm seconds.', 'A 70-point barrier that recharges after 5 s without damage.']),
  E('x_orbit', ['Fruit Flies', 'Orbital Bits'], 1900, ['Two little helpers circle you, swatting servings out of the air and nipping anyone close.', 'Two orbiting bits intercept incoming shots and damage hostiles they touch.']),
  E('x_laststand', ['Doggy Bag', 'Emergency Protocol'], 2000, ['Once per outing, a hit that would finish you leaves you standing, with a blast and 3 safe seconds.', 'Once per sortie: survive a lethal hit at 1 hull with a blast and 3 s of immunity.']),
];

PILOT_LIST.push(...speciesPilots());
EXT_LIST.push(...PANTRY);
export const PILOTS = Object.fromEntries(PILOT_LIST.map((p) => [p.id, p]));
export const EXTS = Object.fromEntries(EXT_LIST.map((e) => [e.id, e]));
export const MODS = { ...PILOTS, ...EXTS };
export const DEFAULT_PILOT = 'p_tortoise';

// Apply pilot + extension stat changes to a computeStats() result. Returns a new object with `x` flags.
export function applyMods(stats, pilotId, extIds = []) {
  const s = { ...stats, dash: { ...stats.dash } };
  const x = {};
  for (const id of extIds) if (EXTS[id]) x[id.slice(2)] = true;
  const pilot = PILOTS[pilotId] || PILOTS[DEFAULT_PILOT];
  s.pilot = pilot; s.x = x;
  s.critMul = 2; s.rangeMul = 1; s.pickup = 8; s.scrapMul = 1; s.ventMul = 1;
  s.backCdMul = 1; s.backMul = 1; s.backChargeAdd = 0; s.luck = 1; s.aoeMul = 1; s.splashMul = 1; s.chargeMul = 1; s.beamMul = 1;
  const am = (m) => { if (!m) return; for (const [k, v] of Object.entries(m)) { if (k === 'dashCost') s.dash.cost *= v; else if (k === 'backChargeAdd') s.backChargeAdd += v; else if (k.endsWith('Add')) s[k.slice(0, -3)] += v; else if (k === 'armor' || k === 'energy' || k === 'radar') s[k] = Math.round(s[k] * v); else s[k] *= v; } };
  for (const p of Object.values(s.parts || {})) am(p.mod); // shoulder mounts, tuning and knacks
  am(pilot.mod); for (const id of extIds) if (EXTS[id]) am(EXTS[id].mod);
  switch (pilot.id) {
    case 'p_tortoise': s.armor = Math.round(s.armor * 1.08); break;
    case 'p_bat': s.radar = Math.round(s.radar * 1.3); break;
    case 'p_tiger': s.melee *= 1.2; break;
    case 'p_seal': s.cooling *= 1.15; break;
    case 'p_giraffe': s.rangeMul = 1.12; break;
    case 'p_lobster': s.crit += 0.05; break;
    case 'p_cheetah': s.speed *= 1.08; break;
  }
  if (x.cool) { s.cooling *= 1.3; s.ventMul = 2; }
  if (s.pairing && s.pairing.id === 'wok') s.ventMul *= 1.25;
  if (x.energy) { s.energy += 40; s.dash.cost *= 0.75; }
  if (x.magnet) { s.pickup = 24; s.scrapMul = 1.2; }
  if (x.crit) { s.crit += 0.1; s.critMul = 2.5; }
  const autoN = (s.parts && s.parts.bl?.bk === 'autoload' ? 1 : 0) + (s.parts && s.parts.br?.bk === 'autoload' ? 1 : 0);
  if (autoN) s.chargeMul *= 1 + 0.15 * autoN;
  return s;
}
