// @ts-check
// Toppings, drinks and sides: a small pick made on the mission list before each order.
// You own them once bought or earned (they are not used up) and take up to three along; each does one modest thing
// for that mission. A curated two dozen from the first game's eighty-three. Pure data plus the code that applies them.
//   kind: 'top' | 'drink' | 'side'   fx: [key, value]   price: coins
import { report } from '../core/report.js';
export const TOP_MAX = 3;
const T = (id, kind, cozy, horror, price, fx, ic) => ({ id, kind, name: [cozy[0], horror[0]], desc: [cozy[1], horror[1]], price, fx, ic });

export const TOPPINGS = [
  // --- toppings: a little something on your shots or your shell ---
  T('tp_egg', 'top', ['Sunny-Side Egg', 'A runny yolk on everything for the first minute.'], ['Primer Charge', '+12% damage for the first 60 s.'], 0, ['dmg60', 1.12], 0xf7c63d),
  T('tp_butter', 'top', ['Butter Pat', 'Slides off the first knock.'], ['Slip Coat', 'Start with a 90-point screen.'], 150, ['barrier', 90], 0xffe37a),
  T('tp_cheese', 'top', ['Cheese Star', 'A lucky star. Sharp hits land a touch more often.'], ['Tracer Mix', '+3% crit chance.'], 220, ['crit', 0.03], 0xf5b82e),
  T('tp_chili', 'top', ['Chili Pepper', 'Hot from the first bite, then you cool down faster.'], ['Coolant Dose', '+15% cooling.'], 200, ['cool', 1.15], 0xd8442f),
  T('tp_olive', 'top', ['Olive Ring', 'Rolls the good stuff your way.'], ['Magnet Ring', 'Pick-ups come from 60% further.'], 180, ['pickup', 1.6], 0x8aa83a),
  T('tp_garlic', 'top', ['Garlic Clove', 'Nobody stands close for long.'], ['Repeller Clove', 'Hostiles that touch you are shoved back and slowed 1 s. 5 s between shoves.'], 320, ['repel', 5], 0xfff6e0),
  T('tp_truffle', 'top', ['Golden Truffle', 'One very good day.'], ['Reserve Cell', 'Once this mission, a blow that would down you leaves 1 hull and 3 s untouchable.'], 600, ['stand', 1], 0xe9b22a),
  T('tp_sesame', 'top', ['Sesame Seeds', 'Little bits of luck everywhere.'], ['Salvage Seeds', '+12% coins from the field.'], 260, ['coins', 1.12], 0xf0e0b0),
  // --- drinks: how you move and recover ---
  T('dr_brew', 'drink', ['Bean Brew', 'Up and at it.'], ['Stim Brew', '+6% top speed.'], 0, ['speed', 1.06], 0x6a4a3a),
  T('dr_fizz', 'drink', ['Berry Fizz', 'Bubbles bring your pep back.'], ['Cell Fizz', '+20% energy regeneration.'], 180, ['regen', 1.2], 0xc48aff),
  T('dr_tea', 'drink', ['Citrus Tea', 'Steady hands.'], ['Steady Tea', 'Dash recovers 12% sooner.'], 220, ['dashcd', 0.88], 0xf2c14e),
  T('dr_cola', 'drink', ['Chili Crunch Cola', 'More room before you boil over.'], ['Heat Buffer', '+25 heat capacity.'], 200, ['heatcap', 25], 0xd8553a),
  T('dr_cocoa', 'drink', ['Maple Cloud Cocoa', 'A warm cup when things go quiet.'], ['Field Cocoa', 'Mend 0.4% hull a second after 5 s without being hit.'], 380, ['mend', 0.004], 0xc98a5a),
  T('dr_latte', 'drink', ['Pearl Biscuit Latte', 'Tabs sends one more hamper.'], ['Supply Latte', 'One more supply call this mission.'], 420, ['supply', 1], 0xf0dcc0),
  T('dr_cooler', 'drink', ['Cucumber Cooler', 'Cool-off works a treat.'], ['Vent Cooler', 'Venting clears 25% more heat.'], 240, ['vent', 1.25], 0x9ae06a),
  T('dr_shot', 'drink', ['Harissa Nip', 'A kick when you are on your last legs.'], ['Last-Legs Dose', 'Below 30% hull: +15% damage.'], 340, ['rage', 1.15], 0xff6a2a),
  // --- sides: for the kitchen as a whole ---
  T('sd_cracker', 'side', ['Cracker Plate', 'Something to hide behind.'], ['Spall Plate', '+8% hull.'], 0, ['hull', 1.08], 0xe6c27a),
  T('sd_bread', 'side', ['Breadstick Guard', 'Two breadsticks, crossed. Surprisingly firm.'], ['Brace Sticks', 'Marked hits (circles, lanes, cones) hurt 10% less.'], 360, ['brace', 0.9], 0xd8a860),
  T('sd_fortune', 'side', ['Fortune Cookie', 'Reads: you will find something nice.'], ['Scout Slip', '+25% radar range.'], 240, ['radar', 1.25], 0xf0d890),
  T('sd_soup', 'side', ['Soup Spoonful', 'One for the road.'], ['Field Ration', 'Start with a mend orb waiting at the drop point.'], 200, ['orb', 1], 0xf2902a),
  T('sd_popcorn', 'side', ['Popcorn Kernel', 'Pop! Your back units are ready that bit sooner.'], ['Primer Kernel', 'Back units recharge 10% faster.'], 300, ['backcd', 0.9], 0xfff0c0),
  T('sd_mint', 'side', ['Mint Leaf', 'A clear head.'], ['Purge Leaf', 'Slows and burns wear off 40% sooner.'], 220, ['cleanse', 0.6], 0x8ae0a0),
  T('sd_rice', 'side', ['Rice Ball', 'For your friend.'], ['Wing Ration', 'The wingmate has 25% more hull and deals 10% more.'], 320, ['wing', 1.1], 0xf8f2e4),
  T('sd_honey', 'side', ['Honey Drizzle', 'Sticky fingers. The driver special comes round sooner.'], ['Relay Syrup', 'Pilot special recharges 10% faster.'], 360, ['special', 0.9], 0xf5b82e),
];
export const TOP_BY = Object.fromEntries(TOPPINGS.map((t) => [t.id, t]));
export const TOP_STARTER = TOPPINGS.filter((t) => t.price === 0).map((t) => t.id);
export const TOP_KIND = { top: ['Toppings', 'Charges'], drink: ['Drinks', 'Brews'], side: ['Sides', 'Rations'] };

