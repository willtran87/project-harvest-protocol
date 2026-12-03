// @ts-check
// Table Presence & Wardrobe World Hooks (`hat` & `flair` slots, plus Signature Outfit Duos).
// Keeps Hats and Banners at 0 weight / 0 power so self-expression never taxes builds, while giving them:
//   - Gentle curio charm (+5% coin magnet reach per worn style piece)
//   - Live world & combat reactivity (compass weathercock, UFO elite scan, bath-duck puddle bob, lucky-cat coin rush,
//     gong ring on lid-breaks, magnum fizz, ramen dash splash, scoop vent mist, Outfit Duo victory flourish)
//   - Market bystander compliments and milestone Trophy Hat & Banner unlocks.
import { PARTS } from '../mech/parts.js';
import { Theme } from '../core/theme.js';
import { TROPHY_STYLE, outfitDuo } from '../mech/flair-data.js';

const HAT_CHEERS = ['Love the hat!', 'Sharp lid!', 'Very fetching!', 'Proper chef!', 'Suits you!'];
const FLAIR_CHEERS = ['Ooh, fancy banner!', 'Look at it go!', 'Lovely colours!', 'What a parade!'];
const TALL_HATS = new Set(['h_scoop_tower', 'h_dimmadome', 'h_jelly_crown', 'h_dish_stack', 'h_wizard_cone', 'h_candelabra']);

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
    p.mech.flairState = { kills: 0, nearSecret: false, cheerCd: 9, popT: 0, coinRush: 0 };
  }
}

