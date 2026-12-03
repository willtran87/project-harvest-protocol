// @ts-check
// Stow and deploy.
// A frame's packed form is a pose laid over the rig after everything else has run: legs folded under, arms raised
// alongside the head, weapons drawn back in the hand, head retracted, back units closed. Each of those is a channel
// from 0 (deployed) to 1 (stowed), so an unfold is a timed sequence of channels going to zero. With no stow state
// the rig is not touched at all: a deployed frame is exactly the ordinary frame.
// Used by arrivals (game/drops.js); the per-arm weapon channel is there for stowing weapons in play as well.
import * as THREE from 'three';
import { report } from '../core/report.js';
import { clamp } from '../core/util.js';
import { Theme } from '../core/theme.js';

export const STOW = {
  armUp: -1.22,   // shoulder pitch of a stowed arm (negative is up)
  crouch: 0.7,    // how far the hips drop onto folded legs (the same seat the rig uses to sit)
  slide: 0.2,     // a stowed weapon is drawn back this far in the hand
  runout: 0.34,   // packed for a drop it is drawn back further, and runs out along its slide bed as it locks
  tuck: 0.3,      // gear-up: with the hull hoisted, feet are drawn up under it by this share of the hip height
  head: 0.26,    // the head sinks this far toward the hull, at most
  nod: 0.5,       // and bows
  back: 0.3,      // back units draw in by this share
  vulnerable: 1.5, // (name kept) flags a frame as unfolding (drops.js sets it): an ordinary hostile is protected meanwhile (game/arrival.js); a boss takes this factor
  upper: 0.12,    // a jointed arm folds instead of swinging whole: the upper arm hangs,
  elbow: -1.28,   // the forearm folds up against it,
  wrist: -0.3,    // and the wrist tucks the weapon in
  idle: 3.2,      // seconds without firing before the weapons draw back in the hand (in play)
  flare: 0.55,    // seconds a signature ability holds the frame reconfigured
  droop: 0.55,    // damage share past which a frame starts to hang its head and list
  shed: [0.62, 0.82], // damage shares at which the first and second shoulder plates come away
};

// Idle life: a frame left alone shifts its weight, vents, looks one way then the other and settles again.
export function idleLife(mech, dt) {
  const I = mech._il || (mech._il = { t: 0, next: 2.5 + Math.random() * 2.5, k: 0, dir: 1 });
  if (I.k <= 0) { I.t += dt; if (I.t < I.next) return; I.k = 1; I.t = 0; I.next = 4.5 + Math.random() * 5; I.dir = Math.random() < 0.5 ? -1 : 1; mech.dipV = (mech.dipV || 0) + 1.1; try { mech.backAct(0); mech.backAct(1); } catch (e) { report('stow:idleBackAct', e); /* no pack */ } }
  I.k = Math.max(0, I.k - dt / 2.4);
  const u = 1 - I.k, scan = Math.sin(u * Math.PI * 2) * Math.sin(u * Math.PI); // out one way, back through centre, a shorter look the other way
  mech.head.group.rotation.y += I.dir * 0.6 * scan; mech.head.group.rotation.x -= 0.08 * Math.sin(u * Math.PI);
  mech.torso.rotation.z += I.dir * 0.04 * Math.sin(u * Math.PI);
  for (const a of mech.arms) a.pauld.rotation.z += a.side * 0.22 * Math.sin(Math.min(1, u * 4) * Math.PI); // the shoulder plates lift as it vents
}

// How far arm i is folded (0 deployed, 1 stowed; below zero is the overshoot as it locks). The rig reads this for jointed arms.
export function stowArmK(mech, i) { const S = mech.stw; if (!S) return 0; const k = S.arms[i]; return k < 0 ? k : ease(Math.min(1, k)); }

const _box = new THREE.Box3(), MEASURED = new Map();
const ease = (k) => k * k * (3 - 2 * k);
const back = (u) => { const c = 1.9; const v = u - 1; return 1 + (c + 1) * v * v * v + c * v * v; }; // overshoot, then lock

