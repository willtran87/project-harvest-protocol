// @ts-check
// Recipe Book Guest Book / Chronicle Threat Index UI:
//   - Discovery-gated list with category filters ('all', 'visitors', 'vehicles', 'guards', 'bosses', 'tactics')
//   - Explicit empty / undiscovered slots ('???') so the player sees what remains to be discovered
//   - Progressive 1-per-rAF 3D thumbnail rendering with full archetype, Head/PRIME, and Side-Order Guard silhouettes
//   - Course Log cross-links showing logged vs. unlogged visitors and side-order guard per course
import { Theme, tx } from '../core/theme.js';
import { MISSIONS } from '../data/missions.js';
import { ENEMY_DEFS, buildFrame, frameSteps, enemyPal } from '../game/enemies.js';
import { dressMiniFrame } from '../game/miniboss.js';
import { dressArch } from '../game/archetype-models.js';
import { buildHostile } from '../game/hvehicles.js';
import { buildDrone, buildRoller, buildTurret } from '../mech/builders.js';
import { toonMat, BASE_PAL } from '../gfx/build.js';
import { foodPal } from '../mech/animal.js';
import { models as swarmModels } from '../game/swarm.js';
import { objThumb } from './thumbs.js';
import {
  BESTIARY_ALL,
  BESTIARY_BY_ID,
  BESTIARY_CATS,
  bestiaryName,
  isBestiaryUnlocked,
  bestiaryLockHint,
  bestiaryStats,
  bestiaryForCourse,
} from '../data/bestiary-data.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** @type {Map<string, string>} */
const enemyThumbCache = new Map();
/** @type {any} */
let sharedThumbMat = null;

/**
 * Time-sliceable generator to build and render a dressed 3D thumbnail for any hostile frame, archetype, guard, vehicle, drone, or swarm kind.
 * Yields between Mech assembly stages so main-thread slices stay under 4ms.
 * @param {string} defId
 * @param {0 | 1} layer
 */
function* buildEnemyThumbSteps(defId, layer) {
  const key = `${defId}|${layer}`;
  const hit = enemyThumbCache.get(key);
  if (hit !== undefined) return hit;

  const D = ENEMY_DEFS[defId];
  if (!D) {
    enemyThumbCache.set(key, '');
    return '';
  }

  const war = layer === 1;
  const mat = sharedThumbMat || (sharedThumbMat = toonMat());
  const bg = war ? '#0a0f12' : '#261820';
  const withLayer = (fn) => {
    const prevIdx = Theme.idx;
    Theme.idx = layer;
    try { return fn(); } finally { Theme.idx = prevIdx; }
  };

  let url = '';
  try {
    if (D.swarm && D.kind) {
      url = withLayer(() => {
        const g = swarmModels(D.kind, war)[0].build(mat);
        const u = objThumb(g, { size: 132, yaw: 0.72, pitch: 0.4, bg, fmt: 'image/webp', q: 0.9 }) || '';
        g.traverse((/** @type {any} */ x) => { if (x.geometry) x.geometry.dispose(); });
        return u;
      });
    } else if (D.lo) {
      const baseType = D.base || defId;
      const pal = withLayer(() => enemyPal(defId, war));
      const it = withLayer(() => frameSteps(D, pal, baseType, war, { noBake: true, noWear: true, noShadow: true, noWires: !war }));
      let m = null;
      for (;;) {
        const r = withLayer(() => it.next());
        if (r.done) { m = r.value; break; }
        yield;
      }
      if (m) {
        withLayer(() => {
          if (defId.startsWith('mb_')) {
            try { dressMiniFrame(m, defId); } catch { /* cosmetic */ }
          }
          if (D.arch) {
            try { dressArch({ def: D, mech: m }, war); } catch { /* cosmetic */ }
          }
        });
        yield;
        url = withLayer(() => {
          for (let i = 0; i < 3; i++) {
            m.update(1 / 60, { x: 0, y: 0, z: 0, heading: 0, aim: 0, vx: 0, vz: 0 });
          }
          if (m.blob) m.blob.visible = false;
          if (m.mat && m.mat.userData && m.mat.userData.char) m.mat.userData.char.value = 1;
          const u = objThumb(m.root, { size: 132, yaw: 0.68, pitch: 0.34, bg, fmt: 'image/webp', q: 0.9 }) || '';
          if (m.dispose) m.dispose();
          return u;
        });
      }
    } else if (D.vehicle) {
      url = withLayer(() => {
        const b = buildHostile(D.vehicle, D.pal[war ? 1 : 0], BASE_PAL, war, mat);
        const u = objThumb(b.group, { size: 132, yaw: 0.84, pitch: 0.42, bg, fmt: 'image/webp', q: 0.9 }) || '';
        b.group.traverse((/** @type {any} */ x) => { if (x.geometry) x.geometry.dispose(); });
        return u;
      });
    } else if (D.model === 'drone' || D.model === 'roller' || D.model === 'turret') {
      url = withLayer(() => {
        const pal = enemyPal(defId, war);
        const fp = { ...foodPal(pal), ...pal };
        const b = D.model === 'drone'
          ? buildDrone(fp, mat)
          : D.model === 'roller'
            ? buildRoller(fp, mat)
            : buildTurret(fp, mat);
        if (D.arch) {
          try { dressArch({ def: D, pal: fp, mat, model: b, root: b.group }, war); } catch { /* cosmetic */ }
        }
        const u = objThumb(b.group, { size: 132, yaw: 0.76, pitch: 0.4, bg, fmt: 'image/webp', q: 0.9 }) || '';
        b.group.traverse((/** @type {any} */ x) => { if (x.geometry) x.geometry.dispose(); });
        return u;
      });
    }
  } catch {
    url = '';
  }

  enemyThumbCache.set(key, url);
  return url;
}

