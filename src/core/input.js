// Keyboard + mouse state.
export class Input {
  constructor(el) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mx = window.innerWidth / 2; this.my = window.innerHeight / 2;
    this.mb = [false, false, false];
    this.mPressed = [false, false, false];
    this.enabled = true;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code);
      if (['Space', 'Tab'].includes(e.code) && this.captureKeys) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mb = [false, false, false]; });
    window.addEventListener('mousemove', (e) => { this.mx = e.clientX; this.my = e.clientY; });
    el.addEventListener('mousedown', (e) => { this.mb[e.button] = true; this.mPressed[e.button] = true; });
    window.addEventListener('mouseup', (e) => { this.mb[e.button] = false; });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    this.captureKeys = false;
  }
  down(...codes) { for (const c of codes) if (this.keys.has(c)) return true; return false; }
  hit(...codes) { for (const c of codes) if (this.pressed.has(c)) return true; return false; }
  endFrame() { this.pressed.clear(); this.mPressed = [false, false, false]; }
  axis() {
    let x = 0, y = 0;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.down('KeyW', 'ArrowUp')) y += 1;
    if (this.down('KeyS', 'ArrowDown')) y -= 1;
    return [x, y];
  }
}
