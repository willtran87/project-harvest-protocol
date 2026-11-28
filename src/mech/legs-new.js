// Running gear that is not a pair (or four) of walking legs and not one of the first-wave chassis:
//   ring    — the hot chip wheel: one tall hoop the frame rides inside (its own rig kind, driven in Mech.update)
//   flyer   — wings, rotors or jets: the frame hangs under them and hovers (its own rig kind)
//   hull    — a skimming sub-tank hull with fins (rides the hover rig)
//   serpent — python coils, a reared cobra, a sidewinding viper, a segmented caterpillar (ride the slither rig)
//   roll    — an armoured ball the frame sits on (rides the wheel rig)
// Each builder returns what Mech expects of a legs build: { group, hipY, kind, body, ...rig data }.
import * as THREE from 'three';
import { nb, hz, put, pr, bolts } from './animal.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const node = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
const m = (c, k) => (hz() ? k : c);
const hip = (b, hipY) => { b.cyl('K', 0.36, 0.42, 0.2, 10, 0, hipY - 0.06, 0); b.torus('L', 0.4, 0.04, 0, hipY, 0); };

// ---------------------------------------------------------------------------------------------
// Hot chip wheel. Market: a hoop of fried corn rimmed with triangular tortilla chips. War: an armoured drum with lit hubs.
function ringLegs(l, pal, mat) {
  // the hoop's centre sits one rolling radius up: the chips (market) or tread plates (war) are what touch the floor
  const group = new THREE.Group(), R = 2.05, T = 0.2, cy = R + T + (hz() ? 0.26 : 0.4), hipY = 1.18 + (hz() ? 0.26 : 0.4), HX = 0.36;
  // the carriage the frame sits on: it stays level while the hoop turns round it
  const b = nb(pal);
  b.rbox(m(0xd8442f, 'SL'), 1.1, 0.3, 1.5, 0, hipY - 0.34, 0, 0.1); b.rbox(m(0xffd84a, 'S'), 0.86, 0.14, 1.2, 0, hipY - 0.14, 0, 0.05);
  hip(b, hipY);
  // roller trucks that ride the inside of the hoop, front and back
  for (const z of [1, -1]) {
    const oy = cy - R - T; // the trucks sit on the inside of the rim, wherever that is
    b.rbox('SD', 0.5, 0.16, 0.5, 0, 0.62 + oy, z * 0.86, 0.04, z * -0.5); b.axle('K', 0.16, 0.66, 8, 0, 0.5 + oy, z * 1.0); b.axle('L', 0.09, 0.74, 6, 0, 0.5 + oy, z * 1.0);
    b.box('SD', 0.16, 0.5, 0.12, 0, 0.76 + oy, z * 0.62, z * 0.6);
  }
  if (hz()) { b.gbox('G', 2, 0.5, 0.06, 0.05, 0, hipY - 0.3, 0.77); b.sym((s) => bolts(b, [[s * 0.5, hipY - 0.3, 0.5], [s * 0.5, hipY - 0.3, -0.5]])); }
  else { b.box(0xfff1d0, 1.12, 0.05, 0.3, 0, hipY - 0.2, 0.3); for (let i = 0; i < 5; i++) b.box(0xd8442f, 0.04, 0.04, 0.04, (pr(i) - 0.5) * 0.8, hipY - 0.06, (pr(i + 3) - 0.5) * 1.0); }
  const body = put(group, b.build(mat));
  // the hoop: two rims joined by treads, spun about x through its centre
  const spin = node(group, 0, cy, 0), w = nb(pal);
  w.ao = 0.1;
  w.sym((s) => { w.torus(m(0xe0a040, 'PD'), R, T, s * HX, 0, 0, 0, H, 0, 28); w.torus(m(0xc8802a, 'K'), R - 0.16, 0.07, s * (HX + 0.1), 0, 0, 0, H, 0, 24); });
  const N = hz() ? 14 : 16;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, cs = Math.cos(a), sn = Math.sin(a);
    w.box(m(0xc8802a, 'K'), HX * 2 + 0.1, 0.08, 0.26, 0, cs * (R - 0.02), sn * (R - 0.02), a + H);                  // tread rung
    if (hz()) { w.rbox('P', HX * 2 + 0.36, 0.14, 0.62, 0, cs * (R + T), sn * (R + T), 0.04, a + H); if (i % 2) w.gbox('G', 1.8, 0.08, 0.05, 0.4, HX + 0.2, cs * (R + T), sn * (R + T), a + H); }
    else {                                                                                                           // a triangular chip standing out from the rim
      const r = 0.3 + pr(i) * 0.04, c = i % 2 ? 0xffd84a : 0xf2b632, x = (i % 3 - 1) * 0.16;
      w.cyl(c, r, r, 0.06, 3, x, cs * (R + T + r * 0.42), sn * (R + T + r * 0.42), H, 0, a + H + (pr(i + 5) - 0.5) * 0.3);
      w.box(0xd8442f, 0.04, 0.04, 0.04, x + 0.03, cs * (R + T + r * 0.4), sn * (R + T + r * 0.4));
    }
  }
  if (hz()) w.sym((s) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; w.gbox('G', 2.2, 0.05, 0.1, 0.5, s * (HX + 0.14), Math.cos(a) * (R - 0.5), Math.sin(a) * (R - 0.5), a + H); } });
  const ring = put(spin, w.build(mat));
  // stabiliser feet: down when it stands, tucked up against the carriage when it rolls
  const stabs = [1, -1].map((s) => {
    const piv = node(group, s * 0.52, hipY - 0.38, 0), sb = nb(pal);
    const drop = hipY - 0.38 - 0.05; // pivot height: the foot pad must reach the floor
    sb.box('SD', 0.14, Math.hypot(drop, 0.5), 0.16, s * 0.26, -drop / 2, 0, 0, 0, s * Math.atan2(0.5, drop)); sb.rbox(m(0xffd84a, 'K'), 0.4, 0.1, 0.5, s * 0.56, -drop, 0, 0.03);
    put(piv, sb.build(mat)); piv.userData.side = s; return piv;
  });
  // what streams off the back at speed: flame in the war layer, a plume of spice and crumbs in the market
  const flame = node(group, 0, 0.5, -R * 0.82), fb = nb(pal);
  fb.ao = 0;
  for (let i = 0; i < 5; i++) fb.gbox(m(i % 2 ? 0xffb41e : 0xff6a2a, 'G'), 2.4, 0.22 - i * 0.03, 0.34 - i * 0.04, 0.5, (pr(i) - 0.5) * 0.4, 0.1 + i * 0.16, -0.2 - i * 0.24, 0.5 + i * 0.1);
  put(flame, fb.build(mat)); flame.visible = false;
  return { group, hipY, kind: 'ring', body, ring: { spin, ring, r: cy, stabs, flame, st: 1 } };
}

