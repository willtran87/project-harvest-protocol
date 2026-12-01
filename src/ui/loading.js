// @ts-check
// The mission pre-fight transit screen, drawn inside #fade while main.js _loadBattle builds the level and warms shaders.
// Designed around a 3-to-5 second attention budget: two balanced focal columns (Briefing + Threat Spotlight + Tabs on the
// left; Arena Silhouette + Frame Transit Pod + Keybind Kit on the right) above one unified Diegetic Transit Rail.
// Plain DOM + cached images/SVGs only; every continuous animation uses compositor-only transform or opacity.
import { Theme, tx } from '../core/theme.js';
import { report } from '../core/report.js';
import { MISSIONS, THREAT_NAMES } from '../data/missions.js';
import { SQUADS, SQUAD_PLAN } from '../data/squads.js';
import { BOSSES } from '../data/bosses.js';
import { MINI_BOSSES } from '../data/minibosses.js';
import { MINIBOSSES } from '../game/miniboss.js';
import { ENEMY_DEFS } from '../game/enemies.js';
import { GUIDE, GUIDE_ITEMS, TIPS } from './guide-data.js';
import { PARTS, STARTER_OWNED, computeStats } from '../mech/parts.js';
import { PILOTS } from '../mech/mods.js';
import { DEF_TEXT } from '../mech/defence-data.js';
import { DEFAULT_BINDS } from '../core/save.js';
import { secondOn } from '../data/economy.js';
import { TOP_BY, cleanPick } from '../data/toppings.js';
import { drawPortrait } from './portraits.js';
import { madePics, levelPreview, kindOf, IC } from './orders.js';
import { madeThumb } from './thumbs.js';
import { fmtTime } from '../core/util.js';
import { STEP_LINES, MILESTONES, FRAGMENTS, TABS_ASIDES, WORDS } from './loading-data.js';
import { startBed } from './loading-sound.js';

export const LOADING = {
  tipEvery: 9.0,   // seconds on Card 1 (Boss / Newcomer) before auto-cycling on very long loads
  outMs: 340,      // cloche-lift / drop-clamp unseal hand-off into the opening fly-over
  readyBeatMs: 180 // brief beat at 100% on cine launches so completion registers cleanly
};

