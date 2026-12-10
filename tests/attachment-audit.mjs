// @ts-check
// Attachment audit: builds full frames headlessly and measures how every part sits on the body.
// Flags parts that float (a visible gap), are buried, or leave the ground.
//   node tests/attachment-audit.mjs            full run, exits 1 on any fault
//   node tests/attachment-audit.mjs -v         list every fault
//   node tests/attachment-audit.mjs --only=legs,arms   (legs walk legarm arms head back pair shoulder tier crest weapon kit wear flair cable)
//   node tests/attachment-audit.mjs --only=cable --quick   the wiring check alone, in about a minute
//   node tests/attachment-audit.mjs --quick    one layer subset, for a fast look
import * as THREE from 'three';

const ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }) : typeof k === 'string' && /^(create|measure)/.test(k) ? () => ({ addColorStop() {}, width: 1 }) : () => {}), set: () => true });
/** @type {any} */ (globalThis).document = { createElement: () => ({ width: 32, height: 32, getContext: () => ctx, style: {} }) }; /** @type {any} */ (globalThis).window = globalThis;
const src = new URL('../src/', import.meta.url).href;
const { Theme } = await import(src + 'core/theme.js');
const { Mech } = await import(src + 'mech/mech.js');
const { PART_LIST, PARTS, DEFAULT_LOADOUT } = await import(src + 'mech/parts.js');
const { setTiers } = await import(src + 'mech/species-data.js');
const { WIRES, wireNode } = await import(src + 'mech/wires.js');
const { stowState, stowClear, Unfold } = await import(src + 'mech/stow.js');
const { DETAIL } = await import(src + 'mech/detail.js');
const STOW_TOL = 0.05; // share of a stowed arm's surface that may sit deeper inside another part than it does deployed
const STOW_TM = 0.15; // how much more of a folded tail or crest may lie inside the hull and packs than does deployed, as a share of the deployed part
const LEGARM_TOL = 0.008; // share of an arm+weapon surface that may graze (<4.5 cm) the leg assembly across stride and aim twists

const args = process.argv.slice(2), VERBOSE = args.includes('-v'), QUICK = args.includes('--quick');
const ONLY = (args.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
export const WAIST = 0.45; // the wide part of a body may ride at most this far above the hips
export const FLOAT = 0.08; // a gap wider than this between a part and what it hangs from reads as floating

// ---------- geometry ----------
const _v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], _m = new THREE.Matrix4();
function collect(obj, inv, skip) { // triangles of everything visible under obj, in the frame `inv`
  const out = [];
  const walk = (o) => {
    if (!o.visible || o.userData.hpGear || (skip && skip(o))) return; // (hpGear: the unfold's working hardware, which is not part of the frame: mech/stow.js)
    if (o.isMesh && o.geometry && o.geometry.attributes.position && o.layers.mask !== 2) {
      const pos = o.geometry.attributes.position, idx = o.geometry.index; _m.multiplyMatrices(inv, o.matrixWorld);
      const n = idx ? idx.count : pos.count;
      for (let i = 0; i + 2 < n; i += 3) for (let k = 0; k < 3; k++) { const j = idx ? idx.getX(i + k) : i + k; _v[k].fromBufferAttribute(pos, j).applyMatrix4(_m); out.push(_v[k].x, _v[k].y, _v[k].z); }
    }
    for (const c of o.children) walk(c);
  };
  walk(obj);
  return out;
}
function sample(tris, sp = 0.07) { // points over the surface, no further apart than sp
  const P = [];
  for (let i = 0; i < tris.length; i += 9) {
    const ax = tris[i], ay = tris[i + 1], az = tris[i + 2], bx = tris[i + 3], by = tris[i + 4], bz = tris[i + 5], cx = tris[i + 6], cy = tris[i + 7], cz = tris[i + 8];
    const e = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz));
    const n = Math.min(40, Math.max(1, Math.ceil(e / sp)));
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const a = u / n, b = v / n, c = 1 - a - b; P.push(ax * c + bx * a + cx * b, ay * c + by * a + cy * b, az * c + bz * a + cz * b); }
  }
  return P;
}
class Field { // a surface as points: nearest distance, and whether a point lies between its faces on all three axes
  constructor(P, nearOnly = false) {
    this.P = P; this.c = 0.17; this.h = new Map(); this.pl = [new Map(), new Map(), new Map()]; this.pc = 0.12;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2], k = this.key(Math.floor(x / this.c), Math.floor(y / this.c), Math.floor(z / this.c));
      let a = this.h.get(k); if (!a) this.h.set(k, (a = [])); a.push(i);
      if (!nearOnly) { this.span(0, x, y, z); this.span(1, x, z, y); this.span(2, y, z, x); }
    }
  }
  key(a, b, c) { return (a + 512) * 1048576 + (b + 512) * 1024 + (c + 512); }
  span(i, u, v, w) { const k = Math.floor(u / this.pc) * 4096 + Math.floor(v / this.pc), m = this.pl[i]; const s = m.get(k); if (!s) m.set(k, [w, w]); else { if (w < s[0]) s[0] = w; if (w > s[1]) s[1] = w; } }
  between(i, u, v, w) { const s = this.pl[i].get(Math.floor(u / this.pc) * 4096 + Math.floor(v / this.pc)); return !!s && w > s[0] + 0.01 && w < s[1] - 0.01; }
  inside(x, y, z) { return this.between(0, x, y, z) && this.between(1, x, z, y) && this.between(2, y, z, x); }
  near(x, y, z) { // nearest sample within one cell, or Infinity
    const P = this.P, c = this.c, ix = Math.floor(x / c), iy = Math.floor(y / c), iz = Math.floor(z / c); let best = Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) { const arr = this.h.get(this.key(ix + a, iy + b, iz + d)); if (!arr) continue; for (const i of arr) { const q = (P[i] - x) ** 2 + (P[i + 1] - y) ** 2 + (P[i + 2] - z) ** 2; if (q < best) best = q; } }
    return best === Infinity || best > c * c ? Infinity : Math.sqrt(best);
  }
  brute(x, y, z) { const P = this.P; let best = Infinity; for (let i = 0; i < P.length; i += 3) { const q = (P[i] - x) ** 2 + (P[i + 1] - y) ** 2 + (P[i + 2] - z) ** 2; if (q < best) best = q; } return Math.sqrt(best); }
}
// How a part (points) sits against one or more surfaces: the smallest gap, and how much of it is swallowed.
function fit(fields, pts, cap = 420) {
  const n = pts.length / 3; if (!n || !fields.length) return { gap: 0, sunk: 0, n: 0 };
  const st = Math.max(1, Math.floor(n / cap)); let best = Infinity, ins = 0, cnt = 0;
  for (let i = 0; i < n; i += st) {
    const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2]; cnt++;
    let inn = false, d = Infinity;
    for (const f of fields) { if (f.inside(x, y, z)) { inn = true; break; } const q = f.near(x, y, z); if (q < d) d = q; }
    if (inn) { ins++; best = 0; } else if (d < best) best = d;
  }
  if (best === Infinity) { const s2 = Math.max(1, Math.floor(n / 14)); for (let i = 0; i < n; i += s2) for (const f of fields) { const q = f.brute(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]); if (q < best) best = q; } }
  return { gap: best, sunk: ins / cnt, n: cnt };
}

