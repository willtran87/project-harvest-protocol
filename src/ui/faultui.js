// @ts-check
// What the player sees when something goes wrong: a small line for a fault the game can carry on from, and a full panel
// when it cannot. Styles are inline so this works even if the stylesheet or the renderer never loaded.
const FONT = "600 14px/1.45 system-ui, 'Segoe UI', sans-serif";

export function toast(text, ms = 7000) {
  if (typeof document === 'undefined') return;
  let box = document.getElementById('hp-fault-toasts');
  if (!box) {
    box = document.createElement('div'); box.id = 'hp-fault-toasts';
    box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9998;display:flex;flex-direction:column;gap:6px;pointer-events:none;max-width:min(420px,80vw)';
    document.body.appendChild(box);
  }
  if ([...box.children].some((c) => c.textContent === text)) return; // say a thing once
  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.textContent = text;
  el.style.cssText = `font:${FONT};color:#fff;background:rgba(30,24,20,.92);border:2px solid #e0a23a;border-radius:8px;padding:8px 12px`;
  box.appendChild(el);
  if (ms > 0) setTimeout(() => el.remove(), ms);
}

// The build id in a corner of the title and pause screens, with an "About" button that opens the credits.
export const REPO_URL = 'https://github.com/willtran87/project-harvest-protocol';
export function buildTag(build, visible) {
  if (typeof document === 'undefined') return null;
  const el = document.createElement('div'); el.id = 'hp-build';
  const t = document.createElement('span'); t.textContent = build ? `v${build.version} · ${build.commit} · ${build.date}` : 'dev build';
  const b = document.createElement('button'); b.type = 'button'; b.textContent = 'About';
  b.addEventListener('click', () => about(build));
  el.append(t, b); document.body.appendChild(el);
  // A small plate in the corner, dressed for the layer on show: a paper tag in the market, a console readout in the war layer.
  // Still inline, so it is right even if the stylesheet never arrived. 13 px: nothing on these screens is smaller.
  let worn = null;
  const dress = () => {
    const war = skinIsWar(); if (war === worn) return; worn = war;
    const font = war ? "var(--font-head, 'Silkscreen', monospace)" : "var(--font-body, system-ui), 'Segoe UI', sans-serif";
    el.style.cssText = `position:fixed;left:10px;bottom:8px;z-index:60;display:none;gap:8px;align-items:center;padding:3px 4px 3px 12px;font:${war ? 400 : 600} 13px/1.3 ${font};letter-spacing:${war ? '.04em' : '0'};text-transform:${war ? 'uppercase' : 'none'};` +
      (war ? 'color:#8fe8b8;background:rgba(6,12,10,.9);border:1px solid #2f8f5c;border-radius:2px;box-shadow:inset 0 0 10px rgba(61,220,132,.14)' : 'color:#5a3a30;background:#fff8e8;border:2px solid #6b4a3a;border-radius:999px;box-shadow:2px 3px 0 rgba(74,47,42,.22)');
    b.style.cssText = `font:inherit;letter-spacing:inherit;text-transform:inherit;cursor:pointer;padding:2px 12px;` + (war ? 'color:#3ddc84;background:transparent;border:1px solid #3ddc84;border-radius:2px' : 'color:#fff;background:#d9482f;border:2px solid #6b4a3a;border-radius:999px');
  };
  dress();
  let raf = 0;
  const sync = () => {
    raf = 0;
    let on = false; try { on = !!visible(); } catch { on = false; }
    dress();
    el.style.display = on ? 'flex' : 'none';
    if (!on) return;
    // a tall pause card (the guide, the settings) reaches the corner on a small window: the tag stands down rather than sit on its buttons
    const r = el.getBoundingClientRect(); let hit = false;
    for (const c of document.querySelectorAll('.overlay .card')) { const q = c.getBoundingClientRect(); if (q.left < r.right + 8 && r.left < q.right && q.top < r.bottom && r.top - 8 < q.bottom) hit = true; }
    el.style.visibility = hit ? 'hidden' : 'visible';
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(sync); };
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', schedule);
    if (window.MutationObserver) {
      const mo = new MutationObserver(schedule);
      if (document.body) mo.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class'] });
      const sr = document.getElementById('screenroot'), ov = document.getElementById('overlayroot');
      if (sr) mo.observe(sr, { childList: true });
      if (ov) mo.observe(ov, { childList: true });
    }
  }
  sync();
  return el;
}
const skinIsWar = () => typeof document !== 'undefined' && !!document.body && document.body.dataset.theme === 'horror';
export function about(build) {
  const wrap = panel('Harvest Protocol', '', [['Close', () => { const p = document.getElementById('hp-fault-panel'); if (p) p.remove(); }]]);
  if (!wrap) return;
  const body = /** @type {HTMLElement} */ (wrap.querySelector('div > div:nth-child(2)')), war = skinIsWar();
  if (war) { // the credits wear the war layer too (a fault panel keeps the plain card: it has to read whatever else broke)
    const card = /** @type {HTMLElement} */ (wrap.firstElementChild); Object.assign(card.style, { background: '#0b1210', color: '#cfe9d8', border: '1px solid #3ddc84', borderRadius: '3px', boxShadow: '0 0 0 1px #0b1210, 0 0 28px rgba(61,220,132,.2)' });
    /** @type {HTMLElement} */ (card.firstElementChild).style.cssText += ";font-family:var(--font-head,'Silkscreen',monospace);font-weight:400;font-size:17px;color:#3ddc84;text-transform:uppercase;letter-spacing:.06em";
    for (const q of card.querySelectorAll('button')) Object.assign(q.style, { background: 'transparent', color: '#3ddc84', border: '1px solid #3ddc84', borderRadius: '2px' });
  }
  const line = (text, href) => { const d = document.createElement('div'); d.style.margin = '4px 0'; if (href) { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text; a.style.color = war ? '#6ff2c0' : '#b23a22'; d.appendChild(a); } else d.textContent = text; body.appendChild(d); };
  line(build ? `Version ${build.version}, build ${build.commit}, ${build.date}.` : 'Development build.');
  line('A sequel to Food Animals. An isometric mech game with two faces: a cozy market, and the war underneath it.');
  line('Built with three.js (MIT licence).', 'https://threejs.org/');
  line('Fonts: Pixelify Sans and Silkscreen (SIL Open Font Licence), via Fontsource.', 'https://fontsource.org/');
  line('All models, levels, sound and music are generated in code; there are no image or audio files.');
  line('Your saved game stays in this browser. Nothing is sent anywhere.');
  line('Source code and issue tracker', REPO_URL);
}

