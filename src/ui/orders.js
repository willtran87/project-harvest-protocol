// @ts-check
// The mission list ("Catering Orders" / "War Manifest"): the rows you have opened (the locked ones fold into one line), a charted
// level map with its legend, the newcomer you will meet, who else is there, what is still left to do, difficulty, and the build
// card beside the launch button. Also the menu navigation (keyboard and gamepad) for the hub's top bar, this screen, the title
// menu and its settings.
import { Theme, tx, w } from '../core/theme.js';
import { report } from '../core/report.js';
import { MISSIONS, THREAT_NAMES } from '../data/missions.js';
import { ARENAS } from '../game/arenas.js';
import { ENEMY_DEFS, enemyPal, MINIBOSSES, VEHM } from '../data/enemy-defs.js';
import { makeShape, SHAPE_OF, DISTRICT_NAMES } from '../game/world-shapes.js';
import { borderFor } from '../data/borders.js';
import { PARTS, computeStats } from '../mech/parts.js';
import { PILOTS, applyMods } from '../mech/mods.js';
import { fmtTime } from '../core/util.js';
import { ECON, DIFFICULTY } from '../core/save.js';
import { ECONOMY, SLOT_NAME, diffFor, rewardsFor, cardsFor, goalsOf, secondOpen, secondOn, setSecond } from '../data/economy.js';
import { MODS } from '../mech/mods.js';
import { TOPPINGS, TOP_BY, TOP_KIND, TOP_MAX, cleanPick } from '../data/toppings.js';
import { thumb, madeThumb, frameThumb, objThumb, objThumbSteps, shootSpinStrip, shootSpinStripSteps } from './thumbs.js';
import { Mech } from '../mech/mech.js';
import { buildDrone, buildRoller, buildTurret } from '../mech/builders.js';
import { toonMat, BASE_PAL } from '../gfx/build.js';
import { foodPal } from '../mech/animal.js';
import { planTexture, planGlyphs } from './orders-map.js';
import { ensureCardMods, madeCard, hasCard, showCard, cardSteps } from './orders-postcard.js';

