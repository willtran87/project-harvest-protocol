// @ts-check
// Wingmates: small friendly frames that fight beside the player for a while.
// Called in by the Wingmate back unit; hostiles will shoot at them, so they also draw fire.
import { Mech } from '../mech/mech.js';
import { report } from '../core/report.js';
import { BUILDERS } from '../mech/builders.js';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import { WING_LINES } from '../data/story.js';
import { guardUp, priorityTarget } from './armour.js';
import { markedNear } from './status.js';
import * as THREE from 'three';

// the Wingmate back unit borrows the sentry pack's model until it has one of its own
if (BUILDERS && !BUILDERS.b_wing) BUILDERS.b_wing = (pal, mat) => BUILDERS.b_sentry(pal, mat);

// Line 22, the wingmate. From mission `from` on it is simply there: it joins a few seconds in, stays for the whole mission,
// and comes back after a rest if it is put down. The Wingmate Beacon back unit no longer summons it on those missions; it
// calls a burst of focused fire from it instead. Numbers here are balance data.
export const WING = {
  from: 6,                       // first mission number with Line 22 on your wing without being called
  joinAt: 3.5,                   // seconds into play
  dmg: 9, dmgTier: 0.04,        // per shot, and growth per mission
  burst: 4, cd: [0.8, 1.1],      // shots per burst, pause between bursts (about 40 a second on paper against one target in the open; a starter gun is about 112)
  hp: 420, hpShare: 0.3,         // hull: flat plus a share of the player's
  back: 26,                      // seconds out of the fight after being put down
  rescue: { at: 0.22, barrier: 0.3, dur: 6 }, // once a mission: when you fall under `at` of your hull it throws you a barrier worth this share of it
  focus: { T: 10, rate: 0.5, dmg: 1.25 },     // the Beacon, when Line 22 is already there: faster bursts and harder shots for T seconds
  call: { every: 0.5, gap: 10, mark: 4, r: 24 }, // it calls the formation's priority target: looked for this often, called at most every `gap` s, marked for `mark` s, within r of you
  pin: { r: 18, stand: 5.5, hull: 0.35, T: 6, rest: 8 }, // it holds a shield-bearer's front (stands this close, so the bearer turns to it) for T seconds while you go round, then rests; not while its own hull is under this share
  lineGap: 28,                   // seconds between its spoken lines, so it never chatters
  loadout: { legs: 'legs_biped', core: 'core_bento', head: 'head_radar', arms: 'arms_bao', wl: 'w_auto', wr: 'w_burst', hat: 'f_chef', flair: 'f_flag', mantle: 'mt_banner' }, // its own frame: a sous chef's lunchbox on legs
  scale: 0.8,
};
export const wingNumber = (g) => { const id = g && g.mission && g.mission.id; return id ? +String(id).slice(1) || 0 : 0; };
export const wingStanding = (g) => !!g && !g.bare && !(g.mission && g.mission.bare) && wingNumber(g) >= WING.from;

const LOADOUTS = [
  { legs: 'legs_biped', core: 'core_berry', head: 'head_std', arms: 'arms_light', wl: 'w_auto', wr: 'w_needle', hat: 'h_propeller', mantle: 'mt_bat', flair: 'f_pennants' },
  { legs: 'legs_rj', core: 'core_light', head: 'head_radar', arms: 'arms_light', wl: 'w_burst', wr: 'w_auto', hat: 'h_colander', flair: 'f_sashimono', mantle: 'mt_fin' },
];
const _v = new THREE.Vector3();

