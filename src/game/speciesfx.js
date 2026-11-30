// @ts-check
// What flies off a species when it attacks and when its shots land: sesame, syrup, rice, sprinkles...
// and in the war layer the hardware version of the same thing (shrapnel, coolant, casings, tracer sparks).
import { SPEC } from '../mech/species-data.js';
import { rand } from '../core/util.js';

// food word in the species id -> particle kind
/** @type {Array<[RegExp, string]>} */
const WORDS = [
  [/sushi|onigiri|rice|risotto|paella|bento|omakase/, 'grain'], [/noodle|ramen|spaghetti|pasta|pho|udon|pretzel/, 'strand'], [/pancake|waffle|syrup|french|honey|maple|caramel|fondue/, 'drip'],
  [/bagel|burger|sesame|bun|bao|seed|pita|falafel/, 'seed'], [/donut|cupcake|sprinkle|cake|gelato|sundae|parfait|candy|macaron|churro|cookie/, 'sprinkle'],
  [/boba|soda|juice|tea|latte|fizz|milk|smoothie|cola|float/, 'bubble'], [/salad|caesar|taco|kale|green|lettuce|caprese|avocado|kimchi|pesto/, 'leaf'],
  [/pepper|chili|curry|hot|spice|shakshuka|salsa|wasabi|ginger|tabasco/, 'fleck'], [/toast|bread|pie|cracker|biscuit|croissant|crumb|popcorn|kernel|dumpling|gyoza/, 'crumb'],
];
const KINDS = ['grain', 'strand', 'drip', 'seed', 'sprinkle', 'bubble', 'leaf', 'fleck', 'crumb'];
// market colours per kind when the species has no food colours of its own; war colours always come from here
const COZY = { grain: [0xfffdf4, 0xfbf4e6], strand: [0xf6dc96, 0xf2c14e], drip: [0x8a4a1c, 0xc8802a], seed: [0xf6e6b8, 0x3a2a22], sprinkle: [0xff5a7a, 0xffd84a, 0x6fd0ff, 0x8dff6a, 0xc48aff],
  bubble: [0xbfefff, 0xffffff], leaf: [0x8fd05a, 0x4f9a3a], fleck: [0xd8442f, 0xff8a3a], crumb: [0xe6ac62, 0xc88a42] };
const WAR = { grain: [0xd8b04a, 0x9a7a2a], strand: [0x9aa3b2, 0x5a6270], drip: [0x4affc8, 0x1a8a6a], seed: [0x6a707a, 0x2a2d33], sprinkle: [0xff5a1a, 0xffe08a, 0x6ff2ff],
  bubble: [0x9ae8ff, 0xffffff], leaf: [0x5a6a4a, 0x2a3024], fleck: [0xff7a1a, 0xff2a08], crumb: [0x7a4a2a, 0x3a2418] };

const cache = new Map();
function look(species) {
  let L = cache.get(species);
  if (L) return L;
  const id = String(species || 'x');
  let kind = null;
  for (const [re, k] of WORDS) if (re.test(id)) { kind = k; break; }
  if (!kind) { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; kind = KINDS[h % KINDS.length]; }
  const S = SPEC[id];
  L = { kind, cozy: S && S.c && S.c.c ? [...S.c.c, ...COZY[kind].slice(0, 1)] : COZY[kind], war: WAR[kind] };
  cache.set(species, L);
  return L;
}
export function speciesOf(parts) { return (parts && ((parts.core && parts.core.species) || (parts.head && parts.head.species))) || null; }
export function speciesKind(species) { return look(species).kind; }

