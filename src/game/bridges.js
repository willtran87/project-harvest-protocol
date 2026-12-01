// @ts-check
// Bridges over water. Where a lane of the footprint crosses open water the land strip is taken away and a span is built in its
// place: a raised deck on piers that boats can pass under. The footprint itself (and so collision and path-finding) is unchanged;
// only the height under your feet and what is drawn differ. Also plans the boat lanes that run under the spans.
//   span: { ax, az, bx, bz, ux, uz, L, w, type, H, R, s0, s1, tc, redundant, open, gone, hp }
//   types: arch (stone), truss (iron), rope (plank footbridge, can be brought down), draw (bascule, lifts on a timer),
//          causeway (a long pier on stilts with a hump for boats), pontoon (floats low on the water)
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';

const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * u));
const hsh = (a, b) => ((Math.imul(a + 31, 2654435761) ^ Math.imul(b + 17, 40503)) >>> 0);
export const BRIDGE = { drawDown: [42, 58], drawWarn: 4, drawUp: 11, ropeHp: 900, deck: 0.36 };

export function planBridges(SHP, o) {
  const { half, seed, WL, sdL, rimWater, escort } = o;
  const spans = (SHP.spans || []).map((s, i) => ({ ...s, i, type: 'arch', H: 1.4, R: 6, s0: 0, s1: s.L, tc: s.L / 2, open: true, gone: false, hp: BRIDGE.ropeHp, cross: [] }));
  const BR = /** @type {any} */ ({ spans, lanes: /** @type {any[]} */ ([]), WL, blockers: /** @type {any[]} */ ([]), time: 0 });
  const loc = (s, x, z) => { const dx = x - s.ax, dz = z - s.az; return [dx * s.ux + dz * s.uz, dx * s.uz - dz * s.ux]; };
  BR.near = (x, z, pad = 0) => { for (const s of spans) { const [t, c] = loc(s, x, z); if (t > -pad && t < s.L + pad && Math.abs(c) < s.w + pad) return s; } return null; };
  BR.at = (x, z) => { for (const s of spans) { const [t, c] = loc(s, x, z); if (t >= 0 && t <= s.L && Math.abs(c) < s.w + 0.6) return s; } return null; };
  if (!spans.length) { BR.heightAt = () => 0; BR.build = () => {}; BR.attach = () => {}; BR.update = () => {}; BR.blast = () => {}; BR.dispose = () => {}; planLanes(); return BR; }

  // ---- which pieces of land each span joins, so a span is only ever closed when another way round stays open ----
  const G = 3, N = Math.ceil((2 * half) / G) + 2, lab = new Int16Array(N * N).fill(-1);
  const gi = (x, z) => { const i = Math.floor((x + half) / G) + 1, j = Math.floor((z + half) / G) + 1; return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  let nc = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (lab[j * N + i] !== -1 || sdL((i - 1 + 0.5) * G - half, (j - 1 + 0.5) * G - half) < 0.6) continue;
    const st = [j * N + i]; lab[j * N + i] = nc;
    while (st.length) { const c = /** @type {number} */ (st.pop()), ci = c % N, cj = (c / N) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const k = nj * N + ni; if (lab[k] !== -1 || sdL((ni - 1 + 0.5) * G - half, (nj - 1 + 0.5) * G - half) < 0.6) continue; lab[k] = nc; st.push(k); } }
    nc++;
  }
  const landAt = (x, z) => { for (let r = 0; r < 4; r++) for (const [ox, oz] of [[0, 0], [G, 0], [-G, 0], [0, G], [0, -G]]) { const k = gi(x + ox * r, z + oz * r); if (k >= 0 && lab[k] >= 0) return lab[k]; } return -1; };
  for (const s of spans) { s.ca = landAt(s.ax - s.ux * 3, s.az - s.uz * 3); s.cb = landAt(s.bx + s.ux * 3, s.bz + s.uz * 3); }
  const joined = (skip) => { // are the two ends of span `skip` still joined when it (and everything already closed) is out?
    const seen = new Set([skip.ca]), q = [skip.ca];
    while (q.length) { const c = q.pop(); for (const s of spans) { if (s === skip || !s.open || s.gone) continue; const n = s.ca === c ? s.cb : s.cb === c ? s.ca : -2; if (n >= 0 && !seen.has(n)) { seen.add(n); q.push(n); } } }
    return skip.ca >= 0 && seen.has(skip.cb);
  };
  BR.joined = joined;
  for (const s of spans) s.redundant = s.ca !== s.cb && joined(s);

  // ---- boat lanes: loops of open water, preferring ones that pass under spans ----
  function planLanes() {
    if (SHP.edge !== 'water') return;
    const lim = rimWater ? half + 26 : half - 3, cands = [];
    for (const [cu, cv] of [[0, 0], [0.33, 0], [-0.33, 0], [0, 0.33], [0, -0.33], [0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]]) for (let ru = 0.14; ru <= 1.22; ru += 0.04) {
      const cx = cu * half, cz = cv * half, r = ru * half, n = Math.max(24, Math.round((r * 6.283) / 3)); let ok = true; const pts = [], cross = [];
      for (let k = 0; k < n && ok; k++) {
        const a = (k / n) * 6.283, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (Math.max(Math.abs(x), Math.abs(z)) > lim || sdL(x, z) > -3.6) { ok = false; break; }
        const s = BR.near(x, z, 0); if (s) { const t = loc(s, x, z)[0]; if (t < 6.5 || t > s.L - 6.5) { ok = false; break; } if (!cross.some((c) => c.s === s)) cross.push({ s, t }); }
        pts.push([x, z]);
      }
      if (ok) cands.push({ pts, cross, r, cx, cz });
    }
    cands.sort((a, b) => b.cross.length - a.cross.length || b.r - a.r);
    for (const c of cands) {
      if (BR.lanes.length >= 2) break;
      if (BR.lanes.some((l) => Math.hypot(l.cx - c.cx, l.cz - c.cz) < 0.2 * half && Math.abs(l.r - c.r) < 0.2 * half)) continue;
      if (c.cross.some((x) => x.s.cross.length)) continue; // one lane under each span
      for (const x of c.cross) x.s.cross.push(x.t);
      BR.lanes.push({ pts: c.pts, closed: true, y: WL, clearance: 9, cx: c.cx, cz: c.cz, r: c.r, under: c.cross.map((x) => x.s.i) });
    }
    // no ring of open water inside the level (piers, a crescent): where the level stands in open water, boats pass round the outside
    if (!BR.lanes.length && rimWater) {
      const q = half + 15, rc = 22, pts = []; let ok = true;
      const arc = (cx, cz, a0) => { for (let k = 0; k <= 6; k++) { const a = a0 + (k / 6) * 1.5708; pts.push([cx + Math.cos(a) * rc, cz + Math.sin(a) * rc]); } };
      const line = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 4); for (let k = 1; k < n; k++) pts.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]); };
      arc(q - rc, q - rc, 0); line(q - rc, q, -q + rc, q); arc(-q + rc, q - rc, 1.5708); line(-q, q - rc, -q, -q + rc); arc(-q + rc, -q + rc, 3.1416); line(-q + rc, -q, q - rc, -q); arc(q - rc, -q + rc, 4.7124); line(q, -q + rc, q, q - rc);
      for (const [x, z] of pts) if (sdL(x, z) > -3.6 || BR.near(x, z, 2)) { ok = false; break; }
      if (ok) BR.lanes.push({ pts, closed: true, y: WL, clearance: 9, cx: 0, cz: 0, r: q, under: [] });
    }
  }
  planLanes();

  // ---- what each span is ----
  const kind = SHP.kind, canDraw = !escort && (kind === 'islands' || kind === 'lake' || kind === 'ringroad');
  let draw = 0, rope = 0, pont = 0;
  spans.forEach((s, i) => {
    const h = hsh(seed, i);
    s.tc = s.cross.length ? s.cross[0] : s.L / 2;
    if (s.L > 44) { s.type = 'causeway'; if (!s.cross.length && s.redundant && !pont && h % 2 === 0) { s.type = 'pontoon'; pont++; } }
    else if (s.redundant && canDraw && !draw && s.L >= 20) { s.type = 'draw'; draw++; }
    else if (s.redundant && !rope) { s.type = 'rope'; rope++; }
    else s.type = h % 2 ? 'truss' : 'arch';
    s.H = { arch: 1.5, truss: 1.25, rope: 1.0, draw: 1.3, causeway: 1.35, pontoon: -0.75 }[s.type];
    s.R = Math.min(s.type === 'pontoon' ? 5 : 7, s.L * 0.4);
    if (s.type === 'causeway') { s.s0 = Math.max(0, s.tc - 10); s.s1 = Math.min(s.L, s.tc + 10); s.R = Math.min(6, (s.s1 - s.s0) * 0.4); }
    if (s.type === 'draw') { s.leaf = Math.max(3, Math.min(5, (s.L - 2 * s.R) / 2)); s.tc = Math.min(Math.max(s.tc, s.R + s.leaf), s.L - s.R - s.leaf); s.state = 'down'; s.T = BRIDGE.drawDown[0] + (h % 16); s.ang = 0; }
  });
  const yAt = (s, t) => s.H * ease(Math.min(t - s.s0, s.s1 - t) / s.R);
  BR.yAt = yAt;
  for (const l of BR.lanes) for (const i of l.under) { const s = spans[i]; l.clearance = Math.min(l.clearance, yAt(s, s.tc) - BRIDGE.deck - WL); }
  BR.heightAt = (x, z) => {
    let y = 0, neg = 0;
    for (const s of spans) { if (s.gone) continue; const [t, c] = loc(s, x, z); if (t < 0 || t > s.L || Math.abs(c) > s.w + 0.8) continue; const v = yAt(s, t); if (v > y) y = v; else if (v < neg) neg = v; }
    return y > 0 ? y : neg;
  };

  // ---- geometry ----
  let leaves = [], ropes = [], covers = [], world = null, scn = null;
  BR.attach = (W) => { world = W; };
  BR.build = (eb, P, scene, W) => { // W here: { obstacles, plan } (the world object does not exist yet)
    scn = scene;
    const horror = Theme.idx === 1;
    const C = horror
      ? { stone: P.stoneD, stoneL: P.metalD, iron: P.metalD, ironL: P.accent, wood: 0x2a2c32, woodD: 0x16181c, rope: 0x4a4a40, lamp: P.glow, shade: 0x06100e, trim: P.accent }
      : { stone: 0xb8b0a4, stoneL: 0xd8d0c2, iron: 0x3f6a78, ironL: 0xd8442f, wood: 0xb07a48, woodD: 0x7a5232, rope: 0xd8c8a0, lamp: 0xffe6a0, shade: 0x3a7f96, trim: P.cloth1 };
    const lamp = (b, x, y, z) => { b.box(C.iron, 0.12, 1.9, 0.12, x, y + 0.95, z); if (horror) b.gbox(C.lamp, 2.2, 0.24, 0.2, 0.24, x, y + 2.0, z); else b.gball(C.lamp, 1.5, 0.2, 0, x, y + 2.05, z); };
    for (const s of spans) {
      const yaw = Math.atan2(s.ux, s.uz), wd = 2 * s.w + 0.9, D = BRIDGE.deck, ty = s.type;
      const own = ty === 'rope' ? new Builder(P) : null, b = own || eb; // a rope bridge is its own mesh so it can come down
      const P3 = (t, c = 0) => [s.ax + s.ux * t + s.uz * c, s.az + s.uz * t - s.ux * c];
      const seg = ty === 'rope' || ty === 'causeway' || ty === 'pontoon' ? 1.0 : 2.0, plank = seg === 1.0;
      const nS = Math.max(2, Math.round(s.L / seg)), ds = s.L / nS;
      const skipLeaf = (t) => ty === 'draw' && Math.abs(t - s.tc) < s.leaf;
      for (let k = 0; k < nS; k++) {
        const t0 = k * ds, t1 = t0 + ds, tm = (t0 + t1) / 2; if (skipLeaf(tm)) continue;
        const y0 = yAt(s, t0), y1 = yAt(s, t1), ym = (y0 + y1) / 2, pitch = -Math.atan2(y1 - y0, ds), sl = Math.hypot(ds, y1 - y0), [mx, mz] = P3(tm);
        b.at(mx, 0, mz, yaw);
        b.box(plank ? (k % 3 === 1 ? C.woodD : C.wood) : ty === 'arch' ? C.stoneL : C.woodD, wd, plank ? 0.2 : D, plank ? sl - 0.14 : sl + 0.05, 0, ym - (plank ? 0.1 : D / 2), 0, pitch, 0, 0);
        if (plank) { for (const c of [-s.w * 0.6, 0, s.w * 0.6]) b.box(C.woodD, 0.26, 0.22, sl + 0.05, c, ym - 0.3, 0, pitch, 0, 0); }
        // the sides
        for (const sd of [-1, 1]) {
          const c = sd * (s.w + 0.28);
          if (ty === 'arch') { b.box(C.stone, 0.42, 0.85, sl + 0.05, c, ym + 0.42, 0, pitch, 0, 0); b.box(C.stoneL, 0.56, 0.12, sl + 0.05, c, ym + 0.9, 0, pitch, 0, 0); b.box(C.stone, 0.3, 0.9, sl + 0.05, c, ym - D - 0.3, 0, pitch, 0, 0); }
          else if (ty === 'truss' || ty === 'draw') {
            b.box(C.iron, 0.3, 0.5, sl + 0.05, c, ym - 0.1, 0, pitch, 0, 0); b.box(C.iron, 0.16, 0.16, sl + 0.05, c, ym + 2.1, 0, pitch, 0, 0); b.box(C.ironL, 0.1, 0.1, sl + 0.05, c, ym + 1.0, 0, pitch, 0, 0);
            b.box(C.iron, 0.14, 2.1, 0.14, c, y0 + 1.05, -ds / 2); b.box(C.iron, 0.1, Math.hypot(2.0, ds), 0.1, c, ym + 1.05, 0, (k % 2 ? 1 : -1) * Math.atan2(ds, 2.0), 0, 0);
          } else { // rope, causeway, pontoon: posts and a rail
            if (k % 3 === 0) b.box(C.woodD, 0.16, 1.15, 0.16, c, y0 + 0.5, -ds / 2);
            b.box(C.rope, 0.07, 0.07, sl + 0.02, c, ym + 1.0 - (ty === 'rope' ? 0.16 * Math.sin((k % 3) * 1.05 + 0.5) : 0), 0, pitch, 0, 0);
            if (ty !== 'rope') b.box(C.rope, 0.06, 0.06, sl + 0.02, c, ym + 0.55, 0, pitch, 0, 0);
          }
        }
        // what holds it up
        const pier = ty === 'arch' ? 9 : ty === 'truss' || ty === 'draw' ? 8 : 4, pk = Math.round(pier / ds), clearOf = s.cross.every((tc) => Math.abs(tm - tc) > 3.4) && !(ty === 'draw' && Math.abs(tm - s.tc) < s.leaf + 1);
        if (ty === 'pontoon') { if (k % 3 === 1) for (const c of [-s.w * 0.6, s.w * 0.6]) b.cyl(horror ? P.accent : 0x4a8ab0, 0.55, 0.55, 2.2, 8, c, WL + 0.2, 0, 0, 0, Math.PI / 2); }
        else if (k % pk === (pk >> 1) && clearOf && tm > 2.5 && tm < s.L - 2.5) {
          if (ty === 'arch') { b.box(C.stone, wd - 0.6, ym - WL + 0.9, 1.7, 0, (ym + WL) / 2 - 0.6, 0); b.box(C.stoneL, wd - 0.2, 0.5, 2.3, 0, ym - D - 0.45, 0); b.box(C.stone, wd - 0.2, 0.7, 2.4, 0, WL + 0.2, 0); }
          else { for (const c of [-s.w + 0.5, s.w - 0.5]) { b.box(ty === 'causeway' ? C.woodD : C.iron, 0.42, ym - WL + 1.0, 0.42, c, (ym + WL) / 2 - 0.6, 0); if (ty !== 'causeway') b.box(C.stone, 1.1, 0.8, 1.1, c, WL + 0.25, 0); } b.box(ty === 'causeway' ? C.woodD : C.iron, wd - 1.0, 0.2, 0.22, 0, ym - D - 0.5, 0); if (ty === 'causeway') b.box(C.woodD, 0.14, Math.hypot(wd - 1.4, 1.6), 0.14, 0, ym - 1.4, 0, 0, 0, Math.atan2(wd - 1.4, 1.6)); }
        }
        // bunting or cable slung along the outside, and lamps
        if (k % 2 === 0 && ty !== 'pontoon') { const c = (k % 4 ? 1 : -1) * (s.w + 0.62); if (horror) b.box(C.rope, 0.08, 0.08, sl * 2, c, ym - 0.7 - 0.25 * Math.sin(k), 0, pitch, 0, 0); else b.cone([P.cloth1, P.cloth3, P.food3, P.cloth2][k % 4], 0.2, 0.4, 3, c, ym - 0.2, 0, Math.PI, 0, 0); }
        if ((k === 0 || k === nS - 1 || k === (nS >> 1)) && ty !== 'draw') {
          const lc = (k === (nS >> 1) ? -1 : 1) * (s.w + 0.3), ly = ty === 'arch' ? ym + 0.9 : ym;
          if (own) lamp(b, lc, ly, 0);
          else {
            const lx = mx + Math.cos(yaw) * lc, lz = mz - Math.sin(yaw) * lc, lpb = new Builder(P);
            lamp(lpb, 0, 0, 0);
            const lm = lpb.build(); lm.position.set(lx, ly, lz); lm.userData.keepOutside = true; scene.add(lm); covers.push(lm);
            W.obstacles.push({ x: lx, z: lz, hx: 0.2, hz: 0.2, h: 2.15, y0: Math.max(0, ly), alive: true, hp: 65, hp0: 65, edge: true, post: true, _adopted: true, mesh: lm, sparks: horror, colors: [C.iron, C.lamp], scrap: 1, kind: 'dlantern', span: s });
          }
        }
      }
      // the shade under the span, lying on the water
      { const [mx, mz] = P3(s.L / 2); eb.at(mx, 0, mz, yaw); eb.box(C.shade, wd + 0.6, 0.02, s.L - 1.5, 0, WL + 0.03, 0); }
      // abutments: the bank under each end
      for (const [t, sg] of [[0, -1], [s.L, 1]]) { const [x, z] = P3(t + sg * 0.5); eb.at(x, 0, z, yaw); eb.box(C.stone, wd + 0.8, -WL + 1.0, 1.6, 0, WL / 2 - 0.45, 0); eb.box(C.stoneL, wd + 1.0, 0.14, 1.9, 0, 0.0, 0); }
      // bridgehead pylons: solid cover either side of each mouth
      for (const [t, sg] of [[-2.6, -1], [s.L + 2.6, 1]]) for (const sd of [-1, 1]) {
        const [x, z] = P3(t, sd * (s.w + 2.3));
        if (o.sdf(x, z) < 1.8 || SHP.corridor(x, z, 1.4) || (W.plan && W.plan.blocks(x, z, 1.5))) continue;
        eb.at(x, 0, z, yaw); eb.box(C.stone, 1.5, 2.6, 1.5, 0, 1.3, 0); eb.box(C.stoneL, 1.8, 0.3, 1.8, 0, 2.75, 0); eb.box(C.trim, 1.56, 0.3, 1.56, 0, 2.0, 0); lamp(eb, 0, 2.9, 0);
        W.obstacles.push({ x, z, hx: 0.8, hz: 0.8, h: 3, alive: true, sturdy: true, edge: true, kind: 'pylon' });
      }
      // cover on the span itself: crate stacks (sandbag blocks in the war layer) set alternately against the two rails, so a long crossing
      // is not a bare shooting gallery. They stand hard against the sides (the middle keeps well over a route's width), never on a lifting
      // leaf, and are part of the span's own mesh (a rope bridge takes its cover down with it).
      if (s.L >= 24 && s.w >= 4.85) { // (narrower than that and 6 clear could not be kept: 2 x (w - 1.3 deep - half a route cell))
        const big = s.w >= 8, ca = big ? 1.3 : 0.6, la = big ? 1.6 : 1.4; s.cover = []; // (1.2 deep on an ordinary span: enough to shield a frame hugging the rail from fire along the span, and the way down the middle keeps over 6)
        for (let t = 6.5, n = hsh(seed + 5, s.i) & 1; t <= s.L - 6.5; t += big ? 8 : 9.5, n++) {
          if (ty === 'draw' && Math.abs(t - s.tc) < s.leaf + 2.8) continue;
          const sd = n % 2 ? 1 : -1, c = sd * (s.w - ca - 0.1), [x, z] = P3(t, c), y = yAt(s, t), pitch = -Math.atan2(yAt(s, t + 0.6) - yAt(s, t - 0.6), 1.2);
          const cb = new Builder(P); cb.at(0, 0, 0, yaw);
          if (horror) { for (let r = 0; r < 3; r++) cb.box(r % 2 ? 0x6a6454 : 0x8a826c, ca * 2 - r * 0.16, 0.46, la * 2 - 0.1 - r * 0.2, 0, y + 0.23 + r * 0.44, 0, pitch, 0, 0); cb.box(0x5d6676, 0.12, 1.5, la * 2 - 0.3, -sd * (ca - 0.1), y + 0.75, 0, pitch, 0, 0); for (let q = -1; q <= 1; q++) cb.box(q ? 0xe9b22a : 0x15171b, 0.14, 0.3, (la * 2 - 0.3) / 3, -sd * ca, y + 1.3, q * (la * 2 - 0.3) / 3, pitch, 0, 0); cb.gbox(P.glow, 2.2, 0.16, 0.16, la * 1.2, 0, y + 1.42, 0); }
          else { cb.box(C.wood, ca * 2, 0.95, la * 1.15, 0, y + 0.48, -la * 0.4, pitch, 0, 0); cb.box(C.woodD, ca * 2 + 0.06, 0.12, la * 1.15 + 0.06, 0, y + 0.5, -la * 0.4, pitch, 0, 0); cb.box(C.trim, ca * 1.5, 0.6, la * 0.8, 0, y + 1.25, -la * 0.45, pitch, n * 0.4, 0); cb.cyl(C.woodD, Math.min(0.55, ca * 0.9), Math.min(0.55, ca * 0.9), 1.25, 9, 0, y + 0.62, la * 0.6); cb.cyl(C.ironL, Math.min(0.57, ca * 0.92), Math.min(0.57, ca * 0.92), 0.12, 9, 0, y + 0.9, la * 0.6); }
          const cm = cb.build(); cm.position.set(x, 0, z); cm.userData.keepOutside = true; scene.add(cm); covers.push(cm);
          const ax = Math.abs(s.uz) * ca + Math.abs(s.ux) * la, az = Math.abs(s.ux) * ca + Math.abs(s.uz) * la, diag = Math.abs(s.ux) > 0.2 && Math.abs(s.uz) > 0.2;
          const ob = { x, z, hx: diag ? ca * 0.9 : ax, hz: diag ? ca * 0.9 : az, h: 1.5, y0: Math.max(0, y), alive: true, hp: 200, hp0: 200, sturdy: true, edge: true, _adopted: true, mesh: cm, colors: horror ? [0x8a826c, 0x5d6676] : [C.wood, C.woodD, C.trim], scrap: 3, kind: 'bridgecover', span: s }; // (edge: the deck is wider than the footprint's wobbling line)
          W.obstacles.push(ob); s.cover.push(ob);
        }
      }
      if (own) { const m = own.build(); m.userData.keepOutside = true; scene.add(m); s.mesh = m; ropes.push(m); }
      if (ty === 'draw') {
        for (const sg of [-1, 1]) {
          const lb = new Builder(P), Lf = s.leaf, yv = yAt(s, s.tc);
          lb.box(C.woodD, wd, D, Lf, 0, -D / 2, sg * -Lf / 2); for (const c of [-1, 1]) { lb.box(C.iron, 0.3, 0.5, Lf, c * (s.w + 0.28), -0.1, sg * -Lf / 2); lb.box(C.ironL, 0.12, 0.12, Lf, c * (s.w + 0.28), 1.0, sg * -Lf / 2); for (let q = 0; q <= 2; q++) lb.box(C.iron, 0.12, 1.0, 0.12, c * (s.w + 0.28), 0.5, sg * -(Lf * q) / 2); }
          for (let q = 0; q < 4; q++) lb.box(q % 2 ? 0xf2c14e : 0x22242a, wd / 4, 0.03, 0.5, -wd * 0.375 + q * wd / 4, 0.02, sg * -(Lf - 0.3));
          const m = lb.build(), piv = new THREE.Group(), [px, pz] = P3(s.tc + sg * Lf);
          piv.position.set(px, yv, pz); piv.rotation.order = 'YXZ'; piv.rotation.y = yaw; piv.add(m); piv.userData.keepOutside = true; piv.userData.sg = sg; scene.add(piv); leaves.push({ s, piv, sg });
          // the towers the leaves hinge on
          eb.at(px, 0, pz, yaw); for (const c of [-1, 1]) { eb.box(C.stone, 1.2, yv - WL + 3.6, 1.2, c * (s.w + 0.9), (yv + WL) / 2 + 1.2, 0); eb.box(C.ironL, 1.4, 0.3, 1.4, c * (s.w + 0.9), yv + 3.2, 0); if (horror) eb.gbox(P.glow2 || P.glow, 2.4, 0.3, 0.3, 0.3, c * (s.w + 0.9), yv + 3.6, 0); else eb.gball(0xff5a4a, 1.6, 0.26, 0, c * (s.w + 0.9), yv + 3.65, 0); }
        }
      }
    }
    eb.at(0, 0, 0, 0);
  };

  // ---- closing and opening a span ----
  const block = (s, on, t0, t1) => {
    if (on) { for (const t of [t0, t1]) for (let c = -s.w - 0.5; c <= s.w + 0.5; c += 2.2) { const ob = { x: s.ax + s.ux * t + s.uz * c, z: s.az + s.uz * t - s.ux * c, hx: 1.25, hz: 1.25, h: 5, alive: true, sturdy: true, edge: true, gate: true, kind: 'gap', span: s }; world.obstacles.push(ob); BR.blockers.push(ob); } }
    else for (const ob of BR.blockers) if (ob.span === s) ob.alive = false;
    BR.blockers = BR.blockers.filter((b) => b.alive);
    if (!on) for (let i = world.obstacles.length - 1; i >= 0; i--) if (world.obstacles[i].kind === 'gap' && !world.obstacles[i].alive) world.obstacles.splice(i, 1);
    world.navDirty();
  };
  // Non-boss ground vehicles caught on a span when it drops or lifts plunge into the canal instead of snapping ashore.
  const dunkVehicles = (s, game, t0, t1) => {
    if (!game) return;
    const hlist = (game.hveh && game.hveh.list) || [];
    for (const v of hlist) {
      if (!v || !v.alive || (v.def && v.def.fly) || v.centre || v.isBoss) continue;
      const [t, c] = loc(s, v.x, v.z);
      if (t <= t0 || t >= t1 || Math.abs(c) > s.w + 1.2) continue;
      const bankT = t - t0 < t1 - t ? -2.8 : s.L + 2.8, bx = s.ax + s.ux * bankT, bz = s.az + s.uz * bankT;
      if (world && world.splash) world.splash(v.x, v.z, 2.8);
      if (game.fx && game.fx.ring) game.fx.ring(v.x, v.z, 0.5, 4.2, 0.45, game.horror ? 0x3aff9a : 0xbfefff, 2.2, (WL ?? -1.8) + 0.12);
      if (game.floatText) game.floatText(v.x, 3.8, v.z, ['Splash! Straight in the drink!', 'SPAN DROPPED // VEHICLE SUNK'][Theme.idx], 'good');
      v._dunked = true; v._dunkBank = { x: bx, z: bz }; v.hp = 0; v.die();
    }
    const cars = (game.vehMissions && game.vehMissions.amb && game.vehMissions.amb.cars) || [];
    for (const car of cars) {
      if (!car || !car.alive || car._gone) continue;
      const [t, c] = loc(s, car.x, car.z);
      if (t <= t0 || t >= t1 || Math.abs(c) > s.w + 1.2) continue;
      const ox = car.x, oz = car.z, bankT = t - t0 < t1 - t ? -2.8 : s.L + 2.8;
      if (world && world.splash) world.splash(ox, oz, 2.6);
      if (game.fx && game.fx.ring) game.fx.ring(ox, oz, 0.4, 3.8, 0.4, game.horror ? 0x3aff9a : 0xbfefff, 2.0, (WL ?? -1.8) + 0.12);
      if (game.floatText) game.floatText(ox, 3.8, oz, ['Splash! Cart in the canal!', 'CONVOY VEHICLE SUNK'][Theme.idx], 'good');
      car.x = s.ax + s.ux * bankT; car.z = s.az + s.uz * bankT;
      car._dunked = true; car.damage(999999);
    }
  };
  // `pen`: the sweep that keeps a closed gap empty (see BR.update). It only takes what is strictly between the two rows of blockers,
  // leaves flyers and anything in the air alone, and reaches a little wider than the deck.
  const shove = (s, game, t0, t1, hurt, pen) => {
    const list = [game.player, ...(game.enemies || []), ...((game.allies && game.allies.list) || [])];
    for (const e of list) { if (!e || e.alive === false) continue; if (pen && ((e.def && e.def.fly) || (e.y || 0) > 0.6 || e.riding)) continue; const [t, c] = loc(s, e.x, e.z); const m = pen ? 0 : 1.6; if (t <= t0 - m || t >= t1 + m || Math.abs(c) > s.w + (pen ? 2.5 : 1)) continue; const to = t - t0 < t1 - t ? t0 - 2.6 : t1 + 2.6; e.x = s.ax + s.ux * to + s.uz * c * 0.6; e.z = s.az + s.uz * to - s.ux * c * 0.6; if (e.vx !== undefined) { e.vx = 0; e.vz = 0; } if (hurt && e === game.player && e.takeDamage) e.takeDamage(hurt); }
  };
  BR.update = (dt, game) => {
    BR.time += dt;
    // A closed gap must stay empty. The land strip is still there under a span that has dropped or lifted, and the blockers only stand at
    // its two ends, so anything that gets in afterwards (a jump, a hook's pull, a knock, a landing pod) was penned between them: for good
    // on a rope bridge that is gone. Four times a second whatever is standing in a closed gap is put ashore at the nearer end.
    BR.penT = (BR.penT || 0) - dt;
    if (BR.penT <= 0 && game) { BR.penT = 0.25; for (const s of spans) { if (s.gone) shove(s, game, 0.4, s.L - 0.4, 0, true); else if (s.type === 'draw' && s.state === 'up') shove(s, game, s.tc - s.leaf - 0.4, s.tc + s.leaf + 0.4, 0, true); } }
    for (const lf of leaves) {
      const s = lf.s; if (lf.sg < 0) { // one clock per bridge
        s.T -= dt;
        if (s.state === 'down' && s.T <= 0) { s.open = false; const ok = joined(s); s.open = true; if (ok) { s.state = 'warn'; s.T = BRIDGE.drawWarn; if (game && game.floatText) game.floatText(s.ax + s.ux * s.tc, 4.5, s.az + s.uz * s.tc, ['Bridge going up!', 'SPAN RAISING'][Theme.idx], Theme.idx ? 'grim' : 'cozy'); if (game && game.audio) game.audio.play('rumble', { vol: 0.35 }); } else s.T = 20; }
        else if (s.state === 'warn' && s.T <= 0) { s.state = 'up'; s.T = BRIDGE.drawUp; s.open = false; block(s, true, s.tc - s.leaf - 0.4, s.tc + s.leaf + 0.4); if (game) { dunkVehicles(s, game, s.tc - s.leaf, s.tc + s.leaf); shove(s, game, s.tc - s.leaf, s.tc + s.leaf, 0); } }
        else if (s.state === 'up' && s.T <= 0) { s.state = 'lower'; s.T = 2.2; }
        else if (s.state === 'lower' && s.T <= 0) { s.state = 'down'; s.T = BRIDGE.drawDown[0] + Math.random() * (BRIDGE.drawDown[1] - BRIDGE.drawDown[0]); s.open = true; block(s, false); }
        const want = s.state === 'up' ? 1.12 : 0; s.ang += (want - s.ang) * Math.min(1, dt * 1.6);
      }
      lf.piv.rotation.x = lf.sg * s.ang;
      if (s.state === 'warn') lf.piv.position.y = yAt(s, s.tc) + Math.sin(BR.time * 30) * 0.02;
    }
  };
  // heavy blasts wear a rope bridge down; it drops when another way round is open
  BR.blast = (x, z, r, dmg, game) => {
    for (const s of spans) {
      if (s.type !== 'rope' || s.gone || !s.mesh) continue;
      const [t, c] = loc(s, x, z); if (t < -r || t > s.L + r || Math.abs(c) > s.w + r) continue;
      s.hp -= dmg; if (s.hp > 0) continue;
      s.open = false; if (!s.redundant || !joined(s)) { s.open = true; s.hp = 1; continue; }
      s.gone = true; s.mesh.visible = false; for (const o of s.cover || []) { o.alive = false; if (o.mesh) o.mesh.visible = false; } block(s, true, 0.4, s.L - 0.4); if (game) { dunkVehicles(s, game, 0, s.L); shove(s, game, 0, s.L, 30); }
      if (world.splash) for (let q = 1; q < 6; q++) world.splash(s.ax + s.ux * s.L * q / 6, s.az + s.uz * s.L * q / 6, 2.2);
      if (game && game.floatText) game.floatText(s.ax + s.ux * s.L / 2, 3.5, s.az + s.uz * s.L / 2, ['The bridge is out!', 'SPAN DOWN'][Theme.idx], Theme.idx ? 'grim' : 'cozy');
    }
  };
  BR.dispose = () => { for (const m of ropes) { m.traverse((q) => q.geometry && q.geometry.dispose()); if (scn) scn.remove(m); } for (const m of covers) if (m.parent) { m.traverse((q) => q.geometry && q.geometry.dispose()); scn.remove(m); } for (const l of leaves) { l.piv.traverse((q) => q.geometry && q.geometry.dispose()); if (scn) scn.remove(l.piv); } leaves = []; ropes = []; covers = []; };
  return BR;
}