/** Per-frame world & FX reactivity for equipped Hats, Banners, and Signature Outfit Duos. */
export function flairWorldTick(p, dt, g) {
  if (!p || !p.alive || !p.mech) return;
  const st = p.mech.flairState || (p.mech.flairState = { kills: 0, nearSecret: false, cheerCd: 9, popT: 0, coinRush: 0 });
  const lo = p.loadout || {};
  const war = !!Theme.idx;
  st.kills = (g.stats && g.stats.kills) || 0;
  if (st.popT > 0) st.popT = Math.max(0, st.popT - dt);
  if (st.coinRush > 0) st.coinRush = Math.max(0, st.coinRush - dt);

  // Track big moments (elite/boss clears, guard breaks, mission victory) to trigger kinetic pops!
  const bigCount = ((g.stats && g.stats.elites) || 0) + ((g.stats && g.stats.breaks) || 0) + (g.state === 'won' ? 1 : 0);
  if (st.bigCount === undefined) st.bigCount = bigCount;
  else if (bigCount > st.bigCount) {
    st.bigCount = bigCount;
    st.popT = 1.25;
    if (lo.flair === 'f_sparkler' || lo.flair === 'f_cider_magnum') {
      if (g.fx && g.fx.sparks) g.fx.sparks(p.x, (p.y || 0) + 2.6, p.z, 11, war ? 0xff6a4a : 0xffe066, 7.5);
    }
    if (lo.flair === 'f_torii_gong' && g.fx && g.fx.ring) {
      g.fx.ring(p.x, p.z, 0.25, 3.1, 0.3, war ? 0xff9a3c : 0xffd84a, 1.8, (p.y || 0) + 1.85);
    }
  }

  // Victory celebration for Carnival Bouquet & Signature Outfit Duos (once per mission win)
  if (g.state === 'won' && !st.wonFired) {
    st.wonFired = true;
    st.popT = 1.6;
    if (lo.flair === 'f_balloon_bunch' && g.fx) {
      if (!war && g.fx._confetti) g.fx._confetti(p.x, (p.y || 0) + 2.7, p.z, 22, 8);
      else if (g.fx.sparks) g.fx.sparks(p.x, (p.y || 0) + 2.7, p.z, 12, 0x7fe8ff, 7);
    }
    const duo = (p.stats && p.stats.outfitDuo) || outfitDuo(lo.hat, lo.flair);
    if (duo && g.fx) {
      if (!war && g.fx._confetti) g.fx._confetti(p.x, (p.y || 0) + 2.5, p.z, 24, 8.5);
      else if (g.fx.sparks) g.fx.sparks(p.x, (p.y || 0) + 2.5, p.z, 14, 0xffd84a, 8);
      if (g.fx.ring) g.fx.ring(p.x, p.z, 0.4, 3.8, 0.4, 0xffd84a, 2.0, (p.y || 0) + 0.3);
      if (g.floatText) g.floatText(p.x, (p.y || 0) + 3.6, p.z, duo.n[war ? 1 : 0], war ? 'grim' : 'cozy');
    }
  }

  // Fishing Rod (`f_antenna`) & Botanist Pith (`h_safari_pith`): twitches / speeds up near an active side objective!
  if (lo.flair === 'f_antenna' || lo.hat === 'h_safari_pith') {
    st.scanT = (st.scanT || 0) - dt;
    if (st.scanT <= 0) {
      st.scanT = 0.25;
      const so = g.sideObj;
      st.nearSecret = !!(so && !so.done && !so.failed && Number.isFinite(so.x) && Math.hypot(so.x - p.x, so.z - p.z) < 18);
    }
  } else {
    st.nearSecret = false;
  }

  // Copper Weathercock (`f_rooster_vane`): rotates in world space toward active objective / boss / priority target!
  if (lo.flair === 'f_rooster_vane') {
    st.compT = (st.compT || 0) - dt;
    if (st.compT <= 0) {
      st.compT = 0.18;
      let tx = NaN, tz = NaN;
      const so = g.sideObj;
      if (g.boss && g.boss.alive) { tx = g.boss.x; tz = g.boss.z; }
      else if (so && !so.done && !so.failed && Number.isFinite(so.x)) { tx = so.x; tz = so.z; }
      else if (g.structures && g.structures.length) {
        for (let i = 0; i < g.structures.length; i++) {
          const s0 = g.structures[i];
          if (s0 && s0.alive) { tx = s0.x; tz = s0.z; break; }
        }
      }
      if (!Number.isFinite(tx) && g.enemies && g.enemies.length) {
        let best = 1e9;
        for (let i = 0; i < g.enemies.length; i++) {
          const e = g.enemies[i];
          if (!e || !e.alive) continue;
          const d = (e.x - p.x) * (e.x - p.x) + (e.z - p.z) * (e.z - p.z);
          if (d < best) { best = d; tx = e.x; tz = e.z; }
        }
      }
      st.goalAng = Number.isFinite(tx) ? Math.atan2(tx - p.x, tz - p.z) : undefined;
    }
  }

  // Pie-Tin UFO (`f_ufo_cloche`): saucer rim lights spin faster when an elite or boss is nearby!
  if (lo.flair === 'f_ufo_cloche') {
    st.ufoT = (st.ufoT || 0) - dt;
    if (st.ufoT <= 0) {
      st.ufoT = 0.25;
      let near = !!(g.boss && g.boss.alive && Math.hypot(g.boss.x - p.x, g.boss.z - p.z) < 26);
      if (!near && g.enemies) {
        for (let i = 0; i < g.enemies.length; i++) {
          const e = g.enemies[i];
          if (e && e.alive && e.def && (e.def.elite || e.def.mini) && Math.hypot(e.x - p.x, e.z - p.z) < 22) { near = true; break; }
        }
      }
      st.nearElite = near;
    }
  }

  // Giant Bath Duck (`f_rubber_duck`): bobs twice as fast in water or ground puddles!
  if (lo.flair === 'f_rubber_duck') {
    st.duckT = (st.duckT || 0) - dt;
    if (st.duckT <= 0) {
      st.duckT = 0.2;
      let wet = !!(g.world && g.world.waterAt && g.world.waterAt(p.x, p.z) !== null);
      if (!wet && g.zones && g.zones.list) {
        for (let i = 0; i < g.zones.list.length; i++) {
          const z = g.zones.list[i];
          if (z && Math.hypot(z.x - p.x, z.z - p.z) < (z.r || 3)) { wet = true; break; }
        }
      }
      st.inWater = wet;
    }
  }

  // Maneki-Neko (`f_fortune_cat`): waves twice as fast while coins/scrap are rolling in!
  if (lo.flair === 'f_fortune_cat') {
    const sc = (g.stats && g.stats.scrap) || 0;
    if (st.lastScrap === undefined) st.lastScrap = sc;
    else if (sc > st.lastScrap) {
      st.lastScrap = sc;
      st.coinRush = 1.15;
    }
  }

  // Mini Teapot (`f_kettle_charm`) & Triple-Scoop Sundae (`h_scoop_tower`): puffs steam / frosty mist while venting!
  if ((lo.flair === 'f_kettle_charm' || lo.hat === 'h_scoop_tower') && ((p.ventT || 0) > 0 || p.venting)) {
    st.puffT = (st.puffT || 0) - dt;
    if (st.puffT <= 0 && g.fx && g.fx.smoke) {
      st.puffT = 0.14;
      g.fx.smoke(p.x, (p.y || 0) + 2.35, p.z, 1, 0.25, lo.hat === 'h_scoop_tower' ? 0xcff6ff : (war ? 0x9fe8ff : 0xfff8ee));
    }
  }

  // Sizzling Doner Spit (`f_shawarma`): crackles tiny sparks when heat runs high!
  if (lo.flair === 'f_shawarma' && (p.heat || 0) > (p.heatCap || 100) * 0.62) {
    st.spitT = (st.spitT || 0) - dt;
    if (st.spitT <= 0 && g.fx && g.fx.sparks) {
      st.spitT = 0.35;
      g.fx.sparks(p.x, (p.y || 0) + 2.1, p.z, 2, war ? 0x7fe8ff : 0xffb040, 3.5);
    }
  }

  // Sloshing Ramen Tub (`h_ramen_bowl`): splashes droplets at dash start!
  if (lo.hat === 'h_ramen_bowl') {
    const dashing = (p.dashT || 0) > 0;
    if (dashing && !st.wasDash && g.fx && g.fx.sparks) {
      g.fx.sparks(p.x, (p.y || 0) + 2.2, p.z, 4, war ? 0x7aff9a : 0xffcf68, 4);
    }
    st.wasDash = dashing;
  }

  // Market Table Presence: nearby cozy folk occasionally compliment your Hat, Banner, or Outfit Duo!
  if (!war && (p._hasHat || p._hasFlair) && g.cozy && g.cozy.items) {
    st.cheerCd = (st.cheerCd ?? 9) - dt;
    if (st.cheerCd <= 0) {
      st.cheerCd = 16 + Math.random() * 10;
      const items = g.cozy.items;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.s && it.s.kind === 'folk' && it.m && it.m.visible && !it.m.userData.away) {
          const d = Math.hypot(it.s.x - p.x, it.s.z - p.z);
          if (d < 14) {
            let line = '';
            const duo = (p.stats && p.stats.outfitDuo) || outfitDuo(lo.hat, lo.flair);
            if (duo && Math.random() < 0.55) line = `${duo.n[0]}!`;
            else if (lo.hat === 'h_dimmadome') line = 'Howdy, Sheriff!';
            else if (TALL_HATS.has(lo.hat || '') && Math.random() < 0.6) line = 'Mind the awning!';
            else if (lo.flair === 'f_ferris_wheel') line = 'Ooh, cupcakes!';
            else if (lo.flair === 'f_tube_man') line = 'Look at him wiggle!';
            else {
              const pool = p._hasHat && p._hasFlair ? (Math.random() < 0.5 ? HAT_CHEERS : FLAIR_CHEERS) : p._hasHat ? HAT_CHEERS : FLAIR_CHEERS;
              line = pool[(Math.random() * pool.length) | 0];
            }
            g.floatText(it.s.x, 2.7, it.s.z, line, 'cozy');
            break;
          }
        }
      }
    }
  }
}