// Stow state for a frame; k sets every channel.
export function stowState(mech, k = 1) {
  let S = mech.stw;
  // the measurements below depend only on the parts fitted: a wave of the same hostile measures once
  const lo = mech.loadout || {}, key = !S && [lo.core, lo.head, lo.arms, lo.legs, lo.wl, lo.wr, lo.sl, lo.sr, mech.scale, mech.sleeper ? 1 : 0, Theme.idx].join('|'), hit = key && MEASURED.get(key);
  if (hit) { S = mech.stw = { legs: k, arms: [k, k], weap: [k, k], head: k, back: k, tail: k, lift: 0, _hy: 0, splay: hit.splay, drop: hit.drop, lm: hit.lm }; return S; }
  if (!S) {
    S = mech.stw = { legs: k, arms: [k, k], weap: [k, k], head: k, back: k, tail: k, lift: 0, _hy: 0, splay: 0.12, drop: 0, lm: STOW.crouch };
    // the hips only drop as far as the hull's clearance allows: a low-slung frame barely settles
    try { mech.root.updateMatrixWorld(true); const clear = (_box.setFromObject(mech.core.group).min.y - mech.root.matrixWorld.elements[13]) / (mech.root.scale.y || 1); S.lm = clamp((clear - 0.1) * 0.92, 0.02, STOW.crouch); } catch (e) { S.lm = 0.15; }
    // how far the raised arms must lean out to clear the head, measured once on the real parts (in the frame's own space,
    // wherever on the field it stands)
    try {
      const hb = boxIn(mech.head.group, mech.root), hw = Math.max(Math.abs(hb.min.x), Math.abs(hb.max.x));
      let sp = 0.16;
      for (const a of mech.arms) {
        const ab = boxIn(a.pivot, mech.root), aw = Math.max(Math.abs(ab.min.x), Math.abs(ab.max.x)), len = Math.max(0.6, ab.max.z);
        const need = hw + aw + 0.08 - Math.abs(a.baseX);
        if (need > 0) sp = Math.max(sp, Math.atan2(need, len * 0.55) + 0.06);
      }
      S.splay = clamp(sp, 0.16, 0.78);
      S.drop = clamp((hb.max.y - hb.min.y) * 0.3, 0.06, STOW.head);
    } catch (e) { S.drop = 0.14; }
    if (MEASURED.size > 400) {
      const oldest = MEASURED.keys().next().value;
      if (oldest !== undefined) MEASURED.delete(oldest);
    }
    MEASURED.set(key, { splay: S.splay, drop: S.drop, lm: S.lm });
  } else { S.legs = k; S.arms[0] = S.arms[1] = k; S.weap[0] = S.weap[1] = k; S.head = k; S.back = k; S.tail = k; S.rise = undefined; S.lift = 0; S.up = 0; }
  return S;
}

// Bounds of everything drawn under `o`, in the frame of `ref` (from each piece's own bounding box: cheap).
const _bm = new THREE.Matrix4(), _bi = new THREE.Matrix4(), _bb = new THREE.Box3();
function boxIn(o, ref) {
  const out = new THREE.Box3();
  o.updateWorldMatrix(true, true); ref.updateWorldMatrix(true, false); _bi.copy(ref.matrixWorld).invert();
  o.traverse((c) => {
    if (!c.isMesh || c.isSkinnedMesh || !c.geometry || !c.geometry.attributes.position || c.userData.hpGear) return;
    if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
    out.union(_bb.copy(c.geometry.boundingBox).applyMatrix4(_bm.multiplyMatrices(_bi, c.matrixWorld)));
  });
  if (out.isEmpty()) out.set(new THREE.Vector3(-0.1, -0.1, -0.1), new THREE.Vector3(0.1, 0.1, 0.1));
  return out;
}

// Back to the ordinary frame: undo what is laid over nodes the rig does not rewrite each frame.
export function stowClear(mech) {
  const S = mech.stw; if (!S) return;
  if (S._hy) { mech.head.group.position.y += S._hy; S._hy = 0; }
  const L = mech.legs;
  // Every value is put back only if it was captured and is a number: a restore of something never captured once wrote
  // `undefined` into the leg group's scale and height, and the NaN that followed blanked the whole skinned frame.
  const ok = Number.isFinite;
  if (S._ls !== undefined && L && L.group) {
    const lg = L.group;
    if (ok(S._ls)) lg.scale.x = S._ls; if (ok(S._lsy)) lg.scale.y = S._lsy; if (ok(S._lsz)) lg.scale.z = S._lsz;
    if (L.kind !== 'flyer' && ok(S._lgy)) lg.position.y = S._lgy;
    if (L.hover && ok(S._fx) && ok(S._fz)) { L.hover.float.scale.x = S._fx; L.hover.float.scale.z = S._fz; }
    if (L.ring && ok(S._ry)) L.ring.ring.scale.y = S._ry;
    if (S._rs && L.fly) L.fly.rotors.forEach((r, i) => { if (ok(S._rs[i])) { r.scale.x = S._rs[i]; r.scale.z = S._rs[i]; } });
    if (S._wz && L.wheel) L.wheel.nodes.forEach((w) => { w.rotation.z = 0; });
    if (S._sz && L.slither) L.slither.segs.forEach((s, i) => { if (ok(S._sz[i])) s.position.z = S._sz[i]; });
    if (S._wy && L.fly) L.fly.wings.forEach((w, i) => { if (ok(S._wy[i])) w.rotation.y = S._wy[i]; });
    if (L.ring && ok(S._rpy)) L.ring.ring.position.y = S._rpy;
    for (const v of [lg.scale, lg.position]) for (const k of ['x', 'y', 'z']) if (!ok(v[k])) { v[k] = v === lg.scale ? 1 : 0; report('stow:restore', new Error('leg group ' + (v === lg.scale ? 'scale.' : 'position.') + k + ' was not a number')); } // last line of defence
  }
  if (S.kit) kitOff(S);
  mech.stw = null;
}

// Stow one weapon (side 0 or 1) by k without packing the rest of the frame.
export function weaponStow(mech, side, k) {
  const S = mech.stw || stowState(mech, 0);
  S.weap[side] = k;
  if (k <= 0 && !S.legs && !S.head && !S.back && !S.tail && !S.arms[0] && !S.arms[1] && !S.weap[0] && !S.weap[1]) stowClear(mech);
}

