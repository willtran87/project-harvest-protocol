// Live-tunable feel values. Press ` (backquote) in game to open the panel; changes are saved locally.
export const TUNE_DEFAULTS = {
  recoil: 1, flinch: 1, squash: 1, armSwing: 1, headLead: 1, breathe: 1, crouch: 1, sway: 1, fidget: 1,
  shake: 1, hitstop: 1, twist: 2.0,
};
export const TUNE_RANGE = { twist: [0.8, 3.14] };
export const TUNE = { ...TUNE_DEFAULTS };
const KEY = 'harvest-protocol-tune-v1';
try { Object.assign(TUNE, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* ignore */ }
export function saveTune() { try { localStorage.setItem(KEY, JSON.stringify(TUNE)); } catch (e) { /* ignore */ } }
export function resetTune() { Object.assign(TUNE, TUNE_DEFAULTS); saveTune(); }
