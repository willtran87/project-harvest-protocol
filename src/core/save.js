// @ts-check
import { DEFAULT_LOADOUT, DEFAULT_PAINT, STARTER_OWNED, PARTS, SLOT_KIND, extSlots } from '../mech/parts.js';
import { MODS, PILOTS, EXTS, DEFAULT_PILOT } from '../mech/mods.js';
import { STORY_VERSION } from '../data/story.js';
import { TOP_STARTER, TOP_BY, cleanPick } from '../data/toppings.js';

// Storage. Slot 0 keeps the original key so existing saves are found; slots 1 and 2 add a suffix. `?save=name` in the address
// gives a throwaway namespace (tests use it so they can never touch a real save on the same origin).
const BASE_KEY = 'harvest-protocol-save-v1';
const SLOT_KEY = 'harvest-protocol-slot';
export const SLOTS = 3;
const NS = (() => { try { const m = /[?&]save=([\w-]{1,24})/.exec(location.search); return m ? '-' + m[1] : ''; } catch { return ''; } })();
const store = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } };
export function currentSlot() { try { const n = +(store()?.getItem(SLOT_KEY + NS) || 0); return Number.isInteger(n) && n >= 0 && n < SLOTS ? n : 0; } catch { return 0; } }
const keyOf = (slot) => BASE_KEY + NS + (slot ? '-s' + slot : '');
// Bump on every change to the save's shape, and say what changed in the list above migrate().
export const SAVE_VERSION = 5;
// What loading and writing found, for the menu to tell the player: a save that could not be read (kept under a backup key),
// a save from a newer build (kept likewise before this build rewrites it), a browser that refuses to store anything.
export const SAVE_STATUS = { corrupt: false, newer: false, writeFailed: false, told: false };

// Payout rules, shared by the results screen and the mission card.
// payout scales every mission's listed reward; repeat is the share paid for replaying a cleared mission.
export const ECON = { payout: 1.35, repeat: 0.6, par: 0.25, hull: 0.2, flawless: 0.1, loseKeep: 0.5, field: 0.62 }; // field: share of a defeat's coins that drops (more defeats per mission since the levels grew)
// Difficulty (settings.diff): count scales how many hostiles the director keeps awake (its frame and swarm caps), dmg what they
// deal, hp what they take. 1 is the tuned game.
export const DIFFICULTY = [
  { name: ['Gentle', 'RECRUIT'], count: 0.75, dmg: 0.7, hp: 0.9 },
  { name: ['Standard', 'STANDARD'], count: 1, dmg: 1, hp: 1 },
  { name: ['Spicy', 'VETERAN'], count: 1.2, dmg: 1.3, hp: 1.12 },
];

// Actions the player can rebind. Each maps to the key code the game logic reads.
export const BIND_ACTIONS = [
  ['up', 'KeyW', ['Move up', 'Move up']], ['down', 'KeyS', ['Move down', 'Move down']], ['left', 'KeyA', ['Move left', 'Move left']], ['right', 'KeyD', ['Move right', 'Move right']],
  ['sprint', 'ShiftLeft', ['Hustle', 'Sprint']], ['dash', 'Space', ['Dash', 'Dash']], ['special', 'KeyF', ['Driver special', 'Pilot special']], ['packL', 'KeyQ', ['Left pack', 'L back unit']], ['packR', 'KeyE', ['Right pack', 'R back unit']], ['vent', 'KeyR', ['Cool off', 'Vent heat']],
  ['interact', 'KeyG', ['Use / call', 'Interact / call']], ['fireL', 'Mouse0', ['Left utensil', 'Left weapon']], ['fireR', 'Mouse2', ['Right utensil', 'Right weapon']], ['pause', 'Escape', ['Pause', 'Pause']],
];
export const DEFAULT_BINDS = Object.fromEntries(BIND_ACTIONS.map(([a, c]) => [a, c]));
const DEFAULT_SETTINGS = { volume: 0.7, music: 0.6, fx: 0.7, rows: 720, shake: 1, fxq: 2, calmFlash: 0, calmWarp: 0, speed: 1, text: 1, calm: 0, gore: 2, arrive: 1, diff: 1, plain: 0, binds: { ...DEFAULT_BINDS },
  // comfort and controller (the in-battle display reads these): colour-blind palette, war-layer fringing and scanlines, captions for sound cues,
  // press-to-latch dash and fire, auto-fire, aim assist, larger minimap, pad feel and pad button table
  cb: 0, fringe: 1, captions: 0, toggleDash: 0, toggleFire: 0, autoFire: 0, assist: 1, bigMap: 0, rumble: 1, padDz: 0.22, padSens: 1, padInvert: 0, padSwap: 0, padBinds: {} };

