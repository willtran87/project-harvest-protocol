// @ts-check
// Fast-path Hangar loadout swaps for non-visual slots (dash, tune, perk), handheld weapons & seasonings (wl, wr, ml, mr),
// and style slots (hat, flair), avoiding a full ~90ms frame rebuild when the hull, head, arms, legs, backs, shoulders, and set-trim are unchanged.
import * as THREE from 'three';
import { PARTS, computeStats, normLoadout, setSig } from './parts.js';
import { BUILDERS, partSteps, attachWeaponMod } from './builders.js';
import { Builder, setSkinPat, setSoft, saveBuildCtx, restoreBuildCtx } from '../gfx/build.js';
import { buildHatGroup } from './wear.js';
import { DETAIL } from './detail.js';
import { stowClear } from './stow.js';
import { Theme } from '../core/theme.js';

const NON_VISUAL = new Set(['dash', 'tune', 'perk']);
const WEAPON_SLOTS = new Set(['wl', 'wr']);
const WMOD_SLOTS = new Set(['ml', 'mr']);
const STYLE_SLOTS = new Set(['hat', 'flair']);

function disposeObj(obj) {
  if (!obj) return;
  obj.traverse((/** @type {any} */ o) => { if (o.geometry) o.geometry.dispose(); });
}

/**
 * Applies `lo` to `mech` via an O(1) stat swap or single-hand weapon swap when safe, falling back to `mech.setLoadout(lo)` otherwise.
 * @param {any} mech
 * @param {Record<string, any>} lo
 * @returns {boolean} true if the fast path handled the swap, false if a full rebuild ran
 */
export function canLoadoutFast(mech, lo) {
  if (!mech || !mech.loadout || !mech.arms || mech.arms.length !== 2 || mech._skin) return false;
  const prev = mech.loadout, next = normLoadout(lo);
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  /** @type {string[]} */
  const changed = [];
  for (const k of keys) if (prev[k] !== next[k]) changed.push(k);
  if (!changed.length || changed.every((k) => NON_VISUAL.has(k))) return true;
  if (!changed.every((k) => NON_VISUAL.has(k) || WEAPON_SLOTS.has(k) || WMOD_SLOTS.has(k) || STYLE_SLOTS.has(k))) return false;
  if (changed.includes('hat') && (!mech.head || !mech._hatSeat)) return false;
  if (changed.includes('flair') && (!mech.torso || !mech._flairSeat)) return false;
  if (setSig(prev) !== setSig(next)) return false;
  for (const slot of changed) {
    if (!WEAPON_SLOTS.has(slot) && !WMOD_SLOTS.has(slot)) continue;
    const isLeft = slot === 'wl' || slot === 'ml';
    const side = isLeft ? 1 : -1;
    const wSlot = isLeft ? 'wl' : 'wr';
    const arm = mech.arms.find((/** @type {any} */ a) => a.side === side);
    if (!arm || !next[wSlot] || !PARTS[next[wSlot]]) return false;
  }
  return true;
}