// Laid over the rig at the end of Mech.update.
export function stowApply(mech) {
  const S = mech.stw;
  for (let i = 0; i < mech.arms.length; i++) {
    const a = mech.arms[i], k = S.arms[i];
    if (k) {
      const e = k < 0 ? k : ease(Math.min(1, k)), p = a.pivot; // below zero is the overshoot as the arm swings down and locks
      const jointed = !!(a.limb && a.upper && a.elbow); // the rig has already folded elbow and upper arm (Mech.update reads stowArmK), strut included
      if (!jointed) p.rotation.x += (STOW.armUp - p.rotation.x) * e;
      p.rotation.y += (a.side * (S.splay + (jointed ? 0.16 : 0)) - p.rotation.y) * e;
      p.rotation.z *= 1 - e;
      p.position.x += a.side * ((jointed ? 0.26 : 0.13) + Math.max(0, S.splay - 0.5) * 0.45) * Math.max(0, e); p.position.y += 0.05 * Math.max(0, e); // the shoulder slides out and up on its rail to clear the hull
      a.hand.rotation.x = a.hand.rotation.x * (1 - e) + (jointed ? STOW.wrist * e : 0); a.hand.rotation.z *= 1 - e;
    }
    const w = S.weap[i], sl = w > 0 ? (S.slide || STOW.slide) * ease(Math.min(1, w)) : 0;
    if (sl) a.weapon.group.position.z -= sl;
    a._stwZ = sl; // what is laid on the weapon right now, so a shot can take it off at once (weaponDeployNow)
  }
  { // head: sinks toward the hull and bows, eyes shut
    const k = ease(clamp(S.head, 0, 1)), hg = mech.head.group, d = S.drop * k;
    hg.position.y += S._hy - d; S._hy = d;
    hg.rotation.x += STOW.nod * k; hg.rotation.y *= 1 - k;
    if (k > 0.02 && mech.eyes) for (const ey of mech.eyes) ey.pupil.scale.y *= 1 - Math.min(1, k * 1.6);
  }
  if (S.back > 0) { const k = ease(Math.min(1, S.back)); for (const u of mech.backs) { u.group.scale.multiplyScalar(1 - STOW.back * k); u.group.rotation.y += (u.yaw - u.group.rotation.y) * k; } }
  { // the whole frame sits squat and wide while its hips are down, and stands up to its full height on the rise
    const rk = clamp(S.rise === undefined ? S.legs : S.rise, 0, 1);
    if (rk > 0) { const e = ease(rk), rs = mech.root.scale; rs.x *= 1 + 0.08 * e; rs.z *= 1 + 0.08 * e; rs.y *= 1 - 0.17 * e; }
    // hoisted: the pod's jacks hold the whole frame up clear of the floor while the legs come out under it (drops.js sets how far)
    if (S.lift > 0 && S.hoist) { const up = S.hoist * S.lift; mech.root.position.y += up * (mech.scale || 1); if (mech.blob) mech.blob.position.y -= up; }
  }
  // legs that are not walking legs fold by kind (walking legs draw their feet in and up under the hips: Walker.tuck in mech.js).
  // Each unfolds in two moves, down and then out; below zero the channel overshoots, so the gear swings out past its track before it settles.
  const L = mech.legs;
  if (L && !mech.walker && L.group && (S.legs || S._ls !== undefined)) {
    const lk = clamp(S.legs, -0.35, 1), e = lk < 0 ? lk * 2.2 : ease(lk), lg = L.group, c = Math.max(0, e), o = Math.max(0, -e);
    const down = clamp((c - 0.45) / 0.55, 0, 1), out = Math.min(1, c / 0.45), rk = clamp(S.rise === undefined ? S.legs : S.rise, 0, 1); // unfolding, `down` runs out first and `out` second
    // the leg group's own scale and height, captured together the first time anything is laid on it (stowClear puts all four back)
    if (S._ls === undefined || S._lsy === undefined || S._lsz === undefined || S._lgy === undefined) { S._ls = lg.scale.x || 1; S._lsy = lg.scale.y || 1; S._lsz = lg.scale.z || 1; S._lgy = lg.position.y || 0; }
    if (!Number.isFinite(S.lm)) S.lm = 0.15;
    if (L.kind === 'hover' && L.hover) { // the skirt lies deflated and drawn in under the hull; it fills, bulges past its width and settles
      const fl = L.hover.float; if (S._fy === undefined) { S._fy = 1; S._fx = fl.scale.x; S._fz = fl.scale.z; }
      const w = 1 - 0.4 * out + 0.5 * o; fl.scale.x = S._fx * w; fl.scale.z = S._fz * w; fl.scale.y *= 1 - 0.5 * down; fl.position.y -= 0.16 * c;
    } else if (L.kind === 'slither' && L.slither) { // coiled: the body is wound round its own base, and unwinds from the tail end with a whip
      const segs = L.slither.segs, n = segs.length;
      if (!S._sz) S._sz = segs.map((s) => s.position.z);
      for (let i = 0; i < n; i++) {
        const seg = segs[i], ci = ease(clamp(c * 1.5 - (n - 1 - i) / n * 0.5, 0, 1)), a = Math.PI + (i + 1) * 0.92, r = 0.98 - i * 0.035;
        seg.position.x = seg.position.x * (1 - ci) + Math.sin(a) * r * ci + Math.sin(i * 1.3 + 0.6) * o * 1.1 * (i + 1) / n;
        seg.position.z = S._sz[i] * (1 - ci) + Math.cos(a) * r * ci;
        seg.rotation.y = seg.rotation.y * (1 - ci) + (a + Math.PI / 2 - Math.PI * 2 * Math.round((a + Math.PI / 2) / (Math.PI * 2))) * ci;
        if (ci > 0) seg.rotation.z *= 1 - ci;
      }
    } else if (L.kind === 'ring' && L.ring) { // the hoop lies collapsed to a flat band round the carriage, stabilisers splayed; it springs up past round and settles
      const R = L.ring; if (S._ry === undefined) { S._ry = R.ring.scale.y; S._rpy = R.ring.position.y; }
      R.ring.scale.y = S._ry * (1 - 0.66 * c + 0.3 * o); R.ring.position.y = S._rpy - R.r * 0.52 * c;
      lg.scale.x = S._ls * (1 + 0.14 * c);
      for (const p of R.stabs) p.rotation.z += (p.userData.side || 1) * 0.7 * c;
    } else if (L.kind === 'flyer' && L.fly) { // wings folded up flat against the hull, rotors stopped and drawn in; they snap out past level, then settle
      const F = L.fly; if (S._rs === undefined) { S._rs = F.rotors.map((r) => r.scale.x); S._wy = F.wings.map((w) => w.rotation.y); }
      F.wings.forEach((w, i) => { const s = w.userData.side || 1; w.rotation.z += s * 1.3 * e; w.rotation.y = S._wy[i] + s * -0.5 * c; });
      F.rotors.forEach((r, i) => { const k = S._rs[i] * (1 - 0.75 * c + 0.5 * o); r.scale.x = k; r.scale.z = k; });
      lg.scale.x = S._ls * (1 - 0.14 * c);
    } else { // tracks, wheels and carts: the running gear sits drawn up flat and narrow under a lowered hull; it comes down, then swings out to its track
      const q = Math.min(0.3 * (L.hipY || 1), S.lm * 0.45) * down, hy = L.hipY || 1;
      lg.scale.x = S._ls * (1 - 0.36 * out + 0.45 * o); lg.scale.z = S._lsz * (1 - 0.12 * out); lg.scale.y = S._lsy * (1 - q / hy);
      lg.position.y = S._lgy + q * (1 - rk); mech.torso.position.y -= q * rk;
      const W = L.wheel;
      if (W && W.nodes.length > 1) { // each wheel lies flat under the hull and swings down onto its tread
        if (!S._wz) S._wz = W.nodes.map((w) => Math.sign(w.position.x) || 1);
        W.nodes.forEach((w, i) => { w.rotation.z = S._wz[i] * 1.35 * out; });
      }
    }
  }
  if (S.kit) kitApply(mech, S);
}

