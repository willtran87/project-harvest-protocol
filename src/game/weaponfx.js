// Per-weapon identity: what a shot looks and sounds like when it leaves the barrel and when it lands.
// Each entry may define muzzle(g, x, y, z, ang), impact(g, p), beam(g, m, ex, ez) and scar(g, ax, az, bx, bz).
import { Theme } from '../core/theme.js';
import { rand } from '../core/util.js';

const hz = () => Theme.idx === 1;
const tone = (g, ...a) => { if (g.audio.ctx && g.audio.vol > 0) g.audio.tone(...a); };
const noise = (g, ...a) => { if (g.audio.ctx && g.audio.vol > 0) g.audio.noise(...a); };
const bits = (fx, p, n, c, sp = 4, life = 1.4, size = 0.1) => { for (let i = 0; i < n; i++) fx.lit.spawn(p.x, p.y, p.z, rand(-sp, sp), rand(2, 6), rand(-sp, sp), life * rand(0.7, 1.2), size, size, Array.isArray(c) ? c[i % c.length] : c, undefined, 16, 0.4, 1); };
const puffs = (fx, p, n, size, c0 = 0xffffff, c1 = 0xfff0e6) => { for (let i = 0; i < n; i++) fx.lit.spawn(p.x + rand(-size, size), p.y + rand(0.2, size), p.z + rand(-size, size), rand(-1.5, 1.5), rand(0.6, 2), rand(-1.5, 1.5), rand(0.5, 1), size * 0.5, size * 1.2, c0, c1, -0.3, 2); };
const arcs = (fx, p, n, c, r = 1.6) => { for (let i = 0; i < n; i++) fx.beam(p.x, p.y, p.z, p.x + rand(-r, r), p.y + rand(-0.6, 1), p.z + rand(-r, r), c, 0.08, 0.09, 3); };

