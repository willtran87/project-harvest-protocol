// @ts-check
// The economy in one place: what things cost, what growing costs, what a mission pays, what is given rather than bought,
// and what there is to play for once the ten missions are done.
//
// This file imports nothing, so anything may import it (species-data.js takes growCost from here).
// Prices: the numbers written on parts, drivers and extras are BASE prices. applyPrices() (data/economy-apply.js, run once
// at start-up) rewrites each item's `price` to priceOf(id), so every reader of `.price` sees the shop price, and keeps the
// original under `basePrice`. Tune the shop here, not in the part lists.

export const ECONOMY = {
  // --- shop prices: multiplier on the base price by kind, then rounded. id: per-item overrides (a final price, or { k } for a multiplier)
  price: {
    kind: { head: 0.6, core: 0.6, arms: 0.6, legs: 0.6, weapon: 0.6, back: 0.6, shoulder: 0.7, wmod: 0.7, dash: 0.7, tune: 0.7, perk: 0.7, pattern: 0.5, hat: 0.5, flair: 0.5, tail: 0.7, mantle: 0.7 },
    pilot: 0.55, ext: 0.6, other: 0.6, round: 50, min: 100,
    id: {},
  },
  // --- growing a part: share of its shop price per tier (was 0.4 / 0.8 / 1.2 of the old price, 2.4x in all; now 0.75x in all)
  grow: [0.15, 0.25, 0.35], growMin: 150,
  // --- mission pay
  repeat: 0.75,                       // share of the listed pay for replaying a cleared mission (was 0.6)
  hull: 0.1, flawless: 0.2,           // staying healthy pays once, not twice: 60%+ hull OR 92%+ hull, whichever is higher
  diffPay: [0.8, 1, 1.4],             // Gentle / Standard / Spicy: every coin source in a mission is scaled by this
  side: 4, sideTier: 0.08,            // side objectives: multiplier on their listed reward (80-120), and growth per mission
  mini: { base: 380, tier: 45 },      // a mini-boss's bounty, paid in full (not thinned like ordinary drops)
  // field coins (drops from defeats, crates, set-pieces): a per-mission budget as a share of the mission's first-clear pay.
  // Past it, further drops are worth `over`; a win that picked up less than `floor` is topped up to it. This evens out the
  // missions with vehicle set-pieces (which poured out coins) and the ones with almost nothing lying about.
  field: { budget: 0.5, over: 0.3, floor: 0.22, purse: 1.5 }, // purse: the budget's share again since hostiles got sturdier (data/tough.js lift: missions run longer, kills pay more; ?lift=off sets 1)
  dupe: 0.5,                          // a reward you already own pays this share of its shop price instead
  // --- second service: the ten missions again, harder and better paid, once mission 10 is cleared
  second: { pay: 1.6, count: 1.15, dmg: 1.15, hp: 1.2, mod: 1.6, name: ['Second service', 'SECOND TOUR'] },
  // --- challenge cards: each pays this share of the mission's first-clear pay, once
  cardPay: 0.5,
};
if (typeof window !== 'undefined' && window.location && /[?&]lift=off/.test(window.location.search)) ECONOMY.field.purse = 1; // the measurement switch of data/tough.js's second pass

const PRICE = Object.create(null), BASE = Object.create(null), KIND = Object.create(null);
let CATALOG = [];
const roundTo = (v, r) => Math.max(r, Math.round(v / r) * r);

function shopPrice(id, base, kind) {
  const P = ECONOMY.price; if (!(base > 0)) return 0;
  const o = P.id[id]; if (typeof o === 'number') return o;
  const k = (o && o.k) || (kind === 'pilot' ? P.pilot : kind === 'ext' ? P.ext : P.kind[kind] ?? P.other);
  return Math.max(P.min, roundTo(base * k, P.round));
}

