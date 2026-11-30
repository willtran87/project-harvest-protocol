// @ts-check
// How elites, guards and bosses take crowd control (stuns, freezes, knock-downs, staggers, slows, shoves). Pure data: the
// rule itself is src/game/control.js, and tests/control-chain.browser.mjs measures it. Ordinary hostiles are not in here:
// they take every effect at full value, as before.
//   elite : "Head ..." / PRIME variants (def.elite) and the siege crawler when it is not the mission's boss
//   mini  : guards (miniboss.js, def.mini)
//   boss  : anything with the boss bar (isBoss, def.boss, or the battle's current boss, e.g. the m9 crawler)
export const CONTROL = {
  window: 8,              // seconds: hard control applied within this long of the last one is diminished
  dr: [1, 0.5, 0.25, 0],  // share of the duration for the 1st, 2nd, 3rd, 4th+ hard effect inside the window (0 = immune)
  tier: {
    //       hard: duration share from the start; immune: seconds after a hard effect ends in which hard control does nothing;
    //       slowCap: the most a slow can take off its speed while immune; shove: share of knock-back displacement kept;
    //       flinch: the longest a damage-stage break (or a heavy-hit flinch) may hold it
    ordinary: { hard: 1, immune: 1.8, slowCap: 0.45, shove: 0.85, flinch: 0.2 },
    elite: { hard: 0.85, immune: 3.4, slowCap: 0.3, shove: 0.45, flinch: 0.12 },
    mini: { hard: 0.6, immune: 4, slowCap: 0.3, shove: 0.25, flinch: 0.1 },
    boss: { hard: 0.4, immune: 5, slowCap: 0.3, shove: 0.15, flinch: 0.08 },
  },
  resistGap: 1,           // seconds: the "resist" cue shows at most this often per hostile
};
