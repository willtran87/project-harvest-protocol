// Tails and mantles: two small working slots at the rear of the hull and on its upper back.
// A tail hangs off the rear and does one clear thing (sweep, steer, grab, a third gun...); a mantle rides the upper back
// (wings, crest, fin, parasol) and does one clear thing too. Data and builders live here; mech.js seats them, tailfx.js runs them.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';
import { Theme } from '../core/theme.js';
import { TM_PARTS } from './tailmantle-data.js';
export { TAIL_PARTS, MANTLE_PARTS, TM_PARTS } from './tailmantle-data.js';

const hz = () => Theme.idx === 1;
const BY = Object.fromEntries(TM_PARTS.map((p) => [p.id, p]));
const SP_TAIL = Object.fromEntries(TM_PARTS.filter((p) => p.kind === 'tail' && p.species).map((p) => [p.species, p.id]));
// the tail a species grows by nature, if it has one (held frames wear it without it being in their loadout)
export const speciesTail = (sp) => (sp && SP_TAIL[sp]) || null;

// A chain of segments running back (-z) from the mount. Each segment is its own node so the tail can curl and sway.
function chain(pal, mat, n, len, r0, r1, col, col2, droop = 0.12, flat = 1) {
  const root = new THREE.Group(), segs = []; let par = root;
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); g.position.z = i ? -len : 0; g.rotation.x = i ? droop : droop * 0.5; par.add(g);
    const k0 = i / n, k1 = (i + 1) / n, ra = r0 + (r1 - r0) * k0, rb = r0 + (r1 - r0) * k1, b = new Builder(pal);
    b.cyl(i % 2 && col2 ? col2 : col, rb, ra, len * 1.04, 7, 0, 0, -len / 2, Math.PI / 2, 0, 0);
    const m = b.build(mat); m.scale.y = flat; g.add(m);
    segs.push(g); par = g;
  }
  return { root, segs, tip: par, len };
}