export const WFX = {
  // Pepper grinder / autocannon
  w_auto: { impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 2, 0xffd36b, 8); else bits(g.fx, p, 2, 0x3a2a22, 2, 0.8, 0.06); } },
  // Toothpick gun / needler: needles stay stuck where they land for a moment
  w_needle: { impact(g, p) { g.fx.lit.spawn(p.x, p.y, p.z, 0, 0, 0, 2.2, 0.07, 0.07, hz() ? 0x9aa3b2 : 0xe8c890, undefined, 0, 0); tone(g, 'square', 2400 + rand(600), 1800, 0.02, 0.025); } },
  // Salt shaker / burst rifle
  w_burst: { impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 4, 0xffffff, 10); else bits(g.fx, p, 4, 0xffffff, 3, 1.0, 0.05); tone(g, 'triangle', 1500, 900, 0.03, 0.05); } },
  // Pea shooter / marksman
  w_pea: {
    muzzle(g, x, y, z, ang) { g.fx.ring(x, z, 0.1, 0.7, 0.14, hz() ? 0xffffff : 0xb8ff7a, 1.6, y); },
    impact(g, p) { if (hz()) { g.fx.sparks(p.x, p.y, p.z, 5, 0xb8ff7a, 12); } else { bits(g.fx, p, 3, [0x8fd05a, 0x6fb04a], 3, 0.9, 0.08); g.fx.decal(p.x, p.z, 0.3, 0x8fd05a); } tone(g, 'sine', 700, 1500, 0.05, 0.07); },
  },
  // Popcorn popper / flak: every pellet pops
  w_flak: {
    muzzle(g, x, y, z, ang) { for (let i = 0; i < 6; i++) { const a = ang + rand(-0.5, 0.5); g.fx.glow.spawn(x, y, z, Math.sin(a) * rand(8, 16), rand(-1, 2), Math.cos(a) * rand(8, 16), 0.1, 0.2, 0.04, 0xffffff, hz() ? 0xff7a1a : 0xfff0a0, 0, 0, 0, 2.2); } },
    impact(g, p) { if (hz()) { g.fx.sparks(p.x, p.y, p.z, 5, 0xffb04a, 11); bits(g.fx, p, 1, 0x1c1c20, 4, 1.4, 0.09); } else { g.fx.ball(p.x, p.y, p.z, 0.36, 0.12, 0xffffff, 0xfff0c0, 1.3); bits(g.fx, p, 1, 0xfffbe8, 3, 1.8, 0.2); tone(g, 'sine', 900 + rand(500), 1500, 0.035, 0.06); } },
  },
  // Cheese grater / scattergun
  w_grater: { impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 3, 0xffd060, 9); else bits(g.fx, p, 2, [0xf5b82e, 0xffe08a], 3, 1.6, 0.07); } },
  // Egg beater / rotary
  w_chain: { impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 2, 0xfff09a, 9); else if (Math.random() < 0.5) bits(g.fx, p, 1, 0xfff6c8, 2, 0.8, 0.07); } },
  // Rolling pin / HE cannon: a wall of flour, or a hard black concussion
  w_cannon: {
    muzzle(g, x, y, z, ang) { g.fx.ring(x, z, 0.3, 2.6, 0.22, hz() ? 0xffb060 : 0xffffff, 1.8, y); },
    impact(g, p) { if (hz()) { g.fx.ring(p.x, p.z, 0.5, 5, 0.5, 0x2a1a14, 1.0, 0.06); arcs(g.fx, p, 2, 0xffb060, 2); } else { puffs(g.fx, p, 9, 1.1); g.fx.decal(p.x, p.z, 1.6, 0xfff8ec); } tone(g, 'sine', 70, 30, 0.3, 0.3); },
  },
  // Dumpling tosser / grenade launcher
  w_grenade: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.2, 1.2, 0.16, 0xffffff, 1.4, y); tone(g, 'sine', 240, 110, 0.09, 0.2); },
    impact(g, p) { if (hz()) bits(g.fx, p, 5, 0x1c1c20, 6, 1.6, 0.1); else { puffs(g.fx, p, 5, 0.7); bits(g.fx, p, 4, [0xfbf4e6, 0x8a4a2c, 0x7fc24a], 4, 1.6, 0.12); } },
  },
  // Egg launcher / cluster gun: a yolk splat, or a ring of secondary bursts
  w_egg: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.3, 2.0, 0.2, 0xffffff, 1.6, y); },
    impact(g, p) {
      if (hz()) { for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + rand(0.5), d = rand(2, 3.6); g.fx.explosion(p.x + Math.cos(a) * d, 0.5, p.z + Math.sin(a) * d, 1.2, { noDebris: true, shake: 0.3 }); } noise(g, 0.3, 0.3, { t: 0.08, f0: 2000, f1: 200 }); }
      else { g.fx.decal(p.x, p.z, 2.3, 0xfffdf4); g.fx.decal(p.x + rand(-0.3, 0.3), p.z + rand(-0.3, 0.3), 1.2, 0xffc21a); bits(g.fx, p, 8, [0xfffdf4, 0xffc21a, 0xf6ecd8], 6, 1.8, 0.14); tone(g, 'sine', 500, 180, 0.12, 0.2); }
    },
  },
  // Hot honey / plasma: sticks and drips, or burns and arcs
  w_plasma: {
    impact(g, p) {
      if (hz()) { g.fx.decal(p.x, p.z, 1.4, 0x0c2a10); arcs(g.fx, p, 4, 0x8dff6a, 2.2); g.fx.burn(p.x, 0.3, p.z, 0.5, 1.2); }
      else { g.fx.decal(p.x, p.z, 1.5, 0xf2a81e); g.fx.decal(p.x + rand(-1, 1), p.z + rand(-1, 1), 0.5, 0xf2a81e); for (let i = 0; i < 7; i++) g.fx.lit.spawn(p.x + rand(-0.8, 0.8), p.y + rand(0, 0.8), p.z + rand(-0.8, 0.8), 0, rand(-0.4, 0.6), 0, rand(1.2, 2.2), 0.16, 0.08, 0xffc84a, 0xe89a1a, 2.5, 0.5, 1); tone(g, 'sine', 300, 120, 0.18, 0.16); }
    },
  },
  // Missiles
  w_micro: { muzzle(g, x, y, z, ang) { g.fx.smoke(x - Math.sin(ang) * 0.8, y, z - Math.cos(ang) * 0.8, 2, 0.4); }, impact(g, p) { if (!hz()) g.fx._confetti(p.x, p.y, p.z, 5, 5); } },
  w_hive: { muzzle(g, x, y, z, ang) { g.fx.smoke(x - Math.sin(ang) * 0.8, y, z - Math.cos(ang) * 0.8, 2, 0.4); }, impact(g, p) { if (!hz()) g.fx._confetti(p.x, p.y, p.z, 3, 4); else g.fx.sparks(p.x, p.y, p.z, 4, 0xffc0e0, 8); } },
  w_rocket: {
    muzzle(g, x, y, z, ang) { for (let i = 0; i < 8; i++) g.fx.lit.spawn(x - Math.sin(ang) * 1.6, y, z - Math.cos(ang) * 1.6, -Math.sin(ang) * rand(3, 9) + rand(-1, 1), rand(0, 1.5), -Math.cos(ang) * rand(3, 9) + rand(-1, 1), rand(0.4, 0.9), 0.3, 0.9, hz() ? 0x3a383e : 0xffffff, hz() ? 0x121114 : 0xfff0e6, -0.2, 2); g.fx.shake(0.12); noise(g, 0.3, 0.3, { type: 'bandpass', f0: 300, f1: 1800, q: 1 }); },
    impact(g, p) { if (hz()) { g.fx.ring(p.x, p.z, 0.5, 5.4, 0.5, 0x2a1a14, 1.0, 0.06); g.fx.burn(p.x, 0.3, p.z, 1.0, 2.5); } else { g.fx._confetti(p.x, p.y, p.z, 14, 8); g.fx.decal(p.x, p.z, 1.2, 0xf2c14e); g.fx.decal(p.x + 0.5, p.z + 0.3, 0.7, 0xd8442f); } },
  },
  // Rails leave a mark along their whole path
  w_rail: {
    scar(g, ax, az, bx, bz, y) {
      g.fx.beam(ax, y, az, bx, y, bz, hz() ? 0xb9a2ff : 0xc8a078, 0.09, 1.3, hz() ? 1.6 : 1.0);
      const d = Math.hypot(bx - ax, bz - az), n = Math.floor(d / 2.4);
      for (let i = 1; i <= n; i++) { const k = i / (n + 1), x = ax + (bx - ax) * k, z = az + (bz - az) * k; g.fx.decal(x, z, 0.34, hz() ? 0x140a1c : 0x5a3a26); if (hz()) g.fx.sparks(x, 0.3, z, 2, 0xb9a2ff, 4); else g.fx.lit.spawn(x, 0.4, z, rand(-0.3, 0.3), rand(0.8, 1.6), rand(-0.3, 0.3), rand(0.6, 1.2), 0.2, 0.6, 0xffffff, 0xf0e4d8, -0.3, 1.5); }
    },
  },
  w_pop: {
    scar(g, ax, az, bx, bz, y) {
      g.fx.beam(ax, y, az, bx, y, bz, hz() ? 0x7ae8ff : 0xbfefff, 0.06, 0.7, 1.4);
      const d = Math.hypot(bx - ax, bz - az), n = Math.floor(d / 1.6);
      if (!hz()) for (let i = 1; i <= n; i++) { const k = i / (n + 1); g.fx.glow.spawn(ax + (bx - ax) * k, y + rand(-0.2, 0.2), az + (bz - az) * k, rand(-0.3, 0.3), rand(0.6, 1.6), rand(-0.3, 0.3), rand(0.4, 0.9), 0.14, 0.04, 0xffffff, 0xbfefff, -0.4, 0.4, 0, 1.5); }
    },
  },
  // Beams
  w_laser: { beam(g, m, ex, ez) { if (hz()) return; for (let i = 0; i < 2; i++) { const k = Math.random(); g.fx.glow.spawn(m.x + (ex - m.x) * k, m.y + rand(-0.15, 0.15), m.z + (ez - m.z) * k, rand(-0.4, 0.4), rand(0.6, 1.8), rand(-0.4, 0.4), rand(0.3, 0.7), 0.13, 0.04, 0xffffff, 0x9ae8ff, -0.5, 0.4, 0, 1.6); } } },
  w_honey: { beam(g, m, ex, ez) { const k = Math.random(); if (hz()) g.fx.sparks(ex, m.y, ez, 2, 0xffc84a, 9); else g.fx.lit.spawn(m.x + (ex - m.x) * k, m.y - 0.1, m.z + (ez - m.z) * k, 0, -0.4, 0, rand(0.6, 1.1), 0.12, 0.06, 0xffc84a, 0xe89a1a, 7, 0, 1); } },
  w_tesla: {
    beam(g, m, ex, ez) {
      const c = hz() ? 0x9dff5a : 0xc8ff9a;
      for (let i = 0; i < 2; i++) { const mx = (m.x + ex) / 2 + rand(-1.2, 1.2), mz = (m.z + ez) / 2 + rand(-1.2, 1.2), my = m.y + rand(-0.5, 0.8); g.fx.beam(m.x, m.y, m.z, mx, my, mz, c, 0.07, 0.07, 3); g.fx.beam(mx, my, mz, ex, m.y, ez, c, 0.07, 0.07, 3); }
      arcs(g.fx, { x: ex, y: m.y, z: ez }, 1, c, 1.6);
    },
  },
  // Flame
  w_chili: { },
  // Melee
  w_whisk: { swing(g, x, y, z, ang) { const p = { x: x + Math.sin(ang) * 2.4, y, z: z + Math.cos(ang) * 2.4 }; if (hz()) g.fx.sparks(p.x, p.y, p.z, 6, 0xffffff, 10); else bits(g.fx, p, 5, 0xffffff, 5, 1.2, 0.12); } },
  w_lance: { swing(g, x, y, z, ang) { const p = { x: x + Math.sin(ang) * 3, y, z: z + Math.cos(ang) * 3 }; g.fx.ring(p.x, p.z, 0.2, 1.8, 0.18, hz() ? 0xffb060 : 0xffd27a, 2, y); g.fx.shake(0.12); tone(g, 'square', 120, 50, 0.1, 0.2); } },
  w_blade: { swing(g, x, y, z, ang) { if (!hz()) { const p = { x: x + Math.sin(ang) * 3, y, z: z + Math.cos(ang) * 3 }; bits(g.fx, p, 3, 0xffe37a, 4, 1.0, 0.1); } } },
};

export const wfx = (id, hook, ...a) => { const w = WFX[id]; if (w && w[hook]) w[hook](...a); };
