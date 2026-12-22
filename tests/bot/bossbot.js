// @ts-check
// Boss test players (loaded into the page with addScriptTag; see boss.mjs for the runner).
//   __boss({ id, th, mode, kit, diff, limit, loadout })  -> one boss fight, measured
// It starts the mission, skips straight to the boss (the same way for every mode, so runs compare), and fights it:
//   mode 'still' : never moves, never dashes, shoots the boss. It must LOSE every boss.
//        'old'   : the old test player's movement (harness.js): steps out of a mark once it is standing in one, dashes after
//                  0.3 s inside. It cannot tell when a mark lands, walks into fresh ones, and ignores everything unmarked.
//        'dodge' : reads marks as a person does: knows when each one lands, leaves in time (walks if there is time, dashes
//                  if not, dashes THROUGH a travelling ring), does not walk into a mark that is about to land, keeps moving
//                  across the boss's line of fire between marks, closes in while the boss is down. It must win with skill.
// All three shoot the same way: the frame's own sustained output with a hit share, as steady damage on the boss when it is
// within reach and can be hurt (on its minders or on whatever is nearest otherwise).
// What comes back: fight length, win/lose, hull lost, damage split by source (marked = the player was inside a ground mark
// as it landed, or the hit carried an attack's name; unmarked = everything else), the largest single hit, and per attack how
// often it was used and how often a use hit. Bosses on bosskit report per-attack figures themselves (g.bk.stats).
(() => {
  const HIT = 0.62;
  const KITS = {
    k4: { core: 'core_heavy', arms: 'arms_heavy', wl: 'w_chain', wr: 'w_burst', bl: 'b_missile' },
    k7: { core: 'core_bao', head: 'head_heavy', arms: 'arms_gyro', legs: 'legs_quad', wl: 'w_chain', wr: 'w_tesla', bl: 'b_mortar', br: 'b_repair' },
    k10: { core: 'core_mammoth', head: 'head_boar', arms: 'arms_gyro', legs: 'legs_tread', wl: 'w_kernel', wr: 'w_tesla', bl: 'b_arty', br: 'b_medic' },
  };
  const BASE = { legs: 'legs_biped', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_none' };
  // is (x, z) inside mark h, grown by m? -> [outX, outZ, depth] (the short way out) or null
  const inside = (h, x, z, m) => {
    const dx = x - h.x, dz = z - h.z, s = Math.sin(h.a || 0), c = Math.cos(h.a || 0);
    if (h.k === 'c') { const d = Math.hypot(dx, dz); if (h.holes) for (const q of h.holes) if (Math.hypot(x - q.x, z - q.z) < q.r - m) return null; /* a hollow middle (drawn as a blue ring): safe ground */ return d < h.r + m ? [dx / (d || 1), dz / (d || 1), h.r + m - d] : null; }
    if (h.k === 'r') { const al = dx * s + dz * c, ac = dx * c - dz * s; if (al > -m && al < h.len + m && Math.abs(ac) < h.wid / 2 + m) { const sg = ac >= 0 ? 1 : -1; return [c * sg, -s * sg, h.wid / 2 + m - Math.abs(ac)]; } return null; }
    const d = Math.hypot(dx, dz); if (d > h.r + m) return null; let da = Math.atan2(dx, dz) - h.a; da = Math.atan2(Math.sin(da), Math.cos(da)); const half = (h.half || 0.6) + m / Math.max(1, d); if (Math.abs(da) > half) return null;
    const sg = da >= 0 ? 1 : -1, ang = Math.atan2(dx, dz), out = (h.r + m - d) < d * (half - Math.abs(da));
    return out ? [dx / (d || 1), dz / (d || 1), h.r + m - d] : [Math.cos(ang) * sg, -Math.sin(ang) * sg, d * (half - Math.abs(da))];
  };
  // The reading player is a person, not an oracle: it sees a mark REACT seconds after it is drawn, and now and then (LAPSE of
  // attacks) it is looking elsewhere and only sees it when LATE of its wind-up has gone. An attack that turns one lapse into a
  // certain hit shows up in the per-attack figures; one that a late dash still clears does not.
  let REACT = 0, LAPSE = 0, LATE = 0.7, NOW = 0; const seen = new Map();
  const seeAt = (h) => { if (h._see !== undefined) return h._see; const key = (h.atk || h.kind) + ':' + Math.round((NOW - h.t) / 2.5); /* the marks of one attack are drawn together: one roll for all of them */ let d = seen.get(key); if (d === undefined) { d = Math.random() < LAPSE; seen.set(key, d); if (seen.size > 400) seen.clear(); } return (h._see = d ? Math.max(REACT, LATE * h.T) : REACT); };
  // A mark that still slides with the player one for one (bosskit `chase` with k 1, before its lock) cannot be left: walking
  // away moves it along, and a dash spent on it is wasted. A person waits for it to lock, then steps or dashes out; so does
  // the bot (SLIDE, refreshed every step from the kit's live strikes). A partial drift (k under 1) is still worth leaving.
  let SLIDE = new Set();
  const slides = (g) => { SLIDE = new Set(); const S = g.bk && g.bk.strikes; if (S) for (const o of S) if (o.h && o.chase && (o.chase.k ?? 1) >= 0.99 && o.t > o.chase.lock) SLIDE.add(o.h); };
  const hostile = (h) => !h.dead && h.kind !== 'heal' && h.kind !== 'own' && h.kind !== 'fake' && !h.safe && !SLIDE.has(h) && !(REACT > 0 && !h.full && h.t < seeAt(h));
  // what is drawn on the ground: the live marks, and (for the reading player) burning ground, which is as plain to see
  let ZM = [], HZ = [];
  const marks = (g) => { const L = g.tele ? g.tele.live : []; return ZM.length || HZ.length ? L.concat(ZM, HZ) : L; };
  // marks the game draws outside the telegraph system, which a person reads just the same: an arena hazard's ground mark
  // (zones.js pending: 1.3 s), and the shadow lane a toppling prop throws before it lands (destruct.js falling). Refreshed
  // every step, so a hit landing this step still finds the mark it came from.
  const hazards = (g) => {
    HZ = []; slides(g);
    const Z = g.zones && g.zones.pending; if (Z) for (const p of Z) HZ.push({ k: 'c', x: p.x, z: p.z, r: 3.2, a: 0, T: 1.3, t: Math.max(0, 1.3 - p.t), kind: 'hazard' });
    const D = g.level && g.level.destruct && g.level.destruct.falling; if (D) for (const f of D) if (!f.done && f.tall && f.o) HZ.push({ k: 'r', x: f.o.x, z: f.o.z, a: Math.atan2(f.fx, f.fz), len: f.hh + 0.6, wid: f.wid + 1, T: f.T, t: f.t, kind: 'hazard' });
  };
  const toAxis = (px, dx, dz) => { const rx = px.right.x, rz = px.right.z, rl = Math.hypot(rx, rz) || 1, ux = -px.viewDir.x, uz = -px.viewDir.z, ul = Math.hypot(ux, uz) || 1; return [dx * rx / rl + dz * rz / rl, dx * ux / ul + dz * uz / ul]; };
  const yieldNow = () => /** @type {Promise<void>} */ (new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }));

  // the old test player's way out: the sum of the short ways out of every mark it is standing in
  const escapeOld = (g, x, z) => { let ex = 0, ez = 0, any = false; const T = marks(g); for (const h of T) { if (!hostile(h)) continue; const q = inside(h, x, z, 0.9); if (q) { any = true; const w = 1 + q[2]; ex += q[0] * w; ez += q[1] * w; } } if (!any) return null; const l = Math.hypot(ex, ez); if (l < 0.05) { for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, tx = x + Math.sin(a) * 6, tz = z + Math.cos(a) * 6; if (!T.some((h) => hostile(h) && inside(h, tx, tz, 0.9))) return [Math.sin(a), Math.cos(a)]; } return [1, 0]; } return [ex / l, ez / l]; };

  // ---- the reading player ------------------------------------------------------------------------------------------
  // when does mark h land, from now? (a `full` mark is live right now)
  const left = (h) => (h.full ? 0 : Math.max(0, h.T - h.t));
  // is (x, z) hit by anything that lands between t0 and t1 from now?
  // does mark h threaten (x, z)? A mark that needs a line of sight (h.los: where it comes from) does not reach behind cover.
  const threat = (g, h, x, z, m) => { const q = inside(h, x, z, m); if (!q) return null; if (h.los && g.world.los && !g.world.los(h.los.x, h.los.z, x, z)) return null; return q; };
  const hitAt = (g, x, z, t0, t1, m) => { for (const h of marks(g)) { if (!hostile(h)) continue; const L = left(h); if (L > t1 || L < t0 - 0.2) continue; if (threat(g, h, x, z, m)) return h; } return null; };
  const DIRS = 16, RADII = [1.6, 3, 4.5, 6.5, 9, 12];
  // the nearest place that is clear of every mark landing before we could be told to move again, reachable before the first
  // mark on the way lands. -> { x, z, d, dash } or null (nowhere: stay and take it)
  function wayOut(g, pl, speed, dashLen, canDash, horizon) {
    const W = g.world; let best = null, bs = 1e9; const C = [];
    for (const r of RADII) for (let i = 0; i < DIRS; i++) { const a = (i / DIRS) * 6.283; C.push([pl.x + Math.sin(a) * r, pl.z + Math.cos(a) * r, false]); }
    // the hollow middle of a mark is a place to go too, however far (an ultimate's safe zone)
    for (const h of marks(g)) if (hostile(h) && h.holes) for (const q of h.holes) { const d = Math.hypot(pl.x - q.x, pl.z - q.z) || 1, k = Math.max(0, q.r - 2.2) / d; C.push([q.x + (pl.x - q.x) * k, q.z + (pl.z - q.z) * k, true]); }
    for (const [x, z, hole] of C) {
      const r = Math.hypot(x - pl.x, z - pl.z); if (r < 0.3) continue;
      if (!hole && W.inside && !W.inside(x, z)) continue;
      if (!hole && W.los && !W.los(pl.x, pl.z, x, z)) continue;
      if (hitAt(g, x, z, 0, horizon + (hole ? 2 : 0), hole ? 0.4 : 1.15)) continue; // the place itself must stay clear
      const walk = r / speed, ux = (x - pl.x) / r, uz = (z - pl.z) / r;
      // on foot: every point of the walk must be left before whatever lands on it does
      let okWalk = true; for (let k = 1; k <= 3 && okWalk; k++) { const u = k / 4, mx = pl.x + ux * r * u, mz = pl.z + uz * r * u, at = walk * (u + 0.25); for (const h of marks(g)) { if (!hostile(h)) continue; if (left(h) < at + 0.12 && threat(g, h, mx, mz, 0.9)) { okWalk = false; break; } } }
      // the first mark we are standing in must not land before we are out of it
      const first = hitAt(g, pl.x, pl.z, 0, walk + 0.1, 0.9);
      if (first) { const q = inside(first, pl.x, pl.z, 0.9), need = (hole || !q ? r : Math.min(r, q[2])) / speed; if (left(first) < need + 0.1) okWalk = false; }
      const dashOk = canDash && (r <= dashLen + 1 || (hole && left(first || { T: 9, t: 0 }) > (r - dashLen) / speed));
      let score = r + (okWalk ? 0 : dashOk ? 3 : 40);
      if (!hole && g.boss && g.boss.alive) { const d = Math.hypot(x - g.boss.x, z - g.boss.z); if (d < (g.boss.radius || 2) + 3) score += 6; }
      if (score < bs) { bs = score; best = { x, z, d: r, dash: !okWalk && dashOk }; }
    }
    return best;
  }

  /** @type {any} */ (window).__boss = async ({ id, th = 'horror', mode = 'dodge', kit = null, diff = null, limit = 420, loadout = null, react = 0.3, lapse = 0.15, hold = false, full = false, closeAfter = 0, mini = false, pre: prePlay = false, bot = null, mend = false, use = false }) => {
    const hp = window.__hp, app = hp.app, errs = [];
    // blind: reads and dodges every mark like dodge, but never uses an opening (holds fire through the recovery after each
    // attack and through downs, does not close in on a downed boss): the player the soft enrage is for — its fight must still end by about 6 min
    const blind = mode === 'blind';
    REACT = mode === 'dodge' || blind ? react : 0; LAPSE = mode === 'dodge' || blind ? lapse : 0;
    Object.assign(app.save.loadout, BASE, kit ? KITS[kit] : null, loadout || null);
    hp.theme(/** @type {any} */ (th)); if (diff != null) { app.save.settings.diff = +diff; if (app.applySettings) app.applySettings(); }
    // pre (with full; boss.mjs PRE=1, needs harness.js on the page): the mission up to the boss is played by harness.js __play
    // (its mission player, on a held clock), which hands over here the moment the boss is up; this bot then fights it.
    const W0 = /** @type {any} */ (window), atBoss = (b0) => { const b = b0.boss; if (!b || !b.alive || b.untargetable) return false; if (id === 'm9' && b.bk) return true; return b.isBoss !== false && b.state !== 'drop' && b.state !== 'intro' && !(b.packK > 0) && !(b.unfoldMul > 0) && !b.dropping && !(b0.runners || []).includes(b); };
    const preRun = full && prePlay && W0.__play ? await W0.__play({ id, th, K: 8, limit: 1500, diff, kit, bot, mend, use, held: true, until: atBoss }) : null;
    if (preRun ? preRun.state === 'failed' : !(await hp.start(id))) return { id, th, mode, state: 'failed', errs: ['mission set-up failed'] };
    hp.hold(true); // only this script moves the clock from here on
    const g = app.battle, pl = g.player, W = g.world, inp = app.input, px = app.px, dt = 1 / 60;
    const n = (parseInt(id.slice(1), 10) || 1) - 1, st = pl.stats || {};
    const gun = (((st.dpsL || 0) + (st.dpsR || 0)) * HIT || 150) * (kit || loadout ? 1 : 1 + 0.045 * n); // as harness.js: guns and hull improve a little each mission
    if (!kit && !loadout && !preRun) { pl.maxHp *= 1 + 0.07 * n; pl.hp = pl.maxHp; } // (__play has already done this for a pre run)
    let want = [0, 0], dash = false;
    const oa = inp.axis.bind(inp), oh = inp.hit.bind(inp), od = inp.down ? inp.down.bind(inp) : null;
    // use (KITUSE=1): the rest of the kit as a person uses it in the fight too (kituse.js): the mending pack, the driver's special
    // before a hit it cannot leave, the back launcher on its own clock on what the guns are on
    const KU = use && W0.__kit ? W0.__kit({ pl, mend }) : null, BK = use && W0.__kit ? W0.__kit.back(st, HIT) : null; let backT = 3, backs = 0;
    inp.axis = () => want; inp.hit = (...k) => (k.includes('Space') && dash ? (dash = false, true) : KU && KU.hit(k) ? true : oh(...k));
    const step = () => { try { hazards(g); g.update(dt, inp); } catch (e) { errs.push((e instanceof Error ? e.message : String(e)).slice(0, 140)); return false; } return true; };

    // ---- to the boss ----
    const cfg = g.mission.obj, O = g.obj; let skipT = 0, boss = null;
    const others = () => { for (const e of g.enemies) if (e.alive && e !== g.boss && !e.isBoss && !(e.def && e.def.boss)) { try { if (e.die) e.die(true); else e.alive = false; } catch (err) { e.alive = false; } } g.pending = g.pending.filter((s) => s.boss); };
    const live = (b) => b && b.alive && !b.untargetable && b.state !== 'drop' && b.state !== 'intro' && !(b.packK > 0) && !(b.unfoldMul > 0) && !b.dropping; // landed, unfolded, and its turn to act
    // full: play the WHOLE mission first (its rounds, squads and objective) with the same reading of marks, and carry what
    // is left of the hull into the boss: the health a real player brings to it. Reported as pre (time, hull lost) + the fight.
    let pre = null;
    if (preRun) {
      if (preRun.state === 'lost' || !pl.alive || pl.hp <= 0) { inp.axis = oa; inp.hit = oh; hp.hold(false); return { id, th, mode, full: true, pre: 'play', state: 'lost-pre', preT: preRun.t, preLost: preRun.lostPct, errs: errs.concat(preRun.errs || []) }; }
      if (preRun.state === 'until') boss = g.boss;
      pre = { t: preRun.t, lost: preRun.lostPct, hpIn: Math.round(100 * pl.hp / pl.maxHp) }; if (preRun.errs && preRun.errs.length) errs.push(...preRun.errs);
    } else if (full) {
      const fl = W.makeFlow(), fo = { x: 0, z: 0 }; let ft = 0, lh = pl.hp, lostP = 0, stT = 0, mv = 0, sx = pl.x, sz = pl.z, side = 0, sideS = 1;
      const speed0 = Math.max(5, st.speed || 8), di = st.dash || {}, dl = Math.max(3, (di.speed || 24) * (di.time || 0.22));
      for (let i = 0; ; i++) {
        if (!step()) break;
        if (i % 240 === 239) await yieldNow();
        if (g.state === 'lost' || !pl.alive || pl.hp <= 0) { inp.axis = oa; inp.hit = oh; hp.hold(false); return { id, th, mode, full: true, state: 'lost-pre', preT: Math.round(g.time), preLost: Math.round(100 * (lostP + Math.max(0, lh - pl.hp)) / pl.maxHp), errs }; }
        if (g.state === 'won') break;
        if (g.state !== 'play') continue;
        NOW = g.time;
        if (pl.hp < lh) lostP += lh - pl.hp; lh = pl.hp;
        const b = g.boss;
        if (b && b.isBoss !== false && live(b) && !(g.runners || []).includes(b)) { boss = b; break; }
        if (b && id === 'm9' && b.alive && !b.untargetable && b.bk) { boss = b; break; }
        if (g.time > 1500) break;
        // move: out of anything about to land, else toward the objective (as harness.js picks it), else the nearest hostile
        let dir = [0, 0];
        const danger = hitAt(g, pl.x, pl.z, 0, 2.6, 0.95);
        if (danger) { const out = wayOut(g, pl, speed0, dl, pl.dashCd <= 0 && pl.dashT <= 0, 2.6); if (out) { const l = Math.hypot(out.x - pl.x, out.z - pl.z) || 1; dir = [(out.x - pl.x) / l, (out.z - pl.z) / l]; if (out.dash) dash = true; } }
        else {
          let gl = null, stop = 1.2;
          if (O.type === 'hold' && O.pts) { gl = O.pts[Math.min(O.i, O.pts.length - 1)]; stop = 1.5; }
          else if (O.type === 'escort' && g.convoy) { gl = { x: g.convoy.x + 2.6, z: g.convoy.z + 1 }; stop = 2; }
          else if (g.structs && g.structs.goal) { gl = g.structs.goal(); if (O.type === 'hunt' || O.type === 'exterminate' || O.type === 'rush') stop = 10; }
          if (!gl) { let q0 = 1e9; for (const e of g.enemies) if (e.alive && !(e.post && e.post.asleep)) { const q = (e.x - pl.x) ** 2 + (e.z - pl.z) ** 2; if (q < q0) { q0 = q; gl = e; stop = 10; } } }
          if (gl) {
            const d = Math.hypot(gl.x - pl.x, gl.z - pl.z), clear = !W.los || W.los(pl.x, pl.z, gl.x, gl.z);
            if (d > stop || !clear) { if ((ft -= dt) <= 0) { ft = 0.6; W.computeFlow(fl, gl.x, gl.z); } if (d > 4 && W.flowDir(fl, pl.x, pl.z, fo)) dir = [fo.x, fo.z]; else dir = [(gl.x - pl.x) / (d || 1), (gl.z - pl.z) / (d || 1)]; }
            else if (stop >= 8 && d > 1) {
              // circle-strafe when engaged at stand-off with a clear line of sight so shield fronts and flamer cones are flanked
              const ux = (gl.x - pl.x) / d, uz = (gl.z - pl.z) / d, push = d < 6.5 ? -0.45 : 0;
              dir = [-uz * sideS + ux * push, ux * sideS + uz * push];
            }
          }
          if (side > 0) { side -= dt; if (dir[0] || dir[1]) dir = [-dir[1] * sideS, dir[0] * sideS]; }
        }
        want = dir[0] || dir[1] ? toAxis(px, dir[0], dir[1]) : [0, 0];
        mv += Math.hypot(pl.x - sx, pl.z - sz); sx = pl.x; sz = pl.z; if ((stT += dt) > 3) { if (mv < 1.2 && (want[0] || want[1])) { dash = true; side = 1.2; sideS = -sideS; } stT = 0; mv = 0; }
        // guns: the nearest thing in reach (runners first, as a person would)
        let tg = null, q0 = 28 * 28;
        // straight fire needs a clear line (flyers excepted) and stops on a linked wall's front, as harness.js `los` does (asked by cmb-squads2)
        for (const e of g.enemies) if (e.alive && !e.untargetable && !(e.post && e.post.asleep)) { const q = (e.x - pl.x) ** 2 + (e.z - pl.z) ** 2; if (q < q0 && (!W.los || (e.def && e.def.fly) || W.los(pl.x, pl.z, e.x, e.z))) { q0 = q; tg = e; } }
        for (const s of g.structures || []) if (s.alive && s.team !== 0 && s !== g.convoy && s.kind !== 'convoy') { const q = (s.x - pl.x) ** 2 + (s.z - pl.z) ** 2; if (q < q0) { q0 = q; tg = s; } }
        for (const r of g.runners || []) if (r.alive && (r.x - pl.x) ** 2 + (r.z - pl.z) ** 2 < 28 * 28) tg = r;
        if (tg && tg.takeDamage) { const dx = tg.x - pl.x, dz = tg.z - pl.z, l = Math.hypot(dx, dz) || 1; const wh = tg.def && g.tactics && g.tactics.wallHit ? g.tactics.wallHit(pl.x, pl.z, dx / l, dz / l, l) : null; if (wh && wh.e && wh.e !== tg && wh.e.alive && wh.t < l - 0.6) tg = wh.e; const ex = tg.x - pl.x, ez = tg.z - pl.z, el = Math.hypot(ex, ez) || 1, r = tg.radius || 1; try { tg.takeDamage(gun * dt, { x: tg.x - (ex / el) * r, z: tg.z - (ez / el) * r, y: 1.5, dx: ex / el, dz: ez / el, kind: 'bullet', bot: true }); } catch (e) { errs.push('dmg ' + (e instanceof Error ? e.message : String(e)).slice(0, 100)); } }
      }
      pre = { t: Math.round(g.time), lost: Math.round(100 * lostP / pl.maxHp), hpIn: Math.round(100 * pl.hp / pl.maxHp) };
      want = [0, 0];
    }
    // mini (boss-fights, tests/bot/mini.mjs): the mission's mini-boss is the fight. Everyone else and the mission's boss stand
    // down first; whoever the mini-boss brings or calls (its escort and recruits) is part of its fight and stays.
    if (mini && !full) {
      for (let i = 0; i < 90; i++) { pl.hp = pl.maxHp; if (!step()) break; }
      const T = g.tactics; if (T) T.miniMade = true;
      // the mission's boss (m5, m10 are up from the start) is frozen out of the way, not killed: its death would end the mission
      const freeze = () => { const B = g.boss; if (!B || !B.alive || B._miniFrozen) return; B._miniFrozen = true; B.update = () => {}; B.state = 'intro'; B.untargetable = true; if (B.bk) { B.bk.gapT = 1e9; B.bk.force = null; } B.x += 600; B.z += 600; const r = B.mech ? B.mech.root : B.root || B.group; if (r) r.visible = false; };
      freeze();
      for (const e of g.enemies) if (e.alive && !e.mini && e !== g.boss) { try { if (e.die) e.die(true); else e.alive = false; } catch (err) { e.alive = false; } }
      g.pending = []; if (g.swarm && g.swarm.nests) g.swarm.nests.length = 0; if (g.swarm && g.swarm.plan) g.swarm.plan = [];
      let e = T && T.minis.find((m) => m.alive); if (!e && T) e = T.spawnMini(g.mission.id);
      if (e) { const q = W.freePoint ? W.freePoint(e.x, e.z, 5, 7) : null; if (q) { pl.x = q.x; pl.z = q.z; pl.vx = pl.vz = 0; } } // close: with a boss up a mini-boss only wakes when you walk right up to it
      for (let i = 0; e && i < 60 * 15 && !(e.mini.state === 'fight' && !e.untargetable && !(e.unfoldMul > 0) && i > 120); i++) { pl.hp = pl.maxHp; freeze(); if (!step()) break; if (i % 240 === 239) await yieldNow(); }
      if (e && e.mini.state === 'fight') boss = e;
      if (e && e.bk && g.bk) g.bk.statsFor = e.bk; // the kit's fight-wide figures follow the mini-boss, not the frozen mission boss (bosskit.js stats owner)
    }
    for (let i = 0; !full && !mini && i < 60 * 90; i++) {
      pl.hp = pl.maxHp; pl.alive = true;
      if (g.state === 'play') {
        skipT += dt;
        if (cfg.type === 'hunt' && !O.bossSpawned) { others(); O.wave = cfg.waves.length - 1; O.lastWaveAt = -99; O.waveT = 0; }
        if (id === 'm9' && g.vehMissions && !g.vehMissions.centre) { others(); g.vehMissions.t = Math.max(g.vehMissions.t, 90); O.update = () => {}; if (g.director) g.director.reinforce = () => {}; }
        const b = g.boss;
        if (b && b.isBoss !== false && live(b) && !(g.runners || []).includes(b)) { boss = b; break; }
        if (b && id === 'm9' && b.alive && !b.untargetable) { boss = b; break; }
      }
      if (!step()) break;
      if (i % 240 === 239) await yieldNow();
    }
    // (boss-fights) a mission with no boss played whole (FULL=1): it ends on its finale (game/finale.js); report the run and the finale
    if (!boss && full && pre) { const F = g.finale ? g.finale.stats : null; inp.axis = oa; inp.hit = oh; hp.hold(false); return { id, th, mode, full: true, state: g.state === 'won' ? 'won' : g.state === 'lost' ? 'lost' : 'timeout', t: Math.round(g.time), missionT: Math.round(g.time), lostPct: pre.lost, minHp: pre.hpIn, pre, finale: F ? { T: F.T, mini: F.mini, miniT: F.miniT, squad: F.squad, sqN: F.sqN, at: Math.round(F.started || 0), state: g.finale.state } : null, errs }; }
    if (!boss) { inp.axis = oa; inp.hit = oh; hp.hold(false); return { id, th, mode, state: 'no-boss', t: Math.round(g.time), errs }; }
    // stand the player a fair way off, unhurt, with nothing else decided yet
    if (!full) { const d = Math.hypot(boss.x - pl.x, boss.z - pl.z); if (d > 24 || d < 8) { const q = W.freePoint ? W.freePoint(boss.x, boss.z, 14, 18) : null; if (q) { pl.x = q.x; pl.z = q.z; pl.vx = pl.vz = 0; } } }
    if (!full) { pl.hp = pl.maxHp; if (pl.barrierMax !== undefined) pl.barrier = pl.barrierMax || 0; }
    // hold: the fight as the rule says it should be (bosskit.js bossFight): no reinforcements and no nests while the boss is up.
    // The director and the nests do this themselves once their gates are in; this makes a run on a build without them comparable.
    if (hold) {
      if (g.swarm && g.swarm.nests) g.swarm.nests.length = 0; // (groups are held by the game itself: battle.spawnGroup asks bossFight())
      const keep = {}; for (const q of cfg.escorts || []) keep[q[0]] = (keep[q[0]] || 0) + q[1]; // its own escort stays; what the empty field drew in while it was landing goes
      for (const e of g.enemies) { if (!e.alive || e === boss || e.isBoss) continue; const k = e.rtype || e.type; if (keep[k] > 0 && !(e.def && e.def.swarm)) { keep[k]--; continue; } try { if (e.die) e.die(true); else e.alive = false; } catch (err) { e.alive = false; } }
      g.pending = g.pending.filter((s) => s.boss);
      if (g.swarm && g.swarm.plan) g.swarm.plan = []; // a surge planned for later in the mission would arrive mid-fight only because the rounds were skipped
      if (g.tactics) g.tactics.miniMade = true;
      for (const e of (g.tactics && g.tactics.minis) || []) if (e.alive && e !== boss) { e.alive = false; const r = e.mech ? e.mech.root : e.root; if (r) r.visible = false; } // the optional mini-boss is another fight
    }

    // ---- the measurement: every hit on the player, with where it came from ----
    const S = { marked: 0, unmarked: 0, ground: 0, maxHit: 0, maxBy: '', hits: 0, by: {}, atk: {} };
    let lastKey = null, lastCd = null, lastI = null, curUse = null;
    const realTake = pl.takeDamage.bind(pl);
    pl.takeDamage = (d, info = {}) => {
      const before = pl.hp, r = realTake(d, info), lost = Math.max(0, before - pl.hp);
      if (!(lost > 0)) return r;
      let name = info.atk || null, mk = !!name;
      if (!mk) { for (const h of marks(g)) { if (!hostile(h) || h.kind === 'zone') continue; if (!h.full && h.t < h.T - 0.15) continue; if (inside(h, pl.x, pl.z, (pl.radius || 1) + 0.5)) { mk = true; name = h.atk || null; break; } } }
      if (mk && !name) name = lastKey || 'marked';
      const ground = !mk && info.kind === undefined; // burning ground and falling masonry (zones.js, destruct.js): a hazard you can see lying there, neither a mark nor a shot
      const key = mk ? name : ground ? 'ground' : 'unmarked:' + info.kind;
      if (mk) S.marked += lost; else if (ground) S.ground += lost; else S.unmarked += lost;
      S.hits++; S.by[key] = (S.by[key] || 0) + lost;
      if (lost > S.maxHit) { S.maxHit = lost; S.maxBy = key; }
      if (mk && !g.bk) { const A = S.atk[name] || (S.atk[name] = { uses: 0, hit: 0, dmg: 0 }); A.dmg += lost; if (curUse && curUse.key === name && !curUse.hit) { curUse.hit = true; A.hit++; } else if (!curUse || curUse.key !== name) A.hit++; }
      return r;
    };
    // a boss on the old fixed-order timer: read which attack it has just begun from its own bookkeeping
    const watchOld = () => { const M = boss._bm; if (!M || g.bk) return; if (lastCd !== null && M.cd > lastCd + 0.5) { const k = lastI !== null && M.i !== lastI ? M.set[(M.i - 1) % M.set.length] : 'forced'; if (!(M.ch === 0 && false)) { lastKey = k; const A = S.atk[k] || (S.atk[k] = { uses: 0, hit: 0, dmg: 0 }); A.uses++; curUse = { key: k, hit: false }; } } lastCd = M.cd; lastI = M.i; };

    // ---- the fight ----
    const flow = W.makeFlow(); let fT = 0; const o = { x: 0, z: 0 };
    const speed = Math.max(5, (st.speed || 8)), dashInfo = st.dash || {}, dashLen = Math.max(3, (dashInfo.speed || 24) * (dashInfo.time || 0.22));
    let inT = 0, strafe = 1, strafeT = 3, lost = 0, lastHp = pl.hp, minHp = 1, t = 0, dashes = 0, lastX = pl.x, lastZ = pl.z, stuckT = 0, moved = 0, sideT = 0, peakOthers = 0, othersBy = {};
    const canDash = () => pl.dashCd <= 0 && pl.dashT <= 0 && pl.energy >= ((dashInfo.cost || 0) * 0.5);
    const goTo = (x, z, stop) => { const d = Math.hypot(x - pl.x, z - pl.z); if (d <= stop) return [0, 0]; fT -= dt; if (fT <= 0) { fT = 0.5; W.computeFlow(flow, x, z); } let dx, dz; if (d > 6 && W.flowDir(flow, pl.x, pl.z, o)) { dx = o.x; dz = o.z; } else { dx = (x - pl.x) / d; dz = (z - pl.z) / d; } return [dx, dz]; };
    let state = 'play', steps = 0, ringSeen = -9, ringMiss = false;
    for (;;) {
      if (app.battle !== g) { state = 'gone'; break; }
      if (!step()) { state = 'error'; break; }
      steps++; if (steps % 180 === 0) await yieldNow();
      if (g.state === 'won' || g.state === 'bossdying' || !boss.alive) { state = 'won'; break; }
      if (g.state === 'lost' || !pl.alive || pl.hp <= 0) { state = 'lost'; break; }
      if (g.state !== 'play') continue;
      t += dt; NOW = t; if (t > limit) { state = 'timeout'; break; }
      if (pl.hp < lastHp) lost += lastHp - pl.hp; lastHp = pl.hp; minHp = Math.min(minHp, pl.hp / pl.maxHp);
      watchOld();
      if (steps % 30 === 0) { let c = 0; const by = {}; for (const e of g.enemies) if (e.alive && e !== boss && !(e.post && e.post.asleep)) { c++; const k = e.rtype || e.swarmType || e.type; by[k] = (by[k] || 0) + 1; } if (c > peakOthers) { peakOthers = c; othersBy = by; } }

      // ---- movement ----
      let dir = [0, 0];
      const bd = Math.hypot(boss.x - pl.x, boss.z - pl.z) || 1, bx = (boss.x - pl.x) / bd, bz = (boss.z - pl.z) / bd;
      const standOff = boss.static ? 19 : 13;
      // what to walk toward when nothing is in the way: a minder that screens the boss first, else the boss at stand-off
      let goal = boss, stop = standOff;
      if (boss.shielded && boss.nodes) { let q0 = 1e9; for (const nd of boss.nodes) if (nd.alive) { const q = (nd.x - pl.x) ** 2 + (nd.z - pl.z) ** 2; if (q < q0) { q0 = q; goal = nd; stop = 12; } } }      if (mode === 'still') dir = [0, 0];
      else if (mode === 'old') {
        const ev = escapeOld(g, pl.x, pl.z);
        if (ev) { dir = ev; inT += dt; if (inT > 0.3) { dash = true; dashes++; inT = 0; } }
        else { inT = 0; dir = goTo(goal.x, goal.z, stop); }
      } else {
        // 1. standing in something that lands soon: leave by the nearest way that works
        const horizon = 2.6, danger = hitAt(g, pl.x, pl.z, 0, horizon, 0.95);
        if (steps % 12 === 0) { ZM = []; for (const z of (g.zones && g.zones.list) || []) if (z.type === 'burn' && (z.team === 1 || z.team === 2) && z.t > 0.3) ZM.push({ k: 'c', x: z.x, z: z.z, r: z.r, a: 0, T: 1, t: 1, full: true, kind: 'zone' }); }
        const ring = (g.bk && g.bk.ringAt) ? g.bk.ringAt(pl.x, pl.z) : null; // a travelling ring about to reach us (bosskit): dash through it
        if (ring && NOW - ringSeen > 3) { ringSeen = NOW; ringMiss = Math.random() < LAPSE; } // now and then the timing is simply missed
        if (ring && ring.eta < 0.16 && canDash() && !ringMiss) { dir = [ring.dx, ring.dz]; dash = true; dashes++; }
        else if (ring && !ringMiss && ring.eta > 0.2 && (ring.reach + 1.2) / speed < ring.eta && (!W.inside || W.inside(pl.x - ring.dx * (ring.reach + 1.5), pl.z - ring.dz * (ring.reach + 1.5)))) dir = [-ring.dx, -ring.dz]; // there is time to back out of its reach altogether: the answer for a frame with no dash to spare
        else if (danger) {
          const out = wayOut(g, pl, speed, dashLen, canDash(), horizon);
          if (out) { const l = Math.hypot(out.x - pl.x, out.z - pl.z) || 1; dir = [(out.x - pl.x) / l, (out.z - pl.z) / l]; if (out.dash) { const first = hitAt(g, pl.x, pl.z, 0, 0.5, 0.95); if (first || left(danger) < out.d / speed + 0.1) { dash = true; dashes++; } } }
          else { const q = inside(danger, pl.x, pl.z, 0.95); dir = q ? [q[0], q[1]] : [-bx, -bz]; if (canDash() && left(danger) < 0.4) { dash = true; dashes++; } }
        } else {
          // 2. nothing landing here: keep range, and keep crossing the boss's line so aimed fire trails behind
          strafeT -= dt; if (strafeT <= 0) { strafeT = 2.2 + Math.random() * 2.5; strafe = -strafe; }
          const down = !blind && ((boss.bk && boss.bk.down > 0 && (boss.bk.down0 || 0) - boss.bk.down >= closeAfter) || boss.stunT > 0.4 || boss.exposeT > 0); // down or open: close in and stand (a typical player notices a down closeAfter s late)
          const wantD = down ? Math.min(standOff, 9) : stop, radial = bd > wantD + 2 ? 1 : bd < wantD - 3 ? -1 : 0;
          let dx, dz;
          if (goal !== boss) { const v = goTo(goal.x, goal.z, stop); dx = v[0]; dz = v[1]; if (!dx && !dz) { dx = -bz * strafe; dz = bx * strafe; } }
          else if (bd > 26) { const v = goTo(boss.x, boss.z, stop); dx = v[0]; dz = v[1]; }
          else { dx = bx * radial * 0.8 + (down ? 0 : -bz * strafe); dz = bz * radial * 0.8 + (down ? 0 : bx * strafe); }
          const l = Math.hypot(dx, dz);
          if (l > 0.01) {
            dx /= l; dz /= l;
            // 3. do not walk into a mark that lands before we would be through it, or off the arena
            const ax = pl.x + dx * 2.2, az = pl.z + dz * 2.2;
            if (hitAt(g, ax, az, 0, 1.6, 0.95) || (W.inside && !W.inside(ax, az))) { strafe = -strafe; strafeT = 1.5; const bx2 = pl.x - dx * 2.2, bz2 = pl.z - dz * 2.2; if (hitAt(g, bx2, bz2, 0, 1.6, 0.95)) { dx = 0; dz = 0; } else { dx = -dx; dz = -dz; } }
            dir = [dx, dz];
          }
        }
        if (sideT > 0) { sideT -= dt; if (!danger && (dir[0] || dir[1])) dir = [-dir[1], dir[0]]; }
      }
      want = dir[0] || dir[1] ? toAxis(px, dir[0], dir[1]) : [0, 0];
      if (KU) KU.tick({ soon: mode !== 'still' && !dash && !!hitAt(g, pl.x, pl.z, 0, 0.3, 0.6), near: bd < 20 }); // soon: a mark it has seen lands on it in a moment and it is not dashing out
      if (mode !== 'still') { moved += Math.hypot(pl.x - lastX, pl.z - lastZ); stuckT += dt; if (stuckT > 2.5) { if (moved < 1 && (want[0] || want[1])) { sideT = 1; strafe = -strafe; } stuckT = 0; moved = 0; } }
      lastX = pl.x; lastZ = pl.z;

      // ---- guns ----
      let tg = null;
      if (boss.alive && !boss.untargetable && !boss.shielded && bd < 28 + (boss.radius || 1)) tg = boss;
      if (blind && tg === boss && boss.bk && (boss.bk.down > 0 || boss.bk.state === 'recover')) tg = null; // it lets every punish window and every down go by (and shoots nothing else then either)
      if (mode === 'dodge' || blind) { // a person deals with what the boss has called in: whoever wards it first, then anyone close enough to be a nuisance
        let w = null, wq = 26 * 26, nq = 15 * 15, near = null;
        for (const e of g.enemies) { if (!e.alive || e.untargetable || e === boss) continue; const q = (e.x - pl.x) ** 2 + (e.z - pl.z) ** 2; if (e.bkWard && q < wq) { wq = q; w = e; } else if (q < nq) { nq = q; near = e; } }
        if (w || near) tg = w || near;
      }
      if (!tg) { let q0 = 28 * 28; const cand = []; for (const e of g.enemies) if (e.alive && !e.untargetable && e !== boss) cand.push(e); for (const s of g.structures || []) if (s.alive && s.team !== 0 && s !== g.convoy) cand.push(s); if (boss.nodes) for (const nd of boss.nodes) if (nd.alive && !cand.includes(nd)) cand.push(nd); for (const e of cand) { const q = (e.x - pl.x) ** 2 + (e.z - pl.z) ** 2; if (q < q0) { q0 = q; tg = e; } } }
      if (tg && tg.takeDamage) { const dx = tg.x - pl.x, dz = tg.z - pl.z, l = Math.hypot(dx, dz) || 1, r = tg.radius || 1; try { tg.takeDamage(gun * dt, { x: tg.x - (dx / l) * r, z: tg.z - (dz / l) * r, y: 1.5, dx: dx / l, dz: dz / l, kind: 'bullet', bot: true }); if (BK && (backT -= dt) <= 0 && l < 26) { backT = BK.cd; backs++; tg.takeDamage(BK.dmg, { x: tg.x, z: tg.z, y: 1.5, dx: dx / l, dz: dz / l, kind: 'missile', wc: BK.hv ? 'heavy' : '', hv: BK.hv, bot: true }); } } catch (e) { errs.push('dmg ' + (e instanceof Error ? e.message : String(e)).slice(0, 100)); state = 'error'; break; } }
    }
    pl.takeDamage = realTake; inp.axis = oa; inp.hit = oh; hp.hold(false);
    const K = g.bk && g.bk.stats ? g.bk.stats : null, atk = {};
    const src = K ? K.atk : S.atk;
    for (const k in src) { const A = src[k]; atk[k] = { uses: A.uses, hit: A.hit, rate: A.uses ? +(A.hit / A.uses).toFixed(2) : null, dmgPct: +(100 * A.dmg / pl.maxHp).toFixed(1) }; }
    const tot = S.marked + S.unmarked + S.ground; ZM = [];
    const by = {}; for (const k in S.by) by[k] = +(100 * S.by[k] / pl.maxHp).toFixed(1);
    return {
      id, th, mode, pre, missionT: Math.round(g.time), kit: kit || (loadout ? 'custom' : 'starter'), diff: app.save.settings.diff ?? 1, state, t: Math.round(t), boss: (boss.name && (Array.isArray(boss.name) ? boss.name[1] : boss.name)) || id,
      bossHp: Math.round(boss.maxHp), bossLeft: Math.round(100 * Math.max(0, boss.hp) / boss.maxHp) + '%', plHp: Math.round(pl.maxHp), gun: Math.round(gun),
      lostPct: Math.round(100 * lost / pl.maxHp), minHp: Math.round(minHp * 100), hits: S.hits, markedPct: Math.round(100 * S.marked / pl.maxHp), unmarkedPct: Math.round(100 * S.unmarked / pl.maxHp), groundPct: Math.round(100 * S.ground / pl.maxHp),
      unmarkedShare: tot ? +(S.unmarked / tot).toFixed(2) : 0, maxHitPct: +(100 * S.maxHit / pl.maxHp).toFixed(1), maxBy: S.maxBy, dashes, others: peakOthers, othersBy,
      kit2: K ? { staggers: K.staggers, parts: K.parts, enrage: K.enrage, phases: K.phases, grace: K.grace, feints: K.feints, breaks: K.breaks, parry: K.parry, downShare: K.fightT ? +(K.downT / K.fightT).toFixed(2) : 0, minGap: K.minGap < 90 ? +K.minGap.toFixed(2) : null } : null, atk, by, kitUse: KU ? { ...KU.stats, backs } : null, errs,
    };
  };
})();