export function applyLoadoutFast(mech, lo) {
  if (!mech || !mech.loadout || !mech.arms || mech.arms.length !== 2 || mech._skin) {
    mech.setLoadout(lo);
    return false;
  }
  const prev = mech.loadout, next = normLoadout(lo);
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  /** @type {string[]} */
  const changed = [];
  for (const k of keys) {
    if (prev[k] !== next[k]) changed.push(k);
  }
  if (!changed.length) {
    stowClear(mech);
    return true;
  }

  if (changed.every((k) => NON_VISUAL.has(k))) {
    mech.loadout = next;
    mech.stats = computeStats(next);
    return true;
  }

  if (!changed.every((k) => NON_VISUAL.has(k) || WEAPON_SLOTS.has(k) || WMOD_SLOTS.has(k) || STYLE_SLOTS.has(k))) {
    mech.setLoadout(next);
    return false;
  }
  if ((changed.includes('hat') && (!mech.head || !mech._hatSeat)) || (changed.includes('flair') && (!mech.torso || !mech._flairSeat))) {
    mech.setLoadout(next);
    return false;
  }
  if (setSig(prev) !== setSig(next)) {
    mech.setLoadout(next);
    return false;
  }

  if (!changed.every((k) => WMOD_SLOTS.has(k) || NON_VISUAL.has(k))) stowClear(mech);
  const pp = PARTS[next.pattern];
  const pat = pp?.kind === 'pattern' && pp.pat !== undefined ? pp.pat : -1;
  const soft = Theme.idx ? 1 : 1.7;
  const wk = Theme.idx ? 1.24 : 1.28;
  const slotPal = mech._slotPal || ((/** @type {any} */ _id, /** @type {any} */ fb) => fb || mech.pal);

  /** @type {Set<number>} */
  const weaponSides = new Set();
  if (changed.includes('wl')) weaponSides.add(1);
  if (changed.includes('wr')) weaponSides.add(-1);

  /** @type {Set<number>} */
  const modOnlySides = new Set();
  if (changed.includes('ml') && !changed.includes('wl')) modOnlySides.add(1);
  if (changed.includes('mr') && !changed.includes('wr')) modOnlySides.add(-1);

  for (const side of modOnlySides) {
    const slot = side > 0 ? 'wl' : 'wr';
    const mSlot = side > 0 ? 'ml' : 'mr';
    const arm = mech.arms.find((/** @type {any} */ a) => a.side === side);
    if (!arm || !arm.weapon || !arm.weapon.group) {
      weaponSides.add(side);
      continue;
    }
    const oldMod = arm.weapon.group.getObjectByName('wmodMount');
    if (oldMod) {
      disposeObj(oldMod);
      arm.weapon.group.remove(oldMod);
    }
    const wPal = slotPal(next[slot], mech.armsPal || mech.pal);
    const savedModCtx = saveBuildCtx();
    setSkinPat(pat);
    setSoft(soft);
    try { attachWeaponMod(arm.weapon, next[mSlot], side, wPal, slotPal, mech.mat); } finally { restoreBuildCtx(savedModCtx); }
  }

  for (const side of weaponSides) {
    const slot = side > 0 ? 'wl' : 'wr';
    const mSlot = side > 0 ? 'ml' : 'mr';
    const arm = mech.arms.find((/** @type {any} */ a) => a.side === side);
    const wid = next[slot];
    if (!arm || !wid || !PARTS[wid]) {
      mech.setLoadout(next);
      return false;
    }
    const host = arm.weapon && arm.weapon.group;
    if (host) {
      disposeObj(host);
      while (host.children.length) host.remove(host.children[0]);
    }
    const wPal = slotPal(wid, mech.armsPal || mech.pal);
    const it = partSteps(wid, wPal, mech.mat);
    let W;
    for (;;) {
      let r;
      const savedCtx = saveBuildCtx();
      setSkinPat(pat);
      setSoft(soft);
      DETAIL.lite = !mech.useTiers;
      try { r = it.next(); } finally { DETAIL.lite = false; restoreBuildCtx(savedCtx); }
      if (r.done) { W = r.value; break; }
    }
    const savedModCtx = saveBuildCtx();
    setSkinPat(pat);
    setSoft(soft);
    try { attachWeaponMod(W, next[mSlot], side, wPal, slotPal, mech.mat); } finally { restoreBuildCtx(savedModCtx); }
    // Reuse `host` (`arm.weapon.group`) in place so War cable-harness (`wires.js`) skeleton bone references stay valid
    // without a ~60ms `wireFrame` rebuild or duplicate `fuse()` geometry on the hull/limbs.
    if (host && !host.isMesh) {
      if (W.group.isMesh) host.add(W.group);
      else while (W.group.children.length) host.add(W.group.children[0]);
      host.userData = W.group.userData;
      host.position.set(0, 0, 0);
      host.rotation.set(0, 0, 0);
      host.scale.setScalar(wk);
      W.group = host;
    } else {
      if (host) arm.hand.remove(host);
      W.group.scale.setScalar(wk);
      arm.hand.add(W.group);
    }
    arm.weapon = W;
    arm.def = PARTS[wid];
    arm.muzzle = new THREE.Vector3(...W.muzzle).multiplyScalar(wk);
    arm.kick = 0; arm.swing = 0; arm.spinV = 0; arm._stwZ = 0;
  }

  if (mech.anim && weaponSides.size > 0) {
    for (const a of mech.arms) {
      if (a.glow) {
        disposeObj(a.glow);
        if (a.glow.material) a.glow.material.dispose();
        a.hand.remove(a.glow);
        a.glow = null;
      }
      if (a.grime) {
        for (const d of a.grime) { disposeObj(d); if (d && d.parent) d.parent.remove(d); }
        a.grime = null;
      }
    }
    mech.anim._weapons();
  }

  if (changed.includes('hat')) {
    const Hd = mech.head;
    const oldHw = Hd.group.getObjectByName('headWear');
    if (oldHw) {
      disposeObj(oldHw);
      Hd.group.remove(oldHw);
    }
    mech.hatG = null;
    const hp = PARTS[next.hat], hw = hp?.kind === 'hat' ? hp.wear : undefined;
    const sh = Hd.group.getObjectByName('speciesHat');
    if (sh && !sh.userData.sideHat) sh.visible = !(!Theme.idx && hw && hw !== 'scarf');
    if (hw) {
      setSkinPat(pat);
      setSoft(soft);
      try {
        const hwm = buildHatGroup(hw, { ...mech._hatSeat, col: 'B', war: !!Theme.idx }, slotPal(next.hat, mech.headPal || mech.pal), mech.mat);
        Hd.group.add(hwm);
        mech.hatG = hwm;
      } finally {
        setSkinPat(-1);
        setSoft(1);
      }
    }
  }

  if (changed.includes('flair')) {
    if (mech.flairG) {
      const oldF = mech.flairG;
      disposeObj(oldF);
      if (oldF.parent) oldF.parent.remove(oldF);
      mech._dang = (mech._dang || []).filter((/** @type {any} */ d) => d.node !== oldF);
      if (mech.anim && mech.anim.dangly) mech.anim.dangly = mech.anim.dangly.filter((/** @type {any} */ d) => d.node !== oldF);
      mech.flairG = null;
    }
    const fp = PARTS[next.flair];
    if (next.flair && next.flair !== 'f_none' && BUILDERS[next.flair] && !(fp?.kind === 'flair' && fp.wear)) {
      setSkinPat(pat);
      setSoft(soft);
      try {
        const flPal = slotPal(next.flair, mech.pal);
        const F = BUILDERS[next.flair](flPal, mech.mat).group;
        F.position.set(mech._flairSeat[0], mech._flairSeat[1], mech._flairSeat[2]);
        const fbk = new Builder(flPal);
        fbk.cbox(Theme.idx ? 'K' : 'wood', 0.16, 0.16, 0.16, 0, 0.02, 0, 0.03);
        fbk.torus(Theme.idx ? 'L' : 'SL', 0.07, 0.025, 0, 0.1, 0, Math.PI / 2, 0, 0, 8);
        F.add(fbk.build(mech.mat));
        F.rotation.z = 0.08;
        mech.torso.add(F);
        mech.flairG = F;
        const dg = { node: F, k: 34, d: 3.2, gain: 1.6, amp: 0.55, idle: 0.03, rx: 0, rz: 0, vx: 0, vz: 0, bx: F.rotation.x, bz: F.rotation.z };
        mech._dang.push(dg);
        if (mech.anim && mech.anim.dangly) mech.anim.dangly.push(dg);
      } finally {
        setSkinPat(-1);
        setSoft(1);
      }
    }
  }

  mech.loadout = next;
  mech.stats = computeStats(next);
  if (mech._baked && weaponSides.size > 0) {
    try { mech._smallShadows(); } catch { /* shadow pass only */ }
  }
  return true;
}
