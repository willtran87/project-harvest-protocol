// @ts-check
// Table Presence & Wardrobe World Hooks (`hat` & `flair` slots).
// Keeps Hats and Banners at 0 weight / 0 power so self-expression never taxes builds, while giving them:
//   - Gentle curio charm (+5% coin magnet reach per worn style piece)
//   - Live world reactivity (fishing-rod secret twitch, kettle vent puffs, signboard kill tallies, sparkler victory bursts)
//   - Market bystander compliments and milestone Trophy Hat unlocks.
import { PARTS } from '../mech/parts.js';
import { Theme } from '../core/theme.js';
import { TROPHY_STYLE } from '../mech/flair-data.js';

const HAT_CHEERS = ['Love the hat!', 'Sharp lid!', 'Very fetching!', 'Proper chef!', 'Suits you!'];
const FLAIR_CHEERS = ['Ooh, fancy banner!', 'Look at it go!', 'Lovely colours!', 'What a parade!'];

/** Apply subtle non-combat-distorting Table Presence curio perk at player init. */
export function applyFlairPresence(p) {
  const lo = p.loadout || {};
  const hasHat = !!(lo.hat && lo.hat !== 'h_none' && PARTS[lo.hat]);
  const hasFlair = !!(lo.flair && lo.flair !== 'f_none' && PARTS[lo.flair]);
  p._hasHat = hasHat;
  p._hasFlair = hasFlair;
  if (hasHat) p.stats.pickup = (p.stats.pickup || 1) * 1.05;
  if (hasFlair) p.stats.pickup = (p.stats.pickup || 1) * 1.05;
  if (p.mech) {
    p.mech.flairState = { kills: 0, nearSecret: false, cheerCd: 9 };
  }
}

/** Per-frame world & FX reactivity for equipped Hats and Banners. */
export function flairWorldTick(p, dt, g) {
  if (!p || !p.alive || !p.mech) return;
  const st = p.mech.flairState || (p.mech.flairState = { kills: 0, nearSecret: false, cheerCd: 9 });
  const lo = p.loadout || {};
  st.kills = (g.stats && g.stats.kills) || 0;

  // Fishing Rod (`f_antenna`): bobber twitches when within 16 m of an active side objective!
  if (lo.flair === 'f_antenna') {
    st.scanT = (st.scanT || 0) - dt;
    if (st.scanT <= 0) {
      st.scanT = 0.25;
      const so = g.sideObj;
      st.nearSecret = !!(so && !so.done && !so.failed && Number.isFinite(so.x) && Math.hypot(so.x - p.x, so.z - p.z) < 16);
    }
  } else {
    st.nearSecret = false;
  }

  // Mini Teapot (`f_kettle_charm`): puffs cosy steam / vapour wisp while venting!
  if (lo.flair === 'f_kettle_charm' && ((p.ventT || 0) > 0 || p.venting)) {
    st.puffT = (st.puffT || 0) - dt;
    if (st.puffT <= 0 && g.fx && g.fx.smoke) {
      st.puffT = 0.14;
      g.fx.smoke(p.x, (p.y || 0) + 2.3, p.z, 1, 0.24, Theme.idx ? 0x9fe8ff : 0xfff8ee);
    }
  }

  // Cake Sparkler (`f_sparkler`): celebratory burst on boss/mini-boss defeat or victory!
  if (lo.flair === 'f_sparkler') {
    const bigNow = ((g.stats && g.stats.elites) || 0) + (g.state === 'won' ? 1 : 0);
    if (st.bigSeen === undefined) st.bigSeen = bigNow;
    else if (bigNow > st.bigSeen) {
      st.bigSeen = bigNow;
      if (g.fx && g.fx.sparks) g.fx.sparks(p.x, (p.y || 0) + 2.6, p.z, 10, Theme.idx ? 0xff6a4a : 0xffe066, 7);
    }
  }

  // Market Table Presence: nearby cozy folk occasionally compliment your Hat or Banner!
  if (!Theme.idx && (p._hasHat || p._hasFlair) && g.cozy && g.cozy.items) {
    st.cheerCd = (st.cheerCd ?? 9) - dt;
    if (st.cheerCd <= 0) {
      st.cheerCd = 16 + Math.random() * 10;
      const items = g.cozy.items;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.s && it.s.kind === 'folk' && it.m && it.m.visible && !it.m.userData.away) {
          const d = Math.hypot(it.s.x - p.x, it.s.z - p.z);
          if (d < 14) {
            const pool = p._hasHat && p._hasFlair ? (Math.random() < 0.5 ? HAT_CHEERS : FLAIR_CHEERS) : p._hasHat ? HAT_CHEERS : FLAIR_CHEERS;
            g.floatText(it.s.x, 2.7, it.s.z, pool[(Math.random() * pool.length) | 0], 'cozy');
            break;
          }
        }
      }
    }
  }
}

/** Check & award Trophy Hats on mission completion. Returns array of `{ id, note }` newly unlocked. */
export function grantTrophyStyle(save, mission, result, cardCount = 0) {
  if (!save || !result || !result.win) return [];
  const owned = Array.isArray(save.owned) ? save.owned : (save.owned = []);
  /** @type {Array<{ id: string, note: [string, string] }>} */
  const unlocked = [];
  const give = (key) => {
    const t = TROPHY_STYLE[key];
    if (!t || !PARTS[t.id] || owned.includes(t.id)) return;
    owned.push(t.id);
    unlocked.push({ id: t.id, note: /** @type {[string, string]} */ (t.note) });
  };
  if (mission && mission.id === 'm5') give('m5');
  if (result.stats && (result.stats.low ?? 0) >= 0.92) give('flawless');
  if (mission && mission.par && result.time <= mission.par) give('par');
  if (cardCount >= 10) give('cards');
  if (save.second && save.second.on) give('second');
  return unlocked;
}