// ---- unfold gear: the hardware that visibly works on a frame while it unfolds ---------------------------------
// A piston down each thigh, a locking collar and a ram at each shoulder, a slide bed under each weapon, a pair of shutters over
// the sunk head and an apron plate across the chest. Built when an unfold starts and taken off when it ends; the frame holds
// them (mech.stw.kit), and they are marked so the frame's merge and skin passes (bake.js) leave them alone.
const GEAR = {};
function gearParts() {
  if (GEAR.rod) return GEAR;
  GEAR.rod = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, -0.5, 0);   // from its origin down -y
  GEAR.collar = new THREE.TorusGeometry(1, 0.26, 5, 12).rotateY(Math.PI / 2); // round the shoulder axle
  GEAR.plate = new THREE.BoxGeometry(1, 1, 1);
  const L = (color, emissive) => new THREE.MeshLambertMaterial({ color, emissive });
  GEAR.mat = [{ rod: L(0xfff3d6, 0x5a4a30), plate: L(0xecc793, 0x30200c), bed: L(0xd9a066, 0x2a1a08) }, { rod: L(0xd6dde6, 0x5a6068), plate: L(0x4a5058, 0x101214), bed: L(0xaeb6c0, 0x383c42) }];
  return GEAR;
}
const _ka = new THREE.Vector3(), _kb = new THREE.Vector3(), _kd = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
function kitBuild(mech, S) {
  if (S.kit || !mech.torso || !mech.arms || !mech.head) return;
  const G = gearParts(), M = G.mat[Theme.idx ? 1 : 0];
  /** @type {any} */
  const K = S.kit = { nodes: [], lamp: new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false }), legs: [], arms: [], hatch: [], apron: null, spin: 0, t: mech.time || 0 };
  const tag = (o, parent) => { o.userData.hpGear = true; o.userData.hpSkin = true; parent.add(o); K.nodes.push(o); return o; };
  const put = (geo, mat, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = false; m.receiveShadow = false; return tag(m, parent); };
  try {
    if (mech.walker) for (const leg of mech.walker.legs) { // a piston down the front of each thigh
      if (!leg.upper || !leg.upper.parent) continue;
      const b = boxIn(leg.upper, leg.upper), r = clamp(leg.L1 * 0.09, 0.06, 0.14), rod = put(G.rod, M.rod, leg.upper);
      rod.position.set(0, -leg.L1 * 0.05, Math.max(Math.abs(b.max.z), Math.abs(b.min.z)) * 0.8 + r);
      K.legs.push({ rod, r, L: leg.L1, i: leg.i });
    }
    for (let i = 0; i < mech.arms.length; i++) {
      const a = mech.arms[i], par = a.pivot.parent; if (!par) continue;
      const pb = boxIn(a.pauld, a.pivot), R = clamp(Math.max(pb.max.y - pb.min.y, pb.max.z - pb.min.z) * 0.36, 0.2, 0.42);
      const collar = put(G.collar, K.lamp, a.pivot), ram = put(G.rod, M.rod, par);
      const wb = boxIn(a.weapon.group, a.weapon.group), bed = put(G.plate, M.bed, a.hand);
      K.arms.push({ a, i, collar, R, ram, bed, wx: (wb.max.x - wb.min.x) / 2 + 0.03, wy: wb.min.y, z0: wb.min.z, wl: Math.max(0.3, wb.max.z - wb.min.z), jointed: !!(a.limb && a.upper && a.elbow) });
    }
    { // shutters over the head: two plates hinged at its sides, meeting over the top
      const hg = mech.head.group, hp = hg.parent, hb = boxIn(hg, hg), sb = mech.head.sbox || hb, sx = hg.scale.x, sy = hg.scale.y, sz = hg.scale.z;
      const w = clamp(Math.max(Math.abs(sb.min.x), Math.abs(sb.max.x)) * sx + 0.06, 0.38, 0.78), d = clamp((sb.max.z - sb.min.z) * sz * 0.95, 0.34, 1.08), y = hg.position.y + (S._hy || 0) + clamp(sb.max.y * sy, 0.44, 1.02) - S.drop + 0.05, z = hg.position.z + clamp((sb.min.z + sb.max.z) * 0.5 * sz, -0.15, 0.36);
      if (hp) for (const s of [1, -1]) {
        const g = tag(new THREE.Group(), hp); g.position.set(hg.position.x + s * w, y, z);
        const p = put(G.plate, M.plate, g); p.scale.set(w, 0.05, d); p.position.x = -s * w / 2;
        const l = put(G.plate, K.lamp, g); l.scale.set(0.05, 0.06, d * 0.7); l.position.set(-s * (w - 0.04), 0.01, 0);
        K.hatch.push({ g, s });
      }
    }
    { // the apron: a plate across the chest, hinged along its foot
      const cg = mech.core.group, cb = boxIn(cg, cg), w = (cb.max.x - cb.min.x) * 0.52, h = (cb.max.y - cb.min.y) * 0.4;
      const g = tag(new THREE.Group(), cg); g.position.set((cb.min.x + cb.max.x) / 2, cb.min.y + (cb.max.y - cb.min.y) * 0.24, cb.max.z + 0.03);
      const p = put(G.plate, M.plate, g); p.scale.set(w, h, 0.05); p.position.y = h / 2;
      const l = put(G.plate, K.lamp, g); l.scale.set(w * 0.7, 0.06, 0.06); l.position.set(0, h * 0.8, 0.02);
      K.apron = { g };
    }
  } catch (e) { report('stow:kit', e); }
}
function kitOff(S) {
  const K = S.kit; if (!K) return; S.kit = null;
  for (const o of K.nodes) if (o.parent) o.parent.remove(o);
  K.lamp.dispose();
}
function kitApply(mech, S) {
  const K = S.kit, g = S.g || KIT_REST, dt = Math.min(0.05, Math.max(0, (mech.time || 0) - K.t)); K.t = mech.time || 0;
  K.lamp.color.setHex(S.lamp || 0xff3020);
  const n1 = K.legs.length - 1;
  for (const q of K.legs) { // the piston runs out as its leg unfolds
    const f = n1 > 0 ? q.i / n1 : 0, c = S.legs > 0 ? ease(clamp((S.legs - f * 0.45) / 0.55, 0, 1)) : 0;
    q.rod.scale.set(q.r, Math.max(0.001, q.L * (0.2 + 0.66 * (1 - c)) * g.leg), q.r);
  }
  for (const q of K.arms) {
    const a = q.a, ak = clamp(S.arms[q.i], 0, 1);
    // collar: wide and spinning while the arm is folded, closing down onto the shoulder and stopping as it locks
    K.spin += dt * 9 * ak; q.collar.rotation.x = K.spin * a.side; q.collar.scale.setScalar(Math.max(0.001, q.R * (1.1 + 0.4 * ak) * g.collar));
    // ram: from the hull behind the shoulder to the arm, so its length and angle change as the arm swings down
    const p = a.pivot;
    _ka.set(p.position.x * 0.62, p.position.y + 0.3, p.position.z - 0.3);
    if (q.jointed) { _kb.copy(a.elbow.position).applyEuler(a.upper.rotation).add(a.upper.position); } else _kb.set(0, 0.03, 0.4);
    _kb.applyEuler(p.rotation).add(p.position);
    _kd.subVectors(_kb, _ka); const len = _kd.length() || 1;
    q.ram.position.copy(_ka); q.ram.quaternion.setFromUnitVectors(DOWN, _kd.multiplyScalar(1 / len)); q.ram.scale.set(0.08, Math.max(0.001, len * g.ram), 0.08);
    // slide bed: fixed in the hand, under the weapon, which runs forward along it
    const bl = (q.wl * 0.55 + (S.slide || STOW.slide)) * g.rail;
    q.bed.scale.set(Math.min(0.3, q.wx * 1.3), 0.04, Math.max(0.001, bl)); q.bed.position.set(0, q.wy - 0.03, q.z0 - (S.slide || STOW.slide) + bl / 2);
    q.bed.visible = g.rail > 0.02;
  }
  for (const h of K.hatch) { h.g.rotation.z = -h.s * (g.hatch * 1.95 + g.hatchAway * 1.1); h.g.scale.setScalar(Math.max(0.001, 1 - g.hatchAway)); }
  if (K.apron) { K.apron.g.rotation.x = g.apron * 1.45; K.apron.g.scale.setScalar(Math.max(0.001, 1 - g.apronAway)); }
}
const KIT_REST = { leg: 1, collar: 1, ram: 1, rail: 1, hatch: 0, hatchAway: 0, apron: 0, apronAway: 0 };

