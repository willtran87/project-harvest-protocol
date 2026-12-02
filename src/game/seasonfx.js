// @ts-check
// Runtime combat hooks, cross-hand pairing triggers, and garnish particle accents for Seasonings (`ml` / `mr`).
import { Theme } from '../core/theme.js';
import { rand } from '../core/util.js';
import { PARTS } from '../mech/parts.js';
import { has, inflict } from './status.js';

const war = () => Theme.idx === 1;

/** True when `t` currently carries any status (`burn`, `chill`, `frozen`, `shock`, `sticky`, `marked`).
 * @param {any} g @param {any} t */
export function hasAnyStatus(g, t) {
  if (!t || !t.alive) return false;
  const now = g.time || 0;
  return has(t, 'burn', now) || has(t, 'chill', now) || has(t, 'frozen', now) || has(t, 'shock', now) || has(t, 'sticky', now) || has(t, 'marked', now);
}

const _sfOut = { dmg: 1, crit: 0 };

/** Multiplier & crit bonus for a hit from `modId` against `t`, accounting for `m_crunch` and `Prep & Plate` (`primer`) pairing.
 * @param {any} g @param {string | undefined} modId @param {any} t @param {boolean} [setGuardDrain] */
export function seasonHitFactor(g, modId, t, setGuardDrain = true) {
  if (!t || !t.alive) { _sfOut.dmg = 1; _sfOut.crit = 0; return _sfOut; }
  const pl = g.player, now = g.time || 0;
  let dmg = 1, crit = 0;
  if (modId === 'm_crunch') {
    if (setGuardDrain) t._crunchT = now + 0.2;
    const mh = t.maxHp || (t.def && t.def.hp) || 0;
    const vuln = (mh > 0 && t.hp / mh < 0.4) || t.stunT > 0 || t.markT > 0 || (t._st && t._st.frozenT > now);
    if (vuln) dmg *= 1.42;
  }
  const pair = pl && pl.stats && pl.stats.pairing;
  if (pair && pair.id === 'primer' && modId) {
    const mp = /** @type {any} */ (PARTS[modId]);
    if (mp && mp.wrole !== 'infuse' && hasAnyStatus(g, t)) {
      dmg *= 1.15;
      crit += 0.08;
    }
  }
  _sfOut.dmg = dmg;
  _sfOut.crit = crit;
  return _sfOut;
}

/** Cadence MARKED trigger for `m_umami` on rapid weapons & continuous beams.
 * @param {any} g @param {any} holder @param {number | undefined} everyN @param {any} t */
export function seasonMarkTick(g, holder, everyN, t) {
  if (!everyN || !t || !t.alive) return;
  holder._umN = (holder._umN || 0) + 1;
  if (holder._umN >= everyN) {
    holder._umN = 0;
    inflict(g, t, 'marked', 4.5);
  }
}

/** Trigger `m_glaze` (*Reduction Broth / Siphon Feed*) when a seasoned hand defeats a hostile.
 * @param {any} g @param {string | undefined} modId @param {any} t */
export function seasonOnKill(g, modId, t) {
  if (modId !== 'm_glaze' || !g || !g.player || !g.player.alive) return;
  const pl = g.player, now = g.time || 0;
  if (t && t._glazePaid) return;
  if (t) t._glazePaid = true;
  pl.heat = Math.max(0, pl.heat - 14);
  if (pl.heat <= 0) { pl.overheated = false; pl.ventT = 0; }
  const cap = Math.max(pl.barrierMax || 0, 95, pl.barrier || 0);
  pl.barrier = Math.min(cap, Math.max(0, pl.barrier || 0) + 24);
  pl.jellyT = Math.max(pl.jellyT || 0, 6);
  const col = war() ? 0x8dff6a : 0xffb0c8;
  if (t && g.fx) {
    g.fx.beam(t.x, 1.5, t.z, pl.x, 1.7, pl.z, col, 0.13, 0.24, 2);
    g.fx.ring(pl.x, pl.z, 0.7, 1.6, 0.2, col, 1.8, 1.2);
  }
  if (g.floatText && !(pl._glzSay > now)) {
    pl._glzSay = now + 2.8;
    g.floatText(pl.x, 3.7 + (pl.gy || 0), pl.z, war() ? 'SIPHON VENT' : 'Broth glaze!', war() ? 'grim' : 'cozy');
  }
}

/** Vent bonus heat (`m_cool`) when finishing a reload, releasing a charge, or ending a long beam/flame pour.
 * @param {any} P @param {any} d */
export function seasonVent(P, d) {
  if (!P || !d || !d.modVent || P.heat <= 0) return;
  P.heat = Math.max(0, P.heat - d.modVent);
  const fx = P.game && P.game.fx;
  if (fx) fx.ring(P.x, P.z, 0.4, 1.4, 0.18, war() ? 0x6ff2ff : 0x8fd870, 1.6, 1.4);
}

/** Dash start hook: activates `m_spritz` (`1.8 s` window) and `Rush Service` (`rush`) pairing refunds.
 * @param {any} P */
export function seasonDash(P) {
  if (!P || !P.guns) return;
  if (P.guns.some((g) => g.def && g.def.modSpritz)) P.spritzT = 1.8;
  const pair = P.stats && P.stats.pairing;
  if (pair && pair.id === 'rush') {
    for (const gun of P.guns) {
      const M = gun.def && gun.def.mag;
      if (M) {
        if (gun.reloadT > 0) gun.reloadT = Math.max(0.02, gun.reloadT - 0.3);
        else gun.mag = Math.min(M.n, (gun.mag ?? M.n) + 1);
      } else if (gun.cd > 0) {
        gun.cd = Math.max(0, gun.cd - 0.25);
      }
    }
  }
}

