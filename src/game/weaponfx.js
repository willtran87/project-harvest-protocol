// @ts-check
// Per-weapon identity: what a shot looks and sounds like when it leaves the barrel and when it lands.
// Each entry may define muzzle(g, x, y, z, ang), impact(g, p), beam(g, m, ex, ez) and scar(g, ax, az, bx, bz).
import { Theme } from '../core/theme.js';
import { rand } from '../core/util.js';

const hz = () => Theme.idx === 1;
const tone = (g, ...a) => { if (g.audio.ctx && g.audio.vol > 0 && g.audio.fxVol > 0) g.audio.tone(...a); };
const noise = (g, ...a) => { if (g.audio.ctx && g.audio.vol > 0 && g.audio.fxVol > 0) g.audio.noise(...a); };
const bits = (fx, p, n, c, sp = 4, life = 1.4, size = 0.1) => { for (let i = 0; i < n; i++) fx.lit.spawn(p.x, p.y, p.z, rand(-sp, sp), rand(2, 6), rand(-sp, sp), life * rand(0.7, 1.2), size, size, Array.isArray(c) ? c[i % c.length] : c, undefined, 16, 0.4, 1); };
const puffs = (fx, p, n, size, c0 = 0xffffff, c1 = 0xfff0e6) => { for (let i = 0; i < n; i++) fx.lit.spawn(p.x + rand(-size, size), p.y + rand(0.2, size), p.z + rand(-size, size), rand(-1.5, 1.5), rand(0.6, 2), rand(-1.5, 1.5), rand(0.5, 1), size * 0.5, size * 1.2, c0, c1, -0.3, 2); };
const arcs = (fx, p, n, c, r = 1.6) => { for (let i = 0; i < n; i++) fx.beam(p.x, p.y, p.z, p.x + rand(-r, r), p.y + rand(-0.6, 1), p.z + rand(-r, r), c, 0.08, 0.09, 3); };