// ---------------------------------------------------------------------------------------------
// Flyers. One rig: a keel under the hip, lift gear out to the sides, skids that reach the floor when it sets down.
// fk: 'rotor' (twin ducted fans), 'bat' (membrane wings and twin rotors), 'goose' (broad gunship wings), 'dodo' (stub wings and scrap jets).
// Second wave: 'lance' (the prawn: swept delta wings, a long nose probe, twin jets) and 'lock' (the koala: a ring of four small rotors and a tracking dish).
function flyerLegs(l, pal, mat) {
  const group = new THREE.Group(), hipY = 1.72, fk = l.fk || 'rotor', b = nb(pal);
  const hull = m({ rotor: 0x9fd8f0, bat: 0x8a4fa8, goose: 0x7fbf4a, dodo: 0xe8a0c0, lance: 0xf08a6a, lock: 0x9ab8a0 }[fk], 'S'), trim = m({ rotor: 0xfff1d0, bat: 0x5a2f78, goose: 0xfff1d0, dodo: 0xfff1d0, lance: 0xfff1d0, lock: 0x4f7a5a }[fk], 'SL');
  hip(b, hipY);
  b.rbox(hull, 1.0, 0.5, 1.5, 0, hipY - 0.42, 0, 0.14); b.rbox(trim, 0.7, 0.14, 1.1, 0, hipY - 0.72, 0, 0.05);
  b.cone(hull, 0.3, 0.7, 6, 0, hipY - 0.44, -1.0, -H);                                                   // tail boom
  b.box(trim, 0.06, 0.5, 0.44, 0, hipY - 0.2, -1.2, 0.3);
  if (hz()) { b.gbox('G', 2, 0.6, 0.06, 0.05, 0, hipY - 0.36, 0.77); b.sym((s) => b.gbox('R', 1.8, 0.06, 0.06, 0.06, s * 0.52, hipY - 0.4, -0.7)); }
  // skids
  b.sym((s) => { b.box('SD', 0.1, 0.9, 0.1, s * 0.52, 0.56, 0.36, 0, 0, s * -0.2); b.box('SD', 0.1, 0.9, 0.1, s * 0.52, 0.56, -0.42, 0, 0, s * -0.2); b.rbox(m(trim, 'K'), 0.16, 0.12, 1.5, s * 0.62, 0.07, 0, 0.04); b.box('SD', 0.06, 0.06, 0.8, s * 0.56, 0.5, -0.03); });
  const body = put(group, b.build(mat));
  const rotors = [], wings = [], jets = [];
  const rotorAt = (x, y, z, r) => { const rb = nb(pal); rb.ao = 0; rb.box('L', r * 2, 0.03, 0.14).box('L', 0.14, 0.03, r * 2).cyl('K', 0.08, 0.08, 0.1, 6); rotors.push(put(group, rb.build(mat), x, y, z)); };
  if (fk === 'rotor' || fk === 'bat') {
    const rx = fk === 'bat' ? 0.9 : 1.34, ry = hipY - 0.2, rr = fk === 'bat' ? 0.44 : 0.62;
    const db = nb(pal);
    db.sym((s) => { db.box('SD', rx - 0.3, 0.1, 0.2, s * (rx / 2 + 0.2), ry - 0.16, fk === 'bat' ? -0.5 : 0); db.torus(m(trim, 'PD'), rr, 0.08, s * rx, ry, fk === 'bat' ? -0.5 : 0, H, 0, 0, 14); db.cyl('K', 0.1, 0.1, 0.14, 6, s * rx, ry - 0.06, fk === 'bat' ? -0.5 : 0); if (hz()) db.gbox('G', 1.8, 0.06, 0.06, 0.06, s * (rx + rr), ry, fk === 'bat' ? -0.5 : 0); });
    put(group, db.build(mat));
    for (const s of [1, -1]) rotorAt(s * rx, ry + 0.04, fk === 'bat' ? -0.5 : 0, rr - 0.08);
  }
  if (fk === 'lock') { // four small ducted rotors on a square of booms, and a dish that looks where the frame looks
    const db = nb(pal), P4 = [[1.1, 0.7], [-1.1, 0.7], [1.1, -0.8], [-1.1, -0.8]], ry = hipY - 0.16;
    for (const [x, z] of P4) { db.box('SD', Math.abs(x) - 0.3, 0.08, 0.14, x / 2 + Math.sign(x) * 0.15, ry - 0.14, z); db.torus(trim, 0.4, 0.07, x, ry, z, H, 0, 0, 12); db.cyl('K', 0.08, 0.08, 0.12, 6, x, ry - 0.05, z); if (hz()) db.gbox('G', 1.8, 0.06, 0.06, 0.06, x + Math.sign(x) * 0.42, ry, z); }
    db.cyl('SD', 0.05, 0.05, 0.34, 6, 0, hipY - 0.86, 0.5); db.cone(m(0xfff1d0, 'L'), 0.3, 0.16, 10, 0, hipY - 1.04, 0.5, Math.PI); db.ball(m(0xd8442f, 'G'), 0.07, 0, 0, hipY - 1.1, 0.5);
    put(group, db.build(mat));
    for (const [x, z] of P4) rotorAt(x, ry + 0.04, z, 0.32);
  }
  if (fk !== 'rotor' && fk !== 'lock') {
    for (const s of [1, -1]) {
      const piv = node(group, s * 0.5, hipY - 0.3, 0.1), wb = nb(pal);
      if (fk === 'lance') { // a thin swept delta, a tip rail, and a jet tucked in at the root
        wb.rbox(hull, 1.5, 0.07, 0.5, s * 0.75, 0, -0.3, 0.02, 0, s * 0.62, 0); wb.rbox(trim, 1.3, 0.04, 0.16, s * 0.8, 0.04, -0.06, 0.01, 0, s * 0.62, 0);
        wb.box('SD', 0.06, 0.06, 0.9, s * 1.36, 0, -0.74); wb.cone(m(0xfff1d0, 'L'), 0.05, 0.3, 4, s * 1.36, 0, -0.16, H);
        wb.cyl(m(0xc0c4cc, 'PD'), 0.16, 0.13, 0.8, 8, s * 0.3, -0.14, -0.4, H); if (hz()) wb.gbox('G', 2, 0.06, 0.06, 0.5, s * 1.0, 0.06, -0.5, 0, s * 0.62, 0);
      } else if (fk === 'bat') { // three fingers with membrane between
        for (let i = 0; i < 3; i++) { wb.box('SD', 1.5 - i * 0.2, 0.05, 0.07, s * (0.75 - i * 0.1), 0, 0.3 - i * 0.42, 0, s * (0.16 - i * 0.2), 0); if (i < 2) wb.rbox(hull, 1.3 - i * 0.2, 0.03, 0.42, s * (0.7 - i * 0.1), -0.01, 0.09 - i * 0.42, 0.01, 0, s * (0.06 - i * 0.2), 0); }
        wb.cone('SD', 0.05, 0.2, 4, s * 1.5, 0, 0.36, H);
      } else if (fk === 'goose') { // a broad straight wing with feather tips and a pod under it
        wb.rbox(hull, 1.9, 0.1, 0.9, s * 0.95, 0, 0, 0.04); wb.rbox(trim, 1.7, 0.04, 0.3, s * 0.95, 0.05, 0.3, 0.02);
        for (let i = 0; i < 4; i++) wb.rbox(trim, 0.26, 0.04, 0.6, s * (1.9 + i * 0.02), -0.01, 0.2 - i * 0.26, 0.02, 0, s * 0.3, 0);
        wb.cyl(m(0xfff1d0, 'PD'), 0.14, 0.14, 0.7, 8, s * 1.1, -0.2, 0.1, H); if (hz()) wb.gbox('G', 2, 0.1, 0.1, 0.05, s * 1.1, -0.2, 0.46);
      } else { // dodo: a stubby wing and a scrap jet slung under it
        wb.rbox(hull, 1.1, 0.12, 0.7, s * 0.55, 0, 0, 0.05); wb.rbox(m(0xffd84a, 'L'), 0.3, 0.05, 0.72, s * 1.0, 0.07, 0, 0.02);
        wb.cyl(m(0xc0c4cc, 'PD'), 0.24, 0.2, 0.9, 10, s * 0.7, -0.26, -0.1, H); wb.torus(m(0xd8442f, 'K'), 0.24, 0.04, s * 0.7, -0.26, 0.34, 0, 0, 0, 10);
        for (let i = 0; i < 3; i++) wb.box(m(0x8a5a34, 'SD'), 0.06, 0.06, 0.3, s * 0.7 + Math.cos(i * 2.1) * 0.25, -0.26 + Math.sin(i * 2.1) * 0.25, -0.2);
      }
      put(piv, wb.build(mat)); piv.userData.side = s; wings.push(piv);
      if (fk === 'dodo' || fk === 'goose' || fk === 'lance') { const jb = nb(pal); jb.ao = 0; jb.gbox(m(0xffb41e, 'G'), 2.6, 0.2, 0.2, 0.5, 0, 0, -0.25); jets.push(put(piv, jb.build(mat), s * (fk === 'dodo' ? 0.7 : fk === 'lance' ? 0.3 : 1.1), fk === 'dodo' ? -0.26 : fk === 'lance' ? -0.14 : -0.2, fk === 'dodo' ? -0.6 : fk === 'lance' ? -0.86 : -0.3)); }
    }
  }
  if (fk === 'lance') { const nb2 = nb(pal); nb2.cyl('SD', 0.04, 0.06, 1.5, 6, 0, hipY - 0.44, 1.4, H); nb2.cone(m(0xd8442f, 'L'), 0.09, 0.4, 5, 0, hipY - 0.44, 2.3, H); if (hz()) nb2.gbox('G', 2.2, 0.05, 0.05, 0.3, 0, hipY - 0.38, 1.9); put(group, nb2.build(mat)); } // the lance itself
  return { group, hipY, kind: 'flyer', body, fly: { rotors, wings, jets, fk, lift: 0, up: 1.45 } };
}