class Ally {
  constructor(game, x, z, T, slot, dmg, standing = false) {
    const pl = game.player;
    this.game = game; this.team = 0; this.isAlly = true; this.alive = true; this.untargetable = false;
    this.x = x; this.z = z; this.y = 14; this.gy = 0; this.vx = 0; this.vz = 0; this.radius = 0.8;
    this.standing = standing; this.focusT = 0; this.marked = null; this.guarding = false;
    this.maxHp = this.hp = standing ? WING.hp + pl.maxHp * WING.hpShare : 260 + pl.maxHp * 0.25; this.t = standing ? Infinity : T; this.slot = slot; this.dmg = dmg;
    this.heading = pl.heading; this.aim = pl.aim; this.cd = rand(0.4, 1); this.burst = 0; this.burstT = 0; this.side = 1; this.strafe = slot ? -1 : 1; this.strafeT = 2;
    let m = (game.frames && game.frames.takeStock(standing ? 'wing' : 'ally' + (slot % LOADOUTS.length))) || null; // made behind the loading screen and used again after it leaves (framepool.js); built here only if none is ready
    if (!m) { try { m = new Mech(standing ? WING.loadout : LOADOUTS[slot % LOADOUTS.length], pl.mech.pal, { scale: standing ? WING.scale : 0.7 }); } catch (e) { m = new Mech(LOADOUTS[0], pl.mech.pal, { scale: 0.7 }); } }
    this.mech = m;
    game.scene.add(m.root); m.place(x, z, this.heading);
    if (game.vehFriendly && game.vehFriendly.wingRide(this)) { /* rides in on its sled (vehicles-friendly.js) */ } else
    if (game.drops) { try { game.drops.ally(this); } catch (e) { report('allies:dropIn', e); } } else // comes down packed in its own small pod and unfolds (drops.js)
    game.fx.spawnBeam(x, z, pl.mech.pal.G);
    this.name = ['Line 22', 'LINE 22']; // the sous chef from mission 4, awake, on your wing (data/story.js)
    game.floatText(x, 3.4, z, Theme.idx ? 'LINE 22' : 'Line 22', Theme.idx ? 'grim' : 'cozy');
    try { game.banner(WING_LINES.arrive, 'info', 2.6); } catch (e) { report('allies:arriveBanner', e); /* presentation only */ }
    // who this is, over its own head for a few seconds (a small tag, not a letterboxed card: it arrives mid-play)
    this.speaker = 'Line 22'; // portrait hook: ui/portraits.js draws this speaker; a banner that wants a face can read ally.speaker
    if (standing) { try { game.floatText(x, 4.4, z, Theme.idx ? 'LINE 22 // WINGMATE' : 'Line 22 · your sous chef', Theme.idx ? 'grim' : 'cozy'); } catch (e) { report('allies:arriveLabel', e); /* presentation only */ } }
  }
  takeDamage(d, info = {}) {
    if (!this.alive) return 0;
    this.hp -= d; this.mech.flash = 0.5; this.mech.setDamage(this.hp / this.maxHp);
    if (info.dx !== undefined) this.mech.hit(info.dx, info.dz, d);
    if (this.hp <= 0) this.leave(true);
    return d;
  }
  leave(down) {
    if (!this.alive) return;
    const g = this.game, fx = g.fx;
    this.alive = false;
    if (down) { fx.explosion(this.x, 1.2, this.z, 1.6, { debris: [this.mech.pal.A, this.mech.pal.B] }); g.audio.play('explode', { size: 0.8, vol: 0.5 }); g.floatText(this.x, 3.4, this.z, Theme.idx ? 'LINE 22 DOWN' : 'Off for a nap!', 'warn'); if (this.standing && g.allies) g.allies.say('leave'); }
    else { fx.spawnBeam(this.x, this.z, this.mech.pal.G); g.floatText(this.x, 3.4, this.z, Theme.idx ? 'WINGMATE RTB' : 'Bye for now!', Theme.idx ? 'grim' : 'cozy'); }
    this.mech.dispose();
  }
  update(dt) {
    if (!this.alive) return;
    const g = this.game, pl = g.player, fx = g.fx;
    this.t -= dt;
    const won = g.state === 'won', stay = won && g.outro && g.outro.keepWing(); // won: it comes alongside for the closing pose and leaves as the crate's lid shuts (outro.js)
    if (this.t <= 0 || !pl.alive || (won && !stay)) { this.leave(false); return; }
    if (this.y > 0) { this.y = Math.max(0, this.y - dt * 34); if (this.y === 0) { if (!(this.game.drops && this.game.drops.busy(this))) fx.land(this.x, this.z, 0.8); if (this.mech.walker) this.mech.walker.reset(this.mech.root); } }
    // hold a slot beside the player, drift round a target when there is one
    const sa = Math.sin(pl.heading), ca = Math.cos(pl.heading), side = this.slot % 2 ? -1 : 1;
    let hx = pl.x - sa * 2.5 + ca * side * 3.6, hz = pl.z - ca * 2.5 - sa * side * 3.6;
    let gp0 = false;
    { const gp = g.tactics && g.tactics.wingPost(this); gp0 = !!gp; if (gp) { hx = gp.x; hz = gp.z; if (!this.guarding) { this.guarding = true; if (g.allies) g.allies.say('guard'); } } else this.guarding = false; } // standing over a pilot who has just woken
    let pick = g.tactics && g.tactics.wingTarget(this);
    if (pick && pick !== this.marked) { this.marked = pick; if (g.allies) g.allies.say('mark'); }
    // the formation's answer: it calls the priority target, and holds a shield-bearer's front so its back is yours (Allies.orders)
    const ord = this.standing && g.allies && !gp0 ? g.allies.orders(this, dt) : null;
    if (ord && ord.pin) { hx = ord.px; hz = ord.pz; pick = ord.pin; } else if (ord && ord.call && !pick) pick = ord.call;
    const big = this.standing && g.boss && g.boss.alive && !g.boss.untargetable && Math.hypot(g.boss.x - this.x, g.boss.z - this.z) < 26 ? g.boss : null; // the thing the mission is about comes first: a boss, or the courier you are chasing
    const tgt = won ? null : pick || markedNear(g, this.x, this.z, 22) || big || g.nearestEnemy(this.x, this.z, 22); // seam (prt-weapons, status.js): a hostile the player has MARKED comes before anything but the squad's own call
    if (this.focusT > 0) this.focusT -= dt;
    // once a mission, when you are nearly done for, it puts a barrier round you and takes the heat
    if (this.standing && g.allies && !g.allies.rescued && pl.alive && pl.hp > 0 && pl.hp < pl.maxHp * WING.rescue.at) {
      g.allies.rescued = true; pl.barrier = Math.max(pl.barrier || 0, 0) + Math.round(pl.maxHp * WING.rescue.barrier); pl.jellyT = Math.max(pl.jellyT || 0, WING.rescue.dur);
      g.audio.play('shield'); fx.ring(pl.x, pl.z, 1, 5, 0.4, this.mech.pal.G, 2); g.floatText(pl.x, 3.8, pl.z, Theme.idx ? 'COVERED' : 'Got you!', Theme.idx ? 'grim' : 'cozy'); g.allies.say('low', true);
    }
    let mx = hx - this.x, mz = hz - this.z; const hd = Math.hypot(mx, mz) || 1;
    const speed = hd > 12 ? 16 : 9.5;
    if (hd > 14) { this.x = hx; this.z = hz; fx.spawnBeam(hx, hz, this.mech.pal.G); } // never get left behind
    if (hd > 1.2) { mx /= hd; mz /= hd; } else { mx = 0; mz = 0; }
    if (tgt && hd < 7) {
      const dx = tgt.x - this.x, dz = tgt.z - this.z, d = Math.hypot(dx, dz) || 1;
      this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = rand(1.2, 2.6); this.strafe = -this.strafe; }
      mx = mx * 0.5 + (-dz / d) * this.strafe * 0.7 + (d < 6 ? -dx / d : 0) * 0.6; mz = mz * 0.5 + (dx / d) * this.strafe * 0.7 + (d < 6 ? -dz / d : 0) * 0.6;
    }
    const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    this.vx += (mx * speed - this.vx) * Math.min(1, dt * 7); this.vz += (mz * speed - this.vz) * Math.min(1, dt * 7);
    this.x += this.vx * dt; this.z += this.vz * dt;
    if (this.y < 1) g.world.collide(this);
    if (ml > 0.1) this.heading += clamp(angDiff(this.heading, Math.atan2(mx, mz)), -8 * dt, 8 * dt);
    const want = tgt ? Math.atan2(tgt.x - this.x, tgt.z - this.z) : pl.aim;
    this.aim += clamp(angDiff(this.aim, want), -9 * dt, 9 * dt);
    // short bursts at whatever is nearest
    this.cd -= dt;
    if (tgt && this.y === 0 && pl.control && this.cd <= 0 && this.burst <= 0 && Math.abs(angDiff(this.aim, want)) < 0.25 && g.world.los(this.x, this.z, tgt.x, tgt.z)) { const fo = this.focusT > 0 ? WING.focus.rate : 1; this.burst = this.standing ? WING.burst : 4; this.burstT = 0; this.cd = (this.standing ? rand(WING.cd[0], WING.cd[1]) : rand(1.0, 1.5)) * fo; }
    if (this.burst > 0) {
      this.burstT -= dt;
      if (this.burstT <= 0) {
        this.burstT = 0.1; this.burst--; this.side = -this.side;
        const m = this.mech.muzzle(this.side, _v);
        g.proj.spawn({ team: 0, kind: 'bullet', x: m.x, y: Math.max(1.2, m.y), z: m.z, ang: this.aim + rand(-0.05, 0.05), speed: 42, life: 0.6, dmg: this.dmg * (this.focusT > 0 ? WING.focus.dmg : 1), color: this.mech.pal.G, wid: 0.11, len: 0.8, style: 'w_auto' });
        fx.muzzle(m.x, m.y, m.z, this.aim, this.mech.pal.G, 0.6); this.mech.kick(this.side, 0.5);
        g.audio.play('chain', { vol: 0.3 });
      }
    }
    this.mech.update(dt, { x: this.x, z: this.z, y: this.y + (this.gy || 0), gy: this.gy || 0, heading: this.heading, aim: this.aim, vx: this.vx, vz: this.vz, alert: !!tgt, aimDist: 12 });
    // a small marker so you can tell friend from guest at a glance
    if (Math.random() < dt * 5) fx.glow.spawn(this.x, 3.1, this.z, 0, 0.4, 0, 0.4, 0.14, 0.03, 0xffffff, this.mech.pal.G, 0, 0, 0, 1.8);
  }
}

