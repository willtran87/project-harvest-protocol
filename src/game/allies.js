// Wingmates: small friendly frames that fight beside the player for a while.
// Called in by the Wingmate back unit; hostiles will shoot at them, so they also draw fire.
import { Mech } from '../mech/mech.js';
import { BUILDERS } from '../mech/builders.js';
import { Theme } from '../core/theme.js';
import { clamp, angDiff, rand } from '../core/util.js';
import * as THREE from 'three';

// the Wingmate back unit borrows the sentry pack's model until it has one of its own
if (BUILDERS && !BUILDERS.b_wing) BUILDERS.b_wing = (pal, mat) => BUILDERS.b_sentry(pal, mat);

const LOADOUTS = [
  { legs: 'legs_biped', core: 'core_berry', head: 'head_std', arms: 'arms_light', wl: 'w_auto', wr: 'w_needle' },
  { legs: 'legs_rj', core: 'core_light', head: 'head_radar', arms: 'arms_light', wl: 'w_burst', wr: 'w_auto' },
];
const _v = new THREE.Vector3();

class Ally {
  constructor(game, x, z, T, slot, dmg) {
    const pl = game.player;
    this.game = game; this.team = 0; this.isAlly = true; this.alive = true; this.untargetable = false;
    this.x = x; this.z = z; this.y = 14; this.vx = 0; this.vz = 0; this.radius = 0.8;
    this.maxHp = this.hp = 260 + pl.maxHp * 0.25; this.t = T; this.slot = slot; this.dmg = dmg;
    this.heading = pl.heading; this.aim = pl.aim; this.cd = rand(0.4, 1); this.burst = 0; this.burstT = 0; this.side = 1; this.strafe = slot ? -1 : 1; this.strafeT = 2;
    const m = (this.mech = new Mech(LOADOUTS[slot % LOADOUTS.length], pl.mech.pal, { scale: 0.7 }));
    game.scene.add(m.root); m.place(x, z, this.heading);
    game.fx.spawnBeam(x, z, pl.mech.pal.G);
    game.floatText(x, 3.4, z, Theme.idx ? 'WINGMATE ON STATION' : 'Here to help!', Theme.idx ? 'grim' : 'cozy');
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
    if (down) { fx.explosion(this.x, 1.2, this.z, 1.6, { debris: [this.mech.pal.A, this.mech.pal.B] }); g.audio.play('explode', { size: 0.8, vol: 0.5 }); g.floatText(this.x, 3.4, this.z, Theme.idx ? 'WINGMATE DOWN' : 'Off for a nap!', 'warn'); }
    else { fx.spawnBeam(this.x, this.z, this.mech.pal.G); g.floatText(this.x, 3.4, this.z, Theme.idx ? 'WINGMATE RTB' : 'Bye for now!', Theme.idx ? 'grim' : 'cozy'); }
    this.mech.dispose();
  }
  update(dt) {
    if (!this.alive) return;
    const g = this.game, pl = g.player, fx = g.fx;
    this.t -= dt;
    if (this.t <= 0 || !pl.alive || g.state === 'won') { this.leave(false); return; }
    if (this.y > 0) { this.y = Math.max(0, this.y - dt * 34); if (this.y === 0) { fx.land(this.x, this.z, 0.8); if (this.mech.walker) this.mech.walker.reset(this.mech.root); } }
    // hold a slot beside the player, drift round a target when there is one
    const sa = Math.sin(pl.heading), ca = Math.cos(pl.heading), side = this.slot % 2 ? -1 : 1;
    const hx = pl.x - sa * 2.5 + ca * side * 3.6, hz = pl.z - ca * 2.5 - sa * side * 3.6;
    const tgt = g.nearestEnemy(this.x, this.z, 22);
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
    if (tgt && this.y === 0 && pl.control && this.cd <= 0 && this.burst <= 0 && Math.abs(angDiff(this.aim, want)) < 0.25 && g.world.los(this.x, this.z, tgt.x, tgt.z)) { this.burst = 4; this.burstT = 0; this.cd = rand(1.0, 1.5); }
    if (this.burst > 0) {
      this.burstT -= dt;
      if (this.burstT <= 0) {
        this.burstT = 0.1; this.burst--; this.side = -this.side;
        const m = this.mech.muzzle(this.side, _v);
        g.proj.spawn({ team: 0, kind: 'bullet', x: m.x, y: Math.max(1.2, m.y), z: m.z, ang: this.aim + rand(-0.05, 0.05), speed: 42, life: 0.6, dmg: this.dmg, color: this.mech.pal.G, wid: 0.11, len: 0.8, style: 'w_auto' });
        fx.muzzle(m.x, m.y, m.z, this.aim, this.mech.pal.G, 0.6); this.mech.kick(this.side, 0.5);
        g.audio.play('chain', { vol: 0.3 });
      }
    }
    this.mech.update(dt, { x: this.x, z: this.z, y: this.y + (this.gy || 0), heading: this.heading, aim: this.aim, vx: this.vx, vz: this.vz, alert: !!tgt, aimDist: 12 });
    // a small marker so you can tell friend from guest at a glance
    if (Math.random() < dt * 5) fx.glow.spawn(this.x, 3.1, this.z, 0, 0.4, 0, 0.4, 0.14, 0.03, 0xffffff, this.mech.pal.G, 0, 0, 0, 1.8);
  }
}

export class Allies {
  constructor(game) { this.game = game; this.list = []; }
  get count() { let n = 0; for (const a of this.list) if (a.alive) n++; return n; }
  summon(T, dmg, n = 1) {
    const g = this.game, pl = g.player;
    for (const a of this.list) a.leave(false);
    this.list.length = 0;
    for (let i = 0; i < n; i++) { const a = pl.heading + (i ? -1.6 : 1.6); this.list.push(new Ally(g, pl.x + Math.sin(a) * 3.4, pl.z + Math.cos(a) * 3.4, T, i, dmg)); }
  }
  targets(out) { for (const a of this.list) if (a.alive && a.y < 1) out.push(a); }
  nearest(x, z, maxR) { let best = null, bd = maxR * maxR; for (const a of this.list) { if (!a.alive) continue; const d = (a.x - x) ** 2 + (a.z - z) ** 2; if (d < bd) { bd = d; best = a; } } return best; }
  update(dt) { for (let i = this.list.length - 1; i >= 0; i--) { const a = this.list[i]; a.update(dt); if (!a.alive) this.list.splice(i, 1); } }
  dispose() { for (const a of this.list) if (a.alive) { a.alive = false; a.mech.dispose(); } this.list.length = 0; }
}