// ---------------------------------------------------------------------------------------------
// Sub-tank hull: a long low shark of a hull that skims, with a dorsal fin, side fins and twin screws.
function hullLegs(l, pal, mat) {
  if (l.hk === 'shell') return shellLegs(l, pal, mat);
  const group = new THREE.Group(), hipY = 1.2, float = node(group), b = nb(pal);
  const sk = m(0x6f8fa8, 'S'), bl = m(0xe8eef2, 'SL');
  b.ball(sk, 1.0, 2, 0, 0.62, 0.1, 0.86, 0.5, 1.9); b.ball(bl, 0.9, 1, 0, 0.5, 0.2, 0.8, 0.36, 1.7);                 // back and belly
  b.cone(sk, 0.5, 1.3, 8, 0, 0.62, -2.2, -H); b.box(sk, 0.08, 0.9, 0.6, 0, 0.84, -2.8, -0.5); b.box(sk, 0.08, 0.5, 0.4, 0, 0.36, -2.7, 0.6); // tail
  b.box(sk, 0.1, 0.8, 0.9, 0, 1.2, -0.7, -0.5);                                                                    // dorsal fin
  b.sym((s) => { b.rbox(sk, 1.0, 0.08, 0.6, s * 1.1, 0.5, 0.5, 0.03, 0, s * -0.5, s * -0.2); for (let i = 0; i < 3; i++) b.box('SD', 0.03, 0.26, 0.05, s * 0.74, 0.62, 1.0 - i * 0.14, 0, 0, s * 0.2); });
  b.sym((s) => { b.ball(m(0x1a1a22, 'K'), 0.08, 0, s * 0.44, 0.78, 1.6); });
  hip(b, hipY);
  b.rbox(m(0xd8442f, 'PD'), 0.9, 0.2, 1.0, 0, 1.02, 0, 0.06);
  if (hz()) { b.gbox('G', 2, 0.5, 0.05, 0.05, 0, 0.56, 1.98); b.sym((s) => b.gbox('G', 1.6, 0.05, 0.08, 1.4, s * 0.86, 0.6, 0.2)); }
  else for (let i = 0; i < 6; i++) b.cone(0xfff1d0, 0.06, 0.16, 4, (i - 2.5) * 0.14, 0.4, 1.86, Math.PI);
  b.gcyl ? b.gcyl('G', 1.4, 0.9, 0.94, 0.05, 14, 0, 0.14, 0) : 0;
  put(float, b.build(mat));
  const fans = [1, -1].map((s) => { const fb = nb(pal); fb.ao = 0; fb.box('L', 0.5, 0.04, 0.1).box('L', 0.1, 0.04, 0.5).cyl('K', 0.07, 0.07, 0.08, 6); return put(float, fb.build(mat), s * 0.5, 0.3, -1.7); });
  return { group, hipY, kind: 'hover', body: float, hover: { float, fans } };
}

