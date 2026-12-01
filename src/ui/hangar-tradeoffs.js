// @ts-check
// Whole-frame impact, tradeoff, set/ability diff, tier-upgrade preview, and purse summary for the Kitchen / Frame Bay.
import { w } from '../core/theme.js';
import { PARTS, SLOT_KIND, extSlots } from '../mech/parts.js';
import { PILOTS, EXTS } from '../mech/mods.js';
import { TRAITS, setTiers, tierOf, SIG_DESC } from '../mech/species-data.js';
import { OPTIC, REACTOR, dashName } from '../mech/frame-data.js';
import { headSig } from '../mech/head-sigs.js';
import { limbSig } from '../mech/limb-sigs.js';
import { DEF_TEXT, RES_TEXT, RES_KEYS } from '../mech/defence-data.js';
import { isDefaultSlotPart } from './hangar-chips.js';

const WSTATE_LBL = {
  light: ['Light', 'Light'],
  balanced: ['Balanced', 'Balanced'],
  heavy: ['Heavy', 'Heavy'],
  overloaded: ['Over-full', 'Overloaded'],
  illegal: ['Too much', 'Over limit'],
};

/**
 * Compute before (`base`) and after (`cur`) whole-frame `sheetStats` for a part, pilot, extension, or tier upgrade (`grow`).
 * @param {any} save
 * @param {string} slot
 * @param {any} item
 * @param {(lo: any, pilot: string, exts: string[]) => any} sheetStatsFn
 * @param {number} ti
 * @param {boolean} [grow]
 */
export function previewBuildStats(save, slot, item, sheetStatsFn, ti, grow = false) {
  const base = sheetStatsFn(save.loadout, save.pilot, save.exts);
  const baseExts = save.exts.slice();
  if (!item) return { base, cur: base, nextExts: baseExts, droppedExts: /** @type {string[]} */ ([]), replacedName: '', mode: 'none' };

  if (grow && item.type === 'part' && item.p && item.p.forms) {
    const t = tierOf(item.id);
    if (t < 3) {
      let cur = base;
      const prevTiers = save.tiers || {};
      setTiers({ ...prevTiers, [item.id]: t + 1 });
      try {
        cur = sheetStatsFn(save.loadout, save.pilot, save.exts);
      } finally {
        setTiers(prevTiers);
      }
      return { base, cur, nextExts: baseExts, droppedExts: [], replacedName: item.p.forms[t] || item.name, mode: 'grow' };
    }
  }

  if (item.type === 'pilot' && PILOTS[item.id]) {
    if (save.pilot === item.id) return { base, cur: base, nextExts: baseExts, droppedExts: [], replacedName: '', mode: 'eq' };
    const cur = sheetStatsFn(save.loadout, item.id, save.exts);
    const old = PILOTS[save.pilot];
    return { base, cur, nextExts: baseExts, droppedExts: [], replacedName: old ? old.name[ti] : '', mode: 'swap' };
  }

  if (item.type === 'ext' && EXTS[item.id]) {
    if (save.exts.includes(item.id)) {
      const nextExts = save.exts.filter((/** @type {string} */ x) => x !== item.id);
      return { base, cur: sheetStatsFn(save.loadout, save.pilot, nextExts), nextExts, droppedExts: [], replacedName: '', mode: 'remove' };
    }
    const cap = extSlots(save.loadout);
    /** @type {string[]} */
    let droppedExts = [];
    let nextExts;
    if (save.exts.length < cap) {
      nextExts = [...save.exts, item.id];
    } else {
      droppedExts = cap > 0 ? [save.exts[cap - 1]] : [];
      nextExts = cap > 0 ? [...save.exts.slice(0, cap - 1), item.id] : [];
    }
    return { base, cur: sheetStatsFn(save.loadout, save.pilot, nextExts), nextExts, droppedExts, replacedName: '', mode: 'add' };
  }

  if (item.type === 'part' && SLOT_KIND[slot] && PARTS[item.id]) {
    if (save.loadout[slot] === item.id) return { base, cur: base, nextExts: baseExts, droppedExts: [], replacedName: '', mode: 'eq' };
    const nextLo = { ...save.loadout, [slot]: item.id };
    const maxEx = extSlots(nextLo);
    const nextExts = save.exts.slice(0, maxEx);
    const droppedExts = save.exts.slice(maxEx);
    const cur = sheetStatsFn(nextLo, save.pilot, nextExts);
    const oldId = save.loadout[slot], oldP = PARTS[oldId];
    const replacedName = oldP && !isDefaultSlotPart(slot, oldId) ? oldP.name[ti] : '';
    return { base, cur, nextExts, droppedExts, replacedName, mode: 'swap' };
  }

  return { base, cur: base, nextExts: baseExts, droppedExts: [], replacedName: '', mode: 'none' };
}

