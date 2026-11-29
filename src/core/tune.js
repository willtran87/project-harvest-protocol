// @ts-check
// Live-tunable feel values. Press ` (backquote) in game to open the panel; changes are saved locally.
export const TUNE_DEFAULTS = {
  recoil: 1, flinch: 1, squash: 1, armSwing: 1, headLead: 1, breathe: 1, crouch: 1, sway: 1, fidget: 1,
  shake: 1, hitstop: 1, twist: 2.0,
  // controls: how quickly the frame answers the stick, the mouse and the dash key
  moveSnap: 1.25, stopGrip: 1.7, reverseGrip: 1.5, turnSnap: 1.15, aimSnap: 1.2, aimEase: 0.22, dashBuffer: 0.14,
  // effects: how many cosmetic particles a busy fight may hold before they are thinned
  fxDensity: 1,
  // war layer: how many remains may lie on the field at once; past that the oldest sinks away, out of sight first (game/remains.js)
  remainsMax: 12,
};
export const TUNE_RANGE = { twist: [0.8, 3.14], moveSnap: [0.6, 2.5], stopGrip: [0.6, 3], reverseGrip: [0.6, 3], turnSnap: [0.6, 2], aimSnap: [0.6, 2.5], aimEase: [0.05, 0.6], dashBuffer: [0, 0.4], fxDensity: [0.3, 2], remainsMax: [6, 30] };
export const TUNE = { ...TUNE_DEFAULTS };
const KEY = 'harvest-protocol-tune-v1';
try { Object.assign(TUNE, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* ignore */ }
export function saveTune() { try { localStorage.setItem(KEY, JSON.stringify(TUNE)); } catch (e) { /* ignore */ } }
export function resetTune() { Object.assign(TUNE, TUNE_DEFAULTS); saveTune(); }
