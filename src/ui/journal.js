// @ts-check
// Campaign Journal UI ("Recipe Book" in Market / "Chronicle" in War):
//   - Sub-tab 1 ('films'):    Memory Reels / Signal Reels (all 5 3D chiaroscuro vignettes, 3-act triptych previews & replay)
//   - Sub-tab 2 ('courses'):  Course Log / Sortie Log (Opening Shift + Courses 1..10, map survey, stats, briefing & debrief replay)
//   - Sub-tab 3 ('bestiary'): Guest Book / Threat Index (discovery-gated field guide of visitors, carts, guards, bosses & tactics)
//   - Sub-tab 4 ('cast'):     Regulars / Dossiers (evolving portraits & spoiler-safe campaign notes)
import './journal.css';
import { Theme, tx } from '../core/theme.js';
import { MISSIONS } from '../data/missions.js';
import { STORY } from '../data/story.js';
import { DIFFICULTY } from '../core/save.js';
import { fmtTime } from '../core/util.js';
import { STILL_LIFE } from '../gfx/still-life.js';
import { objThumb } from './thumbs.js';
import { drawPortrait } from './portraits.js';
import { levelPreview } from './orders.js';
import { JOURNAL_FILMS, COURSE_NOTES, JOURNAL_DOSSIERS } from '../data/journal-data.js';
import { bestiaryProgress, renderBestiarySection, courseBestiaryStripHtml } from './journal-bestiary.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** @type {Map<string, string>} */
const stillThumbCache = new Map();
/** @type {Map<string, string>} */
const mapThumbCache = new Map();
/** @type {Map<string, string>} */
const portraitUrlCache = new Map();
/** @type {HTMLCanvasElement | null} */
let portCanvas = null;
/** @type {Array<() => boolean | 'more'>} */
const jThumbQueue = [];
let jThumbRaf = 0;

function pumpJournalThumbs() {
  if (jThumbRaf || !jThumbQueue.length) return;
  jThumbRaf = requestAnimationFrame(() => {
    jThumbRaf = 0;
    const t0 = performance.now();
    while (jThumbQueue.length) {
      const job = jThumbQueue[0];
      if (!job) { jThumbQueue.shift(); continue; }
      const res = job();
      if (res === 'more') {
        if (performance.now() - t0 >= 4.0) break;
        continue;
      }
      jThumbQueue.shift();
      if (res || performance.now() - t0 >= 4.0) break;
    }
    if (jThumbQueue.length) pumpJournalThumbs();
  });
}

/**
 * Enqueue a progressive 1-per-rAF (or time-sliced) thumbnail render job by unique key.
 * @param {string} qk
 * @param {() => boolean | 'more'} fn
 * @param {boolean} [priority=false]
 */
function enqueueJournalThumb(qk, fn, priority = false) {
  const idx = jThumbQueue.findIndex((/** @type {any} */ f) => f._k === qk);
  if (idx >= 0) {
    if (priority && idx > 0) {
      const [existing] = jThumbQueue.splice(idx, 1);
      jThumbQueue.unshift(existing);
    }
    return;
  }
  /** @type {any} */ (fn)._k = qk;
  if (priority) jThumbQueue.unshift(fn);
  else jThumbQueue.push(fn);
  pumpJournalThumbs();
}

const STILL_PX = 224; // one still, drawn once and shown at this size on the reading page (a film frame) and smaller in the list
/**
 * Render and cache a crisp 3D still-life thumbnail for a piece + layer (rendered once at STILL_PX so all list/triptych sizes share one cache entry).
 * @param {string} pieceKey
 * @param {0 | 1} layer
 */
function buildStillThumbNow(pieceKey, layer) {
  const k = `${pieceKey}|${layer}`;
  const hit = stillThumbCache.get(k);
  if (hit !== undefined) return hit;
  let url = '';
  try {
    const fn = STILL_LIFE[pieceKey];
    if (fn) {
      const built = fn(layer);
      if (built.mat && built.mat.userData && built.mat.userData.char) {
        built.mat.userData.char.value = 1;
      }
      built.update(3.4);
      /** @type {any[]} */
      const prune = [];
      built.root.traverse((/** @type {any} */ o) => {
        if (o === built.root) return;
        if (!o.visible) { prune.push(o); return; }
        if (o.parent === built.root && Math.hypot(o.position.x, o.position.z) > 1.65) { prune.push(o); return; }
        if (o.isMesh && o.geometry) {
          o.geometry.computeBoundingBox();
          const bb = o.geometry.boundingBox;
          if (bb && (bb.max.x - bb.min.x > 6.5 || bb.max.z - bb.min.z > 6.5)) prune.push(o);
        }
      });
      for (const o of prune) { if (o.parent) o.parent.remove(o); }
      url = objThumb(built.root, { size: STILL_PX, yaw: 0.58, pitch: 0.36, bg: '#06040b', fmt: 'image/webp', q: 0.9 });
      built.dispose();
    }
  } catch {
    url = '';
  }
  stillThumbCache.set(k, url);
  return url;
}