// ---- weapons in play: drawn back when idle or on a long dash, out the instant they are needed ----------------
// Called every frame for the player's frame. `busy` is true while a trigger is held or a shot was just fired.
export function weaponIdle(mech, dt, busy, dashing) {
  const W = mech._wi || (mech._wi = { t: 0, k: 0 });
  if (busy) { W.t = 0; if (W.k > 0) weaponDeployNow(mech); return; }
  W.t += dt;
  const want = dashing > 0.35 || W.t > STOW.idle ? 1 : 0;
  if (!want && W.k <= 0) return;
  if (mech.stw && (mech.stw.legs > 0 || mech.stw.arms[0] > 0)) return; // packed or unfolding: the unfold owns the channels
  W.k = clamp(W.k + (want ? dt * 3.2 : -dt * 9), 0, 1);
  weaponStow(mech, 0, W.k); weaponStow(mech, 1, W.k);
}
// Take the stow off the weapons now, world matrices included: the muzzle is exactly the deployed muzzle for a shot fired this frame.
export function weaponDeployNow(mech) {
  const W = mech._wi; if (W) { W.k = 0; W.t = 0; }
  const S = mech.stw; if (!S || (S.weap[0] <= 0 && S.weap[1] <= 0)) return;
  if (S.legs > 0 || S.arms[0] > 0 || S.arms[1] > 0) return; // mid-unfold: not ours to cancel
  for (let i = 0; i < mech.arms.length; i++) { const a = mech.arms[i]; if (a._stwZ) { a.weapon.group.position.z += a._stwZ; a._stwZ = 0; a.weapon.group.updateMatrixWorld(true); } S.weap[i] = 0; }
  if (!S.head && !S.back && !S.tail) stowClear(mech);
}