// the picks a save may take along: owned, known, no repeats, at most TOP_MAX
export function cleanPick(save) {
  const own = new Set(save.tops || []), out = [];
  for (const id of save.topPick || []) if (TOP_BY[id] && own.has(id) && !out.includes(id) && out.length < TOP_MAX) out.push(id);
  return out;
}
// the next one a mission win hands over (cheapest not yet owned), or null
export function nextTopping(save) {
  const own = new Set(save.tops || []);
  return [...TOPPINGS].sort((a, b) => a.price - b.price).find((t) => !own.has(t.id)) || null;
}

// Apply the picks to a freshly built player (after stats are final). Timed ones are run by topTick.
/** The player's topping state (`player.top`). The last five are only set by the toppings that use them.
 * @typedef {{ ids: string[], dmgT: number, dmgK: number, rage: number, mend: number, repel: number, repelT: number, brace: number, cleanse: number, stand: boolean, orb?: boolean, orbDone?: boolean, wing?: number, wingDone?: boolean, special?: number }} TopState */
export function applyToppings(p, ids, g) {
  const S = p.stats, /** @type {TopState} */ top = (p.top = { ids: [...ids], dmgT: 0, dmgK: 1, rage: 1, mend: 0, repel: 0, repelT: 0, brace: 1, cleanse: 1, stand: false });
  for (const id of ids) {
    const t = TOP_BY[id]; if (!t) continue; const [k, v] = t.fx;
    switch (k) {
      case 'dmg60': top.dmgT = 60; top.dmgK = v; break;
      case 'barrier': p.barrier = Math.max(p.barrier || 0, 0) + v; break;
      case 'crit': S.crit = (S.crit || 0) + v; break;
      case 'cool': S.cooling *= v; break;
      case 'pickup': S.pickup *= v; break;
      case 'repel': top.repel = v; break;
      case 'stand': p.lastStand = true; top.stand = true; break;
      case 'coins': S.scrapMul *= v; break;
      case 'speed': S.speed *= v; break;
      case 'regen': S.regen *= v; break;
      case 'dashcd': S.dash.cd *= v; break;
      case 'heatcap': S.heatCap += v; if (p.heatCap !== undefined) p.heatCap += v; break;
      case 'mend': top.mend = v; break;
      case 'supply': if (g && g.vehFriendly) g.vehFriendly.supplyLeft += v; break;
      case 'vent': S.ventMul *= v; break;
      case 'rage': top.rage = v; break;
      case 'hull': { const add = Math.round(p.maxHp * (v - 1)); p.maxHp += add; p.hp += add; break; }
      case 'brace': top.brace = v; break;
      case 'radar': S.radar = Math.round(S.radar * v); break;
      case 'orb': top.orb = true; break;
      case 'backcd': S.backCdMul *= v; break;
      case 'cleanse': top.cleanse = v; break;
      case 'wing': top.wing = v; break;
      case 'special': top.special = v; break;
      default: break;
    }
  }
  p.topDmg = 1;
  return top;
}

export function topTick(p, dt, g) {
  const top = p.top; if (!top || !p.alive) return;
  if (top.dmgT > 0) top.dmgT -= dt;
  p.topDmg = (top.dmgT > 0 ? top.dmgK : 1) * (top.rage > 1 && p.hp < p.maxHp * 0.3 ? top.rage : 1);
  if (top.mend && p.sinceHit > 5 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * top.mend * dt);
  if (top.repel) { top.repelT -= dt; if (top.repelT <= 0) { let hit = false; for (const e of g.enemies) { if (!e.alive || e.isBoss || (e.def && (e.def.boss || e.def.fly)) || e.untargetable) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < (e.radius || 1) + (p.radius || 1) + 0.5) { hit = true; const k = 9 / (d || 1); e.vx = (e.vx || 0) + (e.x - p.x) * k; e.vz = (e.vz || 0) + (e.z - p.z) * k; e.slowT = Math.max(e.slowT || 0, 1); } } if (hit) { top.repelT = top.repel; g.fx.ring(p.x, p.z, 0.4, 3, 0.25, 0xfff6e0, 2); } } }
  if (top.cleanse < 1) { for (const k of ['slowT', 'burnT']) if (p[k] > 0) p[k] -= dt * (1 / top.cleanse - 1); } // slows and burns (stickyT was the player's own trail timer, not a status)
  if (top.orb && !top.orbDone && g.zones && g.state === 'play') { top.orbDone = true; try { g.zones.orb(p.x + 2.4, p.z + 1.2); } catch (e) { report('toppings:orb', e); /* nowhere to put it */ } }
  if (top.wing && !top.wingDone && g.allies && g.allies.list) for (const a of g.allies.list) if (a.alive && !a._top) { a._top = true; a.maxHp = Math.round(a.maxHp * 1.25); a.hp = Math.round(a.hp * 1.25); a.dmg *= top.wing; if (a._tmBase !== undefined) a._tmBase *= top.wing; }
}
