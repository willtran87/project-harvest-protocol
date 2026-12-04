// @ts-check
// Staging: the fly-in that opens a mission, boss introductions, the slow-motion beat on a finishing blow,
// the victory closer, and choosing the frame that becomes the results postcard.
// One instance per battle (battle.cine). Everything here is presentation: it bends time and the camera, never the rules.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { Theme, tx } from '../core/theme.js';
import { clamp, lerp, rand, smooth } from '../core/util.js';
import { CHORUS_LINES } from '../data/story.js';

// What the name card says under a boss's name.
const TAG = {
  Giraffe: ['Today’s special. Very tall. It holds the dream up.', 'BROADCAST UNIT // SOURCE OF THE LONG TABLE'],
  Overmind: ['“We kept your seat warm.”', 'FORTY-ONE SMALL SIGNATURES // HUNDREDS HELD'],
  elite: ['Best sleeper at the table. Very fast, very polite.','HELD ACE // LINE 22 // BRING IT DOWN'],
  warden: ['The Stockpot will not leave the stove.', 'WARDEN FRAME // LINE 07 // IT CHOSE TO STAY'],
  crawler: ['It takes up the whole road, and it is in no hurry.', 'SIEGE HULL ON THE ROAD // BREAK IT TO CLEAR THE STREET'],
};
// What is said as each one falls (boss-fights): its own last beat, not the same words five times.
const DEFEAT = {
  Giraffe: ['The parasol folds, and the lights come up.', 'BROADCAST LOST // THE PICTURE IS GONE'],
  Overmind: ['The table is quiet. Somebody small is waking up.', 'LATTICE DOWN // FORTY-ONE SIGNATURES WAKING'],
  elite: ['It lowers both forks and puts its mitts up.', 'LINE 22 STANDS DOWN // HANDS OFF THE STICKS'],
  warden: ['The Stockpot sits down at last. The door is open.', 'LINE 07 STANDS DOWN // THE DOOR IS OPEN'],
  crawler: ['The Roller rolls to a stop.', 'SIEGE HULL DEAD ON THE ROAD'],
};
// class names do not survive the production build's minifier, so a boss is recognised by its name as well
const bossKey = (boss, T) => { const nm = String(Array.isArray(boss.name) ? boss.name.join(' ') : boss.name || ''); return boss.constructor && T[boss.constructor.name] ? boss.constructor.name : boss.type && T[boss.type] ? boss.type : /giraffe/i.test(nm) ? 'Giraffe' : /chorus|ma[iî]tre/i.test(nm) ? 'Overmind' : /crawler|banquet roller/i.test(nm) ? 'crawler' : null; };
const anyPress = (input) => !!input && (input.pressed.size > 0 || input.mPressed[0] || input.mPressed[2]);
// a boss card is dismissed on purpose (Space, Enter or Escape), not by whatever the trigger finger was already doing
const skipPress = (input) => !!input && (input.pressed.has('Space') || input.pressed.has('Enter') || input.pressed.has('NumpadEnter') || input.pressed.has('Escape'));
const flag = (name, on) => { if (typeof document !== 'undefined') document.body.classList.toggle(name, !!on); };

export class Cine {
  /** @type {number | undefined} */ wantF;
  constructor(game) {
    this.g = game; this.app = game.app;
    this.skip = !!game.app.skipCine;           // tests and direct starts: no fly-in, no boss cards
    this.calm = () => !!(game.px.reduce && game.px.reduce.flash);
    this.vhMul = 1;                              // multiplies the resting view height (below 1 = push in)
    this.dim = null;                             // overrides the arena light level while a card is up
    this.fly = null; this.boss = null; this.seenBoss = null; this.fin = null; this.finCd = 2;
    this.kills = []; this.best = 0; this.want = 0; this.postcard = null; this.cap = null; this.wantCap = null;
    this.vicT = 0; this.vicN = 0; this.phase = 0;
    /** @type {number | undefined} */ this.chT = undefined; this.chN = 0;
    if (!this.skip && !game.app._noFlyin) this._flyStart();
    game.app._noFlyin = false;
    // no interface until control is handed over: through the fly-over, the drop and the unfold (a retry skips the fly-over but still drops in)
    this.hudHold = !this.skip; if (this.hudHold) flag('flyover', true);
  }