// A blocking panel with one or two buttons. Returns the element; actions is [[label, fn], ...].
export function panel(title, body, actions = []) {
  if (typeof document === 'undefined') return null;
  const old = document.getElementById('hp-fault-panel'); if (old) old.remove();
  const wrap = document.createElement('div'); wrap.id = 'hp-fault-panel';
  wrap.setAttribute('role', 'alertdialog'); wrap.setAttribute('aria-modal', 'true');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(12,10,9,.78)';
  const card = document.createElement('div');
  card.style.cssText = `font:${FONT};color:#2a2018;background:#f6ecd6;border:3px solid #6b4a3a;border-radius:14px;padding:22px 26px;max-width:min(520px,86vw);max-height:88vh;overflow-y:auto;overflow-x:hidden;box-sizing:border-box;box-shadow:0 12px 40px rgba(0,0,0,.5)`;
  const h = document.createElement('div'); h.textContent = title; h.style.cssText = 'font-size:20px;font-weight:800;margin-bottom:8px';
  const p = document.createElement('div'); p.textContent = body; p.style.cssText = 'font-weight:500;white-space:pre-wrap';
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;margin-top:16px;flex-wrap:wrap';
  for (const [label, fn] of actions) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    b.style.cssText = `font:${FONT};cursor:pointer;padding:9px 16px;border-radius:999px;border:2px solid #6b4a3a;background:#d9482f;color:#fff`;
    b.addEventListener('click', () => { try { fn(); } catch { location.reload(); } });
    row.appendChild(b);
  }
  card.append(h, p, row); wrap.appendChild(card); document.body.appendChild(wrap);
  const first = row.querySelector('button'); if (first) first.focus();
  return wrap;
}
