// @ts-check
// Character animation layered on top of the rig: loose parts that lag and sway, anticipation and squash,
// faces that react, weapons that heat up and get grubby, and a signature idle / victory move per animal.
// Everything here is additive: Mech.update lays down the base pose each frame, then MechAnim.update adjusts it.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, damp, angDiff } from '../core/util.js';

const PI = Math.PI, TAU = PI * 2;
const ease = (p) => p * p * (3 - 2 * p);
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

// ---- moves: p runs 0..1, w is an in/out envelope, o collects offsets, E is how broadly this layer plays it ----
const MOVES = {
  hop: (p, w, o, E) => { const j = Math.abs(Math.sin(p * TAU)); o.y += j * 0.45 * E * w; o.sy += (j - 0.4) * 0.12 * E * w; o.arm -= j * 0.5 * w; o.wagB += Math.sin(p * TAU * 2) * 0.5 * w; },
  tuck: (p, w, o) => { o.headZ -= w * 0.34; o.y -= w * 0.22; o.pitch += w * 0.16; o.sy -= w * 0.08; o.headP += w * 0.2; },
  wag: (p, w, o, E) => { const s = Math.sin(p * TAU * 3); o.roll += s * 0.15 * w * E; o.yaw += Math.cos(p * TAU * 3) * 0.2 * w; o.wagB += s * w; },
  spin: (p, w, o, E) => { o.yaw += ease(p) * TAU; o.y += w * 0.2 * E; o.arm -= w * 0.4; o.wagB += Math.sin(p * TAU * 2) * 0.7 * w; },
  flex: (p, w, o, E) => { o.arm -= w * 1.3; o.pitch -= w * 0.14; o.sx += w * 0.06 * E; o.headP -= w * 0.15; },
  wiggle: (p, w, o, E) => { const s = Math.sin(p * TAU * 4); o.roll += s * 0.13 * w * E; o.y += Math.abs(s) * 0.08 * w * E; o.headY += s * 0.2 * w; o.wagB += s * 0.85 * w; },
  salute: (p, w, o) => { o.armR -= w * 1.55; o.headP -= w * 0.1; o.pitch -= w * 0.05; },
  nod: (p, w, o) => { o.headP += Math.sin(p * TAU * 2) * 0.3 * w; },
  stomp: (p, w, o, E) => { const s = Math.sin(p * TAU * 2); o.y -= Math.abs(s) * 0.14 * w; o.roll += s * 0.13 * w * E; o.sy -= Math.abs(s) * 0.05 * w * E; },
  shimmy: (p, w, o, E) => { const s = Math.sin(p * TAU * 5); o.yaw += s * 0.13 * w; o.roll -= s * 0.07 * w * E; o.arm -= w * 0.25; o.wagB += s * 0.9 * w; },
  stretch: (p, w, o, E) => { o.sy += w * 0.13 * E; o.arm -= w * 0.95; o.headP -= w * 0.28; o.pitch -= w * 0.08; o.mouth += w * 0.6; o.wagB += Math.sin(p * TAU) * 0.45 * w; },
  bow: (p, w, o) => { o.pitch += w * 0.48; o.headP += w * 0.28; o.arm += w * 0.2; },
  roar: (p, w, o, E) => { o.pitch -= w * 0.24; o.headP -= w * 0.4; o.arm -= w * 0.55; o.mouth += w; o.sx += w * 0.05 * E; o.wagB += Math.sin(p * TAU * 3) * 0.6 * w; },
  peck: (p, w, o) => { o.headP += Math.abs(Math.sin(p * TAU * 3)) * 0.45 * w; o.headZ += Math.abs(Math.sin(p * TAU * 3)) * 0.08 * w; },
  coil: (p, w, o, E) => { const s = Math.sin(p * TAU * 2); o.yaw += s * 0.38 * w; o.headY -= s * 0.4 * w; o.headP -= w * 0.18; o.y += w * 0.14 * E; o.wagB -= s * 0.95 * w; },
  strut: (p, w, o, E) => { const s = Math.sin(p * TAU * 4); o.headZ += s * 0.1 * w; o.y += Math.abs(s) * 0.05 * w * E; o.pitch -= w * 0.08; o.wagB += s * 0.5 * w; },
  pound: (p, w, o) => { const s = Math.sin(p * TAU * 4); o.armL -= Math.max(0, s) * 0.9 * w; o.armR -= Math.max(0, -s) * 0.9 * w; o.pitch -= w * 0.1; o.mouth += w * 0.5; },
  wave: (p, w, o) => { o.armL -= w * 1.4; o.roll += Math.sin(p * TAU * 3) * 0.06 * w; o.headY += w * 0.2; o.wagB += Math.sin(p * TAU * 3) * 0.55 * w; },
  shiver: (p, w, o, E) => { o.roll += Math.sin(p * TAU * 12) * 0.035 * w * E; o.sy -= w * 0.04; o.arm += w * 0.15; o.wagB += Math.sin(p * TAU * 10) * 0.45 * w; },
  // a sleeper waking: one long yawn with both arms up, then down onto its seat, a nod, and a look round
  wakesit: (p, w, o, E) => { const q = p * 1.25, up = Math.sin(clamp(q / 0.42, 0, 1) * PI), s = ease(clamp((q - 0.34) / 0.3, 0, 1)), look = clamp((q - 0.68) / 0.2, 0, 1); o.arm -= up * 1.25 - s * 0.25; o.headP += -up * 0.34 + s * 0.26 - look * 0.2; o.headY += Math.sin(look * PI) * 0.35; o.sy += up * 0.1 * E - s * 0.05; o.sx += s * 0.04; o.mouth += up * 0.8; o.pitch -= up * 0.1 + s * 0.12; o.y -= s * 0.1; o.roll += Math.sin(q * TAU * 1.5) * 0.03 * s; },
  // a look round: left, right, and back to the front (the hangar plays it when a head is pointed at; it used to fall through to a nod)
  scan: (p, w, o) => { o.headY += Math.sin(p * TAU) * 0.7 * w; o.headP -= w * 0.08; o.yaw += Math.sin(p * TAU) * 0.12 * w; },
  cheer: (p, w, o, E) => { const j = Math.abs(Math.sin(p * TAU * 1.5)); o.y += j * 0.4 * E * w; o.arm -= w * 1.35; o.headP -= w * 0.2; o.mouth += w; o.sy += (j - 0.4) * 0.1 * E * w; o.wagB += Math.sin(p * TAU * 4) * 0.85 * w; },
};
// [idle flourish, victory] for each head; anything not listed is dealt a pair by its name
const SIGNATURE = {
  std: ['tuck', 'stomp'], radar: ['hop', 'cheer'], heavy: ['stretch', 'roar'], sniper: ['nod', 'salute'], newt: ['wiggle', 'spin'], lobster: ['pound', 'flex'],
  giraffe: ['nod', 'bow'], beaver: ['wag', 'pound'], axolotl: ['wiggle', 'cheer'], boar: ['stomp', 'roar'], cheetah: ['stretch', 'spin'], capybara: ['nod', 'wiggle'],
  badger: ['shiver', 'pound'], salamander: ['wiggle', 'coil'], basilisk: ['coil', 'roar'], owl: ['peck', 'salute'], ram: ['stomp', 'bow'], frog: ['hop', 'cheer'],
  rhino: ['stomp', 'flex'], rooster: ['strut', 'roar'], shark: ['shimmy', 'spin'], prawn: ['shimmy', 'flex'], hamster: ['shiver', 'hop'], goose: ['strut', 'wave'],
  cobra: ['coil', 'coil'], koala: ['stretch', 'wave'], gecko: ['wag', 'shimmy'], penguin: ['wag', 'cheer'], python: ['coil', 'flex'], crab: ['shimmy', 'pound'],
  porcupine: ['shiver', 'flex'], yeti: ['pound', 'roar'], dodo: ['peck', 'hop'], hare: ['hop', 'spin'], mantis: ['nod', 'salute'], caterpillar: ['wiggle', 'stretch'],
  chameleon: ['nod', 'shimmy'], walrus: ['wag', 'bow'], armadillo: ['tuck', 'spin'], lynx: ['stretch', 'salute'], otter: ['wag', 'cheer'], sheep: ['shiver', 'hop'],
  kraken: ['wave', 'flex'], fox: ['wag', 'bow'], mammoth: ['stomp', 'roar'], golem: ['stomp', 'flex'], oyster: ['tuck', 'wave'], goat: ['hop', 'stomp'], viper: ['coil', 'spin'],
};
const IDLES = ['nod', 'wag', 'wiggle', 'stretch', 'shimmy', 'hop', 'shiver', 'strut'], WINS = ['cheer', 'flex', 'spin', 'roar', 'salute', 'bow', 'pound', 'wave'];
// held poses: mech.pose(name, seconds)
const POSES = {
  victory: { arm: -1.3, pitch: -0.12, headP: -0.25, y: 0.1, mouth: 1, joy: 1 },
  menace: { pitch: 0.22, headP: 0.14, arm: -0.3, sy: -0.05, sx: 0.05, grim: 0.7 },
  ready: { pitch: 0.1, arm: -0.18, sy: -0.03 },
  bow: { pitch: 0.5, headP: 0.3, arm: 0.2 },
  salute: { armR: -1.55, headP: -0.1, pitch: -0.05 },
  tuck: { headZ: -0.34, y: -0.22, pitch: 0.16, sy: -0.08 },
  flex: { arm: -1.3, pitch: -0.14, sx: 0.06, headP: -0.15, joy: 0.5 },
  roar: { pitch: -0.24, headP: -0.4, arm: -0.55, mouth: 1, sx: 0.05 },
  wave: { armL: -1.4, headY: 0.2, joy: 0.6 },
  sleep: { pitch: 0.3, headP: 0.4, arm: 0.25, sy: -0.05, sleepy: 1 },
};
const ZERO = () => ({ y: 0, sy: 0, sx: 0, pitch: 0, roll: 0, yaw: 0, headP: 0, headY: 0, headZ: 0, arm: 0, armL: 0, armR: 0, mouth: 0, wagB: 0 });

