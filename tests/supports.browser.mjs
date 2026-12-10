// @ts-check
// Nothing is left hanging in the air. On a few missions, in both layers, everything that holds something else up is destroyed
// (the pillars of an arch, the posts of a footbridge and of the walk-on bridge, the walls under a roof, the poles of a line of
// bunting) and the level is then looked at as drawn: every triangle on screen is put into a grid of 0.3 cells, the grid is
// flooded from the ground, and whatever the flood does not reach is hanging. It fails if anything hangs that did not hang
// before, if a piece that lost its supports is still up, if the walk-on bridge leaves a floor (or hurts whoever rode it down),
// or if the level's own layout check (__hp.layout) reports a fault it did not report before.
//   npm run build && node tests/supports.browser.mjs [--dir=dist] [--missions=m4,m7] [--layers=cozy,horror] [--all]
//   --all: destroy every destructible thing, not only the supports (slow: about two minutes a mission; the long suite)
import { open, serve } from './lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const site = await serve(arg('dir', 'dist'));
const MISSIONS = arg('missions', 'm4,m7').split(','), LAYERS = arg('layers', 'cozy,horror').split(','), ALL = process.argv.includes('--all');
let failed = 0;
const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) failed++; };

// ---- runs in the page
function install() {
  const CELL = 0.3, Y0 = -1.2, Y1 = 16, T = /** @type {any} */ ((/** @type {any} */ (window)).__sup = {});
  const B = () => window.__hp.app.battle;
  T.run = (n) => { const a = window.__hp.app; a.hold = true; a.px.render = () => {}; for (let i = 0; i < n; i++) a.step(1 / 60); }; // (nothing is drawn: the level is read from its meshes)
  T.quiet = () => { // no fight, no ending: only the level
    const b = B(); b.player.hp = b.player.maxHp = 1e7; b.pending.length = 0; b._win = () => {}; b._lose = () => {}; if (b.director) b.director.update = () => {};
    if (b.entries) { if (b.entries.standDown) b.entries.standDown(() => true); b.entries.update = () => {}; }
    // (the small ones come from outside the director: a nest lets a batch out whenever the player is in reach, and m4's are
    // scuttlers whose marked rush hit the player riding the bridge down; the surges are timed. Neither runs here.)
    if (b.swarm) { b.swarm._nestTick = () => {}; b.swarm._hordeTick = () => {}; if (b.swarm.acts) b.swarm.acts.length = 0; }
    for (const e of b.enemies) { e.alive = false; const r = e.mech ? e.mech.root : e.root; if (r) r.visible = false; } b.enemies.length = 0;
  };
  // every drawn triangle inside the level, as cells; then the cells the ground does not reach, in connected groups
  T.vox = () => {
    const b = B(), W = b.world, bb = b.structs.b, m = 6, x0 = bb.x0 - m, z0 = bb.z0 - m, nx = Math.ceil((bb.x1 - bb.x0 + 2 * m) / CELL), nz = Math.ceil((bb.z1 - bb.z0 + 2 * m) / CELL), ny = Math.ceil((Y1 - Y0) / CELL);
    const own = new Uint8Array(nx * nz * ny), skip = b.player && b.player.mech && b.player.mech.root;
    const goals = new Set((b.structures || []).map((s) => s.root).filter(Boolean)); // (the mission's own targets: they stand where the level is, and hold nothing of it up)
    // which separate object (anything but the merged level) drew each cell: a thing that moves (a pickup bobbing, a turning top)
    // and already hung before is not counted as new because it has moved
    const owner = new Map(); let curM = 0;
    const put = (x, y, z) => { const i = Math.floor((x - x0) / CELL), k = Math.floor((z - z0) / CELL), j = Math.floor((y - Y0) / CELL); if (i >= 0 && k >= 0 && j >= 0 && i < nx && k < nz && j < ny) { const q = (j * nz + k) * nx + i; own[q] = 1; if (curM) owner.set(q, curM); } };
    const tri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
      if (Math.max(ay, by, cy) < 0.2 || (ax === bx && ay === by && az === bz && ax === cx && ay === cy && az === cz)) return;
      if (Math.max(ax, bx, cx) < x0 || Math.min(ax, bx, cx) > x0 + nx * CELL || Math.max(az, bz, cz) < z0 || Math.min(az, bz, cz) > z0 + nz * CELL) return;
      const L = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz)), n = Math.min(400, Math.max(1, Math.ceil(L / 0.14)));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; put(ax * w + bx * u + cx * v, ay * w + by * u + cy * v, az * w + bz * u + cz * v); }
    };
    const geo = (g, e) => {
      const pos = g.attributes.position, idx = g.index, n = (idx ? idx.count : pos.count) / 3, P = pos.array; if (pos.isInterleavedBufferAttribute) return;
      const X = (v) => e[0] * P[v * 3] + e[4] * P[v * 3 + 1] + e[8] * P[v * 3 + 2] + e[12], Y = (v) => e[1] * P[v * 3] + e[5] * P[v * 3 + 1] + e[9] * P[v * 3 + 2] + e[13], Z = (v) => e[2] * P[v * 3] + e[6] * P[v * 3 + 1] + e[10] * P[v * 3 + 2] + e[14];
      for (let t = 0; t < n; t++) { const a = idx ? idx.getX(t * 3) : t * 3, q = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2; tri(X(a), Y(a), Z(a), X(q), Y(q), Z(q), X(c), Y(c), Z(c)); }
    };
    const walk = (o) => { // (what is drawn on the main layer and is solid: no overlays, no glows, nothing that is someone's frame or flies outside the level)
      if ((!o.visible && o.userData.cx === undefined && !(o.userData.hp_culled)) || o === skip || goals.has(o) || o.userData.keepOutside || o.userData.pick) return; // (a chunk of the level hidden for being far from the player is still there; a pooled floating pick-up holds nothing up)
      if (o.isMesh && o.geometry && o.geometry.attributes.position && !o.isSkinnedMesh && !o.isInstancedMesh && (o.layers.mask & 1)) { const mat = Array.isArray(o.material) ? o.material[0] : o.material; if (!(mat && ((mat.transparent && mat.opacity < 0.5) || mat.depthWrite === false))) { o.updateWorldMatrix(true, false); curM = o.parent && o.parent.userData.cx !== undefined ? 0 : o.id; geo(o.geometry, o.matrixWorld.elements); } }
      for (const c of o.children) walk(c);
    };
    // (the level hides what is far from the player, and the walls of a building the player is in: what stands but is hidden
    // for now still holds things up)
    const hid = W.obstacles.filter((o) => o.alive && o.mesh && !o.mesh.visible); for (const o of hid) o.mesh.userData.hp_culled = true;
    walk(b.scene); for (const o of hid) delete o.mesh.userData.hp_culled;
    const st = new Uint8Array(own.length), stack = [], sl = nx * nz, stepAt = W.stepAt && W.steps && W.steps.length ? W.stepAt : null;
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const gy = 0.5 + (stepAt ? stepAt(x0 + (i + 0.5) * CELL, z0 + (k + 0.5) * CELL) || 0 : 0), jm = Math.min(ny - 1, Math.floor((gy - Y0) / CELL)); for (let j = 0; j <= jm; j++) { const q = (j * nz + k) * nx + i; if (own[q] && !st[q]) { st[q] = 1; stack.push(q); } } }
    let cur = /** @type {any} */ (null);
    // a separate object is rigid: if any of it is held, all of it is (a turning top whose corners swing clear of its post)
    const cellsOf = new Map(); for (const [q, id] of owner) { let a = cellsOf.get(id); if (!a) cellsOf.set(id, (a = /** @type {number[]} */ ([]))); a.push(q); }
    const done = new Set();
    const flood = (mark) => { while (stack.length) { const q = stack.pop(), id = owner.get(q); if (id && !done.has(id)) { done.add(id); for (const p of cellsOf.get(id) || []) if (!st[p]) { st[p] = mark; stack.push(p); if (cur) cur(p, p % nx, (p / sl) | 0, ((p / nx) | 0) % nz); } } const i = q % nx, k = ((q / nx) | 0) % nz, j = (q / sl) | 0; for (let dj = -1; dj <= 1; dj++) { const jj = j + dj; if (jj < 0 || jj >= ny) continue; for (let dk = -1; dk <= 1; dk++) { const kk = k + dk; if (kk < 0 || kk >= nz) continue; for (let di = -1; di <= 1; di++) { const ii = i + di; if (ii < 0 || ii >= nx) continue; const p = (jj * nz + kk) * nx + ii; if (own[p] && !st[p]) { st[p] = mark; stack.push(p); if (cur) cur(p, ii, jj, kk); } } } } } };
    flood(1);
    const comps = [];
    for (let q = 0; q < own.length; q++) {
      if (!own[q] || st[q]) continue;
      const c = { cells: /** @type {number[]} */ ([]), x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
      cur = (p, i, j, k) => { c.cells.push(p); const x = x0 + (i + 0.5) * CELL, y = Y0 + (j + 0.5) * CELL, z = z0 + (k + 0.5) * CELL; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y; if (z < c.z0) c.z0 = z; if (z > c.z1) c.z1 = z; };
      st[q] = 2; stack.push(q); cur(q, q % nx, (q / sl) | 0, ((q / nx) | 0) % nz); flood(2); cur = null; comps.push(c);
    }
    const hm = new Set(); for (const [q, id] of owner) if (st[q] === 2) hm.add(id);
    return { st, own, comps, owner, hm };
  };
  // the level as it stands, and which separate objects move by themselves (a turning top, a bobbing lantern: they are mounted
  // by something that is not drawn, and where they are at a given moment says nothing about what holds them)
  T.base = () => {
    const b = B(), at = new Map(), snap = (f) => b.scene.traverse((o) => { if (o.isMesh) { o.updateWorldMatrix(true, false); f(o, o.matrixWorld.elements); } });
    T.quiet(); T._b = T.vox(); snap((o, e) => at.set(o.id, Array.from(e))); T.ids = at; // (quiet: a hostile that arrived since, a turret on its stand, holds nothing up)
    T.run(45); T.anim = new Set(); snap((o, e) => { const a = at.get(o.id); if (a && a.some((v, i) => Math.abs(v - e[i]) > 1e-3)) T.anim.add(o.id); });
    b.scene.traverse((o) => { if (o.userData.turns) o.traverse((c) => { if (c.isMesh) T.anim.add(c.id); }); }); // (a centrepiece only turns while the player is near it)
    return T._b.comps.length;
  };
  // what hangs now that did not hang before (at least `min` cells of it new, inside the level). A hung piece's own mesh, a
  // destroyed thing's cut-out mesh and the merged level are all made before this, so they are always counted; what is made
  // afterwards is an effect (a supply drop, a flying scrap) and is not.
  T.hanging = (min = 12) => {
    const b = B(), W = b.world, v = T.vox(), o = T._b, out = [];
    // (what drew it: the merged level, or a separate object and the obstacle or hung piece it belongs to)
    const obOf = new Map(); for (const q of W.obstacles) if (q.mesh) obOf.set(q.mesh, q); for (const p of b.level.destruct.hung) if (p.mesh) obOf.set(p.mesh, { kind: `hung piece (state ${p.state}, ${p.supports.filter((s) => s.alive).length} of ${p.n0} supports up, needs ${p.need}: ${p.supports.map((s) => s.kind || '?').join(',')})` });
    const what = (c) => { const ids = new Set(); for (const p of c.cells) { const id = v.owner.get(p); if (id) ids.add(id); if (ids.size > 2) break; } if (!ids.size) return 'the level'; return [...ids].map((id) => { let o = b.scene.getObjectById(id), q = null, path = []; for (let a = o; a && a !== b.scene; a = a.parent) { if (obOf.has(a)) q = obOf.get(a); path.push((a.name || a.type) + (Object.keys(a.userData).length ? '{' + Object.keys(a.userData).slice(0, 4).join(',') + '}' : '')); } return (q ? (q.kind || 'obstacle') + ' ' : '') + path.slice(0, 5).join('<') + ' ' + refOf(o); }).join(' + '); };
    const refOf = (o) => { const top = []; for (let a = o; a && a !== b.scene; a = a.parent) top.push(a); const seen = new Set(), st = /** @type {any[]} */ ([[b, 'battle', 0]]); while (st.length) { const [x, p, d] = st.shift(); if (!x || typeof x !== 'object' || seen.has(x)) continue; seen.add(x); if (top.includes(x)) return 'at ' + p; if (d > 4 || x.isObject3D || x.isMaterial || x.isBufferGeometry || ArrayBuffer.isView(x) || seen.size > 60000) continue; for (const k of Object.keys(x)) { let c; try { c = x[k]; } catch (e) { continue; } if (c && typeof c === 'object') st.push([c, p + '.' + k, d + 1]); } } return ''; };
    for (const c of v.comps) { let fresh = 0; for (const p of c.cells) { const id = v.owner.get(p); if (!(o.own[p] && o.st[p] === 2) && !o.hm.has(id) && !T.anim.has(id) && (id === undefined || T.ids.has(id))) fresh++; } const x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2; if (fresh >= min && fresh >= c.cells.length * 0.4 && (!W.inside || W.inside(x, z))) out.push(`${c.cells.length} cells at ${x.toFixed(0)},${z.toFixed(0)} from ${c.y0.toFixed(1)} to ${c.y1.toFixed(1)} up, ${(c.x1 - c.x0).toFixed(1)} x ${(c.z1 - c.z0).toFixed(1)} (${what(c)})`); }
    return out;
  };
  const hit = (o) => { const b = B(); for (let i = 0; i < 8 && o.alive; i++) b.damageObstacle(o, 899); return !o.alive; };
  const can = (o) => o.alive && o.hp !== undefined && o.hp < 1e8 && !o.isRubble && !o.vehicle && !o.trigger;
  T.pieces = () => { const b = B(), D = b.level.destruct, S = b.structs; return { n: D.hung.length, decks: S.decks.filter((d) => d.hung).length, roofs: S.buildings.filter((q) => q.roofP).length, spans: D.hung.filter((p) => p.n0 >= 2 && !p.with).length, lines: D.hung.filter((p) => p.hold).length, ms: Math.round(D.spanMs || 0) }; };
  // the walk-on bridge: one post gone, it sags and still carries; two gone, it comes down with the player on it
  T.deck = () => {
    const b = B(), S = b.structs, d = S.decks.find((q) => q.hung && !q.dead); if (!d) return null;
    // (a gas tank under the bridge that its fall sets off is a blast, not the bridge: those near it are made inert for this check)
    for (const o of b.world.obstacles) if (o.explosive && Math.abs(o.x - d.x) < d.hx + 9 && Math.abs(o.z - d.z) < d.hz + 9) o.explosive = false;
    const p = b.player, y = d.y, r = /** @type {any} */ ({}); p.x = d.x; p.z = d.z; p.gy = y; p.vx = p.vz = 0; T.run(4);
    const posts = d.posts.filter(can); hit(posts[0]); T.run(40);
    r.sag = !d.dead && d.hung.lost === 1 && d.hung.state === 0 && Math.abs(S.heightAt(d.x, d.z, 99) - y) < 0.01;
    p.x = d.x; p.z = d.z; p.gy = y; const hp = p.hp; hit(posts[1]); T.run(12); r.marked = d.hung.state === 1 && !!d.hung.mark;
    for (let i = 0; i < 20; i++) { p.x = d.x; p.z = d.z; T.run(10); }
    r.down = !!d.dead && !d.mesh && S.heightAt(d.x, d.z, 99) === 0 && !d.posts.some((q) => q.alive); r.gy = +(p.gy || 0).toFixed(2); r.hurt = Math.round(hp - p.hp);
    r.floor = 0; for (let u = -1; u <= 1; u += 0.25) { if (S.heightAt(d.x + u * d.hx, d.z + u * d.hz, 99) > 0.05) r.floor++; for (const q of d.ramps) if (S.heightAt(q.x + u * q.hx, q.z + u * q.hz, 99) > 0.05) r.floor++; }
    return r;
  };
  // a roof: it stays while enough of its walls stand, and comes down (lintels with it) when they do not
  T.roof = () => {
    const b = B(), S = b.structs, D = b.level.destruct, Bd = S.buildings.find((q) => q.roofP && q.roofP.state === 0); if (!Bd) return null;
    const P = Bd.roofP, walls = Bd.walls.filter(can), r = /** @type {any} */ ({ walls: walls.length, need: P.need }); b.player.x = Bd.x + Bd.hx + 14; b.player.z = Bd.z + Bd.hz + 14; T.run(30);
    // (a wall that goes shakes its neighbours, so more may fall than were hit: what is checked is how many stood at the moment the roof went)
    const up = () => Bd.walls.filter((q) => q.alive).length; let fellAt = -1, most = 0;
    for (let i = 0; i < walls.length && P.state === 0; i++) { hit(walls[i]); for (let k = 0; k < 24 && P.state === 0; k++) { most = Math.max(most, Bd.walls.length - up()); T.run(1); } if (P.state > 0) fellAt = up(); }
    r.stays = fellAt >= 0 && fellAt < P.need && most >= Bd.walls.length - P.need; r.fellAt = fellAt;
    T.run(150); r.down = !!Bd.roofDown && !Bd.roof && !P.mesh && !D.hung.some((q) => q.with === P);
    return r;
  };
  // knock out what holds things up (or everything), a round at a time; returns how many could not be broken
  T.round = (all) => {
    const b = B(), D = b.level.destruct, hit1 = new Set(); if (all) { for (const o of b.world.obstacles.slice()) if (can(o)) hit1.add(o); } else for (const p of D.hung) for (const s of p.supports) if (can(s)) hit1.add(s);
    let left = 0; for (const o of hit1) if (!hit(o)) left++; return left;
  };
  // pieces still up without the supports they need
  T.orphans = () => B().level.destruct.hung.filter((p) => p.state === 0 && p.supports.filter((s) => s.alive).length < p.need).map((p) => `${p.x.toFixed(0)},${p.z.toFixed(0)}`);
  T.home = () => { const b = B(), s = b.spawnAt || { x: 0, z: 0 }, p = b.player; p.x = s.x ?? s[0] ?? 0; p.z = s.z ?? s[1] ?? 0; p.gy = 0; };
}