// Called once with the three lists. Safe to call again (it always works from basePrice).
export function applyPrices(parts = [], pilots = [], exts = []) {
  CATALOG = [];
  const put = (it, kind) => { if (!it || !it.id) return; if (it.basePrice === undefined) it.basePrice = it.price || 0; BASE[it.id] = it.basePrice; KIND[it.id] = kind; PRICE[it.id] = it.price = shopPrice(it.id, it.basePrice, kind); CATALOG.push(it.id); };
  for (const p of parts) put(p, p.kind);
  for (const p of pilots) put(p, 'pilot');
  for (const p of exts) put(p, 'ext');
  resolveRewards(parts, pilots, exts);
  return CATALOG.length;
}
export const priceOf = (id) => PRICE[id] ?? 0;
export const basePriceOf = (id) => BASE[id] ?? 0;
export const kindOf = (id) => KIND[id] || null;
export const catalogIds = () => CATALOG;
export const catalogCost = () => CATALOG.reduce((a, id) => a + (PRICE[id] || 0), 0);

// Growing: `p` is the part (its price is already the shop price), `tier` the tier it has now (0..2).
export function growCost(p, tier) {
  const price = (p && (PRICE[p.id] ?? p.price)) || 1300, k = ECONOMY.grow[Math.max(0, Math.min(2, tier | 0))];
  return Math.max(ECONOMY.growMin, roundTo(price * k, 50));
}
export const growTotal = (p) => growCost(p, 0) + growCost(p, 1) + growCost(p, 2);

// ---------------------------------------------------------------------------------------------------------------------
// Pay inside a mission
// ---------------------------------------------------------------------------------------------------------------------
const second = (save) => !!(save && save.second && save.second.on);
// difficulty for this run: the setting's row, then second service on top. `table` is DIFFICULTY from core/save.js.
export function diffFor(table, save) {
  const i = save && save.settings && [0, 1, 2].includes(save.settings.diff) ? save.settings.diff : 1, d = table[i] || table[1], S = ECONOMY.second, on = second(save);
  return { ...d, index: i, second: on, count: d.count * (on ? S.count : 1), dmg: d.dmg * (on ? S.dmg : 1), hp: d.hp * (on ? S.hp : 1), pay: ECONOMY.diffPay[i] * (on ? S.pay : 1), mod: on ? S.mod : 1 };
}
export const payK = (g) => (g && g.diff && g.diff.pay) || 1;
export const firstPay = (mission, payout = 1.35) => Math.round((mission.reward || 0) * payout);

// Coins a drop is worth. fieldK is ECON.field (the thinning of ordinary drops); raw skips the thinning (bounties).
export function fieldCoins(g, v, fieldK = 0.62, raw = false) {
  const F = ECONOMY.field, st = g.stats || (g.stats = {});
  let amt = v * (raw ? 1 : fieldK) * payK(g);
  if (!raw && g.mission && g.mission.reward) {
    const budget = firstPay(g.mission) * F.budget * payK(g) * (F.purse || 1), had = st._dropped || 0;
    if (had >= budget) amt *= F.over; else if (had + amt > budget) amt = (budget - had) + (had + amt - budget) * F.over;
    st._dropped = had + amt;
  }
  return amt;
}
export const fieldFloor = (mission, pay = 1) => Math.round(firstPay(mission) * ECONOMY.field.floor * pay);
export const sideReward = (listed, g) => Math.round(listed * ECONOMY.side * (1 + (g.tier || 0) * ECONOMY.sideTier) * payK(g) / 10) * 10;
export const miniBounty = (g) => Math.round((ECONOMY.mini.base + (g.tier || 0) * ECONOMY.mini.tier) * payK(g) / 10) * 10;