// Market beams, each its own width and colour (player.js laser branch): w = width, wob = how much it wobbles, k = brightness
// (less = less bloom), c = market colour. The particles along each are the weapon's `beam` hook below.
export const BEAM = {
  w_laser: { w: 0.17, wob: 0.35, k: 2.2, c: 0x7ae8ff },  // soda jet: a wobbling fizzy jet
  w_honey: { w: 0.3, wob: 0.08, k: 1.4, c: 0xf2a81e },   // honey dipper: thick amber
  w_snow: { w: 0.08, wob: 0.15, k: 1.15, c: 0xd8f4ff },  // snow cone: a fine pale spray
  w_tesla: { w: 0.07, wob: 0.6, k: 1.8, c: 0x4fb82a },   // wasabi arc: deeper green lightning
  w_straw: { w: 0.12, wob: 0.1, k: 1.5, c: 0xff8aa8 },   // bendy straw: a pink straw of juice
  w_prism: { w: 0.16, wob: 0.18, k: 1.7, c: 0xff9ae8 },  // rock candy: refracting spectrum beam
  w_brule: { w: 0.24, wob: 0.12, k: 1.55, c: 0xffb84a }, // glaze torch: caramelizing sear jet
  w_spool: { w: 0.22, wob: 0.28, k: 1.6, c: 0xff9ad8 },  // cotton-candy spool: fluffy pink spun-sugar ribbon
};
// Instant (rail) weapons, each its own flash (player.js rail branch): core = [width, life] of the white core (war only: the
// market has no white core), body = [width, life] of the coloured streak, fc = its market colour, ring = muzzle ring size, shake.
export const RAIL = {
  w_rail: { core: [0.34, 0.2], body: [0.7, 0.34], fc: 0x6a3a1c, ring: 2.4, shake: 0.3 },  // railgun / espresso: a brown streak
  w_pop: { core: [0.14, 0.12], body: [0.34, 0.22], fc: 0xbfefff, ring: 1.2, shake: 0.1 }, // marksman / soda pop: a thin bubble streak
  w_cleaver: { core: [0.2, 0.1], body: [0.55, 0.16], fc: 0xffe08a, ring: 1.6, shake: 0.18 }, // column cleaver / taco cleaver: a short wide slash
  w_skewer: { core: [0.1, 0.12], body: [0.24, 0.2], fc: 0xe8c890, ring: 1.4, shake: 0.16 }, // the harpoon: a line behind the skewer
  w_cracker: { core: [0.1, 0.1], body: [0.22, 0.16], fc: 0xd89a4a, ring: 1.2, shake: 0.12 },
  w_omakase: { core: [0.08, 0.1], body: [0.18, 0.16], fc: 0xff8a6a, ring: 1.0, shake: 0.12 },
  w_iceberg: { core: [0.14, 0.14], body: [0.34, 0.24], fc: 0xbfefff, ring: 1.5, shake: 0.16 },
  w_pinball: { core: [0.14, 0.12], body: [0.3, 0.2], fc: 0xd8dce4, ring: 1.3, shake: 0.14 },
  w_gauss: { core: [0.2, 0.16], body: [0.42, 0.26], fc: 0x9a4a24, ring: 1.7, shake: 0.2 },
  w_ribbon: { core: [0.16, 0.18], body: [0.46, 0.3], fc: 0xf5d08a, ring: 1.6, shake: 0.18 },
};
// Blade swings (player.melee's slash arc): market c = colour, w = width, k = brightness, core = keep the white core; war
// warSparks = the arc is a ring of sparks instead of a streak (the saw).
export const SWING = {
  w_whisk: { c: 0xffc830, w: 0.44, k: 1.3, core: false, warSparks: true }, // golden outward whip slashes / saw arcs
  w_blade: { c: 0xffd84a, w: 0.55, k: 1.4, core: false },                   // a smear of butter
  w_lance: { c: 0xffd27a, w: 0.3, k: 1.5, core: false },
  w_poke: { c: 0xff7a5a, w: 0.35, k: 1.5, core: false },
  w_cleaver: { c: 0xffe08a, w: 0.5, k: 1.45, core: false },
  w_tender: { c: 0xf5c86a, w: 0.62, k: 1.45, core: false },
  w_lash: { c: 0xfff2c0, w: 0.34, k: 1.45, core: false },
  w_slicer: { c: 0xa8e870, w: 0.36, k: 1.35, core: false },
};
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
  // Hot honey / plasma: glossy amber globules with honeycomb glints & sticky drips, or contained emerald-plasma arcs
  w_plasma: {
    muzzle(g, x, y, z, ang) {
      const sx = Math.sin(ang), sz = Math.cos(ang);
      g.fx.ring(x, z, 0.14, 0.95, 0.15, hz() ? 0x8dff6a : 0xffcf48, 1.75, y);
      if (g.fx.spr) {
        for (let i = 0; i < 3; i++) {
          g.fx.spr(hz() ? 'zap' : (i === 0 ? 'hex' : 'honey_drip'), x + sx * 0.25, y, z + sz * 0.25, sx * rand(2.5, 6) + rand(-1, 1), rand(-0.3, 1.4), sz * rand(2.5, 6) + rand(-1, 1), 0.36, 0.18, 0.06, 0xfff4b0, hz() ? 0x8dff6a : 0xf2a010, hz() ? 2 : 11, 0.8, { bounce: 1, along: i ? 1 : 0, keep: 1, k: hz() ? 2.4 : 1.45 });
        }
      }
    },
    flight(g, p) {
      if (!g.fx.spr || Math.random() > 0.38) return;
      if (hz()) g.fx.spr('zap', p.x + rand(-0.18, 0.18), p.y + rand(-0.15, 0.15), p.z + rand(-0.18, 0.18), rand(-1.2, 1.2), rand(-0.6, 1), rand(-1.2, 1.2), 0.18, 0.16, 0.04, 0xffffff, 0x8dff6a, 0, 1, { keep: 1, k: 2.3 });
      else g.fx.spr(Math.random() < 0.3 ? 'hex' : 'honey_drip', p.x + rand(-0.14, 0.14), p.y - 0.06, p.z + rand(-0.14, 0.14), rand(-0.3, 0.3), -0.5, rand(-0.3, 0.3), 0.55, 0.16, 0.06, 0xfff2a8, 0xf2a012, 10, 0.4, { bounce: 1, along: 1, keep: 1, k: 1.4 });
    },
    impact(g, p) {
      if (hz()) { g.fx.decal(p.x, p.z, 1.45, 0x0c2a10); arcs(g.fx, p, 4, 0x8dff6a, 2.2); g.fx.burn(p.x, 0.3, p.z, 0.5, 1.2); }
      else {
        g.fx.decal(p.x, p.z, 1.55, 0xd9860b); g.fx.decal(p.x + 0.25, p.z - 0.2, 0.72, 0xffcf48);
        for (let i = 0; i < 3; i++) g.fx.decal(p.x + rand(-1.1, 1.1), p.z + rand(-1.1, 1.1), rand(0.28, 0.52), 0xf2a81e);
        if (g.fx.burst) {
          g.fx.burst('honey_drip', p.x, p.y + 0.15, p.z, 7, [0xfff2a8, 0xf5a618, 0xd97a08], { speed: 4.5, up: 4.2, life: 0.85, size: 0.22, grav: 13, bounce: 1, along: 1, keep: 1, k: 1.45 });
          g.fx.burst('hex', p.x, p.y + 0.35, p.z, 3, [0xfff6be, 0xffcf48], { speed: 2.2, up: 2.2, life: 0.55, size: 0.18, grav: -0.4, keep: 1, k: 1.55 });
        }
        tone(g, 'sine', 300, 120, 0.18, 0.16);
      }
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
      if (!hz()) puffs(g.fx, { x: bx, y, z: bz }, 5, 0.7, 0xf2d8a8, 0xc89a68); // a puff of crema where the espresso lands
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
  w_laser: {
    beam(g, m, ex, ez) {
      if (hz()) { if (Math.random() < 0.55) g.fx.sparks(ex, m.y, ez, 2, 0x5ff5ff, 9); return; }
      for (let i = 0; i < 2; i++) { const k = Math.random(); g.fx.glow.spawn(m.x + (ex - m.x) * k, m.y + rand(-0.15, 0.15), m.z + (ez - m.z) * k, rand(-0.4, 0.4), rand(0.6, 1.8), rand(-0.4, 0.4), rand(0.3, 0.7), 0.13, 0.04, 0xffffff, 0x9ae8ff, -0.5, 0.4, 0, 1.6); }
    },
  },
  w_honey: {
    beam(g, m, ex, ez) {
      if (hz()) { g.fx.sparks(ex, m.y, ez, 2, 0xffc84a, 9); return; }
      const q = Math.random();
      if (g.fx.spr) {
        g.fx.spr('honey_drip', m.x + (ex - m.x) * q, m.y - 0.15, m.z + (ez - m.z) * q, 0, -0.6, 0, rand(0.5, 0.9), 0.18, 0.07, 0xfff2a8, 0xf2a81e, 10, 0.3, { bounce: 1, along: 1, keep: 1, k: 1.4 });
        if (Math.random() < 0.35) g.fx.spr('hex', ex + rand(-0.25, 0.25), m.y + 0.15, ez + rand(-0.25, 0.25), rand(-0.5, 0.5), rand(0.5, 1.4), rand(-0.5, 0.5), 0.4, 0.16, 0.05, 0xfff6be, 0xf2a81e, -0.3, 1, { keep: 1, k: 1.5 });
      }
    },
  },
  w_tesla: {
    beam(g, m, ex, ez) {
      const c = hz() ? 0x9dff5a : 0x4fb82a; // (market: a deeper wasabi green)
      arcs(g.fx, { x: ex, y: m.y, z: ez }, 2, c, 1.6);
      if (!hz() && Math.random() < 0.3) puffs(g.fx, { x: ex, y: m.y, z: ez }, 3, 0.5, 0xffffff, 0xe8f8d8); // a sneeze
    },
  },
  // Flame
  w_flame: {
    muzzle(g, x, y, z, ang) { if (Math.random() < 0.35 && g.fx.spr) g.fx.spr(hz() ? 'flame_lick' : 'honey_drip', x + Math.sin(ang) * 0.4, y, z + Math.cos(ang) * 0.4, Math.sin(ang) * 4, rand(0.4, 1.4), Math.cos(ang) * 4, 0.35, 0.16, 0.06, 0xffffff, hz() ? 0xff6a1a : 0xe8442a, 9, 0.8, { bounce: 1, along: 1 }); },
    impact(g, p) { if (!hz() && Math.random() < 0.3) g.fx.decal(p.x, p.z, 0.38, 0xc8301e); },
  },
  w_curry: {
    muzzle(g, x, y, z, ang) { if (Math.random() < 0.35 && g.fx.spr) g.fx.spr('honey_drip', x + Math.sin(ang) * 0.4, y, z + Math.cos(ang) * 0.4, Math.sin(ang) * 3.5, rand(0.4, 1.2), Math.cos(ang) * 3.5, 0.4, 0.18, 0.07, 0xfff0a8, 0xe8a020, 10, 0.7, { bounce: 1, along: 1 }); },
    impact(g, p) { if (!hz() && Math.random() < 0.35) g.fx.decal(p.x, p.z, 0.45, 0xd88a1a); },
  },
  w_chili: { // the vent (its flames are combat.js FLAME): a smoking fireball (war) / a hot red chili that bursts into flecks (market)
    flight(g, p) { if (Math.random() < 0.5) g.fx.lit.spawn(p.x, p.y + 0.2, p.z, rand(-0.4, 0.4), rand(0.6, 1.6), rand(-0.4, 0.4), rand(0.5, 0.9), 0.2, 0.55, hz() ? 0x2a282e : 0xffffff, hz() ? 0x121114 : 0xfff0e6, -0.3, 1.4); },
    impact(g, p) { if (hz()) { g.fx.burn(p.x, 0.3, p.z, 1.2, 2.2); for (let i = 0; i < 6; i++) g.fx.lit.spawn(p.x, p.y, p.z, rand(-2, 2), rand(1, 3), rand(-2, 2), rand(0.8, 1.4), 0.3, 0.9, 0x2a282e, 0x121114, -0.3, 1.4); } else { bits(g.fx, p, 10, [0xd8442f, 0x7fc24a, 0xff6a3a], 6, 1.4, 0.1); puffs(g.fx, p, 4, 0.9, 0xffffff, 0xffe0d0); } },
  },
  // Melee
  w_whisk: { swing(g, x, y, z, ang) { for (let i = 0; i < 4; i++) { const a = ang + i * 1.57 + rand(-0.24, 0.24), sx = Math.sin(a), cz = Math.cos(a); if (hz()) g.fx.sparks(x + sx * 1.3, y, z + cz * 1.3, 2, 0xffd84a, 11, sx, cz); else bits(g.fx, { x: x + sx * 1.6, y, z: z + cz * 1.6 }, 1, [0xffd84a, 0xfff0a0], 5, 0.65, 0.09); } } },
  w_lance: { swing(g, x, y, z, ang) { const p = { x: x + Math.sin(ang) * 3, y, z: z + Math.cos(ang) * 3 }; const tx = x + Math.sin(ang) * 4.2, tz = z + Math.cos(ang) * 4.2; g.fx.beam(x, y, z, tx, y, tz, hz() ? 0xffb060 : 0xe8c890, 0.34, 0.16, hz() ? 2.4 : 1.4); g.fx.beam(x, y, z, tx, y, tz, 0xffffff, 0.1, 0.1, hz() ? 3 : 1.6); g.fx.ring(p.x, p.z, 0.2, 1.8, 0.18, hz() ? 0xffb060 : 0xffd27a, 2, y); g.fx.shake(0.12); tone(g, 'square', 120, 50, 0.1, 0.2); } },
  w_blade: { swing(g, x, y, z, ang) { if (!hz()) { const p = { x: x + Math.sin(ang) * 3, y, z: z + Math.cos(ang) * 3 }; bits(g.fx, p, 3, 0xffe37a, 4, 1.0, 0.1); } } },
  w_poke: {
    swing(g, x, y, z, ang) { const tx = x + Math.sin(ang) * 3.1, tz = z + Math.cos(ang) * 3.1; g.fx.ring(tx, tz, 0.1, 0.75, 0.11, hz() ? 0xff9a7a : 0xffffff, 1.8, y); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 4, 0xff9a7a, 9); else bits(g.fx, p, 3, [0xff8a6a, 0x8fd05a], 3.5, 0.9, 0.08); },
  },
  w_cleaver: {
    swing(g, x, y, z, ang) { const tx = x + Math.sin(ang) * 3.4, tz = z + Math.cos(ang) * 3.4; g.fx.ring(tx, tz, 0.2, 1.6, 0.15, hz() ? 0xffe08a : 0xffffff, 1.9, y); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 6, 0xffe08a, 10); else bits(g.fx, p, 5, [0xd8442f, 0xffe08a, 0x8fd05a], 4.5, 1.1, 0.1); },
  },
};

