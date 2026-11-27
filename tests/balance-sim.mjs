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
// Damage per second each hostile deals to a stationary baseline frame at tier 0, including its signature move.
// ESTIMATES read off the attack numbers in enemies.js and moves.js. tests/threat-measure.browser.js measures them in the running
// game; save its result as tests/threat-measured.json and it replaces this table. A moving player takes a fraction of this (DODGE).
export const THREAT = { drone: 3.2, grunt: 7.5, flak: 9.5, roller: 6.5, sniper: 8.5, heavy: 17, mortar: 11, turret: 9, swarm: 1.6, shield: 8, bomber: 10, flamer: 13, medic: 2, charger: 11, blinker: 8.5, carrier: 9, holo: 3, elite: 30, warden: 34 };
try { Object.assign(THREAT, JSON.parse(readFileSync(new URL('./threat-measured.json', import.meta.url), 'utf8'))); } catch (e) { /* use the table above */ }
const DODGE = 0.38; // share of stationary-target damage a moving, dashing player is assumed to take
const threat = (t) => { const b = t.replace(/^x_/, ''); return (THREAT[b] ?? 8) * (t.startsWith('x_') ? 1.7 : 1); };
const hull = (t) => { const b = t.replace(/^x_/, ''); return (HOST[b] ? HOST[b].hp : 150) * (t.startsWith('x_') ? eliteHp : 1); };

// ---------- weapons ----------
const HEAT_CAP = BASE.heatCap, COOL = BASE.cooling;
export function weaponRow(w) {
  const beam = w.wk === 'laser', melee = w.wk === 'blade';
  const dps = beam ? w.dmg : w.dmg * (w.pellets || 1) * (w.burst || 1) * w.rate;
  const heatRate = beam ? w.heat : w.heat * w.rate; // heat is charged once per trigger pull, whatever the salvo size
  let duty = 1;
  if (heatRate > COOL) { const t1 = HEAT_CAP / (heatRate - COOL), t2 = 1.5 + (HEAT_CAP * 0.7) / (COOL * 1.6); duty = t1 / (t1 + t2); }
  const range = w.range || (melee ? 4.2 : w.wk === 'rail' ? 46 : 26);
  // pellets and wide spread lose shots at range; splash, piercing and status add value. Coarse on purpose.
  const acc = melee ? 0.9 : w.wk === 'missile' ? 0.9 : (w.pellets || 1) > 1 || w.wk === 'flame' ? Math.max(0.45, 1 - (w.spread || 0) * 1.2) : Math.max(0.6, 1 - (w.spread || 0) * 4);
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
    let dirHull = 0, dirThreat = 0, cap = 0;
    if (O.director) { const D = O.director, pool = D.pool, tw = pool.reduce((s, p) => s + p[1], 0); // weights
      const avgHull = pool.reduce((s, p) => s + hull(p[0]) * p[1], 0) / tw, avgThreat = pool.reduce((s, p) => s + threat(p[0]) * p[1], 0) / tw;
      cap = D.cap || 8; const every = (D.every[0] + D.every[1]) / 2, size = (D.size[0] + D.size[1]) / 2, dur = m.par || 180;
      const spawned = Math.min((dur / every) * size, cap * (dur / 14)); dirHull = spawned * avgHull; dirThreat = Math.min(cap, size * 2.2) * avgThreat; }
    const waveHull = groups.reduce((s, g) => s + g.reduce((q, e) => q + hull(e[0]) * e[1], 0), 0);
    const peakWave = groups.reduce((mx, g) => Math.max(mx, g.reduce((q, e) => q + threat(e[0]) * e[1], 0)), 0);
    const bossHull = O.boss ? hull(O.boss) : m.breaksReality ? 5200 : m.id === 'm10' ? 9000 : 0, bossThreat = O.boss ? threat(O.boss) + 14 : m.breaksReality ? 62 : bossHull ? 78 : 0; // bosses bring arena attacks and reinforcements
    const hpK = 1 + tier * hpTier, dmgK = 1 + tier * dmgTier;
    const totalHull = (waveHull + dirHull) * hpK + bossHull * (1 + tier * 0.05);
    // the player's guns improve as they buy: assume the median sustained output of what the mission's cumulative reward can afford
    const budget = MISSIONS.slice(0, tier).reduce((s, q) => s + q.reward * 1.35, 0) + 300;
    const afford = rows.filter((r) => r.price <= Math.max(700, budget * 0.45)), gun = Math.max(rows.find((r) => r.id === 'w_auto').sustained, med(afford.map((r) => r.sustained)));
    const dps = gun * 2 * 0.62; // two arms, ~62% of shots land
    const clear = totalHull / dps + groups.length * 6 + 15;
    const pressure = (Math.max(peakWave * 0.75, dirThreat) + bossThreat) * dmgK * DODGE;
    const taken = pressure * clear * 0.55; // not every second is at peak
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
console.log(bad ? bad + ' flags' : 'no flags');
if (check && bad) process.exit(1);