/** @type {{ buildHostile: typeof import('../game/hvehicles.js').buildHostile, swarmModels: typeof import('../game/swarm.js').models } | null} */
let _hostileBuilders = null;
/** @type {Promise<any> | null} */
let _hostileBuildersP = null;
function ensureHostileBuilders() {
  if (_hostileBuilders) return null;
  if (!_hostileBuildersP) {
    _hostileBuildersP = Promise.all([import('../game/hvehicles.js'), import('../game/swarm.js')]).then(([hv, sw]) => {
      _hostileBuilders = { buildHostile: hv.buildHostile, swarmModels: sw.models };
      return _hostileBuilders;
    });
  }
  return _hostileBuildersP;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svg = (d, vb = 16) => `<svg viewBox="0 0 ${vb} ${vb}" width="16" height="16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="${d}"/></svg>`;

// ---- small pictures: one per objective family, plus the row markers (never colour alone) ----
export const IC = {
  sweep: svg('M7 1h2v3h3v3h3v2h-3v3H9v3H7v-3H4V9H1V7h3V4h3z M7 7h2v2H7z'),         // cross-hair: clear the place out
  guard: svg('M3 2h10v6c0 3-2 5-5 6-3-1-5-3-5-6z M5 4v4c0 2 1 3 3 4 2-1 3-2 3-4V4z'), // shield: hold or defend
  clock: svg('M5 1h6v2h2v2h2v6h-2v2h-2v2H5v-2H3v-2H1V5h2V3h2z M7 4v5h4V7H9V4z'),      // clock: last it out
  box: svg('M2 4l6-3 6 3v8l-6 3-6-3z M4 6v5l3 1.5V7.5z M9 7.5v5l3-1.5V6z'),          // parcel: fetch and carry
  wheel: svg('M1 5h9v6H1z M10 7h3l2 2v2h-5z M3 11h3v3H3z M10 11h3v3h-3z'),           // wagon: escort
  flag: svg('M3 1h2v14H3z M5 2h8l-2 3 2 3H5z'),                                      // flag: run it down
  crown: svg('M1 5l3 3 4-6 4 6 3-3v8H1z'),                                           // crown: a special order
  lock: svg('M5 7V4h1V2h4v2h1v3h2v7H3V7z M7 4v3h2V4z'),
  tick: svg('M2 8l2-2 3 3 6-6 2 2-8 8z'),
  star: svg('M8 1l2 5h5l-4 3 2 6-5-4-5 4 2-6-4-3h5z'),
  starO: svg('M8 1l2 5h5l-4 3 2 6-5-4-5 4 2-6-4-3h5z M8 5l-1 3H5l2 1.5-1 3 2-2 2 2-1-3L11 8H9z'),
  coin: svg('M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z M7 5v6h2V5z'),
  timer: svg('M6 1h4v2H9v1h2v1h2v2h1v4h-1v2h-2v1H5v-1H3v-2H2V7h1V5h2V4h2V3H6z M7 6v4h4V8H9V6z'),
  cog: svg('M6 1h4v2l2 1 2-1 1 3-2 1v2l2 1-1 3-2-1-2 1v2H6v-2l-2-1-2 1-1-3 2-1V7L1 6l1-3 2 1 2-1z M6 6v4h4V6z'),
  dots: svg('M2 3h3v3H2z M7 2h3v3H7z M12 4h2v3h-2z M3 9h3v3H3z M8 8h3v3H8z M12 11h2v2h-2z'),
  van: svg('M1 4h9v7H1z M10 6h3l2 2v3h-5z M3 11h3v3H3z M10 11h3v3h-3z'),
  wing: svg('M1 7l6-4 2 3 6-2-3 5H9l-2 3-2-3H1z'),
  ask: svg('M5 2h6v1h2v4h-1v1h-2v2H7V7h2V6h1V4H6v2H3V3h2z M7 12h3v3H7z'),             // question mark: something not met yet
  rail: svg('M2 2h2v12H2z M12 2h2v12h-2z M4 3h8v2H4z M4 7h8v2H4z M4 11h8v2H4z'),     // the tram line
  gate: svg('M2 14V6l6-4 6 4v8h-3V8H5v6z'),                                          // a way in
  up: svg('M8 2l6 7h-4v5H6V9H2z'),                                                   // a harder setting to try
  pen: svg('M11 1l4 4-9 9-5 1 1-5z M10 4l2 2'),                                      // change the build
};
const KIND = { // objective type -> [picture, market name, war name]
  exterminate: ['sweep', 'Clear-out', 'Search and destroy'], demolish: ['sweep', 'Clean-up', 'Demolition'], survive: ['clock', 'Rush hour', 'Hold out'],
  defend: ['guard', 'Table service', 'Escort defence'], hunt: ['sweep', 'Inspection', 'Assassination'], giraffe: ['crown', 'Special order', 'Boss'],
  overmind: ['crown', 'Special order', 'Final boss'], deliver: ['box', 'Delivery round', 'Supply run'], hold: ['guard', 'Stall cover', 'Point capture'],
  chase: ['flag', 'Runaway order', 'Pursuit'], escort: ['wheel', 'Parade duty', 'Convoy escort'], rush: ['clock', 'Dinner rush', 'Assault waves'],
};
export const kindOf = (m) => KIND[m.obj && m.obj.type] || ['sweep', 'Order', 'Operation'];
// how busy a mission is, 1 to 5: a rising scale with the two boss missions as peaks (the same shape as the balance curve)
const HEAT = [1, 1, 2, 3, 4, 3, 4, 4, 5, 5];
const heatOf = (i) => HEAT[Math.min(i, HEAT.length - 1)];
const DIFFS = [[['Gentle', 'Recruit'], ['Fewer guests, softer bumps.', 'Fewer contacts, lighter fire.']], [['Standard', 'Standard'], ['As written on the order.', 'As briefed.']], [['Spicy', 'Veteran'], ['A fuller room, firmer bumps.', 'More contacts, heavier fire.']]];
const payFirst = (m) => Math.round(m.reward * ECON.payout), payAgain = (m) => Math.round(m.reward * ECON.payout * ECONOMY.repeat);
const payOf = (m, rec) => (rec && rec.cleared ? payAgain(m) : payFirst(m));

// ---- the chart of a level: what a visit found, kept in the save so the map fills in after you have walked it ----
// { t: [ax, az, bx, bz] tram line, g: [[x, z, kind]] ways in, o: [[x, z]] where the order is, s: [x, z] the extra, sn: its name pair,
//   mb: [x, z, met] whoever guards it, sp: set-pieces met }
const GATE = ['dock', 'gate', 'bay', 'tunnel', 'rail'];
const GATE_NAME = { dock: [['dock', 'docks'], ['dock', 'docks']], gate: [['town gate', 'town gates'], ['gate', 'gates']], bay: [['loading bay', 'loading bays'], ['loading bay', 'loading bays']], tunnel: [['tunnel mouth', 'tunnel mouths'], ['tunnel', 'tunnels']] };
const SETPIECE = { crawler: () => VEHM.crawler.name, ambush: () => ['A catering convoy passing through', 'CHORUS CONVOY // IN TRANSIT'], chase: () => ['The express run', 'EXPRESS RUN // TRAM ROOF'] };
const SP_FOR = (m) => Object.keys(SETPIECE).filter((k) => VEHM[k] && (VEHM[k].mission === m.id || (VEHM[k].missions || []).includes(m.id)));
function chart(app, b) {
  const m = b && b.mission, W = b && b.world, s = app.save;
  if (!m || !W || !MISSIONS.includes(m) || !s) return;
  const r = Math.round, P = s.survey[m.id] || {}, sv = { t: P.t || null, g: P.g || [], o: P.o || [], s: P.s || null, sn: P.sn || null, mb: P.mb || null, sp: (P.sp || []).slice() };
  const T = W.tramLine; if (T && Number.isFinite(T.ax)) sv.t = [r(T.ax), r(T.az), r(T.bx), r(T.bz)];
  if (Array.isArray(W.gateways) && W.gateways.length) sv.g = W.gateways.filter((g) => g.kind !== 'rail' && Number.isFinite(g.x)).slice(0, 24).map((g) => [r(g.x), r(g.z), Math.max(0, GATE.indexOf(g.kind))]);
  { // where the order is: anything on the objective that has a place
    const pts = [], add = (q) => { if (q && Number.isFinite(q.x) && Number.isFinite(q.z) && pts.length < 10 && !pts.some((p) => Math.hypot(p[0] - q.x, p[1] - q.z) < 6)) pts.push([r(q.x), r(q.z)]); };
    const O = b.obj || {};
    for (const k of Object.keys(O)) { const v = O[k]; if (Array.isArray(v)) for (const q of v) add(q && q.position && !Number.isFinite(q.x) ? q.position : q); else if (v && typeof v === 'object' && k !== 'director') add(v.grp ? v.grp.position : v.position || v); }
    if (b.boss && b.boss.isBoss !== false) add(b.boss); if (b.convoy) add(b.convoy);
    if (pts.length) sv.o = pts;
  }
  const S = b.content && b.content.side; if (S) { const p = S.pos; const x = p && (p.x ?? p[0]), z = p && (p.z ?? p[1]); if (Number.isFinite(x) && Number.isFinite(z)) sv.s = [r(x), r(z)]; if (Array.isArray(S.name)) sv.sn = [String(S.name[0]), String(S.name[1])]; }
  const mini = b.tactics && b.tactics.minis && b.tactics.minis[0]; if (mini && Number.isFinite(mini.x)) sv.mb = [r(mini.x), r(mini.z), (P.mb && P.mb[2]) || !mini.alive || (mini.mini && mini.mini.state === 'fight') ? 1 : 0];
  const V = b.vehMissions; if (V) for (const [k, on] of [['crawler', V.centre], ['ambush', V.amb], ['chase', V.run]]) if (on && !sv.sp.includes(k)) sv.sp.push(k);
  s.survey[m.id] = sv;
}

// ---- level preview: the footprint, its quarters, water, spans, what stands beyond the edge, and whatever has been charted ----
const mapCache = new Map();
const PAL = [
  { land: [243, 222, 188], tint: [[255, 214, 190], [214, 236, 208], [250, 232, 170], [222, 214, 240], [200, 230, 236]], span: [176, 124, 84], water: [143, 208, 224], shallow: [190, 232, 238], town: [226, 196, 164], roof: [214, 184, 154], cliff: [150, 132, 116], line: [112, 70, 56], you: [216, 85, 58], goal: [226, 150, 30], rail: [90, 78, 96], gate: [60, 130, 110], ink: [70, 44, 36], paper: [255, 250, 240] },
  { land: [36, 46, 54], tint: [[52, 44, 52], [34, 56, 52], [56, 52, 36], [44, 44, 66], [30, 54, 62]], span: [120, 110, 70], water: [10, 34, 34], shallow: [24, 78, 62], town: [18, 24, 26], roof: [24, 34, 34], cliff: [14, 16, 20], line: [61, 220, 132], you: [255, 90, 60], goal: [255, 196, 60], rail: [150, 160, 176], gate: [255, 120, 220], ink: [6, 16, 11], paper: [210, 255, 230] },
];
const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
function optsOf(m) { // the same options a battle builds its level with (src/game/battle.js)
  const type = m.obj && m.obj.type, escort = type === 'escort', om = type === 'overmind';
  const spawn = escort ? [0, 99] : type === 'giraffe' ? [0, 14] : om ? [0, 22] : [0, 12.5];
  const keep = om ? [{ x: 0, z: 0, r: 17 }] : type === 'giraffe' ? [{ x: 0, z: 0, r: 13 }] : escort ? [{ x: 0, z: 106, r: 6 }] : [];
  const off = type === 'defend' || type === 'giraffe' || om || escort;
  return { noTram: escort, keep, center: off ? [-27, -27] : [0, 0], spawn, layout: m.layout, shape: m.shape, sets: m.sets };
}
// the quarter names a level build would give (src/game/world.js): [market name, war name] per district of the footprint
function quarterNames(m, n) { const names = DISTRICT_NAMES[m.place] || DISTRICT_NAMES[m.arena] || DISTRICT_NAMES.patio, out = []; for (let i = 0; i < n; i++) { const nm = names[i === 0 ? 0 : 1 + ((i - 1 + m.seed) % (names.length - 1))] || names[i % names.length]; out.push([nm[0], nm[1]]); } return out; }
const previewN = 168;
/** @type {HTMLCanvasElement | null} */
let previewCv = null;
/** @type {CanvasRenderingContext2D | null} */
let previewCx = null;
/** @type {ImageData | null} */
let previewImg = null;
/** @type {Uint8Array | null} */
let previewLand = null;
const previewSd = new Float32Array(previewN * previewN); // the land distance per pixel, for the drawn plan (orders-map.js)

const mapKeyOf = (m, sv, rec) => {
  const ti = Theme.idx ? 1 : 0;
  return m.id + '|' + ti + '|' + JSON.stringify(sv || 0) + '|' + (rec && rec.side ? 1 : 0);
};

function buildMapMeta(m, sv, rec) {
  const A = ARENAS[m.arena], half = A.half, opts = optsOf(m), kind = opts.shape || SHAPE_OF[opts.layout] || 'trail';
  const S = makeShape(kind, half, m.seed, opts), N = previewN, R = half + 16;
  const D = S.districts || [];
  const at = (x, z) => [Math.round((x / R + 1) / 2 * N), Math.round((z / R + 1) / 2 * N)];
  const gates = {};
  for (const g of (sv && sv.g) || []) {
    const kd = GATE[g[2]] || 'gate';
    gates[kd] = (gates[kd] || 0) + 1;
  }
  const goals = (sv && sv.o && sv.o.length ? sv.o : opts.keep.filter((k) => m.obj.type !== 'escort').map((k) => [k.x, k.z]));
  const bar = half > 90 ? 40 : 20;
  const qNames = quarterNames(m, D.length), pins = [];
  const pinAt = (px, py, pk, tip) => pins.push({ x: +((px / N) * 100).toFixed(1), y: +((py / N) * 100).toFixed(1), k: pk, tip });
  D.forEach((q, n) => { const [px, py] = at(q.x, q.z); if (qNames[n]) pinAt(px, Math.max(8, py - 8), 'dist', `${n + 1} · ${tx(qNames[n])}`); });
  for (const g of goals.slice(0, 3)) { const [px, py] = at(g[0], g[1]); pinAt(px + 2, py - 3, 'goal', `${tx(['The order', 'OBJECTIVE'])}${m.goal ? ' · ' + tx(m.goal) : ''}`); }
  if (sv && sv.s) {
    const [px, py] = at(sv.s[0], sv.s[1]);
    const sNm = sv.sn ? tx(sv.sn) : tx(['Extra credit', 'SECONDARY']);
    const sSt = rec && rec.side ? tx(['earned', 'COMPLETED']) : tx(['open', 'CHARTED']);
    pinAt(px, py, 'side', `${sNm} (${sSt})`);
  }
  if (sv && sv.mb && !(sv.s && Math.hypot(sv.mb[0] - sv.s[0], sv.mb[1] - sv.s[1]) < 9)) {
    const [px, py] = at(sv.mb[0], sv.mb[1]);
    const gNm = sv.mb[2] && MINIBOSSES[m.id] ? tx(MINIBOSSES[m.id].name) : tx(['Minding the extra', 'SECONDARY GUARD']);
    pinAt(px, py, 'side', gNm);
  }
  { const [sx, sz] = at(opts.spawn[0], opts.spawn[1]); pinAt(sx, sz, 'you', `${tx(['Starting spot', 'DROP POINT'])}${qNames[0] ? ' · ' + tx(qNames[0]) : ''}`); }
  const out = {
    url: '',
    kind: S.kind || kind,
    edge: S.edge || 'town',
    spans: (S.spans || []).length,
    quarters: qNames,
    pins,
    bar,
    goals: goals.length,
    gates,
    tram: !!(sv && sv.t),
  };
  return { out, S, opts, goals, half, R };
}

function levelPreviewFast(m, sv, rec) {
  const key = mapKeyOf(m, sv, rec);
  const hit = mapCache.get(key);
  if (hit && hit.url) return hit;
  try {
    return buildMapMeta(m, sv, rec).out;
  } catch (e) {
    report('orders:previewMeta', e);
    return { url: '', kind: '', edge: 'town', spans: 0, quarters: [], pins: [], bar: 20, goals: 0, gates: {}, tram: false };
  }
}

/** @returns {Generator<string | undefined, string, any>} */
function* levelPreviewSteps(m, sv, rec, sync = false) {
  const ti = Theme.idx ? 1 : 0, key = mapKeyOf(m, sv, rec);
  const hit = mapCache.get(key);
  if (hit && hit.url) return hit.url;
  let out = { url: '', kind: '', edge: 'town', spans: 0, quarters: /** @type {any[]} */ ([]), pins: /** @type {any[]} */ ([]), bar: 20, goals: 0, gates: {}, tram: false };
  try {
    const meta = buildMapMeta(m, sv, rec);
    out = meta.out;
    const { S, opts, goals, half, R } = meta;
    const P = PAL[ti], N = previewN;
    if (!previewCv) {
      previewCv = document.createElement('canvas');
      previewCv.width = previewCv.height = N;
      previewCx = /** @type {CanvasRenderingContext2D} */ (previewCv.getContext('2d'));
      previewImg = previewCx.createImageData(N, N);
      previewLand = new Uint8Array(N * N);
    }
    const cv = previewCv, cx = /** @type {CanvasRenderingContext2D} */ (previewCx), img = /** @type {ImageData} */ (previewImg), d = img.data, land = /** @type {Uint8Array} */ (previewLand);
    land.fill(0);
    const sdL = S.sdLand || S.sd, sameSd = sdL === S.sd, D = S.districts || [], dLen = D.length;
    const put = (i, c, k = 1) => { const idx = i * 4; d[idx] = c[0] * k; d[idx + 1] = c[1] * k; d[idx + 2] = c[2] * k; d[idx + 3] = 255; };
    const invN = (2 * R) / N;
    for (let j = 0; j < N; j++) {
      if (!sync && j > 0 && j % 42 === 0) yield;
      const z = (j + 0.5) * invN - R, jChk = j >> 1, jTown = j >> 2;
      for (let i = 0; i < N; i++) {
        const x = (i + 0.5) * invN - R, s = S.sd(x, z), l = sameSd ? s : sdL(x, z), q = j * N + i, chk = ((i >> 1) + jChk) & 1;
        previewSd[q] = l;
        if (l > 0.6) {
          let c = P.land;
          for (let n = 0; n < dLen; n++) { const dq = D[n], dx = x - dq.x, dz = z - dq.z; if (dx * dx + dz * dz < dq.r * dq.r) { c = P.tint[n % P.tint.length]; break; } }
          put(q, c, chk ? 1 : 0.965); land[q] = 1;
        } else if (s > 0.6) { put(q, P.span, (i + j) % 3 ? 1 : 0.8); land[q] = 2; }
        else if (S.edge === 'water') put(q, l > -5 ? P.shallow : P.water, ((i * 3 + j * 5) % 11) ? 1 : 1.12);
        else if (S.edge === 'town') put(q, ((i >> 2) + jTown) % 3 === 0 && l < -3 ? P.roof : P.town, chk ? 1 : 0.94);
        else put(q, P.cliff, (i + j) % 4 ? 1 : 0.85);
      }
    }
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const q = j * N + i; if (!land[q] && (land[q - 1] || land[q + 1] || land[q - N] || land[q + N])) put(q, P.line, ti ? 0.6 : 1); }
    if (!sync) yield;
    try { planTexture({ d, land, sdv: previewSd, N, R, S, P, ti, seed: m.seed | 0 }); } catch (e) { report('orders:planTexture', e); }
    cx.putImageData(img, 0, 0);
    if (!sync) yield;
    try { planGlyphs({ cx, land, N, R, S, P, ti, seed: m.seed | 0, centre: opts.center || null, avoid: [opts.spawn, ...opts.keep.map((k) => [k.x, k.z]), ...((sv && sv.o) || []), ...(sv && sv.s ? [sv.s] : []), ...(sv && sv.mb ? [sv.mb] : []), ...((sv && sv.g) || [])] }); } catch (e) { report('orders:planGlyphs', e); }
    const at = (x, z) => [Math.round((x / R + 1) / 2 * N), Math.round((z / R + 1) / 2 * N)];
    const box = (x, y, wd, ht, c) => { cx.fillStyle = css(c); cx.fillRect(x, y, wd, ht); };
    const mark = (x, z, ch, c) => { const [px, py] = at(x, z); box(px - 4, py - 5, 9, 11, P.ink); box(px - 3, py - 4, 7, 9, c); cx.fillStyle = css(P.ink); cx.font = 'bold 9px monospace'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(ch, px + 0.5, py + 1); };
    D.forEach((q, n) => { const [px, py] = at(q.x, q.z); cx.fillStyle = css(P.ink); cx.globalAlpha = ti ? 0.9 : 0.55; cx.font = 'bold 9px monospace'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; if (ti) cx.fillStyle = css(P.paper); cx.fillText(String(n + 1), px, py - 8); cx.globalAlpha = 1; });
    if (sv && sv.t) {
      const [ax, ay] = at(sv.t[0], sv.t[1]), [bx, by] = at(sv.t[2], sv.t[3]), len = Math.max(1, Math.hypot(bx - ax, by - ay));
      for (let k = 0; k <= len; k += 1) { const x = Math.round(ax + (bx - ax) * k / len), y = Math.round(ay + (by - ay) * k / len); box(x - 1, y - 1, 2, 2, (Math.floor(k / 3) % 2) ? P.rail : P.paper); }
    }
    for (const g of (sv && sv.g) || []) { const [px, py] = at(g[0], g[1]); box(px - 3, py - 3, 6, 6, P.ink); box(px - 2, py - 2, 4, 4, P.gate); box(px - 1, py - 1, 2, 2, P.paper); }
    for (const g of goals) { const [px, py] = at(g[0], g[1]); box(px - 1, py - 6, 2, 9, P.ink); box(px + 1, py - 6, 5, 4, P.ink); box(px + 1, py - 5, 4, 2, P.goal); }
    if (sv && sv.s) mark(sv.s[0], sv.s[1], rec && rec.side ? '★' : '?', rec && rec.side ? P.goal : P.paper);
    if (sv && sv.mb && !(sv.s && Math.hypot(sv.mb[0] - sv.s[0], sv.mb[1] - sv.s[1]) < 9)) mark(sv.mb[0], sv.mb[1], sv.mb[2] ? '!' : '?', P.paper);
    { const [sx, sz] = at(opts.spawn[0], opts.spawn[1]); box(sx - 3, sz - 3, 7, 7, P.ink); box(sx - 2, sz - 2, 5, 5, P.you); box(sx - 1, sz - 1, 3, 3, ti ? P.ink : [255, 255, 255]); }
    { const want = half > 90 ? 40 : 20, len = Math.round(want / (2 * R) * N), y = N - 7; box(5, y - 2, len + 2, 6, P.ink); box(6, y - 1, len, 4, P.paper); box(6 + Math.round(len / 2), y - 1, 1, 4, P.ink); }
    if (sync) {
      out = { ...out, url: cv.toDataURL('image/webp', 0.92) };
      mapCache.set(key, out);
      return out.url;
    }
    const copyCv = document.createElement('canvas');
    copyCv.width = copyCv.height = N;
    const copyCx = copyCv.getContext('2d');
    if (copyCx) copyCx.drawImage(cv, 0, 0);
    yield 'gpu';
    let blobDone = false, blobUrl = '';
    try {
      copyCv.toBlob((b) => { blobUrl = b ? URL.createObjectURL(b) : ''; blobDone = true; }, 'image/webp', 0.92);
    } catch {
      blobDone = true;
    }
    while (!blobDone) yield 'wait';
    out = { ...out, url: blobUrl };
    mapCache.set(key, out);
    return blobUrl;
  } catch (e) {
    report('orders:preview', e);
    mapCache.set(key, out);
    return '';
  }
}