export function buildTail(id, pal, mat) {
  const p = BY[id]; if (!p || id === 'tl_none') return null;
  const war = hz(), K = 'K', L = war ? 'SL' : 'L', G = 'G';
  let C; const tipB = new Builder(pal);
  const tip = () => { const m = tipB.build(mat); C.tip.add(m); m.position.z = -C.len; return m; };
  switch (id) {
    case 'tl_paddle': C = chain(pal, mat, 2, 0.26, 0.11, 0.09, war ? 'PD' : 'cake', null, 0.2); tipB.cbox(war ? 'P' : 'crust', 0.52, 0.07, 0.62, 0, 0, -0.3, 0.06); tipB.cbox(war ? K : 'seed', 0.44, 0.03, 0.5, 0, 0.045, -0.3, 0.04); if (war) for (const x of [-0.18, 0.18]) tipB.cyl(L, 0.03, 0.03, 0.03, 6, x, 0.07, -0.12); tip(); break;
    case 'tl_shark': C = chain(pal, mat, 3, 0.24, 0.15, 0.07, war ? 'P' : 'S', null, 0.02, 1.25); tipB.cone(war ? 'PD' : 'SD', 0.2, 0.5, 4, 0, 0.22, -0.12, -0.5, 0, 0); tipB.cone(war ? 'PD' : 'SD', 0.14, 0.32, 4, 0, -0.14, -0.1, 0.5 + Math.PI, 0, 0); tip().scale.x = 0.3; break;
    case 'tl_cheetah': C = chain(pal, mat, 6, 0.2, 0.075, 0.045, war ? 'P' : 'cake', war ? 'PD' : 'syrup', 0.06); tipB.ball(war ? L : 'cream', 0.07, 1, 0, 0, -0.03); tip(); break;
    case 'tl_curl': C = chain(pal, mat, 7, 0.15, 0.09, 0.035, war ? 'P' : 'lettuce', war ? 'PD' : 'S', -0.44); tipB.ball(war ? G : 'tomato', 0.05, 0, 0, 0, 0); tip(); break; // curls up and over, away from the hull (curling down buried it on round bodies)
    case 'tl_brush': C = chain(pal, mat, 3, 0.2, 0.1, 0.16, war ? 'PD' : 'crust', null, -0.08); tipB.ball(war ? 'P' : 'crust', 0.24, 1, 0, 0, -0.16, 0.9, 0.9, 1.5); tipB.ball(war ? L : 'cream', 0.16, 1, 0, 0, -0.44, 0.9, 0.9, 1.1); tip(); break;
    case 'tl_rudder': C = chain(pal, mat, 4, 0.2, 0.12, 0.06, war ? 'P' : 'icing', war ? 'PD' : 'cream', 0.05, 0.7); tipB.cbox(war ? 'PD' : 'icing', 0.05, 0.3, 0.3, 0, 0, -0.14, 0.03); tip(); break;
    case 'tl_fan': C = chain(pal, mat, 3, 0.17, 0.14, 0.11, war ? 'P' : 'tomato', war ? 'PD' : 'S', 0.14, 0.7); for (let i = -2; i <= 2; i++) tipB.cbox(war ? (i % 2 ? 'PD' : 'P') : (i % 2 ? 'tomato' : 'salmon'), 0.15, 0.04, 0.34, i * 0.13, 0, -0.16 + Math.abs(i) * 0.03, 0.03, 0, -i * 0.28, 0); tip(); break;
    case 'tl_stripe': C = chain(pal, mat, 5, 0.2, 0.09, 0.07, war ? 'P' : 'taco', war ? K : 'meat', 0.1); tipB.ball(war ? K : 'meat', 0.09, 1, 0, 0, -0.04); tip(); break;
    case 'tl_newt': C = chain(pal, mat, 6, 0.18, 0.11, 0.03, war ? 'P' : 'noodle', null, 0.16, 1.2); tipB.ball(war ? G : 'broth', 0.04, 0, 0, 0, 0); tip(); break;
    case 'tl_rattle': C = chain(pal, mat, 5, 0.17, 0.08, 0.06, war ? 'P' : 'S', war ? 'PD' : 'SD', -0.14); for (let i = 0; i < 3; i++) tipB.ball(war ? L : 'syrup', 0.08 - i * 0.012, 0, 0, 0, -0.06 - i * 0.1); tip(); break;
    case 'tl_weight': C = chain(pal, mat, 2, 0.2, 0.06, 0.06, war ? K : 'wood', null, 0.3); tipB.cbox(war ? 'PD' : 'bun', 0.3, 0.26, 0.34, 0, -0.04, -0.2, 0.08); tipB.torus(war ? L : 'woodD', 0.1, 0.025, 0, 0.12, -0.2, 0, 0, 0, 8); tip(); break;
    case 'tl_boom': C = chain(pal, mat, 4, 0.24, 0.035, 0.02, war ? K : 'wood', null, -0.1); tipB.cbox(war ? 'PD' : 'butter', 0.24, 0.02, 0.1, 0, 0.02, -0.04, 0.01); tipB.gball(G, 2, 0.04, 0, 0, 0.07, -0.04); tip(); break;
    case 'tl_hook': C = chain(pal, mat, 3, 0.2, 0.05, 0.04, war ? K : 'wood', null, 0.25); tipB.torus(war ? L : 'pot', 0.12, 0.03, 0, -0.08, -0.06, 0, Math.PI / 2, 0, 10); tip(); break;
    default: /* tl_sting */ C = chain(pal, mat, 4, 0.22, 0.09, 0.07, war ? 'PD' : 'pot', war ? K : 'woodD', -0.42); tipB.cbox(war ? 'P' : 'tomato', 0.2, 0.2, 0.26, 0, 0, -0.1, 0.05); tipB.cyl(war ? K : 'pot', 0.045, 0.045, 0.3, 6, 0, 0, -0.34, Math.PI / 2, 0, 0); tipB.gball(G, 2, 0.035, 0, 0, 0.12, -0.08); tip(); break;
  }
  // the socket: a collar the tail grows out of, so it never reads as stuck on
  const cb = new Builder(pal); cb.cyl(war ? K : 'woodD', 0.17, 0.2, 0.1, 8, 0, 0, 0.02, Math.PI / 2, 0, 0); if (war) cb.torus(L, 0.17, 0.02, 0, 0, -0.03, 0, 0, 0, 8);
  const collar = cb.build(mat); collar.name = 'tailCollar'; C.root.add(collar);
  C.root.name = 'tail'; C.part = p; C.rest = C.segs.map((s) => s.rotation.x);
  return C;
}