/**
 * Render and cache synchronously when needed.
 * @param {string} defId
 * @param {0 | 1} layer
 */
function buildEnemyThumbNow(defId, layer) {
  const it = buildEnemyThumbSteps(defId, layer);
  for (;;) { const r = it.next(); if (r.done) return r.value || ''; }
}

/**
 * Progressive thumbnail HTML for a bestiary entry (cached `<img>` or async time-sliced placeholder).
 * @param {import('../data/bestiary-data.js').BestiaryEntry} e
 * @param {0 | 1} layer
 * @param {{ enqueueThumb: (qk: string, fn: () => boolean | 'more', priority?: boolean) => void, stillThumbHtml: (pk: string, l: 0 | 1, pr?: boolean) => string }} hooks
 * @param {boolean} [priority=false]
 */
function entryThumbHtml(e, layer, hooks, priority = false) {
  if (e.glyph) {
    return `<span class="jglyph" aria-hidden="true">${esc(e.glyph)}</span>`;
  }
  if (e.stillThumb) {
    return hooks.stillThumbHtml(e.stillThumb, layer, priority);
  }
  const defId = e.thumbId || e.id;
  const k = `${defId}|${layer}`;
  const hit = enemyThumbCache.get(k);
  if (hit !== undefined) {
    return hit ? `<img src="${hit}" alt="">` : `<span class="jlock">❖</span>`;
  }
  const qk = 'e:' + k;
  /** @type {Generator<any, string, any> | null} */
  let gen = null;
  hooks.enqueueThumb(qk, () => {
    if (typeof document === 'undefined') return false;
    const sel = `[data-jhost="${CSS.escape ? CSS.escape(k) : k}"]`;
    const targets = document.querySelectorAll(sel);
    if (!targets.length) { gen = null; return false; }
    if (!gen) gen = buildEnemyThumbSteps(defId, layer);
    const t0 = performance.now();
    for (;;) {
      const r = gen.next();
      if (r.done) {
        gen = null;
        const u = r.value;
        if (u) {
          for (const el of targets) el.innerHTML = `<img src="${u}" alt="">`;
        }
        return true;
      }
      if (performance.now() - t0 >= 3.2) return 'more';
    }
  }, priority);
  return `<span data-jhost="${esc(k)}" style="display:contents"></span>`;
}

/**
 * Count discovered vs. total entries for the top sub-tab badge.
 * @param {any} save
 */
export function bestiaryProgress(save) {
  let open = 0;
  for (const e of BESTIARY_ALL) {
    if (isBestiaryUnlocked(e, save)) open++;
  }
  return { open, total: BESTIARY_ALL.length };
}

