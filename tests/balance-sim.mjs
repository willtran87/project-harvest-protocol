// @ts-check
// Balance arithmetic (NOT playtesting): derives numbers from the catalogue and mission data and flags outliers.
//   node tests/balance-sim.mjs            full report
//   node tests/balance-sim.mjs --check    exit 1 when a weapon is an outlier in its price band or the mission curve is not monotone
// Hostile threat figures (THREAT) are estimates unless tests/threat-measured.json exists (see tests/threat-measure.browser.js);
// everything else is computed here from the catalogue and mission data.
import { PART_LIST, PARTS, computeStats, weaponDps, DEFAULT_LOADOUT } from '../src/mech/parts.js';
import { MISSIONS } from '../src/data/missions.js';
import { BOSSKIT } from '../src/data/bosses.js';
import { LIMB_SIG } from '../src/mech/limb-sigs.js';
import { ENEMY_DEFS, ARCH_DEFS, MINI, MINI_HK, MINIBOSSES } from '../src/data/enemy-defs.js';
import { readFileSync } from 'node:fs';

const BASE = computeStats({ ...DEFAULT_LOADOUT });
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const pad = (s, n) => String(s).padEnd(n);

// ---------- hostile data (shared catalogue in src/data/enemy-defs.js + runtime scaling in enemies.js) ----------
const src = readFileSync(new URL('../src/game/enemies.js', import.meta.url), 'utf8');
const defSrc = readFileSync(new URL('../src/data/enemy-defs.js', import.meta.url), 'utf8');
const HOST = {};
for (const [k, d] of Object.entries(ENEMY_DEFS)) {
  if (!d || k.startsWith('x_') || k.startsWith('mb_') || k.startsWith('a_') || k.startsWith('v_') || d.swarm) continue;
  HOST[k] = { hp: d.hp, speed: d.speed, radius: d.radius, ai: d.ai, scrap: d.scrap, cost: d.cost || 1, range: d.range || 0, boss: !!d.boss };
}
const hpTier = +(src.match(/1 \+ tier \* ([\d.]+)\) \* \(opts\.hpMul/) || [0, 0.11])[1], dmgTier = +(src.match(/this\.dmgMul = \(1 \+ tier \* ([\d.]+)\)/) || [0, 0.06])[1];
const eliteHp = +(defSrc.match(/hp: d\.hp \* ([\d.]+), scrap/) || [0, 2.3])[1];
// Damage per second one hostile deals to the baseline frame at tier 0, MEASURED in the running game by stepping real fights
// (two of the type for 20 s, war layer): STILL against a frame that never moves, DODGE against a bot that steps out of every marked
// shape and dashes. Re-measure after touching fire rates or moves (the harness is described in tests/threat-measure.browser.js);
// tests/threat-measured.json, when present, replaces both tables: { still: {...}, dodge: {...} }.
export const STILL = { drone: 2.5, grunt: 13.3, flak: 11.4, roller: 1.2, sniper: 12.2, heavy: 12.1, mortar: 12.9, turret: 8.1, swarm: 0.7, scuttler: 1, hopper: 1.2, shield: 9.6, bomber: 19.2, flamer: 13.3, medic: 0, charger: 6.2, blinker: 10.2, carrier: 3, holo: 3, elite: 12.8, warden: 62.9,
  a_burrow: 2.7, a_tether: 0, a_miner: 2.2, a_mine: 0, a_jump: 3.6, a_wall: 3.7, a_hook: 1.1, a_stalk: 5.6, a_spot: 4.2, a_split: 4.1, a_split_s: 2, a_hazard: 3, a_conduct: 2.2, a_relink: 0, a_lull: 3, a_jam: 0, a_decoy: 0, a_brawl: 9.5, a_trapper: 3.2, a_snare: 0, a_laser: 9.8, a_lobber: 10.6,
  // hostile vehicles (hvehicles.js): ESTIMATES from short runs on a noisy level, not the 20 s harness. Not in any roster yet; re-measure before using.
  v_bike: 1.0, v_ram: 5.5, v_gunship: 4.6, v_crawler: 4, v_harvest: 0.5, v_van: 3, v_carrier: 0.5, v_relay: 0 }; // vehicles: measured on a quiet m1, 22 s each (bikes as a pack of three, van with its swarm; a carrier is its cargo)
export const DODGED = { drone: 1.5, grunt: 5.5, flak: 5.7, roller: 1.2, sniper: 5.3, heavy: 11.1, mortar: 8.1, turret: 3.4, swarm: 0, scuttler: 0, hopper: 0, shield: 7, bomber: 5.4, flamer: 7.6, medic: 0, charger: 0, blinker: 6.3, carrier: 2.2, holo: 1.5, elite: 9.6, warden: 50.8,
  a_burrow: 0, a_tether: 0, a_miner: 0.7, a_mine: 0, a_jump: 0, a_wall: 0, a_hook: 0, a_stalk: 1.3, a_spot: 0.4, a_split: 0, a_split_s: 0, a_hazard: 0, a_conduct: 0, a_relink: 0, a_lull: 1.7, a_jam: 0, a_decoy: 0, a_brawl: 2.8, a_trapper: 1.2, a_snare: 0, a_laser: 2.6, a_lobber: 2.9,
  v_bike: 0.4, v_ram: 1.4, v_gunship: 0, v_crawler: 0.5, v_harvest: 0, v_van: 0.5, v_carrier: 0, v_relay: 0 }; // measured with the dodging bot, as above (crawler rounded up from 0)
