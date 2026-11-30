// @ts-check
// Stat chips, armour matchup tags, and paired/optional slot helpers for the Kitchen / Frame Bay build screen.
import { tx, w } from '../core/theme.js';
import { PARTS, weaponDps } from '../mech/parts.js';
import { EXTRA_DEFAULT } from '../mech/extras-data.js';
import { dashName } from '../mech/frame-data.js';
import { DEF_TEXT } from '../mech/defence-data.js';
import { weaponClass } from '../data/tough.js';
import { ARMOUR_WORDS } from './guide-data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** @type {Record<string, string>} */
export const PAIRED_SLOT = { wl: 'wr', wr: 'wl', ml: 'mr', mr: 'ml', bl: 'br', br: 'bl', sl: 'sr', sr: 'sl' };

/** True when a slot holds its "empty / stock" placeholder rather than a distinct fitted item.
 * @param {string} slot @param {string} id @returns {boolean} */
export function isDefaultSlotPart(slot, id) {
  if (!id) return true;
  if ((slot === 'bl' || slot === 'br') && id === 'b_none') return true;
  return EXTRA_DEFAULT[slot] === id;
}

/** Label for the opposite side of a paired slot, e.g. ['Right hand', 'R mount'].
 * @param {string} slot @param {number} ti @returns {string} */
export function otherSideLabel(slot, ti) {
  const right = /l$/.test(slot);
  if (slot === 'wl' || slot === 'wr') return ti ? (right ? 'R Weapon' : 'L Weapon') : (right ? 'Right Utensil' : 'Left Utensil');
  if (slot === 'ml' || slot === 'mr') return ti ? (right ? 'R Mod' : 'L Mod') : (right ? 'Right Seasoning' : 'Left Seasoning');
  if (slot === 'bl' || slot === 'br') return ti ? (right ? 'R Back' : 'L Back') : (right ? 'Right Pack' : 'Left Pack');
  return ti ? (right ? 'R Shoulder' : 'L Shoulder') : (right ? 'Right Garnish' : 'Left Garnish');
}

const pct = (m) => { const d = Math.round((m - 1) * 100); return (d > 0 ? '+' : '−') + Math.abs(d) + '%'; };
const signed = (v, u = '') => (v > 0 ? '+' : '−') + Math.abs(v) + u;

/** Modifier fields shared by shoulder mounts, tuning trims, and knacks/perks (`p.mod`). */
const MOD_ROWS = [
  ['armor', ['Health', 'Hull'], false, 'mul'],
  ['speed', ['Hustle', 'Speed'], false, 'mul'],
  ['radar', ['Table map', 'Radar'], false, 'mul'],
  ['rof', ['Serving speed', 'Rate'], false, 'mul'],
  ['cooling', ['Cool-down', 'Cooling'], false, 'mul'],
  ['rangeMul', ['Reach', 'Range'], false, 'mul'],
  ['melee', ['Close-up', 'Melee'], false, 'mul'],
  ['spread', ['Scatter', 'Spread'], true, 'mul'],
  ['critAdd', ['Sharp', 'Crit'], false, 'pctAdd'],
  ['energy', ['Pep', 'Energy'], false, 'mul'],
  ['energyAdd', ['Pep', 'Energy'], false, 'add'],
  ['heatCapAdd', ['Spice cap', 'Heat cap'], false, 'add'],
  ['scrapMul', ['Coins', 'Scrap'], false, 'mul'],
  ['pickup', ['Reach-in', 'Pickup'], false, 'mul'],
  ['dashCost', ['Dash pep', 'Dash cost'], true, 'mul'],
  ['backCdMul', ['Pack wait', 'Unit wait'], true, 'mul'],
  ['backMul', ['Pack oomph', 'Unit output'], false, 'mul'],
  ['backChargeAdd', ['Pack helpings', 'Pack charges'], false, 'add'],
  ['luck', ['Finds', 'Drops'], false, 'mulX'],
  ['aoeMul', ['Splash size', 'Blast area'], false, 'mul'],
  ['splashMul', ['Splash oomph', 'Splash dmg'], false, 'mul'],
  ['chargeMul', ['Wind-up', 'Charge speed'], false, 'mul'],
  ['beamMul', ['Pour reach', 'Beam & flame'], false, 'mul'],
];

