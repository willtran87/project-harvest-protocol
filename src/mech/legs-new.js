// @ts-check
// Running gear that is not a pair (or four) of walking legs and not one of the first-wave chassis:
//   ring    — the hot chip wheel: a wide twin-track monowheel hoop the frame rides inside (driven in Mech.update)
//   flyer   — wings, ducted fans or jets: the frame hangs under them and hovers (driven in Mech.update)
//   hull    — a skimming sub-tank hull or open oyster shell (rides the hover rig)
//   serpent — python coils, a reared cobra, a sidewinding viper, a segmented caterpillar (ride the slither rig)
//   roll    — an armoured shell sphere the frame sits on (rides the wheel rig)
//   cart    — steam locomotive cart & brunch dozer cart (ride the wheel rig)
// Each builder returns what Mech expects of a legs build: { group, hipY, kind, body, ...rig data }.
import * as THREE from 'three';
import { nb, hz, put, pr, bolts } from './animal.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const node = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
const m = (c, k) => (hz() ? k : c);
const hip = (b, hipY) => {
  if (hz()) {
    b.cyl('K', 0.36, 0.44, 0.22, 12, 0, hipY - 0.06, 0);
    b.torus('L', 0.41, 0.04, 0, hipY, 0, H, 0, 0, 14);
  } else {
    b.cyl('woodD', 0.33, 0.38, 0.12, 12, 0, hipY - 0.04, 0);
    b.torus('cream', 0.35, 0.03, 0, hipY, 0, H, 0, 0, 14);
  }
};

// Multi-blade pitched rotor hub used by ducted-fan flyers and hover skimmers.
function buildFan(pal, mat, r, blades = 4) {
  const rb = nb(pal);
  rb.ao = 0.08;
  rb.cyl('K', r * 0.24, r * 0.28, 0.1, 8, 0, 0, 0);
  rb.cone(m(0xfff1d0, 'L'), r * 0.2, 0.09, 8, 0, 0.08, 0);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * TAU;
    rb.cbox('L', r * 0.86, 0.028, r * 0.26, Math.cos(a) * r * 0.5, 0, Math.sin(a) * r * 0.5, 0.008, 0.22, -a, 0);
  }
  return rb.build(mat);
}

// ---------------------------------------------------------------------------------------------
// Hot chip wheel (Hamster Wheel): one large, round, chunky monowheel hoop that the core rides dead-centre inside,
// carried on a curved twin-roller suspension cradle with full clearance for arms and weapons.
function ringLegs(l, pal, mat) {
  const group = new THREE.Group();
  const R = 3.58, T = 0.21, HX = 0.17;
  const cy = R + T + (hz() ? 0.09 : 0.21), hipY = cy - 0.44, rIn = R - T;
  const b = nb(pal);
  /* Wide gyro-saddle directly under the core in the centre of the wheel + diagonal suspension struts to fore/aft inner-rim rollers. */
  b.rbox(m(0xd8442f, 'SL'), 0.84, 0.26, 1.12, 0, hipY - 0.26, 0, 0.09);
  b.rbox(m(0xffd84a, 'S'), 0.76, 0.13, 0.96, 0, hipY - 0.09, 0, 0.05);
  hip(b, hipY);
  for (const z of [1, -1]) {
    const ba = 0.42, ry = cy - (rIn - 0.06) * Math.cos(ba), rz = z * (rIn - 0.06) * Math.sin(ba);
    const dy = (hipY - 0.28) - ry, dz = -rz, len = Math.hypot(dy, dz), ang = Math.atan2(dz, dy);
    b.sym((s) => {
      b.cbox(m(0xc8802a, 'PD'), 0.1, len, 0.17, s * 0.28, (hipY - 0.28 + ry) / 2, rz / 2, 0.03, ang);
    });
    b.rbox('SD', 0.52, 0.15, 0.44, 0, ry + 0.08, rz * 0.94, 0.04, z * -ba);
    b.axle('K', 0.14, HX * 2 + 0.16, 10, 0, ry, rz);
    b.axle('L', 0.08, HX * 2 + 0.24, 8, 0, ry, rz);
  }
  /* Bottom guide shoe kissing the lowest inner track between the fore and aft roller bogies. */
  b.rbox('SD', 0.48, 0.14, 0.92, 0, cy - rIn + 0.12, 0, 0.04);
  b.axle('K', 0.11, HX * 2 + 0.14, 8, 0, cy - rIn + 0.08, 0);
  if (hz()) {
    b.gbox('G', 2, 0.42, 0.06, 0.05, 0, hipY - 0.24, 0.56);
    b.sym((s) => bolts(b, [[s * 0.36, hipY - 0.24, 0.42], [s * 0.36, hipY - 0.24, -0.42]]));
  } else {
    b.rbox(0xfff1d0, 0.78, 0.05, 0.26, 0, hipY - 0.16, 0.3, 0.02);
    for (let i = 0; i < 5; i++) b.ball(i % 2 ? 0xd8442f : 0x6fb04a, 0.04, 0, (pr(i) - 0.5) * 0.56, hipY - 0.04, (pr(i + 3) - 0.5) * 0.7);
  }
  const body = put(group, b.build(mat));

  /* One giant, round, chunky hamster-wheel drum: twin heavy rims at ±HX joined by wide cross-rungs and outer treads/chips. */
  const spin = node(group, 0, cy, 0), w = nb(pal);
  w.ao = 0.11;
  w.sym((s) => {
    w.torus(m(0xe0a040, 'PD'), R, T, s * HX, 0, 0, 0, H, 0, 36);
    w.torus(m(0xc8802a, 'K'), R - 0.13, 0.075, s * (HX + 0.05), 0, 0, 0, H, 0, 32);
    w.torus(m(0xfff1d0, 'L'), R + 0.02, 0.048, s * (HX + 0.12), 0, 0, 0, H, 0, 32);
  });
  const N = hz() ? 22 : 24;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, cs = Math.cos(a), sn = Math.sin(a);
    /* Chunky hamster-wheel cross-rungs spanning both rims + outer centre tire band (rx = a keeps h radial & d tangential). */
    w.cbox(m(0xc8802a, 'K'), HX * 2 + 0.12, 0.08, 0.28, 0, cs * (R - 0.04), sn * (R - 0.04), 0.025, a);
    w.rbox(m(0xe0a040, 'SD'), HX * 2 + 0.04, 0.13, 0.44, 0, cs * (R + 0.08), sn * (R + 0.08), 0.04, a);
    if (hz()) {
      w.cbox('P', HX * 2 + 0.3, 0.11, 0.54, 0, cs * (R + T + 0.01), sn * (R + T + 0.01), 0.035, a);
      w.box('K', HX * 2 + 0.34, 0.045, 0.12, 0, cs * (R + T + 0.06), sn * (R + T + 0.06), a);
      if (i % 2 === 0) w.sym((s) => w.gbox('G', 2.0, 0.05, 0.05, 0.34, s * (HX + 0.16), cs * (R + T * 0.8), sn * (R + T * 0.8), a));
    } else {
      const r = 0.28 + pr(i) * 0.03, c = i % 2 ? 0xffd84a : 0xf2b632, x = (i % 3 - 1) * 0.12;
      w.cyl(c, r, r, 0.07, 3, x, cs * (R + T + r * 0.28), sn * (R + T + r * 0.28), H, 0, a + H + (pr(i + 5) - 0.5) * 0.22);
      if (i % 2 === 0) w.ball(0xd8442f, 0.04, 0, x + 0.035, cs * (R + T + r * 0.26), sn * (R + T + r * 0.26));
    }
  }
  const ring = put(spin, w.build(mat));

  /* Stabiliser feet: plant flat when standing, tuck neatly when rolling. */
  const pivY = cy - rIn + 0.14;
  const stabs = [1, -1].map((s) => {
    const piv = node(group, s * 0.3, pivY, 0), sb = nb(pal);
    const drop = pivY - 0.06;
    sb.cbox('SD', 0.13, Math.hypot(drop, 0.44), 0.16, s * 0.22, -drop / 2, 0, 0.025, 0, 0, s * Math.atan2(0.44, drop));
    sb.rbox(m(0xffd84a, 'K'), 0.36, 0.1, 0.48, s * 0.46, -drop, 0, 0.03);
    put(piv, sb.build(mat));
    piv.userData.side = s;
    return piv;
  });

  const flame = node(group, 0, 0.5, -R * 0.82), fb = nb(pal);
  fb.ao = 0;
  for (let i = 0; i < 5; i++) fb.gbox(m(i % 2 ? 0xffb41e : 0xff6a2a, 'G'), 2.4, 0.22 - i * 0.03, 0.34 - i * 0.04, 0.5, (pr(i) - 0.5) * 0.4, 0.1 + i * 0.16, -0.2 - i * 0.24, 0.5 + i * 0.1);
  put(flame, fb.build(mat));
  flame.visible = false;
  return { group, hipY, kind: 'ring', mount: 'ring', seatCap: 0.16, body, ring: { spin, ring, r: cy, stabs, flame, st: 1 } };
}