// What a kind adds without hitting anyone itself (mending, holding the player still, hurrying the others, bringing them back).
const SUPPORT = { medic: 2.5, a_tether: 3, a_trapper: 2.5, a_conduct: 3, a_relink: 1.5, a_lull: 1.5, shield: 1, carrier: 2 };
try { const J = JSON.parse(readFileSync(new URL('./threat-measured.json', import.meta.url), 'utf8')); if (J.still) Object.assign(STILL, J.still); if (J.dodge) Object.assign(DODGED, J.dodge); } catch (e) { /* use the tables above */ }
const SKILL = 0.6; // how much of the time the player is assumed to dodge like the bot; the rest they stand and take it
// Lobbed answers to cover (src/game/moves.js TOSS): a kind listed here throws a marked charge over whatever hides its target
// once it has had no line for a few seconds. TOSS_STILL is the damage a second ONE of them adds against a frame that stays put
// behind a low wall (measured: two of the kind, 40 s, war layer, signature moves held off); the dodging bot steps out of every
// mark and takes nothing. HIDDEN is the share of a fight a hostile is assumed to spend without a line. GUN_TRIM is what was
// taken off the same kinds' ordinary gunfire to pay for it (enemies.js), applied to the open-ground tables above, which were
// measured before the trim. The two cancel to within a fiftieth of a point of threat per hostile.
export const TOSS_STILL = { grunt: 1.2, flak: 0.7, heavy: 1.9, shield: 0.7, flamer: 0.6, turret: 1.1, a_wall: 2.3, a_hook: 1.1, a_tether: 0.6 };
export const TOSS_DODGED = { grunt: 0, flak: 0, heavy: 0, shield: 0, flamer: 0, turret: 0, a_wall: 0, a_hook: 0, a_tether: 0 };
const HIDDEN = 0.2, GUN_TRIM = { grunt: 0.983, flak: 0.991, heavy: 0.99, shield: 0.992, flamer: 0.993, turret: 0.98 };
const toss = (k) => (TOSS_STILL[k] ? (TOSS_STILL[k] * (1 - SKILL) + (TOSS_DODGED[k] || 0) * SKILL) * HIDDEN : 0);
export const THREAT = {}; for (const k of Object.keys(STILL)) THREAT[k] = +((STILL[k] * (1 - SKILL) + (DODGED[k] ?? STILL[k]) * SKILL) * (GUN_TRIM[k] || 1) + toss(k) + (SUPPORT[k] || 0)).toFixed(2);
const threat = (t) => { const b = t.replace(/^x_/, ''); return (THREAT[b] ?? 6) * (t.startsWith('x_') ? 1.7 : 1) * (toughK(t) > 1 ? TOUGH.dmg : 1) * (ARM_DMG(b)) * LIFT_DMG(t); };
// hull of the kinds defined outside enemies.js: the archetypes and the swarm tier
const XHULL = {};
for (const [k, d] of Object.entries(ARCH_DEFS)) if (d && d.hp) XHULL[k] = d.hp;
const hordeSrc = (() => { try { return readFileSync(new URL('../src/data/hordes.js', import.meta.url), 'utf8'); } catch (e) { return ''; } })();
for (const m of hordeSrc.matchAll(/^  (\w+): \{ kind: '\w+', name: \[[^\]]*\], hp: ([\d.]+)/gm)) XHULL[m[1]] = +m[2];
const { HORDES = /** @type {Record<string, any[]>} */ ({}) } = await import('../src/data/hordes.js').catch(() => ({ HORDES: /** @type {Record<string, any[]>} */ ({}) }));
// sturdier frames (src/data/tough.js): more hull, eased damage, slower reinforcements; the game and this model read the same table
const { TOUGH, toughOf, liftOf, dmgLiftOf, fewer, ARMOUR, armourOf, hitMul, weaponClass } = await import('../src/data/tough.js');
// the second pass (tough.js lift): a kind's def as far as the lift reads it, the roster as fewer() reads it, and its damage ease
const simDef = (t) => { const b = String(t).replace(/^x_/, ''); return { boss: /^(elite|warden)$/.test(b), swarm: /^(swarm|scuttler|hopper)$/.test(b), holo: b === 'holo', vehicle: b.startsWith('v_'), arch: b.startsWith('a_'), elite: String(t).startsWith('x_'), radius: 1 }; };
const DEFS = new Proxy({}, { get: (_, t) => simDef(t) });
const LIFT_DMG = (t) => dmgLiftOf(t, simDef(t)); // (hits harder too: tough.js liftDmg / liftDmgBy / liftDmgElite)
const ARM_DMG = (b) => (ARMOUR.off || !(toughK(b) > 1) ? 1 : ARMOUR.hull[b] ? ARMOUR.dmg : ARMOUR.dmgAll); // a kind whose hull was raised again hits a little softer (enemies.js)
const toughK = (t) => { const b = t.replace(/^x_/, ''); return toughOf(t, { boss: /^(elite|warden)$/.test(b), swarm: /^(swarm|scuttler|hopper)$/.test(b), holo: b === 'holo', vehicle: b.startsWith('v_'), arch: b.startsWith('a_'), radius: 1 }); };
const hull = (t) => { const b = t.replace(/^x_/, ''); return (HOST[b] && !XHULL[b] ? HOST[b].hp : XHULL[b] || 150) * (t.startsWith('x_') ? eliteHp : 1) * toughK(t); };
// ---------- armour (src/data/tough.js ARMOUR; the rule is src/game/armour.js) ----------
// What a kind really costs to bring down: its hull over the mean share of a hit that lands (armour type against the gun's
// class, plated front / side / back), plus what its guard meter soaks before it breaks. The same table the game reads.
const SWARMK = /^(swarm|scuttler|hopper)$/;
const armOf = (t) => { const b = t.replace(/^x_/, ''); return armourOf(b, { swarm: SWARMK.test(b) }); };
// Where hits land on a kind that turns to face you. HEAD_ON: a player who shoots what is in front of them (the hostile is
// usually looking at them); FLANKING: one who works round, uses the wingmate's pin and the stagger windows. Assumptions, not
// measurements: tests/bot BOT=near lands 3-8% of its hits in a back, BOT=smart 15-35% on plated kinds.
export const HEAD_ON = { front: 0.8, side: 0.14, back: 0.06 }, FLANKING = { front: 0.4, side: 0.25, back: 0.35 };
const BOSSK = /^(elite|warden)$/;
// raw damage to bring down one of `t` with a gun of class `cls` (hv: its hits are big enough to crack plate)
export function effHull(t, cls = '', hv = false, where = HEAD_ON, leader = false) {
  const b = t.replace(/^x_/, ''), H = hull(t) * (leader && !ARMOUR.hull[b] ? TOUGH.lead || 1 : 1);
  if (ARMOUR.off || BOSSK.test(b) || b === 'holo') return H;
  const arm = armOf(t), plated = arm === 'plate' || arm === 'shield', F = ARMOUR.facing, G = ARMOUR.guard;
  const kc = hitMul(arm, cls, hv ? ARMOUR.heavyHit : 0), fl = (k) => Math.max(ARMOUR.floor, k);
  const kF = plated ? kc * Math.min(1, F.front + F.shed * 1.5) : kc, kS = kc, kB = kc * (plated ? F.back : ARMOUR.backAny); // plates come off as marks are passed: the mean over a fight
  const mean = where.front * fl(kF) + where.side * fl(kS) + where.back * fl(kB);
  const share = SWARMK.test(b) ? 0 : G.kinds[b] ?? (leader ? G.leader : 0);
  if (!share) return H / mean;
  const pool = H * share, drain = G.drain[cls] || 1, frontal = arm === 'shield';
  // while the guard stands: a shield's is its front only and area hits go round it; any other guard takes every hit
  const hits = frontal ? (cls === 'area' ? 0 : where.front) : 1;
  if (!hits) return H / mean;
  const raw1 = pool / drain / hits; // raw damage fired before it breaks
  const up = frontal ? where.front * fl(kF * G.block) + where.side * fl(kS) + where.back * fl(kB) : where.front * fl(kF * G.through) + where.side * fl(kS * G.through) + where.back * fl(kB * G.backThrough);
  const done = Math.min(H, raw1 * up); // hull taken off while the guard stood (the open window after a break, about 2.5 s at +30%, is left out: this reads slightly long)
  return done / up + (H - done) / mean;
}
// the classes of the guns a mission's purse can buy, as shares: { rapid, heavy, area, beam, '' } and how many crack plate
const classMix = (parts) => { const m = {}; for (const p of parts) { const c = weaponClass(p); const k = c[0] + (c[1] && c[0] === 'area' ? '+' : ''); m[k] = (m[k] || 0) + 1 / parts.length; } return m; };
const mixHull = (t, mix, where, leader) => Object.entries(mix).reduce((s, [k, w]) => s + w * effHull(t, k.replace('+', ''), k.endsWith('+') || k === 'heavy', where, leader), 0);
const GARRISON_MET = 0.6, PATROL_MET = 0.5;
// UP: the share of a mission's clock spent under its peak pressure, by objective. Fetching and chasing are mostly travel; a
// float or a rush cannot be walked away from; a boss arena is the fight and nothing else.
const UP = { exterminate: 0.12, deliver: 0.1, hold: 0.3, hunt: 0.17, giraffe: 0.3, chase: 0.28, escort: 0.28, rush: 1.0, overmind: 1.0 }; // rush refitted after the sturdier-frames pass (bot median 71% on m9), and again after the armour pass: the nearest-target bot lost 105-172% on m9 (4 runs; the crawler set-piece, which this model does not include, is a large part of that)
// Line 22 is on the player's wing from mission WING_FROM without being called (src/game/allies.js WING.from): it draws fire, adds
// about 60% of a starter gun and throws a barrier once. Bot runs with it lose about a third less hull than the same data without.
const WING_FROM = 6, WING_K = 0.65;
// Bosses on the kit (src/data/bosses.js), measured rather than modelled: the listed hull is not the work. Outside openings half
// of a hit gets through, but wind-ups, recoveries, downs (x1.6), weak points and broken parts give more, and phase set pieces
// pause the fight, so the damage a fight actually takes is its own figure. Fitted to tests/bot/boss.mjs (careful and typical
// readers, Standard, starter frame firing 62% of its guns, +4.5% a mission; 18 fights a boss over both layers, 2026-11-28,
// after the boss content settled):
//   t = fight length (s), eff = damage dealt to finish it (t x that gun), lost = share of the player's hull it cost,
//   at = when it arrives in a rush (the m9 crawler rolls in while the rush clock runs). Re-fit when hull, armour, gap or a
//   boss's attacks change.
const BM = BOSSKIT.mul || 1;
const BOSS_FIT = {
  m4: { t: 195, eff: 24000, lost: 0.37 * BM },  // Lancer Prime, listed 22,000
  m5: { t: 250, eff: 24500, lost: 0.56 * BM, at: 0 }, // the Giraffe + holo/crowd stream (hold: false, arrives at 0), listed 16,000
  m8: { t: 160, eff: 22800, lost: 0.51 * BM },  // Furnace Hull, listed 33,000
  m9: { t: 170, eff: 25100, lost: 0.2 * BM, at: 110 }, // the siege crawler, listed 35,000 (vehmissions.js VEHM.crawler.at 105 + its roll-in)
  m10: { t: 170, eff: 25900, lost: 0.34 * BM }, // the Chorus, listed 38,000 (its nodes screen it too)
};
const DIR_FILL = 0.45, SAT = 18; // calibrated against scripted playthroughs of all ten missions (a bot that dodges marked moves and mends)
// Last fitted to tests/bot runs after the review fixes (3 war + 2 market runs a mission, median hull lost, war / market):
// m1 24/31, m2 24/7, m3 60/39, m4 71/55, m5 90/95, m6 59/-, m7 66/48, m8 89/118, m9 110/103, m10 154/186. Single runs spread by +-40%.
// modifiers.js, read from the source text: the average extra threat and hull across a mission's spawns
const modSrc = (() => { try { return readFileSync(new URL('../src/game/modifiers.js', import.meta.url), 'utf8'); } catch (e) { return ''; } })();
const MODT = {}; for (const m of modSrc.matchAll(/^  (\w+): \{ name: \[[^\]]*\][^\n]*?threat: ([\d.]+) \}/gm)) MODT[m[1]] = +m[2];
const MODC = (modSrc.match(/MOD_CHANCE = \[([^\]]*)\]/) || [0, ''])[1].split(',').map(Number);
const modMul = (tier) => { const c = MODC[Math.min(tier, MODC.length - 1)] || 0, ks = Object.keys(MODT); if (!c || !ks.length) return { threat: 1, hull: 1 }; const avg = ks.reduce((s, k) => s + MODT[k], 0) / ks.length; return { threat: 1 + c * (avg - 1) * 0.5, hull: 1 + c * (avg - 1) * 0.5 }; };

