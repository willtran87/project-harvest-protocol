// Mini-bosses: one named, larger hostile per mission, standing guard over the side objective.
// Each is an existing frame at a bigger scale with one bold silhouette piece and two or three marked moves from the
// ordinary move set (moves.js). It waits at its post, wakes when you come near, and walks back if you leave.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { rand } from '../core/util.js';
import { ENEMY_DEFS, Enemy } from './enemies.js';
import { forceMove, MOVE } from './moves.js';

// knobs for the balance pass. hp is a multiple of the base frame's hull; threat feeds tests/balance-sim.mjs.
export const MINI = { hp: 12, minHp: 2600, scale: 1.42, radius: 1.32, wake: 21, bossWake: 0.35 /* while a boss is up it only joins if you walk right up to it */, leash: 46, leashT: 5, moveEvery: [5, 7], reward: 110, rewardTier: 26, threat: 3.2 };

// base: the frame it is built from.  moves: keys into moves.js, used in turn on top of the frame's own.  piece: its silhouette.
export const MINIBOSSES = {
  m1: { base: 'grunt', name: ['The Greeter', 'DOORMAN // Raider Ward'], piece: 'tall', moves: ['grunt', 'flak'] },
  m2: { base: 'flak', name: ['Mister Poppins', 'BREACH // Gatecrasher'], piece: 'horns', moves: ['flak', 'grunt'] },
  m3: { base: 'sniper', name: ['The Sommelier', 'OVERWATCH // Long Lance'], piece: 'sail', moves: ['sniper', 'grunt'] },
  m4: { base: 'charger', name: ['Trolley Boss', 'RAM // Road Captain'], piece: 'plow', moves: ['charger', 'flak'] },
  m5: { base: 'shield', name: ['The Cloche', 'BULWARK // Gatekeeper'], piece: 'dome', moves: ['shield', 'heavy'] },
  m6: { base: 'bomber', name: ['Egg Baron', 'GRENADIER // Rainmaker'], piece: 'rack', moves: ['bomber', 'flak'] },
  m7: { base: 'flamer', name: ['Auntie Chili', 'PURIFIER // Cinder Saint'], piece: 'stacks', moves: ['flamer', 'flak', 'grunt'] },
  m8: { base: 'heavy', name: ['Casserole King', 'SIEGE // Wallbreaker'], piece: 'crown', moves: ['heavy', 'grunt'] },
  m9: { base: 'mortar', name: ['Grand Ladle', 'MORTAR // Thunder Choir'], piece: 'pipes', moves: ['artillery', 'bomber', 'grunt'] },
  m10: { base: 'carrier', name: ['Matron Hen', 'CARRIER // Choir Usher'], piece: 'halo', moves: ['carrier', 'grunt', 'flak'] },
};
for (const [id, d] of Object.entries(MINIBOSSES)) {
  const b = ENEMY_DEFS[d.base]; if (!b) continue;
  ENEMY_DEFS['mb_' + id] = { ...b, name: d.name, hp: Math.max(MINI.minHp, b.hp * MINI.hp), scrap: 0, cost: b.cost * 4, scale: (b.scale || 1) * MINI.scale, radius: b.radius * MINI.radius, elite: true, mini: id, base: d.base };
}