// ---------------------------------------------------------------------------------------------
// Flyers: sculpted lower airframe keel, oleo landing skids, multi-blade ducted fans, and wings/jets
// mounted below a raised dorsal pylon so arms and weapons rotate 360 degrees clear of wings and rotors.
function flyerLegs(l, pal, mat) {
  const group = new THREE.Group(), fy = 1.56, hipY = 2.36, fk = l.fk || 'rotor', b = nb(pal);
  const hull = m({ rotor: 0x9fd8f0, bat: 0x8a4fa8, goose: 0x7fbf4a, dodo: 0xe8a0c0, lance: 0xf08a6a, lock: 0x9ab8a0 }[fk], 'S');
  const trim = m({ rotor: 0xfff1d0, bat: 0x5a2f78, goose: 0xfff1d0, dodo: 0xfff1d0, lance: 0xfff1d0, lock: 0x4f7a5a }[fk], 'SL');
  /* Dorsal flight pylon rising from the airframe keel at fy - 0.18 up to the waist mount at hipY. */
  if (hz()) {
    b.cyl('P', 0.38, 0.52, hipY - (fy - 0.18), 10, 0, (hipY + fy - 0.18) / 2, 0);
    b.torus('K', 0.44, 0.04, 0, fy + 0.26, 0, H, 0, 0, 12);
  } else {
    b.lathe(hull, [[0, 0], [0.5, 0.04], [0.4, 0.38], [0.35, hipY - (fy - 0.2)], [0, hipY - (fy - 0.24)]], 12, 0, fy - 0.2, 0);
    b.torus(trim, 0.42, 0.042, 0, fy + 0.26, 0, H, 0, 0, 12);
  }
  hip(b, hipY);
  /* Fuselage keel with chin sensor pod, side intake cheeks, and twin-fin tail boom anchored at fy. */
  b.rbox(hull, 1.04, 0.46, 1.54, 0, fy - 0.42, 0, 0.14);
  b.rbox(trim, 0.76, 0.14, 1.22, 0, fy - 0.68, 0.04, 0.05);
  b.sym((s) => {
    b.cbox('SD', 0.16, 0.22, 0.86, s * 0.54, fy - 0.46, 0.08, 0.04);
    b.cyl('K', 0.06, 0.07, 0.14, 8, s * 0.54, fy - 0.46, 0.54, H);
  });
  b.cone(hull, 0.28, 0.76, 8, 0, fy - 0.42, -1.06, -H);
  b.tbox(trim, 0.07, 0.4, 0.42, 0.5, 0.6, 0, fy - 0.24, -1.26, 0.25);
  b.cbox(trim, 0.7, 0.06, 0.26, 0, fy - 0.38, -1.24, 0.02);
  if (hz()) {
    b.gbox('G', 2, 0.54, 0.06, 0.05, 0, fy - 0.36, 0.79);
    b.sym((s) => b.gbox('R', 1.8, 0.06, 0.06, 0.06, s * 0.36, fy - 0.38, -1.36));
  }
  /* Oleo-strut landing skids with shock collars and curved toe tips. */
  b.sym((s) => {
    for (const z of [0.38, -0.42]) {
      b.cyl('SD', 0.055, 0.065, 0.88, 8, s * 0.54, 0.52, z, 0, 0, s * -0.18);
      b.cyl('L', 0.075, 0.075, 0.22, 8, s * 0.51, 0.68, z, 0, 0, s * -0.18);
    }
    b.rbox(m(trim, 'K'), 0.17, 0.12, 1.54, s * 0.62, 0.07, 0, 0.04);
    b.rbox(m(trim, 'PD'), 0.15, 0.1, 0.24, s * 0.62, 0.13, 0.8, 0.03, -0.45, 0, 0);
    b.box('SD', 0.06, 0.07, 0.94, s * 0.56, 0.46, -0.02);
  });
  const body = put(group, b.build(mat));

  const rotors = [], wings = [], jets = [];
  const rotorAt = (x, y, z, r) => rotors.push(put(group, buildFan(pal, mat, r, 4), x, y, z));

  if (fk === 'rotor' || fk === 'bat') {
    const rx = fk === 'bat' ? 0.92 : 1.34, ry = fy - 0.28, rr = fk === 'bat' ? 0.44 : 0.6, rz = fk === 'bat' ? -0.52 : 0;
    const db = nb(pal);
    db.sym((s) => {
      db.cbox('SD', rx - 0.28, 0.12, 0.26, s * (rx / 2 + 0.18), ry - 0.12, rz, 0.03);
      db.torus(m(trim, 'PD'), rr, 0.082, s * rx, ry, rz, H, 0, 0, 18);
      db.cyl(m(hull, 'P'), rr + 0.04, rr + 0.02, 0.17, 16, s * rx, ry - 0.04, rz);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.4;
        db.box('K', rr * 0.9, 0.04, 0.05, s * rx + Math.cos(a) * rr * 0.45, ry - 0.12, rz + Math.sin(a) * rr * 0.45, 0, -a, 0);
      }
      db.cyl('K', 0.11, 0.11, 0.16, 8, s * rx, ry - 0.06, rz);
      if (hz()) db.gbox('G', 1.8, 0.05, 0.06, 0.12, s * (rx + rr + 0.04), ry, rz);
    });
    put(group, db.build(mat));
    for (const s of [1, -1]) rotorAt(s * rx, ry + 0.05, rz, rr - 0.09);
  }
  if (fk === 'lock') {
    const db = nb(pal), P4 = [[1.1, 0.68], [-1.1, 0.68], [1.1, -0.78], [-1.1, -0.78]], ry = fy - 0.26;
    for (const [x, z] of P4) {
      db.cbox('SD', Math.abs(x) - 0.28, 0.09, 0.18, x / 2 + Math.sign(x) * 0.14, ry - 0.1, z, 0.025);
      db.torus(trim, 0.39, 0.07, x, ry, z, H, 0, 0, 16);
      db.cyl(m(hull, 'P'), 0.41, 0.39, 0.14, 14, x, ry - 0.03, z);
      db.cyl('K', 0.09, 0.09, 0.14, 8, x, ry - 0.05, z);
      if (hz()) db.gbox('G', 1.8, 0.05, 0.06, 0.1, x + Math.sign(x) * 0.43, ry, z);
    }
    db.cyl('SD', 0.055, 0.065, 0.24, 8, 0, fy - 0.78, 0.46);
    db.lathe(m(0xfff1d0, 'L'), [[0, 0], [0.22, 0.04], [0.3, 0.13], [0.26, 0.15], [0, 0.06]], 12, 0, fy - 0.96, 0.46, Math.PI);
    db.ball(m(0xd8442f, 'G'), 0.06, 0, 0, fy - 1.0, 0.46);
    put(group, db.build(mat));
    for (const [x, z] of P4) rotorAt(x, ry + 0.04, z, 0.31);
  }
  if (fk !== 'rotor' && fk !== 'lock') {
    for (const s of [1, -1]) {
      const piv = node(group, s * 0.5, fy - (fk === 'goose' ? 0.2 : 0.36), 0.08), wb = nb(pal);
      /* Wing-root fairing collar. */
      wb.rbox('SD', 0.24, 0.18, 0.62, s * 0.08, 0, -0.04, 0.05);
      if (fk === 'lance') {
        wb.rbox(hull, 1.52, 0.08, 0.54, s * 0.76, 0, -0.3, 0.025, 0, s * 0.62, 0);
        wb.rbox(trim, 1.32, 0.045, 0.18, s * 0.8, 0.045, -0.06, 0.015, 0, s * 0.62, 0);
        wb.cbox('SD', 0.08, 0.09, 0.94, s * 1.38, 0, -0.74, 0.02);
        wb.cone(m(0xfff1d0, 'L'), 0.055, 0.32, 6, s * 1.38, 0, -0.14, H);
        wb.cyl(m(0xc0c4cc, 'PD'), 0.17, 0.14, 0.84, 10, s * 0.32, -0.14, -0.4, H);
        wb.torus('K', 0.17, 0.03, s * 0.32, -0.14, 0.02, 0, 0, 0, 10);
        if (hz()) wb.gbox('G', 2, 0.05, 0.05, 0.48, s * 1.0, 0.06, -0.5, 0, s * 0.62, 0);
      } else if (fk === 'bat') {
        for (let i = 0; i < 3; i++) {
          wb.cbox('SD', 1.44 - i * 0.2, 0.06, 0.08, s * (0.72 - i * 0.1), 0, 0.28 - i * 0.4, 0.015, 0, s * (0.16 - i * 0.2), 0);
          if (i < 2) wb.rbox(hull, 1.24 - i * 0.2, 0.035, 0.42, s * (0.66 - i * 0.1), -0.01, 0.08 - i * 0.4, 0.015, 0, s * (0.06 - i * 0.2), 0);
        }
        wb.cone('nail', 0.055, 0.2, 5, s * 1.44, 0, 0.36, H);
      } else if (fk === 'goose') {
        wb.rbox(hull, 1.56, 0.11, 0.86, s * 0.78, 0, 0, 0.045);
        wb.rbox(trim, 1.4, 0.045, 0.3, s * 0.78, 0.055, 0.26, 0.02);
        for (let i = 0; i < 4; i++) wb.rbox(trim, 0.26, 0.045, 0.56, s * (1.54 + i * 0.03), -0.01, 0.2 - i * 0.22, 0.02, 0, s * 0.28, 0);
        wb.cyl(m(0xfff1d0, 'PD'), 0.15, 0.13, 0.72, 10, s * 0.92, -0.18, 0.08, H);
        wb.torus('K', 0.155, 0.03, s * 0.92, -0.18, 0.42, 0, 0, 0, 10);
        if (hz()) wb.gbox('G', 2, 0.08, 0.08, 0.05, s * 0.92, -0.18, 0.46);
      } else {
        wb.rbox(hull, 1.1, 0.13, 0.72, s * 0.55, 0, 0, 0.05);
        wb.rbox(m(0xffd84a, 'L'), 0.32, 0.055, 0.72, s * 0.98, 0.07, 0, 0.02);
        wb.cyl(m(0xc0c4cc, 'PD'), 0.23, 0.19, 0.9, 12, s * 0.68, -0.24, -0.1, H);
        wb.torus(m(0xd8442f, 'K'), 0.235, 0.04, s * 0.68, -0.24, 0.34, 0, 0, 0, 12);
        wb.torus('L', 0.2, 0.03, s * 0.68, -0.24, -0.52, 0, 0, 0, 10);
        for (let i = 0; i < 3; i++) wb.box(m(0x8a5a34, 'SD'), 0.06, 0.06, 0.32, s * 0.68 + Math.cos(i * 2.1) * 0.24, -0.24 + Math.sin(i * 2.1) * 0.24, -0.18);
      }
      put(piv, wb.build(mat));
      piv.userData.side = s;
      wings.push(piv);
      if (fk === 'dodo' || fk === 'goose' || fk === 'lance') {
        const jb = nb(pal);
        jb.ao = 0;
        jb.gcyl(m(0xffb41e, 'G'), 2.6, 0.12, 0.04, 0.52, 8, 0, 0, -0.26, -H);
        jets.push(put(piv, jb.build(mat), s * (fk === 'dodo' ? 0.68 : fk === 'lance' ? 0.32 : 0.92), fk === 'dodo' ? -0.24 : fk === 'lance' ? -0.14 : -0.18, fk === 'dodo' ? -0.58 : fk === 'lance' ? -0.86 : -0.3));
      }
    }
  }
  if (fk === 'lance') {
    const nb2 = nb(pal);
    nb2.cyl('SD', 0.045, 0.07, 1.35, 8, 0, fy - 0.5, 1.35, H);
    nb2.torus('K', 0.08, 0.025, 0, fy - 0.5, 0.85, 0, 0, 0, 8);
    nb2.cone(m(0xd8442f, 'L'), 0.095, 0.38, 6, 0, fy - 0.5, 2.2, H);
    if (hz()) nb2.gbox('G', 2.2, 0.05, 0.05, 0.3, 0, fy - 0.43, 1.8);
    put(group, nb2.build(mat));
  }
  return { group, hipY, kind: 'flyer', mount: 'deck', seatCap: 0.12, body, fly: { rotors, wings, jets, fk, lift: 0, up: 1.05 } };
}