// ---- small poses laid over the rig: ability flare, damage droop, a dormant frame waking ------------------------
// A signature ability reconfigures the frame for a moment. `kind` picks which parts move; every ability key maps to one.
const FLARES = ['vents', 'brace', 'spread', 'crest'];
export function flareKind(key) { let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0; return FLARES[h % FLARES.length]; }
export function abilityFlare(mech, key, T = STOW.flare) { mech.flr = { t: 0, T, kind: flareKind(String(key)) }; }
// A dormant frame (a sleeping garrison) holds a low-power pose; waking lets it go over a moment.
export function dormantPose(mech, on) {
  if (on) { if (mech.stw && mech.stw.dorm) return; const S = stowState(mech, 0); S.dorm = true; S.head = 0.9; S.back = 1; S.tail = 1; S.weap[0] = S.weap[1] = 1; S.arms[0] = S.arms[1] = 0.22; S.legs = 0.3; mech.stwRelax = 0; }
  else if (mech.stw && mech.stw.dorm) { mech.stw.dorm = false; mech.stwRelax = 1; }
}
// Hangar: a part just fitted starts drawn back on its mount and runs home (the caller plays the clamp and the lamp).
export function boltOn(mech, slot) {
  const S = stowState(mech, 0), s = String(slot || ''); S.dorm = false;
  if (/^w|^arms|^s[lr]/.test(s)) { const i = /r$/.test(s) ? 1 : 0, both = /^arms/.test(s); for (const k of both ? [0, 1] : [i]) { S.arms[k] = 0.75; S.weap[k] = 1; } }
  else if (/^head/.test(s)) S.head = 1;
  else if (/^legs/.test(s)) S.legs = 0.75;
  else if (/^tail|^mantle/.test(s)) S.tail = 1; // tails and mantles have a channel of their own
  else if (/^b/.test(s)) S.back = 1;
  else { S.legs = 0.4; S.head = 0.6; S.arms[0] = S.arms[1] = 0.4; S.back = 1; S.tail = 1; }
  mech.stwRelax = 1;
}
export function poseExtras(mech, dt) {
  if (mech.stwRelax && mech.stw) { // waking: every channel runs out, head last
    const S = mech.stw, r = dt * 3.4; let any = 0;
    S.legs = Math.max(0, S.legs - r); S.arms[0] = Math.max(0, S.arms[0] - r); S.arms[1] = Math.max(0, S.arms[1] - r * 0.8); S.weap[0] = Math.max(0, S.weap[0] - r * 1.4); S.weap[1] = Math.max(0, S.weap[1] - r * 1.4);
    S.back = Math.max(0, S.back - r * 1.2); S.head = Math.max(0, S.head - r * 0.75); S.tail = Math.max(0, (S.tail || 0) - r);
    any = S.legs + S.arms[0] + S.arms[1] + S.weap[0] + S.weap[1] + S.back + S.head + S.tail;
    if (any <= 0) { mech.stwRelax = 0; stowClear(mech); }
  } else if (mech.stwRelax && !mech.stw) mech.stwRelax = 0;
  const F = mech.flr;
  if (F) {
    F.t += dt; const u = F.t / F.T;
    if (u >= 1) mech.flr = null;
    else {
      const k = Math.sin(Math.min(1, u * 3.2) * Math.PI * 0.5) * (1 - Math.max(0, (u - 0.55) / 0.45)); // snap open, hold, ease shut
      if (F.kind === 'vents' || F.kind === 'crest') for (const b of mech.backs) b.group.scale.multiplyScalar(1 + 0.3 * k);
      if (F.kind === 'spread' || F.kind === 'crest') for (const a of mech.arms) { a.pivot.rotation.y += a.side * 0.42 * k; a.pauld.rotation.z += a.side * 0.5 * k; a.pauld.position.y += 0.12 * k; }
      if (F.kind === 'brace') { for (const a of mech.arms) { a.pivot.rotation.x += 0.22 * k; a.pauld.position.y += 0.1 * k; } mech.head.group.rotation.x += 0.3 * k; mech.torso.position.y -= 0.08 * k; }
      if (F.kind === 'vents') { for (const a of mech.arms) a.pauld.rotation.z += a.side * 0.34 * k; mech.head.group.rotation.x -= 0.12 * k; }
      if (F.kind === 'crest') mech.head.group.rotation.x -= 0.2 * k;
    }
  }
  const h = mech.hurt || 0;
  // armour comes away as the damage mounts: one shoulder plate, then the other; a repair bolts them back on
  { const want = h > STOW.shed[1] ? 2 : h > STOW.shed[0] ? 1 : 0;
    if (want !== (mech._lost || 0) && mech.arms.length > 1) { mech._lost = want; mech.arms[1].pauld.visible = want < 1; mech.arms[0].pauld.visible = want < 2; if (want && mech.onShed) { try { mech.onShed(mech.arms[want === 1 ? 1 : 0]); } catch (e) { report('stow:onShed', e); /* no listener */ } } } }
  if (h > STOW.droop && !(mech.stw && mech.stw.legs > 0)) { // badly hurt: the head hangs, one arm sags, the hull lists and lurches with each stride
    const k = (h - STOW.droop) / (1 - STOW.droop), t = mech.time || 0;
    mech.torso.position.y -= Math.max(0, Math.sin(mech.gait || 0)) * 0.07 * k * (mech.moveK === undefined ? 1 : mech.moveK); // the limp: the hull drops onto one side's step (the feet stay planted)
    mech.head.group.rotation.x += 0.26 * k; mech.head.group.rotation.z += 0.12 * k;
    const a = mech.arms[1]; if (a) { a.pivot.rotation.z -= 0.16 * k; a.hand.rotation.x += 0.2 * k; a.pauld.rotation.z -= 0.3 * k; }
    mech.torso.rotation.z += 0.07 * k + Math.sin(mech.gait || 0) * 0.05 * k * (mech.moveK === undefined ? 1 : mech.moveK);
    mech.torso.rotation.x += 0.05 * k + Math.max(0, Math.sin(t * 7.3)) * 0.012 * k;
    for (const b of mech.backs) b.group.scale.multiplyScalar(1 - 0.08 * k);
  }
}

