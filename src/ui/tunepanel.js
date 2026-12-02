// @ts-check
// Tuning panel: ` (backquote) toggles it. Sliders for motion and feedback strength, plus a frame-rate readout.
import { TUNE, TUNE_DEFAULTS, TUNE_RANGE, saveTune, resetTune } from '../core/tune.js';

const LABEL = {
  recoil: 'Weapon recoil', flinch: 'Hit flinch', squash: 'Squash on impact', armSwing: 'Arm swing', headLead: 'Head lead',
  breathe: 'Breathing', crouch: 'Landing crouch', sway: 'Loose parts sway', fidget: 'Idle fidgets', shake: 'Screen shake', hitstop: 'Hit freeze', twist: 'Waist twist limit',
  moveSnap: 'Move: acceleration', stopGrip: 'Move: stopping grip', reverseGrip: 'Move: reversing grip', turnSnap: 'Move: turn speed', aimSnap: 'Aim: arm speed', aimEase: 'Aim: settle zone (rad)', dashBuffer: 'Dash: early-press window (s)', fxDensity: 'Effects: particle budget',
};
let el = null, fpsEl = null, frames = 0, last = performance.now(), worst = 0, prev = performance.now();

function build() {
  el = document.createElement('div');
  el.style.cssText = 'position:fixed;right:12px;top:12px;z-index:9999;width:250px;padding:10px 12px;background:rgba(16,16,20,.92);color:#eee;font:12px/1.4 monospace;border:1px solid #555;border-radius:6px;display:none';
  const rows = Object.keys(TUNE_DEFAULTS).map((k) => {
    const [lo, hi] = TUNE_RANGE[k] || [0, 2.5];
    return `<label style="display:block;margin:5px 0"><span style="display:flex;justify-content:space-between"><span>${LABEL[k] || k}</span><b data-v="${k}">${(+TUNE[k]).toFixed(2)}</b></span><input type="range" data-k="${k}" min="${lo}" max="${hi}" step="0.05" value="${TUNE[k]}" style="width:100%"></label>`;
  }).join('');
  el.innerHTML = `<div style="display:flex;justify-content:space-between;margin-bottom:6px"><b>Tuning</b><span data-fps></span></div>${rows}<button data-reset style="margin-top:6px;width:100%;font:inherit;padding:4px;cursor:pointer">Reset to defaults</button><div style="opacity:.6;margin-top:6px">\` to close. Saved on this machine.</div>`;
  document.body.appendChild(el);
  fpsEl = el.querySelector('[data-fps]');
  el.addEventListener('input', (e) => {
    const t = /** @type {HTMLInputElement} */ (e.target), k = t.dataset.k; if (!k) return;
    TUNE[k] = +t.value; const v = el?.querySelector(`[data-v="${k}"]`); if (v) v.textContent = TUNE[k].toFixed(2); saveTune();
  });
  el.querySelector('[data-reset]')?.addEventListener('click', () => {
    resetTune();
    el.querySelectorAll('input').forEach((i) => { i.value = TUNE[i.dataset.k]; el.querySelector(`[data-v="${i.dataset.k}"]`).textContent = (+TUNE[i.dataset.k]).toFixed(2); });
  });
  for (const ev of ['pointerdown', 'mousedown', 'keydown']) el.addEventListener(ev, (e) => e.stopPropagation());
}

let raf = 0;
function tick() {
  raf = 0;
  if (!el || el.style.display === 'none') return;
  const now = performance.now();
  worst = Math.max(worst, now - prev); prev = now; frames++;
  if (now - last >= 500) {
    if (fpsEl) fpsEl.textContent = `${Math.round((frames * 1000) / (now - last))} fps / worst ${worst.toFixed(0)} ms`;
    frames = 0; last = now; worst = 0;
  }
  raf = requestAnimationFrame(tick);
}

window.addEventListener('keydown', (e) => {
  if (e.code !== 'Backquote') return;
  if (!el) build();
  const open = el.style.display === 'none';
  el.style.display = open ? 'block' : 'none';
  if (open && !raf) {
    frames = 0; worst = 0; last = prev = performance.now();
    raf = requestAnimationFrame(tick);
  }
});