// ---------------------------------------------------------------------------------------------
// Sub-tank hull: streamlined shark/submarine skimmer with dorsal fin set aft of the seated core,
// armoured bow planes, gill vents, and shrouded twin pump-jets under a raised conning pedestal.
function hullLegs(l, pal, mat) {
  if (l.hk === 'shell') return shellLegs(l, pal, mat);
  const group = new THREE.Group(), hipY = 1.64, float = node(group), b = nb(pal);
  const sk = m(0x6f8fa8, 'S'), bl = m(0xe8eef2, 'SL'), pan = m(0x3a3a42, 'PD');
  /* Sculpted upper hull, pale counter-shaded underbelly, and broad streamlined conning saddle. */
  b.ball(sk, 1.0, 2, 0, 0.66, 0.08, 0.94, 0.54, 1.92);
  b.ball(bl, 0.92, 2, 0, 0.46, 0.16, 0.86, 0.34, 1.76);
  if (hz()) {
    b.tbox('P', 1.16, 0.62, 1.28, 0.78, 0.76, 0, 1.24, 0.02);
    b.cbox(pan, 1.02, 0.14, 1.12, 0, 1.02, 0.02, 0.04);
    b.torus('K', 0.48, 0.04, 0, 1.5, 0, H, 0, 0, 12);
  } else {
    b.lathe(sk, [[0, 0], [0.76, 0.05], [0.68, 0.34], [0.56, hipY - 0.88], [0, hipY - 0.84]], 14, 0, 0.88, 0, 0, 0, 0, 0.96, 1.16);
    b.torus(0xfff1d0, 0.58, 0.045, 0, 1.32, 0, H, 0, 0, 14);
  }
  hip(b, hipY);
  /* Tail cone, swept caudal fins, and aft dorsal fin positioned behind the core/pack footprint. */
  b.cone(sk, 0.48, 1.35, 10, 0, 0.64, -2.18, -H);
  b.tbox(sk, 0.09, 0.88, 0.58, 0.45, 0.6, 0, 0.9, -2.76, -0.46);
  b.tbox(sk, 0.08, 0.46, 0.38, 0.5, 0.6, 0, 0.38, -2.68, 0.56);
  b.tbox(sk, 0.1, 0.62, 0.72, 0.35, 0.55, 0, 1.06, -1.46, -0.52);
  /* Pectoral hydroplanes, 4 gill-vent louvres per flank, and twin shrouded pump-jet nacelles. */
  b.sym((s) => {
    b.rbox(sk, 1.02, 0.09, 0.6, s * 1.1, 0.46, 0.46, 0.035, 0, s * -0.46, s * -0.18);
    b.rbox(m(0xfff1d0, 'L'), 0.42, 0.04, 0.18, s * 1.3, 0.43, 0.24, 0.015, 0, s * -0.46, s * -0.18);
    for (let i = 0; i < 4; i++) b.box('SD', 0.04, 0.24, 0.05, s * 0.8, 0.64, 1.06 - i * 0.14, 0, s * 0.22, s * 0.18);
    b.ball(m(0x1a1a22, 'K'), 0.085, 1, s * 0.46, 0.76, 1.58);
    if (!hz()) b.ball(0xffffff, 0.03, 0, s * 0.48, 0.79, 1.64);
    b.cyl('K', 0.28, 0.26, 0.36, 10, s * 0.56, 0.32, -1.72, H);
    b.torus(m(0xd8442f, 'L'), 0.27, 0.035, s * 0.56, 0.32, -1.88, 0, 0, 0, 10);
  });
  if (hz()) {
    b.gbox('G', 2, 0.52, 0.05, 0.05, 0, 0.58, 1.98);
    b.sym((s) => b.gbox('G', 1.6, 0.045, 0.07, 1.36, s * 0.86, 0.58, 0.18));
  } else {
    for (let i = 0; i < 6; i++) b.cone(0xfff1d0, 0.055, 0.15, 4, (i - 2.5) * 0.14, 0.44, 1.84, Math.PI);
  }
  b.gcyl('G', 1.4, 0.92, 0.96, 0.05, 16, 0, 0.16, 0);
  put(float, b.build(mat));
  const fans = [1, -1].map((s) => put(float, buildFan(pal, mat, 0.23, 4), s * 0.56, 0.32, -1.72));
  return { group, hipY, kind: 'hover', mount: 'deck', seatCap: 0.18, body: float, hover: { float, fans } };
}