// ---------------------------------------------------------------------------------------------
// Serpents and the caterpillar, on the slither rig. sk: 'python' | 'cobra' | 'viper' | 'cater'.
function serpentLegs(l, pal, mat) {
  const group = new THREE.Group(), sk = l.sk || 'python', base = node(group), b = nb(pal);
  const P = { python: { hipY: 1.5, n: 7, r: 0.46, gap: 0.6, c: [0xb5651d, 0xfff1d0], amp: 0.7, rate: 0.7 },
    cobra: { hipY: 2.1, n: 5, r: 0.34, gap: 0.5, c: [0x6fb04a, 0xfff1d0], amp: 0.8, rate: 1 },
    viper: { hipY: 1.2, n: 8, r: 0.28, gap: 0.46, c: [0xc8d84a, 0x5a3a22], amp: 1.9, rate: 1.5, side: 1 },
    cater: { hipY: 1.3, n: 6, r: 0.42, gap: 0.62, c: [0xf2b632, 0xd8442f], amp: 0.25, rate: 1.1, hump: 0.16 } }[sk];
  const c1 = m(P.c[0], 'S'), c2 = m(P.c[1], 'SL'), hipY = P.hipY;
  if (sk === 'python') { // a stack of thick coils, like a knot
    b.torus(c1, 0.86, 0.4, 0, 0.42, 0, H, 0, 0, 16); b.torus(c1, 0.62, 0.36, 0, 0.96, 0.06, H, 0, 0, 14); b.cyl(c1, 0.44, 0.56, 0.3, 10, 0, 1.3, 0);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.box(c2, 0.07, 0.07, 0.07, Math.cos(a) * 0.86, 0.82, Math.sin(a) * 0.86); }
  } else if (sk === 'cobra') { // reared: a column up to a spread hood
    b.torus(c1, 0.7, 0.3, 0, 0.32, 0, H, 0, 0, 14); b.cyl(c1, 0.34, 0.5, 1.3, 10, 0, 1.1, 0.1, 0.12); b.cyl(c2, 0.2, 0.3, 1.2, 8, 0, 1.1, 0.34, 0.12);
    b.sym((s) => b.ball(c1, 0.6, 1, s * 0.5, 1.7, -0.06, 1, 1.1, 0.24)); b.ball(c2, 0.5, 1, 0, 1.7, 0.02, 1.5, 1, 0.2);
    b.sym((s) => b.ball(m(0x1a1a22, 'K'), 0.12, 0, s * 0.5, 1.84, -0.16, 1, 1.3, 0.4));
  } else if (sk === 'viper') { // low and flat, an S already laid out
    b.torus(c1, 0.6, 0.24, 0, 0.26, 0, H, 0, 0, 14); b.cyl(c1, 0.4, 0.5, 0.5, 10, 0, 0.74, 0);
    for (let i = 0; i < 6; i++) b.cyl(c2, 0.12, 0.12, 0.03, 4, Math.cos(i) * 0.6, 0.5, Math.sin(i) * 0.6);
  } else { // caterpillar: a fat first segment with stub feet
    b.ball(c1, 0.6, 1, 0, 0.56, 0.1, 1.1, 0.9, 1.1); b.ball(c2, 0.5, 1, 0, 0.44, 0.1, 1.1, 0.5, 1.1); b.cyl(c1, 0.4, 0.5, 0.4, 10, 0, 0.98, 0);
    b.sym((s) => { for (const z of [0.4, -0.2]) b.cyl('SD', 0.1, 0.13, 0.34, 6, s * 0.56, 0.17, z); });
  }
  hip(b, hipY);
  if (hz()) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.gbox('G', 1.5, 0.07, 0.07, 0.07, Math.cos(a) * 0.9, 0.34, Math.sin(a) * 0.9); }
  put(base, b.build(mat));
  const segs = [];
  for (let i = 0; i < P.n; i++) {
    const r = P.r * (1 - i / (P.n + 1) * (sk === 'cater' ? 0.3 : 0.75)), sb = nb(pal);
    sb.ball(i % 2 && sk !== 'cobra' ? c1 : c1, r, 1, 0, 0, 0, 1, sk === 'viper' ? 0.6 : 0.82, 1.5);
    sb.cyl(c2, r * 0.92, r * 0.92, 0.08, 8, 0, 0, 0, H);
    if (sk === 'cater') { sb.sym((s) => sb.cyl('SD', 0.08, 0.1, r * 0.9, 5, s * r * 0.8, -r * 0.6, 0)); sb.cone(m(0xd8442f, 'L'), 0.06, 0.26, 4, 0, r * 0.9, 0); }
    if (sk === 'python' && i % 2) sb.torus(c2, r * 0.9, 0.05, 0, 0, 0.1, 0, 0, 0, 10);
    if (hz()) sb.gbox('G', 1.6, 0.06, 0.06, r * 1.4, 0, r * 0.72, 0);
    if (i === P.n - 1) sb.cone(m(P.c[1], 'SD'), r * 0.6, sk === 'viper' ? 0.7 : 0.45, 6, 0, 0, -0.5, -H);
    segs.push(put(group, sb.build(mat), 0, 0.28 + r * 0.3, -0.8 - i * P.gap));
  }
  return { group, hipY, kind: 'slither', body: base, slither: { segs, phase: 0, amp: P.amp, rate: P.rate, hump: P.hump || 0, side: P.side || 0 } };
}