/** A new game. This literal IS the save's shape: src/types/save.d.ts (HP.Save) mirrors it and the checker compares the two.
 * @returns {HP.Save} */
export function freshSave() {
  return {
    v: SAVE_VERSION,
    scrap: 5000,
    owned: [...new Set([...STARTER_OWNED, DEFAULT_PILOT])],
    pilot: DEFAULT_PILOT,
    exts: [],
    loadout: { ...DEFAULT_LOADOUT },
    paint: { ...DEFAULT_PAINT },
    missions: {}, // id -> { cleared, best, side, diff }
    survey: {}, // id -> what a visit charted for the mission list's map: tram line, gateways, goals, the extra and whether the big ones were met (ui/orders.js)
    theme: 'cozy',
    seen: {},
    story: STORY_VERSION, // which telling of the story `seen` and `finished` belong to (data/story.js)
    tut: {}, // onboarding steps already done
    met: {}, // hostile types and modifiers already met (the pause menu's field guide lists these)
    tiers: {},
    builds: [],
    seenParts: null, // parts already noticed as affordable (the shelf marks the rest NEW); null until the first visit
    last: null, // how the last mission went, for Tabs to remark on
    recovered: 0, // pilots brought back alive in the war layer, all told (the bay's cots)
    tops: [...TOP_STARTER], topPick: [], // toppings, drinks and sides owned, and the up-to-three taken along (data/toppings.js)
    claims: {}, // mission id -> reward slots already given ('clear', 'side', 'mini', 'par', 'spicy'), see data/economy.js
    cards: {}, // mission id -> challenge cards done
    second: { on: false, cleared: {} }, // second service: on or off, and which missions have been cleared in it
    broke: false,
    started: false,
    finished: false,
    settings: { ...DEFAULT_SETTINGS, binds: { ...DEFAULT_BINDS } },
  };
}

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
/** Coerce an untrusted setting to a finite number clamped to [lo, hi], else `def`.
 * @param {unknown} v @param {number} lo @param {number} hi @param {number} def @returns {number} */
function clampNum(v, lo, hi, def) {
  if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) return def;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : def;
}
/** Return `v` coerced to a number when it matches one of `allowed`, else `def`.
 * @template {number} T
 * @param {unknown} v @param {readonly T[]} allowed @param {T} def @returns {T} */
function pickNum(v, allowed, def) {
  if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) return def;
  const n = Number(v);
  return Number.isFinite(n) && allowed.includes(/** @type {T} */ (n)) ? /** @type {T} */ (n) : def;
}
/** Coerce an untrusted 0/1 comfort toggle to 0 or 1 (`def` when absent).
 * @param {unknown} v @param {number} def @returns {number} */
function flagBit(v, def) {
  if (v === undefined) return def;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) return 0;
  const n = Number(v);
  return Number.isFinite(n) && n ? 1 : 0;
}
/** Validate a paint channel: 24-bit integer (0..0xffffff) or strict `#RRGGBB` hex string, else `def`.
 * @param {unknown} v @param {number} def @returns {number} */
