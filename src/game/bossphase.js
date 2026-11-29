// @ts-check
// Boss phases. Every boss crosses two thresholds (66% and 33% hull). Each crossing changes the arena:
// stalls collapse, hazard patches open on the floor, reinforcements arrive, and for a moment the other layer shows through.
import { Theme } from '../core/theme.js';
import { rand } from '../core/util.js';
import { forceBoss } from './moves.js';
import { control } from './control.js';

const NAMES = [['Second helping!', 'PHASE TWO // HULL BREACH'], ['Last course!', 'PHASE THREE // CORE EXPOSED']];

// Call after a boss loses health.
export function bossPhase(b, g) {
  if (!b || b.hp <= 0 || !b.maxHp || g.state !== 'play') return;
  if (b.bk) return; // seam (bosskit.js): a boss on the kit has its own phases (data/bosses.js); this template is for those not yet moved over
  const f = b.hp / b.maxHp, want = f < 0.33 ? 2 : f < 0.66 ? 1 : 0;
  if (want <= (b.phase || 0)) return;
  b.phase = want;
  const fx = g.fx, pl = g.player, war = !!Theme.idx, x = b.x, z = b.z;
  g.banner(NAMES[want - 1], 'warn', 1.8, 'safe');
  g.hitstop(0.12); fx.shake(0.6);
  if (g.px && g.px.fx) { g.px.fx.flash = Math.max(g.px.fx.flash || 0, 0.45); g.px.fx.glitch = 1; }
  g.audio.play('glitch', { vol: 0.7 }); g.audio.play('warn3', { vol: 0.7 });
  // the other layer shows through for a moment
  fx.flicker(0.9, x, z);
  g.floatText(x, 6, z, war ? 'Ding! Order up!' : 'SIGNAL BLEED', war ? 'cozy' : 'grim');
  // shockwave: clears hostile shots near the boss, shoves the player off, knocks the nearest furniture flat
  fx.ring(x, z, 1, 16, 0.5, war ? 0xff5a1a : 0xffc0dc, 2.4, 0.5); fx.ring(x, z, 0.5, 11, 0.7, 0xffffff, 1.8, 1.2);
  if (pl && pl.alive) { const dx = pl.x - x, dz = pl.z - z, d = Math.hypot(dx, dz) || 1; if (d < 16 && !(pl.legK && pl.legK('anchor'))) { pl.vx += (dx / d) * 16; pl.vz += (dz / d) * 16; } }
  let broke = 0;
  const obs = g.world.obstacles.filter((o) => o.alive && o.hp !== undefined).map((o) => [Math.hypot(o.x - x, o.z - z), o]).sort((a, c) => a[0] - c[0]);
  for (const [d, o] of obs) { if (d > 22 || broke >= 5 + want * 3) break; o.hp = 0; (g._chain = g._chain || []).push(o); broke++; }
  // the floor changes, and each boss changes it its own way
  const type = 'burn', dmg = 16 + want * 6;
  const zone = (zx, zz, r, t, ty = type) => g.zones.add({ x: zx, z: zz, r, t, type: ty, dmg: ty === 'burn' ? dmg : undefined, team: 1 });
  const ring = (R, n, r, t, ty) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; zone(x + Math.cos(a) * R, z + Math.sin(a) * R, r, t, ty); } };
  const scatter = (n, r0, r1, r, t, ty) => { for (let i = 0; i < n; i++) { const a = rand(6.283), q = rand(r0, r1); zone(x + Math.cos(a) * q, z + Math.sin(a) * q, r, t, ty); } };
  const kind = b.static ? 'chorus' : b.mech ? ((b.def && b.def.ai) === 'warden' ? 'warden' : 'elite') : 'giraffe';
  if (kind === 'giraffe') {
    // the Giraffe floods the floor: slick patches first, then it fences the fight in and starts its spokes at once
    if (want === 1) { scatter(8, 6, 20, 3.4, 16, 'slow'); g.spawnGroup([['drone', 4]], { near: b, soft: true }); forceBoss(b, 'spokes'); }
    else { ring(19, 14, 3.2, 22); scatter(3, 5, 11, 2.6, 9); g.spawnGroup([['roller', 3], ['drone', 2]], { near: b, soft: true }); forceBoss(b, 'sweep'); }
  } else if (kind === 'warden') {
    // the Furnace Hull vents: a ring of fire tight round its own feet (back off), and for that moment it stands still and open
    ring(6.5, 9, 2.6, want === 1 ? 7 : 10); control(b, 'open', 1.8); b.openUntil = (g.time || 0) + 3.2;
    g.floatText(x, 7.4, z, war ? 'VENTING // OPEN' : 'Letting off steam!', war ? 'grim' : 'cozy');
    if (want === 2) { ring(17, 12, 3.0, 20); g.spawnGroup([['flamer', 1], ['roller', 2]], { near: b, soft: true }); } else g.spawnGroup([['roller', 3]], { near: b, soft: true });
    forceBoss(b, 'chase');
  } else if (kind === 'elite') {
    // the Lancer calls its line in and speeds up: no fire on the floor, more of the fight comes to you
    g.spawnGroup(want === 1 ? [['grunt', 2], ['shield', 1]] : [['x_grunt', 1], ['flak', 1], ['medic', 1]], { near: b, soft: true });
    b.spdK = (b.spdK || 1) * 1.14;
    if (want === 2) scatter(5, 5, 14, 2.6, 10, 'slow');
    forceBoss(b, want === 1 ? 'pincer' : 'cross');
  } else {
    // the Chorus: its own breath, not a crowd. Slow ground in patches, then a closing ring; few helpers
    if (want === 1) { scatter(6, 7, 18, 3.2, 14, 'slow'); g.spawnGroup([['drone', 2]], { near: b, soft: true }); forceBoss(b, 'inout'); }
    else { ring(19, 14, 3.2, 22); g.spawnGroup([['grunt', 2]], { near: b, soft: true }); forceBoss(b, 'inout'); }
  }
  // and the boss itself presses harder
  if (b.dmgMul !== undefined) b.dmgMul *= 1.12;
  b.rageK = 1 + want * 0.12;
}