// ---------------------------------------------------------------------------------------------------------------------
// Rewards: things given for play. Each mission has five slots. A slot names a kind and how far up that kind's price list
// to reach (0 = cheapest, 1 = dearest); the item is picked once, at start-up, so no two slots give the same thing.
// Everything here stays on sale as well: buy it early and the slot pays coins instead (ECONOMY.dupe).
// To pin a slot to a particular item, write its id in place of the [kind, reach] pair.
// ---------------------------------------------------------------------------------------------------------------------
export const REWARD_SLOTS = ['clear', 'side', 'mini', 'par', 'spicy'];
export const SLOT_NAME = {
  clear: ['First time served', 'FIRST CLEAR'], side: ['Extra credit', 'SECONDARY'], mini: ['The one guarding it', 'GUARD DOWN'],
  par: ['Served hot', 'UNDER PAR'], spicy: ['Served spicy', 'VETERAN CLEAR'],
};
export const REWARD_PLAN = {
  m1: { clear: ['weapon', 0.12], side: ['wmod', 0.2], mini: ['shoulder', 0.3], par: ['flair', 0.2], spicy: ['head', 0.55] },
  m2: { clear: ['back', 0.15], side: ['hat', 0.25], mini: ['arms', 0.3], par: ['tail', 0.18], spicy: ['weapon', 0.6] },
  m3: { clear: ['head', 0.25], side: ['ext', 0.2], mini: ['weapon', 0.3], par: ['mantle', 0.22], spicy: ['legs', 0.6] },
  m4: { clear: ['arms', 0.45], side: ['perk', 0.3], mini: ['back', 0.35], par: ['wmod', 0.52], spicy: ['core', 0.6] },
  m5: { clear: ['pilot', 0.25], side: ['dash', 0.5], mini: ['legs', 0.35], par: ['mantle', 0.48], spicy: ['back', 0.7] },
  m6: { clear: ['legs', 0.5], side: ['wmod', 0.72], mini: ['weapon', 0.5], par: ['tail', 0.52], spicy: ['pilot', 0.6] },
  m7: { clear: ['weapon', 0.65], side: ['flair', 0.65], mini: ['head', 0.5], par: ['tail', 0.82], spicy: ['arms', 0.85] },
  m8: { clear: ['core', 0.5], side: ['perk', 0.7], mini: ['back', 0.6], par: ['mantle', 0.78], spicy: ['weapon', 0.85] },
  m9: { clear: ['back', 0.8], side: ['wmod', 0.9], mini: ['core', 0.7], par: ['hat', 0.75], spicy: ['head', 0.9] },
  m10: { clear: ['pilot', 0.8], side: ['perk', 0.95], mini: ['weapon', 0.75], par: ['ext', 0.95], spicy: ['core', 0.95] },
};
const REWARD = Object.create(null); // missionId -> { slot: itemId }
function resolveRewards(parts, pilots, exts) {
  for (const k in REWARD) delete REWARD[k];
  const pools = Object.create(null), used = new Set();
  const add = (kind, it) => { if ((it.basePrice ?? it.price) > 0) (pools[kind] || (pools[kind] = [])).push(it); };
  for (const p of parts) add(p.kind, p); for (const p of pilots) add('pilot', p); for (const p of exts) add('ext', p);
  for (const k in pools) pools[k].sort((a, b) => (a.basePrice - b.basePrice) || (a.id < b.id ? -1 : 1));
  for (const mid in REWARD_PLAN) {
    const out = (REWARD[mid] = {});
    for (const slot of REWARD_SLOTS) {
      const want = REWARD_PLAN[mid][slot]; if (!want) continue;
      if (typeof want === 'string') { if (PRICE[want] !== undefined) { out[slot] = want; used.add(want); } continue; }
      const pool = pools[want[0]]; if (!pool || !pool.length) continue;
      let i = Math.min(pool.length - 1, Math.max(0, Math.round(want[1] * (pool.length - 1))));
      for (let n = 0; n < pool.length && used.has(pool[i].id); n++) i = (i + 1) % pool.length; // the next one up that is not already a reward
      if (used.has(pool[i].id)) continue;
      out[slot] = pool[i].id; used.add(pool[i].id);
    }
  }
}
export const rewardTable = () => REWARD;
export const rewardIds = () => { const s = []; for (const m in REWARD) for (const k in REWARD[m]) s.push(REWARD[m][k]); return s; };

