// @ts-check
// Keyboard, mouse and gamepad state.
// Game logic reads fixed codes (KeyW, Space, KeyF, KeyG ..., and the mouse buttons through `mb`). Rebinding and the gamepad are
// both mapped onto those codes here, so nothing downstream needs to know which device or key was used.
// The two weapons, the interact key and pause are actions like any other: 'Mouse0' / 'Mouse2' are the codes of the mouse buttons.
const DEFAULTS = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', dash: 'Space', special: 'KeyF', packL: 'KeyQ', packR: 'KeyE', vent: 'KeyR', interact: 'KeyG', fireL: 'Mouse0', fireR: 'Mouse2', pause: 'Escape' };
// Standard-mapping gamepad buttons -> the action they stand for. Triggers are the two weapons, X is interact, L3 sprints.
export const PAD_DEFAULTS = { dash: 0, vent: 1, interact: 2, special: 3, packL: 4, packR: 5, fireL: 6, fireR: 7, pause: 9, sprint: 10 };
export const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right'];
const PAD_ALSO = { 11: 'dash' }; // clicking the right stick also dashes

export const BIND_DEFAULTS = DEFAULTS;
// Keys the game keeps for itself: they cannot be given to an action.
export const RESERVED_KEYS = ['Tab', 'F9', 'Backquote', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'Mouse1'];
const MOUSE = /^Mouse([0-2])$/;
// binds { action: physical code } -> { physical code: logical code | null }. A default key that was given away maps to null
// unless another action now uses it.
export function buildKeyMap(binds) {
  const map = {};
  for (const [a, def] of Object.entries(DEFAULTS)) { const b = (binds && binds[a]) || def; if (b !== def && !(def in map)) map[def] = null; }
  for (const [a, def] of Object.entries(DEFAULTS)) { const b = (binds && binds[a]) || def; if (b !== def) map[b] = def; }
  return map;
}
// Give `code` to `action`, swapping with whichever action held it. Returns the new binds, or null when the key is reserved or unknown.
export function rebindKey(binds, action, code) {
  if (!(action in DEFAULTS) || typeof code !== 'string' || !code || RESERVED_KEYS.includes(code)) return null;
  const nb = { ...DEFAULTS, ...(binds || {}) }, old = nb[action];
  for (const k of Object.keys(nb)) if (k !== action && nb[k] === code) nb[k] = old;
  nb[action] = code;
  return nb;
}
// Gamepad: give button `index` to `action`, swapping with whichever action held it. Returns the new table or null.
export function rebindPad(padBinds, action, index) {
  if (!(action in PAD_DEFAULTS) || !Number.isInteger(index) || index < 0 || index > 15) return null;
  const nb = { ...PAD_DEFAULTS, ...(padBinds || {}) }, old = nb[action];
  for (const k of Object.keys(nb)) if (k !== action && nb[k] === index) nb[k] = old;
  nb[action] = index;
  return nb;
}
// { action: button } -> { button: logical code }
export function buildPadMap(padBinds) {
  const t = { ...PAD_DEFAULTS, ...(padBinds || {}) }, map = {};
  for (const [a, i] of Object.entries(t)) if (a in PAD_DEFAULTS && Number.isInteger(i)) map[i] = DEFAULTS[a];
  for (const [i, a] of Object.entries(PAD_ALSO)) if (!(i in map)) map[i] = DEFAULTS[a];
  return map;
}
export const PAD_CFG = { dz: 0.22, sens: 1, invert: 0, swap: 0, rumble: 1 };