// The unfold as stages. Each has a start and end as a share of the whole, and a name the caller hears about once
// (for sounds, steam and sparks). The gaps between them are the small pauses.
// One thing moves at a time, and each move snaps, overshoots and then holds for a beat before the next begins, so the
// outline changes at every beat: packed block; hoisted on the pod's jacks with the legs drawn up under it (taller);
// legs swing down and kick out wide (wider); dropped onto them, into a crouch (shorter); up to full height (taller);
// arms out one after the other (wider again); weapons run out along their beds and lock (longer); shutters open and the
// head comes up; back units open; tail and crest flare; ready.
export const UNFOLD = [
  { name: 'clamps', at: 0.02 },
  { name: 'panels', at: 0.06 },
  { name: 'hoist', at: 0.09, to: 0.19 },
  { name: 'legs', at: 0.21, to: 0.35, ch: 'legs', over: true },
  { name: 'drop', at: 0.37, to: 0.42 },
  { name: 'plant', at: 0.42 },
  { name: 'rise', at: 0.46, to: 0.55, ch: 'rise' },
  { name: 'stand', at: 0.55 },
  { name: 'arms', at: 0.59, to: 0.72, ch: 'arms', over: true },
  { name: 'lock', at: 0.75, to: 0.81, ch: 'weap' },
  { name: 'locked', at: 0.81 },
  { name: 'head', at: 0.845, to: 0.895, ch: 'head' },
  { name: 'back', at: 0.905, to: 0.945, ch: 'back' },
  { name: 'tail', at: 0.945, to: 0.99, ch: 'tail' },
  { name: 'ready', at: 1 },
];
const snap = (w) => 1 - (1 - w) * (1 - w) * (1 - w); // fast out of the latch, easing into the stop
const seg = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
const AT = {}; for (const st of UNFOLD) AT[st.name] = st;