export class MechAnim {
  constructor(m) {
    this.m = m;
    this.lod = !m.useTiers;                 // hostiles, allies and thumbnails get the cheap path
    this.E = Theme.idx ? 0.45 : 1;          // the market plays everything broadly, the war layer keeps it tight
    this.war = !!Theme.idx;
    this.o = ZERO();
    this.act = null; this.held = null; this.heldK = 0;
    this.idleT = 0; this.nextIdle = 4 + Math.random() * 6;
    this.joyT = 0; this.joy = 0; this.grimT = 0; this.grim = 0; this.worry = 0; this.sleepy = 0; this.yawn = 0; this.yawnT = 6; this.flare = 0;
    this.st = 0; this.pp = 0; this.pv = 0; this.shotK = 0; this.hitK = 0; this.jy = 0; this.wasSkate = false;
    this.pvx = 0; this.pvz = 0; this.py = 0; this.t = Math.random() * 9;
    const head = m.head.group;
    this.headBase = head.position.clone();
    const id = (m.loadout.head || '').replace(/^head_/, ''), h = hash(id);
    this.sig = SIGNATURE[id] || [IDLES[h % IDLES.length], WINS[(h >>> 4) % WINS.length]];
    /** @type {any[]} */ this.dang = []; // loose parts (filled by _dangly)
    this._dangly();
    this._weapons();
  }