// ---------- weapons ----------
const HEAT_CAP = BASE.heatCap, COOL = BASE.cooling;
export function weaponRow(w) {
  const beam = w.wk === 'laser', melee = w.wk === 'blade';
  const multi = (w.lob && w.lob.n ? w.lob.n * 0.85 : 1) * (w.lob && w.lob.carpet ? w.lob.carpet.n * 0.58 : 1) * (w.lob && w.lob.skip ? 1.4 : 1) * (w.lob && w.lob.cluster ? 1 + w.lob.cluster * 0.4 * 0.25 : 1) * (w.salvoLock ? (w.salvoLock.min + w.salvoLock.max) * 0.46 : 1) * (w.fl && w.fl.n ? w.fl.n * 0.75 : 1) * (w.wk === 'flame' && w.heatScale ? 1 + 0.25 * w.heatScale : 1);
  const R0 = w.rider || {}, X0 = w.exo || {}, rate0 = w.charge ? 1 / (1 / w.rate + w.charge) : w.lobCharge ? 1 / (1 / w.rate + w.lobCharge.t * 0.55) : w.sunCharge ? 1 / (1 / w.rate + w.sunCharge.t * 0.55) : w.salvoLock ? 1 / (1 / w.rate + w.salvoLock.t * 0.55) : X0.drawT ? 1 / (1 / w.rate + X0.drawT * 0.45) : w.rate, rate = w.mag ? w.mag.n / (w.mag.n / rate0 + w.mag.reload) : rate0;
  const exoK = (X0.recallK ? 1 + (X0.tickK || 0) * 1.1 + (X0.recallK - 1) * 0.85 : 1) * (X0.snapK ? 1 + (X0.snapK - 1) * 0.9 : 1) * (X0.maxMul ? 1 + (X0.maxMul - 1) * 0.35 : 1) * (X0.hoopR ? 1.32 : 1) * (X0.rallyAdd ? 1 + X0.rallyAdd * 0.55 : 1) * (X0.slamK ? 1 + (X0.slamK - 1) * 0.22 : 1) * (X0.eruptK ? 1 + (X0.wakeK || 0) * 0.35 : 1);
  const mech = (w.tracer ? 1 + (w.tracer.mul - 1) / w.tracer.n : 1) * (w.mag ? 1 + (w.mag.bonus - 1) * 0.35 : 1) * (w.over ? 1 + (w.over.mul - 1) * 0.35 : 1) * (w.still ? 1 + w.still.dmg * 0.35 : 1) * (w.lobCharge ? 1 + (w.lobCharge.mul - 1) * 0.6 : 1) * (w.sunCharge ? 1 + (w.sunCharge.mul - 1) * 0.6 : 1) * (R0.canister ? 1 + R0.canister.n * R0.canister.k * 0.55 : 1) * (R0.bunker ? 1 + (R0.bunker.mul - 1) * 0.55 : 1) * (R0.novaCore ? 1 + (R0.novaCore.mul - 1) * 0.5 : 1) * (R0.tetherPair ? 1.35 : 1) * (R0.grind ? R0.grind.n * R0.grind.k : 1) * (R0.liveReturn ? 1.65 : 1) * (R0.fortuneTag ? 1 + (R0.fortuneTag.mul - 1) / R0.fortuneTag.n : 1) * (R0.combo ? 1.48 : 1) * (R0.far ? 1 + (R0.far - 1) * 0.45 : 1) * (R0.execute ? 1 + (2.5 - 1) * 0.25 : 1) * (w.ricochet ? 1 + w.ricochet.mul * 0.6 : 1) * (w.stakeArc ? 1 + w.stakeArc.k * 0.65 : 1) * (w.fanDash ? 1.15 : 1) * (w.combo ? 1 + (w.combo.mul - 1) / w.combo.n : 1) * (w.tip ? 1 + (w.tip.mul - 1) * 0.45 : 1) * (w.flank ? 1 + (w.flank - 1) * 0.35 : 1) * (R0.pins ? (1 + R0.pins.k) * (R0.pins.max / rate) / (R0.pins.max / rate + R0.pins.release) : 1) * (R0.direct ? 1 + (R0.direct - 1) / ((w.pellets || 1) * (w.burst || 1) * multi) : 1) * exoK;
  const beamK = (w.ramp ? 1 + w.ramp.max * 0.75 : 1) * (w.refract ? 1 + w.refract.n * w.refract.k * 0.35 : 1) * (w.brittle ? 1 + w.brittle * 0.45 : 1);
  const zoneDps = (R0.zone && R0.zone.dmg ? R0.zone.dmg * 0.85 : 0) + (w.fl && w.fl.zone && w.fl.zone.dmg && w.fl.zone.type !== 'cool' ? w.fl.zone.dmg * 0.7 : 0) + (X0.beamDps ? X0.beamDps * 0.85 : 0) + (X0.popDmg ? X0.popDmg * 0.55 : 0);
  const dps = (beam ? w.dmg * beamK + (w.sweepSear ? w.sweepSear.dmg * 0.55 : 0) : w.dmg * (w.pellets || 1) * (w.burst || 1) * multi * rate * mech) + zoneDps;
  const heatRate = beam ? w.heat : w.heat * (w.salvoLock || w.sunCharge ? rate0 : w.rate);
  let duty = 1;
  if (heatRate > COOL) { const t1 = HEAT_CAP / (heatRate - COOL), t2 = 1.5 + (HEAT_CAP * 0.7) / (COOL * 1.6); duty = t1 / (t1 + t2); }
  const range = w.range || (melee ? 4.2 : w.wk === 'rail' ? 46 : 26);
  const acc = melee ? 0.9 : w.wk === 'missile' ? 0.9 : w.wk === 'lob' ? 0.88 : (w.pellets || 1) > 1 || w.wk === 'flame' ? Math.max(0.55, 1 - (w.spread || 0) * 1.0) : Math.max(0.65, 1 - (w.spread || 0) * 3.5);
  const reach = Math.sqrt(Math.min(1.16, Math.max(0.55, range / 26)));
  const splash = 1 + Math.min(0.32, (w.aoe || 0) * 0.075);
  const rk = [...(w.rider ? Object.keys(w.rider).filter((k) => !/^(status|direct|pins|far|execute|combo|comboPop)$/.test(k)) : []), ...Object.keys(R0.status || w.status || {}), ...['pull', 'fork', 'vent', 'focus', 'still', 'over', 'lobCharge', 'sunCharge', 'salvoLock', 'refract', 'sweepSear', 'ricochet', 'stakeArc', 'guardPop', 'execReset', 'recoilBack', 'muzzleClear', 'dripZone', 'brittle', 'lineCool', 'ap', 'wc', 'breach', 'stun', 'shove', 'deflect', 'dashRefund', 'line'].filter((k) => w[k])];
  const util = 1 + Math.min(0.22, rk.length * 0.065) + ((rk.includes('zone') || rk.includes('trail') || (w.fl && w.fl.zone)) && !zoneDps ? 0.18 : 0) + (w.leech ? 0.12 : 0) + (rk.includes('chill') ? 0.07 : 0) + (w.charge || w.lobCharge || w.sunCharge ? -0.06 : 0) + (w.whiff ? -0.05 : 0);
  const power = dps * duty * acc * reach * splash * util;
  return { id: w.id, price: w.price, wk: w.wk, dps, sustained: dps * duty, duty, range, power };
}
const BANDS = [[0, 999], [1000, 1599], [1600, 2099], [2100, 2399], [2400, 9999]]; // melee is compared with melee only: it trades reach for output
export function weaponReport() {
  const rows = PART_LIST.filter((p) => p.kind === 'weapon').map(weaponRow);
  { const band = rows.filter((r) => r.wk === 'blade'), m = med(band.map((r) => r.power)); for (const r of band) { r.band = 'melee'; r.rel = m ? r.power / m : 1; r.flag = r.rel > 1.5 ? 'HIGH' : r.rel < 0.6 ? 'LOW' : ''; } }
  for (const [lo, hi] of BANDS) { const band = rows.filter((r) => r.wk !== 'blade' && r.price >= lo && r.price <= hi), m = med(band.map((r) => r.power)); for (const r of band) { r.band = lo + '-' + hi; r.rel = m ? r.power / m : 1; r.flag = r.rel > 1.5 ? 'HIGH' : r.rel < 0.6 ? 'LOW' : ''; } }
  return rows;
}

