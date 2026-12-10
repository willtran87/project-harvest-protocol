// @ts-check
// Squad formations (src/game/formations.js, src/data/squads.js): stepped, headless, no fixed waits.
//   node tests/squads.browser.mjs            every formation in both layers, and each mission's taught post (about six minutes)
//   node tests/squads.browser.mjs --quick    the shield wall in one layer (about a minute): what the fast suite runs
//   --theme=cozy|horror   --only=wall,pack,nest,battery,hunters,cell,line,drop,teach   --shots=<folder> (stepped captures)
// The wall check is the one the feature stands on: from in front of a linked wall a straight-shot weapon does almost nothing
// to the units behind it; a lobbed weapon and the same straight shots from the flank do. Then: a dash stops on a braced
// wall and knocks a bearer out of a moving one; the squad breaks when its leader falls and re-forms after.
// HP_DIST=<folder> tests a build made outside ./dist.
import { open, serve } from './lib/headless.mjs';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2), arg = (k) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const QUICK = args.includes('--quick'), SHOTS = arg('shots'), tArg = arg('theme'), oArg = arg('only');
const themes = tArg ? [tArg] : QUICK ? ['horror'] : ['cozy', 'horror'];
const list = oArg ? oArg.split(',') : QUICK ? ['wall'] : ['wall', 'pack', 'nest', 'battery', 'hunters', 'cell', 'line', 'drop', 'teach'];
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

