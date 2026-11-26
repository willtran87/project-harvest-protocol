// Assembles a mech from a loadout and animates it procedurally: planted-foot IK walking,
// two-joint arms that aim and recoil, a head on its own neck, working struts, a crouch spring,
// back units that act, power-up / slump, and damage posture.
import * as THREE from 'three';
import { BUILDERS } from './builders.js';
import { PARTS, DEFAULT_LOADOUT, computeStats } from './parts.js';
import { toonMat, BASE_PAL, Builder } from '../gfx/build.js';
import { foodPal, takeEyes, takeLimb, buildEye } from './animal.js';
import { Theme } from '../core/theme.js';
import { TUNE } from '../core/tune.js';
import { clamp, damp, smooth, angDiff } from '../core/util.js';

const _v = new THREE.Vector3(), _u = new THREE.Vector3(), _b = new THREE.Vector3(), _k = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();
const _w = new THREE.Vector3(), _h = new THREE.Vector3(), _t = new THREE.Vector3();
const _a = new THREE.Vector3(), _c = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const BLOB_GEO = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
const BLOB_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false });

function orient(obj, dir, hinge) {
  _y.copy(dir).negate();
  _z.crossVectors(hinge, _y).normalize();
  _m.makeBasis(hinge, _y, _z);
  obj.quaternion.setFromRotationMatrix(_m);
}
// rotate (x, y, z) about X by ang into out
const rotX = (out, x, y, z, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return out.set(x, y * c - z * s, y * s + z * c); };

// A two-part hydraulic strut: a sleeve of fixed length and a rod that stretches to the far end.
function makeStrut(pal, mat, r) {
  const g = new THREE.Object3D();
  const sb = new Builder(pal); sb.cyl('K', r, r, 1, 6, 0, 0.5, 0);
  const rb = new Builder(pal); rb.cyl('L', r * 0.55, r * 0.55, 1, 5, 0, 0.5, 0);
  const sleeve = sb.build(mat), rod = rb.build(mat);
  g.add(sleeve); g.add(rod);
  return { g, sleeve, rod, rest: 0 };
}
function setStrut(st, a, b) {
  st.g.position.copy(a);
  _v.subVectors(b, a);
  const len = Math.max(0.05, _v.length());
  st.g.quaternion.setFromUnitVectors(UP, _v.multiplyScalar(1 / len));
  if (!st.rest) st.rest = len;
  st.sleeve.scale.y = st.rest * 0.62; st.rod.scale.y = len;
}

export class Walker {
  constructor(def) {
    this.def = def;
    this.legs = def.legs.map((l, i) => ({
      ...l, i,
      hipV: new THREE.Vector3(...l.hip), homeV: new THREE.Vector3(...l.home), bendV: new THREE.Vector3(...l.bend),
      planted: new THREE.Vector3(), from: new THREE.Vector3(), cur: new THREE.Vector3(...l.home),
      t: 1, stepping: false, group: def.gait.findIndex((g) => g.includes(i)), sqz: 0, curl: 0,
    }));
    this.bob = 0;
    this.extraDrop = 0; // crouch added by the frame (landing, bracing, powering down)
  }

  reset(root) {
    root.updateMatrixWorld(true);
    for (const leg of this.legs) {
      leg.planted.copy(leg.homeV);
      root.localToWorld(leg.planted);
      leg.cur.copy(leg.homeV);
      leg.stepping = false;
    }
  }