// ---------------------------------------------------------------------------------------------
// Serpents and the caterpillar on the tangent-chained slither rig.
function serpentLegs(l, pal, mat) {
  const group = new THREE.Group(), sk = l.sk || 'python', base = node(group), b = nb(pal);
  const P = {
    python: { hipY: 1.54, n: 7, r: 0.48, gap: 0.56, c: [0xb5651d, 0xfff1d0], amp: 0.72, rate: 0.75 },
    cobra: { hipY: 1.96, n: 6, r: 0.38, gap: 0.48, c: [0x6fb04a, 0xdff0c0], amp: 0.8, rate: 1.0 },
    viper: { hipY: 1.36, n: 8, r: 0.34, gap: 0.46, c: [0xc8d84a, 0x5a3a22], amp: 1.15, rate: 1.45, side: 1 },
    cater: { hipY: 1.42, n: 6, r: 0.46, gap: 0.56, c: [0xf2b632, 0xd8442f], amp: 0.28, rate: 1.1, hump: 0.16 },
  }[sk];
  const c1 = m(P.c[0], 'S'), c2 = m(P.c[1], 'SL'), hipY = P.hipY;

  if (sk === 'python') {
    /* Heavy pretzel-knot coil stack with coarse salt studs (Market) or ribbed conduit rings (War). */
    b.torus(c1, 0.88, 0.38, 0, 0.4, 0, H, 0, 0, 18);
    b.torus(c1, 0.64, 0.34, 0, 0.92, 0.05, H, 0.08, 0, 16);
    b.torus(m(0x8a5220, 'PD'), 0.76, 0.1, 0, 0.68, 0.02, H, 0, 0, 16);
    b.cyl(c1, 0.44, 0.56, 0.34, 12, 0, 1.28, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, rr = i % 2 ? 0.94 : 1.14, yy = i % 2 ? 0.98 : 0.52;
      b.box(c2, 0.075, 0.055, 0.075, Math.cos(a) * rr, yy, Math.sin(a) * rr, 0, -a, 0.2);
    }
  } else if (sk === 'cobra') {
    /* Reared column + broad lateral hood flared BELOW hipY - 0.18 so the core & arms never clip it. */
    b.torus(c1, 0.74, 0.3, 0, 0.32, 0, H, 0, 0, 16);
    b.torus(m(0x4f9a3a, 'PD'), 0.56, 0.18, 0, 0.66, 0.04, H, 0, 0, 14);
    b.cyl(c1, 0.36, 0.5, 1.26, 12, 0, 1.12, 0.06, 0.1);
    for (let i = 0; i < 5; i++) b.rbox(c2, 0.42 - i * 0.02, 0.14, 0.12, 0, 0.62 + i * 0.22, 0.36 - i * 0.02, 0.03, 0.1);
    /* Lateral hood lobes swept out and slightly back, topping out at y = 1.72 < hipY (1.96). */
    b.sym((s) => {
      b.ball(c1, 0.52, 1, s * 0.64, 1.38, -0.14, 0.95, 0.68, 0.32);
      b.ball(c2, 0.36, 1, s * 0.62, 1.38, -0.02, 0.85, 0.56, 0.22);
      b.torus(m(0x4f9a3a, 'K'), 0.16, 0.04, s * 0.68, 1.42, -0.24, 0, 0, 0, 10);
      b.ball(m(0x1a1a22, 'G'), 0.08, 0, s * 0.68, 1.42, -0.28);
    });
  } else if (sk === 'viper') {
    /* Low wide sidewinder coil with diamond dorsal scutes and ventral belly plates. */
    b.torus(c1, 0.72, 0.28, 0, 0.3, 0, H, 0, 0, 16);
    b.torus(c1, 0.54, 0.22, 0, 0.64, 0.04, H, -0.06, 0, 14);
    b.cyl(c1, 0.42, 0.52, 0.54, 12, 0, 0.98, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      b.cbox(c2, 0.15, 0.05, 0.15, Math.cos(a) * 0.72, 0.5, Math.sin(a) * 0.72, 0.015, 0, -a + 0.78, 0);
    }
  } else {
    /* Caterpillar thorax with crisp breading band and articulated proleg shoes. */
    b.ball(c1, 0.68, 2, 0, 0.62, 0.08, 1.16, 0.88, 1.15);
    b.ball(c2, 0.56, 1, 0, 0.42, 0.08, 1.12, 0.48, 1.12);
    b.cyl(c1, 0.44, 0.54, 0.44, 12, 0, 1.06, 0);
    b.sym((s) => {
      for (const z of [0.4, -0.24]) {
        b.cyl('SD', 0.11, 0.14, 0.36, 8, s * 0.68, 0.22, z);
        b.rbox(m(0xfff1d0, 'K'), 0.24, 0.09, 0.28, s * 0.72, 0.05, z + 0.03, 0.03);
      }
    });
  }
  hip(b, hipY);
  if (hz()) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      b.gbox('G', 1.5, 0.07, 0.06, 0.07, Math.cos(a) * 0.88, 0.34, Math.sin(a) * 0.88);
    }
  }
  put(base, b.build(mat));

  const segs = [], step = P.gap * 0.76, z0 = -0.56;
  for (let i = 0; i < P.n; i++) {
    const r = P.r * (1 - (i / (P.n + 1.4)) * (sk === 'cater' ? 0.28 : 0.62)), sb = nb(pal);
    sb.ball(c1, r, 1, 0, 0, 0, 1.04, sk === 'viper' ? 0.66 : 0.84, 1.62);
    /* Inter-segment collar + ventral belly scute shoe so the spine reads as articulated segments. */
    sb.torus(m(P.c[1], 'K'), r * 0.92, Math.max(0.03, r * 0.11), 0, 0, r * 0.46, 0, 0, 0, 12);
    sb.rbox(c2, r * 1.18, Math.max(0.05, r * 0.2), r * 2.1, 0, -r * (sk === 'viper' ? 0.54 : 0.68), 0, 0.02);
    if (sk === 'cater') {
      sb.sym((s) => {
        sb.cyl('SD', 0.075, 0.095, r * 0.85, 6, s * r * 0.82, -r * 0.48, 0);
        sb.rbox(m(0xfff1d0, 'K'), 0.16, 0.07, 0.2, s * r * 0.86, -r * 0.82, 0.02, 0.02);
      });
      sb.cone(m(0xd8442f, 'L'), 0.065, 0.24, 5, 0, r * 0.88, 0);
    } else if (sk === 'python') {
      if (i % 2 === 0) sb.torus(c2, r * 0.94, 0.042, 0, 0, 0, 0, 0, 0, 12);
      if (!hz()) sb.sym((s) => sb.box(c2, 0.055, 0.045, 0.055, s * r * 0.62, r * 0.52, 0.06));
    } else if (sk === 'viper') {
      sb.cbox(c2, r * 0.85, 0.045, r * 0.85, 0, r * 0.6, 0, 0.012, 0, 0.78, 0);
    }
    if (hz()) sb.gbox('G', 1.6, 0.055, 0.055, r * 1.3, 0, r * (sk === 'viper' ? 0.64 : 0.76), 0);
    if (i === P.n - 1) {
      sb.cone(m(P.c[1], 'SD'), r * 0.65, sk === 'viper' ? 0.68 : 0.48, 8, 0, 0, -r * 1.45, -H);
      if (sk === 'viper') {
        for (let k = 0; k < 3; k++) sb.ball(m(0xe6c890, 'L'), r * (0.38 - k * 0.06), 0, 0, 0, -r * 1.7 - k * 0.14);
      }
    }
    segs.push(put(group, sb.build(mat), 0, 0.26 + r * 0.34, z0 - i * step));
  }
  return {
    group, hipY, kind: 'slither', mount: 'coiled', seatCap: sk === 'cobra' ? 0.38 : 0.44,
    body: base, slither: { segs, phase: 0, amp: P.amp, rate: P.rate, hump: P.hump || 0, side: P.side || 0, z0, step },
  };
}

