// Balance arithmetic (NOT playtesting): derives numbers from the catalogue and mission data and flags outliers.
//   node tests/balance-sim.mjs            full report
//   node tests/balance-sim.mjs --check    exit 1 when a weapon is an outlier in its price band or the mission curve is not monotone
// Hostile threat figures (THREAT) are estimates unless tests/threat-measured.json exists (see tests/threat-measure.browser.js);
// everything else is computed here from the catalogue and mission data.
import { PART_LIST, PARTS, computeStats, DEFAULT_LOADOUT } from '../src/mech/parts.js';
import { MISSIONS } from '../src/data/missions.js';
import { LIMB_SIG } from '../src/mech/limb-sigs.js';
import { readFileSync } from 'node:fs';

const BASE = computeStats({ ...DEFAULT_LOADOUT });
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const pad = (s, n) => String(s).padEnd(n);

// ---------- hostile data, read from the source text (the module itself needs a browser) ----------
const src = readFileSync(new URL('../src/game/enemies.js', import.meta.url), 'utf8');
const HOST = {};
for (const m of src.matchAll(/^  (\w+): \{ name: \[[^\]]*\], hp: ([\d.]+), speed: ([\d.]+), radius: ([\d.]+), ai: '(\w+)', scrap: ([\d.]+)[^\n]*?cost: ([\d.]+)(?:, range: ([\d.]+))?/gm)) HOST[m[1]] = { hp: +m[2], speed: +m[3], radius: +m[4], ai: m[5], scrap: +m[6], cost: +m[7], range: +(m[8] || 0), boss: /boss: true/.test(m[0]) };
const hpTier = +(src.match(/1 \+ tier \* ([\d.]+)\) \* \(opts\.hpMul/) || [0, 0.11])[1], dmgTier = +(src.match(/this\.dmgMul = \(1 \+ tier \* ([\d.]+)\)/) || [0, 0.06])[1];
const eliteHp = +(src.match(/hp: d\.hp \* ([\d.]+), scrap/) || [0, 2.3])[1];
// Damage per second one hostile deals to the baseline frame at tier 0, MEASURED in the running game by stepping real fights
// (two of the type for 20 s, war layer): STILL against a frame that never moves, DODGE against a bot that steps out of every marked
// shape and dashes. Re-measure after touching fire rates or moves (the harness is described in tests/threat-measure.browser.js);
// tests/threat-measured.json, when present, replaces both tables: { still: {...}, dodge: {...} }.
export const STILL = { drone: 2.5, grunt: 13.3, flak: 11.4, roller: 1.2, sniper: 12.2, heavy: 12.1, mortar: 12.9, turret: 8.1, swarm: 0.7, scuttler: 1, hopper: 1.2, shield: 9.6, bomber: 19.2, flamer: 13.3, medic: 0, charger: 6.2, blinker: 10.2, carrier: 3, holo: 3, elite: 12.8, warden: 62.9,
  a_burrow: 2.7, a_tether: 0, a_miner: 2.2, a_mine: 0, a_jump: 3.6, a_wall: 3.7, a_hook: 1.1, a_stalk: 5.6, a_spot: 4.2, a_split: 4.1, a_split_s: 2, a_hazard: 3, a_conduct: 2.2, a_relink: 0, a_lull: 3,
  // hostile vehicles (hvehicles.js): ESTIMATES from short runs on a noisy level, not the 20 s harness. Not in any roster yet; re-measure before using.
  v_bike: 1.0, v_ram: 5.5, v_gunship: 4.6, v_crawler: 4, v_harvest: 0.5, v_van: 3, v_carrier: 0.5, v_relay: 0 }; // vehicles: measured on a quiet m1, 22 s each (bikes as a pack of three, van with its swarm; a carrier is its cargo)
