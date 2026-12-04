// @ts-check
// One talking panel at a time (beauty pass). The banner strip (Tabs, news), the tip panel (hudx.js tutorial) and Line 22's card
// used to come up together, three boxes of words at once. They now take turns; the objective panel is not part of this.
// Nothing is dropped, only put in order:
//   - a pressing banner (an objective line, the win line, a warning) still goes at once. A tip on screen steps aside while any
//     banner is up and comes back afterwards with its time on screen untouched.
//   - a tip comes up, or comes back, in a lull (nothing talking or waiting for TURN.quiet seconds), or between two banners once
//     no tip has been seen for TURN.wait seconds; once up, every banner but a pressing one waits out its TURN.tip seconds.
//   - Line 22's card waits for the banner on screen to finish; small news waits for the card; an introduction or a pressing
//     banner takes the card down, and it comes back once after.
// Called from a few hooks in hudx.js (banner queue, tutorial) and one in ui.js (banner -> wing lines). No DOM is built here.
import { bossHud } from './bossbar.js';

// a tip's guaranteed seconds on screen; the lull a tip waits for; how long without a tip before one takes the next gap between
// banners; seconds a tip is up before it can be ticked off; Line 22 lines kept waiting; a card cut with more than this left returns
export const TURN = { tip: 2, every: 20, quiet: 0.4, wait: 3, tipMin: 1.2, wingMax: 3, wingBack: 1.2, hitMax: 3 };
/** has it been TURN.every seconds since a tip last kept a banner waiting? (hx.holdUntil: when that hold ends; reset in HudX.show) @param {any} hx */
const holdDue = (hx) => hx.t - hx.holdUntil >= TURN.every;
// the boss bar's hit card (bossbar.js #bk-hit: what just struck the player, and the answer to it) is a panel of words as well:
// a tip stays off screen while it is up, and a banner that is not pressing waits for it, TURN.hitMax seconds at most
const hitUp = () => bossHud.hitT > 0 && bossHud.ok();

/** @param {any} b a queued banner: one that never waits for a tip */
const hard = (b) => !!b && (b.kind === 'warn' || b.kind === 'bad' || b.tag === 'win' || String(b.tag || '').startsWith('obj'));
/** @param {any} b one that does not wait for Line 22's card either (introductions, first-meeting hints) */
const urgent = (b) => hard(b) || (!!b && (b.keep || b.tag === 'safe'));

/** May the banner at the head of the queue come up now? @param {any} hx HudX */
export function mayBanner(hx) {
  const b = hx.q[0]; if (!b) return false;
  if (hard(b)) return true;
  if (hitUp()) { if (hx.hitAt === undefined) hx.hitAt = hx.t; if (hx.t - hx.hitAt < TURN.hitMax) return false; } else hx.hitAt = undefined; // the boss's "why I got hit" card has the floor, for a while
  // a tip on screen may keep small news waiting, but only for one turn in every TURN.every seconds: the banner strip must not
  // fall far behind (tests/ui/guidance.browser.mjs: a line asked for is on screen within its window). Otherwise the tip steps aside.
  const T = hx.tut;
  if (T && T.id && !T.held && T.turn > 0 && !(T.doneT > 0)) {
    if (hx.t < hx.holdUntil) return false;
    if (holdDue(hx)) { hx.holdUntil = hx.t + T.turn; return false; }
  }
  return urgent(b) || !hx.ui.wingEl;
}

/** A line for Line 22's card (ui.js banner): shown now if nothing else is talking, else kept for its turn. @param {any} hx @param {string} key @param {string} text */
export function wingAsk(hx, key, text) {
  const Q = hx.wingQ;
  if ((hx.wingCur && hx.ui.wingEl && hx.wingCur.text === text) || Q.some((/** @type {any} */ w) => w.text === text)) return;
  Q.push({ key, text }); while (Q.length > TURN.wingMax) Q.shift(); // (remarks on a fight: three waiting is already old news)
  wingTick(hx);
}
/** @param {any} hx */
export function wingTick(hx) {
  if (!hx.wingQ.length || hx.ui.wingEl || hx.cur) return;
  if (urgent(hx.q[0])) return; // (the next banner would take the card straight down again: it flashed up for the 0.3 s between two banners)
  const w = hx.wingQ.shift(); hx.wingCur = w; tipAside(hx); hx.ui.wingCard(w.key, w.text);
}
/** A tip on screen steps aside this very frame (tipHeld brings it back when the other panel has gone). @param {any} hx */
function tipAside(hx) {
  const T = hx.tut, node = hx.ui.h && hx.ui.h.tut;
  if (T && T.id && !T.held && !(T.doneT > 0) && node) { T.held = true; node.classList.add('hidden'); }
}
/** A banner is coming up (hudx.js _nextBanner): Line 22's card makes way, and returns after if it had barely been read. @param {any} hx */
export function wingYield(hx) {
  tipAside(hx);
  const ui = hx.ui, n = ui.wingEl; if (!n) return;
  if (n._t > TURN.wingBack && hx.wingCur && !hx.wingCur.back) { hx.wingCur.back = true; hx.wingQ.unshift(hx.wingCur); } // (once: a card cut twice is old news)
  ui.wingCard(null);
}

/**
 * The tip panel's turn. Returns true while a tip must stay off screen (a banner or Line 22's card is up): a tip that is
 * showing is hidden and its clock stopped, and no new tip starts. @param {any} hx @param {any} T hudx.tut @param {HTMLElement} node @param {number} dt
 */
export function tipHeld(hx, T, node, dt) {
  const hit = hitUp(), talking = !!(hx.cur || hx.ui.wingEl) || hit; if (!hit) hx.hitAt = undefined;
  T.quiet = talking || hx.q.length || hx.wingQ.length ? 0 : (T.quiet || 0) + dt;
  const free = !talking && (T.quiet >= TURN.quiet || ((T.away || 0) >= TURN.wait && !hard(hx.q[0]) && holdDue(hx))); // a lull, or its turn between two banners
  if (!T.id) { T.away = (T.away || 0) + dt; return !free; }
  if (talking) { T.away = (T.away || 0) + dt; if (!T.held) { T.held = true; node.classList.add('hidden'); } return true; }
  if (T.held || node.classList.contains('hidden')) { if (!free) { T.away = (T.away || 0) + dt; return true; } T.held = false; T.turn = TURN.tip; node.classList.remove('hidden'); }
  else if (T.turn > 0) T.turn -= dt;
  T.away = 0;
  return false;
}