  // ---- 11. loose parts: each hangs off a damped spring driven by how the frame is being thrown about ----
  _dangly() {
    const m = this.m, D = (this.dang = []);
    const add = (node, o = {}) => { if (!node) return; D.push({ node, bx: node.rotation.x, bz: node.rotation.z, add: !!o.add, ax: 0, az: 0, vx: 0, vz: 0, k: o.k || 60, d: o.d || 5, gain: o.gain || 1, amp: o.amp || 0.5, ph: Math.random() * TAU, idle: o.idle ?? 0.02 }); };
    for (const t of m._dang || []) add(t.node, t);                        // crest, toppings, shoulder mounts, flair, anything a builder tagged
    for (const u of m.backs || []) if (u.kind !== 'none') add(u.group, { add: true, k: 90, d: 9, gain: 0.35, amp: 0.16, idle: 0 }); // packs rock on their mounts
    if (this.war) for (const a of m.arms) add(a.pauld, { add: true, k: 120, d: 7, gain: 0.3, amp: 0.12, idle: 0 });            // loose plates
    if (this.war && !this.lod) { // a whip aerial behind the head
      const b = new Builder(m.pal); b.cyl('K', 0.012, 0.02, 0.9, 4, 0, 0.45, 0); b.cyl('L', 0.03, 0.03, 0.06, 5, 0, 0.03, 0);
      const g = new THREE.Group(), mesh = b.build(m.mat); g.add(mesh);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff4a3a, toneMapped: false })); tip.position.y = 0.92; tip.layers.set(1); g.add(tip);
      g.position.set(0.24, 0.3, -0.3); m.head.group.add(g); this.whipTip = tip;
      add(g, { k: 38, d: 3, gain: 2.2, amp: 0.7, idle: 0.03 });
    }
  }

  // ---- 14. weapons: a hot barrel glows and fumes; a long mission leaves drips (market) or soot and oil (war) ----
  _weapons() {
    const m = this.m;
    for (const a of m.arms) {
      a.hot = 0; a.shotsW = 0; a.fumeT = 0;
      const mz = a.muzzle; // already in hand space
      // the weapon's far end in the hand's frame (a blade's tip is well past its "muzzle"): the rig keeps it off the floor when the arm hangs
      try { a.hand.updateWorldMatrix(true, true); const bb = new THREE.Box3().setFromObject(a.weapon.group); a.reach = bb.isEmpty() ? mz.z : Math.max(mz.z, bb.applyMatrix4(_m4.copy(a.hand.matrixWorld).invert()).max.z); } catch (e) { a.reach = mz.z; }
      const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: this.war ? 0xff5a1a : 0xffb04a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      glow.layers.set(1); glow.position.set(mz.x, mz.y, mz.z - 0.34); glow.scale.set(0.15, 0.15, 0.46); glow.visible = false;
      a.hand.add(glow); a.glow = glow;
      a.grime = null;
      if (this.lod) continue;
      const W = a.weapon, wm = W.muzzle || [0, 0, 1.2], drips = [];
      for (let i = 0; i < 3; i++) {
        const b = new Builder(m.pal), z = wm[2] * (0.45 + i * 0.2), y = (wm[1] || 0) - 0.1;
        if (this.war) { b.box('K', 0.03, 0.22, 0.14, (i % 2 ? 1 : -1) * 0.1, y + 0.04, z); b.box('K', 0.12, 0.02, 0.2, 0, y + 0.19, z - 0.05); }
        else { b.ball('cream', 0.05, 0, (i - 1) * 0.05, y - 0.03, z, 1, 1.9, 1); b.ball('cream', 0.035, 0, (i - 1) * 0.05, y - 0.13, z, 1, 1.3, 1); }
        const mesh = b.build(m.mat); mesh.visible = false; W.group.add(mesh); drips.push(mesh);
      }
      a.grime = drips;
    }
  }

  // ---- hooks from the rig ----
  shot(a, amt) { a.hot = Math.min(1.3, (a.hot || 0) + amt * 0.1 + 0.035); a.shotsW = (a.shotsW || 0) + amt; if (amt >= 0.9) this.shotK = Math.min(1, this.shotK + amt * 0.6); this.idleT = 0; this._wake(); }
  hurt(k) { this.grimT = 0.3 + k * 0.35; this.hitK = Math.min(1, this.hitK + k); this.flare = 1; this.idleT = 0; this._wake(); }
  joyful(t = 1.1) { this.joyT = t; this.flare = 1; }
  _wake() { if (this.act && this.act.idle) this.act = null; this.sleepy = Math.min(this.sleepy, 0.3); }
  play(name, dur = 1.6, idle = false) { if (!MOVES[name]) name = 'nod'; this.act = { fn: MOVES[name], t: 0, dur, idle }; }
  victory(dur = 2.4) { this.play(this.sig[1], dur); this.joyT = dur + 1.5; }
  idleFlourish(dur = 1.7) { this.play(this.sig[0], dur, true); }
  pose(name, hold = 1.5) { const p = POSES[name]; if (!p) { this.held = null; return; } this.held = { p, t: hold }; if (p.joy) this.joyT = hold; if (p.grim) this.grimT = hold; }
  // puffs from hot barrels; called by whoever owns an effects system
  fume(fx, dt) {
    const m = this.m;
    { // idle life (stow.js idleLife): as the shoulder plates lift, the frame lets off a puff from under each
      const I = m._il; if (I && I.k > 0 && I.k < 0.9 && !I.puffed) { I.puffed = true; for (const a of m.arms) { if (!a.pauld || !a.pauld.visible) continue; a.pauld.getWorldPosition(_v); fx.smoke(_v.x, _v.y + 0.25 * m.scale, _v.z, 2, this.war ? 0.2 : 0.26, this.war ? 0x8a9098 : 0xfffaf0); } } else if (I && I.k <= 0) I.puffed = false; }
    if (this.war && m.torso && m.power > 0.5) { // exhaust: a thin trail off the rear deck, thicker and darker as the frame is hurt; a shimmer over a hot one
      this.exT = (this.exT || 0) - dt;
      if (this.exT <= 0) {
        const hurt = m.hurt || 0, hot = Math.max(m.heatK || 0, m.over || 0), bb = m.backBase;
        this.exT = 0.44 - hurt * 0.3; this.exS = -(this.exS || 1);
        const p = m.torso.localToWorld(_v.set(this.exS * 0.28, bb ? bb[1] + 0.3 : 1.2, bb ? bb[2] - 0.12 : -0.6));
        fx.smoke(p.x, p.y, p.z, 1, 0.15 + hurt * 0.24, hurt > 0.5 ? 0x2a2624 : 0x7c828a);
        if (hot > 0.7 && fx.px && fx.px.haze) fx.px.haze(p.x, p.y + 0.5, p.z, 0.3, 1.5, 0.5);
      }
    }
    for (const a of m.arms) {
      if (!(a.hot > 0.55)) continue;
      a.fumeT -= dt; if (a.fumeT > 0) continue; a.fumeT = 0.16 + (1.3 - a.hot) * 0.25;
      const p = a.hand.localToWorld(_v.copy(a.muzzle)); fx.smoke(p.x, p.y + 0.1, p.z, 1, 0.22 + a.hot * 0.12);
    }
  }

  update(dt, s, speed, hr, emo) {
    const m = this.m, E = this.E, h = Math.min(dt, 0.033), o = this.o;
    this.t += dt;
    for (const k in o) o[k] = 0;
    const torso = m.torso, head = m.head.group;
    const moving = speed > 0.4, alert = !!s.alert || m.fireT < 1.2;

    // ---- world motion in the frame of the aim ----
    const vx = Number.isFinite(s.vx) ? s.vx : 0, vz = Number.isFinite(s.vz) ? s.vz : 0, aim = Number.isFinite(s.aim) ? s.aim : 0;
    const ax = (vx - this.pvx) / Math.max(dt, 1e-4), az = (vz - this.pvz) / Math.max(dt, 1e-4); this.pvx = vx; this.pvz = vz;
    const y = s.y || 0, vy = (y - this.py) / Math.max(dt, 1e-4); this.py = y;
    const sa = Math.sin(aim), ca = Math.cos(aim);
    const fa = clamp(ax * sa + az * ca, -60, 60), ra = clamp(ax * ca - az * sa, -60, 60), fv = vx * sa + vz * ca;

    // ---- 15. signature moves and held poses ----
    if (!this.lod) {
      if (moving || alert) { this.idleT = 0; if (this.act && this.act.idle) this.act = null; }
      else { this.idleT += dt; if (!this.act && !this.held && this.idleT > this.nextIdle && m.power > 0.9) { this.idleFlourish(); this.nextIdle = this.idleT + 6 + Math.random() * 8; } }
    }
    if (this.act) { const A = this.act; A.t += dt; const p = A.t / A.dur; if (p >= 1) this.act = null; else A.fn(p, Math.sin(Math.min(1, p) * PI) ** 0.6, o, E); }
    let poseJoy = 0;
    if (this.held) { this.held.t -= dt; this.heldK = damp(this.heldK, this.held.t > 0 ? 1 : 0, 9, dt); const P = this.held.p, k = ease(clamp(this.heldK, 0, 1)); for (const key in P) if (key in o) o[key] += P[key] * k; if (P.sleepy) this.sleepy = Math.max(this.sleepy, k); poseJoy = (P.joy || 0) * k; if (this.held.t <= 0 && this.heldK < 0.02) { this.held = null; this.heldK = 0; } }

    // ---- 12. anticipation, stretch and squash ----
    const skate = !!s.skate;
    if (skate && !this.wasSkate) { this.pv += 5 * E; this.st = Math.max(this.st, 0.2); }                                  // lunge into the dash
    if (!skate && this.wasSkate) { this.pv -= 6 * E; m.sq = Math.min(0.2, m.sq + 0.07 * E); m.dipV += 2.2 * E; }           // skid to a stop: rock back and sit down
    this.wasSkate = skate;
    this.st = damp(this.st, skate ? 1 : 0, skate ? 16 : 9, dt);
    this.pv += (-this.pp * 90 - this.pv * 10) * h; this.pp += this.pv * h;
    this.shotK = damp(this.shotK, 0, 12, dt); this.hitK = damp(this.hitK, 0, 10, dt);
    this.jy = damp(this.jy, clamp(vy * 0.02, -0.1, 0.16) * E, 14, dt);
    torso.rotation.x += this.pp * 0.1 + o.pitch;
    torso.rotation.z += o.roll;
    torso.rotation.y += o.yaw;
    torso.position.y += o.y;
    for (const a of m.arms) { // a swing winds up against its direction, then the whole body follows through
      if (a.cock > 0.05) { torso.rotation.x -= a.cock * (a.swStyle === 'slam' ? 0.15 : 0.08); torso.rotation.y += a.side * a.cock * 0.18; }
      if (a.swing > 0) {
        const ph = 1 - a.swing, f = ph < 0.2 ? -(ph / 0.2) * 0.3 : ph < 0.5 ? -0.3 + ease((ph - 0.2) / 0.3) * 0.8 : 0.5 * (1 - (ph - 0.5) / 0.5);
        const st = a.swStyle || 'slash', sd = a.swDir || 1;
        if (st === 'thrust') { torso.rotation.y += -a.side * f * 0.26; torso.rotation.x += f * 0.22; }
        else if (st === 'slam') { torso.rotation.y += -a.side * f * 0.16; torso.rotation.x += f * 0.32; }
        else { torso.rotation.y += -a.side * sd * f * 0.55 * (0.5 + E * 0.5); torso.rotation.x += Math.max(0, f) * 0.12; }
      }
      const v = o.arm + (a.side > 0 ? o.armL : o.armR);
      if (v) { if (a.upper) a.upper.rotation.x += v; else a.pivot.rotation.x += v * 0.7; }
    }
    { // the body itself stretches and squashes; arms hang off the torso, so muzzles stay where the aim puts them
      const cs = m.core.group.scale, st = this.st * 0.2 * E, sh = this.shotK * E, hk = this.hitK * E;
      const sy = 1 + o.sy + this.jy - st * 0.4 + sh * 0.04 - hk * 0.1, sx = 1 + o.sx - st * 0.35 - this.jy * 0.5 + hk * 0.08, sz = 1 + o.sx + st - sh * 0.07 - this.jy * 0.5 + hk * 0.08;
      cs.set(cs.x * sx, cs.y * sy, cs.z * sz);
    }

    // ---- head ----
    head.rotation.x += o.headP; head.rotation.y += o.headY;
    head.position.set(this.headBase.x, this.headBase.y + (o.sy + this.jy) * 0.3, this.headBase.z + o.headZ - this.st * 0.05 * E);

    // ---- 11. loose parts ----
    {
      const turn = clamp(hr, -8, 8), bounce = clamp(m.dipV * 0.02 + vy * 0.01, -0.3, 0.3);
      for (const d of this.dang) {
        const tx = clamp((-fa * 0.012 - fv * 0.012 + bounce) * d.gain, -d.amp, d.amp), tz = clamp((ra * 0.012 + turn * 0.03) * d.gain, -d.amp, d.amp);
        d.vx += ((tx - d.ax) * d.k - d.vx * d.d) * h; d.vz += ((tz - d.az) * d.k - d.vz * d.d) * h;
        d.ax += d.vx * h; d.az += d.vz * h;
        const ix = d.idle ? Math.sin(this.t * 1.7 + d.ph) * d.idle : 0, iz = d.idle ? Math.cos(this.t * 1.3 + d.ph) * d.idle : 0;
        if (d.add) { d.node.rotation.x += d.ax; d.node.rotation.z += d.az; }
        else { d.node.rotation.x = d.bx + d.ax + ix; d.node.rotation.z = d.bz + d.az + iz + (o.wagB || 0) * 0.1; }
      }
      if (this.whipTip) this.whipTip.visible = (this.t * 1.2) % 1 < 0.5;
    }

    // ---- 13. faces ----
    this.joyT -= dt; this.grimT -= dt;
    this.joy = damp(this.joy, Math.max(this.joyT > 0 ? 1 : 0, poseJoy), 12, dt);
    this.grim = damp(this.grim, this.grimT > 0 ? 1 : 0, 18, dt);
    this.worry = damp(this.worry, m.hurt > 0.55 && this.joy < 0.3 ? 1 : 0, 4, dt);
    this.flare = damp(this.flare, 0, 6, dt);
    if (!this.lod) {
      const drowsy = this.idleT > 18 && !alert ? 1 : 0;
      this.sleepy = damp(this.sleepy, drowsy, drowsy ? 0.6 : 8, dt);
      if (drowsy) { this.yawnT -= dt; if (this.yawnT <= 0) { this.yawnT = 7 + Math.random() * 6; this.yawn = 1; } }
    }
    this.yawn = Math.max(0, this.yawn - dt * 0.7);
    const yw = Math.sin(Math.min(1, this.yawn) * PI);
    if (m.eyes && m.eyes.length) {
      const glance = s.look !== undefined ? clamp(angDiff(s.aim, s.look), -1, 1) * 0.035 : 0;
      for (const e of m.eyes) {
        if (this.war) { // optics: narrow on a target, flare when struck or on a kill, sweep when there is nothing to look at
          e.pupil.scale.y *= 1 - (alert ? 0.35 : 0) - this.grim * 0.3;
          e.pupil.scale.x = 1 + this.flare * 0.4 + this.joy * 0.15;
          e.pupil.position.x += glance + (alert ? 0 : Math.sin(this.t * 1.4) * 0.03);
        } else {
          e.pupil.scale.y *= (1 - this.joy * 0.55) * (1 - this.grim * 0.5) * (1 - this.sleepy * 0.55) * (1 - yw * 0.7);
          e.pupil.position.x += glance + Math.sin(this.t * 9) * 0.008 * this.worry;
          e.brow.rotation.z += e.side * (this.grim * 0.45 + this.worry * 0.3 + this.joy * 0.12);
          e.brow.position.y += this.joy * 0.03 + this.worry * 0.018 - this.sleepy * 0.02;
        }
      }
    }
    if (m.mouths && m.mouths.length) for (const mm of m.mouths) { // grin wide, grimace flat, yawn tall
      mm.scale.x = 1 + this.joy * 0.8 + this.grim * 0.7;
      mm.scale.y = mm.scale.y * (1 - this.grim * 0.4) + this.joy * 1.6 + (o.mouth + yw) * 3.5;
    }
    if (yw > 0) { head.rotation.x -= yw * 0.22; }

    // ---- 14. weapons ----
    for (const a of m.arms) {
      a.hot = Math.max(0, (a.hot || 0) - dt * 0.24);
      const g = a.glow; if (g) { const k = clamp((a.hot - 0.25) * 1.1, 0, 1); g.visible = k > 0.01; if (g.visible) { g.material.opacity = k * 0.85; const f = 1 + Math.sin(this.t * 30) * 0.06; g.scale.set(0.15 * f, 0.15 * f, 0.46); } }
      if (a.grime) { const gr = Math.min(1, (a.shotsW || 0) / 70 + this.t * 0.0015); for (let i = 0; i < 3; i++) { const on = gr > 0.2 + i * 0.28; a.grime[i].visible = on; if (on) a.grime[i].scale.y = 0.5 + Math.min(1, (gr - 0.2 - i * 0.28) * 3) * 0.7; } }
    }
  }
}
const _v = new THREE.Vector3(), _m4 = new THREE.Matrix4();