/**
 * Render the Guest Book / Threat Index left list, category filter bar, and right detail pane.
 * @param {any} ui
 * @param {any} hs
 * @param {{ enqueueThumb: (qk: string, fn: () => boolean | 'more', priority?: boolean) => void, stillThumbHtml: (pk: string, l: 0 | 1, pr?: boolean) => string }} hooks
 */
export function renderBestiarySection(ui, hs, hooks) {
  const s = ui.app.save;
  const ti = /** @type {0 | 1} */ (Theme.idx ? 1 : 0);
  const curCat = hs.jbcat || 'all';
  const filtered = curCat === 'all'
    ? BESTIARY_ALL
    : BESTIARY_ALL.filter((e) => e.cat === curCat);

  const curEntry = filtered.find((e) => e.id === hs.jbest)
    || BESTIARY_BY_ID[hs.jbest] && curCat === 'all' && BESTIARY_BY_ID[hs.jbest]
    || filtered.find((e) => isBestiaryUnlocked(e, s))
    || filtered[0];
  if (curEntry) hs.jbest = curEntry.id;

  const totalOpen = BESTIARY_ALL.filter((e) => isBestiaryUnlocked(e, s)).length;
  const catOpen = filtered.filter((e) => isBestiaryUnlocked(e, s)).length;

  const filterBar = `<div class="jbfilters" role="group" aria-label="${ti ? 'Threat categories' : 'Guest categories'}">${
    BESTIARY_CATS.map((c) => {
      const list = c.id === 'all' ? BESTIARY_ALL : BESTIARY_ALL.filter((e) => e.cat === c.id);
      const nOpen = list.filter((e) => isBestiaryUnlocked(e, s)).length;
      const on = c.id === curCat;
      return `<button class="jbchip ${on ? 'on' : ''}" data-a="jbcat" data-v="${c.id}"><span>${esc(c.label[ti])}</span><small>${nOpen}/${list.length}</small></button>`;
    }).join('')
  }</div>`;

  const progLabel = `<div class="jprog"><span>${ti ? 'DISCOVERED RECORDS' : 'Logged Pages'}</span><b>${catOpen} / ${filtered.length}${curCat !== 'all' ? ` (${totalOpen} / ${BESTIARY_ALL.length})` : ''}</b></div>${filterBar}`;

  const listHtml = filtered.map((e) => {
    const idx = BESTIARY_ALL.indexOf(e) + 1;
    const num = String(idx).padStart(2, '0');
    const open = isBestiaryUnlocked(e, s);
    const on = curEntry && e.id === curEntry.id;
    const nm = open ? tx(bestiaryName(e)) : '???';
    const sub = open ? tx(e.role) : tx(bestiaryLockHint(e));
    const th = open ? entryThumbHtml(e, ti, hooks, false) : `<span class="jlock">?</span>`;
    const badge = open
      ? (e.cat === 'bosses' ? '★' : e.cat === 'guards' ? '❖' : '✓')
      : (ti ? 'UNMET' : 'Empty');
    const badgeCls = open ? (e.cat === 'bosses' || e.cat === 'guards' ? 'gold' : 'good') : '';
    return `<button class="jrow ${on ? 'on' : ''} ${open ? '' : 'locked jempty'}" data-a="jitem" data-v="${e.id}">
      <div class="jth">${th}</div>
      <div class="jmeta">
        <span class="jk">#${num} · ${esc(open ? tx(BESTIARY_CATS.find((c) => c.id === e.cat)?.label || ['Entry', 'RECORD']) : (ti ? 'UNLOGGED ENTRY' : 'Unwritten Recipe'))}</span>
        <span class="jn">${esc(nm)}</span>
        <span class="jsub">${esc(sub)}</span>
      </div>
      <span class="jbadge ${badgeCls}">${esc(badge)}</span>
    </button>`;
  }).join('');

  let detailHtml = '';
  if (!curEntry) {
    detailHtml = '';
  } else if (!isBestiaryUnlocked(curEntry, s)) {
    const idx = BESTIARY_ALL.indexOf(curEntry) + 1;
    const num = String(idx).padStart(2, '0');
    const hint = tx(bestiaryLockHint(curEntry));
    const mIdx = MISSIONS.findIndex((m) => m.id === curEntry.first);
    const courseOpen = mIdx >= 0 && ui.unlocked(mIdx);
    const mObj = mIdx >= 0 ? MISSIONS[mIdx] : null;
    detailHtml = `
      <div class="jlocked-card jmystery">
        <div class="biglock">?</div>
        <div class="jeyebrow">#${num} · ${ti ? 'UNDISCOVERED RECORD' : 'Blank Page in the Book'}</div>
        <h3 class="h">${esc(ti ? 'ENTRY NOT YET LOGGED' : 'Not Yet Met on the Floor')}</h3>
        <p>${esc(hint)}</p>
        <p class="jmys-note">${esc(ti
          ? 'Encounter this unit or formation in the field — or clear its home operation — to record its full profile, abilities, weak arcs, and counterplay.'
          : 'Meet this visitor during service — or finish serving its home course — to fill in its habits, floor marks, soft spots, and best utensils.')}</p>
        ${courseOpen && mObj ? `<div class="jactions" style="justify-content:center;border:none;margin-top:8px;padding-top:4px"><button class="btn alt small" data-a="jjumpcourse" data-v="${mObj.id}">${ti ? `Inspect Wave ${String(mIdx + 1).padStart(2, '0')} ▸` : `Open Course ${String(mIdx + 1).padStart(2, '0')} Page ▸`}</button></div>` : ''}
      </div>`;
  } else {
    const idx = BESTIARY_ALL.indexOf(curEntry) + 1;
    const num = String(idx).padStart(2, '0');
    const nm = tx(bestiaryName(curEntry));
    const st = bestiaryStats(curEntry, s);
    const heroThumb = entryThumbHtml(curEntry, ti, hooks, true);

    const coursesRow = (curEntry.courses || [curEntry.first]).map((mId) => {
      const mIdx = MISSIONS.findIndex((m) => m.id === mId);
      if (mIdx < 0) return '';
      const m = MISSIONS[mIdx];
      const cNum = String(mIdx + 1).padStart(2, '0');
      const cleared = !!s.missions?.[mId]?.cleared;
      const mOpen = cleared || ui.unlocked(mIdx);
      if (!mOpen) {
        return `<span class="jbtag muted">${ti ? `Wave ${cNum} · ???` : `Course ${cNum} · ???`}</span>`;
      }
      const shortNm = tx(m.name).split(' // ').pop() || tx(m.name);
      return `<button class="jbtag link ${cleared ? 'cleared' : ''}" data-a="jjumpcourse" data-v="${mId}">${esc(`${ti ? 'W' : 'C'}${cNum} · ${shortNm}`)}${cleared ? ' ✓' : ''}</button>`;
    }).filter(Boolean).join('');

    const partsBlock = curEntry.partsNote && curEntry.partsNote.length
      ? `<div class="jbsec">
          <div class="jbshead">${ti ? 'BREAKABLE PARTS & WEAK ARCS' : 'Soft Spots & Pieces to Knock Off'}</div>
          <div class="jblist">${curEntry.partsNote.map((p) => `<div class="jbcard part"><div class="jbctop"><b>${esc(tx(p.name))}</b></div><p>${esc(tx(p.desc))}</p></div>`).join('')}</div>
        </div>`
      : '';

    const phasesBlock = curEntry.phasesNote && curEntry.phasesNote.length
      ? `<div class="jbsec">
          <div class="jbshead">${ti ? 'PHASE ESCALATION' : 'How Service Escalates'}</div>
          <div class="jblist">${curEntry.phasesNote.map((ph) => `<div class="jbcard phase"><div class="jbctop"><b>${esc(tx(ph.name))}</b></div><p>${esc(tx(ph.desc))}</p></div>`).join('')}</div>
        </div>`
      : '';

    const eliteNote = st.hasElite
      ? `<div class="jbstage-elite ${st.eliteMet ? 'met' : 'unmet'}">
          <span class="jsk">${ti ? 'PRIME RANK VARIANT' : 'Head Chef Variant'}</span>
          ${st.eliteMet
            ? esc(ti
              ? `${tx(ENEMY_DEFS['x_' + curEntry.id].name)}: 2.3× integrity, gold command trim, and chains a second larger move immediately after its signature telegraph.`
              : `${tx(ENEMY_DEFS['x_' + curEntry.id].name)}: Wears a tall white toque with 2.3× shell and follows its signature move with a second larger helping right away!`)
            : esc(ti
              ? 'Unlogged senior variant exists on later waves — log on contact.'
              : 'A tall-hat senior version visits busier courses — meet one to log it!')}
        </div>`
      : '';

    detailHtml = `
      <div class="jbhero">
        <div class="jbport">${heroThumb}</div>
        <div class="jbtitle">
          <div class="jeyebrow">#${num} · ${esc(tx(curEntry.role))}</div>
          <h2 class="h">${esc(nm)}</h2>
          <div class="jstats jbstats">
            <div class="jstat"><span>${ti ? 'Integrity' : 'Shell'}</span><b>${esc(st.sturdiness[ti])}</b></div>
            <div class="jstat"><span>${ti ? 'Mobility' : 'Pace'}</span><b>${esc(st.pace[ti])}</b></div>
            <div class="jstat"><span>${ti ? 'Reach' : 'Table Reach'}</span><b>${esc(st.reach[ti])}</b></div>
            <div class="jstat"><span>${ti ? 'Protection' : 'Crust & Soft Spot'}</span><b>${esc(st.shell[ti])}</b></div>
            <div class="jstat"><span>${ti ? 'Best Class' : 'Best Utensils'}</span><b>${esc(st.best[ti])}</b></div>
          </div>
        </div>
      </div>
      <div class="jbody">
        <div class="jstage">
          <div class="jsk">${ti ? 'ROLE & FIELD BEHAVIOR' : 'Floor Habits & Role'}</div>
          ${esc(tx(curEntry.behavior))}
        </div>
        <div class="jbsec">
          <div class="jbshead">${ti ? 'ABILITIES & TELEGRAPHED MARKS' : 'Signature Moves & Marked Ground'}</div>
          <div class="jblist">
            ${curEntry.abilities.map((ab) => `
              <div class="jbcard">
                <div class="jbctop">
                  <b>${esc(tx(ab.name))}</b>
                  <span class="jbmark">${esc(tx(ab.mark))}</span>
                </div>
                <p>${esc(tx(ab.desc))}</p>
              </div>`).join('')}
          </div>
        </div>
        ${partsBlock}
        ${phasesBlock}
        <div class="jstage jcounter">
          <div class="jsk">${ti ? 'COUNTERPLAY & OPENING' : 'How to Handle Safely'}</div>
          ${esc(tx(curEntry.counter))}
        </div>
        ${eliteNote}
        ${coursesRow ? `<div class="jbsec"><div class="jbshead">${ti ? 'LOGGED SECTORS' : 'Courses Spotted'}</div><div class="jbtags">${coursesRow}</div></div>` : ''}
      </div>`;
  }

  return { progLabel, listHtml, detailHtml };
}