// ---------------------------------------------------------------------------------------------
// Armadillo roll: a banded shell ball the frame rides on, with a saddle yoke over it.
function rollLegs(l, pal, mat) {
  const group = new THREE.Group(), hipY = 1.96, r = 0.92, b = nb(pal);
  b.rbox('S', 1.3, 0.34, 1.0, 0, hipY - 0.16, 0, 0.1); hip(b, hipY + 0.06);
  b.sym((s) => { b.rbox('S', 0.2, 1.1, 0.5, s * 1.08, 1.3, 0, 0.05); b.axle('K', 0.24, 0.3, 8, s * 1.08, r, 0); b.axle('L', 0.13, 0.36, 6, s * 1.08, r, 0); });
  if (hz()) b.gbox('G', 1.8, 0.5, 0.07, 0.04, 0, hipY - 0.12, 0.51);
  const body = put(group, b.build(mat));
  const wb = nb(pal); wb.ao = 0.16;
  wb.ball(m(0xe8dcc0, 'P'), r, 2);
  for (let i = -3; i <= 3; i++) { const x = i * 0.24, rr = Math.sqrt(Math.max(0.01, r * r - x * x)); wb.torus(m(i % 2 ? 0xc9a36a : 0xb08a52, 'PD'), rr + 0.02, 0.07, x, 0, 0, 0, H, 0, 16); }
  if (hz()) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; wb.gbox('G', 1.6, 0.06, 0.16, 0.06, 0.5, Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, a); }
  else for (let i = 0; i < 8; i++) wb.box(0x6fb04a, 0.07, 0.05, 0.07, (pr(i) - 0.5) * 1.2, (pr(i + 3) - 0.5) * 1.3, (pr(i + 6) - 0.5) * 1.3);
  const ball = put(group, wb.build(mat), 0, r, 0);
  return { group, hipY, kind: 'wheel', body, wheel: { nodes: [ball], r } };
}

