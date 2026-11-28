// Stow and deploy.
// A frame's packed form is a pose laid over the rig after everything else has run: legs folded under, arms raised
// alongside the head, weapons drawn back in the hand, head retracted, back units closed. Each of those is a channel
// from 0 (deployed) to 1 (stowed), so an unfold is a timed sequence of channels going to zero. With no stow state
// the rig is not touched at all: a deployed frame is exactly the ordinary frame.
// Used by arrivals (game/drops.js); the per-arm weapon channel is there for stowing weapons in play as well.
import * as THREE from 'three';
import { localBox } from './species-build.js';
import { clamp } from '../core/util.js';
import { Theme } from '../core/theme.js';

export const STOW = {
  armUp: -1.22,   // shoulder pitch of a stowed arm (negative is up)
  crouch: 0.7,    // how far the hips drop onto folded legs (the same seat the rig uses to sit)
  slide: 0.2,     // a stowed weapon is drawn back this far in the hand
  head: 0.26,     // the head sinks this far toward the hull, at most
  nod: 0.5,       // and bows
  back: 0.3,      // back units draw in by this share
  vulnerable: 1.5, // damage taken while unfolding (drops.js reads it)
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
  if (I.k <= 0) { I.t += dt; if (I.t < I.next) return; I.k = 1; I.t = 0; I.next = 4.5 + Math.random() * 5; I.dir = Math.random() < 0.5 ? -1 : 1; mech.dipV = (mech.dipV || 0) + 1.1; try { mech.backAct(0); mech.backAct(1); } catch (e) { /* no pack */ } }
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
  if (hit) { S = mech.stw = { legs: k, arms: [k, k], weap: [k, k], head: k, back: k, _hy: 0, splay: hit.splay, drop: hit.drop, lm: hit.lm }; return S; }
  if (!S) {
    S = mech.stw = { legs: k, arms: [k, k], weap: [k, k], head: k, back: k, _hy: 0, splay: 0.12, drop: 0, lm: STOW.crouch };
    // the hips only drop as far as the hull's clearance allows: a low-slung frame barely settles
    try { mech.root.updateMatrixWorld(true); const clear = (_box.setFromObject(mech.core.group).min.y - mech.root.matrixWorld.elements[13]) / (mech.root.scale.y || 1); S.lm = clamp((clear - 0.1) * 0.92, 0.02, STOW.crouch); } catch (e) { S.lm = 0.15; }
    // how far the raised arms must lean out to clear the head, measured once on the real parts
    try {
      const hb = localBox(mech.head.group), hw = Math.max(Math.abs(hb.min.x), Math.abs(hb.max.x));
      let sp = 0.16;
      for (const a of mech.arms) {
        const ab = localBox(a.pivot), aw = Math.max(Math.abs(ab.min.x), Math.abs(ab.max.x)), len = Math.max(0.6, ab.max.z);
        const need = hw + aw + 0.08 - Math.abs(a.baseX);
        if (need > 0) sp = Math.max(sp, Math.atan2(need, len * 0.55) + 0.06);
      }
      S.splay = clamp(sp, 0.16, 0.62);
      S.drop = clamp((hb.max.y - hb.min.y) * 0.3, 0.06, STOW.head);
    } catch (e) { S.drop = 0.14; }
    if (MEASURED.size > 400) MEASURED.clear();
    MEASURED.set(key, { splay: S.splay, drop: S.drop, lm: S.lm });
  } else { S.legs = k; S.arms[0] = S.arms[1] = k; S.weap[0] = S.weap[1] = k; S.head = k; S.back = k; S.rise = undefined; }
  return S;
}

// Back to the ordinary frame: undo what is laid over nodes the rig does not rewrite each frame.
export function stowClear(mech) {
  const S = mech.stw; if (!S) return;
  if (S._hy) { mech.head.group.position.y += S._hy; S._hy = 0; }
  if (S._ls !== undefined) { const lg = mech.legs.group; lg.scale.x = S._ls; lg.scale.z = S._lsz; if (S._fy !== undefined && mech.legs.hover) { mech.legs.hover.float.scale.x = S._fx; mech.legs.hover.float.scale.z = S._fz; } }
  mech.stw = null;
}