Object.assign(WFX, {
  w_gravy: {
    muzzle(g, x, y, z, ang) { for (let i = 0; i < 5; i++) g.fx.lit.spawn(x, y, z, Math.sin(ang) * rand(3, 7) + rand(-1, 1), rand(0, 2), Math.cos(ang) * rand(3, 7) + rand(-1, 1), rand(0.3, 0.6), 0.14, 0.06, hz() ? 0xdff6ff : 0xb07a3a, hz() ? 0x7ae8ff : 0x7a4c22, 12, 0.2, 1); },
    impact(g, p) { if (hz()) { arcs(g.fx, p, 3, 0x7ae8ff, 2); g.fx.ring(p.x, p.z, 0.3, 3.2, 0.3, 0xdff6ff, 2, 0.2); puffs(g.fx, p, 5, 0.8, 0xffffff, 0xbfefff); } else { bits(g.fx, p, 9, [0xb07a3a, 0x7a4c22, 0xd09a54], 5, 1.4, 0.14); tone(g, 'sine', 260, 90, 0.2, 0.18); } },
  },
  w_boomer: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.2, 1.4, 0.16, hz() ? 0x7ae8ff : 0xffe6a0, 1.6, y); tone(g, 'triangle', 500, 900, 0.12, 0.1); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 6, 0x7ae8ff, 10); else bits(g.fx, p, 4, [0xf2c070, 0xffe6a0, 0xd89a4a], 4, 1.2, 0.08); },
  },
  w_skewer: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.2, 1.8, 0.14, 0xffffff, 1.8, y); },
    impact(g, p) { g.fx.ring(p.x, p.z, 0.2, 1.4, 0.18, hz() ? 0xffb060 : 0xffffff, 1.6, p.y); if (hz()) g.fx.sparks(p.x, p.y, p.z, 7, 0xffd27a, 12); else bits(g.fx, p, 3, [0xd8442f, 0x7fc24a, 0x8a4a2c], 4, 1.4, 0.12); tone(g, 'square', 180, 70, 0.07, 0.14); },
  },
  // Soda fizz / shock carbine: a shaken-can spray of little bubbles (market), crackling charges (war)
  w_fizz: {
    muzzle(g, x, y, z, ang) {
      const s = Math.sin(ang), c = Math.cos(ang);
      if (hz()) { g.fx.beam(x, y, z, x + s * rand(0.6, 1.2) + rand(-0.3, 0.3), y + rand(-0.3, 0.3), z + c * rand(0.6, 1.2) + rand(-0.3, 0.3), 0x9ae8ff, 0.05, 0.06, 3); if (Math.random() < 0.5) tone(g, 'square', 2200 + rand(1600), 900, 0.025, 0.02); }
      else { for (let i = 0; i < 3; i++) g.fx.glow.spawn(x, y, z, s * rand(3, 7) + rand(-1, 1), rand(0.5, 2), c * rand(3, 7) + rand(-1, 1), rand(0.25, 0.5), rand(0.05, 0.09), 0.02, 0xffffff, 0xbfefff, -0.6, 0.4, 0, 1.6); noise(g, 0.05, 0.03, { type: 'highpass', f0: 5000 + rand(2000) }); }
    },
    flight(g, p) { // a little cluster that keeps fizzing as it goes; a charge that keeps crackling
      if (Math.random() > 0.45) return;
      if (hz()) g.fx.beam(p.x + rand(-0.25, 0.25), p.y + rand(-0.2, 0.2), p.z + rand(-0.25, 0.25), p.x + rand(-0.45, 0.45), p.y + rand(-0.3, 0.3), p.z + rand(-0.45, 0.45), 0x9ae8ff, 0.04, 0.05, 3);
      else g.fx.glow.spawn(p.x + rand(-0.2, 0.2), p.y + rand(-0.15, 0.15), p.z + rand(-0.2, 0.2), 0, rand(0.3, 1), 0, rand(0.2, 0.4), rand(0.04, 0.08), 0.02, 0xffffff, 0xdff6ff, -0.5, 0.5, 0, 1.6);
    },
    impact(g, p) { if (hz()) arcs(g.fx, p, 2, 0x7ae8ff, 1.3); else if ((g.fx.ring(p.x, p.z, 0.1, 0.75, 0.14, 0xffffff, 1.4, p.y), true)) for (let i = 0; i < 3; i++) g.fx.glow.spawn(p.x + rand(-0.3, 0.3), p.y, p.z + rand(-0.3, 0.3), rand(-0.5, 0.5), rand(1, 2.6), rand(-0.5, 0.5), rand(0.4, 0.8), 0.12, 0.03, 0xffffff, 0xbfefff, -0.5, 0.3, 0, 1.6); tone(g, 'sine', 1600 + rand(600), 2400, 0.03, 0.03); },
  },
  w_fondue: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.3, 2.2, 0.2, hz() ? 0xff7a2a : 0xffe08a, 1.8, y); tone(g, 'sine', 200, 90, 0.12, 0.2); },
    impact(g, p) { if (hz()) { g.fx.burn(p.x, 0.3, p.z, 1.2, 3); g.fx.ring(p.x, p.z, 0.5, 4, 0.4, 0xff5a1a, 2, 0.2); } else { bits(g.fx, p, 12, [0xffc21a, 0xffe08a, 0xf5b82e], 6, 1.8, 0.14); for (let i = 0; i < 6; i++) g.fx.lit.spawn(p.x + rand(-1.4, 1.4), rand(0.4, 1.6), p.z + rand(-1.4, 1.4), 0, -0.3, 0, rand(1, 1.8), 0.14, 0.08, 0xffd84a, 0xf5b82e, 3, 0.4, 1); } },
  },
});