  update(dt, root, inv, vlx, vlz, speed, skate, onStep) {
    const def = this.def;
    let dx = 0, dz = 0;
    if (speed > 0.2) { dx = vlx / speed; dz = vlz / speed; }
    const drop = Math.min(0.22, speed * 0.02) + this.extraDrop;
    const steppingGroup = [false, false];
    for (const leg of this.legs) if (leg.stepping) steppingGroup[leg.group] = true;
    let lift = 0;
    for (const leg of this.legs) {
      const dy = leg.hipV.y - drop - leg.homeV.y;
      const reach = Math.sqrt(Math.max(0.02, (leg.L1 + leg.L2) ** 2 * 0.96 - dy * dy));
      const thresh = Math.min(def.stepLen * (1 + speed * 0.1), reach * 0.8);
      const lead = thresh * 0.85;
      const stepT = clamp(((lead + thresh) / Math.max(speed, 0.1)) * 0.42, 0.06, def.stepTime);
      let curl = 0;
      if (skate) {
        leg.cur.lerp(leg.homeV, 1 - Math.exp(-18 * dt));
        leg.planted.copy(leg.cur); root.localToWorld(leg.planted);
        leg.stepping = false;
        curl = 0.35;
      } else if (leg.stepping) {
        leg.t += dt / stepT;
        const k = smooth(Math.min(1, leg.t));
        _t.set(leg.homeV.x + dx * lead, leg.homeV.y, leg.homeV.z + dz * lead);
        root.localToWorld(_t);
        _w.lerpVectors(leg.from, _t, k);
        leg.cur.copy(_w).applyMatrix4(inv);
        const up = Math.sin(Math.PI * k) * def.stepHeight;
        leg.cur.y = leg.homeV.y + up;
        lift += up;
        curl = Math.sin(Math.PI * k) * 0.6; // toes curl under while the foot is in the air
        if (leg.t >= 1) {
          leg.planted.copy(_t);
          leg.stepping = false;
          leg.sqz = 1; // toes spread as the foot takes weight
          if (onStep) onStep(_t, leg.i);
        }
      } else {
        leg.cur.copy(leg.planted).applyMatrix4(inv);
        leg.cur.y = leg.homeV.y;
        const ex = leg.cur.x - leg.homeV.x, ez = leg.cur.z - leg.homeV.z;
        const err = Math.hypot(ex, ez);
        const need = speed > 0.3 ? thresh : 0.14;
        const otherBusy = steppingGroup[1 - leg.group];
        if ((err > need && !otherBusy) || err > thresh * 2.4) {
          leg.stepping = true; leg.t = 0; leg.from.copy(leg.planted);
          steppingGroup[leg.group] = true;
        }
      }
      // keep the foot inside reach so it never floats
      const hx = leg.cur.x - leg.hipV.x, hz = leg.cur.z - leg.hipV.z;
      const hd = Math.hypot(hx, hz);
      if (hd > reach) { leg.cur.x = leg.hipV.x + (hx / hd) * reach; leg.cur.z = leg.hipV.z + (hz / hd) * reach; }
      this._solve(leg, drop);
      leg.curl = damp(leg.curl, curl, 22, dt);
      leg.sqz = Math.max(0, leg.sqz - dt * 5.5);
      leg.foot.rotation.x = leg.curl;
      leg.foot.scale.set(1 + leg.sqz * 0.2, 1 - leg.sqz * 0.18, 1 + leg.sqz * 0.2);
    }
    this.bob = -drop + (lift / this.legs.length) * 0.12;
    return this.bob;
  }

  _solve(leg, drop) {
    _h.copy(leg.hipV); _h.y -= drop;
    _u.subVectors(leg.cur, _h);
    const len = _u.length();
    const dist = clamp(len, Math.abs(leg.L1 - leg.L2) + 0.02, leg.L1 + leg.L2 - 0.01);
    _u.multiplyScalar(1 / (len || 1));
    _b.copy(leg.bendV).addScaledVector(_u, -leg.bendV.dot(_u));
    if (_b.lengthSq() < 1e-6) _b.set(1, 0, 0);
    _b.normalize();
    const a = (leg.L1 * leg.L1 - leg.L2 * leg.L2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, leg.L1 * leg.L1 - a * a));
    _k.copy(_h).addScaledVector(_u, a).addScaledVector(_b, h);
    _x.crossVectors(_b, _u).normalize();
    leg.upper.position.copy(_h);
    _v.subVectors(_k, _h).normalize();
    orient(leg.upper, _v, _x);
    leg.lower.position.copy(_k);
    _v.copy(_h).addScaledVector(_u, dist).sub(_k).normalize();
    orient(leg.lower, _v, _x);
    leg.foot.position.copy(_k).addScaledVector(_v, leg.L2);
  }
}

