// Keyboard, mouse and gamepad state.
// Game logic reads fixed key codes (KeyW, Space, KeyF ...). Rebinding and the gamepad are both mapped onto those codes here,
// so nothing downstream needs to know which device or key was used.
const DEFAULTS = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', dash: 'Space', special: 'KeyF', packL: 'KeyQ', packR: 'KeyE', vent: 'KeyR' };
// Standard-mapping gamepad buttons -> the code they stand for. Triggers are the two weapons.
const PAD_KEYS = { 0: 'Space', 1: 'KeyR', 2: 'KeyR', 3: 'KeyF', 4: 'KeyQ', 5: 'KeyE', 10: 'Space' };
const PAD_MB = { 6: 0, 7: 2 };

export const BIND_DEFAULTS = DEFAULTS;
// Keys the game keeps for itself: they cannot be given to an action.
export const RESERVED_KEYS = ['Escape', 'Tab', 'F9', 'Backquote', 'KeyG', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight'];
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

export class Input {
  constructor(el) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mx = window.innerWidth / 2; this.my = window.innerHeight / 2;
    this.mb = [false, false, false];
    this.mPressed = [false, false, false];
    this.enabled = true;
    this.map = {}; // physical code -> logical code (or null when that key was given away)
    this.padAxis = [0, 0]; this.padPrev = []; this.padKeys = new Set(); this.padOn = false; this.padAim = false;
    this.onPad = null; // (name) => void, for menus: 'start', 'a', 'b'
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const c = this.logical(e.code);
      if (c) { this.keys.add(c); this.pressed.add(c); }
      if (['Space', 'Tab'].includes(e.code) && this.captureKeys) e.preventDefault();
      this.padAim = false;
    });
    window.addEventListener('keyup', (e) => { const c = this.logical(e.code); if (c) this.keys.delete(c); });
    window.addEventListener('blur', () => { this.keys.clear(); this.pressed.clear(); this.padKeys.clear(); this.padPrev = []; this.mb = [false, false, false]; });
    window.addEventListener('mousemove', (e) => { this.mx = e.clientX; this.my = e.clientY; this.padAim = false; });
    el.addEventListener('mousedown', (e) => { if (e.button > 2) return; this.mb[e.button] = true; this.mPressed[e.button] = true; });
    window.addEventListener('mouseup', (e) => { if (e.button <= 2) this.mb[e.button] = false; });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    this.captureKeys = false;
  }

  // binds: { action: physical key code }. Keys not mentioned keep their usual meaning.
  setBinds(binds) {
    this.map = buildKeyMap(binds); this.keys.clear(); this.pressed.clear(); // a key held (or just pressed) under the old layout must not carry over
  }
  logical(code) { return code in this.map ? this.map[code] : code; }

  down(...codes) { for (const c of codes) if (this.keys.has(c) || this.padKeys.has(c)) return true; return false; }
  hit(...codes) { for (const c of codes) if (this.pressed.has(c)) return true; return false; }
  endFrame() { this.pressed.clear(); this.mPressed = [false, false, false]; }
  axis() {
    let x = 0, y = 0;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.down('KeyW', 'ArrowUp')) y += 1;
    if (this.down('KeyS', 'ArrowDown')) y -= 1;
    if (!x && !y && (this.padAxis[0] || this.padAxis[1])) return [this.padAxis[0], this.padAxis[1]];
    return [x, y];
  }

  // Read the first connected gamepad. Call once per frame, before the game reads input.
  // Left stick moves, right stick aims (the cursor is placed around the screen centre, where the frame stands),
  // LT / RT fire the left / right weapon, A dash, X or B vent, Y special, LB / RB packs, Start pause.
  poll() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) if (p && p.connected && p.buttons.length >= 10) { gp = p; break; }
    if (!gp) { if (this.padOn) { for (const i in PAD_MB) if (this.padPrev[i]) this.mb[PAD_MB[i]] = false; this.padOn = false; this.padAim = false; this.padAxis = [0, 0]; this.padKeys.clear(); this.padPrev = []; } return; } // an unplugged pad lets go of its triggers
    this.padOn = true;
    const dz = (v) => (Math.abs(v) < 0.22 ? 0 : (v - Math.sign(v) * 0.22) / 0.78);
    const lx = dz(gp.axes[0] || 0), ly = dz(gp.axes[1] || 0), rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
    // d-pad doubles as movement
    const dx = (gp.buttons[15]?.pressed ? 1 : 0) - (gp.buttons[14]?.pressed ? 1 : 0), dy = (gp.buttons[12]?.pressed ? 1 : 0) - (gp.buttons[13]?.pressed ? 1 : 0);
    this.padAxis = [dx || lx, dy || -ly];
    if (rx || ry) {
      const l = Math.hypot(rx, ry) || 1, R = Math.min(window.innerWidth, window.innerHeight) * 0.3;
      this.mx = window.innerWidth / 2 + (rx / l) * R * Math.min(1, l * 1.2); this.my = window.innerHeight / 2 + (ry / l) * R * Math.min(1, l * 1.2);
      this.padAim = true;
    }
    for (let i = 0; i < gp.buttons.length; i++) {
      const b = gp.buttons[i], on = !!(b && (b.pressed || b.value > 0.35)), was = !!this.padPrev[i];
      if (on === was) continue;
      this.padPrev[i] = on;
      if (i in PAD_KEYS) { const c = PAD_KEYS[i]; if (on) { this.padKeys.add(c); this.pressed.add(c); } else if (!Object.entries(PAD_KEYS).some(([j, k]) => k === c && +j !== i && this.padPrev[j])) this.padKeys.delete(c); }
      if (i in PAD_MB) { const m = PAD_MB[i]; this.mb[m] = on; if (on) this.mPressed[m] = true; }
      if (on && this.onPad) { if (i === 9) this.onPad('start'); else if (i === 0) this.onPad('a'); else if (i === 1) this.onPad('b'); }
    }
  }
}
