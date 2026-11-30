// @ts-check
// Places: what makes one mission's level its own. Six arenas (palette, floor, shape family) serve ten missions, so the later
// four are given a place of their own here: district names, what the districts are dressed with, and a centrepiece.
// Every district of every level also gets one tall signature piece that matches its name and can be seen from the hub.
import * as THREE from 'three';
import { Builder } from '../gfx/build.js';

const H = Math.PI / 2, TAU = Math.PI * 2;

// extra district kinds: [props that dress it, floor tint in the market, floor tint in the war layer]
export const PLACE_KIND = {
  parade: [['balloons', 'barrier', 'lamp', 'stall'], 0xffd070, 0x3a5a6a],
  banquet: [['counter', 'vat', 'steamer', 'wok'], 0xf0d8a8, 0x5a3a22],
  fair: [['booth', 'balloons', 'umbrella', 'lamp'], 0xff9ad0, 0x5a2a6a],
  vault: [['iceblock', 'pillar', 'lamp', 'barrier'], 0xe8c8f0, 0x4a2a5a],
};

// [market name, war name, kind]; the first is the hub
export const PLACES = {
  parade: { center: 'parade', names: [
    ['Grandstand Row', 'REVIEW STAND', 'plaza'], ['Float Yard', 'MARSHALLING YARD', 'yard'], ['Ribbon Mile', 'CONVOY MILE', 'parade'],
    ['Brass Band Corner', 'SIGNAL CORNER', 'court'], ['Confetti Works', 'MUNITIONS WORKS', 'parade'], ['Lemonade Steps', 'FUEL STEPS', 'garden'], ['Bunting Wharf', 'SIGNAL WHARF', 'dock']] },
  banquet: { center: 'banquet', indoor: true, names: [
    ['The Pass', 'CONTROL DECK', 'banquet'], ['Roast Hall', 'FURNACE HALL', 'kitchen'], ['Wine Cellar', 'COOLANT CELLAR', 'ice'],
    ['Bakehouse', 'FOUNDRY', 'kitchen'], ['Scullery', 'WASH BAY', 'banquet'], ['Larder', 'MAGAZINE', 'yard'], ['Sugar Loft', 'POWDER LOFT', 'banquet']] },
  nightfair: { center: 'nightfair', names: [
    ['Midway', 'STAGING MIDWAY', 'plaza'], ['Helter Skelter', 'WATCH SPIRE', 'fair'], ['Hall of Mirrors', 'DECOY HALL', 'fair'],
    ['Toffee Apple Row', 'ORDNANCE ROW', 'bazaar'], ['Big Top', 'COMMAND TENT', 'fair'], ['Coconut Shy', 'PROVING RANGE', 'garden']] },
  vault: { center: 'vault', names: [
    ['The Long Table', 'CHORUS CORE', 'vault'], ['Place Card Hall', 'NODE HALL', 'vault'], ['Frozen Larder', 'CRYO LARDER', 'ice'],
    ['Candle Walk', 'CONDUIT WALK', 'plaza'], ['Nursery Wing', 'HATCHERY WING', 'vault'], ['Cold Cellar', 'DEEP STORE', 'ice']] },
  // the first kitchen mission keeps its names; it is marked as indoors
  kitchen: { indoor: true },
};