Object.assign(WFX, {
  w_gumball: { impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 5, 0xff7ab0, 10); else { bits(g.fx, p, 4, [0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a], 4, 1.4, 0.1); g.fx.ball(p.x, p.y, p.z, 0.4, 0.12, 0xffffff, 0xffc0dc, 1.2); } tone(g, 'sine', 700 + rand(500), 300, 0.05, 0.06); } },
  w_vortex: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 1.4, 0.2, 0.2, 0xc48aff, 2, y); tone(g, 'sine', 90, 300, 0.2, 0.2); },
    impact(g, p) { g.fx.ring(p.x, p.z, 5.5, 0.4, 0.5, 0xc48aff, 2.4, 0.6); g.fx.ring(p.x, p.z, 4, 0.4, 0.7, 0xffffff, 1.6, 1.2); g.fx.light(p.x, 2, p.z, 0xc48aff, 18, 0.5); arcs(g.fx, p, 4, 0xc48aff, 3); tone(g, 'sawtooth', 220, 40, 0.5, 0.16); },
  },
  w_popcandy: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.3, 2, 0.18, 0xffffff, 1.6, y); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 4, 0xffb060, 9); else { bits(g.fx, p, 3, [0xff5a7a, 0x6fd0ff, 0xffd84a, 0x8dff6a], 3, 1.2, 0.07); tone(g, 'square', 1200 + rand(900), 600, 0.025, 0.04); } },
  },
  w_straw: { beam(g, m, ex, ez) { if (hz()) g.fx.sparks(ex, m.y, ez, 2, 0xff2a4a, 6); else g.fx.lit.spawn(ex + rand(-0.3, 0.3), m.y, ez + rand(-0.3, 0.3), 0, rand(0.5, 1.5), 0, 0.5, 0.1, 0.05, 0xff8ab0, 0xff5a7a, 6, 0, 1); } },
});