/**
 * Return `<img ...>` immediately if cached, or a placeholder slot filled asynchronously 1 per rAF so Journal tab clicks never stall.
 * @param {string} pieceKey
 * @param {0 | 1} layer
 * @param {boolean} [priority=false]
 */
function stillThumbHtml(pieceKey, layer, priority = false) {
  const k = `${pieceKey}|${layer}`;
  const hit = stillThumbCache.get(k);
  if (hit !== undefined) return hit ? `<img src="${hit}" alt="">` : '';
  const idx = jThumbQueue.findIndex((/** @type {any} */ f) => f._k === k);
  if (idx >= 0) {
    if (priority && idx > 0) {
      const [fn] = jThumbQueue.splice(idx, 1);
      jThumbQueue.unshift(fn);
    }
  } else {
    const fn = () => {
      if (typeof document === 'undefined') return false;
      const targets = document.querySelectorAll(`[data-jstill="${k}"]`);
      if (!targets.length) return false;
      const u = buildStillThumbNow(pieceKey, layer);
      if (u) {
        for (const el of targets) el.innerHTML = `<img src="${u}" alt="">`;
      }
      return true;
    };
    /** @type {any} */ (fn)._k = k;
    if (priority) jThumbQueue.unshift(fn);
    else jThumbQueue.push(fn);
    pumpJournalThumbs();
  }
  return `<span data-jstill="${esc(k)}" style="display:contents"></span>`;
}

/**
 * Cached / progressive 2D mission survey map preview for Sortie/Course Log rows.
 * @param {any} m
 * @param {any} sv
 * @param {any} rec
 * @param {boolean} [priority=false]
 */
function mapPreviewHtml(m, sv, rec, priority = false) {
  const ti = Theme.idx ? 1 : 0;
  const k = `${m.id}|${ti}|${rec?.cleared ? 1 : 0}|${rec?.side ? 1 : 0}|${sv ? Object.keys(sv).length : 0}`;
  const hit = mapThumbCache.get(k);
  if (hit !== undefined) return hit ? `<img src="${hit}" alt="">` : '';
  const qk = 'm:' + k;
  const idx = jThumbQueue.findIndex((/** @type {any} */ f) => f._k === qk);
  if (idx >= 0) {
    if (priority && idx > 0) {
      const [fn] = jThumbQueue.splice(idx, 1);
      jThumbQueue.unshift(fn);
    }
  } else {
    const fn = () => {
      if (typeof document === 'undefined') return false;
      const targets = document.querySelectorAll(`[data-jmap="${CSS.escape ? CSS.escape(k) : k}"]`);
      if (!targets.length) return false;
      const pv = levelPreview(m, sv, rec);
      const u = (pv && pv.url) || '';
      mapThumbCache.set(k, u);
      if (u) {
        for (const el of targets) el.innerHTML = `<img src="${u}" alt="">`;
      }
      return true;
    };
    /** @type {any} */ (fn)._k = qk;
    if (priority) jThumbQueue.unshift(fn);
    else jThumbQueue.push(fn);
    pumpJournalThumbs();
  }
  return `<span data-jmap="${esc(k)}" style="display:contents"></span>`;
}

/**
 * Render and cache a 64x64 pixel-art portrait for a dossier card.
 * @param {any} d
 * @param {any} save
 */
