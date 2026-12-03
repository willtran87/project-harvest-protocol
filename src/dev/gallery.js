// @ts-check
// Model gallery (dev only, open /gallery.html while `vite` runs): contact sheets of every part and of whole frames,
// regenerated from the live builders. The regression picture set for the checks in docs/ART_DIRECTION.md.
//   /gallery.html?set=head&layer=0            every head, three angles
//   /gallery.html?set=frames&layer=1          one frame per species plus the starter mixes
//   /gallery.html?set=hostiles                every hostile type
//   /gallery.html?set=legs&on=core_mammoth    every leg set under one body (also arms, head, back)
// Options: size (px), cols, angles=1|3, page, per (cells per page), tier, damage.
import { Theme } from '../core/theme.js';
import { PART_LIST, PARTS, DEFAULT_LOADOUT } from '../mech/parts.js';
import { setTiers } from '../mech/species-data.js';
import { partThumb, frameThumb, objThumb } from '../ui/thumbs.js';
import { STILL_LIFE, ensureStillLifeChapter } from '../gfx/still-life.js';

const q = new URLSearchParams(location.search);
const ANG = [[0.78, 0.5], [-2.3, 0.35], [0, 0.12]]; // three-quarter front, three-quarter back, straight on
const SETS = ['head', 'core', 'arms', 'legs', 'weapon', 'back', 'shoulder', 'hat', 'flair', 'tail', 'mantle', 'frames', 'hostiles', 'stilllife'];
const parts = (k) => PART_LIST.filter((p) => p.kind === k && !/_none$/.test(p.id));

// one frame per species (its own head, body, and whatever arms/legs/weapon/pack that species has), then mixed builds
export function speciesFrames() {
  const out = [], seen = new Set();
  for (const c of parts('core')) {
    const sp = c.species; const lo = { core: c.id };
    if (sp) for (const [k, slot] of [['head', 'head'], ['arms', 'arms'], ['legs', 'legs'], ['weapon', 'wl'], ['back', 'bl']]) { const p = PART_LIST.find((x) => x.kind === k && x.species === sp); if (p) { lo[slot] = p.id; if (slot === 'wl') lo.wr = p.id; } }
    const key = JSON.stringify(lo); if (seen.has(key)) continue; seen.add(key); out.push({ label: c.id.replace('core_', ''), lo });
  }
  return out;
}
export async function hostileFrames() {
  const en = await import('../game/enemies.js'); const defs = en.ENEMY_DEFS || {};
  return Object.entries(defs).filter(([, d]) => d && d.lo).map(([id, d]) => ({ label: id, lo: { ...d.lo, bl: d.lo?.back || d.lo?.bl || 'b_none' }, opts: { scale: d.scale || 1, sleeper: true } }));
}

export async function cells(set, o = {}) {
  const on = o.on;
  /** @type {any[]} */ const list = [];
  if (set === 'frames') for (const f of speciesFrames()) list.push({ label: f.label, frame: f.lo });
  else if (set === 'hostiles') for (const f of await hostileFrames()) list.push({ label: f.label, frame: f.lo, opts: f.opts });
  else if (set === 'stilllife') { await ensureStillLifeChapter('all'); for (const k of Object.keys(STILL_LIFE)) list.push({ label: k, still: k }); }
  else if (on) { const slot = { head: 'head', arms: 'arms', legs: 'legs', back: 'bl', weapon: 'wl', shoulder: 'sl', hat: 'hat', flair: 'flair', core: 'core', tail: 'tail', mantle: 'mantle' }[set]; const base = PARTS[on] ? { [PARTS[on].kind === 'core' ? 'core' : PARTS[on].kind]: on } : {}; for (const p of parts(set)) list.push({ label: p.id.replace(/^[a-z]+_/, ''), frame: { ...base, [slot]: p.id, ...(slot === 'wl' ? { wr: p.id } : {}), ...(slot === 'sl' ? { sr: p.id } : {}) } }); }
  else for (const p of parts(set)) list.push({ label: p.id.replace(/^[a-z]+_/, ''), part: p.id });
  return list;
}

export async function render(o = {}) {
  const set = o.set || 'head', layer = +(o.layer ?? 0), size = +(o.size || 110), angles = +(o.angles || 3), per = +(o.per || 60), page = +(o.page || 0);
  Theme.idx = layer ? 1 : 0; Theme.name = layer ? 'horror' : 'cozy'; document.body.className = layer ? 'war' : '';
  const t = {}; if (o.tier) for (const p of PART_LIST) t[p.id] = +o.tier; setTiers(t);
  const want = o.only ? String(o.only).split(',') : null; // only=axolotl,walrus keeps cells whose label or part id contains one of the words
  const all = (await cells(set, o)).filter((c) => !want || want.some((w) => String(c.label).toLowerCase().includes(w) || (c.part && String(c.part.id || c.part).includes(w)))), list = all.slice(page * per, page * per + per);
  const grid = /** @type {HTMLElement} */ (document.getElementById('grid')); grid.innerHTML = '';
  const cols = +(o.cols || Math.max(1, Math.floor(1260 / (size * angles + 6)))); grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  let bad = 0;
  for (const c of list) {
    const d = document.createElement('div'); d.className = 'c'; let h = '<div style="display:flex;justify-content:center">';
    for (let a = 0; a < angles; a++) { let url = ''; try { if (c.still) { const st = STILL_LIFE[c.still](layer ? 1 : 0); st.mat.userData.char.value = 1; url = objThumb(st.root, { size, yaw: ANG[a][0], pitch: ANG[a][1] }); st.dispose(); } else url = c.part ? partThumb(c.part, { size, yaw: ANG[a][0], pitch: ANG[a][1] }) : frameThumb(c.frame, { size, yaw: ANG[a][0], pitch: ANG[a][1], opts: c.opts, damage: o.damage !== undefined ? +o.damage : undefined }); } catch (e) { bad++; console.error(c.label, e); } h += `<img width="${size}" height="${size}" src="${url}">`; }
    d.innerHTML = h + '</div>' + c.label; grid.appendChild(d);
  }
  document.title = `gallery ${set} ${layer ? 'war' : 'market'} ${page + 1}/${Math.ceil(all.length / per)}`;
  return { set, layer, shown: list.length, total: all.length, pages: Math.ceil(all.length / per), bad };
}

