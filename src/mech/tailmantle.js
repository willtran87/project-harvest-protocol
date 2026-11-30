// @ts-check
// Tails and mantles: two small working slots at the rear of the hull and on its upper back.
// A tail hangs off the rear and does one clear thing (sweep, steer, grab, a third gun...); a mantle rides the upper back
// (wings, crest, fin, parasol) and does one clear thing too. Data and builders live here; mech.js seats them, tailfx.js runs them.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { clamp, damp, angDiff } from '../core/util.js';
import { TM_PARTS } from './tailmantle-data.js';
import { buildTail } from './tails.js';
export { TAIL_PARTS, MANTLE_PARTS, TM_PARTS } from './tailmantle-data.js';
export { buildTail } from './tails.js';

const hz = () => Theme.idx === 1;
const mkB = (/** @type {any} */ p) => new Builder(p).rigid();
const BY = Object.fromEntries(TM_PARTS.map((p) => [p.id, p]));
const SP_TAIL = Object.fromEntries(TM_PARTS.filter((p) => p.kind === 'tail' && p.species).map((p) => [p.species, p.id]));
// the tail a species grows by nature, if it has one (held frames wear it without it being in their loadout)
export const speciesTail = (sp) => (sp && SP_TAIL[sp]) || null;

export function buildMantle(id, pal, mat) {
  const p = BY[id]; if (!p || id === 'mt_none') return null;
  const war = hz(), K = 'K', L = war ? 'SL' : 'L', G = 'G', root = new THREE.Group(), movers = [];
  const base = mkB(pal); base.cbox(war ? K : 'woodD', 0.3, 0.07, 0.22, 0, 0.03, 0, 0.03); if (war) for (const x of [-0.11, 0.11]) base.cyl(L, 0.025, 0.025, 0.03, 6, x, 0.075, 0.07);
  const bm = base.build(mat); bm.name = 'mantleBase'; root.add(bm);
  const wing = (side, span, chord, col, col2, ribs) => { const g = new THREE.Group(); g.position.set(side * 0.1, 0.1, -0.02); const b = mkB(pal);
    b.cyl(war ? K : 'woodD', 0.03, 0.022, span, 6, side * span / 2, 0.02, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < ribs; i++) { const k = (i + 0.5) / ribs, w = chord * (1 - k * 0.55); b.cbox(i % 2 ? col2 : col, span / ribs * 0.96, 0.03, w, side * span * k, 0, -w / 2 + 0.02, 0.015); }
    g.add(b.build(mat)); g.rotation.z = side * 0.5; root.add(g); movers.push({ node: g, side, kind: 'wing', rest: side * 0.5 }); };
  switch (id) {
    case 'mt_bat': for (const s of [1, -1]) wing(s, 0.62, 0.44, war ? 'PD' : 'berryD', war ? 'P' : 'berry', 3); break;
    case 'mt_goose': for (const s of [1, -1]) wing(s, 0.9, 0.5, war ? 'P' : 'cream', war ? 'PL' : 'lettuce', 5); break;
    case 'mt_plume': { const g = new THREE.Group(); g.position.y = 0.09; const b = mkB(pal); for (let i = -2; i <= 2; i++) b.cbox(war ? (i % 2 ? 'P' : 'PL') : (i % 2 ? 'icing' : 'cake'), 0.1, 0.62 - Math.abs(i) * 0.08, 0.036, i * 0.13, 0.31, -0.02 - Math.abs(i) * 0.044, 0.028, 0, 0, -i * 0.2); b.gball(G, 1.6, 0.045, 0, 0, 0.66, -0.02); g.add(b.build(mat)); root.add(g); movers.push({ node: g, kind: 'fan' }); break; }
    case 'mt_dorsal': { const b = mkB(pal); b.cbox(war ? K : 'woodD', 0.08, 0.14, 0.14, 0, 0.11, -0.04, 0.02); b.cone(war ? 'P' : 'S', 0.3, 0.92, 4, 0, 0.63, -0.06, -0.24, 0, 0); if (war) b.cbox(K, 0.03, 0.38, 0.22, 0, 0.42, -0.06, 0.01); const m = b.build(mat); m.scale.x = 0.44; root.add(m); break; }
    case 'mt_frill': { const g = new THREE.Group(); g.position.y = 0.09; const b = mkB(pal); for (let i = -3; i <= 3; i++) b.cbox(war ? (i % 2 ? 'PD' : 'tomato') : (i % 2 ? 'lettuce' : 'cheese'), 0.12, 0.42, 0.028, i * 0.11, 0.25, -0.03 - (Math.abs(i) % 2) * 0.034, 0.018, 0, 0, -i * 0.26); g.add(b.build(mat)); g.scale.set(0.55, 0.6, 1); root.add(g); movers.push({ node: g, kind: 'frill' }); break; }
    case 'mt_shell': { const b = mkB(pal); b.cbox(war ? K : 'woodD', 0.16, 0.14, 0.18, 0, 0.11, -0.02, 0.02); for (let i = 0; i < 3; i++) b.cbox(war ? (i % 2 ? 'PD' : 'P') : (i % 2 ? 'crust' : 'toast'), 0.46 - i * 0.07, 0.13, 0.22, 0, 0.2 + i * 0.03, 0.14 - i * 0.2, 0.05, -0.08 * (i - 1), 0, 0); if (war) for (const x of [-0.15, 0.15]) b.cyl(L, 0.03, 0.03, 0.03, 6, x, 0.28, 0.14); root.add(b.build(mat)); break; }
    case 'mt_mane': { const g = new THREE.Group(); g.position.y = 0.09; const b = mkB(pal); for (let i = 0; i < 6; i++) b.cone(war ? (i % 2 ? 'P' : 'PL') : (i % 2 ? 'cream' : 'butter'), 0.095, 0.36 - Math.abs(i - 2.5) * 0.03, 5, (i % 2 ? 0.06 : -0.06), 0.23, 0.16 - i * 0.09, -0.35, 0, (i % 2 ? -0.2 : 0.2)); g.add(b.build(mat)); root.add(g); movers.push({ node: g, kind: 'mane' }); break; }
    case 'mt_fin': { const b = mkB(pal); for (let i = -2; i <= 2; i++) b.cbox(war ? (i % 2 ? L : 'PD') : (i % 2 ? 'cream' : 'tomato'), 0.03, 0.34, 0.26, i * 0.07, 0.24, -0.02, 0.01); root.add(b.build(mat)); break; }
    case 'mt_sensor': { const b = mkB(pal); b.cyl(war ? K : 'wood', 0.03, 0.035, 0.5, 6, 0, 0.3, 0); const g = new THREE.Group(); g.position.y = 0.6; const hb = mkB(pal); hb.cbox(war ? 'PD' : 'pot', 0.26, 0.1, 0.12, 0, 0, 0, 0.03); hb.gbox(G, 2, 0.2, 0.05, 0.02, 0, 0, 0.065); g.add(hb.build(mat)); root.add(b.build(mat)); root.add(g); movers.push({ node: g, kind: 'spin' }); break; }
    case 'mt_parasol': { const b = mkB(pal); b.cyl(war ? K : 'wood', 0.025, 0.03, 0.62, 6, 0, 0.36, 0); const g = new THREE.Group(); g.position.y = 0.72; const cb = mkB(pal); if (war) { cb.cyl('PD', 0.46, 0.5, 0.05, 8, 0, 0, 0); cb.gcyl(G, 1.6, 0.48, 0.48, 0.015, 8, 0, -0.032, 0); } else { cb.cone('tomato', 0.5, 0.21, 8, 0, 0.08, 0); cb.cone('cream', 0.485, 0.185, 8, 0, 0.062, 0, 0, Math.PI / 8, 0); } g.add(cb.build(mat)); root.add(b.build(mat)); root.add(g); movers.push({ node: g, kind: 'canopy' }); break; }
    default: /* mt_banner */ { const b = mkB(pal); b.cyl(war ? K : 'wood', 0.022, 0.028, 0.86, 6, 0, 0.46, 0); b.ball(war ? G : 'butter', 0.04, 0, 0, 0.9, 0); const g = new THREE.Group(); g.position.set(0, 0.74, 0); const fb = mkB(pal); for (let i = 0; i < 3; i++) fb.cbox(war ? (i % 2 ? 'PD' : 'tomato') : ['tomato', 'butter', 'lettuce'][i], 0.03, 0.2 - i * 0.03, 0.14, 0, -0.02 - i * 0.01, -0.09 - i * 0.14, 0.01); g.add(fb.build(mat)); root.add(b.build(mat)); root.add(g); movers.push({ node: g, kind: 'flag' }); break; }
  }
  root.name = 'mantle';
  return { root, movers, part: p };
}

