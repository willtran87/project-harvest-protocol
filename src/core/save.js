import { DEFAULT_LOADOUT, DEFAULT_PAINT, STARTER_OWNED, PARTS } from '../mech/parts.js';
import { MODS, PILOTS, EXTS, DEFAULT_PILOT, EXT_SLOTS } from '../mech/mods.js';

const KEY = 'harvest-protocol-save-v1';

export function freshSave() {
  return {
    scrap: 300,
    owned: [...STARTER_OWNED, DEFAULT_PILOT],
    pilot: DEFAULT_PILOT,
    exts: [],
    loadout: { ...DEFAULT_LOADOUT },
    paint: { ...DEFAULT_PAINT },
    missions: {}, // id -> { cleared, best }
    theme: 'cozy',
    seen: {},
    started: false,
    finished: false,
    settings: { volume: 0.7, music: 0.6, rows: 450, shake: 1 },
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshSave();
    const s = { ...freshSave(), ...JSON.parse(raw) };
    s.settings = { ...freshSave().settings, ...(s.settings || {}) };
    s.owned = [...new Set([...STARTER_OWNED, DEFAULT_PILOT, ...s.owned.filter((id) => PARTS[id] || MODS[id])])];
    if (!PILOTS[s.pilot] || !s.owned.includes(s.pilot)) s.pilot = DEFAULT_PILOT;
    s.exts = (Array.isArray(s.exts) ? s.exts : []).filter((id) => EXTS[id] && s.owned.includes(id)).slice(0, EXT_SLOTS);
    for (const k of Object.keys(DEFAULT_LOADOUT)) if (!PARTS[s.loadout[k]] || !s.owned.includes(s.loadout[k])) s.loadout[k] = DEFAULT_LOADOUT[k];
    return s;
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