// free-form sheet: [{ label, layer, lo | part, yaw, pitch, tier, damage, opts }]
export function custom(list, o = {}) {
  const grid = /** @type {HTMLElement} */ (document.getElementById('grid')), size = o.size || 200; grid.innerHTML = ''; grid.style.gridTemplateColumns = 'repeat(' + (o.cols || 6) + ', 1fr)'; let bad = 0;
  for (const c of list) {
    Theme.idx = c.layer || 0; Theme.name = Theme.idx ? 'horror' : 'cozy';
    const t = {}; if (c.tier) for (const p of PART_LIST) t[p.id] = c.tier; setTiers(t);
    const bg = Theme.idx ? 0x3a404c : 0xf4e6cf; let url = '';
    try { url = c.part ? partThumb(c.part, { size, yaw: c.yaw, pitch: c.pitch, bg }) : frameThumb(c.lo, { size, yaw: c.yaw, pitch: c.pitch, bg, opts: c.opts, damage: c.damage, state: c.state, frames: c.frames }); } catch (e) { bad++; console.error(c.label, e); }
    const d = document.createElement('div'); d.className = 'c'; d.innerHTML = '<img width="' + size + '" height="' + size + '" src="' + url + '">' + (c.label || ''); grid.appendChild(d);
  }
  setTiers({}); return { n: list.length, bad };
}

// One PNG of the sheet currently on the page (labels included), as a data URL. Used to save sheets without a screenshot.
export async function sheetPNG() {
  const grid = /** @type {HTMLElement} */ (document.getElementById('grid')), cellsEl = [...grid.children]; if (!cellsEl.length) return '';
  const g = grid.getBoundingClientRect(), cv = document.createElement('canvas'); cv.width = Math.ceil(g.width); cv.height = Math.ceil(g.height);
  const x = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d')); x.fillStyle = getComputedStyle(document.body).backgroundColor; x.fillRect(0, 0, cv.width, cv.height); x.imageSmoothingEnabled = false;
  x.font = '10px monospace'; x.textAlign = 'center';
  for (const c of cellsEl) {
    for (const im of c.querySelectorAll('img')) { if (!im.complete || !im.naturalWidth) { try { await im.decode(); } catch (e) { continue; } } const r = im.getBoundingClientRect(); x.drawImage(im, r.left - g.left, r.top - g.top, r.width, r.height); }
    const r = c.getBoundingClientRect(); x.fillStyle = getComputedStyle(document.body).color; x.fillText(c.textContent || '', r.left - g.left + r.width / 2, r.bottom - g.top - 2);
  }
  return cv.toDataURL('image/png');
}
// Post the sheet to the local sink (tests/gallery-sink.mjs), which writes shots-models/<name>.png
export async function save(name) { const url = await sheetPNG(); const r = await fetch('http://127.0.0.1:5198/save?name=' + name, { method: 'POST', body: url }); return r.ok; }

const bar = document.getElementById('bar');
if (bar) {
  bar.innerHTML = SETS.map((s) => `<a href="?set=${s}&layer=0">${s}</a><a href="?set=${s}&layer=1">${s} (war)</a>`).join(' ');
  window.gallery = { sheetPNG, save, custom, Theme, setTiers, PART_LIST, PARTS, render, cells, speciesFrames, hostileFrames, frameThumb, partThumb };
  if (q.has('batch')) (async () => { // the whole regression set, posted sheet by sheet to tests/gallery-sink.mjs
    const done = [];
    for (const layer of [0, 1]) for (const set of SETS) { let page = 0, pages = 1; do { const r = await render({ set, layer, size: 100, angles: set === 'frames' || set === 'hostiles' ? 3 : 2, per: 48, page, cols: set === 'frames' || set === 'hostiles' ? 4 : 6 }); pages = r.pages; const name = set + '-' + (layer ? 'war' : 'market') + '-' + page; done.push([name, r.bad, await save(name).catch(() => false)]); page++; } while (page < pages); }
    window.galleryDone = done; document.title = 'gallery batch done: ' + done.length + ' sheets';
  })();
  else if (!q.has('idle')) render(Object.fromEntries(q.entries())).then((r) => { window.galleryDone = r; });
}