export class Mech {
  constructor(loadout, paint = {}, opts = {}) {
    this.loadout = { ...DEFAULT_LOADOUT, ...loadout };
    this.paint = { ...paint, ...(opts.pal || {}) };
    this.pal = { ...BASE_PAL, ...foodPal(this.paint), ...this.paint };
    this.mat = toonMat();
    this.root = new THREE.Group();
    this.scale = opts.scale || 1;
    this.root.scale.setScalar(this.scale);
    this.onStep = null;
    this.flash = 0;
    this.time = Math.random() * 10;
    this.pvx = 0; this.pvz = 0;
    this.lean = 0; this.roll = 0; this.pitchKick = 0;
    this.swx = 0; this.swy = 0; this.swz = 0; this.svx = 0; this.svy = 0; this.svz = 0; this.py = 0;
    this.sq = 0; this.flP = 0; this.flR = 0; this.yawKick = 0;
    this.dip = 0; this.dipV = 0; this.headP = 0; this.headV = 0; this.headYaw = 0; this.headKickY = 0;
    this.gait = 0; this.fireT = 9; this.over = 0; this.heatK = 0; this.emoT = 0; this.emo = 0;
    this.power = 1; this.powerTo = 1; this.hurt = 0; this.twT = 1; this.backK = 0; this.backPop = 0; this._ly = 0;
    if (this.mat.userData.char) { this.mat.userData.char.value = 0.5; this.mat.userData.dmgColor.value.set(Theme.idx ? 0x100e12 : 0x6a3a22); }
    this.heading = 0; this.aim = 0;
    this.build();
  }

  setPaint(paint) { Object.assign(this.paint, paint); this.build(); }
  setLoadout(lo) { this.loadout = { ...DEFAULT_LOADOUT, ...lo }; this.build(); }

  build() {
    const root = this.root;
    for (let i = root.children.length - 1; i >= 0; i--) {
      const c = root.children[i];
      c.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      root.remove(c);
    }
    const pal = (this.pal = { ...BASE_PAL, ...foodPal(this.paint), ...this.paint });
    const lo = this.loadout, mat = this.mat;
    if (mat.userData.dmgColor) { mat.userData.dmgColor.value.set(Theme.idx ? 0x100e12 : 0x6a3a22); mat.userData.rim.value = Theme.idx ? 0.7 : 0.42; mat.userData.rimColor.value.set(Theme.idx ? 0x7fd8ff : 0xfff0d0); }
    this.stats = computeStats(lo);
    const L = (this.legs = BUILDERS[lo.legs](pal, mat));
    root.add(L.group);
    this.walker = L.walker ? new Walker(L.walker) : null;
    // a working strut across each knee
    this.legStruts = [];
    if (this.walker) for (const leg of this.walker.legs) {
      if (!leg.upper.parent) continue;
      const st = makeStrut(pal, mat, 0.04 + leg.L1 * 0.035);
      leg.upper.parent.add(st.g);
      this.legStruts.push({ st, leg, zo: leg.L1 * 0.24 + 0.08 });
    }
    const torso = (this.torso = new THREE.Object3D());
    torso.position.y = L.hipY;
    root.add(torso);
    const C = (this.core = BUILDERS[lo.core](pal, mat));
    torso.add(C.group);
    takeEyes();
    const Hd = (this.head = BUILDERS[lo.head](pal, mat));
    Hd.group.position.set(...C.head);
    Hd.group.scale.setScalar(1.24); // bigger heads read better at gameplay size
    Hd.group.rotation.order = 'YXZ';
    // animated eyes at the sockets the head registered
    this.eyes = takeEyes().map((e) => {
      const n = new THREE.Object3D();
      n.position.set(e.x, e.y, e.z);
      Hd.group.add(n);
      const built = buildEye(pal, mat, e.s);
      n.add(built.pupil); n.add(built.brow);
      return { n, pupil: built.pupil, brow: built.brow, side: e.x >= 0 ? 1 : -1 };
    });
    this.blinkT = 1 + Math.random() * 3; this.blink = 0; this.eyeOpen = 1; this.lookX = 0;
    torso.add(Hd.group);
    this.arms = [1, -1].map((side) => {
      const pivot = new THREE.Object3D();
      pivot.position.set(side * C.shoulderX, C.shoulderY, 0);
      torso.add(pivot);
      takeLimb();
      const A = BUILDERS[lo.arms](pal, mat, side);
      pivot.add(A.group);
      const limb = takeLimb();
      const hand = new THREE.Object3D();
      let upper = null, elbow = null, strut = null;
      if (limb) {
        // shoulder -> upper arm -> elbow -> forearm -> hand
        upper = new THREE.Object3D(); pivot.add(upper);
        upper.add(limb.u.build(mat));
        elbow = new THREE.Object3D(); elbow.position.set(limb.x, limb.yE, 0); upper.add(elbow);
        elbow.add(limb.f.build(mat));
        hand.position.set(0, 0, limb.zH);
        elbow.add(hand);
        strut = makeStrut(pal, mat, 0.045); pivot.add(strut.g);
      } else {
        hand.position.set(...A.hand);
        pivot.add(hand);
      }
      const wid = side > 0 ? lo.wl : lo.wr;
      const W = BUILDERS[wid](pal, mat);
      hand.add(W.group);
      return { side, pivot, pauld: A.group, upper, elbow, limb, strut, hand, weapon: W, def: PARTS[wid], muzzle: new THREE.Vector3(...W.muzzle),
        kick: 0, swing: 0, spinV: 0, baseX: side * C.shoulderX, ready: 0, pitch: 0, conv: 0, jolt: 0 };
    });
    const B = (this.back = BUILDERS[lo.back](pal, mat));
    B.group.position.set(...C.back);
    this.backBase = C.back; this.backKind = (PARTS[lo.back] || {}).bk || 'none';
    torso.add(B.group);
    this.height = L.hipY + C.head[1] + 0.6;
    // soft contact shadow so the frame sits on the ground
    const blob = (this.blob = new THREE.Mesh(BLOB_GEO, BLOB_MAT));
    blob.layers.set(1); blob.position.y = 0.045; blob.scale.setScalar(L.kind === 'walker' ? 1.5 : 1.8);
    root.add(blob);
    if (this.walker) this.walker.reset(root);
  }