// For shop pictures: a builder in the same shape the other parts use ({ group }), or null when the id is not ours.
export function tmBuilder(id) {
  const p = BY[id]; if (!p || /_none$/.test(id)) return null;
  return (pal, mat) => { const r = p.kind === 'tail' ? buildTail(id, pal, mat) : buildMantle(id, pal, mat); const g = new THREE.Group(); if (r) { g.add(r.root); if (p.kind === 'tail') { r.root.rotation.y = Math.PI * 0.5; } } return { group: g }; };
}

// Per-frame motion for both: called from Mech.update with the frame's own state. Cheap, no allocation.
export function tmTick(mech, dt, s) {
  const T = mech.tail, M = mech.mantle; if (!T && !M) return;
  const t = (mech._tmT = (mech._tmT || 0) + dt);
  const stow = mech.stw ? clamp((mech.stw.tail ?? mech.stw.back) || 0, 0, 1) : 0;
  const live = 1 - stow;
  const sp = s ? Math.min(1, Math.hypot(s.vx || 0, s.vz || 0) / 9) : 0;
  const skate = !!(s && s.skate), air = skate || !!(s && ((s.y || 0) - (s.gy || 0)) > 0.14);
  let turn = 0, turnRate = 0;
  if (s && s.heading !== undefined && dt > 0) {
    const d = angDiff(mech._tmH ?? s.heading, s.heading);
    mech._tmH = s.heading;
    turnRate = d / dt;
    turn = clamp(turnRate * 0.25, -1, 1);
  }
  mech._tmTurn = turnRate;

  if (T) {
    const grow = mech.coreK && mech.coreBase ? mech.coreK / mech.coreBase : 1;
    const sk = grow * (1 - stow * 0.42);
    /* fast 1-bone path for held hostile frames */
    if (T.lite) {
      T.yaw = damp(T.yaw || 0, -turn * 0.48, 6, dt);
      const g0 = T.segs[0];
      g0.rotation.y = (Math.sin(t * (2.2 + sp * 3.8)) * (0.07 + sp * 0.09) + T.yaw * 0.9) * live;
      g0.rotation.x = T.rest[0] * live + stow * Math.max(T.rest[0], 0.24) + Math.sin(t * 1.7) * 0.025 * live;
      T.root.scale.set((T.kx ?? T.k ?? 1) * sk, (T.ky ?? T.k ?? 1) * sk, (T.kz ?? T.k ?? 1) * sk);
      if (!M) return;
    } else {
    const n = T.segs.length, gait = T.gait || 'feline', ak = T.actKind || 'sweep';
    const sw = (T.sweepT = Math.max(0, (T.sweepT || 0) - dt * 3.2));
    const act = (T.actT = Math.max(0, (T.actT || 0) - dt * 2.6));
    const ready = (T.readyT = Math.max(0, (T.readyT || 0) - dt * 3.5));
    const rec = (T.recoilT = Math.max(0, (T.recoilT || 0) - dt * 7));
    const near = (T.near = Math.max(0, (T.near || 0) - dt * 2.5));
    const heat = clamp(Math.max(mech.heatK || 0, mech.over || 0), 0, 1);
    const hurt = clamp(mech.hurt || 0, 0, 1);
    const armRec = Math.max(mech.arms?.[0]?.recoil || 0, mech.arms?.[1]?.recoil || 0);
    const dip = clamp((mech.dip || 0) * 1.4 + (mech.walker ? mech.walker.bob * 0.8 : 0), -0.25, 0.35);
    const anim = mech.anim, joy = anim ? anim.joy || 0 : 0, wagB = anim?.o ? anim.o.wagB || 0 : 0, sleepy = anim ? anim.sleepy || 0 : 0;

    /* gait tuning: heavy pendulums lag & heave; aquatic S-waves bank; feline whips flatten at speed; coils stay poised */
    const yRate = gait === 'heavy' ? 4 : gait === 'aquatic' ? 8 : 6;
    const yawGain = gait === 'heavy' ? -0.68 : gait === 'aquatic' ? (skate ? -0.75 : -0.52) : -0.48;
    T.yaw = damp(T.yaw || 0, turn * yawGain, yRate, dt);
    const freq = (gait === 'aquatic' ? 3.1 + sp * 5.2 : gait === 'heavy' ? 1.6 + sp * 2.3 : gait === 'coil' ? 1.9 + sp * 2.8 : 2.2 + sp * 3.8) * (1 - sleepy * 0.55);
    const lag = gait === 'aquatic' ? 0.95 : gait === 'coil' ? 0.55 : 0.72;
    const amp = (gait === 'aquatic' ? 0.065 + sp * 0.11 : gait === 'heavy' ? 0.04 + sp * 0.06 : gait === 'coil' ? 0.032 + sp * 0.045 : 0.05 + sp * 0.07) * (1 - sleepy * 0.5);
    const flatK = gait === 'feline' ? Math.max(sp * 0.5, skate ? 0.8 : 0) : 0;

    /* sweep windup-and-snap + specific action envelopes, bounded to stay clear of hull, packs, legs & floor */
    const swAng = sw > 0 ? (sw > 0.78 ? -((1 - sw) / 0.22) * 0.44 : Math.sin((sw / 0.78) * Math.PI) * 1.16) : 0;
    const actSin = Math.sin(act * Math.PI);
    const flailY = ak === 'flail' ? (T.flailDir || 1) * actSin * 1.18 : 0;
    const slamX = ak === 'slam' ? (act > 0 ? -actSin * 0.46 : air ? 0.34 : 0) : 0;
    const kickX = ak === 'kick' ? -actSin * 0.38 : 0;
    const uncoil = ak === 'uncoil' ? actSin * 0.82 : 0;
    const moodY = Math.sin(t * 13.5) * 0.2 * joy + wagB * 0.3;
    const postureX = Math.sin(ready * Math.PI) * 0.1 + joy * 0.05 + sleepy * 0.05 - (T.cdK || 0) * 0.04 - hurt * 0.05 - armRec * 0.07;
    const meanW = (n - 1) * 0.5 + 0.45;

    let cumX = 0;
    for (let i = 0; i < n; i++) {
      const g = T.segs[i], k = (i + 1) / n;
      /* progressive distal weight: base stays gentle near tailCollar while tip whips freely in open space */
      const w = (i + 0.45) / (meanW * n);
      const waveY = Math.sin(t * freq - i * lag) * amp * (0.55 + k * 0.65);
      const rawY = waveY + (T.yaw * 1.45 + swAng + flailY + moodY) * w + (uncoil ? clamp(T.aimYaw || 0, -1.1, 1.1) * 0.42 * w : 0);
      const dynY = clamp(rawY, -0.46, 0.46);
      const stowY = !T.noKink && n > 3 ? (i ? (i % 2 ? -0.42 : 0.42) : 0.22) : 0;
      g.rotation.y = dynY * live + stow * stowY;

      const r0 = T.rest[i] * (1 - flatK * (i ? 0.7 : 0.35)) * (1 - uncoil);
      const rawX = Math.sin(t * 1.7 + i * 0.8) * 0.02 * k + (dip * (gait === 'heavy' ? 0.22 : 0.12) + slamX + kickX) * w + (i === 0 ? postureX : postureX * 0.3);
      const dynX = clamp(rawX, -0.36, 0.36);
      const stowX = i === 0 ? Math.min(0.2, Math.max(T.rest[0], 0.14)) : T.rest[i] * 0.55;
      g.rotation.x = (r0 + dynX) * live + stow * stowX;
      g.rotation.z = gait === 'aquatic' ? (-turn * 0.18 * k + Math.cos(t * freq - i * lag) * 0.035 * sp) * live : 0;
      cumX += g.rotation.x;
    }

    /* autotomy severing & sprout regrowth on seg[1] */
    if (T.segs[1]) {
      const sev = stow > 0 ? 0 : clamp(T.severed || 0, 0, 1);
      T.segs[1].scale.setScalar(sev > 0 ? Math.max(0.001, 1 - sev) : 1);
    }
    T.root.scale.set((T.kx ?? T.k ?? 1) * sk, (T.ky ?? T.k ?? 1) * sk, (T.kz ?? T.k ?? 1) * sk);

    /* articulated sub-part movers */
    if (T.movers) for (let j = 0; j < T.movers.length; j++) {
      const m = T.movers[j], nd = m.node;
      switch (m.kind) {
        case 'fanBlade':
          nd.rotation.y = m.rest * (1 + sp * 0.22 + (skate ? 0.36 : 0) + Math.max(actSin, sw > 0 ? 0.7 : 0) * 0.72) * (1 - stow * 0.7);
          break;
        case 'quill': {
          const el = (heat * 0.45 + actSin * 0.55) * live;
          nd.rotation.x = m.restX + el * 0.38 + Math.sin(t * 18 + m.side) * heat * 0.04 * live;
          nd.rotation.y = m.restY * (1 + el * 0.52);
          break;
        }
        case 'turret': {
          const targetY = T.aimActive ? clamp(T.aimYaw || 0, -0.95, 0.95) : Math.sin(t * 0.95) * 0.3 * (1 - sleepy);
          T._tyaw = damp(T._tyaw || 0, targetY * live, 11, dt);
          nd.rotation.y = T._tyaw;
          nd.rotation.x = clamp(-cumX * 0.85 + rec * 0.14 * live, -1.05, 0.15);
          break;
        }
        case 'recoil':
          nd.position.z = -0.18 + rec * 0.045 * live;
          break;
        case 'vaneSpin':
          m.ang = (m.ang || 0) + dt * (1.8 + sp * 4.2 + rec * 14 + actSin * 9) * live;
          nd.rotation.y = m.ang;
          break;
        case 'rattle': {
          const buzz = (0.025 + near * 0.13 + (sw > 0 ? 0.16 : 0) + joy * 0.08) * live;
          nd.rotation.y = Math.sin(t * 50) * buzz;
          nd.rotation.x = Math.cos(t * 43) * buzz * 0.7;
          break;
        }
        case 'vane':
          nd.rotation.y = clamp(-turn * (skate ? 0.72 : 0.42) + Math.sin(t * freq) * 0.07 * sp, -0.58, 0.58) * live;
          break;
        case 'vernier':
          nd.rotation.y = clamp(turn * 0.42, -0.45, 0.45) * live;
          nd.scale.setScalar(1 + actSin * 0.22 * live);
          break;
        case 'claw':
          nd.rotation.x = (Math.sin(t * 2.6) * 0.1 - actSin * 0.36) * live;
          break;
        case 'slip':
          nd.rotation.x = (0.16 + Math.sin(t * (5 + sp * 9)) * (0.08 + sp * 0.16)) * live;
          nd.rotation.y = (-0.34 + Math.cos(t * (4 + sp * 7)) * (0.1 + sp * 0.14)) * live;
          break;
        case 'spinZ':
          m.ang = (m.ang || 0) + dt * (1.5 + actSin * 7) * live;
          nd.rotation.z = m.ang;
          break;
        case 'pulse':
          nd.scale.setScalar(1 + (Math.sin(t * 4.2 + (m.phase || 0)) * 0.07 + actSin * 0.18) * live);
          break;
        case 'frond': {
          const chg = T.chargeK || 0;
          nd.rotation.y = (m.side * 0.26 + Math.sin(t * (3.2 + sp * 5 + chg * 6) + m.phase) * (0.11 + sp * 0.13 + chg * 0.08)) * live;
          nd.rotation.x = Math.cos(t * (2.6 + sp * 4) + m.phase) * (0.05 + sp * 0.08) * live;
          break;
        }
        case 'swing':
          nd.rotation.z = clamp(T.yaw * 0.7 + Math.sin(t * 3.1) * (0.05 + sp * 0.1), -0.38, 0.38) * live;
          nd.rotation.x = (-0.06 + Math.cos(t * 2.7) * 0.05 * sp - actSin * 0.34) * live;
          break;
        case 'pump': {
          const sq = actSin * 0.18 * live;
          nd.scale.set(1 + sq, 1 + sq, 1 - sq * 0.7);
          break;
        }
        case 'exhaustCap': {
          const hk = clamp(heat * 0.85 + actSin * 0.65, 0, 1) * live;
          nd.rotation.x = hk * 0.92 + (heat > 0.62 ? Math.sin(t * 36 + m.side) * 0.14 * live : 0);
          break;
        }
        case 'davitSwing':
          nd.rotation.z = clamp(T.yaw * 0.85 + Math.sin(t * 2.5) * (0.06 + sp * 0.12), -0.42, 0.42) * live;
          nd.rotation.x = (-0.08 + Math.cos(t * 2.2) * 0.06 * sp - actSin * 0.32) * live;
          nd.rotation.y = t * 0.8 * live;
          break;
        case 'hoodRib': {
          const fl = clamp((T.near || 0) * 0.55 + actSin * 0.8 + sp * 0.15, 0, 1) * live;
          nd.rotation.y = m.side * (0.16 + fl * 0.52);
          break;
        }
        case 'catapult':
          nd.rotation.x = (-0.12 + Math.sin(t * 2.1) * 0.05 + actSin * 0.78) * live;
          break;
        case 'piston':
          nd.position.z = m.baseZ - actSin * 0.24 * live;
          break;
        case 'triClaw':
          nd.rotation.x = (0.14 + Math.sin(t * 2.8 + m.phase) * 0.1 - actSin * 0.42) * live;
          break;
        case 'twinWhip':
          nd.rotation.y = (-m.side * (0.24 - actSin * 0.52) + Math.sin(t * (3.6 + sp * 5) + m.side) * (0.12 + sp * 0.14)) * live;
          nd.rotation.x = Math.cos(t * 3.1 + m.side) * 0.08 * sp * live;
          break;
        case 'skeg':
          nd.rotation.x = (skate || act > 0 ? -0.16 : Math.sin(t * 3) * 0.03 * sp) * live;
          nd.rotation.z = clamp(-turn * 0.22, -0.25, 0.25) * live;
          break;
        case 'wheelSpin':
          m.ang = (m.ang || 0) - dt * (1.2 + sp * 18 + (skate ? 10 : 0) + actSin * 14) * live;
          nd.rotation.x = m.ang;
          break;
        case 'spoolSpin':
          m.ang = (m.ang || 0) - dt * (0.8 + sp * 6 + (skate ? 18 : 0) + actSin * 20) * live;
          nd.rotation.x = m.ang;
          break;
        case 'puffPop': {
          const cd = (T.cdK || 0) * live;
          const pop = Math.max(actSin, Math.sin(ready * Math.PI)) * 0.26 * live;
          nd.scale.set(1 + pop - cd * 0.1, 1 + pop - cd * 0.1, 1 - cd * 0.34 + pop * 0.8);
          break;
        }
        case 'bivalve': {
          const open = (T.wardUp === false ? 0.08 : 0.42) + actSin * 0.22;
          nd.rotation.x = m.side * open * live + stow * m.side * 0.08;
          break;
        }
        case 'outrigger': {
          const pl = clamp(T.plantedK || 0, 0, 1) * live;
          nd.rotation.x = (0.18 - pl * 0.48) * live;
          nd.rotation.y = -m.side * (0.14 + pl * 0.28) * live;
          break;
        }
        case 'clapper':
          nd.rotation.y = clamp((T.aimYaw || 0) * 0.45, -0.45, 0.45) * live;
          nd.rotation.x = (Math.sin(t * 2.2) * 0.04 * sp + actSin * 0.42) * live;
          break;
        case 'fleeceSwell': {
          const swl = (0.88 + clamp(T.chargeK || 0, 0, 1) * 0.36 + actSin * 0.2) * (1 - stow * 0.3);
          nd.scale.setScalar(swl);
          break;
        }
        case 'clapFlipper':
          nd.rotation.y = -m.side * (0.34 - actSin * 0.48 + Math.sin(t * (3 + sp * 4)) * 0.08) * live;
          break;
        case 'allyTrack': {
          const ty = T.aimActive ? clamp(T.aimYaw || 0, -1.2, 1.2) : Math.sin(t * 1.4) * 0.35;
          T._ayaw = damp(T._ayaw || 0, ty * live, 9, dt);
          nd.rotation.y = T._ayaw;
          break;
        }
        case 'metronome': {
          const ph = ((T.beatT !== undefined ? T.beatT : t) / 1.2) * Math.PI;
          nd.rotation.z = Math.sin(ph) * 0.56 * live;
          const apex = Math.pow(Math.abs(Math.sin(ph)), 8);
          nd.scale.setScalar(1 + (apex * 0.1 + actSin * 0.2) * live);
          break;
        }
      }
    }
    }
  }
  if (M) for (const m of M.movers) {
    const n = m.node, flare = (M.flareT = Math.max(0, (M.flareT || 0) - dt * 0.6));
    if (m.kind === 'wing') n.rotation.z = (m.rest + m.side * (Math.sin(t * 2.4) * 0.05 - sp * 0.3 - flare * 0.35)) * live + stow * m.side * 1.45;
    else if (m.kind === 'spin') n.rotation.y = t * 1.8;
    else if (m.kind === 'canopy') { n.rotation.y = t * 0.5; n.scale.setScalar((1 - stow * 0.75) * (M.down ? 0.45 : 1)); }
    else if (m.kind === 'frill') { const k = 0.55 + Math.min(1, flare * 1.6) * 0.6; n.scale.set(k * (1 - stow * 0.6), 0.6 + Math.min(1, flare * 1.6) * 0.5, 1); }
    else if (m.kind === 'flag') n.rotation.y = Math.sin(t * 3 + 1) * 0.3 - sp * 0.4;
    else { n.rotation.x = Math.sin(t * 2 + 0.5) * 0.04 - sp * 0.12 - flare * 0.2; n.scale.y = 1 - stow * 0.6; }
  }
}