function fixColor(v, def) {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffff) return v;
  if (typeof v === 'string' && HEX_COLOR.test(v)) return parseInt(v.slice(1), 16);
  return def;
}
/** @param {unknown} p @returns {HP.Paint} */
function fixPaint(p) {
  const src = obj(p);
  return {
    A: fixColor(src?.A, DEFAULT_PAINT.A),
    B: fixColor(src?.B, DEFAULT_PAINT.B),
    G: fixColor(src?.G, DEFAULT_PAINT.G),
  };
}
// Fix one loadout-shaped object in place: old single back slot, missing or unknown slots.
function fixLoadout(lo, owned) {
  lo = obj(lo) ? { ...lo } : {};
  if (lo.back !== undefined) { if (!lo.bl) lo.bl = lo.back; delete lo.back; } // v1 had one back slot
  if (lo.flair && PARTS[lo.flair]?.kind === 'hat') { if (!lo.hat || lo.hat === 'h_none') lo.hat = lo.flair; lo.flair = 'f_none'; } // worn hats split out of flair into hat
  for (const k of Object.keys(DEFAULT_LOADOUT)) if (!PARTS[lo[k]] || PARTS[lo[k]].kind !== SLOT_KIND[k] || (owned && !owned.includes(lo[k]))) lo[k] = DEFAULT_LOADOUT[k];
  for (const k of Object.keys(lo)) if (!(k in DEFAULT_LOADOUT)) delete lo[k];
  return lo;
}