// ---------- hostiles: time to kill with the starter gun and with a mid-catalogue gun ----------
export function hostileReport(rows) {
  const starter = rows.find((r) => r.id === 'w_auto').sustained * 2, mid = med(rows.filter((r) => r.price >= 1600 && r.price <= 2399).map((r) => r.sustained)) * 2;
  // time to kill: hull as fielded (data/tough.js) through the armour table, head-on and flanking, with the starter pair
  // (rapid light shots) and with the mix of classes a mid-catalogue purse buys; LAND of the shots land (the test player's share)
  const midMix = classMix(rows.filter((r) => r.price >= 1600 && r.price <= 2399).map((r) => PARTS[r.id]));
  const kinds = Object.keys(HOST).filter((k) => k !== 'holo').concat(Object.keys(XHULL).filter((k) => k.startsWith('a_') && !HOST[k]));
  return kinds.map((k) => { const d = HOST[k] || { hp: XHULL[k], cost: 0 }; return { id: k, hp: d.hp, hull: hull(k), arm: armOf(k), guard: ARMOUR.guard.kinds[k] || 0, cost: d.cost, threat: threat(k),
    ttkStarter: effHull(k, 'rapid', false, HEAD_ON) / (starter * LAND), ttkFlank: effHull(k, 'rapid', false, FLANKING) / (starter * LAND), ttkMid: mixHull(k, midMix, HEAD_ON) / (mid * LAND), ttkMidFlank: mixHull(k, midMix, FLANKING) / (mid * LAND),
    ttkOld: (hull(k) / (ARMOUR.hull[k] || 1)) / (starter * LAND), perCost: d.cost ? threat(k) / d.cost : 0, hpPerCost: d.cost ? d.hp / d.cost : 0 }; });
}
const LAND = 0.62;
// Time-to-kill targets with the starter pair, head-on, at mission 1's tier (--check holds them). Set with the armour pass at
// 1.2-6 s for an ordinary frame and 2-8 s for a plated kind; the second pass (tough.js lift, 2026-11-28: the player found
// ordinary hostiles fell over far too fast) moved them to 4-21 s and 4-21 s, with "nothing past about 20 s of steady starter
// fire" as the ceiling (tests/bot ttk measures the same; the model reads a little above the bot; plated front-liners are meant
// to be beaten by flanking, lobs and guard breaks rather than head-on). A kind with a guard meter 5-23 s, and working round a guarded kind (FLANKING against HEAD_ON) must save at least 15%. Small machines (base hull under
// 90) and the swarm are not held to a floor.
export const TTK_TARGET = { frame: [4, 21], plate: [4, 21], guard: [5, 23], flankSave: 0.15 };