export class Unfold {
  // dir 1 unfolds a stowed frame, -1 packs a deployed one (same stages, run backwards)
  /** @param {any} mech @param {number} [T] @param {((name: string, m?: any) => void) | null} [on] @param {number} [dir] */
  constructor(mech, T = 1.2, on = null, dir = 1) {
    this.mech = mech; this.T = T; this.on = on; this.dir = dir; this.t = 0; this.done = false; this.fired = 0;
    const S = stowState(mech, dir > 0 ? 1 : 0);
    if (dir > 0) { S.slide = STOW.runout; S.rise = 1; S.g = { ...KIT_REST }; S.lamp = 0xff3020; kitBuild(mech, S); }
  }
  update(dt) {
    if (this.done) return true;
    this.t += dt;
    const m = this.mech, S = m.stw || stowState(m, this.dir > 0 ? 1 : 0), u = Math.min(1, this.t / this.T), v = this.dir > 0 ? u : 1 - u;
    for (const st of UNFOLD) {
      if (!st.ch) continue;
      const w = clamp((v - st.at) / (st.to - st.at), 0, 1), k = 1 - (this.dir > 0 ? (st.over ? back(w) : snap(w)) : w);
      if (st.ch === 'arms') { S.arms[0] = k; S.arms[1] = 1 - (st.over && this.dir > 0 ? back(clamp(w * 1.25 - 0.25, 0, 1)) : w); } // the second arm follows a beat behind
      else if (st.ch === 'weap') { S.weap[0] = k; S.weap[1] = 1 - (this.dir > 0 ? snap(clamp(w * 1.4 - 0.4, 0, 1)) : w); } // left rail, then right
      else S[st.ch] = k;
    }
    if (this.dir > 0) {
      // the hoist: jacked up to full height with the gear drawn up under the hull; then dropped onto its legs into a crouch, and up
      const H = AT.hoist, D = AT.drop, R = AT.rise, up = snap(seg(v, H.at, H.to));
      S.lift = v < D.at ? up : 1 - seg(v, D.at, D.to) ** 2;
      S.rise = v < D.to - 0.012 ? 1 - up : 0.55 * snap(seg(v, D.to - 0.012, D.to + 0.02)) * (1 - back(seg(v, R.at, R.to)));
      S.up = v < D.at ? up * (S.lm + STOW.tuck * ((m.legs && m.legs.hipY) || 1)) : 0;
      S.lamp = v < H.at ? 0xff3020 : u < 1 ? 0xffb02e : (S.accent || 0x4ad8ff);
      const g = S.g || (S.g = { ...KIT_REST }), A = AT.arms, W = AT.lock, HD = AT.head;
      g.leg = 1 - seg(v, R.to, R.to + 0.05); g.ram = 1 - seg(v, A.to + 0.015, A.to + 0.06); g.rail = 1 - seg(v, W.to + 0.02, W.to + 0.07); g.collar = 1 - seg(v, 0.95, 0.995);
      g.hatch = snap(seg(v, HD.at - 0.045, HD.at)); g.hatchAway = seg(v, HD.to + 0.005, HD.to + 0.05);
      g.apron = snap(seg(v, H.at, H.at + 0.05)) * (1 - seg(v, R.to - 0.02, R.to + 0.02)); g.apronAway = seg(v, R.to + 0.03, R.to + 0.08);
      if (this.fired <= UNFOLD.indexOf(AT.tail) && v >= AT.tail.at) { try { if (m.tail) m.tail.sweepT = 1; if (m.mantle) m.mantle.flareT = 1; } catch (e) { report('stow:tailFlare', e); } } // the tail whips round and the crest flares as they come free
    }
    // stage callbacks, in the order they happen
    const list = this.dir > 0 ? UNFOLD : UNFOLD.slice().reverse();
    while (this.fired < list.length) { const st = list[this.fired], reached = this.dir > 0 ? u >= st.at : 1 - u <= st.at; if (!reached) break; this.fired++; if (this.on) this.on(st.name, m); }
    if (u >= 1) { this.done = true; if (this.dir > 0) stowClear(m); else stowState(m, 1); }
    return this.done;
  }
  finish() { if (!this.done) { this.t = this.T; this.update(0); } }
}