Object.assign(WFX, {
  w_wok: {
    muzzle(g, x, y, z, ang) { const h = g.player.heat / g.player.heatCap; if (Math.random() < h) g.fx.fire(x + Math.sin(ang) * 0.4, y, z + Math.cos(ang) * 0.4, 1, 0.3 + h * 0.4); },
    impact(g, p) { const h = g.player.heat / g.player.heatCap; g.fx.sparks(p.x, p.y, p.z, 2 + Math.round(h * 6), hz() ? 0xff5a1a : 0xffb060, 8 + h * 6); if (h > 0.6) g.fx.fire(p.x, p.y, p.z, 1, 0.5); },
  },
  w_fortune: { impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 4, 0xffe08a, 9); else { bits(g.fx, p, 3, [0xe6ac62, 0xf2c070], 3, 1.2, 0.07); if (Math.random() < 0.25) g.fx.lit.spawn(p.x, p.y, p.z, rand(-1, 1), rand(2, 4), rand(-1, 1), 1.6, 0.2, 0.2, 0xffffff, 0xfff8e0, 5, 2, 1); } tone(g, 'triangle', 1000 + rand(400), 700, 0.03, 0.05); } },
  w_meatball: { muzzle(g, x, y, z) { g.fx.ring(x, z, 0.3, 2, 0.2, 0xffffff, 1.6, y); tone(g, 'sine', 160, 60, 0.16, 0.24); } },
  w_snow: { beam(g, m, ex, ez) { for (let i = 0; i < 2; i++) { const k = Math.random(); g.fx.glow.spawn(m.x + (ex - m.x) * k, m.y + rand(-0.2, 0.2), m.z + (ez - m.z) * k, rand(-0.3, 0.3), rand(-0.8, -0.2), rand(-0.3, 0.3), rand(0.4, 0.8), 0.1, 0.02, 0xffffff, 0xbfefff, 0, 0, 0, 1.6); } if (!hz() && Math.random() < 0.4) g.fx.decal(ex + rand(-0.4, 0.4), ez + rand(-0.4, 0.4), 0.3, 0xeaf8ff); } },
  w_tender: {
    swing(g, x, y, z, ang) { const p = { x: x + Math.sin(ang) * 2.5, y: 0.6, z: z + Math.cos(ang) * 2.5 }; if (hz()) arcs(g.fx, p, 3, 0xffb04a, 2.0); else puffs(g.fx, p, 5, 0.75, 0xffffff, 0xfff6e0); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 7, 0xffb04a, 10); else bits(g.fx, p, 6, [0xf5c86a, 0xfff8ec, 0xe6ac62], 5, 1.3, 0.11); },
  },
  w_lash: {
    swing(g, x, y, z, ang) { const sx = Math.sin(ang), cz = Math.cos(ang), tx = x + sx * 6.4, tz = z + cz * 6.4; g.fx.beam(x + sx * 1.2, y, z + cz * 1.2, tx, y, tz, hz() ? 0x7ae8ff : 0xfff2c0, 0.16, 0.14, hz() ? 2.6 : 1.4); g.fx.ring(tx, tz, 0.12, 1.1, 0.14, hz() ? 0x7ae8ff : 0xffffff, 1.9, y); },
    impact(g, p) { if (hz()) arcs(g.fx, p, 2, 0x7ae8ff, 1.4); else bits(g.fx, p, 4, [0xfff6d8, 0x8fd05a], 4, 1.1, 0.09); },
  },
  w_slicer: {
    swing(g, x, y, z, ang) { const p = { x: x + Math.sin(ang) * 2.6, y, z: z + Math.cos(ang) * 2.6 }; if (hz()) g.fx.sparks(p.x, p.y, p.z, 4, 0x8dff6a, 9); else bits(g.fx, p, 3, [0x8fd05a, 0xe8f8d8], 4, 0.9, 0.08); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 5, 0x8dff6a, 10); else bits(g.fx, p, 4, [0x8fd05a, 0xffffff], 4, 1.0, 0.09); },
  },
  w_salsa: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.15, 1.1, 0.14, hz() ? 0xff8a4a : 0xd8442f, 1.6, y); tone(g, 'triangle', 420, 180, 0.07, 0.1); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 6, 0xff8a4a, 10); else { bits(g.fx, p, 6, [0xd8442f, 0x8fd05a, 0xffe08a], 5, 1.2, 0.1); g.fx.decal(p.x, p.z, 1.1, 0xd8442f); } },
  },
  w_dimsum: {
    muzzle(g, x, y, z) { puffs(g.fx, { x, y, z }, 3, 0.45, 0xffffff, 0xfff4e0); tone(g, 'sine', 240, 120, 0.08, 0.14); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 5, 0xffb86c, 9); else { puffs(g.fx, p, 4, 0.65, 0xffffff, 0xfff6e6); bits(g.fx, p, 4, [0xfbf4e6, 0xe6c896, 0x8fd05a], 4, 1.3, 0.11); } },
  },
  w_melon: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.25, 1.8, 0.18, hz() ? 0xff5a6a : 0x4fb82a, 1.8, y); tone(g, 'sine', 150, 65, 0.14, 0.22); },
    impact(g, p) { if (hz()) { g.fx.ring(p.x, p.z, 0.5, (p.aoe || 3.4) * 1.1, 0.35, 0xff5a6a, 2, 0.2); arcs(g.fx, p, 3, 0xff8a6a, 2.2); } else { g.fx.decal(p.x, p.z, (p.aoe || 3.4) * 0.65, 0xff5a7a); bits(g.fx, p, 10, [0xff4a6a, 0x3f9a2a, 0x222622], 6, 1.5, 0.14); } tone(g, 'sine', 95, 38, 0.22, 0.26); },
  },
  w_canister: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.2, 1.3, 0.15, hz() ? 0xffb86c : 0xffffff, 1.5, y); tone(g, 'triangle', 320, 140, 0.08, 0.14); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 5, 0xffb86c, 9); else bits(g.fx, p, 5, [0x3a2a22, 0xd8442f, 0xffffff], 4, 1.2, 0.08); },
  },
  w_bunker: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.24, 1.8, 0.18, hz() ? 0xff8a3a : 0x6fd0ff, 1.8, y); tone(g, 'sawtooth', 180, 70, 0.12, 0.18); },
    impact(g, p) { if (hz()) { g.fx.sparks(p.x, p.y, p.z, 8, 0xff8a3a, 12); g.fx.ring(p.x, p.z, 0.3, 3.2, 0.3, 0xff8a3a, 2, 0.2); } else bits(g.fx, p, 8, [0xff5a7a, 0x6fd0ff, 0xffd84a, 0x8dff6a], 6, 1.4, 0.12); },
  },
  w_siegegun: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.35, 3.2, 0.24, hz() ? 0xffb060 : 0xffffff, 2.2, y); puffs(g.fx, { x, y, z }, 6, 0.9); },
    impact(g, p) { if (hz()) { g.fx.ring(p.x, p.z, 0.6, 5.8, 0.45, 0xffb060, 2, 0.1); arcs(g.fx, p, 3, 0xffb060, 2.6); } else { puffs(g.fx, p, 10, 1.3); g.fx.decal(p.x, p.z, 2.0, 0xfff8ec); } tone(g, 'sine', 65, 26, 0.32, 0.32); },
  },
  w_taro: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.2, 1.4, 0.16, 0xc48aff, 1.8, y); },
    impact(g, p) { arcs(g.fx, p, 3, 0xc48aff, 2.0); if (!hz()) bits(g.fx, p, 6, [0xb47ae8, 0x2a1a38, 0xf2e4ff], 4, 1.3, 0.11); },
  },
  w_custard: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.25, 1.8, 0.2, 0xffe066, 1.9, y); },
    impact(g, p) { g.fx.ring(p.x, p.z, 0.4, (p.aoe || 2.8) * 1.15, 0.35, 0xffc84a, 2, 0.2); if (!hz()) g.fx.decal(p.x, p.z, (p.aoe || 2.8) * 0.6, 0xffe066); },
  },
  w_taffy: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.18, 1.2, 0.14, hz() ? 0x7ae8ff : 0xff8ac4, 1.6, y); },
    impact(g, p) { if (hz()) arcs(g.fx, p, 2, 0x7ae8ff, 1.4); else bits(g.fx, p, 4, [0xff8ac4, 0x7ae8ff], 4, 1.2, 0.09); },
  },
  w_gelato: { impact(g, p) { if (!hz() && Math.random() < 0.35) g.fx.decal(p.x, p.z, 0.45, 0xeaf8ff); } },
  w_torch: { impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 3, 0x7ae8ff, 9); else if (Math.random() < 0.4) g.fx.decal(p.x, p.z, 0.4, 0xc8782a); } },
  w_pocky: {
    muzzle(g, x, y, z, ang) { g.fx.smoke(x - Math.sin(ang) * 0.6, y, z - Math.cos(ang) * 0.6, 1, 0.3); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 4, 0xff8a6a, 8); else bits(g.fx, p, 4, [0x5a3220, 0xff9ac0, 0xf2c88a], 4, 1.1, 0.08); },
  },
  w_torpedo: {
    muzzle(g, x, y, z, ang) { g.fx.smoke(x - Math.sin(ang) * 1.1, y, z - Math.cos(ang) * 1.1, 4, 0.55); tone(g, 'sine', 130, 55, 0.18, 0.24); },
    impact(g, p) { g.fx.ring(p.x, p.z, 0.5, 5.2, 0.42, hz() ? 0xff9a4a : 0xffe08a, 2, 0.15); if (!hz()) bits(g.fx, p, 9, [0xe6b46a, 0x7fc24a, 0xd8442f], 6, 1.5, 0.13); },
  },
  w_prism: { beam(g, m, ex, ez) { const k = Math.random(); g.fx.glow.spawn(m.x + (ex - m.x) * k, m.y + rand(-0.15, 0.15), m.z + (ez - m.z) * k, rand(-0.5, 0.5), rand(0.4, 1.4), rand(-0.5, 0.5), 0.35, 0.11, 0.03, 0xffffff, [0xff6aa8, 0xffe066, 0x6ae8ff][(Math.random() * 3) | 0], 0, 0, 0, 1.7); } },
  w_brule: { beam(g, m, ex, ez) { if (Math.random() < 0.5) g.fx.sparks(ex, m.y, ez, 2, hz() ? 0xff9a3c : 0xffb84a, 8); } },
  w_pinball: { scar(g, ax, az, bx, bz, y) { g.fx.beam(ax, y, az, bx, y, bz, hz() ? 0x9ae8ff : 0xffd84a, 0.06, 0.65, 1.5); } },
  w_gauss: { scar(g, ax, az, bx, bz, y) { g.fx.beam(ax, y, az, bx, y, bz, hz() ? 0x7ae8ff : 0xffd27a, 0.08, 1.0, 1.7); } },
  w_magnum: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.12, 0.9, 0.12, hz() ? 0xffd36b : 0xd8a878, 1.6, y); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 5, 0xffd36b, 11); else bits(g.fx, p, 4, [0x4a2c1a, 0xd8a878], 4, 1.0, 0.08); },
  },
  w_cutter: { impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 4, 0xff6a3a, 9); else bits(g.fx, p, 3, [0xd8442f, 0xffe08a], 3, 1.0, 0.07); } },
  w_syrup: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.14, 0.85, 0.14, hz() ? 0xc8782a : 0xd88838, 1.5, y); },
    impact(g, p) { if (!hz()) { g.fx.decal(p.x, p.z, 0.72, 0x6e3814); if (g.fx.burst) g.fx.burst('honey_drip', p.x, p.y, p.z, 4, [0xd88838, 0x9a5220], { speed: 3.5, up: 3, life: 0.7, size: 0.18, grav: 12, bounce: 1, along: 1, keep: 1 }); } else g.fx.sparks(p.x, p.y, p.z, 4, 0xc8782a, 8); },
  },
  w_kimchi: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.18, 1.2, 0.15, hz() ? 0x8ef22e : 0xf26430, 1.6, y); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 5, 0x8ef22e, 9); else { g.fx.decal(p.x, p.z, 1.0, 0xc83a2a); bits(g.fx, p, 5, [0xf2602a, 0x8fd05a, 0xfff0c0], 4.5, 1.2, 0.1); } },
  },
  w_sour: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.12, 0.8, 0.12, hz() ? 0x8ef22e : 0xfff4a8, 1.6, y); },
    impact(g, p) { if (g.fx.burst) g.fx.burst('bubble', p.x, p.y, p.z, 4, hz() ? [0x8ef22e, 0xffffff] : [0xfff4a8, 0xdff4ff], { speed: 3, up: 2.5, life: 0.45, size: 0.16, grav: -0.6, keep: 1 }); },
  },
  w_iceberg: {
    scar(g, ax, az, bx, bz, y) { g.fx.beam(ax, y, az, bx, y, bz, 0xbfefff, 0.08, 0.75, 1.7); if (g.fx.burst) g.fx.burst('flake', bx, y, bz, 5, [0xffffff, 0x9ae8ff], { speed: 5, up: 3.5, life: 0.55, size: 0.2, grav: 6, keep: 1 }); },
  },
  w_cracker: {
    scar(g, ax, az, bx, bz, y) { g.fx.beam(ax, y, az, bx, y, bz, hz() ? 0xffd27a : 0xe6b878, 0.07, 0.55, 1.4); if (!hz()) bits(g.fx, { x: bx, y, z: bz }, 4, [0xf2d8a0, 0xd89a4a], 4, 1.0, 0.08); },
  },
  w_omakase: {
    scar(g, ax, az, bx, bz, y) { g.fx.beam(ax, y, az, bx, y, bz, 0xff8a6a, 0.06, 0.5, 1.6); },
  },
  w_kernel: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.1, 0.65, 0.11, 0xffe08a, 1.5, y); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 3, 0xffe08a, 8); else bits(g.fx, p, 3, [0xffe08a, 0xfffaf0], 3.5, 0.95, 0.08); },
  },
  // Exotic spatial weapons
  w_clacker: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.16, 1.15, 0.14, hz() ? 0xff6a4a : 0xf6dc96, 1.7, y); tone(g, 'triangle', 320, 520, 0.08, 0.12); },
    impact(g, p) { if (hz()) arcs(g.fx, p, 2, 0xff6a4a, 1.5); else bits(g.fx, p, 5, [0xd8442f, 0xf6dc96, 0x8fd05a], 4.5, 1.2, 0.1); },
  },
  w_onionring: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.25, 1.7, 0.18, hz() ? 0x7ae8ff : 0xf2b238, 1.8, y); tone(g, 'sine', 240, 120, 0.1, 0.16); },
    impact(g, p) { if (hz()) g.fx.ring(p.x, p.z, 0.4, 3.4, 0.28, 0x7ae8ff, 2.2, 0.2); else bits(g.fx, p, 8, [0xf2b238, 0xffe69a, 0xd88a28], 5.5, 1.3, 0.11); },
  },
  w_yoyo: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.18, 1.3, 0.14, hz() ? 0xff6ad5 : 0xff8ac4, 1.7, y); tone(g, 'sine', 420, 780, 0.09, 0.1); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 5, 0xff6ad5, 10); else bits(g.fx, p, 4, [0xff7ab8, 0xfff0f6, 0xd83a6c], 4, 1.1, 0.09); },
  },
  w_snowball: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.22, 1.5, 0.16, 0xbfefff, 1.7, y); tone(g, 'sine', 190, 95, 0.12, 0.18); },
    impact(g, p) { puffs(g.fx, p, 7, 0.95, 0xffffff, 0xbfefff); if (!hz()) g.fx.decal(p.x, p.z, (p.aoe || 2.8) * 0.55, 0xeaf8ff); },
  },
  w_puck: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.18, 1.25, 0.14, hz() ? 0xffd27a : 0xf5c868, 1.7, y); tone(g, 'triangle', 480, 260, 0.07, 0.12); },
    impact(g, p) { if (hz()) g.fx.sparks(p.x, p.y, p.z, 6, 0xffd27a, 11); else bits(g.fx, p, 5, [0xf5c868, 0xfff2c8, 0xd89a42], 4.5, 1.2, 0.1); },
  },
  w_tripwire: {
    muzzle(g, x, y, z) { g.fx.ring(x, z, 0.2, 1.4, 0.15, hz() ? 0xff9a3c : 0xffbe30, 1.7, y); tone(g, 'sine', 260, 140, 0.09, 0.14); },
    impact(g, p) { if (hz()) arcs(g.fx, p, 2, 0xff9a3c, 1.6); else bits(g.fx, p, 6, [0xffbe30, 0xffe68a], 4.5, 1.3, 0.11); },
  },
  w_kettle: {
    muzzle(g, x, y, z) { puffs(g.fx, { x, y, z }, 2, 0.4, 0xffffff, 0xdff6ff); tone(g, 'sine', 1100, 1650, 0.09, 0.08); },
    impact(g, p) { if (hz()) arcs(g.fx, p, 2, 0x6fe8ff, 1.5); else puffs(g.fx, p, 4, 0.55, 0xffffff, 0xdff6ff); },
  },
  w_ribbon: {
    scar(g, ax, az, bx, bz, y) { g.fx.beam(ax, y, az, bx, y, bz, hz() ? 0xff9ad8 : 0xf5d08a, 0.09, 0.65, 1.65); },
  },
  w_spool: {
    beam(g, m, ex, ez) { const k = Math.random(); g.fx.glow.spawn(m.x + (ex - m.x) * k, m.y + rand(-0.18, 0.18), m.z + (ez - m.z) * k, rand(-0.4, 0.4), rand(0.2, 0.9), rand(-0.4, 0.4), 0.35, 0.14, 0.04, 0xffffff, hz() ? 0x8dffea : 0xff9ad8, 0, 0, 0, 1.65); },
  },
  w_mole: {
    muzzle(g, x, y, z) { g.fx.dust(x, z, 6, 0.45, 3.2); tone(g, 'sine', 140, 62, 0.14, 0.22); },
    impact(g, p) { g.fx.dust(p.x, p.z, 10, 0.65, 4.5); if (!hz()) bits(g.fx, p, 7, [0x5a3c24, 0xc89658, 0xfff0d0], 5.5, 1.4, 0.12); },
  },
});