// Bring any earlier save shape up to the current one. Pure: takes parsed JSON, returns a valid save.
//  v1: single `back` slot, no tiers/builds/exts.   v2: left/right back slots.
//  v3: shoulder, weapon-mod, dash, tuning, knack, coat and flair slots.   v4: version stamp, key binds, onboarding flags, `broke`.
//  v5: everything added since without a bump — settings gore, diff, arrive, fx, plain and the comfort/controller block; seenParts;
//      outfit names; per-mission `side` and `diff`; `survey`; `story`; `recovered`; `met`. Mission records are now checked field by field.
// Every step is written so it also repairs a damaged save of the current version: migrate() never assumes `v` is honest.
/** @param {unknown} raw parsed JSON of any age or state  @returns {HP.Save} */
export function migrate(raw) {
  const f = freshSave();
  const r = obj(raw);
  if (!r) return f;
  const s = { ...f, ...r };
  s.scrap = Number.isFinite(+s.scrap) ? Math.max(0, Math.round(+s.scrap)) : f.scrap;
  const rawSt = obj(r.settings) || {};
  /** @type {Record<string, string>} */
  const rawBinds = obj(rawSt.binds) || {};
  /** @type {Record<string, string>} */
  const cleanBinds = { ...DEFAULT_BINDS };
  for (const k of Object.keys(DEFAULT_BINDS)) {
    const bv = rawBinds[k];
    if (typeof bv === 'string' && bv.length > 0 && bv.length <= 24) cleanBinds[k] = bv;
  }
  const rawPb = obj(rawSt.padBinds) || {};
  /** @type {Record<string, number>} */
  const cleanPb = {};
  for (const k of Object.keys(rawPb)) {
    if (Number.isInteger(rawPb[k]) && rawPb[k] >= 0 && rawPb[k] <= 15) cleanPb[k] = rawPb[k];
  }
  /** @type {HP.Settings} */
  const st = {
    volume: clampNum(rawSt.volume, 0, 1, DEFAULT_SETTINGS.volume),
    music: clampNum(rawSt.music, 0, 1, DEFAULT_SETTINGS.music),
    fx: clampNum(rawSt.fx, 0, 1, DEFAULT_SETTINGS.fx), // effects volume, separate from music (older saves get the default)
    rows: pickNum(rawSt.rows, [540, 720, 810, 900], DEFAULT_SETTINGS.rows), // the older, coarser sizes (360, 450) are gone
    shake: clampNum(rawSt.shake, 0, 1.5, DEFAULT_SETTINGS.shake),
    fxq: pickNum(rawSt.fxq, [0, 1, 2], DEFAULT_SETTINGS.fxq),
    calmFlash: flagBit(rawSt.calmFlash, DEFAULT_SETTINGS.calmFlash),
    calmWarp: flagBit(rawSt.calmWarp, DEFAULT_SETTINGS.calmWarp),
    speed: pickNum(rawSt.speed, [0.7, 0.85, 1], DEFAULT_SETTINGS.speed),
    text: pickNum(rawSt.text, [1, 1.15, 1.3], DEFAULT_SETTINGS.text),
    calm: flagBit(rawSt.calm, DEFAULT_SETTINGS.calm),
    gore: pickNum(rawSt.gore, [0, 1, 2], DEFAULT_SETTINGS.gore), // war-layer remains: 2 full, 1 reduced, 0 off
    arrive: pickNum(rawSt.arrive, [0, 1], DEFAULT_SETTINGS.arrive), // arrival sequences: 1 full, 0 short
    diff: pickNum(rawSt.diff, [0, 1, 2], DEFAULT_SETTINGS.diff), // difficulty: 0 gentle, 1 standard, 2 spicy
    plain: flagBit(rawSt.plain, DEFAULT_SETTINGS.plain),
    binds: cleanBinds,
    cb: flagBit(rawSt.cb, DEFAULT_SETTINGS.cb),
    fringe: flagBit(rawSt.fringe, DEFAULT_SETTINGS.fringe),
    captions: flagBit(rawSt.captions, DEFAULT_SETTINGS.captions),
    toggleDash: flagBit(rawSt.toggleDash, DEFAULT_SETTINGS.toggleDash),
    toggleFire: flagBit(rawSt.toggleFire, DEFAULT_SETTINGS.toggleFire),
    autoFire: flagBit(rawSt.autoFire, DEFAULT_SETTINGS.autoFire),
    assist: flagBit(rawSt.assist, DEFAULT_SETTINGS.assist),
    bigMap: flagBit(rawSt.bigMap, DEFAULT_SETTINGS.bigMap),
    rumble: pickNum(rawSt.rumble, [0, 0.5, 1], DEFAULT_SETTINGS.rumble),
    padDz: clampNum(rawSt.padDz, 0.05, 0.5, DEFAULT_SETTINGS.padDz),
    padSens: clampNum(rawSt.padSens, 0.5, 1.6, DEFAULT_SETTINGS.padSens),
    padInvert: flagBit(rawSt.padInvert, DEFAULT_SETTINGS.padInvert),
    padSwap: flagBit(rawSt.padSwap, DEFAULT_SETTINGS.padSwap),
    padBinds: cleanPb,
  };
  if (rawSt.deployKey !== undefined) {
    if (rawSt.deployKey === 0 || rawSt.deployKey === 1 || rawSt.deployKey === '0' || rawSt.deployKey === '1' || typeof rawSt.deployKey === 'boolean') {
      st.deployKey = +rawSt.deployKey ? 1 : 0; // unset follows !app._autoDeploy (loading.js)
    }
  }
  s.settings = st;
  s.owned = [...new Set([...STARTER_OWNED, DEFAULT_PILOT, ...(Array.isArray(r.owned) ? r.owned : []).filter((id) => PARTS[id] || MODS[id])])];
  if (!PILOTS[s.pilot] || !s.owned.includes(s.pilot)) s.pilot = DEFAULT_PILOT;
  s.tiers = obj(r.tiers) || {};
  for (const k of Object.keys(s.tiers)) if (!PARTS[k]) delete s.tiers[k];
  s.missions = {}; // only known mission ids, only the fields a record has, each of the right type
  { const src = obj(r.missions) || {};
    for (const k of Object.keys(src)) { const v = obj(src[k]); if (!v || !/^m([1-9]|10)$/.test(k)) continue;
      const rec = { cleared: !!v.cleared, best: Number.isFinite(+v.best) && +v.best > 0 ? +v.best : 0 };
      if (v.side) rec.side = true;
      if ([0, 1, 2].includes(v.diff)) rec.diff = v.diff;
      s.missions[k] = rec; } }
  s.survey = {}; // charts are only pictures: anything not shaped like one is dropped, never repaired
  { const src = obj(r.survey) || {}, num = (v) => typeof v === 'number' && Number.isFinite(v), pts = (a, n) => (Array.isArray(a) ? a.filter((p) => Array.isArray(p) && num(p[0]) && num(p[1])).slice(0, n) : []);
    for (const k of Object.keys(src)) { const v = obj(src[k]); if (!v || !/^m\d+$/.test(k)) continue;
      s.survey[k] = { t: Array.isArray(v.t) && v.t.length === 4 && v.t.every(num) ? v.t : null, g: pts(v.g, 24), o: pts(v.o, 10), s: Array.isArray(v.s) && num(v.s[0]) && num(v.s[1]) ? v.s.slice(0, 4) : null, mb: Array.isArray(v.mb) && num(v.mb[0]) && num(v.mb[1]) ? v.mb.slice(0, 3) : null, sn: Array.isArray(v.sn) && v.sn.length === 2 && v.sn.every((q) => typeof q === 'string') ? v.sn.map((q) => q.slice(0, 60)) : null, sp: Array.isArray(v.sp) ? v.sp.filter((q) => typeof q === 'string').slice(0, 4) : [] }; } }
  for (const k of Object.keys(s.missions)) { const rec = obj(s.missions[k]); if (rec && rec.diff !== undefined && ![0, 1, 2].includes(rec.diff)) delete rec.diff; } // diff: the hardest setting the mission has been cleared on
  s.seen = obj(r.seen) || {};
  s.tut = obj(r.tut) || {};
  s.met = obj(r.met) || {};
  s.paint = fixPaint(r.paint);
  s.theme = r.theme === 'horror' ? 'horror' : 'cozy';
  s.broke = !!r.broke || s.theme === 'horror' || !!s.seen.m5_post; // older saves did not record the break
  s.loadout = fixLoadout(r.loadout, s.owned);
  s.exts = (Array.isArray(r.exts) ? r.exts : []).filter((id) => EXTS[id] && s.owned.includes(id)).slice(0, extSlots(s.loadout));
  s.builds = (Array.isArray(r.builds) ? r.builds : []).slice(0, 4).map((b) => (obj(b) ? { loadout: fixLoadout(b.loadout, null), paint: fixPaint(b.paint), pilot: PILOTS[b.pilot] ? b.pilot : DEFAULT_PILOT, exts: (Array.isArray(b.exts) ? b.exts : []).filter((id) => EXTS[id]), ...(typeof b.name === 'string' && b.name.trim() ? { name: b.name.trim().slice(0, 22) } : {}) } : null));
  s.seenParts = Array.isArray(r.seenParts) ? [...new Set(r.seenParts.filter((id) => PARTS[id]))] : null;
  s.last = obj(r.last);
  s.recovered = Number.isFinite(+r.recovered) ? Math.max(0, Math.round(+r.recovered)) : 0;
  { // rewards claimed, challenge cards and second service: lists of short strings under known mission ids, nothing else
    const mid = (k) => /^m([1-9]|10)$/.test(k), strs = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string' && x.length < 16))].slice(0, 12) : []);
    s.tops = [...new Set([...TOP_STARTER, ...(Array.isArray(r.tops) ? r.tops : []).filter((id) => TOP_BY[id])])]; s.topPick = cleanPick({ tops: s.tops, topPick: Array.isArray(r.topPick) ? r.topPick : [] });
    s.claims = {}; { const c = obj(r.claims) || {}; for (const k in c) if (mid(k)) s.claims[k] = strs(c[k]); }
    s.cards = {}; { const c = obj(r.cards) || {}; for (const k in c) if (mid(k)) s.cards[k] = strs(c[k]); }
    const sec = obj(r.second) || {}, cl = obj(sec.cleared) || {}; s.second = { on: sec.on === true, cleared: {} }; for (const k in cl) if (mid(k) && cl[k] === true) s.second.cleared[k] = true;
    if (!(s.missions && s.missions.m10 && s.missions.m10.cleared)) s.second.on = false; // not open until the last mission is done
  }
  // The story was retold (the sequel, then the one-in-five telling). A save made under an older telling keeps its parts,
  // coins, cleared missions and the layer it had reached, but hears the scenes and the ending again.
  if ((Number(r.story) || 1) !== STORY_VERSION) { s.seen = {}; s.finished = false; }
  s.story = STORY_VERSION;
  s.v = SAVE_VERSION;
  return s;
}