// ---------------------------------------------------------------------------------------------
// The oyster: an open shell that drifts on a cushion of cold air, the frame sitting where the pearl would be (hover rig).
function shellLegs(l, pal, mat) {
  const group = new THREE.Group(), hipY = 1.22, float = node(group), b = nb(pal);
  const sh = m(0xdfe8ee, 'S'), inr = m(0xffd8e8, 'SL'), ice = m(0xbfeaff, 'PD');
  b.ball(sh, 1.3, 2, 0, 0.52, 0, 1, 0.4, 1.12); b.ball(inr, 1.14, 1, 0, 0.66, 0, 1, 0.2, 1.0);                         // lower shell and its lining
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.2; b.box(m(0xb8c4cc, 'SD'), 0.06, 0.1, 1.1, Math.sin(a) * 1.0, 0.44, 0.2 + Math.cos(a) * 0.3 - 0.3, 0.1, a, 0); } // ribs fanning from the hinge
  b.ball(sh, 1.24, 2, 0, 1.12, -0.86, 1, 0.3, 0.86); b.ball(inr, 1.08, 1, 0, 1.06, -0.74, 1, 0.16, 0.76);              // the lid, hinged open behind
  b.rbox(m(0x8a9aa8, 'K'), 0.7, 0.2, 0.24, 0, 0.72, -1.06, 0.06);                                                    // hinge
  for (let i = 0; i < 6; i++) b.cone(ice, 0.12 + pr(i) * 0.08, 0.3 + pr(i + 2) * 0.3, 4, (pr(i + 4) - 0.5) * 2.0, 0.84, 0.5 + pr(i + 1) * 0.5);
  hip(b, hipY); b.rbox(m(0xfff8f0, 'PD'), 0.8, 0.22, 0.8, 0, hipY - 0.2, 0, 0.1);
  if (hz()) { b.gbox('G', 2, 0.6, 0.05, 0.05, 0, 0.56, 1.24); b.gcyl ? b.gcyl('G', 1.4, 1.0, 1.04, 0.05, 14, 0, 0.14, 0) : 0; }
  else b.ball(0xfff8f0, 0.2, 1, 0.5, 0.9, 0.6);                                                                       // a pearl
  put(float, b.build(mat));
  const fans = [1, -1].map((s) => { const fb = nb(pal); fb.ao = 0; fb.box('L', 0.5, 0.04, 0.1).box('L', 0.1, 0.04, 0.5).cyl('K', 0.07, 0.07, 0.08, 6); return put(float, fb.build(mat), s * 0.6, 0.12, -0.2); });
  return { group, hipY, kind: 'hover', body: float, hover: { float, fans } };
}