export function levelPreview(m, sv, rec) {
  const key = mapKeyOf(m, sv, rec);
  const hit = mapCache.get(key);
  if (hit && hit.url) return hit;
  const it = levelPreviewSteps(m, sv, rec, true);
  while (!it.next().done) { /* sync fallback for openLoading */ }
  return mapCache.get(key) || { url: '', kind: '', edge: 'town', spans: 0, quarters: [], pins: [], bar: 20, goals: 0, gates: {}, tram: false };
}
const SHAPE_NAME = { trail: ['A winding lane', 'Winding trail'], islands: ['Little islands', 'Island chain'], lake: ['Round the pond', 'Lake ring'], ell: ['A corner plot', 'L-shaped block'], cross: ['A crossroads', 'Crossroads'], pier: ['The long pier', 'Pier and fingers'], crescent: ['A crescent bay', 'Crescent bay'], ringroad: ['A ring road', 'Ring road'], arena: ['An open square', 'Open arena'] };
const EDGE_NAME = { water: ['water all round', 'open water'], town: ['town on every side', 'built-up perimeter'], cliff: ['a long drop', 'sheer drop'] };

// ---- who you will meet: regulars, newcomers and the big ones, each with a hint of how many ----
const iconCache = new Map(); let iconQueue = [], iconBusy = false;
function tally(m) { // a rough head-count per type from everything the mission data lists
  const n = {}, add = (id, k) => { if (id) n[id] = (n[id] || 0) + k; }, squads = (a, k = 1) => { for (const sq of a || []) for (const e of (Array.isArray(sq) && Array.isArray(sq[0]) ? sq : [sq])) if (Array.isArray(e)) add(e[0], (e[1] || 1) * k); };
  const O = m.obj || {};
  for (const wv of O.waves || []) squads([wv]); squads(m.garrison); squads(m.patrol); squads([O.escorts || []]); squads([O.calls || []]); squads([O.ambush || []]); squads([O.guards || []]);
  for (const e of (O.director && O.director.pool) || []) add(e[0], (e[1] || 1) * 2);
  for (const e of (m.roster && m.roster.slots) || []) add(Array.isArray(e) ? e[0] : e, (Array.isArray(e) ? e[1] || 1 : 1) * 2);
  return n;
}
const HINT = [[['a few', 'FEW'], 1], [['some', 'SOME'], 2], [['lots', 'MANY'], 3]];
const isBig = (id, m) => { const D = ENEMY_DEFS[id] || {}; return !!(D.boss || D.elite || /^x_|^mb_/.test(id) || id === 'elite' || id === 'warden' || (D.weight || 0) >= 1.5 || (m.obj && m.obj.boss === id) || id === 'giraffe' || id === 'overmind'); };
function meetList(m, sv) {
  const ids = [], add = (id) => { if (id && !ids.includes(id) && (ENEMY_DEFS[id] || THREAT_NAMES[id])) ids.push(id); };
  for (const id of m.threats || []) add(id);
  const R = m.roster || {}; for (const id of R.lean || []) add(id); for (const s of R.slots || []) add(Array.isArray(s) ? s[0] : s);
  if (m.obj && m.obj.boss) add(m.obj.boss);
  const fresh = [m.intro && m.intro.type, ...(m.newcomers || []).map((n) => n.type)].filter(Boolean); for (const id of fresh) add(id);
  const T = tally(m), top = Math.max(1, ...ids.filter((id) => !isBig(id, m)).map((id) => T[id] || 1));
  /** @type {Array<{ id: string, pic: string | null, fresh?: boolean, big: boolean, hint?: any, ask?: boolean, name: string }>} */
  const list = ids.map((id) => { const big = isBig(id, m), share = (T[id] || 1) / top, h = big ? null : HINT[share >= 0.55 ? 2 : share >= 0.22 ? 1 : 0];
    return { id, pic: id, fresh: fresh.includes(id), big, hint: h, name: tx((ENEMY_DEFS[id] && ENEMY_DEFS[id].name) || THREAT_NAMES[id] || [id, id]) }; });
  // whoever guards the extra: a question mark until met
  if (MINIBOSSES[m.id]) { const met = !!(sv && sv.mb && sv.mb[2]); list.push({ id: 'mb_' + m.id, pic: met ? 'mb_' + m.id : null, ask: !met, big: true, name: met ? tx(MINIBOSSES[m.id].name) : tx(['Someone minding the extra', 'UNKNOWN // GUARDING THE SECONDARY']) }); }
  for (const k of SP_FOR(m)) { const met = !!(sv && sv.sp && sv.sp.includes(k)); if (met) list.push({ id: 'sp_' + k, pic: k === 'crawler' ? 'v_crawler' : k === 'chase' ? 'v_bike' : 'v_carrier', big: true, name: tx(SETPIECE[k]()) }); }
  return list;
}
function glyphOf(id) { const D = ENEMY_DEFS[id] || {}; return D.vehicle || /^v_/.test(id) ? (D.fly || /gunship/.test(id) ? IC.wing : IC.van) : D.swarm ? IC.dots : D.fly ? IC.wing : D.boss || /^mb_/.test(id) ? IC.crown : IC.cog; }
// one picture of a hostile at a given turn: a frame, a vehicle, a small machine or one of the swarm
let hostMat = null;
function* shootHostileSteps(id, size, yaw) {
  const D = ENEMY_DEFS[id], war = Theme.idx === 1; if (!D) return '';
  const mat = hostMat || (hostMat = toonMat());
  if (D.swarm && D.kind) {
    if (!_hostileBuilders) return '';
    const g = _hostileBuilders.swarmModels(D.kind, war)[0].build(mat);
    return yield* objThumbSteps(g, { size, yaw, pitch: 0.4, fmt: 'image/webp', q: 0.9 });
  }
  if (D.lo) {
    const m = new Mech(D.lo, {}, { scale: D.scale, sleeper: true, capless: !!(D.boss || D.elite), defer: true, noBake: true, noWear: true, noShadow: true, noWires: true });
    yield* m.buildSteps();
    yield;
    for (let i = 0; i < 3; i++) m.update(1 / 60, { x: 0, y: 0, z: 0, heading: 0, aim: 0, vx: 0, vz: 0 });
    if (m.blob) m.blob.visible = false;
    if (m.mat.userData.rim) m.mat.userData.rim.value = 0.12;
    if (m.mat.userData.char) m.mat.userData.char.value = 1;
    yield;
    const u = yield* objThumbSteps(m.root, { size, yaw, pitch: 0.45, fmt: 'image/webp', q: 0.9 });
    if (m.dispose) m.dispose();
    return u;
  }
  if (D.vehicle) {
    if (!_hostileBuilders) return '';
    const b = _hostileBuilders.buildHostile(D.vehicle, D.pal[war ? 1 : 0], BASE_PAL, war, mat);
    return yield* objThumbSteps(b.group, { size, yaw: yaw + 0.12, pitch: 0.45, fmt: 'image/webp', q: 0.9 });
  }
  if (D.model === 'drone' || D.model === 'roller' || D.model === 'turret') {
    const pal = enemyPal(id, war), fp = { ...foodPal(pal), ...pal };
    const b = D.model === 'drone' ? buildDrone(fp, mat) : D.model === 'roller' ? buildRoller(fp, mat) : buildTurret(fp, mat);
    return yield* objThumbSteps(b.group, { size, yaw, fmt: 'image/webp', q: 0.9 });
  }
  return '';
}
const canShoot = (id) => { const D = ENEMY_DEFS[id]; return !!(D && (D.lo || D.vehicle || (D.swarm && D.kind) || /^(drone|roller|turret)$/.test(D.model || ''))); };
const skin = () => (Theme.idx ? 1 : 0);
const SPIN = 8, SPIN_PX = 104; // the newcomer's turntable: eight turns of the same picture, stepped through by the style sheet
function* shootHostileSpinSteps(id) {
  const D = ENEMY_DEFS[id], war = Theme.idx === 1; if (!D) return '';
  const mat = hostMat || (hostMat = toonMat());
  if (D.swarm && D.kind) {
    if (!_hostileBuilders) return '';
    const g = _hostileBuilders.swarmModels(D.kind, war)[0].build(mat);
    const u = yield* shootSpinStripSteps(g, SPIN, SPIN_PX, 0.78, 0.4, 1, true);
    g.traverse((/** @type {any} */ x) => x.geometry && x.geometry.dispose());
    return u;
  }
  if (D.lo) {
    const m = new Mech(D.lo, {}, { scale: D.scale, sleeper: true, capless: !!(D.boss || D.elite), defer: true, noBake: true, noWear: true, noShadow: true, noWires: true });
    yield* m.buildSteps();
    yield;
    for (let i = 0; i < 3; i++) m.update(1 / 60, { x: 0, y: 0, z: 0, heading: 0, aim: 0, vx: 0, vz: 0 });
    if (m.blob) m.blob.visible = false;
    if (m.mat.userData.rim) m.mat.userData.rim.value = 0.12;
    if (m.mat.userData.char) m.mat.userData.char.value = 1;
    yield;
    const u = yield* shootSpinStripSteps(m.root, SPIN, SPIN_PX, 0.78, 0.45, 1, true);
    if (m.dispose) m.dispose();
    return u;
  }
  if (D.vehicle) {
    if (!_hostileBuilders) return '';
    const b = _hostileBuilders.buildHostile(D.vehicle, D.pal[war ? 1 : 0], BASE_PAL, war, mat);
    const u = yield* shootSpinStripSteps(b.group, SPIN, SPIN_PX, 0.90, 0.45, 1, true);
    b.group.traverse((/** @type {any} */ x) => x.geometry && x.geometry.dispose());
    return u;
  }
  if (D.model === 'drone' || D.model === 'roller' || D.model === 'turret') {
    const pal = enemyPal(id, war), fp = { ...foodPal(pal), ...pal };
    const b = D.model === 'drone' ? buildDrone(fp, mat) : D.model === 'roller' ? buildRoller(fp, mat) : buildTurret(fp, mat);
    const u = yield* shootSpinStripSteps(b.group, SPIN, SPIN_PX, 0.78, 0.5, 1, true);
    b.group.traverse((/** @type {any} */ x) => x.geometry && x.geometry.dispose());
    return u;
  }
  return '';
}
function* meThumbSteps(s) {
  const m = new Mech(s.loadout, s.paint || {}, { defer: true, noBake: true, noWear: true, noShadow: true, noWires: true });
  yield* m.buildSteps();
  yield;
  for (let i = 0; i < 3; i++) m.update(1 / 60, { x: 0, y: 0, z: 0, heading: 0, aim: 0, vx: 0, vz: 0 });
  if (m.blob) m.blob.visible = false;
  if (m.mat.userData.rim) m.mat.userData.rim.value = 0.12;
  if (m.mat.userData.char) m.mat.userData.char.value = 1;
  yield;
  const u = yield* objThumbSteps(m.root, { size: 112, yaw: 0.78, pitch: 0.45, fmt: 'image/webp', q: 0.9 });
  if (m.dispose) m.dispose();
  return u;
}