// ---------------------------------------------------------------------------------------------
// Armadillo roll: articulated banded shell sphere with shock-sprung saddle yoke (zero floor clip).
function rollLegs(l, pal, mat) {
  const group = new THREE.Group(), hipY = 2.14, hy = 1.92, r = 0.9, by = 0.93, b = nb(pal);
  b.rbox('S', 1.3, 0.32, 1.04, 0, hy - 0.16, 0, 0.1);
  b.rbox('SL', 1.02, 0.12, 0.82, 0, hy - 0.36, 0, 0.04);
  b.cyl(hz() ? 'P' : 'SD', 0.42, 0.52, hipY - (hy - 0.04), 10, 0, (hipY + hy - 0.04) / 2, 0);
  hip(b, hipY + 0.04);
  /* Saddle fork arms with shock struts and recessed hub bearings. */
  b.sym((s) => {
    b.rbox('S', 0.22, 1.04, 0.5, s * 1.06, 1.28, 0, 0.05);
    b.cbox('SD', 0.24, 0.14, 0.54, s * 1.06, 1.38, 0, 0.025);
    b.cyl('L', 0.045, 0.045, 0.66, 6, s * 1.06, 1.28, -0.28, 0.25);
    b.cyl('K', 0.07, 0.07, 0.32, 6, s * 1.06, 1.12, -0.32, 0.25);
    b.axle('K', 0.25, 0.3, 10, s * 1.06, by, 0);
    b.axle('L', 0.14, 0.36, 8, s * 1.06, by, 0);
  });
  if (hz()) b.gbox('G', 1.8, 0.5, 0.07, 0.04, 0, hy - 0.12, 0.54);
  const body = put(group, b.build(mat));

  const wb = nb(pal);
  wb.ao = 0.16;
  wb.ball(m(0xe8dcc0, 'P'), r, 2);
  /* Banded shell rings kept strictly within radius `by` so outer treads kiss y = 0.01 without clipping below floor. */
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.22, rr = Math.sqrt(Math.max(0.02, r * r - x * x));
    wb.torus(m(i % 2 ? 0xc9a36a : 0xb08a52, 'PD'), Math.max(0.08, rr - 0.03), 0.052, x, 0, 0, 0, H, 0, 18);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    wb.cbox(m(0xd8b47c, 'PL'), 0.56, 0.07, 0.24, 0, Math.cos(a) * (r - 0.02), Math.sin(a) * (r - 0.02), 0.02, a);
    if (hz() && i % 2 === 0) wb.gbox('G', 1.6, 0.06, 0.14, 0.05, 0.46, Math.cos(a) * (r - 0.02), Math.sin(a) * (r - 0.02), a);
  }
  if (!hz()) {
    for (let i = 0; i < 8; i++) wb.box(0x6fb04a, 0.065, 0.04, 0.065, (pr(i) - 0.5) * 1.1, (pr(i + 3) - 0.5) * 1.15, (pr(i + 6) - 0.5) * 1.15);
  }
  const ball = put(group, wb.build(mat), 0, by, 0);
  return { group, hipY, kind: 'wheel', mount: 'deck', seatCap: 0.16, body, wheel: { nodes: [ball], r: by } };
}