// ---------- missions: expected pressure, clear time and damage taken ----------
// A mission's "load" is the hostile hull the player must chew through and the threat on screen while doing it.
export function missionReport(rows) {
  const out = [];
  MISSIONS.forEach((m, tier) => {
    const O = m.obj || {}, groups = [];
    for (const w of O.waves || []) groups.push(fewer(w, DEFS)); // a scripted round comes thinner since frames got sturdier (battle.js, tough.js few)
    for (const r of O.rushes || []) if (r.burst) groups.push(r.burst);
    if (O.escorts) groups.push(O.escorts);
    // director.js: squads holding the level (met one at a time, asleep until noticed) and patrols on the routes
    // Garrisons and patrols are NOT waves: they sleep at their posts and are met one squad at a time, and only those on the
    // way to the objective have to be fought at all. GARRISON_MET / PATROL_MET is the share assumed met on a normal run
    // (clear-them-all missions meet every one).
    const known = (g) => g.filter((e) => THREAT[String(e[0]).replace(/^x_/, '')] !== undefined);
    const optional = [], all = O.type === 'exterminate' || O.type === 'hunt';
    for (const s of m.garrison || []) optional.push({ g: known(fewer(s, DEFS)), share: all ? 1 : GARRISON_MET }); // (posts and patrols stand thinner too: director.js)
    for (const s of m.patrol || []) optional.push({ g: known(fewer(s, DEFS)), share: all ? 0.8 : PATROL_MET });
    for (const q of [m.intro].concat(m.newcomers || [])) if (q && THREAT[q.type] !== undefined) groups.push([[q.type, 1]]);
    // surges (src/data/hordes.js): swarm bodies in dozens, with a few frames alongside
    let hordeHull = 0, hordeThreat = 0;
    for (const h of HORDES[m.id] || []) for (const w of h.waves || []) { const l = (w.list || []).concat(w.with || []); hordeHull += l.reduce((q, e) => q + hull(e[0]) * e[1], 0); hordeThreat = Math.max(hordeThreat, l.reduce((q, e) => q + threat(e[0]) * Math.min(e[1], 12), 0)); }
    let dirHull = 0, dirThreat = 0, cap = 0, dirGroups = 0;
    if (O.director) { const D = O.director, pool = /** @type {any[]} */ (D.pool).concat((m.roster && m.roster.slots) || []), tw = pool.reduce((s, p) => s + p[1], 0); // weights
      const avgHull = pool.reduce((s, p) => s + hull(p[0]) * p[1], 0) / tw, avgThreat = pool.reduce((s, p) => s + threat(p[0]) * p[1], 0) / tw;
      cap = (D.cap || 8) * (TOUGH.off ? 1 : TOUGH.awake || 1); const every = (D.every[0] + D.every[1]) / 2 * TOUGH.pace, size = Math.max(1, (D.size[0] + D.size[1]) / 2 * (TOUGH.off || TOUGH.noLift ? 1 : TOUGH.fewDir)), dur = m.par || 180; // (fewDir: thinner groups since the second pass, director.js)
      // cap is full frames awake at once (director.js scales it by level area, ceiling 16). Unless the pace is 'steady' the
      // director rests: quiet -> skirmish (to 55% of cap) -> a peak (to cap, two pulses of up to 7) -> quiet.
      const steady = D.pace === 'steady', P = /** @type {any} */ (!steady && D.pace ? D.pace : {}), q = P.quiet || [13, 8], sk = P.skirmish || [26, 34], qa = (q[0] + q[1]) / 2, sa = (sk[0] + sk[1]) / 2;
      const cycle = qa + sa + 30, act = steady ? 1 : sa / cycle, peaks = steady ? 0 : dur / cycle;
      // DIR_FILL: the share of those timed groups that actually arrive. The director skips a beat whenever the field is at its
      // limit, holds overflow in its queue, and leaves room for posts about to wake (calibrated on scripted playthroughs).
      // (DIR_FILL was fitted at pace 1.6. Beats were being skipped because the field was full, not because the timer was slow, so a
      // longer gap loses fewer of them: bot runs at pace 2.2 defeated as many hostiles as at 1.6. The share that arrives rises with the gap.)
      const fill = Math.min(0.9, DIR_FILL * (TOUGH.off ? 1 : TOUGH.pace / 1.6));
      const spawned = Math.min((dur * act / every) * size + peaks * Math.min(cap, 11), cap * (dur / 14)) * fill; dirHull = spawned * avgHull; dirGroups = size >= 3 ? spawned / size : 0;
      dirThreat = (steady ? Math.min(cap, size * 2.2) : Math.min(cap * 0.75, size * 2.6)) * avgThreat; }
    const gHull = (g) => g.reduce((q, e) => q + hull(e[0]) * e[1], 0), gThreat = (g) => g.reduce((q, e) => q + threat(e[0]) * e[1], 0);
    const waveHull = groups.reduce((s, g) => s + gHull(g), 0) + optional.reduce((s, o) => s + gHull(o.g) * o.share, 0) + hordeHull;
    const metGroups = groups.length + optional.reduce((s, o) => s + o.share, 0);
    // pressure while a group is up: the forced waves at full weight, a woken post at 0.8 (it is fought on the player's terms)
    const peakWave = Math.max(groups.reduce((mx, g) => Math.max(mx, gThreat(g)), 0), optional.reduce((mx, o) => Math.max(mx, gThreat(o.g) * 0.8), 0), hordeThreat * 0.7);
    // bosses bring arena attacks and reinforcements; figures are against a dodging player, like the tables
    // a boss on the kit (src/data/bosses.js) is not hull to chew through at a steady rate: armour by state, openings, downs,
    // phase set pieces and the soft enrage decide its length, so its fight is taken from measurement (BOSS_FIT) instead
    const FIT = BOSS_FIT[m.id];
    const bossHull = FIT ? 0 : O.boss ? hull(O.boss) : m.breaksReality ? 11500 : m.id === 'm10' ? 5600 : 0, bossThreat = FIT ? 0 : O.boss ? threat(O.boss) * ((O.bossOpts && O.bossOpts.dmgMul) || 1) + 5 : m.breaksReality ? 24 : bossHull ? 30 : 0;
    const mod = modMul(tier); // modifiers.js: a share of ordinary frames arrive plated, quick, shielded...
    const hpK = (1 + tier * hpTier) * mod.hull, dmgK = (1 + tier * dmgTier) * mod.threat;
    const totalHull = (waveHull + dirHull) * hpK + bossHull * (1 + tier * 0.05);
    // the player's guns improve as they buy: assume the median sustained output of what the mission's cumulative reward can afford
    const budget = MISSIONS.slice(0, tier).reduce((s, q) => s + q.reward * 1.35, 0) + 300;
    const afford = rows.filter((r) => r.price <= Math.max(700, budget * 0.45)), gun = Math.max(rows.find((r) => r.id === 'w_auto').sustained, med(afford.map((r) => r.sustained)));
    const dps = gun * 2 * 0.62; // two arms, ~62% of shots land
    // Armour: the same roster through the armour table with the classes of gun this purse buys, fought head-on (effHull), and
    // the sturdier first leader of each formed group of three or more (TOUGH.lead; formations.js). effK is what armour and
    // guards add to the hull that has to be chewed through; bosses keep their own rules.
    const mix = classMix((afford.length ? afford : rows.filter((r) => r.id === 'w_auto')).map((r) => PARTS[r.id]));
    const comp = []; for (const g of groups) comp.push(...g); for (const o of optional) for (const e of o.g) comp.push([e[0], e[1] * o.share]); if (O.director) for (const p of O.director.pool) comp.push([p[0], p[1]]);
    const plain = comp.reduce((s, e) => s + hull(e[0]) * e[1], 0), bodies = comp.reduce((s, e) => s + (SWARMK.test(e[0]) ? 0 : e[1]), 0);
    const effK = plain ? comp.reduce((s, e) => s + mixHull(e[0], mix, HEAD_ON) * e[1], 0) / plain : 1;
    const formed = groups.filter((g) => g.reduce((n, e) => n + (SWARMK.test(e[0]) ? 0 : e[1]), 0) >= 3).length + optional.reduce((s, o) => s + (o.g.reduce((n, e) => n + (SWARMK.test(e[0]) ? 0 : e[1]), 0) >= 3 ? o.share : 0), 0) + dirGroups;
    const leadHull = ARMOUR.off || !bodies ? 0 : formed * ((TOUGH.lead || 1) - 1 + ARMOUR.guard.leader * (1 - ARMOUR.guard.through)) * (plain / comp.reduce((s, e) => s + e[1], 0));
    const effHullTotal = ((waveHull + dirHull) * effK + leadHull) * hpK + bossHull * (1 + tier * 0.05);
    let clear = effHullTotal / dps + metGroups * 6 + 15;
    // some objectives set their own clock: a rush lasts as long as its timers, an escort as long as the float takes to arrive
    if (O.type === 'rush' && O.rushes) clear = O.rushes.reduce((s, r) => s + r.time, 0) + (O.rest || 8) * (O.rushes.length - 1);
    if (O.type === 'escort') clear = Math.max(clear, (m.par || 240) * 0.7);
    const UPTIME = UP[O.type] ?? 0.3;
    // Only a few ordinary hostiles hold a fire turn at once and big moves are budgeted (enemies.js FIRE, moves.js MOVE), so
    // pressure does not grow in step with the head count: past SAT it rises at a third of the rate.
    const sat = (p) => (p <= SAT ? p : SAT + (p - SAT) * 0.33);
    const pressure = (sat(Math.max(peakWave * 0.75, dirThreat)) + bossThreat) * dmgK;
    const wing = (parseInt(m.id.slice(1), 10) || 0) >= WING_FROM ? WING_K : 1;
    let taken = pressure * clear * UPTIME * wing; // not every second is at peak, and travel between fights is quiet
    let bossEff = 0, bossPart = 0;
    if (FIT) { // the boss part, as measured: its length on top of the rounds before it (a rush's clock already runs under the crawler, and m5's surges run inside the Giraffe fight from t=0), its cost in hull, and the hull it amounts to at this purse's guns
      const pre = FIT.at !== undefined ? Math.min(clear, FIT.at) : clear; if (!(waveHull + dirHull) || FIT.at === 0) { clear = 0; taken = 0; }
      bossEff = FIT.eff; const tB = FIT.eff / dps; // this purse's guns are not the starter's: the fight shortens with them, and costs hull in step with its length
      clear = Math.max(clear, (FIT.at !== undefined ? pre : clear) + tB); bossPart = FIT.lost * (tB / FIT.t) * BASE.armor * (1 + tier * 0.06); taken += bossPart;
    }
    out.push({ id: m.id, type: O.type, tier, hull: totalHull + bossEff, eff: effHullTotal + bossEff, effK, mix, dps, clear, pressure, taken, takenPct: taken / (BASE.armor * (1 + tier * 0.06)), modPct: FIT ? (taken - bossPart) / (BASE.armor * (1 + tier * 0.06)) : null, reward: m.reward });
  });
  return out;
}

// ---------- ability worth: rough share of a frame's effective power each one adds ----------
// Values are multipliers on damage dealt (d), damage taken avoided (t) or income (i), from the numbers in the code.
export const ABILITY_WORTH = {
  taunt_guard: { t: 0.10 * 0.6 }, execute: { d: 0.25 * 0.3 }, cleave: { d: 0.4 * 0.25 }, back_row: { d: 0.12 * 0.5 }, heal: { t: 0.003 * 60 * 0.6 / 1 * 0.5 }, pepper_dash: { d: 0.3 * 0.25 },
  kernel_combo: { d: 0.6 / 7 }, syrup_start: { t: 90 / 987 }, armor_break: { d: 0.2 * 0.3 }, slow: { t: 0.05 }, sour_aura: { t: 0.25 * 0.35 }, bagel_build: { t: 5 * 20 / 987 * 0.6 },
  treat_income: { i: 0.08 }, status_spread: { d: 0.05 }, sticky_lane: { t: 0.05 }, row_shield: { t: 50 * 6 / 987 * 0.4 }, cleanse: { t: 0.05 }, shakshuka_burn: { d: 0.06 },
  pull_start: { d: 0.05 }, copy_luck: { d: 0.15 * 0.3 }, survive_scale: { d: 0.1 }, ginger_decoy: { t: 0.07 }, pearl_stun: { t: 0.06 }, iceberg_lock: { d: 0.05 }, thorns: { d: 0.06 }, formation_captain: { d: 0.3 * 0.2 }, shield_breaker: { d: 0.15 * 0.4 },
};
export function abilityReport() { return Object.entries(ABILITY_WORTH).map(([k, v]) => ({ k, worth: (v.d || 0) + (v.t || 0) + (v.i || 0) * 0.6 })).map((r) => ({ ...r, flag: r.worth < 0.02 ? 'LOW' : r.worth > 0.15 ? 'HIGH' : '' })); }