// ---------------------------------------------------------------------------------------------
// Signature layer: every weapon owns a different combination of shaped particles for its muzzle, its flight,
// its impact and what it leaves behind. Columns: muzzle shape, flight shape, impact shape, linger, market colours, war colour.
// tests/weapon-identity.mjs prints this table and fails if two weapons share a row or a weapon has none.
export const SIG = {
  w_auto: ['drop', 'drop', 'crumb', 'pips', [0x3a2a22, 0x6a4a34], 0xffd36b],
  w_flak: ['star', 'crumb', 'puff', 'pips', [0xffffff, 0xfff0c0], 0xffb04a],
  w_flame: ['flame_lick', 'flame_lick', 'puff', 'scorch', [0xe8442a, 0xff8a3a], 0xff7a2a],
  w_cannon: ['puff', 'puff', 'puff', 'pool', [0xffffff, 0xfff8ec], 0xffe2a0],
  w_blade: ['sliver', 'sliver', 'sliver', 'none', [0xffe37a, 0xffffff], 0xff9a3c],
  w_chain: ['bubble', 'drop', 'drip', 'splat', [0xfff6c8, 0xffe08a], 0xfff09a],
  w_laser: ['spark', 'spark', 'ring', 'scorch', [0xbff8ff, 0xffffff], 0x5ff5ff],
  w_micro: ['puff', 'puff', 'star', 'none', [0xff8ad0, 0xffe37a], 0xff8ad0],
  w_plasma: ['honey_drip', 'hex', 'honey_drip', 'pool', [0xf5a618, 0xffcf48], 0x8dff6a],
  w_rail: ['sliver', 'zap', 'shard', 'scorch', [0xc8a078, 0xffffff], 0xb9a2ff],
  w_needle: ['pin', 'pin', 'pin', 'pips', [0xe8c890, 0xfff2b0], 0xfff2b0],
  w_burst: ['flake', 'flake', 'flake', 'pips', [0xffffff, 0xeef4ff], 0xffffff],
  w_grenade: ['puff', 'leaf', 'crumb', 'splat', [0xfbf4e6, 0x7fc24a, 0x8a4a2c], 0xffd9a0],
  w_tesla: ['zap', 'zap', 'zap', 'scorch', [0xc8ff9a, 0xffffff], 0x9dff5a],
  w_lance: ['chevron', 'chevron', 'shard', 'none', [0xffd27a, 0xffffff], 0xffd27a],
  w_grater: ['crumb', 'crumb', 'crumb', 'pips', [0xf5b82e, 0xffe08a], 0xffd060],
  w_pop: ['bubble', 'bubble', 'ring', 'steam', [0xbfefff, 0xffffff], 0x7ae8ff],
  w_chili: ['flame_lick', 'leaf', 'flame_lick', 'scorch', [0xd8442f, 0x7fc24a], 0xb0ff4a],
  w_rocket: ['puff', 'ember', 'star', 'pool', [0xffa060, 0xffe37a, 0xff9ad0], 0xffa060],
  w_pea: ['seed', 'leaf', 'seed', 'splat', [0x8fd05a, 0x6fb04a], 0xb8ff7a],
  w_whisk: ['crescent', 'sliver', 'spark', 'none', [0xffe04a, 0xffb81c], 0xffd84a],
  w_hive: ['star', 'drop', 'drip', 'pips', [0xffc0e0, 0xffd84a], 0xffc0e0],
  w_egg: ['drop', 'bubble', 'drip', 'pool', [0xfffdf4, 0xffc21a], 0xfff2c8],
  w_honey: ['honey_drip', 'honey_drip', 'hex', 'pool', [0xffc84a, 0xf2a81e], 0xffc84a],
  w_gravy: ['drip', 'puff', 'drip', 'pool', [0xb07a3a, 0x8a5a2a], 0x7ae8ff],
  w_boomer: ['crescent', 'chevron', 'crumb', 'none', [0xf2c070, 0xffe6a0], 0x7ae8ff],
  w_skewer: ['pin', 'seed', 'crumb', 'none', [0xd8442f, 0x7fc24a, 0xe8c890], 0xe8c890],
  w_fizz: ['bubble', 'bubble', 'bubble', 'steam', [0xdff6ff, 0x7ae8ff], 0x7ae8ff],
  w_fondue: ['drip', 'bubble', 'drip', 'pool', [0xffc21a, 0xffe08a], 0xff7a2a],
  w_gumball: ['drop', 'drop', 'star', 'pips', [0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a], 0xff7ab0],
  w_vortex: ['swirl', 'ring', 'swirl', 'ringmark', [0xc48aff, 0xffffff], 0xc48aff],
  w_popcandy: ['star', 'star', 'spark', 'pips', [0xff5a7a, 0x6fd0ff, 0xffd84a], 0xff9ad0],
  w_straw: ['bubble', 'drop', 'drip', 'none', [0xff6a8a, 0xffc0d0], 0xff2a4a],
  w_wok: ['ember', 'ember', 'spark', 'scorch', [0xffb060, 0xff7a2a], 0xff5a1a],
  w_fortune: ['crumb', 'note', 'crumb', 'none', [0xe6ac62, 0xfffaf0], 0xffe08a],
  w_meatball: ['puff', 'crumb', 'drip', 'splat', [0xd8442f, 0x8a4a2c], 0xd8442f],
  w_snow: ['flake', 'flake', 'flake', 'frost', [0xffffff, 0xbfefff], 0xbfefff],
  w_curry: ['puff', 'leaf', 'puff', 'pool', [0xe8a020, 0xffd060], 0xe8a020],
  w_cracker: ['shard', 'crumb', 'shard', 'pips', [0xf2d8a0, 0xffd27a], 0xffd27a],
  w_cleaver: ['sliver', 'chevron', 'shard', 'none', [0xffe08a, 0xffffff], 0xffe08a],
  w_kernel: ['star', 'crumb', 'star', 'pips', [0xffe08a, 0xfffaf0], 0xffe08a],
  w_syrup: ['honey_drip', 'honey_drip', 'honey_drip', 'splat', [0x9c5420, 0xd88832], 0xc8782a],
  w_kimchi: ['leaf', 'leaf', 'leaf', 'splat', [0xf2602a, 0x8fd05a], 0xf2602a],
  w_sour: ['plus', 'bubble', 'plus', 'steam', [0xdff4ff, 0xfff0a0], 0xdff4ff],
  w_iceberg: ['flake', 'shard', 'flake', 'frost', [0xbfefff, 0xffffff], 0xbfefff],
  w_poke: ['plus', 'sliver', 'drop', 'none', [0xff9a7a, 0xffffff], 0xff9a7a],
  w_omakase: ['leaf', 'sliver', 'heart', 'none', [0xff8a6a, 0x2a3a2a, 0xffffff], 0xff8a6a],
  w_tender: ['crumb', 'puff', 'shard', 'ringmark', [0xf5c86a, 0xfff8ec], 0xffb04a],
  w_lash: ['noodle', 'noodle', 'ring', 'none', [0xfff6d8, 0x8fd05a], 0x7ae8ff],
  w_slicer: ['crescent', 'crescent', 'crescent', 'pips', [0x8fd05a, 0xe8f8d8], 0x8dff6a],
  w_salsa: ['drop', 'crumb', 'drip', 'splat', [0xd8442f, 0x8fd05a, 0xffe08a], 0xff8a4a],
  w_dimsum: ['puff', 'bubble', 'puff', 'steam', [0xfbf4e6, 0xe6c896, 0x8fd05a], 0xffb86c],
  w_melon: ['seed', 'seed', 'honey_drip', 'splat', [0xff4a6a, 0x3f9a2a, 0x222622], 0xff5a6a],
  w_canister: ['crumb', 'star', 'shard', 'pips', [0x3a2a22, 0xd8442f, 0xffffff], 0xffb86c],
  w_bunker: ['ring', 'chevron', 'shard', 'scorch', [0xff5a7a, 0x6fd0ff, 0xffd84a], 0xff8a3a],
  w_siegegun: ['ring', 'puff', 'ring', 'ringmark', [0xd8b078, 0xfff8ec], 0xffb060],
  w_taro: ['bubble', 'swirl', 'zap', 'ringmark', [0xb47ae8, 0x321c38, 0xf2e4ff], 0xc48aff],
  w_custard: ['star', 'bubble', 'ring', 'pool', [0xffe066, 0xfff8d8, 0xd8881a], 0xffc84a],
  w_taffy: ['noodle', 'ring', 'spark', 'splat', [0xff8ac4, 0x7ae8ff], 0x7ae8ff],
  w_gelato: ['flake', 'puff', 'flake', 'frost', [0xfff8ff, 0x9ae8ff, 0xffb8d8], 0x9ae8ff],
  w_torch: ['spark', 'ember', 'drip', 'scorch', [0xfff4d0, 0xd8881a], 0x7ae8ff],
  w_pocky: ['sliver', 'ember', 'crumb', 'pips', [0x5a3220, 0xff9ac0, 0xf2c88a], 0xff8a6a],
  w_torpedo: ['puff', 'chevron', 'ring', 'pool', [0xe6b46a, 0x7fc24a, 0xd8442f], 0xff9a4a],
  w_prism: ['shard', 'spark', 'star', 'ringmark', [0xff6aa8, 0xffe066, 0x6ae8ff], 0xff9ae8],
  w_brule: ['flame_lick', 'spark', 'shard', 'scorch', [0xffb84a, 0xc8782a, 0xfff4d0], 0xff9a3c],
  w_pinball: ['spark', 'chevron', 'star', 'ringmark', [0xd8dce4, 0xffd84a, 0xff5a7a], 0x9ae8ff],
  w_gauss: ['chevron', 'zap', 'zap', 'scorch', [0x9a4a24, 0xffd27a], 0x7ae8ff],
  w_magnum: ['ring', 'drop', 'crumb', 'steam', [0x4a2c1a, 0xd8a878], 0xffd36b],
  w_cutter: ['crescent', 'sliver', 'crumb', 'splat', [0xd8442f, 0xffe08a, 0xd8dce4], 0xff6a3a],
  w_clacker: ['noodle', 'drop', 'ring', 'splat', [0xf6dc96, 0xd8442f], 0xff6a4a],
  w_onionring: ['ring', 'ring', 'crumb', 'ringmark', [0xf2b238, 0xffe69a], 0x7ae8ff],
  w_yoyo: ['swirl', 'crescent', 'spark', 'none', [0xff7ab8, 0xfff0f6, 0xd8446a], 0xff6ad5],
  w_snowball: ['flake', 'swirl', 'shard', 'frost', [0xffffff, 0xbfefff, 0xffc8e0], 0x9ae8ff],
  w_puck: ['crescent', 'ring', 'star', 'ringmark', [0xf5c868, 0xfff4d0], 0xffd27a],
  w_tripwire: ['honey_drip', 'noodle', 'zap', 'pool', [0xffbe30, 0xffe68a], 0xff9a3c],
  w_kettle: ['note', 'bubble', 'zap', 'steam', [0xd88848, 0xffffff, 0xbfefff], 0x6fe8ff],
  w_ribbon: ['sliver', 'noodle', 'crescent', 'ringmark', [0xf5d08a, 0xfff6dc], 0xff9ad8],
  w_spool: ['swirl', 'noodle', 'heart', 'splat', [0xff9ad8, 0x9ae8ff, 0xffffff], 0x8dffea],
  w_mole: ['crumb', 'seed', 'puff', 'ringmark', [0x6a482c, 0xc89658, 0xfff0d0], 0xffb060],
};
const ALONG = { sliver: 1, chevron: 1, drip: 1, honey_drip: 1, pin: 1, zap: 1, flame_lick: 1, leaf: 0 };
const mk = (s) => ({ along: ALONG[s] ? 1 : 0, keep: 1 });
const pick = (c) => (Array.isArray(c) ? c[(Math.random() * c.length) | 0] : c);
// what a hit leaves on the ground for a while
function linger(fx, kind, x, z, col, big) {
  const war = hz(), c = pick(col), r = big ? 1.5 : 0.5;
  switch (kind) {
    case 'pips': for (let i = 0; i < (big ? 6 : 3); i++) fx.mark(x + rand(-r, r), z + rand(-r, r), 0.09, 0.09, 0, war ? 0x101014 : pick(col), rand(4, 7)); break;
    case 'splat': fx.mark(x, z, r * 0.8, r * rand(0.6, 1), rand(6.28), war ? 0x0c0a0e : c, rand(6, 9)); fx.mark(x + rand(-r, r), z + rand(-r, r), r * 0.3, r * 0.3, 0, war ? 0x0c0a0e : c, rand(4, 6)); break;
    case 'pool': fx.mark(x, z, r * 1.2, r * 1.1, rand(6.28), war ? 0x120a08 : c, rand(8, 12)); break;
    case 'scorch': fx.mark(x, z, r * 0.9, r * 0.7, rand(6.28), war ? 0x08060a : 0x6a4a34, rand(6, 10)); break;
    case 'frost': for (let i = 0; i < 3; i++) fx.mark(x + rand(-r, r), z + rand(-r, r), 0.22, 0.05, rand(6.28), war ? 0x9ae8ff : 0xffffff, rand(4, 7)); break;
    case 'ringmark': fx.ring(x, z, r * 1.2, r * 1.3, 0.9, c, 1.2, 0.06, false); break;
    case 'steam': if (fx.later) for (let i = 1; i <= 3; i++) fx.later(i * 0.18, () => fx.spr('puff', x + rand(-0.3, 0.3), 0.3, z + rand(-0.3, 0.3), 0, rand(0.9, 1.6), 0, 0.6, 0.14, 0.36, war ? 0x3a4a52 : 0xffffff, war ? 0x101418 : 0xeaf8ff, -0.3, 1)); break;
    default: break;
  }
}
function sigFx(id, hook, g, a, b, c, d, e) {
  const S = SIG[id]; if (!S) return; const fx = g.fx; if (!fx || !fx.spr) return;
  const war = hz(), col = war ? S[5] : S[4], k = war ? 2.3 : 1.25;
  if (hook === 'muzzle') { const dx = Math.sin(d), dz = Math.cos(d);
    fx.burst(S[0], a + dx * 0.3, b, c + dz * 0.3, 3, col, { speed: 4.5, up: 1.4, life: 0.32, size: 0.2, grav: 2, drag: 2, dirx: dx * 0.9, dirz: dz * 0.9, k, ...mk(S[0]) });
  } else if (hook === 'flight') { const p = a; if (p.age - (p.sigA ?? -1) < (war ? 0.07 : 0.055)) return; p.sigA = p.age;
    fx.spr(S[1], p.x - b * 0.3, p.y + rand(-0.08, 0.08), p.z - c * 0.3, -b * 1.5 + rand(-0.5, 0.5), rand(-0.2, 0.7), -c * 1.5 + rand(-0.5, 0.5), 0.34, 0.15, 0.03, pick(col), undefined, 1.5, 1.5, { k, ...mk(S[1]) });
  } else if (hook === 'impact') { const p = a, big = (p.aoe || 0) > 1.2;
    fx.pri(1, () => fx.burst(S[2], p.x, p.y, p.z, big ? 9 : 4, col, { speed: big ? 7 : 4.5, up: big ? 6 : 3.5, life: big ? 0.9 : 0.55, size: big ? 0.26 : 0.19, grav: 12, k, bounce: S[2] === 'crumb' || S[2] === 'shard' || S[2] === 'drop', ...mk(S[2]) }));
    if (S[3] !== 'none' && (big || Math.random() < 0.5)) linger(fx, S[3], p.x, p.z, col, big);
  } else if (hook === 'beam') { const m = a, ex = b, ez = c, u = Math.random();
    fx.spr(S[1], m.x + (ex - m.x) * u, m.y + rand(-0.15, 0.15), m.z + (ez - m.z) * u, rand(-0.6, 0.6), rand(0.2, 1.2), rand(-0.6, 0.6), 0.4, 0.16, 0.03, pick(col), undefined, 1, 1.5, { k, ...mk(S[1]) });
    if (Math.random() < 0.35) fx.burst(S[2], ex, m.y, ez, 2, col, { speed: 3.5, up: 3, life: 0.45, size: 0.17, grav: 9, k, ...mk(S[2]) });
    if (S[3] !== 'none' && Math.random() < 0.06) linger(fx, S[3], ex, ez, col, false);
  } else if (hook === 'scar') { const ax = a, az = b, bx = c, bz = d, y = e, len = Math.hypot(bx - ax, bz - az), n = Math.min(14, Math.floor(len / 2));
    for (let i = 1; i <= n; i++) { const u = i / (n + 1); fx.spr(S[1], ax + (bx - ax) * u, y + rand(-0.15, 0.15), az + (bz - az) * u, rand(-0.5, 0.5), rand(0.3, 1.3), rand(-0.5, 0.5), 0.5, 0.18, 0.03, pick(col), undefined, 1, 1.4, { k, ...mk(S[1]) }); }
    fx.pri(1, () => fx.burst(S[2], bx, y, bz, 6, col, { speed: 6, up: 5, life: 0.7, size: 0.22, grav: 12, k, ...mk(S[2]) }));
    if (S[3] !== 'none') linger(fx, S[3], bx, bz, col, false);
  } else if (hook === 'swing') { const ang = d; // an arc of the muzzle shape across the swing, and the impact shape at its reach
    for (let i = -2; i <= 2; i++) { const q = ang + i * 0.32, r = 2.3; fx.spr(S[0], a + Math.sin(q) * r, b + rand(-0.2, 0.2), c + Math.cos(q) * r, Math.sin(q) * 3, rand(0.2, 1), Math.cos(q) * 3, 0.26, 0.26, 0.05, pick(col), undefined, 0, 2, { k, ...mk(S[0]) }); }
    fx.burst(S[2], a + Math.sin(ang) * 2.8, b, c + Math.cos(ang) * 2.8, 3, col, { speed: 4, up: 3, life: 0.5, size: 0.18, grav: 10, k, ...mk(S[2]) });
  }
}

export const wfx = (id, hook, ...a) => {
  const w = WFX[id], g = a[0];
  if (w && w[hook]) {
    if (hook === 'impact' && a[1] && g && g.audio && g.audio.at) g.audio.at(a[1].x, a[1].z, () => w[hook](...a));
    else w[hook](...a);
  }
  sigFx(id, hook, ...a);
};