// n bits thrown from (x, y, z) roughly along (dx, dz). `impact` scatters them wider.
export function speciesFx(fx, species, x, y, z, dx = 0, dz = 0, n = 2, impact = false) {
  if (!species) return;
  const L = look(species), war = fx.horror, cols = war ? L.war : L.cozy, sp = impact ? 4.5 : 3;
  const hasSpr = !!(fx.sp && fx.sp.ok);
  for (let i = 0; i < n; i++) {
    const c = cols[(Math.random() * cols.length) | 0];
    const vx = dx * sp * (impact ? -0.4 : 1) + rand(-1, 1) * (impact ? 3 : 1.4), vz = dz * sp * (impact ? -0.4 : 1) + rand(-1, 1) * (impact ? 3 : 1.4), vy = rand(1.5, impact ? 5 : 3.5);
    if (hasSpr) {
      switch (L.kind) {
        case 'grain': fx.spr(war ? 'sliver' : 'seed', x, y, z, vx, vy, vz, rand(0.55, 1.0), 0.13, 0.07, c, c, 16, 0.4, { bounce: 1, along: war ? 1 : 0 }); break;
        case 'strand': fx.spr(war ? 'sliver' : 'noodle', x, y, z, vx * 0.75, vy * 0.85, vz * 0.75, rand(0.5, 0.9), 0.18, 0.08, c, c, 9, 0.8, { bounce: 1, spin: rand(-5, 5) }); break;
        case 'drip': fx.spr('honey_drip', x, y, z, vx * 0.55, vy * 0.6, vz * 0.55, rand(0.5, 0.9), 0.18, 0.07, 0xffffff, c, 19, 0.25, { bounce: 1, along: 1, k: war ? 2.1 : 1.3 }); if (impact && i === 0) fx.mark(x, z, 0.24, 0.32, rand(6.28), c, 5); break;
        case 'seed': fx.spr(war ? 'shard' : 'seed', x, y, z, vx * 1.25, vy, vz * 1.25, rand(0.5, 0.9), 0.12, 0.06, c, c, 18, 0.25, { bounce: 1 }); break;
        case 'sprinkle': fx.spr(war ? 'sliver' : i % 2 ? 'star' : 'sliver', x, y, z, vx * (war ? 1.5 : 1.05), vy * 1.1, vz * (war ? 1.5 : 1.05), rand(war ? 0.22 : 0.75, war ? 0.45 : 1.35), 0.14, 0.05, war ? 0xffffff : c, c, 12, 1, { bounce: 1, keep: 1, along: war ? 1 : 0, k: war ? 2.3 : 1.35 }); break;
        case 'bubble': fx.spr('bubble', x, y, z, vx * 0.4, rand(0.7, 1.7), vz * 0.4, rand(0.45, 0.85), 0.13, 0.22, 0xffffff, c, -0.6, 1.2, { spin: 0, k: war ? 2.1 : 1.45 }); break;
        case 'leaf': fx.spr(war ? 'shard' : 'leaf', x, y, z, vx, vy * 0.7, vz, rand(0.8, 1.4), 0.17, 0.09, c, c, 5, 1.6, { bounce: 1, spin: rand(-4, 4) }); break;
        case 'fleck': fx.spr('flame_lick', x, y, z, vx, vy, vz, rand(0.45, 0.9), 0.15, 0.05, war ? 0xffe0a0 : 0xffffff, c, 9, 0.6, { bounce: 1, k: war ? 2.2 : 1.4 }); break;
        default: fx.spr(war ? 'shard' : 'crumb', x, y, z, vx, vy, vz, rand(0.6, 1.15), 0.15, 0.08, c, c, 17, 0.3, { bounce: 1 });
      }
      continue;
    }
    switch (L.kind) {
      case 'grain': fx.lit.spawn(x, y, z, vx, vy, vz, rand(0.6, 1.1), 0.07, 0.06, c, c, 16, 0.3, 1); break;
      case 'strand': fx.lit.spawn(x, y, z, vx * 0.7, vy * 0.8, vz * 0.7, rand(0.5, 0.9), 0.05, 0.16, c, c, 9, 0.8, 1); break;
      case 'drip': fx.lit.spawn(x, y, z, vx * 0.5, vy * 0.5, vz * 0.5, rand(0.5, 0.9), 0.12, 0.05, c, c, 20, 0.2, 1); if (impact && i === 0) fx.mark(x, z, 0.22, 0.3, rand(6.28), c, 5); break;
      case 'seed': fx.lit.spawn(x, y, z, vx * 1.3, vy, vz * 1.3, rand(0.5, 0.9), 0.055, 0.05, c, c, 18, 0.2, 1); break;
      case 'sprinkle': if (war) fx.glow.spawn(x, y, z, vx * 1.6, vy, vz * 1.6, rand(0.2, 0.45), 0.09, 0.02, 0xffffff, c, 14, 1, 1, 2.4); else fx.lit.spawn(x, y, z, vx, vy * 1.2, vz, rand(0.9, 1.6), 0.07, 0.07, c, c, 12, 1, 1); break;
      case 'bubble': fx.glow.spawn(x, y, z, vx * 0.4, rand(0.6, 1.6), vz * 0.4, rand(0.4, 0.8), 0.1, 0.16, 0xffffff, c, -0.6, 1.2, 0, war ? 2.2 : 1.6); break;
      case 'leaf': fx.lit.spawn(x, y, z, vx, vy * 0.7, vz, rand(0.8, 1.4), 0.13, 0.09, c, c, 5, 1.6, 1); break;
      case 'fleck': if (war) fx.glow.spawn(x, y, z, vx, vy, vz, rand(0.4, 0.9), 0.07, 0.02, 0xffe0a0, c, 6, 0.6, 1, 2.2); else fx.lit.spawn(x, y, z, vx, vy, vz, rand(0.6, 1.1), 0.06, 0.05, c, c, 12, 0.5, 1); break;
      default: fx.lit.spawn(x, y, z, vx, vy, vz, rand(0.6, 1.2), 0.1, 0.07, c, c, 17, 0.3, 1);
    }
  }
}