// ---------- frames ----------
const inv = new THREE.Matrix4(), REST = { x: 0, y: 0, z: 0, heading: 0, aim: 0, vx: 0, vz: 0 };
function frame(lo, idx, tier = 0) {
  Theme.idx = idx;
  const t = {}; if (tier) for (const p of PART_LIST) t[p.id] = tier; setTiers(t);
  const m = new Mech({ ...DEFAULT_LOADOUT, ...lo }, {}, {});
  if (process.env.MT) m.time = +process.env.MT; // a frame starts at a random point in its idle cycle (breathing, sway); MT=<seconds> pins it to reproduce a borderline fault
  for (let i = 0; i < 6; i++) m.update(1 / 60, REST);
  m.root.updateMatrixWorld(true);
  inv.copy(m.torso.matrixWorld).invert();
  return m;
}
const bodyCache = new Map();
function bodyField(m, key) { // the body the parts hang from: the hull, and the furry torso under market food
  if (key && bodyCache.has(key)) return bodyCache.get(key);
  const tr = collect(m.core.group, inv); const fur = m.torso.children.find((c) => c.name === 'fur'); if (fur) tr.push(...collect(fur, inv));
  const f = new Field(sample(tr)); if (key) bodyCache.set(key, f); return f;
}
const field = (o, skip) => new Field(sample(collect(o, inv, skip)));
const points = (o, skip) => sample(collect(o, inv, skip), 0.09);
const by = (k) => PART_LIST.filter((p) => p.kind === k && p.id !== 'b_none' && p.id !== 'sh_none' && p.id !== 'f_none');
const LAYERS = QUICK ? (ONLY.includes('cable') ? (ONLY.length === 1 ? [1] : [0, 1]) : ONLY.includes('legarm') ? [0, 1] : [0]) : [0, 1], LN = ['market', 'war']; // (the wiring is war-layer only; legarm checks both layers)
const results = {}; // check -> { n, faults: [...] }
const rec = (check, n = 1) => { const r = (results[check] = results[check] || { n: 0, faults: [], worst: 0 }); r.n += n; return r; };
const fault = (check, what, val, why) => { const r = rec(check, 0); r.faults.push({ what, val: +val.toFixed(3), why }); if (val > r.worst) r.worst = val; };
const tryFrame = (check, what, lo, idx, tier) => { try { return frame(lo, idx, tier); } catch (e) { fault(check, what, 9, 'build error: ' + (e instanceof Error ? e.message : String(e)).slice(0, 60)); return null; } };
const box = new THREE.Box3();
const t0 = Date.now();

const CORE = (args.find((x) => x.startsWith('--core=')) || '').slice(7); // --core=core_reactor narrows every check to one body
if (args.includes('--nodetail')) DETAIL.on = false; // measure against the undressed parts
if (args.includes('--nowires')) WIRES.on = false; // measure against the unwired frame (no cables, no fused neck ring)
const cores = by('core').filter((c) => !CORE || c.id === CORE), legsL = by('legs'), armsL = by('arms'), heads = by('head'), backs = by('back'), shoulders = by('shoulder'), weapons = by('weapon'), flairs = by('flair');

