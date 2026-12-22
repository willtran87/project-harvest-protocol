// @ts-check
// The test players' use of the rest of their kit: loaded into the page beside bossbot.js and harness.js (boss.mjs, run.mjs,
// mini.mjs), and used by both when present.
//
// The bots' guns are modelled as steady damage (a share of the frame's sustained output). A person also:
//  - presses a mending pack (b_repair, b_medic) when the hull runs low: through the game's own keys (Q left pack, E right);
//  - uses the driver's special (F). The default driver (p_tortoise, Shell Up: 2.6 s of total immunity every 15 s) is held
//    back for a telegraphed hit that is about to land and cannot be left: the hit a boss fight is lost to;
//  - fires an area back launcher (mortar, artillery) on its own clock at what the guns are on. harness.js has always
//    modelled that; bossbot.js takes the same model from here (`back`).
(() => {
  const Win = /** @type {any} */ (window);
  const MEND = /^(repair|medic)$/;
  const LAUNCH = /^(missile|mortar|arty|swarm|cryobomb|barrage|mines)$/; // back packs that send damage to a place

  /**
   * @param {{ pl: any, mend?: boolean, below?: number, special?: boolean }} o
   *   mend: use a fitted mending pack when the hull is under `below` of its maximum; special: use the driver's special
   */
  const kit = ({ pl, mend = true, below = 0.5, special = true }) => {
    let mendKey = /** @type {string | null} */ (null), spec = false;
    const stats = { packs: 0, specials: 0 };
    const ready = (/** @type {number} */ i) => !(pl.backCds && pl.backCds[i] > 0) && !(pl.chargesArr && pl.chargesArr[i] === 0);
    const pid = pl.pilot && pl.pilot.id;
    return {
      stats,
      /** for the bot's inp.hit: true when the game asks for a key the bot is pressing (each press is used once) @param {string[]} k */
      hit: (k) => {
        if (mendKey && k.includes(mendKey)) { mendKey = null; stats.packs++; return true; }
        if (spec && k.includes('KeyF')) { spec = false; stats.specials++; return true; }
        return false;
      },
      /**
       * once a frame, after the bot has read the field
       * @param {{ soon?: boolean, near?: boolean }} [s] soon: a telegraphed hit lands on the frame within a moment and it
       *   is not getting out of it this frame; near: a target is in reach (for a special that does damage)
       */
      tick: ({ soon = false, near = false } = {}) => {
        spec = false; // a special is pressed for the moment it answers; a press the game did not take (no control) is not kept
        if (!pl.alive) { mendKey = null; return; }
        if (mend && !mendKey && pl.hp < pl.maxHp * below && !(pl.healT > 0) && pl.backs) {
          for (let i = 0; i < 2; i++) { const b = pl.backs[i]; if (b && MEND.test(b.bk) && ready(i)) { mendKey = i ? 'KeyE' : 'KeyQ'; break; } }
        }
        if (!special || !(pl.specCd <= 0) || pl.leap || pl.shellT > 0) return;
        spec = pid === 'p_tortoise' ? soon : pid === 'p_newt' ? pl.hp < pl.maxHp * 0.6 && !(pl.regrowT > 0) : near;
      },
    };
  };

  /**
   * the fitted area back launcher, as harness.js models it: its whole salvo (times the hit share) on its own clock
   * @param {any} st the player's stats @param {number} hit share of output that lands
   * @returns {{ dmg: number, aoe: number, cd: number, hv: boolean } | null}
   */
  kit.back = (st, hit) => {
    const PS = (st && st.parts) || {};
    for (const slot of ['bl', 'br']) { const p = PS[slot]; if (p && p.dmg && p.cd && LAUNCH.test(p.bk || '')) return { dmg: p.dmg * (p.count || 1) * hit, aoe: Math.max(2.5, p.aoe || 2.5), cd: p.cd, hv: p.dmg >= 60 }; }
    return null;
  };

  Win.__kit = kit;
})();