/** Unleashes a `2.2 m` Chef's Encore / Harmonic Chamber burst at `(x, y, z)`.
 * @param {any} g @param {number} x @param {number} y @param {number} z @param {number} burstDmg @param {boolean} [crit] */
export function fireEncoreBurst(g, x, y, z, burstDmg, crit = false) {
  const fx = g.fx, col = war() ? 0x6ff2ff : 0xffe066, P = g.player;
  const r = 2.2 * ((P && P.stats && P.stats.aoeMul) || 1);
  if (burstDmg > 0) g.explode(x, z, r, burstDmg, 0, { y, color: col, crit, silent: true });
  fx.ring(x, z, 0.25, r, 0.24, col, 2.2, Math.max(0.2, y));
  fx.ring(x, z, r * 0.85, 0.35, 0.2, 0xffffff, 1.8, Math.max(0.2, y + 0.15));
  if (fx.hitFrame) fx.hitFrame(x, y + 0.1, z, 1.15, col, 'starburst', 0.09);
  if (fx.burst) fx.burst(war() ? 'diamond' : 'star', x, y + 0.1, z, 5, [0xffffff, col], { speed: 6, up: 3.5, life: 0.36, size: 0.2, grav: 5, keep: 1, k: war() ? 2.5 : 1.75 });
  if (g.audio) g.audio.playAt('crit', x, z, { pitch: 1.32, vol: 0.45 });
  if (P && g.floatText && !(P._encSay > (g.time || 0))) {
    P._encSay = (g.time || 0) + 2.6;
    g.floatText(x, y + 1.8, z, war() ? 'HARMONIC BURST' : 'Chef’s Encore!', 'crit');
  }
}

const GARNISH = {
  m_chili: ['flame_lick', 'spark', 0xff5a2a, 0xff6a1a],
  m_scoville: ['flame_lick', 'spark', 0xff3a1a, 0xff4020],
  m_sticky: ['honey_drip', 'drop', 0xffc84a, 0x8dff6a],
  m_frost: ['flake', 'diamond', 0xbfefff, 0x7ae8ff],
  m_zest: ['spark', 'zap', 0x9ae8ff, 0x6fd8ff],
  m_umami: ['petal', 'diamond', 0xc89aff, 0xd48aff],
  m_cool: ['leaf', 'puff', 0x8fd870, 0x6ff2ff],
  m_echo: ['star', 'diamond', 0xffe066, 0x6ff2ff],
  m_crunch: ['crumb', 'shard', 0xf2a83a, 0xffb04a],
  m_glaze: ['drop', 'spark', 0xffb0c8, 0x8dff6a],
  m_spritz: ['leaf', 'sliver', 0x9ff0b0, 0x7affc8],
  m_ricochet: ['crumb', 'spark', 0xffe37a, 0xc8e0ff],
};

/** Subtle muzzle / swing garnish flecks using pre-compiled sprite atlas keys (zero shader compiles).
 * @param {any} g @param {any} d @param {number} x @param {number} y @param {number} z @param {number} ang @param {boolean} [encore] */
export function seasonMuzzleFx(g, d, x, y, z, ang, encore = false) {
  if (!d || !d.modId || d.modId === 'm_none') return;
  const fx = g.fx;
  if (!fx) return;
  const hz = !!g.horror;
  const G = GARNISH[d.modId];
  const col = G ? G[hz ? 3 : 2] : (d.modCol ? d.modCol[hz ? 1 : 0] : d.color);
  if (encore) fx.ring(x, z, 0.18, 1.35, 0.18, col, 2.1, y);
  if (!fx.spr || !fx.sp || !fx.sp.ok) return;
  if (!encore && d.rate > 6 && Math.random() > 0.45) return;
  const spr = G ? G[hz ? 1 : 0] : (hz ? 'spark' : 'seed');
  const sx = Math.sin(ang), sz = Math.cos(ang), n = encore ? 4 : 2;
  for (let i = 0; i < n; i++) {
    fx.spr(spr, x + sx * 0.25, y, z + sz * 0.25, sx * rand(2.5, 6) + rand(-1.4, 1.4), rand(0.6, 2.4), sz * rand(2.5, 6) + rand(-1.4, 1.4), 0.34, encore ? 0.2 : 0.15, 0.05, 0xffffff, col, spr === 'honey_drip' ? 10 : 5, 0.8, { keep: 1, k: hz ? 2.2 : 1.5 });
  }
}

/** Subtle impact garnish flecks when a seasoned hit lands.
 * @param {any} g @param {string | undefined} modId @param {number} x @param {number} y @param {number} z */
export function seasonImpactFx(g, modId, x, y, z) {
  if (!modId || modId === 'm_none') return;
  const G = GARNISH[modId], fx = g.fx;
  if (!G || !fx || !fx.spr || !fx.sp || !fx.sp.ok || Math.random() > 0.65) return;
  const hz = !!g.horror, col = G[hz ? 3 : 2], spr = G[hz ? 1 : 0];
  for (let i = 0; i < 2; i++) {
    fx.spr(spr, x, y + 0.15, z, rand(-3, 3), rand(1.2, 3.4), rand(-3, 3), 0.36, 0.16, 0.05, 0xffffff, col, 7, 0.8, { bounce: 1, keep: 1, k: hz ? 2.2 : 1.5 });
  }
}
