import { DEFAULT_LOADOUT, DEFAULT_PAINT, STARTER_OWNED, PARTS, extSlots } from '../mech/parts.js';
import { MODS, PILOTS, EXTS, DEFAULT_PILOT } from '../mech/mods.js';

const KEY = 'harvest-protocol-save-v1';
export const SAVE_VERSION = 4;

// Payout rules, shared by the results screen and the mission card.
// payout scales every mission's listed reward; repeat is the share paid for replaying a cleared mission.
export const ECON = { payout: 1.35, repeat: 0.6, par: 0.25, hull: 0.2, flawless: 0.1, loseKeep: 0.5 };

// Actions the player can rebind. Each maps to the key code the game logic reads.
export const BIND_ACTIONS = [
  ['up', 'KeyW', ['Move up', 'Move up']], ['down', 'KeyS', ['Move down', 'Move down']], ['left', 'KeyA', ['Move left', 'Move left']], ['right', 'KeyD', ['Move right', 'Move right']],
  ['dash', 'Space', ['Dash', 'Dash']], ['special', 'KeyF', ['Driver special', 'Pilot special']], ['packL', 'KeyQ', ['Left pack', 'L back unit']], ['packR', 'KeyE', ['Right pack', 'R back unit']], ['vent', 'KeyR', ['Cool off', 'Vent heat']],
];
export const DEFAULT_BINDS = Object.fromEntries(BIND_ACTIONS.map(([a, c]) => [a, c]));
const DEFAULT_SETTINGS = { volume: 0.7, music: 0.6, rows: 720, shake: 1, fxq: 2, calmFlash: 0, calmWarp: 0, speed: 1, text: 1, calm: 0, binds: { ...DEFAULT_BINDS } };

export function freshSave() {
  return {
    v: SAVE_VERSION,
    scrap: 300,
    owned: [...new Set([...STARTER_OWNED, DEFAULT_PILOT])],
    pilot: DEFAULT_PILOT,
    exts: [],
    loadout: { ...DEFAULT_LOADOUT },
    paint: { ...DEFAULT_PAINT },
    missions: {}, // id -> { cleared, best }
    theme: 'cozy',
    seen: {},
    tut: {}, // onboarding steps already done
    tiers: {},
    builds: [],
    last: null, // how the last mission went, for Tabs to remark on
    broke: false,
    started: false,
    finished: false,
    settings: { ...DEFAULT_SETTINGS, binds: { ...DEFAULT_BINDS } },
  };
}

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
// Fix one loadout-shaped object in place: old single back slot, missing or unknown slots.
function fixLoadout(lo, owned) {
  lo = obj(lo) ? { ...lo } : {};
  if (lo.back !== undefined) { if (!lo.bl) lo.bl = lo.back; delete lo.back; } // v1 had one back slot
  for (const k of Object.keys(DEFAULT_LOADOUT)) if (!PARTS[lo[k]] || (owned && !owned.includes(lo[k]))) lo[k] = DEFAULT_LOADOUT[k];
  for (const k of Object.keys(lo)) if (!(k in DEFAULT_LOADOUT)) delete lo[k];
  return lo;
}

// Bring any earlier save shape up to the current one. Pure: takes parsed JSON, returns a valid save.
//  v1: single `back` slot, no tiers/builds/exts.   v2: left/right back slots.
//  v3: shoulder, weapon-mod, dash, tuning, knack, coat and flair slots.   v4: version stamp, key binds, onboarding flags, `broke`.
export function migrate(raw) {
  const f = freshSave();
  const r = obj(raw);
  if (!r) return f;
  const s = { ...f, ...r };
  s.scrap = Number.isFinite(+s.scrap) ? Math.max(0, Math.round(+s.scrap)) : f.scrap;
  s.settings = { ...DEFAULT_SETTINGS, ...(obj(r.settings) || {}) };
  if (![540, 720, 810, 900].includes(+s.settings.rows)) s.settings.rows = DEFAULT_SETTINGS.rows; // the older, coarser sizes (360, 450) are gone
  s.settings.rows = +s.settings.rows;
  s.settings.binds = { ...DEFAULT_BINDS, ...(obj(s.settings.binds) || {}) };
  for (const k of Object.keys(s.settings.binds)) if (!(k in DEFAULT_BINDS) || typeof s.settings.binds[k] !== 'string') delete s.settings.binds[k];
  s.settings.binds = { ...DEFAULT_BINDS, ...s.settings.binds };
  s.owned = [...new Set([...STARTER_OWNED, DEFAULT_PILOT, ...(Array.isArray(r.owned) ? r.owned : []).filter((id) => PARTS[id] || MODS[id])])];
  if (!PILOTS[s.pilot] || !s.owned.includes(s.pilot)) s.pilot = DEFAULT_PILOT;
  s.tiers = obj(r.tiers) || {};
  for (const k of Object.keys(s.tiers)) if (!PARTS[k]) delete s.tiers[k];
  s.missions = obj(r.missions) || {};
  s.seen = obj(r.seen) || {};
  s.tut = obj(r.tut) || {};
  s.paint = { ...DEFAULT_PAINT, ...(obj(r.paint) || {}) };
  s.theme = r.theme === 'horror' ? 'horror' : 'cozy';
  s.broke = !!r.broke || s.theme === 'horror' || !!s.seen.m5_post; // older saves did not record the break
  s.loadout = fixLoadout(r.loadout, s.owned);
  s.exts = (Array.isArray(r.exts) ? r.exts : []).filter((id) => EXTS[id] && s.owned.includes(id)).slice(0, extSlots(s.loadout));
  s.builds = (Array.isArray(r.builds) ? r.builds : []).slice(0, 4).map((b) => (obj(b) ? { loadout: fixLoadout(b.loadout, null), paint: { ...DEFAULT_PAINT, ...(obj(b.paint) || {}) }, pilot: PILOTS[b.pilot] ? b.pilot : DEFAULT_PILOT, exts: (Array.isArray(b.exts) ? b.exts : []).filter((id) => EXTS[id]) } : null));
  s.last = obj(r.last);
  s.v = SAVE_VERSION;
  return s;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshSave();
    return migrate(JSON.parse(raw));
  } catch {
    return freshSave();
  }
}

export function writeSave(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
}

export function wipeSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
