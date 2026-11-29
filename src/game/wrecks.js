// @ts-check
// Wreckage: real pieces of destroyed frames and props thattumble, settle, linger, then sink away.
import { rand } from '../core/util.js';

export class Wrecks {
  constructor(scene, fx, horror) {
    this.scene = scene; this.fx = fx; this.horror = horror;
    /** @type {any} */ this.world = null; // battle.js hands it the level's world (water, splashes)
    this.list = [];
    this.max = 46;
  }

  // obj must already be parented to the scene (use scene.attach to keep its world transform).
  add(obj, o = {}) {
    if (this.list.length >= this.max) this._finish(this.list.shift());
    const c = {
      obj, vx: o.vx ?? rand(-4, 4), vy: o.vy ?? rand(5, 10), vz: o.vz ?? rand(-4, 4),
      wx: rand(-5, 5), wy: rand(-3, 3), wz: rand(-5, 5),
      life: o.life ?? rand(4.5, 7), floor: o.floor ?? rand(0.15, 0.4), rest: false, smoke: o.smoke ?? true,
      s0: obj.scale.x, done: o.done || null, t: 0,
    };
    obj.userData.dyn = true; // never mistaken for part of the level
    obj.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    this.list.push(c);
    return c;
  }

  _finish(c) {
    c.obj.traverse((m) => { if (m.geometry) m.geometry.dispose(); });
    this.scene.remove(c.obj);
    if (c.done) c.done();
  }

  update(dt) {
    const fx = this.fx;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i], o = c.obj;
      c.life -= dt; c.t += dt;
      if (c.life <= 0) { this._finish(c); this.list.splice(i, 1); continue; }
      if (!c.rest) {
        c.vy -= 26 * dt;
        o.position.x += c.vx * dt; o.position.y += c.vy * dt; o.position.z += c.vz * dt;
        o.rotation.x += c.wx * dt; o.rotation.y += c.wy * dt; o.rotation.z += c.wz * dt;
        // over open water there is no floor: the piece drops to the surface, throws up spray and is gone
        if (o.position.y < c.floor && this.world && this.world.waterLife && this.world.waterLife.sink(o.position.x, o.position.z)) { if (o.position.y < this.world.waterY + 0.1) { this.world.splash(o.position.x, o.position.z, 0.8); this._finish(c); this.list.splice(i, 1); } continue; }
        if (o.position.y < c.floor) {
          o.position.y = c.floor;
          if (Math.abs(c.vy) > 3) { fx.dust(o.position.x, o.position.z, 3, 0.4, 2); if (this.horror) fx.sparks(o.position.x, 0.3, o.position.z, 3, 0xffb060, 5); }
          c.vy = -c.vy * 0.32; c.vx *= 0.55; c.vz *= 0.55; c.wx *= 0.45; c.wy *= 0.45; c.wz *= 0.45;
          if (Math.abs(c.vy) < 1.2) { c.rest = true; c.vy = 0; }
        }
      } else if (c.smoke && Math.random() < dt * (this.horror ? 2.4 : 0.8) && c.life > 1) {
        if (this.horror) { fx.smoke(o.position.x, o.position.y + 0.4, o.position.z, 1, 0.4); if (Math.random() < 0.3) fx.fire(o.position.x, o.position.y + 0.2, o.position.z, 1, 0.35); }
        else fx.lit.spawn(o.position.x, o.position.y + 0.4, o.position.z, rand(-0.2, 0.2), rand(0.8, 1.4), rand(-0.2, 0.2), 0.7, 0.16, 0.4, 0xffffff, 0xfff0f6, -0.3, 1.5);
      }
      if (c.life < 0.7) { const k = Math.max(0.01, c.life / 0.7); o.scale.setScalar(c.s0 * k); o.position.y -= dt * 0.3; }
    }
  }

  dispose() { for (const c of this.list) this._finish(c); this.list.length = 0; }
}