  // ---- mission opener: a pass over the level, far end first, ending on the drop point ----
  _flyStart() {
    const g = this.g, w = g.world, pl = g.player, pts = [];
    const ds = (w.districts || []).filter((d) => typeof d.x === 'number').map((d) => ({ x: d.x, z: d.z, name: d, d: Math.hypot(d.x - pl.x, d.z - pl.z) })).sort((a, b) => b.d - a.d);
    if (ds.length) { pts.push(ds[0]); if (ds.length > 2) pts.push(ds[(ds.length / 2) | 0]); }
    else { const h = (w.half || 58) * 0.6; pts.push({ x: -pl.x + (pl.x ? 0 : h), z: -pl.z + (pl.z ? 0 : -h) }); }
    // The level's landmark, where it stands away from the drop point, is the opening shot (the title card is up over it): a
    // set piece, not a crowd. Where it stands by the drop point the last shot already holds it. Same framing, no new zoom.
    const lm = g.scene && g.scene.children.find((/** @type {any} */ o) => o.userData && o.userData.turns);
    if (lm && Math.hypot(lm.position.x - pl.x, lm.position.z - pl.z) > 24) pts[0] = { x: lm.position.x, z: lm.position.z };
    else if (lm && pts.length > 1) { pts[1] = pts[0]; pts[0] = { x: lm.position.x, z: lm.position.z }; } // (by the drop point: it opens, then the far end, then the drop)
    pts.push({ x: pl.x, z: pl.z });
    // Each stop is its own shot, cut to rather than flown to: the old wide pass (2.3x) crossed the bare ground between districts.
    // A stop is framed to its district (a small one closer, never wider than 1.3x) and drifts a few units towards the next stop.
    const D = 1.3, n = pts.length;
    for (let i = 0; i < n - 1; i++) { // an outlying district is framed a quarter of its radius towards the middle of the level, away from its outer rim and whatever lies past it
      const p = pts[i], r = (p.name && p.name.r) || 0, d0 = Math.hypot(p.x, p.z), pull = Math.min(d0, r * 0.25);
      if (pull > 0) pts[i] = { ...p, x: p.x - (p.x / d0) * pull, z: p.z - (p.z / d0) * pull };
    }
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = i < n - 1 ? pts[i + 1] : pts[i - 1], dx = (q.x - p.x) * (i < n - 1 ? 1 : -1), dz = (q.z - p.z) * (i < n - 1 ? 1 : -1), l = Math.hypot(dx, dz) || 1;
      p.ux = dx / l; p.uz = dz / l; p.zoom = i === n - 1 ? 1.25 : clamp(((p.name && p.name.r) || 34) / 30, 1, 1.3); p.drift = Math.min(5, ((p.name && p.name.r) || 34) * 0.1);
    }
    this.fly = { t: 0, D, T: n * D, pts, seg: -1, drift: 5 };
    g.cam.set(pts[0].x - pts[0].ux * pts[0].drift * 0.5, 0, pts[0].z - pts[0].uz * pts[0].drift * 0.5);
    const px = g.px; px.zoom = px.zoomTo = pts[0].zoom; px.zoomHold = 0.3;
    this.app.ui.nameCard(tx(g.mission.name), tx(g.mission.goal), this.fly.T - 0.4, 'open');
    flag('flyover', true); // no health bars, weapon bar or map over the opening pass (ui/story.css)
  }
  get flying() { return !!this.fly; }

  // ---- called at the top of Battle.update: returns the time step the simulation should use ----
  scale(rawDt, dt, input) {
    const g = this.g;
    this.finCd -= rawDt;
    if (this.fly) {
      const f = this.fly; f.t += rawDt;
      if ((f.t > 0.35 && anyPress(input)) || this.app.skipCine) f.t = f.T;
      for (const s of g.pending) s.t += dt * 0.75; // nobody arrives while the camera is away
      if (f.t >= f.T) { this.fly = null; g.px.zoom = g.px.zoomTo = 1; g.px.zoomHold = 0; this.app.ui.nameCard(null); } // (the interface stays hidden until play begins: see watch())
      return dt * 0.25;
    }
    if (this.boss) {
      const b = this.boss; b.t += rawDt;
      if ((b.t > 0.5 && skipPress(input)) || this.app.skipCine) b.t = b.T;
      if (b.t >= b.T) this._bossEnd();
      return dt * 0.05;
    }
    if (this.fin) {
      const f = this.fin; f.t += rawDt;
      if (f.t >= f.T) { this.fin = null; this.vhMul = 1; return dt; }
      const k = f.t / f.T, slow = k < 0.7 ? f.slow : lerp(f.slow, 1, (k - 0.7) / 0.3);
      this.vhMul = 1 - f.push * Math.sin(Math.min(1, k * 1.15) * Math.PI);
      return dt * slow;
    }
    return dt;
  }

  // ---- called once a frame after the game has moved: watches for things worth staging ----
  watch(rawDt) {
    const g = this.g, pl = g.player;
    if (this.hudHold && g.state !== 'flyin' && g.state !== 'intro') { this.hudHold = false; flag('flyover', false); } // control has been handed over: the interface comes up
    // a boss walks on
    const boss = g.boss && g.boss.alive ? g.boss : null;
    if (boss && boss !== this.seenBoss && g.state === 'play' && !(g.runners && g.runners.includes(boss)) && boss !== g.convoy && boss.team !== 0 && !boss.dropping) { // (a boss still unfolding from its pod gets its card as the weapons lock)
      this.seenBoss = boss; this.phase = boss.phase || 0;
      if (!this.skip) this._bossStart(boss);
    }
    // a boss changes phase
    if (boss && boss === this.seenBoss && (boss.phase || 0) > this.phase) { this.phase = boss.phase; this.finish(boss.x, boss.z, 0.9, true); this.shot(25, tx(['The special pushes back', 'PHASE SHIFT'])); }
    // a sector guard (tactics.js) puts its own name up as it wakes; the camera leans its way so the name has a face
    { const mb = g.miniBoss; if (mb && mb.alive && mb !== this.seenMini) { this.seenMini = mb; if (!this.skip && !this.boss && !this.fly && g.state === 'play') this.mini = { who: mb, t: 0, T: 1.9 }; } }
    this._chorus(rawDt);
    // the closer
    if (g.state === 'won' && !g.flip && !(g.outro && g.outro.on && !g.outro.quick && !g.outro.posed)) this._victory(rawDt); // (the pose and push-in wait for the coins to be in: outro.js)
  }

  _bossStart(boss) {
    const g = this.g, pl = g.player, ti = Theme.idx;
    // class names do not survive the production build's minifier, so the boss is recognised by its name as well
    const nm = String(Array.isArray(boss.name) ? boss.name.join(' ') : boss.name || '');
    const key = boss.constructor && TAG[boss.constructor.name] ? boss.constructor.name : boss.type && TAG[boss.type] ? boss.type : /giraffe/i.test(nm) ? 'Giraffe' : /chorus|ma[iî]tre/i.test(nm) ? 'Overmind' : /crawler|banquet roller/i.test(nm) ? 'crawler' : null;
    const tag = key ? TAG[key][ti] : '';
    this.boss = { t: 0, T: 2.8, who: boss, ctl: pl.control, x0: g.cam.x, z0: g.cam.z };
    if (g.drops && !boss.mech) { try { g.drops.reveal(boss, 2.2); } catch (e) { report('cine:bossReveal', e); /* effects only */ } } // a boss that was here all along powers up in stages under its card (drops.js)
    pl.control = false; pl.vx *= 0.2; pl.vz *= 0.2;
    this.dim = 0.5;
    if (!this.calm()) g.px.fx.flash = Math.max(g.px.fx.flash, 0.35);
    g.px.fx.glitch = Math.max(g.px.fx.glitch, ti ? 0.5 : 0.2);
    g.audio.play('warn3', { vol: 0.7 }); g.audio.play('rumble');
    g.fx.shake(0.5);
    const m = boss.mech;
    if (m) { if (m.pose) m.pose('roar'); if (m.emote) m.emote('roar', 1.6); }
    // The card is a strip along the bottom-left and the view pans across to the boss and back (no zoom), so the card covers
    // neither the boss nor the player. While it is up the objective panel, boss bar and banners stand down, so the name is said once.
    this.app.ui.nameCard(tx(boss.name), tag, 2.3, 'boss inset');
    flag('bosscard', true);
  }
  // Where the camera must look for a figure to sit in the middle of the picture, and how much taller the view has to be
  // to hold all of it. A boss's origin is on the floor between its feet: a tall one (the Giraffe), or one still coming
  // down, is nowhere near that point on the screen. This takes the box round everything visible of it instead.
  _frameOn(who) {
    const g = this.g, px = g.px, obj = (who.mech && who.mech.root) || who.root || null;
    const box = this._bx || (this._bx = new THREE.Box3()), tb = this._tb || (this._tb = new THREE.Box3()), v = this._fv || (this._fv = new THREE.Vector3()), s = this._fs || (this._fs = { x: 0, y: 0 });
    box.makeEmpty();
    try { if (obj) { obj.updateWorldMatrix(true, true); obj.traverseVisible((o) => { if (!o.isMesh || !o.geometry || o.isInstancedMesh) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); tb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (isFinite(tb.min.x) && isFinite(tb.max.y)) box.union(tb); }); } } catch (e) { box.makeEmpty(); }
    const R = Math.max(3, (who.radius || 2) * 3.2), wy = (who.y || 0) + (who.gy || 0);
    if (box.isEmpty()) { const r = who.radius || 2; box.min.set(who.x - r, wy, who.z - r); box.max.set(who.x + r, wy + r * 2.4, who.z + r); }
    // beams, glows and trailing cables are not the figure: keep the box near its footprint
    box.min.x = Math.max(box.min.x, who.x - R); box.max.x = Math.min(box.max.x, who.x + R); box.min.z = Math.max(box.min.z, who.z - R); box.max.z = Math.min(box.max.z, who.z + R); box.min.y = Math.max(box.min.y, Math.min(0, wy)); box.max.y = Math.min(box.max.y, wy + 26);
    const W = window.innerWidth, H = window.innerHeight, P = (x, y, z) => { px.worldToScreen(v.set(x, y, z), s); return [s.x, s.y]; };
    const cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2, cz = (box.min.z + box.max.z) / 2;
    const [ox, oy] = P(cx, 0, cz), [ax, ay] = P(cx + 1, 0, cz), [bx, by] = P(cx, 0, cz + 1), [mx, my] = P(cx, cy, cz);
    const a = ax - ox, b = bx - ox, c = ay - oy, d = by - oy, det = a * d - b * c || 1e-6;
    const ground = (sx, sy) => [(d * sx - b * sy) / det, (-c * sx + a * sy) / det]; // a step on the screen, as a step on the floor
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 8; i++) { const [qx, qy] = P(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z); x0 = Math.min(x0, qx); x1 = Math.max(x1, qx); y0 = Math.min(y0, qy); y1 = Math.max(y1, qy); }
    const fit = Math.max((y1 - y0) / (H * 0.58), (x1 - x0) / (W * 0.62)); // above 1: it does not fit the clear part of the picture
    const [dx, dz] = ground(mx - ox, my - oy + H * 0.06 * Math.min(1, 1 / Math.max(fit, 0.01))); // a little above centre: the card is along the bottom
    return { x: cx + dx, z: cz + dz, fit };
  }
  _bossEnd() {
    const g = this.g, b = this.boss; this.boss = null; this.dim = null; this.vhMul = 1;
    flag('bosscard', false);
    if (g.state === 'play' && g.player.alive) g.player.control = !b || b.ctl !== false;
    this.app.ui.nameCard(null);
    this.finCd = Math.max(this.finCd, 2);
  }

  // ---- a finishing beat: time thickens and the camera leans in ----
  finish(x, z, power = 1, force = false) {
    if (this.fly || this.boss || (this.finCd > 0 && !force)) return false;
    this.finCd = 9;
    this.fin = { t: 0, T: 0.55 + power * 0.35, slow: 0.22, push: 0, x, z }; // no camera push on the last kill: the view holds still in a fight
    this.g.audio.play('dash', { vol: 0.25, pitch: 0.5 });
    if (!this.calm()) this.g.px.fx.flash = Math.max(this.g.px.fx.flash, 0.12 * power);
    return true;
  }
  // an enemy has just been defeated
  onKill(e) {
    const g = this.g, now = g.time;
    this.kills.push(now); while (this.kills.length && now - this.kills[0] > 1.3) this.kills.shift();
    if (this.kills.length >= 3) this.shot(this.kills.length * 10, this.kills.length + tx([' served at once', ' CONTACTS IN ONE SALVO']));
    if (g.state !== 'play') return;
    const left = g.enemies.some((o) => o.alive && o !== e && o.def && !o.def.holo) || g.pending.length > 0;
    if (!left && g.stats.kills > 2) { if (this.finish(e.x, e.z, 0.7)) this.shot(18, tx(['Last one out', 'SECTOR CLEAR'])); }
  }
  onBossDeath(boss) {
    this.finCd = 0; this.finish(boss.x, boss.z, 1.3, true);
    this.shot(60, tx(boss.name) + tx([' — served', ' // DOWN']));
    this.defeat(boss);
  }
  // its own last beat: the room's light comes back, a ring goes out from where it stood, and its line is said over it and on the strip
  defeat(boss) {
    const g = this.g, key = bossKey(boss, DEFEAT), line = key && DEFEAT[key]; if (!line || boss._defeatSaid) return; boss._defeatSaid = true;
    try {
      if (g.stage) { g.stage.light(1); g.bossInten = null; }
      const war = Theme.idx === 1, c = war ? 0x9ae8ff : 0xffe08a;
      g.fx.ring(boss.x, boss.z, 1, 22, 1.1, c, 2.4); g.fx.ring(boss.x, boss.z, 0.5, 12, 0.8, 0xffffff, 1.8, 0.4);
      g.floatText(boss.x, 5.5 + (boss.radius || 1), boss.z, line[war ? 1 : 0], 'good');
      g.banner(line, 'good', 3.2);
      g.audio.play(war ? 'beep' : 'chime', { vol: 0.7, pitch: 0.6 });
    } catch (e) { report('cine:defeat', e); /* dressing only */ }
  }
  onWin() { this.shot(12, tx(['Order up!', 'OBJECTIVE COMPLETE'])); this.vicT = 0; this.vicN = 0; }

  // ask for the next rendered frame to be kept if it beats what we have
  shot(score, caption) { if (score > this.best && score > this.want) { this.want = score; this.wantCap = caption; } }
  // main.js hands back the picture
  took(url) { if (url) { this.postcard = url; this.best = this.want; this.cap = this.wantCap; } this.want = 0; }

  _victory(dt) {
    const g = this.g, pl = g.player, fx = g.fx, ti = Theme.idx;
    if (this.vicT === 0) {
      this.vhMul = 0.86;
      const m = pl.mech;
      if (pl.alive && m) { if (m.victory) m.victory(); else if (m.emote) m.emote('roar', 1.4); }
      if (ti) g.audio.play('podReady', { vol: 0.6 });
    }
    this.vicT += dt;
    if (this.vicT > 0.35 + this.vicN * 0.3 && this.vicN < 9) {
      this.vicN++;
      const a = rand(6.283), r = rand(4, 11), x = pl.x + Math.cos(a) * r, z = pl.z + Math.sin(a) * r, y = rand(7, 12);
      if (ti) { // flares go up, sirens under them
        const c = this.vicN % 2 ? 0xff3b2a : 0x49ff8a;
        fx.sparks(x, y, z, 10, c, 5); fx.ring(x, z, 0.4, 3.2, 0.5, c, 1.6, y);
        fx.beam(x, 0.3, z, x, y, z, c, 0.08, 0.5, 2);
      } else {
        const c = [0xff8ab0, 0xffd84a, 0x8fd8ff, 0xb6f09a][this.vicN % 4];
        fx._confetti(x, y, z, 12, 5); fx._stars(x, y, z, 6, 1.6); fx.ring(x, z, 0.3, 3.6, 0.55, c, 1.4, y);
        g.audio.play('chime', { vol: 0.25 });
      }
    }
  }

  // ---- camera: called after Battle has eased its own camera, may take it over ----
  camera(rawDt) {
    const g = this.g, cam = g.cam;
    if (this.fly) {
      const f = this.fly, n = f.pts.length, i = Math.min(n - 1, Math.floor(f.t / f.D)), k = clamp((f.t - i * f.D) / f.D, 0, 1), p = f.pts[i], last = i === n - 1;
      // a slow drift inside the district; the last shot comes to rest on the drop point and closes to the playing distance as it does
      const e = 1 - (1 - k) * (1 - k), s = last ? -p.drift * (1 - e) : p.drift * (smooth(k) - 0.5);
      cam.x = p.x + p.ux * s; cam.z = p.z + p.uz * s;
      const px = g.px, cutSettle = f.seg >= 0 && !last ? 1 + (1 - smooth(Math.min(1, k / 0.24))) * 0.024 : 1;
      px.zoom = px.zoomTo = (last ? lerp(p.zoom, 1, smooth(k)) : p.zoom) * cutSettle; px.zoomHold = 0.3;
      if (i !== f.seg) {
        if (f.seg >= 0) {
          if (this.app.ui && this.app.ui.cineCut) this.app.ui.cineCut();
          if (!(px.reduce && px.reduce.flash)) px.fx.flash = Math.max(px.fx.flash, Theme.idx ? 0.12 : 0.09);
          g.audio.play(Theme.idx ? 'teletick' : 'click', { vol: 0.2, pitch: Theme.idx ? 1.25 : 1.45 });
        }
        f.seg = i;
        const d = f.pts[i].name;
        if (d && d.name) this.app.ui.cineLabel(Theme.idx ? d.nameWar || d.name : d.name);
      }
      return;
    }
    const pull = (x, z, k) => { cam.x = lerp(cam.x, x, 1 - Math.exp(-k * rawDt)); cam.z = lerp(cam.z, z, 1 - Math.exp(-k * rawDt)); };
    if (g.flip) { this._flipCam(rawDt, pull); return; }
    if (this.boss) { // across to the boss and home again before control returns. Set outright: Battle's own follow camera would otherwise hold it half way
      const b = this.boss, w = b.who, pl = g.player, out = clamp(b.t / 0.7, 0, 1), home = clamp((b.T - b.t) / 0.6, 0, 1), k = smooth(Math.min(out, home));
      // framed on what can be seen of it, not on the point between its feet; the view opens up if it is too tall to fit
      let f = null; try { f = this._frameOn(w); } catch (e) { f = null; }
      if (!f || !isFinite(f.x) || !isFinite(f.z)) f = { x: w.x, z: w.z, fit: 1 };
      b.fx = b.fx === undefined ? f.x : lerp(b.fx, f.x, 1 - Math.exp(-10 * rawDt)); b.fz = b.fz === undefined ? f.z : lerp(b.fz, f.z, 1 - Math.exp(-10 * rawDt));
      const need = clamp((g.px.viewHeight / 20) * f.fit, 1, 1.7); b.vh = b.vh === undefined ? need : lerp(b.vh, need, 1 - Math.exp(-6 * rawDt));
      this.vhMul = home < 1 ? lerp(1, b.vh, home) : b.vh;
      cam.x = lerp(pl.x, b.fx, k); cam.z = lerp(pl.z, b.fz, k);
    }
    else if (this.mini) { // a sector guard wakes: no card of its own to wait through, the view just leans over far enough to show who the name belongs to
      const m = this.mini; m.t += rawDt;
      if (m.t >= m.T || !m.who.alive || this.fin) this.mini = null;
      else { let f = null; try { f = this._frameOn(m.who); } catch (e) { f = null; } if (f && isFinite(f.x) && isFinite(f.z)) pull(f.x, f.z, 7 * smooth(clamp(Math.min(m.t / 0.3, (m.T - m.t) / 0.5), 0, 1))); }
    }
    else if (this.fin) { const f = this.fin, pl = g.player; pull(lerp(pl.x, f.x, 0.4), lerp(pl.z, f.z, 0.4), 6); }
  }

  // ---- the reality break (mission 5), as the camera sees it ----
  // Battle builds the war layer of the arena alongside and spreads it out from where the Giraffe fell (battle.js _flipStart).
  // Left alone the view sits wide and the stalls are specks. So: while the colour drains the view leans in on the nearest
  // stalls and tables, holds there as the edge crosses them and each one is seen to become what it really was, then
  // pulls back wide for the whole floor. Presentation only: Battle does not touch the view height while the flip runs.
  _flipCam(rawDt, pull) {
    const g = this.g, f = g.flip, px = g.px, pl = g.player;
    if (!this.flipC) {
      const mx = lerp(pl.x, f.x, 0.5), mz = lerp(pl.z, f.z, 0.5); let sx = 0, sz = 0, n = 0;
      for (const o of g.world.obstacles || []) { if (!o.mesh || o.alive === false || o.kind === 'gap') continue; const d = Math.hypot(o.x - mx, o.z - mz); if (d > 12 || d < 1) continue; sx += o.x; sz += o.z; n++; }
      this.flipC = { x: n ? lerp(mx, sx / n, 0.7) : mx, z: n ? lerp(mz, sz / n, 0.7) : mz, vh: px.viewHeight, t: 0 };
    }
    const c = this.flipC; c.t += rawDt;
    const k = clamp((f.t - 2.8) / f.T, 0, 1); // 0 until the floor starts to turn (the 2.8 s of drain and stray tiles in battle.js), 1 when it has all gone
    const lean = smooth(clamp(c.t / 2.6, 0, 1)), back = smooth(clamp((k - 0.5) / 0.3, 0, 1));
    const want = lerp(lerp(c.vh, 14, lean), Math.max(c.vh, 23), back);
    px.viewHeight = lerp(px.viewHeight, want, 1 - Math.exp(-5 * rawDt));
    pull(lerp(c.x, lerp(pl.x, f.x, 0.5), back), lerp(c.z, lerp(pl.z, f.z, 0.5), back), 9 * Math.max(lean * (1 - back), back));
  }

  // ---- the Chorus talks during a fight: kind early, asking in the middle missions, pleading at the end ----
  _chorus(rawDt) {
    const g = this.g; if (g.state !== 'play' || this.boss || this.fly || g.bare) return;
    if (this.chT === undefined) { this.chT = rand(26, 40); this.chN = 0; }
    this.chT -= rawDt; if (this.chT > 0) return;
    this.chT = rand(48, 72); // rate-limited: at most about once a minute
    const n = parseInt(String(g.mission && g.mission.id || 'm1').slice(1), 10) || 1, band = CHORUS_LINES[n >= 9 ? 2 : n >= 5 ? 1 : 0];
    const line = band[Math.min(band.length - 1, this.chN++)]; if (this.chN >= band.length) this.chN = band.length - 2; // climbs through the set, then alternates the last two
    try { g.banner(line, 'chorus', 3.2); g.audio.play('talk', { f: 420, wave: 'sine', vol: 0.5 }); } catch (e) { report('cine:chorusLine', e); /* presentation only */ }
  }

  dispose() { this.app.ui.nameCard(null); this.vhMul = 1; flag('flyover', false); flag('bosscard', false); }
}