export class Input {
  constructor(el) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mx = window.innerWidth / 2; this.my = window.innerHeight / 2;
    this.mb = [false, false, false];
    this.phys = [false, false, false]; // what the devices are really holding, before auto-fire
    this.mPressed = [false, false, false];
    this.enabled = true;
    this.map = {}; // physical code -> logical code (or null when that key was given away)
    this.padMap = buildPadMap(null); this.padCfg = { ...PAD_CFG };
    this.padAxis = [0, 0]; this.padPrev = []; this.padKeys = new Set(); this.padOn = false; this.padAim = false; this.padPressed = false;
    this.onPad = null; // (name) => void, for menus: 'start', 'a', 'b'
    this.lastDev = 'kb'; this.onDevice = null; // 'kb' | 'pad': which one the player touched last (prompts show its glyphs)
    this.toggle = { dash: false, fire: false }; // comfort: a press latches instead of having to be held
    this._gp = null;
    const dev = (d) => { if (this.lastDev !== d) { this.lastDev = d; if (this.onDevice) this.onDevice(d); } };
    const press = (c, on) => { // one logical code going down or up, whatever produced it
      const m = MOUSE.exec(c);
      if (m) {
        const i = +m[1];
        if (this.toggle.fire && i !== 1) { if (on) { this.phys[i] = !this.phys[i]; if (this.phys[i]) this.mPressed[i] = true; } }
        else { this.phys[i] = on; if (on) this.mPressed[i] = true; }
        this.mb[i] = this.phys[i];
        return;
      }
      if (this.toggle.dash && c === 'Space') { if (on) { if (this.keys.has(c)) this.keys.delete(c); else { this.keys.add(c); this.pressed.add(c); } } return; }
      if (on) { this.keys.add(c); this.pressed.add(c); } else this.keys.delete(c);
    };
    this._press = press;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const c = this.logical(e.code);
      if (c) press(c, true);
      if (['Space', 'Tab'].includes(e.code) && this.captureKeys) e.preventDefault();
      this.padAim = false; dev('kb');
    });
    window.addEventListener('keyup', (e) => { const c = this.logical(e.code); if (c) press(c, false); });
    window.addEventListener('blur', () => { this.keys.clear(); this.pressed.clear(); this.padKeys.clear(); this.padPrev = []; this.padPressed = false; this.mb = [false, false, false]; this.phys = [false, false, false]; });
    window.addEventListener('mousemove', (e) => { this.mx = e.clientX; this.my = e.clientY; this.padAim = false; if (e.movementX || e.movementY) dev('kb'); });
    el.addEventListener('mousedown', (e) => { if (e.button > 2) return; const c = this.logical('Mouse' + e.button); if (c) press(c, true); dev('kb'); });
    window.addEventListener('mouseup', (e) => { if (e.button > 2) return; const c = this.logical('Mouse' + e.button); if (c) press(c, false); });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    this.captureKeys = false;
  }

  // binds: { action: physical key code }. Keys not mentioned keep their usual meaning.
  setBinds(binds) {
    this.map = buildKeyMap(binds); this.keys.clear(); this.pressed.clear(); // a key held (or just pressed) under the old layout must not carry over
  }
  // pad: { binds: { action: button }, dz, sens, invert, swap, rumble }
  setPad(cfg) { cfg = cfg || {}; this.padMap = buildPadMap(cfg.binds); for (const k in PAD_CFG) this.padCfg[k] = Number.isFinite(+cfg[k]) ? +cfg[k] : PAD_CFG[k]; this.padKeys.clear(); }
  setToggles(dash, fire) { this.toggle.dash = !!dash; this.toggle.fire = !!fire; if (!fire) { /* nothing latched */ } this.keys.delete('Space'); this.phys = [false, false, false]; this.mb = [false, false, false]; }
  logical(code) { return code in this.map ? this.map[code] : code; }

  down(...codes) { for (const c of codes) if (this.keys.has(c) || this.padKeys.has(c)) return true; return false; }
  hit(...codes) { for (const c of codes) if (this.pressed.has(c)) return true; return false; }
  endFrame() { this.pressed.clear(); this.padPressed = false; this.mPressed = [false, false, false]; }
  axis() {
    let x = 0, y = 0;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.down('KeyW', 'ArrowUp')) y += 1;
    if (this.down('KeyS', 'ArrowDown')) y -= 1;
    if (!x && !y && (this.padAxis[0] || this.padAxis[1])) return [this.padAxis[0], this.padAxis[1]];
    return [x, y];
  }
  // Comfort auto-fire: both weapons are held for as long as `on` is passed each frame; the devices take over again when it stops.
  autoFire(on) { for (const i of [0, 2]) { const v = this.phys[i] || !!on; if (v && !this.mb[i]) this.mPressed[i] = true; this.mb[i] = v; } }
  rumble(strength = 0.5, ms = 120) {
    const gp = this._gp, k = this.padCfg.rumble; if (!gp || !k || this.lastDev !== 'pad') return;
    try { const a = gp.vibrationActuator; if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strength * k), weakMagnitude: Math.min(1, strength * k * 0.6) }); } catch (e) { /* no motor */ }
  }

  // Read the first connected gamepad. Call once per frame, before the game reads input.
  // One stick moves, the other aims: the cursor is placed around the screen centre, where the frame stands, and how far the stick
  // is pushed sets how far out it sits, so near and far can both be aimed at.
  poll() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) if (p && p.connected && p.buttons.length >= 10) { gp = p; break; }
    this._gp = gp;
    if (!gp) { if (this.padOn) { for (const i of [0, 2]) { this.phys[i] = false; this.mb[i] = false; } this.padOn = false; this.padAim = false; this.padAxis = [0, 0]; this.padKeys.clear(); this.padPrev = []; } return; } // an unplugged pad lets go of its triggers
    this.padOn = true;
    const C = this.padCfg, d0 = Math.min(0.6, Math.max(0.05, C.dz));
    const dz = (v) => (Math.abs(v) < d0 ? 0 : (v - Math.sign(v) * d0) / (1 - d0));
    let lx = dz(gp.axes[0] || 0), ly = dz(gp.axes[1] || 0), rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
    if (C.swap) { [lx, rx] = [rx, lx]; [ly, ry] = [ry, ly]; }
    if (C.invert) ry = -ry;
    // d-pad doubles as movement
    const dx = (gp.buttons[15]?.pressed ? 1 : 0) - (gp.buttons[14]?.pressed ? 1 : 0), dy = (gp.buttons[12]?.pressed ? 1 : 0) - (gp.buttons[13]?.pressed ? 1 : 0);
    this.padAxis = [dx || lx, dy || -ly];
    let touched = !!(lx || ly || dx || dy);
    if (rx || ry) {
      const l = Math.hypot(rx, ry) || 1, R = Math.min(window.innerWidth, window.innerHeight) * 0.44, k = Math.min(1, Math.pow(Math.min(1, l), 1.4) * C.sens);
      this.mx = window.innerWidth / 2 + (rx / l) * R * k; this.my = window.innerHeight / 2 + (ry / l) * R * k;
      this.padAim = true; touched = true;
    }
    for (let i = 0; i < gp.buttons.length; i++) {
      const b = gp.buttons[i], on = !!(b && (b.pressed || b.value > 0.35)), was = !!this.padPrev[i];
      if (on === was) continue;
      this.padPrev[i] = on; touched = true;
      if (on) this.padPressed = true;
      if (this.padWait) { if (on) { const f = this.padWait; this.padWait = null; f(i); } continue; } // the settings panel is waiting for a button
      const c = this.padMap[i];
      if (c === 'Escape') { if (on && this.onPad) this.onPad('start'); }
      else if (c) {
        const m = MOUSE.exec(c);
        if (m) this._press(c, on);
        else if (this.toggle.dash && c === 'Space') { if (on) { if (this.padKeys.has(c)) this.padKeys.delete(c); else { this.padKeys.add(c); this.pressed.add(c); } } }
        else if (on) { this.padKeys.add(c); this.pressed.add(c); }
        else if (!Object.entries(this.padMap).some(([j, k]) => k === c && +j !== i && this.padPrev[j])) this.padKeys.delete(c);
      }
      if (on && this.onPad) { if (i === 0) this.onPad('a'); else if (i === 1) this.onPad('b'); }
    }
    if (touched && this.lastDev !== 'pad') { this.lastDev = 'pad'; if (this.onDevice) this.onDevice('pad'); }
  }
}