// ---------------------------------------------------------------------------------------------
// The oyster: deeply cupped fluted shell valves with raked aft lid and a plump nacre pearl cushion
// supporting the core directly inside the shell (no floating rider paws or stretched stem).
function shellLegs(l, pal, mat) {
  const group = new THREE.Group(), hipY = 1.56, float = node(group), b = nb(pal);
  const sh = m(0xdfe8ee, 'S'), inr = m(0xffd8e8, 'SL'), ice = m(0xbfeaff, 'PD'), rib = m(0xb8c8d4, 'SD');
  /* Cupped fluted lower shell valve, ruffled nacre mantle rim, and wide pearlescent pearl bed. */
  b.ball(sh, 1.34, 2, 0, 0.56, 0.04, 1.02, 0.44, 1.12);
  b.ball(inr, 1.18, 2, 0, 0.72, 0.04, 0.96, 0.26, 1.0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.35;
    b.rbox(rib, 0.12, 0.14, 1.24, Math.sin(a) * 0.96, 0.48, Math.cos(a) * 0.34 - 0.2, 0.035, 0.1, a, 0);
  }
  /* Hinged upper shell raked astern (z = -1.16) framing the back without touching packs or arms. */
  b.ball(sh, 1.18, 2, 0, 1.04, -1.16, 0.96, 0.28, 0.76);
  b.ball(inr, 1.02, 1, 0, 0.98, -1.06, 0.88, 0.16, 0.66);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 1.9;
    b.rbox(rib, 0.09, 0.08, 0.82, Math.sin(a) * 0.76, 1.12, -1.12 + Math.cos(a) * 0.16, 0.025, 0.22, a, 0);
  }
  b.rbox(m(0x8a9aa8, 'K'), 0.76, 0.22, 0.28, 0, 0.76, -1.24, 0.06);
  /* Crushed-ice crystals nestled low along the outer shell rim, well below the arm & weapon sweep. */
  for (let i = 0; i < 6; i++) {
    const a = (i / 5 - 0.5) * 1.85, rx = Math.sin(a) * 1.06, rz = Math.cos(a) * 1.0 + 0.1;
    b.cone(ice, 0.1 + pr(i) * 0.04, 0.22 + pr(i + 2) * 0.1, 5, rx, 0.72, rz, 0.34, a, 0);
  }
  if (hz()) {
    b.lathe('P', [[0, 0], [0.84, 0.05], [0.74, 0.34], [0.56, hipY - 0.72], [0, hipY - 0.68]], 14, 0, 0.72, 0);
    b.torus('K', 0.64, 0.045, 0, 1.12, 0, H, 0, 0, 14);
    b.gbox('G', 2, 0.62, 0.05, 0.05, 0, 0.54, 1.38);
    b.gcyl('G', 1.4, 1.02, 1.06, 0.05, 16, 0, 0.15, 0);
  } else {
    /* Plump ruffled mantle & giant iridescent pearl cushion filling the cupped shell directly under the core. */
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      b.ball(i % 2 ? inr : 0xffeef6, 0.24, 1, Math.cos(a) * 0.78, 0.88, Math.sin(a) * 0.82, 1.15, 0.55, 1.15);
    }
    b.lathe(0xfff8f0, [[0, 0], [0.82, 0.06], [0.76, 0.32], [0.58, hipY - 0.76], [0, hipY - 0.72]], 16, 0, 0.76, 0);
    b.torus(inr, 0.66, 0.048, 0, 1.14, 0, H, 0, 0, 14);
    b.ball(0xfff8f0, 0.18, 1, 0.62, 0.86, 0.76);
    b.ball(0xd8f04a, 0.15, 0, -0.64, 0.84, 0.72, 1.3, 0.55, 0.8);
  }
  hip(b, hipY);
  put(float, b.build(mat));
  const fans = [1, -1].map((s) => put(float, buildFan(pal, mat, 0.23, 4), s * 0.62, 0.14, -0.2));
  return { group, hipY, kind: 'hover', mount: 'deck', seatCap: 0.2, body: float, hover: { float, fans } };
}