// ---------------------------------------------------------------- centrepieces
// -> { group, boxes:[{x,z,hx,hz,h}], update(dt,t) }  (same contract as landmarks.js)
function dais(b, P, r, horror) {
  b.cyl(horror ? P.stoneD : P.stone, r, r + 0.3, 0.5, 20, 0, 0.25, 0); b.cyl(horror ? P.metalD : P.cloth2, r - 0.5, r - 0.3, 0.3, 20, 0, 0.62, 0);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.box(horror ? P.accent : (i % 2 ? P.cloth1 : P.cloth3), 0.5, 0.12, 0.28, Math.cos(a) * (r - 0.1), 0.52, Math.sin(a) * (r - 0.1), 0, -a + H, 0); }
}
export const PLACE_CENTER = {
  // A reviewing stand: tiered steps round a tall flagstaff, with a ring of pennants that turns.
  parade(P, horror) {
    const group = new THREE.Group(), b = new Builder(P); dais(b, P, 4.3, horror);
    for (let k = 0; k < 3; k++) b.cyl(horror ? P.metal : P.wood, 3.2 - k * 0.8, 3.4 - k * 0.8, 0.5, 16, 0, 1.0 + k * 0.5, 0);
    b.cyl(horror ? P.metalD : 0xfaf3e4, 0.22, 0.3, 8.5, 8, 0, 6.2, 0); b.ball(horror ? P.glow : 0xffd84a, 0.42, 1, 0, 10.6, 0);
    if (horror) { b.gbox(P.glow, 2.2, 2.4, 0.3, 0.3, 0, 8.6, 0); b.gbox(P.glow, 2.2, 0.3, 0.3, 2.4, 0, 7.6, 0); for (let i = 0; i < 4; i++) b.box(P.metal, 0.12, 4.2, 0.12, Math.cos(i * H) * 1.5, 3.6, Math.sin(i * H) * 1.5, 0.3 * Math.sin(i * H), 0, -0.3 * Math.cos(i * H)); }
    else for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box([P.cloth1, P.cloth2, P.cloth3][i % 3], 0.1, 2.6, 1.3, Math.cos(a) * 1.0, 4.2, Math.sin(a) * 1.0, 0, -a, 0); }
    group.add(b.build());
    const sb = new Builder(P), spin = new THREE.Group();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; sb.cyl(horror ? P.metalD : 0xfaf3e4, 0.03, 0.03, 3.0, 4, Math.cos(a) * 1.5, 8.2, Math.sin(a) * 1.5, 0.5 * Math.sin(a), 0, -0.5 * Math.cos(a)); if (horror) sb.gbox(P.glow2 || P.glow, 1.8, 0.3, 0.5, 0.06, Math.cos(a) * 2.9, 7.0, Math.sin(a) * 2.9, 0, -a, 0); else sb.box([P.cloth1, P.cloth3, P.food1, P.cloth2][i % 4], 0.6, 0.9, 0.05, Math.cos(a) * 2.9, 6.9, Math.sin(a) * 2.9, 0, -a, 0); }
    spin.add(sb.build()); group.add(spin);
    return { group, boxes: [{ x: 0, z: 0, hx: 4.4, hz: 4.4, h: 1.0 }, { x: 0, z: 0, hx: 2.6, hz: 2.6, h: 2.6 }], update(dt) { spin.rotation.y += dt * (horror ? 1.6 : 0.5); } };
  },
  // The pass: a round serving table under a great cloche that lifts and settles (war: a control drum under a radar head).
  banquet(P, horror) {
    const group = new THREE.Group(), b = new Builder(P); dais(b, P, 4.4, horror);
    b.cyl(horror ? P.metalD : P.wood, 3.3, 3.3, 0.9, 18, 0, 1.25, 0); b.cyl(horror ? P.metal : 0xfaf3e4, 3.5, 3.5, 0.14, 18, 0, 1.78, 0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; if (horror) b.gbox(i % 2 ? P.glow : (P.glow2 || P.glow), 1.8, 0.5, 0.3, 0.06, Math.cos(a) * 3.32, 1.3, Math.sin(a) * 3.32, 0, -a + H, 0); else { b.cyl(0xfaf3e4, 0.36, 0.36, 0.05, 10, Math.cos(a) * 2.7, 1.9, Math.sin(a) * 2.7); b.ball([P.food1, P.food2, P.food3, P.cloth3][i % 4], 0.2, 0, Math.cos(a) * 2.7, 2.05, Math.sin(a) * 2.7); } }
    for (let i = 0; i < 4; i++) { const a = i * H + 0.78; b.cyl(horror ? P.metal : P.woodD, 0.12, 0.12, 5.4, 6, Math.cos(a) * 2.2, 4.5, Math.sin(a) * 2.2); }
    b.torus(horror ? P.metal : P.woodD, 2.2, 0.1, 0, 7.2, 0);
    group.add(b.build());
    const cb = new Builder(P), lid = new THREE.Group();
    if (horror) { cb.cyl(P.metalD, 1.6, 1.9, 1.0, 12, 0, 0, 0); cb.cbox(P.metal, 3.6, 0.2, 1.4, 0, 0.9, 0, 0.04); cb.gbox(P.glow, 2.4, 3.0, 0.1, 0.5, 0, 1.05, 0); }
    else { cb.ball(0xd8dde4, 2.0, 2, 0, 0, 0, 1, 0.82, 1); cb.torus(0xb8bec8, 2.0, 0.09, 0, -0.1, 0); cb.ball(0xffd84a, 0.3, 1, 0, 1.75, 0); }
    lid.add(cb.build()); lid.position.y = 3.2; group.add(lid);
    return { group, boxes: [{ x: 0, z: 0, hx: 4.5, hz: 4.5, h: 1.0 }, { x: 0, z: 0, hx: 3.0, hz: 3.0, h: 6 }], update(dt, t = 0) { lid.position.y = 3.2 + (horror ? 2.4 : 1.2 + Math.sin(t * 0.8) * 1.0); lid.rotation.y += dt * (horror ? 1.4 : 0.25); } };
  },
  // A helter-skelter: a striped tower with a slide wound round it and a lamp that turns on top (war: a watch spire).
  nightfair(P, horror) {
    const group = new THREE.Group(), b = new Builder(P); dais(b, P, 4.2, horror);
    for (let k = 0; k < 6; k++) b.cyl(horror ? (k % 2 ? P.metalD : P.metal) : (k % 2 ? P.cloth1 : 0xfaf3e4), 2.0 - k * 0.2, 2.2 - k * 0.2, 1.5, 12, 0, 1.5 + k * 1.5, 0);
    for (let i = 0; i < 26; i++) { const a = i * 0.62, y = 1.2 + i * 0.3, r = 2.75 - i * 0.045; b.box(horror ? P.accent : (i % 2 ? P.cloth3 : P.cloth2), 1.25, 0.14, 0.8, Math.cos(a) * r, y, Math.sin(a) * r, 0, -a, 0.18); }
    b.cone(horror ? P.metalD : P.cloth2, 1.5, 1.6, 10, 0, 10.9, 0); if (!horror) b.ball(0xffd84a, 0.3, 1, 0, 11.9, 0);
    group.add(b.build());
    const sb = new Builder(P), spin = new THREE.Group();
    sb.gbox(horror ? P.glow : 0xffe6a0, horror ? 2.6 : 1.8, 0.5, 0.5, 2.2, 0, 10.0, 1.3); sb.gbox(horror ? P.glow : 0xffe6a0, horror ? 2.6 : 1.8, 0.5, 0.5, 2.2, 0, 10.0, -1.3);
    spin.add(sb.build()); group.add(spin);
    return { group, boxes: [{ x: 0, z: 0, hx: 4.3, hz: 4.3, h: 1.0 }, { x: 0, z: 0, hx: 2.5, hz: 2.5, h: 10 }], update(dt) { spin.rotation.y += dt * (horror ? 2.2 : 0.9); } };
  },
  // The vault: a frozen bell jar in a ring of tall candles (war: a cryo core in a ring of pylons).
  vault(P, horror) {
    const group = new THREE.Group(), b = new Builder(P); dais(b, P, 4.4, horror);
    b.cyl(horror ? P.metalD : 0xe8f4ff, 2.2, 2.6, 1.4, 14, 0, 1.4, 0);
    b.ball(horror ? P.metal : 0xcfe8ff, 2.4, 2, 0, 4.2, 0, 1, 1.25, 1); b.torus(horror ? P.accent : 0xffffff, 2.3, 0.1, 0, 2.2, 0);
    b.gball(horror ? P.glow : 0xffb8d8, horror ? 2.6 : 1.4, 1.1, 1, 0, 4.2, 0, 1, 1.4, 1);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, x = Math.cos(a) * 3.7, z = Math.sin(a) * 3.7, hgt = 3.2 + (i % 2) * 1.6;
      b.cyl(horror ? P.metalD : 0xfff6e0, 0.26, 0.3, hgt, 8, x, 0.9 + hgt / 2, z); b.gball(horror ? (P.glow2 || P.glow) : 0xffd060, horror ? 2.4 : 2.0, 0.24, 0, x, 1.15 + hgt, z, 1, 1.5, 1); }
    group.add(b.build());
    const sb = new Builder(P), spin = new THREE.Group();
    for (let i = 0; i < 3; i++) sb.torus(horror ? P.glow : 0xffffff, 2.9 + i * 0.25, 0.05, 0, 4.2, 0, H + (i - 1) * 0.5, 0, i * 1.0, 18);
    spin.add(sb.build()); group.add(spin);
    return { group, boxes: [{ x: 0, z: 0, hx: 4.5, hz: 4.5, h: 1.0 }, { x: 0, z: 0, hx: 2.5, hz: 2.5, h: 7 }], update(dt) { spin.rotation.y += dt * (horror ? 1.2 : 0.35); } };
  },
};