// one large piece that changes the outline; merged into the body mesh by the frame's own bake
function dress(m, piece, war) {
  m.root.updateMatrixWorld(true);
  const tg = m.torso, cb = new THREE.Box3().setFromObject(m.core.group).applyMatrix4(tg.matrixWorld.clone().invert());
  const cw = (cb.max.x - cb.min.x) / 2, top = cb.max.y, bz = cb.min.z, fz = cb.max.z, cz = (bz + fz) / 2, cy = (cb.min.y + cb.max.y) / 2;
  const b = new Builder(m.pal), G = war ? 0xf2bc30 : 0xffd84a, K = war ? 'K' : 0x8a5a3a, A = war ? 'M' : 0xfff6e8;
  const glow = (c, k, w, h, d, x, y, z) => (war ? b.gbox(c, k, w, h, d, x, y, z) : b.box(c, w, h, d, x, y, z));
  switch (piece) {
    case 'tall': b.cyl(K, cw * 0.5, cw * 0.56, 1.5, 10, 0, top + 0.75, cz); b.cyl(K, cw * 0.86, cw * 0.86, 0.1, 12, 0, top + 0.05, cz); glow(G, 2, cw * 1.04, 0.2, cw * 1.04, 0, top + 0.3, cz); break; // a top hat / a mast housing
    case 'horns': for (const s of [1, -1]) { b.cone(A, 0.26, 1.7, 6, s * (cw + 0.3), top + 0.4, cz, 0, 0, s * -0.75); b.cone(G, 0.12, 0.5, 5, s * (cw + 1.0), top + 1.02, cz, 0, 0, s * -0.75); } break;
    case 'sail': b.box(K, 0.1, 2.6, 0.1, 0, top + 1.3, bz); b.cbox(A, 0.06, 1.9, 1.6, 0, top + 1.5, bz - 0.85, 0.02); glow(G, 2, 0.08, 0.3, 1.6, 0, top + 0.72, bz - 0.85); break; // a tall back sail
    case 'plow': b.cbox(K, cw * 2.9, 0.9, 0.2, 0, cb.min.y + 0.35, fz + 0.75, 0.05, -0.35); for (let i = -2; i <= 2; i++) b.cone(A, 0.14, 0.6, 4, i * cw * 0.6, cb.min.y + 0.1, fz + 1.05, Math.PI / 2); glow(G, 2, cw * 2.9, 0.1, 0.22, 0, cb.min.y + 0.84, fz + 0.62); break;
    case 'dome': b.ball(A, cw * 1.25, 1, 0, top - 0.1, cz, 1, 0.8, 1); b.ball(G, 0.24, 1, 0, top + cw * 0.95, cz); b.torus(K, cw * 1.25, 0.08, 0, top - 0.08, cz, Math.PI / 2, 0, 0, 14); break; // a great cloche
    case 'rack': for (let i = -1; i <= 1; i++) { b.cyl(K, 0.2, 0.2, 1.7, 8, i * cw * 0.7, top + 0.75, bz - 0.1, -0.3); b.ball(i ? A : G, 0.26, 1, i * cw * 0.7, top + 1.62, bz - 0.38); } b.box(K, cw * 2.0, 0.14, 0.2, 0, top + 0.5, bz - 0.02); break; // three launch tubes
    case 'stacks': for (const s of [1, -1]) { b.cyl(K, 0.24, 0.32, 2.2, 8, s * cw * 0.7, top + 1.0, bz + 0.1); b.torus(A, 0.3, 0.05, s * cw * 0.7, top + 2.05, bz + 0.1, Math.PI / 2, 0, 0, 8); if (war) b.gcyl(0xff7a2a, 2.4, 0.2, 0.2, 0.06, 8, s * cw * 0.7, top + 2.13, bz + 0.1); else b.ball(0xe2573d, 0.26, 1, s * cw * 0.7, top + 2.25, bz + 0.1); } break;
    case 'crown': for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.cone(G, 0.2, 0.9, 4, Math.sin(a) * cw * 0.8, top + 0.55, cz + Math.cos(a) * cw * 0.8); } b.torus(G, cw * 0.8, 0.1, 0, top + 0.14, cz, Math.PI / 2, 0, 0, 12); break;
    case 'pipes': for (let i = -2; i <= 2; i++) b.cyl(i % 2 ? A : K, 0.15, 0.15, 2.3 - Math.abs(i) * 0.45, 6, i * cw * 0.42, top + (2.3 - Math.abs(i) * 0.45) / 2, bz); glow(G, 2, cw * 2.2, 0.16, 0.36, 0, top + 0.12, bz); break; // organ pipes
    case 'halo': b.torus(G, cw * 1.5, 0.09, 0, top + 1.15, cz, Math.PI / 2, 0, 0, 16); for (const s of [1, -1]) b.box(K, 0.07, 1.2, 0.07, s * cw * 0.9, top + 0.56, cz, 0, 0, s * 0.5); break;
  }
  void cy;
  if (b.solid.length || b.glow.length) tg.add(b.build(m.mat));
}

// build one at (x, z): asleep at its post, not yet on the battle's roster
export function makeMini(game, id, x, z) {
  const D = MINIBOSSES[id]; if (!D || !ENEMY_DEFS['mb_' + id]) return null;
  const e = new Enemy(game, 'mb_' + id, x, z, { noDrop: true, plain: true, noSquad: true });
  try { dress(e.mech, D.piece, Theme.idx === 1); } catch (err) { /* decoration only */ }
  e.mini = { id, D, post: { x, z }, state: 'post', awayT: 0, mi: 1, cd: rand(2.5, 4), seen: false }; // the first extra move is one the base frame does not have
  e.untargetable = true; e.mcd = 3;
  return e;
}

// while it is in the fight: use the extra moves in turn, inside the same big-move budget as everyone else
export function miniTick(e, dt) {
  const g = e.game, S = e.mini; if (!e.alive || e.mv || e.exposeT > 0 || e.stunT > 0) return;
  S.cd -= dt; if (S.cd > 0) return;
  let busy = 0; for (const o of g.enemies) if (o.alive && o.mv) busy++;
  if (busy >= MOVE.budget || g.time < (g._mvNext || 0) || !g.player.alive || !e.los) { S.cd = 0.6; return; }
  const k = S.D.moves[S.mi++ % S.D.moves.length];
  g._mvNext = g.time + MOVE.gap;
  if (forceMove(e, k)) S.cd = rand(MINI.moveEvery[0], MINI.moveEvery[1]); else S.cd = 1;
}