export const DODGED = { drone: 1.5, grunt: 5.5, flak: 5.7, roller: 1.2, sniper: 5.3, heavy: 11.1, mortar: 8.1, turret: 3.4, swarm: 0, scuttler: 0, hopper: 0, shield: 7, bomber: 5.4, flamer: 7.6, medic: 0, charger: 0, blinker: 6.3, carrier: 2.2, holo: 1.5, elite: 9.6, warden: 50.8,
  a_burrow: 0, a_tether: 0, a_miner: 0.7, a_mine: 0, a_jump: 0, a_wall: 0, a_hook: 0, a_stalk: 1.3, a_spot: 0.4, a_split: 0, a_split_s: 0, a_hazard: 0, a_conduct: 0, a_relink: 0, a_lull: 1.7,
  v_bike: 0.4, v_ram: 1.4, v_gunship: 0, v_crawler: 0.5, v_harvest: 0, v_van: 0.5, v_carrier: 0, v_relay: 0 }; // measured with the dodging bot, as above (crawler rounded up from 0)
// What a kind adds without hitting anyone itself (mending, holding the player still, hurrying the others, bringing them back).
const SUPPORT = { medic: 2.5, a_tether: 3, a_conduct: 3, a_relink: 1.5, a_lull: 1.5, shield: 1, carrier: 2 };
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
const threat = (t) => { const b = t.replace(/^x_/, ''); return (THREAT[b] ?? 6) * (t.startsWith('x_') ? 1.7 : 1) * (toughK(t) > 1 ? TOUGH.dmg : 1); };
// hull of the kinds defined outside enemies.js: the archetypes and the swarm tier
const XHULL = {};
try { for (const m of readFileSync(new URL('../src/game/archetypes.js', import.meta.url), 'utf8').matchAll(/^  (a_\w+): \{ name: \[[^\]]*\][^\n]*?hp: ([\d.]+)/gm)) XHULL[m[1]] = +m[2]; } catch (e) { /* none */ }
const hordeSrc = (() => { try { return readFileSync(new URL('../src/data/hordes.js', import.meta.url), 'utf8'); } catch (e) { return ''; } })();
for (const m of hordeSrc.matchAll(/^  (\w+): \{ kind: '\w+', name: \[[^\]]*\], hp: ([\d.]+)/gm)) XHULL[m[1]] = +m[2];
const { HORDES = {} } = await import('../src/data/hordes.js').catch(() => ({}));
// sturdier frames (src/data/tough.js): more hull, eased damage, slower reinforcements; the game and this model read the same table
const { TOUGH, toughOf } = await import('../src/data/tough.js');
const toughK = (t) => { const b = t.replace(/^x_/, ''); return toughOf(t, { boss: /^(elite|warden)$/.test(b), swarm: /^(swarm|scuttler|hopper)$/.test(b), holo: b === 'holo', vehicle: b.startsWith('v_'), arch: b.startsWith('a_'), radius: 1 }); };
const hull = (t) => { const b = t.replace(/^x_/, ''); return (HOST[b] && !XHULL[b] ? HOST[b].hp : XHULL[b] || 150) * (t.startsWith('x_') ? eliteHp : 1) * toughK(t); };
const GARRISON_MET = 0.6, PATROL_MET = 0.5;
// UP: the share of a mission's clock spent under its peak pressure, by objective. Fetching and chasing are mostly travel; a
// float or a rush cannot be walked away from; a boss arena is the fight and nothing else.
const UP = { exterminate: 0.12, deliver: 0.1, hold: 0.3, hunt: 0.17, giraffe: 0.3, chase: 0.28, escort: 0.28, rush: 0.85, overmind: 1.0 }; // rush refitted after the sturdier-frames pass (bot median 71% on m9)
// Line 22 is on the player's wing from mission WING_FROM without being called (src/game/allies.js WING.from): it draws fire, adds
// about 60% of a starter gun and throws a barrier once. Bot runs with it lose about a third less hull than the same data without.
const WING_FROM = 6, WING_K = 0.65;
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
  // a ring of lobs mostly overlaps on the mark, a skipping lob usually lands one more blast, a flame fan lands most of its tongues up close;
  // a cluster lob's bomblets (each 0.4 of the shell, combat.js LOB.bomblet) land about a quarter of their damage on any one target (measured);
  // a sticky charge, an airburst and a seeking volley deal their listed damage once, so they add nothing here
  const multi = (w.lob && w.lob.n ? w.lob.n * 0.85 : 1) * (w.lob && w.lob.skip ? 1.4 : 1) * (w.lob && w.lob.cluster ? 1 + w.lob.cluster * 0.4 * 0.25 : 1) * (w.fl && w.fl.n ? w.fl.n * 0.75 : 1) * (w.wk === 'flame' && w.heatScale ? 1 + 0.25 * w.heatScale : 1);
  const dps = beam ? w.dmg : w.dmg * (w.pellets || 1) * (w.burst || 1) * multi * (w.charge ? 1 / (1 / w.rate + w.charge) : w.rate); // a charge-up lengthens the cycle (same rule as weaponDps)
  const heatRate = beam ? w.heat : w.heat * w.rate; // heat is charged once per trigger pull, whatever the salvo size
  let duty = 1;
  if (heatRate > COOL) { const t1 = HEAT_CAP / (heatRate - COOL), t2 = 1.5 + (HEAT_CAP * 0.7) / (COOL * 1.6); duty = t1 / (t1 + t2); }
  const range = w.range || (melee ? 4.2 : w.wk === 'rail' ? 46 : 26);
  // pellets and wide spread lose shots at range; splash, piercing and status add value. Coarse on purpose.
  const acc = melee ? 0.9 : w.wk === 'missile' ? 0.9 : w.wk === 'lob' ? 0.88 : (w.pellets || 1) > 1 || w.wk === 'flame' ? Math.max(0.45, 1 - (w.spread || 0) * 1.2) : Math.max(0.6, 1 - (w.spread || 0) * 4);
  const reach = Math.sqrt(Math.min(1.3, Math.max(0.35, range / 30)));
  const splash = 1 + Math.min(0.6, (w.aoe || 0) * 0.13);
  const rk = w.rider ? Object.keys(w.rider) : [];
  const util = 1 + Math.min(0.36, rk.length * 0.12) + (rk.includes('zone') || rk.includes('trail') ? 0.35 : 0) + (w.leech ? 0.1 : 0) + (w.chill ? 0.08 : 0) + (w.charge ? -0.1 : 0);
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
  return Object.entries(HOST).filter(([k]) => k !== 'holo').map(([k, d]) => ({ id: k, hp: d.hp, cost: d.cost, threat: threat(k), ttkStarter: d.hp / (starter * 0.7), ttkMid: d.hp / (mid * 0.7), perCost: threat(k) / d.cost, hpPerCost: d.hp / d.cost }));
}

