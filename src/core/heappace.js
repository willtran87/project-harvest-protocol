// @ts-check
// Heap pacing: has the browser do its large memory collections often, in the cheap way, while a mission runs, so that
// the expensive one never comes due.
//
// Why. Loading a mission leaves Chrome's collector with generous limits, so nothing large is collected during play; about
// 100 s after the last collection its "memory reducer" watchdog then runs one long, memory-saving collection in a single
// pause (measured 66 to 99 ms in mission 1 and 77 ms in mission 10, with 50 to 75 MB of script garbage and 120 to 190 MB
// of page-side garbage waiting for it). It landed in the middle of a fight or on the results card. The page-side garbage
// is the browser's own cost of redrawing the interface: about 8 KB for every frame in which anything in it moves, however
// little is written (see ui/domwrite.js for the part that could be removed). An ordinary collection of the same heap
// pauses for 5 to 16 ms, because it marks in small steps beforehand and sweeps afterwards, and every ordinary collection
// puts the watchdog off for another 100 s.
//
// How. A page cannot ask for a collection, but the collector starts an ordinary one at once when the memory a page holds
// passes its limit. So every few seconds of a mission, and once more when it is won or lost (before the results card),
// this asks for one large buffer and gives it straight back in the same turn. The buffer is never written to, so no
// memory is actually used, and it is released before the collection finishes, so the collector's limits are not raised by
// it. How far away the limit is cannot be read, so the request grows in steps until a collection is seen.
//
// The interval is short on purpose. Left alone after any collection, the browser starts the next one by itself some 12 to
// 30 s later, and some of those pause for 20 to 40 ms; asking first, more often than that, keeps every collection small.
//
// A collection is seen through a FinalizationRegistry on an object that has lived long enough to be out of reach of the
// small, frequent collections. Chrome only; anywhere else, or if two tries in a row see nothing, it switches itself off.

const MB = 1048576;
const STEP_MB = 64; // each try asks for this much more than the last
// The largest request: a sixteenth of the memory the browser says the machine has (it reports at most 8 GB, so at most
// 512 MB; 256 MB on 4 GB and less), 512 MB when it does not say. Measured in missions 1 and 10: the first collection came at
// 192 to 320 MB, later ones at 64 to 192. Reaching the cap twice running without a collection switches pacing off.
const DEVICE_GB = (typeof navigator !== 'undefined' && /** @type {any} */ (navigator).deviceMemory) || 8;
const MAX_STEPS = Math.max(4, Math.min(8, Math.floor((DEVICE_GB * 1024) / 16 / STEP_MB)));
const GAP_MS = 260; // between tries: long enough for a collection to finish and report
const EVERY_MS = 10000; // between collections during a mission
const FIRST_MS = 1500; // into the mission (the opening pass) for the first one
const END_GAP_MS = 4000; // no extra one at the end of the mission if one has just run
const RIPE_MS = 6000; // how long a marker object is kept before it is used

/**
 * Start pacing. Call once; it runs on a quarter-second timer and does nothing outside a running mission.
 * @param {{ state: string, paused: boolean, battle: any }} app
 */
export function startHeapPace(app) {
  const G = /** @type {any} */ (globalThis);
  const canFree = typeof (/** @type {any} */ (ArrayBuffer.prototype).transfer) === 'function';
  if (!G.FinalizationRegistry || !canFree || typeof navigator === 'undefined' || !/Chrome\//.test(navigator.userAgent)) return;
  let epoch = 0, seenEpoch = 0, busy = false, off = false, misses = 0, lastK = 4, freshAt = 0, lastAt = 0;
  /** @type {object | null} */ let fresh = null;
  /** @type {object | null} */ let ripe = null;
  /** @type {any} */ let forBattle = null;
  /** @type {any} */ let endedFor = null;
  const fr = new G.FinalizationRegistry((/** @type {number} */ e) => { if (e > seenEpoch) seenEpoch = e; });

  const nudge = () => {
    if (busy || off || !ripe) return;
    busy = true; lastAt = performance.now();
    const my = ++epoch;
    fr.register(ripe, my); ripe = null;
    let k = Math.max(1, lastK - 1);
    const step = () => {
      if (seenEpoch >= my) { lastK = Math.max(1, k - 1); misses = 0; busy = false; return; }
      if (k > MAX_STEPS) { if (++misses >= 2) off = true; busy = false; return; }
      try {
        const buf = /** @type {any} */ (new ArrayBuffer(k * STEP_MB * MB));
        buf.transfer(0);
      } catch (e) { off = true; busy = false; return; }
      k++;
      setTimeout(step, GAP_MS);
    };
    step();
  };

  const tick = () => {
    if (off) return;
    const now = performance.now();
    if (!fresh) { fresh = {}; freshAt = now; } else if (!ripe && now - freshAt > RIPE_MS) { ripe = fresh; fresh = null; }
    const b = app.battle;
    if (app.state !== 'battle' || !b || app.paused) return;
    if (b !== forBattle) { forBattle = b; lastAt = now - EVERY_MS + FIRST_MS; }
    if (b.state === 'won' || b.state === 'lost') { if (b !== endedFor) { endedFor = b; if (now - lastAt > END_GAP_MS) nudge(); } return; } // (one at the end, then none through the victory scene)
    if (now - lastAt >= EVERY_MS) nudge();
  };
  setInterval(tick, 250);
}