function getDossierPortrait(d, save) {
  const ti = Theme.idx ? 1 : 0;
  const late = !!(save.missions?.m9?.cleared || save.seen?.m9 || save.finished);
  const speaker = (late && d.lateSpeaker) ? d.lateSpeaker : (ti && d.warSpeaker ? d.warSpeaker : d.speaker);
  const mood = d.mood ? d.mood[ti] : 'bright';
  const head = d.head || (d.id === 'you' ? (save.loadout?.head || 'head_std') : undefined);
  const paintKey = d.id === 'you' ? JSON.stringify(save.paint || {}) : '';
  const key = `${d.id}|${ti}|${speaker}|${mood}|${head || ''}|${paintKey}|${save.broke ? 1 : 0}`;
  const hit = portraitUrlCache.get(key);
  if (hit !== undefined) return hit;
  let url = '';
  try {
    if (!portCanvas && typeof document !== 'undefined') portCanvas = document.createElement('canvas');
    if (portCanvas) {
      drawPortrait(portCanvas, speaker, mood, 1.2, {
        head,
        paint: d.id === 'you' ? save.paint : undefined,
        broke: !!save.broke,
      });
      url = portCanvas.toDataURL('image/png');
    }
  } catch {
    url = '';
  }
  portraitUrlCache.set(key, url);
  return url;
}

/** @param {any} ui */
function ensureJournalState(ui) {
  const hs = ui.hubState;
  if (!hs.jsec) hs.jsec = 'films';
  if (!hs.jfilm) hs.jfilm = 'intro';
  if (!hs.jcourse) hs.jcourse = 'intro';
  if (!hs.jbcat) hs.jbcat = 'all';
  if (!hs.jbest) hs.jbest = 'grunt';
  if (!hs.jcast) hs.jcast = 'you';
  return hs;
}