export class Allies {
  constructor(game) { this.game = game; /** @type {Ally[]} */ this.list = []; this.joined = false; this.backT = 0; this.rescued = false; this.lineT = 0; /** @type {Record<string, number>} */ this.said = {}; /** @type {any} */ this.ord = null; }
  get count() { let n = 0; for (const a of this.list) if (a.alive) n++; return n; }
  get wing() { for (const a of this.list) if (a.alive && a.standing) return a; return null; }
  // Line 22 speaks through the ordinary banner, rarely: each line at most twice a mission and never back to back (`now` skips the gap, for the rescue)
  say(key, now = false) {
    const g = this.game, line = WING_LINES[key]; if (!line) return;
    if ((this.said[key] || 0) >= 2 || (!now && this.lineT > 0)) return;
    this.said[key] = (this.said[key] || 0) + 1; this.lineT = WING.lineGap;
    try { g.banner(line, 'info', 2.6); } catch (e) { report('allies:lineBanner', e); /* presentation only */ }
  }
  // What Line 22 should be doing about the formation in front of you, decided on a timer: { call, pin, px, pz }.
  //   call: the squad's priority target (tactics.priority(), cmb-squads), marked and named when it changes
  //   pin : a shield-bearer with its guard up near you; (px, pz) is where to stand so it faces the wingmate, not you
  orders(a, dt) {
    const g = this.game, pl = g.player, O = this.ord || (this.ord = /** @type {any} */ ({ t: 0, call: null, pin: null, px: 0, pz: 0, callAt: -99, last: null }));
    if ((O.t -= dt) > 0) { if (O.pin && (!O.pin.alive || !guardUp(O.pin))) O.pin = null; if (O.call && !O.call.alive) O.call = null; return O; }
    O.t = WING.call.every; O.call = null; O.pin = null;
    let pr = null; try { pr = priorityTarget(g, WING.call.r); } catch (e) { pr = null; }
    if (pr && pr.alive && !pr.untargetable && Math.hypot(pr.x - pl.x, pr.z - pl.z) < WING.call.r) {
      O.call = pr;
      if (pr !== O.last && g.time - O.callAt > WING.call.gap) { O.last = pr; O.callAt = g.time; pr.markT = Math.max(pr.markT || 0, WING.call.mark); g.floatText(pr.x, 4.2 + (pr.radius || 1), pr.z, Theme.idx ? 'LINE 22: PRIORITY' : 'Line 22: that one first!', Theme.idx ? 'grim' : 'cozy'); g.fx.ring(pr.x, pr.z, 2.4, 0.6, 0.35, a.mech.pal.G, 2, 2.2); this.say('mark'); }
    }
    // (a window, not a switch: it holds a front for `T` seconds, then needs `rest`; tactics.target honours sq.pin while it is fresh)
    if (O.pinEnd === undefined) { O.pinEnd = 0; O.pinRest = 0; }
    if (a.hp > a.maxHp * WING.pin.hull && g.time >= O.pinRest) {
      let best = null, bd = WING.pin.r;
      for (const e of g.enemies) { if (!e.alive || e.untargetable || e.arm !== 'shield' || !guardUp(e) || (e.post && e.post.asleep)) continue; const d = Math.hypot(e.x - pl.x, e.z - pl.z); if (d < bd) { bd = d; best = e; } }
      if (best) { // stand off its front, to the side away from you; a squad fights what its leader fights, so the squad is told who has its eye (sq.pin)
        const dx = best.x - pl.x, dz = best.z - pl.z, l = Math.hypot(dx, dz) || 1, sd = (a.x - best.x) * -dz + (a.z - best.z) * dx >= 0 ? 1 : -1;
        let ox = (dx / l) * 0.5 + (-dz / l) * sd * 0.85, oz = (dz / l) * 0.5 + (dx / l) * sd * 0.85; const ol = Math.hypot(ox, oz) || 1;
        O.pin = best; O.px = best.x + (ox / ol) * WING.pin.stand; O.pz = best.z + (oz / ol) * WING.pin.stand;
        if (Math.hypot(a.x - best.x, a.z - best.z) < WING.pin.stand + 2.5) { // in place: the squad's eyes are on the wingmate
          if (!(O.pinEnd > g.time)) O.pinEnd = g.time + WING.pin.T;
          if (best.squad) { best.squad.pin = a; best.squad.pinUntil = g.time + WING.call.every + 0.3; }
          if (g.time + WING.call.every >= O.pinEnd) { O.pinRest = O.pinEnd + WING.pin.rest; O.pinEnd = 0; }
        }
        if (O.pinned !== best) { O.pinned = best; this.say('pin'); g.floatText(a.x, 3.8, a.z, Theme.idx ? 'PINNING IT: GO ROUND' : 'I have its eye. Go round!', Theme.idx ? 'grim' : 'cozy'); }
      }
    }
    return O;
  }
  // Behind the loading screen: the frames this mission's friends will need are made now (pool: game/framepool.js), not on the
  // frame they arrive. The standing wingmate when the mission has one; the called-in pair when the player carries the back unit.
  stock(pool) {
    const g = this.game, pl = g.player; if (!pl || !pl.mech) return;
    if (wingStanding(g)) pool.stock('wing', WING.loadout, pl.mech.pal, { scale: WING.scale });
    const wings = (pl.mech.backs || []).filter((u) => u.kind === 'wing').length;
    if (wings > 0) {
      const nEach = wings > 1 || (pl.sg && pl.sg.formation_captain) ? 2 : 1;
      for (let i = 0; i < LOADOUTS.length; i++) pool.stock('ally' + i, LOADOUTS[i], pl.mech.pal, { scale: 0.7 }, nEach);
    }
  }
  // the standing wingmate comes in beside the player (its pod or sled is chosen in the Ally constructor)
  join() {
    const g = this.game, pl = g.player, a = pl.heading + 1.6;
    const dmg = WING.dmg * (1 + (g.tier || 0) * WING.dmgTier);
    const ally = new Ally(g, pl.x + Math.sin(a) * 3.4, pl.z + Math.cos(a) * 3.4, Infinity, 0, dmg, true);
    this.list.push(ally); this.joined = true; return ally;
  }
  summon(T, dmg, n = 1) {
    const g = this.game, pl = g.player;
    const w = this.wing;
    if (w) { // Line 22 is already here: the Beacon calls focused fire instead of a second frame
      w.focusT = Math.min(T, WING.focus.T); w.hp = w.maxHp; w.mech.setDamage(1); w.cd = 0;
      g.fx.ring(w.x, w.z, 1, 4.5, 0.4, w.mech.pal.G, 2); g.floatText(w.x, 3.6, w.z, Theme.idx ? 'FOCUS FIRE' : 'All hands!', Theme.idx ? 'grim' : 'cozy'); g.audio.play('beep');
      return;
    }
    for (const a of this.list) a.leave(false);
    this.list.length = 0;
    for (let i = 0; i < n; i++) { const a = pl.heading + (i ? -1.6 : 1.6); this.list.push(new Ally(g, pl.x + Math.sin(a) * 3.4, pl.z + Math.cos(a) * 3.4, T, i, dmg)); }
  }
  targets(out) { for (const a of this.list) if (a.alive && a.y < 1) out.push(a); }
  nearest(x, z, maxR) { let best = null, bd = maxR * maxR; for (const a of this.list) { if (!a.alive) continue; const d = (a.x - x) ** 2 + (a.z - z) ** 2; if (d < bd) { bd = d; best = a; } } return best; }
  update(dt) {
    const g = this.game; if (this.lineT > 0) this.lineT -= dt;
    for (let i = this.list.length - 1; i >= 0; i--) { const a = this.list[i]; a.update(dt); if (!a.alive) { if (a.standing && g.state === 'play') this.backT = WING.back; this.list.splice(i, 1); } }
    if (wingStanding(g) && g.state === 'play' && g.player && g.player.alive && g.player.control !== false && !this.wing) {
      if (!this.joined) { if ((g.time || 0) >= WING.joinAt) { try { this.join(); } catch (e) { this.joined = true; report('allies:join', e); } } }
      else if (this.backT > 0) { this.backT -= dt; if (this.backT <= 0) { try { this.join(); } catch (e) { report('allies:rejoin', e); } } }
    }
  }
  dispose() { for (const a of this.list) if (a.alive) { a.alive = false; a.mech.dispose(); } this.list.length = 0; }
}