// ---------- missions: expected pressure, clear time and damage taken ----------
// A mission's "load" is the hostile hull the player must chew through and the threat on screen while doing it.
export function missionReport(rows) {
  const out = [];
  MISSIONS.forEach((m, tier) => {
    const O = m.obj || {}, groups = [];
    for (const w of O.waves || []) groups.push(w);
    if (O.escorts) groups.push(O.escorts);
    // director.js: squads holding the level (met one at a time, asleep until noticed) and patrols on the routes
    // Garrisons and patrols are NOT waves: they sleep at their posts and are met one squad at a time, and only those on the
    // way to the objective have to be fought at all. GARRISON_MET / PATROL_MET is the share assumed met on a normal run
    // (clear-them-all missions meet every one).
    const known = (g) => g.filter((e) => THREAT[String(e[0]).replace(/^x_/, '')] !== undefined);
    const optional = [], all = O.type === 'exterminate' || O.type === 'hunt';
    for (const s of m.garrison || []) optional.push({ g: known(s), share: all ? 1 : GARRISON_MET });
    for (const s of m.patrol || []) optional.push({ g: known(s), share: all ? 0.8 : PATROL_MET });
    for (const q of [m.intro].concat(m.newcomers || [])) if (q && THREAT[q.type] !== undefined) groups.push([[q.type, 1]]);
    // surges (src/data/hordes.js): swarm bodies in dozens, with a few frames alongside
    let hordeHull = 0, hordeThreat = 0;
    for (const h of HORDES[m.id] || []) for (const w of h.waves || []) { const l = (w.list || []).concat(w.with || []); hordeHull += l.reduce((q, e) => q + hull(e[0]) * e[1], 0); hordeThreat = Math.max(hordeThreat, l.reduce((q, e) => q + threat(e[0]) * Math.min(e[1], 12), 0)); }
    let dirHull = 0, dirThreat = 0, cap = 0;
    if (O.director) { const D = O.director, pool = D.pool.concat((m.roster && m.roster.slots) || []), tw = pool.reduce((s, p) => s + p[1], 0); // weights
      const avgHull = pool.reduce((s, p) => s + hull(p[0]) * p[1], 0) / tw, avgThreat = pool.reduce((s, p) => s + threat(p[0]) * p[1], 0) / tw;
      cap = D.cap || 8; const every = (D.every[0] + D.every[1]) / 2 * TOUGH.pace, size = (D.size[0] + D.size[1]) / 2, dur = m.par || 180;
      // cap is full frames awake at once (director.js scales it by level area, ceiling 16). Unless the pace is 'steady' the
      // director rests: quiet -> skirmish (to 55% of cap) -> a peak (to cap, two pulses of up to 7) -> quiet.
      const steady = D.pace === 'steady', P = (!steady && D.pace) || {}, q = P.quiet || [13, 8], sk = P.skirmish || [26, 34], qa = (q[0] + q[1]) / 2, sa = (sk[0] + sk[1]) / 2;
      const cycle = qa + sa + 30, act = steady ? 1 : sa / cycle, peaks = steady ? 0 : dur / cycle;
      // DIR_FILL: the share of those timed groups that actually arrive. The director skips a beat whenever the field is at its
      // limit, holds overflow in its queue, and leaves room for posts about to wake (calibrated on scripted playthroughs).
      const spawned = Math.min((dur * act / every) * size + peaks * Math.min(cap, 11), cap * (dur / 14)) * DIR_FILL; dirHull = spawned * avgHull;
      dirThreat = (steady ? Math.min(cap, size * 2.2) : Math.min(cap * 0.75, size * 2.6)) * avgThreat; }
    const gHull = (g) => g.reduce((q, e) => q + hull(e[0]) * e[1], 0), gThreat = (g) => g.reduce((q, e) => q + threat(e[0]) * e[1], 0);
    const waveHull = groups.reduce((s, g) => s + gHull(g), 0) + optional.reduce((s, o) => s + gHull(o.g) * o.share, 0) + hordeHull;
    const metGroups = groups.length + optional.reduce((s, o) => s + o.share, 0);
    // pressure while a group is up: the forced waves at full weight, a woken post at 0.8 (it is fought on the player's terms)
    const peakWave = Math.max(groups.reduce((mx, g) => Math.max(mx, gThreat(g)), 0), optional.reduce((mx, o) => Math.max(mx, gThreat(o.g) * 0.8), 0), hordeThreat * 0.7);
    // bosses bring arena attacks and reinforcements; figures are against a dodging player, like the tables
    const bossHull = O.boss ? hull(O.boss) : m.breaksReality ? 11500 : m.id === 'm10' ? 5600 : 0, bossThreat = O.boss ? threat(O.boss) * ((O.bossOpts && O.bossOpts.dmgMul) || 1) + 5 : m.breaksReality ? 24 : bossHull ? 30 : 0;
    const mod = modMul(tier); // modifiers.js: a share of ordinary frames arrive plated, quick, shielded...
    const hpK = (1 + tier * hpTier) * mod.hull, dmgK = (1 + tier * dmgTier) * mod.threat;
    const totalHull = (waveHull + dirHull) * hpK + bossHull * (1 + tier * 0.05);
    // the player's guns improve as they buy: assume the median sustained output of what the mission's cumulative reward can afford
    const budget = MISSIONS.slice(0, tier).reduce((s, q) => s + q.reward * 1.35, 0) + 300;
    const afford = rows.filter((r) => r.price <= Math.max(700, budget * 0.45)), gun = Math.max(rows.find((r) => r.id === 'w_auto').sustained, med(afford.map((r) => r.sustained)));
    const dps = gun * 2 * 0.62; // two arms, ~62% of shots land
    let clear = totalHull / dps + metGroups * 6 + 15;
    // some objectives set their own clock: a rush lasts as long as its timers, an escort as long as the float takes to arrive
    if (O.type === 'rush' && O.rushes) clear = O.rushes.reduce((s, r) => s + r.time, 0) + (O.rest || 8) * (O.rushes.length - 1);
    if (O.type === 'escort') clear = Math.max(clear, (m.par || 240) * 0.7);
    const UPTIME = UP[O.type] ?? 0.3;
    // Only a few ordinary hostiles hold a fire turn at once and big moves are budgeted (enemies.js FIRE, moves.js MOVE), so
    // pressure does not grow in step with the head count: past SAT it rises at a third of the rate.
    const sat = (p) => (p <= SAT ? p : SAT + (p - SAT) * 0.33);
    const pressure = (sat(Math.max(peakWave * 0.75, dirThreat)) + bossThreat) * dmgK;
    const wing = (parseInt(m.id.slice(1), 10) || 0) >= WING_FROM ? WING_K : 1;
    const taken = pressure * clear * UPTIME * wing; // not every second is at peak, and travel between fights is quiet
    out.push({ id: m.id, type: O.type, tier, hull: totalHull, dps, clear, pressure, taken, takenPct: taken / (BASE.armor * (1 + tier * 0.06)), reward: m.reward });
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
console.log('\n' + pad('hostile', 9), pad('hull', 6), pad('cost', 5), pad('threat/s', 9), pad('ttk start', 10), pad('ttk mid', 8), pad('threat/cost', 12), 'hull/cost');
for (const h of hosts) console.log(pad(h.id, 9), pad(h.hp, 6), pad(h.cost, 5), pad(f1(h.threat), 9), pad(f1(h.ttkStarter) + 's', 10), pad(f1(h.ttkMid) + 's', 8), pad(h.perCost.toFixed(2), 12), f1(h.hpPerCost));
console.log('\n' + pad('mission', 8), pad('type', 12), pad('hull', 7), pad('dps', 6), pad('clear', 7), pad('pressure', 9), pad('taken', 7), pad('of hull', 8), 'reward');
let prev = 0;
for (const m of miss) { const bossy = /hunt|giraffe|overmind/.test(m.type || ''), up = m.takenPct >= prev * (bossy ? 0.4 : 0.7); /* boss missions are shorter and spikier by design */ console.log(pad(m.id, 8), pad(m.type, 12), pad(Math.round(m.hull), 7), pad(f1(m.dps), 6), pad(Math.round(m.clear) + 's', 7), pad(f1(m.pressure), 9), pad(Math.round(m.taken), 7), pad(Math.round(m.takenPct * 100) + '%', 8), m.reward + (up ? '' : '  DIP')); if (!up) bad++; prev = Math.max(prev, m.takenPct); }
console.log('\n' + pad('ability', 18), 'worth');
for (const a of abil.sort((x, y) => y.worth - x.worth)) { console.log(pad(a.k, 18), (a.worth * 100).toFixed(1) + '%' + (a.flag ? '  ' + a.flag : '')); if (a.flag) bad++; }
console.log('\n' + Object.keys(LIMB_SIG).length + ' limb signatures listed in src/mech/limb-sigs.js (not modelled here).');
// ---------- modifiers and mini-bosses (src/game/modifiers.js, miniboss.js): read from the source text, reported apart ----------
// Neither is folded into the mission curve above: modifiers are a per-spawn chance, the mini-boss is an optional fight beside the side objective.
try {
  const ms = readFileSync(new URL('../src/game/modifiers.js', import.meta.url), 'utf8'), bs = readFileSync(new URL('../src/game/miniboss.js', import.meta.url), 'utf8');
  const MT = {}; for (const m of ms.matchAll(/^  (\w+): \{ name: \[[^\]]*\][^\n]*?threat: ([\d.]+) \}/gm)) MT[m[1]] = +m[2];
  const chance = (ms.match(/MOD_CHANCE = \[([^\]]*)\]/) || [0, ''])[1].split(',').map(Number);
  const pools = [...(ms.match(/pool: \[(.*)\] \};/) || [0, ''])[1].matchAll(/\[([^\]]*)\]/g)].map((m) => m[1].split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean));
  const all = Object.keys(MT), num = (k, d) => +((bs.match(new RegExp(k + ': ([\\d.]+)')) || [0, d])[1]);
  const mini = { hp: num('hp', 5.5), minHp: num('minHp', 1100), threat: num('threat', 3.2) };
  const bases = {}; for (const m of bs.matchAll(/^  (m\d+): \{ base: '(\w+)', name: \['([^']*)'/gm)) bases[m[1]] = [m[2], m[3]];
  console.log('\n' + pad('mission', 8), pad('mod chance', 11), pad('pool', 44), pad('threat x', 9), pad('mini-boss', 18), pad('hull', 6), 'threat/s (optional)');
  MISSIONS.forEach((m, tier) => {
    const c = chance[Math.min(tier, chance.length - 1)] || 0, pool = pools[tier] || all, avg = pool.length ? pool.reduce((s, k) => s + (MT[k] || 1), 0) / pool.length : 1, mul = 1 + c * (avg - 1);
    const mb = bases[m.id], h = mb ? Math.max(mini.minHp, hull(mb[0]) / toughK(mb[0]) * mini.hp) * (1 + tier * hpTier) : 0, th = mb ? threat(mb[0]) * mini.threat * (1 + tier * dmgTier) : 0;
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
  const COMPANY_UP = 0.32, softK = (t, on) => (on ? (1 + (toughK(t) - 1) * TOUGH.soft) / toughK(t) : 1);
  const fe = (t) => (/^(swarm|scuttler|hopper)$/.test(t) ? 0 : /^(drone|roller|turret)$/.test(t) ? 0.5 : 1); // director.js weightOf, near enough: swarm free, small machines half
  const rowsOn = MISSIONS.map((m, tier) => ({ m, tier, C: MINI_CALLS[m.id] })).filter((q) => q.C && bases[q.m.id]);
  console.log('\n' + pad('company', 8), pad('escort', 30), pad('hull', 6), pad('thr/s', 6), pad('call every', 11), pad('grp hull', 9), pad('cap', 4), pad('alone', 9), pad('leader first', 22), pad('nearest first', 24), 'peak frames');
  for (const { m, tier, C } of rowsOn) {
    const hpK = 1 + tier * hpTier, dmgK = 1 + tier * dmgTier, dps = miss[tier].dps, mb = bases[m.id];
    const mh = Math.max(mini.minHp, hull(mb[0]) / toughK(mb[0]) * mini.hp) * hpK, mt = threat(mb[0]) * mini.threat * dmgK;
    const gH = (g, soft) => g.reduce((s, e) => s + hull(e[0]) * softK(e[0], soft) * e[1], 0) * hpK, gT = (g) => g.reduce((s, e) => s + threat(e[0]) * Math.min(e[1], 12), 0) * dmgK, gF = (g) => g.reduce((s, e) => s + fe(e[0]) * e[1], 0);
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
      pad(Math.round(T1b) + 's, ' + n1 + ' calls, ' + Math.round(100 * taken1 / base) + '%', 22), pad(Number.isFinite(T2) ? Math.round(T2) + 's, ' + n2 + ' calls, ' + Math.round(100 * taken2 / base) + '%' : 'never ends', 24), f1(peak) + ' of 16');
    if (rate > dps * 0.5) { console.log('  FLAG: ' + m.id + ' recruits bring ' + Math.round(rate) + ' hull/s against ' + Math.round(dps) + ' dps: the fight cannot be won by clearing them'); bad++; }
    if (peak > 14) { console.log('  FLAG: ' + m.id + ' mini-boss, escort and recruit cap ask for ' + f1(peak) + ' frames: the director keeps 14 (16 less its margin), so some would never arrive'); bad++; }
    if (taken1 / base > 0.5) { console.log('  FLAG: ' + m.id + ' company costs ' + Math.round(100 * taken1 / base) + '% of hull even going straight for the leader'); bad++; }
  }
  console.log('  off (mini-boss stands alone): ' + (MISSIONS.filter((m) => !MINI_CALLS[m.id]).map((m) => m.id).join(', ') || 'none') + '.  Called hostiles pay ' + CALLS.pay * 100 + '% coins, capped at ' + CALLS.payCap * 100 + '% of the listed reward; gap x' + CALLS.diff.map((d) => d.every).join('/') + ' and counts x' + CALLS.diff.map((d) => d.n).join('/') + ' on Gentle/Standard/Spicy.');
} catch (e) { console.log('\n(modifiers / mini-bosses not readable: ' + e.message + ')'); }
console.log(bad ? bad + ' flags' : 'no flags');
if (check && bad) process.exit(1);
