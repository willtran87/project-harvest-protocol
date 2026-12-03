// @ts-check
// One place for things that go wrong.
//   report(tag, err)   log a fault once per tag and count it (use in catch blocks that used to swallow errors)
//   guard(tag, fn)     run fn; on a throw, report it and, after LIMIT throws, stop calling that tag (returns undefined)
//   installHandlers()  window-level error and unhandled-rejection listeners that feed report()
//   capability()       what the renderer needs; a list of missing features (empty when the browser can run the game)
//   notice(text, kind) a small line or a full panel for the player (set by the app with onNotice)
export const DEBUG = (() => {
  try {
    if (import.meta.env && import.meta.env.DEV) return true;
    const h = location.hostname;
    return /[?&]debug\b/.test(location.search) || h === 'localhost' || h === '127.0.0.1' || h === '';
  } catch { return false; }
})();

const LIMIT = 5; // throws from one guarded tag before it is switched off for the session
export const FAULTS = { count: {}, first: {}, off: {}, total: 0, fatal: null };
let onNotice = null, onFault = null;
export function setNotice(fn) { onNotice = fn; }
export function setFaultHook(fn) { onFault = fn; }
export function notice(text, kind = 'warn') { try { if (onNotice) onNotice(text, kind); } catch { /* the notice itself failed: nothing more to do */ } }

export function report(tag, err) {
  const n = (FAULTS.count[tag] = (FAULTS.count[tag] || 0) + 1);
  FAULTS.total++;
  if (n === 1) {
    FAULTS.first[tag] = err && (err.stack || err.message) ? String(err.stack || err.message).slice(0, 1200) : String(err);
    try { console.warn('[fault] ' + tag, err); } catch { /* no console */ }
  }
  try { if (onFault) onFault(tag, err, n); } catch { /* ignore */ }
  return n;
}

export function guard(tag, fn) {
  if (FAULTS.off[tag]) return undefined;
  try { return fn(); } catch (err) {
    if (report(tag, err) >= LIMIT) { FAULTS.off[tag] = true; notice(tag, 'off'); }
    return undefined;
  }
}

export function installHandlers() {
  if (typeof window === 'undefined' || window.__hpFaultsOn) return;
  window.__hpFaultsOn = true;
  window.addEventListener('error', (e) => { report('window:' + (e.filename ? (e.filename.split('/').pop() || '').split('?')[0] + ':' + e.lineno : 'error'), e.error || e.message); });
  window.addEventListener('unhandledrejection', (e) => { report('promise', e.reason); });
}

// The renderer draws colour and normals into one target with two attachments, keeps bone matrices in a float texture
// and uses instancing: WebGL2 covers all three; float colour targets need an extension.
export function capability(canvas) {
  const miss = [];
  let gl = null;
  try { gl = (canvas || document.createElement('canvas')).getContext('webgl2', { antialias: false, powerPreference: 'high-performance', alpha: false }); } catch { gl = null; }
  if (!gl) { miss.push('WebGL 2'); return miss; }
  try {
    if (gl.getParameter(gl.MAX_DRAW_BUFFERS) < 2) miss.push('two draw buffers');
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < 2048) miss.push('2048 px textures');
    if (!gl.getExtension('EXT_color_buffer_float')) miss.push('float colour targets');
  } catch { miss.push('a working WebGL 2 context'); }
  return miss;
}