for (const idx of LAYERS) {
  // legs on every body: each leg meets the pelvis or hull, the pelvis meets the hull, the feet are on the ground
  if (want('legs')) for (const lg of legsL) for (const c of cores) {
    const what = `${LN[idx]} ${lg.id} on ${c.id}`, m = tryFrame('legs', what, { legs: lg.id, core: c.id }, idx); rec('legs'); if (!m) continue;
    const body = bodyField(m, c.id + idx), L = m.legs;
    // the waist: how far the wide part of the body rides above the hips. Legs under a body perched on a thin stem read as detached
    // even though they touch a pelvis (this is the fault reported on the mammoth).
    { const pts = [body.P]; const col = m.torso.children.find((o) => o.name === 'seatCollar'); const colP = col ? sample(collect(col, inv), 0.09) : null; if (colP) pts.push(colP);
      const wOf = (arrs) => { const hx = []; for (const P of arrs) for (let i = 0; i < P.length; i += 3) { const s = Math.floor((P[i + 1] + 0.3) / 0.1); if (s < 0 || s > 30) continue; const ax = Math.abs(P[i]); if (!(hx[s] >= ax)) hx[s] = ax; } let wide = 0; for (const v of hx) if (v > wide) wide = v; for (let s = 0; s < hx.length; s++) if (hx[s] >= wide * 0.78) return s * 0.1 - 0.3; return 9; };
      const waist = wOf(pts), bare = (m.bodyProfile ? m.bodyProfile.beltY : wOf([body.P]) + (m.seat || 0)); rec('waist'); results.waist.before = (results.waist.before || 0) + (bare > WAIST ? 1 : 0);
      if (lg.id === 'legs_pillar' && c.id === 'core_mammoth') results.waist.note = (results.waist.note || '') + ' ' + LN[idx] + ' mammoth on pillar legs: wide part of the body ' + bare.toFixed(2) + ' above the hips before, ' + Math.max(0, waist).toFixed(2) + ' now;';
      if (waist > WAIST) fault('waist', what, waist, 'body perched on a thin waist above the legs'); }
    if (m.walker) {
      const pel = L.body ? field(L.body) : null, fs = pel ? [body, pel] : [body];
      if (pel) { const f = fit([body], pel.P); if (f.gap > FLOAT) fault('legs', what, f.gap, 'pelvis floats under the body'); }
      const lowF = [], lowP = [];
      m.walker.legs.forEach((leg, i) => {
        const uPts = points(leg.upper), lPts = points(leg.lower);
        const f = fit(fs, uPts); if (f.gap > FLOAT) fault('legs', what + ' leg' + i, f.gap, 'leg not joined to the pelvis or body');
        const bFit = fit([body], uPts); if (bFit.sunk > 0.72) fault('legs', what + ' leg' + i, bFit.sunk, 'leg buried in the body');
        const up = field(leg.upper), k = fit([up], lPts); if (k.gap > FLOAT) fault('legs', what + ' leg' + i, k.gap, 'knee apart');
        box.setFromObject(leg.foot); if (box.min.y > 0.14) fault('legs', what + ' leg' + i, box.min.y, 'foot off the ground'); else if (box.min.y < -0.2) fault('legs', what + ' leg' + i, -box.min.y, 'foot under the ground');
        if (c === cores[0] && m.walker.legs.length > 2) { lowF[i] = field(leg.lower); lowP[i] = lPts; }
      });
      if (c === cores[0] && m.walker.legs.length > 2) {
        for (let i = 0; i < m.walker.legs.length; i++) for (let j = i + 1; j < m.walker.legs.length; j++) {
          if (Math.sign(m.walker.legs[i].hip[0]) !== Math.sign(m.walker.legs[j].hip[0])) continue;
          const ov = fit([lowF[i]], lowP[j]); if (ov.sunk > 0.35) fault('legs', what + ' leg' + i + '/leg' + j, ov.sunk, 'adjacent legs collide');
        }
      }
    } else {
      const lPts = points(L.group), f = fit([body], lPts);
      if (f.gap > FLOAT) fault('legs', what, f.gap, 'chassis floats under the body');
      else if (f.sunk > 0.65) fault('legs', what, f.sunk, 'chassis buried in the body');
      box.setFromObject(L.group); if (L.kind !== 'hover' && L.kind !== 'flyer' && box.min.y > 0.14) fault('legs', what, box.min.y, 'chassis off the ground'); else if (box.min.y < -0.2) fault('legs', what, -box.min.y, 'chassis under the ground');
      if (L.kind !== 'ring' && m.head && m.head.group) {
        const hb = new THREE.Box3().setFromObject(m.head.group);
        if (box.intersectsBox(hb)) { const hf = fit([field(L.group)], points(m.head.group)); if (hf.sunk > 0.2) fault('legs', what, hf.sunk, 'chassis clips the head'); }
      }
    }
  }
  // legs in motion: walk each leg set for a second and a half and re-measure the joins while it moves
  if (want('walk')) for (const lg of legsL) for (const cid of ['core_std', 'core_mammoth', 'core_parfait']) {
    const what = LN[idx] + ' walking ' + lg.id + ' on ' + cid; let m; rec('walk'); try { Theme.idx = idx; setTiers({}); m = new Mech({ ...DEFAULT_LOADOUT, legs: lg.id, core: cid }, {}, {}); } catch (e) { fault('walk', what, 9, 'build error'); continue; }
    const sl = m.legs.anim && m.legs.anim.slither;
    if (!m.walker && !sl) continue; let worst = 0, why = '';
    for (let f = 0; f < 90; f++) { const s = { x: f * 7 / 60, y: 0, z: 0, heading: Math.PI / 2, aim: Math.PI / 2, vx: 7, vz: 0 }; m.update(1 / 60, s); if (f < 20 || f % 7) continue;
      m.root.updateMatrixWorld(true); inv.copy(m.torso.matrixWorld).invert();
      if (m.walker) {
        const fs2 = [bodyField(m, null)]; if (m.legs.body) fs2.push(field(m.legs.body)); const col = m.torso.children.find((o) => o.name === 'seatCollar'); if (col) fs2.push(field(col));
        for (const leg of m.walker.legs) { const g = fit(fs2, points(leg.upper)).gap; if (g > worst) { worst = g; why = 'leg leaves the body while walking'; } const k = fit([field(leg.upper)], points(leg.lower)).gap; if (k > worst) { worst = k; why = 'knee opens while walking'; } }
      } else if (sl && sl.segs && sl.segs.length > 1) {
        for (let i = 1; i < sl.segs.length; i++) {
          const g = fit([field(sl.segs[i - 1])], points(sl.segs[i])).gap;
          if (g > worst) { worst = g; why = 'slither segments separate in motion'; }
        }
      } }
    if (worst > FLOAT) fault('walk', what, worst, why);
  }
  // leg-to-arm and weapon clearance: across combat strides, twisted aim angles, and hangar shuffles, legs and chassis hubs stay clear of arms and weapons
  if (want('legarm')) {
    const prevW = WIRES.on, prevD = DETAIL.on; WIRES.on = false; DETAIL.on = false;
    const lb = new THREE.Box3(), ab = new THREE.Box3(), tb = new THREE.Box3(), rinv = new THREE.Matrix4();
    try {
      for (const lg of legsL) {
        /* Monowheel hamster-drum wraps snugly around the seated frame by design; arms/weapons extend past its wide rim. */
        if (lg.id === 'legs_hotwheel') continue;
        const sp = lg.sp, spC = sp ? PART_LIST.find((p) => p.kind === 'core' && p.sp === sp) : null, spA = sp ? PART_LIST.find((p) => p.kind === 'arms' && p.sp === sp) : null;
        const mixes = [
          { tag: 'heavy', core: 'core_std', arms: 'arms_heavy', wl: 'w_chain', wr: 'w_blade' },
          { tag: 'mammoth', core: 'core_mammoth', arms: 'arms_trunk', wl: 'w_cannon', wr: 'w_rail' },
        ];
        if (!QUICK && (spC || spA)) mixes.push({ tag: 'species', core: spC ? spC.id : 'core_std', arms: spA ? spA.id : 'arms_std', wl: 'w_chain', wr: 'w_cannon' });
        for (const mx of mixes) {
          if (CORE && mx.core !== CORE) continue;
          const what = `${LN[idx]} ${lg.id} vs ${mx.arms} on ${mx.core}`; rec('legarm');
          let m; try { Theme.idx = idx; setTiers({}); m = new Mech({ ...DEFAULT_LOADOUT, legs: lg.id, core: mx.core, arms: mx.arms, wl: mx.wl, wr: mx.wr }, {}, { useTiers: false }); }
          catch (e) { fault('legarm', what, 9, 'build error: ' + (e instanceof Error ? e.message : String(e)).slice(0, 60)); continue; }
          let worst = 0;
          for (let f = 1; f <= 66; f++) {
            const hang = f > 54, spV = hang ? 4 : 7, aimOff = f <= 36 ? 0 : f <= 45 ? 0.9 : f <= 54 ? -0.9 : (f <= 60 ? 0.42 : -0.42);
            m.update(1 / 60, { x: f * spV / 60, y: 0, z: 0, heading: Math.PI / 2, aim: Math.PI / 2 + aimOff, vx: spV, vz: 0, alert: !hang, aimDist: 10 });
            if (![20, 28, 36, 45, 54, 60, 66].includes(f)) continue;
            m.root.updateMatrixWorld(true);
            lb.setFromObject(m.legs.group); ab.makeEmpty();
            for (const a of m.arms) ab.union(tb.setFromObject(a.pivot));
            if (!lb.clone().expandByScalar(0.05).intersectsBox(ab)) continue;
            rinv.copy(m.root.matrixWorld).invert();
            const legP = sample(collect(m.legs.group, rinv, (o) => o.name === 'footBlob'), 0.08);
            if (!legP.length) continue;
            const legF = new Field(legP, true);
            for (const a of m.arms) {
              if (!tb.setFromObject(a.pivot).intersectsBox(lb.clone().expandByScalar(0.05))) continue;
              const armP = sample(collect(a.pivot, rinv), 0.08), nA = armP.length / 3;
              if (!nA) continue;
              let hit = 0;
              for (let i = 0; i < armP.length; i += 3) if (legF.near(armP[i], armP[i + 1], armP[i + 2]) < 0.045) hit++;
              const sh = hit / nA;
              if (sh > worst) worst = sh;
            }
          }
          if (worst > LEGARM_TOL) fault('legarm', what, worst, 'legs clip arms or weapons');
        }
      }
    } finally { WIRES.on = prevW; DETAIL.on = prevD; }
  }
  // arms on every body
  if (want('arms')) for (const ar of armsL) for (const c of cores) {
    const what = `${LN[idx]} ${ar.id} on ${c.id}`, m = tryFrame('arms', what, { arms: ar.id, core: c.id }, idx); rec('arms'); if (!m) continue;
    const body = bodyField(m, c.id + idx);
    // the arm plugs into the fixed shoulder joint on the body's side (sockets.js shoulderJoint), so that joint counts as what it hangs from;
    // the joint itself must meet the body, or it would only hide a floating arm
    const joints = m.torso.children.filter((o) => o.name === 'shoulderJoint'), jf = joints.map((j) => field(j));
    for (const j of joints) { const g = fit([body], points(j)); if (g.gap > FLOAT) fault('arms', what + ' joint', g.gap, 'shoulder joint off the body'); }
    m.arms.forEach((a) => { const pts = points(a.pivot, (o) => o === a.hand), f = fit([body, ...jf], pts), s = fit([body], pts); if (f.gap > FLOAT) fault('arms', what + (a.side > 0 ? ' L' : ' R'), f.gap, 'arm not joined at the shoulder'); else if (s.sunk > 0.6) fault('arms', what + (a.side > 0 ? ' L' : ' R'), s.sunk, 'arm buried in the body'); });
  }
  // heads on every body: the neck collar seats on the body, the head's neck socket seats into the body/collar, and no eyes are buried
  if (want('head')) for (const hd of heads) for (const c of cores) {
    const what = `${LN[idx]} ${hd.id} on ${c.id}`, m = tryFrame('head', what, { head: hd.id, core: c.id }, idx); rec('head'); if (!m) continue;
    const body = bodyField(m, c.id + idx), collars = m.torso.children.filter((o) => o.name === 'neckCollar'), cf = collars.map((o) => field(o));
    for (const col of collars) { const g = fit([body], points(col)); if (g.gap > FLOAT) fault('head', what + ' collar', g.gap, 'neck collar floats off the body'); }
    const pts = points(m.head.group), f = fit([body, ...cf], pts), fb = fit([body], pts);
    if (f.gap > FLOAT) fault('head', what, f.gap, 'head floats off the body'); else if (fb.sunk > 0.8) fault('head', what, fb.sunk, 'head buried in the body');
    const hp = m.head.group.position, hs = m.headK || 1, nk = [hp.x, hp.y + 0.04 * hs, hp.z + 0.06 * hs];
    const nf = fit([body, ...cf], nk);
    if (nf.gap > FLOAT) fault('head', what + ' neck', nf.gap, 'neck stem floats off body and collar');
    const p = new THREE.Vector3(); let buried = 0; for (const e of m.eyes) { e.n.getWorldPosition(p).applyMatrix4(inv); if (body.inside(p.x, p.y, p.z)) buried++; }
    if (buried) fault('head', what, buried, 'eyes inside the body');
  }
  // back units, alone and as a pair
  for (const mode of ['back', 'pair']) if (want(mode)) for (const bk of backs) for (const c of cores) {
    const what = `${LN[idx]} ${bk.id}${mode === 'pair' ? ' x2' : ''} on ${c.id}`, m = tryFrame(mode, what, mode === 'pair' ? { bl: bk.id, br: bk.id, core: c.id } : { bl: bk.id, core: c.id }, idx); rec(mode); if (!m) continue;
    const body = bodyField(m, c.id + idx), plates = m.torso.children.filter((o) => o.name === 'packPlate').map((o) => field(o)); // a pack sits on its mounting plate, the plate on the body
    m.backs.forEach((b, i) => { if (b.kind === 'none' && !b.group.children.length) return; const pts = points(b.group); if (!pts.length) return; const f = fit([body, ...plates], pts), fb = fit([body], pts); f.sunk = fb.sunk; if (f.gap > FLOAT) fault(mode, what + (mode === 'pair' ? ' #' + i : ''), f.gap, 'pack floats behind the body'); else if (f.sunk > 0.75) fault(mode, what, f.sunk, 'pack buried in the body'); });
  }
  // shoulder mounts on every set of arms
  if (want('shoulder')) for (const sh of shoulders) for (const ar of armsL) {
    const what = `${LN[idx]} ${sh.id} on ${ar.id}`, m = tryFrame('shoulder', what, { sl: sh.id, sr: sh.id, arms: ar.id }, idx); rec('shoulder'); if (!m) continue;
    m.arms.forEach((a) => { const SH = a.pauld.getObjectByName('shoulderMount'); if (!SH) { fault('shoulder', what, 9, 'mount missing'); return; } const arm = field(a.pivot, (o) => o === SH || o === a.hand), f = fit([arm, bodyField(m, m.loadout.core + idx)], points(SH)); if (f.gap > FLOAT) fault('shoulder', what, f.gap, 'mount floats over the shoulder'); else if (f.sunk > 0.8) fault('shoulder', what, f.sunk, 'mount buried'); });
  }
  // evolution pieces on the body, tiers 1 to 3
  if (want('tier')) for (const c of cores) for (const tier of [1, 2, 3]) {
    const what = `${LN[idx]} tier ${tier} ${c.id}`, m = tryFrame('tier', what, { core: c.id }, idx, tier); rec('tier'); if (!m) continue;
    const body = bodyField(m, null);
    for (const nm of ['tierGrow', 'tierTrim']) { const g = m.torso.children.find((o) => o.name === nm); if (!g) continue; const pts = points(g); if (!pts.length) continue; const f = fit([body], pts); if (f.gap > FLOAT) fault('tier', what + ' ' + nm, f.gap, 'evolution piece floats'); else if (f.sunk > 0.92) fault('tier', what + ' ' + nm, f.sunk, 'evolution piece buried'); }
  }
  // the crest on every head, tiers 1 to 3
  if (want('crest')) for (const hd of heads) for (const tier of [1, 3]) {
    const what = `${LN[idx]} tier ${tier} ${hd.id}`, m = tryFrame('crest', what, { head: hd.id }, idx, tier); rec('crest'); if (!m) continue;
    const cr = m.head.group.getObjectByName('tierCrest'); if (!cr) { fault('crest', what, 9, 'crest missing'); continue; }
    const f = fit([field(m.head.group, (o) => o === cr)], points(cr)); if (f.gap > FLOAT) fault('crest', what, f.gap, 'crest floats over the head'); else if (f.sunk > 0.9) fault('crest', what, f.sunk, 'crest buried');
  }
  // weapons: held at the hand, and not run through the body
  if (want('weapon')) for (const w of weapons) for (const ar of armsL) {
    const what = `${LN[idx]} ${w.id} in ${ar.id}`, m = tryFrame('weapon', what, { wl: w.id, wr: w.id, arms: ar.id }, idx); rec('weapon'); if (!m) continue;
    const body = bodyField(m, m.loadout.core + idx), a = m.arms[0], wp = points(a.weapon.group); if (!wp.length) continue;
    const arm = field(a.pivot, (o) => o === a.weapon.group), f = fit([arm], wp); if (f.gap > FLOAT) fault('weapon', what, f.gap, 'weapon not held by the hand');
    const s = fit([body], wp); if (s.sunk > 0.25) fault('weapon', what, s.sunk, 'weapon run through the body');
  }
  // war hardware, wear marks
  if (want('kit') && idx) for (const c of cores) { const what = `war kit ${c.id}`, m = tryFrame('kit', what, { core: c.id }, idx); rec('kit'); if (!m) continue; const g = m.torso.children.find((o) => o.name === 'warKit'); if (!g) continue; const f = fit([bodyField(m, c.id + idx)], points(g)); if (f.gap > FLOAT) fault('kit', what, f.gap, 'war hardware floats'); }
  if (want('wear')) for (const c of cores) {
    const what = `${LN[idx]} wear ${c.id}`, m = tryFrame('wear', what, { core: c.id }, idx); rec('wear'); if (!m) continue;
    m.setDamage(0.2); m.root.updateMatrixWorld(true); const body = bodyField(m, c.id + idx);
    (m.wear || []).forEach((g, i) => { const pts = points(g); if (!pts.length) return; const f = fit([body], pts); if (f.gap > FLOAT) fault('wear', what + ' stage' + i, f.gap, 'wear marks float off the surface'); else if (f.sunk > 0.97) fault('wear', what + ' stage' + i, f.sunk, 'wear marks buried'); });
  }
  // flair poles
  if (want('flair')) for (const fl of flairs) for (const c of cores) for (const bk of ['b_none', 'b_missile']) {
    const what = `${LN[idx]} ${fl.id} on ${c.id}${bk !== 'b_none' ? ' with pack' : ''}`, m = tryFrame('flair', what, { flair: fl.id, core: c.id, bl: bk }, idx); rec('flair'); if (!m || !m.flairG) continue;
    const fs = [bodyField(m, c.id + idx)]; for (const b of m.backs) if (b.group.children.length) fs.push(field(b.group)); for (const a of m.arms) fs.push(field(a.pauld));
    const f = fit(fs, points(m.flairG)); if (f.gap > FLOAT) fault('flair', what, f.gap, 'flair pole floats');
  }
  // worn hats on heads (measured against skull, neck collar, and torso)
  if (want('hat')) for (const ht of by('hat')) { if (ht.id === 'h_none') continue; for (const hd of (QUICK ? heads.slice(0, 6) : heads.slice(0, 12))) {
    const what = `${LN[idx]} ${ht.id} on ${hd.id}`, m = tryFrame('hat', what, { hat: ht.id, head: hd.id }, idx); rec('hat'); if (!m) continue;
    const hw = m.head.group.getObjectByName('headWear'); if (!hw) { fault('hat', what, 9, 'hat missing'); continue; }
    const fs = [field(m.head.group, (o) => o === hw), bodyField(m, m.loadout.core + idx)];
    for (const col of m.torso.children.filter((o) => o.name === 'neckCollar')) fs.push(field(col));
    const f = fit(fs, points(hw)); if (f.gap > FLOAT) fault('hat', what, f.gap, 'hat floats off the head'); else if (f.sunk > 0.85) fault('hat', what, f.sunk, 'hat buried in the head');
  } }
  // tails and mantles: each seats on every body (and, for the mantle, on the body with a pack fitted) without floating or being buried.
  // Each is measured against its own frame's hull, never a cached one: the war belt, the spine conduit and the cables fused into the
  // hull stop short of a tail's collar and a mantle's base, so a hull built without them has belt and conduit where the tail sits
  // (that hull, cached by the legs check, reported war tails on core_bao, core_walrus, core_berry and core_std as buried).
  if (want('tail')) for (const tl of by('tail')) { if (tl.id === 'tl_none') continue; for (const c of cores) {
    const what = `${LN[idx]} ${tl.id} on ${c.id}`, m = tryFrame('tail', what, { tail: tl.id, core: c.id }, idx); rec('tail'); if (!m) continue; if (!m.tail) { fault('tail', what, 9, 'tail missing'); continue; }
    const fs = [bodyField(m, null)]; for (const b of m.backs) if (b.group.children.length) fs.push(field(b.group));
    const f = fit(fs, points(m.tail.root)); if (f.gap > FLOAT) fault('tail', what, f.gap, 'tail floats off the hull'); else if (f.sunk > 0.6) fault('tail', what, f.sunk, 'tail buried in the hull');
  } }
  if (want('mantle')) for (const mt of by('mantle')) { if (mt.id === 'mt_none') continue; for (const c of cores) for (const bk of ['b_none', 'b_missile']) {
    const what = `${LN[idx]} ${mt.id} on ${c.id}${bk !== 'b_none' ? ' with pack' : ''}`, m = tryFrame('mantle', what, { mantle: mt.id, core: c.id, bl: bk, br: bk }, idx); rec('mantle'); if (!m) continue; if (!m.mantle) { fault('mantle', what, 9, 'mantle missing'); continue; }
    const fs = [bodyField(m, null)]; for (const b of m.backs) if (b.group.children.length) fs.push(field(b.group));
    const base = m.mantle.root.getObjectByName('mantleBase'), f = fit(fs, points(base || m.mantle.root)), all = fit(fs, points(m.mantle.root));
    if (f.gap > FLOAT) fault('mantle', what, f.gap, 'mantle floats off the hull'); else if (all.sunk > 0.6) fault('mantle', what, all.sunk, 'mantle buried in the hull');
  } }
  // cables (war layer): both ends of every cable sit on the part they plug into. Frames are wired "dry" (routed, nothing merged in),
  // so each end is measured against the bare part, not against its own socket. Every part is tried in several mixed builds
  // (K rounds, each pairing every body with a different head, arms, legs, pack and weapons), as the player's frame and as a held one.
  if (want('cable') && idx) {
    const K = QUICK ? 2 : 10, at = (list, i) => list[((i % list.length) + list.length) % list.length].id, v = new THREE.Vector3();
    const one = (what, lo, opts) => {
      rec('cable'); let m; WIRES.dry = true;
      try { Theme.idx = idx; setTiers({}); m = new Mech({ ...DEFAULT_LOADOUT, ...lo }, {}, opts); if (process.env.MT) m.time = +process.env.MT; for (let i = 0; i < 6; i++) m.update(1 / 60, REST); m.root.updateMatrixWorld(true); inv.copy(m.torso.matrixWorld).invert(); }
      catch (e) { fault('cable', what, 9, 'build error: ' + (e instanceof Error ? e.message : String(e)).slice(0, 60)); return; } finally { WIRES.dry = false; }
      const W = m.wires; if (!W || !W.mesh) { fault('cable', what, 9, 'frame has no wiring'); return; }
      results.cable.ends = (results.cable.ends || 0) + W.ends.length;
      const fields = new Map();
      for (const e of W.ends) {
        const d = wireNode(m, e.key); if (!d || !d.node) { fault('cable', what + ' ' + e.key, 9, 'cable end on a part that is not there'); continue; }
        let F = fields.get(e.key); if (!F) fields.set(e.key, (F = field(d.node, d.skip)));
        v.set(e.x, e.y, e.z).applyMatrix4(d.node.matrixWorld).applyMatrix4(inv);
        let gap = F.near(v.x, v.y, v.z); if (gap === Infinity) gap = F.P.length ? F.brute(v.x, v.y, v.z) : 9;
        if (!(results.cable.far >= gap)) results.cable.far = gap;
        if (gap > FLOAT) fault('cable', what + ' ' + e.key, gap, 'cable end off the surface');
      }
    };
    const mantlesC = by('mantle').filter((p) => p.id !== 'mt_none');
    for (let k = 0; k < K; k++) cores.forEach((c, i) => {
      const lo = { core: c.id, head: at(heads, i + k * 11), arms: at(armsL, i + k * 7), legs: at(legsL, i + k * 3), bl: k % 3 === 2 ? 'b_none' : at(backs, i + k * 5), br: k % 4 === 1 ? at(backs, i + k * 9) : 'b_none', wl: at(weapons, i + k * 13), wr: at(weapons, i + k * 17 + 5), mantle: k % 2 === 0 && mantlesC.length ? at(mantlesC, i + k * 3) : 'mt_none' };
      one(`war ${c.id} + ${lo.head} ${lo.arms} ${lo.legs} ${lo.bl} ${lo.wl}`, lo, {});
      if (k % 2 === 0) one(`war held ${c.id} + ${lo.head} ${lo.arms} ${lo.legs} ${lo.wl}`, lo, { sleeper: true, scale: 1 });
    });
  }
  // stowed pose (mech/stow.js): packed for a drop, no part may be pushed into another. Each arm with its weapon is measured against the
  // hull, the head, the packs and the other arm, deployed and then stowed; a fault is an arm buried deeper stowed than it is deployed.
  // The body must also stay above the ground on its folded legs. Parts are tried in rotating mixes, as for the cables.
  // The frame is packed the way a drop packs it (an Unfold at its start: weapons drawn right back, working hardware fitted), and every
  // frame carries a tail and a crest: folded, neither may come off the hull nor be pushed into it, and both must return on deploying.
  if (want('stow')) {
    const K = QUICK ? 1 : 4, at = (list, i) => list[((i % list.length) + list.length) % list.length].id;
    const tails = by('tail').filter((p) => p.id !== 'tl_none'), mantles = by('mantle').filter((p) => p.id !== 'mt_none');
    const tm = (m) => { // how the tail and the crest sit against the hull and the packs
      m.root.updateMatrixWorld(true); inv.copy(m.torso.matrixWorld).invert();
      const fs = [bodyField(m)]; for (const b of m.backs) if (b.group.children.length) fs.push(field(b.group));
      const one = (o) => { if (!o) return null; const P = points(o.root); if (!P.length) return null; const f = fit(fs, P); f.area = f.sunk * P.length / 3; f.all = P.length / 3; return f; }; // area: how much of it is buried, in sample points (a folded tail is drawn in shorter, so a share of it would not compare)
      return { tail: one(m.tail), mantle: one(m.mantle) };
    };
    const sunk = (m) => {
      m.root.updateMatrixWorld(true); inv.copy(m.torso.matrixWorld).invert();
      const body = bodyField(m), head = field(m.head.group), packs = m.backs.filter((b) => b.group.children.length).map((b) => field(b.group));
      const arms = m.arms.map((a) => points(a.pivot)), af = arms.map((P) => new Field(P));
      return m.arms.map((a, i) => ({ body: fit([body], arms[i]).sunk, head: fit([head], arms[i]).sunk, pack: packs.length ? fit(packs, arms[i]).sunk : 0, arm: fit([af[1 - i]], arms[i]).sunk }));
    };
    for (let k = 0; k < K; k++) cores.forEach((c, i) => {
      const lo = { core: c.id, head: at(heads, i + k * 11 + 3), arms: at(armsL, i + k * 7 + 1), legs: at(legsL, i + k * 3 + 2), bl: k % 3 === 2 ? 'b_none' : at(backs, i + k * 5), br: k % 2 === 1 ? at(backs, i + k * 9 + 4) : 'b_none', wl: at(weapons, i + k * 13), wr: at(weapons, i + k * 17 + 5), sl: k % 2 ? at(shoulders, i + k) : 'sh_none' };
      if (tails.length) lo.tail = at(tails, i + k * 5); if (mantles.length) lo.mantle = at(mantles, i + k * 3 + 1);
      const what = `${LN[idx]} ${c.id} + ${lo.head} ${lo.arms} ${lo.legs} ${lo.bl} ${lo.wl} ${lo.tail || ''} ${lo.mantle || ''}`; rec('stow');
      let m; try { Theme.idx = idx; setTiers({}); m = new Mech({ ...DEFAULT_LOADOUT, ...lo }, {}, {}); for (let j = 0; j < 6; j++) m.update(1 / 60, REST); } catch (e) { fault('stow', what, 9, 'build error: ' + (e instanceof Error ? e.message : String(e)).slice(0, 60)); return; }
      const rest = sunk(m), lowOf = () => { const rinv = new THREE.Matrix4().copy(m.root.matrixWorld).invert(), tr = collect(m.core.group, rinv); let l = Infinity; for (let j = 1; j < tr.length; j += 3) if (tr[j] < l) l = tr[j]; return l; }, low0 = lowOf();
      const tm0 = tm(m);
      new Unfold(m, 1); for (let j = 0; j < 40; j++) m.update(1 / 60, REST); // packed as a drop packs it, and held there (the unfold is never stepped)
      const st = sunk(m), tm1 = tm(m);
      for (const key of ['tail', 'mantle']) { const a = tm0[key], b = tm1[key]; if (!a || !b) continue; rec('stowtail');
        const more = (b.area - a.area) / a.all; // how much more of it is buried folded than deployed, as a share of the deployed part
        if (!(results.stowtail.deep >= more)) results.stowtail.deep = more;
        if (b.gap > FLOAT) fault('stowtail', what, b.gap, `folded ${key === 'tail' ? 'tail' : 'crest'} comes off the hull`);
        else if (more > STOW_TM) fault('stowtail', what, more,`folded ${key === 'tail' ? 'tail' : 'crest'} pushed into the hull or a pack`); }
      for (let s = 0; s < 2; s++) for (const key of ['body', 'head', 'pack', 'arm']) { const d = st[s][key] - rest[s][key]; if (!(results.stow.deep >= d)) results.stow.deep = d; if (d > STOW_TOL) fault('stow', what, d, `stowed arm pushed into the ${key === 'arm' ? 'other arm' : key}`); }
      // the hull stays off the ground on its folded legs
      { const low1 = lowOf(); if (!(results.stow.low <= low1)) results.stow.low = low1; if (low1 < -0.06 && low1 < low0 - 0.04) fault('stow', what, -low1, `stowed hull sinks into the ground (deployed ${low0.toFixed(2)}, lm ${m.stw.lm.toFixed(2)})`); }
      stowClear(m); for (let j = 0; j < 30; j++) m.update(1 / 60, REST);
      const again = sunk(m); for (let s = 0; s < 2; s++) if (Math.abs(again[s].body - rest[s].body) > 0.06 || Math.abs(again[s].head - rest[s].head) > 0.06 || m.stw) fault('stow', what, 1, 'frame does not return to its deployed pose');
      { const tm2 = tm(m); for (const key of ['tail', 'mantle']) if (tm0[key] && tm2[key] && (Math.abs(tm2[key].sunk - tm0[key].sunk) > 0.2 /* the hull breathes under them: a share of a small crest comes and goes */ || tm2[key].gap > Math.max(FLOAT, tm0[key].gap + 0.02))) fault('stowtail', what, 1, `${key === 'tail' ? 'tail' : 'crest'} does not return to its deployed pose`); }
      { let left = 0; m.root.traverse((o) => { if (o.userData.hpGear) left++; }); if (left) fault('stow', what, left, 'unfold hardware left on the frame'); }
    });
  }
}

