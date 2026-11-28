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
  el.style.cssText = `position:fixed;left:10px;bottom:8px;z-index:60;font:500 12px/1.3 system-ui,'Segoe UI',sans-serif;color:rgba(255,255,255,.72);text-shadow:0 1px 2px rgba(0,0,0,.8);display:none;gap:8px;align-items:center`;
  const t = document.createElement('span'); t.textContent = build ? `v${build.version} · ${build.commit} · ${build.date}` : 'dev build';
  const b = document.createElement('button'); b.type = 'button'; b.textContent = 'About';
  b.style.cssText = `font:600 12px system-ui,'Segoe UI',sans-serif;cursor:pointer;padding:3px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.6);background:rgba(20,16,14,.6);color:#fff`;
  b.addEventListener('click', () => about(build));
  el.append(t, b); document.body.appendChild(el);
  setInterval(() => { let on = false; try { on = !!visible(); } catch { on = false; } el.style.display = on ? 'flex' : 'none'; }, 400);
  return el;
}
export function about(build) {
  const wrap = panel('Harvest Protocol', '', [['Close', () => { const p = document.getElementById('hp-fault-panel'); if (p) p.remove(); }]]);
  if (!wrap) return;
  const body = wrap.querySelector('div > div:nth-child(2)');
  const line = (text, href) => { const d = document.createElement('div'); d.style.margin = '4px 0'; if (href) { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text; a.style.color = '#b23a22'; d.appendChild(a); } else d.textContent = text; body.appendChild(d); };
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
  card.style.cssText = `font:${FONT};color:#2a2018;background:#f6ecd6;border:3px solid #6b4a3a;border-radius:14px;padding:22px 26px;max-width:min(520px,86vw);box-shadow:0 12px 40px rgba(0,0,0,.5)`;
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
