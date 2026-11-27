// Boss phases. Every boss crosses two thresholds (66% and 33% hull). Each crossing changes the arena:
// stalls collapse, hazard patches open on the floor, reinforcements arrive, and for a moment the other layer shows through.
import { Theme } from '../core/theme.js';
import { rand } from '../core/util.js';

const NAMES = [['Second helping!', 'PHASE TWO // HULL BREACH'], ['Last course!', 'PHASE THREE // CORE EXPOSED']];

// Call after a boss loses health.
export function bossPhase(b, g) {
  if (!b || b.hp <= 0 || !b.maxHp || g.state !== 'play') return;
  const f = b.hp / b.maxHp, want = f < 0.33 ? 2 : f < 0.66 ? 1 : 0;
  if (want <= (b.phase || 0)) return;
  b.phase = want;
  const fx = g.fx, pl = g.player, war = !!Theme.idx, x = b.x, z = b.z;
  g.banner(NAMES[want - 1], 'warn', 1.8);
  g.hitstop(0.12); fx.shake(0.6);
  if (g.px && g.px.fx) { g.px.fx.flash = Math.max(g.px.fx.flash || 0, 0.45); g.px.fx.glitch = 1; }
  g.audio.play('glitch', { vol: 0.7 }); g.audio.play('alarm', { vol: 0.5 });
  // the other layer shows through for a moment
  fx.flicker(0.9, x, z);
  g.floatText(x, 6, z, war ? 'Ding! Order up!' : 'SIGNAL BLEED', war ? 'cozy' : 'grim');
  // shockwave: clears hostile shots near the boss, shoves the player off, knocks the nearest furniture flat
  fx.ring(x, z, 1, 16, 0.5, war ? 0xff5a1a : 0xffc0dc, 2.4, 0.5); fx.ring(x, z, 0.5, 11, 0.7, 0xffffff, 1.8, 1.2);
  if (pl && pl.alive) { const dx = pl.x - x, dz = pl.z - z, d = Math.hypot(dx, dz) || 1; if (d < 16 && !(pl.legK && pl.legK('anchor'))) { pl.vx += (dx / d) * 16; pl.vz += (dz / d) * 16; } }
  let broke = 0;
  const obs = g.world.obstacles.filter((o) => o.alive && o.hp !== undefined).map((o) => [Math.hypot(o.x - x, o.z - z), o]).sort((a, c) => a[0] - c[0]);
  for (const [d, o] of obs) { if (d > 22 || broke >= 5 + want * 3) break; o.hp = 0; (g._chain = g._chain || []).push(o); broke++; }
  // the floor changes: phase two scatters hazard patches, phase three closes a ring round the fight
  const type = 'burn', dmg = 16 + want * 6;
  if (want === 1) {
    for (let i = 0; i < 7; i++) { const a = rand(6.283), r = rand(6, 18); g.zones.add({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, r: rand(2.2, 3.2), t: 14, type, dmg, team: 1 }); }
    g.spawnGroup([['roller', 3], ['drone', 2]], { near: b });
  } else {
    const n = 14, R = 19;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; g.zones.add({ x: x + Math.cos(a) * R, z: z + Math.sin(a) * R, r: 3.2, t: 22, type, dmg, team: 1 }); }
    for (let i = 0; i < 4; i++) { const a = rand(6.283), r = rand(5, 12); g.zones.add({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, r: 2.6, t: 10, type: 'slow', team: 1 }); }
    g.spawnGroup([['swarm', 6], ['grunt', 2]], { near: b });
  }
  // and the boss itself presses harder
  if (b.dmgMul !== undefined) b.dmgMul *= 1.12;
  b.rageK = 1 + want * 0.12;
}