// Read one slot. A save that cannot be parsed is not thrown away: its raw text is kept under `<key>-corrupt` and the player is
// told (SAVE_STATUS). A save stamped by a newer build is kept under `<key>-newer` before this build's shape replaces it.
/** @returns {HP.Save} */
export function loadSave(slot = currentSlot()) {
  const ls = store(), key = keyOf(slot);
  let raw = null;
  try { raw = ls ? ls.getItem(key) : null; } catch { raw = null; }
  if (!raw) return freshSave();
  let parsed;
  try { parsed = JSON.parse(raw); } catch {
    SAVE_STATUS.corrupt = true;
    try { ls?.setItem(key + '-corrupt', raw); } catch { /* nowhere to keep it */ }
    return freshSave();
  }
  if (parsed && typeof parsed === 'object' && Number(parsed.v) > SAVE_VERSION) {
    SAVE_STATUS.newer = true;
    try { ls?.setItem(key + '-newer', raw); } catch { /* nowhere to keep it */ }
  }
  try { return migrate(parsed); } catch {
    SAVE_STATUS.corrupt = true;
    try { ls?.setItem(key + '-corrupt', raw); } catch { /* nowhere to keep it */ }
    return freshSave();
  }
}

/** @type {HP.SlotInfo[] | null} */
let _slotCache = null;