  place(x, z, heading = 0, y = 0) {
    this.root.position.set(x, y, z);
    this.heading = heading; this.aim = heading;
    this.root.rotation.y = heading;
    if (this.walker) this.walker.reset(this.root);
    this.pvx = 0; this.pvz = 0; this._ly = y; this._prevHeading = heading;
  }

  // s: { x, z, y, heading, aim, vx, vz, skate, aimDist?, alert?, look?, heat?, overheat?, venting? }
  update(dt, s) {
    this.time += dt;
    const T = TUNE;
    const root = this.root;
    const y = s.y || 0;
    // the waist only twists so far: past the limit the legs shuffle round to follow the aim
    let hd = s.heading;
    const tw = angDiff(hd, s.aim);
    if (Math.abs(tw) > T.twist) hd = s.aim - Math.sign(tw) * T.twist;
    root.position.set(s.x, y, s.z);
    root.rotation.y = hd;
    // squash and stretch on impact
    this.sq = damp(this.sq, 0, 13, dt); this.flP = damp(this.flP, 0, 9, dt); this.flR = damp(this.flR, 0, 9, dt); this.yawKick = damp(this.yawKick, 0, 12, dt);
    const sq = this.sq * T.squash;
    root.scale.set(this.scale * (1 + sq * 0.7), this.scale * (1 - sq), this.scale * (1 + sq * 0.7));
    if (this.blob) { const hgt = y / this.scale; this.blob.position.y = 0.045 - hgt; this.blob.visible = hgt < 14; }
    this.heading = hd; this.aim = s.aim;
    root.updateMatrixWorld(true);
    _inv.copy(root.matrixWorld).invert();
    const sh = Math.sin(hd), ch = Math.cos(hd);
    const inv = 1 / this.scale;
    const vlx = (s.vx * ch - s.vz * sh) * inv, vlz = (s.vx * sh + s.vz * ch) * inv;
    const speed = Math.hypot(vlx, vlz);
    const idle = 1 - Math.min(1, speed * 0.25);
    this.gait += speed * dt * 1.5;
    const h = Math.min(dt, 0.033);

    // power: 1 = running, 0 = shut down (slumped forward, eyes shut, arms hanging)
    this.power = damp(this.power, this.powerTo, this.powerTo > this.power ? 2.4 : 1.6, dt);
    const off = 1 - this.power;
    // damage posture
    const low = this.hurt > 0.7 ? 1 : 0;
    if (low) { this.twT -= dt; if (this.twT <= 0) { this.twT = 0.4 + Math.random() * 1.5; this.flR += (Math.random() - 0.5) * 0.18; this.flP += 0.05; this.headKickY += (Math.random() - 0.5) * 0.5; } }
    // crouch spring: landings and heavy shots push the hips down, then they recover
    if (this._ly > 0.3 && y <= 0.05) { this.dipV += 3.4 * T.crouch; this.headV += 3.2; this.sq = Math.min(0.2, this.sq + 0.07); }
    this._ly = y;
    this.dipV += (-this.dip * 120 - this.dipV * 12) * h; this.dip += this.dipV * h;
    this.headV += (-this.headP * 150 - this.headV * 14) * h; this.headP += this.headV * h;
    const crouch = clamp(Math.max(0, this.dip) * 0.9 + off * 0.28 + low * Math.abs(Math.sin(this.gait * 0.5)) * 0.08 * Math.min(1, speed), 0, 0.5);

    const L = this.legs;
    let bob = 0;
    const hr = this._prevHeading === undefined ? 0 : angDiff(this._prevHeading, hd) / Math.max(dt, 1e-4);
    if (this.walker) {
      this.walker.extraDrop = crouch;
      bob = this.walker.update(dt, root, _inv, vlx, vlz, speed, !!s.skate || y > 0.05, this.onStep);
      L.body.position.y = bob;
      for (const ls of this.legStruts) {
        const leg = ls.leg;
        _a.set(0, -leg.L1 * 0.2, ls.zo).applyQuaternion(leg.upper.quaternion).add(leg.upper.position);
        _c.set(0, -leg.L2 * 0.5, ls.zo * 0.8).applyQuaternion(leg.lower.quaternion).add(leg.lower.position);
        setStrut(ls.st, _a, _c);
      }
    } else if (L.kind === 'tread') {
      for (const c of L.tread.cleats) {
        c.phase += (vlz - hr * c.side * 0.98) * dt;
        const sp = L.tread.spacing;
        c.node.position.z = (((c.phase % sp) + sp) % sp) - sp / 2;
      }
      bob = Math.sin(this.time * 31) * 0.008 * Math.min(1, speed) - crouch * 0.5;
    } else if (L.kind === 'slither') {
      const sl = L.slither;
      sl.phase += (speed * 1.2 + 0.5) * dt;
      const amp = 0.1 + Math.min(0.32, speed * 0.04);
      sl.segs.forEach((seg, i) => { seg.position.x = Math.sin(sl.phase * 2.2 - i * 0.9) * amp * (0.4 + i * 0.3); seg.rotation.y = Math.cos(sl.phase * 2.2 - i * 0.9) * 0.4; });
      bob = Math.sin(this.time * 2) * 0.02 - crouch * 0.6;
      L.body.position.y = bob;
    } else if (L.kind === 'wheel') {
      for (const w of L.wheel.nodes) w.rotation.x += (vlz / L.wheel.r) * dt;
      bob = (Math.sin(this.time * 27) * 0.01 + Math.sin(this.time * 9.3) * 0.012) * Math.min(1, speed) - crouch * 0.6; // suspension travel
      L.body.position.y = bob;
    } else if (L.kind === 'hover') {
      bob = Math.sin(this.time * 2.6) * 0.07 + 0.05 - crouch * 0.8;
      L.hover.float.position.y = bob;
      for (const f of L.hover.fans) f.rotation.y += dt * 30;
    }
    this._prevHeading = hd;

    // lean into acceleration
    const ax = (s.vx - this.pvx) / Math.max(dt, 1e-4), az = (s.vz - this.pvz) / Math.max(dt, 1e-4);
    this.pvx = s.vx; this.pvz = s.vz;
    const sa = Math.sin(s.aim), ca = Math.cos(s.aim);
    const af = clamp((ax * sa + az * ca) * 0.004, -0.16, 0.2) + clamp((s.vx * sa + s.vz * ca) * 0.008, -0.08, 0.1);
    const ar = clamp((ax * ca - az * sa) * 0.004, -0.16, 0.16);
    // secondary motion: flexible vertices trail behind on a damped spring (tails also swing out against a turn)
    {
      const sy = (y - this.py) / Math.max(dt, 1e-4); this.py = y;
      const tk = clamp(hr * 0.05, -0.3, 0.3);
      const tx = clamp(-s.vx * 0.03 - ax * 0.0016 + ch * tk, -0.5, 0.5), tz = clamp(-s.vz * 0.03 - az * 0.0016 - sh * tk, -0.5, 0.5), ty = clamp(-sy * 0.03, -0.4, 0.4);
      this.svx += ((tx - this.swx) * 110 - this.svx * 9) * h; this.svy += ((ty - this.swy) * 110 - this.svy * 9) * h; this.svz += ((tz - this.swz) * 110 - this.svz * 9) * h;
      this.swx += this.svx * h; this.swy += this.svy * h; this.swz += this.svz * h;
      const u = this.mat.userData.sway; if (u) u.value.set(this.swx * T.sway, this.swy * T.sway, this.swz * T.sway);
    }
    this.lean = damp(this.lean, af + (s.skate ? 0.14 : 0), 9, dt);
    this.roll = damp(this.roll, -ar, 9, dt);
    this.pitchKick = damp(this.pitchKick, 0, 12, dt);
    this.emoT -= dt; this.emo = damp(this.emo, this.emoT > 0 ? 1 : 0, 10, dt);
    const emo = this.emo;
    const br = Math.sin(this.time * 1.7) * T.breathe;
    const torso = this.torso;
    torso.position.y = L.hipY + bob + Math.sin(this.time * 23) * 0.004 * this.power + br * 0.022 * idle * this.power;
    torso.rotation.set(0, 0, 0);
    torso.rotation.order = 'YXZ';
    torso.rotation.y = s.aim - hd + this.yawKick * T.recoil;
    torso.rotation.x = this.lean - this.pitchKick * T.recoil + this.flP * T.flinch + off * 0.5 - emo * 0.16 + low * 0.06;
    torso.rotation.z = this.roll + this.flR * T.flinch + low * 0.07;
    this.core.group.scale.set(1 + br * 0.012, 1 + br * 0.008, 1 + br * 0.014);
    if (L.kind === 'hover') { L.hover.float.rotation.x = this.lean * 0.6; L.hover.float.rotation.z = this.roll * 0.6; }

    // ---- arms ----
    this.fireT += dt;
    const alert = s.alert || this.fireT < 1.6;
    this.over = damp(this.over, s.overheat ? 1 : 0, 6, dt);
    this.heatK = damp(this.heatK, s.heat || 0, 5, dt);
    const R = T.recoil;
    for (const a of this.arms) {
      a.kick = damp(a.kick, 0, 13, dt);
      a.jolt = damp(a.jolt, 0, 10, dt);
      a.swing = Math.max(0, a.swing - dt * 3.4);
      a.ready = damp(a.ready, alert ? 1 : 0, alert ? 14 : 3, dt);
      const melee = a.swing > 0 ? Math.sin((1 - a.swing) * Math.PI) : 0;
      const l = a.limb;
      // each arm aims for itself: pitch for range, and toe-in so both guns meet at the target
      let pt = 0, cv = 0;
      if (s.aimDist) {
        const d = Math.max(2.5, s.aimDist / this.scale);
        const handY = L.hipY + this.core.shoulderY + (l ? l.yE : a.hand.position.y);
        pt = clamp(Math.atan2(handY - 1.3, d), -0.2, 0.45);
        cv = clamp(Math.atan2(Math.abs(a.baseX) + (l ? Math.abs(l.x) : 0.1), d), 0, 0.3);
      }
      a.pitch = damp(a.pitch, pt * a.ready, 12, dt); a.conv = damp(a.conv, cv * a.ready, 12, dt);
      const sag = low && a.side < 0 ? 1 : 0;
      a.pivot.rotation.y = -a.side * (a.conv + melee * 1.5 - (a.swing > 0 ? 0.5 * a.swing : 0));
      a.pivot.position.x = a.baseX + a.side * a.kick * 0.04 * R;
      if (l) {
        const walk = Math.sin(this.gait + (a.side > 0 ? 0 : Math.PI)) * Math.min(1, speed * 0.14) * 0.42 * (1 - a.ready * 0.75) * T.armSwing;
        const ux = walk + a.kick * 0.3 * R + this.over * 0.12 - melee * 0.5 - emo * 0.5 + off * 0.1 + sag * 0.12 + Math.max(0, this.dip) * 0.5;
        const ex = -ux + (1 - a.ready) * 0.26 + a.pitch - a.kick * 0.34 * R + this.over * 0.75 + off * 0.85 + sag * 0.4 - emo * 0.35;
        a.upper.rotation.x = ux; a.elbow.rotation.x = ex;
        a.pivot.rotation.x = 0; a.pivot.position.z = -a.kick * 0.1 * R;
        // bicep strut from the shoulder to the forearm
        _a.set(l.x * 0.5, 0.08, -0.2);
        rotX(_c, 0, 0.05, l.zH * 0.42, ex); _c.x += l.x; _c.y += l.yE;
        rotX(_c, _c.x, _c.y, _c.z, ux);
        setStrut(a.strut, _a, _c);
      } else {
        a.pivot.rotation.x = -a.kick * 0.26 * R + (1 - a.ready) * 0.25 + a.pitch + this.over * 0.5 + off * 0.6 + sag * 0.3;
        a.pivot.position.z = -a.kick * 0.24 * R;
      }
      // the pauldron is a loose plate: it lifts as heat builds, rattles while venting, and jolts when struck
      a.pauld.rotation.z = a.side * (this.heatK * 0.2 + a.jolt * 0.3 + (s.venting ? Math.sin(this.time * 41) * 0.05 : 0));
      a.pauld.position.y = clamp(this.swy * 0.3, -0.06, 0.06);
      a.weapon.group.position.z = -a.kick * 0.14 * R; // the weapon slides in the hand
      if (a.weapon.spin) { a.weapon.spin.rotation.z += (a.spinV + (a.weapon.idleSpin || 0) * (1 + a.swing * 2)) * dt; a.spinV = damp(a.spinV, 0, 2.5, dt); }
    }

    // ---- head on its own neck: leads the turn, glances at threats, nods, snaps toward hits ----
    const turn = this._pAim === undefined ? 0 : angDiff(this._pAim, s.aim) / Math.max(dt, 1e-4);
    this._pAim = s.aim;
    {
      this.headKickY = damp(this.headKickY, 0, 7, dt);
      let yt = clamp(turn * 0.07 * T.headLead, -0.55, 0.55) + Math.sin(this.time * 0.5) * 0.05 * idle * T.fidget;
      if (s.look !== undefined) yt += clamp(angDiff(s.aim, s.look), -0.8, 0.8) * 0.6;
      this.headYaw = damp(this.headYaw, (yt + this.headKickY) * this.power, 10, dt);
      this.head.group.rotation.set(this.headP + off * 0.45 - emo * 0.42 + br * 0.012 + low * 0.08, this.headYaw, -this.roll * 0.5 + this.flR * 0.4);
    }

    // ---- back unit ----
    {
      this.backK = damp(this.backK, 0, 6, dt); this.backPop = damp(this.backPop, 0, 7, dt);
      const g = this.back.group, bb = this.backBase;
      let gx = 0, gz = 0;
      if (this.backKind === 'boost') { const k = s.skate ? 1 : 0.3; gx = clamp(-vlz * 0.03, -0.4, 0.4) * k; gz = clamp(vlx * 0.04, -0.4, 0.4) * k; }
      g.rotation.x = -this.backK * 0.3 + gx + off * 0.2; g.rotation.z = gz;
      g.position.set(bb[0], bb[1] + clamp(this.swy * 0.25, -0.05, 0.05), bb[2] - this.backK * 0.1);
      g.scale.setScalar(1 + this.backPop * 0.14);
    }

    // ---- faces: blink, glance toward where the torso is turning, wince when hit, squint while firing ----
    if (this.eyes && this.eyes.length) {
      this.blinkT -= dt;
      if (this.blinkT <= 0) { this.blinkT = 1.6 + Math.random() * 3.8; this.blink = Math.random() < 0.2 ? 0.26 : 0.12; }
      this.blink = Math.max(0, this.blink - dt);
      const wince = Math.min(1, this.sq * 9);
      const firing = Math.max(this.arms[0].kick, this.arms[1].kick) > 0.1 ? 1 : 0;
      let open = Math.min(this.blink > 0 ? 0.1 : 1, 1 - wince * 0.8, firing ? 0.58 : 1, this.mood === 'sleepy' ? 0.5 : 1, low ? 0.7 : 1);
      if (emo > 0.5) open = 1.25;
      if (this.power < 0.55) open = 0.06;
      this.eyeOpen = damp(this.eyeOpen, open, 28, dt);
      this.lookX = damp(this.lookX, clamp(turn * 0.012, -0.045, 0.045) + Math.sin(this.time * 0.6) * 0.008, 9, dt);
      const browTilt = wince * 0.5 - firing * 0.32 - emo * 0.3;
      for (const e of this.eyes) {
        e.pupil.scale.y = this.eyeOpen; e.pupil.position.x = this.lookX;
        e.brow.rotation.z = e.side * browTilt; e.brow.position.y = -(1 - Math.min(1, this.eyeOpen)) * 0.05 - firing * 0.02 + emo * 0.03;
      }
    }
    if (this.head.spin) this.head.spin.rotation.y += dt * 2.2 * this.power;
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 7);
      if (this.mat.emissive) this.mat.emissive.setScalar(this.flash * 0.5);
    }
    root.updateMatrixWorld(true);
  }

  kick(side, amt = 1) {
    const a = this.arms[side > 0 ? 0 : 1];
    a.kick = Math.min(1.6, a.kick + amt);
    a.jolt = Math.min(1, a.jolt + amt * 0.25);
    this.fireT = 0;
    this.yawKick = clamp(this.yawKick + side * amt * 0.045, -0.2, 0.2); // the firing shoulder is shoved back
    this.pitchKick = Math.min(0.12, this.pitchKick + amt * 0.025);
    if (amt >= 0.9) this.dipV += amt * 0.55 * TUNE.crouch; // heavy shots make the frame brace
    this.svx -= Math.sin(this.aim) * amt * 0.9; this.svz -= Math.cos(this.aim) * amt * 0.9;
  }
  // 0 = pristine, then scorched/cracked below 60% and holed below 30%.
  setDamage(frac) { this.hurt = 1 - frac; const u = this.mat.userData.damage; if (u) u.value = frac < 0.3 ? 1 : frac < 0.6 ? 0.5 : 0; }
  swing(side) { this.arms[side > 0 ? 0 : 1].swing = 1; this.fireT = 0; }
  spin(side, v) { this.arms[side > 0 ? 0 : 1].spinV = v; }
  backFire(amt = 1) { this.backK = Math.min(1.4, this.backK + amt); this.dipV += 0.4 * amt; } // racks tilt and recoil
  backAct() { this.backPop = 1; }                                                              // a unit opens up as it triggers
  emote(kind = 'roar', t = 0.7) { this.emoT = t; this.sq = Math.min(0.2, this.sq + 0.05); }
  boot() { this.power = 0; this.powerTo = 1; }   // unfold, open eyes, raise weapons
  slump(to = 0.3) { this.powerTo = to; }         // stand down

  muzzle(side, out) {
    const a = this.arms[side > 0 ? 0 : 1];
    return a.hand.localToWorld(out.copy(a.muzzle));
  }
  backPort(i, out) {
    const p = this.back.ports;
    if (!p) { out.set(0, 1.2, -0.4); return this.torso.localToWorld(out); }
    out.set(...p[i % p.length]);
    return this.back.group.localToWorld(out);
  }
  center(out) { return out.set(this.root.position.x, this.root.position.y + this.legs.hipY * this.scale + 0.6 * this.scale, this.root.position.z); }

  // Flinch away from a hit travelling along (dx, dz), and squash a little.
  hit(dx, dz, amt) {
    const k = clamp(amt / 90, 0.12, 1);
    const sa = Math.sin(this.aim), ca = Math.cos(this.aim);
    const side = dx * ca - dz * sa;
    this.flP = clamp(this.flP + (dx * sa + dz * ca) * 0.2 * k, -0.4, 0.4);
    this.flR = clamp(this.flR - side * 0.2 * k, -0.4, 0.4);
    this.sq = Math.min(0.2, this.sq + 0.07 * k);
    this.headKickY = clamp(this.headKickY - side * 0.7 * k, -0.7, 0.7); // the head snaps toward where it came from
    this.headV -= 2.2 * k;
    for (const a of this.arms) a.jolt = Math.min(1, a.jolt + k * (a.side * side < 0 ? 1 : 0.4));
    this.svx += dx * 3 * k; this.svz += dz * 3 * k;
  }

  // Break into real pieces (head, shell, arms, legs) and hand them to the wreckage system.
  shatter(game, dx = 0, dz = 0) {
    const pieces = [this.head.group, this.core.group, this.arms[0].pivot, this.arms[1].pivot, this.back.group, this.legs.group].filter((p) => p && p.parent);
    const mat = this.mat;
    if (mat.userData.damage) mat.userData.damage.value = 1;
    this.root.updateMatrixWorld(true);
    const cx = this.root.position.x, cz = this.root.position.z;
    let left = pieces.length;
    for (const p of pieces) {
      game.scene.attach(p);
      const ox = p.position.x - cx, oz = p.position.z - cz, l = Math.hypot(ox, oz) || 1;
      const legs = p === this.legs.group;
      game.wrecks.add(p, {
        vx: (ox / l) * (2 + Math.random() * 4) + dx * 5 + (Math.random() - 0.5) * 3, vz: (oz / l) * (2 + Math.random() * 4) + dz * 5 + (Math.random() - 0.5) * 3,
        vy: legs ? 2 + Math.random() * 2 : 6 + Math.random() * 6, floor: legs ? 0.02 : 0.2 + Math.random() * 0.3,
        done: () => { if (--left <= 0) mat.dispose(); },
      });
    }
    if (this.root.parent) this.root.parent.remove(this.root);
    this.root.traverse((o) => { if (o.geometry && o !== this.blob) o.geometry.dispose(); });
  }

  dispose() {
    this.root.traverse((o) => { if (o.geometry && o !== this.blob) o.geometry.dispose(); });
    this.mat.dispose();
    if (this.root.parent) this.root.parent.remove(this.root);
  }
}