/** @param {any} ui */
export function journalScreen(ui) {
  const app = ui.app, s = app.save, ti = Theme.idx ? 1 : 0;
  const hs = ensureJournalState(ui);
  const sec = hs.jsec;

  const filmsOpen = JOURNAL_FILMS.filter((f) => f.unlocked(s)).length;
  const coursesCleared = MISSIONS.filter((m) => s.missions[m.id]?.cleared).length;
  const bProg = bestiaryProgress(s);
  const castOpen = JOURNAL_DOSSIERS.filter((d) => d.unlocked(s)).length;

  const tabsHtml = `
    <div class="jtabs" role="tablist" aria-label="${ti ? 'Chronicle sections' : 'Recipe Book sections'}">
      <button class="jtab ${sec === 'films' ? 'on' : ''}" role="tab" aria-selected="${sec === 'films'}" data-a="jsec" data-v="films">
        <span>${ti ? 'Signal Reels' : 'Memory Reels'}</span>
        <small>${filmsOpen} / ${JOURNAL_FILMS.length}</small>
      </button>
      <button class="jtab ${sec === 'courses' ? 'on' : ''}" role="tab" aria-selected="${sec === 'courses'}" data-a="jsec" data-v="courses">
        <span>${ti ? 'Sortie Log' : 'Course Log'}</span>
        <small>${coursesCleared} / ${MISSIONS.length}</small>
      </button>
      <button class="jtab ${sec === 'bestiary' ? 'on' : ''}" role="tab" aria-selected="${sec === 'bestiary'}" data-a="jsec" data-v="bestiary">
        <span>${ti ? 'Threat Index' : 'Guest Book'}</span>
        <small>${bProg.open} / ${bProg.total}</small>
      </button>
      <button class="jtab ${sec === 'cast' ? 'on' : ''}" role="tab" aria-selected="${sec === 'cast'}" data-a="jsec" data-v="cast">
        <span>${ti ? 'Dossiers' : 'Regulars'}</span>
        <small>${castOpen} / ${JOURNAL_DOSSIERS.length}</small>
      </button>
    </div>`;

  let listHtml = '';
  let detailHtml = '';
  let progLabel = '';

  if (sec === 'films') {
    progLabel = `<div class="jprog"><span>${ti ? 'RECORDED VIGNETTES' : 'Recorded Vignettes'}</span><b>${filmsOpen} / ${JOURNAL_FILMS.length}</b></div>`;
    const curFilm = JOURNAL_FILMS.find((f) => f.id === hs.jfilm) || JOURNAL_FILMS[0];
    const thumbLayer = /** @type {0 | 1} */ (ti);
    listHtml = JOURNAL_FILMS.map((f) => {
      const open = f.unlocked(s);
      const on = f.id === curFilm.id;
      const thLayer = /** @type {0 | 1} */ (ti);
      const thImg = open ? stillThumbHtml(f.thumb, thLayer) : '';
      return `<button class="jrow ${on ? 'on' : ''} ${open ? '' : 'locked'}" data-a="jitem" data-v="${f.id}">
        <div class="jth">${open ? thImg : `<span class="jlock">🔒</span>`}</div>
        <div class="jmeta">
          <span class="jk">${ti ? 'REEL ' : 'Chapter '}${esc(f.num)} · ${esc(f.dur)}</span>
          <span class="jn">${esc(open ? tx(f.title).split(' // ').pop() || tx(f.title) : (ti ? 'SEALED RECORD' : 'Unwritten Page'))}</span>
          <span class="jsub">${esc(open ? tx(f.place) : tx(f.lockHint))}</span>
        </div>
        <span class="jbadge ${open ? 'gold' : ''}">${open ? '▷' : (ti ? 'LOCKED' : 'Locked')}</span>
      </button>`;
    }).join('');

    if (!curFilm.unlocked(s)) {
      detailHtml = `<div class="jlocked-card"><div class="biglock">🔒</div><h3 class="h">${esc(ti ? 'SIGNAL RECORD SEALED' : 'Page Saved for Later')}</h3><p>${esc(tx(curFilm.lockHint))}</p></div>`;
    } else {
      const canDual = !!(s.broke || s.finished || s.theme === 'horror');
      const triptych = [...curFilm.acts].reverse().map((a, rIdx) => {
        const idx = curFilm.acts.length - 1 - rIdx;
        return { idx, html: `<div class="jact">${stillThumbHtml(a.piece, thumbLayer, true)}<span>${esc(tx(a.label))}</span></div>` };
      }).reverse().map((x) => x.html).join('');
      detailHtml = `
        <div class="jhead">
          <div>
            <div class="jeyebrow">${ti ? `SIGNAL REEL ${curFilm.num} · ${curFilm.dur}` : `Chapter ${curFilm.num} · ${curFilm.dur}`}</div>
            <h2 class="h">${esc(tx(curFilm.title))}</h2>
            <div class="jplace">${esc(tx(curFilm.place))}</div>
          </div>
        </div>
        <div class="jtriptych">${triptych}</div>
        <div class="jquote">${esc(tx(curFilm.quote))}</div>
        <div class="jbody"><p style="margin:0">${esc(tx(curFilm.note))}</p></div>
        <div class="jactions">
          <button class="btn" data-a="jplay" data-v="${curFilm.id}">${ti ? '▷ Play Signal Reel' : '❦ Watch Chapter'}</button>
          ${canDual ? `<button class="btn alt small" data-a="jplay" data-v="${curFilm.id}" data-layer="0">${ti ? 'Market Study' : 'Market View'}</button><button class="btn alt small" data-a="jplay" data-v="${curFilm.id}" data-layer="1">${ti ? 'War Study' : 'True Signal'}</button>` : ''}
        </div>`;
    }
  } else if (sec === 'courses') {
    progLabel = `<div class="jprog"><span>${ti ? 'CAMPAIGN LOG' : 'Kitchen Ledger'}</span><b>${coursesCleared} / ${MISSIONS.length} ${ti ? 'CLEARED' : 'served'}</b></div>`;
    const entries = [
      { id: 'intro', isIntro: true, num: '00', name: STORY.intro.title, unlocked: !!(s.started || coursesCleared > 0), cleared: !!(s.started || coursesCleared > 0), m: null },
      ...MISSIONS.map((m, idx) => ({
        id: m.id,
        isIntro: false,
        num: String(idx + 1).padStart(2, '0'),
        name: m.name,
        unlocked: ui.unlocked(idx),
        cleared: !!s.missions[m.id]?.cleared,
        m,
      })),
    ];
    const cur = entries.find((e) => e.id === hs.jcourse) || entries[0];

    listHtml = entries.map((e) => {
      const on = e.id === cur.id;
      const rec = e.m ? s.missions[e.m.id] : null;
      let thHtml = `<span class="jlock">${e.isIntro ? '❦' : '🔒'}</span>`;
      if (e.unlocked && e.m) {
        thHtml = mapPreviewHtml(e.m, s.survey?.[e.m.id], rec);
      } else if (e.isIntro) {
        thHtml = stillThumbHtml('ramen_bowl', ti);
      }
      const shortTitle = e.unlocked
        ? (tx(e.name).split(' // ').pop() || tx(e.name))
        : (ti ? 'UNREAChED SECTOR'.toUpperCase() : 'Future Course');
      const sub = !e.unlocked
        ? (ti ? 'Clear prior operation' : 'Unlocks as service continues')
        : e.isIntro
          ? (ti ? 'Initial Operator Link' : 'First Morning in the Kitchen')
          : e.cleared && rec
            ? `${fmtTime(rec.best)}${rec.side ? ' · ★' : ''}`
            : (ti ? 'Ready for deployment' : 'Open on the order board');
      return `<button class="jrow ${on ? 'on' : ''} ${e.unlocked ? '' : 'locked'}" data-a="jitem" data-v="${e.id}">
        <div class="jth ${e.m ? 'light' : ''}">${thHtml}</div>
        <div class="jmeta">
          <span class="jk">${e.isIntro ? (ti ? 'LOG 00' : 'Entry 00') : (ti ? `WAVE ${e.num}` : `Course ${e.num}`)}</span>
          <span class="jn">${esc(shortTitle)}</span>
          <span class="jsub">${esc(sub)}</span>
        </div>
        <span class="jbadge ${e.cleared ? 'good' : ''}">${!e.unlocked ? '🔒' : e.cleared ? (rec?.side ? '★★' : '✓') : '•'}</span>
      </button>`;
    }).join('');

    if (!cur.unlocked) {
      detailHtml = `<div class="jlocked-card"><div class="biglock">🔒</div><h3 class="h">${esc(ti ? 'SECTOR NOT YET LOGGED' : 'Course Not Yet Served')}</h3><p>${esc(ti ? 'Complete earlier operations to unlock this chronicle entry.' : 'Serve the earlier courses first to write this page.')}</p></div>`;
    } else if (cur.isIntro) {
      const cn = COURSE_NOTES.intro;
      const uHtml = stillThumbHtml('ramen_bowl', ti, true);
      detailHtml = `
        <div class="jhead">
          <div>
            <div class="jeyebrow">${ti ? 'CHRONICLE ENTRY 00' : 'Opening Entry'}</div>
            <h2 class="h">${esc(tx(STORY.intro.title))}</h2>
            <div class="jplace">${ti ? 'ARK SECTOR 09 · HANGAR BAY' : 'The Night Market Kitchen · Morning'}</div>
          </div>
        </div>
        <div class="jcourse-grid">
          <div class="jcmap" style="background:#06040b">${uHtml}</div>
          <div class="jbody">
            <div class="jstage"><div class="jsk">${ti ? 'INITIAL BRIEF' : 'Morning Note'}</div>${esc(tx(cn.pre))}</div>
            <div class="jstage"><div class="jsk">${ti ? 'LOGGED OUTCOME' : 'In the Margin'}</div>${esc(tx(cn.post))}</div>
          </div>
        </div>
        <div class="jactions">
          <button class="btn" data-a="jdlg" data-v="intro">${ti ? '▷ Replay Opening Comms' : '❦ Replay Opening Shift'}</button>
          <button class="btn alt" data-a="jplay" data-v="intro">${ti ? '▷ Watch Prologue' : '❦ Watch Prologue'}</button>
        </div>`;
    } else if (cur.m) {
      const m = cur.m;
      const rec = s.missions[m.id];
      const mapHtml = mapPreviewHtml(m, s.survey?.[m.id], rec, true);
      const cn = COURSE_NOTES[m.id] || COURSE_NOTES.m1;
      const postId = m.id + '_post';
      const hasPre = !!STORY[m.id] && !!(s.seen[m.id] || rec?.cleared);
      const hasPost = !!STORY[postId] && !!(s.seen[postId] || rec?.cleared);
      const filmObj = cn.film ? JOURNAL_FILMS.find((f) => f.id === cn.film) : null;
      const filmOpen = filmObj && filmObj.unlocked(s);
      const diffName = rec && rec.diff !== undefined && DIFFICULTY[rec.diff]
        ? tx([['Gentle', 'Recruit'], ['Standard', 'Standard'], ['Spicy', 'Veteran']][rec.diff] || ['Standard', 'Standard'])
        : '—';

      detailHtml = `
        <div class="jhead">
          <div>
            <div class="jeyebrow">${ti ? `WAVE ${cur.num} // SORTIE RECORD` : `Course ${cur.num} // Kitchen Ledger`}</div>
            <h2 class="h">${esc(tx(m.name))}</h2>
            <div class="jplace">${esc(tx(m.brief))}</div>
          </div>
        </div>
        <div class="jcourse-grid">
          <div class="jcmap">${mapHtml}</div>
          <div class="jbody">
            <div class="jstats">
              <div class="jstat"><span>${ti ? 'Status' : 'Service'}</span><b>${rec?.cleared ? (ti ? 'CLEARED' : 'Served ★') : (ti ? 'OPEN' : 'In Progress')}</b></div>
              <div class="jstat"><span>${ti ? 'Best Time' : 'Quickest'}</span><b>${rec?.best ? fmtTime(rec.best) : '—'}</b></div>
              <div class="jstat"><span>${ti ? 'Secondary' : 'Side Order'}</span><b>${rec?.side ? (ti ? 'COMPLETE ★' : 'Done ★') : '—'}</b></div>
              <div class="jstat"><span>${ti ? 'Highest Tier' : 'Spice'}</span><b>${esc(diffName)}</b></div>
            </div>
            <div class="jstage"><div class="jsk">${ti ? 'FIELD BRIEFING' : 'Before Service'}</div>${esc(tx(cn.pre))}</div>
            ${rec?.cleared ? `<div class="jstage"><div class="jsk">${ti ? 'AFTER-ACTION LOG' : 'After Closing'}</div>${esc(tx(cn.post))}</div>` : ''}
            ${courseBestiaryStripHtml(m.id, s)}
          </div>
        </div>
        <div class="jactions">
          ${hasPre ? `<button class="btn ${hasPost ? 'alt' : ''}" data-a="jdlg" data-v="${m.id}">${ti ? '▷ Replay Briefing' : '❦ Replay Briefing'}</button>` : ''}
          ${hasPost ? `<button class="btn" data-a="jdlg" data-v="${postId}">${ti ? '▷ Replay Debrief' : '❦ Replay After-Hours'}</button>` : ''}
          ${filmOpen && filmObj ? `<button class="btn alt" data-a="jplay" data-v="${filmObj.id}">${ti ? '▷ Watch Signal Reel' : '❦ Watch Memory Reel'}</button>` : ''}
          <button class="btn alt small" data-a="jorder" data-v="${m.id}">${ti ? 'Open on Manifest ▸' : 'View on Order Board ▸'}</button>
        </div>`;
    }
  } else if (sec === 'bestiary') {
    const bp = renderBestiarySection(ui, hs, { enqueueThumb: enqueueJournalThumb, stillThumbHtml });
    progLabel = bp.progLabel;
    listHtml = bp.listHtml;
    detailHtml = bp.detailHtml;
  } else {
    progLabel = `<div class="jprog"><span>${ti ? 'PERSONNEL & ENTITIES' : 'Regulars & Sleepers'}</span><b>${castOpen} / ${JOURNAL_DOSSIERS.length}</b></div>`;
    const curCast = JOURNAL_DOSSIERS.find((d) => d.id === hs.jcast) || JOURNAL_DOSSIERS[0];
    const lateChorus = !!(s.missions?.m9?.cleared || s.seen?.m9 || s.finished);

    listHtml = JOURNAL_DOSSIERS.map((d) => {
      const open = d.unlocked(s);
      const on = d.id === curCast.id;
      const nmPair = (lateChorus && d.lateName) ? d.lateName : d.name;
      const pUrl = open ? getDossierPortrait(d, s) : '';
      return `<button class="jrow ${on ? 'on' : ''} ${open ? '' : 'locked'}" data-a="jitem" data-v="${d.id}">
        <div class="jth light">${open && pUrl ? `<img src="${pUrl}" alt="">` : `<span class="jlock">?</span>`}</div>
        <div class="jmeta">
          <span class="jk">${esc(open ? tx(d.role) : (ti ? 'UNIDENTIFIED' : 'Not Yet Met'))}</span>
          <span class="jn">${esc(open ? tx(nmPair) : '???')}</span>
        </div>
        <span class="jbadge ${open ? 'good' : ''}">${open ? '✓' : '🔒'}</span>
      </button>`;
    }).join('');

    if (!curCast.unlocked(s)) {
      detailHtml = `<div class="jlocked-card"><div class="biglock">?</div><h3 class="h">${esc(ti ? 'DOSSIER RESTRICTED' : 'Seat Not Yet Taken')}</h3><p>${esc(tx(curCast.lockHint || ['Keep serving courses to meet them.', 'CONTINUE OPERATIONS TO UNLOCK']))}</p></div>`;
    } else {
      const nmPair = (lateChorus && curCast.lateName) ? curCast.lateName : curCast.name;
      const pUrl = getDossierPortrait(curCast, s);
      const stages = curCast.stages(s);
      detailHtml = `
        <div class="jdossier-hero">
          <div class="jdport">${pUrl ? `<img src="${pUrl}" alt="">` : ''}</div>
          <div class="jhead" style="border:none;padding:0">
            <div>
              <div class="jeyebrow">${esc(tx(curCast.role))}</div>
              <h2 class="h">${esc(tx(nmPair))}</h2>
            </div>
          </div>
        </div>
        <div class="jbody">
          ${stages.map((st, idx) => `<div class="jstage"><div class="jsk">${ti ? `ENTRY 0${idx + 1}` : (idx === 0 ? 'First Impression' : idx === 1 ? 'Later On' : 'At Morning')}</div>${esc(tx(st))}</div>`).join('')}
        </div>`;
    }
  }

  return `<div class="jwrap">
    <div class="panel jleft">${tabsHtml}${progLabel}<div class="jlist">${listHtml}</div></div>
    <div class="panel jright">${detailHtml}</div>
  </div>`;
}

/**
 * Handle `[data-a]` clicks owned by the Campaign Journal.
 * @param {any} ui
 * @param {string} a
 * @param {string} v
 * @param {HTMLElement} t
 */
export function journalAction(ui, a, v, t) {
  const app = ui.app, hs = ensureJournalState(ui);
  if (a === 'jsec') {
    hs.jsec = v;
    app.audio.play('click');
    ui.renderHub();
    return true;
  }
  if (a === 'jitem') {
    if (hs.jsec === 'films') hs.jfilm = v;
    else if (hs.jsec === 'courses') hs.jcourse = v;
    else if (hs.jsec === 'bestiary') hs.jbest = v;
    else hs.jcast = v;
    app.audio.play('click');
    ui.renderHub();
    return true;
  }
  if (a === 'jbcat') {
    hs.jbcat = v;
    app.audio.play('click');
    ui.renderHub();
    return true;
  }
  if (a === 'jjumpbest') {
    hs.jsec = 'bestiary';
    hs.jbcat = 'all';
    hs.jbest = v;
    app.audio.play('click');
    ui.renderHub();
    return true;
  }
  if (a === 'jjumpcourse') {
    hs.jsec = 'courses';
    hs.jcourse = v;
    app.audio.play('click');
    ui.renderHub();
    return true;
  }
  if (a === 'jplay') {
    const film = JOURNAL_FILMS.find((f) => f.id === v);
    if (!film || !film.unlocked(app.save)) {
      app.audio.play('error');
      return true;
    }
    const rawLayer = t.dataset.layer;
    const opts = rawLayer === '0' || rawLayer === '1'
      ? { layer: /** @type {0 | 1} */ (Number(rawLayer)), pure: true }
      : {};
    app.audio.play(Theme.idx ? 'tabsAck' : 'chime', { vol: 0.55 });
    hs.jfilm = v;
    const title = tx(film.name);
    const launchReel = () => app.playVignette(v, () => {
      if (ui.reelReturn) ui.reelReturn(() => app.gotoHub('journal'));
      else app.gotoHub('journal');
    }, opts);
    if (ui.reelTransition) ui.reelTransition(title, launchReel);
    else launchReel();
    return true;
  }
  if (a === 'jdlg') {
    if (!STORY[v]) {
      app.audio.play('error');
      return true;
    }
    app.audio.play('click');
    ui.dialogue(v, () => {
      if (!ui.screen.querySelector('#hub')) app.gotoHub('journal');
    });
    return true;
  }
  if (a === 'jorder') {
    ui._journalFromTitle = false;
    hs.mission = v;
    hs.tab = 'missions';
    app.audio.play('click');
    ui.renderHub();
    return true;
  }
  if (a === 'titlejournal') {
    app.audio.play('doorIn');
    ui._journalFromTitle = true;
    ui.doorTransition('journal-in', () => {
      app.titleFade = 1;
      app.px.fx.fade = 1;
      app.gotoHub('journal');
    });
    return true;
  }
  return false;
}