/**
 * Render clickable discovery-gated enemy/guard/squad chips inside a Course Log (`courses`) page.
 * Discovered entries click directly to their Guest Book page; undiscovered entries show as `???` slots!
 * @param {string} mId
 * @param {any} save
 */
export function courseBestiaryStripHtml(mId, save) {
  const entries = bestiaryForCourse(mId);
  if (!entries.length) return '';
  const ti = Theme.idx ? 1 : 0;
  const openCount = entries.filter((e) => isBestiaryUnlocked(e, save)).length;
  const chips = entries.map((e) => {
    const open = isBestiaryUnlocked(e, save);
    const label = open
      ? tx(bestiaryName(e))
      : e.cat === 'guards'
        ? (ti ? '??? (Secondary Warden)' : '??? (Side Guard)')
        : '???';
    const cls = open
      ? (e.cat === 'bosses' || e.cat === 'guards' ? 'gold' : 'open')
      : 'empty';
    return `<button class="jbtag link ${cls}" data-a="jjumpbest" data-v="${e.id}" title="${esc(open ? tx(e.role) : tx(bestiaryLockHint(e)))}">${esc(label)}</button>`;
  }).join('');

  return `<div class="jstage jcourse-threats">
    <div class="jsk">${ti ? `SECTOR CONTACTS (${openCount} / ${entries.length} LOGGED)` : `Floor Visitors & Guards (${openCount} / ${entries.length} met)`}</div>
    <div class="jbtags">${chips}</div>
  </div>`;
}
