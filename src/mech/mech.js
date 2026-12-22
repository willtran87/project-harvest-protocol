// @ts-check
// Assembles a mech from a loadout and animates it procedurally: planted-foot IK walking,
// two-joint arms that aim and recoil, a head on its own neck, working struts, a crouch spring,
// back units that act, power-up / slump, and damage posture.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { BUILDERS, partSteps, attachWeaponMod } from './builders.js';
import { PARTS, DEFAULT_LOADOUT, computeStats, normLoadout } from './parts.js';
import { toonMat, BASE_PAL, Builder, setSkinPat, setSoft, saveBuildCtx, restoreBuildCtx } from '../gfx/build.js';
import { wearOn, buildHatGroup, hatTick } from './wear.js';
import { puffBody } from './soft.js';
import { foodPal, takeEyes, takeLimb, buildEye, takeMouths, takeNeck, setSleepy, saveAnimalCtx, restoreAnimalCtx } from './animal.js';
import { tierCrest, tierTrim, warKit, localBox, faceInset, tierGrow, wearMarks, setTrim } from './species-build.js';
import { profile, legMount, seatDrop, stance, tailSize, backSize, headSize, neckCollar, sockets, hipJoints, seatCollar, shoulderJoint, mountPoint, backAt, rearOf, surfaceDress, packPlate, topAt, at as sliceAt } from './sockets.js';
import { tierOf } from './species-data.js';
import { cozyPartPal } from './species-pal.js';
import { Theme } from '../core/theme.js';
import { TUNE } from '../core/tune.js';
import { MechAnim } from './anim.js';
import { Cloud, sampleCloud, sampleCloudSteps, layerSteps, DETAIL } from './detail.js';
import { goldSteps, backMotionSteps, backDrive } from './gold.js';
import { warPaint, warSeed, warSurface, sensorEye, aimGlint } from './warsurf.js';
import { bakeMech, skinMech, bakeSteps, skinSteps, skinTick, unskinMech, stripMech, BAKE, tracked } from './bake.js';
import { wireFrame, wireSteps, wireTick } from './wires.js';
import { stowApply, stowArmK, poseExtras, idleLife, STOW } from './stow.js';
import { buildTail, buildMantle, tmTick, speciesTail, speciesMantle } from './tailmantle.js';
import { flairTick } from './flair-build.js';
import { clamp, damp, smooth, angDiff } from '../core/util.js';

