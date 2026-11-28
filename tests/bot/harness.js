// Balance-phase harness (scratch). Loaded into the page with addScriptTag.
//   __threat(types, seconds, count)  -> { type: [dpsStill, dpsDodge] } per hostile, stepped without rendering
//   __play({ id, th, K, limit })     -> a non-invulnerable scripted playthrough that dodges telegraphs and uses mend orbs
(() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const inside = (h, x, z, m) => {
    const dx = x - h.x, dz = z - h.z, s = Math.sin(h.a || 0), c = Math.cos(h.a || 0);
    if (h.k === 'c') { const d = Math.hypot(dx, dz); return d < h.r + m ? [dx / (d || 1), dz / (d || 1), h.r + m - d] : null; }
    if (h.k === 'r') { const al = dx * s + dz * c, ac = dx * c - dz * s; if (al > -m && al < h.len + m && Math.abs(ac) < h.wid / 2 + m) { const sg = ac >= 0 ? 1 : -1; return [c * sg, -s * sg, h.wid / 2 + m - Math.abs(ac)]; } return null; }
    const d = Math.hypot(dx, dz); if (d > h.r + m) return null; let da = Math.atan2(dx, dz) - h.a; da = Math.atan2(Math.sin(da), Math.cos(da)); const half = (h.half || 0.6) + m / Math.max(1, d); if (Math.abs(da) > half) return null;
    const sg = da >= 0 ? 1 : -1, ang = Math.atan2(dx, dz), out = (h.r + m - d) < d * (half - Math.abs(da));
    return out ? [dx / (d || 1), dz / (d || 1), h.r + m - d] : [Math.cos(ang) * sg, -Math.sin(ang) * sg, d * (half - Math.abs(da))];
  };
  // escape vector out of every live telegraph the point is in (null when clear)
  const escape = (g, x, z) => { let ex = 0, ez = 0, any = false; const T = g.tele ? g.tele.live : []; for (const h of T) { if (h.dead || h.kind === 'heal' || h.kind === 'own') continue; const q = inside(h, x, z, 0.9); if (q) { any = true; const w = 1 + q[2]; ex += q[0] * w; ez += q[1] * w; } } if (!any) return null; const l = Math.hypot(ex, ez); if (l < 0.05) { for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, tx = x + Math.sin(a) * 6, tz = z + Math.cos(a) * 6; if (!T.some((h) => !h.dead && h.kind !== 'heal' && h.kind !== 'own' && inside(h, tx, tz, 0.9))) return [Math.sin(a), Math.cos(a)]; } return [1, 0]; } /* dead centre of a mark (a toss lands where you stand): take the first way out that is not into another mark */ return [ex / l, ez / l]; };
  const toAxis = (px, dx, dz) => { const rx = px.right.x, rz = px.right.z, rl = Math.hypot(rx, rz) || 1, ux = -px.viewDir.x, uz = -px.viewDir.z, ul = Math.hypot(ux, uz) || 1; return [dx * rx / rl + dz * rz / rl, dx * ux / ul + dz * uz / ul]; };

  window.__threat = async (types, seconds = 20, count = 2, th = 'horror') => {
    const hp = window.__hp, app = hp.app, out = {};
    for (const type of types) for (const mode of (window.__modes || [0, 1])) {
      hp.theme(th); Object.assign(app.save.loadout, { legs: 'legs_biped', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_none' });
      await hp.start('m1'); // resolves once set-up and warm-up are done and the mission is running
      const b = app.battle, p = b.player, inp = app.input, px = app.px, mine = new Set();
      b.state = 'play'; for (let i = 0; i < 90; i++) b.update(1 / 60, inp);
      p.control = true;
      let Enemy = null; for (const e of b.enemies) if (e.mech && e.constructor && e.constructor.name !== 'Object') { Enemy = e.constructor; break; }
      for (const e of b.enemies) { e.alive = false; if (e.mech) e.mech.root.visible = false; }
      if (b.director) { b.director.reinforce = () => {}; b.director.squads.length = 0; b.director.intro = null; b.director.introQ = []; }
      if (b.swarm && b.swarm.nests) b.swarm.nests.length = 0;
      b.pending.length = 0; b.obj = Object.assign(b.obj || {}, { waves: [], wave: 99 });
      const range = 12, d0 = 9; let err = null;
      try { for (let i = 0; i < count; i++) { const a = (i / count) * 6.283 + 0.7, x = p.x + Math.sin(a) * d0, z = p.z + Math.cos(a) * d0; let e; if (type === 'swarm' || type === 'scuttler' || type === 'hopper') { for (let k = 0; k < 4; k++) { e = b.swarm.add(type, x + k * 0.5, z, {}); if (e) mine.add(e); } } else { e = new Enemy(b, type, x, z, { plain: true, noMod: true, noSquad: true }); b.enemies.push(e); mine.add(e); } } } catch (e) { err = String(e.message); }
      let want = [0, 0], dash = false, inT = 0; const oa = inp.axis.bind(inp), oh = inp.hit.bind(inp);
      inp.axis = () => want; inp.hit = (...k) => (k.includes('Space') && dash ? (dash = false, true) : oh(...k));
      const px0 = p.x, pz0 = p.z, base = b.stats.dmgTaken, steps = Math.round(seconds * 60);
      for (let i = 0; i < steps && !err; i++) {
        p.hp = p.maxHp; p.barrier = 0; p.alive = true;
        if (!mode) { p.x = px0; p.z = pz0; p.vx = p.vz = 0; want = [0, 0]; }
        else { const ev = escape(b, p.x, p.z); if (ev) { want = toAxis(px, ev[0], ev[1]); inT += 1 / 60; if (inT > 0.3) { dash = true; inT = 0; } } else { want = [0, 0]; inT = 0; } }
        for (const e of mine) if (e.alive && e.maxHp) e.hp = e.maxHp;
        try { b.update(1 / 60, inp); } catch (e) { err = String(e.message); }
        if (b.state !== 'play') b.state = 'play';
      }
      inp.axis = oa; inp.hit = oh;
      (out[type] = out[type] || [])[mode] = +(((b.stats.dmgTaken - base) / seconds / count)).toFixed(1); if (err) out[type + '_err'] = err.slice(0, 90);
    }
    return out;
  };

  // bought loadouts: what the shop prices let a player own by missions 4, 7 and 10 (mid-price parts). With a kit the per-mission scaling below is off.
  const KITS = {
    k4: { core: 'core_heavy', arms: 'arms_heavy', wl: 'w_chain', wr: 'w_burst', bl: 'b_missile' },
    k7: { core: 'core_bao', head: 'head_heavy', arms: 'arms_gyro', legs: 'legs_quad', wl: 'w_chain', wr: 'w_tesla', bl: 'b_mortar', br: 'b_repair' },
    k10: { core: 'core_mammoth', head: 'head_boar', arms: 'arms_gyro', legs: 'legs_tread', wl: 'w_kernel', wr: 'w_tesla', bl: 'b_arty', br: 'b_medic' },
  };
  // mini: walk to the mission's mini-boss first and fight it (it is optional, so the bot otherwise only meets it by chance);
  // focus (with mini): aim at the mini-boss when it is within 18, as a player who has read "defeat the leader" would. focus: false aims at the nearest.
  window.__play = async ({ id, th, K = 8, dps = 0, limit = 900, diff = null, kit = null, mini = false, focus = true }) => {
    const hp = window.__hp, app = hp.app;
    Object.assign(app.save.loadout, { legs: 'legs_biped', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_none' }, kit ? KITS[kit] : null);
    hp.theme(th); if (diff != null) { app.save.settings.diff = +diff; if (app.applySettings) app.applySettings(); }
    if (window.__poolAdd && !window.__poolDone) { await hp.start(id); const P = app.battle.mission.obj.director.pool; for (const q of window.__poolAdd) if (!P.some((x) => x[0] === q[0])) P.push(q); window.__poolDone = true; } // a debugging aid: extra types in this mission's reinforcement pool for the runs on this page
    if (!(await hp.start(id))) return { id, th, state: 'failed', errs: ['mission set-up failed'] }; // resolves once set-up and warm-up are done and the mission is running
    if (window.__noToss) app.battle.noToss = true; // NOTOSS=1: hostiles do not toss charges over cover (moves.js TOSS), to compare a mission with and without them on one build
    const g = app.battle, pl = g.player, W = g.world, inp = app.input, px = app.px, D = g.director;
    const flow = W.makeFlow(); let fT = 0, want = [0, 0], dash = false, inT = 0; const o = { x: 0, z: 0 };
    const oa = inp.axis.bind(inp), oh = inp.hit.bind(inp);
    inp.axis = () => want; inp.hit = (...k) => (k.includes('Space') && dash ? (dash = false, true) : oh(...k));
    // the bot's guns: the frame's own sustained output with a hit share, as steady damage on the nearest thing in reach
    const st = pl.stats || {}, gun = dps || (((st.dpsL || 0) + (st.dpsR || 0)) * 0.62 || 150) * (kit ? 1 : 1 + 0.045 * ((parseInt(id.slice(1), 10) || 1) - 1)); // guns improve a little each mission, as purchases would
    if (!kit) { const n = (parseInt(id.slice(1), 10) || 1) - 1, k = 1 + 0.07 * n; pl.maxHp *= k; pl.hp = pl.maxHp; } // hull improves with purchases too
    let miniSeen = 0;
    if (window.__chaseDbg) window.__dbgChase = { n: 0, dSum: 0, dMin: 1e9, dMax: 0, tg: {}, gl: {}, glD: 0, ev: 0, hurt: 0, last: null, trail: [] };
    let lastHp = pl.hp, lost = 0, deaths = 0, minHp = 1, stuckT = 0, moved = 0, sideT = 0, sideS = 1, lastX = pl.x, lastZ = pl.z, errs = [], peakLoad = 0, peakAll = 0, scrap0 = g.stats.scrap || 0, kills0 = g.stats.kills || 0, mends = 0;
    const frame = () => {
      const dt = 1 / 60;
      for (let k = 0; k < K; k++) {
        if (app.battle !== g || g.state === 'won' || g.state === 'lost') return true;
        try { g.update(dt, inp); } catch (e) { errs.push(String(e.message).slice(0, 140)); return true; }
        if (g.state !== 'play') continue;
        if (pl.hp < lastHp) lost += lastHp - pl.hp; lastHp = pl.hp; minHp = Math.min(minHp, pl.hp / pl.maxHp);
        if (!pl.alive || pl.hp <= 0) { deaths++; return true; }
        if (D) { peakLoad = Math.max(peakLoad, D.load()); }
        if (g.miniBoss && g.miniBoss.alive && g.miniBoss.mini && g.miniBoss.mini.state === 'fight') miniSeen += dt;
        let tot = 0; for (const e of g.enemies) if (e.alive && e.mech && !(e.def && e.def.swarm) && !(e.post && e.post.asleep)) tot++; peakAll = Math.max(peakAll, tot);
        // where to: out of a telegraph first; a mend orb when hurt; else the objective
        const O = g.obj; let gl = null, stop = 1.2;
        const ev = escape(g, pl.x, pl.z);
        if (ev) { want = toAxis(px, ev[0], ev[1]); inT += dt; if (inT > 0.3) { dash = true; inT = 0; } }
        else {
          inT = 0;
          if (pl.hp < pl.maxHp * 0.6) { let bd = 60 * 60; const orbs = (g.zones && (g.zones.orbs || g.zones.list || [])) || []; for (const z of orbs) { if (z.dead || z.alive === false) continue; if ((z.kind || z.type) !== 'mend' && (z.kind || z.type) !== 'heal' && (z.kind || z.type) !== 'repair') continue; const q = (z.x - pl.x) ** 2 + (z.z - pl.z) ** 2; if (q < bd) { bd = q; gl = z; stop = 0.3; } } if (gl) mends += dt; }
          if (!gl && pl.hp < pl.maxHp * 0.35 && O.type !== 'hold' && O.type !== 'escort') { // badly hurt and nothing to mend with: back off from whoever is closest, as a person would
            let cx = 0, cz = 0, n = 0; for (const e of g.enemies) if (e.alive && !(e.post && e.post.asleep)) { const q = Math.hypot(e.x - pl.x, e.z - pl.z); if (q < 24) { cx += e.x; cz += e.z; n++; } }
            if (n) { const dx = pl.x - cx / n, dz = pl.z - cz / n, l = Math.hypot(dx, dz) || 1; let tx2 = pl.x + dx / l * 8, tz2 = pl.z + dz / l * 8; if (W.inside && !W.inside(tx2, tz2)) { tx2 = pl.x - dz / l * 8; tz2 = pl.z + dx / l * 8; } gl = { x: tx2, z: tz2 }; stop = 0.5; }
          }
          if (!gl && mini && g.time > 6) { const mb = g.tactics && g.tactics.minis && g.tactics.minis[0]; if (mb && mb.alive) { gl = mb; stop = 12; } }
          if (!gl) {
            if (O.type === 'hold' && O.pts) gl = O.pts[Math.min(O.i, O.pts.length - 1)];
            else if (O.type === 'escort' && g.convoy) gl = { x: g.convoy.x + 2.6, z: g.convoy.z + 1 };
            else if (g.boss && g.boss.alive && g.boss.shielded && g.boss.nodes) { let bd = 1e9; for (const n of g.boss.nodes) if (n.alive) { const q = (n.x - pl.x) ** 2 + (n.z - pl.z) ** 2; if (q < bd) { bd = q; gl = n; } } } // the Chorus is screened until its nodes are down
            else gl = g.structs.goal();
            if (!gl) { let bd = 1e9; for (const e of g.enemies) if (e.alive) { const q = (e.x - pl.x) ** 2 + (e.z - pl.z) ** 2; if (q < bd) { bd = q; gl = e; } } }
            if (gl) stop = O.type === 'hold' ? 1.5 : O.type === 'escort' ? 2 : g.boss && g.boss.alive && g.boss.static ? 19 : gl.alive !== undefined || (g.boss && g.boss.alive) ? 13 : 1.2; // stand off from a boss that does not move: its rings thin out with distance
          }
          if (gl) { const d = Math.hypot(gl.x - pl.x, gl.z - pl.z); if (d > stop) { fT -= dt; if (fT <= 0) { fT = 0.6; W.computeFlow(flow, gl.x, gl.z); } let dx, dz; if (d > 6 && W.flowDir(flow, pl.x, pl.z, o)) { dx = o.x; dz = o.z; } else { dx = (gl.x - pl.x) / d; dz = (gl.z - pl.z) / d; } want = toAxis(px, dx, dz); } else want = [0, 0]; } else want = [0, 0];
          if (sideT > 0) { sideT -= dt; if (want[0] || want[1]) want = [-want[1] * sideS, want[0] * sideS]; } // pinned (a nudgeable prop or a corner the flow field does not know): step sideways a moment, as a person would
        }
        let tg = null, bd = 28 * 28; const cand = [];
        for (const e of g.enemies) if (e.alive && !e.untargetable && !(e.post && e.post.asleep)) cand.push(e);
        for (const r of g.runners || []) if (r.alive) cand.push(r);
        for (const s of g.structures || []) if (s.alive && s.team !== 0 && s !== g.convoy && s.kind !== 'convoy') cand.push(s);
        if (g.boss && g.boss.alive && !cand.includes(g.boss)) cand.push(g.boss);
        for (const e of cand) { const q = (e.x - pl.x) ** 2 + (e.z - pl.z) ** 2; if (q < bd) { bd = q; tg = e; } }
        if (window.__priRunner !== false) { let b3 = 28 * 28, R = null; for (const r of g.runners || []) if (r.alive) { const q = (r.x - pl.x) ** 2 + (r.z - pl.z) ** 2; if (q < b3) { b3 = q; R = r; } } if (R) tg = R; } // a person aims at the courier, not at whatever stands nearest
        if (mini && focus) { const mb = g.miniBoss; if (mb && mb.alive && !mb.untargetable && (mb.x - pl.x) ** 2 + (mb.z - pl.z) ** 2 < 18 * 18) tg = mb; }
        if (!tg) { let b2 = 30 * 30; for (const e of g.enemies) if (e.alive && e.post && e.post.asleep) { const q = (e.x - pl.x) ** 2 + (e.z - pl.z) ** 2; if (q < b2) { b2 = q; tg = e; } } }
        if (window.__dbgChase) { const R = (g.runners || []).find((r) => r.alive); if (R) { const D2 = window.__dbgChase, d = Math.hypot(R.x - pl.x, R.z - pl.z); D2.n++; D2.dSum += d; D2.dMin = Math.min(D2.dMin, d); D2.dMax = Math.max(D2.dMax, d); const k = tg ? (tg === R ? 'runner' : tg.isRunner ? 'runner2' : (tg.rtype || tg.type || tg.kind || 'other')) : 'none'; D2.tg[k] = (D2.tg[k] || 0) + 1; if (gl) { const gk = gl === R ? 'runner' : gl.alive !== undefined ? (gl.type || 'ent') : 'pt'; D2.gl[gk] = (D2.gl[gk] || 0) + 1; D2.glD += Math.hypot(gl.x - R.x, gl.z - R.z); } else D2.gl.none = (D2.gl.none || 0) + 1; if (ev) D2.ev++; if (pl.hp < pl.maxHp * 0.6) D2.hurt++; D2.last = { t: Math.round(g.time), rx: Math.round(R.x), rz: Math.round(R.z), px: Math.round(pl.x), pz: Math.round(pl.z), rhp: Math.round(100 * R.hp / R.maxHp), in: W.inside ? W.inside(R.x, R.z) : null, pin: W.inside ? W.inside(pl.x, pl.z) : null, dir: R.dir, u: Math.round(R.u), want: want.map((v) => +v.toFixed(2)), ride: !!pl.riding, py: +(pl.y || 0).toFixed(1), gy: +(pl.gy || 0).toFixed(1) }; if (D2.n % 3600 === 0) D2.trail.push([D2.last.t, D2.last.rhp, Math.round(d), D2.last.px, D2.last.pz, D2.last.rx, D2.last.rz]); } }
        if (tg && tg.takeDamage) { try { tg.takeDamage(gun * dt, { x: pl.x, z: pl.z }); } catch (e) { errs.push('dmg ' + String(e.message).slice(0, 100)); return true; } }
        if (window.__dbgChase) { const D2 = window.__dbgChase; if (D2.sx === undefined || Math.hypot(pl.x - D2.sx, pl.z - D2.sz) >= 1.5) { D2.sx = pl.x; D2.sz = pl.z; D2.still = 0; } else D2.still = (D2.still || 0) + dt; if (D2.still > 25 && !D2.stuck && (want[0] || want[1])) { const near = []; for (const ob of W.obstacles || []) if (ob.alive !== false && Math.abs(ob.x - pl.x) < (ob.hx || 1) + 4 && Math.abs(ob.z - pl.z) < (ob.hz || 1) + 4) near.push({ k: ob.kind, x: +ob.x.toFixed(1), z: +ob.z.toFixed(1), hx: ob.hx, hz: ob.hz, h: ob.h, mv: !!ob.moving, veh: ob.vehicle ? (ob.vehicle.kind || 1) : 0, hp: ob.hp > 1e8 ? 'inf' : Math.round(ob.hp || 0) }); const fd = { x: 0, z: 0 }; const hasF = W.flowDir(flow, pl.x, pl.z, fd); D2.stuck = { t: Math.round(g.time), px: +pl.x.toFixed(1), pz: +pl.z.toFixed(1), v: [+(pl.vx || 0).toFixed(2), +(pl.vz || 0).toFixed(2)], ctl: pl.control, stun: +(pl.stunT || 0).toFixed(1), root: +(pl.rootT || 0).toFixed(1), slow: +(pl.slowT || 0).toFixed(1), riding: !!pl.riding, tether: !!(pl.tether || pl.leash || pl.tetherT), state: g.state, flow: hasF ? [+fd.x.toFixed(2), +fd.z.toFixed(2)] : null, gl: gl ? [Math.round(gl.x), Math.round(gl.z)] : null, obs: near.slice(0, 8), allies: (g.allies && g.allies.list || []).map((a) => [+a.x.toFixed(1), +a.z.toFixed(1)]), ens: g.enemies.filter((e) => e.alive && Math.hypot(e.x - pl.x, e.z - pl.z) < 6).map((e) => [e.rtype || e.type, +e.x.toFixed(1), +e.z.toFixed(1), !!(e.post && e.post.asleep)]), keys: Object.keys(pl).filter((k) => /T$|lock|hold|ride|tether|grab|root|pin|stuck/i.test(k) && pl[k] && typeof pl[k] !== 'function').map((k) => k + '=' + (typeof pl[k] === 'number' ? +pl[k].toFixed(2) : typeof pl[k])).slice(0, 30) }; } }
        moved += Math.hypot(pl.x - lastX, pl.z - lastZ); stuckT += dt; if (stuckT > 3) { if (moved < 1.2 && (want[0] || want[1])) { dash = true; sideT = 1.2; sideS = -sideS; } stuckT = 0; moved = 0; }
        lastX = pl.x; lastZ = pl.z;
        if (g.time > limit) return true;
        if (window.__dbgChase && window.__dbgChase.stuck && window.__stopOnStuck && g.time > window.__dbgChase.stuck.t + 20) return true;
      }
      return false;
    };
    await new Promise((res) => { const f = () => { if (frame()) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
    inp.axis = oa; inp.hit = oh;
    const bossHp = g.boss ? Math.round(100 * g.boss.hp / g.boss.maxHp) + '%' : null;
    return { id, th, state: g.state, chase: window.__dbgChase && g.state === 'play' ? (() => { const D2 = window.__dbgChase; return { avgD: Math.round(D2.dSum / Math.max(1, D2.n)), dMin: Math.round(D2.dMin), dMax: Math.round(D2.dMax), tg: D2.tg, gl: D2.gl, glD: Math.round(D2.glD / Math.max(1, D2.n)), ev: D2.ev, hurt: D2.hurt, n: D2.n, last: D2.last, trail: D2.trail.slice(-6), stuck: D2.stuck, wing: g.allies && g.allies.list ? g.allies.list.filter((a) => a.alive).map((a) => [Math.round(a.x), Math.round(a.z)]) : null }; })() : undefined, faults: (() => { const F = window.__hpFaults, out = []; if (!F) return out; const each = (tag, f) => out.push(tag + ': ' + String((f && (f.stack || f.msg || f.err || f.last)) || JSON.stringify(f)).slice(0, 400)); if (F.count && typeof F.count === 'object') { for (const k in F.count) each(k + ' x' + F.count[k], (F.first || {})[k]); } else if (Array.isArray(F)) F.forEach((f) => each(f.tag || '', f)); else for (const k in F) each(k, F[k]); return out.slice(0, 3); })(), t: Math.round(g.time), lostPct: Math.round(100 * lost / pl.maxHp), minHp: Math.round(minHp * 100), deaths, kills: (g.stats.kills || 0) - kills0, scrap: (g.stats.scrap || 0) - scrap0, peakLoad: +peakLoad.toFixed(1), peakFull: peakAll, gun: Math.round(gun), boss: bossHp, mini: Math.round(miniSeen), miniDown: !!g.stats.miniDown, calls: (g.tactics && g.tactics.calls) || null, dirPeak: D ? +D.peakLoad.toFixed(1) : null, alive: g.enemies.filter((e) => e.alive && !(e.post && e.post.asleep)).map((e) => e.rtype || e.swarmType || e.type).reduce((m, t) => (m[t] = (m[t] || 0) + 1, m), {}), obj: g.obj && (g.obj.type + ':' + JSON.stringify({ i: g.obj.i, wave: g.obj.wave, done: g.obj.done, left: g.obj.left, n: g.obj.n })).slice(0, 90), errs };
  };
})();