// Stow one weapon (side 0 or 1) by k without packing the rest of the frame.
export function weaponStow(mech, side, k) {
  const S = mech.stw || stowState(mech, 0);
  S.weap[side] = k;
  if (k <= 0 && !S.legs && !S.head && !S.back && !S.arms[0] && !S.arms[1] && !S.weap[0] && !S.weap[1]) stowClear(mech);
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
      p.position.x += a.side * (jointed ? 0.26 : 0.13) * Math.max(0, e); p.position.y += 0.05 * Math.max(0, e); // the shoulder slides out and up on its rail to clear the hull
      a.hand.rotation.x = a.hand.rotation.x * (1 - e) + (jointed ? STOW.wrist * e : 0); a.hand.rotation.z *= 1 - e;
    }
    const w = S.weap[i], sl = w > 0 ? STOW.slide * ease(Math.min(1, w)) : 0;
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
  }
  // legs that are not walking legs fold by kind (walking legs draw their feet in under the hips: Walker.tuck in mech.js).
  // Below zero the channel overshoots: the running gear swings out past its track before it settles.
  const L = mech.legs;
  if (L && !mech.walker && L.group && (S.legs || S._ls !== undefined)) {
    const lk = clamp(S.legs, -0.35, 1), e = lk < 0 ? lk * 2.2 : ease(lk), lg = L.group;
    if (S._ls === undefined) { S._ls = lg.scale.x; S._lsz = lg.scale.z; }
    if (L.kind === 'hover' && L.hover) { // the skirt closes up under the hull and the pads sit down
      const fl = L.hover.float; if (S._fy === undefined) { S._fy = 1; S._fx = fl.scale.x; S._fz = fl.scale.z; }
      fl.scale.x = S._fx * (1 - 0.34 * e); fl.scale.z = S._fz * (1 - 0.34 * e); fl.position.y -= 0.16 * Math.max(0, e);
    } else if (L.kind === 'slither' && L.slither) { // coiled: each segment turned hard against the last
      const c = Math.max(0, e); L.slither.segs.forEach((seg, i) => { seg.position.x *= 1 - c; seg.rotation.y = seg.rotation.y * (1 - c) + (i % 2 ? 1 : -1) * 0.95 * c; });
      lg.scale.z = S._lsz * (1 - 0.3 * e);
    } else { // tracks and wheels: the running gear is drawn in under the hull and swings out to its track
      lg.scale.x = S._ls * (1 - 0.3 * e); lg.scale.z = S._lsz * (1 - 0.1 * Math.max(0, e));
    }
  }
}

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
  if (!S.head && !S.back) stowClear(mech);
}