// ---------------------------------------------------------------- signature pieces
// One tall piece per district, drawn into the level's own builder at b.at(x, 0, z). Returns a footprint { hx, hz, h }.
// c: the district's tint. Each is a few big shapes and one accent: it has to read from the hub, not up close.
const SIG = {
  wheel(b, P, r, w, c) { // a big wheel on an A-frame
    const m = w ? P.metal : 0xfaf3e4, d = w ? P.metalD : P.woodD;
    b.sym((s) => { b.box(d, 0.3, 7.4, 0.3, s * 1.5, 3.5, 0.9, 0, 0, s * 0.22); b.box(d, 0.3, 7.4, 0.3, s * 1.5, 3.5, -0.9, 0, 0, s * 0.22); });
    b.torus(m, 4.2, 0.16, 0, 7.0, 0, 0, 0, 0, 20); b.torus(m, 2.2, 0.1, 0, 7.0, 0, 0, 0, 0, 14);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.box(m, 0.1, 8.4, 0.1, 0, 7.0, 0, 0, 0, a); if (w) b.gbox(c, 2.0, 0.5, 0.5, 0.4, Math.cos(a) * 4.2, 7.0 + Math.sin(a) * 4.2, 0); else b.cbox([P.cloth1, P.cloth2, P.cloth3, c][i % 4], 0.8, 0.7, 0.9, Math.cos(a) * 4.2, 6.6 + Math.sin(a) * 4.2, 0, 0.1); }
    b.cyl(d, 0.4, 0.4, 2.2, 8, 0, 7.0, 0, H, 0, 0);
    return { hx: 2.0, hz: 1.3, h: 11 };
  },
  lighthouse(b, P, r, w, c) {
    for (let k = 0; k < 4; k++) b.cyl(w ? (k % 2 ? P.metalD : P.metal) : (k % 2 ? P.cloth1 : 0xfaf3e4), 1.5 - k * 0.2, 1.7 - k * 0.2, 2.1, 10, 0, 1.05 + k * 2.1, 0);
    b.cyl(w ? P.metalD : P.woodD, 1.3, 1.3, 0.16, 10, 0, 8.5, 0); b.gcyl(w ? c : 0xffe6a0, w ? 2.6 : 1.8, 0.7, 0.7, 1.1, 8, 0, 9.1, 0); b.cone(w ? P.metalD : P.cloth1, 1.1, 1.0, 10, 0, 10.1, 0);
    return { hx: 1.7, hz: 1.7, h: 10.5 };
  },
  pagoda(b, P, r, w, c) { // tiered roofs
    for (let k = 0; k < 3; k++) { const s = 2.2 - k * 0.5, y = k * 2.3; b.cbox(w ? P.metalD : 0xfaf3e4, s * 1.5, 1.7, s * 1.5, 0, y + 0.95, 0, 0.06); b.cone(w ? P.metal : c, s * 1.5, 0.9, 4, 0, y + 2.2, 0, 0, H / 2, 0); if (w) b.gbox(c, 2.0, s * 1.1, 0.3, 0.06, 0, y + 1.1, s * 0.76); }
    b.cyl(w ? P.metal : 0xffd84a, 0.07, 0.07, 1.6, 5, 0, 7.6, 0); b.ball(w ? c : 0xffd84a, 0.22, 0, 0, 8.4, 0);
    return { hx: 1.9, hz: 1.9, h: 8.4 };
  },
  bandstand(b, P, r, w, c) {
    b.cyl(w ? P.stoneD : P.stone, 2.6, 2.8, 0.7, 8, 0, 0.35, 0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.cyl(w ? P.metal : 0xfaf3e4, 0.1, 0.1, 3.4, 6, Math.cos(a) * 2.3, 2.4, Math.sin(a) * 2.3); }
    b.cone(w ? P.metalD : c, 3.1, 1.9, 8, 0, 5.05, 0); b.cyl(w ? P.metal : P.cloth2, 0.06, 0.06, 1.6, 5, 0, 6.6, 0); if (w) b.gball(c, 2.4, 0.28, 0, 0, 7.4, 0); else b.box(P.cloth1, 0.9, 0.5, 0.05, 0.5, 7.0, 0);
    return { hx: 2.7, hz: 2.7, h: 7.4 };
  },
  tree(b, P, r, w, c) { // a great tree (war: a mast with a dish)
    if (w) { b.cyl(P.metalD, 0.3, 0.5, 8.4, 8, 0, 4.2, 0); b.cyl(P.metal, 1.8, 0.3, 0.6, 12, 0.3, 7.6, 0, 0, 0, 0.5); b.gball(c, 2.4, 0.26, 0, 0.8, 8.2, 0); for (let i = 0; i < 3; i++) b.box(P.metal, 0.08, 4.6, 0.08, Math.cos(i * 2.1) * 1.3, 2.2, Math.sin(i * 2.1) * 1.3, 0.55 * Math.sin(i * 2.1), 0, -0.55 * Math.cos(i * 2.1)); return { hx: 0.9, hz: 0.9, h: 8.6 }; }
    b.cyl(P.woodD, 0.5, 0.8, 4.0, 8, 0, 2.0, 0); b.ball(P.plant, 2.8, 1, 0, 6.0, 0, 1, 0.85, 1); b.ball(P.plant, 1.9, 1, 1.7, 5.0, 0.6); b.ball(P.plant, 1.8, 1, -1.5, 5.2, -0.7); b.ball(P.plant, 1.5, 1, 0.2, 7.6, 0.3);
    for (let i = 0; i < 7; i++) { const a = i * 0.9; b.ball(c, 0.24, 0, Math.cos(a) * 2.5, 5.6 + Math.sin(i * 2) * 1.2, Math.sin(a) * 2.5); }
    return { hx: 0.9, hz: 0.9, h: 8.6 };
  },
  crane(b, P, r, w, c) { // a dock crane with a load on the hook
    const m = w ? P.metalD : P.accent || 0xe8a23a;
    b.sym((s) => b.box(m, 0.4, 7.6, 0.4, s * 1.2, 3.8, 0)); b.box(m, 3.0, 0.4, 0.5, 0, 7.6, 0); b.box(m, 0.5, 0.5, 8.6, 0, 8.2, 1.6); b.cbox(w ? P.metal : 0xfaf3e4, 1.5, 1.2, 1.5, 0, 8.6, -1.6, 0.06);
    b.cyl(w ? P.metal : P.woodD, 0.03, 0.03, 3.2, 4, 0, 6.4, 5.0); b.cbox(w ? P.metal : c, 1.3, 1.1, 1.3, 0, 4.4, 5.0, 0.05); if (w) b.gbox(c, 2.2, 1.34, 0.2, 1.34, 0, 4.4, 5.0);
    return { hx: 1.5, hz: 0.6, h: 9 };
  },
  units(b, P, r, w, c) { // a bank of tall cold-store doors
    for (let i = -1; i <= 1; i++) { b.cbox(w ? P.metalD : 0xe8f4ff, 1.5, 5.4 + (i === 0 ? 0.8 : 0), 1.6, i * 1.6, 2.7 + (i === 0 ? 0.4 : 0), 0, 0.06); b.box(w ? P.metal : 0xb8d8f0, 1.1, 3.8, 0.08, i * 1.6, 2.3, 0.82); b.box(w ? P.accent : 0x8a9aa8, 0.1, 1.0, 0.12, i * 1.6 + 0.4, 2.4, 0.9); b.gbox(c, w ? 2.4 : 1.4, 0.9, 0.3, 0.06, i * 1.6, 4.7, 0.84); }
    b.cyl(w ? P.metal : 0xd8e8f4, 0.5, 0.5, 1.2, 10, 0, 6.9, 0); b.ball(0xffffff, 0.5, 1, 0.5, 7.9, 0.2, 1.4, 0.8, 1.2);
    return { hx: 2.5, hz: 0.9, h: 7.6 };
  },
  sinks(b, P, r, w, c) { // the dish pit: a long sink under a tall rack of plates
    b.cbox(w ? P.metalD : 0xc8d0d8, 4.4, 1.0, 1.5, 0, 0.5, 0, 0.05); b.box(w ? P.glow : 0x8ad0f0, 3.9, 0.06, 1.0, 0, 1.0, 0);
    b.sym((s) => b.box(w ? P.metal : P.woodD, 0.16, 6.0, 0.16, s * 2.1, 3.0, -0.6));
    for (let k = 0; k < 4; k++) { b.box(w ? P.metal : P.woodD, 4.3, 0.1, 0.5, 0, 2.2 + k * 1.1, -0.6); for (let i = 0; i < 7; i++) b.cyl(w ? (i % 3 ? P.metal : c) : (i % 3 ? 0xfaf3e4 : c), 0.36, 0.36, 0.06, 10, -1.8 + i * 0.6, 2.62 + k * 1.1, -0.6, H, 0, 0); }
    b.cyl(w ? P.metal : 0xc8d0d8, 0.06, 0.06, 1.4, 5, 1.2, 1.7, -0.3); if (w) b.gbox(c, 2.4, 4.3, 0.2, 0.1, 0, 6.2, -0.6);
    return { hx: 2.3, hz: 0.9, h: 6.4 };
  },
  shelves(b, P, r, w, c) { // tall pantry shelving with a ladder
    b.sym((s) => b.box(w ? P.metalD : P.woodD, 0.2, 7.0, 1.1, s * 2.0, 3.5, 0));
    for (let k = 0; k < 5; k++) { b.box(w ? P.metal : P.wood, 4.0, 0.12, 1.1, 0, 0.5 + k * 1.5, 0); for (let i = 0; i < 4; i++) { const x = -1.5 + i * 1.0; if (w) b.cbox(i % 2 ? P.metalD : P.accent, 0.7, 0.9, 0.8, x, 1.05 + k * 1.5, 0, 0.04); else if ((i + k) % 2) b.cyl([P.food1, P.food2, P.food3, c][i], 0.3, 0.3, 0.8, 8, x, 1.0 + k * 1.5, 0); else b.cbox([P.cloth1, P.cloth3, c][k % 3], 0.7, 0.7, 0.7, x, 0.95 + k * 1.5, 0, 0.05); } }
    b.box(w ? P.metal : P.woodD, 0.1, 7.2, 0.1, 1.2, 3.5, 0.9, 0.2, 0, 0); b.box(w ? P.metal : P.woodD, 0.1, 7.2, 0.1, 0.5, 3.5, 0.9, 0.2, 0, 0); if (w) b.gbox(c, 2.2, 4.0, 0.2, 0.1, 0, 7.2, 0);
    return { hx: 2.2, hz: 0.8, h: 7.2 };
  },
  oven(b, P, r, w, c) { // a brick oven with a tall chimney (war: a furnace stack)
    b.cbox(w ? P.metalD : 0xc8704a, 3.4, 2.6, 2.8, 0, 1.3, 0, 0.1); b.ball(w ? P.metalD : 0xd8845a, 1.8, 1, 0, 2.6, 0, 1, 0.6, 0.8); b.gbox(w ? c : 0xffa040, w ? 2.6 : 2.0, 1.5, 1.0, 0.1, 0, 1.2, 1.42);
    b.cyl(w ? P.metal : 0xb86040, 0.6, 0.75, 6.0, 8, -0.9, 5.4, -0.6); b.cyl(w ? P.accent : 0x8a4a34, 0.75, 0.75, 0.3, 8, -0.9, 8.5, -0.6);
    if (!w) for (let i = 0; i < 3; i++) b.ball(0xe6ac62, 0.3, 0, -0.8 + i * 0.8, 2.9, 1.0, 1.3, 0.8, 1);
    return { hx: 1.8, hz: 1.5, h: 8.6, emit: ['steam', -0.9, 8.8, -0.6, 2.2] };
  },
  tent(b, P, r, w, c) { // a striped big top (war: a command tent with a mast)
    b.cyl(w ? P.metalD : 0xfaf3e4, 3.0, 3.0, 2.2, 12, 0, 1.1, 0); for (let i = 0; i < 12; i += 2) { const a = (i / 12) * TAU; b.box(w ? P.accent : c, 1.5, 2.2, 0.06, Math.cos(a) * 2.96, 1.1, Math.sin(a) * 2.96, 0, -a + H, 0); }
    b.cone(w ? P.metal : c, 3.4, 3.4, 12, 0, 3.9, 0); b.cone(w ? P.metalD : 0xfaf3e4, 1.6, 1.8, 12, 0, 5.6, 0); b.cyl(w ? P.metal : P.woodD, 0.07, 0.07, 2.4, 5, 0, 7.4, 0);
    if (w) b.gball(c, 2.6, 0.26, 0, 0, 8.7, 0); else b.box(P.cloth1, 1.1, 0.6, 0.05, 0.6, 8.2, 0);
    return { hx: 3.0, hz: 3.0, h: 8.7 };
  },
  stack(b, P, r, w, c) { // a leaning stack: wafers, carpets, crates
    for (let k = 0; k < 7; k++) b.cbox(w ? (k % 2 ? P.metalD : P.metal) : (k % 2 ? c : [0xf4d8a0, P.cloth3, P.cloth1][k % 3]), 2.6 - k * 0.12, 0.8, 2.0 - k * 0.1, Math.sin(k * 1.3) * 0.25, 0.4 + k * 0.82, Math.cos(k * 1.7) * 0.2, 0.08, 0, k * 0.21, 0);
    b.cyl(w ? P.metal : P.woodD, 0.06, 0.06, 2.2, 5, 0, 6.9, 0); if (w) b.gball(c, 2.4, 0.24, 0, 0, 8.1, 0); else b.box(c, 1.0, 0.6, 0.05, 0.55, 7.6, 0);
    return { hx: 1.5, hz: 1.3, h: 8.1 };
  },
  pole(b, P, r, w, c) { // a striped pole with a big sweet on top (war: a beacon mast)
    for (let k = 0; k < 9; k++) b.cyl(w ? (k % 2 ? P.metalD : P.accent) : (k % 2 ? c : 0xfaf3e4), 0.34, 0.34, 0.8, 8, 0, 0.4 + k * 0.8, 0);
    if (w) { b.gball(c, 2.8, 0.7, 1, 0, 8.0, 0); b.torus(P.metal, 1.1, 0.06, 0, 8.0, 0); } else { b.ball(c, 1.2, 2, 0, 8.4, 0); b.torus(0xfaf3e4, 1.0, 0.14, 0, 8.4, 0, 0.5, 0, 0.4); b.ball(0xfaf3e4, 0.3, 0, 0.6, 9.2, 0.4); }
    return { hx: 0.7, hz: 0.7, h: 9.4 };
  },
  arch(b, P, r, w, c) { // a tall arch hung with lanterns (war: a searchlight gantry)
    b.sym((s) => { b.cbox(w ? P.metalD : P.cloth1, 0.7, 6.6, 0.7, s * 2.6, 3.3, 0, 0.06); b.ball(w ? P.metal : 0xffd84a, 0.4, 0, s * 2.6, 6.9, 0); });
    b.torus(w ? P.metal : P.cloth1, 2.6, 0.3, 0, 6.3, 0, 0, 0, 0, 16); b.box(w ? P.metalD : P.woodD, 5.9, 0.3, 0.6, 0, 6.3, 0);
    for (let i = -2; i <= 2; i++) b.gball(w ? c : [0xffd060, c, 0xff8a5a][Math.abs(i) % 3], w ? 2.4 : 1.7, 0.32, 0, i * 0.95, 5.5 - Math.abs(i) * 0.25, 0, 1, 1.25, 1);
    return { hx: 3.0, hz: 0.5, h: 9 };
  },
  cauldron(b, P, r, w, c) { // a great pot on a tripod under a hanging sign
    for (let i = 0; i < 3; i++) { const a = i * 2.094; b.box(w ? P.metalD : P.woodD, 0.2, 6.6, 0.2, Math.cos(a) * 1.3, 3.2, Math.sin(a) * 1.3, 0.38 * Math.sin(a), 0, -0.38 * Math.cos(a)); }
    b.ball(w ? P.metalD : 0x3a3a44, 1.5, 1, 0, 1.7, 0, 1, 0.8, 1); b.gcyl(w ? c : 0xffc070, w ? 2.4 : 1.5, 1.25, 1.25, 0.1, 12, 0, 2.5, 0); b.torus(w ? P.metal : 0x55555e, 1.3, 0.1, 0, 2.5, 0);
    b.cbox(w ? P.metal : c, 1.8, 1.0, 0.12, 0, 6.2, 0, 0.04); b.ball(w ? c : 0xffd84a, 0.26, 0, 0, 7.0, 0);
    return { hx: 1.5, hz: 1.5, h: 7.0, emit: ['steam', 0, 2.8, 0, 1.6] };
  },
  racks(b, P, r, w, c) { // drying racks hung with nets and floats (war: antenna rows)
    for (let i = -1; i <= 1; i++) { b.box(w ? P.metalD : P.woodD, 0.2, 6.4, 0.2, i * 2.0, 3.2, 0); b.box(w ? P.metal : P.woodD, 1.6, 0.14, 0.14, i * 2.0, 6.2, 0); if (w) b.gbox(c, 2.2, 0.2, 1.6, 0.06, i * 2.0, 5.2, 0); }
    b.box(w ? P.metal : P.woodD, 4.4, 0.14, 0.14, 0, 5.6, 0); if (!w) { b.box(P.cloth2, 3.8, 3.0, 0.04, 0, 3.9, 0.05, 0.06, 0, 0); for (let i = 0; i < 5; i++) b.ball([c, P.cloth1, 0xfaf3e4][i % 3], 0.3, 0, -1.6 + i * 0.8, 2.3 + (i % 2) * 0.4, 0.12); }
    return { hx: 2.3, hz: 0.5, h: 6.6 };
  },
  cone(b, P, r, w, c) { // a giant sundae (war: a relay cone)
    b.cone(w ? P.metalD : 0xe6ac62, 1.7, 3.6, 10, 0, 1.9, 0, Math.PI, 0, 0); b.cyl(w ? P.metal : P.woodD, 1.0, 1.3, 0.3, 10, 0, 0.15, 0);
    if (w) { b.cyl(P.metal, 0.2, 0.2, 4.4, 6, 0, 5.8, 0); b.gball(c, 2.8, 0.6, 1, 0, 8.3, 0); b.torus(P.accent, 1.3, 0.08, 0, 6.2, 0); b.torus(P.accent, 0.9, 0.08, 0, 7.2, 0); return { hx: 1.3, hz: 1.3, h: 8.8 }; }
    b.ball(0xfff6e8, 1.8, 2, 0, 4.6, 0); b.ball(c, 1.5, 2, 0.5, 6.4, 0.2); b.ball(0xfff6e8, 1.1, 1, -0.2, 7.9, -0.1); b.ball(0xd8442f, 0.42, 1, 0, 8.9, 0); b.cyl(P.plant, 0.03, 0.03, 0.7, 4, 0.1, 9.4, 0, 0, 0, 0.3);
    return { hx: 1.4, hz: 1.4, h: 9.4 };
  },
  wagon(b, P, r, w, c) { // a tall caravan wagon with a chimney and a hoop roof (war: a motor-pool hoist)
    const dark = w ? 0x14161c : 0x3a2618, chr = w ? 0x7c8490 : 0xd8a84a;
    if (w) {
      // War Motor-Pool Recovery Rig & Gantry Hoist: armored flatbed truck, outriggers, A-frame I-beam hoist, chain block & floodlights
      b.cbox(dark, 3.76, 0.34, 1.96, 0, 0.78, 0, 0.05);
      b.cbox(P.metalD, 2.56, 1.84, 2.0, -0.58, 1.88, 0, 0.08);
      b.tbox(P.metal, 1.18, 1.56, 1.92, 0.82, 0.86, 1.28, 1.74, 0, 0, 0, 0, -0.12, 0);
      b.gbox(c, 2.2, 0.08, 0.34, 1.48, 1.86, 1.98, 0);
      b.sym((s) => {
        for (const x of [-1.25, 1.25]) {
          b.cyl(dark, 0.68, 0.68, 0.28, 12, x, 0.68, s * 1.06, H, 0, 0);
          b.cyl(P.metal, 0.36, 0.36, 0.32, 8, x, 0.68, s * 1.06, H, 0, 0);
          b.cyl(chr, 0.16, 0.16, 0.36, 6, x, 0.68, s * 1.06, H, 0, 0);
        }
        // A-frame hoist legs + outrigger jack + side louvres
        b.box(P.metal, 0.18, 4.15, 0.18, -1.48, 4.78, s * 0.86, 0, 0, -0.14);
        b.box(P.metal, 0.18, 4.15, 0.18, 0.42, 4.78, s * 0.86, 0, 0, 0.14);
        b.box(P.accent, 0.34, 0.16, 0.48, -0.55, 0.68, s * 1.22);
        b.cyl(chr, 0.2, 0.24, 0.12, 8, -0.55, 0.06, s * 1.36);
        for (let k = 0; k < 4; k++) b.box(k % 2 ? P.accent : dark, 0.42, 0.16, 0.04, -1.56 + k * 0.46, 1.12, s * 1.02);
      });
      b.cbox(P.accent, 2.9, 0.28, 0.36, -0.52, 6.82, 0, 0.04);
      b.cbox(P.metalD, 0.48, 0.42, 0.48, -0.52, 6.46, 0, 0.04);
      b.cyl(chr, 0.04, 0.04, 1.95, 6, -0.52, 5.32, 0);
      b.torus(P.accent, 0.24, 0.06, -0.52, 4.22, 0, 0, 0, 0, 8);
      b.cyl(P.metalD, 0.14, 0.16, 1.4, 7, -1.68, 3.35, 0.72);
      b.gball(c, 2.4, 0.16, 0, -0.52, 7.05, 0);
    } else {
      // Festival Caravan Vardo Wagon: spoked brass-rimmed wheels, carved bolsters, rear steps, hooped canvas roof, flowerbox & chimney
      b.cbox(P.woodD, 3.68, 0.28, 1.76, 0, 1.02, 0, 0.04);
      b.cbox(c, 3.64, 2.18, 2.02, 0, 2.24, 0, 0.08);
      b.box(0xffd84a, 3.72, 0.12, 2.08, 0, 1.28, 0);
      b.box(0xffd84a, 3.72, 0.12, 2.08, 0, 3.18, 0);
      // Barrel-vault hooped canvas roof + wooden ribs + front/rear eaves
      b.cyl(P.cloth1, 1.06, 1.06, 3.92, 14, 0, 3.32, 0, 0, 0, H);
      for (let i = -2; i <= 2; i++) b.torus(P.woodD, 1.08, 0.038, i * 0.86, 3.32, 0, 0, H, 0, 14);
      b.sym((s) => {
        for (const x of [-1.28, 1.28]) {
          const rW = x < 0 ? 0.78 : 0.66;
          b.torus(P.woodD, rW - 0.06, 0.08, x, rW, s * 1.06, 0, 0, 0, 14);
          b.torus(chr, rW - 0.02, 0.028, x, rW, s * 1.06, 0, 0, 0, 14);
          b.cyl(chr, 0.15, 0.15, 0.24, 8, x, rW, s * 1.06, H, 0, 0);
          for (let k = 0; k < 4; k++) b.box(P.wood, 0.055, (rW - 0.08) * 1.9, 0.055, x, rW, s * 1.06, 0, 0, k * 0.785);
        }
        // Mullioned side window, shutters, flowerbox & blossoms
        b.box(P.woodD, 0.96, 0.88, 0.06, -0.45, 2.34, s * 1.02);
        b.gbox(0xffe6a0, 1.7, 0.8, 0.74, 0.07, -0.45, 2.34, s * 1.03);
        b.box(P.woodD, 0.84, 0.05, 0.09, -0.45, 2.34, s * 1.04);
        b.box(P.woodD, 0.05, 0.78, 0.09, -0.45, 2.34, s * 1.04);
        b.cbox(P.wood, 0.98, 0.2, 0.24, -0.45, 1.82, s * 1.14, 0.03);
        for (let f = -1; f <= 1; f++) b.ball([P.food1, P.cloth2, 0xffd84a][f + 1], 0.11, 0, -0.45 + f * 0.28, 1.98, s * 1.16);
      });
      // Front driver bench & lantern (+x), rear carved door & boarding steps (-x), and tall stovepipe chimney
      b.cbox(P.wood, 0.46, 0.14, 1.56, 2.02, 1.42, 0, 0.03);
      b.gball(0xffe6a0, 2.1, 0.15, 0, 1.98, 2.78, 0.72);
      b.cbox(P.woodD, 0.08, 1.56, 0.88, -1.84, 2.08, 0, 0.02);
      for (let st = 0; st < 3; st++) b.box(P.wood, 0.26, 0.08, 0.92, -2.02 - st * 0.22, 0.98 - st * 0.34, 0);
      b.cyl(0x4a4a54, 0.15, 0.17, 2.75, 8, 1.15, 5.5, -0.32);
      b.cone(0x34343c, 0.32, 0.24, 8, 1.15, 6.98, -0.32);
    }
    return { hx: 1.9, hz: 1.1, h: 7.1 };
  },
};
const SIG_OF = {
  'Bandstand Square': 'bandstand', 'Food Court': 'cauldron', 'Tea Garden': 'pagoda', 'Bakers Row': 'oven', 'Picnic Green': 'tree',
  'Chowder Court': 'cauldron', 'Fish Dock': 'crane', 'Net Yard': 'racks', 'Crab Shack Pier': 'stack', 'Lighthouse Point': 'lighthouse',
  'Lantern Lane': 'arch', 'Game Booths': 'tent', 'Candy Corner': 'pole', 'Ferris Green': 'wheel', 'Fireworks Dock': 'racks',
  'Back Kitchen': 'oven', 'Cold Store': 'units', 'Pantry': 'shelves', 'Dish Pit': 'sinks', 'Loading Bay': 'crane',
  'Sundae Summit': 'cone', 'Sprinkle Slope': 'pole', 'Wafer Ridge': 'stack', 'Cherry Top': 'tree', 'Cream Hollow': 'cauldron',
  'Tea House Square': 'pagoda', 'Spice Row': 'pole', 'Carpet Court': 'stack', 'Rooftop Garden': 'tree', 'Caravan Yard': 'wagon',
  'Grandstand Row': 'bandstand', 'Float Yard': 'wagon', 'Ribbon Mile': 'arch', 'Brass Band Corner': 'pagoda', 'Confetti Works': 'pole', 'Lemonade Steps': 'tree',
  'The Pass': 'sinks', 'Roast Hall': 'oven', 'Wine Cellar': 'units', 'Bakehouse': 'oven', 'Scullery': 'sinks', 'Larder': 'shelves',
  'Midway': 'arch', 'Helter Skelter': 'pole', 'Hall of Mirrors': 'units', 'Toffee Apple Row': 'pole', 'Big Top': 'tent', 'Coconut Shy': 'racks',
  'The Long Table': 'arch', 'Place Card Hall': 'shelves', 'Frozen Larder': 'units', 'Candle Walk': 'arch', 'Nursery Wing': 'pagoda', 'Cold Cellar': 'units',
};
const KIND_SIG = { garden: 'tree', court: 'cauldron', plaza: 'arch', kitchen: 'oven', dock: 'crane', yard: 'stack', bazaar: 'pole', ice: 'units', parade: 'arch', banquet: 'sinks', fair: 'tent', vault: 'units' };
export function signatureKind(d) { return SIG_OF[d.name] || KIND_SIG[d.floor] || 'pole'; }
export function buildSignature(b, P, r, horror, d) { const k = signatureKind(d); return { kind: k, fp: SIG[k](b, P, r, horror, d.tint) }; }

// A signpost: a post with one plank per way out, each in the colour of the district it points to.
export function signpost(b, P, horror, arms) {
  b.cyl(horror ? P.metalD : P.woodD, 0.09, 0.11, 3.2, 6, 0, 1.6, 0);
  arms.forEach((a, i) => { const y = 2.9 - i * 0.42; if (horror) b.gbox(a.tint, 1.8, 1.0, 0.24, 0.05, Math.sin(a.ang) * 0.55, y, Math.cos(a.ang) * 0.55, 0, a.ang - H, 0); else b.box(a.tint, 1.0, 0.26, 0.06, Math.sin(a.ang) * 0.55, y, Math.cos(a.ang) * 0.55, 0, a.ang - H, 0); });
  b.ball(horror ? P.accent : 0xffd84a, 0.14, 0, 0, 3.3, 0);
}