/** Check & award Trophy Hats and Banners on mission completion. Returns array of `{ id, note }` newly unlocked. */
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
  const st = result.stats || {};
  const diff = (save.settings && save.settings.diff) ?? 1;
  const ms = save.missions || {};
  if (mission && mission.id === 'm5') give('m5');
  if ((st.low ?? 0) >= 0.92) give('flawless');
  if (mission && mission.par && result.time <= mission.par) give('par');
  if (cardCount >= 5) give('cards5');
  if (cardCount >= 10) give('cards');
  if (save.second && save.second.on) give('second');
  if ((st.staggers ?? 0) === 0 && (st.low ?? 0) >= 0.6) give('unshaken');
  if (st.low !== undefined && st.low > 0 && st.low <= 0.16) give('clutch');
  if (['m2', 'm4', 'm6', 'm8'].filter((k) => ms[k] && ms[k].side).length >= 3) give('harbour');
  if (Object.values(ms).filter((m) => m && m.mini).length >= 5) give('wake5');
  if (diff >= 2 && (st.overheats ?? 0) === 0) give('coolspicy');
  if ((st.kills ?? 0) >= 35) give('chargers');
  if ((save.coins || 0) >= 10000) give('fortune');
  if (diff >= 2 && mission && (mission.id === 'm3' || mission.id === 'm5' || mission.id === 'm7' || mission.id === 'm9' || mission.id === 'm10')) give('spicyboss');
  if (mission && mission.id === 'm10') give('firsttour');
  return unlocked;
}