// ---------- report ----------
let total = 0, bad = 0;
console.log('check      combos  faults  worst   most common');
for (const [k, r] of Object.entries(results)) {
  total += r.n; bad += r.faults.length;
  const why = {}; for (const f of r.faults) why[f.why] = (why[f.why] || 0) + 1;
  const top = Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([w, n]) => `${w} (${n})`).join('; ');
  console.log(k.padEnd(10), String(r.n).padStart(6), String(r.faults.length).padStart(7), r.worst.toFixed(2).padStart(6), ' ', top, r.before !== undefined ? '[without seating: ' + r.before + ' faults]' + (r.note || '') : '', r.ends !== undefined ? '[' + r.ends + ' cable ends measured, furthest ' + (r.far || 0).toFixed(3) + ' from its part, limit ' + FLOAT + ']' : '');
  if (VERBOSE) for (const f of r.faults.sort((a, b) => b.val - a.val)) console.log('   ', f.val.toFixed(3).padStart(6), f.why, '-', f.what);
  else for (const f of [...r.faults].sort((a, b) => b.val - a.val).slice(0, 4)) console.log('   ', f.val.toFixed(3).padStart(6), f.why, '-', f.what);
}
console.log(`${total} combinations, ${bad} faults, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
if (args.includes('--json')) { const fs = await import('node:fs'); fs.writeFileSync(new URL('./attachment-audit.json', import.meta.url), JSON.stringify(results)); }
process.exit(bad ? 1 : 0);