const _v = new THREE.Vector3(), _u = new THREE.Vector3(), _b = new THREE.Vector3(), _k = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();
const _w = new THREE.Vector3(), _h = new THREE.Vector3(), _t = new THREE.Vector3();
const _a = new THREE.Vector3(), _c = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
// worn headwear (hats, scarves) has no pole to carry: give the shop a model of it on a little stand for its picture
for (const id in PARTS) { const p = PARTS[id]; if (p && (p.kind === 'hat' || p.kind === 'flair') && p.wear && !BUILDERS[id]) { const w = p.wear; BUILDERS[id] = (pal, mat) => { const b = new Builder(pal), war = !!Theme.idx; if (!war) { b.cyl('wood', 0.05, 0.07, 0.5, 6, 0, 0.25, 0); b.ball('cream', 0.3, 1, 0, 0.72, 0); } else b.ball('M', 0.3, 1, 0, 0.72, 0); const g = new THREE.Group(); g.add(b.build(mat), buildHatGroup(w, { ty: 0.98, cz: 0, r: 0.3, ny: 0.5, nr: 0.24, col: 'B', war }, pal, mat)); return { group: g }; }; } }
export const BLOB_GEO = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
const PLATE_GEO = new THREE.CylinderGeometry(0.3, 0.22, 0.07, 10);
export const BLOB_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false });
/** @type {Map<string, { x: number, y: number, z: number, nq: number[] | null, nq2: number[] | null }>} */
const HEAD_PLACE = new Map();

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
      t: 1, stepping: false, group: def.gait.findIndex((g) => g.includes(i)), sqz: 0, curl: 0, yaw: 0, pyaw: 0, yawFrom: 0,
    }));
    for (const leg of this.legs) { leg.foot.rotation.order = 'YXZ'; leg.fy0 = leg.foot.rotation.y; }
    // A stance set wider than the legs can reach left them at full stretch with no room to stride: the foot was held at the
    // limit of the leg and lifted again the moment it landed (sprawlers, crabs, the lobster). Draw such a stance in until the
    // knee has some bend and the foot has ground to cover.
    for (const l of this.legs) { const ox = l.homeV.x - l.hipV.x, oz = l.homeV.z - l.hipV.z, h0 = Math.hypot(ox, oz), dy = l.hipV.y - l.homeV.y, r0 = Math.sqrt(Math.max(0.02, (l.L1 + l.L2) ** 2 * 0.96 - dy * dy)); if (h0 > r0 * 0.78) { const k = (r0 * 0.78) / h0; l.homeV.x = l.hipV.x + ox * k; l.homeV.z = l.hipV.z + oz * k; l.cur.copy(l.homeV); } l.eta = 9; l.lk = 1; }
    this._eta = [9, 9];
    this.bob = 0;
    this.sway = 0; this.stride = 0;      // hips shift over the standing foot; the pelvis turns with the stride
    this.pushX = 0; this.pushZ = 0;      // a shove on the hips (stagger); the feet stay where they are
    this.idleSway = 0;                   // slow weight shift while standing
    { let w = 0; for (const l of this.legs) w += Math.abs(l.homeV.x); this.swayAmp = Math.min(0.1, (w / this.legs.length) * 0.16) / Math.max(1, this.legs.length / 2); }
    // what makes one gait read differently from another (all optional, set on the legs build's walker def):
    //   swayK  how far the hips swing over the standing foot (a waddle is 2+)      bobK  how much the body rises over a swinging foot (a stomp is 2+)
    //   rock   side-to-side roll of the pelvis, radians at full sway                 lag   stagger between the legs of one set, so they ripple instead of moving as one
    //   flex   spine flex: the body pitches as the front or the back pair reaches    yawK  how much the pelvis turns with the stride
    this.swayAmp = Math.min(0.24, this.swayAmp * (def.swayK ?? 1));
    this.rock = 0; this.pitch = 0;
    if (def.lag) for (const l of this.legs) l.lag = ((l.i * 0.618) % 1) * def.lag;
    this.extraDrop = 0; // crouch added by the frame (landing, bracing, powering down)
    this.tuck = 0; this.tuckUp = 0;
  }

  reset(root) {
    root.updateMatrixWorld(true);
    for (const leg of this.legs) {
      leg.planted.copy(leg.homeV);
      root.localToWorld(leg.planted);
      leg.cur.copy(leg.homeV);
      leg.stepping = false; leg.pyaw = root.rotation.y; leg.yaw = 0;
    }
    this.sway = 0; this.stride = 0;
  }

  update(dt, root, inv, vlx, vlz, speed, skate, onStep) {
    const def = this.def;
    let dx = 0, dz = 0;
    if (speed > 0.2) { dx = vlx / speed; dz = vlz / speed; }
    const drop = Math.min(0.22, speed * 0.02) + this.extraDrop;
    const steppingGroup = [false, false];
    for (const leg of this.legs) if (leg.stepping) steppingGroup[leg.group] = true;
    let lift = 0, land = 0, stride = 0, strideN = 0, liftF = 0, liftB = 0;
    const ry = root.rotation.y, mdx = speed > 0.2 ? dx : 0, mdz = speed > 0.2 ? dz : 1;
    // when each set of legs will next lift (seconds, from last frame): a lifting leg sizes its step from this so the two sets stay half a cycle apart
    const eta = this._eta, vv = Math.max(speed, 0.1); eta[0] = eta[1] = 9; for (const leg of this.legs) if (leg.eta < eta[leg.group]) eta[leg.group] = leg.eta;
    for (const leg of this.legs) {
      const dy = leg.hipV.y - drop - leg.homeV.y;
      const reach = Math.sqrt(Math.max(0.02, (leg.L1 + leg.L2) ** 2 * 0.96 - dy * dy));
      // room: how far the foot can trail behind its stance, and reach ahead of it, along the line of travel before the leg is at
      // full stretch. A step is never longer than its room, so a foot is lifted by the gait and not snatched up at the limit of the leg
      // (which ignored the other set and let every leg fall into step: bipeds hopped on both feet at any speed above a stroll).
      const ox = leg.homeV.x - leg.hipV.x, oz = leg.homeV.z - leg.hipV.z, od = ox * mdx + oz * mdz, lim = Math.max(0.05, reach * 0.96 - this.swayAmp), disc = Math.sqrt(Math.max(0, od * od - ox * ox - oz * oz + lim * lim));
      const thresh = Math.max(0.05, Math.min(def.stepLen * (1 + speed * 0.1), reach * 0.8, (od + disc) * 0.92 - speed * dt * 1.5));
      const lead = Math.max(0.02, Math.min(thresh * 0.85, (disc - od) * 0.92));
      const stepT = clamp(((lead + thresh) / vv) * 0.42, 0.06, def.stepTime);
      let curl = 0;
      if (skate) {
        // dashing: a skater's lunge, one set of feet leading and the other trailing just off the ground
        const g = leg.group ? -1 : 1, st = def.stepLen * 0.36;
        _t.set(leg.homeV.x * 0.94 + mdx * g * st, leg.homeV.y + (g < 0 ? 0.09 : 0.015), leg.homeV.z + mdz * g * st);
        leg.cur.lerp(_t, 1 - Math.exp(-18 * dt));
        leg.planted.copy(leg.cur); root.localToWorld(leg.planted);
        leg.stepping = false; leg.pyaw = ry; leg.yaw = damp(leg.yaw, 0, 18, dt);
        curl = g < 0 ? 0.5 : 0.12; leg.eta = 9; leg.lk = 1;
      } else if (leg.stepping) {
        leg.t += dt / stepT;
        const k = smooth(Math.min(1, leg.t)), ld = lead * leg.lk;
        leg.eta = speed > 0.5 ? Math.max(0, 1 - leg.t) * stepT + (ld + thresh) / vv : 9;
        _t.set(leg.homeV.x + dx * ld, leg.homeV.y, leg.homeV.z + dz * ld);
        root.localToWorld(_t);
        _w.lerpVectors(leg.from, _t, k);
        leg.cur.copy(_w).applyMatrix4(inv);
        const up = Math.sin(Math.PI * k) * def.stepHeight;
        leg.cur.y = leg.homeV.y + up;
        lift += up; if (leg.homeV.z > 0) liftF += up; else liftB += up;
        { // the ankle: push off the toes, swing through level, reach with the heel; never further than the lift gives room for
          const tl = leg.toeL || 0.3, a = k < 0.4 ? Math.sin((k / 0.4) * Math.PI) * 0.75 : k > 0.55 ? -Math.sin(((k - 0.55) / 0.45) * Math.PI) * 0.4 : 0;
          curl = a > 0 ? Math.min(a, Math.asin(Math.min(1, up / tl)) + 0.1) : Math.max(a, -Math.asin(Math.min(1, up / (tl * 0.6))) - 0.06); }
        leg.yaw = leg.yawFrom * (1 - k);     // the foot swings back in line with the body as it travels
        if (leg.t >= 1) {
          leg.planted.copy(_t);
          leg.stepping = false; leg.pyaw = ry; leg.yaw = 0;
          leg.sqz = 1; // toes spread as the foot takes weight
          if (onStep) onStep(_t, leg.i, Math.sign(leg.homeV.x), this.legs.length);
        }
      } else {
        leg.cur.copy(leg.planted).applyMatrix4(inv);
        leg.cur.y = leg.homeV.y;
        const ex = leg.cur.x - leg.homeV.x, ez = leg.cur.z - leg.homeV.z;
        const err = Math.hypot(ex, ez);
        const need = (speed > 0.3 ? thresh : 0.14) * (1 + (leg.lag || 0));
        const otherBusy = steppingGroup[1 - leg.group];
        // a planted foot stays exactly where it landed, facing the way it landed, until it is lifted:
        // if the hips have left it behind or the body has turned too far over it, it steps now instead of being dragged
        leg.yaw = angDiff(ry, leg.pyaw);
        const over = Math.hypot(leg.cur.x - leg.hipV.x, leg.cur.z - leg.hipV.z) > reach * 0.96;
        leg.eta = speed > 0.5 ? Math.max(0, (need + ex * mdx + ez * mdz) / vv) : 9;
        if ((err > need && !otherBusy) || err > thresh * 2.4 || over || Math.abs(leg.yaw) > 0.62 || (Math.abs(leg.yaw) > 0.3 && !otherBusy)) {
          leg.stepping = true; leg.t = 0; leg.from.copy(leg.planted); leg.yawFrom = leg.yaw;
          steppingGroup[leg.group] = true;
          if (this.legs.length <= 2 || leg.homeV.z > 0) this.side = -Math.sign(leg.homeV.x); // the weight goes onto the other foot (on four or six legs the front pair leads: a diagonal pair would cancel to nothing)
          // this foot should next lift half a cycle after the other set does: if that set is due sooner, land short of the full reach
          const S = (lead + thresh) / vv, want = eta[1 - leg.group] + (S + stepT) / 2 - stepT;
          leg.lk = speed > 0.5 && eta[1 - leg.group] < 8 ? clamp((want * vv - thresh) / lead, 0.3, 1) : 1;
          leg.eta = stepT + (lead * leg.lk + thresh) / vv; eta[leg.group] = leg.eta;
        }
        stride += Math.sign(leg.homeV.x) * (leg.cur.z - leg.homeV.z); strideN += thresh;
      }
      if (this.tuck) { // packed (stow.js): the foot is drawn in under its hip; below zero it reaches out past its stance as the leg unfolds, one leg after another
        const n1 = this.legs.length - 1, f = n1 > 0 ? leg.i / n1 : 0, tk = this.tuck > 0 ? clamp((this.tuck - f * 0.45) / 0.55, 0, 1) : this.tuck, e = tk < 0 ? Math.max(-0.7, tk * 5) : tk * tk * (3 - 2 * tk);
        const out = e < 0 ? -e * (leg.L1 + leg.L2) * 0.55 : 0, ol = Math.hypot(leg.homeV.x, leg.homeV.z) || 1; // the kick out past the stance, away from the centre
        // (tuckUp: with the hull hoisted on jacks the foot is also drawn up off the floor, and swings down as the leg unfolds)
        leg.cur.set(leg.homeV.x + (leg.hipV.x * 0.72 - leg.homeV.x) * 0.9 * Math.max(0, e) + (leg.homeV.x / ol) * out, leg.homeV.y + (this.tuckUp || 0) * Math.max(0, e) + out * 0.3, leg.homeV.z + (leg.hipV.z * 0.72 - leg.homeV.z) * 0.9 * Math.max(0, e) + (leg.homeV.z / ol) * out);
        leg.planted.copy(leg.cur); root.localToWorld(leg.planted); leg.stepping = false; leg.pyaw = ry; leg.yaw = 0; curl = Math.max(0, e) * 0.3;
      }
      // keep the foot inside reach so it never floats
      const hx = leg.cur.x - leg.hipV.x, hz = leg.cur.z - leg.hipV.z;
      const hd = Math.hypot(hx, hz);
      if (hd > reach) { leg.cur.x = leg.hipV.x + (hx / hd) * reach; leg.cur.z = leg.hipV.z + (hz / hd) * reach; }
      this._solve(leg, drop);
      leg.curl = damp(leg.curl, curl, 22, dt);
      leg.sqz = Math.max(0, leg.sqz - dt * 5.5);
      leg.foot.rotation.x = leg.curl; leg.foot.rotation.y = leg.fy0 + leg.yaw;
      land += leg.sqz;
      { const fk = leg.fk || 1, fw = leg.fkW || fk; leg.foot.scale.set(fw * (1 + leg.sqz * 0.2), fk * (1 - leg.sqz * 0.18), fw * (1 + leg.sqz * 0.2)); }
    }
    const n = this.legs.length;
    // the weight sits over the standing foot from the moment the other lifts until the next one does (a pulse that lasted only
    // the swing never built up on a quick gait: a waddle rocked a fifth of what it was given, and anything at a run not at all)
    const sd = speed > 0.3 && !skate ? this.side || 0 : 0;
    this.sway = damp(this.sway, sd * this.swayAmp + this.idleSway, 9, dt);
    this.stride = damp(this.stride, skate || speed < 0.3 ? 0 : clamp(stride / Math.max(0.05, strideN), -1, 1), 10, dt);
    this.bob = -drop + (lift / n) * 0.2 * (def.bobK ?? 1) - (land / n) * 0.04 * (def.bobK ?? 1); // rises over the swinging foot, sinks as a foot takes the weight
    // the body tips over the standing foot. nod: the body pitches as each foot takes the weight.
    this.rk = damp(this.rk || 0, sd, 11, dt);
    this.rock = def.rock ? -this.rk * def.rock : 0;
    this.pitch = def.flex || def.nod ? damp(this.pitch, (def.flex ? (skate ? -def.flex * 0.5 : clamp((liftB - liftF) / Math.max(0.05, def.stepHeight), -1, 1) * def.flex) : 0) + (def.nod && !skate ? Math.min(1, (land / n) * 2) * def.nod : 0), 14, dt) : 0;
    return this.bob;
  }

  _solve(leg, drop) {
    _h.copy(leg.hipV); _h.y -= drop; _h.x += this.sway + this.pushX; _h.z += this.pushZ;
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

// A body's surface as points, in the torso frame. The same body under the same seat is measured once.
const BODY_CLOUDS = new Map();
function bodyCloudOf(core, fk, seat, objs, torso) {
  const key = core + '|' + Theme.idx + '|' + fk.toFixed(3) + '|' + seat.toFixed(3);
  let c = BODY_CLOUDS.get(key); if (c) return c;
  c = sampleCloud(objs, torso, 0.07, null, true); if (BODY_CLOUDS.size > 90) BODY_CLOUDS.delete(BODY_CLOUDS.keys().next().value); BODY_CLOUDS.set(key, c); return c;
}
// the same, measured with pauses (a frame made a stage at a time)
function* bodyCloudSteps(core, fk, seat, objs, torso) {
  const key = core + '|' + Theme.idx + '|' + fk.toFixed(3) + '|' + seat.toFixed(3);
  let c = BODY_CLOUDS.get(key); if (c) return c;
  c = yield* sampleCloudSteps(objs, torso, 0.07, null, true); if (BODY_CLOUDS.size > 90) BODY_CLOUDS.delete(BODY_CLOUDS.keys().next().value); BODY_CLOUDS.set(key, c); return c;
}

export class Mech {
  constructor(loadout, paint = {}, opts = {}) {
    /** @type {any} */
    this.loadout = normLoadout(loadout);
    this.paint = { ...paint, ...(opts.pal || {}) };
    this.pal = { ...BASE_PAL, ...foodPal(this.paint), ...this.paint };
    this.mat = opts.mat || toonMat();
    this.noWires = !!opts.noWires;
    this.noShadow = !!opts.noShadow;
    this.noBake = !!opts.noBake;
    this.noWear = !!opts.noWear;
    this.root = new THREE.Group(); this.root.userData.mech = true; // marks a frame for whole-scene passes that leave frames alone (overlaybias.js)
    this.scale = opts.scale || 1;
    this._hostile = !!opts.sleeper;
    this.sleeper = !!opts.sleeper && !Theme.idx; // a held food animal, dreaming at the Long Table
    this.hostile = !!opts.sleeper;               // any held frame, in either layer
    this.capless = !!opts.capless;              // ranked sleepers wear their own hat, so no nightcap
    this.useTiers = !opts.pal && !opts.scale; // only the player's own frame shows its upgrades
    this.root.scale.setScalar(this.scale);
    /** @type {any} */ this.onStep = null;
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
    /** @type {any} */ this.core = null;
    /** @type {any} */ this.legs = null;
    /** @type {any} */ this.head = null;
    this.torso = new THREE.Object3D();
    /** @type {any[]} */ this.arms = [];
    /** @type {any[]} */ this.backs = [];
    /** @type {any} */ this.legStruts = [];
    /** @type {any[]} */ this._dang = [];
    /** @type {any[]} */ this.eyes = [];
    /** @type {any[]} */ this.mouths = [];
    /** @type {Walker | null} */ this.walker = null;
    /** @type {THREE.Group | null} */ this.fullG = null;
    /** @type {THREE.Mesh[] | null} */ this.fullDots = null;
    /** @type {THREE.Mesh | null} */ this.blob = null;
    /** @type {THREE.Mesh | null} */ this.arc = null;
    /** @type {any} */ this._skin = null;
    this._skinWait = 2; this._skinOff = false; this._baked = false; this._bakeN = 0;
    /** @type {any} */ this.stw = null;
    /** @type {any} */ this.stwRelax = null;
    /** @type {any} */ this.flr = null;
    /** @type {any} */ this._il = null;
    /** @type {any} */ this._lost = null;
    /** @type {any} */ this.wires = null;
    /** @type {any} */ this.chorusWires = null;
    this.lod = 0; this.off = false; this.deferWires = false; this.mood = ''; this._now = false;
    this.blinkT = 1; this.blink = 0; this.eyeOpen = 1; this.lookX = 0; this.height = 2;
    this._hx = 0; this._hy = 0; this._hz = 0;
    if (!opts.defer) this.build(); // defer: the caller drives buildSteps() itself, a stage per frame (game/framepool.js)
  }

  setPaint(paint) { Object.assign(this.paint, paint); this.build(); }
  setLoadout(lo) { this.loadout = normLoadout(lo); this.build(); }

  build() { const it = this.buildSteps(); while (!it.next().done) { /* all at once */ } }
  // The same build a stage at a time: a whole frame is tens of milliseconds, so a frame built during play (the held-frame pool,
  // game/framepool.js) is resumed once per rendered frame. The module-wide build settings are set for each stage and put back
  // after it, so another frame built whole in between is not disturbed and does not disturb this one.
  *buildSteps() {
    const root = this.root;
    for (let i = root.children.length - 1; i >= 0; i--) {
      const c = root.children[i];
      c.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); });
      root.remove(c);
    }
    const lo = this.loadout, mat = this.mat, war = !!Theme.idx, holo = this.paint.A === 0x2ee6ff;
    const wp = warPaint(this.paint, this.hostile), basePal = { ...BASE_PAL, ...foodPal(wp), ...wp };
    const slotPal = (/** @type {string | null | undefined} */ id, fb = basePal) => (war || holo ? basePal : cozyPartPal(id, fb));
    const pal = (this.pal = this.corePal = slotPal(lo.core));
    this.legsPal = slotPal(lo.legs, pal);
    this.headPal = slotPal(lo.head, pal);
    this.armsPal = slotPal(lo.arms, pal);
    this._slotPal = slotPal;
    warSurface(mat, !!Theme.idx, warSeed(lo, this.hostile ? (this._wseed || (this._wseed = Math.floor(Math.random() * 60))) : 0), this.hostile);
    this._baked = false; this._bakeN = 0; if (this._skin) unskinMech(this); this._skinOff = false; this._skinWait = 2; this._plan = null; // (a rebuilt frame's staged-damage plan, bake.js, is worked out again)
    this._fitDone = false; this.bodyFit = null;
    this._dang = []; this.anim = null; // loose parts collected while assembling, animated by MechAnim
    if (mat.userData.dmgColor) { mat.userData.dmgColor.value.set(Theme.idx ? 0x100e12 : 0x6a3a22); mat.userData.rim.value = Theme.idx ? (this.hostile ? 1.5 : 1.0) : 0.42; mat.userData.rimColor.value.set(Theme.idx ? (this.hostile ? 0xff78dc : 0x7fd8ff) : 0xfff0d0); } // war: a held frame is rimmed in the Chorus's pink (the same colour as its control wires and lamps), the player's own in cyan
    this.stats = computeStats(lo);
    const pp = PARTS[lo.pattern], pat = pp?.kind === 'pattern' && pp.pat !== undefined ? pp.pat : -1, soft = Theme.idx ? 1 : 1.7, it = this._assemble(root, pal, lo, mat); // market frames are rounder at every edge
    for (;;) {
      const savedB = saveBuildCtx(), savedA = saveAnimalCtx();
      setSkinPat(pat);
      setSoft(soft);
      let r;
      try { r = it.next(); } finally { restoreBuildCtx(savedB); restoreAnimalCtx(savedA); }
      if (r.done) return;
      yield;
    }
  }

  // Market hostiles are guests who never left the table: a nightcap, an apron and slippers.
  _dressSleeper(pal, mat, torso, Hd, BP, C, seat, L) {
    let h = 0; for (const ch of this.loadout.core + this.loadout.head) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const col = [0x9ad0ff, 0xffb0c8, 0xc8b0ff, 0xa8e0b0, 0xffd89a][h % 5], white = 0xfff6e8;
    try {
      const hb = new Builder(pal), sb = Hd.sbox || localBox(Hd.group, true), hw = sb.max.x - sb.min.x, cz = (sb.min.z + sb.max.z) / 2 - 0.04;
      const ty = topAt(Hd.group, 0, cz + 0.02, 0.22, sb.max.y - 0.05, true) - 0.04, r = Math.min(0.46, Math.max(0.24, hw * 0.34));
      if (this.capless) throw 0; // straight to the apron
      const sh = Hd.group.getObjectByName('speciesHat'); if (sh && !sh.userData.sideHat) sh.visible = false;
      hb.torus(white, r, 0.07, 0, ty, cz, Math.PI / 2, 0, 0, 10); hb.cone(col, r * 0.98, 0.5, 8, 0, ty + 0.22, cz, -0.3); hb.cone(col, r * 0.5, 0.42, 6, 0, ty + 0.46, cz - 0.2, -1.3); hb.ball(white, 0.11, 0, 0, ty + 0.44, cz - 0.46);
      for (let i = 0; i < 3; i++) hb.torus(white, r * (0.86 - i * 0.2), 0.022, 0, ty + 0.1 + i * 0.12, cz - i * 0.04, Math.PI / 2 - 0.3, 0, 0, 8);
      const nk = Hd.neck || { ny: sb.min.y + 0.04, nz: cz - 0.14, nr: Math.min(0.48, Math.max(0.25, hw * 0.36)) };
      if (h % 3 === 0) wearOn(hb, 'scarf', { ty, cz, r, ny: nk.ny, nz: nk.nz, nr: nk.nr, col, alt: white }); // some went to bed in their scarf
      Hd.group.add(hb.build(mat)); // unnamed, so it is merged into the head it sits on
    } catch (e) { if (e !== 0) report('mech:headDress', e); /* decoration only; a capless frame leaves the block with `throw 0` */ }
    try {
      const ab = new Builder(pal), y = Math.max(0.2, C.shoulderY * 0.45), sl = sliceAt(BP, y + seat), w = Math.min(1.5, Math.max(0.6, sl.hx * 1.3)), z = sl.z1 + 0.04;
      ab.rbox(white, w, 0.7, 0.07, 0, y - 0.1, z, 0.05); ab.rbox(col, w * 0.5, 0.26, 0.09, 0, y - 0.2, z + 0.02, 0.04); ab.box(col, w + 0.1, 0.07, 0.09, 0, y + 0.26, z);
      for (let i = -2; i <= 2; i++) ab.ball(white, 0.06, 0, i * w * 0.22, y - 0.47, z + 0.01, 1, 0.8, 0.6);
      torso.add(ab.build(mat));
    } catch (e) { report('mech:apron', e); /* decoration only */ }
    try { if (L.walker) for (const leg of L.walker.legs) { const sb = new Builder(pal); sb.ball(col, 0.2, 1, 0, 0.1, 0.1, 1.1, 0.6, 1.5); sb.ball(white, 0.09, 0, 0, 0.2, 0.3); leg.foot.add(sb.build(mat)); } } catch (e) { report('mech:footDress', e); /* decoration only */ }
  }

  *_assemble(root, pal, lo, mat) { // (a generator: each `yield` is a place the build may pause until the next frame; none sits between a part build and the take* call that collects what it registered)
    // the body is built and measured first: the legs stand to suit it and everything else hangs from its real surface (sockets.js)
    const C = (this.core = BUILDERS[lo.core](pal, mat));
    C.head = [...C.head]; C.back = [...C.back];
    yield; // (only head builders register sockets, eyes and mouths: none is left waiting across this pause)
    // in the market the food is the silhouette: the body is scaled up (1.22x) over sturdy, well-planted legs (0.98x)
    const fk = (this.coreBase = (Theme.idx ? 1 : 1.22) * (1 + (this.useTiers ? tierOf(lo.core) : 0) * 0.04)); // an evolved body is bigger, and everything is fitted to the size it really is
    if (!Theme.idx) { try { puffBody(C.group, 0.09, 0.7); C.shoulderX += 0.05; } catch (e) { report('mech:puffBody', e); /* softness only */ } yield; } // market bodies are pillowy: fuller volumes, soft edges
    if (fk !== 1) { C.shoulderX *= fk; C.shoulderY *= fk; C.head = C.head.map((v) => v * fk); C.back = C.back.map((v) => v * fk); C.group.scale.setScalar(fk); }
    yield;
    const BP = (this.bodyProfile = profile(lo.core, C.group));
    yield;
    const legsPal = this.legsPal || pal, headPal = this.headPal || pal, armsPal = this.armsPal || pal, slotPal = this._slotPal || ((_id, fb) => fb || pal);
    const L = (this.legs = yield* partSteps(lo.legs, legsPal, mat));
    { // layer chassis scale: chunky paws/carts in the market (0.98x), authoritative armoured running gear in war (1.14x)
      const lk = Theme.idx ? (L.kind === 'ring' ? 1.06 : 1.14) : (L.kind === 'ring' ? 1.04 : 0.98);
      L.hipY *= lk;
      if (L.walker) {
        for (const d of L.walker.legs) { d.hip = d.hip.map((v) => v * lk); d.home = d.home.map((v) => v * lk); d.L1 *= lk; d.L2 *= lk; d.fk = lk; d.fkW = lk; for (const n of [d.upper, d.lower, d.foot]) n.scale.setScalar(lk); }
        L.walker.stepLen *= lk; L.walker.stepHeight *= lk; if (L.body) L.body.scale.setScalar(lk);
      } else L.group.scale.setScalar(lk);
    }
    // hull-driven adaptive stance: hips, limbs and vehicle decks scale to carry this body's real footprint
    const stn = (this.stance = stance(BP, L));
    if (L.walker) {
      const sy = stn.sy || 1, lb = stn.limb || 1;
      L.hipY *= sy; L.walker.stepLen *= sy; L.walker.stepHeight *= sy;
      for (const d of L.walker.legs) {
        const dx = d.home[0] - d.hip[0], dz = d.home[2] - d.hip[2];
        d.hip = [d.hip[0] * stn.sx, d.hip[1] * sy, d.hip[2] * stn.sz];
        d.home = [d.hip[0] + dx * sy * 1.02, d.home[1] * sy, d.hip[2] + dz * sy];
        d.L1 *= sy; d.L2 *= sy;
        d.fk = (d.fk || 1) * sy; d.fkW = d.fk * lb;
        for (const n of [d.upper, d.lower, d.foot]) n.scale.set(d.fkW, d.fk, d.fkW);
      }
      if (L.body) { L.body.scale.x *= stn.sx; L.body.scale.y *= sy; L.body.scale.z *= stn.sz; }
      hipJoints(L, legsPal, mat);
    } else {
      const sy = stn.sy || 1;
      L.group.scale.x *= stn.sx; L.group.scale.y *= sy; L.group.scale.z *= stn.sz;
      L.hipY *= sy;
      if (L.wheel) L.wheel.r *= L.group.scale.y;
      if (L.ring) L.ring.r *= L.group.scale.y;
    }
    yield;
    root.add(L.group);
    // market cushion riders (pancake stack, open oyster shell): compact tucked paws resting on the front rim
    if (!Theme.idx && L.riderPaws) {
      const fb = new Builder(legsPal), fy = L.hipY / (L.group.scale.y || 1) - 0.16;
      fb.sym((s) => { fb.ball('S', 0.18, 1, s * 0.36, fy - 0.04, 0.56, 1, 0.72, 1.35); for (const i of [-1, 0, 1]) fb.ball('SL', 0.06, 0, s * 0.36 + i * 0.085, fy - 0.05, 0.76); });
      L.group.add(fb.build(mat));
    }
    this.walker = L.walker ? new Walker(L.walker) : null;
    // a working strut across each knee
    this.legStruts = [];
    if (this.walker) for (const leg of this.walker.legs) {
      if (!leg.upper.parent || !Theme.idx) continue; // struts are war-layer hardware
      const st = makeStrut(legsPal, mat, 0.035 + leg.L1 * 0.03);
      leg.upper.parent.add(st.g);
      this.legStruts.push({ st, leg, zo: -(leg.L1 * 0.22 + 0.07) });
    }
    yield;
    const torso = (this.torso = new THREE.Object3D());
    torso.position.y = L.hipY;
    root.add(torso);
    // seat the body: it sinks until its wide part, not a thin waist, rests on the hips; every socket moves with it
    const seat = (this.seat = seatDrop(BP, L));
    C.group.position.y = -seat; C.shoulderY -= seat; C.head[1] -= seat; C.back[1] -= seat;
    const SK = (this.sockets = sockets(BP, C, seat));
    if (!Theme.idx && SK.shoulderSurf > 0.24) C.shoulderX = Math.min(C.shoulderX, Math.max(0.74, SK.shoulderSurf + 0.26));
    torso.add(seatCollar(BP, L, seat, pal, mat));
    yield;
    const cb = localBox(C.group, true); // the main hull's real extents (excluding flourishes/spikes): faces, toppings, wear and trim are fitted to it
    torso.add(C.group);
    if (!Theme.idx) { // compact inner core backing so open bowls/rings have solid neck & back anchor geometry without leaking green fur
      const mnt = legMount(L), isVeh = mnt === 'deck' || mnt === 'ring';
      const tb = new Builder(pal), tr = Math.min(0.46, Math.max(0.24, SK.shoulderSurf * 0.64), C.shoulderX * 0.44), top = Math.max(0.32, C.shoulderY + 0.06);
      tb.lathe(isVeh ? 'woodD' : 'S', [[0, 0], [tr * 0.62, 0.02], [tr, top * 0.38], [tr * 0.92, top * 0.78], [tr * 0.56, top + 0.12], [0, top + 0.15]], 12, 0, -0.12, -0.02);
      if (mnt === 'biped') { tb.flex(0.3, true); for (let i = 0; i < 3; i++) tb.cone('SL', 0.07, 0.16, 4, (i - 1) * 0.11, top * 0.86, tr * 0.78, 1.15, 0, (i - 1) * -0.28); tb.flex(0); }
      const fur = tb.build(mat); fur.name = 'fur'; torso.add(fur);
    }
    yield;
    takeEyes(); takeMouths(); takeNeck();
    const Hd =(this.head = BUILDERS[lo.head](headPal, mat));
    const hbox = localBox(Hd.group), sbox = localBox(Hd.group, true), eyeSock = takeEyes(), mSock = takeMouths();
    Hd.sbox = sbox; Hd.neck = takeNeck();
    yield;
    // every market head can chew, cheer and yelp: heads that registered no mouth get one under the eyes
    if (!Theme.idx && !mSock.length && eyeSock.length) { const e = eyeSock.reduce((a, q) => (q.x > a.x ? q : a)); mSock.push({ x: 0, y: e.y - 0.2 * (e.s || 1) - 0.03, z: e.z + 0.03, w: 0.2 }); }
    // a mouth that opens to cheer, yelp and puff (market only; heads register where it goes)
    this.mouths = mSock.map((mo) => { const mb = new Builder(headPal); mb.ao = 0; mb.box('eye', mo.w, 0.035, 0.05, 0, 0, 0); mb.box('cheek', mo.w * 0.5, 0.02, 0.052, 0, -0.008, 0); const mm = mb.build(mat); mm.position.set(mo.x, mo.y, mo.z); Hd.group.add(mm); return mm; });
    const hs0 = headSize(BP, cb, C, sbox);
    Hd.group.position.set(...C.head);
    const face = Theme.idx ? null : faceInset(lo.core, C, cb, hs0);
    if (face) {
      const fs = sliceAt(BP, face[1] + seat);
      Hd.group.position.set(face[0], Math.min(face[1], cb.max.y - 0.06), fs.n === 0 ? face[2] : Math.min(face[2], fs.z1 + 0.34));
    } else {
      const ws = sliceAt(BP, C.head[1] + seat);
      const wz = ws.n === 0 ? C.head[2] : clamp(C.head[2], ws.z1 - 0.16, ws.z1 + 0.26);
      Hd.group.position.set(C.head[0], clamp(C.head[1], cb.min.y + (cb.max.y - cb.min.y) * 0.36, cb.max.y + 0.04), wz);
    }
    const hs = (this.headK = face ? face[3] : hs0);
    Hd.group.scale.setScalar(hs);
    Hd.group.rotation.order = 'YXZ';
    yield;
    this.sensor = null;
    if (Theme.idx) {
      try {
        const sx0 = clamp(sbox.max.x * 0.56, 0.16, 0.36), sz0 = (sbox.min.z + sbox.max.z) * 0.5 + 0.12;
        const sy0 = topAt(Hd.group, sx0, sz0, 0.18, sbox.max.y, true);
        yield;
        const se = sensorEye(headPal, mat, 0.1, this.hostile);
        se.position.set(sx0, sy0 + 0.02, sz0);
        Hd.group.add(se);
        if (!this.hostile) this.sensor = se;
      } catch (e) { report('mech:sensorEye', e); }
    }
    // the body's real surface as points (torso frame): heads, crests, evolution pieces and wear are seated on it, not on estimates
    const bodyCloud = () => this._bc || (this._bc = bodyCloudOf(lo.core, fk, seat, [C.group, torso.children.find((o) => o.name === 'fur')], torso));
    yield;
    try {
      torso.add(Hd.group);
      const hp = Hd.group.position;
      const mnt = legMount(L);
      const hpKey = `${lo.core}|${lo.head}|${Theme.idx}|${mnt}|${fk.toFixed(4)}|${seat.toFixed(4)}|${hs.toFixed(4)}|${hp.x.toFixed(4)}|${hp.y.toFixed(4)}|${hp.z.toFixed(4)}`;
      let cachedHp = HEAD_PLACE.get(hpKey);
      if (!cachedHp) {
        const hc = yield* sampleCloudSteps([Hd.group], torso, 0.11); yield;
        if (!this._bc) this._bc = yield* bodyCloudSteps(lo.core, fk, seat, [C.group, torso.children.find((o) => o.name === 'fur')], torso);
        const bc = bodyCloud(); yield;
        const nyCut = hp.y - 0.14 * hs, nzCut = hp.z - 0.16 * hs;
        const HP = hc.P; let best = null, st = Math.max(3, Math.floor(HP.length / 3 / 260) * 3);
        for (let i = 0, n = 0; i < HP.length; i += st) {
          if (++n % 48 === 0) yield;
          if (HP[i + 1] < nyCut || HP[i + 2] < nzCut) continue;
          const q = bc.nearest(HP[i], HP[i + 1], HP[i + 2], 0.65);
          if (q && (!best || q[3] < best[3])) best = [q[0] - HP[i], q[1] - HP[i + 1], q[2] - HP[i + 2], q[3]];
        }
        if (best && best[3] > 0.025) {
          const k = (best[3] + 0.03) / best[3];
          hp.x += best[0] * k; hp.y += best[1] * k; hp.z += best[2] * k;
        }
        yield;
        for (const e of eyeSock) {
          const ex = hp.x + e.x * hs, ey = hp.y + e.y * hs, ez = hp.z + e.z * hs;
          const fz = bc.front(ex, ey, 0.16);
          if (fz !== undefined && ez < fz + 0.03) hp.z += fz + 0.04 - ez;
        }
        yield;
        const nx = hp.x, ny = hp.y + 0.04 * hs, nz = hp.z + 0.06 * hs;
        const nq = bc.nearest(nx, ny - 0.06 * hs, nz - 0.08 * hs, 0.85) || bc.nearest(nx, ny - 0.18 * hs, nz - 0.18 * hs, 1.35);
        const nq2 = nq && Math.abs(nq[0] - nx) > 0.09 ? bc.nearest(nx - (nq[0] - nx), nq[1], nq[2], 0.32) : null;
        cachedHp = { x: hp.x, y: hp.y, z: hp.z, nq: nq ? [nq[0], nq[1], nq[2], nq[3]] : null, nq2: nq2 ? [nq2[0], nq2[1], nq2[2], nq2[3]] : null };
        if (HEAD_PLACE.size >= 256) HEAD_PLACE.clear();
        HEAD_PLACE.set(hpKey, cachedHp);
      } else {
        hp.set(cachedHp.x, cachedHp.y, cachedHp.z);
      }
      torso.add(neckCollar(hp, cachedHp.nq, cachedHp.nq2, Hd.neck, hs, pal, mat));
    } catch (e) { report('mech:headPlace', e); }
    yield;
    const th = this.useTiers ? tierOf(lo.head) : 0, tc = this.useTiers ? tierOf(lo.core) : 0;
    if (th) { Hd.group.scale.setScalar(hs * (1 + th * 0.035)); const czc = (sbox.min.z + sbox.max.z) / 2, hcl = sampleCloud([Hd.group], Hd.group, 0.05), cy = hcl.topW(0, czc + 0.02, 0.15, Math.max(0.65, sbox.max.y - 0.06)), cyl = hcl.top(0, czc + 0.02, 0.05) ?? cy; // the crest stands on the skull's real top between the ears, its pin run down to the surface under it
      const cr = tierCrest(headPal, mat, th, cy - 0.02, czc - 0.24, Math.min(0.7, Math.max(0.3, (sbox.max.x - sbox.min.x) / 2 * 0.88)), Math.min(0.9, 0.34 + (cy - cyl))); cr.name = 'tierCrest'; Hd.group.add(cr); this._dang.push({ node: cr, k: 80, d: 6, gain: 0.3, amp: 0.1, idle: 0.008 }); }
    if (Hd.dangly) this._dang.push(...Hd.dangly);
    if (C.dangly) this._dang.push(...C.dangly);
    if (tc) { const bc = bodyCloud(), ex = C.shoulderX - (Theme.idx ? 0.2 : 0.32), fb = C.shoulderY + 0.3, cx3 = C.shoulderX - 0.3;
      let barX = ex; const barTop = (x) => { const a = bc.top(x, -0.16, 0.08), b = bc.top(x, 0.16, 0.08); if (a === undefined || b === undefined) return undefined; return Math.min(a, b); }; while (barX > 0.16 && (barTop(barX) === undefined || barTop(-barX) === undefined)) barX -= 0.08; // the shoulder bars sit where there is body under both pins
      const tt = tierTrim(pal, mat, tc, C, { barX, shL: barTop(barX), shR: barTop(-barX), shTop: Math.max(bc.topW(ex, 0, 0.27, fb), bc.topW(-ex, 0, 0.27, fb)), frontZ: bc.front(0, C.shoulderY + 0.1, 0.17) ?? sliceAt(BP, C.shoulderY + 0.1 + seat).z1, backZ: Math.min(bc.front(cx3, C.shoulderY + 0.1, 0.2, true) ?? 9, bc.front(-cx3, C.shoulderY + 0.1, 0.2, true) ?? 9, backAt(BP, C.shoulderY + 0.1 + seat, cx3)) }); tt.name = 'tierTrim'; torso.add(tt); const gw = tierGrow(lo.core, tc, C, cb, pal, mat, topAt(C.group, 0, ((cb.min.z + cb.max.z) / 2) / fk, 0.34 / fk, cb.max.y / fk, true) * fk - seat, bc); gw.name = 'tierGrow'; torso.add(gw); this._dang.push({ node: gw, k: 70, d: 5, gain: 0.25, amp: 0.06, idle: 0.006 }); }
    this.coreK = fk; this.cozy = !Theme.idx;
    // animated eyes at the sockets the head registered
    this.eyes = eyeSock.map((e) => {
      const n = new THREE.Object3D();
      n.position.set(e.x, e.y, e.z);
      Hd.group.add(n);
      setSleepy(this.sleeper); const built = buildEye(headPal, mat, e.s); setSleepy(false);
      n.add(built.pupil); n.add(built.brow); if (built.rim) n.add(built.rim);
      return { n, pupil: built.pupil, brow: built.brow, side: e.x >= 0 ? 1 : -1 };
    });
    this.blinkT = 1 + Math.random() * 3; this.blink = 0; this.eyeOpen = 1; this.lookX = 0;
    torso.add(Hd.group);
    yield;
    const self = this;
    this.arms = []; for (const side of [1, -1]) { if (side < 0) yield; this.arms.push(yield* (function* () { // (one arm, then a pause, then the other; pauses inside each, never between a part build and the take* that collects it)
      const armK = Theme.idx ? 1 : 0.92;
      takeLimb();
      const A = BUILDERS[lo.arms](armsPal, mat, side);
      const limb = takeLimb();
      yield;
      const abox = localBox(A.group, true);
      const inw = Math.min(0.32, Math.max(0.15, side > 0 ? -abox.min.x : abox.max.x)) * armK;
      const band = SK.armBandHx || SK.shoulderSurf || 0.7;
      const armX = Theme.idx ? Math.max(C.shoulderX * 0.94, 0.78, band + inw - 0.06) : Math.min(1.56, Math.max(0.76, band + inw - 0.02));
      const pivot = new THREE.Object3D();
      pivot.position.set(side * armX, C.shoulderY, 0);
      if (armK !== 1) pivot.scale.setScalar(armK);
      torso.add(pivot);
      torso.add(shoulderJoint(side, C, SK, armsPal, mat, armX));
      pivot.add(A.group);
      // shoulder mount on top of the pauldron
      const shId = side > 0 ? lo.sl : lo.sr;
      if (shId && shId !== 'sh_none' && BUILDERS[shId]) { const SH = BUILDERS[shId](slotPal(shId, armsPal), mat, side).group; { const mp = mountPoint(A.group, 1.1, true); let my = mp[1]; try { const over = sampleCloud([A.group], A.group, 0.07, null, true).top(mp[0], mp[2], 0.22); if (over !== undefined && over - 0.04 > my) my = over - 0.04; } catch (e) { report('mech:shoulderPlace', e); /* keep the estimate */ } SH.position.set(mp[0], my, mp[2]); } SH.scale.setScalar(Theme.idx ? 1.28 : 1.3); SH.name = 'shoulderMount'; A.group.add(SH); self._dang.push(Theme.idx ? { node: SH, k: 120, d: 9, gain: 0.3, amp: 0.11, idle: 0.004 } : { node: SH, k: 75, d: 6, gain: 0.7, amp: 0.26, idle: 0.01 }); } // sits on top of whatever pauldron is fitted
      yield;
      const hand = new THREE.Object3D();
      let upper = null, elbow = null, strut = null;
      if (limb) {
        // shoulder -> upper arm -> elbow -> forearm -> hand
        upper = new THREE.Object3D(); pivot.add(upper);
        if (!Theme.idx) { const sb = new Builder(armsPal); sb.ball('S', 0.3, 1, limb.x, 0.02, 0, 1, 0.9, 1); upper.add(sb.build(mat)); }
        upper.add(limb.u.build(mat));
        elbow = new THREE.Object3D(); elbow.position.set(limb.x, limb.yE, 0); upper.add(elbow);
        elbow.add(limb.f.build(mat));
        hand.position.set(0, 0, limb.zH);
        elbow.add(hand);
        if (Theme.idx) { strut = makeStrut(armsPal, mat, 0.045); pivot.add(strut.g); }
      } else {
        hand.position.set(A.hand[0], A.hand[1], A.hand[2]);
        pivot.add(hand);
      }
      const wid = side > 0 ? lo.wl : lo.wr, wPal = slotPal(wid, armsPal);
      yield;
      let W; { const it = partSteps(wid, wPal, mat); for (;;) { let r; DETAIL.lite = !self.useTiers; try { r = it.next(); } finally { DETAIL.lite = false; } if (r.done) { W = r.value; break; } yield; } } // hostiles (a dozen on screen) get the lighter weapon dressing (set again for each step of it)
      const mid = side > 0 ? lo.ml : lo.mr;
      attachWeaponMod(W, mid, side, wPal, slotPal, mat);
      const wk = Theme.idx ? 1.24 : 1.28; // weapons read boldly without dwarfing the legs and arms
      W.group.scale.setScalar(wk);
      hand.add(W.group);
      if (!Theme.idx) { const hb = new Builder(armsPal); hb.ball('S', 0.13, 0, 0, 0.19, 0.14, 1.2, 0.7, 1.4); hb.ball('S', 0.1, 0, 0.17, 0.02, 0.16, 0.7, 1, 1.2); hb.ball('S', 0.1, 0, -0.17, 0.02, 0.16, 0.7, 1, 1.2); const hm = hb.build(mat); hm.scale.setScalar(wk * 1.22); hand.add(hm); } // fingers wrapped round the handle
      return { side, pivot, pauld: A.group, upper, elbow, limb, strut, hand, weapon: W, def: PARTS[wid], muzzle: new THREE.Vector3(...W.muzzle).multiplyScalar(wk),
        kick: 0, swing: 0, spinV: 0, baseX: side * armX, ready: 0, pitch: 0, conv: 0, jolt: 0 };
    })()); }
    // two back hardpoints. A lone unit sits in the middle at full size; a pair sits side by side, a little smaller and angled out.
    yield;
    const bids = [lo.bl || 'b_none', lo.br || 'b_none'], pair = bids[0] !== 'b_none' && bids[1] !== 'b_none';
    const backOf = function* (id, i) {
      const bPal = slotPal(id, pal);
      const U = (BUILDERS[id] || BUILDERS.b_none)(bPal, mat), side = i ? -1 : 1;
      yield;
      // the pack scales up with the hull's 3D bulk and sits on the body's real back surface, its front face let into a mounting plate
      const fitted = id !== 'b_none' && U.group.children.length > 0, ubox = fitted ? localBox(U.group) : null;
      const bs = backSize(BP, cb, C, fk, pair, ubox);
      const off = pair ? side * bs.off : 0, sc = bs.sc, plateSc = Math.min(sc, 1.35), yaw = pair ? side * 0.2 : 0;
      const px = C.back[0] + off, by = C.back[1] + bs.dy;
      // measured on the real geometry (hull and the furry barrel under it): the rear-most point under the pack's footprint is where its front face rests,
      // and the surface at the mount centre is where the plate lies; struts bridge whatever is between
      let surf = C.back[2], bz = C.back[2], front = 0;
      if (fitted && ubox) {
        const fur = torso.children.find((o) => o.name === 'fur'), bodyObjs = [C.group, fur];
        const cx = px + ((ubox.min.x + ubox.max.x) / 2) * sc, hw = Math.max(0.16, ((ubox.max.x - ubox.min.x) / 2) * sc * 0.85), y0 = by + ubox.min.y * sc * 0.85, y1 = by + ubox.max.y * sc * 0.85;
        let rear = Infinity; for (const k of [1, 2, 4, 9]) { rear = rearOf(torso, bodyObjs, cx - hw * k, cx + hw * k, y0 - (k - 1) * 0.3, y1 + (k - 1) * 0.3, true); if (rear < Infinity) break; }
        if (rear === Infinity) rear = backAt(BP, C.back[1] + seat, px);
        let sc0 = rearOf(torso, bodyObjs, px - 0.16, px + 0.16, C.back[1] - 0.16, C.back[1] + 0.16, true); if (sc0 === Infinity) sc0 = rear;
        front = ubox.max.z * sc; bz = rear - front + 0.1 * Math.min(1.3, sc); surf = Math.max(sc0, rear);
      }
      U.group.position.set(px, by, bz); U.group.scale.setScalar(sc); U.group.rotation.y = yaw;
      torso.add(U.group);
      if (fitted) torso.add(packPlate(px, C.back[1], surf + 0.02, plateSc, bPal, mat, Math.max(0, surf - (bz + Math.min(0.05 * sc, front)))));
      if (fitted && ubox) { // a carrying arm and cradle from the plate right into the pack's mounting block, so the two are always visibly joined
        const brkY = by + (ubox.min.y + Math.min(0.18, (ubox.max.y - ubox.min.y) * 0.25)) * sc;
        const brkZ = bz + Math.min(-0.18 * sc, ((ubox.min.z + ubox.max.z) / 2) * sc);
        const z1 = surf + 0.08, dy = brkY - C.back[1], dz = brkZ - z1, span = Math.hypot(dy, dz);
        if (span > 0.06) {
          const ab = new Builder(bPal), rx = Math.atan2(dz, dy);
          ab.cyl(Theme.idx ? 'K' : 'wood', 0.09 * plateSc, 0.09 * plateSc, span + 0.06, 6, px, (C.back[1] + brkY) / 2, (z1 + brkZ) / 2, rx);
          ab.torus(Theme.idx ? 'L' : 'SL', 0.115 * plateSc, 0.03 * Math.min(1.3, sc), px, C.back[1] + dy * 0.35, z1 + dz * 0.35, 0, 0, 0, 8);
          if (span > 0.14) ab.cbox(Theme.idx ? 'PD' : 'wood', 0.52 * plateSc, 0.28 * plateSc, 0.12, px, brkY, bz - 0.06 * sc, 0.03);
          const am = ab.build(mat); am.name = 'packPlate'; torso.add(am);
        }
      }
      yield;
      const bp = PARTS[id], bk = bp?.kind === 'back' ? bp.bk : 'none';
      const movers = yield* backMotionSteps(U, id, bk, bPal, mat);
      return { unit: U, group: U.group, pal: bPal, base: [px, by, bz], sc, yaw, kind: bk, k: 0, pop: 0, movers };
    };
    this.backs = []; for (let i = 0; i < bids.length; i++) { this.backs.push(yield* backOf(bids[i], i)); yield; } // (a pack in three steps, then a pause)
    this.back = this.backs[0].kind !== 'none' || this.backs[1].kind === 'none' ? this.backs[0].unit : this.backs[1].unit;
    this.backBase = C.back; this.backKind = this.backs[0].kind;
    // light arms kick, heavy arms soak it up; light heads snap round, heavy heads follow; big bodies breathe slowly
    { const pa = PARTS[lo.arms], ph = PARTS[lo.head], pc = PARTS[lo.core]; this.feel = { recoil: clamp(115 / (pa?.weight || 100), 0.72, 1.4), head: clamp(600 / ((ph?.weight || 60) + 10), 5.5, 15), breath: clamp(300 / (pc?.weight || 170), 1.1, 2.4) }; }
    // flair: carried on a pole behind one shoulder
    const flPart = PARTS[lo.flair], flWear = flPart?.kind === 'flair' ? flPart.wear : undefined;
    const hatPart = PARTS[lo.hat], hatWear = (hatPart?.kind === 'hat' ? hatPart.wear : undefined) || flWear;
    { const hasBack = bids[0] !== 'b_none' || bids[1] !== 'b_none', fy = C.back[1] + 0.12, sl = sliceAt(BP, fy + seat), fx = -Math.min(C.shoulderX * (hasBack ? 0.92 : 0.5), Math.max(0.2, sl.hx * (hasBack ? 0.86 : 0.5))), fz = hasBack ? Math.min(-0.05, (sl.z0 + sl.z1) / 2) : backAt(BP, fy + seat, fx) + 0.05; this._flairSeat = [fx, fy, fz]; }
    if (lo.flair && lo.flair !== 'f_none' && BUILDERS[lo.flair] && !flWear) { const flPal = slotPal(lo.flair, pal), F = BUILDERS[lo.flair](flPal, mat).group; F.position.set(this._flairSeat[0], this._flairSeat[1], this._flairSeat[2]); const fbk = new Builder(flPal); fbk.cbox(Theme.idx ? 'K' : 'wood', 0.16, 0.16, 0.16, 0, 0.02, 0, 0.03); fbk.torus(Theme.idx ? 'L' : 'SL', 0.07, 0.025, 0, 0.1, 0, Math.PI / 2, 0, 0, 8); F.add(fbk.build(mat)); F.rotation.z = 0.08; torso.add(F); this.flairG = F; this._dang.push({ node: F, k: 34, d: 3.2, gain: 1.6, amp: 0.55, idle: 0.03 }); } else this.flairG = null;
    // tail and mantle: seated on the hull's own rear and upper back (tailmantle.js). A held frame wears its species' tail.
    yield;
    this.tail = null; this.mantle = null;
    {
      let bc2 = null, tid = null, mid = null;
      try {
        const spId = PARTS[lo.core]?.species;
        tid = lo.tail && lo.tail !== 'tl_none' ? lo.tail : (this._hostile ? speciesTail(spId) : null);
        mid = lo.mantle && lo.mantle !== 'mt_none' ? lo.mantle : (this._hostile && (this.scale > 1.05 || ((lo.head.charCodeAt(5) || 0) & 1)) ? speciesMantle(spId) : null);
        bc2 = tid || mid ? bodyCloud() : null;
      } catch (e) { report('mech:tailmantle', e); }
      if (bc2) yield;
      try {
        if (tid && bc2) { const TL = buildTail(tid, slotPal(tid, pal), mat, !!this.hostile); if (TL) { const hasPack = bids[0] !== 'b_none' || bids[1] !== 'b_none', ty = Math.max(0.12, C.shoulderY * (!Theme.idx && hasPack ? 0.2 : 0.3)), rz = bc2.front(0, ty, 0.16, true), ts = tailSize(BP, cb, L, stn, ty); TL.root.position.set(0, ty, (rz !== undefined ? rz : backAt(BP, ty + seat, 0)) + 0.028 * ts.kz); TL.k = ts.k; TL.kx = ts.kx; TL.ky = ts.ky; TL.kz = ts.kz; TL.root.scale.set(ts.kx, ts.ky, ts.kz); torso.add(TL.root); this.tail = TL; if (L.pelvisTail) { L.pelvisTail.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); }); if (L.pelvisTail.parent) L.pelvisTail.parent.remove(L.pelvisTail); } } }
        delete L.pelvisTail;
      } catch (e) { report('mech:tailmantle', e); }
      if (tid && mid && bc2) yield;
      try {
        if (mid && bc2) { const MT = buildMantle(mid, slotPal(mid, pal), mat); if (MT) { const isFly = !!(L.flying || L.kind === 'flyer'), sl2 = sliceAt(BP, C.shoulderY + seat), mz = sl2.z0 + (sl2.z1 - sl2.z0) * 0.24, my = bc2.topW(0, mz, 0.12, C.shoulderY + 0.2); MT.root.position.set(0, my - 0.02, mz); MT.root.scale.setScalar(Math.min(1.9, Math.max(1.25, C.shoulderX * 1.5)) * (isFly ? 0.78 : 1)); torso.add(MT.root); this.mantle = MT; } }
      } catch (e) { report('mech:tailmantle', e); }
    }
    yield;
    // war layer: hardware that says what this hull is for
    if (Theme.idx) { const wkit = warKit(lo.core, C, pal, mat); wkit.name = 'warKit'; torso.add(wkit); yield; }
    try { torso.add(surfaceDress(torso, C.group, pal, mat, lo.core, !!Theme.idx, this.useTiers ? 36 : 16)); } catch (e) { report('mech:surfaceDress', e); /* dressing is decoration only */ }
    yield;
    if (this.sleeper) { this._dressSleeper(pal, mat, torso, Hd, BP, C, seat, L); yield; }
    // worn hat: a hat on the main skull and a scarf at the neck collar, seated as `headWear` on the head group
    { try {
      const czc = (sbox.min.z + sbox.max.z) / 2, hw = sbox.max.x - sbox.min.x;
      const ty = topAt(Hd.group, 0, czc, 0.22, sbox.max.y - 0.05, true) - 0.03, r = clamp(hw * 0.34, 0.22, 0.44);
      const nk = Hd.neck || { ny: sbox.min.y + 0.04, nz: czc - 0.18, nr: clamp(hw * 0.36, 0.25, 0.48) };
      this._hatSeat = { ty, cz: czc - 0.02, r, ny: nk.ny, nz: nk.nz, nr: clamp(nk.nr, 0.24, 0.48) };
      this.hatG = null;
      if (hatWear) {
        yield;
        if (!Theme.idx && hatWear !== 'scarf') {
          const sh = Hd.group.getObjectByName('speciesHat');
          if (sh && !sh.userData.sideHat) sh.visible = false;
        }
        const hwm = buildHatGroup(hatWear, { ...this._hatSeat, col: 'B', war: !!Theme.idx }, slotPal(lo.hat, headPal), mat);
        Hd.group.add(hwm);
        this.hatG = hwm;
      }
    } catch (e) { report('mech:headWear', e); /* decoration only */ } }
    // market paws: soft round toes on every foot
    if (!Theme.idx && !this.sleeper && L.walker) { try { for (const leg of L.walker.legs) { const tb = new Builder(legsPal); for (let i = -1; i <= 1; i++) tb.ball('S', 0.085, 0, i * 0.13, 0.07, 0.2 - Math.abs(i) * 0.03, 1, 0.8, 1.2); leg.foot.add(tb.build(mat)); } } catch (e) { report('mech:pawToes', e); /* decoration only */ } }
    // wear that shows with damage
    if (!this.noWear) {
      yield;
      const wc = bodyCloud();
      yield;
      this.wear = wearMarks(lo.core, cb, pal, mat, { P: BP, seat, cloud: wc });
      for (const g of this.wear) torso.add(g);
    } else {
      this.wear = [];
    }
    yield;
    // a completed set shows on the frame: parts of one species, or parts sharing a trait
    { let n = 0, key = null; const sp = PARTS[lo.core]?.species;
      if (sp) { for (const k of ['head', 'core', 'arms', 'legs', 'wl', 'wr', 'bl', 'br', 'tail', 'mantle']) if (PARTS[lo[k]]?.species === sp) n++; key = sp; }
      // five matching parts: a full frame of one species (which is what the starter is) is not enough on its own
      if (n < 5) { try { const st = computeStats({ ...DEFAULT_LOADOUT, ...lo }).sets; if (st && st[0] && st[0].n >= 5) { n = Math.min(7, st[0].n); key = st[0].t; } else n = 0; } catch (e) { n = 0; } }
      this.setN = n; if (n >= 5) { const strim = setTrim(n, key, C, cb, pal, mat); strim.name = 'setTrim'; torso.add(strim); } }
    this.height = L.hipY + C.head[1] + 0.6;
    // soft contact shadow so the frame sits on the ground
    const blob = (this.blob = new THREE.Mesh(BLOB_GEO, BLOB_MAT));
    blob.layers.set(1); blob.position.y = 0.045; blob.scale.setScalar(L.kind === 'walker' ? 1.5 : 1.8);
    root.add(blob);
    // a small shadow under every foot as well: it stays on the ground and shrinks as the foot lifts.
    // Placed in onBeforeRender from the foot's own position, so the walk code needs to know nothing about it.
    this.footBlobs = [];
    if (this.walker && !this.noBake) for (const leg of this.walker.legs) {
      const fm = new THREE.Mesh(BLOB_GEO, BLOB_MAT), fv = new THREE.Vector3(), size = (0.36 + (leg.L2 || 0.6) * 0.22);
      fm.layers.set(1); fm.matrixAutoUpdate = false; fm.frustumCulled = false; fm.name = 'footBlob';
      fm.userData.leg = leg; fm.userData.size = size;
      fm.onBeforeRender = () => {
        leg.foot.getWorldPosition(fv); const e = root.matrixWorld.elements, gy = this._gy !== undefined ? this._gy : e[13], up = Math.max(0, fv.y - gy - (leg.homeV ? leg.homeV.y : 0.2) * this.scale - 0.02);
        const s = size * this.scale * Math.max(0.35, 1 - up * 1.3);
        fm.matrixWorld.makeScale(s, 1, s).setPosition(fv.x, gy + 0.05, fv.z);
      };
      root.add(fm); this.footBlobs.push(fm);
    }
    if (this.walker) this.walker.reset(root);
    yield;
    let layered = false; try { yield* layerSteps(this, pal, mat); layered = true; } catch (e) { report('mech:detail', e); }
    yield;
    if (layered) { try { yield* goldSteps(this, pal, mat, bodyCloud); } catch (e) { report('mech:detail', e); } }
    this._bc = null;
    // war layer: cable runs, joint harnesses, feeds (wires.js). The hangar's frame is rebuilt on every part swap, and wiring is nearly half
    // of a build: there the swap shows at once and the harness follows two frames later.
    yield;
    this._wirePend = null;
    if (this.noWires) { this.wires = null; this.chorusWires = null; }
    else if (this.deferWires && this._wiredOnce && Theme.idx) { try { if (this.wires) this.wires.release(); } catch (e) { report('mech:wiresRelease', e); /* already gone */ } this.wires = null; this.chorusWires = null; this._wirePend = { pal, mat, n: 2 }; }
    else { try { yield* wireSteps(this, pal, mat); } catch (e) { report('mech:wires', e); } this._wiredOnce = true; }
    if (this.noShadow) root.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = false; });
    yield;
    this.anim = new MechAnim(this);
  }

  place(x, z, heading = 0, y = 0) {
    this.root.position.set(x, y, z);
    this.heading = heading; this.aim = heading;
    this.root.rotation.y = heading;
    if (this.walker) this.walker.reset(this.root);
    this.pvx = 0; this.pvz = 0; this._ly = 0; this._gy = y; this._prevHeading = heading;
  }

  _smallShadows() { if (this.noShadow) { this.root.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = false; }); return; } this.root.traverse((/** @type {any} */ o) => { if (o.isMesh && o.castShadow) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < 0.55) o.castShadow = false; } }); }
  // For a frame made a stage at a time (game/framepool.js): the merge and the skinned copy that the next update() would make
  // at its very start are made here first, a mesh at a time, exactly as update() would make them (it then finds them done).
  // Call it, step it to the end, then call update(); nothing may pose the frame in between.
  *preUpdateSteps() {
    if (!this._baked && (this._bakeN || 0) + 1 > 3) { this._bakeN = (this._bakeN || 0) + 1; this._baked = true; try { yield* bakeSteps(this); yield; this._smallShadows(); } catch (e) { report('mech:bake', e); } return; } // (update skins on a later call, never on the one that merged)
    if (!this._skin && this._baked && BAKE.skin && !this.useTiers && !this._skinOff && this._skinWait - 1 < 0) {
      --this._skinWait; try { yield* skinSteps(this); } catch (e) { report('mech:skin', e); this._skinOff = true; }
      if (!this._skin) this._skinWait = 600; else this._skinNew = true; // the update that skins does not tick the new copy as well
    }
  }
  // s: { x, z, y, gy?, heading, aim, vx, vz, skate, aimDist?, alert?, look?, heat?, overheat?, venting? }
  update(dt, s) {
    // far level of detail (bake.js lodMech): the rig runs on alternate frames and takes both steps at once
    // off screen (game/view.js, set by whoever drives this frame): the same, on one frame in six. Nothing of the game reads the rig
    // but the muzzle, which is carried to where the frame now stands (muzzle(), below).
    const isOff = !!this.off;
    let wasOff = false;
    if (this._fbOff !== isOff) {
      wasOff = this._fbOff === true;
      this._fbOff = isOff;
      if (this.footBlobs) for (let i = 0; i < this.footBlobs.length; i++) this.footBlobs[i].visible = !isOff && !this.lod;
      if (this.blob) this.blob.visible = !isOff;
      if (this.arc) this.arc.visible = !isOff;
      if (this._skin) for (const sm of this._skin.meshes) { const U = sm.userData; if (U.cs0 === undefined) { U.cs0 = sm.castShadow; U.aux = !sm.castShadow && sm.material !== this.mat && !!sm.material.isMeshToonMaterial; } sm.castShadow = !isOff && !this.lod && U.cs0; sm.visible = !isOff && (!U.aux || !this.lod); }
      if (this.wires) { if (this.wires.mesh) this.wires.mesh.visible = !isOff && !this.lod; if (this.wires.glow) this.wires.glow.visible = !isOff && !this.lod; }
    }
    const rest = isOff ? 5 : wasOff ? 0 : this.lod;
    if (rest > 0 && this._skin && dt > 0) { this._lodAcc = (this._lodAcc || 0) + dt; if ((this._lodN = (this._lodN || 0) + 1) % (rest + 1)) { this.root._hpHold = (THREE.Object3D._hpFrame || 0) + 1; this._lag = true; this._hx = s.x; this._hy = s.y || 0; this._hz = s.z; return; } dt = Math.min(0.1, this._lodAcc); this._lodAcc = 0; }
    this._lag = false;
    // once the rig has run a few frames, merge everything it does not move into a handful of meshes
    if (!this.noBake && !this._baked && (this._bakeN = (this._bakeN || 0) + 1) > 3) { this._baked = true; try { bakeMech(this); this._smallShadows(); } catch (e) { report('mech:bake', e); } }
    // frames other than the player's own are drawn as one skinned mesh per material (see bake.js)
    if (this._skin) { if (this._skinNew) this._skinNew = false; else skinTick(this); } else if (!this.noBake && this._baked && BAKE.skin && !this.useTiers && !this._skinOff && --this._skinWait < 0) { try { skinMech(this); } catch (e) { report('mech:skin', e); this._skinOff = true; } if (!this._skin) this._skinWait = 600; }
    if (this._wirePend && --this._wirePend.n <= 0) { const w = this._wirePend; this._wirePend = null; try { wireFrame(this, w.pal, w.mat); } catch (e) { report('mech:wiresDeferred', e); } }
    if (this.wires) wireTick(this, dt);
    this.time += dt;
    const T = TUNE;
    const root = this.root;
    const y = s.y || 0, gy = s.gy || 0, airY = y - gy;
    this._gy = gy;
    // the waist only twists so far: past the limit the legs shuffle round to follow the aim
    let hd = Number.isFinite(s.heading) ? s.heading : this.heading || 0;
    const aim = Number.isFinite(s.aim) ? s.aim : hd;
    const tw = angDiff(hd, aim);
    if (Math.abs(tw) > T.twist) hd = aim - Math.sign(tw) * T.twist;
    root.position.set(s.x || 0, y, s.z || 0);
    root.rotation.y = hd;
    // squash and stretch on impact
    this.sq = damp(this.sq, 0, 13, dt); this.flP = damp(this.flP, 0, 9, dt); this.flR = damp(this.flR, 0, 9, dt); this.yawKick = damp(this.yawKick, 0, 12, dt);
    const sq = this.sq * T.squash;
    root.scale.set(this.scale * (1 + sq * 0.7), this.scale * (1 - sq), this.scale * (1 + sq * 0.7));
    if (this.blob) { const hgt = Math.max(0, airY) / this.scale; this.blob.position.y = 0.045 - hgt; this.blob.visible = !isOff && hgt < 14; }
    this.heading = hd; this.aim = aim;
    root.updateWorldMatrix(true, false);
    _inv.copy(root.matrixWorld).invert();
    const sh = Math.sin(hd), ch = Math.cos(hd);
    const inv = 1 / this.scale;
    const vx = Number.isFinite(s.vx) ? s.vx : 0, vz = Number.isFinite(s.vz) ? s.vz : 0;
    const vlx = (vx * ch - vz * sh) * inv, vlz = (vx * sh + vz * ch) * inv;
    const speed = Math.hypot(vlx, vlz) || 0;
    const idle = 1 - Math.min(1, speed * 0.25);
    if (!Number.isFinite(this.gait)) this.gait = 0;
    this.gait += speed * (dt || 0) * 1.5;
    const h = Math.min(dt, 0.033);

    // power: 1 = running, 0 = shut down (slumped forward, eyes shut, arms hanging)
    this.power = damp(this.power, this.powerTo, this.powerTo > this.power ? 2.4 : 1.6, dt);
    const off = 1 - this.power;
    // damage posture
    const low = this.hurt > 0.7 ? 1 : 0;
    if (low) { this.twT -= dt; if (this.twT <= 0) { this.twT = 0.4 + Math.random() * 1.5; this.flR += (Math.random() - 0.5) * 0.18; this.flP += 0.05; this.headKickY += (Math.random() - 0.5) * 0.5; } }
    // crouch spring: landings and heavy shots push the hips down, then they recover
    if (this._ly > 0.3 && airY <= 0.05) { this.dipV += 3.4 * T.crouch; this.headV += 3.2; this.sq = Math.min(0.2, this.sq + 0.07); }
    this._ly = airY;
    this.dipV += (-this.dip * 120 - this.dipV * 12) * h; this.dip += this.dipV * h;
    this.headV += (-this.headP * 150 - this.headV * 14) * h; this.headP += this.headV * h;
    const limp = low ? Math.abs(Math.sin(this.gait * 0.5)) * 0.08 * Math.min(1, speed) : 0;
    const crouch = clamp(Math.max(0, this.dip) * 0.9 + off * 0.28 + limp, 0, 0.5) + (this.sitK || 0) * 0.72 + (this.stw ? clamp(this.stw.rise === undefined ? this.stw.legs : this.stw.rise, 0, 1) * (this.stw.lm || 0) : 0); // stowed: hips down on folded legs; the rise is its own beat of the unfold (stow.js)

    const L = this.legs;
    let bob = 0;
    const hr = this._prevHeading === undefined ? 0 : angDiff(this._prevHeading, hd) / Math.max(dt, 1e-4);
    // start and stop: sit into the first step, settle on the last
    { const mv = this._mv ? speed > 0.5 : speed > 1.4;
      if (mv !== !!this._mv && !s.skate && this.power > 0.8) { if (mv) { this.dipV += 1.3 * T.crouch; this.pitchKick = Math.min(0.12, this.pitchKick + 0.045); } else { this.dipV += 1.7 * T.crouch; this.flP += 0.07; this.headV += 1.4; } }
      this._mv = mv; }
    // a hit shoves the hips; they spring back over the feet
    this.stVX = (this.stVX || 0) + (-(this.stX || 0) * 70 - (this.stVX || 0) * 10) * h; this.stVZ = (this.stVZ || 0) + (-(this.stZ || 0) * 70 - (this.stVZ || 0) * 10) * h;
    this.stX = clamp((this.stX || 0) + this.stVX * h, -0.24, 0.24); this.stZ = clamp((this.stZ || 0) + this.stVZ * h, -0.24, 0.24);
    if (this.walker) {
      // elastic bands behind the knees of the player's market frame (the war layer has its hydraulic struts)
      if (this.cozy && this.useTiers && !this.legStruts._t) { this.legStruts._t = 1; if (!this.legStruts.length) for (const leg of this.walker.legs) { if (!leg.upper.parent) continue; const st = makeStrut(this.pal, this.mat, 0.02 + leg.L1 * 0.016); leg.upper.parent.add(st.g); this.legStruts.push({ st, leg, zo: -(leg.L1 * 0.2 + 0.06) }); } }
      const W = this.walker;
      W.extraDrop = crouch + (s.skate ? 0.07 : 0);
      W.tuck = this.stw ? this.stw.legs : 0; W.tuckUp = this.stw ? this.stw.up || 0 : 0;
      W.pushX = this.stX; W.pushZ = this.stZ;
      W.idleSway = Math.sin(this.time * 0.55) * 0.03 * idle * this.power * T.fidget;
      bob = W.update(dt, root, _inv, vlx, vlz, speed, !!s.skate || airY > 0.05, this.onStep);
      if (L._bx === undefined) { L._bx = L.body.position.x; L._bz = L.body.position.z; L._bry = L.body.rotation.y; }
      L.body.position.x = L._bx + W.sway + W.pushX; L.body.position.z = L._bz + W.pushZ; L.body.rotation.y = L._bry + W.stride * 0.13 * (W.def.yawK ?? 1);
      L.body.position.y = bob;
      if (W.def.rock || W.def.flex || W.def.nod) { L.body.rotation.z = W.rock; L.body.rotation.x = W.pitch; }
      // tentacle tips (species-build.js): each curls and uncurls on its own beat, tighter while that tentacle is off the ground
      if (L.tips) for (const tp of L.tips) { const c = 0.5 + Math.sin(this.time * 1.7 + tp.ph) * 0.22 + (W.legs[tp.i] && W.legs[tp.i].stepping ? 0.5 : 0) + (s.skate ? 0.4 : 0); tp.k = damp(tp.k ?? c, c, 9, dt); for (let i = 0; i < tp.nodes.length; i++) tp.nodes[i].rotation.x = -tp.k * (0.5 + i * 0.16); }
      for (const ls of this.legStruts) {
        const leg = ls.leg;
        _a.set(0, -leg.L1 * 0.2, ls.zo).applyQuaternion(leg.upper.quaternion).add(leg.upper.position);
        _c.set(0, -leg.L2 * 0.5, ls.zo * 0.8).applyQuaternion(leg.lower.quaternion).add(leg.lower.position);
        setStrut(ls.st, _a, _c);
      }
      if (L.jaw) {
        // hinged waffle-iron / bear-trap jaw: breathes idly, opens wide during a lunge-dash, and snaps shut on a clamped target
        const J = L.jaw, open = s.jawClamp ? 0.02 : s.skate ? 1.0 : 0.34 + Math.sin(this.time * 2.4) * 0.08 + Math.min(0.16, speed * 0.02);
        J.k = damp(J.k ?? open, open, s.jawClamp ? 26 : 12, dt);
        J.upper.rotation.x = -0.58 * J.k;
        J.lower.rotation.x = 0.24 * J.k;
      }
    } else if (L.kind === 'tread') {
      const zk = L.group.scale.z || 1;
      for (const c of L.tread.cleats) {
        c.phase += ((vlz - hr * c.side * 0.98) / zk) * dt;
        const sp = L.tread.spacing;
        c.node.position.z = (((c.phase % sp) + sp) % sp) - sp / 2;
      }
      bob = Math.sin(this.time * 31) * 0.008 * Math.min(1, speed) - crouch * 0.5;
      // the hull rocks back as the tracks bite, noses down under braking, and rears a little in a dash
      this.vehP = damp(this.vehP || 0, clamp(-(vlz - (this._pvlz || 0)) / Math.max(dt, 1e-4) * 0.004, -0.09, 0.09) - (s.skate ? 0.07 : 0), 7, dt); this._pvlz = vlz;
      L.group.rotation.x = this.vehP + Math.sin(this.time * 19) * 0.004 * Math.min(1, speed);
    } else if (L.kind === 'slither') {
      const sl = L.slither;
      sl.phase += (speed * 1.2 + 0.5) * dt * (sl.rate || 1);
      if (s.skate) sl.phase += speed * 0.8 * dt;
      /* Tangent-chained spine kinematics: constant arc-length spacing keeps fast sidewinders continuous in motion. */
      const wave = clamp((0.1 + Math.min(0.32, speed * 0.04)) * (s.skate ? 0.42 : 1) * Math.min(1.15, sl.amp || 1), 0, 0.72);
      const bend = clamp(hr * 0.05, -0.28, 0.28);
      let px = 0, pz = sl.z0 ?? -0.58;
      const dStep = sl.step ?? 0.4;
      for (let i = 0; i < sl.segs.length; i++) {
        const seg = sl.segs[i];
        if (sl.hump || sl.side) {
          if (seg._y0 === undefined) seg._y0 = seg.position.y;
          seg.position.y = seg._y0 + (sl.hump ? Math.max(0, Math.sin(sl.phase * 3 - i * 1.1)) * sl.hump * Math.min(1, 0.25 + speed * 0.2) : 0);
          if (sl.side) seg.rotation.z = Math.sin(sl.phase * 2.2 - i * 0.85) * 0.22;
        }
        const yaw = Math.sin(sl.phase * 2.2 - i * 0.75) * wave * (0.65 + i * 0.08) + bend * (i + 1) * 0.18;
        if (i > 0) { px -= Math.sin(yaw) * dStep; pz -= Math.cos(yaw) * dStep; }
        else px = -Math.sin(yaw) * 0.16;
        seg.position.x = px; seg.position.z = pz; seg.rotation.y = yaw;
      }
      bob = Math.sin(this.time * 2) * 0.02 - crouch * 0.6;
      L.body.position.y = bob;
    } else if (L.kind === 'wheel') {
      const one = L.wheel.nodes.length === 1; // a single ball rolls whichever way the frame goes
      for (const w of L.wheel.nodes) { w.rotation.x += (vlz / L.wheel.r) * dt; if (one) w.rotation.z -= (vlx / L.wheel.r) * dt; }
      bob = (Math.sin(this.time * 27) * 0.01 + Math.sin(this.time * 9.3) * 0.012) * Math.min(1, speed) - crouch * 0.6; // suspension travel
      // squat under power, dive under braking, lean into the turn, nose down in a dash
      this.vehP = damp(this.vehP || 0, clamp(-(vlz - (this._pvlz || 0)) / Math.max(dt, 1e-4) * 0.005, -0.1, 0.1) + (s.skate ? 0.08 : 0), 7, dt); this._pvlz = vlz;
      this.vehR = damp(this.vehR || 0, clamp(hr * Math.min(speed, 14) * 0.007, -0.14, 0.14), 6, dt);
      L.group.rotation.x = this.vehP; L.group.rotation.z = this.vehR;
      L.body.position.y = bob;
    } else if (L.kind === 'ring') {
      // the chip wheel: the hoop turns with the ground, the carriage inside stays level, the whole thing leans into a turn
      const R = L.ring, mom = s.spin || 0;
      R.spin.rotation.x += (vlz / R.r) * dt;
      bob = (Math.sin(this.time * 23) * 0.012 + Math.sin(this.time * 8.1) * 0.014) * Math.min(1, speed) - crouch * 0.4;
      this.vehR = damp(this.vehR || 0, clamp(hr * Math.min(speed, 16) * 0.013, -0.32, 0.32), 5, dt);
      this.vehP = damp(this.vehP || 0, clamp(-(vlz - (this._pvlz || 0)) / Math.max(dt, 1e-4) * 0.004, -0.08, 0.08) + (s.skate ? 0.06 : 0), 7, dt); this._pvlz = vlz;
      // the hoop leans about its contact with the floor; the carriage (same pivot) is turned back so it stays level under the body
      L.group.rotation.z = this.vehR; L.body.rotation.z = -this.vehR; L.body.rotation.x = this.vehP * 0.4; L.body.position.y = bob;
      // stabiliser feet come down when it stands and tuck up when it rolls
      R.st = damp(R.st, speed < 0.9 && !s.skate ? 1 : 0, 7, dt);
      for (const p of R.stabs) p.rotation.z = p.userData.side * (1 - R.st) * 1.15;
      // the plume off the back grows with speed and with built-up momentum
      const fk = clamp((speed - 8) / 5, 0, 1) * (0.6 + 0.4 * mom) + (s.skate ? 0.5 : 0);
      R.flame.visible = fk > 0.04; if (R.flame.visible) R.flame.scale.set(1, (0.7 + Math.sin(this.time * 37) * 0.2) * fk, (0.8 + Math.sin(this.time * 29) * 0.25) * fk * 1.4);
    } else if (L.kind === 'flyer') {
      // wings, rotors, jets: the whole frame rides on `lift`, bobs and banks, and sets down on its skids when told to (s.air === 0)
      const F = L.fly, want = (s.air === 0 || (this.stw && this.stw.legs > 0.5) ? 0 : F.up) + (s.skate ? 0.35 : 0);
      F.lift = damp(F.lift, want, want > F.lift ? 3.2 : 2.2, dt);
      const up = F.lift / F.up, hov = Math.min(1, up);
      bob = F.lift + (Math.sin(this.time * 2.3) * 0.09 + Math.sin(this.time * 5.1) * 0.025) * hov - crouch * 0.4;
      L.group.position.y = bob;
      for (const r of F.rotors) r.rotation.y += dt * (12 + 34 * Math.max(0.25, hov) + speed * 3);
      const flap = F.fk === 'bat' ? Math.sin(this.time * (7 + speed * 0.5)) * 0.34 * hov : F.fk === 'goose' ? Math.sin(this.time * 3.2) * 0.1 * hov : Math.sin(this.time * 2) * 0.03;
      for (const w of F.wings) w.rotation.z = w.userData.side * (flap - (1 - hov) * 0.5);
      for (const j of F.jets) j.scale.setScalar(hov * (0.7 + Math.sin(this.time * 41 + j.id) * 0.25 + Math.min(0.6, speed * 0.05)) + 0.001);
      this.vehR = damp(this.vehR || 0, clamp(hr * Math.min(speed, 14) * 0.016, -0.38, 0.38) * hov, 4, dt);
      this.vehP = damp(this.vehP || 0, clamp(vlz * 0.014, -0.16, 0.2) * hov, 4, dt);
      // bank and pitch about the hip mount, not the floor, so the gear stays joined to the body
      L.group.rotation.z = this.vehR; L.group.rotation.x = this.vehP;
      L.group.position.x = L.hipY * Math.sin(this.vehR); L.group.position.z = -L.hipY * Math.sin(this.vehP); L.group.position.y = bob + L.hipY * (2 - Math.cos(this.vehR) - Math.cos(this.vehP));
      if (this.blob) this.blob.scale.setScalar(1.8 - 0.5 * hov);
    } else if (L.kind === 'hover') {
      bob = Math.sin(this.time * 2.6) * 0.07 + 0.05 - crouch * 0.8;
      L.hover.float.position.y = bob - (s.skate ? 0.12 : 0);
      for (const f of L.hover.fans) f.rotation.y += dt * (30 + speed * 5);
      // the skirt flutters harder the faster it goes, and the saucer banks through a turn
      { const fl = 1 + Math.sin(this.time * 17) * (0.012 + Math.min(0.03, speed * 0.003)); if (L._fs === undefined) L._fs = L.hover.float.scale.y; L.hover.float.scale.y = L._fs * fl; }
      this.vehR = damp(this.vehR || 0, clamp(hr * Math.min(speed, 14) * 0.008, -0.16, 0.16), 5, dt);
    } else if (L.kind === 'screw') {
      // twin Archimedes augers: counter-rotate to drive forward/back, and spin together in the same sense to crab-slide sideways
      const S = L.screw, fwd = vlz / S.r, lat = (vlx / S.r) * 1.35, turn = hr * 0.45;
      S.left.rotation.z += (-fwd + lat + turn) * dt;
      S.right.rotation.z += (fwd + lat + turn) * dt;
      bob = Math.sin(this.time * 28) * 0.01 * Math.min(1, speed) - crouch * 0.5;
      this.vehP = damp(this.vehP || 0, clamp(-(vlz - (this._pvlz || 0)) / Math.max(dt, 1e-4) * 0.004, -0.09, 0.09) + (s.skate ? 0.1 : 0), 7, dt); this._pvlz = vlz;
      this.vehR = damp(this.vehR || 0, clamp(vlx * 0.012 + hr * 0.005 * Math.min(speed, 12), -0.12, 0.12), 6, dt);
      L.group.rotation.x = this.vehP; L.group.rotation.z = this.vehR; L.body.position.y = bob;
    } else if (L.kind === 'top') {
      // whirling gyro-platter: hums at idle, spins up furiously with movement/spin, and tilts its platter into turns while the stator stays steady
      const T2 = L.top, mom = Math.max(s.spin || 0, Math.min(1, speed / 9));
      T2.spin.rotation.y += (2.4 + 21 * mom + (s.skate ? 8 : 0)) * dt;
      bob = Math.sin(this.time * 4.2) * 0.025 + Math.sin(this.time * 22) * 0.008 * mom - crouch * 0.5;
      this.vehP = damp(this.vehP || 0, clamp(vlz * 0.014, -0.16, 0.16), 6, dt);
      this.vehR = damp(this.vehR || 0, clamp(-vlx * 0.014 + hr * Math.min(speed, 14) * 0.011, -0.22, 0.22), 6, dt);
      T2.tilt.rotation.x = this.vehP; T2.tilt.rotation.z = this.vehR;
      L.body.position.y = bob; L.body.rotation.z = this.vehR * 0.22;
    } else if (L.kind === 'roller') {
      // front-wide crusher / baker's roller drum + fast-spinning rear caster pair
      const R2 = L.roller;
      R2.drum.rotation.x += (vlz / R2.r) * dt;
      for (const w of R2.rear) w.rotation.x += (vlz / R2.rr) * dt;
      bob = (Math.sin(this.time * 25) * 0.011 + Math.sin(this.time * 11) * 0.01) * Math.min(1, speed) - crouch * 0.55;
      this.vehP = damp(this.vehP || 0, clamp(-(vlz - (this._pvlz || 0)) / Math.max(dt, 1e-4) * 0.004, -0.08, 0.08) + (s.skate ? 0.09 : 0), 7, dt); this._pvlz = vlz;
      this.vehR = damp(this.vehR || 0, clamp(hr * Math.min(speed, 12) * 0.006, -0.1, 0.1), 6, dt);
      L.group.rotation.x = this.vehP; L.group.rotation.z = this.vehR; L.body.position.y = bob;
    } else if (L.kind === 'skillet') {
      // cast-iron fajita airboat / hydroplane drift-sled: kicks its tail wide into slip-angle drifts while the stern prop-fan roars
      const SK = L.skillet, slip = speed > 1.2 ? clamp(Math.atan2(vlx, Math.max(1.5, Math.abs(vlz))) * 0.75 - hr * 0.045, -0.62, 0.62) : 0;
      SK.yaw = damp(SK.yaw || 0, slip + (s.skate ? clamp(-hr * 0.04, -0.35, 0.35) : 0), 8, dt);
      SK.sled.rotation.y = SK.yaw;
      SK.fan.rotation.z += (8 + speed * 3.4 + (s.skate ? 26 : 0)) * dt;
      const rud = clamp(-hr * 0.08 - SK.yaw * 0.55, -0.58, 0.58);
      for (const rn of SK.rudders) rn.rotation.y = rud;
      bob = Math.sin(this.time * 24) * 0.009 * Math.min(1, speed) + Math.sin(this.time * 3.4) * 0.016 - crouch * 0.5;
      this.vehP = damp(this.vehP || 0, clamp(-(vlz - (this._pvlz || 0)) / Math.max(dt, 1e-4) * 0.004, -0.08, 0.08) - (s.skate ? 0.06 : 0), 7, dt); this._pvlz = vlz;
      this.vehR = damp(this.vehR || 0, clamp(hr * Math.min(speed, 14) * 0.009 - SK.yaw * 0.18, -0.2, 0.2), 6, dt);
      SK.sled.rotation.x = this.vehP; SK.sled.rotation.z = this.vehR; L.body.position.y = bob;
    } else if (L.kind === 'orbit') {
      // central hotpot burner / mag-lev pylon + 3 physical orbiting pots/pontoons synced to world interception angles
      const OB = L.orbit, mask = s.podMask === undefined ? 7 : s.podMask;
      if (s.orbitYaw !== undefined) OB.ring.rotation.y = s.orbitYaw - hd;
      else OB.ring.rotation.y += (2.8 + (s.skate ? 3.4 : 0) + speed * 0.12) * dt;
      const wantR = OB.r * (s.orbitOut ? 1.72 : 1);
      OB.curR = damp(OB.curR ?? OB.r, wantR, 11, dt);
      if (!OB.ps) OB.ps = [1, 1, 1];
      for (let i = 0; i < OB.pods.length; i++) {
        const pn = OB.pods[i], a = (i / 3) * Math.PI * 2, live = (mask >> i) & 1 ? 1 : 0.001;
        OB.ps[i] = damp(OB.ps[i], live, live > 0.5 ? 14 : 22, dt);
        pn.position.set(Math.sin(a) * OB.curR, Math.sin(this.time * 3.8 + i * 2.1) * 0.045, Math.cos(a) * OB.curR);
        pn.scale.setScalar(OB.ps[i]);
      }
      bob = Math.sin(this.time * 3.1) * 0.025 - crouch * 0.5;
      this.vehP = damp(this.vehP || 0, clamp(vlz * 0.008, -0.08, 0.08), 6, dt);
      this.vehR = damp(this.vehR || 0, clamp(-vlx * 0.008 + hr * 0.005 * Math.min(speed, 12), -0.1, 0.1), 6, dt);
      L.body.position.y = bob; L.body.rotation.x = this.vehP; L.body.rotation.z = this.vehR;
    } else if (L.kind === 'zamboni') {
      // gelato resurfacer / cryo-sled: bogie wheels roll, front shaver auger whirls, and the rear squeegee trails turns & presses down on slides
      const Z = L.zamboni;
      for (const w of Z.wheels) w.rotation.x += (vlz / Z.r) * dt;
      Z.auger.rotation.x += (6 + speed * 3.8 + (s.skate ? 18 : 0)) * dt;
      Z.sqY = damp(Z.sqY ?? 0.24, s.skate ? 0.19 : 0.24, 10, dt);
      Z.sqYaw = damp(Z.sqYaw || 0, clamp(-hr * 0.065 - vlx * 0.025, -0.34, 0.34), 7, dt);
      Z.squeegee.position.y = Z.sqY;
      Z.squeegee.rotation.y = Z.sqYaw;
      bob = Math.sin(this.time * 24) * 0.009 * Math.min(1, speed) - crouch * 0.55;
      this.vehP = damp(this.vehP || 0, clamp(-(vlz - (this._pvlz || 0)) / Math.max(dt, 1e-4) * 0.004, -0.07, 0.07) + (s.skate ? 0.05 : 0), 7, dt); this._pvlz = vlz;
      this.vehR = damp(this.vehR || 0, clamp(hr * Math.min(speed, 14) * 0.007, -0.12, 0.12), 6, dt);
      L.group.rotation.x = this.vehP; L.group.rotation.z = this.vehR; L.body.position.y = bob;
    } else if (L.kind === 'tesla') {
      // eggbeater dynamo / Tesla-coil skates: twin open-wire whisk cages whirl furiously with motion/charge, bank into strafes, and wind the dynamo gear
      const TS = L.tesla, dyn = s.dynamo ?? Math.min(1, speed / 9);
      const rollSpd = (speed * 3.2 + (s.dynamo || 0) * 6 + (s.skate ? 18 : 0)) / TS.r, lat = (vlx / TS.r) * 1.4;
      TS.left.rotation.z += (-rollSpd + lat) * dt;
      TS.right.rotation.z += (rollSpd + lat) * dt;
      TS.gear.rotation.z += (2.5 + dyn * 18 + (s.skate ? 12 : 0)) * dt;
      const gScale = 0.88 + 0.28 * dyn;
      TS.gear.scale.setScalar(gScale);
      bob = Math.sin(this.time * 28) * 0.01 * Math.min(1, speed) - crouch * 0.5;
      this.vehP = damp(this.vehP || 0, clamp(-(vlz - (this._pvlz || 0)) / Math.max(dt, 1e-4) * 0.004, -0.08, 0.08), 7, dt); this._pvlz = vlz;
      this.vehR = damp(this.vehR || 0, clamp(-vlx * 0.016 + hr * Math.min(speed, 14) * 0.008, -0.18, 0.18), 7, dt);
      L.group.rotation.x = this.vehP; L.group.rotation.z = this.vehR; L.body.position.y = bob;
    } else if (L.kind === 'mortar') {
      // granite mortar & pestle / pile-driver thumper: moves in rhythmic pneumatic micro-bounds as the pestle winds up and slams!
      const M = L.mortar, mv = Math.min(1, speed * 0.22);
      const beat = Math.sin(this.gait * 1.15);
      const hopCock = airY > 0.06 || s.skate ? 0.28 : 0;
      const targetRam = hopCock > 0 ? hopCock : (beat > 0 ? beat * 0.18 * mv : beat * 0.06 * mv);
      M.ry = damp(M.ry || 0, targetRam, hopCock > 0 ? 14 : 18, dt);
      M.ram.position.y = M.ry;
      bob = Math.abs(beat) * 0.065 * mv - crouch * 0.55;
      this.vehP = damp(this.vehP || 0, clamp(vlz * 0.01, -0.09, 0.09), 6, dt);
      this.vehR = damp(this.vehR || 0, clamp(-vlx * 0.01 + hr * 0.005 * Math.min(speed, 12), -0.09, 0.09), 6, dt);
      L.body.position.y = bob; L.group.rotation.x = this.vehP; L.group.rotation.z = this.vehR;
    } else if (L.kind === 'paddleboat') {
      // gravy sidewheeler / ironclad paddle-skiff: twin giant side paddle-wheels churn with headway and counter-spin on spot turns!
      const PB = L.paddle, turnSpin = hr * 0.95, dashSpin = s.skate ? 10 : 0;
      PB.left.rotation.x += ((vlz - turnSpin + dashSpin) / PB.r) * dt;
      PB.right.rotation.x += ((vlz + turnSpin + dashSpin) / PB.r) * dt;
      bob = (Math.sin(this.time * 3.1) * 0.018 + Math.sin(this.time * 22) * 0.008) * Math.min(1, speed * 0.25) - crouch * 0.5;
      this.vehP = damp(this.vehP || 0, clamp(-(vlz - (this._pvlz || 0)) / Math.max(dt, 1e-4) * 0.004, -0.08, 0.08) - (s.skate ? 0.05 : 0), 6, dt); this._pvlz = vlz;
      this.vehR = damp(this.vehR || 0, clamp(hr * Math.min(speed, 14) * 0.008 - vlx * 0.01, -0.14, 0.14), 6, dt);
      L.group.rotation.x = this.vehP; L.group.rotation.z = this.vehR; L.body.position.y = bob;
    } else if (L.kind === 'clockwork') {
      // egg-timer windup / chrono escapement: giant rear wind-up key winds steadily, then spins backward as the hammer rings the twin bells!
      const CK = L.clock, rush = !!s.clockRush;
      const windRate = rush ? -24 : s.clockWind !== undefined ? (s.clockWind < 0.995 ? 2.6 : 0) : Math.min(1, speed * 0.22) * 2.4;
      CK.key.rotation.z += windRate * dt;
      CK.hammer.rotation.z = rush ? Math.sin(this.time * 58) * 0.44 : damp(CK.hammer.rotation.z || 0, 0, 14, dt);
      bob = (Math.abs(Math.sin(this.gait * 1.6)) * 0.024 * Math.min(1, speed * 0.22)) + (rush ? Math.sin(this.time * 42) * 0.012 : 0) - crouch * 0.5;
      this.vehP = damp(this.vehP || 0, clamp(vlz * 0.008, -0.08, 0.08), 7, dt);
      this.vehR = damp(this.vehR || 0, clamp(-vlx * 0.008 + hr * 0.005 * Math.min(speed, 12), -0.09, 0.09), 7, dt);
      L.body.position.y = bob; L.group.rotation.x = this.vehP; L.group.rotation.z = this.vehR;
    } else if (L.kind === 'trolley') {
      // dim-sum tea trolley / dispenser minelayer: 4 spoked casters roll while 3 physical steamer/mine slots pop off & restock on the rear chute!
      const TR = L.trolley, mask = s.trapMask === undefined ? 7 : s.trapMask;
      for (const w of TR.wheels) w.rotation.x += (vlz / TR.r) * dt;
      if (!TR.rs) TR.rs = [1, 1, 1];
      for (let i = 0; i < TR.rack.length; i++) {
        const live = (mask >> i) & 1 ? 1 : 0.001;
        TR.rs[i] = damp(TR.rs[i], live, live > 0.5 ? 14 : 24, dt);
        TR.rack[i].scale.setScalar(TR.rs[i]);
      }
      bob = Math.sin(this.time * 26) * 0.009 * Math.min(1, speed) - crouch * 0.55;
      this.vehP = damp(this.vehP || 0, clamp(-(vlz - (this._pvlz || 0)) / Math.max(dt, 1e-4) * 0.004, -0.07, 0.07) + (s.skate ? 0.05 : 0), 7, dt); this._pvlz = vlz;
      this.vehR = damp(this.vehR || 0, clamp(hr * Math.min(speed, 14) * 0.007, -0.11, 0.11), 6, dt);
      L.group.rotation.x = this.vehP; L.group.rotation.z = this.vehR; L.body.position.y = bob;
    }
    this._prevHeading = hd;

    // lean into acceleration
    const ax = (vx - this.pvx) / Math.max(dt, 1e-4), az = (vz - this.pvz) / Math.max(dt, 1e-4);
    this.pvx = vx; this.pvz = vz;
    const sa = Math.sin(aim), ca = Math.cos(aim);
    const af = clamp((ax * sa + az * ca) * 0.004, -0.16, 0.2) + clamp((vx * sa + vz * ca) * 0.008, -0.08, 0.1);
    const ar = clamp((ax * ca - az * sa) * 0.004, -0.16, 0.16);
    // secondary motion: flexible vertices trail behind on a damped spring (tails also swing out against a turn)
    {
      const sy = (y - this.py) / Math.max(dt, 1e-4); this.py = y;
      const tk = clamp(hr * 0.05, -0.3, 0.3);
      let rk = 0; for (const a of this.arms) rk += a.kick || 0; rk = Math.min(1.6, rk) * 0.22; // a shot whips everything loose (cables, aerials, tails) back along the barrel
      const tx = clamp(-vx * 0.03 - ax * 0.0016 + ch * tk - sa * rk, -0.5, 0.5), tz = clamp(-vz * 0.03 - az * 0.0016 - sh * tk - ca * rk, -0.5, 0.5), ty = clamp(-sy * 0.03 + rk * 0.3, -0.4, 0.4);
      this.svx += ((tx - this.swx) * 110 - this.svx * 9) * h; this.svy += ((ty - this.swy) * 110 - this.svy * 9) * h; this.svz += ((tz - this.swz) * 110 - this.svz * 9) * h;
      this.swx += this.svx * h; this.swy += this.svy * h; this.swz += this.svz * h;
      const u = this.mat.userData.sway; if (u) u.value.set(this.swx * T.sway, this.swy * T.sway, this.swz * T.sway);
    }
    this.lean = damp(this.lean, af + (s.skate ? 0.14 : s.sprint ? 0.095 : 0), 9, dt);
    this.roll = damp(this.roll, -ar, 9, dt);
    this.pitchKick = damp(this.pitchKick, 0, 12, dt);
    this.emoT -= dt; this.emo = damp(this.emo, this.emoT > 0 ? 1 : 0, 10, dt);
    const emo = this.emo;
    const br = Math.sin(this.time * (this.feel ? this.feel.breath : 1.7)) * T.breathe;
    const torso = this.torso;
    torso.position.y = L.hipY + bob + Math.sin(this.time * 23) * 0.004 * this.power + br * 0.022 * idle * this.power;
    if (this._tx0 === undefined || this._txT !== torso) { this._txT = torso; this._tx0 = torso.position.x; this._tz0 = torso.position.z; }
    torso.position.x = this._tx0 + (this.walker ? this.walker.sway * 0.35 : 0) + this.stX * 0.25; torso.position.z = (this._tz0 || 0) + this.stZ * 0.6; // the body rides over the standing foot
    torso.rotation.set(0, 0, 0);
    torso.rotation.order = 'YXZ';
    torso.rotation.y = aim - hd + this.yawKick * T.recoil;
    torso.rotation.x = this.lean - this.pitchKick * T.recoil + this.flP * T.flinch + off * 0.5 - emo * 0.16 + low * 0.06;
    torso.rotation.z = this.roll + this.flR * T.flinch + low * 0.07;
    if (this.walker) { torso.rotation.z += this.walker.rock * 0.55; torso.rotation.x += this.walker.pitch * 0.4; } // the hull rides the gait: a waddle rocks it, a gallop and a stomp pitch it
    if (this.arc) { this.arc.rotation.x = -torso.rotation.x; this.arc.rotation.z = -torso.rotation.z; this.arc.position.y = -(L.hipY + bob) + 0.07; }
    { const ck = this.coreK || 1; this.core.group.scale.set(ck * (1 + br * 0.012), ck * (1 + br * 0.008), ck * (1 + br * 0.014));
      if (this.sleeper && this.cozy) { if (!this._fitDone) this._fitBody(); if (this.bodyFit) this.bodyFit.scale.setScalar(ck / (this.coreBase || 1)); } } // a guest filling up: what it wears swells with it
    // market frames bounce along and waggle their heads
    const hop = this.cozy ? Math.abs(Math.sin(this.gait)) * 0.09 * Math.min(1, speed * 0.2) + emo * 0.12 : 0;
    if (this.cozy && Math.random() < dt * 0.5 * idle) { this.svx += (Math.random() - 0.5) * 5; this.svz += (Math.random() - 0.5) * 5; }
    torso.position.y += hop; this.wag = this.cozy ? Math.sin(this.gait) * 0.07 * Math.min(1, speed * 0.2) + Math.sin(this.time * 1.3) * 0.03 * idle : 0;
    if (L.kind === 'hover') { L.hover.float.rotation.x = this.lean * 0.6 + (s.skate ? 0.16 : 0); L.hover.float.rotation.z = this.roll * 0.6 + (this.vehR || 0); }

    // ---- arms ----
    this.fireT += dt;
    const alert = s.alert || this.fireT < 1.6;
    this.over = damp(this.over, s.overheat ? 1 : 0, 6, dt);
    this.heatK = damp(this.heatK, s.heat || 0, 5, dt);
    { const wu = this.mat.userData && this.mat.userData.war; if (wu && wu.value.x) { wu.value.z = Math.min(1, Math.max(this.heatK, this.over)); wu.value.w = this.root.position.y; } } // painted slits and grilles glow with heat; mud stays at the feet
    const R = T.recoil;
    for (const a of this.arms) {
      a.kick = damp(a.kick, 0, 13, dt);
      a.jolt = damp(a.jolt, 0, 10, dt);
      a.swing = Math.max(0, a.swing - dt * 3.4);
      a.cock = damp(a.cock || 0, a._cockTo || 0, 14, dt);
      a.ready = damp(a.ready, alert ? 1 : 0, alert ? 14 : 3, dt);
      const melee = a.swing > 0 ? Math.sin((1 - a.swing) * Math.PI) : 0;
      const wind = a.swing > 0.78 ? (a.swing - 0.78) / 0.22 : 0;                       // the arm goes up and back before it comes round
      const st = a.swStyle || 'slash', sd = a.swDir || 1, ck = a.cock || 0;
      const thrust = st === 'thrust', slam = st === 'slam';
      a.vent = damp(a.vent || 0, s.venting ? 1 : 0, 8, dt);                               // venting: arms out and down, shaking off the heat
      a.coolT = Math.max(0, (a.coolT || 0) - dt); if (!a.coolT && this.fireT > 0.55 && this.fireT < 0.7 && (a.hot || 0) > 0.5) a.coolT = 0.7;
      const cool = a.coolT > 0 ? Math.sin((1 - a.coolT / 0.7) * Math.PI) : 0;            // after a long burst the muzzle tips up to clear
      const shake = a.vent * Math.sin(this.time * 38 + a.side) * 0.03;
      if (a._py === undefined) a._py = a.pivot.position.y;
      a.pivot.position.y = a._py + a.kick * 0.035 * R - a.vent * 0.03 + (slam ? ck * 0.08 + wind * 0.08 - melee * 0.05 : 0);
      a.pivot.rotation.z = a.side * a.vent * 0.14;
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
      const yawM = thrust ? melee * 0.18 - ck * 0.14 : slam ? melee * 0.22 : sd * (melee * 1.48 - (a.swing > 0 ? 0.46 * a.swing : 0));
      a.pivot.rotation.y = -a.side * (a.conv + yawM);
      a.pivot.position.x = a.baseX + a.side * a.kick * 0.04 * R;
      const mUx = thrust ? -melee * 0.62 + wind * 0.32 + ck * 0.36 : slam ? melee * 0.78 - wind * 1.05 - ck * 0.95 : -melee * 0.5 - wind * 0.45;
      const mEx = thrust ? melee * 0.48 - ck * 0.42 : slam ? melee * 0.25 - ck * 0.28 : 0;
      const mPz = thrust ? melee * 0.38 - wind * 0.2 - ck * 0.28 : slam ? melee * 0.14 : 0;
      if (l) {
        const walk = Math.sin(this.gait + (a.side > 0 ? 0 : Math.PI)) * Math.min(1, speed * 0.14) * (s.sprint ? 0.54 : 0.42) * (1 - a.ready * 0.75) * T.armSwing;
        let ux = walk + a.kick * 0.3 * R + this.over * 0.12 + mUx - emo * 0.5 + off * 0.1 + sag * 0.12 + Math.max(0, this.dip) * 0.5 + a.vent * 0.16 + shake;
        let ex = -ux + (1 - a.ready) * 0.26 + a.pitch - a.kick * 0.34 * R + mEx + this.over * 0.75 + off * 0.85 + sag * 0.4 - emo * 0.35 + a.vent * 0.5 - cool * 0.32 * (1 - a.ready * 0.5);
        if (this.stw) { const fk = stowArmK(this, a.side > 0 ? 0 : 1); if (fk) { ux += (STOW.upper - ux) * fk; ex += (STOW.elbow - ex) * fk; } } // packed: the arm folds at the elbow (the strut below follows)
        a.upper.rotation.x = ux; a.elbow.rotation.x = ex;
        a.pivot.rotation.x = 0; a.pivot.position.z = -a.kick * 0.1 * R + mPz;
        // bicep strut from the shoulder to the forearm
        _a.set(l.x * 0.5, 0.08, -0.2);
        rotX(_c, 0, 0.05, l.zH * 0.42, ex); _c.x += l.x; _c.y += l.yE;
        rotX(_c, _c.x, _c.y, _c.z, ux);
        if (a.strut) setStrut(a.strut, _a, _c);
      } else {
        a.pivot.rotation.x = -a.kick * 0.26 * R + (1 - a.ready) * 0.25 + a.pitch + this.over * 0.5 + off * 0.6 + sag * 0.3 + a.vent * 0.4 + shake - cool * 0.25 + mUx * 0.85;
        a.pivot.position.z = -a.kick * 0.24 * R + mPz;
      }
      // the pauldron is a loose plate: it lifts as heat builds, rattles while venting, and jolts when struck
      a.pauld.rotation.z = a.side * (this.heatK * 0.2 + a.jolt * 0.3 + (s.venting ? Math.sin(this.time * 41) * 0.05 : 0));
      a.pauld.position.y = clamp(this.swy * 0.3, -0.06, 0.06);
      a.weapon.group.position.z = -a.kick * 0.14 * R + (thrust ? melee * 0.22 - ck * 0.12 : 0); // the weapon slides in the hand
      { // the wrist: steadies the weapon against the arm's swing, flicks with recoil, snaps through a swing, hangs limp when shut down
        const sw = l ? Math.sin(this.gait + (a.side > 0 ? 0 : Math.PI)) * Math.min(1, speed * 0.14) * (1 - a.ready * 0.75) * T.armSwing : 0, wk = l ? 1 : 0.5;
        const wt = clamp((-a.kick * 0.22 * R - (1 - a.ready) * 0.16 - sw * 0.4 + this.over * 0.28 + off * 0.4 + a.vent * 0.22 - wind * 0.45 + melee * 0.4 + cool * 0.2) * wk, -0.6, 0.6);
        a.wr = damp(a.wr || 0, wt, 20, dt); a.wz = damp(a.wz || 0, clamp(a.side * ((1 - a.ready) * 0.1 + a.vent * 0.28 + sag * 0.3) + shake * 2, -0.5, 0.5) * wk, 12, dt);
        a.hand.rotation.x = a.wr; a.hand.rotation.z = a.wz;
      }
      if (a.weapon.spin) { a.weapon.spin.rotation.z += (a.spinV + (a.weapon.idleSpin || 0) * (1 + a.swing * 2)) * dt; a.spinV = damp(a.spinV, 0, 2.5, dt); }
    }

    // ---- head on its own neck: leads the turn, glances at threats, nods, snaps toward hits ----
    const turn = this._pAim === undefined ? 0 : angDiff(this._pAim, aim) / Math.max(dt, 1e-4);
    this._pAim = aim;
    {
      this.headKickY = damp(this.headKickY, 0, 7, dt);
      this.lkT = (this.lkT || 0) - dt;
      if (this.lkT <= 0) { this.lkT = 1.6 + Math.random() * 3.6; this.lkY = alert || speed > 1 ? 0 : (Math.random() - 0.5) * 0.95; }
      let yt = clamp(turn * 0.07 * T.headLead, -0.55, 0.55) + Math.sin(this.time * 0.5) * 0.05 * idle * T.fidget + (alert ? 0 : (this.lkY || 0) * idle * T.fidget);
      if (s.look !== undefined) yt += clamp(angDiff(aim, s.look), -0.8, 0.8) * 0.6;
      this.headYaw = damp(this.headYaw, (yt + this.headKickY) * this.power, this.feel ? this.feel.head : 10, dt);
      // the eye leads the head: toward the side the head is turning to, further toward a watched threat, and down at a close target.
      // (It was driven by the head's lag alone, a twentieth of the lens at most: the glint never visibly moved.)
      if (this.sensor) aimGlint(this.sensor, (this.headYaw - yt) - this.headYaw * 0.8 - (s.look !== undefined ? clamp(angDiff(aim, s.look), -0.8, 0.8) * 0.4 : 0), this.headP - (this.arms[0].pitch || 0) * 1.5);
      this.head.group.rotation.set(this.headP + off * 0.45 - emo * 0.42 + br * 0.012 + low * 0.08, this.headYaw, -this.roll * 0.5 + this.flR * 0.4 + (this.wag || 0));
      if (this.cozy) torso.rotation.z += (this.wag || 0) * 0.7;
    }

    // ---- back units ----
    for (const u of this.backs) {
      u.k = damp(u.k, 0, 6, dt); u.pop = damp(u.pop, 0, 7, dt);
      u.elevT = (u.elevT || 0) - dt; u.elev = damp(u.elev || 0, u.elevT > 0 ? 1 : 0, u.elevT > 0 ? 16 : 5, dt); // racks and tubes rise before they fire, then settle
      if (u.scan === undefined) u.scan = /radar|dish|sentr|drone|repair|income|decoy|wing|swarm|jam|scan/i.test((u.kind || '') + (u.id || '')) ? 1 : 0;
      const sc = u.scan ? Math.sin(this.time * 0.9 + u.base[0] * 3) * 0.32 * (1 - u.elev) * this.power : 0;                  // dishes and docks keep turning
      let gx = 0, gz = 0;
      if (u.kind === 'boost') { const k = s.skate ? 1 : 0.3; gx = clamp(-vlz * 0.03, -0.4, 0.4) * k; gz = clamp(vlx * 0.04, -0.4, 0.4) * k; }
      u.group.rotation.set(-u.k * 0.3 - u.elev * 0.26 + gx + off * 0.2, u.yaw + sc, gz);
      u.group.position.set(u.base[0], u.base[1] + clamp(this.swy * 0.25, -0.05, 0.05) + u.elev * 0.06, u.base[2] - u.k * 0.1);
      u.group.scale.setScalar(u.sc * (1 + u.pop * 0.14));
      if (u.movers.length) { const bs = this._bst || (this._bst = {}); bs.time = this.time; bs.dt = dt; bs.skate = !!s.skate; bs.speed = speed; bs.heat = this.heatK; bs.venting = !!s.venting; bs.power = this.power; backDrive(u, bs); } // doors, pistons, fins, louvres, dishes and bellows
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
    if (this.mouths && this.mouths.length) { const mo = Math.max(emo, Math.min(1, this.sq * 6), this.arms[0].kick > 0.3 || this.arms[1].kick > 0.3 ? 0.3 : 0); this.mouthK = damp(this.mouthK || 0, mo, 18, dt); for (const mm of this.mouths) mm.scale.y = 1 + this.mouthK * 4.5; }
    if (this.head.spin) this.head.spin.rotation.y += dt * (2.2 + (alert ? 1.8 : 0)) * this.power;
    if (this.head.visor) { const vt = alert ? -0.18 : 0.24 * (1 - this.power) + (this.over || 0) * -0.32 - emo * 0.26; this.head.visor.rotation.x = damp(this.head.visor.rotation.x || 0, vt, 12, dt); }
    if (this.head.jaw) { const jt = (this.mouthK || 0) * 0.38 + (this.over || 0) * 0.28 + off * 0.2; this.head.jaw.rotation.x = damp(this.head.jaw.rotation.x || 0, jt, 16, dt); }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 7);
      if (this.mat.emissive) this.mat.emissive.setScalar(this.flash * 0.5);
    }
    if (this.anim) this.anim.update(dt, s, speed, hr, emo);
    if (this.useTiers && !(this.stw && (this.stw.legs > 0 || this.stw.arms[0] > 0 || this.stw.dorm)) && this.anim && (this.anim.idleT > 2.5 || (this._il && this._il.k > 0)) && this.power > 0.9) idleLife(this, dt); // the player's frame, left alone (stow.js)
    if (this.flr || this.stwRelax || this.hurt > STOW.droop || this._lost) poseExtras(this, dt); // ability flare, a dormant frame waking, damage droop
    if ((off > 0.02 || this.hurt > 0.5) && !this.stw) this._armsOffFloor(gy); // a hanging arm keeps its weapon out of the ground
    if (this.tail || this.mantle) tmTick(this, dt, s); // tail sway and counter-swing, wings, crests
    if (this.flairG) flairTick(this, dt, s); // pinwheel spin, lantern/kettle swing, windsock stream
    if (this.hatG) hatTick(this, dt, s); // kinetic hats: propellers, wobble towers, sloshing bowls, visors, claws
    if (this.stw) stowApply(this); // packed form and unfold, laid over the finished pose
    root.updateMatrixWorld();
  }

  // Shut down or badly hurt, an arm hangs: a long weapon (a blade, a lance, a rail) used to go straight through the floor.
  // The elbow gives only as far as the tip has room for (a.reach: the weapon's far end in the hand's frame, measured in anim.js).
  _armsOffFloor(y) {
    for (const a of this.arms) {
      const J = a.limb ? a.elbow : a.pivot; if (!J || !a.muzzle) continue; a.hand.updateWorldMatrix(true, false);
      _c.set(a.muzzle.x, a.muzzle.y, a.reach ?? a.muzzle.z).applyMatrix4(a.hand.matrixWorld); _a.setFromMatrixPosition(J.matrixWorld);
      const d = _a.distanceTo(_c), room = _a.y - y - 0.12 * this.scale;
      if (d > 1e-3 && _a.y - _c.y > room) J.rotation.x -= Math.acos(clamp(room / d, -1, 1)) - Math.acos(clamp((_a.y - _c.y) / d, -1, 1));
    }
  }

  kick(side, amt = 1) {
    const a = this.arms[side > 0 ? 0 : 1];
    amt *= (this.feel ? this.feel.recoil : 1);
    a.kick = Math.min(1.6, a.kick + amt);
    a.jolt = Math.min(1, a.jolt + amt * 0.25);
    this.fireT = 0;
    if (this.anim) this.anim.shot(a, amt);
    this.yawKick = clamp(this.yawKick + side * amt * 0.045, -0.2, 0.2); // the firing shoulder is shoved back
    this.pitchKick = Math.min(0.12, this.pitchKick + amt * 0.025);
    if (amt >= 0.9) this.dipV += amt * 0.55 * TUNE.crouch; // heavy shots make the frame brace
    this.svx -= Math.sin(this.aim) * amt * 0.9; this.svz -= Math.cos(this.aim) * amt * 0.9;
  }
  // 0 = pristine, then scorched/cracked below 60% and holed below 30%.
  setDamage(frac) { this.hurt = 1 - frac; if (this.wear) { this.wear[0].visible = frac < 0.75; this.wear[1].visible = frac < 0.4; } const u = this.mat.userData.damage; if (u) u.value = frac < 0.25 ? (Theme.idx ? 1 : 0.55) : frac < 0.5 ? (Theme.idx ? 0.66 : 0.42) : frac < 0.75 ? 0.3 : 0; if (this.hostile) stripMech(this, frac < 0.25 ? 3 : frac < 0.5 ? 2 : frac < 0.75 ? 1 : 0); } // three steps, matching the damage marks at 75 / 50 / 25% // no holes in the market: frames just look frazzled
  // A break (enemies.js _worn): the pieces that come off at mark n are thrown as debris from where they were (bake.js showStrip does it once the frame is shown at that mark).
  shed(n, fx) { this._shedTo = n; this._shedFx = fx; }
  // Everything fitted to the body's surface (trims, marks, apron, rank dress) and not moved by the rig goes under one node at
  // the body's centre, so it grows with the body when a market guest fills up. Must run before the frame is baked.
  _fitBody() {
    this._fitDone = true; const torso = this.torso, cg = this.core && this.core.group; if (!torso || !cg || cg.parent !== torso) return;
    const keep = tracked(this), g = new THREE.Group(); g.position.copy(cg.position);
    for (const c of [...torso.children]) {
      if (keep.has(c) || /** @type {any} */ (c).isLight) continue;
      let held = false; c.traverse((o) => { if (keep.has(o)) held = true; }); if (held) continue;
      g.add(c); c.position.sub(g.position);
    }
    if (g.children.length) { torso.add(g); this.bodyFit = g; }
  }
  // Market guests: a stack of plates over the head that grows as they fill up.
  addFullness() {
    const g = (this.fullG = new THREE.Group()); this.fullDots = [];
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(PLATE_GEO, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe6c0 : 0xfffbe8, toneMapped: false })); m.layers.set(1); m.position.y = i * 0.11; m.visible = false; g.add(m); this.fullDots.push(m); }
    g.position.y = this.height + 0.7; this.root.add(g);
  }
  setFullness(f) { if (!this.fullDots || !this.fullG) return; const n = Math.ceil(f * 5 - 0.001); for (let i = 0; i < 5; i++) this.fullDots[i].visible = i < n; this.fullG.rotation.y += 0.02; }
  // A faint arc on the ground behind a hostile frame: shots into it deal bonus damage.
  addRearArc() {
    const g = new THREE.RingGeometry(1.5, 1.85, 14, 1, Math.PI / 2 - 0.98, 1.96).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: Theme.idx ? 0xff4a3a : 0xffffff, transparent: true, opacity: Theme.idx ? 0.34 : 0.3, depthWrite: false }));
    m.layers.set(1); m.position.y = -this.legs.hipY + 0.07;
    this.torso.add(m); this.arc = m;
  }
  swing(side, style = 'slash', dir = 1) {
    const a = this.arms[side > 0 ? 0 : 1];
    a.swing = 1; a.swStyle = style; a.swDir = dir; a._cockTo = 0; a.cock = 0;
    if (style === 'slam') this.dipV += 1.4;
    this.fireT = 0;
  }
  cock(side, style = 'thrust', k = 0) { const a = this.arms[side > 0 ? 0 : 1]; a._cockTo = k; a.swStyle = style; }
  spin(side, v) { this.arms[side > 0 ? 0 : 1].spinV = v; }
  backFire(amt = 1, side = 0) { const u = this.backs[side] || this.backs[0]; u.k = Math.min(1.4, u.k + amt); u.elevT = Math.max(u.elevT || 0, 0.45); this.dipV += 0.4 * amt; } // racks tilt and recoil
  backAct(side = 0) { const u = this.backs[side] || this.backs[0]; u.pop = 1; u.elevT = 0.75; }                                                              // a unit opens up as it triggers
  emote(kind = 'roar', t = 0.7) { this.emoT = t; this.sq = Math.min(0.2, this.sq + 0.05); }
  // signature moves and held poses (see anim.js): a win dance, an idle flourish, a named pose, a grin
  victory(dur) { if (this.anim) this.anim.victory(dur); this.emote('roar', 0.5); }
  idleFlourish(dur) { if (this.anim) this.anim.idleFlourish(dur); }
  pose(name, hold) { if (this.anim) this.anim.pose(name, hold); }
  joy(t) { if (this.anim) this.anim.joyful(t); }
  play(move, dur) { if (this.anim) this.anim.play(move, dur); }
  // Market: a sleeper whose frame has stopped wakes up. A long yawn and a stretch, then it sits down where it stood.
  // Drive it with wakeTick(dt) until that returns true, then dispose.
  wakeSit(dur = 1.9) { this._wake = { t: 0, dur }; this.sitK = 0; this.hurt = 0; this.off = false; /* (nobody tests it against the picture from here on: it runs every frame) */ if (this.anim) { this.anim.play('wakesit', dur * 1.25); this.anim.yawn = 1; this.anim.sleepy = 0.6; this.anim.grimT = 0; } }
  wakeTick(dt, s) {
    const w = this._wake; if (!w) return true;
    w.t += dt; const p = w.t / w.dur;
    this.sitK = smooth(clamp((p - 0.34) / 0.3, 0, 1));
    this.update(dt, s);
    if (this._lag) return p >= 1; // the rig rested this frame (off screen): the lean and the shrink below are made on a fresh pose only
    if (this.sitK > 0) { // settle back onto its seat: lean back, chin up, and a soft bump as it lands
      const k = this.sitK; this.torso.rotation.x -= k * 0.26;
      if (!w.thud && k > 0.92) { w.thud = 1; this.sq = Math.min(0.24, (this.sq || 0) + 0.16); }
    }
    if (p > 0.86) { const k = Math.max(0.02, 1 - (p - 0.86) / 0.14); this.root.scale.multiplyScalar(k); } // off home: gone in a blink
    return p >= 1;
  }
  boot() { this.power = 0; this.powerTo = 1; }   // unfold, open eyes, raise weapons
  slump(to = 0.3) { this.powerTo = to; }         // stand down

  muzzle(side, out) {
    const a = this.arms[side > 0 ? 0 : 1];
    a.hand.localToWorld(out.copy(a.muzzle));
    if (this._lag) { const p = this.root.position; out.x += this._hx - p.x; out.y += this._hy - p.y; out.z += this._hz - p.z; } // a resting rig (far, or off screen) stands where it did a few frames ago: the shot leaves from where the frame is now
    return out;
  }
  backPort(i, out, side = -1) {
    const u = side >= 0 && this.backs[side] && this.backs[side].unit.ports ? this.backs[side].unit : this.backs[0].unit.ports ? this.backs[0].unit : this.backs[1].unit;
    const p = u.ports;
    if (!p) { out.set(0, 1.2, -0.4); return this.torso.localToWorld(out); }
    out.set(...p[i % p.length]);
    return u.group.localToWorld(out);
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
    { // stagger: the hips are knocked the way the hit was travelling (in the legs' frame), and the feet catch up
      const sh = Math.sin(this.heading), ch = Math.cos(this.heading), w = clamp(1.25 - ((this.stats && this.stats.weight) || 600) / 1600, 0.35, 1.1);
      this.stVX = (this.stVX || 0) + (dx * ch - dz * sh) * 2.6 * k * w; this.stVZ = (this.stVZ || 0) + (dx * sh + dz * ch) * 2.6 * k * w;
    }
    if (this.anim) this.anim.hurt(k);
    this.headKickY = clamp(this.headKickY - side * 0.7 * k, -0.7, 0.7); // the head snaps toward where it came from
    this.headV -= 2.2 * k;
    for (const a of this.arms) a.jolt = Math.min(1, a.jolt + k * (a.side * side < 0 ? 1 : 0.4));
    this.svx += dx * 3 * k; this.svz += dz * 3 * k;
  }

  // Break into real pieces (head, shell, arms, legs) and hand them to the wreckage system.
  shatter(game, dx = 0, dz = 0) {
    if (this._skin) unskinMech(this); this._skinOff = true; // the pieces leave as real meshes
    // staged: the arms, head and packs go slack and drop away first, the body pitches over and bursts, the legs fold last
    const stages = [[this.arms[0].pivot, this.arms[1].pivot, ...this.backs.map((u) => u.group)], [this.head.group, this.core.group], [this.legs.group]].map((st) => st.filter((p) => p && p.parent));
    const mat = this.mat;
    if (mat.userData.damage) mat.userData.damage.value = 1;
    this.root.updateMatrixWorld(true);
    const cx = this.root.position.x, cz = this.root.position.z, rootRef = this.root, blob = this.blob;
    let left = stages.reduce((n, st) => n + st.length, 0);
    const later = game.fx && game.fx.later && !this._now ? (t, fn) => game.fx.later(t, fn) : (t, fn) => fn();
    const finish = () => { if (rootRef.parent) rootRef.parent.remove(rootRef); rootRef.traverse((/** @type {any} */ o) => { if (o.geometry && o !== blob) o.geometry.dispose(); }); };
    // the body sags over the hit while the limbs fall away
    { const sh = Math.sin(this.aim), ch = Math.cos(this.aim); this.torso.rotation.x += 0.22 + (dx * sh + dz * ch) * 0.2; this.torso.rotation.z += (dx * ch - dz * sh) * -0.25; this.torso.position.y -= 0.14; if (blob) blob.visible = false; }
    if (!left) { finish(); return; }
    stages.forEach((pieces, si) => later(si * 0.13, () => {
    const slack = si === 0, lastStage = si === stages.length - 1;
    for (const p of pieces) {
      if (!p.parent) { left--; continue; }
      game.scene.attach(p);
      const ox = p.position.x - cx, oz = p.position.z - cz, l = Math.hypot(ox, oz) || 1;
      const legs = p === this.legs.group;
      game.wrecks.add(p, {
        vx: ((ox / l) * (2 + Math.random() * 4) + dx * 5 + (Math.random() - 0.5) * 3) * (slack ? 0.55 : 1), vz: ((oz / l) * (2 + Math.random() * 4) + dz * 5 + (Math.random() - 0.5) * 3) * (slack ? 0.55 : 1),
        vy: legs ? 2 + Math.random() * 2 : slack ? 2.5 + Math.random() * 2.5 : 6 + Math.random() * 6, floor: legs ? 0.02 : 0.2 + Math.random() * 0.3,
        done: () => { if (--left <= 0) mat.dispose(); },
      });
    }
    if (lastStage) finish();
    }));
  }

  dispose() {
    if (this._skin && this._skin.skeleton) this._skin.skeleton.dispose(); // the bone texture is not reached by the geometry sweep
    this.root.traverse((/** @type {any} */ o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); if (o.geometry && o !== this.blob) o.geometry.dispose(); });
    this.mat.dispose();
    if (this.root.parent) this.root.parent.remove(this.root);
  }
}