/** @type {{ job: any, gen: Generator<any, string, any>, skin0: number } | null} */
let activeIconTask = null;

function pumpIcons(ui) {
  if (iconBusy || (!iconQueue.length && !activeIconTask)) return;
  iconBusy = true;
  const run = () => {
    iconBusy = false;
    if (ui.app.state !== 'hub') { iconQueue = []; activeIconTask = null; return; }
    const f = ui.fadeEl;
    const hangarBusy = ui.hubState.tab === 'hangar' && ui.build && (ui.build._thRaf || ui.app.dragging || (ui.build.isBusy && ui.build.isBusy()));
    if ((f && (f.classList.contains('veil-in') || f.classList.contains('veil-out'))) || document.getElementById('layer-wipe') || document.getElementById('door-wipe') || hangarBusy) {
      iconBusy = true;
      setTimeout(run, 260);
      return;
    }
    const t0 = performance.now();
    try {
      while (performance.now() - t0 < 3.4) {
        if (activeIconTask && activeIconTask.skin0 !== skin()) activeIconTask = null;
        if (!activeIconTask) {
          const nextJob = iconQueue[0];
          if (!nextJob) break;
          if ((nextJob.k === 'icon' || nextJob.k === 'spin') && !_hostileBuilders) {
            const d0 = ENEMY_DEFS[nextJob.id];
            if (d0 && (d0.vehicle || (d0.swarm && d0.kind))) {
              const p = ensureHostileBuilders();
              if (p) {
                iconBusy = true;
                p.then(run, () => { iconBusy = false; });
                return;
              }
            }
          }
          if (nextJob.k === 'card') {
            const p = ensureCardMods();
            if (p) {
              iconBusy = true;
              p.then(run, () => { iconBusy = false; });
              return;
            }
          }
          const job = iconQueue.shift();
          if (!job) break;
          if (job.k === 'map') {
            const hit = mapCache.get(mapKeyOf(job.m, job.sv, job.rec));
            if (hit && hit.url) {
              for (const n of document.querySelectorAll(`.oc-map[data-map="${job.m.id}"]`)) {
                n.innerHTML = `<img src="${hit.url}" alt="${esc(n.getAttribute('data-alt') || '')}">`;
              }
              continue;
            }
            activeIconTask = { job, gen: levelPreviewSteps(job.m, job.sv, job.rec, false), skin0: skin() };
          }
          if (job.k === 'card') {
            if (hasCard(job.m)) { showCard(job.m.id, madeCard(job.m)); continue; }
            activeIconTask = { job, gen: cardSteps(job.m), skin0: skin() };
          }
          if (job.k === 'part') {
            if (!madeThumb(job.id, job.paint)) { thumb(job.id, job.paint); break; }
            continue;
          }
          if (job.k === 'icon') {
            const key = job.id + '|' + skin();
            if (iconCache.has(key)) {
              const url = iconCache.get(key);
              if (url) for (const n of document.querySelectorAll(`.meet [data-pic="${job.id}"] .pic`)) n.innerHTML = `<img src="${url}" alt="">`;
              continue;
            }
            activeIconTask = { job, gen: shootHostileSteps(job.id, 72, 0.78), skin0: skin() };
          } else if (job.k === 'spin') {
            const key = 'spin:' + job.id + '|' + skin();
            if (iconCache.has(key)) {
              const url = iconCache.get(key);
              if (url) for (const n of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(`.ospot .spin[data-spin="${job.id}"]`))) { n.style.backgroundImage = `url(${url})`; n.classList.add('on'); }
              continue;
            }
            activeIconTask = { job, gen: shootHostileSpinSteps(job.id), skin0: skin() };
          } else if (job.k === 'me') {
            if (iconCache.has(job.key)) {
              const url = iconCache.get(job.key);
              if (url) for (const n of document.querySelectorAll('.obuild .me')) n.innerHTML = `<img src="${url}" alt="">`;
              continue;
            }
            activeIconTask = { job, gen: meThumbSteps(ui.app.save), skin0: skin() };
          }
        }
        if (!activeIconTask) break;
        const r = activeIconTask.gen.next();
        if (r.done) {
          const { job } = activeIconTask;
          activeIconTask = null;
          const url = r.value || '';
          if (job.k === 'map') {
            if (url) {
              for (const n of document.querySelectorAll(`.oc-map[data-map="${job.m.id}"]`)) {
                n.innerHTML = `<img src="${url}" alt="${esc(n.getAttribute('data-alt') || '')}">`;
              }
            }
          } else if (job.k === 'icon') {
            iconCache.set(job.id + '|' + skin(), url);
            if (url) for (const n of document.querySelectorAll(`.meet [data-pic="${job.id}"] .pic`)) n.innerHTML = `<img src="${url}" alt="">`;
          } else if (job.k === 'spin') {
            iconCache.set('spin:' + job.id + '|' + skin(), url);
            if (url) for (const n of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(`.ospot .spin[data-spin="${job.id}"]`))) { n.style.backgroundImage = `url(${url})`; n.classList.add('on'); }
          } else if (job.k === 'card') {
            showCard(job.m.id, url);
          } else if (job.k === 'me') {
            iconCache.set(job.key, url);
            if (url) for (const n of document.querySelectorAll('.obuild .me')) n.innerHTML = `<img src="${url}" alt="">`;
          }
        } else if (r.value === 'wait' || r.value === 'gpu') {
          break;
        }
      }
    } catch (e) { activeIconTask = null; report('orders:picture', e); }
    if (iconQueue.length || activeIconTask) {
      iconBusy = true;
      if (ui.hubState.tab === 'missions') requestAnimationFrame(run);
      else setTimeout(run, 80);
    }
  };
  if (ui.hubState.tab === 'missions') requestAnimationFrame(run);
  else setTimeout(run, 140);
}

