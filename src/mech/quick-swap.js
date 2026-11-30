// @ts-check
// Fast-path Hangar loadout swaps for non-visual slots (mods, dash, tune, perk) and handheld weapons (wl, wr),
// avoiding a full ~90ms frame rebuild when the hull, head, arms, legs, backs, shoulders, flair, and set-trim are unchanged.
import * as THREE from 'three';
import { PARTS, DEFAULT_LOADOUT, computeStats } from './parts.js';
import { partSteps } from './builders.js';
import { setSkinPat, setSoft } from '../gfx/build.js';
import { DETAIL } from './detail.js';
import { stowClear } from './stow.js';
import { Theme } from '../core/theme.js';

const NON_VISUAL = new Set(['ml', 'mr', 'dash', 'tune', 'perk']);
const WEAPON_SLOTS = new Set(['wl', 'wr']);
const SET_KEYS = ['head', 'core', 'arms', 'legs', 'wl', 'wr', 'bl', 'br', 'tail', 'mantle'];

function normLoadout(lo) {
  const out = { ...DEFAULT_LOADOUT, ...lo };
  if (out.back !== undefined) {
    if (!lo.bl) out.bl = out.back;
    delete out.back;
  }
  return out;
}

// Signature of the 5-piece species/trait set trim on the torso (mech.js): if it changes, fall back to a full rebuild.
function setSig(lo) {
  let n = 0;
  /** @type {string | null} */
  let key = null;
  const sp = PARTS[lo.core]?.species;
  if (sp) {
    for (const k of SET_KEYS) if (PARTS[lo[k]]?.species === sp) n++;
    key = sp;
  }
  if (n < 5) {
    try {
      const st = computeStats(lo).sets;
      if (st && st[0] && st[0].n >= 5) { n = Math.min(7, st[0].n); key = st[0].t; }
      else n = 0;
    } catch { n = 0; }
  }
  return n >= 5 ? n + ':' + key : '';
}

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
  if (!changed.every((k) => NON_VISUAL.has(k) || WEAPON_SLOTS.has(k))) return false;
  if (setSig(prev) !== setSig(next)) return false;
  for (const slot of changed) {
    if (!WEAPON_SLOTS.has(slot)) continue;
    const side = slot === 'wl' ? 1 : -1;
    const arm = mech.arms.find((/** @type {any} */ a) => a.side === side);
    if (!arm || !next[slot] || !PARTS[next[slot]]) return false;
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

  if (!changed.every((k) => NON_VISUAL.has(k) || WEAPON_SLOTS.has(k))) {
    mech.setLoadout(next);
    return false;
  }
  if (setSig(prev) !== setSig(next)) {
    mech.setLoadout(next);
    return false;
  }

  stowClear(mech);
  const pp = PARTS[next.pattern];
  const pat = pp?.kind === 'pattern' && pp.pat !== undefined ? pp.pat : -1;
  const soft = Theme.idx ? 1 : 1.7;
  const wk = Theme.idx ? 1.24 : 1.28;
  const slotPal = mech._slotPal || ((/** @type {any} */ _id, /** @type {any} */ fb) => fb || mech.pal);

  for (const slot of changed) {
    if (!WEAPON_SLOTS.has(slot)) continue;
    const side = slot === 'wl' ? 1 : -1;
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
      setSkinPat(pat);
      setSoft(soft);
      DETAIL.lite = !mech.useTiers;
      try { r = it.next(); } finally { DETAIL.lite = false; setSkinPat(-1); setSoft(1); }
      if (r.done) { W = r.value; break; }
    }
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

  if (mech.anim) {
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

  mech.loadout = next;
  mech.stats = computeStats(next);
  if (mech._baked) {
    try { mech._smallShadows(); } catch { /* shadow pass only */ }
  }
  return true;
}