export function buildMantle(id, pal, mat) {
  const p = BY[id]; if (!p || id === 'mt_none') return null;
  const war = hz(), K = 'K', L = war ? 'SL' : 'L', G = 'G', root = new THREE.Group(), movers = [];
  const base = new Builder(pal); base.cbox(war ? K : 'woodD', 0.3, 0.07, 0.22, 0, 0.03, 0, 0.03); if (war) for (const x of [-0.11, 0.11]) base.cyl(L, 0.025, 0.025, 0.03, 6, x, 0.075, 0.07);
  const bm = base.build(mat); bm.name = 'mantleBase'; root.add(bm);
  const wing = (side, span, chord, col, col2, ribs) => { const g = new THREE.Group(); g.position.set(side * 0.1, 0.1, -0.02); const b = new Builder(pal);
    b.cyl(war ? K : 'woodD', 0.03, 0.022, span, 6, side * span / 2, 0.02, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < ribs; i++) { const k = (i + 0.5) / ribs, w = chord * (1 - k * 0.55); b.cbox(i % 2 ? col2 : col, span / ribs * 0.96, 0.03, w, side * span * k, 0, -w / 2 + 0.02, 0.015); }
    g.add(b.build(mat)); g.rotation.z = side * 0.5; root.add(g); movers.push({ node: g, side, kind: 'wing', rest: side * 0.5 }); };
  switch (id) {
    case 'mt_bat': for (const s of [1, -1]) wing(s, 0.62, 0.44, war ? 'PD' : 'berryD', war ? 'P' : 'berry', 3); break;
    case 'mt_goose': for (const s of [1, -1]) wing(s, 0.9, 0.5, war ? 'P' : 'cream', war ? 'PL' : 'lettuce', 5); break;
    case 'mt_plume': { const b = new Builder(pal); for (let i = -2; i <= 2; i++) b.cbox(war ? (i % 2 ? 'P' : 'PL') : (i % 2 ? 'icing' : 'cake'), 0.1, 0.62 - Math.abs(i) * 0.08, 0.04, i * 0.13, 0.36, -0.03 - Math.abs(i) * 0.03, 0.03, 0, 0, -i * 0.2); b.gball(G, 1.6, 0.045, 0, 0, 0.72, -0.03); const g = new THREE.Group(); g.add(b.build(mat)); root.add(g); movers.push({ node: g, kind: 'fan' }); break; }
    case 'mt_dorsal': { const b = new Builder(pal); b.cone(war ? 'P' : 'S', 0.2, 0.62, 4, 0, 0.36, -0.06, -0.3, 0, 0); if (war) b.cbox(K, 0.03, 0.3, 0.2, 0, 0.2, -0.06, 0.01); const m = b.build(mat); m.scale.x = 0.28; root.add(m); break; }
    case 'mt_frill': { const b = new Builder(pal); for (let i = -3; i <= 3; i++) b.cbox(war ? (i % 2 ? 'PD' : 'tomato') : (i % 2 ? 'lettuce' : 'cheese'), 0.12, 0.42, 0.03, i * 0.11, 0.26, -0.04, 0.02, 0, 0, -i * 0.26); const g = new THREE.Group(); g.add(b.build(mat)); g.scale.set(0.55, 0.6, 1); root.add(g); movers.push({ node: g, kind: 'frill' }); break; }
    case 'mt_shell': { const b = new Builder(pal); for (let i = 0; i < 3; i++) b.cbox(war ? (i % 2 ? 'PD' : 'P') : (i % 2 ? 'crust' : 'toast'), 0.44 - i * 0.07, 0.12, 0.2, 0, 0.1 + i * 0.02, 0.14 - i * 0.2, 0.05, -0.08 * (i - 1), 0, 0); if (war) for (const x of [-0.15, 0.15]) b.cyl(L, 0.03, 0.03, 0.03, 6, x, 0.18, 0.14); root.add(b.build(mat)); break; }
    case 'mt_mane': { const b = new Builder(pal); for (let i = 0; i < 6; i++) b.cone(war ? (i % 2 ? 'P' : 'PL') : (i % 2 ? 'cream' : 'butter'), 0.09, 0.34 - Math.abs(i - 2.5) * 0.03, 5, (i % 2 ? 0.06 : -0.06), 0.24, 0.16 - i * 0.09, -0.35, 0, (i % 2 ? -0.2 : 0.2)); const g = new THREE.Group(); g.add(b.build(mat)); root.add(g); movers.push({ node: g, kind: 'mane' }); break; }
    case 'mt_fin': { const b = new Builder(pal); for (let i = -2; i <= 2; i++) b.cbox(war ? (i % 2 ? L : 'PD') : (i % 2 ? 'cream' : 'tomato'), 0.03, 0.34, 0.26, i * 0.07, 0.24, -0.02, 0.01); root.add(b.build(mat)); break; }
    case 'mt_sensor': { const b = new Builder(pal); b.cyl(war ? K : 'wood', 0.03, 0.035, 0.5, 6, 0, 0.3, 0); const g = new THREE.Group(); g.position.y = 0.56; const hb = new Builder(pal); hb.cbox(war ? 'PD' : 'pot', 0.26, 0.1, 0.12, 0, 0, 0, 0.03); hb.gbox(G, 2, 0.2, 0.05, 0.02, 0, 0, 0.065); g.add(hb.build(mat)); root.add(b.build(mat)); root.add(g); movers.push({ node: g, kind: 'spin' }); break; }
    case 'mt_parasol': { const b = new Builder(pal); b.cyl(war ? K : 'wood', 0.025, 0.03, 0.62, 6, 0, 0.36, 0); const g = new THREE.Group(); g.position.y = 0.66; const cb = new Builder(pal); if (war) { cb.cyl('PD', 0.46, 0.5, 0.05, 8, 0, 0, 0); cb.gcyl(G, 1.6, 0.48, 0.48, 0.015, 8, 0, -0.03, 0); } else { cb.cone('tomato', 0.5, 0.2, 8, 0, 0.06, 0); cb.cone('cream', 0.5, 0.2, 8, 0, 0.058, 0, 0, Math.PI / 8, 0); } g.add(cb.build(mat)); root.add(b.build(mat)); root.add(g); movers.push({ node: g, kind: 'canopy' }); break; }
    default: /* mt_banner */ { const b = new Builder(pal); b.cyl(war ? K : 'wood', 0.022, 0.028, 0.86, 6, 0, 0.46, 0); b.ball(war ? G : 'butter', 0.04, 0, 0, 0.9, 0); const g = new THREE.Group(); g.position.set(0, 0.74, 0); const fb = new Builder(pal); for (let i = 0; i < 3; i++) fb.cbox(war ? (i % 2 ? 'PD' : 'tomato') : ['tomato', 'butter', 'lettuce'][i], 0.03, 0.2 - i * 0.03, 0.14, 0, -0.02 - i * 0.01, -0.09 - i * 0.14, 0.01); g.add(fb.build(mat)); root.add(b.build(mat)); root.add(g); movers.push({ node: g, kind: 'flag' }); break; }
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
  const t = (mech._tmT = (mech._tmT || 0) + dt), stow = mech.stw ? Math.max(0, Math.min(1, (mech.stw.tail ?? mech.stw.back) || 0)) : 0, sp = s ? Math.min(1, Math.hypot(s.vx || 0, s.vz || 0) / 9) : 0;
  let turn = 0; if (s && s.heading !== undefined && dt > 0) { let d = s.heading - (mech._tmH ?? s.heading); d = Math.atan2(Math.sin(d), Math.cos(d)); mech._tmH = s.heading; turn = Math.max(-1, Math.min(1, d / dt * 0.25)); }
  if (T) {
    const n = T.segs.length, sw = (T.sweepT = Math.max(0, (T.sweepT || 0) - dt * 3.2));
    T.yaw = (T.yaw || 0) + ((-turn * 0.5) - (T.yaw || 0)) * Math.min(1, dt * 6); // counter-swing in a turn
    for (let i = 0; i < n; i++) {
      const g = T.segs[i], k = (i + 1) / n;
      g.rotation.y = (Math.sin(t * (2.2 + sp * 4) - i * 0.7) * (0.05 + sp * 0.07) + T.yaw / n * 1.6 + Math.sin(sw * Math.PI) * 2.4 / n) * (1 - stow) + stow * (n > 3 ? (i ? (i % 2 ? -0.7 : 0.7) : 0.35) : 0); // (a short tail with a big tip stays straight: kinked, the tip swung into the hull)
      // stowed: drawn in short behind the hull, cocked up and kinked link against link (hanging straight down, it went through the legs and the floor)
      g.rotation.x = T.rest[i] + stow * (i ? 0 : n > 3 ? 0.5 : 0.2) + Math.sin(t * 1.7 + i) * 0.02 * k;
    }
    T.root.scale.setScalar((T.k || 1) * (1 - stow * 0.42));
  }
  if (M) for (const m of M.movers) {
    const n = m.node, flare = (M.flareT = Math.max(0, (M.flareT || 0) - dt * 0.6));
    if (m.kind === 'wing') n.rotation.z = (m.rest + m.side * (Math.sin(t * 2.4) * 0.05 - sp * 0.3 - flare * 0.35)) * (1 - stow) + stow * m.side * 1.45;
    else if (m.kind === 'spin') n.rotation.y = t * 1.8;
    else if (m.kind === 'canopy') { n.rotation.y = t * 0.5; n.scale.setScalar((1 - stow * 0.75) * (M.down ? 0.45 : 1)); }
    else if (m.kind === 'frill') { const k = 0.55 + Math.min(1, flare * 1.6) * 0.6; n.scale.set(k * (1 - stow * 0.6), 0.6 + Math.min(1, flare * 1.6) * 0.5, 1); }
    else if (m.kind === 'flag') n.rotation.y = Math.sin(t * 3 + 1) * 0.3 - sp * 0.4;
    else { n.rotation.x = Math.sin(t * 2 + 0.5) * 0.04 - sp * 0.12 - flare * 0.2; n.scale.y = 1 - stow * 0.6; }
  }
}