for (const theme of LAYERS) for (const mid of MISSIONS) {
  const tag = `${theme} ${mid}`, t0 = Date.now();
  const { page, errors, close } = await open(site.url);
  try {
    await page.evaluate(({ theme, mid }) => { const h = window.__hp; h.unlockAll(); h.theme(theme); h.hold(true); h.app.px.render = () => {}; h.start(mid); }, { theme, mid });
    await page.waitForFunction(() => { const a = window.__hp.app; if (!a.battle) a.step(1 / 60); return !!a.battle; }, null, { timeout: 90000 });
    await page.evaluate(install);
    await page.evaluate(() => { const T = (/** @type {any} */ (window)).__sup; T.quiet(); T.run(90); T.quiet(); T.run(20); });
    const layout0 = await page.evaluate(() => window.__hp.layout());
    if (!(await page.evaluate(() => Array.isArray(window.__hp.app.battle.level.destruct.hung)))) throw new Error('this build has no hung pieces (destruct.hung): it is older than src/game/supports.js — rebuild (npm run build) or point HP_DIST at a fresh build');
    const pcs = await page.evaluate(() => { const S = (/** @type {any} */ (window)).__sup; S.base(); return S.pieces(); });
    say(pcs.n > 0 && pcs.spans > 0, `${tag}: ${pcs.n} things are held up by something that can be destroyed (${pcs.spans} on two or more supports, ${pcs.lines} lines with one end on the level, ${pcs.roofs} roofs, ${pcs.decks} bridge decks); working that out took ${pcs.ms} ms`);
    const deck = await page.evaluate(() => (/** @type {any} */ (window)).__sup.deck());
    if (deck) say(deck.sag && deck.marked && deck.down && deck.gy < 0.3 && deck.hurt === 0 && deck.floor === 0, `${tag}: the walk-on bridge sags and still carries on three posts (${deck.sag}), marks the ground and falls on two (${deck.marked}, ${deck.down}); the player rode it down to ${deck.gy} unhurt (${deck.hurt}); floor left behind at ${deck.floor} sample points`);
    else console.log(`      ${tag}: no walk-on bridge on this level`);
    const roof = await page.evaluate(() => (/** @type {any} */ (window)).__sup.roof());
    if (roof) say(roof.stays && roof.down, `${tag}: a roof on ${roof.walls} wall sections stays while ${roof.need} stand and went with ${roof.fellAt} left (${roof.stays}); it came down with its lintels (${roof.down})`);
    else console.log(`      ${tag}: no roof that can come down on this level`);
    let left = 0; for (let r = 0; r < (ALL ? 40 : 6); r++) { left = await page.evaluate((all) => { const T = (/** @type {any} */ (window)).__sup; T.quiet(); const n = T.round(all); T.run(40); return n; }, ALL); if (!left && r > 1) break; }
    await page.evaluate(() => { const T = (/** @type {any} */ (window)).__sup; T.home(); for (let i = 0; i < 6; i++) { T.quiet(); T.run(100); } });
    const orphans = await page.evaluate(() => (/** @type {any} */ (window)).__sup.orphans());
    say(!orphans.length, `${tag}: every piece that lost its supports came down${orphans.length ? ' — still up at ' + orphans.slice(0, 6).join(' | ') : ''}`);
    const hang = await page.evaluate(() => (/** @type {any} */ (window)).__sup.hanging());
    say(!hang.length, `${tag}: nothing is left hanging in the air after ${ALL ? 'everything' : 'every support'} was destroyed${hang.length ? ' — ' + hang.length + ': ' + hang.slice(0, 5).join(' | ') : ''}`);
    const layout1 = await page.evaluate(() => window.__hp.layout()), fresh = layout1.filter((f) => !layout0.includes(f));
    for (let i = 0; i < Math.min(4, fresh.length); i++) { const mm = /at (-?\d+),(-?\d+)/.exec(fresh[i]); if (mm) fresh[i] += ' [there: ' + (await page.evaluate(([x, z]) => window.__hp.app.battle.world.obstacles.filter((o) => o.alive && Math.abs(o.x - x) < o.hx + 0.5 && Math.abs(o.z - z) < o.hz + 0.5).map((o) => `${o.kind || '?'} ${o.hx.toFixed(1)}x${o.hz.toFixed(1)} ${Object.keys(o).filter((k) => o[k] === true).join(',')}`).join('; '), [+mm[1], +mm[2]])) + ']'; }
    say(!fresh.length, `${tag}: the layout check reports nothing new afterwards${fresh.length ? ' — ' + fresh.slice(0, 4).join(' | ') : ''}${layout0.length ? ' (it already reported: ' + layout0.slice(0, 2).join(' | ') + ')' : ''}`);
    const bad = errors.filter((e) => /pageerror|destruct|structures|supports/i.test(e));
    say(!bad.length, `${tag}: no page errors${bad.length ? ' — ' + bad.slice(0, 2).join(' | ').slice(0, 300) : ''}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  } catch (e) { say(false, `${tag}: ${(e instanceof Error ? e.message : String(e)).slice(0, 300)}`); } finally { await close(); }
}
await site.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nsupports: all checks passed');
process.exit(failed ? 1 : 0);