// Which slots a finished run earned. `r` is the battle result ({ win, time, stats }), `m` the mission, `diff` the setting index.
export function earnedSlots(m, r, diff) {
  if (!r || !r.win) return {};
  const st = r.stats || {};
  return { clear: true, side: !!st.sideBonus, mini: !!st.miniDown, par: !!(m.par && r.time <= m.par), spicy: diff >= 2 };
}
// What a mission gives, for the mission list and the result screen:
//   [{ slot, id, kind, price, claimed, now }]   claimed: already given on an earlier run; now: earned by `result` (pass null to just list)
export function rewardsFor(missionId, result, save, mission) {
  const R = REWARD[missionId] || {}, had = (save && save.claims && save.claims[missionId]) || [], diff = save && save.settings ? save.settings.diff ?? 1 : 1;
  const earned = result && mission ? earnedSlots(mission, result, diff) : {};
  return REWARD_SLOTS.filter((s) => R[s]).map((s) => ({ slot: s, id: R[s], kind: KIND[R[s]], price: PRICE[R[s]] || 0, claimed: had.includes(s), now: !!earned[s] && !had.includes(s) }));
}
// Gives what the run earned. Returns [{ slot, id, dupe, coins }]; coins are already added to save.scrap for dupes.
export function grantRewards(save, mission, result) {
  if (!save || !mission || !result || !result.win) return [];
  const claims = save.claims && typeof save.claims === 'object' ? save.claims : (save.claims = {}), had = Array.isArray(claims[mission.id]) ? claims[mission.id] : (claims[mission.id] = []);
  const out = [];
  for (const it of rewardsFor(mission.id, result, save, mission)) {
    if (!it.now) continue;
    had.push(it.slot);
    if (save.owned.includes(it.id)) { const coins = Math.round(it.price * ECONOMY.dupe); save.scrap += coins; out.push({ slot: it.slot, id: it.id, dupe: true, coins }); }
    else { save.owned.push(it.id); out.push({ slot: it.slot, id: it.id, dupe: false, coins: 0 }); }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Challenge cards: three per mission, each paid once. test(r, m, ctx) -> true when the run did it.
// ctx: { diff (0..2), second (bool) }
// ---------------------------------------------------------------------------------------------------------------------
export const CARDS = {
  par: { name: ['Out in good time', 'UNDER PAR'], tip: ['Finish under the par time.', 'Clear under par time.'], test: (r, m) => !!(m.par && r.time <= m.par) },
  tidy: { name: ['Left it tidy', 'CLEAN HANDS'], tip: ['Finish with hardly anything broken.', 'Finish with minimal collateral.'], test: (r) => (r.stats.mess || 0) <= 6 },
  nosupply: { name: ['No hampers', 'NO RESUPPLY'], tip: ['Finish without calling for a hamper.', 'Clear without calling resupply.'], test: (r) => !(r.stats.supply > 0) },
  steady: { name: ['Never flustered', 'STEADY HULL'], tip: ['Never drop below half health.', 'Never drop below 50% hull.'], test: (r) => (r.stats.low ?? 1) >= 0.5 },
  spicy: { name: ['Extra spicy', 'VETERAN'], tip: ['Finish on Spicy.', 'Clear on Veteran.'], test: (r, m, c) => c.diff >= 2 },
  extra: { name: ['The full order', 'FULL SWEEP'], tip: ['Do the extra credit and see off its guard in one go.', 'Complete the secondary and down its guard in one run.'], test: (r) => !!(r.stats.sideBonus && r.stats.miniDown) },
  second: { name: ['Second helping', 'SECOND TOUR'], tip: ['Finish it in second service.', 'Clear it on the second tour.'], test: (r, m, c) => !!c.second },
};
export const CARD_PLAN = {
  m1: ['par', 'tidy', 'spicy'], m2: ['par', 'nosupply', 'extra'], m3: ['par', 'steady', 'spicy'], m4: ['par', 'nosupply', 'extra'], m5: ['par', 'steady', 'spicy'],
  m6: ['par', 'tidy', 'extra'], m7: ['par', 'nosupply', 'spicy'], m8: ['par', 'steady', 'extra'], m9: ['par', 'nosupply', 'second'], m10: ['par', 'steady', 'second'],
};
export const cardsFor = (missionId, save) => (CARD_PLAN[missionId] || []).map((id) => ({ id, ...CARDS[id], done: !!(save && save.cards && Array.isArray(save.cards[missionId]) && save.cards[missionId].includes(id)) }));
// Marks the cards this run completed and pays them. Returns [{ id, coins }].
export function scoreCards(save, mission, result, payout = 1.35) {
  if (!save || !mission || !result || !result.win) return [];
  const cards = save.cards && typeof save.cards === 'object' ? save.cards : (save.cards = {}), had = Array.isArray(cards[mission.id]) ? cards[mission.id] : (cards[mission.id] = []);
  const ctx = { diff: save.settings ? save.settings.diff ?? 1 : 1, second: second(save) }, out = [];
  for (const id of CARD_PLAN[mission.id] || []) {
    if (had.includes(id)) continue; let ok = false; try { ok = !!CARDS[id].test(result, mission, ctx); } catch (e) { ok = false; }
    if (!ok) continue; const coins = Math.round(firstPay(mission, payout) * ECONOMY.cardPay); had.push(id); save.scrap += coins; out.push({ id, coins });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Second service and long goals
// ---------------------------------------------------------------------------------------------------------------------
export const secondOpen = (save) => !!(save && save.missions && save.missions.m10 && save.missions.m10.cleared);
export const secondOn = second;
export function setSecond(save, on) { if (!save.second || typeof save.second !== 'object') save.second = { on: false, cleared: {} }; save.second.on = !!on && secondOpen(save); return save.second.on; }
// first-time flag for pay: in second service each mission counts as new once
export function firstClear(save, missionId) { return second(save) ? !(save.second.cleared && save.second.cleared[missionId]) : !(save.missions && save.missions[missionId] && save.missions[missionId].cleared); }
export function noteClear(save, missionId) { if (second(save)) { if (!save.second.cleared || typeof save.second.cleared !== 'object') save.second.cleared = {}; save.second.cleared[missionId] = true; } }

// The long goals, for the mission list's progress strip: [{ id, name, have, of }]
export function goalsOf(save, missionCount = 10) {
  const owned = new Set((save && save.owned) || []), cat = CATALOG.filter((id) => PRICE[id] > 0);
  const styleCat = cat.filter((id) => KIND[id] === 'hat' || KIND[id] === 'flair' || KIND[id] === 'pattern');
  let cards = 0, cardsOf = 0, claims = 0, claimsOf = 0, sec = 0;
  for (const m in CARD_PLAN) { cardsOf += CARD_PLAN[m].length; cards += ((save.cards && save.cards[m]) || []).filter((c) => CARD_PLAN[m].includes(c)).length; }
  for (const m in REWARD) { claimsOf += Object.keys(REWARD[m]).length; claims += ((save.claims && save.claims[m]) || []).filter((s) => REWARD[m][s]).length; }
  if (save.second && save.second.cleared) for (const m in save.second.cleared) if (save.second.cleared[m]) sec++;
  return [
    { id: 'collection', name: ['Pantry', 'ARSENAL'], tip: ['Things in your pantry, of everything there is', 'Catalogue owned'], have: cat.filter((id) => owned.has(id)).length, of: cat.length },
    { id: 'wardrobe', name: ['Wardrobe', 'REGALIA'], tip: ['Hats, banners and coats collected', 'Headgear, pennants and patterns unlocked'], have: styleCat.filter((id) => owned.has(id)).length, of: styleCat.length },
    { id: 'rewards', name: ['Presents', 'AWARDS'], tip: ['Presents earned by play, five to a course', 'Awards earned in the field, five per operation'], have: claims, of: claimsOf },
    { id: 'cards', name: ['Cards', 'CARDS'], tip: ['Challenge cards done, three to a course', 'Challenge cards completed, three per operation'], have: cards, of: cardsOf },
    { id: 'second', name: ['Seconds', '2ND TOUR'], tip: ['Courses served again in second service', 'Operations cleared on the second tour'], have: sec, of: missionCount, locked: !secondOpen(save) },
    { id: 'recovered', name: ['Seen home', 'RECOVERED'], tip: ['Sleepers seen safely home, all told', 'Pilots recovered alive, all told'], have: Math.min(60, (save && save.recovered) || 0), of: 60 },
  ];
}