// A trunk line to a boss was cut at its coupling (trunks.js, war layer). Small on purpose: a jolt of feedback, never a
// change to hull size or to the thresholds above.
//  - the Chorus (sits still): drops whatever attack it was making and idles a second longer;
//  - a frame (Lancer Prime, Furnace Hull): loses its footing for 1.5 s and takes 3% of its hull as feedback;
//  - the Giraffe: takes 2.5% of its hull as feedback (which can carry it over a threshold like any other damage).
export function trunkSevered(b, g) {
  if (!b || !b.alive || g.state !== 'play') return;
  const fx = g.fx;
  fx.sparks(b.x, 3, b.z, 10, 0x9ae8ff, 10); fx.ring(b.x, b.z, 0.6, 6, 0.3, 0x9ae8ff, 1.8, 0.4); fx.shake(0.25);
  g.audio.play('glitch', { vol: 0.6 });
  g.floatText(b.x, 6.5, b.z, 'FEEDBACK // OPEN', 'grim');
  b.openUntil = (g.time || 0) + 5; // the real payoff: five seconds in which everything that lands on it lands 60% harder
  fx.ring(b.x, b.z, 6, 1, 0.5, 0xffe08a, 2.2, 0.5);
  if (b.static && b._endAttack) { b._endAttack(); b.st += 1; return; }
  if (b.mech && b.def) { control(b, 'open', 1.5); g.damage(b, b.maxHp * 0.03, { x: b.x, z: b.z, y: 1.5, kind: 'blast' }); return; }
  g.damage(b, b.maxHp * 0.025, { x: b.x, z: b.z, y: 3, kind: 'blast' });
}