// Returns false when the browser would not store it (private mode, quota). The first failure is flagged for the menu to report.
/** @param {HP.Save} s */
export function writeSave(s, slot = currentSlot()) {
  _slotCache = null;
  try { const ls = store(); if (!ls) throw new Error('no storage'); ls.setItem(keyOf(slot), JSON.stringify(s)); return true; } catch { SAVE_STATUS.writeFailed = true; return false; }
}

// Start over in this slot. The small things kept beside the save go with it (the mission list's last pick, the tuning panel).
export function wipeSave(slot = currentSlot()) {
  _slotCache = null;
  const ls = store(); if (!ls) return;
  for (const k of [keyOf(slot), 'hp.ui.mission', 'harvest-protocol-tune-v1']) { try { ls.removeItem(k); } catch { /* ignore */ } }
}

// ---- slots, export, import ----
export function setSlot(n) { _slotCache = null; try { if (Number.isInteger(n) && n >= 0 && n < SLOTS) store()?.setItem(SLOT_KEY + NS, String(n)); } catch { /* ignore */ } }
// A one-line summary of each slot for the menu: null when empty.
export function slotInfo() {
  if (_slotCache) return _slotCache;
  /** @type {HP.SlotInfo[]} */
  const out = [];
  for (let i = 0; i < SLOTS; i++) {
    let info = null;
    try { const raw = store()?.getItem(keyOf(i)); if (raw) { const s = migrate(JSON.parse(raw)); info = { cleared: Object.values(s.missions).filter((m) => m.cleared).length, scrap: s.scrap, owned: s.owned.length, finished: !!s.finished }; } } catch { info = { broken: true }; }
    out.push(info);
  }
  _slotCache = out;
  return out;
}
const _te = new TextEncoder(), _td = new TextDecoder('utf-8', { fatal: true });
const B64 = {
  enc: (t) => {
    const bytes = _te.encode(t);
    if (typeof btoa !== 'function') return Buffer.from(bytes).toString('base64');
    let bin = '';
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(bin);
  },
  dec: (t) => {
    if (typeof atob !== 'function') return _td.decode(Buffer.from(t, 'base64'));
    const bin = atob(t), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return _td.decode(bytes);
  },
};
// The save as one copyable line ("HP1:" + base64 of the JSON). Nothing but the save is in it.
/** @param {HP.Save} s */
export function exportSave(s) { return 'HP1:' + B64.enc(JSON.stringify(s)); }
// The reverse. Accepts the copyable line or plain JSON; throws with a readable message when it is neither. Always migrated,
// so a hand-edited or older export comes back as a valid save.
/** @param {string} text  @returns {HP.Save} */
export function importSave(text) {
  const t = String(text || '').trim();
  if (!t) throw new Error('Nothing to import.');
  let parsed;
  try { parsed = JSON.parse(t.startsWith('HP1:') ? B64.dec(t.slice(4)) : t); } catch { throw new Error('That is not a Harvest Protocol save.'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !('owned' in parsed || 'missions' in parsed || 'scrap' in parsed)) throw new Error('That is not a Harvest Protocol save.');
  return migrate(parsed);
}