const ORDER = ['start', 'world', 'effects', 'player', 'level', 'objective', 'dressing', 'vehicles', 'crowd', 'frames', 'reveal', 'flats', 'warm', 'ready'];
const STEP_CEIL = { start: 0.03, world: 0.28, effects: 0.32, player: 0.35, level: 0.41, objective: 0.46, dressing: 0.51, vehicles: 0.53, crowd: 0.56, frames: 0.61, reveal: 0.62, flats: 0.63, warm: 0.98, ready: 1 };

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c));
const P = (k) => tx(/** @type {any} */ (WORDS)[k]);
const first = (s, n = 1) => { const parts = String(s || '').match(/[^.!?]+[.!?]+["”’]?/g); return parts ? parts.slice(0, n).join(' ').trim() : String(s || ''); };
const keyCap = (c) => ({ Mouse0: 'LMB', Mouse2: 'RMB', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'RShift', ControlLeft: 'Ctrl', AltLeft: 'Alt' }[c] || String(c || '?').replace(/^Key|^Digit/, ''));

// Bespoke ornaments & tactical emblems (used when 3D thumbnails have not been cached yet, or for squad/item cards)
const ROSETTE = '<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6">' + Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return `<circle cx="${(32 + Math.cos(a) * 24).toFixed(1)}" cy="${(32 + Math.sin(a) * 24).toFixed(1)}" r="5.2"/>`; }).join('') + '<circle cx="32" cy="32" r="18"/><circle cx="32" cy="32" r="15.5" stroke-dasharray="1.5 2.5"/></g><path d="M32 42c0-7 0-12 0-16M32 31c-4-1-7-4-7-8 4 0 7 3 7 8zM32 27c3-1 6-4 6-8-4 0-6 3-6 8z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const INSIGNIA = '<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M32 4l24 14v28L32 60 8 46V18z"/><path d="M32 10l19 11v22L32 54 13 43V21z" stroke-dasharray="2 2"/><path d="M20 38l12 7 12-7M20 44l12 7 12-7"/></g><path d="M32 16l3 7.5h8l-6.5 5 2.5 8-7-5-7 5 2.5-8-6.5-5h8z" fill="currentColor"/></svg>';
const CLOCHE_SVG = '<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M18 82a42 42 0 0 1 84 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="60" cy="36" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="12" y1="83" x2="108" y2="83" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="6" fill="#c8503a" stroke="#4a2f2a" stroke-width="1.8"/><circle cx="10" cy="7" r="1.8" fill="#fffaf0" opacity="0.85"/><path d="M12 15v6" stroke="#4a2f2a" stroke-width="2" stroke-linecap="round"/></svg>';
const DIAL_SVG = '<svg class="dial" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/><g class="hand" style="transform-origin:10px 10px"><line x1="10" y1="10" x2="10" y2="4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></g><circle cx="10" cy="10" r="1.5" fill="currentColor"/></svg>';
const TICK = '<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M2 8l2-2 3 3 6-6 2 2-8 8z"/></svg>';

const EMB = {
  boss: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 34l4-18 12 9 12-9 4 18z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M8 38h32M24 10l3 5-3 5-3-5z" fill="currentColor" stroke="currentColor" stroke-width="2"/></svg>',
  shield: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 10h28v14c0 9-6 15-14 18-8-3-14-9-14-18z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 14v22M16 20h16" stroke="currentColor" stroke-width="2" opacity="0.75"/></svg>',
  sniper: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="13" fill="none" stroke="currentColor" stroke-width="2.2"/><line x1="24" y1="5" x2="24" y2="15" stroke="currentColor" stroke-width="2.2"/><line x1="24" y1="33" x2="24" y2="43" stroke="currentColor" stroke-width="2.2"/><line x1="5" y1="24" x2="15" y2="24" stroke="currentColor" stroke-width="2.2"/><line x1="33" y1="24" x2="43" y2="24" stroke="currentColor" stroke-width="2.2"/><circle cx="24" cy="24" r="2.6" fill="currentColor"/></svg>',
  mortar: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 36c6-20 22-20 28 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="3 3"/><ellipse cx="36" cy="37" rx="6" ry="3" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="36" r="3.5" fill="currentColor"/></svg>',
  roller: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="26" cy="24" r="12" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="26" cy="24" r="4.5" fill="currentColor"/><path d="M6 18h10M4 24h10M6 30h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  fly: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 22l18-8 18 8-18 6z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M16 28l8 9 8-9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  medic: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="10" y="10" width="28" height="28" rx="6" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M24 16v16M16 24h16" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>',
  swarm: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="16" cy="18" r="4" fill="currentColor"/><circle cx="31" cy="15" r="3.5" fill="currentColor"/><circle cx="24" cy="27" r="4.5" fill="currentColor"/><circle cx="14" cy="33" r="3.2" fill="currentColor"/><circle cx="34" cy="31" r="3.8" fill="currentColor"/></svg>',
  vehicle: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 18h23v13H7zM30 22h8l4 5v4h-12z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="15" cy="34" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="35" cy="34" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  squad: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="18" width="9" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="20" y="13" width="9" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="31" y="18" width="9" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  kit: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 14h20l4 8v14H10V22z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M19 14v-4h10v4M18 26h12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  frame: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="15" y="12" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M19 8h10v4H19zM9 15h6v11H9zM33 15h6v11h-6zM17 28v11M31 28v11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="24" cy="20" r="2.6" fill="currentColor"/></svg>',
};

function emblemFor(id) {
  if (!id) return EMB.frame;
  if (id === 'giraffe' || id === 'overmind' || /^mb_/.test(id)) return EMB.boss;
  const D = ENEMY_DEFS[id] || {};
  if (D.boss || D.elite || id === 'elite' || id === 'warden') return EMB.boss;
  if (D.swarm) return EMB.swarm;
  if (D.fly || /drone|gunship|spot|decoy|jam/.test(id)) return EMB.fly;
  if (D.vehicle || /^v_/.test(id)) return EMB.vehicle;
  if (/shield|wall/.test(id)) return EMB.shield;
  if (/sniper|hook|tether/.test(id)) return EMB.sniper;
  if (/mortar|bomber|hazard|miner/.test(id)) return EMB.mortar;
  if (/medic|relink|lull|conduct/.test(id)) return EMB.medic;
  if (/roller|charger|burrow|jump|stalk/.test(id)) return EMB.roller;
  return EMB.frame;
}

const TELE_SVG = {
  lane: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="1.5" width="5" height="13" rx="0.8" fill="currentColor"/></svg>',
  circle: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="currentColor"/></svg>',
  cone: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14.5L1.8 3.5a7.5 7.5 0 0 1 12.4 0z" fill="currentColor"/></svg>',
  ring: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="2.6 1.8"/></svg>',
  shield: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5h10v5c0 3.5-2.2 5.5-5 6.8-2.8-1.3-5-3.3-5-6.8z" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  tether: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="4" cy="12" r="2.2" fill="currentColor"/><circle cx="12" cy="4" r="2.2" fill="currentColor"/><path d="M5.6 10.4L10.4 5.6" stroke="currentColor" stroke-width="2" stroke-dasharray="2 1.5"/></svg>',
};
const TELE_KEY = { lane: 'teleLane', circle: 'teleCircle', cone: 'teleCone', ring: 'teleRing', shield: 'teleShield', tether: 'teleTether' };
function teleFor(id, atk, text) {
  const fn = atk && atk.marks ? String(atk.marks) : '';
  let k = '';
  if (/\.lane\(/.test(fn)) k = 'lane';
  else if (/\.cone\(/.test(fn)) k = 'cone';
  else if (/\.ring\(/.test(fn)) k = 'ring';
  else if (/\.circle\(/.test(fn)) k = 'circle';
  else {
    const s = `${id || ''} ${text || ''}`;
    if (/tether|leash|ribbon/i.test(s)) k = 'tether';
    else if (/lane|aim line|marked line|marked path|placemat/i.test(s)) k = 'lane';
    else if (/cone|marked fan|wedge/i.test(s)) k = 'cone';
    else if (/dashed ring|dashed area|marked ring|\bring\b/i.test(s)) k = 'ring';
    else if (/circle|marked spot|barrages|crumb|timed charge/i.test(s)) k = 'circle';
    else if (/shield|crusty in front|lid in front|plated in front|big tray/i.test(s)) k = 'shield';
  }
  return k ? { k, svg: TELE_SVG[k], lbl: P(TELE_KEY[k]) } : null;
}
const gMedia = (c) => c.spin
  ? `<span class="g-spin"><img class="spin-strip" src="${c.spin}" alt=""></span>`
  : c.url ? `<img src="${c.url}" alt="">` : `<span class="gl">${c.emb}</span>`;

/** @type {{ root: HTMLElement | null, m: any, t0: number, lines: Record<string, string>, deck: Array<any>, tips: string[], cardI: number, tipT: number, notes: Array<any>, noteI: number, step: number, stepKey: string, target: number, ceil: number, shown: number, raf: number, lastRaf: number, mileDone: Set<number>, bed: any, est: number, gate: any, war: boolean, pCtx: any, speaker: string, blinkI: number }} */
const S = {
  root: null, m: null, t0: 0, lines: {}, deck: [], tips: [], cardI: 0, tipT: 0, notes: [], noteI: 0,
  step: -1, stepKey: 'start', target: 0, ceil: 0.03, shown: 0, raf: 0, lastRaf: 0,
  mileDone: new Set(), bed: null, est: 0, gate: null, war: false, pCtx: null, speaker: 'Tabs', blinkI: 0
};
let loads = 0;

function missionNo(m) { const i = MISSIONS.indexOf(m); return i >= 0 ? i + 1 : 0; }
function nameParts(m) { const nm = tx(m.name || ['', '']); const i = nm.indexOf(' // '); return i >= 0 ? [nm.slice(0, i), nm.slice(i + 4)] : ['', nm]; }
function bossKey(m) { const t = m.obj && m.obj.type; return t === 'giraffe' ? 'Giraffe' : t === 'overmind' ? 'Overmind' : (m.obj && m.obj.boss) || ''; }
function bossName(m) {
  const t = m.obj && m.obj.type;
  if (t === 'giraffe' || t === 'overmind') return tx(THREAT_NAMES[t]);
  const b = m.obj && m.obj.boss, D = b && ENEMY_DEFS[b];
  return D && D.name ? tx(D.name) : '';
}
const signature = (kit) => { const a = kit && kit.attacks ? Object.values(kit.attacks)[0] : null; return a && a.name && a.tip ? /** @type {any} */ (a) : null; };

// Build the ordered Spotlight Deck: Card 0 is always the #1 threat/newcomer for this mission; remaining cards can cycle.
function buildDeck(m, s, pics, war) {
  /** @type {Array<{ tag: string, name: string, body: string, url: string, spin?: string, emb: string, tele?: { k: string, svg: string, lbl: string } | null, fresh?: boolean, big?: boolean, chorus?: boolean }>} */
  const deck = [];
  const byId = new Map((pics.meet || []).map((q) => [q.id, q]));
  const seenIds = new Set();
  const pushEnemy = (id, tag, bodyOverride, isChorus = false) => {
    if (!id || seenIds.has(id)) return;
    const D = ENEMY_DEFS[id], nm = D && D.name ? tx(D.name) : THREAT_NAMES[id] ? tx(THREAT_NAMES[id]) : '';
    const body = bodyOverride || (GUIDE[id] ? tx(GUIDE[id]) : '');
    if (!nm || !body) return;
    seenIds.add(id);
    const pm = byId.get(id);
    deck.push({
      tag, name: nm, body,
      url: (pm && pm.url) || '',
      spin: (pm && pm.spin) || '',
      emb: emblemFor(id),
      tele: teleFor(id, null, GUIDE[id] ? GUIDE[id][1] : body),
      fresh: !!(pm && pm.fresh),
      big: !!(pm && pm.big) || isChorus,
      chorus: isChorus
    });
  };
  try {
    // 1. Boss spotlight takes lead on boss stages
    const bKey = bossKey(m), bk = signature(BOSSES[bKey]), bId = (m.obj && m.obj.boss) || (m.obj && (m.obj.type === 'giraffe' || m.obj.type === 'overmind') ? m.obj.type : '');
    if (bKey && (bk || GUIDE[bId])) {
      const bNm = bossName(m) || P('boss');
      const bTip = bk ? `${tx(bk.name)} — ${tx(bk.tip)}` : tx(GUIDE[bId]);
      const pm = byId.get(bId);
      seenIds.add(bId);
      deck.push({
        tag: P('boss'), name: bNm, body: bTip,
        url: (pm && pm.url) || '', spin: (pm && pm.spin) || '', emb: EMB.boss,
        tele: teleFor(bId, bk, bTip),
        big: true, chorus: war
      });
    }
    // 2. Mission newcomers (unmet ones first so first-time players see the new archetype immediately)
    const news = [m.intro, ...(m.newcomers || [])].filter((n) => n && n.type && GUIDE[n.type] && ENEMY_DEFS[n.type]);
    const unmet = news.filter((n) => !(s.met && s.met[n.type])), orderedNews = [...unmet, ...news.filter((n) => !unmet.includes(n))];
    for (const n of orderedNews) {
      pushEnemy(n.type, P('newface'), '', false);
      if (deck.length >= 3) break;
    }
    // 3. Lead regular / heavy threat if no boss or newcomer filled Card 0
    if (!deck.length) {
      const reg = (pics.meet || []).find((q) => GUIDE[q.id] && ENEMY_DEFS[q.id]);
      if (reg) pushEnemy(reg.id, P('featured'), '', false);
    }
    // 4. Taught squad formation for this mission
    const sq = SQUADS[SQUAD_PLAN[m.id]];
    if (sq) deck.push({ tag: P('squad'), name: tx(sq.name), body: tx(sq.counter), url: '', emb: EMB.squad, tele: null });
    // 5. Secondary guard / mini-boss tell
    const mk = signature(MINI_BOSSES[m.id]), sv = s.survey && s.survey[m.id], met = !!(sv && sv.mb && sv.mb[2]);
    if (mk && MINIBOSSES[m.id]) {
      const mbPic = byId.get('mb_' + m.id);
      deck.push({
        tag: P('special'),
        name: met ? tx(MINIBOSSES[m.id].name) : P('special'),
        body: `${tx(mk.name)} — ${tx(mk.tip)}`,
        url: (met && mbPic && mbPic.url) || '', spin: (met && mbPic && mbPic.spin) || '', emb: EMB.boss,
        tele: teleFor('mb_' + m.id, mk, tx(mk.tip)),
        big: true, chorus: war
      });
    }
    // 6. Newly fitted part or mission field-item note
    const lo = s.loadout || {}, worn = new Set(Object.values(lo));
    const bought = (s.owned || []).filter((id) => worn.has(id) && !STARTER_OWNED.includes(id) && PARTS[id] && PARTS[id].desc).pop();
    if (bought) {
      const u = madeThumb(bought, s.paint || {}) || madeThumb(bought);
      deck.push({ tag: P('kitNote'), name: tx(PARTS[bought].name), body: first(tx(PARTS[bought].desc), 2), url: u, emb: EMB.kit });
    }
    if (m.obj && m.obj.leanMend) {
      deck.push({
        tag: P('fieldNote'),
        name: tx(['Light table service', 'LEAN RESUPPLY']),
        body: tx(['Before the big guest, the stalls hand out espressos and ice-cream cones instead of repair lunchboxes: arrive with your shell in good order.', 'Before the priority contact lands, drops are ammo cans and coolant, not repair kits. Arrive with hull to spare.']),
        url: '', emb: EMB.kit
      });
    } else {
      const it = GUIDE_ITEMS[1 + (Math.max(0, MISSIONS.indexOf(m)) % (GUIDE_ITEMS.length - 1))];
      if (it) deck.push({ tag: P('fieldNote'), name: tx(it[1]), body: tx(it[2]), url: '', emb: it[3] ? it[3][war ? 1 : 0] : EMB.kit });
    }
  } catch (e) { report('loading:deck', e); }
  for (const t of TIPS) {
    if (deck.length >= 5) break;
    deck.push({ tag: P('tip'), name: P('tip'), body: tx(t), url: '', emb: EMB.frame });
  }
  return deck;
}

function fragmentFor(s) {
  const done = MISSIONS.filter((q) => s.missions && s.missions[q.id] && s.missions[q.id].cleared).length;
  const open = FRAGMENTS.filter((f) => f.at <= done); if (!open.length) return null;
  const newest = open[open.length - 1]; let seen = -1;
  try { seen = +(localStorage.getItem('hp.ui.frag') || -1); } catch (e) { /* storage refused */ }
  const fresh = seen < newest.at;
  const pick = fresh ? newest : open[(loads + done) % open.length];
  try { localStorage.setItem('hp.ui.frag', String(Math.max(seen, newest.at))); } catch (e) { /* storage refused */ }
  return { t: tx(pick.t), fresh: fresh && pick === newest };
}

function paintTabs(mood, t = 0.3) {
  const r = S.root; if (!r) return;
  try {
    const cv = /** @type {HTMLCanvasElement | null} */ (r.querySelector('canvas.tabs'));
    if (cv) drawPortrait(cv, S.speaker, mood, t, S.pCtx);
  } catch (e) { report('loading:portrait', e); }
}

function renderCard(idx, fade = false) {
  const r = S.root; if (!r || !S.deck.length) return;
  const n = S.deck.length, i = ((idx % n) + n) % n;
  S.cardI = i;
  const c = S.deck[i];
  const spot = r.querySelector('.hpl-spot');
  const apply = () => {
    if (spot) spot.classList.toggle('is-chorus', !!c.chorus);
    const gEl = r.querySelector('.hpl-guests .g');
    if (gEl) {
      gEl.className = 'g spot' + (c.fresh ? ' fresh' : '') + (c.big ? ' big' : '') + (c.chorus ? ' chorus' : '') + (c.spin ? ' has-spin' : '');
      gEl.innerHTML = gMedia(c) + (c.fresh ? `<em>${esc(P('fresh'))}</em>` : '');
    }
    const kEl = r.querySelector('.tip .spot-k'); if (kEl) kEl.textContent = c.tag;
    const nEl = r.querySelector('.tip .spot-n'); if (nEl) { nEl.textContent = c.name; nEl.classList.toggle('same', c.name === c.tag); }
    const tlEl = /** @type {HTMLElement | null} */ (r.querySelector('.tip .spot-tele'));
    if (tlEl) {
      tlEl.classList.toggle('hidden', !c.tele);
      tlEl.dataset.tele = c.tele ? c.tele.k : '';
      tlEl.innerHTML = c.tele ? c.tele.svg + esc(c.tele.lbl) : '';
    }
    const tEl = r.querySelector('.tip .tt'); if (tEl) tEl.textContent = c.body;
    const cEl = r.querySelector('.tip .spot-idx'); if (cEl) cEl.textContent = n > 1 ? `${i + 1} / ${n}` : '';
  };
  if (!fade || !spot) { apply(); return; }
  spot.classList.add('swap');
  setTimeout(() => { apply(); spot.classList.remove('swap'); }, 110);
}

function applyBar(f) {
  const r = S.root; if (!r) return;
  const v = Math.max(0, Math.min(1, f));
  const rest = /** @type {HTMLElement | null} */ (r.querySelector('.loadbar .rest'));
  if (rest) rest.style.transform = 'scaleX(' + (1 - v).toFixed(3) + ')';
  const bar = r.querySelector('.loadbar');
  const pctNum = Math.round(v * 100);
  if (bar) {
    const cur = bar.getAttribute('aria-valuenow');
    const next = String(pctNum);
    if (cur !== next) bar.setAttribute('aria-valuenow', next);
  }
  const pct = r.querySelector('.clock .pct');
  if (pct) {
    const sayPct = pctNum + '%';
    if (pct.textContent !== sayPct) pct.textContent = sayPct;
  }
  const cover = /** @type {HTMLElement | null} */ (r.querySelector('.plan .cover'));
  if (cover) cover.style.transform = 'scaleY(' + Math.max(0, 1 - v / 0.65).toFixed(3) + ')';
  const hand = /** @type {HTMLElement | null} */ (r.querySelector('.clock .hand'));
  if (hand) hand.style.transform = 'rotate(' + Math.round(v * 360) + 'deg)';
}

function tickSmooth(now) {
  if (!S.root) { S.raf = 0; return; }
  const dt = Math.min(0.1, Math.max(0.001, (now - (S.lastRaf || now)) / 1000));
  S.lastRaf = now;
  if (S.stepKey === 'ready') S.shown = 1;
  else {
    if (S.shown < S.target) S.shown += Math.min(S.target - S.shown, Math.max(0.004, (S.target - S.shown) * (1 - Math.exp(-dt * 14))));
    if (S.shown >= S.target - 0.003 && S.shown < S.ceil) S.shown += (S.ceil - S.shown) * (1 - Math.exp(-dt * 0.65));
  }
  applyBar(S.shown);
  if (S.stepKey !== 'ready') S.raf = requestAnimationFrame(tickSmooth);
  else S.raf = 0;
}

// ---------------------------------------------------------------- the screen
/** @param {any} app @param {any} m */
export function openLoading(app, m) {
  const host = app.ui && app.ui.fadeEl; if (!host || !m) return;
  closeNow();
  loads++;
  const s = app.save, war = Theme.idx === 1, ti = Theme.idx;
  S.m = m; S.t0 = performance.now(); S.step = -1; S.stepKey = 'start'; S.cardI = 0; S.tipT = 0; S.est = 0; S.gate = null;
  S.target = 0; S.ceil = STEP_CEIL.start; S.shown = 0; S.lastRaf = performance.now(); S.mileDone = new Set(); S.war = war;
  S.lines = {};
  for (const k of ORDER) { const L = STEP_LINES[k] || []; if (L.length) S.lines[k] = tx(L[(loads + k.length) % L.length]); }

  let pics = { meet: /** @type {any[]} */ ([]), me: '' }; try { pics = madePics(m, s); } catch (e) { report('loading:pics', e); }
  let pv = /** @type {any} */ ({ url: '', quarters: [], bar: 20 }); try { pv = levelPreview(m, s.survey && s.survey[m.id], s.missions && s.missions[m.id]) || pv; } catch (e) { report('loading:map', e); }

  S.deck = buildDeck(m, s, pics, war);
  S.tips = S.deck.map((c) => c.body);

  const [, title] = nameParts(m), no = missionNo(m), quarters = (pv.quarters || []).map((q) => tx(q));
  const K = kindOf(m), kindLbl = K[1 + ti], kindSvg = IC[K[0]] || '';
  const diffIdx = Math.max(0, Math.min(2, (s.settings && s.settings.diff) ?? 1));
  const diffLbl = secondOn(s) ? P('second') : P(/** @type {'diff0'|'diff1'|'diff2'} */ ('diff' + diffIdx));

  const lo = s.loadout || {}, pn = (k) => (PARTS[lo[k]] && lo[k] !== 'b_none' ? tx(PARTS[lo[k]].name) : '');
  let st = /** @type {any} */ ({}); try { st = computeStats(lo) || {}; } catch (e) { st = {}; }
  const weight = { light: ['Light', 'LIGHT'], heavy: ['Heavy', 'HEAVY'], overloaded: ['Over-full', 'OVERLOADED'] }[st.wstate];
  const defType = st.def && st.def.type && DEF_TEXT[st.def.type] ? DEF_TEXT[st.def.type].build[ti] : '';
  const pilotName = tx((PILOTS[s.pilot] || { name: ['', ''] }).name);
  const archeParts = [pilotName, weight ? tx(weight) : '', defType].filter(Boolean);

  // Keybind-badged equipped utensils/weapons & packs (collapsing identical L/R weapons cleanly)
  const binds = { ...DEFAULT_BINDS, ...((s.settings && s.settings.binds) || {}) };
  const gunItems = [];
  const wl = lo.wl, wr = lo.wr, nL = pn('wl'), nR = pn('wr');
  if (nL && wl === wr) {
    const u = madeThumb(wl, s.paint || {}) || madeThumb(wl);
    gunItems.push({ kbd: `${keyCap('Mouse0')}/${keyCap('Mouse2')}`, u, name: `${nL} ×2` });
  } else {
    if (nL) gunItems.push({ kbd: keyCap('Mouse0'), u: madeThumb(wl, s.paint || {}) || madeThumb(wl), name: nL });
    if (nR) gunItems.push({ kbd: keyCap('Mouse2'), u: madeThumb(wr, s.paint || {}) || madeThumb(wr), name: nR });
  }
  for (const [slot, act] of /** @type {const} */ ([['bl', 'packL'], ['br', 'packR']])) {
    const nm = pn(slot);
    if (nm) gunItems.push({ kbd: keyCap(binds[act]), u: madeThumb(lo[slot], s.paint || {}) || madeThumb(lo[slot]), name: nm });
  }
  const tops = cleanPick(s).map((id) => TOP_BY[id]).filter(Boolean);

  // Tabs voice strip: brief on uncleared courses, deep lore intercept on replays, plus interactive Tabs check-in asides
  const rec = s.missions && s.missions[m.id], frag = fragmentFor(s);
  const showFrag = !!((rec && rec.cleared && frag) || (frag && frag.fresh && no > 1 && rec));
  const brief = tx(m.brief || ['', '']);
  S.speaker = war ? 'T.A.B.S.' : 'Tabs';
  S.pCtx = { broke: !!s.broke, paint: s.paint, head: lo.head };
  const notes = [];
  const briefEntry = { tag: P('briefTag'), text: brief, fresh: false, isFrag: false, mood: war ? 'resolved' : 'bright' };
  const fragEntry = frag ? { tag: P('story'), text: frag.t, fresh: !!frag.fresh, isFrag: true, mood: war ? 'resolved' : 'skeptical' } : null;
  if (showFrag && fragEntry) { notes.push(fragEntry); if (brief) notes.push(briefEntry); }
  else { if (brief) notes.push(briefEntry); if (fragEntry && rec && rec.cleared) notes.push(fragEntry); }
  const asideKeys = bossKey(m) ? ['boss', 'a0', 'a1', 'a2', 'a3'] : ['a0', 'a1', 'a2', 'a3'];
  const moods = ['overconfident', 'skeptical', 'bright'];
  for (let ai = 0; ai < 3; ai++) {
    const ak = asideKeys[(ai + (ai === 0 && bossKey(m) ? 0 : (loads + no))) % asideKeys.length];
    const txt = tx(TABS_ASIDES[ak]);
    if (txt && !notes.some((q) => q.text === txt)) notes.push({ tag: P('tabsNote'), text: txt, fresh: false, isFrag: false, mood: war ? 'resolved' : moods[ai % moods.length] });
  }
  S.notes = notes; S.noteI = 0;
  const n0 = S.notes[0] || briefEntry;

  const c0 = S.deck[0] || { tag: P('tip'), name: '', body: '', url: '', spin: '', emb: EMB.frame, tele: null, fresh: false, big: false, chorus: false };
  const pins = pv.pins || [];

  const root = document.createElement('div');
  root.className = 'hpl' + (war ? ' war' : ' market');
  root.setAttribute('role', 'status'); root.setAttribute('aria-live', 'polite');
  root.innerHTML = `
    <div class="hpl-amb" aria-hidden="true">${war
      ? '<i class="grid"></i><i class="scan"></i><i class="shaft l"></i><i class="shaft r"></i><i class="rule top"></i><i class="rule bot"></i><i class="frm"><b class="c k1"></b><b class="c k2"></b><b class="c k3"></b><b class="c k4"></b></i>'
      : '<i class="motif"></i><i class="band top"></i><i class="band bot"></i><i class="frm"><b class="c k1"></b><b class="c k2"></b><b class="c k3"></b><b class="c k4"></b></i>' + [1, 2, 3, 4, 5, 6].map((n) => `<i class="mote m${n}"></i>`).join('')}</div>
    <div class="hpl-grid">
      <div class="hpl-col hpl-left">
        <section class="hpl-card">
          <div class="card-meta">
            <span class="k">${esc(P('course'))}${no ? ` <b class="no">${war ? String(no).padStart(2, '0') : no}</b>` : ''}</span>
            <span class="pills">
              <span class="pill kind">${kindSvg}${esc(kindLbl)}</span>
              <span class="pill diff d${diffIdx}">${esc(diffLbl)}</span>
              ${m.par ? `<span class="pill par">◷ ${esc(P('parTime'))} ${esc(fmtTime(m.par))}</span>` : ''}
            </span>
          </div>
          <h2>${esc(title)}</h2>
          <div class="goal">
            <span class="goal-ic" aria-hidden="true">★</span>
            <div class="goal-txt"><i>${esc(P('order'))}</i><b>${esc(tx(m.goal || ['', '']))}</b></div>
            ${quarters[0] ? `<span class="dist"><i>${esc(P('district'))}</i> ${esc(quarters[0])}</span>` : ''}
          </div>
        </section>

        <section class="hpl-spot ${c0.chorus ? 'is-chorus' : ''}" aria-label="${esc(P('guests'))}">
          <div class="hpl-guests">
            <span class="g spot ${c0.fresh ? 'fresh' : ''} ${c0.big ? 'big' : ''} ${c0.chorus ? 'chorus' : ''} ${c0.spin ? 'has-spin' : ''}">
              ${gMedia(c0)}
              ${c0.fresh ? `<em>${esc(P('fresh'))}</em>` : ''}
            </span>
          </div>
          <div class="tip">
            <div class="spot-head">
              <span class="spot-k">${esc(c0.tag)}</span>
              ${S.deck.length > 1 ? `<div class="spot-nav"><button type="button" class="spot-btn" data-dir="-1" aria-label="${esc(P('prevTip'))}" title="${esc(P('prevTip'))}">‹</button><span class="spot-idx">1 / ${S.deck.length}</span><button type="button" class="spot-btn" data-dir="1" aria-label="${esc(P('nextTip'))}" title="${esc(P('nextTip'))}">›</button></div>` : '<span class="spot-idx"></span>'}
            </div>
            <div class="spot-title">
              <b class="spot-n ${c0.name === c0.tag ? 'same' : ''}">${esc(c0.name)}</b>
              <span class="spot-tele ${c0.tele ? '' : 'hidden'}" data-tele="${c0.tele ? c0.tele.k : ''}">${c0.tele ? c0.tele.svg + esc(c0.tele.lbl) : ''}</span>
            </div>
            <p class="tt">${esc(c0.body)}</p>
          </div>
        </section>

        <section class="hpl-brief ${n0.isFrag ? 'is-frag' : ''}">
          <div class="tabs-wrap">
            <button type="button" class="tabs-btn" title="${esc(P('tabsAsk'))}" aria-label="${esc(P('tabsAsk'))}">
              <canvas class="tabs" width="64" height="64" aria-hidden="true"></canvas>
              <i class="tabs-pip" aria-hidden="true">${war ? '▸' : '✦'}</i>
            </button>
          </div>
          <div class="brief-body">
            <div class="brief-head">
              <b class="who">${esc(S.speaker)}</b>
              <span class="btag">${esc(n0.tag)}${n0.fresh ? ` <em>${esc(P('fresh'))}</em>` : ''}</span>
              ${war ? '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' : ''}
            </div>
            <p>${esc(n0.text)}</p>
          </div>
        </section>
      </div>

      <div class="hpl-col hpl-right">
        <section class="hpl-stage">
          <div class="stage-pair">
            <div class="hpl-map" aria-label="${esc(P('map'))}">
              <div class="k">${esc(P('map'))}</div>
              <div class="plan">
                ${pv.url ? `<img src="${pv.url}" alt="">` : ''}
                ${pins.length ? `<div class="mpins">${pins.map((p) => `<button type="button" class="mpin k-${esc(p.k)}" style="left:${p.x}%;top:${p.y}%" data-tip="${esc(p.tip)}" aria-label="${esc(p.tip)}"></button>`).join('')}</div><div class="map-tip" aria-hidden="true"></div>` : ''}
                <i class="cover"></i>
                ${war ? '<i class="sweep"></i><i class="rings"></i>' : `<i class="pin">${PIN_SVG}</i>`}
              </div>
              <div class="mkey">
                <span><i class="sw you"></i>${esc(P('startPt'))}</span>
                <span><i class="sw ord"></i>${esc(P('goalPt'))}</span>
                <span><i class="sw bar"></i>${pv.bar || 20} ${esc(P('scaleUnit'))}</span>
              </div>
            </div>

            <div class="hpl-frame">
              <div class="k">${esc(P('yours'))}</div>
              <div class="bay">
                <div class="medal">
                  <i class="ring"></i>
                  ${war ? '<i class="ret"></i><i class="clamps"><b class="cl c1"></b><b class="cl c2"></b><b class="cl c3"></b><b class="cl c4"></b></i>' : `<i class="cloche">${CLOCHE_SVG}</i>`}
                  <div class="me">${pics.me ? `<img src="${pics.me}" alt="">` : `<span class="emb">${war ? INSIGNIA : ROSETTE}</span>`}</div>
                  <b class="seal">${esc(P('sealed'))}</b>
                </div>
              </div>
            </div>
          </div>

          <div class="hpl-kit">
            <div class="arche">${esc(archeParts.join(' · '))}</div>
            <ul class="guns">${gunItems.map((g) => `<li><kbd>${esc(g.kbd)}</kbd>${g.u ? `<img src="${g.u}" alt="">` : ''}<span>${esc(g.name)}</span></li>`).join('')}</ul>
            ${tops.length ? `<div class="tops">${tops.map((t) => `<span class="top-chip"><i style="background:#${t.ic.toString(16).padStart(6, '0')}"></i>${esc(t.name[ti])}</span>`).join('')}</div>` : ''}
          </div>
        </section>
      </div>
    </div>

    <div class="loadbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
      <ol class="miles" aria-hidden="true">
        ${MILESTONES.map(([mk, ml]) => `<li data-k="${mk}"><i class="mk">${TICK}</i><span>${esc(tx(ml))}</span></li>`).join('')}
      </ol>
      <div class="track"><div class="fill"><i class="belt"></i></div><div class="glint"></div><div class="rest"></div></div>
      <div class="bar-foot">
        <div class="bar-live">
          <div class="lbl"></div>
          <div class="clock">${DIAL_SVG}<b class="pct">0%</b><span class="eta"></span></div>
        </div>
        <div class="hpl-press" aria-hidden="true">
          <button type="button" class="hpl-back" disabled>
            <kbd>${war ? 'ESC' : 'Esc'}</kbd><span>${esc(P('backBtn'))}</span>
          </button>
          <button type="button" class="hpl-go" disabled>
            ${war
              ? `<i class="go-arr" aria-hidden="true">▸</i><span class="go-lbl">${esc(P('startBtn'))}</span><kbd>SPACE</kbd>`
              : `<span class="go-lbl">${esc(P('startBtn'))}</span><i class="go-arr" aria-hidden="true">▸</i><kbd>Space</kbd>`}
          </button>
          ${S.deck.length > 1 ? `<span class="press-cyc"><kbd>←</kbd><kbd>→</kbd> ${esc(P('cycle'))}</span>` : ''}
        </div>
      </div>
    </div>`;

  let lastHov = /** @type {Element | null} */ (null);
  const showMapTip = (txt) => {
    const mt = root.querySelector('.map-tip');
    if (!mt) return;
    if (txt) { mt.textContent = txt; mt.classList.add('on'); }
    else mt.classList.remove('on');
  };
  root.addEventListener('pointerover', (e) => {
    const t = /** @type {HTMLElement | null} */ (e.target);
    const mp = t && t.closest ? /** @type {HTMLElement | null} */ (t.closest('.mpin')) : null;
    if (mp) showMapTip(mp.dataset.tip || '');
    const b = t && t.closest ? /** @type {HTMLButtonElement | null} */ (t.closest('button')) : null;
    if (!b || b.disabled || b === lastHov) { if (!b) lastHov = null; return; }
    lastHov = b;
    try { if (app.audio) app.audio.play('hover', { vol: 0.32 }); } catch (err) { /* silent */ }
  });
  root.addEventListener('pointerout', (e) => {
    const t = /** @type {HTMLElement | null} */ (e.target);
    if (t && t.closest && t.closest('.mpin')) {
      const rel = /** @type {HTMLElement | null} */ (e.relatedTarget);
      if (!rel || !rel.closest || !rel.closest('.mpin')) showMapTip('');
    }
  });
  root.addEventListener('focusin', (e) => {
    const t = /** @type {HTMLElement | null} */ (e.target);
    const mp = t && t.closest ? /** @type {HTMLElement | null} */ (t.closest('.mpin')) : null;
    if (mp) showMapTip(mp.dataset.tip || '');
  });
  root.addEventListener('focusout', (e) => {
    const t = /** @type {HTMLElement | null} */ (e.target);
    if (t && t.closest && t.closest('.mpin')) showMapTip('');
  });
  root.addEventListener('click', (e) => {
    const t = /** @type {HTMLElement | null} */ (e.target);
    const sb = t && t.closest ? /** @type {HTMLElement | null} */ (t.closest('.spot-btn')) : null;
    if (sb && S.deck.length > 1) {
      e.preventDefault(); e.stopPropagation();
      S.tipT = (performance.now() - S.t0) / 1000;
      renderCard(S.cardI + (+(sb.dataset.dir || 1)), true);
      try { if (app.audio) app.audio.play('click', { vol: 0.4 }); } catch (err) { /* silent */ }
      return;
    }
    const tb = t && t.closest ? /** @type {HTMLElement | null} */ (t.closest('.tabs-btn')) : null;
    if (tb && S.notes.length > 1) {
      e.preventDefault(); e.stopPropagation();
      S.noteI = (S.noteI + 1) % S.notes.length;
      const nx = S.notes[S.noteI], br = root.querySelector('.hpl-brief'), bb = root.querySelector('.brief-body');
      if (bb) bb.classList.add('swap');
      paintTabs(nx.mood, 0.35 + S.noteI * 0.75);
      try { if (app.audio) app.audio.play(war ? 'beep' : 'purr', { vol: 0.38 }); } catch (err) { /* silent */ }
      setTimeout(() => {
        if (br) br.classList.toggle('is-frag', !!nx.isFrag);
        const bt = root.querySelector('.hpl-brief .btag');
        if (bt) bt.innerHTML = esc(nx.tag) + (nx.fresh ? ` <em>${esc(P('fresh'))}</em>` : '');
        const bp = root.querySelector('.hpl-brief p');
        if (bp) bp.textContent = nx.text;
        if (bb) bb.classList.remove('swap');
      }, 95);
      return;
    }
    const mp = t && t.closest ? /** @type {HTMLElement | null} */ (t.closest('.mpin')) : null;
    if (mp) {
      e.preventDefault(); e.stopPropagation();
      showMapTip(mp.dataset.tip || '');
    }
  });

  host.innerHTML = ''; host.appendChild(root); host.classList.remove('hpl-out', 'hpl-snap');
  document.body.classList.add('hpl-up');
  S.root = root;
  paintTabs(war ? 'resolved' : 'bright', 0.3);
  try { if (app.audio && app.audio.ctx) { app.audio.setMusic('none'); S.bed = startBed(app.audio, war); } } catch (e) { report('loading:bed', e); S.bed = null; }
  loadProgress(app, 0, 'start');
  S.raf = requestAnimationFrame(tickSmooth);
}

/** @param {any} app @param {number} frac 0..1 @param {string} key the set-up step */
export function loadProgress(app, frac, key) {
  const r = S.root; if (!r) return;
  const f = Math.max(0, Math.min(1, frac || 0)), k = ORDER.indexOf(key);
  S.target = Math.max(S.target, f);
  if (key in STEP_CEIL) S.ceil = Math.max(S.target, STEP_CEIL[key]);
  if (key === 'ready' || f >= 1) { S.shown = 1; S.target = 1; S.ceil = 1; }
  else if (S.shown < f * 0.85) S.shown = Math.max(S.shown, f);

  if (k >= 0 && k !== S.step) {
    S.step = k; S.stepKey = key;
    const lbl = r.querySelector('.loadbar .lbl'); if (lbl && S.lines[key]) lbl.textContent = S.lines[key];
    r.dataset.step = key;
    r.classList.toggle('packed', k >= ORDER.indexOf('player'));
    r.classList.toggle('sealed', k >= ORDER.indexOf('warm'));
    r.classList.toggle('mapped', k >= ORDER.indexOf('level'));

    // Milestone nodes & gentle audio confirmation
    const miles = r.querySelectorAll('.miles li');
    miles.forEach((li, idx) => {
      const mk = /** @type {HTMLElement} */ (li).dataset.k || '';
      const at = ORDER.indexOf(mk);
      const isDone = key === 'ready' || at < k || (mk === 'ready' && f >= 1);
      const isNow = !isDone && at >= k && (idx === 0 || ORDER.indexOf((/** @type {HTMLElement} */ (miles[idx - 1])).dataset.k || '') < k);
      li.classList.toggle('on', isDone);
      li.classList.toggle('now', isNow);
      if (isDone && !S.mileDone.has(idx)) {
        S.mileDone.add(idx);
        if (S.bed && S.bed.chime) S.bed.chime(idx, mk === 'ready');
      }
    });

    // Living Tabs portrait reaction across key stages
    if (key === 'ready') paintTabs(S.war ? 'resolved' : 'overconfident', 0.4);
    else if (key === 'warm') paintTabs(S.war ? 'resolved' : 'skeptical', 0.8);
    else if (k % 3 === 1) paintTabs(S.war ? 'resolved' : 'bright', 0.3 + k * 0.45);
  }

  applyBar(S.shown);

  const el = (performance.now() - S.t0) / 1000, eta = r.querySelector('.clock .eta');
  if (eta) {
    let say = '';
    if (f >= 1) say = '';
    else if (f > 0.08 && el > 0.45) {
      const left = (el * (1 - f)) / f;
      S.est = S.est ? S.est * 0.65 + left * 0.35 : left;
      const secs = Math.max(1, Math.round(S.est));
      say = S.war ? `· ${String(secs).padStart(2, '0')}S` : `· ~${secs}s`;
    }
    if (eta.textContent !== say) eta.textContent = say;
  }

  if (S.deck.length > 1 && key !== 'ready' && el - S.tipT > LOADING.tipEvery) {
    S.tipT = el;
    renderCard(S.cardI + 1, true);
  }
}

// Interactive pre-combat ready gate (settings.deployKey, on by default for player launches; bypassed on automated __hp.start
// unless deployKey is explicitly set), plus a brief completion beat on cine launches when auto-deploying.
/** @param {any} app @returns {Promise<'go'|'abort'|void>} */
export function loadGate(app) {
  const st = (app.save && app.save.settings) || {};
  if (!S.root || app.hold) return Promise.resolve();
  const want = st.deployKey !== undefined ? !!st.deployKey : !app._autoDeploy;
  if (!want || (S.m && S.m.bare)) {
    if (app.skipCine) return Promise.resolve();
    return new Promise((res) => setTimeout(res, LOADING.readyBeatMs));
  }
  app._readGate = true;
  const r = S.root;
  r.classList.add('waiting');
  const pr = r.querySelector('.hpl-press'); if (pr) pr.setAttribute('aria-hidden', 'false');
  const goBtn = /** @type {HTMLButtonElement | null} */ (r.querySelector('.hpl-go'));
  const backBtn = /** @type {HTMLButtonElement | null} */ (r.querySelector('.hpl-back'));
  if (goBtn) goBtn.disabled = false;
  if (backBtn) backBtn.disabled = false;
  return new Promise((res) => {
    let raf = 0, padCool = 0, settled = false;
    const blinkT = setInterval(() => {
      if (!S.root) return;
      S.blinkI++;
      paintTabs(S.war ? 'resolved' : (S.blinkI % 4 === 0 ? 'bright' : 'overconfident'), S.blinkI % 5 === 2 ? 1.6 : 0.4);
    }, 1400);
    const done = (outcome = /** @type {'go'|'abort'|undefined} */ (undefined)) => {
      if (settled) return;
      settled = true;
      clearInterval(blinkT);
      window.removeEventListener('keydown', key, true);
      if (goBtn) goBtn.removeEventListener('click', onGo);
      if (backBtn) backBtn.removeEventListener('click', onBack);
      cancelAnimationFrame(raf);
      r.classList.remove('waiting');
      if (goBtn) goBtn.disabled = true;
      if (backBtn) backBtn.disabled = true;
      if (pr) pr.setAttribute('aria-hidden', 'true');
      S.gate = null;
      if (outcome === 'go') {
        try { if (app.audio) app.audio.play('podReady', { vol: 0.45 }); } catch (e) { /* silent */ }
      } else if (outcome === 'abort') {
        try { if (app.audio) app.audio.play('click', { vol: 0.45 }); } catch (e) { /* silent */ }
      }
      res(outcome);
    };
    const onGo = (e) => { e.preventDefault(); e.stopPropagation(); done('go'); };
    const onBack = (e) => { e.preventDefault(); e.stopPropagation(); done('abort'); };
    if (goBtn) goBtn.addEventListener('click', onGo);
    if (backBtn) backBtn.addEventListener('click', onBack);
    const cycle = (dir) => {
      if (S.deck.length <= 1) return;
      S.tipT = (performance.now() - S.t0) / 1000;
      renderCard(S.cardI + dir, true);
      try { if (app.audio) app.audio.play('click', { vol: 0.35 }); } catch (e) { /* silent */ }
    };
    const key = (e) => {
      if (e.repeat || /^(Shift|Control|Alt|Meta)/.test(e.key)) return;
      if (e.code === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        done('abort');
        return;
      }
      if (S.deck.length > 1 && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD')) {
        e.preventDefault(); e.stopPropagation();
        cycle(e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 1);
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault(); e.stopPropagation();
        done('go');
      }
    };
    const pad = (now) => {
      try {
        for (const g of navigator.getGamepads ? navigator.getGamepads() : []) {
          if (!g) continue;
          const left = !!(g.buttons[14] && g.buttons[14].pressed) || (g.axes[0] || 0) < -0.6;
          const right = !!(g.buttons[15] && g.buttons[15].pressed) || (g.axes[0] || 0) > 0.6;
          if ((left || right) && S.deck.length > 1) {
            if (now > padCool) { padCool = now + 260; cycle(left ? -1 : 1); }
            raf = requestAnimationFrame(pad);
            return;
          }
          if (g.buttons[1] && g.buttons[1].pressed) { done('abort'); return; }
          if ((g.buttons[0] && g.buttons[0].pressed) || (g.buttons[9] && g.buttons[9].pressed)) { done('go'); return; }
        }
      } catch (e) { /* no pads */ }
      raf = requestAnimationFrame(pad);
    };
    setTimeout(() => {
      if (!S.gate) return;
      window.addEventListener('keydown', key, true);
      raf = requestAnimationFrame(pad);
    }, 140);
    S.gate = () => done();
  });
}

// Smooth hand-off into the opening fly-over (or instant snap when cine is skipped).
/** @param {any} app @returns {Promise<void>} */
export function closeLoading(app) {
  document.body.classList.remove('hpl-up');
  const r = S.root; if (!r) return Promise.resolve();
  if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
  if (S.gate) S.gate();
  const host = app.ui && app.ui.fadeEl;
  S.root = null;
  if (app.skipCine || app.hold) {
    r.remove();
    if (host) { host.classList.remove('hpl-out'); host.classList.add('hpl-snap'); setTimeout(() => host.classList.remove('hpl-snap'), 250); }
    if (S.bed) { S.bed.stop(0.4); S.bed = null; }
    return Promise.resolve();
  }
  r.classList.add('out');
  if (host) host.classList.add('hpl-out');
  if (S.bed) { S.bed.stop(1.5); S.bed = null; }
  return new Promise((res) => {
    let done = false;
    const clear = () => { if (done) return; done = true; if (host) host.removeEventListener('transitionend', onEnd); if (r.isConnected) r.remove(); if (host && !host.classList.contains('on')) host.classList.remove('hpl-out'); res(); };
    const onEnd = (e) => { if (e.target === host && e.propertyName === 'opacity') clear(); };
    if (host) host.addEventListener('transitionend', onEnd);
    setTimeout(clear, LOADING.outMs + 50);
  });
}

function closeNow() {
  document.body.classList.remove('hpl-up');
  if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
  if (S.root) { S.root.remove(); S.root = null; }
  if (S.bed) { S.bed.stop(0.3); S.bed = null; }
  if (S.gate) S.gate();
}
export function dropLoading() { closeNow(); }