// helpers loaded into the page (window.__sq)
const HELP = () => {
  const hp = window.__hp, app = hp.app, S = (window.__sq = /** @type {any} */ ({}));
  // a mission with nothing on it but the player, standing at the end of a clear strip that lies across the screen
  S.prep = async (id, th) => {
    hp.theme(th); Object.assign(app.save.loadout, { legs: 'legs_biped', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_none' });
    await hp.start(id, { warm: false }); hp.hold(true);
    const b = app.battle, p = b.player; for (let i = 0; i < 600 && b.state !== 'play'; i++) hp.step(1 / 60, 1, false); b.state = 'play'; hp.step(1 / 60, 10, false); p.control = true; p.y = 0; p.untargetable = false;
    if (b.allies) { for (const a of b.allies.list) a.leave(false); b.allies.list.length = 0; b.allies.join = () => null; b.allies.summon = () => {}; }
    for (const e of b.enemies) if (e.mech && e.constructor && e.constructor.name !== 'Object') { S.Enemy = e.constructor; break; }
    for (const e of b.enemies) { e.alive = false; const r = e.mech ? e.mech.root : e.root; if (r) r.visible = false; }
    if (b.director) { b.director.reinforce = () => {}; b.director.squads.length = 0; b.director.intro = null; b.director.introQ = []; }
    if (b.swarm && b.swarm.nests) b.swarm.nests.length = 0; if (b.swarm) b.swarm.horde = () => {};
    b.pending.length = 0; b.obj = Object.assign(b.obj || {}, { waves: [], wave: 99 });
    if (b.tactics) { b.tactics.minis.length = 0; b.tactics.miniMade = true; }
    const W = b.world, R = app.px.right, rl = Math.hypot(R.x, R.z) || 1; let best = 0, ba = 0, bx = p.x, bz = p.z, bd = 1e9;
    const clear = (x, z, sx, sz) => { let lo = 99; for (const o of [-6, -3, 0, 3, 6]) { const ox = x + sz * o, oz = z - sx * o; if (!W.inside(ox, oz)) return 0; let d = W.rayHit(ox, oz, sx, sz, 28); for (let u = 1; u < d; u += 1) if (!W.inside(ox + sx * u, oz + sz * u)) { d = u; break; } if (d < lo) lo = d; } return lo; };
    for (const sgn of [1, -1]) { if (sgn < 0 && best) break; const sx = (R.x / rl) * sgn, sz = (R.z / rl) * sgn; for (let gx = -60; gx <= 60; gx += 3) for (let gz = -60; gz <= 60; gz += 3) { if (!W.inside(gx, gz)) continue; const cl = (W.camLimit || 99) - 14, mx = gx + sx * 9, mz = gz + sz * 9; if (Math.abs(mx) > cl || Math.abs(mz) > cl || Math.abs(gx) > cl + 4 || Math.abs(gz) > cl + 4) continue; const d0 = Math.hypot(gx - p.x, gz - p.z); if (d0 >= bd) continue; if (W.reachable && !W.reachable(gx, gz, p.x, p.z)) continue; const c = clear(gx, gz, sx, sz); if (c >= 26 && (!b.structs || !b.structs.heightAt || (b.structs.heightAt(gx, gz, 0) === 0 && b.structs.heightAt(gx + sx * 14, gz + sz * 14, 0) === 0))) { bd = d0; bx = gx; bz = gz; ba = Math.atan2(sx, sz); best = c; } } }
    if (!best) return { err: 'no clear strip on ' + id };
    p.x = bx; p.z = bz; p.gy = 0; b.cam.x = bx; b.cam.z = bz; S.a = ba; S.px = bx; S.pz = bz; p.aim = p.heading = ba; S.look = { x: bx + Math.sin(ba) * 12, z: bz + Math.cos(ba) * 12 };
    return { run: best };
  };
  // a planned squad of this template `dist` ahead of the player: list [[type, n]]
  S.spawn = (tpl, list, dist = 18) => {
    const b = app.battle, p = b.player, sx = Math.sin(S.a), sz = Math.cos(S.a), sq = b.tactics.plan(tpl); let i = 0;
    for (const [type, n] of list) for (let k = 0; k < n; k++) {
      const lat = ((i % 5) - 2) * 2.6, back = ((i / 5) | 0) * 3; i++; const x = p.x + sx * (dist + back) + sz * lat, z = p.z + sz * (dist + back) - sx * lat;
      if (/^(swarm|scuttler|hopper)$/.test(type)) { b.swarm.add(type, x, z, {}); continue; }
      b.enemies.push(new S.Enemy(b, type, x, z, { plain: true, noMod: true, noDrop: true, squad: sq }));
    }
    S.sq = sq; return sq.members.length;
  };
  S.screen = (x, y, z) => { const c = app.px.camera, a = c.matrixWorldInverse.elements, q = c.projectionMatrix.elements; const m = (e, v) => [e[0] * v[0] + e[4] * v[1] + e[8] * v[2] + e[12] * v[3], e[1] * v[0] + e[5] * v[1] + e[9] * v[2] + e[13] * v[3], e[2] * v[0] + e[6] * v[1] + e[10] * v[2] + e[14] * v[3], e[3] * v[0] + e[7] * v[1] + e[11] * v[2] + e[15] * v[3]]; const v = m(q, m(a, [x, y, z, 1])); return [((v[0] / v[3] + 1) / 2) * innerWidth, ((1 - v[1] / v[3]) / 2) * innerHeight]; };
  // step `sec` seconds. The player cannot be hurt and stands still unless o.free; it looks at the squad; o.each(b, i) runs every step
  S.step = (sec, o = {}) => {
    const b = app.battle, p = b.player, n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) {
      { const sq = S.sq, f = S.look || (sq && sq.members.length ? { x: sq.cx || sq.members[0].x, z: sq.cz || sq.members[0].z } : null); if (f) { const s = S.screen(f.x, 1, f.z); app.input.mx = s[0]; app.input.my = s[1]; } }
      p.hp = p.maxHp; p.alive = true; if (!o.free) { p.x = S.px; p.z = S.pz; p.vx = p.vz = 0; }
      if (o.each) o.each(b, i);
      hp.step(1 / 60, 1, false); if (b.state !== 'play') b.state = 'play';
    }
    if (o.draw) hp.step(0, 1, true);
  };
  S.until = (pred, max = 20) => { let t = 0; while (t < max && !pred()) { S.step(0.25); t += 0.25; } return pred() ? +t.toFixed(2) : -1; };
  S.role = (...roles) => S.sq.members.filter((m) => m.alive && m.slot && roles.includes(m.slot.role));
  // hull lost by the members in these roles while fn runs
  // (only hits of the kinds this check fires count: the arena is a live level, and a deck or prop the shots bring down lands on
  // the squad as 'crush' / 'blast' / 'flame' — destruction working as designed, but not the wall's business)
  /** @param {string[]} roles @param {() => void} fn @param {string[] | null} [kinds] */
  S.loss = (roles, fn, kinds = null) => { const ms = S.role(...roles); let got = 0; const td = ms.map((m) => { const f = m.takeDamage; m.takeDamage = function (d, info, ...r) { const h0 = this.hp, out = f.call(this, d, info, ...r); if (!kinds || (info && kinds.includes(info.kind))) got += Math.max(0, h0 - Math.max(0, this.hp)); return out; }; return f; }); try { fn(); } finally { ms.forEach((m, i) => { m.takeDamage = td[i]; }); } return +got.toFixed(1); };
  S.heal = () => { for (const m of S.sq.members) { m.hp = m.maxHp; if (m.gd) { m.gd.v = m.gd.max; m.guardDownT = 0; } } };
  // n straight shots from `from` at `target` (the starter automatic's numbers), one every 7 frames
  S.volley = (from, target, n, dmg = 12) => S.step(n * 0.12 + 1.2, { each: (b, i) => { if (i % 7 === 0 && i / 7 < n && target.alive !== false) { const a = Math.atan2(target.x - from.x, target.z - from.z); b.proj.spawn({ team: 0, kind: 'bullet', x: from.x + Math.sin(a) * 1.2, y: 1.5, z: from.z + Math.cos(a) * 1.2, ang: a, speed: 34, life: 1.4, dmg, color: 0xffffff, wid: 0.2, len: 0.8, r: 0.2 }); } } });
  // up to n straight shots from the player, one every 7 frames while pick() names a target (null: hold fire); gives up after maxT seconds
  S.volleyAt = (pick, n, maxT = 40, dmg = 12) => { const p = app.battle.player; let fired = 0, t = 0; while (fired < n && t < maxT) { S.step(7 / 60, { each: (b, i) => { if (i) return; const tg = pick(); if (!tg) return; const a = Math.atan2(tg.x - p.x, tg.z - p.z); b.proj.spawn({ team: 0, kind: 'bullet', x: p.x + Math.sin(a) * 1.2, y: 1.5, z: p.z + Math.cos(a) * 1.2, ang: a, speed: 34, life: 1.4, dmg, color: 0xffffff, wid: 0.2, len: 0.8, r: 0.2 }); fired++; } }); t += 7 / 60; } S.step(1.2); return fired; };
  // n lobbed shells from the player onto `target` (the starter lobber's numbers)
  S.lobs = (target, n, dmg = 34, aoe = 2.4) => { const p = app.battle.player; S.step(n * 0.5 + 1.6, { each: (b, i) => { if (i % 30 === 0 && i / 30 < n && target.alive) b.proj.lob({ team: 0, own: true, x0: p.x, y0: 2, z0: p.z, x1: target.x, z1: target.z, T: 0.9, dmg, aoe, height: 6, color: 0xffd9a0 }); } }); };
  // the player dashes at member m from 3.4 away; returns what the formation made of it
  S.dashAt = (m) => { const b = app.battle, p = b.player, F = b.tactics.forms, a = Math.atan2(m.x - p.x, m.z - p.z), st = { ...F.stats }, x0 = m.x, z0 = m.z, braced = !!m.braced, links0 = S.sq.links.length / 2;
    p.x = S.px = m.x - Math.sin(a) * 3.4; p.z = S.pz = m.z - Math.cos(a) * 3.4; p.dashX = Math.sin(a); p.dashZ = Math.cos(a); p.dashT = 0.22; S.step(0.3, { free: true });
    const r = { braced, links0, stopped: F.stats.braceStop - st.braceStop, out: F.stats.dashOut - st.dashOut, moved: +Math.hypot(m.x - x0, m.z - z0).toFixed(2), past: (p.x - m.x) * Math.sin(a) + (p.z - m.z) * Math.cos(a) > 0, stun: m.stunT > 0, plateOff: m.plateOffT > b.time }; S.px = p.x; S.pz = p.z; S.step(0.3); r.links = S.sq.links.length / 2; r.cut = !S.sq.links.includes(m); return r; }; // (cut: the bearer dashed at holds no link afterwards. The total can stay level: while the wall marches, another pair can come into reach in the same moment)
  S.fall = () => { const sq = S.sq, L = sq.leader, n = sq.members.length - 1; L.takeDamage(1e7, {}); S.step(0.3); return { was: L.type, broken: !!sq.broken, state: sq.fstate, stunned: sq.members.filter((m) => m.stunT > 0).length, of: n, links: sq.links.length / 2, flag: !!sq.leader }; };
  S.read = () => app.battle.tactics.readout();
};

const VW = 1440, VH = 810, CW = 900, CH = 506;
const fails = [], notes = [];
const site = await serve('dist');
for (const th of themes) for (const sc of list) {
  const { page, errors, close } = await open(site.url, { width: VW, height: VH });
  await page.evaluate(`(${HELP.toString()})()`);
  const ev = (fn, a) => page.evaluate(fn, a), tag = `${sc}/${th}`;
  const ok = (cond, what, got) => { if (!cond) fails.push(`${tag}: ${what}${got !== undefined ? ' (got ' + JSON.stringify(got) + ')' : ''}`); return cond; };
  const shot = async (name) => {
    if (!SHOTS) return;
    const c = await ev(() => { __hp.step(0, 1, true); const b = __hp.app.battle, p = b.player, sq = __sq.sq; let cx = p.x, cz = p.z; if (sq && sq.members.length) { cx = 0; cz = 0; for (const m of sq.members) { cx += m.x; cz += m.z; } cx /= sq.members.length; cz /= sq.members.length; } return [__sq.screen(p.x, 1.5, p.z), __sq.screen(cx, 1.5, cz)]; });
    const far = Math.abs(c[0][0] - c[1][0]) > CW - 260 || Math.abs(c[0][1] - c[1][1]) > CH - 200, w = far ? VW : CW, h = far ? 620 : CH, mx = (c[0][0] + c[1][0] * (far ? 1 : 2)) / (far ? 2 : 3), my = (c[0][1] + c[1][1] * (far ? 1 : 2)) / (far ? 2 : 3);
    await page.screenshot({ path: `${SHOTS}/${sc}-${th}-${name}.png`, clip: { x: Math.max(0, Math.min(VW - w, Math.round(mx - w / 2))), y: Math.max(0, Math.min(VH - h, Math.round(my - h / 2))), width: w, height: h } });
  };
  const arena = async (tpl, comp, dist) => { const p = await ev((th) => __sq.prep('m1', th), th); if (!ok(!p.err, 'arena', p.err)) return false; const n = await ev(([tpl, comp, dist]) => __sq.spawn(tpl, comp, dist), [tpl, comp, dist]); await ev(() => __sq.step(1.2)); await shot('1-arriving'); return ok(n > 0, 'squad made', n); };
  try {
    if (sc === 'wall') {
      if (!(await arena('wall', [['shield', 3], ['bomber', 1], ['sniper', 1]], 17))) throw new Error('the squad could not be set up');
      const lock = await ev(() => __sq.until(() => __sq.sq.fstate === 'locked' && __sq.sq.links.length === 4, 40));
      ok(lock >= 0, 'three bearers link and lock within 40 s', await ev(() => __sq.read()));
      await ev(() => __sq.step(0.4)); await shot('2-locked');
      const H = await ev(() => ({ braced: __sq.role('wall').filter((m) => m.braced).length, lead: __sq.sq.leader && __sq.sq.leader.slot.role }));
      ok(H.braced === 3, 'a locked wall is braced', H); ok(H.lead === 'siege', 'the siege unit behind the wall carries the flag', H);
      // from the front: at the units behind, and at the gaps between bearers
      // (fired while the wall stands closed, at whoever is behind it as the player sees it: a back-liner that has stepped out
      // from behind the wall, or a wall that has opened for its own volley, is fair game and not what this measures)
      const A = await ev(() => { const b = __hp.app.battle, p = b.player, sq = __sq.sq, F = b.tactics.forms; __sq.heal(); const st0 = F.stats.blocked; let wall = 0, n = 0, k = 0;
        const covered = (m) => { const r = sq.wallRow, a = r[0], c = r[r.length - 1], ux = m.x - p.x, uz = m.z - p.z, sx = c.x - a.x, sz = c.z - a.z, den = ux * sz - uz * sx; if (Math.abs(den) < 1e-6) return false; const t = ((a.x - p.x) * sz - (a.z - p.z) * sx) / den, u = ((a.x - p.x) * uz - (a.z - p.z) * ux) / den; return t > 0 && t < 1 && u > -0.15 && u < 1.15; };
        // (the bearers are kept whole here, hull and guard: wearing a wall down with sustained fire is its own way through, checked
        // below, and a bearer reeling at a damage mark opens a gap that is the player's by right. This measures the standing wall.)
        const pick = () => { for (const m of sq.wallRow) { wall += m.maxHp - m.hp; m.hp = m.maxHp; if (m.gd) { m.gd.v = m.gd.max; m.guardDownT = 0; } } if (sq.fstate !== 'locked' || sq.openUntil > b.time || sq.links.length < 4) return null; const backs = __sq.role('ranged', 'siege').filter(covered); k++; if (!backs.length) return null; const r = sq.wallRow, j = (k >> 1) % 2; return k % 2 ? backs[(k >> 1) % backs.length] : { x: (r[j].x + r[j + 1].x) / 2, z: (r[j].z + r[j + 1].z) / 2 }; };
        const behind = __sq.loss(['ranged', 'siege', 'support'], () => { n = __sq.volleyAt(pick, 48, 60); for (const m of sq.wallRow) wall += m.maxHp - m.hp; }, ['bullet']);
        return { shots: n, dealt: n * 12, behind, wall: +wall.toFixed(1), onLinks: F.stats.blocked - st0 }; });
      await shot('3-straight-shots');
      const B = await ev(() => { __sq.heal(); let n = 0; const behind = __sq.loss(['ranged', 'siege', 'support'], () => { for (const t of __sq.role('ranged', 'siege')) { __sq.lobs(t, 4); n += 4; } }, ['blast']); return { dealt: n * 34, behind }; });
      await shot('4-lobbed-over');
      // the same shots from round the side of the wall: a point out to the flank and a little behind the line, on whichever
      // side has a clear line to the unit (nothing solid and no squad-mate in the way)
      const C = await ev(() => { const b = __hp.app.battle, W = b.world, sq = __sq.sq; __sq.heal(); let n = 0;
        const from = (t) => { const fx = Math.sin(sq.fa), fz = Math.cos(sq.fa); let best = null, bs = -1; for (const s of [1, -1]) for (const back of [6, 2, 9]) { const x = t.x + fz * s * 9 - fx * back, z = t.z - fx * s * 9 - fz * back; if (!W.inside(x, z) || !W.los(x, z, t.x, t.z)) continue; let near = 9; for (const m of sq.members) { if (m === t || !m.alive) continue; const ux = t.x - x, uz = t.z - z, l = Math.hypot(ux, uz), k = Math.max(0, Math.min(1, ((m.x - x) * ux + (m.z - z) * uz) / (l * l))), d = Math.hypot(m.x - (x + ux * k), m.z - (z + uz * k)); if (d < near) near = d; } if (near > bs) { bs = near; best = { x, z }; } } return best; };
        const behind = __sq.loss(['ranged', 'siege', 'support'], () => { for (const t of __sq.role('ranged', 'siege')) { const f = from(t); if (!f) continue; __sq.volley(f, t, 12); n += 12; } }, ['bullet']); return { dealt: n * 12, behind }; });
      notes.push(`${tag}: straight ${A.behind}/${A.dealt} behind the wall (${A.wall} on the bearers, ${A.onLinks} stopped on links) | lobbed ${B.behind}/${B.dealt} | flank ${C.behind}/${C.dealt}`);
      ok(A.shots >= 24, 'the wall stood closed long enough to be fired on', A);
      // (a few do get by: a shot already in the air when the wall opens for its volley, or a bearer shoved a step out of line)
      ok(A.behind <= A.dealt * 0.1, 'straight shots from the front do almost nothing behind the wall', A);
      ok(A.wall > 0, 'the bearers take the straight shots', A);
      ok(B.behind >= B.dealt * 0.12 && B.behind / B.dealt >= 3 * (A.behind / A.dealt), 'lobbed shells reach the units behind the wall', B);
      ok(C.dealt > 0 && C.behind >= C.dealt * 0.2 && C.behind / C.dealt >= 3 * (A.behind / A.dealt), 'straight shots from the flank reach the units behind the wall', C);
      // sustained fire on one bearer: its guard breaks (cmb-armour's meter), its links drop, and they come back when the guard is raised again
      const G = await ev(() => { const b = __hp.app.battle, p = b.player, sq = __sq.sq; __sq.heal(); __sq.until(() => sq.fstate === 'locked' && sq.links.length === 4, 40); const m = sq.wallRow[1]; if (!m.gd) return { noGuard: true };
        const cap = Math.max(150, Math.ceil(m.gd.max / 4));
        let shots = 0, down = false; while (shots < cap && !down) { shots += __sq.volleyAt(() => { for (const q of sq.wallRow) q.hp = q.maxHp; return m.guardDownT > b.time ? null : m; }, 6, 1.2); down = m.guardDownT > b.time; }
        const links = sq.links.length / 2, mLinks = sq.links.filter((x) => x === m).length;
        for (const q of sq.wallRow) q.hp = q.maxHp; const back = __sq.until(() => !(m.guardDownT > b.time) && sq.links.length === 4, 40); return { shots, cap, down, links, mLinks, back }; });
      if (!G.noGuard) ok(G.down && G.mLinks === 0 && G.links < 2 && G.back >= 0, 'sustained fire breaks a bearer\'s guard: its links drop until the guard is raised again', G);
      else notes.push(`${tag}: plate-bearers carry no guard meter in this build (armour off): the guard-break check was skipped`);
      // a dash into the braced wall, then into the wall on the move
      const D = await ev(() => { __sq.heal(); const sq = __sq.sq, w = __sq.until(() => sq.fstate === 'locked' && sq.wallRow.every((m) => m.braced), 40); return { w, ...__sq.dashAt(sq.wallRow[1]) }; });
      await shot('5-dash-on-braced-wall');
      ok(D.w >= 0 && D.braced && D.stopped >= 1 && D.out === 0 && !D.past, 'a braced wall stops a dash', D);
      const E = await ev(() => { const b = __hp.app.battle, p = b.player, sq = __sq.sq; __sq.heal(); p.x = __sq.px = sq.ax + Math.sin(sq.fa) * 34; p.z = __sq.pz = sq.az + Math.cos(sq.fa) * 34; // (beyond FORM.wall.lockAt + 4: the wall unlocks and marches, and locks again at 20 m — the window a dash has)
        const free = () => (sq.fstate === 'march' ? sq.wallRow.find((m) => m.alive && m.linkN > 0 && !m.braced && !(m.plateOffT > b.time) && !(m.stunT > 0)) : null);
        const w = __sq.until(() => !!free(), 40), m = free(); return m ? { w, ...__sq.dashAt(m) } : { w, read: __sq.read() }; });
      await shot('6-dash-knocks-a-bearer-out');
      ok(E.w >= 0 && !E.braced && E.out >= 1 && E.stopped === 0 && E.cut && E.plateOff, 'a dash knocks a bearer out of a moving wall and opens a gap', E);
      // the leader falls
      const L = await ev(() => { const p = __hp.app.battle.player, sq = __sq.sq; __sq.heal(); p.x = __sq.px = sq.ax + Math.sin(sq.fa) * 12; p.z = __sq.pz = sq.az + Math.cos(sq.fa) * 12; __sq.until(() => sq.fstate === 'locked', 40); __sq.heal(); return __sq.fall(); });
      await shot('7-leader-down');
      ok(L.broken && L.stunned === L.of && L.links === 0 && !L.flag, 'the squad breaks when its leader falls: all stagger, the links drop, no flag', L);
      const R = await ev(() => { const sq = __sq.sq; const w = __sq.until(() => !sq.broken, 14); return { w, tpl: sq.tpl, lead: sq.leader && sq.leader.type, read: __sq.read() }; });
      await ev(() => __sq.step(2)); await shot('8-reformed');
      ok(R.w >= 6 && R.tpl === 'wall' && R.lead, 'it fights as individuals for a while, then re-forms under a new leader', R);
    } else if (sc === 'pack') {
      if (!(await arena('pack', [['charger', 3], ['scuttler', 5]], 20))) throw new Error('the squad could not be set up');
      const P = await ev(() => { let max = 0, starts = 0, was = 0; __sq.step(30, { each: () => { let n = 0; for (const e of __sq.sq.members) if (e.alive && !(e.stunT > 0) && (e.mv || e.state === 'wind' || e.state === 'charge')) n++; if (n > was) starts += n - was; was = n; if (n > max) max = n; } }); return { max, starts, state: __sq.sq.fstate }; });
      await shot('2-running-lanes'); notes.push(`${tag}: ${P.starts} charges in 30 s, at most ${P.max} at once`);
      ok(P.max <= 2, 'never three chargers at once', P); ok(P.starts >= 5, 'the pack keeps a lane coming', P);
      const L = await ev(() => __sq.fall()); await shot('3-leader-down'); ok(L.broken && L.stunned === L.of, 'the pack breaks when its leader falls', L);
    } else if (sc === 'nest') {
      if (!(await arena('nest', [['sniper', 1], ['shield', 1], ['grunt', 1]], 24))) throw new Error('the squad could not be set up');
      await ev(() => __sq.step(5)); await shot('2-holding');
      const H = await ev(() => { const p = __hp.app.battle.player, sn = __sq.role('ranged')[0], gd = __sq.role('guard')[0], ux = sn.x - p.x, uz = sn.z - p.z, l = Math.hypot(ux, uz), t = ((gd.x - p.x) * ux + (gd.z - p.z) * uz) / (l * l); return { off: +Math.hypot(gd.x - (p.x + ux * t), gd.z - (p.z + uz * t)).toFixed(2), t: +t.toFixed(2), lead: __sq.sq.leader.type }; });
      ok(H.off < 1.8 && H.t > 0.5 && H.t < 1, 'the bulwark stands in the line of fire to the long gun', H); ok(H.lead === 'sniper', 'the long gun leads the nest', H);
      const O = await ev(() => { const b = __hp.app.battle, p = b.player, F = b.tactics.forms; const w = __sq.until(() => __sq.sq.members.some((m) => m.watching), 40), f0 = F.stats.watch; p.dashX = 1; p.dashZ = 0; p.dashT = 0.2; __sq.step(0.1, { free: true }); const lane = b.tele.live.find((h) => !h.dead && h.k === 'r' && h.T >= 0.7); return { w, fired: F.stats.watch - f0, wind: lane ? lane.T : 0 }; });
      await shot('3-overwatch-answers-a-dash');
      ok(O.w >= 0 && O.fired === 1 && O.wind >= 0.7, 'the member on overwatch answers a dash with a marked lane (0.7 s or more)', O);
      // (after the overwatch check: whoever is on overwatch stands forward of the long gun and can be caught by these)
      const A = await ev(() => { const p = __hp.app.battle.player; __sq.step(1.5); __sq.heal(); let g = 0; const s = __sq.loss(['ranged'], () => { g = __sq.loss(['guard'], () => __sq.volley(p, __sq.role('ranged')[0], 30)); }); return { dealt: 360, sniper: s, guard: g }; });
      ok(A.sniper <= A.dealt * 0.4 && A.guard >= A.sniper * 2, 'most straight shots at the long gun land on its bodyguard', A);
      const L = await ev(() => { __sq.heal(); return __sq.fall(); }); await shot('4-leader-down'); ok(L.broken && L.stunned === L.of, 'the nest breaks when its leader falls', L);
    } else if (sc === 'battery') {
      if (!(await arena('battery', [['mortar', 1], ['grunt', 2]], 24))) throw new Error('the squad could not be set up');
      await ev(() => __sq.step(6)); await shot('2-holding');
      const H = await ev(() => { const p = __hp.app.battle.player, mo = __sq.role('siege')[0]; return { dist: +Math.hypot(mo.x - p.x, mo.z - p.z).toFixed(1), lead: __sq.sq.leader.type, guards: __sq.role('guard').map((gd) => { const ux = mo.x - p.x, uz = mo.z - p.z, l = Math.hypot(ux, uz), t = ((gd.x - p.x) * ux + (gd.z - p.z) * uz) / (l * l); return [+t.toFixed(2), +Math.hypot(gd.x - (p.x + ux * t), gd.z - (p.z + uz * t)).toFixed(2)]; }) }; });
      ok(H.lead === 'mortar' && H.dist > 18, 'the gun leads and keeps its distance', H); ok(H.guards.length === 2 && H.guards.every((q) => q[0] > 0.5 && q[0] < 1 && q[1] < 3.2), 'both escorts stand between the player and the gun', H);
      const C = await ev(() => { const F = __hp.app.battle.tactics.forms; __sq.until(() => F.stats.combo > 0, 25); return { combo: F.stats.combo }; });
      await shot('3-slow-field-under-the-strike'); ok(C.combo >= 1, 'an escort lays a slow field under the gun\'s marked strike', C);
      const L = await ev(() => __sq.fall()); await shot('4-leader-down'); ok(L.broken && L.stunned === L.of, 'the battery breaks when its leader falls', L);
    } else if (sc === 'hunters') {
      if (!(await arena('hunters', [['flak', 2]], 18))) throw new Error('the squad could not be set up');
      const H = await ev(() => { const p = __hp.app.battle.player, sq = __sq.sq; let wide = 0; const ph = []; __sq.step(10, { each: () => { const [a, b] = sq.members; if (!a || !b) return; const d = Math.atan2(a.x - p.x, a.z - p.z) - Math.atan2(b.x - p.x, b.z - p.z), w = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (w > wide) wide = w; const q = sq.hunt && sq.hunt.phase; if (q && ph[ph.length - 1] !== q) ph.push(q); } }); return { deg: Math.round(wide * 57.3), phases: ph.join('>') }; });
      await shot('2-from-both-sides'); notes.push(`${tag}: the pair reached ${H.deg} degrees apart round the player (${H.phases})`);
      ok(H.deg >= 120 && H.phases.includes('strike'), 'the pair comes in from opposite sides', H);
      const L = await ev(() => __sq.fall()); await shot('3-leader-down'); ok(L.broken, 'the pair breaks when its leader falls', L);
    } else if (sc === 'cell') {
      if (!(await arena('cell', [['a_conduct', 1], ['shield', 1], ['flamer', 1]], 20))) throw new Error('the squad could not be set up');
      const K = await ev(() => { const sup = __sq.role('support')[0]; const w = __sq.until(() => !!sup.buffTo, 15); return { w, link: sup.buffTo ? sup.buffKind + '>' + sup.buffTo.type : null, spdK: sup.buffTo ? sup.buffTo.spdK : 0, lead: __sq.sq.leader.type }; });
      await ev(() => __sq.step(1)); await shot('2-linked');
      ok(K.w >= 0 && K.spdK > 1 && K.lead === 'a_conduct', 'the support leads and links to a squad-mate (a haste link from a conductor)', K);
      // line of sight between the two is cut: the link goes
      const X = await ev(() => { const b = __hp.app.battle, sup = __sq.role('support')[0], t = sup.buffTo, F = b.tactics.forms, los = b.world.los, c0 = F.stats.linkCut; b.world.los = (x0, z0, x1, z1) => (Math.abs(x0 - sup.x) < 0.01 && Math.abs(z0 - sup.z) < 0.01 ? false : los(x0, z0, x1, z1)); __sq.step(1.2); const r = { cut: F.stats.linkCut - c0, spdK: t.spdK, linked: !!sup.buffTo }; b.world.los = los; __sq.step(1.5); r.back = !!sup.buffTo; return r; });
      ok(X.cut >= 1 && X.spdK === 1 && !X.linked && X.back, 'breaking line of sight cuts the link (and it comes back with the line)', X);
      const L = await ev(() => { const sup = __sq.role('support')[0], t = sup.buffTo; const f = __sq.fall(); return { ...f, spdK: t ? t.spdK : 1, buffBy: t ? !!t.buffBy : false }; });
      await shot('3-support-down'); ok(L.broken && L.spdK === 1 && !L.buffBy, 'defeating the support ends the link and breaks the cell', L);
    } else if (sc === 'line') {
      if (!(await arena('line', [['grunt', 3]], 20))) throw new Error('the squad could not be set up');
      const H = await ev(() => { const sq = __sq.sq, w = __sq.until(() => sq.fstate === 'hold', 20), L = sq.leader, o = sq.members.find((m) => m !== L); return { w, k: +(L.maxHp / o.maxHp).toFixed(2), lat: sq.members.map((m) => +m.slot.lat.toFixed(1)).sort((a, b) => a - b) }; });
      await shot('2-holding'); ok(H.w >= 0, 'the line walks in and holds at its range', H); ok(H.k > 1.2, 'the leader is the sturdy one', H);
      // the player walks round to its side: the line turns to face; then steps inside its reach: it gives ground as one
      const T = await ev(() => { const b = __hp.app.battle, p = b.player, sq = __sq.sq, d = Math.hypot(p.x - sq.ax, p.z - sq.az), a = sq.fa + 1.2; p.x = __sq.px = sq.ax + Math.sin(a) * d; p.z = __sq.pz = sq.az + Math.cos(a) * d; __sq.look = null; __sq.step(3); const o = {}, worst = () => { let w = 0; for (const m of sq.members) if (!m.mv && !(m.exposeT > 0) && b.tactics.post(m, o)) w = Math.max(w, Math.hypot(o.x - m.x, o.z - m.z)); return w; }; const t = __sq.until(() => worst() < 3, 10); const want = Math.atan2(p.x - sq.ax, p.z - sq.az), off = Math.abs(Math.atan2(Math.sin(want - sq.fa), Math.cos(want - sq.fa))); return { off: +off.toFixed(2), worst: +worst().toFixed(1), t }; });
      ok(T.off < 0.3 && T.t >= 0, 'the line turns to face the player and its members are back in their places within seconds', T);
      const G = await ev(() => { const p = __hp.app.battle.player, sq = __sq.sq, d0 = 2.5; p.x = __sq.px = sq.ax + Math.sin(sq.fa) * d0; p.z = __sq.pz = sq.az + Math.cos(sq.fa) * d0; __sq.step(3); return { d0, d1: +Math.hypot(p.x - sq.ax, p.z - sq.az).toFixed(1) }; });
      ok(G.d1 > G.d0 + 1, 'pressed inside its reach, the line gives ground', G);
      const C = await ev(() => { const sq = __sq.sq, m = sq.members.find((q) => q !== sq.leader); m.takeDamage(1e7, {}); __sq.step(1.5); return { lat: sq.members.map((q) => +q.slot.lat.toFixed(1)).sort((a, b) => a - b), tpl: sq.tpl }; });
      await shot('3-closed-up'); ok(C.tpl === 'line' && C.lat.length === 2 && Math.abs(C.lat[1] - C.lat[0]) < 3.5, 'the line closes the gap a fallen member leaves', C);
      const L = await ev(() => __sq.fall()); await shot('4-leader-down'); ok(L.broken, 'the line breaks when its leader falls', L);
    } else if (sc === 'drop') {
      // the drop shape (spawn option `form`, entries.js): a wall lands plates shoulder to shoulder in front, guns behind
      const p0 = await ev((th) => __sq.prep('m1', th), th); if (!ok(!p0.err, 'arena', p0.err)) throw new Error('no arena');
      const D = await ev(() => { const b = __hp.app.battle, p = b.player, x = p.x + Math.sin(__sq.a) * 20, z = p.z + Math.cos(__sq.a) * 20, fa = Math.atan2(p.x - x, p.z - z);
        const u = (type, role) => ({ type, role, def: { radius: type === 'shield' ? 1.2 : 1 }, swarm: false });
        const s = b.tactics.forms.dropForm('wall')([u('sniper', 'ranged'), u('shield', 'front'), u('mortar', 'ranged'), u('shield', 'front'), u('shield', 'front')], x, z);
        return s.map((q) => ({ t: q.u.type, row: q.row, fwd: +((q.x - x) * Math.sin(fa) + (q.z - z) * Math.cos(fa)).toFixed(1), lat: +((q.x - x) * Math.cos(fa) - (q.z - z) * Math.sin(fa)).toFixed(1) })); });
      const pl = D.filter((q) => q.t === 'shield'), back = D.filter((q) => q.t !== 'shield'), lats = pl.map((q) => q.lat).sort((a, b) => a - b);
      ok(D[0].t === 'shield' && pl.every((q) => q.row === 0 && Math.abs(q.fwd) < 1.6) && lats[2] - lats[0] < 7.5 && lats[1] - lats[0] > 1.8, 'a wall lands plates shoulder to shoulder in the front row, first', D);
      ok(back.every((q) => q.row > 0 && q.fwd < -4), 'its guns land behind the plates', D);
      // the first leader's hull: raised once, and never stacked on a kind armour.js already raised; an elite leader gets the mid-boss kit
      const K = await ev(() => { const out = {}; for (const [tpl, list, key] of [['line', [['heavy', 2]], 'heavy'], ['line', [['x_grunt', 1], ['grunt', 1]], 'elite']]) { for (const e of __hp.app.battle.enemies) e.alive = false; __sq.spawn(tpl, list, 16); __sq.step(2.5); const sq = __sq.sq, L = sq.leader, o = sq.members.find((m) => m !== L && m.alive); out[key] = { k: +(L.maxHp / o.maxHp).toFixed(2), kit: L.bk !== undefined && L.bk !== null, lead: L.type, elite: !!L.def.elite }; } return out; });
      ok(K.heavy.k < 1.1, 'a leader of a kind already raised is not raised again on top', K);
      ok(K.elite.elite && K.elite.kit, 'an elite leading a formation gets the mid-boss kit', K);
    } else if (sc === 'teach') {
      // the real missions: the post nearest the start holds the formation the mission teaches; walk up and let it notice
      for (const [id, tpl] of [['m1', 'line'], ['m2', 'hunters'], ['m3', 'pack'], ['m4', 'wall'], ['m6', 'nest'], ['m7', 'battery'], ['m8', 'cell']]) {
        const r = await ev(async ([id, th]) => {
          const hp = __hp, app = hp.app; hp.theme(th); await hp.start(id, { warm: false }); hp.hold(true); const b = app.battle, p = b.player;
          for (let i = 0; i < 600 && b.state !== 'play'; i++) hp.step(1 / 60, 1, false); b.state = 'play'; p.control = true; p.y = 0;
          if (b.director) { b.director.reinforce = () => {}; b.director.intro = null; b.director.introQ = []; } b.obj = Object.assign(b.obj || {}, { waves: [], wave: 99 });
          hp.step(1 / 60, 120, false);
          const T = b.tactics, sq = T.all.find((q) => q.teach && q.members.length); if (!sq) return { err: 'no taught post: ' + T.readout() };
          __sq.sq = sq; const W = b.world, R = app.px.right; let bx = null, bz = 0, bd = 1e9;
          // a spot in plain sight of every member, and close enough to one of them that the post cannot miss the player
          for (let a = 0; a < 6.28; a += 0.2) for (const r of [14, 12, 16, 10]) { const x = sq.cx + Math.sin(a) * r, z = sq.cz + Math.cos(a) * r; if (!W.inside(x, z) || (b.structs && b.structs.heightAt && b.structs.heightAt(x, z, 0) !== 0) || !sq.members.every((m) => W.los(x, z, m.x, m.z)) || !sq.members.some((m) => Math.hypot(m.x - x, m.z - z) < 10.5) || sq.members.some((m) => Math.hypot(m.x - x, m.z - z) < 6)) continue; const sc = -((sq.cx - x) * R.x + (sq.cz - z) * R.z); if (sc < bd) { bd = sc; bx = x; bz = z; } }
          if (bx === null) return { err: 'nowhere to stand near the post' };
          const before = { tpl: sq.tpl, asleep: !!sq.members[0].post.asleep, kinds: sq.members.map((m) => m.type).join(',') };
          p.x = bx; p.z = bz; b.cam.x = bx; b.cam.z = bz; __sq.px = bx; __sq.pz = bz; __sq.look = null; __sq.step(1.5);
          return { before, awake: !sq.members[0].post.asleep };
        }, [id, th]);
        if (!ok(!r.err, id + ' taught post', r.err)) continue;
        if (SHOTS) { await ev(() => __hp.step(0, 1, true)); await page.screenshot({ path: `${SHOTS}/teach-${th}-${id}-1-noticed.png` }); }
        const l = await ev(() => { __sq.step(7); const b = __hp.app.battle, F = b.tactics.forms; return { state: __sq.sq.fstate, met: F.stats.met, hints: F.stats.hints || 0 }; });
        if (SHOTS) { await ev(() => __hp.step(0, 1, true)); await page.screenshot({ path: `${SHOTS}/teach-${th}-${id}-2-formed.png` }); }
        ok(r.before.tpl === tpl && r.before.asleep && r.awake, id + ': the taught formation stands asleep at the nearest post and wakes when approached', r);
        ok(l.met[tpl] === 1 && l.hints === 1, id + ': it is named and its hint line is shown once', l);
      }
    }
  } catch (e) { fails.push(`${tag}: ${(e instanceof Error ? e.message : String(e)).slice(0, 300)}`); }
  for (const e of errors) if (/pageerror/.test(e)) fails.push(`${tag}: ${e.slice(0, 240)}`);
  await close();
}
await site.close();
for (const n of notes) console.log(n);
for (const f of fails) console.log('FAIL ' + f);
console.log(fails.length ? `squads: ${fails.length} failed` : `squads: ok (${list.join(', ')} in ${themes.join(' and ')})`);
process.exit(fails.length ? 1 : 0);
