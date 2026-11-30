// @ts-check
// One vocabulary per layer. Shared text (ability, set and limb descriptions) is written once and re-worded for the layer it is shown in.
// Kept free of imports so the naming audit (tests/naming-audit.mjs) can apply exactly the wording the market layer shows.

// [war, market]: applied both ways (war words in the war layer, market words in the market).
export const PAIRS = [['energy regen', 'pep regen'], ['energy', 'pep'], ['heat capacity', 'spice capacity'], ['heat', 'spice'], ['hull', 'health'], ['scrap', 'coins'], ['hostiles', 'guests'], ['armour', 'padding'],
  ['back units', 'packs'], ['back cooldown', 'pack cooldown'], ['back output', 'pack oomph'], ['pack charges', 'pack helpings'], ['pilot special', 'driver special'], ['an overheat', 'a boil-over'], ['elites and bosses', 'head chefs'], ['sentries and shoulder pods', 'helpers and cupcake boxes'],
  ['a decoy', 'a lookalike'], ['stuns', 'dazes'], ['critical hits', 'sharp hits'], ['crit damage', 'sharp-hit damage'], ['crit', 'sharp hit'], ['fire rate', 'serving speed'], ['melee', 'close-up'], ['radar', 'table map'], ['mission', 'order'], ['damage', 'oomph'], ['shots', 'servings'], ['shot', 'serving'], ['bullets', 'bites'], ['weapons', 'utensils'], ['weapon', 'utensil']];

// [written, market]: applied in the market only, after PAIRS. These are combat words in shared single-string text that have no clean way back,
// so the war layer keeps the text as written.
export const MARKET_ONLY = [['also strike what is behind the target', 'also reach whoever is behind'], ['speeds your fire', 'speeds your serving'], ['wounded snipe', 'wobbly pick'],
  ['targets', 'guests'], ['the target', 'the guest'], ['target', 'guest'], ['strikes', 'reaches'], ['strike', 'reach']];

const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const rx = (from) => new RegExp('\\b' + from.replace(/[-]/g, '\\-') + '\\b', 'gi');
const VOC = [0, 1].map((to) => PAIRS.map(([war, cozy]) => [rx(to ? cozy : war), to ? war : cozy]));
let ONLY = null;
const sub = (r, list) => { for (const [re, into] of list) r = r.replace(re, (m) => (m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase() ? cap1(into) : into)); return r; };
// vocFor(text, war): re-word for a layer (market words in the market, war words in the war layer)
export function vocFor(t, war) {
  let r = sub(String(t || ''), VOC[war ? 1 : 0]);
  if (!war) { if (!ONLY) ONLY = MARKET_ONLY.map(([from, into]) => [rx(from), into]); r = sub(r, ONLY); }
  return r;
}