/** Build comparison stat chips for a part against what is currently fitted in `slot`.
 * @param {any} p @param {string} slot @param {Record<string, string>} loadout @param {number} ti */
export function partChips(p, slot, loadout, ti) {
  const L = (cozy, war) => (ti ? war : cozy);
  const c = [];
  if (!p || !p.kind) return c;
  const q = /** @type {any} */ (loadout[slot] === p.id ? null : PARTS[loadout[slot]]), Q = q || {};
  const chip = (k, v, a, b, low = false, id = '') => c.push({ k, v, a, b: q ? b : undefined, low, id });
  const heatOf = (x) => (x.wk === 'laser' ? x.heat : x.wk === 'flame' ? Math.round(x.heat * x.rate) : x.heat);

  if (p.kind === 'weapon') {
    const dp = weaponDps(p);
    chip(L('Per second', 'DPS'), Math.round(dp), dp, q ? weaponDps(q) : undefined, false, 'main');
    chip(L('Reach', 'Range'), p.range, p.range, Q.range);
    chip(w('heat'), p.wk === 'laser' ? p.heat + '/s' : p.wk === 'flame' ? Math.round(p.heat * p.rate) + '/s' : p.heat, heatOf(p), q ? heatOf(Q) : undefined, true);
    const lobN = p.lob ? (p.lob.n > 1 ? p.lob.n : p.lob.carpet ? p.lob.carpet.n : 0) : p.salvoLock ? p.salvoLock.max : 0;
    const qLobN = Q.lob ? (Q.lob.n > 1 ? Q.lob.n : Q.lob.carpet ? Q.lob.carpet.n : 0) : Q.salvoLock ? Q.salvoLock.max : 0;
    chip(L('Per hit', 'Dmg'), p.dmg + (p.pellets ? '×' + p.pellets : p.burst ? '×' + p.burst : lobN > 1 ? '×' + lobN : p.wk === 'laser' ? '/s' : ''), p.dmg * (p.pellets || 1) * (p.burst || 1) * (lobN || 1), q ? Q.dmg * (Q.pellets || 1) * (Q.burst || 1) * (qLobN || 1) : undefined);
  }
  if (p.kind === 'wmod') {
    const wm = p.wm || {}, qw = (q && q.wm) || {};
    if (wm.dmg && wm.dmg !== 1) chip(L('Per hit', 'Dmg'), pct(wm.dmg), wm.dmg, qw.dmg ?? 1, false, 'main');
    if (wm.rate && wm.rate !== 1) chip(L('Serving speed', 'Rate'), pct(wm.rate), wm.rate, qw.rate ?? 1);
    if (wm.heat && wm.heat !== 1) chip(w('heat'), pct(wm.heat), wm.heat, qw.heat ?? 1, true);
    if (wm.range && wm.range !== 1) chip(L('Reach', 'Range'), pct(wm.range), wm.range, qw.range ?? 1);
    if (wm.speed && wm.speed !== 1) chip(L('Pace', 'Velocity'), pct(wm.speed), wm.speed, qw.speed ?? 1);
    if (wm.spread && wm.spread !== 1) chip(L('Scatter', 'Spread'), pct(wm.spread), wm.spread, qw.spread ?? 1, true);
    if (wm.aoe && wm.aoe !== 1) chip(L('Splash size', 'Blast area'), pct(wm.aoe), wm.aoe, qw.aoe ?? 1, false, 'main');
    if (wm.rider) {
      if (wm.rider.slow) chip(L('Touch', 'Effect'), `${L('Sticky', 'Slow')} ${wm.rider.slow}s`);
      if (wm.rider.pierce) chip(L('Touch', 'Effect'), L('Skewers', 'Pierces'));
    }
  }
  if (p.kind === 'legs') { chip(L('Carries', 'Carry'), p.load, p.load, Q.load); chip(w('speed'), p.speed, p.speed, Q.speed, false, 'main'); chip('Dash', dashName(p.dash.type, ti)); }
  if (p.kind === 'dash' && p.dash) {
    const d = p.dash, qd = q && q.dash;
    chip('Dash', dashName(d.type, ti));
    chip(L('Ready every', 'Cooldown'), d.cd + 's', d.cd, qd ? qd.cd : undefined, true, 'main');
    chip(L('Pep cost', 'Cost'), d.cost, d.cost, qd ? qd.cost : undefined, true);
    if (d.speed > 0 || (qd && qd.speed > 0)) chip(L('Burst', 'Speed'), d.speed, d.speed, qd ? qd.speed : undefined);
  }
  if (p.kind === 'core') { chip(L('Feeds', 'Output'), p.powerOut, p.powerOut, Q.powerOut, false, 'main'); chip(w('energy'), p.energy, p.energy, Q.energy); }
  if (p.armor || Q.armor) chip(L('Health', 'Hull'), p.armor || 0, p.armor || 0, Q.armor || 0);
  if (p.kind === 'head') { chip(w('radar'), p.radar, p.radar, Q.radar, false, 'main'); chip(L('Sharp', 'Crit'), Math.round(p.crit * 100) + '%', p.crit, Q.crit); if (p.spread !== 1 || (q && Q.spread !== 1)) chip(L('Scatter', 'Spread'), '×' + p.spread, p.spread, Q.spread, true); if (p.lock !== 1 || (q && Q.lock !== 1)) chip(L('Focus', 'Lock'), '×' + p.lock, p.lock, Q.lock); }
  if (p.kind === 'core') { chip(L('Refill', 'Regen'), p.regen, p.regen, Q.regen); chip(L('Cool-down', 'Cooling'), p.cooling, p.cooling, Q.cooling); chip(L('Spice cap', 'Heat cap'), p.heatCap, p.heatCap, Q.heatCap); }
  if (p.kind === 'arms') { chip(L('Serving speed', 'Rate'), '×' + p.rof, p.rof, Q.rof, false, 'main'); chip(L('Scatter', 'Spread'), '×' + p.spread, p.spread, Q.spread, true); chip(L('Close-up', 'Melee'), '×' + p.melee, p.melee, Q.melee); }
  if (p.kind === 'back' && p.bk !== 'none') {
    const bkVal = (x) => (!x || !x.dmg ? 0 : x.bk === 'ion' ? x.dmg * (x.dur || 1) : x.rate ? x.dmg * x.rate * (x.dur || 6) : x.dmg * (x.count || 1));
    if (p.dmg || Q.dmg) {
      const lbl = p.dmg ? p.dmg + (p.count > 1 ? '×' + p.count : p.bk === 'ion' ? '/s' : p.rate ? '×' + p.rate + '/s' : '') : '0';
      chip(L('Per hit', 'Dmg'), lbl, bkVal(p), q && Q.dmg ? bkVal(Q) : undefined, false, p.cd ? '' : 'main');
    }
    if (p.aoe || Q.aoe) chip(L('Splash size', 'Blast area'), (p.aoe || 0) + 'm', p.aoe || 0, q && Q.aoe ? Q.aoe : undefined);
    if (p.range || Q.range) chip(L('Reach', 'Range'), (p.range || 0) + 'm', p.range || 0, q && Q.range ? Q.range : undefined);
    if ((p.amount && p.amount >= 1) || (Q.amount && Q.amount >= 1)) chip(L('Glaze', 'Barrier'), p.amount >= 1 ? p.amount : 0, p.amount >= 1 ? p.amount : 0, q && Q.amount >= 1 ? Q.amount : undefined);
    if (p.heal || Q.heal) chip(L('Mends', 'Repair'), p.heal && p.heal <= 1 ? Math.round(p.heal * 100) + '%' : p.heal ? p.heal + '/s' : '0', p.heal || 0, q && Q.heal ? Q.heal : undefined);
    if (p.dur || Q.dur) chip(L('Lasts', 'Duration'), (p.dur || 0) + 's', p.dur || 0, q && Q.dur ? Q.dur : undefined);
    if (p.charges || Q.charges) chip(L('Helpings', 'Charges'), '×' + (p.charges || 1), p.charges || 1, q && Q.charges ? Q.charges : undefined);
    if (p.cd) chip(L('Ready every', 'Cooldown'), p.cd + 's', p.cd, Q.cd, true, 'main');
  }
  if (p.kind === 'tail' && p.tv) { if (p.tv.dmg) chip(L('Per hit', 'Dmg'), p.tv.dmg, p.tv.dmg, Q.tv && Q.tv.dmg, false, 'main'); if (p.tv.cd) chip(L('Ready every', 'Cooldown'), p.tv.cd + 's', p.tv.cd, Q.tv && Q.tv.cd, true); }
  if (p.kind === 'mantle' && p.mv && p.mv.cd) chip(L('Ready every', 'Cooldown'), p.mv.cd + 's', p.mv.cd, Q.mv && Q.mv.cd, true, 'main');
  if ((p.kind === 'shoulder' || p.kind === 'tune' || p.kind === 'perk') && p.mod) {
    const md = p.mod, qm = (q && q.mod) || {};
    for (const [k, pair, low, fmt] of MOD_ROWS) {
      const val = md[/** @type {string} */ (k)];
      if (val === undefined) continue;
      const lbl = pair[ti];
      if (fmt === 'mul' && val !== 1) chip(lbl, pct(val), val, qm[/** @type {string} */ (k)] ?? 1, /** @type {boolean} */ (low));
      else if (fmt === 'mulX' && val !== 1) chip(lbl, '×' + val, val, qm[/** @type {string} */ (k)] ?? 1, /** @type {boolean} */ (low));
      else if (fmt === 'pctAdd' && val !== 0) chip(lbl, signed(Math.round(val * 100), '%'), val, qm[/** @type {string} */ (k)] ?? 0, /** @type {boolean} */ (low));
      else if (fmt === 'add' && val !== 0) chip(lbl, signed(val), val, qm[/** @type {string} */ (k)] ?? 0, /** @type {boolean} */ (low));
    }
  }
  if (p.weight || Q.weight) chip(L('Portion', 'Load'), p.weight || 0, p.weight || 0, Q.weight || 0, true, 'weight');
  if (p.power || Q.power) chip(L('Appetite', 'Power'), p.power || 0, p.power || 0, Q.power || 0, true);
  if (p.def) chip(DEF_TEXT[p.def].n[ti], '+' + p.defPts);
  return c;
}