// ---------------------------------------------------------------------------------------------
// Carts on the wheel rig: full-width locomotive cab / griddle counter meeting the core cleanly,
// with wheel arches, recessed spoke hubs, and full arm/weapon clearance.
function cartLegs(l, pal, mat) {
  const group = new THREE.Group(), ck = l.ck || 'steam', hipY = 1.88, r = ck === 'steam' ? 0.48 : 0.44, b = nb(pal);
  const c1 = m(ck === 'steam' ? 0xf4ead8 : 0xe89a5a, 'S'), c2 = m(ck === 'steam' ? 0x8a5a34 : 0xfff1d0, 'SL'), steel = m(0xc0c4cc, 'PD');
  /* Chassis bed, side frame rails, full-width cab/counter housing, and 4 arched wheel fenders. */
  b.rbox(c1, 1.68, 0.42, 2.4, 0, 0.92, 0, 0.1);
  b.rbox(c2, 1.8, 0.11, 2.52, 0, 0.68, 0, 0.04);
  b.rbox(hz() ? 'P' : c1, 1.24, 0.46, 1.26, 0, 1.32, -0.02, 0.1);
  b.rbox('SD', 1.06, 0.34, 1.08, 0, 1.66, -0.02, 0.08);
  b.box(c2, 1.28, 0.07, 1.3, 0, 1.52, -0.02);
  hip(b, hipY);
  b.sym((s) => {
    b.cbox('SD', 0.1, 0.26, 1.9, s * 0.78, 0.6, 0, 0.02);
    for (const z of [0.78, -0.78]) {
      b.axle('K', 0.1, 0.38, 8, s * 0.9, r, z);
      b.rbox(c2, 0.34, 0.1, 1.0, s * 1.08, r * 2 + 0.08, z, 0.04);
    }
  });
  if (ck === 'steam') {
    /* Forward-mounted brass-banded boiler + twin side stacks ahead of the seated core, steamer baskets on rear shelf. */
    b.cyl(c2, 0.34, 0.34, 0.68, 14, 0, 1.02, 1.08, H);
    b.ball(steel, 0.33, 1, 0, 1.02, 1.4, 1, 1, 0.45);
    for (const z of [0.84, 1.28]) b.torus(m(0xd8a040, 'L'), 0.35, 0.035, 0, 1.02, z, 0, 0, 0, 14);
    b.sym((s) => {
      b.cyl('K', 0.1, 0.13, 0.34, 8, s * 0.56, 1.24, 1.12);
      b.torus(m(0xd8442f, 'L'), 0.135, 0.032, s * 0.56, 1.4, 1.12, H, 0, 0, 10);
    });
    for (let i = 0; i < 2; i++) {
      b.cyl(m(0xe6c890, 'PD'), 0.36, 0.36, 0.16, 14, 0, 1.1 + i * 0.16, -1.06);
      b.torus(m(0xb08a52, 'SD'), 0.365, 0.028, 0, 1.17 + i * 0.16, -1.06, H, 0, 0, 14);
    }
    b.cone(m(0xd8c098, 'L'), 0.37, 0.12, 12, 0, 1.42, -1.06);
    /* Angled cow-catcher pilot prow. */
    b.sym((s) => b.rbox(steel, 0.92, 0.54, 0.1, s * 0.4, 0.48, 1.48, 0.03, -0.22, s * -0.48, 0));
    for (let i = 0; i < 4; i++) b.sym((s) => b.box('SD', 0.05, 0.48, 0.05, s * (0.12 + i * 0.2), 0.48, 1.62 - i * 0.1, -0.22));
  } else {
    /* Wide tray dozer blade + forward griddle apron below the core overhang + aft push-bar clear of packs. */
    b.rbox(steel, 1.82, 0.54, 0.1, 0, 0.5, 1.42, 0.04, -0.34);
    b.rbox(c2, 1.86, 0.08, 0.14, 0, 0.78, 1.32, 0.03);
    b.sym((s) => b.rbox(steel, 0.1, 0.48, 0.52, s * 0.9, 0.5, 1.2, 0.03, -0.3, 0, 0));
    b.rbox(m(0x3a3a44, 'K'), 1.1, 0.09, 0.48, 0, 1.12, 1.02, 0.03);
    for (let i = -1; i <= 1; i++) {
      b.cyl(m(i ? 0xf2d27a : 0xfff8f0, 'L'), 0.13, 0.13, 0.045, 10, i * 0.3, 1.18, 1.02);
      if (!hz() && i === 0) b.ball(0xffa822, 0.05, 0, 0, 1.21, 1.02, 1, 0.5, 1);
    }
    for (let i = 0; i < 3; i++) b.cyl(m(0xfff8f0, 'PD'), 0.22 - i * 0.02, 0.22 - i * 0.02, 0.04, 12, 0.32, 1.12 + i * 0.045, -1.04);
    b.sym((s) => b.cyl('SD', 0.045, 0.045, 0.62, 6, s * 0.72, 1.18, -1.24, -0.34));
    b.axle(c2, 0.05, 1.52, 8, 0, 1.44, -1.36);
  }
  if (hz()) {
    b.gbox('G', 2, 0.56, 0.06, 0.05, 0, 0.88, 1.2);
    b.sym((s) => b.gbox('R', 1.8, 0.06, 0.06, 0.06, s * 0.62, 0.88, -1.2));
  }
  const body = put(group, b.build(mat));
  const nodes = [];
  for (const s of [1, -1]) for (const z of [0.78, -0.78]) {
    const wb = nb(pal);
    wb.ao = 0.12;
    /* Tyre + recessed spokes (0.16 < 0.22 tyre width so spokes never poke through the tread) + bolted hubcap. */
    wb.axle(m(0x5a3a22, 'K'), r, 0.22, 16, 0, 0, 0);
    wb.torus(m(0x3e2716, 'PD'), r - 0.04, 0.045, s * 0.09, 0, 0, 0, H, 0, 16);
    wb.axle(m(ck === 'steam' ? 0xd8a040 : 0xfff1d0, 'L'), r * 0.34, 0.26, 10, 0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      wb.box(m(0xd8a040, 'SD'), 0.16, 0.055, r * 0.84, 0, Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, a + H);
    }
    nodes.push(put(group, wb.build(mat), s * 1.08, r, z));
  }
  return { group, hipY, kind: 'wheel', mount: 'deck', seatCap: 0.16, body, wheel: { nodes, r } };
}

// keyed by the `k` of a species-data LEGS entry
export const NEW_LEGS = { ring: ringLegs, flyer: flyerLegs, hull: hullLegs, serpent: serpentLegs, roll: rollLegs, cart: cartLegs };