// ---- the build you are taking: a proper card beside the launch button, with the way back to change it ----
const sameBuild = (s, b) => b && JSON.stringify(b.loadout) === JSON.stringify(s.loadout) && b.pilot === s.pilot && JSON.stringify(b.exts || []) === JSON.stringify(s.exts || []);
const meKey = (s) => 'me:' + skin() + JSON.stringify(s.loadout) + JSON.stringify(s.paint || {});
// The loading screen (ui/loading.js) shows who is on the order and your frame with the pictures this card already made: a
// lookup only, never a new render (a picture not made yet comes back '' and the loading screen draws its glyph instead).
export function madePics(m, s) {
  const sv = s.survey && s.survey[m.id];
  return {
    meet: meetList(m, sv).map((q) => ({
      id: q.id, name: q.name, fresh: !!q.fresh, big: q.big, ask: !!q.ask,
      hint: q.hint ? q.hint[1] : 0,
      url: (q.pic && iconCache.get(q.pic + '|' + skin())) || '',
      spin: (q.pic && iconCache.get('spin:' + q.pic + '|' + skin())) || '',
      glyph: glyphOf(q.id)
    })),
    me: iconCache.get(meKey(s)) || ''
  };
}
export function warmOrderPics(ui) {
  if (!ui || !ui.app || ui.app.state !== 'hub') return;
  const s = ui.app.save, mId = ui.hubState.mission || ui.app.nextMissionId(), m = MISSIONS.find((q) => q.id === mId) || MISSIONS[0];
  if (m) {
    const sv0 = (s.survey || {})[m.id] || null, rec0 = s.missions[m.id];
    const hit = mapCache.get(mapKeyOf(m, sv0, rec0));
    if ((!hit || !hit.url) && !iconQueue.some((j) => j.k === 'map' && j.m === m)) iconQueue.push({ k: 'map', m, sv: sv0, rec: rec0 });
  }
  if (!iconCache.has(meKey(s)) && !iconQueue.some((j) => j.k === 'me' && j.key === meKey(s))) iconQueue.push({ k: 'me', key: meKey(s) });
  if (m && !hasCard(m) && !iconQueue.some((j) => j.k === 'card' && j.m === m)) iconQueue.push({ k: 'card', m });
  if (m) {
    const newcomer = [m.intro, ...(m.newcomers || [])].filter((n) => n && n.type && ENEMY_DEFS[n.type])[0] || null;
    const spinIds = [m.obj && m.obj.boss, newcomer && newcomer.type].filter(Boolean);
    for (const sid of spinIds) if (canShoot(sid) && !iconCache.has('spin:' + sid + '|' + skin()) && !iconQueue.some((j) => j.k === 'spin' && j.id === sid)) iconQueue.push({ k: 'spin', id: sid });
    const meet = meetList(m, s.survey && s.survey[m.id]);
    for (const q of meet) if (q.pic && canShoot(q.pic) && !iconCache.get(q.pic + '|' + skin()) && !iconQueue.some((j) => j.k === 'icon' && j.id === q.pic)) iconQueue.push({ k: 'icon', id: q.pic });
  }
  for (let i = 0; i < MISSIONS.length; i++) {
    if (!ui.unlocked(i)) continue;
    const qm = MISSIONS[i], qsv = (s.survey || {})[qm.id] || null, qrec = s.missions[qm.id];
    const hit = mapCache.get(mapKeyOf(qm, qsv, qrec));
    if ((!hit || !hit.url) && !iconQueue.some((j) => j.k === 'map' && j.m === qm)) iconQueue.push({ k: 'map', m: qm, sv: qsv, rec: qrec });
  }
  pumpIcons(ui);
}
function buildSummary(s, st) {
  const ti = Theme.idx, nm =(k) => (PARTS[s.loadout[k]] || { name: ['–', '–'] }).name[ti];
  const builds = (s.builds || []).filter(Boolean), kept = builds.findIndex((b) => sameBuild(s, b));
  const warn = [];
  if (st.overweight) warn.push(ti ? 'OVER LOAD' : 'Over-packed');
  const wword = { light: ti ? 'light' : 'light', balanced: '', heavy: ti ? 'heavy' : 'heavy', overloaded: ti ? 'OVERLOADED' : 'over-full', illegal: '' }[st.wstate] || '';
  if (st.overpower) warn.push(ti ? 'OVER POWER' : 'Too hungry');
  if (!st.valid && !warn.length) warn.push(ti ? 'FRAME INVALID' : 'Not ready');
  const keptName = kept >= 0 ? (builds[kept].name || `${ti ? 'Build' : 'Outfit'} ${(s.builds || []).indexOf(builds[kept]) + 1}`) : '';
  const note = kept >= 0 ? keptName : builds.length ? (ti ? 'Not saved to a build' : 'Not kept as an outfit') : '';
  const bar = (v, max, bad) => `<i class="cap ${bad ? 'bad' : ''}"><b style="width:${Math.min(100, Math.round((v / Math.max(1, max)) * 100))}%"></b></i>`;
  const me = iconCache.get(meKey(s));
  return `<div class="panel obuild ${warn.length ? 'bad' : ''}" role="group" aria-label="${ti ? 'Your frame' : 'Your frame for this order'}">
    <span class="me" aria-hidden="true">${me ? `<img src="${me}" alt="">` : ''}</span>
    <div class="obody">
      <div class="ob0">${ti ? 'YOUR FRAME' : 'Your frame'}${warn.length ? '' : note ? `<span class="${kept >= 0 ? 'kept' : 'soft'}">${kept >= 0 ? IC.tick : IC.starO}${esc(note)}</span>` : ''}</div>
      <div class="ob1"><b>${esc((PILOTS[s.pilot] || { name: ['', ''] }).name[ti])}</b><span>${esc(nm('wl'))} · ${esc(nm('wr'))}</span></div>
      <div class="ob2"><span>${ti ? 'Hull' : 'Health'} <b>${Math.round(st.armor)}</b></span>
        <span>${ti ? 'Load' : 'Portion'} <b>${Math.round(st.weight)}/${Math.round(st.load)}</b>${bar(st.weight, st.loadMax || st.load, st.overweight)}${wword ? ` <em class="wst${st.overloaded ? ' over' : ''}">${wword}</em>` : ''}</span>
        <span>${ti ? 'Power' : 'Appetite'} <b>${Math.round(st.power)}/${Math.round(st.powerOut)}</b>${bar(st.power, st.powerOut, st.overpower)}</span></div>
      ${warn.length ? `<div class="ob3 bad">${IC.lock}${esc(warn.join(' · '))} — ${ti ? 'fix it in the Frame Bay' : 'tidy it in the Kitchen'}</div>` : ''}
      ${topsRow(s, ti)}
    </div>
    ${topsOpen ? topsPicker(s, ti) : ''}
    <button class="btn alt small ochange" data-a="tab" data-v="hangar" title="${ti ? 'Back to the Frame Bay to change this frame' : 'Back to the Kitchen to change this frame'}">${IC.pen}<span>${ti ? 'Change' : 'Change'}</span></button>
  </div>`;
}

// a row's name without its "Course 4 // " lead-in: the number, then the title, so the long ones fit a narrow list whole
// a row's level colours (its arena's ground, roofs or glow, and sky), so ten rows are not ten identical bars
const hex6 = (n) => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
const swatchOf = (m) => { const T = ((ARENAS[m.arena] || {}).themes || [])[Theme.idx ? 1 : 0] || {}, p = T.pal || {}; return `--lv-g:${hex6(T.g ? T.g[0] : 0x888888)};--lv-a:${hex6(Theme.idx ? (p.glow ?? 0x3ddc84) : (p.roof ?? 0xd8553a))};--lv-b:${hex6(Theme.idx ? (p.glow2 ?? 0x1c1d20) : (T.bg ?? 0x9fd08a))}`; };
let todoOpen = false; // the "still to do here" list on the detail card: folded until asked for
let goalsOpen = false; // the long-term goals under the list: one line of counts until asked for
const shortName = (m, i) => { const full = tx(m.name), cut = full.indexOf(' // '); return cut > 0 ? `${i + 1}. ${full.slice(cut + 4)}` : full; };
// what a cleared mission still has to offer: the reasons to come back
function leftToDo(m, rec, sv) {
  const ti = Theme.idx, out = [];
  if (!rec || !rec.cleared) return out;
  if (!rec.side) out.push({ ic: IC.starO, t: sv && sv.sn ? `${ti ? 'Secondary' : 'Extra credit'}: ${tx(sv.sn)}` : (ti ? 'A secondary objective is still open' : 'There is extra credit still to earn') });
  if (m.par && !(rec.best && rec.best <= m.par)) out.push({ ic: IC.timer, t: `${ti ? 'Beat par' : 'Beat the par time'} ${fmtTime(m.par)}${rec.best ? ` (${ti ? 'best' : 'your best'} ${fmtTime(rec.best)})` : ''}` });
  const dv = rec.diff ?? -1; if (dv < 2) out.push({ ic: IC.up, t: dv < 1 && dv >= 0 ? `${ti ? 'Clear it on' : 'Try it on'} ${tx(DIFFS[1][0])}` : `${ti ? 'Clear it on' : 'Try it on'} ${tx(DIFFS[2][0])}` });
  if (MINIBOSSES[m.id] && !(sv && sv.mb && sv.mb[2])) out.push({ ic: IC.ask, t: ti ? 'Something guards the secondary: not yet engaged' : 'Someone is minding the extra: not met yet' });
  return out;
}

