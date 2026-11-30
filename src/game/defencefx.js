// @ts-check
// The player's defence types in the fight: plating, the shield layer, the graze after a dash, and resistances.
// Numbers and rules are in mech/defence-data.js (the build screen and tests/balance-sim.mjs read the same ones); this file is
// the live state on the frame and what the player sees and hears. Called from Player (game/player.js): defInit in the
// constructor, defSoften and defWard inside takeDamage, defDash when a dash begins, defTick every update.
// Everything shown uses effects that already exist and are pooled (sparks, rings, float text): nothing is built here.
import { Theme } from '../core/theme.js';
import { DEFENCE, soften, bossFloor, resKey } from '../mech/defence-data.js';

const L = (a, b) => (Theme.idx ? b : a);
const WARD = 0x7fe8ff, PLATE = 0xd8dce4;

export function defInit(p) {
  const S = p.stats;
  p.wardMax = (S.ward || 0) + (p.tmWardAdd || 0); p.ward = p.wardMax; p.slipT = 0; p.wardDown = false;
  p._dfx = { plate: -9, graze: -9, ward: -9, res: -9 };
  // a resistance to shoves is the same dial a heavy frame's weight perk turns (framefx.js fxPre): whichever is stronger
  const sh = S.def && S.def.res.shove; if (sh) p.shoveK = Math.min(p.shoveK ?? 1, 1 - sh);
}

// A resistance, a graze and plating, in that order; a boss attack keeps its floor. Returns what is left of the hit.
export function defSoften(p, d, info) {
  const S = p.stats; if (!S.def || !(d > 0)) return d;
  const g = p.game, now = g.time || 0, T = p._dfx, slipping = p.slipT > 0, d0 = d;
  d = soften(S, d, info, slipping);
  const bf = bossFloor(info, p.maxHp); if (bf && d < bf) d = bf;
  if (bf) info.cut = d0 > 0 ? Math.max(0, 1 - d / (info.share * p.maxHp)) : 0; // for the boss kit, should it want to show it
  if (d >= d0) return d;
  const x = info.x ?? p.x, z = info.z ?? p.z;
  if (slipping && S.graze && now - T.graze > 0.5) { T.graze = now; g.floatText(p.x, 3.9, p.z, L('Brushed past!', 'GRAZED'), Theme.idx ? 'grim' : 'cozy'); g.fx.ring(p.x, p.z, 1.4, 0.5, 0.2, 0xffffff, 1.6, 1.2); }
  else if (resKey(info) && S.def.res[resKey(info)] && now - T.res > 1.2) { T.res = now; g.fx.ring(p.x, p.z, 0.5, 1.6, 0.2, PLATE, 1.4, 0.4); }
  else if (S.plate && now - T.plate > 0.35) { T.plate = now; g.fx.sparks(x, 1.5, z, 2, PLATE, 5); }
  return d;
}

// The shield layer soaks what it can of a hit that is about to reach the hull. Returns what is left for the hull.
export function defWard(p, d, info) {
  if (!(p.ward > 0) || !(d > 0)) return d;
  const g = p.game, now = g.time || 0, T = p._dfx, bf = bossFloor(info, p.maxHp);
  const a = Math.min(p.ward, bf ? Math.max(0, d - bf) : d); if (!(a > 0)) return d;
  p.ward -= a; d -= a; p.sinceHit = 0;
  if (now - T.ward > 0.12) { T.ward = now; g.fx.sparks(info.x ?? p.x, 1.8, info.z ?? p.z, 3, WARD, 6); g.audio.play('shield', { vol: 0.35, pitch: 1.3 }); }
  if (p.ward <= 0.01) { p.ward = 0; p.wardDown = true; g.fx.ring(p.x, p.z, 0.8, 3, 0.25, WARD, 1.8); g.floatText(p.x, 3.9, p.z, L('Glaze cracked!', 'SHIELD DOWN'), 'hurt'); }
  return d;
}

export function defDash(p) { if (p.stats.slip) p.slipT = p.stats.slip; }

export function defTick(p, dt) {
  if (p.slipT > 0) p.slipT -= dt;
  if (!p.wardMax || p.ward >= p.wardMax || !p.alive) return;
  if (p.sinceHit < Math.max(0.8, DEFENCE.shield.delay - (p.wardDelayCut || 0))) return;
  p.ward = Math.min(p.wardMax, p.ward + p.wardMax * DEFENCE.shield.fill * dt);
  if (p.ward >= p.wardMax && p.wardDown) { p.wardDown = false; const g = p.game; g.fx.ring(p.x, p.z, 2.6, 1, 0.3, WARD, 1.8, 1.2); g.audio.play('shield', { vol: 0.4, pitch: 1.6 }); g.floatText(p.x, 3.9, p.z, L('Glaze set', 'SHIELD UP'), Theme.idx ? 'grim' : 'cozy'); }
}