// ---------- report ----------
const rows = weaponReport(), hosts = hostileReport(rows), miss = missionReport(rows), abil = abilityReport();
const check = process.argv.includes('--check'); let bad = 0;
console.log('Baseline frame: hull ' + BASE.armor + ', heat cap ' + HEAT_CAP + ', cooling ' + COOL + '/s. This is arithmetic, not playtesting.\n');
console.log(pad('weapon', 12), pad('price', 6), pad('burst', 7), pad('sustain', 8), pad('duty', 5), pad('range', 6), pad('power', 7), 'vs band median');
for (const r of rows.sort((a, b) => a.price - b.price)) { console.log(pad(r.id, 12), pad(r.price, 6), pad(f1(r.dps), 7), pad(f1(r.sustained), 8), pad(r.duty.toFixed(2), 5), pad(r.range, 6), pad(f1(r.power), 7), r.rel.toFixed(2) + (r.flag ? '  ' + r.flag : '')); if (r.flag) bad++; }
console.log('\nTime to kill at mission 1, ' + Math.round(LAND * 100) + '% of shots landing. start = starter pair (rapid light shots) head-on; flank = the same from the side and back;');
console.log('mid = the mid-catalogue mix head-on; before = the same hull without the armour pass (no table, no guard, no second hull raise).');
console.log(pad('hostile', 10), pad('base', 5), pad('hull', 6), pad('armour', 7), pad('guard', 6), pad('cost', 5), pad('threat/s', 9), pad('before', 7), pad('start', 7), pad('flank', 7), pad('mid', 6), pad('mid flank', 10), pad('threat/cost', 12), 'hull/cost');
for (const h of hosts) {
  const plated = h.arm === 'plate' || h.arm === 'shield', T = h.guard ? TTK_TARGET.guard : plated ? TTK_TARGET.plate : TTK_TARGET.frame;
  const out = !ARMOUR.off && h.arm !== 'swarm' && !BOSSK.test(h.id) && h.hp >= 90 && (h.ttkStarter < T[0] || h.ttkStarter > T[1]);
  const flat = !ARMOUR.off && h.guard && h.ttkFlank > h.ttkStarter * (1 - TTK_TARGET.flankSave);
  console.log(pad(h.id, 10), pad(h.hp, 5), pad(Math.round(h.hull), 6), pad(h.arm, 7), pad(h.guard ? Math.round(h.guard * 100) + '%' : '-', 6), pad(h.cost, 5), pad(f1(h.threat), 9), pad(f1(h.ttkOld) + 's', 7), pad(f1(h.ttkStarter) + 's', 7), pad(f1(h.ttkFlank) + 's', 7), pad(f1(h.ttkMid) + 's', 6), pad(f1(h.ttkMidFlank) + 's', 10), pad(h.perCost.toFixed(2), 12), f1(h.hpPerCost) + (out ? '  TTK outside ' + T.join('-') + ' s' : '') + (flat ? '  FLANK SAVES TOO LITTLE' : ''));
  if (out || flat) bad++;
}
// ---------- the armour table itself: legible, and never worse than about half ----------
{
  const A = ARMOUR, cls = ['rapid', 'heavy', 'area', 'beam', ''];
  console.log('\nArmour table (share of a hit that lands; floor ' + A.floor + '). front / back apply to plated kinds; "guard up" is the worst frontal case while a guard stands.');
  console.log(pad('armour', 8), cls.map((c) => pad(c || 'plain', 7)).join(''), pad('front', 7), pad('back', 6), 'worst case (front, guard up)');
  for (const arm of Object.keys(A.table)) {
    const plated = arm === 'plate' || arm === 'shield', worst = Math.min(...cls.map((c) => Math.max(A.floor, hitMul(arm, c, 0) * (plated ? A.facing.front * (arm === 'shield' ? A.guard.block : A.guard.through) : A.guard.through))));
    console.log(pad(arm, 8), cls.map((c) => pad(hitMul(arm, c, 0), 7)).join(''), pad(plated ? A.facing.front : 1, 7), pad(plated ? A.facing.back : A.backAny, 6), worst);
    for (const c of cls) { const v = hitMul(arm, c, 0); if (v < 0.5 || v > 1.6) { console.log('  FLAG: ' + arm + ' x ' + c + ' = ' + v + ' is outside 0.5-1.6: the table is meant to tilt a fight, not decide it'); bad++; } }
  }
  if (A.floor < 0.45) { console.log('  FLAG: floor ' + A.floor + ' lets less than about half of a hit through'); bad++; }
  if (A.react.turtle.front * A.facing.front < A.floor * 0.9) console.log('  note: a braced front is at the floor for every class');
  // the words on the cards and in the field guide against the numbers
  const { ARMOUR_WORDS } = await import('../src/ui/guide-data.js');
  for (const c of Object.keys(ARMOUR_WORDS)) { const W = ARMOUR_WORDS[c], cc = c === 'flame' ? 'area' : c, pl = hitMul('plate', cc, 0), sw = hitMul('swarm', cc, 0), fr = hitMul('frame', cc, 0);
    const saysWeakPlate = !!(W.weak && /Plating/.test(W.weak[1])), saysGoodPlate = /Plating/.test(W.good[1]), saysSwarm = /Swarm/.test(W.good[1]), saysLight = /Light frames/.test(W.good[1]);
    if (saysWeakPlate !== pl < 1 || (saysGoodPlate && !(pl > 1)) || (saysSwarm && !(sw > 1 || (sw >= 1 && pl < 1))) || (saysLight && !(fr > 1 || (fr >= 1 && pl < 1)))) { console.log('  FLAG: the card words for "' + (c || 'plain') + '" do not match the table (plate ' + pl + ', swarm ' + sw + ', frame ' + fr + ')'); bad++; } }
  // rewards for solving a formation: capped, so the most a mission can pay is known
  const R = A.reward, meanScrap = med(hosts.filter((h) => h.arm === 'plate' || h.arm === 'shield').map((h) => (HOST[h.id] || {}).scrap || 24));
  const most = R.guard.scrap * R.guard.cap + meanScrap * R.flank.scrapMul * R.flank.cap + R.leader.scrap * R.leader.cap + R.wall.scrap * R.wall.cap, least = Math.min(...MISSIONS.map((m) => m.reward || 1e9));
  console.log('Formation rewards: at most ' + Math.round(most) + ' coins a mission before the field thinning (guard ' + R.guard.cap + ' x ' + R.guard.scrap + ', flank ' + R.flank.cap + ' x ' + f1(meanScrap * R.flank.scrapMul) + ', leader ' + R.leader.cap + ' x ' + R.leader.scrap + ', wall ' + R.wall.cap + ' x ' + R.wall.scrap + '); the smallest mission reward is ' + least + '.');
  if (most > least * 0.6) { console.log('  FLAG: formation rewards could pay more than 60% of the smallest mission reward'); bad++; }
}
console.log('\n' + pad('mission', 8), pad('type', 12), pad('hull', 7), pad('armour x', 9), pad('dps', 6), pad('clear', 7), pad('pressure', 9), pad('taken', 7), pad('of hull', 8), 'reward   guns bought (class shares)');
let prev = 0, prevArena = 0;
for (const m of miss) {
  // Pure boss arenas (giraffe m5, overmind m10) have no mob lead-in, and kit bosses (BOSS_FIT) were fitted against the starter
  // gun (144 dps -> 34% hull on m5), so upgraded mid-catalogue guns (~175 dps) shorten m5 to ~28% while m10 climbs above it.
  const arenaBoss = /giraffe|overmind/.test(m.type || ''), bossy = arenaBoss || Boolean(BOSS_FIT[m.id]);
  const up = arenaBoss ? m.takenPct >= Math.max(0.27, prevArena * 0.85) : m.takenPct >= prev * (bossy ? 0.4 : 0.7);
  console.log(pad(m.id, 8), pad(m.type, 12), pad(Math.round(m.hull), 7), pad(m.effK.toFixed(2), 9), pad(f1(m.dps), 6), pad(Math.round(m.clear) + 's', 7), pad(f1(m.pressure), 9), pad(Math.round(m.taken), 7), pad(Math.round(m.takenPct * 100) + '%', 8), pad(m.reward, 8) + Object.entries(m.mix).map(([k, v]) => (k || 'plain') + ' ' + Math.round(v * 100) + '%').join(', ') + (up ? '' : '  DIP'));
  if (!up) bad++;
  if (arenaBoss) prevArena = Math.max(prevArena, m.takenPct);
  else prev = Math.max(prev, m.modPct ?? m.takenPct); // only the modelled mob part sets the bar for later mob missions
}
console.log('\n' + pad('ability', 18), 'worth');
for (const a of abil.sort((x, y) => y.worth - x.worth)) { console.log(pad(a.k, 18), (a.worth * 100).toFixed(1) + '%' + (a.flag ? '  ' + a.flag : '')); if (a.flag) bad++; }
console.log('\n' + Object.keys(LIMB_SIG).length + ' limb signatures listed in src/mech/limb-sigs.js (not modelled here).');
// ---------- modifiers and mini-bosses (src/game/modifiers.js, miniboss.js): read from the source text, reported apart ----------
// Neither is folded into the mission curve above: modifiers are a per-spawn chance, the mini-boss is an optional fight beside the side objective.
try {
  const ms = readFileSync(new URL('../src/game/modifiers.js', import.meta.url), 'utf8');
  const MT = {}; for (const m of ms.matchAll(/^  (\w+): \{ name: \[[^\]]*\][^\n]*?threat: ([\d.]+) \}/gm)) MT[m[1]] = +m[2];
  const chance = (ms.match(/MOD_CHANCE = \[([^\]]*)\]/) || [0, ''])[1].split(',').map(Number);
  const pools = [...(ms.match(/pool: \[(.*)\] \};/) || [0, ''])[1].matchAll(/\[([^\]]*)\]/g)].map((m) => m[1].split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean));
  const all = Object.keys(MT);
  const mini = { hp: MINI.hp, minHp: MINI.minHp, maxHp: MINI.maxHp, threat: MINI.threat };
  const HK = { ...MINI_HK };
  const miniHull = (id, kind) => Math.min(mini.maxHp, Math.max(mini.minHp, hull(kind) / toughK(kind) * mini.hp)) * (HK[id] || 1);
  const bases = {}; for (const [id, d] of Object.entries(MINIBOSSES)) bases[id] = [d.base, d.name[0]];
  console.log('\n' + pad('mission', 8), pad('mod chance', 11), pad('pool', 44), pad('threat x', 9), pad('mini-boss', 18), pad('hull', 6), 'threat/s (optional)');
  MISSIONS.forEach((m, tier) => {
    const c = chance[Math.min(tier, chance.length - 1)] || 0, pool = pools[tier] || all, avg = pool.length ? pool.reduce((s, k) => s + (MT[k] || 1), 0) / pool.length : 1, mul = 1 + c * (avg - 1);
    const mb = bases[m.id], h = mb ? miniHull(m.id, mb[0]) * (1 + tier * hpTier) : 0, th = mb ? threat(mb[0]) * mini.threat * (1 + tier * dmgTier) : 0;
    console.log(pad(m.id, 8), pad((c * 100).toFixed(0) + '%', 11), pad(pool.join(',') || '-', 44), pad(mul.toFixed(3), 9), pad(mb ? mb[1] : '-', 18), pad(Math.round(h), 6), f1(th));
    if (tier === 0 && c > 0) { console.log('  FLAG: mission 1 must have no modifiers'); bad++; }
  });
  // ---------- a mini-boss's company (src/data/minicalls.js): the escort that lands with it and the recruits it keeps calling ----------
  // Optional like the mini-boss itself, so reported apart from the mission curve. The fight is modelled two ways: the player goes
  // straight for the leader (the calls stop when it falls), or clears whoever is nearest first (the leader falls last and calls all the while).
  // The percentages are hull lost in that fight ("alone" = the same mini-boss with no company, for comparison).
  // COMPANY_UP is fitted to tests/bot runs of m1 with MINI=1 (the bot walks to the mini-boss and aims at it): 10 runs without company
  // lost a median 26% of hull over the mission, 10 with the m1 row lost 43%, so the company costs about 17 points going leader first.
  // The same bot aiming at whatever is nearest lost about 31% (10 runs): the "nearest first" column overstates that case, because
  // raiders die quickly to steady fire. Treat it as the upper end.
  const { CALLS, MINI_CALLS } = await import('../src/data/minicalls.js');
  // (a called escort or recruit takes only TOUGH.liftCalled of the second pass's lift; `soft` ones a share of the first pass only: enemies.js)
  const lift0 = (t) => liftOf(t, simDef(t)), calledK = (t) => (1 + (lift0(t) - 1) * TOUGH.liftCalled) / lift0(t);
  const CEIL = Math.round(16 * (TOUGH.off || TOUGH.noLift ? 1 : TOUGH.ceilK || 1)); // the director's ceiling on frames engaged at once (director.js BUDGET.frames0 x TOUGH.ceilK)
  const COMPANY_UP = 0.32, softK =(t, on) => (on ? (1 + (toughK(t) / lift0(t) - 1) * TOUGH.soft) / toughK(t) : calledK(t));
  const fe = (t) => (/^(swarm|scuttler|hopper)$/.test(t) ? 0 : /^(drone|roller|turret)$/.test(t) ? 0.5 : 1); // director.js weightOf, near enough: swarm free, small machines half
  const rowsOn = MISSIONS.map((m, tier) => ({ m, tier, C: MINI_CALLS[m.id] })).filter((q) => q.C && bases[q.m.id]);
  console.log('\n' + pad('company', 8), pad('escort', 30), pad('hull', 6), pad('thr/s', 6), pad('call every', 11), pad('grp hull', 9), pad('cap', 4), pad('alone', 9), pad('leader first', 22), pad('nearest first', 24), 'peak frames');
  for (const { m, tier, C } of rowsOn) {
    const hpK = 1 + tier * hpTier, dmgK = 1 + tier * dmgTier, dps = miss[tier].dps, mb = bases[m.id];
    const mh = miniHull(m.id, mb[0]) * hpK, mt = threat(mb[0]) * mini.threat * dmgK;
    const gH = (g, soft) => g.reduce((s, e) => s + hull(e[0]) * softK(e[0], soft) * e[1], 0) * hpK, gT = (g) => g.reduce((s, e) => s + threat(e[0]) / LIFT_DMG(e[0]) * Math.min(e[1], 12), 0) * dmgK, gF = (g) => g.reduce((s, e) => s + fe(e[0]) * e[1], 0);
    const esc = C.escort || [], grp = C.group || [], eH = gH(esc, CALLS.soft.escort), eT = gT(esc);
    const rH = grp.length ? grp.reduce((s, g) => s + gH(g, CALLS.soft.recruits), 0) / grp.length : 0, rT = grp.length ? grp.reduce((s, g) => s + gT(g), 0) / grp.length : 0, gap = (C.every || 0) + CALLS.tell;
    const rate = C.every ? rH / gap : 0; // recruit hull arriving per second while it stands
    const calls = (T) => (C.every && T > CALLS.first ? 1 + Math.floor((T - CALLS.first) / gap) : 0);
    // leader first: a guard loses at most a tenth of its hull a second (enemies.js), and the escort is still up when it falls
    const T1 = Math.max(10, mh / dps), n1 = calls(T1), left1 = eH + n1 * rH, T1b = T1 + left1 / dps;
    const taken1 = ((mt + eT + rT * 0.5) * T1 + (eT + rT) * 0.5 * (left1 / dps)) * COMPANY_UP;
    // nearest first: everything else is cleared as it comes, so the leader is up for the whole of it
    const T2 = dps > rate * 1.05 ? (mh + eH) / (dps - rate) : Infinity, n2 = Number.isFinite(T2) ? calls(T2) : Infinity;
    const taken2 = Number.isFinite(T2) ? (mt + eT * 0.5 + rT * 0.5) * T2 * COMPANY_UP : Infinity;
    const base = BASE.armor * (1 + tier * 0.06), peak = 1 + gF(esc) + Math.min(C.cap || 0, Math.max(0, ...grp.map(gF)) * 2);
    console.log(pad(m.id, 8), pad(esc.map((e) => e[1] + ' ' + e[0]).join(', ') || '-', 30), pad(Math.round(eH), 6), pad(f1(eT), 6), pad(C.every ? C.every + 's' : '-', 11), pad(Math.round(rH), 9), pad(C.cap ?? '-', 4), pad(Math.round(T1) + 's, ' + Math.round(100 * mt * T1 * COMPANY_UP / base) + '%', 9),
      pad(Math.round(T1b) + 's, ' + n1 + ' calls, ' + Math.round(100 * taken1 / base) + '%', 22), pad(Number.isFinite(T2) ? Math.round(T2) + 's, ' + n2 + ' calls, ' + Math.round(100 * taken2 / base) + '%' : 'never ends', 24), f1(peak) + ' of ' + CEIL);
    if (rate > dps * 0.5) { console.log('  FLAG: ' + m.id + ' recruits bring ' + Math.round(rate) + ' hull/s against ' + Math.round(dps) + ' dps: the fight cannot be won by clearing them'); bad++; }
    if (peak > CEIL - 2) { console.log('  FLAG: ' + m.id + ' mini-boss, escort and recruit cap ask for ' + f1(peak) + ' frames: the director keeps ' + (CEIL - 2) + ' (' + CEIL + ' less its margin), so some would never arrive'); bad++; }
    if (taken1 / base > 1.1) { console.log('  FLAG: ' + m.id + ' company costs ' + Math.round(100 * taken1 / base) + '% of hull even going straight for the leader'); bad++; }
  }
  console.log('  off (mini-boss stands alone): ' + (MISSIONS.filter((m) => !MINI_CALLS[m.id]).map((m) => m.id).join(', ') || 'none') + '.  Called hostiles pay ' + CALLS.pay * 100 + '% coins, capped at ' + CALLS.payCap * 100 + '% of the listed reward; gap x' + CALLS.diff.map((d) => d.every).join('/') + ' and counts x' + CALLS.diff.map((d) => d.n).join('/') + ' on Gentle/Standard/Spicy.');
} catch (e) { console.log('\n(modifiers / mini-bosses not readable: ' + (e instanceof Error ? e.message : String(e)) + ')'); }
// ---------- the player's defence types (mech/defence-data.js): each the best answer to its own threats ----------
// A minute of one threat against the three reference builds, each against itself with no defences. Hit sizes are measured
// (ordinary hostile hits land 9-18 hull); `late`: the hit comes this long after a dodger's dash began (a graze window covers it).
try {
  const { DEFENCE, soften, bossFloor } = await import('../src/mech/defence-data.js');
  const W0 = { wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_none' };
  const REF = { light: { core: 'core_light', head: 'head_sniper', arms: 'arms_light', legs: 'legs_ball', ...W0 }, starter: { core: 'core_std', head: 'head_std', arms: 'arms_std', legs: 'legs_biped', ...W0 }, heavy: { core: 'core_heavy', head: 'head_lobster', arms: 'arms_heavy', legs: 'legs_biped', ...W0 } };
  const PROF = { // hit, seconds between hits, a burst of n hits `in` seconds apart, the hit's tag; marked: a dodger avoids SKILL of them
    swarm: { hit: 9, gap: 0.7, info: { from: 'swarm' }, want: 'plate' }, suppress: { hit: 9, gap: 0.35, info: { from: 'suppress', kind: 'bullet' }, want: 'plate' },
    siege: { hit: 11, gap: 5, n: 3, in: 0.25, info: { from: 'siege', kind: 'blast' }, marked: true, late: 0.5, want: 'shield' },
    // marked blows in a real fight come with gunfire around them (`chip`), which keeps a shield layer from setting again
    marked: { hit: 18, gap: 3.5, info: { kind: 'ram' }, marked: true, late: 0.5, chip: { hit: 9, gap: 1.2, info: { kind: 'bullet' } }, want: 'evade', dodge: true },
    snipe: { hit: 18, gap: 4.5, info: { kind: 'bullet' }, want: 'shield' },
  };
  const DASH_EVERY = 2.5; // a dodging pilot dashes about this often, so a graze window of w seconds covers w / DASH_EVERY of other hits
  // a dodger steps out of SKILL of marked hits; a quicker dash catches some of the ones that would have been missed (dashCut)
  const minute = (S, P, dodge, defs) => { const ev = [], n = P.n || 1, avoid = SKILL + (1 - SKILL) * (defs ? S.dashCut || 0 : 0); let lost = 0, ward = defs ? S.ward || 0 : 0, last = -99, acc = 0;
    for (let t = 0; t < 60; t += P.gap) for (let i = 0; i < n; i++) { if (P.marked && dodge && (acc += avoid) >= 1) { acc -= 1; continue; } ev.push([t + i * (P.in || 0), P, true]); }
    if (P.chip) for (let t = 0.6; t < 60; t += P.chip.gap) ev.push([t, P.chip, false]);
    ev.sort((a, b) => a[0] - b[0]);
    for (const [t, Q, main] of ev) { const q = t - last - DEFENCE.shield.delay; if (defs && S.ward && q > 0) ward = Math.min(S.ward, ward + S.ward * DEFENCE.shield.fill * q);
      let d = Q.hit; if (defs) { const late = main && P.marked && S.slip >= P.late, f = !dodge ? 0 : late ? 1 : Math.min(1, (S.slip || 0) / DASH_EVERY);
        d = f * soften(S, d, Q.info, true) + (1 - f) * soften(S, d, Q.info, false); if (ward > 0) { const a = Math.min(ward, d); ward -= a; d -= a; } }
      lost += d; last = t; }
    return lost; };
  console.log('\nDefence types: share of a minute of each threat a reference build takes off (standing / dodging)');
  console.log(pad('build', 9), pad('type', 8), pad('plate', 6), pad('ward', 5), pad('graze', 10), Object.keys(PROF).map((k) => pad(k, 13)).join(''), 'boss');
  const cut = {};
  for (const [nm, lo] of Object.entries(REF)) { const S = computeStats({ ...DEFAULT_LOADOUT, ...lo }); cut[nm] = { type: S.def && S.def.type };
    const cells = Object.entries(PROF).map(([k, P]) => { const c0 = 1 - minute(S, P, false, true) / minute(S, P, false, false), c1 = 1 - minute(S, P, true, true) / (minute(S, P, true, false) || 1); cut[nm][k] = P.dodge ? c1 : c0; return pad(Math.round(c0 * 100) + '/' + Math.round(c1 * 100) + '%', 13); });
    const info = { atk: 'x', share: 0.12 }, d0 = 0.12 * S.armor, bd = Math.max(soften(S, d0, info, true), bossFloor(info, S.armor)) - Math.min(S.ward || 0, Math.max(0, d0 - bossFloor(info, S.armor)));
    cut[nm].boss = 1 - Math.max(bd, bossFloor(info, S.armor)) / d0;
    console.log(pad(nm, 9), pad(cut[nm].type, 8), pad(S.plate, 6), pad(S.ward, 5), pad(Math.round(S.graze * 100) + '% ' + S.slip + 's', 10), cells.join(''), Math.round(cut[nm].boss * 100) + '%'); }
  const byType = {}; for (const nm in cut) byType[cut[nm].type] = cut[nm];
  for (const [k, P] of Object.entries(PROF)) { const ranked = Object.entries(byType).sort((a, b) => b[1][k] - a[1][k]); if (ranked[0][0] !== P.want) { console.log('  FLAG: ' + P.want + ' should answer ' + k + ' best; ' + ranked[0][0] + ' does (' + ranked.map((r) => r[0] + ' ' + Math.round(r[1][k] * 100) + '%').join(', ') + ')'); bad++; } }
  for (const nm in cut) if (cut[nm].boss > DEFENCE.bossCut + 1e-6) { console.log('  FLAG: ' + nm + ' takes ' + Math.round(cut[nm].boss * 100) + '% off a boss attack; the agreed most is ' + DEFENCE.bossCut * 100 + '%'); bad++; }
  console.log('  resistances capped at ' + DEFENCE.resCap * 100 + '%; a boss attack loses at most ' + DEFENCE.bossCut * 100 + '% to any build, its push likewise.');
} catch (e) { console.log('\n(defence types not readable: ' + (e instanceof Error ? e.message : String(e)) + ')'); }
// ---------- Hangar weaponDps() sanity check against catalogue definitions ----------
{
  const weapons = PART_LIST.filter((p) => p.kind === 'weapon');
  for (const w of weapons) {
    const d = weaponDps(/** @type {any} */ (w));
    if (!Number.isFinite(d) || d <= 15) {
      console.log('  FLAG: weaponDps(' + w.id + ') returned invalid DPS ' + d);
      bad++;
    }
  }
}
console.log(bad ? bad + ' flags' : 'no flags');
if (check && bad) process.exit(1);