// ---- the screen ----
export function ordersScreen(ui) {
  const app = ui.app, s = app.save, hs = ui.hubState, ti = Theme.idx, SV = s.survey || {};
  const open = MISSIONS.filter((m, i) => ui.unlocked(i)), lockedN = MISSIONS.length - open.length;
  const rows = MISSIONS.map((m, i) => {
    if (!ui.unlocked(i)) return '';
    const rec = s.missions[m.id], K = kindOf(m), heat = heatOf(i), done = !!(rec && rec.cleared), todo = leftToDo(m, rec, SV[m.id]);
    const state = done ? (todo.length ? `<span class="tag ok ico" title="${ti ? 'Cleared' : 'Served'}" aria-label="${ti ? 'Cleared' : 'Served'}">${IC.tick}</span>` : `<span class="tag ok all ico" title="${ti ? 'Complete: nothing left to do here' : 'All done: nothing left to do here'}" aria-label="${ti ? 'Complete' : 'All done'}">${IC.tick}${IC.star}</span>`) : `<span class="tag new">${IC.star}New</span>`;
    const under = done && rec.best && m.par && rec.best <= m.par;
    const meta = `
      <span class="mi heat" title="${ti ? 'Threat' : 'Bustle'} ${heat} of 5" aria-label="${ti ? 'Threat' : 'Bustle'} ${heat} of 5">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= heat ? 'on' : ''}"></i>`).join('')}</span>
      <span class="mi" title="${done && rec.best ? 'Best time' : 'Par time'}${m.par ? ' / par' : ''}">${IC.timer}${done && rec.best ? fmtTime(rec.best) : '–:––'}${m.par ? `<small>/${fmtTime(m.par)}</small>` : ''}${under ? `<em title="Under par">${IC.star}</em>` : ''}</span>
      <span class="mi pay" title="${esc(w('payout'))}">${IC.coin}${payOf(m, rec)}</span>
      ${done && todo.length ? `<span class="mi todo" title="${esc((ti ? 'Still open: ' : 'Still to do: ') + todo.map((q) => q.t).join('; '))}">${todo.map((q) => q.ic).join('')}<b>${todo.length} ${ti ? 'open' : 'to go'}</b></span>` : ''}`;
    return `<button class="mission mrow ${hs.mission === m.id ? 'on' : ''}" data-a="mission" data-v="${m.id}" aria-pressed="${hs.mission === m.id}">
      <span class="ic lv" style="${swatchOf(m)}" title="${esc(K[1 + ti] + ' · ' + tx(ARENAS[m.arena].name))}">${IC[K[0]]}</span>
      <span class="nm" title="${esc(tx(m.name))}">${esc(shortName(m, i))}</span>${state}
      <span class="meta">${meta}</span></button>`;
  }).join('');
  // the ones not opened yet: one line, not nine rows of question marks
  const more = lockedN ? `<div class="mmore" role="note">${IC.lock}<span><b>${lockedN} ${ti ? (lockedN === 1 ? 'more operation' : 'more operations') : (lockedN === 1 ? 'more course' : 'more courses')}</b><small>${ti ? 'Clear the newest one to unlock the next.' : 'Serve the newest one and the next opens up.'}</small></span></div>` : '';
  // a progress page for the whole run
  const cleared = MISSIONS.filter((m) => s.missions[m.id] && s.missions[m.id].cleared), cN = cleared.length, T = MISSIONS.length;
  const meter = (label, v, max, tip) => `<span class="pm" title="${esc(tip)}"><small>${esc(label)}</small><b>${v}<i>/${max}</i></b><i class="cap"><b style="width:${max ? Math.round((v / max) * 100) : 0}%"></b></i></span>`;
  // one line under the list: the four season counts, each with the mark its rows use; the long-term goals open on demand
  const count = (ic, label, v, max, tip) => `<span class="pc" title="${esc(tip)}" aria-label="${esc(`${tip}: ${v} of ${max}`)}">${ic}<small>${esc(label)}</small><b>${v}<i>/${max}</i></b></span>`;
  const prog = `<div class="oprog one" role="group" aria-label="${ti ? 'Campaign progress' : 'How the season is going'}">
      ${count(IC.tick, ti ? 'Cleared' : 'Served', cN, T, ti ? 'Operations cleared' : 'Courses served')}
      ${count(IC.starO, ti ? '2nd' : 'Extra', cleared.filter((m) => s.missions[m.id].side).length, T, ti ? 'Secondary objectives done' : 'Extra credit earned')}
      ${count(IC.timer, 'Par', cleared.filter((m) => m.par && s.missions[m.id].best && s.missions[m.id].best <= m.par).length, MISSIONS.filter((m) => m.par).length, 'Cleared inside the par time')}
      ${count(IC.up, tx(DIFFS[2][0]), cleared.filter((m) => s.missions[m.id].diff === 2).length, T, `${ti ? 'Cleared on' : 'Served on'} ${tx(DIFFS[2][0])}`)}
      <button class="opmore ${goalsOpen ? 'on' : ''}" data-a="ogoals" aria-expanded="${goalsOpen}" title="${ti ? 'Long-term goals' : 'Things to work towards'}"><i aria-hidden="true">${goalsOpen ? '▾' : '▸'}</i>${secondOn(s) ? IC.tick : ''}${ti ? 'Goals' : 'Goals'}</button>
    </div>${goalsOpen ? `
    <div class="oprog ogoals" role="group" aria-label="${ti ? 'Long-term goals' : 'Things to work towards'}">
      ${goalsOf(s, T).filter((q) => !q.locked).map((q) => meter(tx(q.name), q.have, q.of, tx(q.tip || q.name))).join('')}
      ${secondOpen(s) ? `<button class="sg ${secondOn(s) ? 'on' : ''}" data-a="osecond" data-v="${secondOn(s) ? 0 : 1}" title="${esc(ti ? `Every operation again: hostiles hit harder and last longer, pay is x${ECONOMY.second.pay}.` : `Every course again: busier and tougher, and it tips x${ECONOMY.second.pay}.`)}">${secondOn(s) ? IC.tick : ''}${esc(tx(ECONOMY.second.name))}</button>` : ''}
    </div>` : ''}`;
  const m = (MISSIONS.find((q) => q.id === hs.mission) || MISSIONS[0]), mi0 = MISSIONS.indexOf(m), sel = ui.unlocked(mi0) ? m : (open[open.length - 1] || MISSIONS[0]), mi = MISSIONS.indexOf(sel);
  { const M = sel; if (hs.mission !== M.id) hs.mission = M.id; }
  const M = sel, A = ARENAS[M.arena], rec = s.missions[M.id], K = kindOf(M), st = applyMods(computeStats(s.loadout), s.pilot, s.exts), diff = s.settings.diff ?? 1, sv = SV[M.id] || null;
  const pv = levelPreviewFast(M, sv, rec), B = borderFor(M.seed) || {}, meet = meetList(M, sv), todo = leftToDo(M, rec, sv);
  if (rec && rec.cleared) { // presents not yet earned and challenge cards not yet done (data/economy.js) join the "still to do" list
    const nm = (id) => { const it = PARTS[id] || MODS[id]; return it ? tx(it.name) : id; };
    const gifts = rewardsFor(M.id, null, s).filter((it) => !it.claimed), open2 = cardsFor(M.id, s).filter((c) => !c.done); // one line each, so the list stays inside its panel
    if (gifts.length) todo.push({ ic: IC.starO, t: `${gifts.length} ${ti ? (gifts.length === 1 ? 'award' : 'awards') : (gifts.length === 1 ? 'present' : 'presents')} ${ti ? 'open' : 'to earn'}: ${gifts.slice(0, 2).map((it) => nm(it.id)).join(', ')}${gifts.length > 2 ? (ti ? ` +${gifts.length - 2}` : ` and ${gifts.length - 2} more`) : ''}` });
    if (open2.length) todo.push({ ic: IC.up, t: `${ti ? 'Challenges' : 'Cards'}: ${open2.map((c) => tx(c.name)).join('; ')}` });
  }
  const cached = (id) => iconCache.get(id + '|' + skin());
  const newcomer = [M.intro, ...(M.newcomers || [])].filter((n) => n && n.type && ENEMY_DEFS[n.type])[0] || null;
  const spotId = newcomer ? newcomer.type : (M.obj && M.obj.boss && ENEMY_DEFS[M.obj.boss] ? M.obj.boss : null);
  iconQueue = [];
  if (!pv.url) iconQueue.push({ k: 'map', m: M, sv, rec });
  if (!hasCard(M)) iconQueue.push({ k: 'card', m: M });
  if (!iconCache.has(meKey(s))) iconQueue.push({ k: 'me', key: meKey(s) });
  if (spotId && canShoot(spotId) && !iconCache.has('spin:' + spotId + '|' + skin())) iconQueue.push({ k: 'spin', id: spotId });
  if (M.obj && M.obj.boss && M.obj.boss !== spotId && canShoot(M.obj.boss) && !iconCache.has('spin:' + M.obj.boss + '|' + skin())) iconQueue.push({ k: 'spin', id: M.obj.boss });
  for (const q of meet) if (q.pic && canShoot(q.pic) && !cached(q.pic)) iconQueue.push({ k: 'icon', id: q.pic });
  const pic = (q) => { if (q.ask || !q.pic) return IC.ask; const u = cached(q.pic); return u ? `<img src="${u}" alt="">` : glyphOf(q.pic); };
  const tile = (q) => { const hint = q.hint ? tx(q.hint[0]) : '', title = q.name + (q.fresh ? (ti ? ' — NEW CONTACT' : ' — new here') : '') + (hint ? ` — ${hint}` : '');
    return `<span class="mt ${q.fresh ? 'fresh' : ''} ${q.ask ? 'ask' : ''}" tabindex="0" role="img" aria-label="${esc(title)}" data-pic="${q.pic || ''}" data-title="${esc(title)}"><span class="pic">${pic(q)}</span>${q.fresh ? '<em>NEW</em>' : ''}${q.hint ? `<i class="hn" aria-hidden="true">${'<b></b>'.repeat(q.hint[1])}</i>` : ''}<small>${esc(title)}</small></span>`; };
  // a long guest list keeps to one line: the busiest first, the rest behind a "+N" that names them
  const group = (label, list, cap = 99, cls = '') => { if (!list.length) return ''; const by = list.slice().sort((a, b) => (b.hint ? b.hint[1] : 0) - (a.hint ? a.hint[1] : 0)), shown = by.length > cap ? by.slice(0, cap - 1) : by, rest = by.slice(shown.length);
    const more = rest.length ? `<span class="mt more" tabindex="0" role="img" aria-label="${esc(`and ${rest.length} more: ${rest.map((q) => q.name).join(', ')}`)}"><span class="pic"><b>+${rest.length}</b></span><small>${esc(rest.map((q) => q.name).join(', '))}</small></span>` : '';
    return `<div class="mg ${cls}"><span class="mgl">${esc(label)}</span><span class="meet">${shown.map(tile).join('')}${more}</span></div>`; };
  const left = `<div class="panel left orders ${open.length <= 6 ? 'few' : ''}"><div class="parts mlist ${open.length <= 6 ? 'few' : ''}" role="list">${rows}${more}</div>${prog}</div>`;
  // centre, top: the map and what its marks mean
  const gateText = Object.entries(pv.gates || {}).map(([k, n]) => `${n} ${tx(GATE_NAME[k] || GATE_NAME.gate)[n === 1 ? 0 : 1]}`).join(', ');
  const key = `<div class="oc-k">
        <span><i class="sw you"></i>${ti ? 'Drop point' : 'You start here'}</span>
        ${pv.goals ? `<span><i class="sw goal"></i>${ti ? 'Objective' : 'The order'}</span>` : ''}
        ${pv.spans ? `<span><i class="sw span"></i>${pv.spans} ${pv.spans === 1 ? 'bridge' : 'bridges'}</span>` : ''}
        <span><i class="sw edge ${pv.edge}"></i>${esc(tx(EDGE_NAME[pv.edge] || EDGE_NAME.town))}</span>
        ${pv.tram ? `<span><i class="sw tram"></i>${ti ? 'Tram line' : 'Tram line'}</span>` : ''}
        ${gateText ? `<span title="${ti ? 'Reinforcements come in here' : 'More guests arrive through these'}"><i class="sw gate"></i>${esc(gateText)}</span>` : ''}
        ${sv && sv.s ? `<span><i class="sw ask">${rec && rec.side ? '★' : '?'}</i>${rec && rec.side ? (ti ? 'Secondary (done)' : 'Extra credit (earned)') : (ti ? 'Secondary' : 'Extra credit')}</span>` : ''}
        <span><i class="sw bar"></i>${pv.bar} ${ti ? 'M' : 'paces'}</span>
        ${B.id ? `<span>${IC.flag}${esc(String(B.id).replace(/^./, (c) => c.toUpperCase()))}</span>` : ''}
      </div>
      <div class="oc-q">${(pv.quarters || []).map((q, n) => `<span><i class="qn q${n % 5}">${n + 1}</i>${esc(tx(q))}</span>`).join('')}</div>
      ${sv ? '' : `<div class="oc-n" title="${ti ? 'The tram line, entry points and secondary are charted on your first drop.' : 'The tram line, the ways in and the extra are drawn in after your first visit.'}">${IC.ask}${ti ? 'Not surveyed yet' : 'Not walked yet'}</div>`}`;
  const mapAlt = ti ? 'Level layout' : 'Map of the place';
  const mid = `<div class="panel ocard">
      <div class="oc-h"><b>${esc(tx(A.name))}</b><span>${esc(tx(SHAPE_NAME[pv.kind] || ['A market square', 'Sector']))}</span></div>
      <div class="oc-row"><div class="oc-map" data-map="${M.id}" data-alt="${mapAlt}">${pv.url ? `<img src="${pv.url}" alt="${mapAlt}">` : `<div class="oc-lock">${IC.cog}<span>${ti ? 'CHARTING…' : 'Drawing map…'}</span></div>`}</div><div class="oc-side">${key}</div></div>
    </div>`;
  // centre, below: the newcomer on a turntable with Tabs's word on it, or the boss of the piece
  const spotUrl = spotId ? iconCache.get('spin:' + spotId + '|' + skin()) : null;
  const sideLine = `<div class="os-x ${rec && rec.side ? 'got' : ''}">${rec && rec.side ? IC.star : IC.starO}<span>${sv && sv.sn ? `<b>${ti ? 'Secondary' : 'Extra credit'}:</b> ${esc(tx(sv.sn))}` : `<b>${ti ? 'Secondary' : 'Extra credit'}:</b> ${ti ? 'unknown until you find it out there' : 'a surprise, somewhere out there'}`}${rec && rec.side ? ` — ${ti ? 'done' : 'earned'}` : ''}</span></div>`;
  const spot = spotId ? `<div class="panel ospot">
      <div class="spin ${spotUrl ? 'on' : ''}" data-spin="${spotId}" role="img" aria-label="${esc(tx(ENEMY_DEFS[spotId].name))}" ${spotUrl ? `style="background-image:url(${spotUrl})"` : ''}>${spotUrl ? '' : glyphOf(spotId)}</div>
      <div class="os-b"><div class="os-l">${newcomer ? (ti ? 'NEW CONTACT' : 'New face this time') : (ti ? 'PRIMARY TARGET' : 'The one to see')}</div>
        <div class="os-n">${esc(tx(ENEMY_DEFS[spotId].name))}</div>
        <p class="os-t" title="${esc(newcomer && newcomer.say ? tx(newcomer.say) : tx(M.goal))}">${esc(newcomer && newcomer.say ? tx(newcomer.say) : tx(M.goal))}</p>${sideLine}</div>
    </div>` : `<div class="panel ospot solo"><div class="os-b"><div class="os-l">${ti ? 'OBJECTIVE' : 'The order'}</div><div class="os-n">${esc(tx(M.goal))}</div>${sideLine}</div></div>`;
  const regs = meet.filter((q) => !q.fresh && !q.big), news = meet.filter((q) => q.fresh && !q.big), bigs = meet.filter((q) => q.big);
  // centre, last: who else is there, in three groups
  const guests = `<div class="panel oguests ${meet.length > 13 ? 'many' : ''}"><div class="og-h">${ti ? 'Contacts' : 'Guests'} <small>${ti ? 'pips: how many to expect' : 'pips: how many to expect'}</small></div><div class="og-b">${group(ti ? 'Regulars' : 'Regulars', regs, 9, 'regs')}${group(ti ? 'New' : 'Newcomers', news, 5)}${group(ti ? 'Heavy' : 'Big ones', bigs, 5)}</div></div>`;
  const right = `<div class="panel right detail odetail">
      <figure class="opost" data-post="${M.id}" style="${swatchOf(M)}" title="${esc(tx(A.mood))}"><span class="pic">${madeCard(M) ? `<img src="${madeCard(M)}" alt="">` : ''}</span><figcaption><h2 class="h">${esc(tx(M.name))}</h2></figcaption></figure>
      <div class="ofront">
        <div class="of obj"><small>${esc(w('objective'))}</small><b>${esc(tx(M.goal))}</b><span class="kt">${IC[K[0]]}${esc(K[1 + ti])}${M.obj.time ? ` · ${fmtTime(M.obj.time)}` : ''}</span></div>
        <div class="of pay"><small>${esc(w('payout'))}</small><b class="gold">${IC.coin}${rec && rec.cleared ? payAgain(M) : payFirst(M)}</b><span>${rec && rec.cleared ? `${ti ? 'repeat' : 'again'} · ${payFirst(M)} ${ti ? 'first clear' : 'first time'}` : `${ti ? 'first clear' : 'first time'} · ${payAgain(M)} ${ti ? 'repeat' : 'again'}`}</span></div>
        ${M.par ? `<div class="of par"><small>${ti ? 'Par' : 'Par time'}</small><b>${IC.timer}${fmtTime(M.par)}</b><span>${rec && rec.best ? `${ti ? 'best' : 'your best'} ${fmtTime(rec.best)}${rec.best <= M.par ? ' ★' : ''}` : (ti ? 'no time logged' : 'not timed yet')}</span></div>` : ''}
      </div>
      <p class="brief">${esc(tx(M.brief))}</p>
      ${rec && rec.cleared ? `<button class="otodo-t ${todoOpen ? 'on' : ''}" data-a="otodo" aria-expanded="${todoOpen}"><i aria-hidden="true">${todoOpen ? '▾' : '▸'}</i>${ti ? 'Still open here' : 'Still to do here'}<b>${todo.length || '✓'}</b></button>${todoOpen ? `<ul class="todo">${todo.length ? todo.map((q) => `<li>${q.ic}<span>${esc(q.t)}</span></li>`).join('') : `<li class="none">${IC.star}<span>${ti ? 'Nothing. All objectives complete.' : 'Nothing at all. A clean plate.'}</span></li>`}</ul>` : ''}` : ''}
      <div class="lbl2">Difficulty</div>
      <div class="seg" role="radiogroup" aria-label="Difficulty">${DIFFS.map((D, v) => `<button class="sg ${diff === v ? 'on' : ''}" role="radio" aria-checked="${diff === v}" data-a="odiff" data-v="${v}" title="${esc(tx(D[1]))}">${diff === v ? IC.tick : ''}${esc(tx(D[0]))}</button>`).join('')}</div>
      <div class="segnote">${esc(tx(DIFFS[diff][1]))}</div>
    </div>`;
  const bar = `<div class="deploybar obar">${buildSummary(s, st)}<button class="btn go" data-a="launch" ${st.valid ? '' : 'disabled'}>${esc(w('deploy'))}</button></div>`;
  const lo = s.loadout || {};
  for (const k of ['wl', 'wr', 'bl', 'br']) if (lo[k] && lo[k] !== 'b_none' && !madeThumb(lo[k], s.paint || {})) iconQueue.push({ k: 'part', id: lo[k], paint: s.paint || {} });
  requestAnimationFrame(() => pumpIcons(ui));
  return left + `<div class="ocol">${mid}${spot}${guests}</div>` + right + bar;
}

// clicks that belong to this screen; returns true when handled
// ---- toppings, drinks and sides: up to three taken along on this order (data/toppings.js) ----
let topsOpen = false;
const dot = (c) => `<i class="tdot" style="background:#${c.toString(16).padStart(6, '0')}"></i>`;
function topsRow(s, ti) {
  const pick = cleanPick(s), cells = [];
  for (let i = 0; i < TOP_MAX; i++) { const t = TOP_BY[pick[i]]; cells.push(t ? `<span class="tcell on" title="${esc(t.desc[ti])}">${dot(t.ic)}${esc(t.name[ti])}</span>` : `<span class="tcell">${ti ? 'empty' : 'free'}</span>`); }
  return `<div class="ob4"><button class="btn alt small otops ${topsOpen ? 'on' : ''}" data-a="otops" aria-expanded="${topsOpen}" title="${ti ? 'Choose up to three charges, brews and rations for this mission' : 'Choose up to three garnishes, drinks and sides for this order'}">${ti ? 'Sortie rations' : 'Table extras'} <b>${pick.length}/${TOP_MAX}</b></button>${cells.join('')}</div>`;
}
function topsPicker(s, ti) {
  const own = new Set(s.tops || []), pick = cleanPick(s), full = pick.length >= TOP_MAX;
  const col = (kind) => `<div class="tcol"><h5>${esc(TOP_KIND[kind][ti])}</h5>${TOPPINGS.filter((t) => t.kind === kind).map((t) => { const o = own.has(t.id), on = pick.includes(t.id), cant = !o && (s.scrap || 0) < t.price;
    return `<button class="trow ${on ? 'on' : ''} ${o ? '' : 'shop'} ${cant || (o && !on && full) ? 'cant' : ''}" data-a="${o ? 'otoppick' : 'otopbuy'}" data-v="${t.id}" aria-pressed="${on}" title="${esc(t.desc[ti])}">${dot(t.ic)}<span class="tn">${esc(t.name[ti])}</span><span class="td">${esc(t.desc[ti])}</span><span class="tp">${on ? IC.tick : o ? '' : `${IC.coin || ''}${t.price}`}</span></button>`; }).join('')}</div>`;
  return `<div class="panel otoppick" role="dialog" aria-label="${ti ? 'Sortie rations' : 'Table extras'}"><div class="th0"><b>${ti ? 'Take up to three' : 'Take up to three along'}</b><span>${ti ? 'Owned once bought or earned. Not used up.' : 'Yours once bought or earned. They are not used up.'}</span><button class="btn alt small" data-a="otops">${ti ? 'Done' : 'Done'}</button></div><div class="tcols">${col('top')}${col('drink')}${col('side')}</div></div>`;
}
function topsAction(ui, a, v) {
  const app = ui.app, s = app.save;
  if (a === 'otops') { topsOpen = !topsOpen; app.audio.play('click'); ui.renderHub(); return true; }
  if (a === 'otoppick') { const pick = cleanPick(s), i = pick.indexOf(v); if (i >= 0) pick.splice(i, 1); else if (pick.length < TOP_MAX && (s.tops || []).includes(v)) pick.push(v); else { app.audio.play('error'); return true; } s.topPick = pick; app.saveNow(); app.audio.play('equip'); ui.renderHub(); return true; }
  if (a === 'otopbuy') { const t = TOP_BY[v]; if (!t || (s.tops || []).includes(v)) return true; if ((s.scrap || 0) < t.price) { app.audio.play('error'); return true; } s.scrap -= t.price; s.tops = [...(s.tops || []), v]; const pick = cleanPick(s); if (pick.length < TOP_MAX) pick.push(v); s.topPick = pick; app.saveNow(); app.audio.play('buy'); ui.renderHub(); return true; }
  return false;
}

// ---- a question asked inside the game, in place of the browser's own prompt and confirm boxes ----
// ask(ui, { title, body, input (its label, when text is wanted), value, readonly, ok, cancel (false for none), danger, onOk(text) })
// onOk may throw an Error: its message is shown in the panel, which stays open (a pasted save that cannot be read).
export function ask(ui, o) {
  closeAsk(ui);
  const n = document.createElement('div'); n.id = 'askpanel'; n.className = 'overlay ask'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-label', o.title);
  n.innerHTML = `<div class="panel card"><h1 class="h ${o.danger ? 'bad' : ''}">${esc(o.title)}</h1><p class="askb">${esc(o.body || '')}</p>${o.input !== undefined ? `<textarea class="askin" rows="4" spellcheck="false" autocomplete="off" aria-label="${esc(o.input)}" placeholder="${esc(o.input)}" ${o.readonly ? 'readonly' : ''}>${esc(o.value || '')}</textarea>` : ''}<div class="askerr" role="status"></div><div class="btns"><button class="btn ${o.danger ? 'danger' : ''}" data-a="askok">${esc(o.ok || 'OK')}</button>${o.cancel === false ? '' : `<button class="btn alt" data-a="askcancel">${esc(o.cancel || 'Cancel')}</button>`}</div></div>`;
  ui.root.append(n); ui._ask = { n, o, back: document.activeElement };
  const ta = n.querySelector('textarea'), first = ta || n.querySelector(o.danger ? '[data-a="askcancel"]' : '[data-a="askok"]') || n.querySelector('button'); // a destructive question starts on "no"
  if (first) { first.focus({ preventScroll: true }); if (ta && o.readonly) ta.select(); }
  n.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); closeAsk(ui); } else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && ta && (e.ctrlKey || !e.shiftKey) && document.activeElement === ta && !o.readonly) { e.preventDefault(); askOk(ui); }
    else if (/^Arrow/.test(e.code) && /** @type {HTMLElement} */ (e.target).tagName === 'BUTTON') { const bs = [...n.querySelectorAll('button')], i = bs.indexOf(/** @type {HTMLButtonElement} */ (e.target)); bs[(i + (e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 1) + bs.length) % bs.length].focus(); e.preventDefault(); } });
  return n;
}
export function closeAsk(ui) { const q = ui._ask; if (!q) return false; ui._ask = null; q.n.remove(); try { if (q.back && q.back.isConnected) q.back.focus({ preventScroll: true }); } catch (e) { report('orders:focusBack', e); /* nothing to go back to */ } return true; }
function askOk(ui) {
  const q = ui._ask; if (!q) return;
  const ta = q.n.querySelector('textarea'), text = ta ? ta.value : '';
  try { if (q.o.onOk) q.o.onOk(text); if (ui._ask === q) closeAsk(ui); }
  catch (err) { const e = q.n.querySelector('.askerr'); if (e) e.textContent = (err instanceof Error && err.message) || 'That did not work.'; ui.app.audio.play('error'); if (ta) ta.focus(); }
}

export function ordersAction(ui, a, v, t) {
  const app = ui.app;
  if (a === 'askok') { app.audio.play('click'); askOk(ui); return true; }
  if (a === 'askcancel') { app.audio.play('click'); closeAsk(ui); return true; }
  if (topsAction(ui, a, v)) return true;
  if (a === 'mission') {
    const i = MISSIONS.findIndex((m) => m.id === v);
    if (i >= 0 && !ui.unlocked(i)) { app.audio.play('error'); ui._kick(t, 'nope'); return true; }
    try { localStorage.setItem('hp.ui.mission', v); } catch (e) { /* private mode */ }
    return false; // the hub selects it and redraws
  }
  if (a === 'osecond') { setSecond(app.save, +v === 1); app.applySettings(); app.saveNow(); app.audio.play('beep'); ui.renderHub(); return true; }
  if (a === 'otodo') { todoOpen = !todoOpen; app.audio.play('click'); ui.renderHub(); return true; }
  if (a === 'ogoals') { goalsOpen = !goalsOpen; app.audio.play('click'); ui.renderHub(); return true; }
  if (a === 'odiff') { app.save.settings.diff = +v; app.applySettings(); app.saveNow(); app.audio.play('beep'); ui.renderHub(); return true; }
  if (a === 'launch') { if (t.disabled) { app.audio.play('error'); return true; } app.audio.play('buy'); return false; }
  return false;
}
export function lastMission() { try { const v = localStorage.getItem('hp.ui.mission'); return MISSIONS.some((m) => m.id === v) ? v : null; } catch (e) { return null; } }

// ---- menu navigation: arrows / D-pad / stick move, Enter / A press, Escape / B back, LB / RB change tab ----
const FOCUSABLE = 'button:not([disabled]), select, input, [tabindex]:not([tabindex="-1"])';
// The top bar tightens by measurement, not by window width alone: the war skin's wider lettering overflowed at widths the market skin fits.
// Steps: tb1 drops the brand, tb2 tightens tabs and the coin count, tb3 swaps tool labels for pictures.
export function fitTopbar() {
  const tb = document.querySelector('#hub .topbar'); if (!tb) return;
  tb.classList.remove('tb1', 'tb2', 'tb3');
  for (const c of ['tb1', 'tb2', 'tb3']) { if (tb.scrollWidth <= tb.clientWidth + 1) break; tb.classList.add(c); }
}
// the title's settings panel opens beside the menu; it is moved clear of the logo, which is wider than the menu and sits just above it
function placeSettings(root) {
  const logo = root.querySelector('#title .logo'), sub = root.querySelector('#title .sub'), sw = root.querySelector('#title .setwrap'), menu = root.querySelector('#title .menu'); if (!logo || !sw || !menu) return;
  sw.style.left = ''; const z = parseFloat(getComputedStyle(menu).zoom) || 1, lr = logo.getBoundingClientRect(), sbr = sub ? sub.getBoundingClientRect() : lr, mr = menu.getBoundingClientRect(), sr = sw.getBoundingClientRect();
  const hitLogo = lr.left < sr.right && sr.left < lr.right && lr.top < sr.bottom && sr.top < lr.bottom;
  const hitSub = sbr.left < sr.right && sr.left < sbr.right && sbr.top < sr.bottom && sr.top < sbr.bottom;
  if (!hitLogo && !hitSub) return;
  const rightEdge = Math.max(hitLogo ? lr.right : 0, hitSub ? sbr.right : 0);
  const need = (rightEdge - mr.left) / z + 28, wide = sr.width / z;
  if (mr.left + (need + wide) * z + 24 <= window.innerWidth - 8) { sw.style.left = Math.round(need) + 'px'; const got = sw.getBoundingClientRect().left, want = rightEdge + 14; if (got < want) sw.style.left = Math.round(need + (want - got) / z) + 'px'; }
  else sw.style.maxHeight = Math.max(160, Math.round((mr.bottom - Math.max(lr.bottom, sbr.bottom) - 10) / z)) + 'px';
}
function liveSettings(app) {
  const b = app.battle, st = app.save && app.save.settings; if (!b || !st) return;
  const od = b.diff || DIFFICULTY[1], nd = diffFor(DIFFICULTY, app.save); // the row for this setting, with second service and the pay scale (data/economy.js)
  if (nd.index !== od.index) {
    const k = nd.dmg / (od.dmg || 1); b.diff = nd; b.dmgMul *= k;
    for (const e of b.enemies || []) if (e && Number.isFinite(e.dmgMul)) e.dmgMul *= k; // (those built ahead of their pod and still hidden too)
    const D = b.director, c = nd.count / (od.count || 1); if (D && Number.isFinite(D.cap)) { D.cap = Math.max(4, Math.min(16, Math.round(D.cap * c))); if (Number.isFinite(D.swarmCap)) D.swarmCap = Math.max(0, Math.round(D.swarmCap * c)); }
  }
  if (b.remains && Number.isFinite(+st.gore)) b.remains.gore = Math.max(0, Math.min(2, Math.round(+st.gore)));
  if (b.drops) b.drops.short = st.arrive === 0 || !!(app.px && app.px.reduce && app.px.reduce.motion);
}
export function installNav(ui) {
  if (ui._nav) return; ui._nav = true;
  { const fit = () => { try { fitTopbar(); } catch (e) { report('orders:fitTopbar', e); /* no bar on this screen */ } };
    window.addEventListener('resize', fit);
    if (ui.screen && window.MutationObserver) new MutationObserver(fit).observe(ui.screen, { childList: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fit); // (a skin's lettering can arrive after the bar was fitted)
    if (ui.screen && window.MutationObserver) new MutationObserver(() => requestAnimationFrame(fit)).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
    fit(); }
  const app = ui.app, root = ui.root;
  // chart each level as it is visited: once when the battle is up, again as it comes down (who was met, what the extra turned out to be)
  ui.onShowHud.push((g) => { try { chart(app, g); } catch (e) { report('orders:chart', e); } });
  if (Array.isArray(app.onEndBattle)) app.onEndBattle.push((b) => { try { chart(app, b); } catch (e) { report('orders:chart', e); } });
  // Settings changed while a battle is up (the pause menu): difficulty, the remains setting and arrival sequences reach the running battle.
  if (Array.isArray(app.onApplySettings)) app.onApplySettings.push(() => { try { liveSettings(app); } catch (e) { report('orders:liveSettings', e); } });
  const live = () => !ui.dlg && !ui.rebind && !app.photo && (app.state === 'title' || (app.state === 'hub'));
  const scopeOk = () => { if (app.state === 'title') return true; if (ui.hubState.tab === 'missions' || ui.hubState.tab === 'journal') return true; const f = /** @type {any} */ (document.activeElement); return !!(f && f.closest && f.closest('.topbar')); };
  const items = () => [...(ui._ask ? ui._ask.n : root).querySelectorAll(ui._ask ? 'button:not([disabled])' : FOCUSABLE)].filter(/* while a question is up, only its own buttons */(e) => { if (e.offsetParent === null) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
  window.addEventListener('mousedown', () => document.body.classList.remove('navkeys'), true);
  const move = (dx, dy) => {
    const list = items(); if (!list.length) return false;
    document.body.classList.add('navkeys');
    let cur = document.activeElement; if (!cur || !list.includes(cur)) { const first = root.querySelector('.mission.on, .tab.on') || list[0]; first.focus(); return true; }
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e9;
    for (const e of list) { if (e === cur) continue; const r = e.getBoundingClientRect(), ex = r.left + r.width / 2, ey = r.top + r.height / 2, vx = ex - ax, vy = ey - ay, along = vx * dx + vy * dy; if (along < 4) continue; const across = Math.abs(vx * dy) + Math.abs(vy * dx), sc = along + across * 2.4; if (sc < bs) { bs = sc; best = e; } }
    if (!best) return false; best.focus(); best.scrollIntoView({ block: 'nearest' }); app.audio.play('hover'); return true;
  };
  const adjust = (dir) => { const f = /** @type {any} */ (document.activeElement); if (!f) return false; if (f.tagName === 'SELECT') { const n = Math.max(0, Math.min(f.options.length - 1, f.selectedIndex + dir)); if (n !== f.selectedIndex) { f.selectedIndex = n; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); } return true; } if (f.tagName === 'INPUT' && f.type === 'range') { const st = +f.step || 1; f.value = String(Math.max(+f.min, Math.min(+f.max, +f.value + dir * st))); f.dispatchEvent(new Event('input', { bubbles: true })); return true; } return false; };
  const back = () => {
    if (ui._ask) { closeAsk(ui); app.audio.play('click'); return true; }
    if (app.state === 'hub' && (ui.hubState.tab === 'missions' || ui.hubState.tab === 'journal')) {
      if (ui.hubState.tab === 'journal' && ui._journalFromTitle) {
        ui._journalFromTitle = false;
        app.audio.play('doorOut');
        ui.doorTransition('out', () => app.gotoTitle({ returning: true }));
        return true;
      }
      ui.hubState.tab = 'hangar'; app.audio.play('click'); ui.renderHub(); return true;
    }
    if (app.state === 'title' && ui.settingsOpen) { ui.settingsOpen = false; ui.rebind = null; app.audio.play('click'); ui.showTitle(); return true; }
    return false;
  };
  const tabStep = (dir) => { if (app.state !== 'hub') return; const order = ['hangar', 'missions', 'journal'], n = order[(order.indexOf(ui.hubState.tab) + dir + order.length) % order.length]; if (n === 'missions' && root.querySelector('.deploybar [data-v="missions"][disabled]')) { app.audio.play('error'); return; } ui.hubState.tab = n; app.audio.play('click'); ui.renderHub(); };
  window.addEventListener('keydown', (e) => {
    if (!live() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const f = /** @type {any} */ (document.activeElement), typing = f && (f.tagName === 'SELECT' || f.tagName === 'INPUT');
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
    if (dir) { if (!scopeOk() && !(app.state === 'hub' && ui.hubState.tab === 'missions')) return; if (typing && dir[0]) return; /* left / right change the control itself */ if (move(dir[0], dir[1])) e.preventDefault(); return; }
    if (e.code === 'Escape' && scopeOk()) { if (typing) f.blur(); else if (back()) e.preventDefault(); }
  });
  // keep the keyboard focus where it was when the screen is redrawn, and place the title settings panel beside the logo
  const keyOf = (e) => (e && e.dataset && e.dataset.a ? e.dataset.a + '|' + (e.dataset.v ?? '') + '|' + (e.dataset.k ?? '') : e && e.dataset && e.dataset.set ? 'set|' + e.dataset.set : null);
  let wasSettings = false;
  ui._aroundRedraw.push((kind) => {
    const f = /** @type {any} */ (document.activeElement), k = root.contains(f) ? keyOf(f) : null;
    return () => {
      if (k) {
        const [a, v, kk] = k.split('|');
        const n = /** @type {any} */ (k.startsWith('set|') ? root.querySelector(`[data-set="${k.slice(4)}"]`) : [...root.querySelectorAll(`[data-a="${a}"]`)].find((e) => (/** @type {HTMLElement} */ (e).dataset.v ?? '') === v && (/** @type {HTMLElement} */ (e).dataset.k ?? '') === kk) || (a === 'mission' ? root.querySelector('.mission.on') : null));
        if (n && !n.disabled) n.focus({ preventScroll: true });
      }
      if (kind === 'title') {
        const now = !!ui.settingsOpen;
        if (now && !wasSettings && f && f.dataset && f.dataset.a === 'settings') {
          const first = /** @type {HTMLElement | null} */ (root.querySelector('.setwrap select, .setwrap input, .setwrap button'));
          if (first) first.focus({ preventScroll: true });
        }
        wasSettings = now;
        if (now) placeSettings(root);
      }
    };
  });
  window.addEventListener('resize', () => { if (app.state === 'title' && ui.settingsOpen) placeSettings(root); });
  // gamepad: polled from UI.update(dt) on App's single rAF loop while a menu is up
  let prev = [], rep = 0, heldDir = '';
  ui._navTick = (t) => {
    if (!live() || (ui.build && ui.build.padOwner())) { prev = []; return; } // the build screen reads the pad itself while the focus is inside it
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null; for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp) return;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed), hit = (i) => b(i) && !prev[i];
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const d = b(14) || ax < -0.55 ? 'L' : b(15) || ax > 0.55 ? 'R' : b(12) || ay < -0.55 ? 'U' : b(13) || ay > 0.55 ? 'D' : '';
    if (d && (d !== heldDir || t > rep)) {
      rep = t + (d !== heldDir ? 380 : 140); const f = /** @type {any} */ (document.activeElement), on = f && (f.tagName === 'SELECT' || (f.tagName === 'INPUT' && f.type === 'range'));
      if (on && (d === 'L' || d === 'R')) adjust(d === 'L' ? -1 : 1); else move(d === 'L' ? -1 : d === 'R' ? 1 : 0, d === 'U' ? -1 : d === 'D' ? 1 : 0);
    }
    heldDir = d;
    if (hit(0)) { const f = /** @type {any} */ (document.activeElement); if (f && root.contains(f) && f.tagName === 'BUTTON') { ui._padAt = performance.now(); f.click(); } else if (app.state !== 'title') move(0, 1); }
    if (hit(1)) back();
    if (hit(4)) tabStep(-1); if (hit(5)) tabStep(1);
    prev = gp.buttons.map((q) => q.pressed);
  };
}