/** Render a single stat chip with optional sort marker and delta arrow.
 * @param {any} c @returns {string} */
export function renderChip(c) {
  let d = '';
  if (typeof c.a === 'number' && typeof c.b === 'number' && Math.abs(c.a - c.b) > 1e-6) {
    const up = (c.a > c.b) !== !!c.low;
    d = `<i class="${up ? 'up' : 'dn'}">${c.a > c.b ? '▲' : '▼'}</i>`;
  }
  return `<span class="bc ${c.srt ? 'srt' : ''}">${c.srt ? '<u>⇅</u>' : ''}${esc(c.k)} <b>${esc(c.v ?? '')}</b>${d}</span>`;
}

/** Plain-language armour matchup tags for weapons and offensive back units.
 * @param {any} p @param {number} ti @returns {Array<{ k: string, v: string, weak?: boolean }>} */
export function againstTags(p, ti) {
  if (!p || !(p.kind === 'weapon' || (p.kind === 'back' && p.dmg))) return [];
  const wc = weaponClass(p), W = ARMOUR_WORDS[p.wk === 'flame' ? 'flame' : wc[0]] || ARMOUR_WORDS[''], out = [];
  if (p.kind === 'back' && !wc[0]) return out;
  const L = (cozy, war) => (ti ? war : cozy);
  out.push({ k: L('Best on', 'Good vs'), v: tx(W.good) + (wc[0] === 'area' && wc[1] ? L(', crusts', ', plating') : '') + (W.weak ? L(' · wasted on ', ' · weak vs ') + tx(W.weak).toLowerCase() : '') });
  return out;
}