// ---------------------------------------------------------------------------------------------
// Carts, on the wheel rig: four wheels under a flat bed with a plough on the nose.
// ck: 'steam' (the badger: a boiler, steamer baskets, a stubby stack, a cow-catcher) | 'brunch' (the boar: a serving cart with a tray plough, a push bar and a griddle).
function cartLegs(l, pal, mat) {
  const group = new THREE.Group(), ck = l.ck || 'steam', hipY = 1.5, r = ck === 'steam' ? 0.46 : 0.4, b = nb(pal);
  const c1 = m(ck === 'steam' ? 0xf4ead8 : 0xe89a5a, 'S'), c2 = m(ck === 'steam' ? 0x8a5a34 : 0xfff1d0, 'SL'), steel = m(0xc0c4cc, 'PD');
  b.rbox(c1, 1.5, 0.44, 2.2, 0, 0.92, 0, 0.1); b.rbox(c2, 1.62, 0.1, 2.32, 0, 0.66, 0, 0.04);                          // bed and frame
  hip(b, hipY); b.rbox('SD', 0.9, 0.34, 0.9, 0, hipY - 0.28, 0, 0.06);
  b.sym((s) => { for (const z of [0.74, -0.74]) b.axle('K', 0.1, 0.34, 8, s * 0.82, r, z); b.box('SD', 0.08, 0.3, 1.7, s * 0.7, 0.62, 0); });
  if (ck === 'steam') {
    b.cyl(c2, 0.4, 0.4, 0.9, 12, 0, 1.06, 0.72, H); b.torus(m(0xd8a040, 'L'), 0.41, 0.04, 0, 1.06, 0.42, 0); b.torus(m(0xd8a040, 'L'), 0.41, 0.04, 0, 1.06, 1.02, 0); // boiler with brass bands
    b.cyl('K', 0.13, 0.17, 0.5, 8, 0, 1.6, 1.0); b.torus(m(0xd8442f, 'L'), 0.17, 0.04, 0, 1.84, 1.0, H);            // stubby stack
    for (let i = 0; i < 2; i++) { b.cyl(m(0xe6c890, 'PD'), 0.42, 0.42, 0.2, 12, 0, 1.22 + i * 0.2, -0.78); b.torus(m(0xb08a52, 'SD'), 0.42, 0.03, 0, 1.32 + i * 0.2, -0.78, H); } // steamer baskets
    b.sym((s) => b.rbox(steel, 0.92, 0.56, 0.1, s * 0.4, 0.5, 1.36, 0.03, -0.2, s * -0.5, 0));                          // cow-catcher: two plates meeting at the nose
    for (let i = 0; i < 4; i++) b.sym((s) => b.box('SD', 0.05, 0.5, 0.05, s * (0.12 + i * 0.2), 0.5, 1.5 - i * 0.1, -0.2));
  } else {
    b.rbox(steel, 1.8, 0.56, 0.1, 0, 0.52, 1.3, 0.04, -0.34); b.rbox(c2, 1.84, 0.08, 0.14, 0, 0.8, 1.2, 0.03); b.sym((s) => b.rbox(steel, 0.1, 0.5, 0.5, s * 0.9, 0.52, 1.1, 0.03, -0.3, 0, 0)); // tray plough with side cheeks
    b.rbox(m(0x3a3a44, 'K'), 1.1, 0.1, 0.7, 0, 1.2, 0.72, 0.03); for (let i = 0; i < 3; i++) b.cyl(m(i % 2 ? 0xf2d27a : 0xffe9a8, 'L'), 0.16, 0.16, 0.05, 8, -0.3 + i * 0.3, 1.28, 0.72);      // griddle and what is on it
    b.sym((s) => b.box('SD', 0.06, 0.7, 0.06, s * 0.66, 1.3, -1.06, -0.3)); b.axle(c2, 0.05, 1.4, 6, 0, 1.62, -1.16);  // push bar
    for (let i = 0; i < 3; i++) b.cyl(m(0xfff8f0, 'PD'), 0.26 - i * 0.02, 0.26 - i * 0.02, 0.04, 10, 0.3, 1.18 + i * 0.05, -0.7); // a stack of plates
  }
  if (hz()) { b.gbox('G', 2, 0.6, 0.06, 0.05, 0, 0.94, 1.12); b.sym((s) => b.gbox('R', 1.8, 0.06, 0.06, 0.06, s * 0.6, 0.94, -1.12)); }
  const body = put(group, b.build(mat));
  const nodes = [];
  for (const s of [1, -1]) for (const z of [0.74, -0.74]) {
    const wb = nb(pal); wb.ao = 0.12;
    wb.axle(m(0x5a3a22, 'K'), r, 0.22, 14, 0, 0, 0); wb.axle(m(ck === 'steam' ? 0xd8a040 : 0xfff1d0, 'L'), r * 0.36, 0.27, 8, 0, 0, 0);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; wb.box(m(0xd8a040, 'SD'), 0.24, 0.06, r * 0.9, 0, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, a + H); }
    nodes.push(put(group, wb.build(mat), s * 0.98, r, z));
  }
  return { group, hipY, kind: 'wheel', body, wheel: { nodes, r } };
}

// keyed by the `k` of a species-data LEGS entry
export const NEW_LEGS = { ring: ringLegs, flyer: flyerLegs, hull: hullLegs, serpent: serpentLegs, roll: rollLegs, cart: cartLegs };
