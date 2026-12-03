// @ts-check
// Screen boxes for the text worn in the world during a mission (the status tag on the frame, a newcomer's nameplate, squad
// chips, ground-mark labels, floating words and numbers), so each keeps clear of the others instead of printing over them.
// Sizes are estimated from the text (no layout is read), the boxes are reused, and nothing here allocates during play.

/** @typedef {{ x0: number, x1: number, y0: number, y1: number, on: boolean }} TagBox */
export const TAGS = { rows: 5, gap: 3 }; // how many times a tag may be moved up past another; pixels left between two tags
/** @returns {TagBox} */
export const tagBox = () => ({ x0: 0, x1: 0, y0: 0, y1: 0, on: false });
/** a box w wide and h high standing on the point (cx, bottom) @param {TagBox} b @param {number} cx @param {number} bottom @param {number} w @param {number} h */
export function setBox(b, cx, bottom, w, h) { b.x0 = cx - w / 2; b.x1 = cx + w / 2; b.y1 = bottom; b.y0 = bottom - h; b.on = true; return b; }
/** @param {TagBox} b @param {{ left: number, right: number, top: number, bottom: number } | null | undefined} r */
export const overRect = (b, r) => !!r && b.x1 > r.left && b.x0 < r.right && b.y1 > r.top && b.y0 < r.bottom;
/**
 * How far up (pixels) a box w by h standing on (cx, bottom) has to go to clear the first n live boxes of a list.
 * @param {number} cx @param {number} bottom @param {number} w @param {number} h @param {(TagBox | null)[]} list @param {number} [n]
 */
export function liftClear(cx, bottom, w, h, list, n = list.length) {
  const x0 = cx - w / 2, x1 = cx + w / 2; let y = bottom;
  for (let pass = 0; pass < TAGS.rows; pass++) {
    let moved = false;
    for (let i = 0; i < n; i++) { const o = list[i]; if (!o || !o.on) continue; if (x1 > o.x0 && x0 < o.x1 && y > o.y0 && y - h < o.y1) { y = o.y0 - TAGS.gap; moved = true; } }
    if (!moved) break;
  }
  return bottom - y;
}

// floating text (ui.js ftPool): the size of its face by class (style.css / hud.css .ft.*), first match wins
/** @type {[string, number][]} */
const FACE = [['soft', 26], ['crit', 24], ['cozy', 22], ['side', 20], ['hurt', 18], ['warn', 15], ['grim', 13], ['plate', 13]];
/** half-width and half-height of a float, from its text and class @param {any} f @param {string} text @param {string} cls */
export function floatSize(f, text, cls) {
  let s = 17; for (let i = 0; i < FACE.length; i++) if (cls.indexOf(FACE[i][0]) >= 0) { s = FACE[i][1]; break; }
  f.hw = (text.length * s * (s === 13 ? 0.82 : 0.6) + 12) * 0.6; f.hh = s * 0.7;
}
/**
 * A float about to appear at (sx, sy) takes the first free row above whatever is already there: the other live floats and the
 * fixed tags. Decided once, when it appears (every float rises at the same pace, so the rows hold); sets f.lift, f.sx, f.sy.
 * A fixed tag does not rise, so the float must clear it over the whole of its climb (rise, pixels): it starts above the tag.
 * @param {any} f @param {number} sx @param {number} sy @param {any[]} pool @param {(TagBox | null)[]} fixed @param {number} rise
 */
export function slotFloat(f, sx, sy, pool, fixed, rise) {
  let y = sy;
  for (let pass = 0; pass < TAGS.rows; pass++) {
    let moved = false;
    for (let i = 0; i < pool.length; i++) { const o = pool[i]; if (o === f || o.life <= 0 || o.hw === undefined) continue; if (Math.abs(o.sx - sx) < o.hw + f.hw && Math.abs(o.sy - y) < o.hh + f.hh) { y = o.sy - o.hh - f.hh - 1; moved = true; } }
    for (let i = 0; i < fixed.length; i++) { const o = fixed[i]; if (!o || !o.on) continue; if (sx + f.hw > o.x0 && sx - f.hw < o.x1 && y + f.hh > o.y0 && y - rise - f.hh < o.y1) { y = o.y0 - f.hh - 1; moved = true; } }
    if (!moved) break;
  }
  f.lift = sy - y; f.sx = sx; f.sy = y;
}