/**
 * Format accurate set progress (`n/4` toward 4-piece bonus, `n/6` toward 6-piece bonus) with plain-language status.
 * @param {string} traitKey @param {number} n @param {number} k @param {number} prevN @param {number} ti @param {(s: string) => string} vocFn
 */
export function formatSetLine(traitKey, n, k, prevN, ti, vocFn) {
  const T = TRAITS[traitKey];
  if (!T) return '';
  const target = n >= 4 ? 6 : 4;
  const need = Math.max(0, (k === 0 ? 4 : 6) - n);
  const delta = n > prevN ? ' ▲' : n < prevN ? ' ▼' : '';
  let tail;
  if (k >= 2) tail = vocFn(T.t[1]);
  else if (k === 1) tail = `${vocFn(T.t[0])} (${need} more for 6-piece)`;
  else tail = `${need} more for 4-piece: ${vocFn(T.t[0])}`;
  return `${T.n[ti]} ${n}/${target}${delta} — ${tail}`;
}

/**
 * Summarize whole-frame gains, tradeoffs, and passive/ability swaps between `base` and `cur`.
 * @param {any} save @param {string} slot @param {any} item @param {any} base @param {any} cur
 * @param {string[]} droppedExts @param {number} ti @param {(s: string) => string} vocFn
 */