// ---- small poses laid over the rig: ability flare, damage droop, a dormant frame waking ------------------------
// A signature ability reconfigures the frame for a moment. `kind` picks which parts move; every ability key maps to one.
const FLARES = ['vents', 'brace', 'spread', 'crest'];
export function flareKind(key) { let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0; return FLARES[h % FLARES.length]; }
export function abilityFlare(mech, key, T = STOW.flare) { mech.flr = { t: 0, T, kind: flareKind(String(key)) }; }
// A dormant frame (a sleeping garrison) holds a low-power pose; waking lets it go over a moment.
export function dormantPose(mech, on) {
  if (on) { if (mech.stw && mech.stw.dorm) return; const S = stowState(mech, 0); S.dorm = true; S.head = 0.9; S.back = 1; S.weap[0] = S.weap[1] = 1; S.arms[0] = S.arms[1] = 0.22; S.legs = 0.3; mech.stwRelax = 0; }
  else if (mech.stw && mech.stw.dorm) { mech.stw.dorm = false; mech.stwRelax = 1; }
}
// Hangar: a part just fitted starts drawn back on its mount and runs home (the caller plays the clamp and the lamp).
export function boltOn(mech, slot) {
  const S = stowState(mech, 0), s = String(slot || ''); S.dorm = false;
  if (/^w|^arms|^s[lr]/.test(s)) { const i = /r$/.test(s) ? 1 : 0, both = /^arms/.test(s); for (const k of both ? [0, 1] : [i]) { S.arms[k] = 0.75; S.weap[k] = 1; } }
  else if (/^head/.test(s)) S.head = 1;
  else if (/^legs/.test(s)) S.legs = 0.75;
  else if (/^b|^tail|^mantle/.test(s)) S.back = 1; // tails and mantles fold away with the back units
  else { S.legs = 0.4; S.head = 0.6; S.arms[0] = S.arms[1] = 0.4; S.back = 1; }
  mech.stwRelax = 1;
}
export function poseExtras(mech, dt) {
  if (mech.stwRelax && mech.stw) { // waking: every channel runs out, head last
    const S = mech.stw, r = dt * 3.4; let any = 0;
    S.legs = Math.max(0, S.legs - r); S.arms[0] = Math.max(0, S.arms[0] - r); S.arms[1] = Math.max(0, S.arms[1] - r * 0.8); S.weap[0] = Math.max(0, S.weap[0] - r * 1.4); S.weap[1] = Math.max(0, S.weap[1] - r * 1.4);
    S.back = Math.max(0, S.back - r * 1.2); S.head = Math.max(0, S.head - r * 0.75);
    any = S.legs + S.arms[0] + S.arms[1] + S.weap[0] + S.weap[1] + S.back + S.head;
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
    if (want !== (mech._lost || 0) && mech.arms.length > 1) { mech._lost = want; mech.arms[1].pauld.visible = want < 1; mech.arms[0].pauld.visible = want < 2; if (want && mech.onShed) { try { mech.onShed(mech.arms[want === 1 ? 1 : 0]); } catch (e) { /* no listener */ } } } }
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
// outline changes at every beat: packed block, legs out (wider), body up (taller), arms out (wider again), weapons
// run out and lock (longer), head up and eyes on, back units open.
export const UNFOLD = [
  { name: 'clamps', at: 0.02 },
  { name: 'panels', at: 0.09 },
  { name: 'legs', at: 0.17, to: 0.31, ch: 'legs', over: true },
  { name: 'plant', at: 0.31 },
  { name: 'rise', at: 0.36, to: 0.47, ch: 'rise' },
  { name: 'stand', at: 0.47 },
  { name: 'arms', at: 0.53, to: 0.68, ch: 'arms', over: true },
  { name: 'lock', at: 0.74, to: 0.8, ch: 'weap' },
  { name: 'locked', at: 0.8 },
  { name: 'head', at: 0.85, to: 0.91, ch: 'head' },
  { name: 'back', at: 0.93, to: 0.98, ch: 'back' },
  { name: 'ready', at: 1 },
];
const snap = (w) => 1 - (1 - w) * (1 - w) * (1 - w); // fast out of the latch, easing into the stop

export class Unfold {
  // dir 1 unfolds a stowed frame, -1 packs a deployed one (same stages, run backwards)
  constructor(mech, T = 1.2, on = null, dir = 1) {
    this.mech = mech; this.T = T; this.on = on; this.dir = dir; this.t = 0; this.done = false; this.fired = 0;
    stowState(mech, dir > 0 ? 1 : 0);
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
    // stage callbacks, in the order they happen
    const list = this.dir > 0 ? UNFOLD : UNFOLD.slice().reverse();
    while (this.fired < list.length) { const st = list[this.fired], reached = this.dir > 0 ? u >= st.at : 1 - u <= st.at; if (!reached) break; this.fired++; if (this.on) this.on(st.name, m); }
    if (u >= 1) { this.done = true; if (this.dir > 0) stowClear(m); else stowState(m, 1); }
    return this.done;
  }
  finish() { if (!this.done) { this.t = this.T; this.update(0); } }
}