export function summarizeTradeoffs(save, slot, item, base, cur, droppedExts, ti, vocFn) {
  const L = (cozy, war) => (ti ? war : cozy);
  /** @type {string[]} */
  const gains = [];
  /** @type {string[]} */
  const costs = [];
  /** @type {Array<{ dir: 'up' | 'dn', title: string, detail: string }>} */
  const abilityDiff = [];

  if (!item || base === cur) return { gains, costs, abilityDiff };

  const pushNum = (d, unit, name, low = false, minAbs = 0.5) => {
    if (!Number.isFinite(d) || Math.abs(d) < minAbs) return;
    const good = (d > 0) !== low;
    const abs = Math.abs(d);
    const txt = (d > 0 ? '+' : '−') + (abs >= 10 || Number.isInteger(abs) ? Math.round(abs) : abs.toFixed(1).replace(/\.0$/, '')) + unit + ' ' + name;
    (good ? gains : costs).push(txt);
  };

  pushNum(Math.round(cur.armor) - Math.round(base.armor), '', L('Health', 'Hull'), false, 1);
  pushNum(Math.round(cur.dpsL) - Math.round(base.dpsL), '', L('Left /s', 'L DPS'), false, 1);
  pushNum(Math.round(cur.dpsR) - Math.round(base.dpsR), '', L('Right /s', 'R DPS'), false, 1);
  pushNum(+(cur.speed - base.speed).toFixed(1), '', L('Hustle', 'Speed'), false, 0.15);
  pushNum(Math.round(cur.energy) - Math.round(base.energy), '', w('energy'), false, 1);
  pushNum(Math.round(cur.regen) - Math.round(base.regen), '/s', L('Refill', 'Regen'), false, 1);
  pushNum(Math.round(cur.cooling) - Math.round(base.cooling), '/s', L('Cool-down', 'Cooling'), false, 1);
  pushNum(Math.round(cur.heatCap) - Math.round(base.heatCap), '', L('Spice cap', 'Heat cap'), false, 1);
  pushNum(Math.round(cur.reach) - Math.round(base.reach), 'm', L('Reach', 'Range'), false, 1);
  pushNum(Math.round(cur.radar) - Math.round(base.radar), '', w('radar'), false, 1);

  const critD = Math.round((cur.crit - base.crit) * 100);
  if (critD !== 0) (critD > 0 ? gains : costs).push(`${critD > 0 ? '+' : '−'}${Math.abs(critD)}% ${L('Sharp', 'Crit')}`);
  if (Math.abs((cur.critMul || 2) - (base.critMul || 2)) > 0.05) {
    const up = (cur.critMul || 2) > (base.critMul || 2);
    (up ? gains : costs).push(`${L('Sharp hits', 'Crit dmg')} ×${cur.critMul || 2}`);
  }
  const sprPct = Math.round(((cur.spread - base.spread) / Math.max(0.1, base.spread)) * 100);
  if (Math.abs(sprPct) >= 3) (sprPct < 0 ? gains : costs).push(`${sprPct > 0 ? '+' : '−'}${Math.abs(sprPct)}% ${L('Scatter', 'Spread')}`);

  pushNum(+((cur.plate || 0) - (base.plate || 0)).toFixed(1), '', DEF_TEXT.plate.n[ti], false, 0.2);
  pushNum(Math.round((cur.ward || 0) - (base.ward || 0)), '', DEF_TEXT.shield.n[ti], false, 2);
  const grzD = Math.round(((cur.graze || 0) - (base.graze || 0)) * 100);
  if (Math.abs(grzD) >= 2) (grzD > 0 ? gains : costs).push(`${grzD > 0 ? '+' : '−'}${Math.abs(grzD)}% ${DEF_TEXT.evade.n[ti]}`);

  const r0 = (base.def && base.def.res) || {}, r1 = (cur.def && cur.def.res) || {};
  for (const k of RES_KEYS) {
    const d = Math.round(((r1[k] || 0) - (r0[k] || 0)) * 100);
    if (Math.abs(d) >= 5) {
      (d > 0 ? gains : costs).push(`${d > 0 ? '+' : '−'}${Math.abs(d)}% vs ${RES_TEXT[k].n[ti]}`);
    }
  }

  const scPct = Math.round(((cur.scrapMul || 1) - (base.scrapMul || 1)) * 100);
  if (Math.abs(scPct) >= 2) (scPct > 0 ? gains : costs).push(`${scPct > 0 ? '+' : '−'}${Math.abs(scPct)}% ${w('scrap')}`);

  // Sustained pair heat threshold
  const baseHot = base.heatUp > base.cooling + 0.2, curHot = cur.heatUp > cur.cooling + 0.2;
  if (baseHot && !curHot) gains.push(L('Both hands stay cool ✓', 'Sustains dual fire ✓'));
  else if (!baseHot && curHot) costs.push(L(`Both hands build spice (${Math.round(cur.heatUp)}/s > ${Math.round(cur.cooling)}/s)`, `Dual fire builds heat (${Math.round(cur.heatUp)}/s > ${Math.round(cur.cooling)}/s)`));

  // Weight / Portion & Mobility state
  if (cur.overweight) {
    costs.unshift(L(`Too heavy (${cur.weight}/${cur.loadMax} max) — cannot go out`, `OVER LIMIT (${cur.weight}/${cur.loadMax} max) — cannot deploy`));
  } else if (cur.wstate !== base.wstate) {
    const w0 = (WSTATE_LBL[base.wstate] || WSTATE_LBL.balanced)[ti], w1 = (WSTATE_LBL[cur.wstate] || WSTATE_LBL.balanced)[ti];
    const mob1 = Math.round((cur.mob || 1) * 100);
    const up = (cur.mob || 1) >= (base.mob || 1);
    (up ? gains : costs).push(`${w0} → ${w1} (${mob1}% ${L('agility', 'mobility')})`);
  } else {
    const wd = cur.weight - base.weight, ld = cur.load - base.load;
    if (ld !== 0) (ld > 0 ? gains : costs).push(`${ld > 0 ? '+' : '−'}${Math.abs(ld)} ${L('Carry room', 'Carry cap')} (${cur.weight}/${cur.load})`);
    else if (Math.abs(wd) >= 8) (wd < 0 ? gains : costs).push(`${wd > 0 ? '+' : '−'}${Math.abs(wd)} ${L('Portion', 'Load')} (${cur.weight}/${cur.load})`);
  }

  // Power / Appetite
  if (cur.overpower) {
    costs.unshift(L(`Too hungry (${cur.power}/${cur.powerOut}) — body cannot feed`, `POWER DEFICIT (${cur.power}/${cur.powerOut}) — cannot deploy`));
  } else {
    const pd = cur.power - base.power, od = cur.powerOut - base.powerOut;
    if (od !== 0) (od > 0 ? gains : costs).push(`${od > 0 ? '+' : '−'}${Math.abs(od)} ${L('Feeds', 'Output')} (${cur.power}/${cur.powerOut})`);
    else if (Math.abs(pd) >= 8) (pd < 0 ? gains : costs).push(`${pd > 0 ? '+' : '−'}${Math.abs(pd)} ${L('Appetite', 'Power')} (${cur.power}/${cur.powerOut})`);
  }

  // Core extension pocket / socket count
  if (item.type === 'part' && slot === 'core') {
    const sk0 = extSlots(save.loadout), sk1 = extSlots({ ...save.loadout, core: item.id });
    if (sk1 !== sk0) {
      const dropTxt = droppedExts.length ? ` — ${L('drops', 'unfits')} ${droppedExts.map((id) => EXTS[id]?.name[ti] || id).join(', ')}` : '';
      (sk1 > sk0 ? gains : costs).unshift(`${sk1 > sk0 ? '+' : '−'}${Math.abs(sk1 - sk0)} ${L('extra pocket', 'ext socket')} (${sk0} → ${sk1}${dropTxt})`);
    }
  } else if (item.type === 'ext' && droppedExts.length) {
    costs.unshift(`${L('Pockets full: replaces', 'Sockets full: replaces')} ${droppedExts.map((id) => EXTS[id]?.name[ti] || id).join(', ')}`);
  }

  // Trait sets (4pc & 6pc) and Matching Species Kit
  const bSets = new Map((base.sets || []).map((/** @type {any} */ x) => [x.t, x]));
  const cSets = new Map((cur.sets || []).map((/** @type {any} */ x) => [x.t, x]));
  for (const [t, c] of cSets.entries()) {
    if (!TRAITS[t]) continue;
    const b = bSets.get(t) || { n: 0, k: 0 };
    if (c.k > b.k) {
      const msg = `${TRAITS[t].n[ti]} ${c.k >= 2 ? '6/6' : '4/4'}: ${vocFn(TRAITS[t].t[c.k - 1])}`;
      gains.unshift(`${L('Unlocks', 'Activates')} ${TRAITS[t].n[ti]} ${c.k >= 2 ? '6pc' : '4pc'}`);
      abilityDiff.push({ dir: 'up', title: `${TRAITS[t].n[ti]} (${c.k >= 2 ? '6pc' : '4pc'})`, detail: vocFn(TRAITS[t].t[c.k - 1]) });
      void msg;
    }
  }
  for (const [t, b] of bSets.entries()) {
    if (!TRAITS[t]) continue;
    const c = cSets.get(t) || { n: 0, k: 0 };
    if (c.k < b.k) {
      costs.unshift(`${L('Loses', 'Drops')} ${TRAITS[t].n[ti]} ${b.k >= 2 ? '6pc' : '4pc'} ${L('set', 'bonus')}`);
      abilityDiff.push({ dir: 'dn', title: `${TRAITS[t].n[ti]} (${b.k >= 2 ? '6pc' : '4pc'})`, detail: vocFn(TRAITS[t].t[b.k - 1]) });
    }
  }
  if (!base.kit && cur.kit) {
    gains.unshift(L('Completes Matching Set (+5% Health, +10% Refill)', 'Completes Full Kit (+5% Hull, +10% Regen)'));
    abilityDiff.push({ dir: 'up', title: L('Matching set', 'Full kit'), detail: L('+5% health · +10% refill', '+5% hull · +10% regen') });
  } else if (base.kit && !cur.kit) {
    costs.unshift(L('Breaks Matching Set (−5% Health, −10% Refill)', 'Breaks Full Kit (−5% Hull, −10% Regen)'));
    abilityDiff.push({ dir: 'dn', title: L('Matching set', 'Full kit'), detail: L('+5% health · +10% refill', '+5% hull · +10% regen') });
  }

  // Ability / Optic / Reactor / Dash / Limb Sig swaps for #sheet
  if (base.optic !== cur.optic) {
    if (base.optic && OPTIC[base.optic]) abilityDiff.push({ dir: 'dn', title: OPTIC[base.optic].n[ti], detail: OPTIC[base.optic].d[ti] });
    if (cur.optic && OPTIC[cur.optic]) abilityDiff.push({ dir: 'up', title: OPTIC[cur.optic].n[ti], detail: OPTIC[cur.optic].d[ti] });
  }
  if (base.reactor !== cur.reactor) {
    if (base.reactor && REACTOR[base.reactor]) abilityDiff.push({ dir: 'dn', title: REACTOR[base.reactor].n[ti], detail: REACTOR[base.reactor].d[ti] });
    if (cur.reactor && REACTOR[cur.reactor]) abilityDiff.push({ dir: 'up', title: REACTOR[cur.reactor].n[ti], detail: REACTOR[cur.reactor].d[ti] });
  }
  if ((base.pairing && base.pairing.id) !== (cur.pairing && cur.pairing.id)) {
    if (base.pairing) abilityDiff.push({ dir: 'dn', title: base.pairing.n[ti], detail: base.pairing.d[ti] });
    if (cur.pairing) {
      gains.unshift(`${L('Chef’s Pairing', 'Fire-Team Doctrine')}: ${cur.pairing.n[ti]}`);
      abilityDiff.push({ dir: 'up', title: cur.pairing.n[ti], detail: cur.pairing.d[ti] });
    }
  }
  if (base.dash && cur.dash && base.dash.type !== cur.dash.type) {
    abilityDiff.push({ dir: 'dn', title: `Dash: ${dashName(base.dash.type, ti)}`, detail: `${base.dash.cd.toFixed(1)}s · ${Math.round(base.dash.cost)} ${w('energy')}` });
    abilityDiff.push({ dir: 'up', title: `Dash: ${dashName(cur.dash.type, ti)}`, detail: `${cur.dash.cd.toFixed(1)}s · ${Math.round(cur.dash.cost)} ${w('energy')}` });
  }
  if (base.parts && cur.parts) {
    if (base.parts.head?.id !== cur.parts.head?.id) {
      const h0 = headSig(base.parts.head?.id), h1 = headSig(cur.parts.head?.id);
      if (h0) abilityDiff.push({ dir: 'dn', title: h0.n[ti], detail: h0.d[ti] });
      if (h1) abilityDiff.push({ dir: 'up', title: h1.n[ti], detail: h1.d[ti] });
    }
    for (const lk of ['arms', 'legs']) {
      if (base.parts[lk]?.id !== cur.parts[lk]?.id) {
        const g0 = limbSig(base.parts[lk]?.id), g1 = limbSig(cur.parts[lk]?.id);
        if (g0) abilityDiff.push({ dir: 'dn', title: g0.n, detail: vocFn(g0.d[ti]) });
        if (g1) abilityDiff.push({ dir: 'up', title: g1.n, detail: vocFn(g1.d[ti]) });
      }
    }
    for (const sk of Object.keys(base.sigs || {})) {
      if (!(cur.sigs || {})[sk]) {
        const src = [base.parts.head, base.parts.core].find((x) => x && x.sigKey === sk);
        abilityDiff.push({ dir: 'dn', title: vocFn(src ? src.sig : sk), detail: vocFn(SIG_DESC[sk] || '') });
      }
    }
    for (const sk of Object.keys(cur.sigs || {})) {
      if (!(base.sigs || {})[sk]) {
        const src = [cur.parts.head, cur.parts.core].find((x) => x && x.sigKey === sk);
        abilityDiff.push({ dir: 'up', title: vocFn(src ? src.sig : sk), detail: vocFn(SIG_DESC[sk] || '') });
      }
    }
  }
  if (item.type === 'pilot' && PILOTS[item.id] && save.pilot !== item.id) {
    const p0 = PILOTS[save.pilot], p1 = PILOTS[item.id];
    gains.unshift(`${p1.special[ti]} (${p1.cd}s)`);
    if (p0) {
      costs.push(`${L('Replaces', 'Replaces')} ${p0.special[ti]} (${p0.cd}s)`);
      abilityDiff.push({ dir: 'dn', title: p0.special[ti], detail: `${p0.cd}s · ${p0.passive[ti]}` });
    }
    abilityDiff.push({ dir: 'up', title: p1.special[ti], detail: `${p1.cd}s · ${p1.passive[ti]}` });
  }

  return { gains, costs, abilityDiff };
}
